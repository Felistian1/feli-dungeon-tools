'use strict';
// Saját egérmutató az egész programban: sötét nyíl aranyszegéllyel (2026-12-01).
// A beágyazott eszközökbe (iframe-ek: OCRC, wiki, atlasz…) is beteszi a stílust. Szövegmezőkben marad a szövegkurzor,
// és ahol egy eszköz saját mutatót kér (pl. célkereszt a VTT vásznán, mozgatás), ott az marad.
(() => {
  // a rajz 32×32-es rácson készült, a valódi méretet a PX adja (a hegye a bal felső sarokban, ott kattint)
  const PX = 26, k = PX / 32;
  const arrow = `<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}" viewBox="0 0 32 32"><path d="M2 1.5V23l5.5-5 4 9 4-1.7-3.9-8.7H19z" fill="#1a120c" stroke="#ecd08f" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  const hot = `${Math.round(2 * k)} ${Math.round(2 * k)}`;
  const cur = `url("data:image/svg+xml,${encodeURIComponent(arrow)}") ${hot}`;
  // :where = nulla erősség: ahol egy eszköz saját mutatót ad meg (célkereszt, mozgatás…), az nyer
  const CSS = `:where(html, body, *:not(input, textarea, [contenteditable])) { cursor: ${cur}, auto; }
    :where(a[href], button, summary, select, label, [role="button"], [data-hub]) { cursor: ${cur}, pointer; }
    :is(a[href], button:not(:disabled), summary, select, [role="button"], .hub-card, .btn, .chip, .hf-book, .he-face, .hf-bunny, .hf-cat, .hf-star):not(.adjust .spot, .hd-head *) { cursor: ${cur}, pointer !important; }`;
  function apply(doc) {
    try {
      if (!doc || !doc.documentElement) return;
      if (doc.documentElement.dataset.feliCursor === 'off') return;   // saját mutatót tart meg (pl. scpnet.html)
      let st = doc.getElementById('feliCursor');
      if (!st) { st = doc.createElement('style'); st.id = 'feliCursor'; (doc.head || doc.documentElement).appendChild(st); }
      st.textContent = CSS;
    } catch (e) { /* idegen eredetű keret: kimarad */ }
  }
  function hook(f) {
    if (f.__feliCursor) return; f.__feliCursor = true;
    f.addEventListener('load', () => { try { apply(f.contentDocument); } catch (e) { /* kimarad */ } });
    try { if (f.contentDocument && f.contentDocument.readyState !== 'loading') apply(f.contentDocument); } catch (e) { /* kimarad */ }
  }
  new MutationObserver(ms => {
    for (const m of ms) for (const n of m.addedNodes) {
      if (n.tagName === 'IFRAME') hook(n); else if (n.querySelectorAll) n.querySelectorAll('iframe').forEach(hook);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.querySelectorAll('iframe').forEach(hook);
  apply(document);
  try { localStorage.removeItem('feli.kurzor'); } catch (e) { /* nem kritikus */ }
})();
