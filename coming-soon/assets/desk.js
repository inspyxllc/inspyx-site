/* The desk (/desk, 2026-12-24): an inspector hands over a mixed folder and one request in their own words, and
   comes back to drafts to approve, reword or leave out. The contract is docs/desk.md in the app's repository; the
   work itself is the desk function on the server.
   In the installed app (window.gablewalkDesktop) the page also runs a job's errands: it finds and brings files from
   the folders the inspector allowed. A browser has no such thing and changes nothing.
   This file says no words. The page holds every sentence; the script shows the ones that are true. Text from the
   server or from a file is written with textContent only. */
(function () {
  'use strict';
  var main = document.querySelector('[data-desk]');
  var auth = window.InspyxAuth;
  if (!main || !auth) return;

  var DEADLINE = 20000;
  var LIMIT = 1000000;            // a photo is sent under this many bytes
  var SIDE = 2048;                // its longest side
  var VOICE_MAX = 10 * 1024 * 1024, NOTE_MAX = 60000, FILES_MAX = 400;
  var POLL = 5000, SLOW = 30000, SLOW_AFTER = 5 * 60000;
  var URL_LIFE = 13 * 60000;      // a photo link is open for 15 minutes
  var VOICE = { m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac' };
  var FIELDS = ['title', 'details', 'implication', 'recommendation', 'trade', 'location'];
  var JOB_ID = /^[A-Za-z0-9_-]{1,64}$/;
  var app = window.gablewalkDesktop && window.gablewalkDesktop.version === 1 ? window.gablewalkDesktop : null;
  // The errors of a change: one box, moved beside the change it is about (kept here, as a card may be remade).
  var changeSay = main.querySelector('[data-change-say]');

  var one = function (sel, root) { return (root || main).querySelector(sel); };
  var all = function (sel, root) { return [].slice.call((root || main).querySelectorAll(sel)); };
  var str = function (v) { return typeof v === 'string' ? v : ''; };
  var arr = function (v) { return Array.isArray(v) ? v : []; };
  var words = document.querySelector('[data-words]').content;
  var WORDS = Object.create(null);
  [].forEach.call(words.querySelectorAll('[data-w]'), function (e) { WORDS[e.getAttribute('data-w')] = e.textContent; });
  function W(key, vars) {
    var s = WORDS[key] || '';
    return s.replace(/\{(\w+)\}/g, function (m, k) { return vars && Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m; });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function setText(node, text) { if (node.textContent !== text) node.textContent = text; }
  function say(name) { all('[data-say]').forEach(function (p) { p.hidden = p.getAttribute('data-say') !== name; }); }
  function pageState(name) {
    all('[data-state]').forEach(function (p) { p.hidden = p.getAttribute('data-state') !== name; });
    one('[data-again]').hidden = name !== 'failed';
  }
  function show(view) {
    all('[data-view]').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== view; });
    S.view = view;
    document.querySelector('[data-home]').hidden = !view || view === 'tell';
  }

  var S = {
    view: null, denied: false,
    entries: [], cant: [], reading: 0, repeats: 0,
    insp: [], picked: Object.create(null), jobs: [],
    sending: null,
    id: null, job: null, house: null, at: Object.create(null), shot: Object.create(null),
    dirty: Object.create(null), filedSaid: Object.create(null), busy: false,
    urls: Object.create(null), since: 0, timer: null, seq: 0, open: Object.create(null),
    // The app's errands: those run or running, those waiting for a folder, the tries at one, the jobs to keep an eye on.
    folders: [], ran: Object.create(null), needs: Object.create(null), tries: Object.create(null), watch: Object.create(null), watching: null
  };

  /* ---- asking the server ---------------------------------------------------------------------------------- */

  function signedOut() { window.location.replace('/signin'); }
  function deny(name) {
    S.denied = true;
    clearTimeout(S.timer);
    clearTimeout(S.watching);
    show(null);
    say(null);
    pageState(name);
  }
  /* {status, json}; status 0 when the server said nothing. A refusal of the person ends here. */
  function api(body) {
    var never = new Promise(function () {});
    return auth.ask('desk', body, DEADLINE).then(function (r) {
      if (r === null) { signedOut(); return never; }
      var why = r.json && r.json.error;
      // A change this sign-in may not make is said beside the change; any other 'role' means the page isn't for them.
      if (r.status === 403 && (why === 'off' || (why === 'role' && !/_change$/.test(body.action)))) { deny(why); return never; }
      return r;
    }, function () { return { status: 0, json: null }; });
  }
  var good = function (r) { return r.status === 200 && r.json !== null && typeof r.json === 'object'; };

  /* ---- reading the files ----------------------------------------------------------------------------------- */

  /* When and where a JPEG says it was taken, read from the original file. Anything missing is null: the file's own
     date is when it was saved, not when it was taken. A time with no offset is taken as this computer's time. */
  function exif(buf) {
    var out = { taken_at: null, lat: null, lon: null };
    try {
      var v = new DataView(buf);
      if (v.getUint16(0) !== 0xFFD8) return out;
      var at = 2;
      while (at + 4 <= v.byteLength) {
        var marker = v.getUint16(at), len = v.getUint16(at + 2);
        if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA || len < 2) break;
        if (marker === 0xFFE1 && len >= 14 && v.getUint32(at + 4) === 0x45786966 && v.getUint16(at + 8) === 0) {
          tiff(new DataView(buf, at + 10, Math.min(len - 8, v.byteLength - at - 10)), out);
          break;
        }
        at += 2 + len;
      }
    } catch (e) { /* a damaged block gives what was read before it */ }
    return out;
  }
  function tiff(v, out) {
    var little = v.getUint16(0) === 0x4949;
    var u16 = function (o) { return v.getUint16(o, little); }, u32 = function (o) { return v.getUint32(o, little); };
    if (u16(2) !== 42) return;
    var SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    var ifd = function (o) {
      var tags = {}, n = u16(o);
      for (var i = 0; i < n; i++) {
        var e = o + 2 + i * 12, type = u16(e + 2), count = u32(e + 4);
        var size = (SIZE[type] || 0) * count;
        tags[u16(e)] = { type: type, count: count, at: size <= 4 ? e + 8 : u32(e + 8) };
      }
      return tags;
    };
    var ascii = function (t) {
      var s = '';
      if (t) for (var i = 0; i < t.count && i < 64; i++) { var c = v.getUint8(t.at + i); if (!c) break; s += String.fromCharCode(c); }
      return s.trim();
    };
    var zero = ifd(u32(4));
    var sub = zero[0x8769] ? ifd(u32(zero[0x8769].at)) : {};
    var when = ascii(sub[0x9003]) || ascii(sub[0x9004]);
    var offset = ascii(sub[0x9003] ? sub[0x9011] : sub[0x9012]);
    var m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(when);
    if (m && +m[1] > 1990) {
      var o = /^([+-])(\d\d):(\d\d)$/.exec(offset);
      var ms = o
        ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - (o[1] === '-' ? -1 : 1) * (o[2] * 60 + +o[3]) * 60000
        : new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
      if (isFinite(ms)) out.taken_at = ms;
    }
    if (!zero[0x8825]) return;
    var gps = ifd(u32(zero[0x8825].at));
    var degrees = function (t, ref, minus, most) {
      if (!t || t.type !== 5 || t.count < 3) return null;
      var part = function (i) { var d = u32(t.at + i * 8 + 4); return d ? u32(t.at + i * 8) / d : NaN; };
      var d = part(0) + part(1) / 60 + part(2) / 3600;
      var letter = ascii(ref).toUpperCase();
      if (!isFinite(d) || d > most || !letter) return null;
      return letter === minus ? -d : d;
    };
    var lat = degrees(gps[2], gps[1], 'S', 90), lon = degrees(gps[4], gps[3], 'W', 180);
    if (lat !== null && lon !== null && (lat !== 0 || lon !== 0)) { out.lat = lat; out.lon = lon; }
  }

  /* The JPEG that is sent: longest side 2048 at most, under a million bytes. */
  function shrink(file) {
    return window.createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
      var scale = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
      var canvas = document.createElement('canvas');
      var qualities = [0.9, 0.82, 0.72, 0.6, 0.5, 0.4];
      var attempt = function (q) {
        var w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
        if (canvas.width !== w || canvas.height !== h || q === 0) {
          canvas.width = w; canvas.height = h;
          var g = canvas.getContext('2d');
          g.fillStyle = '#FFFFFF';
          g.fillRect(0, 0, w, h);
          g.drawImage(bmp, 0, 0, w, h);
        }
        return new Promise(function (done, fail) {
          canvas.toBlob(function (b) { if (b) done(b); else fail(new Error('jpeg')); }, 'image/jpeg', qualities[q]);
        }).then(function (b) {
          if (b.size < LIMIT) { if (bmp.close) bmp.close(); return b; }
          if (q + 1 < qualities.length) return attempt(q + 1);
          scale *= 0.8;
          return attempt(0);
        });
      };
      return attempt(0);
    });
  }
  function sha256(blob) {
    return blob.arrayBuffer().then(function (buf) { return window.crypto.subtle.digest('SHA-256', buf); }).then(function (hash) {
      return [].map.call(new Uint8Array(hash), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join('');
    });
  }

  function kindOf(file) {
    var ext = (/\.([A-Za-z0-9]+)$/.exec(file.name) || ['', ''])[1].toLowerCase();
    if (Object.prototype.hasOwnProperty.call(VOICE, ext)) return { kind: 'voice', mime: VOICE[ext] };
    if (ext === 'txt' || ext === 'md') return { kind: 'note' };
    if (/^(jpe?g|png|heic|heif|webp|gif|bmp|tiff?|dng)$/.test(ext) || /^image\//.test(file.type)) return { kind: 'photo' };
    return null;
  }
  function read(file) {
    var k = kindOf(file);
    var no = function (why) { return Promise.reject({ why: why }); };
    if (!k) return no('cant-type');
    if (!file.size) return no('cant-empty');
    if (k.kind === 'note') {
      return file.text().then(function (t) { return t.length > NOTE_MAX ? no('cant-note') : { kind: 'note', name: file.name, text: t }; });
    }
    if (k.kind === 'voice') {
      if (file.size > VOICE_MAX) return no('cant-voice');
      var held = file.slice(0, file.size, k.mime);
      return sha256(held).then(function (h) { return { kind: 'voice', name: file.name, mime: k.mime, bytes: held.size, sha256: h, taken_at: null, lat: null, lon: null, blob: held }; });
    }
    // The time and place are read first, from the original: making the smaller JPEG loses them.
    return file.slice(0, 1024 * 1024).arrayBuffer().then(function (head) {
      var meta = exif(head);
      return shrink(file).then(function (blob) {
        return sha256(blob).then(function (h) {
          return { kind: 'photo', name: file.name, mime: 'image/jpeg', bytes: blob.size, sha256: h, taken_at: meta.taken_at, lat: meta.lat, lon: meta.lon, blob: blob };
        });
      }, function () { return no('cant-photo'); });
    });
  }

  var chain = Promise.resolve();
  function add(files) {
    if (S.sending) return;
    S.repeats = 0;
    arr(files).forEach(function (file) {
      if (/^\./.test(file.name) || /^(thumbs\.db|desktop\.ini)$/i.test(file.name)) return;   // the computer's own files
      S.reading++;
      chain = chain.then(function () {
        var refused = function (why) { S.cant.push({ name: file.name, why: why }); };
        if (S.entries.length >= FILES_MAX) { refused('cant-full'); return null; }
        return read(file).then(function (entry) {
          // The same file twice (the same bytes, or a note with the same name and words) is counted once.
          if (S.entries.some(function (e) { return e.kind === entry.kind && (entry.kind === 'note' ? e.name === entry.name && e.text === entry.text : e.sha256 === entry.sha256); })) S.repeats++;
          else S.entries.push(entry);
        },
          function (e) { refused(e && e.why ? e.why : 'cant-read'); });
      }).then(function () { S.reading--; drawReading(); if (!S.reading) drawFiles(); });
    });
    drawReading();
    drawFiles();
  }
  function drawReading() {
    setText(one('[data-reading]'), S.reading ? W('reading', { n: S.reading }) : '');
    setText(one('[data-again-count]'), S.repeats ? W('again', { n: S.repeats }) : '');
    one('[data-start]').disabled = S.reading > 0 || !!S.sending;
  }
  function remove(entries) {
    S.entries = S.entries.filter(function (e) { return entries.indexOf(e) < 0; });
    drawFiles();
  }
  function drawFiles() {
    var box = one('[data-added]');
    var was = Object.create(null);
    all('details', box).forEach(function (d) { was[d.getAttribute('data-kind')] = d.open; });
    clear(box);
    ['photo', 'voice', 'note'].forEach(function (kind) {
      var mine = S.entries.filter(function (e) { return e.kind === kind; });
      if (!mine.length) return;
      var d = el('details'), sum = el('summary'), ul = el('ul');
      d.setAttribute('data-kind', kind);
      d.open = !!was[kind];
      sum.appendChild(el('span', '', W('kind-' + kind)));
      sum.appendChild(el('strong', '', String(mine.length)));
      d.appendChild(sum);
      mine.forEach(function (entry) {
        var li = el('li');
        li.appendChild(el('span', '', entry.name));
        var b = button('pill small', W('remove'), function () {
          var next = li.nextSibling || li.previousSibling;
          remove([entry]);
          var label = next ? next.querySelector('button').getAttribute('aria-label') : '';
          var to = all('li button', box).filter(function (x) { return x.getAttribute('aria-label') === label; })[0];
          (to || one('[data-pick-files]')).focus();
        });
        b.setAttribute('aria-label', W('remove-name', { name: entry.name }));
        li.appendChild(b);
        ul.appendChild(li);
      });
      d.appendChild(ul);
      d.appendChild(button('pill small', W('remove-all'), function () { remove(mine); one('[data-pick-files]').focus(); }));
      box.appendChild(d);
    });
    var list = one('[data-cant-list]');
    clear(list);
    S.cant.forEach(function (c) {
      var li = el('li');
      li.appendChild(el('strong', '', c.name));
      li.appendChild(el('span', '', W(c.why)));
      list.appendChild(li);
    });
    one('[data-cant]').hidden = !S.cant.length;
  }

  /* A dropped folder is walked; where the browser can't, the dropped files are taken as they are. */
  function dropped(data) {
    var entries = [].map.call(data.items || [], function (i) { return i.webkitGetAsEntry ? i.webkitGetAsEntry() : null; }).filter(Boolean);
    if (!entries.length) return Promise.resolve([].slice.call(data.files || []));
    var out = [];
    var walk = function (entry) {
      return new Promise(function (done) {
        if (entry.isFile) { entry.file(function (f) { out.push(f); done(); }, function () { done(); }); return; }
        var reader = entry.createReader();
        var more = function () {
          reader.readEntries(function (found) {
            if (!found.length) { done(); return; }
            Promise.all(found.map(walk)).then(more);
          }, function () { done(); });
        };
        more();
      });
    };
    return Promise.all(entries.map(walk)).then(function () { return out; });
  }

  /* ---- sending ---------------------------------------------------------------------------------------------- */

  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function put(up, tries) {
    var again = function () { return tries < 2 ? wait(700 * (tries + 1)).then(function () { return put(up, tries + 1); }) : false; };
    return window.fetch(up.url, { method: 'PUT', headers: { 'Content-Type': up.entry.mime }, body: up.entry.blob, credentials: 'omit', referrerPolicy: 'no-referrer' })
      // 409: the file is there already, from an earlier try.
      .then(function (res) { return res.ok || res.status === 409 ? true : again(); }, again);
  }
  /* Four at a time; [each] hears how every one went. */
  function putAll(list, each) {
    var next = 0;
    var worker = function () {
      if (next >= list.length) return Promise.resolve();
      var up = list[next++];
      return put(up, 0).then(function (ok) { each(ok); return worker(); });
    };
    return Promise.all([worker(), worker(), worker(), worker()]);
  }
  function upload(list) {
    var sending = S.sending, done = 0;
    one('[data-missing]').hidden = true;
    one('[data-unstarted]').hidden = true;
    var bar = one('[data-send-bar]');
    bar.max = Math.max(1, list.length);
    var draw = function () { bar.value = done; setText(one('[data-send-line]'), W('sent', { n: done, total: list.length })); };
    draw();
    return putAll(list, function (ok) { if (ok) done++; draw(); }).then(function () { return finish(sending); });
  }
  var usedUp = function (r) { return r.status === 409 && !!r.json && r.json.error === 'allowance'; };
  /* The month is used up: said, with what was written and chosen left as it was. */
  function sayUsedUp() {
    S.sending = null;
    drawSending();
    say('allowance');
    one('.say').scrollIntoView({ block: 'nearest' });
    one('[data-ask]').focus();
    var mine = S.seq;
    api({ action: 'open' }).then(function (r) { if (mine === S.seq && good(r)) drawMeter(r.json.meter); });
  }
  function finish(sending) {
    return api({ action: 'uploaded', job: sending.job }).then(function (r) {
      if (usedUp(r)) { sayUsedUp(); return; }
      if (!good(r)) { sending.failed = true; drawSending(); one('[data-unstarted]').hidden = false; one('[data-restart]').focus(); return; }
      var missing = arr(r.json.missing);
      if (missing.length) {
        sending.missing = sending.uploads.filter(function (u) { return missing.indexOf(u.file) >= 0; });
        var ul = one('[data-missing-list]');
        clear(ul);
        sending.missing.forEach(function (u) { ul.appendChild(el('li', '', u.entry.name)); });
        one('[data-missing]').hidden = false;
        one('[data-resend]').focus();
        return;
      }
      S.sending = null;
      S.entries = []; S.cant = []; S.picked = Object.create(null); S.repeats = 0;
      one('[data-ask]').value = '';
      drawFiles();
      drawSending();
      window.location.hash = sending.job;
    });
  }
  function drawSending() {
    // With no files there is nothing to watch: the form stays until the work has started, or fails to.
    var none = !!S.sending && !S.sending.uploads.length;
    var on = !!S.sending && !(none && !S.sending.failed);
    one('[data-sending]').hidden = !on;
    all('[data-with-files]').forEach(function (e) { e.hidden = none; });
    one('[data-no-files]').hidden = !none;
    one('.tell-ask').hidden = on;
    one('.tell-files').hidden = on;
    one('[data-jobs]').hidden = on || !S.jobs.length;
    drawReading();
  }
  function asSent(e) {
    if (e.kind === 'note') return { kind: 'note', name: e.name, text: e.text };
    return { kind: e.kind, name: e.name, mime: e.mime, bytes: e.bytes, sha256: e.sha256, taken_at: e.taken_at, lat: e.lat, lon: e.lon };
  }
  /* The words of the permission box in desk.html. New words there need a new number here and on the server. */
  var AI_WORDS = 1;
  var permit = document.querySelector('[data-permit]'), afterPermit = null;
  function askPermission(then) {
    S.allowed = false;
    afterPermit = then;
    permit.querySelector('[data-permit-failed]').hidden = true;
    if (!permit.open) permit.showModal();
  }
  function allowAI() {
    var yes = permit.querySelector('[data-permit-yes]'), failed = permit.querySelector('[data-permit-failed]');
    yes.disabled = true;
    failed.hidden = true;
    api({ action: 'allow', words: AI_WORDS }).then(function (r) {
      yes.disabled = false;
      if (!good(r) || r.json.allowed !== true) { failed.hidden = false; return; }
      S.allowed = true;
      var then = permit.open ? afterPermit : null;
      permit.close();
      if (then) then();
    });
  }
  var needsPermission = function (r) { return r.status === 409 && !!r.json && r.json.error === 'permission'; };

  function start() {
    if (S.sending || S.reading) return;
    say(null);
    var request = one('[data-ask]').value.trim();
    if (!request) { say('words'); one('[data-ask]').focus(); return; }
    if (S.allowed === false) { askPermission(start); return; }
    var entries = S.entries.slice();
    var files = entries.map(asSent);
    var picked = S.insp.map(function (i) { return i.id; }).filter(function (id) { return S.picked[id]; });
    var go = one('[data-start]');
    go.disabled = true;
    S.sending = { job: null, uploads: [], missing: [] };
    var body = { action: 'start', request: request, inspections: picked, files: files };
    if (app) body.computer = true;
    api(body).then(function (r) {
      var need = entries.filter(function (e) { return e.kind !== 'note'; });
      var job = good(r) ? str(r.json.job) : '';
      if (usedUp(r)) { sayUsedUp(); return; }
      if (needsPermission(r)) { S.sending = null; go.disabled = false; askPermission(start); return; }
      if (!JOB_ID.test(job) || arr(r.json.uploads).length !== need.length) {
        S.sending = null;
        go.disabled = false;
        say('start');
        return;
      }
      S.sending.job = job;
      S.sending.uploads = r.json.uploads.map(function (u, i) { return { file: u.file, url: str(u.url), entry: need[i] }; });
      drawSending();
      if (S.sending.uploads.length) upload(S.sending.uploads); else finish(S.sending);
    });
  }

  /* ---- the installed app's folders and errands --------------------------------------------------------------- */

  function setFolders(list) {
    S.folders = arr(list);
    var ul = one('[data-allowed-list]');
    clear(ul);
    S.folders.forEach(function (f) {
      var li = el('li');
      li.appendChild(el('span', '', str(f.name)));
      var b = button('pill small', W('remove'), function () {
        say(null);
        app.forgetFolder(f.id).then(function (left) { setFolders(left); one('[data-allow]').focus(); }, function () { say('failed'); });
      });
      b.setAttribute('aria-label', W('remove-folder', { name: str(f.name) }));
      li.appendChild(b);
      ul.appendChild(li);
    });
    one('[data-allowed-none]').hidden = !!S.folders.length;
  }
  function loadFolders() { app.folders().then(setFolders, function () { say('failed'); }); }
  function allowFolder() {
    say(null);
    var no = function (e) { say(e && (e.error === 'too_wide' || /too_wide/.test(str(e.message))) ? 'wide' : 'failed'); };
    return app.allowFolder().then(function (r) {
      if (r && r.error) no(r); else setFolders(r);
    }, no);
  }

  var active = function (state) { return state === 'working' || state === 'asking' || state === 'fetching'; };
  /* A job that may send an errand is looked at even while another view is open. */
  function keep(job) {
    if (!app || !job) return;
    if (job.computer && active(job.state)) S.watch[job.id] = true; else delete S.watch[job.id];
  }
  function watch() {
    clearTimeout(S.watching);
    if (!app || S.denied) return;
    S.watching = setTimeout(function () {
      Object.keys(S.watch).forEach(function (id) {
        if (id === S.id) return;
        api({ action: 'job', job: id }).then(function (r) {
          if (good(r)) { keep(r.json); tend(r.json); } else if (r.status === 404) delete S.watch[id];
        });
      });
      watch();
    }, POLL * 2);
  }

  /* Runs a job's open errand, once however often it is seen. */
  function tend(job) {
    if (!app || !job || job.state !== 'fetching' || !job.errand) return;
    var errand = job.errand, id = errand.id;
    if (S.needs[id] && S.folders.length) { delete S.needs[id]; delete S.ran[id]; }
    if (S.ran[id]) return;
    S.ran[id] = true;
    var again = function () { delete S.ran[id]; };
    run(job.id, errand).then(function (done) { if (done === false) again(); }, again);
  }
  /* False: the server didn't hear, so the next look tries again. */
  function run(job, errand) {
    var send = function (body) { return api(Object.assign({ job: job, errand: errand.id }, body)); };
    var over = function () {
      if (job === S.id && S.job) { S.seq++; look(); }
      return true;
    };
    var heard = function (r) {
      if (good(r) || r.status === 404 || r.status === 409) return over();
      // What was sent can't be taken: said as gone, so the job isn't left waiting.
      if (r.status === 400 || r.status === 413) return send({ action: 'no_errand', why: 'gone' }).then(over);
      return false;
    };
    var gone = function () { return send({ action: 'no_errand', why: 'gone' }).then(heard); };
    var ask = errand.ask || {};
    if (errand.kind === 'bring') return bring(ask, send, heard, gone, errand.id);
    return app.folders().then(function (list) {
      setFolders(list);
      if (!S.folders.length) {
        S.needs[errand.id] = true;
        if (job === S.id && S.view === 'work') drawErrand();
        return true;
      }
      return app.find({ words: ask.words, from: ask.from, to: ask.to, kinds: ask.kinds }).then(function (r) {
        return send({ action: 'found', files: arr(r && r.files).slice(0, FILES_MAX).map(listed).filter(Boolean), more: !!(r && r.more) }).then(heard);
      }, gone);
    });
  }
  var whole = function (v) { return typeof v === 'number' && isFinite(v) ? Math.round(v) : null; };
  var degrees = function (v) { return typeof v === 'number' && isFinite(v) ? v : null; };
  function listed(f) {
    if (!f || !str(f.id) || !str(f.name) || !/^(photo|voice|note)$/.test(f.kind)) return null;
    return {
      id: f.id, name: f.name.slice(0, 255), folder: str(f.folder).slice(0, 1000), kind: f.kind, bytes: whole(f.bytes) || 0,
      taken_at: whole(f.taken_at), time_from: f.time_from === 'photo' || f.time_from === 'file' ? f.time_from : null,
      file_at: whole(f.file_at), lat: degrees(f.lat), lon: degrees(f.lon)
    };
  }
  /* Each file asked for is read and goes the way a dropped one does: its time and place, the smaller JPEG, its hash. */
  function bring(ask, send, heard, gone, errand) {
    var ids = arr(ask.files), entries = [], failed = [], lost = 0;
    var chainOf = ids.reduce(function (before, id) {
      return before.then(function () {
        return app.read(id).then(function (f) {
          return Promise.resolve().then(function () {
            return read(new window.File([f.bytes], str(f.name), { type: str(f.mime) }));
          }).then(function (entry) {
            // The app's time and place stand where the bytes have none.
            if (entry.taken_at === null || entry.taken_at === undefined) entry.taken_at = whole(f.taken_at);
            if (typeof entry.lat !== 'number' || typeof entry.lon !== 'number') { entry.lat = degrees(f.lat); entry.lon = degrees(f.lon); }
            entry.from = id;
            entries.push(entry);
          }, function (e) { failed.push({ from: id, why: e && e.why ? e.why : 'cant-read' }); });
        }, function () { lost++; failed.push({ from: id, why: 'gone' }); });
      });
    }, Promise.resolve());
    return chainOf.then(function () {
      if (lost && lost === ids.length) return gone();
      var files = entries.map(function (e) {
        return Object.assign(asSent(e), { from: e.from, taken_at: e.taken_at, lat: e.lat, lon: e.lon });
      });
      return send({ action: 'bring', files: files, failed: failed }).then(function (r) {
        if (!good(r)) return heard(r);
        var ups = arr(r.json.uploads).map(function (u) {
          return { url: str(u.url), entry: entries.filter(function (e) { return e.from === u.from; })[0] };
        }).filter(function (u) { return u.entry; });
        return putAll(ups, function () {}).then(function () { return send({ action: 'brought' }); }).then(function (b) {
          if (!good(b) || !arr(b.json.missing).length) return heard(b);
          S.tries[errand] = (S.tries[errand] || 0) + 1;
          return S.tries[errand] < 3 ? false : gone();
        });
      });
    });
  }

  function drawErrand() {
    var job = S.job, fetching = !!job && job.state === 'fetching';
    var errand = fetching && app ? job.errand : null;
    one('[data-need-app]').hidden = !(fetching && !app);
    one('[data-errand]').hidden = !errand;
    var brought = arr(job && job.files).filter(function (f) { return typeof f.folder === 'string'; });
    var named = function (ul, list) {
      clear(ul);
      list.forEach(function (f) {
        var li = el('li');
        li.appendChild(el('strong', '', str(f.name)));
        li.appendChild(el('span', '', str(f.folder)));
        ul.appendChild(li);
      });
    };
    named(one('[data-brought-list]'), brought);
    one('[data-brought]').hidden = !brought.length;
    if (!errand) return;
    var ask = errand.ask || {};
    all('[data-errand-kind]').forEach(function (h) { h.hidden = h.getAttribute('data-errand-kind') !== errand.kind; });
    setText(one('[data-errand-words]'), arr(ask.words).join(', '));
    // The range is in whole days counted in UTC; its end runs into the next morning.
    var date = function (ms) { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(ms)); };
    var days = [typeof ask.from === 'number' ? date(ask.from) : '', typeof ask.to === 'number' ? date(ask.to - 12 * 3600e3) : ''].filter(Boolean);
    setText(one('[data-errand-dates]'), days.filter(function (d, i) { return !i || d !== days[0]; }).join(' - '));
    setText(one('[data-errand-types]'), arr(ask.kinds).map(function (k) { return W('kind-' + k); }).join(', '));
    named(one('[data-errand-list]'), arr(ask.list));
    setText(one('[data-errand-why]'), str(errand.why));
    one('[data-errand-folders]').hidden = !S.needs[errand.id];
  }

  /* ---- the first view --------------------------------------------------------------------------------------- */

  function day(v) {
    var d = typeof v === 'number' ? new Date(v) : /^\d{4}-\d\d-\d\d$/.test(str(v)) ? new Date(v + 'T12:00:00') : new Date(str(v));
    return isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
  }
  /* How much of the month is left, as open said it: a share and a count of jobs, never money. */
  function drawMeter(m) {
    var box = one('[data-meter]');
    var left = m && typeof m.percent_left === 'number' && isFinite(m.percent_left) ? Math.max(0, Math.min(100, Math.floor(m.percent_left))) : null;
    box.hidden = left === null;
    if (left === null) return;
    var at = new Date(typeof m.resets_at === 'number' ? m.resets_at : str(m.resets_at));
    var when = isNaN(at.getTime()) ? '' : new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(at);
    var level = !left ? 'out' : left <= 10 ? 'lower' : left <= 25 ? 'low' : '';
    box.className = 'meter' + (level ? ' ' + level : '');
    setText(one('[data-meter-left]'), W('meter-left', { n: left }));
    var n = m.jobs_left;
    setText(one('[data-meter-jobs]'), left && typeof n === 'number' && n >= 0 ? (n >= 2 ? W('meter-jobs', { n: Math.floor(n) }) : W(n >= 1 ? 'meter-job' : 'meter-nojob')) : '');
    one('[data-meter-bar]').value = left;
    all('[data-meter-warn]').forEach(function (p) { p.hidden = p.getAttribute('data-meter-warn') !== level; });
    setText(one('[data-meter-date]'), when ? W(left ? 'meter-resets' : 'meter-out', { date: when }) : '');
  }
  function drawOpen() {
    var ul = one('[data-insp-list]');
    clear(ul);
    S.insp.forEach(function (i) {
      var li = el('li'), label = el('label'), box = el('input'), text = el('span');
      box.type = 'checkbox';
      box.value = str(i.id);
      box.checked = !!S.picked[i.id];
      box.addEventListener('change', function () { S.picked[i.id] = box.checked; });
      text.appendChild(el('strong', '', str(i.title) || str(i.address) || W('unnamed')));
      text.appendChild(el('small', '', [str(i.title) ? str(i.address) : '', day(i.date)].filter(Boolean).join(', ')));
      label.appendChild(box);
      label.appendChild(text);
      li.appendChild(label);
      ul.appendChild(li);
    });
    one('[data-recent-insp]').hidden = !S.insp.length;
    var jobs = one('[data-job-list]');
    clear(jobs);
    S.jobs.forEach(function (j) {
      if (!JOB_ID.test(str(j.id))) return;
      var li = el('li'), a = el('a');
      a.href = '#' + j.id;
      a.appendChild(el('span', '', str(j.request)));
      var left = typeof j.findings_left === 'number' && j.findings_left > 0 ? (j.findings_left === 1 ? W('job-left-one') : W('job-left', { n: j.findings_left })) : '';
      a.appendChild(el('span', 'meta', [day(j.created_at), W('job-' + str(j.state)), left].filter(Boolean).join(', ')));
      li.appendChild(a);
      jobs.appendChild(li);
    });
    drawSending();
  }
  function goHome() {
    var mine = ++S.seq;
    clearTimeout(S.timer);
    S.id = null; S.job = null;
    say(null);
    pageState(null);
    show('tell');
    drawSending();
    if (app) loadFolders();
    api({ action: 'open' }).then(function (r) {
      if (mine !== S.seq) return;
      if (!good(r)) { pageState('failed'); return; }
      S.allowed = r.json.allowed;
      S.insp = arr(r.json.inspections);
      S.jobs = arr(r.json.jobs);
      drawMeter(r.json.meter);
      if (app) S.jobs.forEach(function (j) { if (JOB_ID.test(str(j.id)) && active(j.state)) S.watch[j.id] = true; });
      drawOpen();
    });
  }

  /* ---- a job ------------------------------------------------------------------------------------------------ */

  function route() {
    if (S.denied) return;
    var id = window.location.hash.slice(1);
    if (!JOB_ID.test(id)) { goHome(); return; }
    clearTimeout(S.timer);
    var mine = ++S.seq;
    S.id = id; S.job = null; S.house = null; S.since = Date.now();
    S.at = Object.create(null); S.shot = Object.create(null); S.dirty = Object.create(null); S.filedSaid = Object.create(null); S.urls = Object.create(null);
    clear(one('[data-questions]'));
    clear(one('[data-places]'));
    one('[data-places]').removeAttribute('data-sig');
    one('.changes').appendChild(changeSay);
    clear(one('[data-change-list]'));
    setText(one('[data-change-word]'), '');
    setText(one('[data-done-word]'), '');
    say(null);
    show(null);
    pageState('loading');
    api({ action: 'job', job: id }).then(function (r) {
      if (mine !== S.seq) return;
      if (r.status === 404) { pageState('missing'); document.querySelector('[data-home]').hidden = false; return; }
      if (!good(r)) { pageState('failed'); return; }
      pageState(null);
      show('work');
      apply(r.json);
      one('[data-work-title]').focus();
    });
  }
  /* The job as the server now has it, drawn into whichever view is open. */
  function apply(job) {
    if (!job || job.id !== S.id) return;
    S.job = job;
    if (S.view === 'review') drawReview(); else drawWork();
    keep(job);
    tend(job);
    poll();
  }
  function poll() {
    clearTimeout(S.timer);
    var job = S.job;
    // The app's errands are run with its window out of sight too.
    if (!job || !active(job.state) || (!app && document.visibilityState !== 'visible')) return;
    S.timer = setTimeout(look, Date.now() - S.since > SLOW_AFTER ? SLOW : POLL);
  }
  function look() {
    var id = S.id, mine = S.seq;
    if (!id) return;
    api({ action: 'job', job: id }).then(function (r) {
      if (mine !== S.seq || id !== S.id) { return; }
      if (!good(r)) { say('stale'); poll(); return; }
      if (!one('[data-say="stale"]').hidden) say(null);
      apply(r.json);
    });
  }
  /* Changes go one at a time, in the order they were made, and an older look never replaces their answer. */
  var queue = Promise.resolve();
  function change(body) {
    var id = S.id;
    S.seq++;
    var body2 = Object.assign({ job: id }, body);
    return api(body2).then(function (r) {
      S.seq++;
      if (good(r) && r.json.id === S.id) apply(r.json); else poll();
      return r;
    });
  }
  function enqueue(fn) { queue = queue.then(fn).catch(function () { say('failed'); }); return queue; }

  /* ---- photos ------------------------------------------------------------------------------------------------ */

  function photoUrl(file) {
    var kept = S.urls[file];
    if (kept && Date.now() - kept.at < URL_LIFE) return kept.url;
    var p = api({ action: 'photo', job: S.id, file: file }).then(function (r) {
      var url = good(r) ? str(r.json.url) : '';
      if (!/^https:\/\//.test(url)) { delete S.urls[file]; say('photo'); return ''; }
      return url;
    });
    S.urls[file] = { at: Date.now(), url: p };
    return p;
  }
  function picture(img, file) {
    if (img.getAttribute('data-file-id') === file && img.getAttribute('src')) return;
    img.setAttribute('data-file-id', file);
    img.removeAttribute('src');
    photoUrl(file).then(function (url) { if (url && img.getAttribute('data-file-id') === file) img.src = url; });
  }
  function fileMap() {
    var m = Object.create(null);
    arr(S.job.files).forEach(function (f) { m[f.id] = f; });
    return m;
  }
  function thumbs(ids, files, most) {
    var ul = el('ul', 'thumbs');
    var draw = function (list) {
      list.forEach(function (id) {
        var f = files[id], li = el('li');
        if (f && f.kind === 'photo') {
          var img = el('img');
          img.alt = W('photo-of', { name: str(f.name) });
          picture(img, id);
          li.appendChild(img);
        } else li.textContent = f ? str(f.name) : str(id);
        ul.appendChild(li);
      });
    };
    draw(ids.slice(0, most));
    if (ids.length > most) {
      var li = el('li');
      li.appendChild(button('pill small', W('show-all', { n: ids.length }), function () {
        ul.removeChild(li);
        var at = ul.children.length;
        draw(ids.slice(most));
        var img = ul.children[at];
        if (img) { img.tabIndex = -1; img.focus(); }
      }));
      ul.appendChild(li);
    }
    return ul;
  }

  /* ---- the work ---------------------------------------------------------------------------------------------- */

  function houseName(h) { return str(h.title) || str(h.address) || W('unnamed'); }
  var openQuestions = function () { return arr(S.job.questions).filter(function (q) { return q.answer === null || q.answer === undefined; }); };

  function step(name, state, note) {
    var li = one('[data-step="' + name + '"]'), s = one('.step-state', li);
    s.className = 'step-state' + (state === 'done' ? ' done' : state === 'asking' ? ' wait' : state === 'working' ? '' : ' later');
    setText(s, W('state-' + state));
    if (note !== undefined) setText(one('.step-note', li), note);
  }
  function drawWork() {
    var job = S.job, state = str(job.state), questions = openQuestions();
    var counts = job.counts || {}, files = counts.files || 0, placed = counts.placed || 0, aside = counts.aside || 0;
    var findings = arr(job.findings), changes = changesOf();
    // Nothing drafted, nothing changed and no inspection touched: the summary is the answer to a question.
    var answer = state === 'ready' && !findings.length && !changes.length && !arr(job.inspections).length;
    var hasFiles = files > 0 || arr(job.files).length > 0 || arr(job.inspections).length > 0;
    setText(one('[data-work-title]'), W('title-' + (answer ? 'answer' : state === 'working' && questions.length ? 'asking' : state)));
    setText(one('[data-work-request]'), W('you-asked', { words: str(job.request) }));
    var closing = state === 'fetching' && !app ? '' : W(job.computer ? 'keep-open' : 'close-ok');
    setText(one('[data-doing]'), active(state) ? [str(job.doing), closing].filter(Boolean).join('. ').replace(/\.\. /, '. ') : '');
    drawErrand();

    var over = state === 'ready', dead = state === 'failed' || state === 'stopped';
    var sorted = over || (files > 0 && placed + aside >= files);
    var going = dead ? 'stopped' : 'working';
    step('files', state === 'uploading' ? going : 'done', files === 1 ? W('note-file-one') : W('note-files', { n: files }));
    step('sort', state === 'uploading' ? 'next' : sorted ? 'done' : questions.length ? 'asking' : going, W('note-sort', { placed: placed, aside: aside, files: files }));
    step('draft', over ? 'done' : state === 'uploading' ? 'next' : state === 'asking' ? 'asking' : going, W('note-draft', { n: findings.length }));
    step('ready', over ? 'done' : dead ? 'stopped' : 'next');

    var stoppable = state === 'uploading' || active(state);
    one('[data-stop-row]').hidden = !stoppable;
    one('[data-step-list]').hidden = !hasFiles;
    one('[data-steps]').hidden = !hasFiles && !stoppable;
    one('[data-steps]').classList.toggle('bare', !hasFiles);
    if (!stoppable) { one('[data-stop-sure]').hidden = true; one('[data-stop]').hidden = false; }

    drawQuestions(questions);

    var ready = one('[data-ready]');
    ready.hidden = !(over || ((findings.length || changes.length) && state !== 'working' && state !== 'fetching' && state !== 'uploading'));
    ready.classList.toggle('answer', answer);
    one('[data-ready-title]').hidden = !over || answer;
    one('[data-early-title]').hidden = over;
    one('[data-answer-title]').hidden = !answer;
    one('[data-review]').hidden = answer;
    setText(one('[data-summary]'), str(job.summary));
    var drafts = findings.filter(waiting).length, asks = changes.filter(waiting).length;
    setText(one('[data-ready-count]'), answer ? '' : [drafts ? counted('count-finding', drafts) : '', asks ? counted('count-change', asks) : '',
      !drafts && !asks && (findings.length || changes.length) ? W('count-none') : ''].filter(Boolean).join(' '));

    one('[data-fail]').hidden = state !== 'failed';
    var why = str(job.fail);
    if (!one('[data-fail-why="' + why + '"]')) why = 'other';
    all('[data-fail-why]').forEach(function (p) { p.hidden = p.getAttribute('data-fail-why') !== why; });
    one('[data-carry]').hidden = ['ai_down', 'ai_off', 'other'].indexOf(why) < 0;
    one('[data-never-arrived]').hidden = state !== 'uploading';

    var houses = one('[data-houses]');
    clear(houses);
    arr(job.inspections).forEach(function (h) {
      var box = el('div', 'panel');
      box.appendChild(el('h3', '', houseName(h)));
      if (str(h.title) && str(h.address) && h.title !== h.address) box.appendChild(el('p', '', h.address));
      var n = typeof h.photos === 'number' ? h.photos : 0;
      box.appendChild(el('p', 'count', String(n)));
      box.appendChild(el('p', 'unit', W(n === 1 ? 'photo' : 'photos')));
      houses.appendChild(box);
    });

    var left = arr(job.files).filter(function (f) { return str(f.aside); });
    var ul = one('[data-aside-list]');
    clear(ul);
    left.forEach(function (f) {
      var li = el('li');
      li.appendChild(el('strong', '', str(f.name)));
      li.appendChild(el('span', '', f.aside));
      ul.appendChild(li);
    });
    one('[data-aside]').hidden = !left.length;
  }
  /* A question already on the page is left as it is, so a look never moves the focus off its buttons. */
  function drawQuestions(questions) {
    var box = one('[data-questions]'), files = fileMap();
    var wanted = questions.map(function (q) { return String(q.id); });
    var had = document.activeElement && box.contains(document.activeElement);
    all('section', box).forEach(function (s) { if (wanted.indexOf(s.getAttribute('data-q')) < 0) box.removeChild(s); });
    var have = all('section', box).map(function (s) { return s.getAttribute('data-q'); });
    questions.forEach(function (q) {
      if (have.indexOf(String(q.id)) >= 0) return;
      var s = el('section', 'blue');
      s.setAttribute('data-q', String(q.id));
      s.appendChild(el('h2', '', str(q.text)));
      s.appendChild(el('p', '', str(q.why)));
      if (arr(q.files).length) s.appendChild(thumbs(q.files, files, 6));
      var options = el('div', 'options');
      arr(q.options).forEach(function (o) {
        options.appendChild(button('pill', str(o.label), function () {
          var mine = all('button', s);
          mine.forEach(function (b) { b.disabled = true; });
          say(null);
          enqueue(function () {
            return change({ action: 'answer', question: q.id, option: o.id }).then(function (r) {
              if (good(r)) return;
              mine.forEach(function (b) { b.disabled = false; });
              say('failed');
            });
          });
        }));
      });
      s.appendChild(options);
      s.appendChild(el('p', '', W('answer-rest')));
      box.appendChild(s);
    });
    if (had && !box.contains(document.activeElement)) one('[data-work-title]').focus();
  }

  /* ---- the review ------------------------------------------------------------------------------------------- */

  /* An inspection's findings in the order they are shown: upkeep comes last. */
  function mineOf(house) {
    var mine = arr(S.job.findings).filter(function (f) { return f.inspection_id === house; });
    return mine.filter(function (f) { return !isSmall(f); }).concat(mine.filter(isSmall));
  }
  var isSmall = function (f) { return f.rating === 'maintenance' && !f.look_closely; };
  var waiting = function (f) { return f.state === 'draft' || f.state === 'approving'; };
  var changesOf = function () { return arr(S.job && S.job.changes).filter(function (c) { return c && c.id !== undefined; }); };
  function current() {
    var mine = mineOf(S.house);
    var f = mine.filter(function (x) { return x.id === S.at[S.house]; })[0];
    if (!f) { f = mine.filter(waiting)[0] || mine[0] || null; if (f) S.at[S.house] = f.id; }
    return f;
  }
  var value = function (f, k) {
    var d = S.dirty[f.id];
    return d && Object.prototype.hasOwnProperty.call(d, k) ? d[k] : str(f[k]);
  };

  /* Keeps one button for each thing in the list, so the focus stays on it while the page is redrawn. */
  function keyed(box, items, fill, pick) {
    var have = Object.create(null);
    all('button', box).forEach(function (b) { have[b.getAttribute('data-key')] = b; });
    items.forEach(function (item, i) {
      var key = String(item.id), b = have[key];
      delete have[key];
      if (!b) {
        b = button(box.getAttribute('data-list') === null ? 'pill' : '', '', function () { pick(b.getAttribute('data-key')); });
        b.setAttribute('data-key', key);
      }
      fill(b, item);
      if (box.children[i] !== b) box.insertBefore(b, box.children[i] || null);
    });
    Object.keys(have).forEach(function (k) { box.removeChild(have[k]); });
  }
  function drawReview() {
    var job = S.job, houses = arr(job.inspections);
    if (!houses.some(function (h) { return h.id === S.house; })) {
      var first = houses.filter(function (h) { return mineOf(h.id).some(waiting); })[0] || houses[0];
      S.house = first ? first.id : null;
    }
    var house = houses.filter(function (h) { return h.id === S.house; })[0];
    setText(one('[data-house-name]'), house ? houseName(house) : W('unnamed'));
    var mine = mineOf(S.house), left = mine.filter(waiting).length;
    setText(one('[data-house-line]'), !mine.length ? W('line-none') : !left ? W('line-done') : left === 1 ? W('line-one') : W('line-many', { n: left }));
    var findings = arr(job.findings), changes = changesOf();
    // A job with changes and no inspection is reviewed as its changes alone.
    var only = !houses.length && !findings.length && changes.length > 0;
    var asks = changes.filter(waiting).length;
    if (only) {
      setText(one('[data-house-name]'), W('changes-title'));
      setText(one('[data-house-line]'), asks ? counted('count-change', asks) : W('count-none'));
    }
    one('.review-body').hidden = only;
    one('[data-tabs]').hidden = only;
    one('[data-jump-row]').hidden = only || !changes.length;
    setText(one('[data-jump]'), !asks ? W('jump-done') : asks === 1 ? W('jump-one') : W('jump', { n: asks }));
    one('[data-all-done]').hidden = !findings.length || findings.some(waiting) || openQuestions().length > 0;
    one('[data-waiting]').hidden = !openQuestions().length;

    keyed(one('[data-tabs]'), houses, function (b, h) {
      var all_ = mineOf(h.id), n = all_.filter(waiting).length;
      setText(b, W(!all_.length ? 'tab-none' : n ? 'tab-left' : 'tab-done', { name: houseName(h), n: n }));
      b.setAttribute('aria-pressed', String(h.id === S.house));
    }, function (id) { S.house = houses.filter(function (h) { return String(h.id) === id; })[0].id; say(null); setText(one('[data-done-word]'), ''); drawReview(); });

    var f = current();
    var fill = function (b, x) {
      if (!b.firstChild) { b.appendChild(el('strong')); b.appendChild(el('span')); }
      setText(b.firstChild, value(x, 'title') || W('no-title'));
      var key = x.state !== 'draft' ? x.state : x.look_closely ? 'eye' : 'ready';
      b.lastChild.className = key === 'approved' ? 'done' : key === 'left_out' ? 'out' : key === 'eye' || key === 'approving' ? 'eye' : '';
      setText(b.lastChild, W('list-' + key));
      b.setAttribute('aria-pressed', String(!!f && x.id === f.id));
    };
    var pick = function (id) {
      S.at[S.house] = mine.filter(function (x) { return String(x.id) === id; })[0].id;
      say(null);
      setText(one('[data-done-word]'), '');
      drawReview();
    };
    var small = mine.filter(isSmall), out = small.filter(function (x) { return x.state === 'draft'; }).length;
    keyed(one('[data-list=""]'), mine.filter(function (x) { return !isSmall(x); }), fill, pick);
    keyed(one('[data-list="small"]'), small, fill, pick);
    one('[data-small]').hidden = !small.length;
    one('[data-small-out]').hidden = out < 2;
    one('[data-small-out]').disabled = S.busy;
    setText(one('[data-small-out]'), W('small-out', { n: out }));
    drawFinding(f);
    drawOthers(house);
    drawChanges(changes, only);
  }

  /* ---- changes outside an inspection: templates and settings ------------------------------------------------- */

  var own = function (key) { return Object.prototype.hasOwnProperty.call(WORDS, key) ? WORDS[key] : ''; };
  var whatWord = function (what) { return own('what-' + what) || what; };
  function clockTime(hhmm) {
    var p = hhmm.split(':');
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 1, +p[0], +p[1])));
  }
  var isSpan = function (s) { return !!s && s.day >= 1 && s.day <= 7 && Math.floor(s.day) === s.day && /^\d\d:\d\d$/.test(s.from) && /^\d\d:\d\d$/.test(s.to); };
  /* A value as a person reads it. What isn't known is shown as it came, never dropped. */
  function readable(what, v) {
    if (v === null || v === undefined || v === '') return W('nothing');
    var s = typeof v === 'string' ? v : JSON.stringify(v), data = null;
    if (/^\s*[\[{]/.test(s)) { try { data = JSON.parse(s); } catch (e) { data = null; } }
    var week = data && !Array.isArray(data) && Array.isArray(data.week) && Object.keys(data).length === 1 ? data.week : data;
    if (Array.isArray(week) && week.every(isSpan) && (week.length || /week|hours/i.test(what))) {
      return [1, 2, 3, 4, 5, 6, 7].map(function (day) {
        var spans = week.filter(function (x) { return x.day === day; }).sort(function (a, b) { return a.from < b.from ? -1 : 1; });
        var times = spans.map(function (x) { return W('span', { from: clockTime(x.from), to: clockTime(x.to) }); }).join(', ');
        return W(spans.length ? 'hours' : 'closed', { day: W('day-' + day), times: times });
      }).join('\n');
    }
    var plain = function (x) { return typeof x === 'string' || typeof x === 'number'; };
    if (Array.isArray(data) && data.every(plain)) return data.length ? data.join('\n') : W('nothing');
    if (data && !Array.isArray(data) && Object.keys(data).every(function (k) { return plain(data[k]); })) {
      return Object.keys(data).map(function (k) { return k + ': ' + data[k]; }).join('\n') || W('nothing');
    }
    if (/rating$|answerType$/.test(what) && own('value-' + s)) return own('value-' + s);
    return s;
  }
  var none = function (v) { return v === null || v === undefined || v === ''; };
  /* An edit of a part that was empty is still an edit ("Before: Nothing"); in something new it is simply added. */
  function sortOf(line, isNew) {
    var what = str(line.what);
    if (/^(delete|remove)/.test(what)) return 'removed';
    if (/^add/.test(what)) return 'added';
    return isNew && none(line.before) && !none(line.after) ? 'added' : 'edit';
  }
  function changeLine(line, isNew) {
    var what = str(line.what), sort = sortOf(line, isNew), name = str(line.name), item = str(line.item);
    var li = el('li', 'line ' + sort);
    var head = el('p', 'line-what');
    if (sort !== 'edit') head.appendChild(el('span', 'line-tag', W(sort)));
    head.appendChild(el('strong', '', whatWord(what)));
    var value = sort === 'removed' ? line.before : line.after;
    var named = function (cls, text) { head.appendChild(el(sort === 'removed' ? 'del' : 'span', cls, text)); };
    if (item && item !== line.before && item !== line.after) named('line-item', item);
    if (name && name !== item && name !== line.where && name !== line.before && name !== line.after) named('line-name', name);
    li.appendChild(head);
    if (sort === 'edit' && !(none(line.before) && none(line.after))) {
      var pair = el('div', 'pair');
      ['before', 'after'].forEach(function (side) {
        var box = el('div', side);
        box.appendChild(el('span', 'side', W(side)));
        box.appendChild(el('p', 'value', readable(what, line[side])));
        pair.appendChild(box);
      });
      li.appendChild(pair);
    } else if (sort !== 'edit' && !none(value)) {
      var p = el('p', 'value');
      p.appendChild(el(sort === 'removed' ? 'del' : 'span', '', readable(what, value)));
      li.appendChild(p);
    }
    return li;
  }
  var LONG = 8, FIRST = 5;
  var counted = function (key, n) { return n === 1 ? W(key) : W(key + 's', { n: n }); };
  var ofWhat = function (lines, what) { return lines.filter(function (l) { return str(l.what) === what; }); };
  /* The lines by stop, in the order they came. A removed stop or item is a block of its own, with all that was in it:
     the server sends those right after its own line. */
  function blocksOf(lines) {
    var blocks = [], stops = Object.create(null), run = null;
    lines.forEach(function (line) {
      var what = str(line.what), where = str(line.where);
      if (run && where === run.where && (run.kind === 'stop'
        ? what === 'delete-item' || what === 'delete-line'
        : what === 'delete-line' && str(line.item) === run.name)) { run.lines.push(line); return; }
      run = null;
      if (what === 'delete-stop') blocks.push(run = { kind: 'stop', where: where, name: where, lines: [] });
      else if (what === 'delete-item') {
        var item = str(line.item);
        blocks.push(run = { kind: 'item', where: where, name: item, lines: [], line: line });
      } else {
        if (!stops[where]) blocks.push(stops[where] = { kind: 'place', where: where, lines: [] });
        stops[where].lines.push(line);
      }
    });
    return blocks;
  }
  /* One line on top of a change: how many stops, items, comments and other things it adds, removes and changes. What
     is inside an added or removed stop or item is that one's, and not counted again. */
  function summaryOf(lines, kind) {
    var sets = {}, inStop = Object.create(null), inItem = Object.create(null), added = Object.create(null);
    var put = function (verb, noun, key) {
      var k = verb + ' ' + noun;
      if (!sets[k]) sets[k] = Object.create(null);
      sets[k][key] = true;
    };
    lines.forEach(function (l) {
      if (l.what === 'add-stop') inStop[str(l.where)] = true;
      if (l.what === 'add-item') inItem[JSON.stringify([l.where, l.item])] = true;
      if (l.what === 'add-line') added[JSON.stringify([l.where, l.item, l.name])] = true;
    });
    blocksOf(lines).forEach(function (b, n) {
      if (b.kind !== 'place') { put('removes', b.kind, n); return; }
      b.lines.forEach(function (l, m) {
        var what = str(l.what), item = JSON.stringify([l.where, l.item]), line = JSON.stringify([l.where, l.item, l.name]);
        var at = n + '.' + m, newStop = inStop[str(l.where)];
        if (what === 'add-stop') put('adds', 'stop', at);
        else if (what === 'add-item') { if (!newStop) put('adds', 'item', at); }
        else if (what === 'add-line') { if (!newStop && !inItem[item]) put('adds', 'comment', at); }
        else if (what === 'delete-line') put('removes', 'comment', at);
        else if (what === 'stop' || what === 'move-stop') put('changes', 'stop', str(l.where));
        else if (what === 'item' || what === 'move-item' || what === 'system') { if (!inItem[item]) put('changes', 'item', item); }
        else if (/^line\./.test(what)) { if (!added[line]) put('changes', 'comment', line); }
        else put('changes', kind === 'setting' ? 'setting' : 'detail', at);
      });
    });
    var parts = [], last = '';
    ['stop', 'item', 'comment', 'detail', 'setting'].forEach(function (noun) {
      ['adds', 'removes', 'changes'].forEach(function (verb) {
        var set = sets[verb + ' ' + noun];
        if (!set) return;
        var n = Object.keys(set).length;
        parts.push(W('sum-' + verb, { what: noun === last ? n : counted('n-' + noun, n) }));
        last = noun;
      });
    });
    var all_ = parts.join(', ');
    return all_.charAt(0).toUpperCase() + all_.slice(1);
  }
  /* Every line, by where it is. A long change folds each place's lines away, with a count; what is removed stays in
     sight, and a removed stop or item says what goes with it. */
  function changeLines(lines, isNew) {
    var box = el('div', 'change-lines'), folds = [], seen = 0;
    var list = function (items) {
      var ul = el('ul');
      items.forEach(function (l) { ul.appendChild(changeLine(l, isNew)); });
      return ul;
    };
    var fold = function (div, where, words, inside) {
      var d = el('details');
      d.setAttribute('data-fold', JSON.stringify([where, ++seen]));
      d.appendChild(el('summary', '', words));
      d.appendChild(inside);
      folds.push(d);
      div.appendChild(d);
    };
    var names = function (items) {
      var ul = el('ul', 'names');
      items.forEach(function (l) { ul.appendChild(el('li', '', str(l.item))); });
      return ul;
    };
    var at = Object.create(null);
    blocksOf(lines).forEach(function (b) {
      // A stop's removed items stand under its own heading.
      var div = b.kind !== 'stop' && at[b.where];
      if (!div) {
        div = el('div', 'where');
        if (b.kind !== 'stop') {
          if (b.where) div.appendChild(el('h4', '', b.where));
          at[b.where] = div;
        }
        box.appendChild(div);
      }
      if (b.kind !== 'place') {
        var items = ofWhat(b.lines, 'delete-item').length, comments = counted('n-comment', ofWhat(b.lines, 'delete-line').length);
        if (b.kind === 'item' && !b.lines.length) { div.appendChild(list([b.line])); return; }
        var gone = el('p', 'gone');
        gone.appendChild(el('del', '', b.kind === 'stop'
          ? W('gone-stop', { name: b.name, items: counted('n-item', items), comments: comments })
          : W('gone-item', { name: b.name, comments: comments })));
        div.appendChild(gone);
        if (b.lines.length) fold(div, b.where, W('see-in'), list(b.lines));
        return;
      }
      var fresh = ofWhat(b.lines, 'add-item');
      // A new stop always says it is one and names its items, however much is folded.
      if (ofWhat(b.lines, 'add-stop').length && (fresh.length > FIRST || (lines.length > LONG && fresh.length))) {
        div.appendChild(list(ofWhat(b.lines, 'add-stop')));
        div.appendChild(names(fresh.slice(0, FIRST)));
        if (fresh.length > FIRST) fold(div, b.where, counted('more-item', fresh.length - FIRST), names(fresh.slice(FIRST)));
        var inside = b.lines.filter(function (l) { return str(l.what) !== 'add-stop'; });
        if (inside.length > fresh.length) fold(div, b.where, W('see-in'), list(inside));
        return;
      }
      var out = b.lines.filter(function (l) { return sortOf(l, isNew) === 'removed'; });
      var rest = b.lines.filter(function (l) { return sortOf(l, isNew) !== 'removed'; });
      if (lines.length <= LONG || rest.length < 2) div.appendChild(list(b.lines));
      else {
        if (out.length) div.appendChild(list(out));
        fold(div, b.where, W(!b.where ? 'more-nowhere' : 'more', { n: rest.length, where: b.where }), list(rest));
      }
    });
    if (folds.length > 1) {
      box.insertBefore(button('pill small open-all', W('open-all'), function () { folds.forEach(function (d) { d.open = true; }); }), box.firstChild);
    }
    return box;
  }
  function changeCard(c, at) {
    var card = el('article', 'change');
    var title = el('h3', '', str(c.title));
    title.id = 'change-' + at;
    title.tabIndex = -1;
    card.appendChild(el('p', 'badge', W(c['new'] ? 'change-new' : 'change-edit')));
    card.appendChild(title);
    if (str(c.why)) card.appendChild(el('p', 'why', c.why));
    var sum = summaryOf(arr(c.lines), c.kind);
    if (sum) card.appendChild(el('p', 'change-sum', sum));
    card.appendChild(changeLines(arr(c.lines), c['new'] === true));
    var acts = el('div', 'change-acts');
    var act = function (cls, key, action) {
      var b = button(cls, W(key), function () { decideChange(c.id, action); });
      b.setAttribute('aria-describedby', title.id);
      b.setAttribute('data-act', action);
      acts.appendChild(b);
    };
    if (own('change-' + c.state)) acts.appendChild(el('strong', 'state ' + c.state, W('change-' + c.state)));
    if (waiting(c)) act('pill dark', 'make', 'approve_change');
    if (c.state === 'draft') act('pill', 'leave', 'leave_out_change');
    if (c.can_undo && (c.state === 'approved' || c.state === 'left_out')) act('pill', 'undo', 'undo_change');
    card.appendChild(acts);
    return card;
  }
  /* A card is made again only when the change itself differs, so a look leaves open lists and the focus alone. */
  function drawChanges(changes, only) {
    var section = one('[data-changes]'), box = one('[data-change-list]');
    section.hidden = !changes.length;
    section.classList.toggle('only', only);
    one('[data-changes-title]').classList.toggle('unseen', only);
    var have = Object.create(null);
    all('article', box).forEach(function (a) { have[a.getAttribute('data-change')] = a; });
    changes.forEach(function (c, i) {
      var key = String(c.id), card = have[key], sig = JSON.stringify(c);
      delete have[key];
      if (!card || card.getAttribute('data-sig') !== sig) {
        var was = Object.create(null), focused = false, held = false;
        if (card) {
          all('details', card).forEach(function (d) { was[d.getAttribute('data-fold')] = d.open; });
          focused = card.contains(document.activeElement);
          held = card.contains(changeSay);
        }
        var next = changeCard(c, i);
        next.setAttribute('data-change', key);
        next.setAttribute('data-sig', sig);
        all('details', next).forEach(function (d) { d.open = !!was[d.getAttribute('data-fold')]; });
        if (held) next.insertBefore(changeSay, next.lastChild);
        if (card) box.replaceChild(next, card);
        card = next;
        if (box.children[i] !== card) box.insertBefore(card, box.children[i] || null);
        if (focused) one('h3', card).focus();
      } else if (box.children[i] !== card) box.insertBefore(card, box.children[i] || null);
      all('button[data-act]', card).forEach(function (b) { b.disabled = S.busy; });
    });
    Object.keys(have).forEach(function (k) { box.removeChild(have[k]); });
  }
  var changeBy = function (id) { return changesOf().filter(function (c) { return c.id === id; })[0]; };
  var cardOf = function (id) { return all('[data-change-list] article').filter(function (a) { return a.getAttribute('data-change') === String(id); })[0]; };
  function decideChange(id, action) {
    if (S.busy) return;
    S.busy = true;
    say(null);
    setText(one('[data-change-word]'), '');
    drawReview();
    enqueue(function () {
      return change({ action: action, change: id }).then(function (r) {
        if (!good(r)) {
          var why = r.json ? str(r.json.error) : '';
          var card = cardOf(id);
          if (card) card.insertBefore(changeSay, card.lastChild);
          say(why === 'changed' ? (action === 'undo_change' ? 'change-since' : 'change-changed') : why === 'role' ? 'change-role' : why === 'full' ? 'full' : 'change-failed');
          if (why) look();
          return;
        }
        var now = changeBy(id);
        if (now) setText(one('[data-change-word]'), W('said-change-' + now.state, { name: str(now.title) }));
      }).then(function () {
        S.busy = false;
        if (S.view !== 'review') return;
        drawReview();
        // The button that was pressed may be gone, or was greyed out meanwhile: the focus goes back to its change.
        var card = cardOf(id);
        if (card && (!document.activeElement || document.activeElement === document.body)) one('h3', card).focus();
      });
    });
  }

  function drawFinding(f) {
    var article = one('[data-article]');
    article.hidden = !f;
    if (!f) return;
    var same = article.getAttribute('data-id') === String(f.id);
    article.setAttribute('data-id', String(f.id));
    var draft = f.state === 'draft', files = fileMap();
    setText(one('[data-place]'), str(f.place));
    FIELDS.forEach(function (k) {
      var input = one('[data-f="' + k + '"]'), v = value(f, k);
      if (!same || (input.value !== v && !(S.dirty[f.id] && k in S.dirty[f.id]))) input.value = v;
      input.disabled = !draft;
    });
    var rating = value(f, 'rating');
    all('[data-rating]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-rating') === rating));
      b.disabled = !draft;
    });

    var photos = arr(f.files).filter(function (id) { return files[id] && files[id].kind === 'photo'; });
    var at = Math.min(S.shot[f.id] || 0, Math.max(0, photos.length - 1));
    S.shot[f.id] = at;
    var img = one('[data-photo]');
    img.hidden = !photos.length;
    one('[data-no-photo]').hidden = !!photos.length;
    if (photos.length) {
      var p = files[photos[at]];
      img.alt = W('photo-of', { name: str(p.name) });
      picture(img, photos[at]);
      var when = typeof p.taken_at === 'number' ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(p.taken_at)) : '';
      setText(one('[data-caption]'), [W('photo-of', { name: str(p.name) }), when].filter(Boolean).join(', '));
    } else { img.removeAttribute('src'); img.removeAttribute('data-file-id'); setText(one('[data-caption]'), ''); }
    one('[data-shots]').hidden = photos.length < 2;
    setText(one('[data-shot-count]'), W('shot', { n: at + 1, total: photos.length }));

    var from = one('[data-from]');
    clear(from);
    var quoted = Object.create(null);
    var name = function (id) { return files[id] ? str(files[id].name) : str(id); };
    arr(f.quotes).forEach(function (q) { quoted[q.file] = true; from.appendChild(el('li', '', W('quote', { words: str(q.words), name: name(q.file) }))); });
    arr(f.files).forEach(function (id) {
      if (!quoted[id]) from.appendChild(el('li', '', W('from-' + (files[id] ? files[id].kind : 'photo'), { name: name(id) })));
    });
    one('[data-look]').hidden = !f.look_closely;
    setText(one('[data-check]'), str(f.check_note));
    one('[data-check-none]').hidden = !!str(f.check_note) || !!f.look_closely;

    var open = waiting(f);
    one('[data-need-rating]').hidden = !(draft && !rating);
    var approve = one('[data-approve]');
    approve.hidden = !(open && rating);
    one('[data-leave]').hidden = !draft;
    one('[data-undo]').hidden = open;
    all('[data-decided]').forEach(function (s) { s.hidden = s.getAttribute('data-decided') !== f.state; });
    [approve, one('[data-leave]'), one('[data-undo]')].forEach(function (b) { b.disabled = S.busy; });
  }

  function drawOthers(house) {
    var panel = one('[data-others]'), box = one('[data-places]');
    var files = fileMap(), used = Object.create(null);
    mineOf(S.house).forEach(function (f) { arr(f.files).forEach(function (id) { used[id] = true; }); });
    var other = function (id) { return !used[id] && files[id] && files[id].kind === 'photo' && !str(files[id].aside); };
    var groups = [], seen = Object.create(null);
    arr(house && house.places).forEach(function (p) {
      arr(p.files).forEach(function (id) { seen[id] = true; });
      var ids = arr(p.files).filter(other);
      if (ids.length) groups.push({ name: str(p.name), ids: ids });
    });
    var loose = arr(S.job.files).filter(function (f) { return f.inspection_id === S.house && !seen[f.id] && other(f.id); }).map(function (f) { return f.id; });
    if (loose.length) groups.push({ name: W('no-place'), ids: loose });
    panel.hidden = !groups.length;
    var sig = JSON.stringify([S.house, groups]);
    if (box.getAttribute('data-sig') !== sig) {
      box.setAttribute('data-sig', sig);
      clear(box);
      groups.forEach(function (g) {
        var div = el('div', 'place-group');
        div.appendChild(el('h3', '', g.name));
        div.appendChild(thumbs(g.ids, files, 8));
        box.appendChild(div);
      });
    }
    var done = house ? filedAll(house) : false;
    var button_ = one('[data-file]');
    button_.hidden = done || !groups.some(function (g) { return g.name !== W('no-place'); });
    var n = house && typeof house.filed === 'number' ? house.filed : 0;
    setText(one('[data-filed]'), done ? W('filed-all') : S.filedSaid[S.house] && n ? W('filed-some', { n: n, total: house.photos }) : '');
  }
  function filedAll(h) { return h.filed === true || (typeof h.filed === 'number' && h.photos > 0 && h.filed >= h.photos); }

  /* ---- deciding ---------------------------------------------------------------------------------------------- */

  function findingBy(id) { return arr(S.job && S.job.findings).filter(function (f) { return f.id === id; })[0]; }
  /* Sends what was changed and not yet kept. True when nothing is left unsaved. */
  function save(id) {
    var d = S.dirty[id], f = findingBy(id);
    if (!d || !Object.keys(d).length || !f || f.state !== 'draft') return Promise.resolve(true);
    var sent = Object.assign({}, d);
    return change(Object.assign({ action: 'edit', finding: id }, sent)).then(function (r) {
      if (!good(r)) { say(r.status === 409 && r.json && r.json.error === 'changed' ? 'changed' : 'save'); return false; }
      var now = S.dirty[id];
      if (now) Object.keys(sent).forEach(function (k) { if (now[k] === sent[k]) delete now[k]; });
      if (now && !Object.keys(now).length) delete S.dirty[id];
      say(null);
      drawReview();
      return true;
    });
  }
  function typed(k, v) {
    var id = S.at[S.house], f = findingBy(id);
    if (!f || f.state !== 'draft') return;
    if (!S.dirty[id]) S.dirty[id] = {};
    S.dirty[id][k] = v;
  }
  function decide(action) {
    var f = current();
    if (!f || S.busy) return;
    var id = f.id, house = S.house;
    S.busy = true;
    say(null);
    setText(one('[data-done-word]'), '');
    drawFinding(f);
    enqueue(function () {
      var before = action === 'approve' || action === 'leave_out' ? save(id) : Promise.resolve(true);
      return before.then(function (ok) {
        if (!ok) return null;
        return change({ action: action, finding: id }).then(function (r) {
          if (!good(r)) {
            var why = r.status === 409 && r.json ? str(r.json.error) : '';
            say(why === 'rating' || why === 'published' || why === 'changed' ? why : 'failed');
            if (why) look();
            return;
          }
          var now = findingBy(id);
          if (action !== 'undo') {
            var mine = mineOf(house), i = mine.map(function (x) { return x.id; }).indexOf(id);
            var next = mine.slice(i + 1).concat(mine.slice(0, i)).filter(waiting)[0];
            if (next) S.at[house] = next.id;
          }
          setText(one('[data-done-word]'), W('said-' + (action === 'undo' ? 'undo' : now ? now.state : 'approved'), { name: now ? str(now.title) : '' }));
        });
      }).then(function () {
        S.busy = false;
        if (S.view !== 'review') return;
        drawReview();
        // The button that was pressed may be gone now: the focus goes to the finding on screen.
        if (!document.activeElement || document.activeElement === document.body) {
          var b = one('[data-list] button[aria-pressed="true"]');
          if (b) b.focus();
        }
      });
    });
  }

  /* Leaves out the small ones still waiting, one after the other. Each can be brought back. */
  function leaveSmall() {
    if (S.busy) return;
    var ids = mineOf(S.house).filter(function (f) { return isSmall(f) && f.state === 'draft'; }).map(function (f) { return f.id; });
    var done = 0;
    S.busy = true;
    say(null);
    setText(one('[data-done-word]'), '');
    drawReview();
    enqueue(function () {
      return ids.reduce(function (before, id) {
        return before.then(function (ok) {
          return ok && change({ action: 'leave_out', finding: id }).then(function (r) { if (good(r)) done++; return good(r); });
        });
      }, Promise.resolve(true)).then(function () {
        S.busy = false;
        if (S.view !== 'review') return;
        drawReview();
        setText(one('[data-done-word]'), W(done === ids.length ? 'said-small' : 'said-small-some', { n: done }));
        one('[data-house-name]').focus();
      });
    });
  }

  /* ---- wiring ------------------------------------------------------------------------------------------------ */

  if (app) {
    all('[data-web]').forEach(function (e) { e.hidden = true; });
    all('[data-app]').forEach(function (e) { e.hidden = false; });
    one('[data-allow]').addEventListener('click', allowFolder);
    one('[data-errand-add]').addEventListener('click', function () {
      allowFolder().then(function () { if (S.job) { tend(S.job); drawErrand(); } });
    });
    one('[data-errand-no]').addEventListener('click', function () {
      var errand = S.job && S.job.errand;
      if (!errand) return;
      delete S.needs[errand.id];
      say(null);
      enqueue(function () { return change({ action: 'no_errand', errand: errand.id, why: 'no_folders' }).then(function (r) { if (!good(r)) say('failed'); else one('[data-work-title]').focus(); }); });
    });
  }
  one('[data-pick-files]').addEventListener('click', function () { one('[data-files]').click(); });
  one('[data-pick-folder]').addEventListener('click', function () { one('[data-folder]').click(); });
  ['[data-files]', '[data-folder]'].forEach(function (sel) {
    var input = one(sel);
    input.addEventListener('change', function () { add([].slice.call(input.files)); input.value = ''; });
  });
  var drop = one('[data-drop]');
  // A file dropped beside the box must not open in place of the page.
  ['dragover', 'drop'].forEach(function (n) { window.addEventListener(n, function (e) { e.preventDefault(); }); });
  drop.addEventListener('dragover', function (e) { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', function () { drop.classList.remove('over'); });
  drop.addEventListener('drop', function (e) {
    e.preventDefault();
    drop.classList.remove('over');
    dropped(e.dataTransfer).then(add);
  });
  one('[data-cant-clear]').addEventListener('click', function () { S.cant = []; drawFiles(); one('[data-pick-files]').focus(); });
  one('[data-start]').addEventListener('click', start);
  permit.querySelector('[data-permit-yes]').addEventListener('click', allowAI);
  permit.querySelector('[data-permit-no]').addEventListener('click', function () { permit.close(); });
  all('[data-example]').forEach(function (b) {
    b.addEventListener('click', function () {
      var ask = one('[data-ask]');
      ask.value = b.textContent.trim();
      say(null);
      ask.focus();
    });
  });
  one('[data-jump]').addEventListener('click', function () { var h = one('[data-changes-title]'); h.scrollIntoView(); h.focus({ preventScroll: true }); });
  one('[data-ask]').addEventListener('input', function () { if (!one('[data-say="words"]').hidden) say(null); });
  one('[data-resend]').addEventListener('click', function () { upload(S.sending.missing); });
  one('[data-restart]').addEventListener('click', function () { one('[data-unstarted]').hidden = true; S.sending.failed = false; drawSending(); finish(S.sending); });

  one('[data-stop]').addEventListener('click', function () { this.hidden = true; one('[data-stop-sure]').hidden = false; one('[data-stop-no]').focus(); });
  one('[data-stop-no]').addEventListener('click', function () { one('[data-stop-sure]').hidden = true; one('[data-stop]').hidden = false; one('[data-stop]').focus(); });
  one('[data-stop-yes]').addEventListener('click', function () {
    say(null);
    enqueue(function () { return change({ action: 'stop' }).then(function (r) { if (!good(r)) say('failed'); else one('[data-work-title]').focus(); }); });
  });
  one('[data-small-out]').addEventListener('click', leaveSmall);
  one('[data-carry]').addEventListener('click', function () {
    var b = this;
    b.disabled = true;
    say(null);
    enqueue(function () {
      return change({ action: 'carry_on' }).then(function (r) {
        var why = r.status === 409 && r.json ? str(r.json.error) : '';
        if (good(r)) one('[data-work-title]').focus();
        else if (needsPermission(r)) askPermission(function () { b.click(); });
        else say(why === 'busy' ? 'busy' : why === 'allowance' ? 'used-up' : 'failed');
      }).then(function () { b.disabled = false; }, function (e) { b.disabled = false; throw e; });
    });
  });
  one('[data-review]').addEventListener('click', function () { say(null); show('review'); drawReview(); one('[data-house-name]').focus(); });
  function toWork() { say(null); show('work'); drawWork(); one('[data-work-title]').focus(); }
  one('[data-to-work]').addEventListener('click', toWork);
  one('[data-back-work]').addEventListener('click', toWork);

  FIELDS.forEach(function (k) {
    var input = one('[data-f="' + k + '"]');
    // A title is one line, however wide it wraps.
    if (k === 'title') input.addEventListener('beforeinput', function (e) { if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') e.preventDefault(); });
    input.addEventListener('input', function () { typed(k, input.value); });
    input.addEventListener('change', function () {
      var id = S.at[S.house];
      typed(k, input.value);
      enqueue(function () { return save(id); });
    });
  });
  all('[data-rating]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = S.at[S.house];
      typed('rating', b.getAttribute('data-rating'));
      drawReview();
      enqueue(function () { return save(id); });
    });
  });
  one('[data-prev]').addEventListener('click', function () { turn(-1); });
  one('[data-next]').addEventListener('click', function () { turn(1); });
  function turn(by) {
    var f = current(), files = fileMap();
    if (!f) return;
    var n = arr(f.files).filter(function (id) { return files[id] && files[id].kind === 'photo'; }).length;
    if (!n) return;
    S.shot[f.id] = ((S.shot[f.id] || 0) + by + n) % n;
    drawFinding(f);
  }
  one('[data-approve]').addEventListener('click', function () { decide('approve'); });
  one('[data-leave]').addEventListener('click', function () { decide('leave_out'); });
  one('[data-undo]').addEventListener('click', function () { decide('undo'); });
  one('[data-file]').addEventListener('click', function () {
    var b = this, house = S.house;
    b.disabled = true;
    say(null);
    enqueue(function () {
      // The server files 60 photos at a time: asked again while each ask files more.
      var round = function (before) {
        return change({ action: 'file_photos', inspection: house }).then(function (r) {
          if (!good(r)) { say(r.status === 409 && r.json && r.json.error === 'published' ? 'published' : 'failed'); return null; }
          S.filedSaid[house] = true;
          var h = arr(r.json.inspections).filter(function (x) { return x.id === house; })[0];
          if (h && typeof h.filed === 'number' && !filedAll(h) && h.filed > before) return round(h.filed);
          return null;
        });
      };
      var h = arr(S.job.inspections).filter(function (x) { return x.id === house; })[0];
      return round(h && typeof h.filed === 'number' ? h.filed : 0).then(function () { b.disabled = false; if (S.view === 'review') drawReview(); });
    });
  });

  document.querySelector('[data-home]').addEventListener('click', function () {
    if (window.location.hash) window.history.pushState(null, '', window.location.pathname);
    goHome();
    one('[data-ask]').focus();
  });
  one('[data-again]').addEventListener('click', route);
  window.addEventListener('hashchange', route);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') { if (!app) clearTimeout(S.timer); return; }
    if (S.job && active(S.job.state)) look();
  });
  window.addEventListener('beforeunload', function (e) {
    if (S.sending || Object.keys(S.dirty).length || S.entries.length) { e.preventDefault(); e.returnValue = ''; }
  });

  if (!auth.who()) { signedOut(); return; }
  main.hidden = false;
  route();
  watch();
})();
