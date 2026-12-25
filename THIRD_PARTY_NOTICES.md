# Third-party notices

cube⑂tree is licensed under the **MIT License** (see [LICENSE](LICENSE)). It
includes the third-party components below; their notices are reproduced as
their licenses require.

Versions published before this file changed contained solver engines under the
GNU General Public License, version 3. Those versions stay under that license;
the engines are no longer part of cube⑂tree.

The folder `archived_attempts/` holds earlier versions and is not covered by the
MIT License: it stays under the GNU General Public License, version 3
([LICENSES/GPL-3.0.txt](LICENSES/GPL-3.0.txt)). The website uses nothing from it.

## Trangium's MCC (Movecount Coefficient) — MIT

Source: https://github.com/trangium/trangium.github.io. The `algSpeed`
hand-movement model in `cube_tree_website/js/script.js` (and its Python port
`archived_attempts/try_4/alg_speed.py`) is derived from it.

```
MIT License

Copyright (c) 2021 trangium

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## SpeedCubeDB — community algorithms (data)

Source: https://www.speedcubedb.com (the OLL, PLL, COLL, ZBLL, VLS, Summer
Variation and F2L pages, fetched 2026-10-12 with `tools/algdb.js`). The
case names, setups, community algorithms (move sequences) and their vote
counts are stored in `cube_tree_website/data/ll/scdb.json` and shown, with
their source, on the algs page and in the solving screen's last-layer
suggestions. The raw pages are not redistributed. Every imported algorithm
is replayed on the cube; the ones that do not solve their case are dropped.

## Development-only tools (not distributed)

The Python packages `magiccube` and `kociemba` are used only by the test
suite, as independent ground truth; no code from them is included here.
