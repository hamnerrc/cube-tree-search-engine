# cube⑂tree

Browser solver for CFOP cross + F2L, plus last-slot/last-layer alg sets. Plain HTML/JS, no build step. `cube_tree_website/` is the live site (GitHub Pages deploys it on every push to `main`).

- What the product should do: `cube_tree_website/README.md` (it wins over other docs). What exists, traps, open items: `PROJECT_STATUS.md`. Both are long, so read only the section you need; deeper topics are in `docs/` (table at the top of PROJECT_STATUS.md).
- Before touching the engine, search, rotations or `postAlg`, read "Traps" in `PROJECT_STATUS.md`.
- Test before and after every change, from the repo root:
  `for t in cube_tree_website/test/*.test.js; do node $t > /tmp/t.log 2>&1 || { echo FAIL $t; tail -20 /tmp/t.log; }; done`
  `*-e2e.js` tests are slow: run only the one that covers your change.
- Never open `data/ll/*.json`, `f2l_nodes_and_edges.json` or `archived_attempts/` (blocked in `.claude/settings.json`). Query data with a short `node -e` that prints a few rows. Tools in `cube_tree_website/tools/` may read and write them.
- After a JS/CSS change: bump `?v=` in the html pages. After rebuilding `data/ll`: bump `DATA_VERSION` in `js/alg-sets.js`. After an engine rebuild: bump `ENGINE_VERSION`.
- Scripts share one global scope: no duplicate top-level names.
- Check cube states by replaying moves, never by hand-derived rotation algebra.
- User-facing sentences live in `js/captions.js` and are the developer's copy: mark new ones as drafts.
- Finished a piece of work? Put the writeup in `docs/status-history.md` and keep `PROJECT_STATUS.md` to the current state.
