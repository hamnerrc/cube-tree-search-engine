/** Worker of step-search.js: one engine; a new solve cancels the one before it. */
'use strict';
importScripts('time-model.js', 'step-search.js', '../stepsearch/stepsearch.js');

const ready = fetch('../data/train/steps.json').then((r) => { if (!r.ok) throw new Error(`steps.json: ${r.status}`); return r.json(); })
  .then(data => StepSearch.create(data, createStepsearch, { locateFile: f => `../stepsearch/${f}?v=${data.engine}` }));
let latest = 0;
let queue = Promise.resolve();
// lets waiting messages in: a newer solve is seen between two parts of this one
const pause = () => new Promise((r) => { setTimeout(r, 0); });

self.onmessage = ({ data: { id, type, args } }) => {
  if (type === 'solve') latest = id;
  queue = queue.then(async () => {
    try {
      const engine = await ready;
      const result = type === 'grade' ? engine.grade(args) : await engine.solve(args, {
        onUpdate: list => self.postMessage({ id, list }), isCancelled: () => latest !== id, pause,
      });
      self.postMessage({ id, done: true, result });
    } catch (e) { self.postMessage({ id, done: true, error: String((e && e.message) || e) }); }
  });
};
