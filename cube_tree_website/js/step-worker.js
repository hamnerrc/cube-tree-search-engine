/** Worker of step-search.js: one engine; a new solve cancels the one before it. */
'use strict';
// (with &proof: one that only proves)
const PROOFS = /proof/.test(self.location.search);
importScripts('time-model.js?v=29970710', 'step-search.js?v=29970710', '../stepsearch/stepsearch.js?v=29970710');

const ready = fetch('../data/train/steps.json?v=29970710').then((r) => { if (!r.ok) throw new Error(`steps.json: ${r.status}`); return r.json(); })
  .then(data => StepSearch.create(data, createStepsearch, {
    locateFile: f => `../stepsearch/${f}?v=${data.engine}`, space: PROOFS,
    least: file => fetch(`../data/train/${file}?v=${data.engine}`).then((r) => { if (!r.ok) throw new Error(`${file}: ${r.status}`); return r.arrayBuffer(); }),
  }));
let latest = 0;
let queue = Promise.resolve();
// lets waiting messages in: a newer solve is seen between two parts of this one
const pause = () => new Promise((r) => { setTimeout(r, 0); });

self.onmessage = ({ data: { id, type, args } }) => {
  if (type !== 'grade') latest = id;
  if (type === 'stop') return;
  queue = queue.then(async () => {
    try {
      const engine = await ready;
      const result = type === 'grade' ? engine.grade(args) : await engine[type](args, {
        onUpdate: list => self.postMessage({ id, list }), isCancelled: () => latest !== id, pause,
      });
      self.postMessage({ id, done: true, result });
    } catch (e) { self.postMessage({ id, done: true, error: String((e && e.message) || e) }); }
  });
};
