/**
 * This session: the answers of the drill on screen, the newest first. One press takes an answer out, one brings it back; the drill that is shown says
 * what they are and what taking out means (drill.js, train.js).
 */
'use strict';

const TrainSession = (() => {
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  // of: { list(): [{ id, name, text, bad, t: seconds, out, try }], takeOut(...ids), bringBack(id), again(id): shows it once more }
  let of = null, rows = [], at = null, taken = [], drawn = new Map();

  const sumOf = (l) => {
    const n = l.length, missed = l.filter(r => r.bad).length, times = l.filter(r => r.t > 0 && !r.bad).map(r => r.t);
    return [caption(missed ? 'session.count.missed' : 'session.count', { n, missed }), times.length > 1 ? caption('session.average', { t: (times.reduce((a, b) => a + b, 0) / times.length).toFixed(2) }) : ''].filter(Boolean).join(', ');
  };
  function row(r) {
    const li = el('li', 'session-row'), name = el(of.again ? 'button' : 'span', 'session-name', r.name), x = el('button', r.out ? 'chip session-back' : 'session-out', r.out ? caption(r.try ? 'session.countIt' : 'session.back') : '×');
    if (of.again) { name.type = 'button'; name.title = caption('session.again'); name.addEventListener('click', (e) => { at = r.id; of.again(r.id); refresh(); if (e.detail) name.blur(); }); }
    x.type = 'button';
    if (!r.out) { x.title = caption('session.out'); x.setAttribute('aria-label', caption('session.out.of', { name: r.name })); }
    x.addEventListener('click', (e) => { if (r.out) back([r.id]); else out([r.id]); if (e.detail) x.blur(); });
    if (r.bad) li.dataset.bad = '1';
    if (r.out) li.dataset.out = r.try ? 'try' : '1';
    li.append(name, el('span', 'session-text', r.text), x);
    return li;
  }
  function refresh() {
    if (!of) return;
    const box = $('session-list'), was = document.activeElement, held = box.contains(was) ? [was.closest('li').dataset.id, was.className.includes('session-name') ? '.session-name' : 'button:last-child'] : null, before = drawn;
    rows = of.list();
    if (at && !rows.some(r => r.id === at)) at = null;
    drawn = new Map();
    for (const r of rows) {
      const key = JSON.stringify([r.name, r.text, r.bad, r.out, r.try]), old = before.get(r.id), li = old && old.key === key ? old.li : row(r);
      li.dataset.id = r.id;
      if (r.id === at) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
      drawn.set(r.id, { key, li });
    }
    box.replaceChildren(...[...drawn.values()].map(x => x.li));
    if (held) { const li = drawn.get(held[0]), b = li && li.li.querySelector(held[1]); if (b) b.focus({ preventScroll: true }); }
    const counted = rows.filter(r => !r.out);
    $('session-sum').textContent = counted.length ? sumOf(counted) : '';
    $('session-tries').hidden = !rows.some(r => r.try);
    $('session-foot').hidden = !counted.length && !taken.length;
    $('session-all').hidden = counted.length < 2;
    $('session').dataset.empty = rows.length ? '' : '1';
    const open = $('session').dataset.open === '1', t = $('session-toggle');
    t.textContent = open ? caption('session.close') : caption('session.open', { n: rows.length });
    t.setAttribute('aria-expanded', String(open));
  }
  function out(ids) { if (!ids.length) return; of.takeOut(...ids); taken.push(ids); refresh(); }
  function back(ids) { for (const id of ids) of.bringBack(id); taken = taken.map(l => l.filter(id => !ids.includes(id))).filter(l => l.length); refresh(); }
  const last = () => { const r = rows.find(x => !x.out); if (r) out([r.id]); };
  function move(d) {
    const i = rows.findIndex(r => r.id === at), k = Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + d));
    at = rows[k].id;
    refresh();
    drawn.get(at).li.scrollIntoView({ block: 'nearest' });
  }
  /** backspace: the last one out, again: the one before it; Z: back again. True when the key was for the list */
  function key(e) {
    if (!of || !rows.length) return false;
    const k = e.key.toLowerCase(), z = e.code === 'KeyZ' || k === 'z';
    if (e.key === 'Backspace' || (z && e.altKey)) last();
    else if (z && taken.length) back(taken[taken.length - 1]);
    else if (e.key === 'ArrowDown') move(1);
    else if (e.key === 'ArrowUp') move(-1);
    else if (e.key === 'Enter' && at && of.again && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) of.again(at);
    else return false;
    e.preventDefault();
    return true;
  }
  /** the list of another drill */
  function open(source) { of = source; at = null; taken = []; drawn = new Map(); $('session').hidden = !source; if (source) refresh(); }
  let ready = false;
  function init() {
    if (ready) return;
    ready = true;
    $('session-all').addEventListener('click', (e) => { out(rows.filter(r => !r.out).map(r => r.id)); if (e.detail) e.target.blur(); });
    $('session-toggle').addEventListener('click', () => { const s = $('session'); s.dataset.open = s.dataset.open === '1' ? '' : '1'; refresh(); });
    document.addEventListener('keydown', (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || (e.altKey && e.code !== 'KeyZ') || document.querySelector('dialog[open]') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      key(e);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return { open, refresh, get rows() { return rows; } };
})();
