# Tuning: alg_speed, pair choice, pair planning

Moved word for word from PROJECT_STATUS.md (2026-12-22).

## alg_speed tuning

Cost of a path = MCC(path) + Σ stepPenalty(step) + pair_choice(cube left);
stepPenalty = weights × (`D`, `F`, `B`, wide `r/l`, wide `u/d/f`, slices,
mid-step `y`) + `natural` × algSurprise (Kneser-Ney trigram LM over move
tokens; corpus `HUMAN_F2L_ALGS` + `js/pro-steps.js`, left-right mirrored;
leading rotations dropped, mid-step rotations are tokens). Same function at
every step.

**Twenty-ninth pass: tuned on the complete search's own lists** (user:
rankings got far worse with the complete search; loss always on pro
solves, including how often each move type is in the top result vs the
pro's step). `tune-alg-speed.js cpools`: for every pro step, a SolveSession
at the pro's node runs the app's complete search restricted to the edge
solving the same physical pairs (best 300 of the default view, corpus
candidates included) and stores each alg with its pair-choice feature
vector (checked against the app's own TPP). The pro's step is ranked
against that list (censored at 301). Built with the naturalness model the
solve is scored with (out of fold). ~25 s per solve with both cores
(`--solves 150 --shard k/2`, ~1 h for 319 solves). Pools are scratch data.

Loss (`fit`): mean log10 rank of the pro steps + λ × move-type gap. The gap
compares, separately for first and later steps, the share of the app's top
results containing each move type (wide, wide r/l, wide u/d/f, slice, D, F,
B, L, half turn, mid-step y, mid-step x/z, leading rotation) with the
share of pro steps, Σ (a−b)² / (p(1−p) + 0.01), plus (turns gap / 2)². The
coordinate search only changes a value for a gain > 0.002 (`--min-gain`;
smaller gains were noise in weakly identified weights). Pair-choice weights
(look + planning) are fitted with alg_speed (`look_*`, `plan_*`).
`--fold k/K` holds out the training solvers' solves by hash (CV); `eval
--explain` splits pro-vs-top cost differences by component.

λ by 2-fold CV over both solvers' solves (held-out mean log10 rank of
Yiheng / Xuanyi / references; first-step move-type gap):

| λ | Yiheng | Xuanyi | refs | mean | gap |
|---|---|---|---|---|---|
| start | 0.651 | 0.789 | 0.549 | 0.663 | 0.81 |
| 0 | 0.578 | 0.750 | 0.526 | 0.618 | 1.05 |
| 0.05 | 0.581 | 0.767 | 0.543 | 0.630 | 0.74 |
| **0.1** | 0.587 | 0.760 | 0.524 | 0.624 | 0.66 |
| 0.2 | 0.615 | 0.784 | 0.519 | 0.639 | 0.58 |

Fit on all 300 reco.nz solves (both solvers), λ 0.1: rotation 6.86 → 4.8,
B 5 → 3.5, wideRL 1.15 → 2.3, wideUDFB 4.31 → 3.02, natural 0.84 → 1.68,
look trapped edge 0.2 → −0.8, plan open back slot 0.54 → 2.54 (everything
else unchanged; turns / mid-step x/z penalties offered, stayed 0).

| (pro step's rank in the app's list for its goal) | before | after |
|---|---|---|
| reco.nz, both solvers (fit), mean log10 rank | 0.694 | 0.646 |
| … first steps top 10 | 21.1% | 26.8% |
| … later steps top 10 | 91.4% | 92.4% |
| pro_references (held out), mean log10 rank | 0.521 | 0.454 |
| … top 10 (first steps) | 81.8% (42.1%) | 81.8% (42.1%) |

Move types, first steps (top result vs pros): wide 54% → 45% (pros 46%),
B 7% → 13% (16%), half turns 60% → 65% (74%). Later steps: the top result
started with a free y 32% (pros 18%) and rotated mid-step 9% (pros 17%):
the naturalness model dropped a leading rotation but charged a mid-step
one. **Fixed** (same pass): the LM scores a leading rotation like any token
(`naturalTokens`; the inspection is never part of a first step's alg). The
complete search's bound tables use `TRIL` at later steps (a start context
also covers a written y / y' / y2: least over the four) and the walk
scores the lead token. Pools rebuilt: later steps top 10 92.4% → 93.8%
(log rank 0.289 → 0.259), move-type gap 0.256 → 0.087 (leading rotation
21.7% vs 18.4%, mid-step y 13.2% vs 16.9%), first steps 26.8% → 28.5%,
references top 10 81.8% → 86.4% (log rank 0.454 → 0.458). A refit on the
new pools moved only the open-back-slot weight (2.54 → 3.54, +0.0035):
kept as is.

Where pro first steps lose (`--explain`, before the fit): naturalness +5.9
units vs the top result on average, MCC +2.7, the pair-choice bonuses for
crosses that happen to connect a pair +4.2 (pros do not plan that in
inspection).

Rejected: refitting the planning-off look weights (PAIR_CHOICE_LOOK) on pro
solves (objective −0.01, references top 10 83% → 79%); λ 0 (best ranks but
the move-type gap grows).

Earlier (capped pools, twenty-sixth pass): fit on Yiheng Wang only, the
`pools` command (pro's length + 2, ≤ 5,000 engine solutions, the old
spellings, 300 best + 700 sampled). Its table and method:
`git show 22e60f7:PROJECT_STATUS.md`.

To retune: `node tools/tune-alg-speed.js cpools --solves 150 --shard 0/2
--cache a.jsonl` (and 1/2 into b.jsonl), then `fit --cache a.jsonl,b.jsonl
--train "Yiheng Wang,Xuanyi Geng" --fit <keys> --lambda 0.1` and `eval`.
After changing the data, `node tools/tune-alg-speed.js corpus` regenerates
`js/pro-steps.js`. Rebuild the pools after changing the search or the
weights a lot (the lists are the best 300 under the weights they were
built with).

Rejected or not worth retrying:
- Pairwise speed comparisons by the developer (twenty-third to twenty-fifth
  passes): too few answers, a flat per-turn cost fitted on them made the top
  results less ergonomic. Removed.
- Negative per-move weights (made `U` padding cheaper); first-step-only
  values (the README requires one function for every step).

## Pair choice tuning

Model: `pair_choice` = Σ w_k × count_k over the unsolved pairs of the cube a
path leaves (`pairLookFeatures`: trapped corners, trapped edges, lone
pieces home, pairs with both pieces in U, connected pairs in U; unchanged by
y rotations, so every spelling of an alg shares it). Added to the path cost
once (not per step), 0 when F2L is solved.

Data (`pair-choice.js data`, ~1-2 min per scramble, 1,000 solutions per
call, white, xcross + xxcross, multislots): random-state solves; at every
step the 3 best candidates of each target node plus the top 10, each
labelled with its 2-step look-ahead TPP (a real search of its next step);
then one of the 3 best by label is committed. Data files are not in the
repo (scratch; regenerate with seeds 1-4, 50 scrambles each).

Fit (`fit`): listwise loss = expected label of the first-ranked candidate
under a softmax of the adjusted TPPs (temp 0.3), l2 0.002; 5-fold CV by
scramble. Metric: regret = label of the first-ranked candidate − best label.

| model (held out, 435 steps, 134 scrambles) | regret all | first steps | later steps |
|---|---|---|---|
| none (alg_speed alone) | 0.300 | 0.590 | 0.169 |
| solved-slot values only (y-invariant; frame-relative the same) | 0.297 | 0.592 | 0.164 |
| look features only (**app**) | 0.222 | 0.398 | 0.143 |
| look + y-invariant slot values | 0.209 | 0.384 | 0.130 |

Top-1 (the look-ahead's best candidate ranked first): 52.9% → 58.4%.

Solved-slot values ("back slots first") do not generalise: a step may start
with a free `y`, so which slots are open hardly predicts the next step's
cost. With look features they add noise-level gains and hurt the pro check
below at first steps (they push plain crosses down), so the app has only
the 5 weights: [0.54, 0.78, 0.45, -1.43, -5.66]. Unregularised fits blow up
(connected −12, slot values ±8) for little gain.

Independent checks (no pro data in the fit):
- `pair-choice.js pro` / `proeval` (134 Xuanyi Geng solves, 357 steps): the
  pro's pair choice (which physical pairs a step solves) ranked first among
  the app's choices: later steps 60.9% → 65.1% (MRR 0.779 → 0.802), first
  steps 19.7% → 14.8% (MRR 0.394 → 0.367): the look-ahead prefers first
  steps that pros do not plan in inspection. Kept for every step anyway
  (README: one function for every step).
- `tune-alg-speed.js eval --look app` (the pro's step among same-goal
  alternatives, mean log10 rank): Xuanyi Geng 0.597 → 0.564, Yiheng Wang
  0.520 → 0.504, references 0.347 → 0.338; first steps clearly better
  (Xuanyi 1.261 → 1.142, top 10 45% → 52%), later steps slightly worse
  (0.274 → 0.282).
- Post-processing cost: not measurable (features once per luck-checked
  alg, ~3 µs).

To refit: run `data` shards, `features` (only for files from before the
path was recorded), then `fit --data a,b,c,d` and copy the last 5 printed
values into `PAIR_CHOICE_LOOK`.

### Pair planning (twenty-eighth pass)

User task: whole-solve continuity (the top result at every step gave 2+
rotations and front slots first), built around EO, learned, no rigid
filters, togglable for beginners. `planFeatures` (facelet-flags.js), of the
unsolved pairs **in the orientation the cube is held in** after the step:
bad / good U-layer edges (top sticker of a front/back colour = good), bad
middle-layer edges, open back slots. Verified: a y swaps good/bad U edges
and keeps middle ones; `R U R'` leaves a good edge, `F' U' F` a bad one.
Fitted with the look weights on the same 2-step look-ahead data (the
twenty-seventh pass's 435 steps, features recomputed from the recorded
paths; `pair-choice.js features`, `fit --model none+look+plan`):

| model (held out, 435 steps) | regret all | first steps | later steps | top-1 | pair top-1 |
|---|---|---|---|---|---|
| look only (planning off) | 0.222 | 0.398 | 0.143 | 58.4% | 68.3% |
| look + plan (**app default**) | 0.211 | 0.377 | 0.136 | 60.5% | 71.0% |

In sample 0.205 (small gap: 4 extra weights). Weights: plan [0.6, -1.59,
0.78, 0.54], look refitted [0.4, 0.2, 0.24, -1.4, -5.58]
(`PAIR_PLANNING`). In the complete search the plan cost is per solution
per end rotation (`lookByEnd`), so spellings that end rotated differently
rank differently; in the old path it is computed from the cube as written.

Continuity (`tools/continuity.js --scrambles 30 --seed 101 --max 1000`,
capped search for speed, same ranking; top result committed every step):

| planning | rotations/solve | rotating steps | first two pairs both front | bad U edges left/step | solve TPP |
|---|---|---|---|---|---|
| off | 1.17 | 33.3% | 23% | 0.72 | 9.477 |
| on | 0.93 | 25.7% | 20% | 0.53 | 9.370 |

Not done: the pro check (`pair-choice.js pro`/`proeval` needs regenerated
data with plan features; the old file has no algs), and a visibility
("back slots first") preference beyond what the look-ahead labels price:
the fitted open-back-slot weight is mechanical, and "both front first"
only fell 23% → 20%. Fitting slot order on professional choices is the
next lever (avoid the twenty-seventh pass's trap: pros' first steps are
not look-ahead optimal).
