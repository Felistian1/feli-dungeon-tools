'use strict';
// Nyelvváltás (magyar / angol). A program forrásszövegei magyarok; angol módban a megjelenő szövegeket
// (szövegcsomópontok, title / placeholder / aria-label, alert / confirm / prompt, vászonra írt szöveg)
// szótár alapján cseréli. A szótár a i18n-en-*.js fájlokban van: pontos egyezés + {} helyettesítős minták.
(() => {
  const KEY = 'feli-vtt-lang';
  let lang = 'hu';
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'hu'; } catch (e) { /* nem kritikus */ }

  const dict = new Map();
  const patterns = [];
  const cache = new Map();
  const missing = new Set();
  const esc = s => s.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');

  function add(obj) {
    Object.keys(obj).forEach(key => {
      const k = key.trim(), to = String(obj[key]).trim();
      if (!k) return;
      if (k.includes('{}') || k.includes('{#}')) {
        // {} = bármi, {#} = csak számjegyek
        const re = new RegExp('^' + k.split(/(\{\}|\{#\})/).map(p => (p === '{}' ? '(.+?)' : p === '{#}' ? '(\\d+)' : esc(p))).join('') + '$', 's');
        patterns.push({ re, to, len: k.length });
      } else dict.set(k, to);
    });
    patterns.sort((a, b) => b.len - a.len);
    cache.clear();
  }

  function lookup(core) {
    if (dict.has(core)) return dict.get(core);
    for (const p of patterns) {
      const m = core.match(p.re);
      if (m) return p.to.replace(/\{(\d)\}/g, (x, i) => tr(m[Number(i)]));
    }
    return null;
  }

  // Egy szöveg fordítása (a körülvevő szóközöket megtartja).
  function tr(s) {
    if (lang !== 'en' || typeof s !== 'string' || !s) return s;
    if (cache.has(s)) return cache.get(s);
    const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    const core = s.trim();
    let out = core ? lookup(core) : null;
    if (out == null && core) {
      // összetett szöveg: sortörések és " · " tagolás szerint részenként
      const seps = [/(\n)/, /( · )/, /( — )/, /(: )/];
      for (const sep of seps) {
        const parts = core.split(sep);
        if (parts.length > 1) {
          let changed = false;
          const res = parts.map((p, i) => { if (i % 2) return p; const t = lookup(p.trim()); if (t != null) { changed = true; return p.replace(p.trim(), () => t); } return p; });
          if (changed) { out = res.join(''); break; }
        }
      }
    }
    if (out == null) {
      out = core;
      if (core.length > 1 && /[A-Za-zÁ-űá-ű]/.test(core) && missing.size < 3000) missing.add(core);
    }
    const res = lead + out + tail;
    if (cache.size > 5000) cache.clear();
    cache.set(s, res);
    return res;
  }

  // ═══ DOM ═══════════════════════════════════════════════════════
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  const origText = new WeakMap();
  const origAttr = new WeakMap();
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'NOSCRIPT']);
  const skipEl = el => !el || SKIP.has(el.tagName) || (el.closest && el.closest('[data-no-i18n]'));

  function procText(n) {
    const el = n.parentNode;
    if (!el || skipEl(el)) return;
    const v = n.nodeValue, o = origText.get(n);
    if (lang === 'en') {
      if (o && v === o.en) return;
      if (!v.trim()) return;
      const t = tr(v);
      if (t !== v) { origText.set(n, { hu: v, en: t }); n.nodeValue = t; } else if (o) origText.delete(n);
    } else if (o && v === o.en) { n.nodeValue = o.hu; origText.delete(n); }
  }
  function procAttr(el, name) {
    if (skipEl(el)) return;
    const v = el.getAttribute(name);
    if (v == null) return;
    let map = origAttr.get(el); if (!map) { map = {}; origAttr.set(el, map); }
    const o = map[name];
    if (lang === 'en') {
      if (o && v === o.en) return;
      const t = tr(v);
      if (t !== v) { map[name] = { hu: v, en: t }; el.setAttribute(name, t); } else if (o) delete map[name];
    } else if (o && v === o.en) { el.setAttribute(name, o.hu); delete map[name]; }
  }
  function procTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { procText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) { ATTRS.forEach(a => root.hasAttribute(a) && procAttr(root, a)); if (skipEl(root)) return; }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = walker.nextNode();
    while (n) {
      if (n.nodeType === 3) procText(n);
      else if (SKIP.has(n.tagName)) { n = skipSubtree(walker, n); continue; }
      else ATTRS.forEach(a => n.hasAttribute(a) && procAttr(n, a));
      n = walker.nextNode();
    }
  }
  function skipSubtree(walker, node) { let n = walker.nextSibling(); if (n) return n; walker.currentNode = node; while (!walker.nextSibling()) { if (!walker.parentNode()) return null; } return walker.currentNode; }

  let observer = null;
  function observe() {
    if (observer) return;
    observer = new MutationObserver(muts => {
      for (const m of muts) {
        if (m.type === 'characterData') procText(m.target);
        else if (m.type === 'attributes') procAttr(m.target, m.attributeName);
        else m.addedNodes.forEach(n => procTree(n));
      }
    });
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function apply() {
    document.documentElement.lang = lang;
    procTree(document.documentElement);
    updateButtons();
    document.dispatchEvent(new CustomEvent('feli:lang', { detail: { lang } }));
  }

  function setLang(next) {
    next = next === 'en' ? 'en' : 'hu';
    if (next === lang) return;
    lang = next; cache.clear();
    try { localStorage.setItem(KEY, lang); } catch (e) { /* nem kritikus */ }
    apply();
  }

  // ═══ Nyelvváltó gombok ═════════════════════════════════════════
  const buttons = [];
  function makeButton(cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.setAttribute('data-no-i18n', '');
    b.addEventListener('click', e => { e.stopPropagation(); setLang(lang === 'en' ? 'hu' : 'en'); });
    buttons.push(b); updateButtons();
    return b;
  }
  function updateButtons() {
    buttons.forEach(b => {
      b.textContent = lang === 'en' ? '🌐 EN' : '🌐 HU';
      b.title = lang === 'en' ? 'Language: English (click for Magyar)' : 'Nyelv: magyar (kattints az angolhoz)';
    });
  }
  function buildButtons() {
    const actions = document.querySelector('.top-actions');
    if (actions && !document.getElementById('langBtn')) { const b = makeButton('ghost lang-btn'); b.id = 'langBtn'; actions.appendChild(b); }
    const picker = document.querySelector('.system-picker-dialog');
    if (picker && !document.getElementById('langBtnPicker')) { const b = makeButton('ghost lang-btn lang-btn-picker'); b.id = 'langBtnPicker'; picker.appendChild(b); }
  }

  // ═══ Beépített ablakok és vászon ═══════════════════════════════
  const nativeAlert = window.alert.bind(window), nativeConfirm = window.confirm.bind(window), nativePrompt = window.prompt.bind(window);
  window.alert = m => nativeAlert(tr(String(m)));
  window.confirm = m => nativeConfirm(tr(String(m)));
  window.prompt = (m, d) => nativePrompt(tr(String(m)), d);
  const C2D = window.CanvasRenderingContext2D && window.CanvasRenderingContext2D.prototype;
  if (C2D) ['fillText', 'strokeText', 'measureText'].forEach(fn => {
    const orig = C2D[fn];
    C2D[fn] = function (text, ...rest) { return orig.call(this, lang === 'en' ? tr(String(text)) : text, ...rest); };
  });

  window.FeliI18n = {
    add, tr, setLang,
    get lang() { return lang; },
    missing: () => [...missing].sort(),
    apply
  };

  function start() {
    buildButtons();
    observe();
    if (lang === 'en') apply(); else document.documentElement.lang = 'hu';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(start, 0));
  else start();
  // az app.js és a modulok a betöltésük végén építik a felületet: újabb pillanatban is pótoljuk
  window.addEventListener('load', () => { buildButtons(); if (lang === 'en') apply(); });
})();
