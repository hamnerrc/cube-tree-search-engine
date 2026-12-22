# Measurements

Moved word for word from PROJECT_STATUS.md (2026-12-22).

### Measurements

- Thirty-first pass, browser, 8 random-state scrambles (seed 12345,
  `random-state-scramble.js`), 4 steps each, the top row clicked as soon as
  the rows are final: default settings later steps mean 20.4 -> 10.1 s (max
  103 -> 30.3 s); xcross + xxcross first mean 6.5 s (max 10.3), later mean
  2.1 s (max 7.3). This machine runs a background process at 4-50% CPU at
  times: repeat runs of one scramble vary by up to 2x; decide on alternating
  Node A/B runs (md5 of the lists must match), and park the headless page on
  about:blank after a run (its hidden multislot search keeps a core busy).
- Thirtieth pass, later steps (browser, clicking as soon as the rows are
  final): scramble `F2 U2 B2 D F2 U F2 L2 R2 F2 U' F2 R B D U B' L2 U'
  R U' R'` second step rows final 6.5-9.3 s (the step itself ends at
  16-18 s: three multislot calls), third 2.3-2.5 s (was 11 s while the
  previous step's multislots still ran); `R2 U2 L D' ...` second 3.5-3.9 s,
  third 0.5 s; hardest scramble second 2.0-2.3 s. Two engine workers on
  this machine (Node, 3 ranking workers): later steps -0.5 to -1.5 s, first
  steps +0.3-0.7 s: kept at one below 8 threads.
- Thirtieth pass, browser (warm, quiet): scramble `R2 U2 L D' ...` first
  step 6.2-6.6 s, second 6.9-7.9 s (the hidden multislot engine call sets
  its end; single-pair rows are final ~2 s earlier), third 0.3-0.5 s;
  hardest scramble first 10.2-10.9 s, second 5.4 s. Node pools: hardest
  first 10.0 s (seed jobs 2.5 s, xcross 9.7 s, cross 5.7 s, xxcross 1.6 s
  of worker time on 2 workers), second 6.0 s (engine: multislot call 3.6 s).
- Before (twenty-ninth pass): browser, headless Chrome on this 2-core machine (it reports 2 threads:
  1 engine worker, 2 ranking workers), white, xcross + xxcross, warm
  (prune tables in IndexedDB; a cold first load adds ~5 s): scramble
  `R2 U2 L D' R' F' B' R F' R F2 D2 R F2 D2 B2 D2 L F2 D2` first step
  14.1-14.8 s, second 6.9-8.9 s, third 0.3-0.5 s (start of the pass: 58 s
  and 44 s; 29.9 s / 8.2 s after the search changes, before the pool
  fixes). Scramble `D R2 U' B2 U' R2 D2 R2 U B2 U' R2 B2 U' R' B2 F L D'
  F R' B2`: first step 35 s (57 s before the pool fixes), second 5 s.
- Node, the same pools: the two first steps 16-17 s and 30-33 s
  (`complete-search-e2e.js`, `toplist`-style runs); single-threaded CPU of
  their ranking 19.5 s and 36.9 s (start of the pass 24.7 s / 55 s for
  the same captured calls, old weights).
- Where a first step's time goes now: walks of the root xcross calls (24
  inspection orientations; ~15M walk nodes for ~6k exactly scored
  spellings), the cross call's bound rows, small xxcross calls that must
  fill 300 results per view from a few solutions. Two ranking workers give
  ~1.45x one on this machine (clock scaling).
- Solutions per goal (face turns, uncapped): cross ≤9 24k-65k; xcross ≤10
  0.5k-18k per slot; 2nd pair ≤10 3k-170k; two pairs at once ≤12 1k-31k.
- Coverage (`complete-coverage.js`): reco.nz later steps in the complete
  search exactly as written 89.7% (limit 11: 92.8%), first steps 66.0%;
  pro_references 45/47 later, 11/19 first (the rest are longer than the
  limits).
