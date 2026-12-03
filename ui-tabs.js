'use strict';
// A bal és jobb oldalsáv paneljeit fülekre bontja (csak DOM, az app.js-t nem érinti).
// A panelek a DOM-beli sorrendjük alapján vannak a fülekhez rendelve, így a rendszerfüggő
// (pl. CAIN) átnevezések nem zavarják.
(() => {
  const LAYOUTS = {
    left: {
      selector: '.sidebar.left',
      tabs: [
        { id: 'scene', label: '🎬 Jelenet', panels: ['scenes', 'atmosphere', 'map', 'walls'] },
        { id: 'tools', label: '🛠 Eszközök', panels: ['tools', 'tokens'] },
        { id: 'library', label: '📚 Könyvtár', panels: ['library', 'frames', 'inbox', 'assets', 'encounters'] }
      ]
    },
    right: {
      selector: '.sidebar.right',
      tabs: [
        { id: 'token', label: '🎯 Token', panels: ['token', 'sheet'] },
        { id: 'chars', label: '🧙 Karakter', panels: ['characters'] },
        { id: 'combat', label: '⚔ Harc', panels: ['initiative', 'chat'] },
        { id: 'notes', label: '📝 Jegyzet', panels: ['clock', 'calendar', 'handouts', 'shops', 'search', 'notes'] },
        { id: 'cain', label: '☠ CAIN', panels: ['cain-roll', 'cain-hunt', 'cain-talisman', 'cain-sin', 'cain-ref'], cainOnly: true },
        { id: 'media', label: '🎵 Média', panels: ['music', 'soundboard'] }
      ]
    }
  };

  function safeGet(key) { try { return localStorage.getItem(key); } catch (err) { return null; } }
  function safeSet(key, value) { try { localStorage.setItem(key, value); } catch (err) { /* nem kritikus */ } }

  function build(side, config) {
    const sidebar = document.querySelector(config.selector);
    if (!sidebar) return null;
    // A paneleket az azonosítójuk (data-pkey) alapján keressük, így új panel beszúrása nem keveri össze a füleket.
    const byKey = Object.fromEntries([...sidebar.children].filter(n => n.classList.contains('panel') && n.dataset.pkey).map(n => [n.dataset.pkey, n]));
    const panelOf = key => byKey[key];

    const bar = document.createElement('div');
    bar.className = 'sidebar-tabs';
    bar.setAttribute('role', 'tablist');
    const storageKey = `feli-vtt-tab-${side}`;
    let active = safeGet(storageKey);
    if (!config.tabs.some(t => t.id === active)) active = config.tabs[0].id;

    const buttons = new Map();
    function activate(id, remember = true) {
      active = id;
      config.tabs.forEach(tab => {
        const on = tab.id === id;
        buttons.get(tab.id).classList.toggle('active', on);
        buttons.get(tab.id).setAttribute('aria-selected', on ? 'true' : 'false');
        tab.panels.forEach(key => panelOf(key)?.classList.toggle('tab-off', !on));
      });
      if (remember) safeSet(storageKey, id);
    }
    config.tabs.forEach(tab => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sidebar-tab ghost';
      b.setAttribute('role', 'tab');
      b.textContent = tab.label;
      if (tab.cainOnly) b.classList.add('cain-only');
      b.addEventListener('click', () => activate(tab.id));
      buttons.set(tab.id, b);
      bar.appendChild(b);
    });
    sidebar.insertBefore(bar, sidebar.firstChild);
    activate(active, false);
    return { activate, sidebar };
  }

  const left = build('left', LAYOUTS.left);
  const right = build('right', LAYOUTS.right);

  // Token kijelölésekor a jobb oldali „Token” fülre váltunk.
  const editor = document.getElementById('tokenEditor');
  if (right && editor) {
    let wasVisible = !editor.classList.contains('hidden');
    new MutationObserver(() => {
      const visible = !editor.classList.contains('hidden');
      if (visible && !wasVisible) right.activate('token', false);
      wasVisible = visible;
    }).observe(editor, { attributes: true, attributeFilter: ['class'] });
  }

  // Eszköz kiválasztásakor (pl. fal rajzolás) a bal oldali „Eszközök” fül nyitva marad; semmi teendő.
  window.FeliTabs = { left, right };
})();
