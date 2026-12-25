/**
 * The language of the pages: what was chosen on this device, else the browser's. English is what stands in the pages and in captions.js; for Chinese
 * zh.js is loaded beside it, and every fixed word is replaced as it comes onto the page, before it is seen.
 */
'use strict';

const Lang = (() => {
  const KEY = 'cubetree.lang', CHOICES = [['en', 'English'], ['zh', '中文']];
  const page = typeof document !== 'undefined' && typeof MutationObserver !== 'undefined';
  let words = null, captions = null, patterns = [];
  // (kept for the device, not for a profile: it is there before one is)
  const kept = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const usual = () => (typeof navigator !== 'undefined' && /^zh\b/i.test(navigator.language || '') ? 'zh' : 'en');
  const now = () => { const k = kept(); return CHOICES.some(c => c[0] === k) ? k : usual(); };
  // for dates: the browser's own way, where it is in this language
  const locale = () => (now() === usual() ? [] : now() === 'zh' ? 'zh-CN' : 'en');
  function choose(id) {
    if (id === now()) return;
    try { localStorage.setItem(KEY, id); } catch (e) { return; }
    location.reload();
  }

  /** the word in the chosen language, or the same */
  function word(text) {
    if (!words || typeof text !== 'string' || !/[A-Za-z]/.test(text)) return text;
    const t = text.replace(/\s+/g, ' ').trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(words, t)) return words[t];
    if (t.length < 40) for (const [re, to] of patterns) { const m = re.exec(text.trim()); if (m) return to.replace(/\{n?\}/, () => m[1]); }
    // a method and its variant
    const pair = /^([\w-]+): (.+)$/.exec(text.trim());
    if (pair && word(pair[2]) !== pair[2]) return `${pair[1]}：${word(pair[2])}`;
    return text;
  }
  const caption = key => (captions && captions[key]) || null;

  const ATTRIBUTES = ['title', 'placeholder', 'aria-label'], OWN = '.logo,script,style,textarea,[contenteditable]';
  function put(node) {
    const t = node.nodeValue, w = word(t);
    if (w !== t && !(node.parentElement && node.parentElement.closest(OWN))) node.nodeValue = t.replace(t.trim(), () => w);
  }
  function putAttributes(el) { for (const a of ATTRIBUTES) { const t = el.getAttribute(a), w = t && word(t); if (w && w !== t) el.setAttribute(a, w); } }
  function under(node) {
    if (node.nodeType === 3) { put(node); return; }
    if (node.nodeType !== 1) return;
    putAttributes(node);
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (walk.currentNode.nodeType === 3) put(walk.currentNode); else putAttributes(walk.currentNode);
  }
  function use(l) {
    words = l.words; captions = l.captions;
    patterns = Object.entries(words).filter(x => /\{n?\}/.test(x[0])).map(([k, v]) => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{}', '(.+)').replace('{n}', '(\\d+)')}$`, 'i'), v]);
    if (!page) return;
    document.documentElement.lang = 'zh-CN';
    under(document.documentElement);
    new MutationObserver((list) => {
      for (const m of list) if (m.type === 'childList') m.addedNodes.forEach(under); else if (m.type === 'characterData') put(m.target); else putAttributes(m.target);
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  }
  // (written into the page, so that it runs before what follows)
  if (page && document.readyState === 'loading' && now() === 'zh') document.write('<script src="js/zh.js?v=29970710"><\/script>');
  return { CHOICES, now, locale, choose, word, caption, use };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { Lang };
