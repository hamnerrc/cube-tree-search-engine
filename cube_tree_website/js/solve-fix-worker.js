/** Looks for the wrong move of a solve off the main thread: { id, moves } in, { id, solved, fixes } out (js/solve-fix.js). */
'use strict';

importScripts('facelet-cube.js?v=29969769', 'alg-tools.js?v=29969769', 'solve-fix.js?v=29969769');
onmessage = ({ data: { id, moves } }) => postMessage({ id, ...SolveFix.find(moves) });
