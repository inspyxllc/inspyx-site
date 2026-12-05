/* Agreements (2026-11-16, Inspyx 4): the inspector's agreements on the web, the same list as on their phone.
   Moises's dashboard interview, answer 5: "business setup (... agreements, company profile, logo, signature)";
   business setup phase 2 (the lead's answers of 2026-11-16).
   How: the sync function keeps each agreement as a row (legal_documents) and the one clients sign as one more
   (legal_default, id "signs"), newest change wins. This page pulls every row once, then what changed after its
   point, every half minute while in view and when it comes back into view. It writes a row whole, as the phone's
   LegalLibrary would: a trimmed name and words (Dart's trim), a new change time past the row's last one, a deletion
   as a mark. The first agreement becomes the one clients sign, as on the phone. It checks the caps every place
   keeps (a name of at most 120 characters, words of at most 100,000 bytes) before it sends; the server holds the
   same rules and has the last word: a change it keeps out is said so.
   The list is in the phone's order: the one clients sign first (the one chosen, or the first left when that one is
   deleted), then the rest by name.
   This file says no words. The page holds every sentence. */
(function () {
  'use strict';
  var main = document.querySelector('[data-agr]');
  var auth = window.InspyxAuth;
  if (!main || !auth) return;
  var DEADLINE = 20000, POLL = 30000, NAME_MAX = 120, WORDS_MAX_BYTES = 100000;
  // The profile is read only, for the preview's own blanks (his name, company and license).
  var KINDS = ['legal_documents', 'legal_default', 'inspector_profile'], SIGNS = 'signs';

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var all = function (sel, el) { return [].slice.call((el || document).querySelectorAll(sel)); };
  var tpl = function (name) { return document.querySelector('template[data-t="' + name + '"]').content.firstElementChild.cloneNode(true); };
  var showOne = function (el, attr, which) { all('[' + attr + ']', el).forEach(function (x) { x.hidden = x.getAttribute(attr) !== which; }); };
  var words = (function () {
    var box = document.querySelector('template[data-t="words"]').content;
    return function (key) { var w = box.querySelector('[data-w="' + key + '"]'); return w ? w.textContent : ''; };
  })();

  // ---- the rows, as the server keeps them ------------------------------------------------------------------------

  var me = null;
  var rows = Object.create(null);   // "kind/id" -> {kind, id, updated_at, deleted_at, data}
  var point = null, loaded = false, pulling = null, again = false, failing = false;

  function take(r) {
    if (!r || KINDS.indexOf(r.kind) < 0 || typeof r.id !== 'string' || !r.data || r.data.ownerAccountId !== me) return;
    var k = r.kind + '/' + r.id, held = rows[k];
    if (!held || r.updated_at >= held.updated_at) rows[k] = r;
  }

  /* One exchange: sends [push], brings what changed after the point. */
  function exchange(push) {
    return auth.ask('sync', { push: push, after: point, limit: 500 }, DEADLINE).then(function (r) {
      if (r === null) { window.location.replace('/signin'); return null; }
      if (r.status !== 200 || !r.json || !Array.isArray(r.json.rows)) throw new Error('sync');
      r.json.rows.forEach(take);
      if (r.json.next) point = r.json.next;
      return r.json;
    });
  }

  function pull() {
    if (pulling) { again = true; return pulling; }
    var loop = function () { return exchange([]).then(function (a) { return a && a.more ? loop() : null; }); };
    pulling = loop().then(function () {
      loaded = true; failing = false;
    }, function () {
      failing = true;
    }).then(function () {
      pulling = null;
      render();
      if (again) { again = false; pull(); }
    });
    return pulling;
  }

  /* Sends [push] (rows of one change), then pulls the rest. Answers 'saved', 'refused' or 'failed'. */
  function send(push) {
    return exchange(push).then(function (answer) {
      if (answer === null) return 'failed';
      var sent = function (s) { return push.some(function (p) { return p.kind === s.kind && p.id === s.id; }); };
      var mine = (answer.skipped || []).filter(sent);
      // A pushed row the server didn't apply: it holds a newer copy (a phone change a moment earlier, or a clock
      // ahead), which the pull shows. Not saved.
      var stale = (answer.applied || []).filter(function (a) { return a.applied === false && sent(a); });
      var outcome = mine.length === 0 && stale.length === 0 ? 'saved' : 'refused';
      return (answer.more ? pull() : Promise.resolve()).then(function () { render(); return outcome; });
    }, function () { return 'failed'; });
  }

  /* Dart's String.trim, which the phone uses: Unicode White_Space and the byte-order mark at both ends (it also
     takes U+0085, which JavaScript's trim keeps), by one scan from each end. */
  var SPACE = [0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x20, 0x85, 0xa0, 0x1680, 0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005,
    0x2006, 0x2007, 0x2008, 0x2009, 0x200a, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff];
  function dartTrim(s) {
    var start = 0, end = s.length;
    while (start < end && SPACE.indexOf(s.charCodeAt(start)) >= 0) start++;
    while (end > start && SPACE.indexOf(s.charCodeAt(end - 1)) >= 0) end--;
    return s.slice(start, end);
  }
  var characters = function (s) { return Array.from(s).length; };
  var bytes = function (s) { return new TextEncoder().encode(s).length; };

  /* The live documents of one kind: 'agreement' (an inspection's) or 'reinspection' (a reinspection's own). */
  var standing = function (kind) {
    kind = kind || 'agreement';
    return Object.keys(rows).map(function (k) { return rows[k]; }).filter(function (r) {
      return r.kind === 'legal_documents' && r.deleted_at === null && r.data.deletedAt == null && r.data.kind === kind;
    }).map(function (r) { return r.data; });
  };
  var signsRow = function () { var r = rows['legal_default/' + SIGNS]; return r ? r.data : null; };

  /* The phone's order (legal_library.dart's _agreementsNow): by name, then when made; the one chosen first. */
  function agreements() {
    var list = byName(standing('agreement'));
    var chosen = signsRow(), at = chosen ? list.findIndex(function (d) { return d.id === chosen.agreementId; }) : -1;
    if (at > 0) list.unshift(list.splice(at, 1)[0]);
    return list;
  }
  /* A reinspection's: by name, then when made; never a default. The phone also puts the one it used last first, but
   * when each was used stays on that phone (it is not in the synced row), so the web can only order by name. */
  function reinspections() {
    return byName(standing('reinspection'));
  }
  function byName(docs) {
    return docs.sort(function (a, b) {
      var x = a.title.toLowerCase(), y = b.title.toLowerCase();
      return x < y ? -1 : x > y ? 1 : (a.createdAt - b.createdAt);
    });
  }

  /* A new change time: now, or just past the row's last one. */
  var nextAt = function (data) { var t = Date.now(); return data && data.updatedAt >= t ? data.updatedAt + 1 : t; };
  // [base]: the copy the dialog opened with, sent with a change so the server merges field by field (the app's
  // sync/merge.ts): a field left as it was keeps what the server holds now, so another device's change to it stands.
  var wire = function (kind, data, base) {
    var row = { kind: kind, id: data.id, updated_at: data.updatedAt, deleted_at: data.deletedAt, data: data };
    if (base && !data.deletedAt && base.id === data.id) row.base = base;
    return row;
  };
  var newId = function () { return window.crypto.randomUUID(); };
  function signsWire(agreementId) {
    var at = nextAt(signsRow());
    return wire('legal_default', { id: SIGNS, ownerAccountId: me, agreementId: agreementId, updatedAt: at, deletedAt: null });
  }

  // ---- what shows ------------------------------------------------------------------------------------------------

  var DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  function say(which) { showOne(main, 'data-say', which || ''); }
  function readOnly() {
    var role = window.InspyxRole;
    return role && typeof role.setsCompanySettings === 'function' ? !role.setsCompanySettings() : document.documentElement.getAttribute('data-role') === 'inspector';
  }
  function applyDialogReadOnly() {
    var ro = readOnly();
    form.elements.name.disabled = ro;
    form.elements.words.disabled = ro;
    form.elements.signs.disabled = ro;
    $('button[type="submit"]', form).hidden = ro;
    all('[data-edit-only]', form).forEach(function (el) { el.hidden = ro; });
    all('[data-blank]', form).forEach(function (b) { b.disabled = ro; });
    showOne($('[data-close]', form), 'data-close-label', ro ? 'close' : 'cancel');
    if (ro) {
      $('[data-delete]', form).hidden = true;
      $('[data-starter]', form).hidden = true;
      $('[data-only="choose"]', form).hidden = true;
    } else if (editing) {
      var re = kind === 'reinspection';
      var docs = agreements();
      var signs = !re && docs.length > 0 && docs[0].id === editing.id;
      $('[data-delete]', form).hidden = false;
      $('[data-only="choose"]', form).hidden = signs || re;
      $('[data-only="signs"]', form).hidden = !signs || re;
    }
  }
  function applyReadOnly() {
    var ro = readOnly();
    $('[data-role-ro]', main).hidden = !ro;
    var how = $('.agr-how', main);
    if (how) how.hidden = ro;
    all('[data-add]', main).forEach(function (b) { b.hidden = ro; });
    all('[data-starter-open]', main).forEach(function (b) { b.hidden = ro || !starter; });
    all('[data-starter-open-re]', main).forEach(function (b) { b.hidden = ro || !starterRe; });
    all('[data-edit]', main).forEach(function (b) { showOne(b, 'data-edit-label', ro ? 'view' : 'edit'); });
    if (dialog.open) {
      if (ro && !editing) dialog.close();
      else applyDialogReadOnly();
    }
  }

  function render() {
    showOne(main, 'data-live', failing ? 'offline' : loaded ? 'live' : 'connecting');
    applyReadOnly();
    if (!loaded) { showOne(main, 'data-state', failing ? 'failed' : 'loading'); return; }
    showOne(main, 'data-state', '');
    all('[data-group]', main).forEach(function (g) { g.hidden = false; });
    var list = $('[data-list]', main), docs = agreements();
    $('[data-empty]', main).hidden = docs.length > 0;
    list.textContent = '';
    docs.forEach(function (d, i) {
      var card = tpl('agreement');
      card.setAttribute('data-id', d.id);
      $('[data-v="name"]', card).textContent = d.title;
      $('[data-v="line"]', card).textContent = [i === 0 ? words('signs') : null, words('edited') + ' ' + DATE.format(new Date(d.updatedAt))].filter(Boolean).join(' · ');
      $('[data-edit]', card).addEventListener('click', function () { open(d, i === 0, 'agreement'); });
      list.appendChild(card);
    });
    var reList = $('[data-list-re]', main), re = reinspections();
    $('[data-empty-re]', main).hidden = re.length > 0;
    reList.textContent = '';
    re.forEach(function (d) {
      var card = tpl('agreement');
      card.setAttribute('data-id', d.id);
      $('[data-v="name"]', card).textContent = d.title;
      $('[data-v="line"]', card).textContent = words('edited') + ' ' + DATE.format(new Date(d.updatedAt));
      $('[data-edit]', card).addEventListener('click', function () { open(d, false, 'reinspection'); });
      reList.appendChild(card);
    });
    applyReadOnly();
  }

  // ---- one agreement ---------------------------------------------------------------------------------------------

  var dialog = $('[data-dialog]'), form = $('[data-form]');
  var editing = null;   // the agreement being changed, or null for a new one
  var kind = 'agreement';   // the kind the dialog is for: 'agreement' or 'reinspection'
  // A new agreement's id and times, given when the dialog opens and kept for every Save in it: a Save that failed
  // may still have landed, and a retry must change that same row, never make a second.
  var draft = null;

  function armDelete(armed) {
    var b = $('[data-delete]', form);
    b.setAttribute('data-armed', armed ? '1' : '0');
    showOne(b, 'data-arm', armed ? '1' : '0');
  }

  function open(d, signs, k) {
    var ro = readOnly();
    if (ro && !d) return;
    editing = d;
    kind = k === 'reinspection' ? 'reinspection' : 'agreement';
    var re = kind === 'reinspection';
    draft = d ? null : { id: newId(), createdAt: null, updatedAt: 0 };
    showOne(form, 'data-title', (d ? 'edit' : 'new') + (re ? '-re' : ''));
    all('[data-re-only]', form).forEach(function (b) { b.hidden = !re; });
    form.elements.name.value = d ? d.title : '';
    form.elements.words.value = d ? d.body : '';
    form.elements.signs.checked = false;
    tab(ro ? 'preview' : 'write');
    $('[data-starter]', form).hidden = ro || !!d || !starterOf(kind);
    // Only an inspection agreement is ever the one clients sign.
    $('[data-only="choose"]', form).hidden = ro || !d || signs || re;
    $('[data-only="signs"]', form).hidden = !d || !signs || re;
    $('[data-delete]', form).hidden = ro || !d;
    armDelete(false);
    showOne(form, 'data-problem', '');
    say('');
    brought = { filled: 0, signatures: 0, unknown: [] };
    showBrought();
    applyDialogReadOnly();
    dialog.showModal();
    if (ro) $('[data-close]', form).focus();
    else form.elements.name.focus();
  }

  function fields() {
    var name = dartTrim(form.elements.name.value), body = dartTrim(form.elements.words.value);
    if (name === '') return { problem: 'name' };
    if (characters(name) > NAME_MAX) return { problem: 'name_long' };
    if (body === '') return { problem: 'words' };
    if (bytes(body) > WORDS_MAX_BYTES) return { problem: 'words_long' };
    return { title: name, body: body };
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (readOnly()) return;
    var f = fields();
    showOne(form, 'data-problem', f.problem || '');
    if (f.problem) return;
    // An edit is dated after the freshest copy held, not the one the dialog opened with: after a Save refused for a
    // newer copy from elsewhere (its pull brought that copy), Save again keeps what is on screen. Last writer wins.
    var was = editing, held = was ? rows['legal_documents/' + was.id] : null;
    var at = nextAt(was ? (held ? held.data : was) : draft);
    if (!was) {
      if (draft.createdAt === null) draft.createdAt = at;
      draft.updatedAt = at;
    }
    var data = {
      id: was ? was.id : draft.id,
      ownerAccountId: me,
      kind: kind,
      title: f.title,
      body: f.body,
      createdAt: was ? was.createdAt : draft.createdAt,
      updatedAt: at,
      deletedAt: null,
    };
    var push = [wire('legal_documents', data, was)];
    // The first agreement becomes the one clients sign (the phone's add); one ticked here becomes it too.
    // Never a reinspection agreement: a reinspection's has no default, and an inspection never signs one.
    if (kind === 'agreement' && ((!was && standing('agreement').length === 0) || (was && form.elements.signs.checked))) push.push(signsWire(data.id));
    finish(push, 'saved');
  });

  $('[data-delete]', form).addEventListener('click', function () {
    if (readOnly()) return;
    var b = $('[data-delete]', form);
    if (b.getAttribute('data-armed') !== '1') { armDelete(true); return; }
    var copy = Object.assign({}, editing), when = Date.now(), held = rows['legal_documents/' + editing.id];
    var last = held ? held.data.updatedAt : copy.updatedAt;
    copy.updatedAt = last >= when ? last + 1 : when;
    copy.deletedAt = when;
    finish([wire('legal_documents', copy)], 'deleted');
  });

  /* Sends one change; closes the dialog and says so when it is kept, else keeps the dialog open and says why. */
  var busy = false;
  function finish(push, done) {
    if (readOnly() || busy) return;
    busy = true;
    all('button', dialog).forEach(function (b) { b.disabled = true; });
    send(push).then(function (outcome) {
      busy = false;
      all('button', dialog).forEach(function (b) { b.disabled = false; });
      if (outcome === 'saved') { dialog.close(); say(done); applyReadOnly(); return; }
      applyDialogReadOnly();
      say(outcome);
    });
  }

  all('[data-close]').forEach(function (b) { b.addEventListener('click', function () { dialog.close(); }); });
  all('[data-add="agreement"]').forEach(function (b) { b.addEventListener('click', function () { open(null, false, 'agreement'); }); });
  all('[data-add="reinspection"]').forEach(function (b) { b.addEventListener('click', function () { open(null, false, 'reinspection'); }); });

  // ---- the starter, the blanks and the preview (job 7, W14) --------------------------------------------------------

  // The starter is offered only while the page holds it (it waits on Moises's word: tools/starter_agreement_draft.html).
  var starterTpl = document.querySelector('template[data-t="starter"]');
  var starter = starterTpl ? starterTpl.content : null;
  var starterReTpl = document.querySelector('template[data-t="starter-re"]');
  var starterRe = starterReTpl ? starterReTpl.content : null;
  /* The starter for the kind the dialog is for. */
  function starterOf(k) { return k === 'reinspection' ? starterRe : starter; }
  all('[data-starter-open]').forEach(function (b) { b.hidden = !starter; });
  all('[data-starter-open-re]').forEach(function (b) { b.hidden = !starterRe; });
  all('[data-only-starter]').forEach(function (p) { p.hidden = !starter; });
  all('[data-no-starter]').forEach(function (p) { p.hidden = !!starter; });
  // The starter's name and words in the dialog: only for a new one, and never over words he has typed.
  function useStarter() {
    if (readOnly()) return;
    var w = form.elements.words;
    if (dartTrim(w.value) !== '' && !window.confirm(words('replace'))) return;
    var from = starterOf(kind);
    if (!from) return;
    if (dartTrim(form.elements.name.value) === '') form.elements.name.value = $('[data-s="name"]', from).textContent;
    w.value = $('[data-s="words"]', from).textContent;
    showUnknown();
    tab('preview');
  }
  $('[data-starter]', form).addEventListener('click', useStarter);
  all('[data-starter-open]').forEach(function (b) { b.addEventListener('click', function () { open(null, false, 'agreement'); useStarter(); }); });
  all('[data-starter-open-re]').forEach(function (b) { b.addEventListener('click', function () { open(null, false, 'reinspection'); useStarter(); }); });

  // A blank goes where he is typing, as one piece.
  all('[data-blank]', form).forEach(function (b) {
    b.addEventListener('click', function () {
      if (readOnly()) return;
      var w = form.elements.words, at = w.selectionStart == null ? w.value.length : w.selectionStart;
      w.setRangeText(b.getAttribute('data-blank'), at, w.selectionEnd == null ? at : w.selectionEnd, 'end');
      w.focus();
      showUnknown();
    });
  });

  // ---- another app's blanks (switch, 2026-11-27) -----------------------------------------------------------------
  // Words pasted in from Spectora, ISN, Horizon or Palmtech have their blanks written Inspyx's way by the phone's own
  // code (inspyx_import.js: placeholder_translate.dart), and the dialog says what was done. A client's initial spot
  // becomes an [Initials] box; a signature spot is taken out (the client signs once, at the end, as always). The blanks
  // Inspyx can't fill are named under the words, as the phone's editor names them, and marked in the preview.
  var brought = { filled: 0, signatures: 0, unknown: [] };
  var reader = function () {
    var r = window.inspyxImport;
    return r && typeof r.placeholders === 'function' && typeof r.unknownBlanks === 'function' ? r : null;
  };
  var put = function (key, n, list) { return words(key).replace('{n}', String(n)).replace('{list}', list || ''); };
  // The one line about blanks once something came from another app: what was filled, and the ones Inspyx can't fill
  // that the words hold now (brought in or typed since), so they go from it as he replaces them.
  var broughtAny = function () { return brought.filled > 0 || brought.signatures > 0 || brought.unknown.length > 0; };
  function broughtLine(still) {
    var b = brought, parts = [];
    if (!broughtAny()) return '';
    if (b.filled > 0) parts.push(b.filled === 1 ? words('filled-1') : put('filled-n', b.filled));
    if (still.length > 0) parts.push(put('not-known', still.length, still.join(', ')));
    var head = parts.join(' · ');
    if (b.signatures === 0) return head;
    var sign = b.signatures === 1 ? words('sign-1') : put('sign-n', b.signatures);
    return head ? head + '. ' + sign : sign;
  }
  function showBrought() { showUnknown(); }
  // The blanks in the words that Inspyx can't fill, each once; none while the phone's reader hasn't loaded.
  function unknownNow() {
    var r = reader();
    if (!r) return [];
    try { var u = JSON.parse(r.unknownBlanks(form.elements.words.value)); return Array.isArray(u) ? u : []; } catch (e) { return []; }
  }
  function showUnknown() {
    var u = unknownNow(), top = $('[data-brought]', form), el = $('[data-unknown]', form), line = broughtLine(u);
    top.textContent = line;
    top.hidden = !line;
    top.classList.toggle('agr-look', u.length > 0);
    // One line about them: the one above, once something came from another app.
    var own = broughtAny() ? '' : u.length === 0 ? '' : u.length === 1 ? put('cant-fill-1', 1, u[0]) : put('cant-fill-n', u.length, u.join(', '));
    el.textContent = own;
    el.hidden = !own;
  }
  form.elements.words.addEventListener('input', showUnknown);
  form.elements.words.addEventListener('paste', function (e) {
    if (readOnly()) return;
    var r = reader(), cd = e.clipboardData;
    if (!r || !cd) return;
    var text = cd.getData('text/plain');
    if (!text) return;
    var t;
    try { t = JSON.parse(r.placeholders(text, 'agreement')); } catch (err) { return; }
    if (!t || t.status !== 'ok' || !t.changes.length) return;
    // Words already written Inspyx's way paste as they are: nothing came from another app ({{ name }} tidied is his own).
    var came = function (c) { return t.unknown.indexOf(c.to) < 0 || c.from.slice(0, 2) !== '{{'; };
    if (!t.changes.some(came)) return;
    e.preventDefault();
    var w = form.elements.words, from = w.selectionStart == null ? w.value.length : w.selectionStart;
    w.setRangeText(t.text, from, w.selectionEnd == null ? from : w.selectionEnd, 'end');
    t.changes.forEach(function (c) { if (c.to !== '' && t.unknown.indexOf(c.to) < 0) brought.filled++; });
    brought.signatures += t.signatures_moved;
    t.unknown.forEach(function (u) { if (brought.unknown.indexOf(u) < 0) brought.unknown.push(u); });
    showBrought();
  });

  function tab(which) {
    // The tab pattern (WAI-ARIA): the chosen tab is the one Tab reaches; arrow keys move between them.
    all('[data-tab]', form).forEach(function (t) { var on = t.getAttribute('data-tab') === which; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    showOne(form, 'data-pane', which);
    if (which === 'preview') paint();
  }
  all('[data-tab]', form).forEach(function (t) { t.addEventListener('click', function () { tab(t.getAttribute('data-tab')); }); });
  all('[data-tab]', form).forEach(function (t) {
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
      var tabs = all('[data-tab]', form), i = tabs.indexOf(t);
      var next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
      e.preventDefault();
      tab(tabs[next].getAttribute('data-tab'));
      tabs[next].focus();
    });
  });

  // Without the phone's reader (it didn't load): the offered blanks as the editor writes them, by their names.
  var BLANK = /\[(Client name|Property address|Inspection date|Fee|Your name|Your company|License number|Today's date|Buyer's agent|Listing agent)\]/g;
  var NAMED = { 'Client name': 'clientName', 'Property address': 'propertyAddress', 'Inspection date': 'inspectionDate', Fee: 'fee',
    'Your name': 'inspectorName', 'Your company': 'company', 'License number': 'licenseNumber', "Today's date": 'today',
    "Buyer's agent": 'buyerAgent', 'Listing agent': 'listingAgent' };
  // A reinspection agreement's own blanks, by the page's buttons (each names its blank): the page holds the words.
  all('[data-re-only][data-name]').forEach(function (b) { NAMED[b.textContent.trim()] = b.getAttribute('data-name'); });
  // A spot the client initials, as the signing page counts one (sign/core.ts SPOT).
  var SPOT = /\[[ \t\u00a0]*initials[ \t\u00a0]*\]/gi;
  // Every blank in [para] as the app reads it: {start, end, blank (its name, or null when Inspyx can't fill it), raw}.
  function blanksIn(para) {
    var r = reader(), out = [], m;
    if (r && typeof r.agreementBlanks === 'function') {
      try { out = JSON.parse(r.agreementBlanks(para)); } catch (e) { out = []; }
    } else {
      BLANK.lastIndex = 0;
      while ((m = BLANK.exec(para))) out.push({ start: m.index, end: BLANK.lastIndex, blank: NAMED[m[1]] });
    }
    SPOT.lastIndex = 0;
    while ((m = SPOT.exec(para))) out.push({ start: m.index, end: SPOT.lastIndex, spot: true });
    return out.sort(function (a, b) { return a.start - b.start; });
  }
  var DAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  // What each blank reads as in the preview, and whose it is: his own from his profile, a sample client's, or missing.
  // What each blank reads as in the preview, and whose it is: his own from his profile, a sample client's (and sample
  // agents'), or missing. By the blank's name in the app (agreement_blanks.dart's AgreementBlank).
  function fill(blank) {
    var p = rows['inspector_profile/profile'], d = p && p.deleted_at === null ? p.data : {};
    var mine = function (v, missing) { var t = typeof v === 'string' ? dartTrim(v) : ''; return t ? [t, 'yours'] : [words(missing), 'missing']; };
    var sample = function (key) { return [words(key), 'sample']; };
    var first = function (key) { return [words(key).split(' ')[0], 'sample']; };
    var rest = function (key) { return [words(key).split(' ').slice(1).join(' '), 'sample']; };
    switch (blank) {
      case 'clientName': return sample('sample-client');
      case 'clientFirstName': return first('sample-client');
      case 'clientPhone': return sample('sample-phone');
      case 'clientEmail': return sample('sample-email');
      case 'propertyAddress': return sample('sample-address');
      case 'street': return sample('sample-street');
      case 'city': return sample('sample-city');
      case 'state': return sample('sample-state');
      case 'zip': return sample('sample-zip');
      case 'inspectionDate': return sample('sample-date');
      case 'fee': return sample('sample-fee');
      case 'services': return sample('sample-services');
      case 'feeLines': return sample('sample-fee-lines');
      case 'originalInspectionDate': return sample('sample-original-date');
      case 'itemsToRecheck': return sample('sample-items');
      case 'inspectorName': return mine(d.inspectorName, 'missing-name');
      case 'company': return mine(d.companyName, 'missing-company');
      case 'licenseNumber': return mine(d.licenseNumber, 'missing-license');
      case 'companyPhone': return mine(d.companyPhone, 'missing-company-phone');
      case 'year': return [String(new Date().getFullYear()), 'yours'];
      case 'buyerAgent': return sample('sample-buyer-agent');
      case 'buyerAgentFirstName': return first('sample-buyer-agent');
      case 'buyerAgentLastName': return rest('sample-buyer-agent');
      case 'buyerAgentPhone': return sample('sample-buyer-agent-phone');
      case 'buyerAgentEmail': return sample('sample-buyer-agent-email');
      case 'listingAgent': return sample('sample-listing-agent');
      case 'listingAgentFirstName': return first('sample-listing-agent');
      case 'listingAgentLastName': return rest('sample-listing-agent');
      case 'listingAgentPhone': return sample('sample-listing-agent-phone');
      case 'listingAgentEmail': return sample('sample-listing-agent-email');
      default: return [DAY.format(new Date()), 'yours'];
    }
  }

  // The words as the client reads them: paragraphs, each blank filled and marked.
  function paint() {
    var paper = $('[data-paper]', form);
    paper.textContent = '';
    form.elements.words.value.split(/\n{2,}/).forEach(function (para) {
      if (dartTrim(para) === '') return;
      var el = document.createElement('p'), last = 0;
      blanksIn(para).forEach(function (b) {
        if (b.start < last) return;
        el.appendChild(document.createTextNode(para.slice(last, b.start)));
        var mark = document.createElement('mark');
        if (b.spot) {
          // A spot the client initials: a box, as on the signing page.
          mark.className = 'agr-initials';
          mark.textContent = words('initials');
        } else if (b.blank === null) {
          // One Inspyx can't fill: marked, as the inspector wrote it.
          mark.className = 'agr-fill';
          mark.setAttribute('data-fill', 'unknown');
          mark.textContent = para.slice(b.start, b.end);
        } else {
          var f = fill(b.blank);
          mark.className = 'agr-fill';
          mark.setAttribute('data-fill', f[1]);
          mark.textContent = f[0];
        }
        el.appendChild(mark);
        last = b.end;
      });
      el.appendChild(document.createTextNode(para.slice(last)));
      paper.appendChild(el);
    });
    var sign = document.createElement('p');
    sign.className = 'agr-sign';
    sign.textContent = words('signed-by') + ' ' + words('sample-client');
    paper.appendChild(sign);
  }

  // ---- start -----------------------------------------------------------------------------------------------------

  var who = auth.who();
  if (!who) { window.location.replace('/signin'); return; }
  me = who.owner;
  main.hidden = false;
  render();
  document.addEventListener('inspyx:role', render);
  pull();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') pull(); });
  setInterval(function () { if (document.visibilityState === 'visible') pull(); }, POLL);
})();
