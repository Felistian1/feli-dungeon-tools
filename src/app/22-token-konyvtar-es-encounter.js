  // ── Token könyvtár ──────────────────────────────────────────────
  let selectedLibraryId = null;

  function selectedLibraryEntry() {
    return state.tokenLibrary.find(e => e.id === selectedLibraryId) || null;
  }

  function createLibraryEntry(imageSrc) {
    pushHistory('Könyvtár elem létrehozás');
    const entry = normalizeLibraryEntry({ id: uid(), imageSrc: imageSrc || null });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
  }

  // NPC-generátorból érkező bejegyzés (npc-generator.html → tools.js → api.addLibraryNpc)
  function addLibraryNpc(data = {}) {
    pushHistory('NPC a token könyvtárba');
    const entry = normalizeLibraryEntry({
      id: uid(),
      name: String(data.name || 'NPC').trim().slice(0, 80) || 'NPC',
      notes: String(data.notes || '').slice(0, 4000),
      color: /^#[0-9a-f]{6}$/i.test(String(data.color || '')) ? data.color : undefined,
      folder: String(data.folder || 'NPC-k'),
      tags: Array.isArray(data.tags) ? data.tags : []
    });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
    return entry.id;
  }

  // Token-készítőből érkező kész token (token-keszito.html → tools.js → api.addLibraryToken): kép + név + méret
  function addLibraryToken(data = {}) {
    const src = String(data.imageSrc || '');
    if (!/^data:image\/(png|webp|jpeg);base64,/i.test(src)) throw new Error('bad-image');
    pushHistory('Token a könyvtárba');
    const cells = [1, 2, 3, 4].includes(Number(data.cells)) ? Number(data.cells) : 1;
    const side = 70 * cells;
    const entry = normalizeLibraryEntry({
      id: uid(),
      name: String(data.name || 'Token').trim().slice(0, 80) || 'Token',
      imageSrc: src,
      w: side, h: side,
      color: /^#[0-9a-f]{6}$/i.test(String(data.color || '')) ? data.color : undefined,
      notes: String(data.notes || '').slice(0, 4000),
      folder: String(data.folder || 'Tokenek'),
      tags: Array.isArray(data.tags) ? data.tags : []
    });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
    return entry.id;
  }

  // Szörny a könyvből (konyvek.html → tools.js → api.addMonster): a token könyvtárba, vagy rögtön a jelenetre
  function addMonster(m = {}, opt = {}) {
    const image = s => /^data:image\/(png|webp|jpeg);base64,/i.test(String(s || '')) ? String(s) : '';
    const scene = activeScene();
    const grid = scene.gridSize || 70;
    const cells = clampNumber(m.cells, 1, 4, 1);
    const name = String(m.name || 'Szörny').trim().slice(0, 80) || 'Szörny';
    const hp = clampNumber(m.hp, 1, 99999, 10);
    const base = normalizeLibraryEntry({
      id: uid(), name, imageSrc: image(m.imageSrc) || null, hp, maxHp: hp, ac: m.ac === '' || m.ac == null ? '' : clampNumber(m.ac, 0, 99, 10),
      w: (opt.mode === 'library' ? 70 : grid) * cells, h: (opt.mode === 'library' ? 70 : grid) * cells,
      color: '#8f2d2d', notes: String(m.notes || '').slice(0, 8000), folder: 'Szörnyek', tags: Array.isArray(m.tags) ? m.tags : [],
      initiativeBonus: clampNumber(m.init, -10, 30, 0), cr: String(m.cr || ''), actions: m.actions,
      sheetImageSrc: image(m.sheetImageSrc), sheetImageName: image(m.sheetImageSrc) ? name : ''
    });
    if (opt.mode === 'library') {
      pushHistory('Szörny a könyvtárba');
      state.tokenLibrary.push(base);
      selectedLibraryId = base.id;
      saveSoon(); renderLibrary(); renderLibraryEditor();
      return { count: 1 };
    }
    pushHistory('Szörny a könyvből');
    const count = clampNumber(opt.count, 1, 20, 1);
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const cols = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) {
      const p = snapPoint(center.x + (i % cols - cols / 2) * base.w, center.y + (Math.floor(i / cols) - cols / 2) * base.h, base);
      // HP: az átlag, vagy tokenenként kidobva a könyv képletéből
      let own = hp;
      if (opt.rollHp && m.hpFormula) { try { own = Math.max(1, rollDice(m.hpFormula).total); } catch (err) { own = hp; } }
      const token = normalizeToken({
        id: uid(), name: uniqueTokenName(scene, name, count === 1), x: p.x, y: p.y, w: base.w, h: base.h, color: base.color, imageSrc: base.imageSrc,
        hp: own, maxHp: own, visibleToPlayers: opt.hidden !== true, team: 'enemy', characterId: null, cr: base.cr, notes: base.notes,
        sheetImageSrc: base.sheetImageSrc, sheetImageName: base.sheetImageName, actions: base.actions.map(a => ({ ...a, id: uid() })), statuses: [], statusDurations: {}
      });
      scene.tokens.push(token);
      state.selectedTokenId = token.id;
      if (opt.initiative) scene.initiative.push({ id: uid(), name: token.name, value: Math.floor(Math.random() * 20) + 1 + base.initiativeBonus });
    }
    if (opt.initiative) {
      // a soron lévő a helyén marad, ha már folyik a harc
      const cur = scene.initiative[scene.initiativeTurnIndex];
      scene.initiative.sort((a, b) => b.value - a.value);
      scene.initiativeTurnIndex = Math.max(0, scene.initiative.indexOf(cur));
    }
    saveSoon(); syncUi(); render();
    setStatus(`"${name}" a könyvből: ${count} token a jeleneten.`);
    return { count };
  }

  function deleteLibraryEntry() {
    if (!selectedLibraryId) return;
    if (!confirm('Törlöd ezt a könyvtár bejegyzést?')) return;
    pushHistory('Könyvtár elem törlés');
    state.tokenLibrary = state.tokenLibrary.filter(e => e.id !== selectedLibraryId);
    selectedLibraryId = null;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
  }

  function spawnLibraryEntryToScene(entryId) {
    const entry = state.tokenLibrary.find(e => e.id === entryId);
    if (!entry) return;
    pushHistory('Könyvtár token bedobás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const p = snapPoint(center.x - entry.w / 2, center.y - entry.h / 2, entry);
    const token = {
      id: uid(),
      name: uniqueTokenName(scene, entry.name, true),
      x: p.x,
      y: p.y,
      w: entry.w,
      h: entry.h,
      color: entry.color,
      imageSrc: entry.imageSrc || null,
      hp: entry.hp,
      maxHp: entry.maxHp,
      visibleToPlayers: true,
      characterId: null,
      sheetImageSrc: '',
      sheetImageName: '',
      frameId: entry.frameId || null,
      frameSrc: entry.frameSrc || '',
      frameName: entry.frameName || '',
      statuses: [...(entry.statuses || [])],
      statusDurations: {},
      cr: entry.cr || '',
      actions: (entry.actions || []).map(a => ({ ...a, id: uid() })),
      notes: entry.notes || ''
    };
    if (entry.sheetImageSrc) { token.sheetImageSrc = entry.sheetImageSrc; token.sheetImageName = entry.sheetImageName || ''; }
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
    setStatus(`"${entry.name}" bedobva a jelenetre.`);
  }

  function renderLibrary() {
    if (!el.libraryList) return;
    el.libraryList.innerHTML = '';
    if (!state.tokenLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs még könyvtár bejegyzés.';
      el.libraryList.appendChild(empty);
      return;
    }
    const libQuery = (document.getElementById('librarySearch')?.value || '').trim().toLowerCase();
    const libFolder = document.getElementById('libraryFolderFilter')?.value || '';
    const libShown = state.tokenLibrary.filter(entry => {
      if (libFolder === '__none' && entry.folder) return false;
      if (libFolder && libFolder !== '__none' && entry.folder !== libFolder) return false;
      if (!libQuery) return true;
      return [entry.name, entry.folder, ...(entry.tags || [])].some(v => String(v || '').toLowerCase().includes(libQuery));
    });
    if (!libShown.length) {
      const none = document.createElement('div');
      none.className = 'empty';
      none.textContent = 'Nincs a szűrésnek megfelelő bejegyzés.';
      el.libraryList.appendChild(none);
    }
    libShown.forEach(entry => {
      const item = document.createElement('div');
      item.className = 'library-item' + (entry.id === selectedLibraryId ? ' active' : '');

      // thumbnail
      const thumb = document.createElement('div');
      thumb.className = 'library-thumb';
      if (entry.imageSrc) {
        const img = document.createElement('img');
        img.src = entry.imageSrc;
        img.alt = entry.name;
        thumb.appendChild(img);
      } else {
        thumb.style.background = entry.color || '#7c3aed';
        thumb.textContent = (entry.name || '?')[0].toUpperCase();
      }

      const info = document.createElement('div');
      info.className = 'library-info';
      const nameEl = document.createElement('strong');
      nameEl.textContent = entry.name || 'NPC';
      const meta = document.createElement('div');
      meta.className = 'token-meta';
      const acText = entry.ac !== '' ? ` · AC ${entry.ac}` : '';
      const frameText = entry.frameSrc ? ` · 🖼 ${entry.frameName || 'keret'}` : '';
      meta.textContent = `HP ${entry.hp}/${entry.maxHp}${acText}${frameText}`;
      info.appendChild(nameEl);
      info.appendChild(meta);

      const spawnBtn = document.createElement('button');
      spawnBtn.className = 'ghost';
      spawnBtn.title = 'Bedobás az aktív jelenetre';
      spawnBtn.textContent = '▶';
      spawnBtn.addEventListener('click', e => {
        e.stopPropagation();
        spawnLibraryEntryToScene(entry.id);
      });

      item.appendChild(thumb);
      item.appendChild(info);
      item.appendChild(spawnBtn);
      item.addEventListener('click', () => {
        selectedLibraryId = entry.id;
        renderLibrary();
        renderLibraryEditor();
      });
      item.addEventListener('dblclick', () => spawnLibraryEntryToScene(entry.id));
      el.libraryList.appendChild(item);
    });
  }

  function renderLibraryEditor() {
    if (!el.libraryEditor) return;
    const entry = selectedLibraryEntry();
    el.libraryEditor.classList.toggle('hidden', !entry);
    if (!el.deleteLibraryEntryBtn || !el.spawnLibraryEntryBtn) return;
    el.deleteLibraryEntryBtn.disabled = !entry;
    el.spawnLibraryEntryBtn.disabled = !entry;
    if (!entry) return;
    el.libName.value = entry.name || '';
    el.libHp.value = entry.hp ?? '';
    el.libMaxHp.value = entry.maxHp ?? '';
    el.libAc.value = entry.ac ?? '';
    el.libW.value = entry.w || 70;
    el.libH.value = entry.h || 70;
    el.libColor.value = entry.color || '#7c3aed';
    el.libNotes.value = entry.notes || '';
  }

  function applyLibraryEditorChange() {
    const entry = selectedLibraryEntry();
    if (!entry) return;
    entry.name = el.libName.value.trim() || 'NPC';
    entry.hp = el.libHp.value === '' ? 10 : Number(el.libHp.value);
    entry.maxHp = el.libMaxHp.value === '' ? 10 : Number(el.libMaxHp.value);
    entry.ac = el.libAc.value === '' ? '' : Number(el.libAc.value);
    entry.w = Math.max(10, Number(el.libW.value) || 70);
    entry.h = Math.max(10, Number(el.libH.value) || 70);
    entry.color = el.libColor.value || '#7c3aed';
    entry.notes = el.libNotes.value;
    saveSoon();
    renderLibrary();
  }

  function selectedEncounter() {
    return state.encounters.find(enc => enc.id === selectedEncounterId) || null;
  }

  function createEncounter() {
    pushHistory('Encounter létrehozás');
    const encounter = normalizeEncounter({ id: uid(), name: `Encounter ${state.encounters.length + 1}`, entries: [] }, state.encounters.length);
    state.encounters.push(encounter);
    selectedEncounterId = encounter.id;
    saveSoon();
    renderEncounters();
    renderEncounterEditor();
  }

  function deleteEncounter() {
    const encounter = selectedEncounter();
    if (!encounter) return;
    if (!confirm(`Törlöd ezt az encountert?\n${encounter.name}`)) return;
    pushHistory('Encounter törlés');
    state.encounters = state.encounters.filter(enc => enc.id !== encounter.id);
    selectedEncounterId = state.encounters[0]?.id || null;
    saveSoon();
    renderEncounters();
    renderEncounterEditor();
  }

  function librarySnapshot(entry) {
    return {
      name: entry.name,
      imageSrc: entry.imageSrc || null,
      hp: entry.hp,
      maxHp: entry.maxHp,
      ac: entry.ac,
      w: entry.w,
      h: entry.h,
      color: entry.color,
      notes: entry.notes || '',
      frameId: entry.frameId || null,
      frameSrc: entry.frameSrc || '',
      frameName: entry.frameName || '',
      statuses: [...(entry.statuses || [])],
      cr: entry.cr || '',
      actions: (entry.actions || []).map(a => ({ ...a })),
      sheetImageSrc: entry.sheetImageSrc || '',
      sheetImageName: entry.sheetImageName || ''
    };
  }

  function addSelectedLibraryToEncounter() {
    const encounter = selectedEncounter();
    const entry = selectedLibraryEntry();
    if (!encounter || !entry) {
      setStatus('Válassz encountert és token könyvtár elemet.');
      return;
    }
    pushHistory('Encounter elem hozzáadás');
    encounter.entries.push({
      id: uid(),
      libraryId: entry.id,
      name: entry.name || 'NPC',
      count: Math.max(1, Math.min(30, Number(el.encounterCount?.value) || 1)),
      initiativeBonus: Number(el.encounterInitBonus?.value) || entry.initiativeBonus || 0,
      snapshot: librarySnapshot(entry)
    });
    saveSoon();
    renderEncounterEditor();
    renderEncounters();
  }

  function updateEncounterName() {
    const encounter = selectedEncounter();
    if (!encounter || !el.encounterName) return;
    encounter.name = el.encounterName.value.trim() || 'Encounter';
    saveSoon();
    renderEncounters();
  }

  function renderEncounters() {
    if (!el.encounterList) return;
    el.encounterList.innerHTML = '';
    if (!state.encounters.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs encounter. Hozz létre egyet.';
      el.encounterList.appendChild(empty);
      selectedEncounterId = null;
      return;
    }
    if (!selectedEncounterId || !state.encounters.some(e => e.id === selectedEncounterId)) selectedEncounterId = state.encounters[0].id;
    state.encounters.forEach(enc => {
      const item = document.createElement('div');
      item.className = 'encounter-item' + (enc.id === selectedEncounterId ? ' active' : '');
      const total = enc.entries.reduce((sum, entry) => sum + (Number(entry.count) || 0), 0);
      item.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><span>›</span>`;
      item.querySelector('strong').textContent = enc.name || 'Encounter';
      item.querySelector('.token-meta').textContent = `${enc.entries.length} típus · ${total} token`;
      item.addEventListener('click', () => {
        selectedEncounterId = enc.id;
        renderEncounters();
        renderEncounterEditor();
      });
      el.encounterList.appendChild(item);
    });
  }

  function renderEncounterEditor() {
    if (!el.encounterEditor) return;
    const encounter = selectedEncounter();
    el.encounterEditor.classList.toggle('hidden', !encounter);
    if (el.deleteEncounterBtn) el.deleteEncounterBtn.disabled = !encounter;
    if (!encounter) return;
    el.encounterName.value = encounter.name || '';
    el.encounterEntryList.innerHTML = '';
    encounter.entries.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = 'encounter-entry';
      row.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><button class="ghost danger" title="Törlés">×</button>`;
      row.querySelector('strong').textContent = `${entry.count}× ${entry.name}`;
      row.querySelector('.token-meta').textContent = `Init ${entry.initiativeBonus >= 0 ? '+' : ''}${entry.initiativeBonus}`;
      row.querySelector('button').addEventListener('click', () => {
        pushHistory('Encounter elem törlés');
        encounter.entries.splice(index, 1);
        saveSoon();
        renderEncounterEditor();
        renderEncounters();
      });
      el.encounterEntryList.appendChild(row);
    });
  }

  function spawnEncounter() {
    const encounter = selectedEncounter();
    if (!encounter || !encounter.entries.length) {
      setStatus('Az encounter üres. Adj hozzá könyvtár elemeket.');
      return;
    }
    pushHistory('Encounter bedobás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const grid = scene.gridSize || 70;
    let spawned = 0;
    encounter.entries.forEach(encEntry => {
      const lib = state.tokenLibrary.find(e => e.id === encEntry.libraryId);
      const base = lib ? librarySnapshot(lib) : encEntry.snapshot;
      if (!base) return;
      const count = Math.max(1, Math.min(30, Number(encEntry.count) || 1));
      for (let i = 0; i < count; i++) {
        const col = spawned % 6;
        const row = Math.floor(spawned / 6);
        const p = snapPoint(center.x + (col - 2) * grid, center.y + row * grid, { w: grid, h: grid });
        const name = uniqueTokenName(scene, base.name, count === 1);
        const token = normalizeToken({
          id: uid(),
          name,
          x: p.x,
          y: p.y,
          w: base.w || grid,
          h: base.h || grid,
          color: base.color || '#7c3aed',
          imageSrc: base.imageSrc || null,
          hp: base.hp ?? 10,
          maxHp: base.maxHp ?? 10,
          visibleToPlayers: true,
          characterId: null,
          sheetImageSrc: base.sheetImageSrc || '',
          sheetImageName: base.sheetImageName || '',
          cr: base.cr || '',
          actions: (base.actions || []).map(a => ({ ...a, id: uid() })),
          statuses: [...(base.statuses || [])],
          statusDurations: {},
          notes: base.notes || ''
        });
        scene.tokens.push(token);
        scene.initiative.push({
          id: uid(),
          name,
          value: Math.floor(Math.random() * 20) + 1 + (Number(encEntry.initiativeBonus) || 0)
        });
        spawned++;
        state.selectedTokenId = token.id;
      }
    });
    scene.initiative.sort((a, b) => b.value - a.value);
    scene.initiativeTurnIndex = 0;
    saveSoon();
    syncUi();
    render();
    setStatus(`${encounter.name}: ${spawned} token bedobva és iniciativához adva.`);
  }



