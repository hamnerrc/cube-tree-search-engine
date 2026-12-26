# cube⑂tree

cube⑂tree is a website for speedcubers. It reconstructs a solve step by step
and finds the **fastest humanly-executable** ways to go on, not the shortest
ones, in CFOP and the other 3×3 methods, for two hands and for one. It lists
the algs of the common sets, ranked the same way (see "Algorithm sets"), and
trains them, the steps and the look-ahead between them.

> **This document is the product specification**: what cube⑂tree should do.
> What is actually built, measured and still open is tracked in
> [PROJECT_STATUS.md](../PROJECT_STATUS.md).

## How solving works

1. A method is a list of **steps** (`data/train/steps.json`), each with its
   goals: which pieces have to be solved, oriented or left alone, and how the
   cube may be held. `js/method-guide.js` reads off the cube which step comes
   next, in CFOP and in every other method.
2. The **step search** (`js/step-search.js`, `stepsearch/`) finds the quickest
   ways to turn that step: by the time model of the alg lists plus what the way
   it ends costs the average next step. Steps with algs are looked up in the
   lists instead.
3. The user picks one (Tab, a click on a suggestion) or types a step of their
   own; the cube advances, and the search starts again from there. It gives
   one step at a time, never a whole solution (Best solution goes on by itself,
   the same way, step by step).

### The solution bar, the cube, the suggestions

- **Steps** are read off the typed text by replaying it; a step ends at its
  line's end, except the last one: the step that finishes the F2L (or a
  last-layer line that solves the cube) needs no newline after it, and Tab
  writes none. A line never gets a second comment: nothing is offered to
  the right of a comment, and Tab on a finished, commented line only goes
  to the next line.
- **The cube never cuts** to a new state: it glides through the moves
  between what it shows and where it should be -- back to the moves both
  share, then forward -- in about half a second however far (one move: one
  turn), for typing, Tab, the caret, hovering a pick, the playback buttons
  and the critique. No fullscreen button.
- **No look-ahead**: a step is never ranked by the actual steps after it, which
  nobody can plan while solving. What counts is how its ending suits the
  average next step.
- **"More efficient"** ("n moves shorter", the
  critique's "longer") means **fewer moves per piece solved** (the cross's
  four edges, then a corner and an edge per pair), never a shorter step
  that only solves fewer pieces.
- **Suggestions**: three picks (More: the rest), each with its seconds. The
  **critique** only suggests what the solver has switched on and their
  level allows, calls a step within a few percent of the best fine (pair
  choice is often taste), brings up other pieces only when they are clearly
  faster, and says so when every step was a top suggestion.
- **Times from a video** (Tools, or a video dropped on the page;
  `js/video-times.js`): the end of each step is marked in a filmed solve,
  and the times go into the comments. The video is opened from the device
  and never sent or stored. What is looking and what is turning comes from
  the time model at the pace of that solve ("~"), unless the first turn of
  the step is marked too. The cube shows the position the next mark is for.
- **Solves out of a video** (Solves, *Add a video*; several at once are one
  average; `js/film-worker.js` leads the parts, each `film-*.js` says what it
  does): two small models find the cube and read its stickers in every
  picture, a third the palms (one hand or two). The film is cut where the cube
  is solved, and the turns between are searched for (`film/film-search.wasm`);
  a solve counts only when its turns lead from the cube seen before it to a
  solved one, and is marked unsure when another reading comes close.
  Everything stays on the device, and the video is never stored. The surest
  solves come first, partly while the film is still being looked at; Stop
  keeps those read. A solve whose turns cannot be read keeps its time, its
  pauses and, if the cube was seen clearly, its scramble. A csTimer file
  given with it settles times, scrambles, +2 and wrong scrambles.
- **The critique of filmed solves** (`js/critique.js`, `js/film-coach.js`,
  `js/film-habits.js`): the one thing that costs this solver the most, at most
  two more, each with the moments to look at. Only what differs from solvers
  of their speed or from their own other solves; general advice is in the
  Trainer's *Tips*. Own solves and those of others, 2H and OH, and every
  method are kept apart.
- **Cube in hand** (beside New scramble; `js/paint-cube-ui.js`,
  `js/paint-cube.js`): the stickers of a real cube are entered by tapping or
  with W Y G B R O. What the known ones force is filled in and marked, an
  impossible piece is ringed and named, and what stays grey may be filled in
  at random, which the button and the title of the solve say. The result is
  a scramble like any other. A photo (`js/paint-photo-ui.js`,
  `js/paint-photo.js`) of three sides fills in what is clear in it, a second
  one from the opposite corner the rest; both are read on the device, and a
  sticker that is not sure stays grey.
- **Setup** asks speed, inspection, goals, cross colours, the last
  layer they use (2-look, full OLL/PLL, COLL, ZBLL) and their last-slot
  sets (each switches its set on).

### Look

Since 2026-12-25 the look of SignMaker 2017 (MIT, `signmaker-license.txt`): Times, black
lines, gray keys, a green list, a crossed yellow field, a blue grid; black and white in the
dark. No web fonts, no rounded corners but the page tabs, no shadows.

- **One frame on every page** (`<main class="sheet">`, the first part of `styles.css`): left
  the list, with the name of the site above it; in the middle the cube or the timer, a strip
  beside it, the page tabs, the controls; right the cells (Options is the last) and what is
  chosen or written. At most two scrolls, never sideways.
- **The panels** (`js/panels.js`): the two borders slide (pointer, arrow keys; double-click:
  as at the start), a panel folds into a strip and opens again, at most two at once. Kept on
  the device, for each page. `test/panels-browser.js`.
- **Phones** (up to 760 px): the panels fall apart (`display: contents`) and their parts stand
  under each other in the order that the last block of `styles.css` and of the page's own
  stylesheet gives them.
- **Reconstruct**: suggestions | cube, steps, playback, scramble, tools | solution on ruled lines.
- **Suggestions** are one row each: the moves and the time, ten of them (three on a phone).
  What all of them do stands once in the heading. Last-layer suggestions carry a star that
  makes the alg your main one.
- **Critique**: shown in the same panel, a bar per step with a word after
  it -- *best*, *slower*, *beats the search* (a step the search doesn't
  look for, and nothing it found is faster) -- and the alternative under
  it. The same word appears after the step's line in the solution.
- **Options** is the same on every page (`js/options-ui.js`): over the right panel, by its button or at
  `#settings`, with four parts: Display (also whose times are shown, which is chosen nowhere
  else), Steps (the last-slot sets folded; Simple pseudo only while Pseudo F2L is on), Hands, Last layer. What is kept, and telling the pages of a change, also from another
  tab: `js/options.js` (`SiteOptions.onChange`). `OptionsDrawer.open('pace')` opens it at a
  control. Tests: `test/options.test.js`, `test/options-browser.js`.
- **The simple page** (Options, Display, Detail): what it leaves out is one rule in `styles.css`
  ("the simple page"); a control that is in use gets the class `in-use` and stays. At most 15
  controls on Reconstruct at phone width. A tab that is not for it goes into the same rule.
- **Profiles**: a plain initial badge, no avatars. A new profile asks for a
  name and an ao12; goals, inspection, last layer, last slot and
  cross colours are folded under "More" (open when editing). The profile
  list has Edit / Export / Delete per profile.
- **Algs page**: the open case's algs (#, Alg, Time, Moves; the star shows under the pointer) |
  the case on the cube and, beside it, from its four sides; its keys and marks | the cases as
  tiles, a table, or every case with its best algs. "All sets" puts the sets in their place,
  grouped, each with a picture (`tools/set-pictures.js` after a set is added). Cases have the
  community nickname where there is one.
- **2H / OH**: one switch at the top left for the whole site, kept per
  profile (`js/hand.js`). It changes the algs, their order and their times.
- **Hands** (Options > Hands): left-handed for 2H, the turning hand for OH. The
  lists and searches are a right-hander's in 2H and a left hand's in OH; for the
  other hand everything is mirrored: the lists by `data/algs/mirror.json`
  (`test/mirror.test.js`), the searches by a mirrored scramble (`Hand.key()`,
  `test/hands-browser.js`).
- **Moves I never do, M moves avoided** (`js/moves.js`): not suggested on Solve;
  last in the alg lists. Browser tests: `test/hands-browser.js`,
  `test/hands-algs-browser.js`.
- **Fingertricks** (Algs, a case): the grip marks of CubeRoot's sheets, from the time
  model's own trace (`TimeModel.marks`). Two-handed only.
- **The cube** is smooth by default (pixel art is an option) with dark
  plastic outlines in both themes.

Case names are written the standard way everywhere, including the comments
written into the solution (`// OLL 27`, `// PLL Ja`); the F2L comments stay
lowercase (`// cross`, `// 1st pair`). Saved settings live under
`cubetree.*` keys (older `cubecrit_*` keys are moved over on load).

### Captions

Every sentence the interface shows a user is a key in `js/captions.js`;
code asks `caption(key, vars)` instead of writing prose inline.

### Multiple scrambles, undo, persistence

- Every scramble's search starts when the list loads; one search runs at a
  time behind the scenes. Switching to a finished scramble is instant, to a
  running one does not restart it. Each scramble shows searching / ready /
  failed. `+` adds a random-state scramble.
- **The scramble on screen comes first**: its next search jumps the queue,
  and a background search pauses at its next solver call.
- Generated scrambles are random-state (a uniformly random state solved
  with a two-phase search and inverted, as WCA scramblers do).
- **Reload** restores every scramble's committed steps and solution text.
  Applying new search settings starts fresh.
- Scrambles are always solved independently; results are never merged.

## Algorithm sets

cube⑂tree also covers the last slot and the last layer with algorithm sets,
meant to replace an alg database: **OLL** (57 cases), **PLL** (21),
**COLL** (329), **ZBLL** (472), **1LLL** (3,915), **OLS** and **ZBLS**
(302: the last pair inserted while the edges are oriented).

- **COLL** orients the last layer and solves its corners in one alg, from
  **any** of the 57 OLLs (developer, 2026-10-14; also called OLLCP): 329
  cases, one subset per OLL. Corners already oriented with the edges
  oriented is a PLL case, not a COLL one. Names: the classic COLL names
  ("AS 3") where the edges are oriented, otherwise SpeedCubeDB's OLLCP
  numbers ("OLL 12 · 3" is its OLLCP12 3).
- **ZBLL**: subsets by corner orientation (T, U, L, H, Pi, S, AS), each
  split by corner permutation (its COLL case: "T 1" ... "T 6").
- **1LLL** solves the whole last layer from any state: one subset per OLL
  (PLL for an oriented layer), then one per corner permutation, as in COLL
  (the oriented layer's by PLL's corner kinds). Its oriented-edge cases are
  ZBLL's and PLL's, with their lists; names from SpeedCubeDB's 1LLL page
  ("1LLL 12 5").

- **OLS** solves the last pair and orients the whole last layer at once,
  for **every** placement of the pair: 8,054 cases (with the 57 OLL cases of
  a solved pair and the solved state, the 8,112 of the Speedsolving wiki).
  Its named subsets: **VLS** (216: the pair connected, ready for R U' R'),
  **HLS** (216: the pair split, ready for R U R'), and within them **WV**
  (27: VLS with the last-layer edges oriented) and **SV** (27: HLS with the
  edges oriented). VLS and HLS are in `ols.json`; the other ~7,600 cases in
  `ols-more.json`, loaded only where they are wanted.
- **Cases** are enumerated from every state a set allows, so each list is
  complete; states that differ by a U turn before the alg or after it are
  one case. A case is shown as a picture: the top view for the last
  layer, a small cube for the last slot; stickers a set does not look at
  are grey.
- **Algorithms** come from the community's databases -- SpeedCubeDB (with
  its votes), the Speedsolving wiki, CubingApp, J Perm, CubeRoot (its 1LLL,
  OLLCP and ZBLS lists), algs.cuber.pro, the ZBLL sheets the wiki lists
  (Juliette Sébastien, Tao Yu & Justin Taylor, Brant Holbein, Nicolas
  Gertner, goodforthewin), a 1LLL sheet from Speedsolving,
  @moishy/algsets and the community ZBLS spreadsheet (Chad Batten, Tao
  Yu). Every last-layer alg found anywhere counts for every set it solves a
  case of (an OLL alg is also a 1LLL alg for the state it undoes) -- and
  from cube⑂tree's own
  generator, run for every case in the move groups good algs use (RU, RUF,
  RUD, RUL, RUFD, r and M variants...), a few moves past the shortest in
  each. Every alg is replayed on the cube before it is kept. Nothing is
  labelled as found by cube⑂tree or as new; a community alg shows
  where it is listed.
- **Ranking**: each set has its own constants (alg speed, move penalties,
  left-hand turns, naturalness), fitted on what professionals execute
  (reco.nz reconstructions): OLL and PLL on Yiheng Wang, ZBLL and ZBLS on
  Xuanyi Geng; sets without enough professional data keep the constants
  fitted on the community's votes. Each set's naturalness model learns from
  the community's algs and its professional's algs of the other cases. The
  ranking is never shown as a number; each alg shows its move count.
  Every turn costs a little on top, so top algs are not long and blue
  collar where pros turn shorter ones (developer, 2026-10-14; checked on
  every pro's steps). A rotation and its inverse wrapped around an alg
  (the A perms' "x ... x'") cost a regrip, and a rotation at the end of an
  alg that finishes the cube costs nothing. The standard A and E perms are
  put first by hand (the professionals' choice beyond doubt).
- **Always ranked by time** (developer, 2026-12-22): no style question, and no
  setting that hides awkward algs, R2/L2 detours or wide moves. Every search
  uses every move type.
- **Setup** (developer, 2026-12-22) asks name, average (a range) for 2H and OH,
  method and variant for each, cross colours. One profile per device; a profile
  that does one hand only has no 2H/OH switch. Test: `test/settings-browser.js`.
- **The average sets the steps** (developer, 2026-12-22): XCross always;
  multislot under 8; XXCross and pseudo F2L under 6;
  XXXCross under 5 (4 of 935 professional solves start with one). All can be
  changed in Options, and an edit of the profile that keeps the level keeps
  those changes.
- **Awkward algs**: an alg that turns slowly for its length, uses an unusual
  move (B, a wide f/b/u/d, S, E) or rotates twice is awkward. They are never
  hidden, the ranking is enough; algs awkward beyond doubt are not kept at all,
  unless the community voted for them. An alg professionals execute (two
  or more reco.nz steps) or the community votes for (5+) is never awkward,
  whatever its moves: the u G perms, f OLL 51, B OLL 52, S algs.
- **Own and known algs**: a solver can make one or more algs of a case
  **theirs** (★, on the algs page and in the suggestions): a second one for
  another angle, or while undecided. Those are then the suggestions ("your
  algs for this case"), the quickest from where the cube arrives first, and
  that one is the ghost. They
  mark the cases they **know** or are **learning** (one by one, by sweeping
  across the case grid in "mark what I know", or by answering which last layer
  they use);
  a last-layer alg they type themselves on the solving screen marks its
  case known on its own. The algs page counts what they know of each set.
- **The algs page** (`algs.html`): every set research/ ranks, from
  `data/algs` (written by `research/tools/export-site.js`; nothing else
  writes it). A set of up to 600 cases is shown whole, a bigger one (1LLL,
  OLS, EOLR) by subset. Filters all / not known / learning /
  known; the sets of the profile's method first; a hover card for
  the first alg. One search box finds cases by name ("oll 27", "t perm",
  "sune"), lists the algs that start with typed moves (Tab takes the ghost)
  and says which cases a typed alg solves; the move search runs in a worker
  (`js/alg-search-worker.js`) and leaves out OLS. A case opens with its
  cube, which plays the chosen alg, and its algs: recognition + execution, the
  same turns in other grips under the first of them, sorted by our ranking
  (default), time, moves or name, triggers in brackets if wished. A solver can
  **add their own alg**: it has to solve the case on the cube
  (`js/alg-tools.js`), then the time model ranks it among the others for each
  hand (`js/time-model.js`, loaded when needed); made theirs, it is
  suggested on the solving screen too. **Export** writes a spreadsheet with a
  tab per chosen set (`js/sheet.js`). Test: `test/algs-page-browser.js`.
  `algs.html?dev=1` turns on
  developer mode in that browser (`?dev=0` off): the share of cases whose
  best alg we generated, from the git-ignored `data/algs/dev.json`. Users
  never see it. Speed budgets: `tools/perf-algs.js`, or
  `tools/perf-quiet.sh` to pause the searches while it measures.
- **Pages from the device** (`sw.js`, registered by `js/offline-keep.js` on https only): a page opened before
  comes from the device at once, whole and of one version; the new version is loaded behind the scenes and used
  once every file it needs is there. What belongs to a version stands in `release.json`, written by
  `tools/release.js`, which `tools/deploy.sh` runs. So everything a page, script or worker loads needs a `?v=`
  (`test/release.test.js` finds what has none). `js/offline-keep.js`: everything for a profile's sets with one press.
  Tests: `test/offline-pages.test.js`, `offline-browser.js`, `release-browser.js`.
- **Solves and drills** are in IndexedDB (`js/big-store.js`), read and written through `js/records.js`; without it in
  `localStorage` as before. Each new one is first a line in `localStorage` (`cubetree.new.*`), so that a page closed
  at once loses nothing. The lists from before were copied and compared, and stay in `localStorage` as they were
  (`cubetree.moved` says when). Tests: `test/records.test.js`, `old-copies.test.js`, `store-browser.js`.
- **Trainer**: one frame (`js/train-frame.js`) for every drill, each a file of its own; settings only while stopped.
  Every answer of a sitting can be taken out of the session and brought back, and then nothing of it is left in any
  number. Tests: `test/session.test.js`, `case-picker.test.js`, `drill.test.js`, `session-browser.js`,
  `drill-browser.js`, `ahead-browser.js`, `train-steps-browser.js`; with searches `train-browser.js`.
- **Every alg is verified** before it ships: start state and end goal, on two
  separate cubes (`research/tools/test.sh export`).
- **On the solving screen**: once the F2L is solved, lines typed after it
  are read as last-layer steps by replaying them (oll, pll, coll, zbll,
  auf), labelled with their case ("oll 27", "pll t"). The ghost and the
  suggestions offer the algs of the case on the cube, in the solver's
  last-layer method (settings: OLL + PLL, COLL then EPLL, ZBLL when the
  edges are oriented, or 1LLL): two to four picks, each with a star to use it and make it
  main, and "neither of these" for more. A PLL typed without its AUF gets
  the AUF with Tab.
- **Last slot**: each set is switched on by itself in the settings (ZBLS;
  WV, SV, VLS, HLS, full OLS), described in words with the acronym beside
  them. At the last pair the algs of the sets that are on are offered
  (a left slot gets the mirrored, left-hand algs). While any of them is on,
  the last two pairs are never solved at once, multislot or not: the last
  pair stays one pair. The critique judges a last pair done with one of
  these sets against that set's algs, not against a plain insert.

## Design review (of the look before SignMaker's)

On 2026-10-15/16 the interface was restyled in a loop: change the site, have
a fresh AI agent (no memory of earlier rounds) score it from 0 to 10, act on
its feedback, repeat, eight rounds in two runs of four. The target, 8, was
not reached. Scores: 3.5 before any change; 4.6, 5.6, 6.2, 6.4 (first run);
6.2, 6.4, 5.5, **6.3** (second run). Reviewers vary by about half a point
from run to run, and each one weighs layout, type and source differently.

### The reviewer prompt

Give this to a new agent as is (it takes the screenshots itself). Replace
`TAG` with a name for the round.

```text
You are an independent, skeptical design reviewer: a senior professional web
developer / product designer who has seen hundreds of AI-generated
("vibecoded") websites and knows their tells. You have no stake in this
project and you must not be generous.

## The site
cube⑂tree is a static web tool for speedcubers (Rubik's cube solvers): you
get a scramble, and it suggests and critiques human-executable solution steps
for the Cross + F2L stage of a CFOP solve; there is also an algorithm-set
browser (OLL/PLL/etc.). Source: cube_tree_website/ (pages: index.html =
sign-in/setup, solver.html = main tool, algs.html = alg browser; CSS in
styles.css; JS in js/). Ignore the folder UI_references/ entirely, and
ignore README.md / PROJECT_STATUS.md claims -- judge only what ships to the
browser.

## How to look at it
1. Serve the site: `cd cube_tree_website && python3 -m http.server 8765`
   (check that http://127.0.0.1:8765/index.html answers 200).
2. Take fresh screenshots: `node tools/review-shots.js <outdir> TAG` (about
   a minute). It prints the PNG paths: sign-in, solver (viewport + full
   page), Options, algs page, phone width. Look at EVERY screenshot. You may
   modify a COPY of the script (never the original) for extra views (e.g.
   THEME=dark, a few steps taken, the critique, a case dialog).
3. Inspect the shipped source like a pro would with view-source / devtools:
   the HTML of the three pages, styles.css, and skim the UI JS
   (js/solver-ui.js, js/onboarding.js, js/algs-ui.js, js/captions.js,
   js/segmented.js).

## The scale (use this definition exactly)
10 = "a website that looks completely original, with UI design that fits
the use case perfectly. If a professional web developer inspected the
website, they would find no signs of AI usage in the creation."
0 = unmistakably AI-generated, generic, and ill-fitted to the use case.
Score holistically on visual design AND source inspection. Be calibrated:
most competent indie sites with some AI tells land 4-6; 8 means a pro would
genuinely believe a human designer/developer with taste made it on purpose
for cubers.

Things that typically mark AI-made sites (check for these, but also anything
else you notice): generic dark-mode-with-one-accent aesthetics;
trendy-retro theming applied uniformly as a skin rather than serving
function; decorative corner brackets/frames everywhere; letter-spaced
all-caps micro labels everywhere; monospace-for-everything; overly chatty or
cutesy microcopy, exclamation marks, mascot speech; inconsistent
density/spacing; huge empty regions; layouts that don't reflect how the task
is actually done; source comments that narrate design decisions, cite
"references", "the developer", "the brief", "README", spec-section numbers,
or explain obvious things; over-long explanatory comments; uniform naming
patterns; features presented with marketing tone; emoji; gradients/glows;
etc. Also judge positives: does it feel purpose-built for speedcubers
(notation, timing culture, cubing community conventions), is the
information hierarchy right for the workflow, does it have idiosyncratic,
deliberate choices a human would make?

## Output (your final message -- be concrete and actionable)
- `SCORE: X/10` (one decimal allowed) on the first line.
- The 5-10 strongest AI tells you found, most damaging first, each pointing
  at a specific screen element or file:line, and saying what a human
  designer would have done instead.
- What already works and should be kept.
- The 3 changes that would raise the score most.
Do not modify any project files.
```

### The fourth review (6.4 / 10)

File and line numbers are as of the commit that added this section.

**Strongest AI tells, most damaging first**

1. **The source comments read like a model explaining itself.** For a pro
   opening devtools, this is the biggest giveaway.
   - Every function has a `/** … */` doc comment, all in the same "A thing:
     explanation (other-file.js symbol)" pattern with parenthetical
     cross-references. Examples: `js/solver-ui.js:47-61`, `:214-217`,
     `:252-288` (paragraphs on worker-pool sizing and job ordering), and
     `js/algs-ui.js:1-17`.
   - The section banners are padded to the same width in every file
     (`// ---- the case dialog ------`), and the same in `styles.css`.
   - Some comments narrate design rules instead of code: `captions.js:141`
     "critique (no numbers: why a step is slower…)", and `styles.css:211`
     "both columns run to the bottom of the window…".
   - A human would write far fewer comments, mostly *why*-comments at
     tricky spots: terser, inconsistent, some files with almost none.
2. **`js/captions.js` is a keyed string table for a single-language indie
   tool.** Every sentence sits behind `caption('reason.shorter', …)`.
   - Some keys are stale or dead: `:88` still says "the three picks" but
     the UI shows two; `reason.wide_ergonomic` is never referenced.
   - Some copy was wrong: the note shown for a 10 s+ average said "Below 10
     seconds, plain CFOP is still the bottleneck", which is backwards (fixed
     in the same commit).
   - A human would inline the strings or keep only the long help text
     separate.
3. **The suggestion rows use a coloured left-stripe accent**
   (`box-shadow: inset 4px 0 0 var(--kind)`), plus a faint right-aligned
   kind label ("cross" / "pair") far from the moves. This is the stock AI
   "category stripe on a card" pattern. A cuber-designer would put the step
   kind next to the alg, e.g. as the `// cross` comment style the solution
   editor already uses, and drop the stripe.
4. **The solver opens with huge empty regions.** The Solution panel is
   about 550 px of blank textarea holding one placeholder line; "Next step"
   holds only two rows; in the alg case dialog the cube column leaves a
   large dead area under "Mark this case as known". A human would size the
   editor to its content, or use the space (the scramble's cross/inspection
   view, past solves, more suggestions).
5. **The bevelled gradient buttons are one global skin** (`--bevel`, used
   by every `.btn`), together with Verdana everywhere. It reads as a "retro
   desktop" theme laid over everything rather than a choice made per
   control, especially on the toolbar (Undo / Copy / Copy all / Critique
   all styled the same) and the playback row.
6. **Inconsistent cubing terms and capitalisation**: "Xcrosses" /
   "Xxcrosses" (`captions.js:60,64`, onboarding) beside "XCross" /
   "XXCross" in the setup radios and Options, and "xcrosses" in the level
   notes; the case dialog subheading "Dot Case" next to "Orientation of the
   last layer"; the lowercase `<h2 id="set-name">oll</h2>` placeholder in
   `algs.html`.
7. **The theme control is duplicated and inconsistent.** On index.html
   Light/Dark is a segmented control in the header; on solver.html it is in
   Options > Display. The header mixes underlined text links ("Help", and
   "Algs" on index) with bevel buttons ("Options"). Pick one header
   vocabulary.
8. **The "Cross ... F2L ... LL" stage gauge labels** under the cube are
   three words spread under seven unlabelled segments and don't line up
   with the segment groups. Label each segment, or put tick marks at the
   group boundaries.

**What already works and should be kept**

- The solution editor as a reconstruction text file, exactly how cubers
  write solves: one step per line, `// inspection`, `// cross`,
  `// 1st pair` comments, a line-number gutter, Tab takes the grey ghost
  suggestion and ↑/↓ cycle the others, "14 STM · 14 ETM" in the header.
- The cubing-culture details: setup asks for your ao12, inspection depth
  and a turning-speed vs move-count style, with cross-colour swatches;
  WV/SV/VLS/HLS/OLS/ZBLS described by pair shape; the OLL shape groups;
  nicknames (Sune, Headlights, Chameleon, Bowtie); each alg credited with
  its sources (speedcubedb · algsets · cuberoot · j perm · 1lll sheet ·
  cubingapp).
- Short, specific copy ("Every step was the top suggestion. Nothing to
  critique.", "Leaves a free pair.", "Fastest to execute."), with no
  marketing tone, exclamation marks or emoji.
- The plain two-column setup form, the light grey-blue default theme,
  dense panels and the `cube⑂tree` serif logo, which avoid the dark-neon AI
  look.
- Clean, semantic HTML with sensible aria labels.
- The algs browser: a set rail with case counts, "0 of 57 known",
  sweep-to-mark learning mode, and a search box that takes "OLL 27, t perm,
  sune" or moves.
- The phone layout stacks in the right order: scramble, cube, next step,
  solution.

**The 3 changes that would raise the score most**

1. **Strip and rewrite the source comments.** Delete about 80% of the doc
   comments and banner rules, and every comment that narrates a design rule
   or architecture across files. Keep a few blunt *why* notes
   (cache-busting, prune-table sharing) in a human voice. Inline the short
   UI strings and remove `captions.js`, or keep it only for the help text;
   fix the dead and stale keys while doing it.
2. **Rework the main screen's empty space and the suggestion rows.**
   Shrink the solution editor to its content; show more candidates, with
   the kind written inline next to the alg (cuber-style), and drop the left
   stripe and the far-right label; fill or collapse the dead areas,
   including the case dialog's empty left column.
3. **Make the controls and terms consistent.** One header vocabulary and
   one place for the theme; flat buttons for secondary actions, the bevel
   only for the primary ones (Critique, Start solving); "XCross/XXCross"
   everywhere; fix "Dot Case"; label the gauge segments properly.

### The eighth review (6.3 / 10)

The latest review, for the next round. Line numbers are as of the commit
that added it.

**Strongest AI tells, most damaging first**

1. **Dead space on the solve screen.** At 1440×900 the right column ends
   around y≈500, leaving about 400 px of empty background beside the cube,
   and the page ends about 150 px above the fold. Let the editor (or the
   critique / move history) grow to the cube's height, or size the cube to
   the viewport.
2. **Monospace for prose, gappy notation.** The editor and algs-search
   placeholders are sentences set in monospace; primes take a full cell
   (`R '`), and the scramble adds `word-spacing: 4px`. Keep prose in the
   sans; give notation a face with narrow primes; drop the word spacing.
3. **One folder-tab motif three times** (header tabs, the algs set menu,
   the Options tabs), and "Profiles | Algs" tabs on the sign-in page. Use
   one navigation idiom.
4. **Leftover CSS**: `.panel` is unused; `.panel-head` is overridden back to
   nothing everywhere it's used; the `best`/`beyond` mark colours are nearly
   the same green and don't change in the dark theme.
5. **A claim the code doesn't check**: the critique said "Every step was
   the top suggestion" when the check only confirms each step was one of
   the suggestions (reworded in the same commit).
6. **A generic centred form card** for sign-in and profiles that says
   nothing about the tool. Show a live scramble and cube, or go straight to
   the solver with defaults and a one-line "set your average" prompt.
7. **The algs grid hides the algs**: tiles show only "OLL n" (plus a few
   nicknames); cubing alg sites print the main alg under the diagram. The
   ZBLS labels wrap awkwardly.
8. **A default palette**: system-ui, warm grey, one green accent, green
   avatar square. Nothing from cube culture, e.g. the sticker colours as a
   restrained accent system, or timer-style type.
9. **The pixel-art cube option** reads as a gimmick on a utility tool, and
   even "Smooth" shows stair-stepped sticker edges (`image-rendering:
   pixelated` on every canvas).
10. Minor: a gap between the alg and the STM column in the Next-step rows;
    the Help dialog is six headed paragraphs; the algs page header has no
    Options button.

**What works and should be kept**

- The cubing conventions: `// inspection`, `// cross`, `// 1st pair`
  comments; STM/ETM; terse pick reasons ("fastest", "free pair after",
  "keeps EO"); the Cross/1/2/3/4/OLL/PLL gauge; ao12 and inspection levels
  in setup; last-slot sets described by insert type.
- The keyboard-first solution bar (tab / ↑↓ / esc, ghost text, step
  numbers, the lit current row).
- Short, plain microcopy; clean source with terse comments and no
  narration; CSS tokens with a real dark theme; the segmented-control
  enhancer that keeps the native `<select>`.
- The cube with its hidden faces drawn beside it; the case dialog's alg
  list with source counts and STM.

**The 3 changes that would raise the score most**

1. Recompose the solve screen around the work: editor and suggestions
   stretched to the cube's height (or a viewport-sized cube), with the
   scramble bar, gauge and playback in tighter bands.
2. Fix the typography: sans for all prose and placeholders, notation with
   narrow primes, no scramble word spacing; one cubing-specific visual idea
   such as sticker colours in place of the generic green.
3. Cut the leftovers and make the claims true: dead CSS, one tab idiom, the
   main alg printed on every algs tile, a sign-in screen that shows the
   tool.

## Out of scope (for now)

- Batch ranking across scrambles.
- XXXXCross as a target; a cross anywhere but the bottom.

## Provenance & licensing

Licensed under the **MIT License** ([LICENSE](../LICENSE)). Notices of the
parts by others are in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

- Step search (`stepsearch/`): written for this project.
- `alg_speed`: Triangium's MCC, MIT (Copyright (c) 2021 trangium), with the
  changes described under Ranking.
- Tuning data: reconstructions from [reco.nz](https://reco.nz), each
  credited by its solve id in `data/reco_solves.txt`.
- Community algorithms and case names: [SpeedCubeDB](https://www.speedcubedb.com)
  (OLL, PLL, COLL, ZBLL, VLS, Summer Variation, F2L names), imported with
  `tools/algdb.js` into `data/ll/scdb.json` with their vote counts; the
  [Speedsolving wiki](https://www.speedsolving.com/wiki), [CubingApp](https://cubingapp.com/algorithms),
  [J Perm](https://jperm.net/algs) and the community ZBLS spreadsheet (Chad
  Batten, Tao Yu; via [@moishy/algsets](https://jsr.io/@moishy/algsets), MIT),
  imported with `tools/alg-sources.js` into `data/ll/sources.json` (each alg
  with the databases that list it), and, the same way, [CubeRoot](https://cuberoot.me/alg/3x3/1lll)
  (its 1LLL, OLLCP and ZBLS lists and SpeedCubeDB's 1LLL and OLLCP case
  names), [algs.cuber.pro](https://algs.cuber.pro/333), the public ZBLL
  sheets of Juliette Sébastien, Tao Yu & Justin Taylor, Brant Holbein,
  Nicolas Gertner and goodforthewin (as listed on the Speedsolving wiki's
  ZBLL page), the 1LLL sheet of the Speedsolving thread "most worth it 1LLL
  sets", and [@moishy/algsets](https://jsr.io/@moishy/algsets) (MIT).
- Last-layer tuning data: the last-slot and last-layer steps of reco.nz
  reconstructions (`tools/ll-pros.js`, `data/ll/pro_ll.json`, each credited
  by its solve id).
- Look: SignMaker 2017 by Steve Slevinski (MIT, `signmaker-license.txt`).
- Fonts: none loaded; the system's Times and Menlo.
- Interface references: `UI_references/` (screenshots and third-party art the
  developer collected as the design brief; kept on the developer's machine
  only, git-ignored and not in the public repository).
- Everything else (search engine, UI, cube renderer, scoring) was written
  with AI assistance.
