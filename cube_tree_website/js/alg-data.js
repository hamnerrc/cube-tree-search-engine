/**
 * The alg lists (data/algs): a manifest of the sets, their case names, and one
 * file per set (per subset for the big ones) and hand, fetched when first needed.
 * Works in the page and in a worker.
 */
'use strict';

const AlgData = (() => {
  const base = typeof document === 'undefined' ? '../data/algs/' : 'data/algs/';
  const AUF = ['', 'U', 'U2', "U'"];
  const memo = new Map();
  function getJSON(url) {
    if (!memo.has(url)) {
      memo.set(url, fetch(base + url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); })
        .catch((e) => { memo.delete(url); throw e; }));
    }
    return memo.get(url);
  }
  let man = null, byId = {};
  async function manifest() {
    if (man) return man;
    const m = await fetch(`${base}manifest.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    byId = Object.fromEntries(m.sets.map(s => [s.id, s]));
    man = m;
    return m;
  }
  // the cases' [id, name] of a set, per subset
  const names = async (set) => { await manifest(); return getJSON(`${set}/names.json?v=${byId[set].v.names}`); };

  const chunks = new Map(); // "set/sub.hand" -> cases
  const chunkKey = (set, k, hand) => `${set}/${byId[set].subs[k][0]}.${hand}`;
  const stm = alg => alg.split(' ').filter(t => !/^[xyz]/.test(t)).length;
  const expandAlg = ([alg, pre, post, cs, cost, , ...src]) => ({ alg, pre: AUF[pre], post: typeof post === 'string' ? post : AUF[post], cs, cost, src, stm: stm(alg) });
  // a case's algs are unpacked when first read: a grid of cases needs only the top one's time
  class Case {
    constructor([sub, state, algs]) { this.sub = sub; this.state = state; this.raw = algs; }
    get algs() { if (!this.full) this.full = this.raw.map(expandAlg); return this.full; }
    get top() { return this.full ? this.full[0] : this.raw.length ? { alg: this.raw[0][0], cs: this.raw[0][3] } : null; }
  }
  // the cases of subset k of a set, in the order of names(set)[k]
  async function subset(set, k, hand) {
    await manifest();
    const key = chunkKey(set, k, hand);
    if (chunks.has(key)) return chunks.get(key);
    const S = byId[set], d = await getJSON(`${S.whole ? `${set}/all.${hand}` : key}.json?v=${S.v[hand]}`);
    const from = S.whole ? S.subs.slice(0, k).reduce((n, s) => n + s[2], 0) : 0;
    if (!chunks.has(key)) chunks.set(key, d.c.slice(from, from + S.subs[k][2]).map(c => new Case(c)));
    return chunks.get(key);
  }
  // all of a set, as it is in the files: [{ id, name, sub, raw }]
  async function whole(set, hand) {
    await manifest();
    const S = byId[set], [N, lists] = await Promise.all([names(set), Promise.all(S.subs.map((_, k) => subset(set, k, hand)))]);
    return lists.flatMap((l, k) => l.map((c, i) => ({ id: N[k][i][0], name: N[k][i][1], raw: c.raw })));
  }
  const loaded = (set, k, hand) => chunks.get(chunkKey(set, k, hand)) || null;
  // recognition + execution, in seconds
  const seconds = (set, a, hand) => byId[set].rec[hand] + a.cs / 100;

  return { manifest, names, subset, whole, loaded, seconds, set: id => byId[id], stm, sources: a => a.src.map(i => man.sources[i]), AUF, getJSON };
})();
