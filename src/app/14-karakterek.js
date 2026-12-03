  function createCharacter() {
    const defaultName = isCainSystem() ? `Exorcista ${state.characters.length + 1}` : `Karakter ${state.characters.length + 1}`;
    const name = prompt(isCainSystem() ? 'Regisztrált exorcista neve:' : 'Karakter neve:', defaultName);
    if (!name) return;
    const character = normalizeCharacter({
      id: uid(),
      name,
      playerName: '',
      ancestry: '',
      className: '',
      level: '',
      ac: '',
      hp: '',
      maxHp: '',
      stats: { str: '', dex: '', con: '', int: '', wis: '', cha: '' },
      sheetLink: '',
      sheetFileName: '',
      sheetFileType: '',
      sheetFileSrc: '',
      publicToPlayers: false,
      notes: '',
      journalNotes: '',
      cain: {
        xid: `XID-${String(state.characters.length + 1).padStart(4, '0')}-CAIN`,
        psyche: 3
      }
    }, state.characters.length);
    pushHistory('Karakterlap létrehozás');
    state.characters.push(character);
    state.selectedCharacterId = character.id;
    saveSoon();
    syncUi();
    setStatus(isCainSystem() ? 'Regisztrált exorcista dosszié létrehozva.' : 'Karakterlap létrehozva.');
  }

  // A Karakterlapok eszközből (karakterlapok.html) érkező 5E lap: új kampány-karakter, vagy ha ugyanez a lap
  // már bekerült korábban (sheetSourceId), annak frissítése. A kötött tokenek HP-ja is frissül.
  function importSheetCharacter(data) {
    const src = String(data && data.id || '');
    const pick = d => ({
      name: String(d.name || 'Névtelen karakter').slice(0, 120), playerName: d.playerName || '', ancestry: d.ancestry || '',
      className: d.className || '', level: d.level ?? '', ac: d.ac ?? '', hp: d.hp ?? '', maxHp: d.maxHp ?? '',
      stats: { ...(d.stats || {}) }, dnd5e: JSON.parse(JSON.stringify(d.dnd5e || {}))
    });
    pushHistory('Karakterlap a Karakterlapokból');
    let character = src ? state.characters.find(c => c.sheetSourceId === src) : null;
    const updated = !!character;
    if (character) Object.assign(character, pick(data));
    else {
      character = normalizeCharacter({ id: uid(), ...pick(data), sheetSourceId: src, publicToPlayers: false, notes: '', journalNotes: '' }, state.characters.length);
      state.characters.push(character);
    }
    state.scenes.forEach(scene => scene.tokens.forEach(t => {
      if (t.characterId !== character.id) return;
      const max = Number(character.maxHp), hp = Number(character.hp);
      if (Number.isFinite(max) && character.maxHp !== '') t.maxHp = max;
      if (Number.isFinite(hp) && character.hp !== '') t.hp = hp;
    }));
    state.selectedCharacterId = character.id;
    saveSoon(); syncUi(); render();
    setStatus(`📜 ${character.name}: karakterlap ${updated ? 'frissítve' : 'hozzáadva'} a Karakterlapokból.`);
    return { updated, name: character.name };
  }

  function deleteSelectedCharacter() {
    const character = selectedCharacter();
    if (!character) return;
    if (!confirm(`Törlöd ezt a karakterlapot?\n${character.name}`)) return;
    pushHistory('Karakterlap törlés');
    state.characters = state.characters.filter(c => c.id !== character.id);
    state.scenes.forEach(scene => {
      scene.tokens.forEach(token => {
        if (token.characterId === character.id) token.characterId = null;
      });
    });
    state.selectedCharacterId = null;
    saveSoon();
    syncUi();
    render();
  }

  function renderCharacters() {
    const chars = visibleCharacters();
    el.characterList.innerHTML = '';
    el.playerCharacterNotice.classList.toggle('hidden', state.role === 'gm');
    el.addCharacterBtn.disabled = state.role !== 'gm';
    el.deleteCharacterBtn.disabled = state.role !== 'gm' || !selectedCharacter();

    if (state.selectedCharacterId && !chars.some(c => c.id === state.selectedCharacterId)) {
      state.selectedCharacterId = null;
    }

    chars.forEach(character => {
      const item = document.createElement('div');
      item.className = 'character-item' + (character.id === state.selectedCharacterId ? ' active' : '');
      const left = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = character.name || 'Névtelen karakter';
      const meta = document.createElement('div');
      meta.className = 'character-meta';
      meta.textContent = characterMetaText(character);
      left.appendChild(strong);
      left.appendChild(meta);
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = character.publicToPlayers ? 'Publikus' : 'GM';
      item.appendChild(left);
      item.appendChild(pill);
      item.addEventListener('click', () => {
        state.selectedCharacterId = character.id;
        saveSoon();
        renderCharacters();
        renderCharacterEditor();
        if (el.characterJournalEditor && !el.characterJournalEditor.classList.contains('hidden')) {
          selectedJournalCharacterId = character.id;
          renderCharacterJournal();
        }
      });
      el.characterList.appendChild(item);
    });
  }

  function characterMetaText(character) {
    if (isCainSystem()) {
      const c = normalizeCainSheet(character.cain);
      const parts = [];
      if (character.playerName) parts.push(character.playerName);
      if (c.xid) parts.push(c.xid);
      if (c.agenda) parts.push(`Agenda: ${c.agenda}`);
      parts.push(`CAT ${cainCatLabel(c.cat)}`);
      parts.push(`Psyche ${c.psyche}/3`);
      if (c.sinMarks) parts.push(`Sin ${c.sinMarks}`);
      return parts.join(' · ');
    }
    const parts = [];
    if (character.playerName) parts.push(character.playerName);
    const build = [character.ancestry, character.className].filter(Boolean).join(' / ');
    if (build) parts.push(build);
    if (character.level !== '' && character.level !== null && character.level !== undefined) parts.push(`${character.level}. szint`);
    const hp = character.hp !== '' || character.maxHp !== '' ? `HP ${character.hp || '-'} / ${character.maxHp || '-'}` : '';
    if (hp) parts.push(hp);
    return parts.join(' · ') || 'Nincs kitöltve';
  }

  function renderCharacterEditor() {
    const character = selectedCharacter();
    const canEdit = state.role === 'gm';
    const cainEditor = ensureCainCharacterEditor();
    el.emptyCharacter.classList.toggle('hidden', !!character);

    if (isCainSystem()) {
      el.characterEditor.classList.add('hidden');
      cainEditor.classList.toggle('hidden', !character);
      cainEditor.classList.toggle('readonly', !canEdit);
      if (!character) {
        const preview = cainEditor.querySelector('#cainCharFilePreview');
        if (preview) preview.innerHTML = '';
        return;
      }
      renderCainCharacterEditor(character, canEdit);
      return;
    }

    cainEditor.classList.add('hidden');
    el.characterEditor.classList.toggle('hidden', !character);
    el.characterEditor.classList.toggle('readonly', !canEdit);
    if (!character) {
      el.charFilePreview.innerHTML = '';
      return;
    }

    el.charName.value = character.name || '';
    el.charPlayer.value = character.playerName || '';
    el.charAncestry.value = character.ancestry || '';
    el.charClass.value = character.className || '';
    el.charLevel.value = character.level ?? '';
    el.charAc.value = character.ac ?? '';
    el.charHp.value = character.hp ?? '';
    el.charMaxHp.value = character.maxHp ?? '';
    el.charStr.value = character.stats?.str ?? '';
    el.charDex.value = character.stats?.dex ?? '';
    el.charCon.value = character.stats?.con ?? '';
    el.charInt.value = character.stats?.int ?? '';
    el.charWis.value = character.stats?.wis ?? '';
    el.charCha.value = character.stats?.cha ?? '';
    el.charSheetLink.value = character.sheetLink || '';
    el.charPublic.checked = character.publicToPlayers === true;
    el.charNotes.value = character.notes || '';

    [el.charName, el.charPlayer, el.charAncestry, el.charClass, el.charLevel, el.charAc, el.charHp, el.charMaxHp,
      el.charStr, el.charDex, el.charCon, el.charInt, el.charWis, el.charCha, el.charSheetLink, el.charPublic,
      el.charNotes, el.charFileInput, el.clearCharFileBtn].forEach(input => {
      input.disabled = !canEdit;
    });

    renderCharacterFilePreview(character);
  }

  function renderCharacterFilePreview(character, previewEl = el.charFilePreview) {
    if (!previewEl) return;
    previewEl.innerHTML = '';
    if (character.sheetLink) {
      const link = document.createElement('a');
      link.href = character.sheetLink;
      link.textContent = isCainSystem() ? 'Külső dosszié megnyitása' : 'Külső karakterlap megnyitása';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      previewEl.appendChild(link);
    }

    if (character.sheetFileSrc) {
      if (previewEl.childNodes.length) {
        previewEl.appendChild(document.createElement('hr'));
      }
      const title = document.createElement('div');
      title.textContent = character.sheetFileName || (isCainSystem() ? 'Feltöltött dosszié' : 'Feltöltött karakterlap');
      title.style.marginBottom = '6px';
      previewEl.appendChild(title);

      if ((character.sheetFileType || '').startsWith('image/')) {
        const img = document.createElement('img');
        img.src = character.sheetFileSrc;
        img.alt = character.sheetFileName || 'Karakterlap kép';
        previewEl.appendChild(img);
      } else if (character.sheetFileType === 'application/pdf') {
        const iframe = document.createElement('iframe');
        iframe.src = character.sheetFileSrc;
        iframe.title = character.sheetFileName || 'Karakterlap PDF';
        previewEl.appendChild(iframe);
      } else {
        const a = document.createElement('a');
        a.href = character.sheetFileSrc;
        a.download = character.sheetFileName || 'karakterlap';
        a.textContent = 'Feltöltött fájl letöltése / megnyitása';
        previewEl.appendChild(a);
      }
    }

    if (!character.sheetLink && !character.sheetFileSrc) {
      previewEl.textContent = isCainSystem() ? 'Nincs feltöltött exorcista dosszié fájl vagy link.' : 'Nincs feltöltött karakterlap fájl vagy link.';
    }
  }

  function applyCharacterEditorChange() {
    if (isCainSystem()) {
      applyCainCharacterEditorChange();
      return;
    }
    const character = selectedCharacter();
    if (!character || state.role !== 'gm') return;
    character.name = el.charName.value.trim() || 'Névtelen karakter';
    character.playerName = el.charPlayer.value.trim();
    character.ancestry = el.charAncestry.value.trim();
    character.className = el.charClass.value.trim();
    character.level = el.charLevel.value === '' ? '' : Number(el.charLevel.value);
    character.ac = el.charAc.value === '' ? '' : Number(el.charAc.value);
    character.hp = el.charHp.value === '' ? '' : Number(el.charHp.value);
    character.maxHp = el.charMaxHp.value === '' ? '' : Number(el.charMaxHp.value);
    character.stats = character.stats || {};
    character.stats.str = el.charStr.value === '' ? '' : Number(el.charStr.value);
    character.stats.dex = el.charDex.value === '' ? '' : Number(el.charDex.value);
    character.stats.con = el.charCon.value === '' ? '' : Number(el.charCon.value);
    character.stats.int = el.charInt.value === '' ? '' : Number(el.charInt.value);
    character.stats.wis = el.charWis.value === '' ? '' : Number(el.charWis.value);
    character.stats.cha = el.charCha.value === '' ? '' : Number(el.charCha.value);
    character.sheetLink = el.charSheetLink.value.trim();
    character.publicToPlayers = el.charPublic.checked;
    character.notes = el.charNotes.value;
    saveSoon();
    renderCharacters();
    renderTokens();
  }

  function ensureCainCharacterEditor() {
    let root = document.getElementById('cainCharacterEditor');
    if (root) return root;

    root = document.createElement('div');
    root.id = 'cainCharacterEditor';
    root.className = 'cain-character-editor hidden';
    root.innerHTML = `
      <div class="cain-id-card">
        <div class="cain-sheet-title">
          <span>REGISZTRÁLT EXORCISTA</span>
          <span class="cain-stamp">CASTLE // CAIN</span>
        </div>
        <div id="cainCaseSummary" class="cain-case-summary"></div>
        <label class="field">Név <input id="cainCharName" data-cain-input="name" type="text" /></label>
        <label class="field">Játékos neve <input id="cainCharPlayer" data-cain-input="playerName" type="text" /></label>
        <div class="row gap">
          <label class="field grow">XID <input id="cainXid" data-cain-input="xid" type="text" placeholder="XID-0000-CAIN" /></label>
          <label class="field tiny">CAT
            <select id="cainCat" data-cain-input="cat">
              <option value="0">0</option><option value="1">I</option><option value="2">II</option><option value="3">III</option><option value="4">IV</option><option value="5">V</option>
            </select>
          </label>
        </div>
        <label class="field">Agenda <input id="cainAgenda" data-cain-input="agenda" type="text" /></label>
        <label class="field">Blasphemy <input id="cainBlasphemy" data-cain-input="blasphemy" type="text" /></label>
        <div class="cain-pip-grid">
          <div class="cain-pip-row"><span>PSYCHE</span><div class="cain-pips" data-cain-pips="psyche" data-max="3"></div></div>
          <div class="cain-pip-row"><span>BURST</span><div class="cain-pips" data-cain-pips="burst" data-max="3"></div></div>
          <div class="cain-pip-row"><span>SIN MARK</span><div class="cain-pips cain-square-pips" data-cain-pips="sinMarks" data-max="3"></div></div>
          <div class="cain-pip-row"><span>KIT PONTOK</span><div class="cain-pips" data-cain-pips="kitPoints" data-max="8"></div></div>
          <div class="cain-pip-row"><span>SCRIP</span><div class="cain-pips cain-square-pips" data-cain-pips="scrip" data-max="6"></div></div>
          <div class="cain-pip-row"><span>XP</span><div class="cain-pips" data-cain-pips="xp" data-max="4"></div></div>
          <div class="cain-pip-row"><span>ADVANCES</span><div class="cain-pips" data-cain-pips="advances" data-max="3"></div></div>
        </div>
      </div>

      <div class="cain-card">
        <h3>REGISZTRÁLT KÉSZSÉGEK</h3>
        <div id="cainSkillRows" class="cain-skill-rows"></div>
      </div>

      <div class="cain-tabs">
        <div class="cain-card">
          <h3>ÁLLAPOT</h3>
          <div class="cain-pip-row"><span>INJURIES</span><div class="cain-pips" data-cain-pips="injuries" data-max="5"></div></div>
          <label class="field">Injuries jegyzet <textarea id="cainInjuryNotes" data-cain-input="injuryNotes" rows="2"></textarea></label>
          <div class="cain-pip-row"><span>HOOKS</span><div class="cain-pips" data-cain-pips="hooks" data-max="5"></div></div>
          <label class="field">Hooks <textarea id="cainHookNotes" data-cain-input="hookNotes" rows="2"></textarea></label>
          <div class="cain-pip-row"><span>AFFLICTIONS</span><div class="cain-pips" data-cain-pips="afflictions" data-max="5"></div></div>
          <label class="field">Afflictions <textarea id="cainAfflictionNotes" data-cain-input="afflictionNotes" rows="2"></textarea></label>
        </div>

        <div class="cain-card">
          <h3>DIVINE AGONY</h3>
          <div class="cain-pip-row"><span>DIVINE AGONY</span><div class="cain-pips cain-star-pips" data-cain-pips="divineAgony" data-max="5"></div></div>
          <div class="cain-pip-row"><span>PATHOS</span><div class="cain-pips" data-cain-pips="pathos" data-max="3"></div></div>
        </div>

        <div class="cain-card">
          <h3>AGENDA / KÉPESSÉGEK</h3>
          <label class="field">Agenda items <textarea id="cainAgendaItems" data-cain-input="agendaItems" rows="3"></textarea></label>
          <label class="field">Agenda abilities <textarea id="cainAgendaAbilities" data-cain-input="agendaAbilities" rows="4"></textarea></label>
        </div>

        <div class="cain-card">
          <h3>BLASPHEMY / OBSERVED POWER</h3>
          <label class="field">Passive / leírás <textarea id="cainBlasphemyPassive" data-cain-input="blasphemyPassive" rows="3"></textarea></label>
          <label class="field">Observed powers <textarea id="cainObservedPowers" data-cain-input="observedPowers" rows="4"></textarea></label>
        </div>
      </div>

      <label class="field">Dosszié link / külső dokumentum
        <input id="cainSheetLink" data-cain-input="sheetLink" type="url" placeholder="https://..." />
      </label>
      <label class="buttonlike full">
        Exorcista dosszié fájl feltöltése
        <input id="cainCharFileInput" type="file" accept="image/*,application/pdf" hidden />
      </label>
      <button id="cainClearCharFileBtn" class="ghost full">Feltöltött dosszié törlése</button>
      <div id="cainCharFilePreview" class="sheet-preview"></div>
      <label class="check"><input id="cainCharPublic" data-cain-input="publicToPlayers" type="checkbox" /> Látható játékos módban</label>
      <label class="field">GM jegyzetek / evidence / extra
        <textarea id="cainNotes" data-cain-input="notes" rows="5"></textarea>
      </label>
    `;
    el.characterEditor.insertAdjacentElement('afterend', root);

    const skillWrap = root.querySelector('#cainSkillRows');
    CAIN_SKILLS.forEach(([key, label]) => {
      const row = document.createElement('div');
      row.className = 'cain-skill-row';
      row.innerHTML = `<span>${label}</span><div class="cain-pips" data-cain-pips="skills.${key}" data-max="5"></div>`;
      skillWrap.appendChild(row);
    });

    root.addEventListener('input', evt => {
      if (evt.target.matches('[data-cain-input]')) applyCainCharacterEditorChange();
    });
    root.addEventListener('change', evt => {
      if (evt.target.matches('[data-cain-input]')) applyCainCharacterEditorChange();
    });
    root.querySelector('#cainCharFileInput').addEventListener('change', async evt => {
      const file = evt.target.files[0];
      if (!file) return;
      try { await setCharacterFile(file); }
      catch (err) { alert('Dosszié feltöltési hiba: ' + err.message); }
      evt.target.value = '';
    });
    root.querySelector('#cainClearCharFileBtn').addEventListener('click', clearCharacterFile);
    return root;
  }

  function renderCainCharacterEditor(character, canEdit) {
    character.cain = normalizeCainSheet(character.cain);
    const root = ensureCainCharacterEditor();
    const c = character.cain;
    root.querySelector('#cainCharName').value = character.name || '';
    root.querySelector('#cainCharPlayer').value = character.playerName || '';
    root.querySelector('#cainXid').value = c.xid || '';
    root.querySelector('#cainCat').value = String(c.cat || 0);
    root.querySelector('#cainAgenda').value = c.agenda || '';
    root.querySelector('#cainBlasphemy').value = c.blasphemy || '';
    root.querySelector('#cainInjuryNotes').value = c.injuryNotes || '';
    root.querySelector('#cainHookNotes').value = c.hookNotes || '';
    root.querySelector('#cainAfflictionNotes').value = c.afflictionNotes || '';
    root.querySelector('#cainAgendaItems').value = c.agendaItems || '';
    root.querySelector('#cainAgendaAbilities').value = c.agendaAbilities || '';
    root.querySelector('#cainBlasphemyPassive').value = c.blasphemyPassive || '';
    root.querySelector('#cainObservedPowers').value = c.observedPowers || '';
    root.querySelector('#cainSheetLink').value = character.sheetLink || '';
    root.querySelector('#cainCharPublic').checked = character.publicToPlayers === true;
    root.querySelector('#cainNotes').value = c.notes || '';
    const summary = root.querySelector('#cainCaseSummary');
    if (summary) {
      summary.innerHTML = `
        <span><b>CAT</b> ${cainCatLabel(c.cat)}</span>
        <span><b>XID</b> ${escapeHtml(c.xid || 'UNFILED')}</span>
        <span><b>PSYCHE</b> ${c.psyche || 0}/3</span>
        <span><b>SIN</b> ${c.sinMarks || 0}/3</span>
      `;
    }
    root.querySelectorAll('input, textarea, select, button').forEach(node => {
      if (node.id === 'cainCharFileInput') return;
      node.disabled = !canEdit;
    });
    renderCainPips(root, character, canEdit);
    renderCharacterFilePreview(character, root.querySelector('#cainCharFilePreview'));
  }

  function getCainValue(cain, path) {
    if (path.startsWith('skills.')) return cain.skills[path.split('.')[1]] || 0;
    return cain[path] || 0;
  }

  function setCainValue(cain, path, value) {
    if (path.startsWith('skills.')) cain.skills[path.split('.')[1]] = value;
    else cain[path] = value;
  }

