'use strict';
// Beérkezett képek: sok kép/videó egyszerre érkezhet ide (drag & drop vagy fájlválasztó),
// és innen rakhatod át őket az asset könyvtárba, a token könyvtárba vagy a jelenetre.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const state = () => A.getMainState();
  const inbox = () => { const s = state(); if (!Array.isArray(s.inbox)) s.inbox = []; return s.inbox; };
  const isGm = () => state().role === 'gm' && !A.isPlayerWindow();
  const selected = new Set();
  const BIG = 1200, SMALL = 420;

  const guessKind = it => (it.video || Math.max(it.w, it.h) >= BIG) ? 'map' : Math.max(it.w, it.h) <= SMALL ? 'token' : 'prop';
  const KIND_LABEL = { map: '🗺 térkép', token: '🧍 token', prop: '📦 tárgy' };

  const ACTIONS = [
    ['', 'Áthelyezés ide…'],
    ['asset-map', '🗺 Asset könyvtár: térkép'],
    ['asset-prop', '📦 Asset könyvtár: tárgy (prop)'],
    ['token-lib', '🧍 Token könyvtár: sablon'],
    ['scene-map', '▶ Térképként a jelenetre (csak egy)'],
    ['scene-token', '▶ Tokenként a jelenetre'],
    ['delete', '✕ Törlés']
  ];

  // ── Képek feldolgozása ────────────────────────────────────────
  function loadImage(src) { return new Promise(resolve => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = src; }); }

  async function resizeDataUrl(src, maxDim, quality = 0.9) {
    const im = await loadImage(src);
    if (!im) return src;
    const k = Math.min(1, maxDim / Math.max(im.naturalWidth, im.naturalHeight));
    if (k >= 1) return src;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', quality);
  }

  let busy = false;
  async function addFiles(files) {
    if (!isGm()) { A.setStatus('Képeket a Beérkezett közé csak GM módban lehet tenni.'); return; }
    const list = Array.from(files || []).filter(f => /^image\//.test(f.type) || /^video\/(mp4|webm)$/.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|avif|mp4|webm)$/i.test(f.name)).slice(0, 80);
    if (!list.length) { A.setStatus('Nem találtam képet vagy videót a fájlok között.'); return; }
    if (busy) { A.setStatus('Egy korábbi betöltés még tart, várj egy kicsit.'); return; }
    busy = true;
    A.pushHistory('Beérkezett képek');
    let ok = 0, skipped = 0;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      A.setStatus(`Képek betöltése: ${i + 1} / ${list.length}…`);
      try {
        if (f.size > 40 * 1024 * 1024) { skipped++; continue; }
        const video = /^video\//.test(f.type) || /\.(mp4|webm)$/i.test(f.name);
        const src = video ? await A.readFileAsDataUrl(f) : await A.fileToDataUrl(f, { maxDimension: 2800, quality: 0.82 });
        let w = 0, h = 0;
        if (!video) { const im = await loadImage(src); if (im) { w = im.naturalWidth; h = im.naturalHeight; } }
        inbox().push({ id: A.uid(), name: f.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'kép', src, w, h, video });
        ok++;
      } catch (err) { console.warn('Kép betöltése sikertelen:', f.name, err); skipped++; }
    }
    busy = false;
    A.save(); render();
    A.setStatus(`${ok} kép a Beérkezett közé került${skipped ? ` (${skipped} kimaradt: túl nagy vagy hibás)` : ''}.`);
  }

  // ── Áthelyezés ────────────────────────────────────────────────
  async function moveItem(it, action) {
    const name = it.name || 'kép';
    if (action === 'asset-map') { A.createAsset('map', it.src, name); return true; }
    if (action === 'asset-prop') { if (it.video) return false; A.createAsset('prop', await resizeDataUrl(it.src, 1024, 0.88), name); return true; }
    if (action === 'token-lib') {
      if (it.video) return false;
      A.createLibraryEntry(await resizeDataUrl(it.src, 512, 0.9));
      const e = A.selectedLibraryEntry(); if (e) e.name = name;
      A.save(); A.renderLibrary(); return true;
    }
    if (action === 'scene-token') {
      if (it.video) return false;
      A.addToken(await resizeDataUrl(it.src, 512, 0.9));
      const t = A.activeScene().tokens.at(-1); if (t) { t.name = A.uniqueTokenName(name, true); }
      A.save(); A.syncUi(); A.render(); return true;
    }
    if (action === 'scene-map') { A.setSceneMapSrc(it.src); return true; }
    if (action === 'delete') return true;
    return false;
  }

  async function applyTo(ids, action) {
    if (!action) return;
    const items = inbox().filter(i => ids.includes(i.id));
    if (!items.length) return;
    if (action === 'scene-map' && items.length > 1) { A.setStatus('Térképként a jelenetre egyszerre csak egy kép tehető.'); return; }
    if (action === 'delete' && items.length > 1 && !confirm(`Törlöd a kijelölt ${items.length} képet?`)) return;
    A.pushHistory('Beérkezett képek áthelyezése');
    let done = 0, bad = 0;
    for (const it of items) {
      try { if (await moveItem(it, action)) { state().inbox = inbox().filter(x => x.id !== it.id); selected.delete(it.id); done++; } else bad++; }
      catch (err) { console.warn(err); bad++; }
    }
    A.save(); render();
    const where = { 'asset-map': 'az asset könyvtárba (térkép)', 'asset-prop': 'az asset könyvtárba (tárgy)', 'token-lib': 'a token könyvtárba', 'scene-map': 'a jelenetre', 'scene-token': 'a jelenetre tokenként', delete: 'a kukába' }[action];
    A.setStatus(`${done} kép átkerült ${where}.${bad ? ` ${bad} nem alkalmazható (pl. videó tokenként).` : ''}`);
  }

  // ── Megjelenítés ──────────────────────────────────────────────
  function actionSelect(extraClass) {
    const s = document.createElement('select'); s.className = extraClass || '';
    ACTIONS.forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; s.appendChild(o); });
    return s;
  }

  function updateBulk() {
    if ($('inboxSelCount')) $('inboxSelCount').textContent = String(selected.size);
    const all = $('inboxAll');
    if (all) { const n = inbox().length; all.checked = n > 0 && selected.size === n; all.indeterminate = selected.size > 0 && selected.size < n; }
  }

  function render() {
    const grid = $('inboxGrid'); if (!grid) return;
    const panel = grid.closest('.inbox-panel');
    panel?.classList.toggle('hidden', !isGm());
    const items = inbox();
    for (const id of [...selected]) if (!items.some(i => i.id === id)) selected.delete(id);
    $('inboxTools')?.classList.toggle('hidden', !items.length);
    grid.innerHTML = '';
    if (!items.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'A Beérkezett üres.'; grid.appendChild(p); updateBulk(); return; }
    items.forEach(it => {
      const card = document.createElement('div'); card.className = 'inbox-card' + (selected.has(it.id) ? ' sel' : '');
      const top = document.createElement('div'); top.className = 'inbox-top';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = selected.has(it.id);
      cb.addEventListener('change', () => { if (cb.checked) selected.add(it.id); else selected.delete(it.id); card.classList.toggle('sel', cb.checked); updateBulk(); });
      const badge = document.createElement('span'); badge.className = 'inbox-badge'; badge.textContent = KIND_LABEL[guessKind(it)] + (it.w ? ` · ${it.w}×${it.h}` : (it.video ? ' · videó' : ''));
      top.append(cb, badge);
      const thumb = document.createElement('div'); thumb.className = 'inbox-thumb';
      if (it.video) thumb.textContent = '🎞';
      else { const im = document.createElement('img'); im.src = it.src; im.alt = it.name; im.loading = 'lazy'; thumb.appendChild(im); }
      const name = document.createElement('input'); name.type = 'text'; name.className = 'inbox-name'; name.value = it.name; name.maxLength = 60;
      name.addEventListener('input', () => { it.name = name.value; A.save(); });
      const sel = actionSelect('inbox-action');
      sel.addEventListener('change', () => { const v = sel.value; sel.value = ''; applyTo([it.id], v); });
      card.append(top, thumb, name, sel);
      grid.appendChild(card);
    });
    updateBulk();
  }

  // ── Bekötés ───────────────────────────────────────────────────
  const bulk = $('inboxBulkAction');
  if (bulk) ACTIONS.forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; bulk.appendChild(o); });
  $('inboxFileInput')?.addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
  $('inboxAll')?.addEventListener('change', e => { selected.clear(); if (e.target.checked) inbox().forEach(i => selected.add(i.id)); render(); });
  $('inboxSelBig')?.addEventListener('click', () => { selected.clear(); inbox().filter(i => guessKind(i) === 'map').forEach(i => selected.add(i.id)); render(); });
  $('inboxSelSmall')?.addEventListener('click', () => { selected.clear(); inbox().filter(i => guessKind(i) === 'token').forEach(i => selected.add(i.id)); render(); });
  $('inboxBulkApply')?.addEventListener('click', () => {
    if (!selected.size) { A.setStatus('Jelölj ki legalább egy képet.'); return; }
    if (!bulk.value) { A.setStatus('Válaszd ki, hová kerüljenek a kijelölt képek.'); return; }
    applyTo([...selected], bulk.value);
  });

  const dz = $('inboxDrop');
  const target = dz?.closest('.inbox-panel') || dz;
  const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files');
  if (target) {
    let depth = 0;
    target.addEventListener('dragenter', e => { if (!hasFiles(e)) return; e.preventDefault(); depth++; dz.classList.add('over'); });
    target.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    target.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) dz.classList.remove('over'); });
    target.addEventListener('drop', e => {
      if (!hasFiles(e)) return;
      e.preventDefault(); e.stopPropagation(); depth = 0; dz.classList.remove('over');
      addFiles(Array.from(e.dataTransfer.files));
    });
  }
  document.addEventListener('feli:inbox-drop', e => { addFiles(e.detail?.files || []); });
  document.addEventListener('feli:sync', render);
  render();
  window.FeliInbox = { addFiles };
})();
