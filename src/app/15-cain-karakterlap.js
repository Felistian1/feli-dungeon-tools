  function renderCainPips(root, character, canEdit) {
    const c = character.cain;
    root.querySelectorAll('.cain-pips').forEach(group => {
      const field = group.dataset.cainPips;
      const max = Number(group.dataset.max) || 3;
      const value = Math.max(0, Math.min(max, Number(getCainValue(c, field)) || 0));
      group.innerHTML = '';
      for (let i = 1; i <= max; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cain-pip' + (i <= value ? ' filled' : '');
        btn.setAttribute('aria-label', `${field} ${i}`);
        btn.disabled = !canEdit;
        btn.addEventListener('click', () => {
          const next = (value === i) ? i - 1 : i;
          setCainValue(c, field, next);
          saveSoon();
          renderCainPips(root, character, canEdit);
          renderCharacters();
        });
        group.appendChild(btn);
      }
    });
  }

  function applyCainCharacterEditorChange() {
    const character = selectedCharacter();
    const root = document.getElementById('cainCharacterEditor');
    if (!character || !root || state.role !== 'gm') return;
    character.cain = normalizeCainSheet(character.cain);
    const c = character.cain;
    character.name = root.querySelector('#cainCharName').value.trim() || 'Névtelen exorcista';
    character.playerName = root.querySelector('#cainCharPlayer').value.trim();
    c.xid = root.querySelector('#cainXid').value.trim();
    c.cat = Number(root.querySelector('#cainCat').value) || 0;
    c.agenda = root.querySelector('#cainAgenda').value.trim();
    c.blasphemy = root.querySelector('#cainBlasphemy').value.trim();
    c.injuryNotes = root.querySelector('#cainInjuryNotes').value;
    c.hookNotes = root.querySelector('#cainHookNotes').value;
    c.afflictionNotes = root.querySelector('#cainAfflictionNotes').value;
    c.agendaItems = root.querySelector('#cainAgendaItems').value;
    c.agendaAbilities = root.querySelector('#cainAgendaAbilities').value;
    c.blasphemyPassive = root.querySelector('#cainBlasphemyPassive').value;
    c.observedPowers = root.querySelector('#cainObservedPowers').value;
    c.notes = root.querySelector('#cainNotes').value;
    character.sheetLink = root.querySelector('#cainSheetLink').value.trim();
    character.publicToPlayers = root.querySelector('#cainCharPublic').checked;
    saveSoon();
    renderCharacters();
    renderTokens();
  }

  async function setCharacterFile(file) {
    const character = selectedCharacter();
    if (!character || !file || state.role !== 'gm') return;
    pushHistory('Karakterlap fájl feltöltés');
    const url = await fileToDataUrl(file, { maxDimension: 1800, quality: 0.86 });
    character.sheetFileSrc = url;
    character.sheetFileName = file.name;
    character.sheetFileType = file.type || 'application/octet-stream';
    saveSoon();
    renderCharacterEditor();
    setStatus('Karakterlap fájl feltöltve.');
  }

  function clearCharacterFile() {
    const character = selectedCharacter();
    if (!character || state.role !== 'gm') return;
    pushHistory('Karakterlap fájl törlés');
    character.sheetFileSrc = '';
    character.sheetFileName = '';
    character.sheetFileType = '';
    saveSoon();
    renderCharacterEditor();
  }

  function renderInitiative() {
    const scene = activeScene();
    if (!scene) return;
    scene.round = Math.max(1, Number(scene.round) || 1);
    if (!scene.initiative.length) scene.initiativeTurnIndex = 0;
    else scene.initiativeTurnIndex = Math.max(0, Math.min(scene.initiative.length - 1, Number(scene.initiativeTurnIndex) || 0));
    if (el.initiativeRound) el.initiativeRound.textContent = `Kör ${scene.round}`;
    {
      const turnEntry = scene.initiative[scene.initiativeTurnIndex];
      const turnKey = `${scene.id}:${scene.initiativeTurnIndex}:${turnEntry?.name || ''}`;
      if (lastTurnKey && lastTurnKey !== turnKey && lastTurnScene === scene.id) {
        fxTurnStart(scene);
        document.dispatchEvent(new CustomEvent('feli:turn', { detail: { scene: scene.name || '', round: scene.round, name: isHiddenName(scene, turnEntry?.name) ? '???' : (turnEntry?.name || ''), value: turnEntry?.value } }));
      }
      lastTurnKey = turnKey; lastTurnScene = scene.id;
    }
    el.initiativeList.innerHTML = '';
    scene.initiative.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'initiative-item' + (idx === scene.initiativeTurnIndex ? ' active-turn' : '');
      row.innerHTML = `<strong></strong><span></span><button class="ghost danger" title="Törlés">×</button>`;
      row.querySelector('strong').textContent = `${idx === scene.initiativeTurnIndex ? '▶ ' : ''}${entry.name}`;
      row.querySelector('span').textContent = entry.value;
      row.addEventListener('click', () => {
        pushHistory('Aktív iniciativa váltás');
        scene.initiativeTurnIndex = idx;
        saveSoon();
        renderInitiative();
      });
      row.querySelector('button').addEventListener('click', evt => {
        evt.stopPropagation();
        pushHistory('Iniciativa törlés');
        scene.initiative.splice(idx, 1);
        if (scene.initiativeTurnIndex >= scene.initiative.length) scene.initiativeTurnIndex = 0;
        saveSoon();
        renderInitiative();
      });
      el.initiativeList.appendChild(row);
    });
  }

  function nextInitiativeTurn() {
    const scene = activeScene();
    pushHistory('Következő iniciativa');
    if (!scene.initiative.length) {
      scene.round = (Number(scene.round) || 1) + 1;
      tickStatusDurations();
      return;
    }
    scene.initiativeTurnIndex = Number(scene.initiativeTurnIndex) || 0;
    scene.initiativeTurnIndex += 1;
    if (scene.initiativeTurnIndex >= scene.initiative.length) {
      scene.initiativeTurnIndex = 0;
      scene.round = (Number(scene.round) || 1) + 1;
      tickStatusDurations();
    } else {
      saveSoon();
      renderInitiative();
      setStatus(`Aktív: ${scene.initiative[scene.initiativeTurnIndex]?.name || 'nincs'}`);
    }
    render();
  }

  function prevInitiativeTurn() {
    const scene = activeScene();
    if (!scene.initiative.length) return;
    pushHistory('Előző iniciativa');
    scene.initiativeTurnIndex = Number(scene.initiativeTurnIndex) || 0;
    scene.initiativeTurnIndex = (scene.initiativeTurnIndex - 1 + scene.initiative.length) % scene.initiative.length;
    saveSoon();
    renderInitiative();
    render();
  }

  // Rejtett GM-dobás felfedése: innentől a játékosok is látják, és mehet a Discordra.
  function revealRoll(id) {
    const msg = state.chat.find(m => m.id === id);
    if (!msg || !msg.gmOnly) return;
    msg.gmOnly = false;
    msg.text = String(msg.text || '').replace(/^🙈\s*/, '');
    saveSoon();
    renderChat();
    document.dispatchEvent(new CustomEvent('feli:chat-public', { detail: { msg: { ...msg } } }));
    setStatus('A dobás felfedve a játékosoknak.');
  }

  function renderChat() {
    el.chatLog.innerHTML = '';
    state.chat.slice(-120).forEach(msg => {
      if (msg.gmOnly && state.role !== 'gm') return;
      const div = document.createElement('div');
      div.className = 'chat-message' + (msg.type === 'roll' ? ' roll' : '') + (msg.type === 'emote' ? ' emote' : '') + (msg.type === 'ooc' ? ' ooc' : '') + (msg.gmOnly ? ' gm-only' : '');
      div.dataset.msgId = msg.id || '';
      const time = new Date(msg.time).toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' });
      div.innerHTML = `<span class="time"></span><span class="who"></span><div class="text"></div>`;
      div.querySelector('.time').textContent = time;
      div.querySelector('.who').textContent = msg.type === 'emote' ? `✦ ${msg.who} ` : msg.type === 'ooc' ? `(OOC) ${msg.who}: ` : `${msg.who}: `;
      div.querySelector('.text').textContent = msg.text;
      if (msg.gmOnly && msg.type === 'roll') {
        const reveal = document.createElement('button');
        reveal.type = 'button'; reveal.className = 'ghost reveal-btn';
        reveal.textContent = '👁 Felfed';
        reveal.title = 'A dobás megmutatása a játékosoknak (és a Discordnak)';
        reveal.addEventListener('click', e => { e.stopPropagation(); revealRoll(msg.id); });
        div.appendChild(reveal);
      }
      el.chatLog.appendChild(div);
    });
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
  }

  function updateToolButtons() {
    document.querySelectorAll('[data-tool]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tool === state.tool);
    });
  }

  function setSelectedTool(tool) {
    state.tool = tool;
    saveSoon();
    updateToolButtons();
    const msgs = { select: 'Mozgatás eszköz.', ruler: 'Mérés: kattintással több szakasz, jobb klikk/Enter lezár, Esc töröl.', fog: 'Köd: kattints/húzz köröket a pályára.', 'fog-erase': 'Köd radír: húzd a területre ahol fel akarod tárni.', draw: 'Rajzolás: kattints és húzd az egérrel a pályán.', 'draw-erase': 'Rajz radír: kattints vagy húzz egy vonal törléséhez.', 'tpl-circle': 'Kör sablon: húzd a középpontból a sugárig. Esc töröl.', 'tpl-cone': 'Kúp sablon: húzd a csúcsból a hossz irányába. Esc töröl.', 'tpl-cube': 'Kocka sablon: húzd az egyik oldal közepéből. Esc töröl.', 'tpl-line': 'Vonal sablon: húzd a kezdőponttól a végéig. Esc töröl.', wall: 'Fal: húzd két pont között (GM). Alt = nincs rácsra illesztés.', door: 'Ajtó: húzd két pont között, majd kattints rá nyitáshoz/záráshoz (GM).', 'wall-erase': 'Fal/ajtó radír: kattints egy szakaszra.' };
    setStatus(msgs[tool] || toolPlugins.get(tool)?.hint || '');
    el.canvas.className = toolPlugins.get(tool)?.cursor ? toolPlugins.get(tool).cursor : tool === 'fog' ? 'fog-cursor' : tool === 'fog-erase' ? 'fog-erase-cursor' : tool === 'draw' ? 'draw-cursor' : tool === 'draw-erase' ? 'draw-erase-cursor' : '';
  }

  function applyTokenEditorChange() {
    const t = selectedToken();
    if (!t) return;
    const oldHp = Number(t.hp);
    t.name = el.tokName.value.trim() || (isCainSystem() ? 'Entitás' : 'Token');
    const nextHp = el.tokHp.value === '' ? null : Number(el.tokHp.value);
    t.hp = nextHp;
    t.maxHp = el.tokMaxHp.value === '' ? null : Number(el.tokMaxHp.value);
    if (Number.isFinite(oldHp) && Number.isFinite(Number(nextHp)) && Number(nextHp) !== oldHp) {
      addHpFloater(t, Math.abs(Number(nextHp) - oldHp), Number(nextHp) > oldHp ? 'heal' : 'damage', { log: false });
    }
    t.w = Math.max(10, Number(el.tokW.value) || 70);
    t.h = Math.max(10, Number(el.tokH.value) || 70);
    t.color = el.tokColor.value || '#7c3aed';
    t.characterId = el.tokCharacter.value || null;
    t.visibleToPlayers = el.tokVisible.checked;
    if (el.tokLocked) t.locked = el.tokLocked.checked;
    t.aura = t.aura && typeof t.aura === 'object' ? t.aura : {};
    if (el.tokAuraEnabled) t.aura.enabled = el.tokAuraEnabled.checked;
    if (el.tokAuraRange) t.aura.range = clampNumber(el.tokAuraRange.value, 0, 3000, 60);
    if (el.tokAuraColor) t.aura.color = el.tokAuraColor.value || '#38bdf8';
    if (el.tokTeam) t.team = el.tokTeam.value || '';
    t.darkvision = t.darkvision && typeof t.darkvision === 'object' ? t.darkvision : {};
    if (el.tokDarkvisionEnabled) t.darkvision.enabled = el.tokDarkvisionEnabled.checked;
    if (el.tokDarkvisionRange) t.darkvision.range = clampNumber(el.tokDarkvisionRange.value, 0, 1200, 60);
    t.sinPresence = t.sinPresence && typeof t.sinPresence === 'object' ? t.sinPresence : {};
    if (el.tokSinPresenceEnabled) t.sinPresence.enabled = el.tokSinPresenceEnabled.checked;
    if (el.tokSinPresenceRange) t.sinPresence.range = clampNumber(el.tokSinPresenceRange.value, 0, 1600, 120);
    if (el.tokSinPresenceLevel) t.sinPresence.level = clampNumber(el.tokSinPresenceLevel.value, 1, 3, 1);
    t.notes = el.tokNotes.value;
    saveSoon();
    renderTokens();
    render();
  }

