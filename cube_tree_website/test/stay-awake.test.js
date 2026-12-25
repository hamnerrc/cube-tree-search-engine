// The screen stays on while a drill runs (js/stay-awake.js):  node test/stay-awake.test.js
const assert = require('assert'), { Awake } = require('../js/stay-awake.js'), MIN = 60e3, tick = () => new Promise(r => setImmediate(r));
function world({ lock = true, refuse = () => false } = {}) {
  const on = {}, W = { t: 0, held: 0, asked: 0, timers: [], doc: { visibilityState: 'visible', addEventListener: (e, f) => { on[e] = f; } } };
  const nav = lock ? { wakeLock: { request: async () => { W.asked++; await null; if (refuse()) throw new Error('NotAllowedError'); W.held++; const ends = [], l = { gone: false, addEventListener: (e, f) => ends.push(f), release: async () => { if (l.gone) return; l.gone = true; W.held--; ends.forEach(f => f()); } }; W.last = l; return l; } } } : {};
  W.fire = (e) => { on[e](); return tick(); };
  W.pass = async (ms) => { const end = W.t + ms; for (;;) { const n = W.timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!n) break; W.t = n.at; W.timers.splice(W.timers.indexOf(n), 1); n.f(); await tick(); } W.t = end; };
  W.hide = async () => { W.doc.visibilityState = 'hidden'; if (W.last) await W.last.release(); return W.fire('visibilitychange'); };
  W.show = () => { W.doc.visibilityState = 'visible'; return W.fire('visibilitychange'); };
  W.a = Awake.create({ nav, doc: W.doc, now: () => W.t, later: (f, ms) => { const x = { f, at: W.t + ms }; W.timers.push(x); return x; }, never: (x) => { W.timers = W.timers.filter(y => y !== x); } });
  return W;
}
(async () => {
  let w = world(); await w.fire('keydown'); assert.strictEqual(w.asked, 0, 'nothing without a drill');
  w.a.on(); await tick(); assert.strictEqual(w.held, 1); for (let i = 0; i < 6; i++) { await w.pass(4 * MIN); w.a.on(); await w.fire('pointerdown'); } assert.deepStrictEqual([w.held, w.asked], [1, 1]);
  await w.pass(4.9 * MIN); assert.strictEqual(w.held, 1); await w.pass(0.2 * MIN); assert.strictEqual(w.held, 0, 'five idle minutes');
  await w.fire('pointerdown'); assert.strictEqual(w.held, 1, 'back'); await w.hide(); assert.strictEqual(w.held, 0); await w.show(); assert.strictEqual(w.held, 1, 'visible again');
  await w.hide(); await w.pass(6 * MIN); await w.show(); assert.strictEqual(w.held, 0, 'away for longer'); await w.fire('keydown'); assert.strictEqual(w.held, 1);
  w.a.off(); await tick(); assert.deepStrictEqual([w.held, w.timers.length], [0, 0]); await w.fire('keydown'); await w.show(); assert.strictEqual(w.held, 0, 'over');
  w.a.on(); w.a.off(); await tick(); await tick(); assert.strictEqual(w.held, 0, 'over before the answer came');
  let no = true; w = world({ refuse: () => no }); w.a.on(); await tick(); assert.strictEqual(w.held, 0); no = false; await w.fire('pointerdown'); assert.strictEqual(w.held, 1, 'refused once');
  w = world({ lock: false }); w.a.on(); await w.fire('keydown'); await w.pass(9 * MIN); w.a.off(); assert.ok(!w.a.held());
  console.log('stay-awake passes');
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
