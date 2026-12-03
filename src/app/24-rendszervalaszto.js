  // ── Rendszerválasztó ────────────────────────────────────────────
  function initSystemPicker() {
    const overlay = document.getElementById('systemPickerOverlay');
    if (!overlay) return;

    overlay.querySelectorAll('.system-card:not(:disabled)').forEach(btn => {
      btn.addEventListener('click', () => {
        const sys = btn.dataset.system;
        localStorage.setItem(SYSTEM_KEY, sys);
        applySystem(sys, { persist: true });
        overlay.style.opacity = '0';
        overlay.style.transition = 'opacity 0.35s';
        setTimeout(() => overlay.classList.add('hidden'), 360);
      });
    });

    const saved = localStorage.getItem(SYSTEM_KEY) || state.system;
    if (saved && SYSTEMS[saved]) {
      applySystem(saved);
      overlay.classList.add('hidden');
    }
  }

  function applySystem(sys, options = {}) {
    const info = SYSTEMS[sys];
    if (!info) return;
    state.system = sys;
    localStorage.setItem(SYSTEM_KEY, sys);
    const badge = document.getElementById('activeSystemBadge');
    if (badge) {
      badge.textContent = `${info.icon} ${info.name}`;
      badge.classList.add('has-system');
    }
    document.body.dataset.system = sys;
    document.title = `Feli's Cauldron VTT – ${info.name}`;
    configureSystemUi(sys);
    renderCharacters();
    renderCharacterEditor();
    renderScenes();
    renderTokens();
    render();
    if (options.persist) {
      addChat('system', 'Rendszer', `${info.name} rendszer aktív.`);
    } else if (!uiState?.playerViewWindow) {
      saveSoon();
    }
  }

  function setTextContent(selector, text) {
    const node = document.querySelector(selector);
    if (node) node.textContent = text;
  }

  function setButtonText(button, text) {
    if (!button) return;
    button.childNodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) node.nodeValue = '';
    });
    button.insertBefore(document.createTextNode(text), button.firstChild);
  }

  function setLabelTextForInput(inputId, text) {
    const input = document.getElementById(inputId);
    const label = input?.closest('label');
    if (!label) return;
    const firstText = Array.from(label.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.nodeValue.trim());
    if (firstText) firstText.nodeValue = text + ' ';
  }

  function configureSystemUi(sys) {
    const cain = sys === 'cain';
    setTextContent('.brand strong', cain ? "Feli's CAIN VTT" : "Feli's Cauldron VTT");
    // A fejléc kis kockájában a Feli logó (kép) van; csak akkor írunk bele jelet, ha nincs benne kép.
    const logo = document.querySelector('.brand .logo');
    if (logo && !logo.querySelector('img')) logo.textContent = cain ? '△' : '⬢';

    // A panel-címek a panelek azonosítója (data-pkey) alapján cserélődnek, nem a sorrendjük alapján,
    // így új panel beszúrása nem keveri össze a feliratokat.
    const panelTitles = cain
      ? { scenes: 'ÜGYEK', map: 'HELYSZÍN', tools: 'ESZKÖZÖK', tokens: 'ENTITÁSOK', library: 'ARCHÍVUM', assets: 'ASSET TÁR', encounters: 'BEVETÉSI CSOMAGOK',
          token: 'KIJELÖLT OPERÁTOR', sheet: 'DOSSZIÉ NÉZŐ', characters: 'OPERATÍV LAPOK' }
      : { scenes: 'Jelenetek', map: 'Térkép', tools: 'Eszközök', tokens: 'Tokenek', library: 'Token könyvtár', assets: 'Asset könyvtár', encounters: 'Encounter builder',
          token: 'Kijelölt token', sheet: 'Token karakterlap néző', characters: 'Karakterlapok' };
    Object.entries(panelTitles).forEach(([key, text]) => {
      const head = document.querySelector(`.panel[data-pkey="${key}"] h2`);
      if (head) head.textContent = text;
    });
    setButtonText(el.addSceneBtn, cain ? '+ Ügy' : '+ Jelenet');
    setButtonText(el.addTokenBtn, cain ? '+ Entitás' : '+ Token');
    setButtonText(el.addCharacterBtn, cain ? '+ Exorcista' : '+ Karakterlap');
    setLabelTextForInput('tokenImageInput', cain ? 'Entitás kép feltöltése' : 'Token kép feltöltése');
    setLabelTextForInput('tokSheetInput', cain ? 'Entitás / operátor saját dosszié-kép' : 'Token saját lap feltöltése (PNG / kép)');
    const characterHint = document.querySelector('.character-panel .hint');
    if (characterHint) characterHint.textContent = cain
      ? 'GM módban itt vezetheted a regisztrált exorcisták CAIN dossziéit: XID, CAT, Psyche, Burst, Sin Mark, skill pipa és állapot mezők.'
      : 'GM módban ide viheted fel a játékosok karakterlapjait. A lista játék közben is itt marad a jobb oldalon.';
    const tokenSheetHint = document.querySelector('.token-sheet-panel .hint');
    if (tokenSheetHint) tokenSheetHint.textContent = cain
      ? 'Token kijelölésre vagy dupla kattintásra itt jelenik meg a saját DOSSZIÉ PNG/JPG lapja.'
      : 'Token kijelölésre vagy dupla kattintásra itt jelenik meg a token saját PNG/JPG lapja.';

    const musicPresets = document.querySelectorAll('.music-preset');
    const cainMusic = [
      ['Sötét folyosó', 'industrial horror ambience fluorescent hallway'],
      ['Exorcista akció', 'dark anime action horror electronic music'],
      ['Sin jelenlét', 'body horror ambient drone'],
      ['Dosszié nyomozás', 'occult investigation dark ambient'],
      ['Pánik', 'psychological horror tension music'],
      ['Üres intézet', 'abandoned hospital industrial ambience']
    ];
    const dndMusic = [
      ['🍺 Taverna', 'dnd tavern music ambience'],
      ['⚔️ Harc', 'dnd battle combat music epic'],
      ['🕯️ Dungeon', 'dnd dungeon dark ambient music'],
      ['🌲 Erdő', 'dnd forest nature ambient music'],
      ['🔮 Feszültség', 'dnd mystery suspense tension music'],
      ['🏘️ Város', 'dnd town village peaceful music']
    ];
    (cain ? cainMusic : dndMusic).forEach(([label, query], i) => {
      if (!musicPresets[i]) return;
      musicPresets[i].textContent = label;
      musicPresets[i].dataset.query = query;
    });
  }


