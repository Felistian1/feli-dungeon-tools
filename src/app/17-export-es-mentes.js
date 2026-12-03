  function safeFilename(text) {
    return String(text || 'kampany')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'kampany';
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportState() {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(state, `felis-cauldron-${safeFilename(getCurrentCampaign()?.name || 'kampany')}-${date}.json`);
  }

  function backupState() {
    const date = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    downloadJson(state, `felis-cauldron-backup-${date}.json`);
    setStatus('Biztonsági mentés letöltve JSON fájlba.');
  }

  function sanitizePlayerState() {
    const publicCharacters = state.characters.filter(c => c.publicToPlayers).map(c => ({
      ...c,
      notes: c.notes || '',
      journalNotes: '',
      cain: c.cain ? { ...c.cain, notes: '' } : c.cain
    }));
    const publicCharacterIds = new Set(publicCharacters.map(c => c.id));
    const cleanScenes = state.scenes.map(scene => ({
      ...scene,
      fog: Array.isArray(scene.fog) ? scene.fog : [],
      walls: [],
      // A zónák (és a „csak GM” üzenetük) a játékos nézetben nem jelennek meg, ne is kerüljenek át.
      zones: [],
      // A GM-réteg (tokenek, rajzok, alakzatok, feliratok) nem kerül át a játékosokhoz.
      drawings: (Array.isArray(scene.drawings) ? scene.drawings : []).filter(d => !d.gm),
      shapes: (Array.isArray(scene.shapes) ? scene.shapes : []).filter(s => !s.gm),
      tokens: scene.tokens.filter(t => t.visibleToPlayers !== false && t.layer !== 'gm').map(t => ({
        ...t,
        visibleToPlayers: true,
        notes: '',
        characterId: publicCharacterIds.has(t.characterId) ? t.characterId : null,
        // A béta karakterlap csak akkor megy át, ha a GM a játékosoknak láthatóra állította.
        betaSheet: t.betaSheet && t.betaSheet.publicToPlayers ? t.betaSheet : null
      })),
      initiative: scene.initiative.map(i => ({ ...i })),
      initiativeTurnIndex: scene.initiativeTurnIndex || 0,
      round: scene.round || 1
    }));
    return {
      ...state,
      username: 'Player View',
      role: 'player',
      selectedTokenId: null,
      selectedCharacterId: null,
      characters: publicCharacters,
      tokenLibrary: [],
      // GM-only adatok: session jegyzet és az asset könyvtár (még fel nem fedett térképek, propok).
      sessionNotes: '',
      assetLibrary: [],
      handouts: (Array.isArray(state.handouts) ? state.handouts : []).filter(h => h && h.shared).map(h => ({ ...h })),
      // Boltok: csak a megosztottak, GM-jegyzet és rejtett tárgyak nélkül (shop.js).
      shops: (Array.isArray(state.shops) ? state.shops : []).filter(s => s && s.shared).map(s => ({
        ...s,
        gmNote: '',
        items: (Array.isArray(s.items) ? s.items : []).filter(it => it && !it.hidden).map(it => ({ ...it }))
      })),
      encounters: [],
      scenes: cleanScenes,
      combatLog: [],
      // Partikincstár csak megosztva (kampany.js), órák csak a láthatók
      party: state.party && state.party.shared ? { shared: true, coins: { ...(state.party.coins || {}) }, items: (Array.isArray(state.party.items) ? state.party.items : []).map(it => ({ name: it.name, qty: it.qty })) } : null,
      clocks: (Array.isArray(state.clocks) ? state.clocks : []).filter(c => c && c.visible).map(c => ({ ...c })),
      // Frakciók: csak a láthatók, jegyzet és napló nélkül (kampany.js)
      factions: (Array.isArray(state.factions) ? state.factions : []).filter(f => f && f.visible).map(f => ({ id: f.id, name: f.name, rep: f.rep, color: f.color, icon: f.icon })),
      cain: state.cain ? { talismans: (state.cain.talismans || []).filter(t => t.visible !== false), hunt: state.cain.hunt ? { active: !!state.cain.hunt.active, phase: state.cain.hunt.phase || '' } : null } : null,
      inbox: [],
      difficultyCfg: null,
      chat: state.chat.filter(msg => !msg.gmOnly).slice(-80).map(msg => ({ ...msg }))
    };
  }

  function getPlayerViewStatePayload() {
    return {
      type: PLAYER_VIEW_STATE_MESSAGE,
      activeCampaignId: currentCampaignId || localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '',
      campaignName: getCurrentCampaign()?.name || '',
      sentAt: Date.now(),
      state: sanitizePlayerState()
    };
  }

  function postToPlayerViewWindow(message) {
    if (uiState?.playerViewWindow) return false;
    if (!playerViewWindowRef || playerViewWindowRef.closed) return false;
    try {
      playerViewWindowRef.postMessage(message, '*');
      return true;
    } catch (err) {
      return false;
    }
  }

  function publishPlayerViewState(force = false) {
    if (uiState?.playerViewWindow) return;
    let payload;
    let serialized;
    let comparableSerialized;
    try {
      payload = getPlayerViewStatePayload();
      serialized = JSON.stringify(payload, media.replacer);
      // A sentAt minden hívásnál változik, ezért az összehasonlításból kivesszük.
      // Így csak valódi kampány/token változásnál küldünk új player állapotot.
      comparableSerialized = JSON.stringify({
        ...payload,
        sentAt: 0
      }, media.replacer);
    } catch (err) {
      return;
    }
    if (!force && comparableSerialized === lastPlayerViewStateSnapshot) return;
    lastPlayerViewStateSnapshot = comparableSerialized;
    try {
      localStorage.setItem(PLAYER_VIEW_STATE_KEY, serialized);
    } catch (err) {
      // Nagy, képekkel teli kampányoknál a localStorage betelhet. A postMessage ilyenkor is átviszi az élő állapotot.
    }
    postToPlayerViewWindow({ type: PLAYER_VIEW_STATE_MESSAGE, payload });
  }

  function schedulePlayerViewStateSync(force = false) {
    if (uiState?.playerViewWindow) return;
    // Ha nincs megnyitva külön player ablak, nincs mit élőben pumpálni.
    // Megnyitáskor az openPlayerViewWindow úgyis küld egy teljes force állapotot.
    if (!playerViewWindowRef || playerViewWindowRef.closed) return;

    if (force) {
      clearTimeout(playerViewStateSyncTimer);
      playerViewStateSyncTimer = null;
      publishPlayerViewState(true);
      return;
    }

    if (playerViewStateSyncTimer) return;
    playerViewStateSyncTimer = setTimeout(() => {
      playerViewStateSyncTimer = null;
      publishPlayerViewState(false);
    }, 45);
  }

  function applyPlayerViewStatePayload(raw, renderNow = true) {
    if (!uiState?.playerViewWindow || !raw) return false;
    let payload;
    try { payload = typeof raw === 'string' ? JSON.parse(raw) : raw; }
    catch (err) { return false; }

    if (payload?.type === PLAYER_VIEW_STATE_MESSAGE && payload.payload) payload = payload.payload;
    const incomingState = payload?.state && Array.isArray(payload.state.scenes) ? payload.state : payload;
    if (!incomingState || !Array.isArray(incomingState.scenes)) return false;

    try {
      state = migrate(incomingState);
      hydrateCurrentState();
      currentCampaignId = payload?.activeCampaignId || localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || currentCampaignId || null;
      prepareStateForPlayerWindow();
      imageCache.clear();
      applyStoredPlayerViewCamera(false);
      if (renderNow) {
        syncUi();
        render();
      }
      return true;
    } catch (err) {
      console.warn('Player live state sync hiba:', err);
      return false;
    }
  }

  function applyStoredPlayerViewState(renderNow = true) {
    if (!uiState?.playerViewWindow) return false;
    try {
      return applyPlayerViewStatePayload(localStorage.getItem(PLAYER_VIEW_STATE_KEY), renderNow);
    } catch (err) {
      return false;
    }
  }

  function exportPlayerState() {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(sanitizePlayerState(), `felis-cauldron-player-view-${date}.json`);
    setStatus('Player export elkészült: csak a látható tokenek és publikus lapok kerültek bele.');
  }

