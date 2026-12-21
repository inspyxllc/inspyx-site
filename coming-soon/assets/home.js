/* The Inspyx home page (2026-11-11): the scroll film, the calculator and the waitlist form.
   Plain JavaScript, no libraries. The words all live in index.html. */
(function () {
'use strict';

var doc = document;

/* The conversation in the Spex scene is five moments: open the camera, light it up, take it, then two that mark the
   photo on his word (a circle round the pipe, made white; a caption, and the photo filed). The scroll reaching each
   mark (a share of the scene's stretch of page) starts it; it then plays by the film's clock to its end and rests
   (see _talkPlan and _chain). The first three lie about 205 px of scroll apart, the two that mark the photo about
   300 px (each plays about 4 s). With motion turned off the scene is ten stills instead, each a moment held at a
   time where nothing is on its way: [moment, seconds into it, or Infinity for its rest]. */
var TALK_MOMENTS = [0.02, 0.18, 0.34, 0.575, 0.81];
/* The attic's far vanishing point (the far gable's middle, in the Spex scene's units) and his depth in the room, in
   the rafters' steps (the far gable is 1, the nearest rafters 9): the camera moves every depth at its own rate. */
var ATTIC_VP = [150, 236], ATTIC_KM = 8;
/* The attic on a wide screen: at most this many times its phone size; the room carried on to a depth of 24 to 32 (a
   phone's stops at 12, its own edges), as deep as its slopes and floor need to pass ATTIC_REACH units outside both
   edges of the window (see _atticFar), with two more pairs of rafters (ATTIC_KS_WIDE) passing near the camera. */
var ATTIC_WIDE_MAX = 2.4, ATTIC_FAR_WIDE = [24, 32], ATTIC_REACH = 12, ATTIC_KS_WIDE = [14, 22];
var FLASH_BIG_PX = 2e6, FLASH_BIG = 0.85;
/* the depth at which the vent pipe stands on the floor: the left eave's point below the stain (0.42 of the way up
   the rafter at depth 2.9) */
var PIPE_K = 2.9 * 0.58;
/* With motion off, each moment of the attic is two stills: one part-way, held where nothing is on its way (his card
   whole and the next thing not yet begun: before the phone comes up, Spex's card, the flash, his next card, the
   "filed" card), and one at its end. The part-way times follow the lines' silent tables, so they move with the words. */
var TALK_STILLS = [[0, 1.1], [0, Infinity], [1, 2.33], [1, Infinity], [2, 1.02], [2, Infinity], [3, 1.93], [3, Infinity], [4, 2.48], [4, Infinity]];
/* His three lines while the photo is marked (their places in the page's conversation): they share one card, whose
   line changes as he speaks again (see _talkCards). */
var TALK_ASK = [6, 7, 8];
/* How speech is paced while no voice plays: a word every 150 ms, longer after a comma and a full stop; an answer
   starts no sooner than 0.4 s after the question's last word. */
var WORD_S = 0.15, COMMA_S = 0.12, STOP_S = 0.24, ANSWER_S = 0.4;
/* The voices, once the visitor has asked for sound (see "The voices" in the manual, and sound()), in seconds: a word
   shows `lead` before it is heard; a line may start at most `late` after its first word was due, and never while the
   page moves faster than `fast` px a second; a newer moment takes the voice: the line sounding finishes if `finish` or
   less of it is left, else it stops at the end of the word being said, and the newer line starts `gap` after it is
   silent; a voiced answer starts `answer` after the question's last sound; Spex marks the photo `heard` after his
   line's last sound; the flash goes `shutter` after the end of "Okay, now take it."; a scene's pack is asked for once the
   visitor is within `near` screens of it. */
/* The sound button (see _sndStep), in seconds: its invitation lasts `dur`, two rings leaving the disc in the phone's
   ring (RING: two bursts 0.4 s apart, then a pause), each ring for `life`, the first at each time of rings[0], the
   second at each of rings[1]; the disc dips to 94% in `dip` under a finger, shakes for `shake` when the sound could
   not load; the speaking bars rest `rest` between two lines before the button says plain on, and stand at `bars`
   with motion off. */
var SND_ASK = { dur: 3.2, life: 1.2, rings: [[0, 1.6], [0.4, 2]], dip: 0.06, shake: 0.42, rest: 0.5, bars: [0.55, 1, 0.75] };
/* The wide layout's rule, as the page's stylesheet writes it (min-width:960px and min-height:520px): from here the
   window is the film and the words stand in a column over it; under it a phone's or a tablet's column. */
var WIDE_Q = '(min-width: 960px) and (min-height: 520px)';
/* The mist the wide layout's first screen's words stand in (see _wordsMist): its strength, and the share of it at the
   top of the words (it lies thicker toward the ground); how far it reaches into the
   free part of the window beside the words before it is gone (px), and over how many px above and below the words'
   box it thins out; the plate's scale (one plate pixel for MIST_FADE[2] screen pixels a side); and the share of the
   first screen's scroll over which it lifts (from the first to the second). */
/* The grain over a wide window's sky (see _skyGrain): its tile's side in px and its specks' strength. */
var SKY_GRAIN = [128, 0.03];
var WORDS_MIST = 0.95, MIST_LOW = 0.78, MIST_FADE = [70, 90, 4], MIST_LIFT = [0.1, 0.7], MIST_HUG = [16, 6, 28];
/* The mist's bank (see _wordsMist): over how many px it thins out away from the words, over how many before the house,
   and the side of the box it is evened out with (plate px). */
var MIST_SOFT = [60, 56, 2];
var VOICE = { lead: 0.06, late: 0.3, fast: 900, finish: 0.7, gap: 0.15, answer: 0.3, heard: 0.15, shutter: 0.12, got: 0.35, near: 2, scenes: { call: 1, talk: 3 } };
/* The attic's photo, in seconds: lifting off the roof and turning upright, the red circle drawn round the pipe, the
   circle turning white, the caption writing itself, the flight into the "filed" card (see _talkPlan and _photoSt). */
var PHOTO_LIFT = 0.55, PHOTO_CIRCLE = 0.45, PHOTO_WHITE = 0.3, PHOTO_CAPTION = 0.6, PHOTO_FLY = 0.42;
/* The photo's steps in short form, in seconds, for what the visitor has scrolled past (see _talkPlan and _chain):
   each step plays fast and then stands long enough for an eye to catch it, so that its order is seen. Together they
   take 2.94 s at most. Taken: the flash, the lift, plain at rest. Marked: his line, the red circle drawn, standing
   whole while his next line comes, turning white, standing white (his line first has the time his card needs to
   land, so the circle is not drawn under it). Captioned and filed: his line, the caption
   written, standing while the "filed" card comes, the flight, the check, and the filed card standing whole with
   the photo's picture and its check for FILED_S: the end of the photo's story, never taken away the moment it is
   told. */
var SHORT_TAKE = [0.05, 0.25, 0.35], SHORT_MARK = [0.2, 0.4, 0.42, 0.6, 0.78, 0.91], SHORT_FILE = [0.1, 0.35, 0.47, 0.6, 0.88, 1.03, 1.68];
/* how long the filed card stands whole, with its picture and its check, before the scene's end may take it, s */
var FILED_S = 0.65;
/* His card's line changing: the old line goes in ASK_OUT s, then the new one comes in ASK_IN s, never both at once. */
var ASK_OUT = 0.08, ASK_IN = 0.1;
/* The clock of these scenes never stops: past the place where the scene is fully on (SEQ_HOLD), the rest of its
   stretch is the rest of its unit of film time. */
var SEQ_FLOWS = { 3: true };
/* The attic's floor in the Spex scene, lit: the insulation in the film's last rows. The dark of the moment is laid over it. */
var ATTIC_FLOOR = [198, 171, 127];
/* The Spex Business scene is three moments on the film's clock, as Mia's call is: the calendar with Mia's job on it;
   Dana's email, its reply and the job booked; Marcus's form, its reply, the job booked and the three doors. The scroll
   reaching each mark (a share of the office's part of its stretch, from DESK_FROM px to 150 px before its end) starts
   it; it then plays by itself to its end and rests (see _deskPlan and _chain). The put-away comes DESK_AWAY px into
   the next scene. With motion off each moment is a still: its rest. DESK_FROM is where the street's camera arrives
   at the tailgate (CAM.office), and the page's card has long landed clear of the cards' places there. */
var DESK_MOMENTS = [0.06, 0.43, 0.84], DESK_AWAY = 60, DESK_FROM = 715;
/* Mia's scene is three moments, the way the attic's are: it rings and Mia picks up, the price, the booking. The
   scroll reaching each mark (a share of the call's part of its stretch, see _seqSpan) starts it; it then plays by the
   film's clock to its end and rests (see _callPlan and _chain). The put-away comes CALL_AWAY px into the next
   scene. With motion off each moment is a still: its rest. The first mark is 480 px into the scene: the earliest
   place where, at every size of screen, the page's card has stopped covering the pill's place (measured: 475 px on a
   320 x 568 phone, 470 on the others), so the phone rings as soon as the stage is set. */
var CALL_MOMENTS = [0.056, 0.51, 0.776], CALL_AWAY = 60;
/* where the call's part of its stretch starts, px into it (it ends 150 px before the stretch does); the call is drawn
   from 40 px before it (CALL_ON, in film time) */
var CALL_FROM = 440, CALL_ON = 1 + (CALL_FROM - 40) / 1300;
/* The job leaves the call (the put-away's first seconds): the result narrows to a capsule that still reads the booked
   time (by CALL_CAP[0]), slides down its string into the phone (in by [1]), and the phone's screen flashes (to [2]).
   Only what the eye needs to follow it; at a flick or a fly-past (FLICK) it has simply happened. */
var CALL_CAP = [0.3, 0.85, 1.1];
/* The calendar comes out of the tablet (the office's first moment, in its seconds): a thread shoots up from the tablet
   (by `thread`); the card, lying first exactly where its miniature is on the tablet's screen, unfolds to its place
   (from `from` to `open`): its lower edge first rises inside the screen to the screen's top, so no edge of it ever lies
   across the tablet, and for the first part of its way (`rise`: that share of it, and how many of the screen's own heights) it rises upright
   in the screen's plane, then spreads, rising before it spreads; it comes to full strength by `fade`, so nothing pops;
   its first line slides up into it (`line`), its tag black for a second from then (the moment's `fresh`, `stale`). */
var CAL_OUT = { thread: 0.25, from: 0.05, open: 0.85, fade: 0.25, line: [0.45, 0.9], rise: [0.3, 1.5] };
/* How long the tablet shows the job's arrival (its flash) before the office's first moment may begin, in seconds:
   the bead reaching the tablet is a step of its own, seen before the calendar comes out of it, at any pace below the
   fly-past. */
var TAB_HOLD = 0.35;
/* The job's ride from the phone on the dash to the tablet on the tailgate (see _ride): the hairline's path in the
   truck's units, from the phone's foot down onto the beltline, along the bed's rail and up into the tablet's edge (its
   end lies under the tablet, so the bead goes into it); and how far ahead of the screen's middle the bead rides, in
   widths of the screen, so the eye finds it where it is already looking and it never runs off ahead. */
var RIDE_PATH = [[106, -64.6], [109.5, -60.2], [112, -58.5], [298, -58.5], [308, -60.5], [316, -63.5]];
var RIDE_AHEAD = 0.06;
/* How the line and the bead are drawn, in screen px: they must be found at a glance on the white truck, where light
   added to white stays white. So a soft blue band lies under the line, and the line itself is a full blue; the bead
   has a blue halo laid on normally (it shows on white), then its warm added glow (it shows on the dark), then a white
   dot with a blue rim. Each light is [radius, strength]; the dot and the halo breathe with the bead. */
var BEAD = { band: ['rgba(64,150,255,0.22)', 5], line: ['rgba(40,128,255,1)', 1.8], halo: [12, 0.9], haloStops: [[0, 0.9], [0.45, 0.5], [1, 0]],
  haloRgb: [64, 150, 255], glow: [8, 0.75], dot: 3.4, rim: ['rgba(40,128,255,1)', 1.6] };
/* On a phone the office's page card rises over the truck as the camera leaves the cab, so the bead waits in the phone
   until the bead itself, at every place it is drawn over the first RIDE_FREE of its way, stands clear of every page
   card (RIDE_GAP px around it), and so is seen leaving (see _rideStart). */
var RIDE_FREE = 0.06, RIDE_GAP = 6;
/* the cab's side window, in the truck's units: the phone on the dash is seen through it, and its light stays on it */
var CAB_GLASS = [[98, -62], [112, -87.5], [139, -87.5], [139, -62]];
/* where the driver sits, in the truck's units: his hip joint on the seat, and the cab's floor under his boots (neither
   is drawn: the door hides them; he is placed by them, and his feet are held to the floor) */
var CAB_SEAT = { hip: [128, -40], floor: -21.8 };
/* the driver's door handle, in the truck's units ([x, y, w, h, r] of its rounded box): drawn by _truck, held by the man
   at the door (_upPlace) and drawn again over his fingers, all from these numbers, so his hand is where the handle is */
var TRUCK_HANDLE = [126, -55, 9, 2.6, 1.2];
/* the ladder against the wall, in the house's units (layer 1): its two rails' x, the foot and the top of the rails,
   the first rung's y, the step from one rung to the next up, and the line the rungs stop short of. The street draws it,
   its shadow is cast, and the man's hands and feet are placed on it, all from these numbers. */
var LADDER = { rail: [20, 33], foot: 2, top: -164, rung0: -8, step: 12.5, end: -160 };
/* Where the man seen from the side at the wall's foot passes from behind the shrubs to before the ladder (house units
   across, between the shrub at x -8 (its crown to about 7, 11 at a gust's lean) and the ladder's left rail at 20, its
   shadow from 15): see _upDraw */
var WALL_SPLIT = 13.5;
/* The low shrub at the ladder's foot, one of the wall's row ([x, size, which green], as the row's): it is drawn after
   the ladder and after the man standing on the ground, so the ladder's feet, and the boots of a man at its foot, stand
   hidden in it. On a short phone the wall's foot meets the truck's cab roof on the screen, and without it a man at the
   ladder's foot reads as a man standing on the truck. The shrubs to its left and right rise over that line already. */
var LADDER_SHRUB = [27, 11, 0];
/* At the ladder's foot the man standing turns from the side view to the view from behind (and back, on the way
   down): MAN.journey's turns. Seen from the side he is as narrow as a body gets, from behind as wide (his shoulders),
   so the view from behind is drawn narrowed about the middle of his joints, to TURN_IN.w of its width at the change,
   widening to whole over TURN_IN.s seconds after it (or narrowing over as long before it, going the other way): his
   width runs from the narrow view to the wide one as a turning body's does, his height and the poses untouched. The
   change into the kneel on the roof is not narrowed: crouched, his side is as wide as his back, and a narrowed back
   there read as a man squeezed thin, not turning. */
var TURN_IN = { s: 0.1, w: 0.6 };
/* THE OPENING ACT, behind its switch: on a visit that plays the first screen's opening (see OPEN), the man comes out
   of the front door, walks behind the shrubs to the ladder, climbs it and kneels on the roof where the film's own
   kneeling man kneels (MAN.journey 'door'), on the film's clock from ACT.at s after the opening's first frame. The
   journey's last frame is the film's kneeling man to the pixel; from the first frame after it on which the film's
   slow life would be drawn anyway (a new beat of LIFE) the journey is put away and the film is the film without the
   act, frame for frame. It is over for good the moment the page moves (he is on the roof kneeling in that very
   frame), on anything that makes the picture land in one go (a held clock, a jump, a tab that comes back after a
   while), and it never starts where the opening does not play, nor on a first frame that comes ACT's whole length or
   more after the page's clock began (a tab opened behind another). While he acts the gust waits: a gust that would
   set off while he acts does not come, the next comes at its own time. The cloud's shadow waits by itself: it first
   sets off at CLOUD_SH.at (12 s), from outside the picture's left edge, after he kneels (11.81 s and at most one beat). DOOR_ACT is the
   switch, on: the plain address plays the act. The address word act=none turns it off for one visit, so a proof or a
   check can see the first screen without it (he kneels on the roof from the first frame); act=door asks for it, as
   the plain address does. */
var DOOR_ACT = true;
var ACT = { name: 'door', at: 0 };
try { if (/[?&]act=none\b/.test(location.search)) DOOR_ACT = false; else if (/[?&]act=door\b/.test(location.search)) DOOR_ACT = true; } catch (e) { /* no address to read */ }
/* THE WAY DOWN, AS AN ACT: he has finished on the roof, so when the camera leaves the office for the gable vent he gets
   up and goes down the ladder, and then back along the wall's foot, behind the shrubs, to the front door, where he is
   gone (MAN.journey 'in': the way down, then the door journey's walk turned round; he goes in, and is next seen in
   the attic). DOWN.at is past the office's put-away rest (120 px), where at every size he is whole in the picture,
   clear of the page's card on a short phone, with the ladder's foot in view. It starts on the film's clock in the
   frame the scroll first passes DOWN.at px into the Spex scene's
   stretch, going down at less than RUSH screens a second, and plays at his own pace to its end whatever the scroll
   does below the mark (a stop half-way: he still finishes); it is put away on the first frame after its end on which
   the film's slow life is drawn anyway (as the opening act is), so the film after it is the film that never played
   it. Below the mark, at rest and held, the roof is empty and no man stands outside, for the rest of the film:
   reached in one jump, with the clock held, with motion off, or passed at a fly-past's speed, the act never plays.
   Scrolled back above the mark (DOWN.give px of give, as a resting finger's), the act is over in that frame, never
   played backward, and he rises from behind the eave to kneeling again in DOWN.rise s (as he did when he left the
   roof that way). Once the film's time is past the street's first part (the attic, the evening) it is over too: the
   evening's street has no man outside. At the front door he goes in: over the journey's last DOWN.fade s (his last
   step and his stand at the door) he is drawn fainter to nothing, as a man stepping into the doorway's shade, and
   his shadow draws in to his feet with him, so he is not gone between two frames; the door does not swing. */
var DOWN = { at: 130, give: 16, rise: 0.4, fade: 0.25 };
/* On a wide window the way into the attic aims at the attic in the middle of the free part, and its pan carries the
   roof past the window's right edge before DOWN.at: the wide window has a mark of its own, DOWN_WIDE px into the
   same stretch, where at the six wide sizes he still kneels wholly in the picture with the ladder's foot in view. */
var DOWN_WIDE = 80;
/* The film's own scroll on a wide window (see _filmScroll). A wheel's notch moves the page 100 px or so in one step,
   and a key (Space, Page Up and Down, the arrows, Home, End) a screen or a line in one: for `ms` after such a step the
   film reads a copy of the scroll that chases the page's with a time constant of `tau` s (each frame's time counted
   for 50 ms at most), and takes the page's own once within half a px (a glide begun runs on to there), so one notch is one glide and not a step of a
   scene. A trackpad's small steps and a finger are never marked: there the film is under the fingers as it is. It
   takes the page's own at once on a jump of more than `jump` screens (Home, End, a link down the page), with motion
   off and under a held clock. Home and End (and the command key with an arrow up or down) are jumps, not notches: a
   browser may animate their scroll itself, in steps of less than `jump` screens, so after such a key the film reads the
   page's own scroll in every frame until the page has stood still for two frames and `still` ms since its last step
   (or, where the page never moves, two frames and `ms`).
   `notch`: the smallest wheel step, in px, taken for a notch. The way down holds nothing
   back: a visitor who scrolls on while he climbs down leaves him as the camera goes in, as on a phone. */
/* While the way down plays on a wide window and the scroll rests (unmoved since the frame before, and within `reach` px
   of where the act began), the camera is carried by as much as it takes to keep him wholly inside the window, `m` px
   clear of its edges (on a short window his feet came down to its bottom edge as he walked to the door), eased with a
   time constant of `tau` s. It is only an offset laid over the page's own place: the film's scroll is never held. In
   a frame the page moves, the carry eases back toward nothing with a time constant of `out` s (as it does once he has
   gone in), so the picture moves with the page in the same frame and never jumps; once the page has gone on more than
   `reach` px, the carry is given up for the rest of the act. */
var DOWN_KEEP = { m: 36, tau: 0.06, out: 0.35, reach: 60 };
/* The mouse over a wide window (see _pointerStep): where it is, -1 to 1 across the window and down it, chased with a time
   constant of `tau` s and back to the middle when it leaves the window, moves the street's camera by up to `throw` px
   on the house's plane (clamp(8, 0.008 of the width, 20) px across, half of it up and down), so each plane shifts by
   its depth: the clouds hardly, the far skyline less than the house, the truck and the mailbox more, the near post
   most. At rest the shift stands on a quarter of a px, so a still mouse adds no frame of its own: the film draws
   as often as with no mouse. The film's cards turn up to `ry` degrees more toward it (`rx` up or down), the nearer card more. A mouse
   only (the report's own test: hover and a fine pointer, and a mouse's pointer events); never on touch, with motion
   off or under a held clock. */
var PTR = { tau: 0.12, throw: [8, 0.008, 20], ry: 3, rx: 2 };
var GLIDE = { ms: 400, tau: 0.09, jump: 1.5, notch: 40, still: 150 };
var GLIDE_KEYS = { ' ': 1, Spacebar: 1, PageUp: 1, PageDown: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1 };
var JUMP_KEYS = { Home: 1, End: 1 };
/* where the street draws the man kneeling on the roof (layer 1, the house's units: his origin; the roof's line under
   him is 1 above it), for the journeys that bring him there (MAN.journey) */
var KNEEL_AT = [70, -150];
/* The house's main roof (layer 1, the house's units: eave left, eave right, ridge right, ridge left): it runs the house's
   whole width, behind the garage's gable, its ridge at the same height to above the garage's left wall and its left
   end slanting as its right end does. ROOF_CAP: the ridge's cap, as wide as the gable's rakes (whose peak's mitre
   reaches 4.2 above its line at -243), so the peak meets the ridge with no notch of sky. ROOF_GABLE_SH: the gable's
   shade on the roof behind it, [how far the hour's sun throws it across at most, how far down, the dark seam's width
   along the rakes, the seam's strength]. */
var ROOF_MAIN = [[-408, -146], [308, -146], [286, -244], [-386, -244]];
var ROOF_CAP = 6.5;
var ROOF_GABLE_SH = [14, 5, 3, 0.22];
/* how deep the truck is on the street, from its near side back (its shadow is cast from that box, and a man walking
   past it is drawn over it while nearer than its middle, under it while further) */
var TRUCK_DEPTH = 70;
/* half the stretch of ground a walking man's foot is turned to the slope over (his units; about his boot's length) */
var SLOPE_SPAN = 5;
/* on a path as steep on the screen as REACH_SLANT (radians) or steeper, his legs stop REACH_MORE further short of
   straight than on the level (his units) */
var REACH_SLANT = 0.35, REACH_MORE = 1.4;
/* the man's ways on the ground, for tools ({ pose: 'walk', way }): [x, v] points (see _gp). `arrive` from where he
   stands at the truck's door along its side, round its hood and up the lawn to the ladder's foot; `home` from the
   house's front door down the lawn, round the hood and along the truck to its door. Round the hood they keep clear
   of it by more than a man's width. Each turns back across the screen once, at a point past the hood: a corner, not
   a curve, as a curve there would run straight up the screen for a while, and a man seen from the side cannot be
   drawn walking that way. Arriving, the corner falls where a foot is put down, so his legs pass each other on it as
   he turns */
var WAYS = {
  arrive: [[19, 364.5], [-178, 364.5], [-132, 282], [26, 10]],
  home: [[-37, 6], [-135, 282], [-187, 364.5], [19, 364.5]]
};
/* The street's camera path (_camKeys), in px of each scene's stretch: the push in to the cab ends `cab` px into Mia's
   scene; the move to the tailgate runs `go` to `office` px into the office's. Each creep slides the subject sideways
   on the screen by `side` (a share of the screen's width) over its stretch, so near things slide against far ones. */
var CAM = { cab: 715, go: 78, office: 715, side: [-0.06, 0.05],
/* where the phone first rings (the call's first mark, px into its scene) the push has the framing it had there when
   that mark was measured (0.69 of the old eased push from 78 px), so the pill hangs clear of the page's card */
ring: 480,
/* its weight: the settle on arriving at the cab and at the tailgate (a share of the zoom, over `settleS` s), the push
   on each beat of the call (Mia picks up, the job is booked; never over 3% in all) and the lean with the scroll's
   speed (at `leanV` px a second and more: a share of the zoom and px on the screen) */
settle: 0.015, settleS: 1.1, beat: 0.0125, lean: 0.005, leanPx: 3, leanV: 1500,
/* waiting for the call: from `wait` px before the move to the tailgate it eases toward the move's start without
   reaching it, creeping on at `crawl` px a second while the thumb is past; then it catches up as the way out of the
   attic does (_follow: `catch` s, at least `min` px a second) */
wait: 120, crawl: 30, catch: 0.2, min: 400 };
/* The phone's ring: two bursts of RING[0] s, RING[1] s apart, then a rest of RING[2] s, and Mia picks up. */
var RING = [0.32, 0.08, 0.44];
/* how long the booking's result stands whole with its tick before the scene's end may take it, s (as FILED_S) */
var BOOKED_S = 0.65;
/* how long each answer of Mia's ("Mia answered", the price) stands whole, every word said, before the next thing may
   take it, s, at any pace and in short form: what she answers is the point of the exchange, so it is always read */
var HEARD_S = 0.65;
/* The Spex scene has a longer stretch of page than the others. The scene is fully on this many px into the stretch;
   from there its clock flows on, slower (SEQ_FLOWS). Mia's call and the office need no pause: their moments play on
   the clock. */
var SEQ_HOLD = { 3: 735 };
/* How much of its own stretch a sequence keeps at least, in px, where a very tall window makes it start sooner (see
   _seqSpan): 900, and the attic's 1500 (its two moments that mark the photo take 600 more), so that its start is
   the same as before they were added, on every screen. */
var SEQ_KEEP = { 3: 1500 };
/* A card of a conversation that is due while the card before it is still coming or going waits this many ms
   after it (see _come). */
var TURN = 70;
/* Which renderer draws the attic's cards: 'page' (page elements laid over the canvas in the film's own box, as
   sharp as the page's words, at their own depths) or 'canvas' (drawn flat into the film's picture). The address can
   ask for either with ?cards=page or ?cards=canvas, so the two can be compared on a phone. */
var CARDS = 'page';
try { var cardsQ = /[?&]cards=(page|canvas)\b/.exec(location.search); if (cardsQ) CARDS = cardsQ[1]; } catch (e) { /* no address to read */ }
/* The cards' rest pose by role, in the report stage's terms: [turn about the upright axis, lean back, roll, in
   degrees; depth, px]. His words face toward Spex's answer and the answer toward him, so the two read as two
   parties talking; the result turns toward the middle of the screen. The newest and most important floats nearest. */
var CARD_POSE = { you: [-6, 3, -0.6, 60], spex: [6, 3, 0.5, 100], filed: [-8, 4, 0, 140], booked: [-8, 4, 0, 140], pill: [0, 2, 0, 80], req: [-6, 3, -0.6, 60], reply: [6, 3, 0.5, 100], cal: [-4, 3, 0, 80] };
var SEQ_STILLS = { 3: TALK_STILLS };
/* The cards as objects on a wide screen, in the report stage's point of view (see _cardSt):
   - CARD_K_WIDE: each card's plane, in the scene's depths, the truck's being CARD_K_BASE: during a camera move a card
     nearer the camera travels that much further than the device it hangs from, so a stack parts by a few px and
     closes again at rest (CARD_PART_S, how long a move is felt; CARD_PART_GAIN, how strongly, as the planes lie so
     near together that the true step alone parts a stack by under a px at a scroll's pace; at most CARD_PART_MAX px);
   - CARD_LEAN_WIDE: its rest turn toward the device it hangs from, in degrees, a spoken line less than a result;
   - CARD_DRIFT_WIDE: a slow float of [px, s] at rest, each card on a period of its own between 6 and 8 s, so no two
     move together. None of it under reduce motion. */
var CARD_K_BASE = 1.22, CARD_PART_S = 1, CARD_PART_GAIN = 2.5, CARD_PART_MAX = 9;
var CARD_K_WIDE = { call: { you: 1.42, spex: 1.50, pill: 1.50, booked: 1.58 }, desk: { req: 1.40, reply: 1.48, cal: 1.56 }, talk: { you: 1.40, spex: 1.48, filed: 1.56 } };
var CARD_LEAN_WIDE = { you: 3, spex: 3, req: 3, reply: 3, pill: 6, booked: 6, cal: 6, filed: 6 };
var CARD_DRIFT_WIDE = [3, 6, 8];
/* How tall the Spex Business scene's cards stand, before scaling: a request with its reply under it and
   the full calendar (roomy), or one card's place and the full calendar (tight). */
var DESK_ROOMY = 310, DESK_TIGHT = 225;
/* On a phone the tailgate's pose would cut the man on the roof in half at the screen's left edge (his hands and
   face reach past it). The pose's subject sits this many px further right there, so he stands whole. */
var DESK_MAN_IN = 40;
/* How tall the cards of Mia's scene stand, before scaling: a question with its answer under it (roomy), or
   one card at a time (tight). */
var CALL_ROOMY = 145, CALL_TIGHT = 75;
/* How far above the cab's glass the lower card's own foot stays on a wide screen, in px: 4 px clear of the glass, and
   room for the card's lean, which lowers its lower corner by about 4 px more. */
var CALL_GLASS_WIDE = 9;
/* A one-off moment (the flash, a ring) does not go off while the page flies past faster than this many screens a
   second: that is a link's glide down the page, not a visitor scrolling. */
var RUSH = 6;
/* A flick: the page going on faster than this many screens a second as a put-away is reached (a thumb's drag stays
   well under it). What a put-away carries (the job into the phone, see CALL_CAP) has then simply happened. */
var FLICK = 2;
/* The man on the roof nods once when Mia picks up his phone: `at` s after she answers, for `s` s, his head down by `a`
   radians at the bottom of it (see _roofO) */
var NOD = { at: 0.15, s: 0.6, a: -0.24 };
/* The man in the attic (see _shotD): his cap dips `dip` units while he speaks; at "Okay, now take it." his hand holds still
   from `hold` s before the flash, the shutter kicks it `up` units over `kick` s, and he lets go over `relax` s; his
   weight shifts on a round of `sway` s between acts */
var ATTIC_ACT = { dip: 2.4, hold: 0.35, kick: 0.22, up: 2.2, relax: 0.5, sway: 9.5 };
/* What moves by itself in the picture is drawn at its own pace, on a beat of this many ms counted on the film's clock
   from its zero: it is drawn when the clock enters a new beat. 1 is slow life (clouds, treetops, stars: a tenth of a
   pixel a frame), 2 quick life (a voice's bars, a ringing phone, dust in a beam). The beat is the clock's own, not
   counted from the last frame drawn, so a stretch drawn at every frame (a scroll, a moment, the man's walk) leaves
   the beat where it was and the film afterwards draws the very frames it would have drawn without it. 100 and 33.3
   ms give the 10 and 30 frames a second the old pace gave at 60 frames a second, and never more. (A reading a hair
   under a beat's start, as a tool's clock summed in steps of 1/30 s gives, counts as on it, so a steady step draws
   on a steady rhythm.) */
var LIFE = [0, 100, 100 / 3];
/* A wide window's pixel budget (see _scaleFor): the film's canvas is drawn at min(the screen's density, 2,
   sqrt(budget / the window's px)), never under `floor` where the screen has that many; the budget starts at `start`
   px and moves by `step` (a quarter) at a time. A frame costs what it fills, and a whole 1440 x 900 window at 2x
   fills four times a phone's screen. A phone and a tablet's column keep the screen's density up to 2. The start is that
   store, 5.2 million px: a laptop at 2x starts as sharp as it drew before there was a budget, a 2560 x 1440 window at
   1x at its own sharpness, and only larger stores start under it; the pace meter takes the steps down where a frame
   costs too much. */
var BUDGET = { start: 5.2e6, step: 1.25, floor: 0.75 };
/* The pace meter (see _paceStep): over `n` gaps after drawn frames, more than `down` of them late moves the budget one
   step down, under `up` late twice in a row one step up. A gap is late over `late` ms: a frame that missed a 60 Hz
   screen's beat (a 120 Hz screen is not asked for more than 60 a second). A gap over `stall` ms is a tab switch or a
   page load, not the film's cost, and is not counted. A step waits until the page has rested `rest` ms. */
var PACE = { n: 90, late: 25, down: 0.15, up: 0.03, stall: 100, rest: 150 };
/* The opening: the first seconds of a visit to the top of the page, timed on the film's clock from its first frame (s).
   The picture comes up out of the page's own sky colour over OPEN.develop; nothing of the opening is left by OPEN.end.
   It is skipped altogether (the picture stands as it ends) with motion reduced, on a clock that is held, for a
   visitor who arrives at a place further down (#waitlist), and on a tool's stepped clock unless that clock asks for
   it (opening: true): the checks' stepped clocks put the page at a moment, they do not load it as a visitor does. */
/* The camera settles once, over its first OPEN.settle s: it starts OPEN.wide wider and OPEN.left of the house's units to
   the left of the first screen's pose and comes to it (at 393 px the near mailbox slides about 19 px across and 22 up,
   the truck 12 and 14, the house 10 and 12, the backyard trees 9 and 10, the skyline 6 and 7, the clouds under 1). */
var OPEN = { develop: 0.3, settle: 1.4, left: 14, wide: 0.05, end: 2.4 };
/* First light (from OPEN.light[0] to OPEN.light[1] s of the opening): the sun's glow in the sky and its wash over the
   street swell from OPEN.glow of their strength to all of it; six rays come up through the mist from the sun and thin
   to RAYS.rest of their height; the cab's glass catches the sun for a moment (its peak at OPEN.glint s); dew on the
   shrubs' sunny side catches it and stays. */
OPEN.light = [0.15, 2.2]; OPEN.glow = 0.55 / 0.9; OPEN.glint = 1.35;
/* The sun at first light stands with its middle on the far trees' line, DAWN.x of the width from the left in the first
   screen's pose: behind the garage, on the side the street's shadows fall away from. As the hour moves on (to the
   light key DAWN.d, see _lightAt) it rises to where the hour's light puts it. */
var DAWN = { x: 0.2, d: 0.08 };
var RAY_RGB = [255, 238, 210];
/* the haze over the sky behind the first screen's words at first light: enough to keep the sky there at least 200 of
   255 bright behind the small words at the top */
var HAZE = 0.16;
/* The rays: the angle of each (degrees, up from level, away from the garage), its strength, how far it reaches (of the
   width), and their strength at the height of first light and at rest. They stop short of the top quarter of the
   screen, where the page's top bar takes its colour from the sky. */
var RAYS = { ang: [2, 7, 12, 17, 23, 30], a: [0.55, 1, 0.7, 0.9, 0.6, 0.45], len: 1.25, peak: 0.16, rest: 0.35 };
/* Morning mist in three banks, each a row of soft puffs on its own plane of depth (k), drifting at its own pace (px a
   second on the screen), set by how far above the far trees' tops it lies (px at 393 wide), how big its puffs are and
   how thick it is. Only where the first screen's words come down over the trees, as the mist was before: the front
   bank carries the even veil that keeps the words clear of the street behind them. */
var BANKS = [{ k: 0.78, v: 3, y: 18, rx: 74, ry: 15, a: 0.34 }, { k: 0.95, v: 4.5, y: -16, rx: 84, ry: 19, a: 0.4 }, { k: 1.10, v: 6, y: 6, rx: 92, ry: 21, a: 0.46 }];
/* Dew on the shrubs' crowns, on their sunny side: [shrub, across, up] (of the crown's radius); how strong at rest. */
var DEW = { at: [[1, -0.42, 0.74], [1, 0.08, 0.92], [3, -0.5, 0.66], [3, 0.12, 0.9], [4, -0.36, 0.8], [4, 0.2, 0.86], [5, -0.48, 0.7], [6, -0.3, 0.84], [6, 0.18, 0.9], [2, -0.2, 0.9]], a: 0.6 };
/* The first screen at rest has three things that move by themselves, all slow: the mist's banks drift (BANKS), a gust
   crosses the trees and the shrubs, and one cloud's shadow crosses the roof and the lawn. Their clock is the film's
   wind time (this._windT, see _draw): it stands at 0 with motion off and under a held clock, where the banks stand,
   no gust is passing and the cloud's shadow is away.
   A gust comes from the left every GUST.every s (the first at GUST.at s), crossing the street at GUST.speed of the
   house's units a second; each backyard tree's crown leans GUST.tree units at most, each shrub's top GUST.shrub,
   over GUST.len s, and comes back. */
var GUST = { at: 3, every: 14, speed: 300, len: 2.6, tree: 6, shrub: 4 };
/* The cloud's shadow comes in at the first screen's left edge CLOUD_SH.at s in and crosses at CLOUD_SH.v of the
   house's units a second (about 9 px a second on a phone), once every CLOUD_SH.every s, or as soon as the one before
   has left over the right edge where the picture is too wide for that (see _cloudShade); rx its half width (units), a
   how strong it is against a cast shadow. The first comes some ten seconds after the opening, so the street stands
   in clean first light while most visitors look at the first screen; the shadow is for one who stays. */
var CLOUD_SH = { at: 12, v: 14, every: 70, rx: 170, a: 0.8 };
/* After Stripe's checkout the page shows one message and nothing else runs. */
if (doc.documentElement.hasAttribute('data-billing')) return;

/* The attic's dark is this night blue, not black. */
var NIGHT = [9, 12, 24];
var MAN_BOUNCE = [46, 35, 28], SIL_K = 0.86, SIL_A = 1;
/* The attic's two lights: the daylight through its far vent, and Spex's work light from the back of the phone. */
var VENT_RGB = [150, 185, 255], TORCH_RGB = [255, 236, 198];
/* The grain laid over the attic: each pixel gets 0 to GRAIN_TOP levels added, GRAIN_MEAN on average. */
var GRAIN_TOP = 9, GRAIN_MEAN = 4;
/* Where across the film's top row the lid's colour is taken: five points, the middle one counts (see _top). */
var TOP_AT = [0.04, 0.27, 0.5, 0.73, 0.96];
/* The cuts between the street and the attic. A frame draws one scene, never two laid over each other. Each cut has
   its own place on the page (`at`, in film time) and plays by the clock once the scroll passes it: the picture
   closes into the colour `through` over half of `secs`, the scene is changed under it, and it opens again. In
   through the attic's own dark, out through light. The scroll must go CUT_BAND past the line, either way, before a
   cut changes its mind, so a finger resting on the line cannot make the scenes flicker. */
var CUTS = [
{ at: 3.46, to: 'attic', through: NIGHT, secs: 0.5 },
{ at: 4.46, to: 'street', through: [255, 244, 214], secs: 0.5 }
];
var CUT_BAND = 0.01;
/* The way into the attic: 'vent' flies the camera in through the garage's gable vent as the page is scrolled (see
   _wayIn); 'cut' is the cut through the attic's own dark above, kept as the fall-back. With "reduce motion" on, the
   cut is always what shows: no change of scene is ever shown in motion there. The address can ask for either with
   ?in=vent or ?in=cut, so the two can be compared on a phone. */
var WAY_IN = 'vent';
try { var inQ = /[?&]in=(vent|cut)\b/.exec(location.search); if (inQ) WAY_IN = inQ[1]; } catch (e) { /* no address to read */ }
/* The garage gable's vent, in the house's units: its trim's box (x, y, w, h, the trim `rim` wide); inside, a dark
   recess and a louvre of five boards, each a sunlit top face (`top` deep) over its front edge (`face` deep), `pitch`
   apart from the first one's top (`b0`); `aim`, the middle of the gap under the third board, where the camera goes in. */
var VENT = { x: -260, y: -198, w: 30, h: 28, rim: 3, b0: -194.1, pitch: 4.4, top: 0.9, face: 1.7, aim: [-245, -181.8] };
/* The way in, in px of scroll from where the Spex scene's stretch enters the screen; the end is where its sequence
   starts (_seqSpan), the attic's first rest. The camera cranes up and back to 430 units across (the top of the crane
   at the end less 605 px), eases into the dive by the end less 515 px, dives at one doubling of size every 90 px
   (never faster), and from the end less 75 px eases to about 8 units while the boards part. The office's cards
   leave on the clock 60 px in and the phone on the dash is gone 200 px in; the man leaves the roof by the act of
   DOWN. */
var WAY = { top: 605, dive: 515, part: 75, wide: 430, rate: 1 / 90, away: 60, roof: 200 };
/* He arrives, once the camera is in: the hatch's light at the lower right, and he climbs up into the frame in two steps
   (up to his shoulders by STEP_1, the rest from STEP_2[0] to STEP_2[1]), then the hatch closes behind him (by
   ARRIVE). In seconds, on the clock. */
var STEP_1 = 0.45, STEP_2 = [0.6, 1.15], ARRIVE = 1.75;
/* The way out of the attic, by the same vent (see _wayOut), in px of the evening scene's stretch (e4, 0 where it
   comes up at the bottom of the screen): from `from` the camera backs away down the attic toward the vent; at `close`
   the boards close behind it to a slit, in `shut` s on the clock; then it pulls back to the evening's pose, there at
   `to`, with the aim held on the gap for `hold` px first. The camera never runs ahead of the thumb: where it has to
   wait (he has not left yet, the boards are still moving) it then catches up with it, in about `catch` s and never
   slower than `min` px a second. */
var OUT = { from: 240, close: 460, to: 760, shut: 0.5, hold: 190, catch: 0.4, min: 250 };
/* He leaves, in seconds into the put-away (after `lower` and `dark`): the hatch's light opens under him, he steps
   down in two steps (to his shoulders, then out of sight), and the hatch closes after him; at `gone` he is out of
   sight, and the camera may move. */
var LEAVE = { open: [0.6, 0.8], down1: [0.7, 1.1], down2: [1.2, 1.6], shut: [1.65, 2.1], gone: 1.65 };
/* The low sun's colour, which the attic's far louvre takes on as the evening comes in through it */
var EVE_RGB = [255, 186, 118];
/* The evening comes into the attic as soon as his light is out (`eve`, see _shotD), on the clock alone, wherever the
   thumb rests: from EVE_IN[0] s into the put-away (the light goes out at 0.55 s; a short beat of dark while the eye
   adjusts) it rises, quick at first and easing in, to its whole at EVE_IN[1], about as the hatch shuts behind him, so
   he steps down as a dark shape against the warming louvre. Scrolled back above the put-away it goes again, never
   faster than its whole way in EVE_S s, as his light comes back. */
var EVE_IN = [0.67, 2.15], EVE_S = 1.1;
/* The eye coming out of the dark attic into the low sun: the picture starts this much over (an exposure, 1.2) and
   settles to 1 in OUT_EYE_S s on the clock, falling off as exp(-age / OUT_EYE_TAU) */
var OUT_EYE = 1.2, OUT_EYE_S = 0.35, OUT_EYE_TAU = 0.09;
/* a beam's light cut to its shape (see _beam): the copy's size, and how many are kept */
var BEAM_W = 128, BEAM_H = 32, BEAM_KEEP = 16;
/* The backyard trees behind the house (x, y, r, in the house's units, on the far layer FAR_K) */
var FAR_K = 0.84;
var FAR_TREES = [[-660, -142, 96], [-480, -160, 102], [-310, -178, 88], [-160, -196, 92], [0, -188, 84], [150, -200, 98], [305, -182, 88], [450, -166, 98], [615, -150, 92], [780, -142, 96]];
/* THE STREET'S ENDS, drawn in the wide layout only (a phone never sees past -384 and 304 on the neighbours' plane, so
   its picture has none of it): the backyard crowns carried on to -1,150 and 950 (FAR_WIDE, as FAR_TREES); both
   neighbours as houses on their plane, NEIGH_K, each a door, two windows, a porch lamp and a drive (NEIGHBOURS: the
   wall's ends and height, the door's x, the two windows' x, the drive's ends on the house's plane), quieter than the
   house (the far plane's haze, NEIGH_HAZE, and their windows and doors at NEIGH_SOFT); one more roof beyond each,
   further and hazier (BEYOND, on BEYOND_K); a street tree on each side's lawn (STREET_TREES: x, the crown's radius);
   the fences carried on (WIDE_FENCES, with the neighbours' front yards open). Their porch lamps and windows light one
   by one at dusk, each at its own moment of film time (NEIGH_ON: the left lamp, the right lamp, then the four
   windows), after the house's small window. */
var FAR_WIDE = [[-820, -140, 94], [-985, -136, 98], [-1150, -132, 92], [950, -138, 94]];
var NEIGH_K = 0.9, NEIGH_HAZE = 0.62, NEIGH_SOFT = 0.72, BEYOND_K = 0.86;
var NEIGHBOURS = [{ x0: -790, x1: -520, h: 112, door: -768, win: [-724, -646], drive: [-835, -798] }, { x0: 455, x1: 755, h: 118, door: 708, win: [478, 566], drive: [772, 808] }];
var BEYOND = [[-1150, -900, 104], [815, 1055, 108]];
var STREET_TREES = [[-560, 74], [520, 70]], STREET_TIER = [92, 1.05, 19];
var WIDE_FENCES = [[-1160, -845], [-520, -400], [290, 380], [818, 1060]];
var NEIGH_ON = [4.866, 4.871, 4.879, 4.889, 4.9, 4.912];
/* At night the eye must go to the house: of the neighbours' four windows only one a house lights (NEIGH_LIT, in the
   order of their windows, the left house's first), and a lit one shows NEIGH_DIM of a lit pane's warmth, its glow
   that share of the house's and of a cooler light (NEIGH_GLOW): a lamp left on deep in a room, not a lit front room. */
var NEIGH_LIT = [0, 1, 1, 0], NEIGH_DIM = 0.5, NEIGH_GLOW = [232, 206, 176];
/* The sun, in the evening: on the far trees' layer, over the right of the picture (SUN_X of the width at the
   evening's pose), the side the street's shadows fall away from, so the pull-back out of the attic brings it into
   the frame over the trees. At film time SUN_SET[0] its disc's lower edge is SUN_ABOVE px above their tops; it goes
   down slowly at first, then faster, its centre on the tree line at SUN_SET[1] (sunset), and is behind them, all of
   it, at SUN_SET[2]. Numbers of its own: the light keys around it may change without moving it. */
var SUN_ABOVE = 55;
var SUN_X = 0.905;
/* THE WIDE LAYOUT'S SKY. A phone's sky is measured by its screen's width; a wide window's by the scene in it. The sun
   and its glow keep the size they have beside the house on a phone: SKY_WIDE px of the width a phone shows at a zoom
   of 1 (the phone's first screen, 393 px at the zoom 0.634), times the first screen's zoom; the sun and the moon stand
   in the free part of the window beside the words where a phone has them on its screen, and a disc that would be cut
   by the window's edge fades out before it touches it, over SKY_EDGE of its radius. The clouds and the stars are
   counted by the window's area: a phone's five clouds and 46 stars (and ten more at night) for a phone's area (SKY_PHONE,
   393 x 852 px), never fewer: the clouds five times the square root of the window's area over the phone's, each grown
   by the fourth root of it, so the sky is as covered as the phone's and no cloud is a phone's cloud stretched. */
var SKY_WIDE = 620, SKY_EDGE = 1, SKY_PHONE = 393 * 852;
/* The far houses' lamps at night (see _lights): for each roof of SKYLINE.roofs, its place in the order they light. */
var PANES_ON = [4, 2, 6, 0, 3, 7, 1, 5];
/* The report writes itself (Last 1) and the day ends (Last 2), two moments on the clock (see _repStep). Their marks
   follow the 3D report scene's phone, P being the scroll at which its top edge comes into the screen: Last 1 at the
   later of m1 px into the last scene's stretch and P less p1, Last 2 at the later of Last 1 plus m2 and P less p2;
   `give` px of give back up. Last 1: the small copy of the 3D report scene (REPORT_3D) comes to its place first, in
   `arrive` s, rising `rise` px as it fades in, its glass dark; the first page leaves `first` s after the start and
   each `gap` s after the one before, on a flight of `fly` s along a curve that overshoots by `over` (7%); the vent's
   page is face up for its first `hover` s; a page reaches the phone's screen (98% of its way, at `p98` of the flight)
   and the screen's report is uncovered from the top by a sixth in `inS` s. Once the last page is in, the phone settles
   `settle` px and back in `settleS` s, one shine crosses its glass in `shine` s, and its three cards spring out of the
   screen `card0` s on, `cardGap` s apart, each in `cardS` s. Short form: what has not left leaves `sgap` s apart on
   flights of `sfly` s, what is in the air goes in within `srest` s, and the scene is simply finished; scrolled back
   above, the pages go home in `back` s and the small scene is gone in `away` s. Last 2 takes `l2` s. */
var REP = { m1: 700, p1: 460, m2: 200, p2: 220, give: 24, first: 0.3, gap: 0.22, fly: 0.9, over: 0.07, peak: 0.82, hover: 0.33, p98: 0.674,
  arrive: 0.3, rise: 12, inS: 0.3, settle: 2, settleS: 0.3, shine: 0.6, card0: 0.12, cardGap: 0.12, cardS: 0.5, away: 0.25,
  sgap: 0.2, sfly: 0.38, srest: 0.3, back: 0.5, l2: 2.4,
  walk0: 0.52, fade: 0.25, getIn: 0.3, rock: 0.35, rockS: 0.5, rockPx: 2, lit: 0.55, litS: 0.2, go: 0.8, goS: 1.6 };
/* Last 1 also brings the inspector out: as the front door's page leaves and its light comes on (`walk0` s in) he steps
   out of the lit doorway and walks home to the truck's door at his own pace (WAYS.home, MAN.walkPlan), and Last 1
   lasts as long as his walk; hurried, he fades where he is over `fade` s and is next seen in the cab. Last 2 (`l2`
   s): he gets in (`getIn` s), the door shuts and the truck rocks `rockPx` px on its springs over `rockS` s from
   `rock`; its lights come on from `lit` over `litS` s; it pulls away to the left from `go` over `goS` s, slowly at
   first, and is gone. The ladder is put away from film time LADDER_AWAY on (the evening). */
var LADDER_AWAY = 4.46;
/* The headlights' beams on the road: [rows above the ground line, how flat it lies, strength, length, half width] in
   the truck's units. */
var TRUCK_BEAMS = [[-1, 0.2, 0.5, 230, 42], [-5, 0.16, 0.32, 200, 36]];
/* The pictures the pages' faces are cut from (_repPics), each with the page's own jpg where webp is refused; how many
   of the page's frames rest() waits for them at most (about 5 s: a busy machine can take more than 3 s to bring local
   pictures in, and a refused picture ends the wait at once). */
var REPORT_PICS = { web: ['/assets/report-web.webp', '/assets/report-web.jpg'], leak: ['/assets/report-leak.webp', '/assets/report-leak.jpg'], sig: ['/assets/report-signature.png'] };
var PICS_WAIT = 300;
/* The page's own 3D report scene, as the film shows it in small at the end of the day: photographs of the real one at
   rest, made by tools/shot-pictures.js (run by hand; it prints this table), because a 2D canvas cannot tilt a picture
   in perspective the way the page tilts the phone. The phone whole and its three cards, each a picture with its own
   shadow on a clear ground, and where each stands, [x, y, width, height] in the page's px at 393 wide, measured from
   the middle of the stage's top edge; `screen`, the outline of the phone's screen where the perspective puts it. The
   film draws the four as one group, scaled together (_rep3d), in the order the page paints them. `lay`, each card's
   middle from the stage's middle where the page lays it out at 393 wide, and `mag`, how far its picture moves for a
   px it moves there: at another width the page lays the cards out a little apart, and the film moves them as much.
   `rect`, each element's own box (its top left) as the page lays it out at 393 wide, for the checks.
   (For the tools, film._rep3dOff leaves the group out of the picture.) */
var REPORT_3D = {"at":393,"screen":[[-79.95,45.95],[-77.15,34.77],[-70.56,25.16],[-61.16,18.52],[-50.31,15.87],[76.79,10.68],[88.18,12.51],[97.66,18.67],[103.78,28.24],[105.58,39.8],[87.01,442.78],[84.02,455.12],[76.72,465.23],[66.24,471.55],[54.22,473.12],[-77.29,462.82],[-88.2,459.55],[-97.08,452.05],[-102.64,441.48],[-104.06,429.42]],"lay":{"clip":105.5,"sign":-91.5,"pdf":-84.5},"mag":{"clip":1.084,"sign":1.0719,"pdf":1.1101},"rect":{"phone":[-112.919,2.329],"clip":[36.546,265.447],"sign":[-181.297,388.968],"pdf":[-183.204,93.657]},"phone":[-152,3,304.333,572.667],"clip":[0,264.333,227.667,263],"sign":[-216.725,389,237.667,203.667],"pdf":[-190.668,93,193.333,67.333]};
var REPORT_3D_PICS = { phone: ['/assets/report-3d-phone.webp'], clip: ['/assets/report-3d-clip.webp'], sign: ['/assets/report-3d-sign.webp'], pdf: ['/assets/report-3d-pdf.webp'] };
var REPORT_3D_CARDS = ['clip', 'sign', 'pdf'];
/* Where the small scene stands (_rep3dAt): in the room between the card of words above and the top of the front door
   he comes out of, `gap` px clear of each, as large as that room allows, no wider than the screen less `side` px a side
   and never larger than `most` of the real one; the group's height (without the shadows' faintest tails), width and
   middle in the table's px. */
var REP3D_AT = { gap: 10, side: 8, most: 0.62 }, REPORT_3D_TALL = 582, REPORT_3D_WIDE = 445, REPORT_3D_MID = 294;
/* How it leaves before the real scene comes in (_rep3dLeave): from `from` px of scroll before the real phone's top
   enters the screen to `to` px before it, sinking `sink` of its height. */
var REP3D_GO = { from: 150, to: 30, sink: 0.3 };
/* The cards' drift as the page's stylesheet has it (shot-drift): each rises DRIFT px and comes back over its period
   (s), easing in and out each way; here each starts from its rest, so a held clock shows them where the stills do. */
var DRIFT = 7, DRIFT_S = { clip: 6.6, sign: 7.8, pdf: 5.8 };
var SUN_SET = [4.5, 4.7, 4.8];
/* The ground the street's shadows lie on (see _gp): the lawn is LAWN of the house's units deep, from the foot of the
   house's wall to the back of the sidewalk; beyond it the street's layer has ROW of its rows to a unit of depth.
   No shadow reaches further than SHADOW_CAP times the height of what casts it, and the sun's way across the ground
   has SUN_FWD of forward to the key's sideways shDir (see _sunGeo): the sun stands behind the house, so a true
   shadow would cover the lawn; this keeps it a long, slanting shape that reads as the hour. */
var LAWN = 240, ROW = 0.48, SHADOW_CAP = 3.5, SUN_FWD = 0.45;
/* The backyard trees stand TREE_V units behind the front of the house as casters (their shadows reach the lawn only
   while the sun is low); the eaves stand out EAVE_OV units, so the band of shade under them deepens as the sun
   climbs, to at most EAVE_MAX. */
var TREE_V = 90, EAVE_OV = 20, EAVE_MAX = 34;
/* The light on the edges that face the sun: RIM_W px wide on the screen, at most RIM_A strong (wider or stronger, it
   reads as an outline, not as light). */
var RIM_W = 1.2, RIM_A = 0.6;
/* the man on the roof from his cap to the roof, in his units: how tall he stands on the screen is this times his scale */
var MAN_TALL = 58;
/* the sun on his cloth (see MAN's sunBand): how deep into a part it reaches, in his units, and how much of the sun his
   colour gives back at the edge when the street's rims are at their strongest */
var BAND_W = 1.8, BAND_A = 0.8;
/* The road runs on toward the visitor, past the truck, on the flat ground its near wheels stand on (row G.yG on every
   layer in front of the street's): its dashed centre line at depth LINE_K (DASH: a dash's length and the step from one
   to the next, in that layer's units), the near kerb at ROAD_K (KERB deep), and beyond it a verge of grass. Nearer
   layers slide further for the same move of the camera, so the line and the kerb pass faster than the truck. The verge
   is only ever seen below the composed picture, where the canvas is taller (a phone with its bars tucked away). */
var ROAD_K = 1.75, LINE_K = 1.44, KERB = 0.03, DASH = [30, 52];
/* The near plane, at depth NEAR_K, between the visitor and the truck: a mailbox on its post in the bottom left corner
   of the first screen (MAILBOX: its middle at that much of the width, its foot that many px above the composed
   picture's bottom, in the first screen's pose), and one post on the visitor's side of the street that crosses the
   screen while the camera travels along the truck (POST: its top that much of the way down from the truck's beltline
   to the picture's bottom, and its foot that many px below the truck's wheels, both in the middle of the travel, where
   it stands in the middle of the screen; so it stays under the beltline, where the bead rides and the tablet hangs).
   Each is drawn once per light key at a third of its size on the screen into a small kept bitmap and scaled up, so it
   reads soft, as something close does while the eye is on the truck. Their shadows lie on a ground of their own (see
   _gp): beyond NEAR_V of the ground's depth, the near layer, NEAR_ROW of its rows to a unit. */
/* The sound button's foot on a wide screen, px from the window's top (index.html: 102 px down, 44 px tall). */
var SND_WIDE_BOTTOM = 146;
/* The film's cards on a wide screen: never under the header (their top at least CARD_TOP_WIDE px down), never in the
   words' column (their left edge at least CARD_LEFT_WIDE px right of the free part's left edge), and at the size of
   the words beside them: clamp(1, min(free part's width / 560, window's height / 720), 1.5) of a phone's (see
   _cardWide), no larger than the room the scene leaves them. The office's stack, at a scale of 1, is DESK_WIDE_ROOM
   px tall with its 26 px over the tablet; its right edge reaches DESK_WIDE_OVER of the calendar's width right of the
   tablet. The attic's captions: clamp(1, free part's width / 520, 1.3), their stack's foot ATTIC_CAP_GAP px over his
   cap, their right edge ATTIC_CAP_OVER of the widest caption right of his head. */
var CARD_TOP_WIDE = 104, CARD_LEFT_WIDE = 8, DESK_WIDE_ROOM = 336, DESK_WIDE_OVER = 0.75, ATTIC_CAP_GAP = 36, ATTIC_CAP_OVER = 0.55;
var NEAR_K = 1.9, NEAR_V = 100000, NEAR_ROW = 0.6, MAILBOX = [0.08, 40], POST = [0.45, 28];
/* The far plane, at depth SKY_K, behind the backyard trees: a hazed skyline of far roofs and trees (SKYLINE: roofs as
   [left, right, eave, ridge], trees as [x, top of the crown, radius], in its own units, standing on a band whose top
   is SKY_BAND). Kept low where the evening's sun stands above the trees (its units 250 to 480), so the sun is seen
   whole. Close to the truck (the camera SKY_SOFT times as close as the first screen's, or more) it is laid on from a
   small kept bitmap per light key, scaled up, so it reads soft behind the sharp truck. */
var SKY_K = 0.62, SKY_BAND = -150, SKY_SOFT = [1.35, 1.75], SKY_X = [-780, 840];
var SKYLINE = {
  roofs: [[-700, -610, -168, -212], [-560, -470, -172, -228], [-335, -255, -165, -205], [-135, -45, -175, -232], [55, 150, -168, -214], [300, 380, -152, -180], [520, 610, -170, -220], [665, 750, -162, -204]],
  trees: [[-640, -196, 30], [-515, -206, 34], [-410, -200, 38], [-300, -210, 30], [-200, -204, 36], [-95, -214, 30], [10, -204, 34], [110, -210, 30], [205, -200, 34], [290, -172, 24], [425, -174, 26], [560, -210, 32], [705, -200, 34]]
};
/* The clouds' own depths (one each, in the sky's order): they drift a little against the skyline as the camera moves,
   in x and in y, measured from the first screen's pose, so the first screen's sky is as it was. */
var CLOUD_K = [0.03, 0.05, 0.022, 0.062, 0.04];
/* the mailbox's bounds in its units, from its foot: its tuft of grass, its box and its flag; and the share of the
   picture's width, from its left edge, it keeps to wherever it is seen */
var MAIL_BOX = [-17, -52, 17, 6], MAIL_LEFT = 0.16;
/* One glass card at a time, on a phone (see .scene > .card in index.html). Each of the page's cards comes in over
   `in` and steps back over `out`, in px of its scene's way up the screen: 0 where the scene's top comes up at the
   bottom of the screen, `end` where its bottom does. A fraction is of the screen's height (from 0 for `in`, from
   `end` for `out`); a function is worked out from the screen (`g`: h the screen's height, end, off where the card
   sits in its scene before it sticks, ch its height, stick where it sticks, vent where the camera's vent is). One
   table feeds both the page's view timelines and the script's own fade where there are none, so both show the same.
   - The Spex scene's card stays out of sight until its bottom edge is above the vent the camera dives into, and
     comes in over the rest of its way up to where it docks, so the dive is seen whole; the evening's card, the same,
     so the way out through the vent is seen whole too.
   - The office's card has stepped back before the dive's cruise begins.
   - The other values are first values, for a thumb on a real phone to settle. */
const CARD_ABOVE_VENT = (g) => { const dock = g.h + g.off - g.stick; return [Math.min(dock - 60, g.h + g.off + g.ch - g.vent), dock]; };
var CARD_AT = {
  1: { in: [0.03, 0.46], out: [0.02, 0.22] },
  2: { in: [0.03, 0.46], out: function (g) { return [g.end + 30, g.end + 230]; } },
  3: { in: CARD_ABOVE_VENT, out: [0.02, 0.22] },
  4: { in: CARD_ABOVE_VENT, out: [0.02, 0.22] }
};
/* The same on a wide screen, where the words stand in one column over the film: the first scene's card waits until
   the first screen's words have left the screen (`clear`, in px of the scene's way up the screen), so the column
   never shows two blocks of words at once; the others come and go as on a phone. */
/* On a wide screen a card's way in, px at most (see _cardRanges). */
var CARD_WIDE_IN = 200;
/* On a wide screen the first screen's words fade out over the 160 px of scroll before HERO_WIDE_GONE (or before they
   leave the screen, if that is sooner): on a tall window they would still stand when Mia's call begins, and the call's
   card could come only after its moments. Mia's card comes in 24 px after, over 80 px, so it is up at the call's first
   rest at every wide size (see _heroFade). The evening's card waits for the way out of the vent only as far as
   CARD_EVE_WIDE px of its scene: on a wide screen it stands beside the film, not over the vent, and on a very tall
   window it would come only after the evening's rest. */
var HERO_WIDE_GONE = 420, HERO_WIDE_FADE = 160, CARD_EVE_WIDE = 700;
var CARD_AT_WIDE = {
  1: { in: function (g) { return [g.clear + 24, g.clear + 104]; }, out: CARD_AT[1].out },
  2: CARD_AT[2], 3: CARD_AT[3],
  4: { in: function (g) { const v = CARD_ABOVE_VENT(g), d = Math.max(0, v[0] - CARD_EVE_WIDE); return [v[0] - d, v[1] - d]; }, out: CARD_AT[4].out }
};
/* Read once: where the page's view timelines run the cards, the script never touches them; elsewhere it does it. */
var CARD_CSS = false;
try { CARD_CSS = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()')); } catch (e) { /* an old browser: the script fades the cards */ }

/* Is (x, y) inside the polygon pts? */
function inPoly(pts, x, y) {
let inside = false;
for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
const a = pts[i], b = pts[j];
if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
}
return inside;
}

/* ------------------------------------------------------------------
   The inspector. One man in both scenes: on the roof, in profile, and in the attic, from behind. Every part has a lit
   side and a shadow side that follow the scene's light, so he has volume rather than being a flat cut-out. He is
   counted in heads, his joints are numbers and his limbs keep their length: the arms are solved from where the hand
   is. Each function draws in its scene's own units with y down, and is handed what it needs (o) by the scene:
   - roof(ctx, o): on the roof, the origin where he kneels;
   - atticBack(ctx, o): in the attic, before the dark is laid on (his body);
   - atticMid(ctx, o): after the dark and the light, before the phone (his lit sides, his rim, the palm behind it);
   - atticFront(ctx, o): after the phone (the finger tips and the thumb over it).
   ------------------------------------------------------------------ */
var MAN = (function () {
const TAU = 6.2832, PI = Math.PI;
const NAVY_LIT = [72, 92, 124], STRIPE = [238, 238, 226], BELT = [62, 50, 42], POUCH = [92, 78, 58], PHONE = [28, 30, 36];

/* ---- ONE RIG: the man's build, the same in both scenes. Lengths are in heads (the attic's head with its cap, 67 of
   its units), so each scene only says how many of its units a head is (HEAD: on the roof, what gives his arms the
   length they had); the poses below are joints as numbers
   in those units, and the arms are solved from the hand with bones that keep their length. He breathes (BREATH s
   a breath) and does nothing else by himself: a look, a nod, a step or a climb is for a scene to hand in as o.move
   (see roofPose and atticPose), so that each act is written once, on the joints, and drawn by the same body. ---- */
const RIG = { arm: [88 / 67, 72 / 67], breath: { roof: 4.6, attic: 4.8 } };
const HEAD = { roof: 17.3 / RIG.arm[0], attic: 67 };
const bones = (scene) => [RIG.arm[0] * HEAD[scene], RIG.arm[1] * HEAD[scene]];

/* ---- shared drawing helpers ---- */

/* a tapered capsule from a (radius ra) to b (radius rb): starts a path, or adds to the current one (cont) */
function capsule(ctx, ax, ay, bx, by, ra, rb, cont) {
const ang = Math.atan2(by - ay, bx - ax);
if (!cont) ctx.beginPath();
else ctx.moveTo(bx + rb * Math.cos(ang - PI / 2), by + rb * Math.sin(ang - PI / 2));
ctx.arc(bx, by, rb, ang - PI / 2, ang + PI / 2, false);
ctx.arc(ax, ay, ra, ang + PI / 2, ang + PI * 1.5, false);
ctx.closePath();
}

/* a smooth curve through points (Catmull-Rom): starts a path, or adds to the current one (cont) */
function smooth(ctx, p, closed, cont) {
const n = p.length;
if (!cont) ctx.beginPath();
ctx.moveTo(p[0][0], p[0][1]);
const N = closed ? n : n - 1;
for (let i = 0; i < N; i++) {
const p0 = p[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)], p1 = p[i];
const p2 = p[closed ? (i + 1) % n : i + 1], p3 = p[closed ? (i + 2) % n : Math.min(i + 2, n - 1)];
ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
}
if (closed) ctx.closePath();
}

/* a gradient across a limb from a to b, lit on the side that faces the light L, through three tones */
function across(ctx, ax, ay, bx, by, r, L, tones) {
const l = Math.hypot(bx - ax, by - ay) || 1;
let nx = -(by - ay) / l, ny = (bx - ax) / l;
if (nx * L[0] + ny * L[1] < 0) { nx = -nx; ny = -ny; }
const mx = (ax + bx) / 2, my = (ay + by) / 2;
const g = ctx.createLinearGradient(mx + nx * r, my + ny * r, mx - nx * r, my - ny * r);
g.addColorStop(0, tones[0]); g.addColorStop(0.42, tones[1]); g.addColorStop(1, tones[2]);
return g;
}

/* a gradient along a direction (x0, y0) -> (x1, y1) through tones */
function lin(ctx, x0, y0, x1, y1, tones) {
const g = ctx.createLinearGradient(x0, y0, x1, y1), n = tones.length - 1;
for (let i = 0; i <= n; i++) g.addColorStop(i / n, tones[i]);
return g;
}

/* a limb: tapered capsule filled with the across-gradient */
function limb(ctx, a, b, ra, rb, L, tones) {
ctx.fillStyle = across(ctx, a[0], a[1], b[0], b[1], Math.max(ra, rb), L, tones);
capsule(ctx, a[0], a[1], b[0], b[1], ra, rb); ctx.fill();
}

/* two-bone solve in 2D: the elbow for shoulder S, wrist W, bone lengths U, F, bent to the side `side` (+1/-1) */
function ik2(S, W, U, F, side) {
let dx = W[0] - S[0], dy = W[1] - S[1], d = Math.hypot(dx, dy) || 1e-6;
const dc = Math.min(Math.max(d, Math.abs(U - F) + 0.01), U + F - 0.01);
dx /= d; dy /= d;
const a = (U * U - F * F + dc * dc) / (2 * dc), h = Math.sqrt(Math.max(0, U * U - a * a));
return [S[0] + dx * a - dy * h * side, S[1] + dy * a + dx * h * side];
}

/* two-bone solve in 3D (z away from us): bones keep their length, the elbow leans toward the pole; returns x, y (and
   z when `deep` asks, for checking the bones' lengths) */
function ik3(S, W, U, F, pole, deep) {
let dx = W[0] - S[0], dy = W[1] - S[1], dz = W[2] - S[2];
const d0 = Math.hypot(dx, dy, dz) || 1e-6, d = Math.min(Math.max(d0, Math.abs(U - F) + 0.01), U + F - 0.01);
dx /= d0; dy /= d0; dz /= d0;
const a = (U * U - F * F + d * d) / (2 * d), h = Math.sqrt(Math.max(0, U * U - a * a));
const pd = pole[0] * dx + pole[1] * dy + pole[2] * dz;
let qx = pole[0] - pd * dx, qy = pole[1] - pd * dy, qz = pole[2] - pd * dz;
const ql = Math.hypot(qx, qy, qz) || 1; qx /= ql; qy /= ql; qz /= ql;
return deep ? [S[0] + dx * a + qx * h, S[1] + dy * a + qy * h, S[2] + dz * a + qz * h] : [S[0] + dx * a + qx * h, S[1] + dy * a + qy * h];
}

const ease = (v) => { v = Math.min(Math.max(v, 0), 1); return v * v * (3 - 2 * v); };

/* =========================================================================================================
   ON THE ROOF. House units, origin at his kneeling place, facing left, y down. Rest line y = -1.
   He sits back on his heels, leans toward the eave, the phone in his near hand, the far hand braced on the
   roof. Head (crown to chin) 12.6 units; the arm bones from the rig (17.3 and 14.16).
   ========================================================================================================= */
/* ON THE ROOF, kneeling, side view: his joints (house units, origin where he kneels, facing left, y down) at the
   time o.t, with what the scene hands in: o.call.ring (he looks toward his ringing phone and drops the hand with it
   toward his knee) and o.move, a scene's offsets for what he does: look (radians, + up), nod (radians), lean
   (units forward at the neck), dip (units down at the neck), hand ([x, y] units, where the phone hand goes), far
   ([x, y] units, where the far hand goes), at ([x, y] units, the whole of him). With no offsets he kneels as he
   always has, and only his breath moves him. */
function roofPose(o) {
const t = o.still ? 0 : o.t, m = o.move || {};
const br = Math.sin(t * TAU / RIG.breath.roof);         /* breath */
const ring = ease((o.call && o.call.ring) || 0);
const [U, F] = bones('roof');
const Pv = [12.5, -13.5];                                /* pelvis */
const Nb = [-4.6 - 2.6 * ring - (m.lean || 0), -36.2 - 0.35 * br + 1.4 * ring + (m.dip || 0)];   /* base of the neck; leans out over the edge to look */
const ux = Nb[0] - Pv[0], uy = Nb[1] - Pv[1], ul = Math.hypot(ux, uy);
const fx = uy / ul, fy = -ux / ul;                       /* toward his front (left, a little down) */
const Kn = [-6, -5.2], An = [15.5, -3.9], Hp = [11.5, -11.6];   /* knee, ankle, hip */
const S = [Pv[0] + ux * 0.83 - fx * 0.8, Pv[1] + uy * 0.83 - fy * 0.8], Sf = [S[0] + 1.6, S[1] - 0.5];   /* near and far shoulder */
const look = -0.36 - 0.5 * ring + (m.look || 0) + (m.nod || 0);
const Np = [Nb[0] - 2.1 - 0.9 * ring, Nb[1] - 2.7 + 0.6 * ring];   /* the neck's top */
const hc = [Np[0] + Math.cos(look) * -1.6 - Math.sin(look) * -5.2, Np[1] + Math.sin(look) * -1.6 + Math.cos(look) * -5.2];   /* skull centre */
const mh = m.hand || [0, 0];
const G = [-20.5 + 2.5 * ring + mh[0], -18.6 + 0.5 * Math.sin(1) + 4 * ring + mh[1]];   /* the fist round the phone */
const W = [G[0] + 2.3, G[1] + 0.9];                      /* wrist */
const E = ik2(S, W, U, F, -1);                           /* elbow */
const mf = m.far || [0, 0], Wf = [-12.8 + mf[0], -4.4 + mf[1]], Ef = ik2(Sf, Wf, U, F, -1);   /* the far arm, braced on the roof */
return { t, br, ring, Pv, Nb, ux, uy, fx, fy, Kn, An, Hp, S, Sf, look, Np, hc, G, W, E, Wf, Ef, at: m.at || [0, 0] };
}

/* the top of his cap, in his units, for pose p: where it is in his plain kneeling pose ([-8, -49]), carried with his
   skull as it moves and turns */
const CAP_REST = (() => { const p = roofPose({ t: 0 }); return [-8 - p.hc[0], -49 - p.hc[1], p.look]; })();
function capTop(p) {
const a = p.look - CAP_REST[2], c = Math.cos(a), s = Math.sin(a);
return [p.at[0] + p.hc[0] + c * CAP_REST[0] - s * CAP_REST[1], p.at[1] + p.hc[1] + s * CAP_REST[0] + c * CAP_REST[1]];
}

/* His work on the roof between acts (WORK.s seconds a round, the same round over and over): he leans in to the
   shingles in front of him, knocks on one twice with his free hand, sits back up, looks along the ridge and settles
   back to how he kneels. A few large, slow motions, one after another, so that at 30 px it reads as a man at work and
   never as a twitch. Keys: [seconds into the round, lean, dip, look, hand x, hand y, far x, far y] (see roofPose);
   between two keys each offset eases out of one and into the next. The round begins and ends on his plain kneeling
   pose, all offsets 0. */
const WORK = { s: 5, keys: [
[0, 0, 0, 0, 0, 0, 0, 0],
[0.3, 0, 0, 0, 0, 0, 0, 0],
[1.25, 5.6, 3.6, -0.3, -0.8, 3.4, 0, 0],
[1.55, 5.6, 3.6, -0.3, -0.8, 3.4, -1.6, -6.5],
[1.85, 5.7, 3.7, -0.31, -0.8, 3.4, 0, 0],
[2.15, 5.6, 3.6, -0.3, -0.8, 3.4, -1.6, -6.5],
[2.45, 5.7, 3.7, -0.31, -0.8, 3.4, 0, 0],
[2.6, 5.6, 3.6, -0.3, -0.8, 3.4, 0, 0],
[3.45, -1.6, -0.9, 0.08, 0.8, -0.6, 2.6, -0.2],
[3.85, -1.6, -0.9, 0.36, 0.8, -0.6, 2.6, -0.2],
[4.4, -1.6, -0.9, 0.36, 0.8, -0.6, 2.6, -0.2],
[5, 0, 0, 0, 0, 0, 0, 0]] };
/* his work's offsets (o.move) at s seconds into a round, times k (0 to 1: how much of it shows); k rides along, so
   what the page reports of his work is what was drawn of it, not a number beside the drawing */
function roofWork(s, k) {
const K = WORK.keys;
s = ((s % WORK.s) + WORK.s) % WORK.s;
let i = 1;
while (i < K.length - 1 && K[i][0] <= s) i++;
const a = K[i - 1], b = K[i], e = ease((s - a[0]) / (b[0] - a[0])), v = (j) => k * (a[j] + (b[j] - a[j]) * e);
return { lean: v(1), dip: v(2), look: v(3), hand: [v(4), v(5)], far: [v(6), v(7)], k: k };
}

/* his torso's profile along his back-to-neck line: [share of the way from pelvis to neck, half-width to the front,
   half-width to the back] in units */
const TORSO = [[0, 6.0, 7.6], [0.18, 4.6, 6.0], [0.4, 4.9, 5.5], [0.62, 6.2, 5.7], [0.82, 5.8, 5.6], [0.95, 3.8, 4.4], [1.04, 2.4, 2.9]];

/* The sun on his cloth (o.band: `w` how deep it reaches into a part, in his units; `a` how strong; `sun` the sun's
   colour; `rgb` a colour of his as three numbers; or nothing): light added on just inside the edge pts of the part
   whose colour is `base`, on the part itself and drawn with it, so the parts in front of it cover it as they cover
   the part. pts runs along the part's outline; m is a point inside the part, so each point's outward side is known.
   The light is the part's own colour times the sun's (cloth gives back its own colour), so navy turns a lighter
   navy and orange a lighter orange, never white; it is strongest at the edge and fades inward (three thinner
   layers), it reaches as deep as w where the edge faces the light L squarely, and thins to nothing where the edge
   turns from it and toward both of its ends: it reads as light on the cloth's turn, never as a line laid on him,
   and nothing of it switches on or off as the light turns. Flat colours added on (lighter), no gradient. */
function sunBand(ctx, o, pts, m, L, base) {
const b = o.band, n = pts.length;
if (!b || n < 2) return;
const len = [0];
for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
const all = len[n - 1] || 1, dn = [];
let any = false;
for (let i = 0; i < n; i++) {
const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], p = pts[i];
let nx = a[1] - c[1], ny = c[0] - a[0];
const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
if (nx * (p[0] - m[0]) + ny * (p[1] - m[1]) < 0) { nx = -nx; ny = -ny; }
const s = len[i] / all, d = b.w * ease((nx * L[0] + ny * L[1]) / 0.75) * ease(Math.min(s, 1 - s) / 0.3);
if (d > 0.03) any = true;
dn.push([nx * d, ny * d]);
}
if (!any) return;
const cl = b.rgb(base);
ctx.globalCompositeOperation = 'lighter';
ctx.fillStyle = 'rgb(' + [0, 1, 2].map((i) => Math.round(cl[i] * b.sun[i] / 255 * b.a / 3)).join(',') + ')';
for (const k of [1, 2 / 3, 1 / 3]) {
ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
for (let i = 1; i < n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
for (let i = n - 1; i >= 0; i--) ctx.lineTo(pts[i][0] - dn[i][0] * k, pts[i][1] - dn[i][1] * k);
ctx.closePath(); ctx.fill();
}
ctx.globalCompositeOperation = 'source-over';
}

/* points along a limb's side (see capsule), the side whose outward normal leans toward `up`, from s0 to s1 of its
   length, in `k` steps */
function limbSide(a, b, ra, rb, up, s0, s1, k) {
const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
let nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
if (nx * up[0] + ny * up[1] < 0) { nx = -nx; ny = -ny; }
const out = [];
for (let i = 0; i <= k; i++) { const s = s0 + (s1 - s0) * i / k, r = ra + (rb - ra) * s; out.push([a[0] + (b[0] - a[0]) * s + nx * r, a[1] + (b[1] - a[1]) * s + ny * r]); }
return out;
}

/* points along the smooth closed curve through p (as `smooth` draws it), from point i0 to point i1, k per stretch */
function smoothPts(p, i0, i1, k) {
const n = p.length, out = [p[i0 % n]];
for (let i = i0; i < i1; i++) {
const p0 = p[(i - 1 + n) % n], p1 = p[i % n], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
for (let j = 1; j <= k; j++) {
const t = j / k, u = 1 - t;
out.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]);
}
}
return out;
}

/* Where his shadow falls on the street's ground (film._casters): points [x, v, h] of the house's units for the
   outline of him in pose p, his origin at (x0, h0) of the house (h up), his body some 6 units deep. */
function roofOutline(p, x0, h0) {
const at = p.at, out = [], pt = (q, r) => { for (const v of [-4, -10]) for (let i = 0; i < (r ? 8 : 1); i++) { const a = i * Math.PI / 4; out.push([x0 + at[0] + q[0] + r * Math.cos(a), v, h0 - at[1] - q[1] - r * Math.sin(a)]); } };
pt(p.hc, 7); pt(p.Nb, 4); pt(p.S, 3); pt(p.E, 2.5); pt(p.G, 3); pt(p.Pv, 6); pt(p.Hp, 6); pt(p.Kn, 4); pt([p.An[0] + 9, p.An[1] - 2], 2.5); pt(p.Wf, 2);
return out;
}

/* his torso from the side, for a pose p of his side (roofPose, upPose): the navy shirt, the belt and the pouch on his
   hip, the vest with its stripes and the sun on it */
function sideTrunk(ctx, o, p, L) {
const c = o.c, P = o.P, { Pv, ux, uy, fx, fy } = p;
const at = (s, q) => [Pv[0] + ux * s + fx * q, Pv[1] + uy * s + fy * q];
/* --- torso: navy shirt under the vest --- */
const prof = TORSO;
const outline = (grow, s0, s1) => {
const fr = [], bk = [];
for (const p of prof) { if (p[0] < s0 - 1e-6 || p[0] > s1 + 1e-6) continue; fr.push(at(p[0], p[1] + grow)); bk.push(at(p[0], -p[2] - grow)); }
return fr.concat(bk.reverse());
};
const torsoTones = (base, add) => {
const s = (fx * L[0] + fy * L[1]) >= 0 ? 1 : -1, m = at(0.5, 0);
return lin(ctx, m[0] + fx * 7 * s, m[1] + fy * 7 * s, m[0] - fx * 7 * s, m[1] - fy * 7 * s,
[c(base, add), c(base, add + 0.16), c(base, add + 0.5)]);
};
ctx.fillStyle = torsoTones(P.cap, 0.12);
smooth(ctx, [at(-0.1, 2)].concat(outline(0, 0, 1.04), [at(-0.08, -5.5)]), true); ctx.fill();
/* belt and the pouch on his hip */
ctx.fillStyle = c(BELT, 0.2); o.poly(ctx, [at(0.02, 6.2), at(0.1, 5.1), at(0.1, -6.7), at(0.02, -7.6)]); ctx.fill();
ctx.save(); const pc = at(0.03, -3.8); ctx.translate(pc[0], pc[1]); ctx.rotate(Math.atan2(uy, ux) + PI / 2);
ctx.fillStyle = lin(ctx, -2.6, 0, 2.6, 0, [c(POUCH, 0.1), c(POUCH, 0.5)]); o.rr(ctx, -1.9, -1.6, 3.8, 4.2, 0.9); ctx.fill();
ctx.fillStyle = c(POUCH, 0.45); ctx.fillRect(-1.9, -1.6, 3.8, 1.0); ctx.restore();

/* the vest, a little proud of the shirt, from the belt to the shoulders */
const vestPath = () => smooth(ctx, outline(0.45, 0.08, 0.95).concat([]), true);
ctx.fillStyle = torsoTones(P.vest, 0);
vestPath(); ctx.fill();
ctx.save(); vestPath(); ctx.clip();
/* stripes: one around him at the waist, one down his chest and one down his back; lit on the light's side */
ctx.fillStyle = torsoTones(STRIPE, 0.02);
o.poly(ctx, [at(0.29, 9), at(0.37, 9), at(0.37, -9), at(0.29, -9)]); ctx.fill();
o.poly(ctx, [at(0.37, 4.0), at(0.97, 3.6), at(0.97, 1.9), at(0.37, 2.6)]); ctx.fill();
o.poly(ctx, [at(0.37, -3.6), at(0.97, -3.3), at(0.97, -1.7), at(0.37, -2.2)]); ctx.fill();
/* the hem's shadow and a seam under the stripes */
ctx.fillStyle = o.sd(0.22); o.poly(ctx, [at(0.08, 9), at(0.12, 9), at(0.12, -9), at(0.08, -9)]); ctx.fill();
ctx.restore();
ctx.strokeStyle = o.sd(0.3); ctx.lineWidth = 0.45; vestPath(); ctx.stroke();
/* the sun on the vest: over his shoulders and down his back, never down his chest (his arm is there) */
sunBand(ctx, o, smoothPts(outline(0.45, 0.08, 0.95), 3, 9, 6), at(0.5, 0), L, P.vest);
}

/* his neck, the shirt's collar and his head in profile, for a pose p of his side */
function sideHead(ctx, o, p, L) {
const c = o.c, P = o.P, { Pv, ux, uy, fx, fy, Nb, Np, look } = p;
const at = (s, q) => [Pv[0] + ux * s + fx * q, Pv[1] + uy * s + fy * q];
const tri = (base, add) => [c(base, add), c(base, add + 0.2), c(base, add + 0.52)];
/* --- neck and head --- */
/* neck: from inside the collar up under the jaw */
limb(ctx, [Nb[0] + 0.6, Nb[1] + 1.2], Np, 2.6, 2.5, L, tri(P.skin, 0.1));
sunBand(ctx, o, limbSide([Nb[0] + 0.6, Nb[1] + 1.2], Np, 2.6, 2.5, [-fx, -fy], 0.2, 1, 5), Nb, L, P.skin);   /* the nape */
/* collar of the shirt */
ctx.fillStyle = c(P.cap, 0.3);
capsule(ctx, at(1.0, 3)[0], at(1.0, 3)[1], at(1.0, -3.4)[0], at(1.0, -3.4)[1], 1.1, 1.1); ctx.fill();

ctx.save();
ctx.translate(Np[0], Np[1]); ctx.rotate(look); ctx.translate(-1.6, -5.2);
/* the head's own frame: skull centre at (0, 0), face to the left. Light in this frame: */
const cl = Math.cos(-look), sl = Math.sin(-look);
const Lh = [L[0] * cl - L[1] * sl, L[0] * sl + L[1] * cl];
headProfile(ctx, o, Lh);
ctx.restore();
}

function roof(ctx, o) {
const c = o.c, P = o.P, p = o.pose || roofPose(o), ring = p.ring;

/* the light: o.light, the way toward the sun in his units (see _roofO) */
const L = o.light;
const tri = (base, add) => [c(base, add), c(base, add + 0.2), c(base, add + 0.52)];

const { Pv, Nb, Kn, An, Hp, S, Sf, Np, hc, G, W, E, Wf, Ef } = p;
if (p.at[0] || p.at[1]) ctx.translate(p.at[0], p.at[1]);

/* --- his cast shadow: his own silhouette laid on the roof behind him, moved the way the ladder's shadow
falls, and a dark contact line where his shin and boot rest --- */
const shA = o.L.shA || 0.2, sdir = o.L.shDir || 0;
const sdx = o.cast != null ? o.cast : Math.max(-4, Math.min(4, 1.4 + 0.9 * sdir)), sdy = -0.8;
ctx.save();
ctx.translate(sdx, sdy);
ctx.fillStyle = o.sd(shA * 0.5);
ctx.beginPath();
capsule(ctx, Pv[0], Pv[1], Nb[0], Nb[1], 6.6, 5.4, true);
capsule(ctx, Kn[0], Kn[1], Hp[0], Hp[1], 4.6, 6.2, true);
capsule(ctx, Kn[0], Kn[1], An[0] + 8, An[1] + 1, 4.2, 3, true);
capsule(ctx, S[0], S[1], E[0], E[1], 3.1, 2.5, true);
capsule(ctx, E[0], E[1], G[0], G[1], 2.5, 2.4, true);
capsule(ctx, Sf[0], Sf[1], Ef[0], Ef[1], 2.9, 2.4, true);
capsule(ctx, Ef[0], Ef[1], Wf[0], Wf[1], 2.3, 2.0, true);
capsule(ctx, Np[0], Np[1], Nb[0], Nb[1], 2.6, 2.6, true);
ctx.moveTo(hc[0] + 7.4, hc[1]); ctx.arc(hc[0], hc[1], 7.4, 0, TAU);
ctx.fill();
ctx.restore();
ctx.fillStyle = o.sd(shA * 0.9);
ctx.beginPath(); ctx.ellipse(9 + 0.3 * sdx, -0.7, 19.5, 1.6, 0, 0, TAU); ctx.fill();

/* --- far arm, braced on the roof in front of his knees (behind everything, a tone darker) --- */
limb(ctx, Ef, Wf, 2.3, 1.9, L, tri(P.cap, 0.3));
limb(ctx, Sf, Ef, 2.9, 2.4, L, tri(P.cap, 0.3));
/* (the hand goes where his wrist goes: drawn for the wrist at [-12.8, -4.4], where it rests on the roof) */
ctx.save(); ctx.translate(Wf[0] + 12.8, Wf[1] + 4.4);
ctx.fillStyle = lin(ctx, -17, -4, -11, -1, [c(P.skin, 0.25), c(P.skin, 0.55)]);
smooth(ctx, [[-12, -5.2], [-11, -2.6], [-12.6, -1.2], [-17.6, -1.1], [-18.2, -1.9], [-15, -3.2]], true); ctx.fill();
ctx.restore();

/* --- far leg (offset back and up, darker) --- */
const off = (p) => [p[0] + 2.2, p[1] - 0.7];
limb(ctx, off(Kn), off(An), 4.1, 2.8, L, tri(P.jeans, 0.3));
drawBoot(ctx, o, 2.2, -0.7, 0.3, L);
limb(ctx, off(Kn), off(Hp), 4.4, 6.0, L, tri(P.jeans, 0.3));

/* --- near leg: shin, boot, thigh --- */
limb(ctx, Kn, An, 4.2, 2.9, L, tri(P.jeans, 0.04));
drawBoot(ctx, o, 0, 0, 0, L);
limb(ctx, Kn, Hp, 4.6, 6.2, L, tri(P.jeans, 0.02));
sunBand(ctx, o, limbSide(Kn, Hp, 4.6, 6.2, [0, -1], 0, 0.75, 6), [(Kn[0] + Hp[0]) / 2, (Kn[1] + Hp[1]) / 2], L, P.jeans);   /* the thigh's top */
/* the knee's crease and the seam where thigh sits on shin */
/* (only while his knee is down: o.pose may hand in a pose with it lifted, see MAN.kneelPose) */
if (!(p.lift > 0)) { ctx.strokeStyle = o.sd(0.35); ctx.lineWidth = 0.55; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(-3.5, -1.6); ctx.quadraticCurveTo(4, -2.4, 11, -2.6); ctx.stroke(); }

sideTrunk(ctx, o, p, L);
sideHead(ctx, o, p, L);

/* --- near arm, holding the phone toward the eave --- */
limb(ctx, E, W, 2.4, 2.0, L, tri(P.cap, 0.06));
sunBand(ctx, o, limbSide(E, W, 2.4, 2.0, [0, -1], 0.1, 1, 6), [(E[0] + W[0]) / 2, (E[1] + W[1]) / 2], L, P.cap);   /* the forearm's top */
limb(ctx, S, E, 3.1, 2.5, L, tri(P.cap, 0.06));
/* the fold of the sleeve at the elbow */
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 0.5;
ctx.beginPath(); ctx.arc(E[0], E[1], 1.6, Math.atan2(S[1] - E[1], S[0] - E[0]) + 0.4, Math.atan2(W[1] - E[1], W[0] - E[0]) - 0.4, true); ctx.stroke();
/* cuff */
const cdx = W[0] - E[0], cdy = W[1] - E[1], cdl = Math.hypot(cdx, cdy);
ctx.fillStyle = c(P.cap, 0.4); capsule(ctx, W[0] - cdx / cdl * 1.6, W[1] - cdy / cdl * 1.6, W[0], W[1], 2.2, 2.2); ctx.fill();
/* the phone, at its real size (8 x 3.9), screen tilted to him; then the fist round it */
ctx.save(); ctx.translate(G[0], G[1]); ctx.rotate(0.55);
ctx.fillStyle = c(PHONE, 0.1); o.rr(ctx, -1.95, -4, 3.9, 8, 0.9); ctx.fill();
ctx.fillStyle = 'rgba(205,226,250,' + (0.8 + 0.2 * ring).toFixed(2) + ')'; o.rr(ctx, -1.7, -3.6, 1.5, 7.2, 0.6); ctx.fill();
ctx.restore();
ctx.fillStyle = across(ctx, W[0], W[1], G[0], G[1], 2.4, L, tri(P.skin, 0));
smooth(ctx, [[W[0] + 0.4, W[1] - 1.6], [G[0] - 0.2, G[1] - 1.9], [G[0] - 2.0, G[1] - 0.4], [G[0] - 1.4, G[1] + 1.6], [G[0] + 1, G[1] + 2.2], [W[0] + 0.5, W[1] + 1.4]], true);
ctx.fill();
ctx.strokeStyle = c(P.skin, 0.45); ctx.lineWidth = 0.4;
ctx.beginPath(); ctx.moveTo(G[0] + 0.6, G[1] - 1.7); ctx.quadraticCurveTo(G[0] - 1.2, G[1] - 1.4, G[0] - 1.7, G[1] - 0.2); ctx.stroke();
}

/* his boot, flat behind him, sole up and back (he sits on his heels) */
function drawBoot(ctx, o, dx, dy, add, L) {
const c = o.c, P = o.P;
ctx.save(); ctx.translate(dx, dy);
ctx.fillStyle = lin(ctx, 0, -9 * Math.sign(-L[1] || 1), 0, 0, [c(P.tire, add + 0.0), c(P.tire, add + 0.35)]);
smooth(ctx, [[13, -7.2], [16.6, -8.5], [21, -6.3], [25.6, -3.4], [26.3, -1.6], [24.5, -0.9], [15, -0.9], [12.6, -3.5]], true); ctx.fill();
/* the sole and heel, a darker band on the upper back */
ctx.fillStyle = c([18, 18, 20], add);
smooth(ctx, [[15.8, -8.7], [17.2, -9.4], [21.6, -6.9], [26.3, -3.8], [26.8, -2.2], [25.6, -3.2], [21, -5.9], [16.6, -7.8]], true); ctx.fill();
/* a highlight on the toe cap */
ctx.strokeStyle = c([120, 122, 128], add + 0.1); ctx.lineWidth = 0.45; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(21.5, -1.5); ctx.quadraticCurveTo(24.5, -1.6, 25.6, -2.6); ctx.stroke();
ctx.restore();
}

/* his head in profile, facing left, skull centre (0, 0), radius 6.2. Lh: the light in the head's frame */
function headProfile(ctx, o, Lh) {
const c = o.c, P = o.P;
const lit = (base, add, r) => lin(ctx, Lh[0] * r, Lh[1] * r, -Lh[0] * r, -Lh[1] * r, [c(base, add), c(base, add + 0.16), c(base, add + 0.48)]);
/* ear-side hair and the head with the face's profile, one shape */
ctx.fillStyle = lit(P.skin, 0, 7);
smooth(ctx, [[-1.5, -6], [-5, -4.2], [-6.2, -2.1], [-6.6, -0.6], [-6.2, 0.4], [-7.9, 2.1], [-6.4, 2.8], [-6.7, 3.6],
[-6.2, 4.2], [-6.5, 4.8], [-5.9, 6.3], [-3.2, 7.2], [0.5, 6.0], [3.5, 4.8], [6.0, 1.5], [5.8, -3.0], [3, -5.8]], true);
ctx.fill();
/* hair at the back and over the ear's top, under the cap */
ctx.fillStyle = lit(P.hair, 0, 7);
smooth(ctx, [[0.6, -2.4], [4.2, -2.6], [6.4, -0.8], [6.0, 2.4], [4.2, 5.0], [2.6, 5.3], [2.4, 2.8], [1.6, 0.0]], true); ctx.fill();
/* the ear */
ctx.fillStyle = c(P.skin, 0.12); ctx.beginPath(); ctx.ellipse(1.5, 1.4, 1.35, 2.1, 0.15, 0, TAU); ctx.fill();
ctx.fillStyle = c(P.skin, 0.45); ctx.beginPath(); ctx.ellipse(1.7, 1.5, 0.55, 1.15, 0.15, 0, TAU); ctx.fill();
/* the shadow under the jaw, on the neck side */
ctx.fillStyle = o.sd(0.22);
smooth(ctx, [[-5.6, 6.4], [-2.6, 7.4], [0.8, 6.2], [0.6, 4.9], [-2.8, 6.0]], true); ctx.fill();
/* brow and eye */
ctx.fillStyle = c(P.hair, 0.2); ctx.beginPath(); ctx.ellipse(-4.3, -1.1, 1.3, 0.38, 0.12, 0, TAU); ctx.fill();
ctx.fillStyle = c([40, 30, 28], 0); ctx.beginPath(); ctx.arc(-4.6, 0.35, 0.5, 0, TAU); ctx.fill();
/* the cap: dome, band, brim pointing ahead, button */
ctx.fillStyle = lit(P.cap, 0, 8);
ctx.beginPath(); ctx.moveTo(6.6, -1.0);
ctx.bezierCurveTo(7.4, -6.6, 2.8, -8.7, -0.8, -8.5);
ctx.bezierCurveTo(-4.4, -8.2, -6.6, -5.6, -6.2, -2.4);
ctx.quadraticCurveTo(0, -3.4, 6.6, -1.0); ctx.closePath(); ctx.fill();
/* the sun on the cap's crown, under the brim and the seams drawn next */
if (o.band) {
const bz = (p0, p1, p2, p3, t) => { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]; };
const dome = [];
for (let i = 0; i <= 8; i++) dome.push(bz([6.6, -1.0], [7.4, -6.6], [2.8, -8.7], [-0.8, -8.5], i / 8));
for (let i = 1; i <= 8; i++) dome.push(bz([-0.8, -8.5], [-4.4, -8.2], [-6.6, -5.6], [-6.2, -2.4], i / 8));
sunBand(ctx, o, dome, [0, -3], Lh, P.cap);
}
/* the brim: lit top, dark underside, its shadow on the brow */
ctx.fillStyle = o.sd(0.28);
smooth(ctx, [[-6.3, -2.0], [-7.2, -0.6], [-5.0, -1.1], [-2.0, -2.2]], true); ctx.fill();
ctx.fillStyle = c(P.cap, 0.45);
smooth(ctx, [[-5.8, -3.2], [-11.6, -2.0], [-11.3, -1.1], [-6.0, -1.7]], true); ctx.fill();
ctx.fillStyle = c(P.cap, 0.0);
smooth(ctx, [[-5.8, -3.3], [-9.4, -3.0], [-11.7, -2.2], [-9, -2.4], [-6, -2.6]], true); ctx.fill();
ctx.fillStyle = c(P.cap, 0.25); ctx.beginPath(); ctx.ellipse(-0.6, -8.6, 1.0, 0.5, -0.05, 0, TAU); ctx.fill();
/* the panel seam and the band at the back */
ctx.strokeStyle = o.sd(0.35); ctx.lineWidth = 0.35;
ctx.beginPath(); ctx.moveTo(-0.7, -8.3); ctx.quadraticCurveTo(-3.6, -6.5, -4.6, -3.0); ctx.stroke();
ctx.beginPath(); ctx.moveTo(6.4, -1.3); ctx.quadraticCurveTo(3, -2.6, -1, -2.9); ctx.stroke();
}

/* =========================================================================================================
   IN THE ATTIC. Scene units, y down. His back to us; the work light is ahead of him, up and to the left,
   so every part is lit on its left and in shade toward us and to the right. The dark layer leaves only a
   seventh of a navy shirt, so atticMid paints the lit sides and the rim again after the dark, where they
   keep the brightness they are given. Head with cap 67 units; the arm bones 88 and 72.
   ========================================================================================================= */
const LIGHT = [-0.85, -0.5];                                     /* toward the light: up and to the left */
const HAIR_LIT = [112, 90, 72];

function atticPose(o) {
const t = o.still ? 0 : o.t, m = o.move || {};
/* his breath, moved on only by whole steps of o.q (in scene units: the smallest move worth drawing), so a picture
   of him can be kept until he has visibly moved; his weight (sw, -1 to 1) is the film's to shift, in o.move.sway (see
   _shotD); without it he stands as he does at the clock's start */
let br = Math.sin(t * TAU / RIG.breath.attic), sw = m.sway != null ? m.sway : Math.sin(0.7);
if (o.q) { br = Math.round(br * 1.3 / o.q) * o.q / 1.3; sw = Math.round(sw * 1.8 / o.q) * o.q / 1.8; }
const lift = 1.3 * br, hx = 272 + 1.8 * sw;
const SL = [210 + 1.5 * o.raise, 368 - lift - 4 * o.raise];
const SR = [334, 368 - lift];
const WL = o.wrist;
const d2 = Math.hypot(WL[0] - SL[0], WL[1] - SL[1]);
const d3 = 70 + 50 * o.raise;
const [U, F] = bones('attic');
const EL = ik3([SL[0], SL[1], 0], [WL[0], WL[1], Math.sqrt(Math.max(0, d3 * d3 - d2 * d2))], U, F, [-0.15, 1, 0.05]);
/* the hanging arm: a relaxed bend, the elbow back toward us and a little out */
const WR = [337 + 1.2 * sw, 514 - 0.6 * lift];
const ER = ik3([SR[0], SR[1], 0], [WR[0], WR[1], 30], U, F, [0.75, 0.1, -1]);
return { t, br, sw, lift, hx, SL, SR, WL, EL, WR, ER };
}

/* ---- the attic's shapes, shared by the body (before the dark) and its light (after it). Each one adds to
   the current path; `fresh` starts a new one. ---- */
function trunkPath(ctx, p, fresh) {
const SL = p.SL, SR = p.SR, hx = p.hx, lift = p.lift;
smooth(ctx, [[254, 336], [236, 345 - lift], [SL[0] + 6, SL[1] - 15], [SL[0] - 9, SL[1] - 11], [SL[0] - 15, SL[1] + 2],
[SL[0] - 9, SL[1] + 18], [219, 406], [221, 440], [hx - 50, 474], [hx + 50, 474], [323, 440], [325, 406],
[SR[0] + 9, SR[1] + 16], [SR[0] + 13.5, SR[1] + 1], [SR[0] + 7, SR[1] - 11.5], [SR[0] - 8, SR[1] - 15],
[308, 345 - lift], [290, 336]], true, !fresh);
}
function hairPath(ctx, fresh) {
smooth(ctx, [[241.2, 298], [241.6, 311], [245, 321], [252, 328], [262, 331], [272, 331.5], [282, 331], [292, 328],
[299, 321], [302.4, 311], [302.8, 298]], true, !fresh);
}
function domePath(ctx, fresh) {
if (fresh) ctx.beginPath();
ctx.moveTo(237.5, 303);
ctx.bezierCurveTo(235.5, 276, 251, 263.7, 272, 263.7);
ctx.bezierCurveTo(293, 263.7, 308.5, 276, 306.5, 303);
ctx.quadraticCurveTo(272, 318, 237.5, 303); ctx.closePath();
}
function brimPath(ctx, fresh) {
smooth(ctx, [[243, 296], [231, 299.3], [226.5, 304], [230, 307], [244, 304]], true, !fresh);
}
function earPath(ctx, s, fresh) {
if (fresh) ctx.beginPath();
const ex = 272 + s * 31.5;
ctx.moveTo(ex + 6.4, 314); ctx.ellipse(ex, 314, 6.4, 10.6, s * -0.22, 0, TAU);
}
/* a limb of varying width along A -> B: ws = [[share, width on the left, width on the right], ...] */
function taperPath(ctx, A, B, ws, fresh) {
const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nx = dy / l, ny = -dx / l;
const pts = [];
for (const w of ws) pts.push([A[0] + dx * w[0] + nx * w[1], A[1] + dy * w[0] + ny * w[1]]);
for (let i = ws.length - 1; i >= 0; i--) { const w = ws[i]; pts.push([A[0] + dx * w[0] - nx * w[2], A[1] + dy * w[0] - ny * w[2]]); }
smooth(ctx, pts, true, !fresh);
}
const FORE_R = [[-0.05, 7.5, 8.5], [0.02, 10, 11], [0.3, 11.6, 11.2], [0.72, 8.8, 8.6], [1, 7.6, 7.6]];
function upperR(ctx, p, fresh) { if (fresh) ctx.beginPath(); capsule(ctx, p.SR[0], p.SR[1], p.ER[0], p.ER[1], 14, 10.6, true); }
function foreR(ctx, p, fresh) { taperPath(ctx, p.ER, p.WR, FORE_R, fresh); }
function upperL(ctx, p, fresh) { if (fresh) ctx.beginPath(); capsule(ctx, p.SL[0], p.SL[1], p.EL[0], p.EL[1], 15, 12.5, true); }
function foreL(ctx, p, fresh) { if (fresh) ctx.beginPath(); capsule(ctx, p.EL[0], p.EL[1], p.WL[0], p.WL[1], 12, 9, true); }

function atticBack(ctx, o) {
const c = o.c, P = o.P, p = atticPose(o);
const L = LIGHT;
/* the navy's lit side is lifted toward a lighter blue, so the sleeves show their roundness */
const tri = (base, a) => [c(base === P.cap ? NAVY_LIT : base, (a + 0.1)), c(base, (a + 0.28)), c(base, (a + 0.58))];
const hz = (base, a, x0, x1) => lin(ctx, x0, 0, x1, 0, tri(base, a));
const hx = p.hx, lift = p.lift;

/* --- jeans: hips shift with his weight, feet stay planted --- */
ctx.fillStyle = hz(P.jeans, 0.02, hx - 55, hx + 55);
ctx.beginPath();
ctx.moveTo(hx - 52.8, 466); ctx.lineTo(hx + 52.8, 466);
ctx.bezierCurveTo(hx + 57.2, 500, 272 + 56.1, 560, 272 + 50.6, 640);
ctx.lineTo(272 + 50.6, o.floor); ctx.lineTo(272 + 7.7, o.floor); ctx.lineTo(272 + 5.5, 640);
ctx.quadraticCurveTo(hx + 3.3, 560, hx, 534);
ctx.quadraticCurveTo(hx - 3.3, 560, 272 - 5.5, 640);
ctx.lineTo(272 - 7.7, o.floor); ctx.lineTo(272 - 50.6, o.floor); ctx.lineTo(272 - 50.6, 640);
ctx.bezierCurveTo(272 - 56.1, 560, hx - 57.2, 500, hx - 52.8, 466);
ctx.closePath(); ctx.fill();
/* seat seam, yoke and back pockets, stitched */
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1.1;
ctx.beginPath(); ctx.moveTo(hx, 470); ctx.lineTo(hx, 534); ctx.stroke();
ctx.beginPath(); ctx.moveTo(hx - 52, 490); ctx.quadraticCurveTo(hx - 20, 486, hx, 498); ctx.quadraticCurveTo(hx + 20, 486, hx + 52, 490); ctx.stroke();
for (const s of [-1, 1]) {
const px = hx + s * 27;
ctx.fillStyle = c(P.jeans, (s < 0 ? 0.22 : 0.5));
smooth(ctx, [[px - 14, 500], [px + 14, 500], [px + 13, 524], [px, 531], [px - 13, 524]], true); ctx.fill();
ctx.strokeStyle = c([196, 150, 90], 0.35); ctx.lineWidth = 0.8; ctx.setLineDash([2.2, 2]);
smooth(ctx, [[px - 12, 502], [px + 12, 502], [px + 11, 522], [px, 528], [px - 11, 522]], true); ctx.stroke();
ctx.setLineDash([]);
}

/* --- the left arm (holds the phone): its upper arm runs forward, away from us, so it goes in BEHIND the
shoulder; the forearm stands up to the wrist --- */
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
const SL = p.SL, EL = p.EL, WL = p.WL;
limb(ctx, EL, WL, 12, 9, L, tri(P.cap, 0.05));
limb(ctx, SL, EL, 15, 12.5, L, tri(P.cap, 0.05));
ctx.strokeStyle = o.sd(0.45); ctx.lineWidth = 1.6;
ctx.beginPath(); ctx.arc(EL[0], EL[1], 6, Math.atan2(SL[1] - EL[1], SL[0] - EL[0]) + 0.3, Math.atan2(WL[1] - EL[1], WL[0] - EL[0]) - 0.3, true); ctx.stroke();
cuff(ctx, o, EL, WL, c(P.cap, 0.45));

/* --- the trunk in its navy shirt, shoulders round over the joints --- */
const SR = p.SR;
ctx.fillStyle = hz(P.cap, 0.05, 200, 345);
trunkPath(ctx, p, true); ctx.fill();

vestBack(ctx, o, hx, lift);

/* --- the right arm hangs: upper arm, a real elbow, forearm, cuff, hand --- */
const ER = p.ER, WR = p.WR;
const tR = tri(P.cap, 0.08);
ctx.fillStyle = across(ctx, ER[0], ER[1], WR[0], WR[1], 11.6, L, tR); foreR(ctx, p, true); ctx.fill();
ctx.fillStyle = across(ctx, SR[0], SR[1], ER[0], ER[1], 14, L, tR); upperR(ctx, p, true); ctx.fill();
/* the point of the elbow on the outside, the sleeve bunched in the crook */
const ax = WR[0] - SR[0], ay = WR[1] - SR[1], al = Math.hypot(ax, ay), ox = ay / al, oy = -ax / al; /* (ox, oy): his left */
ctx.fillStyle = across(ctx, ER[0], ER[1], WR[0], WR[1], 11.6, L, tR);
ctx.beginPath(); ctx.ellipse(ER[0] - ox * 8.4, ER[1] - oy * 8.4 + 1.5, 3.2, 5.4, -0.15, 0, TAU); ctx.fill();
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1.3;
ctx.beginPath();
ctx.moveTo(ER[0] + ox * 10, ER[1] - 4); ctx.quadraticCurveTo(ER[0] + ox * 3, ER[1] - 1, ER[0] - ox * 2, ER[1] + 3);
ctx.moveTo(ER[0] + ox * 10.5, ER[1] + 4); ctx.quadraticCurveTo(ER[0] + ox * 5, ER[1] + 5, ER[0] + ox * 1, ER[1] + 9);
ctx.moveTo(ER[0] - ox * 4, ER[1] - 6); ctx.quadraticCurveTo(ER[0] - ox * 7, ER[1] - 1, ER[0] - ox * 6, ER[1] + 6);
ctx.stroke();
hangingHand(ctx, o, ER, WR);
cuff(ctx, o, ER, WR, c(P.cap, 0.4));
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1;
{ const dx = WR[0] - ER[0], dy = WR[1] - ER[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
ctx.beginPath(); ctx.moveTo(WR[0] - ux * 7 + uy * 9.4, WR[1] - uy * 7 - ux * 9.4); ctx.lineTo(WR[0] - ux * 7 - uy * 9.4, WR[1] - uy * 7 + ux * 9.4); ctx.stroke(); }

headBack(ctx, o, lift);
}

/* his vest from behind (its two pale stripes down his back and the band round his waist) and his head from behind
   (neck, collar, ears, hair, cap), in the attic's units: shared by the attic and by his back on the ladder */
function vestBack(ctx, o, hx, lift) {
const c = o.c, P = o.P;
/* --- the vest --- */
const vest = [[250, 347 - lift], [237, 349 - lift], [227, 354 - lift], [225, 372], [221, 392], [218, 412], [217, 442],
[hx - 55, 476], [hx, 485], [hx + 55, 476], [327, 442], [326, 412], [323, 392], [319, 372], [317, 354 - lift],
[307, 349 - lift], [294, 347 - lift], [272, 357 - lift]];
ctx.fillStyle = lin(ctx, 215, 0, 330, 0, [c(P.vest, 0.14), c(P.vest, 0.24), c(P.vest, 0.36), c(P.vest, 0.6)]);
smooth(ctx, vest, true); ctx.fill();
ctx.save(); smooth(ctx, vest, true); ctx.clip();
ctx.fillStyle = lin(ctx, 215, 0, 330, 0, [c(STRIPE, 0.1), c(STRIPE, 0.22), c(STRIPE, 0.34), c(STRIPE, 0.6)]);
o.poly(ctx, [[230, 346], [243, 346], [246, 440], [233, 438]]); ctx.fill();
o.poly(ctx, [[301, 346], [314, 346], [311, 438], [298, 440]]); ctx.fill();
ctx.beginPath(); ctx.moveTo(205, 432); ctx.quadraticCurveTo(272, 446, 340, 432);
ctx.lineTo(340, 451); ctx.quadraticCurveTo(272, 465, 205, 451); ctx.closePath(); ctx.fill();
ctx.strokeStyle = o.sd(0.18); ctx.lineWidth = 0.9;
ctx.beginPath(); ctx.moveTo(205, 432); ctx.quadraticCurveTo(272, 446, 340, 432); ctx.moveTo(205, 451); ctx.quadraticCurveTo(272, 465, 340, 451); ctx.stroke();
ctx.fillStyle = lin(ctx, 0, 380, 0, 488, ['rgba(18,24,46,0)', o.sd(0.24)]);
ctx.fillRect(200, 380, 140, 110);
ctx.fillStyle = o.sd(0.07);
smooth(ctx, [[256, 378], [266, 396], [271, 410], [262, 392]], true); ctx.fill();
ctx.restore();
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1.3; smooth(ctx, vest, true); ctx.stroke();
ctx.fillStyle = o.sd(0.3);
ctx.beginPath(); ctx.moveTo(hx - 55, 476); ctx.quadraticCurveTo(hx, 494, hx + 55, 476); ctx.lineTo(hx + 55, 483); ctx.quadraticCurveTo(hx, 500, hx - 55, 483); ctx.closePath(); ctx.fill();
}
function headBack(ctx, o, lift) {
const c = o.c, P = o.P;
const tri = (base, a) => [c(base === P.cap ? NAVY_LIT : base, (a + 0.1)), c(base, (a + 0.28)), c(base, (a + 0.58))];
const hz = (base, a, x0, x1) => lin(ctx, x0, 0, x1, 0, tri(base, a));
/* --- neck, collar, ears, hair, cap (the head's top and centre stand where they are drawn, moved only by his dip as
   he speaks, o.dip, which the film hands to the captions too) --- */
ctx.fillStyle = hz(P.skin, 0.02, 252, 292);
smooth(ctx, [[256, 316], [288, 316], [290, 340], [295, 350], [272, 356], [249, 350], [254, 340]], true); ctx.fill();
ctx.fillStyle = lin(ctx, 0, 318, 0, 336, [o.sd(0.4), 'rgba(18,24,46,0)']); ctx.fillRect(250, 318, 44, 18);
ctx.strokeStyle = o.sd(0.16); ctx.lineWidth = 1.4;
ctx.beginPath(); ctx.moveTo(272, 332); ctx.lineTo(272, 350); ctx.stroke();
ctx.fillStyle = hz(P.cap, 0.18, 248, 296);
smooth(ctx, [[248, 351 - lift], [254, 340], [272, 345], [290, 340], [296, 351 - lift], [272, 359 - lift]], true); ctx.fill();
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1;
ctx.beginPath(); ctx.moveTo(254, 341); ctx.quadraticCurveTo(272, 347, 290, 341); ctx.stroke();
/* ears: the backs of them, standing off the head, the fold toward the head in shade */
const hd = Math.round((o.dip || 0) / (o.q || 1e-3)) * (o.q || 1e-3);
ctx.save(); ctx.translate(0, hd);
for (const s of [-1, 1]) {
ctx.fillStyle = c(P.skin, (s < 0 ? 0.1 : 0.4)); earPath(ctx, s, true); ctx.fill();
ctx.fillStyle = c(P.skin, (s < 0 ? 0.45 : 0.65));
ctx.beginPath(); ctx.ellipse(272 + s * 29, 315, 2.6, 7.6, s * -0.22, 0, TAU); ctx.fill();
}
ctx.fillStyle = hz(P.hair, 0, 240, 304);
hairPath(ctx, true); ctx.fill();
ctx.strokeStyle = c(P.hair, 0.55); ctx.lineWidth = 1;
for (let i = 0; i < 7; i++) { const x = 254 + i * 6; ctx.beginPath(); ctx.moveTo(x, 316 + Math.abs(i - 3)); ctx.lineTo(x + 0.6, 327 - Math.abs(i - 3) * 0.8); ctx.stroke(); }
drawCapBack(ctx, o);
ctx.restore();
}

/* the cap from behind: dome (top at 263.7), six-panel seams, the snap opening with hair in it, the brim's end */
function drawCapBack(ctx, o) {
const c = o.c, P = o.P;
ctx.fillStyle = c(P.cap, 0.5); brimPath(ctx, true); ctx.fill();
ctx.fillStyle = c(P.cap, 0.08);
smooth(ctx, [[243, 296], [231, 299.3], [226.6, 303.6], [231, 301.5], [244, 299]], true); ctx.fill();
ctx.fillStyle = lin(ctx, 236, 0, 308, 0, [c(P.cap, 0.06), c(P.cap, 0.2), c(P.cap, 0.32), c(P.cap, 0.6)]);
domePath(ctx, true); ctx.fill();
ctx.save(); domePath(ctx, true); ctx.clip();
ctx.fillStyle = lin(ctx, 0, 264, 0, 312, ['rgba(255,240,220,0.08)', 'rgba(18,24,46,0)', o.sd(0.25)]);
ctx.fillRect(230, 262, 84, 52);
ctx.strokeStyle = o.sd(0.4); ctx.lineWidth = 1;
ctx.beginPath(); ctx.moveTo(272, 266); ctx.lineTo(272, 292);
ctx.moveTo(270, 266); ctx.quadraticCurveTo(248, 276, 243, 303);
ctx.moveTo(274, 266); ctx.quadraticCurveTo(296, 276, 301, 303); ctx.stroke();
ctx.restore();
ctx.fillStyle = c(P.hair, 0.4);
ctx.beginPath(); ctx.moveTo(259, 311); ctx.quadraticCurveTo(259.5, 292.5, 272, 292); ctx.quadraticCurveTo(284.5, 292.5, 285, 311); ctx.closePath(); ctx.fill();
ctx.fillStyle = c(P.cap, 0.4); o.rr(ctx, 258, 302, 28, 5.6, 2.6); ctx.fill();
ctx.fillStyle = c([150, 154, 162], 0.3); o.rr(ctx, 266, 302.6, 7, 4.4, 1.4); ctx.fill();
ctx.fillStyle = c(P.cap, 0.15); ctx.beginPath(); ctx.ellipse(272, 265.3, 3.4, 1.6, 0, 0, TAU); ctx.fill();
}

/* the sleeve's cuff: a band at the end of the forearm */
function cuff(ctx, o, E, W, col) {
const dx = W[0] - E[0], dy = W[1] - E[1], l = Math.hypot(dx, dy) || 1;
ctx.fillStyle = col;
capsule(ctx, W[0] - dx / l * 7, W[1] - dy / l * 7, W[0] - dx / l * 1, W[1] - dy / l * 1, 9.6, 9.3); ctx.fill();
}

/* the hanging right hand, seen from behind: the back of the hand, four fingers loosely curled toward the thigh */
function hangingHand(ctx, o, E, W) {
const c = o.c, P = o.P;
const ang = Math.atan2(W[1] - E[1], W[0] - E[0]) - PI / 2;
ctx.save(); ctx.translate(W[0], W[1]); ctx.rotate(ang);
const g = lin(ctx, -10, 0, 10, 0, [c(P.skin, 0.12), c(P.skin, 0.3), c(P.skin, 0.6)]);
ctx.fillStyle = g;
/* the back of the hand, from the wrist to the knuckles */
smooth(ctx, [[-6.8, -2], [6.8, -2], [8.6, 10], [8.2, 21], [0, 23.5], [-8, 21.5], [-8.4, 10]], true); ctx.fill();
/* fingers: index nearest the body (left), little finger outside; each bends in at the middle joint */
const F = [[-5.6, 21, 2.5, 15, 0.1], [-1.9, 22.3, 2.6, 17, 0.06], [1.9, 22.3, 2.5, 16, 0.02], [5.6, 21, 2.2, 13, -0.02]];
for (const f of F) {
ctx.save(); ctx.translate(f[0], f[1]); ctx.rotate(f[4]);
ctx.fillStyle = g; capsule(ctx, 0, 0, 0.6, f[3] * 0.55, f[2], f[2] * 0.92); ctx.fill();
ctx.translate(0.6, f[3] * 0.55); ctx.rotate(0.22);
capsule(ctx, 0, 0, 0, f[3] * 0.45, f[2] * 0.92, f[2] * 0.8); ctx.fill();
ctx.fillStyle = c(P.skin, 0.5);
ctx.beginPath(); ctx.ellipse(0, -0.3, f[2] * 0.85, 1, 0, 0, PI); ctx.fill();
ctx.restore();
}
ctx.strokeStyle = c(P.skin, 0.55); ctx.lineWidth = 0.9;
ctx.beginPath(); ctx.moveTo(-6, 18); ctx.quadraticCurveTo(0, 20, 7, 17.5); ctx.stroke();
ctx.restore();
}

/* ---- light painted after the dark ---- */
const rgbaS = (v, a) => 'rgba(' + Math.round(v[0]) + ',' + Math.round(v[1]) + ',' + Math.round(v[2]) + ',' + Math.max(0, a).toFixed(3) + ')';

/* the rim: the shape minus itself moved away from the light (toward L, LIGHT unless given), so it sits exactly on
   the outline and tapers to nothing where the outline turns from the light; `style` fades it along its length */
function rimOn(ctx, build, w, style, clipFn, L) {
L = L || LIGHT;
ctx.save();
if (clipFn) clipFn();
build(true); ctx.clip();
build(true);
ctx.save(); ctx.translate(-L[0] * w, -L[1] * w); build(false); ctx.restore();
ctx.fillStyle = style; ctx.fill('evenodd');
ctx.restore();
}
/* the lit side: the shape filled with its lit colour, fading out toward the shadow side */
function litOn(ctx, build, x0, y0, x1, y1, rgb, a) {
const g = ctx.createLinearGradient(x0, y0, x1, y1);
g.addColorStop(0, rgbaS(rgb, a)); g.addColorStop(1, rgbaS(rgb, 0));
ctx.fillStyle = g; build(true); ctx.fill();
}
/* the two ends of the lit side across a limb A -> B of radius r */
function litAcross(A, B, r) {
const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
let nx = -(B[1] - A[1]) / l, ny = (B[0] - A[0]) / l;
if (nx * LIGHT[0] + ny * LIGHT[1] < 0) { nx = -nx; ny = -ny; }
const mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
return [mx + nx * r, my + ny * r, mx - nx * r * 0.1, my - ny * r * 0.1];
}

function atticMid(ctx, o) {
const p = atticPose(o), P = o.P;
const Lt = o.light, F = o.flash, lw = 1 - F, hd = Math.round((o.dip || 0) / (o.q || 1e-3)) * (o.q || 1e-3);
/* the upper left arm goes in behind his shoulder: its light stops at the trunk's outline */
/* below the cap's band, with a unit to spare so no seam of light shows along its edge */
const notDome = () => {
ctx.beginPath(); ctx.rect(0, 0, 600, 900); ctx.save(); ctx.translate(0, 1); domePath(ctx, false); ctx.restore(); ctx.clip('evenodd');
ctx.beginPath(); ctx.rect(0, 306.5, 600, 600); ctx.rect(244, 0, 400, 600); ctx.clip();
};
const notTrunk = () => { ctx.beginPath(); ctx.rect(0, 0, 600, 900); trunkPath(ctx, p, false); ctx.clip('evenodd'); };
const rgbOf = (s) => { const m = s.match(/[\d.]+/g); return [+m[0], +m[1], +m[2]]; };

/* --- the lit sides: the work light (or, before it, the daylight of the far vent) catches his left --- */
if (lw > 0.02) {
const k = 0.74 - 0.08 * Lt, a = (0.75 + 0.2 * Lt) * lw;
const navy = rgbOf(o.cDark(NAVY_LIT, 0, k)), hair = rgbOf(o.cDark(HAIR_LIT, 0, k)), skin = rgbOf(o.cDark(P.skin, 0.05, k));
ctx.save(); notTrunk();
litOn(ctx, (f) => upperL(ctx, p, f), ...litAcross(p.SL, p.EL, 15), navy, a);
litOn(ctx, (f) => foreL(ctx, p, f), ...litAcross(p.EL, p.WL, 12), navy, a);
ctx.restore();
ctx.save(); ctx.beginPath(); ctx.rect(150, 300, 86, 75); ctx.clip();
litOn(ctx, (f) => trunkPath(ctx, p, f), 198, 352, 232, 376, navy, a);
ctx.restore();
litOn(ctx, (f) => upperR(ctx, p, f), ...litAcross(p.SR, p.ER, 14), navy, a * 0.55);
litOn(ctx, (f) => foreR(ctx, p, f), ...litAcross(p.ER, p.WR, 11.6), navy, a * 0.6);
/* the head: hair below the cap, then the left ear, then the dome and the brim */
ctx.save(); ctx.translate(0, hd);
ctx.save(); notDome();
litOn(ctx, (f) => hairPath(ctx, f), 241, 302, 270, 318, hair, a);
litOn(ctx, (f) => earPath(ctx, -1, f), 233, 308, 246, 318, skin, a);
ctx.restore();
litOn(ctx, (f) => domePath(ctx, f), 240, 276, 268, 296, navy, a);
litOn(ctx, (f) => brimPath(ctx, f), 228, 298, 240, 305, navy, a * 0.7);
ctx.restore();
/* the reflected light on his shadow side: a faint cool edge on the right of the head and of the hanging arm */
const cool = 'rgba(120,140,190,' + (0.12 * lw).toFixed(3) + ')';
for (const [b, dy] of [[(f) => hairPath(ctx, f), hd], [(f) => upperR(ctx, p, f), 0]]) {
ctx.save(); ctx.translate(0, dy); notDome(); ctx.translate(0, -dy); ctx.translate(0, dy); b(true); ctx.clip(); b(true);
ctx.save(); ctx.translate(-2.2, 0); b(false); ctx.restore();
ctx.fillStyle = cool; ctx.fill('evenodd'); ctx.restore();
}
}

/* --- the rims on his outline, each the colour and strength of a light that reaches him (from the scene's own
lights): o.rim on the side toward the lit slope (the work light's warm white, the cold vent before it, white in
the flash); o.rimC, the gable vent's cold daylight from higher up, along the top of the cap and the far shoulder.
Two colours from two sides are what give him volume. --- */
const col = o.rim.col, ra = o.rim.a, w = o.rim.w, colC = o.rimC.col, raC = o.rimC.a;
const along = (x0, y0, x1, y1, a0, a1, cold) => { const g = ctx.createLinearGradient(x0, y0, x1, y1), k = cold ? colC : col, a = cold ? raC : ra; g.addColorStop(0, rgbaS(k, a * a0)); g.addColorStop(1, rgbaS(k, a * a1)); return g; };
const UP = [-0.25, -1];
ctx.save(); ctx.translate(0, hd);
rimOn(ctx, (f) => domePath(ctx, f), w, along(272, 263, 238, 304, 1, 0.55));
rimOn(ctx, (f) => domePath(ctx, f), 1.4, along(250, 266, 304, 290, 0.9, 0.2, true), null, UP);
rimOn(ctx, (f) => hairPath(ctx, f), w * 0.8, along(0, 304, 0, 330, 0.8, 0), notDome);
rimOn(ctx, (f) => earPath(ctx, -1, f), w * 0.7, along(0, 304, 0, 324, 0.6, 0.05), notDome);
ctx.restore();
rimOn(ctx, (f) => trunkPath(ctx, p, f), w, along(250, 338, 196, 392, 0.25, 0.9), () => { ctx.beginPath(); ctx.rect(150, 300, 87, 72); ctx.clip(); });
rimOn(ctx, (f) => trunkPath(ctx, p, f), 1.3, along(300, 345, 350, 362, 0.8, 0.15, true), () => { ctx.beginPath(); ctx.rect(296, 300, 70, 60); ctx.clip(); }, UP);
rimOn(ctx, (f) => upperL(ctx, p, f), w, along(p.SL[0], p.SL[1], p.EL[0], p.EL[1], 0.9, 0.6), notTrunk);
rimOn(ctx, (f) => foreL(ctx, p, f), w, along(p.EL[0], p.EL[1], p.WL[0], p.WL[1], 0.6, 1), notTrunk);

/* --- the hand behind the phone: the heel of the palm below it and the ball of the thumb at its right edge;
a hand is a little wider than the phone --- */
/* the hand holds the phone's back, where the flash is: it catches the flash */
const fl = 1 - 0.65 * F;
const k = o.amb > 0.001 ? o.dark(p.WL[0], p.WL[1]) / o.amb : 0.7;
ctx.save();
ctx.translate(o.phone.x, o.phone.y); ctx.rotate(o.phone.angle);
const ca = Math.cos(-o.phone.angle), sa = Math.sin(-o.phone.angle);
const wx0 = p.WL[0] - o.phone.x, wy0 = p.WL[1] - o.phone.y;
const wl = [wx0 * ca - wy0 * sa, wx0 * sa + wy0 * ca];
ctx.fillStyle = lin(ctx, -13, 0, 15, 0, [o.skin(0.12 * fl), o.skin(0.24 * fl), o.skin(0.46 * fl)]);
smooth(ctx, [[-12.6, -12], [-13, 2], [-12, 13], [-8.5, 20], [wl[0] - 8, wl[1] - 1], [wl[0] + 6.5, wl[1] - 2], [14.2, 18], [14.6, 9], [12.6, 2], [11, -2]], true);
ctx.fill();
/* the crease between the ball of the thumb and the palm */
ctx.strokeStyle = o.skin(0.55 * fl); ctx.lineWidth = 0.9; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(10.5, 21); ctx.quadraticCurveTo(6, 24, wl[0] - 2, wl[1] - 3); ctx.stroke();
ctx.restore();
const dx = p.WL[0] - p.EL[0], dy = p.WL[1] - p.EL[1], l = Math.hypot(dx, dy) || 1;
ctx.fillStyle = o.cDark(P.cap, 0.45 * fl, k);
capsule(ctx, p.WL[0] - dx / l * 7, p.WL[1] - dy / l * 7, p.WL[0] - dx / l * 1, p.WL[1] - dy / l * 1, 9.6, 9.3); ctx.fill();
}

/* AFTER the phone: four finger tips curled over its far edge, the thumb along its near edge */
function atticFront(ctx, o) {
const fl = 1 - 0.65 * o.flash;
ctx.translate(o.phone.x, o.phone.y); ctx.rotate(o.phone.angle);
/* finger tips: index at the top, little finger shortest; each from beyond the edge onto the glass */
const ys = [-9.6, -4, 1.6, 7], rs = [2.45, 2.55, 2.45, 2.05], tip = [-8.4, -8.2, -8.6, -9.4];
for (let i = 0; i < 4; i++) {
ctx.fillStyle = lin(ctx, -14, 0, tip[i], 0, [o.skin(0.1 * fl), o.skin(0.3 * fl)]);
capsule(ctx, -13.4, ys[i] - 0.4, tip[i], ys[i] + 0.5, rs[i], rs[i] * 0.9); ctx.fill();
/* the nail on the tip, and the crease of the last joint at the phone's edge */
ctx.fillStyle = o.skin(0.0);
ctx.beginPath(); ctx.ellipse(tip[i] - 0.9, ys[i] + 0.4, 1.3, rs[i] * 0.55, 0.05, 0, TAU); ctx.fill();
ctx.strokeStyle = o.skin(0.5 * fl); ctx.lineWidth = 0.6;
ctx.beginPath(); ctx.moveTo(-11.4, ys[i] - rs[i] * 0.7); ctx.lineTo(-11.2, ys[i] + rs[i] * 0.75); ctx.stroke();
}
/* the thumb: from its root at the ball of the hand, along the near edge, its tip on the glass */
const T0 = [13.6, 14.5], T1 = [8.6, -6.5];
ctx.fillStyle = across(ctx, T0[0], T0[1], T1[0], T1[1], 3.4, [-1, 0], [o.skin(0.1 * fl), o.skin(0.22 * fl), o.skin(0.46 * fl)]);
capsule(ctx, T0[0], T0[1], T1[0], T1[1], 3.5, 2.7); ctx.fill();
const ta = Math.atan2(T1[1] - T0[1], T1[0] - T0[0]);
ctx.save(); ctx.translate(T1[0] + Math.cos(ta) * -2.4, T1[1] + Math.sin(ta) * -2.4); ctx.rotate(ta);
ctx.fillStyle = o.skin(0.02); o.rr(ctx, -2.2, -1.7, 4.4, 3.4, 1.5); ctx.fill();
ctx.restore();
ctx.strokeStyle = o.skin(0.5 * fl); ctx.lineWidth = 0.7;
ctx.beginPath(); ctx.moveTo(T0[0] - 3.4 + (T1[0] - T0[0]) * 0.45, T0[1] + (T1[1] - T0[1]) * 0.45); ctx.lineTo(T0[0] + 2.6 + (T1[0] - T0[0]) * 0.45, T0[1] + (T1[1] - T0[1]) * 0.45 + 0.5); ctx.stroke();
/* the light from ahead catches the knuckles over the far edge */
const ra = o.rim.a * 0.85;
if (ra > 0.02) {
const col = o.rim.col;
ctx.strokeStyle = rgbaS(col, ra * 0.7); ctx.lineWidth = 0.8; ctx.lineCap = 'round';
for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-13.4, ys[i] - 0.4, rs[i] - 0.4, PI * 0.8, PI * 1.35); ctx.stroke(); }
}
}

/* =========================================================================================================
   UPRIGHT: the same man standing, walking, on the ladder and seated, in the roof's units (y down, facing left; a scene
   mirrors him to face right). His bones are the kneeling man's, read where roofPose has them: the upper arm and the
   forearm (bones('roof')), the thigh (hip to knee), the shin (knee to ankle), the trunk (pelvis to the neck's base)
   and the neck, so that the man who stands is the man who kneels, to the unit. His shirt, vest, belt, pouch, neck and
   head are the kneeling man's (sideTrunk, sideHead) and, from behind, the attic man's (vestBack, headBack) at the
   roof's size. Drawn anew, in the same manner: the boot on its sole, the open hand, his legs and arms from behind.
   ========================================================================================================= */
const UP = (() => {
const p = roofPose({ t: 0 }), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const ul = Math.hypot(p.ux, p.uy), u = [p.ux / ul, p.uy / ul], f = [p.fx, p.fy];
/* (a point of his as [along the trunk, toward his front] from a joint, in the kneeling pose) */
const rel = (q, o) => { const x = q[0] - o[0], y = q[1] - o[1]; return [x * u[0] + y * u[1], x * f[0] + y * f[1]]; };
return {
thigh: d(p.Kn, p.Hp), shin: d(p.Kn, p.An), trunk: ul, hip: rel(p.Hp, p.Pv), neck: rel(p.Np, p.Nb), arm: bones('roof'),
/* the boot on its sole, from the ankle: the sole's underside, the heel's and the ball's points on the ground */
sole: 3.9, heel: [3.4, 3.9], ball: [-6, 3.9],
/* the far hip and shoulder, from the near ones: back and a little up, as the kneeling man's far leg is drawn */
farHip: [0.9, -0.6], farArm: [1.6, -0.5],
/* the attic's units to the roof's: his head with its cap is 67 there and HEAD.roof here */
back: HEAD.roof / HEAD.attic
};
})();

/* Standing, side view: his joints for what a scene hands in (q): hip, the near hip joint [x, y]; lean, the trunk's lean
   forward (radians); A and Af, the near and the far ankle, th and thf the feet's angles (radians, + toe up); for each
   arm either W / Wf, where the wrist goes (the elbow is solved, bent back), or arm / armF, [upper arm, forearm] angles
   from hanging straight down (+ forward); look, the head's angle (+ up); br, his breath (-1 to 1). The bones keep their
   length: a joint that cannot be reached is not, and the limb stops short of it. */
function upPose(q) {
const br = q.br || 0, ln = q.lean || 0, sn = Math.sin(ln), cs = Math.cos(ln);
const u = [-sn, -cs], f = [-cs, sn];
const Hj = q.hip, Hf = [Hj[0] + UP.farHip[0], Hj[1] + UP.farHip[1]];
const Pv = [Hj[0] - UP.hip[0] * u[0] - UP.hip[1] * f[0], Hj[1] - UP.hip[0] * u[1] - UP.hip[1] * f[1]];
const Nb = [Pv[0] + u[0] * UP.trunk, Pv[1] + u[1] * UP.trunk - 0.35 * br];
const ux = Nb[0] - Pv[0], uy = Nb[1] - Pv[1], ul = Math.hypot(ux, uy), fx = uy / ul, fy = -ux / ul;
const S = [Pv[0] + ux * 0.83 - fx * 0.8, Pv[1] + uy * 0.83 - fy * 0.8], Sf = [S[0] + UP.farArm[0], S[1] + UP.farArm[1]];
const Np = [Nb[0] + ux / ul * UP.neck[0] + fx * UP.neck[1], Nb[1] + uy / ul * UP.neck[0] + fy * UP.neck[1]];
const look = q.look || 0;
const hc = [Np[0] + Math.cos(look) * -1.6 - Math.sin(look) * -5.2, Np[1] + Math.sin(look) * -1.6 + Math.cos(look) * -5.2];
const two = (a, b, U, F, side) => { const K = ik2(a, b, U, F, side), l = Math.hypot(b[0] - K[0], b[1] - K[1]) || 1; return [K, [K[0] + (b[0] - K[0]) * F / l, K[1] + (b[1] - K[1]) * F / l]]; };
const [Kn, An] = two(Hj, q.A, UP.thigh, UP.shin, 1), [Knf, Anf] = two(Hf, q.Af, UP.thigh, UP.shin, 1);
const [U, F] = UP.arm;
const arm = (Sh, W, a) => {
if (W) return two(Sh, W, U, F, -1);
const E = [Sh[0] - U * Math.sin(a[0]), Sh[1] + U * Math.cos(a[0])];
return [E, [E[0] - F * Math.sin(a[1]), E[1] + F * Math.cos(a[1])]];
};
const [E, W] = arm(S, q.W, q.arm || [0.02, 0.2]), [Ef, Wf] = arm(Sf, q.Wf, q.armF || [0.02, 0.2]);
return { br, Pv, Nb, ux, uy, fx, fy, S, Sf, Np, hc, look, Hj, Hf, Kn, An, th: q.th || 0, Knf, Anf, thf: q.thf || 0, E, W, Ef, Wf, at: [0, 0] };
}

/* a point of the boot at angle th whose ankle is at A ([x, y] from the ankle, as the boot stands flat) */
function footPt(A, th, q) { const c = Math.cos(th), s = Math.sin(th); return [A[0] + q[0] * c - q[1] * s, A[1] + q[0] * s + q[1] * c]; }
/* the same with the boot bending at its ball: when the heel rises (th < 0) the part ahead of the ball stays flat on
   the ground, as a boot bends there, so its toe never sinks into it */
function bootPt(A, th, q) {
if (!(th < 0) || q[0] >= UP.ball[0]) return footPt(A, th, q);
const c = Math.cos(-th), s = Math.sin(-th), x = q[0] - UP.ball[0], y = q[1] - UP.ball[1];
return footPt(A, th, [UP.ball[0] + x * c - y * s, UP.ball[1] + x * s + y * c]);
}

/* THE WALK. Steps of WALK.step units, WALK.s seconds each; a foot is down 1.2 steps' time and swings 0.8 (both feet
   are down a fifth of each step). A foot lands on its heel with its toe up (WALK.heel), rolls flat about the heel,
   stays flat, and leaves rising about its ball (WALK.toe): so the point of it that is on the ground never slides. The
   hips go along over the feet, as low as the legs need to reach both of their ankles and no lower (they rise over the
   foot that is down and dip as the feet part: once a step); the arms swing against the legs; the head stays level. He
   sets off from standing, feet together, with a short step, and stops with a step that brings the back foot beside
   the front one. */
const WALK = { step: 30, s: 0.55, heel: 0.26, toe: -0.55, lift: 3.2, arm: 0.021, lean: 0.06, lead: 0.25 };

/* a walk of D units forward from standing: where and when each foot lands */
function walkPlan(D) {
const n = Math.max(2, Math.round(D / WALK.step + 0.5)), l = D / (n - 0.5), T = WALK.s, at = WALK.lead * T;
const prints = [{ foot: 1, s: 0, land: -Infinity }, { foot: 0, s: 0, land: -Infinity }];
for (let k = 1; k <= n + 1; k++) prints.push({ foot: (k - 1) % 2, s: k <= n ? (k - 0.5) * l : D, land: at + k * T });
/* the hips' way along: at each landing midway between the last two prints; still at both ends */
const keys = [[0, 0]];
for (let k = 1; k <= n; k++) keys.push([at + k * T, ((k > 1 ? (k - 1.5) * l : 0) + (k - 0.5) * l) / 2]);
keys.push([at + (n + 1) * T, D - 0.12 * l], [at + (n + 1.6) * T, D]);
return { D, n, l, T, prints, keys, dur: at + (n + 1.6) * T };
}

/* the hips' place along the walk at time t (a smooth curve through the plan's keys, at rest at both ends) */
function walkHip(w, t) {
const K = w.keys, N = K.length;
if (t <= K[0][0]) return K[0][1];
if (t >= K[N - 1][0]) return K[N - 1][1];
let i = 1;
while (K[i][0] < t) i++;
const a = K[i - 1], b = K[i], h = b[0] - a[0], v = (j) => (j <= 0 || j >= N - 1 ? 0 : (K[j + 1][1] - K[j - 1][1]) / (K[j + 1][0] - K[j - 1][0]));
const s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s;
return (2 * s3 - 3 * s2 + 1) * a[1] + (s3 - 2 * s2 + s) * h * v(i - 1) + (-2 * s3 + 3 * s2) * b[1] + (s3 - s2) * h * v(i);
}

/* one foot at time t: its ankle [x, y] (his units: forward is -x, the ground y = g), its angle, and the point of it on
   the ground (`on`, null in the air: where it was put down, and stays) and which point of it that is (`piv`) */
function walkFoot(w, t, foot, g) {
const P = w.prints.filter((p) => p.foot === foot), T = w.T, sw = 0.8 * T;
const flat = (s) => [-s, g - UP.sole];
const heelAt = (s) => [-s + UP.heel[0], g], ballAt = (s) => [-s + UP.ball[0], g];
/* stance on print i from its landing until the next one lifts it */
let i = 0;
while (i + 1 < P.length && t >= P[i + 1].land) i++;
const p = P[i], nx = P[i + 1];
const lift = nx ? nx.land - sw : Infinity, hs = nx ? Math.max(isFinite(p.land) ? p.land + 0.2 * T : -Infinity, lift - 0.4 * T) : Infinity;
const stance = (tt) => {
if (tt < p.land + 0.15 * T) { const th = WALK.heel * (1 - ease((tt - p.land) / (0.15 * T))), H = heelAt(p.s); return { A: footPt(H, th, [-UP.heel[0], -UP.heel[1]]), th, on: H, piv: 'heel' }; }
if (tt < hs) return { A: flat(p.s), th: 0, on: heelAt(p.s), piv: 'heel' };
const th = WALK.toe * ease((tt - hs) / (lift - hs)), B = ballAt(p.s);
return { A: footPt(B, th, [-UP.ball[0], -UP.ball[1]]), th, on: B, piv: 'ball' };
};
if (!nx || t < lift) { const r = stance(t); return { A: r.A, th: r.th, on: r.on, piv: r.piv, down: true }; }
/* in the air: from where it left to where it lands, heel first, lifted on an arc */
const a = stance(lift), b = { A: footPt(heelAt(nx.s), WALK.heel, [-UP.heel[0], -UP.heel[1]]), th: WALK.heel };
const u = (t - lift) / sw, e = ease(u);
return { A: [a.A[0] + (b.A[0] - a.A[0]) * e, a.A[1] + (b.A[1] - a.A[1]) * u - WALK.lift * Math.sin(PI * u)], th: a.th + (b.th - a.th) * e, on: null, piv: null, down: false };
}

/* his pose t seconds into the walk w (before it: standing at its start; after it: standing at its end), with each
   foot's point on the ground: x along the walk is -x of his units, his feet on y = 0. place, if given, says where each
   ankle is drawn and at what angle instead (place(foot, its ground's y, 0 near or 1 far) gives { A, th }, see the
   film's _upTrack): his hips then come down as far as a leg needs to reach its ankle there, short of straight by
   short, and his knees bend to it, so his bones keep their length */
function walkPose(w, t, br, place, short) {
const f0 = walkFoot(w, t, 0, 0), f1 = walkFoot(w, t, 1, UP.farHip[1]);
const fN = place ? Object.assign({}, f0, place(f0, 0, 0)) : f0, fF = place ? Object.assign({}, f1, place(f1, UP.farHip[1], 1)) : f1;
const X = -walkHip(w, t), R = UP.thigh + UP.shin - 0.1, Rn = UP.thigh + UP.shin - (place ? short : 0.1);
/* as high as standing, lowered where a leg would not reach its ankle (a smooth max, so the hips never jolt) */
const need = (A, dx) => A[1] - Math.sqrt(Math.max(0, Rn * Rn - dx * dx));
const smax = (a, b, k) => Math.max(a, b) + k * Math.log1p(Math.exp(-Math.abs(a - b) / k));
const stand = -UP.sole - (R - 0.05);
let y = smax(stand, need(fN.A, fN.A[0] - X), 0.6);
y = smax(y, need(fF.A, fF.A[0] - X - UP.farHip[0]) - UP.farHip[1], 0.6);
const ahead = (A) => X - A[0];
const swing = (A) => { const a = WALK.arm * ahead(A); return [a, a + 0.22 + 0.5 * Math.max(0, a)]; };
const go = Math.min(1, Math.abs(X - (-walkHip(w, t + 0.05))) / (0.05 * w.l / w.T) || 0);
const p = upPose({ hip: [X, y], lean: WALK.lean * go, A: fN.A, th: fN.th, Af: fF.A, thf: fF.th, arm: swing(f1.A), armF: swing(f0.A), look: -0.04, br: br || 0 });
p.feet = [f0, f1];
return p;
}

/* AT THE TRUCK'S DOOR: his near foot a step ahead of the other, leaning toward the door, his near hand on the handle at
   H ([x, y] from the ground under his near ankle), his other arm hanging; looking at his hand. His wrist is at the
   handle's back end and a little below its middle, so that his fingers reach along under it to past its middle (see
   upSide's o.grip). The hips as high as both legs reach their ankles. */
function doorPose(H, br) {
const A = [-6.5, -UP.sole], Af = [6.5, -UP.sole + UP.farHip[1]], hx = 0.8, R = UP.thigh + UP.shin - 0.4;
const dx = Math.max(Math.abs(hx - A[0]), Math.abs(hx + UP.farHip[0] - Af[0]));
return upPose({ hip: [hx, -UP.sole - Math.sqrt(R * R - dx * dx)], lean: 0.12, A: A, Af: Af, W: [H[0] + 4.6, H[1] + 0.6], armF: [-0.05, 0.12], look: -0.22, br: br || 0 });
}

/* SEATED (in the cab): his hip joint at the seat (origin), thighs forward, his feet on the floor, his hands on the
   wheel at H ([x, y] from the hip) */
function seatPose(H, br) {
return upPose({ hip: [0, 0], lean: -0.12, A: [-30, 14], th: 0.1, Af: [-26, 13.4], thf: 0.1, W: H, Wf: [H[0] + 1.6, H[1] - 0.6], look: 0.02, br: br || 0 });
}

/* the boot standing on its sole, its ankle at A, toe up by th; `add` how much darker */
function bootUp(ctx, o, A, th, add) {
const c = o.c, P = o.P;
const b = (q) => bootPt(A, th, q), g0 = footPt(A, th, [0, -3.6]), g1 = footPt(A, th, [0, 3]);
ctx.fillStyle = lin(ctx, g0[0], g0[1], g1[0], g1[1], [c(P.tire, add), c(P.tire, add + 0.35)]);
smooth(ctx, [[2.6, -3.6], [3.5, -1.2], [3.9, 1.6], [3.4, 3], [-6.2, 3], [-9.8, 2.6], [-10.4, 1.2], [-9.4, -0.4], [-5.8, -1.3], [-2.8, -2.4], [-2.4, -3.8]].map(b), true); ctx.fill();
/* the sole and the heel, darker */
ctx.fillStyle = c([18, 18, 20], add);
o.poly(ctx, [[3.9, 2.4], [3.9, UP.sole], [-6, UP.sole], [-10.3, UP.sole - 0.3], [-10.3, 2.4], [-6, 2.4]].map(b)); ctx.fill();
}

/* an open hand at the end of the forearm E -> W, fingers together, lit on the side toward L; `back`, only the back of
   the hand up to the knuckles */
function handUp(ctx, o, E, W, add, L, back) {
const c = o.c, P = o.P, a = Math.atan2(W[1] - E[1], W[0] - E[0]), ca = Math.cos(-a), sa = Math.sin(-a);
ctx.save(); ctx.translate(W[0], W[1]); ctx.rotate(a);
ctx.fillStyle = across(ctx, 0, 0, 5, 0, 2, [L[0] * ca - L[1] * sa, L[0] * sa + L[1] * ca], [c(P.skin, add + 0.1), c(P.skin, add + 0.25), c(P.skin, add + 0.55)]);
smooth(ctx, back ? [[-0.4, -1.7], [2.6, -2.0], [3.1, 0], [2.4, 1.9], [-0.4, 1.6]] : [[-0.4, -1.7], [2.6, -2.0], [5, -1.4], [5.9, 0.1], [5, 1.6], [2.4, 1.9], [-0.4, 1.6]], true); ctx.fill();
ctx.restore();
}

/* His side, standing, walking or seated, for a pose p (upPose, walkPose): o as for roof (c, sd, rr, poly, P, L,
   light, band) and o.pose; o.feet, how much of each foot's contact shadow to lay (0 in the air, 1 down) */
function upSide(ctx, o) {
const c = o.c, P = o.P, p = o.pose, L = o.light;
const tri = (base, add) => [c(base, add), c(base, add + 0.2), c(base, add + 0.52)];
/* where his soles touch the ground, a dark line under each */
if (o.feet) {
const shA = o.L.shA || 0.2;
for (const [A, th, k] of [[p.Anf, p.thf, o.feet[1]], [p.An, p.th, o.feet[0]]]) {
if (!(k > 0.01)) continue;
const h = bootPt(A, th, UP.heel), b = bootPt(A, th, UP.ball);
ctx.fillStyle = o.sd(shA * 0.9 * k); ctx.beginPath(); ctx.ellipse((h[0] + b[0]) / 2 - 1.5, Math.max(h[1], b[1]) + 0.2, 7.6, 1.1, 0, 0, TAU); ctx.fill();
}
}
/* --- the far arm and the far leg, behind him and a tone darker --- */
limb(ctx, p.Ef, p.Wf, 2.3, 1.9, L, tri(P.cap, 0.3));
limb(ctx, p.Sf, p.Ef, 2.9, 2.4, L, tri(P.cap, 0.3));
handUp(ctx, o, p.Ef, p.Wf, 0.3, L);
limb(ctx, p.Knf, p.Anf, 4.1, 2.8, L, tri(P.jeans, 0.3));
bootUp(ctx, o, p.Anf, p.thf, 0.3);
limb(ctx, p.Knf, p.Hf, 4.4, 6.0, L, tri(P.jeans, 0.3));
/* --- the near leg: shin, boot, thigh, the sun along the thigh's lit side --- */
limb(ctx, p.Kn, p.An, 4.2, 2.9, L, tri(P.jeans, 0.04));
bootUp(ctx, o, p.An, p.th, 0);
limb(ctx, p.Kn, p.Hj, 4.6, 6.2, L, tri(P.jeans, 0.02));
sunBand(ctx, o, limbSide(p.Kn, p.Hj, 4.6, 6.2, L, 0, 0.75, 6), [(p.Kn[0] + p.Hj[0]) / 2, (p.Kn[1] + p.Hj[1]) / 2], L, P.jeans);
/* --- the trunk, the neck and the head: the kneeling man's --- */
sideTrunk(ctx, o, p, L);
sideHead(ctx, o, p, L);
/* --- the near arm, over all of him: upper arm, forearm, the cuff, the hand --- */
limb(ctx, p.E, p.W, 2.4, 2.0, L, tri(P.cap, 0.06));
sunBand(ctx, o, limbSide(p.E, p.W, 2.4, 2.0, L, 0.1, 1, 6), [(p.E[0] + p.W[0]) / 2, (p.E[1] + p.W[1]) / 2], L, P.cap);
limb(ctx, p.S, p.E, 3.1, 2.5, L, tri(P.cap, 0.06));
const cdx = p.W[0] - p.E[0], cdy = p.W[1] - p.E[1], cdl = Math.hypot(cdx, cdy) || 1;
ctx.fillStyle = c(P.cap, 0.4); capsule(ctx, p.W[0] - cdx / cdl * 1.6, p.W[1] - cdy / cdl * 1.6, p.W[0], p.W[1], 2.2, 2.2); ctx.fill();
handUp(ctx, o, p.E, p.W, 0, L);
/* holding something (o.grip draws it): it is laid over his fingers, and the back of his hand over it again, so the
   fingers are seen to go under it */
if (o.grip) { o.grip(ctx); handUp(ctx, o, p.E, p.W, 0, L, true); }
}

/* ON THE LADDER, from behind (his back to us, climbing): q.cx the ladder's middle, q.rail its two rails' x, q.rung the
   top of the rung under his lower foot, q.step from one rung to the next, q.up which foot is a rung higher (1 his
   right, on our right; -1 his left), q.hands [left, right] how high each hand holds its rail, q.br his breath. Depth z
   is toward the wall: his feet are on the rungs (z 0), his hips and shoulders out from the ladder toward us. Without
   q.hands, both hold their rails above his cap, the one on the side of the lower foot higher: the ladder is narrower
   than his shoulders and his head is as wide as it, so a hand anywhere lower on a rail would be hidden behind his
   back or his head, and one beside his cap would read as touching it. */
/* how far above his shoulders' line his hands hold the rails, the high hand (as high as his arm reaches) and the low
   one (his cap's top is 20.5 above it, lower where the rail passes its side) */
const LADDER_HANDS = [27, 20];
function ladderPose(q) {
const cx = q.cx, up = q.up || 1, R = UP.thigh + UP.shin - 0.3, zH = -8;
const AL = [cx - 3.4, q.rung - UP.sole - (up < 0 ? q.step : 0), 0], AR = [cx + 3.4, q.rung - UP.sole - (up > 0 ? q.step : 0), 0];
const lo = up > 0 ? AL : AR, dx = 1.4;
const hy = lo[1] - Math.sqrt(Math.max(0, R * R - zH * zH - dx * dx));
return backPose({ cx: cx, hy: hy, AL: AL, AR: AR, rail: q.rail, up: up, hands: q.hands, br: q.br });
}

/* ANY POSE FROM BEHIND (the ladder's and the roof's): q.cx the middle between his hips, q.hy his hip joints' height,
   q.AL / q.AR his ankles [x, y, z], q.rail the rails' x, q.hands [left, right] how high each fist holds its rail (or
   a function of his shoulders' height giving them; none: ladderPose's own, by q.up), q.let [left, right] how far
   each hand has let go of its rail and come down to hang at his side (0 holding, 1 hanging), q.br his breath */
function backPose(q) {
const cx = q.cx, up = q.up || 1, hy = q.hy, AL = q.AL, AR = q.AR, zH = -8, zS = -12;
const HL = [cx - 4.8, hy, zH], HR = [cx + 4.8, hy, zH];
const knee = (H, A, s) => ik3(H, A, UP.thigh, UP.shin, [0.25 * s, 0, 1], true);
const KL3 = knee(HL, AL, -1), KR3 = knee(HR, AR, 1), KL = [KL3[0], KL3[1]], KR = [KR3[0], KR3[1]];
const Pv = [cx, hy + UP.hip[0]], ys = Pv[1] - 0.83 * UP.trunk - 0.35 * (q.br || 0);
const sw = UP.back * 62;
const SL = [cx - sw, ys], SR = [cx + sw, ys];
const [U, F] = UP.arm, rl = q.rail, hq = typeof q.hands === 'function' ? q.hands(ys, SL, SR) : q.hands;
const hd = hq || (up > 0 ? [ys - LADDER_HANDS[0], ys - LADDER_HANDS[1]] : [ys - LADDER_HANDS[1], ys - LADDER_HANDS[0]]);
let WL = [rl[0], hd[0], 2], WR = [rl[1], hd[1], 2];
/* (letting go: the fist goes from the rail toward where the hand hangs by his thigh, a little in from his shoulder,
   as a standing man's arm hangs, never further from the shoulder than the arm reaches, so the arm's bones keep their
   length. Coming the other way, taking hold, it first comes up before him toward the rails and then rises, so the
   hands come up in front of him rather than swinging out sideways) */
const lt = q.let || [0, 0];
const hang = (S, W, s, k) => {
if (!(k > 0)) return W;
const Hn = [S[0] - 2 * s, S[1] + U + F - 3, zS + 3], e = ease(k), ez = ease(1.4 * k - 0.4), P = [W[0] + (Hn[0] - W[0]) * e, W[1] + (Hn[1] - W[1]) * e, W[2] + (Hn[2] - W[2]) * ez];
const dx = P[0] - S[0], dy = P[1] - S[1], dz = P[2] - zS, l = Math.hypot(dx, dy, dz), m = U + F - 0.05;
return l > m ? [S[0] + dx * m / l, S[1] + dy * m / l, zS + dz * m / l] : P;
};
WL = hang(SL, WL, -1, lt[0]); WR = hang(SR, WR, 1, lt[1]);
/* (the elbows out and a little down, as a climber holds them on a ladder narrower than his shoulders: the forearms
   come in to the rails. As a hand lets go the elbow turns down and back, in by his side, so a raised arm bends at
   the elbow instead of standing out like a wing, and a hanging arm hangs close) */
const pole = (s, k) => { const e = ease(2 * (k || 0)); return [s * (1 - 0.3 * e), 0.35 + 1.65 * e, -0.3 - 0.4 * e]; };
const EL3 = ik3([SL[0], SL[1], zS], WL, U, F, pole(-1, lt[0]), true), ER3 = ik3([SR[0], SR[1], zS], WR, U, F, pole(1, lt[1]), true);
const EL = [EL3[0], EL3[1]], ER = [ER3[0], ER3[1]];
return { cx, ys, Pv, HL: [HL[0], HL[1]], HR: [HR[0], HR[1]], KL, KR, AL: [AL[0], AL[1]], AR: [AR[0], AR[1]], SL, SR, EL, ER, WL: [WL[0], WL[1]], WR: [WR[0], WR[1]],
/* (which fists hold their rail: a hand that has begun to let go is an open hand) */
hold: [!(lt[0] > 0), !(lt[1] > 0)],
/* the 3D ends, for the bones' lengths */
d3: { HL, HR, KL: KL3, KR: KR3, AL, AR, SL: [SL[0], SL[1], zS], SR: [SR[0], SR[1], zS], EL: EL3, ER: ER3, WL, WR } };
}

/* THE WAY UP, from the ladder's foot to his knees on the roof, every part a pose of the rig at a time, so that a
   journey is played by asking for its pose at the film's time. In seconds: `arms`, his arms rising from his sides to
   the rails; `move`, one move of the climb (a foot two rungs up, a rung of height gained: an everyday climber's pace
   of 1/move rungs a second, as brisk as his joints' limit of 12 degrees a frame allows with room); `off`, his right
   foot from the top rung onto the roof, then his left; `side`, each step sideways along the roof's line (`steps` of
   them); `squat`, bending his knees from behind; `kneel`, down onto his knees seen from the side. `roofX`, how far
   right of the ladder's middle his right foot lands on the roof; `drop`, how far his hips come down in the squat;
   `bend`, the side view's crouch as the view changes (radians: his shin about the ankle, his thigh about the knee,
   his trunk about the hip, from how he kneels); `over`, where his hips stand over the kneeling place from behind
   (his units right of its origin). */
const CLIMB = { arms: 0.9, move: 0.5, off: [0.55, 0.5], side: 0.42, steps: 2, squat: 0.3, kneel: 0.55, roofX: 23.5, drop: 24, bend: [0.9, -0.75, 0], over: 8 };
const smax = (a, b, k) => Math.max(a, b) + k * Math.log1p(Math.exp(-Math.abs(a - b) / k));
const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
const span = (u, a, b) => ease((u - a) / (b - a));
/* (which feet stand where they were put, his left then his right, by the move's own timing: a foot that is on its
   way is not; the checks hold the others to their rung or the roof's line and to where they were put down) */
const planted = (p, l, r) => { p.plant = [l, r]; return p; };
const going = (f) => f > 0 && f < 1;
/* the top of rung i's line (his soles stand on it); below rung 0 the ground */
function soleLine(L, i) { return i < 0 ? 0 : L.rung0 - L.step * i - 0.75; }
/* which foot is a rung higher with his lower foot on rung k (1 his right): the feet go up by turns */
function upOf(k) { return ((k % 2) + 2) % 2 ? 1 : -1; }
/* the hip joints' height over ankle A [x, y, z] with the hip joint at x hx: as high as the leg reaches */
function hipOver(hx, A) { const R = UP.thigh + UP.shin - 0.3, dx = hx - A[0], dz = -8 - A[2]; return A[1] - Math.sqrt(Math.max(0, R * R - dz * dz - dx * dx)); }
/* standing on the ladder with his lower foot on rung k (below rung 0, the ground: his feet on it under his hips) */
function stance(L, k) {
const up = upOf(k), cx = (L.rail[0] + L.rail[1]) / 2, iL = up > 0 ? k : k + 1, iR = up > 0 ? k + 1 : k;
const foot = (i, s) => [cx + 3.4 * s, soleLine(L, i) - UP.sole, i < 0 ? -8 : 0];
const AL = foot(iL, -1), AR = foot(iR, 1);
return { k, up, cx, AL, AR, hy: Math.max(hipOver(cx - 4.8, AL), hipOver(cx + 4.8, AR)) };
}
/* where a fist holds rail i for a hand meant at height y: under the rail's end, and no further from his shoulder S
   than his arm reaches with the elbow a little bent (an arm held straight swings its elbow round too fast as the
   hand moves) */
function onRail(L, i, S, y) {
const [U, F] = UP.arm, dx = L.rail[i] - S[0], r = Math.sqrt(Math.max(0, (U + F - 1.5) * (U + F - 1.5) - 14 * 14 - dx * dx));
return Math.min(S[1] + r, Math.max(L.top + 1, S[1] - r, y));
}
/* the fists of stance s (ladderPose's own heights, the hand on the side of the lower foot higher), held on the rails */
function stanceHands(L, s) {
const p = backPose({ cx: s.cx, hy: s.hy, AL: s.AL, AR: s.AR, rail: L.rail, up: s.up });
const d = s.up > 0 ? LADDER_HANDS : [LADDER_HANDS[1], LADDER_HANDS[0]];
return [onRail(L, 0, p.SL, p.ys - d[0]), onRail(L, 1, p.SR, p.ys - d[1])];
}
/* climbing at c: c -3 standing at the ladder's foot facing it, his arms at his sides; -3 to -2 his arms rise to the
   rails; from -2 (both feet on the ground) each whole number more is one move: the lower foot goes up two rungs
   (out from the ladder and in again) with the hand on its other side first and the hand on its own side after, then
   his hips rise onto it. Down the ladder is the same, backward. The fists slide on the rails and never leave them. */
function climbPose(L, c, br) {
if (c <= -2) {
const s = stance(L, -2), hd = stanceHands(L, s), k = Math.min(1, Math.max(0, -2 - c));
return planted(backPose({ cx: s.cx, hy: s.hy, AL: s.AL, AR: s.AR, rail: L.rail, up: s.up, hands: hd, let: [k, k], br }), true, true);
}
const k = Math.floor(c), u = c - k, A = stance(L, k), B = stance(L, Math.min(k + 1, 9)), hA = stanceHands(L, A), hB = stanceHands(L, B);
if (!(u > 0) || k >= 9) return planted(backPose({ cx: A.cx, hy: A.hy, AL: A.AL, AR: A.AR, rail: L.rail, up: A.up, hands: (ys, SL, SR) => [onRail(L, 0, SL, hA[0]), onRail(L, 1, SR, hA[1])], br }), true, true);
/* the lower foot is his left when his right is higher */
const left = A.up > 0, fu = span(u, 0.08, 0.55), out = Math.sin(Math.PI * fu);
const lift = (a, b) => { const P = lerp3(a, b, fu); return [P[0], P[1] - 1.5 * out, P[2] - 5 * out]; };
const AL = left ? lift(A.AL, B.AL) : A.AL, AR = left ? A.AR : lift(A.AR, B.AR);
const hy = A.hy + (B.hy - A.hy) * span(u, 0.45, 1);
const first = span(u, 0, 0.5), then = span(u, 0.45, 1), eL = left ? then : first, eR = left ? first : then;
return planted(backPose({ cx: A.cx, hy, AL, AR, rail: L.rail, up: A.up, br,
hands: (ys, SL, SR) => [onRail(L, 0, SL, hA[0] + (hB[0] - hA[0]) * eL), onRail(L, 1, SR, hA[1] + (hB[1] - hA[1]) * eR)] }), !(left && going(fu)), !(!left && going(fu)));
}
/* THE TOP, tt seconds after he stands with his left foot on rung 9 and his right on rung 10 (the highest his arms
   still reach the rails' ends from): his right foot steps up and across onto the roof's line, his right hand letting
   go; his left foot after it, his left hand letting go as he rises onto the roof; side steps along the roof's line
   to over his kneeling place; his knees bend; and from the side he comes down on his knees into `aim`, the pose the
   film has worked out for its kneeling man this frame (MAN.roofPose; none: his plain kneeling pose), his last frame
   that pose exactly. Returns { view: 'back', p } (a pose of backPose, in the house's units) or { view: 'kneel', p }
   (a pose of roofPose's kind, in his kneeling units). */
function topPose(L, at, tt, aim, br) {
const C = CLIMB, s9 = stance(L, 9), h9 = stanceHands(L, s9), yA = at[1] - 1 - UP.sole;
const xR = s9.cx + C.roofX, RF = [xR, yA, -8], LF = [xR - 6.8, yA, -8], xK = at[0] + C.over;
const stand = (cx, AL, AR) => smax(hipOver(cx - 4.8, AL), hipOver(cx + 4.8, AR), 0.6);
const hold = (yL, yR) => (ys, SL, SR) => [onRail(L, 0, SL, yL), onRail(L, 1, SR, yR)];
let t = tt;
if (t < C.off[0]) {
/* his right foot up and across onto the roof; his hips lean a little toward it; his right hand lets go */
const u = t / C.off[0], fu = span(u, 0, 0.85), out = Math.sin(Math.PI * fu), cx = s9.cx + 4 * ease(u);
const P = lerp3(s9.AR, RF, fu), AR = [P[0], P[1] - 3 * out, P[2] - 3 * out];
return { view: 'back', p: planted(backPose({ cx, hy: smax(hipOver(cx - 4.8, s9.AL), hipOver(cx + 4.8, AR), 0.6), AL: s9.AL, AR, rail: L.rail, hands: hold(h9[0], h9[1]), let: [0, span(u, 0.15, 0.75)], br }), true, !going(fu)) };
}
t -= C.off[0];
const hRoof = stand(xR - 3.4, LF, RF);
if (t < C.off[1]) {
/* his left foot after it, his hips rising onto the roof; his left hand lets go as they rise */
const u = t / C.off[1], fu = span(u, 0.15, 0.8), out = Math.sin(Math.PI * fu), cx = s9.cx + 4 + (xR - 3.4 - s9.cx - 4) * ease(u);
const P = lerp3(s9.AL, LF, fu), AL = [P[0], P[1] - 3 * out, P[2] - 3 * out];
/* (the softened max goes hard at both ends, where its two heights are the same: soft there it would lift his hips
   by its own width on the first and last frame, and his knees would jump) */
const h0 = smax(hipOver(s9.cx + 4 - 4.8, s9.AL), hipOver(s9.cx + 4 + 4.8, RF), 0.6), kS = 0.6 * Math.sin(Math.PI * u), hA = h0 + (hRoof - h0) * span(u, 0.1, 1), hB = stand(cx, AL, RF);
const hy = kS > 1e-3 ? smax(hA, hB, kS) : Math.max(hA, hB);
return { view: 'back', p: planted(backPose({ cx, hy, AL, AR: RF, rail: L.rail, hands: hold(h9[0], h9[1]), let: [span(u, 0, 0.4), 1], br }), !going(fu), true) };
}
t -= C.off[1];
const x0 = xR - 3.4, w = (xK - x0) / C.steps;
if (t < C.side * C.steps) {
/* sideways along the roof's line, his right foot first and his left after it to beside it */
const j = Math.floor(t / C.side), u = t / C.side - j, a = x0 + w * j;
const ru = span(u, 0, 0.5), lu = span(u, 0.45, 0.95);
const AR = [a + 3.4 + w * ru, yA - 2.5 * Math.sin(Math.PI * ru), -8], AL = [a - 3.4 + w * lu, yA - 2.5 * Math.sin(Math.PI * lu), -8], cx = a + w * ease(u);
return { view: 'back', p: planted(backPose({ cx, hy: stand(cx, AL, AR), AL, AR, rail: L.rail, let: [1, 1], br }), !going(lu), !going(ru)) };
}
t -= C.side * C.steps;
const AL = [xK - 3.4, yA, -8], AR = [xK + 3.4, yA, -8], hK = stand(xK, AL, AR);
if (t < C.squat) return { view: 'back', p: planted(backPose({ cx: xK, hy: hK + C.drop * ease(t / C.squat), AL, AR, rail: L.rail, let: [1, 1], br }), true, true) };
t -= C.squat;
return { view: 'kneel', p: kneelPose(aim || roofPose({ t: 0 }), ease(Math.min(1, t / C.kneel))) };
}
/* the kneeling-down, seen from the side: the pose `aim` with his shin turned up about his ankle, his thigh about his
   knee and his trunk about his hip by CLIMB.bend, by (1 - e): at e = 1 it is `aim`, every joint (his bones are only
   turned, so they keep their length) */
function kneelPose(aim, e) {
if (e >= 1) return aim;
const b = CLIMB.bend, k = 1 - e, rot = (P, O, a) => { const c = Math.cos(a), s = Math.sin(a), x = P[0] - O[0], y = P[1] - O[1]; return [O[0] + x * c - y * s, O[1] + x * s + y * c]; };
const vr = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
const p = Object.assign({}, aim), up = ['Pv', 'Nb', 'S', 'Sf', 'Np', 'hc', 'G', 'W', 'E', 'Wf', 'Ef'];
const a1 = b[2] * k, a2 = b[1] * k, a3 = b[0] * k;
for (const n of up) p[n] = rot(rot(rot(aim[n], aim.Hp, a1), aim.Kn, a2), aim.An, a3);
p.Hp = rot(rot(aim.Hp, aim.Kn, a2), aim.An, a3);
p.Kn = rot(aim.Kn, aim.An, a3);
const [ux, uy] = vr(aim.ux, aim.uy, a1 + a2 + a3), [fx, fy] = vr(aim.fx, aim.fy, a1 + a2 + a3);
Object.assign(p, { ux, uy, fx, fy, look: aim.look + a1 + a2 + a3, lift: k });
return p;
}
/* THE JOURNEYS (the joins are here; each one's length is from CLIMB's and WALK's numbers): t seconds into
     'ladder'  on the ladder as the picture comes up, his lower foot on rung 6: three moves up, the top, his knees
     'door'    at the wall's foot before the front door, facing right: a walk of 75 (three steps) to the ladder's
               middle, feet together; turned to the ladder on one frame; his arms up, the climb from the ground, the
               top, his knees
     'down'    from his knees on the roof: the way up from the ground backward, then turned on one frame to face the
               front door, standing at the ladder's foot, feet together
   L the ladder (LADDER), at the kneeling place (KNEEL_AT), aim the film's kneeling pose this frame. Returns
   { view: 'side', p, walk } (walkPose's pose in his walk's units: drawn mirrored from walk.x0 when walk.fs is -1),
   { view: 'back', p } or { view: 'kneel', p }, with `dur` the journey's length and `part` the part playing, and
   `turns` the times at which he turns between the side view and the view from behind (see TURN_IN). */
const JOURNEY = { ladder: { from: 6 }, door: { walk: 75 }, down: {} };
function topDur() { const C = CLIMB; return C.off[0] + C.off[1] + C.side * C.steps + C.squat + C.kneel; }
function climbUp(L, at, t, aim, from, br) {
/* (from `from` on the climb, at CLIMB.move a move, to stance 9; then the top) */
const tc = (9 - Math.max(from, -2)) * CLIMB.move, arms = from < -2 ? CLIMB.arms : 0;
if (t < arms) return { view: 'back', p: climbPose(L, -3 + t / CLIMB.arms, br), part: 'arms' };
if (t < arms + tc) return { view: 'back', p: climbPose(L, Math.max(from, -2) + (t - arms) / CLIMB.move, br), part: 'climb' };
const r = topPose(L, at, t - arms - tc, aim, br);
r.part = r.view === 'kneel' ? 'kneel' : 'top';
return r;
}
function journey(name, t, L, at, aim, br) {
t = Math.max(0, t || 0);
const cx = (L.rail[0] + L.rail[1]) / 2, up = CLIMB.arms + 11 * CLIMB.move + topDur();
let r;
if (name === 'ladder') {
const dur = (9 - JOURNEY.ladder.from) * CLIMB.move + topDur();
r = climbUp(L, at, Math.min(t, dur), aim, JOURNEY.ladder.from, br); r.dur = dur;
r.turns = [];
} else if (name === 'door') {
const w = walkPlan(JOURNEY.door.walk), dur = w.dur + up;
if (t < w.dur) r = { view: 'side', p: walkPose(w, t, br), walk: { plan: w, x0: cx - JOURNEY.door.walk, fs: -1 }, part: 'walk' };
else r = climbUp(L, at, Math.min(t, dur) - w.dur, aim, -3, br);
r.dur = dur; r.turns = [w.dur];
} else if (name === 'down') {
/* the way up backward (he rises from the pose the film has him in this frame), then turned to face the door */
const dur = up;
if (t < dur) r = climbUp(L, at, dur - t, aim, -3, br);
else r = { view: 'side', p: walkPose(walkPlan(JOURNEY.door.walk), 0, br), walk: { plan: null, x0: cx, fs: 1 }, part: 'stand' };
if (r.part === 'kneel') r.part = 'rise';
r.dur = dur; r.turns = [dur];
} else if (name === 'in') {
/* the way down, then back along the wall's foot to the front door the way he came up (the door journey's walk turned
   round): the film's way down as an act (see DOWN); not one of JOURNEY's own, which a tool plays by its name */
const d = journey('down', t, L, at, aim, br), w = walkPlan(JOURNEY.door.walk);
r = t < d.dur ? d : { view: 'side', p: walkPose(w, Math.min(t - d.dur, w.dur), br), walk: { plan: w, x0: cx, fs: 1 }, part: 'walk' };
r.dur = d.dur + w.dur; r.turns = d.turns;
} else return null;
return r;
}

/* his back on the ladder, for a pose p (ladderPose): legs and boots, the arms up to the rails, then the attic man's
   trunk and vest at the roof's size, the fists round the rails, and his head last (it is nearer to us than his hands,
   which are at the rails). Lit as the attic man is, from his left; o.flip mirrors his shading when the light is from
   his right */
function upBack(ctx, o) {
const c = o.c, P = o.P, p = o.pose, L = o.light;
const tri = (base, add) => [c(base, add), c(base, add + 0.2), c(base, add + 0.52)];
const sh = (s) => (o.flip ? -s : s) < 0 ? 0 : 0.25;   /* the side away from the light, a tone darker */
/* legs: thigh from the hip, shin to the ankle; the boots' heels and soles on the rungs */
for (const [H, K, A, s] of [[p.HL, p.KL, p.AL, -1], [p.HR, p.KR, p.AR, 1]]) {
limb(ctx, K, A, 4.2, 2.9, L, tri(P.jeans, 0.04 + sh(s)));
ctx.fillStyle = c(P.tire, 0.15 + sh(s)); o.rr(ctx, A[0] - 2.5, A[1] - 2.2, 5, UP.sole + 1.4, 1.6); ctx.fill();
ctx.fillStyle = c([18, 18, 20], sh(s)); o.rr(ctx, A[0] - 2.6, A[1] + UP.sole - 1.3, 5.2, 1.6, 0.6); ctx.fill();
limb(ctx, K, H, 4.6, 6.2, L, tri(P.jeans, 0.02 + sh(s)));
}
/* arms, behind the shoulders as they reach forward and up to the rails */
for (const [S, E, W, s] of [[p.SL, p.EL, p.WL, -1], [p.SR, p.ER, p.WR, 1]]) {
limb(ctx, E, W, 2.4, 2.0, L, tri(P.cap, 0.06 + sh(s)));
limb(ctx, S, E, 3.1, 2.5, L, tri(P.cap, 0.06 + sh(s)));
}
/* the trunk and vest: the attic's shapes, its shoulder line on his, at the roof's size */
const k = UP.back, attic = () => { ctx.translate(p.cx, p.ys); if (o.flip) ctx.scale(-1, 1); ctx.scale(k, k); ctx.translate(-272, -368); };
ctx.save(); attic();
const tp = { SL: [210, 368], SR: [334, 368], hx: 272 + (p.Pv[0] - p.cx) / k, lift: 0 };
ctx.fillStyle = lin(ctx, 200, 0, 345, 0, [c(NAVY_LIT, 0.15), c(P.cap, 0.33), c(P.cap, 0.63)]);
trunkPath(ctx, tp, true); ctx.fill();
vestBack(ctx, o, tp.hx, 0);
ctx.restore();
/* the fists round the rails, wider than a rail so it shows above and below them and the fingers wrap it: the backs of
   the fingers as three darker bands across the rail */
for (const [W, s] of [[p.WL, -1], [p.WR, 1]]) {
ctx.fillStyle = across(ctx, W[0] - 2.4, W[1], W[0] + 2.4, W[1], 2.4, L, tri(P.skin, 0.1 + sh(s)));
ctx.beginPath(); ctx.ellipse(W[0] + 0.5 * s, W[1], 2.5, 2.7, 0, 0, TAU); ctx.fill();
if (p.hold && !p.hold[s < 0 ? 0 : 1]) continue;
ctx.fillStyle = c(P.skin, 0.6 + sh(s));
for (const dy of [-1.15, 0, 1.15]) { o.rr(ctx, W[0] + 0.5 * s - 2.1, W[1] + dy - 0.24, 4.2, 0.48, 0.24); ctx.fill(); }
}
/* the head, nearest to us */
ctx.save(); attic();
headBack(ctx, o, 0);
ctx.restore();
}

/* the top of his cap and the bottom of his soles in his units, for a pose p of his side or of his back (his height) */
function upTop(p) {
if (p.SL) return p.ys + (263.7 - 368) * UP.back;
const c = Math.cos(p.look), s = Math.sin(p.look), x = -1.6 - 0.8, y = -5.2 - 8.6;
return p.Np[1] + s * x + c * y;
}

/* what his pose is made of, after the steps of o.q (for knowing when a kept picture of him is out of date) */
function atticPoseKey(o) { const p = atticPose(o); return p.br.toFixed(4) + ',' + p.sw.toFixed(4); }

return { roof: roof, roofWork: roofWork, WORK: WORK, capTop: capTop, atticBack: atticBack, atticMid: atticMid, atticFront: atticFront, atticPoseKey: atticPoseKey, roofPose: roofPose, roofOutline: roofOutline, atticPose: atticPose, RIG: RIG, HEAD: HEAD,
UP: UP, WALK: WALK, CLIMB: CLIMB, JOURNEY: JOURNEY, upPose: upPose, backPose: backPose, climbPose: climbPose, topPose: topPose, kneelPose: kneelPose, journey: journey, stance: stance, footPt: footPt, bootPt: bootPt, walkPlan: walkPlan, walkHip: walkHip, walkPose: walkPose, doorPose: doorPose, seatPose: seatPose, ladderPose: ladderPose, upSide: upSide, upBack: upBack, upTop: upTop, soleLine: soleLine };
})();

/* ------------------------------------------------------------------
   The light buffer. The dark of a scene is the light it is in, not a veil laid over it. A canvas a quarter of the
   picture's size holds how much light falls where:
   - ambient(a): dark `a` everywhere (0 none, 1 black);
   - add(bmp, m, clip, c): a bitmap from the light kit (_lightBmp), placed by the matrix m (from the bitmap's own
     pixels to the picture's), inside the polygon `clip` if one is given, takes away up to c of the dark;
   - shadow(poly, a): paints dark `a` back inside a polygon, or everywhere without one;
   - shade(poly, a, clip): paints the polygon back toward the ambient dark (a shadow cast by something in a light's
     way: the light goes, the room's own dark stays), inside `clip` if one is given;
   - apply(ctx, dpr): multiplies the picture by it, once.
   A light bitmap may be coloured: a cold light leaves a cold patch, a warm one a warm patch.
   Light is soft, so a quarter of the pixels is plenty, and filling it costs a fraction of a millisecond.
   A dark that is not black (the attic's night blue) is what a multiply alone cannot give: a second canvas of the same
   size holds that colour wherever there is dark, as much of it as there is dark, and apply adds it on. A black dark
   needs none.
   at(x, y) works out the light at one point from the same numbers, without reading a pixel (for the lid's colour).
   A buffer made with `plan` set draws nothing and only keeps the numbers, for at() alone (the page's ground).
   A shape is never cut out with clip(): WebKit cuts a clip's edge differently on the processor and on the graphics
   card, and moves small canvases between the two, so the same frame came out a level apart. So a light kept to a
   shape is filled instead: one along a line as a gradient filling the shape, a round one from a copy of its bitmap
   already cut to the shape (made again only when the shape moves); a shadow kept to a shape is the two shapes'
   common part (both are convex), filled.
   ------------------------------------------------------------------ */
class LightBuf {

constructor(plan) { this.plan = !!plan; this.cuts = new Map(); if (!plan) { this.lit = doc.createElement('canvas'); this.tint = doc.createElement('canvas'); } }

begin(W, H, pw, ph, ink) {
const w = Math.max(1, Math.ceil(pw / 4)), h = Math.max(1, Math.ceil(ph / 4));
if (!this.plan) {
if (this.lit.width !== w || this.lit.height !== h) { this.lit.width = this.tint.width = w; this.lit.height = this.tint.height = h; }
this.lx = this.lx || this.lit.getContext('2d', { alpha: false });
this.tx = this.tx || this.tint.getContext('2d');
}
this.kx = w / W; this.ky = h / H; this.W = W; this.H = H;
this.ink = ink || [0, 0, 0]; this.inked = this.ink[0] + this.ink[1] + this.ink[2] > 0;
this.ops = []; this.A = 0;
return this;
}

_set(x, op, a) { x.setTransform(this.kx, 0, 0, this.ky, 0, 0); x.globalCompositeOperation = op; x.globalAlpha = Math.max(0, Math.min(1, a)); }

_ink(a) { const k = this.ink; return 'rgba(' + k[0] + ',' + k[1] + ',' + k[2] + ',' + Math.max(0, Math.min(1, a)).toFixed(4) + ')'; }

_path(x, pts) { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); }

/* The part of polygon p inside the convex polygon q (both in the same turn), as a polygon. */
static common(p, q) {
let out = p;
const side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
let turn = 0;
for (let i = 0; i < q.length && !turn; i++) turn = Math.sign(side(q[i], q[(i + 1) % q.length], q[(i + 2) % q.length]));
for (let i = 0; i < q.length && out.length; i++) {
const a = q[i], b = q[(i + 1) % q.length], inp = out; out = [];
for (let j = 0; j < inp.length; j++) {
const c = inp[j], d = inp[(j + 1) % inp.length], ic = side(a, b, c) * turn >= 0, id = side(a, b, d) * turn >= 0;
if (ic) out.push(c);
if (ic !== id) { const t = side(a, b, c) / (side(a, b, c) - side(a, b, d)); out.push([c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t]); }
}
}
return out;
}

/* A round light bitmap already cut to the polygon `clip` (given in the picture's places, m maps the bitmap there):
   kept, and made again only when the shape moves in the bitmap. */
_cutBmp(bmp, m, clip) {
const det = m[0] * m[3] - m[1] * m[2], pts = clip.map((p) => { const dx = p[0] - m[4], dy = p[1] - m[5]; return [(m[3] * dx - m[2] * dy) / det, (m[0] * dy - m[1] * dx) / det]; });
const key = pts.map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ');
let c = this.cuts.get(bmp);
if (!c) { c = { cv: doc.createElement('canvas'), key: '' }; c.cv.width = bmp.width; c.cv.height = bmp.height; this.cuts.set(bmp, c); }
if (c.key !== key) {
const x = c.x || (c.x = c.cv.getContext('2d'));
x.globalCompositeOperation = 'copy'; x.drawImage(bmp, 0, 0);
x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; this._path(x, pts); x.fill();
c.key = key;
}
return c.cv;
}

ambient(a) {
this.A = a; this.ops.length = 0;
if (this.plan) return this;
const v = Math.round(255 * (1 - a));
this._set(this.lx, 'source-over', 1); this.lx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; this.lx.fillRect(0, 0, this.W, this.H);
if (this.inked) { this._set(this.tx, 'source-over', 1); this.tx.clearRect(0, 0, this.W, this.H); this.tx.fillStyle = this._ink(a); this.tx.fillRect(0, 0, this.W, this.H); }
return this;
}

add(bmp, m, clip, c) {
if (!(c > 0)) return this;
this.ops.push({ add: true, bmp: bmp, m: m, clip: clip, c: c });
if (this.plan) return this;
let lay;
if (clip && bmp.along) {
/* a light along a line, kept to a shape: its gradient, filling the shape */
const g = (x, rgb) => {
const gr = x.createLinearGradient(m[4] + m[2] * 2, m[5] + m[3] * 2, m[4] + m[0] * bmp.width + m[2] * 2, m[5] + m[1] * bmp.width + m[3] * 2);
for (const st of bmp.stops) gr.addColorStop(st[0], 'rgba(' + rgb.join(',') + ',' + st[1] + ')');
return gr;
};
lay = (x, op, a, rgb) => { this._set(x, op, a); x.fillStyle = g(x, rgb); this._path(x, clip); x.fill(); };
} else {
const src = clip ? this._cutBmp(bmp, m, clip) : bmp;
lay = (x, op, a) => { x.save(); this._set(x, op, a); x.transform(m[0], m[1], m[2], m[3], m[4], m[5]); x.drawImage(src, 0, 0); x.restore(); };
}
lay(this.lx, 'lighter', c, (bmp.rgb || [255, 255, 255]).map(Math.round));
/* the dark's colour goes where the dark goes */
if (this.inked && this.A > 0) lay(this.tx, 'destination-out', c / this.A, [0, 0, 0]);
return this;
}

shadow(poly, a) {
if (!(a > 0)) return this;
this.ops.push({ poly: poly, a: a });
if (this.plan) return this;
const fill = (x, style) => { this._set(x, 'source-over', 1); x.fillStyle = style; if (poly) { this._path(x, poly); x.fill(); } else x.fillRect(0, 0, this.W, this.H); };
fill(this.lx, 'rgba(0,0,0,' + Math.min(1, a).toFixed(4) + ')');
if (this.inked) fill(this.tx, this._ink(a));
return this;
}

shade(poly, a, clip) {
if (!(a > 0)) return this;
a = Math.min(1, a);
this.ops.push({ poly: poly, a: a, back: true, clip: clip });
if (this.plan) return this;
const v = Math.round(255 * (1 - this.A));
if (clip) poly = LightBuf.common(poly, clip);
if (poly.length < 3) return this;
const fill = (x, op, style) => { this._set(x, op, 1); x.fillStyle = style; this._path(x, poly); x.fill(); };
fill(this.lx, 'source-over', 'rgba(' + v + ',' + v + ',' + v + ',' + a.toFixed(4) + ')');
/* the dark's colour: as much of it taken away as the light was, and the ambient's own laid back */
if (this.inked) { fill(this.tx, 'destination-out', 'rgba(0,0,0,' + a.toFixed(4) + ')'); fill(this.tx, 'lighter', this._ink(this.A * a)); }
return this;
}

apply(ctx, dpr) {
ctx.save();
ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(this.lit, 0, 0, this.W, this.H);
if (this.inked) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(this.tint, 0, 0, this.W, this.H); }
ctx.restore();
}

/* The light at (x, y), as [how much of the picture's colour passes, in red, green and blue, how much of the dark's
   colour lies on it]. */
at(x, y) {
const A = this.A, m = [1 - A, 1 - A, 1 - A];
let d = A;
for (let i = 0; i < this.ops.length; i++) {
const o = this.ops[i];
if (o.add) {
if (o.clip && !inPoly(o.clip, x, y)) continue;
const M = o.m, det = M[0] * M[3] - M[1] * M[2], dx = x - M[4], dy = y - M[5];
const s = LightBuf.shape(o.bmp, (M[3] * dx - M[2] * dy) / det, (M[0] * dy - M[1] * dx) / det), k = o.bmp.rgb || [255, 255, 255];
for (let j = 0; j < 3; j++) m[j] = Math.min(1, m[j] + o.c * s * Math.round(k[j]) / 255);
if (A > 0) d *= 1 - Math.min(1, o.c / A) * s;
} else {
if (o.poly && !inPoly(o.poly, x, y)) continue;
if (o.clip && !inPoly(o.clip, x, y)) continue;
const a = Math.min(1, o.a);
for (let j = 0; j < 3; j++) m[j] = o.back ? m[j] * (1 - a) + (1 - A) * a : m[j] * (1 - a);
d = o.back ? d * (1 - a) + A * a : d * (1 - a) + a;
}
}
return [m, d];
}

/* How strong a light bitmap is at its own pixel (u, v), from its stops: what its gradient was drawn from. */
static shape(bmp, u, v) {
const st = bmp.stops, h = bmp.width / 2;
const r = bmp.along ? u / bmp.width : Math.hypot(u - h, v - h) / h;
if (r <= st[0][0]) return st[0][1];
for (let i = 1; i < st.length; i++) if (r <= st[i][0]) { const a = st[i - 1], b = st[i]; return a[1] + (b[1] - a[1]) * (r - a[0]) / (b[0] - a[0]); }
return st[st.length - 1][1];
}
}

/* ------------------------------------------------------------------
   The film's cards, behind one small interface. A scene hands each card's
   state for the frame to put(); end() shows what was put and hides the
   rest; pt() says where a point of a card lies on the screen, so a string
   meets its card whichever renderer draws it. (See "The film's cards as
   objects" in the manual.)
   ------------------------------------------------------------------ */

/* The canvas renderer: each card is drawn into the film's picture at once, flat, as the cards were always drawn. */
class CanvasCards {
constructor(film) { this.f = film; this.ctx = null; this.page = false; }
begin(ctx) { this.ctx = ctx; }
put(st) {
const f = this.f, ctx = this.ctx, at = { cx: st.cx, cy: st.cy, k: st.k }, cs = st.cs;
if (!ctx) return;
if (st.kind === 'say') { f._sayDraw(ctx, st.box, st.x, st.y, st.op, 1, cs, st.t, { from: at, said: st.said, sign: st.sign, kick: st.kick, beat: st.beat }); return; }
if (st.kind === 'cal') {
/* (on its way out of the tablet: flat, by the plane of its first three corners) */
if (st.q4) { const q = st.q4; ctx.save(); ctx.transform((q[1][0] - q[0][0]) / st.w, (q[1][1] - q[0][1]) / st.w, (q[3][0] - q[0][0]) / st.h, (q[3][1] - q[0][1]) / st.h, q[0][0], q[0][1]); f._calDraw(ctx, Object.assign({}, st, { mini: true })); ctx.restore(); return; }
f._calDraw(ctx, st); return;
}
if (st.kind === 'cap') { ctx.save(); ctx.globalAlpha = Math.min(1, st.op); f._icon(ctx, 'cal', st.cx, st.cy, 11 * cs * st.k); ctx.restore(); return; }
if (st.kind === 'photo') {
/* the photo: a white print with a soft shadow, its picture inside the border, on its one matrix */
const m = st.m, d = f._dpr || 1;
ctx.save(); ctx.setTransform(d * m[0], d * m[1], d * m[2], d * m[3], d * m[4], d * m[5]); ctx.globalAlpha = Math.min(1, st.op);
ctx.shadowColor = 'rgba(8,12,24,' + (0.5 * st.sho).toFixed(3) + ')'; ctx.shadowBlur = 8 * d; ctx.shadowOffsetY = st.shy * d;
ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, st.w, st.h);
ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
if (f._photo.cv.width) ctx.drawImage(f._photo.cv, st.pb, st.pb, st.w - 2 * st.pb, st.h - 2 * st.pb);
ctx.restore();
return;
}
const h = st.h;
if (st.kind === 'pill' || st.kind === 'booked') {
/* Mia's call: the pill (the ringing call, or Mia's answer and her bars) and the booking, drawn flat */
const ans = st.kind === 'pill' && st.flip >= 0.5, w = st.w * (st.sx == null ? 1 : st.sx), hh = h * (st.sy == null ? 1 : st.sy);
f._chip(ctx, st.x, st.y, w, hh, st.op, 1, st.kind === 'booked' ? Math.min(20 * cs, hh / 2) : null, false, { cx: at.cx - (st.w - w) / 2 * at.k, cy: at.cy, k: at.k });
ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#1D1D1F';
if (st.kind === 'booked') {
/* (narrowing to the capsule as the job leaves: the disc and the note fade, the time moves to its middle) */
const n = Math.max(0, Math.min(1, st.cap || 0)), fd = Math.max(0, 1 - 2 * n), a0 = ctx.globalAlpha;
ctx.globalAlpha = a0 * fd;
if (fd > 0) f._icon(ctx, st.tick >= 1 ? 'check' : 'cal', 31 * cs, hh / 2, 17 * cs);
ctx.globalAlpha = a0;
ctx.font = '700 ' + (15.5 * cs) + 'px ' + f._FONT; ctx.fillText(st.title, 58 * cs + (14 - 58) * cs * n, hh / 2 - 9.5 * cs * (1 - n));
ctx.globalAlpha = a0 * fd;
ctx.fillStyle = '#424245'; ctx.font = '500 ' + (13.5 * cs) + 'px ' + f._FONT; if (fd > 0) ctx.fillText(st.note, 58 * cs, hh / 2 + 10.5 * cs);
ctx.globalAlpha = a0;
} else {
f._icon(ctx, ans ? 'check' : 'phone', h / 2, h / 2, 15 * cs);
ctx.font = '600 ' + (15 * cs) + 'px ' + f._FONT; ctx.fillText(ans ? f._call.answered : f._call.ring, h / 2 + 22 * cs, h / 2 + 0.5);
if (ans) for (let k = 0; k < 5; k++) { const hh = 14 * cs * st.bars[k]; f._rr(ctx, w - (46 - k * 6.4) * cs, h / 2 - hh / 2, 3 * cs, hh, 1.5 * cs); ctx.fill(); }
}
ctx.restore();
return;
}
f._chip(ctx, st.x, st.y, st.w, h, st.op, 1, 20 * cs, false, at);
/* the photo's place at the left, its picture once it has landed, and the check landing on its corner */
ctx.fillStyle = '#E4E7EC'; f._rr(ctx, 11 * cs, h / 2 - 18 * cs, 48 * cs, 36 * cs, 4 * cs); ctx.fill();
if (st.thumb && f._photo.th.width) { ctx.save(); f._rr(ctx, 11 * cs, h / 2 - 18 * cs, 48 * cs, 36 * cs, 4 * cs); ctx.clip(); ctx.drawImage(f._photo.th, 11 * cs, h / 2 - 18 * cs, 48 * cs, 36 * cs); ctx.restore(); }
const b = Math.max(0, Math.min(1, st.badge == null ? 1 : st.badge)), e = 1 - Math.pow(1 - b, 3);
if (b > 0) {
ctx.save(); ctx.globalAlpha *= Math.min(1, 2 * b); ctx.translate(52 * cs, 47 * cs); ctx.scale(1 + 0.8 * (1 - e), 1 + 0.8 * (1 - e));
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, 12 * cs, 0, 6.2832); ctx.fill();
f._icon(ctx, 'check', 0, 0, 10 * cs);
ctx.restore();
}
ctx.fillStyle = '#1D1D1F'; ctx.font = '700 ' + (15.5 * cs) + 'px ' + f._FONT; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
ctx.fillText(st.title, 69 * cs, h / 2 - 9.5 * cs);
ctx.fillStyle = '#424245'; ctx.font = '500 ' + (13.5 * cs) + 'px ' + f._FONT;
ctx.fillText(st.note, 69 * cs, h / 2 + 10.5 * cs);
ctx.restore();
}
end() {}
pt(st, u, v) { return st.L ? [st.cx + st.L[0] * u + st.L[2] * v, st.cy + st.L[1] * u + st.L[3] * v] : [st.cx + u * st.k, st.cy + v * st.k]; }
}

/* The page renderer: each card is a page element in a layer beside the canvas, inside the film's pinned box, so it
   moves with the picture in the same frame. Each card is built once, from the page's own words, one span a word;
   in a frame only transforms and opacities are written (and a class when a word is said or a card shows or goes),
   never anything read back from the page. The layer holds the one perspective and its vanishing point (the middle
   of the free part of the screen), written only when the screen's size changes: Safari draws a perspective written
   inside a card's own transform wrongly, though it reports it right. */
class PageCards {
constructor(film, box, say, filed) {
this.f = film; this.page = true; this.now = {}; this.cards = {}; this.cs = -1;
const el = this.el = doc.createElement('div');
el.className = 'film-cards'; el.setAttribute('aria-hidden', 'true');
el.style.fontFamily = film._FONT;
box.appendChild(el);
const mk = (tag, cls, parent) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
const MIC = '<svg viewBox="0 0 32 32"><rect x="13.28" y="7.68" width="5.44" height="10.56" rx="2.72"/><path d="M22.01 16.59A6.08 6.08 0 0 1 9.99 16.59M16 21.76V24.96" fill="none" stroke-width="2.72" stroke-linecap="round"/></svg>';
const CHECK = '<svg viewBox="0 0 34 34"><path d="M9.86 17.68L15.3 23.12L24.82 11.56" fill="none" stroke-width="2.89" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PHONE = '<svg viewBox="0 0 32 32"><path stroke="none" d="M11.6 8.4c.6-.6 1.5-.6 2 0l2.1 2.2c.5.5.6 1.3.1 1.9l-1.2 1.4c.9 1.8 2.3 3.3 4.1 4.2l1.4-1.2c.6-.5 1.4-.4 1.9.1l2.2 2.1c.6.5.6 1.4 0 2l-1.3 1.3c-.9.9-2.2 1.2-3.4.8-4.3-1.6-7.6-4.9-9.2-9.2-.4-1.2-.1-2.5.8-3.4z"/></svg>';
const CAL = '<svg viewBox="0 0 34 34"><rect x="9.2" y="10.2" width="15.6" height="14.3" rx="2.4" fill="none" stroke-width="2.9"/><path d="M9.2 15H24.8" fill="none" stroke-width="2.9"/></svg>';
const card = (key, glass) => {
const c = { key: key, el: mk('div', 'fc ' + (glass ? 'fc-glass' : 'fc-paper')), last: {}, on: false };
mk('i', 'fc-sh', c.el); mk('i', 'fc-edge', c.el);
c.face = mk('div', 'fc-face', c.el);
c.sh = c.el.firstChild; c.edge = c.sh.nextSibling;
return c;
};
/* a line's words in a card (into o): the speaker's name with its three dots, then one span a word */
const line = (c, o, l) => {
const txt = o.txt = mk('span', 'fc-txt', c.face);
const lab = mk('b', 'fc-label', txt);
lab.appendChild(doc.createTextNode(l.label));
const dots = mk('i', 'fc-dots', lab);
o.dots = [mk('i', '', dots), mk('i', '', dots), mk('i', '', dots)];
const ws = o.words = mk('span', 'fc-words', txt);
o.w = [];
const words = l.text.split(/\s+/).filter(Boolean);
for (let w = 0; w < words.length; w++) {
if (w) ws.appendChild(doc.createTextNode(' '));
const s = mk('span', 'w', ws); s.textContent = words[w]; o.w.push(s);
}
o.br = doc.createElement('br');
return o;
};
/* the people's words first, then Spex's, then the result: later elements lie over earlier ones, nearest last */
const order = say.map((l, i) => i).filter((i) => TALK_ASK.indexOf(i) < 0).sort((a, b) => (say[a].who === 'spex') - (say[b].who === 'spex') || a - b);
for (const i of order) {
const l = say[i], glass = l.who === 'spex', c = card('talk.pop' + i, glass);
const sign = mk('i', 'fc-sign', c.face);
if (glass) { c.bars = []; for (let b = 0; b < 4; b++) c.bars.push(mk('i', 'fc-bar', sign)); }
else { sign.innerHTML = MIC; c.ring = mk('i', 'fc-ring', c.face); }
line(c, c, l);
this.cards[c.key] = c; el.appendChild(c.el);
}
/* his lines while the photo is marked: one card, each line its own set of words laid over the others; only the
   line being said shows, the one before it fading as it goes (see _talkCards) */
const ask = TALK_ASK.filter((i) => say[i]);
if (ask.length) {
const c = card('talk.ask', false);
mk('i', 'fc-sign', c.face).innerHTML = MIC; c.ring = mk('i', 'fc-ring', c.face);
c.sets = ask.map((i) => line(c, {}, say[i]));
this.cards[c.key] = c; el.appendChild(c.el);
}
if (filed) {
const c = card('talk.pop6', false);
c.el.classList.add('fc-filed');
/* the photo's place, then the check that lands on its corner as the photo arrives */
c.thumb = mk('i', 'fc-thumb', c.face); c.thumb.appendChild(film._photo.th);
c.badge = mk('i', 'fc-sign', c.face); c.badge.innerHTML = CHECK;
const txt = c.txt = mk('span', 'fc-txt', c.face);
mk('b', 'fc-title', txt).textContent = filed[0];
mk('span', 'fc-note', txt).textContent = filed[1];
this.cards[c.key] = c; el.appendChild(c.el);
/* the photo: a paper print around its own small canvas, nearest of all as it flies into the card */
const ph = card('talk.photo', false);
ph.el.classList.add('fc-photo'); ph.face.appendChild(film._photo.cv);
this.cards[ph.key] = ph; el.appendChild(ph.el);
}
/* Mia's call: the caller's words on paper (the handset in their disc), Mia's on glass (her voice's bars), the pill
   that hangs from the phone and the booking's result; later elements lie over earlier ones */
const call = film._call;
if (call) {
for (const i of [0, 2, 1, 3]) {
const l = call.say[i], glass = l.who === 'mia', c = card('call.pop' + i, glass);
const sign = mk('i', 'fc-sign', c.face);
if (glass) { c.bars = []; for (let b = 0; b < 4; b++) c.bars.push(mk('i', 'fc-bar', sign)); }
else { sign.innerHTML = PHONE; c.ring = mk('i', 'fc-ring', c.face); }
line(c, c, l);
this.cards[c.key] = c; el.appendChild(c.el);
}
/* the pill: its body (shadow, edge, face) springs in width, what is on it (fg) does not stretch: the disc with the
   handset and the tick, the two lines of words, and five voice bars at its right end */
const p = card('call.pill', false);
p.el.classList.add('fc-pill');
const fg = mk('i', 'fc-fg', p.el);
p.ring = mk('i', 'fc-ring', fg);
const disc = mk('i', 'fc-sign', fg);
p.hs = mk('i', 'fc-ico', disc); p.hs.innerHTML = PHONE;
p.tk = mk('i', 'fc-ico', disc); p.tk.innerHTML = CHECK;
p.t0 = mk('b', 'fc-ptxt', fg); p.t0.textContent = call.ring;
p.t1 = mk('b', 'fc-ptxt', fg); p.t1.textContent = call.answered;
p.pb = []; for (let b = 0; b < 5; b++) p.pb.push(mk('i', 'fc-pbar', fg));
this.cards[p.key] = p; el.appendChild(p.el);
/* the result: the calendar in its disc, the time and the note, and the tick that draws itself on the disc's corner
   (two strokes, each grown from its start) */
const r = card('call.booked', false);
r.el.classList.add('fc-booked');
r.sg = mk('i', 'fc-sign', r.face); r.sg.innerHTML = CAL;
const rt = r.txt = mk('span', 'fc-txt', r.face);
mk('b', 'fc-title', rt).textContent = call.booked[0];
r.nt = mk('span', 'fc-note', rt); r.nt.textContent = call.booked[1];
r.tick = mk('i', 'fc-tick', r.face);
r.arms = [mk('i', '', r.tick), mk('i', '', r.tick)];
this.cards[r.key] = r; el.appendChild(r.el);
}
/* The office: the calendar (its title, the count's digits in a window that rolls on, and three lines in a window of
   their own, each its time and the tag of the door it came in through), the two requests on paper (the envelope, the
   form), the two replies on glass (the paper plane), and the capsule that carries a job into the calendar */
const desk = film._desk;
if (desk) {
const MAIL = '<svg viewBox="0 0 32 32"><rect x="8" y="10.4" width="16" height="11.2" rx="1.92" fill="none" stroke-width="2.72"/><path d="M8.96 11.84L16 17.28L23.04 11.84" fill="none" stroke-width="2.72" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const FORM = '<svg viewBox="0 0 32 32"><rect x="8.32" y="9.28" width="15.36" height="13.44" rx="2.24" fill="none" stroke-width="2.72"/><path d="M8.32 13.44H23.68M12.16 16.96H19.84" fill="none" stroke-width="2.72" stroke-linecap="round"/><rect x="11.84" y="19.2" width="4.8" height="1.6" rx="0.8" stroke="none"/></svg>';
const SENT = '<svg viewBox="0 0 32 32"><path stroke="none" d="M7.68 15.36L24 8.64L17.6 24.32L14.72 17.92Z"/><path d="M14.72 17.92L22.72 9.92" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/></svg>';
const cal = card('desk.cal', false);
cal.el.classList.add('fc-cal');
mk('i', 'fc-sign', cal.face).innerHTML = CAL;
mk('b', 'fc-ctitle', cal.face).textContent = desk.title;
const cnt = mk('span', 'fc-count', cal.face);
cal.dg = mk('span', 'fc-dg', cnt); cal.dgs = mk('span', 'fc-dgs', cal.dg);
for (let n = 1; n <= 3; n++) mk('span', '', cal.dgs).textContent = String(n);
cnt.appendChild(doc.createTextNode(' ' + desk.count));
const rows = mk('span', 'fc-rows', cal.face);
cal.slots = [0, 1, 2].map((i) => { const e = mk('span', 'fc-slot', rows); e.style.top = 'calc(' + i * 34 + 'px * var(--cs))'; return e; });
cal.rows = desk.rows.slice(0, 3).map((r, i) => {
const e = mk('span', 'fc-row', rows);
e.style.top = 'calc(' + i * 34 + 'px * var(--cs))';
mk('b', 'fc-when', e).textContent = r.when;
const tg = mk('span', 'fc-tag', e); tg.textContent = r.from;
return { el: e, tag: tg };
});
this.cards[cal.key] = cal; el.appendChild(cal.el);
for (const i of [0, 2, 1, 3]) {
const l = desk.say[i], glass = l.who === 'biz', c = card('desk.pop' + i, glass);
c.sg = mk('i', 'fc-sign', c.face);
c.sg.innerHTML = glass ? SENT : l.who === 'form' ? FORM : MAIL;
line(c, c, l);
this.cards[c.key] = c; el.appendChild(c.el);
}
const cap = card('desk.cap', false);
cap.el.classList.add('fc-cap');
mk('i', 'fc-sign', cap.face).innerHTML = CAL;
this.cards[cap.key] = cap; el.appendChild(cap.el);
}
for (const k in this.cards) {
const c = this.cards[k];
c.dim = mk('i', 'fc-dim', c.face); c.lit = mk('i', 'fc-lit', c.face); c.sheen = mk('i', 'fc-sheen', c.face);
}
}
begin() { this.now = {}; }
put(st) { this.now[st.key] = st; }
pt(st, u, v) {
const P = st.P, sc = st.k, D = Math.PI / 180;
let x = u * sc, y = v * sc, z = 0, c = Math.cos(st.rz * D), s = Math.sin(st.rz * D), t;
if (st.L) { x = st.L[0] * u + st.L[2] * v; y = st.L[1] * u + st.L[3] * v; } else { t = x * c - y * s; y = x * s + y * c; x = t; }
c = Math.cos(st.rx * D); s = Math.sin(st.rx * D); t = y * c - z * s; z = y * s + z * c; y = t;
c = Math.cos(st.ry * D); s = Math.sin(st.ry * D); t = x * c + z * s; z = -x * s + z * c; x = t;
x += st.cx - st.ox; y += st.cy - st.oy;
const q = P / (P - z);
return [st.ox + x * q, st.oy + y * q];
}
end() {
for (const k in this.cards) {
const c = this.cards[k], st = this.now[k], on = !!st && st.op > 0.004;
if (on !== c.on) { c.on = on; c.el.classList.toggle('on', on); }
if (on) this._write(c, st);
}
}
/* one card's state into its element; each value is written only when it has changed. A card's middle stays in the
   picture's plane, where the layout put it (its depth is drawn by its shadow, its sway and its order, not by its
   size), so only its turn is seen in perspective: an engine that draws no perspective still puts it in its place. */
_write(c, st) {
const L = c.last, n2 = (v) => Math.round(v * 100) / 100, set = (e, name, v) => { if (L[name] !== v) { L[name] = v; e.style[name.split('.')[1]] = v; } };
const cs = n2(st.cs);
if (cs !== this.cs) { this.cs = cs; this.el.style.setProperty('--cs', cs); }
/* the card's size and its rows: only when the screen's size or the fonts have changed (a kept measure is new) */
const geo = st.w + 'x' + st.h + (st.boxes ? '|' + st.boxes.map((b) => b.cuts[0].length + '/' + b.rows.length).join(',') : st.box ? '|' + st.box.cuts[0].length + '|' + st.box.rows.length : '');
if (L.geo !== geo) {
L.geo = geo;
c.el.style.width = st.w + 'px'; c.el.style.height = st.h + 'px';
if (st.pb != null) c.el.style.setProperty('--pb', st.pb + 'px');
if (c.w) {
const two = st.box.rows.length > 1;
c.el.classList.toggle('two', two);
if (two) c.words.insertBefore(c.br, c.w[st.box.cuts[0].length]); else if (c.br.parentNode) c.br.parentNode.removeChild(c.br);
}
/* a card of several lines: each line broken as its own, its name and words in the card's middle when it has one
   row (the card is as tall as its longest line) */
if (c.sets) for (let j = 0; j < c.sets.length; j++) {
const o = c.sets[j], b = st.boxes[j], two = b.rows.length > 1;
if (two) o.words.insertBefore(o.br, o.w[b.cuts[0].length]); else if (o.br.parentNode) o.br.parentNode.removeChild(o.br);
o.txt.style.top = n2(two ? 6.5 * st.cs : st.h / 2 - 19.5 * st.cs) + 'px';
}
}
if (st.kind === 'photo') {
/* the photo: one 2D matrix for its place, size and turn (a 4 decimal scale, whole hundredths of a px) */
const m = st.m, n4 = (v) => Math.round(v * 10000) / 10000;
set(c.el, 'el.transform', 'matrix(' + n4(m[0]) + ',' + n4(m[1]) + ',' + n4(m[2]) + ',' + n4(m[3]) + ',' + n2(m[4]) + ',' + n2(m[5]) + ')');
set(c.el, 'el.opacity', String(n2(Math.min(1, st.op))));
if (L.over !== st.over) { L.over = st.over; c.el.classList.toggle('over', st.over); }
set(c.sh, 'sh.transform', 'translate(' + n2(st.shx) + 'px,' + n2(st.shy) + 'px)');
set(c.sh, 'sh.opacity', String(n2(st.sho)));
set(c.dim, 'dim.opacity', String(n2(1 - st.level)));
return;
}
if (c.thumb) {
/* the "filed" card: its picture once the photo has landed, and its check landing with it (from 1.8 times its size) */
const full = !!st.thumb;
if (L.full !== full) { L.full = full; c.thumb.classList.toggle('full', full); }
const b = Math.max(0, Math.min(1, st.badge == null ? 1 : st.badge)), e = 1 - Math.pow(1 - b, 3);
set(c.badge, 'badge.transform', 'scale(' + n2(1 + 0.8 * (1 - e)) + ')');
set(c.badge, 'badge.opacity', String(n2(Math.min(1, 2 * b))));
}
const P = st.P, view = P + '|' + n2(st.ox) + '|' + n2(st.oy);
if (view !== this.view) { this.view = view; this.el.style.perspective = P + 'px'; this.el.style.perspectiveOrigin = n2(st.ox) + 'px ' + n2(st.oy) + 'px'; }
/* (a card on a way of its own, as the calendar out of the tablet: its flat shape a matrix of its own in place of
   its turn and size, its lean coming with it) */
if (st.L) set(c.el, 'el.transform', 'translate3d(' + n2(st.cx) + 'px,' + n2(st.cy) + 'px,0) rotateY(' + n2(st.ry) + 'deg) rotateX(' + n2(st.rx) + 'deg) matrix(' + st.L.map((v) => +v.toPrecision(6)).join(',') + ',0,0) translate(' + n2(-st.w / 2) + 'px,' + n2(-st.h / 2) + 'px)');
else set(c.el, 'el.transform', 'translate3d(' + n2(st.cx) + 'px,' + n2(st.cy) + 'px,0) rotateY(' + n2(st.ry) + 'deg) rotateX(' + n2(st.rx) + 'deg) rotateZ(' + n2(st.rz) + 'deg) scale(' + Math.round(st.k * 10000) / 10000 + ') translate(' + n2(-st.w / 2) + 'px,' + n2(-st.h / 2) + 'px)');
set(c.el, 'el.opacity', String(n2(Math.min(1, st.op))));
/* (the pill's body is as wide as the pill is now: its width by a scale from its left end, sx) */
/* (and the result's, narrowing to the capsule as the job leaves: its height too, sy) */
const sx = st.sx == null ? 1 : Math.round(st.sx * 1000) / 1000, sy = st.sy == null ? null : Math.round(st.sy * 1000) / 1000;
set(c.sh, 'sh.transform', 'translate(' + n2(st.shx) + 'px,' + n2(st.shy) + 'px) scale(' + (st.sx == null ? n2(st.shk) : n2(st.shk * sx) + ',' + n2(st.shk * (sy == null ? 1 : sy))) + ')');
if (st.sx != null) { const sc = sy == null ? 'scaleX(' + sx + ')' : 'scale(' + sx + ',' + sy + ')'; set(c.face, 'face.transform', sc); set(c.edge, 'edge.transform', 'translateY(' + n2(5 * st.cs) + 'px) ' + sc); }
set(c.sh, 'sh.opacity', String(n2(st.sho)));
set(c.dim, 'dim.opacity', String(n2(1 - st.level)));
set(c.lit, 'lit.opacity', String(n2(st.lit)));
set(c.sheen, 'sheen.opacity', st.sheen >= 0 ? '1' : '0');
if (st.sheen >= 0) set(c.sheen, 'sheen.transform', 'translateX(' + Math.round(st.sheen * 2000) / 10 + '%)');
if (st.kind === 'pill') {
/* the handset turns into the tick (each squeezed to nothing and opened out, so no frame shows both), and wiggles
   with the ring; one line of words gives way to the other; the bars stand in steps of 1/16 */
const fl = Math.max(0, Math.min(1, st.flip)), hq = Math.max(0, 1 - 2 * fl), tq = Math.max(0, 2 * fl - 1);
set(c.hs, 'hs.transform', 'rotate(' + Math.round(st.wig || 0) + 'deg) scaleX(' + n2(hq) + ')');
set(c.tk, 'tk.transform', 'scaleX(' + n2(tq) + ')');
set(c.t0, 't0.opacity', String(n2(hq)));
set(c.t1, 't1.opacity', String(n2(tq)));
for (let i = 0; i < 5; i++) { set(c.pb[i], 'pb' + i + '.transform', 'scaleY(' + Math.round(st.bars[i] * 16) / 16 + ')'); set(c.pb[i], 'pb' + i + '.opacity', String(n2(tq))); }
const lk = Math.round((st.listen || 0) * 16) / 16;
set(c.ring, 'ring.opacity', String(n2(0.35 * lk)));
set(c.ring, 'ring.transform', 'scale(' + n2((17.5 + 3.5 * (1 - lk)) / 21) + ')');
return;
}
if (c.arms) {
/* the tick: the short stroke in its first 40%, the long one after, the badge landing as it starts */
const k = Math.max(0, Math.min(1, st.tick == null ? 1 : st.tick)), b = Math.min(1, k / 0.25), e = 1 - Math.pow(1 - b, 3);
/* as the job leaves, the disc, the note and the tick fade in the first half of the narrowing; the time keeps its
   size (the body's two scales undone on it) and moves to the capsule's middle, 14 px from its left end */
const n = Math.max(0, Math.min(1, st.cap || 0)), fd = Math.max(0, 1 - 2 * n), ys = sy == null ? 1 : sy;
const L0 = 58 * cs, T0 = 11.5 * cs, lx = L0 + (14 * cs - L0) * n, ty = T0 + (st.h / 2 - 10 * cs - T0) * n;
set(c.txt, 'txt.transform', n > 0 ? 'translate(' + n2(lx / sx - L0) + 'px,' + n2((ty - st.h / 2) / ys + st.h / 2 - T0) + 'px) scale(' + Math.round(10000 / sx) / 10000 + ',' + Math.round(10000 / ys) / 10000 + ')' : 'none');
set(c.nt, 'nt.opacity', String(n2(fd)));
set(c.sg, 'sg.opacity', String(n2(fd)));
set(c.tick, 'tick.opacity', String(n2(b * fd)));
set(c.tick, 'tick.transform', 'scale(' + n2(1 + 0.6 * (1 - e)) + ')');
set(c.arms[0], 'arm0.transform', 'rotate(45deg) scaleX(' + n2(Math.min(1, k / 0.4)) + ')');
set(c.arms[1], 'arm1.transform', 'rotate(-50.5deg) scaleX(' + n2(Math.max(0, (k - 0.4) / 0.6)) + ')');
return;
}
if (c.rows) {
/* the calendar: each line comes in from the right inside its window, its tag black while it is the newest and
   pulsing with the three doors; the count's digits roll on in theirs, and pop */
/* on a short screen the lines stand closer than the 34 the page lays them out at (see _office) */
const dh = (st.rowH || 34 * cs) - 34 * cs;
for (let i = 0; i < 3; i++) {
const r = c.rows[i], p = Math.max(0, Math.min(1, st.rows[i]));
/* (the first line slides up into its window from the window's foot as the calendar comes out of the tablet) */
const lift = i === 0 && st.up0 != null ? (1 - st.up0) * (st.nShow || 3) * (st.rowH || 34 * cs) : 0;
set(c.slots[i], 'sl' + i + '.transform', 'translateY(' + n2(i * dh) + 'px)');
if (st.slot) {
/* (the smallest phones: the line's place in the card's window, the older ones fading as they go up and out) */
const sl = st.slot[i];
set(c.slots[i], 'sl' + i + '.opacity', i < st.nShow ? '1' : '0');
set(r.el, 'r' + i + '.transform', 'translate(' + n2((1 - p) * st.w * 0.6) + 'px,' + n2(sl * st.rowH - i * 34 * cs + dh / 2 + lift) + 'px)');
set(r.el, 'r' + i + '.opacity', String(n2(p * Math.max(0, Math.min(1, 1 + sl)))));
} else {
if (L['sl' + i + '.opacity'] != null) set(c.slots[i], 'sl' + i + '.opacity', '1');
set(r.el, 'r' + i + '.transform', 'translate(' + n2((1 - p) * st.w * 0.6) + 'px,' + n2(i * dh + dh / 2 + lift) + 'px)');
set(r.el, 'r' + i + '.opacity', String(n2(p)));
}
if (L['fr' + i] !== !!st.fresh[i]) { L['fr' + i] = !!st.fresh[i]; r.tag.classList.toggle('fresh', !!st.fresh[i]); }
set(r.tag, 'tg' + i + '.transform', 'scale(' + n2(st.tags[i]) + ')');
}
set(c.dgs, 'dgs.transform', 'translateY(' + n2(-(st.dg - 1) * 17 * cs) + 'px)');
set(c.dg, 'dg.transform', 'scale(' + n2(st.pop) + ')');
return;
}
if (c.sg && st.sgn) set(c.sg, 'sg.transform', 'rotate(' + Math.round(st.sgn[0]) + 'deg) scale(' + n2(st.sgn[1]) + ')');
if (!c.w && !c.sets) return;
/* the line it shows: its own, or of several the one being said (the one before going first, then the new one
   coming in) */
const o = c.sets ? c.sets[st.line] : c;
if (c.sets) for (let j = 0; j < c.sets.length; j++) set(c.sets[j].txt, 'set' + j + '.opacity', j === st.line ? String(n2(st.inA)) : j === st.prev ? String(n2(st.fade)) : '0');
/* the words said so far (all of them when nothing is being said) */
const said = st.said == null ? o.w.length : st.said;
if (L['said' + st.line] !== said) { L['said' + st.line] = said; for (let i = 0; i < o.w.length; i++) o.w[i].classList.toggle('on', i < said); }
/* the speaker's sign: Spex's bars kick at each word, his microphone's ring pulses, and three dots after the name
   flick while the other one speaks (in steps of 1/16, so a still sign writes nothing) */
const kq = Math.round((st.kick || 0) * 16) / 16, b = st.beat || 0, speak = st.sign === 'speak', listen = st.sign === 'listen';
const sk = st.sign + '|' + (speak || listen ? kq + '|' + b : '');
if (L.sign === sk) return;
L.sign = sk;
if (c.bars) for (let i = 0; i < 4; i++) c.bars[i].style.transform = 'scaleY(' + n2((speak ? 4 + 12 * kq * (0.45 + 0.55 * Math.abs(Math.sin(b * 2.3 + i * 1.7))) : [5, 8, 6, 4][i]) / 16) + ')';
if (c.ring) { const on = speak && kq > 0.01; c.ring.style.opacity = on ? String(n2(0.35 * kq)) : '0'; c.ring.style.transform = 'scale(' + n2((17.5 + 3.5 * (1 - kq)) / 21) + ')'; }
o.dots[0].parentNode.style.opacity = listen ? '1' : '0';
for (let i = 0; i < 3; i++) o.dots[i].style.opacity = listen ? String(n2(0.4 + 0.5 * (b % 3 === i ? kq : 0))) : '0';
}
}

/* ------------------------------------------------------------------
   The film. One day drawn in code, from the first call to the finished
   report. Scrolling moves the time of day. On phones it fills the
   screen behind the page; on wide screens it plays in a window.
   ------------------------------------------------------------------ */
class Film {

constructor(cv) {
this._cv = cv; this._box = cv.parentNode; this._ctx = null;
this._raf = 0; this._lastT = -1; this._lastDraw = 0; this._lastHk = null; this._isOff = false;
this._geo = null; this._geoAt = 0; this._geoKey = ''; this._geoSig = ''; this._scn = [];
this._tops = { 1: 353, 2: 376, 3: 325, 4: 315 }; this._heroB0 = 430; this._heroY = 430;
this._V = 0; this._Hs = 0; this._end = Infinity; this._isWide = false;
this._talkU = 0; this._lastTalk = -1; this._talkLive = [];
/* The words the film shows are written in the page (index.html), so the people and programs that can't see
   the film read the same words. Each spoken or written line is marked data-who, with the words in a <q>. */
const lines = (root) => {
const out = [], ps = root.querySelectorAll('[data-who]');
for (let i = 0; i < ps.length; i++) {
const q = ps[i].querySelector('q');
out.push({ who: ps[i].getAttribute('data-who'), label: ps[i].getAttribute('data-label') || '', text: (q ? q.textContent : ps[i].textContent).trim() });
}
return out;
};
/* The conversation in the Spex scene ([data-talk]). */
this._say = []; this._filed = null;
const talk = doc.querySelector('[data-talk]');
if (talk) {
this._say = lines(talk);
this._talkWords = this._say.map((l) => this._wordTimes(l.text));
if (talk.getAttribute('data-filed')) this._filed = [talk.getAttribute('data-filed'), talk.getAttribute('data-filed-note') || ''];
/* the caption Spex writes on the photo */
this._caption = talk.getAttribute('data-caption') || '';
}
/* The phone call in Mia's scene ([data-call]): what the caller asks and Mia answers, twice over, and the
   words on the small cards before and after. */
this._call = null; this._callU = 0; this._lastCall = -1; this._callLive = []; this._callBoxes = [];
const call = doc.querySelector('[data-call]');
if (call) {
const say = lines(call);
if (say.length >= 4) {
this._call = { say: say, ring: call.getAttribute('data-ring') || '', answered: call.getAttribute('data-answered') || '', booked: [call.getAttribute('data-booked') || '', call.getAttribute('data-booked-note') || ''] };
this._callWords = say.map((l) => this._wordTimes(l.text));
}
}
/* The Spex Business scene's words ([data-desk]): two requests with their replies, and the three lines of
   the calendar. */
this._desk = null; this._deskU = 0; this._lastDesk = -1; this._deskLive = []; this._deskBoxes = []; this._deskNow = null; this._deskWords = [];
const desk = doc.querySelector('[data-desk]');
if (desk) {
const say = lines(desk), rows = [];
const rs = desk.querySelectorAll('[data-row]');
for (let i = 0; i < rs.length; i++) rows.push({ when: rs[i].getAttribute('data-when') || '', from: rs[i].getAttribute('data-from') || '' });
if (say.length >= 4 && rows.length >= 3) {
this._desk = { say: say, rows: rows, title: desk.getAttribute('data-cal') || '', count: desk.getAttribute('data-count') || '' };
this._deskWords = say.map((l) => this._wordTimes(l.text));
}
}
/* what an iPhone's Safari shows behind its own bars (see _bars) */
this._story = doc.querySelector('[data-story]'); this._groundOn = null; this._underOn = null;
/* The lid: the strip pinned to the top edge of a phone's screen, from which Safari colours its own top bar
   (see _bars). On an iPhone only: every browser there is Safari underneath, and no other browser reads it. */
this._lid = doc.querySelector('[data-lid]'); this._lidOn = null; this._topCol = '';
this._lidUse = !!this._lid && /iP(hone|od)/.test(navigator.userAgent || '');
if (this._lidUse) doc.documentElement.classList.add('lid-on');
this._groundCol = ''; this._marks = null;
this._mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
this._wide = window.matchMedia ? window.matchMedia(WIDE_Q) : null;
this._fine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;
this._life = 0; this._lastFk = -1;
this._initFilm();
/* the attic's photo and its copy in the "filed" card: two small canvases (see _photoPic) */
this._photo = { cv: doc.createElement('canvas'), th: doc.createElement('canvas'), base: doc.createElement('canvas'), key: '', tkey: '', bkey: '' };
/* the attic's cards: page elements, or the canvas (CARDS); the other scenes draw theirs on the canvas */
this._cards = CARDS === 'page' ? new PageCards(this, this._box, this._say, this._filed) : new CanvasCards(this);
this._sheens = {};
}

/* The loop. One frame is asked for at a time, and the next one only while the film is on the screen. Once the story
   has scrolled away (on a phone: the white sheet covers the film) the loop stops; whatever can change what the page
   shows wakes it again (wake): scrolling, a new window size, the tab or the page coming back, "reduce motion" being
   switched, the layout moving. */
start() {
if (this._loop) return;
this._loop = (stamp) => {
this._raf = 0;
let more = true;
try { more = this._tick(stamp); } catch (e) { if (!this._warned) { this._warned = true; console.error(e); } }
if (more) this.wake();
};
const wake = () => this.wake();
window.addEventListener('scroll', wake, { passive: true });
/* a touch or a pointer move brings the picture's life back (see _lifeT) */
const stir = () => { this._stir = true; this.wake(); };
['pointerdown', 'pointermove', 'touchstart'].forEach((n) => window.addEventListener(n, stir, { passive: true }));
/* a wheel's notch or a key that scrolls in steps: the listeners only note that one came, and the film's frame does the
   rest (see _filmScroll); a trackpad's small steps are not marked */
window.addEventListener('wheel', (e) => { if (e.deltaMode !== 0 || Math.abs(e.deltaY) >= GLIDE.notch) { this._notch = true; this.wake(); } }, { passive: true });
window.addEventListener('keydown', (e) => { if (JUMP_KEYS[e.key] || (e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown'))) { this._jumpKey = true; this.wake(); } else if (GLIDE_KEYS[e.key]) { this._notch = true; this.wake(); } }, { passive: true });
/* a mouse's place over the window, and its leaving it: stored as they come, for the film's frame (see _pointerStep) */
window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { this._ptrX = e.clientX; this._ptrY = e.clientY; this._ptrIn = true; } }, { passive: true });
doc.documentElement.addEventListener('mouseleave', () => { this._ptrIn = false; this.wake(); });
window.addEventListener('resize', wake);
/* a tab or a page that comes back gets a fresh frame, whatever became of the one that was asked for before it left */
const back = () => { if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; } this.wake(); };
doc.addEventListener('visibilitychange', back);
window.addEventListener('pageshow', back);
[this._mq, this._wide].forEach((q) => { if (q && q.addEventListener) q.addEventListener('change', wake); else if (q && q.addListener) q.addListener(wake); });
this._sndInit();
/* Where the sections and cards sit is read again only when one of them changes size (a stylesheet or a font that
   arrives late, a new window size), and in the frame right after: reading it all the time costs every frame, and
   reading it now and then let the picture catch up with the words a while later, in one hop. */
if (window.ResizeObserver) {
this._ro = new ResizeObserver(() => { this._geoDirty = true; this.wake(); });
this._ro.observe(doc.documentElement);
/* a section's own blocks too: the hero keeps its height while its words grow, and the promise only moves down */
doc.querySelectorAll('[data-scene], [data-scene] > *, [data-card], [data-hero-end], [data-svh], [data-story], [data-sheet]').forEach((el) => this._ro.observe(el));
}
this.wake();
}

/* Asks for a frame, if none is on its way. */
wake() {
if (!this._raf && this._loop) this._raf = requestAnimationFrame(this._loop);
}

/* For the tools and the checks.
   settle(): whatever is on its way is in its finished place now, a one-off moment that is playing is over, and the
   picture is drawn again before this returns. It is then the very picture of this place reached in one jump.
   rest(): a promise that is kept once the film has taken up the page as it now stands and nothing is on its way any
   more (the card has landed, the flash is over). */
settle() {
this._settle = true;
this._frame(this._now == null ? 0 : this._now);
return this;
}

rest() {
return new Promise((kept) => { (this._resting || (this._resting = [])).push(kept); this.wake(); });
}

/* The end of a frame: whoever waits for the film to be at rest is told, once nothing is on its way. */
_done(more) {
if (this._resting && !this._moving && !this._opening && !(DOOR_ACT && this._act && !this._act.done) && !this._picsWaiting()) { const w = this._resting; this._resting = null; for (let i = 0; i < w.length; i++) w[i](); }
return more;
}

/* ---- the film's one clock ----
   Everything in the film that takes time reads ONE clock, and reads it here: the moments below, what moves by itself
   in the picture (wind, voices, dust), and how often the film draws. Nothing in the film asks the browser for the
   time in any other way.
   - A visitor's page: the clock is the time stamp the browser hands to each frame.
   - A tool can hand the film a clock of its own BEFORE the page's scripts run:
       window.__inspyxClock = { now: function () { return ms; }, mode: 'step' or 'hold', pose: { flash: 0.08 } }
     mode 'step' (the recorder): the film moves on by exactly the time between two readings, however long or short;
       a frame with the same reading as the one before changes nothing.
     mode 'hold' (the picture tools): time stands still, and everything is in its finished place at every frame, so
       a place on the page has one picture. A one-off moment shows only if `pose` names it, at that many seconds
       into it (the flash is at its brightest from 0.035 to 0.12).
     `pace: true` with mode 'step' lets the pixel budget's meter read the stepped clock's gaps as a visitor's frame
       gaps (a tool slows the machine by stepping it further between frames); without it a tool's clock is never
       metered, so a tool's picture is drawn at the budget's start.
   - The safety net, for a tool that knows nothing of this and only pins the frames' time stamp: with no clock
     object, a stamp that has never moved, or the same stamp three frames in a row, means "held". A browser never
     hands out the same stamp twice. */
_tick(stamp) {
const c = window.__inspyxClock, own = !!(c && typeof c.now === 'function');
const now = own ? c.now() : stamp;
this._mode = own ? (c.mode === 'hold' ? 'hold' : 'step') : 'live';
this._posed = (own && c.pose) || null;
this._paced = own && c.mode === 'step' && !!c.pace;
this._same = this._now != null && now === this._now ? (this._same || 0) + 1 : 0;
return this._frame(now);
}

_still() {
return !!(this._mq && this._mq.matches);
}

/* ---- moments that play by themselves ----
   Scrolling decides WHICH moment of a scene has been reached. The moment itself then plays in its own time, by the
   film's clock, the same for a slow thumb, a flick or a mouse wheel: a card lands, a light comes on, the flash fires.
   Three small pieces do it: _on (has the scroll reached this moment?), _to (a value that goes to its target like a
   weight on a spring) and _shot (something that happens once and takes its own time).
   Nothing plays, and everything is simply in its finished place, while this._snap is set: with "reduce motion" on,
   while the clock is held (the picture tools), after a long gap (a tab left in the background), after a jump of
   most of a screen (a link, a reload part-way down the page) and when a tool asks for it (settle). */

/* Has the scroll reached this moment? On once u passes `at`, and off again only a little lower, so that a finger
   resting on the line cannot make a card flutter (`give`, in the same units as u, says how much lower; 0.012 if it
   is not given). While things simply land finished there is no such memory: a place on the page then has one
   picture, whichever way it was reached. */
_on(key, u, at, give) {
const G = this._gates || (this._gates = {});
const is = G[key] === true && !this._snap ? u >= at - (give == null ? 0.012 : give) : u >= at;
G[key] = is;
return is;
}

/* A value on a spring: it goes to `target` in its own time. w is how quick it is (higher is quicker), z how much it is
   damped: at 1 it comes to rest without passing the target, below 1 it passes it a little and comes back.
   The step is worked out exactly for the time that has passed, so it is the same motion at 30, 60 or 120 frames a
   second. A value nobody asked for in the frame before (its scene was off the screen) is simply at its target. */
_to(key, target, w, z) {
const S = this._springs || (this._springs = {}), fc = this._fc;
let p = S[key];
if (!p) { S[key] = { x: target, v: 0, at: fc }; return target; }
if (p.at === fc) return p.x;
const stale = fc - p.at > 1;
p.at = fc;
if (this._snap || stale) { p.x = target; p.v = 0; return target; }
this._step(p, target, w, z, this._dt);
return p.x;
}

/* One exact step of a spring over dt seconds (see _to). */
_step(p, target, w, z, dt) {
const x0 = p.x - target, v0 = p.v;
if (x0 === 0 && v0 === 0) return;
if (z < 1) {
const wd = w * Math.sqrt(1 - z * z), e = Math.exp(-z * w * dt), co = Math.cos(wd * dt), si = Math.sin(wd * dt);
p.x = target + e * (x0 * co + (v0 + z * w * x0) / wd * si);
p.v = e * (v0 * co - (w * w * x0 + z * w * v0) / wd * si);
} else {
const e = Math.exp(-w * dt), b = v0 + w * x0;
p.x = target + e * (x0 + b * dt);
p.v = e * (v0 - b * w * dt);
}
if (Math.abs(p.x - target) < 0.0015 && Math.abs(p.v) < 0.02) { p.x = target; p.v = 0; } else this._moving = true;
}

/* A card of one of the three conversations. The scene says whether the scroll has reached the card, and whether a
   later card has replaced it; the card is wanted if it is reached and not replaced, and the scene lays its cards
   out from what is wanted, never from what happens to be showing, so a card never jumps when the one before it
   has finished going.
   - A wanted card comes in its turn: TURN ms after the card before it in the same `group` came or went, so a
     flick across several moments gives a short cascade into the right end state.
   - A card no longer wanted goes at once: on its no-bounce spring if it had landed (or the scroll went back up),
     and simply gone if a later card replaced it before it had landed, so a flick never leaves a pile of
     half-arrived cards.
   - A card the scroll keeps on the line does not flutter: _on's small margin decides that.
   - `at` (optional, ms on the film's clock): when the scene's own clock made the card due or no longer wanted, for
     a card that comes on a cue between two frames; without it, the frame before.
   Returns [p, a]: how far it has come (with the small bounce of its landing) and how much of it is left as it
   goes. Its motion starts at the frame before, where the scroll got to it, as a spring's does: so it is the same
   motion at any number of frames a second, also for a card that waits for its turn. */
_come(key, reached, replaced, group, at) {
const C = this._comes || (this._comes = {}), S = this._springs || (this._springs = {}), fc = this._fc, now = this._now || 0;
const g = C[group] || (C[group] = { t: -1e9 }), want = !!reached && !replaced, ak = key + '.a';
let c = C[key];
if (c && c.at === fc) return c.r;
const stale = !c || fc - c.at > 1;
if (!c) c = C[key] = {};
c.at = fc;
const t0 = now - this._dt * 1000, set = (k, x) => { S[k] = { x: x, v: 0, at: fc }; return S[k]; };
/* while things land finished, and for a card nobody asked for in the frame before, it is simply as it should be */
if (this._snap || stale) {
if (this._snap) g.t = -1e9;
c.in = want; c.due = null;
set(key, want ? 1 : 0); set(ak, want ? 1 : 0);
return (c.r = [S[key].x, S[ak].x]);
}
if (want && !c.in) {
if (c.due == null) { c.due = Math.max(at == null ? t0 : at, g.t + TURN); g.t = c.due; }
if (now >= c.due) {
c.in = true;
/* a card on its way out comes back from where it is; one that was gone starts its landing at its turn */
if (!(S[ak] && S[ak].x > 0)) { set(ak, 1); this._step(set(key, 0), 1, 26, 0.72, (now - c.due) / 1000); }
} else this._moving = true;
} else if (!want) {
c.due = null;
if (c.in) {
const gone = at == null ? t0 : Math.min(now, at);
c.in = false; g.t = Math.max(g.t, gone);
if (replaced && S[key] && S[key].x < 0.97) { set(key, 0); set(ak, 0); }
/* it starts going at the time it stopped being wanted, also when that fell between two frames */
else if (S[ak] && S[ak].x > 0) { const q = S[ak]; q.at = fc; this._step(q, 0, 30, 1, (now - gone) / 1000); }
}
}
const a = this._to(ak, c.in ? 1 : 0, 30, 1);
const p = a > 0 ? this._to(key, 1, 26, 0.72) : set(key, 0).x;
return (c.r = [p, a]);
}

/* Where a card sits, px from the top of the screen: it moves to a new place in its own time (when a card above it
   has gone, or the screen has changed size), and starts where it belongs. y null keeps it where it is (a card on its
   way out). Kept in hundreds of px on the spring, so that it comes to rest within a fraction of a px. */
_place(key, y, shows) {
const S = this._springs || (this._springs = {}), q = S[key];
if (!shows || !q || !q.shown) { const x = y == null ? (q ? q.x : 0) : y / 100; S[key] = { x: x, v: 0, at: this._fc, shown: !!shows }; return x * 100; }
return 100 * this._to(key, y == null ? q.x : y / 100, 24, 1);
}

/* Something that happens once and takes its own time, like the flash. It starts as the scroll passes `at` going down
   the page, never on the way back up, never while things land finished (this._snap, which also ends one that is
   playing), never while the page flies past (RUSH), and not again within `rest` seconds; moments that name the same
   `group` share that rest, so two of them never go off on top of each other.
   Returns the seconds since it started while it plays (for `life` seconds), and -1 otherwise.
   For a picture of it, a tool's clock can name it in its `pose`, by its whole name or the part after the dot. */
_shot(key, u, at, life, rest, group) {
const O = this._shots || (this._shots = {}), now = (this._now || 0) / 1000;
let p = O[key];
if (!p) p = O[key] = { u: u, t0: -1e9 };
const g = group ? O[group] || (O[group] = { t0: -1e9 }) : p;
if (this._snap) p.t0 = -1e9;
else if (p.u < at && u >= at && now - g.t0 > rest && Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) < RUSH * this._vh) p.t0 = g.t0 = now;
p.u = u;
const pose = this._posed;
if (pose) { const at0 = pose[key] != null ? pose[key] : pose[key.slice(key.lastIndexOf('.') + 1)]; if (at0 != null) return at0 < life ? at0 : -1; }
const since = now - p.t0;
if (since >= 0 && since < life) { this._moving = true; return since; }
return -1;
}

/* When each word of a line is said, in seconds from its first word: ONE table per line (`at`), with `last` (its last
   word) and `ends` (the words that end a phrase, at a comma or a full stop). With no voice playing it is paced by
   WORD_S, COMMA_S and STOP_S; with sound on, the recording fills the same table from its own times (_vTable) and adds
   `end`, its last sound, which only a voiced table has (so the silent numbers are worked out as they always were). */
_wordTimes(text) {
const words = text.split(/\s+/).filter(Boolean), at = [], ends = [];
let t = 0;
for (let i = 0; i < words.length; i++) {
at.push(Math.round(t * 1000) / 1000);
t += WORD_S;
if (/[.?!]["\u201D]?$/.test(words[i])) { t += STOP_S; ends.push(i); } else if (/,$/.test(words[i])) { t += COMMA_S; ends.push(i); }
}
return { at: at, last: at.length ? at[at.length - 1] : 0, ends: ends };
}

/* ---- the voices ----
   The recordings of the thirteen spoken lines (the call's four, the attic's nine) are heard only once the visitor has
   asked for sound: sound(true), called from inside the visitor's own tap. Until then nothing of them is asked for, no
   sound system is made, and the film is the silent film to the frame. See "The voices" in the manual.
   this._vo: on (the switch), ac (the sound system), pl (the player, assets/voice/voice.js), asked/data/ready (each
   scene's pack: asked for, arrived, decoded), mode (each scene's tables: 'silent' or 'voice'), now (the line the voice
   has: its scene, moment, card and table), log (what was said: line, start, end, how it ended, the frame). */

/* The one switch. On: makes the sound system inside the caller's tap, sets the audio session to playback where the
   browser has it (so a phone's silent switch does not mute what the visitor asked to hear), and loads the player;
   the packs follow by scene (_voiceStep). Off: silent within 80 ms, and the film is the silent film again from the
   next line. Returns whether sound is on. Any failure leaves the film silent and says off; nothing is retried by
   itself. */
sound(on) {
const V = this._vo || (this._vo = { on: false, ac: null, pl: null, asked: {}, data: {}, ready: {}, mode: { call: 'silent', talk: 'silent' }, now: null, log: [], failed: null, tap: false, words: null });
if (!on) {
if (V.on) { V.on = false; this._vHush('off'); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch (e) { /* none */ } }
this.wake();
return false;
}
if (V.on) return true;
const AC = window.AudioContext || window.webkitAudioContext;
if (!AC) { V.failed = 'no sound system'; return false; }
try {
if (!V.ac) V.ac = new AC();
const p = V.ac.resume();
if (p && p.then) p.then(null, () => this._vFail('the browser would not start the sound'));
} catch (e) { V.failed = 'the browser would not start the sound'; return false; }
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* none */ }
V.on = true; V.failed = null; V.tapAt = (this._now || 0) / 1000;
/* (the scenes the visitor is in at the tap: the one D7 answers) */
V.tap = { call: this._vNear('call', 0), talk: this._vNear('talk', 0) };
/* (a hidden tab draws no frames, so the director cannot see it go: the sound sleeps on the browser's own word) */
if (!V.seen) { V.seen = true; doc.addEventListener('visibilitychange', () => { if (doc.hidden && V.pl) { this._vHush('hidden'); V.slept = true; V.pl.sleep(); } this.wake(); }); }
if (!V.words) V.words = { call: this._callWords, talk: this._talkWords };
if (!V.asked.player) {
V.asked.player = true;
this._vScript('voice.js', () => {
if (!window.__inspyxVoicePlayer) return this._vFail('the player did not load');
V.pl = window.__inspyxVoicePlayer(V.ac);
this.wake();
}, () => this._vFail('the player did not load'));
}
this.wake();
return V.on;
}

/* Whatever fails turns the sound off and leaves the film silent and whole. */
_vFail(why) {
const V = this._vo;
if (!V) return;
V.failed = why; V.asked = { player: !!V.pl }; V.data = {};
if (V.on) { V.on = false; this._vHush('failed'); }
this.wake();
}

/* A script of assets/voice/ asked for by a script tag (the page's security header lets the page run its own scripts,
   not fetch its own files). */
_vScript(name, ok, bad) {
const el = doc.createElement('script');
el.src = '/assets/voice/' + name; el.async = true;
el.onload = ok; el.onerror = bad;
doc.head.appendChild(el);
}

/* Whether the visitor is within `screens` screens of a scene (`call` or `talk`). */
_vNear(sc, screens) {
const a = (this._scn || []).find((x) => x.n === VOICE.scenes[sc]), V = this._V || 800, st = this._lastSt || 0;
return !!a && st + V + screens * V > a.top && st - screens * V < a.top + a.h;
}

/* A line's table of word times from its recording: the times its words start (`at`, from its own first sound), its
   last word, its phrase ends as the page's words have them, and its last sound (`end`). */
_vTable(sc, i, silent) {
const L = this._vo.pl.lines[sc + i];
if (!L || !silent) return silent;
const at = L.words.map((w) => w[0]);
return { at: at, last: at[at.length - 1], ends: silent.ends, end: L.end, line: sc + i };
}

/* The ONE place where a scene's tables change: the plan worked out from them and kept is thrown away with them. */
_setWords(sc, W) {
if (sc === 'call') { this._callWords = W; this._cPlans = {}; } else { this._talkWords = W; this._plan = null; }
}

/* A scene's plan and chain as they stand. */
_vScene(sc) {
const ch = this._chains && this._chains[sc];
if (!ch) return null;
const P = sc === 'call' ? this._callPlan(!this._callRoomy) : this._talkPlan();
return { ch: ch, P: P, away: (sc === 'call' ? CALL_MOMENTS : TALK_MOMENTS).length };
}

/* The newest moment of a scene reached (-1: none; the put-away counts as one). */
_vReached(sc) {
const S = this._vScene(sc);
if (!S) return -1;
let k = -1;
for (let j = 0; j <= S.away; j++) if (S.ch.m[j] && S.ch.m[j].s != null) k = j;
return k;
}

/* No moment of a scene under way (a moment that began on one clock finishes on it). */
_vIdle(sc, n) {
const S = this._vScene(sc);
if (!S) return true;
for (let k = 0; k < S.ch.m.length; k++) { const q = S.ch.m[k]; if (q.s != null && q.s !== -Infinity && !q.skip && S.ch.due(k, S.P[k].end) > n) return false; }
return true;
}

/* A scene takes the other tables: what it had reached stands finished, as a place reached in one jump. */
_vSwap(sc, to) {
const V = this._vo, S = this._vScene(sc);
if (S) for (const q of S.ch.m) if (q.s != null) { q.s = -Infinity; q.h = null; q.w = false; q.skip = false; q.vs = null; }
const W0 = V.words[sc];
this._setWords(sc, to === 'voice' ? W0.map((w, i) => this._vTable(sc, i, w)) : W0);
V.mode[sc] = to;
}

/* When a line said from `say` is over: a voiced one at its last sound, a silent one a word after its last word. */
_lineTo(say, w) {
return w && w.end != null ? say + w.end : say + (w ? w.last : 0) + WORD_S;
}

/* What a voiced line's card shows while it sounds: its words as far as the voice has said them (a word shows VOICE.lead
   before it is heard), its bars as loud as the voice is, and the caller's rings on the stresses of his voice; null
   when the card's words are the film clock's (no voice, or this line not sounding). */
_vSaid(sc, i, now) {
const V = this._vo, c = V && V.now;
if (!c || !V.pl || c.sc !== sc || c.i !== i || c.fate || this._still() || this._held || !V.pl.busy()) return null;
const k = V.pl.clock(c.id);
if (k == null) return null;
if (k + VOICE.lead < c.at[0]) return { said: 0, n: -1 };
let n = 0;
while (n < c.at.length && c.at[n] <= k + VOICE.lead) n++;
return { said: n, n: Math.max(1, n), kick: V.pl.level(c.id), t0: now - k, last: c.last, k: k, peaks: c.peaks };
}

/* The loudness of the line a scene is saying now, 0 to 1; null when none of its lines sounds. */
_vLevel(sc) {
const V = this._vo, c = V && V.now;
if (!c || !V.pl || c.sc !== sc || this._still() || this._held || !V.pl.busy()) return null;
return V.pl.level(c.id);
}

/* The stresses of a line: the peaks of its loudness curve (50 a second), a quarter second apart at least. */
_vPeaks(L) {
const d = L.loud, out = [];
for (let i = 1; i + 1 < d.length; i++) {
const v = d.charCodeAt(i) - 48;
if (v >= 6 && v >= d.charCodeAt(i - 1) - 48 && v > d.charCodeAt(i + 1) - 48 && (!out.length || i / 50 - out[out.length - 1] >= 0.25)) out.push(i / 50);
}
return out;
}

/* The voice ends the line it has: the log says when and how (`whole`, `finish`, `dip`, `now`, `off`, `hidden`...) and
   how much of it was left unsaid. */
_vEnded(c, how) {
const V = this._vo, pl = V.pl, end = pl.cur && pl.cur.id === c.id ? pl.cur.end : pl.t();
const e = c.log;
if (e && e.ended == null) { e.ended = Math.round(((this._now || 0) / 1000 + (end - pl.t())) * 1000) / 1000; e.how = how; e.left = Math.round(Math.max(0, c.t0 + c.len - end) * 1000) / 1000; }
V.now = null;
}

/* Silences whatever sounds (within 80 ms). */
_vHush(why) {
const V = this._vo;
if (!V || !V.pl) return;
if (V.now) { V.pl.hush(); this._vEnded(V.now, why); }
V.queue = null;
}

/* THE DIRECTOR, once a frame before the draw (rules D1 to D9 of the design, as the manual has them). */
_voiceStep(now, st) {
const V = this._vo, n = now / 1000;
this._vBusy = false;
if (!V) return;
/* the packs: the scene the visitor is in, and a scene within VOICE.near screens, each by its own script tag */
if (V.on) for (const sc of ['call', 'talk']) {
if (!V.asked[sc] && this._vNear(sc, VOICE.near)) {
V.asked[sc] = true;
this._vScript(sc + '.js', () => { const p = window.__inspyxVoice && window.__inspyxVoice[sc]; if (!p) return this._vFail('a pack did not load'); V.data[sc] = p; this.wake(); }, () => this._vFail('a pack did not load'));
}
}
const pl = V.pl;
if (!pl) return;
/* (a recorder steps the film's clock: the voice then keeps the film's time and makes no sound, so what is laid under
   the picture afterwards from the log is where the film said it) */
if (this._mode === 'step' && !pl.mute) pl.virtual(() => (this._now || 0) / 1000);
for (const sc of ['call', 'talk']) if (V.data[sc] && !V.ready[sc] && !V.adding) {
V.adding = true;
pl.add(V.data[sc], (err) => { V.adding = false; if (err) return this._vFail('a pack would not decode'); V.ready[sc] = true; this.wake(); });
}
/* each scene's tables: the recording's while sound is on and its pack decoded, today's otherwise; they change only
   when no moment of the scene is under way, except at the tap that switched sound on (D7, below) */
for (const sc of ['call', 'talk']) {
const want = V.on && V.ready[sc] ? 'voice' : 'silent';
if (want === V.mode[sc]) continue;
if (want === 'voice' && V.tap && V.tap[sc] && n - V.tapAt < 3 && this._vNear(sc, 0)) { V.tap = null; this._vSwap(sc, want); this._vReplay(sc, n); continue; }
if (this._vIdle(sc, n)) this._vSwap(sc, want);
}
/* the line the voice has: over, or ended by the scroll (D3, D4, D5) */
let c = V.now;
if (c && !pl.busy()) { this._vEnded(c, c.fate || (pl.cur && pl.cur.cut) || 'whole'); c = null; }
const hid = doc.hidden, gone = !V.on || hid || this._isOff || this._held;
if (c && gone) { pl.hush(); this._vEnded(c, !V.on ? 'off' : hid ? 'hidden' : this._isOff ? 'sheet' : 'held'); c = null; }
/* (a hidden tab or the film gone under the white sheet: the sound system sleeps; back, it wakes, and a browser that
   will not wake it turns the sound off) */
const sleep = V.on && (hid || this._isOff);
if (sleep && !V.slept) { V.slept = true; pl.sleep(); }
else if (!sleep && V.slept) { V.slept = false; if (V.on) pl.wake((ok) => { if (!ok) this._vFail('the browser would not wake the sound'); }); }
if (gone || sleep) return;
const S = { call: this._vScene('call'), talk: this._vScene('talk') };
if (c && !c.still) {
const sc = S[c.sc], q = sc && sc.ch.m[c.k];
if (!q || q.s == null || q.s === -Infinity) { pl.cut(c.id, 'now'); c.fate = 'now'; }
else if (!c.fate && ((q.h != null && n >= q.h) || q.skip || sc.ch.m.some((p, j) => j > c.k && p.s != null && p.s <= n))) this._vYield(c);
else if (!c.fate) {
/* (the moment follows the voice: its cues are counted from where the line really is, heard) */
const k = pl.clock(c.id);
q.s = Math.max(q.s, n - c.cd.say - Math.max(0, k == null ? 0 : k));
}
}
if (this._still()) this._vStill(S, n);
else this._vStart(S, n);
this._vBusy = pl.busy();
if (this._vBusy) this._moving = true;
}

/* R10: the voice gives way. The line finishes if VOICE.finish or less of it is left, else it ends with the word being
   said (the player's 'dip'); the next line may start VOICE.gap after it is silent. */
_vYield(c) {
const pl = this._vo.pl, k = pl.clock(c.id) || 0, left = c.len - k;
if (left <= VOICE.finish) c.fate = 'finish';
else { pl.cut(c.id, 'dip'); c.fate = 'dip'; }
this._vo.free = pl.free() + VOICE.gap;
}

/* D1, D2, D3: the newest moment's next line starts when its card's first word is due, at the voice's exact time. */
_vStart(S, n) {
const V = this._vo, pl = V.pl;
let best = null;
/* (for the checks: a line that is due and waits, for the voice to be free or the page to slow) */
V.due = null;
for (const sc of ['call', 'talk']) {
const Z = S[sc];
if (!Z || V.mode[sc] !== 'voice') continue;
/* (only the newest moment reached speaks; a moment with a newer one reached, the put-away included, is flown past) */
let top = -1;
for (let j = 0; j <= Z.away; j++) if (Z.ch.m[j] && Z.ch.m[j].s != null) top = j;
for (let k = 0; k < Z.away; k++) {
const q = Z.ch.m[k];
if (q.s == null) { q.vs = null; continue; }
if (q.s === -Infinity || q.skip || (q.h != null && n >= q.h) || k < top) continue;
for (const cd of Z.P[k].cards) {
if (typeof cd.i !== 'number' || (q.vs && q.vs[cd.i]) || !pl.has(sc + cd.i)) continue;
const d = Z.ch.due(k, cd.say);
if (!(d <= n + 0.03)) continue;
/* (an older moment's line that has not started is dropped: only the newest moment speaks) */
if (best && (best.sc !== sc || best.k !== k)) (best.q.vs || (best.q.vs = {}))[best.cd.i] = 'dropped';
best = { sc: sc, k: k, q: q, cd: cd, d: d };
break;
}
}
}
if (!best) return;
const id = best.sc + best.cd.i, c = V.now, fast = Math.abs(this._speed || 0) >= VOICE.fast;
/* the voice still has a line: it gives way to the newer one, which waits for it, its card showing no word yet */
if (pl.busy() || (V.free && pl.t() < V.free)) {
if (c && !c.fate && (c.sc !== best.sc || c.k !== best.k)) this._vYield(c);
best.q.s = Math.max(best.q.s, n - best.cd.say);
V.due = id;
return;
}
V.free = 0;
/* too late for it (the voice could not take it within VOICE.late of its due time): it is dropped, and the card says
   its words at the film's own pace */
if (best.d < n - VOICE.late) { (best.q.vs || (best.q.vs = {}))[best.cd.i] = 'late'; return; }
/* (the page moving fast, or the attic's cards not drawn yet on the way in through the vent: the line waits, its
   card showing no word yet) */
if (fast || (best.sc === 'talk' && this._talkShown === false)) { best.q.s = Math.max(best.q.s, n - best.cd.say); V.due = id; return; }
const when = pl.t() + Math.max(0, best.d - n), r = pl.say(id, when);
if (!r) return;
(best.q.vs || (best.q.vs = {}))[best.cd.i] = 'said';
const L = pl.lines[id], W = (best.sc === 'call' ? this._callWords : this._talkWords)[best.cd.i];
const log = { line: id, scene: best.sc, moment: best.k, start: Math.round((n + (when - pl.t())) * 1000) / 1000, due: Math.round(best.d * 1000) / 1000, fc: this._fc, speed: Math.round(this._speed || 0), ended: null, how: null, left: null };
V.log.push(log);
if (V.log.length > 200) V.log.shift();
V.now = { id: id, sc: best.sc, k: best.k, i: best.cd.i, cd: best.cd, t0: when, len: L.len, at: W.at, last: W.last, peaks: this._vPeaks(L), log: log, fate: null };
}

/* D7: sound switched on in mid-scene: the newest moment reached is played again from its start, on the voice, so the
   tap is answered at once. */
_vReplay(sc, n) {
const Z = this._vScene(sc);
if (!Z || this._still() || this._held) return;
/* (a scene flown past to its put-away since the tap is not said again) */
const k = this._vReached(sc);
if (k < 0 || k >= Z.away || !Z.P[k].cards.some((cd) => typeof cd.i === 'number')) return;
if (Math.abs(this._speed || 0) >= VOICE.fast) return;
const q = Z.ch.m[k];
q.s = n; q.h = null; q.w = false; q.skip = false; q.xh = 0; q.fast = false; q.vs = null;
}

/* D8: with motion off a still's lines are said once each, in order, as its still is reached, all its words shown;
   the answer VOICE.answer after the question's last sound. */
_vStill(S, n) {
const V = this._vo, pl = V.pl;
for (const sc of ['call', 'talk']) {
const Z = S[sc];
if (!Z || V.mode[sc] !== 'voice') continue;
let k = -1;
for (let j = 0; j < Z.away; j++) if (Z.ch.m[j].s != null) k = j;
const was = V.stillAt && V.stillAt[sc];
if (k === was) continue;
(V.stillAt || (V.stillAt = {}))[sc] = k;
if (k < 0 || (was != null && k < was)) { if (V.now && V.now.sc === sc) { pl.cut(V.now.id, 'now'); V.now.fate = 'now'; } continue; }
const ids = Z.P[k].cards.filter((cd) => typeof cd.i === 'number' && pl.has(sc + cd.i)).map((cd) => cd.i);
if (V.now && pl.busy()) pl.cut(V.now.id, 'now');
let at = Math.max(pl.t(), pl.free());
for (const i of ids) {
const r = pl.say(sc + i, at);
if (!r) break;
const log = { line: sc + i, scene: sc, moment: k, start: Math.round((n + at - pl.t()) * 1000) / 1000, due: null, fc: this._fc, speed: 0, ended: null, how: null, left: null, still: true };
if (V.now && V.now.log && V.now.log.ended == null) { V.now.log.ended = Math.round((n + V.now.t0 + V.now.len - pl.t()) * 1000) / 1000; V.now.log.how = 'whole'; V.now.log.left = 0; }
V.log.push(log);
V.now = { id: sc + i, sc: sc, k: k, i: i, cd: null, t0: at, len: pl.lines[sc + i].len, at: [], last: 0, peaks: [], log: log, fate: null, still: true };
at = r.t0 + pl.lines[sc + i].end + VOICE.answer;
}
}
}

/* The Spex scene's three moments as cues on the clock, in seconds from the moment's start, worked out once from the
   lines' word tables: each card (line i comes at `in` and is said from `say`), what each moment does (`fx`) and when
   it is over (`end`). His card rises at 0 and he speaks a quarter second later; Spex answers no sooner than ANSWER_S
   after his last word. Open the camera: he raises the phone, then Spex answers. Light it up: each of Spex's phrases
   does what it says (the flash armed at the first, the light at the second, the zoom at the third). Take it: he holds
   still, the flash, the photo lifts off the roof and comes to rest, plain, while Spex says "Got it.". Then the photo
   is marked on his word, in two moments; Spex says nothing back: what he asks for is done on the photo once his
   words are said (`heard`). A circle: drawn round the pipe in red; white: the circle turns white along its stroke.
   A caption: it writes itself along the photo's lower edge; then the "filed" card drops from under his card and the
   photo flies into it. The last entry is the put-away as the scene ends.
   The photo's three moments also say their short form (`short`: pairs of [seconds into the moment, seconds into its
   short form], straight between them; see SHORT_TAKE and _chain): what the film plays of a moment once a later one
   is reached, every step in its order, fast. */
_talkPlan() {
if (this._plan) return this._plan;
const W = this._talkWords || [], wl = (i) => (W[i] ? W[i].last : 0), said = (i, k) => (W[i] && W[i].ends.length ? W[i].at[W[i].ends[Math.min(k, W[i].ends.length - 1)]] : 0);
const tail = WORD_S + STOP_S, land = 0.45, M = [];
/* (a voiced line: the answer starts VOICE.answer after its last sound, and the moment runs on from that sound; a
   silent one: ANSWER_S after its last word begins, as always) */
const vo = (i) => !!(W[i] && W[i].end != null), fin = (i) => (vo(i) ? W[i].end : wl(i)), ans = (i, at) => (vo(i) ? at + W[i].end + VOICE.answer : at + wl(i) + ANSWER_S);
/* open the camera: he raises the phone, then Spex answers; voiced, Spex answers VOICE.answer after his last sound,
   as every answer does, and the phone starts coming up on her first word, up as "open." ends */
let q = 0.25 + wl(0), raise = q + 0.2, a = Math.max(ans(0, 0.25), raise + 0.7);
if (vo(0) && vo(1)) { a = ans(0, 0.25); raise = a + W[1].at[0]; }
M.push({ cards: [{ i: 0, in: 0, say: 0.25 }, { i: 1, in: a - 0.25, say: a }], fx: { raise: raise }, end: a + fin(1) + tail });
/* light it up */
a = ans(2, 0.3);
M.push({ cards: [{ i: 2, in: 0, say: 0.3 }, { i: 3, in: a - 0.25, say: a }], fx: { armed: a + said(3, 0), light: a + said(3, 1), zoom: a + said(3, 2) }, end: Math.max(a + fin(3) + tail, a + said(3, 2) + 0.55) });
/* take it (voiced: the flash VOICE.shutter after the end of his "Okay, now take it.", and "Got it." VOICE.got after the flash,
   so the answer still follows his words as an answer does, with the picture between them) */
q = 0.25 + wl(4); const flash = vo(4) ? 0.25 + W[4].end + VOICE.shutter : Math.max(q + 0.5, 0.9); a = vo(4) ? flash + VOICE.got : Math.max(flash + 0.8, ans(4, 0.25));
/* the photo is taken: it lifts off the roof (PHOTO_LIFT s) and rests, plain, held where it can be read */
const lift = flash + 0.1;
M.push({ cards: [{ i: 4, in: 0, say: 0.25 }, { i: 5, in: a - 0.25, say: a }], fx: { flash: flash, lift: lift }, end: Math.max(a + fin(5) + tail, lift + PHOTO_LIFT) + land });
let T = SHORT_TAKE;
M[2].short = [[flash, 0], [lift, T[0]], [lift + PHOTO_LIFT, T[1]], [M[2].end, T[2]]];
/* a circle round the pipe (PHOTO_CIRCLE s, red), and once it has been seen his next line comes into the same card:
   white (PHOTO_WHITE s) */
const heard = (i, say) => (vo(i) ? say + W[i].end + VOICE.heard : say + wl(i) + WORD_S + 0.1);
const circle = heard(6, 0.25), say7 = circle + PHOTO_CIRCLE + 0.7, white = heard(7, say7);
M.push({ cards: [{ i: 6, in: 0, say: 0.25 }, { i: 7, in: say7 - 0.25, say: say7 }], fx: { circle: circle, white: white }, end: white + PHOTO_WHITE + land });
T = SHORT_MARK;
M[3].short = [[0, 0], [circle, T[0]], [circle + PHOTO_CIRCLE, T[1]], [say7 - 0.25, T[2]], [white, T[3]], [white + PHOTO_WHITE, T[4]], [M[3].end, T[5]]];
/* a caption (PHOTO_CAPTION s), then filed: the "filed" card drops and the photo flies PHOTO_FLY s into it */
const caption = heard(8, 0.25), filed = caption + PHOTO_CAPTION + 0.35, fly = filed + 0.25;
/* (it ends once the filed card, its check landed 0.3 s after the photo, has stood whole for FILED_S, at any pace) */
M.push({ cards: [{ i: 8, in: 0, say: 0.25 }, { i: 'filed', in: filed }], fx: { caption: caption, fly: fly, land: fly + PHOTO_FLY }, end: fly + PHOTO_FLY + 0.3 + FILED_S });
T = SHORT_FILE;
M[4].short = [[0, 0], [caption, T[0]], [caption + PHOTO_CAPTION, T[1]], [filed, T[2]], [fly, T[3]], [fly + PHOTO_FLY, T[4]], [fly + PHOTO_FLY + 0.3, T[5]], [M[4].end, T[6]]];
/* the put-away: he lowers the phone, the light goes out, and he leaves by the hatch (LEAVE) */
M.push({ cards: [], fx: {}, end: LEAVE.shut[1] });
return (this._plan = M);
}

/* A chain of moments in a scene (see "2. The one rule" in the manual): `reached` says which moments the scroll has
   reached. A moment reached starts at the frame before (so it is the same at any number of frames a second) and
   plays by the clock; its cue at c seconds is due at s + c. If the moment before is still playing it is hurried: its
   remaining cues are all due at once (its cards land one after another, TURN apart) and the new one starts once
   they have landed. A moment still waiting for its start when a later one is reached is skipped: it goes straight to
   its finished picture and its cards never show. Scrolled back above, a moment is simply not reached: nothing of it
   plays again until it is reached again. While things land finished, and when the scene was not drawn in the frame
   before, every moment reached is simply finished. With motion off, `still` ([moment, seconds]) holds the chain at
   one picture: the moments before it finished, that one at that many seconds, none after it.
   A moment whose plan has a short form (`short`, the photo's steps, whose order is the whole message) is never
   simply finished nor skipped when the film is behind the scroll: hurried, it plays what it has left in its short
   form, every step in turn, and the next moment starts only once that is shown. Only what has been scrolled past is
   hurried: the last moment reached plays at reading pace from its start, his line said word by word and the mark
   after his word, so a visitor who stops on it sees it said and done. While the page flies past (RUSH)
   the old rule holds for them too: what is left lands at once, so the page flying past shows the finished picture.
   Returns the moments as { s, h, skip, w } (start, hurried at, skipped, hurried in short form; s null if not
   reached), `due(k, c)`, and `x(k)`: seconds into moment k as its picture shows it (in short form, the moment's own
   seconds that the short form has reached). */
_chain(key, reached, plan, still) {
const C = this._chains || (this._chains = {}), fc = this._fc, now = (this._now || 0) / 1000;
let c = C[key];
if (c && c.fc === fc) return c;
const stale = !c || fc - c.fc > 1;
if (!c) c = C[key] = { m: plan.map(() => ({ s: null, h: null, skip: false, w: false, xh: 0, fast: false })), due: null, x: null };
c.fc = fc;
const m = c.m;
/* a moment's short form: from its own seconds to seconds of the short form (S) and back (Si), straight between the
   pairs; before the first pair it has not begun, past the last it runs on at the clock's pace */
const S = (k, x) => {
const K = plan[k].short;
if (x <= K[0][0]) return K[0][1];
for (let i = 1; i < K.length; i++) if (x < K[i][0]) return K[i - 1][1] + (x - K[i - 1][0]) / (K[i][0] - K[i - 1][0]) * (K[i][1] - K[i - 1][1]);
return K[K.length - 1][1] + x - K[K.length - 1][0];
};
const Si = (k, t) => {
const K = plan[k].short;
for (let i = 1; i < K.length; i++) if (t < K[i][1]) return K[i - 1][0] + Math.max(0, t - K[i - 1][1]) / (K[i][1] - K[i - 1][1]) * (K[i][0] - K[i - 1][0]);
return K[K.length - 1][0] + t - K[K.length - 1][1];
};
const due = (k, x) => {
const q = m[k];
if (q.s == null) return Infinity;
if (q.h == null) return q.s + x;
if (!q.w) return Math.min(q.s + x, q.h);
return x <= q.h - q.s ? q.s + x : q.h + Math.max(0, S(k, x) - S(k, q.xh));
};
c.due = due;
c.x = (k) => {
const q = m[k];
if (q.s == null) return null;
if (!q.w || now < q.h) return now - q.s;
return Math.max(q.xh, Si(k, S(k, q.xh) + now - q.h));
};
if (still) {
for (let k = 0; k < m.length; k++) { m[k].h = null; m[k].skip = false; m[k].w = false; m[k].s = k < still[0] ? -Infinity : k === still[0] ? now - still[1] : null; }
return c;
}
const prev = now - (this._dt || 0), rush = Math.abs(this._speed || 0) >= RUSH * (this._vh || 800), flick = Math.abs(this._speed || 0) >= FLICK * (this._vh || 800);
/* hurried in short form from `at`, its own seconds by then being `x` */
const shorten = (p, at, x) => { p.h = at; p.w = true; p.xh = x; };
for (let k = 0; k < m.length; k++) {
const q = m[k];
if (!reached[k]) { q.s = null; q.h = null; q.skip = false; q.w = false; continue; }
if (this._snap || stale) { q.s = -Infinity; q.h = null; q.skip = false; q.w = false; continue; }
if (q.s != null) continue;
let start = prev;
/* A put-away that cascades (the call's, the office's): a visitor past the put-away mark has left the scene, so
   reading pace is no longer his. If the last moment reached has not yet shown its result (the end of its short form's
   last step), every moment not yet finished is hurried in order, its remaining cards landing one after another
   (cause before effect, nothing left out), then the result stands BOOKED_S whole and the put-away runs. */
if (plan[k].cascade && !rush) {
let L = -1;
for (let j = 0; j < k; j++) if (m[j].s != null && !m[j].skip) L = j;
const K = L >= 0 ? plan[L].short : null;
if (K && due(L, K[K.length - 2][0]) > prev) {
let t = prev;
for (let j = 0; j <= L; j++) {
const p = m[j];
if (p.s == null || p.skip || due(j, plan[j].end) <= t) continue;
let left = 0;
for (const cd of plan[j].cards) if (due(j, cd.in) > t) left++;
if (p.s > t) p.s = t;
p.h = t; p.w = false; p.xh = 0;
t += (j === L ? 0.3 + BOOKED_S : 0.15) + left * TURN / 1000;
}
q.s = t; q.h = null; q.skip = false; q.w = false; q.fast = flick;
continue;
}
}
for (let j = 0; j < k; j++) {
const p = m[j];
if (p.s == null || p.skip) continue;
if (plan[j].short && !rush) {
/* the photo's steps are never left out: what it has left plays in short form, then the next moment starts */
if (p.h == null && due(j, plan[j].end) > prev) shorten(p, Math.max(prev, p.s), Math.max(0, prev - p.s));
start = Math.max(start, due(j, plan[j].end));
continue;
}
if (p.s > prev) { p.skip = true; start = Math.max(start, p.s); p.s = -Infinity; p.h = null; p.w = false; }
else if ((p.h == null || p.w) && due(j, plan[j].end) > prev) {
/* hurried: what it has still to bring lands now, one card after another, and then the new moment starts */
let left = 0;
for (const cd of plan[j].cards) if (p.s + cd.in > prev) left++;
p.h = prev; p.w = false;
start = Math.max(start, prev + (left ? 0.3 + left * TURN / 1000 : 0.15));
}
}
/* (`fast`: begun at a flick or while the page flew past; a put-away begun so shows what it carries as already
   done, see CALL_CAP) */
q.s = start; q.h = null; q.skip = false; q.w = false; q.fast = flick;
}
return c;
}

_frame(now) {
const cv = this._cv;
const y0 = window.pageYOffset || doc.documentElement.scrollTop || 0;
const st = Math.max(0, y0);
/* the film's clock: how far it has moved on since the last frame, and whether things play or simply land (see _tick
   and the moments above). A visitor's frame counts for 50 ms at most, so a stutter slows a moment and does not
   make it leap; a recorder's step counts in full. */
const first = this._now == null, gapMs = first ? 0 : now - this._now, vh = window.innerHeight || 800;
if (gapMs > 0) this._ticked = true;
const held = this._mode === 'hold' || (this._mode === 'live' && (!this._ticked || this._same >= 2));
const stale = first || gapMs < 0 || (this._mode !== 'step' && gapMs > 400);
const settle = this._settle === true;
/* the scroll the film's time reads (see _filmScroll): the page's own, but for a wide window's wheel and keys and its
   way down; the page, its cards and its layout keep the page's own (st) */
const fs = this._filmScroll(st, now, first || stale || held || settle || this._still(), gapMs, vh);
this._paceStep(now, st, fs, gapMs, held || stale || settle);
const jumped = this._lastFs != null && Math.abs(fs - this._lastFs) > 0.8 * vh;
this._settle = false;
this._held = held; this._vh = vh;
this._snap = this._still() || held || stale || jumped || settle;
/* the opening's clock (see OPEN): it starts with the first frame, which is a snap like any first frame, and ends for
   good on anything that makes the picture land in one go */
if (first) { this._open0 = now; this._opening = this._mayOpen(st, vh); }
else if (this._opening && (this._still() || held || stale || jumped || settle || now - this._open0 >= OPEN.end * 1000)) this._opening = false;
this._O = this._opening ? (now - this._open0) / 1000 : OPEN.end;
if (DOOR_ACT) this._actStep(first, now, st, this._still() || held || stale || jumped || settle);
this._dt = this._snap ? 0 : (this._mode === 'step' ? gapMs : Math.min(gapMs, 50)) / 1000;
/* how fast the page is scrolling, in px a second, evened out over about 80 ms; and the same over this frame alone,
   because a fly-past that begins just before a one-off moment reaches it before the evened-out speed is up */
this._speedNow = this._snap || !(gapMs > 0) ? 0 : (fs - this._lastFs) / (gapMs / 1000);
if (this._snap) this._speed = 0;
else if (gapMs > 0) this._speed = (this._speed || 0) + ((fs - this._lastFs) / (gapMs / 1000) - (this._speed || 0)) * (1 - Math.exp(-gapMs / 80));
/* The film's life time (_lifeT, s): what lives by itself in the picture reads it (see "Life at rest" in the
   manual). It runs with the clock for 8 s after the last scroll, touch or pointer move, slows to a stop over the
   next 2 s, then stands, so a page left alone ends still and draws nothing; with motion off it never runs. */
/* (a picture that had come to rest is drawn again at once when it is stirred: it lives again) */
const stirred = !!this._stir && !(this._lifeA > 0) && !this._shed(2);
if (first || this._stir || st !== this._lastSt) { this._stir = false; this._stirAt = now; }
const idle = (now - this._stirAt) / 1000;
const ebb = Math.min(1, Math.max(0, (idle - 8) / 2));
this._lifeA = this._still() || this._shed(2) ? 0 : 1 - ebb * ebb * (3 - 2 * ebb);
this._lifeT = (this._lifeT || 0) + this._lifeA * this._dt;
/* The man's own time (s): his work on the roof runs on it (see _roofO). It goes with the clock, also once the page has
   been left alone (the street never rests), stands at 0 while the clock is held and with motion off, so that every
   held picture shows him as he kneels, and slows to a stop while he acts (_workRate). */
this._workT = this._still() ? 0 : (this._workT || 0) + this._dt * (this._workRate == null ? 1 : this._workRate);
/* His standing in the attic (his weight shifting, see _shotD) on a time of its own: it goes with the life time, so it
   comes to rest with the attic's picture when the page is left alone, stands at 0 under a held clock and with motion
   off (so every held picture shows him as he stood before), and slows to a stop while he acts there (_swayRate). */
this._swayT = this._still() ? 0 : (this._swayT || 0) + this._lifeA * this._dt * (this._swayRate == null ? 1 : this._swayRate);
this._now = now; this._lastSt = st; this._lastFs = fs;
this._layout(y0, st, now);
/* nothing to draw once the story has scrolled away: the loop stops here, and wake starts it again */
const off = st > this._end;
if (off !== this._isOff) { if (!off) { this._snap = true; this._dt = 0; } this._isOff = off; this._box.classList.toggle('off', off); }
this._bars(st);
this._hintAt(st);
this._heroFade(st);
this._sndStep(now);
if (off) { if (this._vo) this._voiceStep(now, st); this._night(false); this._wait(4, false); this._wait(2, false); this._wait(3, false); this._moving = false; this._cards.begin(null); this._cards.end(); return this._done(false); }
const W = cv.clientWidth, Hc = cv.clientHeight;
if (!W || !Hc) return this._done(true);
/* On a phone the canvas is as tall as the screen with the browser's bars tucked away;
   the scene is composed for the shorter screen you see first, and the rest is more ground. */
const H = this._isWide ? Hc : Math.min(Hc, this._Hs || Hc);
const dpr = this._scaleFor(W, Hc, now, held);
const pw = Math.round(W * dpr), ph = Math.round(Hc * dpr);
let resized = false;
if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; resized = true; }
if (!this._ctx) { this._ctx = cv.getContext('2d'); resized = true; }
if (H !== this._lastH) { this._lastH = H; resized = true; }
const still = this._still();
const po = this._pointerStep(gapMs, held, W);
const T = this._filmTime(fs, still);
this._repPics();
this._repStep(now, st);
if (this._vo) this._voiceStep(now, st);
this._downStep(now, T);
const talk = this._talkU, desk = this._deskU, call = this._callU;
const hk = Math.max(-120, Math.round(this._heroY));
const fk = this._force && this._force.flash != null ? this._force.flash : -1;
/* Draw on need.
   - Every frame while the page is being scrolled, or a moment is playing (this._moving), or the picture's size changed.
   - What only moves by itself in the picture (this._life, set by whatever draws it) is drawn at its own, slower
     pace (LIFE), on beats of the clock: 30 times a second where a voice or a ringing phone shows, 10 for clouds and
     treetops.
   - Nothing at all while nothing can change: with "reduce motion" on, and with a clock that stands still.
   - The way into the attic moves with every px of the scroll (see _wayIn), also where the film's time moves on
     slowly (the Spex scene's long stretch), and so does the street's camera (see _camKeys), also where it stands. */
const inWay = this._e3 >= 0 && this._e3 < this._E1 ? Math.round(this._e3) : -1;
const changed = resized || settle || stirred || !!this._picsNew || this._opening || st !== this._drawnSt || fs !== this._drawnFs || po !== this._drawnPo || hk !== this._lastHk || fk !== this._lastFk || inWay !== this._lastWay || Math.abs(T - this._lastT) >= 0.0004 || Math.abs(talk - this._lastTalk) >= 0.0004 || Math.abs(desk - this._lastDesk) >= 0.0004 || Math.abs(call - this._lastCall) >= 0.0004;
const alive = !still && !this._shed(2) && this._life > 0 && Math.floor(now / LIFE[this._life] + 1e-6) !== Math.floor(this._lastDraw / LIFE[this._life] + 1e-6);
/* (a frame for which the clock has not moved on cannot bring a moment forward) */
if (!changed && !(this._moving && gapMs > 0) && !alive && !(this._vBusy && gapMs > 0)) return this._done(true);
/* (the last thing a slow machine gives up: while the page scrolls, every second frame is left undrawn, a steady 30;
   the count goes by frames the clock moved on in, so a frame with the same reading leaves the turn as it was) */
if (this._shed(3) && !resized && !settle && !this._snap && (st !== this._drawnSt || fs !== this._drawnFs)) { if (gapMs > 0) this._odd = !this._odd; if (this._odd) return this._done(true); }
this._drawnSt = st; this._drawnFs = fs; this._drawnPo = po; this._lastT = T; this._lastTalk = talk; this._lastDesk = desk; this._lastCall = call; this._lastDraw = now; this._lastHk = hk; this._lastFk = fk; this._lastWay = inWay;
this._Hc = Hc;
this._draw(this._ctx, W, H, dpr, T, still ? 0 : now / 1000);
if (this._gliding || this._ptrMoving || this._keepMoving) this._moving = true;
this._keepMoving = false;
this._picsNew = false;
if (this._O < OPEN.develop) this._develop(this._ctx, W, Hc, dpr, this._O / OPEN.develop);
this._cards.end();
this._top(this._cutNow);
this._bars(st);
this._night(!!this._nightWant);
this._wait(4, !!this._eveWait);
this._wait(2, !!this._deskWait);
this._wait(3, !!this._spexWait);
return this._done(true);
}

/* The canvas's scale for this frame (see BUDGET). Off a wide window, and on a wide window with too few px to reach
   the budget, the screen's density up to 2, as ever. On a wide window: the budget in force is BUDGET.start moved by
   `k` steps, and never more than the window can use at that density (a step up from there would change nothing);
   the scale is sqrt(budget / px) within [BUDGET.floor, the density up to 2]. It is worked out again only for a new
   size or a new step: nothing of it is read in a frame but the number. A step waits for rest (see _paceStep). */
_scaleFor(W, H, now, held) {
const cap = Math.min(window.devicePixelRatio || 1, 2);
if (this._scaleForce > 0) return Math.min(2, this._scaleForce);
/* (off a wide window no budget is kept; the key goes with it, so a window turned wide again works its scale out) */
if (!this._isWide) { this._budNow = null; this._budKey = null; return cap; }
const B = this._bud || (this._bud = { k: 0, s: 0, ask: 0, log: [] }), P = this._pace;
if (B.ask && P && P.rest && !held) { this._budgetGo(B.ask, W, H, cap, now); B.ask = 0; P.n = 0; P.late = 0; P.prev = false; }
const key = W + 'x' + H + '@' + cap + ':' + B.k;
if (this._budKey !== key) {
const px = W * H, top = this._budTop(px, cap), k = Math.min(B.k, top), b = BUDGET.start * Math.pow(BUDGET.step, k);
const sc = Math.min(cap, Math.max(BUDGET.floor, Math.sqrt(b / px)));
this._budKey = key; this._budNow = { k: k, budget: b, force: Math.max(b, Math.min(cap, BUDGET.floor) * Math.min(cap, BUDGET.floor) * px), scale: sc, s: B.s };
}
this._budNow.s = B.s;
return this._budNow.scale;
}

/* The highest step that still changes anything at this size and density: past it the scale stands at the density. */
_budTop(px, cap) { return Math.ceil(Math.log(cap * cap * px / BUDGET.start) / Math.log(BUDGET.step) - 1e-9); }

/* One step, down (-1) or up (+1), in the order a slow machine gives things up (B.s: 0 nothing given up, 1 the mouse's
   redraws, 2 also the life at rest, 3 also every second frame while scrolling; the sharpness steps stand between 1 and
   2). Up undoes them in the reverse order, and above the start buys sharpness up to the density. */
_budgetGo(dir, W, H, cap, now) {
const B = this._bud, px = W * H, top = this._budTop(px, cap), k = Math.min(B.k, top);
const was = [B.k, B.s];
if (dir < 0) {
if (k > 0) B.k = k - 1;
else if (B.s === 0) { B.s = 1; B.k = k; }
else if (B.s === 1 && cap > BUDGET.floor && Math.sqrt(BUDGET.start * Math.pow(BUDGET.step, k) / px) > BUDGET.floor) B.k = k - 1;
else if (B.s < 3) B.s++;
} else {
if (B.s >= 2) B.s--;
else if (B.s === 1 && k < Math.min(0, top)) B.k = k + 1;
else if (B.s === 1) { B.s = 0; B.k = k; }
else if (k < top) B.k = k + 1;
}
if (B.k !== was[0] || B.s !== was[1]) B.log.push({ dir: dir, k: B.k, s: B.s, at: Math.round(now) });
if (B.log.length > 40) B.log.shift();
}

/* The pace meter (see PACE): on a visitor's clock only (a tool's clock hands out time, not the screen's pace), and
   never under a held clock. It counts the gaps after frames the film drew; once PACE.n are in, it asks for one step,
   which the next frame at rest takes (see _scaleFor), and counts afresh after it. It also notes whether the page is at
   rest: unmoved for PACE.rest ms (a browser's scrollend is not waited for: a script's scroll, and WebKit's between
   two strokes, ends it while the page is still being moved), the film's own scroll caught up with it (no glide) and
   the mouse's shift come to rest. */
_paceStep(now, st, fs, gapMs, skip) {
const P = this._pace || (this._pace = { n: 0, late: 0, clean: 0, prev: false, at: -1e9, fc: 0 });
const drew = this._fc !== P.fc; P.fc = this._fc;
if (st !== this._lastSt) P.at = now;
P.rest = now - P.at >= PACE.rest && fs === st && !this._gliding && !this._ptrMoving;
const B = this._bud;
if (!this._isWide || !B || B.ask || skip || (this._mode !== 'live' && !this._paced) || this._still()) { P.prev = drew; return; }
if (P.prev && gapMs > 0 && gapMs <= PACE.stall) { P.n++; if (gapMs > PACE.late) P.late++; }
P.prev = drew;
if (P.n < PACE.n) return;
const late = P.late / P.n;
P.n = 0; P.late = 0;
if (late > PACE.down) { P.clean = 0; B.ask = -1; }
else if (late < PACE.up) { if (++P.clean >= 2) { P.clean = 0; B.ask = 1; } }
else P.clean = 0;
}

_shed(n) { return this._isWide && !!this._bud && this._bud.s >= n; }

/* For the tools: the budget as it stands (null off a wide window), and a step asked as the meter would ask it. */
budget() { const N = this._budNow; return N ? { k: N.k, s: N.s, budget: N.budget, force: N.force, scale: N.scale, ask: this._bud.ask, log: this._bud.log.slice() } : null; }
budgetAsk(dir) { if (this._bud) { this._bud.ask = dir < 0 ? -1 : 1; this.wake(); } return this; }

/* The film's own scroll (see GLIDE): the page's own scroll on a phone, a tablet and wherever nothing below applies; on
   a wide window, for GLIDE.ms after a wheel's notch or a scrolling key, a copy that chases the page's. It takes the page's
   at once (`snap`) on a held clock, with motion off, at the first frame, after a long gap and when the tools settle
   the film, and on a jump of more than GLIDE.jump screens. Every step is on the film's clock (`now`, the gap since the
   frame before); the listeners only mark that a notch came (this._notch). */
_filmScroll(st, now, snap, gapMs, vh) {
const F = this._fol || (this._fol = { s: st, until: -1e9 });
const notch = !!this._notch, jk = !!this._jumpKey;
this._notch = false; this._jumpKey = false;
/* (a jump key: the page's own scroll while the browser carries the page there, counted in the page's own steps and
   not in time alone, as a loaded machine can leave a frame or more between them: it ends once the page has stood
   still for two frames and GLIDE.still ms since its last step, or, where the page never moves, two frames and
   GLIDE.ms after the key; a notch after it glides again) */
if (jk) { F.jump = true; F.jumpTo = now + GLIDE.ms; F.moved = false; F.calm = 0; } else if (notch) F.jump = false;
if (F.jump) {
if (st !== F.p) { F.moved = true; F.calm = 0; F.lastStep = now; }
else if (++F.calm >= 2 && (F.moved ? now - F.lastStep >= GLIDE.still : now >= F.jumpTo)) F.jump = false;
}
F.p = st;
if (!this._isWide || snap || F.jump || Math.abs(st - F.s) > GLIDE.jump * vh) { F.s = st; F.until = -1e9; F.tail = false; this._gliding = false; return st; }
if (notch) F.until = now + GLIDE.ms;
/* (a glide begun goes on to its end, past GLIDE.ms if it must, so a long step such as a Page Down never ends in a hop) */
const glide = now < F.until || F.tail, dt = Math.min(Math.max(gapMs, 0), 50) / 1000;
if (glide) {
F.s += (st - F.s) * (1 - Math.exp(-dt / GLIDE.tau));
if (Math.abs(st - F.s) < 0.5) { F.s = st; F.tail = false; } else F.tail = true;
} else F.s = st;
/* (while it chases, the film is not at rest: see _frame) */
this._gliding = F.s !== st;
return F.s;
}

/* How far the camera is carried, in px on the house's plane, to keep the man of the way down inside a wide window
   (see DOWN_KEEP): from where he was drawn in the frame before, with what was carried then taken off again. */
_downKeep(W, H) {
const k = this._keepAt || (this._keepAt = [0, 0]), D = this._down, m = this._manWas;
let tx = 0, ty = 0;
if (this._isWide && !this._snap && D && D.s === 'act' && !D.free && D.rest && m && m.hip) {
const h = m.height || 100, M = DOWN_KEEP.m, l = m.hip[0] - 0.5 * h + k[0], r = m.hip[0] + 0.5 * h + k[0], b = m.hip[1] + 0.6 * h + k[1];
tx = r > W - M ? r - (W - M) : l < M ? l - M : 0;
ty = Math.max(0, b - (H - M));
}
if (this._snap || !this._isWide) { k[0] = tx; k[1] = ty; }
else { const a = 1 - Math.exp(-(this._dt || 0) / (tx || ty ? DOWN_KEEP.tau : DOWN_KEEP.out)); k[0] += (tx - k[0]) * a; k[1] += (ty - k[1]) * a; }
if (Math.abs(k[0] - tx) < 0.05 && Math.abs(k[1] - ty) < 0.05) { k[0] = tx; k[1] = ty; } else this._keepMoving = true;
return k;
}

/* The mouse (see PTR): this._ptr, its eased place (-1 to 1 each way), and this._ptrOff, the camera's shift on the house's
   plane in quarter px; returns a key of the shift, which a frame is drawn for when it changes. The place goes to the
   middle at once with motion off, under a held clock and off a wide window; the listener stores numbers only. */
_pointerStep(gapMs, held, W) {
const P = this._ptr || (this._ptr = { x: 0, y: 0 }), H = window.innerHeight || 1, cl = (v) => Math.max(-1, Math.min(1, v));
/* (the first thing a slow machine gives up: the street stands where the mouse left it, and the mouse draws nothing) */
if (this._shed(1) && !held && !this._still()) { const o = this._ptrOff || (this._ptrOff = [0, 0]); this._ptrMoving = false; return o[0] + ',' + o[1]; }
const on = this._isWide && !held && !this._still() && !!this._ptrIn && !!this._fine && this._fine.matches && W > 0;
const tx = on ? cl(2 * this._ptrX / W - 1) : 0, ty = on ? cl(2 * this._ptrY / H - 1) : 0;
const thr = Math.max(PTR.throw[0], Math.min(PTR.throw[2], PTR.throw[1] * W));
if (!on && (held || this._still() || !this._isWide)) { P.x = tx; P.y = ty; }
else { const a = 1 - Math.exp(-Math.min(Math.max(gapMs, 0), 50) / 1000 / PTR.tau); P.x += (tx - P.x) * a; P.y += (ty - P.y) * a; }
/* (within an eighth of a px of where it is going it is there: the picture comes to rest) */
if (Math.abs(tx - P.x) * thr < 0.125) P.x = tx;
if (Math.abs(ty - P.y) * thr / 2 < 0.125) P.y = ty;
this._ptrMoving = P.x !== tx || P.y !== ty;
const ox = Math.round(P.x * thr * 4) / 4, oy = Math.round(P.y * thr / 2 * 4) / 4;
if (!this._ptrOff || this._ptrOff[0] !== ox || this._ptrOff[1] !== oy) this._ptrOff = [ox, oy];
return ox + ',' + oy;
}

/* The opening act (DOOR_ACT, ACT): what of it this frame shows, set in film._manUp as a tool would set it, with the
   field that takes the film's kneeling man off the roof; this._act says where it stands ({ st, dur, done, cut }). */
_actStep(first, now, st, snap) {
if (first) {
const c = window.__inspyxClock, own = !!(c && typeof c.now === 'function'), dur = MAN.journey(ACT.name, 0, LADDER, KNEEL_AT, null, 0).dur;
/* (the page's clock began at 0 for a visitor, at c.t0 for a tool's clock that says so, else at its first reading) */
const born = own ? (typeof c.t0 === 'number' ? c.t0 : now) : 0;
this._act = this._opening && now - born < dur * 1000 ? { st, dur, done: false, cut: false } : { done: true, never: true };
this._gustN = null;
}
const A = this._act;
/* (a gust sets off while he acts: it waits for the next, see _gust) */
const w = (now - this._open0) / 1000;
if (w >= GUST.at) { const n = Math.floor((w - GUST.at) / GUST.every); if (n !== this._gustN) { this._gustN = n; if (!A.done) (this._gustSkip || (this._gustSkip = {}))[n] = true; } }
if (A.done) return;
const t = w - ACT.at;
if (!first && (snap || st !== A.st)) { A.done = true; A.cut = true; }
else if (t >= A.dur) {
/* (put away on the first frame the film's slow life is drawn on anyway, so both films draw that frame alike) */
const b = LIFE[this._life];
if (!(this._life > 0) || Math.floor(now / b + 1e-6) !== Math.floor(this._lastDraw / b + 1e-6)) A.done = true;
}
if (A.done) { if (this._manUp && this._manUp.act) this._manUp = null; return; }
this._manUp = { pose: 'journey', name: ACT.name, t: Math.max(0, Math.min(t, A.dur)), roofOff: true, act: true };
}

/* The way down as an act (DOWN): where it stands in this._down ({ s: 'roof' kneeling, 'act' playing from t0, 'gone'
   off the roof; r0 when he began to rise again }), what of it this frame shows set in film._manUp as a tool would set
   it (marked act: 'down', so a tool's own journey is never touched), and in this._downRise how far the kneeling man is
   sunk behind the eave (0 kneeling, 1 not on the roof). */
_downStep(now, T) {
const D = this._down || (this._down = { s: 'roof', t0: 0, r0: -1e9 });
const below = this._on('roof.leave', this._e3, this._isWide ? DOWN_WIDE : DOWN.at, DOWN.give), mine = !this._manUp || this._manUp.act === 'down';
if (this._snap) { D.s = below ? 'gone' : 'roof'; D.r0 = -1e9; }
else if (!below) { if (D.s !== 'roof') { D.s = 'roof'; D.r0 = now; } }
else if (D.s === 'roof') {
/* (not at a fly-past's speed, not while he is still rising from behind the eave, not over a tool's own journey) */
const fast = Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) >= RUSH * this._vh;
D.s = fast || now - D.r0 < DOWN.rise * 1000 || !mine || T >= 3.6 ? 'gone' : 'act'; D.t0 = now; D.end = null; D.fs0 = this._lastFs; D.free = false;
}
/* (the carry of DOWN_KEEP is for a scroll that rests near where the act began: whether the page moved this frame, and
   once it has gone on past `reach`, given up) */
D.rest = this._lastFs === D.fsWas; D.fsWas = this._lastFs;
if (D.s === 'act' && !D.free && Math.abs(this._lastFs - D.fs0) > DOWN_KEEP.reach) D.free = true;
let t = 0, dur = 0;
if (D.s === 'act') {
t = (now - D.t0) / 1000; dur = this._downDur || (this._downDur = MAN.journey('in', 0, LADDER, KNEEL_AT, null, 0).dur);
const m = this._manNow && this._manNow.up, k = m && m.hip ? (m.height || 100) : 0;
if (T >= 3.6) D.s = 'gone';
/* (carried on down until the pan has taken him wholly out of the picture (his hips a whole height of his past its
   edge, as last drawn), there is nothing left to watch: put away there, so the film comes to rest; he is never seen
   to go, and a stop where he can still be seen plays to the end) */
else if (k && (m.hip[0] < -k || m.hip[0] > this._W + k || m.hip[1] < -k || m.hip[1] > this._Hh + k)) D.s = 'gone';
/* (its last pose, at the door, is shown in at least one frame before it is put away) */
else if (t >= dur && D.end != null && now > D.end) { const b = LIFE[this._life]; if (!(this._life > 0) || Math.floor(now / b + 1e-6) !== Math.floor(this._lastDraw / b + 1e-6)) D.s = 'gone'; }
else if (t >= dur && D.end == null) D.end = now;
}
/* (every frame is drawn while it plays, to its put-away, so its last pose is drawn before it goes) */
if (D.s === 'act') { const g = Math.min(1, Math.max(0, (dur - t) / DOWN.fade)); this._manUp = { pose: 'journey', name: 'in', t: Math.min(t, dur), roofOff: true, act: 'down', fade: g * g * (3 - 2 * g) }; this._moving = true; }
else if (this._manUp && this._manUp.act === 'down') this._manUp = null;
const u = Math.min(1, Math.max(0, (now - D.r0) / (DOWN.rise * 1000)));
/* (rising, he is drawn from the frame he begins, hidden behind the eave: never a frame with nobody) */
this._downRise = D.s === 'gone' ? 1 : D.s === 'act' ? 0 : Math.min(0.999, 1 - u * u * (3 - 2 * u));
}

/* The film's cards' scale on a wide screen (see CARD_TOP_WIDE), before the room each scene leaves them. */
_cardWide() { const F = this._frC; return Math.max(1, Math.min((F[2] - F[0]) / 560, this._Hh / 720, 1.5)); }

/* The scroll position at which the first screen's words are gone on a wide screen (see HERO_WIDE_GONE). */
_heroGone() { return Math.min(this._heroEnd, HERO_WIDE_GONE); }

/* The first screen's words on a wide screen fade out by _heroGone, over HERO_WIDE_FADE px of scroll; on a phone they
   are left alone. Touched only when the opacity's hundredth changes. */
_heroFade(st) {
const h = this._heroEl === undefined ? (this._heroEl = doc.querySelector('.hero-in')) : this._heroEl;
if (!h) return;
let o = 1;
if (this._isWide && this._heroEnd != null) { const g = this._heroGone(); o = Math.round(100 * Math.max(0, Math.min(1, (g - st) / HERO_WIDE_FADE))) / 100; }
if (o !== this._heroO) { this._heroO = o; h.style.opacity = o === 1 ? '' : String(o); }
}

/* The scroll hint (.hint, index.html): it fades over the first 140 px of scroll, and the first scroll marks it moved,
   which ends its chevron's dips for good. Touched only when its opacity's hundredth or the mark changes. */
_hintAt(st) {
const h = this._hintEl === undefined ? (this._hintEl = doc.querySelector('.hint')) : this._hintEl;
if (!h) return;
const o = Math.round(100 * Math.max(0, Math.min(1, 1 - st / 140))) / 100;
if (o !== this._hintO) { this._hintO = o; h.style.opacity = o === 1 ? '' : String(o); }
if (st > 0 && !this._hintMoved) { this._hintMoved = true; h.classList.add('moved'); }
}

/* ---- the sound button (.snd, index.html) ----
   The visitor's one control of the voices. Its click switches them on (sound(true), inside the tap, as a phone's
   browser asks) and off again; everything it shows is set here, in the film's frame, from the film's clock: its state
   as a class (s-off, s-invite, s-load, s-on, s-speak, s-fail), aria-pressed, and the few things that move (the disc's
   dip under a finger and its shake when the sound could not load, the two rings of the invitation, the loading
   waves, the speaking bars), each written only when it changes. It hides with the film (gone). With "reduce motion"
   on, nothing on it moves: each state shows at once, the waves and the bars stand still. */
_sndInit() {
const b = doc.querySelector('[data-snd]');
if (!b || this._snd) return;
const S = this._snd = { b, said: doc.querySelector('[data-snd-said]'), d: b.querySelector('b'), r: b.querySelectorAll('i'), w: b.querySelectorAll('.w'), k: b.querySelectorAll('.k'), was: {}, cls: '', st: 's-off', pressed: false, down: null, up: null, lv: [0, 0, 0] };
const down = () => { S.down = -1; S.up = null; this.wake(); };
const up = () => { if (S.down != null && S.up == null) { S.up = -1; this.wake(); } };
b.addEventListener('pointerdown', down);
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => b.addEventListener(n, up));
b.addEventListener('click', (e) => {
/* (a key's press has no pointer: it dips and springs back at once) */
if (!e.detail || S.down == null) { down(); up(); }
S.pressed = true;
/* (a press empties the spoken line, so that a second failure is said again) */
if (S.said && S.said.textContent) S.said.textContent = '';
const on = !(this._vo && this._vo.on);
const got = this.sound(on);
if (on && !got && this._vo && this._vo.failed) S.shake = -1;
this.wake();
});
}

/* Its frame: which state, and what moves (see _sndInit). */
_sndStep(now) {
const S = this._snd;
if (!S) return;
const V = this._vo, pl = V && V.pl, n = now / 1000, still = this._still(), on = !!(V && V.on);
const dt = S.t == null ? 0 : Math.max(0, Math.min(0.05, n - S.t));
S.t = n;
/* the moments that start with a tap begin at this frame's time */
if (S.down === -1) S.down = n;
if (S.up === -1) S.up = n;
const shook0 = S.shake;
if (S.shake === -1) S.shake = n;
/* (sound that went off by itself, its pack not loaded: one shake, then off) */
if (S.wasOn && !on && V && V.failed) S.shake = n;
/* a screen reader hears once, as the shake starts, what the shake shows: the polite live region beside the button
   (never seen) takes the line kept in its own markup */
if (S.shake !== shook0 && S.said) S.said.textContent = S.said.getAttribute('data-said') || '';
S.wasOn = on;
/* the invitation: once a visit, when the phone on the dash first rings with sound off, from the start of that ring;
   never with motion off, never at the speed of a flick, never once the button has been pressed */
if (this._sndBell != null && S.ask == null) S.ask = this._sndBell;
let ask = S.ask !== false && S.ask != null ? n - S.ask : -1;
if (ask >= SND_ASK.dur || on || S.pressed || still || (ask >= 0 && Math.abs(this._speed || 0) >= VOICE.fast)) { if (ask >= 0) S.ask = false; ask = -1; }
/* speaking: a line is being heard; between two lines the bars rest a little before the state goes back to on */
let speak = false;
if (on && pl && pl.cur && pl.busy()) { const k = pl.clock(pl.cur.id); speak = k != null && k >= 0; }
if (speak) S.quiet = n; else if (on && S.quiet != null && n - S.quiet < SND_ASK.rest) speak = true;
const shook = S.shake != null && n - S.shake < SND_ASK.shake;
const loading = on && (!pl || ['call', 'talk'].some((sc) => V.asked[sc] && !V.ready[sc]));
const st = shook ? 's-fail' : !on ? (ask >= 0 ? 's-invite' : 's-off') : speak ? 's-speak' : loading ? 's-load' : 's-on';
if (st === 's-load' && S.st !== 's-load') S.load = n;
S.st = st;
const cls = 'snd ' + st + (this._isOff ? ' gone' : '');
if (cls !== S.cls) { S.cls = cls; S.b.className = cls; }
const pr = on ? 'true' : 'false';
if (pr !== S.pr) { S.pr = pr; S.b.setAttribute('aria-pressed', pr); }
const put = (el, key, v) => { if (S.was[key] !== v) { S.was[key] = v; el.style[key.slice(key.indexOf('.') + 1)] = v; } };
const q = (x, s) => Math.round(x * s) / s;
/* the disc: dips to 94% under a finger and springs back; shakes once */
let sc = 1, sx = 0;
if (!still && S.down != null) {
const t = n - S.down, d = Math.min(1, t / SND_ASK.dip), e = d * (2 - d);
if (S.up == null) sc = 1 - 0.06 * e;
else {
const u = Math.max(0, n - Math.max(S.up, S.down + SND_ASK.dip));
sc = 1 - 0.06 * Math.exp(-12 * u) * Math.cos(20 * u);
if (u > 0.45) { S.down = null; sc = 1; }
}
}
if (!still && shook) { const s = n - S.shake, f = 1 - s / SND_ASK.shake; sx = 4 * Math.sin(2 * Math.PI * 7 * s) * f * f; }
put(S.d, 'd.transform', sc === 1 && sx === 0 ? '' : 'translateX(' + q(sx, 4) + 'px) scale(' + q(sc, 200) + ')');
/* the two rings of the invitation, in the phone's rhythm: ring, ring, a pause, ring, ring */
for (let i = 0; i < 2; i++) {
let o = 0, g = 1;
if (ask >= 0) for (const at of SND_ASK.rings[i]) { const u = (ask - at) / SND_ASK.life; if (u >= 0 && u < 1) { o = 0.6 * (1 - u) * (1 - u); g = 1 + 0.6 * (1 - (1 - u) * (1 - u)); } }
put(S.r[i], 'r' + i + '.opacity', o ? String(q(o, 50)) : '');
put(S.r[i], 'r' + i + '.transform', o ? 'scale(' + q(g, 100) + ')' : '');
}
/* loading: its two waves draw in one after the other, and again, until the voice is ready */
for (let i = 0; i < 2; i++) {
let o = 1;
if (st === 's-load' && !still) { const u = (n - S.load) % 1; o = u >= 0.9 ? Math.max(0, (1 - u) / 0.1) : Math.max(0, Math.min(1, (u - 0.25 * i) / 0.25)); }
put(S.w[i], 'w' + i + '.opacity', o === 1 ? '' : String(q(o, 20)));
}
/* speaking: three bars that follow the line's loudness (the pack's own curve, a few hundredths of a second apart from
   bar to bar), quick to rise and slower to fall; at rest between lines; still with motion off */
for (let i = 0; i < 3; i++) {
let want = SND_ASK.bars[i];
if (!still) {
let lv = 0;
if (on && pl && pl.cur && pl.busy()) { const s = pl.cur.L && pl.cur.L.loud, k = pl.clock(pl.cur.id), j = s && k != null ? Math.floor((k - 0.04 * [1, 0, 2][i]) * 50) : -1; lv = j >= 0 && j < s.length ? (s.charCodeAt(j) - 48) / 9 : 0; }
const a = lv > S.lv[i] ? 0.03 : 0.12;
S.lv[i] += (lv - S.lv[i]) * (dt > 0 ? 1 - Math.exp(-dt / a) : 0);
want = 0.3 + 0.7 * Math.min(1, S.lv[i] * [0.8, 1.1, 0.7][i]);
}
put(S.k[i], 'k' + i + '.transform', st === 's-speak' ? 'scaleY(' + q(want, 16) + ')' : '');
}
}

/* Whether this visit plays the opening (see OPEN): only at the top of the page, with motion, on a visitor's clock or
   a tool's that asks for it. The page's head says the same to the words' entrance (data-no-opening, home-early.js). */
_mayOpen(st, vh) {
if (this._still() || st > 40 || doc.documentElement.hasAttribute('data-no-opening')) return false;
const c = window.__inspyxClock;
return !(c && typeof c.now === 'function') || (c.mode !== 'hold' && !!c.opening);
}

/* The picture comes up out of the sky colour the page shows before the film's first frame (the film box's own
   ground in index.html): that ground is laid over the finished picture, thinning from whole to nothing, so no frame
   shows an empty or half-drawn picture and the first one does not pop in. */
_develop(ctx, W, Hc, dpr, u) {
const a = 1 - u * u * (3 - 2 * u);
if (!(a > 0.002)) return;
if (!this._devG || this._devH !== Hc) {
this._devH = Hc;
const g = this._devG = ctx.createLinearGradient(0, 0, 0, Hc);
g.addColorStop(0, '#94B2CB'); g.addColorStop(0.55, '#D9E4EA'); g.addColorStop(1, '#F8DDBE');
}
ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
ctx.fillStyle = this._devG; ctx.fillRect(0, 0, W, Hc);
ctx.restore();
}

/* The page's night glass (html.film-night, see index.html): on while only the attic is drawn, off everywhere else.
   The class is touched only when it changes, so the page's styles are worked out again twice per visit, not every
   frame. */
_night(on) {
if (on === !!this._nightOn) return;
this._nightOn = on;
doc.documentElement.classList.toggle('film-night', on);
}

/* A page card that waits for the film (see index.html): scene n's. On a steady scroll a scene before it finishes its
   moments on the clock, behind the thumb, and the card would come in over that scene's own cards: the evening's card
   over the attic's (it waits while the attic is the picture), the office's over the call's (it waits while a card of
   the call is up). While the film says wait (html.film-wait-n) the card fades out, or stays out; once it may come
   (html.film-come-n) it comes in over 0.3 s to what the scroll gives it, and from then on follows the scroll. The
   classes are touched only when they change. */
_wait(n, wait) {
const O = this._waitOn || (this._waitOn = {});
if (wait === !!O[n]) return;
O[n] = wait;
const cl = doc.documentElement.classList;
if (wait) { cl.remove('film-come-' + n); cl.add('film-wait-' + n); }
else if (cl.contains('film-wait-' + n)) { cl.remove('film-wait-' + n); cl.add('film-come-' + n); }
}

/* The light on the night card's top edge: how much (0 to 1) and where along it (0 to 100). Stepped (twentieths, 2%
   steps), so the page is restyled only when the light visibly changes, never at every frame of the flash. */
_cardLight(a, x) {
const el = this._talkCard || (this._talkCard = doc.querySelector('[data-scene="3"] [data-card]'));
if (!el) return;
const ka = (Math.round(Math.max(0, Math.min(1, a)) * 20) / 20).toFixed(2), kx = Math.round(Math.max(0, Math.min(100, x)) / 2) * 2 + '%';
if (ka !== this._hiA) { this._hiA = ka; el.style.setProperty('--hi', ka); }
if (kx !== this._hiX) { this._hiX = kx; el.style.setProperty('--hi-x', kx); }
}

/* The colour of the film's top row, for the lid, worked out from the numbers the frame was drawn with: nothing is
   read back from the picture (a read waits for the whole frame to be drawn, 7 to 15 ms in WebKit). It is the middle
   one of five points across the row, so that one point on a rafter is not taken for the attic, and what the film
   draws only here and there at the top (a star, the edge of a cloud) is left out.
   - The street: the sky's top colour, the sun's glow over it, the sun's wash added on.
   - The attic: its own colours at those points (see _roomTop), times the light buffer's light there, plus its night
     blue, the flash's hard shadows, every round light laid on in the air where it reaches, the flash's ghost,
     its white veil, and the grain.
   - Then the colour of a cut as far as it covers the picture, and the darkened corners. */
_top(cut) {
if (!this._lidUse || this._isWide || !cut) return;
const W = this._W, Hc = this._Hc, d = this._dpr, pw = Math.round(W * d), y = 0.5 / d, A = cut.scene === 'attic' ? this._atticLid : null;
const cl = (v) => Math.max(0, Math.min(255, v)), out = [[], [], []];
for (let k = 0; k < 5; k++) {
const x = (Math.min(pw - 1, Math.round(pw * TOP_AT[k])) + 0.5) / d;
const wv = this._ventNow ? this._ventAt(x, y) : null;
let c = A ? this._atticTopAt(A, k, x, y) : wv === 'attic' ? this._atticTopAt(this._atticLid, k, x, y) : wv || this._streetTopAt(x, y);
const r = Math.hypot(x - W / 2, y - Hc * 0.56), a = 0.24 * Math.max(0, Math.min(1, (r - Hc * 0.34) / (Hc * 0.48)));
for (let i = 0; i < 3; i++) out[i].push(cl((c[i] + (cut.col[i] - c[i]) * cut.veil) * (1 - a)));
}
const mid = (v) => Math.round(v.sort((p, q) => p - q)[2]);
this._topCol = 'rgb(' + mid(out[0]) + ', ' + mid(out[1]) + ', ' + mid(out[2]) + ')';
}

/* What the way in shows at the screen point (x, y), from the numbers its frame was drawn with (this._ventNow): the
   attic (in the gap), a board's top or front, the recess, the vent's trim, the gable's shakes; or null where the
   street shows as usual (the sky). For the lid and the page's ground. */
_ventAt(x, y) {
const v = this._ventNow;
if (!v) return null;
if (v.attic && y >= v.gap[0] && y < v.gap[1] && x >= v.x[0] && x < v.x[1]) return 'attic';
const cam = this._cam, z = cam.z, dy = !v.close ? 0 : y < v.gap[0] ? v.dyU : v.dyL, V = VENT, P = this._P;
const wx = cam.x + (x - this._W / 2) / z, wy = cam.y + (y - dy - this._Hh / 2) / z;
const ix = V.x + V.rim, iy = V.y + V.rim;
if (wx >= ix && wx < V.x + V.w - V.rim && wy >= iy && wy < V.y + V.h - V.rim) {
const j = Math.floor((wy - V.b0) / V.pitch), q = wy - V.b0 - j * V.pitch;
if (j >= 0 && j < 5 && q >= 0 && q < V.top) return this._rgb(P.trim, 0.22);
if (j >= 0 && j < 5 && q >= 0 && q < V.top + V.face) return this._rgb(P.trim, 0.62);
return [16, 18, 27];
}
if (wx >= V.x && wx < V.x + V.w && wy >= V.y && wy < V.y + V.h) return this._rgb(P.trim);
if (v.close || (wy > -229 && wy < -128 && Math.abs(wx + 245) <= 163 * (wy + 229) / 101)) return this._rgb(P.shake);
return null;
}

/* The street's top row at (x, y): as _sky and _fx draw it. */
_streetTopAt(x, y) {
const L = this._L, W = this._W, H = this._Hh, sxy = this._skySun(), sx = sxy[0], sy = sxy[1], gk = this._glowK || 1, wxy = this._sunXY();
const hy = Math.max(H * 0.5, Math.min(H, this._pt(1, 0, -60)[1])), t = y / hy;
const c = t < 0.58 ? [0, 1, 2].map((i) => L.top[i] + (L.mid[i] - L.top[i]) * t / 0.58) : [0, 1, 2].map((i) => L.mid[i] + (L.hor[i] - L.mid[i]) * (t - 0.58) / 0.42);
const r = Math.hypot(x - sx, y - sy) / this._glowR(this._sunW || W, sy);
const g = gk * L.glow * Math.max(0, r < 0.22 ? 0.78 + (0.30 - 0.78) * r / 0.22 : 0.30 * (1 - (r - 0.22) / 0.78));
const w = gk * 0.22 * L.glow * LightBuf.shape(this._lightBmp('wash', 256, [[0, 1], [0.5, 0.07 / 0.22], [1, 0]], L.sun), 128 + 128 * Math.hypot(x - wxy[0], y - wxy[1]) / ((this._sunW || W) * 1.3), 128);
const q = (v) => Math.max(0, Math.min(255, Math.round(v / 4) * 4));
return [0, 1, 2].map((i) => Math.min(255, c[i] + (L.sun[i] - c[i]) * g + q(L.sun[i]) * w));
}

/* The attic's top row at the k-th point (x, y), from what _shotD noted of its frame (this._atticLid). */
_atticTopAt(A, k, x, y) {
const room = A.cols[k], l = A.lb.at(x, y), add = [0, 0, 0], mul = [1, 1, 1];
for (const h of A.hard) if (inPoly(h.poly, x, y) && (!h.clip || inPoly(h.clip, x, y))) for (let i = 0; i < 3; i++) mul[i] *= 1 - h.a * (1 - h.col[i] / 255);
for (const g of A.air) {
if (g.out && inPoly(g.out, x, y)) continue;
const h = g.bmp.width / 2, v = g.a * LightBuf.shape(g.bmp, h + h * (x - g.at[0]) / g.r, h + h * (y - g.at[1]) / g.r);
if (v > 0) for (let i = 0; i < 3; i++) add[i] += v * g.bmp.rgb[i];
}
const gr = this._grainAt(x, y);
return [0, 1, 2].map((i) => {
let v = Math.min(255, (room[i] * l[0][i] + NIGHT[i] * l[1]) * mul[i] + add[i]);
if (A.ghost) v = 255 - (255 - v) * (1 - A.ghost * A.ghostTop[k][i] / 255);
return Math.min(255, v + (255 - v) * A.veil + gr);
});
}

/* The attic's own colours at the five points of the film's top row: the room drawn alone, five pixels of it, in a
   small canvas of its own (never the frame), once for each size and each small step of the camera's zoom. */
_roomTop(W, Hc, X, Y, s, zx, zy, zoom, creep) {
const d = this._dpr, pw = Math.round(W * d), zq = Math.round(zoom / 0.005) * 0.005, cq = Math.round((creep || 0) / 0.05) * 0.05;
const key = [pw, Hc, d, s, X(0), Y(0), zq, cq].join(' ');
if (this._roomKey === key) return this._roomCols;
const cv = this._roomCv || (this._roomCv = doc.createElement('canvas'));
cv.width = 5; cv.height = 1;
const x = this._roomCx || (this._roomCx = cv.getContext('2d', { willReadFrequently: true }));
for (let k = 0; k < 5; k++) {
const px = Math.min(pw - 1, Math.round(pw * TOP_AT[k]));
x.save();
x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(k, 0, 1, 1); x.clip();
x.setTransform(d, 0, 0, d, k - px, 0); x.translate(zx, zy); x.scale(zq, zq); x.translate(-zx, -zy);
/* the camera's step into the room and its creep to the side, in small steps, without its sway at rest (a sway of
   a pixel or two does not change the colours of the top row enough to read it again 15 times a second) */
const sq = Math.round(-s * ATTIC_KM * zq * cq * d) / d;
x.translate(sq / zq, 0);
this._atticRoom(x, W, Hc, X, Y, s, { dl: (1 / zq - 1) / ATTIC_KM, cx: cq, cy: 0, zoom: zq, zx: zx, zy: zy, shx: sq, shy: 0 });
x.restore();
}
const p = x.getImageData(0, 0, 5, 1).data, cols = [];
for (let k = 0; k < 5; k++) cols.push([p[k * 4], p[k * 4 + 1], p[k * 4 + 2]]);
this._roomKey = key; this._roomCols = cols;
return cols;
}

/* An iPhone's Safari (iOS 26) floats its own bars over the page and colours what shows behind them itself.
   Measured in the iOS Simulator on 2026-11-12 (iPhone 17, iOS 26.2), with pages in loud colours:
   - behind the bottom of the screen, with Safari's bar open: the page that scrolls, here the story's own
     ground (a picture pinned to the screen, like the film, stops at the bar);
   - behind the bottom, with the bar tucked away: the body's background. A strip pinned to the bottom of the
     screen changes nothing there, and neither does the html element's background;
   - behind the top: on iOS 26.2 it looked like the film's box as the stylesheet colours it, read once; a colour
     set on that box later by script, a forced new layout, a nudge of the box and a theme-color tag changed
     nothing. Measured again later the same day (iOS 26.4 and 27.0, with parts of the page painted in loud
     colours): Safari colours its top bar from the background colour of a strip pinned to the top edge (full
     width, 12 px deep, over everything), and FOLLOWS that strip when its colour changes, a moment after
     scrolling stops. It does not follow the body, the html element, the film's box or a theme-color tag.
     That strip is the lid (see the end of this function, and .lid in index.html).
   Left alone, the bottom was a white strip under the street. So on phones the story's ground takes the colour
   of the film's last row, and the body the colour of whatever lies at the bottom of the screen: the film's
   last row, the white sheet, the black waitlist, the black footer (black since 2026-12-21, the dark footer; the
   white guides list between them keeps the waitlist's black, as it did before).
   In the wide layout the film is the whole window and the root's ground is the sky's blue (the stylesheet's); below
   the film the body's ground follows the white sheet, the black waitlist and the black footer as on a phone. On a
   tablet's column nothing is set: the page keeps its own dark ground there. */
_bars(st) {
const phone = !this._isWide && window.innerWidth <= 520 && !!this._groundCol;
const ground = phone ? this._groundCol : '';
if (this._story && ground !== this._groundOn) { this._groundOn = ground; this._story.style.backgroundColor = ground; }
let under = '';
if (phone) {
const m = this._marks, b = st + (window.innerHeight || 0);
under = !m || b < m.sheet ? ground : b < m.wait ? 'rgb(255, 255, 255)' : b < m.foot ? 'rgb(0, 0, 0)' : 'rgb(0, 0, 0)';
}
else if (this._isWide) {
const m = this._marks, b = st + (window.innerHeight || 0);
under = !m || b < m.sheet ? '' : b < m.wait ? 'rgb(255, 255, 255)' : b < m.foot ? 'rgb(0, 0, 0)' : 'rgb(0, 0, 0)';
}
if (under !== this._underOn) { this._underOn = under; doc.body.style.backgroundColor = under; }
/* The top of the screen: the lid takes the colour of what lies under it there. */
if (this._lidUse) {
let over = '';
if (phone && this._topCol) { const m = this._marks; over = !m || st < m.sheet ? this._topCol : st < m.wait ? 'rgb(255, 255, 255)' : st < m.foot ? 'rgb(0, 0, 0)' : 'rgb(0, 0, 0)'; }
if (over !== this._lidOn) { this._lidOn = over; this._lid.style.backgroundColor = over; }
}
}

/* Reads where the sections and cards sit, and fades a card out as the next section pushes it away. */
_layout(y0, st, now) {
const wide = !!(this._wide && this._wide.matches);
const key = window.innerWidth + ':' + doc.documentElement.scrollHeight + ':' + (wide ? 'w' : 'n');
/* (where the browser has no observer, it is read every 600 ms) */
if (!this._geo || this._geoKey !== key || this._geoDirty || (!this._ro && Math.abs(now - this._geoAt) > 600)) {
this._geoDirty = false; this._geoKey = key; this._geoAt = now; this._isWide = wide;
const top = (el) => el.getBoundingClientRect().top + y0;
const secs = doc.querySelectorAll('[data-scene]');
const scn = [];
let hero = null;
for (let i = 0; i < secs.length; i++) {
const n = parseFloat(secs[i].getAttribute('data-scene'));
if (n === 0) hero = secs[i];
if (n >= 1 && secs[i].offsetHeight > 0) scn.push({ n: n, top: top(secs[i]), h: secs[i].offsetHeight });
}
const cards = doc.querySelectorAll('[data-card]');
/* on a phone the cards lie over the film, so each scene keeps clear of its card; in the wide layout the cards stand
   beside the film's part of the window, which starts under the header (its bottom, 72 px, plus 16) */
const geo = [], tops = wide ? { 1: 88, 2: 88, 3: 88, 4: 88 } : { 1: 353, 2: 376, 3: 325, 4: 315 };
for (let i = 0; i < cards.length; i++) {
const el = cards[i], sec = el.parentNode;
if (!sec || !sec.getAttribute) continue;
const n = parseInt(sec.getAttribute('data-scene'), 10), h = el.offsetHeight;
if (!(h > 0)) continue;
const stick = parseFloat(window.getComputedStyle(el).top) || 0;
if (!wide && n >= 1 && n <= 4) tops[n] = stick + h;
if (n === 3) this._stick3 = wide ? 0 : stick;
/* (on a wide screen the attic's card stands in the words' column, from its sticky top down its height: the night glass
   comes on once the attic's dark lies under the whole of it, see _ventNow's cover) */
if (n === 3) this._card3W = wide ? [stick, stick + h] : null;
const scs = window.getComputedStyle(sec), pb = parseFloat(scs.paddingBottom) || 0;
/* (where the card sits in its scene before it sticks, from the styles: its box is moved by its stickiness and by
   its own way in) */
const off = (parseFloat(scs.paddingTop) || 0) + (parseFloat(window.getComputedStyle(el).marginTop) || 0);
geo.push({ el: el, n: n, top: top(sec), end: sec.offsetHeight, off: off, ch: h, stick: stick, limit: top(sec) + sec.offsetHeight - pb - h - stick });
}
const he = doc.querySelector('[data-hero-end]');
/* (the promise's place in the layout: the words' entrance moves its box for a moment, and the street must not follow
   that) */
const lift = (el) => { const m = window.getComputedStyle(el).transform; return m && m !== 'none' ? (new DOMMatrixReadOnly(m)).m42 : 0; };
const hb = wide ? 0 : (he ? top(he) - lift(he) + he.offsetHeight : 430);
/* (the hint's left edge on a phone, which the mailbox keeps clear of in the opening: see _nearSee; in the wide layout
   the film stands beside the words) */
const hint = wide ? null : doc.querySelector('.hint');
this._hintL = hint ? hint.getBoundingClientRect().left : Infinity;
const probe = doc.querySelector('[data-svh]');
const story = doc.querySelector('[data-story]');
const sheet = doc.querySelector('[data-sheet]');
/* (the 3D report scene's phone, where it stands in the page's layout, without its own moves: the report's moments
   follow it, see _repMarks; the screen is taken as the small one, deaf to the browser's bars folding) */
const ph = doc.querySelector('[data-shot] .ph');
let phY = null;
for (let el = ph; el; el = el.offsetParent) phY = (phY || 0) + el.offsetTop;
this._phTop = phY;
/* (where the page lays out the 3D report scene's cards at this width, each card's middle from the stage's middle:
   the small copy of the scene moves its cards as the page does, see REPORT_3D.lay) */
const stg = doc.querySelector('[data-shot] .shot-stage');
this._r3lay = {};
for (const k of REPORT_3D_CARDS) { const e = stg && stg.querySelector('.fl-' + k); this._r3lay[k] = e ? e.offsetLeft + e.offsetWidth / 2 - stg.offsetWidth / 2 : REPORT_3D.lay[k]; }
this._Hs = probe ? probe.offsetHeight : 0;
this._V = hero ? hero.offsetHeight : (this._Hs || window.innerHeight);
this._end = sheet ? top(sheet) + 90 : Infinity;
const sig = (wide ? 'w' : 'n') + hb + '|' + tops[1] + '|' + tops[2] + '|' + tops[3] + '|' + tops[4] + '|' + this._Hs;
if (sig !== this._geoSig) { this._geoSig = sig; this._lastT = -1; }
this._scn = scn; this._geo = geo; this._tops = tops; this._heroB0 = hb;
const wait = doc.querySelector('.wait'), foot = doc.querySelector('.foot');
this._marks = sheet && wait && foot ? { sheet: top(sheet), wait: top(wait), foot: top(foot) } : null;
/* (the page y where the first screen's words end, from the offsets: the words' entrance does not move it) */
const hin = doc.querySelector('.hero-in');
let hy = null;
if (hin) { hy = hin.offsetHeight; for (let e = hin; e; e = e.offsetParent) hy += e.offsetTop; }
this._heroEnd = hy;
this._frees(wide, cards);
this._cardRanges(wide);
}
this._heroY = this._heroB0 - st;
this._cardFade(st);
}

/* Where each of the page's cards comes in and steps back on this screen (CARD_AT), in px of its scene's way up the
   screen. Worked out when the layout changes, never in between, and handed to the page's view timelines as
   --card-in and --card-out; kept for the script's own fade. The vent is where the attic's far vent sits at its first
   rest: the place the camera dives into (see _wayIn) and comes back out of. */
_cardRanges(wide) {
const cv = this._cv, hs = doc.documentElement.clientHeight || window.innerHeight || 800;
const W = cv.clientWidth, Hc = cv.clientHeight, H = Math.min(Hc, this._Hs || Hc), r = cv.getBoundingClientRect();
const af = W && H ? this._atticFrame(W, H) : null;
this._ventPlace = af ? [r.left + af.ox + ATTIC_VP[0] * af.s, r.top + af.oy + (ATTIC_VP[1] - 22) * af.s] : [0, hs * 0.67];
let outAt = null;
for (let i = 0; i < this._geo.length; i++) {
const g = this._geo[i], at = (wide ? CARD_AT_WIDE : CARD_AT)[g.n];
if (!at) { g.at = null; continue; }
/* (clear: where the first screen's words have left the screen, in px of this scene's way up it) */
const q = { h: hs, end: g.end, off: g.off, ch: g.ch, stick: g.stick, vent: this._ventPlace[1], clear: this._heroEnd != null ? (wide ? this._heroGone() : this._heroEnd) - g.top + hs : 0 };
let pin = typeof at.in === 'function' ? at.in(q) : [at.in[0] * hs, at.in[1] * hs];
const pout = typeof at.out === 'function' ? at.out(q) : [g.end + at.out[0] * hs, g.end + at.out[1] * hs];
/* (wide: the column holds one block of words at a time, so a card starts in only once the card before it is out;
   both ranges are in px of a scene's way up the screen, the earlier one turned into this scene's terms. Its way in
   is CARD_WIDE_IN px at most: a phone's is a share of the screen's height, which on a tall window would leave a
   card still coming in as its scene's film begins) */
if (wide) {
  const s0 = outAt != null ? Math.max(pin[0], outAt - g.top + 8) : pin[0];
  pin = [s0, s0 + Math.max(80, Math.min(pin[1] - pin[0], CARD_WIDE_IN))];
}
g.at = [pin[0], pin[1], pout[0], pout[1]].map((v) => Math.round(v));
outAt = g.top + g.at[3];
g.hs = hs;
const ci = 'cover ' + g.at[0] + 'px cover ' + g.at[1] + 'px', co = 'cover ' + g.at[2] + 'px cover ' + g.at[3] + 'px';
if (g.el.style.getPropertyValue('--card-in') !== ci) g.el.style.setProperty('--card-in', ci);
if (g.el.style.getPropertyValue('--card-out') !== co) g.el.style.setProperty('--card-out', co);
}
}

/* The page's cards, each frame. Where the page's view timelines run them (CARD_CSS, on a phone, motion on) nothing
   is written here. On a phone without them the script gives each card the same opacity from the same ranges, but
   not the small scale and drop: a card of blurred glass moved by the script each frame costs an older browser a
   new blur each frame, and the opacity alone decides when its words can be read. In the wide layout, where nothing
   covers the film, a card fades only as the next section pushes it away. */
_cardFade(st) {
const wide = this._isWide, css = CARD_CSS && !this._still();
const cl = (x) => Math.max(0, Math.min(1, x));
for (let i = 0; i < this._geo.length; i++) {
const g = this._geo[i];
let op = '';
if (css) { /* the view timelines do it */ }
else if (!g.at) { const pushed = st - g.limit; op = pushed <= 0 ? '' : String(Math.round(Math.max(0, 1 - pushed / 100) * 50) / 50); }
else {
/* as the keyframes card-in and card-out do it: in, the words whole by 60% of the way; out, laid over what in left */
const e = st + g.hs - g.top, a = g.at, pi = cl((e - a[0]) / (a[1] - a[0])), po = cl((e - a[2]) / (a[3] - a[2]));
const o = Math.min(1, pi / 0.6) * (1 - po);
op = o >= 1 ? '' : String(Math.round(o * 1000) / 1000);
}
if (g.op !== op) { g.op = op; g.el.style.opacity = op; }
}
}

/* Film time: 1 at the top of the page, then one unit for each scene's stretch of page.
   The Spex scene has a longer stretch than the others. In Mia's scene and the Spex Business scene the clock runs
   straight on (their moments play on the film's own clock); in the Spex scene it runs 1,300 px a unit until the scene
   is fully on and then flows on, slower, to the end of the stretch, so no drag there moves nothing. this._callU (the
   phone call), this._deskU (the office's moments)
   and this._talkU (the conversation) each go 0 to 1 over their sequence; with motion off this._talkStill says which
   of the conversation's stills shows (-1 before it). */
_filmTime(st, still) {
const V = this._V, a = this._scn || [];
let T = 1, talk = 0, desk = 0, call = 0;
this._talkStill = -1;
for (let i = 0; i < a.length; i++) {
const e = st + V - a[i].top;
if (e <= 0) break;
const n = a[i].n, h = a[i].h, hold = SEQ_HOLD[n];
if (n > 1) call = 1;
if (n > 2) desk = 1;
if (n > 3) talk = 1;
if (n === 1) {
/* Mia's call: the clock runs straight through its stretch, and the call's place in it (call, 0 to 1) only says which
   of its moments the scroll has reached; with motion off the scene before holds until the first of them, and then
   the picture is the cab's */
const sp = this._seqSpan(1, V, h);
this._callSpan = sp[1] - sp[0];
call = Math.min(1, Math.max(0, (e - sp[0]) / (sp[1] - sp[0])));
T = n + (still ? (call >= CALL_MOMENTS[0] ? 0.995 : 0) : Math.min(1, e / h));
} else if (n === 2) {
/* the office: the same, its place in its stretch (desk) only says which of its moments the scroll has reached */
const sp = this._seqSpan(2, V, h);
this._deskSpan = sp[1] - sp[0];
desk = Math.min(1, Math.max(0, (e - sp[0]) / (sp[1] - sp[0])));
T = n + (still ? (desk >= DESK_MOMENTS[0] ? 0.995 : 0) : Math.min(1, e / h));
} else if (hold && h > 1300) {
const sp = this._seqSpan(n, V, h);
const raw = Math.min(1, Math.max(0, (e - sp[0]) / (sp[1] - sp[0])));
/* the clock stops just after the scene is fully on, and starts again that far from the end */
const pl = e <= hold ? e : Math.max(hold, e - (h - 1300));
let u;
if (still) {
/* motion off: the scene before holds until the sequence starts; then each piece is a still of its own */
const stills = SEQ_STILLS[n];
T = n + (e < sp[0] ? 0 : 0.995);
u = raw; this._talkStill = e < sp[0] ? -1 : Math.min(stills.length - 1, Math.floor(raw * stills.length));
} else {
const on = hold / 1300;
T = n + (SEQ_FLOWS[n] ? (e <= hold ? e / 1300 : on + (1 - on) * Math.min(1, (e - hold) / (h - hold))) : Math.min(1, pl / 1300));
u = raw;
}
talk = u;
} else {
const q = Math.min(1, e / h);
T = n + (still ? (q < 0.5 ? 0 : 0.995) : q);
}
}
this._talkU = talk; this._deskU = desk; this._callU = call;
/* how far into the Spex scene's stretch the scroll is, in px, and where its sequence starts (for the way in) */
const s3 = a.find((x) => x.n === 3);
this._e3 = s3 ? st + V - s3.top : -1; this._E1 = s3 ? this._seqSpan(3, V, s3.h)[0] : 775;
/* (and into the evening scene's stretch, for the way out) */
const s4 = a.find((x) => x.n === 4);
this._e4 = s4 ? st + V - s4.top : -1e9; this._h4 = s4 ? s4.h : 1300;
return T;
}

/* Where a scene's sequence starts and ends, in px from where its stretch enters the screen:
   from just after the scene is fully on and its card has settled, to a little before the stretch ends.
   On a very tall window the card settles late, and the sequence would run on past the end of its stretch
   (and be cut off as the next scene comes in). There it starts sooner, so that it keeps 900 px of its own (SEQ_KEEP). */
_seqSpan(n, V, h) {
const t1 = h - 150;
/* (Mia's call: its three moments' marks lie in the same place of its stretch on every screen) */
if (n === 1) return [CALL_FROM, Math.max(CALL_FROM + 300, t1)];
if (n === 2) return [DESK_FROM, Math.max(DESK_FROM + 300, t1)];
const t0 = Math.max(SEQ_HOLD[n] + 40, Math.min(Math.max(SEQ_HOLD[n], V - 80) + 40, t1 - (SEQ_KEEP[n] || 900)));
return [t0, Math.max(t0 + 600, t1)];
}

/* Which scene the frame draws, and how far the cut's colour covers it (see CUTS).
   `side` is how many cuts the scroll has passed, `shown` how many the picture has: while they differ the picture
   closes, at full cover it takes one step, and once they agree it opens again. A cut that is turned back half-way
   simply opens again on the scene it came from. While things land finished (this._snap) there is no cut to play:
   the picture is the scene of that place, uncovered, and the line is the line, without the band. */
_cut(T) {
const c = this._cuts || (this._cuts = { side: -1, shown: 0, v: 0, via: 0 });
/* Flown in through the vent (WAY_IN), the way into the attic is not a cut: the scene is the attic exactly where the
   scroll reaches the end of the way in, both ways, with no band and no veil (the boards have just left the picture).
   Nor is the way out: the scene is the street (the vent close up, the attic only in its gap) once the camera has
   backed up to the boards (_wayOut). */
const scrub = WAY_IN === 'vent' && !this._still();
const past = (i, band) => (i === 0 && scrub ? this._e3 >= this._E1 : i === 1 && scrub && this._outS ? this._outS.lead >= OUT.close : T >= CUTS[i].at + band);
let side = c.side;
if (this._snap || side < 0) { side = 0; while (side < CUTS.length && past(side, 0)) side++; }
else {
while (side < CUTS.length && past(side, CUT_BAND)) side++;
while (side > 0 && !past(side - 1, -CUT_BAND)) side--;
}
c.side = side;
if (scrub && c.v === 0 && c.shown !== side) c.shown = side;
if (this._snap) { c.shown = side; c.v = 0; }
else if (c.shown !== side) {
const up = side > c.shown;
if (c.v === 0) c.via = up ? c.shown : c.shown - 1;
c.v += this._dt / (CUTS[c.via].secs / 2);
if (c.v >= 1) {
const over = c.v - 1;
c.shown += up ? 1 : -1;
if (c.shown === side) c.v = Math.max(0, 1 - over);
else { c.v = 1; c.via = up ? c.shown : c.shown - 1; }
}
} else if (c.v > 0) c.v = Math.max(0, c.v - this._dt / (CUTS[c.via].secs / 2));
if (c.v > 0 || c.shown !== side) this._moving = true;
const v = c.v * c.v * (3 - 2 * c.v);
return { scene: c.shown > 0 ? CUTS[c.shown - 1].to : 'street', veil: v, col: CUTS[c.via].through };
}

/* For the tools: the scroll position that shows scene n's sequence at u (0 at its start, 1 at its end). */
seqScroll(n, u) {
const a = this._scn || [];
for (let i = 0; i < a.length; i++) {
if (a[i].n === n) { const sp = this._seqSpan(n, this._V, a[i].h); return Math.round(a[i].top - this._V + sp[0] + u * (sp[1] - sp[0])); }
}
return 0;
}
talkScroll(u) { return this.seqScroll(3, u); }
deskScroll(u) { return this.seqScroll(2, u); }
callScroll(u) { return this.seqScroll(1, u); }
/* For the tools: the scroll position 60 px past the mark of the call's moment k (3: the put-away), where it rests. */
callMoment(k) {
const s1 = (this._scn || []).find((x) => x.n === 1), s2 = (this._scn || []).find((x) => x.n === 2);
if (k >= CALL_MOMENTS.length) return s2 ? Math.round(s2.top - this._V + CALL_AWAY + 60) : 0;
const sp = s1 ? this._seqSpan(1, this._V, s1.h) : [0, 1];
return s1 ? Math.round(s1.top - this._V + sp[0] + CALL_MOMENTS[k] * (sp[1] - sp[0]) + 60) : 0;
}

/* For the tools: the scroll position 60 px past the mark of the office's moment k (3: the put-away), where it rests. */
deskMoment(k) {
const s2 = (this._scn || []).find((x) => x.n === 2), s3 = (this._scn || []).find((x) => x.n === 3);
if (k >= DESK_MOMENTS.length) return s3 ? Math.round(s3.top - this._V + DESK_AWAY + 60) : 0;
const sp = s2 ? this._seqSpan(2, this._V, s2.h) : [0, 1];
return s2 ? Math.round(s2.top - this._V + sp[0] + DESK_MOMENTS[k] * (sp[1] - sp[0]) + 60) : 0;
}

_initFilm() {
const H = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const K = (d, o) => { const r = { d: d }; for (const k in o) r[k] = typeof o[k] === 'string' ? H(o[k]) : o[k]; return r; };
this._keys = [
K(0.00, { top: '#A9CBE8', mid: '#D9E4EA', hor: '#F8DDBE', tint: '#FFEBD6', shade: 0.97, sh: '#BDC2E0', haze: '#F4DCC6', hazeAmt: 0.42, sx: 0.14, sy: 0.10, sun: '#FFF1D6', glow: 0.9, win: 0, cloud: '#FFF6EC', cloudSh: '#EBCDB6', shDir: 1.6, shA: 0.24, stars: 0, alt: 0.25 }),
K(0.33, { top: '#62A8E2', mid: '#9FCDF0', hor: '#DCEEFA', tint: '#FFFFFF', shade: 1.0, sh: '#A9B4D8', haze: '#D9EAF7', hazeAmt: 0.20, sx: 0.50, sy: 0.66, sun: '#FFFFFF', glow: 0.5, win: 0, cloud: '#FFFFFF', cloudSh: '#D5E3F0', shDir: 0.15, shA: 0.32, stars: 0, alt: 1 }),
K(0.62, { top: '#6AA7DC', mid: '#B4D2EA', hor: '#F2E4CC', tint: '#FFF4E2', shade: 0.99, sh: '#B3B5D2', haze: '#EFE3CE', hazeAmt: 0.26, sx: 0.80, sy: 0.40, sun: '#FFF4DC', glow: 0.6, win: 0, cloud: '#FFF9EE', cloudSh: '#E6DCCB', shDir: -0.8, shA: 0.30, stars: 0, alt: 0.6 }),
K(0.84, { top: '#6F8FC0', mid: '#EFC79B', hor: '#FFAD6B', tint: '#FFD9A8', shade: 0.93, sh: '#A99DBE', haze: '#FFC896', hazeAmt: 0.46, sx: 0.90, sy: 0.13, sun: '#FFC98A', glow: 1.0, win: 0.3, cloud: '#FFD9B3', cloudSh: '#E99A6E', shDir: -2.0, shA: 0.24, stars: 0, alt: 0.2 }),
/* the evening's hours: sunset, as the sun touches the far trees (an ember line along them, pink under the clouds,
   violet above); the blue hour, cool, the first stars; night; and the deeper night that goes on under the page's
   white sheet (the street in it at most a quarter darker than at night, so the street stays a street). `win` is how warm the unlit glass looks, the sky it gives back: the lights inside go on place by
   place (see _lights), never with the hour. */
K(0.90, { top: '#4E4A86', mid: '#D98A8E', hor: '#FF8A48', tint: '#FFB98A', shade: 0.86, sh: '#9A88B8', haze: '#E89A86', hazeAmt: 0.48, sx: 0.92, sy: 0.06, sun: '#FF8040', glow: 1.0, win: 0.25, cloud: '#F4A487', cloudSh: '#E8707A', shDir: -2.225, shA: 0.18, stars: 0, alt: 0.125 }),
K(0.95, { top: '#1E2A5C', mid: '#4A4F8A', hor: '#C86E6A', tint: '#8E90C0', shade: 0.70, sh: '#B8BCDC', haze: '#5A5A8E', hazeAmt: 0.5, sx: 0.94, sy: -0.01, sun: '#FF7A50', glow: 0.75, win: 0.12, cloud: '#7A76A6', cloudSh: '#8A5F80', shDir: -2.41, shA: 0.12, stars: 0.5, alt: 0.06 }),
K(1.00, { top: '#121A36', mid: '#2A2E58', hor: '#4E4470', tint: '#6E78A6', shade: 0.60, sh: '#C9CCE3', haze: '#3E3E6C', hazeAmt: 0.5, sx: 0.95, sy: -0.04, sun: '#FF9A6A', glow: 0.45, win: 0.06, cloud: '#4E4E7A', cloudSh: '#2E2D52', shDir: -2.6, shA: 0.08, stars: 1, alt: 0 }),
K(1.12, { top: '#0B1028', mid: '#1C2046', hor: '#2E2A52', tint: '#6470A0', shade: 0.54, sh: '#C9CCE3', haze: '#2E2E58', hazeAmt: 0.5, sx: 0.95, sy: -0.04, sun: '#FF9A6A', glow: 0.25, win: 0.04, cloud: '#3A3A62', cloudSh: '#22213E', shDir: -2.6, shA: 0.08, stars: 1, alt: 0 })
];
/* (the planes' bitmaps, see _planeBmps, are made at these hours only, and mixed between them: the day's four and two
   of the night, so the evening costs them one bitmap more, not four) */
this._pkeys = [0, 0.33, 0.62, 0.84, 0.95, 1.12].map((d) => this._keys.find((k) => k.d === d));
const pal = { siding: '#B7C3C8', siding2: '#C6D0D3', shake: '#CBD4D6', trim: '#F5F2EB', roof: '#5A5F67', roofEdge: '#3F444B', door: '#9B5A3A', gdoor: '#EEEAE1', shutter: '#3C4750', brick: '#A56F5A', found: '#9D9C97', lawnA: '#86AE62', lawnB: '#6C9B4D', walk: '#CFCBC3', drive: '#C7C3BB', sidewalk: '#D4D1CA', curbTop: '#DAD7D0', curbFace: '#A9A7A1', street: '#74787D', street2: '#5E6267', shrubA: '#5C8A49', shrubB: '#7BA85C', treeA: '#4F7F4A', treeB: '#6F9E55', fence: '#B99C7B', ladder: '#C9CED4', truck: '#F3F3F0', tire: '#23262B', rim: '#B9BEC4', bumper: '#3A3E44', vest: '#E8853B', jeans: '#3B475A', cap: '#2C3D57', skin: '#C99B7C', hair: '#4A3B32', metal: '#A9AEB4', metalD: '#858A91', box: '#2E3237' };
this._P = {};
for (const k in pal) this._P[k] = H(pal[k]);
this._G = { k: 1.22, yG: 40, swT: -16.9, swB: 1.4, curb: 9.2, xF: -128 };
this._FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
}

_lightAt(d) {
const ks = this._keys;
let i = 0;
while (i < ks.length - 2 && d > ks[i + 1].d) i++;
const a = ks[i], b = ks[i + 1];
const u = Math.min(1, Math.max(0, (d - a.d) / (b.d - a.d)));
const o = {};
for (const k in a) {
const va = a[k], vb = b[k];
o[k] = typeof va === 'number' ? va + (vb - va) * u : [va[0] + (vb[0] - va[0]) * u, va[1] + (vb[1] - va[1]) * u, va[2] + (vb[2] - va[2]) * u];
}
return o;
}

_c(b, sh, dp, a) {
const L = this._L;
let r = b[0] * L.tint[0] / 255 * L.shade, g = b[1] * L.tint[1] / 255 * L.shade, bl = b[2] * L.tint[2] / 255 * L.shade;
if (sh) { r += (r * L.sh[0] / 255 - r) * sh; g += (g * L.sh[1] / 255 - g) * sh; bl += (bl * L.sh[2] / 255 - bl) * sh; }
if (dp) { const h = L.hazeAmt * dp; r += (L.haze[0] - r) * h; g += (L.haze[1] - g) * h; bl += (L.haze[2] - bl) * h; }
return a == null ? 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ')' : 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (bl | 0) + ',' + a + ')';
}

/* The same colour sum as _c, as three numbers, for mixing two colours. */
_rgb(b, sh) {
const L = this._L, o = [];
for (let i = 0; i < 3; i++) { let v = b[i] * L.tint[i] / 255 * L.shade; if (sh) v += (v * L.sh[i] / 255 - v) * sh; o.push(v); }
return o;
}

_rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : Math.max(0, a).toFixed(3)) + ')'; }

/* Glass: dark, with the sky's colour in it and as warm as the hour's `win`; `on` (0 to 1) a light on behind it, the
   pane then the lamp's warm colour whatever the hour (see _lights). */
_glass(on) { return this._rgba(this._glassAt(on), 1); }

/* The glass's colour as three numbers (the one arithmetic of every glass: the house's panes and the truck's, see
   _cabTint): its dark, then warmed as far as the hour's `win` and a light behind it say. */
_glassAt(on) {
const L = this._L, g = this._glassDark();
const w = L.win + (1 - L.win) * (on || 0);
return [g[0] + (255 - g[0]) * w, g[1] + (214 - g[1]) * w, g[2] + (140 - g[2]) * w];
}

/* The glass's dark: the sky's middle colour in dark glass, as shaded as the hour. */
_glassDark() {
const L = this._L;
const d = [34 + (L.mid[0] - 34) * 0.38, 46 + (L.mid[1] - 46) * 0.38, 60 + (L.mid[2] - 60) * 0.38];
const k = 0.55 + 0.45 * L.shade;
return [d[0] * k, d[1] * k, d[2] * k];
}

/* The truck's glass, and the one tint for anything drawn behind it (laid over it at 0.55): the house's glass by day
   and up to the golden hour; from there to the sunset it stops warming as a lit room's would (nothing is lit in the
   cab) and gives back the sky of the hour instead, its middle colour over the dark glass. */
_cabTint() {
const L = this._L, e = this._ease(this._ramp(0.84, 0.90, this._dNow || 0));
if (!(e > 0)) return this._glass();
const g = this._glassDark(), warm = this._glassAt(0), sky = g.map((v, i) => v + (L.mid[i] - v) * 0.3);
return this._rgba(warm.map((v, i) => v + (sky[i] - v) * e), 1);
}

/* The house's lights in the evening. Each of the report's pages leaves from a place the day touched (see _pagesE),
   and the light there comes on as its page goes, so the street fills with light as the report gathers: the big
   window (0), the door and its lantern (1), the garage's window row and lanterns (2), the truck's dash (3), the
   gable vent (4, faint: the house's light up through the attic's hatch) and, over the roof, the first star (5). The
   big window's light catches twice before it holds, the way a lamp's does (a moment of its own time, `lite.flick`,
   never while things land finished). The small window is no page's place: it is the night's first lamp, on by the
   hour alone as the blue hour begins. Each eases on, on a spring; scrolled back above its page's start it goes out
   again. The switch belongs to the page, so a pane, a lantern's core, the dash's lamps light at it whatever the
   hour; how far a light reaches on the ground and in the sky belongs to the hour (`_liteDark`: a quarter at sunset,
   all of it by the blue hour), so a pool of lamplight never lies on a sunlit lawn as a stain, and the first star is
   a faint point while the sun is up. Before the pages every light is off and the street is as it was. */
_lights(T) {
const ramp = this._ramp, ease = this._ease, Q = this._lite || (this._lite = {}), nowS = (this._now || 0) / 1000;
let any = false;
for (const i of [0, 1, 2, 3, 4, 5]) {
let on = this._to('lite.' + i, this._on('lite.' + i, nowS, this._pageStart(i), 0) ? 1 : 0, 20, 1);
if (i === 0) { const s = this._shot('lite.flick', nowS, this._pageStart(0), 0.22, 2); if ((s >= 0.07 && s < 0.10) || (s >= 0.17 && s < 0.20)) on *= 0.3; }
Q[i] = on < 0.002 ? 0 : on > 0.998 ? 1 : on;
any = any || Q[i] > 0;
}
Q.small = ease(ramp(4.86, 4.90, T));
any = any || Q.small > 0;
/* the neighbours' lamps, after the small window, one house at a time in an order that is no order (PANES_ON), each
   on in a moment, until every far pane is lit at night; scrolled back above its moment, out */
this._panes = PANES_ON.map((k) => ease(ramp(4.875 + 0.015 * k, 4.883 + 0.015 * k, T)));
/* (the neighbours' porch lamps and windows, in the wide layout: NEIGH_ON) */
this._nbr = NEIGH_ON.map((a) => ease(ramp(a, a + 0.008, T)));
this._liteAny = any;
this._liteDark = 0.25 + 0.75 * ease(ramp(0.86, 0.95, this._dNow));
}

/* The moon's crescent, made once: a disc with a disc taken out of it on the left, so the lit sliver is on the right,
   and the whole disc laid faintly behind it (the night side catches a little light). */
_moonBmp() {
if (this._moonC) return this._moonC;
const c = doc.createElement('canvas'), x = c.getContext('2d'), h = 32;
c.width = c.height = 2 * h;
x.fillStyle = 'rgb(255,246,222)'; x.beginPath(); x.arc(h, h, h - 1, 0, 6.2832); x.fill();
x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(h - 0.42 * h, h - 0.05 * h, h - 1, 0, 6.2832); x.fill();
x.globalCompositeOperation = 'destination-over'; x.fillStyle = 'rgba(190,200,235,0.10)'; x.beginPath(); x.arc(h, h, h - 1, 0, 6.2832); x.fill();
x.globalCompositeOperation = 'source-over';
this._moonC = c;
return c;
}


/* A lantern's lamp lit (`on` 0 to 1): a warm core inside its frame at (x, y), 6 by 11. */
_lamp(ctx, x, y, on) {
if (!(on > 0.002)) return;
ctx.fillStyle = 'rgba(255,222,160,' + (0.95 * on).toFixed(3) + ')'; this._rr(ctx, x + 1.2, y + 2, 3.6, 7, 1); ctx.fill();
}

/* The lights' warm pools on the ground in front of the house: under the big window, on the walk at the door, on the
   drive under the garage's lanterns, and the house's light, faint and wide, across the road in front of it. Each is the window's kept light bitmap laid flat on the ground (an ellipse,
   from the ground's own points, so it lies in the ground's perspective), added onto it. */
_pools(ctx) {
const Q = this._lite;
if (!Q || !this._liteAny) return;
const dk = this._liteDark, bmp = this._lightBmp('window', 128, [[0, 1], [1, 0]], [255, 190, 110]);
const P = [[115, 34, 96, 30, Q[0]], [-37, 24, 44, 20, Q[1]], [-385, 20, 48, 17, Q[2]], [-111, 20, 48, 17, Q[2]], [-60, 300, 300, 60, 0.4 * Math.max(Q[0], Q[1], Q[2])]];
this._screen(ctx);
ctx.globalCompositeOperation = 'lighter';
for (const q of P) {
const a = 0.24 * q[4] * dk;
if (!(a > 0.002)) continue;
const c = this._gp(q[0], q[1], 0), rx = Math.abs(this._gp(q[0] + q[2], q[1], 0)[0] - c[0]), ry = Math.abs(this._gp(q[0], q[1] + q[3], 0)[1] - this._gp(q[0], q[1] - q[3], 0)[1]) / 2;
ctx.globalAlpha = a; ctx.drawImage(bmp, c[0] - rx, c[1] - ry, 2 * rx, 2 * ry);
}
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}

_shadow(al) { return 'rgba(18,24,46,' + Math.max(0, al).toFixed(3) + ')'; }

/* ---- the light kit ----
   A light (the sun's wash, a lit window, a ringing phone, a torch) is a soft falloff added onto the picture. Filled
   as a gradient under 'lighter' it costs WebKit milliseconds a fill; drawn once into a small canvas and laid on with
   drawImage it costs next to nothing, and looks the same.
   _lightBmp makes those small canvases and keeps them. `stops` are [place 0 to 1, alpha] (or [place, alpha, rgb]
   where the colour changes along the way), drawn round, from the middle out, or `along`, from the left edge to the
   right. The strongest stop is 1: how strong a light is comes from globalAlpha where it is laid on. Each is kept
   under its key and its colour, the colour taken in steps of 4, so a light whose colour drifts with the hour is made
   again now and then, not at every frame. Only canvases in memory: the page's security rule allows no data: or
   blob: pictures. */
_lightBmp(key, size, stops, rgb, along) {
const q = (v) => Math.max(0, Math.min(255, Math.round(v / 4) * 4));
const col = rgb ? [q(rgb[0]), q(rgb[1]), q(rgb[2])] : null;
const id = key + (col ? ':' + col.join(',') : '');
const M = this._bmps || (this._bmps = new Map());
let c = M.get(id);
if (c) { M.delete(id); M.set(id, c); return c; }
c = doc.createElement('canvas');
c.width = size; c.height = along ? 4 : size;
const x = c.getContext('2d'), h = size / 2;
const g = along ? x.createLinearGradient(0, 0, size, 0) : x.createRadialGradient(h, h, 0, h, h, h);
for (let i = 0; i < stops.length; i++) { const s = stops[i], k = s[2] || col; g.addColorStop(s[0], 'rgba(' + k[0] + ',' + k[1] + ',' + k[2] + ',' + s[1] + ')'); }
x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
c.stops = stops; c.along = !!along; c.rgb = col || stops[0][2]; c.id = id;
M.set(id, c);
/* the ones used last are kept; one not seen for a while is simply made again if it comes back (96: the whole film,
   with the sky's glow and clouds and the evening's colours drifting with the hour, fits) */
if (M.size > 96) M.delete(M.keys().next().value);
return c;
}

/* A beam seen in the air, as one bitmap made once: along x from its source (0) to where it lands (the width), across
   y; it widens from 6% of its full width at the source, is soft across (no edge to see), strongest at the source
   and thinning to nothing where it lands. Laid on with one drawImage under any matrix, so it needs no clip. One is
   kept for each colour asked for (the torch's, the rays of first light). */
_wedgeBmp(rgb) {
const M = this._wedges || (this._wedges = new Map()), id = rgb.join(',');
if (M.has(id)) return M.get(id);
const w = 256, h = 64, c = doc.createElement('canvas');
c.width = w; c.height = h;
const x = c.getContext('2d'), im = x.createImageData(w, h);
for (let i = 0; i < w; i++) {
const u = (i + 0.5) / w, wide = 0.06 + 0.94 * u;
const along = Math.min(1, u / 0.04) * (0.22 + 0.78 * Math.pow(1 - u, 1.3)) * (u > 0.75 ? (1 - u) / 0.25 : 1);
for (let j = 0; j < h; j++) {
const r = Math.abs((j + 0.5) / h * 2 - 1) / wide, a = r < 1 ? along * (1 - r * r) * (1 - r * r) : 0, k = (j * w + i) * 4;
im.data[k] = rgb[0]; im.data[k + 1] = rgb[1]; im.data[k + 2] = rgb[2]; im.data[k + 3] = Math.round(255 * a);
}
}
x.putImageData(im, 0, 0);
M.set(id, c);
return c;
}

/* A round light bitmap cut to a shape given in its own px (the shape a light may lie on), kept for that bitmap and
   shape: made once, with no clip() (a clipped bitmap's edge differs in WebKit by the side a place was reached from),
   the same copy every frame. */
_roundCut(bmp, pts) {
const C = this._roundCuts || (this._roundCuts = new Map()), id = bmp.id + '|' + pts.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
let c = C.get(id);
if (c) return c;
c = doc.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
const x = c.getContext('2d');
x.drawImage(bmp, 0, 0);
x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000';
x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]); x.closePath(); x.fill();
if (C.size >= 8) C.delete(C.keys().next().value);
C.set(id, c);
return c;
}

/* A round light bitmap laid on at (x, y), radius r, strength a (in the drawing's own units and blending). */
_glow(ctx, bmp, x, y, r, a) {
if (!(a > 0)) return;
const ga = ctx.globalAlpha;
ctx.globalAlpha = ga * Math.min(1, a);
ctx.drawImage(bmp, x - r, y - r, 2 * r, 2 * r);
ctx.globalAlpha = ga;
}

/* An `along` light bitmap laid on from (x0, y0) to (x1, y1), `half` wide on each side, strength a, kept to the shape
   `clip`: from a copy of the bitmap already cut to the shape in the beam's own frame (_beamCut), laid on with one
   drawImage. Never the bitmap under a clip(): WebKit cuts a clip's edge differently on the processor and on the
   graphics card, so one place came out a level apart along the beam's edges depending on the way it was reached. */
_beam(ctx, bmp, x0, y0, x1, y1, half, a, clip) {
if (!(a > 0)) return;
const len = Math.hypot(x1 - x0, y1 - y0);
if (!(len > 0)) return;
const ux = (x1 - x0) / len, uy = (y1 - y0) / len;
/* the shape in the copy's pixels (BEAM_W along, BEAM_H across): it does not change as the camera moves */
const pts = clip.map((p) => { const dx = p[0] - x0, dy = p[1] - y0; return [(dx * ux + dy * uy) / len * BEAM_W, ((dy * ux - dx * uy) / half + 1) * BEAM_H / 2]; });
const cut = this._beamCut(bmp, pts), ga = ctx.globalAlpha;
ctx.save();
ctx.translate(x0, y0); ctx.rotate(Math.atan2(uy, ux));
ctx.globalAlpha = ga * Math.min(1, a);
ctx.drawImage(cut, 0, -half, len, 2 * half);
ctx.restore();
}

/* The middle rows of an `along` bitmap stretched over a small canvas and cut to a shape given in its pixels: kept
   under the bitmap and the shape, and made again only for a shape not seen; at most BEAM_KEEP kept, the oldest one's
   canvas used again for a new one. The shape is taken in tenths of a pixel and cut as taken, so a kept copy is the
   very one its key names, however the place was reached. */
_beamCut(bmp, raw) {
const pts = raw.map((p) => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]);
const C = this._beamCuts || (this._beamCuts = new Map()), id = bmp.id + '|' + pts.map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
let c = C.get(id);
if (c) { C.delete(id); C.set(id, c); return c; }
if (C.size >= BEAM_KEEP) { const old = C.keys().next().value; c = C.get(old); C.delete(old); }
else { c = doc.createElement('canvas'); c.width = BEAM_W; c.height = BEAM_H; }
const x = c.getContext('2d');
x.globalCompositeOperation = 'copy'; x.drawImage(bmp, 0, 1, bmp.width, 2, 0, 0, BEAM_W, BEAM_H);
x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; this._poly(x, pts); x.fill();
x.globalCompositeOperation = 'source-over';
C.set(id, c);
return c;
}

_layer(ctx, k) {
const z = this._cam.z * k, d = this._dpr;
ctx.setTransform(z * d, 0, 0, z * d, (this._W / 2 - this._cam.x * z) * d, (this._Hh / 2 - this._cam.y * z) * d);
}

_screen(ctx) { const d = this._dpr; ctx.setTransform(d, 0, 0, d, 0, 0); }

_pt(k, x, y) {
const z = this._cam.z * k;
return [this._W / 2 + (x - this._cam.x) * z, this._Hh / 2 + (y - this._cam.y) * z];
}

/* A point on the ground, v units in front of the foot of the house's wall (behind it below 0), x across, h above
   the ground, as a point of the screen in the camera's pose of this frame. Every cast shadow is worked out on this
   one ground, so all of a frame's shadows come from the same sun. Over the lawn the layer and its row go together
   from the house's (y 0) to the back of the sidewalk (G.k, swT), as the lawn's own fill does; beyond, the street's
   layer. From NEAR_V on, the near plane's own ground: its layer, y (v - NEAR_V) * NEAR_ROW of its units. */
_gp(x, v, h) {
const G = this._G;
let k, y;
if (v >= NEAR_V) { k = NEAR_K; y = (v - NEAR_V) * NEAR_ROW; }
else if (v <= LAWN) { const u = v / LAWN; k = 1 + (G.k - 1) * u; y = G.swT * u; }
else { k = G.k; y = G.swT + (v - LAWN) * ROW; }
return this._pt(k, x, y - (h || 0));
}

_rr(ctx, x, y, w, h, r) {
r = Math.max(0, Math.min(r, w / 2, h / 2));
ctx.beginPath();
ctx.moveTo(x + r, y);
ctx.arcTo(x + w, y, x + w, y + h, r);
ctx.arcTo(x + w, y + h, x, y + h, r);
ctx.arcTo(x, y + h, x, y, r);
ctx.arcTo(x, y, x + w, y, r);
ctx.closePath();
}

/* The part of a polygon inside a convex one (both lists of points; Sutherland and Hodgman's way): a shade or a seam
   cut to a roof's outline with no clip of the canvas. */
_clipConvex(subj, clip) {
let out = subj;
const n = clip.length, sg = Math.sign((clip[1][0] - clip[0][0]) * (clip[2][1] - clip[0][1]) - (clip[1][1] - clip[0][1]) * (clip[2][0] - clip[0][0]));
for (let i = 0; i < n && out.length; i++) {
const a = clip[i], b = clip[(i + 1) % n], inn = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
const at = (p, q) => { const d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]), t = d1 / (d1 - d2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
const src = out; out = [];
for (let j = 0; j < src.length; j++) {
const p = src[j], q = src[(j + 1) % src.length], pi = inn(p), qi = inn(q);
if (pi) out.push(p);
if (pi !== qi) out.push(at(p, q));
}
}
return out;
}

_poly(ctx, pts) {
ctx.beginPath();
ctx.moveTo(pts[0][0], pts[0][1]);
for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
ctx.closePath();
}

_pose(k, px, py, ax, ay, vw) {
const W = this._W, H = this._Hh, z = W / vw;
return { x: px - (ax * W - W / 2) / (z * k), y: py - (ay * H - H / 2) / (z * k), z: z };
}

/* The wide layout's camera: the point (px, py) of plane k lands at (fx, fy) of the free rectangle F ([left, top,
   right, bottom]; fx and fy are fractions of its width and height), at a zoom of z px a unit. */
_fit(k, px, py, fx, fy, z, F) {
const W = this._W, H = this._Hh, sx = F[0] + fx * (F[2] - F[0]), sy = F[1] + fy * (F[3] - F[1]);
return { x: px - (sx - W / 2) / (z * k), y: py - (sy - H / 2) / (z * k), z: z };
}

/* The wide layout's shots, each composed into the free part of the window (_frH beside the first screen's words, _frC
   beside a scene's card), in place of the phone's poses at the same keys and film times. The wide shots show at least
   620 units top to bottom and the whole house; on the first screen the garage's gable starts a gap (--g) to the right
   of the headline's longest line (so the headline never runs onto the roof; the lines under it may stand over the
   garage's wall) and the zoom is the one that brings the truck's tailgate to 8 px inside the window's right edge
   (worked out across the truck's own plane, k); the close-ups 480
   units top to bottom on a usual window, never under 1.6 px a unit (on a short window the question and its answer
   still fit between the eave and the truck's roof) and never over 2.6 (on a big monitor more street shows, the
   drawing is not blown up further); at dusk the whole house again, from the gable at the free part's left edge to
   the tailgate 8 px inside its right edge. The twins are closer (wider at dusk) by the phone's own ratios. */
_wideShots(W, H, G) {
const Fh = this._frH, Fc = this._frC, aH = Fh[2] - Fh[0], aC = Fc[2] - Fc[0], k = G.k, mn = Math.min, mx = Math.max;
const wr = this._heroR, T = G.xF + 340, zA = mn(H / 620, (W - 8 - wr + (1 - k) * (wr - W / 2)) / (k * (T + 408)), 2.4);
const zB = mn(mx(H / 480, 1.6), aC / 330, 2.6), zC = mn(mx(H / 460, 1.6), aC / 330, 2.6), zE = mn(H / 640, (Fc[2] - 8 - Fc[0] + (1 - k) * (Fc[0] - W / 2)) / (k * (T + 408)), 2.3);
const dash = [G.xF + 106, G.yG - 69], tab = [G.xF + 323, G.yG - 66];
return {
A: this._fit(1, -408, 0, (wr - Fh[0]) / aH, 0.735, zA, Fh),
B: this._fit(k, dash[0], dash[1], 0.36, 0.73, zB, Fc), B2: this._fit(k, dash[0], dash[1], 0.36, 0.73, zB * 292 / 274, Fc),
C: this._fit(k, tab[0], tab[1], 0.62, 0.75, zC, Fc), C2: this._fit(k, tab[0], tab[1], 0.62, 0.75, zC * 262 / 248, Fc),
E: this._fit(1, -408, 0, 0, 0.76, zE, Fc), E2: this._fit(1, -408, 0, 0, 0.76, zE * 585 / 640, Fc)
};
}

_mixPose(a, b, u) {
return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z * Math.pow(b.z / a.z, u) };
}

/* A pose as its subject sees it: where the subject S (a point of layer k) is on the screen, and the zoom's log; and
   a camera's speed (per px of page: x, y and the zoom's log `l`) in those terms, and back. */
_toSub(P, S, k) { return [this._W / 2 + (S[0] - P.x) * P.z * k, this._Hh / 2 + (S[1] - P.y) * P.z * k, Math.log(P.z)]; }
_dSub(P, V, S, k) { const zk = P.z * k; return [-V.x * zk + (S[0] - P.x) * zk * V.l, -V.y * zk + (S[1] - P.y) * zk * V.l, V.l]; }
_dPose(P, d, S, k) { const zk = P.z * k; return { x: -d[0] / zk + (S[0] - P.x) * d[2], y: -d[1] / zk + (S[1] - P.y) * d[2], l: d[2] }; }

/* The camera between two keys of its path ({ s: px of page, P: pose, V: speed }), at s: the subject's place on the
   screen and the zoom's log each run on the one curve (_glide), from one key at its speed to the next at its speed.
   The subject travels in a straight line on the screen (when the keys' speeds lie along it, or are 0), and two moves
   with different subjects meet at one speed, since each key's speed is the camera's own, turned into each subject's
   terms there. */
_mixFocus(a, b, s, S, k) {
const fa = this._toSub(a.P, S, k), fb = this._toSub(b.P, S, k), da = this._dSub(a.P, a.V, S, k), db = this._dSub(b.P, b.V, S, k);
const g = (i) => this._glide([[a.s, fa[i], da[i]], [b.s, fb[i], db[i]]], s);
const z = Math.exp(g(2)), zk = z * k;
return { x: S[0] - (g(0) - this._W / 2) / zk, y: S[1] - (g(1) - this._Hh / 2) / zk, z: z };
}

/* The street's camera path, keyed in px of the page (scroll positions), worked out each frame from the poses: from
   the first pixel of scroll (already moving) it pushes in from the first screen (A) to the cab (B) by CAM.cab px into Mia's scene,
   passing the call's first mark (CAM.ring) with the framing the old push had there; it creeps on toward B2 through the whole call, the cab sliding sideways on the screen; from CAM.go px into the office's
   scene it moves to the tailgate (C) by CAM.office; it creeps on toward C2 through the whole office, sliding the other
   way, to where the way into the attic takes over (0.6 of the way to C2, at the Spex scene's top), and, for the cut
   only, on to C2 390 px later. The creeps run straight (in their subject's terms), and each move meets a creep at the
   creep's own speed, so the zoom's speed runs on through every join. */
_camKeys(W, H, A, B, B2, C, C2) {
const G = this._G, sc = this._scn || [], top = (n) => { const q = sc.find((x) => x.n === n); return q ? q.top - this._V : 0; };
const cab = [G.xF + 118, G.yG - 75], tail = [G.xF + 318, G.yG - 52], k = G.k, Z = { x: 0, y: 0, l: 0 };
const slide = (P, f) => ({ x: P.x - f * W / (P.z * k), y: P.y, z: P.z });
const s1 = top(1) + CAM.cab, s2 = top(2) + CAM.go, s3 = top(2) + CAM.office, s4 = Math.max(s3 + 300, top(3));
const P2 = slide(B2, CAM.side[0]), P4 = slide(this._mixPose(C, C2, 0.6), 0.6 * CAM.side[1]), P5 = slide(C2, CAM.side[1]);
/* a creep's speed: straight from one pose to the other in its subject's terms */
const creep = (Pa, Pb, S, L) => { const a = this._toSub(Pa, S, k), b = this._toSub(Pb, S, k); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L]; };
const s0 = Math.min(0, s1 - 300), c1 = creep(B, P2, cab, s2 - s1), c2 = creep(C, P4, tail, s4 - s3);
/* the push passes the first mark with the framing and the speed the old eased push had there */
const sr = top(1) + CAM.ring, r = (CAM.ring - 78) / (CAM.cab - 78), du = 6 * r * (1 - r) / (CAM.cab - 78), Pr = this._mixPose(A, B, r * r * (3 - 2 * r));
const Vr = { x: (B.x - A.x) * du, y: (B.y - A.y) * du, l: Math.log(B.z / A.z) * du };
/* (the push leaves the first screen already moving, at 40% of its mean speed: the first pixel of scroll moves it) */
const c0 = creep(A, Pr, cab, sr - s0).map((v) => 0.4 * v);
this._ckAt = { cab: s1, go: s2, office: s3, spex: s4 };
this._ck = [
{ s: s0, P: A, V: this._dPose(A, c0, cab, k), S: cab },
{ s: sr, P: Pr, V: Vr, S: cab },
{ s: s1, P: B, V: this._dPose(B, c1, cab, k), S: cab },
{ s: s2, P: P2, V: this._dPose(P2, c1, cab, k), S: tail },
{ s: s3, P: C, V: this._dPose(C, c2, tail, k), S: tail },
{ s: s4, P: P4, V: this._dPose(P4, c2, tail, k), S: tail },
{ s: s4 + 390, P: P5, V: Z, S: tail }
];
}

/* The path's pose at s (px of page), with nothing laid on it. For the tools too, with the keys' places (_camJoins). */
_camPath(s) {
const K = this._ck, k = this._G.k;
if (!K) return null;
if (s <= K[0].s) return K[0].P;
for (let i = 0; i < K.length - 1; i++) if (s <= K[i + 1].s) return this._mixFocus(K[i], K[i + 1], s, K[i].S, k);
return K[K.length - 1].P;
}
_camJoins() { return (this._ck || []).map((q) => q.s); }

/* The street's camera for the frame: the path at the camera's place on the page (the scroll), with its weight laid
   on: a settle as it arrives at the cab and at the tailgate going down the page at a pace below the fly-past (it
   carries on by CAM.settle and comes back, on the clock), a push on each beat of the call (Mia picks up, the job is
   booked: CAM.beat each), and a small lean with the scroll's speed. All of it about a point halfway between the man on
   the roof and the phone on the dash, so neither leaves its place by much; all of it at rest is the same however the
   place was reached (the beats follow the call's state, the rest goes back to nothing). With motion off nothing of
   it plays (this is not called then). */
_streetCam(W, H, T) {
const st = this._lastFs || 0, G = this._G, dt = this._dt, now = (this._now || 0) / 1000;
const S = this._camS || (this._camS = { lead: st, locked: true, crawl: 0, settle: null });
const was = S.lead, w0 = (this._deskUpWas ? this._ckAt.spex : this._ckAt.go) - CAM.wait, up = !!this._callUpWas || !!this._deskUpWas;
/* it waits for the call: while a card of it is up (seen in the frame before), from CAM.wait px before the move to
   the tailgate each px of thumb takes it less far toward the move's start, which it never reaches, and while the
   thumb is past it creeps on, on the clock; once the cards are gone it catches up (_follow). Scrolling back up it is
   simply where the thumb is: it never passes the thumb. It waits the same way at the tailgate for the office's
   cards, short of the way into the attic. */
if (st < S.lead) { S.lead = st; S.locked = true; }
let to = st;
if (up && st > w0) {
S.crawl = Math.min(4 * CAM.wait, S.crawl + dt * CAM.crawl);
to = Math.min(st, w0 + CAM.wait * (1 - Math.exp(-(st - w0 + S.crawl) / CAM.wait)));
} else S.crawl = 0;
this._follow(S, st, to, CAM);
/* (the way into the attic, and the cut into it, go by where the camera is, not the thumb: while it waits for the
   office, the attic waits too) */
if (S.lead < st) this._e3 -= st - S.lead;
S.thumb = st; S.up = up; S.away = S.lead > this._ckAt.go;
const P = this._camPath(S.lead);
/* the settle, on the clock from the frame the camera arrives */
const v = dt > 0 ? (S.lead - was) / dt : 0;
if (this._snap) S.settle = null;
else for (const a of [this._ckAt.cab, this._ckAt.office]) if (was < a && S.lead >= a && v > 60 && v < RUSH * (this._vh || 800)) S.settle = now;
let F = 1;
if (S.settle != null) {
const a = (now - S.settle) / CAM.settleS;
if (a < 0 || a >= 1) S.settle = null;
else { const q = Math.sin(Math.PI * a); F *= 1 + CAM.settle * q * q; this._moving = true; }
}
/* the beats: while the call is up, once Mia has picked up, and again once the job is booked */
const cc = this._callCue(T), away = !cc || (cc.x[3] != null && cc.x[3] >= 0);
const beats = away ? 0 : (cc.answered ? 1 : 0) + (cc.x[2] != null && cc.x[2] >= cc.P[2].fx.booked ? 1 : 0);
const bt = this._to('cam.beat', CAM.beat * beats, 6, 1);
S.beat = bt; F *= 1 + bt;
/* the lean, with the scroll's speed (evened out), on a soft spring so a drag's start or end never jolts it; it
   rides on the frames that are drawn anyway (the scroll's, and what lives), so it never keeps the film drawing by
   itself, and a moment at rest is at rest */
const lp = S.lp || (S.lp = { x: 0, v: 0 }), lt0 = Math.max(-1, Math.min(1, (this._speed || 0) / CAM.leanV)), mv = this._moving;
if (this._snap) { lp.x = lt0; lp.v = 0; } else { this._step(lp, lt0, 6, 1, dt); this._moving = mv; }
const ln = lp.x;
F *= 1 + CAM.lean * ln;
S.F = F;
/* about the point halfway between his head and the phone on the dash */
const k = G.k, ph = [W / 2 + (G.xF + 106 - P.x) * P.z * k, H / 2 + (G.yG - 69 - P.y) * P.z * k], hd = [W / 2 + (62 - P.x) * P.z, H / 2 + (-199 - P.y) * P.z];
const m = [(ph[0] + hd[0]) / 2, (ph[1] + hd[1]) / 2], z = P.z * F;
return { x: P.x + (m[0] - W / 2) * (1 / P.z - 1 / z), y: P.y + (m[1] - H / 2) * (1 / P.z - 1 / z) + CAM.leanPx * ln / z, z: z };
}

/* The curve of the camera's big moves, driven by the scroll (so a place on the page always has the same picture,
   whichever way it was reached). `keys` are [x, value, slope] in order of x: between two keys the value goes from
   one to the next on a fifth-degree curve that leaves the first at its slope and arrives at the second at its slope,
   with no acceleration at either key. A key with slope 0 is a start or a stop with no jolt; two moves join without a
   stop where they share a key with a slope that is not 0, and the speed and the acceleration run on through it.
   Before the first key and after the last the value is held. */
_glide(keys, x) {
if (x <= keys[0][0]) return keys[0][1];
for (let i = 0; i < keys.length - 1; i++) {
const a = keys[i], b = keys[i + 1];
if (x > b[0]) continue;
const L = b[0] - a[0], t = (x - a[0]) / L, t3 = t * t * t, t4 = t3 * t, t5 = t4 * t;
return a[1] + (b[1] - a[1]) * (10 * t3 - 15 * t4 + 6 * t5) + a[2] * L * (t - 6 * t3 + 8 * t4 - 3 * t5) + b[2] * L * (-4 * t3 + 7 * t4 - 3 * t5);
}
return keys[keys.length - 1][1];
}

/* Where the attic is drawn on a W by H screen: its scale s and its origin (see _shotD). On a very short screen it is
   drawn smaller, down to 0.6, so the panel, the phone and his head still fit under the words. On a wide screen it
   stands in the part the words leave free, as large as that part's width and the window's height under the header
   allow, up to ATTIC_WIDE_MAX times a phone's (beyond that his drawing would show its lines), and the room itself
   reaches both edges of the window (see _atticRoom). */
_atticFrame(W, H) {
if (this._isWide && this._frC) {
const F = this._frC, sw = Math.min((F[2] - F[0]) / 390, (H - 88) / 440, ATTIC_WIDE_MAX);
return { s: sw, ox: (F[0] + F[2]) / 2 - 195 * sw, oy: Math.max(88, H - 492 * sw) };
}
const top = this._tops[3];
const s = Math.max(Math.min(0.76, Math.max(0.6, (H - top - 6) / 336)), Math.min(W / 390, (H - top) / 440));
return { s: s, ox: W / 2 - 195 * s, oy: Math.max(top, H - 492 * s) };
}

/* The way into the attic (WAY_IN 'vent'), while the scroll is in it: the camera, driven by the scroll alone. It is
   worked out as two things on the curve (_glide): the size (log2 of how many of the house's units the screen is
   across) and where the vent's aim (VENT.aim) is on the screen; the camera follows from them, so the aim travels
   on its own path and then stays exactly on its target while everything else grows. The target is the place the
   attic's far vent takes at its first rest, so the dive ends looking down the attic at it.
   The move leaves the street's path (_camPath) where the Spex scene's stretch begins, at the speed the path was
   creeping with, so there is no stop between them.
   Returns null outside the move, with motion off, and when the address asks for the cut. */
_wayIn(W, H) {
const e = this._e3, E1 = this._E1;
if (WAY_IN !== 'vent' || this._still() || !(e >= 0) || e >= E1) return null;
const A = VENT.aim, r = WAY.rate, G = (k) => this._glide(k, e);
/* the street's path at the start of the stretch, and one px later: its creep, per px of scroll */
const s4 = this._ckAt.spex, p0 = this._camPath(s4), p1 = this._camPath(s4 + 1);
const on = (p) => [W / 2 + (A[0] - p.x) * p.z, H / 2 + (A[1] - p.y) * p.z], f0 = on(p0), f1 = on(p1);
const d0 = Math.log2(W / p0.z), d1 = Math.log2(W / p1.z);
const af = this._atticFrame(W, H), tg = [af.ox + ATTIC_VP[0] * af.s, af.oy + (ATTIC_VP[1] - 22) * af.s];
const K1 = E1 - WAY.top, K2 = E1 - WAY.dive, K3 = E1 - WAY.part;
/* the size: up and back to WAY.wide, then in; each ease covers half its length at the dive's rate, so it never
   goes faster than that rate */
const D1 = Math.log2(WAY.wide), D2 = D1 - 0.5 * (K2 - K1) * r, D3 = D2 - (K3 - K2) * r, D4 = D3 - 0.5 * (E1 - K3) * r;
const D = G([[0, d0, d1 - d0], [K1, D1, 0], [K2, D2, -r], [K3, D3, -r], [E1, D4, 0]]);
/* the aim: from where the office's pose had it to its target, there by the dive's start and held */
const fx = G([[0, f0[0], f1[0] - f0[0]], [K2, tg[0], 0]]), fy = G([[0, f0[1], f1[1] - f0[1]], [K2, tg[1], 0]]);
const z = W / Math.pow(2, D);
return {
e: e, target: tg, cam: { x: A[0] - (fx - W / 2) / z, y: A[1] - (fy - H / 2) / z, z: z },
/* the hand-held drift of the street's camera goes as the crane takes over */
hand: 1 - G([[0, 0, 0], [WAY.away, 1, 0]]),
/* the two boards part over the last stretch, while the attic's own dolly comes to rest from 0.09 */
part: G([[K3, 0, 0], [E1, 1, 0]]), dl: 0.09 * (1 - G([[K2, 0, 0], [E1, 1, 0]]))
};
}

/* The way out of the attic (WAY_IN 'vent'), by the same vent, while the scroll is in it (OUT, px of the evening
   scene's stretch). Once he has left (LEAVE) the camera backs away down the dark attic: the scene's slow drift and
   the scroll's creep and lean run out, and it dollies back (`dl`), while the evening comes in through the far
   louvre (`eve` in _shotD). At `close` the boards close behind it to a slit on the clock, then it pulls back out
   of the vent, the way in run backwards on the same curve (_glide), to the evening's pose, which it meets at `to`
   at that pose's own creep, so there is no stop.
   The camera's place is the thumb's (`lead`), except where it must wait: while he has not left (no further than
   `from`) and while the boards move (it stays at `close`, both ways); then it catches up with the thumb, and never
   passes it. While things land finished, or the page flies past, it is simply where the thumb is.
   Returns null outside the move, with motion off and with the cut; { attic } while it backs down the attic; the
   camera for the street's drawing (as _wayIn) from `close` on. */
_wayOut(W, H, E, E2, ramp) {
if (WAY_IN !== 'vent' || this._still() || !(this._e4 > -1e8)) { this._outS = null; return null; }
const e = this._e4, O = OUT, dt = this._dt;
const S = this._outS || (this._outS = { lead: e, part: e >= O.close ? 0 : 1, locked: true });
const rush = Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) >= RUSH * (this._vh || 800);
let to = e;
if (this._snap || rush) { S.part = e >= O.close ? 0 : 1; S.go = e >= O.close; }
else {
/* the boards: shut once the camera is at them and the thumb is past them; open otherwise (S.go: they are closing or
   shut, the camera is on its way out, and the evening's page card may come in, see _evening) */
const want = S.lead >= O.close && e >= O.close ? 0 : 1;
S.go = want === 0;
if (S.part !== want) { S.part = want > S.part ? Math.min(1, S.part + dt / O.shut) : Math.max(0, S.part - dt / O.shut); this._moving = true; }
let lo = -Infinity, hi = Infinity;
if (!this._leftNow) hi = O.from;
if (S.part > 0) hi = Math.min(hi, O.close);
if (S.part < 1) lo = O.close;
to = Math.max(lo, Math.min(hi, e));
}
const L = this._follow(S, e, to, O);
if (L <= O.from || L > O.to) return null;
const ez = (x) => x * x * (3 - 2 * x);
if (L < O.close) { const k = ez(ramp(O.from, O.close, L)); return { out: true, attic: true, k: k, dl: 0.03 * k }; }
const A = VENT.aim, r = WAY.rate, G = (k) => this._glide(k, L);
/* the evening's pose where the move ends, and one px later: its creep, per px of scroll */
const Tat = (x) => 4 + Math.min(1, Math.max(0, x / this._h4));
const p0 = this._mixPose(E, E2, ramp(4.0, 5.0, Tat(O.to))), p1 = this._mixPose(E, E2, ramp(4.0, 5.0, Tat(O.to + 1)));
const on = (p) => [W / 2 + (A[0] - p.x) * p.z, H / 2 + (A[1] - p.y) * p.z], f0 = on(p0), f1 = on(p1);
const d0 = Math.log2(W / p0.z), d1 = Math.log2(W / p1.z);
const fa = this._atticFrame(W, H), tg = [fa.ox + fa.s * ATTIC_VP[0], fa.oy + fa.s * (ATTIC_VP[1] - 22)];
/* the size the way in ends at, close up on the boards (see _wayIn), then out at a steady rate eased in and out */
const D4 = Math.log2(WAY.wide) - 0.5 * (WAY.top - WAY.dive) * r - (WAY.dive - WAY.part) * r - 0.5 * WAY.part * r;
const C = O.close, len = O.to - C, rr = (d0 - D4) / (len - 60);
const D = G([[C, D4, 0], [C + 60, D4 + 30 * rr, rr], [O.to - 60, d0 - 30 * rr - 60 * (d1 - d0), rr], [O.to, d0, d1 - d0]]);
/* the aim: held on the gap while the attic can still be seen in it, then over to where the evening's pose has it */
const fx = G([[C + O.hold, tg[0], 0], [O.to, f0[0], f1[0] - f0[0]]]), fy = G([[C + O.hold, tg[1], 0], [O.to, f0[1], f1[1] - f0[1]]]);
const z = W / Math.pow(2, D), b = S.part;
return {
out: true, e: L, target: tg, cam: { x: A[0] - (fx - W / 2) / z, y: A[1] - (fy - H / 2) / z, z: z },
/* the street's hand-held drift comes back as the move lands */
hand: G([[O.to - 120, 0, 0], [O.to, 1, 0]]),
part: b * b * (3 - 2 * b), dl: 0.03 + 0.06 * G([[C, 0, 0], [C + O.hold, 1, 0]]), k: 1
};
}

/* A camera's place on the page (S.lead) that follows the thumb (e) but may have to wait: `to` is where it may be
   this frame (e itself when nothing holds it). Where it must wait it goes to `to`; once free it catches up with the
   thumb (C.catch s, at least C.min px a second), and is the thumb's again (locked) once there. While things land
   finished, or the page flies past, it is simply where the thumb is. The way out of the attic and the street's camera
   share it. */
_follow(S, e, to, C) {
const dt = this._dt, rush = Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) >= RUSH * (this._vh || 800);
if (this._snap || rush) { S.lead = e; S.locked = true; return e; }
if (to !== e) S.locked = false;
if (S.locked) S.lead = e;
else {
const gap = to - S.lead, step = Math.max(Math.abs(gap) * (1 - Math.exp(-dt / C.catch)), C.min * dt);
S.lead = Math.abs(gap) <= step ? to : S.lead + Math.sign(gap) * step;
if (S.lead === e) S.locked = true; else this._moving = true;
}
return S.lead;
}

_draw(ctx, W, H, dpr, T, t) {
this._W = W; this._Hh = H; this._dpr = dpr;
/* one more frame drawn; whatever is still on its way sets this._moving again while it is drawn, and whatever moves
   by itself in the picture says so in this._life (see LIFE) */
this._fc = (this._fc || 0) + 1; this._moving = false; this._life = 0; this._flashNow = 0; this._deskWait = false; this._nearHeld = false;
/* (where the man is drawn this frame, on the screen, for the page's self-checks: see _roofGuy and the attic; and where
   he stood in the frame before, which keeps him inside a wide window on the way down, see _downKeep) */
this._manWas = this._manNow && this._manNow.up;
this._manNow = {};
/* (whether a card of Mia's call was up in the frame before: the street's camera waits for it, see _streetCam) */
this._callUpWas = !!this._callUp; this._callUp = false;
this._deskUpWas = !!this._deskUp; this._deskUp = false; this._spexWait = false;
this._cards.begin(ctx); this._talkStrings = [];
const Hc = this._Hc || H, still = this._still();
const cl = (x) => Math.min(1, Math.max(0, x));
const ramp = (a, b, x) => cl((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
this._ramp = ramp; this._ease = ease;

/* The hour at each film time: the day's light keys, then the evening's (see _initFilm) at the film times that show
   them: the sun touches the far trees at 4.70 (sunset), it is gone by 4.86 (the blue hour), and the report's pages
   are up at 5 (night). Up to 4.46, as the camera leaves the attic, the same hours as ever, to the last bit: the
   stretch up to 4.46 is worked out on the day's own line, which ran on to 0.86 at 4.62 (a row's third entry names
   the end of the line its stretch lies on, when that is not the row itself), so no colour of the day can turn on a
   rounding. */
const tab = [[1, 0], [1.6, 0.08], [2.55, 0.33], [3.5, 0.62], [4.3, 0.78], [4.46, 0.82, [4.62, 0.86]], [4.70, 0.90], [4.86, 0.95], [5, 1]];
const dOf = (T) => { for (let i = 0; i < tab.length - 1; i++) if (T <= tab[i + 1][0]) { const e = tab[i + 1][2] || tab[i + 1]; return tab[i][1] + (e[1] - tab[i][1]) * ramp(tab[i][0], e[0], T); } return 1; };
/* (the hour as a place among the light keys, for the planes' bitmaps, one per key, see _planeLay); past the film's
   end, while the page's white sheet rises over it, the night goes on deepening (_underSheet) */
this._q5 = T >= 5 ? this._underSheet() : 0;
this._dNow = dOf(T) + 0.12 * this._q5;
this._L = this._lightAt(this._dNow);
/* (film time runs straight through every outdoor scene, so the sun simply goes with it) */
this._sun = this._sunGeo(T, this._L);
this._shadowsNow = [];
this._ovalNow = null;
this._nearNow = null; this._nearSeen = null; this._skyNow = null;
this._rideNow = null; this._rideFc = -1; this._tabNow = null; this._tabFc = -1;
/* (the house's lights, for this frame's drawing, see _lights) */
this._lights(T);

const G = this._G, tops = this._tops;
/* first screen: the trees sit below the words where there is room, and the truck stays clear of the scroll hint;
   office scene: the tablet stays below its cards on shorter screens. Where there is room (a wide window,
   a tall tablet) a request and its reply sit one above the other; on a phone, where the page's own card
   covers the top of the film, the reply takes the request's place. */
const zA = W / 620;
const ayTruck = (0.5 * (1 + G.k) * H - 64 - G.k * G.yG * zA) / (G.k * H);
const ayOf = (hb) => Math.min(ayTruck, Math.max(0.8, (hb + 12 + 0.84 * 290 * zA) / (0.84 * H) - 0.0952));
/* When the first screen's words end lower than before (a stylesheet or a font that arrives late), the street does
   not jump to its new place: the difference, in px, is put on a spring that runs out. A change between the narrow
   and the wide layout is a new picture, not a move, so it does not glide. */
this._to('hero.glide', 0, 9, 1);
if (this._heroBd != null && this._heroBw === this._isWide && this._heroBd !== this._heroB0 && !this._snap) { this._springs['hero.glide'].x += (ayOf(this._heroBd) - ayOf(this._heroB0)) * H; this._moving = true; }
this._heroBd = this._heroB0; this._heroBw = this._isWide;
const ayA = ayOf(this._heroB0) + this._springs['hero.glide'].x / H;
const roomC = H - tops[2] - 98;
const roomy = roomC >= DESK_ROOMY;
const sC = roomy ? Math.min(1.3, W / 390, roomC / DESK_ROOMY) : Math.max(0.82, Math.min(1.12, W / 390, roomC / DESK_TIGHT));
const ayC = Math.min(0.95, Math.max(0.77, (tops[2] + 14 + (roomy ? DESK_ROOMY : DESK_TIGHT) * sC + 27 * G.k * W / 262) / H));
this._sC = sC; this._deskRoomy = roomy;
/* Mia's scene: the cards of the phone call hang between the eave, where he kneels on the roof, and the roof
   of the truck. That gap belongs to the drawing, so the cards are sized to it. Where the page's own card
   comes lower than the eave (a phone with its browser bars showing), the truck sits lower on the screen to
   keep the gap; where even that leaves no room for a question with its answer (a small phone), one card
   shows at a time.
   The numbers, measured from the point on the cab the camera aims at: the truck's roof is 18 of its units
   above it and the eave 104 of the house's units; `keep` is how much of the truck below it must stay on the
   screen (45 shows the tops of the wheels, 30 the door handles). */
const zB = W / 292, zkB = zB * G.k, sB0 = Math.max(0.82, Math.min(1.12, W / 390));
const gapB = (ay) => ay * H - 18 * zkB + 6 - Math.max(tops[1] + 14, H / 2 - 104 * zB + (ay - 0.5) * H / G.k + 8);
const downB = (tall, keep) => Math.max(0.76, Math.min((H - keep * zkB) / H, (tops[1] + 8 + tall + 18 * zkB) / H));
let ayB = downB(CALL_ROOMY * sB0, 45), sB = Math.min(sB0, gapB(ayB) / CALL_ROOMY);
const roomyB = sB >= 0.78;
if (!roomyB) { ayB = downB(CALL_TIGHT * sB0, 30); sB = sB0; }
this._sB = sB; this._callRoomy = roomyB;
let A = this._pose(1, -40, 0, 0.5, ayA, 620);
let B = this._pose(G.k, G.xF + 118, G.yG - 75, 0.56, ayB, 292);
let B2 = this._pose(G.k, G.xF + 118, G.yG - 75, 0.56, ayB, 274);
const axC = 0.52 + (W < 600 ? DESK_MAN_IN / W : 0);
let C = this._pose(G.k, G.xF + 318, G.yG - 52, axC, ayC, 262);
let C2 = this._pose(G.k, G.xF + 318, G.yG - 52, axC, ayC, 248);
/* (on a short window the camera looks up to the sunset: the evening's pose stands its ground line lower, to 0.9 of
   the height by the window's height, so the sky over the trees has room for the setting sun under the page's card.
   It looks up as the sun comes down to the trees (4.25 to 4.55) and back down once the sun has gone (4.80 to 4.95):
   looking up takes the street's nearest thing, the mailbox, out of the bottom of the picture, and at night the
   lights along the street are the picture, so it is framed again as on every screen) */
const ayE = 0.82 + 0.08 * ease(ramp(780, 700, H)) * ease(ramp(4.25, 4.55, T)) * (1 - ease(ramp(4.8, 4.95, T)));
this._ayE = ayE;
let E = this._pose(1, -40, 0, 0.5, ayE, 585);
let E2 = this._pose(1, -40, 0, 0.5, ayE, 640);
/* (the wide layout composes the same shots into the free part of the window; its creeps slide across that part) */
const wideShots = this._isWide && this._frH && this._frC ? this._wideShots(W, H, G) : null;
if (wideShots) ({ A, B, B2, C, C2, E, E2 } = wideShots);
/* (wide: the call's and the office's cards at the size of the words beside them, no larger than the room their shot
   leaves: Mia's between the eave and the truck's roof (18 units over the point on the cab the camera aims at), a
   question over its answer; the office's between the header and the tablet's top. Measured on the shots' rests) */
if (wideShots) {
const cw = this._cardWide(), hh = this._Hh, ys = (P, k, y) => hh / 2 + (y - P.y) * P.z * k;
const roomB = ys(B, G.k, G.yG - 93) + 6 - Math.max(CARD_TOP_WIDE, ys(B, 1, -139) + 8);
this._sB = Math.max(0.82, Math.min(cw, roomB / CALL_ROOMY)); this._callRoomy = true;
this._sC = Math.max(0.82, Math.min(cw, (ys(C, G.k, G.yG - 79) - CARD_TOP_WIDE) / DESK_WIDE_ROOM)); this._deskRoomy = true;
}
this._camKeys(wideShots ? this._frC[2] - this._frC[0] : W, H, A, B, B2, C, C2);
/* (the evening's last pose, without the camera's breath: where the small report scene is measured from, see _rep3dAt) */
this._camEnd = E2;
/* (the first screen's pose, which the clouds' drift is measured from, and where the near plane's things stand) */
this._poseA = A;
this._nearAt = this._nearPlace(W, H, A);
let cam;
/* the street: the camera's path at its place on the page (see _camKeys and _streetCam); with motion off the stills
   keep their poses */
if (T >= 3.6 && (still || !this._deskUpWas)) cam = this._mixPose(E, E2, ramp(4.0, 5.0, T));
else if (!still) cam = this._streetCam(W, H, T);
else if (T < 1.06) cam = A;
else if (T < 1.55) cam = this._mixPose(A, B, ease(ramp(1.06, 1.55, T)));
else if (T < 2.06) cam = this._mixPose(B, B2, ramp(1.55, 2.06, T));
else if (T < 2.55) cam = this._mixPose(B2, C, ease(ramp(2.06, 2.55, T)));
else cam = this._mixPose(C, C2, ramp(2.55, 3.3, T));
/* the way in, while the scroll is in it (see _wayIn) */
const way = this._wayIn(W, H), out = way ? null : this._wayOut(W, H, E, E2, ramp);
/* (the camera's move in or out, while it is out of the attic) */
const mv = way || (out && !out.attic ? out : null), hand = mv ? mv.hand : 1;
if (mv) cam = mv.cam;
/* the camera breathes: about 3 px at the house's plane, slow, on the film's life time (so it comes to rest with the
   rest of what lives, and stands with motion off and under a held clock) */
const lt = still ? 0 : this._lifeT || 0;
/* (the camera before its breath, and how much of the breath plays: what judges the mailbox's fade, see _nearSee) */
this._camBare = cam;
this._hand = hand;
cam = this._breathe(cam, lt, hand);
/* (wide: the mouse's place, see PTR, as much of it as the breath plays) */
const pof = this._ptrOff;
if (pof && (pof[0] || pof[1])) cam = { x: cam.x + hand * pof[0] / cam.z, y: cam.y + hand * pof[1] / cam.z, z: cam.z };
/* (wide: while the way down plays with the scroll at rest, the camera keeps him wholly inside the window, see DOWN_KEEP) */
const kp = this._downKeep(W, H);
if (kp[0] || kp[1]) cam = { x: cam.x + kp[0] / cam.z, y: cam.y + kp[1] / cam.z, z: cam.z };
/* the opening's settle (OPEN), laid on wherever the scroll has put the camera, so a thumb that scrolls while it plays
   moves the picture by both at once and nothing jumps; nothing of it is left once it is over */
this._settleE = 0;
/* (the camera as it would stand without the settle: what judges the mailbox's fade, see _nearSee) */
let rest = null;
if (this._O < OPEN.settle && !mv) {
const u = this._O / OPEN.settle, e = 1 - u * u * (3 - 2 * u);
rest = cam;
cam = { x: cam.x - OPEN.left * e, y: cam.y, z: cam.z / (1 + OPEN.wide * e) };
this._settleE = e;
}
this._camRest = rest;
this._cam = cam;
this._way = way;
this._outNow = out;
/* the sun from the evening on: on the far trees' layer (see SUN_SET), its height over their tops measured at the
   evening's pose, so the camera moves it as it moves the trees. Its disc (this._sunDisc, drawn in _sky) flattens a
   little as it nears the trees, to 0.8 of its height, in the hour's colour; from SUN_SET[2] it is behind the trees and
   not drawn, and where it went down stays where its glow is. */
this._sunAt = null; this._sunDisc = null; this._sunLine = null; this._ember = 0;
/* (the width the sun's size and glow are measured by: the screen's on a phone, the scene's on wide, see SKY_WIDE) */
const FC = this._isWide && this._frC, FH = this._isWide && this._frH;
this._sunW = FC && this._poseA ? SKY_WIDE * this._poseA.z : W;
if (T >= 4) {
const pS = this._mixPose(E, E2, 0.6), zS = pS.z * FAR_K, r = this._sunW * 0.043, S0 = SUN_SET[0], S1 = SUN_SET[1], S2 = SUN_SET[2];
const u = ramp(S0, S2, T), ry = r * (1 - 0.2 * ease(ramp(S0, S1, T))), wx = pS.x + ((FC ? FC[0] + SUN_X * (FC[2] - FC[0]) : SUN_X * W) - W / 2) / zS;
/* (its height is counted from the crown's top straight under its centre; at the end it is behind the lowest of the
   tops across its width, so none of it shows through a gap between two crowns, 3 px to spare for their sway) */
const top = this._treeTop(wx);
let low = top;
for (let k = -4; k <= 4; k++) low = Math.max(low, this._treeTop(wx + (k * r) / (4 * zS)));
/* (its centre's height over that top: SUN_ABOVE + r at S0, 0 at S1, under the lowest top by 0.8 r + 3 at S2, on one
   smooth curve) */
const a = SUN_ABOVE + r, m = 0.8 * r + 3 + (low - top) * zS, u1 = (S1 - S0) / (S2 - S0), c = (a * (1 - u1) - m * u1) / (u1 * (1 - u1)), b = -m - a - c;
const wy = top - (a + b * u + c * u * u) / zS, z = cam.z * FAR_K;
this._sunAt = [W / 2 + (wx - cam.x) * z, H / 2 + (wy - cam.y) * z];
this._sunLine = H / 2 + (top - cam.y) * z;
this._ember = ease(ramp(S0, S1 - 0.04, T)) * (1 - ease(ramp(S2, S2 + 0.12, T)));
if (T < S2) this._sunDisc = { x: this._sunAt[0], y: this._sunAt[1], r: r, ry: ry, col: this._L.sun.map((v, i) => Math.round(v + ([255, 246, 226][i] - v) * 0.55)) };
}
/* the wind's time for what moves by itself at rest (see GUST): from the film's first frame, so a gust and the cloud's
   shadow come at the same moments of every visit; it stands at 0 under a held clock as well as with motion off */
this._windT = this._mode === 'hold' || !(t > 0) ? 0 : Math.max(0, t - this._open0 / 1000);
/* the sun at first light (DAWN): on the far trees' layer, so the camera's settle and the scroll move it with them; its disc
   and its glow in the sky are drawn there (_skySun), while its wash over the street and the man on the roof keep the
   light they have always had */
this._sunDawn = null;
const dw = T < 4 ? 1 - ramp(0, DAWN.d, this._dNow) : 0;
this._dawnW = dw;
if (dw > 0) {
const A = this._poseA, wx = A.x + ((FH ? FH[0] + DAWN.x * (FH[2] - FH[0]) : DAWN.x * W) - W / 2) / (A.z * FAR_K), wy = this._treeTop(wx), L = this._L, e = ease(dw);
const p = [W / 2 + (wx - cam.x) * cam.z * FAR_K, H / 2 + (wy - cam.y) * cam.z * FAR_K], q = FC ? this._sunXY() : [L.sx * W, H * 0.77 - L.sy * H];
this._sunDawn = [q[0] + (p[0] - q[0]) * e, q[1] + (p[1] - q[1]) * e];
}
/* first light (OPEN.light): how strong the sun's glow is, the rays, the glint on the cab's glass and the dew; all of it
   stands at its end where the opening does not play (this._O is OPEN.end then) */
{
const O = this._O == null ? OPEN.end : this._O, u = ease(ramp(OPEN.light[0], OPEN.light[1], O));
this._glowK = OPEN.glow + (1 - OPEN.glow) * u;
const up = ease(ramp(0.3, 1.2, O)), down = ease(ramp(1.5, OPEN.light[1], O));
this._raysA = dw * up * (1 - (1 - RAYS.rest) * down);
this._glintA = dw * 0.85 * ease(ramp(OPEN.glint - 0.45, OPEN.glint, O)) * (1 - ease(ramp(OPEN.glint, OPEN.light[1], O)));
this._dewA = dw * DEW.a * ease(ramp(0.6, 1.8, O));
}

/* one scene a frame (see CUTS and _cut) */
const cut = this._cut(T), inAttic = cut.scene === 'attic';
this._cutNow = cut;
/* The way in, on the screen: where the aim is, the gap under the third board (its top and bottom edges, moved apart
   as the boards part) and the recess's sides. Close up (the recess wider than the screen) only the boards and the
   wall are drawn (_ventClose). The attic is drawn in the gap alone, clipped to it, so each place on the screen shows
   one scene. The page's night glass comes on once the attic's dark lies under the whole of the page's card. */
let vn = null;
if (mv && !inAttic) {
const V = VENT, ap = this._pt(1, V.aim[0], V.aim[1]), z = cam.z;
const g0 = ap[1] + (V.b0 + 2 * V.pitch + V.top + V.face - V.aim[1]) * z, g1 = ap[1] + (V.b0 + 3 * V.pitch - V.aim[1]) * z;
const dyU = -mv.part * Math.max(0, g0 + 2), dyL = mv.part * Math.max(0, Hc - g1 + 2);
vn = { e: mv.e, out: !!mv.out, aim: ap, target: mv.target, close: (V.w - 2 * V.rim) * z >= W, gap: [g0 + dyU, g1 + dyL], dyU: dyU, dyL: dyL, part: mv.part,
x: [ap[0] + (V.x + V.rim - V.aim[0]) * z, ap[0] + (V.x + V.w - V.rim - V.aim[0]) * z] };
vn.attic = vn.gap[1] - vn.gap[0] >= 3;
/* (the boards have all but left: the gap is the whole screen, to within half a px, and the attic is drawn alone) */
vn.whole = vn.gap[0] <= 0.5 && vn.gap[1] >= Hc - 0.5 && vn.x[0] <= 0 && vn.x[1] >= W;
vn.cover = this._card3W ? vn.close && vn.gap[0] <= this._card3W[0] && vn.gap[1] >= this._card3W[1] : vn.close && vn.gap[0] <= (this._stick3 || 0) && vn.gap[1] >= tops[3];
}
this._ventNow = vn;
/* the page's glass is smoked while only the dark attic is drawn: on a phone, where the card lies over the film, and
   on a wide screen, where the attic takes the whole window behind the words */
this._nightWant = inAttic || !!(vn && vn.cover);
/* the evening's page card waits while the attic is the picture and the camera has not begun to leave it (the boards
   have not begun to close, or are opening again on the way back up), see _evening */
const OS = this._outS;
this._eveWait = WAY_IN === 'vent' && !this._still() && !this._isWide && !(OS && OS.go) && (inAttic || !!(vn && vn.out));
this._screen(ctx);
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
ctx.clearRect(0, 0, W, Hc);
if (inAttic) this._shotD(ctx, W, H, t, T, out && out.attic ? out : undefined);
else if (vn && vn.whole) { this._inGap = !vn.out; this._shotD(ctx, W, H, t, T, mv); this._inGap = false; }
else {
if (vn && vn.close) this._ventClose(ctx, W, H, Hc, vn);
else {
this._sky(ctx, W, H, t);
this._world(ctx, W, H, t, T);
}
this._fx(ctx, W, H, t, T);
if (vn && vn.attic) {
ctx.save(); this._screen(ctx);
ctx.beginPath(); ctx.rect(Math.max(0, vn.x[0]), vn.gap[0], Math.min(W, vn.x[1]) - Math.max(0, vn.x[0]), vn.gap[1] - vn.gap[0]); ctx.clip();
this._inGap = !vn.out;
this._shotD(ctx, W, H, t, T, mv);
this._inGap = false;
ctx.restore();
}
/* (Mia's call is drawn until its cards are put away on the clock, which on a quick scroll is well into the next scene) */
if (T > CALL_ON && T < 3) this._reception(ctx, W, H, t, T);
if (T > 2.5 && (T < 3.56 || this._deskUpWas)) this._office(ctx, W, H, t, T);
if (T > 4.5) this._pagesE(ctx, W, H, t, T); else { if (this._pageU) this._pageU.fill(0); this._pagesShown = false; }
}
/* (what the office shows, for the self-checks: nothing where it is not drawn, however the place was reached) */
if (inAttic || !(T > 2.5 && (T < 3.56 || this._deskUp))) { this._deskLive = []; this._deskBoxes = []; this._deskNow = null; }
if (inAttic || !(T > CALL_ON && T < 3)) { this._callLive = []; this._callBoxes = []; this._callNow = null; }
/* (the post kept out for a card of the frame before, and no card up in this one: the next frame brings it back) */
if (this._nearHeld && !this._callUp && !this._deskUp) this._moving = true;
this._screen(ctx);
/* The eye coming out: on the way out, the frame the house is first seen beyond the boards (going down the page, at
   a pace below the fly-past) the picture is OUT_EYE over, as an eye used to the dark attic finds the low sun, and it
   settles to 1 in OUT_EYE_S on the clock. An exposure, not a veil: a flat grey laid on with 'color-dodge' divides
   every colour by (1 - grey), that is multiplies it by the exposure, so dark stays dark and bright clips to white.
   While things land finished it is simply 1. */
{
const house = !inAttic && !!vn && vn.out && !vn.close, nowS = (this._now || 0) / 1000;
const XS = this._outEye || (this._outEye = { t0: null, was: house, fc: -9 });
const rushing = Math.abs(this._speed || 0) >= RUSH * (this._vh || 800);
if (this._snap || XS.fc < this._fc - 1 || rushing) XS.t0 = null;
else if (house && !XS.was && (this._speed || 0) >= 0) XS.t0 = nowS;
XS.was = house; XS.fc = this._fc;
const age = XS.t0 == null || !house ? Infinity : nowS - XS.t0, ex = age < OUT_EYE_S ? 1 + (OUT_EYE - 1) * Math.exp(-age / OUT_EYE_TAU) : 1;
const grey = Math.round(255 * (1 - 1 / ex));
if (age < OUT_EYE_S) this._moving = true;
if (grey > 0) { ctx.save(); ctx.globalCompositeOperation = 'color-dodge'; ctx.fillStyle = 'rgb(' + grey + ',' + grey + ',' + grey + ')'; ctx.fillRect(0, 0, W, Hc); ctx.restore(); }
/* (for the page's self-checks) */
this._outEyeNow = grey > 0 ? 1 / (1 - grey / 255) : 1;
}
if (cut.veil > 0) { ctx.fillStyle = this._rgba(cut.col, cut.veil); ctx.fillRect(0, 0, W, Hc); }
const vg = ctx.createRadialGradient(W / 2, Hc * 0.56, Hc * 0.34, W / 2, Hc * 0.56, Hc * 0.82);
vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.24)');
ctx.fillStyle = vg; ctx.fillRect(0, 0, W, Hc);
/* The colour of the film's last row, for _bars: the street in the light of the hour, or the dark the attic
   ends in in the Spex scene (a little darker still under the darkened corners), and the colour of a cut as it
   covers them. Stepped by fours, so that the page's grounds are repainted now and then and not at every pixel of
   scroll. */
const step = (v) => Math.max(0, Math.min(255, Math.round(v / 4) * 4));
const attic = this._atticGround || [34, 33, 37];
/* (what those rows show: five points down the 40 rows, each what lies there: in the attic its dark; on the way in
   what the way in shows there (a board, the gap between two, the wall, or the attic in the gap), so that the boards'
   stripes are taken as the rows mix them; on the street what lies there (see _groundAt), and on the ground darkened by
   a cast shadow lying over it as it is in the picture, see _castDraw; a shadow of the near plane lies over whatever is
   drawn before it, see _near) */
let low = inAttic ? attic.map((v) => v * 0.92) : null;
if (!low) {
low = [0, 0, 0];
for (let j = 0; j < 5; j++) {
const pt = [W - 11 / dpr, Hc - (4 + 8 * j) / dpr], wg = vn ? this._ventAt(pt[0], pt[1]) : null;
let col = wg === 'attic' ? attic.map((v) => v * 0.92) : wg, m = null;
if (!col) {
const got = this._groundAt(pt[0], pt[1]);
col = got[0];
m = !got[2] && this._shadowsNow.some((q) => (got[1] || q.near) && this._inPoly(q.poly, pt)) ? this._sun.mul : null;
/* (and the sun's wash laid over it after the shadows (see _fx): from the evening on, where the street darkens
   under it, its warm light is a good share of what these rows show; in the day it is a small share of a bright
   street and the page's ground keeps the colours it has always had, so it is counted from the cut to the street,
   4.46, in full by 4.55) */
const wk = ease(ramp(4.46, 4.55, T));
if (wk > 0) { const wa = this._washAt(pt[0], pt[1]); col = col.map((v, i) => v * (m ? m[i] / 255 : 1) + wa[i] * wk); m = null; }
}
for (let i = 0; i < 3; i++) low[i] += col[i] * (m ? m[i] / 255 : 1) / 5;
}
}
/* (and the picture's darkened corners over all of it, as vg lays them, at the middle of those rows) */
const vr = Math.hypot(W - 11 / dpr - W / 2, Hc - 20 / dpr - Hc * 0.56), vk = 1 - 0.24 * Math.max(0, Math.min(1, (vr - Hc * 0.34) / (Hc * 0.48)));
this._groundCol = 'rgb(' + [0, 1, 2].map((i) => { const b = low[i]; return step((b + (cut.col[i] - b) * cut.veil) * vk); }).join(', ') + ')';
}

/* A grain plate over a wide window's sky: a tall gradient across many hundred px shows its colour's steps as bands;
   a fine fixed grain over it hides them. One SKY_GRAIN[0] px tile of noise, light and dark specks at SKY_GRAIN[1] of their
   strength, made once (from fixed numbers, so a place keeps one picture), and drawn plainly over the sky as a
   repeated pattern, under no blending mode; never on a phone or a tablet's column. The pattern is filled in the
   canvas's own px, from a copy of the tile made at the canvas's scale (each speck one px of the page, smoothed as the
   browser would smooth it): a pattern filled under a scale makes the browser resample every px of the sky in every
   frame, which cost a fifth of a whole wide frame. The copy is made again only when the scale changes (a new size or a
   step of the pixel budget), never in a scroll, so the grain keeps its size on the page at every scale. */
_skyGrain(ctx, W, hy) {
let G = this._skyGrainT;
if (!G) {
const n = SKY_GRAIN[0], c = doc.createElement('canvas'), g = c.getContext('2d');
c.width = c.height = n;
const im = g.createImageData(n, n), d = im.data;
let s = 0x2f6b1d;
for (let i = 0; i < n * n; i++) {
s = (s * 1103515245 + 12345) & 0x7fffffff;
const v = (s >> 8) & 255, lt = v > 127;
d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = lt ? 255 : 0; d[4 * i + 3] = Math.round(255 * SKY_GRAIN[1] * Math.abs(v - 127.5) / 127.5);
}
g.putImageData(im, 0, 0);
G = this._skyGrainT = { tile: c, d: 0, pat: null };
/* (how many tiles were made, for the page's self-checks) */
this._skyGrainMade = (this._skyGrainMade || 0) + 1;
}
const dp = this._dpr || 1;
if (G.d !== dp) {
/* (the tile at the canvas's scale, a whole number of px a side so that it repeats without a seam; drawn with its
   neighbours around it, so that its smoothed edges wrap as the pattern's do) */
const n = SKY_GRAIN[0], m = Math.max(1, Math.round(n * dp)), t = G.at || (G.at = doc.createElement('canvas')), x = t.getContext('2d');
t.width = t.height = m;
x.imageSmoothingEnabled = true;
for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) x.drawImage(G.tile, i * m, j * m, m, m);
G.pat = ctx.createPattern(t, 'repeat'); G.d = dp;
/* (how many copies were made for a scale, for the page's self-checks) */
this._skyGrainAt = (this._skyGrainAt || 0) + 1;
}
ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
ctx.fillStyle = G.pat; ctx.fillRect(0, 0, Math.ceil(W * dp), Math.ceil(hy * dp));
ctx.restore();
/* (that it was drawn in this frame, and how far down, for the page's self-checks) */
this._skyGrainNow = hy;
}

_sky(ctx, W, H, t) {
const L = this._L, Hc = this._Hc || H;
/* the street lives slowly by itself: clouds drift, treetops sway, stars twinkle, the camera breathes */
this._life = Math.max(this._life, 1);
this._screen(ctx);
const hy = Math.max(H * 0.5, Math.min(H, this._pt(1, 0, -60)[1]));
const g = ctx.createLinearGradient(0, 0, 0, hy);
g.addColorStop(0, this._rgba(L.top)); g.addColorStop(0.58, this._rgba(L.mid)); g.addColorStop(1, this._rgba(L.hor));
ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hc);
if (this._isWide) this._skyGrain(ctx, W, hy);
/* at first light a faint haze lies over the sky behind the first screen's words, below the top bar's rows: most of it
   at the top, where the sky is deepest and the words are smallest */
const hz = HAZE * (this._dawnW || 0), hw = this._heroY;
if (hz > 0.002 && hw > 160) {
const h = ctx.createLinearGradient(0, 40, 0, hw + 40);
h.addColorStop(0, 'rgba(255,255,255,0)'); h.addColorStop(40 / hw, this._rgba([255, 255, 255], hz)); h.addColorStop(1 - 40 / hw, this._rgba([255, 255, 255], hz * 0.35)); h.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = h; ctx.fillRect(0, 40, W, hw);
}
/* the stars: round points of three sizes (one kept bitmap), each twinkling slowly on the film's clock; 46 of them at
   night, over the whole sky down to the far trees (most of it is behind the page's card), and while the page's white
   sheet rises (_q5) ten more come out one after another as the night deepens. None in the top rows, which give the
   phone's top bar its colour (see _streetTopAt) */
if (L.stars > 0.02) {
/* (on wide, counted by the window's area: see SKY_WIDE) */
const sk = this._isWide ? Math.max(1, W * (this._Hc || H) / SKY_PHONE) : 1, n0 = Math.round(46 * sk), n1 = Math.round(10 * sk);
const dot = this._lightBmp('star', 16, [[0, 1], [0.55, 1], [1, 0]], [255, 255, 255]), n = n0 + Math.ceil(n1 * (this._q5 || 0)), y0 = 14, y1 = Math.max(y0 + 1, (this._sunLine || hy * 0.62) - 14);
/* (how many, and the smallest radius drawn in this frame, for the page's self-checks: read from the stars as they are
   drawn, so a star drawn smaller shows there) */
let rMin = Infinity;
for (let i = 0; i < n; i++) {
const rx = Math.abs((Math.sin(i * 127.1) * 43758.5453) % 1), ry = Math.abs((Math.sin(i * 311.7) * 43758.5453) % 1);
const tw = 0.65 + 0.35 * Math.sin(t * 0.9 + i * 1.7), late = i < n0 ? 1 : Math.max(0, Math.min(1, n1 * (this._q5 || 0) - (i - n0)));
const r = i % 7 === 0 ? 1.6 : i % 3 === 0 ? 1.2 : 0.9, a = L.stars * tw * late * (1 - ry * 0.5);
this._glow(ctx, dot, rx * W, y0 + ry * (y1 - y0), r, a);
if (a > 0 && r < rMin) rMin = r;
}
this._starN = n; this._starR = rMin;
}
/* the moon: a thin crescent at the upper left of the sky between the page's card and the far trees, lit on its
   right, the side the sun went down on (SUN_X), the rest of its disc faintly there; it comes up with the blue hour */
const mo = this._lite ? this._ease(this._ramp(0.92, 0.97, this._dNow || 0)) : 0, mb = this._sunLine - (this._tops[4] || 0);
if (mo > 0.004 && mb > 44) {
const r = Math.max(5, Math.min(11, W * 0.016)), F = this._isWide && this._frC, x = Math.round(F ? F[0] + 0.1 * (F[2] - F[0]) + r : W * 0.1 + r), y = Math.max(14 + r, Math.round(this._tops[4] + mb * 0.24)), k = this._skyIn(x, y, r);
this._glow(ctx, this._lightBmp('moonGlow', 64, [[0, 0.5], [0.35, 0.18], [1, 0]], [214, 222, 255]), x, y, 4 * r, 0.6 * mo);
ctx.globalAlpha = mo * k; if (k > 0) ctx.drawImage(this._moonBmp(), x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
/* (where it is, for the page's self-checks; on wide also how much of it is drawn) */
this._moonAt = this._isWide ? [x, y, r, k] : [x, y, r];
} else this._moonAt = null;
/* the evening's first star, before the others: in the sky's clear band between the page's card and the far trees,
   on the side away from the sunset; on as the last page leaves the roof (see _lights), a faint point while the sun is
   up, bright by the blue hour; where that band is too narrow to hold it, none */
const fs = this._sunLine != null && this._lite ? this._lite[5] * (0.3 + 0.7 * this._ease(this._ramp(0.905, 0.95, this._dNow))) : 0, band = this._sunLine - (this._tops[4] || 0);
this._starAt = null;
if (fs > 0.004 && band > 44) {
const x = Math.round(W * 0.24), y = Math.round(this._tops[4] + band * 0.32), tw = 0.85 + 0.15 * Math.sin(t * 0.9);
/* (where it is, for the page's self-checks) */
this._starAt = [x, y];
this._glow(ctx, this._lightBmp('firstStar', 32, [[0, 1], [0.3, 0.35], [1, 0]], [255, 250, 236]), x + 1, y + 1, 7, 0.55 * fs * tw);
ctx.fillStyle = 'rgba(255,252,240,' + (0.95 * fs).toFixed(3) + ')'; ctx.fillRect(x, y, 2, 2);
}
const sxy = this._skySun(), sx = sxy[0], sy = sxy[1];
/* the sun's glow in the sky: from the light kit (a radial gradient filled over the whole screen cost WebKit most of a
   millisecond a frame) */
this._glow(ctx, this._lightBmp('skyGlow', 256, [[0, 1], [0.22, 0.30 / 0.78], [1, 0]], L.sun), sx, sy, this._glowR(this._sunW || W, sy), 0.78 * L.glow * (this._glowK || 1));
/* the disc: by day near-white; in the evening (this._sunDisc, see _draw) in the hour's colour, flattening as it sets,
   with an ember band laid along the far trees' line under it, warm at sunset and gone in the blue hour (the trees,
   drawn over the sky, take its lower half) */
const D = this._sunDisc, sr = (this._sunW || W) * 0.043;
/* (where the disc is and how much of it is drawn, for the page's self-checks) */
this._discNow = null;
if (!this._sunAt) {
const k = this._skyIn(sx, sy, sr);
ctx.fillStyle = 'rgba(255,252,240,' + (0.96 * k).toFixed(3) + ')';
if (k > 0) { ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.2832); ctx.fill(); }
this._discNow = [sx, sy, sr, k];
} else if (D) {
const k = this._skyIn(D.x, D.y, D.r);
if (k < 1) ctx.globalAlpha = k;
ctx.fillStyle = 'rgb(' + D.col.join(',') + ')';
if (k > 0) { ctx.beginPath(); ctx.ellipse(D.x, D.y, D.r, D.ry, 0, 0, 6.2832); ctx.fill(); }
ctx.globalAlpha = 1;
this._discNow = [D.x, D.y, D.r, k];
}
const ember = this._ember;
if (ember > 0.004) {
const bmp = this._lightBmp('ember', 128, [[0, 1], [0.4, 0.55], [1, 0]], [255, 138, 58]);
ctx.globalAlpha = ember;
ctx.drawImage(bmp, sx - W * 0.9, this._sunLine - 22 + 8, W * 1.8, 44);
ctx.globalAlpha = 1;
}
const cls = this._isWide ? this._wideClouds(W, this._Hc || H) : [[0.05, 0.10, 1.0, 1.0], [0.60, 0.065, 0.8, 0.7], [0.98, 0.21, 1.25, 0.85], [0.36, 0.29, 0.72, 1.2], [1.30, 0.15, 0.9, 0.6]];
const span = W * 1.9, cam = this._cam, A = this._poseA || cam;
/* each at its own depth (CLOUD_K), from where it stands in the first screen's pose */
const mx = cam.x * cam.z - A.x * A.z, my = cam.y * cam.z - A.y * A.z;
for (let i = 0; i < cls.length; i++) {
const q = cls[i], kc = q.length > 4 ? q[4] : CLOUD_K[i];
const x = (((q[0] * W + t * q[3] * W * 0.006 - A.x * 0.03 * A.z - mx * kc) % span) + span) % span - W * 0.45;
ctx.save(); ctx.translate(x, q[1] * H - my * kc); ctx.scale(1, 0.6);
this._cloud(ctx, 0, 0, q[2] * W * 0.118);
ctx.restore();
}
/* (how many clouds and stars the sky has, for the page's self-checks) */
this._skyN = { clouds: cls.length, stars: this._starN || 0 };
}

/* The wide layout's clouds (see SKY_WIDE), worked out once for a size of the window, in the phone's own terms (each
   [place across the sky's span of 1.9 widths, height, size, drift, depth], the size and the drift as shares of the
   width as a phone has them): spread evenly along the span, each at its own height in the phone's band, size, pace
   and depth, from fixed numbers, so a size of the window always has the same sky. */
_wideClouds(W, H) {
const key = W + 'x' + H;
if (this._wCl && this._wCl.key === key) return this._wCl.list;
const a = Math.max(1, W * H / SKY_PHONE), s = 0.118 * 393 * Math.pow(a, 0.25), f = s / (0.118 * W);
const n = Math.round(5 * Math.sqrt(a)), list = [];
const hs = (i, k) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
for (let i = 0; i < n; i++) list.push([((0.05 + i * 0.618034) % 1) * 1.9, 0.065 + 0.225 * hs(i, 1), (0.72 + 0.53 * hs(i, 2)) * f, (0.6 + 0.6 * hs(i, 3)) * f, 0.022 + 0.04 * hs(i, 4)]);
this._wCl = { key: key, list: list };
return list;
}

_cloud(ctx, x, y, s) {
const L = this._L;
const pf = [[0, 0, 1], [-1.1, 0.2, 0.72], [1.05, 0.22, 0.78], [-0.5, -0.28, 0.7], [0.48, -0.34, 0.8], [2.0, 0.32, 0.5], [-1.9, 0.32, 0.46]];
/* each puff a round bitmap from the light kit, its shade under it (seventy radial gradients filled a frame cost
   WebKit most of a millisecond) */
const puff = [this._lightBmp('puffSh', 128, [[0, 1], [0.62, 0.36 / 0.5], [1, 0]], L.cloudSh), this._lightBmp('puff', 128, [[0, 1], [0.62, 0.82 / 0.96], [1, 0]], L.cloud)];
for (let pass = 0; pass < 2; pass++) {
for (let i = 0; i < pf.length; i++) {
const p = pf[i];
const cx = x + p[0] * s, cy = y + p[1] * s + (pass === 0 ? 0.26 * s : -0.04 * s), r = p[2] * s * (pass === 0 ? 1.0 : 0.94);
this._glow(ctx, puff[pass], cx, cy, r, pass === 0 ? 0.5 : 0.96);
}
}
}

/* The top of the far trees at x (house's units, on their layer): the highest of their canopies' round parts there,
   as _canopy draws them (their slow sway, at most 1.3 units, left out), or the band of trees behind them. */
_treeTop(x) {
const pts = [[0, 0, 1], [-0.66, 0.2, 0.74], [0.66, 0.22, 0.76], [-0.32, -0.44, 0.72], [0.36, -0.42, 0.74], [0, 0.4, 0.86]];
let top = -138;
for (const tr of this._isWide ? FAR_TREES.concat(FAR_WIDE) : FAR_TREES) for (const p of pts) {
const cx = tr[0] + p[0] * tr[2], cy = tr[1] + p[1] * tr[2], q = p[2] * tr[2] * 0.62, dx = x - cx;
if (Math.abs(dx) < q) top = Math.min(top, cy - Math.sqrt(q * q - dx * dx));
}
return top;
}

/* Where the sun is on the screen: by the light of the hour (_lightAt), or, from the evening on, on the far trees'
   layer (this._sunAt, see _draw), so the camera brings it into the frame above the trees. */
_sunXY() {
const L = this._L, W = this._W, H = this._Hh, F = this._isWide && this._frC;
if (this._sunAt) return this._sunAt;
/* (on wide, across the free part of the window beside the words, as a phone has it across its screen) */
return F ? [F[0] + L.sx * (F[2] - F[0]), H * 0.77 - L.sy * H] : [L.sx * W, H * 0.77 - L.sy * H];
}

/* How much of a disc of radius r at (x, y) may be drawn: all of it on a phone; on wide, all while it is at least
   SKY_EDGE of its radius clear of the window's edges, nothing once it touches one, so it is never seen cut. */
_skyIn(x, y, r) {
if (!this._isWide) return 1;
const d = Math.min(x, (this._W || 0) - x, y, (this._Hc || this._Hh || 0) - y) - r;
return Math.max(0, Math.min(1, d / (SKY_EDGE * r)));
}

/* Where the sun's disc and its glow in the sky are: at first light on the far trees' line (this._sunDawn, see DAWN),
   otherwise as _sunXY. */
_skySun() {
return this._sunDawn || this._sunXY();
}

/* How far the sun's glow reaches in the sky: most of the width; at first light, on a short screen, it stops short of
   the top row, so the page's top bar keeps the sky's own colour (as the hour moves on, back to the width's). */
_glowR(W, sy) {
const r = W * 0.95;
return r + (Math.min(r, Math.max(40, sy) / 0.97) - r) * (this._dawnW || 0);
}

/* The sun for the street's shadows and rims, from the light of the hour (_lightAt), so from film time and nothing
   else: it stands still wherever film time does (motion off, a held clock). `el` its height as an angle (alt 0 on the
   horizon, 1 at noon); `len` how far a shadow reaches per unit of height; `dir` which way a shadow falls (x across, v
   toward the visitor): to the right in the morning, under things at noon, to the left in the evening; `side` 1 with
   the sun on the left, -1 on the right; `low` how low it is; `k` how strong a cast shadow is (gone once the sun has
   set and as the report's pages settle) and `mul` the key's shade at that strength, to multiply the ground by;
   `rim` how strong the light on the edges that face the sun is (the lower the sun, the stronger, see _rim), and
   `front` how much of the key's shade the fronts take that face away from a low sun (a quarter, at most). L is the
   light of the hour, which the sun's place is taken from. */
_sunGeo(T, L) {
const el = (8 + 70 * L.alt) * Math.PI / 180, n = Math.hypot(L.shDir, SUN_FWD);
/* (the sun's light leaves the street as its disc goes down behind the far trees: whole while its middle is above
   them, at 4.70, gone with the last of it, at 4.80) */
const lit = 1 - this._ease(this._ramp(4.70, 4.80, T));
const k = Math.min(1, L.shA / 0.28) * (1 - L.stars) * lit;
/* q: how much of the sun's own drawing there is (its rims, the fronts' shade, the streaks where the sun puts them,
   the ladder's and the man's shadows its way). Below half strength it gives way to the street's old sunless picture
   (the soft oval under the truck, `oval`, the streaks in their old place), so the street after sunset, behind the
   report's pages, stays as it was; every daytime hour is above half strength and keeps the sun's picture whole. */
const q = Math.max(0, Math.min(1, k / 0.5));
return { el: el, len: Math.min(SHADOW_CAP, 1 / Math.tan(el)), dir: [L.shDir / n, SUN_FWD / n], side: Math.max(-1, Math.min(1, L.shDir / 1.6)),
low: Math.max(0, Math.min(1, 1 - L.alt)), k: k,
rim: q * RIM_A * Math.pow(Math.max(0, 1 - L.alt), 1.3) * (1 - L.stars) * lit,
front: q * 0.25 * Math.max(0, Math.min(1, (0.7 - L.alt) / 0.45)), mul: [0, 1, 2].map((i) => Math.round(255 - (255 - L.sh[i]) * k)),
q: q, oval: 1 - q };
}

/* How far the page's white sheet has risen over the film, 0 to 1: from the scroll where the film's time ends (5,
   where the sheet's top comes up into the screen) to the sheet's top at the screen's top. The night deepens with it,
   so the street under the sheet is never a still picture while it shows. */
_underSheet() {
const m = this._marks, s4 = (this._scn || []).find((x) => x.n === 4);
if (!m || !s4) return 0;
const a = s4.top - this._V + s4.h, b = Math.max(a + 1, m.sheet);
return Math.max(0, Math.min(1, (this._lastSt - a) / (b - a)));
}

/* Flat polygons (in the current layer's units) multiplied by the key's shade at `a` of a shadow's strength, in one
   fill: a plain colour under multiply, never a gradient, so WebKit pays next to nothing for it. */
_shade(ctx, polys, a) {
const S = this._sun, k = S.k * a;
if (!(k > 0.004) || !polys.length) return;
ctx.beginPath();
for (const q of polys) { ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); }
ctx.globalCompositeOperation = 'multiply';
ctx.fillStyle = 'rgb(' + this._L.sh.map((v) => Math.round(255 - (255 - v) * k)).join(',') + ')'; ctx.fill();
ctx.globalCompositeOperation = 'source-over';
}

/* Thin strokes of the sun's colour added on (lighter: a flat colour, never a gradient) along the edges that face the
   sun, in the current layer (its scale k): `edges` is a list of [weight, points...] polylines, each as strong as its
   weight times the sun's rim strength. */
_rim(ctx, k, edges) {
const S = this._sun, by = new Map();
if (!(S.rim > 0.01)) return;
for (const e of edges) { const w = Math.round(Math.max(0, Math.min(1, e[0])) * 20) / 20; if (w > 0) { if (!by.has(w)) by.set(w, []); by.get(w).push(e.slice(1)); } }
ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = RIM_W / (this._cam.z * k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
for (const [w, list] of by) {
ctx.strokeStyle = this._rgba(this._L.sun, S.rim * w);
ctx.beginPath();
for (const pl of list) { if (typeof pl[0] === 'function') { pl[0](ctx); continue; } ctx.moveTo(pl[0][0], pl[0][1]); for (let i = 1; i < pl.length; i++) ctx.lineTo(pl[i][0], pl[i][1]); }
ctx.stroke();
}
ctx.globalCompositeOperation = 'source-over'; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
}

/* Whether the point p lies inside the polygon. */
_inPoly(pts, p) {
let inside = false;
for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
const a = pts[i], b = pts[j];
if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < a[0] + (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1])) inside = !inside;
}
return inside;
}

/* The convex hull of points [x, v] (counter-clockwise on the ground), so every shadow has the same turn and their
   union fills once (no shadow is darker where two meet). */
_hull(pts) {
const a = pts.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
const lo = [], up = [];
for (const p of a) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
return lo.slice(0, -1).concat(up.slice(0, -1));
}

/* A polygon cut to the side of a line where f(p) >= 0 (f linear): what is left, in the same turn. */
_cutPoly(pts, f) {
const out = [];
for (let i = 0; i < pts.length; i++) {
const p = pts[i], q = pts[(i + 1) % pts.length], a = f(p), b = f(q);
if (a >= 0) out.push(p);
if ((a >= 0) !== (b >= 0)) { const u = a / (a - b); out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]); }
}
return out;
}

/* What casts a shadow on the street's ground, each as { who, foot, shade }: its footprint and its shadow, points
   [x, v] of the ground (see _gp). A shadow is the hull of the footprint and of its top points moved along the sun's
   way by height times `len`. Right-looking, not exact: the house is a box with its roof, the garage a box with its
   gable, a shrub a ball, the ladder two rails, the man a small block on the roof, the truck three boxes (bonnet, cab,
   bed), a backyard tree a ball on a trunk. `down` is how far the man has climbed down (null: not there). */
_casters(shrubs, down) {
const S = this._sun, G = this._G, dx = S.dir[0] * S.len, dv = S.dir[1] * S.len, out = [];
if (!(S.k > 0.004)) return out;
const cast = (who, foot, tops) => out.push({ who: who, foot: foot, shade: this._hull(foot.concat(tops.map((p) => [p[0] + p[2] * dx, p[1] + p[2] * dv]))) });
const box = (x0, x1, v0, v1) => [[x0, v0], [x1, v0], [x1, v1], [x0, v1]];
const ring = (cx, cv, rx, rv, h) => { const o = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.push([cx + rx * Math.cos(a), cv + rv * Math.sin(a), h]); } return o; };
cast('house', box(-90, 290, -200, 0), [[-100, 10, 146], [308, 10, 146], [-78, -100, 244], [286, -100, 244], [-100, -210, 146], [308, -210, 146], [200, -60, 273], [240, -60, 273]]);
cast('garage', box(-400, -90, -150, 0), [[-408, 6, 130], [-82, 6, 130], [-245, 6, 243], [-245, -150, 243], [-408, -150, 130], [-82, -150, 130]]);
/* the man standing, for tools only (see _upPlace): his joints, each from the ground at its own depth */
if (this._manUp) { const m = this._upCast(); if (m) out.push(m); }
/* the man: his own outline as he kneels (MAN.roofOutline), as low as he has climbed down */
if (down != null && this._roofNow) { const p = this._roofNow, x0 = 70 + p.at[0]; out.push({ who: 'man', foot: [[x0 + p.Kn[0], -2], [x0 + p.An[0] + 9, -2]], shade: this._hull(MAN.roofOutline(p, 70, 150 - 64 * down * down).map((q) => [q[0] + q[2] * dx, q[1] + q[2] * dv])) }); }
for (const sb of shrubs) { const x = sb[0], r = sb[1]; cast('shrub', ring(x, r * 0.9, r * 1.15, r * 0.9, 0).map((p) => [p[0], p[1]]), ring(x, r * 0.9, r * 0.95, r * 0.7, r * 0.75)); }
/* (the wide layout's street trees: the trunk, then the crown on it) */
if (this._isWide) for (const [x, R] of STREET_TREES) { const r = R * 1.25; cast('street tree', ring(x, 8, 6, 5, 0).map((p) => [p[0], p[1]]), ring(x, 8, 4, 3, 150).concat(ring(x, 8, r * 0.9, r * 0.6, 160), ring(x, 8, r * 0.6, r * 0.4, 240), ring(x, 8, R * STREET_TIER[1] * 0.75, R * STREET_TIER[1] * 0.5, STREET_TIER[0]))); }
if (this._ladderOn) for (const x of LADDER.rail) cast('ladder', [[x - 1.5, 30], [x + 1.5, 30]], [[x - 1.5, 10, -LADDER.top], [x + 1.5, 10, -LADDER.top]]);
/* the truck (its own units from G.xF; its near wheels touch the ground at the street layer's row G.yG) */
const vT = LAWN + (G.yG - G.swT) / ROW, vF = vT - TRUCK_DEPTH, X = G.xF + this._truckDx(), gone = !!(this._driveNow && this._driveNow.gone);
const prism = (prof) => { const t = []; for (const p of prof) t.push([X + p[0], vF, p[1]], [X + p[0], vT, p[1]]); return t; };
if (!gone) cast('truck', box(X + 1, X + 74, vF, vT), prism([[3, 40], [13, 52], [74, 57]]));
if (!gone) cast('truck', box(X + 74, X + 182, vF, vT), prism([[74, 57], [100, 90], [109, 93], [174, 93], [182, 86], [182, 58]]));
if (!gone) cast('truck', box(X + 182, X + 300, vF, vT), prism([[182, 58], [298, 58], [300, 52]]));
/* the near plane's things while they are in the picture (see _nearSee), on their own ground, `near` (_castDraw
   leaves them to _near, which lays them over the truck) */
const NS = this._nearSeen || {};
const nv = (y) => NEAR_V + y / NEAR_ROW;
if (NS.mail) { const m = NS.mail, v = nv(m.y); cast('mailbox', box(m.x - 2.4, m.x + 2.4, v - 3, v + 3), [[m.x - 2.4, v, 34], [m.x + 2.4, v, 34], [m.x - 12, v, 34], [m.x + 12, v, 34], [m.x - 12, v, 46], [m.x + 12, v, 46]]); out[out.length - 1].near = true; }
if (NS.post) { const p = NS.post, v = nv(p.y), h = p.y - p.top; cast('post', box(p.x - 4.5, p.x + 4.5, v - 4, v + 4), [[p.x - 4.5, v - 4, h], [p.x + 4.5, v - 4, h], [p.x - 4.5, v + 4, h], [p.x + 4.5, v + 4, h]]); out[out.length - 1].near = true; }
/* stripes from the backyard trees: a long ball's shadow on its trunk's, on the lawn only while the sun is low */
const st = Math.min(1.6, 1 / Math.sin(S.el)), ux = S.dir[0], uv = S.dir[1];
for (const tr of FAR_TREES) {
const hc = 12 - tr[1], R = 0.45 * tr[2], cx = tr[0] + hc * dx, cv = -TREE_V + hc * dv;
if (cv + R * st < 0) continue;
const pts = [[tr[0] - 4, -TREE_V], [tr[0] + 4, -TREE_V]];
for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, al = R * st * Math.cos(a), ac = R * 0.9 * Math.sin(a); pts.push([cx + ux * al - uv * ac, cv + uv * al + ux * ac]); }
out.push({ who: 'tree', foot: pts.slice(0, 2), shade: this._hull(pts) });
}
return out;
}

/* The casters' shadows: each cut to the ground in front of the house's wall (behind it lies the house, the fence and
   the yards, which are drawn as walls), laid on the screen with _gp, and all filled at once (see _shade). Kept for
   the checks in film._shadowsNow (the polygons in px of the screen, with the ground's points they came from). */
_castDraw(ctx, list) {
const now = this._shadowsNow = [], polys = [];
for (const c of list) {
const g = this._cutPoly(c.shade, (p) => p[1]);
if (g.length < 3) continue;
const poly = g.map((p) => this._gp(p[0], p[1], 0));
now.push({ who: c.who, foot: c.foot, shade: c.shade, poly: poly, near: !!c.near });
if (!c.near) polys.push(poly);
}
this._screen(ctx);
this._shade(ctx, polys, 1);
this._layer(ctx, 1);
}

_canopy(ctx, x, y, r, base, depth, hx) {
const pts = [[0, 0, 1], [-0.66, 0.2, 0.74], [0.66, 0.22, 0.76], [-0.32, -0.44, 0.72], [0.36, -0.42, 0.74], [0, 0.4, 0.86]];
ctx.fillStyle = this._c(base, 0.5, depth);
ctx.beginPath();
for (let i = 0; i < pts.length; i++) { const p = pts[i]; const cx = x + p[0] * r, cy = y + p[1] * r, q = p[2] * r * 0.62; ctx.moveTo(cx + q, cy); ctx.arc(cx, cy, q, 0, 6.2832); }
ctx.fill();
ctx.fillStyle = this._c(base, 0, depth, 0.6);
ctx.beginPath();
for (let i = 0; i < pts.length; i++) { const p = pts[i]; const cx = x + p[0] * r + hx * r * 0.15, cy = y + p[1] * r - r * 0.13, q = p[2] * r * 0.45; ctx.moveTo(cx + q, cy); ctx.arc(cx, cy, q, 0, 6.2832); }
ctx.fill();
}

_siding(ctx, x, y, w, h, step) {
ctx.strokeStyle = 'rgba(30,40,50,0.09)'; ctx.lineWidth = 0.9;
ctx.beginPath();
for (let yy = y + step; yy < y + h; yy += step) { ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); }
ctx.stroke();
}

/* A window: its trim, its glass (lit by `on`, see _glass), the sky's streak on an unlit pane, the curtains of a lit
   one (they come in with the light), its bars, the eave's shade over it. */
_win(ctx, x, y, w, h, cols, rows, on) {
const P = this._P, L = this._L, lit = on || 0;
ctx.fillStyle = this._c(P.trim); ctx.fillRect(x - 5, y - 5, w + 10, h + 11);
ctx.fillStyle = this._glass(lit); ctx.fillRect(x, y, w, h);
if (lit > 0.002) { ctx.fillStyle = 'rgba(170,110,50,' + (0.2 * lit).toFixed(3) + ')'; ctx.fillRect(x, y, w * 0.14, h); ctx.fillRect(x + w * 0.86, y, w * 0.14, h); }
if (lit < 0.998) {
/* the sky's streak on the pane slides across it as the sun goes over (cut to the pane, never a clip) */
const sl = this._sun.q * w * 0.45 * (1 - this._sun.side) / 2, box = (q) => [(p) => p[0] - x, (p) => x + w - p[0], (p) => p[1] - y, (p) => y + h - p[1]].reduce((a, f) => a.length > 2 ? this._cutPoly(a, f) : a, q);
const st = box([[x + sl, y + h * 0.72], [x + sl + w * 0.5, y], [x + sl + w * 0.8, y], [x + sl, y + h]]);
ctx.fillStyle = 'rgba(255,255,255,' + (0.12 * (1 - L.win) * (1 - lit)).toFixed(3) + ')';
if (st.length > 2) { this._poly(ctx, st); ctx.fill(); }
}
ctx.fillStyle = this._c(P.trim);
for (let i = 1; i < cols; i++) ctx.fillRect(x + w * i / cols - 1.5, y, 3, h);
for (let j = 1; j < rows; j++) ctx.fillRect(x, y + h * j / rows - 1.2, w, 2.4);
ctx.fillStyle = this._shadow(L.shA * 0.8 * (1 - L.win)); ctx.fillRect(x, y, w, 3 + 4 * L.alt);
}

_shutter(ctx, x, y, w, h) {
ctx.fillStyle = this._c(this._P.shutter); ctx.fillRect(x, y, w, h);
ctx.fillStyle = 'rgba(255,255,255,0.10)';
for (let yy = y + 4; yy < y + h - 2; yy += 6) ctx.fillRect(x + 1.5, yy, w - 3, 1.2);
}

/* A shrub at x, r its size; `ln` how far its top leans (a gust, see GUST), its lower puffs leaning less. */
_shrub(ctx, x, r, hx, alt, ln) {
const P = this._P;
const pts = [[0, -0.55, 0.78], [-0.62, -0.3, 0.56], [0.64, -0.32, 0.6]];
const X = (p) => x + p[0] * r + (ln || 0) * p[1] / -0.55;
ctx.fillStyle = this._c(alt ? P.shrubB : P.shrubA, 0.5);
ctx.beginPath();
for (let i = 0; i < 3; i++) { const p = pts[i]; ctx.moveTo(X(p) + p[2] * r, p[1] * r); ctx.arc(X(p), p[1] * r, p[2] * r, 0, 6.2832); }
ctx.fill();
ctx.fillStyle = this._c(alt ? P.shrubB : P.shrubA, 0, 0, 0.75);
ctx.beginPath();
for (let i = 0; i < 3; i++) { const p = pts[i]; ctx.moveTo(X(p) + hx * r * 0.14 + p[2] * r * 0.66, p[1] * r - r * 0.12); ctx.arc(X(p) + hx * r * 0.14, p[1] * r - r * 0.12, p[2] * r * 0.66, 0, 6.2832); }
ctx.fill();
}

/* The garage gable's cedar shakes as the camera comes near: each course's butt edge with a soft shadow under it, the
   joints between the shakes (staggered, of uneven widths, from a fixed pattern so a place keeps one picture) and a
   slight difference of tone from shake to shake. Only the courses and shakes on the screen are drawn, and only once
   they are more than a pixel or two across (they come in with the zoom). `tri` keeps them inside the gable's
   triangle; dy is a shift of the screen, in px, that the close-up's halves are drawn with. In the house's units. */
_shakes(ctx, tri, dy) {
const cam = this._cam, z = cam.z, a = Math.min(1, Math.max(0, (z - 1.5) / 3));
if (!(a > 0)) return;
const x0 = cam.x - this._W / 2 / z - 2, x1 = cam.x + this._W / 2 / z + 2, y0 = cam.y + (-this._Hh / 2 - dy) / z - 8, y1 = cam.y + ((this._Hc || this._Hh) - this._Hh / 2 - dy) / z + 8;
const joints = [], tones = [];
ctx.fillStyle = 'rgba(30,40,50,' + (0.07 * a).toFixed(3) + ')';
for (let k = 0; k < 13; k++) {
const ya = -229 + 8 * k, yb = ya + 8;
if (yb < y0 || ya > y1 || yb > -128) continue;
const hw = tri ? 163 * (ya + 229) / 101 : 1e4, xa = Math.max(x0, -245 - hw), xb = Math.min(x1, -245 + hw);
if (xb <= xa) continue;
/* the shadow under the butt of the course above */
ctx.fillRect(xa, ya, xb - xa, 1.3);
let x = -245 - 170 - ((k * 37) % 11) * 0.7, i = 0;
while (x < xb) {
const w = 4.6 + ((k * 13 + i * 7) % 5) * 0.9;
if (x + w > xa && x > xa - 9) { if (x > xa) joints.push(x, ya, yb); if ((k + i) % 3 === 0) tones.push(Math.max(x, xa), ya, Math.min(x + w, xb) - Math.max(x, xa)); }
x += w; i++;
}
}
ctx.fillStyle = 'rgba(255,255,255,' + (0.06 * a).toFixed(3) + ')';
for (let i = 0; i < tones.length; i += 3) ctx.fillRect(tones[i], tones[i + 1] + 1.3, tones[i + 2], 6.7);
ctx.strokeStyle = 'rgba(30,40,50,' + (0.14 * a).toFixed(3) + ')'; ctx.lineWidth = 0.45;
ctx.beginPath();
for (let i = 0; i < joints.length; i += 3) { ctx.moveTo(joints[i], joints[i + 1] + 1); ctx.lineTo(joints[i], joints[i + 2]); }
ctx.stroke();
}

/* The garage gable's vent (VENT), in the house's units: the trim round it with its sill, a dark recess, and a louvre
   of five boards sloping out and down: each shows its top face in the sun (darker toward the back, where it goes
   into the recess), a bright edge, its front in its own shade, and a shadow on the recess under it. Close up, the
   grain of the wood shows too. The gap under the third board is where the camera goes in. */
_louvre(ctx) {
const P = this._P, V = VENT, z = this._cam.z, c = (b, sh, dp, a) => this._c(b, sh, dp, a);
const ix = V.x + V.rim, iy = V.y + V.rim, iw = V.w - 2 * V.rim, ih = V.h - 2 * V.rim;
ctx.fillStyle = c(P.trim); ctx.fillRect(V.x, V.y, V.w, V.h);
ctx.fillStyle = c(P.trim, 0.3); ctx.fillRect(V.x - 1.2, V.y + V.h - 1.2, V.w + 2.4, 2.4);
ctx.fillStyle = this._shadow(0.16); ctx.fillRect(V.x - 1.2, V.y + V.h + 1.2, V.w + 2.4, 1.4);
let g = ctx.createLinearGradient(0, iy, 0, iy + ih);
g.addColorStop(0, '#0A0C14'); g.addColorStop(1, '#161821');
ctx.fillStyle = g; ctx.fillRect(ix, iy, iw, ih);
/* in the evening, once its page has left, the house's light comes up through the attic's hatch: a faint warm glow
   in the recess, seen between the boards (a fifth of a lit window at most, steady) */
const vl = this._lite ? this._lite[4] : 0;
if (vl > 0.002) { ctx.fillStyle = 'rgba(255,176,96,' + (0.2 * vl).toFixed(3) + ')'; ctx.fillRect(ix, iy, iw, ih); }
/* the head and the jamb throw their shadow into the recess */
ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(ix, iy, iw, 0.8); ctx.fillRect(ix, iy, 0.7, ih);
for (let j = 0; j < 5; j++) {
const y = V.b0 + j * V.pitch, yf = y + V.top, yb = yf + V.face;
g = ctx.createLinearGradient(0, yb, 0, yb + 1.6);
g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = g; ctx.fillRect(ix, yb, iw, 1.6);
g = ctx.createLinearGradient(0, y, 0, yf);
g.addColorStop(0, c(P.trim, 0.45)); g.addColorStop(1, c(P.trim, 0));
ctx.fillStyle = g; ctx.fillRect(ix, y, iw, V.top);
/* the front, turned down and away from the sky: lighter at its top edge, darker toward its foot */
g = ctx.createLinearGradient(0, yf, 0, yb);
g.addColorStop(0, c(P.trim, 0.48)); g.addColorStop(1, c(P.trim, 0.76));
ctx.fillStyle = g; ctx.fillRect(ix, yf, iw, V.face);
ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(ix, yf - 0.1, iw, 0.14);
/* the boards' ends die into the jambs' shadow */
ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(ix, y, 0.9, yb - y); ctx.fillRect(ix + iw - 0.6, y, 0.6, yb - y);
if (z > 12) {
const ga = Math.min(1, (z - 12) / 12);
ctx.strokeStyle = 'rgba(90,70,50,' + (0.1 * ga).toFixed(3) + ')'; ctx.lineWidth = 0.05;
ctx.beginPath();
for (let q = 0; q < 4; q++) { const yy = yf + 0.3 + q * 0.38 + 0.05 * Math.sin(j * 3 + q); ctx.moveTo(ix + 0.8, yy); ctx.bezierCurveTo(ix + iw * 0.3, yy + 0.08, ix + iw * 0.6, yy - 0.1, ix + iw - 0.6, yy + 0.03); }
for (let q = 0; q < 2; q++) { const yy = y + 0.3 + q * 0.32; ctx.moveTo(ix + 0.8, yy); ctx.bezierCurveTo(ix + iw * 0.4, yy - 0.06, ix + iw * 0.7, yy + 0.07, ix + iw - 0.6, yy); }
ctx.stroke();
}
}
}

/* The way in close up (see _wayIn): the vent is wider than the screen, so only the wall round it and its boards are
   drawn, in two halves about the gap the camera goes in through, each moved by its own part of the boards' parting
   (vn.dyU up, vn.dyL down), and clipped to its side of the gap. */
_ventClose(ctx, W, H, Hc, vn) {
const P = this._P, d = this._dpr, cam = this._cam, z = cam.z;
for (let h = 0; h < 2; h++) {
const dy = h ? vn.dyL : vn.dyU, edge = h ? vn.gap[1] : vn.gap[0];
if (h ? edge >= Hc : edge <= 0) continue;
this._screen(ctx);
ctx.save();
ctx.beginPath(); if (h) ctx.rect(0, edge, W, Hc - edge + 1); else ctx.rect(0, -1, W, edge + 1); ctx.clip();
ctx.fillStyle = this._c(P.shake); ctx.fillRect(0, -1, W, Hc + 2);
ctx.setTransform(z * d, 0, 0, z * d, (W / 2 - cam.x * z) * d, (H / 2 - cam.y * z + dy) * d);
this._shakes(ctx, false, dy);
this._louvre(ctx);
ctx.restore();
}
this._screen(ctx);
}

_world(ctx, W, H, t, T) {
this._ladderOn = T < LADDER_AWAY;
const L = this._L, P = this._P, G = this._G, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const sd = (al) => me._shadow(al);
const hx = (L.sx - 0.5) * 2;
let g;

/* farthest: the skyline (see SKY_K) */
this._skyline(ctx, W);
/* the morning mist's back bank, behind the backyard trees (BANKS) */
this._bank(ctx, W, H, t, T, 0);
/* far: neighbours and backyard trees */
if (!this._isWide) {
this._layer(ctx, 0.9);
ctx.fillStyle = c(P.siding2, 0.25, 0.62); ctx.fillRect(455, -118, 300, 118); ctx.fillRect(-770, -110, 255, 110);
ctx.fillStyle = c(P.roof, 0.15, 0.62);
this._poly(ctx, [[440, -118], [770, -118], [715, -200], [495, -200]]); ctx.fill();
this._poly(ctx, [[-785, -110], [-500, -110], [-550, -190], [-735, -190]]); ctx.fill();
}
this._layer(ctx, FAR_K);
ctx.fillStyle = c(P.treeA, 0.5, 0.5); ctx.fillRect(-1200, -138, 2500, 200);
/* (each crown where the gust, if one is passing, leans it) */
const w = this._windT || 0, trees = (this._isWide ? FAR_TREES.concat(FAR_WIDE) : FAR_TREES).map((tr) => [tr[0] + GUST.tree * this._gust(tr[0], w), tr[1], tr[2]]);
for (let i = 0; i < trees.length; i++) {
const tr = trees[i];
this._canopy(ctx, tr[0] + Math.sin(t * 0.5 + i * 1.7) * 1.3, tr[1], tr[2], i % 2 ? P.treeA : P.treeB, 0.5, hx);
}
/* the crowns' edges toward the sun (the two top puffs of each, see _canopy) */
const sa = -Math.PI / 2 - 0.7 * this._sun.side;
this._rim(ctx, FAR_K, [[0.45, (cx) => { for (let i = 0; i < trees.length; i++) { const tr = trees[i], x = tr[0] + Math.sin(t * 0.5 + i * 1.7) * 1.3; for (const p of [[-0.32, -0.44, 0.72], [0.36, -0.42, 0.74]]) { const ax = x + p[0] * tr[2], ay = tr[1] + p[1] * tr[2], q = p[2] * tr[2] * 0.62; cx.moveTo(ax + q * Math.cos(sa - 0.8), ay + q * Math.sin(sa - 0.8)); cx.arc(ax, ay, q, sa - 0.8, sa + 0.8); } } }]]);

/* (in the wide layout, the street's ends in front of the backyard trees: see _streetEnds) */
if (this._isWide) this._streetEnds(ctx, c);
/* the mist's middle bank in front of the backyard trees, and the rays of first light through it */
this._bank(ctx, W, H, t, T, 1);
this._rays(ctx, W, H);

/* the house */
this._layer(ctx, 1);
const fence = (x0, x1) => {
ctx.fillStyle = c(P.fence, 0.15, 0.12); ctx.fillRect(x0, -64, x1 - x0, 64);
ctx.strokeStyle = 'rgba(60,40,20,0.18)'; ctx.lineWidth = 0.8;
ctx.beginPath();
for (let x = x0; x <= x1; x += 9) { ctx.moveTo(x, -64); ctx.lineTo(x, 0); }
ctx.stroke();
ctx.fillStyle = c(P.fence, 0.45, 0.12); ctx.fillRect(x0, -66, x1 - x0, 3.5);
};
if (this._isWide) for (const f of WIDE_FENCES) { if (this._seen(1, f[0], f[1])) fence(f[0], f[1]); }
else { fence(290, 700); fence(-800, -400); }

/* (the fronts face away from the sun behind the house: a low sun leaves them a little in shade) */
const fr = this._sun.front;
ctx.fillStyle = c(P.siding, fr); ctx.fillRect(-90, -140, 380, 140);
this._siding(ctx, -90, -140, 380, 140, 9);
ctx.fillStyle = c(P.found, 0.2); ctx.fillRect(-90, -5, 380, 5);
/* shade cast on the house's front: under the eave, as deep as the sun is high, and in the morning the garage's
   (it stands forward) on the wall beside it, as wide as the sun is low */
const S = this._sun, es = Math.min(EAVE_MAX, EAVE_OV * Math.tan(S.el)), gw = Math.min(46, 30 * S.len * Math.max(0, S.dir[0]));
const wall = [[[-90, -139], [290, -139], [290, -139 + es], [-90, -139 + es]]];
if (gw > 0.5) wall.push([[-90, -139], [-90 + gw, -139], [-90 + gw, 0], [-90, 0]]);
this._shade(ctx, wall, 0.75);
/* (with the sun below half strength the old soft shade comes back in its place: the garage's on the wall in the
   morning and the band under the eave, both from the hour's light) */
const old = 1 - S.q;
let g0;
if (old > 0 && L.shDir > 0.2) {
const sw = Math.min(46, 14 * L.shDir);
g0 = ctx.createLinearGradient(-90, 0, -90 + sw, 0);
g0.addColorStop(0, sd(L.shA * old)); g0.addColorStop(1, sd(0));
ctx.fillStyle = g0; ctx.fillRect(-90, -140, sw, 140);
}
const es0 = 9 + 20 * L.alt;
if (old > 0) {
g0 = ctx.createLinearGradient(0, -139, 0, -139 + es0);
g0.addColorStop(0, sd(L.shA * 1.5 * old)); g0.addColorStop(1, sd(0));
ctx.fillStyle = g0; ctx.fillRect(-90, -139, 380, es0);
}
this._shutter(ctx, 46, -106, 14, 67); this._shutter(ctx, 170, -106, 14, 67);
this._win(ctx, 62, -106, 106, 66, 2, 2, this._lite[0]);
this._shutter(ctx, 196, -106, 10, 55); this._shutter(ctx, 258, -106, 10, 55);
this._win(ctx, 208, -106, 48, 54, 1, 2, this._lite.small);

ctx.fillStyle = c(P.trim); ctx.fillRect(-67, -111, 60, 111);
ctx.fillStyle = c(P.door, 0.1 + fr); ctx.fillRect(-61, -105, 48, 105);
ctx.fillStyle = this._glass(this._lite[1]); ctx.fillRect(-52, -96, 30, 26);
ctx.fillStyle = c(P.door, 0.1); ctx.fillRect(-37.7, -96, 1.4, 26); ctx.fillRect(-52, -83.7, 30, 1.4);
ctx.strokeStyle = sd(0.24); ctx.lineWidth = 1;
ctx.strokeRect(-53, -62, 13.5, 24); ctx.strokeRect(-35.5, -62, 13.5, 24); ctx.strokeRect(-53, -33, 13.5, 26); ctx.strokeRect(-35.5, -33, 13.5, 26);
ctx.fillStyle = '#D8C7A0'; ctx.beginPath(); ctx.arc(-18.5, -50, 2, 0, 6.2832); ctx.fill();
ctx.fillStyle = sd(L.shA * 0.9); ctx.fillRect(-61, -105, 48, 4 + 6 * L.alt);
ctx.fillStyle = c(P.shutter); this._rr(ctx, -79, -99, 6, 11, 1.5); ctx.fill();
this._lamp(ctx, -79, -99, this._lite[1]);

/* the main roof runs the house's whole width, behind the garage's gable (a cross gable), so the house reads as one
   house and never as a front wall on a stage (see ROOF_MAIN) */
const RM = ROOF_MAIN;
ctx.fillStyle = c(P.roof); this._poly(ctx, RM); ctx.fill();
g = ctx.createLinearGradient(0, -244, 0, -146);
g.addColorStop(0, 'rgba(255,255,255,' + (0.10 + 0.08 * L.alt).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
ctx.fillStyle = g; this._poly(ctx, RM); ctx.fill();
ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 0.9;
ctx.beginPath();
for (let y = -236; y < -146; y += 10) { const u = (y + 244) / 98; ctx.moveTo(RM[3][0] - 22 * u, y); ctx.lineTo(286 + 22 * u, y); }
ctx.stroke();
/* (where the gable stands in front of it: the gable's own shade on the roof behind, from the hour's sun, and a thin
   dark seam along both rakes at every hour, each cut to the roof's outline, so the gable stands in front) */
const gx = Math.max(-ROOF_GABLE_SH[0], Math.min(ROOF_GABLE_SH[0], ROOF_GABLE_SH[0] * this._sun.len * this._sun.dir[0]));
const gsh = this._clipConvex([[-427 + gx, -126 + ROOF_GABLE_SH[1]], [-245 + gx, -248 + ROOF_GABLE_SH[1]], [-63 + gx, -126 + ROOF_GABLE_SH[1]]], RM);
if (gsh.length >= 3) this._shade(ctx, [gsh], 0.8);
const sw = ROOF_GABLE_SH[2];
ctx.fillStyle = sd(ROOF_GABLE_SH[3]); ctx.beginPath();
/* (each rake's outer edge, as its stroke lies, and the band `sw` wide just outside it) */
for (const e of [-1, 1]) {
const nx = 0.549 * e, ny = -0.836, A = [-245 + 179.9 * e, -128.9], B = [-245 + 1.9 * e, -245.9];
const q = this._clipConvex([A, B, [B[0] + nx * sw, B[1] + ny * sw], [A[0] + nx * sw, A[1] + ny * sw]], RM);
if (q.length < 3) continue;
ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath();
}
ctx.fill();
/* (the ridge's cap, as wide as the gable's rakes, so the gable's peak meets the ridge with no notch of sky above
   it; and the roof's left end its own edge, as its other edges have) */
ctx.strokeStyle = c(P.roofEdge); ctx.lineWidth = ROOF_CAP;
ctx.beginPath(); ctx.moveTo(RM[3][0], -244); ctx.lineTo(286, -244); ctx.stroke();
ctx.lineWidth = 3;
ctx.beginPath(); ctx.moveTo(RM[0][0], RM[0][1]); ctx.lineTo(RM[3][0], RM[3][1]); ctx.stroke();
ctx.fillStyle = c(P.brick); ctx.fillRect(204, -268, 32, 58);
/* its side away from the sun in shade, the two sides crossing over as the sun goes over (never a flip) */
let chR = Math.max(0, Math.min(1, 0.5 + 1.5 * this._sun.side));
/* (below half the sun's strength the shaded side goes back to the old one, the side away from the house's light) */
if (old > 0) chR = this._sun.q * chR + old * (hx < 0 ? 1 : 0);
if (!(this._sun.q > 0)) { ctx.fillStyle = c(P.brick, 0.7); ctx.fillRect(hx < 0 ? 226 : 204, -268, 10, 58); }
else if (chR > 0) { ctx.fillStyle = c(P.brick, 0.7, 0, chR.toFixed(3)); ctx.fillRect(226, -268, 10, 58); }
if (this._sun.q > 0 && chR < 1) { ctx.fillStyle = c(P.brick, 0.7, 0, (1 - chR).toFixed(3)); ctx.fillRect(204, -268, 10, 58); }
ctx.fillStyle = c(P.found); ctx.fillRect(200, -273, 40, 6);
ctx.fillStyle = c(P.trim); ctx.fillRect(RM[0][0], -147, 308 - RM[0][0], 8);
ctx.fillStyle = sd(0.2); ctx.fillRect(RM[0][0], -140.5, 308 - RM[0][0], 1.5);
/* the light on the roof's edges that face the sun: the ridge, the roof's end on the sun's side, the chimney's top
   and its side toward the sun */
const sL = Math.max(0, this._sun.side), sR = Math.max(0, -this._sun.side);
this._rim(ctx, 1, [[1, [RM[3][0], -244.4 - ROOF_CAP / 2], [286, -244.4 - ROOF_CAP / 2]], [sL, [RM[0][0] - 1.5, -147], [RM[3][0] - 1.5, -244]], [sR, [309.5, -147], [287.5, -244]],
[1, [200, -273.2], [240, -273.2]], [sL, [203.6, -267], [203.6, -211]], [sR, [236.4, -267], [236.4, -211]]]);

/* garage wing, set forward */
ctx.fillStyle = c(P.siding2, fr); ctx.fillRect(-400, -130, 310, 130);
this._siding(ctx, -400, -130, 310, 130, 9);
ctx.fillStyle = c(P.found, 0.2); ctx.fillRect(-400, -5, 310, 5);
ctx.fillStyle = c(P.shake); this._poly(ctx, [[-408, -128], [-82, -128], [-245, -229]]); ctx.fill();
ctx.strokeStyle = 'rgba(30,40,50,0.085)'; ctx.lineWidth = 0.9;
ctx.beginPath();
for (let y = -221; y < -128; y += 8) { const hw = 163 * (y + 229) / 101; ctx.moveTo(-245 - hw, y); ctx.lineTo(-245 + hw, y); }
ctx.stroke();
this._shakes(ctx, true, 0);
ctx.fillStyle = c(P.trim); ctx.fillRect(-408, -134, 326, 7);
this._shade(ctx, [[[-400, -127], [-90, -127], [-90, -127 + es * 0.7], [-400, -127 + es * 0.7]]], 0.7);
if (old > 0) {
g0 = ctx.createLinearGradient(0, -127, 0, -127 + es0 * 0.7);
g0.addColorStop(0, sd(L.shA * 1.3 * old)); g0.addColorStop(1, sd(0));
ctx.fillStyle = g0; ctx.fillRect(-400, -127, 310, es0 * 0.7);
}
ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
ctx.strokeStyle = c(P.roofEdge); ctx.lineWidth = 7;
ctx.beginPath(); ctx.moveTo(-423, -126); ctx.lineTo(-245, -243); ctx.lineTo(-67, -126); ctx.stroke();
ctx.strokeStyle = c(P.trim); ctx.lineWidth = 7;
ctx.beginPath(); ctx.moveTo(-416, -123); ctx.lineTo(-245, -234); ctx.lineTo(-74, -123); ctx.stroke();
/* the gable's rakes: the outer edge of each, the one on the sun's side the stronger */
this._rim(ctx, 1, [[0.35 + 0.65 * sL, [-424.9, -128.9], [-246.9, -245.9]], [0.35 + 0.65 * sR, [-243.1, -245.9], [-65.1, -128.9]]]);
this._louvre(ctx);
ctx.fillStyle = c(P.trim); ctx.fillRect(-400, -130, 5, 130); ctx.fillRect(-95, -130, 5, 130);
ctx.fillStyle = c(P.trim); ctx.fillRect(-365, -107, 240, 107);
ctx.fillStyle = c(P.gdoor, 0.12 + fr); ctx.fillRect(-359, -101, 228, 101);
for (let r = 0; r < 4; r++) {
const y0 = -101 + r * 25.25;
ctx.fillStyle = sd(0.12); ctx.fillRect(-359, y0, 228, 1.2);
for (let k = 0; k < 4; k++) {
const x0 = -354 + k * 56;
if (r === 0) {
ctx.fillStyle = this._glass(this._lite[2]); ctx.fillRect(x0 + 2, y0 + 6, 46, 13.5);
ctx.fillStyle = c(P.gdoor, 0.12); ctx.fillRect(x0 + 24.3, y0 + 6, 1.4, 13.5);
} else {
ctx.strokeStyle = sd(0.11); ctx.lineWidth = 0.9; ctx.strokeRect(x0 + 2, y0 + 5.5, 46, 14.5);
}
}
}
ctx.fillStyle = sd(L.shA * 0.8); ctx.fillRect(-359, -101, 228, 3 + 5 * L.alt);
ctx.fillStyle = c(P.shutter); this._rr(ctx, -385, -101, 6, 11, 1.5); ctx.fill(); this._rr(ctx, -111, -101, 6, 11, 1.5); ctx.fill();
this._lamp(ctx, -385, -101, this._lite[2]); this._lamp(ctx, -111, -101, this._lite[2]);

/* ground: lawn, drive, walk, sidewalk, curb, street */
this._screen(ctx);
const y1 = this._pt(1, 0, 0)[1], y2 = this._pt(G.k, 0, G.swT)[1], y3 = this._pt(G.k, 0, G.swB)[1], y4 = this._pt(G.k, 0, G.curb)[1];
g = ctx.createLinearGradient(0, y1, 0, y2);
g.addColorStop(0, c(P.lawnA, 0.1, 0.22)); g.addColorStop(1, c(P.lawnB));
ctx.fillStyle = g; ctx.fillRect(0, y1 - 0.5, W, y2 - y1 + 1);
g = ctx.createLinearGradient(0, y1, 0, y1 + 12 * this._cam.z);
g.addColorStop(0, 'rgba(14,28,18,0.30)'); g.addColorStop(1, 'rgba(14,28,18,0)');
ctx.fillStyle = g; ctx.fillRect(0, y1, W, 12 * this._cam.z);
ctx.fillStyle = c(P.drive);
this._poly(ctx, [this._pt(1, -364, 0), this._pt(1, -126, 0), this._pt(G.k, -150, G.swT), this._pt(G.k, -436, G.swT)]); ctx.fill();
ctx.fillStyle = c(P.walk);
this._poly(ctx, [this._pt(1, -60, 0), this._pt(1, -14, 0), this._pt(G.k, 4, G.swT), this._pt(G.k, -56, G.swT)]); ctx.fill();
/* (the neighbours' drives, in the wide layout) */
if (this._isWide) { ctx.fillStyle = c(P.drive, 0.05); for (const N of NEIGHBOURS) { const d = N.drive; if (this._seen(1, d[0] - 30, d[1] + 30)) { this._poly(ctx, [this._pt(1, d[0], 0), this._pt(1, d[1], 0), this._pt(G.k, d[1] + (d[1] > 0 ? 18 : -6), G.swT), this._pt(G.k, d[0] + (d[0] > 0 ? 18 : -6), G.swT)]); ctx.fill(); } } }
ctx.fillStyle = c(P.sidewalk); ctx.fillRect(0, y2 - 0.5, W, y3 - y2 + 1);
ctx.strokeStyle = 'rgba(40,40,40,0.14)'; ctx.lineWidth = 1;
ctx.beginPath();
for (let x = -1240; x < 1300; x += 62) { const p = this._pt(G.k, x, G.swT), q = this._pt(G.k, x - 3, G.swB); if (q[0] < -20 || p[0] > W + 20) continue; ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
ctx.stroke();
ctx.fillStyle = c(P.curbTop); ctx.fillRect(0, y3 - 0.5, W, (y4 - y3) * 0.5 + 0.5);
ctx.fillStyle = c(P.curbFace, 0.3); ctx.fillRect(0, y3 + (y4 - y3) * 0.5, W, (y4 - y3) * 0.5 + 0.5);
g = ctx.createLinearGradient(0, y4, 0, Math.max(y4 + 1, H));
g.addColorStop(0, c(P.street)); g.addColorStop(1, c(P.street2, 0.3));
ctx.fillStyle = g; ctx.fillRect(0, y4, W, Math.max(0, (this._Hc || H) - y4) + 2);
this._road(ctx, W, H);
this._pools(ctx);

/* things standing on the ground in front of the house */
this._layer(ctx, 1);
ctx.fillStyle = c(P.walk, 0.2); ctx.fillRect(-76, -6, 78, 8);
ctx.fillStyle = c(P.curbTop); ctx.fillRect(-76, -7, 78, 2.2);
const shrubs = [[-386, 26, 0], [-112, 22, 1], [-8, 15, 0], [44, 20, 1], [112, 27, 0], [186, 23, 1], [268, 26, 0]];
/* The phone on the dash is gone once the scroll is WAY.roof px into the Spex scene's stretch: he has it with him, so
   there is one phone, the one in his hand in the attic. He himself leaves the roof by the act of DOWN (_downStep):
   dn is how far the kneeling man is sunk behind the eave (the roof's edge hides what has gone over it), 0 kneeling,
   1 not on the roof. */
const down = this._to('roof.down', this._on('roof.down', this._e3, WAY.roof, 16) ? 1 : 0, 6, 1);
this._phoneTaken = down > 0.5;
const dn = this._downRise == null ? 0 : this._downRise;
if (dn > 0 && dn < 1) this._moving = true;
/* everything's shadow on the ground, under what stands on it (the near plane's things first found, see _nearSee) */
this._nearSee(W, H, T);
/* (a tool playing a journey of the man standing may take the kneeling man off the roof, see _upPlace: his pose is
   still worked out every frame, as the journey aims at it, but he is not drawn, casts no shadow, has no cap's place
   and is not reported) */
const away = !!(this._manUp && this._manUp.roofOff);
this._roofNow = T < 3.6 && dn < 1 ? MAN.roofPose(this._roofO(t, T)) : null;
this._castDraw(ctx, this._casters(shrubs.concat([LADDER_SHRUB]), T < 3.6 && dn < 1 && !away ? dn : null));
/* (how far the gust, if one is passing, leans each shrub's top) */
const lean = shrubs.map((sb) => GUST.shrub * this._gust(sb[0], w));
/* (the man standing at the wall's foot, seen from the side: what of him is left of WALL_SPLIT, see _upDraw) */
if (this._manUp) this._upDraw(ctx, 'wall');
for (let i = 0; i < shrubs.length; i++) { ctx.save(); ctx.translate(0, 2); this._shrub(ctx, shrubs[i][0], shrubs[i][1], hx, shrubs[i][2], lean[i]); ctx.restore(); }
/* the shrubs' crowns toward the sun (the top puff of each, see _shrub) */
this._rim(ctx, 1, [[0.55, (cx) => { shrubs.forEach((sb, i) => { const q = 0.78 * sb[1], ay = 2 - 0.55 * sb[1], ax = sb[0] + lean[i]; cx.moveTo(ax + q * Math.cos(sa - 0.75), ay + q * Math.sin(sa - 0.75)); cx.arc(ax, ay, q, sa - 0.75, sa + 0.75); }); }]]);
/* (the street trees, in the wide layout: on each side's lawn, a trunk and a crown lit toward the sun, and a lower
   tier of leaves down to STREET_TIER[2] above the lawn, so that where a scene's card hides the crown, what shows under
   the card is still leaves on a short trunk, never a bare pole) */
this._treeNow = [];
if (this._isWide) for (let i = 0; i < STREET_TREES.length; i++) {
const [x, R] = STREET_TREES[i];
if (!this._seen(1, x - R * 1.4, x + R * 1.4)) continue;
/* (for the page's self-checks: the trunk's x, the leaves' top and lowest edge and the trunk's foot, on the screen) */
this._treeNow.push([this._pt(1, x, 0)[0], this._pt(1, x, -267)[1], this._pt(1, x, -STREET_TIER[2])[1], this._pt(1, x, 0)[1]]);
const ln = GUST.shrub * 2 * this._gust(x, w), cx = x + ln + Math.sin(t * 0.45 + i * 2.3) * 1.2;
ctx.fillStyle = c(P.door, 0.45); ctx.fillRect(x - 4, -150, 8, 152);
ctx.fillStyle = this._shadow(0.25 * (1 - L.stars * 0.5)); ctx.fillRect(this._sun.side > 0 ? x : x - 4, -150, 4, 152);
this._canopy(ctx, cx, -186, R * 1.25, i % 2 ? P.treeA : P.treeB, 0.15, hx);
this._canopy(ctx, x + ln * 0.5, -STREET_TIER[0], R * STREET_TIER[1], i % 2 ? P.treeB : P.treeA, 0.15, hx);
this._rim(ctx, 1, [[0.5, (q) => { for (const p of [[-0.32, -0.44, 0.72], [0.36, -0.42, 0.74]]) { const ax = cx + p[0] * R * 1.25, ay = -186 + p[1] * R * 1.25, r = p[2] * R * 1.25 * 0.62; q.moveTo(ax + r * Math.cos(sa - 0.8), ay + r * Math.sin(sa - 0.8)); q.arc(ax, ay, r, sa - 0.8, sa + 0.8); } }]]);
}
/* dew on the shrubs' crowns, on their sunny side, catching first light (DEW) */
if (this._dewA > 0.004) {
const dew = this._lightBmp('dew', 32, [[0, 1], [0.3, 0.5], [1, 0]], [255, 250, 236]), r = 2.6 / Math.max(0.5, this._cam.z / 0.63);
ctx.globalCompositeOperation = 'lighter';
for (const d of DEW.at) { const sb = shrubs[d[0]], q = 0.78 * sb[1]; this._glow(ctx, dew, sb[0] + lean[d[0]] + d[1] * q, 2 - 0.55 * sb[1] - d[2] * q, r, this._dewA); }
ctx.globalCompositeOperation = 'source-over';
}
/* (the ladder, put away from the evening on: LADDER_AWAY) */
if (this._ladderOn) {
ctx.strokeStyle = sd(L.shA * 0.7); ctx.lineWidth = 2;
/* (the ladder's rails on the wall behind it: out to the sun's far side at the foot, where the ladder stands off the
   wall, meeting it at the eave) */
const lq = this._sun.q, lo = Math.max(-8, Math.min(8, 3 * this._sun.dir[0] * this._sun.len)), l0 = L.shDir * 2.5;
/* (below half the sun's strength they go back to the old even offset) */
const lf = lq > 0 ? lq * lo + (1 - lq) * l0 : l0, lt = lq > 0 ? lq * lo * 0.3 + (1 - lq) * l0 : l0;
ctx.beginPath(); ctx.moveTo(LADDER.rail[0] + 4 + lf, 0); ctx.lineTo(LADDER.rail[0] + 4 + lt, -139); ctx.moveTo(LADDER.rail[1] + 4 + lf, 0); ctx.lineTo(LADDER.rail[1] + 4 + lt, -139); ctx.stroke();
ctx.strokeStyle = c(P.ladder, 0.15); ctx.lineWidth = 2.3; ctx.lineCap = 'butt';
ctx.beginPath(); ctx.moveTo(LADDER.rail[0], LADDER.foot); ctx.lineTo(LADDER.rail[0], LADDER.top); ctx.moveTo(LADDER.rail[1], LADDER.foot); ctx.lineTo(LADDER.rail[1], LADDER.top); ctx.stroke();
ctx.lineWidth = 1.5;
ctx.beginPath();
for (let y = LADDER.rung0; y > LADDER.end; y -= LADDER.step) { ctx.moveTo(LADDER.rail[0], y); ctx.lineTo(LADDER.rail[1], y); }
ctx.stroke();
}
/* (the man standing on the ground or on the ladder: over the ladder, under the shrub at its foot) */
if (this._manUp) this._upDraw(ctx, 'ground');
/* the low shrub at the ladder's foot (LADDER_SHRUB), over the ladder's feet, with its crown toward the sun */
{
const sb = LADDER_SHRUB, ln = GUST.shrub * this._gust(sb[0], w);
ctx.save(); ctx.translate(0, 2); this._shrub(ctx, sb[0], sb[1], hx, sb[2], ln); ctx.restore();
this._rim(ctx, 1, [[0.55, (cx) => { const q = 0.78 * sb[1], ay = 2 - 0.55 * sb[1], ax = sb[0] + ln; cx.moveTo(ax + q * Math.cos(sa - 0.75), ay + q * Math.sin(sa - 0.75)); cx.arc(ax, ay, q, sa - 0.75, sa + 0.75); }]]);
}
/* one cloud's shadow crossing the roof and the lawn (CLOUD_SH), over the shrubs and the ladder, under the man on the
   roof */
this._cloudShade(ctx, W, w);
/* (where the top of his cap is on the screen, for the page's self-checks) */
this._headAt = this._roofNow && !away ? (() => { const q = MAN.capTop(this._roofNow); return this._pt(1, 70 + q[0], -150 + q[1] + 64 * dn * dn); })() : null;
if (T < 3.6 && dn < 1 && !away) {
ctx.save(); ctx.beginPath(); ctx.rect(-2000, -2000, 4000, 1853); ctx.clip();
ctx.translate(0, 64 * dn * dn);
this._roofGuy(ctx, t, T);
ctx.restore();
}
/* (the man standing, for tools only: see _upPlace; a journey's kneeling-down is drawn as the kneeling man is) */
if (this._manUp) {
const u = this._upPlace();
if (u && u.where === 'roof') {
if (!this._still() && (this._manUp.t || 0) < u.journey.dur) this._moving = true;
ctx.save(); ctx.beginPath(); ctx.rect(-2000, -2000, 4000, 1853); ctx.clip();
ctx.translate(0, 64 * dn * dn);
this._roofGuy(ctx, t, T, u.p);
ctx.restore();
}
}

/* the mist's front bank, with its even veil, before the truck */
this._bank(ctx, W, H, t, T, 2);
/* (once it has left in Last 2 the kerb is empty: nothing of it, nor of its light) */
if (!(this._driveNow && this._driveNow.gone)) this._truck(ctx, t, T); else { this._ovalNow = 0; this._dash = 0; this._driveBoxes = []; }
if (this._manUp) this._upDraw(ctx, 'front');
/* nearest: the near plane, over the truck (see NEAR_K) */
this._near(ctx);
/* and in the wide layout, over it all, the mist the first screen's words stand in (see _wordsMist) */
if (this._isWide) this._wordsMist(ctx);
}

/* What the man on the roof is handed at the film's time t and film time T (see MAN.roof): the same for his
   drawing and for his shadow on the street's ground. */
/* Whether anything of the stretch from x0 to x1 on the plane k is in the window (the street's ends draw only what is
   seen). */
_seen(k, x0, x1) {
const a = this._pt(k, x0, 0)[0], b = this._pt(k, x1, 0)[0];
return b > -2 && a < this._W + 2;
}

/* The wide layout's street's ends (see FAR_WIDE): the roofs beyond, then the neighbours' houses, on their planes in
   front of the backyard trees, each drawn only where the window sees it, lit by the hour as everything else (their
   colours through _c, with the far plane's haze), the shade under their eaves from the same sun as the house's, their
   doors and windows softer than the house's. For the page's self-checks: where the street's things stand on the
   screen (this._streetNow) and the middle of each neighbour's window's first pane and how lit it is (this._nbrWin). */
_streetEnds(ctx, c) {
const P = this._P, S = this._sun, Q = this._nbr || [], now = this._streetNow = [], wins = this._nbrWin = [];
const span = (kind, k, x0, x1) => { if (this._seen(k, x0, x1)) now.push([kind, this._pt(k, x0, 0)[0], this._pt(k, x1, 0)[0]]); };
for (const tr of FAR_TREES.concat(FAR_WIDE)) span('crown', FAR_K, tr[0] - 0.9 * tr[2], tr[0] + 0.9 * tr[2]);
span('house', 1, -423, 309);
for (const f of WIDE_FENCES) span('fence', 1, f[0], f[1]);
for (const [x, R] of STREET_TREES) span('street tree', 1, x - 1.2 * R, x + 1.2 * R);
/* the roofs beyond */
this._layer(ctx, BEYOND_K);
for (const [x0, x1, h] of BEYOND) {
if (!this._seen(BEYOND_K, x0 - 20, x1 + 20)) continue;
span('roof beyond', BEYOND_K, x0 - 15, x1 + 15);
ctx.fillStyle = c(P.siding, 0.3, 0.78); ctx.fillRect(x0, -h, x1 - x0, h);
ctx.fillStyle = c(P.roof, 0.2, 0.78); this._poly(ctx, [[x0 - 15, -h], [x1 + 15, -h], [x1 - 35, -h - 74], [x0 + 35, -h - 74]]); ctx.fill();
}
/* the neighbours */
this._layer(ctx, NEIGH_K);
const es = Math.min(EAVE_MAX, EAVE_OV * Math.tan(S.el)) * 0.8;
NEIGHBOURS.forEach((N, j) => {
if (!this._seen(NEIGH_K, N.x0 - 20, N.x1 + 20)) return;
span('neighbour', NEIGH_K, N.x0 - 15, N.x1 + 15);
const h = N.h;
ctx.fillStyle = c(j ? P.siding2 : P.siding, 0.25 + S.front, NEIGH_HAZE); ctx.fillRect(N.x0, -h, N.x1 - N.x0, h);
this._siding(ctx, N.x0, -h, N.x1 - N.x0, h, 10);
this._shade(ctx, [[[N.x0, -h + 1], [N.x1, -h + 1], [N.x1, -h + 1 + es], [N.x0, -h + 1 + es]]], 0.6);
ctx.globalAlpha = NEIGH_SOFT;
for (let i = 0; i < 2; i++) { const x = N.win[i], on = (Q[2 + 2 * j + i] || 0) * NEIGH_LIT[2 * j + i] * NEIGH_DIM; this._win(ctx, x, -h + 22, 52, 38, 2, 2, on); wins.push([...this._pt(NEIGH_K, x + 13, -h + 31), on]); }
ctx.fillStyle = c(P.trim, 0, NEIGH_HAZE); ctx.fillRect(N.door - 4, -78, 36, 78);
ctx.fillStyle = c(P.door, 0.15, NEIGH_HAZE); ctx.fillRect(N.door, -74, 28, 74);
ctx.fillStyle = c(P.shutter, 0, NEIGH_HAZE); this._rr(ctx, N.door - 13, -66, 6, 11, 1.5); ctx.fill();
this._lamp(ctx, N.door - 13, -66, Q[j] || 0);
ctx.globalAlpha = 1;
ctx.fillStyle = c(P.roof, 0.15, NEIGH_HAZE);
this._poly(ctx, [[N.x0 - 16, -h], [N.x1 + 16, -h], [N.x1 - 40, -h - 82], [N.x0 + 40, -h - 82]]); ctx.fill();
ctx.fillStyle = c(P.trim, 0.1, NEIGH_HAZE); ctx.fillRect(N.x0 - 16, -h - 3, N.x1 - N.x0 + 32, 4);
});
this._layer(ctx, FAR_K);
}

_roofO(t, T) {
const me = this, L = this._L, cam = this._cam, W = this._W, H = this._Hh, S = this._sun;
/* a point of the screen (CSS px), in his units: the house's, with the origin where he kneels */
const here = (p) => [(p[0] - W / 2) / cam.z + cam.x - 70, (p[1] - H / 2) / cam.z + cam.y + 150];
/* his act in the call (see _callCue): he stops his work and looks toward his phone while it rings, until Mia
   answers; once she has, one nod (NOD), and back to work. Not when the call's first moment was begun at a flick or
   while the page flew past (its `fast`): it is over before an act could be seen, and he only twitches */
const cc = this._callCue(T);
const calm = !!cc && !cc.M[0].fast, x0 = cc && cc.x[0], ns = calm && cc.answered && x0 != null && isFinite(x0) ? x0 - cc.P[0].fx.answer : -1;
const nodOn = ns >= 0 && ns < NOD.at + NOD.s, nodU = ns >= NOD.at && ns < NOD.at + NOD.s ? Math.sin(Math.PI * (ns - NOD.at) / NOD.s) : 0;
const nod = this._to('roof.nod', NOD.a * nodU, 22, 1);
const acting = calm && ((x0 != null && !cc.answered) || nodOn);
const act = this._to('roof.act', acting ? 1 : 0, 12, 1);
this._workRate = 1 - act;
/* his work between acts (MAN.roofWork) on his own time (_workT), or at the round's second a tool asks for (_manWork);
   the page's self-checks' test offsets (_manMove) take the place of his own */
const mv = MAN.roofWork(this._manWork != null ? this._manWork : this._workT || 0, 1 - act);
mv.nod = nod;
if (this._manMove) Object.assign(mv, this._manMove);
/* (for the page's self-checks: which act plays on the roof, and how much of his work shows) */
this._actNow = Object.assign(this._actNow || {}, { roof: acting || act > 0.01 || Math.abs(nod) > 0.001 ? 'call' : null, work: Math.round(mv.k * 1000) / 1000, nod: Math.round(nod * 1000) / 1000 });
/* his light: from the sun's side as the street's rims take it (S.side: the edges that face it are lit), a little
   from above, so his lit side is the one the shadows fall away from and it turns with the day. Not from the sun's
   height: he leans forward, and a high sun would light his back while the street's edges on the sun's side are
   lit. Below half the sun's strength it gives way to the sun's place on the screen, as the rest of the street's
   sunless picture does. */
const sp = here(this._sunXY()), sl = Math.hypot(sp[0], sp[1] + 25) || 1;
const lx = S.q * -S.side + (1 - S.q) * sp[0] / sl, ly = S.q * -0.35 + (1 - S.q) * (sp[1] + 25) / sl, ll = Math.hypot(lx, ly) || 1;
return {
c: (b, sh, dp, a) => me._c(b, sh, dp, a), sd: (a) => me._shadow(a), rr: (cx, x, y, w, h, r) => me._rr(cx, x, y, w, h, r), poly: (cx, pts) => me._poly(cx, pts),
P: this._P, L: L, t: t, still: this._still(), light: [lx / ll, ly / ll],
/* his shadow on the roof falls the way the street's do */
cast: S.q > 0 ? S.q * Math.max(-5, Math.min(5, 3 * S.dir[0] * S.len)) + (1 - S.q) * Math.max(-4, Math.min(4, 1.4 + 0.9 * (L.shDir || 0))) : null,
call: { ring: cc ? cc.look : 0 },
/* what he does (see MAN.roofPose) */
move: mv
};
}

/* (pose, if given, is drawn instead of the one the film works out: a journey's kneeling-down, see _upPlace; it is then
   reported as the man standing's, film._manNow.up, beside the film's own pose this frame, film._manNow.aim) */
_roofGuy(ctx, t, T, pose) {
ctx.save();
ctx.translate(70, -150);
const o = this._roofO(t, T);
if (pose) o.pose = pose;
/* the sun on his cloth (see MAN's sunBand): his colour lifted toward the sun's, as strong as the street's rims are
   at this hour; none while he is small on the screen (under some 50 px tall, a band would be a scratch), whole
   from some 75 px, and smoothly between */
const S = this._sun, kk = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) / (this._dpr || 1);
const sz = Math.min(1, Math.max(0, (kk * MAN_TALL - 50) / 25)), a = BAND_A * (S.rim / RIM_A) * sz * sz * (3 - 2 * sz);
o.band = a > 0.01 ? { w: BAND_W, a: a, sun: this._L.sun, rgb: (b) => this._rgb(b, 0) } : null;
MAN.roof(ctx, o);
const p = pose || MAN.roofPose(o);
/* (his joints on the screen, CSS px, for the page's self-checks: read, not drawn; `chest` and `back` two points of
   his vest below his elbow, in front and behind, clear of his arms; `light` the way toward his light; `band` how
   strong the sun on his cloth is; `top` his cap's top) */
const M = ctx.getTransform(), d = this._dpr || 1, at = (s, q) => [p.Pv[0] + p.ux * s + p.fx * q, p.Pv[1] + p.uy * s + p.fy * q];
const scr = (q) => [Math.round((M.a * q[0] + M.c * q[1] + M.e) / d * 100) / 100, Math.round((M.b * q[0] + M.d * q[1] + M.f) / d * 100) / 100];
const r = { at: scr([0, 0]), k: Math.round(Math.hypot(M.a, M.b) / d * 1e4) / 1e4, head: scr(p.hc), neck: scr(p.Nb), pelvis: scr(p.Pv), knee: scr(p.Kn), ankle: scr(p.An), shoulder: scr(p.S), elbow: scr(p.E), hand: scr(p.G),
chest: scr(at(0.2, 3.6)), back: scr(at(0.2, -4.6)), light: o.light.map((v) => Math.round(v * 1e3) / 1e3), band: o.band ? Math.round(o.band.a * 1e3) / 1e3 : 0, top: scr(MAN.capTop(p))[1] };
if (!pose) this._manNow.roof = r;
else {
/* (every joint drawn, and the same joints of the film's own pose, a = this frame's aim) */
const J = ['Pv', 'Nb', 'Kn', 'An', 'Hp', 'S', 'Sf', 'Np', 'hc', 'G', 'W', 'E', 'Wf', 'Ef'], js = (q) => { const m = {}; for (const n of J) m[n] = scr(q[n]); return m; }, a = this._roofNow;
this._manNow.up = Object.assign(r, { pose: 'journey', view: 'kneel', where: 'roof', journey: this._manUp && this._manUp.name, hip: r.pelvis, joints: js(p), top: scr(MAN.capTop(p))[1] });
this._manNow.aim = a ? { joints: js(a) } : null;
}
ctx.restore();
}

/* THE MAN STANDING (see MAN.upPose), for tools only: nothing in the film sets _manUp, and while it is unset none of
   this is reached and the film draws what it always drew. A tool sets film._manUp to see him upright in the film's
   own picture and light, then settles a frame:
     { pose: 'walk', path: [[x, v], [x, v], ...], t, br }  walking along the ground from point to point (x across, v
       the ground's depth, see _gp; through depth, see _upTrack), t seconds into the walk (MAN.walkPlan's dur in all)
     { pose: 'walk', way, t, br }  the same along one of WAYS by its name
     { pose: 'door', br }  standing at the truck's door, his near hand on its handle
     { pose: 'ladder', rung, up, br }  on the ladder from behind, his lower foot on rung `rung` (0 the lowest), the
       foot a rung higher his right (up 1) or his left (up -1)
     { pose: 'cab', br }  seated in the cab, seen through its side window
   br his breath, -1 to 1. Where he stands and how he is turned, for the frame's camera: */
_upPlace() {
const q = this._manUp, G = this._G, br = q.br || 0, out = { pose: q.pose, fs: 1 };
const vT = LAWN + (G.yG - G.swT) / ROW, ROWY = (v) => (v <= LAWN ? G.swT * v / LAWN : G.swT + (v - LAWN) * ROW);
const kOf = (v) => (v <= LAWN ? 1 + (G.k - 1) * v / LAWN : G.k);
const way = q.pose === 'walk' ? (q.way ? WAYS[q.way] : q.path) : null;
if (way && (way.length > 2 || way[1][1] !== way[0][1])) {
Object.assign(out, this._upTrack(way, q.t || 0, br, kOf, ROWY));
out.where = out.v > vT - TRUCK_DEPTH / 2 ? 'front' : 'ground';
} else if (q.pose === 'walk') {
const path = q.path || [[-150, 286], [-60, 286]], v = path[0][1], x0 = path[0][0], D = Math.abs(path[1][0] - x0) || 1;
/* (his forward is -x of his units: a walk toward +x is drawn mirrored) */
out.fs = path[1][0] < x0 ? 1 : -1; out.k = kOf(v); out.o = [x0, ROWY(v)]; out.v = v;
out.plan = MAN.walkPlan(D); out.p = MAN.walkPose(out.plan, q.t || 0, br); out.where = 'ground';
} else if (q.pose === 'door') {
/* he stands on the road a little in front of the truck's side, behind its door, facing its front; the handle's
   middle (see _truck) in his units, from the ground under his near ankle */
const v = vT + 6, x0 = G.xF + 147;
out.k = G.k; out.o = [x0, ROWY(v)]; out.v = v; out.where = 'front';
out.touch = [G.xF + TRUCK_HANDLE[0] + TRUCK_HANDLE[2] / 2, G.yG + TRUCK_HANDLE[1] + TRUCK_HANDLE[3] / 2];
out.p = MAN.doorPose([out.touch[0] - x0, out.touch[1] - out.o[1]], br);
} else if (q.pose === 'ladder') {
/* the ladder's rails and rungs (LADDER), layer 1; his sole on a rung's top, half the rung's line above its middle */
const r = Math.max(0, Math.min(9, q.rung == null ? 3 : q.rung)), up = q.up || 1;
const L0 = { cx: (LADDER.rail[0] + LADDER.rail[1]) / 2, rail: LADDER.rail, rung: LADDER.rung0 - LADDER.step * r - 0.75, step: LADDER.step, up: up, br: br };
out.k = 1; out.o = [0, 0]; out.v = 8; out.p = MAN.ladderPose(L0); out.where = 'ground'; out.back = true;
/* (the rung under each foot, his left then his right: the higher foot's is a step up) */
out.touch = { rails: LADDER.rail, rungs: up > 0 ? [L0.rung, L0.rung - L0.step] : [L0.rung - L0.step, L0.rung] };
} else if (q.pose === 'journey') {
/* A JOURNEY (MAN.journey: 'ladder', 'door' or 'down') t seconds in, its kneeling aimed at the pose the film has worked
   out for its kneeling man this frame (this._roofNow; once he is off the roof, his plain kneeling pose). Seen from the
   side he walks or stands on the ground at depth 0 (where it is drawn at the house's own size, the ladder's); from
   behind he is on the ladder or the roof (layer 1); kneeling he is drawn by the street as its kneeling man is. A tool
   sets q.roofOff with it to take the film's kneeling man off the roof (see the street layer) */
const j = MAN.journey(q.name, q.t || 0, LADDER, KNEEL_AT, this._roofNow || null, br);
if (!j) return null;
out.journey = { name: q.name, view: j.view, part: j.part, dur: j.dur }; out.p = j.p;
/* (near a change of view he is narrowed about the middle of his joints, see TURN_IN) */
let near = Infinity;
for (const tu of j.turns || []) near = Math.min(near, Math.abs((q.t || 0) - tu));
if (near < TURN_IN.s && j.view === 'back') {
const a = 1 - near / TURN_IN.s;
let lo = Infinity, hi = -Infinity;
for (const k in j.p) { const v = j.p[k]; if (Array.isArray(v) && typeof v[0] === 'number') { if (v[0] < lo) lo = v[0]; if (v[0] > hi) hi = v[0]; } }
out.narrow = 1 - (1 - TURN_IN.w) * a * a * (3 - 2 * a); out.mid = (lo + hi) / 2;
}
if (j.view === 'side') {
out.fs = j.walk.fs; out.k = kOf(0); out.o = [j.walk.x0, ROWY(0)]; out.v = 0; out.plan = j.walk.plan; out.where = 'ground'; out.split = WALL_SPLIT;
} else if (j.view === 'back') {
/* (the line under each sole, if it stands on one: a rung's, the ground's or the roof's; null in the air) */
const lines = [0, KNEEL_AT[1] - 1];
for (let i = 0; i <= 10; i++) lines.push(LADDER.rung0 - LADDER.step * i - 0.75);
const on = (A) => { const y = A[1] + MAN.UP.sole; for (const l of lines) if (Math.abs(l - y) < 1e-6) return l; return null; };
out.k = 1; out.o = [0, 0]; out.v = 8; out.back = true; out.where = 'ground';
out.touch = { rails: LADDER.rail, rungs: [on(j.p.AL), on(j.p.AR)] };
} else { out.k = 1; out.o = [KNEEL_AT[0], KNEEL_AT[1]]; out.where = 'roof'; }
} else if (q.pose === 'cab') {
/* the driver's seat behind the side window, his hands on the wheel ahead of him (in the truck's units, see _truck) */
out.k = G.k; out.o = [G.xF + this._truckDx() + CAB_SEAT.hip[0], G.yG + CAB_SEAT.hip[1]]; out.where = 'cab'; out.seat = CAB_SEAT.hip;
out.p = MAN.seatPose([-21, -9], br);
} else return null;
return out;
}

/* A WALK THROUGH DEPTH, along path ([x, v] points, see _gp), t seconds in. He is solved as on one depth (MAN.walkPose:
   the same steps, feet and hips), along the path's length as the picture shows it (his units at the size the ground
   is drawn at there, in the first screen's pose, so a stride reads as one stride wherever it is taken). His hips go
   along the path and the upper body with them; each foot is put down on the ground at its own depth and drawn
   exactly where that ground is, turned to its slope as the picture shows it, so it stays where it was put as the
   camera moves; his knees bend to his feet, so his bones keep their length. He is drawn at the size of the ground
   under his hips. Seen from the side only, he faces the way he goes across the screen, and turns to face the other
   way in the frame his legs pass each other nearest to where the path turns back across the screen (his legs are
   then one over the other, and the foot he stands on turns on its heel). */
_upTrack(path, t, br, kOf, ROWY) {
const cam = this._cam, A = this._poseA || cam, key = JSON.stringify(path) + '|' + A.x + '|' + A.y;
const pic = (x, v) => [(x - A.x) * kOf(v), (ROWY(v) - A.y) * kOf(v)];
let c = this._upTrackC;
if (!c || c.key !== key) {
/* the path in fine steps, each step's length as the picture shows it, in his units at that depth; S, the length
   along at each of the path's points */
const xs = [], vs = [], ss = [], S = [0];
let sum = 0;
for (let i = 0; i + 1 < path.length; i++) {
const [x0, v0] = path[i], [x1, v1] = path[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, v1 - v0) / 2));
for (let j = i ? 1 : 0; j <= n; j++) {
const x = x0 + (x1 - x0) * j / n, v = v0 + (v1 - v0) * j / n;
if (xs.length) { const a = pic(xs[xs.length - 1], vs[vs.length - 1]), b = pic(x, v); sum += Math.hypot(b[0] - a[0], b[1] - a[1]) / kOf((v + vs[vs.length - 1]) / 2); }
xs.push(x); vs.push(v); ss.push(sum);
}
S.push(sum);
}
const w = MAN.walkPlan(sum), N = xs.length;
/* the way across the screen at s (-1 toward its left), and where it turns back */
const at = (s) => { let i = 1; while (i < N - 1 && ss[i] < s) i++; const u = (s - ss[i - 1]) / ((ss[i] - ss[i - 1]) || 1); return [xs[i - 1] + (xs[i] - xs[i - 1]) * u, vs[i - 1] + (vs[i] - vs[i - 1]) * u]; };
const across = (s) => { const a = at(Math.max(0, s - 2)), b = at(Math.min(sum, s + 2)); return Math.sign(pic(b[0], b[1])[0] - pic(a[0], a[1])[0]) || 1; };
/* the moments his ankles pass each other, each step (as he is solved on one depth) */
const passes = [], flips = [];
for (const r of w.prints) {
if (!isFinite(r.land)) continue;
let prev = null;
for (let tt = r.land - w.T; tt <= r.land; tt += 1 / 240) { const q = MAN.walkPose(w, tt, 0), dd = q.An[0] - q.Anf[0]; if (prev != null && Math.sign(dd) !== Math.sign(prev)) { passes.push(tt); break; } prev = dd; }
}
let d = across(Math.min(sum, 4));
for (let i = 1; i < N; i++) {
const e = across(ss[i]);
if (e === d) continue;
d = e;
let best = null;
for (const tp of passes) if (best == null || Math.abs(MAN.walkHip(w, tp) - ss[i]) < Math.abs(MAN.walkHip(w, best) - ss[i])) best = tp;
flips.push(best);
}
/* the ground's way at s (its [x, v] for each unit along), within the stretch of path s is on */
const dir = (s) => { let i = 0; while (i + 2 < S.length && s >= S[i + 1]) i++; const a = Math.max(S[i], s - 1), b = Math.min(S[i + 1], s + 1), p = at(a), q = at(b); return [(q[0] - p[0]) / ((b - a) || 1), (q[1] - p[1]) / ((b - a) || 1)]; };
/* each print's ground: a straight line through where it is put down, the way the path goes there, so the whole of a
   foot lies on one line even where the path bends under it; a foot that stands through his turn turns on its heel to
   the way of the next print */
const line = (gi, tt) => {
const p = w.prints[gi], d0 = dir(p.s), o = at(p.s), L0 = (s) => [o[0] + (s - p.s) * d0[0], o[1] + (s - p.s) * d0[1]];
if (!flips.some((tf) => tf > p.land && tf <= tt) || !w.prints[gi + 1]) return L0;
const sh = p.s - MAN.UP.heel[0], h = L0(sh), d1 = dir(w.prints[gi + 1].s);
return (s) => [h[0] + (s - sh) * d1[0], h[1] + (s - sh) * d1[1]];
};
/* how steep the path is on the screen over a stride round s (0 across it, 1 at REACH_SLANT or steeper), whichever way
   across it goes: a smooth measure, as its ends move along with s */
const ax = [0], ay = [];
for (let i = 0; i < N; i++) { const a = pic(xs[i], vs[i]); ay.push(a[1]); if (i) ax.push(ax[i - 1] + Math.abs(a[0] - pic(xs[i - 1], vs[i - 1])[0])); }
const lerp = (arr, s) => { s = Math.max(0, Math.min(sum, s)); let i = 1; while (i < N - 1 && ss[i] < s) i++; const u = (s - ss[i - 1]) / ((ss[i] - ss[i - 1]) || 1); return arr[i - 1] + (arr[i] - arr[i - 1]) * u; };
const steep = (s) => { const h = w.l / 2, dy = lerp(ay, s + h) - lerp(ay, s - h), dx = lerp(ax, s + h) - lerp(ax, s - h); return Math.min(1, Math.abs(Math.atan2(dy, dx || 1e-6)) / REACH_SLANT); };
c = this._upTrackC = { key, w, at, line, steep, d0: -across(Math.min(sum, 4)), flips, D: sum };
}
const w = c.w, X = -MAN.walkHip(w, t);
let fs = c.d0;
for (const tf of c.flips) if (t >= tf) fs = -fs;
const H = c.at(-X), kh = kOf(H[1]), Z = cam.z * kh, s0 = this._pt(kh, H[0], ROWY(H[1]));
/* a point of the ground ([x, v]) and a height over it: where it is drawn, in his own units around his hips; and a
   point of his at x along (his units, -x forward) and y high, over the path */
const fig = (g, hgt) => { const sc = this._pt(kOf(g[1]), g[0], ROWY(g[1]) - hgt); return [X + (sc[0] - s0[0]) / (fs * Z), (sc[1] - s0[1]) / Z]; };
const wj = (r) => { const g = c.at(-r[0]); return [g[0], g[1], -r[1]]; };
/* a line's slope round s as the picture shows it, + where the ground ahead is higher on the screen, whichever way
   across he faces */
const slope = (L, s) => { const a = pic(...L(s - SLOPE_SPAN)), b = pic(...L(s + SLOPE_SPAN)); return Math.atan2(a[1] - b[1], Math.abs(b[0] - a[0]) || 1e-6); };
/* each foot: set by its point on the ground (the heel or the ball it stands on) on its print's line, the boot round
   it turned to the line's slope: along a line the ground is drawn at its length along it, so the boot set from its
   heel is where it is set from its ball, and the foot does not jump as it rolls. A swinging foot goes from the line it
   left to the line it lands on. gnd: the ground each foot stands on, or is over while it swings, for its shadow */
const gnd = [];
const foot = (f, gy, j) => {
const P = w.prints, T = w.T;
let i = -1;
for (let k = 0; k < P.length; k++) if (P[k].foot === j && t >= P[k].land) i = k;
let nx = i + 1;
while (nx < P.length && P[nx].foot !== j) nx++;
let L, a, W, ar = null;
if (f.down) { L = c.line(i, t); a = slope(L, -f.on[0]); W = L(-f.on[0]); }
else {
const L1 = c.line(i, t), L2 = c.line(nx, t), u = Math.max(0, Math.min(1, (t - (P[nx].land - 0.8 * T)) / (0.8 * T))), e = u * u * (3 - 2 * u), s = -f.A[0];
/* (from the line it left to the line it lands on, by way of the path itself mid-swing, where it passes the foot he
   stands on, whose line runs through the path there) */
const p1 = L1(s), p2 = L2(s), pm = c.at(s), b = Math.sin(Math.PI * u);
W = [(p1[0] + (p2[0] - p1[0]) * e) * (1 - b) + pm[0] * b, (p1[1] + (p2[1] - p1[1]) * e) * (1 - b) + pm[1] * b]; a = slope(L1, s) + (slope(L2, s) - slope(L1, s)) * e; L = null;
/* (its height over the ground straight up mid-swing, as he turns there with his legs passing: tilted, it would jump
   from one side of him to the other) */
ar = a * (1 - b);
}
const Pf = f.down ? f.on : [f.A[0], gy], g = fig(W, -Pf[1]), dx = f.A[0] - Pf[0], dy = f.A[1] - Pf[1];
gnd[j] = { under: W, on: f.down ? [W[0], W[1], -Pf[1]] : null };
if (ar == null) ar = a;
return { A: [g[0] + dx * Math.cos(ar) - dy * Math.sin(ar), g[1] + dx * Math.sin(ar) + dy * Math.cos(ar)], th: f.th + a };
};
/* (on a slope as the picture shows it his back foot is drawn lower beside him than on the level: his legs stop
   further short of straight there, so his knees do not snap through as a leg straightens) */
const q = MAN.walkPose(w, t, br, foot, 0.1 + REACH_MORE * c.steep(-X));
return { fs, k: kh, o: [H[0] - fs * X, ROWY(H[1])], v: H[1], p: q, plan: w, wj, gnd, track: c };
}

/* his light: as the kneeling man's (see _roofO), from the sun's side and a little from above, giving way to the sun's
   place on the screen below half its strength; turned with him when he is drawn mirrored */
_upLight(u, at) {
const S = this._sun, sp = this._sunXY(), dx = sp[0] - at[0], dy = sp[1] - at[1], sl = Math.hypot(dx, dy) || 1;
let lx = S.q * -S.side + (1 - S.q) * dx / sl;
const ly = S.q * -0.35 + (1 - S.q) * dy / sl, ll = Math.hypot(lx, ly) || 1;
if (u.fs < 0) lx = -lx;
return [lx / ll, ly / ll];
}

/* the ground his shadow falls from, for _casters: his joints as [x, v, height], a little deep at the hips and
   shoulders */
_upCast() {
const u = this._upPlace();
if (!u || u.where === 'cab') return null;
/* (kneeling down at a journey's end: the kneeling man's shadow, from his outline, as on the roof before he climbs) */
if (u.where === 'roof') { const p = u.p, x0 = KNEEL_AT[0] + p.at[0], dx = this._sun.dir[0] * this._sun.len, dv = this._sun.dir[1] * this._sun.len;
return { who: 'man-up', foot: [[x0 + p.Kn[0], -2], [x0 + p.An[0] + 9, -2]], shade: this._hull(MAN.roofOutline(p, KNEEL_AT[0], -KNEEL_AT[1]).map((q) => [q[0] + q[2] * dx, q[1] + q[2] * dv])) }; }
/* (going in at the front door, see DOWN.fade: his shadow draws in to his feet as he goes) */
const fl = this._manUp.fade != null ? this._manUp.fade : 1;
const p = u.p, pts = [], X = (x) => u.o[0] + u.fs * (u.narrow ? u.mid + u.narrow * (x - u.mid) : x), h = (y) => Math.max(0, -y);
const js = u.back ? [p.AL, p.AR, p.KL, p.KR, p.HL, p.HR, p.SL, p.SR, [p.cx, MAN.upTop(p)]] : [p.An, p.Anf, p.Kn, p.Knf, p.Hj, p.S, p.Np, [p.Np[0], MAN.upTop(p)]];
if (u.wj) {
/* (walking through depth: each joint over the place on the path its own x along the walk lands on, so the shadow
   bends where the path does; the feet from the ground each one stands on, or is over while it swings) */
const raw = u.plan && MAN.walkPose(u.plan, (this._manUp.t || 0), this._manUp.br || 0), J = [raw.An, raw.Anf, raw.Kn, raw.Knf, raw.Hj, raw.S, raw.Np, [raw.Np[0], MAN.upTop(raw)]];
for (const j of J) { const g = u.wj(j); for (const dv of [-3, 3]) pts.push([g[0], g[1] + dv, h(j[1])]); }
const fo = u.gnd.map((g) => (g.on || g.under).slice(0, 2));
return { who: 'man-up', foot: fo, shade: this._hull(fo.concat(pts.map((r) => [r[0] + r[2] * this._sun.dir[0] * this._sun.len * fl, r[1] + r[2] * this._sun.dir[1] * this._sun.len * fl]))) };
}
for (const j of js) for (const dv of [-3, 3]) pts.push([X(j[0]), u.v + dv, u.back ? -j[1] : h(j[1])]);
const f = u.back ? [p.AL, p.AR] : [p.An, p.Anf];
return { who: 'man-up', foot: f.map((a) => [X(a[0]), u.v]), shade: this._hull(f.map((a) => [X(a[0]), u.v]).concat(pts.map((r) => [r[0] + r[2] * this._sun.dir[0] * this._sun.len * fl, r[1] + r[2] * this._sun.dir[1] * this._sun.len * fl]))) };
}

/* draws him where `where` is ('ground' among the street's things, 'front' over the truck, 'cab' in its window) and
   reports what is drawn of him in film._manNow.up (CSS px of the screen) for the tools and the page's checks */
_upDraw(ctx, where) {
const u = this._upPlace();
if (!u) return;
/* Seen from the side at the wall's foot (a journey's walk from the door to the ladder, his stand at its foot) he is
   between the wall and its row of shrubs, so the shrub on his way is drawn over him, while the ladder, drawn after the
   shrubs, is behind him. The two do not overlap on the screen: what of him is left of WALL_SPLIT (a line between that
   shrub and the ladder's left rail, where neither is drawn) is drawn before the shrubs ('wall'), the rest after the
   ladder ('ground'), each cut at that line on a whole device pixel. On a short phone the wall's foot meets the truck's
   cab roof on the screen, and drawn over the shrubs his boots ran along that roof. */
let cut = 0;
if (where === 'wall') { if (u.where !== 'ground' || u.split == null) return; cut = -1; } else if (u.where !== where) return; else if (u.split != null) cut = 1;
const G = this._G, d = this._dpr || 1, z = this._cam.z * u.k, p = u.p, S = this._sun;
let X = 0;
if (cut) {
const s0 = this._pt(u.k, u.o[0], u.o[1]), sx = this._pt(1, u.split, 0)[0];
let lo = Infinity, hi = -Infinity;
const nx = (x) => (u.narrow ? u.mid + u.narrow * (x - u.mid) : x);
for (const k in p) { const v = p[k]; if (Array.isArray(v) && typeof v[0] === 'number') { const x = s0[0] + u.fs * z * nx(v[0]); if (x < lo) lo = x; if (x > hi) hi = x; } }
/* (his outline reaches past his joints by a boot's toe and his cloth: 8 of his units) */
lo -= 8 * z; hi += 8 * z;
if (hi <= sx) { if (cut > 0) return; cut = 0; } else if (lo >= sx) { if (cut < 0) return; cut = 0; }
X = Math.round(sx * d);
}
/* (a man walking is a moment playing: drawn every frame while the clock runs, not at the slower pace of what only
   lives by itself) */
/* (a walk played to its end leaves him standing: nothing moves any more) */
if (((u.pose === 'walk' && !(u.plan && (this._manUp.t || 0) >= u.plan.dur)) || (u.journey && (this._manUp.t || 0) < u.journey.dur)) && !this._still()) this._moving = true;
ctx.save();
if (cut) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); if (cut < 0) ctx.rect(-1e4, -1e4, X + 1e4, 3e4); else ctx.rect(X, -1e4, 3e4, 3e4); ctx.clip(); }
/* (going in at the front door, see DOWN.fade: drawn fainter to nothing) */
const fade = this._manUp.fade;
if (fade != null && fade < 1) ctx.globalAlpha = fade;
const alpha = ctx.globalAlpha;
if (where === 'cab') {
/* behind the side window: cut to the glass, then the glass laid back over him, as the film dims what is behind it */
this._layer(ctx, G.k); ctx.translate(G.xF + this._truckDx(), G.yG + ((this._driveNow && this._driveNow.rock) || 0) / (this._cam.z * G.k));
this._poly(ctx, CAB_GLASS); ctx.clip();
ctx.translate(u.seat[0], u.seat[1]);
} else {
const s = this._pt(u.k, u.o[0], u.o[1]);
ctx.setTransform(u.fs * z * d, 0, 0, z * d, s[0] * d, s[1] * d);
/* (turning, see TURN_IN) */
if (u.narrow) { ctx.translate(u.mid, 0); ctx.scale(u.narrow, 1); ctx.translate(-u.mid, 0); }
}
const M = ctx.getTransform(), scr = (r) => [Math.round((M.a * r[0] + M.c * r[1] + M.e) / d * 100) / 100, Math.round((M.b * r[0] + M.d * r[1] + M.f) / d * 100) / 100];
const top = MAN.upTop(p), mid = u.back ? [p.cx, p.ys + 10] : [p.Pv[0], (p.Pv[1] + p.Nb[1]) / 2];
/* (tall sets how strongly the sun lies on his cloth, as it was set when he was first drawn: in the side views it counts
   one sole more than he is tall, and the band is tuned to that; his true height, cap to ground, is `height` below) */
const tall = (u.back ? Math.max(p.AL[1], p.AR[1]) + MAN.UP.sole : MAN.UP.sole) - top;
const ground = u.back ? Math.max(p.AL[1], p.AR[1]) + MAN.UP.sole : u.pose === 'cab' ? CAB_SEAT.floor - CAB_SEAT.hip[1] : 0;
/* the sun on his cloth (see _roofGuy), by his height on the screen */
const kk = Math.abs(M.a) / d, sz = Math.min(1, Math.max(0, (kk * tall - 50) / 25)), ba = BAND_A * (S.rim / RIM_A) * sz * sz * (3 - 2 * sz);
const o = {
c: (b, sh, dp, a) => this._c(b, sh, dp, a), sd: (a) => this._shadow(a), rr: (cx, x, y, w, h, r) => this._rr(cx, x, y, w, h, r), poly: (cx, pts) => this._poly(cx, pts),
P: this._P, L: this._L, still: this._still(), light: this._upLight(u, scr(mid)), pose: p,
band: ba > 0.01 && where !== 'cab' ? { w: BAND_W, a: ba, sun: this._L.sun, rgb: (b) => this._rgb(b, 0) } : null,
feet: u.back ? null : p.feet ? p.feet.map((f) => (f.down ? 1 : 0)) : [1, 1],
/* at the door, the door's handle laid again over his fingers (as _truck draws it, in the truck's units from G.xF) */
grip: u.pose === 'door' ? (cx) => { cx.fillStyle = this._c(this._P.bumper, 0.2); this._rr(cx, G.xF + TRUCK_HANDLE[0] - u.o[0], G.yG + TRUCK_HANDLE[1] - u.o[1], TRUCK_HANDLE[2], TRUCK_HANDLE[3], TRUCK_HANDLE[4]); cx.fill(); } : null
};
if (u.back) { o.flip = o.light[0] > 0; MAN.upBack(ctx, o); } else MAN.upSide(ctx, o);
if (where === 'cab') { ctx.globalAlpha = 0.55; ctx.fillStyle = this._cabTint(); ctx.translate(-u.seat[0], -u.seat[1]); this._poly(ctx, CAB_GLASS); ctx.fill(); ctx.globalAlpha = 1; }
/* (what is drawn of him: his height in px, his joints, where his feet and hands are against what they stand on and
   hold, each as drawn and as the ground or the thing is drawn) */
const r = { pose: u.pose, where: u.where, k: Math.round(kk * 1e4) / 1e4, top: scr([u.back ? p.cx : p.Np[0], top])[1], tall: Math.round(kk * tall * 100) / 100, height: Math.round(kk * (ground - top) * 100) / 100, light: o.light.map((v) => Math.round(v * 1e3) / 1e3), band: o.band ? Math.round(o.band.a * 1e3) / 1e3 : 0 };
if (u.back) {
Object.assign(r, { hip: scr(p.Pv), handL: scr(p.WL), handR: scr(p.WR), footL: scr([p.AL[0], p.AL[1] + MAN.UP.sole]), footR: scr([p.AR[0], p.AR[1] + MAN.UP.sole]),
rails: u.touch.rails.map((x) => this._pt(1, x, 0)[0]), rungs: u.touch.rungs.map((y) => (y == null ? null : this._pt(1, 0, y)[1])), hold: p.hold || [true, true] });
} else {
Object.assign(r, { hip: scr(p.Hj), head: scr(p.hc), shoulder: scr(p.S), hand: scr(p.W), handF: scr(p.Wf), knee: scr(p.Kn), ankle: scr(p.An) });
/* (walking through depth: the far leg's hip, knee and ankle as well, which way he faces, and the depth under his hips) */
if (u.wj) Object.assign(r, { hipF: scr(p.Hf), ankleF: scr(p.Anf), kneeF: scr(p.Knf), fs: u.fs, v: Math.round(u.v * 100) / 100 });
if (p.feet) r.feet = p.feet.map((f, i) => ({ down: f.down, piv: f.piv, at: f.down ? scr(MAN.bootPt(i ? p.Anf : p.An, i ? p.thf : p.th, f.piv === 'ball' ? MAN.UP.ball : MAN.UP.heel)) : null,
ground: f.down ? (u.gnd ? this._gp(...u.gnd[i].on) : this._gp(u.o[0] + u.fs * f.on[0], u.v, -f.on[1])) : null,
on: f.down && u.gnd ? u.gnd[i].on.map((x) => Math.round(x * 1e3) / 1e3) : undefined }));
/* (seated, his boots stand on the cab's floor; standing, on the street's ground at his depth) */
else r.feet = [[p.An, p.th, 0], [p.Anf, p.thf, MAN.UP.farHip[1]]].map((a) => { const h = MAN.bootPt(a[0], a[1], MAN.UP.heel);
return { down: true, at: scr(h), ground: u.pose === 'cab' ? this._pt(G.k, G.xF + CAB_SEAT.hip[0] + h[0], G.yG + CAB_SEAT.floor + a[2]) : this._gp(u.o[0] + u.fs * h[0], u.v, -a[2]) }; });
if (u.pose === 'door') {
/* (where his fingers are, 4.4 along his hand from the wrist, against the handle's middle) */
const hl = Math.hypot(p.W[0] - p.E[0], p.W[1] - p.E[1]) || 1;
r.handle = this._pt(G.k, u.touch[0], u.touch[1]); r.fingers = scr([p.W[0] + (p.W[0] - p.E[0]) / hl * 4.4, p.W[1] + (p.W[1] - p.E[1]) / hl * 4.4]);
}
if (u.pose === 'cab') r.seat = scr([0, 0]);
}
if (u.journey) Object.assign(r, { journey: u.journey.name, view: u.journey.view, part: u.journey.part });
r.alpha = Math.round(alpha * 1e3) / 1e3;
this._manNow.up = r;
ctx.restore();
}

/* The camera's breath on the pose c at the life time lt (see _world), hand as much of it as plays. */
_breathe(c, lt, hand) {
return { x: c.x + hand * 3 * Math.sin(lt * 1.03) / c.z, y: c.y + hand * 1.8 * Math.sin(lt * 0.76 + 1) / c.z, z: c.z * (1 + hand * 0.0025 * Math.sin(lt * 0.64)) };
}

/* Where the near plane's things stand, in its units (see NEAR_K): the mailbox from the first screen's pose A as the
   camera stands there at rest (its breath at the life time 0, which is not nothing, and is the stills' too), the
   post from the camera's path in the middle of the travel along the truck (its height in half units, so that its
   bitmaps are the same ones while the page's layout is). */
_nearPlace(W, H, A) {
const G = this._G, ck = this._ckAt, k = NEAR_K;
const A0 = this._breathe(A, 0, 1);
let mx = MAILBOX[0] * W;
/* (wide: the scroll pill stands where a phone's mailbox would, in the words' bottom left corner, and neither it nor
   the words move: the mailbox stands along the street to the left of the pill, 6 px clear of it, cut by the window's
   edge where the window is large) */
if (this._isWide && this._hintWL != null) mx = Math.min(mx, this._hintWL - 6 - MAIL_BOX[2] * A0.z * k);
const mail = { x: A0.x + (mx - W / 2) / (A0.z * k), y: A0.y + (H / 2 - MAILBOX[1]) / (A0.z * k) };
const Pm = ck ? this._camPath((ck.go + ck.office) / 2) : null;
let post = null;
if (Pm) {
const row = (y) => H / 2 + (y - Pm.y) * Pm.z * G.k, belt = row(G.yG - 58.5), un = (s) => Pm.y + (s - H / 2) / (Pm.z * k);
const y = un(row(G.yG) + POST[1]), h = Math.round((y - un(belt + POST[0] * (H - belt))) * 2) / 2;
post = { x: Pm.x, y: y, top: y - h };
/* (a wide picture can be wider than the camera's travel carries the near plane across it, and the post would then
   stand in the picture at the travel's two rests: there it stands only where the travel brings it in past one
   edge and takes it out past the other. Kept per layout, as this runs each frame) */
if (this._isWide) {
const key = W + ':' + H + ':' + ck.go + ':' + ck.office;
if (this._postKey !== key) {
const Pg = this._camPath(ck.go), Po = this._camPath(ck.office), m = 6;
this._postKey = key; this._postFits = W / 2 + (Pm.x - Pg.x) * Pg.z * k >= W + m * Pg.z * k && W / 2 + (Pm.x - Po.x) * Po.z * k <= -m * Po.z * k;
}
if (!this._postFits) post = null;
}
}
return { mail: mail, post: post };
}

/* Which of the near plane's things are in the picture this frame: the mailbox wherever its box is on the screen; the
   post only while the camera travels along the truck, from the cab to the tailgate (after the call's put-away, before
   the office's first moment: no card of the film is up then), and never in the attic. In the stills, the travel's
   stretch of the film's time. */
_nearSee(W, H, T) {
const N = this._nearAt, Hc = this._Hc || H, z = this._cam.z * NEAR_K, ck = this._ckAt, S = this._camS;
const on = (q, b) => { const p = this._pt(NEAR_K, q.x, q.y); return p[0] + b[2] * z > 0 && p[0] + b[0] * z < W && p[1] + b[3] * z > 0 && p[1] + b[1] * z < Hc; };
/* (and, while things play, never while a card of the call or of the office is up, as the street's camera waits for
   them: on a quick scroll back the call's cards come up while the camera is still out along the truck. That is known
   from the frame before, so when the cards have just gone, one more frame is drawn to bring the post back: see
   _draw. Where everything is in its finished place, the frame before may be another place's: there the camera
   stands at the place itself, and that keeps the post out of the picture while a card is up) */
const travel0 = !!ck && T < 3.6 && !this._way && (this._still() ? T >= 2.06 && T <= 2.55 : !!S && S.lead >= ck.go && S.lead <= ck.office);
const held = !this._snap && (this._callUpWas || this._deskUpWas), travel = travel0 && !held;
this._nearHeld = travel0 && held;
/* (the mailbox keeps to the left of the picture, MAIL_LEFT of its width: it is gone before its right edge would pass
   that, as the camera comes back out of the attic, and seen whole only a little short of it. During the opening its
   place is judged as the camera would stand without the settle, which starts with the mailbox further right: so it
   is in the picture from the first frame and slides with its plane. That only where its box at the settle's start
   keeps below the first screen's words and left of the hint; on a screen too short for that it waits for the
   settle as before.
   Where the mailbox at the first screen's rest stands clear of the words and the hint (calm), its place there is
   judged without the camera's breath too, so a thing that stands still does not fade and come back as the camera
   breathes. That gives way to the camera as drawn over the first 140 px of scroll (as the hint fades), so further
   down the page the fade is as it was; while it holds, the ramp ends short of MAIL_LEFT by as far as the breath can
   carry the mailbox, so its right edge as drawn still never passes MAIL_LEFT) */
let calm = false, early = false;
if (N && N.mail) {
const A0 = this._breathe(this._poseA || this._cam, 0, 1), zA = A0.z * NEAR_K, hl = this._hintL == null ? Infinity : this._hintL;
calm = (this._Hh / 2 + (N.mail.y - A0.y) * zA) + MAIL_BOX[1] * zA >= (this._heroB0 || 0) + 4 && (W / 2 + (N.mail.x - A0.x) * zA) + MAIL_BOX[2] * zA <= hl - 4;
if (this._camRest) {
if (this._mailOpen0 !== this._open0) {
const p = this._pt(NEAR_K, N.mail.x, N.mail.y);
this._mailOpen0 = this._open0;
this._mailEarly = p[1] + MAIL_BOX[1] * z >= (this._heroY || 0) + 4 && p[0] + MAIL_BOX[2] * z <= hl - 4;
}
early = this._mailEarly;
}
}
const w = calm ? 1 - this._ramp(0, 140, (this._heroB0 || 0) - (this._heroY || 0)) : 0;
let c0 = this._camRest || this._cam;
if (w > 0 && this._camBare) { const b = this._camBare; c0 = { x: c0.x + (b.x - c0.x) * w, y: c0.y + (b.y - c0.y) * w, z: c0.z + (b.z - c0.z) * w }; }
if (this._camRest && !early) { const e = this._settleE; c0 = { x: c0.x - OPEN.left * e, y: c0.y, z: c0.z / (1 + OPEN.wide * e) }; }
const z0 = c0.z * NEAR_K, B = w * Math.min(0.02 * W, (this._hand || 0) * (3 * NEAR_K + 0.003 * W));
const mx = N && N.mail ? this._W / 2 + (N.mail.x - c0.x) * z0 + MAIL_BOX[2] * z0 : 0, ma = this._ramp(MAIL_LEFT * W - B, (MAIL_LEFT - 0.025) * W, mx);
const see = { mail: N && N.mail && ma > 0 && on(N.mail, MAIL_BOX) ? N.mail : null, mailA: ma, post: N && N.post && travel && on(N.post, [-6, N.post.top - N.post.y - 4, 6, 3]) ? N.post : null };
return (this._nearSeen = see);
}

/* The post's colour, as _nearArt fills its body, in the light of the hour (for the page's ground, see _groundAt). */
_postCol() { return this._rgb(this._P.fence, 0.3); }

/* The near plane's things, drawn in their own units from their foot (x the post's height): the mailbox in its tuft
   of grass, on its post, with its rounded top, its door's seam and its flag; the post, plain, with its cap and a
   reflector. Into their bitmaps only (see _planeBmps), in the light of one key. */
_nearArt(x, who, h) {
const P = this._P, c = (b, sh, dp, a) => this._c(b, sh, dp, a);
if (who === 'mail') {
x.fillStyle = c(P.lawnB, 0.4); x.beginPath(); x.ellipse(0, 1, 16, 4.5, 0, 0, 6.2832); x.fill();
x.fillStyle = c(P.lawnA, 0.2); x.beginPath();
for (const q of [[-13, 7], [-9, 10], [-5, 8], [3, 9], [7, 11], [12, 7]]) { x.moveTo(q[0] - 1.6, 1); x.lineTo(q[0], 1 - q[1]); x.lineTo(q[0] + 1.6, 1); }
x.fill();
x.fillStyle = c(P.fence, 0.35); x.fillRect(-2.4, -35, 4.8, 36);
x.fillStyle = c(P.shutter, 0.1); x.beginPath(); x.moveTo(-12, -34); x.lineTo(-12, -41); x.quadraticCurveTo(-12, -46, -7, -46); x.lineTo(7, -46); x.quadraticCurveTo(12, -46, 12, -41); x.lineTo(12, -34); x.closePath(); x.fill();
x.fillStyle = c(P.shutter, 0.5); x.fillRect(-12, -36, 24, 2);
x.fillStyle = c(P.metalD, 0.2); x.fillRect(-11, -45, 1.2, 10);
x.fillStyle = c([196, 66, 52], 0.15); x.fillRect(8.5, -51, 1.6, 12); x.fillRect(8.5, -51, 5.5, 4);
} else {
x.fillStyle = c(P.fence, 0.3); x.fillRect(-4.5, -h, 9, h + 3);
x.fillStyle = c(P.fence, 0.05); x.beginPath(); x.moveTo(-4.5, -h); x.lineTo(-3, -h - 3); x.lineTo(3, -h - 3); x.lineTo(4.5, -h); x.closePath(); x.fill();
x.fillStyle = c([214, 140, 60], 0.1); x.fillRect(-2, -h + 4, 4, 7);
}
}

/* The far plane's skyline, in its units (see SKYLINE): the band of far houses with their roofs, their windows lit as
   the house's are, and the far trees over them; paler and bluer than anything in front, as far things are: the
   hour's haze laid thick on them and a little of the sky's top. */
_skyArt(x) {
const L = this._L, P = this._P, mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const far = (b, sh) => this._rgba(mix(mix(this._rgb(b, sh), L.haze, Math.min(0.8, 0.25 + 1.3 * L.hazeAmt)), L.top, 0.22));
x.fillStyle = far(P.siding, 0.3); x.fillRect(SKY_X[0], SKY_BAND, SKY_X[1] - SKY_X[0], 14 - SKY_BAND);
x.fillStyle = far(P.roof, 0.2); x.beginPath();
for (const r of SKYLINE.roofs) { x.moveTo(r[0], SKY_BAND + 1); x.lineTo(r[0], r[2]); x.lineTo((r[0] + r[1]) / 2, r[3]); x.lineTo(r[1], r[2]); x.lineTo(r[1], SKY_BAND + 1); x.closePath(); }
x.fill();
if (L.win > 0.02) { x.fillStyle = 'rgba(255,200,120,' + (0.55 * L.win).toFixed(3) + ')'; for (const r of SKYLINE.roofs) x.fillRect((r[0] + r[1]) / 2 - 7, r[2] + 6, 5, 4); }
x.fillStyle = far(P.treeA, 0.3); x.beginPath();
for (const t of SKYLINE.trees) { const r = t[2]; x.moveTo(t[0] + r, t[1] + r); x.arc(t[0], t[1] + r, r, 0, 6.2832); x.rect(t[0] - 0.7 * r, t[1] + r, 1.4 * r, SKY_BAND - t[1] - r + 2); }
x.fill();
}

/* The small kept bitmaps of the planes: for each thing (the mailbox, the post of height h, the skyline) one per hour
   of _pkeys, at a third of the size it has on the screen where it is seen close (the skyline's at most 1600 px wide), all
   made at once the first time the thing is drawn, and again only for another width or pixel density. */
_planeBmps(who, h) {
const W = this._W, d = this._dpr, id = W + '|' + d, M = this._planes || (this._planes = { id: null, m: new Map() });
if (M.id !== id || M.m.size > 6) { M.id = id; M.m.clear(); }
const key = who + '|' + h;
let list = M.m.get(key);
if (list) return list;
let s, b;
if (who === 'sky') { s = Math.min(W / 268 * SKY_K / 3 * d, 1600 / (SKY_X[1] - SKY_X[0])); b = [SKY_X[0], -250, SKY_X[1], 12]; }
else { s = (who === 'mail' ? W / 620 : W / 268) * NEAR_K / 3 * d; b = who === 'mail' ? MAIL_BOX : [-6, -h - 4, 6, 3]; }
const was = this._L;
list = [];
for (const k of this._pkeys) {
const c = doc.createElement('canvas');
c.width = Math.ceil((b[2] - b[0]) * s) + 2; c.height = Math.ceil((b[3] - b[1]) * s) + 2;
const x = c.getContext('2d');
x.setTransform(s, 0, 0, s, 1 - b[0] * s, 1 - b[1] * s);
this._L = this._lightAt(k.d);
if (who === 'sky') this._skyArt(x); else this._nearArt(x, who, h);
c.b = b; c.s = s; list.push(c);
}
this._L = was;
this._planeMade = (this._planeMade || 0) + list.length;
M.m.set(key, list);
return list;
}

/* A plane's bitmaps laid on with their art's origin at the screen point (X, Y), zk px of the screen to its unit:
   the light key before the hour at strength a, and the one after it over it as far as the hour has gone toward it. */
_planeLay(ctx, list, X, Y, zk, a) {
const ks = this._pkeys, dl = this._dNow || 0;
let i = 0;
while (i < ks.length - 2 && dl > ks[i + 1].d) i++;
const u = Math.max(0, Math.min(1, (dl - ks[i].d) / (ks[i + 1].d - ks[i].d)));
this._screen(ctx);
for (const q of [[i, a], [i + 1, a * u]]) {
if (!(q[1] > 0.004)) continue;
const c = list[q[0]];
ctx.globalAlpha = q[1];
ctx.drawImage(c, X + (c.b[0] - 1 / c.s) * zk, Y + (c.b[1] - 1 / c.s) * zk, c.width * zk / c.s, c.height * zk / c.s);
}
ctx.globalAlpha = 1;
}

/* The far plane (see SKY_K), first of the street: drawn as paths, and as the camera comes close to the truck laid
   over with its bitmaps until only they are seen. */
_skyline(ctx, W) {
const soft = this._ramp(SKY_SOFT[0], SKY_SOFT[1], this._cam.z / (W / 620));
if (soft < 1) { this._layer(ctx, SKY_K); this._skyArt(ctx); }
const o = this._pt(SKY_K, 0, 0);
if (soft > 0) this._planeLay(ctx, this._planeBmps('sky', 0), o[0], o[1], this._cam.z * SKY_K, soft);
/* the far houses' lamps, lit one by one at night (this._panes, see _lights): over the panes of the art, which only
   give back the sky, drawn live, so they light apart and none is baked into the planes' bitmaps */
const pn = this._panes;
if (pn && pn.some((v) => v > 0.004)) {
this._layer(ctx, SKY_K);
for (let j = 0; j < pn.length; j++) { if (!(pn[j] > 0.004)) continue; const r = SKYLINE.roofs[j]; ctx.fillStyle = 'rgba(255,206,130,' + (0.85 * pn[j]).toFixed(3) + ')'; ctx.fillRect((r[0] + r[1]) / 2 - 7, r[2] + 6, 5, 4); }
}
/* (for the checks: how far it is laid from its bitmaps, and where its origin stands on the screen) */
this._skyNow = { soft: soft, x: o[0], y: o[1] };
}

/* The near plane (see NEAR_K), last of the street, over the truck: the shadows of its things on their ground (see
   _casters), the things from their bitmaps, and their edges toward the sun (wider than the street's, as soft as they
   are). Where they are, for the checks and the page's ground: this._nearNow (px of the screen). */
_near(ctx) {
const see = this._nearSeen, now = this._nearNow = { mail: null, post: null };
if (!see || !(see.mail || see.post)) return;
const z = this._cam.z * NEAR_K, S = this._sun, sL = Math.max(0, S.side), sR = Math.max(0, -S.side), edges = [];
this._screen(ctx);
for (const w of ['mailbox', 'post']) this._shade(ctx, this._shadowsNow.filter((q) => q.near && q.who === w).map((q) => q.poly), w === 'mailbox' ? see.mailA : 1);
if (see.mail) {
const m = see.mail, p = this._pt(NEAR_K, m.x, m.y);
this._planeLay(ctx, this._planeBmps('mail', 0), p[0], p[1], z, see.mailA);
now.mail = [p[0] + MAIL_BOX[0] * z, p[1] + MAIL_BOX[1] * z, p[0] + MAIL_BOX[2] * z, p[1] + MAIL_BOX[3] * z]; now.mailFoot = p[1];
const a = see.mailA;
edges.push([a, [m.x - 12, m.y - 41], [m.x - 10.5, m.y - 44.6], [m.x - 7, m.y - 46], [m.x + 7, m.y - 46], [m.x + 10.5, m.y - 44.6], [m.x + 12, m.y - 41]], [a * sL, [m.x - 12, m.y - 34], [m.x - 12, m.y - 41]], [a * sR, [m.x + 12, m.y - 34], [m.x + 12, m.y - 41]]);
}
if (see.post) {
const q = see.post, h = q.y - q.top, list = this._planeBmps('post', h), p = this._pt(NEAR_K, q.x, q.y), t = this._pt(NEAR_K, q.x, q.top - 3);
this._planeLay(ctx, list, p[0], p[1], z, 1);
now.post = { cx: p[0], hw: 4.5 * z, foot: p[1], soft: 2 * z / list[0].s, box: [p[0] - 4.5 * z, t[1], p[0] + 4.5 * z, p[1]] };
edges.push([1, [q.x - 3, q.top - 3], [q.x + 3, q.top - 3]], [sL, [q.x - 4.5, q.top], [q.x - 4.5, q.y]], [sR, [q.x + 4.5, q.top], [q.x + 4.5, q.y]]);
}
this._layer(ctx, NEAR_K);
this._rim(ctx, NEAR_K / 2, edges);
}

/* The road's rows on the screen in this frame's pose (see ROAD_K): the centre line's [l0, l1], the near kerb's
   [k0, k1], and where the verge begins (vt). The kerb and the verge never rise into the composed picture (H): where
   the kerb would come above its bottom, it lies just under it. */
_roadRows(H) {
const row = (k) => this._pt(k, 0, this._G.yG)[1];
let k0 = row(ROAD_K), k1 = row(ROAD_K + KERB);
if (k0 < H) { k1 = H + k1 - k0; k0 = H; }
return { l0: row(LINE_K - 0.006), l1: row(LINE_K + 0.006), k0: k0, k1: k1, vt: k1 };
}
_dashCol() { return [227, 217, 176]; }

/* The road in front of the truck: the centre line's dashes, the near kerb and the verge (see ROAD_K), in the light of
   the hour. Drawn over the street's fill and under everything standing on it. */
_road(ctx, W, H) {
const P = this._P, cam = this._cam, Hc = this._Hc || H, R = this._roadRows(H), me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
this._screen(ctx);
if (R.l0 < Hc) {
const s = cam.z * LINE_K, x0 = cam.x - W / 2 / s, x1 = cam.x + W / 2 / s;
ctx.fillStyle = c(this._dashCol(), 0.12);
for (let x = Math.floor(x0 / DASH[1]) * DASH[1]; x < x1; x += DASH[1]) ctx.fillRect(this._pt(LINE_K, x, 0)[0], R.l0, DASH[0] * s, R.l1 - R.l0);
}
if (R.k0 < Hc) {
ctx.fillStyle = c(P.curbTop, 0.15); ctx.fillRect(0, R.k0, W, R.k1 - R.k0 + 0.5);
ctx.fillStyle = c(P.lawnB, 0.35); ctx.fillRect(0, R.vt, W, Hc - R.vt + 2);
/* (its edge along the kerb catches the light) */
ctx.fillStyle = c(P.lawnA, 0.1); ctx.fillRect(0, R.vt, W, 1.5);
}
}

/* What the street shows at the screen point (x, y) in its bottom rows, as [r, g, b] and whether it is the ground
   (which a cast shadow darkens): the near plane's post (laid over everything, its soft edge as a share of its
   colour), a wheel of the truck, the verge, the kerb, a dash of the centre line, or the road. For the page's ground
   under the film (see _groundCol). */
_groundAt(x, y) {
const NP = this._nearNow && this._nearNow.post;
if (NP && y < NP.foot) {
const cov = Math.max(0, Math.min(1, (NP.hw - Math.abs(x - NP.cx)) / NP.soft + 0.5));
if (cov > 0) {
const under = this._groundAt0(x, y), col = this._postCol();
return [under[0].map((v, i) => v + (col[i] - v) * cov), cov < 0.5 && under[1], cov >= 0.5];
}
}
return this._groundAt0(x, y);
}
_groundAt0(x, y) {
const P = this._P, G = this._G, cam = this._cam, W = this._W, H = this._Hh, R = this._roadRows(H);
const z = cam.z * G.k, lx = cam.x + (x - W / 2) / z - G.xF - this._truckDx(), ly = cam.y + (y - H / 2) / z - G.yG;
/* (once the truck has left, the kerb is empty: none of what it carries) */
if (!(this._driveNow && this._driveNow.gone)) {
for (const wx of [52, 232]) {
const d = Math.hypot(lx - wx, ly + 19);
if (d < 11.5) return [this._rgb(P.rim), false];
if (d < 19) return [this._rgb(P.tire), false];
if (d < 24.5) return [this._rgb(P.box, 0.3), false];
}
/* (the truck's body, its colour down its side as _truck lays it, and its tailgate) */
const top = lx < 13 ? -38 : lx < 74 ? -52 : lx < 182 ? -93 : -58;
if (lx >= 1 && lx < 300 && ly >= top && ly < (lx < 258 ? -16 : -18)) {
const fr = this._sun.front, u = (ly + 93) / 77, sh = u < 0.55 ? fr + 0.08 * u / 0.55 : 0.08 + fr + (0.52 - 0.6 * fr) * (u - 0.55) / 0.45;
return [this._rgb(P.truck, sh), false];
}
if (lx >= 298 && lx < 340 && ly >= -57 && ly < -45.4) return [this._rgb(P.truck, ly < -50 ? 0.12 : 0.75), false];
/* (the office on the tailgate, as _truck lays it: the coffee, and the tablet with its screen as lit as it is drawn;
   the evening's lower pose on a short window brings them into the rows the page's ground is taken from) */
if (lx >= 300.5 && lx < 307.5 && ly >= -67 && ly < -65) return [this._rgb(P.bumper), false];
if (lx >= 301 && lx < 307 && ly >= -65.6 && ly < -56.8) return [this._rgb(P.trim), false];
if (lx >= 310 && lx < 336 && ly >= -78.7 && ly < -54.5) {
const B = [23, 25, 29], lit = this._tabLit == null ? 0.45 : this._tabLit;
/* (the screen: its glass as lit, and over it the calendar as lit, taken at the calendar's mean colour, 207, 192, 189,
   which makes the screen's mean as drawn, 153, 152, 157 at the evening's 0.45) */
if (this._inPoly([[312, -58], [331.4, -56.6], [333.8, -75], [314.4, -76.4]], [lx, ly])) return [B.map((v, i) => { const g = v + ([214, 234, 255][i] - v) * lit; return g + ([207, 192, 189][i] - g) * lit; }), false];
if (this._inPoly([[310, -56.2], [333, -54.5], [336, -77], [313, -78.7]], [lx, ly])) return [B, false];
}
}
if (y >= R.vt) return [this._rgb(y < R.vt + 1.5 ? P.lawnA : P.lawnB, y < R.vt + 1.5 ? 0.1 : 0.35), true];
if (y >= R.k0) return [this._rgb(P.curbTop, 0.15), true];
/* (the centre line is a few rows high: a point stands for the eight rows around it, so a dash counts for as much of
   them as it covers) */
const hb = 4 / (this._dpr || 1), cov = Math.max(0, Math.min(y + hb, R.l1) - Math.max(y - hb, R.l0)) / (2 * hb);
let dash = 0;
if (cov > 0) {
const s = cam.z * LINE_K, wx = cam.x + (x - W / 2) / s, q = wx - Math.floor(wx / DASH[1]) * DASH[1];
if (q < DASH[0]) dash = cov;
}
if (dash > 0) { const r = this._groundAt0(x, y < R.l0 ? R.l0 - hb - 1 : R.l1 + hb + 1); return [r[0].map((v, i) => v + (this._rgb(this._dashCol(), 0.12)[i] - v) * dash), true]; }
/* (above the street, where a short screen shows it: the kerb's face and top, the sidewalk, the lawn, as the street's
   fills lay them) */
const y1 = this._pt(1, 0, 0)[1], y2 = this._pt(G.k, 0, G.swT)[1], y3 = this._pt(G.k, 0, G.swB)[1], y4 = this._pt(G.k, 0, G.curb)[1];
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
if (y >= y4) return [mix(this._rgb(P.street), this._rgb(P.street2, 0.3), Math.max(0, Math.min(1, (y - y4) / Math.max(1, H - y4)))), true];
if (y >= (y3 + y4) / 2) return [this._rgb(P.curbFace, 0.3), true];
if (y >= y3) return [this._rgb(P.curbTop), true];
if (y >= y2) return [this._rgb(P.sidewalk), true];
const L = this._L, lawnA = mix(this._rgb(P.lawnA, 0.1), L.haze, L.hazeAmt * 0.22);
return [mix(lawnA, this._rgb(P.lawnB), Math.max(0, Math.min(1, (y - y1) / Math.max(1, y2 - y1)))), true];
}

_truck(ctx, t, T) {
const G = this._G, P = this._P, L = this._L, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const sd = (al) => me._shadow(al);
this._layer(ctx, G.k);
ctx.save();
/* (pulling away in Last 2, see _repTruck: moved along, rocked on its springs, its wheels turning) */
const DR = this._driveNow || {}, tdx = this._truckDx(), spin = tdx / 19;
ctx.translate(G.xF + tdx, G.yG + (DR.rock || 0) / (this._cam.z * G.k));
/* (its shadow is cast on the ground with the rest, see _casters; with the sun below half strength the old soft oval
   comes back in its place, whole once the sun is gone, so it still stands on the road after sunset) */
this._ovalNow = this._sun.oval;
if (this._sun.oval > 0) { ctx.fillStyle = sd((L.shA + 0.16) * this._sun.oval); ctx.beginPath(); ctx.ellipse(152 + L.shDir * 9, 1.5, 168, 8, 0, 0, 6.2832); ctx.fill(); }
/* tailgate, down */
ctx.fillStyle = c(P.truck, 0.12); this._poly(ctx, [[298, -57], [340, -54], [340, -48], [298, -51]]); ctx.fill();
ctx.fillStyle = c(P.truck, 0.75); this._poly(ctx, [[298, -51], [340, -48], [340, -45.4], [298, -48.4]]); ctx.fill();
/* wheel wells and wheels */
ctx.fillStyle = c(P.box, 0.3);
ctx.beginPath(); ctx.arc(52, -19, 24.5, 0, 6.2832); ctx.arc(232, -19, 24.5, 0, 6.2832); ctx.fill();
const wheel = (x) => {
ctx.fillStyle = c(P.tire); ctx.beginPath(); ctx.arc(x, -19, 19, 0, 6.2832); ctx.fill();
ctx.fillStyle = c(P.rim); ctx.beginPath(); ctx.arc(x, -19, 11.5, 0, 6.2832); ctx.fill();
ctx.strokeStyle = c(P.bumper, 0.2); ctx.lineWidth = 1.6;
ctx.beginPath();
for (let i = 0; i < 5; i++) { const an = i * 1.2566 + 0.3 + spin; ctx.moveTo(x, -19); ctx.lineTo(x + Math.cos(an) * 10.5, -19 + Math.sin(an) * 10.5); }
ctx.stroke();
ctx.fillStyle = c(P.bumper); ctx.beginPath(); ctx.arc(x, -19, 3.4, 0, 6.2832); ctx.fill();
};
wheel(52); wheel(232);
/* body */
const body = () => {
ctx.beginPath();
ctx.moveTo(3, -16); ctx.lineTo(1, -38); ctx.quadraticCurveTo(2, -50, 13, -52);
ctx.lineTo(74, -57); ctx.lineTo(100, -90); ctx.quadraticCurveTo(103, -93, 109, -93);
ctx.lineTo(174, -93); ctx.quadraticCurveTo(181, -93, 181, -86);
ctx.lineTo(182, -58); ctx.lineTo(298, -58); ctx.lineTo(300, -52); ctx.lineTo(300, -18);
ctx.lineTo(258, -16); ctx.arc(232, -19, 25, 0, Math.PI, true);
ctx.lineTo(77, -16); ctx.arc(52, -19, 25, 0, Math.PI, true);
ctx.closePath();
};
let g = ctx.createLinearGradient(0, -93, 0, -16);
const fr = this._sun.front;
g.addColorStop(0, c(P.truck, fr)); g.addColorStop(0.55, c(P.truck, 0.08 + fr)); g.addColorStop(1, c(P.truck, 0.6 + 0.4 * fr));
ctx.fillStyle = g; body(); ctx.fill();
ctx.strokeStyle = sd(0.20); ctx.lineWidth = 0.8;
ctx.beginPath();
ctx.moveTo(182, -58); ctx.lineTo(182, -18);
ctx.moveTo(142, -90); ctx.lineTo(142, -20);
ctx.moveTo(92, -60); ctx.lineTo(88, -20);
ctx.moveTo(14, -40); ctx.lineTo(298, -40);
ctx.stroke();
/* glass */
const glass = this._cabTint();
ctx.fillStyle = glass;
this._poly(ctx, CAB_GLASS); ctx.fill();
this._poly(ctx, [[146, -87.5], [172, -87.5], [176, -62], [146, -62]]); ctx.fill();
if (this._manUp) this._upDraw(ctx, 'cab');
ctx.fillStyle = sd(0.5);
this._poly(ctx, [[80, -59.5], [101, -89], [105, -89], [91, -60.5]]); ctx.fill();
/* the sky's streak on the glass slides with the sun, cut to the window (never a clip) */
const sl = this._sun.q * 20 * (1 - this._sun.side) / 2, gc = CAB_GLASS.reduce((a, p, i) => { const q = CAB_GLASS[(i + 1) % CAB_GLASS.length]; return a.length > 2 ? this._cutPoly(a, (r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) : a; }, [[101 + sl, -66], [112 + sl, -86], [121 + sl, -86], [108 + sl, -62]]);
ctx.fillStyle = 'rgba(255,255,255,0.14)';
if (gc.length > 2) { this._poly(ctx, gc); ctx.fill(); }
/* first light catches the glass's top corner for a moment (OPEN.glint) */
if (this._glintA > 0.004) {
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('glint', 64, [[0, 1], [0.2, 0.5], [1, 0]], [255, 246, 226]), 133, -84, 10, this._glintA);
ctx.globalCompositeOperation = 'source-over';
}
/* The phone on the dash, seen through the side window (see _callCue), an object: a dark body with its side's
   thickness, an edge that catches the sky, its shadow on the dash. Its screen has three states: ringing (a cool white
   that flashes with each burst of the ring, the phone shaking with it, a green dot pulsing at its foot), steady while
   Mia talks (a calm green, three short bars) and dim once the job is booked (a small tick); a short white flash as the
   job goes into it at the put-away (`took`); it is dark before the call and once the job has left along the truck. Its light lies on the inside of the glass only: a ready bitmap already cut to the
   window's shape (_roundCut), so it never glows through the truck's body. */
const cc = this._callCue(T), scr = cc ? cc.screen : 0, dx = cc ? cc.shake : 0;
/* (where the phone is on the screen, for the page's self-checks) */
this._phoneAt = this._phoneTaken ? null : this._pt(G.k, G.xF + 106, G.yG - 69);
const state = !cc || scr <= 0.004 || this._phoneTaken ? 'off' : cc.took > 0 ? 'took' : !cc.answered ? 'ringing' : cc.x[2] != null && cc.x[2] >= cc.P[2].fx.dim ? 'booked' : 'answered';
this._phoneNow = { state: state, screen: scr };
this._cabGlass = CAB_GLASS;
if (!this._phoneTaken) {
ctx.fillStyle = sd(0.35); this._rr(ctx, 103.4 + dx, -64.9, 6.2, 1.3, 0.6); ctx.fill();
ctx.fillStyle = '#0D0F12'; this._rr(ctx, 103.5 + dx, -74, 5.2, 9.6, 1.2); ctx.fill();
ctx.fillStyle = '#2B3038'; this._rr(ctx, 108.1 + dx, -73.6, 0.6, 8.8, 0.3); ctx.fill();
ctx.strokeStyle = 'rgba(214,226,240,0.6)'; ctx.lineWidth = 0.3; this._rr(ctx, 103.65 + dx, -73.85, 4.9, 9.3, 1.05); ctx.stroke();
}
if (state !== 'off') {
const lit = state === 'ringing' ? [206, 232, 255] : state === 'answered' ? [176, 236, 206] : state === 'took' ? [244, 249, 255] : [150, 170, 190];
ctx.fillStyle = 'rgba(' + lit.join(',') + ',' + scr.toFixed(3) + ')'; this._rr(ctx, 104.2 + dx, -73.2, 3.8, 8, 0.8); ctx.fill();
const env = cc.env;
if (state === 'ringing') { ctx.fillStyle = 'rgba(52,199,89,' + (0.6 + 0.4 * env).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(106.1 + dx, -66.6, 0.75 + 0.25 * env, 0, 6.2832); ctx.fill(); }
else if (state === 'answered') { ctx.fillStyle = 'rgba(20,90,60,0.7)'; for (let i = 0; i < 3; i++) { const hh = 1.2 + 0.6 * ((i + 1) % 3 === 0 ? 1 : i); ctx.fillRect(105.0 + i * 0.9 + dx, -69 - hh / 2, 0.5, hh); } }
else { ctx.strokeStyle = 'rgba(235,245,255,0.8)'; ctx.lineWidth = 0.45; ctx.beginPath(); ctx.moveTo(105.1 + dx, -69.1); ctx.lineTo(105.9 + dx, -68.3); ctx.lineTo(107.3 + dx, -70); ctx.stroke(); }
/* its light on the inside of the glass (not shaken: the glass does not move) */
const R = 30, cut = this._roundCut(this._lightBmp('ring', 64, [[0, 1], [1, 0]], [150, 205, 255]), CAB_GLASS.map((q) => [(q[0] - 106 + R) * 64 / (2 * R), (q[1] + 69 + R) * 64 / (2 * R)]));
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, cut, 106, -69, R, 0.6 * scr);
ctx.globalCompositeOperation = 'source-over';
this._phoneGlow = { bmp: cut, x: 106 - R, y: -69 - R, w: 2 * R, a: 0.6 * scr };
} else this._phoneGlow = null;
/* in the evening, his phone off the dash, the dash's own lamps come on as its page leaves the truck (see _lights): a
   low warm light on the inside of the glass, the same cut bitmap's shape as the phone's, half of it at the switch
   and all of it by the blue hour (this._dash, 0 to 1) */
const dash = this._phoneTaken && this._lite ? this._lite[3] * (0.5 + 0.5 * this._liteDark) : 0;
this._dash = dash;
if (dash > 0.004) {
const R = 30, cut = this._roundCut(this._lightBmp('dash', 64, [[0, 1], [1, 0]], [255, 176, 96]), CAB_GLASS.map((q) => [(q[0] - 106 + R) * 64 / (2 * R), (q[1] + 62 + R) * 64 / (2 * R)]));
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, cut, 106, -62, R, 0.55 * dash);
ctx.globalCompositeOperation = 'source-over';
}
/* trim, lights, handles */
ctx.fillStyle = c(P.bumper); this._rr(ctx, 88, -68, 8, 6, 2); ctx.fill();
ctx.fillStyle = c(P.bumper, 0.2); this._rr(ctx, TRUCK_HANDLE[0], TRUCK_HANDLE[1], TRUCK_HANDLE[2], TRUCK_HANDLE[3], TRUCK_HANDLE[4]); ctx.fill(); this._rr(ctx, 160, -55, 9, 2.6, 1.2); ctx.fill();
ctx.fillStyle = c(P.bumper); this._rr(ctx, -2, -27, 13, 10, 3); ctx.fill(); this._rr(ctx, 294, -27, 11, 10, 3); ctx.fill();
ctx.fillStyle = '#FFF4CF'; this._rr(ctx, 1.5, -47, 9, 7, 2); ctx.fill();
ctx.fillStyle = '#B3261E'; this._rr(ctx, 296, -53, 4.2, 13, 1.2); ctx.fill();
/* its lights in Last 2 (see _repTruck): the lamps lit, a small kept glow on each, and the headlights' two beams lying
   on the road ahead of it, to the left: the light kit's kept wedge laid flat, never a gradient under a blend */
const DL = DR.lights || 0;
if (!this._driveBoxes || this._driveBoxes.length) this._driveBoxes = [];
if (DL > 0) {
ctx.globalAlpha = DL;
ctx.fillStyle = '#FFFBEA'; this._rr(ctx, 1.5, -47, 9, 7, 2); ctx.fill();
ctx.fillStyle = '#FF3B2F'; this._rr(ctx, 296, -53, 4.2, 13, 1.2); ctx.fill();
ctx.globalAlpha = 1;
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('tail', 32, [[0, 0.9], [1, 0]], [255, 48, 36]), 299, -46, 11, 0.55 * DL);
this._glow(ctx, this._lightBmp('head', 32, [[0, 1], [1, 0]], [255, 244, 214]), 5, -43, 13, 0.7 * DL);
const wb = this._wedgeBmp([255, 238, 200]);
for (const b of TRUCK_BEAMS) { ctx.save(); ctx.translate(0, b[0]); ctx.scale(-1, b[1]); ctx.globalAlpha = b[2] * DL; ctx.drawImage(wb, 0, -b[4], b[3], 2 * b[4]); ctx.restore(); }
ctx.globalCompositeOperation = 'source-over';
/* (where its lights lie on the screen, for the page's self-checks: the tail's glow and each beam's box) */
const M = ctx.getTransform(), d = this._dpr, sp = (x, y) => [(M.a * x + M.c * y + M.e) / d, (M.b * x + M.d * y + M.f) / d];
const box = (pts) => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
this._driveBoxes.push(box([sp(288, -57), sp(310, -35)]), box([sp(-8, -56), sp(18, -30)]));
for (const b of TRUCK_BEAMS) this._driveBoxes.push(box([sp(0, b[0] - b[4] * b[1]), sp(-b[3], b[0] + b[4] * b[1])]));
}
ctx.strokeStyle = c(P.bumper); ctx.lineWidth = 2.4;
ctx.beginPath(); ctx.moveTo(182, -58.5); ctx.lineTo(298, -58.5); ctx.stroke();
/* the light along the truck's roof line, and on its end toward the sun */
const tL = Math.max(0, this._sun.side), tR = Math.max(0, -this._sun.side);
this._rim(ctx, G.k, [[1, [13, -52.6], [74, -57.6], [100.4, -90.6], [103, -93.4], [109, -93.6], [174, -93.6], [181.6, -86]], [0.8, [182, -60], [298, -60]],
[tL, [0.4, -38], [1.4, -46], [12, -52.4]], [tR, [300.6, -52], [300.6, -20]]]);
ctx.fillStyle = 'rgba(40,50,70,0.55)';
ctx.font = '700 4.4px ' + this._FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
ctx.fillText('HOME INSPECTION', 116, -31);
ctx.textAlign = 'left';
/* the coffee on the tailgate, before the ride: the line passes it on its way into the tablet, and the bead must be
   seen there, in front of it */
ctx.fillStyle = c(P.trim); this._rr(ctx, 301, -65.6, 6, 8.8, 1.3); ctx.fill();
ctx.fillStyle = c(P.bumper); ctx.fillRect(300.5, -67, 7, 2);
/* The job's ride (see _ride): the hairline lit from the phone to the bead, nothing ahead of it; a glint runs along the
   lit line about once a second and the bead breathes, on the film's life time. Drawn in screen px, so it stays a
   hairline at every zoom; the tablet, drawn next, covers the line's end, so the bead goes into it. */
const rd = this._ride(T);
if (rd) {
const lt = this._still() ? 0 : this._lifeT || 0, pts = this._ridePts(rd.x).map((q) => this._pt(G.k, G.xF + q[0], G.yG + q[1])), TP = 6.2832;
const lens = [0];
for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
const at = (l) => { let i = 1; while (i < pts.length - 1 && lens[i] < l) i++; const q = (l - lens[i - 1]) / (lens[i] - lens[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q]; };
ctx.save(); this._screen(ctx);
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
ctx.strokeStyle = BEAD.band[0]; ctx.lineWidth = BEAD.band[1]; ctx.stroke();
ctx.strokeStyle = BEAD.line[0]; ctx.lineWidth = BEAD.line[1]; ctx.stroke();
const L = lens[lens.length - 1], gl = (lt % 1) * L, ga = Math.sin(Math.PI * (lt % 1));
if (lt > 0 && L > 8 && ga > 0.02) {
const g0 = at(Math.max(0, gl - 14)), g1 = at(gl);
ctx.strokeStyle = 'rgba(235,246,255,' + (0.9 * ga).toFixed(3) + ')'; ctx.lineWidth = 1.6;
ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.stroke();
}
if (rd.bead) {
const b = pts[pts.length - 1], br = 1 + 0.15 * Math.sin(lt * TP * 0.8);
this._glow(ctx, this._lightBmp('beadHalo', 32, BEAD.haloStops, BEAD.haloRgb), b[0], b[1], BEAD.halo[0] * br, BEAD.halo[1]);
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('bead', 32, [[0, 1], [1, 0]], [255, 244, 214]), b[0], b[1], BEAD.glow[0] * br, BEAD.glow[1]);
ctx.globalCompositeOperation = 'source-over';
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(b[0], b[1], BEAD.dot * br, 0, TP); ctx.fill();
ctx.strokeStyle = BEAD.rim[0]; ctx.lineWidth = BEAD.rim[1]; ctx.stroke();
}
rd.at = pts[pts.length - 1]; rd.lit = L;
ctx.restore();
if (lt > 0) this._life = Math.max(this._life, 2);
}
/* the office on the tailgate: a tablet and a coffee */
ctx.strokeStyle = '#17191D'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(333.5, -70); ctx.lineTo(338.6, -54.6); ctx.stroke();
ctx.fillStyle = '#17191D'; this._poly(ctx, [[310, -56.2], [333, -54.5], [336, -77], [313, -78.7]]); ctx.fill();
const lit = 0.45 + 0.55 * this._ramp(2.4, 2.6, T) * (1 - this._ramp(3.4, 3.6, T));
/* (how lit the screen is, for the page's ground, see _groundAt0) */
this._tabLit = lit;
ctx.fillStyle = 'rgba(214,234,255,' + lit.toFixed(3) + ')'; this._poly(ctx, [[312, -58], [331.4, -56.6], [333.8, -75], [314.4, -76.4]]); ctx.fill();
this._tabDraw(ctx, T, lit);
ctx.restore();
}

/* What the sun's wash (laid on by _fx: centred on the sun, W * 1.3 across, 0.22 of the hour's glow) adds at the
   screen point (x, y), as [r, g, b]: its bitmap's strength at that distance, in the colour the bitmap is made in
   (taken in steps of 4, see _lightBmp), as _streetTopAt takes it for the lid. For the page's ground (see _groundCol). */
_washAt(x, y) {
const L = this._L, s = this._sunXY(), q = (v) => Math.max(0, Math.min(255, Math.round(v / 4) * 4));
const k = Math.min(1, 0.22 * L.glow * (this._glowK || 1)) * LightBuf.shape(this._lightBmp('wash', 256, [[0, 1], [0.5, 0.07 / 0.22], [1, 0]], L.sun), 128 + 128 * Math.hypot(x - s[0], y - s[1]) / ((this._sunW || this._W) * 1.3), 128);
return L.sun.map((v) => q(v) * k);
}

_fx(ctx, W, H, t, T) {
const L = this._L;
this._screen(ctx);
const sxy = this._sunXY(), sx = sxy[0], sy = sxy[1];
ctx.globalCompositeOperation = 'lighter';
/* the sun's wash over everything, from the sun out past the edges of the screen */
this._glow(ctx, this._lightBmp('wash', 256, [[0, 1], [0.5, 0.07 / 0.22], [1, 0]], L.sun), sx, sy, (this._sunW || W) * 1.3, 0.22 * L.glow * (this._glowK || 1));
if (L.win > 0.02 || this._liteAny) {
/* at dusk the glass gives back the warm sky, and each light on (see _lights) glows round its window or lamp, as
   much as the dark lets it (this._liteDark) */
this._layer(ctx, 1);
const Q = this._lite, on = [Q[0], Q.small, Q[1], Q[1], Q[2], Q[2], Q[2]];
const spots = [[115, -73, 105], [232, -79, 74], [-37, -83, 52], [-76, -93, 58], [-382, -95, 66], [-108, -95, 66], [-245, -88, 120]], lamp = this._lightBmp('window', 128, [[0, 1], [1, 0]], [255, 190, 110]);
for (let i = 0; i < spots.length; i++) this._glow(ctx, lamp, spots[i][0], spots[i][1], spots[i][2], 0.46 * L.win + 0.36 * on[i] * this._liteDark);
/* the vent's glow: a fifth of a window's */
if (Q[4] > 0.002) this._glow(ctx, lamp, VENT.aim[0], VENT.aim[1] - 2, 22, 0.1 * Q[4] * this._liteDark);
/* (the neighbours' windows, in the wide layout, as much quieter as their houses are) */
if (this._isWide && this._nbr) {
this._layer(ctx, NEIGH_K);
const cool = this._lightBmp('window', 128, [[0, 1], [1, 0]], NEIGH_GLOW);
NEIGHBOURS.forEach((N, j) => { N.win.forEach((x, i) => { const on = this._nbr[2 + 2 * j + i] * NEIGH_LIT[2 * j + i] * NEIGH_DIM; this._glow(ctx, cool, x + 26, -N.h + 40, 48, NEIGH_SOFT * (0.3 * L.win + 0.36 * on * this._liteDark)); }); });
}
}
ctx.globalCompositeOperation = 'source-over';
this._screen(ctx);
}

/* One bank of the morning mist (BANKS[j]) on its own plane: a row of soft puffs from the light kit, drifting across,
   lit on the side toward the sun; the front bank lays the even veil first (_mist). Only where a short screen puts the
   first screen's words over the trees, and as much as it does (the veil's own rule), so the scroll lifts it as before. */
_bank(ctx, W, H, t, T, j) {
const hy = this._heroY;
if (j === 2) this._veilNow = null;
if (T >= 1.8 || !(hy > 40)) return;
const tt = this._pt(FAR_K, 0, -290)[1], over = hy + 14 - tt;
if (over <= 0) return;
const B = BANKS[j], m = Math.min(1, over / 36), cam = this._cam, A = this._poseA || cam, s = W / 393, L = this._L;
if (j === 2) this._mist(ctx, W, H);
/* its height: by the trees' tops, moved from there as far as its own plane has moved against theirs since the first
   screen's pose */
const dk = B.k - FAR_K, y = tt - B.y * s + (-290 - cam.y) * cam.z * dk - (-290 - A.y) * A.z * dk;
const cool = [0, 1, 2].map((i) => (L.hor[i] + 510) / 3), warm = [0, 1, 2].map((i) => cool[i] + (L.sun[i] - cool[i]) * 0.7);
const stops = [[0, 1], [0.55, 0.6], [1, 0]], pc = this._lightBmp('mistPuff', 128, stops, cool), pw = this._lightBmp('mistPuff', 128, stops, warm);
const sun = this._skySun(), rx = B.rx * s, ry = B.ry * s, step = rx * 1.15, n = Math.ceil((W + 4 * rx) / step), span = n * step;
/* across: on its own plane, drifting at its own pace (each puff keeps its size and height as it comes round again) */
const x0 = -(cam.x * cam.z - A.x * A.z) * B.k + (this._windT || 0) * B.v;
this._screen(ctx);
const ga = ctx.globalAlpha;
for (let i = 0; i < n; i++) {
const x = ((x0 + i * step) % span + span) % span - 2 * rx;
const h = 0.75 + 0.25 * Math.sin(i * 2.3 + j), yy = y + Math.sin(i * 1.7 + j * 2.1) * ry * 0.45, a = B.a * m * h;
/* lit on the side toward the sun: the puffs nearer it take its colour */
const lit = Math.max(0, 1 - Math.abs(x - sun[0]) / (0.9 * W));
ctx.globalAlpha = ga * a; ctx.drawImage(pc, x - rx * h, yy - ry, 2 * rx * h, 2 * ry);
if (lit > 0.02) { ctx.globalAlpha = ga * a * lit * 0.8; ctx.drawImage(pw, x - rx * h, yy - ry, 2 * rx * h, 2 * ry); }
}
ctx.globalAlpha = ga;
}

/* How far a gust (GUST) leans what stands at x (the house's units) at the wind time w, as a share of its most: it
   rises and falls smoothly over GUST.len s, with a small flutter, and is 0 between gusts. */
_gust(x, w) {
if (!(w > 0)) return 0;
if (DOOR_ACT && this._gustSkip && w >= GUST.at && this._gustSkip[Math.floor((w - GUST.at) / GUST.every)]) return 0;
const u = ((w - GUST.at) % GUST.every + GUST.every) % GUST.every - (x + 900) / GUST.speed;
if (!(u > 0 && u < GUST.len)) return 0;
const e = Math.sin(Math.PI * u / GUST.len);
return e * e * (0.8 + 0.2 * Math.sin(u * 5));
}

/* One cloud's shadow on the roof and the lawn (CLOUD_SH): a few soft round bitmaps of the key's shade laid on under
   multiply, so it darkens as the cast shadows' fill does (_shade), with soft edges, from the roof's ridge down to the
   lawn's front. It moves on the house's plane, so the scroll and the camera's settle carry it with the house. */
_cloudShade(ctx, W, w) {
const S = this._sun, C = CLOUD_SH, A = this._poseA || this._cam, cam = this._cam, G = this._G;
/* (the middles of the shadows drawn this frame, on the screen, for the page's self-checks) */
this._cloudNow = [];
if (!(w >= C.at) || !(S.k > 0.004)) return;
/* Its blobs reach from 1.12 rx left of its middle to 1.18 rx right of it. It sets off with its right end just
   outside the first screen's left edge (by as far as the camera's breath can carry that edge, `m`), so its soft
   edge comes in; it is drawn until its left end is as far past the right edge, so it leaves over that edge; and the
   next one sets off only some seconds after that, so there are never two. A wider picture makes the crossing
   longer, not the shadow faster. */
const m = (4 + 0.00125 * W) / A.z, run = (W / A.z + 2.3 * C.rx + 2 * m) / C.v, per = Math.max(C.every, run + 4);
const p = (w - C.at) % per;
if (p > run) return;
const x = A.x - W / (2 * A.z) - m - 1.18 * C.rx + p * C.v;
const c = this._pt(1, x, 0)[0], rx = C.rx * cam.z;
if (c + 1.3 * rx < 0 || c - 1.3 * rx > W) return;
const top = this._pt(1, 0, -250)[1], bot = this._pt(G.k, 0, G.swT)[1], cy = (top + bot) / 2, ry = (bot - top) / 2;
const bmp = this._lightBmp('cloudShade', 64, [[0, 1], [0.55, 0.8], [1, 0]], this._L.sh);
this._cloudNow.push(Math.round(c * 10) / 10);
this._screen(ctx);
ctx.globalCompositeOperation = 'multiply';
for (const q of [[-0.5, 0.08, 0.62, 0.9, 0.7], [0.08, -0.04, 0.8, 1.1, 1], [0.62, 0.1, 0.56, 0.85, 0.75]]) {
const ew = q[2] * rx, eh = q[3] * ry;
ctx.globalAlpha = Math.min(1, S.k * C.a * q[4]);
ctx.drawImage(bmp, c + q[0] * rx - ew, cy + q[1] * ry - eh, 2 * ew, 2 * eh);
}
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
this._layer(ctx, 1);
}

/* The rays of first light (RAYS), through the mist from the sun on the trees' line: each one soft bitmap laid on
   under 'lighter' along its angle (_wedgeBmp), none reaching the top quarter of the screen. */
_rays(ctx, W, H) {
const a = (this._raysA || 0) * RAYS.peak, s = this._sunDawn;
if (!(a > 0.002) || !s) return;
const bmp = this._wedgeBmp(RAY_RGB), top = H * 0.25;
this._screen(ctx);
ctx.globalCompositeOperation = 'lighter';
for (let i = 0; i < RAYS.ang.length; i++) {
const r = RAYS.ang[i] * Math.PI / 180, up = Math.sin(r), len = Math.min(RAYS.len * W, up > 0 ? (s[1] - top) / up : Infinity);
if (!(len > 20)) continue;
ctx.save(); ctx.translate(s[0], s[1]); ctx.rotate(-r);
ctx.globalAlpha = Math.min(1, a * RAYS.a[i]);
ctx.drawImage(bmp, 0, -len * 0.07, len, len * 0.14);
ctx.restore();
}
ctx.globalCompositeOperation = 'source-over';
}

/* The morning mist's even veil (see _bank): over the trees' tops down to just below the words. Below the words it
   fades out over as far as the words reach down into the trees (58 px at most): where they end just under the trees'
   tops, a long fade would lay the veil over the roof and the man on it, which the words do not need. */
_mist(ctx, W, H) {
const hy = this._heroY;
if (!(hy > 40)) return;
const tt = this._pt(0.84, 0, -290)[1];
const over = hy + 14 - tt;
if (over <= 0) return;
const L = this._L;
const al = Math.min(1, over / 36) * 0.84;
const col = [(L.hor[0] + 510) / 3, (L.hor[1] + 510) / 3, (L.hor[2] + 510) / 3];
const y0 = Math.max(0, tt - 50), y1 = hy + 2 + Math.min(58, over);
const p1 = Math.min(0.97, Math.max(0.01, (tt - 6 - y0) / (y1 - y0)));
const p2 = Math.min(0.99, Math.max(p1 + 0.01, (hy + 2 - y0) / (y1 - y0)));
this._screen(ctx);
const g = ctx.createLinearGradient(0, y0, 0, y1);
g.addColorStop(0, this._rgba(col, 0)); g.addColorStop(p1, this._rgba(col, al)); g.addColorStop(p2, this._rgba(col, al)); g.addColorStop(1, this._rgba(col, 0));
ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
/* (where its full strength ends, where it is gone, and that strength, for the page's self-checks) */
this._veilNow = [hy + 2, y1, al];
}

/* The wide layout's first screen: its words stand over the street's left part, the trees, the garage and the road,
   which are darker than its lines can be read against. A plate of the morning's mist lies under them, in the colour
   the mist has at first light (as _mist): full under the words' column, from the window's left edge to the column's
   right edge, then thinning to nothing MIST_FADE[0] px into the free part beside it, its edge there wavering a little
   as a bank of mist does; over MIST_FADE[1] px above and below the words it thins out too. It rides up the screen
   with the words, and lifts (thins away) over MIST_LIFT of the first screen's scroll, as the phone's veil does.
   The plate is one small canvas (a quarter of the size it is drawn at, MIST_FADE[2]) made once for a size of the
   window and the words' box, and drawn stretched every frame: no blur, no gradient, no clip in the frame. */
_wordsMist(ctx) {
const B = this._heroBox, F = this._frH, st = this._lastSt || 0, Hh = this._Hh || 1;
this._wMistNow = null;
if (!B || !F) return;
const lift = 1 - this._ease(this._ramp(MIST_LIFT[0], MIST_LIFT[1], st / Hh));
if (!(lift > 0.004)) return;
const x1 = F[0] + MIST_FADE[0], y0 = B[1] - MIST_FADE[1] - st, y1 = B[3] + MIST_FADE[1] - st;
if (y1 <= 0 || y0 >= Hh) return;
const HL = this._heroLines || [], hr = this._heroR || x1;
const key = Math.round(x1) + '|' + Math.round(B[1]) + '|' + Math.round(B[3]) + '|' + Math.round(B[2]) + '|' + Math.round(hr) + '|' + HL.map((q) => Math.round(q[2])).join(',') + '|' + (this._poseA ? [this._poseA.x, this._poseA.y, this._poseA.z * 100].map(Math.round).join(',') : '');
let M = this._wMist;
if (!M || M.key !== key) {
const q = MIST_FADE[2], w = Math.max(8, Math.ceil(x1 / q)), h = Math.max(8, Math.ceil((y1 - y0) / q));
const c = (M && M.cv) || doc.createElement('canvas'), g = c.getContext('2d');
c.width = w; c.height = h;
/* (the colour of the mist at first light: the first screen's hour, so the plate is not made again as the light
   changes with the scroll; by the time the light has moved on, the mist has lifted) */
const hor = this._lightAt(0).hor, col = [0, 1, 2].map((k) => Math.round((hor[k] + 510) / 3));
/* The bank is a field of strength on the plate's grid, made so that it has no edge anyone can point at:
   - its core lies under the words: every row band of a line (MIST_HUG[1] px above and below it) from the window's
     left to MIST_HUG[0] px past the line's end (a button carries its own fill and counts only as far as leaves the
     house its room); there it is full, so the words keep their contrast;
   - away from the core it falls off with the distance, a cosine over MIST_SOFT[0] px, the same way in every
     direction, so where two lines end at different widths and below the last line the bank rounds off instead of
     stepping or cornering;
   - before the house (the first screen's pose: the eave's overhang from the garage's eave down to the ground, the
     gable's slope above it up to its peak; nothing above) it thins out over MIST_SOFT[1] px, so it adds nothing over
     the walls;
   - then the whole field is evened out (a box of MIST_SOFT[2] plate px a side, three times, nearly a bell), which
     rounds what is left of a corner and keeps the thinning before the house from drawing the wall's line.
   Between the box's top and its foot it lies thicker toward the ground, as morning mist does: MIST_LOW of its
   strength at the top, all of it at the foot, where the street is darkest. Made once for a size, never in a scroll. */
const yP = B[1] - MIST_FADE[1], edge = [Infinity, 0], N = w * h, core = new Uint8Array(N);
for (let r = 0; r < h; r++) {
const y = yP + (r + 0.5) * q;
let m = -1;
for (const L of HL) if (y >= L[0] - MIST_HUG[1] && y <= L[1] + MIST_HUG[1]) m = Math.max(m, L[3] ? Math.min(L[2], hr - 4 - MIST_HUG[2] - MIST_HUG[0]) : L[2]);
if (y >= B[1] && y <= B[3]) m = Math.max(m, B[0]);
if (m < 0) continue;
const xe = Math.min(w, Math.ceil((m + MIST_HUG[0]) / q));
for (let c0 = 0; c0 < xe; c0++) core[r * w + c0] = 1;
}
/* (the distance to the core in plate px, by two sweeps, the diagonal step at 1.41: near enough to a circle) */
const dist = new Float32Array(N), BIG = 1e6;
for (let i = 0; i < N; i++) dist[i] = core[i] ? 0 : BIG;
for (let r = 0; r < h; r++) for (let c0 = 0; c0 < w; c0++) { const i = r * w + c0; let v = dist[i]; if (c0 > 0) v = Math.min(v, dist[i - 1] + 1); if (r > 0) { v = Math.min(v, dist[i - w] + 1); if (c0 > 0) v = Math.min(v, dist[i - w - 1] + 1.414); if (c0 < w - 1) v = Math.min(v, dist[i - w + 1] + 1.414); } dist[i] = v; }
for (let r = h - 1; r >= 0; r--) for (let c0 = w - 1; c0 >= 0; c0--) { const i = r * w + c0; let v = dist[i]; if (c0 < w - 1) v = Math.min(v, dist[i + 1] + 1); if (r < h - 1) { v = Math.min(v, dist[i + w] + 1); if (c0 < w - 1) v = Math.min(v, dist[i + w + 1] + 1.414); if (c0 > 0) v = Math.min(v, dist[i + w - 1] + 1.414); } dist[i] = v; }
/* (the house's left edge on each row, as the first screen's pose places it) */
const A = this._poseA || { x: 0, y: 0, z: 0 }, Wv = this._W, Hv = this._Hh, sxA = (x) => Wv / 2 + (x - A.x) * A.z, syA = (y) => Hv / 2 + (y - A.y) * A.z;
const yE = syA(-128), yK = syA(-237), xE = sxA(-423), xK = sxA(-245);
const lim = (y) => (!A.z ? hr - 8 : y >= yE ? xE - 8 : y >= yK ? xK + (xE - xK) * (y - yK) / (yE - yK) - 8 : Infinity);
const cosf = (u) => (u <= 0 ? 1 : u >= 1 ? 0 : 0.5 + 0.5 * Math.cos(u * Math.PI));
let a = new Float32Array(N);
for (let r = 0; r < h; r++) {
const y = yP + (r + 0.5) * q, lx = lim(y), s = MIST_LOW + (1 - MIST_LOW) * Math.max(0, Math.min(1, (y - B[1]) / Math.max(1, B[3] - B[1])));
for (let c0 = 0; c0 < w; c0++) { const x = (c0 + 0.5) * q; a[r * w + c0] = s * cosf(dist[r * w + c0] * q / MIST_SOFT[0]) * (1 - cosf((lx - x) / MIST_SOFT[1])); }
}
/* (the evening out: a running box along the rows, then down the columns, three times; past the plate's edge it goes on
   as at the edge, so the window's left side stays as full as the words need) */
const rad = MIST_SOFT[2], tmp = new Float32Array(N);
for (let pass = 0; pass < 3; pass++) {
for (let r = 0; r < h; r++) for (let c0 = 0; c0 < w; c0++) { let sum = 0; for (let k = -rad; k <= rad; k++) { sum += a[r * w + Math.max(0, Math.min(w - 1, c0 + k))]; } tmp[r * w + c0] = sum / (2 * rad + 1); }
for (let r = 0; r < h; r++) for (let c0 = 0; c0 < w; c0++) { let sum = 0; for (let k = -rad; k <= rad; k++) { sum += tmp[Math.max(0, Math.min(h - 1, r + k)) * w + c0]; } a[r * w + c0] = sum / (2 * rad + 1); }
}
const im = g.createImageData(w, h), d = im.data;
for (let r = 0; r < h; r++) {
let last = -1;
for (let c0 = 0; c0 < w; c0++) { const i = r * w + c0, v = Math.round(255 * Math.max(0, Math.min(1, a[i]))); d[4 * i] = col[0]; d[4 * i + 1] = col[1]; d[4 * i + 2] = col[2]; d[4 * i + 3] = v; if (v > 1) last = c0; }
if (last >= 0) { edge[0] = Math.min(edge[0], (last + 1) * q); edge[1] = Math.max(edge[1], (last + 1) * q); }
}
g.putImageData(im, 0, 0);
M = this._wMist = { cv: c, key: key, edge: edge };
/* (how many plates were made, for the page's self-checks) */
this._wMistMade = (this._wMistMade || 0) + 1;
}
this._screen(ctx);
ctx.save();
ctx.globalAlpha = WORDS_MIST * lift;
ctx.drawImage(M.cv, 0, y0, x1, y1 - y0);
ctx.restore();
/* (where it lies and how strong, and the nearest and farthest x where it has thinned to nothing, for the page's
   self-checks) */
this._wMistNow = [0, y0, x1, y1, WORDS_MIST * lift, M.edge];
}

/* ---- small interface pieces laid over the film ---- */

/* A card's frame. Without `from` it rises 10 px into its place as it comes; with `from` ({ x, y, k }) it comes out of
   that point, k of its size there, and grows into its place along the way (see _cardAt). A `from` that is already a
   place ({ cx, cy, k }, a card state of the canvas renderer) is drawn there, at `alpha`. */
_chip(ctx, x, y, w, h, alpha, pop, r, dark, from) {
const placed = !!from && from.cx != null, d = this._dpr, at = placed ? from : this._cardAt(x, y, w, h, pop, from);
ctx.save();
ctx.globalAlpha = Math.max(0, Math.min(1, placed ? alpha : alpha * (from ? Math.min(1, 2 * pop) : pop)));
ctx.translate(at.cx, at.cy);
ctx.scale(at.k, at.k);
ctx.translate(-w / 2, -h / 2);
ctx.shadowColor = 'rgba(0,0,0,0.30)'; ctx.shadowBlur = 22 * d; ctx.shadowOffsetY = 9 * d;
ctx.fillStyle = dark ? 'rgba(16,17,20,0.95)' : 'rgba(255,255,255,0.94)';
this._rr(ctx, 0, 0, w, h, r == null ? h / 2 : r); ctx.fill();
ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
ctx.lineWidth = 1; ctx.strokeStyle = dark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.95)'; ctx.stroke();
}

/* Where a card is drawn while it comes (pop 0 to 1, a little over 1 as it lands): its middle and its scale. */
_cardAt(x, y, w, h, pop, from) {
if (!from) return { cx: x + w / 2, cy: y + h / 2 + (1 - pop) * 10, k: 0.94 + 0.06 * pop };
const q = Math.max(0, pop), cx = x + w / 2, cy = y + h / 2;
return { cx: from.x + (cx - from.x) * q, cy: from.y + (cy - from.y) * q, k: Math.max(0.01, from.k + (1 - from.k) * q) };
}

/* A round badge with a small sign in it: white on black, or (inv) black on white for the dark cards. */
_icon(ctx, kind, cx, cy, r, inv) {
const disc = inv ? '#FFFFFF' : '#000000', ink = inv ? '#101114' : '#FFFFFF';
ctx.save();
ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.fill();
ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
if (kind === 'mail') {
/* an envelope */
this._rr(ctx, cx - r * 0.5, cy - r * 0.35, r, r * 0.7, r * 0.12); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.44, cy - r * 0.26); ctx.lineTo(cx, cy + r * 0.08); ctx.lineTo(cx + r * 0.44, cy - r * 0.26); ctx.stroke();
} else if (kind === 'form') {
/* a web page with a form on it: its top bar, a field and a button */
this._rr(ctx, cx - r * 0.48, cy - r * 0.42, r * 0.96, r * 0.84, r * 0.14); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.48, cy - r * 0.16); ctx.lineTo(cx + r * 0.48, cy - r * 0.16);
ctx.moveTo(cx - r * 0.24, cy + r * 0.06); ctx.lineTo(cx + r * 0.24, cy + r * 0.06); ctx.stroke();
this._rr(ctx, cx - r * 0.26, cy + r * 0.2, r * 0.3, r * 0.1, r * 0.05); ctx.fill();
} else if (kind === 'sent') {
/* a paper plane: the reply has gone */
ctx.beginPath(); ctx.moveTo(cx - r * 0.52, cy - r * 0.04); ctx.lineTo(cx + r * 0.5, cy - r * 0.46); ctx.lineTo(cx + r * 0.1, cy + r * 0.52); ctx.lineTo(cx - r * 0.08, cy + r * 0.12); ctx.closePath(); ctx.fill();
ctx.strokeStyle = disc; ctx.lineWidth = r * 0.1;
ctx.beginPath(); ctx.moveTo(cx - r * 0.08, cy + r * 0.12); ctx.lineTo(cx + r * 0.42, cy - r * 0.38); ctx.stroke();
} else if (kind === 'phone') {
/* a telephone handset, lying at a slant: the handle, with the earpiece and the mouthpiece standing up from its ends */
ctx.translate(cx - r * 0.06, cy + r * 0.06); ctx.rotate(0.7854);
ctx.lineWidth = r * 0.24;
ctx.beginPath(); ctx.arc(0, -r * 0.66, r * 0.84, Math.PI * 0.31, Math.PI * 0.69); ctx.stroke();
this._rr(ctx, -r * 0.62, -r * 0.24, r * 0.3, r * 0.36, r * 0.1); ctx.fill();
this._rr(ctx, r * 0.32, -r * 0.24, r * 0.3, r * 0.36, r * 0.1); ctx.fill();
} else if (kind === 'check') {
ctx.beginPath(); ctx.moveTo(cx - r * 0.42, cy + r * 0.04); ctx.lineTo(cx - r * 0.1, cy + r * 0.36); ctx.lineTo(cx + r * 0.46, cy - r * 0.32); ctx.stroke();
} else if (kind === 'ring') {
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.14, 0, 6.2832); ctx.fill();
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.48, -1.5708, 0); ctx.stroke();
ctx.beginPath(); ctx.arc(cx - r * 0.3, cy + r * 0.3, r * 0.82, -1.5708, 0); ctx.stroke();
} else if (kind === 'cal') {
this._rr(ctx, cx - r * 0.46, cy - r * 0.4, r * 0.92, r * 0.84, r * 0.14); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.46, cy - r * 0.12); ctx.lineTo(cx + r * 0.46, cy - r * 0.12); ctx.stroke();
} else if (kind === 'mic') {
this._rr(ctx, cx - r * 0.17, cy - r * 0.52, r * 0.34, r * 0.66, r * 0.17); ctx.fill();
ctx.beginPath(); ctx.arc(cx, cy - r * 0.02, r * 0.38, 0.15, Math.PI - 0.15); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx, cy + r * 0.36); ctx.lineTo(cx, cy + r * 0.56); ctx.stroke();
} else if (kind === 'msg') {
this._rr(ctx, cx - r * 0.48, cy - r * 0.36, r * 0.96, r * 0.66, r * 0.16); ctx.stroke();
ctx.beginPath(); ctx.moveTo(cx - r * 0.2, cy + r * 0.3); ctx.lineTo(cx - r * 0.3, cy + r * 0.54); ctx.lineTo(cx + r * 0.06, cy + r * 0.3); ctx.fill();
}
ctx.restore();
}

/* Mia's call as cues on the clock, in seconds from each moment's start, worked out once from the lines' word tables
   (as _talkPlan does for the attic). Each card says its `key`, when it comes (`in`), when its words are said from
   (`say`), the cues [moment, seconds] at which it is done (`outs`; every card is also done at the put-away) and its
   place (`slot`: 0 the upper, 1 the lower, near the phone; `up`: the cue at which it rises to the upper one). Each
   moment says what it does (`fx`) and when it is over (`end`).
   - It rings and Mia picks up: the pill "Incoming call" comes out of the phone, the phone rings twice (RING), and at
     `answer` the same pill turns into "Mia answered".
   - The price: the caller's card comes and the caller speaks while Mia's pill listens; the pill goes back into the
     phone (`pillOut`) and Mia's card opens out of it, no sooner than ANSWER_S after the caller's last word.
   - The booking: the caller's next card comes as the first pair goes up; Mia answers, and on her word "booked" the
     caller's card goes up, hers rises to its place and the result drops under it (`booked`); its tick draws itself
     (`tick`), a bead runs down its string into the phone (`bead`), the phone dims (`dim`), and the result stands whole
     with its tick for BOOKED_S at least before the end.
   - The put-away, as the next scene begins: Mia's last card goes up, the result down its string into the phone.
   On a small phone (`tight`, one card at a time) each card makes way for the next where the two would not fit.
   Each moment also says its short form (`short`, as the attic's photo does, see _chain): what plays of it once the
   scroll has moved on past it, every step in its order, fast, the result with its tick still standing BOOKED_S. */
_callPlan(tight) {
const C = this._cPlans || (this._cPlans = {});
if (C[tight]) return C[tight];
const W = this._callWords || [], wl = (i) => (W[i] ? W[i].last : 0), tail = WORD_S + STOP_S, land = 0.35, M = [];
/* (voiced lines as in _talkPlan: the answer VOICE.answer after the question's last sound) */
const vo = (i) => !!(W[i] && W[i].end != null), fin = (i) => (vo(i) ? W[i].end : wl(i)), ans = (i, at) => (vo(i) ? at + W[i].end + VOICE.answer : at + wl(i) + ANSWER_S);
/* it rings and Mia picks up */
const ring = 0.08, rang = ring + 2 * RING[0] + RING[1], answer = rang + RING[2];
/* (an answer is whole once its last word is said, or the pill has flipped and sprung to its width, 0.3 s; from
   there the short form runs at the clock's own pace, so it stands HEARD_S however the moment was hurried) */
M.push({ cards: [{ key: 'call.pill', kind: 'pill', in: 0, outs: [], slot: 1 }], fx: { ring: ring, answer: answer }, end: answer + 0.3 + HEARD_S });
M[0].short = [[0, 0], [ring, 0.02], [rang, 0.3], [answer, 0.4], [M[0].end, 0.4 + M[0].end - answer]];
/* the price */
let a = ans(0, 0.25);
const pillOut = a - 0.5;
M[0].cards[0].outs = [[1, tight ? 0 : pillOut]];
M.push({ cards: [{ key: 'call.pop0', i: 0, in: 0, say: 0.25, outs: [tight ? [1, a - 0.25] : [2, 0]], slot: 0 },
{ key: 'call.pop1', i: 1, in: a - 0.25, say: a, outs: [[2, 0]], slot: tight ? 0 : 1 }], fx: { pillOut: pillOut }, end: a + fin(1) + Math.max(tail + land, 0.1 + HEARD_S) });
M[1].short = [[0, 0], [pillOut, 0.45], [a - 0.25, 0.65], [a + fin(1), 0.95], [M[1].end, 0.95 + M[1].end - a - fin(1)]];
/* booked: on Mia's word that starts with "booked" (the end of her line if the words ever change) */
a = ans(2, 0.25);
const words = this._call ? this._call.say[3].text.split(/\s+/) : [], bw = words.findIndex((w) => /^booked/i.test(w));
const booked = a + (W[3] && bw >= 0 ? W[3].at[bw] : wl(3)), tick = booked + 0.4, bead = booked + 0.55, dim = bead + 0.5;
M.push({ cards: [{ key: 'call.pop2', i: 2, in: 0, say: 0.25, outs: [[2, tight ? a - 0.25 : booked]], slot: 0 },
{ key: 'call.pop3', i: 3, in: a - 0.25, say: a, outs: tight ? [[2, booked]] : [], slot: tight ? 0 : 1, up: tight ? null : booked },
{ key: 'call.booked', kind: 'booked', in: booked, outs: [], slot: tight ? 0 : 1 }], fx: { booked: booked, tick: tick, bead: bead, dim: dim }, end: Math.max(a + fin(3) + tail, dim) + BOOKED_S });
M[2].short = [[0, 0], [a - 0.25, 0.4], [booked, 0.75], [tick, 1.05], [tick + 0.3, 1.25], [M[2].end, 1.3 + BOOKED_S]];
/* the put-away: as long as the job takes to go into the phone and the phone to answer (see CALL_CAP) */
M.push({ cards: [], fx: {}, end: Math.max(0.45, CALL_CAP[2]), cascade: true });
return (C[tight] = M);
}

/* How far the job has ridden from the phone on the dash to the tablet on the tailgate, 0 to 1: the street camera's
   own progress from leaving the cab to arriving at the tailgate (its place S.lead between _ckAt.go and
   _ckAt.office), never the scroll's, so the job travels with the picture and waits where the camera waits. With
   motion off: none before the put-away, all of it after (`away`). */
_rideU(away) {
const S = this._camS, K = this._ckAt;
if (this._still() || !S || !K) return away ? 1 : 0;
return Math.max(0, Math.min(1, (S.lead - K.go) / (K.office - K.go)));
}

/* The job's ride for the frame, worked out once (the truck draws it, the checks read it): how far it has ridden (`u`,
   see _rideU) and the bead's place along the hairline (`x`, in the truck's units, see _rideX). Nothing above the
   put-away, nothing before the camera leaves the cab, nothing once he has taken the phone. With motion off there is
   no bead, only the line lit to the tablet. */
_ride(T) {
if (this._rideFc === this._fc) return this._rideNow;
/* (how far it had ridden in the frame before, if it was worked out then: _rideX tells a bead leaving on the way from
   one found already on it) */
const was = this._rideWasFc === this._fc - 1 ? this._rideWas : null;
this._rideFc = this._fc;
const cc = T < 3.6 && !this._phoneTaken ? this._callCue(T) : null, u = cc && cc.x[CALL_MOMENTS.length] != null ? this._rideU(true) : 0;
this._rideWas = u; this._rideWasFc = this._fc;
if (!(u > 0)) return (this._rideNow = null);
const still = this._still(), end = RIDE_PATH[RIDE_PATH.length - 1][0], x = still || u >= 1 ? end : this._rideX(u, was);
/* (while it waits in the phone there is no bead to draw: it is in the phone) */
return (this._rideNow = { u: u, x: x, bead: !still && u < 1 && x > RIDE_PATH[0][0] });
}

/* Where the bead is along the hairline (its x in the truck's units) at u: the point of the truck under a place a
   little ahead of the screen's middle (RIDE_AHEAD), read off the camera's own path at that place of the ride (so it is
   the same picture from above and from below), held in the phone until the bead's way is seen clear (_rideStart),
   eased in from the phone from there and out to the tablet at the end, and never going back. Worked out once for a
   size of screen and the cards' heights. The rest's judgement holds at any pace: the camera may be behind the scroll
   (it waits while the put-away plays, and the page's cards do not), never ahead of it, so the page in any frame is at
   least as far on as a rest would have it, and the office's card, which has passed over the truck where the bead
   may leave, is further past it. A bead that leaves on the way (the frame before had it short of that place) eases in
   from the place of the ride where it left, for a frame of a quick scroll can step well past that place and the bead
   would be found already along the truck; where the picture is a rest's (a jump, a held clock, a fly-past, or the
   ride come back to from below) it is where the rest has it. Scrolled back, it goes back into the phone no later
   than where it left. */
_rideX(u, was) {
const K = this._ckAt, P0 = RIDE_PATH[0][0];
/* (the cards' heights are in the key: where the bead may leave depends on them) */
const id = this._W + 'x' + this._Hh + ':' + K.go + ':' + K.office + ':' + this._geoSig;
let R = this._rideTab;
if (!R || R.id !== id) { const n = 64, q0 = this._rideStart(n); R = this._rideTab = { id: id, xs: this._rideTable(q0, n), q0: q0 }; }
const rush = this._quick(RUSH);
let go = this._rideGo;
if (go && (go.id !== id || u < R.q0)) go = this._rideGo = null;
if (u < R.q0) return P0;
if (this._snap || rush || (!go && (was == null || was >= R.q0))) { if (!go || go.u !== R.q0) go = this._rideGo = { id: id, u: R.q0, xs: R.xs }; }
else if (!go) go = this._rideGo = { id: id, u: u, xs: this._rideTable(u, 64) };
return this._rideAt(go.xs, u);
}

/* The bead's places along the hairline (x in the truck's units) at n + 1 even steps of the ride, for a bead that
   leaves the phone at q0 (see _rideX), its place at any u between them, and its place at q before the table's
   never-going-back (_rideRaw). */
_rideTable(q0, n) {
const xs = [];
let hi = RIDE_PATH[0][0];
for (let i = 0; i <= n; i++) { hi = Math.max(hi, this._rideRaw(q0, i / n)); xs.push(hi); }
return xs;
}
_rideRaw(q0, q) {
const K = this._ckAt, G = this._G, W = this._W, P0 = RIDE_PATH[0][0], P1 = RIDE_PATH[RIDE_PATH.length - 1][0];
const sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
const r = Math.max(0, (q - q0) / (1 - q0)), P = this._camPath(K.go + q * (K.office - K.go)), lin = P0 + (P1 - P0) * r;
const ahead = P ? P.x - G.xF + RIDE_AHEAD * W / (P.z * G.k) : lin, w = sm(r / 0.2) * sm((1 - q) / 0.2);
return Math.min(P1, Math.max(P0, lin + (ahead - lin) * w));
}
_rideAt(xs, u) {
const f = Math.max(0, Math.min(1, u)) * (xs.length - 1), i = Math.min(xs.length - 2, Math.floor(f));
return xs[i] + (xs[i + 1] - xs[i]) * (f - i);
}

/* Where along the ride (0 to 1) the bead may leave the phone on this screen: the first place from which the bead
   itself, at rest, at every place it is drawn over the next RIDE_FREE of the ride (the way it would go from there,
   _rideTable, judged at four places between each step), stands clear of the page's cards by RIDE_GAP and on the
   screen, and at every step from there to the tablet stands clear of them or off the screen: the office's card rises
   with the page, and on most phones it sweeps over the truck's beltline while the bead would be riding, so a bead
   that left before it would be drawn under it further on. The bead is judged, not the phone: the bead goes down from
   the phone's foot onto the beltline at once, and a card's edge can lie between the two, so a phone in the clear
   says nothing of the bead. Where there is no such place (the card has passed only once the phone has left the
   screen at the left) the first place from which every one of those places is clear or off the screen, where no
   card can be seen over it: the bead leaves at the screen's edge. Never the phone's foot alone, for the bead's way
   may run under a card the foot is clear of. The cards' places come from the layout pass (_cardBand), never read
   from the page here. 0 in the wide layout. */
_rideStart(n) {
const K = this._ckAt, G = this._G, geo = this._geo || [], W = this._W, H = this._Hh;
if (this._isWide || !geo.length || !G) return 0;
/* (a point of the hairline, b in the truck's units, with the scroll at rest at q of the ride) */
const at = (q, b) => this._rideSee(K.go + q * (K.office - K.go), b);
const foot = RIDE_PATH[0], L = Math.ceil(RIDE_FREE * n), S = 4;
const on = (s) => s.x > 12 && s.x < W - 12 && s.y > 12 && s.y < H - 12, off = (s) => s.x < -4 || s.x > W + 4 || s.y < -4 || s.y > H + 4;
const tests = [(s) => !!s && !s.hid && on(s), (s) => !!s && (!s.hid || off(s))];
for (let t = 0; t < tests.length; t++) {
const ok = tests[t];
for (let i = 0; i + L <= n; i++) {
if (!ok(at(i / n, foot))) continue;
const xs = this._rideTable(i / n, n);
let all = true;
for (let m = 1; m <= L * S && all; m++) { const q = i / n + m / (n * S), b = this._ridePts(this._rideAt(xs, q)); all = ok(at(q, b[b.length - 1])); }
for (let k = i + L + 1; k <= n && all; k++) { const b = this._ridePts(xs[k]); all = tests[1](at(k / n, b[b.length - 1])); }
if (all) return i / n;
}
}
return (n - L) / n;
}

/* Where a point of the hairline (b, in the truck's units) is on a phone's screen with the camera at rest at the
   page's place y, and whether a page card that can be seen there lies over it (by RIDE_GAP): { x, y, hid }. The
   cards' places from the layout pass (_cardBand). */
_rideSee(y, b) {
const G = this._G, geo = this._geo || [], P = this._camPath(y);
if (!P || !G) return null;
const z = P.z * G.k, px = this._W / 2 + (G.xF + b[0] - P.x) * z, py = this._Hh / 2 + (G.yG + b[1] - P.y) * z;
let hid = false;
for (let i = 0; i < geo.length && !hid; i++) {
const c = this._cardBand(geo[i], y);
if (c && py > c.top - RIDE_GAP && py < c.bot + RIDE_GAP) hid = true;
}
return { x: px, y: py, hid: hid };
}

/* Where one of the page's cards (g, from the layout pass) stands on a phone's screen with the page scrolled to y, in
   screen px, as its fade's ranges, its sticky top and its way in and out have it (index.html's card-in and card-out,
   about the card's middle: on the way in it is dropped by up to 28 px and made smaller by up to 6 percent, on the way
   out dropped by up to 10 and made smaller by up to 4; while the way out plays, it alone moves the card): { top, bot },
   or null where it is faded out (opacity 0.05 or less). Never read from the page. */
_cardBand(g, y) {
const a = g.at, cl = (v) => Math.max(0, Math.min(1, v));
if (!a) return null;
const e = y + g.hs - g.top, pi = cl((e - a[0]) / (a[1] - a[0])), po = cl((e - a[2]) / (a[3] - a[2]));
if (Math.min(1, pi / 0.6) * (1 - po) <= 0.05) return null;
const top = y < g.limit ? Math.max(g.stick, g.top + g.off - y) : g.stick - (y - g.limit);
const sc = po > 0 ? 1 - 0.04 * po : 0.94 + 0.06 * pi, dy = po > 0 ? 10 * po : 28 * (1 - pi), mid = top + g.ch / 2 + dy;
return { top: mid - sc * g.ch / 2, bot: mid + sc * g.ch / 2 };
}

/* Whether the office may begin as far as the tablet goes: once the tablet has shown the bead's arrival for TAB_HOLD.
   Read from the frame before (the tablet is worked out after the office's cue), and only where the tablet was worked
   out in it: where the camera has not reached the tablet, or the tablet is not on the way (past the office), there is
   no arrival to wait for; where the job simply landed (a jump) or came in a flick (FLICK screens a second or more: a
   visitor going on past the office, whose office must not fall behind the page) neither. */
_tabHeld(now) {
if (this._tabWasFc !== this._fc - 1 || this._rideU(true) < 1) return true;
if (!this._tabWas) return !!this._snap || this._quick(FLICK);
return this._tabLand || this._tabArr == null || now - this._tabArr >= TAB_HOLD;
}

/* Whether the page goes at `n` screens a second or more (RUSH: it flies past, things land where they are). */
_quick(n) {
return Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) >= n * (this._vh || 800);
}

/* The tablet on the tailgate, once a frame (its drawing and the checks read it): its finished screen holds the office's
   lines as the office's own state has them (_deskRows: it keeps no count of its own), Mia's from the moment the bead
   arrives; it flashes as the bead arrives and on each request's cue (the rings from the tablet). The office's state is
   read only where the office is drawn this frame (so the office's moments are never stepped from here); past the
   office, the last lines it showed (all three if the page flew past it). */
_tab(T) {
if (this._tabFc === this._fc) return this._tabNow;
this._tabFc = this._fc;
const rd = this._ride(T), now = (this._now || 0) / 1000, still = this._still();
const arrived = rd ? rd.u >= 1 : T >= 3, office = T > 2.5 && (T < 3.56 || this._deskUpWas);
const cc = office ? this._deskCue(T) : null, dr = cc ? this._deskRows(cc) : null;
if (dr) this._tabLast = dr.rows.slice(1);
const later = this._tabLast || [1, 1];
const rows = [arrived ? 1 : 0, dr ? dr.rows[1] : T >= 3 ? later[0] : 0, dr ? dr.rows[2] : T >= 3 ? later[1] : 0];
/* the flash: as the bead arrives (once, on the way down; never where things simply land: motion off, a held clock,
   a jump or a fly-past), and on each request's cue */
if (arrived && !this._tabWas && !this._snap) this._tabArr = now;
if (arrived && !this._tabWas) this._tabLand = !!this._snap || this._quick(FLICK);
if (!arrived) this._tabArr = null;
this._tabWas = arrived; this._tabWasFc = this._fc;
const fa = arrived && this._tabArr != null ? Math.max(0, 1 - (now - this._tabArr) / 0.6) : 0;
let fq = 0;
if (dr && !still) for (const ph of dr.ring) if (ph > 0 && ph < 1) fq = Math.max(fq, 1 - ph);
const flash = Math.max(fa, fq);
if (flash > 0) this._moving = true;
return (this._tabNow = { rows: rows, n: rows.filter((v) => v > 0.5).length, fresh: dr ? dr.fresh.slice() : [arrived && !dr, false, false],
dg: dr ? dr.dg : arrived ? 1 : 0, flash: flash, drawn: false, light: 0, texts: 0 });
}

/* Where the calendar's miniature lies on the tablet's tilted screen, in the truck's units: the screen (its top left
   corner TL, its edges U across and V down), and the one transform that puts the calendar's own drawing (w x h, its
   own units) on it, fitted to the screen's width and centred down it (origin o, a unit across a, a unit down b). The
   tablet draws by it, and the big calendar starts its way out of the tablet from it (see CAL_OUT). */
_tabMini() {
if (this._tabM) return this._tabM;
const TL = [314.4, -76.4], U = [19.4, 1.4], V = [-2.4, 18.4], lu = Math.hypot(U[0], U[1]), lv = Math.hypot(V[0], V[1]);
const w = 300, h = 32 + 3 * 34 + 8, m = 1.2, sc = (lu - 2 * m) / w, v0 = (lv - h * sc) / 2;
return (this._tabM = { TL: TL, U: U, V: V, w: w, h: h, a: [sc * U[0] / lu, sc * U[1] / lu], b: [sc * V[0] / lv, sc * V[1] / lv],
o: [TL[0] + m * U[0] / lu + v0 * V[0] / lv, TL[1] + m * U[1] / lu + v0 * V[1] / lv] });
}

/* The tablet's screen, in the truck's units: the calendar's own drawing (_calDraw) put on the tilted screen by one
   transform, fitted to its width; on a phone, where it is a few px across, a texture with no letters; the flash; a
   gloss wedge that slides with the camera; and, in the dim hours, its soft light on the tailgate (a light-kit bitmap;
   all but nothing at noon). */
_tabDraw(ctx, T, lit) {
const tb = this._tab(T), D = this._desk;
if (!D) return;
const S = this._tabMini(), TL = S.TL, U = S.U, V = S.V;
const st = { mini: true, tex: !this._isWide, x: 0, y: 0, w: S.w, h: S.h, cs: 1, op: 1, rowH: 34, nShow: 3, rows: tb.rows, fresh: tb.fresh, dg: tb.dg,
title: D.title, count: D.count, lines: D.rows };
ctx.save();
ctx.globalAlpha = lit;
ctx.transform(S.a[0], S.a[1], S.b[0], S.b[1], S.o[0], S.o[1]);
/* (for the page's self-checks: what is drawn while the tablet's screen is) */
this._inTab = true; this._calDraw(ctx, st); this._inTab = false;
ctx.restore();
/* the screen's points at (s, t), 0 to 1 across and down */
const at = (q) => [TL[0] + q[0] * U[0] + q[1] * V[0], TL[1] + q[0] * U[1] + q[1] * V[1]];
if (tb.flash > 0.01) { ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * tb.flash).toFixed(3) + ')'; this._poly(ctx, [[0, 0], [1, 0], [1, 1], [0, 1]].map(at)); ctx.fill(); }
/* the gloss: a slanted band across the glass, its place from the camera's, cut to the screen's edges */
const c = 0.5 - (this._cam.x - this._G.xF - 323) / 46, band = [[c - 0.2, 0], [c - 0.06, 0], [c + 0.16, 1], [c + 0.02, 1]];
let poly = band;
for (const [k, e] of [[1, 0], [-1, -1]]) {
const inside = (q) => k * q[0] >= e, out = [];
for (let i = 0; i < poly.length; i++) {
const a = poly[i], b = poly[(i + 1) % poly.length];
if (inside(a)) out.push(a);
if (inside(a) !== inside(b)) { const r = (e * k - a[0]) / (b[0] - a[0]); out.push([e * k, a[1] + (b[1] - a[1]) * r]); }
}
poly = out;
}
if (poly.length > 2) { ctx.fillStyle = 'rgba(255,255,255,' + (0.13 * lit).toFixed(3) + ')'; this._poly(ctx, poly.map(at)); ctx.fill(); }
/* its light on the tailgate in the dim hours (while the street is the job's: none on the report, where the truck is
   only the place he left) */
const la = T < 3.6 ? lit * (0.03 + 0.5 * (this._L ? this._L.win : 0)) + 0.25 * tb.flash : 0;
if (la > 0.01) {
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('tab', 64, [[0, 1], [1, 0]], [190, 220, 255]), 322, -55, 24, Math.min(1, la));
ctx.globalCompositeOperation = 'source-over';
}
tb.drawn = true; tb.light = la; tb.tex = st.tex;
}

/* The hairline's points from the phone up to x (the path cut there), in the truck's units. */
_ridePts(x) {
const out = [RIDE_PATH[0]];
for (let i = 1; i < RIDE_PATH.length; i++) {
const a = RIDE_PATH[i - 1], b = RIDE_PATH[i];
if (x >= b[0]) { out.push(b); continue; }
const q = (x - a[0]) / (b[0] - a[0] || 1);
out.push([a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]);
break;
}
return out;
}

/* The call's state for the frame, worked out once a frame, since the truck, the man on the roof and the cards all
   read it: which moments the scroll has reached (with 24 px of give on the way back up, and the put-away CALL_AWAY px
   into the next scene), the chain of moments, and what the phone on the dash does: its screen (lit as the call
   comes in, a burst of light with each ring, steady once Mia answers, dimmed once the job is booked and dark once
   the call is put away) and its shake in step with the ring; and whether he looks toward it (while it rings).
   With motion off the chain is held at the rest of the latest moment reached; a tool's clock may pose `moment`,
   seconds into it, as for the attic. */
_callCue(T) {
if (!this._call) return null;
const K = this._cCue;
if (K && K.fc === this._fc) return K;
const tight = !this._callRoomy, P = this._callPlan(tight), now = (this._now || 0) / 1000, u = this._callU || 0, AWAY = CALL_MOMENTS.length;
const reached = CALL_MOMENTS.map((m, k) => this._on('call.m' + k, u, m, 24 / (this._callSpan || 710))).concat(this._on('call.away', T, 2 + CALL_AWAY / 1300));
let top = -1;
for (let k = 0; k < reached.length; k++) if (reached[k]) top = k;
let stl = this._still() ? [top, top < 0 ? 0 : Infinity] : null;
if (!stl && this._posed && this._posed.moment != null && T < 2.5 && top >= 0 && top < AWAY) stl = [top, this._posed.moment];
const ch = this._chain('call', reached, P, stl), M = ch.m;
for (let k = 0; k < M.length; k++) if (!this._snap && M[k].s != null && !M[k].skip && now < ch.due(k, P[k].end)) this._moving = true;
/* seconds into each moment as its picture shows them; a moment the page flew past is finished at once (its steps are
   not played out later on the clock) */
const x = M.map((m, k) => (m.h != null && !m.w && now >= m.h ? Infinity : ch.x(k))), f0 = P[0].fx, f2 = P[2].fx;
/* a burst of the ring: 1 while it sounds, with a quick rise and fall */
let env = 0;
if (x[0] != null && isFinite(x[0])) for (const b of [f0.ring, f0.ring + RING[0] + RING[1]]) { const r = x[0] - b; if (r > 0 && r < RING[0]) env = Math.max(env, Math.min(1, r / 0.03, (RING[0] - r) / 0.05)); }
const answered = x[0] != null && now >= ch.due(0, f0.answer);
/* (for the page's self-checks: the phone has rung) */
if (env > 0 && !this._snap) this._callRang = true;
/* (the sound button's invitation keeps the phone's time: from the start of its first burst; see _sndStep) */
if (env > 0 && !this._snap && this._sndBell == null) this._sndBell = now - Math.max(0, x[0] - f0.ring);
/* The job leaving (CALL_CAP): seconds into it; Infinity once it has simply happened (the put-away begun at a flick or
   while the page flew past, or the scene landing finished); -1 before the put-away. The phone answers the capsule
   with a short flash (`took`), stays dim with the job in it, and goes dark once the job has left along the truck
   (the camera has left the cab, _rideU). */
const xa = x[AWAY], cap = xa == null || xa < 0 ? -1 : M[AWAY].fast || !isFinite(xa) ? Infinity : xa;
const took = cap >= CALL_CAP[1] && cap < CALL_CAP[2] ? 1 - (cap - CALL_CAP[1]) / (CALL_CAP[2] - CALL_CAP[1]) : 0;
const left = xa != null && this._rideU(true) > 0;
const base = x[0] == null || left ? 0 : xa != null ? 0.4 : !answered ? 0.55 : x[2] != null && x[2] >= f2.dim ? 0.4 : 1;
const scr = this._to('call.screen', base, 14, 1);
return (this._cCue = {
fc: this._fc, P: P, M: M, ch: ch, now: now, stl: stl, x: x, tight: tight, env: env, answered: answered, cap: cap, took: took,
screen: Math.min(1, scr + 0.45 * env + 0.6 * took), shake: 0.45 * env * Math.sin(now * 6.2832 * 22),
look: this._to('call.look', x[0] != null && !answered ? 1 : 0, 10, 1)
});
}

/* Mia's scene. His phone rings on the truck's dash while he is on the roof; Mia answers, the caller asks what callers
   ask and Mia answers, twice over, and the job lands on his calendar: three moments on the clock (see _callPlan). The
   cards are those of the attic's card layer (_cardSt, this._cards): the caller's words on paper, coming from the left
   and from in front; Mia's on glass, opening out of the phone along a string and turning to face the caller's; the
   pill that hangs from the phone; the result, dropping under Mia's card on the heavier spring. They hang between the
   eave he kneels above and the truck's roof, a question over its answer (or one at a time on a small phone), and are
   laid out from what is wanted, never from what happens to show (see _come). Drawn here, into the canvas: the
   strings from the phone, the ripples that leave it while the caller speaks or it rings, and the bead.
   The words are read from the page (index.html, [data-call]). */
_reception(ctx, W, H, t, T) {
const D = this._call, cc = this._callCue(T);
this._callLive = []; this._callBoxes = []; this._callStrings = []; this._callNow = null;
if (!D || !cc) return;
const P = cc.P, M = cc.M, ch = cc.ch, now = cc.now, stl = cc.stl, AWAY = CALL_MOMENTS.length, G = this._G, F = this._FONT, WT = this._callWords || [];
const s = this._sB || Math.min(1.12, W / 390), cs = s, tight = cc.tight;
this._screen(ctx);
/* the phone on the dash (its top, where the strings and Mia's cards come from), and the bottom of the eave */
const pp = this._pt(G.k, G.xF + 106, G.yG - 69), eave = this._pt(1, 0, -139)[1], phone = { x: pp[0], y: pp[1] - 6 * s };
/* (the band the cards may use across: the screen less 12 px each side on a phone, the free part in the wide layout) */
const Fw = this._isWide && this._frC ? this._frC : null, fw = Fw ? this._free(1) : null, lo = Fw ? Fw[0] + CARD_LEFT_WIDE : 12, hi = Fw ? fw.x + fw.w - 12 : W - 12;
const maxW = Math.min(hi - lo, 372 * s);
const box = D.say.map((l) => this._sayBox(ctx, l, s, maxW));
/* the pill (the ringing call, then Mia's answer), and the job on the calendar */
ctx.font = '600 ' + (15 * s) + 'px ' + F;
const hP = 46 * s, wRing = hP / 2 + 44 * s + ctx.measureText(D.ring).width, wAns = hP / 2 + 84 * s + ctx.measureText(D.answered).width;
ctx.font = '500 ' + (13.5 * s) + 'px ' + F;
const wNote = ctx.measureText(D.booked[1]).width;
ctx.font = '700 ' + (15.5 * s) + 'px ' + F;
const wT = ctx.measureText(D.booked[0]).width, hC = 62 * s, wC = 82 * s + Math.max(wNote, wT);
/* the capsule it narrows to as the job leaves: the booked time alone, 14 px each side of it */
const wCap = Math.min(wC, wT + 28 * s), hCap = 30 * s;
const sm = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
let widest = Math.max(wAns, wC);
for (let i = 0; i < box.length; i++) widest = Math.max(widest, box[i].w);
/* every card starts at the same left edge: over the truck's cab where there is room, at the screen's edge on a phone;
   the upper place under the eave, the lower one sitting on the truck's roof */
const x0 = Math.max(lo, Math.min(hi - widest, pp[0] - 150 * s));
/* (on a wide screen the lower place's foot keeps CALL_GLASS_WIDE px above the cab's glass, as the camera stands now:
   on a short window the room down to the roof is less than the cards' room, and the foot stood in the glass) */
const glassTop = Fw ? Math.min(...CAB_GLASS.map((q) => this._pt(G.k, G.xF + q[0], G.yG + q[1])[1])) : Infinity;
const yTop = Math.max(Fw ? CARD_TOP_WIDE : this._tops[1] + 14, eave + 8), yBot = Math.min(yTop + CALL_ROOMY * s, glassTop - CALL_GLASS_WIDE);
const fr = this._free(1), TP = 6.2832;
/* the anchors for the cards: the scene's scale, the camera's hand-held sway (the cards sway with the street at rest),
   and daylight (paper at its full white) */
const an = { s: s, cs: cs, t: t, sway: [-1.6 * Math.sin(t * 0.23), -0.9 * Math.sin(t * 0.31 + 1)], light: { torch: 0, flash: 0, veil: 0, lens: [W / 2, -H], day: 1 } };
const due = (k, v) => (M[k].s == null ? Infinity : ch.due(k, v)), ms = (v) => (isFinite(v) ? v * 1000 : null);
/* the cards, in the order of the story: wanted once their cue is due, until one of their `outs` is (or the put-away) */
const cards = [];
for (let k = 0; k < AWAY; k++) for (const cd of P[k].cards) {
const kind = cd.kind || 'say', b = kind === 'say' ? box[cd.i] : null, dIn = due(k, cd.in), reached = now >= dIn;
let out = M[k].skip ? now : Infinity, why = -1;
/* (the result is the job: at the put-away it is wanted until it is in the phone, unless that has simply happened) */
for (const o of cd.outs.concat([[AWAY, kind === 'booked' && isFinite(cc.cap) ? CALL_CAP[1] : 0]])) { const d = due(o[0], o[1]); if (d <= now && d < out) { out = d; why = o[0]; } }
const up = cd.up != null && now >= due(k, cd.up);
cards.push({ key: cd.key, kind: kind, k: k, cd: cd, box: b, w: kind === 'pill' ? wAns : kind === 'booked' ? wC : b.w, h: kind === 'pill' ? hP : kind === 'booked' ? hC : b.h,
reached: reached, replaced: out <= now, away: why === AWAY, at: out <= now ? ms(out) : reached ? ms(dIn) : null, slot: up ? 0 : cd.slot,
mia: kind === 'say' && D.say[cd.i].who === 'mia', home: kind !== 'say' });
}
/* who is speaking: a card's words are said from its cue on, and its sign speaks while they come (a hurried moment
   says what it has left at once) */
const voice = (it) => {
if (it.kind !== 'say') return { said: null, n: -1 };
const vv = this._vSaid('call', it.cd.i, now);
if (vv) return vv;
const wt = WT[it.cd.i], t0 = ch.due(it.k, it.cd.say), hu = M[it.k].h;
if (!wt || !(now - t0 < wt.last + 0.3) || (hu != null && now >= hu)) return { said: null, n: -1 };
if (now < t0) return { said: 0, n: -1 };
let n = 0;
while (n < wt.at.length && wt.at[n] <= now - t0) n++;
return { said: n, n: n, kick: n ? Math.exp(-(now - t0 - wt.at[n - 1]) / 0.12) : 0, t0: t0, last: wt.last };
};
/* One flight at a time: the cards that go are taken first, so a card that comes waits its turn after them. A card
   done goes up under the page's card (on a wide screen up to the header's edge, fading); the pill and the result go into the phone, the pill back where it came from,
   the result down its string (and, scrolled back above the booking, back up into Mia's card). */
const kept = this._saidKept || (this._saidKept = {});
for (const pass of [0, 1]) for (const it of cards) {
it.want = it.reached && !it.replaced;
if (it.want !== (pass === 1)) continue;
const pa = this._come(it.key, it.reached, it.replaced, 'call', it.at);
it.p = pa[0]; it.a = pa[1]; it.x = x0;
it.yW = tight || it.slot === 0 ? yTop : yBot - it.h;
it.y = this._place(it.key + '.y', it.want ? it.yW : it.replaced && !it.home && it.p > 0 ? (Fw ? CARD_TOP_WIDE : this._tops[1] - it.h - 10 * cs) : null, it.p * it.a > 0);
it.v = voice(it);
if (it.want) kept[it.key] = it.v.said;
else { const w = kept[it.key]; it.v = { said: w ? w : null, n: -1 }; }
}
const mia2 = cards.find((c) => c.mia && c.k === 2), q1 = cards.find((c) => c.key === 'call.pop0');
const x2 = M[2].s == null ? null : cc.x[2], f2 = P[2].fx;
let up = false, beadFrom = null;
const sts = [];
for (const it of cards) {
if (!(it.a * it.p > 0.004)) continue;
/* (the job gone into the phone as a capsule: nothing of the card is left to show) */
if (it.kind === 'booked' && it.away && isFinite(cc.cap)) continue;
up = true;
let st;
if (it.home) {
const leaving = !it.want;
const from = it.kind === 'pill' || it.away || !mia2 ? phone : { x: mia2.x + Math.min(34 * cs, mia2.w * 0.3), y: mia2.y + mia2.h };
st = this._cardSt(it.key, it.kind, it.x, it.y, it.w, it.h, leaving ? it.p * it.a : it.p, leaving ? 1 : it.a, false, leaving, from, fr, an, phone);
st.kind = it.kind;
if (it.kind === 'pill') {
/* the pill: its width springs from the ringing call's to the answer's, the handset turns into a tick, and five
   voice bars rise and sink to an idle that lives; while the caller speaks its disc listens */
const wv = this._to('call.pillW', cc.answered ? 1 : 0, 15, 0.55), fl = this._to('call.flip', cc.answered ? 1 : 0, 20, 1);
const since = cc.answered ? cc.x[0] - P[0].fx.answer : -1, bump = since < 0 ? 0 : since < 0.15 ? since / 0.15 : Math.exp(-(since - 0.15) / 0.2), lt = this._lifeT || 0;
st.sx = (wRing + (wAns - wRing) * wv) / wAns; st.flip = fl; st.wig = 14 * cc.env * Math.sin(now * TP * 11);
st.bars = [0.7, 1, 0.85, 0.95, 0.6].map((pk, i) => { const idle = 0.42 + 0.12 * Math.sin(lt * 2.6 + i * 1.9); return idle + (pk - idle) * bump; });
st.listen = q1 && q1.v.n >= 0 ? q1.v.kick : 0;
if (cc.answered && !this._still()) this._life = 2;
} else {
st.title = D.booked[0]; st.note = D.booked[1];
st.tick = x2 == null ? 1 : Math.max(0, Math.min(1, (x2 - f2.tick) / 0.3));
if (st.tick < 1 && it.want) this._moving = true;
/* The job leaves (CALL_CAP): the card narrows from its left end to the capsule (`cap`, its body by the scales sx and
   sy, the time keeping its own size), then slides down its string into the phone, its string's end leading,
   growing smaller and fading in its last quarter. Its string runs from the capsule's middle. */
const n = it.want && cc.cap > 0 ? sm(cc.cap / CALL_CAP[0]) : 0, g = it.want && cc.cap > 0 ? sm((cc.cap - CALL_CAP[0]) / (CALL_CAP[1] - CALL_CAP[0])) : 0;
st.cap = n; st.sx = 1 + (wCap / it.w - 1) * n; st.sy = 1 + (hCap / it.h - 1) * n;
st.au = 31 * cs + (wCap / 2 - 31 * cs) * n - it.w / 2; st.av = st.sy * it.h / 2 - 6;
if (g > 0) {
const e0 = this._cards.pt(st, st.au, st.av), tx = phone.x + (e0[0] - phone.x) * (1 - g), ty = phone.y + (e0[1] - phone.y) * (1 - g);
st.k *= 1 - 0.8 * g;
for (let i = 0; i < 2; i++) { const e = this._cards.pt(st, st.au, st.av); st.cx += tx - e[0]; st.cy += ty - e[1]; }
st.op *= 1 - sm((g - 0.75) / 0.25);
}
}
} else {
/* scrolled back, a card goes back the way it came; done, it keeps its size and fades as it goes up */
const back = !it.want && !it.replaced, pop = back ? it.p * it.a : it.p, al = back ? 1 : it.a;
/* (the caller's words come from far away, from the left: on a wide screen from no further than the free part's
   left edge, so they never pass over the words' column) */
const yx = Fw ? it.x + it.w / 2 - Math.max(0, it.x + it.w / 2 - lo - 0.61 * it.w) / 0.3 : -0.5 * W;
st = this._cardSt(it.key, it.mia ? 'spex' : 'you', it.x, it.y, it.w, it.h, pop, al, it.replaced && !it.want, !it.want, it.mia ? phone : { x: yx, y: it.y + it.h / 2 }, fr, an, phone);
let sign = 'rest', kick = 0, beat = 0;
if (it.v.n >= 0) { sign = 'speak'; kick = it.v.kick; beat = it.v.n; }
else if (!it.mia) { const ans = cards.find((c) => c.mia && c.k === it.k && c.v && c.v.n >= 0 && c.a * c.p > 0.004); if (ans) { sign = 'listen'; kick = ans.v.kick; beat = ans.v.n; } }
st.kind = 'say'; st.box = it.box; st.said = it.v.said; st.sign = sign; st.kick = kick; st.beat = beat;
/* the caller speaks far away: ripples leave the phone while the words come */
if (!it.mia && it.v.n >= 0 && it.v.peaks) {
/* (his voice heard: a ring leaves on each stress of it, the peaks of its loudness) */
for (const pk of it.v.peaks) {
const ph = (it.v.k - pk) / 0.8;
if (ph < 0 || ph >= 1) continue;
ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - ph) * it.a).toFixed(3) + ')'; ctx.lineWidth = 1.8 * s;
ctx.beginPath(); ctx.arc(pp[0], pp[1], (8 + ph * 30) * s, 0, TP); ctx.stroke();
}
this._life = 2;
} else if (!it.mia && it.v.n >= 0) {
const age = now - it.v.t0, fade = Math.max(0, Math.min(1, (it.v.last + 0.3 - age) / 0.3));
for (let i = 0; i < 2; i++) {
if (age < i * 0.4) continue;
const ph = (age * 1.25 + i * 0.5) % 1;
ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * (1 - ph) * fade * it.a).toFixed(3) + ')'; ctx.lineWidth = 1.8 * s;
ctx.beginPath(); ctx.arc(pp[0], pp[1], (8 + ph * 30) * s, 0, TP); ctx.stroke();
}
this._life = 2;
}
}
/* its string, from the phone to a point 6 px in under the card's lower edge: the pill's disc, near the left end
   of Mia's card, the result's disc; the caller is not here, so the caller's card has none */
if (it.mia || it.home) {
const ux = it.kind === 'pill' ? hP / 2 : it.kind === 'booked' ? 31 * cs : Math.min(34 * cs, it.w * 0.3);
const end = it.kind === 'booked' ? this._cards.pt(st, st.au, st.av) : this._cards.pt(st, ux - it.w / 2, it.h / 2 - 6);
this._string(ctx, phone.x, phone.y, end[0], end[1], 0.85 * it.a * Math.min(1, it.p));
this._callStrings.push([it.key, end[0], end[1]]);
if (it.kind === 'booked' && it.want) beadFrom = end;
}
sts.push(st);
}
/* while it rings, two ripples leave the phone with each burst */
if (cc.env > 0) for (let i = 0; i < 2; i++) {
const ph = (now * 2.6 + i * 0.5) % 1;
ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - ph) * cc.env).toFixed(3) + ')'; ctx.lineWidth = 2 * s;
ctx.beginPath(); ctx.arc(pp[0], pp[1], (9 + ph * 34) * s, 0, TP); ctx.stroke();
}
/* the booking kept: a bead of light runs down the result's string into the phone */
const bq = beadFrom && x2 != null && isFinite(x2) ? (x2 - f2.bead) / 0.5 : -1;
if (bq > 0 && bq < 1) {
const e = bq * bq * (3 - 2 * bq), bx = beadFrom[0] + (phone.x - beadFrom[0]) * e, by = beadFrom[1] + (phone.y - beadFrom[1]) * e;
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('bead', 32, [[0, 1], [1, 0]], [255, 244, 214]), bx, by, 8 * s, 0.75);
ctx.globalCompositeOperation = 'source-over';
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(bx, by, 2.3 * s, 0, TP); ctx.fill();
}
for (let i = 0; i < sts.length; i++) this._cards.put(sts[i]);
/* the office's page card waits while a card of the call is up (see _wait) */
this._deskWait = up && !this._still() && !this._isWide;
this._callUp = up && !this._still();
/* What shows, for the page's self-checks: what the latest moment reached rests on (with motion off or a posed
   moment, what that picture shows), named from the moment it is reached, top to bottom, with its place at rest */
let kTop = -1;
for (let k = 0; k < AWAY; k++) if (M[k].s != null) kTop = k;
const away = M[AWAY].s != null && now >= M[AWAY].s;
if (kTop >= 0 && !away) {
const lim = stl && stl[0] === kTop ? stl[1] : Infinity, at = (k, v) => k < kTop || (k === kTop && v <= lim);
const rest = cards.filter((c) => at(c.k, c.cd.in) && !c.cd.outs.some((o) => at(o[0], o[1])));
const slot = (c) => (tight ? 0 : c.cd.up != null && at(c.k, c.cd.up) ? 0 : c.cd.slot);
rest.sort((a, b) => slot(a) - slot(b));
for (const c of rest) {
const ring = c.kind === 'pill' && kTop === 0 && lim < P[0].fx.answer, w = c.kind === 'pill' ? (ring ? wRing : wAns) : c.w;
this._callBoxes.push([c.kind === 'say' ? c.box.who : c.kind === 'pill' ? (ring ? 'ring' : 'answered') : 'booked', x0, slot(c) === 0 ? yTop : yBot - c.h, w, c.h]);
this._callLive.push(c.kind === 'say' ? c.box.rows.join(' ') : c.kind === 'booked' ? D.booked[0] : ring ? D.ring : D.answered);
}
}
const shown = cards.filter((c) => c.a * c.p > 0.004);
this._callNow = {
top: kTop, away: away, ring: cc.env, answered: cc.answered, look: cc.look, screen: cc.screen, cards: shown.length,
booked: cards.some((c) => c.kind === 'booked' && c.want), tick: (sts.find((x) => x.kind === 'booked') || {}).tick,
said: cards.map((c) => (c.v && c.v.said != null ? c.v.said : c.a * c.p > 0.004 ? 'all' : 0)),
partial: shown.some((c) => c.kind === 'say' && c.v.said != null && c.v.said < (WT[c.cd.i] ? WT[c.cd.i].at.length : 0)),
playing: M.some((m, k) => !this._snap && m.s != null && !m.skip && now < ch.due(k, P[k].end))
};
}

/* The Spex Business scene's moments, each with its cards (`in`, `outs` as in _callPlan), what it does (`fx`), when it
   is over (`end`) and its short form (`short`, see _chain).
   - The calendar: it comes out of the tablet (`CAL_OUT`): a thread shoots up from the tablet, the card unfolds from
     the tablet's own screen to its place, and Mia's job slides up into its first line with its tag black a second
     (`fresh`, `stale`). At a flick or a jump it is simply there.
   - Dana's email: it comes in from the right edge, a reading light passes over it at the pace of its words (`read`,
     `readS`); the reply turns out of it like a hinge, or on a small phone (`tight`) is its other face (`open`,
     `flip`), and says its words (`a`); a capsule carries the job from the reply into the calendar (`cap`, `land`),
     the count rolls on, and a bead runs down the thread into the tablet (`bead`).
   - Marcus's form: the same, a little later and slower; then the three doors (`pay`): the tags pulse top to bottom,
     the count pops, and one band of light crosses the calendar. The calendar stands whole after it before the end.
   - The put-away, as the next scene begins: the words go up, the calendar back down its thread into the tablet.
   Each reply stands whole HEARD_S at least, also in short form, and so does the calendar with its last line. */
_deskPlan(tight) {
const C = this._dPlans || (this._dPlans = {});
if (C[tight]) return C[tight];
const W = this._deskWords || [], wl = (i) => (W[i] ? W[i].last : 0), M = [];
M.push({ cards: [{ key: 'desk.cal', kind: 'cal', in: 0, outs: [] }], fx: { fresh: CAL_OUT.line[0], stale: CAL_OUT.line[0] + 1 }, end: 1.5 });
M[0].short = [[0, 0], [M[0].end, 0.5]];
/* (the second request comes a little later, once the first moment's two cards have gone, is read a little slower,
   and its sign acts otherwise) */
const pair = (e, lead, slow) => {
const iq = 2 * e, read = lead + 0.35, readS = (wl(iq) + 0.3) * slow, open = read + readS + ANSWER_S - 0.3, a = open + 0.45;
const cap = a + wl(iq + 1) + 0.3, land = cap + 0.55;
return { lead: lead, read: read, readS: readS, open: open, flip: open + 0.15, a: a, said: a + wl(iq + 1), cap: cap, land: land, bead: land + 0.15 };
};
const f1 = pair(0, 0, 1), f2 = pair(1, 0.2, 1.25);
f2.pay = f2.land + 0.6;
M.push({ cards: [{ key: 'desk.pop0', i: 0, in: 0, outs: tight ? [[1, f1.flip]] : [[2, 0]], slot: 0 },
{ key: 'desk.pop1', i: 1, in: tight ? f1.flip : f1.open, say: f1.a, outs: [[2, 0]], slot: tight ? 0 : 1 }], fx: f1, end: Math.max(f1.said + HEARD_S, f1.bead + 0.5) + 0.15 });
M[1].short = [[0, 0], [f1.open, 0.35], [f1.said, 0.75], [M[1].end, 0.75 + Math.max(HEARD_S, 0.95)]];
M.push({ cards: [{ key: 'desk.pop2', i: 2, in: f2.lead, outs: tight ? [[2, f2.flip]] : [], slot: 0 },
{ key: 'desk.pop3', i: 3, in: tight ? f2.flip : f2.open, say: f2.a, outs: [], slot: tight ? 0 : 1 }], fx: f2, end: f2.pay + 1.1 + 0.4 });
M[2].short = [[0, 0], [f2.open, 0.4], [f2.said, 0.8], [f2.land + 0.4, 1.25], [f2.pay + 1.1, 1.75], [M[2].end, 2.15]];
M.push({ cards: [], fx: {}, end: 0.45, cascade: true });
return (C[tight] = M);
}

/* The office's state for the frame, worked out once a frame: which moments the scroll has reached (24 px of give on
   the way back up, the put-away DESK_AWAY px into the next scene), and the chain of moments. None begins before the
   street's camera has arrived at the tailgate, nor while a card of the call is up. With motion off the chain is held
   at the rest of the latest moment reached; a tool's clock may pose `moment`, seconds into it. */
_deskCue(T) {
if (!this._desk) return null;
const K = this._dCue;
if (K && K.fc === this._fc) return K;
const tight = !this._deskRoomy, P = this._deskPlan(tight), now = (this._now || 0) / 1000, u = this._deskU || 0, AWAY = DESK_MOMENTS.length;
const S = this._camS, set = this._still() || this._snap || (!!S && S.lead >= this._ckAt.office - 1 && !this._callUpWas && this._tabHeld(now));
const reached = DESK_MOMENTS.map((m, k) => this._on('desk.m' + k, u, m, 24 / (this._deskSpan || 435)) && set).concat(this._on('desk.away', T, 3 + DESK_AWAY / 1300));
let top = -1;
for (let k = 0; k < reached.length; k++) if (reached[k]) top = k;
let stl = this._still() ? [top, top >= 0 ? Infinity : 0] : null;
if (!stl && this._posed && this._posed.moment != null && T >= 2.5 && top >= 0 && top < AWAY) stl = [top, this._posed.moment];
const ch = this._chain('desk', reached, P, stl), M = ch.m;
for (let k = 0; k < M.length; k++) if (!this._snap && M[k].s != null && !M[k].skip && now < ch.due(k, P[k].end)) this._moving = true;
const x = M.map((m, k) => (m.h != null && !m.w && now >= m.h ? Infinity : ch.x(k)));
return (this._dCue = { fc: this._fc, P: P, M: M, ch: ch, now: now, stl: stl, x: x, tight: tight });
}

/* The Spex Business scene. The office runs itself on the tailgate while he is on the roof: three moments on the
   clock (see _deskPlan). The calendar hangs over the tablet on its thread; the requests come in over it from the
   right, each with its reply under it (or in its place on a small phone), and are laid out from what is wanted, never
   from what happens to show (see _come). The cards are page cards (_cardSt, this._cards); drawn here, into the
   canvas: the thread, the rings from the tablet as a request lands, and the bead.
   The words are read from the page (index.html, [data-desk]). */
_office(ctx, W, H, t, T) {
const D = this._desk, cc = this._deskCue(T);
this._deskLive = []; this._deskBoxes = []; this._deskNow = null;
if (!D || !cc) return;
const P = cc.P, M = cc.M, ch = cc.ch, now = cc.now, stl = cc.stl, X = cc.x, AWAY = DESK_MOMENTS.length, G = this._G, WT = this._deskWords || [];
const s = this._sC || Math.min(1.12, W / 390), cs = s, tight = cc.tight, TP = 6.2832;
const cl = (v) => Math.max(0, Math.min(1, v)), sm = (v) => { const q = cl(v); return q * q * (3 - 2 * q); };
this._screen(ctx);
/* the top of the tablet on the tailgate, and its middle */
const tp = this._pt(G.k, G.xF + 324, G.yG - 79), tc = this._pt(G.k, G.xF + 323, G.yG - 66), tab = { x: tp[0], y: tp[1] - 4 * s };
const fr = this._free(2), maxW = Math.min(W - 24, 372 * s);
const box = D.say.map((l) => this._sayBox(ctx, l, s, maxW));
let slot = 0;
for (const b of box) slot = Math.max(slot, b.h);
const headH = 32 * s, calW = Math.min(W - 24, 300 * s), nGap = tight ? 1 : 2, yMin = this._isWide ? CARD_TOP_WIDE : this._tops[2] + 14;
/* (the stack's right edge: the screen's on a phone; on a wide screen over the tablet, DESK_WIDE_OVER of the calendar's
   width right of it, inside the free part and never into the words' column, in whole px) */
let cr = W - 12;
if (this._isWide && this._frC) { let wd = calW; for (const b of box) wd = Math.max(wd, b.w); cr = Math.round(Math.max(this._frC[0] + CARD_LEFT_WIDE + wd, Math.min(fr.x + fr.w - 12, tab.x + DESK_WIDE_OVER * calW))); }
/* The cards stand between the page's card and the top of the tablet. A phone's screen may not have the room for
   them all: there the gaps between them close first, then the calendar's lines draw closer, so that no card ever
   covers the tablet the jobs come from. */
/* The room is measured to the tablet along the camera's own path through the office (from where the office begins to
   where the camera waits for its cards, with nothing laid on it), where the tablet stands highest, less what the
   breath can move it (4 units): so a place on the page is the same picture however it was reached, and the cards
   stand still as the camera creeps and breathes. */
const fitK = W + 'x' + H + ':' + this._ckAt.office + ':' + this._ckAt.spex;
if (!this._deskFit || this._deskFit.k !== fitK) {
let lo = Infinity;
for (let i = 0; i <= 8; i++) { const P = this._camPath(this._ckAt.office + (this._ckAt.spex - this._ckAt.office) * i / 8); lo = Math.min(lo, this._Hh / 2 + (G.yG - 79 - P.y) * P.z * G.k); }
this._deskFit = { k: fitK, tab: lo };
}
const tabRest = this._deskFit.tab - 4 * s;
let gap = 8 * s, rowH = 34 * s, over = slot * (tight ? 1 : 2) + nGap * gap + headH + 3 * rowH + 8 * s - (tabRest - 4 * s - yMin);
if (over > 0) { const g = Math.min(4 * s, over / nGap); gap -= g; over -= g * nGap; }
if (over > 0) rowH -= Math.min(8 * s, over / 3);
let hCal = headH + 3 * rowH + 8 * s;
/* with room, a request and its reply sit one above the other; without, the reply takes the request's place */
const exH = tight ? slot : slot * 2 + gap;
let yTop = Math.max(yMin, tp[1] - (exH + gap + hCal) - 26 * s), yCal = yTop + exH + gap;
/* On the smallest phones even that runs the calendar off the screen's bottom, so the newest line, the one the story
   is about, would be cut. There the card shows only the lines that fit (at least one, with 10 px under it), the
   newest at the bottom; the older ones go up and out of its window. The tablet is then out of sight under it. */
let nShow = 3;
const room = H - 10 - yCal - headH - 8 * s;
if (room < 3 * rowH) {
nShow = Math.max(1, Math.min(3, Math.floor(room / rowH)));
if (nShow === 1 && room < rowH) rowH = Math.max(room, 20 * s);
hCal = headH + nShow * rowH + 8 * s;
yTop = Math.max(yMin, tp[1] - (exH + gap + hCal) - 26 * s); yCal = yTop + exH + gap;
}
const an = { s: s, cs: cs, t: t, sway: [-1.6 * Math.sin(t * 0.23), -0.9 * Math.sin(t * 0.31 + 1)], light: { torch: 0, flash: 0, veil: 0, lens: [W / 2, -H], day: 1 } };
const due = (k, v) => (M[k].s != null ? ch.due(k, v) : Infinity), ms = (v) => (isFinite(v) ? v * 1000 : null);
const xs = (k) => (M[k].s == null ? null : X[k]);
const cards = [];
for (let k = 0; k < AWAY; k++) for (const cd of P[k].cards) {
const kind = cd.kind || 'say', b = kind === 'say' ? box[cd.i] : null, dIn = due(k, cd.in), reached = now >= dIn;
let out = M[k].skip ? now : Infinity, why = -1;
for (const o of cd.outs.concat([[AWAY, 0]])) { const d = due(o[0], o[1]); if (d <= now && d < out) { out = d; why = o[0]; } }
const w = kind === 'cal' ? calW : b.w, h = kind === 'cal' ? hCal : b.h;
cards.push({ key: cd.key, kind: kind, k: k, cd: cd, box: b, w: w, h: h, x: cr - w, reached: reached, replaced: out <= now, away: why === AWAY,
at: out <= now ? ms(out) : reached ? ms(dIn) : null, yW: kind === 'cal' ? yCal : tight || cd.slot === 0 ? yTop + slot - h : yTop + slot + gap,
biz: kind === 'say' && D.say[cd.i].who === 'biz' });
}
/* a reply's words are said from its cue on (a hurried moment says what it has left at once); a request is read */
const voice = (it) => {
if (!it.biz) return { said: null, n: -1 };
const wt = WT[it.cd.i], t0 = ch.due(it.k, it.cd.say), hu = M[it.k].h;
if (!wt || !(now - t0 < wt.last + 0.3) || (hu != null && now >= hu)) return { said: null, n: -1 };
if (now < t0) return { said: 0, n: -1 };
let n = 0;
while (n < wt.at.length && now - t0 >= wt.at[n]) n++;
return { said: n, n: n, kick: n ? Math.exp(-(now - t0 - wt.at[n - 1]) / 0.12) : 0 };
};
/* One flight at a time: the cards that go are taken first, so a card that comes waits its turn after them. Done, a
   request or reply goes up under the page's card; the calendar goes back down its thread into the tablet. */
const kept = this._deskKept || (this._deskKept = {});
for (const pass of [0, 1]) for (const it of cards) {
it.want = it.reached && !it.replaced;
if (it.want !== (pass === 1)) continue;
const pa = this._come(it.key, it.reached, it.replaced, 'desk', it.at);
it.p = pa[0]; it.a = pa[1];
it.y = this._place(it.key + '.y', it.want ? it.yW : it.replaced && it.kind === 'say' && it.p > 0 ? (this._isWide ? CARD_TOP_WIDE : this._tops[2] - it.h - 10 * cs) : null, it.p * it.a > 0);
it.v = voice(it);
if (it.want) kept[it.key] = it.v.said;
else { const w = kept[it.key]; it.v = { said: w ? w : null, n: -1 }; }
}
let up = false, calSt = null, capSt = null, flip = -1, hinge = -1, calOut = null;
const sts = [];
for (const it of cards) {
if (!(it.a * it.p > 0.004)) continue;
const fx = P[it.k].fx, xk = xs(it.k), back = !it.want && !it.replaced;
let st;
if (it.kind === 'cal') {
const leaving = !it.want;
/* Its way in is its way out of the tablet (CAL_OUT), on the first moment's clock: from the miniature on the tablet's
   screen to its place. Its flat shape is carried by three corners on their own paths (a matrix of its own, `L`, in
   place of its turn and size), and its lean comes in with it, so that it starts as exactly the miniature and ends as
   exactly its own pose; a projective matrix would do the same, but one engine draws those wrongly. It is simply there, rising as before, where it is not watched coming: a flick,
   the page flying past, things landing finished, or the card still up as the moment began again. */
const x0 = xs(0), M0 = M[0];
if (kept.calS !== M0.s) { kept.calS = M0.s; kept.calBack = kept.calFc === this._fc - 1; }
const grow = it.want && !(this._snap || x0 == null || !isFinite(x0) || M0.fast || (M0.h != null && !M0.w) || kept.calBack);
st = this._cardSt(it.key, 'cal', it.x, it.y, it.w, it.h, grow ? 1 : leaving ? it.p * it.a : it.p, leaving ? 1 : it.a, false, leaving, tab, fr, an, tab);
st.kind = 'cal'; calSt = st;
const Sm = this._tabMini(), mp = (u, v) => this._pt(G.k, G.xF + Sm.o[0] + u * Sm.a[0] + v * Sm.b[0], G.yG + Sm.o[1] + u * Sm.a[1] + v * Sm.b[1]);
const s4 = [mp(0, 0), mp(Sm.w, 0), mp(Sm.w, Sm.h), mp(0, Sm.h)], r4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((c) => this._cards.pt(st, c[0] * st.w / 2, c[1] * st.h / 2));
const e = grow ? cl((x0 - CAL_OUT.from) / (CAL_OUT.open - CAL_OUT.from)) : 1;
let q4 = r4;
if (e < 1) {
/* (first the miniature rises out of its own screen, upright in the screen's plane, its lower edge sliding up inside
   the screen to the screen's top edge; only then does it spread to its place, rising faster than it spreads, its
   sides turning from the screen's to its own on the same pace as it rises: so no part of it below the screen's top
   ever stands outside the screen, and it never shears) */
const D = Math.PI / 180, kc = Math.cos(st.rz * D) * st.k, ks = Math.sin(st.rz * D) * st.k, hw = st.w / 2, hh = st.h / 2;
const fl = (u, v) => [st.cx + u * kc - v * ks, st.cy + u * ks + v * kc], f0 = fl(-hw, -hh), f1 = fl(hw, -hh), f3 = fl(-hw, hh);
const k1 = sm(e / CAL_OUT.rise[0]), k2 = cl((e - CAL_OUT.rise[0]) / (1 - CAL_OUT.rise[0])), y2 = sm(k2), x2 = y2 * y2;
const sv = [s4[0][0] - s4[3][0], s4[0][1] - s4[3][1]], b0 = [s4[0][0] + sv[0] * CAL_OUT.rise[1], s4[0][1] + sv[1] * CAL_OUT.rise[1]];
const lift = (p, k) => [p[0] + (b0[0] - s4[0][0]) * k, p[1] + (b0[1] - s4[0][1]) * k];
const top0 = lift(s4[0], k1), top1 = lift(s4[1], k1), bt = [s4[3][0] + sv[0] * k1, s4[3][1] + sv[1] * k1];
const go = (a, b) => [a[0] + (b[0] - a[0]) * x2, a[1] + (b[1] - a[1]) * y2];
const a0 = go(top0, f0), a1 = go(top1, f1), side = [(bt[0] - top0[0]) * (1 - y2) + (f3[0] - f0[0]) * y2, (bt[1] - top0[1]) * (1 - y2) + (f3[1] - f0[1]) * y2];
const a3 = [a0[0] + side[0], a0[1] + side[1]];
st.cx = (a1[0] + a3[0]) / 2; st.cy = (a1[1] + a3[1]) / 2;
st.L = [(a1[0] - a0[0]) / st.w, (a1[1] - a0[1]) / st.w, (a3[0] - a0[0]) / st.h, (a3[1] - a0[1]) / st.h];
st.ry *= sm(e); st.rx *= sm(e);
q4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((c) => this._cards.pt(st, c[0] * hw, c[1] * hh));
st.q4 = q4;
st.sho *= e;
}
if (grow) st.op *= cl(x0 / CAL_OUT.fade);
st.up0 = grow ? sm((x0 - CAL_OUT.line[0]) / (CAL_OUT.line[1] - CAL_OUT.line[0])) : 1;
calOut = { grow: grow, e: e, op: st.op, q: q4, scr: s4, up: st.up0, tip: grow ? sm(x0 / CAL_OUT.thread) : 1 };
if (grow && x0 < CAL_OUT.line[1]) this._moving = true;
} else {
const pop = back ? it.p * it.a : it.p, al = back ? 1 : it.a;
/* (wide: a request whose row reaches up beside the sound button comes in over its last 8 px only, turning in as it
   comes, so it never passes over the button) */
const sb = this._isWide && this._sndL != null && it.y < SND_WIDE_BOTTOM + 8, fx0 = sb ? cr - it.w / 2 + 8 : W + it.w / 2 + 12 * cs;
st = this._cardSt(it.key, it.biz ? 'reply' : 'req', it.x, it.y, it.w, it.h, pop, al, it.replaced && !it.want, !it.want, { x: fx0, y: it.y + it.h / 2 }, fr, an, tab);
st.kind = 'say'; st.box = it.box; st.said = it.v.said; st.sign = it.v.n >= 0 ? 'speak' : 'rest'; st.kick = it.v.kick || 0; st.beat = it.v.n;
if (!it.biz) {
/* a request: the reading light passes over it at the pace of its words; the email's envelope tips as it is
   opened, the form's button presses as it is sent. On a small phone it turns away as its reply turns in. */
const rl = xk == null || !isFinite(xk) ? -1 : (xk - fx.read) / fx.readS;
if (rl > 0 && rl < 1 && it.want) { st.sheen = rl; this._moving = true; }
st.sgn = it.k === 1 ? [12 * Math.sin(Math.PI * cl(rl * 3)), 1] : [0, 1 - 0.16 * Math.sin(Math.PI * cl((rl - 0.8) * 4))];
if (tight) {
const f = xk == null ? 0 : cl((xk - fx.open) / (fx.flip - fx.open));
st.ry += 90 * f; if (f >= 1) st.op = 0;
if (f > 0 && f < 1) flip = f;
}
} else {
/* a reply: turned out of its request on a hinge at the request's lower edge, or on a small phone its other face */
const q = Math.max(0, it.p);
if (it.want || back) {
if (tight) { st.ry = -90 * (1 - Math.min(1, q)) + st.ry * Math.min(1, q); if (q < 1) flip = 1 + q; }
else {
const rx = -90 * (1 - q) + st.rx * Math.min(1, q);
st.rx = rx; st.cy = it.y + it.h / 2 * Math.cos(rx * Math.PI / 180) + an.sway[1] + (st.objDy || 0);
/* (wide, at rest: on whole pixels, as _cardSt leaves every card) */
if (st.wideRest && q >= 1) st.cy = Math.round(st.cy - it.h / 2) + it.h / 2;
if (q < 1) hinge = q;
}
if (q < 0.04) st.op = 0;
}
st.sgn = [0, 1 + 0.1 * st.kick];
}
}
up = true;
sts.push(st);
it.st = st;
}
/* the calendar's lines: Mia's at once, each new one as its capsule lands; the newest line's tag black, the count
   rolling on as a line lands, and after the second the three doors */
const f1 = P[1].fx, f2 = P[2].fx, x1 = xs(1), x2 = xs(2), dr = this._deskRows(cc), r1 = dr.rows[1], r2 = dr.rows[2], pay = dr.pay;
if (calSt) {
calSt.rows = dr.rows.slice();
calSt.fresh = dr.fresh.slice();
calSt.tags = [0, 1, 2].map((i) => 1 + 0.14 * Math.sin(Math.PI * cl((pay - 0.12 * i) / 0.3)));
calSt.dg = dr.dg;
calSt.pop = 1 + 0.35 * Math.sin(Math.PI * cl((pay - 0.42) / 0.3));
calSt.title = D.title; calSt.count = D.count; calSt.lines = D.rows; calSt.rowH = rowH;
/* (where each line stands in the card's window, in lines from its top: on the smallest phones the older ones slide up
   and fade out as the newest comes in at the bottom) */
calSt.nShow = nShow;
if (nShow < 3) { const sh = Math.max(0, Math.min(3 - nShow, 1 + r1 + r2 - nShow)); calSt.slot = calSt.rows.map((p, i) => (p > 0 && p < 1 ? Math.min(i - sh, nShow - 1) : i - sh)); }
const band = (pay - 0.5) / 0.6;
if (band > 0 && band < 1) { calSt.sheen = band; this._moving = true; }
/* the thread from the tablet to the calendar's lower edge, and the rings from the tablet as a request lands */
/* (a step of the request's moment, so a page flying past never sets them off; the film notes that one has gone off,
   for the page's self-checks) */
for (const ph of dr.ring) {
if (!(ph > 0 && ph < 1)) continue;
if (!this._snap) this._deskRang = true;
this._moving = true;
for (let i = 0; i < 2; i++) {
const q = (ph + i * 0.5) % 1;
ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - q) * calSt.op).toFixed(3) + ')'; ctx.lineWidth = 2 * s;
ctx.beginPath(); ctx.arc(tc[0], tc[1], (8 + q * 32) * s, 0, TP); ctx.stroke();
}
}
const end = this._cards.pt(calSt, Math.max(30 * cs, Math.min(calSt.w - 30 * cs, tab.x - (cr - calW))) - calSt.w / 2, calSt.h / 2 - 6);
/* (as the calendar comes out of the tablet, the thread shoots up first to where the card will hang) */
const tip = calOut ? calOut.tip : 1;
if (tip < 1) this._moving = true;
this._string(ctx, tab.x, tab.y, tab.x + (end[0] - tab.x) * tip, tab.y + (end[1] - tab.y) * tip, 0.85 * (calOut && calOut.grow ? Math.min(1, 4 * tip) : calSt.op));
const bq = [[x1, f1], [x2, f2]].map((q) => (q[0] == null || !isFinite(q[0]) ? -1 : (q[0] - q[1].bead) / 0.5)).find((v) => v > 0 && v < 1);
if (bq != null) {
const e = bq * bq * (3 - 2 * bq), bx = end[0] + (tab.x - end[0]) * e, by = end[1] + (tab.y - end[1]) * e;
ctx.globalCompositeOperation = 'lighter';
this._glow(ctx, this._lightBmp('bead', 32, [[0, 1], [1, 0]], [255, 244, 214]), bx, by, 8 * s, 0.75);
ctx.globalCompositeOperation = 'source-over';
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(bx, by, 2.3 * s, 0, TP); ctx.fill();
this._moving = true;
}
/* the capsule: from the reply's lower left corner into the calendar's new line, on an arc */
for (const [xk, f, k, row] of [[x1, f1, 1, 1], [x2, f2, 2, 2]]) {
const q = xk == null || !isFinite(xk) ? -1 : (xk - f.cap) / (f.land - f.cap);
const rep = cards.find((c) => c.k === k && c.biz);
if (!(q > 0 && q < 1) || !rep || !rep.st) continue;
const a0 = this._cards.pt(rep.st, -rep.w / 2 + 40 * cs, rep.h / 2 - 8 * cs), a1 = this._cards.pt(calSt, -calSt.w / 2 + calSt.w * 0.55, -calSt.h / 2 + headH + (calSt.slot ? Math.max(0, Math.min(nShow - 1, calSt.slot[row])) : row) * rowH + rowH / 2);
const e = sm(q), mx = (a0[0] + a1[0]) / 2 + 26 * cs, my = Math.min(a0[1], a1[1]) - 18 * cs;
const cx = (1 - e) * (1 - e) * a0[0] + 2 * (1 - e) * e * mx + e * e * a1[0], cy = (1 - e) * (1 - e) * a0[1] + 2 * (1 - e) * e * my + e * e * a1[1];
const cw = 40 * cs, chh = 22 * cs, kq = 1 - 0.25 * e;
capSt = { key: 'desk.cap', kind: 'cap', x: cx - cw / 2, y: cy - chh / 2, w: cw, h: chh, cs: cs, t: t, cx: cx, cy: cy, k: kq, z: 160, ry: 0, rx: 0, rz: -10 * (1 - e), op: Math.min(1, q * 8, (1 - q) * 8),
P: calSt.P, ox: calSt.ox, oy: calSt.oy, level: 1, lit: 0, sheen: -1, shx: 0, shy: 4, shk: 1, sho: 0.4 };
this._moving = true;
}
}
for (let i = 0; i < sts.length; i++) this._cards.put(sts[i]);
if (capSt) { this._cards.put(capSt); up = true; }
/* the next scene's page card waits while a card of the office is up, and so does the street's camera (see _wait,
   _streetCam) */
this._deskUp = up && !this._still();
this._spexWait = up && !this._still() && !this._isWide;
/* What shows, for the page's self-checks: what the latest moment reached rests on (with motion off or a posed
   moment, what that picture shows), top to bottom, with its place at rest */
let kTop = -1;
for (let k = 0; k < AWAY; k++) if (M[k].s != null) kTop = k;
const away = M[AWAY].s != null && now >= M[AWAY].s;
if (kTop >= 0 && !away) {
const lim = stl && stl[0] === kTop ? stl[1] : Infinity, at = (k, v) => k < kTop || (k === kTop && v <= lim);
const rest = cards.filter((c) => !c.cd.outs.some((o) => at(o[0], o[1])) && at(c.k, c.cd.in));
rest.sort((a, b) => a.yW - b.yW);
for (const c of rest) {
this._deskBoxes.push([c.kind === 'cal' ? 'cal' : c.box.who, c.x, c.yW, c.w, c.h]);
if (c.kind === 'cal') {
const n = 1 + (at(1, f1.land) ? 1 : 0) + (at(2, f2.land) ? 1 : 0);
for (let i = 0; i < n; i++) this._deskLive.push(D.rows[i].when);
} else this._deskLive.push(c.box.rows.join(' '));
}
}
const shown = cards.filter((c) => c.a * c.p > 0.004);
if (calSt) kept.calFc = this._fc;
this._deskNow = {
top: kTop, away: away, tight: cc.tight, tab: [tab.x, tab.y], cards: shown.length + (capSt ? 1 : 0), rows: calSt ? calSt.rows.slice() : [0, 0, 0], count: calSt ? calSt.dg : 0,
fresh: calSt ? calSt.fresh.slice() : [], out: calOut, cap: !!capSt, flip: flip, hinge: hinge, band: calSt && calSt.sheen >= 0 && pay > 0 ? calSt.sheen : -1,
said: cards.map((c) => (c.v && c.v.said != null ? c.v.said : c.a * c.p > 0.004 ? 'all' : 0)),
playing: M.some((m, k) => !this._snap && m.s != null && !m.skip && now < ch.due(k, P[k].end))
};
}

/* The office's lines as its state has them, once a frame: the big calendar and the tablet on the tailgate both read
   them, so there is one count. How far each line has landed (Mia's is there with the calendar), which tag is the
   newest, the count's roll, the time from the pay, and each request's cue (the rings from the tablet as it lands, 0
   to 1, else -1: a step of the request's moment, so a page flying past never sets them off). */
_deskRows(cc) {
if (cc.lines) return cc.lines;
const P = cc.P, M = cc.M, X = cc.x, xs = (k) => (M[k].s == null ? null : X[k]);
const sm = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
const f1 = P[1].fx, f2 = P[2].fx, x0 = xs(0), x1 = xs(1), x2 = xs(2);
const lands = (xk, f) => (xk == null ? 0 : sm((xk - f.land) / 0.3)), rolls = (xk, f) => (xk == null ? 0 : sm((xk - f.land - 0.05) / 0.35));
const r1 = lands(x1, f1), r2 = lands(x2, f2), pay = x2 == null || !isFinite(x2) ? -1 : x2 - f2.pay;
const ring = [[x1, f1], [x2, f2]].map((q) => (q[0] == null || !isFinite(q[0]) ? -1 : (q[0] - q[1].lead + 0.025) / 0.75));
return (cc.lines = { rows: [1, r1, r2], fresh: [x0 != null && x0 >= P[0].fx.fresh && x0 < P[0].fx.stale, r1 > 0.5 && (x2 == null || x2 < 0.5), r2 > 0.5],
dg: 1 + rolls(x1, f1) + rolls(x2, f2), pay: pay, ring: ring });
}

/* The calendar drawn flat into the picture (the canvas renderer's, see CanvasCards): its title and count, and its lines
   as far as they have come. */
_calDraw(ctx, st) {
const F = this._FONT, cs = st.cs, headH = 32 * cs, rowH = st.rowH || 34 * cs, calW = st.w, tex = !!st.tex;
/* (as a texture, each word is a bar of its own length and colour, so the drawing reads as the card with no letters) */
const bar = (x, y, w, h) => { this._rr(ctx, x, y - h / 2, w, h, h / 2); ctx.fill(); };
if (st.mini) { ctx.save(); ctx.globalAlpha = ctx.globalAlpha * st.op; ctx.fillStyle = 'rgba(255,255,255,0.94)'; this._rr(ctx, 0, 0, st.w, st.h, 18 * cs); ctx.fill(); }
else this._chip(ctx, st.x, st.y, st.w, st.h, st.op, 1, 18 * cs, false, { cx: st.cx, cy: st.cy, k: st.k });
this._icon(ctx, 'cal', 23 * cs, headH / 2 + 2 * cs, 10.5 * cs);
ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
ctx.fillStyle = '#424245'; ctx.font = '600 ' + (12.5 * cs) + 'px ' + F;
if (tex) bar(41 * cs, headH / 2 + 2.5 * cs, 92 * cs, 8 * cs); else ctx.fillText(st.title, 41 * cs, headH / 2 + 2.5 * cs);
ctx.textAlign = 'right'; ctx.fillStyle = '#1D1D1F';
if (st.dg >= 1) { if (tex) bar(calW - 66 * cs, headH / 2 + 2.5 * cs, 50 * cs, 8 * cs); else ctx.fillText(Math.round(st.dg) + ' ' + st.count, calW - 16 * cs, headH / 2 + 2.5 * cs); }
for (let i = 0; i < 3; i++) {
/* (the first line slides up from the card's foot as the calendar comes out of the tablet; no window to hide it here, so it fades in as it comes) */
const up = i === 0 && st.up0 != null ? st.up0 : 1;
const sl = st.slot ? st.slot[i] : i, p = (st.slot ? st.rows[i] * Math.max(0, Math.min(1, 1 + sl)) : st.rows[i]) * up, y = headH + sl * rowH + (1 - up) * (st.nShow || 3) * rowH, row = st.lines[i];
if (i < (st.nShow || 3)) { ctx.fillStyle = 'rgba(0,0,0,0.09)'; ctx.fillRect(16 * cs, headH + i * rowH, calW - 32 * cs, 1); }
if (p <= 0.004) continue;
ctx.save();
ctx.globalAlpha = ctx.globalAlpha * p;
ctx.textAlign = 'left'; ctx.fillStyle = '#1D1D1F'; ctx.font = '700 ' + (14.5 * cs) + 'px ' + F;
if (tex) bar(16 * cs, y + rowH / 2 + 0.5, 104 * cs, 10 * cs); else ctx.fillText(row.when, 16 * cs, y + rowH / 2 + 0.5);
ctx.font = '600 ' + (11.5 * cs) + 'px ' + F;
const fr = st.fresh[i] ? 1 : 0, pw = (tex ? 52 * cs : ctx.measureText(row.from).width) + 18 * cs, ph = 21 * cs, px = calW - 14 * cs - pw, py = y + rowH / 2 - ph / 2 + 0.5;
ctx.fillStyle = 'rgba(0,0,0,' + (0.07 + 0.93 * fr) + ')'; this._rr(ctx, px, py, pw, ph, ph / 2); ctx.fill();
ctx.fillStyle = fr ? '#FFFFFF' : '#424245'; ctx.textAlign = 'center';
if (tex) bar(px + 9 * cs, y + rowH / 2 + 0.5, pw - 18 * cs, 5 * cs); else ctx.fillText(row.from, px + pw / 2, y + rowH / 2 + 0.5);
ctx.restore();
}
ctx.textAlign = 'left';
ctx.restore();
}

/* What he photographs in the attic: the stain a leak has left on the underside of the roof, with its tide line
   and the streaks that ran down from it. Drawn flat around (cx, cy); the caller lays it on the roof's slope. */
_stain(ctx, cx, cy, s) {
const blob = (x, y, rx, ry, rot, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx + x * s, cy + y * s, rx * s, ry * s, rot, 0, 6.2832); ctx.fill(); };
const run = [[-21, 22, 64, 6], [4, 26, 92, 8], [25, 20, 52, 5]];
ctx.strokeStyle = 'rgba(60,38,22,0.62)'; ctx.lineCap = 'round';
for (let i = 0; i < run.length; i++) { const r = run[i]; ctx.lineWidth = r[3] * s; ctx.beginPath(); ctx.moveTo(cx + r[0] * s, cy + r[1] * s); ctx.lineTo(cx + (r[0] + 3) * s, cy + (r[1] + r[2]) * s); ctx.stroke(); }
blob(0, 0, 47, 36, -0.2, 'rgba(104,72,42,0.6)');
blob(1, 1, 41, 30, -0.2, 'rgba(62,40,24,0.82)');
blob(-12, -6, 23, 17, 0.4, 'rgba(36,24,16,0.82)');
blob(15, 7, 18, 13, -0.5, 'rgba(36,24,16,0.72)');
/* its wet edge: a damp ring a shade darker just outside the stain, and the pale line where the water stands on it */
ctx.lineWidth = 3.2 * s; ctx.strokeStyle = 'rgba(70,46,26,0.18)';
ctx.beginPath(); ctx.ellipse(cx + 1 * s, cy + 1 * s, 50 * s, 39 * s, -0.2, 0, 6.2832); ctx.stroke();
ctx.lineWidth = 1.1 * s; ctx.strokeStyle = 'rgba(236,212,168,0.2)';
ctx.beginPath(); ctx.ellipse(cx + 1 * s, cy + 1 * s, 47.5 * s, 36.5 * s, -0.2, 3.6, 5.9); ctx.stroke();
}

/* The wet edge catching Spex's light: a glint along the side of the stain that faces the light, and a few bright
   points where the water beads, laid on with 'lighter' (solid strokes, no gradient), strength a. */
_glint(ctx, cx, cy, s, a) {
if (!(a > 0.01)) return;
ctx.strokeStyle = 'rgba(255,246,226,' + Math.min(1, 0.55 * a).toFixed(3) + ')'; ctx.lineWidth = 1.2 * s; ctx.lineCap = 'round';
ctx.beginPath(); ctx.ellipse(cx + 1 * s, cy + 1 * s, 47.5 * s, 36.5 * s, -0.2, 0.45, 1.05); ctx.stroke();
ctx.fillStyle = 'rgba(255,250,236,' + Math.min(1, 0.8 * a).toFixed(3) + ')';
for (const q of [[38, 24, 1.4], [22, 35, 1.1], [44, 9, 0.9]]) { ctx.beginPath(); ctx.arc(cx + q[0] * s, cy + q[1] * s, q[2] * s, 0, 6.2832); ctx.fill(); }
}

/* A caption in the conversation: who is speaking, and the words. Measured first, so its tail can be drawn under it.
   A line is measured once for a size of screen and kept (measuring text is slow, and words that appear one by one
   must not measure anything again); `cuts` says, for each row, where its text ends after each of its words, so a
   line said so far is drawn as the start of each row. */
_sayBox(ctx, line, cs, maxW) {
const K = this._sayKept || (this._sayKept = new Map()), fonts = doc.fonts ? doc.fonts.status : '';
const key = line.who + '|' + line.label + '|' + line.text + '|' + cs + '|' + maxW + '|' + fonts;
let b = K.get(key);
if (!b) { b = this._sayMeasure(ctx, line, cs, maxW); if (K.size > 64) K.clear(); K.set(key, b); }
return b;
}

_sayMeasure(ctx, line, cs, maxW) {
const F = this._FONT;
const q = '“' + line.text.replace(/'/g, '’') + '”';
ctx.font = '600 ' + (15 * cs) + 'px ' + F;
const room = maxW - 74 * cs;
let rows = [q];
if (ctx.measureText(q).width > room) {
/* too long for one row on this screen: break it at the space nearest the middle */
const words = q.split(' ');
let best = null;
for (let i = 1; i < words.length; i++) {
const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width;
const score = Math.max(wa, wb);
if (!best || score < best.score) best = { score: score, rows: [a, b] };
}
if (best) rows = best.rows;
}
let tw = 0;
for (let i = 0; i < rows.length; i++) tw = Math.max(tw, ctx.measureText(rows[i]).width);
ctx.font = '600 ' + (12.5 * cs) + 'px ' + F;
tw = Math.max(tw, ctx.measureText(line.label).width);
const cuts = rows.map((r) => { const out = []; let at = -1; do { at = r.indexOf(' ', at + 1); out.push(at < 0 ? r.length : at); } while (at >= 0); return out; });
return { who: line.who, label: line.label, rows: rows, cuts: cuts, w: Math.min(maxW, 54 * cs + tw + 20 * cs), h: (rows.length > 1 ? 75 : 56) * cs };
}

/* A caption drawn. `o` (the Spex scene's cards) adds: `from`, where the card comes out of (see _chip); `said`, how many
   of its words have been said (whole words, never part of one; all of them without it); `sign`, its speaker's sign:
   'speak' (Spex's bars kick at each word, his microphone's ring pulses), 'listen' (three low dots after the name that
   flick at the other speaker's words) or 'rest' (still); `kick`, 1 at a word and falling, and `beat`, which word. */
_sayDraw(ctx, box, x, y, alpha, pop, cs, t, o) {
const F = this._FONT, voice = box.who === 'spex' || box.who === 'mia', dark = voice || box.who === 'biz', h = box.h;
this._chip(ctx, x, y, box.w, h, alpha, pop, 19 * cs, dark, o && o.from);
if (o && o.sign) {
const k = o.sign === 'listen' ? 0 : o.kick || 0, b = o.beat || 0;
if (voice) {
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(28 * cs, h / 2, 16 * cs, 0, 6.2832); ctx.fill();
for (let i = 0; i < 4; i++) {
const hh = (o.sign === 'speak' ? 4 + 12 * k * (0.45 + 0.55 * Math.abs(Math.sin(b * 2.3 + i * 1.7))) : [5, 8, 6, 4][i]) * cs;
ctx.fillStyle = '#101114'; this._rr(ctx, (20.3 + i * 4.4) * cs, h / 2 - hh / 2, 2.4 * cs, hh, 1.2 * cs); ctx.fill();
}
} else {
this._icon(ctx, box.who === 'call' ? 'phone' : 'mic', 28 * cs, h / 2, 16 * cs);
if (o.sign === 'speak' && k > 0.01) {
ctx.strokeStyle = 'rgba(0,0,0,' + (0.35 * k).toFixed(3) + ')'; ctx.lineWidth = 1.6 * cs;
ctx.beginPath(); ctx.arc(28 * cs, h / 2, (17.5 + 3.5 * (1 - k)) * cs, 0, 6.2832); ctx.stroke();
}
}
if (o.sign === 'listen') {
ctx.font = '600 ' + (12.5 * cs) + 'px ' + F;
const lx = 54 * cs + this._labelW(ctx, box, cs) + 7 * cs, ly = (box.rows.length > 1 ? 16 * cs : h / 2 - 10 * cs) + 2 * cs, ok = o.kick || 0;
for (let i = 0; i < 3; i++) {
const on = (o.beat || 0) % 3 === i ? ok : 0;
ctx.fillStyle = dark ? 'rgba(255,255,255,' + (0.4 + 0.5 * on).toFixed(3) + ')' : 'rgba(66,66,69,' + (0.4 + 0.5 * on).toFixed(3) + ')';
ctx.beginPath(); ctx.arc(lx + i * 5 * cs, ly, 1.5 * cs, 0, 6.2832); ctx.fill();
}
}
} else if (voice) {
/* Spex, or Mia on the phone: a white disc with a voice in it */
this._life = 2;
ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(28 * cs, h / 2, 16 * cs, 0, 6.2832); ctx.fill();
for (let i = 0; i < 4; i++) {
const hh = (5 + 11 * Math.abs(Math.sin(t * 5.2 + i * 1.3 + 0.6))) * cs;
ctx.fillStyle = '#101114'; this._rr(ctx, (20.3 + i * 4.4) * cs, h / 2 - hh / 2, 2.4 * cs, hh, 1.2 * cs); ctx.fill();
}
} else if (box.who === 'biz') {
/* Spex Business writes, it doesn't speak: a white disc with a sent reply in it */
this._icon(ctx, 'sent', 28 * cs, h / 2, 16 * cs, true);
} else {
/* a person: speaking to Spex, calling on the phone, writing an email, or filling out the form on the website */
this._icon(ctx, box.who === 'mail' ? 'mail' : box.who === 'form' ? 'form' : box.who === 'call' ? 'phone' : 'mic', 28 * cs, h / 2, 16 * cs);
}
ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
const n = box.rows.length, y0 = n > 1 ? 16 * cs : h / 2 - 10 * cs;
ctx.fillStyle = dark ? 'rgba(255,255,255,0.72)' : '#424245'; ctx.font = '600 ' + (12.5 * cs) + 'px ' + F;
ctx.fillText(box.label, 54 * cs, y0);
ctx.fillStyle = dark ? '#FFFFFF' : '#1D1D1F'; ctx.font = '600 ' + (15 * cs) + 'px ' + F;
let left = o && o.said != null ? o.said : Infinity;
for (let i = 0; i < n && left > 0; i++) {
const cut = box.cuts[i], m = Math.min(left, cut.length);
ctx.fillText(m === cut.length ? box.rows[i] : box.rows[i].slice(0, cut[m - 1]), 54 * cs, y0 + (19 + i * 19) * cs);
left -= m;
}
ctx.restore();
}

/* how wide a caption's name is, measured once with the caption (its font must be set) */
_labelW(ctx, box, cs) {
if (box.lw == null) box.lw = ctx.measureText(box.label).width;
return box.lw;
}

/* The Spex scene. He is up in a dark attic with his iPhone in his hand, at its real size, and talks with
   Spex: his words show in a white caption, Spex's answers in a black one, and the scene does what Spex says
   it did. The camera comes up; the light comes on and shows the attic, and the stain a leak has left under the
   roof; the flash fires and lights all of it for an instant.
   The words are read from the page (index.html, [data-talk]); u runs 0 to 1 through the conversation.
   (Until 2026-11-12 he stood at an electrical panel on an outside wall, in daylight. Moises: "it'd send a
   bolder statement to have them like in an attic ... turn the flashlight on and the flash on to take photos
   and basically light up the dark attic".) */
/* The attic, as it looks lit, drawn in the units of the Spex scene (X, Y, s as _shotD has them). Says where its vent
   and the stain are. Kept apart so that the lid's colour can take the attic's top row from a few pixels of it. */
_atticRoom(ctx, W, Hc, X, Y, s, cam) {
/* The attic, drawn as it looks lit, in one-point perspective toward the far gable. Every pair of rafters is
   the far gable's triangle again, k times nearer: its top at PA(k), its feet at PL(k) and PR(k). The dark comes
   later, from the light buffer (_shotD).
   The camera (cam, see _shotD) moves through the room: a step nearer (dl) and a little sideways (cx, cy) brings
   each depth k toward us by its own amount, 1 / (1 + k dl), and slides it by k times the sideways step, so near
   rafters pass the far ones. M gives where the camera sees a point (x, y) at depth k, in the places of his plane
   (the context is already under his plane's zoom); Wk, the size of something at depth k in those places. */
const wide = this._isWide && !!this._frC, vx = ATTIC_VP[0], vy = ATTIC_VP[1], far = wide ? this._atticFar(W, X, Y, s) : 12;
const C = cam || { dl: 0, cx: 0, cy: 0, zoom: 1, zx: 0, zy: 0, shx: 0, shy: 0 };
const M = (x, y, k) => {
const gk = 1 / (1 + k * C.dl), kk = k * gk, px = X(vx + gk * (x - vx) - kk * C.cx), py = Y(vy + gk * (y - vy) - kk * C.cy);
return [(px - C.shx - C.zx) / C.zoom + C.zx, (py - C.shy - C.zy) / C.zoom + C.zy];
};
const Wk = (k) => 1 / (1 + k * C.dl) / C.zoom;
const PA = (k) => M(vx, vy - 64 * k, k), PL = (k) => M(vx - 54 * k, vy + 32 * k, k), PR = (k) => M(vx + 54 * k, vy + 32 * k, k);
const KS = [1, 1.5, 2.3, 3.6, 5.7, 9].concat(wide ? ATTIC_KS_WIDE : []);
let g;
ctx.fillStyle = '#2B2118'; ctx.fillRect(-60, -60, W + 120, Hc + 120);
/* the two slopes of the roof from underneath: boards, lighter the nearer they are */
for (let i = 0; i < 2; i++) {
const PF = i === 0 ? PL : PR, a = PA(1), f1 = PF(1), n = PF(far), an = PA(far);
g = ctx.createLinearGradient(f1[0], f1[1], f1[0] + (n[0] - f1[0]) * 0.45, f1[1] + (n[1] - f1[1]) * 0.45);
g.addColorStop(0, i === 0 ? '#8C6C48' : '#7E6040'); g.addColorStop(1, i === 0 ? '#B8925F' : '#A6835A');
ctx.fillStyle = g; this._poly(ctx, [a, f1, n, [n[0], an[1]], an]); ctx.fill();
ctx.strokeStyle = 'rgba(40,26,14,0.3)'; ctx.lineWidth = 1 * s;
for (let j = 1; j < 5; j++) {
const h = j * 0.2;
ctx.beginPath(); ctx.moveTo(f1[0] + (a[0] - f1[0]) * h, f1[1] + (a[1] - f1[1]) * h); ctx.lineTo(n[0] + (an[0] - n[0]) * h, n[1] + (an[1] - n[1]) * h); ctx.stroke();
}
}
/* where the pipe goes through the roof, on the left slope: the stain lies there, and his light and his camera
   are aimed at it. Across, the stain runs toward the far gable; down, it runs down the rafters. */
const sl = PL(2.9), sa = PA(2.9);
const bx = sl[0] + (sa[0] - sl[0]) * 0.42, by = sl[1] + (sa[1] - sl[1]) * 0.42;
/* the slope's own directions at the stain: U across, toward the far gable, V down the rafters */
const ax = X(vx) - bx, ay = Y(vy) - by, al = Math.hypot(ax, ay), rx = sl[0] - sa[0], ry = sl[1] - sa[1], rl = Math.hypot(rx, ry);
const U = [ax / al, ay / al], V = [rx / rl, ry / rl];
{
const q = 0.86 * s;
ctx.save(); ctx.transform(U[0] * q, U[1] * q, V[0] * q, V[1] * q, bx, by + 8 * s);
this._stain(ctx, 0, 0, 1);
ctx.restore();
}
/* the far gable, with the vent that lets a little daylight in */
ctx.fillStyle = '#8F7150'; this._poly(ctx, [PA(1), PL(1), PR(1)]); ctx.fill();
const s1 = s * Wk(1), G = (x, y) => M(x, y, 1);
ctx.strokeStyle = '#6F553A'; ctx.lineWidth = 2.2 * s1; ctx.lineCap = 'butt';
for (let j = -2; j <= 2; j++) {
if (j === 0) continue;
const g0 = G(vx + j * 18, vy + 32), g1 = G(vx + j * 18, vy - 64 + Math.abs(j) * 18 / 54 * 96);
ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.lineTo(g1[0], g1[1]); ctx.stroke();
}
let gv = G(vx - 11.5, vy - 35.5);
ctx.fillStyle = '#5E4C39'; ctx.fillRect(gv[0], gv[1], 23 * s1, 27 * s1);
gv = G(vx - 9.5, vy - 33.5);
ctx.fillStyle = '#BFD6F2'; ctx.fillRect(gv[0], gv[1], 19 * s1, 23 * s1);
ctx.fillStyle = '#5E4C39';
for (let j = 0; j < 5; j++) ctx.fillRect(gv[0], gv[1] + (2.5 + j * 4.6) * s1, 19 * s1, 2.3 * s1);
/* the floor: joists from eave to eave, and insulation lying between them */
ctx.save();
this._poly(ctx, [PL(1), PR(1), PR(far), [PR(far)[0], Hc + 80], [PL(far)[0], Hc + 80], PL(far)]); ctx.clip();
ctx.fillStyle = '#A88C62'; ctx.fillRect(-60, PL(1)[1], W + 120, Hc + 120);
for (let i = 0; i < KS.length; i++) {
const k = KS[i], k2 = i + 1 < KS.length ? KS[i + 1] : far, y0 = PL(k)[1], y1 = PL(k2)[1], xl = PL(k2)[0] - 20, xr = PR(k2)[0] + 20, hump = 9 * k * s * Wk(k);
g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#DCC49A'); g.addColorStop(1, '#A98D64');
ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(xl, y1); ctx.lineTo(xl, y0);
for (let x = xl; x < xr; x += hump) ctx.quadraticCurveTo(x + hump / 2, y0 - 0.36 * hump, x + hump, y0);
ctx.lineTo(xr, y1); ctx.closePath(); ctx.fill();
ctx.fillStyle = '#7C5E3D'; ctx.fillRect(xl, y1 - 1.5 * k2 * s * Wk(k2), xr - xl, 2.4 * k2 * s * Wk(k2));
}
ctx.restore();
/* (on a wide screen, things on the floor of the room's right side, where a phone's screen ends: a foil duct lying
   along the floor from near the camera toward the far gable, and two boxes by the right eave) */
if (wide) this._atticProps(ctx, M, Wk, s, vx, vy);
/* the rafters, pair by pair, and the ridge they meet at */
for (let i = 0; i < KS.length; i++) {
const k = KS[i], a = PA(k), w = 3.1 * k * s * Wk(k);
for (let j = 0; j < 2; j++) {
const pf = (j === 0 ? PL : PR)(k);
ctx.strokeStyle = '#5F452C'; ctx.lineWidth = w + 1.8 * s; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(pf[0], pf[1]); ctx.stroke();
ctx.strokeStyle = j === 0 ? '#CDAA78' : '#B8966A'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1] + 1.3 * s); ctx.lineTo(pf[0], pf[1] + 1.3 * s); ctx.stroke();
}
}
ctx.fillStyle = '#6E5134'; this._poly(ctx, [M(vx - 1.8, vy - 64, 1), M(vx + 1.8, vy - 64, 1), M(vx + 1.8 * far, vy - 64 * far, far), M(vx - 1.8 * far, vy - 64 * far, far)]); ctx.fill();
/* two ties across, from rafter to rafter */
for (let i = 0; i < 2; i++) {
const k = i === 0 ? 2.3 : 5.7, l = PL(k), a = PA(k), y = l[1] + (a[1] - l[1]) * 0.55, x0 = l[0] + (a[0] - l[0]) * 0.55, x1 = PR(k)[0] + (a[0] - PR(k)[0]) * 0.55, w = 2.5 * k * s * Wk(k);
ctx.fillStyle = '#5F452C'; ctx.fillRect(x0, y - w / 2 - 0.9 * s, x1 - x0, w + 1.8 * s);
ctx.fillStyle = '#C4A070'; ctx.fillRect(x0, y - w / 2 + 0.5 * s, x1 - x0, w);
}
/* the vent pipe, up from the floor and through the roof where the stain is */
{
const yf = M(vx - 54 * PIPE_K, vy + 32 * PIPE_K, PIPE_K)[1] + 7 * s;
ctx.fillStyle = '#A9AEB2'; ctx.fillRect(bx - 4.5 * s, by, 9 * s, yf - by);
ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(bx - 2.6 * s, by, 2.2 * s, yf - by);
ctx.fillStyle = 'rgba(40,46,58,0.3)'; ctx.fillRect(bx + 2 * s, by, 2.5 * s, yf - by);
ctx.fillStyle = '#979CA1'; ctx.fillRect(bx - 5.6 * s, by + (yf - by) * 0.52, 11.2 * s, 7 * s);
ctx.fillStyle = 'rgba(30,20,12,0.75)'; ctx.beginPath(); ctx.ellipse(bx, by, 6.4 * s, 2.8 * s, -0.5, 0, 6.2832); ctx.fill();
}
/* What the light needs to know: the left slope's outline, the slope's directions, the near rafters and the near tie
   (they stand in the light's way), and where the pipe meets the floor. */
const tie = PL(5.7), tieA = PA(5.7), tieY = tie[1] + (tieA[1] - tie[1]) * 0.55, tieX = tie[0] + (tieA[0] - tie[0]) * 0.55, tieR = PR(5.7)[0] + (tieA[0] - PR(5.7)[0]) * 0.55;
return {
vx: vx, vy: vy, bx: bx, by: by, U: U, V: V,
left: [PA(1), PL(1), PL(far), [PL(far)[0], PA(far)[1]], PA(far)], far: [PA(1.8), PL(1.8), PR(1.8)], gable: [PA(1), PL(1), PR(1)],
rafters: [5.7, 9].map((k) => [PA(k), PL(k), 3.1 * k * s * Wk(k)]),
tie: { x0: tieX, x1: tieR, y: tieY, w: 2.5 * 5.7 * s * Wk(5.7) },
pipe: M(vx - 54 * PIPE_K, vy + 32 * PIPE_K, PIPE_K)[1] + 7 * s,
/* (the room's farthest ridge and eaves, for the page's self-checks: how far its slopes reach) */
reach: [PA(far), PL(far), PR(far)],
map: M, wk: Wk
};
}

/* How deep the attic is drawn on a wide screen: the slope from the farthest ridge PA(k) to the farthest eave PL(k)
   crosses the window's top edge at vx - 0.5625 (top - vy) - 36 k (in the scene's units; the right slope the same
   way across), so the depth that carries both slopes ATTIC_REACH units past the window's left and right edges at its
   top, where they come nearest. At least ATTIC_FAR_WIDE[0]; up to [1] on a short wide window, where the attic is
   drawn small. */
_atticFar(W, X, Y, s) {
const vx = ATTIC_VP[0], vy = ATTIC_VP[1], o = X(0), t = -Y(0) / s, up = 0.5625 * (vy - t);
const kL = (vx + o / s + up + ATTIC_REACH) / 36, kR = ((W - o) / s - vx + up + ATTIC_REACH) / 36;
return Math.max(ATTIC_FAR_WIDE[0], Math.min(ATTIC_FAR_WIDE[1], Math.ceil(Math.max(kL, kR))));
}

/* Things on the attic's floor on a wide screen (see _atticRoom): drawn in the room's own perspective, a point (u, h)
   at depth k being u units right of the middle and h above the floor, each unit k times its size on the far gable.
   - the duct: a flexible foil duct lying on the floor, from near the camera toward the far gable, its ribs across;
   - two boxes by the right eave, the nearer one larger, each its front, its top and its side toward the middle. */
_atticProps(ctx, M, Wk, s, vx, vy) {
const P = (u, h, k) => M(vx + u * k, vy + (32 - h) * k, k);
/* the duct: drawn far to near, each piece as wide as its depth gives it */
const K = [3.2, 4, 5, 6.3, 8, 10, 12.5, 15.5, 19, 23];
for (let i = 0; i < K.length - 1; i++) {
const a = P(27 + 0.6 * i, 2.2, K[i]), b = P(27 + 0.6 * (i + 1), 2.2, K[i + 1]), w = 4.4 * K[i + 1] * s * Wk(K[i + 1]);
ctx.lineCap = 'round';
ctx.strokeStyle = '#6E716F'; ctx.lineWidth = w + 1.4 * s; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
ctx.strokeStyle = '#B6B9B4'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.3 * w; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 0.22 * w); ctx.lineTo(b[0], b[1] - 0.22 * w); ctx.stroke();
}
ctx.lineCap = 'butt';
ctx.strokeStyle = 'rgba(70,72,70,0.55)';
for (let j = 0; j < 26; j++) {
const k = 3.4 + j * 0.75 * (1 + j * 0.06), q = P(27 + 0.6 * (K.findIndex((x) => x > k) - 0.5), 2.2, k), w = 4.4 * k * s * Wk(k);
if (k > 22.5) break;
ctx.lineWidth = Math.max(0.6, 0.12 * w); ctx.beginPath(); ctx.moveTo(q[0] - 0.12 * w, q[1] - 0.5 * w); ctx.lineTo(q[0] + 0.12 * w, q[1] + 0.5 * w); ctx.stroke();
}
/* the boxes: u0 to u1 across, h high, from depth k0 (far) to k1 (near) */
for (const [u0, u1, h, k0, k1] of [[40, 51, 10, 7.2, 8.4], [36, 50, 13, 10.6, 12.6]]) {
const ft = [P(u0, h, k1), P(u1, h, k1), P(u1, 0, k1), P(u0, 0, k1)], bt = [P(u0, h, k0), P(u1, h, k0)];
ctx.fillStyle = '#9C7A4E'; this._poly(ctx, [bt[0], ft[0], ft[3], P(u0, 0, k0)]); ctx.fill();
ctx.fillStyle = '#C9A774'; this._poly(ctx, [bt[0], bt[1], ft[1], ft[0]]); ctx.fill();
ctx.fillStyle = '#B48E5C'; this._poly(ctx, ft); ctx.fill();
ctx.strokeStyle = 'rgba(90,64,34,0.6)'; ctx.lineWidth = 1.2 * s * k1 / 8;
const m0 = P((u0 + u1) / 2, h, k1), m1 = P((u0 + u1) / 2, h, k0);
ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
ctx.fillStyle = 'rgba(214,196,150,0.8)'; const tw = (ft[1][0] - ft[0][0]) * 0.1; ctx.fillRect(m0[0] - tw / 2, m0[1], tw, (ft[3][1] - ft[0][1]) * 0.35);
}
}

/* The attic's light buffer, filled (see LightBuf). `g` holds the numbers of the frame (see _shotD): the room's
   geometry, the eye, the torch, the flash. Called for the frame's own buffer, and for a buffer that only keeps the
   numbers, for the page's ground. Places are the scene's (before the camera's slow zoom), put through the zoom here.
   - The room's own dark lets ambT through (as wide open as the eye is), all of it while the flash fires.
   - The louvre is a window of daylight; its four shafts leave cold patches on the floor.
   - Spex's light: the pool, an oval that lies on the slope (a round light under the slope's own directions, kept
     to the left slope), hot in the middle and ten times brighter than the far corner; a weak spill on the gable
     and the floor; the cone; the warm light the lit roof sends back onto the nearest floor and onto him; the phone's
     screen on his hand.
   - Shadows, painted back to the room's own dark: the pipe's up the boards away from his hand, a sliver beyond each
     of the two near rafters, a bar above the near tie, and his own, toward us, on the near floor. */
_atticLight(lb, g) {
const r = g.room, s = g.s, X = g.X, Y = g.Y, zm = g.zoom, zx = g.zx, zy = g.zy, hx = g.shx || 0, hy = g.shy || 0;
const Zp = (p) => [zx + (p[0] - zx) * zm + hx, zy + (p[1] - zy) * zm + hy], poly = (pts) => pts.map(Zp);
const mat = (a, b, c, d, e, f) => [a * zm, b * zm, c * zm, d * zm, zx + (e - zx) * zm + hx, zy + (f - zy) * zm + hy];
const round = (bmp, x, y, rx, ry) => { const h = bmp.width / 2; ry = ry || rx; return mat(rx / h, 0, 0, ry / h, x - rx, y - ry); };
const T = g.torch, E = g.eye, TE = T * E * g.over, vx = r.vx, vy = r.vy;
lb.ambient((1 - g.ambT) * (1 - 0.97 * g.flash));
/* the louvre */
const gold = g.gold || 0, both = (fn) => { if (gold < 1) fn(VENT_RGB, 1 - gold); if (gold > 0) fn(EVE_RGB, gold); };
const vp = r.map ? r.map(vx, vy - 22, 1) : [X(vx), Y(vy - 22)];
both((rgb, k) => { const vent = this._lightBmp('louvre', 64, [[0, 1], [0.6, 1], [1, 0]], rgb); lb.add(vent, round(vent, vp[0], vp[1], 15 * s, 17 * s), null, E * k); });
/* the shafts' patches on the floor */
/* (the low evening sun lays them on the floor stronger, `gold`) */
both((rgb, k) => { const patch = this._lightBmp('patch', 64, [[0, 1], [0.5, 0.7], [1, 0]], rgb); for (const sh of g.shafts) lb.add(patch, round(patch, sh.patch[0], sh.patch[1], sh.patch[2], sh.patch[3]), null, 0.32 * E * (1 - 0.67 * T) * (1 + 1.9 * gold) * k * (gold ? g.br : 1)); });
/* The evening, once he has gone (`gold`, breathing with `br`): the low sun through the louvre lays a warm bloom on
   the gable wall round it and on the nearest rafters; the room beyond takes a little of it, enough for its shape to
   read; and the pools send some back up onto the floor round them and the faces of the near rafters. The corners
   stay dark: it is dusk in an attic and his light is out. */
const ev = gold * (g.br || 1);
if (ev > 0) {
const wall = this._lightBmp('eveWall', 128, [[0, 1], [0.35, 0.5], [1, 0]], EVE_RGB);
lb.add(wall, round(wall, vp[0], vp[1] - 8 * s, 135 * s, 120 * s), null, 0.75 * E * ev);
const roomL = this._lightBmp('eveRoom', 128, [[0, 1], [0.5, 0.4], [1, 0]], EVE_RGB), rc = r.map ? r.map(vx, vy - 110, 1.4) : [X(vx), Y(vy - 150)];
lb.add(roomL, round(roomL, rc[0], rc[1], 310 * s, 330 * s), null, 0.82 * E * ev);
const pc = g.shafts.reduce((a, sh) => [a[0] + sh.patch[0] / 4, a[1] + sh.patch[1] / 4], [0, 0]), back = this._lightBmp('eveBack', 128, [[0, 1], [0.5, 0.35], [1, 0]], EVE_RGB);
lb.add(back, round(back, pc[0], pc[1] - 20 * s, 150 * s, 95 * s), null, 0.32 * E * ev);
}
if (T > 0) {
/* the pool, under the slope's own directions: U across toward the gable (foreshortened), V down the rafters */
const pool = this._lightBmp('pool', 128, [[0, 1], [0.35, 0.85], [0.7, 0.25], [1, 0]], TORCH_RGB), h = 64, Ru = 118 * s, Rv = 86 * s, C = g.poolC, U = r.U, V = r.V;
lb.add(pool, mat(U[0] * Ru / h, U[1] * Ru / h, V[0] * Rv / h, V[1] * Rv / h, C[0] - U[0] * Ru - V[0] * Rv, C[1] - U[1] * Ru - V[1] * Rv), poly(r.left), Math.min(1, 0.95 * TE));
/* its spill on the gable and the floor */
const spill = this._lightBmp('spill', 128, [[0, 1], [0.45, 0.4], [1, 0]], TORCH_RGB);
lb.add(spill, round(spill, C[0], C[1], 300 * s), null, 0.3 * TE);
/* the cone, from the lens to the pool */
const cb = this._lightBmp('cone', 128, [[0, 1], [0.6, 0.55], [1, 0.3]], TORCH_RGB, true), L = g.lens;
const dx = C[0] - L[0], dy = C[1] - L[1], len = Math.hypot(dx, dy), half = 180 * s;
lb.add(cb, mat(dx / 128, dy / 128, -dy / len * half / 2, dx / len * half / 2, L[0] + dy / len * half, L[1] - dx / len * half), poly(g.cone), 0.25 * TE);
/* the warm light the lit boards send back: low over the nearest floor, across the room onto the faces of the far
   rafters that look toward the pool, and onto the tops of the insulation in front of him */
const bounce = this._lightBmp('bounce', 128, [[0, 1], [1, 0]], [255, 206, 150]);
lb.add(bounce, round(bounce, X(190), g.Hc + 110 * s, 340 * s), null, 0.3 * TE);
lb.add(bounce, round(bounce, X(330), Y(170), 230 * s, 190 * s), null, 0.3 * TE);
lb.add(bounce, round(bounce, X(140), Y(335), 240 * s, 100 * s), null, 0.36 * TE);
}
/* the hatch's warm light from the room below, while it is open: it rises from the bottom edge where he climbs up,
   at the lower right, and stops well short of the film's right-hand corner (its last rows colour the page) */
if (g.hatch > 0) {
const hb = this._lightBmp('hatch', 64, [[0, 1], [0.45, 0.5], [1, 0]], [255, 204, 150]);
lb.add(hb, round(hb, X(262), g.Hc + 10 * s, 84 * s, 150 * s), null, 0.85 * g.hatch);
}
/* the phone's screen */
const screen = this._lightBmp('screen', 128, [[0, 1], [1, 0]], [170, 195, 255]);
lb.add(screen, round(screen, X(g.hx), Y(g.hy), 40 * s), null, 0.2 * E);
if (T > 0) {
for (const sh of this._atticShadows(g)) lb.shade(poly(sh.poly), 0.92 * T * sh.k, sh.clip ? poly(sh.clip) : null);
/* his side toward the pool, lit warm by the slope (after the shadows: he stands in the boards' light, not the
   torch's); falling off across his back, so the far side of him stays in shade and he has volume */
const side = this._lightBmp('side', 128, [[0, 1], [0.5, 0.55], [1, 0]], [255, 196, 140]);
lb.add(side, round(side, X(196), Y(398), 120 * s, 150 * s), null, 0.5 * TE);
}
/* the flash's light falls off with distance from the lens: the far part of the attic a step dimmer, the far gable two;
/* and he stands with his back to it: a figure against the lit room, only his outline catching it */
if (g.flash > 0) {
lb.shadow(poly(r.far), 0.45 * g.flash); lb.shadow(poly(r.gable), 0.4 * g.flash);
lb.shadow(poly([[X(238), Y(348)], [X(306), Y(348)], [X(322), Y(400)], [X(326), g.Hc + 60 * s], [X(218), g.Hc + 60 * s], [X(222), Y(400)]]), 0.5 * g.flash);
}
}

/* What stands in the way of a light at the lens, as polygons in the scene's places (before the zoom), each with how
   dark it is (k) and the surface it falls on (clip): the pipe's shadow from where it meets the roof, away from the
   lens, down toward the eave; a sliver beyond each of the two near rafters; a bar on the boards above the near tie;
   his own, toward us, on the near floor (soft only: `hardOnly` leaves it out, as a hard shape it reads as a box). */
_atticShadows(g) {
const r = g.room, s = g.s, X = g.X, Y = g.Y, L = g.lens, out = [];
const bx = r.bx, by = r.by, B = [bx + (bx - L[0]) * 0.35, r.pipe + (r.pipe - L[1]) * 0.35];
out.push({ poly: [[bx - 4.5 * s, by], [bx + 4.5 * s, by], [B[0] + 6 * s, B[1]], [B[0] - 6 * s, B[1]]], k: 1, clip: r.left });
for (const rf of r.rafters) {
const A = rf[0], P2 = rf[1], w = rf[2], l = Math.hypot(P2[0] - A[0], P2[1] - A[1]);
let nx = -(P2[1] - A[1]) / l, ny = (P2[0] - A[0]) / l;
if (nx * ((A[0] + P2[0]) / 2 - L[0]) + ny * ((A[1] + P2[1]) / 2 - L[1]) < 0) { nx = -nx; ny = -ny; }
const o0 = w / 2, o1 = w * 1.4;
out.push({ poly: [[A[0] + nx * o0, A[1] + ny * o0], [P2[0] + nx * o0, P2[1] + ny * o0], [P2[0] + nx * o1, P2[1] + ny * o1], [A[0] + nx * o1, A[1] + ny * o1]], k: 1, clip: r.left });
}
const t = r.tie, sx = (X(r.vx) - L[0]) * 0.12;
out.push({ poly: [[t.x0, t.y - t.w / 2], [t.x1, t.y - t.w / 2], [t.x1 + sx, t.y - t.w * 1.9], [t.x0 + sx, t.y - t.w * 1.9]], k: 0.85, clip: null });
if (!g.hardOnly) out.push({ poly: [[X(214), Y(392)], [X(330), Y(392)], [X(372), g.Hc + 60 * s], [X(176), g.Hc + 60 * s]], k: 0.6, clip: null });
return out;
}

/* The flash's ghost: a copy of the attic as the flash lit it, taken 120 ms into it (one copy for each flash, `id`),
   a quarter of the picture's size, and what its top row was (for the lid's colour). Laid back with 'screen'. */
_ghostCopy(ctx, id) {
if (this._ghostId === id) return;
const cv = ctx.canvas, w = Math.max(1, Math.ceil(cv.width / 4)), h = Math.max(1, Math.ceil(cv.height / 4));
const g = this._ghostC || (this._ghostC = doc.createElement('canvas'));
if (g.width !== w || g.height !== h) { g.width = w; g.height = h; }
const x = this._ghostX || (this._ghostX = g.getContext('2d', { alpha: false }));
x.globalCompositeOperation = 'copy'; x.drawImage(cv, 0, 0, w, h);
this._ghostId = id;
const A = this._atticLid, d = this._dpr, pw = Math.round(this._W * d);
this._ghostTop = A && A.cols ? TOP_AT.map((p, k) => this._atticTopAt(A, k, (Math.min(pw - 1, Math.round(pw * p)) + 0.5) / d, 0.5 / d)) : null;
}

_ghostLay(ctx, W, Hc, a) {
if (!this._ghostC || this._ghostId !== this._shots['talk.flash'].t0) return null;
ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = a;
ctx.drawImage(this._ghostC, 0, 0, ctx.canvas.width / this._dpr, ctx.canvas.height / this._dpr);
ctx.restore();
return this._ghostTop || [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
}

/* The eye: how open it is. 0.45 when the attic first shows (eyes still set for the street's daylight), opening as
   E += (1 - E) * (1 - exp(-dt / 0.3)), open in about 1.5 s. While things simply land (this._snap) it is open. */
_eye() {
/* seen through the vent's gap on the way in, the attic is as dark as an eye set for the daylight outside finds it; it
   starts to open only once the attic alone is drawn */
if (this._inGap) return 0.45;
const e = this._eyeS || (this._eyeS = { E: 1, fc: -9 });
if (this._snap) e.E = 1;
else if (e.fc < this._fc - 1) e.E = 0.45;
else if (e.fc !== this._fc) { e.E += (1 - e.E) * (1 - Math.exp(-this._dt / 0.3)); if (1 - e.E < 0.004) e.E = 1; }
if (e.E < 1) this._moving = true;
e.fc = this._fc;
return e.E;
}

/* The eye taken back to `v` open at once (a light it was set for has gone out); it opens again as above. */
_eyeDown(v) {
const e = this._eyeS || (this._eyeS = { E: 1, fc: -9 });
e.E = Math.min(e.E, v); e.fc = this._fc - 1;
}

/* Grain over the attic: one tile of 128 px of noise, made once from a fixed seed (so a place keeps one picture), laid
   on in the canvas's own pixels with 'lighter' (a pattern, not a gradient). _grainAt says what it adds at a point. */
_grain(ctx) {
if (!this._grainV) {
const v = this._grainV = new Uint8Array(128 * 128);
let q = 0x2545F491;
for (let i = 0; i < v.length; i++) { q ^= q << 13; q ^= q >>> 17; q ^= q << 5; v[i] = (q >>> 0) % (GRAIN_TOP + 1); }
const c = doc.createElement('canvas'); c.width = c.height = 128;
const x = c.getContext('2d'), im = x.createImageData(128, 128);
for (let i = 0; i < v.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v[i]; im.data[i * 4 + 3] = 255; }
x.putImageData(im, 0, 0);
this._grainC = c;
}
if (this._grainCtx !== ctx) { this._grainP = ctx.createPattern(this._grainC, 'repeat'); this._grainCtx = ctx; }
ctx.save();
ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1;
ctx.fillStyle = this._grainP; ctx.fillRect(0, 0, ctx.canvas.width, Math.round(this._Hc * this._dpr));
ctx.restore();
}

_grainAt(x, y) {
if (!this._grainV) return GRAIN_MEAN;
const d = this._dpr, px = Math.floor(x * d) % 128, py = Math.floor(y * d) % 128;
return this._grainV[py * 128 + px];
}

/* A part of the attic kept as a picture (his body, his light, his finger tips): drawn into a canvas the size of its
   box on the screen, again only when `key` (what it shows) changes, and laid on at whole pixels with nothing
   scaled, so it comes out as if drawn straight on. m maps the part's own units to the canvas's pixels
   (pixel = m[0] * unit + m[1 or 2]); (x0, y0, x1, y1) is its box in those units; `op` is how it is laid on
   (source-over unless given). Returns the kept canvas and where it lies, or null when none of it is on the
   screen. */
_kept(name, ctx, m, x0, y0, x1, y1, key, draw, op) {
const K = this._keptC || (this._keptC = {}), cv = ctx.canvas;
const X0 = Math.max(0, Math.floor(m[1] + m[0] * x0)), Y0 = Math.max(0, Math.floor(m[2] + m[0] * y0));
const X1 = Math.min(cv.width, Math.ceil(m[1] + m[0] * x1)), Y1 = Math.min(Math.round(this._Hc * this._dpr), Math.ceil(m[2] + m[0] * y1));
if (X1 <= X0 || Y1 <= Y0) return null;
let c = K[name];
if (!c) { c = K[name] = { cv: doc.createElement('canvas'), key: null }; c.x = c.cv.getContext('2d'); }
/* (what the picture shows depends on where it lies within its first pixel, not on which pixel that is: moved by
   whole pixels, as his plane is when the camera sways, it is laid again, not drawn again) */
const full = key + '|' + (X1 - X0) + ',' + (Y1 - Y0) + '|' + [m[0], m[1] - X0, m[2] - Y0].map((v) => v.toFixed(4)).join(',');
c.fresh = c.key !== full;
if (c.fresh) {
const x = c.x;
if (c.cv.width !== X1 - X0 || c.cv.height !== Y1 - Y0) { c.cv.width = X1 - X0; c.cv.height = Y1 - Y0; }
x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, c.cv.width, c.cv.height);
x.setTransform(m[0], 0, 0, m[0], m[1] - X0, m[2] - Y0);
draw(x);
c.key = full;
}
c.at = [X0, Y0];
ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = op || 'source-over';
ctx.drawImage(c.cv, X0, Y0);
ctx.restore();
return c;
}

_shotD(ctx, W, H, t, T, way) {
const P = this._P, me = this;
const c = (b, sh, dp, a) => me._c(b, sh, dp, a);
const ramp = this._ramp, ease = this._ease;
const d = this._dpr, Hc = this._Hc || H;
const af = this._atticFrame(W, H), s = af.s, ox = af.ox, oy = af.oy;
const X = (v) => ox + v * s, Y = (v) => oy + v * s;
const u = this._talkU || 0, TP = this._talkPlan(), now = (this._now || 0) / 1000;
/* The attic lives quickly by itself: Spex's voice on the phone's screen, the dust in the beam, the hand-held camera,
   his breath and his hand. All of it reads the life time (_lifeT), so once the page has been left alone for 10 s
   nothing moves and nothing is drawn (a moment that plays still draws, see _moving). */
this._life = this._lifeA > 0 ? 2 : 0;
/* (seen through the vent on the way in, it is a picture of the scroll alone: no life, no sway, its dolly (way.dl) on
   the way to its rest) */
if (way && !way.out) this._life = 0;
/* Scrolling reaches each of the conversation's five moments (TALK_MOMENTS, with 24 px of give on the way back up),
   and the put-away 80 px into the next scene; each moment then plays by the clock, cue after cue (see _talkPlan and
   _chain). With motion off one of the ten stills shows instead. */
const sc = (this._scn || []).find((x) => x.n === 3), sp = sc ? this._seqSpan(3, this._V, sc.h) : [0, 675];
const give = 24 / Math.max(300, sp[1] - sp[0]);
let stl = this._still() ? (this._talkStill >= 0 ? TALK_STILLS[this._talkStill] : [-1, 0]) : null;
const reached = TALK_MOMENTS.map((m, k) => this._on('talk.m' + k, u, m, give)).concat(this._on('talk.away', T, 4 + 80 / 1300));
/* For a tool's picture of a moment part-way: its clock's pose may name `moment`, seconds into the latest moment
   reached, and the chain is held there as a still is (the flash too, at that time, see below). */
const pm = !stl && this._posed && this._posed.moment != null ? this._posed.moment : null;
let kPose = -1;
if (pm != null) { for (let k = 0; k < TALK_MOMENTS.length; k++) if (reached[k]) kPose = k; if (kPose >= 0) stl = [kPose, pm]; }
const ch = this._chain('talk', reached, TP, stl), M = ch.m;
const on = (k, x) => now >= ch.due(k, x), since = (k, x) => now - ch.due(k, x);
/* a moment that plays (not one simply finished, nor one skipped): only such a one sets off the light's strike or the flash */
const plays = (k) => M[k].s != null && M[k].s > -Infinity && !M[k].skip;
for (let k = 0; k < M.length; k++) if (!this._snap && M[k].s != null && !M[k].skip && now < ch.due(k, TP[k].end)) this._moving = true;
/* his arm brings the phone up with a little follow-through, once he has asked for the camera */
/* The put-away: once the cards are put away he lowers the phone (0.3 s into it), the pool slides down the boards
   with his aim, and the light goes out (at 0.55 s). Scrolled back up, he raises it again and the light is simply on
   (no strike, no flash). */
const AWAY = TALK_MOMENTS.length, lower = on(AWAY, 0.3), dark = on(AWAY, 0.55);
const up = on(0, TP[0].fx.raise) && !lower;
const raise = this._to('talk.raise', up ? 1 : 0, 13, 0.62);
/* Spex's light comes on at "light on," and strikes by the clock (talk.strike) */
const lit = on(1, TP[1].fx.light) && !dark;
/* As the light goes out, the eye, set for it, finds the attic darker than it is, and opens again in its own time
   (see _eye): the light's own way down. Only when it goes out by itself, not when a place is simply reached. */
if (!lit && this._litWas && !this._snap) this._eyeDown(0.45);
this._litWas = lit;
const sT = this._shot('talk.strike', plays(1) ? since(1, TP[1].fx.light) : -1, 0, 0.6, 0.6);
/* the phone's camera closes in on the stain at "4x", once the light is seen */
const zin = this._to('talk.zin', on(1, TP[1].fx.zoom) ? 1 : 0, 9, 1);
/* What the camera sees, on the roof itself (see _camMarks): its four corner marks come in a little large as the
   camera opens and lock onto the slope with a small overshoot; the bolt lights once the flash is armed. Lowered,
   both go. */
const lock = this._to('talk.lock', up ? 1 : 0, 16, 0.55), bolt = this._to('talk.bolt', on(1, TP[1].fx.armed) && !lower ? 1 : 0, 16, 1);
/* Spex's voice bars move only while someone speaks (his words: Spex listens; its answer: Spex speaks), and lie
   down between */
const WS = this._talkWords || [];
/* (and while Spex marks the photo: what it does is its answer) */
const acts = [[3, 'circle', PHOTO_CIRCLE], [3, 'white', PHOTO_WHITE], [4, 'caption', PHOTO_CAPTION]];
const speaking = M.some((m, k) => plays(k) && TP[k].cards.some((cd) => typeof cd.i === 'number' && now >= ch.due(k, cd.say) && now < ch.due(k, this._lineTo(cd.say, WS[cd.i])))) ||
  acts.some(([k, c, d]) => plays(k) && now >= ch.due(k, TP[k].fx[c]) && now < ch.due(k, TP[k].fx[c] + d));
const voiceA = this._to('talk.voice', speaking ? 1 : 0, 12, 1);
/* (for the page's self-checks: the voice bars, and the room's plates as the camera saw them) */
this._voiceNow = voiceA;
/* The flash is a photograph: it goes off once, on its cue after "Okay, now take it.", from the lens, and takes its own time,
   1.5 s in all (fT, seconds into it). Going back up the page it does not fire again (see _shot and _chain).
   - 0 to 33 ms: a flat white veil, the star at the lens; `flash`, the light it gives, is full at once;
   - the veil is gone by about 100 ms (exp(-(fT - 0.033) / 0.03)), so the photograph is seen in full colour;
   - to 120 ms: full exposure, falling off with distance from the lens, hard shadows; then `flash` falls by
     exp(-(fT - 0.12) / 0.09);
   - 120 to 900 ms: a ghost of the frame at 120 ms (`ghost`, see _ghostCopy) laid back at 0.3 exp(-(fT - 0.12) / 0.25);
   - after it the eye is knocked to 0.88 of the light, open again by 1.5 s (`knock`);
   - the phone's screen goes black for a frame and holds the photo until 0.6 s.
   For the checks, film._force = { flash: 0 to 1 } holds its light at a level, with nothing else of it. */
const fPose = kPose === 2 ? pm - TP[2].fx.flash : null;
const fT = fPose != null ? (fPose >= 0 && fPose < 1.5 ? fPose : -1) : this._shot('talk.flash', plays(2) ? since(2, TP[2].fx.flash) : -1, 0, 1.5, 1.2);
let flash = fT < 0 ? 0 : fT < 0.12 ? 1 : Math.exp(-(fT - 0.12) / 0.09);
let veil = fT < 0 ? 0 : fT < 0.033 ? 1 : Math.exp(-(fT - 0.033) / 0.03), ghost = fT >= 0.12 && fT < 0.9 ? 0.3 * Math.exp(-(fT - 0.12) / 0.25) : 0;
let knock = fT < 0.12 ? 1 : fT < 0.4 ? 1 - 0.12 * (fT - 0.12) / 0.28 : 1 - 0.12 * Math.exp(-(fT - 0.4) / 0.35);
const shutter = fT >= 0 && fT < 0.033 ? 'black' : fT >= 0.033 && fT < 0.6 ? 'photo' : 'live';
/* (on a wide window of more than FLASH_BIG_PX the flash and its veil peak at FLASH_BIG of a phone's: the same white
   over a screen that size, close to the eyes, is a glare rather than a photograph) */
if (this._isWide && W * H > FLASH_BIG_PX) { flash *= FLASH_BIG; veil *= FLASH_BIG; }
if (this._force && this._force.flash != null) { flash = this._force.flash; veil = 0; ghost = 0; knock = 1; }
if (flash < 0.004) flash = 0;
if (veil < 0.004) veil = 0;
this._flashNow = flash;
/* The photo (see _photoSt): how far into each of its three moments (taken; circled and made white; captioned and
   filed) it is, in seconds, null for a moment not reached, while the third is reached and the cards are not put
   away. A moment plays when it was reached at reading pace (not in a flick: the moment before it skipped, or the
   page flying past), and the photo is taken only by a flash that went off on its cue (in a still, each is held at
   the still's time). Hurried, it plays its short form (see _chain): its steps one after another, fast, in their
   order. Otherwise (hurried while the page flies past) that moment is simply done (Infinity): nothing of it moves,
   and at the end the card comes with the photo's picture and check. */
let pho = null;
if (M[2].s != null && !(M[AWAY].s != null && now >= M[AWAY].s)) {
const pp = this._phoPass || (this._phoPass = {}), fl = this._shots && this._shots['talk.flash'];
pho = [2, 3, 4].map((k) => {
if (M[k].s == null) return null;
const q = pp[k] || (pp[k] = { s: null, calm: false });
if (q.s !== M[k].s) { q.s = M[k].s; q.calm = !M[k - 1].skip && Math.abs(this._speed || 0) < RUSH * this._vh; }
const fired = k !== 2 || (fl && fl.t0 >= M[2].s - 1e-6) || now < ch.due(2, TP[2].fx.flash);
if (stl) return now - M[k].s;
if (!plays(k) || !q.calm) return Infinity;
if (M[k].h != null) return M[k].w ? ch.x(k) : Infinity;
return fired ? now - M[k].s : Infinity;
});
}
/* The light the attic is in, as numbers (see "The attic's light" below and _atticLight):
   - the eye (_eye): 0.45 open as the attic first shows, open in about 1.5 s; knocked back by the flash;
   - the torch: full 60 ms after it strikes, and because the eye was used to the dark, its first frames read 15% over
     (`over`), settled in 0.3 s;
   - the room's own dark lets `ambT` of the lit picture through, never under 6%, more as the eye opens;
   - `flashL`, how much the flash lights. */
/* (the eye moves on in steps of 1/128, too small to see: between steps the light buffer and his kept light are
   used again instead of being made anew) */
const eye = Math.round(this._eye() * knock * 128) / 128, over = sT < 0.06 ? 1 : 1 + 0.15 * Math.exp(-(sT - 0.06) / 0.08);
const torch = lit ? (sT < 0 ? 1 : Math.min(1, sT / 0.06)) : 0, ambT = Math.max(0.06, 0.04 + 0.06 * eye), flashL = flash;
/* (for the page's self-checks) */
this._lightNow = { eye: eye, torch: torch, over: over, veil: veil, ghost: ghost, knock: knock, shutter: shutter };
ctx.setTransform(d, 0, 0, d, 0, 0);
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
/* The camera. It does not zoom a flat picture: it moves through the room (see _atticRoom), so the rafters slide past
   one another.
   - It creeps in with the scroll through the conversation (his plane 4.5% nearer at its end) and a little to the
     side (creep: the nearest rafters slide about 7 px against the far gable), and leans in 2% more as Spex's light
     strikes (talk.push, on the clock).
   - At rest it is held by hand: a slow sway on two periods that never line up (11 s and 17 s), at most about
     2.5 px on his plane and a fifth of that on the far gable. It reads the film's life time (_lifeT, which slows
     to a stop when the page is left alone, see _frame), in steps of 1/15 s, so the light buffer and his kept
     pictures are made again at most 15 times a second.
   - His plane (depth ATTIC_KM) is drawn under one zoom about the vanishing point and one shift, moved in whole
     device pixels only, so a kept picture of him is laid again, not drawn again, as the camera sways. */
const push = this._to('talk.push', lit ? 1 : 0, 7, 0.9);
/* (on the way out the scroll's creep and lean, and the hand's sway, run out as the camera backs away, `keep`) */
const keep = way && way.out ? 1 - way.k : 1, held = this._still() || (way && !way.out);
const grow = (0.045 * ease(u) + 0.02 * push) * keep + (way ? 1 / (1 + ATTIC_KM * way.dl) - 1 : 0), dl = (1 / (1 + grow) - 1) / ATTIC_KM;
const tau = way && !way.out ? 0 : Math.floor((this._lifeT || 0) * 15) / 15;
const creep = 1.0 * ease(u) * keep;
const swx = creep + (held ? 0 : keep * 0.42 * (0.6 * Math.sin(6.2832 * tau / 11) + 0.4 * Math.sin(6.2832 * tau / 17)));
const swy = held ? 0 : keep * 0.2 * (0.55 * Math.sin(6.2832 * tau / 17) - 0.45 * Math.sin(6.2832 * tau / 11));
const zoom = 1 + grow, zx = X(ATTIC_VP[0]), zy = Y(ATTIC_VP[1]), kkM = ATTIC_KM * zoom;
const shx = Math.round(-s * kkM * swx * d) / d, shy = Math.round(-s * kkM * swy * d) / d;
const cam = { dl: dl, cx: swx, cy: swy, zoom: zoom, zx: zx, zy: zy, shx: shx, shy: shy };
const Z = (p) => [zx + (p[0] - zx) * zoom + shx, zy + (p[1] - zy) * zoom + shy];
/* He arrives (flown in through the vent): while the attic is seen through the vent he is still below, under the
   hatch's light; once the attic alone is drawn he climbs up into the frame in two steps and the hatch closes behind
   him (`talk.arrive`, on the clock, only going down the page). `rise` is how far below his place he is, in the
   scene's units (in whole device pixels, so his kept pictures are laid again, not drawn again); `hatch` how open
   the hatch is. Reached in a jump, or with the cut, he is simply there and the hatch is shut. */
const arr = WAY_IN === 'vent' && !this._still() ? this._shot('talk.arrive', this._e3, this._E1, ARRIVE, 0.5) : -1;
const below = (Hc - Y(222)) / (s * zoom) + 20, g5 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * x * (10 - 15 * x + 6 * x * x); };
/* He leaves (LEAVE, seconds into the put-away, after the light has gone out): the hatch's light opens under him, he
   steps down to his shoulders and then out of sight, and the hatch closes after him. Reached in a jump he is simply
   gone; scrolled back up above the put-away he is simply there again. */
const lv = M[AWAY].s != null && !stl ? since(AWAY, 0) : -1, gi = (x, a) => g5((x - a[0]) / (a[1] - a[0]));
const comeU = arr >= 0 ? below * (1 - 0.55 * g5(arr / STEP_1) - 0.45 * g5((arr - STEP_2[0]) / (STEP_2[1] - STEP_2[0]))) : 0;
const riseU = way && !way.out ? below : lv >= 0 ? below * (0.45 * gi(lv, LEAVE.down1) + 0.55 * gi(lv, LEAVE.down2)) : comeU;
const rise = Math.round(riseU * d * s * zoom) / (d * s * zoom);
const hatch = way && !way.out ? 1 : lv >= 0 ? gi(lv, LEAVE.open) * (1 - gi(lv, LEAVE.shut)) : arr >= 0 ? 1 - g5((arr - STEP_2[1]) / (ARRIVE - STEP_2[1])) : 0;
/* (for the camera's way out: it moves only once he has left and the cards have gone) */
this._leftNow = lv >= LEAVE.gone;
/* The evening comes into the attic once his light is out (EVE_IN, on the clock from the put-away, so a thumb resting
   anywhere after it sees the whole of it, and he leaves against it): the far louvre's light turns to the low sun's
   and becomes the picture (see `gold` below and _atticLight). It is simply there when things land finished. Scrolled
   back above the put-away it goes, never faster than EVE_S for its whole way. Not with motion off or the cut. Seen
   through the gap of the boards on the way out it is full. */
const eveX = lv >= 0 ? ramp(EVE_IN[0], EVE_IN[1], lv) : 0;
const eveT = way && way.out && !way.attic ? 1 : WAY_IN === 'vent' && !this._still() && !stl ? eveX * (2 - eveX) : 0;
const ES = this._eveS || (this._eveS = { x: eveT, fc: -9 });
if (this._snap || ES.fc < this._fc - 1 || eveT >= ES.x) ES.x = eveT;
else if (ES.fc !== this._fc) ES.x = Math.max(eveT, ES.x - this._dt / EVE_S);
if (ES.x !== eveT || (eveT > 0 && eveX > 0 && eveX < 1)) this._moving = true;
ES.fc = this._fc;
/* (for the page's self-checks) */
this._arriveNow = { rise: rise, hatch: hatch };
ctx.save();
ctx.translate(zx + shx, zy + shy); ctx.scale(zoom, zoom); ctx.translate(-zx, -zy);

/* the attic itself, as it looks lit (see _atticRoom) */
const room = this._atticRoom(ctx, W, Hc, X, Y, s, cam), vx = room.vx, vy = room.vy, bx = room.bx, by = room.by;
this._atticRoomNow = room;
let g;

/* What he does in the attic besides holding the phone up and lowering it (ATTIC_ACT):
   - He speaks with his head: while his own words are said (the lines marked "you") his cap dips a little with them
     and comes up between.
   - "Okay, now take it.": his hand stops wandering for the shot (from `hold` s before the flash), the shutter kicks it up a
     little at the flash, and he lets go of the hold after (`relax` s).
   - Between his acts his weight shifts slowly from foot to foot, a round of `sway` s, as it always had; while any of
     the conversation's moments plays, or he climbs in or out, it stands.
   A moment begun at a flick or while the page flew past (its `fast`) is over before his dip or his hold could be
   seen: he does neither then. */
const fs = fPose != null ? fPose : plays(2) && !M[2].fast ? since(2, TP[2].fx.flash) : -9;
const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const holdA = this._still() ? 0 : fs >= -ATTIC_ACT.hold && fs < 0 ? sm((fs + ATTIC_ACT.hold) / 0.15) : fs >= 0 && fs < ATTIC_ACT.kick + ATTIC_ACT.relax ? 1 - sm((fs - ATTIC_ACT.kick) / ATTIC_ACT.relax) : 0;
const kick = this._still() || fs < 0 || fs >= ATTIC_ACT.kick ? 0 : Math.sin(Math.PI * fs / ATTIC_ACT.kick);
const says = !this._still() && M.some((mm, k) => plays(k) && !mm.fast && TP[k].cards.some((cd) => typeof cd.i === 'number' && this._say[cd.i] && this._say[cd.i].who === 'you' && WS[cd.i] && now >= ch.due(k, cd.say) && now < ch.due(k, this._lineTo(cd.say, WS[cd.i]))));
const dip = this._to('talk.dip', says ? ATTIC_ACT.dip : 0, 14, 1);
const acting = M.some((mm, k) => plays(k) && now < ch.due(k, TP[k].end)) || (arr >= 0 && arr < ARRIVE) || (lv >= 0 && lv < LEAVE.gone);
/* (how fast his weight shifts, not a thing drawn: the shift itself is life at rest, so this spring coming back after a
   moment does not keep the film "on its way") */
const wasMoving = this._moving;
const stand = this._to('talk.stand', acting ? 0 : 1, 6, 1);
this._moving = wasMoving;
this._swayRate = stand;
if (way && !way.out) this._swayT = 0;
const sway = this._manSway != null ? this._manSway : Math.sin(2 * Math.PI * Math.floor((this._swayT || 0) * 15) / 15 / ATTIC_ACT.sway + 0.7);
/* (for the page's self-checks: the act that plays in the attic, the dip, the hold, the kick, and how much of his standing shows) */
this._actNow = Object.assign(this._actNow || {}, { attic: holdA > 0.01 || kick > 0 ? 'shutter' : Math.abs(dip) > 0.01 ? 'speak' : acting ? 'moment' : null, dip: Math.round(dip * 1000) / 1000, hold: Math.round(holdA * 1000) / 1000, kick: Math.round(kick * 1000) / 1000, stand: Math.round(stand * 1000) / 1000 });
/* The phone is low at first and comes up to aim once the camera opens. */
/* His hand is not a tripod. While he holds the phone up it wanders a little, 1.5 to 2.5 units, slowly, on three
   periods that never line up; the light goes with it (the pool, the beam and the shadows, see poolC). Lowered, it
   wanders half as much. It reads the life time in the camera's steps (tau), so it stops when the picture rests. */
const shake = this._still() || way ? 0 : (0.5 + 0.5 * raise) * (1 - holdA);
const tx = shake * (1.1 * Math.sin(6.2832 * tau / 2.3) + 0.6 * Math.sin(6.2832 * tau / 3.7 + 1.1) + 0.25 * Math.sin(6.2832 * tau / 1.3 + 2.3));
const ty = shake * (0.9 * Math.sin(6.2832 * tau / 2.9 + 0.4) + 0.55 * Math.sin(6.2832 * tau / 1.9 + 2.9) + 0.25 * Math.sin(6.2832 * tau / 1.1 + 0.7));
const wx = 181 - 4 * raise + tx - 0.6 * kick, wy = 372 - 36 * raise + ty - ATTIC_ACT.up * kick, hx = wx - 9, hyM = wy - 27, hy = hyM + rise;

/* The inspector, from behind (see MAN): his body here, before the dark is laid on; his lit sides and his rim after
   it; the finger tips over the phone after the phone. Each part is drawn in the scene's units, inside its slow zoom. */
/* the phone's tilt follows the arm through: it comes up on a softer spring than the arm, a beat later and with a
   little more swing, and turns a hair after the hand's wander */
const tilt = this._to('talk.tilt', up ? 1 : 0, 9, 0.5);
const mx = 272, yFloor = Y(492) + Math.max(0, Hc - Y(492)) + 90, ang = -0.26 + 0.2 * tilt - 0.03 * kick + 0.012 * shake * (1.1 * Math.sin(6.2832 * tau / 2.3 - 0.6) + 0.6 * Math.sin(6.2832 * tau / 3.7 + 0.5));
const man = {
c: c, sd: (a) => me._shadow(a), rr: (cx, x, y, w, h, r) => me._rr(cx, x, y, w, h, r), poly: (cx, pts) => me._poly(cx, pts),
P: P, t: tau, still: this._still(), raise: raise, light: torch, flash: flash,
phone: { x: hx, y: hyM, angle: ang }, wrist: [wx, wy], floor: (yFloor - oy) / s, dip: dip,
move: Object.assign({ sway: sway }, this._manMove || {}),
/* the smallest move of his worth drawing: a fifth of a pixel */
q: 0.2 / (d * s * zoom)
};
/* Each of his three parts is kept as a picture (see _kept), drawn again only when he has moved by a step worth
   drawing or the light on him changes: he costs a millisecond to draw, a kept picture a few hundredths. The box
   of each part is in his own units; m maps them to the canvas's pixels through the camera's zoom. */
const mk = d * s * zoom, m = [mk, d * (zx + (ox - zx) * zoom + shx), d * (zy + (oy - zy) * zoom + shy) + mk * rise];
const pose = [MAN.atticPoseKey(man), (Math.round(dip / man.q) * man.q).toFixed(4), raise.toFixed(4), wx.toFixed(4), wy.toFixed(4), ang.toFixed(4), man.floor.toFixed(2), this._still() ? 1 : 0].join(',');
const r4 = (v) => (Math.round(v * 1e4) / 1e4);
const manDraw = (part, box, key, cap) => this._kept(part, ctx, m, box[0], box[1], box[2], box[3], key, (x) => {
x.lineCap = cap; x.lineJoin = cap === 'round' ? 'round' : 'miter'; x.lineWidth = 1; x.setLineDash([]);
MAN[part](x, man);
});
const body = manDraw('atticBack', [150, 255, 382, man.floor + 2], pose, 'butt');
/* (his head's top, his joints and the phone on the screen, CSS px, and q, the step his pose is drawn in (his units),
   for the page's self-checks: read, not drawn) */
{ const ap = MAN.atticPose(man), scr = (q) => [Math.round((m[0] * q[0] + m[1]) / d * 100) / 100, Math.round((m[0] * q[1] + m[2]) / d * 100) / 100];
this._manNow.attic = { at: scr([0, 0]), k: Math.round(m[0] / d * 1e4) / 1e4, q: man.q, top: scr([272, 263.7 + (Math.round(dip / man.q) * man.q)]), shoulderL: scr(ap.SL), shoulderR: scr(ap.SR), elbowL: scr(ap.EL), elbowR: scr(ap.ER), hand: scr(ap.WL), handR: scr(ap.WR), hip: scr([ap.hx, 485]), phone: scr([hx, hyM]) }; }
/* the line ends his arms leave set for what follows */
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
/* the head's size, for where the captions' lines end */
const f = 0.66;

/* The attic's light. The room and his body are drawn as they look lit; the light buffer (see LightBuf, filled by
   _atticLight) says how much of that light each place gets, and is multiplied on once. The dark is made of light
   shapes: the far louvre, its four shafts and their cold patches on the floor, his outline. Then Spex's light: the
   pool lying on the sloping boards, its spill, the cone, the warm light the roof sends back, the phone's screen,
   and the shadows of what stands in its way. The buffer is in the screen's units, so the camera's zoom is put on
   every place and size. */
/* the pool is where he aims: the hand's wander walks it about twice as far over the boards */
const lens = [X(hx) - 2 * s, Y(hy) - 19 * s], aimDown = lower ? 1 - raise : 0;
const poolC = [bx - room.V[0] * (25 - 110 * aimDown) * s + 2.2 * tx * s, by + 8 * s - room.V[1] * (25 - 110 * aimDown) * s + 2.2 * ty * s];
/* Once he has gone the far louvre's light turns to the low sun's colour (`gold`, the evening's share: its light
   pictures in the day's blue and in the evening's colour, each made once, laid on in the shares 1 - gold and gold;
   in 32nds, so the light buffer is made again at most 32 times on the way) and becomes the picture: its shafts
   reach clearly further across the floor and the insulation, wider and stronger, their pools bright and warm, a warm
   bloom on the gable and the nearest rafters, and enough of it on the rafters that the room's shape reads, while it
   stays a dark attic at dusk (see _atticLight).
   While the camera waits the light breathes a little, as if a cloud passed the low sun (`br`, on the life time in
   the camera's steps, in 64ths, so it rests when the picture rests). */
const gold = Math.round(ES.x * 32) / 32;
const br = gold > 0 ? 1 + Math.round(64 * 0.075 * (0.6 * Math.sin(6.2832 * tau / 7.3) + 0.4 * Math.sin(6.2832 * tau / 12.7 + 1.3))) / 64 : 1;
const shafts = [0, 1, 2, 3].map((j) => {
const p0 = room.map(vx - 7 + j * 4.7, vy - 29 + j * 4.6, 1), q1 = room.map(vx - 22 - j * 15, vy + 66 + j * 9, (66 + j * 9) / 32), h0 = 1.4 * s, h1 = (3.5 + j) * (1 + 0.35 * gold) * s;
const p1 = [p0[0] + (q1[0] - p0[0]) * (1 + 0.6 * gold), p0[1] + (q1[1] - p0[1]) * (1 + 0.6 * gold)];
const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l;
return { p0: p0, p1: p1, half: h1, clip: [[p0[0] + nx * h0, p0[1] + ny * h0], [p1[0] + nx * h1, p1[1] + ny * h1], [p1[0] - nx * h1, p1[1] - ny * h1], [p0[0] - nx * h0, p0[1] - ny * h0]], patch: [p1[0], p1[1], (14 + 5 * j) * (1 + 0.45 * gold) * s, (4.2 + 1.6 * j) * (1 + 0.45 * gold) * s] };
});
const coneHalf = 118 * s, coneDir = Math.atan2(poolC[1] - lens[1], poolC[0] - lens[0]), cnx = -Math.sin(coneDir), cny = Math.cos(coneDir);
const cone = [[lens[0] + cnx * 2.5 * s, lens[1] + cny * 2.5 * s], [poolC[0] + cnx * coneHalf, poolC[1] + cny * coneHalf], [poolC[0] - cnx * coneHalf, poolC[1] - cny * coneHalf], [lens[0] - cnx * 2.5 * s, lens[1] - cny * 2.5 * s]];
const lightAt = { room: room, X: X, Y: Y, s: s, Hc: Hc, zx: zx, zy: zy, zoom: zoom, shx: shx, shy: shy, lens: lens, poolC: poolC, shafts: shafts, cone: cone, hx: hx, hy: hy, hatch: hatch, eye: eye, ambT: ambT, torch: torch, over: over, flash: flashL, gold: gold, br: br };
/* The buffer is filled again only when what it is made from has changed: at rest under a steady torch the light
   is the same from frame to frame, and the buffer of the last frame is simply multiplied on again. */
const lb = this._lb || (this._lb = new LightBuf());
const lbKey = [W, Hc, ctx.canvas.width, ctx.canvas.height, ox, oy, s, zoom, shx, shy, swx, swy, hx, hy, eye, ambT, torch, over, flashL, hatch, gold, br].join(',');
if (lb.key !== lbKey) {
lb.begin(W, Hc, ctx.canvas.width, ctx.canvas.height, NIGHT);
this._atticLight(lb, lightAt);
lb.key = lbKey;
}
lb.apply(ctx, d);
const amb = lb.A;
/* The flash's shadows: the same shapes as the torch's (see _atticShadows), but hard, at full size, flat colour
   multiplied on (they are noted for the lid's colour). */
const hard = [];
if (flashL > 0) {
ctx.save(); ctx.globalCompositeOperation = 'multiply';
const col = [52, 58, 84];
for (const sh of this._atticShadows(Object.assign({ hardOnly: true }, lightAt))) {
const a = 0.6 * flashL * sh.k;
ctx.save();
if (sh.clip) { this._poly(ctx, sh.clip); ctx.clip(); }
ctx.fillStyle = 'rgba(' + col.join(',') + ',' + a.toFixed(3) + ')'; this._poly(ctx, sh.poly); ctx.fill();
ctx.restore();
hard.push({ poly: sh.poly.map(Z), clip: sh.clip ? sh.clip.map(Z) : null, a: a, col: col });
}
ctx.restore();
}
/* After the dark, what glows in the air, laid on with 'lighter'. Each round one is also noted for the lid's colour. */
const air = [], eyeO = eye * over;
const glow = (bmp, x, y, r, a) => { if (!(a > 0)) return; this._glow(ctx, bmp, x, y, r, a); air.push({ bmp: bmp, at: Z([x, y]), r: r * zoom, a: Math.min(1, a) }); };
const ventBmp = this._lightBmp('vent', 128, [[0, 1, VENT_RGB], [0.28, 0.17 / 0.46, [120, 160, 240]], [1, 0, [120, 160, 240]]]), eveEdge = EVE_RGB.map((v) => v * 0.85);
const eveBmp = this._lightBmp('vent', 128, [[0, 1, EVE_RGB], [0.28, 0.17 / 0.46, eveEdge], [1, 0, eveEdge]], EVE_RGB), starBmp = this._lightBmp('star', 64, [[0, 1], [0.25, 0.5], [1, 0]], [255, 250, 236]);
const stillGlows = [
/* the far louvre: cold daylight, all the light there is before Spex's */
[ventBmp, room.map(vx, vy - 22, 1)[0], room.map(vx, vy - 22, 1)[1], 50 * s * (1 + 0.5 * gold), 0.46 * eye * (1 + 0.3 * gold) * (1 - gold)],
/* (and in the evening's colour, once he has gone) */
[eveBmp, room.map(vx, vy - 22, 1)[0], room.map(vx, vy - 22, 1)[1], 50 * s * (1 + 0.5 * gold), 0.46 * eye * (1 + 0.6 * gold) * gold * br],
/* the star at the lens: the only bright point of the torch itself */
[starBmp, lens[0], lens[1], 11 * s, 0.95 * torch * eyeO],
/* the pool's hot middle is brighter than the boards' own colour (more than the buffer can give), so it is laid on
   again; the eye's first frames, a touch over, more so */
[this._lightBmp('poolOver', 128, [[0, 1], [0.5, 0.5], [1, 0]], TORCH_RGB), poolC[0], poolC[1], 120 * s, (0.2 + (over - 1) * 2.4) * torch * eye],
/* his phone's screen lights his hand and the side of his head a little */
[this._lightBmp('screen', 128, [[0, 1], [1, 0]], [170, 195, 255]), X(hx), Y(hy), 44 * s, 0.16],
/* the hatch's opening, below the frame's edge: its warm bloom */
[this._lightBmp('hatchGlow', 128, [[0, 1], [0.4, 0.4], [1, 0]], [255, 196, 132]), X(262), Hc + 4 * s, 70 * s, 0.5 * hatch]
];
for (const g of stillGlows) if (g[4] > 0) air.push({ bmp: g[0], at: Z([g[1], g[2]]), r: g[3] * zoom, a: Math.min(1, g[4]) });
const shaftBmp = this._lightBmp('shaft', 128, [[0, 1], [1, 0.2]], VENT_RGB, true), shaftEve = this._lightBmp('shaft', 128, [[0, 1], [1, 0.2]], EVE_RGB, true);
const bdx = poolC[0] - lens[0], bdy = poolC[1] - lens[1], bl = Math.hypot(bdx, bdy), bHalf = 80 * s;
ctx.save(); ctx.globalCompositeOperation = 'lighter';
for (const g of stillGlows) this._glow(ctx, g[0], g[1], g[2], g[3], g[4]);
/* the louvre's four dusty shafts; with Spex's light on, the eye has adapted to it: the shafts are a third as
   strong, so the two beams are never mistaken for each other */
for (const sh of shafts) for (const [bm, k] of [[shaftBmp, 1 - gold], [shaftEve, gold * br]]) if (k > 0) this._beam(ctx, bm, sh.p0[0], sh.p0[1], sh.p1[0], sh.p1[1], sh.half * 1.6, 0.075 * eye * (1 - 0.67 * torch) * (1 + 2.2 * gold) * k, sh.clip);
/* the dust in the louvre's shafts once he has gone: 80 motes drifting slowly down each shaft and across it on the
   life time, each as bright as the shaft is where it floats (brighter as the evening comes in), gathered by depth
   and strength (in eighths), one fill each */
if ((gold > 0 || this._leftNow) && !(torch > 0)) {
const t = this._still() ? 0 : this._lifeT || 0, dust = {};
for (let i = 0; i < 80; i++) {
const sh = shafts[i % 4], k = Math.floor(i / 4) % 3, along = ((i * 0.618034) % 1 + t * [0.016, 0.025, 0.036][k]) % 1, side = ((i * 0.3719 + 0.13) % 1) * 2 - 1;
const dx = sh.p1[0] - sh.p0[0], dy = sh.p1[1] - sh.p0[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, wide = (1.4 * s + (sh.half - 1.4 * s) * along) * side * 0.85;
const mx = sh.p0[0] + dx * along + nx * wide + Math.sin(t * 0.45 + i) * 1.5 * s, my = sh.p0[1] + dy * along + ny * wide + Math.sin(t * 0.6 + i * 1.7) * (1 + k) * 1.2 * s;
const a = (0.45 + 0.55 * gold) * br * eye * (0.3 + 0.7 * Math.sin(Math.PI * along)) * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.3)) * [0.45, 0.7, 0.6][k];
const q = Math.round(a * 8);
if (q < 1) continue;
(dust[k * 10 + q] || (dust[k * 10 + q] = [])).push(mx, my, [0.7, 1, 1.35][k] * s);
}
for (const key in dust) {
const m = dust[key];
ctx.fillStyle = 'rgba(255,226,184,' + ((key % 10) / 8).toFixed(3) + ')'; ctx.beginPath();
for (let i = 0; i < m.length; i += 3) { ctx.moveTo(m[i] + m[i + 2], m[i + 1]); ctx.arc(m[i], m[i + 1], m[i + 2], 0, 6.2832); }
ctx.fill();
}
}
/* the slab of the hatch's light, standing up from the opening into the dust of the attic */
if (hatch > 0) this._beam(ctx, this._lightBmp('hatchSlab', 128, [[0, 1], [1, 0]], [255, 206, 150], true), X(266), Hc + 6 * s, X(284), Y(250), 44 * s, 0.14 * hatch,
[[X(222), Hc + 10 * s], [X(306), Hc + 10 * s], [X(304), Y(250)], [X(262), Y(250)]]);
if (torch > 0) {
/* Spex's beam in the air, seen because of the dust in it: from the lens on the phone's far side to the boards,
   strongest at the phone, soft at its edges, thinning to nothing before the stain (see _wedgeBmp) */
ctx.save(); ctx.transform(bdx / 256, bdy / 256, -bdy / bl * bHalf / 32, bdx / bl * bHalf / 32, lens[0] + bdy / bl * bHalf, lens[1] - bdx / bl * bHalf);
ctx.globalAlpha = Math.min(1, 0.95 * torch * eyeO); ctx.drawImage(this._wedgeBmp(TORCH_RGB), 0, 0);
ctx.restore();
/* the star's rays */
ctx.strokeStyle = 'rgba(255,250,236,' + Math.min(1, 0.6 * torch * eyeO).toFixed(3) + ')'; ctx.lineWidth = 0.7 * s; ctx.lineCap = 'round';
ctx.beginPath(); ctx.moveTo(lens[0] - 9 * s, lens[1] + 2 * s); ctx.lineTo(lens[0] + 9 * s, lens[1] - 2 * s); ctx.moveTo(lens[0] - 1.5 * s, lens[1] - 7 * s); ctx.lineTo(lens[0] + 1.5 * s, lens[1] + 7 * s); ctx.stroke();
/* the stain's wet edge glints */
ctx.save(); ctx.transform(room.U[0] * 0.86 * s, room.U[1] * 0.86 * s, room.V[0] * 0.86 * s, room.V[1] * 0.86 * s, bx, by + 8 * s);
this._glint(ctx, 0, 0, 1, torch * eyeO);
ctx.restore();
/* the dust: 48 motes in three depths drifting through the beam, each as bright as the beam is where it floats; the
   near ones are soft and quick, the far ones fine and slow */
const cdx = bdx, cdy = bdy, moteBmp = this._lightBmp('mote', 32, [[0, 1], [0.5, 0.4], [1, 0]], TORCH_RGB);
const motes = {}, t = this._still() ? 0 : this._lifeT || 0;
for (let i = 0; i < 48; i++) {
const k = i % 3, along = ((i * 0.618034) % 1 + t * [0.008, 0.016, 0.03][k]) % 1, side = (((i * 0.3719 + 0.13) % 1) * 2 - 1) * 0.85 + 0.06 * Math.sin(t * 0.7 + i);
const half = bHalf * (0.06 + 0.94 * along) * side, lift = Math.sin(t * 0.9 + i) * (1 + k) * 1.5 * s;
const mxp = lens[0] + cdx * along + cnx * half, myp = lens[1] + cdy * along + cny * half + lift;
const a = torch * eyeO * (1 - 0.65 * along) * (1 - 0.7 * side * side) * Math.sin(Math.PI * along) * [0.4, 0.6, 0.45][k] * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 2.1));
if (a <= 0.01) continue;
if (k === 2) { this._glow(ctx, moteBmp, mxp, myp, 2.8 * s, a); continue; }
/* the fine ones are gathered by depth and by strength (in eighths), one fill for each */
const q = Math.min(8, Math.max(1, Math.round(a * 8))), key = k * 10 + q;
(motes[key] || (motes[key] = [])).push(mxp, myp, (k ? 0.95 : 0.55) * s);
}
for (const key in motes) {
const m = motes[key];
ctx.fillStyle = 'rgba(255,246,224,' + ((key % 10) / 8).toFixed(3) + ')'; ctx.beginPath();
for (let i = 0; i < m.length; i += 3) { ctx.moveTo(m[i] + m[i + 2], m[i + 1]); ctx.arc(m[i], m[i + 1], m[i + 2], 0, 6.2832); }
ctx.fill();
}
}
/* the flash's bloom, from the lens: his hand and the phone go white-hot; its star */
glow(this._lightBmp('flash', 256, [[0, 1], [0.3, 0.55], [1, 0]], [255, 255, 255]), lens[0], lens[1], 120 * s, 0.8 * flashL);
/* and its wide fall-off over everything near, past the far part of the attic, which it barely reaches */
if (flashL > 0) {
const fb = this._lightBmp('flashWide', 256, [[0, 1], [0.5, 0.45], [1, 0]], [255, 255, 255]), far = room.far;
ctx.save(); ctx.beginPath(); ctx.rect(-60, -60, W + 120, Hc + 120); far.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.clip('evenodd');
this._glow(ctx, fb, lens[0], lens[1], 340 * s, 0.35 * flashL);
ctx.restore();
air.push({ bmp: fb, at: Z(lens), r: 340 * s * zoom, a: 0.35 * flashL, out: far.map(Z) });
}
glow(starBmp, lens[0], lens[1], 34 * s, veil);
/* the marks go as the photo is taken: it is what lifts off from inside them */
const tk = pho == null ? 0 : Math.max(0, Math.min(1, (pho[0] - TP[2].fx.lift) / PHOTO_LIFT));
this._camMarks(ctx, room, s, lock, zin, bolt, 1 - tk);
ctx.restore();
/* His colours as the dark leaves them where he is: lit, then taken toward the night blue as far as the dark lies
   there (k of it; his hand is a little less dark for the screen's light). */
const cDark = (b, sh, k, al) => { const v = me._rgb(b, sh), q = amb * (k == null ? 0.7 : k); return me._rgba([0, 1, 2].map((i) => v[i] + (NIGHT[i] - v[i]) * q), al); };
man.amb = amb; man.cDark = cDark; man.skin = (sh) => cDark(P.skin, sh);
man.dark = (x, y) => { const p = Z([X(x), Y(y)]); return lb.at(p[0], p[1])[1]; };
/* His rim is the light that reaches him, each light as strong as it is: the vent's cold daylight (as open as the eye
   is), Spex's warm white (with the strike's first frames over), white in the flash. */
const rimV = 0.3 * eye * (1 - 0.6 * torch), rimT = 0.62 * torch * eyeO, rimS = Math.max(1e-6, rimV + rimT);
man.rim = { col: [0, 1, 2].map((i) => { const v = (VENT_RGB[i] * rimV + TORCH_RGB[i] * rimT) / rimS; return v + (255 - v) * flash; }), a: Math.min(1, rimS) * (1 - flash) + 0.95 * flash, w: 1.4 + 0.9 * torch * (1 - flash) + 0.5 * flash };
/* the vent's own cold edge, from above: kept while the torch is on (the warm light comes from the side) */
man.rimC = { col: VENT_RGB, a: 0.55 * eye * (1 - flash) };
/* (the light on him, for the page's self-checks: read, not drawn) */
if (this._manNow.attic) this._manNow.attic.light = { rim: Math.round(man.rim.a * 1000) / 1000, white: Math.round(Math.min(man.rim.col[0], man.rim.col[1], man.rim.col[2])), torch: Math.round(torch * 1000) / 1000, flash: Math.round(flash * 1000) / 1000 };
/* The flash is in front of him and points away from him: he gets only what the room bounces back, so he is a dark,
   slightly warm figure against the lit room (his kept body under a warm dark, a trace of his own colours left so he
   is not a flat cut-out), with a crisp white edge on the side toward the phone (his rim, below) and his hand and the
   phone's rim catching it. The veil's fading tail is the room's overexposure, not light on him: after the one white
   frame it is laid before him, so it does not wash him pale (while the ghost shows, the veil goes last again, the
   order the top row's sums assume). */
const veilEarly = veil > 0 && veil < 1 && !(ghost > 0);
if (veilEarly) { ctx.save(); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * veil).toFixed(3) + ')'; ctx.fillRect(0, 0, W, Hc); ctx.restore(); }
if (flash > 0 && body) {
const sh = this._manSil || (this._manSil = { cv: doc.createElement('canvas'), key: null });
if (sh.key !== body.key) {
if (sh.cv.width !== body.cv.width || sh.cv.height !== body.cv.height) { sh.cv.width = body.cv.width; sh.cv.height = body.cv.height; }
const x = sh.x || (sh.x = sh.cv.getContext('2d'));
x.globalAlpha = 1; x.globalCompositeOperation = 'copy'; x.drawImage(body.cv, 0, 0);
x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(' + MAN_BOUNCE.join(',') + ',' + SIL_K + ')'; x.fillRect(0, 0, sh.cv.width, sh.cv.height);
sh.key = body.key;
}
ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Math.min(1, SIL_A * flash); ctx.drawImage(sh.cv, body.at[0], body.at[1]); ctx.restore();
}
const lightKey = [pose, r4(torch), r4(flash), r4(amb), man.rim.col.map(r4), r4(man.rim.a), r4(man.rim.w), r4(man.rimC.a), r4(man.dark(wx, wy))].join(',');
manDraw('atticMid', [130, 255, 382, man.floor + 2], lightKey, 'round');

/* his hand and the iPhone, at its real size beside his head */
ctx.save();
ctx.translate(X(hx), Y(hy)); ctx.rotate(ang);
const pw = 22 * s, ph = 45 * s;
ctx.shadowColor = 'rgba(0,0,0,0.38)'; ctx.shadowBlur = 9 * d; ctx.shadowOffsetY = 3 * d;
ctx.fillStyle = '#0E0F12'; this._rr(ctx, -pw / 2, -ph / 2, pw, ph, 5.2 * s); ctx.fill();
ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
/* its metal rim catches the flash */
if (flash > 0) { ctx.strokeStyle = 'rgba(255,255,255,' + (0.85 * flash).toFixed(3) + ')'; ctx.lineWidth = 0.9 * s; this._rr(ctx, -pw / 2 + 0.45 * s, -ph / 2 + 0.45 * s, pw - 0.9 * s, ph - 0.9 * s, 4.8 * s); ctx.stroke(); }
ctx.save();
this._rr(ctx, -pw / 2 + 1.5 * s, -ph / 2 + 1.5 * s, pw - 3 * s, ph - 3 * s, 3.9 * s); ctx.clip();
ctx.fillStyle = '#16181C'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
if (raise > 0) {
/* the camera's view (see _camView): dark until the light comes on, then closer in on the stain at 4x; the photo
   as the flash lit it */
ctx.globalAlpha = raise;
this._camView(ctx, pw, ph, 0.11 * (1 + 3 * zin) * s, 0, -ph * 0.07, torch, shutter === 'photo', 0.5 * s);
ctx.globalAlpha = 1;
}
/* Spex listening: its voice, low on the screen (a voice heard: its loudness) */
const vl = this._vLevel('talk');
for (let i = 0; i < 5; i++) {
const hh = (1.6 + 3.2 * voiceA * (vl == null ? Math.abs(Math.sin(t * 6 + i * 0.9)) : vl * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.9 + 0.4))))) * s;
ctx.fillStyle = 'rgba(255,255,255,0.92)'; this._rr(ctx, (-5.6 + i * 2.5) * s, ph / 2 - 7.5 * s - hh / 2, 1.3 * s, hh, 0.65 * s); ctx.fill();
}
/* the shutter: black for the first frame of the flash */
if (shutter === 'black') { ctx.fillStyle = '#000000'; ctx.fillRect(-pw / 2, -ph / 2, pw, ph); }
ctx.restore();
ctx.restore();
/* his finger tips on the far edge, his thumb on the near one */
manDraw('atticFront', [hx - 30, hyM - 32, hx + 30, hyM + 32], [r4(hx), r4(hyM), r4(ang), r4(flash), r4(amb), man.rim.col.map(r4), r4(man.rim.a)].join(','), 'round');
ctx.restore();

ctx.setTransform(d, 0, 0, d, 0, 0);
/* The film's last rows are the attic's floor, away from the light. The page under the film takes their colour on a
   phone, worked out from the same light with the torch simply on or off, the eye open and the flash at its peak or
   not: so the page's ground steps up once and down once for the flash and for the torch, never following them frame
   by frame (that would repaint the page ten times in a quarter of a second). */
const flashG = flash > 0.5 ? 1 : 0, plan = this._lbPlan || (this._lbPlan = new LightBuf(true));
plan.begin(W, Hc, ctx.canvas.width, ctx.canvas.height, NIGHT);
this._atticLight(plan, Object.assign({}, lightAt, { eye: 1, ambT: 0.1, torch: lit ? 1 : 0, over: 1, flash: flashG }));
const gl = plan.at(W - 11, Hc - 20);
this._atticGround = ATTIC_FLOOR.map((v, i) => { const q = v * gl[0][i] + NIGHT[i] * gl[1] + GRAIN_MEAN; return q + (255 - q) * 0.3 * flashG; });
/* For the page's self-checks: they read the light 48 px above this point, which puts their patch on plain boards in
   the pool's hot half, up the slope from the stain. */
this._atticSpot = Z([bx - room.V[0] * 52 * s, by + 8 * s - room.V[1] * 52 * s]); this._atticSpot[1] += 48;
/* what the lid's colour is worked out from (see _top) */
/* the ghost of the flash, laid back with 'screen' */
const ghostTop = ghost > 0 ? this._ghostLay(ctx, W, Hc, ghost) : null;
this._lightNow.laid = !!ghostTop;
/* the night card's top edge catches Spex's lamp, where along it the lamp is, and the flash */
{ const lz = Z(lens); this._cardLight(0.5 * torch * eye + 0.9 * flash + 0.5 * veil, (lz[0] - 22) / Math.max(1, W - 44) * 100); }
this._atticLid = { lb: lb, cols: this._lidUse ? this._roomTop(W, Hc, X, Y, s, zx, zy, zoom, creep) : null, veil: 0.85 * veil, air: air, hard: hard, ghost: ghostTop ? ghost : 0, ghostTop: ghostTop };
/* the flash's flat white veil over the attic */
if (veil > 0 && !veilEarly) { ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * veil).toFixed(3) + ')'; ctx.fillRect(0, 0, W, Hc); }
/* grain, last: where it is dark, it keeps the dark's smooth steps from showing */
this._grain(ctx);
/* the frame at 120 ms into the flash is kept, a quarter of its size, for its ghost */
if (fT >= 0.12 && !this._posed) this._ghostCopy(ctx, this._shots['talk.flash'].t0);

const cf = this._camFrame(room, s, 1, 0), slope = { c: Z(cf.c), a: [cf.a[0] * zoom, cf.a[1] * zoom], b: [cf.b[0] * zoom, cf.b[1] * zoom] };
/* The conversation's cards, laid out in the free part of the screen from the scene's anchors (see _talkCards); none
   while the attic is seen through the vent on the way in (the voice waits for them: _vStart) */
this._talkShown = !way || !!way.out;
if (this._talkShown) this._talkCards(ctx, this._free(3), {
s: s, cs: this._isWide && this._frC ? Math.max(1, Math.min((this._frC[2] - this._frC[0]) / 520, 1.3)) : Math.max(s, 0.9), top: Y(18), t: t,
head: Z([X(272), Y(300 - 49 * f + rise)]), phone: Z([X(hx), Y(hy) - ph / 2]), cap: Z([X(272), Y(300 - 49 * f - 12)]),
/* the camera's hand-held sway alone (not its creep with the scroll, nor its push as the light strikes): the cards
   sway with the room at rest, and hold still through the camera's fast moves */
sway: [-s * kkM * (swx - creep), -s * kkM * swy],
light: { torch: torch, flash: flash, veil: veil, lens: Z(lens) }
}, { M: M, TP: TP, ch: ch, now: now, stl: stl, pho: pho, slope: slope });
}

/* The camera's view of the roof's underside, as the phone shows it and as the photo keeps it: a w by h rectangle
   about the context's origin, u px to a unit of the roof (the stain is 47 units across, a board 62 deep), the stain
   at (cx, cy); dark as the attic before the torch, warm under it, or as the flash lit it (photo); the boards' seams
   never thinner than `hair` px. */
_camView(ctx, w, h, u, cx, cy, torch, photo, hair) {
ctx.fillStyle = '#AD8960'; ctx.fillRect(-w / 2, -h / 2, w, h);
ctx.fillStyle = 'rgba(40,26,14,0.3)';
for (let i = -3; i <= 3; i++) ctx.fillRect(-w / 2, cy + (i * 62 + 31) * u, w, Math.max(hair, 2.4 * u));
ctx.fillStyle = '#C9A678'; ctx.fillRect(cx - 78 * u, -h / 2, 20 * u, h);
this._stain(ctx, cx, cy + 10 * u, u);
ctx.fillStyle = '#C6CACD'; ctx.fillRect(cx - 9 * u, cy, 18 * u, h);
ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(cx - 5.2 * u, cy, 4.4 * u, h);
ctx.fillStyle = 'rgba(30,20,12,0.75)'; ctx.beginPath(); ctx.ellipse(cx, cy, 12.8 * u, 5.6 * u, 0, 0, 6.2832); ctx.fill();
ctx.fillStyle = 'rgba(9,12,24,' + (photo ? 0 : 0.8 * (1 - torch)).toFixed(3) + ')'; ctx.fillRect(-w / 2, -h / 2, w, h);
ctx.fillStyle = photo ? 'rgba(255,255,255,0.22)' : 'rgba(255,244,214,' + (0.12 * torch).toFixed(3) + ')'; ctx.fillRect(-w / 2, -h / 2, w, h);
}

/* Where the camera's frame lies on the roof: a 4 by 3 rectangle in the slope's own plane (the plane the stain is
   drawn in, see _atticRoom: across U, down V, 0.86 s px a unit, about the stain's middle), so it stays on the boards
   as the camera dollies and sways. Wide it shows the stain and the boards beside it; at 4x it closes in to a quarter
   of its size on the stain's middle. `big` is how much larger than locked it is (it comes in large). Returns its
   middle and its half sides as screen vectors, in the places of his plane. */
_camFrame(room, s, zin, big) {
const q = 0.86 * s * (1 + big), U = room.U, V = room.V, o = [room.bx, room.by + 8 * s];
const cu = 16 * (1 - zin), cv = -4 * (1 - zin), hu = (68 - 51 * zin) * q, hv = (51 - 38.25 * zin) * q;
return { c: [o[0] + (U[0] * cu + V[0] * cv) * 0.86 * s, o[1] + (U[1] * cu + V[1] * cv) * 0.86 * s], a: [U[0] * hu, U[1] * hu], b: [V[0] * hv, V[1] * hv] };
}

/* The camera's four corner marks and its bolt, on the roof (see _camFrame), white with a dark hairline under them so
   they read on the lit boards and in the dark alike: they come in 40% large and lock with the camera (lock), close in
   with the zoom (zin); the bolt, amber, sits outside the frame's upper left corner once the flash is armed (bolt).
   `al` fades the lot. */
_camMarks(ctx, room, s, lock, zin, bolt, al) {
const a0 = Math.min(1, 1.6 * lock) * al;
const F = this._camFrame(room, s, zin, 0.4 * (1 - lock)), A = F.a, B = F.b, c = F.c;
const la = Math.hypot(A[0], A[1]), lb = Math.hypot(B[0], B[1]);
/* (for the page's self-checks: how strongly the marks and the bolt are drawn, and the frame's half width in px) */
this._marksNow = { lock: lock, zin: zin, marks: a0 > 0.01 ? a0 : 0, bolt: a0 > 0.01 && bolt * a0 > 0.01 ? bolt * a0 : 0, half: la };
if (!(a0 > 0.01)) return;
const arm = Math.max(5 * s, 0.3 * Math.min(la, lb));
const ua = [A[0] / la * arm, A[1] / la * arm], ub = [B[0] / lb * arm, B[1] / lb * arm];
ctx.beginPath();
for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
const x = c[0] + i * A[0] + j * B[0], y = c[1] + i * A[1] + j * B[1];
ctx.moveTo(x - i * ua[0], y - i * ua[1]); ctx.lineTo(x, y); ctx.lineTo(x - j * ub[0], y - j * ub[1]);
}
ctx.lineCap = 'round'; ctx.lineJoin = 'round';
ctx.strokeStyle = 'rgba(10,12,18,' + (0.35 * a0).toFixed(3) + ')'; ctx.lineWidth = 3.2 * s; ctx.stroke();
ctx.strokeStyle = 'rgba(255,255,255,' + (0.92 * a0).toFixed(3) + ')'; ctx.lineWidth = 1.5 * s; ctx.stroke();
const b0 = bolt * a0;
if (!(b0 > 0.01)) return;
/* the bolt: 9 units tall, just outside the upper left corner, upright on the screen */
const k = 0.95 * s, bx = c[0] - A[0] - B[0] - 9 * s, by = c[1] - A[1] - B[1] - 7 * s;
ctx.beginPath();
const P = [[1.5, -5], [-3, 1], [0, 1], [-1.5, 5], [3, -1], [0, -1]];
for (let i = 0; i < P.length; i++) (i ? ctx.lineTo : ctx.moveTo).call(ctx, bx + P[i][0] * k, by + P[i][1] * k);
ctx.closePath();
ctx.strokeStyle = 'rgba(10,12,18,' + (0.45 * b0).toFixed(3) + ')'; ctx.lineWidth = 1.8 * s; ctx.stroke();
ctx.fillStyle = 'rgba(255,194,52,' + b0.toFixed(3) + ')'; ctx.fill();
}

/* The wide layout's two free rectangles, [left, top, right, bottom] in px of the window, which is the film's: the part
   of the window beside the first screen's words (_frH) and beside a scene's card (_frC), from the words' right edge
   plus the page's gap (--g) to 24 px from the window's right edge, and from 88 px (under the header) to 24 px from
   its bottom. Read from the page's own boxes as they stand in the layout (their offsets, so the words' entrance and
   a card's own way in, which move them for a moment, are not read), when the layout changes, never in a frame. */
_frees(wide, cards) {
this._frH = this._frC = this._heroBox = this._hintWL = this._sndL = null;
if (!wide) return;
const left = (el) => { let x = 0; for (let e = el; e; e = e.offsetParent) x += e.offsetLeft; return x; };
/* (the scroll pill's left edge, in the words' bottom left corner: the mailbox stands left of it, see _nearPlace) */
const hn = doc.querySelector('.hero .hint');
this._hintWL = hn && hn.offsetWidth ? left(hn) : null;
/* (the sound button's left edge: it stands fixed in the free part's top right corner, and no card of the film comes
   within 8 px of it, see _free) */
const sb = doc.querySelector('[data-snd]'), sr = sb && sb.offsetWidth ? sb.getBoundingClientRect() : null;
this._sndL = sr ? sr.left : null;
const hi = doc.querySelector('.hero-in'), story = doc.querySelector('[data-story]'), cd = cards && cards.length ? cards[0] : null;
/* (--g, resolved: the story carries it as its column gap, which a block box does not use otherwise) */
const g = story ? parseFloat(window.getComputedStyle(story).columnGap) || 24 : 24;
const Wv = this._cv.clientWidth || doc.documentElement.clientWidth, Hv = this._cv.clientHeight || window.innerHeight;
const F = (r) => [Math.min(Wv - 24 - 200, r + g), 88, Wv - 24, Math.max(88 + 200, Hv - 24)];
this._frH = F(hi ? left(hi) + hi.offsetWidth : Wv * 0.42);
/* (the first screen's words' box in px of the page: where the mist they stand in lies, see _wordsMist) */
let ht = 0; for (let e = hi; e; e = e.offsetParent) ht += e.offsetTop;
this._heroBox = hi ? [left(hi), ht, left(hi) + hi.offsetWidth, ht + hi.offsetHeight] : null;
/* (and each line of its words and each of its buttons, as [top, bottom, right, a button?] in px of the page, measured from the
   words' own box so that their entrance, which moves them for a moment, is not read: the mist hugs them, see
   _wordsMist) */
const ln = this._heroLines = [];
if (hi) {
const hb = hi.getBoundingClientRect(), dx = left(hi) - hb.left, dy = ht - hb.top, put = (q, btn) => { if (q.width > 0 && q.height > 0) ln.push([q.top + dy, q.bottom + dy, q.right + dx, btn ? 1 : 0]); };
const tw = doc.createTreeWalker(hi, NodeFilter.SHOW_TEXT);
for (let n = tw.nextNode(); n; n = tw.nextNode()) { if (!n.textContent.trim() || (n.parentElement && n.parentElement.closest('.sr, a, button'))) continue; const rg = doc.createRange(); rg.selectNodeContents(n); for (const q of rg.getClientRects()) put(q); }
for (const b of hi.querySelectorAll('a, button')) put(b.getBoundingClientRect(), true);
}
/* (the headline's own right edge, its longest line's: the first screen's house starts a gap to the right of it) */
const h1 = hi && hi.querySelector('h1');
let hr = 0;
if (h1) { const rg = doc.createRange(); rg.selectNodeContents(h1); for (const q of rg.getClientRects()) hr = Math.max(hr, q.right + window.scrollX); }
this._heroR = (hr || (hi ? left(hi) + hi.offsetWidth : Wv * 0.42)) + g;
this._frC = F(cd ? left(cd) + cd.offsetWidth : Wv * 0.4);
}

/* The part of the screen a scene's cards may use: on a phone, the film under the page's card; in the wide layout,
   the part of the window beside the scene's card (see _frees). The cards ask for this rectangle and never for the
   canvas's size, so a wider layout changes this rectangle and not the scenes. */
_free(n) {
/* (wide: the part the cards may use ends 4 px left of the sound button, so the cards, which stand 12 px inside it at
   rest and 4 px inside it on their way, keep 8 px clear of the button at every height: the requests' way in from the
   right is cut short to match, see _office) */
if (this._isWide && this._frC) { const F = this._frC, r = this._sndL != null ? Math.min(F[2], this._sndL - 4) : F[2]; return { x: F[0], y: F[1], w: r - F[0], h: F[3] - F[1] }; }
const y = this._tops[n] || 0;
return { x: 0, y: y, w: this._W, h: Math.max(0, this._Hh - y) };
}

/* The conversation: his words on paper on a string from his cap, Spex's on glass on a string from the phone, and the
   "filed" result. As the next moment starts, the pair before is pushed back and up under the page's card; scrolled
   back above a moment, its cards go back where they came from; as the scene ends they are put away (the "filed"
   card into the phone). Words appear one by one inside their card, as they are said.
   `fr` is the free rectangle (see _free); `an` the scene's anchors: his head, the phone, the top of the scene's
   picture, its scale (s, and cs for the cards), its sway and its light; `cue` the moments' chain. Each card's state
   goes to the cards' renderer (this._cards, see CanvasCards and PageCards); the strings are drawn here, into the
   canvas, before any card, each running 6 px in under its card. */
_talkCards(ctx, fr, an, cue) {
const M = cue.M, TP = cue.TP, ch = cue.ch, now = cue.now, stl = cue.stl, s = an.s;
const say = this._say || [], WT = this._talkWords || [];
const cs = an.cs, gap = 8 * cs;
/* (on a wide screen a caption is never wider than the room right of the print, so the two never cover each other) */
const maxW = Math.max(200 * cs, Math.min(fr.w - 24, 372 * cs, this._isWide && this._frC ? fr.x + fr.w - 12 - (this._photoRight(cs) + 12) : Infinity));
const head = an.head, phone = an.phone;
/* the captions' right edge, and their top: on a phone the free part's right edge and the scene's top; on a wide
   screen over his head (ATTIC_CAP_OVER of the widest caption right of it, never into the words' column) with the
   whole stack's foot ATTIC_CAP_GAP px over his cap. The stack's height is the tallest of the moments' (its cards and
   their gaps, the "filed" card's with its moment), kept for the whole scene, so nothing shifts as Spex answers. */
let cr = fr.x + fr.w - 12, top0 = an.top;
const filedW = () => { if (!this._filed) return 0; ctx.font = '500 ' + (13.5 * cs) + 'px ' + this._FONT; const nw = ctx.measureText(this._filed[1]).width; ctx.font = '700 ' + (15.5 * cs) + 'px ' + this._FONT; return 69 * cs + Math.max(nw, ctx.measureText(this._filed[0]).width) + 22 * cs; };
if (this._isWide && this._frC && an.cap) {
const key = fr.w + ':' + cs, R = this._capRes && this._capRes.key === key ? this._capRes : (this._capRes = { key: key, h: 0, w: filedW() });
if (!R.h) for (let k = 0; k < TALK_MOMENTS.length; k++) {
let hk = 0;
for (const cd of TP[k].cards) {
if (cd.i === 'filed') { hk += 60 * cs + gap; continue; }
if (!say[cd.i]) continue;
const b = this._sayBox(ctx, say[cd.i], cs, maxW);
R.w = Math.max(R.w, b.w); hk += Math.max(b.h, say[cd.i].who === 'spex' ? 0 : 56 * cs) + gap;
}
R.h = Math.max(R.h, hk);
}
cr = Math.round(Math.min(cr, Math.max(this._photoRight(cs) + 12 + R.w, an.cap[0] + ATTIC_CAP_OVER * R.w)));
top0 = Math.round(Math.max(CARD_TOP_WIDE, an.cap[1] - ATTIC_CAP_GAP - R.h));
}
const fromHead = { x: head[0], y: head[1] - 4 * s }, fromPhone = { x: phone[0], y: phone[1] };
const AWAY = TALK_MOMENTS.length, away = M[AWAY].s != null && now >= M[AWAY].s, ms = (v) => (isFinite(v) ? v * 1000 : null);
/* The cards, in the order of the story. Each is wanted once its cue is due, until a later moment starts (or this one
   was skipped); they are laid out from what is wanted (see _come). */
const cards = [], asks = [];
let filedCue = null;
/* when a later moment than k replaced its cards (or k was skipped), on the clock; null while they stand */
const repOf = (k) => {
let rep = M[k].skip ? now : null;
for (let j = k + 1; j < M.length; j++) if (M[j].s != null && !M[j].skip && M[j].s <= now) rep = rep == null ? M[j].s : Math.min(rep, M[j].s);
return rep;
};
for (let k = 0; k < AWAY; k++) {
const rep = repOf(k);
for (const cd of TP[k].cards) {
if (cd.i === 'filed') { filedCue = { k: k, cd: cd }; continue; }
const line = say[cd.i];
if (!line) continue;
if (TALK_ASK.indexOf(cd.i) >= 0) { asks.push({ k: k, cd: cd }); continue; }
const dIn = ch.due(k, cd.in), reachedC = now >= dIn;
cards.push({ key: 'talk.pop' + cd.i, k: k, cd: cd, box: this._sayBox(ctx, line, cs, maxW), reached: reachedC, replaced: rep != null, at: rep != null ? ms(rep) : reachedC ? ms(dIn) : null, spex: line.who === 'spex' });
}
}
/* His lines while the photo is marked share one card: it comes with the first of them and stays, through both of
   their moments, until a moment after them; it shows the latest line that is due (`line`): the one before goes
   first (`prev`, `fade`, in ASK_OUT s) and only then the new one comes in (`inA`, in ASK_IN s), so two lines are
   never drawn over each other. It is as large as its longest line, so it never changes its size or place. */
if (asks.length) {
let cur = -1;
for (let j = 0; j < asks.length; j++) if (now >= ch.due(asks[j].k, asks[j].cd.in)) cur = j;
const a0 = asks[0], aq = asks[Math.max(0, cur)], rep = repOf(asks[asks.length - 1].k), dIn = ch.due(a0.k, a0.cd.in), reachedC = cur >= 0;
const boxes = asks.map((q) => this._sayBox(ctx, say[q.cd.i], cs, maxW)), bw = Math.max(...boxes.map((b) => b.w)), bh = Math.max(...boxes.map((b) => b.h));
const tA = cur > 0 ? now - ch.due(aq.k, aq.cd.in) : Infinity, cl = (v) => Math.max(0, Math.min(1, v));
const fade = cur > 0 ? 1 - cl(tA / ASK_OUT) : 0, inA = cl((tA - ASK_OUT) / ASK_IN);
if (fade > 0 || inA < 1) this._moving = true;
cards.push({ key: 'talk.ask', k: aq.k, cd: aq.cd, ask: true, box: Object.assign({}, boxes[Math.max(0, cur)], { w: bw, h: bh }), boxes: boxes.map((b) => Object.assign({}, b, { w: bw, h: bh })), line: Math.max(0, cur), prev: fade > 0 ? cur - 1 : -1, fade: fade, inA: inA, reached: reachedC, replaced: rep != null, at: rep != null ? ms(rep) : reachedC ? ms(dIn) : null, spex: false });
}
const filed = this._filed, fDue = filed && filedCue ? ch.due(filedCue.k, filedCue.cd.in) : Infinity, fReached = now >= fDue;
let wanted = cards.filter((c) => c.reached && !c.replaced);
/* three captions fit over his head on most screens; where they don't, his last words make way for the card */
const tooTall = (list) => { let all = 60 * cs; for (let i = 0; i < list.length; i++) all += list[i].box.h + gap; return list.length > 1 && top0 + all > head[1] - 10 * s; };
const tight = fReached && !away && tooTall(wanted);
if (tight) { wanted[0].replaced = true; wanted[0].at = ms(fDue); wanted = wanted.slice(1); }
let y = top0;
for (let i = 0; i < wanted.length; i++) {
const it = wanted[i];
/* Spex's answer always sits under his words, also while his are still alone on screen */
if (it.spex && i === 0 && !tight) y += 56 * cs + gap;
it.yW = y; y += it.box.h + gap;
}
/* where a card pushed out goes: up, under the page's card (on a wide screen up to the header's edge, fading) */
const yUp = (it) => (this._isWide ? CARD_TOP_WIDE : fr.y - it.box.h - 10 * cs);
/* who is speaking: a card's words are said from its cue on; its sign speaks while they come, and his listens while
   Spex answers him */
const voice = (it) => {
const vv = this._vSaid('talk', it.cd.i, now);
if (vv) return vv;
const wt = WT[it.cd.i], t0 = ch.due(it.k, it.cd.say), hu = M[it.k].h;
/* a hurried moment says what it has left at once */
if (!wt || !(now - t0 < wt.last + 0.3) || (hu != null && now >= hu)) return { said: null, n: -1 };
if (now < t0) return { said: 0, n: -1 };
let n = 0;
while (n < wt.at.length && wt.at[n] <= now - t0) n++;
return { said: n, n: n, kick: n ? Math.exp(-(now - t0 - wt.at[n - 1]) / 0.12) : 0 };
};
/* One flight at a time: the cards that go are taken up first, so a card that comes (or comes back) waits its turn
   after them, also when the scroll goes back up or hurries; the "filed" card goes with its moment. */
const fGo = () => (filed ? this._come('talk.pop6', fReached, away, 'talk', away ? ms(M[AWAY].s) : fReached ? ms(fDue) : null) : [0, 0]);
let fp = null;
for (const pass of [0, 1]) {
if (pass === 1 && !fp) fp = fGo();
for (let i = 0; i < cards.length; i++) {
const it = cards[i];
it.want = it.reached && !it.replaced;
if (it.want !== (pass === 1)) continue;
const pa = this._come(it.key, it.reached, it.replaced, 'talk', it.at);
it.p = pa[0]; it.a = pa[1];
it.x = cr - it.box.w; it.y = this._place(it.key + '.y', it.want ? it.yW : it.replaced && it.p > 0 ? yUp(it) : null, it.p * it.a > 0);
it.v = voice(it);
/* a card on its way out takes its words with it: what it showed as it was last wanted, or all of them, never none */
const kept = this._saidKept || (this._saidKept = {});
if (it.want) kept[it.key] = it.v.said;
else { const w = kept[it.key]; it.v = { said: w ? w : null, n: -1 }; }
}
if (pass === 0 && (!fReached || away)) fp = fGo();
}
const sts = [];
for (let i = 0; i < cards.length; i++) {
const it = cards[i];
if (it.a * it.p <= 0.004) continue;
/* a card scrolled back goes into where it came from; one pushed out keeps its size and fades as it goes up */
const back = !it.want && !it.replaced;
it.pop = back ? it.p * it.a : it.p; it.al = back ? 1 : it.a;
let sign = 'rest', kick = 0, beat = 0;
if (it.v.n >= 0) { sign = 'speak'; kick = it.v.kick; beat = it.v.n; }
else if (!it.spex) {
const ans = cards.find((c) => c.spex && c.k === it.k && c.v.n >= 0);
if (ans) { sign = 'listen'; kick = ans.v.kick; beat = ans.v.n; }
}
const st = this._cardSt(it.key, it.spex ? 'spex' : 'you', it.x, it.y, it.box.w, it.box.h, it.pop, it.al, it.replaced && !it.want, !it.want, it.spex ? fromPhone : fromHead, fr, an, fromPhone);
st.kind = 'say'; st.box = it.box; st.said = it.v.said; st.sign = sign; st.kick = kick; st.beat = beat;
if (it.ask) { st.boxes = it.boxes; st.line = it.line; st.prev = it.prev; st.fade = it.fade; st.inA = it.inA; }
/* its string, from the phone or his cap to a point 6 px in under the card's lower edge (above his head, or near
   the card's left end for Spex) */
const to = it.spex ? phone : head;
const fx0 = it.spex ? it.x + Math.min(34 * cs, it.box.w * 0.3) : Math.max(it.x + 26 * cs, Math.min(it.x + it.box.w - 26 * cs, to[0]));
const end = this._cards.pt(st, fx0 - it.x - it.box.w / 2, it.box.h / 2 - 6);
this._string(ctx, to[0], to[1] - 3 * s, end[0], end[1], 0.85 * it.a * Math.min(1, it.p));
this._talkStrings.push([it.key, end[0], end[1]]);
sts.push(st);
}
/* the "filed" card drops from under his card that asked for the last mark; as the scene ends it goes into the phone */
const ans = cards.find((c) => c.ask);
const pf = fp[0], af = fp[1];
if (filed) y = this._place('talk.filed.y', fReached && !away ? y : null, pf * af > 0);
/* its size: 12 px wider than its words need, for the photo's place at its left (see _photoSt) */
const fw = filed ? filedW() : 0;
let fst = null;
if (pf * af > 0.004) {
const h = 60 * cs, w = fw;
const leaving = !fReached || away, from = away ? fromPhone : { x: ans ? ans.x + Math.min(34 * cs, ans.box.w * 0.3) : cr - w / 2, y: ans ? ans.y + ans.box.h : y };
const st = this._cardSt('talk.pop6', 'filed', cr - w, y, w, h, leaving ? pf * af : pf, leaving ? 1 : af, false, leaving, from, fr, an, fromPhone);
st.kind = 'filed'; st.title = filed[0]; st.note = filed[1];
sts.push(st); fst = st;
}
/* the photo, and whether it is in the "filed" card yet (its picture there, the card's check landed); it rests under
   his card */
const askC = cards.find((c) => c.ask);
const ph = this._photoSt(cue.pho, TP, cue.slope, fst, fr, an, askC ? askC.box.h : 75 * cs);
if (fst) { fst.thumb = ph.inCard; fst.badge = ph.badge; }
/* (behind the cards, but in front while it flies into the "filed" card) */
if (ph.st) { if (ph.st.over) sts.push(ph.st); else sts.unshift(ph.st); }
for (let i = 0; i < sts.length; i++) this._cards.put(sts[i]);
/* What shows, for the page's self-checks: what the latest moment reached rests on (with motion off, what its still
   shows), named from the moment it is reached. */
let kTop = -1;
for (let k = 0; k < AWAY; k++) if (M[k].s != null) kTop = k;
const live = [];
if (kTop >= 0 && !away) {
const lim = stl && stl[0] === kTop ? stl[1] : Infinity, rest = cards.filter((c) => !c.ask && c.k === kTop && c.cd.in <= lim);
/* his card of several lines rests on the last of them this moment brings */
let aj = -1;
for (let j = 0; j < asks.length; j++) if (asks[j].k === kTop && asks[j].cd.in <= lim) aj = j;
if (askC && aj >= 0) rest.push({ box: askC.boxes[aj] });
const restFiled = filedCue && filedCue.k === kTop && filedCue.cd.in <= lim;
const shown = restFiled && tooTall(rest) ? rest.slice(1) : rest;
for (let i = 0; i < shown.length; i++) live.push(shown[i].box.rows.join(' '));
if (restFiled) live.push(filed[0]);
}
this._talkLive = live;
this._talkNow = { top: kTop, away: away, said: cards.map((c) => (c.v.said == null ? (c.a * c.p > 0.004 ? 'all' : 0) : c.v.said)), partial: cards.some((c) => c.a * c.p > 0.004 && c.v.said != null && c.v.said < (WT[c.cd.i] ? WT[c.cd.i].at.length : 0)), playing: M.some((m, k) => !this._snap && m.s != null && !m.skip && now < ch.due(k, TP[k].end)) };
}

/* The photo, as a card's state (kind 'photo'), from how far into each of its three moments it is (x: seconds,
   Infinity once finished, null when not reached; see _shotD) and their cues (TP):
   - taken (third moment): from `lift` it is the camera's tight frame on the roof (slope: its middle and half sides on
     the screen), a paper print that lifts off the boards, grows and turns upright in PHOTO_LIFT s to its place (see
     below), and rests there plain;
   - circled and made white (fourth): from `circle` a red ellipse runs round the pipe in PHOTO_CIRCLE s, and from
     `white` it turns white along its stroke in PHOTO_WHITE s;
   - captioned and filed (fifth): from `caption` the caption writes itself along its lower edge in PHOTO_CAPTION s;
     from `fly` it flies in PHOTO_FLY s, on a low arc, into the place at the left of the "filed" card (fst) and is
     that card's picture from `land` on; the card's check lands with it (badge, 0 to 1 over 0.3 s).
   While the "filed" card still shows its picture (scrolled back above the last moment, the card going) the print
   does not show: the photo is in one place at a time. A print that shows without its lift (back from the card, or
   passed in a flick) comes in over 0.3 s instead of popping. It lies behind the cards, so a card that comes in over it
   is never hidden, and in front of them only while it flies into the "filed" card (`over`). Its place, size and turn
   are one 2D matrix (m, for a print of w by h), so the page writes a single transform. `askH` is how tall his card
   above it is.
   Returns { st, inCard, badge }. For the page's self-checks, this._photoNow names its phase and its marks. */
_photoSt(x, TP, slope, fst, fr, an, askH) {
const cl = (v) => Math.max(0, Math.min(1, v)), io = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);
const out = { st: null, inCard: 1, badge: 1 }, f2 = TP[2].fx, f3 = TP[3].fx, f4 = TP[4].fx;
if (x == null || !(x[0] >= f2.lift)) { this._photoNow = { phase: 'none', mark: 'none', caption: false }; return out; }
const at = (v, c, d) => (v == null ? 0 : cl((v - c) / d));
const l = at(x[0], f2.lift, PHOTO_LIFT), c = at(x[1], f3.circle, PHOTO_CIRCLE), wh = at(x[1], f3.white, PHOTO_WHITE);
const cap = at(x[2], f4.caption, PHOTO_CAPTION), f = at(x[2], f4.fly, PHOTO_FLY), land = x[2] != null && x[2] >= f4.land;
if (x[2] != null) { out.inCard = land ? 1 : 0; out.badge = at(x[2], f4.land, 0.3); }
const phase = land ? 'in' : f > 0 ? 'fly' : l < 1 ? 'lift' : cap > 0 && cap < 1 ? 'caption' : wh > 0 && wh < 1 ? 'white' : c > 0 && c < 1 ? 'circle' : 'rest';
this._photoNow = { phase: phase, l: l, c: c, wh: wh, cap: cap, f: f, mark: wh >= 1 ? 'white' : c > 0 ? 'red' : 'none', caption: cap > 0 };
/* Its size and place at rest: big enough to read what is drawn on it, 46% of the film's width (and never too
   narrow for its caption at 11 px), 4 by 3 with a white border of 3.5% of it; at the left, under his card so his
   words never lie on it, and above the phone; turned 2.5 degrees clockwise, so that its right end, under his card
   and over the phone, keeps clear of both on the smallest phone. */
/* (its width a share of the free part's; on a wide screen of no more of it than the captions' scale gives 520 px, so
   the photo keeps the captions' size beside them and leaves the room's open middle to the light) */
const cs = an.cs, pw = this._photoW(fr, cs), ph = Math.round(pw * 0.75), pb = Math.round(pw * 0.035);
/* the picture (with its marks as far as they have run) is ready whenever the photo or the card's picture shows */
this._photoPic(pw, ph, pb, land ? { c: 1, wh: 1, cap: 1 } : { c: c, wh: wh, cap: cap }, fst ? fst.cs : cs);
if (land || (fst && x[2] == null)) return out;
const y0 = Math.min(Math.max(this._isWide ? CARD_TOP_WIDE : -Infinity, an.top + askH + 8 * cs), an.phone[1] - 8 - ph);
const rz = 2.5 * Math.PI / 180, co = Math.cos(rz), si = Math.sin(rz), ry = y0 + ph / 2;
/* (on a wide screen its turned corners keep CARD_LEFT_WIDE px and one more inside the free part) */
const rx = this._isWide && this._frC ? this._frC[0] + CARD_LEFT_WIDE + 1 + (pw * co + ph * si) / 2 : fr.x + 14 + pw / 2;
let C = [rx, ry], A = [co * pw / 2, si * pw / 2], B = [-si * ph / 2, co * ph / 2];
const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
if (l < 1) {
/* taken: from the frame on the roof, up and toward us (a little larger half way), upright */
const e = io(l), pop = 1 + 0.12 * Math.sin(Math.PI * e);
C = lerp(slope.c, C, e); A = lerp(slope.a, A, e).map((v) => v * pop); B = lerp(slope.b, B, e).map((v) => v * pop);
} else if (f > 0 && fst) {
/* filed: to the picture's place in the card (48 by 36 at the card's scale, 35 from its left edge), on a low arc */
const e = io(f), T = this._cards.pt(fst, 35 * fst.cs - fst.w / 2, 0), hw = 24 * fst.cs * fst.k, hh = 18 * fst.cs * fst.k;
C = lerp(C, T, e); C[1] -= 28 * cs * Math.sin(Math.PI * e);
A = lerp(A, [hw, 0], e); B = lerp(B, [0, hh], e);
}
/* (on a wide screen, at rest, its corner, where the turn starts from, on a whole pixel, as every other card stands at
   rest there: a turned picture's edges never lie on whole pixels, but its place can, so it is drawn the same at every
   rest and not now half a pixel this side, now that) */
else if (this._isWide) C = [Math.round(C[0] - A[0] - B[0]) + A[0] + B[0], Math.round(C[1] - A[1] - B[1]) + A[1] + B[1]];
const P = this._photo, fresh = P.fc !== this._fc - 1;
P.op = this._snap || this._still() || l < 1 ? 1 : fresh ? 0 : Math.min(1, P.op + (this._dt || 0) / 0.3);
P.fc = this._fc;
if (P.op < 1) this._moving = true;
const L = an.light, wash = Math.max(L.flash, L.veil), lvl = 0.84 + 0.08 * L.torch, up = l < 1 ? io(l) : 1;
const st = {
key: 'talk.photo', kind: 'photo', w: pw, h: ph, pb: pb, cs: cs, x: C[0] - pw / 2, y: C[1] - ph / 2, al: 1, pop: 1, out: false, over: f > 0,
m: [2 * A[0] / pw, 2 * A[1] / pw, 2 * B[0] / ph, 2 * B[1] / ph, C[0] - A[0] - B[0], C[1] - A[1] - B[1]],
cx: C[0], cy: C[1], k: Math.hypot(A[0], A[1]) * 2 / pw, op: P.op,
level: lvl + (1 - lvl) * wash, lit: 0, sheen: -1,
/* its shadow plate falls further from it as it lifts off the boards */
shx: 3 * up, shy: 2 + 10 * up, shk: 1, sho: 0.25 + 0.45 * up
};
out.st = st;
return out;
}

/* The print's width: a share of the free part's; on a wide screen of no more of it than the captions' scale gives
   520 px, so the photo keeps the captions' size beside them and leaves the room's open middle to the light. Never
   narrower than its caption needs (_captionFit). */
_photoW(fr, cs) { return Math.max(Math.ceil(0.46 * (this._isWide ? Math.min(fr.w, 520 * cs) : fr.w)), this._captionFit()); }

/* The right edge of the print on a wide screen, turned as it hangs (see _photoSt): the captions keep clear of it. */
_photoRight(cs) { const pw = this._photoW(this._free(3), cs), ph = Math.round(pw * 0.75), a = 2.5 * Math.PI / 180; return this._frC[0] + CARD_LEFT_WIDE + 1 + pw * Math.cos(a) + ph * Math.sin(a); }

/* How wide the print must be at least for its caption to fit at 11 px (its words measured once a font). */
_captionFit() {
const P = this._photo, fk = (doc.fonts ? doc.fonts.status : '') + '|' + this._caption;
if (P.fitKey !== fk) {
P.fitKey = fk;
const x = P.base.getContext('2d');
x.font = '500 11px ' + this._FONT;
P.w11 = this._caption ? x.measureText(this._caption).width : 0;
}
return P.w11 ? Math.ceil((P.w11 + 14) / 0.93) : 0;
}

/* The photo's picture (the camera's view of the stain in the flash's light, see _camView) with its marks as far as
   they have run (m: c, the red circle; wh, white along it; cap, the caption; each 0 to 1), into this._photo.cv (w by h
   less its border pb all round), and once every mark is whole, the same picture at 48 by 36 times `cs` into
   this._photo.th (the "filed" card's picture). The plain picture is drawn once for its size (this._photo.base) and
   the marks, in steps of 60ths, are laid over a copy of it: a mark that runs costs a copy and a stroke a frame, and
   nothing is drawn while none moves. The stain sits a little above the middle, so the caption along the lower edge
   leaves the circle whole. The marks copy the app's own: red (#E5262B) by default, an ellipse a fifth larger than
   what it rings, the stain left of the middle; made white, a thin dark stroke under it keeps it readable on the
   light wood; the caption in white on a dark label. */
_photoPic(w, h, pb, m, cs) {
const P = this._photo, d = Math.min(2, this._dpr || 1), pw = w - 2 * pb, ph = h - 2 * pb;
const qc = Math.round(m.c * 60), qw = Math.round(m.wh * 60), qt = Math.round(m.cap * 60), key = [pw, ph, d, qc, qw, qt, this._caption].join(',');
const u = pw / 165, sx = -pw * 0.08, sy = -ph * 0.11;
const fit = (cv, W, H) => { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return cv.getContext('2d'); };
if (P.key !== key) {
P.key = key;
const W = Math.round(pw * d), H = Math.round(ph * d), bk = W + ',' + H;
if (P.bkey !== bk) {
P.bkey = bk;
const b = fit(P.base, W, H);
b.setTransform(d, 0, 0, d, d * pw / 2, d * ph / 2);
this._camView(b, pw, ph, u, sx, sy - 10 * u, 1, true, 0.5);
}
const x = fit(P.cv, W, H);
x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(P.base, 0, 0);
x.setTransform(d, 0, 0, d, d * pw / 2, d * ph / 2);
const lw = Math.max(1.8, 0.035 * ph), a0 = -2.5, span = 6.2832 * 1.06;
const ring = (to) => { x.beginPath(); x.ellipse(sx + u, sy + u, 47 * 1.2 * u + 1.5, 36 * 1.2 * u + 1.5, -0.2, a0, a0 + span * to); x.stroke(); };
x.lineCap = 'round';
if (qc > 0) { x.strokeStyle = '#E5262B'; x.lineWidth = lw; ring(qc / 60); }
if (qw > 0) {
x.strokeStyle = 'rgba(28,18,10,0.6)'; x.lineWidth = lw + 2; ring(qw / 60);
x.strokeStyle = '#FFFFFF'; x.lineWidth = lw; ring(qw / 60);
}
if (qt > 0 && this._caption) {
/* the caption: its dark label opens along the lower edge in the first fifth, then the words write themselves */
const k = qt / 60, text = this._caption, fs = Math.max(11, Math.min(13 * cs, 11 * (pw - 14) / (P.w11 || 1)));
P.fs = fs; x.font = '500 ' + fs.toFixed(2) + 'px ' + this._FONT;
const tw = x.measureText(text).width, pad = 4, lh = Math.round(fs * 1.6), lx = -pw / 2 + 3, ly = ph / 2 - 3 - lh;
const open = Math.min(1, k / 0.2), n = Math.round(text.length * Math.max(0, Math.min(1, (k - 0.2) / 0.8)));
x.globalAlpha = Math.min(1, open * 1.5);
x.fillStyle = 'rgba(14,16,20,0.78)'; this._rr(x, lx, ly, (tw + 2 * pad) * (0.25 + 0.75 * (1 - Math.pow(1 - open, 3))), lh, 3); x.fill();
x.globalAlpha = 1;
if (n > 0) { x.fillStyle = '#FFFFFF'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(text.slice(0, n), lx + pad, ly + lh / 2 + 0.5); }
}
}
const tk = key + '|' + cs;
if (qc === 60 && qw === 60 && qt === 60 && P.tkey !== tk) {
P.tkey = tk;
const W = Math.round(48 * cs * d), H = Math.round(36 * cs * d), x = fit(P.th, W, H);
x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(P.cv, 0, 0, W, H);
}
}

/* A card's state for the frame, what either renderer draws: laid out at x, y (w by h); `pop` how far it has come (a
   little over 1 as it lands: its only bounce), `al` how much of it is left as it goes, `push` whether a later moment
   pushes it out, `out` whether it is on its way out at all, `from` the point it comes from. By role (CARD_POSE):
   - his words come from his side and from in front of the picture (21% larger, 200 px nearer, a third of the way
     toward his cap) and settle back into their place;
   - Spex's answer opens out of the phone along its string, from 35% of its size, turning in from 28 degrees;
   - the result comes out of the foot of the answer and drops to the front (depth 100 to 140); the call's result
     (role 'booked') on a heavier spring, and the call's pill (role 'pill') comes out of the phone (depth 40 to 80);
   - pushed out, a card recedes 80 px and dims by 12% as it fades; scrolled back, it goes back the way it came.
   Its middle is (cx, cy) and k its size on the screen, whatever its depth (the layout is the scene's); its depth
   (z) sets its shadow and its sway, and its turn (ry, rx, rz, degrees) is drawn by the page renderer about the
   vanishing point (ox, oy) in the perspective P. It leans back up to 3 degrees with the scroll's speed and sways with the room at rest, a little
   more the nearer it is. The light (in daylight, `light.day`, paper is its own white): paper at 84% in the dark, 92% under the torch, 100% in the flash (`level`); a
   tint of at most 6% toward the torch, and the flash's white frame as its own brightening (`lit`); its shadow plate
   lies away from the lens when the light is on and under it in the dark, at 40% there (shx, shy, sho, shk); a band
   of sheen crosses it once as it lands (`sheen`, 0 to 1 while it crosses). On a wide screen, in daylight, its shadow
   falls to the side the hour's sun casts the house's (see _sun), and it is an object as well (see _cardObj). */
_cardSt(key, role, x, y, w, h, pop, al, push, out, from, fr, an, dev) {
/* Its way in is drawn on a slower spring that follows `pop` (about 2.7 a second, a little bounce), so a card is seen
   to travel and settle with some weight; its way out follows `pop` itself, so it is gone when the card is. */
/* (a result drops on a heavier spring: slower, with more of a bounce) */
const heavy = role === 'booked', qv = this._to(key + '.fly', pop, heavy ? 12 : 17, heavy ? 0.6 : 0.72), q = Math.max(0, out ? Math.min(pop, qv) : qv);
if (Math.abs(qv - pop) > 0.005) this._moving = true;
const R = CARD_POSE[role], r = push ? 1 - Math.max(0, Math.min(1, al)) : 0, L = an.light;
let cx = x + w / 2, cy = y + h / 2, k = 1, z = R[3], ry = R[0], op = al, rxP = 0;
if (role === 'req') {
/* (the office's requests come in from the screen's right edge, turned a little further away, to their place) */
const rx0 = Math.min(cx, fr.x + fr.w - 4 - w / 2);
cx = from.x + (rx0 - from.x) * q; ry = R[0] - 24 * (1 - Math.min(1, q));
op *= Math.min(1, 2.5 * q);
} else if (role === 'reply') {
/* (the office's replies stay in their place: the office turns them in, see _office) */
op *= Math.min(1, 4 * pop);
} else if (role === 'you') {
const b = 0.3 * (1 - q);
cx += (from.x - cx) * b; cy += (from.y - cy) * b; k = 1 + 0.21 * (1 - q); z += 200 * (1 - q); ry = R[0] * Math.min(1, q);
op *= Math.min(1, 3 * q);
} else {
cx = from.x + (cx - from.x) * q; cy = from.y + (cy - from.y) * q;
if (role === 'spex') { k = 0.35 + 0.65 * q; ry = R[0] + 22 * (1 - q); } else { k = 0.6 + 0.4 * q; z = R[3] - 40 + 40 * Math.min(1, q); }
op *= Math.min(1, 2.5 * q);
}
z -= 80 * r; k *= 1 - 0.08 * r;
/* never out past the free rectangle's right edge, also while it comes larger than it rests */
if (role !== 'req') cx = Math.min(cx, fr.x + fr.w - 4 - w * k / 2);
if (this._cards.page && this._cutNow) op *= 1 - this._cutNow.veil;
const near = 1 + z / 400;
let wideRest = false, objDy = 0;
cx += an.sway[0] * near; cy += an.sway[1] * near;
/* (wide: the card as an object, see CARD_K_WIDE: its rest turn toward its device, its parting during a camera move
   and its drift) */
if (this._isWide && this._frC) {
const ob = this._cardObj(key, role, cx, cy, q, dev);
cx += ob.dx; cy += ob.dy; ry += ob.ry; rxP = ob.rx || 0; objDy = ob.dy;
wideRest = ob.rest !== false && q >= 0.999 && Math.abs(qv - pop) <= 0.005;
}
const lean = this._still() ? 0 : 3 * Math.tanh((this._speed || 0) / 1500);
const wash = Math.max(L.flash, L.veil), lt = Math.max(L.torch, L.flash), zf = Math.max(0, z) / 80;
/* (in daylight, L.day, paper is its own white) */
let level = L.day ? 1 : 0.84 + 0.08 * L.torch;
level = (level + (1 - level) * wash) * (1 - 0.12 * r);
const lit = L.day ? 0 : Math.max(0.06 * L.torch * (1 - wash), role === 'spex' ? Math.max(0.05 * L.flash, 0.85 * L.veil) : 0);
let ux = cx - L.lens[0], uy = cy - L.lens[1];
const ul = Math.hypot(ux, uy) || 1, reach = 6 + 8 * zf;
ux /= ul; uy /= ul;
/* a band of sheen as it lands: from the frame its landing first passes its place, for 0.4 s; never while things
   land finished */
const S = this._sheens, was = S[key];
let sheen = -1;
if (!was || this._snap) S[key] = { p: q, t0: null };
else {
if (!out && was.p < 1 && q >= 1 && al > 0.9) was.t0 = this._now;
was.p = q;
if (was.t0 != null) { const e = (this._now - was.t0) / 400; if (e < 1) { sheen = e; this._moving = true; } else was.t0 = null; }
}
const st = {
key: key, x: x, y: y, w: w, h: h, al: al, pop: pop, out: out, cs: an.cs, t: an.t,
cx: cx, cy: cy, k: k, z: z, ry: ry, rx: R[1] + lean + rxP, rz: R[2], op: op,
P: this._isWide ? 1700 : 1250, ox: fr.x + fr.w / 2, oy: fr.y + fr.h / 2,
level: level, lit: lit, sheen: sheen,
shx: (ux * reach * lt + (L.day && this._isWide && this._sun ? (4 + 6 * zf) * Math.max(-1.2, Math.min(1.2, this._sun.dir[0] * this._sun.len)) : 0) * (1 - lt)) / k, shy: (uy * reach * lt + (4 + 6 * zf) * (1 - lt)) / k, shk: 1 + 0.03 * zf, sho: Math.min(1, 0.4 + 0.35 * L.torch + 0.6 * L.flash)
};
/* (wide: the card as the engine draws it, its turn and the perspective widening its near side, its sway and its way
   in and out, never closer than 1 px to the edges of the part the cards may use: the free rectangle's right edge,
   which stands 4 px short of the sound button, CARD_LEFT_WIDE px right of its left edge, so never in the words'
   column, and CARD_TOP_WIDE px down, so never under the header. A request that comes in from beyond the window's
   edge below the button keeps its way in) */
if (this._isWide && this._frC) {
let l = Infinity, r = -Infinity, tp = Infinity;
for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = this._cards.pt(st, c[0] * w / 2, c[1] * h / 2); l = Math.min(l, q[0]); r = Math.max(r, q[0]); tp = Math.min(tp, q[1]); }
const R = fr.x + fr.w - 5, Lm = this._frC[0] + CARD_LEFT_WIDE + 1, Tm = CARD_TOP_WIDE + 1;
if (r > R && (role !== 'req' || y < SND_WIDE_BOTTOM + 8)) st.cx -= r - R;
else if (l < Lm) st.cx += Lm - l;
if (tp < Tm) st.cy += Tm - tp;
/* (at rest, its middle on whole pixels: a card's width and height are whole, so its words are drawn sharp) */
if (wideRest) { st.cx = Math.round(st.cx - w / 2) + w / 2; st.cy = Math.round(st.cy - h / 2) + h / 2; }
st.wideRest = wideRest; st.objDy = objDy;
}
return st;
}

/* A card as an object on a wide screen (see CARD_K_WIDE), for _cardSt: { dx, dy } to add to its middle and ry to its
   turn.
   - Its turn: the role's own rest turn (CARD_POSE) is replaced, once it has landed, by CARD_LEAN_WIDE toward the
     device it hangs from (the side of the device's middle).
   - Its parting: each frame the device's plane moves on the screen by the camera's step (its pose's change since
     the last frame, measured at the card's middle); a card in a nearer plane moves by (its plane / the truck's - 1)
     of that step more (times CARD_PART_GAIN), kept in a store that lets go over CARD_PART_S, so the stack parts while the camera moves and
     closes when it stops.
   - Its drift: a slow float on a period of its own (the key's), CARD_DRIFT_WIDE.
   With motion off, or as things land finished, none of it moves: the turn alone, and at rest the place in whole px. */
_cardObj(key, role, cx, cy, q, dev) {
const sc = key.slice(0, key.indexOf('.')), K = (CARD_K_WIDE[sc] || CARD_K_WIDE.talk)[role] || 1.48, land = Math.min(1, Math.max(0, q));
const dvx = dev ? (Array.isArray(dev) ? dev[0] : dev.x) : cx;
const R0 = CARD_POSE[role] ? CARD_POSE[role][0] : 0, lean = (dvx >= cx ? 1 : -1) * (CARD_LEAN_WIDE[role] || 3);
const out = { dx: 0, dy: 0, ry: (lean - R0) * land, rx: 0 };
if (this._still()) return out;
/* (toward the mouse, see PTR: the nearest plane, the result's, by the whole of PTR.ry and PTR.rx, the others by their
   share of its depth) */
const pt = this._ptr;
if (pt && (pt.x || pt.y)) { const kq = K / 1.58; out.ry += PTR.ry * pt.x * kq; out.rx = -PTR.rx * pt.y * kq; }
/* parting: the camera's step at the card's middle since the frame before (the street's camera; the attic has its
   own sway, see _shotD). A card or a camera not seen in the frame before starts closed. */
const CF = this._camF || (this._camF = { fc: -9, now: null, was: null }), c = this._cam;
if (CF.fc !== this._fc) { CF.was = CF.fc === this._fc - 1 ? CF.now : null; CF.now = c ? { x: c.x, y: c.y, z: c.z } : null; CF.fc = this._fc; }
const S = this._parts || (this._parts = {}), p = CF.was;
let o = S[key];
if (!o || this._snap || o.fc < this._fc - 1) o = S[key] = { x: 0, y: 0, fc: this._fc - 1 };
if (sc !== 'talk' && c && p && o.fc === this._fc - 1) {
const W = this._W, H = this._Hh, kz = CARD_K_BASE * c.z, wx = c.x + (cx - W / 2) / kz, wy = c.y + (cy - H / 2) / kz;
const sx = cx - (W / 2 + (wx - p.x) * CARD_K_BASE * p.z), sy = cy - (H / 2 + (wy - p.y) * CARD_K_BASE * p.z);
const g = Math.exp(-(this._dt || 0) / CARD_PART_S), m = (K / CARD_K_BASE - 1) * CARD_PART_GAIN, lim = (v) => Math.max(-CARD_PART_MAX, Math.min(CARD_PART_MAX, v));
/* (a jump of the camera, as when a place is reached at once: closed. The camera's step is taken in every frame, the
   letting go only as the film's time runs) */
if (Math.hypot(sx, sy) > 80) { o.x = 0; o.y = 0; }
else {
o.x = lim(o.x * g + m * sx); o.y = lim(o.y * g + m * sy);
/* (under half a px once the camera has all but stood still for a quarter of a second, as at a rest, it is closed:
   the card stands on whole pixels) */
o.still = m * Math.hypot(sx, sy) < 0.02 ? (o.still || 0) + (this._dt || 0) : 0;
if (o.still > 0.25 && Math.hypot(o.x, o.y) < 0.5) { o.x = 0; o.y = 0; }
if ((o.x || o.y) && this._dt > 0) this._moving = true;
}
}
o.fc = this._fc;
/* drift: each card's own period, from its key */
let hsh = 0;
for (let i = 0; i < key.length; i++) hsh = (hsh * 31 + key.charCodeAt(i)) % 997;
const per = CARD_DRIFT_WIDE[1] + (CARD_DRIFT_WIDE[2] - CARD_DRIFT_WIDE[1]) * (hsh / 997), ph = hsh * 0.37, t = this._lifeT || 0;
const dA = CARD_DRIFT_WIDE[0] / 2 * land;
/* (the drift in whole px, so a card at rest stands on whole pixels, see _cardSt) */
out.dx = o.x + Math.round(dA * 0.35 * Math.sin(6.2832 * t / (per * 1.31) + ph));
out.dy = o.y + Math.round(dA * Math.sin(6.2832 * t / per + ph));
out.rest = !o.x && !o.y;
return out;
}

/* A string from a device to its card, tapered: 0.75 px wide at the device, 2 px where it runs in under the card. */
_string(ctx, x0, y0, x1, y1, a) {
if (a <= 0.004) return;
const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
ctx.fillStyle = 'rgba(255,255,255,' + Math.min(1, a).toFixed(3) + ')';
ctx.beginPath();
ctx.moveTo(x0 + nx * 0.375, y0 + ny * 0.375); ctx.lineTo(x1 + nx, y1 + ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.lineTo(x0 - nx * 0.375, y0 - ny * 0.375);
ctx.closePath(); ctx.fill();
}

/* The pictures of the last scene: the three the report's pages are cut from (see _faceBmps), the same files the
   page's 3D report scene shows further down, and the four photographs of that scene (REPORT_3D), asked for by their
   site addresses once the visitor is within two screens of the last scene: two screens above the place where its
   stretch stands at the top of the screen, which is one screen before its stretch first shows at the bottom. A picture the browser refuses in webp is
   asked for again as the page's own jpg where it has one. Until all are in, the pages wear their plain faces, never an
   empty sheet, and the small scene is not drawn. */
_repPics() {
const R = this._rp || (this._rp = { ask: false, n: 0, ready: false, failed: false, ticks: 0, img: {} });
if (R.ask || !(this._e4 >= -(this._V || 800))) return R;
R.ask = true;
const all = Object.assign({}, REPORT_PICS, REPORT_3D_PICS), count = Object.keys(all).length;
for (const k in all) {
const src = all[k], im = new Image();
let j = 0;
/* (in: drawn again only if the last scene's things are on the screen to wear them; otherwise the next frame drawn finds
   them in, and a clock that stands still draws nothing) */
im.onload = () => { if (++R.n === count) { R.ready = true; if (this._pagesShown) { this._picsNew = true; this.wake(); } } };
im.onerror = () => { if (++j < src.length) im.src = src[j]; else { R.failed = true; this.wake(); } };
im.src = src[0];
R.img[k] = im;
}
return R;
}

/* For rest(): the pictures asked for and not yet in (for at most PICS_WAIT frames of the page), or in and not yet worn
   by pages that are drawn, so a still of the last scene always shows the real pages. */
_picsWaiting() {
const R = this._rp;
if (!R || !R.ask || R.failed) return false;
if (!R.ready) return ++R.ticks < PICS_WAIT;
return !!this._picsNew || (this._pagesShown && this._faceKind !== 'real');
}

/* The six faces, each drawn once into a small kept bitmap the size the page is drawn at (w by h, at d px a px): `plain`,
   the white slips with grey bars the pages wore before the pictures came; `real`, cut from the report's own pictures:
   the cover is the top of its web page (the company's bar, the house, the address), the vent's page carries the
   circled leak, the truck's the signature under the inspector's card, and the other three are cuts of the web page
   from lower down. Only pixels of those pictures: no letter is drawn here. Made again only for a new size. */
_faceBmps(kind, w, h, d) {
const key = kind + ':' + Math.round(w * d) + 'x' + Math.round(h * d);
const F = this._faces || (this._faces = {});
if (F.key === key) return F.c;
this._faceMade = (this._faceMade || 0) + 1;
const R = this._rp, out = [];
for (let i = 0; i < 6; i++) {
const c = F.c && F.c[i] ? F.c[i] : doc.createElement('canvas');
c.width = Math.round(w * d); c.height = Math.round(h * d);
const x = c.getContext('2d');
x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
x.setTransform(d, 0, 0, d, w * d / 2, h * d / 2);
x.save();
this._rr(x, -w / 2, -h / 2, w, h, 0.05 * w); x.fillStyle = '#FFFFFF'; x.fill(); x.clip();
if (kind === 'real') this._faceReal(x, i, w, h, R.img);
else this._facePlain(x, i, w, h);
x.restore();
out.push(c);
}
F.key = key; F.c = out;
return out;
}

/* A real face: strips of the report's web page (600 px wide, its rows `y0` to `y1` laid at `at`, all in the web
   page's own px, the face being 600 of them across) and, on two pages, the leak photo and the signature. */
_faceReal(x, i, w, h, img) {
const f = w / 600, L = -w / 2, Tp = -h / 2, web = img.web;
const strip = (y0, y1, at) => x.drawImage(web, 0, y0, 600, y1 - y0, L, Tp + at * f, w, (y1 - y0) * f);
const pic = (im, px, py, pw) => x.drawImage(im, L + px * f, Tp + py * f, pw * f, pw * f * im.naturalHeight / im.naturalWidth);
/* (every cut begins and ends in the white between two blocks of the web page, never through a card or a line) */
if (i === 5) strip(0, 690, 0);
else if (i === 0) strip(464, 1227, 0);
else if (i === 1) { strip(0, 464, 0); strip(914, 1227, 464); }
else if (i === 2) { strip(0, 88, 0); strip(470, 690, 88); strip(914, 1227, 308); }
else if (i === 3) { strip(0, 88, 0); strip(684, 914, 88); pic(img.sig, 90, 470, 420); }
else { strip(0, 88, 0); pic(img.leak, 24, 110, 552); strip(914, 1036, 548); }
}

/* A plain face, as the pages were drawn before the pictures: the cover with a blue band and a tan block, the others
   grey bars. */
_facePlain(x, i, w, h) {
const s = w / 122;
if (i === 5) {
x.fillStyle = '#1F4E79'; x.fillRect(-w / 2, -h / 2, w, 26 * s);
x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(-w / 2 + 10 * s, -h / 2 + 9 * s, 38 * s, 3.4 * s); x.fillRect(-w / 2 + 10 * s, -h / 2 + 16 * s, 24 * s, 2 * s);
x.fillStyle = '#C8B49A'; this._rr(x, -w / 2 + 10 * s, -h / 2 + 34 * s, w - 20 * s, 40 * s, 3 * s); x.fill();
x.fillStyle = '#8FB3D6'; x.fillRect(-w / 2 + 10 * s, -h / 2 + 34 * s, w - 20 * s, 13 * s);
x.fillStyle = '#1F4E79'; x.fillRect(-w / 2 + 10 * s, -h / 2 + 82 * s, 46 * s, 4 * s);
x.fillStyle = 'rgba(0,0,0,0.16)';
for (let k = 0; k < 4; k++) x.fillRect(-w / 2 + 10 * s, -h / 2 + (96 + k * 9) * s, (w - 20 * s) * (k === 3 ? 0.55 : 1), 2.6 * s);
} else {
x.fillStyle = 'rgba(31,78,121,0.85)'; x.fillRect(-w / 2 + 10 * s, -h / 2 + 12 * s, 40 * s, 3.4 * s);
x.fillStyle = 'rgba(0,0,0,0.15)';
for (let k = 0; k < 9; k++) x.fillRect(-w / 2 + 10 * s, -h / 2 + (26 + k * 9) * s, (w - 20 * s) * ((k + i) % 4 === 3 ? 0.6 : 1), 2.6 * s);
if (i % 2 === 0) { x.fillStyle = '#C9A98A'; this._rr(x, -w / 2 + 10 * s, -h / 2 + 112 * s, 44 * s, 32 * s, 3 * s); x.fill(); }
}
}

/* THE REPORT WRITES ITSELF (Last 1) AND THE DAY ENDS (Last 2): two moments on the film's clock (REP). Each begins
   when the scroll reaches its mark (_repMarks, which follow the 3D report scene's phone) and then plays to its end by
   itself, whether the visitor goes on scrolling slowly or stops. this._rep holds where they stand:
   m[k] = { s: its start (clock s; -Infinity finished at once; null not reached), h: hurried at (null) },
   pg[i] = each page's flight as { a, pa, b, land, short } (progress pa at a, 1 at b; `land`, when it passes 98% of
   its way), back = { t, p } when they are going home again. Last 1: the pages leave their places REP.gap apart, each
   on a flight of REP.fly s; hurried (Last 2 reached while it plays, or begun at a fly-past) what has not left yet
   leaves in short form (REP.sgap apart, REP.sfly s each, never more than two part-way at once) and what is in the
   air finishes within REP.srest s. Scrolled back above its mark the pages go home in REP.back s and their places go
   dark. While things land finished every moment reached is simply finished. */
_repMarks() {
const s4 = (this._scn || []).find((x) => x.n === 4);
if (!s4) return [Infinity, Infinity];
const base = s4.top - this._V, P = this._phTop != null ? this._phTop - (this._Hs || this._V) : -Infinity;
const a = Math.max(base + REP.m1, P - REP.p1), b = Math.max(a + REP.m2, P - REP.p2);
return [a, b];
}

/* For the tools: the scroll position `px` past the mark of moment k (0: Last 1, 1: Last 2). */
repMark(k, px) { return Math.round(this._repMarks()[k] + (px || 0)); }

/* Where page i's flight is at clock time n, 0 (home) to 1 (in the stack), as its schedule (or its way home) says. */
_repP(i, n) {
const R = this._rep;
if (!R) return 0;
if (R.back) { const q = R.back.p[i] * (1 - (n - R.back.t) / REP.back); return q > 0 ? q : 0; }
const g = R.pg[i];
if (!g) return 0;
if (n >= g.b) return 1;
if (n < g.a) return g.pa > 0 ? g.pa : 0;
/* (a page is on its way from the very instant it leaves, as its light is on from that instant) */
return Math.max(1e-6, g.pa + (1 - g.pa) * (n - g.a) / (g.b - g.a));
}

/* The pages' flights from moment 1's start s and, if hurried, from h. */
_repPlan(s, h) {
const R = this._rep, n0 = s + REP.first;
R.pg = [];
if (s === -Infinity) { for (let i = 0; i < 6; i++) R.pg.push({ a: -Infinity, pa: 1, b: -Infinity, land: -Infinity, short: false, out: -Infinity }); return; }
let j = 0;
for (let i = 0; i < 6; i++) {
const a = n0 + REP.gap * i, b = a + REP.fly;
let g = { a: a, pa: 0, b: b, land: a + REP.p98 * REP.fly, short: false };
if (h != null && h < b) {
if (h <= a) { const a2 = h + REP.sgap * j++; g = { a: a2, pa: 0, b: a2 + REP.sfly, land: a2 + REP.p98 * REP.sfly, short: true }; }
else { const p = (h - a) / REP.fly, b2 = h + REP.srest * (1 - p); g = { a: h, pa: p, b: b2, land: p >= REP.p98 ? g.land : h + (REP.p98 - p) / (1 - p) * (b2 - h), short: false }; }
}
g.out = g.pa > 0 ? -Infinity : g.a;
R.pg.push(g);
}
}

/* When moment 1 has finished: the last page in, the screen full, the shine over and the three cards out. */
_repEnd1() {
const R = this._rep, m0 = R.m[0];
let e = -Infinity, fin = -Infinity;
for (const g of R.pg) { e = Math.max(e, g.b); fin = Math.max(fin, g.land + REP.inS); }
e = Math.max(e, fin + REP.shine, fin + REP.card0 + (REPORT_3D_CARDS.length - 1) * REP.cardGap + REP.cardS);
if (m0.s != null && m0.s !== -Infinity) e = Math.max(e, m0.h == null ? m0.s + REP.walk0 + this._homeDur() : m0.h + REP.fade);
return e;
}

/* How long his walk home takes at his own pace, s (WAYS.home, as _upPlace lays it). */
_homeDur() {
if (this._homeD) return this._homeD;
/* (it is laid out through the camera's depth: before the first frame has a camera, the walk's length as measured) */
if (!this._cam) return 8.72;
const q = this._manUp;
this._manUp = { pose: 'walk', way: 'home', t: 0 };
const u = this._upPlace();
this._manUp = q;
return (this._homeD = u && u.plan ? u.plan.dur : 8.72);
}

/* The inspector in the two moments (see REP), set in film._manUp as a tool would set it, marked act: 'home' (any
   other _manUp, a tool's or another act's, is never touched): walking home in Last 1, standing at the truck's door
   once it is finished, fading as he gets in, seated in the cab while it leaves; scrolled back above Last 1 he fades
   where he is. One man in every frame, never one left on the lawn. */
_repMan(n) {
const R = this._rep, m0 = R.m[0], m1 = R.m[1], dur = this._homeDur();
if (this._manUp && this._manUp.act !== 'home') return;
const walk = (t, fade) => ({ pose: 'walk', way: 'home', t: Math.max(0, Math.min(t, dur)), act: 'home', fade: fade });
let q = null;
if (m1.s != null && (m1.s === -Infinity || n >= m1.s)) {
const y = m1.s === -Infinity ? Infinity : n - m1.s;
if (y < REP.getIn && m0.h == null) q = walk(dur, 1 - y / REP.getIn);
else if (!(this._driveNow && this._driveNow.gone)) q = { pose: 'cab', act: 'home' };
} else if (m0.s === -Infinity) q = walk(dur, 1);
else if (m0.s != null) {
const t = n - m0.s - REP.walk0;
if (m0.h != null) { const th = m0.h - m0.s - REP.walk0; if (th > 0 && n < m0.h + REP.fade) q = walk(t, 1 - (n - m0.h) / REP.fade); }
else if (t >= 0) q = walk(t, 1);
} else if (R.manBack && n < R.manBack.t + REP.fade) q = Object.assign({}, R.manBack.q, { fade: (R.manBack.q.fade == null ? 1 : R.manBack.q.fade) * (1 - (n - R.manBack.t) / REP.fade) });
this._manUp = q;
}

/* The truck in Last 2 (see REP), in this._driveNow: how far it has pulled away (u, 0 to 1, eased in: slowly at
   first), its rock on its springs (px, + down), its lights (0 to 1), and whether it is gone. Parked and dark before
   Last 2; scrolled back above Last 2 it is simply there again. */
_repTruck(n) {
const m1 = this._rep.m[1], D = this._driveNow = { u: 0, rock: 0, lights: 0, gone: false };
if (m1.s == null) return;
if (m1.s === -Infinity) { D.gone = true; return; }
const y = n - m1.s;
if (y < 0) return;
const r = y - REP.rock;
if (r > 0 && r < REP.rockS) D.rock = REP.rockPx * Math.sin(r / REP.rockS * 3 * Math.PI) * (1 - r / REP.rockS);
const l = Math.max(0, Math.min(1, (y - REP.lit) / REP.litS));
D.lights = l * l * (3 - 2 * l);
const g = (y - REP.go) / REP.goS;
if (g > 0) D.u = Math.pow(Math.min(1, g), 2.2);
if (g >= 1) D.gone = true;
}

/* How far the truck stands left of its place this frame, in its own units: as it pulls away, until its tailgate's end
   is past the screen's left edge. */
_truckDx() {
const D = this._driveNow;
if (!D || !(D.u > 0) || !this._cam) return 0;
const G = this._G, z = this._cam.z * G.k, xs = this._pt(G.k, G.xF + 340, G.yG)[0];
return -D.u * (xs + 40) / z;
}

/* Once a frame, after the film's time: which moments the scroll has reached, and where each stands. */
_repStep(now, st) {
const R = this._rep || (this._rep = { m: [{ s: null, h: null }, { s: null, h: null }], pg: [], back: null });
const n = now / 1000, prev = n - (this._dt || 0);
/* (more than two screens from the last scene, with nothing of its moments still under way, there is nothing to step:
   the earlier scenes' frames pay nothing for the last scene) */
if (!(this._e4 >= -2 * (this._V || 800)) && R.m[0].s == null && R.m[1].s == null && !R.back && !(R.off && n < R.off.t + REP.away) && !(R.manBack && n < R.manBack.t + REP.fade) && !(this._manUp && this._manUp.act === 'home')) return;
const mk = this._repMarks();
const on = [this._on('rep.0', st, mk[0], REP.give), this._on('rep.1', st, mk[1], REP.give)];
const fast = Math.max(Math.abs(this._speed || 0), Math.abs(this._speedNow || 0)) >= RUSH * (this._vh || 800);
const m0 = R.m[0], m1 = R.m[1];
if (this._snap) {
R.back = null; R.manBack = null; R.off = null;
m0.s = on[0] ? -Infinity : null; m0.h = null;
m1.s = on[1] ? -Infinity : null; m1.h = null;
this._repPlan(m0.s == null ? Infinity : m0.s, null);
if (m0.s == null) R.pg = [];
} else {
/* scrolled back above Last 1: what is out goes home in short form, its places dark at once */
if (!on[0] && m0.s != null) {
const p = []; for (let i = 0; i < 6; i++) p.push(this._repP(i, prev));
R.back = p.some((v) => v > 0) ? { t: prev, p: p } : null;
R.manBack = this._manUp && this._manUp.act === 'home' ? { t: prev, q: this._manUp } : null;
/* (the small report scene goes as it stood, in REP.away s) */
R.off = this._rep3dZ && this._rep3dZ.a > 0 ? { t: prev, z: this._rep3dZ } : null;
m0.s = null; m0.h = null; R.pg = [];
}
if (on[0] && m0.s == null) {
const bp = []; for (let i = 0; i < 6; i++) bp.push(this._repP(i, prev));
R.back = null; R.off = null;
m0.s = prev; m0.h = fast ? prev : null;
/* (whether the pictures were in as the moment began: if so, the small scene comes in counted from the moment's own
   first frame, and only pictures that come in later make it late) */
R.inAtStart = !!(this._rp && this._rp.ready);
this._repPlan(m0.s, m0.h);
/* (reached again while pages are on their way home: those turn back from where they are, never from a jump) */
for (let i = 0; i < 6; i++) if (bp[i] > 0) { const b = prev + REP.srest + REP.sfly * (1 - bp[i]); R.pg[i] = { a: prev, pa: bp[i], b: b, land: bp[i] >= REP.p98 ? prev : prev + (REP.p98 - bp[i]) / (1 - bp[i]) * (b - prev), short: true, out: -Infinity }; }
}
if (!on[1]) { m1.s = null; m1.h = null; }
else if (m1.s == null) {
/* Last 2 waits for Last 1: hurried in short form if it still plays, and Last 2 starts once its last page is down */
if (m0.s != null && m0.s !== -Infinity && this._repEnd1() > prev) {
if (m0.h == null) { m0.h = prev; this._repPlan(m0.s, m0.h); }
let e = m0.h + REP.fade; for (const g of R.pg) e = Math.max(e, g.b);
m1.s = Math.max(prev, e);
} else m1.s = prev;
m1.h = fast ? m1.s : null;
}
if (R.back && n - R.back.t >= REP.back) R.back = null;
}
const playing = !this._snap && ((m0.s != null && m0.s !== -Infinity && n < this._repEnd1()) || !!R.back || (!!R.off && n < R.off.t + REP.away) || (m1.s != null && m1.s !== -Infinity && n < m1.s + REP.l2));
if (playing) this._moving = true;
this._repTruck(n);
this._repMan(n);
this._repNow = { marks: mk, on: on, s: [m0.s, m1.s], h: [m0.h, m1.h], back: !!R.back, playing: playing };
}

/* When the report's page i leaves its place, on the film's clock (s): the one answer the pages and the house's lights
   both read, so a light can never come on apart from its page. Infinity: not (or no longer) on its way; -Infinity: out
   since before anything can be seen (a place reached in one go). */
_pageStart(i) {
const R = this._rep;
if (!R || R.back || !R.pg[i]) return Infinity;
return R.pg[i].out;
}


/* THE SMALL 3D REPORT SCENE: the page's own 3D report scene (REPORT_3D), the same object the visitor meets a little
   further down, stood over the house at the end of the day. The pages fly into its screen, which fills from the top as
   they go in; then the phone settles, a shine crosses its glass, and its three cards spring out. At rest it is the
   photographs of the real scene and nothing else. */

/* How the small scene leaves before the page's own 3D report scene comes in, by the scroll position alone (so a place
   has one picture however it is reached, and scrolling back up brings it back by the same path): whole up to
   REP3D_GO.from px before the real phone's top enters the screen, then sinking toward the bottom of the canvas, where
   the real one is about to come from, by `sink` of its own height, slowly at first and falling faster, and fading
   faster than it sinks, so that it is under half strength before it could reach the front door; from REP3D_GO.to px
   before, not drawn. Never two phones on the screen. `a` its strength, `sink` how far it has gone in its heights. */
_rep3dLeave() {
const P = this._phTop != null ? this._phTop - (this._Hs || this._V) : Infinity, k0 = ((this._drawnSt || 0) - (P - REP3D_GO.from)) / (REP3D_GO.from - REP3D_GO.to);
const k = k0 < 0 ? 0 : k0 > 1 ? 1 : k0;
return { a: k >= 1 ? 0 : (1 - k) * (1 - k), sink: REP3D_GO.sink * k * k };
}

/* Where it stands on a W by H screen: its scale g (canvas px to a page px) and where the table's origin (the middle
   of the stage's top edge) falls, in canvas px. Over the house, rising into the sky above the roof, clear of the front
   door, the inspector's way to his truck, the truck and the card of words above. */
_rep3dAt(W, H) {
/* (measured on the evening's last pose, without the camera's breath, so the scene keeps one size and one place while
   the street breathes and while the scroll goes on: its pictures are made once) */
const E = this._camEnd || this._cam, top = this._tops[4] + REP3D_AT.gap, door = this._Hh / 2 + (-100 - E.y) * E.z - REP3D_AT.gap;
/* (in the wide layout it stands in the free part of the window beside the words, over the house there) */
const F = this._isWide && this._frC ? this._frC : null, wd = F ? F[2] - F[0] : W;
const g = Math.max(0.05, Math.min((door - top) / REPORT_3D_TALL, (wd - 2 * REP3D_AT.side) / REPORT_3D_WIDE, REP3D_AT.most));
return { g: g, ox: F ? (F[0] + F[2]) / 2 : W / 2, oy: (top + door) / 2 - REPORT_3D_MID * g };
}

/* The four photographs at the size the group is drawn at, each made once for that size (halved step by step from the
   photograph, so the small copy is as clean as the browser can make it): drawn every frame one device px to one, they
   cost a copy, not a scaling. */
_rep3dBmps(g, d) {
const key = Math.round(g * 1e4) + ':' + d, K = this._r3b || (this._r3b = {});
if (K.key === key) return K.c;
this._faceMade = (this._faceMade || 0) + 1;
const img = this._rp.img, out = {};
for (const k of ['phone'].concat(REPORT_3D_CARDS)) {
const b = REPORT_3D[k], c = (K.c && K.c[k]) || doc.createElement('canvas');
const w = Math.max(1, Math.round(b[2] * g * d)), h = Math.max(1, Math.round(b[3] * g * d));
let src = img[k], sw = src.naturalWidth, sh = src.naturalHeight;
while (sw > 2 * w) {
const t = doc.createElement('canvas');
t.width = Math.ceil(sw / 2); t.height = Math.ceil(sh / 2);
const tx = t.getContext('2d'); tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
tx.drawImage(src, 0, 0, t.width, t.height);
src = t; sw = t.width; sh = t.height;
}
c.width = w; c.height = h;
const x = c.getContext('2d');
x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
x.drawImage(src, 0, 0, w, h);
out[k] = c;
}
K.key = key; K.c = out;
return out;
}

/* The screen's four corners (its straight edges met, past the rounded corners), in the table's px: top left, top
   right, bottom right, bottom left. */
_rep3dCorners() {
if (this._r3c) return this._r3c;
const P = REPORT_3D.screen, meet = (a, b, c, e) => {
const d1 = [b[0] - a[0], b[1] - a[1]], d2 = [e[0] - c[0], e[1] - c[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
const u = ((c[0] - a[0]) * d2[1] - (c[1] - a[1]) * d2[0]) / den;
return [a[0] + d1[0] * u, a[1] + d1[1] * u];
};
const top = [P[4], P[5]], right = [P[9], P[10]], bot = [P[14], P[15]], left = [P[19], P[0]];
return (this._r3c = [meet(left[0], left[1], top[0], top[1]), meet(top[0], top[1], right[0], right[1]), meet(right[0], right[1], bot[0], bot[1]), meet(bot[0], bot[1], left[0], left[1])]);
}

/* How the page's stylesheet eases each half of the drift (ease-in-out, a cubic Bezier through 0.42, 0 and 0.58, 1). */
_cssEase(x) {
let t = x;
for (let k = 0; k < 6; k++) { const xt = 3 * (1 - t) * (1 - t) * t * 0.42 + 3 * (1 - t) * t * t * 0.58 + t * t * t - x, dx = 3 * (1 - t) * (1 - t) * 0.42 + 6 * (1 - t) * t * (0.58 - 0.42) + 3 * t * t * (1 - 0.58); if (Math.abs(dx) < 1e-6) break; t -= xt / dx; }
return t * t * (3 - 2 * t);
}

/* Where the small scene stands in moment 1 at clock time n: `a` how far it has come (0 to 1), `rv` how much of its
   screen is uncovered (a sixth for each page gone in), `dip` its settle (px of the page), `shine` the shine's way
   across (0 to 1, -1 none), `cards` each card's way out (0 to 1). Scrolled back above, it goes as it stood. */
_rep3dState(n) {
const R = this._rep, z = { a: 0, rv: 0, dip: 0, shine: -1, cards: [0, 0, 0] };
if (!R) return z;
const m0 = R.m[0], cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), ss = (v) => v * v * (3 - 2 * v);
if (m0.s == null) {
if (R.off && n - R.off.t < REP.away) { z.rv = R.off.z.rv; z.cards = R.off.z.cards.slice(); z.a = R.off.z.a * (1 - (n - R.off.t) / REP.away); }
return z;
}
z.a = m0.s === -Infinity || (m0.h != null && n >= m0.h) ? 1 : ss(cl((n - m0.s) / REP.arrive));
/* (pictures that come in late, while the moment plays or after it has gone by for a visitor who stopped past its
   mark: the scene could first be drawn only now, and it comes in as at the moment's start, never in one frame) */
const pk = !!(this._rp && this._rp.ready);
if (pk && !this._picsSeen) {
this._picsSeen = true;
if (m0.s != null && m0.s !== -Infinity && m0.h == null && !R.inAtStart && n > m0.s && !this._snap && !this._still() && !this._held) R.late = { t: n, s: m0.s };
}
const late = R.late && R.late.s === m0.s && m0.h == null ? n - R.late.t : Infinity;
if (late < Infinity) z.a = Math.min(z.a, ss(cl(late / REP.arrive)));
const pg = R.pg;
let fin = pg.length === 6 ? -Infinity : Infinity;
let k6 = 0;
for (const g of pg) { k6 += ss(g.land === -Infinity ? 1 : cl((n - g.land) / REP.inS)); fin = Math.max(fin, g.land + REP.inS); }
z.rv = k6 > 5.9999 ? 1 : k6 / 6;
const q = n - fin;
if (q >= 0 && q < REP.settleS) z.dip = REP.settle * Math.sin(Math.PI * q / REP.settleS);
if (q > 0 && q < REP.shine) z.shine = q / REP.shine;
for (let k = 0; k < 3; k++) z.cards[k] = fin === -Infinity ? 1 : cl((q - REP.card0 - REP.cardGap * k) / REP.cardS);
/* (come in late, its cards spring out once it is in, in their order, as at the moment's end) */
if (late < Infinity) {
for (let k = 0; k < 3; k++) z.cards[k] = Math.min(z.cards[k], cl((late - REP.arrive - REP.card0 - REP.cardGap * k) / REP.cardS));
if (late < REP.arrive + REP.card0 + REP.cardGap * 2 + REP.cardS) this._moving = true;
}
return z;
}

/* The flight's curve: it lifts off slowly, sails, and carries on past its end by REP.over (7%) at REP.peak of the
   flight, then settles back, so a page arrives with weight. A card's spring is the same curve on its own time. */
_repEase(p) { const ss = (x) => x * x * (3 - 2 * x), k = REP.peak; return p < k ? (1 + REP.over) * ss(p / k) : 1 + REP.over * (1 - ss((p - k) / (1 - k))); }

/* The report's pages and the small 3D report scene they become (see REP and REPORT_3D). The phone is drawn first,
   its screen covered by dark glass below the line the pages have filled to (a polygon cut from the screen's outline,
   its edge softened in four steps of the glass's strength: no clip, no blend, no blur). Each page is a kept face
   (_faceBmps) flying on the moment's clock (_repP): out of its place on a curve that overshoots and comes back
   (_repEase), its spin dying in a wobble; the vent's page first rises face up for REP.hover s, so the circled leak is
   seen, then turns to join the others; it comes down onto the top of the screen, the screen's width, and fades into
   the screen as the screen's report comes up under it. When the last is in, the phone settles, one shine crosses
   its glass, and the cards spring out of the screen's plane one after another, each with one soft overshoot; at rest
   they drift as the real ones do, on the film's life time. */
_pagesE(ctx, W, H, t, T) {
const R = this._rep, n = (this._now || 0) / 1000, d = this._dpr;
const top = this._tops[4], s = Math.min(W / 390, (H - top) / 492);
/* (how far each page is on its way, 0 to 1, for the page's self-checks: a page and its light must start together) */
const U = this._pageU || (this._pageU = [0, 0, 0, 0, 0, 0]);
for (let i = 0; i < 6; i++) U[i] = this._repP(i, n);
const out = this._pagesOut = [];
this._pagesShown = false; this._rep3d = null;
/* (the faces change from plain to real only at a moment no page is in flight, or in a picture that lands finished) */
if (this._snap || !U.some((u) => u > 0 && u < 1)) this._faceKind = this._rp && this._rp.ready ? 'real' : 'plain';
const z = this._rep3dZ = this._rep3dState(n);
const pics = !!(this._rp && this._rp.ready);
const L = this._rep3dLeave(), za = z.a * L.a;
this._repDrawn = { a: z.a, rv: z.rv, dip: z.dip, shine: z.shine, cards: z.cards.slice(), leave: L.a, sink: L.sink };
if (!U.some((u) => u > 0) && !(z.a > 0 && pics)) return;
this._pagesShown = true;
this._screen(ctx);
const A = this._rep3dAt(W, H), g = A.g, ox = A.ox, oy = A.oy + (1 - z.a) * REP.rise + z.dip + L.sink * REPORT_3D_TALL * g;
const at = (q) => [ox + q[0] * g, oy + q[1] * g];
const C = this._rep3dCorners().map(at), lerp = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
const snap = (v) => Math.round(v * d) / d;
const B = pics && za > 0 && !this._rep3dOff ? this._rep3dBmps(g, d) : null;
/* (a card stands where the page lays it out at this width: moved from its photographed place by as much, as the
   stage's perspective shows that move) */
const lay = this._r3lay || {}, mv = (k) => (k in REPORT_3D.lay && lay[k] != null ? (lay[k] - REPORT_3D.lay[k]) * REPORT_3D.mag[k] : 0);
const box = (k, dy) => { const b = REPORT_3D[k]; return [snap(ox + (b[0] + mv(k)) * g), snap(oy + b[1] * g + (dy || 0)), B[k].width / d, B[k].height / d]; };
const drawn = {};
if (B) {
ctx.save();
ctx.globalAlpha = za;
const pb = drawn.phone = box('phone');
ctx.drawImage(B.phone, pb[0], pb[1], pb[2], pb[3]);
if (z.rv < 1) {
/* (the dark glass below the line filled to, the line running as the screen's own top and bottom edges run) */
const scr = REPORT_3D.screen.map(at), BAND = 0.06;
const cut = (u) => { const l = lerp(C[0], C[3], u), r = lerp(C[1], C[2], u); return (p) => (r[0] - l[0]) * (p[1] - l[1]) - (r[1] - l[1]) * (p[0] - l[0]); };
const u0 = -BAND + z.rv * (1 + BAND);
ctx.fillStyle = '#0B0C10';
for (let j = 0; j < 5; j++) {
const ua = u0 + BAND * j / 4, ub = u0 + BAND * (j + 1) / 4;
let pts = this._cutPoly(scr, cut(j < 4 ? ua : u0 + BAND));
if (j < 4) { const c2 = cut(ub); pts = pts.length > 2 ? this._cutPoly(pts, (p) => -c2(p)) : pts; }
if (pts.length < 3) continue;
ctx.globalAlpha = za * (j < 4 ? (j + 1) / 5 : 1);
this._poly(ctx, pts); ctx.fill();
}
}
if (z.shine > 0 && z.shine < 1) {
/* (one shine across the glass, a slanted band cut to the screen's outline by geometry) */
const scr = REPORT_3D.screen.map(at), v = [0.92, 0.39], pr = (p) => p[0] * v[0] + p[1] * v[1];
const lo = Math.min.apply(null, scr.map(pr)), hi = Math.max.apply(null, scr.map(pr)), bw = 0.16 * (hi - lo);
const c = lo - bw + z.shine * (hi - lo + 2 * bw);
let pts = this._cutPoly(scr, (p) => pr(p) - (c - bw / 2));
if (pts.length > 2) pts = this._cutPoly(pts, (p) => c + bw / 2 - pr(p));
if (pts.length > 2) { ctx.globalAlpha = za * 0.3 * Math.sin(Math.PI * z.shine); ctx.fillStyle = '#FFFFFF'; this._poly(ctx, pts); ctx.fill(); }
}
ctx.restore();
}
/* the pages, coming down onto the top of the screen */
const from = [this._pt(1, 115, -73), this._pt(1, -37, -60), this._pt(1, -245, -55), this._pt(this._G.k, this._G.xF + 118, this._G.yG - 75), this._pt(1, VENT.aim[0], VENT.aim[1]), this._pt(1, 70, -175)];
const w = 122 * s, h = 158 * s;
const faces = this._faceBmps(this._faceKind || 'plain', w, h, d);
const pg = (R && !R.back && R.pg) || [];
const tl = C[0], tr = C[1], ew = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]), th = Math.atan2(tr[1] - tl[1], tr[0] - tl[0]);
const sc1 = ew / w, nx = -(tr[1] - tl[1]) / ew, ny = (tr[0] - tl[0]) / ew;
const ex = (tl[0] + tr[0]) / 2 + nx * h * sc1 / 2, ey = (tl[1] + tr[1]) / 2 + ny * h * sc1 / 2;
for (let i = 0; i < 6; i++) {
const p = U[i];
if (p <= 0) continue;
const f = from[i];
const hov = i === 4 && !(pg[i] && pg[i].short) ? REP.hover / REP.fly : 0;
let x, y, sc, rot;
if (p < hov) {
/* (the vent's page rising face up out of the vent, where the leak on it is seen) */
const q = 1 - (1 - p / hov) * (1 - p / hov);
x = f[0] + (ex - f[0]) * 0.18 * q; y = f[1] - 58 * s * q; sc = 0.22 + 0.4 * q; rot = 0;
} else {
/* (the vent's page, after rising, makes up its way so that it arrives as far into its flight as every page: the
   arrivals stay REP.gap apart) */
const P9 = REP.p98, p2 = !hov ? p : p < P9 ? (p - hov) / (P9 - hov) * P9 : p, e = this._repEase(p2), e1 = Math.min(1, e);
const ox2 = hov ? f[0] + (ex - f[0]) * 0.18 : f[0], oy2 = hov ? f[1] - 58 * s : f[1], s0 = hov ? 0.62 : 0.22;
x = ox2 + (ex - ox2) * e; y = oy2 + (ey - oy2) * e - Math.sin(Math.PI * e1) * (hov ? 30 : 46) * s;
sc = s0 + (sc1 - s0) * e1;
const wob = 0.09 * Math.sin(4 * Math.PI * p2) * (1 - p2) * (1 - p2);
rot = hov ? th - 0.6 * Math.sin(Math.PI * e1) + wob : (1 - e1) * (i % 2 ? 0.7 : -0.7) + th * e1 + wob;
}
/* (it fades into the screen from the moment it is on it, as the screen's report comes up under it) */
const al = Math.min(1, p * 4) * Math.max(0, Math.min(1, (0.9 - p) / (0.9 - REP.p98)));
out.push({ i: i, p: p, x: x, y: y, sc: sc, rot: rot, face: Math.abs(rot) < 0.02 && p < 1, landed: !!pg[i] && n >= pg[i].land });
if (al <= 0) continue;
ctx.save();
ctx.globalAlpha = al;
ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
ctx.drawImage(faces[i], -w / 2, -h / 2, w, h);
ctx.restore();
}
/* the three cards, last, as the page paints them: springing out of the screen's plane, then drifting */
if (B) {
const sc0 = lerp(C[0], C[2], 0.5), still = this._still(), lt = this._lifeT || 0;
const rest = z.cards.every((e) => e >= 1);
if (rest && !still) this._life = Math.max(this._life, 1);
REPORT_3D_CARDS.forEach((k, j) => {
const e = z.cards[j];
if (!(e > 0)) return;
/* (the drift, which the stage's perspective shows a little larger for a card nearer the eye) */
const ph = rest && !still ? (lt / DRIFT_S[k]) % 1 : 0, dr = ph < 0.5 ? this._cssEase(ph * 2) : this._cssEase(2 - ph * 2);
const b = drawn[k] = box(k, -DRIFT * REPORT_3D.mag[k] * dr * g);
ctx.save();
if (e < 1) {
const o = this._repEase(e), cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2, k2 = 0.5 + 0.5 * o;
const px = sc0[0] + (cx - sc0[0]) * o, py = sc0[1] + (cy - sc0[1]) * o;
ctx.globalAlpha = za * Math.min(1, e * 3);
ctx.translate(px, py); ctx.scale(k2, k2);
ctx.drawImage(B[k], -b[2] / 2, -b[3] / 2, b[2], b[3]);
} else {
ctx.globalAlpha = za;
ctx.drawImage(B[k], b[0], b[1], b[2], b[3]);
}
ctx.restore();
});
}
/* (what this frame drew, for the page's self-checks and the tools: the group's scale and origin, and each picture's
   box in canvas px as it stands at rest) */
if (B) this._rep3d = { g: g, ox: ox, oy: oy, a: za, boxes: drawn };
}
}

var cv = doc.querySelector('canvas[data-film]');
if (cv && cv.getContext && window.requestAnimationFrame) {
var film = new Film(cv);
film.start();
window.__inspyxFilm = film;
} else {
/* no film, no voices: the sound button goes with it */
var snd = doc.querySelector('[data-snd]');
if (snd) snd.hidden = true;
}

/* ------------------------------------------------------------------
   The time & revenue calculator (presets, sliders + steppers, close-rate
   toggle, weekly/monthly/yearly switch, week-split bar, honest payback)
   ------------------------------------------------------------------ */
(function () {
var box = doc.querySelector('[data-calc]');
if (!box) return;
/* The starting numbers are low on purpose (Moises, 2026-11-12): the visitor raises them to their own. */
var PRESETS = {
  starter: { insp: 3, hrs: 1, calls: 1, fee: 400 },
  solo: { insp: 6, hrs: 1.5, calls: 3, fee: 450 },
  busy: { insp: 10, hrs: 1.5, calls: 5, fee: 500 },
  firm: { insp: 15, hrs: 1.5, calls: 8, fee: 525 }
};
var v = { insp: 3, hrs: 1, calls: 1, fee: 400 };
var rate = 0.5;
var period = 'week';
var lim = { insp: [1, 20, 1], hrs: [0.5, 8, 0.5], calls: [0, 40, 1], fee: [150, 1500, 25] };
var FOUNDING_PLUS_MIA = 79.90;
var FOUNDING_ONLY = 54.95;
var fmtNum = function (n) {
  var r = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return r.toLocaleString('en-US');
};
var fmtHrs = function (n) {
  var r = Math.round(n * 10) / 10;
  return String(r);
};
var fmtMoney = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
var put = function (k, t) { var el = box.querySelector('[data-v="' + k + '"]'); if (el && el.textContent !== t) el.textContent = t; };
var syncPreset = function () {
  var btns = box.querySelectorAll('[data-preset]');
  for (var i = 0; i < btns.length; i++) {
    var p = PRESETS[btns[i].getAttribute('data-preset')];
    var on = !!(p && p.insp === v.insp && p.hrs === v.hrs && p.calls === v.calls && p.fee === v.fee);
    btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
  }
};
var render = function () {
  var hrsW = v.insp * v.hrs;
  var hrsM = hrsW * 52 / 12;
  var hrsY = hrsW * 52;
  var revW = v.calls * rate * v.fee;
  var revM = v.calls * (52 / 12) * rate * v.fee;
  var revY = v.calls * 52 * rate * v.fee;

  put('insp', v.insp + ' / wk');
  put('hrs', fmtHrs(v.hrs) + (v.hrs === 1 ? ' hr' : ' hrs'));
  put('calls', v.calls + ' / wk');
  put('fee', '$' + v.fee.toLocaleString('en-US'));

  var rateWord = rate === 0.25 ? '1 in 4 (25%)' : rate === 1 ? 'Every call (100%)' : 'Half (50%)';
  var ratePhrase = rate === 0.25 ? '1 in 4 missed calls' : rate === 1 ? 'every missed call' : 'half of missed calls';
  put('rateLabel', rateWord);

  var shownHrs = period === 'year' ? hrsY : period === 'month' ? hrsM : hrsW;
  var shownHrsNum = shownHrs >= 10 ? Math.round(shownHrs) : Math.round(shownHrs * 10) / 10;
  var shownRev = period === 'year' ? revY : period === 'month' ? revM : revW;
  var slash = period === 'year' ? '/ yr' : period === 'month' ? '/ mo' : '/ wk';

  put('hoursNum', fmtNum(shownHrs));
  put('hoursUnit', shownHrsNum === 1 ? 'hr' : 'hrs');
  put('periodSlash', slash);
  put('periodSlash2', slash);

  var workdays = Math.round(hrsY / 8);
  var wdText = workdays === 1 ? '1 workday' : workdays.toLocaleString('en-US') + ' workdays';
  if (period === 'year') {
    var weeks = Math.round((hrsY / 40) * 10) / 10;
    put('hoursSub', wdText + ' · ' + weeks + (weeks === 1 ? ' full workweek' : ' full workweeks'));
  } else if (period === 'month') {
    put('hoursSub', fmtNum(hrsW) + ' hrs/wk · ' + fmtNum(hrsY) + ' hrs a year');
  } else {
    put('hoursSub', fmtNum(hrsY) + ' hrs a year · ' + wdText);
  }

  put('revNum', fmtMoney(shownRev));
  if (v.calls === 0) {
    put('revSub', 'No missed calls entered');
  } else if (period === 'year') {
    var jobsYr = Math.round(v.calls * 52 * rate);
    put('revSub', fmtMoney(revM) + '/mo · ~' + jobsYr.toLocaleString('en-US') + (jobsYr === 1 ? ' job/yr' : ' jobs/yr'));
  } else if (period === 'month') {
    put('revSub', fmtMoney(revW) + '/wk · ' + fmtMoney(revY) + '/yr');
  } else {
    put('revSub', fmtMoney(revM) + '/mo · ' + fmtMoney(revY) + '/yr');
  }

  var siteW = v.insp * 2.5;
  var deskPct = Math.round((hrsW / (siteW + hrsW)) * 100);
  var sitePct = 100 - deskPct;
  put('deskShare', deskPct + '% writing reports');
  put('siteHrs', fmtHrs(siteW) + ' hrs');
  put('deskHrs', fmtHrs(hrsW) + (hrsW === 1 ? ' hr' : ' hrs'));
  var bar = box.querySelector('[data-bar]');
  if (bar) {
    bar.style.setProperty('--site-pct', sitePct + '%');
    bar.style.setProperty('--desk-pct', deskPct + '%');
  }

  if (v.calls > 0) {
    var months = Math.round((v.fee / FOUNDING_PLUS_MIA) * 10) / 10;
    var mLabel = months === 1 ? '1 month' : months + ' months';
    put('payback', '1 booked call (' + fmtMoney(v.fee) + ') covers ' + mLabel + ' of Gablewalk Founding + Mia ($79.90/mo).');
  } else {
    var perHr = (FOUNDING_ONLY / hrsM).toFixed(2);
    put('payback', 'At $54.95/mo (Founding), getting back ' + fmtHrs(hrsW) + (hrsW === 1 ? ' hr' : ' hrs') + '/week works out to ~$' + perHr + ' per report hour.');
  }

  put('estNote', 'Built from your own numbers, counting ' + ratePhrase + ' as booked. We\'ll measure your real report time with you once you start.');

  var ranges = box.querySelectorAll('[data-range]');
  for (var r = 0; r < ranges.length; r++) {
    var rk = ranges[r].getAttribute('data-range');
    if (!lim[rk]) continue;
    ranges[r].value = String(v[rk]);
    var pct = ((v[rk] - lim[rk][0]) / (lim[rk][1] - lim[rk][0])) * 100;
    ranges[r].style.setProperty('--pct', pct.toFixed(1) + '%');
  }
  var btns = box.querySelectorAll('[data-step]');
  for (var i = 0; i < btns.length; i++) {
    var k = btns[i].getAttribute('data-step'), d = parseFloat(btns[i].getAttribute('data-d'));
    btns[i].disabled = d < 0 ? v[k] <= lim[k][0] : v[k] >= lim[k][1];
  }
  var rBtns = box.querySelectorAll('[data-rate]');
  for (var j = 0; j < rBtns.length; j++) {
    rBtns[j].setAttribute('aria-pressed', parseFloat(rBtns[j].getAttribute('data-rate')) === rate ? 'true' : 'false');
  }
  var pBtns = box.querySelectorAll('[data-period]');
  for (var m = 0; m < pBtns.length; m++) {
    pBtns[m].setAttribute('aria-pressed', pBtns[m].getAttribute('data-period') === period ? 'true' : 'false');
  }
  syncPreset();
};

box.addEventListener('click', function (e) {
  var t = e.target;
  if (!t || !t.closest) return;
  var stepBtn = t.closest('[data-step]');
  if (stepBtn && !stepBtn.disabled) {
    var k = stepBtn.getAttribute('data-step'), d = parseFloat(stepBtn.getAttribute('data-d'));
    if (lim[k]) {
      v[k] = Math.round(Math.min(lim[k][1], Math.max(lim[k][0], v[k] + d * lim[k][2])) * 10) / 10;
      render();
    }
    return;
  }
  var preBtn = t.closest('[data-preset]');
  if (preBtn) {
    var p = PRESETS[preBtn.getAttribute('data-preset')];
    if (p) {
      v.insp = p.insp; v.hrs = p.hrs; v.calls = p.calls; v.fee = p.fee;
      render();
    }
    return;
  }
  var rateBtn = t.closest('[data-rate]');
  if (rateBtn) {
    var nr = parseFloat(rateBtn.getAttribute('data-rate'));
    if (nr === 0.25 || nr === 0.5 || nr === 1) { rate = nr; render(); }
    return;
  }
  var perBtn = t.closest('[data-period]');
  if (perBtn) {
    var np = perBtn.getAttribute('data-period');
    if (np === 'week' || np === 'month' || np === 'year') { period = np; render(); }
  }
});

box.addEventListener('input', function (e) {
  var el = e.target;
  if (!el || !el.hasAttribute('data-range')) return;
  var k = el.getAttribute('data-range');
  if (!lim[k]) return;
  var val = parseFloat(el.value);
  if (!isFinite(val)) return;
  v[k] = Math.round(Math.min(lim[k][1], Math.max(lim[k][0], val)) * 10) / 10;
  render();
});

render();
})();

/* ------------------------------------------------------------------
   The waitlist form. It saves to Inspyx's own database (Supabase):
   join_waitlist() takes the email and the two answers and gives back
   "ok", "invalid" or "busy". The key below is the public one that is
   meant to sit in a web page.
   ------------------------------------------------------------------ */
(function () {
var form = doc.querySelector('[data-join]');
if (!form) return;
var API = 'https://btxlrfvqifnrnxffohsz.supabase.co/rest/v1/rpc/join_waitlist';
var KEY = 'sb_publishable_iFfCyDj7e5cnTsWC7aDO8Q_BD5bG_io';
/* the words for a busy moment and a failed send are written on the form in index.html */
var MSG = {
busy: form.getAttribute('data-msg-busy') || '',
fail: form.getAttribute('data-msg-fail') || '',
wait: form.getAttribute('data-label-busy') || ''
};
var email = form.querySelector('input[type=email]');
var err = form.querySelector('.err');
var fail = form.querySelector('[data-fail]');
var btn = form.querySelector('[data-submit]');
var done = doc.querySelector('[data-joined]');
var label = btn ? btn.textContent : '';
var picked = { who: '', uses: '' };
var busy = false;

form.addEventListener('click', function (e) {
var b = e.target && e.target.closest ? e.target.closest('[data-pick]') : null;
if (!b) return;
var k = b.getAttribute('data-pick'), val = b.getAttribute('data-val');
picked[k] = picked[k] === val ? '' : val;
var all = form.querySelectorAll('[data-pick="' + k + '"]');
for (var i = 0; i < all.length; i++) all[i].setAttribute('aria-pressed', all[i].getAttribute('data-val') === picked[k] ? 'true' : 'false');
});

var showErr = function (on) {
if (err) err.hidden = !on;
if (email) { if (on) email.setAttribute('aria-invalid', 'true'); else email.removeAttribute('aria-invalid'); }
};
var showFail = function (text) {
if (!fail) return;
fail.textContent = text || '';
fail.hidden = !text;
};
var setBusy = function (on) {
busy = on;
if (!btn) return;
btn.disabled = on;
btn.textContent = on && MSG.wait ? MSG.wait : label;
};
var finish = function () {
form.hidden = true;
if (done) { done.hidden = false; try { done.focus({ preventScroll: true }); } catch (e) { done.focus(); } }
};
if (email) email.addEventListener('input', function () { showErr(false); showFail(''); });

/* which page, and which ad or link, brought them here (no cookies) */
var source = function () {
var out = [];
try {
var q = new URLSearchParams(location.search), keys = ['utm_source', 'utm_medium', 'utm_campaign', 'ref'];
for (var i = 0; i < keys.length; i++) { var s = q.get(keys[i]); if (s) out.push(keys[i].replace('utm_', '') + '=' + s.slice(0, 40)); }
} catch (e) { /* older browsers: no source */ }
return out.join(' ').slice(0, 160);
};

form.addEventListener('submit', function (e) {
e.preventDefault();
if (busy) return;
var value = ((email && email.value) || '').trim();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) || value.length > 160) { showErr(true); if (email) email.focus(); return; }
showErr(false); showFail('');
/* a hidden field people never see; whatever fills it in is not a person */
var trap = form.querySelector('input[name="website"]');
if (trap && trap.value) { finish(); return; }
/* a preview copy of the page (the form is marked data-preview) shows the result and sends nothing */
if (form.hasAttribute('data-preview')) { finish(); return; }
setBusy(true);
var ctl = window.AbortController ? new AbortController() : null;
var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
fetch(API, {
method: 'POST',
headers: { 'Content-Type': 'application/json', 'apikey': KEY, 'Authorization': 'Bearer ' + KEY },
body: JSON.stringify({ p_email: value, p_who: picked.who, p_uses: picked.uses, p_page: (location.host + location.pathname).slice(0, 120), p_source: source() }),
signal: ctl ? ctl.signal : undefined
}).then(function (r) {
return r.ok ? r.json() : Promise.reject(new Error('http ' + r.status));
}).then(function (answer) {
clearTimeout(timer); setBusy(false);
if (answer === 'ok') finish();
else if (answer === 'invalid') { showErr(true); if (email) email.focus(); }
else if (answer === 'busy') showFail(MSG.busy);
else showFail(MSG.fail);
}).catch(function () {
clearTimeout(timer); setBusy(false);
showFail(MSG.fail);
});
});
})();

/* The first screen's promise is read where it is seen. On a phone it stands above the two buttons, as in the page's
   source; on a wide screen the stylesheet shows it under them. A screen reader reads the source's order, so on a wide
   screen the promise is put after the row of buttons, and back before it when the layout turns narrow. It is not a
   control, so the keyboard's order is the same either way, and the stylesheet places it the same either way. */
(function () {
var p = doc.querySelector('.hero-in > .promise'), row = doc.querySelector('.hero-in > .cta');
if (!p || !row || !window.matchMedia) return;
var wide = window.matchMedia(WIDE_Q);
function place() {
if (wide.matches) { if (row.nextElementSibling !== p) row.parentNode.insertBefore(p, row.nextSibling); }
else if (p.nextElementSibling !== row) row.parentNode.insertBefore(p, row);
}
place();
if (wide.addEventListener) wide.addEventListener('change', place); else if (wide.addListener) wide.addListener(place);
})();

/* The report's product shot under the film: --p runs 0 to 1 as it scrolls into view, and the stylesheet
   turns the phone toward the reader by it. With "reduce motion" on it is left alone, at its resting pose. */
(function () {
var shot = doc.querySelector('[data-shot]');
if (!shot || !window.requestAnimationFrame) return;
if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
var asked = false;
function turn() {
asked = false;
var r = shot.getBoundingClientRect(), vh = window.innerHeight || 1;
var p = (vh - r.top) / (vh * 0.62 + r.height * 0.3);
shot.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3));
}
function ask() { if (!asked) { asked = true; window.requestAnimationFrame(turn); } }
window.addEventListener('scroll', ask, { passive: true });
window.addEventListener('resize', ask);
turn();
// a mouse over the stage leans the scene a little toward it (never on touch screens, where a finger is scrolling)
if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
shot.addEventListener('pointermove', function (e) {
if (e.pointerType && e.pointerType !== 'mouse') return;
var r = shot.getBoundingClientRect();
if (!r.width || !r.height) return;
shot.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
shot.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
});
shot.addEventListener('pointerleave', function () {
shot.style.setProperty('--mx', '0');
shot.style.setProperty('--my', '0');
});
})();

})();
