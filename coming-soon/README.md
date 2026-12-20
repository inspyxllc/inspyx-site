# coming-soon/ — what inspyx.com serves

Since 2026-11-08 ~02:15Z, inspyx.com is served from this folder, in place of the old
"Inspyx Voice" site (Replit, 34.111.179.208).

**Since 2026-11-12, about 11:42Z, a push to the `main` branch publishes this folder to
inspyx.com.** Moises approved that change the same day ("Yes, all four"). Before it, pushing to
GitHub changed nothing live.

- Vercel project: `inspyx-coming-soon` (prj_gzZo96kf3nQclwNHhgVbA4zGXiuK), team moises-avilas-projects.
  It is connected to this repo, with `coming-soon` as its root directory and `main` as the branch
  it publishes. Every other branch and every pull request gets a private build of its own on
  that project (a Vercel sign-in or a share link opens it).
- So, to change the site: open a pull request, check its private build, and merge it once Moises
  has said to publish. Never push to `main` directly.
- The way back after a bad publish: put the deployment that was live before it back in its place
  (Vercel keeps them; "Promote" on that deployment), then put the repo right.
- Until 2026-11-12 the project took files uploaded through Vercel's API, not from git. Its first
  deployment was dpl_DjvxehQCQcNBswFpEmzR6KSa8psh and its last one made that way is
  dpl_HkkT16HjoTXs2zqdVSodMsVDN4hP (2026-11-09), the "Pilot coming soon" page with the pricing
  and policy pages.
- Domains on that project: inspyx.com (serves the site), www.inspyx.com (308 to inspyx.com).
- DNS at Porkbun: A @ and A www changed from 34.111.179.208 to 76.76.21.21. Mail records untouched.

## The home page (index.html)

- **The wide layout (from 960 px wide and 520 px tall).** The window is the film: its box is fixed to the
  whole window (`width:100%`, not `100vw`, so a scroll bar never makes the page scroll sideways), with no
  radius and no shadow, under the words. The words stand in a column on the left: the first screen's words,
  then each scene's card in the phone's own glass. Four properties in the wide rule size it: `--m` the side
  margin (the words' left edge and the header's two ends), `--cw` a scene's card, `--hw` the first screen's
  words, `--g` the gap between the words and the part of the window the film composes into; the type follows
  the window's width and, on a short window, its height (`min(3.6vw, 6.4vh)` and the like). The rule is written
  the same way in the stylesheet and once in the film (`WIDE_Q`); 521 to 959 px wide is the tablet's column.
  The root's ground is the sky's blue; below the film the body's ground follows the sheet, the waitlist and the
  footer (`_bars`), as on a phone. With scripts off the film's box shows its sky across the window under the
  words; a browser without backdrop blur keeps the cards' white ground. In short, the wide rule gives four things,
  each below under its name: the window is the film; the words' column on the left; the free part beside it
  (the free rectangles); and a camera told what must be seen in that free part. The wide film ends as the phone's
  approved ending does, and the page's own 3D report scene under it is never changed by the film (the owner's order
  of 2026-12-11; see "The report section"): no stage stands over the film, the film hands nothing over to the
  scene, and a tablet keeps the centred 520 px column (521 to 959 px wide), with no film across its whole screen.
  - **The free rectangles.** `_layout` reads, when the layout changes and never in a frame, two rectangles from
    the page's own boxes (`_frees`, from their offsets, so the words' entrance does not move them): `_frH` beside
    the first screen's words and `_frC` beside a scene's card, each from the words' right edge plus `--g` (read
    resolved as the story's `column-gap`, which a block box does not use otherwise) to 24 px from the window's
    right edge, and from 88 px (the header's bottom plus 16) to 24 px from its bottom. `_free(n)` gives a scene
    `_frC` on wide and exactly what it gave before on a phone.
  - **A camera told what must be seen.** `_fit(k, px, py, fx, fy, z, F)` places the point (px, py) of plane k at
    (fx, fy) of the rectangle F at a zoom of z px a unit. `_wideShots` builds the wide poses with it, in place of
    the phone's at the same keys (`_camKeys`, `_streetCam`, `_camPath`) and film times: the first screen (A: the
    garage's gable starts `--g` to the right of the headline's longest line, and the zoom brings the truck's
    tailgate to 8 px inside the window's right edge), Mia's close-up and its closer twin (B, B2: the phone on the
    dash at 0.36, 0.73 of the free part), the office's (C, C2: the tablet at 0.62, 0.75), dusk and its wider twin
    (E, E2: the whole house from the gable at the free part's left edge to the tailgate 8 px inside its right).
    The close-ups show 480 units top to bottom on a usual window, never under 1.6 px a unit and never over 2.6.
    The creeps slide across the free part's width. The timeline and `_mixPose` are as on a phone. The call's cards
    keep to the free part's band across (`_reception`), and the small copy of the report stands in it (`_rep3dAt`).
    Where the picture is wider than the travel along the truck carries the near plane across it, the post is left
    out (`_postFits`): it would stand in the picture at both of the travel's rests.
  - **The film's cards on the free part.** Every card stays in `_frC`: its left edge `CARD_LEFT_WIDE` (8) px right
    of its left edge, its top `CARD_TOP_WIDE` (104) px down, its right edge 1 px inside (4 px short of the sound
    button); `_cardSt` measures the card as the engine draws it (its four corners through `pt`) and moves it in.
    Size: `_cardWide()`, clamp(1, min(free width / 560, height / 720), 1.5), then the room the shot leaves (the
    camera keys B and C): Mia's pair from the eave to the truck's roof over `CALL_ROOMY`, its lower card's foot
    kept `CALL_GLASS_WIDE` (9) px above the cab's glass as the camera stands (4 px clear and room for its lean; on a
    600 px tall window it stood in the glass); the office's stack from
    the header to the tablet's top over `DESK_WIDE_ROOM` (336). The office's stack hangs over the tablet, its right
    edge `DESK_WIDE_OVER` (0.75) of the calendar's width right of it; Mia's pair under the eave from the free part's
    left; the attic's captions over his head (`ATTIC_CAP_OVER`, `ATTIC_CAP_GAP`), the tallest stack of its moments
    kept, and never wider than the room right of the print (`_photoRight`). A card that leaves goes up to the
    header's edge, fading.
  - **The cards as objects** (`_cardObj`, wide only, none of it with motion off): a plane each (`CARD_K_WIDE`, the
    truck's 1.22): the camera's step each frame moves a nearer card further (times `CARD_PART_GAIN`, 2.5), kept over
    `CARD_PART_S` and at most `CARD_PART_MAX` px, so the stack parts while the camera moves and closes once it has
    stood still a quarter of a second; the step is taken in every frame, the letting go only as time runs; a rest turn toward its device
    (`CARD_LEAN_WIDE`: 3 degrees for a spoken line, 6 for a result); a drift of 3 px on a period of 6 to 8 s of its
    own, in whole px; at rest its corner on whole pixels, the attic's print too (its turned picture's corner, where the
    turn starts from). In daylight its shadow falls to the side of the hour's sun.
  - **The attic across the window.** `_atticFrame` on wide: min(free width / 390, (height - 88) / 440, 2.4),
    from the free part's middle; the room carried as deep as its slopes need to pass `ATTIC_REACH` (12) units
    outside both window edges (`_atticFar`, 24 to 32), with rafter pairs at 14 and 22 (`ATTIC_KS_WIDE`); a foil duct and two boxes on the right side (`_atticProps`); the
    captions at clamp(1, free width / 520, 1.3). The page's glass turns to night glass in the attic as on a phone.
  - **The words' mist.** Over the street's left part the first screen's words stand on a plate of the morning's
    mist (`_wordsMist`), in the colour `_mist` has at first light. It is a field of strength with no edge one can
    point at: full under the words, from the window's left edge to `MIST_HUG[0]` (16) px right of every line and
    button, `MIST_HUG[1]` (6) px above and below each (`_heroLines`, measured with the layout, never in a frame; a
    button, which has its own fill, counts only as far as leaves the house its room); away from them it falls off
    with the distance, a cosine over `MIST_SOFT[0]` (60) px the same way in every direction, so where two lines end at
    different widths and under the last line it rounds off instead of stepping or cornering; before the house (the
    eave's overhang below the garage's eave, the gable's slope above it, as the first screen's pose `_poseA` places
    them; above the gable's peak, the sky) it thins out over `MIST_SOFT[1]` (56) px to nothing 8 px before the wall;
    and the whole field is evened out with a box of `MIST_SOFT[2]` (2) plate px a side, three times, so the thinning
    before the house does not draw the wall's line. Its strength never changes by more than about 0.026 a px. So it
    reads as mist over the
    street's left part and thins to nothing before the house: no pale band on its wall, no bleached garage. It thins
    out within `MIST_FADE[1]`
    (90) px above and below the words, and lies thicker toward the ground (`MIST_LOW` 0.78 of `WORDS_MIST` 0.95 at
    the words' top, all of it at their foot, where the street is darkest). It rides up with the words and lifts
    (thins away) from 0.1 to 0.7 of the first screen's scroll (`MIST_LIFT`). No glass card stands behind the
    headline. The plate is one small canvas, a quarter of the size it is drawn at a side (`MIST_FADE[2]`), made once
    for a size of the window and the words' box (`_wMistMade` counts them) and drawn stretched: no blur, no gradient
    and no clip in a frame. With it the worst line at the first screen reads at 4.6 to 1 (1280 x 600) to 8.0 to 1
    (1600 x 1900); without it, 2.7 to 1 against the trees and the garage at 1440 x 900.
  - **The sky's grain.** A tall sky gradient across many hundred px of a wide window shows its colour's steps as
    bands; a fixed fine grain over it hides them (`_skyGrain`, `SKY_GRAIN`): one 128 px tile of light and dark
    specks at up to 3% strength, made once from fixed numbers (so a place keeps one picture) and laid over the sky
    as a repeated pattern right after the sky's gradient, under no blending mode; never on a phone or a tablet's
    column. The pattern is filled in the canvas's own px, from a copy of the tile made at the canvas's scale (each
    speck one px of the page, smoothed as the browser smooths it; a whole number of px a side, drawn with its
    neighbours round it so its edges wrap): filled under the canvas's 2x, the browser resampled every px of the sky
    in every frame, a fifth of a whole wide frame in WebKit. The copy (`_skyGrainAt` counts them) is made again only
    for a new scale (a new size or a step of the pixel budget), never in a scroll, so the grain keeps its size on the
    page at 2, 1.4, 1 and 0.75. Check: `widegrain` (made once at load, not again through a scroll of the whole film
    and back; drawn at the first screen; never made at 393 x 852) and `widegrainat` (the copy at the canvas's scale,
    a side of round(128 x the scale), made once at load and not again in a scroll; 1440 x 900 at 2x, 2560 x 1440).
  - **The wheel's glide** (`GLIDE`, `_filmScroll`; wide windows only). A wheel's notch moves the page about 100 px in
    one step, and a scrolling key (Space, Page Up and Down, the arrows) a line or a screen: the film would
    jump a step of a scene with it. A passive wheel listener marks a notch (a `deltaMode` other than pixels, or 40 px
    or more) and a keydown listener the keys; each only notes that one came. For 400 ms after a mark the film's time
    reads a copy of the scroll that chases the page's with a 90 ms time constant (each frame's time counted for 50 ms
    at most, on the film's clock) and takes the page's own once within half a px (`film._lastFs`; the page's own is
    `film._lastSt`). Only the film's time, the street's camera and the scroll's speed read the copy: the page, its
    glass cards, `_layout` and the switch-off at the film's end keep the page's own scroll, and the page scrolls as
    the browser scrolls it. A trackpad's small steps and a finger are never marked. It takes the page's own at once
    on a jump of more than 1.5 windows, with motion off and under a held clock (the tools scroll with no input
    event). Home and End (and the command key with an arrow up or down) are jumps, not notches (`JUMP_KEYS`): WebKit
    animates their scroll itself over about 40 frames, no step of it over 1.5 windows, so after such a key the film
    reads the page's own scroll in every frame until the page has stood still for two frames and 150 ms
    (`GLIDE.still`) since its last step, counted in the page's own steps so a loaded machine's slow frames do not
    end it early (where the page never moves, two frames and 400 ms). A link that jumps down the page (the top bar's waitlist button) scrolls
    smoothly with no mark, so the film reads the page's own scroll in every frame of it. Chrome on Windows may smooth
    a notch by itself as well; that has not been tried on a Windows machine. Checks: `glide`, and `glidejump` (a real
    End, Home and click on the top bar's link at 1440 x 900 and 2560 x 1440: the copy is the page's in every frame,
    and a Page Down after them still glides).
  - **The way down on a wide window** follows the page as on a phone: nothing holds the film's copy of the scroll
    back, and a visitor who scrolls on while he climbs down leaves him as the camera goes in. The act plays whole
    only when the scroll rests at its mark (`DOWN_WIDE`). Then the camera's carry (`DOWN_KEEP`, `_downKeep`) keeps
    him wholly inside the window, 36 px clear of its edges (on a window 600 px tall his feet reached its bottom edge
    by the door): an offset laid over the page's own place, taken only in frames the page rests within 60 px of
    where the act began; in a frame the page moves it eases back toward nothing over 0.35 s, so the picture moves
    with the page in the same frame and never jumps, and once the page has gone on 60 px it is given up for the rest
    of the act. Check: `downwide` (the six wide sizes and 1366 x 650, 1280 x 720, 1536 x 730: resting at the mark
    the act plays whole with him inside the window in every frame; scrolled on evenly at 250 px a second the copy is
    the page's in every frame; ten notches across the mark glide and end exact; rested 8.5 s, then scrolled on
    evenly for 6 s, the copy is the page's and the carry only eases back, at 1280 x 600 seen at work first).
  - **Depth under the mouse** (`PTR`, `_pointerStep`; wide windows only). The report's own test for a mouse (hover
    and a fine pointer, and a mouse's pointer events); never on touch, with motion off or under a held clock. The
    mouse's place, -1 to 1 across the window and down it, is chased with a 120 ms time constant and goes back to the
    middle when it leaves the window; the street's camera moves by up to clamp(8, 0.008 of the width, 20) px on the
    house's plane across (half of it up and down), added where the camera's breath is, so each plane shifts by its
    depth (at 1440 x 900, 11.5 px on the house, 9.7 on the far skyline, 21.9 on the mailbox). At rest the shift
    stands on a quarter px, so a still mouse adds no frame of its own: the film draws as often as with no mouse. The film's cards turn
    up to 3 degrees more toward it (2 up or down), the nearer card more (by its plane, `CARD_K_WIDE`); the page's
    glass cards never turn. The attic's room and its light do not answer the mouse (its light and the beam's cut are
    keyed on the room's geometry); only the attic's cards lean. Check: `pointer`.
  - **The pixel budget** (`BUDGET`, `PACE`, `_scaleFor`, `_paceStep`, `_budgetGo`; wide windows only). A frame costs
    what it fills: a whole 1440 x 900 window at 2x is 5.2 million px, four times a phone's screen. So a wide window's
    canvas is drawn at scale = min(the screen's density, 2, sqrt(budget / the window's px)), never under
    `BUDGET.floor` (0.75; never above the density either), the budget starting at `BUDGET.start` (5.2 million px,
    the store of a 1440 x 900 window at 2x, what every laptop drew before the budget) and moving by `BUDGET.step` (a
    quarter) at a time; at 1440 x 900 on a 2x screen that is 2 (2880 x 1800, as before the budget), 1920 x 1080 at 2x
    1.58, 2560 x 1440 at 1x 1 (its own sharpness) and at 2x 1.19: the largest stores start capped at a laptop's. A step never goes past what the window can use (the step where the scale reaches
    the density), so each step changes something. The scale is worked out again only for a new size or a step (the
    canvas is re-sized and drawn again in the same frame); the kept pictures that are made per size follow it (their
    keys hold the scale or the canvas's px; the sky's grain has its own copy per scale); the mist's plate is in px of
    the page and is not made again. The words are page text and the film's cards page elements: they stay sharp at
    any scale. A phone and a tablet's column keep the screen's density up to 2, to the px (`film.budget()` is null
    there). The pace meter (`_paceStep`) runs on a visitor's clock only (a tool's clock hands out time, not the
    screen's pace; a tool may let it read a stepped clock with `pace: true`, see the clock in home.js) and never under a
    held clock: over `PACE.n` (90) gaps after drawn frames, more than `PACE.down`
    (15%) late (over `PACE.late`, 25 ms: a missed beat of a 60 Hz screen) asks a step down; under `PACE.up` (3%)
    twice in a row a step up; a gap over `PACE.stall` (100 ms) is a tab switch or a load and is not counted. A step
    asked waits for rest: the page unmoved for `PACE.rest` (150 ms), the film's own scroll caught up
    with it (no glide) and the mouse's shift at rest; then the meter counts afresh. What a slow machine gives up, in the plan's order (`_bud.s`): first the mouse's redraws (the street
    stays where the mouse left it, `_shed(1)`), then sharpness step by step down to the floor, then the life at rest
    (`_lifeA` stands at 0, nothing is drawn at rest, `_shed(2)`), then every second frame while scrolling (a steady
    30, `_shed(3)`, counted by frames the clock moved on in); a step up gives them back in the reverse order, and above the start buys sharpness up to the
    density. The layout never changes and the film never becomes a box. For the tools: `film.budget()` (the step,
    what is given up, the budget, the budget in force with the floor's px, the scale, the steps taken), and
    `film.budgetAsk(-1 or 1)` (a step asked as the meter asks it; taken at rest); `film._scaleForce` draws at a given
    scale (the sharpness strip). Checks: `budgetstore` (six wide sizes at 1x and 2x: from the start down to the last
    thing given up and back, the canvas never over the budget in force and its rounding, the scale within 0.75 and
    the density up to 2, the steps in the plan's order both ways), `budgetrest` (1440 x 900 at 2x and 2560 x 1440 at
    1x: the canvas changes size only at rest, through an even sweep, a thumb's pass and a wheel's notches),
    `budgetorder` (1440 x 900 at 2x on a stepped clock the meter reads, 40 ms a frame while the page moves: the
    governor's steps in the plan's order, each seen given up, the page's boxes the same after every step, and at a
    full pace back up in the reverse order),
    `budgetphone` (seven phones and three tablet sizes, slowed: the canvas is the window times the density up to 2,
    no budget kept), `budgetheld` (a held clock, slowed, scrolled and a step asked: no step), `budgetturn` (a
    window turned from one layout to the other and back, twice: the film draws again each time, its canvas the size
    it had in that layout). `widestreet` reads single px of the street's colours and so draws at the density
    (`_scaleForce`) for them.
  - **The lower page on a large monitor.** From 1920 px wide (`index.html`, its own rule after the wide one) the
    calculator's inner sheet (`.calc`) grows to min(1,360 px, the window less 160), centred on the sheet's column
    by equal negative margins, its padding 56 px and its type one step up (heading 42 px, figures 52, rows 20,
    their labels 17, the estimate's note 15.5), and the waitlist's column (`.wait-in`) to 620 px. Widths and type
    only: nothing moves out of its place or its order. Check: `widelower` (1440 x 900 as before; 1920 x 1080 and
    2560 x 1440 grown; the calculator's children in the same order; never wider than the window).
  - **The wide sky.** A phone's sky is measured by its screen; a wide window's by the scene. The sun's disc, its
    glow and its wash keep the size they have beside the house on a phone (`_sunW`: `SKY_WIDE` 620 px times the
    first screen's zoom, in place of the screen's width). The sun stands where a phone has it, but across the free
    part beside the words (`_frC`), not across the whole window: by day at the hour's share of its width, at first
    light at `DAWN.x` of the first screen's free part on the far trees' line, in the evening at `SUN_X` of it on the
    far trees' layer; the moon at a tenth of it. A disc that would be cut by the window's edge fades out before it
    touches it (`_skyIn`, over `SKY_EDGE` of its radius): the camera's pull-back out of the attic brings the evening
    sun in from the right, and it is never seen cut. The clouds and the stars are counted by the window's area
    (`SKY_PHONE`, 393 x 852, a phone's 5 and 46): `_wideClouds` makes five times the square root of the area's
    ratio, each grown by its fourth root (as covered a sky as the phone's, and no phone's cloud stretched), spread
    evenly along the sky's span from fixed numbers; the stars are 46 times the ratio (and the night's ten more the
    same way). At 393 x 852 nothing of this changes the picture.
  - **The street's ends.** A wide window sees the street further than a phone ever does (to about -1,150 and
    1,050 of the house's units at 2560 x 1440), so there `_world` carries it on, drawing only what the window sees
    (`_seen`): the backyard crowns on to -1,150 and 950 (`FAR_WIDE`); both neighbours as houses on their plane in
    place of a phone's two plain boxes (`NEIGHBOURS`: a door, two windows by `_win`, a porch lamp, a drive, their
    siding and the shade under their eaves from the same sun as the house's), hazier than the house (`NEIGH_HAZE`)
    and their windows and doors softer (`NEIGH_SOFT`); one more roof beyond each, further and hazier (`BEYOND`); a
    street tree on each side's lawn (`STREET_TREES`, swaying with the film's wind and casting its shadow with the
    house's casters); the fences carried on with the neighbours' front yards open (`WIDE_FENCES`). Their porch lamps
    and then their windows light one by one at dusk at their own moments of film time (`NEIGH_ON`, after the house's
    small window), with a soft glow on the light buffer. At night the eye goes to the house: only one window a
    neighbour lights (`NEIGH_LIT`), at half a lit pane's warmth (`NEIGH_DIM`), its glow of a cooler light
    (`NEIGH_GLOW`). The street trees carry a lower tier of leaves down to `STREET_TIER[2]` (19) units above the lawn
    (`STREET_TIER`), so that where a scene's card hides a crown, what shows under it is leaves on a short trunk,
    never a bare pole. Nothing of it is drawn on a phone or a tablet's column: the
    phone's picture stays the same to the pixel. The parked car, the lamp post, birds and shooting stars stay out.
  - **Checks:** `wideonce` (one text block at a time, an even sweep and a thumb's pass, 1440 x 900 and 960 x 600),
    `widefree` (what each shot must show lies inside the free part, at six wide sizes), `widecontrast` (every line
    of the words against the picture under it, measured on a picture taken with the words made transparent: 4.5 to
    1, the headline 3 to 1, the worst 5% of each line's box aside; at the first screen at the six sizes, on the
    mist alone, no element with a background behind the headline), `widemist` (one plate a size, not made again in a
    scroll; it lifts), `widemisthouse` (the plate's own share
    of the picture, the canvas drawn with and without it, over the house's walls at six sizes: no pixel lightened by
    more than 12 levels, the mean by 2, the steepest step across or down 10 px at most 6), `widemistsoft` (the
    plate's strength changes by at most 0.035 a page px between neighbouring plate px, across or down, and is full
    under the words, at six sizes; a bank cut at the lines' ends or square under them steps by 0.07 to 0.23), `widesky` (the sun's and the moon's discs never cut by the window's
    edge at eight places and every 10 px of the pull-back, at six sizes, the sun on the shadows' side; the clouds
    and the stars grow with the window's area), `widestreet` (at 2560 x 1440 at the first screen and at dusk a
    house, a roof, a tree or a fence in every tenth of the window's width; the neighbours' windows dark at noon, and
    at night at most half of their windows lit (one at least in the window), each plainly dimmer (lit at most about half)
    and cooler (red over blue at most 0.3 of the house's) than the house's own big window; at 1440 x 900 the same picture reached from above and from below at four places, the clock held),
    `widetrees` (six sizes, dusk and night: what shows of a street tree under the cards is at least 12 px of leaves
    over at most one and a half times that of bare trunk), `widestill` (with motion turned off the first screen, noon and dusk stand still at 1440 x 900, no new mist
    plate; nothing of the street's ends or the first screen's mist is drawn inside the attic),
    and in `check_home.js` the window at six
    sizes (with the first screen's house to the right of the headline), the grounds and the tablet column's rows
    at 900 and 959 px.

**Live on inspyx.com since 2026-11-12, 11:58:20Z.** Moises said "Publish" that day, and the page
took the place of "Pilot coming soon". How it was published, and what was checked, is under
"How it was published" below.

- Moises approved the new words on these pages that day (the list W1 to W8 in the Drive folder
  "Claude Inspyx Development").
- The promise's terms (W9 and W10) are on the pricing page and in the Terms since that day: see
  "Words approved on 2026-11-12" below.
- The Spex scene's conversation is his direction and Claude's wording. He approved the scene and
  its lines as shown on 2026-11-11 ("Yes, that's well done."). On 2026-11-12 the scene moved into
  a dark attic at his word, with two new phrases that he approved the same day.
- **The report section shows the web report as a product shot** (built 2026-11-12 on the branch
  `claude/report-section-web`, and published that day at his word: shown this third draft on his
  private preview and in two pictures, and asked "Publish the redesigned report section to
  inspyx.com?", he answered "Yes, publish it" at 16:29:45Z). His words earlier that day, looking
  at the live page: "I wanted some of those to include the web dash report. And I wanted to include
  some of the special features. Like videos and live photos and things like that. Slow-mo photos
  for the flickering lights." Asked "Show the web report on the home page now, tagged 'Arrives with
  the pilot'?", he answered "Yes, show it" (14:26:55Z).
  - **His second word on it, 15:16:45Z,** as the first draft was about to be published: "I want
    a realistic address, not 1234 Main Street. It doesn't have to be a address, but it has to be
    realistic. ... I want you to also include my signature, because the reports should have, in
    fact, should have my picture and a signature of the, not just of mine, but of the inspector.
    Create whatever signature you think matches my name". He sent his photo with it.
  - **His third word, 15:32:49Z,** as the second draft (three flat screenshots, fanned) was about
    to be published: "I still don't like how literal it is. I mean, can't we make it at least look
    nicer? Some 3D graphics or something cool? And by the way, that honking PDF button up top, and
    the just like blank inspection company. Come on, we can do better than this. Make sure
    everything looks consistent and nice. This is going on my website for people to sign up".
  - **What the section is now: one stage** (`.shot`, at the top of the white sheet), in CSS 3D:
    - a phone that stands at an angle and shows the web report's first screen (the company's mark
      and name, the house, the address, the inspector's card with his picture);
    - three white cards that float in front of it: the photo of one finding (the active leak in
      the attic) marked as a 12-second video; the inspector's signature with his name and license;
      and "Download the PDF";
    - a soft glow behind and a shadow on the floor under the phone.
    The screenshots are no longer laid out as pictures to read: they are parts of one scene.
  - **How it moves.** The phone turns toward the reader as the stage scrolls in, and the cards
    slide in from the sides: `home.js` writes `--p` (0 to 1) on the stage and the stylesheet does
    the rest. With a mouse, the scene leans a little toward the pointer (`--mx`, `--my`); a touch
    screen never does. The cards drift slowly, each at its own pace. With "reduce motion" on, the
    stage is still, in its resting pose.
  - **Three measures that must stay as they are:**
    - On a phone the stage runs from edge to edge and cuts off sideways what stands out
      (`overflow-x:clip`): a card on its way in must never make the page wider than the screen.
    - On a phone the phone stands 88 px above the sheet's top edge, over the film. Not more: the
      film's last card leaves about 104 px ahead of the sheet (`.scene-last`), and a phone standing
      higher covers the card's last line on its way in.
    - On a wide screen the stage stands inside the sheet. Standing out, it covered a corner of the
      film's picture. The whole scene (its markup, its styles and its own script) is pinned by
      the check `shotpin`: the owner's order of 2026-12-11, and it is changed only on his word. There too it runs the sheet's full width (into its 40 px side padding): at
      the narrowest wide window (960 x 600) the stage's own cut otherwise shaved the two side cards.
    Between 600 px and the wide layout (which starts at 960 px wide and 520 tall: a tablet upright, a phone on
    its side, a narrow window) it is the phone's
    scene, 1.3 times the size.
  - **How the pictures are made:** first `tools/report_sample_touch.js` prepares the sample, then
    `tools/report_pictures.js` takes the pictures from the real report page (branch
    `claude/web-report-bar`: the report page with its quieter top bar) showing it: the first
    screen, the finding's photo, and the signature. The sample is private and is not in this repo.
    - The address is "7314 Willet Marsh Ct.", Tampa, FL 33635. It is invented. On 2026-11-12 the
      Census Bureau's address service knew no such address and no street of that name. (The
      placeholder it replaces, "1234 Main St.", matched a real address in Tampa.)
    - The inspector is Moises himself: his name, his photo on the inspector's card, and his own
      Florida license number, HI18352 (a public record). He sent the photo for this. Only the
      rendered picture is in this repo, not the photo's file.
    - The signature was made for his name in a pen-like hand (the Mac's "Savoye LET", tilted a
      little). It is not his real signature.
    - The company, "Avila Home Inspections", is invented (a web search on 2026-11-12 found no
      Florida business of that name; that is not proof there is none). So are the client "Rachel
      Whitaker", the agent "Dana Okafor", the telephone numbers (555 numbers) and the date. The
      email addresses are taken out.
    - The sample's line "Associations: InterNACHI (CPI)" is taken out (`--no-associations`): with
      a real person as the inspector, the page must not say he belongs to a body he has not told
      us he belongs to.
    - Two things are added to what the report page draws: the number plate of the car in the
      cover photo is blurred, and, on the home page's own card, the video's marks on the finding's
      photo (a "Video" label, a play button, "0:12").
  - **What is ahead of the app,** and why the section carries the tag "Arrives with the pilot":
    no client can open a web report yet (the page is written, its tables are in the database,
    its function is not deployed, and the app cannot publish a report); and the app records
    video and slow motion today, but a report shows a clip only as its still frame. So the
    sentence under the stage promises that clips will play in the web report by the pilot.
  - **Not shown: "live photos".** The app has none in Apple's sense (a photo that moves). He has
    not said yet which kind he means.
  - **The words** were drafted by Claude. He was shown the section with them, and his "Yes,
    publish it" (16:29:45Z) was his answer to the section as a whole; he was not asked about
    them one by one. They are: "Your client opens the report as a web
    page, with the PDF one tap away. A dripping leak plays as video, a flickering light in slow
    motion."; the tag "Arrives with the pilot" in this new place; "From a real Inspyx report,
    with the details anonymized." (it was "Pages from a real Inspyx report, with the details
    anonymized."); on the cards: "Video", "0:12", "Recommendation", "Active leak", "Attic",
    "Inspector of record", "Moises Avila", "License HI18352", "Download the PDF"; and the three
    pictures' descriptions for screen readers. In the sample itself: everything listed above as
    invented.
  - **Asked of him with the publish, not answered yet:** whether the invented company name
    "Avila Home Inspections" stays; whether "Moises Avila" is the spelling he wants (he dictated
    "Moses"); what he means by "live photos".
- **The Spex Business scene was rebuilt on 2026-11-12**, at his word: "we don't have a section that
  includes Spex Business yet… something like the email auto scheduler, that schedules in jobs for
  you based on emails you receive or website forms filled out". Its new words (the card's paragraph
  and every line in the film) are Claude's wording. He approved them the same day: see "Words
  approved on 2026-11-12" below.
- **Mia's scene became a phone call the same day**, at his word ("Yes, do Mia"), so that all three
  scenes are told the same way: two parties talking, then what came of it. The caller's two
  questions and Mia's two answers are Claude's wording, and he approved them that day too.
- Before a change is published it can be seen at a private address: every pull request gets a
  build of its own on the live Vercel project and on `inspyx-site-test` (see "The test address"
  below).

The new home page follows one job from the first call to the finished report. It was built from
the phone mock-up Moises approved on 2026-11-10 ("the original", kept on the branch
`claude/home-page-mockup`), and on a 390 x 844 phone it draws the same picture as that mock-up.

**How it stands against the mock-up** (`tools/compare_mockup.js`, counting every pixel that differs
at all). When first built, 17 of 18 frames from the first screen down to the form were identical
to the mock-up to the last pixel, and the 18th differed in 8 pixels by 1 step of 255. As visitors
get the page, the three report pictures also differ inside themselves: the page serves them as
WebP where the mock-up carried JPEG (at most 12 steps of 255).

Changed from the mock-up on purpose since then:

- **The footer** no longer links Switching, Reliability and Your data (those pages are not on
  this site), and its email and phone are links. A line under the form states the guarantee's
  condition. The form really sends.
- **The inspector on the roof was redrawn** on 2026-11-11, at Moises's word. In the mock-up his
  whole head was the hair colour, which read as a brown face above tan hands. Now his face is the
  very same skin colour as his hand, his hair shows only at the back of his head under the cap,
  and his sleeve is the navy shirt he wears in the Spex scene.
- **The Spex scene was redrawn** the same day, at his word: "I want the iPhone normal sized. I
  don't need a close-up of this ridiculously undetailed camera app. Secondly, the captions should
  be the inspector and specs talking to each other". He now stands at the panel with the iPhone
  in his hand at its real size, and the scene is a conversation: his words in white captions,
  Spex's answers in black ones. The scene does what Spex says: the camera comes up, the light
  comes on, the flash fires. The scene's stretch of page is 2,400 px, where the others are 1,300.
- **The inspector at the panel was redrawn** on 2026-11-12, at Moises's word. He saw the live
  page on his iPhone: "the guy's body is abnormally wide and long ... he doesn't look like a
  normal human being". His body was one orange slab, two and three quarter heads wide, that ran
  off the bottom of the screen with no waist and no legs, and his arms were two thin bars. On a
  phone with Safari's bar tucked away the slab was four heads long: on a person that reaches the
  knees. He is now drawn to a man's proportions, counted in heads: shoulders a little over two
  heads wide with his arms, the hem of his vest three heads below the top of his head, his jeans
  and two legs under it, and arms that are thicker above the elbow than below it. His head, his
  hand and the phone are where they were, because the captions' lines end at them. The figure is
  `_shotD` in `home.js`; a figure that is cut off by the bottom of the screen needs its waist
  and legs drawn all the same, because a phone shows more of it once its bars tuck away.
- **The Spex scene moved into a dark attic** on 2026-11-12, at Moises's word (live since
  13:47:32Z that day, pull request 11): "it'd send a
  bolder statement to have them like in an attic and have you talk to specs and have them turn
  the flashlight on and the flash on to take photos and basically light up the dark attic".
  Until then he stood at an electrical panel on an outside wall, in daylight.
  - **What happens.** The attic is dark: a little daylight through the vent in the far gable,
    his outline, and his phone's screen. "Hey Spex, open the camera." brings the camera up, still in
    the dark. "Put the flash on, put the light on, and zoom in 4×." brings Spex's light on:
    it opens a patch of the attic and shows a stain under the roof, where a vent pipe goes
    through it, and the phone's camera closes in on it. "Okay, now take it." fires the flash, which lights
    the whole attic for an instant. The photo is filed under Attic.
  - **It is true to the app.** The app's camera has a work light and a flash that Spex switches
    (`lib/src/shell/phone_camera.dart` in the app's repo: "Work light and flash."). The light
    belongs to the camera, which is why the camera opens first.
  - **How it is drawn** (`_shotD` in `home.js`). The whole attic is drawn as it looks lit, in
    one-point perspective toward the far gable: every pair of rafters is the far gable's
    triangle again, some number of times nearer. Then the dark is laid over it as one layer:
    even before the light comes on, with a bright patch where the light falls once it is on, and
    almost gone for the instant of the flash. The stain is `_stain`; it is drawn flat and laid on
    the roof's slope, and drawn again, straight on, in the phone's camera view.
  - **The page under the film** on a phone takes the colour of the attic's floor at that moment
    (`_atticGround`): dark, a little lighter once the light is on, bright for the flash.
  - **The words.** Five of the scene's lines are as Moises approved them on 2026-11-11. Two
    phrases are new with the attic: "Spex, open the camera." (it was "Spex, take a photo of that
    breaker."; since 2026-12-19 it is "Hey Spex, open the camera.", see "The wake word once" below) and "Filed under Attic" (it was "Filed under Electrical"). He approved both, and
    the scene, on 2026-11-12 at 13:41:27Z: see "Words approved on 2026-11-12" below.
  - **Checks.** Three self-checks read the film's own brightness: the attic is dark before the
    light, the light opens a patch that is bright against the half-dark, and the flash lights
    all of it.

- **The Spex Business scene was rebuilt** on 2026-11-12, at his word (above). In the mock-up three
  small chips over the tailgate turned a question into "Reply ready" with a Send button. Now the
  scene shows the office running itself while he is on the roof: an email comes in from an agent,
  Spex Business replies with the time and the price, and the job lands on his calendar; then the
  same from the form on his website. The calendar starts with the job Mia booked by phone in the
  scene before, and ends with three, each tagged with the door it came in through: Phone, Email,
  Website. A ring spreads from the tablet as each request lands. The scene's stretch of page is
  1,300 px, its three moments played on the film's clock. The camera stops in a slightly different place over the tailgate, to leave the cards
  room.
- **The header links Pricing** on wide screens (2026-11-12). On phones it keeps to the logo and
  the button: there is no room for more.
- **Mia's scene is a phone call** since 2026-11-12, at his word ("Yes, do Mia"). In the mock-up
  three small chips came up over the truck: "Incoming call", "Mia answered", and the job on the
  calendar. Those three are still there, with the call between them: the caller asks what callers
  ask (the price, then a time) and Mia answers, the caller's words in white cards and Mia's in
  black ones, the way the Spex scene shows a conversation. The phone on the dash rings until Mia
  answers, stays lit through the call and dims once the job is booked. The time she books,
  "Tomorrow, 9:00 AM", is the first line of the calendar in the Spex Business scene, marked
  "Phone". The scene's stretch of page was 2,300 px; on the local branch it is 1,300 px, and the call is
  three moments on the film's clock (see "Mia's call in three moments" below).

The comparison now leaves all three scenes with a sequence out, from the moment each one's clock
stops, and compares what follows them further down the page. Of its 11 frames (measured on
2026-11-12 with `--same-pictures`):

- 3 are identical to the mock-up to the last pixel;
- 4 differ only where the inspector on the roof is drawn (the camera arriving at the truck, up to
  the moment the phone starts to ring, is among them);
- 3 differ in at most 150 pixels, by at most 10 steps of 255, inside the three tilted report
  pictures. Nothing in the page changed there: the browser draws a tilted picture a touch
  differently once it sits more than about 8,000 px down a page, and Mia's longer stretch pushed
  the pictures past that. The real page against itself shows the very same 150 pixels when only
  Mia's stretch is set back to 1,300 px, and none at 2,100 px or more;
- one differs in the same 8 pixels as before.

- `index.html` holds every word and all the styles. `assets/home.js` draws the film and runs the
  calculator and the form. No libraries, no web fonts, no cookies, no trackers.
- **Phones:** the film fills the screen behind the page (a fixed canvas) and glass cards tell the
  story over it. The page scrolls the normal way. The canvas is as tall as the screen with the
  browser's bars tucked away; the scene is composed for the shorter screen you see first.
- **Behind Safari's bars on an iPhone** (iOS 26). Safari floats its own bars over the page and
  colours what shows behind them itself. Measured on 2026-11-12 in the iOS Simulator (iPhone 17,
  iOS 26.2), with test pages in loud colours:
  - behind the bottom of the screen, with Safari's bar open: the page that scrolls. A picture
    pinned to the screen, like the film, stops at the bar (making the film taller did not help);
  - behind the bottom, with the bar tucked away, as it is while you scroll: the `body`'s
    background. A strip pinned to the bottom of the screen changes nothing there, and neither
    does the `html` element's background;
  - behind the top: the background of whatever is pinned to the top edge when the page loads,
    here the film's box as the stylesheet colours it, morning blue. Safari reads that once. A
    colour set later by script, a forced new layout, a nudge of the box and a `theme-color` tag
    were tried, and none changed it. So the top stays morning blue down the whole page, over the
    wall of the Spex scene, the dusk and the black waitlist too. That is known and left as it is.

  Left alone, the bottom was a white strip under the street: about 98 px tall with the bar open
  and 58 px with it tucked away. So on phones `home.js` (`_bars`) keeps two grounds in step with
  the picture: the story's own ground (`[data-story]`) takes the colour of the film's last row,
  the street in the light of the hour or the wall in the Spex scene; and the `body` takes the
  colour of whatever lies at the bottom of the screen: the film's last row, the white sheet, the
  black waitlist, the white footer. Everywhere else those grounds lie hidden, and on wider
  screens nothing is set. The first try, published at 11:58Z that day, set only the story's
  ground and so mended the strip only while Safari's bar was open; the body's ground followed
  the same day.

  **Corrected the same day, after a scroll by finger down the whole live page (14:00Z to 14:15Z):
  the strip does not follow the film.** The page's code does what is written above: a copy of
  the page that reported its own colours while it was scrolled showed the `body` and the story
  dark in the attic, bright for the flash, and white over the sheet. But with Safari's bar at
  the bottom, Safari takes the colour for what shows behind the bar once, early in a visit, and
  keeps it. On the live page the strip stayed the first scene's street grey (84, 80, 80) in the
  attic and under the white sheet; on the copy it stayed (84, 88, 92) in two runs. Tried, and
  none of it made Safari take a new colour: the page's own later changes of the `body`'s
  colour; the bar opening again; the bar tucking away again; a change of one step and back once
  the scroll had come to rest. Only with the page at rest and the bar never yet tucked away did
  a colour set by script show, through the open bar.
  - **What a visitor sees** on an iPhone with Safari's bar at the bottom (the way iOS ships): the
    strip under the bar suits the street scenes, is lighter than the attic's floor, and is grey
    under the white sections. On an iPhone with the bar at the top (Moises's) there is no strip:
    the page runs to the bottom of the screen.
  - **What was wrong in the claim.** That the body's ground makes the strip follow "the white
    sheet, the black waitlist, the white footer" was checked in Chromium, where the self-check
    reads the colour the page sets, and in Safari only in the first scenes, where the colour
    hardly changes. The self-check proves the page's code, not what Safari draws.
  - **Two tests spoiled themselves that day,** both in the same way: the test page changed the
    page. In the morning a probe put a fixed box of its own on the page; in the afternoon a
    reporting page switched `_bars` off. A page for testing this must add nothing and change
    nothing: it may only report (a `fetch` to the test server), and the scroll must be by finger.
  - **Open.** Either find what makes Safari take a new colour, or decide which one colour serves
    the whole page best. Until then `_bars` stays as it is: the colour Safari keeps is the
    street's, which suits most of the film.
- **The film** is drawn in code. Scrolling sets the film time: 1 at the top of the page, then one
  unit for each scene's stretch of page (`data-scene="1"` to `"4"`). With "reduce motion" on, each
  scene holds still at its start and then at its end.
- **Three scenes have a sequence in them**: Mia's scene and the Spex Business scene (1,300 px each,
  like a scene without one) and the Spex scene (1,600 px, or the window's height plus 756 px
  where that is more). Mia's call and the office play their moments on the film's own clock, so their
  clock runs straight through. In the Spex scene `SEQ_HOLD` in `home.js` says where the scene is
  fully on; its clock does not
  stop (`SEQ_FLOWS`): past that point it flows on, slower, to the end of the stretch. With "reduce motion" on, each
  piece of a sequence is a still of its own. A sequence starts once the page's card has settled.
  On a very tall window (a large monitor at full scale, or one turned upright) the card settles
  late, so there the sequence starts sooner and always keeps 900 px of its own inside its
  stretch. Until 2026-11-12 it ran on past the end of the stretch on windows taller than about
  1,540 px, and was cut off as the next scene came in.
- **How the film keeps time** (since 2026-11-26, on the local branch `claude/home-animations`. Not published:
  it goes live with the whole new film, on Moises's yes). His answer of that day to what should happen when a
  visitor stops scrolling in the middle of a scene: "Finish the moment, then wait". Until then every motion in
  the film was tied to the finger: a card was as far in as the scroll was through its 40 px of page, and whoever
  stopped there kept a half-faded card (9 of 35 frames of a strip through the three conversations showed one).
  - **Scrolling picks the moment, the clock plays it.** Where the camera stands, the hour of the day and what
    holds still follow the scroll position exactly, as before. What *happens* is a moment: a card lands, his arm
    brings the phone up, Spex's light strikes, the flash fires, a ring spreads from the phone. The scroll only
    decides that a moment has been reached; it then plays in its own time, the same for a slow thumb, a flick or
    a mouse wheel, and the next one waits for more scrolling. Three small pieces of `Film` in `home.js` do it:
    - `_on(key, u, at)`: has the scroll reached this moment? On once the sequence's position `u` passes `at`,
      and off again only 0.012 lower, so that a finger resting on the line cannot make a card flutter.
    - `_to(key, target, w, z)`: a value on a spring. It goes to its target in its own time: `w` is how quick,
      `z` how damped (under 1 it passes the target a little and comes back, which is the small bounce of a card
      landing). Each step is the spring's exact answer for the time that has passed, not a sum of small slices:
      so the motion is the same at 30, 60 and 120 frames a second, and nothing is left over from one frame to
      the next. (Slices of 1/240 s were the other way to do it. They are worth their cost where a target moves
      all the time; here a target only changes as a moment is reached.)
    - `_shot(key, u, at, life, rest, group)`: something that happens once and cannot be parked on. It starts as
      the scroll crosses `at` going down the page and never on the way back up, lasts `life` seconds, and does
      not start again within `rest` seconds (moments that name the same `group` share that rest: the two rings
      of a scene never go off on top of each other). The attic's flash is one: full in two frames, gone within a
      quarter of a second, and the dark sits a little deeper for a while after it. So are the burst as Spex's
      light comes on and the rings. None goes off while the page flies past at more than six screens a second
      (`RUSH`): that is a link's glide down the page (measured: up to 35 screens a second), not a visitor. The
      speed is read two ways, evened out over about 80 ms and over the last frame alone (`_speedNow`), and either
      one above RUSH holds the moment back: a glide that begins just before a moment reaches it before the
      evened-out speed is up (his climb into the attic went off that way).
  - **When nothing plays** (`this._snap`) everything is simply in its finished place, and a one-off moment that
    was playing is over: with "reduce motion" on (the stills, as before); while a tool holds the clock; after
    more than 0.4 s between two frames (a tab that comes back); after a jump of more than 0.8 of a screen in one
    frame (a link, a reload part-way down the page). While things land finished, `_on` has no memory of the way
    a line was crossed: a place on the page then has one picture.
  - **One clock.** Everything in the film that takes time reads one clock, in one place (`_tick`): the moments,
    what moves by itself in the picture (wind, voices, dust), and how often the film draws. Nothing in the film
    asks the browser for the time in any other way (no `performance.now`, `Date.now`, `setTimeout` or
    `setInterval` in the class `Film`). ONE named exception: while a recorded line is heard (sound switched on),
    that line's clock is the sound system's own time, the place the voice has reached less the output delay (see
    "The voices").
    - For a visitor the clock is the time stamp the browser hands to each frame. A frame counts for 50 ms at
      most: a stutter slows a moment, it does not make it leap.
    - A tool can hand the film a clock of its own, before the page's scripts run:
      `window.__inspyxClock = { now: function () { return ms; }, mode: 'step' or 'hold', pose: { flash: 0.08 } }`.
      With `mode: 'step'` (a recorder) the film moves on by exactly the time between two readings, however long,
      and a frame with the same reading as the one before changes nothing. With `mode: 'hold'` (the picture
      tools: `tools/shots.js` hands over such a clock) time stands still and everything is in its finished place
      at every frame. A one-off moment shows in a held picture only if `pose` names it, at that many seconds
      into it: the flash is at its brightest from 0.035 to 0.12 (`node tools/shots.js out 390 844 --pose=flash:0.08 -- talk:0.8`).
    - The safety net, for a tool that knows nothing of this and only pins the frames' time stamp
      (`tools/compare_mockup.js`, and any older tool): with no clock object, a stamp that has never moved, or
      the same stamp three frames in a row, counts as held. A browser never hands out the same stamp twice.
    - For the checks, `film._force = { flash: 1 }` holds the flash at a level while it is set, on any clock.
    - The film says what it is doing: `film._mode` (`live`, `step` or `hold`), `film._held`, `film._moving`
      (a moment is playing), `film._speed` (the scroll's speed in px a second, evened out over 80 ms).
  - **For the tools: `film.settle()`, `film.rest()`, `film.wake()`.** `settle()` puts whatever is on its way in
    its finished place, ends a one-off moment that is playing, and draws the picture again before it returns: the
    very picture of that place reached in one jump. `rest()` is a promise, kept at the end of the first frame at
    which nothing is on its way any more (after a jump: the next frame; after a small step: once the card has
    landed). `wake()` asks for a frame if none is on its way.
  - **Draw on need.** The film asks for one frame at a time and draws:
    - every frame while the page is scrolled, a moment plays (`this._moving`) or the picture's size changes;
    - what only moves by itself (`this._life`, said by whatever draws it) at its own pace (`LIFE`): 30 frames a
      second where a voice, a ringing phone or the attic's dust shows, 10 for clouds and treetops. The pace is a
      beat of the film's clock (drawn when the clock enters a new beat of 100 or 33.3 ms), not a wait counted from
      the last frame drawn, so after any stretch drawn at every frame (a scroll, a moment, a journey of the man) the
      film draws the very frames it would have drawn without it. Check: part `upright` (9), a journey unset past
      its last frame against a load that never set one, 1 to 61 frames after;
    - nothing at all with "reduce motion" on or with a held clock, while nothing is scrolled.
  - **The light kit.** A light in the film (the sun's wash, the windows at dusk, the ringing phone in the truck,
    the attic's vent, Spex's beam and its pool, the strike, the flash, his phone's glow) is a soft falloff added
    onto the picture. Filled as a gradient under `lighter`, WebKit pays 2 to 5 ms for each fill; laid on from a
    small ready-made canvas it pays next to nothing, for the same picture (held-clock pictures at 17 places,
    phone and desktop: on average under 1 level apart, nowhere more than 16, in a handful of pixels).
    - `_lightBmp(key, size, stops, rgb, along)` makes such a canvas (128 or 256 px, round or along a line) once
      and keeps it, under its key and its colour taken in steps of 4: a light whose colour drifts with the hour
      is made again now and then, not at every frame. The 96 used last are kept (the whole film walked twice
      makes none again). The sky's glow round the sun and every puff of its clouds are such canvases too (they were
      seventy radial gradients filled each street frame, about a millisecond in WebKit; the picture moved by at most
      6 levels, under 1% of the pixels by more than 2). Only canvases in memory: the
      page's security rule (`img-src 'self'`) allows no `data:` or `blob:` pictures.
    - `_glow(ctx, bmp, x, y, r, a)` lays a round one on, `_beam(ctx, bmp, x0, y0, x1, y1, half, a, clip)` one
      along a line inside a shape (the beam, the daylight falling from the vent). Strength is `globalAlpha`.
    - **The attic's dark is light, not a veil** (`LightBuf`). A canvas a quarter of the picture's size holds
      how much light falls where: `ambient(a)` darkens it everywhere, `add(bmp, matrix, clip, c)` lays a light
      bitmap on it, `shadow(polygon, a)` paints dark back, and `apply(ctx, dpr)` multiplies the picture by it,
      once a frame. The attic's dark is night blue, not black, which a multiply cannot give: a second canvas of
      the same size holds that blue as deep as the dark is, and `apply` adds it on (with a black dark it would
      not be needed). For now it is filled to give the old veil's picture exactly (the same falloff around the
      stain, `amb` and `core` as before); the attic's real light, with pools and shadows, is built on it later.
      `at(x, y)` works out the light at one point from the same numbers, without reading a pixel.
    - The check: no gradient is filled under a blending mode anywhere in the film, a second walk through the
      film makes no new canvas, and an attic frame multiplies once (`tools/check_film.js`).
  - **The cuts: one scene a frame.** The way into the attic and out of it used to be dissolves: for 0.2 of film
    time each way the street and the attic were both drawn, the attic in a second canvas as big as the film
    (5 MB on a phone), and laid over each other (the man over the truck, rafters over the dusk house). Those were
    the film's dearest frames. Now a frame draws one scene, and a cut has a place of its own on the page:
    - `CUTS` in `home.js` is the table: at film time 3.46 into the attic, through its own dark (night blue); at
      4.46 out of it, through light (warm white). Each takes half a second, by the clock, once the scroll passes
      its line: the picture closes into that colour, the scene is changed under it, and it opens again. Back up
      the page the same cut plays the other way. The way into the attic is now the flight in through the gable
      vent (see "The way in"); the dip into the dark stays as its fall-back (`?in=cut`), and its check runs there.
    - The scroll must go 0.01 of film time past a line (`CUT_BAND`), either way, before a cut changes its mind:
      a finger resting on the line cannot make the scenes flicker. A cut turned back half-way opens again on the
      scene it came from.
    - While things land finished (a jump, "reduce motion", a held clock) no cut plays: a place shows its scene,
      uncovered. So a held picture at 3.45 is the street, at 4.45 the attic.
    - `_cut(T)` keeps the state; `film._cutNow` says what the last frame drew: `{ scene, veil, col }`. The
      page's grounds follow the cut's colour as it covers the picture.
    - The check: at film times 3.45 and 4.45, and in every frame of both cuts scrolled slowly down and back up,
      no frame draws both scenes and no canvas as big as the film is laid on; each cut closes, swaps and opens;
      a finger trembling across a line does not cut (`tools/check_film.js`).
  - **Sun and shadow: the hour as a shape.** The street's light is not only a colour: the sun has a place, and
    things cast shadows from it and catch its light on the edges that face it.
    - The sun (`_sunGeo`, kept as `film._sun` each frame) comes from the light of the hour, so from film time and
      nothing else: its height, how far a shadow reaches per unit of height (at most `SHADOW_CAP`, 3.5), the way
      shadows fall (to the right in the morning, under things at noon, to the left in the evening), the side it is
      on, how low it is, and how strong a shadow is (none once it has set: they fade as the report's pages settle).
      Film time runs straight through every outdoor scene, so the sun simply goes with it: the day never stops
      while the page moves outdoors and never goes back (check `sun`: frame to frame on an even sweep, and no
      shadow's far end more than 8 px in a frame at a thumb's pace). The man's shadow on
      the roof and the ladder's rails on the wall fall the same way.
    - The ground (`_gp(x, v, h)`): a point x across, v in front of the foot of the house's wall and h above the
      ground, as a point of the screen for this frame's camera. Over the lawn (`LAWN` deep) it goes from the
      house's layer to the street's as the lawn's own fill does; beyond it the street's layer (`ROW` rows to a unit).
      Every shadow is worked out on this one ground, so all of a frame's shadows agree on where the sun is.
    - The house is one house (`ROOF_MAIN`, `ROOF_CAP`, `ROOF_GABLE_SH`): its main roof runs the house's whole width
      behind the garage's gable, a cross gable, its ridge at its own height to above the garage's left wall and its
      left end slanting as its right end does, with its own dark edge; the eave's trim runs under it the whole way.
      The ridge's cap is as wide as the gable's rakes, so the gable's peak meets the ridge with no notch of sky. The
      gable stands in front of the roof behind it by its own shade on that roof (thrown across by the hour's sun, at
      most `ROOF_GABLE_SH[0]` units, under `multiply` as every shade) and a thin dark seam along both rakes, both cut
      to the roof's outline by `_clipConvex` (no clip of the canvas). The film keeps no picture of the house: it is
      drawn in every frame. Check: `houseroof` (the points between the rakes and the ridge drawn as roof, and beside
      the peak as the ridge's cap, at the first screen and along the way in, at 393 x 852 and the six wide sizes).
    - Cast shadows (`_casters`, `_castDraw`): the house and the garage (boxes with their roof and gable, the
      chimney), the man on the roof (his outline in his pose, `MAN.roofOutline`), the shrubs, the ladder, the truck
      (bonnet, cab and bed) and stripes from the backyard trees (only while the sun is low). Each is the hull of
      its footprint and of its top points moved along the sun's way, cut to the ground in front of the house's
      wall, and all are filled at once as flat polygons in the key's shade colour under `multiply` (no blur, no gradient, no extra canvas; where two meet it is not
      darker). They lie under what stands on the ground (the truck's old oval only after sunset, below). On the house's front, the
      eave's shade deepens as the sun climbs (`EAVE_OV`, `EAVE_MAX`) and in the morning the garage shades the wall
      beside it; both are flat polygons too (`_shade`). `film._shadowsNow` keeps the frame's shadows for the checks.
    - The page's ground under the film (`_groundCol`) is darkened the same way when a shadow lies over the film's
      last rows at the right-hand end, point by point at five points down those 40 rows (see "Planes of depth").
    - Rims (`_rim`): thin strokes of the sun's colour added on (`lighter`, a flat colour) along the edges that face
      the sun: the ridge, the roof's end and the chimney's side on the sun's side, the chimney's top, the gable's
      rakes (the one toward the sun the stronger), the truck's roof line and its end toward the sun, and the crowns of
      the shrubs and the backyard trees. `RIM_W` px wide, at most `RIM_A` strong (wider or stronger reads as an
      outline), stronger the lower the sun, gone at noon and after sunset. The chimney's shaded side crosses over
      from one side to the other as the sun goes over, instead of flipping.
    - The fronts face away from the sun behind the house: with a low sun the walls, the doors and the truck's side
      take up to a quarter of the key's shade (`front`). The sky's streaks on the window panes and on the cab's glass
      slide across them with the sun, cut to the glass as polygons (never a clip).
    - After sunset the street is its old picture. Everything above follows the sun's strength through `q`
      (`film._sun.q`: 1 from half strength up, 0 at none): the rims, the fronts' shade, the streaks' slide, the
      ladder's rails and the man's shadow fade back to the old sunless drawing, and the old soft oval under the truck
      comes back as the cast shadow goes (`film._sun.oval` = 1 - q; `film._ovalNow` is what the last frame drew).
      Every daytime hour is above half strength, so the day keeps the sun's picture whole; the street behind the
      report's pages is drawn pixel for pixel as before the sun had a place.
    - The check (`tools/check_film.js`, part `sun`): the truck's shadow on the first screen reaches at least twice
      as far beyond its footprint as in the office; the shadows fall to the right on the first screen and to the
      left in the evening's pose; none is drawn while the attic is the picture or once the report's pages are up;
      with the clock held, the first screen, the call, the office and the evening's pose are each one picture with
      the same shadows from above and from below; and where a shadow lies over the film's last rows at the right-hand
      end, the page's ground darkens by as much as those rows do (the place drawn once more without shadows, to
      compare); after sunset the oval is whole, the fronts take no shade and nothing casts, and from half strength
      up no oval is drawn. Each has an undo entry it catches.
  - **Planes of depth.** The street is laid in planes, each at a depth of its own (its `k` in `_pt` and `_layer`:
    a plane at k slides k times as far as the house for the same move of the camera), so the travel reads as depth.
    - The road runs on toward the visitor (`ROAD_K` 1.75, `_road`): past the truck, a dashed centre line at
      `LINE_K` 1.44 and the near kerb with a verge of grass beyond it. The kerb and the verge never rise into the
      composed picture: they are only seen below it, where the canvas is taller (`_roadRows`).
    - The near plane (`NEAR_K` 1.9, `_nearPlace`, `_nearSee`, `_near`), over the truck: a mailbox on its post in the
      first screen's bottom-left corner (`MAILBOX`: its middle at 8% of the width, its foot 40 px above the composed
      picture's bottom in the first screen's pose as the camera stands there at rest, its breath at life time 0
      included: `_breathe`), which keeps to the left 16% of the width (`MAIL_LEFT`: it fades
      out before its right edge would pass that); and one post on the visitor's side of the street that crosses the
      screen during the travel along the truck (`POST`: in the middle of the travel its top 45% of the way from the
      beltline down to the picture's bottom, its foot 28 px below the wheels, so it always stands under the
      beltline, where the bead rides and the tablet hangs). The post is in the picture only while the camera's
      place (`_camS.lead`) is between leaving the cab (`_ckAt.go`, after the call's put-away) and the tailgate
      (`_ckAt.office`, before the office's first moment), never in the attic; in the stills, film time 2.06 to 2.55.
      While things play it is also kept out while a card of the call or of the office was up in the frame before
      (`_callUpWas`, `_deskUpWas`, as the camera waits for them): on a quick scroll back the call's cards come up
      while the camera is still out along the truck. When the cards have just gone, `_nearHeld` asks for one more
      frame to bring the post back. Where everything is in its finished place the frame before may be another
      place's, so there only the camera's place counts (it then stands at the place itself).
      Their shadows go through `_casters` on a ground of their own (`_gp` from `NEAR_V` on) and are laid by `_near`
      over the truck, not by `_castDraw`; their sunlit edges through `_rim`.
    - The far plane (`SKY_K` 0.62, `_skyline`, `_skyArt`): a hazed skyline of far roofs and trees (`SKYLINE`) behind
      the backyard trees, the hour's haze laid thick on it and a little of the sky's top, so it is paler and bluer
      than anything in front; kept low where the evening's sun stands. Close to the truck (`SKY_SOFT`) it is laid on
      from its small bitmaps instead of drawn, so it reads soft.
    - The clouds drift at depths of their own (`CLOUD_K`, measured from the first screen's pose, so the first
      screen's sky is as it was).
    - Softness without a blur: the mailbox, the post and the skyline are each drawn once per light key at a third of
      their size on the screen into a small kept canvas (`_planeBmps`, made the first time each is drawn, again only
      for another width or pixel density; `film._planeMade` counts them) and scaled up; `_planeLay` lays the key
      before the hour and the one after it over it, so they take the hour's light (`_dNow`) as the street does.
    - The page's ground under the film (`_groundCol`) reads what lies at five points down the last 40 rows at the
      right-hand end (`_groundAt`): the post, a wheel or the body of the truck, the verge, the kerb, a dash of the
      centre line, the road, the kerb's face, the sidewalk or the lawn, each darkened by a cast shadow lying over it,
      and the picture's darkened corners over all of it.
    - For the checks: `film._nearNow` (the mailbox's and the post's boxes on the screen this frame, the mailbox's
      foot), `film._skyNow` (the skyline's softness and its origin on the screen), `film._poseA`.
    - The check (`tools/check_film.js`, part `depth`): the order of the planes' moves along the travel; the mailbox
      in its corner and in the left 16% at every rest and wherever it is seen down the whole page (three layouts); the
      post never with a card up (at rests, and every frame of quick scrolls back and forth), nor at the
      call's or the office's rests, nor over the beltline, the tablet, the dash phone or the bead on a thumb's
      passes; the page's ground under the post (where the post's soft edge lies on the five points, the browser's
      scaling of the small bitmap lays that edge up to a quarter of its width off the page's reckoning, and the
      check allows that share of the step); the bitmaps made once, at most one a thing at each of the planes' own
      keys (`_pkeys`); four places one picture both ways; nothing
      in the attic; from the way out to the end the mailbox in the left 16% and the near plane out of the middle 60%;
      the same street at dusk and at night in its hour's light; the stills still with motion reduced; the report
      stage's boxes and styles as measured before the planes (`DEPTH_STAGE`: measure them again only when the stage
      is changed on purpose). The page's ground is read in `tools/check_home.js` at six real places, each reached by an
      instant jump and rested, at 390x844 and 375x667: the first screen, the middle of the call, of the office and
      of the attic, the evening, and the way in at the vent's boards.
  - **The street's camera.** One path through the first screen, Mia's call and the office, so it never stands while
    the page moves and its moves read as one gesture.
    - The path (`_camKeys`, `CAM`): keys in px of the page (scroll positions), each a pose and the camera's speed
      there. From the first pixel of scroll (already moving) it pushes in to the cab, passing the call's first mark
      with the framing the old push had there (`CAM.ring`, so the pill is clear of the page's card), and reaches the
      cab 715 px into the call's scene; it creeps on through the whole call, the cab sliding sideways on the screen
      (`CAM.side`); from 78 px into the office's scene it moves to the tailgate (by 715) and creeps on through the
      whole office, sliding the other way, to where the way into the attic takes it. It waits at the tailgate while
      a card of the office is up, as it waits for the call's (the same follower, `_follow`), short of the way in.
    - Between two keys (`_mixFocus`, beside `_mixPose`): the subject's place on the screen and the zoom's log each
      run on the one curve (`_glide`) from one key's speed to the next's, so the subject travels in a straight line
      on the screen and two moves with different subjects meet at one speed (each key's speed is the camera's own,
      turned into each subject's terms there: `_toSub`, `_dSub`, `_dPose`). The zoom's speed per 100 px across the
      joins: 0.17%/0.17% at the first mark, 0.0096%/0.0096% at the cab and at the move's start, 0.0024%/0.0024% at
      the tailgate and where the way in begins (before: 0.14 then 0.96 at the cab, 0.96 then 0.01 at the move's
      start, 0.01 then 0.56 at the tailgate).
    - Its weight (`_streetCam`, `CAM`), laid on the path's pose about the point halfway between the man's head and
      the phone on the dash, so neither leaves its place by much: a settle as it arrives at the cab and at the
      tailgate going down the page below the fly-past (it carries on 1.5% and comes back over 1.1 s, on the clock);
      the push on the beat (1.25% when Mia picks up and 1.25% more when the job is booked, following the call's
      state until the put-away begins, so a place at rest is the same both ways; 2.5% at most, the rule's 3% never
      reached); a lean with the scroll's speed (0.5% and 3 px at 1,500 px a second, on a soft spring, so a drag's
      start or end never jolts). In place of the old drift the camera breathes about 3 px at the house's plane, on
      the film's life time, so it rests with the rest of what lives and stands under a held clock.
    - It waits for the call. The call's moments finish on the clock, so on a steady scroll the film is behind the
      scroll; the camera's place on the page (`_camS.lead`) is the thumb's, except while a card of the call is up
      (`_callUp`, read from the frame before): from 120 px before the move to the tailgate (`CAM.wait`) each px of
      thumb takes it less far toward the move's start, which it never reaches, and while the thumb is past it creeps
      on at 30 px a second; so it creeps and breathes in the cab's framing while the cards are up. Once the put-away
      has taken them it catches up with the thumb along its own path (`_follow`, shared with the way out of the
      attic: 0.2 s, at least 400 px a second) and never passes it. Scrolling back up it is simply the thumb's. With
      motion off, while things land finished and when the page flies past, nothing waits.
    - With motion off the stills keep their old poses (the table by film time) and none of the weight plays. A
      frame is drawn whenever the scroll moves, also where the film's clock stands.
    - Names a checker reads: `_camPath(s)` (the pose at s with nothing laid on), `_camJoins()`, `_ckAt` (`cab`,
      `go`, `office`, `spex`), `_camS` (`lead`, `thumb`, `beat`, `F`), `_headAt` (the top of his cap on the
      screen), `_phoneAt`. Checks: `check_film.js` parts `camera` (no stretch over 120 px in which the pose stays the
      same; at each join the zoom moves and its speed changes by under a tenth), `cameraboth` (clock held: four places
      one picture both ways), `camerawait` (on an even 250 px a second and a thumb's pass: no card of the call above 0.05
      while the phone is out of the picture or the camera has set off; it never passes the thumb; the beats 2.4 to 3%;
      his head at least 10 px under a resting page card);
      `street` runs the three.
  - **The opening: the morning arrives.** The first seconds of a visit to the top of the page. Nothing of it plays
    with motion reduced, under a held clock, for a visitor who arrives further down (`#waitlist`), or on a tool's
    stepped clock that does not ask for it (`opening: true`); the page then stands as the opening ends.
    `home-early.js` says so once, before the first paint (`data-no-opening` on the page), so the words and the film
    agree.
    - **Whole at the first paint.** The Try Spex button and its own rules are written in `index.html`; `try.js`
      only wires the click (and takes the button away when its switch is off); the overlay's look and code load on
      the first click. No first-screen element changes its laid-out place or size after the first paint (the button
      used to arrive late and push the promise line, and the street with it, about 15 px).
    - **The words** (`index.html`, "The opening"): CSS, transform only, fully drawn throughout. The header settles
      12 px down; the headline's nine words (each a `span` inside the one `h1`, so a screen reader hears one heading
      with one text) rise 14 px, 28 ms apart; the three lines, the two buttons and the promise follow 60 ms apart.
      All stand by 0.9 s. The hint's chevron dips at 1.7, 3.2 and 6.4 s and fades over the first 140 px of scroll.
    - **The words on a phone** (`index.html`, "First screen"): they end above the film's trees, so the house, the
      ladder and the man on the roof are seen. The promise stands above the two buttons, which share one row
      (`.cta`, carrying `data-hero-end`, where the film reads the words' end); each size and gap is a straight line
      in `svh` between a screen 659 px high and one 852 px high, held at those two ends (`clamp`), so nothing moves
      as Safari's bars fold. Floors: headline 26 px, lines 15 px, eyebrow and promise 12 px, 10 px under the bar,
      buttons 44 px high. Under 380 px wide the Try button's small line goes so the row holds both at 320 px. A
      wide screen keeps its own layout (the buttons on their line, the promise under them); there `home.js` moves
      the promise after the row in the page's source (and back when the window turns narrow), so a screen reader
      reads it where it is seen; the keyboard's order is the same either way. On a short phone (the narrow
      layout, under 620 px high) the three lines (`.hero .sub`) are left out of the first screen, by the owner's
      word, so the row of buttons ends above the man on the roof: with them it ended over the roof and the Try
      button lay over him through his climb and kneel. 620 px is measured: with the lines shown, his cap stands
      clear of the row and its 6 px ring from 620 px high at every width from 320 to 430 px (at 610 px, 412 px
      wide, 2.3 px short). The wide layout always keeps them; a phone on its side (852 x 393) is a short screen in
      the narrow layout and loses them, though there the man is seen beside the words either way. The film does
      not move (on such screens the words' end stands above the street's floor), only the row comes up. Which phone
      is short is decided by `home-early.js` (the class `hero-short` on the page), from the small viewport's height
      (the screen's height with the browser's bars shown, as the page's `svh` lengths read it), once before the
      first paint (so the lines never show for a frame) and again only when the width changes (a phone turned on
      its side): the bars folding away as the visitor scrolls change the height alone and never bring the lines
      back. Without script the lines simply show (there is no film then). Checks: part `short`, with undo entries
      named "the short phones:".
    - **The film** (`OPEN` in `home.js`, on the film's own clock from its first frame): the picture comes up out of
      the page's sky colour over 0.3 s (the film box's ground laid over the finished picture, thinning); the camera
      settles over 1.4 s from 5% wider and 14 units left, laid on wherever the scroll puts it (a thumb that scrolls
      while it plays moves the picture by both; the first pixel of scroll moves the picture); first light from 0.15
      to 2.2 s: the sun on the far trees' line at 0.2 of the width (`DAWN`), its glow swelling from 55% to 90%, six
      rays (`RAYS`), three mist banks at depths 0.78, 0.95 and 1.10 lit from the sun's side (`BANKS`), a glint on
      the cab's glass and dew on the shrubs (`DEW`), all from the light kit's bitmaps. By 2.4 s nothing of it is
      left. Where the words reach down into the trees, the mist's even veil (`_mist`) lies over the trees' tops down
      to just below the words, so they stay readable; below them it fades out over as far as they reach into the
      trees (58 px at most), so it never lies over the roof or the man on it (`film._veilNow` says where it ends). The near plane's mailbox is in the picture from the first frame and slides with its plane over the
      settle (about 19 px across and 22 up at 393 x 852): its fade at the left of the picture (`MAIL_LEFT`, made for
      the way back out of the attic) judges its place as the camera would stand without the settle (`_camRest`).
      Only where its box at the settle's start stays below the promise and left of the hint; on a screen too short
      for that (320 x 568) it waits for the settle as before. Where the mailbox at the first screen's rest stands
      clear of the words and the hint, its fade there is judged without the camera's breath too (`_camBare`), so at
      rest it stays at full strength instead of fading and coming back as the camera breathes; that gives way to the
      camera as drawn over the first 140 px of scroll, and while it holds the ramp ends short of `MAIL_LEFT` by as far
      as the breath can carry it, so its drawn right edge still keeps inside 16%.
    - **At rest** three slow things move by themselves on the film's wind time (`_windT`: 0 under a held clock and
      with motion off): the mist drifts 3 to 6 px a second, a gust crosses the trees and shrubs every 14 s
      (`GUST`), and one cloud's shadow crosses the roof and the lawn through the shadows' own colour (`CLOUD_SH`,
      first at 12 s, so the street stands in clean light for some ten seconds after the opening). It glides in over
      the picture's left edge and out over its right edge, at any width, and the next one sets off only once it has
      left, so there are never two.
    - Checks: `check_film.js` part `morning` (no laid-out move from the first paint to 6 s at three sizes; every
      word fully drawn and within 24 px at the first paint; over by 5 s; held clock, motion reduced and `#waitlist`
      play none of it; 8 px of scroll moves the truck; a drag begun at 0.4 s never moves the truck 12 px a frame;
      the picture behind each word at least 200 bright; one heading; the sky's top row; the mailbox in the picture
      from 0.35 s wherever it is without the opening, moving under 12 px a frame; the mailbox at full strength
      through a whole breath at rest at 393 x 852 and 1440 x 900; at 393 x 659 and 360 x 640 the mist's veil lies
      behind the words and adds at most 4% at the top of the man on the roof, at 0.3, 1.2 and 2.2 s and at rest), with
      undo entries named
      "the morning:".
    - **The opening act, behind its switch** (`DOOR_ACT`, on: the plain address plays it; the address word
      `?act=none` turns it off for one visit, for proofs and for checks that need the first screen without it, and
      `?act=door` asks for it as the plain address does). Where the opening plays, the man comes out of the front door, walks behind the wall's shrubs to the
      ladder, turns his back, climbs and kneels on the roof where the film's own kneeling man kneels: journey `door`
      (11.81 s), played through the door for tools (`film._manUp` with `roofOff`, so there is one man in every
      frame), on the film's clock from `ACT.at` (0 s) after the opening's first frame (`_actStep`). Its last frame is
      the film's kneeling man; on the first frame after it that the film's slow life is drawn anyway (a new beat of
      `LIFE`) the journey is put away, and from there the film is the film without the act, frame for frame. It is
      over for good on the first frame the page has moved (he is drawn kneeling in that very frame) and on anything
      that lands the picture in one go (a held clock, a jump, a tab back after a while); it never starts with motion
      reduced, under a held clock, below the first screen, where the opening does not play, or on a first frame
      that comes the act's whole length or more after the page's clock began (a tab opened behind another). A tab
      hidden while he acts: its frames stop; on its return the film's clock has run on, so the frame lands in one
      go (stale) and the act is over, the film's kneeling man in his place. While he acts the gust waits (a gust
      due then does not come; the next comes at its own time, 17 s); the cloud's shadow first sets off at 12 s
      (`CLOUD_SH`), from outside the picture, after he kneels. With the switch off nothing of it is drawn or
      counted. Checks: part `dooract`, with undo entries named "the opening act:".
    - **The way down, as an act** (`DOWN`, `_downStep`; always on). He has finished on the roof, so as the camera
      leaves the office for the gable vent he gets up, turns his back, goes down the ladder, turns at its foot and
      walks back behind the wall's shrubs to the front door, where he is gone: journey `in` (the way down, then the
      door journey's walk turned round; not one of `JOURNEY`'s own), at his own approved pace, played through the
      door for tools (`film._manUp` with `roofOff`, marked `act: 'down'`, so there is one man in every frame and a
      tool's own journey is never touched). It starts on the film's clock in the frame the scroll first passes
      `DOWN.at` px into the Spex scene's stretch going down (on a wide window `DOWN_WIDE`, 80 px: there the way into
      the attic carries the roof out of the window before `DOWN.at`, and at 80 he still kneels wholly in the
      picture at the six wide sizes), slower than a fly-past (`RUSH`), and plays to its end
      whatever the scroll does below the mark (a stop half-way, a scroll on: he still finishes) while he can be
      seen; carried on until the pan has taken him wholly out of the picture (his hips a whole height of his past its
      edge, as last drawn) it is put away there, unseen, so the film comes to rest (a flick past the office); its last pose (at the
      door) is drawn, and it is put away on the next frame after that one that the film's slow life is drawn anyway. Below the mark, at rest and held, the roof
      is empty and nobody stands outside, for the rest of the film; reached in one jump, under a held clock, with
      motion reduced or at a fly-past's speed it never plays. Scrolled back above the mark (`DOWN.give` px of give)
      the act is over in that frame, never played backward, and he rises from behind the eave to kneeling in
      `DOWN.rise` s (drawn from that first frame, so no frame has nobody). Past the street's first part (the attic, the evening) it is over too. The phone on the dash is
      still taken at `WAY.roof` (he has it in the attic). At the front door he goes in rather than vanish between
      two frames: over the act's last `DOWN.fade` s (0.25: his last step and his stand at the door) he is drawn
      fainter to nothing (`_manUp.fade`, laid on as the canvas's alpha while he is drawn, reported as `alpha` in
      `film._manNow.up`), and his shadow draws in to his feet with him; the door does not swing. Checks: part
      `downact`, with undo entries named "the way down:".
  - **The way in.** How the camera gets from the street into the attic.
    - The curve (`_glide(keys, x)`): the camera's big moves are driven by the scroll, not the clock, so a place on
      the page has one picture whichever way it was reached. Keys are `[x, value, slope]`; between two keys the
      value runs on a fifth-degree curve that leaves and arrives at the keys' slopes with no acceleration there. A
      slope of 0 is a start or a stop with no jolt; a shared key with a slope joins two moves without a stop. A
      move that eases in to a speed over L px, covering half of speed times L, never goes faster than that speed.
      The check: no speed or acceleration at the ends, none lost at a join, every key met (`check_film.js`,
      `.wayin`).
    - In through the vent (`WAY_IN = 'vent'`, `_wayIn`). Over the Spex scene's stretch, from where it enters the
      screen to where its sequence starts (`_seqSpan`, about 775 px; `WAY` holds the distances), the camera leaves
      the office's pose at the speed it was creeping with, cranes up and back to 430 units across, and dives at the
      garage gable's vent at one doubling of size every 90 px (never faster) to about 8 units. It is worked out as
      two things on the curve: the size, and where the vent's aim (`VENT.aim`, the middle of the gap under the
      third board) sits on the screen; the camera follows from them. The aim reaches its target by the dive's start
      and stays on it: the target is where the attic's far vent sits at its first rest (`_atticFrame`), so the dive
      ends looking down the attic at it, on every layout.
    - The vent is a louvre (`VENT`, `_louvre`): a dark recess, five boards each with a sunlit top face, a bright
      edge, a front in shade and a shadow under it; the grain shows close up. The gable's shakes come in with the
      zoom (`_shakes`). Once the recess is wider than the screen a close-up routine (`_ventClose`) draws only the
      wall and the boards, in two halves about the gap; over the last 75 px the halves part (up and down) and leave
      the frame.
    - The attic is drawn in the gap alone, clipped to it (`this._ventNow.gap`, `.x`): each place on the screen shows
      one scene, never a dissolve and never a second canvas. Seen there it is a picture of the scroll alone (no
      sway, no life, its eye set for the daylight outside, no cards), with its own dolly easing from 0.09 to rest as
      the boards leave. When the gap is the whole screen the attic is drawn alone; at the end of the way in the
      scene is the attic exactly there, both ways, with no veil (`_cut`).
    - The night glass comes on once the attic's dark in the gap lies under the whole of the page's card (the
      gap's edges against the card's top and bottom, `this._stick3` and the card's bottom from `_layout`), not
      before. The page's ground and the lid take what the way in shows there (`_ventAt`).
    - He arrives (`talk.arrive`, on the clock, only going down the page): while the attic is seen through the vent
      he is below the frame and the hatch is open, a warm light rising from the bottom edge at the lower right and
      a slab of it standing in the dust; once the attic alone is drawn he climbs up into the frame in two steps
      (`STEP_1`, `STEP_2`) and the hatch closes behind him by `ARRIVE` (1.75 s). He is moved in whole device pixels
      (`rise`, on his kept pictures' mapping), so his pictures are laid again, not drawn again. The hatch's light
      stops well short of the film's last 40 rows at the right-hand end, which colour the page's ground. Reached in
      a jump, or with the cut, he is simply there with the hatch shut. For the checks: `this._arriveNow`.
    - The office's cards leave on the clock 60 px into the stretch; 200 px in he climbs down behind the eave, on the
      clock, and takes his phone off the dash (one phone, in his hand in the attic).
    - The fall-back: `WAY_IN = 'cut'`, or `?in=cut` in the address, gives the cut through the dark (see "The cuts")
      and today's camera. With "reduce motion" the cut is always what shows.
    - The checks (`.wayin`): the aim within 2 px of the attic's far vent through the dive on a phone with bars, a
      phone and wide, and no doubling in under 90 px; with the attic left out, a frame differs only inside the gap;
      no second full-size canvas, the attic whole only when alone; two places show the same picture scrolled down
      and back up, and with the clock held three more (two of the house, one with the attic in the boards' gap); with "reduce motion" and with `in=cut` the way in is the cut.
  - **The way out.** How the camera leaves the attic, by the same vent, into the evening (it used to dissolve, and
    rafters and captions showed over the dusk house). In px of the evening scene's stretch (`OUT` in `home.js`):
    - He leaves (`LEAVE`, on the clock, from the put-away, which itself waits for the photo's steps): the phone
      down, the light out, then the hatch's light opens under him, he steps down to his shoulders and out of sight,
      and the hatch closes after him. The camera does not move before he is out of sight and the attic's cards have
      gone (`_leftNow`).
    - The evening comes into the attic as soon as his light is out (`eve` in `_shotD`, `EVE_IN`), on the clock alone,
      wherever the thumb rests: after a beat of dark (0.12 s, the eye adjusting) it rises, quick at first and easing
      in, to its whole about as the hatch shuts (1.6 s after the light went out), so he steps down as a dark shape
      against the warming louvre. Scrolled back above the put-away it goes again with his light (never faster than
      `EVE_S`, 1.1 s for the whole way). The far louvre's light turns to the low sun's colour (`EVE_RGB`: its light pictures in both colours, each made
      once, laid on in shares, in 32nds) and becomes the picture: its shafts reach 60% further, a third wider and
      three times as strong, their pools larger and nearly three times as bright; a warm bloom lies on the gable
      wall and the nearest rafters (`eveWall`), the room beyond takes a little of it (`eveRoom`) and the pools send
      some back onto the floor and the near rafters (`eveBack`), all in the light buffer, so the room's shape reads
      while the corners stay dark: dusk in an attic, his light out. While the camera waits it stays alive on the
      life time: 80 motes drift through the shafts once he has gone, and the evening's light breathes by up to 7%
      (`br`, two slow periods, 7.3 s and 12.7 s, in 64ths) as if a cloud passed the low sun. Both come to rest with
      the rest of the attic. Not with motion off or the cut.
    - `_wayOut`: from 240 the camera backs down the attic toward its far vent: the scroll's creep and lean and the
      hand's sway run out, and it dollies back. At 460 the boards close behind it to a slit,
      0.5 s on the clock; the attic is then seen only in the gap (the way in's clip and close-up routine, in the
      evening's light). From there it pulls back on the way in's curve (`_glide`), the aim held on the gap for 190
      px, to the evening's pose, met at 760 at that pose's own creep, so the old framing is back for T 4.6.
    - The camera's place (`lead`) is the thumb's, except where it must wait (he has not left; the boards move, both
      ways); then it catches up with the thumb in about 0.4 s, never slower than 250 px a second, and never passes
      it. While things land finished, or the page flies past, it is where the thumb is.
    - The eye coming out (`OUT_EYE`): the frame the house is first seen beyond the boards, going down the page
      below the fly-past, the picture is 1.2 over and settles to 1 in 0.35 s on the clock (exp(-age / 0.09)), as
      eyes do coming out of a dark room into low sun. It is an exposure, not a veil: a flat grey laid on with
      `color-dodge` divides each colour by (1 - grey), that is multiplies it; dark stays dark. Landing finished,
      it is 1.
    - Not a cut: the scene is the street once the camera is at the boards (`_cut`), with no band and no veil. With
      "reduce motion", and with `?in=cut`, the way out is the old cut.
    - The sun from the evening on stands on the far trees' layer (`_sunAt`, `_treeTop`, `FAR_TREES`), over the right
      of the picture, so the pull-back brings it into the frame over the trees; it then sets behind them (see "The
      evening").
    - The checks (`.wayout`): with the attic left out a frame differs only inside the gap, never two scenes in one
      frame down and back up, no second full-size canvas; with the clock held, four places over the whole way out
      show the same picture from above and from below, twice each by turns, and the attic's beams are never cut
      with `clip()`; from the circle's moment at 250 and 1000 px a second, the
      photo lands before the light goes out, he steps down after it, and the camera moves only once he is out of
      sight and the cards have gone; the night glass is off whenever the house is seen; at the evening's pose the
      sun is above the trees, whole, clear of the card and seen: its disc's middle and lower edge brighter than the
      sky beside it by 70 levels in all (red, green and blue summed) and at most 235 in blue (393x852, 375x667). That
      is what the check holds of its colour, not more. From film time 4.0 the sun's place is the evening's own
      (`_sunAt`), so in a cut that is still playing when a visitor scrolls fast across the attic the street can show
      the evening's sun for a quarter of a second. With motion off and `in=cut`,
      the cut. While the camera waits in the empty attic (e4 110, 300, 458, 393 x 852, clock running) it is the whole
      evening, two pictures half a second apart differ in at least 300 pixels by more than 6 levels, and left alone
      it comes to rest. A thumb resting at e4 208: the whole evening within 2 s of the light going out, half of it
      within 0.7 s.
  - **The evening.** After the attic the street goes on through a real sunset into the night, on film time alone.
    - The hours: three more light keys after the golden hour (0.84): sunset at 0.90 (an ember-orange horizon, pink
      under the clouds, violet above), the blue hour at 0.95 (cool, the first stars) and night at 1.00, and a deeper
      night at 1.12. Film time 4.70 is sunset, 4.86 the blue hour, 5 night; up to 4.46, as the camera leaves the
      attic, the hours are what they always were (`tab` in `_draw`), to the last bit: the stretch up to 4.46 is worked
      out on the day's own line toward (4.62, 0.86), which that row names as its third entry. `win`, the warm look of glass, is now only the
      sky the glass gives back, never a light inside.
    - Past film time 5, while the page's white sheet rises over the film (`_underSheet`, 0 to 1 from where the film's
      time ends to the sheet's top at the screen's top), the night goes on deepening toward 1.12, so the street under
      the sheet is never a still picture.
    - The sun's light (`_sunGeo`) leaves the street as its disc goes down: whole up to 4.70, gone at 4.80.
    - The planes' kept bitmaps (`_planeBmps`) are made at six hours only (`_pkeys`: the day's four, 0.95 and 1.12)
      and mixed between them, so the evening's four new keys cost one bitmap per plane, not four.
    - The sunset (`SUN_SET`, `SUN_X`, `SUN_ABOVE`, worked out in `_draw`): the sun stands on the far trees' layer at
      SUN_X of the width, its height measured at the evening's pose so the camera moves it with the trees. At 4.50
      its lower edge is SUN_ABOVE (55) px above the crown under it; it goes down on one smooth curve, slowly at first,
      its centre on that crown's top at 4.70, and all of it under the lowest crown across its width (3 px to spare
      for their sway) at 4.80. Its disc (`_sunDisc`, drawn in `_sky`) is in the hour's colour lifted toward warm
      white, and flattens to 0.8 of its height as it nears the trees; an ember band (`_ember`, a kept bitmap) lies
      along the trees' line under it from the sun's first fall to a little after it has gone. Where it went down its
      glow stays.
    - On a short window (700 px high or less, 780 to 700 eased) the camera looks up to the sunset: the evening's pose
      stands its ground line lower, at 0.9 of the height instead of 0.82 (`_ayE`), so there is sky for the sunset
      under the page's card; the report's pages gather as much lower. It looks up as the sun comes down to the trees
      (4.25 to 4.55) and back down once the sun has gone (4.80 to 4.95): looking up takes the mailbox out of the
      bottom of the picture, and at night the street is framed again as on every screen, the mailbox in it. (This
      replaces the old rule that put the sun lower on a short phone.) Below about 600 px high there is little sky
      left under the card and the sun is under it there. Looking up brings the tailgate's office (the coffee and
      the tablet) into the film's last rows at the right, so the page's ground knows them (`_groundAt0`, the screen
      at its mean colour as drawn).
    - The lights (`_lights`, each frame): each of the report's pages leaves from a place in the house (`_pagesE`,
      starting at `_pageStart(i)`), and the light there comes on as its page goes. The pages leave on the report's
      moment's clock (see "The report writes itself" below), and only `_pageStart` answers when page i leaves (in
      the clock's seconds; Infinity while it is not on its way): the pages and the lights both read it, so to move
      the pages is to move their lights. A new light is a new switch in `_lights` read from `_pageStart(i)`, and its
      pool a new row of `_pools`. The big window (page 0), the door's glass and its lantern (1), the garage's window row and both its lanterns (2), the attic vent
      (4, the fifth page now leaves from the vent, `VENT.aim`; a faint warm glow in its recess between the boards).
      The small window's light is no page's: the night's first lamp, on by the hour alone (4.86 to 4.90). The switch
      belongs to the page (a pane, a lantern's core, the dash's lamps light at it whatever the hour); how far a light
      reaches on the ground and in the sky belongs to the hour (`_liteDark`). Each light eases on, on a
      spring (`_to`), and goes out again scrolled back above its page's start (`_on`); the big window's catches twice
      before it holds (`lite.flick`, a `_shot`, so never while things land finished). A lit pane is the lamp's warm
      colour (`_glass(on)`), with curtains; the unlit pane keeps the sky's streak. The glow round each window and lamp
      (`_fx`) and the warm pools on the ground (`_pools`: the window's kept bitmap laid flat at the ground's points
      under the big window, on the walk, on the drive under the garage's lanterns) are as strong as the dark lets
      them (`_liteDark`: a quarter at sunset, all of it by the blue hour). Before the first page every light is off and
      the house is drawn as before.
    - In the truck, with his phone off the dash, the dash's lamps come on as page 3 leaves the truck (`this._dash`):
      a low warm light on the inside of the cab's glass, half of it at the switch and all of it by the blue hour, a
      bitmap cut to the glass's shape (`_roundCut`), as the phone's is, centred 7 units lower than the phone's (at
      106, -62 in the truck's units, radius 30), so it lies along the dash's line.
    - The first star (`_starAt`, page 5's place): before the others, in the sky's clear band between the page's card
      and the far trees, on the side away from the sunset, faint as the sun touches the trees and bright by the blue
      hour; none where
      that band is 44 px or less.
    - The night. The stars are round points from one kept bitmap (`_lightBmp('star')`), 46 of them in three sizes
      (0.9, 1.2 and 1.6 px), from 14 px under the top down to 14 px over the trees, as strong as the hour's
      `stars` lets them, each twinkling slowly on the film's clock; under the rising white sheet up to 10 more come
      out (`_q5`), so never more than 56 (`_starN`). A thin moon stands at the upper left, lit on the sunset's
      side: a crescent made once on a 64 px canvas (`_moonBmp`) with a faint cool glow round it, from `_dNow` 0.92
      to 0.97, none where the sky's band under the card is 44 px or less (`_moonAt`). The far houses' panes light
      one by one from 4.875, one every 0.015, in an order that is no order (`PANES_ON`, `this._panes`), drawn live
      over the skyline art so none is baked into the planes' bitmaps. The road takes a pool of its own, two fifths as
      strong as the brightest of the house's first three lights (`_pools`).
    - All glass has one arithmetic (`_glassDark`, the sky in dark glass; `_glassAt`, warmed by the hour and a light
      behind it): the house's panes (`_glass`) and the truck's read it alike.
    - The truck's glass (and the overlay on the cab's inside while he sits in it) has one tint (`_cabTint`): the
      house's glass until the blue hour (`_dNow` 0.84), then turning by 0.90 to the sky of the hour, so at night the
      truck's windows give back the blue sky and only the house's windows are warm.
    - Under the sheet the night goes on deepening to the last key (1.12): the road at most a quarter darker than when
      the sheet starts to rise, so the street stays a street.
    - The checks (part `evening`, `tools/check_film.js`): six daytime places (the first screen, the call, the way to
      the tailgate, the office, the attic, and one on the way out of the attic whose film time must lie between 4.35
      and 4.46, at 4.40 on 393x852) are pixel for pixel what the film drew before the evening was made (393x852,
      clock held; the numbers taken by running the part with that film served in place of today's, for each engine);
      no frame between them is compared. The sun sets where it can be watched: at 4.70 its centre within 2 px of the
      crown's top under it, under 200 in blue, flattened to 0.8; at the first whole pixel of scroll at or past 4.80
      no disc;
      at least 90 px of sky over the trees under the card (393x852, 393x659, 375x667). The lights come on place by
      place as their pages leave (none at 4.55, the big window alone at 4.60, all at 4.95 with its pane warm, a pool
      on the lawn and the first star bright) and are all off again scrolled back up, the pane the same colour; a value
      of a light that is not a finite number fails it. For each of the six places, at the last pixel of scroll before
      its page's start the page has not moved and its light is off, and 0.002 of film time past it both have begun. At
      4.80 the truck's glass is bluer than the house's; the far panes are lit one by one (seven by 4.90, all by
      4.99); at 4.95 there are 1 to 60 stars, the smallest drawn in that frame (`_starR`, taken in the stars' own loop)
      at least 1.5 px across, and the moon is in the sky; under the sheet
      more stars come, the picture changes, and the road darkens by more than 5% and at most 25%.
      On iPhones of 393 x 852 and 393 x 659, at 4.60, 4.70, 4.86, 5.00 and 400 px under the rising sheet, the lid's
      colour stays within 6 levels of the film's top row and the page's ground within 16 of its last rows.
      For that the page's ground counts the sun's wash, laid over the street after its shadows (`_washAt`), from
      the cut to the street at 4.46: at night the dark street lets its warm light be a good share of the bottom
      rows; before 4.46 the ground keeps the colours it always had.
  - **The report's pages are real pages** (`_pagesE`). Each of the six faces is drawn once into a small kept bitmap
    the size the page is drawn at (`_faceBmps`; made again only for a new size, `_faceMade` counts it): the cover is
    the top of the report's web page (`/assets/report-web.webp`: the company's bar, the house, the address), the
    vent's page carries the leak photo with its red circle (`report-leak.webp`), the truck's the signature
    (`report-signature.png`) under the inspector's card, and the other three are cuts of the web page from lower
    down (`_faceReal`: strips of the web page, in its own px, each beginning and ending in the white between two of
    its blocks). Only pixels of those pictures: no letter is drawn. They are the same files the 3D report scene
    shows. The pages are seen only in flight: they end in the small 3D report scene's screen (below), and nothing of
    a stack is drawn. The checks (part `pages`): a still past the flights reached in one jump shows the real faces and
    the small scene finished, the top of its screen the phone's white bar; with the pictures refused rest() is still
    kept, the kept faces are the plain ones and the small scene is not drawn; through the flights no shadowBlur is set
    by the pages, and at rest no face or picture of the small scene is made again in 5 s.
  - **The small 3D report scene** (`REPORT_3D`, `_rep3dAt`, `_rep3dBmps`, `_rep3dState`, drawn in `_pagesE`). At the
    end of the day the report stands over the house as the page's own 3D report scene, the same object the visitor
    meets a little further down: the phone tilted as it rests, the report on its screen, its three cards. A canvas
    cannot tilt a picture in perspective, so it is made of photographs of the real one: `tools/shot-pictures.js`
    (run by hand: `node tools/shot-pictures.js`, the page served at 4402) opens the page in Chromium with "reduce
    motion" on (the scene at its resting pose, the cards' drift at its start), hides everything but the object, and
    photographs at three device px to one, on a clear ground, the phone whole and each card with its shadow
    (`assets/report-3d-phone.webp`, `-clip`, `-sign`, `-pdf`, about 159 KB together); it prints the table pasted over
    `REPORT_3D`: each picture's box in the page's px at 393 wide from the middle of the stage's top edge, the outline
    of the phone's screen, and where each card is laid out (`lay`) and how far its picture moves for a px it moves
    there (`mag`). The film reads where the page lays the cards out at its own width with the layout (`_r3lay`) and
    moves each card by as much, so at 375 wide it stands where the real one stands there. The four are asked for with
    the pages' pictures (`REPORT_3D_PICS`, `_repPics`, within two screens of the last scene, that is two screens above
    the place where its stretch stands at the top of the screen, at 3956 on a 393 x 852 phone; rest() waits for all
    seven, a refused one ends the wait and the small scene is then not drawn), made once for the size the group is
    drawn at (halved step by step, then drawn one device px to one each frame, `_rep3dBmps`) and drawn in the page's
    order, phone first. It stands between the card of words and the top of the front door, 10 px clear of each, as
    large as that room allows (never wider than the screen less 8 px a side, never larger than 0.62 of the real one):
    0.52 of the real one at 393 x 852 (35% of the canvas's height), 0.34 at 393 x 659 (30%), 0.36 at 375 x 667 (31%),
    0.13 at 320 x 568 (13%: the card of words leaves little room there); on a wide screen it is centred across the
    free part beside the card (`_frC`), 0.62 at 1440 x 900 and 2560 x 1440 and 0.50 at 960 x 600. The
    room is measured on the evening's last pose without the camera's breath (`_camEnd`), so the scene keeps one size
    and one place while the street breathes and the scroll goes on. `film._rep3dOff` leaves it out of the picture (for the tools).
  - **The report writes itself, on the clock** (`_repStep`, `REP`). The six flights are one moment (Last 1): it
    begins when the scroll reaches its mark and then plays to its end by itself, whether the visitor goes on scrolling
    slowly or stops. The marks follow the 3D report scene's phone (`_repMarks`; `repMark(k, px)` for the tools): with
    P the scroll at which the phone's top edge enters the screen (its place in the layout without its own moves, the
    screen taken as the small one), Last 1 is the later of 700 px into the last scene's stretch and P - 460, Last 2
    the later of Last 1 + 200 and P - 220. On phones of 393 x 852, 393 x 659, 375 x 667 and 320 x 568 that puts Last 1
    752 px into the stretch and Last 2 at 992, and the finished report stands 460 px before the phone reaches it.
    The small scene comes first (`arrive`, 0.3 s, rising 12 px as it fades in, its glass dark). The first page leaves
    0.3 s after the mark is reached, each next 0.22 s later, each on a flight of 0.9 s that lifts off slowly, carries
    on 7% past its place and settles back, its spin dying in a wobble (`_repEase`); the vent's page first rises face
    up for a third of a second, so the circled leak is seen, then turns to join the others. Each page comes down onto
    the top of the phone's screen, as wide as the screen and tipped as its top edge lies, and fades into it as the
    screen's report comes up under it: the dark glass is a polygon cut from the screen's outline below a line that
    runs as the screen's own edges run, each page going in uncovering a sixth in 0.3 s, its edge softened in four
    steps (no clip, no blend, no blur). When the cover, the last, is in, the phone settles 2 px and back (0.3 s), one
    shine crosses its glass (0.6 s), and the three cards spring out of the screen's plane 0.12 s apart, the leak's
    card first, then the signature, then the chip, each with one soft overshoot (0.5 s). At rest the cards drift as
    the page's own do (7 px over 6.6, 7.8 and 5.8 s, eased as the stylesheet eases them, a little more for a nearer
    card) on the film's life time; with the clock held or with reduce motion they stand at the drift's start.
    Hurried (Last 2 reached while it plays, or begun at a fly-past) what has not left leaves in short form, 0.2 s
    apart on flights of 0.38 s (never more than two part-way at once), what is in the air goes in within 0.3 s, and
    the small scene stands at once. Scrolled back above the mark the pages go home in 0.5 s, their places go dark and
    the small scene goes as it stood in 0.25 s; reached again on their way home the pages turn back from where they
    are. Past Last 2 it stays, its screen bright, while the dusk falls and the truck leaves. Pictures that come in
    late (the moment played with plain faces, nothing in the small scene's place) bring it in as at the moment's
    start, over 0.3 s with its screen full, its cards then springing out in order (`this._rep.late`), never in one
    frame. **Never two phones** (`_rep3dLeave`, `REP3D_GO`): by the scroll position alone, from 150 px before the
    real phone's top enters the screen it sinks toward the bottom of the canvas by up to 0.3 of its height, slowly at
    first, fading faster than it sinks (under half strength before it could reach the door), and from 30 px before it
    is not drawn; scrolled back up it comes back by the same path. `_repDrawn.leave` and `.sink` say where it is.
    More than two screens from the last scene, with nothing of its moments still under way, `_repStep` steps
    nothing: the earlier scenes' frames pay nothing for the last scene. With the clock held, with
    reduce motion and at a jump the scene is finished at every place past the mark and no page is out before it.
    State for the tools: `this._rep` (`m[k]` each moment's start `s` and hurry `h`, `pg[i]` each page's flight,
    `back`, `off` the small scene going), `_repNow` (marks, which are reached, playing), `_pageU[i]` (how far page i
    is on its way, 0 to 1), `_pagesOut` (each page's `i`, `p`, `x`, `y`, `rot`, `sc`, `face`, `landed` = in the
    screen), `_repDrawn` (the small scene's `a`, `rv` how much of its screen is uncovered, `dip`, `shine`, `cards`),
    `_rep3d` (its scale `g`, origin `ox`, `oy` and each picture's box as drawn; null where it is not drawn). The checks
    (part `pages`): no page out and no small scene one frame before the mark; the small scene there within 2 frames
    and whole before the first page is in; 3 s after a stop past it all six in, the cover last, the screen full, the
    cards out; the pages in 0.22 s apart within 2 frames, each uncovering its sixth; the cards after the cover, in
    order, 0.12 s apart; the vent's page face up 0.25 to 0.45 s; a stop 0.5 s into the moment still finishes;
    scrolled back, no page out within 1 s, the places dark, the small scene gone within 0.3 s; a fly-past at eight
    screens a second never has more than two part-way and ends as a jump does; with the clock held one picture three
    ways at four places; the marks at four phone sizes from the layout; with reduce motion a still. And two that hold
    it to the real one: 40 px past each mark (393 x 852 and 375 x 667) fresh photographs of the real scene at rest,
    laid at the film's scale on the film drawn without the small one, stand at its four pictures' places within 1 px (each place read from the real element's own box plus its photograph's
    margin, `SHOT_MARGIN` in the check, kept apart from the film's table)
    and differ from the canvas by less than `SAME_LIMIT` a channel on average (judged in Chromium: WebKit run headless
    paints the page's 3D scene flatter than its own layout boxes say, so there the pixels are reported, not judged); and with the film from before the small
    scene served in the film's place (from the repository at a1e07e3, or the copy beside the stage's notes) the real
    scene and the white sheet have the same boxes, transforms, opacities and progress at the end of the last scene
    plus 0, 250 and 500 px and at the page's bottom. Two more: stepping from Last 2 to the real scene and back by
    10 px at four phone sizes, the small scene is never drawn above 0.02 while any px of the real phone or its cards
    is on the screen, is whole at rest 40 px past Last 2, is gone from P - 30, and has one picture at P - 90 from
    above and below (`pageLeave`); with the pictures held back and let through after the moment, it rises over at
    least 0.25 s and its cards come after, in order (`pageLate`). `pagePics` places each request on the scroll by the
    browser's own record and counts that nothing of the moments is stepped in the earlier scenes.
  - **The day ends with a person.** Last 1 also brings the inspector out (`_repMan`, in `film._manUp` marked
    `act: 'home'`; any other `_manUp`, a tool's or another act's, is left alone): `REP.walk0` s after the moment
    starts he steps out of the lit front door and walks home to the truck's door along `WAYS.home` at his own pace
    (`MAN.walkPlan`, about 8.7 s; Last 1 lasts as long as his walk, `_repEnd1`), with his cast shadow and light as
    the standing man's always are. Hurried, he fades where he is over `REP.fade` s and is next seen in the cab;
    scrolled back above Last 1 he fades where he stands. A walk played to its end leaves him standing, so nothing
    moves any more. The ladder is put away from film time `LADDER_AWAY` (the evening; `this._ladderOn`).
    Last 2 (`REP.l2`, about 2.4 s; `_repTruck`, state in `film._driveNow`): he gets in (fading at the door over
    `REP.getIn`), the truck rocks `REP.rockPx` px on its springs, its lamps light with a kept glow each and two
    headlight beams laid flat on the road ahead to the left (`TRUCK_BEAMS`, the light kit's kept wedge, never a
    gradient under a blend; their boxes on the screen in `film._driveBoxes`), and it pulls away to the left over
    `REP.goS` s, slowly at first, wheels turning (`_truckDx`, applied where the truck, its shadow, the ground it
    stands on and the man in its cab are placed: `G.xF` itself never moves, the camera reads it). Gone, nothing of
    it nor of its light is drawn; the house's lights stay. Before Last 2 it is parked and dark; scrolled back above
    Last 2 it is simply there again.
  - **One glass card at a time.** On a phone the page's cards lie over the film; two of them used to stand over it
    at each change of scene and hid most of the flight into the attic. Now each card comes in and steps back on its
    own range:
    - `.scene > .card` in `index.html`: each scene is a view timeline (`view-timeline: --scene`), and its card runs
      two keyframes on it, `card-in` (from opacity 0, 28 px lower, 0.94 the size; the words whole by 60% of the way)
      and `card-out` (to opacity 0, 10 px lower, 0.96). Only under `@supports (animation-timeline: view())`, on the
      narrow layout, with motion on. Chromium and WebKit (Safari 26) both run it.
    - `CARD_AT` in `home.js` is the one table of ranges, in px of the scene's way up the screen (`cover` ranges in
      CSS). Mia's and the office's cards come in over 3% to 46% of the screen's height; Mia's steps back over 2% to
      22% past its scene's end; the office's has stepped back 230 px into the Spex scene, before the dive's cruise;
      the Spex scene's card and the evening's stay out of sight until their bottom edge is above the vent the camera
      flies through (`film._ventPlace`, the attic's far vent at its first rest) and come in over the rest of their
      way to where they dock. These are first values, for a thumb on a real phone. `_cardRanges` works them out when
      the layout changes and hands them to the CSS as `--card-in` and `--card-out`.
    - `_cardFade`: where the view timelines run (`CARD_CSS`, read once) the script writes nothing to the cards. A
      phone without them gets the same opacity from the same ranges, frame by frame, but not the scale and drop (the
      script moving a card of blurred glass would cost a new blur each frame). The wide layout takes its turns the
      same way (`CARD_AT_WIDE`): there the words stand in one column over the film, so the first scene's card waits
      until the first screen's words have left the screen (`clear`, from the words' box in the layout), each later
      card until the one before it is out, and the column never shows two blocks of words at once (checked by
      `wideonce`). A card's way in there is 200 px at most (`CARD_WIDE_IN`), so on a tall window it has landed
      before its scene's film begins.
    - Two cards wait for the film, by one mechanism (`_wait(n, on)`, touched only when it changes). The attic and
      Mia's call finish their moments on the clock, so on a steady scroll the film is behind the thumb (about 2.5 s
      at 250 px a second) and the next card would come in over the scene's own cards. The evening's card waits while
      the attic is the picture and the boards have not begun to close (or are opening again on the way back up);
      the office's waits while any card of the call is up (`_deskWait`, set by `_reception`); the Spex scene's while
      any card of the office is up (`_spexWait`, set by `_office`). While it waits the film
      sets `html.film-wait-4` (or `-2`, `-3`): the card fades out over 0.3 s, or stays out (`card-go`). Once the film is
      done it sets `html.film-come-4` (or `-2`, `-3`): the card comes in over 0.3 s, eased, to what the scroll gives it
      (`card-come`, whose last keyframe is left to the scroll's own value), and then follows the scroll. The same
      rules lie over the view timelines and over the script's fade. Not with motion off, the cut or the wide layout:
      there the card shows as the scroll says.
    - Measured (`notes/build/vent-out/cover.js`, the way `notes/wf1/pageui-proto.js` measures): the worst share of
      the screen under the bar and the cards falls from 73% to 41% at 393x852, and from 96% to 56% at 375x667 (one
      card resting and the bar); two cards at full strength: never (was 1,460 px and 860 px of scroll).
    - The checks (`.pagecards`, both ways in each engine: the view timelines, and the script with them taken away;
      393x852 and 375x667): through the dive's cruise, and through the way out's pull-back, the vent is under a
      readable card in at most 15% of the steps (0 measured), and no card is readable as the cruise begins; never two cards above 0.9 at once anywhere; never both
      moving a card, the script its opacity alone; the two give every card the same opacity at every 20 px (what
      plays on the clock shown at its end). The script's path is a browser without view timelines: the page's rules
      for them are taken away, its other rules kept. The evening's card, 393x852, the film's clock and the page's
      clocked animations stepped together at 60 a second: at 250 px a second from the attic's fourth moment it is
      never seen with one of the attic's own cards and stays under 0.05 until the boards begin to close; on that
      pass, a slow one and a thumb's it is above 0.9 at the evening's pose at rest, never more than a fifth in one
      frame.
  - **The lid's colour, worked out.** The lid (below) took its colour by reading the film's top row back from
    the picture, and each read waited for the whole frame to be drawn: 7 to 15 ms in WebKit, up to six times a
    second while scrolling. Now `_top` works it out, every drawn frame, from the numbers the frame was drawn
    with, at the same five points (`TOP_AT`), the middle one counting:
    - the street: the sky's top colour, the sun's glow over it and the sun's wash added on (clouds and stars
      reach the top row only here and there, and the middle of five points leaves them out);
    - the attic: its own colours at those points, times the light buffer's light there (`LightBuf.at`), plus
      its night blue, the flash and the strike where they reach, and the flash's white. Its own colours come
      from the room drawn alone (`_atticRoom`, kept apart for this) into a canvas of five pixels, once for each
      size and each 0.005 step of the camera's zoom (`_roomTop`); the frame itself is never read;
    - then a cut's colour as far as it covers the picture, and the darkened corners.
    The page's grounds (`_groundCol`) were already worked out the same way, and now follow a cut.
    The check: at twelve moments (day, the attic dark, lit and in the flash, dusk, night) the lid's colour is
    within 6 levels of what the film's top row really shows (it was within 1 when built), and the film's
    picture is never read for it (`tools/check_film.js`).
  - **The inspector** (`MAN` in `home.js`). One man in both scenes, the one Moises picked from the samples
    ("shaded, with volume"): every part has a lit side and a shadow side, counted in heads, limbs of fixed length,
    the arms solved from where the hand is. He is drawn by the film itself (no second script): `MAN.roof` from
    `_roofGuy` (he looks toward his phone while it rings), and in the attic three parts at three layers of
    `_shotD`: `atticBack` (his body, before the dark), `atticMid` (after the dark and the light, before the phone:
    his lit sides, his rim, the palm behind the phone) and `atticFront` (after the phone: finger tips and thumb).
    Each gets the scene's own numbers in `o`; his rim (`o.rim`) is the light that reaches him: the vent's cold
    daylight (`VENT_RGB`) before Spex's light, its warm white (`TORCH_RGB`) after, white in the flash. Held-clock
    pictures at the samples' moments match the samples to 1 level on the roof; in the attic only the rim's
    colour differs (the samples had an orange of their own). He costs about 0.4 ms a frame on the roof and 1 ms
    in the attic (Chromium, phone at 2x).
    His rig (`RIG`, `HEAD`, `roofPose`, `atticPose` in `MAN`): his build is counted in heads (the attic's head
    with its cap is 67 of its units; `HEAD` says how many units a head is in each scene), his joints are numbers,
    and both arms are solved from the hand with bones that keep their length (`ik2` on the roof, `ik3` in the
    attic). By himself he only breathes: his raised hand and his look on the roof, and his weight in the attic,
    stand where they stood at the clock's start, so at the clock's start, held or with motion off, he stands
    exactly where he stood before the rig. A later act hands its offsets in as `o.move` (on the roof `look`,
    `nod`, `lean`, `hand`, `at`; in the attic `sway`), so a walk, a climb, a look down or a nod is written once,
    on the joints. Each frame the film reports where it drew him, in CSS px of the screen: `_manNow.roof` (`at`
    his origin, `k` px a unit, `head`, `neck`, `pelvis`, `knee`, `ankle`, `shoulder`, `elbow`, `hand`) and
    `_manNow.attic` (`at`, `k`, `top` of his cap, `shoulderL`/`R`, `elbowL`/`R`, `hand` the raised one, `handR`,
    `phone`). Check: `check_film.js` part `inspector` (at the clock's start, held, his joints stand where they
    stood before the rig to 0.5 px at 393x852, 375x667 and 1440x900; over 6 s at rest only his breath moves him,
    in his own frame at most 1.5 px on the roof and 3 px in the attic; with motion off he is a still).
    His work on the roof (`MAN.WORK`, `MAN.roofWork`): a round of 5 s, over and over, between acts: he leans in,
    knocks twice on the roof with his free hand, sits back, looks along the ridge and settles. Its keys are offsets
    of `o.move` (`lean`, `dip`, `look`, `hand`, `far`, the free hand's place); between two keys each eases. It runs
    on the film's `_workT`, which goes with the clock (also once the page is left alone: the street never rests),
    stands at 0 under a held clock and with motion off (so every held picture shows him as he kneeled before),
    and slows to a stop while he acts (`_workRate`). A tool may hold it at a second of its round with `_manWork`.
    His act in the call (`_roofO`): while the phone rings he stops his work (`roof.act` springs to 1) and looks
    toward the truck (`call.ring`, as before), nods once as Mia answers (`NOD`, `roof.nod`, `o.move.nod`) and works
    on. `_actNow` reports the act playing (`roof`), how much of his work shows (`work`, the share `MAN.roofWork` drew it at) and the nod (`nod`). `_headAt` is now his cap's top as he moves (`MAN.capTop`).
    Checks: part `inspector` (with his work and weight held his breath alone moves him, and his hip in the attic not at all; at the first
    screen his work keeps to its measured reach, `WORK_REACH`, his far arm's elbow and hand too, one round is 5 s, his arms keep their bones), part `acts` (he stops for
    the ring, nods once, the act ends in time, also when the visitor leaves half-way, and a fly-past plays no act), part
    `camerawait` (his head clears the page card over a whole round at each of the call's rests).
    In the attic (`_shotD`, `ATTIC_ACT`) his weight shifts from foot to foot again, a round of 9.5 s, handed to
    `MAN.atticPose` as `o.move.sway`; it runs on the film's `_swayT`, which goes with the life time (so it rests
    with the attic's picture), stands at 0 under a held clock and with motion off, and stops while a moment of the
    conversation plays or he climbs in or out (`talk.stand`, `_swayRate`: a rate, not a thing drawn, so its spring
    coming back after a moment does not keep the film on its way); a tool may hold it with `_manSway`.
    While his own lines are said his cap dips (`talk.dip`, `o.dip`: the head, ears and cap are drawn moved by it,
    and the captions' line ends at the moved top). At "Okay, now take it." his hand stops wandering just before the flash,
    the shutter kicks it up a little, and he lets the hold go after. `_actNow` reports `attic` (the act), `dip`,
    `hold`, `kick` and `stand`; `_manNow.attic.hip` is his belt's middle, `.q` the step his pose is drawn in. Checks:
    part `acts` (attic).
    On the roof he takes his light from the street's (`_roofO` builds his `o` each frame): `o.light`, the way
    toward the sun in his units, from the sun's side (`_sun.side`) a little from above while the sun is up, giving
    way to the sun's place on the screen below half its strength; his vest, head and arm are lit from that side,
    so his lit side turns with the day. The sun on his edges is in his own drawing, not the street's `_rim`
    strokes: `sunBand` adds his own colour times the sun's (flat colours, `lighter`, three layers so it fades
    inward) just inside a part's sun-side edge, drawn with that part so the parts in front cover it: the cap's
    crown, the vest over his shoulders and down his back, the nape, the top of his forearm and of his thigh, never
    his chest. Each band is as deep as `BAND_W` units where the edge faces the light squarely and thins to nothing
    where it turns away and toward its ends, so nothing switches as the light turns. `_roofGuy` hands it in as
    `o.band`, its strength `BAND_A` times the street's rim strength, faded in with his size on the screen
    (`MAN_TALL` units tall: none under some 50 px, whole from 75 px, so none at the first screen). His shadow on
    the street's ground is his outline (`MAN.roofOutline`, circles at his joints some 6 units deep) cast through `_casters` and `_gp`, so
    it follows any pose a later act gives him. `film._roofNow` is this frame's roof pose; `film._manMove` is the
    checks' way to hand him a test `o.move`. `_manNow.roof` also reports `chest` and `back` (two points of his
    vest, in front of and behind his back line), `light` and `band` (the sun on his cloth's strength). Check:
    part `inspector` (at 393x852, phone at 3x: at the first screen and the call's last moment the lighter of
    those two points on the canvas is on the side the sun stands; `band` is 0 at the first screen and some at the
    call's last moment; at the golden hour the light he is handed points the sun's way; a test offset of 8 units
    moves his shadow's points by exactly 8 units of the ground, and it comes back).
    In the attic `_manNow.attic.light` reports the light on him as the film works it out (`rim` his rim's
    strength, `white` the least of its three colours, `torch`, `flash`). Check: part `inspector` (his rim is
    stronger once the work light is on than in the dark before it, and strongest and white in the flash, less in
    the frames after it).
    In the attic each of his three parts is kept as a picture (`_kept`): a canvas the size of its box on the
    screen, drawn again only when what it shows changes (his breath moves on in steps of a fifth of a
    pixel, `o.q`; the light on him; the camera's zoom), laid on at whole pixels with nothing scaled. Sixteen
    fresh WebKit browsers give the same pictures at the check's places. Never give these canvases
    `willReadFrequently` (drawn on the processor): drawing one again then cost 15 to 20 ms in WebKit, which ate
    the whole saving; the same held for a kept picture of the still air, so the air is drawn straight on.
    **The man standing** (in `MAN`, not yet in the film: only a tool shows him). The same man, from the kneeling
    man's own bones (`MAN.UP`: thigh, shin, trunk, hip and neck read off `roofPose`, his arm's two bones; the boot
    on its sole, its heel's and ball's points), head, cap, vest with its stripes, belt and pouch (`sideTrunk`,
    `sideHead` are the kneeling man's drawing, shared; from behind `vestBack`, `headBack` are the attic man's).
    `MAN.upPose(q)` stands him from his near hip, the trunk's lean, both ankles and the feet's angles, the
    wrists (elbows solved) or the arms' angles, his look and his breath; `MAN.upSide(ctx, o)` draws him from the
    side (`o.pose`, `o.light`, `o.band`, `o.feet` how much of each foot's contact shadow). The poses:
    `MAN.doorPose(H)` standing, his near hand at `H` (the truck's door handle); `MAN.seatPose(H)` seated, hip on
    the seat, hands at `H` (the wheel); `MAN.ladderPose(q)` from behind on the ladder (`cx`, `rail`, `rung`,
    `step`, `up` which foot is a rung higher, `hands`), drawn by `MAN.upBack`, its knees and elbows solved in
    depth (`ik3`; `d3` keeps the 3D ends for the checks); `MAN.upTop(p)` the top of his cap. THE WALK (`WALK`,
    `MAN.walkPlan(D)`, `MAN.walkPose(w, t)`): steps of `WALK.step` units, `WALK.s` s each; a foot lands on its
    heel toe up, rolls flat about the heel, leaves rising about its ball (the boot bends there, `MAN.bootPt`, so
    the toe stays on the ground), so the point of it that is on the ground never slides; the hips go as high as
    standing, lowered just as much as the legs need to reach both ankles (a smooth max); the arms swing against
    the legs. He sets off from standing with a short step and stops with the back foot beside the front one.
    `walkPose` reports each foot's `down`, `on` (where it is on the ground) and `piv` (heel or ball).
    The film's door for tools, `film._manUp` (nothing in the film sets it; unset, nothing of this runs): `{ pose:
    'walk', path: [[x, v], [x, v]], t }` walks him along the ground (`_gp`'s x and v, one depth: a walk toward +x is
    drawn mirrored), `{ pose: 'door' }` at the truck's door, his hand on the handle, `{ pose: 'ladder', rung, up }`,
    `{ pose: 'cab' }` seated behind the cab's side window, cut to the glass and dimmed by it laid back over him
    at 0.55 (`_upPlace` places him, `_upDraw` draws him among the street's things, over the truck or in its
    window, `_upLight` lights him as the kneeling man, `_upCast` adds his shadow to `_casters`). `_manNow.up`
    reports what is drawn of him: `tall` in px, `top`, his joints, each foot as drawn (`at`) and the ground under
    it as the street draws it (`ground`, from `_gp`), the handle, the rails and rungs. Check: part `upright` (the
    walk asked of the rig without a page: a heel or ball on the ground stays put to 1.5 px at twice his size on a
    393 px phone and a foot that is down has one on it, no joint turns over 12 degrees a frame at 60 fps, bones
    keep their length to half a unit, in the poses too; with `_manUp` unset `_manNow.up` stays empty at the first
    screen, the call, the office, the attic, the evening's pose and the page's end; walked along the kerb, his
    feet are on `_gp`'s ground to 1.5 px; at the door his feet on the ground and fingers on the handle, in the cab
    his hip on the seat, on the ladder each hand on its rail and foot on its rung, to 1.5 px; walking under a stepped clock he is drawn at every 1/60 s step). A man
    walking is a moment playing: `_upDraw` sets `_moving` while he walks and the clock runs, so the film draws
    every frame then, not at the slower pace of what only lives by itself (setting `_manUp` does not wake the film:
    a tool sets it, then settles a frame, and the check does the same). At the door his feet stand a step apart and
    his wrist is at the handle's back end, a little below it; the handle is drawn again over his fingers (`o.grip`)
    and the back of his hand over it (`handUp`'s last argument), so his fingers are seen to go under it. On the
    ladder both hands hold the rails above his cap (`LADDER_HANDS`, the high one on the lower foot's side), since the
    ladder is narrower than his shoulders and his head as wide as it: a hand at his shoulder would be hidden by his
    back and one beside his head reads as touching it. `upBack` draws legs, arms, trunk, then the fists (a knuckle
    with three finger bands) and the head last, the head being nearer to us than the hands.
    THROUGH DEPTH (`_upTrack`): a path with more than two points, or whose points differ in depth, is walked through
    the picture, `{ pose: 'walk', path }` or `{ pose: 'walk', way }` with a name from `WAYS` (`arrive`: the truck's
    door, along its side, round the hood, up the lawn to the ladder's foot, 437 units, 15 steps, 9.3 s; `home`: the
    front door, down the lawn, round the hood, along the truck to its door, 408 units, 14 steps, 8.7 s). The walk is
    planned on the path's length on the ground; each foot lands on the ground at its own place on the path, so it
    keeps its size and depth there, and his size follows the depth under his hips. He is seen from the side, turned
    to whichever way the path crosses the screen; each way turns back once, at a corner past the hood, and he turns
    there in one frame with his feet passing. On steep stretches of the screen his legs stop a little further short
    of straight (`REACH_SLANT`, `REACH_MORE`), each foot is turned to the ground's slope over `SLOPE_SPAN`, and his
    shadow is cast joint by joint over the path. Nearer than the truck's middle (`TRUCK_DEPTH`) he is drawn over
    the truck, further he is under it (`_manNow.up.where`). Check: part `upright` (7): along both ways at 393 and
    `arrive` at 1440, stepped by 1/60 s, a foot down holds its place on the ground to 1.5 px and stands on it, the
    shadow's foot is under the foot to 2 px, bones keep their length, no joint turns over 12 degrees a frame but at
    the one turn, where the feet are at most 8 units apart, his size matches the ground under his hips to half a px
    and changes by at most 0.5% a frame, and he is in front of or behind the truck as his depth says.
    THE LADDER, THE ROOF AND THE JOURNEYS. From behind, `MAN.backPose(q)` stands him from his hips' centre and
    both ankles in depth (`AL`, `AR`; z toward the wall, his hips at -8, the rails at 2), hands on the rails
    (`hands`, or a function of the rungs' sole lines and his shoulders) or letting go (`let`: 1 is the hand at his
    side, its finger bands then not drawn, `hold` says which hand holds); `ladderPose` is it on two rungs. A
    hand off its rail hangs by his thigh a little in from his shoulder, and the elbow's pole turns down and back
    as it lets go, so a rising hand comes up before him and inside his outline with the elbow bent, not out like
    a wing, and a hanging arm hangs close (part `upright`: a fist at most 3 units out of its shoulder, an elbow 9,
    a hanging upper arm 15 degrees from straight down).
    `MAN.climbPose(L, c)` climbs (`CLIMB`): one rung every `CLIMB.move` s, the lower foot moving up past the
    other while the opposite hand moves, then the hips rise while the same-side hand moves, each fist kept on its
    rail below the rail's end and within reach of a bent elbow (a straight arm turns the elbow too fast);
    below rung 0 is the arm rise from standing on the ground (`c` -3 to -2). `MAN.topPose(L, at, t, aim)` steps
    off from rungs 9 and 10 onto the roof's line (right foot, then left, each hand leaving its rail as its foot
    goes), takes `CLIMB.steps` side steps to over the kneeling place, squats, and in one frame turns to the side
    view: `MAN.kneelPose(aim, e)` bends the aimed kneeling pose's hip, knee and ankle open by `CLIMB.bend` and
    brings them in, its last frame the aimed pose itself, joint for joint. `MAN.journey(name, t, L, at, aim)`
    plays one of `JOURNEY`: `ladder` from rung 6 to kneeling (4.24 s), `door` a 75-unit walk at depth 0 from the
    front door to the ladder's foot, the climb from the ground and the top (11.81 s), `down` the way down in
    reverse (9.14 s), ending standing at the ladder's foot facing left; it gives `view` (side, back or kneel), `part`,
    `dur`, the pose and `turns`, the times he turns between the side view and the view from behind at the ladder's
    foot. A turn is drawn, not posed (`TURN_IN`): the view from behind is narrowed about the middle of his joints to
    0.6 of its width at the change and widens to whole over 0.1 s after it (or narrows over as long before it,
    going down), since from the side he is as narrow as a body gets and from behind as wide; his shadow is narrowed
    with him. The change into the kneel on the roof stays a change in one frame: crouched, his side is as wide as
    his back, and a narrowed back there read as a man squeezed thin. Through the door for tools: `{ pose: 'journey', name, t, roofOff }`; `KNEEL_AT` is where
    the film draws him kneeling, and a journey aims at the film's own kneeling pose of that frame
    (`_roofNow`). `roofOff` takes the film's kneeling man off the roof (his drawing, his shadow in `_casters`,
    `_headAt`, `_manNow.roof`), so there is one man: a tool sets it with the journey's first frame and unsets
    both after the last; for `down` it stays set. In the kneel the journey's man is drawn as the kneeling man,
    under the roof's clip, with his shadow; `_manNow.up` then gives his joints and `_manNow.aim` the film's
    kneeling pose's, both in screen px. A tool plays a journey by hand by setting `t` each frame (the film's
    clock in s since it set the journey) and settling a frame. Every pose from behind says which feet are planted
     (`plant`, by the move's own timing), so a check holds those to their rung or the roof's line; where two
     heights are joined by a softened max, the softening goes to nothing at a part's ends, where both heights are
     the same, or the hips would jump by its width on the join. Seen from the side at the wall's foot (the walk
     from the door, the stand at the ladder's foot) he is between the wall and its shrubs: what of him is left of
     `WALL_SPLIT` (a line between the shrub on his way and the ladder's left rail, where neither is drawn) is drawn
     before the shrubs, the rest after the ladder, each cut at that line on a whole device pixel (`_upDraw`). On a
     short phone the wall's foot meets the truck's cab roof on the screen; so his boots go behind the shrub on his
     way and do not run along that roof. At the ladder's foot a low shrub of the wall's row (`LADDER_SHRUB`) stands
     in front of the ladder's feet: it is drawn after the ladder and after the man on the ground or the ladder, so
     the ladder's feet and his boots stand hidden in it and he rises out of it as he climbs; its shadow is cast with
     the row's. The cloud's shadow is laid on after it and the ladder (so both darken with the lawn when it passes),
     before the man on the roof. Check: part `upright` (f2), at the ladder's foot the picture round his boots is the
     picture without him.
  - **The attic's light.** The room and his body are drawn as they look lit; the light buffer (`LightBuf`, filled
    by `_atticLight`) says how much of that light each place gets, and is multiplied on once a frame.
    - The dark is dark, and made of light shapes: the room lets `ambT` through, 10% with the eye open and never
      under 6%; the far louvre is a window of cold daylight (`VENT_RGB`) with four dusty shafts and their cold
      patches on the floor; his outline has a cold rim; the phone's screen lights his hand.
    - The eye (`_eye`): 0.45 open when the attic first shows, open in about 1.5 s
      (`E += (1 - E) * (1 - exp(-dt / 0.3))`). It is simply open while things land finished.
    - Spex's light strikes by the clock (`talk.strike`): full in 60 ms, and its first frames read 15% over
      (`over`), settled by 0.3 s. Then: the pool, an oval that lies on the sloping boards (a round light under the
      slope's own directions, kept to the left slope), hot in the middle; a weak spill on the gable and the floor;
      the cone in the buffer; in the air the beam (`_wedgeBmp`: one bitmap made once, widening from the lens, soft
      across, strongest at the phone and gone before the stain, laid on with one drawImage and no clip) with 48
      motes in three depths inside it; with the torch on the vent's shafts and patches drop to a third (the eye
      has adapted), so the two beams are never confused; a star at the lens; the warm
      light the lit roof sends back into the room (onto the near floor, the faces of the far rafters, the tops of
      the insulation in front of him, and his side toward the pool, laid after the shadows so he stands in it);
      the pool's hot middle laid on again in the air (brighter than the boards' own colour, so it stays the
      brightest thing); the stain's wet edge glints (`_glint`). His rims: warm on the side toward the pool
      (`o.rim`), the vent's cold daylight along the top of his cap and his far shoulder (`o.rimC`).
    - Shadows are painted back to the room's own dark (`shade`): the pipe's, away from his hand; a sliver beyond
      each of the two near rafters; a bar above the near tie; his own, toward us. A light bitmap may be coloured,
      so a cold light leaves a cold patch and a warm one a warm patch; `at(x, y)` gives the light in red, green
      and blue. A light or shadow kept to a shape (the pool to the left slope) is never cut with `clip()`: WebKit
      cut a clip's edge a level differently from one frame to the next, and held pictures of one place came out
      different. A light along a line fills the shape with its gradient, a round one is laid on from a copy of its
      bitmap cut to the shape (`_cutBmp`, made again only when the shape moves), and a shadow is filled as its
      common part with the shape (`LightBuf.common`). The same holds on the picture itself: the louvre's shafts
      and the hatch's slab in the air (`_beam`) are laid on from a copy of their bitmap already cut to their shape in
      the beam's own frame (`_beamCut`, kept, so made once); under a clip they came out a level apart in a few pixels,
      depending on the way a place was reached.
    - Grain last (`_grain`): one 128 px noise tile from a fixed seed, 0 to 9 levels added with `lighter`, so a
      place keeps one picture; `_grainAt` says what it adds, for the lid's colour.
    - What does not change is not drawn again. The buffer is filled again only when what it is made from changes
      (`lb.key`: the size, the camera's zoom, the phone's place, the eye, the torch, the flash); at rest under a
      steady torch last frame's buffer is simply multiplied on again. The eye moves on in steps of 1/128 (too
      small to see), so while it opens or comes back after the flash the buffer is made again only at each step.
      (Keeping the still air as a picture was tried and taken out: see below.)
    - The page's ground is worked out from a buffer that only keeps the numbers (`new LightBuf(true)`), with the
      torch simply on or off and the eye open, so it steps once instead of following the strike and the eye.
    - The checks: the three brightness checks (dark before the light, a bright patch where it falls, the flash
      lights everything; `_atticSpot` puts their patch on plain boards in the pool's hot half), and the eye and
      the strike by the clock (`tools/check_film.js`). `film._lightNow` = `{ eye, torch, over, ... }`.
  - **The flash as a photograph.** The same one-shot (`talk.flash`: once a pass, 1.2 s apart at least, never on the
    way up, never with "reduce motion", never in a fast pass), now 1.5 s long, from the lens:
    - its first frame: a flat white veil (gone by about 100 ms), the star at the lens, the phone's screen black;
    - to 120 ms the room at full exposure, but the light falls off from the lens: the far part a step dimmer, the
      far gable two; the flash points away from him, so he gets only what the room bounces back: a dark, slightly
      warm figure against the lit room (his kept body under a warm dark, `MAN_BOUNCE` at `SIL_K`, a trace of the
      vest's orange and stripes left, laid on at the flash's strength after the bloom), with a crisp white rim on
      the side toward the phone; his hand and the phone's metal rim catch it; he does not go pale and comes back
      with the room; after the one white frame the veil's fading tail is laid before him (it is the room's
      overexposure, not light on him), and last again while the ghost shows;
      the bloom sits at the lens (his hand, the phone), no longer on the stain; hard shadows at full size, flat
      colour multiplied on (`_atticShadows` gives the same shapes as the torch's);
    - a ghost: the frame at 120 ms kept a quarter of its size (`_ghostCopy`, one copy for each flash, never with a
      posed clock) and laid back with `screen` at 0.3, fading by 0.9 s (`_ghostLay`); its top row is kept for the lid;
    - the eye knocked to 0.88 and open again by 1.5 s (`knock`);
    - the phone's screen holds the photo until 0.6 s, then the live view again;
    - the page's ground steps once up and once down.
    `film._force = { flash }` still holds its light at a level for the brightness checks, with no veil, ghost or
    knock. The check: a stepped clock across the flash (`tools/check_film.js`).
    Once the story has scrolled away (the white sheet covers it) the loop stops altogether; scrolling, a new
    window size, the tab or the page coming back and "reduce motion" being switched wake it (`wake`).
    The iPhone lid's colour is read back from frames that changed the picture, at most every 160 ms; a read that
    falls inside the 160 ms is put off and made up once it is due, so the last place the scroll stopped at counts.
  - **The cards of the conversations** (Mia's call, Spex Business, the attic) come and go through one small piece,
    `_come(key, reached, replaced, group)`. A card is *wanted* once the scroll has reached it, until a later card
    replaces it, and each scene lays its cards out from what is wanted, never from what happens to be showing: a
    caption that comes in while the pair before it is still going comes in at its own place and stays there (it used
    to come in under the pair and jump up two rows once the pair had gone). A wanted card comes in its turn, `TURN`
    (70 ms) after the card before it in its scene came or went; a card no longer wanted goes at once, on its
    no-bounce spring, and is simply gone if a later card replaced it before it had landed. So a flick across a whole
    conversation gives a short cascade into the right end state (measured: never more than two cards part-way at
    once, against six or seven before). A card's place is on a spring too (`_place`): it starts where it belongs,
    and moves only when a card above it goes. What the checks read (`_callLive`, `_deskLive`, `_talkLive`,
    `_callBoxes`) is what is wanted, so it names a card from the frame it is reached. The motion is the same at 30,
    60 and 120 frames a second, also for a card that waits for its turn (its landing starts at its turn, not at the
    frame that lets it in).
  - **The attic's five moments** (open the camera, light it up, take it; then a circle round the pipe, made white;
    a caption, and the photo filed). The first three lie about 205 px of scroll apart, the last two about 300 px
    each (they play about 4.7 and 4.2 s); the scene's stretch is 600 px longer for them
    (`.scene-talk{min-height:max(2200px, calc(100svh + 1356px))}`). The scroll reaching a mark
    (`TALK_MOMENTS`, shares of the sequence; 24 px of give on the way back) starts a moment, and the moment then
    plays a chain of cues on the clock to its end and rests: `_talkPlan` works the cues out once from the lines'
    word tables (his card at 0, his words from 0.25 s; the phone up; Spex's card and answer; the light at "light
    on,", the zoom at "4x"; with the voices off, the flash 0.9 s into "take it" and Spex's "Got it." about a second
    later; with the voices on, the flash 0.12 s after "Okay, now take it." ends and "Got it." 0.35 s after the flash
    (`VOICE.shutter`, `VOICE.got`); his three asks
    for marks, each done on the photo once his words are said; the "filed" card after the caption), and `_chain`
    keeps each moment's start. Reaching the next moment while one plays hurries it: its
    remaining cues are all due at once, its cards land TURN apart, and the new moment starts once they have
    landed. A moment still waiting for its start when a later one is reached is skipped, so a flick plays only the
    last moment it reaches in full. The photo's three moments are the exception, because the order of their steps
    is the whole message: each says its short form (`short` in `_talkPlan`; `SHORT_TAKE`, `SHORT_MARK`,
    `SHORT_FILE`). The short form is only for what the visitor has scrolled past: when a later moment is reached,
    what this one has left plays in short form (all of it, if it had not begun), every step in turn and none left
    out: the lift in 0.2 s and plain at rest; the red circle drawn in 0.2 s and standing 0.2 s while his next
    line comes; white in 0.18 s, standing 0.13 s; his line, the caption in 0.25 s, standing 0.25 s while the "filed"
    card comes; the flight in 0.28 s; the check; then the filed card stands whole with the photo's picture and its
    check for 0.65 s (`FILED_S`, the end of the photo's story; the moment's own end is that long after the check at
    reading pace too). All of it takes 2.94 s at most, and the next moment (or the
    put-away) starts only once it is shown (`_chain` keeps it: a moment hurried in short form has `w`, and `due`
    and `x` read the short form). The last moment reached always plays at reading pace from its start, after the
    short forms before it: his line said word by word, the mark after his word, so a visitor who stops on it sees
    it said and done. While the page flies past (RUSH) the old rule holds for them too. Scrolled back
    above a moment, it is simply not reached: the picture is the
    rest of the one before, nothing is said again, no flash. 80 px into the next scene the cards are put away.
    With "reduce motion" on the scene is ten stills (`TALK_STILLS`: a moment held at a time when nothing is on
    its way), never the flash. What the checks read (`_talkLive`) is what the latest moment reached rests on.
  - **Mia's call in three moments**, built the attic's way, on the same chain and card layer. The scene's stretch is
    1,300 px. The scroll reaching a mark starts a moment (`CALL_MOMENTS`, shares of the call's part of the stretch,
    `CALL_FROM` px to 150 px before its end, 24 px of give on the way back: at 480, 802 and 991 px into the scene on
    every screen). The first mark is the earliest place where the page's card no longer covers the pill's place at
    any size the checks run at (measured with `notes/build/call-camera/probe-mark.js`: 475 px at 320 x 568, 470 at
    the others), so a thumb that stops as the card lands sees the phone ring (check `callearly`); 60 px into the next scene (`CALL_AWAY`) the call is put away on the clock (1.1 s: as long as the job takes to go into the phone)
    in place of the old fade. `_callPlan` works the cues out once from the lines' word tables (the attic's tempo):
    - *It rings and Mia picks up* (1.8 s): the pill "Incoming call" comes out of the phone, the phone rings twice
      (`RING`: two 0.32 s bursts 0.08 s apart, a 0.44 s rest), shaking and flashing with each burst while ripples
      leave it and he looks toward it; at 1.24 s the same pill turns into "Mia answered": its body springs in width
      (a scale from its left end, so nothing on it stretches), the handset closes and the tick opens, and five bars
      rise and sink to an idle that lives.
    - *The price* (2.9 s): the caller's paper card comes from the left and from in front and settles; the words are
      said one by one while ripples leave the phone and the pill's disc listens; the pill goes back into the phone
      and Mia's glass card opens out of it along its string, turned to face the caller's, no sooner than 0.4 s
      after the caller's last word; her bars kick at each word.
    - *Booked* (3.5 s): the first pair goes up under the page's card as the caller's next card comes; on Mia's word
      "booked" the caller's card goes up, hers rises to the upper place and the result drops under it on a heavier
      spring (12, 0.6) with its band of light; its tick draws itself (two strokes, each grown from its start), a
      bead runs down its string into the phone and the phone dims; it then stands whole for `BOOKED_S` (0.65 s) at
      least.
    - *The job leaves the call* (the put-away's first 1.1 s, `CALL_CAP`): the result narrows to a capsule that still
      reads the booked time (its own title, counter-scaled; the note, the disc and the tick fade; no new element or
      word) by 0.3 s, slides down its string into the phone by 0.85 s, and the phone's screen flashes (`took`) to
      1.1 s, then dims. The other cards leave as before. A put-away reached at `FLICK` screens a second or more (or
      flown past) has `fast` on its chain entry: the capsule has simply happened. Once the camera has left the cab
      (`_rideU`: S.lead from `_ckAt.go` to `_ckAt.office`, 0 to 1) the phone is dark. Check: part `capsule` (the
      capsule draws only `data-booked`, at its own size, the string ends at the phone, not seen once in).
    - *The job's ride* (`_ride`, once a frame in `_rideNow`; drawn by `_truck`): a blue hairline from the phone's foot
      along the beltline and the bed's rail into the tablet's edge (`RIDE_PATH`, truck units) carries one bead. How
      far it has ridden is `_rideU`, the camera's own S.lead between `_ckAt.go` and `_ckAt.office`, never the scroll,
      so it waits where the camera waits (in the phone while the put-away plays) and is one picture from above and
      below. The bead's place (`_rideX`, a table per screen size) is the truck point a little ahead of the screen's
      middle (`RIDE_AHEAD`), eased in from the phone and out to the tablet, never going back; behind it the line is
      lit, ahead of it nothing. How they are drawn is `BEAD`: they must be found at a glance on the white truck,
      where light added to white stays white, so a soft blue band lies under a full blue line, and the bead has a
      blue halo laid on normally (a light-kit bitmap, it shows on white), then its warm added glow (it shows on the
      dark), then a white dot with a blue rim. On the clock the bead breathes and a glint runs along the lit line
      about once a second (life 2). On a phone the office's card rises over the truck as the camera leaves the cab: `_rideStart` (from
      `_geo`, no layout read) finds where the bead itself, at every place it would be drawn over the next `RIDE_FREE`
      of the ride (`_rideTable` from there, four places a step), is first clear of the cards by `RIDE_GAP` and on the
      screen, and from there to the tablet clear of them or off the screen (one place a step): the office's card
      rises with the page and on most phones sweeps over the truck's beltline while the bead would be riding, so
      on those phones (360x780, 375x667, 393x852, 412x915, 430x932) the bead waits until it has passed, past half the
      ride, and leaves at the screen's left edge. The bead waits in the phone until then. The cards' places
      (`_cardBand`) follow index.html's card-in and card-out exactly (drop and shrink about the middle). The bead is judged, not the phone: it goes down from the
      phone's foot onto the beltline at once, and a card's edge can lie between the two (it does in other fonts
      than Apple's, such as Android's). The table is keyed by the cards' heights (`_geoSig`). Check: part `ride` also runs with the cards'
      text made larger and smaller, across the band where the office's card's edge meets the beltline. At
      320x568, and with taller text at 360x640, no place on the screen is clear, so `_rideStart` takes the first place
      from which every judged place of the bead is clear or off the screen (never the phone's foot alone): the bead
      leaves at the screen's left edge. Check (part `ride`): rests at the leaving and the arriving, and jumps that
      land along the ride, the bead never on a card.
      That is where a rest would let it leave, and it holds at any pace: the camera may be behind the scroll (it
      waits while the put-away plays, the page's cards do not), never ahead of it, so in any frame the page is at
      least as far on as a rest would have it, and the office's card, which has passed over the truck where the bead
      may leave, is further past it; the bead's way is judged all the way to the tablet, so no card still below the
      truck rises over it later. A bead that leaves on the way eases in from the place of the ride where it left (a
      frame of a quick scroll can step well past the place, and it would be found already along the truck): `_rideGo`
      holds that place; a jump, a held clock, a fly-past or the ride come back to from below have it where a rest
      does. While it waits in the phone no bead is drawn. So at every pace the bead leaves at or
      past the screen's left edge on all of the checked phones but 320x568 and 360x640 at 140 px a second, where it
      leaves a few px in from it. Check: part `ridepace` (three steady paces,
      seven sizes: never drawn on a card, first drawn near the phone, seen arriving). Nothing
      above the put-away, nothing once he has taken the phone (`_phoneTaken`), nothing in the attic or on the report
      (the street is not drawn there). Motion off: none before the put-away's still (the office's first moment), the
      line lit to the tablet after it, no bead. Check: part `ride`.
    - *The tablet's screen* (`_tab`, once a frame in `_tabNow`; drawn by `_tabDraw` inside `_truck`): the calendar's
      own drawing (`_calDraw` with `st.mini`: no shadow) put on the tilted screen by one transform. Its lines are the
      office's state (`_deskRows`, cached on the office's cue, read by the big calendar too), so it keeps no count of
      its own; the office's cue is read only in frames where the office is drawn (it steps the office's moments).
      None before the bead arrives, Mia's from then; past the office, the last lines it showed. On a phone
      (`st.tex`) every word is a bar: no letters. It flashes 0.6 s as the bead arrives (not where things simply land: `_snap`) and on each request's cue (the
      rings); a gloss band slides across it with the camera; in the dim hours its light lies on the tailgate (light-kit
      bitmap under lighter, `L.win`; all but nothing at noon; none on the report). Motion off: no flash. Check: part
      `tablet` (its light on the report: part `ride`). The job's way is four steps, each seen on its own: the capsule
      into the phone, the bead leaving the cab, the bead at the tablet as it flashes, the calendar opening with its
      line. So the office's first moment waits for the tablet to have shown the arrival for `TAB_HOLD` (`_tabHeld`,
      read in `_deskCue` from the frame before, for the tablet is worked out after the office's cue); where the job
      simply landed (a jump, a held clock) or came in a flick there is no
      flash to wait for. Check: part `order`.
    Each card says in the plan when it comes, when it is done (`outs`, cues of a later moment) and its place
    (`slot`: the upper under the eave, the lower on the truck's roof; on a small phone one place, each card making
    way for the next). The same table names what each moment rests on for the checks. All three moments have a
    short form (`short`), so what the scroll has passed plays fast and in order (the ring and the answer; the
    question and the answer; the question, the answer, the result and its tick, which still stands 0.7 s). What
    Mia answers is always read: once the pill has flipped to "Mia answered" or her price line is whole, the short
    form runs at the clock's own pace, so each stands whole `HEARD_S` (0.65 s) at least before the next thing takes
    it, at any pace below the fly-past (check `callheard`; the short forms take 1.35, 1.69 and 1.95 s). A
    moment the page flew past (RUSH) is finished at once. A visitor who flicks past the put-away's mark before
    the booking has shown has left: the put-away cascades (`cascade` on its plan entry, read by `_chain`), so every
    moment not yet done is hurried at once in order, its words whole and its cards landing one after another, the
    result stands `BOOKED_S`, then the put-away runs (check `flick`: result whole within 1.5 s of the stop, put-away
    within 2.5 s, at rest within 4 s; measured 0.63 / 1.52 / 2.27 s). Stopping before the mark plays as before.
    The attic does not take this rule: its last photo plays at reading pace. With motion off each moment is a
    still, its rest; a
    tool's clock may pose `moment` seconds into the latest one reached, as for the attic. `_callCue` works the
    frame's state out once (the truck's phone, the man on the roof and the cards read it). The pill and the result
    are page cards like the others (`PageCards`: `.fc-pill`, `.fc-booked`); only transforms and opacities are
    written in a frame. Names a checker reads: `_callNow` (`top`, `away`, `ring`, `answered`, `look`, `screen`,
    `booked`, `tick`, `said`, `partial`, `playing`), `_callLive` and `_callBoxes` (the rest of the latest moment,
    top to bottom, and its places), `_callStrings`, `_callRang`, `f._chains.call.m[k]` and `callMoment(k)` (the
    scroll position 60 px past moment k's mark; 3 is the put-away). Its checks are `check_film.js` part `call`
    (`callstage`, `callstills`, `callpace`, `callwait` run alone).
  - **Spex Business's office in three moments**, built the call's way, on the same chain and card layer. The scene's
    stretch is 1,300 px and its clock runs straight. The scroll reaching a mark starts a moment (`DESK_MOMENTS`,
    shares of the stretch from `DESK_FROM`, 24 px of give on the way back: 86, 247 and 425 px into the scene on
    every screen; `deskMoment(k)` is 60 px past each, 3 the put-away), but none begins before the street's camera has
    arrived at the tailgate (`_ckAt.office`) and no card of the call is up; by then the page's card has landed
    clear of the calendar's place at every size the checks run at (check `deskearly`). `_deskPlan` works the cues
    out once from the lines' word tables:
    - *The calendar* (1.5 s, `CAL_OUT`): a thread shoots up from the tablet; the card starts as the tablet's own
      screen (`_tabMini`) and unfolds out of that tilted plane to its place, its upper edge first and its lower edge
      rising inside the screen before it leaves, so its edge never cuts across the tablet. Its flat shape rides on three
      corners (a matrix of its own, `L` on its state, in place of its turn and size) and its lean comes in with it,
      so it starts as exactly the miniature and ends as exactly its own pose, with no jump (a projective matrix
      would do the same, but WebKit draws those wrongly). The canvas renderer lays it on the same corners (`q4`). Mia's job slides up into the first line (`up0`), its tag black
      a while. At a flick, a jump or when the card was still showing, it is simply there (`_deskNow.out`).
    - *The email* (about 6 s): it comes in from the right edge as the tablet rings, a reading light passes over it at
      the pace of its words and its envelope tips; the reply turns out of it on a hinge at its lower edge (on a small
      phone it is the request's other face, a flip) and says its words; a capsule carries the job from the reply
      into the calendar's new line, the count rolls on and a bead runs down the thread into the tablet.
    - *The form* (about 10 s): the same, a little later (once the email's pair has gone) and read slower, its button
      pressing as it is sent; then the three doors: the tags pulse top to bottom, the count pops, and one band of
      light crosses the calendar, which then stands whole.
    - *The put-away* (0.45 s, `DESK_AWAY` px into the next scene): the words go up under the page's card, the calendar
      back down its thread into the tablet.
    Each moment has a short form, so a hurried one plays fast and in order (request, reply, booking, count); each
    reply stands whole `HEARD_S` at least, and the calendar with its new line and count 0.65 s before the put-away
    (checks `deskpace`). Flicked past the put-away's mark, it cascades as the call's does (check `flick`; measured
    0.33 / 1.42 / 3.28 s from 1800 to 3000 in 0.4 s; stopping on the scene, 1800 to 2500 in 0.3 s, still gives
    three booked at 7.67 s, as before). On a phone the tailgate's pose sits `DESK_MAN_IN` px further right, so the man on the roof
    is not cut in half at the screen's left edge. The cards stand between the page's card and the tablet's top
    (`_deskNow.tab`); where a phone's screen is short of room the gaps between them close (8 to 4 units) and then the
    calendar's lines draw closer (34 to 26 units, `rowH` on the calendar's state, which both renderers draw by), so
    no card covers the tablet. The room is measured once per size along the camera's own path (`_camPath`) from
    where the office begins to where the camera waits for its cards, where the tablet stands highest, with 4 units
    to spare for the breath (`_deskFit`): so the cards never follow the camera, and a place on the page is the same
    picture from above or below. On 320 x 568 even that is not enough room, and the newest line would run off the
    screen: there the calendar shows only the lines that fit (`nShow`, one there, at 20 units), with 10 px under the
    card, its head line and count kept; the newest line sits at the bottom and the older ones slide up and fade out
    of its window (`slot` on the calendar's state, read by both renderers). The tablet stays out of sight under the
    card at that size (check `desksmall`; nothing changes at 375 x 667 or 393 x 852).
    Names a checker reads: `_deskNow` (`top`, `away`, `tight`, `tab`,
    `cards`, `rows`, `count`, `fresh`, `cap`, `flip`, `hinge`, `band`, `said`, `playing`), `_deskLive` and
    `_deskBoxes` (the rest of the latest moment, top to bottom, and its places), `_deskUp`, `_deskRang`,
    `f._chains.desk.m[k]` and `deskMoment(k)`. Its checks are `check_film.js` part `desk` (`deskstage`,
    `deskstills`, `deskpace`, `desksweep`, `deskearly`, `desktight` run alone) and the office's lists in
    `check_home.js`.
  - **The phone on the dash** (`_truck`), an object seen through the cab's side window (`CAB_GLASS`): a dark body
    with its side's thickness, an edge that catches the sky and its shadow on the dash. Its screen has three states
    (`_phoneNow.state`): `ringing` (cool white, a burst of light and a shake with each burst of the ring, a green dot
    pulsing at its foot), `answered` (a calm green with three short bars, steady while Mia talks) and `booked` (dim,
    with a small tick, from the moment the phone dims), `took` (a short white flash as the capsule goes in, then
    `booked` again); `off` before the call and once the camera has left the cab. Its light is
    the ready `ring` bitmap already cut to the window's shape (`_roundCut`: made once, no clip()), laid on with
    'lighter', so the ringing phone lights the inside of the glass and no longer glows through the truck's body.
    Names a checker reads: `_phoneNow`, `_phoneAt`, `_phoneGlow` (the bitmap laid on and where), `_cabGlass`.
    Check: `check_film.js` part `phone` (the states in order, ringing at least 1 s, the others at least 0.65 s, at
    rest past each mark and on a thumb's pass; no pixel of the light outside the window).
  - **Speech that reads in silence.** Each line has ONE table of word times (`_wordTimes`: a word every 150 ms,
    +120 ms after a comma, +240 ms after a full stop); an answer starts no sooner than 0.4 s after the question's
    last word. Words appear whole, inside their card, which has its full size from the start (no cursor, never
    letter by letter). A recorded voice would fill the same tables from its own times. A line is measured once
    for a size of screen and kept (`_sayBox`, with where each row ends after each word), so words arriving one by
    one measure nothing again. The speaker's sign has three states: speaking (Spex's bars kick at each word, his
    microphone's ring pulses), listening (three low dots after his name, flicking at Spex's words) and resting.
  - **Card grammar in the attic.** His card comes from his side and Spex's out of the phone (`_cardSt`, below),
    each on its thread; the "filed" card drops from under Spex's answer. As the next moment starts the
    pair before is pushed up and out under the page's card; scrolled back, cards go back where they came from; at
    the put-away the "filed" card goes into the phone. All of it is laid out from the wanted states of `_come` and
    `_place`, so a later layer can draw the same states.
    *One flight at a time.* In each frame the cards that go are taken up first, and only then the cards that come
    or come back, so a coming card waits its turn (TURN) after the ones going, whichever way the scroll goes and
    however fast. A card on its way out keeps the words it showed when it was last wanted (all of them if it had
    shown none): it is empty only between its own arrival and its first word. The check steps every hand-over
    (down, back up, hurried) 1/60 s at a time: no two cards of different moments above 30% overlap.
  - **What the camera sees.** The phone's screen stays its real size; what Spex sets is shown at the size of the
    scene, on the roof. Four white corner marks (`_camMarks`) lie in the slope's own plane, the plane the stain is
    drawn in (`_camFrame`: across U, down V, about the stain's middle, from the room's plates), so they stay on the
    boards under the camera's dolly and sway. They come in 40% large as the camera opens and lock with a small
    overshoot (`talk.lock`); an amber bolt lights outside the upper left corner at "Flash on," (`fx.armed`); at
    "4x" they close in to a quarter of their size on the stain's middle with the phone's own zoom (`talk.zin`). They
    are drawn after the dark, so they read in the dark and in the light alike. The phone's picture is its own
    routine (`_camView`: w by h, u px a unit of the roof, the torch or the flash's look), so the photo can be drawn
    with it too. For the self-checks, `_marksNow` says how strongly the marks and the bolt are drawn and the
    frame's half width; the check (`tools/check_film.js`, `.marks`) reads it at each moment's rest, through the
    bolt's cue to the flash, and in the three stills of the moments' rests with "reduce motion".
  - **The photo: taken, marked, filed.** The three verbs of the page's own card, each in its moment, the marks on
    his word (`_talkPlan`; `PHOTO_LIFT` 0.55 s, `PHOTO_CIRCLE` 0.45 s, `PHOTO_WHITE` 0.3 s, `PHOTO_CAPTION` 0.6 s,
    `PHOTO_FLY` 0.42 s). Taken (third moment, `fx.lift`): 0.1 s after the flash the camera's tight frame on the
    roof becomes a white paper print that lifts off the boards and turns upright to its place at the left, and the
    corner marks go with it; it rests there plain, held. The print is big enough to read what is drawn on it: 46%
    of the film's width (4 by 3, a white border of 3.5%, a paper edge and a shadow plate like the cards'; never too
    narrow for its caption at 11 px, `_captionFit`), under his card and above the phone, turned 2.5 degrees
    clockwise. It lies behind the cards (a card coming in passes in front of it) and in front only while it flies
    (`over`). Marked (fourth moment): he says "Draw a circle around the pipe."; once his words are said
    (`heard`: 0.25 s after his last word) a red ellipse runs round the pipe (`fx.circle`), the app's own mark
    (#E5262B, a fifth larger than what it rings); then "Change it to white." and the circle turns white
    along its own stroke over a thin dark stroke that keeps it readable on the wood (`fx.white`). Captioned and
    filed (fifth moment): "Add a caption: water stain at the vent pipe." and the caption (the page's
    `data-caption`) writes itself on a dark label along the lower edge, 11 to 13 px times the scale (`fx.caption`);
    then the "filed" card drops from under his card and the print flies into the place at its left and is its
    picture from then on, the card's check landing on its corner. Spex says nothing back to the three: what is done
    on the photo is its answer, and its voice bars move while it is done. `_photoSt` gives the print's state as one
    2D matrix (the page writes one transform); `_photoPic` draws the plain picture once for its size and lays the
    marks, in 60ths, over a copy of it in a small canvas (nothing is drawn while no mark moves), and a 48 by 36 copy
    for the card once every mark is whole. Each of its moments plays in full in a pass at reading pace whose flash went
    off, and in its short form once a later moment is reached (see the chain above); the page flying past, a
    jump, or the photo's moment reached in a flick that skipped the light's, simply shows that moment done, and at
    the end the card with its picture (white circle, caption) and check. A print that shows without its lift (passed in a flick, back
    from the card) comes in over 0.3 s. Scrolled back above a moment, exactly its steps are undone: above the last
    the card goes with its picture and the print rests white once the card has gone, above the circle it rests
    plain, above the third moment it is gone; no flash, no flight. With "reduce motion" the stills show it plain,
    red, white, captioned, in the card. A card that comes again after the page went back above it shows first
    without its picture (checked on the picture's own element). Both card renderers draw it. For the self-checks,
    `_photoNow` says its `phase` (none, lift, rest, circle, white, caption, fly or in), `mark` (none, red or white),
    `caption` (on or not) and the marks' progress (c, wh, cap); `_photo.fs` is the caption's size. The check reads
    the print at rest on a 393 by 852 and a 375 by 667 phone through its three moments: its share of the width,
    and that its turned outline covers no word of the page's card, not his head, the phone or a card at rest.
    The pace check (`pace` in `tools/check_film.js`, both phones) scrolls from the light's rest to 60 px past the
    last moment at 100, 250, 600 and 1500 px a second, with a thumb (250 px in half a second, 1.5 s still, again)
    and at reading pace, reading the film's state each 1/60 s: the steps each seen and in order (plain, red, white,
    caption, filed, each standing long enough), red and white read in the print's own pixels on the circle's path,
    never two of his lines at once; the moments scrolled past shown within 2.5 s of the scroll stopping and the
    last one reached then played at reading pace; and while a thumb rests (and at 100 px a second for the circle)
    the moment just reached is never in short form, his line is said word by word and the mark comes after it.
    The attic's checks read each place once the film is at rest (`settle()`, then `rest()`), never after a fixed
    wait; the stage's own checks (the cards' flights, the photo, the voice bars lying down, the camera's creep)
    stand together in `tools/check_film.js` and can be run alone (`require('./tools/check_film.js').attic`). A
    tool's clock may pose `moment` (seconds into the latest attic moment reached): the chain is held there as a
    still is, the flash too.
  - **The film's cards as objects** (the attic's, the call's and the office's cards).
    *His card of three lines.* While the photo is marked his three lines (`TALK_ASK`) share one card, as large as
    the longest of them, so it never moves or changes size: it comes with the first and stays through both
    moments; the line before goes first (0.08 s) and only then the new one comes in (0.1 s), word by word at
    reading pace and whole at once when the film is catching up, so two lines are never drawn over each other
    (`line`, `prev`, `fade`, `inA` in its state; on the page each line is its own set of words, broken as its own and in the card's middle when
    it has one row). The layer holds nine cards; never more than eight show (the stage's check counts them).
    *One small interface, two renderers.* The attic's solver (`_talkCards`) works out each card's state for the
    frame (`_cardSt`: its middle and size on the screen, depth, turn, opacity, the light on it, its shadow, its
    sheen) and hands it to `this._cards.put()`; `end()` shows what was put and hides the rest; `pt()` says where a
    point of a card lies on the screen, so each string ends 6 px in under its own card in either renderer.
    `PageCards` (the default) lays the cards as page elements in `.film-cards`, beside the canvas in the film's
    pinned box, so they move with the picture in the same frame and are as sharp as the page's words at the phone's
    own scale. `CanvasCards` draws them flat into the picture as before. `CARDS` picks one; the address can ask
    with `?cards=page` or `?cards=canvas`, and `CARDS=canvas node tools/check_home.js` runs every check with the
    canvas.
    The page cards are built once from the page's own words (one span a word; `aria-hidden`, never selected, since
    the page already carries the words as text). In a frame only transforms and opacities are written (a class when
    a word is said or a card shows or goes), each only when it changed, and nothing is read back from the page. The
    layer holds the one perspective and its vanishing point, written only when the screen changes size, and a
    card's middle stays in the picture's plane, so only its turn is seen in perspective. (Playwright's WebKit draws
    no perspective at all and draws one written inside a card's own transform wrongly, while it reports the boxes
    as if it did: so the cards never depend on it for their place, and the ink check reads the page's pixels.)
    *The rectangle rule.* The solver never reads the canvas's size: it asks `_free(3)` for its free rectangle (on a
    phone, the film under the page's card) and takes the scene's anchors (his head, the phone, the top of the
    picture, the scale, the sway, the light). A wider layout changes the rectangle, not the solver.
    *Materials* (from the report stage): paper (`#FFFFFF` to `#F6F7F9`, hairline, white top line) for his words and
    the result, the stage phone's glass (its body's gradient, its inset line, a 14% gloss wedge) for Spex; an edge 5
    px times the scale under each; one ready soft shadow plate behind each, moved by transform, lying away from the
    lens when the light is on and under the card in the dark (40% there). *Rest pose* (`CARD_POSE`, R5): his words
    turned 6 degrees toward the answer, the answer 6 toward him, the result 8 toward the middle, all leaning back
    3 to 4 degrees, in the stage's perspective (1,250 px; 1,700 wide); depth by role, his words 60 px, the answer
    100, the result 140. The size on the screen is the layout's whatever the depth, so the stacking never changes;
    depth shows in the shadow, the turn and the sway (a card sways with the room at rest, a little more the nearer
    it is; it never rides the camera's creep or its push as the light strikes). *Light:* paper at 84% in the dark,
    92% under the torch, 100% in the flash (`.fc-dim`); a tint of at most 6% toward the torch, and the flash's white
    frame as the card's own brightening (`.fc-lit`), since the canvas's veil does not reach page elements; a band of
    sheen crosses a card once as it lands (0.4 s). Cards lean back up to 3 degrees with the scroll's speed.
    *Arrivals in depth:* his words come from his side and from in front (21% larger, 200 px nearer, a third of the
    way toward his cap) and settle back; Spex's answer opens out of the phone along its string, from 35% of its
    size, turning in from 28 degrees; the result drops from the foot of the answer to the front; the pair before is
    pushed back (80 px, 12% dimmer) and up under the page's card. The only bounce is the landing's (`_come`'s pop
    spring, about 4%); one card flies at a time (`TURN`); with reduce motion every state is finished and nothing
    moves. Strings are tapered, 0.75 px at the device to 2 px at the card (`_string`).
  - **The attic's camera.** It moves through the room instead of zooming a flat picture. The room is drawn as
    plates by depth (`_atticRoom`'s `M(x, y, k)`: the far gable is depth 1, the nearest rafters 9, he stands at
    `ATTIC_KM` 8): a step nearer (`dl`) brings each depth closer by `1 / (1 + k dl)`, a step sideways slides it by
    k times the step, so the near rafters pass the far ones. It creeps in with the scroll through the
    conversation (his plane 4.5% nearer at its end), leans in 2% more as Spex's light strikes (`talk.push`), and
    at rest sways as if held by hand on two periods that never line up (11 s and 17 s; about 2.5 px on his plane,
    a fifth of that on the far gable). The light's places (the louvre, its shafts, the pool, the pipe, the
    rafters' shadows) come from the same plates, so the light stays on what it lies on. His plane moves in whole
    device pixels only, and a kept picture moved by whole pixels is laid again, not drawn again (`_kept`'s key
    holds where the picture lies within its first pixel, not which pixel). The sway reads the life time in steps
    of 1/15 s, so the light buffer is made again at most 15 times a second at rest.
  - **Life at rest** (the rest rule). What moves by itself in the attic reads the film's life time (`_lifeT`, set
    in `_frame`), not the clock: it runs with the clock for 8 s after the last scroll, touch or pointer move,
    slows to a stop over the next 2 s (`_lifeA` eases from 1 to 0), then stands, and the attic draws nothing at
    all until the page is stirred again (`_life` 0); a stir draws at once. With reduce motion it never runs. On it:
    the camera's sway; his breath (4.8 s, his shoulders lift 1.3 units); his hand's wander (1.5 to 2.5 units on
    three periods, 2.3, 3.7 and about 1.2 s, half as much with the phone lowered), which walks the pool about twice
    as far and so the beam, the cone and the shadows; the phone's tilt, which follows the hand a hair late and
    comes up on a softer spring than the arm (`talk.tilt`); the dust in the beam. The arm is two bones of fixed
    length (`ik3`, 88 and 72 units). Spex's voice bars move only while someone speaks (`talk.voice`) and lie down
    between. All of it moves in steps of 1/15 s, so at rest his kept pictures and the light buffer are made again
    at most 15 times a second (measured in WebKit: a frame at rest costs what a steady frame cost before). Check:
    the picture changes at rest, the light follows, after 10 s it is still and draws nothing, a touch wakes it.
  - **The attic's put-away.** Once the cards are put away (80 px into the next scene), he lowers the phone 0.3 s
    into it, the pool slides down the boards with his aim, and at 0.55 s Spex's light goes out; the eye, set for
    it, finds the attic darker and opens again in its own time (`_eyeDown`, then `_eye`), and the camera eases
    back the 2% it leaned in. Scrolled back up, he raises the phone again and the light is simply on: no strike,
    no flash. Check: lowered and dark at the put-away, raised and lit back up, no flash either way.
  - **The night glass.** The glass's colours are tokens in `index.html` (`--glass`, `--glass-bar`, `--glass-edge`,
    `--glass-ink`, …), used by the page's card and its header bar. While the film draws the attic alone, on a
    phone, it sets `html.film-night` (`_night`, touched only when it changes): the tint becomes
    `rgba(18,20,26,.62)`, the words white, the edge white at 14%, the header's black button white; it fades in
    0.28 s (no fade with reduce motion). Only colours change. The blur stays on the element itself. The card's top
    edge catches Spex's lamp where it is along the edge, and the flash (`_cardLight`: `--hi` and `--hi-x` on the
    attic's card, stepped, so the page is restyled only when the light visibly changes). Two checks: the class is
    on only in the attic (both ways down the page, on a phone and in the wide layout), and every word on it stands out at
    4.5 to 1 or more in the dark, in torchlight and in the flash's white frame (measured from the screen, the words
    taken out: 14.4, 14.4 and 4.9 at the least). A third (`.wayout`): at 250 px a second through the way in and the
    way out, the page's transitions stepped on the film's clock at 60 frames a second, no frame's step of a card's
    background is more than a fifth of the whole change, both ways (measured: 0.12 and 0.15). Recordings
    (`home-anim/tools/clip.js`) step each transition from the frame it began in; they used to set it to the
    recording's own time, so it landed at once and the glass seemed to flip.
  - **Where things sit.** Where the sections, the cards, the first screen's words and the white sheet sit on the
    page is read again only when one of them changes size, and in the very next frame: a `ResizeObserver` watches
    them (each section's own blocks too, since the first screen keeps its height while its words grow). At rest
    nothing is read. A browser without an observer reads it every 600 ms, as before.
    When the first screen's words end lower than before (the "Try Spex now" stylesheet or a font arriving late),
    the street does not hop to its new place: the camera's difference goes on a spring (`hero.glide`) and runs
    out in about half a second. (Measured with the stylesheet 400 ms late: one frame of 15 px before, at most
    0.85 px a frame now.) A change between the narrow and the wide layout is a new picture and does not glide.
- **The phone call in Mia's scene** is written in `index.html` (the block marked `data-call`,
  hidden from sight and read by screen readers): the caller's lines are marked `data-who="call"`
  and Mia's `data-who="mia"`, and the block itself carries the words of the small cards
  (`data-ring`, `data-answered`, `data-booked`, `data-booked-note`). The film draws those very
  words, so to change one, change it there; `data-booked` must stay the same as the first
  `data-when` of the calendar in the next scene (a self-check says so). The cards hang between
  the eave, where he kneels on the roof, and the roof of the truck. That gap belongs to the
  drawing (the house and the truck sit on two layers that move almost together), so it holds one
  question with its answer and no more, and the cards are sized to it. Where the page's own card
  comes lower than the eave (a phone with its browser bars showing), the truck sits lower on the
  screen to keep the gap; on a small phone there is room for one card at a time, and each takes
  the place of the one before. What the scene promises is what the page's own card says, which
  Moises approved on 2026-11-11: Mia "picks up every call, answers the usual questions and books
  the job on your calendar". The Mia that is built today answers, quotes from the inspector's
  price list, puts the caller through to the inspector and takes messages; it does not book
  (`backend/supabase/functions/mia-webhook/core.ts` in the app's repo, read on 2026-11-12 at
  0edf7a8: "No booking"). By his decision of 2026-11-08, booking comes once Inspyx holds the
  inspector's calendar. The page's tag says "Arrives with the pilot".
- **The two requests in the Spex Business scene** are written in `index.html` (the block marked
  `data-desk`, hidden from sight and read by screen readers): each request and reply is a line
  marked `data-who` (`mail`, `form` or `biz`), and each line of the calendar is marked `data-row`
  with its time (`data-when`) and its door (`data-from`). The film draws those very words, so to
  change one, change it there. How the cards are laid out depends on the room under the page's
  own card: with room (a wide window, a tablet, a tall phone) a request and its reply sit one
  above the other over the calendar; on a phone with its browser bars showing, the reply takes
  the request's place; on a small phone, once a job is booked the reply makes way and the
  calendar moves up to show every line. What the scene promises follows Moises's rules for Spex
  Business (interview of 2026-11-09): for a new request it replies with a time and a price from
  the inspector's own price list and books the job; everything else it writes waits for the
  inspector's tap on Send.
- **The conversation in the Spex scene** is written in `index.html` (the block marked
  `data-talk`, hidden from sight and read by screen readers). The film draws those very words, so
  to change a line, change it there. Spex's answers follow how Spex really runs the camera
  (`backend/spex_relay/relay/spex.py` in the app's repo, read on 2026-11-11 at 7e35c44): it opens
  the camera when asked, sets zoom, light and flash by voice, never takes the photo by itself,
  and says back only what was really set.
- **The voices** (local branch only). The thirteen spoken lines (the call's four, the attic's nine) have
  recordings; the film can say them once the visitor asks for sound, and never before.
  - **Who speaks.** The caller is the voice Zubenelgenubi, Mia is Sulafat, Spex is Puck, and the inspector in the
    attic is Umbriel, directed as an ordinary man on the job: normal pitch, plain and brisk. All six of his lines
    are one voice and one direction; "Hey Spex" stands once, in his first line.
  - **The packs.** `node tools/voice_build.js <folder of the recordings>` (the folder holds `lines.final.json`
    and one `<line>.wav` per line, 24 kHz, one channel) writes `assets/voice/call.js` and `assets/voice/talk.js`:
    each scene's lines end to end in ONE strip of sound, 0.25 s of silence before, between and after them, as
    MP3 at 40 kbit/s (the lowest rate at which each of the call's lines keeps its loudness within 3 dB of its
    recording in every twentieth of its length; at 32 Mia's hissing sounds lost up to 4.9 dB), carried as text inside a script file, with
    each line's place and length in the strip, its word times, its stretches of speech, its last sound and its
    loudness fifty times a second in ten steps. The page's security header lets the page run its own scripts
    but not fetch its own files, so the sound travels as a script; the header, `tools/serve.js` and the header
    checks are unchanged. It also writes `tools/voice_manifest.json` (each line's words, speaker, voice, maker,
    take, checksum, `stand_in`, `listen`) and `tools/voice_licences.md` (where each recording came from, as a
    table for maintainers: kept beside the code, never in the served folder, and naming no cloud project). It refuses a recording whose words are not letter for letter the
    page's (read from `index.html` the way the film reads them), a line of the page with no recording, a
    recording with no line, and a recording whose checksum is not its entry's. Sizes: call.js 70,950 bytes,
    talk.js 156,306 (227,256 together as sent uncompressed; 150 KB with Brotli, 154 KB with gzip).
  - **The player** (`assets/voice/voice.js`, 6.1 KB, loaded after the tap): it is handed the sound system the
    film made and decodes each pack once. The browsers' decoders leave different silences before the sound
    (WebKit 24 ms more than Chromium here): it finds the first sound again in what it decoded and shifts every
    line's place by the difference. `say(line, when)` plays that slice at an exact time of the sound system, with
    6 ms fades in and out; `cut(line, 'now' | 'dip')` ends it with an 80 ms fade at once, or at the next quiet place
    (the end of the word being said, or 40 ms at the bottom of the loudness curve, which finds the gap between two
    words where a line's word times are coarse; at once if neither is within 0.6 s); `clock(line)` the seconds of it heard
    so far (the output delay taken off); `level(line)` its loudness now, from the curve; `hush()`, `sleep()`,
    `wake()`. It never plays two lines at once (`say` is refused while another sounds), and keeps no timer. A
    recorder that steps the film's clock gets a player that keeps the film's time and makes no sound
    (`virtual`): the log then says where the film said each line, and the recorder lays the recordings there.
  - **The switch.** `film.sound(true)` is the only way in (the next stage's button calls it from inside the
    visitor's tap): it makes the sound system inside that call, sets the audio session to "playback" where the
    browser has it, and loads the player by a script tag. Each scene's pack follows by its own script tag once the
    visitor is within two screens of the scene. `film.sound(false)`: silent within 80 ms, the session back to
    "auto". Until `sound(true)` nothing under `/assets/voice/` is asked for, no sound system exists and the film
    keeps no voice state (`film._vo` is undefined): the film is today's to the frame. Any failure (no sound system,
    the browser refusing it, the player or a pack not loading or not decoding) turns the sound off; the film goes on
    silent and nothing is retried by itself. A hidden tab and the white sheet over the film put the sound system to
    sleep (the hidden tab on the browser's own event: it draws no frames); the Try Spex overlay switches the sound
    off as it opens (its one line in `try-app.js`).
  - **The button** (`.snd`, `[data-snd]`, in `index.html` just before the film's box, which is hidden from screen
    readers; `_sndInit` and `_sndStep` in `home.js`). The visitor's one control of the voices: its click calls
    `film.sound(true)` inside the tap (a phone's browser starts sound only there), and again `sound(false)`. Its
    name for screen readers is "Play the voices", with `aria-pressed` saying on or off; no visible word. When the
    voices could not load and the button shakes (`s-fail`), a polite live region just before it (`[data-snd-said]`,
    visually hidden by `.sr`, empty at rest) is given its own `data-said` line, "The voices could not load.", in the
    frame the shake starts, so a screen reader hears it once; a press empties it first, so a second failure is said
    again (checked in `voiceGuards`). In the tab
    order right after "Try Spex now"; Space and Enter press it; the page's focus ring. A 44 px touch area round a
    40 px disc of the scroll hint's white glass (no blur behind it: the film moves its disc, and a blur would be
    worked out again at each step), the speaker drawn in the page's line style inside the page (no picture file,
    no request). On a phone it is fixed 86 px from the top (plus the safe area) and 22 px from the right, so a
    docked card's rounded corner (28 px) wraps it 8 px from both edges, as that card's own control; on the first
    screen it floats clear of the headline. On a tablet it keeps that place in the centred column; on a wide
    screen its disc stands 16 px inside the top right corner of the film's free part of the window (from 88 px
    down, under the header, to 24 px from the window's right edge: fixed, 102 px from the top and 38 px from the
    right, its 2 px inset making the 16). It hides with the film under the white sheet (`gone`) and comes back on the
    way up; with scripts off the noscript rule hides it; with no film it is `hidden`. Its state is a class the
    film's frame sets, and `aria-pressed` follows it in the same frame:
    `s-off` (white glass, speaker with a cross), `s-invite` (the same, with two rings), `s-load` (black, its two
    waves drawing in one after the other until the player and the near scene's pack are ready), `s-on` (black,
    two waves), `s-speak` (black, three bars on the line's loudness curve, resting 0.5 s between two lines),
    `s-fail` (back to white with one shake of 0.42 s, then `s-off`, when a pack or the player failed; the film
    goes on silent). In the attic's night glass the tones swap: dark glass when off, a white disc with dark marks
    when on. A finger dips the disc to 94% and it springs back. What moves on it (the disc, the two rings, the
    two waves, the three bars: eight elements) is written by the film's frame from its clock, transform and
    opacity only, each only when it changes; no CSS transition or animation. `SND_ASK` holds its numbers.
  - **The invitation.** Once a visit, when the phone on the dash first rings and sound is off: two rings leave
    the disc in the phone's rhythm (ring, ring 0.4 s later, a pause, ring, ring), 3.2 s in all, starting with the
    phone's first burst (`_sndBell`, set where the call works out its ring). Never with motion off, never while
    the page moves at 900 px a second or more (it stops there for good), never once the button has been pressed,
    never with sound on. It is the only moment the button asks for the eye.
  - **With motion off** the button changes state at once and nothing on it moves: no dip, no rings, the waves
    and the bars stand still (one pose a state).
  - **One table, two clocks.** With sound on and a scene's pack decoded, its lines' tables of word times are the
    recordings' (`_vTable`: the words' starts, the last word, the phrase ends, and `end`, the last sound); with
    sound off they are today's. `_setWords` is the one place that changes a scene's tables, and it throws the kept
    plan away with them. A scene changes tables only when none of its moments is under way (what it had reached
    then stands finished), so a moment that began on one clock finishes on it. A voiced answer starts 0.3 s after
    the question's last sound; Spex marks the photo 0.15 s after his line's last sound; the flash goes 0.12 s after
    the end of "Okay, now take it."; the moment runs on from a line's last sound. Silent tables have no `end`, and the
    plans work them out exactly as before. **The one exception to the one clock:** while a line sounds, its
    clock is the sound system's own (where the voice has reached, less the output delay): the card's words (a
    word shows 0.06 s before it is heard), its bars (`level`), the caller's rings (one on each peak of his
    loudness) and the moment's cues (the moment's start is held where the voice says it is, never moved back)
    read it. Everything else reads the film's clock, and nothing calls `performance.now`, `Date.now`,
    `setTimeout` or `setInterval`.
  - **The director** (`_voiceStep`, once a frame before the draw; `VOICE` holds its numbers; `film._vo.log` its
    log: line, start, due, end, how it ended (`whole`, `finish`, `dip`, `now`, `off`, `hidden`, `sheet`), what was
    left unsaid, the frame, the page's speed). A person's line starts when its card's first word is due, at that
    time of the sound system, never while the page moves faster than 900 px a second nor while the attic's cards
    are not drawn yet on the way in through the vent (the line waits, its card showing no word) and never later than 0.3 s after it was due (then it is dropped and its card says its words
    at the film's pace). Only the newest moment reached speaks (the put-away counts: a scene flown past to its
    put-away says nothing): a newer moment reached while a line sounds takes the voice:
    the line finishes if 0.7 s or less of it is left, else it ends with the word being said; the newer line waits
    (its moment held, its card showing no word) and starts 0.15 s after the voice is silent. A line of an older
    moment that has not started is dropped. Scrolled back above its moment, a line stops at once and nothing is
    said on the way up; coming down again it is said again. The office says nothing. A flick past a scene is
    silent: its moments land finished as today. Sound switched on while the visitor is in a scene plays the newest
    moment reached again from its start, on the voice (the tap is answered at once). With motion off a still's
    lines are said once each as it is reached, all its words shown. With the clock held, nothing is said. While a
    line sounds the film draws every frame.
  - **Checks:** `tools/check_voice.js` (the film's part `voice`): nothing asked and no sound system before the
    tap; each scene's lines in order, one at a time, each within 50 ms of the frame its first word shows, the words
    never ahead of the voice, the answers 0.3 s after the question, "booked" and "light on" on the word; the office
    silent; a flick silent (a pack that comes only after the flick too); a thumb's pass chopping no word and never
    waiting over 1 s; sound off within 150 ms; a pack answering 404; a hidden tab; the tap in mid-scene answered; a
    moment left while its line sounds; the button (a real button named "Play the voices", 44 px, off at first;
    one click loads and the next line sounds; a second click silent within 150 ms, saying off in the next frame; gone
    at the white sheet and with scripts off; clear of the page's words by 8 px at seven phone widths, first screen
    and docked cards; the invitation once, on the first ring, 3.2 s, never with sound on, after a press or at a fast
    pass; with motion off nothing on it moves; Try Spex hushes the film and the button says so). They run on the browser's own clock (a voice runs on real time). Every other
    check runs with sound never switched on. A recorder (`clip.js` steps the clock) gets the player's silent
    `virtual` mode: the director's log then says where each line goes under the picture.
  - **R10, the voice giving way, in numbers:** a line whose moment is left, or that a newer moment overtakes,
    finishes if 0.7 s or less of it is left, else fades over 80 ms at its next quiet place (a word's end, or 40 ms
    at the bottom of its loudness curve), at most 0.6 s on; the next line may start 0.15 s after it is silent, and
    not later than 0.3 s after its due time, else its card says its words at the film's pace. In both scenes the
    next moment begins well after the one before is left, so on a visitor's path the 0.15 s is never the wait.
    Scrolling back above a moment's mark is not leaving it forward: its line ends at once with an 80 ms fade
    (`cut(line, 'now')`), even inside a word.
  - **The release guard.** Before the voices go out, the release runs
    `node tools/check_voice.js voiceRelease` (it is not in the everyday run): it fails while any line of
    `tools/voice_manifest.json` is marked `stand_in`, while any spoken line of the page has no recording made from
    the same words (in the manifest and in its pack), and while any recording (in `$VOICE_RECORDINGS`, by default
    `notes/voice/final` beside the work tree) has a checksum other than the one the pack was built from. Mia's
    voice (Sulafat) was chosen as the film's own: `tools/voice_build.js` names it among the chosen voices
    (`CHOSEN`), so her two lines, call1 and call3, are not stand-ins whatever their recordings' entries say, and
    the guard passes.
  - **Known limits:** The inner word times of call0,
    call1, talk0, talk2 and talk4 are good to a fifth of a second (`listen`); their words show one by one all the
    same. Where a comma's pause in a recording is too short for the measure to find, its place (and a word start
    no dip shows) is read off the loudness by eye and written into `notes/voice/times.py` (`PAUSES`, `STARTS`).
    Not verified without a real phone: the tap rule, the silent switch with "playback", a call coming in, a locked
    screen, the delay with wireless earphones.
- **Safari's top bar follows the page (the lid; built 2026-11-12, published at his word).** On an iPhone
  the strip with the clock, the Wi-Fi and the battery takes the colour of what lies under it: the
  sky's blue at the top of the page, the dark of the attic, white over the white sheet, black over
  the waitlist.
  - **His words.** 16:41:27Z: "that white banner up top ... the banner is like a light blue that
    matches the sky ... Is that actually possible, or does it have to be white?" 17:17:45Z: "if this
    is something that each person has to do in the settings of their phone, then it's not worth it.
    This has to be something that comes with the website." 17:27:23Z, with two screenshots: "On
    Google Chrome, it's white, but on Safari, it is light blue. Even though it's not the exact light
    blue, needed to perfectly blend into the background." 17:39:02Z: "when you're in the attic, the
    whole scene turns dark. I would like to know if I can get that thing to switch from light blue
    to dark so that it can basically match the site ... a fully immersive experience". Shown four
    pictures from iOS 27 and asked whether to publish it when Vercel's limit frees: "Yes, publish
    it" (18:08:34Z).
  - **How it works.** A strip (`.lid`, `[data-lid]`) is pinned to the top edge of the screen, 12 px
    deep, full width, over everything. `home.js` gives it the colour of what lies under it: the
    film's top row (the middle of five points across the row, so that a star is not taken for the
    sky), then white, black and white by the same marks that colour the body for the bottom of the
    screen. On the local branch `claude/home-animations` that colour is worked out from the numbers
    each frame is drawn with, never read back from the picture (see "The lid's colour, worked out"
    under the film). Safari colours its top bar
    from that strip and follows it. Because the strip is the film's own top row, it cannot be seen.
  - **What was measured** (iOS simulator, iPhone 17, 2026-11-12, with parts of the page painted in
    loud colours): on iOS 26.4 the body, the html element, the film's box and a theme-color tag all
    turned dark and the bar stayed blue; with the strip alone it turned dark. On iOS 27.0 a red body
    left the bar as it was, and a green strip made it green, also when the strip was added after
    the page had loaded. The bar takes the new colour a moment after scrolling stops. On iOS 27.0
    the page as built was then seen at four places: the sky, the attic, the white sheet, the
    waitlist. Earlier that day this manual and `home.js` said the top is read once per visit: that
    was true of everything tried then, and the strip had not been tried.
  - **For the first paint,** before the script runs, every other place a browser may read names
    one blue, `--sky` (#94B2CB): the theme-color tag (phones), the html and body grounds (phones)
    and the film's box. It is the film's top row as the page opens; a lighter blue showed as a band
    on his iPhone. A check holds `--sky` to the film's top row.
  - **Limits.** Chrome on an iPhone paints its own bars white for every site: no page can change
    that. The lid is switched on by the script on an iPhone only (`html.lid-on`): nothing else
    reads it. Seen in the simulator (iOS 26.4 and 27.0), not yet on a real iPhone. The self-checks
    hold the page's part (the strip's place and colours); what Safari then does no check can see.
- **The calculator** multiplies the visitor's own numbers. Nothing is sent anywhere. It starts at
  3 inspections a week, 1 hour writing each report, 1 call to voicemail a week and a $400 fee
  (so "3 hours a week" and "$1,600 a month"). Those are Moises's numbers, 2026-11-12 16:41:27Z: "I
  want that set to default three inspections a week, 1 hour writing each report, and one call to
  voicemail a week. Let's have the people raise that themselves so that it's more impactful on
  them how much they're missing out on." Before that it started at 8, 2, 5 and $400 (16 hours,
  $8,800), which were Claude's. The numbers stand twice, in `index.html` and in `home.js`, and a
  check holds the two equal. One hour reads "1 hour a week" (it read "1 hours").
- **The waitlist form** sends the email and the two taps to `join_waitlist()` in Inspyx's own
  database (Supabase), with the project's publishable key. See `../backend/waitlist/schema.sql`.
  That database piece was applied to the company's own project on 2026-11-11 (the migration `website_waitlist`),
  on Moises's yes.
  A hidden field catches robots. A copy of the page marked `data-preview` on the form sends nothing.
- **Stripe's return messages.** Since 2026-11-09 Stripe sends inspectors back here from Inspyx's
  plan pages (the billing Edge Function's success_url, return_url and cancel_url default to
  https://inspyx.com/?billing=done, back and canceled). With one of those, the page shows that
  message and nothing else (words approved by Moises 2026-11-09):
  done "You're all set. Your Inspyx plan has started. Tap ✓ at the top to go back to the app.",
  back "All done. Tap ✓ at the top to go back to Inspyx.",
  canceled "No charge was made. Tap ✓ at the top to go back to Inspyx."
- **No longer on the home page:** the "Apply for the pilot" button to the Google Form
  "Inspyx Pilot Application" (owned by support@). The waitlist form takes its place. Since
  2026-11-12 the pricing page's button goes to the waitlist too, and says "Join the waitlist" (see
  "Their new look"), so nothing on the site links the Google Form any more. The form itself is kept.

### The page around the film is main's

The film was built on its own branch and fitted onto main's page as it stood on 2026-12-19 (main 086c829). Who
owns what, so that the next merge knows which side wins where:

- **A. The film is the branch's, whole.** Its code in `assets/home.js`, its block of the page (the first screen's
  layout, the four scenes with their hidden text and spoken lines, the page elements it moves, the sound button,
  the film's box and canvas), its rules in the stylesheet, `assets/voice/*` and their director. Main's own rework
  of the film (the 45-second player in a dialog with its controls and keys, the captions over the drawing on a
  phone with their short words, the face medallions from `assets/film-faces.jpg`, the bevelled buttons of the
  first screen) is not carried: it left with the code that drew it, and so did main's checks of it.
- **B. Everything else is main's, letter for letter:** the head (title, descriptions, search and share tags,
  structured data, the search engines' verification tag, the visit counter's script, the icons), the header and
  its logo, every section under the film, the prices, the footer, the scripts main loads (`places.js` and the
  others), and the try phone (`assets/try/*`). Two small things of the film's stand in main's parts: the sound
  button is hidden without scripts (one more name in main's `<noscript>` line), and at night the header's mark
  turns white with its name (main's mark is filled dark in its own markup, so one rule fills it at night only). The
  header's button keeps main's look (its bevel, its reflection, its press); at night the film turns it white, as it
  does the rest of the header's glass.
  In `assets/try/` the film keeps two things: the "Try Spex now" and "Try Mia now" buttons are in the page's own
  markup (so the first screen is whole at its first paint and the film measures where its words end; `try.js`
  finds them there instead of making them, and takes them out when the demos are switched off), and the demo
  stops the film's voices as it opens (`try-app.js`).
- **C. The words a visitor reads are main's,** outside the film's spoken lines and the film's own cards. In the
  film's layout they are main's words: the first screen's button says "Start your plan" and goes to /pricing, the
  scenes' tags say "Available now", the office's card says what main's says. The first screen carries main's three
  buttons: "Start your plan", "Try Spex now" and "Try Mia now", each with main's link and behaviour ("Try Mia now"
  in main's own green and handset). On a wide screen the three stand in the words' column (where it is too narrow for three, "Try Mia
  now" takes the next line, from the column's edge). In the narrow layout they share the film's one row, each as
  wide as its words need and the rest of the row shared out evenly, every label on one line: the letters go down with
  the screen's width, never under 13 px (the three labels together are 19.8 times the letters' size), the side
  padding is 4 px, the Try buttons' icons go and their small lines are kept for screen readers only (as main keeps
  them on a phone). So the row ends exactly where the film's row of two ended, the film's measure of where the words
  end (`data-hero-end`) is unchanged and the film composes every phone's first screen as before, the man on the roof
  clear of the row. Under 346 px wide (the 320 px phones) three labels of 13 px do not fit one row: there "Try Mia
  now" stands under it on a row of its own, which moves the end of the words, and the film's first screen, down at
  those widths only. On a wide screen the film's mist behind the words takes in the third button. `check_home.js`
  checks the three at every phone width from 320 to 430 px, a tablet and a laptop.
- **D. The 3D report scene is main's, byte for byte** (from the line with `data-shot` to the first `</section>`
  after it, its styles and its script): `shotpin` pins it to main's. The film's small copy of it at the end of the
  day is photographed from the stage (`.shot-stage`), which main has not changed.
- **E. Both sides' checks live on:** main's checks of main's page, and the film's. Where a pinned word or picture
  moves because main's page stands around the film, it is pinned anew only with a file that shows the difference
  lies in main's part of the page alone.

### Taking main again

1. `git fetch origin main`, then `git merge origin/main` (one merge commit; never rebase).
2. Most of main's daily edits (the head, the header, the words under the film, the footer) merge by themselves:
   the film's part of `index.html` lies in whole blocks (its rules in the stylesheet; from the first screen's
   `<section class="hero"` to the film's box). A conflict inside those blocks is resolved for the film, except
   for words: a word of main's that changed in the first screen or on a scene's card is taken into the film's
   layout.
3. `assets/home.js`: the film's side whole, unless main changed the 3D scene's script (from "The report's product
   shot under the film" to the end): that part is main's.
4. `tools/check_home.js` and `tools/undo_checks.py`: the film's checks stay; main's checks of main's page are
   taken; main's checks of any rework of the film go with it. Run `pins.py` (0 wrong).
5. `git merge-tree --write-tree origin/main HEAD` reports no conflict once the merge is in.
6. Check: the canvas against the approved film at the usual places (0 px), the page's text against main's
   (differences only in the film's block and the first screen), the head against main's, `shotpin`, then the
   parts touched and the whole suite.

### Checking it

From the repo's top folder:

```
node tools/serve.js &            # the site at http://localhost:4173/, with clean URLs like Vercel's
node tools/check_home.js         # the self-checks: the promise and its terms, form, calculator, Stripe messages, keyboard, tap targets, motion off, Mia's phone call, the Spex Business requests, the Spex conversation, the film's clock and moments, the ground under the film, very tall windows, tablet and wide layouts
node tools/check_film.js         # only the checks of the film's clock and moments (they are part of check_home.js too): the quick round while working on the film
node tools/shots.js out 390 844 -- t:1 call:0.5 desk:0.4 talk:0.6 5650   # pictures at film moments, points in Mia's phone call, the Spex Business requests or the Spex conversation, or scroll positions
node tools/shots.js out 390 844 2 --bars=180 -- desk:1      # the same phone with its browser's bars showing: the screen people really see first
node tools/shots.js out 393 852 2 -- talk:0.8@950 talk:0.8@1300   # the latest attic moment reached, held that many ms into it (the flash, the photo in the air)
node tools/make-images.js        # redraws the tab icons and the link-preview picture

# the real page against the mock-up it was built from, frame by frame
git fetch origin claude/home-page-mockup && git show FETCH_HEAD:mockup/preview.html > /tmp/mockup.html
node tools/compare_mockup.js /tmp/mockup.html /tmp/compare                   # as visitors get it
node tools/compare_mockup.js /tmp/mockup.html /tmp/compare --same-pictures   # with the mock-up's own report pictures
```

The checks never send a sign-up: the waitlist call is caught and answered by the test.

**Undo checks** (`tools/undo_checks.py`, since 2026-11-12) test the checks themselves: the script
breaks the page one way at a time (Mia never answers, the calendar tag is changed, a small phone
stacks the cards anyway, and so on), runs the self-checks, and counts the break as caught if a
check fails. A break nobody catches means a check is missing. The work must be committed first.

```
python3 -I tools/undo_checks.py .                     # every break in its list, about 25 minutes
python3 -I tools/undo_checks.py . very tall window    # only the breaks whose name holds these words
python3 -I tools/undo_checks.py . --part=0/2          # half the list; the script's own notes say how to run the other half on a second copy
python3 -I tools/undo_checks.py . --first=14          # only the first 14 breaks (the newest part of the page stands first in the list)
```
`tools/make-images.js` writes `assets/share.png`; save it as `assets/share.jpg` (JPEG, quality 88).
The logo is the ribbon S (Moises's pick, 2026-11-16): the house without its door, a ribbon S inside.
At tab size and in the top bar it is drawn simply (one solid S stroke, no glow). The iPhone home-screen icon
(`apple-touch-icon.png`) is the app's own icon, white since 2026-11-16 (his "Yes, use it"); `make-images.js` draws both. On 2026-11-16 only
the mark's patch of `share.jpg` was replaced: Moises's Mac sets the headline in SF Pro, which wraps it
"…staff in / your pocket." instead of the original "…staff / in your pocket.".
**The icon beside our name in Google** (2026-12-16, after Moises saw a blank globe there): Google takes it from the home page
only. Its list of kinds has no SVG, and it asks for a square larger than 48 pixels, so the home page names `/favicon.ico`
(16, 32 and 48) and `/assets/favicon-192.png` before the SVG. Google asks that these addresses stay the same: redraw the
pictures, never rename them.
The tools need Playwright 1.59 (`npm i playwright@1.59.1` in a folder of its own, then
`NODE_PATH=<that folder>/node_modules`).

### Words approved on 2026-11-12

Drafted by Claude on 2026-11-12. Moises approved all of them, as written, at about 10:53Z that
day. Asked "Are the words in both new scenes OK as written?", he answered: "Yes, all". To change
one of them now is to change approved wording, which is his to decide.

For Mia's scene (the phone call):

- "Caller" / "How much for a 2,000-square-foot house?"; "Mia" / "A house that size is $425.";
  "Caller" / "Can you come tomorrow morning?"; "Mia" / "Yes. You're booked for 9:00 AM."
- For screen readers only: the sentences around those lines in the `data-call` block.
- Not new: "Incoming call", "Mia answered", "Tomorrow, 9:00 AM" and "Booked on your calendar"
  were in the mock-up he approved. They are now written in `index.html` and no longer in
  `home.js`.

For the Spex Business scene:

- The card's paragraph: "A request comes in by email or through the form on your website. Spex
  Business reads it, books the job on your calendar and writes back with the time and your price."
  (It replaces "Spex Business writes your replies, schedules your jobs and answers questions about
  your business. You read it, tap Send and get back to work.", which he approved on 2026-11-11.)
- In the film: "Email from Dana, an agent" / "Can you inspect 412 Palm Ave on Friday afternoon?";
  "Spex Business replied" / "Friday at 2:00 PM is open. The inspection is $425."; "Your website
  form, from Marcus" / "I need a pre-listing inspection early next week."; "Spex Business replied"
  / "Monday at 10:00 AM is open. The inspection is $375."
- The calendar: "Your calendar", "1 booked" to "3 booked", "Tomorrow, 9:00 AM", "Friday, 2:00 PM",
  "Monday, 10:00 AM", and the tags "Phone", "Email", "Website".
- For screen readers only: the sentences around those lines in the `data-desk` block.

And the header's link on wide screens: "Pricing".

**The guarantee, approved the same day at about 11:37Z.** Asked four things at once (the
wording, two questions about it, and how to publish), Moises answered: "Yes, all four".

- W9, the section "Faster reports, or three months free" on the pricing page, and W10, the
  sentence added to section 11 of the Terms, are approved as written (the drafts of 2026-11-11,
  Drive: "Wording Waiting for Your OK — Website, Part 2: the Guarantee"). They are in
  `pricing.html` and `terms.html` since that day. A self-check holds them there word for word for
  as long as the home page makes the promise.
- The promise is measured during the inspector's 30 free days. If their reports are not faster,
  the three free months follow straight after those 30 days, or they walk away having paid
  nothing.
- The 10 pilot inspectors count as set up by Inspyx. Each one's starting report time is written
  down with them when they start: without that, the promise has nothing to be measured against.

For the Spex scene in the attic, approved later that day, at 13:41:27Z. He had seen the scene's
five moments in a picture and on his private preview, with the two new phrases named. Asked
"Publish the attic scene, with its two new phrases?", he answered: "Yes, publish it".

- "Spex, open the camera." (his first line; it was "Spex, take a photo of that breaker.")
- "Filed under Attic" (the card at the end; it was "Filed under Electrical"), and the sentence
  for screen readers that goes with it: "Filed under Attic. Photo taken at 4×."
- Not new: "Camera open."; "Spex, put the flash on, put the light on, and zoom in 4×."; "Flash
  on, light on, 4×."; "Take it."; "Got it."; "Photo taken at 4×". He approved those on
  2026-11-11.

**The wake word once** (his order of 2026-12-19: "You say 'Hey Specs' once to wake him up, and
then you can talk to him conversationally like a person."). In the attic he says "Hey Spex" in his
first line only; every later line of his is plain talk. The rule: in the talk, a line of his that
begins "Hey Spex" or "Spex," stands first and nowhere else, in the page's text and in what the
film draws (check: "the wake word once" in `tools/check_home.js`, with its undo entry "a later line of
his wakes Spex again"). His six lines now read, and were recorded anew in the same voice (Spex's three
answers kept their takes):

- "Hey Spex, open the camera." (was "Spex, open the camera.")
- "Put the flash on, put the light on, and zoom in 4×." (was "Spex, put the flash on, ...")
- "Okay, now take it." (was "Take it.")
- "Draw a circle around the pipe."; "Change it to white."; "Add a caption: water stain at the
  vent pipe." (each began "Hey Spex, ")

### The test address

The Vercel project `inspyx-site-test` (prj_IJHVH8wbMeOhNA0X2yvwyI68jRHI, same team) builds this
folder from GitHub: every branch gets its own address, and nothing there is inspyx.com. Every
address on it asks for a Vercel sign-in; a share link (good for 23 hours) lets Moises open one on
his iPhone without signing in. It was made on 2026-11-11 for testing in Safari on a real phone.
The form at a test address is the real one and saves to the live waitlist: addresses at
inspyx.com or example.com are marked as tests.

### How it was published (2026-11-12)

Moises said "Yes, get it ready" at 10:57:27Z, "Yes, all four" at 11:35:59Z (the promise's
wording, two questions about it, and connecting Vercel to GitHub), and "Publish" at 11:56:24Z.
The times of his words are taken from the session's log; the others from git, GitHub and Vercel.

- **The live project was connected to this repo** at about 11:42Z, in his Chrome: the root
  directory `coming-soon` was saved first, then the repository was connected; the branch it
  publishes was already `main`. The old way, pasting files in through Vercel's connector, could
  not carry this page: it has nine pictures (444 KB), and pictures cannot be pasted. Checked
  before connecting: the live site was main's `coming-soon/` byte for byte (7 files of 7).
  Checked right after: Vercel had started no build, and the live site was still those same 7
  files.
- **The page went live at 11:58:20Z.** `main` was moved forward from 097fb4e to 60fcc68, the
  commit of pull request 5 whose private build had been checked file by file (21 of 21). Vercel's
  production deployment is dpl_Fh6mTwE2S4HPipxiQWNRoHuNsJi2. Checked at 11:58:36Z: inspyx.com
  served all 21 files as they are in the repo, byte for byte; `README.md`, `vercel.json`, `tools/`
  and `backend/` are not served; www and http go to https://inspyx.com/. The self-checks run
  against the live site: 90 pass. The real form on inspyx.com, with an address at example.com:
  "ok", and the row is in the waitlist, marked as a test.
- **A fix for iPhones followed at 12:14:51Z** (pull request 6, commit 2fd63bf, deployment
  dpl_96uJXraTbbQXyeouhuJhDvdNQbY8): see "Behind Safari's bars on an iPhone" above. Checked at
  12:15:02Z: 21 of 21 files, and 92 self-checks pass against the live site. Seen in Safari on the
  live site with the bar tucked away: the street runs to the bottom of the screen. The undo
  checks for the fix, run from 12:13:51Z to 12:22:56Z: 4 changes of 4 caught.
- **How `main` is moved.** By pushing the pull request's checked commit to it
  (`git push origin <commit>:main`), when `main` is that commit's ancestor. GitHub then shows the
  pull request as merged, the commit that goes live is the very one that was checked, and no new
  commit is made. The merge button on github.com is not used: it makes a new commit, which is
  not the one that was checked. Every push to `main` makes a new production deployment, also one
  that changes only this manual; the served files are then the same as before.
- **How a build is checked file by file.** `python3 -I tools/bytecheck.py <commit> <address>
  [cookie jar]` fetches every file of `coming-soon/` from the address and compares it with the
  repo's copy at that commit. Run it on the pull request's private build before `main` is moved
  (the top of the script says how to get past Vercel's sign-in with a share link), and on
  https://inspyx.com afterwards. On a private build the home page carries one extra line of
  Vercel's own, which the tool reports apart; on the live site all 21 files must be the same.
- **The way back.** Vercel keeps every deployment, and putting an earlier one back takes no
  build: "Instant Rollback" (or "Promote") on it, in the project's list of deployments.
  dpl_Fh6mTwE2S4HPipxiQWNRoHuNsJi2 is the page as first published. On 2026-11-12 Vercel listed
  the deployments made from GitHub as rollback candidates, and not the last one made by upload,
  dpl_HkkT16HjoTXs2zqdVSodMsVDN4hP ("Pilot coming soon" with the pricing and policy pages);
  whether "Promote" works on that one was not tried. The sure way back to that page is through
  this repo: a pull request that puts `coming-soon/` back as it was at commit 097fb4e. Either
  way, put the repo right afterwards, so that the next push does not undo the step back.

**Later the same day,** each published the same way (a pull request, Vercel's private build of
it checked file by file, `main` moved to that commit, the live site checked file by file):

- 12:58:27Z, pull request 10 (963a09b): the inspector in the Spex scene redrawn. 92 self-checks
  pass against the live site.
- 12:57:37Z: the protection rule on `main` was repaired through GitHub's API. It now requires
  the check "Vercel – inspyx-coming-soon"; it had required "Vercel", a name no check has carried
  since more than one Vercel project builds this repo. Pushes since are accepted with no
  "Bypassed rule violations" line.
- 13:33:45Z, pull request 12 (b9667ef): the waitlist's notice (the manual and
  `backend/waitlist/schema.sql`; nothing served changed).
- 13:47:32Z, pull request 11 (7a5944c): the Spex scene in the attic, on Moises's "Yes, publish
  it" of 13:41:27Z. Production deployment dpl_72QztidzUdwBPBjetHWbtirBVHfL. Checked: 21 of 21
  files at 13:47:45Z; 95 self-checks pass against the live site (13:48:00Z to 13:52:10Z); the
  scene seen in Safari on a simulated iPhone 17, scrolled by finger, in the dark, lit and
  flash-lit. The way back to the page before the attic: "Instant Rollback" in Vercel to
  dpl_BsxkGQcME28jJAow1ACyC6wUG86w, then put the repo right.

### Still open after publishing

- When a page's words change, its "Last updated" line (the terms and privacy pages have one) and
  its date in `sitemap.xml` are set to the day the change goes live. They say 2026-11-12.
- **Inspyx is told of each new sign-up since 2026-11-12, 13:32Z** (Moises's yes that day: "Yes,
  all three"). After a new, real sign-up the database sends one line about it to a Google Form
  owned by the support account, "Inspyx waitlist: new sign-up", and Google emails the support
  address that the form has a new response (it came 31 seconds after the first test). The line
  gives the number of the sign-up, the two answers tapped, and the page and the ad or link that
  brought them. It never gives the email address, which stays in the database: so /privacy
  needs no new sentence for this, and Claude reads the list out on request. Test rows tell
  nobody. The code is the last part of `backend/waitlist/schema.sql`; the form's address is not
  in this repo, which is public, and is kept in the Supabase project's Vault as
  `waitlist_notice_url` (with that secret removed, no notice is sent and sign-ups go on).
- The page says "We'll email you when the pilot opens." Sending that email is still to be
  arranged: it needs the email service Moises has yet to pick.
- The top of the screen on an iPhone stays morning blue down the whole page (see "Behind Safari's
  bars on an iPhone").
- On an iPhone with Safari's bar at the bottom, the strip under the bar keeps the colour of the
  first scene's street all the way down the page: lighter than the attic's floor, and grey under
  the white sections (the same section, "Corrected the same day").
- The design checklist the website chat kept is a note in the Claude Project "Inspyx"
  (`claude/website-design-checklist.md`). It cannot be read from Claude Code on the Mac. What was
  checked on 2026-11-12 in its place is listed below.
- Stripe's card setup sends an inspector back to `/?payments=done`, or `/?payments=again` when
  the setup link ran out (the app's `payments` function). No message answers either yet: the
  page answers only `?billing=`. The two messages are item 6 of "Wording Waiting for Your OK
  (2026-11-10)" in Drive and wait for Moises's OK. Once approved they go on this page the way the
  three `?billing=` messages do.

### Checked on 2026-11-12, before asking for the go

- **In Safari on an iPhone** (the iOS Simulator on the Mac: iPhone 17, iOS 26.2), the first time
  the two new scenes met real Safari. The first screen and all three scenes draw as built, with
  no error, with Safari's bar open and tucked away, and a scroll by finger drives the film. One
  fault was found and fixed: the white strip behind Safari's bar (see "Behind Safari's bar on an
  iPhone" above). A real iPhone has not been tried that day; its speed is the one thing the
  Simulator cannot show.
- **The real form against the live waitlist.** One sign-up from the page, with an address at
  example.com: the database answered "ok", the page showed "You're on the list.", and the row is
  there, marked as a test, with the two taps, the page and the ad's name. The same address again:
  "ok", no second row, counted as a repeat. The list was empty before; that row is its only one.
- **The build that would go live.** Vercel's test project (`inspyx-site-test`) builds this branch
  on every push. Its build of commit 545c822 serves all 21 files as they are in the repo, byte
  for byte, but for one line Vercel adds to a private build for its own toolbar. A visitor's
  phone downloads 11 KB for the page and 28 KB for the film's code, compressed.
- **Nobody is told when someone joins the waitlist.** The row is kept; no email goes out.
  Claude can read the list for Moises at any time. A message to him on each sign-up needs a way
  to send email, which is not chosen yet.

## The other pages

Since 2026-11-09: four more pages, served with clean URLs (vercel.json cleanUrls):
/pricing (founding price $54.95 a month or $593 a year, 30 days free),
/refunds (cancellation and refunds), /terms and /privacy, sharing
assets/page.css. Every page's footer links all four and gives the business
line (888) 772-2919. Stripe's public business details link /terms and /privacy.
Deploy every file in this folder together (index.html, the four pages,
vercel.json, assets/).

## The client's report page (branch claude/web-report, 2026-11-11; not live)

`/r/<22-character key>` shows a client their inspection report as a web page, with the PDF one tap away.
It is the first piece of "the report delivered as a web link" (Drive: "Plan — The Web Report: a Link for
the Client, with the PDF on It (2026-11-11)").

- Files: `report.html`, `assets/report.css`, `assets/report.js`. No build step, no library, and nothing
  loaded from another company.
- `vercel.json` sends `/r/:key` to `report.html` and gives the page its headers: not listed by search
  engines, no referrer, not cached, never framed, and a Content-Security-Policy that allows only this site
  and Inspyx's Supabase project.
- The page asks the `report` Edge Function for the report a key opens and draws the "view" it answers with
  (`inspyx-report-view/1`, made on the server from the same content the PDF is made from, so the two say the
  same thing). The function is written (app repo, `backend/supabase/functions/report`) but **not live yet**:
  until it is, a real-looking key shows "The report couldn't be opened."
- What it can show: the report (open); its cover with a Pay button (locked, not paid yet); the address and
  the PDF alone (plain, for a report the page can't lay out); "This report link doesn't work" (gone);
  "The report couldn't be opened", with Try again (failed).
- The addresses the function signs for pictures and the PDF stop working after two hours. A page left
  open asks for the report again when its reader comes back to it after 90 minutes, or when a picture
  fails by then, and takes only the new addresses: what is on screen stays.
- The bar at the top (2026-11-12): the company's mark beside its name (its logo when the report carries one,
  `cover.logo`; otherwise a small house on navy), then two quiet buttons of one kind and one size: "PDF" and
  the contents. The filled "Download the PDF" button stands once, at the end of the report. Before this the
  bar had a filled navy PDF button and the bare name; the founder's words on seeing it on the home page's
  sample: "that honking PDF button up top, and the just like blank inspection company".
- Three rules it keeps: a report's words go on the page as text, never as markup; a photo, the PDF and the
  pay page load only from this site, inspyx.com or the Supabase project; nothing about the visit is sent
  anywhere else.

Checking it (self-checks; Playwright with Chromium):

    node tools/report_serve.js --sample <sample folder> &
    node tools/check_report.js <sample folder>

A sample folder holds `report.json` (what the function answers for an open report), `files/` (its photos,
each with a small copy) and `report.pdf`. The sample used so far is made from the app repo's Report B test
fixture; it is **not** in this repo, which is public, and its builder is to live in the app's repo beside
the report function.

Against the report function itself (the app repo's `backend/supabase/functions/report`), given the key of a
link to a published report:

    node tools/report_serve.js &
    node tools/check_report_cloud.js <key> [--cloud http://localhost:4199]

With `--cloud` the function is the one run on this machine by the app repo's `sample/local_cloud.mjs`, after
`sample/publish_sample.mjs` put the sample on it; the page still asks Inspyx's real address under its real
Content-Security-Policy. Without it, the live function is asked.

A private preview for Moises (one file, with the sample beside it, published as the claude.ai artifact
"Web Report Sample"):

    node tools/report_preview.js <sample folder> <out folder>
    node tools/check_preview.js <out folder>

Before the page goes live:

- the report function, its tables and its private file store (app repo), tested with the sample;
- the page's own wording (drafts, under `WORDS` in `report.js`) approved by Moises;
- a new line on `/privacy`, which today says inspections are saved on the iPhone;
- where the site is hosted, settled (Vercel's free plan is for non-commercial use);
- a test in Safari on a real iPhone.

Since 2026-11-11 (on the same branch): each of the four carries the site's icons, a canonical
link and link-preview tags made from its own title and description. Their words are unchanged,
but for one sentence added to the privacy page: what the waitlist keeps (approved by Moises on
2026-11-11, item W8).
`404.html` is the page a wrong address gets. `robots.txt` lets every reader in, and
`sitemap.xml` lists the five pages.

### Their new look (built 2026-11-12; approved for publishing together with the top banner)

Moises approved the look as a mock-up on 2026-11-12 at 21:07:49Z ("Yes, that's it", to "Is this the look you
want for the pricing and policy pages?"). Shown pictures and a clip of the real pages built from it, and asked
"Publish the new pricing and policy pages together with the banner tomorrow?", he answered "Yes, together"
(2026-11-12 21:25:37Z). This branch stands on the top-banner branch, so one publish carries both, once
Vercel's daily limit has freed.

**What changed, and what did not.**

- The words did not change with the look. Not one sentence or head tag of the five pages (`pricing.html`,
  `refunds.html`, `terms.html`, `privacy.html`, `404.html`) is different, but for one button (next point).
  `tools/page_words.json` holds every sentence, link and head tag, and a self-check compares the served
  pages with it.
- One link changed, and then its words, each on his word. Asked "Should the pricing page's Apply button go
  to the waitlist instead of the Google Form?", Moises answered "Yes, waitlist" (2026-11-12 21:45:08Z): the
  plan's button goes to `/#waitlist`, the waitlist form on the home page. Asked "Should that button now say
  "Join the waitlist", as on the home page?", he answered "Yes, change it" (2026-11-12 22:01:40Z): it says
  "Join the waitlist" (it said "Apply for the pilot"). These are the only words of the five pages that
  differ from before the new look.
- The home page, opened at a place like that, stands there at once. Its head script marks the page
  (`data-arrive`) while it loads, and the stylesheet turns smooth scrolling off for that moment: gliding to
  the waitlist would first run the whole film past, about a second of it (measured). Once loaded, the page's
  own "Join the waitlist" buttons glide as before.
- The top is the home page's logo. On a wide screen it also has the four pages (the footer's own four
  links, the current one marked). On a phone it keeps to the logo, as the home page does; the footer has
  the four.
- `/pricing`: the opening and the plan stand on the home page's morning sky; beside the plan is the plan
  again as a card with depth. The card repeats the plan's own words (INSPYX, Founding inspector, $54.95 a
  month, or $593 a year, and save $66.40) and is hidden from screen readers, so nothing is read twice. Then
  "What your plan includes" as five tiles, "30 days free" as four ticks (ticks, not numbers: the four lines
  are not in time order), the promise as a dark band, billing and cancelling side by side, and Questions.
- `/refunds`, `/terms`, `/privacy`: the title on a short sky, a list of the page's own headings, and the
  text in one card. The list stands beside the text on a wide screen and stays in view; on a phone it stands
  above the text. Each heading has an address made from its words (`/terms#your-plan-and-payments`). If a
  heading is reworded later, keep its `id`: links to it may be out in the world.
- The page a wrong address gets has the same top and a sky panel.
- Two labels were added that only a screen reader says: "Pages" for the top links and "On this page" for
  the list of headings. Moises was told of both.

**How it is made.**

- `assets/page.css` is the whole look. It says no words; the tiles' badges and the ticks are drawn by it.
- `assets/page.js` is two small movements: the card leans to the pointer (it gives the page two numbers,
  `--mx` and `--my`, and the stylesheet does the rest), and the list of headings marks the section being
  read. A heading the reader chose stays marked until they scroll away, because a short last section can
  never reach the top by itself. With the file missing the pages read the same.
- The card takes its size from its own column (`cqw`), not from the window, so it is never cut off.
- The type is the home page's own (`-apple-system` and its fallbacks). Nothing is fetched from another
  site: a web font would send each visitor's address to its host, which the privacy page does not allow for.
- With motion turned off nothing floats, drifts or leans.
- One file is added to what the site serves: `assets/page.js`. This branch stands on the top-banner branch, which
  takes the hidden `/banner-test` page away, so the count stays 21: the live site's 21, less that page, plus this file.

**Checking it.**

```
node tools/serve.js &
node tools/check_pages.js                       # 72 self-checks, about 20 seconds
python3 -I tools/undo_checks.py . --pages       # breaks the five pages 27 ways, one at a time: each must be caught
node tools/check_home.js                        # the home page's checks: one of them holds the promise's terms on /pricing
```

`check_pages.js` checks, for each page, on a phone and on a wide screen: every word, every link, the
title and link-preview tags; that it loads with no errors and asks no other site for anything; that
nothing scrolls sideways; the top; tap sizes; the type. Then the pricing card (its words, its lean, motion
off) and the policy pages' list of headings (it is the page's own headings, it stays in view, choosing an
entry brings its section up and marks it).

**Changing a word on these pages.** Only with Moises's approval. Change the page, then run
`node tools/check_pages.js --keep` to write the new `tools/page_words.json`, and name his approval and its
date in the commit. A changed word without that fails the checks, which is the point.
One check on the home page (`check_home.js`) looks for the promise's lines in `pricing.html` as they are
written, tags included: `<h2>Faster reports, or three months free</h2>` must stay bare, with no class or id.

## Signing in on the website (/signin and /account)

Built 2026-11-12 on the branch `claude/web-signin`, after Moises's "Yes, start" (23:04:13Z) to "Start
building the website's sign-in tonight?". **Hidden on purpose**: no page links to it, the sitemap leaves it
out, and both pages ask search engines not to list them.

**Approved to go out hidden.** Asked "Add the hidden sign-in page to tomorrow's publish so you can try it?",
Moises answered "Yes, add it" (2026-11-13 00:11:55Z, the evening of 11-12 his time). So it goes out with the
publish of 2026-11-13 (the top banner, the pricing and policy pages' new look, the pricing button), in the
same single publish, for one purpose: his own first sign-in, on his iPhone. Hidden stays hidden. It is
linked from nowhere until he says where, and its words are still drafts.

**What it does.** An inspector signs in with the email and password of their Inspyx account, the same one
the app uses. There is no way to make an account here (accounts are made by invitation) and no button to
reset a password (the app has none either: both say to contact support). `/account` is the page a signed-in
inspector lands on: it names who is signed in and has "Sign out". It is the first of the signed-in pages,
and the pattern for the next ones.

**The files.**

- `signin.html`, `account.html`: the two pages. They hold every sentence.
- `assets/auth.js`: the sign-in itself. No library: a few calls to the account server, the same ones the
  app makes (`lib/src/auth/auth_client.dart` in the app's repo), but for one (signing out, below). It says
  no words.
- `assets/signin.js`, `assets/account.js`: each page's own small script. They say no words either.
- `assets/app.css`: the look of both, loaded after `page.css`. `assets/page.js` gives the phone its lean.
- `assets/signin-screen.webp` / `.jpg`: the picture on the phone beside the form (see "Before publishing").
- `vercel.json`: one rule of headers for the two pages. `tools/serve.js` sends the same headers locally.
- Eight files are added to what the site serves (the two pages, three scripts, one stylesheet, the picture
  in two formats): 21 becomes 29.

**How signing in works.**

- Signing in is one call, `POST /auth/v1/token?grant_type=password`, with the email and password in its
  body. They are never put in an address, a log or an error, and the password is never kept.
- The browser keeps (`localStorage`, key `inspyx.signin`) the two tokens, when the sign-in ends, and the
  account's id and email. Nothing else.
- A sign-in with less than a minute left is renewed before it is used
  (`POST /auth/v1/token?grant_type=refresh_token`). The server gives each renewal token one use, so one tab
  renews at a time (`navigator.locks`) and the others read what it kept. A renewal the server rejects signs
  the browser out. A renewal that cannot reach the server, or that the server fails on, leaves the sign-in in
  place, and the page says which of the two it was.
- A call is given 30 seconds, as in the app. After that the page says the server could not be reached.
- **Signing out ends this browser's sign-in only** (`POST /auth/v1/logout?scope=local`). Left unsaid, the
  server ends every sign-in the person has, on every device. An inspector who signed out of the website on
  an office computer would then, within the hour, find the app on their phone asking them to sign in again:
  the app keeps the inspection going on the phone, but stops everything that needs the server until they do
  (`reauthRequired` in the app's `lib/src/auth/session_manager.dart`). The browser forgets its sign-in first
  and tells the server second, so a server that cannot be reached never keeps a browser signed in.
- Signing in on the website leaves the phone signed in. The account server's setting "Enforce single session
  per user" is off (looked at in its dashboard on 2026-11-12 at 23:35Z; the two time limits beside it are 0,
  "never"). Were it ever turned on, a sign-in on one device would end the other's.
- The gate: `<html data-gate="in">` marks a page for the signed-in, `data-gate="out"` the sign-in page.
  `auth.js` is loaded in the head, not deferred, so it sends the browser to the right page before anything
  is drawn. It asks again when the sign-in changes in another tab, and when the Back button brings a page
  back (a browser shows such a page as it was left, without loading it again).
- The gate is a courtesy, not the lock. Anyone can read these files. What protects an inspector's data is
  the account server, where every table answers only to a valid sign-in. A signed-in page must get its data
  from the server with the sign-in (`InspyxAuth.current()` gives it), and never carry data in the page.
- To add a signed-in page: `data-gate="in"` on `<html>`, `auth.js` in the head, the page's own script
  deferred, the part that shows the account's data marked `hidden` until the script has a sign-in, and the
  page's address added to the rule in `vercel.json` and to `tools/check_signin.js`.

**The server's rule for the two pages** (`vercel.json`): only this site's own scripts and styles run
(nothing written into a page, nothing from another site), only the account server may be called, the pages
cannot be shown inside another site, no form can post anywhere, no address is passed on when leaving, and
browsers keep no copy. So these pages have no `style="..."` and no `<script>` with code in it. A script may
still move things with `element.style.setProperty`, which the rule allows.

**The look.** The sign-in page is the design Moises approved as a mock-up on 2026-11-12 at 20:14:05Z ("Yes,
that's it"): the form on white and, beside it, a phone with depth on the home page's morning sky, with three
cards. The picture is decoration: it is hidden from screen readers and nothing in it can be tabbed to. It
takes its size from its own width, so nothing is cut off. On a phone the cards go and the phone stands under
the form. With motion turned off nothing floats or leans. The account page stands on the policy pages' look.

**Left out of the approved design until it works.** The mock-up showed three more ways to sign in (Apple,
Google, a passkey) above the form, with "or with your email" between. None of them works yet (Apple waits
on the developer enrollment), so none is on the page: a button that does nothing is worse than no button.
With them gone, "Sign in" is the page's one solid button. The mock-up's line under the heading ("Your
inspections, reports and payments, on any screen.") is left out until the website has those.

**The words wait for Moises.** Every sentence on the two pages is a draft until he approves it. The five
sentences about a sign-in that did not go through are the app's own, word for word, and so is the line
about a forgotten password (the website adds how to reach support). `tools/check_signin.js` holds the list
(`SIGNIN_WORDS`, `ACCOUNT_WORDS`). Once he approves, a change needs his word, named in the commit.

**Checking it.**

```
node tools/serve.js &
node tools/check_signin.js                      # 58 self-checks, about 45 seconds
BROWSER=webkit node tools/check_signin.js       # the same in Safari's engine: 59 (one more, for Safari's Tab key)
node tools/check_rules.js                       # 4 checks: Vercel's own reader accepts vercel.json (see the file's top)
python3 -I tools/undo_checks.py . --signin      # breaks signing in 74 ways, one at a time: each must be caught
```

**The checks never make a real sign-in.** Every call the pages make to the account server is caught and
answered by the test itself, with a made-up address and a made-up password that exist nowhere. Any other
request that tries to leave the site is stopped and counted as a failure. The 74 breaks take about an hour
one after another; `--part=0/3`, `--part=1/3` and `--part=2/3` split the list across three copies of the
repo (the top of `tools/undo_checks.py` says how).

They cover: the page as it opens, on a phone and on a wide screen (no errors, nobody called, the headers,
nothing written into the page, the boxes as password managers expect them, tap sizes, the picture, every
word); a good sign-in (one call, made as the app makes it; the button says "Signing in…" and the form cannot
be sent twice; the password is kept nowhere); each way a sign-in fails, with its own sentence and no other
(a wrong password, no connection, a failing server, too many tries, half an answer, a server that never
answers, a browser that keeps nothing); trying again; an empty form; the gate, both ways; signing out, with
and without a connection, and that it ends this browser's sign-in only; two tabs; renewing; the Back button;
the Tab key; motion; and the files (the same public key and server as the waitlist form, no secret key,
nothing links to the pages, the scripts say no words).

Two things to know when reading a run. Safari's Tab key stops at the boxes only (Option+Tab stops at
everything), so in Safari's engine the round of the Tab key is walked with Option+Tab, and one extra check
walks plain Tab from the email box to the password box. And a picture taken by Playwright in Safari's engine
prints "Refused to apply a stylesheet...": that is Playwright's own style for hiding the text cursor, refused
by the pages' rule, which is the rule working. The page itself prints nothing (probed on 2026-11-12: no
message before a picture is taken, one after).

**Not checked, and known gaps.**

- **Real Safari, and a real iPhone.** The checks pass in Chrome's engine (Chromium 147: 58) and in Safari's
  engine as Playwright ships it (WebKit 26.4: 59), and both draw the page whole, on a phone and on a wide
  screen. That is still not Safari on Moises's iPhone (iOS 27), which is checked by hand.
- **A real sign-in.** Claude never types a password and makes no accounts. The first real sign-in is
  Moises's, with his own account, at a plain inspyx.com address. What could be checked without one: the
  account server lets a page at inspyx.com make each of the three calls. A browser asks the server that
  before a call (an `OPTIONS` request, which carries nothing of an account); asked by hand on 2026-11-13 at
  00:12:56Z for signing in, renewing and signing out, the server answered 200 each time, allowing any site
  and the headers each call sends.
- **A real Back in Safari.** The checks send the browser's "page brought back" signal themselves, because
  the browser they run in always loads the page again.
- **Vercel sending the headers.** Seen on the local server only, which reads the same `vercel.json`.
  Vercel's own route reader (`@vercel/routing-utils` 6.6.1, the library its build runs) accepts the file and
  turns the rule into `^(?:/(signin|account|plan))$` (on this branch: the plan page's address too) and no
  other address (`tools/check_rules.js`). A
  rule it refused would fail the whole build. The headers on Vercel itself are looked at after the first
  publish: `curl -sI https://inspyx.com/signin`, and `URL=https://inspyx.com/ node tools/check_signin.js`
  runs every check against the live pages (still with no real sign-in: the test answers the calls).
- **The app's own sign-out ends every sign-in the person has**, the website's too: it makes the same call
  without `scope=local`. The website handles that (its next renewal is rejected and the browser goes to the
  sign-in page). Whether the app should sign out the phone alone is a question for the app, not settled here.
- **Every page of inspyx.com can read the kept sign-in** (a browser keeps it for the whole site), so no page
  of the site may ever run a script from somewhere else. Today none does. The rule in `vercel.json` covers
  the two sign-in pages; widening it to the whole site is to do before signed-in pages hold real data (the
  home page has a short script and styles written into it, which the rule would have to allow by name).
- **If `auth.js` does not arrive** (a dropped connection), `/account` shows its top and footer and nothing
  between. Loading the page again fixes it.

**Before any page links to it** (each needs Moises's word, or his hands):

1. His approval of the words.
2. A real screen of the app on the phone in the picture. Today it is the mock-up's "Today" screen, which is
   not built. A device on the site always shows a real, finished screen.
3. His own sign-in at a plain inspyx.com address, on his iPhone and on a computer: sign in, sign out, Back,
   a wrong password. Never a Vercel share link.
4. A decision on where the site links to it.

### Signing in with Google (2026-11-13)

Moises decided on 2026-11-12 that the website's sign-in gets Google, Apple, a passkey and email with password
("google sso, passkey, stanard email and password", then "We should have also Apple SSO"). On 2026-11-13, after
his first sign-in on the live page, he said: "there's no SSOs or passkeys to make signing in effortless", and
"yes start google". The Apple and passkey buttons are still not on the page: nothing is shown that does not work.

**What it is.** One button above the form, "Continue with Google", and the line "or with your email". Both are
drafts, like the page's other words.

**How it works** (`assets/auth.js`, `googleStart` and `googleBack`; there is no library, as for the rest):

1. A tap makes a long random secret, keeps it in this tab only (`sessionStorage`), and sends the browser to the
   account server's `/auth/v1/authorize?provider=google` with a SHA-256 of that secret and the address to come
   back to, this site's `/signin`.
2. The account server sends the browser to Google and takes it back, then returns it to `/signin?code=…`.
3. The page takes the code out of the address at once, then exchanges it, together with the secret, at
   `/auth/v1/token?grant_type=pkce`. A code alone signs nobody in.

**Google makes no accounts.** The project has "Allow new users to sign up" switched off (read 2026-11-13), so
Google signs in only someone who already has an Inspyx account with that address. Anyone else comes back with
`error_code=signup_disabled` and reads the page's line for it. If sign-ups are ever switched on, Google would
start making accounts: decide that on purpose.

**Set up outside this repo** (2026-11-13, in Moises's Chrome): the company's own Google Cloud project, Google Auth
Platform: app name "Inspyx", support email support@inspyx.com, audience External, **In production** (Moises
pressed Confirm); links to the home page, /privacy and /terms; one client, "Inspyx website sign-in", with the
origin `https://inspyx.com` and the redirect address `https://btxlrfvqifnrnxffohsz.supabase.co/auth/v1/callback`.
In Supabase: the Google provider on, with that client's ID and its secret (Moises pasted the secret), and
`https://inspyx.com/signin` among the redirect addresses.

**Known and not done.** Google's own page says "to continue to btxlrfvqifnrnxffohsz.supabase.co", not
inspyx.com: changing that is a paid Supabase add-on (a custom domain), which is Moises's call. The app has no
Google sign-in. A private build of this site cannot finish a Google sign-in (its address is not among the
redirect addresses); the checks stand in for the account server.

**Checks.** `tools/check_signin.js` holds them (the groups named "Google, …"): the hand-off and what it carries,
the exchange, the address cleaned before the exchange, every way of coming back without a sign-in, a browser
that cannot keep the secret, a second tap. Google itself is never reached.

## Your plan on the website (/plan)

**Not published.** Built on 2026-11-13 on the branch `claude/web-plan`, which stands on `claude/web-signin`.

**Approved to go out hidden, after his sign-in try.** Moises, 2026-11-13 02:53:13Z: "Yes, after sign-in", to
"Publish the hidden plan page after you've tried the sign-in tomorrow?". So it is published once two things
have happened: the publish of 2026-11-13, which carries the hidden sign-in pages, and his own try of the
sign-in on his iPhone, with his word that it works. Hidden means what it means for the sign-in pages: search
engines are told to skip it, the sitemap leaves it out, and no public page links to it (the account page,
itself hidden, does). His yes does not cover the pricing page's sentence about where a plan starts, nor a
public link to this page; and it is held back if his try shows a problem or a check fails.

**His words.** 2026-11-12 19:50:44Z, "Website too": inspectors can start their plan on the website as well
as in the app. 2026-11-13 01:44:03Z, "Yes, start", to "Start on "Your plan" for the website tonight?".

**What it does.** The same as the app's Settings → Your plan, for a signed-in inspector:

- It says where the plan stands, in one sentence: not started, in the free month, paid up, ending, a payment
  that did not go through, ended.
- It has one button. "Start your plan" goes to Stripe's checkout page (where the inspector chooses monthly
  or yearly). "Manage billing" and "Update card" go to Stripe's billing page (card, receipts, cancel).
- Stripe sends the inspector back to `/plan?billing=done`, `canceled` or `back`, and the page looks at the
  plan again.

The card goes to Stripe, on Stripe's page. It never passes through Inspyx.

**Files.**

| File | What it holds |
| --- | --- |
| `plan.html` | Every sentence the page can say, all hidden but the true one; the pricing page's panel and card. |
| `assets/plan.js` | Asks the billing server, shows the sentence, opens Stripe's pages. It says no words. |
| `assets/auth.js` | `ask(name, body, deadline)`: one request to one of Inspyx's server functions, as the signed-in inspector. `who()`: the signed-in person's address and id, without the sign-in. |
| `assets/app.css` | The page's few styles of its own (the rest is `page.css`). |
| `account.html` | A link to the plan page ("Your plan"), now its solid button; "Sign out" is the quiet one beside it. |
| `vercel.json` | The signed-in pages' rule now covers `/plan` too. |
| `tools/check_plan.js` | Its checks. |
| `tools/undo_checks.py --plan` | 122 ways to break it, each of which a check must notice. |
| `tools/check_plan_words.py` | Compares the page's sentences with the app's own file. Run by hand, with the app's repo beside it. |

**How it works.**

- **The server.** The page asks the app's own billing function
  (`backend/supabase/functions/billing` in the app's repo):
  `{"action": "status"}` (includes `mia` standing alongside the Inspyx plan), `"start"`, `"mia_start"`
  (starts the Mia AI phone receptionist subscription at `$24.95/mo`, 100 minutes included + `$0.15/min` overage,
  standalone or alongside an Inspyx plan, returning to `/plan?mia=done` or `/plan?mia=canceled`), `"portal"`,
  `"money_back_quote"`, and `"money_back"`. The function answers pages of `https://inspyx.com` and of
  no other site (originally inspyxllc/inspyx-mobile PR 329, merged on 2026-11-13 as 256f9ae; updated with
  `mia_start`, `status.mia`, Mia overage billing via `invoice.created`, immediate website Founding checkout,
  and the `$54.95 / $64.95 / $74.95` ladder in inspyxllc/inspyx-mobile PR 1043, merged on 2026-12-05 as
  `8c21401c` and deployed & byte-checked live on `inspyx-prod` at `2026-12-06T03:21:32Z`; `signup` updated to
  accept `terms_version: "2026-12-05"` in inspyxllc/inspyx-mobile PR 1045 and deployed live on `inspyx-prod`). From the website it
  sends Stripe's pages back to `/plan`; from the app, to the home page's message, as before.
- **The sign-in never reaches the page's script.** `plan.js` says what it wants; `auth.js` adds the sign-in
  and sends the request. `plan.js` reads no storage and sends no request of its own, and when it asks who is
  signed in (`who()`), it is told their address and their id and nothing that could sign anyone in.
- **A sign-in that was ended somewhere else.** The app's "Sign out" ends every sign-in the person has, and
  for up to an hour such a sign-in still looks good from the browser. So when the billing function refuses
  the sign-in (401), `auth.js` asks the sign-in server: if it renews the sign-in, the request is sent once
  more; if it rejects the renewal, the browser is signed out and goes to the sign-in page. A sign-in server
  that cannot be reached changes nothing: the page says it could not check, with "Try again".
- **Only Stripe's two pages.** The address the server gives is followed only when it is `https` and its host
  is exactly `checkout.stripe.com` or `billing.stripe.com`. Anything else: "Couldn't open the page. Try
  again."
- **Back from a checkout.** Stripe tells the inspector before it tells Inspyx's server. So with
  `?billing=done`, a plan that is not there yet is looked for three more times, two seconds apart, and the
  page says "Checking your plan…" meanwhile, never "Start your plan". Stripe's word is taken out of the
  address at once, so loading the page again does not repeat it.
- **Stripe's word is only said when the plan agrees.** "You're all set." shows only with a plan running,
  "No charge was made." only with none: an address can be typed by hand.
- **The keyboard keeps its place.** "Try again" goes away while the plan is looked at. Afterwards someone
  using the keyboard is put on the button that shows, or on the sentence when there is none, not back at the
  top of the page; someone who has moved on meanwhile is left alone.
- **One ask may take 20 seconds**, as in the app.
- **The date is the inspector's own calendar's**, as in the app. A free month ends at 10:00 UTC (the billing
  function moves it there), so it reads the same date from UTC to Hawaii.
- **The price in the sentence is the inspector's own**, as the server says it ("$54.95 a month", "$593 a
  year", or an older price). When the server does not say, the sentence leaves it out.

**The look.** The pricing page's sky panel and its card with depth, which Moises approved for the pricing
page on 2026-11-12. Here the card names the plan and the signed-in inspector, and no price (a founding
inspector on the yearly price would otherwise see the monthly one). The mock-up of this page
(`Plan.dc.html` on the canvas "Inspyx Web Mock-ups") shows more; see "Left out".

**Left out of the mock-up, because the server does not give them yet:** the card on file, the list of
receipts, the reminder's date, the bar of free days left, and "Pay yearly" after starting. The first three
are one press away on Stripe's billing page ("Manage billing"). None of them is shown as a button that does
nothing.

**The words.** Every sentence about the plan is the app's own, word for word
(`lib/src/shell/plan_billing.dart`; Moises approved them on 2026-11-09, "Approve all"). Compared by script
on 2026-11-13, reading the app's sentences out of that file: 17 of 17 sentences and 4 of 4 buttons the same
(`python3 -I tools/check_plan_words.py <app repo> .`; run it again whenever the app's words change). "You're all set." and "No charge was made."
are the home page's headings for an inspector back from Stripe. `tools/check_plan.js` holds the list; a
change needs his word. One sentence of the app is not on the page: "Sign in to see your plan." (the website
sends a signed-out browser to the sign-in page instead).

**Checking it.**

```
node tools/serve.js &
node tools/check_plan.js                    # 113 checks, Chrome's engine
BROWSER=webkit node tools/check_plan.js     # the same, Safari's engine
python3 -I tools/undo_checks.py . --plan    # 122 breaks; each must fail a check
```

Nothing real is asked or paid by a check: the billing server, the account server and Stripe's two pages
are answered by the test itself, and the sign-in in the browser is a made-up one (pat@example.com).

**Not checked, and known gaps.**

- **A real plan.** Nobody has opened `/plan` signed in for real. The first time is Moises's, after it is
  published, with his own account. The billing function runs on Stripe's TEST keys until switch day, so a
  start from the website goes to Stripe's test checkout.
- **His own account already has a plan** in Stripe's test set-up (active, at the older price), so he will
  see "Active. Next payment on ..." and "Manage billing", not "Start your plan". Trying a start needs a
  plan that has ended, or another account.
- **Real Safari on an iPhone, and a real Back from Stripe.** As for the sign-in pages.
- **A checkout page opened in the app** is handed back to the website (one checkout per inspector), and
  Stripe then returns to the home page's message, not to `/plan`. The home page's message tells the
  inspector to tap ✓, which is the app's button. Rare (the same inspector starting in both places within a
  day), and nothing is charged twice.
- **The pricing page still says** the plan starts in the app ("You start your plan in the Inspyx app").
  That sentence changes when this page is published, with his words.

**Before it is published:**

1. The sign-in pages published (2026-11-13) and tried by him, with his word that the sign-in works.
2. Every check here passing again on the day, on the branch as it will be pushed.

**Before any public page links to it** (each needs Moises's word):

1. The pricing page's sentence about where a plan starts.
2. Where the site links to the sign-in and the plan.

**Checked on 2026-11-13, on commit d0f4b3f** (the commits after it change only this manual): `check_plan.js`
113 of 113 in Chromium 147 and in WebKit 26.4; `check_signin.js` 58 and 59; `check_pages.js` 72;
`check_home.js` 124; `check_rules.js` 4; the sentences word for word the app's. Broken on purpose: 114 of
114 caught on the first commit, then the 20 that are new or whose lines changed, 20 of 20 on d0f4b3f (122 in
the list today); the sign-in's 74 of 74 again on this branch.
