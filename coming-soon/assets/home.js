/* The Gablewalk home page: the scroll film, the calculator and the waitlist form.
   Plain JavaScript, no libraries. The words all live in index.html.
   The film is a run of pictures for each shot (assets/film/config.js says which, how many, and where the phone, the
   tablet and the rest stand in them), drawn on one canvas as the page scrolls; the cards over it are page elements. */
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
/* The attic on a wide screen: at most this many times its phone size; the room carried on to a depth of 24 to 32 (a
   phone's stops at 12, its own edges), as deep as its slopes and floor need to pass ATTIC_REACH units outside both
   edges of the window (see _atticFar), with two more pairs of rafters (ATTIC_KS_WIDE) passing near the camera. */
var ATTIC_WIDE_MAX = 2.4, ATTIC_FAR_WIDE = [24, 32], ATTIC_REACH = 12, ATTIC_KS_WIDE = [14, 22];
var FLASH_BIG_PX = 2e6, FLASH_BIG = 0.85;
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
/* the live scenes (tools/scenes): which shot's picture holds each one's device. Mia's marks are px into her stretch:
   the camera arrives at the cab's phone by the first and holds there */
var LIVE_SHOT = { 1: 'cab', 2: 'desk', 3: 'attic', 4: 'evening' }, CALL_LIVE = [1000, 1250, 1500], TALK_LIVE = [0.02, 0.5, 0.81], TALK_AWAY_PX = 400;
/* the report's marks, px into the last scene */
var REP_LIVE = [800, 1150, 1500];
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
try { if (/[?&]act=none\b/.test(location.search)) DOOR_ACT = false; else if (/[?&]act=door\b/.test(location.search)) DOOR_ACT = true; } catch (e) { /* no address to read */ }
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
/* What moves by itself in the picture is drawn at its own pace, on a beat of this many ms counted on the film's clock
   from its zero: it is drawn when the clock enters a new beat. 1 is slow life (clouds, treetops, stars: a tenth of a
   pixel a frame), 2 quick life (a voice's bars, a ringing phone, dust in a beam). The beat is the clock's own, not
   counted from the last frame drawn, so a stretch drawn at every frame (a scroll, a moment, the man's walk) leaves
   the beat where it was and the film afterwards draws the very frames it would have drawn without it. 100 and 33.3
   ms give the 10 and 30 frames a second the old pace gave at 60 frames a second, and never more. (A reading a hair
   under a beat's start, as a tool's clock summed in steps of 1/30 s gives, counts as on it, so a steady step draws
   on a steady rhythm.) */
var LIFE = [0, 100, 100 / 3];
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
/* After Stripe's checkout the page shows one message and nothing else runs. */
if (doc.documentElement.hasAttribute('data-billing')) return;
/* The way into the attic: 'vent' flies the camera in through the garage's gable vent as the page is scrolled (see
   _wayIn); 'cut' is the cut through the attic's own dark above, kept as the fall-back. With "reduce motion" on, the
   cut is always what shows: no change of scene is ever shown in motion there. The address can ask for either with
   ?in=vent or ?in=cut, so the two can be compared on a phone. */
var WAY_IN = 'vent';
try { var inQ = /[?&]in=(vent|cut)\b/.exec(location.search); if (inQ) WAY_IN = inQ[1]; } catch (e) { /* no address to read */ }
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
/* The app on the glass: the screen's width in px where the sharp one starts to come in and where it is whole; half the
   inspector's box (of the picture) where a shot names him by one point; which point of the story is on which device. */
var SCREEN_FROM = 60, SCREEN_FULL = 72, SCREEN_LIT = 0.95, MAN_HALF = [0.05, 0.11];
/* Cards under a device on a phone: the gap to its screen, the smallest they are drawn, a request with its reply. */
var UNDER_GAP = 18, SMALL_CARD = 0.74, DESK_PAIR = 178;
/* Frames: the part of an interval a pair is blended across, the rest before the picture settles, how long a frame takes. */
/* The photo inside the attic's captures: its top and foot, and the pipe, as parts of their height. */
/* A change of shot: how long it takes, ms, the share of it (in its middle) in which the two pictures lie over one
   another, and how much the leaving one grows. */
/* The room two small cards take under a phone's screen, px. */
var DUSK_MS = 240;
var STACK_ROOM = 118, FOLD_H = 700, FOLDS = { cab: 1, desk: 2 };
var DISSOLVE_MS = 360, MIX = 0.5, GROW = 0.04;
var PHOTO_AREA = [0.138, 0.738, 0.4];
var RAISE_S = 0.25;
var FEATHER = 0.14, FLUSH = 0.003;
var BLEND = [0.3, 0.7], REST_MS = 80, SETTLE_S = 0.16;
var DEVICE_POINT = { phone: 'phone', tablet: 'tablet', tabletMid: 'tablet', screen: 'tablet', hand: 'attic' };
var NEAR_K = 1.9, NEAR_V = 100000, NEAR_ROW = 0.6, MAILBOX = [0.08, 40], POST = [0.45, 28];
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
var CARD_WALK = { 1: 'desk', 2: 'vent', 3: 'out' }, CARD_OUT_PX = 200;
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
this._lvInit();
/* the attic's photo and its copy in the "filed" card: two small canvases (see _photoPic) */
this._photo = { cv: doc.createElement('canvas'), th: doc.createElement('canvas'), base: doc.createElement('canvas'), key: '', tkey: '', bkey: '' };
/* the film's cards, as page elements over the canvas */
this._cards = new PageCards(this, this._box, this._say, this._filed);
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

_done(more) {
if (this._resting && !this._moving && !this._picsWaiting() && !(this._lv && this._lv.all.some((x) => x.busy()))) { const w = this._resting; this._resting = null; for (let i = 0; i < w.length; i++) w[i](); }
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
const O = this._shotsKept || (this._shotsKept = {}), now = (this._now || 0) / 1000;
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
/* the film's clock: how far it has moved on since the last frame, and whether things play or simply land (see _tick).
   A visitor's frame counts for 50 ms at most; a recorder's step counts in full. */
const first = this._now == null, gapMs = first ? 0 : now - this._now, vh = window.innerHeight || 800;
if (gapMs > 0) this._ticked = true;
const held = this._mode === 'hold' || (this._mode === 'live' && (!this._ticked || this._same >= 2));
const stale = first || gapMs < 0 || (this._mode !== 'step' && gapMs > 400);
const settle = this._settle === true;
const fs = this._filmScroll(st, now, first || stale || held || settle || this._still(), gapMs, vh);
const jumped = this._lastFs != null && Math.abs(fs - this._lastFs) > 0.8 * vh;
this._settle = false;
this._held = held; this._vh = vh;
this._snap = this._still() || held || stale || jumped || settle;
this._dt = this._snap ? 0 : (this._mode === 'step' ? gapMs : Math.min(gapMs, 50)) / 1000;
/* how fast the page is scrolling, in px a second, evened out over about 80 ms; and over this frame alone */
this._speedNow = this._snap || !(gapMs > 0) ? 0 : (fs - this._lastFs) / (gapMs / 1000);
if (this._snap) this._speed = 0;
else if (gapMs > 0) this._speed = (this._speed || 0) + ((fs - this._lastFs) / (gapMs / 1000) - (this._speed || 0)) * (1 - Math.exp(-gapMs / 80));
/* The film's life time (_lifeT, s): the cards' slow drift runs on it for 8 s after the last scroll, touch or pointer
   move, slows to a stop over the next 2 s, then stands, so a page left alone ends still and draws nothing. */
const stirred = !!this._stir && !(this._lifeA > 0);
if (first || this._stir || st !== this._lastSt) { this._stir = false; this._stirAt = now; }
const ebb = Math.min(1, Math.max(0, ((now - this._stirAt) / 1000 - 8) / 2));
this._lifeA = this._still() ? 0 : 1 - ebb * ebb * (3 - 2 * ebb);
this._lifeT = (this._lifeT || 0) + this._lifeA * this._dt;
this._now = now; this._lastSt = st; this._lastFs = fs;
this._layout(y0, st, now);
/* nothing to draw once the story has scrolled away: the loop stops here, and wake starts it again */
const off = st > this._end;
if (off !== this._isOff) { if (!off) { this._snap = true; this._dt = 0; } this._isOff = off; this._box.classList.toggle('off', off); }
this._bars(st);
this._hintAt(st);
this._heroFade(st);
this._sndStep(now);
if (off) { const stale = this._picsNew; this._lvStep(st, gapMs, true); if (this._picsNew && !stale) { this._picsNew = false; this._lvStale = true; } if (this._vo) this._voiceStep(now, st); this._night(false); this._wait(4, false); this._wait(2, false); this._wait(3, false); this._moving = false; this._cards.begin(null); this._cards.end(); return this._done(false); }
const W = cv.clientWidth, Hc = cv.clientHeight;
if (!W || !Hc) return this._done(true);
/* On a phone the canvas is as tall as the screen with the browser's bars tucked away; the cards are composed for
   the shorter screen you see first. The picture covers the whole canvas. */
const H = this._isWide ? Hc : Math.min(Hc, this._Hs || Hc);
const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
if (st > 0) this._lvLoad();
this._lvStep(fs, gapMs, false, settle);
/* (a scene that ended while the film was off the screen: its picture is painted now) */
if (this._lvStale) { this._lvStale = false; this._picsNew = true; }
if (this._vo) this._voiceStep(now, st);
const talk = this._talkU, desk = this._deskU, call = this._callU;
const hk = Math.max(-120, Math.round(this._heroY));
/* Draw on need: while the page scrolls, a moment plays, the size changes or a picture arrives; what only moves by
   itself (this._life) at its own slower pace. */
const changed = resized || settle || stirred || !!this._picsNew || st !== this._drawnSt || fs !== this._drawnFs || po !== this._drawnPo || hk !== this._lastHk || Math.abs(T - this._lastT) >= 0.0004 || Math.abs(talk - this._lastTalk) >= 0.0004 || Math.abs(desk - this._lastDesk) >= 0.0004 || Math.abs(call - this._lastCall) >= 0.0004;
const alive = !still && this._life > 0 && Math.floor(now / LIFE[this._life] + 1e-6) !== Math.floor(this._lastDraw / LIFE[this._life] + 1e-6);
if (!changed && !(this._moving && gapMs > 0) && !alive && !(this._vBusy && gapMs > 0)) return this._done(true);
this._drawnSt = st; this._drawnFs = fs; this._drawnPo = po; this._lastT = T; this._lastTalk = talk; this._lastDesk = desk; this._lastCall = call; this._lastDraw = now; this._lastHk = hk;
this._Hc = Hc;
this._picsNew = false;
this._draw(this._ctx, W, H, dpr, T, still ? 0 : now / 1000);
if (this._gliding || this._ptrMoving) this._moving = true;
this._cards.end();
this._bars(st);
this._night(!!this._nightWant);
this._wait(4, !!this._eveWait);
this._wait(2, !!this._deskWait);
this._wait(3, !!this._spexWait);
return this._done(true);
}

_shed(n) { return this._isWide && !!this._bud && this._bud.s >= n; }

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
const n = parseInt(sec.getAttribute('data-scene'), 10), h = (el.classList.contains('fold') || el.classList.contains('lv-head')) && el._fullH ? el._fullH : (el._fullH = el.offsetHeight);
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
const vp = W && H ? this._ventPoint(W, Hc) : null;
this._ventPlace = vp ? [r.left + vp[0], r.top + vp[1]] : [0, hs * 0.67];
let outAt = null;
for (let i = 0; i < this._geo.length; i++) {
const g = this._geo[i], at = (wide ? CARD_AT_WIDE : CARD_AT)[g.n];
if (!at) { g.at = null; continue; }
/* (clear: where the first screen's words have left the screen, in px of this scene's way up it) */
const q = { h: hs, end: g.end, off: g.off, ch: g.ch, stick: g.stick, vent: this._ventPlace[1], clear: this._heroEnd != null ? (wide ? this._heroGone() : this._heroEnd) - g.top + hs : 0 };
let pin = typeof at.in === 'function' ? at.in(q) : [at.in[0] * hs, at.in[1] * hs];
let pout = typeof at.out === 'function' ? at.out(q) : [g.end + at.out[0] * hs, g.end + at.out[1] * hs];
/* (the film's three scenes keep their card whole for as long as their own cards are up to be read: it steps back only
   as the walk to the next scene begins, where the next shot starts) */
const walk = this._film && this._shots().find((s) => s.id === CARD_WALK[g.n]), from = walk ? this._posOf(walk.from) : Infinity;
if (isFinite(from)) { const e = from + hs - g.top; pout = [e, e + CARD_OUT_PX]; }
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
this._FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
/* The pictures: which shots there are, how many frames each has, and where things stand in them
   (assets/film/config.js). Without it the canvas stays clear and the first still under it shows. */
this._film = window.__gwFilm || null;
this._pics = new Map(); this._loading = 0; this._shotNow = null; this._paintWas = null; this._fade = null;
const c = navigator.connection;
this._save = !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
window.addEventListener('load', () => { this._picsNew = true; this.wake(); });
}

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

/* A round light bitmap laid on at (x, y), radius r, strength a (in the drawing's own units and blending). */
_glow(ctx, bmp, x, y, r, a) {
if (!(a > 0)) return;
const ga = ctx.globalAlpha;
ctx.globalAlpha = ga * Math.min(1, a);
ctx.drawImage(bmp, x - r, y - r, 2 * r, 2 * r);
ctx.globalAlpha = ga;
}

_screen(ctx) { const d = this._dpr; ctx.setTransform(d, 0, 0, d, 0, 0); }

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

_poly(ctx, pts) {
ctx.beginPath();
ctx.moveTo(pts[0][0], pts[0][1]);
for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
ctx.closePath();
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

_draw(ctx, W, H, dpr, T, t) {
this._W = W; this._Hh = H; this._dpr = dpr;
/* one more frame drawn; whatever is still on its way sets this._moving again while it is drawn */
this._fc = (this._fc || 0) + 1; this._moving = false; this._life = 0; this._deskWait = false;
this._callUpWas = !!this._callUp; this._callUp = false;
this._deskUpWas = !!this._deskUp; this._deskUp = false; this._spexWait = false;
this._cards.begin(ctx); this._talkStrings = [];
const Hc = this._Hc || H, still = this._still();
const cl = (x) => Math.min(1, Math.max(0, x));
this._ramp = (a, b, x) => cl((x - a) / (b - a));
this._ease = (x) => x * x * (3 - 2 * x);
this._screen(ctx);
ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
if (!this._film) { ctx.clearRect(0, 0, W, Hc); return; }
let now = this._shotAt(this._camStep(this._lastFs));
/* (a shot none of whose pictures is in yet: its own are asked for, and the last painted shot stays up until one
   of them is there, so the canvas is never cleared to nothing) */
const had = this._paintWas;
if (now && had && had.shot !== now.shot && !this._near(now.shot, Math.round(now.u))) { this._load(now.shot); now = { shot: had.shot, u: had.u }; }
ctx.clearRect(0, 0, W, Hc);
this._quad = null;
if (!now) return;
/* (at the night's end, "last 2": the truck pulls away on the clock, in its own run of pictures) */
const gone = this._shots().find((s) => s.id === 'leave'), D = this._driveNow;
if (now.shot.id === 'evening' && gone && D && (D.lights > 0 || D.u > 0 || D.gone)) now = { shot: gone, u: (D.gone ? 1 : D.u) * (this._count(gone) - 1) };
const clipT = now.shot === gone && D ? D.t : null;
const inAttic = now.shot.id === 'attic';
this._coverOf = now.shot.id;
if (inAttic) now.u = this._atticState == null ? 0 : this._atticState;
else now.u = this._stand(now.shot, now.u);
this._alignDown(now.shot, W, Hc);
this._shotNow = now;
/* the pictures of this shot, and of the next once the visitor is near it; before the page has loaded, at the top,
   only the first still */
const all = this._shots(), i = all.indexOf(now.shot);
if (doc.readyState === 'complete' || this._lastSt > 0) {
this._load(now.shot);
const next = all[i + 1];
if (next && (!next.from || this._posOf(next.from) - this._lastFs < 1.2 * this._vh)) this._load(next);
} else this._pic(this._url(now.shot, this._stillOnly() ? this._stillOf(now.shot) : Math.round(now.u)));
/* (a change of shot is crossed over 0.3 s; shots that share their end pictures show nothing of it) */
const was = this._paintWas;
/* (back to the scene it is still leaving, before the new one has shown: no dissolve, it never left) */
if (was && was.shot !== now.shot && this._fade && this._fade.shot === now.shot && this._now - this._fade.t0 < DISSOLVE_MS * (0.5 - MIX / 2)) this._fade = null;
else if (was && was.shot !== now.shot && !this._snap) this._fade = now.shot === gone && this._clip(gone) ? null : { shot: was.shot, u: was.u, t0: this._now, scr: this._grabScreen() };
/* (between the walk out and the evening only the walk's last picture lies on the evening's: left from a flick, the
   walk is shown at its end; gone back into far from its end, it is simply there) */
if (this._fade && this._fade.shot.id === 'out' && now.shot.id === 'evening') this._fade.u = this._count(this._fade.shot) - 1;
if (this._fade && this._fade.shot.id === 'evening' && now.shot.id === 'out' && now.u < this._count(now.shot) - 1.2) this._fade = null;
this._placed = [];
this._paint(ctx, W, Hc, now.shot, now.u, 1);
this._paintClip(ctx, now.shot, this._placed[this._placed.length - 1], clipT);
/* (the truck pulls away on its own clock, whenever the evening has got: the sky the visitor saw gives way to the
   drive's night while its lights come on, before the truck moves: the same view, and back again) */
if (was && gone && was.shot !== now.shot && (was.shot === gone || now.shot === gone) && !this._snap) this._dusk = { shot: was.shot, u: was.u, t0: this._now };
if (this._dusk) {
const a = 1 - (this._now - this._dusk.t0) / DUSK_MS;
/* (only while the truck stands, or has gone: under way it would be seen twice) */
if (a > 0 && !this._snap && this._dusk.shot !== now.shot && !(D && D.u > 0.005 && !D.gone)) { const p = this._placed; this._placed = null; this._paint(ctx, W, Hc, this._dusk.shot, this._dusk.u, this._ease(a)); this._placed = p; this._moving = true; }
else this._dusk = null;
}
this._quad = this._quadBlend(now.shot, this._placed);
this._rectNow = this._placed[0] || null;
this._placed = null;
this._leaveNow = null;
let shotIn = 1;
if (this._fade) {
/* A quick film dissolve, on the clock, so the page is never at rest inside one: the leaving scene softens and grows a
   little, gives way in the middle MIX of the time, and the new scene's live screen comes only once it has gone. */
const p = (this._now - this._fade.t0) / DISSOLVE_MS;
if (p < 1 && !this._snap) {
const to = 0.5 + MIX / 2, a = this._ease(cl((to - p) / MIX));
if (a > 0.004) this._paintLeaving(ctx, W, Hc, this._fade, now, cl(p / to), a);
this._moving = true; shotIn = cl((p - to) / (1 - to));
}
else this._fade = null;
}
this._paintWas = now;
this._fold(now.shot);
/* (wide: a light mist behind the first screen's words, gone as they are) */
if (this._isWide && this._frH && now.shot.id === 'street') {
const m = 0.78 * (1 - cl(this._lastFs / 320)), x = this._frH[0];
if (m > 0.004) {
const g = ctx.createLinearGradient(0, 0, x + 320, 0), c = (a) => 'rgba(233,241,248,' + (m * a).toFixed(3) + ')';
g.addColorStop(0, c(1)); g.addColorStop(0.4, c(0.85)); g.addColorStop(0.6, c(0.6)); g.addColorStop(0.8, c(0.22)); g.addColorStop(1, c(0));
ctx.fillStyle = g; ctx.fillRect(0, 0, x + 320, Hc);
}
}
/* past the film's end, while the page's white sheet rises over it, the night goes on deepening */
const q5 = T >= 5 ? this._underSheet() : 0;
if (q5 > 0) { ctx.fillStyle = 'rgba(6,9,28,' + (0.3 * q5).toFixed(3) + ')'; ctx.fillRect(0, 0, W, Hc); }
/* (the way in through the vent starts in daylight on the street: the page goes dark only past its middle) */
this._nightWant = !!now.shot.night && (now.shot.id !== 'vent' || now.u > (this._count(now.shot) - 1) * 0.55);
this._eveWait = !still && !this._isWide && inAttic;
/* (what lies beyond the picture's edges takes its colours: the phone's ground under the film, the lid over it) */
const rgb = (name) => { const v = !this._isWide && this._val(now.shot, name, now.u); return v ? 'rgb(' + v.map(Math.round).join(', ') + ')' : now.shot[name] || ''; };
this._topCol = rgb('top'); this._groundCol = rgb('ground');
/* (a picture that stands lower ends in a higher row of itself: its foot runs into the ground's colour) */
if (this._down && this._down[now.shot.id] != null && this._groundCol) {
const g = ctx.createLinearGradient(0, Hc - 56, 0, Hc - 4), c = this._groundCol;
g.addColorStop(0, c.replace('rgb(', 'rgba(').replace(')', ', 0)')); g.addColorStop(1, c);
ctx.fillStyle = g; ctx.fillRect(0, Hc - 56, W, 56);
}
/* (as the page opens the phone's sky runs up into the named blue, which Safari's bar has taken) */
const head = this._isWide || now.shot.id !== 'street' ? 0 : 1 - cl(this._lastFs / 320);
if (head > 0.004) {
const g = ctx.createLinearGradient(0, 0, 0, 90);
g.addColorStop(0, 'rgba(148,178,203,' + head.toFixed(3) + ')'); g.addColorStop(0.25, 'rgba(148,178,203,' + (0.8 * head).toFixed(3) + ')'); g.addColorStop(1, 'rgba(148,178,203,0)');
ctx.fillStyle = g; ctx.fillRect(0, 0, W, 90);
}
this._sizes(W, H);
this._covered = {}; this._booked = !!this._lv && this._lv.of(1).tablet() === 2; this._tabletN = this._lv ? this._lv.of(2).tablet() : 1; this._markNow = 0;
if (inAttic || now.shot.id === 'vent') this._spex(ctx, W, H, t, T, inAttic);
this._screen(ctx);
if (!inAttic) {
/* (Mia's call is drawn until its cards are put away on the clock, which on a quick scroll is well into the next scene) */
if (!this._lvOwns(1) && T > CALL_ON && T < 3) this._reception(ctx, W, H, t, T);
if (!this._lvOwns(2) && T > 2.5 && (T < 3.56 || this._deskUpWas)) this._office(ctx, W, H, t, T);
if (T > 4.5 && !this._lvOwns(4)) this._pagesE(ctx, W, H, t, T); else { if (this._pageU) this._pageU.fill(0); this._pagesShown = false; }
}
/* (what the office and the call show, for the self-checks: nothing where they are not drawn) */
/* (the next scene's card waits while a live device is up, as it does for the office's cards) */
if (this._lv && this._lv.of(2).state !== 'off' && !this._isWide && !still) this._spexWait = true;
if (inAttic || this._lvOwns(2) || !(T > 2.5 && (T < 3.56 || this._deskUp))) { this._deskLive = []; this._deskBoxes = []; this._deskNow = null; }
/* (and the office's card waits while Mia's live phone is up) */
if (this._lv && this._lv.of(1).state !== 'off' && !this._isWide && !still) this._deskWait = true;
if (inAttic || this._lvOwns(1) || !(T > CALL_ON && T < 3)) { this._callLive = []; this._callBoxes = []; this._callNow = null; }
if (!inAttic) this._talkLive = [];
this._layScreen(T, now.shot, shotIn, 1 - 0.3 * q5);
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

/* The frame's picture, or the nearest one of its shot that is in. */
_near(shot, k) {
const n = this._count(shot);
for (let d = 0; d < n; d++) for (const j of d ? [k - d, k + d] : [k]) {
if (j < 0 || j >= n) continue;
const p = this._pics.get(this._url(shot, j));
if (p && p.ok) return { img: p.img, k: j };
}
return null;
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
const left = xa != null && this._camS != null && this._camS.lead > this._posOf([2, CAM.go]);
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
const P = cc.P, M = cc.M, ch = cc.ch, now = cc.now, stl = cc.stl, AWAY = CALL_MOMENTS.length, F = this._FONT, WT = this._callWords || [];
const s = this._sB || Math.min(1.12, W / 390), cs = s, tight = cc.tight;
this._screen(ctx);
/* the phone on the dash (its top, where the strings and Mia's cards come from), and the bottom of the eave */
const pp = this._anchor('phone'), eave = this._anchor('eave')[1], phone = { x: pp[0], y: pp[1] - 6 * s };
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
const glassTop = Fw ? this._anchor('glass')[1] : Infinity;
let yTop = Math.max(Fw ? CARD_TOP_WIDE : this._tops[1] + 14, eave + 8), yBot = Math.min(yTop + CALL_ROOMY * s, glassTop - CALL_GLASS_WIDE);
const fr = this._free(1), TP = 6.2832;
/* the anchors for the cards: the scene's scale, the camera's hand-held sway (the cards sway with the street at rest),
   and daylight (paper at its full white) */
const an = { s: s, cs: cs, t: t, sway: [-1.6 * Math.sin(t * 0.23), -0.9 * Math.sin(t * 0.31 + 1)], light: { torch: 0, flash: 0, veil: 0, lens: [W / 2, -H], day: 1 } };
const under = this._under('cab'), tallest = Math.max(hC, hP, ...box.map((b) => b.h));
if (under != null) { yTop = under; yBot = under + Math.max(tight ? tallest : CALL_ROOMY * s, tallest); }
const stack = { x: x0, y: yTop, w: widest, h: tight ? tallest : Math.max(yBot - yTop, CALL_ROOMY * s) };
const off = under != null ? { dx: 0, dy: Math.min(0, H - 6 - (yTop + stack.h)), ok: H - 6 - (yTop + stack.h) >= -4 } : this._clear(stack, this._keeps('cab'), this._area(1));
this._covered.call = !off.ok;
/* (cards under the phone hang from its foot, so no string crosses it) */
const foot = this._footOf('cab', yTop + off.dy);
if (foot) { pp[0] = foot[0]; pp[1] = foot[1]; phone.x = foot[0]; phone.y = foot[1]; }
this._booked = M[2].s != null && now >= ch.due(2, P[2].fx.booked);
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
it.p = pa[0]; it.a = pa[1]; it.x = x0 + off.dx;
it.yW = (tight || it.slot === 0 ? yTop : yBot - it.h) + off.dy;
it.y = this._place(it.key + '.y', it.want ? it.yW : it.replaced && !it.home && it.p > 0 ? (under != null ? it.yW - 12 : Fw ? CARD_TOP_WIDE : this._tops[1] - it.h - 10 * cs) : null, it.p * it.a > 0);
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
this._callBoxes.push([c.kind === 'say' ? c.box.who : c.kind === 'pill' ? (ring ? 'ring' : 'answered') : 'booked', x0 + off.dx, (slot(c) === 0 ? yTop : yBot - c.h) + off.dy, w, c.h]);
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
const S = this._camS, set = this._still() || this._snap || (!!S && S.lead >= this._posOf([2, CAM.office]) - 1 && !this._callUpWas);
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
const P = cc.P, M = cc.M, ch = cc.ch, now = cc.now, stl = cc.stl, X = cc.x, AWAY = DESK_MOMENTS.length, WT = this._deskWords || [];
const s = this._sC || Math.min(1.12, W / 390), cs = s, tight = cc.tight, TP = 6.2832;
const cl = (v) => Math.max(0, Math.min(1, v)), sm = (v) => { const q = cl(v); return q * q * (3 - 2 * q); };
this._screen(ctx);
/* the top of the tablet on the tailgate, and its middle */
const tp = this._anchor('tablet'), tc = this._anchor('tabletMid'), tab = { x: tp[0], y: tp[1] - 4 * s };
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
/* (the room is measured to the tablet where it rests, so the cards stand still as the camera moves) */
const tabRest = this._anchor('tablet', true)[1] - 4 * s;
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
/* (off the tablet's screen: the whole stack moved at once where it can be; else the calendar first, then the request
   and its reply clear of both) */
const keeps = this._keeps('desk'), area = this._area(2), under = this._under('desk');
/* (under the tablet on a phone there is room for two small cards: the request and its reply stand alone, then both
   leave and the calendar comes alone with its newest line) */
const solo = under != null;
if (solo) {
nShow = 1; hCal = headH + rowH + 8 * s;
yTop = yCal = under;
}
let wide0 = calW;
for (const b of box) wide0 = Math.max(wide0, b.w);
const still0 = { dx: 0, dy: 0, ok: true };
let offEx = solo ? still0 : this._clear({ x: cr - wide0, y: yTop, w: wide0, h: yCal + hCal - yTop }, keeps, area), offCal = offEx;
if (!offEx.ok) {
offCal = this._clear({ x: cr - calW, y: yCal, w: calW, h: hCal }, keeps, area);
const cal = { x0: cr - calW + offCal.dx, y0: yCal + offCal.dy, x1: cr + offCal.dx, y1: yCal + hCal + offCal.dy };
offEx = this._clear({ x: cr - wide0, y: yTop, w: wide0, h: exH }, keeps.concat(cal), area);
}
this._covered.desk = !(offEx.ok && offCal.ok) || (solo && yTop + exH > H - 4);
const foot = this._footOf('desk', yCal + offCal.dy);
if (foot) { tab.x = foot[0]; tab.y = foot[1]; }
const due = (k, v) => (M[k].s != null ? ch.due(k, v) : Infinity), ms = (v) => (isFinite(v) ? v * 1000 : null);
const xs = (k) => (M[k].s == null ? null : X[k]);
const cards = [];
for (let k = 0; k < AWAY; k++) for (const cd of P[k].cards) {
const kind = cd.kind || 'say', b = kind === 'say' ? box[cd.i] : null, dIn = due(k, cd.in), reached = now >= dIn;
let out = M[k].skip ? now : Infinity, why = -1, back = dIn;
const outs = solo && kind === 'say' ? cd.outs.concat([[k, P[k].fx.cap]]) : cd.outs;
for (const o of outs.concat([[AWAY, 0]])) { const d = due(o[0], o[1]); if (d <= now && d < out) { out = d; why = o[0]; } }
if (solo && kind === 'cal') for (let j = 1; j < AWAY; j++) {
if (M[j].s == null || M[j].skip) continue;
const from = due(j, P[j].cards[0].in), to = due(j, P[j].fx.cap);
if (now >= from && now < to) out = Math.min(out, from);
else if (now >= to) back = Math.max(back, to);
}
const w = kind === 'cal' ? calW : b.w, h = kind === 'cal' ? hCal : b.h;
const off = kind === 'cal' ? offCal : offEx;
cards.push({ key: cd.key, kind: kind, k: k, cd: cd, box: b, w: w, h: h, x: cr - w + off.dx, reached: reached, replaced: out <= now, away: why === AWAY,
at: out <= now ? ms(out) : reached ? ms(back) : null, yW: (kind === 'cal' ? yCal : solo ? yTop + (tight || cd.slot === 0 ? 0 : slot + gap) : tight || cd.slot === 0 ? yTop + slot - h : yTop + slot + gap) + off.dy, outs: outs,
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
it.y = this._place(it.key + '.y', it.want ? it.yW : it.replaced && it.kind === 'say' && it.p > 0 ? (solo ? it.yW - 12 : this._isWide ? CARD_TOP_WIDE : this._tops[2] - it.h - 10 * cs) : null, it.p * it.a > 0);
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
const grow = it.want && !this._quad && !(this._snap || x0 == null || !isFinite(x0) || M0.fast || (M0.h != null && !M0.w) || kept.calBack);
st = this._cardSt(it.key, 'cal', it.x, it.y, it.w, it.h, grow ? 1 : leaving ? it.p * it.a : it.p, leaving ? 1 : it.a, false, leaving, tab, fr, an, tab);
st.kind = 'cal'; calSt = st;
const Q = this._anchor('screen');
const s4 = [[Q[0], Q[1]], [Q[2], Q[1]], [Q[2], Q[3]], [Q[0], Q[3]]], r4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((c) => this._cards.pt(st, c[0] * st.w / 2, c[1] * st.h / 2));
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
this._tabletN = 1 + (r1 > 0.5 ? 1 : 0) + (r2 > 0.5 ? 1 : 0);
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
if (solo || !(q > 0 && q < 1) || !rep || !rep.st) continue;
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
let rest = cards.filter((c) => !c.outs.some((o) => at(o[0], o[1])) && at(c.k, c.cd.in));
if (solo && rest.some((c) => c.kind === 'say')) rest = rest.filter((c) => c.kind === 'say');
rest.sort((a, b) => a.yW - b.yW);
for (const c of rest) {
this._deskBoxes.push([c.kind === 'cal' ? 'cal' : c.box.who, c.x, c.yW, c.w, c.h]);
if (c.kind === 'cal') {
const n = 1 + (at(1, f1.land) ? 1 : 0) + (at(2, f2.land) ? 1 : 0);
for (let i = solo ? n - 1 : 0; i < n; i++) this._deskLive.push(D.rows[i].when);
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
const under = this._under('attic');
let head = an.head, phone = an.phone;
if (under != null) { const foot = this._footOf('attic', under); if (foot) head = phone = foot; }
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
/* (the stack of captions, off the phone's screen) */
{
let h = 0, w = filedW();
for (let k = 0; k < TALK_MOMENTS.length; k++) {
let hk = 0;
for (const cd of TP[k].cards) {
if (cd.i === 'filed') { hk += 60 * cs + gap; continue; }
if (!say[cd.i]) continue;
const b = this._sayBox(ctx, say[cd.i], cs, maxW);
w = Math.max(w, b.w); hk += Math.max(b.h, say[cd.i].who === 'spex' ? 0 : 56 * cs) + gap;
}
h = Math.max(h, hk);
}
const area = this._area(3);
if (under != null) { cr = this._W - 12; top0 = under; this._covered.talk = under + 2 * 56 * cs > this._Hh; }
else {
const off = this._clear({ x: cr - w, y: top0, w: w, h: Math.min(h, area.y1 - area.y0) }, this._keeps('attic'), area);
this._covered.talk = !off.ok;
cr += off.dx; top0 += off.dy;
}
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
const tooTall = (list) => { if (under != null) return list.length > 1; let all = 60 * cs; for (let i = 0; i < list.length; i++) all += list[i].box.h + gap; return list.length > 1 && top0 + all > head[1] - 10 * s; };
/* (on a phone two cards at most: the older caption makes way) */
while (under != null && wanted.length > 2) { wanted[0].replaced = true; wanted[0].at = ms(now); wanted = wanted.slice(1); }
const tight = fReached && !away && tooTall(wanted);
if (tight) { wanted[0].replaced = true; wanted[0].at = ms(fDue); wanted = wanted.slice(1); }
let y = top0;
for (let i = 0; i < wanted.length; i++) {
const it = wanted[i];
/* Spex's answer always sits under his words, also while his are still alone on screen */
if (it.spex && i === 0 && !tight && under == null) y += 56 * cs + gap;
it.yW = y; y += it.box.h + gap;
}
/* where a card pushed out goes: up, under the page's card (on a wide screen up to the header's edge, fading) */
const yUp = (it) => (under != null ? it.yW - 12 : this._isWide ? CARD_TOP_WIDE : fr.y - it.box.h - 10 * cs);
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
/* (on a phone the device itself shows the photo being marked: no print beside it) */
if (ph.st && under == null) { if (ph.st.over) sts.push(ph.st); else sts.unshift(ph.st); }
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
let y0 = Math.min(Math.max(this._isWide ? CARD_TOP_WIDE : -Infinity, an.top + askH + 8 * cs), an.phone[1] - 8 - ph);
const rz = 2.5 * Math.PI / 180, co = Math.cos(rz), si = Math.sin(rz);
/* (on a wide screen its turned corners keep CARD_LEFT_WIDE px and one more inside the free part) */
const rx = this._isWide && this._frC ? this._frC[0] + CARD_LEFT_WIDE + 1 + (pw * co + ph * si) / 2 : fr.x + 14 + pw / 2;
/* (on a wide screen it hangs under the stain, never over it) */
const stain = this._isWide ? this._anchor('stain', true) : [];
if (stain.length === 4 && rx + pw / 2 > stain[0] && rx - pw / 2 < stain[2]) y0 = Math.max(y0, Math.min(stain[3] + 12, this._Hh - 10 - ph));
let C = [rx, y0 + ph / 2], A = [co * pw / 2, si * pw / 2], B = [-si * ph / 2, co * ph / 2];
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
if (!this._film.screens) return;
const img = this._screenImg(this._device('attic'), this._atticScreen());
const ready = img && img.complete && img.naturalWidth;
const key = [pw, ph, d, cs, ready ? img.src : ''].join(',');
if (P.key === key) return;
P.key = key;
const fit = (cv, W, H) => { if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } return cv.getContext('2d'); };
const x = fit(P.cv, Math.round(pw * d), Math.round(ph * d));
x.setTransform(1, 0, 0, 1, 0, 0);
x.fillStyle = '#5A3D24'; x.fillRect(0, 0, P.cv.width, P.cv.height);
if (ready) {
/* the captures' own picture (PHOTO_AREA of their height), across its whole width, around the pipe */
const iw = img.naturalWidth, ih = img.naturalHeight;
const sh = Math.min(iw * ph / pw, (PHOTO_AREA[1] - PHOTO_AREA[0]) * ih), sw = sh * pw / ph;
const top = Math.max(PHOTO_AREA[0] * ih, Math.min(PHOTO_AREA[1] * ih - sh, PHOTO_AREA[2] * ih - sh / 2));
x.drawImage(img, (iw - sw) / 2, top, sw, sh, 0, 0, P.cv.width, P.cv.height);
}
const t = fit(P.th, Math.round(48 * cs * d), Math.round(36 * cs * d));
t.setTransform(1, 0, 0, 1, 0, 0); t.drawImage(P.cv, 0, 0, P.th.width, P.th.height);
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

_picsWaiting() {
if (this._loading > 0 || this._picsNew) return true;
const R = this._rp;
if (!R || !R.ask || R.failed) return false;
if (!R.ready) return ++R.ticks < PICS_WAIT;
return !!(this._pagesShown && this._faceKind !== 'real');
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
/* (live: he sets off for home as the report comes up, behind it; the truck waits for the white sheet) */
const a = this._lvOwns(4) ? base + REP_LIVE[0] : Math.max(base + REP.m1, P - REP.p1), b = Math.max(a + REP.m2, P - REP.p2);
return [a, b];
}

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

/* How long his walk home takes, s: the report's second moment waits for it. */
_homeDur() { return 8.72; }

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
if (y >= REP.go) D.t = y - REP.go;
const g = (y - REP.go) / REP.goS;
if (g > 0) D.u = Math.pow(Math.min(1, g), 2.2);
if (g >= 1) D.gone = true;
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
this._repNow = { marks: mk, on: on, s: [m0.s, m1.s], h: [m0.h, m1.h], back: !!R.back, playing: playing };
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
const top = this._tops[4] + REP3D_AT.gap, door = this._anchor('door', true)[1] - REP3D_AT.gap;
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
   its screen showing the report from the start (no device in the film is ever blank). Each page is a kept face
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
const P6 = this._anchor('pages'), from = [0, 1, 2, 3, 4, 5].map((i) => [P6[2 * i], P6[2 * i + 1]]);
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

/* ---- where the scroll is in the story ----
   A place is [scene, px into that scene's stretch]; px may also be 'h' (the stretch's end) or 'E1' (where the
   conversation starts, the end of the way into the attic). Returns px of the page. */
_posOf(at) {
const n = at[0];
if (n === 0) return at[1];
const q = (this._scn || []).find((x) => x.n === n);
if (!q) return Infinity;
if (at[1] === 'LV') return q.top - this._V + this._lvMarks(n, q.h)[0];
return q.top - this._V + (at[1] === 'h' ? q.h : at[1] === 'E1' ? this._E1 : at[1]);
}

/* The camera's place is the thumb's, always: the pictures follow the scroll. (It used to wait under Mia's and the
   office's cards, and at the attic's door until he had left; over prerendered shots a waiting camera is a picture
   that will not move, and at the door it waited for good: the wait was let go only by the attic's own drawing, which
   stops once the camera stands in the next shot.) */
_camStep(fs) {
const S = this._camS || (this._camS = {});
S.lead = fs; S.locked = true;
return fs;
}

/* ---- the live scenes (tools/scenes/page.js) ----
   A scene that is live is the app itself in a layer over the canvas, playing by its own clock; the film then draws
   none of its cards or screen story for that scene, only the picture it rises out of. Its script and styles are asked
   for after the page's first paint. Until they are there the picture stands; where they cannot be had at all the
   film is as it was (also with window.__gwNoScenes set before the page's scripts, for the checks of that). */
_lvInit() {
const src = window.__gwNoScenes || !this._film ? '' : this._box.getAttribute('data-scenes') || '';
this._lvSrc = src ? src.split(' ') : null; this._lv = null; this._lvAsked = false;
if (!this._lvSrc) return;
doc.documentElement.classList.add('lv-scenes');
/* the camera arrives at the tailgate as the scene's first mark is reached and holds the last picture from there, the
   one the device rises out of (motion off and data saving: that one too) */
this._lvWas = [];
/* (the attic's shot keeps its own length: the way out follows from its end) */
for (const n in LIVE_SHOT) {
if (+n >= 3) continue;
const shot = this._film.shots.find((s) => s.id === LIVE_SHOT[n]);
this._lvWas.push([shot, shot.to, shot.still]);
shot.to = [+n, 'LV']; shot.still = 1;
}
window.addEventListener('load', () => (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => this._lvLoad(), { timeout: 1500 }));
}

_lvOwns(n) { return n in LIVE_SHOT && !!this._lvSrc; }

_lvLoad() {
if (!this._lvSrc || this._lvAsked) return;
this._lvAsked = true;
const s = doc.createElement('script');
s.src = this._lvSrc[0];
s.onload = () => { if (!window.__gwScenes) return this._lvFail(); this._lv = window.__gwScenes.mount(this, this._lvSrc[1]); this.wake(); };
s.onerror = () => this._lvFail();
doc.body.appendChild(s);
}

_lvFail() {
if (!this._lvSrc) return;
this._lvSrc = null;
doc.documentElement.classList.remove('lv-scenes');
if (this._lv) for (const x of this._lv.all) { x.ready = false; x.off(); x.host.remove(); }
this._lv = null;
for (const w of this._lvWas) { w[0].to = w[1]; w[0].still = w[2]; }
this._picsNew = true; this.wake();
}

/* a live scene's marks, px into its stretch: the same places the film's own moments start at */
_lvMarks(n, h) {
if (n === 1) return CALL_LIVE;
if (n === 4) return REP_LIVE;
const sp = this._seqSpan(n, this._V, h);
return (n === 3 ? TALK_LIVE : DESK_MOMENTS).map((m) => sp[0] + m * (sp[1] - sp[0]));
}

/* A live scene's spoken line, under the voice's own rules: it waits for no one (false: say it again next frame), it
   is not said on a hurried page, and it is the voice's line like any other (a newer one makes it give way, the sheet
   or a hidden tab ends it). */
_lvSay(sc, i) {
const V = this._vo, pl = V && V.pl;
if (!V || !V.on || !pl || V.mode[sc] !== 'voice' || !pl.has(sc + i) || this._held || doc.hidden || this._isOff) return false;
if (Math.abs(this._speed || 0) >= VOICE.fast) return false;
if (pl.busy() || (V.free && pl.t() < V.free)) { if (V.now && !V.now.fate) this._vYield(V.now); return false; }
V.free = 0;
const id = sc + i, when = pl.t(), L = pl.lines[id], n = (this._now || 0) / 1000;
if (!pl.say(id, when)) return false;
const log = { line: id, scene: sc, moment: -1, start: Math.round(n * 1000) / 1000, due: Math.round(n * 1000) / 1000, fc: this._fc, speed: Math.round(this._speed || 0), ended: null, how: null, left: null };
V.log.push(log);
if (V.log.length > 200) V.log.shift();
V.now = { id: id, sc: sc, k: -1, i: i, t0: when, len: L.len, log: log, fate: null, still: true };
return true;
}

_lvHush(sc) { const V = this._vo, c = V && V.now; if (c && c.still && c.sc === sc && !c.fate) this._vYield(c); }

_lvStep(fs, gapMs, gone, settle) {
if (!this._lv) return;
for (const x of this._lv.all) {
const n = x.cfg.n, q = (this._scn || []).find((s) => s.n === n);
if (!q) continue;
const tab = x.tablet(), seen = x.seen, was = x.state, away = n === 1 ? CALL_AWAY : n === 2 ? DESK_AWAY : TALK_AWAY_PX;
/* (the report's stretch ends where the truck pulls away) */
const h = n === 4 ? this._repMarks()[1] - (q.top - this._V) : q.h;
x.step({ e: fs + this._V - q.top, h: h, away: n === 4 ? 0 : away, marks: this._lvMarks(n, q.h), vh: this._vh || 800, gone: gone,
settle: !!settle, held: !!this._held, still: this._still(), speed: this._speed || 0, dt: this._held ? 0 : this._mode === 'step' ? Math.max(0, gapMs) / 1000 : Math.min(Math.max(0, gapMs), 50) / 1000 });
/* (the canvas is painted again only when what lies on it or around it changes: the picture's own screen, a card) */
if (x.state !== was || x.tablet() !== tab || x.seen !== seen) this._picsNew = true;
}
}

_shots() { return this._film ? this._film.shots : []; }

_set() { return this._film.sets[this._isWide ? 'wide' : 'phone']; }

/* The shot at the camera's place, and the frame there as a number with a fraction (0 to frames - 1). */
_shotAt(pos) {
const all = this._shots();
let shot = null, from = 0, to = 0;
for (let i = 0; i < all.length; i++) {
if (!all[i].from) continue;
const a = this._posOf(all[i].from);
if (shot && a > pos) break;
shot = all[i]; from = a; to = this._posOf(all[i].to);
}
if (!shot) return null;
const n = this._count(shot), q = to > from ? Math.min(1, Math.max(0, (pos - from) / (to - from))) : 0;
return { shot: shot, u: q * (n - 1) };
}

_count(shot) { return shot.frames[this._isWide ? 'wide' : 'phone']; }

_stillOnly() { return this._still() || this._save; }

/* ---- the pictures ---- */
_url(shot, k) {
const F = this._film, key = shot.keys[this._isWide ? 'wide' : 'phone'][k];
if (key && key.pic != null) k = key.pic;
return F.base + (this._isWide ? 'wide' : 'phone') + '/' + shot.id + '-' + (k < 10 ? '0' : '') + k + '.webp?v=' + F.v;
}

_pic(url) {
let p = this._pics.get(url);
if (p) return p;
const img = new Image();
p = { img: img, ok: false };
this._pics.set(url, p);
this._loading++;
const end = (ok) => { p.ok = ok; this._loading--; this._picsNew = true; this.wake(); };
img.onload = () => end(true);
img.onerror = () => end(false);
img.src = url;
return p;
}

/* Asks for a shot's pictures: all of them, or its one still with motion off or data saving on. */
_load(shot) {
this._loadScreens(shot);
if (this._stillOnly()) { this._pic(this._url(shot, this._stillOf(shot))); return; }
for (let k = 0, n = this._count(shot); k < n; k++) this._pic(this._url(shot, k));
const C = this._clip(shot);
if (C) for (let i = 0; i < C.sheets; i++) this._pic(this._sheetUrl(shot, i));
}

/* A shot on the clock: a full plate (its one frame), and a band of it that moves, C.fps pictures a second, C.per to a
   sheet. With motion off or data saving the plate alone shows. */
_clip(shot) { return (shot.clip && shot.clip[this._isWide ? 'wide' : 'phone']) || null; }

_sheetUrl(shot, i) {
const F = this._film;
return F.base + (this._isWide ? 'wide' : 'phone') + '/' + shot.id + '-sheet' + i + '.webp?v=' + F.v;
}

/* The band's picture for `t` seconds into the clip, over the plate painted at P. Past the end the plate stands. */
_paintClip(ctx, shot, P, t) {
const C = this._clip(shot);
if (!C || !P || t == null || t < 0 || this._stillOnly()) return;
const i = Math.floor(t * C.fps);
if (i >= C.n) return;
this._moving = true;
const p = this._pics.get(this._sheetUrl(shot, Math.floor(i / C.per)));
if (!p || !p.ok) return;
const b = C.band;
ctx.drawImage(p.img, 0, (i % C.per) * C.px[1], C.px[0], C.px[1], P.x + b[0] * P.w, P.y + b[1] * P.h, b[2] * P.w, b[3] * P.h);
}

_stillOf(shot) { return Math.min(this._count(shot) - 1, Math.round(shot.still * (this._count(shot) - 1))); }

/* ---- the app on the glass ----
   The pictures carry the app's screen, but soft at their size. A layer over the canvas lays the sharp screen exactly
   on each frame's `quad` (the lit area's four corners), placed by the same moves the frames are blitted with, so it
   travels with the picture. It comes in only as the screen grows wide enough to read (SCREEN_FROM to SCREEN_FULL px). */

/* A frame's quad as canvas px, moved as _blit moved that frame (B: the picture's box there). */
_quadOn(q, B) { return [0, 1, 2, 3].map((i) => [B.x + q[2 * i] * B.w, B.y + q[2 * i + 1] * B.h]); }

/* The screen as the frames just painted have it: { pts, a (how much of the picture carries it), lum } or null. */
_quadBlend(shot, placed) {
let pts = null, a = 0, lum = 0;
for (const P of placed) {
const q = this._val(shot, 'quad', P.k), own = this._keys(shot).some((key) => key.quad && Math.abs(key.at * (this._count(shot) - 1) - P.k) < 0.01);
if (!q || !own || P.weight <= 0) continue;
const c = this._quadOn(q, P), v = this._val(shot, 'lum', P.k);
if (!pts) pts = c.map((p) => [0, 0]);
for (let i = 0; i < 4; i++) { pts[i][0] += c[i][0] * P.weight; pts[i][1] += c[i][1] * P.weight; }
a += P.weight; lum += (v ? v[0] : 1) * P.weight;
}
if (!a) return null;
return { pts: pts.map((p) => [p[0] / a, p[1] / a]), a: Math.min(1, a), lum: lum / a };
}

_keys(shot) { return shot.keys[this._isWide ? 'wide' : 'phone']; }

/* Which frame is shown for the camera's place u. A doubled picture is never held: in motion a pair is blended only
   across the middle of its interval (BLEND), and at rest, or while a call or office card is up, the picture eases to
   the nearest exact frame in SETTLE_S. The live screen is laid from the frames painted, so it follows. */
_stand(shot, u) {
if (this._stillOnly()) return u;
const S = this._std || (this._std = {});
/* (rest is the page's: the camera may still be easing toward its place when the thumb has stopped) */
if (S.shot !== shot || S.st !== this._lastSt) S.movedAt = this._now;
const held = shot.id !== 'leave' && (this._snap || this._callUpWas || this._deskUpWas || this._now - S.movedAt > REST_MS);
const k = Math.floor(u + 1e-6), t = u - k, mid = Math.min(1, Math.max(0, (t - BLEND[0]) / (BLEND[1] - BLEND[0])));
const to = held ? Math.round(u) : k + mid * mid * (3 - 2 * mid);
if (S.shot !== shot || this._snap || S.u == null || Math.abs(to - S.u) > 1.2) S.u = to;
else { const step = this._dt / SETTLE_S; S.u += Math.max(-step, Math.min(step, to - S.u)); }
S.shot = shot; S.st = this._lastSt;
if (S.u !== to || (!held && Math.abs(to - Math.round(to)) > 1e-3)) this._moving = true;
return S.u;
}

/* The last frame of a shot that shows a screen, where it rests: the box the cards keep off. */
_restQuad(shot) {
const keys = this._keys(shot);
let q = null;
for (const k of keys) if (k.quad) q = k.quad;
return q ? this._quadOn(q, this._cover(this._W, this._Hc)) : null;
}

_box4(pts) {
const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/* What the cards of a shot must not cover: its screen (where it rests, and where it is now, once readable) and, where
   the shot names him, the inspector (`man`: one point, or two corners). */
_keeps(id) {
const out = [], shot = this._shots().find((s) => s.id === id);
if (!shot) return out;
const rest = this._restQuad(shot);
if (rest) { const b = this._box4(rest); if (b.x1 - b.x0 >= SCREEN_FROM) out.push(b); }
const now = this._quad;
if (now && this._shotNow && this._shotNow.shot === shot) { const b = this._box4(now.pts); if (b.x1 - b.x0 >= SCREEN_FROM) out.push(b); }
if (id === 'attic') { const s = this._anchor('stain', true); if (s.length === 4) out.push({ x0: s[0], y0: s[1], x1: s[2], y1: s[3] }); }
const man = this._keys(shot).filter((k) => k.man).pop();
if (man) {
const C = this._cover(this._W, this._Hc), m = man.man;
const v = m.length >= 4 ? m : [m[0] - MAN_HALF[0], m[1] - MAN_HALF[1], m[0] + MAN_HALF[0], m[1] + MAN_HALF[1]];
out.push({ x0: C.x + v[0] * C.w, y0: C.y + v[1] * C.h, x1: C.x + v[2] * C.w, y1: C.y + v[3] * C.h });
}
return out;
}

/* On a phone the cards stand under the device: the y their stack starts at (the screen's foot, where it rests or
   stands now, and a gap), or null where the shot shows no screen. */
_under(id) {
if (this._isWide) return null;
const shot = this._shots().find((s) => s.id === id);
const rest = shot && this._restQuad(shot);
if (!rest) return null;
let y = this._box4(rest).y1;
const now = this._quad;
if (now && this._shotNow && this._shotNow.shot === shot) { const b = this._box4(now.pts); if (b.x1 - b.x0 >= SCREEN_FROM) y = Math.max(y, b.y1); }
return Math.round(y + UNDER_GAP);
}

/* Where a stack of cards (g: x, y, w, h) goes so that it covers none of the boxes, inside the area: the nearest of
   where it was going, left of, right of, above or below them. Where nothing is clear, the least covered (ok false). */
_clear(g, keeps, area) {
const M = 8;
const over = (x, y) => keeps.reduce((n, k) => n + Math.max(0, Math.min(x + g.w, k.x1) - Math.max(x, k.x0)) * Math.max(0, Math.min(y + g.h, k.y1) - Math.max(y, k.y0)), 0);
const cx = (x) => Math.max(area.x0, Math.min(area.x1 - g.w, x)), cy = (y) => Math.max(area.y0, Math.min(area.y1 - g.h, y));
const xs = [g.x], ys = [g.y];
for (const k of keeps) { xs.push(k.x0 - M - g.w, k.x1 + M); ys.push(k.y0 - M - g.h, k.y1 + M); }
xs.push(area.x0, area.x1 - g.w); ys.push(area.y0);
let best = null;
for (const x0 of xs) for (const y0 of ys) {
const x = cx(x0), y = cy(y0), o = over(x, y), d = Math.abs(x - g.x) + 1.2 * Math.abs(y - g.y);
if (!best || o < best.o - 1 || (o <= best.o + 1 && d < best.d)) best = { x: x, y: y, o: o, d: d };
}
return { dx: Math.round(best.x - g.x), dy: Math.round(best.y - g.y), ok: best.o < 1 };
}

/* The area the cards of scene n may stand in: the free part (see _free), from under the header or the page's card. */
_area(n) {
const fr = this._free(n), H = this._Hh;
if (this._isWide) return { x0: fr.x + 4, y0: CARD_TOP_WIDE, x1: fr.x + fr.w - 4, y1: H - 10 };
return { x0: 12, y0: (this._tops[n] || 0) + 14, x1: this._W - 12, y1: H - 10 };
}

/* The middle of the screen's foot, where a card whose top is at y stands under the screen of the shot on view;
   else null. */
_footOf(id, y) {
const Q = this._quad, s = this._shotNow && this._shotNow.shot;
if (!Q || !s || s.id !== id) return null;
const b = this._box4(Q.pts);
return y >= b.y1 - 4 && b.x1 - b.x0 >= SCREEN_FROM ? [(Q.pts[2][0] + Q.pts[3][0]) / 2, (Q.pts[2][1] + Q.pts[3][1]) / 2] : null;
}

/* Which screen each device shows at this moment of the story. */
_screenState(T, device) {
if (device === 'phone') return this._booked || T >= 2 ? 'phone-booked' : 'phone-day';
if (device === 'tablet') return 'tablet-' + (T >= 3 ? 3 : this._tabletN || 1);
return this._atticScreen();
}

/* The inspector's phone, and the photo's card, by how far the story has come: his day while the phone is down, the
   camera in the dark until the light is asked for, the camera lit until the circle, the red circle, the white one, and
   the captioned photo. One capture stands for a missing one. */
_atticScreen() {
const m = this._markNow || 0, have = (n) => !!this._film.screens[n];
/* (the live scene ends back on the inspection, a few items further on) */
if (this._lvOwns(3)) return m && have('attic-done') ? 'attic-done' : 'attic-open';
if (!m && !this._litWas && have('attic-open')) return 'attic-open';
if (m >= 3) return 'attic-marked';
if (m === 2 && have('attic-white')) return 'attic-white';
if (m >= 1) return have('attic-circle') ? 'attic-circle' : 'attic-marked';
return 'attic-camera';
}

/* A device's element: its screens laid over one another (a later one of the story fades in over the one before), and
   a faint reflection that stays put. */
_device(name) {
const D = this._devs || (this._devs = {});
if (D[name]) return D[name];
if (!this._layer) {
this._layer = doc.createElement('div'); this._layer.className = 'film-screens';
this._box.insertBefore(this._layer, this._cv.nextSibling);
}
const el = doc.createElement('div'); el.className = 'film-screen';
const glare = doc.createElement('i'); el.appendChild(glare);
this._layer.appendChild(el);
return (D[name] = { el: el, glare: glare, imgs: {}, shown: null });
}

_screenImg(dev, key) {
if (dev.imgs[key]) return dev.imgs[key];
const F = this._film, S = F.screens[key];
if (!S) return null;
const img = new Image();
img.alt = ''; img.decoding = 'async'; img.setAttribute('data-screen', key);
/* (counted with the pictures on their way, so the film is not at rest while a screen is still blank) */
this._loading++;
img.onload = img.onerror = () => { this._loading--; this._picsNew = true; this.wake(); };
img.src = F.base + 'screens/' + S.file + '?v=' + F.v;
/* (in the story's order, so the later screen lies over the earlier) */
const after = Object.keys(F.screens).slice(Object.keys(F.screens).indexOf(key) + 1).map((k) => dev.imgs[k]).find(Boolean);
dev.el.insertBefore(img, after || dev.glare);
return (dev.imgs[key] = img);
}

/* The screens a shot will show, asked for with its pictures. */
_loadScreens(shot) {
const F = this._film;
if (!F.screens || !shot.device || !this._keys(shot).some((k) => k.quad)) return;
const dev = this._device(shot.device);
if (this._stillOnly()) return;
for (const key in F.screens) if (key.indexOf(shot.device) === 0) this._screenImg(dev, key);
}

/* Lays the sharp screen on the glass (or takes it away). `fade`: how far a change of shot has come, `dim`: the night
   under the page's sheet. */
_layScreen(T, shot, fade, dim) {
const Q = this._quad, D = this._devs || {};
let dev = null, a = 0, w = 0, h = 0;
const len = (i, j) => Math.hypot(Q.pts[j][0] - Q.pts[i][0], Q.pts[j][1] - Q.pts[i][1]);
if (Q && shot.device && this._film.screens) {
w = (len(0, 1) + len(3, 2)) / 2; h = (len(0, 3) + len(1, 2)) / 2;
const q = Math.max(0, Math.min(1, (w - SCREEN_FROM) / (SCREEN_FULL - SCREEN_FROM)));
a = q * q * (3 - 2 * q) * Q.a * fade;
if (a > 0.004) dev = this._device(shot.device);
}
for (const k in D) if (D[k] !== dev && D[k].el.style.opacity !== '0') { D[k].el.style.opacity = '0'; D[k].el.style.visibility = 'hidden'; }
this._screenNow = null;
if (!dev) return;
const key = this._screenState(T, shot.device), img = this._screenImg(dev, key);
if (!img) return;
/* (until the new one is in, the old one stays) */
if (img.complete && img.naturalWidth) dev.shown = key;
if (!dev.shown) { dev.el.style.opacity = '0'; dev.el.style.visibility = 'hidden'; return; }
const order = Object.keys(this._film.screens), top = order.indexOf(dev.shown);
for (const k in dev.imgs) {
/* (a device's first screen is simply there: fading in from black would show a blank one) */
dev.imgs[k].style.transition = this._snap || !dev.lit ? 'none' : '';
dev.imgs[k].style.opacity = order.indexOf(k) <= top && dev.imgs[k].complete && dev.imgs[k].naturalWidth ? '1' : '0';
}
const st = dev.el.style, W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
st.visibility = 'visible'; st.opacity = a.toFixed(3);
st.width = W + 'px'; st.height = H + 'px';
st.borderRadius = Math.round(W * (shot.device === 'tablet' ? 0.03 : 0.11)) + 'px';
st.transform = 'matrix3d(' + this._homography(W, H, Q.pts).map((v) => +v.toFixed(9)).join(',') + ')';
const lit = Math.max(SCREEN_LIT, Q.lum) * dim;
st.filter = lit < 0.995 ? 'brightness(' + lit.toFixed(3) + ')' : '';
dev.lit = true;
this._screenNow = { device: shot.device, screen: dev.shown, pts: Q.pts, w: w, a: a };
}

/* The matrix3d that carries a w by h element's corners onto four points (top left, top right, bottom right, bottom
   left): the projective map of the unit square onto them. */
_homography(w, h, p) {
const [x0, y0] = p[0], [x1, y1] = p[1], [x2, y2] = p[2], [x3, y3] = p[3];
const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
const den = dx1 * dy2 - dx2 * dy1 || 1;
const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
return [a / w, d / w, 0, g / w, b / h, e / h, 0, k / h, 0, 0, 1, 0, x0, y0, 0, 1];
}

/* A value of a shot's keys at frame u: keys are { at: 0 to 1 along the shot, name: [numbers] }. */
_val(shot, name, u) {
const n = this._count(shot), q = n > 1 ? u / (n - 1) : 0, keys = shot.keys[this._isWide ? 'wide' : 'phone'];
let a = null, b = null;
for (let i = 0; i < keys.length; i++) {
if (!keys[i][name]) continue;
if (keys[i].at <= q + 1e-6) a = keys[i];
else { b = keys[i]; break; }
}
if (!a) return b ? b[name] : null;
if (!b) return a[name];
const t = (q - a.at) / (b.at - a.at);
return a[name].map((v, i) => v + (b[name][i] - v) * t);
}

/* How a picture covers a W by H box: its scale and its top left corner (the set's `align` says what is kept). */
_cover(W, H) {
const S = this._set(), c = Math.max(W / S.size[0], H / S.size[1]), w = S.size[0] * c, h = S.size[1] * c;
const down = this._isWide || !this._down ? null : this._down[this._coverOf];
return { w: w, h: h, x: (W - w) * S.align[0], y: (H - h) * (down != null ? down : S.align[1]) };
}

/* On a short phone the page's card in the attic reaches down to the stain and the screen: the picture stands lower
   there, as far as it has pictures above it and the small cards keep their room under the screen. */
_alignDown(shot, W, H) {
const D = this._down || (this._down = {});
delete D[shot.id];
if (this._isWide || shot.id !== 'attic') return;
const keys = this._keys(shot), k = keys[keys.length - 1], S = this._set();
if (!k || !k.quad || !k.stain) return;
const c = Math.max(W / S.size[0], H / S.size[1]), h = S.size[1] * c;
if (h - H < 1) return;
const y = (H - h) * S.align[1], head = y + h * Math.min(k.quad[1], k.quad[3], k.stain[1]), foot = y + h * Math.max(k.quad[5], k.quad[7]);
const need = Math.min(this._tops[3] + 8 - head, (this._Hh || H) - UNDER_GAP - STACK_ROOM - foot, -y);
if (need > 0) D[shot.id] = (y + need) / (H - h);
}

/* A named place of the picture (a list of points, as fractions of the picture) in the canvas's px. Read from the shot
   on screen; where it has none, from the nearest shot before that has, else any. `rest`: at that shot's still. */
_anchor(name, rest) {
if (!this._film) return [0, 0, 0, 0];
const dev = DEVICE_POINT[name], cur = this._shotNow && this._shotNow.shot;
if (dev && cur && cur.device === dev) {
const pts = rest ? this._restQuad(cur) : this._quad && this._quad.pts;
if (pts) {
if (name === 'screen') { const b = this._box4(pts); return [b.x0, b.y0, b.x1, b.y1]; }
return [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
}
}
const all = this._shots(), side = this._isWide ? 'wide' : 'phone';
const has = (s) => s.keys[side].some((k) => k[name]);
let shot = this._shotNow && this._shotNow.shot, u = this._shotNow ? this._shotNow.u : 0;
if (rest || !shot || !has(shot)) {
const i = all.indexOf(shot);
let own = null;
if (rest) own = all.find(has);
else { for (let j = i; j >= 0 && !own; j--) if (has(all[j])) own = all[j]; if (!own) own = all.find(has); }
if (!own) return [0, 0, 0, 0];
u = rest ? this._stillOf(own) : all.indexOf(own) < i ? this._count(own) - 1 : 0;
shot = own;
}
const C = this._cover(this._W, this._Hc), v = this._val(shot, name, u);
return v.map((q, i) => (i % 2 ? C.y + q * C.h : C.x + q * C.w));
}

/* One frame drawn so that its subject (focus: [x, y, size]) lands where the blend has it (F). `cover`: it is the
   one underneath, so it must fill the canvas. */
_blit(ctx, img, f, F, W, H, a, cover) {
const C = this._cover(W, H);
let m = F[2] / f[2];
if (cover) m = Math.max(1, m);
const w = C.w * m, h = C.h * m;
let x = C.x + (F[0] - f[0] * m) * C.w, y = C.y + (F[1] - f[1] * m) * C.h;
if (cover) { x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y)); }
if (this._placed) this._placed.push({ x: x, y: y, w: w, h: h });
/* (the closer picture does not reach the canvas's edges: laid over the wider one with its own edges dissolved away) */
if (!cover) img = this._soft(img, [x, W - x - w, y, H - y - h], [W, W, H, H]);
ctx.globalAlpha = a;
ctx.drawImage(img, x, y, w, h);
ctx.globalAlpha = 1;
}

/* A picture with its edges feathered over FEATHER of its size (left, right, top, bottom), so that no edge of it can be
   seen where it lies inside another. A side that lies on or beyond the canvas's edge (`gap`, against that side's `dim`)
   is left whole, and one just inside it (FLUSH) partly, so that nothing snaps as the picture comes to cover all. Made
   once and kept (the last four): between two frames the same one is drawn again and again, at no more cost than
   before. */
_soft(img, gap, dim) {
const keep = gap.map((g, i) => Math.round(4 * Math.min(1, Math.max(0, 1 - g / (FLUSH * dim[i])))));
if (keep[0] + keep[1] + keep[2] + keep[3] === 16) return img;
const L = this._softs || (this._softs = []), key = keep.join('');
let i = L.findIndex((e) => e.img === img && e.key === key);
if (i >= 0) { const e = L.splice(i, 1)[0]; L.push(e); return e.cv; }
const e = L.length >= 4 ? L.shift() : { cv: doc.createElement('canvas') }, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
e.img = img; e.key = key; L.push(e);
e.cv.width = iw; e.cv.height = ih;
const x = e.cv.getContext('2d');
x.drawImage(img, 0, 0);
x.globalCompositeOperation = 'destination-in';
for (const [a, b, gx, gy] of [[keep[0], keep[1], iw, 0], [keep[2], keep[3], 0, ih]]) {
const g = x.createLinearGradient(0, 0, gx, gy);
for (const [at, v] of [[0, 0], [0.25, 0.16], [0.5, 0.5], [0.75, 0.84], [1, 1]]) {
g.addColorStop(at * FEATHER, 'rgba(0,0,0,' + (v + (1 - v) * a / 4) + ')');
g.addColorStop(1 - at * FEATHER, 'rgba(0,0,0,' + (v + (1 - v) * b / 4) + ')');
}
x.fillStyle = g; x.fillRect(0, 0, iw, ih);
}
x.globalCompositeOperation = 'source-over';
return e.cv;
}

/* The leaving scene, `p` of the way out, at opacity `a`: painted onto a smaller canvas as it goes (which softens it, in
   every browser) and laid back a little larger. From the desk to the garage vent it also travels toward the vent. */
_paintLeaving(ctx, W, H, was, now, p, a) {
/* (each scene stands where it stood) */
this._coverOf = was.shot.id;
this._paintLeavingAt(ctx, W, H, was, now, p, a);
this._coverOf = now.shot.id;
}

_paintLeavingAt(ctx, W, H, was, now, p, a) {
/* (the walk out into the evening is one camera: the two pictures lie exactly on one another, neither softened nor
   grown, and only the light changes) */
const one = (was.shot.id === 'out' && now.shot.id === 'evening') || (was.shot.id === 'evening' && now.shot.id === 'out');
const c = this._softCv || (this._softCv = doc.createElement('canvas'));
const k = ctx.getTransform().a / (1 + (one ? 0 : 2 * p)), cw = Math.max(1, Math.round(W * k)), ch = Math.max(1, Math.round(H * k));
if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
const x = c.getContext('2d');
x.setTransform(k, 0, 0, k, 0, 0);
const toVent = was.shot.id === 'desk' && now.shot.id === 'vent', v = toVent && this._val(now.shot, 'focus', now.u);
const img = v && this._near(was.shot, Math.round(was.u));
let moved = null;
if (img) {
/* (the desk picture's vent, where its render names one, else its centre, moves toward the street's: as far as the
   picture can go while it still fills the canvas, growing a fifth at most for the room) */
const o = this._val(was.shot, 'vent', Math.round(was.u)) || [0.5, 0.5];
const dx = (v[0] - o[0]) * p, dy = (v[1] - o[1]) * p, z = 1 + Math.min(0.2 * p, 2 * Math.max(Math.abs(dx), Math.abs(dy)));
this._placed = [];
this._blit(x, img.img, [o[0], o[1], 1], [o[0] + dx, o[1] + dy, z], W, H, 1, true);
moved = this._placed[0]; this._placed = null;
} else if (!this._paint(x, W, H, was.shot, was.u, 1)) return;
/* (the live screen goes with its picture, so the scene is left exactly as it stood) */
const S = was.scr, R = S && S.rect, zoom = moved && R ? moved.w / R.w : 1;
if (S) this._layFlat(x, k, S, moved && R ? S.pts.map((q) => [moved.x + (q[0] - R.x) * zoom, moved.y + (q[1] - R.y) * zoom]) : S.pts);
const g = one ? 1 : 1 + GROW * p;
this._leaveNow = { from: was.shot.id, to: now.shot.id, u: was.u, last: this._count(was.shot) - 1, a: a, scale: g * (moved && R ? zoom : 1), screen: S ? S.name : null };
ctx.globalAlpha = a;
ctx.drawImage(c, -W * (g - 1) / 2, -H * (g - 1) / 2, W * g, H * g);
ctx.globalAlpha = 1;
}

/* The live screen as it stands, flattened: its capture, its corners, its glare and its dimming. */
_grabScreen() {
const N = this._screenNow, dev = N && this._devs && this._devs[N.device], img = dev && dev.imgs[N.screen];
if (!img || !img.naturalWidth) return null;
const d = this._dpr, st = dev.el.style, w = Math.max(1, Math.round(parseFloat(st.width))), h = Math.max(1, Math.round(parseFloat(st.height)));
const c = this._flatCv || (this._flatCv = doc.createElement('canvas'));
c.width = Math.round(w * d); c.height = Math.round(h * d);
const x = c.getContext('2d');
x.setTransform(d, 0, 0, d, 0, 0);
this._rr(x, 0, 0, w, h, parseFloat(st.borderRadius) || 0); x.clip();
const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
x.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
const g = x.createLinearGradient(0, 0, w, h);
g.addColorStop(0.08, 'rgba(255,255,255,0)'); g.addColorStop(0.14, 'rgba(255,255,255,.07)'); g.addColorStop(0.26, 'rgba(255,255,255,.025)'); g.addColorStop(0.27, 'rgba(255,255,255,0)');
x.fillStyle = g; x.fillRect(0, 0, w, h);
const lit = /brightness\(([\d.]+)\)/.exec(st.filter);
if (lit) { x.fillStyle = 'rgba(0,0,0,' + Math.max(0, 1 - lit[1]).toFixed(3) + ')'; x.fillRect(0, 0, w, h); }
return { cv: c, name: N.screen, pts: N.pts.map((q) => q.slice()), a: N.a, rect: this._rectNow };
}

/* Lays that flat screen on four corners, as the page's matrix3d did: in small triangles. `k`: the context's scale. */
_layFlat(ctx, k, S, pts) {
const cw = S.cv.width, ch = S.cv.height, m = this._homography(cw, ch, pts), N = 8;
const at = (i, j) => { const u = cw * i / N, v = ch * j / N, z = m[3] * u + m[7] * v + 1; return [u, v, (m[0] * u + m[4] * v + m[12]) / z, (m[1] * u + m[5] * v + m[13]) / z]; };
ctx.globalAlpha = S.a;
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
const p = at(i, j), q = at(i + 1, j), r = at(i + 1, j + 1), s = at(i, j + 1);
for (const t of [[p, q, r], [p, r, s]]) {
const [A, B, C] = t, du1 = B[0] - A[0], dv1 = B[1] - A[1], du2 = C[0] - A[0], dv2 = C[1] - A[1], den = du1 * dv2 - du2 * dv1;
const a = ((B[2] - A[2]) * dv2 - (C[2] - A[2]) * dv1) / den, c = ((C[2] - A[2]) * du1 - (B[2] - A[2]) * du2) / den;
const b = ((B[3] - A[3]) * dv2 - (C[3] - A[3]) * dv1) / den, d = ((C[3] - A[3]) * du1 - (B[3] - A[3]) * du2) / den;
const gx = (A[2] + B[2] + C[2]) / 3, gy = (A[3] + B[3] + C[3]) / 3;
ctx.save();
ctx.setTransform(k, 0, 0, k, 0, 0);
ctx.beginPath();
/* (each a hair larger than itself, so no seam shows between them) */
for (const P of t) { const dx = P[2] - gx, dy = P[3] - gy, l = Math.hypot(dx, dy) || 1; ctx.lineTo(P[2] + dx / l * 0.7, P[3] + dy / l * 0.7); }
ctx.closePath(); ctx.clip();
ctx.transform(a, b, c, d, A[2] - a * A[0] - c * A[1], A[3] - b * A[0] - d * A[1]);
ctx.drawImage(S.cv, 0, 0);
ctx.restore();
}
}
ctx.globalAlpha = 1;
}

/* On a short phone the page's card folds its paragraph away while the scene's screen is up (the words stay in the
   page for a screen reader), and unfolds it on the way back. */
_fold(shot) {
const short = !this._isWide && window.innerHeight <= FOLD_H, i = this._shots().indexOf(shot), Q = this._quad;
const up = Q ? Math.hypot(Q.pts[1][0] - Q.pts[0][0], Q.pts[1][1] - Q.pts[0][1]) >= SCREEN_FROM : shot.id === 'attic';
for (const id in FOLDS) {
const el = this._foldEls && this._foldEls[id] || ((this._foldEls || (this._foldEls = {}))[id] = doc.querySelector('[data-scene="' + FOLDS[id] + '"] [data-card]'));
if (!el) continue;
const at = this._shots().findIndex((s) => s.id === id);
el.classList.toggle('can-fold', short);
el.classList.toggle('fold', short && (i > at || (i === at && up)));
}
}

/* A shot at frame u: the two frames either side of it, each moved toward the place between them and laid over one
   another, so a few pictures move like many. False where none of the shot's pictures is in yet. */
_paint(ctx, W, H, shot, u, alpha) {
const n = this._count(shot);
if (this._stillOnly()) u = this._stillOf(shot);
const k = Math.max(0, Math.min(n - 1, Math.floor(u + 1e-6))), t = Math.min(1, Math.max(0, u - k));
const focus = (i) => this._val(shot, 'focus', i) || [0.5, 0.5, 1], F = focus(u);
const A = this._near(shot, k);
if (!A) return false;
const B = t > 0.004 && k + 1 < n ? this._near(shot, k + 1) : null;
const mark = (i, frame, weight) => { if (this._placed && this._placed[i]) { this._placed[i].k = frame; this._placed[i].weight = weight; } };
if (!B || B.k === A.k) { const f = focus(A.k); this._blit(ctx, A.img, f, A.k === k && !(t > 0.004) ? f : F, W, H, alpha, true); mark(0, A.k, 1); return true; }
const fa = focus(A.k), fb = focus(B.k);
/* (underneath goes the wider of the two, which can fill the screen; the closer one is laid over it) */
const up = fa[2] <= fb[2];
this._blit(ctx, up ? A.img : B.img, up ? fa : fb, F, W, H, alpha, true);
this._blit(ctx, up ? B.img : A.img, up ? fb : fa, F, W, H, alpha * (up ? t : 1 - t), false);
mark(0, up ? A.k : B.k, up ? 1 - t : t); mark(1, up ? B.k : A.k, up ? t : 1 - t);
return true;
}

/* The sizes of the call's and the office's cards: the room their anchors leave in the picture. */
_sizes(W, H) {
const tops = this._tops, eave = this._anchor('eave', true)[1];
let glass = this._anchor('glass', true)[1];
if (!this._isWide) for (const k of this._keeps('cab')) glass = Math.min(glass, k.y0);
if (this._isWide && this._frC) {
const cw = this._cardWide();
this._sB = Math.max(0.82, Math.min(cw, (glass - Math.max(CARD_TOP_WIDE, eave + 8)) / CALL_ROOMY)); this._callRoomy = true;
this._sC = Math.max(0.82, Math.min(cw, (this._anchor('tablet', true)[1] - CARD_TOP_WIDE) / DESK_WIDE_ROOM)); this._deskRoomy = true;
return;
}
const sB0 = Math.max(0.82, Math.min(1.12, W / 390)), sB = Math.min(sB0, (glass - Math.max(tops[1] + 14, eave + 8)) / CALL_ROOMY);
this._callRoomy = sB >= 0.78; this._sB = this._callRoomy ? sB : sB0;
const roomC = H - tops[2] - 98;
this._deskRoomy = roomC >= DESK_ROOMY;
this._sC = this._deskRoomy ? Math.min(1.3, W / 390, roomC / DESK_ROOMY) : Math.max(0.82, Math.min(1.12, W / 390, roomC / DESK_TIGHT));
/* (with a live screen the cards are small ones under the device: two of the call, or a request with its reply) */
const small = (room, two) => Math.max(SMALL_CARD, Math.min(1.05, W / 390, room / two));
const uc = this._under('cab'), ud = this._under('desk');
if (uc != null) { this._sB = small(H - 6 - uc, CALL_ROOMY); this._callRoomy = H - 6 - uc >= CALL_ROOMY * SMALL_CARD; }
if (ud != null) { this._sC = small(H - 8 - ud, DESK_PAIR); this._deskRoomy = H - 8 - ud >= DESK_PAIR * SMALL_CARD; }
}

/* The attic: the conversation's five moments on the clock (see _talkPlan and _chain), which of the attic's pictures
   they call for (idle, phone up, light on, gone), the flash, the photo and the cards. `shown`: false while the camera
   is still on its way in (the moments are read, no card is laid out). */
_spex(ctx, W, H, t, T, shown) {
const u = this._talkU || 0, TP = this._talkPlan(), now = (this._now || 0) / 1000, Hc = this._Hc || H;
this._life = this._lifeA > 0 && shown ? 2 : 0;
if (this._lvOwns(3)) return this._spexLive(T);
const sc = (this._scn || []).find((x) => x.n === 3), sp = sc ? this._seqSpan(3, this._V, sc.h) : [0, 675];
const give = 24 / Math.max(300, sp[1] - sp[0]);
let stl = this._still() ? (this._talkStill >= 0 ? TALK_STILLS[this._talkStill] : [-1, 0]) : null;
const reached = TALK_MOMENTS.map((m, k) => this._on('talk.m' + k, u, m, give)).concat(this._on('talk.away', T, 4 + 80 / 1300));
const pm = !stl && this._posed && this._posed.moment != null ? this._posed.moment : null;
let kPose = -1;
if (pm != null) { for (let k = 0; k < TALK_MOMENTS.length; k++) if (reached[k]) kPose = k; if (kPose >= 0) stl = [kPose, pm]; }
const ch = this._chain('talk', reached, TP, stl), M = ch.m;
const on = (k, x) => now >= ch.due(k, x), since = (k, x) => now - ch.due(k, x);
const plays = (k) => M[k].s != null && M[k].s > -Infinity && !M[k].skip;
for (let k = 0; k < M.length; k++) if (!this._snap && M[k].s != null && !M[k].skip && now < ch.due(k, TP[k].end)) this._moving = true;
const AWAY = TALK_MOMENTS.length, lower = on(AWAY, 0.3), dark = on(AWAY, 0.55);
const up = on(0, TP[0].fx.raise) && !lower, lit = on(1, TP[1].fx.light) && !dark;
/* (the camera goes out only once he has left) */
const lv = M[AWAY].s != null && !stl ? since(AWAY, 0) : -1;
this._leftNow = lv >= LEAVE.gone;
if (lv >= 0 && lv < LEAVE.gone && !this._snap) this._moving = true;
const due = (k, v) => M[k] && M[k].s != null && now >= ch.due(k, v);
/* (he leaves as the attic was last seen, the marked photo still on his phone: never back to the dark room) */
const five = this._film && this._shots().some((s) => s.id === 'attic' && this._count(s) >= 5);
const going = five && M[AWAY].s != null;
this._markNow = going || due(4, TP[4].fx.caption) ? 3 : due(3, TP[3].fx.white) || on(4, 0) ? 2 : due(3, TP[3].fx.circle) ? 1 : 0;
const marked = (this._markNow || 0) >= 3 ? 4 : this._markNow ? 3 : 2;
this._litWas = lit;
const state = going ? 4 : this._leftNow ? 3 : lit ? (five ? marked : 2) : up ? 1 : 0;
this._atticShow(state);
/* The flash goes off once, on its cue: a white veil over the picture for the first moments of it. */
const fPose = kPose === 2 ? pm - TP[2].fx.flash : null;
const fT = fPose != null ? (fPose >= 0 && fPose < 1.5 ? fPose : -1) : this._shot('talk.flash', plays(2) ? since(2, TP[2].fx.flash) : -1, 0, 1.5, 1.2);
let flash = fT < 0 ? 0 : fT < 0.12 ? 1 : Math.exp(-(fT - 0.12) / 0.09);
let veil = fT < 0 ? 0 : fT < 0.033 ? 1 : Math.exp(-(fT - 0.033) / 0.03);
if (this._isWide && W * H > FLASH_BIG_PX) { flash *= FLASH_BIG; veil *= FLASH_BIG; }
if (flash < 0.004) flash = 0;
if (veil < 0.004) veil = 0;
this._flashNow = flash;
/* The photo (see _photoSt): how far into each of its three moments it is. */
let pho = null;
if (M[2].s != null && !(M[AWAY].s != null && now >= M[AWAY].s)) {
const pp = this._phoPass || (this._phoPass = {}), fl = this._shotsKept && this._shotsKept['talk.flash'];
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
this._screen(ctx);
if (veil > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (0.85 * veil).toFixed(3) + ')'; ctx.fillRect(0, 0, W, Hc); }
this._talkShown = shown;
if (!shown) return;
const s = this._atticFrame(W, H).s, oy = this._atticFrame(W, H).oy;
const head = this._anchor('head'), phone = this._anchor('hand'), stain = this._anchor('stain');
const slope = { c: [(stain[0] + stain[2]) / 2, (stain[1] + stain[3]) / 2], a: [(stain[2] - stain[0]) / 2, 0], b: [0, (stain[3] - stain[1]) / 2] };
this._cardLight(0.5 * (lit ? 1 : 0) + 0.9 * flash + 0.5 * veil, (phone[0] - 22) / Math.max(1, W - 44) * 100);
this._talkCards(ctx, this._free(3), {
s: s, cs: this._isWide && this._frC ? Math.max(1, Math.min((this._frC[2] - this._frC[0]) / 520, 1.3)) : Math.max(s, 0.9), top: oy + 18 * s, t: t,
head: head, phone: phone, cap: this._anchor('cap'), sway: [0, 0],
light: { torch: lit ? 1 : 0, flash: flash, veil: veil, lens: phone }
}, { M: M, TP: TP, ch: ch, now: now, stl: stl, pho: pho, slope: slope });
}

/* The attic with its scene live (tools/scenes): the film only raises his phone in the picture, turns the light on when
   the scene does, and keeps the right screen on the phone's glass. Its talk, cards, photo and flash are the scene's. */
_spexLive(T) {
const x = this._lv && this._lv.of(3), q = (this._scn || []).find((s) => s.n === 3);
const up = !!q && (this._still() || (x && x.seen) || this._lastFs + this._V - q.top >= this._lvMarks(3, q.h)[0]);
const lit = !!x && x.tablet() === 2;
this._markNow = x && x.seen ? 4 : 0; this._litWas = lit; this._leftNow = false; this._flashNow = 0; this._talkLive = [];
this._atticShow(lit ? 4 : up ? 1 : 0);
}

/* Which of the attic's pictures shows, on its way to the one asked for. */
_atticShow(state) {
const was = this._atticState;
/* (between the empty attic, where no phone is in view, and the phone up: one short eased dissolve on the clock, never a
   spring through a place between; from a later picture the spring comes back to the first with the phone first) */
const jump = this._snap || this._raise == null, K = this._springs || (this._springs = {});
const back = !state && !jump && K['talk.state'] && K['talk.state'].x > 1.05, want = state || back ? 1 : 0;
const r0 = this._raise, r = jump ? want : Math.max(0, Math.min(1, r0 + (want ? 1 : -1) * this._dt / RAISE_S));
this._raise = r;
if (r !== r0 && r !== want) this._moving = true;
if (r < 1) { K['talk.state'] = { x: 1, v: 0, at: this._fc }; this._atticState = this._ease(r); }
else this._atticState = Math.max(1, this._to('talk.state', back ? 1 : state || 1, 11, 1));
if (r > 0 && r < 1) this._moving = true;
if (was !== this._atticState) this._moving = true;
}

/* Where the attic's vent stands on the screen (a page's card waits for it, see CARD_ABOVE_VENT), in px of the canvas. */
_ventPoint(W, H) {
if (!this._film) return [0, H * 0.67];
const shot = this._shots().find((s) => s.id === 'vent'), C = this._cover(W, H), v = this._val(shot, 'vent', this._count(shot) - 1);
return [C.x + v[0] * C.w, C.y + v[1] * C.h];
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
   The time, voicemail & switching-savings calculator (Concept A · Idea 2)
   ------------------------------------------------------------------ */
(function () {
var box = doc.querySelector('[data-calc]');
if (!box) return;
/* The starting numbers are low on purpose (Moises, 2026-11-12): the visitor raises them to their own. */
/* Published single-inspector monthly base rates checked Dec 2026 */
var VENDORS = {
  spectora: { name: 'Spectora', cost: 109 },
  tap: { name: 'Tap Inspect', cost: 90 },
  homegauge: { name: 'HomeGauge', cost: 89 },
  hip: { name: 'Home Inspector Pro', cost: 89 },
  palmtech: { name: 'PalmTech', cost: 50 },
  stack: { name: 'Software + answering', cost: 200 },
  fresh: { name: 'Starting fresh', cost: 0 }
};
var v = { insp: 3, hrs: 1, calls: 1, fee: 400 };
var vendorKey = 'spectora';
var mia = false;
var rate = 0.5;
var period = 'week';
var lim = { insp: [1, 20], hrs: [0.5, 8], calls: [0, 40], fee: [150, 1500] };
var fmtNum = function (n) {
  var r = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return r.toLocaleString('en-US');
};
var fmtHrs = function (n) { return String(Math.round(n * 10) / 10); };
var fmtMoney = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
var put = function (k, t) { var el = box.querySelector('[data-v="' + k + '"]'); if (el && el.textContent !== t) el.textContent = t; };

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

  var ratePhrase = rate === 0.25 ? '1 in 4 missed calls' : rate === 1 ? 'every missed call' : 'half of missed calls';
  var shownHrs = period === 'year' ? hrsY : period === 'month' ? hrsM : hrsW;
  var shownHrsNum = shownHrs >= 10 ? Math.round(shownHrs) : Math.round(shownHrs * 10) / 10;
  var shownRev = period === 'year' ? revY : period === 'month' ? revM : revW;
  var slash = period === 'year' ? '/ yr' : period === 'month' ? '/ mo' : '/ wk';

  put('hoursNum', fmtNum(shownHrs));
  put('hoursUnit', (shownHrsNum === 1 ? 'hr ' : 'hrs ') + slash);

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
  put('revUnit', slash);
  if (v.calls === 0) {
    put('revSub', 'No missed calls entered');
  } else if (period === 'year') {
    var jobsYr = Math.round(v.calls * 52 * rate);
    put('revSub', fmtMoney(revM) + '/mo · ~' + jobsYr.toLocaleString('en-US') + (jobsYr === 1 ? ' job/yr' : ' jobs/yr'));
  } else if (period === 'month') {
    put('revSub', fmtMoney(revW) + '/wk · ' + fmtMoney(revY) + '/yr');
  } else {
    put('revSub', fmtMoney(revM) + '/mo · ' + fmtMoney(revY) + '/yr at ' + (rate === 0.25 ? '1 in 4' : rate === 1 ? 'all' : 'half') + ' booked');
  }

  var siteW = v.insp * 2.5;
  var deskPct = Math.round((hrsW / (siteW + hrsW)) * 100);
  var bar = box.querySelector('[data-bar]');
  if (bar) {
    bar.style.setProperty('--site-pct', (100 - deskPct) + '%');
    bar.style.setProperty('--desk-pct', deskPct + '%');
  }

  // Bottom switching bar
  var vend = VENDORS[vendorKey] || VENDORS.spectora;
  var gwCost = mia ? 79.90 : 54.95;
  var diff = vend.cost - gwCost;
  var savNumEl = box.querySelector('[data-v="savNum"]');
  if (vend.cost === 0) {
    put('savNum', '$' + gwCost.toFixed(2) + '/mo');
    put('savYr', mia ? '(Founding $54.95 + Mia $24.95/mo)' : '(30 days free for first 10 founders)');
    if (savNumEl) savNumEl.classList.remove('is-save');
  } else if (diff >= 0.5) {
    put('savNum', 'Save ' + fmtMoney(diff) + '/mo');
    put('savYr', '(' + fmtMoney(diff * 12) + '/yr on ' + (mia ? 'Founding + Mia $79.90/mo' : 'Founding $54.95/mo') + ')');
    if (savNumEl) savNumEl.classList.add('is-save');
  } else {
    put('savNum', '+' + fmtMoney(Math.abs(diff)) + '/mo');
    put('savYr', mia ? '(adds Spex voice + Mia 24/7 receptionist)' : '(adds Spex voice + Spex Business)');
    if (savNumEl) savNumEl.classList.remove('is-save');
  }

  if (mia) {
    put('tag0', 'Mia 24/7 receptionist');
    put('tag1', 'Spex voice reports');
    put('tag2', 'Spex Business');
    put('tag3', 'Free office staff');
  } else {
    put('tag0', 'Spex voice reports');
    put('tag1', 'Spex Business');
    put('tag2', 'Online booking & payments');
    put('tag3', 'Free office staff');
  }

  put('estNote', 'Published single-inspector rates (Dec 2026). Estimates use your numbers, counting ' + ratePhrase + ' as booked.');

  var ranges = box.querySelectorAll('[data-range]');
  for (var r = 0; r < ranges.length; r++) {
    var rk = ranges[r].getAttribute('data-range');
    if (!lim[rk]) continue;
    ranges[r].value = String(v[rk]);
    var pct = ((v[rk] - lim[rk][0]) / (lim[rk][1] - lim[rk][0])) * 100;
    ranges[r].style.setProperty('--pct', pct.toFixed(1) + '%');
  }
  var sel = box.querySelector('[data-vendor-sel]');
  if (sel && sel.value !== vendorKey) sel.value = vendorKey;
  var miaBtn = box.querySelector('[data-mia]');
  if (miaBtn) miaBtn.setAttribute('aria-pressed', mia ? 'true' : 'false');
  var rBtns = box.querySelectorAll('[data-rate]');
  for (var k = 0; k < rBtns.length; k++) {
    rBtns[k].setAttribute('aria-pressed', parseFloat(rBtns[k].getAttribute('data-rate')) === rate ? 'true' : 'false');
  }
  var pBtns = box.querySelectorAll('[data-period]');
  for (var m = 0; m < pBtns.length; m++) {
    pBtns[m].setAttribute('aria-pressed', pBtns[m].getAttribute('data-period') === period ? 'true' : 'false');
  }
};

box.addEventListener('click', function (e) {
  var t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('[data-mia]')) {
    mia = !mia;
    render();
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

box.addEventListener('change', function (e) {
  var el = e.target;
  if (!el || !el.hasAttribute('data-vendor-sel')) return;
  if (VENDORS[el.value]) {
    vendorKey = el.value;
    render();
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
