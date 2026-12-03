'use strict';
// Rétegek (Roll20-szerű) kezelőfelülete:
//   🗺 Térkép-réteg: a térkép része (bútor, fa, díszlet) – legalul, nem akad bele a kijelölésbe
//   ⬢ Token-réteg: a szokásos tokenek
//   👁 GM-réteg: csak a GM látja (előkészített szörnyek, csapdák, jegyzetek); az itt rajzolt
//      rajz, alakzat és felirat is GM-titok. A játékos nézetbe és a Player exportba nem kerül át.
// A GM mindig csak az aktív réteg tokenjeit jelöli ki és mozgatja.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A || !A.setActiveLayer) return;
  if (A.isPlayerWindow()) return;
  const $ = id => document.getElementById(id);
  const LAYERS = [
    ['map', '🗺', 'Térkép', 'Térkép-réteg: díszletek, bútorok, a térkép részei. Legalul vannak, és csak ezen a rétegen jelölhetők ki.'],
    ['token', '⬢', 'Token', 'Token-réteg: a szokásos tokenek (alapértelmezett).'],
    ['gm', '👁', 'GM', 'GM-réteg: csak te látod. Az itt rajzolt rajz, alakzat és felirat is GM-titok.']
  ];
  const label = k => { const l = LAYERS.find(x => x[0] === k) || LAYERS[1]; return `${l[1]} ${l[2]}`; };
  const isGm = () => A.getState().role === 'gm' && !A.isPlayerView();
  const scene = () => A.activeScene();
  const selectedToken = () => scene().tokens.find(t => t.id === A.getState().selectedTokenId) || null;

  // ── Rétegváltó a vászon eszköztárán ──────────────────────────
  const bar = document.createElement('span');
  bar.className = 'layer-switch';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Aktív réteg');
  LAYERS.forEach(([k, icon, name, tip]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.layer = k; b.title = tip;
    b.textContent = `${icon} ${name}`;
    b.addEventListener('click', () => switchTo(k));
    bar.appendChild(b);
  });
  const anchor = $('sharePointerBtn');
  if (anchor) anchor.parentNode.insertBefore(bar, anchor);

  function switchTo(k) {
    A.setActiveLayer(k);
    A.setStatus(k === 'gm' ? 'Aktív réteg: 👁 GM – csak te látod; az új rajzok, alakzatok és feliratok is GM-titkok.'
      : k === 'map' ? 'Aktív réteg: 🗺 Térkép – a díszletek jelölhetők ki és mozgathatók.'
      : 'Aktív réteg: ⬢ Token.');
  }

  // ── Réteg-választó a kijelölt token szerkesztőjében ──────────
  function mkSelect(id, withKeep) {
    const s = document.createElement('select');
    s.id = id;
    if (withKeep) { const o = document.createElement('option'); o.value = '__'; o.textContent = '— változatlan —'; s.appendChild(o); }
    LAYERS.forEach(([k, icon, name]) => { const o = document.createElement('option'); o.value = k; o.textContent = `${icon} ${name}`; s.appendChild(o); });
    return s;
  }
  const tokSel = mkSelect('tokLayer');
  const tokField = document.createElement('label');
  tokField.className = 'field';
  tokField.append('Réteg', tokSel);
  $('tokLocked')?.closest('label')?.insertAdjacentElement('afterend', tokField);

  function moveTokens(ids, layer) {
    const toks = scene().tokens.filter(t => ids.includes(t.id) && t.layer !== layer);
    if (!toks.length) return;
    A.pushHistory('Réteg váltás');
    toks.forEach(t => { t.layer = layer; });
    A.save();
    // a token kijelölve marad: az aktív réteg követi
    A.setActiveLayer(layer);
    A.syncUi(); A.render();
    A.setStatus(`${toks.length === 1 ? (toks[0].name || 'Token') : toks.length + ' token'} → ${label(layer)} réteg`);
  }
  tokSel.addEventListener('change', () => { const t = selectedToken(); if (t) moveTokens([t.id], tokSel.value); });

  // ── Tömeges szerkesztés ─────────────────────────────────────
  const bulkSel = mkSelect('bulkLayer', true);
  const bulkField = document.createElement('label');
  bulkField.className = 'field grow';
  bulkField.append('Réteg', bulkSel);
  const bulkLockedField = $('bulkLocked')?.closest('label');
  if (bulkLockedField) bulkLockedField.insertAdjacentElement('afterend', bulkField);
  bulkSel.addEventListener('change', () => {
    if (bulkSel.value === '__') return;
    moveTokens(A.selectedTokenIds(), bulkSel.value);
    bulkSel.value = '__';
  });

  // ── Körmenü: Réteg ──────────────────────────────────────────
  A.registerRadialAction({
    id: 'layer', emoji: '🗂', label: 'Réteg',
    run(tokenId, sx, sy) {
      const t = scene().tokens.find(x => x.id === tokenId);
      if (!t) return;
      document.getElementById('layerPopup')?.remove();
      const z = A.uiZoom();
      const pop = document.createElement('div');
      pop.id = 'layerPopup'; pop.className = 'actions-popup';
      pop.style.left = (sx / z + 16) + 'px'; pop.style.top = (sy / z - 20) + 'px';
      const h = document.createElement('div'); h.className = 'actions-title'; h.textContent = `${t.name || 'Token'} · réteg`; pop.appendChild(h);
      LAYERS.forEach(([k, icon, name, tip]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost' + (t.layer === k ? ' active' : '');
        const n = document.createElement('strong'); n.textContent = `${icon} ${name}${t.layer === k ? ' ✓' : ''}`;
        const s = document.createElement('small'); s.textContent = tip.split(':')[1]?.trim().split('.')[0] || '';
        b.append(n, s);
        b.addEventListener('click', () => { pop.remove(); const ids = A.selectedTokenIds().includes(t.id) ? A.selectedTokenIds() : [t.id]; moveTokens(ids, k); });
        pop.appendChild(b);
      });
      document.body.appendChild(pop);
      const away = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', away, true); } };
      setTimeout(() => document.addEventListener('mousedown', away, true), 0);
      document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { pop.remove(); document.removeEventListener('keydown', esc); } });
    }
  });

  // ── Frissítés ────────────────────────────────────────────────
  function refresh() {
    const gm = isGm();
    bar.classList.toggle('hidden', !gm);
    const active = A.getActiveLayer();
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.layer === active));
    document.body.dataset.layer = gm ? active : 'token';
    const t = selectedToken();
    if (t) tokSel.value = t.layer || 'token';
    tokField.classList.toggle('hidden', !gm);
    bulkField.classList.toggle('hidden', !gm);
  }
  document.addEventListener('feli:sync', refresh);
  document.addEventListener('feli:layer', refresh);
  refresh();
})();
