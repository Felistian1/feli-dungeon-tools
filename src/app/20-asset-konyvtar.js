  // ── Asset könyvtár ─────────────────────────────────────────────
  function createAsset(type, src, name) {
    pushHistory(type === 'map' ? 'Map asset hozzáadás' : 'Prop asset hozzáadás');
    const asset = normalizeAsset({
      id: uid(),
      type,
      src,
      name: name || (type === 'map' ? `Map ${state.assetLibrary.length + 1}` : `Prop ${state.assetLibrary.length + 1}`),
      createdAt: Date.now()
    }, state.assetLibrary.length);
    state.assetLibrary.push(asset);
    saveSoon();
    renderAssetLibrary();
    setStatus(`${asset.name} asset könyvtárba mentve.`);
  }

  function deleteAsset(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId);
    if (!asset) return;
    if (!confirm(`Törlöd ezt az assetet?\n${asset.name}`)) return;
    pushHistory('Asset törlés');
    state.assetLibrary = state.assetLibrary.filter(a => a.id !== assetId);
    saveSoon();
    renderAssetLibrary();
  }

  function applyAssetMap(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId && a.type === 'map');
    if (!asset || !asset.src) return;
    pushHistory('Asset map alkalmazás');
    activeScene().mapSrc = asset.src;
    saveSoon();
    render();
    setStatus(`Map betöltve az aktív jelenetre: ${asset.name}`);
  }

  function spawnAssetProp(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId && a.type === 'prop');
    if (!asset || !asset.src) return;
    pushHistory('Asset prop bedobás');
    const scene = activeScene();
    const grid = scene.gridSize || 70;
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const p = snapPoint(center.x - grid / 2, center.y - grid / 2, { w: grid, h: grid });
    const token = normalizeToken({
      id: uid(), name: asset.name || 'Prop', x: p.x, y: p.y, w: grid, h: grid,
      color: asset.color || '#7c3aed', imageSrc: asset.src, hp: null, maxHp: null,
      visibleToPlayers: true, characterId: null, sheetImageSrc: '', sheetImageName: '',
      statuses: [], statusDurations: {}, locked: true, notes: 'Asset prop'
    });
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
    setStatus(`Prop bedobva zárolva: ${asset.name}`);
  }

  function renderAssetLibrary() {
    if (!el.assetLibraryList) return;
    el.assetLibraryList.innerHTML = '';
    if (!state.assetLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Még nincs asset. Tölts fel mapet vagy propot.';
      el.assetLibraryList.appendChild(empty);
      return;
    }
    state.assetLibrary.slice().reverse().forEach(asset => {
      const item = document.createElement('div');
      item.className = `asset-item ${asset.type}`;
      const thumb = document.createElement('div');
      thumb.className = 'library-thumb asset-thumb';
      if (asset.src) { const img = document.createElement('img'); img.src = asset.src; img.alt = asset.name; thumb.appendChild(img); }
      else thumb.textContent = asset.type === 'map' ? '🗺️' : '📦';
      const info = document.createElement('div');
      info.className = 'library-info';
      info.innerHTML = `<strong></strong><div class="token-meta">${asset.type === 'map' ? 'Map' : 'Prop'} · ${formatCampaignDate(asset.createdAt)}</div>`;
      info.querySelector('strong').textContent = asset.name || 'Asset';
      const actions = document.createElement('div');
      actions.className = 'asset-actions';
      const useBtn = document.createElement('button');
      useBtn.className = 'ghost';
      useBtn.textContent = asset.type === 'map' ? 'Map' : 'Bedob';
      useBtn.addEventListener('click', e => { e.stopPropagation(); asset.type === 'map' ? applyAssetMap(asset.id) : spawnAssetProp(asset.id); });
      const delBtn = document.createElement('button');
      delBtn.className = 'ghost danger';
      delBtn.textContent = '×';
      delBtn.title = 'Asset törlése';
      delBtn.addEventListener('click', e => { e.stopPropagation(); deleteAsset(asset.id); });
      actions.append(useBtn, delBtn);
      item.append(thumb, info, actions);
      item.addEventListener('dblclick', () => asset.type === 'map' ? applyAssetMap(asset.id) : spawnAssetProp(asset.id));
      el.assetLibraryList.appendChild(item);
    });
  }

  function renderSessionNotes() {
    if (!el.sessionNotes) return;
    if (document.activeElement !== el.sessionNotes) el.sessionNotes.value = state.sessionNotes || '';
  }

  function characterJournalCharacter() {
    const chars = visibleCharacters();
    if (!chars.length) return null;
    if (!selectedJournalCharacterId || !chars.some(c => c.id === selectedJournalCharacterId)) {
      selectedJournalCharacterId = state.selectedCharacterId && chars.some(c => c.id === state.selectedCharacterId) ? state.selectedCharacterId : chars[0].id;
    }
    return chars.find(c => c.id === selectedJournalCharacterId) || chars[0];
  }

  function renderCharacterJournal() {
    if (!el.characterJournalSelect || !el.characterJournalNotes || !el.toggleCharacterJournalBtn) return;
    const chars = visibleCharacters();
    const active = characterJournalCharacter();
    const isOpen = el.characterJournalEditor && !el.characterJournalEditor.classList.contains('hidden');

    el.characterJournalSelect.innerHTML = '';
    chars.forEach(character => {
      const option = document.createElement('option');
      option.value = character.id;
      option.textContent = character.name || 'Névtelen karakter';
      el.characterJournalSelect.appendChild(option);
    });
    el.characterJournalSelect.disabled = !chars.length;
    el.toggleCharacterJournalBtn.disabled = !chars.length;

    if (!chars.length) {
      el.toggleCharacterJournalBtn.textContent = '👥 Karakter notes';
      if (el.characterJournalTitle) el.characterJournalTitle.textContent = 'Nincs karakter';
      if (document.activeElement !== el.characterJournalNotes) el.characterJournalNotes.value = '';
      el.characterJournalNotes.disabled = true;
      return;
    }

    el.characterJournalSelect.value = active?.id || '';
    const title = active?.name || 'Karakter jegyzet';
    el.toggleCharacterJournalBtn.textContent = isOpen ? `📓 Notes: ${title}` : '👥 Karakter notes';
    if (el.characterJournalTitle) el.characterJournalTitle.textContent = `📓 ${title}`;
    if (document.activeElement !== el.characterJournalNotes) el.characterJournalNotes.value = active?.journalNotes || '';
    el.characterJournalNotes.disabled = state.role !== 'gm';
  }

  function openCharacterJournal(characterId = null) {
    const chars = visibleCharacters();
    if (!chars.length || !el.characterJournalEditor) return;
    selectedJournalCharacterId = characterId || state.selectedCharacterId || selectedJournalCharacterId || chars[0].id;
    el.characterJournalEditor.classList.remove('hidden');
    renderCharacterJournal();
    if (el.characterJournalNotes) el.characterJournalNotes.focus();
  }

  function closeCharacterJournal() {
    if (!el.characterJournalEditor) return;
    el.characterJournalEditor.classList.add('hidden');
    renderCharacterJournal();
  }

  function applyCharacterJournalChange() {
    const character = characterJournalCharacter();
    if (!character || state.role !== 'gm' || !el.characterJournalNotes) return;
    character.journalNotes = el.characterJournalNotes.value;
    saveSoon();
  }

