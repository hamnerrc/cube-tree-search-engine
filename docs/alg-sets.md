# Algorithm sets: how they are built and ranked

Moved word for word from PROJECT_STATUS.md (2026-12-22).

## Algorithm sets

README "Algorithm sets" is the spec. Thirty-seventh pass.

**Cases.** `AlgSets.enumerateCases(set)` builds every state the set allows
(last layer: 24 x 27 x 24 x 8 / 2 states; ZBLS: the FR pair anywhere in
the U layer or its slot x every edge flip; OLS: X * (R U R') and
X * (R U' R') for every LL orientation X) and groups them by the set's key
under pre-AUF (s * U^a) and post-AUF (U^b * s). Counts: OLL 57, PLL 21,
COLL 42, ZBLL 472, OLS 432 (VLS 216 + HLS 216), ZBLS 302 (305 minus the
3 "pair solved, only edges flipped" classes the standard count leaves
out). Names: SpeedCubeDB's (OLL n, PLL letters, COLL "AS 1", "ZBLL T 12",
WV/VLS n, SV n); ours for the rest: COLL "O adjacent / O diagonal", HLS
28-216 grouped by flipped edges like VLS, ZBLS "F2L n · flip UF UB" (the
pair placement named by SpeedCubeDB's F2L page, the flipped U-layer edges
in that orientation). Cases are listed in the database's order.

**Cubie model.** Read off facelet-cube.js: positions' facelets checked to
sit on their faces, round trips with every token kind, composition ==
replay. llgen.cpp works in the solver's view of the cube (pieces by
colour, fixed positions, centres tracked as a frame); its relation to the
centre-relative state is `human = rot * state` (rot first: 300/300 random
algs; the other order 9/300). A leading y on a last-layer case equals a U
turn (F2L symmetric), so database "y A" is stored as pre-AUF U, then A
(checked on every case). Mirror: the facelet reflection from the position
names, each token's mirror found on the cube (`mirrorAlg("R U R' U'")` =
`L' U' L U`); left-slot last pairs use mirrored ZBLS/OLS algs.

**Generation** (`tools/ll-gen.js run <set>`). For each case, the four
pre-AUF starts; for each move set of the set's plan, IDA* to the shortest
solution in that set, then every solution up to `slack` moves longer
(never starting or ending with U; U stays on top at the end). Pruning:
three pattern databases (8 corners 88M, two halves of the edges 42.6M
each) built by BFS **in the move set itself** from every goal state in
every final frame the set can reach (the full-cube tables were 25-50x
weaker: T perm RUD 6.9M nodes -> 281k). Tables ~86 MB per move set and
goal, cached on disk. A first attempt searched the normalised cube with
all 27 face/slice turns: fast near the optimum, but optimal algs are far
from human ones (T perm 10 HTM vs the 14-move standard; ZBLL optimum + 1:
96 solutions), so it was replaced. Plans (move set, slack): OLL RUF 3,
RUFr 3, RUFl 2, LUF 3, LUFl 2, RUD/RUL/RUFMr/RUFSf/RUFD 2; PLL RU 3, RUF,
RUD, RUL, RUFD, RUFr, RUDr, RUMr 2, RUFL, RUB 1; COLL similar; ZBLL RU 3,
RUD/RUL 2, RUF/RUFD/RUFr/RUDr/RUMr 1; OLS and ZBLS RUF/RUD/RUL/RUFr 2, the
rest 1. R, U and D never flip an edge, so in RUD/RUL only the 54
oriented-edge OLS cases are solvable (the tables say so at once).

**Ranking** (`AlgSets.llScore`). The step ranking's formula without the
AUFs, constants fitted for the last layer on SpeedCubeDB's votes (two
folds of cases; agreement on pairs whose votes differ clearly, by 2+ and
25%+, / the top-voted alg ranked first):

| score | pairs | top-voted first |
|---|---|---|
| move count (STM) | 52.8% | 16.4% |
| MCC alone | 63.0 | 40.4 |
| the F2L step ranking as is (MCC + penalties + F2L naturalness) | 68.8 | 48.7 |
| + 3 per left-hand turn | 72.6 | 54.5 |
| last-layer naturalness model (leave-one-case-out), left 2 | 77.2 | 61.0 |
| **used**: + last-layer move penalties (D 1.75, F 2.25, B 3.5, r/l 0, u/d/f/b 3.5, slices 3.5), naturalness 1.25, left 2.5 | **79.4** | **63.4** |

Folds of the used constants: 80.0 / 65.6 and 78.7 / 61.0; each fold's own
coordinate fit agreed on no r/l penalty, D about 2 and naturalness
1.25-1.5. Rejected: per-move terms on top of the F2L naturalness (did not
hold across folds), a lower slice penalty (on the 335 pairs of a slice alg
and a face-turn alg the votes favour face turns: 74.3% at 0, 75.8% at
3.5), a cheaper rotation (no effect on any pair). The naturalness model is
a trigram over the 2,986 verified community algs; a case is always ranked
with a model that leaves its own algs out (`ll-build.js llModel`), so its
community algs get no in-sample advantage over generated ones. The F2L
model had priced slice PLLs far down (M2 U M2 U2 M2 U M2: +88 from
naturalness vs 18 from MCC). What the votes cannot judge: a generated alg
against a community one (generated algs have no votes); the A perms' x
algs rank ~14th behind RU+D algs. Every list keeps the community's algs
(up to 4) and the pages show the community favourite next to the fastest.

**Build** (`tools/ll-build.js build`): community algs (notation
normalised, adjacent turns of one layer merged -- a few entries carry
"U' U" -- pre-AUF found by replay) and every raw generated solution are
replayed on the case; kept: the 12 best by llScore plus the community's
algs with a vote (up to 4), nothing scoring above 2.5x the case's best
unless voted for (a 20-move joke entry sat in WV 18), with pre/post-AUF,
score (never shown), source and votes. A body that appears twice keeps
the higher vote count.

**Generator runs** (this machine, 2 cores): OLL 15 min, PLL 32, COLL 8,
OLS ~25, ZBLS 9, ZBLL ~2 h (four processes at the end). Lessons: the
driver now treats a killed llgen as a failure (one OLS pass lost 180 cases
silently), resumes (finished move-set results are kept), and
`LLGEN_BIN`/`LLGEN_NODES` override the binary and node cap. llgen.cpp:
the active move set's move tables side by side and the three pruning
tables checked one at a time cut ~26% (identical output on a battery). Would
a deeper search pay? On 16 ZBLL cases spread over the set, one more move
of slack in RUF, RUD, RUL or RUFD (5-140 s each) gave 3,221 new candidates
and changed the first alg once (L 17, by 1.8 units): the plans' depth is
not what limits the lists.

**The sets as built** (every alg replayed with its AUFs in
test/alg-sets.test.js; "generated first": a generated alg ranks above all
of the case's community algs; STM without AUFs):

| set | cases | algs kept | generated alg first (cases with community algs) | cases with generated algs only | STM of the first alg | STM of the community favourite |
|---|---|---|---|---|---|---|
| OLL | 57 | 737 | 14 of 57 | 0 | 10.1 | 9.7 |
| PLL | 21 | 291 | 13 of 21 | 0 | 15.4 | 13.2 |
| COLL | 42 | 518 | 6 of 40 | 2 | 11.5 | 11.2 |
| ZBLL | 472 | 5869 | 82 of 472 | 0 | 14.7 | 14.5 |
| OLS | 432 | 5008 | 71 of 242 | 190 | 10.9 | 9.7 |
| ZBLS | 302 | 3470 | - | 302 | 9.2 | - |

Data: 1.5 MB in all (197 KB gzipped; ZBLL 606 KB). Browser-checked
(headless Chrome): every tab, name search ("t perm", "sune", "oll 2",
"zbll as 3", "vls uf", "f2l 5"), move autocomplete and "this alg solves",
deep links, phone width, paper and violet themes; the solving screen in
each method (oll 27 -> pll t; "zbll s 34" with the two-look alternative;
"coll s 5"), the OLS pick at a Winter Variation last pair.

**Thirty-eighth pass (2026-10-13)**: full OLS, more sources, per-set pro
models, awkward flags (README "Algorithm sets"; details in "Where we left
off"). Generator: OLS beyond VLS/HLS uses `PLAN_REST` (one move less of
slack in RUFr, RUFD, RUDr, RUFSf, RUFL; RUD/RUL cost nothing where they
cannot orient the edges): 8,054 cases in ~4.5 h on four processes; llgen's
table cache now writes through a per-process temp file (parallel runs).
Every OLS case has algs (first alg median 12 STM, max 16).

| set | cases | algs kept | generated first (cases with community algs) | community algs none | awkward (flagged) | STM first alg | STM community favourite |
|---|---|---|---|---|---|---|---|
| OLL | 57 | 735 | 6 of 57 | 0 | 101 | 9.9 | 9.7 |
| PLL | 21 | 283 | 11 of 21 | 0 | 45 | 15.4 | 13.2 |
| COLL | 42 | 518 | 4 of 40 | 2 | 35 | 11.6 | 11.3 |
| ZBLL | 472 | 5,861 | 75 of 472 | 0 | 385 | 14.7 | 14.5 |
| OLS | 8,054 | 64,787 | 80 of 248 | 7,806 | 7,916 | 12.0 | 9.8 |
| ZBLS | 302 | 3,456 | 120 of 294 | 8 | 365 | 9.2 | 9.2 |

Data: `ols.json` 488 KB, `ols-more.json` 6.0 MB (773 KB gzipped, only
loaded on demand), `sources.json` 807 KB, `pro_ll.json` 1.7 MB (tools only).
