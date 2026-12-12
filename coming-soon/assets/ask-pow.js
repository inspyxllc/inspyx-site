/* The "Ask a question" form's proof of work (Spex Business, piece 3): find a number n so that SHA-256 of
   token|email|n starts with at least `bits` zero bits. The server checks the same thing, so a script that fills the
   form pays about a second of work each time. The hash is written out here because Web Workers are not allowed on
   this page and crypto.subtle is too slow one hash at a time (about 260,000 tries at 18 bits). Done in slices that
   hand the page back between them, so the phone stays responsive.
   This file says no words. */
(function (root) {
  'use strict';
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
    0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  var W = new Int32Array(64);

  /* SHA-256 of a Uint8Array, as a Uint8Array of 32 bytes. */
  function sha256(msg) {
    var l = msg.length, blocks = (l + 9 + 63) >> 6, buf = new Uint8Array(blocks * 64);
    buf.set(msg); buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(blocks * 64 - 8, Math.floor(l / 0x20000000));
    dv.setUint32(blocks * 64 - 4, (l << 3) >>> 0);
    var h0 = 0x6a09e667 | 0, h1 = 0xbb67ae85 | 0, h2 = 0x3c6ef372 | 0, h3 = 0xa54ff53a | 0,
      h4 = 0x510e527f | 0, h5 = 0x9b05688c | 0, h6 = 0x1f83d9ab | 0, h7 = 0x5be0cd19 | 0;
    for (var b = 0; b < blocks; b++) {
      var i;
      for (i = 0; i < 16; i++) W[i] = dv.getInt32(b * 64 + i * 4);
      for (i = 16; i < 64; i++) {
        var x = W[i - 15], y = W[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      var a = h0, bb = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
      h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
    }
    var out = new Uint8Array(32), ov = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach(function (v, k) { ov.setInt32(k * 4, v); });
    return out;
  }

  function utf8(s) {
    if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
    var u = unescape(encodeURIComponent(s)), o = new Uint8Array(u.length);
    for (var i = 0; i < u.length; i++) o[i] = u.charCodeAt(i);
    return o;
  }
  function zeroBits(bytes) {
    var n = 0;
    for (var i = 0; i < bytes.length; i++) {
      if (bytes[i] === 0) { n += 8; continue; }
      return n + Math.clz32(bytes[i]) - 24;
    }
    return n;
  }
  // What is hashed for one try: the server's rule, in one place (a change there is a change here, one line).
  function input(token, email, n) { return token + '|' + email + '|' + n; }
  function enough(token, email, n, bits) { return zeroBits(sha256(utf8(input(token, email, n)))) >= bits; }

  /* Looks for n from 0 up; calls done(String(n)) when found. */
  function find(token, email, bits, done) {
    var n = 0, SLICE = 25;
    (function slice() {
      var stop = Date.now() + SLICE;
      while (Date.now() < stop) {
        for (var k = 0; k < 500; k++, n++) {
          if (enough(token, email, n, bits)) { done(String(n)); return; }
        }
      }
      setTimeout(slice, 0);
    })();
  }
  root.InspyxPow = { sha256: sha256, utf8: utf8, zeroBits: zeroBits, input: input, enough: enough, find: find };
})(typeof window !== 'undefined' ? window : globalThis);
