/** Looks for the wrong move of a solve off the main thread: { id, moves } in, { id, solved, fixes } out (js/solve-fix.js). */
'use strict';

importScripts('facelet-cube.js?v=29979288', 'alg-tools.js?v=29979288', 'solve-fix.js?v=29979288');
onmessage = ({ data: { id, moves } }) => postMessage({ id, ...SolveFix.find(moves) });
