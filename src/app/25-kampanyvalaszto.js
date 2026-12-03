  // ── Kampányválasztó mock cloud-save előszoba ──────────────────
  function campaignStateKey(id) {
    return `felis-cauldron-campaign-state-${id}`;
  }

  function readCampaigns() {
    try {
      const raw = localStorage.getItem(CAMPAIGNS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      console.warn('Kampány lista parse hiba:', err);
      return [];
    }
  }

  function writeCampaigns(campaigns) {
    localStorage.setItem(CAMPAIGNS_KEY, JSON.stringify(campaigns));
  }

  function campaignOwnerKey() {
    const session = readMockSession?.();
    return session?.userId || session?.username || 'local-mock-user';
  }

  function visibleCampaigns() {
    const owner = campaignOwnerKey();
    return readCampaigns().filter(campaign => !campaign.ownerKey || campaign.ownerKey === owner);
  }

  function getCurrentCampaign() {
    if (!currentCampaignId) return null;
    return readCampaigns().find(campaign => campaign.id === currentCampaignId) || null;
  }

  function touchCampaign(id, patch = {}) {
    const campaigns = readCampaigns();
    const index = campaigns.findIndex(campaign => campaign.id === id);
    if (index === -1) return;
    campaigns[index] = {
      ...campaigns[index],
      ...patch,
      updatedAt: Date.now()
    };
    writeCampaigns(campaigns);
  }

  function saveCurrentCampaignNow() {
    if (!currentCampaignId) return;
    try {
      clearTimeout(saveTimer);
      const data = JSON.stringify(state, media.replacer);
      const key = campaignStateKey(currentCampaignId);
      const previous = localStorage.getItem(key);
      if (previous && previous !== data) {
        try { localStorage.setItem(BACKUP_KEY, previous); } catch (backupErr) { console.warn('Backup mentés kihagyva:', backupErr); }
      }
      localStorage.setItem(key, data);
      touchCampaign(currentCampaignId, { system: state.system || null });
      publishPlayerViewState(false);
      updateStorageInfo(data.length);
    } catch (err) {
      console.warn('Aktív kampány gyorsmentés hiba:', err);
    }
  }

  function ensureLegacyCampaignCard() {
    if (localStorage.getItem(LEGACY_CAMPAIGN_MIGRATION_KEY)) return;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.scenes)) return;
      const campaigns = readCampaigns();
      if (campaigns.length) return;
      const id = uid();
      const now = Date.now();
      const legacyName = 'Régi helyi kampány';
      campaigns.push({
        id,
        name: legacyName,
        ownerKey: campaignOwnerKey(),
        createdAt: now,
        updatedAt: now,
        system: parsed.system || null
      });
      localStorage.setItem(campaignStateKey(id), raw);
      writeCampaigns(campaigns);
      localStorage.setItem(LEGACY_CAMPAIGN_MIGRATION_KEY, '1');
    } catch (err) {
      console.warn('Régi helyi kampány migráció kihagyva:', err);
    }
  }

  function formatCampaignDate(value) {
    if (!value) return 'nincs dátum';
    try {
      return new Intl.DateTimeFormat('hu-HU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    } catch (_) {
      return new Date(value).toLocaleString();
    }
  }

  function campaignStateFor(id) {
    try {
      const raw = localStorage.getItem(campaignStateKey(id));
      return raw ? migrate(JSON.parse(raw)) : null;
    } catch (_) { return null; }
  }

  function campaignStats(id) {
    const raw = localStorage.getItem(campaignStateKey(id)) || '';
    const data = campaignStateFor(id);
    const scenes = Array.isArray(data?.scenes) ? data.scenes : [];
    const tokens = scenes.reduce((sum, scene) => sum + ((scene.tokens || []).length), 0);
    return { scenes: scenes.length, tokens, size: formatBytes(raw.length) };
  }

  function setCampaignMessage(text, kind = '') {
    if (!el.campaignMessage) return;
    el.campaignMessage.textContent = text || '';
    el.campaignMessage.className = 'campaign-message' + (kind ? ` ${kind}` : '');
  }

  function syncCampaignBadge() {
    if (!el.currentCampaignBadge) return;
    const campaign = getCurrentCampaign();
    el.currentCampaignBadge.textContent = campaign ? `📚 ${campaign.name}` : '📚 Nincs kampány';
    el.currentCampaignBadge.classList.toggle('empty', !campaign);
  }

  function renderCampaignList() {
    if (!el.campaignList) return;
    ensureLegacyCampaignCard();
    const campaigns = visibleCampaigns().sort((a, b) => (b.lastOpenedAt || b.updatedAt || 0) - (a.lastOpenedAt || a.updatedAt || 0));
    el.campaignList.innerHTML = '';

    if (!campaigns.length) {
      const empty = document.createElement('div');
      empty.className = 'campaign-empty';
      empty.textContent = 'Még nincs kampány. Nyomd meg a + Új kampány gombot, adj neki nevet, és indulhat az üres asztal.';
      el.campaignList.appendChild(empty);
      return;
    }

    campaigns.forEach(campaign => {
      const item = document.createElement('article');
      item.className = 'campaign-item' + (campaign.id === currentCampaignId ? ' active' : '');
      const systemInfo = campaign.system && SYSTEMS[campaign.system] ? `${SYSTEMS[campaign.system].icon} ${SYSTEMS[campaign.system].name}` : 'Nincs rendszer kiválasztva';
      const stats = campaignStats(campaign.id);
      item.innerHTML = `
        <div class="campaign-item-main">
          <strong></strong>
          <span>${systemInfo}</span>
          <div class="campaign-stat-row">
            <small>🕯️ Megnyitva: ${formatCampaignDate(campaign.lastOpenedAt || campaign.updatedAt || campaign.createdAt)}</small>
            <small>🎬 ${stats.scenes} jelenet</small>
            <small>⬢ ${stats.tokens} token</small>
            <small>💾 ${stats.size}</small>
          </div>
        </div>
        <div class="campaign-actions">
          <button type="button" class="campaign-open-btn">Megnyitás</button>
          <button type="button" class="campaign-rename-btn ghost">Átnevezés</button>
          <button type="button" class="campaign-duplicate-btn ghost">Duplikálás</button>
          <button type="button" class="campaign-export-btn ghost">Export</button>
          <button type="button" class="campaign-import-btn ghost">Import</button>
          <button type="button" class="campaign-delete-btn danger ghost" title="Kampány törlése">Törlés</button>
        </div>
      `;
      item.querySelector('strong').textContent = campaign.name;
      item.querySelector('.campaign-open-btn')?.addEventListener('click', evt => { evt.stopPropagation(); openCampaign(campaign.id); });
      item.querySelector('.campaign-rename-btn')?.addEventListener('click', evt => { evt.stopPropagation(); renameCampaign(campaign.id); });
      item.querySelector('.campaign-duplicate-btn')?.addEventListener('click', evt => { evt.stopPropagation(); duplicateCampaign(campaign.id); });
      item.querySelector('.campaign-export-btn')?.addEventListener('click', evt => { evt.stopPropagation(); exportCampaignById(campaign.id); });
      item.querySelector('.campaign-import-btn')?.addEventListener('click', evt => { evt.stopPropagation(); beginCampaignImport(campaign.id); });
      item.querySelector('.campaign-delete-btn')?.addEventListener('click', evt => { evt.stopPropagation(); deleteCampaign(campaign.id); });
      item.addEventListener('dblclick', () => openCampaign(campaign.id));
      el.campaignList.appendChild(item);
    });
  }

  function renameCampaign(id) {
    const campaigns = readCampaigns();
    const campaign = campaigns.find(item => item.id === id);
    if (!campaign) return;
    const name = prompt('Új kampánynév:', campaign.name);
    const clean = String(name || '').trim();
    if (!clean) return;
    campaign.name = clean;
    campaign.updatedAt = Date.now();
    writeCampaigns(campaigns);
    renderCampaignList();
    syncCampaignBadge();
    setCampaignMessage(`Átnevezve: ${clean}`, 'ok');
  }

  function duplicateCampaign(id) {
    saveCurrentCampaignNow();
    const campaigns = readCampaigns();
    const campaign = campaigns.find(item => item.id === id);
    if (!campaign) return;
    const raw = localStorage.getItem(campaignStateKey(id));
    if (!raw) { setCampaignMessage('Nincs mit duplikálni, hiányzik a kampány mentése.', 'error'); return; }
    const name = prompt('Másolat neve:', `${campaign.name} másolat`);
    const clean = String(name || '').trim();
    if (!clean) return;
    const newId = uid();
    const now = Date.now();
    campaigns.push({
      ...campaign,
      id: newId,
      name: clean,
      ownerKey: campaignOwnerKey(),
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: null
    });
    localStorage.setItem(campaignStateKey(newId), raw);
    writeCampaigns(campaigns);
    renderCampaignList();
    setCampaignMessage(`Duplikálva: ${clean}`, 'ok');
  }

  function exportCampaignById(id) {
    if (id === currentCampaignId) saveCurrentCampaignNow();
    const campaign = readCampaigns().find(item => item.id === id);
    const raw = localStorage.getItem(campaignStateKey(id));
    if (!campaign || !raw) { setCampaignMessage('Nem találom az exportálandó kampányt.', 'error'); return; }
    const date = new Date().toISOString().slice(0, 10);
    const exported = JSON.parse(raw);
    media.hydrate(exported).then(() => {
      downloadJson(exported, `felis-cauldron-${safeFilename(campaign.name)}-${date}.json`);
      setCampaignMessage(`Exportálva: ${campaign.name}`, 'ok');
    });
  }

  function beginCampaignImport(id) {
    pendingCampaignImportId = id;
    if (el.campaignImportInput) {
      el.campaignImportInput.value = '';
      el.campaignImportInput.click();
    }
  }

  async function importCampaignById(id, file) {
    if (!id || !file) return;
    const campaign = readCampaigns().find(item => item.id === id);
    if (!campaign) return;
    const text = await file.text();
    const parsed = migrate(JSON.parse(text));
    if (!parsed || !Array.isArray(parsed.scenes)) throw new Error('Nem VTT kampány fájl.');
    if (!confirm(`Felülírod ezt a kampányt importtal?\n${campaign.name}`)) return;
    localStorage.setItem(campaignStateKey(id), JSON.stringify(parsed, media.replacer));
    touchCampaign(id, { system: parsed.system || null });
    if (id === currentCampaignId) {
      state = parsed;
      imageCache.clear();
      publishPlayerViewState(true);
      publishPlayerViewCamera(true);
      syncUi();
      render();
    }
    renderCampaignList();
    setCampaignMessage(`Importálva: ${campaign.name}`, 'ok');
  }

  function deleteCampaign(id) {
    const campaigns = readCampaigns();
    const campaign = campaigns.find(item => item.id === id);
    if (!campaign) {
      setCampaignMessage('Nem találom ezt a kampányt.', 'error');
      renderCampaignList();
      return;
    }

    const confirmed = window.confirm(`Biztosan törlöd ezt a kampányt?\n\n${campaign.name}\n\nA hozzá tartozó helyi mentés, térkép, tokenek, köd és jegyzetek is törlődnek.`);
    if (!confirmed) return;

    const deletingActiveCampaign = campaign.id === currentCampaignId;
    if (!deletingActiveCampaign) saveCurrentCampaignNow();

    writeCampaigns(campaigns.filter(item => item.id !== id));
    localStorage.removeItem(campaignStateKey(id));

    if (deletingActiveCampaign) {
      currentCampaignId = null;
      localStorage.removeItem(ACTIVE_CAMPAIGN_KEY);
      state = migrate(DEFAULT_STATE());
      state.selectedTokenId = null;
      state.selectedCharacterId = null;
      historyState.undo = [];
      historyState.redo = [];
      selectedEncounterId = null;
      imageCache.clear();
      camera = { x: 100, y: 80, scale: 1 };
      syncUi();
      render();
    }

    renderCampaignList();
    syncCampaignBadge();
    setCampaignMessage(`Kampány törölve: ${campaign.name}`, 'ok');
    setStatus(`Kampány törölve: ${campaign.name}`);
  }

  function showCampaignScreen(force = false) {
    if (!el.campaignOverlay) return;
    renderCampaignList();
    syncCampaignBadge();
    el.campaignOverlay.classList.remove('hidden');
    el.campaignOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('campaign-locked');
    if (force) setCampaignMessage('Válassz kampányt, vagy hozz létre egy újat.', 'ok');
  }

  function hideCampaignScreen() {
    if (!el.campaignOverlay) return;
    el.campaignOverlay.classList.add('hidden');
    el.campaignOverlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('campaign-locked');
    setCampaignMessage('');
  }

  function createCampaign(name) {
    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) {
      setCampaignMessage('Adj legalább 2 karakteres kampánynevet.', 'error');
      return;
    }
    saveCurrentCampaignNow();
    const id = uid();
    const now = Date.now();
    const newState = migrate(DEFAULT_STATE());
    const session = readMockSession?.();
    if (session) {
      newState.username = session.displayName || session.username || 'GM';
      newState.role = session.role || 'gm';
    }
    newState.selectedTokenId = null;
    newState.selectedCharacterId = null;
    newState.activeSceneId = newState.scenes[0]?.id || 'scene-1';
    const campaigns = readCampaigns();
    campaigns.push({
      id,
      name: cleanName,
      ownerKey: campaignOwnerKey(),
      createdAt: now,
      updatedAt: now,
      system: newState.system || null
    });
    writeCampaigns(campaigns);
    localStorage.setItem(campaignStateKey(id), JSON.stringify(newState));
    if (el.newCampaignName) el.newCampaignName.value = '';
    if (el.newCampaignForm) el.newCampaignForm.classList.add('hidden');
    openCampaign(id);
    setStatus(`Új kampány létrehozva: ${cleanName}`);
  }

  function openCampaign(id) {
    const campaigns = readCampaigns();
    const campaign = campaigns.find(item => item.id === id);
    if (!campaign) {
      setCampaignMessage('Nem találom ezt a kampányt.', 'error');
      return;
    }
    saveCurrentCampaignNow();
    try {
      const raw = localStorage.getItem(campaignStateKey(id));
      state = raw ? migrate(JSON.parse(raw)) : migrate(DEFAULT_STATE());
      hydrateCurrentState();
      currentCampaignId = id;
      localStorage.setItem(ACTIVE_CAMPAIGN_KEY, id);
      historyState.undo = [];
      historyState.redo = [];
      selectedEncounterId = null;
      state.selectedTokenId = null;
      state.selectedCharacterId = null;
      imageCache.clear();
      camera = { x: 100, y: 80, scale: 1 };
      publishPlayerViewState(true);
      publishPlayerViewCamera(true);
      if (state.system && SYSTEMS[state.system]) {
        localStorage.setItem(SYSTEM_KEY, state.system);
        applySystem(state.system);
      } else {
        syncUi();
        render();
      }
      touchCampaign(id, { system: state.system || null, lastOpenedAt: Date.now() });
      hideCampaignScreen();
      syncCampaignBadge();
      setStatus(`Kampány megnyitva: ${campaign.name}`);
      setTimeout(resizeCanvas, 0);
    } catch (err) {
      console.error(err);
      setCampaignMessage('Nem sikerült megnyitni a kampányt. Lehet, hogy sérült a helyi mentés.', 'error');
    }
  }

  function initCampaigns() {
    syncCampaignBadge();
    el.campaignSwitchBtn?.addEventListener('click', () => showCampaignScreen(true));
    el.createCampaignBtn?.addEventListener('click', () => {
      el.newCampaignForm?.classList.toggle('hidden');
      setCampaignMessage('');
      if (!el.newCampaignForm?.classList.contains('hidden')) {
        setTimeout(() => el.newCampaignName?.focus(), 0);
      }
    });
    el.cancelNewCampaignBtn?.addEventListener('click', () => {
      el.newCampaignForm?.classList.add('hidden');
      if (el.newCampaignName) el.newCampaignName.value = '';
      setCampaignMessage('');
    });
    el.newCampaignForm?.addEventListener('submit', evt => {
      evt.preventDefault();
      createCampaign(el.newCampaignName?.value || '');
    });
    el.campaignImportInput?.addEventListener('change', async () => {
      const file = el.campaignImportInput.files[0];
      if (!file || !pendingCampaignImportId) return;
      try { await importCampaignById(pendingCampaignImportId, file); }
      catch (err) { setCampaignMessage('Import hiba: ' + err.message, 'error'); }
      pendingCampaignImportId = null;
      el.campaignImportInput.value = '';
    });
  }


  function ensureOfflineStorageSchema() {
    if (localStorage.getItem(OFFLINE_SCHEMA_KEY)) return;
    try {
      const users = readMockUsers();
      writeMockUsers(users);
      localStorage.setItem(OFFLINE_SCHEMA_KEY, JSON.stringify({
        version: 2,
        keys: { users: MOCK_AUTH_USERS_KEY, session: MOCK_AUTH_SESSION_KEY, campaigns: CAMPAIGNS_KEY, activeCampaign: ACTIVE_CAMPAIGN_KEY },
        upgradedAt: Date.now()
      }));
    } catch (err) {
      console.warn('Offline storage séma jelölés kihagyva:', err);
    }
  }

