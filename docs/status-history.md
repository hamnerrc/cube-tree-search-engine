# Status history: passes 29 to 40

Moved word for word from PROJECT_STATUS.md (2026-12-22). Read only the pass you need: `grep -n "pass (" docs/status-history.md`.

## Where we left off

**Fortieth pass (2026-10-15): designs copied from websites with the same
flow.** The developer asked for niche websites from other fields whose
unusual design choices fit this one ("no one should be able to claim that
this website looks vibecoded"), allowed any change (even to the
tree-searcher) and a push when done. Looked at (headless Chrome
screenshots, kept in the git-ignored `UI_references/websites/`):
lichess's analysis board, Pokémon Showdown's battle replay, dex and damage
calculator, monkeytype, LiveSplit One, Dustloop's frame data, the Factorio
calculator, OGS. Copied (README "Look", `styles.css` header):

1. **lichess's move list** in the solution bar: a gutter (`#editor-gutter`,
   `layoutGutter`) with a step number per step (the inspection goes with
   the cross: `stepGroups`), the step the cube shows lit (it follows the
   playback and the caret); measured from per-line spans in the shadow
   (`.ln`, a zero-width space keeps empty lines measurable), redrawn on
   resize and when the fonts load.
2. **Annotation glyphs** after a critique: !!, !, ?!, ? (`critiqueGlyph`,
   `LL_GLYPHS`, last-slot credit sets its own) in lichess's colours, right
   after the step's line and in the critique; they stay until the text
   changes (`critiqueMarks`).
3. **The eval gauge** beside the cube (`#gauge`, `renderGauge`): cross, four
   pairs, OLL, PLL filled as far as the shown cube has got; the shine
   colour when solved.
4. **Showdown's move buttons** for picks: tinted by the step's kind, the kind
   as a dex **type badge** bottom left (`stepKind`, `LL_TYPES`, `typeBadge`),
   the role beside it, the STM where the PP sits.
5. **The battle log** for the critique (`logEntry`): a turn bar per step
   with its glyph, the verdict (the caption's leading "{label}: " dropped,
   the bar names it), the alternative smaller with its moves in bold.
6. **The "Turn 17" box** on the cube: the step the playback is in
   (captions `stage.*`).
7. **The damage calculator's joined strips** (`js/segmented.js`, any
   `select[data-seg]`; the select stays the source of truth, its `value`
   setter redraws the strip; `data-short` labels, the full option text
   under the strip) for pixel size, animation, look-ahead and last-layer
   method; the algs page's subsets and show filter as strips too (CSS).
8. **The dex list** for a case's algs: a rank column, the alg, its sources
   small, the STM under a tiny label.
9. **monkeytype's key legend** under the solution (`renderKeyLegend`,
   captions `keys.*`), hidden on touch screens.

Silkscreen now loads its bold (glyphs). Checked in headless Chrome (full
solve by Tab, a padded step critiqued: `?!` on it, `!` on the rest, gutter
numbers 1-7, gauge full and shining; ink and paper themes; settings strips
set the select (`ll-method` -> zbll); algs page; a 390 px phone); every
fast suite passes. Not changed: the tree-searcher (its portrait and
window stay), the captions (developer's copy) beyond the new keys.

**Thirty-ninth pass (2026-10-14): the developer's list -- de-vibecoding the
UI from the references, four bugs, COLL on every OLL, ZBLL subsets, 1LLL,
more sources, shorter algs.** Start: the 38th pass committed (`af9805b`,
not yet pushed), every fast suite passing; the developer had deleted
`docs/general_EO_knowledge.txt` and `docs/slot_and_rotation_info.txt`
(left alone, not staged).

1. **Bugs.** (a) Algs page: choosing an alg (again) ran the cube backwards
   and straight on; now it cuts to the case, holds it 0.7 s, then plays
   (`showAlg(a, { play })`; ▶ at the end does the same; the solving
   screen's ▶ from the end glides back and holds 0.6 s, `PLAY_HOLD_MS`).
   Browser-checked (cut, held, then playing). (b) Settings could not be
   reached from the algs page (it had no settings button): the menu's
   "Settings" opens `solver.html#settings`, which opens the panel.
   (c) The cube stopped following the solution after Tab: a hover preview
   whose pick button was replaced (Tab, a click on a pick) never got its
   mouseleave, so `previewing` stayed on and `updatePlayer` did nothing.
   Reproduced in headless Chrome (hover + click a pick, then Tab: DESYNC on
   every step with the old code, in sync with the new one): a preview now
   ends when its button leaves the page (the same pick re-rendered keeps
   it), when the text is set and on typing. (d) A perms ranked 4th-14th.
2. **Wrapping rotations and pinned A/E perms** (`AlgSets.rotationFrame`):
   "x ... x'" around an alg costs a regrip (`lead` 1.5), a final rotation
   in a set that finishes the cube (PLL, ZBLL, 1LLL) is free, every other
   rotation full price. A lone leading rotation was cheap at first and put
   "x R2 F R F' ..." first for Ja over Yiheng's alg (first-ranked pro PLLs
   42.1 -> 36.2%): rejected. As built, Yiheng's PLL mean log2 rank 2.075
   -> 1.959, all pros 2.617 -> 2.530, votes 63.8 -> 68.1%; ZBLL neutral.
   The standard Aa, Ab and E perms are then **pinned first**
   (`ll-build.js PINNED`, as the developer allowed: pros use them in
   105+84 / 120+92 / 47+ steps; they were 4th, 12th, 12th).
3. **Shorter algs ("blue collar" tops)**: every turn costs 1 more
   (`LL_PER_MOVE`), checked on every pro's steps with 2-fold CV over cases:
   PLL 2.530 -> 2.383, ZBLL 1.370 -> 1.330, ZBLS 2.018 -> 1.905, OLL
   1.233 -> 1.231; votes up a little. OLL 25's top went from a 15-move RU
   alg to `r U R U' r' F R' F'`, H to the M-slice perm. A lower slice
   penalty did not help anywhere. Later, with the bigger pools of item 7:
   OLL and PLL take 0.5 (`LL_FITTED`): on their own pro (Yiheng) 0.5 beats
   1 (PLL mean log2 rank 1.910 -> 1.855, first 30.9% -> 43.5%; OLL 0.870
   -> 0.845) and still keeps H on M2 U M2 U2 M2 U M2 and OLL 25 at 8 moves
   (the U perms go back to the RU algs he turns); ZBLL stays at 1 (best
   there: 1.231 / 1.190 / 1.144 for 0 / 0.5 / 1).
4. **COLL = OLL + corners from any OLL** (developer): 329 cases (OLLCP's
   331 without the two PLL corner cases), one subset per OLL; names: COLL's
   ("AS 3") or SpeedCubeDB's OLLCP numbers ("OLL 12 · 3"). The 225 pro COLL
   rows of `pro_ll.json` were re-keyed (co|eo|cp). The solving screen's
   COLL method now applies from any OLL (then EPLL). Old COLL raw runs
   reused (`llgen-work/raw/coll-eo` -> new indices).
5. **ZBLL subsets**: by corner orientation, then corner permutation (the
   COLL case, "T 1"-"T 6"): a second row of slots on the algs page.
6. **1LLL** (3,915 cases; `ll-gen.js reuse 1lll zbll pll` copies those
   runs; plan RUF 1, RUFr 1, RUMr 1, RUFD/RUFSf/LUF 0 for the 3,422 others,
   ~20-60 s a case, two processes, many hours): one subset per OLL (PLL
   for an oriented layer), then per corner permutation; ZBLL/PLL cases copy
   those sets' lists; names from SpeedCubeDB's 1LLL page. A "1LLL" method
   (settings, onboarding); `1lll.json` (3 MB, 385 KB gzipped) loads only
   for that method on the solving screen.
7. **Sources** (`alg-sources.js`): CubeRoot's API (1LLL 3,397 named cases,
   OLLCP, ZBLL, ZBLS ...; itself scraped from SpeedCubeDB), algs.cuber.pro
   (OLL, PLL, COLL, ZBLL, OLLCP 1-57, ELL, WV, VLS), the five ZBLL sheets
   the wiki lists (Juliette Sébastien = "Juju", Tao Yu & Justin Taylor,
   Brant Holbein, Nicolas Gertner, goodforthewin; every tab as CSV), the
   1LLL thread's sheet, more of @moishy/algsets. Every LL page counts for
   every LL set (an OLL alg is a 1LLL alg of the state it undoes): 118,049
   (set, alg) pairs, 38,112 distinct algs, stored once each
   (`rows: [alg, sets, from]`, keys recomputed by `expand`), plus case
   names. Not found: a public "Jabari" ZBLL sheet (searched the wiki, the
   Speedsolving sheet lists and the web); no RUDS-specific sheet either.
8. **UI from the references as guardrails** (README "Look"; the measured
   proportions in the header of `styles.css`, rewritten): windows (2u line,
   holed corner studs, a centred title tab with cut corners and ears, a
   close box on the corner) for the tree-searcher, settings, info, case,
   sets and onboarding; check keys with a ledge and a pixel tick; selection
   marks only around the chosen thing; the 1-bit menu ("SOLVE ALGS
   SETTINGS WHAT'S THIS ?", first letter lit) instead of ⚙/i icons; Showdown
   move buttons for picks (with the move count) and algs; CubeDB labels and
   a row of equal playback keys; the flat cast cube shadow of
   cube_inspo_art.png (`_floorMask`); no dotted page texture, no tiny
   bulleted labels, no speech-bubble tail, no lowercase-everything
   (captions converted to sentence case, cubing acronyms capitalised).
   Settings: every option has a name and a one-line description (WV, SV,
   VLS, HLS, ZBLS, full OLS described by the pair's placement and what the
   alg orients). Algs page: OLL picture chips for COLL/1LLL subsets, COLL
   pictures for corner-permutation subsets, a one-line description of the
   set or OLS subset.
9. **Awkward never hides what pros turn**: the rule (odd moves, flow, two
   rotations) had hidden the u G perms (124 + 64 + 50 pro steps), Ja
   `R' U L' U2 R U' R' U2 R L` (96), OLL 51 with f, OLL 52 with B: 7% of
   pro PLL steps used an alg hidden by default. An alg executed in 2+
   reco.nz steps (any solver) or with 5+ votes is never awkward
   (`ll-build.js AWK_PRO_USES`, `AWK_VOTES`). Rejected: a lower wide
   u/d/f/b penalty (PLL 2.381 -> 2.354 CV, votes 71.3 -> 68.1%; OLL and
   ZBLL flat).
10. **Data as built** (`--partial`: COLL and 1LLL with the move sets
   finished so far; `rawSolutions` reads a run's per-move-set files):
   OLL 736 algs, PLL 278, COLL 329 cases / 4,209, ZBLL 5,953, 1LLL 3,915 /
   27,836 (every case has algs; 1,048 still without generated ones), ZBLS
   3,517, OLS 64,950. Both generator runs then finished: COLL (all 12
   move sets; 4,214 algs, mean first alg 12.3 STM, a generated alg first in
   18 of 329) and 1LLL (2 processes, ~6.5 h each on this 2-core machine:
   RUF 1.9-2 h, RUFr 2.6 h, RUFD 0.6, RUFSf 0.7-0.8, LUF 0.2, RUMr 0.4):
   3,915 cases, 33,305 algs (3.9 MB, 527 KB gzipped), mean first alg 14.4
   STM on the 3,422 cases beyond ZBLL and PLL, a generated alg first in 769
   of them. Rebuild order: `ll-build.js build oll pll coll zbll 1lll` (ZBLL
   takes its subsets from coll.json, 1LLL its ZBLL/PLL lists from theirs).

**Thirty-eighth pass (2026-10-13): the developer's list -- last slot and
last layer, the solution bar, the cube, the tree-searcher, the algs page.**
Tree clean at the start (only `docs/metric_info.txt` untracked), every fast
suite passing. What was done, in the brief's order (README is the spec):

1. **Last-slot sets, each on its own.** Full **OLS** (every pair placement:
   8,054 cases = the wiki's 8,112 with the 57 OLL cases and the solved
   state; the old OLS was the 432 of VLS + HLS). Subsets by placement, found
   from the data, not assumed: **VLS** = the connected pair (solved by
   R U' R'), **WV** = VLS with the LL edges oriented (27; jperm.net: "only
   works if the pair can be inserted with R U' R'"), **HLS** = the split pair
   (R U R'), **SV** = HLS with edges oriented (27) (`AlgSets.olsSubsets`;
   counts tested). Settings: ZBLS / WV / SV / VLS / HLS / full OLS, each a
   switch, worded by what the pair looks like with the acronym beside it.
   With any on, the step that solves the last two pairs at once is hidden
   (resultFilter `lastslot`), multislot or not. White/blue collar: the
   per-move style cost of `LastLayer.styledScore` (+1.2 / -0.6 per move).
   Data: `ols.json` (WV/SV/VLS/HLS) and `ols-more.json` (the rest, loaded
   only when full OLS is on or "every pair" is opened).
2. **Look-ahead breadth** setting removed: the breadth grows (3 first, then
   one at a time) while the step is on screen, the page visible and no other
   search wants the engines; it yields by finishing and resumes when the
   scheduler is idle, keeping every finished look-ahead (`options.bests`)
   and the step's list (`stepResults`). Browser (CPU shared with four
   generator processes): 156 candidates looked at in 3 min at the 3rd pair;
   the tree-searcher stops "thinking" once the first three are in.
3. **More databases** (`tools/alg-sources.js`, `data/ll/sources.json`):
   Speedsolving wiki (OLL, PLL, CxLL pages, SV), CubingApp (OLL, OLLCP, PLL,
   COLL, ZBLL, WV), J Perm (OLL, PLL, COLL, WV) and the community ZBLS
   spreadsheet (Batten/Yu, via the MIT npm package @moishy/algsets).
   SpeedCubeDB has no ZBLS page. Cases are not parsed: every move run on a
   page is kept only if it solves a case of the page's set (mirror for left
   slots). 7,763 verified algs; each built alg carries `from` (its
   databases). No "new find" and no "found by the tree-searcher" anywhere.
4. **Separate LL rankings** (`AlgSets.llParams(set)`, `LL_FITTED`) and
   **pro tuning** (`tools/ll-pros.js` -> `data/ll/pro_ll.json`: 15,795
   LL/LS steps verified by replay, from a scan of every reco.nz solve, ids
   1-14,300; `tools/ll-tune.js`: each pro step ranked among its case's full
   raw pool, top 400 + community algs + the pro's alg). What worked: each
   set's naturalness model also learns from its pro's algs of the *other*
   cases (leave-case-out; `ll-build.js PRO_LM`). Mean log2 rank of the pro's
   alg, before -> after:
   OLL (Yiheng, weight 1) 1.093 -> 0.825, first 50.9% -> 59.7%;
   PLL (Yiheng, 1) 2.364 -> 2.121, then slices 0.5 -> 2.075;
   ZBLL (Xuanyi, 3) 1.152 -> 1.119, first 47.7% -> 50.2%;
   ZBLS (everyone who uses it, 62 steps; 3) 2.165 -> 2.018;
   COLL (pooled, 225 steps; 8) 1.606 -> 1.485.
   OLS: 3 steps in all of reco.nz (WV 2, VLS/OLS 1): it keeps the
   vote-fitted constants. What did not hold: refitting a set's constants
   (first all eighteen, then ten with the votes as a regulariser) did worse
   on held-out cases every time (OLL 0.825 -> 0.847, PLL 2.121 -> 2.459;
   2-fold CV over cases), so the constants stay shared except PLL's slice
   penalty (3.5 -> 0.5: Yiheng's M-slice H/Z perms; his rank 2.121 -> 2.075
   and the votes 62.8% -> 63.8%, one parameter). Votes overall unchanged
   (79.3% of clearly ordered pairs; 79.4% before). Generated alg first:
   OLL 6 of 57 cases (14 before), PLL 11/21, COLL 4/40, ZBLL 75/472.
5. **Awkward algs** (`AlgSets.awkwardness`): flow (time per turn) above the
   95th percentile of the top-voted community algs (2.6), an unusual move
   (B, wide f/b/u/d, S, E) or two rotations; hidden ("hide awkward algs", on)
   where the case's community favourite is not awkward (`awkOk`), dropped
   from the data beyond the 99th percentile (3.7) or with 3+ unusual moves
   unless voted for (a 21-move "l b d' ... S M r u E" T perm entry, for one).
6. **Solution bar**: Tab, delete, Tab no longer doubles a comment (nothing
   is offered right of a comment; Tab on a finished commented line only adds
   the newline); the step that finishes the F2L, and a last-layer line that
   solves the cube, need no newline after them; a PLL typed without its AUF
   gets "U' // pll gd" with Tab.
7. **Cube**: `CubePlayer.goTo/setSequence` glide (back to the shared moves,
   then forward, ~0.5 s for any jump, retargets continue the turn under way;
   300 random retargets and a per-frame invariant in test/pixel-cube.test.js)
   for typing, Tab, caret, hover previews, playback, scrub, critique. The
   fullscreen button is gone. The rare "bright blue stickers" glitch on the
   algs page could not be reproduced (every OLS/ZBLS tile rendered and
   scanned: no blue pixel; colour counts kept by all 15,893 alg replays);
   removed the two plausible causes (two animations driving one cube when
   another alg was clicked mid-play; tiles copied through a shared canvas).
8. **Algs page redesign** from UI_references: a terminal-style set menu
   with counts, the set as a window with a title tab and corner studs,
   subsets as an inventory row of slots, cases as slots with known/main
   marks and a hover card, all / to learn / known, "mark what I know"
   (sweep across slots), algs as move buttons with sources and move count,
   ★ main per case, "I know this case".
9. **Tree-searcher**: two to four picks (a "nearly as quick" pick when only
   one is quantifiable); last layer: the main alg alone ("your alg for this
   case"), otherwise picks with a ★ (use it and make it main) and "neither
   of these" paging; last-slot picks prefer and can set the main alg.
   Critique: alternatives only from what the solver has on and their level
   allows; within 6% of the best = "a solid choice"; another goal only when
   10%+ faster, said softly; a last pair done with an enabled last-slot set
   judged against that set's algs; an easter egg when every step was one of
   its suggestions; caption variants per context, per level ("key#building")
   and per chattiness ("key#brief"). Known cases: marked by hand, from the
   onboarding answer (knownSets), and automatically for LL algs typed
   without Tab (`markTypedKnown`, baseline at load so a reload marks nothing).
10. **Onboarding**: three more questions -- the last layer (2-look / full /
    COLL / ZBLL -> method and known sets), last-slot tricks (each switches
    its set on), how chatty the tree-searcher is.
12. **Efficiency by moves per piece** (developer, after the pass): the
    white-collar pick, its "n moves shorter" reason and the critique's
    "longer" compare moves per piece solved (`suggest.js movesSaved`:
    best's moves per piece x the step's pieces - its moves, >= 2), so a
    plain cross is no longer "3 moves shorter" than an xcross; two pairs in
    10 beat one in 7 ("fewer moves for each piece it solves"). The pick is
    called "most efficient" (was "shortest").
11. Also: the settings' cross colours showed none checked when the saved
    list was empty (the search used white): the form now shows white.

**Thirty-seventh pass (2026-10-12): the last slot and the last layer.**
Tree clean at the start (only the developer's `docs/metric_info.txt`
untracked, left out of every commit), every fast suite passing. The
developer asked for OLL, PLL, COLL, OLS, ZBLS and ZBLL: a community
baseline, generated algs that rank better under the internal ranking, and
a CubeDB replacement with autocomplete. Built (details in "Algorithm sets"
below):

1. **Cases** (`js/alg-sets.js`): every set enumerated from the states it
   allows, AUF classes; counts checked against the known numbers (OLL 57,
   PLL 21, COLL 42, ZBLL 472, VLS 216, ZBLS 302) and every SpeedCubeDB case
   maps to exactly one class. Recognition, case pictures, mirror.
2. **Community baseline** (`tools/algdb.js` -> `data/ll/scdb.json`):
   SpeedCubeDB's OLL, PLL, COLL, ZBLL, VLS/WV, SV and F2L pages (names,
   setups, algs, votes); 3,043 of 3,045 algs replay on their case (one
   needed a U2 pre-AUF, one is a 50-move joke).
3. **Generator** (`tools/llgen/llgen.cpp`, `tools/ll-gen.js`): every
   solution up to a few moves past the shortest in each human move set,
   per case; ~3.5 h of CPU on this machine for all six sets.
4. **Ranking** (`AlgSets.llScore`, `tools/ll-build.js`): the step
   ranking's formula with last-layer constants fitted on the community's
   votes: 79.4% agreement on clearly ordered pairs (the F2L constants:
   68.8%).
5. **The algs page** (`algs.html`, `js/algs-ui.js`, `js/case-diagram.js`)
   and **the solving screen** (`js/last-layer.js`, `solver-ui.js`): last-
   layer steps read by replay and named by case, ghost/Tab and tree-
   searcher picks in the solver's method, ZBLS/OLS at the last pair (left
   slots mirrored), a last-layer critique, links between the pages.
6. **Fixes elsewhere**: solver.html never loaded
   `random-state-scramble.js`, so "+" made random-move scrambles (README:
   random-state); a signed-in profile without a saved search (storage
   cleared, an imported profile) was stuck on "go back to choose the
   options" (a page that no longer exists): the search is now rebuilt from
   the profile's answers (`criteriaFromProfile`), the message a caption;
   a failed load of alg-sets.js could break the F2L editor (the last-layer
   code now needs both scripts or stays out); the critique credits a last
   pair that orients the edges or the layer when the quicker alternative
   does not.

All fast suites pass; real-engine suites re-run and passing:
solver-bridge-e2e, cubedb-export-e2e, wide-spellings-e2e, progressive-e2e,
crossSolver/test (dag-search, slot-mapping, color-orientation),
search-options, lookahead, offload, wide-moves, corpus-candidates,
pair-choice, pro-references and complete-search e2e. Pushed to main; the
live site serves the new files (hashes checked) and its algs page passed
a smoke test (deep link, recognition, no console errors).

**Rename (2026-10-11, developer):** the solving companion is **the
tree-searcher** everywhere -- captions, aria labels, docs and code
(`js/searchers.js`, `SEARCHER_SHEET`, `drawSearcher`, `searcherPicks`,
`#searcher`, `searcher.*` caption keys, the profile's `searcher` field;
profiles saved with the old `avatar` field are read as their
tree-searcher). The developer's own caption edits went in with it.

**Thirty-sixth pass (2026-10-11): bug fixes, polish, solver input.** Tree
clean at the start (the 35th pass committed), every fast suite passing.
The developer's list, in order:

1. **Onboarding** (`js/skill-levels.js`, `js/onboarding.js`, captions):
   four inspection answers (the cross / the cross + spot the first pair /
   the first pair, sometimes an xcross / several pairs and/or xcross often;
   old saved ids map over); the developer's brackets -- 10 s+ xcrosses and
   wide-move crosses only, 8-10 no multislotting, 6-8 no xxcross, under 6
   everything with pseudo F2L -- each with a kind note (sub-10 with plain
   CFOP, Max Park), and a "more in settings later" line. The brief gave
   "8-12" and "10+"; read as 8-10 and 10+ (the Max Park line is about
   sub-10). A first-step type above the bracket is not switched on by the
   inspection answer unless its goal was chosen.
2. **De-cluttering** (`solver.html`, `styles.css`): the top-5 list is gone
   (autocomplete is the ghost after the caret; ↑/↓ cycle it); the tree-searcher
   sits in its place under the bar; no stat cards, no result counts, no
   engine progress text, **no TPP anywhere a user sees** (info captions
   rewritten); the Cubedb button removed. Frames: only the cube stage and
   the bar, as corner brackets; the cube on a transparent background with a
   dithered floor shadow (`PixelCube` `clear`, `floorShadow`); text buttons.
3. **Cube**: zoom (wheel, pinch, +/−; reset on double-click); playback
   starts from the scrambled cube (the scramble is not played); the cube
   follows the caret while the bar has it, back to the end on blur unless
   the controls or the cube were used. "Cursor in the scramble bar" in the
   brief read as the solution bar (the scramble is not editable).
4. **Tab bug**: Tab used to fill the moves and leave them greyed and
   uncommitted (the tree-searcher then said "finish the step"); now Tab writes the
   step with its label and a newline, so it commits at once. A tail typed
   by hand that finishes a step is drawn as a step and the tree-searcher says so
   (the last pair: "press tab to finish").
5. **Continuation search** (solver-ui.js `runContinuation`): complete typed
   moves that start no listed step are searched onward (later steps: a fork
   with the moves as an extra path piece; first step: the moves moved into
   the scramble as face turns before the inspection rotation, checked
   physically, one colour, fresh memos since memo keys hold no scramble);
   each continuation = typed + rest, rescored by userStepRow; rests that
   cancel into the typed moves are dropped. Browser: after a cross, typed
   `R2 ` gave `R2 U' R' U R U' R U L' U' L` as the ghost.
6. **Tree-searcher picks** (`js/suggest.js`): fastest; a style pick only when
   quantified (TPS: top three, > 2 moves above the goal's move-optimal and
   longer than the fastest; efficiency: >= 2 moves shorter within 10%); the
   free pair setup (fastest within 16% leaving more connected pairs; none
   when the fastest does). No arbitrary fallbacks. Shine (pixel diagonal,
   `--shine` per theme), blink cells per sprite, idle bob, thinking dots.
7. **Critique** (`js/critique.js`): no numbers; why in words
   (`critique.why.*`, `critique.outside.*`); the alternative is the same
   goal, longest shared start, then fastest; "best of its kind" when another
   goal was faster. Browser: a solve of weaker picks got "1st pair: it takes
   the long way round. try R' U R: it starts the same way."

Tests updated (onboarding, suggest, critique); all fast suites pass.
Browser-checked in headless Chrome: onboarding screens, Tab commits, the
continuation ghost, caret following, blur to the end, the start button,
zoom, a full Tab solve, both critiques, paper theme, the shine frame, phone
width. Open: the developer's tree-searcher art and info page (they will make them);
the copy in captions.js is still the agent's draft.

**Thirty-fifth pass (2026-10-11): the UI overhaul.** The developer's
blueprint arrived as `cube_tree_website/UI_references/` (local only and
git-ignored: partly third-party art, kept out of the public repo; CubeDB
screenshots, one-bit pixel art and UI kit, pixel avatars, two pixel cubes,
Pokémon Showdown) plus a brief; the agent composes the visuals from those
references (developer decisions: 2 dark + 2 light themes; the results table
replaced entirely by the top 5 and the tree-searcher; style changes only the
tree-searcher's picks; agent-drawn placeholder tree-searcher sprites; chunky/fine/smooth pixels;
strict prefixes; free entry; Showdown ideas without the battle theme;
look-ahead without clutter; **no last-layer work at all**). Tree clean at
the start (only the new references untracked), every fast suite passing.
Plan: `~/.claude/plans/pasted-content-id-ed99-phase-0-floofy-giraffe.md`.
README sections "Profiles", "Onboarding", "The solving screen" replace the
configuration/results pages and the planned redesign. The solver, the
ranking and the search are unchanged (real-engine e2e suites re-run:
cubedb-export, pair-choice).

1. **Profiles** (`js/profile.js`): sign-in = picking a local profile; every
   saved key scoped per profile (`profileKey`, script.js `scopedKey`); the
   first profile takes over the pre-profile keys; export/import codes.
2. **Onboarding** (`index.html`, `js/onboarding.js`, `js/skill-levels.js`):
   name + tree-searcher, average, inspection planning, style, goals gated by draft
   brackets (rest behind "show all"), colours -> existing settings.
3. **Captions** (`js/captions.js`): every user-facing sentence by key,
   placeholders for the developer (TODO(copy)); the info dialog reads them.
4. **Themes** (`styles.css` rewritten): ink, violet, paper, mint; pixel
   frames with corner brackets; Silkscreen + VT323.
5. **Pixel cube** (`js/pixel-cube.js`): software rasteriser (z-buffer,
   perspective, outlines, bevels, back-face panels), orbit, turn animation,
   playback. Geometry == MOVE_TABLE for all 54 tokens and 500 random algs
   (`test/pixel-cube.test.js`; signs and layout were right first time, the
   test is the guard). ~5 ms per frame at 356x320 in headless Chrome after
   culling hidden faces (11.6 ms before).
6. **Solution bar** (`js/solve-editor.js`): text is the truth; steps cut at
   line ends by facelet replay (strict superset of solved pairs, compared
   in the frame the step starts in); identical to `segmentProSolve` on all
   19 reference solves and 80 reco.nz solves (`test/solve-editor.test.js`);
   user steps scored with the search's TPP formula (checked: final step =
   pathCost / 12). Top 5 by strict token prefix; Tab fills, Tab again writes
   the label and commits.
7. **Tree-searcher** (`js/suggest.js`): best / style pick within 10% / setup pick
   (pair-choice view within 16% or look-ahead best); families differ; level
   gating; role-led reasons (`test/suggest.test.js`).
8. **Critique** (`js/critique.js`): each step ranked among its node's
   unfiltered same-goal results; "below my top N" vs "not in my search
   (why)"; inspection compared physically. Pro reference #1 typed in the
   browser: 12 s (xcross below the top results, +4.56 TPP; 2nd and 3rd pairs
   the best pick; 4th pair 12 turns > limit 10).
9. Browser-checked (headless Chrome, CDP): onboarding -> main screen,
   returning user skips onboarding, Tab/Tab/Enter/arrows, prefix filter,
   pick click, undo, critique, settings drawer, info dialog; screenshots of
   all four themes at 1180 px and 390 px.

Bugs found and fixed on the way: `U2'` typed by users (and in the pro data)
**hung the engine search** for the next step (the engine path only knows
`U2`; now normalised); the scramble-change hook saved the empty editor over
the restored text on reload (the editor now records which session it holds);
the critique waited minutes on hidden multislot searches (now only for a
multislot step); the page-wide lowercase reached the editor overlay.

Open from this pass: the developer's copy (captions.js), real tree-searcher art
(`SEARCHER_SHEET`), the bracket thresholds (skill-levels.js); the cube's
hover preview is a jump to the final state (no animation); a line that
merges cancelled turns across steps (`R2` written for `R` + `R`) is read as
one merged step.

**Thirty-fourth pass (2026-10-11).** Developer: pair planning off is for
solvers who want the best pair now, without knowing why a step sets up a
later pair; it must get no information about EO, the remaining pairs or
the slots, and its ranking is fitted to it -- a pro's step may rank lower
there. Every setting combination may be tuned separately.

1. **Planning off = a step ranked by itself alone**: no pair-choice term at
   all (`lookWeightsFor` returns null off; `PAIR_CHOICE_LOOK` is no longer
   used by the app, kept for tools/pair-choice.js). README "Pair planning",
   the info dialog and the checkbox hint say so.
2. **Per-setting scoring constants**: `scoringFor(settings)` (script.js)
   gives `{ mcc, pen }` -- `DEFAULT_SCORING` (= ALG_SPEED_DEFAULTS,
   STEP_PENALTIES) or `PLANNING_OFF_SCORING`. Threaded explicitly, no
   global switching (searches of both settings can interleave): session
   `scoring` getter -> costBase (cached per scoring) -> `algSpeedPrefix(prefix,
   A)` (the checkpoint keeps A) / `stepPenalty(alg, P)`; ctx.scoring (workers)
   -> complete search spec -> `mccMinimum(A)` (cached per constants),
   `penalties(P)` (naturalness weight now stored at index NT; the tables
   read `lam = pen[NT]`), `plainEstimator(root, scoring)`. Tests: brute
   force equals the branch and bound with constants far from the defaults
   (first and later step); stepsPathCost with any constants equals algSpeed
   + stepPenalty with them; the cached path follows a change of constants.
   Wide moves off has no slot of its own: its list is the wide search's
   minus wide rows (wideTwin), which needs the same constants.
3. **Fits, one setting at a time** (fresh pools of each combination under
   the new planning off, 319 solves; 2-fold CV + full fit; train Yiheng
   Wang + Xuanyi Geng, held out folds + pro_references). Pro top 10:

   | setting | references | reco.nz train | separate fit (held out) |
   |---|---|---|---|
   | planning on | 87.9% | 76.5% | (fitted on these lists already, 33rd pass) |
   | planning off, no pair term | 81.8% (was 84.8 with look terms) | 75.8% (was 76.1) | log rank + gap, top-10, pure log rank: folds pick different constants; held-out top 10 down or flat |
   | wide off, planning on | 96.5% | 87.0% | rotation 4.8 -> 2.4-3.4, B 3.5 -> 7 in every run; references down (fold 0 93.0 -> 91.2), one solver up, the other down |
   | wide off, planning off | 94.7% | 87.0% | same direction; references down (full 94.7 -> 93.0, fold 1 91.2 -> 89.5) |

   Wide-off rows count only professional steps without a wide move
   (`fit --wide off` now drops the others: ranking them only rewarded
   pricing B/F up, B went to 14-28). **No separate constants pass** the
   acceptance rule; `PLANNING_OFF_SCORING` holds the default values. The
   drop in planning off (references 84.8 -> 81.8%) is the information the
   developer asked to take away: steps pros chose for what they set up.
   The one consistent signal (wide off: cheaper rotations) is worth
   re-testing with more data (a third solver).

**Thirty-third pass (2026-10-11).** Tree clean at the start (prompt and
metric notes untracked), every fast suite passing; every real-engine e2e
suite re-run this pass and passing.

1. **Cancellations across steps** (README "Results table"; developer's
   example): a step ending `R` then `R U' R' U' L U L'` is written
   `R' U R U R' U' R2 // 1st pair (cancels with 2nd pair)` then
   `U' R' U' L U L' // 2nd pair`. `cancelBoundary` / `cancelledSteps` /
   `candidateCancellation` (solver-bridge.js): same layer (or rotation axis)
   only, quarter turns summed mod 4, a full cancel tries the next pair, a
   step that cancels away entirely lets the next one meet the step before.
   Copy, copy all, Cubedb and STM/ETM use the cancelled text. Result rows
   whose first turns cancel with the solution's end show them struck through
   with the result (`R R → R2`), recomputed on every render. Committed rows,
   the engine's postAlg and the ranking keep the steps as found (same cube;
   test: 2,000 random step triples replayed on facelets). Checked in
   headless Chrome on the developer's scramble: the copied text is exactly
   the developer's expected output; 390 px and 1180 px screenshots.
   Not done: scoring the cancelled text (MCC prices `R R` 1.1 units below
   `R2`); the complete search's bounds would need the merged first token in
   the grammar to stay exact. Look-ahead chains are shown as found.
2. **Planning-off ranking** (developer: "fails because it was trained with
   planning on"). New tooling: `cpools --planning off` and `--wide off`
   (the lists the app shows with those settings), and `joint --set
   on=... --set off=... --set nowide=...` (shared parameters fitted once on
   the summed loss of every setting; pair-choice weights per group, planning
   on (also wide off) vs off; `--objective top10` = smoothed share outside
   the top 10). Fresh pools of all three settings (319 solves each, current
   code). Current app, pro top 10:

   | setting | references (first / later) | reco.nz train (first / later) |
   |---|---|---|
   | planning on | 87.9% (63.2 / 97.9) | 76.5% (26.9 / 93.7) |
   | planning off | 84.8% (52.6 / 97.9) | 76.1% (25.8 / 93.5) |
   | wide moves off | 89.4% (68.4 / 97.9) | 79.0% (34.4 / 94.5) |

   The browser's planning-off lists equal Node's (same scramble, worker
   path). **No refit passes** the acceptance rule (pro top 10 as high as
   possible in every setting): log-rank joint fit (2-fold CV: held-out top
   10 down in on and off, both folds; full fit references 87.9 → 83.3% on,
   84.8 → 81.8% off), smoothed top-10 joint fit (fold 0 down in all three;
   full fit references on 87.9 → 83.3%), planning-off look weights alone on
   planning-off lists (CV flat or worse) or on planning-on lists (same).
   Parameters unchanged. Planning off's top result leads with a rotation
   more often (24.0% of later steps vs pros 18.4%, planning on 21.7%).
3. `test/pair-choice-e2e.js` failed at exactly 300/600 nonzero pair-choice
   terms: the 300 multislots that finish F2L have term 0 by design; it now
   counts rows that leave a pair open.

**Thirty-second pass (2026-10-10).** The developer tested on an iPad Air 5:
searches are far below the speed goals (this dev MacBook is old), and the
solver and rankings are right. **Solver optimisation and speed are DONE**;
what is left is minor details and the visual redesign (waiting on the
developer's blueprints; not started). Tree clean at the start, every fast
suite passing.

1. **Rotations first** (README "Ranking", "Complete search"): a later step
   never writes a `y`/`y'` after nothing but `U`/`D` turns (it commutes with
   them); the leading-rotation spelling is listed instead. Complete search:
   the walk skips those mid-step rotations (`ud`, the solution's leading
   U/D face turns: no mid y at move i <= ud, no split half turn around a y
   at i < ud); the bound tables are unchanged (still lower bounds of a
   smaller grammar), brute-force tests pass with the rule asserted.
   Corpus candidates and the old capped path go through `rotationFirst`
   (facelet-cube.js; physically identical, checked on facelets). The
   developer's scramble (`F2 D' F2 L2 ...`, `z y` + `D' L D R2 D U' r2 U r`):
   2nd pair was `U y L' U L` first with `y U L' U L` not in the top 300;
   now `y U L' U L` is first and no row has a y after only U/D turns; 3rd
   pair `y U L' U2 L R' U' R` ranks 2nd. 143 of 2,999 reco.nz later steps
   (4.8%) are written with a y after an AUF: the complete search still
   has them, but only rotated first (the "exactly as written" coverage
   below counts them as missing; not re-measured, nor the tuning numbers).
2. **Move count** in the solution card, `25STM / 28ETM` (`moveCounts`:
   STM every non-rotation token, ETM every token, inspection excluded;
   metric definitions from the developer's metric notes, ETM as the WCA defines it).
3. **Copy all** next to copy: every scramble of the list as copy writes it
   (scramble, then its steps), a blank line between them; a scramble with
   no committed step is only its scramble line. Checked in headless Chrome
   (390 px and 1180 px screenshots, clipboard text captured).

**Thirty-first pass (2026-10-10).** Same user tasks as the thirtieth
(speed with optimality kept, ~10 s per step; the two rules -- no rotation
inside a first step, look-ahead depth 1-3 -- were already in and verified:
tree clean, every suite passing, one commit not yet pushed).

**Result of the pass** (browser, headless Chrome, this 2-core machine, 8
random-state scrambles x 4 steps, top row clicked as soon as the rows are
final): default settings (cross only) first steps mean 3.0 s (max 4.1),
later steps mean 20.4 -> 8.1 s (max 103 -> 26.3 s; the first pair after the
cross 6.9-26.3 s, every later pair <= 12.9 s); xcross + xxcross first steps
mean 6.5 -> 5.6 s (max 10.3 -> 8.5), later mean 2.2 s (max 6.8). Every
change kept the result lists identical (md5).

1. **Default settings were the slow case.** With the configuration page's
   defaults (white, cross only) the first pair after a plain cross took
   10-103 s in the browser (8 random-state scrambles, `bench.js`-style CDP
   run: later steps mean 20.4 s): four single-pair calls of 28k-187k
   solutions (<= 10 turns) whose type-wide 300th best is ~7 TPP behind the
   best, so about half the solutions must be walked even with perfect
   limits. Chrome ranks as fast as Node (same call 7.0 vs 7.1 s): the loss
   was scheduling.
2. **Live limits** (`liveHooks`, `topSpellingsLive`, `TopViews.snapshot` /
   `tighten`): a pool job pauses about every 100 ms (enumerate is a
   generator; the sync path is unchanged), posts its kept candidates (key,
   TPP, views) and takes back, per view, the N-th best of its type among
   finished calls, every running job (each key once) and the seeds. The
   jobs of a type prune like one job. Brute-force test with two jobs.
3. **Chunks wait for every big call's seeds** of their type (`seedReady`;
   quick jobs): a call ranked before the others' engine calls finished only
   knew its own N-th best (the first of four calls walked 73% of its
   solutions, ~45% with the type's limit). A call's own seeds now count in
   its limits too (they were left out). Seed jobs may share a busy worker.
4. **Multislot engine calls start after the single-pair calls are ranked**
   (later steps, no time limit): the engine worker no longer takes a core
   from the rows being waited for. Only start order changes.
5. Results identical (md5 of whole lists, Node pools, 5 scrambles x 2-3
   steps, both settings). Browser, default settings, 8 scrambles x 4
   steps: later steps mean 20.4 -> 10.1 s, max 103 -> 30.3 s; first steps
   unchanged (2.6-6.7 s, one 9.9 s). Node pools, first pair after a cross:
   26.2 -> 17.7, 26.7 -> 20.3, 12.0 -> 9.5 s; third steps 8.6 -> 4.9 s.
   Tried and dropped: two jobs per worker (interleaved at pauses: slower),
   no in-chunk seeding when limits are known (noise), full seed jobs (every
   spelling of the 4N best-estimated solutions: their N-th best is exactly
   the final one, 22.556 vs 22.853, yet no faster -- live limits already
   converge), two engine workers (rows final unchanged; only the hidden
   multislot tail is shorter), three ranking workers on this 2-core/4-thread
   machine (no gain).
6. **Per-solution preparation** (every engine solution: luck replay and
   pair-choice / planning features, ~20% of a call): solved flags computed
   once per solution (were four times), no per-piece masks for claimed
   pairs (a pair's mask is its corner mask plus its edge mask), features
   with char-code tables (identical on 760k real cube states, ~2x faster),
   replay from the token ids (no second parse). A search abandoned while its
   chunks wait for seeds no longer dispatches them. Rejected: incremental
   replay along shared prefixes (engine order shares 7% of moves; sorting
   first saves ~2%), skipping rotation options in `boundTable` rows when a
   frame is already below any rotation's least cost (rarely true; no gain),
   Float32 LM tables (no gain: rows are instruction-bound, ~4.3 us each).
   Browser, default settings, same 8 scrambles: later steps mean 9.3 s
   (first pairs 8.8-33.9 s, the rest 1.9-11.4 s), first steps 2.6-5.1 s.
7. **Five-flag bound table** (`FLAGS` 5, `wideLanding`; boundTable,
   forwardStep, walks): the cheap table now follows a wide turn exactly for
   two tokens -- flag 4 "the last token is the wide turn of move i-1 that
   lands in frame d" (one per move and frame, so its token is known) and
   flag 3 "a plain token after it". The slack measured below was the bound
   using wide turns to forget the context. Big later-step call (187k):
   solutions walked 136k -> 34k (no limits; 83k -> 13k with the type's
   limit), walk nodes 12.6M -> 2.6M, rows 1.37x dearer each. Results
   identical (md5 of lists on 5 scrambles x 2-3 steps, both settings,
   identical exactly-scored spelling counts); brute force: 2.2M later-step
   and 15k first-step spellings, none below the bound; the tests (lower
   bound, MITM equal at every cut, best N = brute force) pass. Node pools:
   crosses 3.2 -> 2.4, 4.4 -> 3.3 s; xcross first steps 11.4 -> 10.0,
   8.2 -> 7.3 s; first pair after a cross -4%; whole later steps (with the
   hidden multislots) -5 to -13%.
8. **Browser deoptimisation loops** (found by profiling the page's workers
   over CDP and Chrome's `--js-flags=--trace-deopt[-verbose]`): one ranking
   job of a step often ran 3-9x longer than its same-size sibling (48 s vs
   5 s), different jobs in different runs. Two causes: (a) the search loops
   ran inside the `enumerateSteps` generator, whose optimised code V8 threw
   away at every live-limits yield (8,105 "exit from OSR'd inner loop"
   deopts in one step) -- the loops now run in plain functions a batch at a
   time (`prewalk`, `mainPass`) and the generator only yields between
   batches; (b) `boundTable` / `forwardStep` deopted thousands of times
   with "wrong map" at the move array (`face.length`, `face[i]`) -- every
   solution's moves are now an `Int8Array` (postProcessComplete). After:
   sibling jobs equal (7.3/7.1 s, 6.3/6.9 s), the scramble's first pair 41-99
   s -> 23-32 s in the same browser harness; results identical (md5).
   Also learned: headless Chrome numbers vary 2x with this machine's
   background load; `--disable-renderer-backgrounding` did not matter.
9. **Where the first pair after a cross still goes** (before item 7) (~24 s in Node pools,
   10-30 s in the browser; the type's limit is now the final one almost from
   the start, so this is the algorithm's own cost): per solution ~13 us of
   preparation (luck replay, look and plan features), ~1.5 cheap MITM rows,
   and for the ~45% whose bound fits, the rest of the table + a walk.
   Measured (`exp-slack`-style, 300 sampled walked solutions of the 187k
   call): the cheap bound is 43-79 units (median 63) below the solution's
   true best spelling, and none of them has a spelling inside the limit --
   almost all of it naturalness context the cheap table forgets after a
   wide/split token (real MCC minus least MCC only ~5). Exact-context tables
   at later steps (ideal limits, same call): walks 83k -> 3.4k, but 209k
   exact rows at ~50 us (mid-step rotation contexts and options are ~80% of
   a later-step row; root rows ~8 us): 8.4 -> 15.1 s. A relaxation that
   bounds the rotation token and the token after it by min-over-context
   would cut a row to ~20 us by count, about break-even; it needs < 16 us
   to pay. Rows cannot be shared across the step's calls (row 5: 362k
   distinct suffixes per call, 349k across all four).

**Thirtieth pass (2026-10-09).** User tasks: (1) search speed with the
optimality guarantee kept, ~10 s per step as the goal; (2) a first step
never rotates inside its alg (professionals' habit; wide moves and
side-cross inspections stay); (3) look-ahead depths 4 and 5 removed. The
tree was clean and every fast suite passed at the start.

1. **No mid-step rotation at the first step** (README "Ranking",
   "Complete search"): the grammar, both bound tables and the walks leave
   them out at the root; the old capped root engine calls get no y/x and
   post-processing drops a first-step candidate that rotates. Pro first
   steps in the complete search's space: reco.nz 66.0% -> 59.9% (12% of
   them rotate inside the alg; `complete-coverage.js` counts them),
   pro_references unchanged (11/19). Root ranking CPU on the hardest
   scramble 32 s -> 14 s from this alone.
2. **Look-ahead** depth 1-3 only (`LOOKAHEAD_MAX_DEPTH` 3; a stored 4/5
   is clamped).
3. **Exact-context bound** ("Complete search" below): measured, the old
   bound lost ~25 units per solution to the trigram context it forgot
   after a wide or split token (MCC only ~4). `exactTable` keeps the last
   two written tokens; first-step calls that solve a pair use it (walk
   nodes ~10x fewer). The first-token tier is gone (in Chrome its call
   ran 3-4x slower than in Node: one cross chunk took 10-16 s).
4. **Later steps**: the multislot engine call (two pairs, up to 12 turns;
   warm 1.2-5 s each, up to three per step, one engine worker) ended most
   later steps (single pairs: 0.1-0.3 s). Now split by first move
   (`splitByFirstMove`; identical sets on 24 real calls,
   `tools/split-check.js`; no extra cost on one worker), the page says
   when the shown rows are final (only hidden multislots left:
   `onlyMultislotPending`, the finished types trimmed to their best N),
   and a search nobody wants any more stops (memoSearch / engineCallMemo
   track interest; a stopped search is never reused). Replaced searches
   yield on the engine gate and the ranking pool.
5. Browser (headless Chrome, this 2-core machine, warm), scramble
   `R2 U2 L D' ...`: first step 14.1-14.8 s -> 6.2-6.6 s, second step's
   rows final 6.9-8.9 s -> 3.5-3.9 s; hardest known scramble
   `D R2 U' B2 ...` first step 25-35 s -> 9.6-11.8 s, second 5 -> 2-2.3 s;
   `F2 U2 B2 D ...` second step's rows final at 6.5-9.3 s (its multislots
   end at 16-18 s), the next step after an early click 2.3-2.5 s. Node
   (pools, quiet): hardest first step 24 s -> 10.0 s. Headless Chrome
   reports 2 threads here (2 ranking workers); a 4-thread report gets 3.

**Twenty-ninth pass (2026-10-09).** User tasks: (1) rankings had got much
worse with the complete search: retune on the professional solves only,
including how often each move type (wide moves etc.) is in the top result
vs the pro's step, and keep raising the top-10 rate; (2) make the searcher
significantly faster; (3) no UI/UX redesign yet. The tree was clean and
every fast suite passed at the start.

1. **Ranking** ("alg_speed tuning" below): pro steps are now ranked in the
   complete search's own list for their goal (`tune-alg-speed.js cpools`),
   the loss adds a move-type frequency gap, pair-choice weights are fitted
   with alg_speed, λ chosen by CV; the naturalness model now scores a later
   step's leading rotation. Pro steps in the top 10 of their goal's list:
   first steps 21% → 28.5%, later 91.4% → 93.8%, references 81.8% → 86.4%;
   first-step wide moves in the top result 54% → 44% (pros 46%), later
   steps' leading rotation 32% → 22% (pros 18%). The pro's pair choice
   (different goals, held-out solves) ranks first as often as before
   (first steps 22.7% → 28.0%, later 64.2% → 62.8%). Ceiling: 74% of the
   pro steps still outside the top 10 are longer than the app's top result
   (54-58% by 2+ turns): planning/findability, not execution speed.
2. **Speed** ("Complete search" and "Measurements" below; every change
   checked for identical result lists): cheaper bound tables, first-token
   rows at the root, meet-in-the-middle rows, seeding, tighter walks,
   planning features in one pass, and above all the worker pools (the page
   ranked on one worker; one call per worker; chunks ≤ workers with shared
   seed limits, limits refreshed at dispatch); later steps start their
   single-pair engine calls first (multislots are hidden by default), and
   the top N is chosen in a strict (TPP, key) order so results do not
   depend on call finishing order. Browser (headless Chrome, this 2-core
   machine, warm, quiet): scramble `R2 U2 L D' ...` first step 58 s →
   13-15 s, second 44 s → 6-9 s (rows shown final ~4 s); the hardest known
   scramble's first step ~25-30 s (Node 24 s).
