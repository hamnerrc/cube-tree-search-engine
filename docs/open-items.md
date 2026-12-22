# Open items and the final-audit list, in full

Moved word for word from PROJECT_STATUS.md (2026-12-22). PROJECT_STATUS.md has the short list.

### For the final audit (next session)

What this pass added, to test on a real device (timings here understate an
iPad; the generator shared the CPU for most of the browser checks):

- **Solution bar**: tab, delete, tab on a finished step (one comment, then
  the newline); the last pair and the last LL line without a newline; a PLL
  typed without its AUF + tab; the LL ghost starting on a new line.
- **Cube**: the glide everywhere (typing, tab, caret moves, hovering picks,
  scrub bar, |< >|, critique items); "animation off" still cuts by design.
- **Look-ahead** at depth 2/3: the list should settle after the first three
  and keep re-ranking quietly; switch scrambles or type to see it yield.
- **Settings -> last slot**: each switch; WV/SV/VLS/HLS picks at a matching
  last pair; full OLS (loads ols-more.json); no last-two-pairs multislot
  while one is on (browser: 0 such results vs 517 with all off).
- **Algs page**: the new look in all four themes and on a phone; OLS
  tiers and pair pictures; "mark what I know" sweeps; ★ main in the dialog
  and as the tree-searcher's only pick; the known counts.
- **Tree-searcher**: two to four picks; "neither of these"; the critique's
  softer wording and the easter egg (take every step from its picks, then
  ask for a critique); captions per level and chattiness (onboarding).
- **Judgement calls** (developer's to confirm): WV = connected pair /
  R U' R' (from the SpeedCubeDB setups, matches jperm.net); the awkward
  thresholds; pooled pros for ZBLS and COLL; style weights (+1.2 / -0.6
  per move); "8,000+" in the onboarding caption; all new captions are
  drafts in `captions.js` (`settings.ls.*`, `algs.*`, `searcher.ll.*`,
  `critique.*` variants, `lastlayer.*`, `lastslot.*`, `chat.*`).
- Not reproduced: the "bright blue stickers" glitch (see item 7 above). If
  it shows again, a screenshot and which page/case would pin it down.

## Open

Done (developer, thirty-second pass): solver optimisation and speed
(searches far below the goals on an iPad Air 5), and the rankings. Items 1-4
and 6-8 below stay as the record of where those stood; no further work is
planned on them unless the developer asks.

0. **Visual redesign** -- DONE (thirty-fifth pass, from UI_references/).
   Waiting on the developer: captions.js copy, tree-searcher art, bracket
   thresholds.
00. **Alg sets** -- built (thirty-seventh pass); full OLS, more databases,
   per-set pro models, main/known algs and the algs page redesign in the
   thirty-eighth. OLS rankings wait for professional data (3 steps on
   reco.nz). For the developer's audit:
   the ranking of generated against community algs cannot be checked on
   votes (A perms: x R' U R' D2 R U' R' D2 R2 x' ranks ~14th behind RU+D
   algs; H and Z: RU algs ahead of the M-slice ones, which MCC itself
   rates faster -- the slice penalty, fitted on the votes, decides); the
   new captions (`algs.*`, `searcher.ll.*`, `reason.ll.*`, `critique.ll.*`,
   `info.lastlayer.*`) are drafts. Levers if wanted: more move sets or
   slack for ZBLL (RUF slack 1 found ~12 solutions per case), trailing
   rotations free after the last alg of a solve, a vote-weighted pick
   among near-equal algs. Not built (not asked): other sets (1LLL, OLLCP,
   EOLL, WV-only pages), a last-layer move in the F2L search itself.
1. **Speed** -- DONE (user goal, thirtieth/thirty-first pass: ~10 s per step,
   optimality kept). Browser, this 2-core machine: xcross + xxcross every
   step <= 8.5 s; default settings (cross only) first steps <= 4.1 s, later
   pairs <= 12.9 s, the first pair after the cross 6.9-26.3 s (the slow case
   left). That step: ~5-6 s of single-pair engine calls (one engine worker;
   two workers measured no gain in Node), then ranking ~420k solutions with
   the type's final limit almost from the start: per solution ~1.7 cheap
   MITM rows + ~0.8 forward rows (5 flags, ~5.9 / ~11 us), ~8 us of
   preparation; ~7% are walked. Next levers: preparation during the engine
   phase (seed jobs could prepare every solution of their call and hand the
   chunks typed arrays: ~10% of that step); the remaining bound slack is
   mostly mid-step rotations (no rotations: 6.6% -> 3.0% walked; walks are
   now cheap); the single-pair engine calls themselves (C++). Older levers: exact rows are still ~7 per root pair
   solution (an exact meet in the middle would share prefixes, but its
   forward memo is ~3 KB per prefix); per-solution work before ranking
   (luck check, pair-choice features: ~23 us x 65k crosses; engine order
   is DFS, so an incremental replay could share prefixes); the multislot
   engine search itself (now split and stoppable, but 1.2-5 s of engine
   time per call: a stronger admissible bound needs cross + two pieces,
   ~109 MB per table; a combined search of a step's 2-3 multislot goals
   from the one start state would share most of their trees -- engine C++
   work); small calls that must fill 300 results per view from a few
   solutions (~1 s each at the root).
2. **Ranking:** first steps' remaining misses are mostly longer pro steps
   (planning), not speed; later steps' rotation placement now matches pros
   closely (21.7% / 13.2% vs 18.4% / 16.9%).
3. **Search coverage:** 89.7% of pro later steps and 66% of first steps
   are in the complete search exactly as written; the rest are longer than
   the limits (single pair 10, first steps 9-11), use slices, or rotate
   twice mid-step.
4. **More tuning data:** more solvers from reco.nz (`node tools/reco.js
   fetch <raw.json> "Name"`, then `convert`, `corpus`, `cpools`, `fit`).
   The naturalness model is strongly solver-specific (an LM trained on
   another solver: mean log10 rank 0.62 → 0.77).
5. **Visual redesign**: done, see item 0.
6. **Pair planning:** checked (twenty-ninth pass) on 80 reco.nz solves the
   tuning pools did not use, the app's full search at every pro node (best
   5 per pair choice, re-scored offline): the pro's pair choice ranks first
   at 28.0% of first steps (22.7% with the weights from before the pass)
   and 62.8% of later steps (64.2%; MRR 0.788 vs 0.792). The open-back-
   slot weight on that data: later steps prefer 0.54-1.8 (66.4% first),
   first steps 2.5-3.5 (28%); overall MRR 0.671-0.678 for 1.5-2.5 (noise
   level), same-goal metrics flat over 1.5-2.5: kept at 2.54. Tool:
   `tools/pair-choice-pro.js collect|eval` (the app's search at every pro
   node, best 5 per pair choice with features, re-scored by any checkout;
   ~1 min per solve; data in scratch).
7. A later step searched as the first call of a fresh browser worker once
   showed fewer results than Node (tenth pass, never reproduced).
8. **Worst case** -- DONE (every option on): measured with
   `worst-case-bench.js --depth 1 --budget 0 --post 2 --workers 1`: all 6
   colours, xcross / xxcross / xxxcross, pseudo F2L, multislots, first
   step 44.4 s cold (thirty-first pass; 57.9 s in the twenty-ninth; prune
   tables built during it), warm searches worst 38.8 s, on this 2-core
   machine, inside the README's minute; look-ahead on top is not. The search time
   limit (`SolveSession.timeBudgetMs`) still exists for tools but is no
   longer on the configuration page and does not cut the complete
   search's ranking.
