'use strict';
// Eszközök a VTT-n belül, teljes képernyős rétegben, beágyazott ablakkal:
//   ocrc → kapcsolati-terkep.html (Feli's OCRC)
//   npc  → npc-generator.html (NPC- és névgenerátor)
//   wiki → lore-codex.html (Világ-wiki; handoutot küldhet a VTT-be, és más eszközből adott oldalra nyitható)
//   gallery → karakterek.html (Arcképcsarnok: karakterkártyák képpel és leírással)
//   token → token-keszito.html (Token-készítő: kerek / szögletes / hatszög token kerettel; a VTT token könyvtárába küldhető)
//   sheets → karakterlapok.html (Karakterlapok: 5E lapok könyvtára; a kampány karakterei közé vagy a wikibe küldhető)
//   planner → naptar.html (Session-naptár: valós magyar naptár, ki mikor ér rá, kitűzött sessionök)
//   books → konyvek.html (Könyvespolc: a „PDF BOOKS” mappa PDF-jei, oldalanként kész képként)
//   help → sugo.html (Súgó: minden eszköz rövid leírása, kereshető)
// Egy eszköz első megnyitáskor töltődik be, és bezárás után is betöltve marad (újranyitáskor azonnal ott van).
// Az adataik a VTT-vel közös böngésző-tárolóban vannak. A külön játékos ablakban nincsenek.
(() => {
  const TOOLS = {
    ocrc: { src: 'kapcsolati-terkep.html', title: "Feli's OCRC", button: 'openRelMapBtn' },
    npc: { src: 'npc-generator.html', title: 'NPC- és névgenerátor', button: 'openNpcBtn' },
    wiki: { src: 'lore-codex.html', title: 'Világ-wiki', button: 'openWikiBtn' },
    gallery: { src: 'karakterek.html', title: 'Arcképcsarnok', button: 'openGalleryBtn' },
    token: { src: 'token-keszito.html', title: 'Token-készítő', button: 'openTokenBtn' },
    sheets: { src: 'karakterlapok.html', title: 'Karakterlapok', button: 'openSheetsBtn' },
    planner: { src: 'naptar.html', title: 'Session-naptár', button: 'openPlannerBtn' },
    help: { src: 'sugo.html', title: 'Súgó', button: 'openHelpBtn' },
    scroll: { src: 'tekercs.html', title: 'Tekercskészítő', button: 'openScrollBtn' },
    tables: { src: 'tablak.html', title: 'Véletlen táblák', button: 'openTablesBtn' },
    plan: { src: 'alaprajz.html', title: 'Alaprajz-rajzoló', button: 'openPlanBtn' },
    atlas: { src: 'atlasz.html', title: 'A Végtelen Könyvtár Atlasza', button: 'openAtlasBtn' },
    city: { src: 'varosgenerator.html', title: 'Városgenerátor', button: 'openCityBtn' },
    world: { src: 'vilagterkep.html', title: 'Világtérkép-generátor', button: 'openWorldBtn' },
    books: { src: 'konyvek.html', title: 'Könyvespolc', button: 'openBooksBtn' },
    pot: { src: 'ust.html', title: 'Feli üstje', unload: true },   // easter egg (hub-fun.js); bezáráskor leáll, a haladás megmarad
    ink: { src: 'tinta.html', title: 'Tintakártya', unload: true },   // easter egg (hub-fun.js)
    scpnet: { src: 'scpnet.html', title: 'SCPNET', unload: true }   // easter egg (hub-fun.js); bezáráskor teljesen leáll
  };
  const isPlayerWindow = new URLSearchParams(location.search).get('playerView') === '1';
  if (isPlayerWindow) { Object.values(TOOLS).forEach(t => document.getElementById(t.button)?.remove()); document.getElementById('openMusicBtn')?.remove(); return; }

  const layers = {};          // id → { layer, frame }
  let current = null, lastFocus = null, onClose = null;

  function build(id) {
    const def = TOOLS[id];
    const layer = document.createElement('div');
    layer.className = 'relmap-layer tool-layer hidden';
    layer.dataset.tool = id;
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', def.title);
    const frame = document.createElement('iframe');
    frame.className = 'relmap-frame';
    frame.title = def.title;
    frame.src = def.src;
    layer.appendChild(frame);
    document.body.appendChild(layer);
    const entry = { layer, frame, loaded: false, queue: [] };
    // a betöltés előtt küldött üzenetek (pl. „nyisd meg ezt az oldalt”) a betöltés után mennek át
    frame.addEventListener('load', () => { entry.loaded = true; entry.queue.splice(0).forEach(m => post(entry, m)); });
    return (layers[id] = entry);
  }
  function post(entry, msg) {
    if (!entry.loaded) { entry.queue.push(msg); return; }
    try { entry.frame.contentWindow.postMessage(msg, '*'); } catch (err) { /* nem kritikus */ }
  }

  // opts.onClose: bezáráskor ez fut (pl. a főmenüből nyitva vissza a főmenübe)
  function open(id, opts = {}) {
    if (!TOOLS[id]) return;
    if (current && current !== id) close(true);
    const { layer, frame } = layers[id] || build(id);
    onClose = typeof opts.onClose === 'function' ? opts.onClose : null;
    lastFocus = document.activeElement;
    // Betöltés közben a réteg háttere igazodjon az eszközök témájához (ne villanjon világosan sötét módban)
    let t = null; try { t = localStorage.getItem('ocrel.theme'); } catch (err) { /* nem kritikus */ }
    layer.classList.toggle('dark', t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
    layer.classList.remove('hidden');
    document.body.classList.add('relmap-open');
    current = id;
    setTimeout(() => { try { frame.contentWindow.focus(); } catch (err) { /* nem kritikus */ } }, 60);
  }

  function close(silent) {
    if (!current) return;
    layers[current].layer.classList.add('hidden');
    if (TOOLS[current].unload) { layers[current].layer.remove(); delete layers[current]; }
    document.body.classList.remove('relmap-open');
    current = null;
    const cb = onClose; onClose = null;
    if (silent) return;
    if (cb) cb(); else if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  const sourceTool = src => Object.keys(layers).find(id => layers[id].frame.contentWindow === src);

  window.addEventListener('message', evt => {
    const id = sourceTool(evt.source);
    const msg = evt.data;
    if (!id || !msg || typeof msg !== 'object') return;
    if (msg.type === 'ocrel-close' || msg.type === 'feli-tool-close') { if (current === id) close(); return; }
    const reply = data => { try { evt.source.postMessage({ ...data, reqId: msg.reqId }, '*'); } catch (err) { /* nem kritikus */ } };
    const api = window.FeliVTT && window.FeliVTT.api;
    // Az NPC-generátor kérdezi: van-e megnyitott kampány (a „Token könyvtárba” gombhoz)
    if (msg.type === 'feli-vtt-status') {
      reply({ type: 'feli-vtt-status', campaign: api && api.currentCampaign ? api.currentCampaign() : null });
    } else if (msg.type === 'feli-open-tool' && TOOLS[msg.tool]) {
      // Egyik eszközből a másikba (pl. OCRC → Világ-wiki adott oldala); a visszaút ugyanoda vezet, ahova az előzőé
      const keepOnClose = onClose;
      open(msg.tool, { onClose: keepOnClose });
      if (msg.tool === 'wiki' && msg.page) post(layers.wiki, { type: 'feli-wiki-open', title: String(msg.page).slice(0, 120), cat: msg.cat || 'other', body: String(msg.body || '').slice(0, 20000) });
      // tetszőleges „nyisd meg ezt” üzenet továbbítása a cél-eszköznek (pl. Atlasz → Arcképcsarnok kártya, OCRC karakter)
      else if (msg.forward && typeof msg.forward === 'object' && /^feli-(gallery-open|ocrc-focus|sheet-open|map-open)$/.test(msg.forward.type || '')) post(layers[msg.tool], msg.forward);
    } else if (msg.type === 'feli-scene-map') {
      // Egy eszköz képe (pl. az Atlasz térképlapja) a megnyitott VTT-jelenet háttere lesz
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.setSceneMapSrc || !/^data:image\//.test(String(msg.src || ''))) { reply({ type: 'feli-scene-map-result', ok: false, error: campaign ? 'failed' : 'no-campaign' }); return; }
      try { api.setSceneMapSrc(msg.src); reply({ type: 'feli-scene-map-result', ok: true, campaign }); }
      catch (err) { reply({ type: 'feli-scene-map-result', ok: false, error: 'failed' }); }
    } else if (msg.type === 'feli-wiki-to-handout') {
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign) { reply({ type: 'feli-wiki-handout-result', ok: false, error: 'no-campaign' }); return; }
      try {
        const h = msg.handout || {};
        const st = api.getState();
        if (!Array.isArray(st.handouts)) st.handouts = [];
        api.pushHistory('Handout a Világ-wikiből');
        st.handouts.push({
          id: api.uid(), title: String(h.title || 'Handout').slice(0, 120), text: String(h.text || '').slice(0, 20000),
          imageSrc: /^data:image\//.test(String(h.imageSrc || '')) ? h.imageSrc : '', shared: false
        });
        api.save(); api.syncUi();
        reply({ type: 'feli-wiki-handout-result', ok: true, campaign });
      } catch (err) {
        reply({ type: 'feli-wiki-handout-result', ok: false, error: 'failed' });
      }
    } else if (msg.type === 'feli-chat') {
      // Egy eszköz (pl. Véletlen táblák) üzenete a VTT chatbe – csak megnyitott kampánynál
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.addChat) { reply({ type: 'feli-chat-result', ok: false, error: 'no-campaign' }); return; }
      api.addChat('system', String(msg.who || 'Eszköz').slice(0, 40), String(msg.text || '').slice(0, 2000), msg.gmOnly ? { gmOnly: true } : {});
      reply({ type: 'feli-chat-result', ok: true, campaign });
    } else if (msg.type === 'feli-wiki-ensure') {
      // Térképről egyszerre több wikioldal (Világtérkép: királyságok, városok, feliratok; Városgenerátor: a város és a helyei)
      const keepOnClose = onClose;
      open('wiki', { onClose: keepOnClose });
      post(layers.wiki, { type: 'feli-wiki-ensure', pages: Array.isArray(msg.pages) ? msg.pages.slice(0, 300) : [], open: String(msg.open || '').slice(0, 120) });
      reply({ type: 'feli-wiki-ensure-result', ok: true });
    } else if (msg.type === 'feli-wiki-cover') {
      // Egy kép (pl. alaprajz) borítóképnek a Világ-wiki adott oldalára (ha nincs ilyen oldal, létrejön)
      const keepOnClose = onClose;
      open('wiki', { onClose: keepOnClose });
      post(layers.wiki, { type: 'feli-wiki-set-cover', title: String(msg.title || 'Alaprajz').slice(0, 120), cat: msg.cat || 'place', src: String(msg.src || '') });
      reply({ type: 'feli-wiki-cover-result', ok: true });
    } else if (msg.type === 'feli-token-to-library') {
      // A Token-készítő kész tokenje a megnyitott kampány token könyvtárába („Tokenek” mappa)
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.addLibraryToken) { reply({ type: 'feli-token-library-result', ok: false, error: 'no-campaign' }); return; }
      try {
        api.addLibraryToken(msg.token || {});
        reply({ type: 'feli-token-library-result', ok: true, campaign });
      } catch (err) {
        reply({ type: 'feli-token-library-result', ok: false, error: 'failed' });
      }
    } else if (msg.type === 'feli-monster') {
      // Könyvespolc: szörny a könyvből a jelenetre vagy a token könyvtárba („Szörnyek” mappa)
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.addMonster) { reply({ type: 'feli-monster-result', ok: false, error: 'no-campaign' }); return; }
      try { reply({ type: 'feli-monster-result', ok: true, campaign, ...api.addMonster(msg.monster || {}, msg.options || {}) }); }
      catch (err) { console.warn('Szörny:', err); reply({ type: 'feli-monster-result', ok: false, error: 'failed' }); }
    } else if (msg.type === 'feli-sheet-to-vtt') {
      // A Karakterlapok eszköz 5E lapja a megnyitott kampány karakterei közé (ha már ott van, frissül)
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.importSheetCharacter) { reply({ type: 'feli-sheet-vtt-result', ok: false, error: 'no-campaign' }); return; }
      try {
        const r = api.importSheetCharacter(msg.character || {});
        reply({ type: 'feli-sheet-vtt-result', ok: true, updated: r.updated, campaign });
      } catch (err) {
        reply({ type: 'feli-sheet-vtt-result', ok: false, error: 'failed' });
      }
    } else if (msg.type === 'feli-npc-to-library') {
      const campaign = api && api.currentCampaign ? api.currentCampaign() : null;
      if (!campaign || !api.addLibraryNpc) { reply({ type: 'feli-npc-library-result', ok: false, error: 'no-campaign' }); return; }
      try {
        api.addLibraryNpc(msg.npc || {});
        reply({ type: 'feli-npc-library-result', ok: true, campaign });
      } catch (err) {
        reply({ type: 'feli-npc-library-result', ok: false, error: 'failed' });
      }
    }
  });

  Object.entries(TOOLS).forEach(([id, def]) => document.getElementById(def.button)?.addEventListener('click', () => open(id)));

  // Zenelejátszó: nem réteg, hanem külön ablak (zenelejatszo.html), hogy a háttérben is szóljon.
  // Ha már nyitva van, csak előrehozzuk (nem töltődik újra, nem szakad meg a zene).
  function openMusic() {
    const url = new URL('zenelejatszo.html', location.href).href;
    let w = null;
    try { w = window.open('', 'feliZenelejatszo', 'popup=yes,width=470,height=780'); } catch (err) { w = null; }
    if (!w) {
      const api = window.FeliVTT && window.FeliVTT.api;
      const msg = 'A böngésző letiltotta a felugró ablakot. Engedélyezd ennek az oldalnak, és próbáld újra.';
      if (api && api.setStatus && !document.body.classList.contains('hub-open')) api.setStatus(msg); else alert(msg);
      return;
    }
    let ready = false;
    try { ready = !!w.document.getElementById('fzPlayer'); } catch (err) { ready = false; }
    if (!ready) w.location.href = url;
    try { w.focus(); } catch (err) { /* nem kritikus */ }
  }
  document.getElementById('openMusicBtn')?.addEventListener('click', openMusic);
  window.FeliMusic = { open: openMusic };
  // send: üzenet egy eszköznek (ha még nincs betöltve, a betöltés után kapja meg) – pl. a főmenü keresője így nyit meg egy adott elemet
  const send = (id, msg) => { if (!TOOLS[id]) return; post(layers[id] || build(id), msg); };
  window.FeliTools = { open, close, send, current: () => current };
  // Régi név (a főmenü és korábbi kód kedvéért)
  window.FeliRelMap = { open: opts => open('ocrc', opts), close: () => close() };
})();
