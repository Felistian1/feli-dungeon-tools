  async function importState(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.scenes)) throw new Error('Nem VTT kampány fájl.');
    pushHistory('Import előtt');
    state = migrate(parsed);
    imageCache.clear();
    if (state.system && SYSTEMS[state.system]) applySystem(state.system);
    else { syncUi(); render(); }
    saveSoon();
    publishPlayerViewState(true);
    publishPlayerViewCamera(true);
    addChat('system', 'Rendszer', 'Kampány importálva.');
  }

  function toggleLeftSidebar() {
    uiState.leftHidden = !uiState.leftHidden;
    el.layout.classList.toggle('hide-left', uiState.leftHidden);
    el.toggleLeftSidebarBtn.textContent = uiState.leftHidden ? '▶ Bal' : '◀ Bal';
    setTimeout(resizeCanvas, 50);
  }

  function toggleRightSidebar() {
    uiState.rightHidden = !uiState.rightHidden;
    el.layout.classList.toggle('hide-right', uiState.rightHidden);
    el.toggleRightSidebarBtn.textContent = uiState.rightHidden ? '◀ Jobb' : 'Jobb ▶';
    setTimeout(resizeCanvas, 50);
  }

  function currentCameraSyncData() {
    const scene = activeScene();
    const width = canvasVisW() || window.innerWidth || 1;
    const height = canvasVisH() || window.innerHeight || 1;
    const center = screenToWorld(width / 2, height / 2);
    const activeCampaignId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '';
    return {
      activeCampaignId,
      sceneId: scene?.id || state?.activeSceneId || '',
      centerX: Number(center.x.toFixed(3)),
      centerY: Number(center.y.toFixed(3)),
      scale: Number((camera.scale || 1).toFixed(5)),
      sentAt: Date.now()
    };
  }

  function publishPlayerViewCamera(force = false) {
    if (uiState?.playerViewWindow) return;
    const data = currentCameraSyncData();
    const core = `${data.activeCampaignId}::${data.sceneId}::${data.centerX}::${data.centerY}::${data.scale}`;
    if (!force && core === lastCameraSyncCore) return;
    lastCameraSyncCore = core;
    try {
      localStorage.setItem(PLAYER_VIEW_CAMERA_KEY, JSON.stringify(data));
    } catch (err) {
      // Ha a böngésző localStorage-ja épp morcos, a GM nézet akkor is maradjon stabil.
    }
    postToPlayerViewWindow({ type: PLAYER_VIEW_CAMERA_MESSAGE, payload: data });
  }

  function schedulePlayerViewCameraSync() {
    if (uiState?.playerViewWindow || cameraSyncTimer) return;
    cameraSyncTimer = setTimeout(() => {
      cameraSyncTimer = null;
      publishPlayerViewCamera(false);
    }, 25);
  }

  function applyPlayerViewCameraPayload(raw, renderNow = true) {
    if (!uiState?.playerViewWindow || !raw) return false;
    let data;
    try { data = typeof raw === 'string' ? JSON.parse(raw) : raw; }
    catch (err) { return false; }
    if (!data || !Number.isFinite(Number(data.scale))) return false;

    const activeCampaignId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '';
    if (data.activeCampaignId && activeCampaignId && data.activeCampaignId !== activeCampaignId) return false;
    if (data.sceneId && state?.activeSceneId && data.sceneId !== state.activeSceneId) return false;

    const scale = Math.max(0.15, Math.min(4, Number(data.scale)));
    const centerX = Number(data.centerX);
    const centerY = Number(data.centerY);
    if (!Number.isFinite(centerX) || !Number.isFinite(centerY)) return false;

    const width = canvasVisW() || window.innerWidth || 1;
    const height = canvasVisH() || window.innerHeight || 1;
    camera.scale = scale;
    camera.x = width / 2 - centerX * scale;
    camera.y = height / 2 - centerY * scale;
    if (renderNow) render();
    return true;
  }

  function applyStoredPlayerViewCamera(renderNow = true) {
    if (!uiState?.playerViewWindow) return false;
    try {
      return applyPlayerViewCameraPayload(localStorage.getItem(PLAYER_VIEW_CAMERA_KEY), renderNow);
    } catch (err) {
      return false;
    }
  }

  function playerViewUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set(PLAYER_VIEW_PARAM, '1');
    return url.href;
  }

  function setPlayerViewButtonState(open) {
    if (!el.playerViewBtn) return;
    el.playerViewBtn.classList.toggle('active', !!open);
    el.playerViewBtn.textContent = open ? '👁 Játékos nézet nyitva' : '👁 Játékos nézet';
  }

  function startPlayerViewWindowWatcher() {
    if (playerViewWindowWatcher) return;
    playerViewWindowWatcher = setInterval(() => {
      if (!playerViewWindowRef || playerViewWindowRef.closed) {
        playerViewWindowRef = null;
        clearInterval(playerViewWindowWatcher);
        playerViewWindowWatcher = null;
        setPlayerViewButtonState(false);
      }
    }, 900);
  }

  function openPlayerViewWindow() {
    if (uiState.playerViewWindow) {
      window.close();
      return;
    }
    publishPlayerViewState(true);
    publishPlayerViewCamera(true);
    const features = 'popup=yes,width=1280,height=720,resizable=yes,scrollbars=no';
    const win = (playerViewWindowRef && !playerViewWindowRef.closed)
      ? playerViewWindowRef
      : window.open(playerViewUrl(), PLAYER_VIEW_WINDOW_NAME, features);

    if (!win) {
      setStatus('A böngésző blokkolta a külön játékos nézet ablakot. Engedélyezd a popupot ehhez az oldalhoz.');
      return;
    }

    playerViewWindowRef = win;
    try { win.focus(); } catch (err) {}
    setPlayerViewButtonState(true);
    startPlayerViewWindowWatcher();
    setTimeout(() => { publishPlayerViewState(true); publishPlayerViewCamera(true); }, 250);
    setStatus('Játékos nézet külön ablakban megnyitva. Ezt oszd meg Discordon, a GM ablak marad varázslói irányítóban.');
  }

