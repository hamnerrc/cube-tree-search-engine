# cube⑂tree — Project Status

*Sections below last updated 2026-10-15 (fortieth pass); reorganised 2026-12-22.*

The working record: what exists, what is verified, what is open. The
product specification is [cube_tree_website/README.md](cube_tree_website/README.md);
where the two disagree about intended behaviour, the README wins. Older
pass-by-pass writeups (§4.1–§4.47) are in git: the "§4.x" references in code
comments point to `git show a89ec3d:PROJECT_STATUS.md`.

**Keep this file short.** It holds the current state only. When a pass is
finished, add its writeup to `docs/status-history.md` and replace (don't
extend) "Where we left off" here.

## Details, one topic per file

| File | Read it when |
|---|---|
| `docs/status-history.md` | you need why something was decided in passes 29-40 |
| `docs/alg-sets.md` | working on OLL/PLL/COLL/ZBLL/OLS/ZBLS/1LLL data or ranking |
| `docs/complete-search.md` | working on the step search or its speed |
| `docs/tuning.md` | changing alg_speed, pair choice or pair planning weights |
| `docs/measurements.md` | comparing speed or coverage with earlier numbers |
| `docs/open-items.md` | picking up an open item, or doing the final audit |
| `cube_tree_website/docs/score_search_plan.md` | working on the score-driven last-layer search |

## Where we left off

- Fortieth pass (2026-10-15): solving-screen UI rebuilt on designs from other
  sites. Restyled again on 2026-10-15/16 (see the README's design reviews).
- Since 2026-11-29: the score-driven last-layer search
  (`cube_tree_website/docs/score_search_plan.md`). Its algs replaced the lists
  set by set through 2026-12-02; `git log --oneline -30` has the order.

## Layout

```
cube_tree_website/          the site (GitHub Pages root)
  index.html, solver.html   sign-in + onboarding, the solving screen
  UI_references/            the developer's design references (blueprint; local only, git-ignored)
  js/profile.js             local profiles, per-profile keys, themes
  js/onboarding.js, js/skill-levels.js   onboarding, brackets, answers -> settings
  js/captions.js            every user-facing sentence (developer's copy)
  js/searchers.js             placeholder tree-searcher sprites (SEARCHER_SHEET hook)
  js/pixel-cube.js          pixel-art cube renderer + playback
  algs.html                 the alg sets page (OLL PLL COLL ZBLL OLS ZBLS)
  js/alg-sets.js            the sets: cubies, cases, recognition, mirror, llScore
  js/algs-ui.js, js/case-diagram.js   the algs page, pixel case pictures
  js/last-layer.js          the last layer on the solving screen: steps by replay, suggestions, critique
  data/ll/<set>.json        each set's cases and ranked algs (tools/ll-build.js)
  data/ll/scdb.json         SpeedCubeDB's algs, names and votes (tools/algdb.js)
  data/ll/sources.json      wiki, CubingApp, J Perm, ZBLS-sheet algs, verified (tools/alg-sources.js)
  data/ll/pro_ll.json       pros' LL/LS steps from reco.nz, verified (tools/ll-pros.js; tuning only)
  data/ll/ols-more.json     OLS beyond VLS/HLS (~7,600 cases, loaded on demand)
  js/solve-editor.js        solution bar: text -> steps by replay, prefix matches
  js/suggest.js             the tree-searcher's three picks and reasons
  js/critique.js            whole-solution critique
  js/script.js              DAG pruning, criteria, MCC algSpeed, stepPenalty, naturalness model
  js/pro-steps.js           generated: the naturalness model's professional corpus
  js/solver-bridge.js       SolveSession, searchCurrentNode, post-processing, look-ahead, export
  js/solver-ui.js           solving-screen DOM, worker pools, IndexedDB prune-table cache
  js/facelet-cube.js        facelet simulator (verified against magiccube), spellings
  js/facelet-flags.js       which pieces are solved (luck filter), pseudo masks, look/plan features
  js/spelling-search.js     complete search: every spelling of every face-turn solution, exact top N
  js/cross-optimization.js  first-step wide rewrites
  js/search-scheduler.js    one search at a time, active scramble first
  js/random-state-scramble.js, js/postprocess-worker.js
  crossSolver/, pseudoCrossSolver/   vendored or18 engines (GPL-3.0, patched; see THIRD_PARTY_NOTICES.md)
  data/f2l_nodes_and_edges.json      the DAG (tools/tree_gen.py)
  data/pro_references.txt   19 benchmark solves (coverage requirement)
  data/reco_solves.txt      934 reco.nz solves (tuning data)
  tools/                    dev tools (below); test/  tests
archived_attempts/          earlier ML attempts, not used by the site
```

## Tests

Fast suites (run before and after any change, from the repo root;
`test/pair-choice.test.js` is one of them):

```
python3 cube_tree_website/tools/test_tree_gen.py
for t in cube_tree_website/test/*.test.js; do node $t || echo FAIL $t; done
```

Alg sets: `alg-sets` (cubie model vs the facelet cube, the human view
llgen.cpp relies on, mirror, case counts, every SpeedCubeDB case mapped,
every alg in data/ll/*.json replayed with its AUFs, recognition of AUF
variants), `last-layer` (stages, steps by replay, labels, every
suggestion solves its cube, critique).

UI suites among them: `profile`, `onboarding` (brackets, captions, sprites),
`pixel-cube` (geometry vs MOVE_TABLE), `solve-editor` (segmentation vs the
pro segmenter), `suggest` (tree-searcher picks), `critique` (fake search).

`test/spelling-search.test.js` checks the complete search's branch and
bound against brute force (fast). Real-engine checks (slower; most set
small move limits with `test/fast-limits.js`): `test/complete-search-e2e.js`
(complete vs the old capped search, physical replay, timings;
`--multislot` as the app, `--no-old`), `test/pro-references-e2e.js` (pro solutions in
the search tree), `test/solver-bridge-e2e.js --pseudo --scrambles 2`
(full sessions, physical replay), `test/progressive-e2e.js`,
`search-options-e2e.js`, `lookahead-e2e.js`, `offload-e2e.js`,
`wide-moves-e2e.js`, `wide-spellings-e2e.js`, `cubedb-export-e2e.js`,
`corpus-candidates-e2e.js`, `pair-choice-e2e.js`,
`crossSolver/test/{dag-search,slot-mapping,color-orientation}.test.js`.
Browser: headless Chrome over CDP (`--headless=new --remote-debugging-port`,
Node's WebSocket), site served with `python3 -m http.server`.

Alg-set tools: `alg-sources.js fetch|parse <dir>` (the other databases,
by replay), `ll-pros.js extract <raw.json>...` (pros' steps), `ll-tune.js
eval|fit <set> [--solver Name|all]` (pro ranks, CV fits), `algdb.js fetch|parse` (SpeedCubeDB import), `ll-gen.js
build|run <set>|case <set> <i>` (the generator; work dir `$LLGEN_WORK`,
default `cube_tree_website/llgen-work/`, git-ignored: binary, ~2 GB of
pruning tables, raw solutions), `ll-build.js eval|build [sets]` (rank,
replay, write data/ll/; eval = agreement with the votes).

Tools: `split-check.js` (multislot split == the whole engine call),
`tune-alg-speed.js` (tuning, below), `pair-choice-pro.js` (pros'
pair choices under the real search), `pair-choice.js` (pair-choice
weights, below; `--model none+look+plan`), `continuity.js` (greedy solves:
rotations, slot order, planning on/off), `complete-coverage.js` (pro steps
in the complete search's space, no engine), `reco.js` (data),
`pro-ranking.js` (rank of the 19 reference steps in the app's real lists,
`--app`), `pro-references.js` (parser, segmenter), `pro-search.js`,
`worst-case-bench.js`, `engine-battery.js` (engine rebuilds must give
identical batteries), `node-engine-pool.js`, `node-postprocess-pool.js`,
`tree_gen.py`, `gen_facelet_fixture.py`.

## State of the product

Everything in the README is implemented, including the UI overhaul
(thirty-fifth pass; captions and tree-searcher art are placeholders for the
developer). Solver, rankings and speed are done (developer-confirmed on an
iPad Air 5, thirty-second pass).

- **Search loop:** DAG edges of the current node, deduplicated by target;
  later steps include every solved slot in their goal. Matched calls: the
  complete search (face turns only, uncapped, then spelling-search.js);
  pseudo calls via the pseudoCrossSolver (capped, aligned with
  `alignPseudoAlg`, old spelling path). Luck filter replays every solution
  on the facelet cube. `SolveSession.completeSearch = false` restores the
  old capped pro-move-set engine search (tools, comparisons).
- **Spellings:** one grammar (spelling-search.js) replaces inspection
  variants, rotation spellings, side-cross inspections, cross optimisation
  and wide spellings for matched calls; pseudo calls keep the old ones.
- **Solving screen:** solution bar (free entry, steps by replay, top 5 by
  prefix, Tab/comment completion), tree-searcher picks with reasons, critique,
  pixel cube with playback, settings drawer (look, filters, pair planning,
  look-ahead, search settings, scrambles, profile), copy / copy all / Cubedb,
  undo, reload persistence (rows and text), background searching with the
  active scramble first.
- **Alg sets:** OLL, PLL, COLL, ZBLL, OLS, ZBLS (see "Algorithm sets"):
  the algs page and the last layer / last slot on the solving screen.
- **Engines:** prune tables shared between workers and kept in IndexedDB per
  `ENGINE_VERSION`; the cross engine worker sends solutions in batches
  (`ENGINE_GLUE_VERSION`, its own URL parameter so the table cache stays).

## Traps (verified the hard way)

- Verify cube-state claims physically (facelet replay, cross-checked against
  `magiccube`); never hand-derive rotation algebra. A check that compares a
  candidate with its own claim cannot see a wrong-frame node.
- A whole-cube rotation goes through the engine's `rotation` option; the
  committed path goes in as `postAlg` with the `y2 y2` boundary
  (`POSTALG_BOUNDARY`), never pasted into the scramble.
- Engine slot indices: `0=BL, 1=BR, 2=FR, 3=FL`. Colour → rotation: white
  `z2`, yellow none (`COLOR_ROTATIONS`).
- Raw pseudo results are solved only up to a free trailing `D`; always
  `alignPseudoAlg`.
- The engine prunes moves that leave all goal pieces in place; `setNoopMoves`
  allows `U` turns. Adjacency pruning spans the postAlg boundary (hence
  `y2 y2`, not `y y'`).
- After any engine rebuild: compare `engine-battery.js` outputs, record the
  change in THIRD_PARTY_NOTICES.md, bump `ENGINE_VERSION` (browsers keep the
  cached .wasm). After any JS change tested in a browser: bump the `?v=`
  cache-buster in index.html / solver.html (not on
  `crossSolver/solver-helper.js`, which reads its own URL).
- Plain `<script>` files share one global scope: no duplicate top-level
  names (`test/browser-globals.test.js`).
- Search memo keys use the committed steps, not the joined path text (step
  penalties depend on step boundaries).
- Pro steps are in the LM corpus: never quote in-sample ranks of pro steps.
- `canonicalizeForEngine(rot, alg)` returns `{ rotation, moves }` as
  "rotation, then moves": the face turns are in the frame the alg ENDS in.
  The face turns in the starting frame are
  `relabelAlgForRotation(moves, inverseRotation(rotation))`.
- The complete search ignores `maxSolutions` for matched calls: a test that
  wants a quick search sets small limits (`test/fast-limits.js`).
- The browser engine worker used to post one message per solution; with
  hundreds of thousands per call that was most of a browser step (fixed:
  batches). Measure browser and Node on the same scramble before blaming
  the browser: scrambles differ by 3x.
- `pgrep -f "<script> data"` inside a wait loop matches the loop's own
  command line: wait on a PID or a file instead.
- zsh does not word-split `${X:+--flag $X}`: pass flags explicitly.
- The dev machine has 2 physical cores: timings are noisy; alternate A/B
  runs, kill leftover headless Chromes.
- Typed half turns `X2'` must reach the engine as `X2` (solve-editor.js
  normTok): a postAlg with `U2'` hung the next step's search.
- Headless Chrome caches solver.html and scripts even with new `?v=`:
  drive it with `Network.setCacheDisabled`.
- After rebuilding `data/ll/*.json`, bump `DATA_VERSION` in
  js/alg-sets.js (both pages fetch the sets with it as the cache-buster).
- Background generator runs: kill them by PID, never `pkill -f` a
  pattern (it took down another run's llgen), and check for orphaned
  `llgen` processes after an interrupted shell (one ran unseen for an
  hour, halving every timing).
- GitHub Pages: after `git push origin master:main`, check
  `api.github.com/repos/hamnerrc/cube-tree-search-engine/actions/runs` and
  compare live file hashes before judging live performance.

## Open

Speed, rankings and the visual redesign are done; nothing more is planned on
them unless the developer asks. Full text: `docs/open-items.md`.

- Waiting on the developer: captions.js copy, bracket thresholds, the
  judgement calls in the final-audit list.
- OLS rankings wait for professional data (3 steps on reco.nz).
- Slow case left: the first pair after the cross with default settings
  (6.9-26.3 s on a 2-core machine).
- Never reproduced: a fresh browser worker's first later-step search showing
  fewer results than Node; the "bright blue stickers" glitch.
