  function applySceneParticleChange() {
    const sel = document.getElementById('sceneParticlesSelect');
    const dens = document.getElementById('sceneParticlesDensity');
    if (!sel || !dens) return;
    const scene = activeScene();
    scene.particles = { type: sel.value, density: clampNumber(dens.value, 5, 100, 40) };
    normalizeSceneAtmosphere(scene);
    dens.disabled = scene.particles.type === 'none';
    saveSoon();
    render();
  }

  function renderSceneAtmosphereControls() {
    renderSceneParticleControls();    if (!el.sceneTransitionSelect || !el.sceneMoodSelect || !el.sceneMoodIntensity) return;
    const scene = activeScene();
    normalizeSceneAtmosphere(scene);
    el.sceneTransitionSelect.value = scene.transitionType || 'auto';
    el.sceneMoodSelect.value = scene.mood?.preset || 'none';
    el.sceneMoodIntensity.value = String(scene.mood?.intensity ?? 35);
  }

  function applySceneAtmosphereChange() {
    if (!el.sceneTransitionSelect || !el.sceneMoodSelect || !el.sceneMoodIntensity) return;
    const scene = activeScene();
    scene.transitionType = el.sceneTransitionSelect.value || 'auto';
    scene.mood = {
      preset: el.sceneMoodSelect.value || 'none',
      intensity: clampNumber(el.sceneMoodIntensity.value, 0, 100, 35)
    };
    normalizeSceneAtmosphere(scene);
    saveSoon();
    render();
  }

  function renderTokens() {
    const scene = activeScene();
    el.tokenList.innerHTML = '';
    scene.tokens.forEach(t => {
      const item = document.createElement('div');
      item.className = 'token-item' + (t.id === state.selectedTokenId ? ' active' : '');
      item.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><span></span>`;
      item.querySelector('strong').textContent = t.name || 'Token';
      const linkedCharacter = characterById(t.characterId);
      item.querySelector('.token-meta').textContent = `${Math.round(t.x)}, ${Math.round(t.y)} · ${t.hp ?? '-'} / ${t.maxHp ?? '-'}${linkedCharacter ? ' · ' + linkedCharacter.name : ''}`;
      item.querySelector('span').textContent = t.visibleToPlayers === false ? 'GM' : 'Látható';
      item.addEventListener('click', () => {
        state.selectedTokenId = t.id;
        if (t.characterId) state.selectedCharacterId = t.characterId;
        syncUi();
        render();
      });
      el.tokenList.appendChild(item);
    });
  }

  function renderTokenEditor() {
    const t = selectedToken();
    el.emptySelection.classList.toggle('hidden', !!t);
    el.tokenEditor.classList.toggle('hidden', !t);
    if (!t) {
      renderTokenSheetPreview(null);
      return;
    }
    el.tokName.value = t.name || '';
    el.tokHp.value = t.hp ?? '';
    el.tokMaxHp.value = t.maxHp ?? '';
    el.tokW.value = Math.round(t.w || 70);
    el.tokH.value = Math.round(t.h || 70);
    el.tokColor.value = t.color || '#7c3aed';
    fillTokenCharacterSelect(t.characterId || '');
    el.tokVisible.checked = t.visibleToPlayers !== false;
    if (el.tokLocked) el.tokLocked.checked = t.locked === true;
    if (el.tokAuraEnabled) el.tokAuraEnabled.checked = t.aura?.enabled === true;
    if (el.tokAuraRange) el.tokAuraRange.value = String(t.aura?.range ?? 60);
    if (el.tokAuraColor) el.tokAuraColor.value = t.aura?.color || '#38bdf8';
    if (el.tokTeam) el.tokTeam.value = t.team || '';
    if (el.tokDarkvisionEnabled) el.tokDarkvisionEnabled.checked = t.darkvision?.enabled === true;
    if (el.tokDarkvisionRange) el.tokDarkvisionRange.value = t.darkvision?.range ?? 60;
    if (el.tokSinPresenceEnabled) el.tokSinPresenceEnabled.checked = t.sinPresence?.enabled === true;
    if (el.tokSinPresenceRange) el.tokSinPresenceRange.value = t.sinPresence?.range ?? 120;
    if (el.tokSinPresenceLevel) el.tokSinPresenceLevel.value = String(t.sinPresence?.level ?? 1);
    el.tokNotes.value = t.notes || '';
    renderStatusPicker(t);
    renderTokenSheetPreview(t);
  }

  function renderStatusPicker(token) {
    const picker = document.getElementById('tokStatusPicker');
    if (!picker) return;
    picker.innerHTML = '';
    ensureStatusStore(token);
    const active = token.statuses;
    STATUS_EFFECTS.forEach(effect => {
      const wrap = document.createElement('div');
      wrap.className = 'status-entry';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'status-btn' + (active.includes(effect.id) ? ' active' : '');
      btn.title = `${effect.label} · ${active.includes(effect.id) ? durationLabel(token, effect.id) : 'kikapcsolva'}`;
      btn.textContent = effect.emoji;
      btn.addEventListener('click', () => {
        pushHistory(`Állapot váltás: ${effect.label}`);
        toggleTokenStatus(token, effect.id);
        saveSoon();
        renderStatusPicker(token);
        renderTokens();
        render();
      });

      const duration = document.createElement('input');
      duration.type = 'number';
      duration.min = '0';
      duration.max = '99';
      duration.placeholder = '∞';
      duration.className = 'status-duration';
      duration.title = 'Körök száma. Üres vagy 0 = manuális, nem jár le.';
      duration.disabled = !active.includes(effect.id);
      duration.value = active.includes(effect.id) && getStatusDuration(token, effect.id) > 0 ? getStatusDuration(token, effect.id) : '';
      duration.addEventListener('focus', () => pushHistory(`Állapot időtartam: ${effect.label}`));
      duration.addEventListener('input', () => {
        setStatusDuration(token, effect.id, duration.value);
        saveSoon();
        render();
      });
      duration.addEventListener('change', () => renderStatusPicker(token));

      wrap.appendChild(btn);
      wrap.appendChild(duration);
      picker.appendChild(wrap);
    });
  }

  function getTokenSheetData(token) {
    if (!token) return null;
    if (token.sheetImageSrc) {
      return {
        src: token.sheetImageSrc,
        name: token.sheetImageName || `${token.name || 'Token'} karakterlap`,
        source: 'token'
      };
    }
    const character = token.characterId ? characterById(token.characterId) : null;
    if (character && character.sheetFileSrc && (character.sheetFileType || '').startsWith('image/')) {
      return {
        src: character.sheetFileSrc,
        name: character.sheetFileName || character.name || `${token.name || 'Token'} karakterlap`,
        source: 'character'
      };
    }
    return null;
  }

  function renderTokenSheetPreview(token) {
    if (!el.tokSheetPreview) return;
    const data = getTokenSheetData(token);
    el.tokSheetPreview.innerHTML = '';
    if (el.clearTokSheetBtn) el.clearTokSheetBtn.disabled = !token || !token.sheetImageSrc;

    if (!token) {
      el.tokSheetPreview.textContent = 'Nincs kijelölve token.';
      updateSideSheetViewer(null);
      return;
    }
    if (!data) {
      el.tokSheetPreview.textContent = 'Ehhez a tokenhez még nincs saját feltöltött PNG/JPG lap.';
      updateSideSheetViewer(null);
      return;
    }

    if (data.source === 'character' && !token.sheetImageSrc) {
      const note = document.createElement('div');
      note.className = 'token-sheet-note';
      note.textContent = 'Jelenleg a hozzárendelt karakterlap képe látszik. Feltölthetsz külön, csak ehhez a tokenhez tartozó lapot is.';
      el.tokSheetPreview.appendChild(note);
    }

    const img = document.createElement('img');
    img.src = data.src;
    img.alt = data.name;
    img.title = 'A kép a lenti/jobb oldali nézőben nagyítható.';
    img.addEventListener('click', () => openLargeSheetViewer(token));
    el.tokSheetPreview.appendChild(img);

    updateSideSheetViewer(token);
  }

  async function setSelectedTokenSheet(file) {
    const token = selectedToken();
    if (!token || !file) return;
    pushHistory('Token karakterlap feltöltés');
    const url = await fileToDataUrl(file, { maxDimension: 1800, quality: 0.86 });
    token.sheetImageSrc = url;
    token.sheetImageName = file.name || 'karakterlap.png';
    saveSoon();
    renderTokenEditor();
    updateSideSheetViewer(token, true);
    setStatus('Token saját karakterlapja feltöltve.');
  }

  function clearSelectedTokenSheet() {
    const token = selectedToken();
    if (!token) return;
    pushHistory('Token karakterlap törlés');
    token.sheetImageSrc = '';
    token.sheetImageName = '';
    saveSoon();
    renderTokenEditor();
    updateSideSheetViewer(token, true);
    setStatus('Token karakterlap törölve.');
  }

  function updateSideSheetViewer(token = selectedToken(), forceReset = false) {
    if (!el.sideSheetViewport || !el.sideSheetImage || !el.sideSheetEmpty) return;
    const data = getTokenSheetData(token);

    if (!data) {
      sideSheet.tokenId = null;
      sideSheet.src = '';
      el.sideSheetImage.removeAttribute('src');
      if (el.openLargeSheetBtn) el.openLargeSheetBtn.disabled = true;
      el.sideSheetViewport.classList.add('hidden');
      el.sideSheetEmpty.classList.remove('hidden');
      el.sideSheetEmpty.textContent = token ? 'Ehhez a tokenhez nincs feltöltött PNG/JPG karakterlap.' : 'Nincs kiválasztott tokenlap.';
      updateSideSheetZoomLabel();
      return;
    }

    el.sideSheetEmpty.classList.add('hidden');
    if (el.openLargeSheetBtn) el.openLargeSheetBtn.disabled = false;
    el.sideSheetViewport.classList.remove('hidden');

    const changed = sideSheet.tokenId !== token.id || sideSheet.src !== data.src || forceReset;
    sideSheet.tokenId = token.id;
    sideSheet.src = data.src;

    if (el.sideSheetImage.src !== data.src) {
      el.sideSheetImage.src = data.src;
    }

    if (changed) {
      sideSheet.scale = 1;
      sideSheet.x = 0;
      sideSheet.y = 0;
      requestAnimationFrame(fitSideSheetToViewport);
    } else {
      updateSideSheetTransform();
      updateSideSheetZoomLabel();
    }
  }

  function fitSideSheetToViewport() {
    if (!el.sideSheetImage || !el.sideSheetViewport) return;
    const img = el.sideSheetImage;
    const rect = el.sideSheetViewport.getBoundingClientRect();

    if (img.naturalWidth && img.naturalHeight && rect.width && rect.height) {
      sideSheet.fitScale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight, 1);
      sideSheet.scale = sideSheet.fitScale;
    } else {
      sideSheet.fitScale = 1;
      sideSheet.scale = 1;
    }

    sideSheet.x = 0;
    sideSheet.y = 0;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

