/* Bring your own emails (2026-12-27, Ro: "What if these people already have their own email designs"): on /emails, an
   inspector pastes an old email, chooses its file, or forwards it to an address of theirs. The email-bring function
   reads it: their words with our blanks where the old client's details were, and the look of it. They check it beside
   the email a new client would get, answer what it wasn't sure of, change any word, and use it. The words are kept
   where they always were (emails.js save, the automation_settings row the phone keeps too); the look by email-bring.
   The same editor changes the words of any of the five messages.
   Words are kept lightly marked, as inspyx-mobile _shared/email_own.ts reads them: **bold**, "# " a heading, "- " a
   list line, [words](address), {{blank}}, and a backslash before a mark meant as itself.
   This file says no words: the page holds every sentence. */
(function () {
  'use strict';
  var E = window.InspyxEmails, auth = window.InspyxAuth, root = document.querySelector('[data-bring]');
  if (!E || !auth || !root) return;
  var DEADLINE = 45000, FILE_MAX = 8 * 1024 * 1024, POLL = 20000;
  var BLANKS = ['client_first_name', 'client_name', 'address', 'city', 'date', 'time', 'date_time', 'hours', 'services', 'total', 'inspector_name', 'company', 'company_phone'];
  var ASK = 0xe020, NUM = 0xe100;   // a question's place in the words: ASK, then NUM + its number (blanks.ts)
  var LIMIT = { subject: 200, body: 5000 };
  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };
  var make = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  var showOne = function (el, attr, which) { all('[' + attr + ']', el).forEach(function (x) { x.hidden = x.getAttribute(attr) !== which; }); };
  var word = E.words;

  // ---- the editor -------------------------------------------------------------------------------------------------
  var TOKEN = /\\([\\*[\]#-])|(\*\*)|\[((?:\\.|[^[\]\\])*)\]\(([^()\s]*)\)|\{\{([^{}]*)\}\}|\ue020([\ue100-\uf8ff])/g;
  function chip(name) {
    var c = make('span', 'emb-chip', word('blank-' + name) || name);
    c.contentEditable = 'false'; c.dataset.blank = name;
    return c;
  }
  /* [text]'s words, links and blanks put into [into]. */
  function inline(text, into, bold, asks, plain) {
    var at = 0, m;
    var put = function (t) { if (t === '') return; into.appendChild(bold ? make('b', '', t) : document.createTextNode(t)); };
    var re = plain ? /\{\{([^{}]*)\}\}/g : new RegExp(TOKEN.source, 'g');
    while ((m = re.exec(text)) !== null) {
      put(text.slice(at, m.index));
      at = m.index + m[0].length;
      if (plain) { into.appendChild(chip(m[1])); continue; }
      if (m[1] !== undefined) put(m[1]);
      else if (m[2] !== undefined) bold = !bold;
      else if (m[4] !== undefined) {
        var a = make('span', /^\{\{(?:link|pay_link)\}\}$/.test(m[4]) ? 'emb-btn' : 'emb-a');
        a.dataset.href = m[4];
        inline(m[3], a, bold, asks, false);
        into.appendChild(a);
      } else if (m[5] !== undefined) { var c = chip(m[5]); if (bold) { var b = make('b'); b.appendChild(c); c = b; } into.appendChild(c); }
      else {
        var id = m[6].charCodeAt(0) - NUM, q = (asks || []).filter(function (x) { return x.id === id; })[0], s = make('span', 'emb-ask');
        s.dataset.ask = id;
        if (bold) s.dataset.bold = '1';
        if (q) fillAsk(s, q);
        into.appendChild(s);
      }
    }
    put(text.slice(at));
  }
  function fillAsk(s, q) {
    s.textContent = '';
    var t = q.pick === 'keep' ? q.keep : q.pick === 'blank' ? q.blank : '';
    s.classList.toggle('emb-gone', t === '');
    if (t !== '') inline(t, s, s.dataset.bold === '1', null, false);
  }
  /* The words as the inspector left them, marked again: runs of text, false at a line break, null at a block's edge. */
  function escaped(t) { return t.replace(/[\\*[\]]/g, '\\$&'); }
  function runsOf(node, bold, href, out) {
    [].forEach.call(node.childNodes, function (n) {
      if (n.nodeType === 3) { var t = n.nodeValue.replace(/[\u200b\ue000-\uf8ff]/g, '').replace(/[\u00a0\r\n\t]/g, ' '); if (t !== '') out.push({ t: escaped(t), b: bold, href: href }); return; }
      if (n.nodeType !== 1) return;
      if (n.dataset.blank) { out.push({ t: '{{' + n.dataset.blank + '}}', b: bold, href: href }); return; }
      if (n.tagName === 'BR') { if (n.nextSibling) out.push(false); return; }
      if (LINES.test(n.tagName)) { out.push(null); runsOf(n, bold, href, out); out.push(null); return; }
      runsOf(n, bold || /^(?:B|STRONG)$/.test(n.tagName), n.dataset.href || href, out);
    });
    return out;
  }
  var LINES = /^(?:DIV|P|LI|UL|OL|H[1-6])$/;
  function markedLine(runs, kind) {
    var groups = [], line = '';
    runs.forEach(function (r) { var g = groups[groups.length - 1]; if (g && g.href === r.href) g.runs.push(r); else groups.push({ href: r.href, runs: [r] }); });
    groups.forEach(function (g) {
      var t = '', at = 0;
      while (at < g.runs.length) {
        var b = g.runs[at].b, x = '';
        while (at < g.runs.length && g.runs[at].b === b) x += g.runs[at++].t;
        // A bold mark never stands beside a space inside it.
        var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(x);
        t += b && m[2] !== '' ? m[1] + '**' + m[2] + '**' + m[3] : x;
      }
      line += g.href && t.trim() !== '' ? '[' + t.trim() + '](' + g.href + ')' : t;
    });
    line = line.replace(/[ ]{2,}/g, ' ').replace(/ +([,.;!?])/g, '$1').trim();
    if (kind === 'h') return line === '' ? '' : '# ' + line;
    if (kind === 'li') return line === '' ? null : '- ' + line;
    return line.replace(/^([#-])(?=\s|$)/, '\\$1');
  }
  function editor(host, o) {
    var box = make('div', 'emb-box'), last = null;
    box.contentEditable = 'true'; box.spellcheck = true;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-label', word(o.subject ? 'edit-subject' : o.sign ? 'edit-sign' : 'edit-body'));
    if (!o.subject) box.setAttribute('aria-multiline', 'true');
    host.appendChild(box);
    var tools = make('span', 'emb-tools'), add = make('select');
    add.setAttribute('aria-label', word('add-blank'));
    if (!o.sign) tools.appendChild(add);   // a signature is the same for everyone
    if (!o.subject) {
      var bold = make('button', 'emb-bold', word('add-bold'));
      bold.type = 'button';
      bold.addEventListener('mousedown', function (e) { e.preventDefault(); });
      bold.addEventListener('click', function () { box.focus(); document.execCommand('bold'); changed(); });
      tools.appendChild(bold);
    }
    host.appendChild(tools);
    function choices() {
      add.textContent = '';
      var first = make('option', '', word('add-blank')); first.value = ''; add.appendChild(first);
      BLANKS.forEach(function (b) { var x = make('option', '', word('blank-' + b)); x.value = b; add.appendChild(x); });
    }
    choices();
    document.addEventListener('selectionchange', function () {
      var s = document.getSelection();
      if (s.rangeCount && box.contains(s.anchorNode)) last = s.getRangeAt(0).cloneRange();
    });
    add.addEventListener('change', function () {
      var name = add.value; add.value = '';
      if (!name) return;
      var r = last && box.contains(last.startContainer) ? last : null;
      if (!r) { r = document.createRange(); var end = o.subject ? box : box.lastElementChild || box; r.selectNodeContents(end); r.collapse(false); }
      r.deleteContents();
      var c = chip(name), after = document.createTextNode('\u200b');
      r.insertNode(after); r.insertNode(c);
      box.focus();
      var s = document.getSelection(); s.removeAllRanges();
      var to = document.createRange(); to.setStart(after, 1); to.collapse(true); s.addRange(to);
      changed();
    });
    box.addEventListener('keydown', function (e) { if (o.subject && e.key === 'Enter') e.preventDefault(); });
    // Only words come in by pasting: no one else's styles, pictures or code.
    box.addEventListener('paste', function (e) {
      e.preventDefault();
      var t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      document.execCommand('insertText', false, o.subject ? t.replace(/\s+/g, ' ') : t);
    });
    box.addEventListener('drop', function (e) { e.preventDefault(); });
    box.addEventListener('input', changed);
    function changed() { api.touched = true; if (o.change) o.change(); }
    var api = {
      box: box, touched: false,
      set: function (text, asks) {
        box.textContent = ''; api.touched = false;
        if (o.subject) { inline(text.replace(/\s+/g, ' '), box, false, null, true); return; }
        text.split('\n').forEach(function (raw) {
          var line = raw.trim(), kind = /^# /.test(line) ? 'h' : /^- /.test(line) ? 'li' : 'p', d = make('div');
          d.dataset.kind = kind;
          inline(kind === 'p' ? line : line.slice(2), d, false, asks, false);
          if (!d.firstChild) d.appendChild(make('br'));
          box.appendChild(d);
        });
        lay();
      },
      get: function () {
        if (o.subject) return runsOf(box, false, '', []).filter(Boolean).map(function (r) { return r.t.replace(/\\([\\*[\]])/g, '$1'); }).join('').replace(/\s+/g, ' ').trim();
        // Words, bold and blanks lying loose in the box (it was emptied and typed in again) are one line, up to a break.
        var lines = [], taken = takenOut(), rows = [], loose = null;
        [].forEach.call(box.childNodes, function (n) {
          if (n.nodeType === 1 && LINES.test(n.tagName)) { loose = null; rows.push([n, n]); return; }
          if (!loose) { loose = make('div'); rows.push([null, loose]); }
          loose.appendChild(n.cloneNode(true));
        });
        rows.forEach(function (row) {
          var el = row[0], holder = row[1];
          if (el && taken.indexOf(el) >= 0) return;
          var kind = el && el.dataset.kind || (el && el.tagName === 'LI' ? 'li' : 'p'), run = [], got = 0;
          var end = function (force) { if (run.length || force) { var t = markedLine(run, kind); if (t !== null) lines.push(t); got++; run = []; } };
          runsOf(holder, false, '', []).forEach(function (r) { if (r) run.push(r); else end(r === false); });
          end(got === 0);
        });
        return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      },
      asks: function (q) { all('[data-ask="' + q.id + '"]', box).forEach(function (s) { fillAsk(s, q); }); lay(); },
      focusAsk: function (id, on) { all('[data-ask="' + id + '"]', box).forEach(function (s) { s.classList.toggle('emb-lit', on); }); },
    };
    /* The lines whose only words were taken out, and one that only led to such lines ("Your client portal:"), as
       email-bring's settle leaves them out. */
    function takenOut() {
      var rows = all('[data-kind]', box), bare = function (d) { return d.textContent.trim() === '' && !$('[data-blank]', d); };
      var gone = rows.map(function (d) { return bare(d) && !!$('[data-ask]', d); });
      return rows.filter(function (d, i) {
        if (gone[i]) return true;
        if (!/:\s*$/.test(d.textContent) || $('[data-blank], [data-ask]', d)) return false;
        var j = i + 1;
        while (j < rows.length && bare(rows[j]) && !gone[j]) j++;
        if (!gone[j]) return false;
        while (gone[j]) j++;
        return j >= rows.length || bare(rows[j]);
      });
    }
    function lay() {
      var taken = takenOut(), blank = true;   // the line above is a blank one: another beside it, left by a line taken out, isn't drawn
      all('[data-kind]', box).forEach(function (d) {
        var none = d.textContent.trim() === '' && !$('[data-blank]', d), gone = taken.indexOf(d) >= 0 || (none && blank);
        d.classList.toggle('emb-gone', gone);
        if (!gone) blank = none;
      });
    }
    return api;
  }
  function wordsProblem(subject, body) {
    if (subject === '' || body === '') return 'empty';
    return Array.from(subject).length > LIMIT.subject || Array.from(body).length > LIMIT.body ? 'long' : null;
  }

  // ---- what the server keeps --------------------------------------------------------------------------------------
  var look = null, standard = {}, put = null;   // [put]: the look taken off, until the page is left
  function ask(body) {
    return auth.ask('email-bring', body, DEADLINE).then(function (r) { if (r === null) { window.location.replace('/signin'); throw new Error('out'); } return r; });
  }
  function state() {
    var at = changes;
    return ask({ action: 'get' }).then(function (r) {
      if (r.status !== 200 || !r.json) return;
      // Asked before a change of the look was: what it says of the look is old.
      if (at === changes && waiting === 0) look = r.json.look || null;
      standard = r.json.standard || standard;
      $('[data-forward]', root).hidden = !r.json.address;
      $('[data-address]', root).textContent = r.json.address || '';
      inbox(r.json.inbox || []);
      turnedAway(r.json.turned || null);
      drawLook(); drawWords();
    }).catch(function () { /* asked again below */ });
  }
  function inbox(list) {
    var ul = $('[data-inbox-list]', root);
    $('[data-inbox]', root).hidden = list.length === 0;
    ul.textContent = '';
    list.forEach(function (m) {
      var li = make('li'), open = make('button', 'btn small', word('inbox-look')), drop = make('button', 'btn quiet small', word('inbox-drop'));
      open.type = drop.type = 'button';
      li.appendChild(make('span', '', m.subject || word('inbox-none'))); li.appendChild(open); li.appendChild(drop);
      open.addEventListener('click', function () { read({ id: m.id }); });
      drop.addEventListener('click', function () { drop.disabled = true; ask({ action: 'drop', id: m.id }).then(state, state); });
      ul.appendChild(li);
    });
  }
  /* The last forwarded email that wasn't let in, for a day or until one is: why, and where to send it from. */
  function turnedAway(t) {
    var why = t && (t.why === 'unproved' || (t.why === 'other' && Array.isArray(t.own) && t.own.length > 0)) ? t.why : '';
    if (why === 'other') {
      $('[data-turned-from]', root).textContent = t.from;
      $('[data-turned-own]', root).textContent = t.own.join(word('turned-or'));
    }
    showOne(root, 'data-turned', why);
  }
  function drawLook() {
    var box = $('[data-look]');
    box.hidden = E.readOnly() || !(look || put);
    showOne(box, 'data-look-say', look ? 'on' : 'off');
    $('[data-look-off]', box).hidden = !look; $('[data-look-back]', box).hidden = !!look;
    $('[data-look-edit]', box).hidden = !look;
    if (look && !lookSign.touched) lookSign.set(look.sign.join('\n'));
  }
  /* One change of the look at a time, in the order they were asked for; the buttons that change it wait. */
  var looks = Promise.resolve(), changes = 0, waiting = 0;
  function lookBusy(n) { waiting += n; all('[data-sign-save], [data-look-off], [data-look-back]').forEach(function (b) { b.disabled = waiting > 0; }); }
  function setLook(l) {
    changes++; lookBusy(1);
    var done = looks.then(function () { return keepLook(l); });
    looks = done.then(function () { lookBusy(-1); });
    return done;
  }
  function keepLook(l) {
    return ask({ action: 'look', look: l }).then(function (r) {
      if (r.status !== 200) return false;
      if (l === null) put = look; else put = null;
      look = r.json.look; drawLook(); E.again();
      return true;
    }, function () { return false; });
  }
  var lookSign = editor($('[data-look] [data-sign]'), { sign: true });
  $('[data-sign-save]').addEventListener('click', function () {
    if (!look) return;
    var sent = lookSign.get();
    // Typed on while it was on its way: the newer words stay, for the next save.
    setLook(signed(look, lookSign)).then(function (kept) { $('[data-sign-bad]').hidden = kept; if (kept && lookSign.get() === sent) { lookSign.touched = false; drawLook(); } });
  });
  $('[data-look-off]').addEventListener('click', function () { setLook(null); });
  $('[data-look-back]').addEventListener('click', function () { if (put) setLook(put); });

  // ---- one old email ----------------------------------------------------------------------------------------------
  var source = null, got = null, subjectBox, bodyBox, signBox, timer = 0, round = 0, chose = false;   // [chose]: the inspector said whether to use its look
  function step(name) { showOne(root, 'data-step', name); }
  function bad(which) { showOne(root, 'data-bring-bad', which || ''); }
  /* Nothing on the review can be pressed or typed while an answer that changes it is on its way. */
  function hold(on) { $('[data-step="review"]', root).inert = on; }
  function read(what, as) {
    source = what; bad('');
    var mine = ++round, send = { action: 'read' };
    Object.keys(what).forEach(function (k) { send[k] = what[k]; });
    if (as) { send.as = as; hold(true); $('[data-use-bad]', root).hidden = true; } else step('reading');
    return ask(send).then(function (r) {
      if (mine !== round) return;
      hold(false);
      if (r.status === 200 && r.json && r.json.email) {
        // Another use for the same email: words already changed, or questions answered, stay as they are.
        var mended = !!as && !!got && bodyBox && (subjectBox.touched || bodyBox.touched), asks = got && got.asks;
        got = r.json.email;
        if (mended) got.asks = asks;
        review(mended, !!as); return;
      }
      if (as) { stay(); return; }
      step('start');
      bad(r.status === 413 ? 'large' : r.status === 410 ? 'gone' : r.status === 400 ? (r.json && r.json.error === 'mail' ? 'mail' : 'empty') : 'down');
    }, function () { if (mine !== round) return; hold(false); if (as) { stay(); return; } step('start'); bad('down'); });
  }
  function stay() { $('[data-kind]', root).value = got.kind; $('[data-use-bad]', root).hidden = false; }
  var paste = $('[data-paste]', root), readIt = $('[data-read]', root), file = $('[data-file]', root), dropAt = $('[data-drop]', root);
  paste.addEventListener('paste', function (e) {
    var c = e.clipboardData; if (!c) return;
    var html = c.getData('text/html'), text = c.getData('text/plain');
    if (c.files && c.files.length && !html && !text) { e.preventDefault(); take(c.files[0]); return; }
    if (!html && !text) return;
    e.preventDefault();
    read(html ? { html: html } : { text: text });
  });
  paste.addEventListener('input', function () { readIt.hidden = paste.value.trim() === ''; });
  readIt.addEventListener('click', function () { read({ text: paste.value }); });
  $('[data-pick]', root).addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () { if (file.files[0]) take(file.files[0]); file.value = ''; });
  dropAt.addEventListener('dragover', function (e) { e.preventDefault(); dropAt.classList.add('emb-over'); });
  dropAt.addEventListener('dragleave', function () { dropAt.classList.remove('emb-over'); });
  dropAt.addEventListener('drop', function (e) {
    e.preventDefault(); dropAt.classList.remove('emb-over');
    var d = e.dataTransfer;
    if (d.files && d.files.length) { take(d.files[0]); return; }
    var html = d.getData('text/html'), text = d.getData('text/plain');
    if (html || text) read(html ? { html: html } : { text: text });
  });
  function take(f) {
    if (f.size > FILE_MAX) { bad('large'); return; }
    var r = new FileReader();
    r.onerror = function () { bad('mail'); };
    r.onload = function () {
      if (/\.html?$/i.test(f.name) || f.type === 'text/html') { read({ html: String(r.result) }); return; }
      if (/\.txt$/i.test(f.name)) { read({ text: String(r.result) }); return; }
      read({ mail: String(r.result).split(',')[1] || '' });   // after "data:...;base64,"
    };
    if (/\.(?:html?|txt)$/i.test(f.name) || f.type === 'text/html') r.readAsText(f); else r.readAsDataURL(f);
  }
  $('[data-copy]', root).addEventListener('click', function () {
    var at = $('[data-address]', root), said = function () { showOne(root, 'data-copy-l', 'copied'); setTimeout(function () { showOne(root, 'data-copy-l', 'copy'); }, 2500); };
    var hand = function () { var s = document.getSelection(), g = document.createRange(); g.selectNodeContents(at); s.removeAllRanges(); s.addRange(g); if (document.execCommand('copy')) said(); };
    if (navigator.clipboard) navigator.clipboard.writeText(at.textContent).then(said, hand); else hand();
  });

  var isMessage = function () { return E.ids.indexOf(got.kind) >= 0; };
  /* The words as they stand. Only the sign-and-pay email has a pay link apart from its link (Codex on #1225): words
     read as that one and then picked for another use have the one link every email has. */
  var bodyWords = function () { var b = bodyBox.get(); return got.kind === 'sign_and_pay' ? b : b.replace(/\{\{pay_link\}\}/g, '{{link}}'); };
  /* [mended]: the words in the boxes stay; [again]: it is the same email, for another use. */
  function review(mended, again) {
    step('review');
    if (!again) chose = false;
    var kind = $('[data-kind]', root); kind.value = got.kind;
    showOne(root, 'data-kind-say', got.kind === 'report' ? 'report' : got.kind === 'other' ? 'other' : got.sure ? '' : 'unsure');
    var words = isMessage();
    $('[data-wording]', root).hidden = !words; $('[data-client-only]', root).hidden = !words;
    showOne(root, 'data-use-l', words ? 'words' : 'look');
    if (!subjectBox) {
      subjectBox = editor($('[data-subject]', root), { subject: true, change: later });
      bodyBox = editor($('[data-words]', root), { change: later });
      signBox = editor($('[data-sign]', root), { sign: true, change: later });
    }
    if (!mended) {
      subjectBox.set(got.subject || (standard[got.kind] && standard[got.kind].subject) || '');
      bodyBox.set(got.body, got.asks);
    }
    if (!again || !signBox.touched) signBox.set(got.look.sign.join('\n'));
    questions(words);
    var watch = $('[data-watch]', root), list = $('[data-watch-list]', root);
    watch.hidden = got.watch.length === 0; list.textContent = '';
    got.watch.forEach(function (w) { list.appendChild(make('mark', '', w)); });
    // What was filled in, and what was left out.
    var swaps = $('[data-swaps-list]', root), left = $('[data-left-list]', root); swaps.textContent = left.textContent = '';
    got.swaps.forEach(function (s) { var li = make('li'); li.appendChild(make('s', '', s.from)); var to = make('span'); inline(s.to, to, false, null, true); li.appendChild(to); swaps.appendChild(li); });
    got.left.forEach(function (l) { var li = make('li', '', l.what); li.appendChild(make('small', '', word('why-' + l.why))); left.appendChild(li); });
    $('[data-swaps]', root).hidden = !words || got.swaps.length === 0; $('[data-left]', root).hidden = !words || got.left.length === 0;
    var url = got.reviewUrl, offer = !!url && !E.reviewProblem(url) && !E.reviewUrl();
    $('[data-review-row]', root).hidden = !offer; $('[data-review-link]', root).textContent = offer ? url : '';
    // The first look brought in stays, unless this one has their logo or their colors and that one had none.
    var drawn = function (l) { return (l.logo ? 2 : 0) + (l.top || l.foot || l.page !== l.card ? 1 : 0); };
    if (!again || !words || !chose) $('[data-use-look]', root).checked = !look || !words || drawn(got.look) > drawn(look);
    signs();
    $('[data-no-logo]', root).hidden = !got.logoMissing;
    $('[data-use-bad]', root).hidden = true; showOne(root, 'data-words-bad', '');
    $('[data-review-h]', root).focus({ preventScroll: true });
    root.scrollIntoView({ block: 'start' });
    preview();
  }
  function questions(words) {
    var ol = $('[data-asks-list]', root); ol.textContent = '';
    $('[data-asks]', root).hidden = !words || got.asks.length === 0;
    got.asks.forEach(function (q) {
      var li = make('li'), text = make('p', 'emb-q'), at = q.text.indexOf(q.hit), acts = make('div', 'emb-picks');
      li.appendChild(make('small', '', word('say-' + q.say)));
      if (at < 0) text.textContent = q.text;
      else { text.appendChild(document.createTextNode(q.text.slice(0, at))); text.appendChild(make('mark', '', q.hit)); text.appendChild(document.createTextNode(q.text.slice(at + q.hit.length))); }
      li.appendChild(text);
      ['drop', 'keep', 'blank'].forEach(function (p) {
        if (p === 'blank' && !q.blank) return;
        var b = make('button', 'emb-pick', word('pick-' + p)); b.type = 'button'; b.dataset.pick = p;
        b.setAttribute('aria-pressed', String(q.pick === p));
        b.addEventListener('click', function () { q.pick = p; bodyBox.touched = true; all('[data-pick]', acts).forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.pick === p)); }); bodyBox.asks(q); later(); });
        acts.appendChild(b);
      });
      li.addEventListener('mouseenter', function () { bodyBox.focusAsk(q.id, true); });
      li.addEventListener('mouseleave', function () { bodyBox.focusAsk(q.id, false); });
      li.appendChild(acts); ol.appendChild(li);
    });
  }
  $('[data-kind]', root).addEventListener('change', function (e) { read(source, e.target.value); });
  function signs() { $('[data-sign-row]', root).hidden = !$('[data-use-look]', root).checked; }
  $('[data-use-look]', root).addEventListener('change', function () { chose = true; signs(); later(); });
  /* [l] with the signature as it stands in [box]. */
  function signed(l, box) { var x = JSON.parse(JSON.stringify(l)); x.sign = box.get().split('\n').filter(Boolean); return x; }
  function later() { clearTimeout(timer); timer = setTimeout(preview, 450); }
  var asked = 0;
  function preview() {
    clearTimeout(timer);
    var mine = ++asked, words = isMessage(), body = { messageId: words ? got.kind : 'booking_confirmed', role: 'client' };
    if (words) {
      var s = subjectBox.get(), b = bodyWords(), problem = wordsProblem(s, b);
      showOne(root, 'data-words-bad', problem || '');
      if (problem) return;
      body.subject = s; body.body = b;
    }
    if (body.messageId === 'booking_confirmed' && !E.hasAgreement()) body.toSign = false;
    if ($('[data-use-look]', root).checked) body.look = signed(got.look, signBox);
    auth.ask('automation-preview', body, DEADLINE).then(function (r) {
      if (mine !== asked) return;
      var fine = !!r && r.status === 200 && r.json && typeof r.json.html === 'string' && r.json.html !== '';
      $('[data-pre-failed]', root).hidden = fine; $('[data-pre]', root).hidden = !fine;
      if (!fine) return;
      $('[data-pre-subject]', root).textContent = r.json.subject;
      E.showDesigned($('[data-pre]', root), word('frame-title'), r.json.html);
    }, function () { if (mine === asked) { $('[data-pre-failed]', root).hidden = false; $('[data-pre]', root).hidden = true; } });
  }
  function start() { got = source = null; round++; asked++; paste.value = ''; readIt.hidden = true; bad(''); step('start'); }
  $('[data-cancel]', root).addEventListener('click', start);
  $('[data-again]', root).addEventListener('click', function () { start(); paste.focus(); });
  $('[data-use]', root).addEventListener('click', function (e) {
    var words = isMessage(), id = got.kind, s = words ? subjectBox.get() : '', b = words ? bodyWords() : '', button = e.currentTarget;
    if (words && wordsProblem(s, b)) return;
    var useLook = $('[data-use-look]', root).checked, link = !$('[data-review-row]', root).hidden && $('[data-use-review]', root).checked ? got.reviewUrl : null;
    if (!words && !useLook) { start(); return; }
    // Nothing can be typed that this save would miss.
    hold(true);
    button.disabled = true; $('[data-use-bad]', root).hidden = true;
    var from = source && source.id;
    (useLook ? setLook(signed(got.look, signBox)) : Promise.resolve(true)).then(function (kept) {
      if (!kept) return false;
      if (!words && !link) return true;
      return E.save(function (d) {
        if (words) { d.messages[id].subject = s; d.messages[id].body = b; d.messages[id].on = true; }
        if (link) d.googleReviewUrl = link;
      });
    }).then(function (kept) {
      hold(false); button.disabled = false;
      if (!kept) { $('[data-use-bad]', root).hidden = false; return; }
      if (from) ask({ action: 'drop', id: from }).then(state, state);
      E.again();
      showOne(root, 'data-done', words ? 'words' : 'look');
      $('[data-done-say]', root).hidden = !words;
      $('[data-done-name]', root).textContent = words ? word('name-' + id) : '';
      step('done');
      $('[data-done-h]', root).focus({ preventScroll: true });
      root.scrollIntoView({ block: 'nearest' });
    });
  });

  // ---- the words of each message ----------------------------------------------------------------------------------
  var own = {};
  E.ids.forEach(function (id) {
    var li = E.cards[id], box = $('[data-edit]', li), w = {
      box: box, subject: editor($('[data-subject]', box), { subject: true }), body: editor($('[data-words]', box), {}),
    };
    own[id] = w;
    $('[data-words-save]', box).addEventListener('click', function () {
      var s = w.subject.get(), b = w.body.get(), problem = wordsProblem(s, b);
      showOne(box, 'data-words-bad', problem || '');
      if (problem) return;
      E.save(function (d) { d.messages[id].subject = s; d.messages[id].body = b; }).then(function (kept) { if (kept) { settled(w, s, b); drawWords(); E.again(); } });
    });
    $('[data-words-std]', box).addEventListener('click', function () {
      var s = w.subject.get(), b = w.body.get();
      showOne(box, 'data-words-bad', '');
      E.save(function (d) { delete d.messages[id].subject; delete d.messages[id].body; }).then(function (kept) { if (kept) { settled(w, s, b); w.has = undefined; drawWords(); E.again(); } });
    });
  });
  /* What was in the boxes when the save was asked for is done with; anything typed since is still theirs to save. */
  function settled(w, s, b) {
    if (w.subject.get() === s && w.body.get() === b) w.subject.touched = w.body.touched = false;
  }
  function drawWords() {
    if (!E.loaded()) return;
    E.ids.forEach(function (id) {
      var w = own[id], s = E.settingOf(id), std = standard[id], mine = s.subject !== null || s.body !== null;
      $('[data-yours]', w.box).hidden = !mine; $('[data-words-std]', w.box).hidden = !mine;
      var subject = s.subject !== null ? s.subject : std && std.subject, body = s.body !== null ? s.body : std && std.body;
      // Without the standard words there is nothing to begin from; words being changed are never drawn over.
      w.box.hidden = E.readOnly() || subject === undefined || body === undefined;
      if (w.box.hidden || w.subject.touched || w.body.touched || w.has === subject + '\n' + body) return;
      w.has = subject + '\n' + body;
      w.subject.set(subject); w.body.set(body);
    });
  }

  function role() {
    var ro = E.readOnly();
    root.hidden = ro || !E.loaded();
    all('[data-bring] input, [data-bring] select, [data-bring] textarea, .emb-tools select').forEach(function (x) { x.disabled = ro; });
    drawLook(); drawWords();
  }
  document.addEventListener('inspyx:emails', role);
  document.addEventListener('inspyx:role', role);
  role();
  if (!E.readOnly()) state();
  setInterval(function () { if (document.visibilityState === 'visible' && !E.readOnly() && !$('[data-step="start"]', root).hidden) state(); }, POLL);
})();
