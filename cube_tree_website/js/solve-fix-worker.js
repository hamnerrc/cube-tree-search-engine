/** Looks for the wrong move of a solve off the main thread: { id, moves } in, { id, solved, fixes } out (js/solve-fix.js). */
'use strict';

importScripts('facelet-cube.js', 'alg-tools.js', 'solve-fix.js');
onmessage = ({ data: { id, moves } }) => postMessage({ id, ...SolveFix.find(moves) });
