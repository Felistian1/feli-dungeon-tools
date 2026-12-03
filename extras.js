'use strict';
// Extra funkciók az app.js belső API-ján keresztül:
// játékidő, handoutok, jegyzetkereső, chat napló mentése, billentyűparancsok,
// falak panel (blokkolás, törlés, Dungeon Szerkesztő import).
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) { console.warn('extras.js: az app.js API nem érhető el.'); return; }
  const $ = id => document.getElementById(id);
  const state = () => A.getState();

  // ── Játékidő ────────────────────────────────────────────────────
  function clock() {
    const s = state();
    if (!s.gameClock || !Number.isFinite(s.gameClock.minutes)) s.gameClock = { minutes: 8 * 60 };
    return s.gameClock;
  }
  function phaseOf(hour) {
    if (hour < 5) return 'Éjszaka';
    if (hour < 8) return 'Hajnal';
    if (hour < 12) return 'Délelőtt';
    if (hour < 17) return 'Délután';
    if (hour < 20) return 'Alkonyat';
    return 'Este';
  }
  function renderClock() {
    const c = clock();
    const total = Math.max(0, Math.floor(c.minutes));
    const day = Math.floor(total / 1440) + 1;
    const hh = Math.floor((total % 1440) / 60);
    const mm = total % 60;
    const text = $('gameClockText');
    if (text) text.textContent = `${day}. nap · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    const ph = $('gameClockPhase');
    if (ph) ph.textContent = phaseOf(hh);
  }
  function changeClock(delta) {
    const c = clock();
    A.pushHistory('Játékidő');
    c.minutes = Math.max(0, c.minutes + delta);
    A.save();
    renderClock();
  }
  document.querySelectorAll('[data-clock]').forEach(btn => btn.addEventListener('click', () => changeClock(Number(btn.dataset.clock) || 0)));
  $('clockResetBtn')?.addEventListener('click', () => {
    A.pushHistory('Játékidő nullázás');
    clock().minutes = 8 * 60;
    A.save(); renderClock();
  });
  $('clockNextDawnBtn')?.addEventListener('click', () => {
    const c = clock();
    A.pushHistory('Következő hajnal');
    const dayStart = Math.floor(c.minutes / 1440) * 1440;
    const dawn = dayStart + 6 * 60;
    c.minutes = dawn > c.minutes ? dawn : dawn + 1440;
    A.save(); renderClock();
  });

  // ── Handoutok ───────────────────────────────────────────────────
  let selectedHandoutId = null;
  const handouts = () => { const s = state(); if (!Array.isArray(s.handouts)) s.handouts = []; return s.handouts; };
  const currentHandout = () => handouts().find(h => h.id === selectedHandoutId) || null;

  function renderHandouts() {
    const list = $('handoutList');
    if (!list) return;
    const isGm = state().role === 'gm';
    $('handoutPanel')?.classList.toggle('hidden', !isGm);
    list.innerHTML = '';
    handouts().forEach(h => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'handout-item ghost' + (h.id === selectedHandoutId ? ' active' : '');
      b.textContent = `${h.shared ? '👁 ' : '🔒 '}${h.title || 'Névtelen handout'}`;
      b.addEventListener('click', () => { selectedHandoutId = h.id; renderHandouts(); });
      list.appendChild(b);
    });
    const h = currentHandout();
    const editor = $('handoutEditor');
    editor?.classList.toggle('hidden', !h);
    if (!h) return;
    if ($('handoutTitle') !== document.activeElement) $('handoutTitle').value = h.title || '';
    if ($('handoutText') !== document.activeElement) $('handoutText').value = h.text || '';
    $('handoutShared').checked = h.shared === true;
    const prev = $('handoutPreview');
    prev.classList.toggle('hidden', !h.imageSrc);
    if (h.imageSrc && prev.getAttribute('src') !== h.imageSrc) prev.src = h.imageSrc;
  }

  $('addHandoutBtn')?.addEventListener('click', () => {
    A.pushHistory('Handout');
    const h = { id: A.uid(), title: 'Új handout', text: '', imageSrc: '', shared: false };
    handouts().push(h);
    selectedHandoutId = h.id;
    A.save(); renderHandouts();
  });
  $('handoutImageInput')?.addEventListener('change', async evt => {
    const file = evt.target.files[0];
    evt.target.value = '';
    if (!file) return;
    const src = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });
    A.pushHistory('Handout kép');
    let h = currentHandout();
    if (!h) { h = { id: A.uid(), title: file.name.replace(/\.[^.]+$/, ''), text: '', imageSrc: '', shared: false }; handouts().push(h); selectedHandoutId = h.id; }
    h.imageSrc = src;
    A.save(); renderHandouts();
  });
  [['handoutTitle', 'title'], ['handoutText', 'text']].forEach(([id, key]) => {
    $(id)?.addEventListener('input', e => { const h = currentHandout(); if (!h) return; h[key] = e.target.value; A.save(); if (key === 'title') renderHandouts(); });
  });
  $('handoutShared')?.addEventListener('change', e => {
    const h = currentHandout(); if (!h) return;
    A.pushHistory('Handout megosztás');
    h.shared = e.target.checked;
    A.save(); renderHandouts();
    A.setStatus(h.shared ? 'Handout megosztva a játékos nézettel.' : 'Handout visszavonva.');
    if (h.shared) document.dispatchEvent(new CustomEvent('feli:handout-shared', { detail: { title: h.title, text: h.text, imageSrc: h.imageSrc } }));
  });
  $('handoutClearImageBtn')?.addEventListener('click', () => { const h = currentHandout(); if (!h) return; A.pushHistory('Handout kép törlés'); h.imageSrc = ''; A.save(); renderHandouts(); });
  $('handoutDeleteBtn')?.addEventListener('click', () => {
    const h = currentHandout(); if (!h || !confirm(`Törlöd ezt a handoutot? (${h.title || 'Névtelen'})`)) return;
    A.pushHistory('Handout törlés');
    const s = state(); s.handouts = handouts().filter(x => x.id !== h.id);
    selectedHandoutId = null;
    A.save(); renderHandouts();
  });

  // Játékos ablak: megosztott handout felugró
  const dismissed = new Set();
  function renderHandoutOverlay() {
    let box = $('handoutOverlay');
    if (!A.isPlayerWindow()) { box?.remove(); return; }
    const shared = handouts().find(h => h.shared && !dismissed.has(h.id + '|' + (h.title || '') + '|' + (h.text || '').length));
    if (!shared) { box?.remove(); return; }
    if (!box) {
      box = document.createElement('div');
      box.id = 'handoutOverlay';
      box.className = 'handout-overlay';
      document.body.appendChild(box);
    }
    box.dataset.key = shared.id + '|' + (shared.title || '') + '|' + (shared.text || '').length;
    box.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'handout-card';
    const title = document.createElement('h2'); title.textContent = shared.title || 'Handout';
    card.appendChild(title);
    if (shared.imageSrc) { const img = document.createElement('img'); img.src = shared.imageSrc; img.alt = shared.title || 'Handout'; card.appendChild(img); }
    if (shared.text) { const p = document.createElement('p'); p.textContent = shared.text; card.appendChild(p); }
    const close = document.createElement('button');
    close.type = 'button'; close.textContent = 'Bezár'; close.className = 'ghost';
    close.addEventListener('click', () => { dismissed.add(box.dataset.key); renderHandoutOverlay(); });
    card.appendChild(close);
    box.appendChild(card);
  }

  // ── Jegyzetkereső ───────────────────────────────────────────────
  function snippet(text, q) {
    const i = text.toLowerCase().indexOf(q);
    const from = Math.max(0, i - 30);
    return (from > 0 ? '…' : '') + text.slice(from, i + q.length + 60).replace(/\s+/g, ' ') + (i + q.length + 60 < text.length ? '…' : '');
  }
  function runSearch() {
    const q = ($('notesSearchInput')?.value || '').trim().toLowerCase();
    const out = $('notesSearchResults');
    if (!out) return;
    out.innerHTML = '';
    if (q.length < 2) return;
    const s = state();
    const results = [];
    const test = (label, text, action) => { if (typeof text === 'string' && text.toLowerCase().includes(q)) results.push({ label, text, action }); };
    test('Session jegyzet', s.sessionNotes, () => { const ta = $('sessionNotes'); if (ta) { ta.focus(); const i = ta.value.toLowerCase().indexOf(q); ta.setSelectionRange(i, i + q.length); } });
    (s.characters || []).forEach(c => {
      const go = () => { A.selectCharacter(c.id); $('characterList')?.scrollIntoView({ block: 'center' }); };
      test(`Karakter: ${c.name || '?'}`, c.name, go);
      test(`Karakter jegyzet: ${c.name || '?'}`, c.notes, go);
      if (s.role === 'gm') test(`GM notes: ${c.name || '?'}`, c.journalNotes, go);
    });
    (s.scenes || []).forEach(scene => (scene.tokens || []).forEach(t => {
      const go = () => { if (s.activeSceneId !== scene.id) { s.activeSceneId = scene.id; A.syncUi(); } A.focusToken(t.id); };
      test(`Token (${scene.name}): ${t.name || '?'}`, t.name, go);
      if (s.role === 'gm') test(`Token jegyzet: ${t.name || '?'}`, t.notes, go);
    }));
    handouts().forEach(h => { const go = () => { selectedHandoutId = h.id; renderHandouts(); $('handoutPanel')?.scrollIntoView({ block: 'center' }); }; test(`Handout: ${h.title || '?'}`, h.title, go); test(`Handout szöveg: ${h.title || '?'}`, h.text, go); });
    (s.chat || []).slice(-300).forEach(m => test(`Chat (${m.who || '?'})`, m.text, () => $('chatLog')?.scrollIntoView({ block: 'center' })));
    if (!results.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Nincs találat.'; out.appendChild(p); return; }
    results.slice(0, 40).forEach(r => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'search-hit ghost';
      const strong = document.createElement('strong'); strong.textContent = r.label;
      const small = document.createElement('small'); small.textContent = snippet(r.text, q);
      b.append(strong, small);
      b.addEventListener('click', r.action);
      out.appendChild(b);
    });
  }
  $('notesSearchInput')?.addEventListener('input', runSearch);

  // ── Chat napló mentése ──────────────────────────────────────────
  const chatForm = $('chatForm');
  if (chatForm) {
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ghost full'; btn.textContent = '💾 Chat napló mentése (.txt)';
    btn.addEventListener('click', () => {
      const lines = (state().chat || []).map(m => `[${new Date(m.time).toLocaleString('hu-HU')}] ${m.who}: ${m.text}`);
      const blob = new Blob([lines.join('\n') || '(üres napló)'], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `chat-naplo-${new Date().toISOString().slice(0, 10)}.txt`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    chatForm.insertAdjacentElement('afterend', btn);
  }

  // ── Billentyűparancsok ──────────────────────────────────────────
  const SHORTCUTS = [
    ['Space + húzás', 'Pálya mozgatása'],
    ['Egérgörgő', 'Zoom'],
    ['Shift + kattintás / húzás', 'Több token kijelölése'],
    ['Alt (húzás közben, GM)', 'Token mozgatása falon át'],
    ['Alt + kattintás / dupla kattintás üres helyen', 'Ping: hullám a térképen (a játékos nézet is látja)'],
    ['Jobb klikk token', 'Körmenü'],
    ['T / Shift+T', 'Célzás be/ki (a token alatt vagy a kijelölt) / célzás törlése'],
    ['/gmroll 1d20+5', 'Rejtett GM-dobás'],
    ['/me szöveg, /ooc szöveg', 'Szerepjáték-üzenet, játékon kívüli üzenet'],
    ['Ctrl + kattintás ajtón', 'Ajtó bezárása és zárolása'],
    ['Dupla kattintás token', 'Karakterlap nagy ablakban'],
    ['Ctrl+Z / Ctrl+Y', 'Visszavonás / újra'],
    ['Delete', 'Kijelölt token törlése'],
    ['Esc', 'Mérés, sablon, húzás törlése'],
    ['Enter / jobb klikk (Mérés)', 'Mérés lezárása'],
    ['F', 'Fókusz mód'],
    ['P', 'Játékos nézet'],
    ['?', 'Ez a súgó']
  ];
  function toggleShortcuts() {
    let box = $('shortcutsOverlay');
    if (box) { box.remove(); return; }
    box = document.createElement('div');
    box.id = 'shortcutsOverlay';
    box.className = 'handout-overlay';
    const card = document.createElement('div');
    card.className = 'handout-card';
    card.innerHTML = '<h2>⌨ Billentyűparancsok</h2>';
    const table = document.createElement('table'); table.className = 'shortcut-table';
    SHORTCUTS.forEach(([k, d]) => { const tr = document.createElement('tr'); const a = document.createElement('td'); const kbd = document.createElement('kbd'); kbd.textContent = k; a.appendChild(kbd); const b = document.createElement('td'); b.textContent = d; tr.append(a, b); table.appendChild(tr); });
    card.appendChild(table);
    const close = document.createElement('button'); close.type = 'button'; close.className = 'ghost'; close.textContent = 'Bezár';
    close.addEventListener('click', () => box.remove());
    card.appendChild(close);
    box.appendChild(card);
    box.addEventListener('click', e => { if (e.target === box) box.remove(); });
    document.body.appendChild(box);
  }
  const typing = e => ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName) || e.target?.isContentEditable;
  window.addEventListener('keydown', e => {
    if (typing(e)) return;
    if (e.key === '?') { e.preventDefault(); toggleShortcuts(); }
    if (e.key === 'Escape') $('shortcutsOverlay')?.remove();
  });
  const topActions = document.querySelector('.top-actions');
  if (topActions) {
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'shortcutsBtn'; b.className = 'ghost'; b.title = 'Billentyűparancsok (?)'; b.textContent = '⌨';
    b.addEventListener('click', toggleShortcuts);
    topActions.appendChild(b);
  }

  // ── Falak panel ────────────────────────────────────────────────
  const wallsBlock = $('sceneWallsBlock');
  wallsBlock?.addEventListener('change', () => { A.activeScene().wallsBlock = wallsBlock.checked; A.save(); });
  $('clearWallsBtn')?.addEventListener('click', () => {
    const scene = A.activeScene();
    if (!scene.walls.length || !confirm('Törlöd az összes falat és ajtót ezen a jeleneten?')) return;
    A.pushHistory('Falak törlése');
    scene.walls = [];
    A.save(); A.render();
  });

  // Dungeon Szerkesztő → VTT átvitel (IndexedDB: feli-dungeon-transfer)
  function readTransfer() {
    return new Promise(resolve => {
      try {
        const rq = indexedDB.open('feli-dungeon-transfer', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('transfer');
        rq.onerror = () => resolve(null);
        rq.onsuccess = () => {
          const get = rq.result.transaction('transfer').objectStore('transfer').get('latest');
          get.onsuccess = () => resolve(get.result || null);
          get.onerror = () => resolve(null);
        };
      } catch (err) { resolve(null); }
    });
  }
  $('importDungeonBtn')?.addEventListener('click', async () => {
    const data = await readTransfer();
    if (!data || !Array.isArray(data.walls)) { A.setStatus('Nincs átvihető pálya. A Dungeon Szerkesztőben használd a „Küldés a VTT-nek” gombot.'); return; }
    A.pushHistory('Dungeon import');
    const scene = A.activeScene();
    if (data.png) {
      scene.mapSrc = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(data.png); });
    }
    if (Number(data.gridSize) > 0) scene.gridSize = Number(data.gridSize);
    scene.walls = data.walls.map(w => ({ id: A.uid(), x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, kind: w.kind === 'door' ? 'door' : 'wall', open: false }));
    A.save(); A.syncUi(); A.render();
    A.setStatus(`Dungeon betöltve: ${scene.walls.length} fal/ajtó szakasz.`);
  });

  // ── Frissítés minden UI-szinkronnál ────────────────────────────
  function refresh() {
    renderClock();
    renderHandouts();
    renderHandoutOverlay();
    const scene = A.activeScene();
    if (wallsBlock) wallsBlock.checked = scene.wallsBlock !== false;
    $('gameClockPanel')?.classList.toggle('hidden', state().role !== 'gm' && !A.isPlayerWindow());
    $('notesSearchPanel')?.classList.toggle('hidden', A.isPlayerWindow());
  }
  document.addEventListener('feli:sync', refresh);
  refresh();
})();

// ── Béta karakterlap: HP csík ──────────────────────────────────
(() => {
  const update = () => {
    const bar = document.querySelector('[data-hp-bar]');
    if (!bar) return;
    const hp = Number(document.querySelector('[data-beta-token="hp"]')?.value) || 0;
    const max = Math.max(1, Number(document.querySelector('[data-beta-token="maxHp"]')?.value) || 1);
    const pct = Math.max(0, Math.min(100, (hp / max) * 100));
    bar.firstElementChild.style.width = pct + '%';
    bar.classList.toggle('low', pct <= 25);
    bar.classList.toggle('mid', pct > 25 && pct <= 60);
  };
  document.addEventListener('input', e => { if (e.target?.dataset && ('betaToken' in e.target.dataset)) update(); });
  new MutationObserver(update).observe(document.getElementById('betaSheetContent') || document.body, { childList: true, subtree: !document.getElementById('betaSheetContent') });
})();

// ── Harc összesítő gomb ────────────────────────────────────────
document.getElementById('combatSummaryBtn')?.addEventListener('click', () => window.FeliVTT?.api?.postCombatSummary(false));

// ── Token stílus és villámlás vezérlők ─────────────────────────
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);

  const style = () => {
    const s = A.getState();
    if (!s.tokenStyle || typeof s.tokenStyle !== 'object') s.tokenStyle = { shadow: true, label: 'plain', size: 14 };
    return s.tokenStyle;
  };
  const lightning = () => {
    const sc = A.activeScene();
    if (!sc.lightning || typeof sc.lightning !== 'object') sc.lightning = { enabled: false, freq: 50, sound: true };
    return sc.lightning;
  };

  $('tokenShadowToggle')?.addEventListener('change', e => { style().shadow = e.target.checked; A.save(); A.render(); });
  $('tokenLabelStyle')?.addEventListener('change', e => { style().label = e.target.value === 'pill' ? 'pill' : 'plain'; A.save(); A.render(); });
  $('tokenLabelSize')?.addEventListener('input', e => { style().size = Math.max(10, Math.min(24, Number(e.target.value) || 14)); A.save(); A.render(); });

  $('sceneLightning')?.addEventListener('change', e => { lightning().enabled = e.target.checked; A.save(); document.dispatchEvent(new Event('feli:lightning-config')); });
  $('sceneLightningFreq')?.addEventListener('input', e => { lightning().freq = Math.max(5, Math.min(100, Number(e.target.value) || 50)); A.save(); });
  $('sceneLightningSound')?.addEventListener('change', e => { lightning().sound = e.target.checked; A.save(); });

  function sync() {
    const s = style();
    if ($('tokenShadowToggle')) $('tokenShadowToggle').checked = s.shadow !== false;
    if ($('tokenLabelStyle')) $('tokenLabelStyle').value = s.label === 'pill' ? 'pill' : 'plain';
    if ($('tokenLabelSize')) $('tokenLabelSize').value = String(s.size || 14);
    const l = lightning();
    if ($('sceneLightning')) $('sceneLightning').checked = l.enabled === true;
    if ($('sceneLightningFreq')) $('sceneLightningFreq').value = String(l.freq || 50);
    if ($('sceneLightningSound')) $('sceneLightningSound').checked = l.sound !== false;
  }
  document.addEventListener('feli:sync', sync);
  sync();
})();

// ── Rács-típus, átlós szabály, mértékegység ────────────────────
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const sc = () => A.activeScene();
  const set = (key, value, label) => { A.pushHistory(label); sc()[key] = value; A.save(); A.syncUi(); A.render(); };
  $('gridTypeSelect')?.addEventListener('change', e => { set('gridType', e.target.value, 'Rács típusa'); A.fogChanged(); });
  $('diagonalRuleSelect')?.addEventListener('change', e => set('diagonalRule', e.target.value, 'Átlós szabály'));
  $('unitValueInput')?.addEventListener('change', e => set('unitValue', Math.max(0.01, Number(e.target.value) || 5), 'Mértékegység'));
  $('unitLabelSelect')?.addEventListener('change', e => set('unitLabel', e.target.value, 'Mértékegység'));
  function sync() {
    const s = sc();
    if (!s) return;
    if ($('gridTypeSelect')) $('gridTypeSelect').value = s.gridType || 'square';
    if ($('diagonalRuleSelect')) { $('diagonalRuleSelect').value = s.diagonalRule || 'euclid'; $('diagonalRuleSelect').disabled = s.gridType !== 'square'; }
    if ($('unitValueInput')) $('unitValueInput').value = String(s.unitValue ?? 5);
    if ($('unitLabelSelect')) $('unitLabelSelect').value = s.unitLabel || 'láb';
  }
  document.addEventListener('feli:sync', sync);
  sync();
})();

// ── Chat beszélő-választó (token nevében írás) ────────────────
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  const sel = document.getElementById('chatSpeaker');
  if (!A || !sel) return;
  function refresh() {
    const gm = A.getState().role === 'gm';
    sel.closest('.chat-speaker-row')?.classList.toggle('hidden', !gm || A.isPlayerWindow());
    const cur = sel.value;
    sel.innerHTML = '<option value="">Én</option>';
    const names = [...new Set(A.activeScene().tokens.map(t => (t.name || '').trim()).filter(Boolean))];
    names.forEach(n => { const o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  }
  document.addEventListener('feli:sync', refresh);
  refresh();
})();
