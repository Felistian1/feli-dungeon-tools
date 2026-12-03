  function togglePlayerView() {
    openPlayerViewWindow();
  }

  function playerViewStorageSnapshot() {
    const activeId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '';
    const key = activeId ? campaignStateKey(activeId) : STORAGE_KEY;
    return `${activeId}::${localStorage.getItem(key) || ''}::${localStorage.getItem(PLAYER_VIEW_STATE_KEY) || ''}`;
  }

  function prepareStateForPlayerWindow() {
    if (!uiState.playerViewWindow) return;
    state.role = 'player';
    state.username = 'Player View';
    state.selectedTokenId = null;
    state.selectedCharacterId = null;
  }

  function refreshPlayerWindowState(force = false) {
    if (!uiState.playerViewWindow) return;
    const snapshot = playerViewStorageSnapshot();
    if (!force && snapshot === playerViewSnapshot) return;
    playerViewSnapshot = snapshot;
    if (applyStoredPlayerViewState(false)) {
      syncUi();
      render();
      return;
    }
    state = loadState();
    hydrateCurrentState();
    prepareStateForPlayerWindow();
    imageCache.clear();
    applyStoredPlayerViewCamera(false);
    syncUi();
    render();
  }

  function setupPlayerViewWindowMode() {
    if (!uiState.playerViewWindow) return;
    uiState.playerView = true;
    document.body.classList.add('player-view', 'player-view-safe');
    document.title = 'Játékos nézet – Feli\'s Cauldron VTT';
    prepareStateForPlayerWindow();
    applyStoredPlayerViewState(false);

    ['mockAuthOverlay', 'campaignOverlay', 'systemPickerOverlay'].forEach(id => {
      const node = document.getElementById(id);
      if (node) {
        node.classList.add('hidden');
        node.setAttribute('aria-hidden', 'true');
      }
    });

    if (el.playerViewOverlay) {
      el.playerViewOverlay.classList.remove('hidden');
      const badge = el.playerViewOverlay.querySelector('.pv-badge');
      if (badge) badge.textContent = '👁 JÁTÉKOS NÉZET – külön ablak';
    }

    let hint = document.getElementById('playerViewExitHint');
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'playerViewExitHint';
      hint.textContent = 'Külön játékos ablak. Escape / P: bezárás.';
      document.body.appendChild(hint);
    }
    hint.classList.remove('fade');
    setTimeout(() => hint.classList.add('fade'), 3200);

    playerViewSnapshot = playerViewStorageSnapshot();
    applyStoredPlayerViewCamera(false);
    window.addEventListener('storage', evt => {
      if (evt.key === PLAYER_VIEW_CAMERA_KEY) {
        applyPlayerViewCameraPayload(evt.newValue, true);
        return;
      }
      if (evt.key === PLAYER_VIEW_STATE_KEY) {
        applyPlayerViewStatePayload(evt.newValue, true);
        return;
      }
      const activeId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '';
      const activeKey = activeId ? campaignStateKey(activeId) : STORAGE_KEY;
      const relevantKeys = new Set([STORAGE_KEY, ACTIVE_CAMPAIGN_KEY, CAMPAIGNS_KEY, PLAYER_VIEW_STATE_KEY, activeKey]);
      if (!evt.key || relevantKeys.has(evt.key)) refreshPlayerWindowState(true);
    });
    window.addEventListener('message', evt => {
      const msg = evt.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === PLAYER_VIEW_STATE_MESSAGE) {
        applyPlayerViewStatePayload(msg.payload || msg, true);
        return;
      }
      if (msg.type === PLAYER_VIEW_CAMERA_MESSAGE) {
        applyPlayerViewCameraPayload(msg.payload || msg, true);
      }
    });
    setInterval(() => refreshPlayerWindowState(false), 800);
    setStatus('Játékos nézet külön ablakban aktív.');
  }

  function toggleFocusMode() {
    const bothHidden = uiState.leftHidden && uiState.rightHidden;
    if (!bothHidden) {
      uiState.leftHidden = true;
      uiState.rightHidden = true;
      el.layout.classList.add('hide-left', 'hide-right');
      el.toggleLeftSidebarBtn.textContent = '▶ Bal';
      el.toggleRightSidebarBtn.textContent = '◀ Jobb';
    } else {
      uiState.leftHidden = false;
      uiState.rightHidden = false;
      el.layout.classList.remove('hide-left', 'hide-right');
      el.toggleLeftSidebarBtn.textContent = '◀ Bal';
      el.toggleRightSidebarBtn.textContent = 'Jobb ▶';
    }
    setTimeout(resizeCanvas, 50);
  }


