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

A normal page since 2026-12-24 (Moises: he gave up on the scroll-driven film; its history is in git).

- **First screen:** the words on a plain wall (CSS) and the office In/Out board: at their right from 960 x 520 px up
  (landscape) and on a phone held sideways where it fits, under them otherwise. The staff's badges swing and the tags
  slide (`assets/home.js`; the page's own markup is the final state).
- **The board's pieces** (`assets/home/<piece>.<first 8 of its SHA-256>.webp`, `-s` = smaller files) are see-through
  pictures rendered in Blender from `~/inspyx-lanes/site-film/badges/` (`sprites.py`; `proto.html` assembles them).
  The board is measured in centimetres of the real thing times one CSS length, `--u`, from the first peg; the pegs are
  10.7 cm apart, and a badge turns about its peg. Two boards: wide (four in a row, 43.7 cm) and tall (You on top,
  33 cm) for upright phones and phones held sideways.
- **Four rows** of words and video (Mia, Spex Office, Spex, the Report Writer). `assets/rows/<name>-{wide|phone}`
  `.mp4` and `.jpg` (the phone files are for upright screens under 720 px; a phone held sideways takes the wide ones). Every address carries `?v=<first 8 of the file's SHA-256>`: change a file,
  change its address. A video is muted, inline and looping; its file is asked for about a screen before it is wanted,
  never while the page loads; it plays at half in view. The Report Writer's (sorting two inspections) is 16:10, and 4:5 on an upright phone (`.nr-clip`). "Hear Mia" / "Hear Spex" start it over with sound. Where
  play() is refused, with "reduce motion", or if a file fails, the still picture stands. Without script, words and stills.
  The Spex video (`pool-*`, 2026-12-27, in place of the attic) is drawn from the same scene as the attic's (commit
  b71b396, `tools/scenes/`) with photos of the Tampa sample house's pool heater. The red circle an inspector had drawn
  on the close photo and the maker's name on the heater are retouched out.
  Its sound is the attic file's, except the caption line, recorded 2026-12-28 in the same voice (Umbriel).
- **Source and served copies:** edit `assets/home.js` and `assets/home.css`, then `esbuild <file> --minify`, name the
  result `home.min.<first 8 of its SHA-256>.<js|css>`, and put that name in `index.html` and `vercel.json`.
- **The Spex Photo Walk section** (`.walk`, `assets/home-walk.css` and `.js`, pictures in `assets/walk/`) stands between
  the video rows and the agents. Three spoken lines, each followed by the finding it becomes, play in a loop with a pause
  button; the markup is the finished state. A finding there has only what the walk's sort writes: a title, a category, the
  place, and one text of one or two sentences. It says "every plan that includes Spex" because the Your own AI plan has
  no Spex. The photos are the sample report's own, so each shows what its finding says; change the words only with a yes. Check: `check_home-more.js`.
- **Reports agents will love** (`.agents`): the heading, the sample report playing on a phone, a tablet and a laptop, and a
  blue button to /samples. No other words: Ro had them taken off (2026-12-26).
  "Try it yourself" is a raised orange key on the foot of the device in front; it presses itself in short bursts while
  the devices play (`nudge` in home.js), never with less motion asked for or after Pause.
  The board's Report Writer badge
  goes to this section's heading.
- **The first screen's buttons:** "Start your plan" alone on its line; "Try Spex now" and "Try Mia now" under it, a
  quieter matching pair. On an upright phone too short for the words and the whole board, the board is drawn smaller.
- **Who Gablewalk is for** (`.who`): three tiles (solo, teams, large companies), a picture over words, and one line
  under them; a sideways swipe row under 960 px. Pictures: `assets/home/who-*.webp` (a photo; the real `/calendar` day
  and `/today` review list captured with stand-in server answers and made-up data, framed as a window).
- **Between phone and computer** (521-959 px, or a low wide window): every section's ground runs the window's width;
  the first screen keeps the phone's column and the sections under it a 680 px one.
- **The report on three devices** (`.ag-show`, 2026-12-25): a phone, a tablet and a laptop, each holding `/report-demo`, the
  real report page and repair request on the made-up sample (`report-demo.html`, `assets/report-demo.js`). The one in front
  plays itself and the next follows; "Try it yourself" hands it over, at full size on a phone. Nothing is sent, and no
  step goes into the Back button. The still pictures: `tools/agent_pictures.js`. Checks: `tools/check_home_report.js`.
- **After the rows:** the agents section, who Gablewalk is for, the plan buttons in one centred column, the guide links
  (a small row on the footer's black, `nav.guides-home`) and the footer. The home page shows no prices (they are on /pricing). `tools/report_sample_touch.js` and
  `tools/report_pictures.js` made the pictures of the product shot that stood here until 2026-12-25.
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

### Checking it

```
node tools/serve.js &              # the site at http://localhost:4173/, with clean URLs like Vercel's
node tools/check_home.js           # the In/Out board (check_board.js), Stripe messages, keyboard, tap targets
node tools/check_home-rows.js      # the page's videos; BROWSER=webkit for Safari's engine
node tools/check_home-more.js      # the header's button, the app banner, the Report Writer's row
node tools/make-images.js          # redraws the tab icons and the link-preview picture (save share.png as share.jpg, quality 88)
python3 -I tools/undo_checks.py . --rows    # breaks the page one way at a time and sees that a check fails (commit first)
```

The checks never send a sign-up.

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
The "three months free" promise came off every page on Moises's word (2026-12-26); `check_home.js` checks it stays off.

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
