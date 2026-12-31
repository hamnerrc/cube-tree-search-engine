/**
 * Many algs at once, checked before they become main algs: a pasted sheet, or the algs of a set out of a link. Loaded when it is asked for.
 * Each alg finds its case in js/alg-search-worker.js; one with a slip in it is put right and shown with what was changed.
 */
'use strict';

const AlgPaste = (() => {
  const MARK = '#algs=', MOST = 2e6;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  let dlg = null, H = null, rows = [], undo = null, turn = 0, shared = false;

  /** the part of the address after the #, for the main algs of a set: [[case, alg, alg…]…] */
  const pack = async (set, hand, cases) => MARK + await SolveShare.squeeze([set, hand, cases]);
  async function unpack(hash) {
    try {
      const [set, hand, cases] = await SolveShare.open(hash.slice(MARK.length), MOST);
      const list = cases.slice(0, AlgSheet.MOST).filter(Array.isArray).flatMap(([id, ...algs]) => algs.slice(0, 6).map(a => ({ id: String(id).slice(0, 60), alg: String(a).slice(0, 300) })));
      return list.length ? { set: String(set), hand: hand === 'oh' ? 'oh' : '2h', list } : null;
    } catch (e) { return null; }
  }
  const is = hash => String(hash || '').startsWith(MARK);

  function build() {
    dlg = document.body.appendChild(el('dialog', 'popup export-dialog paste-dialog'));
    dlg.setAttribute('aria-labelledby', 'paste-title');
    dlg.innerHTML = `<div class="popup-head"><h2 id="paste-title"></h2><button type="button" class="close-x" aria-label="close">&times;</button></div>
      <div class="export-body"><p class="own-note" id="paste-note" role="status" aria-live="polite"></p>
      <textarea class="input" id="paste-text" rows="10" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
      <div class="paste-rows" id="paste-rows"></div>
      <div class="export-foot"><span><button type="button" class="btn" id="paste-back"></button> <button type="button" class="btn" id="paste-all"></button></span><button type="button" class="btn primary" id="paste-go"></button></div></div>`;
    const $ = id => dlg.querySelector(`#${id}`);
    dlg.querySelector('.close-x').addEventListener('click', () => dlg.close());
    // (the event comes a moment after the closing: by then the window can be open again, with a sheet of its own)
    dlg.addEventListener('close', () => { if (dlg.open) return; turn++; if (shared) H.left(); });
    $('paste-text').setAttribute('aria-label', caption('algs.paste.box'));
    $('paste-text').placeholder = caption('algs.paste.example');
    $('paste-text').addEventListener('input', () => foot());
    $('paste-text').addEventListener('paste', () => setTimeout(check));
    $('paste-back').addEventListener('click', () => { if (undo) takeBack(); else { rows = []; draw(); $('paste-text').focus(); } });
    $('paste-all').addEventListener('click', () => { const on = !free().every(r => r.on); free().forEach((r) => { r.on = on; }); draw(); });
    $('paste-go').addEventListener('click', () => (rows.length ? enter() : check()));
    $('paste-rows').addEventListener('change', (e) => { const r = rows[e.target.dataset.n]; if (r) { r.on = e.target.checked; foot(); } });
    $('paste-rows').addEventListener('click', (e) => { const b = e.target.closest('.paste-other'); if (!b) return; e.preventDefault(); const r = rows[b.dataset.n]; r.at = (r.at + 1) % r.ways.length; r.on = true; settle(r).then(() => { draw(); const again = dlg.querySelector(`.paste-other[data-n="${b.dataset.n}"]`); if (again) again.focus(); }); });
  }
  const $ = id => dlg.querySelector(`#${id}`), say = (key, vars) => { $('paste-note').textContent = key ? caption(key, vars) : ''; };
  // the rows that can be taken
  const free = () => rows.filter(r => r.hit && !r.mine), found = r => r.ways[r.at];

  function open(host, text = '') {
    if (!dlg) build();
    H = host; rows = []; undo = null; shared = false; turn++;
    $('paste-title').textContent = caption('algs.paste.title', { set: H.setName });
    $('paste-text').value = text;
    draw(); say('algs.paste.text');
    dlg.showModal();
    if (text) check(); else $('paste-text').focus();
  }
  /** the algs of a link beside the solver's own */
  async function openShared(host, x) {
    if (!dlg) build();
    H = host; rows = []; undo = null; shared = true; turn++;
    $('paste-title').textContent = caption('algs.share.title', { set: H.setName });
    $('paste-text').value = '';
    draw(); dlg.showModal();
    const names = (await H.names(x.set)).map(l => l.map(c => c[0].split('/').pop())), where = (id) => { for (let k = 0; k < names.length; k++) { const i = names[k].indexOf(id); if (i >= 0) return [k, i]; } return null; };
    await look(x.list.map(({ id, alg }) => ({ name: '', text: alg, toks: AlgSheet.split(alg).toks, want: where(id) })));
  }
  async function check() {
    const list = AlgSheet.read($('paste-text').value);
    if (!list.length) { say('algs.paste.none'); return; }
    let names; try { names = await H.names(H.set); } catch (e) { say('algs.loadFailed'); return; }
    await look(list.map(x => ({ ...x, want: AlgSheet.named(x.name, names, H.set) })));
  }
  async function look(list) {
    const mine = ++turn, total = list.length;
    say('algs.paste.working', { n: 0, total }); $('paste-go').disabled = true;
    // (written as one turn where two turns of a layer stand side by side; what is no move at all is not read)
    const asked = list.map(x => ({ ...x, toks: AlgTools.merged(AlgTools.clean(x.toks.join(' '))) })), sent = asked.filter(x => x.toks.length);
    let got;
    try { got = await H.read(sent.map(({ toks, want }) => ({ toks, want })), n => mine === turn && say('algs.paste.working', { n, total })); } catch (e) { if (mine === turn) { say('algs.loadFailed'); foot(); } return; }
    if (mine !== turn) return;
    let at = 0;
    rows = asked.map((x) => { const r = x.toks.length ? got[at++] : null, others = r && r.others ? r.others : []; return { ...x, ways: r ? [r, ...others] : [], at: 0 }; });
    await Promise.all([...new Set(rows.flatMap(r => r.ways.map(w => w.set)))].map(H.names));
    for (const r of rows) { await settle(r); if (mine !== turn) return; }
    // the same alg twice in a sheet is one alg; and what is taken without asking: not a guess between cases, not an alg that stands under another case's name
    const seen = new Set();
    rows = rows.filter((r) => { if (!r.hit) return true; const k = `${r.hit.id} ${r.hit.alg}`; if (seen.has(k)) return false; seen.add(k); return true; });
    for (const r of rows) r.on = !!r.hit && !r.mine && !found(r).not && !(found(r).fix && !r.want && new Set(r.ways.map(w => `${w.k} ${w.i}`)).size > 1) && !(shared && r.hit.now.length);
    draw();
    const n = rows.filter(r => r.hit).length;
    say(shared ? 'algs.share.text' : n < rows.length ? 'algs.paste.found.some' : 'algs.paste.found', { n, total: rows.length });
  }
  // what a row stands for with the way chosen: the case, and the alg as the list has it
  async function settle(r) { const w = found(r); r.hit = w ? await H.settle(w) : null; r.mine = !!r.hit && r.hit.now.includes(r.hit.alg); }

  function algOf(r) {
    const box = el('span', 'alg'), w = found(r), f = w.fix;
    if (!f) { box.textContent = r.hit.alg; return box; }
    w.toks.forEach((t, i) => { if (i) box.append(' '); box.append(i >= f.at && i < f.at + f.put.length ? el('mark', '', t) : t); });
    return box;
  }
  function note(r) {
    const w = found(r), f = w.fix;
    if (f) { const was = r.toks.slice(f.at, f.at + f.cut).join(' '), is = f.put.join(' '); return !f.cut ? caption('algs.paste.fix.add', { is }) : !f.put.length ? caption('algs.paste.fix.cut', { was }) : caption('algs.paste.fix', { was, is }); }
    if (w.not) return caption('algs.paste.not', { name: r.name || caption('algs.paste.its') });
    return r.mine ? caption('algs.paste.mine') : '';
  }
  function row(r, n) {
    const b = el('label', `paste-row${r.mine ? ' mine' : ''}`), i = b.appendChild(el('input'));
    i.type = 'checkbox'; i.dataset.n = n; i.checked = !!r.on; i.disabled = !r.hit || r.mine || !H.can();
    if (!r.hit) { i.hidden = true; b.append(el('span', 'case-name', r.name), el('span', 'alg', r.text)); return b; }
    const what = el('span', 'paste-what'), text = note(r); what.append(algOf(r));
    if (text) what.append(el('small', '', text));
    if (r.ways.length > 1) { const o = el('button', 'btn tiny paste-other', caption('algs.paste.other', { n: r.at + 1, total: r.ways.length })); o.type = 'button'; o.dataset.n = n; what.append(o); }
    b.append(el('span', 'case-name', H.title(found(r), H.set)), what);
    if (r.hit.now.length && !r.mine) b.append(el('span', 'paste-now', caption('algs.paste.now', { alg: r.hit.now.join(', ') })));
    return b;
  }
  function draw() {
    const box = $('paste-rows'), odd = r => r.hit && (found(r).fix || found(r).not), keep = box.scrollTop;
    box.replaceChildren(); box.hidden = !rows.length; $('paste-text').hidden = shared || !!rows.length;
    for (const [key, is] of [['algs.paste.look', odd], ['algs.paste.lost', r => !r.hit], [shared ? 'algs.share.theirs' : 'algs.paste.fine', r => r.hit && !odd(r)]]) {
      const l = rows.filter(is);
      if (l.length) box.append(el('h3', 'menu-head', `${caption(key)} (${l.length})`), ...l.map(r => row(r, rows.indexOf(r))));
    }
    box.scrollTop = keep;
    foot();
  }
  function foot() {
    const n = rows.filter(r => r.on && r.hit && !r.mine).length, go = $('paste-go'), all = $('paste-all'), back = $('paste-back');
    go.hidden = !!undo || (rows.length > 0 && !H.can()); go.disabled = rows.length ? !n : !$('paste-text').value.trim();
    go.textContent = rows.length ? caption(n === 1 ? 'algs.paste.go.one' : 'algs.paste.go', { n }) : caption('algs.paste.check');
    all.hidden = !!undo || free().length < 2 || !H.can(); all.textContent = caption(free().every(r => r.on) ? 'algs.paste.no' : 'algs.paste.all');
    back.hidden = !undo && (shared || !rows.length); back.textContent = caption(undo ? 'algs.paste.undo' : 'algs.paste.back');
  }
  async function enter() {
    const l = rows.filter(r => r.on && r.hit && !r.mine), mine = ++turn;
    $('paste-go').disabled = true;
    const before = H.snapshot(l.map(r => found(r).set)), cases = new Set(); let done = 0, odd = 0;
    for (const r of l) {
      // (the first alg of a case takes the place of the one before, the next ones come beside it)
      try { if (await H.enter(found(r), r.hit, cases.has(r.hit.id))) { cases.add(r.hit.id); done++; } else odd++; } catch (e) { odd++; }
      if (mine !== turn) break;
    }
    undo = { cases: [...cases], before };
    for (const r of rows) if (r.hit) await settle(r);
    draw(); H.changed();
    say(odd ? 'algs.paste.done.some' : done === 1 ? 'algs.paste.done.one' : 'algs.paste.done', { n: done, odd });
  }
  async function takeBack() {
    H.restore(undo.cases, undo.before); undo = null;
    for (const r of rows) if (r.hit) await settle(r);
    draw(); H.changed(); say('algs.paste.undone');
  }
  return { open, openShared, pack, unpack, is };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { AlgPaste };
