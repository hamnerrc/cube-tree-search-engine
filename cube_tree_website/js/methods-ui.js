/**
 * The Methods page: the methods in order, how sure each place is, one opened or two side by side.
 * data/methods.json and data/methods-report.html are written by research/tools/export-ranking.js.
 */
'use strict';

const MethodsPage = (() => {
  const $ = id => document.getElementById(id);
  const GROUPS = ['faster', 'likelyFaster', 'same', 'likelySlower', 'slower', 'open'];
  // seconds, for the fastest solver: what counts as clear, as likely
  const CLEAR = 0.24, LIKELY = 0.14;
  let D = null, open = 'CFOP', other = '';
  const profile = () => (typeof cubeProfiles !== 'undefined' && cubeProfiles ? cubeProfiles.active() : null);
  const mine = () => { const p = profile(); return (p && p.answers && p.answers.method && p.answers.method[Hand.get()]) || ''; };
  // the ranking of the hand in use
  const oneHand = () => typeof Hand !== 'undefined' && Hand.get() === 'oh', now = () => (oneHand() ? D.oh : D), clear = () => (oneHand() ? Infinity : CLEAR), likely = () => (oneHand() ? D.oh.off.limit : LIKELY);
  const get = id => now().methods.find(m => m.id === id);
  const place = m => (m.group === 'open' ? 0 : now().methods.filter(x => x.group !== 'open').indexOf(m) + 1);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const nameOf = (id) => { const m = methodById(id); return m.variant ? `${m.name} (${m.variant})` : m.name; };
  function title(id, tag) {
    const m = methodById(id), t = el(tag, '', '');
    t.append(tag === 'span' ? el('b', '', m.name) : m.name);
    if (m.variant) t.append(' ', el('span', 'variant', m.variant));
    return t;
  }

  // a against b, by the rule that places every method against CFOP: [other model, better supported model] in seconds
  function verdict(a, b) {
    if (a.group === 'open' || b.group === 'open') return 'open';
    const d = [0, 1].map(i => a.gap[i] - b.gap[i]), by = Math.abs(d[1]) + 1e-9;
    if (by >= clear() && d[0] * d[1] > 0) return d[1] < 0 ? 'faster' : 'slower';
    if (by >= likely()) return d[1] < 0 ? 'likelyFaster' : 'likelySlower';
    return 'same';
  }

  function renderList() {
    const box = $('methods-table'), cap = +$('methods-cap').value, own = mine();
    box.innerHTML = '';
    $('methods-hand').hidden = !oneHand();
    $('methods-intro').textContent = caption(oneHand() ? 'methods.intro.oh' : 'methods.intro');
    const list = now().methods.filter(m => !cap || m.cases <= cap);
    for (const g of GROUPS) {
      const l = list.filter(m => m.group === g);
      if (!l.length) continue;
      box.append(el('h3', 'method-group', caption(`methods.group.${g}`)));
      for (const m of l) {
        const b = el('button', 'method-row'), name = title(m.id, 'span');
        b.type = 'button';
        b.dataset.method = m.id;
        b.setAttribute('aria-current', String(m.id === open));
        if (m.id === own) name.append(el('span', 'mine', caption('methods.mine')));
        b.append(el('span', 'n', place(m) || '–'), name, el('span', 'algs', caption('methods.algs', { n: m.cases.toLocaleString('en') })));
        b.addEventListener('click', () => { show(m.id); if (innerWidth <= 860) $('method-view').scrollIntoView(); });
        box.append(b);
      }
    }
    if (!list.length) box.append(el('p', 'methods-intro', caption('methods.none')));
  }

  function column(m, against, two) {
    const box = el('div', 'method-col'), head = el('div');
    head.append(title(m.id, 'h2'));
    if (m.id !== against.id) { const v = verdict(m, against); head.append(el('p', 'verdict', caption(`methods.verdict.${v}`, { other: nameOf(against.id) }))); }
    else if (!two) head.append(el('p', 'verdict', caption('methods.base')));
    const facts = el('div', 'method-facts');
    for (const [k, v] of [['rank', place(m) || '–'], ['algs', m.cases.toLocaleString('en')], ['moves', m.moves]]) { const f = el('div'); f.append(el('h3', '', caption(`methods.fact.${k}`)), el('b', '', v)); facts.append(f); }
    const steps = el('div'), ol = el('ol', 'method-steps'), top = Math.max(...m.steps.map(s => s[1]));
    for (const [name, share, alg] of m.steps) {
      const li = el('li', alg ? 'alg' : ''), n = el('span', '', name), bar = el('span', 'bar');
      if (alg) n.append(' ', el('small', '', caption('methods.steps.alg')));
      bar.style.width = `${100 * share / top}%`;
      bar.title = `${share}%`;
      li.append(n, bar);
      ol.append(li);
    }
    steps.append(el('h3', '', caption('methods.steps')), ol);
    const sure = el('div'), split = !oneHand() && m.group === 'same' && m.gap[0] <= -CLEAR;
    sure.append(el('h3', '', caption('methods.sure')), el('p', '', caption(oneHand() && m.n ? 'methods.sure.oh' : `methods.sure.${m.sure}`, { n: m.n })));
    if (split) sure.append(el('p', '', caption('methods.sure.models')));
    const actions = el('div', 'method-actions'), using = mine() === m.id, sets = methodById(m.id).sets, p = profile();
    if (p) {
      const use = el('button', `btn${using || two ? '' : ' primary'}`, caption(using ? 'methods.using' : 'methods.use'));
      use.type = 'button';
      use.disabled = using;
      use.addEventListener('click', () => { cubeProfiles.update(p.id, { answers: { method: { ...(p.answers.method || {}), [Hand.get()]: m.id } } }); render(); });
      actions.append(use);
    }
    if (sets.length) {
      const l = el('span', 'method-sets', caption('methods.seeAlgs'));
      for (const s of sets) { const a = el('a', '', s.toUpperCase()); a.href = `algs.html#${s}`; l.append(' ', a); }
      actions.append(l);
    }
    box.append(head, facts, steps, sure, actions);
    return box;
  }

  function renderView() {
    const box = $('method-view'), m = get(open), b = other && other !== open ? get(other) : null, base = b || get('CFOP');
    box.innerHTML = '';
    const cols = el('div', `method-cols${b ? ' two' : ''}`);
    cols.append(column(m, base, !!b));
    if (b) cols.append(column(b, m, true));
    const row = el('div', 'method-actions'), label = el('label', '', `${caption('methods.compare')} `), sel = el('select', 'select');
    sel.id = 'method-other';
    sel.add(new Option('–', ''));
    for (const x of now().methods) if (x.id !== open) sel.add(new Option(nameOf(x.id), x.id));
    sel.value = b ? other : '';
    sel.addEventListener('change', () => { other = sel.value; setHash(); renderView(); });
    label.append(sel);
    row.append(label);
    box.append(cols, row);
    if (m.id !== base.id && m.group !== 'open' && base.group !== 'open') {
      const d = el('details'), h = Hand.get(), f = Pace.factor(h), avg = Pace.FASTEST[h] * f;
      const say = (i) => { const t = (m.gap[i] - base.gap[i]) * f * Pace.FASTEST[h] / now().solver; return Math.abs(t) < 0.05 ? caption('methods.equal.s') : caption(t < 0 ? 'methods.faster.s' : 'methods.slower.s', { t: Math.abs(t).toFixed(1) }); };
      d.append(el('summary', '', caption('methods.numbers')), el('p', '', caption(oneHand() ? 'methods.numbers.oh' : 'methods.numbers.text', { other: nameOf(base.id), avg: avg.toFixed(1), a: say(1), b: say(0) })), el('p', '', caption('methods.numbers.level')));
      d.open = renderView.open;
      d.addEventListener('toggle', () => { renderView.open = d.open; });
      box.append(d);
    }
  }
  function render() { renderList(); renderView(); }
  function setHash() { try { history.replaceState(null, '', `#${open}${other ? `/${other}` : ''}`); } catch (e) { /* file: */ } }
  function show(id) { open = id; if (other === id) other = ''; setHash(); render(); }
  function fromHash() {
    const [a, b] = decodeURIComponent(location.hash.slice(1)).split('/');
    open = get(a) ? a : get(mine()) ? mine() : 'CFOP';
    other = b && b !== open && get(b) ? b : '';
  }

  async function start() {
    const chip = $('profile-chip'), p = profile();
    if (p) { $('profile-name').textContent = p.name; chip.querySelector('.initial').textContent = p.name.slice(0, 1).toUpperCase(); } else chip.hidden = true;
    const read = async (f, how) => { const r = await fetch(f); if (!r.ok) throw new Error(f); return r[how](); };
    try { D = await read('data/methods.json', 'json'); } catch (e) { $('methods-table').textContent = caption('methods.loadFailed'); return; }
    $('methods-hand').textContent = caption('methods.oh', { cfop: D.oh.off.cfop.toFixed(1), roux: D.oh.off.roux.toFixed(1), limit: D.oh.off.limit.toFixed(1) });
    fromHash();
    render();
    $('methods-cap').addEventListener('change', renderList);
    Hand.onChange(render);
    Pace.onChange(renderView);
    document.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!d || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      const rows = [...document.querySelectorAll('.method-row')], b = rows[Math.max(0, Math.min(rows.length - 1, rows.findIndex(x => x.dataset.method === open) + d))];
      if (!b) return;
      e.preventDefault();
      show(b.dataset.method);
      const at = document.querySelector(`.method-row[data-method="${b.dataset.method}"]`);
      at.focus({ preventScroll: true });
      at.scrollIntoView({ block: 'nearest' });
    });
    window.addEventListener('hashchange', () => { fromHash(); render(); });
    const report = $('method-report');
    report.addEventListener('toggle', async () => {
      const body = $('report-body');
      if (!report.open || body.childElementCount) return;
      try { body.innerHTML = await read('data/methods-report.html', 'text'); } catch (e) { body.textContent = caption('methods.loadFailed'); }
    });
  }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start(); }
  return { verdict, use: (d) => { D = d; } };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { MethodsPage };
