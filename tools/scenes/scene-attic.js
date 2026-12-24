/* The attic on the iPhone: the app's inspection screen (the walk, rebuilt from walk_marks.dart, inspection_list.dart,
   spex_dock.dart and the G02-walk capture), "Hey Spex", the camera and the photo markup screen (rebuilt from the
   captures in ../screens/), then the walk again with the Attic one item on. The card words are the page's scene 3.

   FILM TIME (seconds)
     0.75  the walk opens at 60 of 117; the rest of the circles close one after another and the bar runs to 94
     1.35  the list glides to the Attic            (Spex pill wakes 1.85, short zoom 2.00)
     1.35  You   Hey Spex, open the camera.
     2.93  Spex  Camera open.                                   (the camera opens)
     3.90  You   Put the flash on, put the light on, and zoom in 4×.
     8.39  Spex  Flash on, light on, 4×.                        (flash 8.40, light 9.01, zoom 9.54 to 10.50)
    10.85  You   Okay, now take it.                             (shutter 11.79)
    12.14  Spex  Got it.                                        (the markup screen at 12.40)
    12.85  You   Draw a circle around the pipe.                 (circle 14.13 to 14.73)
    15.25  You   Change it to white.                            (white 16.18)
    16.90  You   Add a caption: water stain at the vent pipe.   (typed 19.99 to 20.89)
    21.30  card  Filed under Attic · Photo taken at 4×.
    22.25  back on the walk: 95 of 117, glide to the Attic, its circle moves on (23.60), zoom on the row
   The times inside this file are these less LAG (the walk is seen first). */
(function () {
  'use strict';

  /* the page's word tables (coming-soon/assets/voice/talk.js, talk0..talk8): [start, end] of each word within its
     line, the last sound, and the loudness every 50th of a second (the voice line on the card). `at` is the film time. */
  var LINES = [
    { who: 'you', at: 0.35, text: 'Hey Spex, open the camera.', words: [[0.01,0.22],[0.22,0.5],[0.55,0.81],[0.81,0.96],[0.96,1.28]], end: 1.28, loud: '012466754211545310387644201123333332766217775461116655444422221000' },
    { who: 'spex', at: 1.93, text: 'Camera open.', words: [[0.01,0.42],[0.42,0.58]], end: 0.58, loud: '1022389775556655566210134211000' },
    { who: 'you', at: 2.9, text: 'Put the flash on, put the light on, and zoom in 4×.', words: [[0.01,0.22],[0.22,0.55],[0.55,0.88],[0.88,1.21],[1.52,1.8],[1.8,2.08],[2.08,2.32],[2.32,2.56],[2.66,2.94],[2.94,3.22],[3.22,3.5],[3.5,4.19]], end: 4.19, loud: '01116984100163111111255544444444432222554454554555555566543100000000000000001153100135323333455555454555355454554545555445576764100011233333211111256555567445455445643111100001433445410002322100000112554333211000' },
    { who: 'spex', at: 7.39, text: 'Flash on, light on, 4×.', words: [[0.01,0.24],[0.24,0.48],[0.62,0.76],[0.76,1.05],[1.15,1.58]], end: 1.58, loud: '011455643232447678863432000000025555520245655653332100000003687676532210002553100' },
    { who: 'you', at: 9.85, text: 'Okay, now take it.', words: [[0.01,0.31],[0.31,0.55],[0.55,0.71],[0.71,0.82]], end: 0.82, loud: '1773111654443210135644445310113432101121100' },
    { who: 'spex', at: 11.14, text: 'Got it.', words: [[0.01,0.12],[0.12,0.23]], end: 0.23, loud: '46868662221000' },
    { who: 'you', at: 11.85, text: 'Draw a circle around the pipe.', words: [[0.01,0.18],[0.18,0.34],[0.34,0.46],[0.46,0.75],[0.75,0.92],[0.92,1.13]], end: 1.13, loud: '1238876667856676537765100696687544566544533210011454211100000000' },
    { who: 'you', at: 14.25, text: 'Change it to white.', words: [[0.01,0.22],[0.22,0.39],[0.39,0.56],[0.56,0.78]], end: 0.78, loud: '01221655466123772000231665432234543211100' },
    { who: 'you', at: 15.9, text: 'Add a caption: water stain at the vent pipe.', words: [[0.01,0.28],[0.28,0.53],[0.53,0.77],[1.5,1.75],[1.75,1.99],[1.99,2.28],[2.28,2.43],[2.43,2.66],[2.66,2.94]], end: 2.94, loud: '00025555524420111121333222113343221100000000000000000000000000000000000000014344468877654766433333115545667564551001442111113222221000112321110000000' },
    { who: 'filed', at: 20.3, text: 'Filed under Attic', note: 'Photo taken at 4×' }
  ];
  var CAPTION = ['Water stain at the vent', 'pipe'];
  var LEAD = 0.06, LAG = 1.0;
  var NEAR = 1.45, CAP_RIGHT = 368;              /* a computer's zoom; the caption's right edge in the phone, px */
  var T = { open: 1.93, flash: 7.4, light: 8.01, zoom: 8.54, zoomDur: 0.96, shutter: 10.79, mark: 11.4, circle: 13.13, white: 15.18, type: 18.99, filed: 20.3, keep: 21.05, back: 21.3, barUp: 21.5, glide: 21.9, adv: 22.6, zin: 22.7, zout: 23.75, cardsOut: 24.0, end: 24.7 };
  var COLORS = ['#E5262B', '#FFD60A', '#FF8A00', '#22C55E', '#2F80FF', '#FFFFFF', '#111111'];
  var NAMES = ['red', 'yellow', 'orange', 'green', 'blue', 'white', 'black'];
  var PW = 358, PH = 477.33, R = 43.8;           /* the photo and the circle on it, in the app's points */
  var HOME = { x: 205, y: 196 };

  function svg(d, extra) { return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (extra || '') + '><path d="' + d + '"/></svg>'; }
  var I = {
    close: svg('M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z'),
    bolt: svg('M13.5 1.5 5 13.5h5.2L9 22.5l9.5-12.8h-5.4z'),
    torch: svg('M6 2h12v3H6zm0 4h12v2l-3 4v10H9V12L6 8zm6 7.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z', ' fill-rule="evenodd"'),
    more: svg('M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'),
    arrow: svg('M9 5v2h6.59L4 18.59 5.41 20 17 8.41V15h2V5z'),
    circle: svg('M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z'),
    box: svg('M18 4H6c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14H6V6h12v12z'),
    text: svg('M2.5 4v3h5v12h3V7h5V4h-13zm19 5h-9v3h3v7h3v-7h3V9z'),
    undo: svg('M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z'),
    del: svg('M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM8 9h8v10H8V9zm7.5-5-1-1h-5l-1 1H5v2h14V4z'),
    play: svg('M8 5v14l11-7z'),
    cam: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 7.500h3.500L9 5h6l1.500 2.500H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.500a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.600"/></svg>',
    ear: svg('M17 20c-.29 0-.56-.06-.76-.15-.71-.37-1.21-.88-1.71-2.38-.51-1.56-1.47-2.29-2.39-3-.79-.61-1.61-1.240-2.32-2.53C9.29 10.980 9 9.930 9 9c0-2.800 2.200-5 5-5s5 2.200 5 5h2c0-3.930-3.07-7-7-7S7 5.070 7 9c0 1.260.38 2.650 1.07 3.900.91 1.650 1.98 2.480 2.85 3.150.81.62 1.39 1.070 1.71 2.050.6 1.820 1.37 2.840 2.73 3.550.51.230 1.07.350 1.64.350 2.21 0 4-1.79 4-4h-2c0 1.100-.9 2-2 2zM7.64 2.640 6.22 1.220C4.23 3.210 3 5.960 3 9s1.23 5.790 3.22 7.780l1.41-1.41C6.01 13.740 5 11.490 5 9s1.01-4.74 2.64-6.36zM11.5 9c0 1.380 1.12 2.500 2.500 2.500s2.500-1.12 2.500-2.5-1.12-2.500-2.500-2.500-2.500 1.120-2.500 2.500z'),
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.100a7 7 0 0 0 6-6.900z"/></svg>',
    tick: '<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5 12.500 10 17.500 19.500 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  var SIGNAL = '<svg viewBox="0 0 74 14" aria-hidden="true" class="sig"><path d="M0 9h3v4H0zM5 7h3v6H5zM10 4h3v9h-3zM15 1h3v12h-3z"/><path d="M24 4.500c5-4.400 12-4.400 17 0l-1.800 2c-4-3.400-9.400-3.400-13.4 0zm3.300 3.500c3.100-2.500 7.300-2.500 10.400 0l-1.9 2.100c-2-1.500-4.600-1.500-6.600 0zm5.2 5.500-3-3.200c1.700-1.300 4.3-1.300 6 0z"/><rect x="48.500" y="1" width="22" height="12" rx="3.500" fill="none" stroke="currentColor" opacity=".45"/><rect x="50.500" y="3" width="18" height="8" rx="2"/><path d="M72 5v4c1-.3 1.700-1.100 1.700-2S73 5.300 72 5z" opacity=".45"/></svg>';

  var api, L, walk, cam, mark, cards = [], cardBox, el = {}, pics = {}, ctx, lit = {}, base = null, cardsTop = 0, cardsRight = 0, heroEl;
  var live = { x: HOME.x, y: HOME.y, color: 5, history: [] };
  var drag = null;

  /* the walk: the template's sixteen stops and their item counts (117); name, items, done, findings */
  var ROOMS = [
    ['Lot & Drainage', 7, 7, 0], ['Outside Walls', 7, 7, 1], ['Lanai', 4, 4, 0], ['Outdoor Equipment', 5, 5, 0], ['Roof', 8, 8, 2],
    ['Garage & Carport', 7, 7, 0], ['Electrical Panels', 6, 6, 1], ['Mechanical Closet', 11, 11, 2], ['Kitchen', 10, 10, 0], ['Laundry', 2, 2, 0],
    ['Bathrooms', 9, 7, 1], ['Living Spaces', 11, 10, 0], ['Fireplace', 5, 5, 0], ['Attic', 9, 5, 0], ['Foundation & Floors', 7, 0, 0],
    ['Whole-House Checks', 9, 0, 0]
  ];
  var ATTIC = 13, RING = 2 * Math.PI * 11.5;
  /* items already done in each room when the film opens: 60 in all; the life on the way up runs the rest, to 94 */
  var START = [7, 7, 3, 4, 6, 7, 6, 11, 9, 0, 0, 0, 0, 0, 0, 0];

  function walkHTML() {
    var chev = '<svg viewBox="0 0 24 24" class="chev" aria-hidden="true"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
    var rows = ROOMS.map(function (r, i) {
      return '<button type="button" class="room" data-room="' + i + '"><svg viewBox="0 0 26 26" class="ring" aria-hidden="true">' +
        '<circle class="bg" cx="13" cy="13" r="11.5"/><circle class="arc" cx="13" cy="13" r="11.5" transform="rotate(-90 13 13)"/>' +
        '<circle class="full" cx="13" cy="13" r="13"/><path class="ck" d="M7.500 13.500 11.300 17.200 18.500 9.800"/></svg>' +
        '<b>' + r[0].replace(/&/g, '&amp;') + '</b><small></small>' + chev + '</button>';
    }).join('');
    return '<div class="wk" data-wk>' + status() +
      '<div class="wbar">' + '<svg viewBox="0 0 24 24" class="bk" aria-hidden="true"><path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>' +
      '<b>118 Seabreeze Lane, Fort Lauderdale</b></div>' +
      '<div class="find"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.500" fill="none" stroke="currentColor" stroke-width="2"/><path d="m15 15 5.500 5.500" stroke="currentColor" stroke-width="2"/></svg>Find a room, item or finding</div>' +
      '<div class="wlist scroll" data-list><div class="wl" data-wl>' +
      '<div class="prog"><p data-total></p><span class="pb"><i data-pbar></i></span></div>' +
      '<div class="details"><b>Inspection details</b><small>The date, the conditions and the inspector</small>' + chev + '</div>' +
      '<div class="rhead"><b>Rooms</b><span>' + I.play + 'Example</span></div>' + rows +
      '<div class="addroom">Add a room</div></div></div>' +
      '<div class="dock"><div class="pill" data-pill><span class="ck1">' + I.cam + '</span><span class="sep"></span><span class="sorb off"><i></i><em>' + I.ear + '</em></span><b>Spex</b></div>' +
      '<div class="sbar" data-sbar><span class="sorb" data-sorb><i></i></span><span class="st1"><b>Spex <small data-word>· Listening</small></b><span class="heard" data-heard></span></span>' +
      '<span class="key">' + I.cam + '</span><span class="key">' + I.close + '</span></div></div>' +
      '<div class="rbar"><span class="prev">Preview</span><span class="make">Make the report</span></div><span class="homebar"></span></div>';
  }
  /* o = {p: each room 0..1 of its done, adv 0..1 (the Attic's one more), filed, scroll 0..1, wake 0..1, heard (words), pulse, hi} */
  function paintWalk(o) {
    var total = 0, findings = 0, after = o.filed ? 1 : 0;
    el.rooms.forEach(function (row, i) {
      var r = ROOMS[i], q = o.p ? o.p[i] : 1;
      var more = i === ATTIC ? (o.adv >= 0.5 ? 1 : 0) : 0;
      var at = START[i] + (r[2] - START[i]) * q, done = Math.round(at) + more, f = done > 0 ? r[3] : 0;
      if (i === ATTIC) f += more;
      total += i === ATTIC ? Math.round(at) + after : done;
      findings += i === ATTIC ? after : f;
      var frac = i === ATTIC ? (at + o.adv) / r[1] : at / r[1], full = done >= r[1];
      var words = done + ' of ' + r[1] + ' done' + (f === 1 ? ' · 1 finding' : f > 1 ? ' · ' + f + ' findings' : '');
      if (row.__w !== words) { row.__w = words; row.querySelector('small').textContent = words; }
      row.classList.toggle('all', full);
      var arc = row.querySelector('.arc');
      arc.style.strokeDasharray = RING; arc.style.strokeDashoffset = RING * (1 - frac); arc.style.visibility = frac > 0 ? 'visible' : 'hidden';
    });
    el.total.textContent = total + ' of 117 done' + (findings === 1 ? ' · 1 finding' : findings > 1 ? ' · ' + findings + ' findings' : '');
    el.pbar.style.width = (100 * (o.bar === undefined ? total : o.bar) / 117).toFixed(2) + '%';
    var gone = api.clamp(o.wake / 0.4, 0, 1), come = api.clamp((o.wake - 0.35) / 0.65, 0, 1);
    el.pill.style.opacity = (1 - gone).toFixed(3); el.pill.style.visibility = gone < 1 ? 'visible' : 'hidden';
    el.sbar.style.opacity = come.toFixed(3); el.sbar.style.visibility = come > 0 ? 'visible' : 'hidden';
    el.sbar.style.transform = 'scale(' + (0.9 + 0.1 * o.wake).toFixed(3) + ')';
    el.sorb.style.setProperty('--pulse', (o.pulse || 0).toFixed(3));
    var heard = LINES[0].text.split(' ').slice(0, o.heard || 0).join(' ');
    if (el.heard.textContent !== heard) el.heard.textContent = heard;
    var row = el.rooms[ATTIC];
    row.style.backgroundColor = 'rgba(91,155,255,' + ((o.hi || 0) * 0.2).toFixed(3) + ')';
  }
  /* how far the list glides to put the Attic in the middle, in the app's points */
  function atticScroll() {
    var max = el.wl.offsetHeight - el.list.clientHeight, row = el.rooms[ATTIC];
    return api.clamp(row.offsetTop + row.offsetHeight / 2 - el.list.clientHeight / 2, 0, Math.max(0, max));
  }
  function glideTo(y) { el.wl.style.transform = 'translateY(' + (-y).toFixed(2) + 'px)'; }

  function status() { return '<div class="st"><b>9:41</b>' + SIGNAL + '</div>'; }
  function camHTML() {
    return status() +
      '<span class="lead" data-lead></span><span class="x">' + I.close + '</span><span class="fl" data-fl>' + I.bolt + '<i></i></span><span class="to" data-to>' + I.torch + '</span>' +
      '<div class="feed"><canvas width="720" height="960" data-feed></canvas>' +
      '<div class="zooms" data-zooms><span class="zdot" data-zdot></span><span class="z" data-z="0">.5</span><span class="z" data-z="1">1×</span><span class="z" data-z="2">4</span></div></div>' +
      '<div class="under"><span class="shutter" data-shutter><i></i></span><span class="dots">' + I.more + '</span>' +
      '<span class="listen" data-listen>Listening</span><span class="orb" data-orb><i></i></span>' +
      '<div class="modes"><span>LABEL</span><span class="on">PHOTO</span><span>VIDEO</span></div></div>' +
      '<div class="black" data-black></div>';
  }
  function markHTML() {
    function tool(icon, label, cls, tag) { return tag ? '<button type="button" class="tool ' + cls + '" data-undo aria-label="Undo">' + icon + '<small>' + label + '</small></button>' : '<span class="tool ' + cls + '">' + icon + '<small>' + label + '</small></span>'; }
    return status() +
      '<span class="cancel">Cancel</span><button type="button" class="back" data-back aria-label="Back to the inspection">‹ Back</button><span class="place" data-place>Attic › Roof deck</span><button type="button" class="keep" data-keep>Keep</button>' +
      '<div class="photo" data-photo><img src="assets/attic-feed.jpg" alt="The stained roof deck around the vent pipe">' +
      '<svg class="marks" viewBox="0 0 ' + PW + ' ' + PH + '" aria-hidden="true"><circle data-glow r="' + R + '"/><circle data-ring r="' + R + '"/></svg>' +
      '<div class="cap" data-cap>' + CAPTION.map(function (line) { return '<p>' + line.split('').map(function (c) { return '<span>' + c + '</span>'; }).join('') + '</p>'; }).join('') + '</div>' +
      '<button type="button" class="hit" data-hit aria-label="Circle on the photo: drag it, or move it with the arrow keys"></button></div>' +
      '<p class="hint">Drag out its size. Tap a mark to pick it.</p>' +
      '<div class="size"><span>Smaller</span><span>Bigger</span><b>' + I.play + 'Example</b></div>' +
      '<div class="tools">' + tool(I.arrow, 'Arrow', '') + tool(I.circle, 'Circle', 'on') + tool(I.box, 'Box', '') + tool(I.text, 'Text', '') + tool(I.undo, 'Undo', 'undo', true) + tool(I.del, 'Delete', 'off') + '</div>' +
      '<span class="pale sel" data-sel></span><span class="pale txt" data-txt></span><div class="colors">' + COLORS.map(function (c, i) { return '<button type="button" class="sw" data-color="' + i + '" aria-label="' + NAMES[i] + '" aria-pressed="false"><i style="background:' + c + '"></i></button>'; }).join('') + '</div>';
  }

  /* ---------- the talk, in cards beside or under the phone ---------- */
  function buildCards() {
    cardBox = api.h('<div class="talk" aria-hidden="true"></div>');
    document.body.appendChild(cardBox);
    document.body.appendChild(api.h('<div class="sr-talk">' + LINES.map(function (l) { return '<p>' + (l.who === 'you' ? 'You: ' : l.who === 'spex' ? 'Spex: ' : '') + l.text + (l.note ? '. ' + l.note + '.' : '') + '</p>'; }).join('') + '</div>'));
    cards = LINES.map(function (l) {
      var inner;
      if (l.who === 'filed') inner = '<span class="ci tick">' + I.tick + '</span><span class="cb"><b>' + l.text + '</b><small>' + l.note + '</small></span>';
      else inner = '<span class="ci">' + (l.who === 'you' ? I.mic : '<span class="wave"><i></i><i></i><i></i><i></i></span>') + '</span><span class="cb"><small>' + (l.who === 'you' ? 'You' : 'Spex') + '</small><span class="say">' +
        l.text.split(' ').map(function (w) { return '<em>' + w + '</em>'; }).join(' ') + '</span></span>';
      var c = api.h('<div class="tc ' + l.who + '">' + inner + '</div>');
      cardBox.appendChild(c);
      return { el: c, line: l, words: api.$$('em', c), bars: api.$$('.wave i', c) };
    });
  }
  function cardIn(i) { return LINES[i].at - (i ? 0.12 : 0.05); }
  /* at most two at once: the older one leaves just before a third arrives */
  function paintCards(t) {
    var out = L.phone ? 1 - api.tw(t, T.cardsOut, 0.3) : 1;
    var i, p = [], gap = 10;
    cards.forEach(function (c, k) {
      var a = api.tw(t, cardIn(k), 0.24, api.E.inOut), gone = k + 2 < cards.length ? api.tw(t, cardIn(k + 2) - 0.2, 0.2) : 0;
      p[k] = { a: a, o: api.tw(t, cardIn(k) + 0.15, 0.2) * (1 - gone) * out };
    });
    var bottom = cards.map(function () { return 0; });
    /* a card stands on top of every newer one */
    for (i = cards.length - 2; i >= 0; i--) bottom[i] = bottom[i + 1] + (cards[i + 1].el.offsetHeight + gap) * p[i + 1].a;
    cards.forEach(function (c, k) {
      var st = c.el.style, q = p[k], l = c.line;
      st.visibility = q.o > 0.004 ? 'visible' : 'hidden';
      if (q.o <= 0.004) return;
      st.opacity = q.o.toFixed(3);
      st.transform = 'translateY(' + (-bottom[k] + (1 - q.a) * 14).toFixed(1) + 'px)';
      c.words.forEach(function (w, n) {
        var said = api.tw(t, l.at + l.words[n][0] - LEAD, 0.14);
        w.style.opacity = (said).toFixed(3);
        w.classList.toggle('now', t >= l.at + l.words[n][0] - LEAD && t < l.at + l.words[n][1]);
      });
      if (c.bars.length) {
        var s = Math.floor((t - l.at) * 50), v = s >= 0 && s < l.loud.length ? +l.loud[s] / 9 : 0;
        c.bars.forEach(function (b, n) { b.style.height = (4 + 16 * v * [0.6, 1, 0.8, 0.5][n]).toFixed(1) + 'px'; });
      }
      if (l.who === 'filed') c.el.querySelector('path').style.strokeDashoffset = (1 - api.tw(t, l.at + 0.2, 0.45, api.E.inOut)).toFixed(3);
    });
  }

  /* ---------- the camera's picture ---------- */
  function load(name) { var i = new Image(); i.onload = function () { api.redraw(); }; i.src = 'assets/' + name + '.jpg'; return i; }
  /* light 0..1, z 1..4 (the window closes on the pipe), sway 0..1 */
  function feed(t, light, z, sway) {
    if (!pics.dark.complete || !pics.light.complete || !pics.near.complete) return;
    var sx = sway * (7 * Math.sin(t * 2.1) + 4 * Math.sin(t * 3.7 + 1)), sy = sway * (6 * Math.sin(t * 2.7 + 2) + 3 * Math.sin(t * 4.3));
    var k = 1 + 0.06 * sway, rot = sway * 0.006 * Math.sin(t * 1.6);
    var W = 720, H = 960, f = (1 - 1 / z) / 0.75;
    /* the 4x picture is the window (405.5, 542, 270, 360) of the 1080 x 1440 wide one, lined up on the pipe's top */
    var win = { x: 405.5 * f, y: 542 * f, w: 1080 / z, h: 1440 / z };
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = window.__atticBack || '#000'; ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.rotate(rot); ctx.scale(k, k); ctx.translate(-W / 2, -H / 2);
    var near = api.tw(t, T.zoom + T.zoomDur, 0.3, api.E.inOut);
    function wide(img, a) {
      if (a <= 0 || !img.naturalWidth) return;   // (one that did not come is left out: drawing it would throw)
      var s = img.naturalWidth / 1080;
      ctx.globalAlpha = a; ctx.drawImage(img, win.x * s, win.y * s, win.w * s, win.h * s, 0, 0, W, H);
    }
    wide(pics.dark, 1); wide(pics.light, light);
    if (near > 0 && pics.near.naturalWidth) { ctx.globalAlpha = near; ctx.drawImage(pics.near, 0, 0, W, H); }
    ctx.globalAlpha = 1;
  }

  function paintCamera(t) {
    var light = api.tw(t, T.light, 0.18), z = Math.pow(4, api.tw(t, T.zoom, T.zoomDur, api.E.inOut));
    var sway = 1 - api.tw(t, T.shutter - 0.5, 0.45, api.E.inOut);
    feed(t, light, z, sway * (1 + 0.25 * (z - 1) / 3));
    el.fl.classList.toggle('on', t >= T.flash); el.to.classList.toggle('on', t >= T.light);
    var press = api.bump(t, T.flash - 0.02, 0.35); el.fl.style.setProperty('--glow', press.toFixed(3));
    el.to.style.setProperty('--glow', api.bump(t, T.light - 0.02, 0.6).toFixed(3));
    zoomChips(z);
    var say = LINES[2], flashAt = say.at + say.words[2][0], lightAt = say.at + say.words[6][0], zoomAt = say.at + say.words[9][0];
    el.lead.style.opacity = (api.tw(t, flashAt - 0.1, 0.2) * (1 - api.tw(t, zoomAt - 0.2, 0.25))).toFixed(3);
    el.lead.style.transform = 'translateX(' + (59 * api.tw(t, lightAt - 0.1, 0.3, api.E.inOut)).toFixed(1) + 'px)';
    el.zooms.style.setProperty('--glow', Math.max(api.tw(t, zoomAt - 0.1, 0.25) * (1 - api.tw(t, 6.9, 0.3)), api.tw(t, T.zoom - 0.15, 0.3) * (1 - api.tw(t, 10.2, 0.3))).toFixed(3));
    var said = LINES.some(function (l) { return l.who === 'spex' && t >= l.at && t < l.at + l.end; });
    el.listen.textContent = said ? 'Talking' : 'Listening';
    el.orb.style.setProperty('--pulse', (0.5 + 0.5 * Math.sin(t * (said ? 14 : 4))).toFixed(3));
    var tap = api.bump(t, T.shutter - 0.12, 0.26);
    el.shutter.style.transform = 'scale(' + (1 - 0.13 * tap).toFixed(3) + ')';
    /* opening from black, and the shutter's one blink */
    var black = (1 - api.tw(t, T.open, 0.32, api.E.inOut)) + api.tw(t, T.shutter, 0.04) * (1 - api.tw(t, T.shutter + 0.09, 0.08));
    el.black.style.opacity = api.clamp(black, 0, 1).toFixed(3);
  }
  function zoomChips(z) {
    var on = z >= 2 ? 2 : 1, p = api.clamp((z - 1) / 3, 0, 1);
    var xs = [135.7, 180, 224], x = api.lerp(180, 224, p);
    el.zdot.style.transform = 'translateX(' + (x - 21).toFixed(1) + 'px)';
    el.z.forEach(function (s, i) {
      s.classList.toggle('on', i === on);
      var shown = z < 1.04 || z > 3.97 ? '' : (i === on ? (z < 10 ? z.toFixed(1) : '') + '×' : null);
      s.textContent = shown === '' || shown === null ? (i === 0 ? '.5' : i === 1 ? (on === 1 ? '1×' : '1') : (on === 2 ? '4×' : '4')) : shown;
    });
  }

  /* ---------- the markup screen ---------- */
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function mixColor(a, b, p) { var x = hex(a), y = hex(b); return 'rgb(' + x.map(function (v, i) { return Math.round(api.lerp(v, y[i], p)); }).join(',') + ')'; }
  /* o = {draw 0..1, x, y, color (css), sel (index), typed (characters), undo, glow} */
  function paintMark(o) {
    var c = 2 * Math.PI * R;
    [el.ring, el.glow].forEach(function (n) {
      var len = n === el.glow ? 2 * Math.PI * (R + 6) : c;
      n.setAttribute('cx', o.x); n.setAttribute('cy', o.y);
      if (n === el.glow) n.setAttribute('r', R + 6);
      n.style.strokeDasharray = len; n.style.strokeDashoffset = len * (1 - o.draw);
      n.style.visibility = o.draw > 0 ? 'visible' : 'hidden';
    });
    el.ring.setAttribute('transform', 'rotate(-90 ' + o.x + ' ' + o.y + ')'); el.glow.setAttribute('transform', el.ring.getAttribute('transform'));
    el.ring.style.stroke = o.color; el.glow.style.stroke = '#8fc0ff'; el.glow.style.opacity = o.glow || 0;
    el.hit.style.left = (o.x - R - 4) + 'px'; el.hit.style.top = (o.y - R - 4) + 'px';
    el.hit.disabled = o.draw <= 0;
    el.cap.style.visibility = o.typed > 0 ? 'visible' : 'hidden';
    el.chars.forEach(function (s, i) { s.style.opacity = i < o.typed ? 1 : 0; s.classList.toggle('caret', !!o.caret && i === Math.floor(o.typed) - 1); });
    el.sw.forEach(function (b, i) { b.classList.toggle('on', i === o.sel); b.setAttribute('aria-pressed', i === o.sel ? 'true' : 'false'); });
    el.undo.disabled = !o.undo;
    el.undo.classList.toggle('off', !o.undo);
  }

  /* ---------- light in the attic behind ---------- */
  function sceneLight(a) {
    var sc = heroEl.parentNode.querySelector('.scenery'), up = sc.querySelector('.soft');
    if (!up) return;
    var set = lit[L.phone ? 'phone' : 'wide'];
    if (!set.sharp) {
      if (!set.img.complete) return;
      var img = set.img, w = Math.min(1600, img.naturalWidth);
      set.soft = window.Edit.blurCanvas(img, w, 4 * w / L.sw); set.soft.className = 'lit-soft'; img.className = 'lit-sharp'; set.sharp = img;
    }
    if (set.sharp.parentNode !== sc) { Array.prototype.slice.call(sc.querySelectorAll('.lit-sharp,.lit-soft')).forEach(function (n) { n.remove(); }); sc.appendChild(set.sharp); sc.appendChild(set.soft); }
    set.sharp.style.opacity = a; set.soft.style.opacity = a * +(up.style.opacity || 0);
  }

  /* ---------- the phone's place ---------- */
  /* grow: phone layout only, 0 = makes room for the talk under it, 1 = full size */
  function seat(grow) {
    if (!L.phone) return;
    var top = 138, bottom = cardsTop - 8;
    var s = Math.min(1, (bottom - top) / base.h), k = api.lerp(s, 1, grow);
    var cy = api.lerp(top + base.h * s / 2, base.y + base.h / 2, grow);
    L.home.s = k; L.home.x = base.cx - base.w * k / 2; L.home.y = cy - base.h * k / 2;
    L.safe.y1 = api.lerp(bottom, L.H - 46, grow);
  }
  function maskHero(on) {
    var m = on && L.phone ? 'linear-gradient(#000 ' + (cardsTop - 40) + 'px, transparent ' + (cardsTop - 4) + 'px)' : 'none';
    if (heroEl.style.maskImage !== m) { heroEl.style.maskImage = m; heroEl.style.webkitMaskImage = m; }
  }

  function fade(list, a) { list.forEach(function (n) { n.style.opacity = a.toFixed(3); }); }
  /* 0..1 while the camera is in, from `a` to the move back that starts at `b` */
  function held(t, a, b) { return api.tw(t, a, 0.45) * (1 - api.tw(t, b, 0.45)); }
  function layout() {
    L = api.L;
    var dW = L.home.w, set = lit[L.phone ? 'phone' : 'wide'];
    var pic = L.pic, qx = (pic.quad[0][0] + pic.quad[1][0]) / 2, z = 1.08;
    /* where the picture's own phone ends up once the scene has punched in: the live one stands over it */
    var bx = L.W / 2 - (L.W / 2 - L.ox) * z + qx * L.sw * z;
    var tall = 0;
    cardBox.style.width = (L.phone ? Math.min(L.W - 24, 440) : 100) + 'px';
    if (!L.phone) {
      /* the phone stands over the picture's own phone, and leaves room on its right for the caption zoom */
      var cardLeft = 434, under = L.W / 2 - (L.W / 2 - L.ox) * z + pic.quad[1][0] * L.sw * z;
      var lo = under + 6 - dW, hi = L.W - 12 - CAP_RIGHT * NEAR;
      L.home.x = Math.round(api.clamp(cardLeft + 384, lo, Math.max(lo, hi)));
      var w = Math.min(360, L.home.x - 24 - cardLeft);
      cardBox.style.width = w + 'px'; cardBox.style.left = (L.home.x - 24 - w) + 'px';
      cardBox.style.top = Math.round(L.H * 0.62) + 'px';
      cardBox.classList.toggle('tight', w < 300);
    } else {
      cards.forEach(function (c) { c.el.style.visibility = 'hidden'; });
      for (var i = 1; i < cards.length; i++) tall = Math.max(tall, cards[i].el.offsetHeight + 10 + cards[i - 1].el.offsetHeight);
      cardsTop = L.H - 8 - tall;
      cardBox.style.left = Math.round((L.W - cardBox.offsetWidth) / 2) + 'px';
      cardBox.style.top = (L.H - 8) + 'px';
      base = { w: L.home.w, h: L.home.h, y: L.home.y, cx: L.W / 2 };
      L.home.x = Math.round(base.cx - dW / 2);
      base.y = L.home.y;
      seat(0);
    }
    if (set.sharp) { set.sharp = null; set.soft = null; }
    if (live) live.placed = false;
  }

  /* ---------- the film ---------- */
  function walkFilm(film, t) {
    var back = t >= T.back, o;
    var top = 1;
    if (!back) {
      o = {
        p: ROOMS.map(function (r, i) { return api.tw(film, 0.75 + i * 0.04, 0.22); }), adv: 0, filed: false,
        wake: api.tw(film, 1.85, 0.25, api.E.inOut), heard: LINES[0].words.filter(function (w) { return t >= LINES[0].at + w[0] - LEAD; }).length,
        pulse: 0.5 + 0.5 * Math.sin(film * 7), hi: api.tw(film, 2.0, 0.3) * (1 - api.tw(film, 2.75, 0.2))
      };
      glideTo(atticScroll() * api.tw(film, 1.3, 0.6, api.E.inOut));
    } else {
      o = {
        adv: api.tw(t, T.adv, 0.45, api.E.inOut), filed: t >= T.barUp, wake: 1, heard: 0, pulse: 0.5 + 0.5 * Math.sin(film * 4),
        bar: 94 + api.tw(t, T.barUp, 0.45, api.E.inOut), hi: api.tw(t, T.adv - 0.1, 0.3) * (1 - api.tw(t, T.zout + 0.1, 0.4))
      };
      glideTo(atticScroll() * api.tw(t, T.glide, 0.6, api.E.inOut));
    }
    var zoomed = back ? held(t, T.zin, T.zout) : held(t, 1.0, T.open + 1);
    fade(el.topWalk, 1 - zoomed);
    el.wk.style.transform = 'translateX(' + (back ? -28 * (1 - api.tw(t, T.back, 0.3, api.E.inOut)) : 0).toFixed(2) + 'px)';
    el.wk.style.opacity = back ? api.tw(t, T.back, 0.22).toFixed(3) : 1;
    paintWalk(o);
  }

  function render(film) {
    var t = film - LAG;
    seat(api.tw(t, T.cardsOut + 0.1, 0.6, api.E.inOut));
    maskHero(t < T.cardsOut + 0.3);
    /* a row of the screen that leaves the frame while zoomed fades, so no word is left half cut */
    var icons = held(t, 3.0, 6.9), chips = Math.max(held(t, 5.55, 6.9), held(t, 8.3, 10.1));
    fade(el.topCam, 1 - (L.phone ? Math.max(icons * api.tw(t, 5.55, 0.45), held(t, 8.3, 10.1)) : 0));
    fade(el.topClock, 1 - Math.max(icons, chips));
    fade(el.topMark, 1 - (t >= T.mark ? Math.max(held(t, 12.7, 15.9), held(t, 18.45, 20.85)) : 0));
    sceneLight(api.tw(t, T.light, 0.3, api.E.inOut));
    paintCards(t);
    var view = t < T.open || t >= T.back ? 'walk' : t < T.mark ? 'camera' : 'mark';
    api.show(view);
    mark.classList.remove('rest');
    el.keep.style.transform = 'scale(' + (1 - 0.1 * api.bump(t, T.keep, 0.3)).toFixed(3) + ')';
    el.keep.style.boxShadow = '0 0 ' + (22 * api.bump(t, T.keep - 0.05, 0.45)).toFixed(1) + 'px #7dd3fc';
    if (view === 'walk') walkFilm(film, t);
    else if (view === 'camera') paintCamera(t);
    else if (view === 'mark') {
      var white = api.tw(t, T.white, 0.3, api.E.inOut), n = CAPTION.join('').length;
      paintMark({
        draw: api.tw(t, T.circle, 0.6, api.E.inOut), x: HOME.x, y: HOME.y, color: mixColor(COLORS[0], COLORS[5], white), sel: white > 0.5 ? 5 : 0,
        typed: api.tw(t, T.type, 0.9) * n, caret: t < T.type + 1.3, undo: t >= T.circle + 0.6,
        glow: Math.max(api.bump(t, T.circle + 0.1, 1.3), api.bump(t, T.white - 0.05, 1))
      });
      /* while he asks for the caption: the white just picked, then the words tool */
      el.sel.style.opacity = (api.tw(t, 16.15, 0.3) * (1 - api.tw(t, 17.3, 0.25))).toFixed(3);
      el.txt.style.opacity = (api.tw(t, 17.4, 0.3) * (1 - api.tw(t, 18.5, 0.3))).toFixed(3);
      el.cap.style.setProperty('--glow', (api.bump(t, T.type - 0.2, 2.2)).toFixed(3));
      el.place.style.setProperty('--glow', api.bump(t, T.filed + 0.3, 1.7).toFixed(3));
    }
  }

  /* phone layout: the shell's zoom. Computer: the phone grows to the right and up or down, and its left edge stays put */
  function close(target, phoneZ) {
    var phone = api.zoom(target, NEAR, phoneZ);
    return function () {
      if (L.phone) return phone();
      var e = target(), b = e.nodeType ? api.box(e) : e;
      var s = Math.min(NEAR, (L.W - 12 - L.home.x) / (b.x + b.w)), size = L.home.h * s;
      var y = (L.safe.y0 + L.safe.y1) / 2 - (b.y + b.h / 2) * s;
      y = size > L.safe.y1 - L.safe.y0 ? api.clamp(y, L.safe.y1 - size, L.safe.y0) : (L.safe.y0 + L.safe.y1 - size) / 2;
      return { s: s, x: L.home.x, y: y };
    };
  }

  function camera() {
    /* boxes on the walk, from the layout (the list's glide is a transform, so it is added by hand) */
    function onWalk(x, y, w, h) { var k = L.gw / 360; return { x: x * k + L.bz, y: y * k + L.bz, w: w * k, h: h * k }; }
    function rowTop() { return el.list.offsetTop + el.rooms[ATTIC].offsetTop - atticScroll(); }
    /* a computer takes from the row to the screen's foot, its whole width, so no bar or button leaves the window */
    function foot(y) { return L.gh * 360 / L.gw - y; }
    function rowBox() { return L.phone ? onWalk(8, rowTop(), 240, 64) : onWalk(0, rowTop(), 360, foot(rowTop()) - 24); }
    function wakeBox() { var y = rowTop(); return onWalk(L.phone ? 8 : 0, y, L.phone ? 300 : 360, foot(y) - (L.phone ? 108 : 24)); }
    function iconsBox() { var a = api.box(el.fl), b = api.box(el.to); return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: a.h }; }
    function boxOf(name) { return function () { return api.box(el[name]); }; }
    function around() { var a = circleBox(), b = api.box(el.cap); return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.max(a.x + a.w, b.x + b.w) - Math.min(a.x, b.x), h: Math.max(a.y + a.h, b.y + b.h) - Math.min(a.y, b.y) }; }
    function circleBox() {
      var p = api.box(el.photo), k = p.w / PW;
      return { x: p.x + (HOME.x - R) * k, y: p.y + (HOME.y - R) * k, w: 2 * R * k, h: 2 * R * k };
    }
    return [
      { at: 0, cut: true, to: api.home },
      { at: 2.0, dur: 0.4, to: close(wakeBox, 1.5) },
      { at: T.open + LAG, cut: true, to: api.home },
      { at: 3.0 + LAG, dur: 0.45, to: close(iconsBox, 1.7) },
      { at: 5.55 + LAG, dur: 0.45, to: close(boxOf('zooms'), 2.2) },
      { at: 6.9 + LAG, dur: 0.45, to: api.home },
      { at: 8.3 + LAG, dur: 0.45, to: close(boxOf('zooms'), 2.2) },
      { at: 10.1 + LAG, dur: 0.45, to: api.home },
      { at: T.mark + LAG, cut: true, to: api.home },
      { at: 12.7 + LAG, dur: 0.45, to: close(circleBox, 1.9) },
      { at: 15.9 + LAG, dur: 0.45, to: api.home },
      { at: 18.45 + LAG, dur: 0.45, to: close(around, 2.05) },
      { at: 20.85 + LAG, dur: 0.45, to: api.home },
      { at: T.zin + LAG, dur: 0.45, to: close(rowBox, 2.0) },
      { at: T.zout + LAG, dur: 0.45, to: api.home }
    ];
  }

  /* ---------- live: the visitor's turn ---------- */
  /* at rest: the finished walk; the Attic opens its marked photo, Back returns */
  function enterLive() {
    live = { x: HOME.x, y: HOME.y, color: 5, history: [{ x: HOME.x, y: HOME.y, color: 0 }], view: 'walk', placed: false };
    el.cap.style.setProperty('--glow', 0); el.place.style.setProperty('--glow', 0);
    el.keep.style.transform = ''; el.keep.style.boxShadow = '';
    el.list.classList.remove('on');
  }
  function paintLive() {
    seat(1); maskHero(false); sceneLight(1); fade(el.topMark, 1); fade(el.topWalk, 1); el.sel.style.opacity = 0; el.txt.style.opacity = 0;
    paintCards(L.phone ? T.end : T.cardsOut);
    api.show(live.view);
    mark.classList.add('rest');
    el.wk.style.transform = ''; el.wk.style.opacity = 1;
    paintWalk({ adv: 1, filed: true, wake: 1, heard: 0, pulse: 0.5, hi: 0 });
    el.wl.style.transform = 'none';
    if (!live.placed && el.list.clientHeight) { el.list.scrollTop = atticScroll(); live.placed = true; }
    paintMark({ draw: 1, x: live.x, y: live.y, color: COLORS[live.color], sel: live.color, typed: 99, undo: live.history.length > 0 });
  }
  function keep() { live.history.push({ x: live.x, y: live.y, color: live.color }); }
  function move(x, y) { live.x = api.clamp(x, R, PW - R); live.y = api.clamp(y, R, PH - R); }
  function press(b) {
    if (b.dataset.room !== undefined) { if (+b.dataset.room === ATTIC) { live.view = 'mark'; } return; }
    if (b.hasAttribute('data-back') || b.hasAttribute('data-keep')) { live.view = 'walk'; return; }
    if (b.dataset.color) { var c = +b.dataset.color; if (c !== live.color) { keep(); live.color = c; } return; }
    if (b.hasAttribute('data-undo') && live.history.length) { var h = live.history.pop(); live.x = h.x; live.y = h.y; live.color = h.color; }
  }
  function dragging() {
    el.hit.addEventListener('pointerdown', function (ev) {
      if (!api.isLive) api.device.click();
      var r = el.photo.getBoundingClientRect();
      drag = { id: ev.pointerId, k: r.width / PW, px: ev.clientX, py: ev.clientY, x: live.x, y: live.y, moved: false };
      el.hit.setPointerCapture(ev.pointerId);
      ev.preventDefault(); el.hit.focus({ preventScroll: true });
    });
    el.hit.addEventListener('pointermove', function (ev) {
      if (!drag || drag.id !== ev.pointerId) return;
      var dx = (ev.clientX - drag.px) / drag.k, dy = (ev.clientY - drag.py) / drag.k;
      if (!drag.moved) { if (Math.abs(dx) + Math.abs(dy) < 2) return; drag.moved = true; keep(); }
      move(drag.x + dx, drag.y + dy); api.redraw();
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.hit.addEventListener(n, function () { drag = null; }); });
    el.hit.addEventListener('keydown', function (ev) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
      if (!d) return;
      ev.preventDefault();
      if (!api.isLive) api.device.click();
      keep(); move(live.x + d[0] * 8, live.y + d[1] * 8); api.redraw();
    });
  }

  var pic = function (name, w, h, quad) { return { src: 'assets/attic-' + name + '-dim.jpg', w: w, h: h, quad: quad }; };
  window.Shell.scene({
    name: 'attic',
    device: 'iphone',
    card: {
      tag: 'Working today', kicker: 'Spex, your inspection companion', title: 'Let your voice do the paperwork.',
      say: 'Say what you see. Spex takes the photo, marks it and files the finding in the right room while you keep moving.'
    },
    /* the glass of the phone in his hand (seq/{wide,phone}/attic.json) */
    picture: {
      wide: pic('wide', 1920, 1080, [[0.7173, 0.4564], [0.7835, 0.4554], [0.7834, 0.7052], [0.7173, 0.7035]]),
      phone: pic('phone', 780, 1690, [[0.5836, 0.4721], [0.8201, 0.4711], [0.8154, 0.7059], [0.5843, 0.7059]])
    },
    up: { at: 0.5, dur: 0.55 },
    dur: T.end + LAG,
    beats: [{ at: 0, name: 'dark' }, { at: 0.5, name: 'up' }, { at: 1.85, name: 'spex' }, { at: T.open + LAG, name: 'camera' }, { at: T.light + LAG, name: 'light' }, { at: T.zoom + LAG, name: 'zoom' }, { at: T.shutter + LAG, name: 'take' }, { at: T.mark + LAG, name: 'mark' }, { at: T.type + LAG, name: 'caption' }, { at: T.filed + LAG, name: 'filed' }, { at: T.back + LAG, name: 'walk' }],
    build: function (a) {
      api = a; L = a.L; heroEl = document.querySelector('[data-hero]');
      var w = function () { return 360; };
      walk = a.view('walk', w, walkHTML());
      cam = a.view('camera', w, camHTML());
      mark = a.view('mark', w, markHTML());
      ctx = a.$('[data-feed]', cam).getContext('2d');
      pics = { dark: load('attic-feed-dim'), light: load('attic-feed-lit2'), near: load('attic-feed') };
      lit = { wide: { img: load('attic-wide-lit') }, phone: { img: load('attic-phone-lit') } };
      [['fl', cam], ['to', cam], ['lead', cam], ['sel', mark], ['txt', mark], ['zooms', cam], ['zdot', cam], ['shutter', cam], ['listen', cam], ['orb', cam], ['black', cam], ['photo', mark], ['ring', mark], ['glow', mark], ['cap', mark], ['hit', mark], ['undo', mark], ['place', mark]]
        .forEach(function (p) { el[p[0]] = a.$('[data-' + p[0] + ']', p[1]); });
      [['wk', walk], ['list', walk], ['wl', walk], ['total', walk], ['pbar', walk], ['pill', walk], ['sbar', walk], ['sorb', walk], ['word', walk], ['heard', walk], ['keep', mark]]
        .forEach(function (p) { el[p[0]] = a.$('[data-' + p[0] + ']', p[1]); });
      el.rooms = a.$$('[data-room]', walk); el.topWalk = a.$$('.st,.wbar,.find,.addroom', walk);
      /* the list scrolls only once it has been pressed */
      el.list.addEventListener('pointerdown', function () { if (api.isLive) el.list.classList.add('on'); });
      el.list.addEventListener('keydown', function () { if (api.isLive) el.list.classList.add('on'); });
      el.topMark = a.$$('.st,.cancel,.back,.place,.keep', mark); el.topClock = a.$$('.st', cam); el.topCam = a.$$('.x,.fl,.to', cam);
      el.z = a.$$('[data-z]', cam); el.sw = a.$$('[data-color]', mark); el.chars = a.$$('[data-cap] span', mark);
      dragging();
      buildCards();
    },
    layout: layout, render: render, camera: camera, enterLive: enterLive, live: paintLive, press: press
  });
})();
