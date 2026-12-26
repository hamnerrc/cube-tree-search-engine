/**
 * Solves out of a csTimer file (js/cstimer-file.js reads it): the sessions to take are chosen, each becomes a group on the Solves page.
 * A solve needs its scramble to be kept; the turns of a smart cube come along where they end solved. Loaded when a file is there.
 */
'use strict';

const SolvesAdd = (() => {
  const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const MINE = ['333', '333oh'], day = t => new Date(t).toLocaleDateString(Lang.locale(), { dateStyle: 'medium' });
  // two equal quarter turns in a row are one half turn already; each rotation stands where it was made
  function written(x) { if (!x.moves) return ''; const t = CsTimerFile.turns(x); return t.ok ? [t.hold, ...t.turns.map(y => y.move)].filter(Boolean).join(' ') : ''; }
  // one solve as the history has it
  function solve(x, group, hand, method) {
    const dnf = x.penalty === 'DNF', time = x.time === null ? 0 : Math.round((x.time + (dnf ? 0 : x.penalty || 0)) * 1000) / 1000, title = [dnf ? `DNF${time ? ` (${time.toFixed(2)})` : ''}` : x.penalty === 2 ? '+2' : '', x.comment.trim().replace(/\s+/g, ' ').slice(0, 100)].filter(Boolean).join(' · ');
    return { t: x.date || 0, scramble: x.scramble.replace(/&sup2;/g, '2').replace(/\s+/g, ' ').trim(), text: written(x), hand, ...(method ? { method } : {}), ...(title ? { title } : {}), ...(!dnf && time ? { result: time } : {}), group };
  }
  /** what a file holds for this page: { rows: [{ name, hand, solves: with a scramble, all: how many, from, to, turns }], others: sessions of other puzzles or of parts, skipped } */
  function look(text) {
    const { sessions, skipped } = CsTimerFile.read(text), rows = [], names = new Map(); let others = 0;
    for (const s of sessions) {
      // (a session of unknown kind counts by its scrambles)
      const event = s.event || (s.solves.filter(x => /^([URFDLB]w?['2]?\s*){12,30}$/.test(x.scramble)).length * 2 > s.solves.length ? '333' : null);
      if (!MINE.includes(event)) { others++; continue; }
      const l = s.solves.filter(x => x.scramble), dates = s.solves.map(x => x.date).filter(Boolean), n = (names.get(s.name) || 0) + 1; names.set(s.name, n);
      const name = `csTimer${s.name === null ? '' : ` ${s.name}`}${n > 1 ? ` (${n})` : ''}`.slice(0, 60);
      rows.push({ name, hand: event === '333oh' || /\b(oh|one.?hand)/i.test(s.name) ? 'oh' : '2h', solves: l, all: s.solves.length, from: Math.min(...dates), to: Math.max(...dates), turns: l.filter(x => x.moves).length });
    }
    return { rows, others, skipped: skipped.reduce((n, x) => n + x.count, 0) };
  }

  let dlg = null;
  function box(key) {
    if (dlg) dlg.remove();
    dlg = document.body.appendChild(el('dialog', 'popup export-dialog')); dlg.setAttribute('aria-labelledby', 'add-title');
    const head = dlg.appendChild(el('div', 'popup-head')), title = head.appendChild(el('h2', '', caption(key))), close = head.appendChild(el('button', 'close-x', '×')), body = dlg.appendChild(el('div', 'export-body'));
    title.id = 'add-title'; close.type = 'button'; close.setAttribute('aria-label', 'close'); close.addEventListener('click', () => dlg.close()); return body;
  }
  /** the times of csTimer, pasted as text: use(text); or as a file: pick() */
  function ask({ use, pick }) {
    const body = box('add.times'), text = body.appendChild(el('textarea', 'add-paste')), foot = body.appendChild(el('div', 'export-foot')), said = foot.appendChild(el('span', 'facts')), file = foot.appendChild(el('button', 'btn', caption('add.file'))), d = dlg;
    text.id = 'add-paste'; text.rows = 6; text.placeholder = caption('add.paste'); text.setAttribute('aria-label', caption('add.paste')); text.spellcheck = false; said.setAttribute('role', 'status'); file.type = 'button'; file.id = 'add-file';
    file.addEventListener('click', () => { d.close(); pick(); });
    text.addEventListener('input', () => { if (look(text.value).rows.some(r => r.solves.length)) { d.close(); use(text.value); } else said.textContent = text.value.trim() ? caption('add.paste.none') : ''; });
    d.showModal(); text.focus();
  }
  /** asks which sessions to add, then add(solves) -> how many were new; done(group) once they are there */
  async function open(text, { method, add, done }) {
    const x = look(text);
    const body = box('add.title');
    const note = body.appendChild(el('p', 'own-note')); note.setAttribute('role', 'status');
    const table = body.appendChild(el('div', 'add-rows')), foot = body.appendChild(el('div', 'export-foot')), said = foot.appendChild(el('span', 'facts')), go = foot.appendChild(el('button', 'btn primary'));
    go.type = 'button';
    const rows = x.rows.filter(r => r.solves.length);
    rows.forEach((r) => {
      const l = table.appendChild(el('label', 'add-row')), i = l.appendChild(el('input')); i.type = 'checkbox'; i.checked = true; r.box = i;
      const when = Number.isFinite(r.from) ? (day(r.from) === day(r.to) ? day(r.from) : `${day(r.from)} – ${day(r.to)}`) : '';
      l.append(el('span', 'name', r.name.replace(/^csTimer /, '')), el('span', 'hand', r.hand.toUpperCase()), el('span', 'n', caption(r.solves.length === 1 ? 'solves.count.one' : 'solves.count', { n: r.solves.length.toLocaleString() })), el('span', 'when', when));
      if (r.turns) l.append(el('small', '', caption('add.turns', { n: r.turns.toLocaleString() })));
    });
    const without = x.rows.reduce((n, r) => n + r.all - r.solves.length, 0);
    note.textContent = rows.length ? caption('add.text') : caption('add.none');
    said.textContent = [without && caption('add.without', { n: without.toLocaleString() }), x.others && caption(x.others === 1 ? 'add.others.one' : 'add.others', { n: x.others }), x.skipped && caption('add.skipped', { n: x.skipped.toLocaleString() })].filter(Boolean).join(' ');
    const count = () => { const n = rows.filter(r => r.box.checked).reduce((s, r) => s + r.solves.length, 0); go.disabled = !n; go.hidden = !rows.length; go.textContent = caption(n === 1 ? 'add.go.one' : 'add.go', { n: n.toLocaleString() }); };
    table.addEventListener('change', count); count();
    go.addEventListener('click', async () => {
      const take = rows.filter(r => r.box.checked), out = []; go.disabled = true; rows.forEach((r) => { r.box.disabled = true; });
      note.textContent = caption('add.working');
      let k = 0;
      for (const r of take) for (const s of r.solves) { out.push(solve(s, r.name, r.hand, method(r.hand))); if (++k % 200 === 0) await new Promise(ok => setTimeout(ok)); }
      let n; try { n = await add(out); } catch (e) { n = null; }
      if (n === null) { note.textContent = caption('add.failed'); rows.forEach((r) => { r.box.disabled = false; }); count(); return; }
      dlg.close(); done(take.length === 1 ? take[0].name : '', n, out.length);
    });
    dlg.showModal(); (rows.length ? go : close).focus();
  }
  return { ask, open, look, solve };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { SolvesAdd };
