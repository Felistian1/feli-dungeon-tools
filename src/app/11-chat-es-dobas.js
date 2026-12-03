  function formatRollResult(result, label = '') {
    const modTxt = result.mod ? (result.mod > 0 ? ` + ${result.mod}` : ` - ${Math.abs(result.mod)}`) : '';
    const prefix = label ? `${label} ` : '';
    return `${prefix}${result.expr}: [${result.rolls.join(', ')}]${modTxt} = ${result.total}`;
  }

  // A kockaanimációhoz szükséges, strukturált adat (a chat szövegétől független).
  function rollAnim(r) {
    return { sides: r.sides, values: r.rolls.slice(), kept: null, mod: r.mod, total: r.total, mode: null };
  }

  function handleDiceCommand(text) {
    const raw = String(text || '').trim();
    let m = raw.match(/^\/(?:roll|r)\s+(.+)$/i);
    if (m) { const r = rollDice(m[1]); return { type: 'roll', message: formatRollResult(r), anim: rollAnim(r) }; }

    m = raw.match(/^\/d(\d+)([+-]\d+)?$/i);
    if (m) { const r = rollDice(`1d${m[1]}${m[2] || ''}`); return { type: 'roll', message: formatRollResult(r), anim: rollAnim(r) }; }

    m = raw.match(/^\/(?:gmroll|gr)\s+(.+)$/i);
    if (m) { const r = rollDice(m[1]); return { type: 'roll', message: '🙈 ' + formatRollResult(r), anim: rollAnim(r), hidden: true }; }
    m = raw.match(/^\/(adv|dis)(?:\s+(.+))?$/i);
    if (m) {
      const mode = m[1].toLowerCase();
      // képlet nélkül (/adv) sima d20, csak módosítóval (/adv +5) d20 + módosító
      const arg = String(m[2] || '1d20').trim();
      const expr = /^[+-]\s*\d+$/.test(arg) ? `1d20${arg}` : arg;
      const first = rollDice(expr);
      if (first.count !== 1) throw new Error('Advantage/disadvantage csak 1 dobókockás próbára van: /adv 1d20+5');
      const second = rollDice(expr);
      const chosenRaw = mode === 'adv' ? Math.max(first.rolls[0], second.rolls[0]) : Math.min(first.rolls[0], second.rolls[0]);
      const total = chosenRaw + first.mod;
      const modTxt = first.mod ? (first.mod > 0 ? ` + ${first.mod}` : ` - ${Math.abs(first.mod)}`) : '';
      const keptIndex = mode === 'adv' ? (first.rolls[0] >= second.rolls[0] ? 0 : 1) : (first.rolls[0] <= second.rolls[0] ? 0 : 1);
      return { type: 'roll', message: `${mode === 'adv' ? 'Előny' : 'Hátrány'} ${first.expr}: [${first.rolls[0]}, ${second.rolls[0]}] → ${chosenRaw}${modTxt} = ${total}`, anim: { sides: first.sides, values: [first.rolls[0], second.rolls[0]], kept: keptIndex, mod: first.mod, total, mode } };
    }

    return null;
  }

  function addChat(type, who, text, extra = {}) {
    state.chat.push({ id: uid(), type, who, text, time: Date.now(), ...extra });
    if (state.chat.length > 300) state.chat = state.chat.slice(-300);
    saveSoon();
    renderChat();
  }

  function syncUi() {
    el.usernameInput.value = state.username || '';
    el.roleSelect.value = state.role || 'gm';
    const scene = activeScene();
    el.gridSizeInput.value = scene.gridSize;
    el.showGridInput.checked = scene.showGrid;
    el.snapGridInput.checked = scene.snapGrid;
    safeStep('renderScenes', renderScenes);
    safeStep('renderSceneAtmosphereControls', renderSceneAtmosphereControls);
    safeStep('renderTokens', renderTokens);
    safeStep('renderTokenEditor', renderTokenEditor);
    safeStep('renderCharacters', renderCharacters);
    safeStep('renderCharacterEditor', renderCharacterEditor);
    safeStep('renderInitiative', renderInitiative);
    safeStep('renderChat', renderChat);
    safeStep('renderLibrary', renderLibrary);
    safeStep('renderLibraryEditor', renderLibraryEditor);
    safeStep('renderFrameLibrary', renderFrameLibrary);
    safeStep('renderAssetLibrary', renderAssetLibrary);
    safeStep('renderSessionNotes', renderSessionNotes);
    safeStep('renderCharacterJournal', renderCharacterJournal);
    safeStep('renderEncounters', renderEncounters);
    safeStep('renderEncounterEditor', renderEncounterEditor);
    safeStep('updateToolButtons', updateToolButtons);
    safeStep('updateHistoryButtons', updateHistoryButtons);
    safeStep('updateStorageInfo', updateStorageInfo);
    safeStep('syncCampaignBadge', syncCampaignBadge);
    document.dispatchEvent(new Event('feli:sync'));
  }

  // Jelenet-bélyegképek (a térkép kicsinyített mása) – memóriában gyorsítótárazva
  const sceneThumbs = new Map();
  function sceneThumb(scene) {
    if (!scene.mapSrc || isVideoMap(scene) || String(scene.mapSrc).startsWith('idb:')) return null;
    if (sceneThumbs.has(scene.mapSrc)) return sceneThumbs.get(scene.mapSrc);
    const img = getImage(scene.mapSrc);
    if (!img) return null;
    if (!(img.complete && img.naturalWidth > 0)) {
      img.addEventListener('load', () => { try { renderScenes(); } catch (err) { /* nem kritikus */ } }, { once: true });
      return null;
    }
    const c = document.createElement('canvas');
    c.width = 64; c.height = 40;
    const g = c.getContext('2d');
    const k = Math.max(64 / img.naturalWidth, 40 / img.naturalHeight);
    g.drawImage(img, 0, 0, img.naturalWidth * k, img.naturalHeight * k);
    const url = c.toDataURL('image/jpeg', 0.6);
    sceneThumbs.set(scene.mapSrc, url);
    return url;
  }
  const collapsedSceneFolders = new Set();

  function renderScenes() {
    el.sceneList.innerHTML = '';
    const folders = [...new Set(state.scenes.map(s => s.folder || ''))].sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'hu')));
    folders.forEach(folder => {
      if (folder) {
        const head = document.createElement('button');
        head.type = 'button'; head.className = 'scene-folder ghost';
        const closed = collapsedSceneFolders.has(folder);
        head.textContent = `${closed ? '▸' : '▾'} 📁 ${folder}`;
        head.addEventListener('click', () => { if (collapsedSceneFolders.has(folder)) collapsedSceneFolders.delete(folder); else collapsedSceneFolders.add(folder); renderScenes(); });
        el.sceneList.appendChild(head);
        if (closed) return;
      }
      state.scenes.filter(s => (s.folder || '') === folder).forEach(scene => {
        const item = document.createElement('div');
        item.className = 'scene-item' + (scene.id === state.activeSceneId ? ' active' : '');
        item.innerHTML = `<img class="scene-thumb hidden" alt="" /><div class="scene-text"><strong></strong><div class="scene-meta"></div></div><button type="button" class="ghost scene-folder-btn" title="Mappa beállítása">📁</button><span>›</span>`;
        item.querySelector('strong').textContent = scene.name;
        item.querySelector('.scene-meta').textContent = `${scene.tokens.length} ${isCainSystem() ? 'entitás' : 'token'}`;
        const thumb = sceneThumb(scene);
        if (thumb) { const im = item.querySelector('.scene-thumb'); im.src = thumb; im.classList.remove('hidden'); }
        item.querySelector('.scene-folder-btn').addEventListener('click', ev => {
          ev.stopPropagation();
          const name = prompt('Mappa neve (üresen hagyva: nincs mappa):', scene.folder || '');
          if (name === null) return;
          pushHistory('Jelenet mappa');
          scene.folder = name.trim().slice(0, 40);
          saveSoon(); renderScenes();
        });
        item.addEventListener('click', () => switchScene(scene.id));
        item.addEventListener('dblclick', () => {
          const name = prompt('Új jelenetnév:', scene.name);
          if (name) {
            pushHistory('Jelenet átnevezés');
            scene.name = name;
            saveSoon();
            syncUi();
          }
        });
        el.sceneList.appendChild(item);
      });
    });
  }

  function sceneTransitionKind(scene = activeScene()) {
    const wanted = scene?.transitionType || 'auto';
    if (wanted === 'none') return 'none';
    if (wanted === 'parchment' || wanted === 'casefile' || wanted === 'theme') return wanted;
    return isCainSystem() ? 'casefile' : 'parchment';
  }

  function transitionSubtitle(kind) {
    if (kind === 'casefile') return 'CASTLE // CAIN // CASE FILE OPENED';
    if (kind === 'parchment') return 'THE PAGE TURNS';
    if (kind === 'theme') return '';
    return '';
  }

  function playSceneTransition(kind = sceneTransitionKind(), title = activeScene()?.name || 'Jelenet') {
    const overlay = el.sceneTransitionOverlay || document.getElementById('sceneTransitionOverlay');
    if (!overlay || kind === 'none' || isPerf()) return;
    overlay.className = 'scene-transition-overlay hidden';
    void overlay.offsetWidth;
    overlay.className = `scene-transition-overlay ${kind} visible`;
    overlay.setAttribute('aria-hidden', 'false');
    overlay.innerHTML = `<div class="transition-card"><div><strong></strong><small></small></div></div>`;
    overlay.querySelector('strong').textContent = title;
    overlay.querySelector('small').textContent = transitionSubtitle(kind);
    window.clearTimeout(playSceneTransition._timer);
    playSceneTransition._timer = window.setTimeout(() => {
      overlay.className = 'scene-transition-overlay hidden';
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML = '';
    }, kind === 'casefile' ? 980 : 900);
  }

  function switchScene(sceneId) {
    if (!sceneId || sceneId === state.activeSceneId) return;
    const next = state.scenes.find(scene => scene.id === sceneId);
    if (!next) return;
    state.activeSceneId = next.id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
    playSceneTransition(sceneTransitionKind(next), next.name || 'Jelenet');
    document.dispatchEvent(new CustomEvent('feli:scene-change', { detail: { name: next.name || 'Jelenet' } }));
  }

  function renderSceneParticleControls() {
    const sel = document.getElementById('sceneParticlesSelect');
    const dens = document.getElementById('sceneParticlesDensity');
    if (!sel || !dens) return;
    const scene = activeScene();
    normalizeSceneAtmosphere(scene);
    sel.value = scene.particles.type;
    dens.value = String(scene.particles.density);
    dens.disabled = scene.particles.type === 'none';
  }

