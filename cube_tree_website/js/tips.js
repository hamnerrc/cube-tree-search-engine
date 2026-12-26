/**
 * Advice that fits every solver, a place of its own in the Trainer: a topic, two or three sentences, and the drill for it. The critique of filmed solves leads here (#tip/lookahead).
 */
'use strict';

const Tips = (() => {
  // the drill each is practiced with; none: on a real cube
  const TOPICS = { first: 'ahead', lookahead: 'ahead', slow: '', predict: 'ahead', crosses: 'step/cross', choice: 'choice', slots: 'choice', last2: 'choice', edges: 'edges', find: '', recognition: 'recognition', algs: 'algs', practice: '' };
  const { el } = TrainFrame; let topic = 'first';
  function lists(box) {
    const ul = box.appendChild(el('ul', 'set-list tip-list'));
    for (const id of Object.keys(TOPICS)) {
      const b = ul.appendChild(el('li')).appendChild(el('button', 'set-item')); b.type = 'button'; b.dataset.tip = id; b.append(el('span', 'set-name', caption(`tips.${id}`))); if (id === topic) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', () => { location.hash = `tip/${id}`; });
    }
  }
  TrainFrame.add({
    id: 'tips', at: kind => kind === 'tip', name: () => caption('tips.title'), offered: () => true, of: () => caption(`tips.${topic}`),
    init: async () => {}, open: async (kind, id) => { if (kind === 'tip' && id in TOPICS) topic = id; return true; }, refresh: async () => {},
    settings: () => [], lists, intro: () => caption(`tips.${topic}.text`).split('\n').map(t => el('p', '', t)),
    cant: () => (TOPICS[topic] ? '' : caption('tips.cube')), leads: () => { location.hash = TOPICS[topic]; },
    start() {}, tap() {}, foot: () => ({}), paint: () => ({ question: '', cube: false }), close() {},
  });
  return { TOPICS };
})();
