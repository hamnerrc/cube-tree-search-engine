/**
 * The alg lists (data/algs): a manifest of the sets, their case names, and one
 * file per set (per subset for the big ones) and hand, fetched when first needed.
 * Works in the page and in a worker.
 * A hand is '2h' or 'oh'; '2hm' and 'ohm' are the same lists for the other turning hand (alg-tools.js, mirror.json).
 */
'use strict';

const AlgData = (() => {
  const root = typeof document === 'undefined' ? '../' : '', base = `${root}data/algs/`, MANIFEST = 'data/algs/manifest.json?v=29970276';
  const AUF = ['', 'U', 'U2', "U'"];
  const memo = new Map();
  function getJSON(url) {
    if (!memo.has(url)) {
      memo.set(url, fetch(base + url).then((r) => { if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { moved: r.status === 409 }); return r.json(); })
        .catch((e) => { memo.delete(url); throw e; }));
    }
    return memo.get(url);
  }
  let man = null, byId = {};
  async function manifest() {
    if (man) return man;
    const m = await fetch(root + MANIFEST, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
    byId = Object.fromEntries(m.sets.map(s => [s.id, s]));
    man = m;
    return m;
  }
  // The site was renewed while this page was open, and a list not read yet is another one now (sw.js says so: 409): the set goes by the new manifest,
  // as long as its cases are the same ones. Else the page has to be loaded again.
  async function listed(set, address) {
    try { return await getJSON(address()); } catch (e) {
      const m = e.moved && await fetch(`${base}manifest.json`, { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).catch(() => null), S = m && m.sets.find(s => s.id === set);
      if (!S || S.v.names !== byId[set].v.names || JSON.stringify(S.subs) !== JSON.stringify(byId[set].subs)) throw e;
      Object.assign(byId[set], S); man.mirror = m.mirror;
      return getJSON(address());
    }
  }
  // the cases' [id, name] of a set, per subset
  const names = async (set) => { await manifest(); return listed(set, () => `${set}/names.json?v=${byId[set].v.names}`); };

  const chunks = new Map(); // "set/sub.hand" -> cases
  const chunkKey = (set, k, hand) => `${set}/${byId[set].subs[k][0]}.${hand}`;
  const stm = alg => alg.split(' ').filter(t => !/^[xyz]/.test(t)).length;
  // open: the slots an alg of a pair needs open besides its own (OPEN's bits), 0 for one that keeps them
  const OPEN = ['FR', 'FL', 'BL', 'BR'];
  const expandAlg = ([alg, pre, post, cs, cost, flags, ...src]) => ({ alg, pre: AUF[pre], post: typeof post === 'string' ? post : AUF[post], cs, cost, open: flags >> 2, src, stm: stm(alg) });
  const openSlots = a => OPEN.filter((_, i) => a.open >> i & 1);
  // a case's algs are unpacked when first read: a grid of cases needs only the top one's time
  class Case {
    constructor([sub, state, algs, proven = 0], hand = '') { this.hand = hand; this.sub = sub; this.state = state; this.raw = algs; this.proven = !!proven; }
    get algs() {
      const at = this.hand && typeof Hands !== 'undefined' ? Hands.version(this.hand) : 0;
      if (!this.full || this.at !== at) { this.at = at; this.full = this.raw.map(expandAlg); if (at) this.full = Hands.order(this.full, this.hand); }
      return this.full;
    }
    get top() { return this.full || (this.hand && typeof Hands !== 'undefined' && Hands.version(this.hand)) ? this.algs[0] || null : this.raw.length ? { alg: this.raw[0][0], cs: this.raw[0][3] } : null; }
  }
  // the same case for the other hand, from its mirror image: u quarter turns of U before, b after (export-mirror.js)
  const turnBy = (post, b) => { const f = post[0], n = ((post.endsWith('2') ? 2 : post.endsWith("'") ? 3 : 1) + b) % 4; return n ? f + ['', '', '2', "'"][n] : 0; };
  // (a post in words is one turn of the face the last layer is on, or U and D turns: Mehta's)
  const after = (post, b) => {
    if (!b) return post;
    if (!/D/.test(post)) return turnBy(post, b);
    const d = post.split(' ').find(t => t[0] === 'D'), u = post.split(' ').find(t => t[0] === 'U');
    return [turnBy(u || 'U', u ? b : b - 1), d].filter(Boolean).join(' ');
  };
  // the last turn of a mirrored alg, n quarter turns: of the side the last layer is on when the alg leaves the cube tilted
  function lastTurn(alg, n) {
    const f = n && 'URFDLB'[[0, 1, 2, 3, 4, 5].find(k => applyAlgorithm(SOLVED_FACELETS, alg)[9 * k + 4] === SOLVED_FACELETS[4])];
    return !n || f === 'U' ? n : f + ['', '', '2', "'"][n];
  }
  // (an open slot becomes the one across)
  const across = f => (f & 3) | (f >> 2 & 5) << 3 | (f >> 2 & 10) << 1;
  const mirrorRow = ([alg, pre, post, ...rest], u, b, last) => [AlgTools.mirrorAlg(alg), (4 - pre + u) % 4, typeof post === 'string' ? after(AlgTools.mirrorAlg(post), b) : last ? lastTurn(AlgTools.mirrorAlg(alg), (4 - post + b) % 4) : 0, rest[0], rest[1], across(rest[2]), ...rest.slice(3)];
  class MirrorCase extends Case {
    constructor(own, from, u = 0, b = 0) { super([own.sub, own.state, null, from.proven]); this.from = from; this.u = u; this.b = b; }
    get raw() {
      if (!this.turned) {
        this.turned = this.from.raw.map(r => mirrorRow(r, this.u, this.b, this.last));
      }
      return this.turned;
    }
    set raw(x) { /* made when read */ }
  }
  const base2 = hand => hand.slice(0, 2), other = hand => hand.endsWith('m');
  const pairsOf = async (set) => (await listed(set, () => `mirror.json?v=${man.mirror || byId[set].v.names}`))[set] || null;
  async function mirrored(set, k, hand) {
    // (the mirror image of a front right pair is in the set of the front left one)
    const h = base2(hand), own = await subset(set, k, h), found = await pairsOf(set), there = (found && found.set) || set, pairs = found && found.set ? found.pairs : found;
    const last = byId[set].last, alone = c => Object.assign(new MirrorCase({ sub: c.sub, state: AlgTools.mirrorState(c.state) }, c), { last });
    if (!pairs) return own.map(alone);
    const need = [...new Set(pairs[k].filter(Boolean).map(p => p[0]))], from = Object.fromEntries(await Promise.all(need.map(async j => [j, await subset(there, j, h)])));
    return own.map((c, i) => { if (!pairs[k][i]) return alone(c); const [j, x, u, b] = pairs[k][i]; return Object.assign(new MirrorCase(c, from[j][x], u, b), { last }); });
  }
  // the cases of subset k of a set, in the order of names(set)[k]
  async function subset(set, k, hand) {
    await manifest();
    const key = chunkKey(set, k, hand);
    if (chunks.has(key)) return chunks.get(key);
    if (other(hand)) { const cs = await mirrored(set, k, hand); for (const c of cs) c.hand = hand; if (!chunks.has(key)) chunks.set(key, cs); return chunks.get(key); }
    const S = byId[set], d = await listed(set, () => `${S.whole ? `${set}/all.${hand}` : key}.json?v=${S.v[hand]}`);
    const from = S.whole ? S.subs.slice(0, k).reduce((n, s) => n + s[2], 0) : 0;
    if (!chunks.has(key)) chunks.set(key, d.c.slice(from, from + S.subs[k][2]).map(c => new Case(c, hand)));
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
  const rec = (set, hand) => byId[set].rec[base2(hand)];
  const seconds = (set, a, hand) => rec(set, hand) + a.cs / 100;

  return { manifest, names, subset, whole, loaded, seconds, rec, set: id => byId[id], sets: () => (man ? man.sets : []), stm, sources: a => a.src.map(i => man.sources[i]), openSlots, mirrorRow, pairsOf, AUF, getJSON };
})();
