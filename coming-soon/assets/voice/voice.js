/* The film's voice player. Loaded only after the visitor has asked for sound. The film hands it the sound context it
   made inside the visitor's tap (so the browser's rule that sound starts from a tap is met) and the packs (call.js,
   talk.js: each scene's lines in one strip). It keeps no timer: every time it uses is the sound system's own. */
(function () {
'use strict';
var FADE_IN = 0.006, FADE_CUT = 0.08, DIP_MOST = 0.6, ONSET = 0.05;

function Voice(ac) {
this.ac = ac; this.packs = {}; this.lines = {}; this.cur = null; this.mute = false;
}

/* The sound system's time, in seconds. */
Voice.prototype.t = function () { return this.ac.currentTime; };

/* For a recorder that steps the film's clock: the player keeps the time it is given and makes no sound. */
Voice.prototype.virtual = function (now) { this.hush(); this.t = now; this.mute = true; };

/* Decodes a pack once. The decoders of the browsers leave a different silence before the sound: the first sound is
   found again in what this browser decoded and every line's place is shifted by the difference. */
Voice.prototype.add = function (pack, done) {
var self = this, bin = atob(pack.mp3), buf = new Uint8Array(bin.length);
for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
var ok = function (b) {
var d = b.getChannelData(0), w = Math.max(1, Math.round(b.sampleRate * 0.002)), at = null;
for (var j = 0; j + w <= d.length && at == null; j += w) { var m = 0; for (var q = j; q < j + w; q++) m = Math.max(m, Math.abs(d[q])); if (m >= ONSET) at = j / b.sampleRate; }
var shift = at == null ? 0 : at - pack.first;
self.packs[pack.scene] = { buf: b, shift: shift };
for (var id in pack.lines) { var L = pack.lines[id]; self.lines[id] = { id: id, scene: pack.scene, at: L.at + shift, len: L.len, end: L.end, words: L.words, loud: L.loud }; }
done(null, shift);
};
var bad = function (e) { done(e || new Error('decode')); };
try { var p = this.ac.decodeAudioData(buf.buffer, ok, bad); if (p && p.catch) p.catch(bad); } catch (e) { bad(e); }
};

Voice.prototype.has = function (id) { return !!this.lines[id]; };

/* Starts a line at `when` (the sound system's time), fading in over 6 ms and out over its last 6 ms. Refused while
   another line still sounds then, unless that one was cut to end by then. */
Voice.prototype.say = function (id, when) {
var L = this.lines[id], ac = this.ac;
if (!L) return null;
var t0 = Math.max(when == null ? 0 : when, this.t()), c = this.cur;
if (c && c.end > t0) return null;
if (this.mute) return (this.cur = { id: id, t0: t0, end: t0 + L.len, src: null, g: null, L: L, cut: null });
var src = ac.createBufferSource(), g = ac.createGain();
src.buffer = this.packs[L.scene].buf;
src.connect(g); g.connect(ac.destination);
g.gain.setValueAtTime(0, t0);
g.gain.linearRampToValueAtTime(1, t0 + FADE_IN);
g.gain.setValueAtTime(1, t0 + L.len - FADE_IN);
g.gain.linearRampToValueAtTime(0, t0 + L.len);
src.start(t0, Math.max(0, L.at), L.len);
return (this.cur = { id: id, t0: t0, end: t0 + L.len, src: src, g: g, L: L, cut: null });
};

/* The seconds of a line heard so far: the sound system's time less its output delay. Negative before it is heard,
   null if it was never started. */
Voice.prototype.clock = function (id) {
var c = this.cur;
if (!c || c.id !== id) return null;
var ac = this.ac, lat = this.mute ? 0 : ac.outputLatency || ac.baseLatency || 0;
return Math.min(this.t() - lat, c.end) - c.t0;
};

/* True while a line is still to be heard (scheduled or sounding). */
Voice.prototype.busy = function () { var c = this.cur; return !!(c && c.end > this.t()); };
/* The sound system's time at which the line now sounding is over. */
Voice.prototype.free = function () { var c = this.cur; return c ? c.end : 0; };

/* Its loudness now, 0 to 1, from the curve made with the pack (no analyser). */
Voice.prototype.level = function (id) {
var c = this.cur, k = this.clock(id);
if (k == null || k < 0 || !c || this.t() >= c.end) return 0;
var s = c.L.loud, i = Math.floor(k * 50);
return i >= 0 && i < s.length ? (s.charCodeAt(i) - 48) / 9 : 0;
};

/* Ends a line: 'now' fades it out over 80 ms; 'dip' fades at the next place the voice is silent: the end of the word
   being said, or a quiet spot in the loudness curve (40 ms at the bottom of it), whichever comes first (the word
   times of a line are only as fine as its recording allowed; the curve finds the gap between two words all the
   same); at once if neither is within 0.6 s. Returns the sound system's time at which it is silent. */
Voice.prototype.cut = function (id, how) {
var c = this.cur, now = this.t();
if (!c || c.id !== id || c.end <= now) return now;
var k = Math.max(0, now - c.t0), at = now;
if (how === 'dip') {
var W = c.L.words;
var to = k + DIP_MOST, s = c.L.loud;
for (var i = 0; i < W.length; i++) if (W[i][1] >= k) { if (W[i][1] < to) to = W[i][1]; break; }
for (var j = Math.ceil(k * 50); j + 1 < s.length && j / 50 < to; j++) if (s.charCodeAt(j) <= 49 && s.charCodeAt(j + 1) <= 49) { to = j / 50; break; }
if (to < k + DIP_MOST) at = c.t0 + to;
}
var end = Math.min(c.end, Math.max(now, at) + FADE_CUT);
if (end >= c.end) return c.end;
c.end = end; c.cut = how;
if (this.mute) return end;
var g = c.g.gain;
if (g.cancelScheduledValues) g.cancelScheduledValues(Math.max(now, at));
g.setValueAtTime(1, Math.max(now, at));
g.linearRampToValueAtTime(0, end);
try { c.src.stop(end + 0.01); } catch (e) { /* already stopped */ }
return end;
};

/* Everything silent within 80 ms. */
Voice.prototype.hush = function () { return this.cur ? this.cut(this.cur.id, 'now') : this.t(); };

/* The sound system asleep and awake again (a hidden tab, the film off). */
Voice.prototype.sleep = function () { this.hush(); try { var p = this.ac.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* none */ } };
Voice.prototype.wake = function (done) {
try { var p = this.ac.resume(); if (p && p.then) p.then(function () { if (done) done(true); }, function () { if (done) done(false); }); else if (done) done(true); } catch (e) { if (done) done(false); }
};

window.__inspyxVoicePlayer = function (ac) { return new Voice(ac); };
})();
