  // ── Mock login / registration template ─────────────────────────
  function readMockUsers() {
    try {
      const raw = localStorage.getItem(MOCK_AUTH_USERS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const users = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.users) ? parsed.users : []);
      return users;
    } catch (err) {
      console.warn('Mock auth users parse hiba:', err);
      return [];
    }
  }

  function writeMockUsers(users) {
    localStorage.setItem(MOCK_AUTH_USERS_KEY, JSON.stringify(users));
  }

  function mockUserKey(user) {
    return String(user?.username || user?.displayName || user?.email || '').trim().toLowerCase();
  }

  function ensureDemoMockUser() {
    const users = readMockUsers();
    let changed = false;

    // Régi emailes demo fiók frissítése, hogy ne maradjon bent a gm@cauldron.local / demo logika.
    users.forEach(user => {
      if (user.id === 'mock-gm-demo' || user.email === 'gm@cauldron.local') {
        user.id = 'mock-feli-demo';
        user.displayName = 'Feli';
        user.username = 'Feli';
        user.password = '12345';
        user.role = 'gm';
        delete user.email;
        changed = true;
      }
    });

    const exists = users.some(user => mockUserKey(user) === 'feli');
    if (!exists) {
      users.push({
        id: 'mock-feli-demo',
        displayName: 'Feli',
        username: 'Feli',
        password: '12345',
        role: 'gm',
        createdAt: Date.now()
      });
      changed = true;
    }

    if (changed) writeMockUsers(users);
  }

  function readMockSession() {
    try {
      const raw = localStorage.getItem(MOCK_AUTH_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      console.warn('Mock auth session parse hiba:', err);
      return null;
    }
  }

  function writeMockSession(user) {
    const session = {
      id: user.id,
      displayName: user.displayName || user.username || 'Játékos',
      username: user.username || user.displayName || '',
      role: user.role || 'player',
      loginAt: Date.now()
    };
    localStorage.setItem(MOCK_AUTH_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function clearMockSession() {
    localStorage.removeItem(MOCK_AUTH_SESSION_KEY);
  }

  function setMockAuthMessage(text, kind = '') {
    const node = document.getElementById('mockAuthMessage');
    if (!node) return;
    node.textContent = text || '';
    node.className = 'mock-auth-message' + (kind ? ` ${kind}` : '');
  }

  function showMockAuthMode(mode) {
    const loginForm = document.getElementById('mockLoginForm');
    const registerForm = document.getElementById('mockRegisterForm');
    const loginTab = document.getElementById('mockLoginTab');
    const registerTab = document.getElementById('mockRegisterTab');
    const isRegister = mode === 'register';
    loginForm?.classList.toggle('hidden', isRegister);
    registerForm?.classList.toggle('hidden', !isRegister);
    loginTab?.classList.toggle('active', !isRegister);
    loginTab?.classList.toggle('ghost', isRegister);
    registerTab?.classList.toggle('active', isRegister);
    registerTab?.classList.toggle('ghost', !isRegister);
    setMockAuthMessage('');
  }

  function applyMockSessionToApp(session) {
    if (!session) return;
    state.username = session.displayName || session.username || 'Játékos';
    state.role = session.role || 'player';
    if (el.usernameInput) el.usernameInput.value = state.username;
    if (el.roleSelect) el.roleSelect.value = state.role;
    saveSoon();
  }

  function syncMockAuthUi() {
    const overlay = document.getElementById('mockAuthOverlay');
    const userBar = document.getElementById('mockUserBar');
    const userName = document.getElementById('mockUserName');
    const userRole = document.getElementById('mockUserRole');
    const session = readMockSession();

    if (session) {
      overlay?.classList.add('hidden');
      overlay?.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('auth-locked');
      userBar?.classList.remove('hidden');
      if (userName) userName.textContent = session.displayName || session.username || 'Játékos';
      if (userRole) userRole.textContent = session.role || 'player';
      applyMockSessionToApp(session);
      syncCampaignBadge();
      if (!currentCampaignId || !getCurrentCampaign()) showCampaignScreen(true);
    } else {
      hideCampaignScreen();
      // A belépő az egész eszköztáré: az ablak címe is az (a VTT címét a főmenü bezárásakor visszakapja)
      if (document.title !== "Feli's Dungeon Tools") { window.__feliVttTitle = document.title; document.title = "Feli's Dungeon Tools"; }
      overlay?.classList.remove('hidden');
      overlay?.setAttribute('aria-hidden', 'false');
      document.body.classList.add('auth-locked');
      userBar?.classList.add('hidden');
    }
  }

  function mockLogin(username, password) {
    ensureDemoMockUser();
    const normalizedName = String(username || '').trim().toLowerCase();
    const users = readMockUsers();
    const user = users.find(candidate => mockUserKey(candidate) === normalizedName);
    if (!user || user.password !== password) {
      setMockAuthMessage('Hibás név vagy jelszó. Demo: Feli / 12345', 'error');
      return;
    }
    const session = writeMockSession(user);
    applyMockSessionToApp(session);
    syncUi();
    syncMockAuthUi();
    // Belépés után a főmenü jön (a belépés az egész eszköztáré); onnan a „Feli's VTT” visz a kampányválasztóra
    afterAuth();
    setStatus(`Belépve: ${session.displayName}`);
  }

  function mockRegister({ displayName, password, role }) {
    ensureDemoMockUser();
    const name = String(displayName || '').trim();
    const pwd = String(password || '');
    if (name.length < 2) {
      setMockAuthMessage('Adj meg legalább 2 karakteres nevet.', 'error');
      return;
    }
    if (pwd.length < 3) {
      setMockAuthMessage('A jelszó legyen legalább 3 karakter.', 'error');
      return;
    }
    const users = readMockUsers();
    if (users.some(user => mockUserKey(user) === name.toLowerCase())) {
      setMockAuthMessage('Ezzel a névvel már van fiók. Próbálj belépni.', 'error');
      return;
    }
    const user = {
      id: uid(),
      displayName: name,
      username: name,
      password: pwd,
      role: role === 'gm' ? 'gm' : 'player',
      createdAt: Date.now()
    };
    users.push(user);
    writeMockUsers(users);
    const session = writeMockSession(user);
    applyMockSessionToApp(session);
    syncUi();
    syncMockAuthUi();
    afterAuth();
    setStatus(`Fiók létrehozva: ${session.displayName}`);
  }

  // Belépés / regisztráció után: a főmenü (ha van), különben a kampányválasztó
  function afterAuth() {
    if (window.FeliHub && window.FeliHub.show) window.FeliHub.show();
    else showCampaignScreen(true);
  }

  function initMockAuth() {
    ensureOfflineStorageSchema();
    ensureDemoMockUser();
    // Egyszeri: amikor a belépés a főmenü elé került (2026-11-30), egyszer kiléptetünk, hogy a belépő látszódjon.
    // A fiókok és az adatok megmaradnak; utána a belépés a szokott módon megmarad.
    // try {
    //   if (localStorage.getItem('feli.loginIntro') !== '1') { localStorage.setItem('feli.loginIntro', '1'); clearMockSession(); }
    // } catch (err) { /* nem kritikus */ }

    // A BELÉPÉS EGYELŐRE KI VAN KAPCSOLVA (2026-12-01, „A” cél: offline 1.0). Ha nincs belépve senki,
    // a program magától Feliként (GM) lép be, így a belépő nem jön fel. Visszakapcsolás: töröld ezt a blokkot,
    // és a hub.js végén vedd ki a // jeleket a belépés-ellenőrzés elől.
    if (!readMockSession()) {
      const feli = readMockUsers().find(u => mockUserKey(u) === 'feli');
      if (feli) writeMockSession(feli);
    }

    const loginTab = document.getElementById('mockLoginTab');
    const registerTab = document.getElementById('mockRegisterTab');
    const loginForm = document.getElementById('mockLoginForm');
    const registerForm = document.getElementById('mockRegisterForm');
    const demoLoginBtn = document.getElementById('mockDemoLoginBtn');
    const logoutBtn = document.getElementById('mockLogoutBtn');

    // 👁 jelszó megjelenítése / elrejtése (belépés és regisztráció)
    ['mockLoginPassword', 'mockRegisterPassword'].forEach(id => {
      const input = document.getElementById(id);
      if (!input || input.parentElement.classList.contains('pw-wrap')) return;
      const wrap = document.createElement('span'); wrap.className = 'pw-wrap';
      input.replaceWith(wrap); wrap.appendChild(input);
      const eye = document.createElement('button');
      eye.type = 'button'; eye.className = 'pw-eye'; eye.textContent = '👁'; eye.title = 'Jelszó megjelenítése'; eye.setAttribute('aria-label', eye.title);
      eye.addEventListener('click', () => {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        eye.classList.toggle('on', show);
        eye.title = show ? 'Jelszó elrejtése' : 'Jelszó megjelenítése'; eye.setAttribute('aria-label', eye.title);
        input.focus();
      });
      wrap.appendChild(eye);
    });

    loginTab?.addEventListener('click', () => showMockAuthMode('login'));
    registerTab?.addEventListener('click', () => showMockAuthMode('register'));

    loginForm?.addEventListener('submit', evt => {
      evt.preventDefault();
      const username = document.getElementById('mockLoginName')?.value || '';
      const password = document.getElementById('mockLoginPassword')?.value || '';
      mockLogin(username, password);
    });

    registerForm?.addEventListener('submit', evt => {
      evt.preventDefault();
      mockRegister({
        displayName: document.getElementById('mockRegisterName')?.value || '',
        password: document.getElementById('mockRegisterPassword')?.value || '',
        role: document.getElementById('mockRegisterRole')?.value || 'player'
      });
    });

    demoLoginBtn?.addEventListener('click', () => {
      const nameInput = document.getElementById('mockLoginName');
      const passwordInput = document.getElementById('mockLoginPassword');
      if (nameInput) nameInput.value = 'Feli';
      if (passwordInput) passwordInput.value = '12345';
      mockLogin('Feli', '12345');
    });

    logoutBtn?.addEventListener('click', () => {
      clearMockSession();
      setMockAuthMessage('Kiléptél. Lépj be újra, vagy válts fiókot.', 'ok');
      window.FeliTools?.close?.(true);   // ha egy eszköz nyitva volt, az se maradjon a belépő fölött
      window.FeliHub?.hide?.(true);      // a belépés a főmenü előtt jön
      syncMockAuthUi();
      setStatus('Kilépve.');
    });

    const session = readMockSession();
    if (session) applyMockSessionToApp(session);
    syncMockAuthUi();
  }

  const playSoundCue = kind => window.FeliSound?.play(kind);

  // Kész (data URL) képből térkép: a Beérkezett képek és az asset könyvtár használja
  function setSceneMapSrc(src) {
    pushHistory('Térkép betöltés');
    const scene = activeScene();
    if (isVideoMap(scene) && scene.mapSrc) videoCache.delete(scene.mapSrc);
    scene.mapSrc = src;
    imageCache.delete(src); videoCache.delete(src);
    saveSoon(); render();
    setStatus('Térkép betöltve.');
  }

  async function setMapFromFile(file) {
    if (!file) return;
    pushHistory('Térkép feltöltés');
    const isMp4 = /^video\/(mp4|webm)$/.test(file.type) || /\.(mp4|webm)$/i.test(file.name);
    if (isMp4 && file.size > 3.5 * 1024 * 1024) {
      alert('Az MP4 eredeti minőségben kerül be. Nagyobb videónál (3,5 MB felett) a mentés lassabb lehet, érdemes kisebb fájlt választani.');
    }
    const url = isMp4 ? await readFileAsDataUrl(file) : await fileToDataUrl(file, { maxDimension: 2800, quality: 0.82 });
    const scene = activeScene();
    if (isVideoMap(scene) && scene.mapSrc) videoCache.delete(scene.mapSrc);
    scene.mapSrc = url;
    imageCache.delete(url); videoCache.delete(url);
    if (isMp4) getVideo(url)?.play().catch(() => {});
    saveSoon(); render();
    setStatus(isMp4 ? 'Mozgó (videó) térkép betöltve eredeti minőségben.' : (file.type === 'image/gif' || /\.gif$/i.test(file.name) ? 'Animált GIF térkép betöltve.' : 'Térkép betöltve.'));
  }

  function wireEvents() {
    window.addEventListener('resize', resizeCanvas);
    document.addEventListener('feli:perf', () => { fogCache = null; ensureAuraAnimation(); render(); });
    // Ping fogadása (a GM ablakból érkezik a játékos ablakba)
    window.addEventListener('message', evt => {
      const msg = evt.data;
      if (msg && typeof msg === 'object' && msg.type === PING_MESSAGE && uiState?.playerViewWindow) addPing(msg.payload);
      if (msg && typeof msg === 'object' && msg.type === POINTER_MESSAGE && uiState?.playerViewWindow && msg.payload) {
        sharedPointer = { x: Number(msg.payload.x), y: Number(msg.payload.y), t: performance.now(), color: msg.payload.color || '#fde047', who: msg.payload.who || '' };
        fxKick();
      }
    });
    window.addEventListener('storage', evt => {
      if (evt.key !== PING_KEY || !evt.newValue || !uiState?.playerViewWindow) return;
      try { addPing(JSON.parse(evt.newValue)); } catch (err) { /* hibás adat */ }
    });    window.addEventListener('keydown', evt => {
      if (evt.key === 'Escape' && largeSheet.open) {
        closeLargeSheetViewer(evt);
        return;
      }
      if (evt.key === 'Escape' && uiState.playerView) {
        togglePlayerView();
        return;
      }
      if (evt.code === 'Space' && !(['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable)) {
        spaceDown = true;
        evt.preventDefault();
      }
      if (evt.code === 'KeyF' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        toggleFocusMode();
        return;
      }
      if (evt.code === 'KeyT' && !evt.ctrlKey && !evt.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        if (evt.shiftKey) { targetIds.clear(); render(); setStatus('Célzás törölve.'); return; }
        const under = hitToken(mouse.worldX, mouse.worldY);
        toggleTarget((under || selectedToken())?.id);
        return;
      }
      if (evt.code === 'KeyP' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        togglePlayerView();
        return;
      }
      if (evt.code === 'Delete' || evt.code === 'Backspace') {
        const active = document.activeElement;
        if (active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)) return;
        deleteSelectedToken();
      }
      if (evt.code === 'Enter' && state.tool === 'ruler') {
        evt.preventDefault();
        finalizeRuler();
        return;
      }
      { const pl = toolPlugins.get(state.tool); if (pl?.key && pl.key(evt) === true) { render(); return; } }
      if (evt.code === 'Escape') {
        templateShape = null;
        ruler = null;
        drag = null;
        render();
      }
    });
    window.addEventListener('keyup', evt => {
      if (evt.code === 'Space') spaceDown = false;
    });

    el.canvas.addEventListener('mousedown', onMouseDown);
    el.canvas.addEventListener('mousemove', onMouseMove);
    el.canvas.addEventListener('dblclick', onCanvasDoubleClick);
    window.addEventListener('mouseup', onMouseUp);
    el.canvas.addEventListener('wheel', onWheel, { passive: false });
    el.canvas.addEventListener('contextmenu', evt => {
      evt.preventDefault();
      if (state.tool === 'ruler') {
        finalizeRuler();
        return;
      }
      const pos = canvasMousePos(evt);
      const w = screenToWorld(pos.x, pos.y);
      const token = hitToken(w.x, w.y);
      if (token) {
        state.selectedTokenId = token.id;
        syncUi(); render();
        const rect = el.canvas.getBoundingClientRect();
        openRadialMenu(rect.left + pos.x, rect.top + pos.y, token.id);
      }
    });

    document.addEventListener('keydown', evt => {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === 'z' && !typing) {
        evt.preventDefault();
        if (evt.shiftKey) redoAction();
        else undoAction();
      }
      if ((evt.ctrlKey || evt.metaKey) && evt.key.toLowerCase() === 'y' && !typing) {
        evt.preventDefault();
        redoAction();
      }
    });

    el.usernameInput.addEventListener('input', () => { state.username = el.usernameInput.value.trim() || 'Névtelen'; saveSoon(); });
    el.roleSelect.addEventListener('change', () => { pushHistory('Mód váltás'); state.role = el.roleSelect.value; saveSoon(); syncUi(); render(); });
    el.exportBtn.addEventListener('click', exportState);
    if (el.exportPlayerBtn) el.exportPlayerBtn.addEventListener('click', exportPlayerState);
    if (el.backupBtn) el.backupBtn.addEventListener('click', backupState);
    if (el.undoBtn) el.undoBtn.addEventListener('click', undoAction);
    if (el.redoBtn) el.redoBtn.addEventListener('click', redoAction);
    el.importInput.addEventListener('change', async () => {
      const file = el.importInput.files[0];
      if (!file) return;
      try { await importState(file); }
      catch (err) { alert('Import hiba: ' + err.message); }
      el.importInput.value = '';
    });
    el.resetBtn.addEventListener('click', () => {
      if (!confirm('Biztosan törlöd a helyi mentést? Exportálj előtte, ha meg akarod tartani.')) return;
      pushHistory('Teljes törlés előtt');
      if (currentCampaignId) localStorage.removeItem(campaignStateKey(currentCampaignId));
      else localStorage.removeItem(STORAGE_KEY);
      state = migrate(DEFAULT_STATE());
      imageCache.clear();
      camera = { x: 100, y: 80, scale: 1 };
      saveSoon();
      publishPlayerViewState(true);
      publishPlayerViewCamera(true);
      syncUi();
      render();
    });

    el.addSceneBtn.addEventListener('click', addScene);
    if (el.duplicateSceneBtn) el.duplicateSceneBtn.addEventListener('click', duplicateScene);
    el.deleteSceneBtn.addEventListener('click', deleteScene);

    el.mapInput.addEventListener('change', async () => {
      const file = el.mapInput.files[0];
      if (!file) return;
      await setMapFromFile(file);
      el.mapInput.value = '';
    });

    // Drag & drop: a vászonra húzott kép térkép lesz (Shift nyomva: token a képpel)
    const dropZone = document.querySelector('.stage-wrap') || el.canvas;
    const dtTypes = e => Array.from(e.dataTransfer?.types || []);
    const hasFiles = e => dtTypes(e).includes('Files');
    // Fájl vagy weboldalról húzott kép (URL) is érkezhet
    const hasDropPayload = e => { const ty = dtTypes(e); return ty.includes('Files') || ty.includes('text/uri-list') || ty.includes('text/html'); };
    const isImageFile = f => /^image\//.test(f.type) || /^video\/(mp4|webm)$/.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|avif|mp4|webm)$/i.test(f.name || '');
    async function fileFromDrop(dt) {
      const direct = Array.from(dt.files || []).find(isImageFile);
      if (direct) return direct;
      for (const item of Array.from(dt.items || [])) {
        if (item.kind === 'file') { const f = item.getAsFile(); if (f && isImageFile(f)) return f; }
      }
      let url = (dt.getData('text/uri-list') || '').split('\n').find(l => l && !l.startsWith('#')) || '';
      if (!url) { const m = /<img[^>]+src=["']([^"']+)["']/i.exec(dt.getData('text/html') || ''); url = m ? m[1] : ''; }
      if (/^(https?:|data:image\/)/i.test(url)) {
        try {
          const blob = await (await fetch(url)).blob();
          if (/^image\//.test(blob.type)) return new File([blob], 'kep.' + (blob.type.split('/')[1] || 'png'), { type: blob.type });
        } catch (err) { console.warn('Weboldalról húzott kép letöltése nem sikerült:', err); }
      }
      return null;
    }
    let dropDepth = 0;
    dropZone.addEventListener('dragenter', e => {
      if (!hasDropPayload(e) || uiState.playerViewWindow) return;
      e.preventDefault();
      dropDepth++;
      dropZone.classList.add('drop-active');
    });
    dropZone.addEventListener('dragover', e => {
      if (!hasDropPayload(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      dropZone.classList.toggle('drop-token', e.shiftKey);
    });
    dropZone.addEventListener('dragleave', () => {
      dropDepth = Math.max(0, dropDepth - 1);
      if (!dropDepth) dropZone.classList.remove('drop-active', 'drop-token');
    });
    dropZone.addEventListener('drop', async e => {
      if (!hasDropPayload(e)) return;
      e.preventDefault();
      dropDepth = 0;
      dropZone.classList.remove('drop-active', 'drop-token');
      if (uiState.playerViewWindow || state.role !== 'gm') { setStatus('Képet ledobni csak GM módban lehet.'); return; }
      setStatus('Kép feldolgozása...');
      const shift = e.shiftKey;
      const dropped = Array.from(e.dataTransfer.files || []).filter(isImageFile);
      if (dropped.length > 1) {
        document.dispatchEvent(new CustomEvent('feli:inbox-drop', { detail: { files: dropped } }));
        setStatus(`${dropped.length} fájl a Beérkezett képek közé került (Könyvtár fül).`);
        return;
      }
      const file = await fileFromDrop(e.dataTransfer);
      if (!file) { setStatus('Ezt a képet a böngésző nem adta át. Mentsd le, és a fájlt húzd ide, vagy használd a Térkép feltöltése gombot.'); return; }
      try {
        if (shift && !/(mp4|webm)$/i.test(file.name)) {
          const url = await fileToDataUrl(file, { maxDimension: 512, quality: 0.88 });
          addToken(url);
          setStatus('Token létrehozva a ledobott képpel.');
        } else {
          await setMapFromFile(file);
        }
      } catch (err) {
        console.error(err);
        setStatus('A kép betöltése nem sikerült.');
      }
    });
    // A böngésző ne nyissa meg a fájlt, ha a vásznon kívülre ejtik
    window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', e => { if (hasFiles(e)) e.preventDefault(); });
    el.clearMapBtn.addEventListener('click', () => {
      pushHistory('Térkép törlés');
      const oldMapSrc = activeScene().mapSrc;
      activeScene().mapSrc = null;
      if (oldMapSrc) { imageCache.delete(oldMapSrc); videoCache.delete(oldMapSrc); }
      saveSoon();
      render();
    });
    el.gridSizeInput.addEventListener('change', () => {
      pushHistory('Grid méret módosítás');
      activeScene().gridSize = Math.max(10, Math.min(300, Number(el.gridSizeInput.value) || 70));
      saveSoon();
      syncUi();
      render();
    });
    el.showGridInput.addEventListener('change', () => { pushHistory('Grid láthatóság'); activeScene().showGrid = el.showGridInput.checked; saveSoon(); render(); });
    el.snapGridInput.addEventListener('change', () => { pushHistory('Snap grid'); activeScene().snapGrid = el.snapGridInput.checked; saveSoon(); render(); });
    const clearDrawingsBtn = document.getElementById('clearDrawingsBtn');
    if (clearDrawingsBtn) clearDrawingsBtn.addEventListener('click', () => {
      if (!activeScene().drawings?.length || !confirm('Törlöd az aktív jelenet minden rajzát?')) return;
      pushHistory('Rajzok törlése'); activeScene().drawings = []; saveSoon(); render(); setStatus('Rajzok törölve.');
    });

    el.clearFogBtn.addEventListener('click', () => {
      if (!confirm('Törlöd a ködöt az aktív jelenetről?')) return;
      pushHistory('Köd törlés');
      activeScene().fog = [];
      saveSoon();
      render();
    });

    document.querySelectorAll('[data-tool]').forEach(btn => btn.addEventListener('click', () => {
      ruler = null;
      templateShape = null;
      setSelectedTool(btn.dataset.tool);
      render();
    }));

    [el.sceneTransitionSelect, el.sceneMoodSelect, el.sceneMoodIntensity].filter(Boolean).forEach(input => {
      armFieldHistory(input, 'Jelenet hangulat szerkesztés');
      input.addEventListener('input', applySceneAtmosphereChange);
      input.addEventListener('change', applySceneAtmosphereChange);
    });
    ['sceneParticlesSelect', 'sceneParticlesDensity'].forEach(id => {
      const node = document.getElementById(id);
      if (!node) return;
      armFieldHistory(node, 'Részecskék szerkesztés');
      node.addEventListener('input', applySceneParticleChange);
      node.addEventListener('change', applySceneParticleChange);
    });
    if (el.playSceneTransitionBtn) {      el.playSceneTransitionBtn.addEventListener('click', () => playSceneTransition(sceneTransitionKind(activeScene()), activeScene()?.name || 'Jelenet'));
    }

    el.addTokenBtn.addEventListener('click', () => addToken(null));
    el.tokenImageInput.addEventListener('change', async () => {
      const file = el.tokenImageInput.files[0];
      if (!file) return;
      const url = await fileToDataUrl(file, { maxDimension: 512, quality: 0.88 });
      addToken(url);
      el.tokenImageInput.value = '';
    });

    [el.tokName, el.tokHp, el.tokMaxHp, el.tokW, el.tokH, el.tokColor, el.tokCharacter, el.tokVisible, el.tokLocked,
      el.tokDarkvisionEnabled, el.tokDarkvisionRange, el.tokSinPresenceEnabled, el.tokSinPresenceRange, el.tokSinPresenceLevel,
      el.tokAuraEnabled, el.tokAuraRange, el.tokAuraColor, el.tokTeam, el.tokNotes].filter(Boolean).forEach(input => {
      armFieldHistory(input, 'Token szerkesztés');
      input.addEventListener('input', applyTokenEditorChange);
      input.addEventListener('change', applyTokenEditorChange);
    });
    el.tokFrontBtn?.addEventListener('click', () => reorderSelectedToken(true));
    el.tokBackBtn?.addEventListener('click', () => reorderSelectedToken(false));
    el.duplicateTokenBtn.addEventListener('click', duplicateSelectedToken);
    el.deleteTokenBtn.addEventListener('click', deleteSelectedToken);

    el.addCharacterBtn.addEventListener('click', createCharacter);
    el.deleteCharacterBtn.addEventListener('click', deleteSelectedCharacter);
    [el.charName, el.charPlayer, el.charAncestry, el.charClass, el.charLevel, el.charAc, el.charHp, el.charMaxHp,
      el.charStr, el.charDex, el.charCon, el.charInt, el.charWis, el.charCha, el.charSheetLink, el.charPublic, el.charNotes].forEach(input => {
      armFieldHistory(input, 'Karakterlap szerkesztés');
      input.addEventListener('input', applyCharacterEditorChange);
      input.addEventListener('change', applyCharacterEditorChange);
    });
    el.charFileInput.addEventListener('change', async () => {
      const file = el.charFileInput.files[0];
      if (!file) return;
      try { await setCharacterFile(file); }
      catch (err) { alert('Fájl feltöltési hiba: ' + err.message); }
      el.charFileInput.value = '';
    });
    el.clearCharFileBtn.addEventListener('click', clearCharacterFile);

    el.addInitBtn.addEventListener('click', () => {
      const name = el.initName.value.trim();
      const value = Number(el.initValue.value);
      if (!name || !Number.isFinite(value)) return;
      pushHistory('Iniciativa hozzáadás');
      activeScene().initiative.push({ id: uid(), name, value });
      el.initName.value = '';
      el.initValue.value = '';
      saveSoon();
      renderInitiative();
    });
    if (el.prevInitBtn) el.prevInitBtn.addEventListener('click', prevInitiativeTurn);
    if (el.nextInitBtn) el.nextInitBtn.addEventListener('click', nextInitiativeTurn);
    if (el.tickStatusesBtn) el.tickStatusesBtn.addEventListener('click', () => { pushHistory('Státusz időtartam csökkentés'); tickStatusDurations(); });
    el.sortInitBtn.addEventListener('click', () => {
      pushHistory('Iniciativa rendezés');
      activeScene().initiative.sort((a, b) => b.value - a.value);
      saveSoon();
      renderInitiative();
    });
    el.clearInitBtn.addEventListener('click', () => {
      pushHistory('Iniciativa törlés');
      postCombatSummary(true); // a harc vége: összesítő a chatbe
      activeScene().initiative = [];
      activeScene().initiativeTurnIndex = 0;
      saveSoon();
      renderInitiative();
    });

    el.chatForm.addEventListener('submit', evt => {
      evt.preventDefault();
      const text = el.chatInput.value.trim();
      if (!text) return;
      el.chatInput.value = '';
      try {
        // „Beszélő”: a GM egy token nevében is írhat (a chat és a Discord is ezt a nevet látja)
        const speaker = document.getElementById('chatSpeaker')?.value || '';
        const who = speaker || state.username || 'Névtelen';
        if (chatCommandHooks.some(fn => { try { return fn(text, who) === true; } catch (err) { console.warn('Chat-parancs hiba:', err); return false; } })) return;
        const emote = text.match(/^\/(?:me|emote)\s+(.+)$/i);
        const ooc = text.match(/^\/ooc\s+(.+)$/i);
        const dice = emote || ooc ? null : handleDiceCommand(text);
        if (emote) addChat('emote', who, emote[1]);
        else if (ooc) addChat('ooc', who, ooc[1]);
        else if (dice) {
          addChat('roll', who, dice.message, dice.hidden ? { gmOnly: true } : {});
          document.dispatchEvent(new CustomEvent('feli:roll', { detail: { who, ...dice.anim, hidden: !!dice.hidden } }));
        }
        else addChat('message', who, text);
      } catch (err) {
        addChat('system', 'Rendszer', err.message);
      }
    });

    el.zoomOutBtn.addEventListener('click', () => { camera.scale = Math.max(0.15, camera.scale / 1.2); render(); publishPlayerViewCamera(true); });
    el.zoomInBtn.addEventListener('click', () => { camera.scale = Math.min(4, camera.scale * 1.2); render(); publishPlayerViewCamera(true); });
    el.zoomResetBtn.addEventListener('click', () => { camera = { x: 100, y: 80, scale: 1 }; render(); publishPlayerViewCamera(true); });

    el.toggleLeftSidebarBtn.addEventListener('click', toggleLeftSidebar);
    document.getElementById('sharePointerBtn')?.addEventListener('click', e => {
      uiState.sharePointer = !uiState.sharePointer;
      e.currentTarget.classList.toggle('active', uiState.sharePointer);
      setStatus(uiState.sharePointer ? 'Mutató megosztva: a játékos nézetben látszik, merre mutatsz.' : 'Mutató megosztása kikapcsolva.');
    });
    el.toggleRightSidebarBtn.addEventListener('click', toggleRightSidebar);
    el.focusModeBtn.addEventListener('click', toggleFocusMode);
    if (el.playerViewBtn) el.playerViewBtn.addEventListener('click', togglePlayerView);
    const changeSystemBtn = document.getElementById('changeSystemBtn');
    if (changeSystemBtn) changeSystemBtn.addEventListener('click', () => {
      localStorage.removeItem(SYSTEM_KEY);
      const overlay = document.getElementById('systemPickerOverlay');
      if (overlay) { overlay.style.opacity = '1'; overlay.classList.remove('hidden'); }
    });

    // Token könyvtár
    el.addLibraryEntryBtn.addEventListener('click', () => createLibraryEntry(null));
    el.libraryImageInput.addEventListener('change', async () => {
      const file = el.libraryImageInput.files[0];
      if (!file) return;
      pushHistory('Könyvtár kép feltöltés');
      const url = await fileToDataUrl(file, { maxDimension: 512, quality: 0.88 });
      if (selectedLibraryEntry()) {
        selectedLibraryEntry().imageSrc = url;
        saveSoon();
        renderLibrary();
        renderLibraryEditor();
      } else {
        createLibraryEntry(url);
      }
      el.libraryImageInput.value = '';
    });
    el.libImageInput.addEventListener('change', async () => {
      const file = el.libImageInput.files[0];
      if (!file) return;
      pushHistory('Könyvtár kép csere');
      const url = await fileToDataUrl(file, { maxDimension: 512, quality: 0.88 });
      const entry = selectedLibraryEntry();
      if (!entry) return;
      entry.imageSrc = url;
      saveSoon();
      renderLibrary();
      el.libImageInput.value = '';
    });
    [el.libName, el.libHp, el.libMaxHp, el.libAc, el.libW, el.libH, el.libColor, el.libNotes].forEach(input => {
      armFieldHistory(input, 'Könyvtár elem szerkesztés');
      input.addEventListener('input', applyLibraryEditorChange);
      input.addEventListener('change', applyLibraryEditorChange);
    });
    el.deleteLibraryEntryBtn.addEventListener('click', deleteLibraryEntry);
    el.spawnLibraryEntryBtn.addEventListener('click', () => {
      if (selectedLibraryId) spawnLibraryEntryToScene(selectedLibraryId);
    });

    if (el.frameImageInput) el.frameImageInput.addEventListener('change', async () => {
      const file = el.frameImageInput.files[0];
      if (!file) return;
      const url = await fileToDataUrl(file, { maxDimension: 900, quality: 0.9 });
      createTokenFrame(url, file.name?.replace(/\.[^.]+$/, '') || 'Keret');
      el.frameImageInput.value = '';
    });

    if (el.assetMapInput) el.assetMapInput.addEventListener('change', async () => {
      const file = el.assetMapInput.files[0];
      if (!file) return;
      const url = await fileToDataUrl(file, { maxDimension: 2800, quality: 0.82 });
      createAsset('map', url, file.name?.replace(/\.[^.]+$/, '') || 'Map');
      el.assetMapInput.value = '';
    });
    if (el.assetPropInput) el.assetPropInput.addEventListener('change', async () => {
      const file = el.assetPropInput.files[0];
      if (!file) return;
      const url = await fileToDataUrl(file, { maxDimension: 900, quality: 0.88 });
      createAsset('prop', url, file.name?.replace(/\.[^.]+$/, '') || 'Prop');
      el.assetPropInput.value = '';
    });
    if (el.sessionNotes) {
      armFieldHistory(el.sessionNotes, 'Session jegyzet szerkesztés');
      el.sessionNotes.addEventListener('input', () => {
        state.sessionNotes = el.sessionNotes.value;
        saveSoon();
      });
    }
    if (el.toggleCharacterJournalBtn) el.toggleCharacterJournalBtn.addEventListener('click', () => openCharacterJournal());
    if (el.closeCharacterJournalBtn) el.closeCharacterJournalBtn.addEventListener('click', closeCharacterJournal);
    if (el.characterJournalSelect) el.characterJournalSelect.addEventListener('change', () => openCharacterJournal(el.characterJournalSelect.value));
    if (el.characterJournalNotes) {
      armFieldHistory(el.characterJournalNotes, 'Karakter notes szerkesztés');
      el.characterJournalNotes.addEventListener('input', applyCharacterJournalChange);
    }

    // Encounter builder
    if (el.addEncounterBtn) el.addEncounterBtn.addEventListener('click', createEncounter);
    if (el.deleteEncounterBtn) el.deleteEncounterBtn.addEventListener('click', deleteEncounter);
    if (el.addEncounterEntryBtn) el.addEncounterEntryBtn.addEventListener('click', addSelectedLibraryToEncounter);
    if (el.spawnEncounterBtn) el.spawnEncounterBtn.addEventListener('click', spawnEncounter);
    if (el.encounterName) {
      armFieldHistory(el.encounterName, 'Encounter átnevezés');
      el.encounterName.addEventListener('input', updateEncounterName);
      el.encounterName.addEventListener('change', updateEncounterName);
    }

    // Soundboard
    document.querySelectorAll('.sound-cue').forEach(btn => {
      btn.addEventListener('click', () => playSoundCue(btn.dataset.sound));
    });

    // Hangulat zene – helyi MP3 playlistek (a fájlok nem kerülnek localStorage-ba).
    const playlists = [];
    let activePlaylistId = null;
    let activeTrackIndex = -1;
    const musicPlaylistList = document.getElementById('musicPlaylistList');
    const musicPlaylistEditor = document.getElementById('musicPlaylistEditor');
    const musicPlaylistName = document.getElementById('musicPlaylistName');
    const musicTrackList = document.getElementById('musicTrackList');
    const localMusicPlayer = document.getElementById('localMusicPlayer');
    const musicFilesInput = document.getElementById('musicFilesInput');
    const musicFolderInput = document.getElementById('musicFolderInput');
    const activePlaylist = () => playlists.find(p => p.id === activePlaylistId);
    const mp3Files = files => Array.from(files || []).filter(f => f.type === 'audio/mpeg' || /\.mp3$/i.test(f.name));
    function renderMusicPlaylists() {
      musicPlaylistList.innerHTML = '';
      if (!playlists.length) { musicPlaylistList.innerHTML = '<div class="empty">Még nincs playlist. Hozz létre egyet, majd tölts fel MP3-akat.</div>'; }
      playlists.forEach(p => {
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = `music-playlist-item ghost ${p.id === activePlaylistId ? 'active' : ''}`;
        btn.textContent = `🎵 ${p.name} (${p.tracks.length})`; btn.onclick = () => { activePlaylistId=p.id; activeTrackIndex=-1; renderMusicPlaylists(); renderMusicEditor(); };
        musicPlaylistList.appendChild(btn);
      });
    }
    function renderMusicEditor() {
      const p = activePlaylist(); musicPlaylistEditor.classList.toggle('hidden', !p); if (!p) return;
      musicPlaylistName.textContent = p.name; musicTrackList.innerHTML = '';
      if (!p.tracks.length) musicTrackList.innerHTML = '<div class="empty">Még nincs MP3 a playlistben.</div>';
      p.tracks.forEach((track, i) => {
        const row=document.createElement('div'); row.className=`music-track ${i===activeTrackIndex?'playing':''}`;
        const play=document.createElement('button'); play.type='button'; play.className='ghost'; play.textContent=i===activeTrackIndex?'⏸':'▶'; play.title='Lejátszás'; play.onclick=()=>playTrack(i);
        const title=document.createElement('span'); title.textContent=track.name; title.title=track.path || track.name;
        const remove=document.createElement('button'); remove.type='button'; remove.className='danger ghost'; remove.textContent='×'; remove.title='Szám eltávolítása'; remove.onclick=()=>{ if(i===activeTrackIndex) { localMusicPlayer.pause(); localMusicPlayer.removeAttribute('src'); activeTrackIndex=-1; } URL.revokeObjectURL(track.url); p.tracks.splice(i,1); renderMusicPlaylists(); renderMusicEditor(); };
        row.append(play,title,remove); musicTrackList.appendChild(row);
      });
    }
    function addMusicFiles(files, suggestedName='') {
      const items=mp3Files(files); if(!items.length) return setStatus('Nem találtam MP3 fájlt.');
      let p=activePlaylist(); if(!p) { p={id:uid(),name:suggestedName || `Playlist ${playlists.length+1}`,tracks:[]}; playlists.push(p); activePlaylistId=p.id; }
      p.tracks.push(...items.map(f=>({name:f.name,path:f.webkitRelativePath || f.name,url:URL.createObjectURL(f)})));
      renderMusicPlaylists(); renderMusicEditor(); setStatus(`${items.length} MP3 hozzáadva: ${p.name}.`);
    }
    function playTrack(index) {
      const p=activePlaylist(); if(!p?.tracks[index]) return; activeTrackIndex=index; localMusicPlayer.src=p.tracks[index].url; localMusicPlayer.play().catch(()=>setStatus('A lejátszást a böngésző letiltotta; kattints a lejátszó Play gombjára.')); renderMusicEditor();
    }
    document.getElementById('createPlaylistBtn').onclick=()=>{ const name=prompt('Playlist neve:',`Playlist ${playlists.length+1}`); if(!name?.trim()) return; const p={id:uid(),name:name.trim(),tracks:[]}; playlists.push(p); activePlaylistId=p.id; renderMusicPlaylists(); renderMusicEditor(); };
    document.getElementById('deletePlaylistBtn').onclick=()=>{ const p=activePlaylist(); if(!p || !confirm(`Törlöd ezt: ${p.name}?`)) return; p.tracks.forEach(t=>URL.revokeObjectURL(t.url)); playlists.splice(playlists.indexOf(p),1); activePlaylistId=null; activeTrackIndex=-1; localMusicPlayer.pause(); localMusicPlayer.removeAttribute('src'); renderMusicPlaylists(); renderMusicEditor(); };
    musicFilesInput.onchange=()=>{addMusicFiles(musicFilesInput.files); musicFilesInput.value='';};
    musicFolderInput.onchange=()=>{ const folder=Array.from(musicFolderInput.files)[0]?.webkitRelativePath?.split('/')[0] || 'Mappa playlist'; addMusicFiles(musicFolderInput.files,folder); musicFolderInput.value='';};
    document.getElementById('musicAddFolderBtn').onclick=()=>musicFolderInput.click();
    document.getElementById('musicPrevTrackBtn').onclick=()=>{const p=activePlaylist(); if(p?.tracks.length) playTrack((activeTrackIndex-1+p.tracks.length)%p.tracks.length);};
    document.getElementById('musicNextTrackBtn').onclick=()=>{const p=activePlaylist(); if(p?.tracks.length) playTrack((activeTrackIndex+1)%p.tracks.length);};
    localMusicPlayer.onended=()=>{const p=activePlaylist(); if(p?.tracks.length) playTrack((activeTrackIndex+1)%p.tracks.length);};
    renderMusicPlaylists();

    wireSideSheetEvents();
  }


  function loadCampaignFromJavascript(campaignData, options = {}) {
    if (!campaignData || !Array.isArray(campaignData.scenes)) throw new Error('Nem VTT kampány objektum: hiányzik a scenes lista.');
    pushHistory('JavaScript kampány betöltés előtt');
    const parsed = migrate(JSON.parse(JSON.stringify(campaignData)));
    state = parsed;
    state.selectedTokenId = null;
    state.selectedCharacterId = null;
    if (options.system && SYSTEMS[options.system]) state.system = options.system;
    if (state.system && SYSTEMS[state.system]) localStorage.setItem(SYSTEM_KEY, state.system);

    if (options.name) {
      saveCurrentCampaignNow();
      const id = uid();
      const now = Date.now();
      const campaigns = readCampaigns();
      campaigns.push({
        id,
        name: String(options.name).trim() || 'JavaScript kampány',
        ownerKey: campaignOwnerKey(),
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
        system: state.system || null
      });
      writeCampaigns(campaigns);
      currentCampaignId = id;
      localStorage.setItem(ACTIVE_CAMPAIGN_KEY, id);
      localStorage.setItem(campaignStateKey(id), JSON.stringify(state, media.replacer));
      syncCampaignBadge();
    }

    imageCache.clear();
    camera = { x: 100, y: 80, scale: 1 };
    saveSoon();
    publishPlayerViewState(true);
    publishPlayerViewCamera(true);
    syncUi();
    render();
    setStatus('JavaScriptből betöltött kampány aktív, és átküldve a játékos nézetnek.');
    return state;
  }

  window.FeliVTT = Object.assign(window.FeliVTT || {}, {
    loadCampaign: loadCampaignFromJavascript,
    publishPlayerView: () => { publishPlayerViewState(true); publishPlayerViewCamera(true); },
    getState: () => state,
    // Belső API a külön modulokhoz (extras.js, touch.js, ui-tabs.js)
    api: {
      getState: () => state,
      activeScene,
      uid,
      save: saveSoon,
      render,
      syncUi,
      setStatus,
      pushHistory,
      addChat,
      isPlayerWindow: () => !!uiState?.playerViewWindow,
      // Főmenü (hub.js): belépési állapot és a kampányválasztó megnyitása
      isLoggedIn: () => !!readMockSession(),
      showCampaignScreen: () => showCampaignScreen(true),
      // Eszközök (tools.js): van-e megnyitott kampány, és NPC hozzáadása a token könyvtárhoz
      currentCampaign: () => { const c = getCurrentCampaign(); return c ? { id: c.id, name: c.name } : null; },
      addLibraryNpc,
      addLibraryToken,
      addMonster,
      // Rétegek (layers.js): aktív réteg lekérdezése / váltása
      layers: TOKEN_LAYERS,
      getActiveLayer: () => uiState.activeLayer || 'token',
      setActiveLayer,
      // Varázslat-effektek (spellfx.js): üzenet a külön játékos ablaknak, és a sablon érintett tokenjei
      postToPlayerView: msg => postToPlayerViewWindow(msg),
      templateHitTokens: shape => templateHitTokens(activeScene(), shape),
      importSheetCharacter,
      getCamera: () => ({ ...camera }),
      setCamera(next) {
        camera = { ...camera, ...next };
        render();
        publishPlayerViewCamera(true);
      },
      canvas: () => el.canvas,
      focusToken(id) {
        const t = activeScene().tokens.find(x => x.id === id);
        if (!t) return false;
        state.selectedTokenId = id;
        multiSelectedTokenIds.clear();
        multiSelectedTokenIds.add(id);
        camera.x = canvasVisW() / 2 - (t.x + t.w / 2) * camera.scale;
        camera.y = canvasVisH() / 2 - (t.y + t.h / 2) * camera.scale;
        syncUi(); render();
        return true;
      },
      selectCharacter(id) { state.selectedCharacterId = id; syncUi(); },
      postCombatSummary,
      snapshotBlob,
      registerTool: (id, def) => { toolPlugins.set(id, def); },
      addRenderHook: (stage, fn, name = 'bővítmény') => { (renderHooks[stage] || renderHooks.world).push({ fn, name }); },
      onTokenMove: (fn, name) => tokenMoveHooks.push({ fn, name }),
      onTokenDrop: (fn, name) => tokenDropHooks.push({ fn, name }),
      screenToWorld, worldToScreen,
      clamp: clampNumber,
      selectedTokenIds: () => [...multiSelectedTokenIds],
      fogChanged,
      registerRadialAction,
      registerChatCommand: fn => chatCommandHooks.push(fn),
      normalizeCainSheet,
      normalizeCharacter,
      characterById,
      openBetaSheet: openBetaCharacterSheet,
      renderTokenEditor,
      renderCharacters,
      renderCharacterEditor,
      selectedCharacter,
      cainSkills: CAIN_SKILLS,
      fileToDataUrl,
      readFileAsDataUrl,
      createAsset,
      createLibraryEntry,
      addToken,
      setSceneMapSrc,
      getMainState: () => state,
      selectedLibraryEntry,
      renderLibrary,
      applyHpChange,
      rollTokenAction,
      uiZoom,
      targetIds: () => [...targetIds],
      toggleTarget,
      clearTargets: () => { targetIds.clear(); render(); },
      uniqueTokenName: (name, onlyIfExists) => uniqueTokenName(activeScene(), name, onlyIfExists),
      addChat,
      sendPing,
      isPlayerView: () => !!uiState.playerView,
      gridDistance: (ax, ay, bx, by) => gridDistanceCells(activeScene(), ax, ay, bx, by),
      formatDistance: cells => formatDistance(activeScene(), cells),
      snapPoint,
      hexCenterAt: (x, y) => hexCenterAt(activeScene(), x, y),
      setTool: id => setSelectedTool(id),
      toolIsActive: id => state.tool === id,      hydrate: obj => media.hydrate(obj)
    }
  });

  media.setOnCompacted(() => { if (!uiState?.playerViewWindow) saveSoon(); });
  if (!uiState?.playerViewWindow) {
    // Indulás után néhány másodperccel eltávolítjuk a már sehol nem használt, régi képeket a böngészőtárból.
    setTimeout(() => {
      media.collectGarbage().then(r => { if (r?.removed) console.info(`Média-takarítás: ${r.removed} felesleges kép törölve, ${r.kept} megtartva.`); })
        .catch(err => console.warn('Média-takarítás sikertelen:', err));
    }, 6000);
  }
  hydrateCurrentState();
  wireEvents();
  initCampaigns();
  initMockAuth();
  setupPlayerViewWindowMode();
  syncUi();
  initSystemPicker();
  setTimeout(resizeCanvas, 0);
})();
