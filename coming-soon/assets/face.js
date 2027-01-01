/* Who comes, by face and name, on the pages a client opens (their page, signing, "You're booked"). InspectorFace.draw
   puts the photo over the initials in [box], and only once it has loaded: a photo that is missing, late or refused
   leaves the initials, never a broken picture. The photo is the inspector's own, opened by the server for a short
   while (the app repo's _shared/person.ts); an address from anywhere else is not asked for. */
(function () {
  'use strict';
  var PHOTO = /^https:\/\/btxlrfvqifnrnxffohsz\.supabase\.co\/storage\/v1\/object\/sign\/business-media\/[^\s"'<>]+$/;

  function initials(name) {
    var words = name.split(/\s+/).filter(function (w) { return /^[\p{L}\p{N}]/u.test(w); });
    var pick = words.length > 1 ? [words[0], words[words.length - 1]] : words;
    return pick.map(function (w) { return Array.from(w)[0]; }).join('').toUpperCase();
  }

  function draw(box, who) {
    var name = who && typeof who.name === 'string' ? who.name.trim() : '';
    var photo = who && typeof who.photo === 'string' ? who.photo : '';
    box.textContent = initials(name);
    if (!name || !PHOTO.test(photo)) return;
    var img = new Image();
    img.alt = '';
    img.width = img.height = 56;
    img.decoding = 'async';
    img.onload = function () { box.textContent = ''; box.appendChild(img); };
    img.src = photo;
  }

  /* A whole line: the face, the name, and the line itself shown only when there is a name. */
  function line(row, who) {
    var name = who && typeof who.name === 'string' ? who.name.trim() : '';
    row.hidden = name === '';
    if (!name) return;
    row.querySelector('[data-face-name]').textContent = name;
    draw(row.querySelector('[data-face]'), who);
  }

  window.InspectorFace = { draw: draw, line: line };
})();
