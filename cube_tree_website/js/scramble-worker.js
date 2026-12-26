/** Worker of scrambles.js: a random-state scramble, or the one that leads to a position. */
'use strict';
importScripts('facelet-cube.js?v=29972000', 'random-state-scramble.js?v=29972000');
self.onmessage = ({ data: { id, face } }) => self.postMessage({ id, scramble: face ? RandomStateScramble.scrambleTo(face) : RandomStateScramble.generate().scramble });
