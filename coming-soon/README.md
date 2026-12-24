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

- **The film** (2026-12-24: rendered pictures in place of the canvas drawing). The same story, words, cards and
  order as before; only the picture changed. `assets/home.js` plays it, `assets/film/config.js` says what there is.
  - **Shots,** in story order: street, cab, desk, vent, attic, out, evening, and `leave` (the truck pulling away, on
    the clock). Each is a few pictures a layout (`assets/film/{wide|phone}/<id>-NN.webp`, 16:9 and 780x1690).
    `from` and `to` are places in the page's scroll. Wide is from 960 x 520 px up; phones and tablets take `phone`.
  - **Weight and sizes.** Rest pictures keep their quality and the moving ones give it up. Each picture keeps its render's own size (places are 0 to 1). A phone's whole story is under
    6 MB, its first picture under 150 kB (computers 300 kB). In the attic, frames whose pictures differ only on the
    glass share one file (`pic`).
  - **The truck leaving** is a clip on the clock: a plate and a band of it at 20 pictures a second, packed in a few
    sheets (`clip`), asked for in the evening shot; it holds the plate at the end, and with motion off shows the plate
    alone.
  - **A change of shot** is a dissolve on the clock (0.36 s): the leaving picture softens and grows 4 %, the two lie
    over one another for 0.18 s in its middle, and the new live screen comes once the old picture has gone. From the
    desk to the vent the desk's own vent travels toward the street's.
  - **Short phones.** In the attic the picture stands a little lower where the page's card would reach the stain or
    the screen, and its foot runs into the ground's colour. On a wide screen the photo's print hangs under the stain.
  - **Leaving a scene** paints the live screen it was showing onto the leaving picture, so it goes exactly as it
    stood. The camera is always where the thumb is (no waits). Between the walk out and the evening the two pictures are one view: no blur, no growth, the walk left at its last picture. On a phone 700 px high or
    less the call's and the office's card fold their paragraph away while the screen is up (still read aloud).
    `check_film.js leaving` and `shots` check all three.
  - **The truck** leaves on its own clock: the evening's picture crosses into the drive's while the lights come on.
  - **No frame edges:** between two frames of a camera move the closer picture is laid over the wider one
    with its edges feathered (`_soft` in home.js, made once per picture). `check_film.js edges` holds it.
  - **No blank devices:** the report's phone in the evening shows the report from its first moment.
    `check_film.js scrolling` scrolls the whole film in one go and holds every moving shot to the scroll.
  - **Frames.** Between two pictures both are moved toward the camera's place (`focus` in the config) and blended
    across the middle of the interval only. When the thumb rests, or a call or office card is up, the picture eases
    to one exact frame, so a doubled picture is never held.
  - **The app on the glass.** Where a frame has a `quad` (the lit screen's four corners) the real app's capture
    (`assets/film/screens/`) is laid on it with a perspective transform, at 95 to 100 % brightness, under a faint
    reflection, from 60 CSS px wide. It changes with the story: My Day, then the booked call; the calendar filling on
    the tablet; in the attic his day, the camera in the dark, lit, the red circle, the white one, the captioned photo. The flying photo card is
    cut from the same captures, so card and phone agree.
  - **Cards keep off.** On computers they stand clear of every screen and of the inspector (`_keeps`, `_clear`). On
    phones they stand under the device, two small ones at most: a request with its reply, then the calendar alone with
    its newest line.
  - **Loading.** The first picture of each layout is preloaded and is a plain image under the canvas; a shot's
    pictures are asked for as the visitor gets near. With motion off or data saving on, one still a shot.
  - **New renders:** `python3 tools/film_import.py` reads `~/inspyx-lanes/site-film/seq` (frames and their JSON) and
    `screens/`, writes the webp files, `config.js` and the new `?v=` in `index.html`; safe to run again. Then build
    `assets/home.min.*` (esbuild `--minify`, named by the first 8 of its sha256, in `index.html` and `vercel.json`).
    A shot has to be rendered whole in one go, or its screen will not sit on the glass.
  - **Checks:** `node tools/check_film.js` (under five minutes; `check_home.js` runs it): a picture in every shot, the
    app on every device, no card over a screen or the inspector at 390x844, 375x667, 1280x720 and 1440x900, exact
    frames at rest, the first picture preloaded, no layout shift, page weight, motion off, data saving, keyboard order,
    the Skip link and the sound button. The voices' timing is measured apart, in real time:
    `node tools/check_voice.js`. In `tools/undo_checks.py` the home page's list of breaks was written for the drawing and is stale; its `--pages`, `--signin` and `--plan` lists still hold.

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

- `index.html` holds every word and all the styles. `assets/home.js` plays the film and runs the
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
6. Check: `tools/check_film.js`, the page's text against main's
   (differences only in the film's block and the first screen), the head against main's, `shotpin`, then the
   parts touched and the whole suite.

### Checking it

From the repo's top folder:

```
node tools/serve.js &            # the site at http://localhost:4173/, with clean URLs like Vercel's
node tools/check_home.js         # the self-checks: the promise and its terms, form, calculator, Stripe messages, keyboard, tap targets, motion off, Mia's phone call, the Spex Business requests, the Spex conversation, the film (tools/check_film.js), very tall windows, tablet and wide layouts
node tools/check_film.js         # only the film's checks (part of check_home.js too); one part: node tools/check_film.js shots
node tools/shots.js out 390 844 -- t:1 call:0.5 desk:0.4 talk:0.6 5650   # pictures at film moments, points in Mia's phone call, the Spex Business requests or the Spex conversation, or scroll positions
node tools/shots.js out 390 844 2 --bars=180 -- desk:1      # the same phone with its browser's bars showing: the screen people really see first
node tools/shots.js out 393 852 2 -- talk:0.8@950 talk:0.8@1300   # the latest attic moment reached, held that many ms into it (the flash, the photo in the air)
node tools/make-images.js        # redraws the tab icons and the link-preview picture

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
