# Score-driven search: plan (2026-11-29)

One search that ranks as it goes, so every algorithm it outputs is already a
good one, in order from best to worst. It replaces "enumerate by length in a
set of move sets, then score and throw almost everything away".

## Developer's answers (the brief)

- **Exactness:** the best alg must be guaranteed. The ranking can be tuned
  afterwards: the bar is that the tuned top 5 sit inside the function's top 10.
- **Moves:** every face turn, wide turn (r u f d l b) and slice (M E S), plus
  x/y/z rotations inside the alg. One search, with no move-set families.
- **Targets:** all three. The offline LL generator, live in the browser per
  case, and the website's F2L step search.
- **Output:** everything within a margin of the case's best, best first.

**Follow-up (2026-11-29):** matching the current site 100% is not a goal
(neither the site nor the pros are perfect at finding the best alg). Top 20
per case is more than anyone needs. Small devices may compromise; locally the
results must be the best possible.

## What is there now (read 2026-11-29)

- `tools/llgen/llgen.cpp` runs IDA* by **length**, once per move set (16 sets,
  e.g. RU, RUF, RUFr, RUMr). For each set it lists everything up to 1-3 moves
  past that set's shortest solution, capped at 20k solutions and 1.5e8 nodes.
  It never plays two tokens of one axis in a row, so `R L`, `M' R` and
  `r R'` are never generated.
- `ll-build.js` then scores every solution with `AlgSets.llScore`, keeps 12,
  and discards the rest.
- `llScore` = MCC (`algSpeed`, ignoreauf) + move penalties (D 1.75, F 2.25,
  B 3.5, u/d/f/b 3.5, slices 3.5) + 2.5 per L/l + 1 per turn + 1.5 for a lead
  rotation (wrapped `x ... x'` = regrip) + 1.25 x trigram surprise (per-set
  model, leave-case-out).
- The search is split into move sets only because pruning tables count
  moves. Tables built over all moves were 25-50x weaker. Two things are
  lost as a result: algs that mix families, and algs that are long but fast.
- A bit-exact C++ MCC already exists: `_local/solver_function/solver.cpp`,
  `mccTest` / `algSpeed` / `mccMinimum`. So do the V8 log2 port and the
  trigram tables.

## The crux (measured)

The best kept alg per case scores a median of **5.4 units per turn** (OLL
5.37, PLL 4.77, ZBLL 5.48, COLL 5.73; minimum 3.5). The cheapest a single
R or U turn can ever cost is about **1.8** (1 per turn + 0.836 MCC + about 0
bits). A bound priced at per-token floors would sit about 3x below the real
score. The search would then reach almost as deep as having no score bound
at all, which is why "speed pruning inside the face DFS" was measured useless
in the C++ rewrite (it only cut with 0-3 moves left). The whole project
depends on a tighter cost-to-go. It is measured first (phase 2), with a
go/no-go before anything is built on it.

Most of the gap is naturalness bits and MCC regrips, both of which depend on
context. Prior F2L work found the same thing: the MCC slack was 2.5-4 units
against about 27-31 from lost trigram context (`exact_context_bound`).

## Design

### 1. The score, computed incrementally (`ScoreState`, C++)

- **MCC automaton.** `mccTest`'s loop body becomes `step(state, token)`. The
  state holds the round's live grip simulations (up to 9), their fingers and
  speeds, and the U/D-pair carry. When every simulation fails, the regrip
  starts are rebuilt exactly as `algSpeed` does. The leaf value must be
  bit-equal to `algSpeed`.
  - Prefix floor = the minimum current speed over the live simulations (the
    chosen one is always the longest-running, so it is still alive), minus
    the U/D allowance, minus 0.05 for rounding.
  - An unexecutable prefix (`j == -2`, NaN) is cut on the spot. Today it is
    found and then discarded.
- **Additive terms, exact per token:** penalties, per-turn cost, left hand,
  and trigram bits (state = last two tokens, plus `</s>` at the end).
- **Rotation rules** (`rotationFrame`) become root variants:
  - no lead rotation;
  - lead rotation rho (+1.5), with rho^-1 forced as the last token;
  - in goal-0 sets, a free final rotation.
- **Pre-AUF:** the 4 starts and the "never start or end on U" rule, as now.

### 2. Cost-to-go bounds (all admissible; the search uses the max)

1. **Cost pattern databases.** The same three coordinates as llgen (8 corners
   88M, edge halves 42.6M each). The table is built by Dijkstra over all 54
   tokens, each priced at its context-free floor (turn + penalty + left + MCC
   floor + lambda x min bits), from every goal state in every reachable final
   frame. Stored as bytes in 0.25-unit steps, floored. That is ~173 MB per
   goal, built once and cached like llgen's tables. Expensive tokens (B,
   slices, rotations, L) stop looking like shortcuts, so this table is the
   one that makes "all moves at once" possible at all.
2. **Last-token classes.** Each table is indexed by (coordinate x class of
   the last token), with K classes of about 4-8 (R-like, U-like, F, D, L,
   slice, wide, rotation). Transition floors are then bigram-aware. Memory
   grows K-fold, so it may be done for the corner table only.
3. **LM length floor.** N(ctx, k) = the least bits of any k-token
   continuation from LM context ctx (a DP over the trigram; 55^2 x 30
   entries). Combined with a length lower bound from length tables, this
   prices the naturalness that bound 1 cannot see.
4. **Backward table near the goal.** Every state within cost B_back of a goal,
   with its exact floor, kept in a hash. It is close to perfect for the last
   5-6 moves, where most search nodes are.

### 3. Search

- **Bound** = (1 + m) x S\*. S\* starts as the best score among the known
  algs (community and old generated lists, re-scored). A better alg found
  during the search only lowers the bound, so the result stays exact.
- **IDA\* on score, in bands of about 2 units.** The first finished band
  proves the best alg (the guarantee), and each band is printed sorted. The
  output therefore really is best to worst and starts almost at once.
- **Move rules:**
  - Never the same layer twice in a row (R R2 is one move).
  - Same-axis different-layer turns are allowed in both orders, because the
    MCC differs between them.
  - Equivalent spellings (r vs L x) stay separate algs with their own
    scores; the cost bound limits how many there are.
  - Output deduplication: the same body from two pre-AUFs keeps the better
    one.
- **Parallel:** split by the first one or two tokens across threads.

### 4. Targets

- **Offline (first).** `tools/llsearch/` (C++) replaces `ll-gen.js run`
  (no PLAN, no move sets, no slack). `ll-build.js` keeps scoring in JS as the
  verifier: every output is re-scored and must equal the C++ score bit for
  bit. Community algs, awkward rules and pins stay as they are. Full lists
  stay in `llgen-work`, and what ships to the site is decided later.
- **Browser.** The same core compiled to WASM in `solver_function`
  (self-contained). Tables are built in the browser at first use and cached
  in IndexedDB, as the engine does now, or a smaller browser tier is used
  (4-bit tables in coarser steps, or fewer tables). Target: about 1 s per
  case.
- **F2L.** The same engine with a pair-solved goal and the step cost
  (`stepsPathCost`). The look and plan terms are added at the leaf, using
  their least possible value as the floor, because some weights are
  negative. It replaces face-turn engine + spelling search and the 10/12
  length caps.
  - This changes results against the website reference on purpose. The check
    becomes "every old top-N alg is still found with the same score, and
    nothing is worse".

### 5. Calibrating the margin m

Per case, compare llScore(community favourite) and llScore(pro-executed algs)
with the best score found, and pick the m that covers about 99% of them.
That is the room the later ranking tuning needs for "tuned top 5 inside the
top 10".

## Verification

- MCC automaton == `algSpeed` bit for bit on 10M random token strings
  (rotations and NaN cases included), and prefix floor <= final for every
  prefix.
- C++ score == `llScore` (JS) on all 3,045 community algs plus random ones.
- Bounds are admissible: brute force on random states near the goal (an
  exact search over the full state).
- Completeness on sampled cases of every set: every alg in the old lists
  (all move sets, within slack) that scores within the bound appears in the
  new list, and the new best is never worse. Plus a brute-force exactness
  test with a tiny bound.
- Every output alg is replayed on the facelet cube (ll-build already does
  this), with physical spot checks in `magiccube`.

## Phases

| # | work | done when |
|---|---|---|
| 0 | Harness: old lists + timings per case, margin calibration | baselines saved; m chosen |
| 1 | `ScoreState` (MCC automaton, penalties, LM, rotation variants) | bit-equal fuzz passes |
| 2 | **Bound spike**: bounds 1-4 on ~20 cases (T, Aa, E, Sune, H, ZBLL/OLS samples); h(root)/best and nodes per variant | **go/no-go**: T perm's best over all 54 tokens proven in < 10 s on one native thread, else more bound work before phase 3 |
| 3 | Full search + offline driver; PLL, OLL, then ZBLL, 1LLL, OLS, ZBLS | completeness checks pass; set runtimes vs old (OLL 15 min, PLL 32, ZBLL ~2 h) |
| 4 | WASM, in-browser per case | ~1 s per case in headless Chrome, tables cached |
| 5 | F2L steps | old-top-N superset check on the reference scenarios |

## Risks

- **Weak bounds** (above). If phase 2 fails, the fallback is to keep exactness
  but restrict mid-alg rotations to one per alg, or search with K classes
  plus a backward table only for LL. That fallback would be agreed with the
  developer, not decided alone.
- **Output size.** Everything within the margin over all spellings may be
  10^4-10^5 algs a case. Full lists stay offline, and the site gets a cut.
- **Browser memory.** 173 MB of tables per goal is too heavy for a phone.
  Phase 4 measures the smaller tier.

## Status (2026-11-29, phases 0-2)

Built: `tools/llsearch/llsearch.cpp` (+ `mcc.h`, the MCC copied from
solver_function with a look-ahead parameter) driven by `tools/ll-search.js`
(`build | score | fuzz | trace | case`).

- **Score:** the C++ llScore is bit-equal to `AlgSets.llScore` on ~2,000 algs in
  each of OLL, PLL, COLL, ZBLL, ZBLS, OLS, 1LLL (community + random, rotations
  and leads included).
- **Floors:** the prefix floor (two readings: no lead / lead + closing), the
  per-token floors and the ending floors never exceed the exact score: fuzz,
  ~2M prefixes per set, 0 violations. The incremental floors equal the
  from-scratch reference (CHECKINC, 0 of 425k differ).
- **Ending tables** (the bound that makes it work): all endings whose floor is
  <= C walked back from the goal, exact naturalness inside the ending, under
  the set's floor model (entry-wise least of every case model). A state no
  natural ending reaches costs > C. Few endings (PLL: C 25 -> 25k, 30 -> 162k,
  40 -> 6.8M). T perm's root bound: 12.75 with per-move floors only, 38.5 at C 40.
- **T perm (all 54 tokens):** the standard alg (58.94) proven the best; the
  second-best alg scores above 65.5.
- **Measured and dropped:** revisiting positions (Dijkstra-style merging) is only
  ~1.5x by position, ~1.0x by position + last two tokens, so not worth it. Pathmax
  doesn't help a depth-first search that has already checked the parent.
- **Traps found:**
  1. In goal-0 sets llScore drops trailing rotations. A floor that skipped
     tip rotations let `x y x y ...` chains through at floor 0, which was
     nearly all of the work. Fix: never end on a droppable rotation
     (lossless: the alg without it scores the same and solves).
  2. In F2L-solved sets a leading y is an AUF of the same alg, plus a cost.
     Those branches are skipped (YSYM).

## Status (2026-11-30): the whole database, and scoring in context

- **Batch over every set** (`node tools/ll-search.js run <set>`, then
  `ll-build.js build <set>`): per-case time limits PLL 120 s, OLL 90 s, COLL and
  ZBLS 45 s, ZBLL 45 s, OLS 10 s, 1LLL 15 s. Seeded with the database's best.
  Smart cutoff: bands of 2 until the first alg (the proven best), then one pass
  to best + margin (PLL/OLL 24, others 16), at most 20 kept; a case stops early
  when nothing more is within the margin.
  - PLL: best proven in 20 of 21 (V found at 86.8, not proven in 120 s).
  - OLL: 48 of 57 complete to the margin, the rest best proven.
  - COLL: best proven in 306 of 329. ZBLS: 296 of 302 complete.
- **Bug fixed (935095c):** goal states in the sets that finish the cube were
  "rotate, then turn the spatial U layer"; after an x or z that is not the last
  layer. 594 ZBLL algs were wrong (ll-build's replay dropped them all) and the
  ending tables missed real goals. Now AUF-then-rotation; the driver replays
  every alg and prints `REPLAY FAILED`. PLL and ZBLL were searched again.
- **Scoring in context (`tools/ll-context.js`, developer's idea):** an alg is
  ranked by what it costs inside a solve: after every case of the previous step
  (weighted by probability, each with its current first alg) and each of the 4
  AUFs the cube can arrive in, `llScore(prev + AUF + alg) - llScore(prev)`.
  Previous steps: PLL after OLL; OLL, COLL, OLS and ZBLS after an F2L pair
  (ZBLS's plain F2L cases). ZBLL (and 1LLL with it) stays ranked alone: in
  context the pros' ZBLLs ranked a little lower (first 39.0% -> 36.0%). The junction: the recognition pause allows a free
  regrip (speed = the cheaper of going straight on and a fresh start), no turn
  merging across it, a trailing y of the previous alg dropped (it is an AUF). A
  rotation that opens the alg is a real rotation (alone, `z ... z'` was a 1.5
  regrip). Checked on reco.nz pro solves (how often the pro's alg ranks first):

  | set | alone | in context | top 3 alone | top 3 in context |
  |---|---|---|---|---|
  | PLL (7,438 steps) | 27.9% | 36.9% | 40.6% | 53.1% |
  | OLL (6,040) | 54.8% | 56.1% | 74.8% | 72.6% |
  | COLL (225) | 45.8% | 47.6% | 69.8% | 68.0% |
  | ZBLS (62) | 29.0% | 37.1% | 38.7% | 46.8% |
  | ZBLL (1,493; not used) | 39.0% | 36.0% | 70.6% | 70.3% |

  Going straight on (no pause) made OLL worse (48%); merging turns across the
  junction (R' + R' = R2) favoured algs that start with R (OLL 50%). Trap: a
  previous alg's lead rotation must never pair with the current alg's last
  rotation as one wrap (`y' R' U2 R` + `... y` read as a 1.5 regrip).
  `ll-build` scores the best 30 alone (OLS 20) plus every community alg in
  context; `LL_NO_CONTEXT=1` builds with the old score.
