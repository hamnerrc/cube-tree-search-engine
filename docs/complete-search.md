# Complete search: how it works

Moved word for word from PROJECT_STATUS.md (2026-12-22).

## Complete search

Design (README "Complete search"): the engine lists every face-turn
solution within the limit (`COMPLETE_ENGINE_CAP` 3M only guards runaway
settings); `SpellingSearch.topSpellings` finds exactly the best N of each
RESULT_VIEWS filter among all spellings of all of them; calls of one step
type share the N-th best (`typeLimits`, a big call waits for its type's
smaller calls), and `trimToTypeBest` keeps exactly the best N per type and
view at the end. Big calls (> 12,000 solutions) are ranked in chunks on the
worker pool (`completeChunks`, solutions that end alike together).

The bound (spelling-search.js header): cost ≥ C0 + Σ tokens (penalty +
natural·bits + least MCC of the token) + look. C0 = least start time of the
committed path's MCC checkpoint. Per-token least MCC from algSpeed's cases
(`mccMinimum`; R quarter turns may get 0.5 back, the first of a same-axis
pair may add nothing). The remaining moves are bounded by a DP over (moves
left, frame, context flag) (`boundTable`): exact trigram bits for plain
runs; after any other written token (wide, rotation, split quarter) the
next token's bits are MIN1 plus `AFTER` (the least extra any first token of
the next move has after that token). Rows depend only on the last moves +
2 of context, so solutions sorted by their endings share rows.
(Thirty-first pass: five flags -- a wide turn's own token and the plain
token after it are tracked exactly, `wideLanding` -- and the last rows stop
early against the solution's forward rows; see "Where we left off".)

Thirty-first pass: the jobs of a step type share their limits while they
run (worker pools): `enumerate` is a generator that pauses about every
100 ms (`opts.pauseMs`); `topSpellingsLive` posts `TopViews.snapshot()`
(key, TPP, view mask of every kept candidate) and tightens with what comes
back (`TopViews.tighten`). The page (`liveHooks` in searchCurrentNode, the
pools' `{ id, report }` / `{ id, limits }` messages) answers with, per view,
the N-th best among finished calls, every running job of the type (each key
once) and the seeds. A big call's chunks start once every big call of its
type has its seeds (`seedReady`). Tested: two live jobs together equal brute
force (spelling-search.test.js).

Thirtieth pass (every change verified by identical result lists on the
captured root calls and later-step calls, plus the brute-force tests):
- First steps have no mid-step rotation (user rule): `rowOptions(noMid)`,
  AFTER's rotation-used half, walks start with r = 1.
- Slack, measured (`slack.js`-style: every spelling of 12-40 sampled
  solutions, brute force): best real cost minus the bound ~31 units at a
  root xcross, ~27 at a later single pair; MCC's share only 4.1 / 2.5.
  The rest is the DP's relaxation: after a wide/split token the next
  token's bits are its least after anything (+AFTER), and the bound picks
  spellings that use that everywhere. The plain spelling itself is
  often the true best.
- `exactTable`: DP over (move, frame, last two written tokens); states are
  enumerated locally from the last two moves (rows still shared by
  suffix), grouped by (frame, last token) so each option's context-free
  part is computed once; written flat (closures cost 1.5x). No
  rotation-used state; later steps' rotations before a move are U states.
  ~8 us per root row (cheap table 2.7), ~43 later. Root xcross: walk
  nodes 2.8M -> 0.27M, solutions walked 17k -> 3.5k.
- Where it pays: first-step calls that solve a pair (cheap MITM first,
  exact for the rest, walks exact). Not for plain crosses (64k solutions
  whose walks end early: exact 4.2 s vs cheap 3.0-3.5 s) nor later steps
  (rows dominate: +27%); both keep the cheap table and AFTER walks.
- The exact table stops early when, frame by frame, the cheap forward
  rows of the first moves (memoised for the MITM) plus the exact row
  exceed the budget: exact rows -33%.
- Removed: the first-token tier (`afterBound`, K rows, GRP). In Chrome
  its call site ran 3-4x slower than in Node (profile: 3.2 s of self time
  on the call line in one worker); the browser's hardest first step went
  17.6-23 s -> 10.2-10.9 s when it was replaced.
- With the final type-wide limits given up front, the xcross calls take
  only 16% less: the cost is per solution, not late limits.

Twenty-ninth pass (speed; every change verified by identical result lists
on captured real calls -- 6 later-step/cross captures and the 11 calls of a
root search -- plus the brute-force tests):
- The table above replaced an exact-context one (memo per written token,
  rotation-used state): ~8x cheaper per row, looser (passes 8.6% vs 3.6% of
  a later step's solutions, 12.5% vs 2.5% of root crosses), but walking
  with it is faster: a 166k-solution later call 70 s -> 11 s.
- (Replaced in the thirtieth pass by the exact table.) First steps
  (`opts.root`) add a second tier: rows that keep, per frame,
  the least rest-of-step cost by the move's first token (`afterBound`:
  the exact first-token choice after a known token). Nearly as tight as the
  old exact table (2.6% vs 2.5%), ~2x the plain row; only for solutions the
  plain table cannot rule out, and their walks use it. Root calls -23% CPU.
  At later steps rows dominate and the second tier costs more than it saves.
- Meet in the middle (`forwardStep`): the plain table's DP forwards over a
  solution's first moves, memoised by prefix, plus only the last 5
  backward rows (shared by suffix) bound a solution; the rest of its table
  only if it is walked. Equal to the full table's root at every cut
  (tested). Backward rows 1.05M -> 0.44M on the 166k call; 0-12% faster
  (rows were no longer most of the time).
- Seeding: the plain spellings (every y-family lead) of the 2N
  best-estimated solutions are scored before any walk, so the N-th best is
  tight from the start (exactly scored spellings -25%).
- Planning features of the four end rotations in one pass
  (`planFeaturesY`): ~10% per later step.
- Browser pools: 1 engine worker (2 from 8 threads), the other threads
  (cap 12) rank; a queued call's type limits are refreshed when a worker
  takes it (calls of its type finished meanwhile): hardest first step
  29-32 s -> 25.5-27 s (Node), identical lists. A big call's seed results
  count toward its type's N-th best for the other calls until it is done
  (never for itself or twice): -> 24 s.
- Later steps: with three pairs committed the engine is most of a step
  (its calls run one after another on the one engine worker; a 4-pair
  multislot goal took 3 s of a 7.7 s step). Single-pair calls now start
  before multislot ones (hidden by default, always searched): the rows a
  solver sees are final at 3.9 s instead of 7.7 s; the step still ends at
  ~8 s. A second engine worker: 6.7 -> 5.7 s on one scramble, no change on
  another (its tables were cold in the Node harness); not changed.
- Order matters a lot: ranking a type's calls one after another, biggest
  first, each starting with the N-th best of the ones before, costs a
  third (xxcross) to 60% (xcross) of ranking them independently
  (single-threaded replay, identical tops). On the pool this was tried as
  "prefer a call whose type has nothing running" (no gain: idle workers
  take the blocked calls) and strictly (idle workers: +15-25%); rejected.
  Also rejected: one chain job per type with several calls (one worker,
  biggest first, limits carried over): hardest first step -11%, the
  typical one +13% (the chain loads one worker while the other idles).

Order of work (`enumerate`): a cheap estimate of each solution's plain
spelling picks 256 to walk first and 2N to seed; then every other solution
in suffix order, bounded as above and walked at once if the bound fits.
Exact either way: each solution is walked or its bound exceeded the N-th
best when it was checked.

Known exclusion: spellings whose turns cancel (`L' l r` for `R`) are not
generated; the old pro-move-set engine produced some.

Verification: `test/spelling-search.test.js` (best N of every view equal
brute force, first and later steps, shared rows; physical spellings; bound
≤ real cost; known spellings generated); `complete-search-e2e.js` (old
top-25 rows within the limits all present: 0 missing over 8 steps;
thousands of results replayed, all exact).

Things that did not help (do not retry as is): stopping a solution's bound
early once its ending alone is too costly (an ending is almost never too
costly alone; with a per-move lower bound for the moves not reached yet,
3% fewer rows); a prefix-shared walk without the per-solution DP (5x more
nodes); the first-token tier at later steps (+5%); an MCC bound inside
walks via algSpeed's `stopAt` pause (round start time + least increments:
leaf slack 5.5 -> 2.2 units, but at walk nodes it pruned 3%; with each
running grip test's time at the end of the written tokens it pruned half
the nodes it was tried on, yet walk nodes only fell 12.4M -> 10.8M and the
algSpeed calls made the call 25-50% slower); FIFO instead of
biggest-first ranking-job order (+5-10%).
