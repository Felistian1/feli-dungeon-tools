(function () {
  'use strict';

  const STORAGE_KEY = 'felis-cauldron-vtt-v1';
  const BACKUP_KEY = 'felis-cauldron-vtt-v1-backup';

  const SYSTEM_KEY = 'felis-cauldron-system';
  const MOCK_AUTH_USERS_KEY = 'felis-cauldron-mock-users-v1';
  const MOCK_AUTH_SESSION_KEY = 'felis-cauldron-mock-session-v1';
  const CAMPAIGNS_KEY = 'felis-cauldron-campaigns-v1';
  const ACTIVE_CAMPAIGN_KEY = 'felis-cauldron-active-campaign-v1';
  const LEGACY_CAMPAIGN_MIGRATION_KEY = 'felis-cauldron-legacy-campaign-migrated-v1';
  const OFFLINE_SCHEMA_KEY = 'felis-cauldron-offline-schema-v2';
  const SYSTEMS = {
    dnd5e: { name: 'D&D 5th Edition', icon: '⚔️', theme: 'fantasy' },
    cain:  { name: 'CAIN',            icon: '△',  theme: 'occult-dossier' },
    root:  { name: 'ROOT',            icon: '🦊', theme: 'woodland' },
  };

  const PLAYER_VIEW_PARAM = 'playerView';
  const PLAYER_VIEW_WINDOW_NAME = 'felisCauldronPlayerView';
  const PLAYER_VIEW_CAMERA_KEY = 'felis-cauldron-player-camera-v1';
  const PLAYER_VIEW_STATE_KEY = 'felis-cauldron-player-live-state-v1';
  const PLAYER_VIEW_STATE_MESSAGE = 'felis-cauldron-player-live-state';
  const PLAYER_VIEW_CAMERA_MESSAGE = 'felis-cauldron-player-camera';

  function isPlayerViewWindow() {
    try {
      return new URLSearchParams(window.location.search).get(PLAYER_VIEW_PARAM) === '1';
    } catch (err) {
      return false;
    }
  }

  const IS_PLAYER_VIEW_WINDOW = isPlayerViewWindow();

  const CAIN_SKILLS = [
    ['force', 'FORCE'],
    ['conditioning', 'CONDITIONING'],
    ['coordination', 'COORDINATION'],
    ['covert', 'COVERT'],
    ['interfacing', 'INTERFACING'],
    ['investigation', 'INVESTIGATION'],
    ['surveillance', 'SURVEILLANCE'],
    ['negotiation', 'NEGOTIATION'],
    ['authority', 'AUTHORITY'],
    ['connection', 'CONNECTION'],
  ];

  const CAIN_CAT_LABELS = ['0', 'I', 'II', 'III', 'IV', 'V'];

  function cainDefaults() {
    return {
      xid: '',
      agenda: '',
      blasphemy: '',
      cat: 0,
      psyche: 0,
      burst: 0,
      sinMarks: 0,
      kitPoints: 0,
      scrip: 0,
      xp: 0,
      advances: 0,
      divineAgony: 0,
      pathos: 0,
      stress: 0,
      sin: 0,
      sinCap: 6,
      missions: 0,
      divineUsed: false,
      dead: false,
      skills: Object.fromEntries(CAIN_SKILLS.map(([key]) => [key, 0])),
      injuries: 0,
      hooks: 0,
      afflictions: 0,
      injuryNotes: '',
      hookNotes: '',
      afflictionNotes: '',
      agendaItems: '',
      agendaAbilities: '',
      blasphemyPassive: '',
      observedPowers: '',
      notes: ''
    };
  }

  function activeSystemId() {
    return state?.system || localStorage.getItem(SYSTEM_KEY) || null;
  }

  function isCainSystem() {
    return activeSystemId() === 'cain';
  }

  function cainCatLabel(value) {
    const n = Math.max(0, Math.min(5, Number(value) || 0));
    return CAIN_CAT_LABELS[n] || String(n);
  }

  // innerHTML-be kerülő felhasználói / importált szöveg escape-elése.
  function escapeHtml(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Kép-forrás szűrése: csak beágyazott kép, blob vagy http(s) cím mehet <img src>-be.
  function safeImageSrc(src) {
    const s = String(src || '').trim();
    return /^(data:image\/|blob:|https?:\/\/)/i.test(s) ? s : '';
  }

  // Rétegek rajzolási sorrendben (alulról felfelé)
  const TOKEN_LAYERS = ['map', 'token', 'gm'];
  const layerRank = t => Math.max(0, TOKEN_LAYERS.indexOf(t.layer || 'token'));

  function clampNumber(value, min, max, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  const SCENE_MOODS = {
    none: null,
    moon: { color: [80, 135, 255], vignette: [6, 12, 35], label: 'Hideg holdfény' },
    blood: { color: [190, 22, 38], vignette: [55, 0, 9], label: 'Vérvörös veszély' },
    poison: { color: [38, 166, 82], vignette: [5, 44, 20], label: 'Mérgező zöld' },
    ember: { color: [245, 125, 38], vignette: [70, 28, 4], label: 'Parázs / tűzfény' },
    arcane: { color: [150, 70, 255], vignette: [35, 10, 72], label: 'Mágikus lila' },
    casefile: { color: [161, 0, 255], vignette: [3, 2, 5], label: 'CAIN aktazaj' },
    livingfog: { color: [120, 125, 145], vignette: [4, 4, 8], label: 'CAIN Living Fog', animated: true },
    rain: { color: [95, 135, 185], vignette: [6, 10, 22], label: 'Eső overlay', animated: true, weather: 'rain' },
    snow: { color: [205, 225, 255], vignette: [18, 24, 38], label: 'Hó overlay', animated: true, weather: 'snow' },
    sindistortion: { color: [161, 0, 255], vignette: [12, 0, 18], label: 'CAIN Sin Distortion', animated: true },
    catastrophe: { color: [220, 20, 35], vignette: [55, 0, 4], label: 'CAIN Catastrophe', animated: true },
  };

  // Teljesítmény mód: a díszítő animációk (részecskék, ködmozgás, token-effektek, áttűnések) kikapcsolása
  function isPerf() { return document.documentElement.classList.contains('perf-mode'); }

  const SCENE_PARTICLE_TYPES = ['none', 'dust', 'fireflies', 'ash', 'embers', 'leaves', 'spores'];

  function normalizeSceneAtmosphere(scene) {
    scene.transitionType = ['auto', 'parchment', 'casefile', 'theme', 'none'].includes(scene.transitionType) ? scene.transitionType : 'auto';
    const pt = scene.particles && typeof scene.particles === 'object' ? scene.particles : {};
    scene.particles = {
      type: SCENE_PARTICLE_TYPES.includes(pt.type) ? pt.type : 'none',
      density: clampNumber(pt.density, 5, 100, 40)
    };
    const mood = scene.mood && typeof scene.mood === 'object' ? scene.mood : {};
    scene.mood = {
      preset: SCENE_MOODS[mood.preset] ? mood.preset : 'none',
      intensity: clampNumber(mood.intensity, 0, 100, 35)
    };
    scene.folder = typeof scene.folder === 'string' ? scene.folder.slice(0, 40) : '';
    scene.zones = (Array.isArray(scene.zones) ? scene.zones : []).filter(z => z && [z.x, z.y, z.w, z.h].every(Number.isFinite)).map(z => ({
      id: z.id || uid(), name: String(z.name || 'Zóna').slice(0, 40), x: z.x, y: z.y, w: z.w, h: z.h,
      action: ['message', 'teleport', 'ping'].includes(z.action) ? z.action : 'message',
      text: String(z.text || '').slice(0, 400), gmOnly: z.gmOnly !== false, targetSceneId: z.targetSceneId || '', targetX: Number(z.targetX) || 0, targetY: Number(z.targetY) || 0, once: z.once === true, done: z.done === true
    }));
    scene.shapes = Array.isArray(scene.shapes) ? scene.shapes.filter(s => s && typeof s === 'object') : [];
    const mf = scene.mapFilter && typeof scene.mapFilter === 'object' ? scene.mapFilter : {};
    scene.mapFilter = { brightness: clampNumber(mf.brightness, 30, 200, 100), contrast: clampNumber(mf.contrast, 30, 200, 100), saturate: clampNumber(mf.saturate, 0, 250, 100), hue: clampNumber(mf.hue, -180, 180, 0) };
    scene.gridType = ['square', 'hexV', 'hexH', 'none'].includes(scene.gridType) ? scene.gridType : 'square';
    scene.diagonalRule = ['euclid', 'cheb', 'alt'].includes(scene.diagonalRule) ? scene.diagonalRule : 'euclid';
    scene.unitValue = clampNumber(scene.unitValue, 0.01, 100000, 5);
    scene.unitLabel = ['láb', 'm', 'km', 'mérföld'].includes(scene.unitLabel) ? scene.unitLabel : 'láb';
    const fs = scene.fogStyle && typeof scene.fogStyle === 'object' ? scene.fogStyle : {};
    scene.fogStyle = {
      color: /^#[0-9a-f]{6}$/i.test(fs.color || '') ? fs.color : '#16233a',
      gmAlpha: clampNumber(fs.gmAlpha, 10, 100, 55),
      playerAlpha: clampNumber(fs.playerAlpha, 40, 100, 96),
      soft: clampNumber(fs.soft, 0, 100, 55),
      mist: fs.mist !== false,
      animate: fs.animate === true
    };
    return scene;
  }

  const DEFAULT_STATE = () => ({
    version: 4,
    system: localStorage.getItem(SYSTEM_KEY) || null,
    username: 'GM',
    role: 'gm',
    activeSceneId: 'scene-1',
    selectedTokenId: null,
    selectedCharacterId: null,
    tool: 'select',
    characters: [],
    tokenLibrary: [],
    tokenFrameLibrary: [],
    assetLibrary: [],
    encounters: [],
    sessionNotes: '',
    scenes: [{
      id: 'scene-1',
      name: 'Első jelenet',
      mapSrc: null,
      gridSize: 70,
      showGrid: true,
      snapGrid: true,
      fog: [],
      tokens: [],
      transitionType: 'auto',
      mood: { preset: 'none', intensity: 35 },
      initiative: [],
      initiativeTurnIndex: 0,
      round: 1
    }],
    chat: [{
      id: uid(),
      type: 'system',
      who: 'Rendszer',
      text: "Üdv Feli's Cauldron VTT-ben! Válassz játékrendszert a folytatáshoz.",
      time: Date.now()
    }]
  });

  const el = {
    canvas: document.getElementById('boardCanvas'),
    statusText: document.getElementById('statusText'),
    usernameInput: document.getElementById('usernameInput'),
    roleSelect: document.getElementById('roleSelect'),
    exportBtn: document.getElementById('exportBtn'),
    importInput: document.getElementById('importInput'),
    resetBtn: document.getElementById('resetBtn'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    exportPlayerBtn: document.getElementById('exportPlayerBtn'),
    backupBtn: document.getElementById('backupBtn'),
    sceneList: document.getElementById('sceneList'),
    addSceneBtn: document.getElementById('addSceneBtn'),
    deleteSceneBtn: document.getElementById('deleteSceneBtn'),
    duplicateSceneBtn: document.getElementById('duplicateSceneBtn'),
    mapInput: document.getElementById('mapInput'),
    clearMapBtn: document.getElementById('clearMapBtn'),
    gridSizeInput: document.getElementById('gridSizeInput'),
    showGridInput: document.getElementById('showGridInput'),
    snapGridInput: document.getElementById('snapGridInput'),
    clearFogBtn: document.getElementById('clearFogBtn'),
    addTokenBtn: document.getElementById('addTokenBtn'),
    tokenImageInput: document.getElementById('tokenImageInput'),
    tokenList: document.getElementById('tokenList'),
    emptySelection: document.getElementById('emptySelection'),
    tokenEditor: document.getElementById('tokenEditor'),
    tokName: document.getElementById('tokName'),
    tokHp: document.getElementById('tokHp'),
    tokMaxHp: document.getElementById('tokMaxHp'),
    tokW: document.getElementById('tokW'),
    tokH: document.getElementById('tokH'),
    tokColor: document.getElementById('tokColor'),
    tokCharacter: document.getElementById('tokCharacter'),
    tokSheetInput: document.getElementById('tokSheetInput'),
    clearTokSheetBtn: document.getElementById('clearTokSheetBtn'),
    tokSheetPreview: document.getElementById('tokSheetPreview'),
    tokVisible: document.getElementById('tokVisible'),
    tokLocked: document.getElementById('tokLocked'),
    tokAuraEnabled: document.getElementById('tokAuraEnabled'),
    tokAuraRange: document.getElementById('tokAuraRange'),
    tokAuraColor: document.getElementById('tokAuraColor'),
    tokTeam: document.getElementById('tokTeam'),
    tokFrontBtn: document.getElementById('tokFrontBtn'),
    tokBackBtn: document.getElementById('tokBackBtn'),
    tokDarkvisionEnabled: document.getElementById('tokDarkvisionEnabled'),
    tokDarkvisionRange: document.getElementById('tokDarkvisionRange'),
    tokSinPresenceEnabled: document.getElementById('tokSinPresenceEnabled'),
    tokSinPresenceRange: document.getElementById('tokSinPresenceRange'),
    tokSinPresenceLevel: document.getElementById('tokSinPresenceLevel'),
    tokNotes: document.getElementById('tokNotes'),
    duplicateTokenBtn: document.getElementById('duplicateTokenBtn'),
    deleteTokenBtn: document.getElementById('deleteTokenBtn'),
    playerCharacterNotice: document.getElementById('playerCharacterNotice'),
    addCharacterBtn: document.getElementById('addCharacterBtn'),
    deleteCharacterBtn: document.getElementById('deleteCharacterBtn'),
    characterList: document.getElementById('characterList'),
    emptyCharacter: document.getElementById('emptyCharacter'),
    characterEditor: document.getElementById('characterEditor'),
    charName: document.getElementById('charName'),
    charPlayer: document.getElementById('charPlayer'),
    charAncestry: document.getElementById('charAncestry'),
    charClass: document.getElementById('charClass'),
    charLevel: document.getElementById('charLevel'),
    charAc: document.getElementById('charAc'),
    charHp: document.getElementById('charHp'),
    charMaxHp: document.getElementById('charMaxHp'),
    charStr: document.getElementById('charStr'),
    charDex: document.getElementById('charDex'),
    charCon: document.getElementById('charCon'),
    charInt: document.getElementById('charInt'),
    charWis: document.getElementById('charWis'),
    charCha: document.getElementById('charCha'),
    charSheetLink: document.getElementById('charSheetLink'),
    charFileInput: document.getElementById('charFileInput'),
    clearCharFileBtn: document.getElementById('clearCharFileBtn'),
    charFilePreview: document.getElementById('charFilePreview'),
    charPublic: document.getElementById('charPublic'),
    charNotes: document.getElementById('charNotes'),
    sideSheetEmpty: document.getElementById('sideSheetEmpty'),
    sideSheetViewport: document.getElementById('sideSheetViewport'),
    sideSheetImage: document.getElementById('sideSheetImage'),
    sideSheetZoomOutBtn: document.getElementById('sideSheetZoomOutBtn'),
    sideSheetZoomResetBtn: document.getElementById('sideSheetZoomResetBtn'),
    sideSheetZoomInBtn: document.getElementById('sideSheetZoomInBtn'),
    sideSheetFitBtn: document.getElementById('sideSheetFitBtn'),
    openLargeSheetBtn: document.getElementById('openLargeSheetBtn'),
    largeSheetWindow: document.getElementById('largeSheetWindow'),
    largeSheetBackdrop: document.getElementById('largeSheetBackdrop'),
    largeSheetTitle: document.getElementById('largeSheetTitle'),
    largeSheetViewport: document.getElementById('largeSheetViewport'),
    largeSheetImage: document.getElementById('largeSheetImage'),
    largeSheetZoomOutBtn: document.getElementById('largeSheetZoomOutBtn'),
    largeSheetZoomResetBtn: document.getElementById('largeSheetZoomResetBtn'),
    largeSheetZoomInBtn: document.getElementById('largeSheetZoomInBtn'),
    largeSheetFitBtn: document.getElementById('largeSheetFitBtn'),
    largeSheetCloseBtn: document.getElementById('largeSheetCloseBtn'),
    initName: document.getElementById('initName'),
    initValue: document.getElementById('initValue'),
    addInitBtn: document.getElementById('addInitBtn'),
    initiativeList: document.getElementById('initiativeList'),
    initiativeRound: document.getElementById('initiativeRound'),
    prevInitBtn: document.getElementById('prevInitBtn'),
    nextInitBtn: document.getElementById('nextInitBtn'),
    tickStatusesBtn: document.getElementById('tickStatusesBtn'),
    sortInitBtn: document.getElementById('sortInitBtn'),
    clearInitBtn: document.getElementById('clearInitBtn'),
    chatLog: document.getElementById('chatLog'),
    chatForm: document.getElementById('chatForm'),
    chatInput: document.getElementById('chatInput'),
    zoomOutBtn: document.getElementById('zoomOutBtn'),
    zoomResetBtn: document.getElementById('zoomResetBtn'),
    zoomInBtn: document.getElementById('zoomInBtn'),
    fogSizeInput: document.getElementById('fogSizeInput'),
    sceneTransitionSelect: document.getElementById('sceneTransitionSelect'),
    sceneMoodSelect: document.getElementById('sceneMoodSelect'),
    sceneMoodIntensity: document.getElementById('sceneMoodIntensity'),
    playSceneTransitionBtn: document.getElementById('playSceneTransitionBtn'),
    toggleCharacterJournalBtn: document.getElementById('toggleCharacterJournalBtn'),
    characterJournalSelect: document.getElementById('characterJournalSelect'),
    characterJournalEditor: document.getElementById('characterJournalEditor'),
    characterJournalTitle: document.getElementById('characterJournalTitle'),
    characterJournalNotes: document.getElementById('characterJournalNotes'),
    closeCharacterJournalBtn: document.getElementById('closeCharacterJournalBtn'),
    toggleLeftSidebarBtn: document.getElementById('toggleLeftSidebarBtn'),
    toggleRightSidebarBtn: document.getElementById('toggleRightSidebarBtn'),
    focusModeBtn: document.getElementById('focusModeBtn'),
    playerViewBtn: document.getElementById('playerViewBtn'),
    playerViewOverlay: document.getElementById('playerViewOverlay'),
    layout: document.querySelector('.layout'),
    addLibraryEntryBtn: document.getElementById('addLibraryEntryBtn'),
    libraryImageInput: document.getElementById('libraryImageInput'),
    libraryList: document.getElementById('libraryList'),
    frameImageInput: document.getElementById('frameImageInput'),
    frameLibraryList: document.getElementById('frameLibraryList'),
    libraryEditor: document.getElementById('libraryEditor'),
    libName: document.getElementById('libName'),
    libHp: document.getElementById('libHp'),
    libMaxHp: document.getElementById('libMaxHp'),
    libAc: document.getElementById('libAc'),
    libW: document.getElementById('libW'),
    libH: document.getElementById('libH'),
    libColor: document.getElementById('libColor'),
    libNotes: document.getElementById('libNotes'),
    libImageInput: document.getElementById('libImageInput'),
    deleteLibraryEntryBtn: document.getElementById('deleteLibraryEntryBtn'),
    spawnLibraryEntryBtn: document.getElementById('spawnLibraryEntryBtn'),
    assetMapInput: document.getElementById('assetMapInput'),
    assetPropInput: document.getElementById('assetPropInput'),
    assetLibraryList: document.getElementById('assetLibraryList'),
    encounterList: document.getElementById('encounterList'),
    addEncounterBtn: document.getElementById('addEncounterBtn'),
    deleteEncounterBtn: document.getElementById('deleteEncounterBtn'),
    encounterEditor: document.getElementById('encounterEditor'),
    encounterName: document.getElementById('encounterName'),
    encounterCount: document.getElementById('encounterCount'),
    encounterInitBonus: document.getElementById('encounterInitBonus'),
    addEncounterEntryBtn: document.getElementById('addEncounterEntryBtn'),
    encounterEntryList: document.getElementById('encounterEntryList'),
    spawnEncounterBtn: document.getElementById('spawnEncounterBtn'),
    storageInfo: document.getElementById('storageInfo'),
    sessionNotes: document.getElementById('sessionNotes'),
    autosaveIndicator: document.getElementById('autosaveIndicator'),
    soundboardVolume: document.getElementById('soundboardVolume'),
    sceneTransitionOverlay: document.getElementById('sceneTransitionOverlay'),
    campaignOverlay: document.getElementById('campaignOverlay'),
    campaignList: document.getElementById('campaignList'),
    campaignMessage: document.getElementById('campaignMessage'),
    createCampaignBtn: document.getElementById('createCampaignBtn'),
    newCampaignForm: document.getElementById('newCampaignForm'),
    newCampaignName: document.getElementById('newCampaignName'),
    cancelNewCampaignBtn: document.getElementById('cancelNewCampaignBtn'),
    campaignSwitchBtn: document.getElementById('campaignSwitchBtn'),
    currentCampaignBadge: document.getElementById('currentCampaignBadge'),
    campaignImportInput: document.getElementById('campaignImportInput')
  }; 

  let ctx = el.canvas.getContext('2d');   // (a pillanatkép készítéskor ideiglenesen egy rejtett vászonra mutat)
  let currentCampaignId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || null;
  let state = loadState();
  let camera = { x: 100, y: 80, scale: 1 };
  let mouse = { x: 0, y: 0, worldX: 0, worldY: 0 };
  let drag = null;
  // GM-only, átmeneti többtokenes kijelölés (nem kerül mentésbe).
  const multiSelectedTokenIds = new Set();
  let spaceDown = false;
  let ruler = null;
  let saveTimer = null;
  const imageCache = new Map();
  const videoCache = new Map();
  let sideSheet = { scale: 1, fitScale: 1, x: 0, y: 0, dragging: false, dragStartX: 0, dragStartY: 0, startX: 0, startY: 0, tokenId: null, src: '' };
  let largeSheet = { open: false, scale: 1, fitScale: 1, x: 0, y: 0, dragging: false, dragStartX: 0, dragStartY: 0, startX: 0, startY: 0, src: '', tokenId: null };
  let uiState = { leftHidden: false, rightHidden: false, focusMode: false, playerView: IS_PLAYER_VIEW_WINDOW, playerViewWindow: IS_PLAYER_VIEW_WINDOW, activeLayer: 'token' };
  let playerViewWindowRef = null;
  let playerViewWindowWatcher = null;
  let playerViewSnapshot = '';
  let cameraSyncTimer = null;
  let playerViewStateSyncTimer = null;
  let lastCameraSyncCore = '';
  let lastPlayerViewStateSnapshot = '';
  if (uiState.playerViewWindow) {
    document.body.classList.add('player-view', 'player-view-safe');
    document.title = 'Játékos nézet – Feli\'s Cauldron VTT';
  }
  let auraAnimationFrame = null;
  let auraAnimationTimeout = null;
  const AURA_FRAME_MS = 1000 / 18;
  const historyState = { undo: [], redo: [], max: 40 };
  let selectedEncounterId = null;
  let selectedJournalCharacterId = null;
  let fieldHistoryArmed = new WeakSet();
  let hpFloaters = [];
  let hpFloaterFrame = null;
  let pendingCampaignImportId = null;

  function uid() {
    return Math.random().toString(36).slice(2) + '-' + Date.now().toString(36);
  }

  const media = window.FeliMedia;


  // A jelenlegi state-ben lévő képhivatkozásokat visszatölti, majd újrarajzol.
  function hydrateCurrentState() {
    const target = state;
    // Ismert képeket azonnal, szinkron visszatöltünk, így az élő játékos nézet nem villog.
    if (media.resolveSync(target) === 0) return;
    media.hydrate(target).then(changed => {
      if (!changed || state !== target) return;
      imageCache.clear();
      try { syncUi(); } catch (err) { console.warn(err); }
      render();
    }).catch(err => console.warn('Média betöltés hiba:', err));
  }

  function loadState() {
    try {
      const activeId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY);
      if (activeId) {
        const rawCampaign = localStorage.getItem(campaignStateKey(activeId));
        if (rawCampaign) {
          currentCampaignId = activeId;
          const loadedCampaign = JSON.parse(rawCampaign);
          if (loadedCampaign && Array.isArray(loadedCampaign.scenes)) return migrate(loadedCampaign);
        }
        localStorage.removeItem(ACTIVE_CAMPAIGN_KEY);
        currentCampaignId = null;
      }

      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return DEFAULT_STATE();
      const loaded = JSON.parse(raw);
      if (!loaded || !Array.isArray(loaded.scenes)) return DEFAULT_STATE();
      return migrate(loaded);
    } catch (err) {
      console.warn(err);
      return DEFAULT_STATE();
    }
  }

  function migrate(s) {
    s.version = 6;
    s.system = s.system || localStorage.getItem(SYSTEM_KEY) || null;
    s.username = s.username || 'GM';
    s.role = s.role || 'gm';
    s.selectedCharacterId = s.selectedCharacterId || null;
    s.characters = Array.isArray(s.characters) ? s.characters : [];
    s.characters.forEach((character, i) => normalizeCharacter(character, i));
    s.tokenLibrary = Array.isArray(s.tokenLibrary) ? s.tokenLibrary : [];
    s.tokenLibrary.forEach(entry => normalizeLibraryEntry(entry));
    s.tokenFrameLibrary = Array.isArray(s.tokenFrameLibrary) ? s.tokenFrameLibrary : [];
    s.tokenFrameLibrary = s.tokenFrameLibrary.map((frame, i) => normalizeTokenFrame(frame, i));
    s.assetLibrary = Array.isArray(s.assetLibrary) ? s.assetLibrary : [];
    s.assetLibrary = s.assetLibrary.map((asset, i) => normalizeAsset(asset, i));
    s.sessionNotes = s.sessionNotes || '';
    s.inbox = (Array.isArray(s.inbox) ? s.inbox : []).filter(i => i && typeof i.src === 'string' && i.src).map(i => ({ id: i.id || uid(), name: String(i.name || 'kép').slice(0, 60), src: i.src, w: Number(i.w) || 0, h: Number(i.h) || 0, video: i.video === true }));
    const ts = s.tokenStyle && typeof s.tokenStyle === 'object' ? s.tokenStyle : {};
    s.tokenStyle = {
      shadow: ts.shadow !== false,
      label: ['plain', 'pill'].includes(ts.label) ? ts.label : 'plain',
      size: clampNumber(ts.size, 10, 24, 14)
    };
    s.encounters = Array.isArray(s.encounters) ? s.encounters : [];
    s.encounters = s.encounters.map((enc, i) => normalizeEncounter(enc, i));
    s.chat = Array.isArray(s.chat) ? s.chat : [];
    s.scenes = Array.isArray(s.scenes) && s.scenes.length ? s.scenes : DEFAULT_STATE().scenes;
    s.scenes.forEach((scene, i) => {
      scene.id = scene.id || uid();
      scene.name = scene.name || `Jelenet ${i + 1}`;
      scene.gridSize = Number(scene.gridSize) || 70;
      scene.showGrid = scene.showGrid !== false;
      scene.snapGrid = scene.snapGrid !== false;
      scene.tokens = Array.isArray(scene.tokens) ? scene.tokens : [];
      scene.tokens.forEach(token => normalizeToken(token));
      scene.fog = Array.isArray(scene.fog) ? scene.fog : [];
      scene.walls = (Array.isArray(scene.walls) ? scene.walls : []).filter(w => w && [w.x1, w.y1, w.x2, w.y2].every(Number.isFinite)).map(w => ({
        id: w.id || uid(), x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, kind: ['wall', 'door', 'locked', 'secret', 'window', 'oneway'].includes(w.kind) ? w.kind : 'wall', open: w.open === true
      }));
      scene.wallsBlock = scene.wallsBlock !== false;
      scene.drawings = Array.isArray(scene.drawings) ? scene.drawings : [];
      normalizeSceneAtmosphere(scene);
      scene.initiative = Array.isArray(scene.initiative) ? scene.initiative : [];
      scene.initiativeTurnIndex = Number.isFinite(Number(scene.initiativeTurnIndex)) ? Number(scene.initiativeTurnIndex) : 0;
      scene.round = Math.max(1, Number(scene.round) || 1);
      if (!scene.initiative.length) scene.initiativeTurnIndex = 0;
      else scene.initiativeTurnIndex = Math.max(0, Math.min(scene.initiative.length - 1, scene.initiativeTurnIndex));
    });
    if (!s.activeSceneId || !s.scenes.some(sc => sc.id === s.activeSceneId)) s.activeSceneId = s.scenes[0].id;
    if (s.selectedCharacterId && !s.characters.some(c => c.id === s.selectedCharacterId)) s.selectedCharacterId = null;
    return s;
  }

  function normalizeToken(token) {
    if (!('characterId' in token)) token.characterId = null;
    token.sheetImageSrc = token.sheetImageSrc || '';
    token.sheetImageName = token.sheetImageName || '';
    if (!Array.isArray(token.statuses)) token.statuses = [];
    token.statuses = [...new Set(token.statuses.filter(Boolean))];
    token.statusDurations = token.statusDurations && typeof token.statusDurations === 'object' ? token.statusDurations : {};
    Object.keys(token.statusDurations).forEach(key => {
      const n = Number(token.statusDurations[key]);
      token.statusDurations[key] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    });
    token.statuses.forEach(status => {
      if (!(status in token.statusDurations)) token.statusDurations[status] = 0;
    });
    token.locked = token.locked === true;
    // Réteg (Roll20-szerű): map = a térkép része (alul), token = normál, gm = csak a GM látja
    token.layer = TOKEN_LAYERS.includes(token.layer) ? token.layer : 'token';
    token.darkvision = token.darkvision && typeof token.darkvision === 'object' ? token.darkvision : {};
    token.darkvision.enabled = token.darkvision.enabled === true;
    token.darkvision.range = clampNumber(token.darkvision.range, 0, 1200, 60);
    token.sinPresence = token.sinPresence && typeof token.sinPresence === 'object' ? token.sinPresence : {};
    token.sinPresence.enabled = token.sinPresence.enabled === true;
    token.sinPresence.range = clampNumber(token.sinPresence.range, 0, 1600, 120);
    token.sinPresence.level = clampNumber(token.sinPresence.level, 1, 3, 1);
    token.aura = token.aura && typeof token.aura === 'object' ? token.aura : {};
    token.aura.enabled = token.aura.enabled === true;
    token.aura.range = clampNumber(token.aura.range, 0, 3000, 60);
    token.aura.color = /^#[0-9a-f]{6}$/i.test(token.aura.color || '') ? token.aura.color : '#38bdf8';
    token.team = ['ally', 'enemy', 'player', 'neutral'].includes(token.team) ? token.team : '';
    token.actions = (Array.isArray(token.actions) ? token.actions : []).filter(a => a && a.formula).map(a => ({ id: a.id || uid(), name: String(a.name || 'Akció').slice(0, 40), formula: String(a.formula).slice(0, 80) }));
    token.bars = (Array.isArray(token.bars) ? token.bars : []).filter(b => b && typeof b === 'object').map(b => ({ id: b.id || uid(), name: String(b.name || 'Csík').slice(0, 24), value: Number(b.value) || 0, max: Math.max(1, Number(b.max) || 1), color: /^#[0-9a-f]{6}$/i.test(b.color || '') ? b.color : '#38bdf8' }));
    token.attachedTo = typeof token.attachedTo === 'string' ? token.attachedTo : '';
    const ds = token.deathSaves && typeof token.deathSaves === 'object' ? token.deathSaves : {};
    token.deathSaves = { s: clampNumber(ds.s, 0, 3, 0), f: clampNumber(ds.f, 0, 3, 0) };
    token.concentrating = token.concentrating === true;
    token.cr = typeof token.cr === 'string' ? token.cr.slice(0, 6) : '';
    token.frameId = token.frameId || null;
    token.frameSrc = token.frameSrc || '';
    token.frameName = token.frameName || '';
    if (!token.betaSheet || typeof token.betaSheet !== 'object') token.betaSheet = null;
    return token;
  }

  function normalizeEncounter(enc, i = 0) {
    enc = enc || {};
    enc.id = enc.id || uid();
    enc.name = enc.name || `Encounter ${i + 1}`;
    enc.entries = Array.isArray(enc.entries) ? enc.entries : [];
    enc.entries = enc.entries.map(entry => ({
      id: entry.id || uid(),
      libraryId: entry.libraryId || null,
      name: entry.name || 'NPC',
      count: Math.max(1, Math.min(30, Number(entry.count) || 1)),
      initiativeBonus: Number(entry.initiativeBonus) || 0,
      snapshot: entry.snapshot || null
    }));
    return enc;
  }

  function normalizeCharacter(character, i) {
    character.id = character.id || uid();
    character.name = character.name || `Karakter ${i + 1}`;
    character.playerName = character.playerName || '';
    character.ancestry = character.ancestry || '';
    character.className = character.className || '';
    character.level = character.level ?? '';
    character.ac = character.ac ?? '';
    character.hp = character.hp ?? '';
    character.maxHp = character.maxHp ?? '';
    character.stats = character.stats || {};
    ['str', 'dex', 'con', 'int', 'wis', 'cha'].forEach(key => {
      if (!(key in character.stats)) character.stats[key] = '';
    });
    character.sheetLink = character.sheetLink || '';
    character.sheetFileName = character.sheetFileName || '';
    character.sheetFileType = character.sheetFileType || '';
    character.sheetFileSrc = character.sheetFileSrc || '';
    character.publicToPlayers = character.publicToPlayers === true;
    character.notes = character.notes || '';
    character.journalNotes = character.journalNotes || '';
    character.cain = normalizeCainSheet(character.cain);
    return character;
  }

  function normalizeCainSheet(raw) {
    const base = cainDefaults();
    const cain = Object.assign(base, raw || {});
    cain.skills = Object.assign(base.skills, raw?.skills || {});
    ['cat', 'psyche', 'burst', 'sinMarks', 'kitPoints', 'scrip', 'xp', 'advances', 'divineAgony', 'pathos', 'injuries', 'hooks', 'afflictions', 'stress', 'sin', 'sinCap', 'missions'].forEach(key => {
      cain[key] = Number.isFinite(Number(cain[key])) ? Number(cain[key]) : 0;
    });
    cain.sinCap = cain.sinCap > 0 ? cain.sinCap : (raw && 'sinCap' in raw ? 0 : 6);
    cain.divineUsed = cain.divineUsed === true;
    cain.dead = cain.dead === true;
    // A PSYCHE készség a Kategória fele, felfelé kerekítve (szabálykönyv): automatikus
    cain.psyche = Math.min(3, Math.ceil(Math.max(0, Math.min(5, cain.cat)) / 2));
    CAIN_SKILLS.forEach(([key]) => {
      cain.skills[key] = Number.isFinite(Number(cain.skills[key])) ? Number(cain.skills[key]) : 0;
    });
    ['xid', 'agenda', 'blasphemy', 'injuryNotes', 'hookNotes', 'afflictionNotes', 'agendaItems', 'agendaAbilities', 'blasphemyPassive', 'observedPowers', 'notes'].forEach(key => {
      cain[key] = cain[key] || '';
    });
    return cain;
  }

  function normalizeLibraryEntry(e) {
    e.id = e.id || uid();
    e.name = e.name || 'NPC';
    e.imageSrc = e.imageSrc || null;
    e.hp = e.hp ?? 10;
    e.maxHp = e.maxHp ?? 10;
    e.ac = e.ac ?? '';
    e.w = e.w || 70;
    e.h = e.h || 70;
    e.color = e.color || '#7c3aed';
    e.notes = e.notes || '';
    e.frameId = e.frameId || null;
    e.frameSrc = e.frameSrc || '';
    e.frameName = e.frameName || '';
    e.statuses = Array.isArray(e.statuses) ? e.statuses : [];
    e.initiativeBonus = Number.isFinite(Number(e.initiativeBonus)) ? Number(e.initiativeBonus) : 0;
    e.folder = typeof e.folder === 'string' ? e.folder.slice(0, 40) : '';
    e.tags = (Array.isArray(e.tags) ? e.tags : []).map(x => String(x).trim().slice(0, 24)).filter(Boolean).slice(0, 12);
    e.cr = typeof e.cr === 'string' ? e.cr.slice(0, 6) : '';
    // könyvből vett szörny (addMonster): gyors akciók és a statblokk képe, lerakáskor a tokenre kerül
    e.actions = (Array.isArray(e.actions) ? e.actions : []).filter(a => a && a.formula).map(a => ({ id: a.id || uid(), name: String(a.name || 'Akció').slice(0, 40), formula: String(a.formula).slice(0, 80) }));
    e.sheetImageSrc = e.sheetImageSrc || '';
    e.sheetImageName = e.sheetImageName || '';
    return e;
  }


  function normalizeTokenFrame(frame, i = 0) {
    frame = frame || {};
    frame.id = frame.id || uid();
    frame.name = frame.name || `Keret ${i + 1}`;
    frame.src = frame.src || frame.imageSrc || null;
    frame.createdAt = frame.createdAt || Date.now();
    return frame;
  }


  function normalizeAsset(asset, i = 0) {
    asset = asset || {};
    asset.id = asset.id || uid();
    asset.name = asset.name || `Asset ${i + 1}`;
    asset.type = asset.type === 'map' ? 'map' : 'prop';
    asset.src = asset.src || asset.imageSrc || null;
    asset.createdAt = asset.createdAt || Date.now();
    asset.w = Number(asset.w) || 70;
    asset.h = Number(asset.h) || 70;
    asset.color = asset.color || '#7c3aed';
    return asset;
  }

  function saveSoon() {
    if (uiState?.playerViewWindow) {
      setSaveStatus('saved');
      return;
    }
    // A player ablak ne csak mentés után frissüljön: token húzás, láthatóság, HP/status változás is élőben menjen át.
    schedulePlayerViewStateSync(false);
    setSaveStatus('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        const data = JSON.stringify(state, media.replacer);
        const key = currentCampaignId ? campaignStateKey(currentCampaignId) : STORAGE_KEY;
        const previous = localStorage.getItem(key);
        if (previous && previous !== data) {
          try { localStorage.setItem(BACKUP_KEY, previous); } catch (backupErr) { console.warn('Backup mentés kihagyva:', backupErr); }
        }
        localStorage.setItem(key, data);
        if (currentCampaignId) touchCampaign(currentCampaignId, { system: state.system || null });
        publishPlayerViewState(false);
        updateStorageInfo(data.length);
        const campaign = getCurrentCampaign();
        setStatus(`${campaign ? campaign.name + ' mentve' : 'Mentve a böngészőbe'}. Méret: ${formatBytes(data.length)}.`);
        setSaveStatus('saved');
        syncCampaignBadge();
      } catch (err) {
        console.error(err);
        setSaveStatus('error');
        setStatus('Nem sikerült menteni. Túl nagy lehet a kampány. Exportálj JSON-ba, törölj nagy képeket, vagy használj kisebb térképet.');
      }
    }, 250);
  }

  function setStatus(text) {
    if (el.statusText) el.statusText.textContent = text;
  }

  function setSaveStatus(kind) {
    if (!el.autosaveIndicator) return;
    const map = { saving: '⟳', saved: '✓', error: '⚠' };
    const title = { saving: 'Mentés folyamatban', saved: 'Mentve', error: 'Mentési hiba' };
    el.autosaveIndicator.textContent = map[kind] || '•';
    el.autosaveIndicator.title = title[kind] || 'Mentési állapot';
    el.autosaveIndicator.className = `autosave-indicator ${kind || ''}`.trim();
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  }

  function updateStorageInfo(size = null) {
    if (!el.storageInfo) return;
    let currentSize = size;
    if (currentSize == null) {
      try { currentSize = JSON.stringify(state, media.replacer).length; }
      catch { currentSize = 0; }
    }
    const backup = localStorage.getItem(BACKUP_KEY);
    el.storageInfo.textContent = `Mentésméret: ${formatBytes(currentSize)} · automatikus backup: ${backup ? formatBytes(backup.length) : 'nincs még'}`;
  }

  function snapshotState() {
    // Az undo-előzmény a mentéssel azonos, képhivatkozásos formát használ: így nem másolódik le minden lépéshez a térkép.
    return JSON.stringify(state, media.replacer);
  }

  function pushHistory(label = 'Művelet') {
    try {
      const snap = snapshotState();
      const last = historyState.undo[historyState.undo.length - 1];
      if (!last || last.snapshot !== snap) {
        historyState.undo.push({ snapshot: snap, label, time: Date.now() });
        if (historyState.undo.length > historyState.max) historyState.undo.shift();
      }
      historyState.redo = [];
      updateHistoryButtons();
    } catch (err) {
      console.warn('Undo pillanatkép nem készült:', err);
    }
  }

  function restoreSnapshot(snapshot, message) {
    try {
      const restored = JSON.parse(snapshot);
      const unresolved = media.resolveSync(restored);   // az ismert képek azonnal visszakerülnek
      state = migrate(restored);
      if (unresolved) hydrateCurrentState();
      imageCache.clear();
      publishPlayerViewState(true);
      publishPlayerViewCamera(true);
      if (state.system && SYSTEMS[state.system]) {
        document.body.dataset.system = state.system;
        configureSystemUi(state.system);
      }
      saveSoon();
      syncUi();
      render();
      setStatus(message);
    } catch (err) {
      console.error(err);
      setStatus('Nem sikerült visszaállítani az előző állapotot.');
    }
  }

  function undoAction() {
    if (!historyState.undo.length) return;
    const item = historyState.undo.pop();
    historyState.redo.push({ snapshot: snapshotState(), label: item.label, time: Date.now() });
    restoreSnapshot(item.snapshot, `Visszavonva: ${item.label}`);
    updateHistoryButtons();
  }

  function redoAction() {
    if (!historyState.redo.length) return;
    const item = historyState.redo.pop();
    historyState.undo.push({ snapshot: snapshotState(), label: item.label, time: Date.now() });
    restoreSnapshot(item.snapshot, `Újra: ${item.label}`);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    if (el.undoBtn) el.undoBtn.disabled = !historyState.undo.length;
    if (el.redoBtn) el.redoBtn.disabled = !historyState.redo.length;
  }

  function armFieldHistory(input, label) {
    if (!input) return;
    input.addEventListener('focus', () => {
      if (fieldHistoryArmed.has(input)) return;
      pushHistory(label);
      fieldHistoryArmed.add(input);
    });
    input.addEventListener('blur', () => fieldHistoryArmed.delete(input));
  }

  function activeScene() {
    const scene = state.scenes.find(s => s.id === state.activeSceneId) || state.scenes[0];
    if (scene && !Array.isArray(scene.walls)) scene.walls = [];
    return scene;
  }

  function selectedToken() {
    const scene = activeScene();
    return scene.tokens.find(t => t.id === state.selectedTokenId) || null;
  }

  function selectedCharacter() {
    return state.characters.find(c => c.id === state.selectedCharacterId) || null;
  }

  function characterById(id) {
    return state.characters.find(c => c.id === id) || null;
  }

  function visibleCharacters() {
    if (state.role === 'gm') return state.characters;
    return state.characters.filter(c => c.publicToPlayers);
  }

  function worldToScreen(x, y) {
    return { x: x * camera.scale + camera.x, y: y * camera.scale + camera.y };
  }

  function screenToWorld(x, y) {
    return { x: (x - camera.x) / camera.scale, y: (y - camera.y) / camera.scale };
  }

  function snap(value) {
    const scene = activeScene();
    const size = scene.gridSize || 70;
    return Math.round(value / size) * size;
  }

  // ── Rács-geometria: négyzet, hexagon (hegyes vagy lapos tetejű), rács nélkül ──
  const SQRT3 = Math.sqrt(3);
  const hexR = scene => (scene.gridSize || 70) / SQRT3;      // a hexagon köré írt kör sugara (a mezőméret = lapok közti távolság)

  function hexAxial(scene, x, y) {
    const R = hexR(scene);
    return scene.gridType === 'hexV'
      ? { q: (SQRT3 / 3 * x - y / 3) / R, r: (2 / 3 * y) / R }
      : { q: (2 / 3 * x) / R, r: (-x / 3 + SQRT3 / 3 * y) / R };
  }
  function hexCenterFromAxial(scene, q, r) {
    const R = hexR(scene);
    return scene.gridType === 'hexV'
      ? { x: R * SQRT3 * (q + r / 2), y: R * 1.5 * r }
      : { x: R * 1.5 * q, y: R * (SQRT3 / 2 * q + SQRT3 * r) };
  }
  function hexCenterAt(scene, x, y) {
    const a = hexAxial(scene, x, y);
    let rq = Math.round(a.q), rr = Math.round(a.r);
    const rs = Math.round(-a.q - a.r);
    const dq = Math.abs(rq - a.q), dr = Math.abs(rr - a.r), ds = Math.abs(rs + a.q + a.r);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return hexCenterFromAxial(scene, rq, rr);
  }

  // Két pont távolsága mezőkben, a jelenet rács-típusa és átlós-szabálya szerint
  function gridDistanceCells(scene, ax, ay, bx, by) {
    const size = scene.gridSize || 70;
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') {
      const a = hexAxial(scene, ax, ay), b = hexAxial(scene, bx, by);
      const dq = b.q - a.q, dr = b.r - a.r;
      return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
    }
    const dx = Math.abs(bx - ax) / size, dy = Math.abs(by - ay) / size;
    if (scene.gridType === 'square' && scene.diagonalRule === 'cheb') return Math.max(dx, dy);
    if (scene.gridType === 'square' && scene.diagonalRule === 'alt') return Math.max(dx, dy) + Math.min(dx, dy) / 2;
    return Math.hypot(dx, dy);
  }
  function formatDistance(scene, cells) {
    const v = cells * (scene.unitValue || 5);
    const txt = v >= 100 ? Math.round(v) : v.toFixed(v < 10 ? 1 : 0);
    return `${cells.toFixed(1)} mező · ${txt} ${scene.unitLabel || 'láb'}`;
  }

  function snapPoint(x, y, size) {
    const scene = activeScene();
    if (!scene.snapGrid || scene.gridType === 'none') return { x, y };
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') {
      const w = size?.w || 0, h = size?.h || 0;
      const c = hexCenterAt(scene, x + w / 2, y + h / 2);
      return { x: c.x - w / 2, y: c.y - h / 2 };
    }
    return { x: snap(x), y: snap(y) };
  }

  function getImage(src) {
    if (!src || String(src).startsWith('idb:')) return null; // hydrate után töltődik be
    if (imageCache.has(src)) return imageCache.get(src);
    const img = new Image();
    img.onload = () => { render(); ensureAuraAnimation(); };
    img.onerror = render;
    img.src = src;
    imageCache.set(src, img);
    return img;
  }

  function isVideoMap(scene = activeScene()) {
    return !!scene?.mapSrc && /^data:video\/(mp4|webm)[;,]/i.test(scene.mapSrc);
  }

  function getVideo(src) {
    if (!src) return null;
    if (videoCache.has(src)) return videoCache.get(src);
    const video = document.createElement('video');
    video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'auto';
    video.onloadeddata = () => { video.play().catch(() => {}); render(); ensureAuraAnimation(); };
    video.oncanplay = () => video.play().catch(() => {});
    video.onerror = render;
    video.src = src;
    videoCache.set(src, video);
    return video;
  }

  function visibleTokens(scene) {
    if (state.role === 'gm' && !uiState.playerView) return scene.tokens;
    return scene.tokens.filter(t => t.visibleToPlayers !== false && t.layer !== 'gm');
  }

  // Kijelölhető tokenek: a GM csak az aktív réteg elemeit fogja meg (mint a Roll20-ban), a játékos csak a token-réteget
  function selectableTokens(scene) {
    const layer = state.role === 'gm' && !uiState.playerView ? (uiState.activeLayer || 'token') : 'token';
    return visibleTokens(scene).filter(t => (t.layer || 'token') === layer);
  }

  function setActiveLayer(layer) {
    if (!TOKEN_LAYERS.includes(layer) || uiState.activeLayer === layer) return;
    uiState.activeLayer = layer;
    // a más rétegen lévő kijelölés megszűnik
    const scene = activeScene();
    [...multiSelectedTokenIds].forEach(id => { const t = scene.tokens.find(x => x.id === id); if (!t || t.layer !== layer) multiSelectedTokenIds.delete(id); });
    const sel = scene.tokens.find(t => t.id === state.selectedTokenId);
    if (sel && sel.layer !== layer) state.selectedTokenId = null;
    document.dispatchEvent(new CustomEvent('feli:layer', { detail: { layer } }));
    syncUi(); render();
  }

  function resizeCanvas() {
    const rect = el.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    el.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    el.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (uiState?.playerViewWindow) applyStoredPlayerViewCamera(false);
    render();
  }

  const chatCommandHooks = [];       // (text, who) => true, ha a modul kezelte a parancsot

  // ── Bővítmény-horgok: a külön modulok (extras, fog, shapes stb.) ezeken keresztül csatlakoznak ──
  const toolPlugins = new Map();      // eszköz-azonosító -> { down, move, up, hover, dblclick, key, context, hint, cursor }
  const renderHooks = { afterGrid: [], world: [], screen: [], token: [] };
  const tokenMoveHooks = [];          // (info) a token-húzás közben
  const tokenDropHooks = [];          // (info) a token elengedésekor

  // Egy hibás rajzoló-szakasz ne vigye magával az egész felületet: a hiba egyszer kiíródik, a többi szakasz fut tovább.
  const loggedStageErrors = new Set();
  function safeStep(name, fn, ...args) {
    try { return fn(...args); }
    catch (err) {
      if (!loggedStageErrors.has(name)) {
        loggedStageErrors.add(name);
        console.error(`Hiba a(z) "${name}" lépésben (a többi lépés tovább fut):`, err);
      }
      return undefined;
    }
  }
  function safeStage(name, fn) {
    ctx.save();
    try { fn(); }
    catch (err) {
      if (!loggedStageErrors.has(name)) {
        loggedStageErrors.add(name);
        console.error(`Rajzolási hiba a(z) "${name}" szakaszban (kihagyva):`, err);
      }
    }
    ctx.restore();
  }

  // Gyorsítás (2026-12-01): a render() kérések képkockánként egyszer rajzolnak (egér- / húzás-események
  // akár 500-szor is jöhetnek másodpercenként). Ahol azonnal kell a kép (pl. pillanatkép), ott renderNow().
  // Amíg a főmenü vagy egy teljes képernyős eszköz takarja a VTT-t, nem rajzol; utána egyszer frissít.
  let renderQueued = 0, renderSkipped = false;
  const vttCovered = () => !uiState?.playerViewWindow && (document.body.classList.contains('hub-open') || document.body.classList.contains('relmap-open'));
  function render() {
    if (renderQueued) return;
    renderQueued = requestAnimationFrame(() => {
      renderQueued = 0;
      if (vttCovered()) { renderSkipped = true; return; }
      renderNow();
    });
  }
  // már egy requestAnimationFrame-en belülről (animációk): rögtön rajzol, nem vár még egy képkockát
  function renderInFrame() {
    if (vttCovered()) { renderSkipped = true; return; }
    if (renderQueued) { cancelAnimationFrame(renderQueued); renderQueued = 0; }
    renderNow();
  }
  new MutationObserver(() => { if (renderSkipped && !vttCovered()) { renderSkipped = false; render(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  function renderNow() {
    const rect = el.canvas.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    safeStage('háttér', () => drawBackground(rect.width, rect.height));

    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.scale, camera.scale);

    const scene = activeScene();
    safeStage('térkép', () => drawMap(scene));
    if (scene.showGrid) safeStage('rács', () => drawGrid(scene, rect));
    renderHooks.afterGrid.forEach(h => safeStage(h.name, () => h.fn(ctx, scene, camera)));
    safeStage('köd', () => drawFog(scene));
    safeStage('látás-zónák', () => drawTokenVisionZones(scene));
    safeStage('aurák', () => drawTokenAuras(scene));
    safeStage('rajzok', () => drawDrawings(scene));
    safeStage('falak', () => drawWalls(scene));
    safeStage('tokenek', () => drawTokens(scene));
    renderHooks.world.forEach(h => safeStage(h.name, () => h.fn(ctx, scene, camera)));
    safeStage('kijelölés', () => drawMultiSelectionOverlay());
    safeStage('HP számok', () => drawHpFloaters());
    safeStage('ping', () => drawPings());
    safeStage('mutató', () => drawPointer());
    safeStage('sablon', () => drawTemplate(scene));
    safeStage('mérés', () => drawRuler(scene));

    ctx.restore();
    safeStep('hangulat', drawSceneMoodOverlay, rect, scene);
    safeStep('részecskék', drawSceneParticles, rect, scene);
    renderHooks.screen.forEach(h => safeStep(h.name, h.fn, ctx, rect, scene));
    safeStep('animáció-ütemezés', ensureAuraAnimation, scene);
    if (fxBusy) fxKick();
  }

  function drawBackground(w, h) {
    if (isCainSystem()) {
      const grad = ctx.createRadialGradient(w * 0.42, h * 0.3, 30, w * 0.5, h * 0.48, Math.max(w, h));
      grad.addColorStop(0, '#17101e');
      grad.addColorStop(0.45, '#08070b');
      grad.addColorStop(1, '#020204');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#a100ff';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffffff';
      for (let x = 8; x < w; x += 22) {
        for (let y = 10; y < h; y += 22) {
          if ((x * 17 + y * 13) % 37 < 3) ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.restore();
      return;
    }
    const ct = canvasTheme();
    const grad = ctx.createRadialGradient(w * 0.2, h * 0.15, 20, w * 0.35, h * 0.4, Math.max(w, h));
    grad.addColorStop(0, ct.bgA);
    grad.addColorStop(1, ct.bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // A vászon színei a választott témából (Feli's Dungeon, Szemkímélő, Erdő …); „Automatikus” témánál az eredeti sötétkék.
  let canvasThemeCache = null;
  function canvasTheme() {
    const root = document.documentElement;
    const key = (root.dataset.theme || '') + '|' + root.style.getPropertyValue('--t-bg');
    if (canvasThemeCache && canvasThemeCache.key === key) return canvasThemeCache;
    const cs = getComputedStyle(root), v = n => cs.getPropertyValue(n).trim();
    canvasThemeCache = root.dataset.theme && v('--t-bg')
      ? { key, bgA: v('--t-surface') || '#1f2b46', bgB: v('--t-deep') || '#0b1020', board: v('--t-bg') || '#111827', edge: v('--t-line') ? `rgba(${v('--t-line')}, .25)` : '#334155', text: v('--t-fg2') || '#94a3b8' }
      : { key, bgA: '#1f2b46', bgB: '#0b1020', board: '#111827', edge: '#334155', text: '#94a3b8' };
    return canvasThemeCache;
  }
  // témaváltáskor azonnal újrarajzolunk (az egyedi szín változását a gyorsítótár kulcsa a következő rajzoláskor észleli)
  new MutationObserver(() => { canvasThemeCache = null; try { render(); } catch (err) { /* nem kritikus */ } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Térkép színkorrekció (fényerő, kontraszt, telítettség, színárnyalat)
  function mapFilterCss(scene) {
    const f = scene?.mapFilter;
    if (!f) return '';
    const b = f.brightness ?? 100, c = f.contrast ?? 100, s = f.saturate ?? 100, h = f.hue ?? 0;
    if (b === 100 && c === 100 && s === 100 && h === 0) return '';
    return `brightness(${b}%) contrast(${c}%) saturate(${s}%) hue-rotate(${h}deg)`;
  }
  function withMapFilter(scene, draw) {
    const css = mapFilterCss(scene);
    if (!css || !('filter' in ctx)) { draw(); return; }
    ctx.save();
    ctx.filter = css;
    try { draw(); } finally { ctx.restore(); }
  }

  function drawMap(scene) {
    if (!scene.mapSrc) {
      if (isCainSystem()) {
        drawCainEmptyBoard();
        return;
      }
      ctx.save();
      const ct = canvasTheme();
      ctx.fillStyle = ct.board;
      ctx.fillRect(0, 0, 1400, 900);
      ctx.strokeStyle = ct.edge;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, 1400, 900);
      ctx.fillStyle = ct.text;
      ctx.font = '28px system-ui';
      // két rövidebb sorban, hogy keskenyebb nézetben se fusson ki a képből
      ctx.fillText('Tölts fel egy térképet bal oldalt,', 70, 100);
      ctx.fillText('vagy használd ezt az üres táblát.', 70, 138);
      ctx.font = '18px system-ui';
      ctx.fillText('Token: + Token. Kép: Token kép feltöltése. Mozgatás: húzás.', 70, 180);
      ctx.restore();
      return;
    }
    if (isVideoMap(scene)) {
      const video = getVideo(scene.mapSrc);
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        withMapFilter(scene, () => ctx.drawImage(video, 0, 0));
      } else {
        ctx.fillStyle = canvasTheme().board; ctx.fillRect(0, 0, 1400, 900);
        ctx.fillStyle = canvasTheme().text; ctx.fillText('MP4 térkép betöltése...', 60, 80);
      }
      return;
    }
    const img = getImage(scene.mapSrc);
    if (img && img.complete && img.naturalWidth > 0) {
      withMapFilter(scene, () => ctx.drawImage(img, 0, 0));
    } else {
      ctx.fillStyle = canvasTheme().board;
      ctx.fillRect(0, 0, 1400, 900);
      ctx.fillStyle = canvasTheme().text;
      ctx.fillText('Térkép betöltése...', 60, 80);
    }
  }

  function drawCainEmptyBoard() {
    ctx.save();
    ctx.fillStyle = '#050407';
    ctx.fillRect(0, 0, 1400, 900);

    // Halftone / dossier noise
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#23142f';
    for (let x = 12; x < 1400; x += 12) {
      for (let y = 12; y < 900; y += 12) {
        if ((x + y * 3) % 48 === 0) ctx.fillRect(x, y, 2, 2);
      }
    }

    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#a100ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 1372, 872);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, 1400, 900);

    ctx.fillStyle = '#a100ff';
    ctx.font = '16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('EVIDENCE BOARD // 01', 44, 42);
    ctx.fillText('CASE_INSTITUTE', 1180, 42);
    ctx.fillText('CAIN VTT // FILE_01 // TEMPORAL', 890, 878);
    ctx.fillText('△ LOG: SYS_OK', 1230, 878);

    // Ghosted entity silhouette
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.ellipse(245, 325, 130, 210, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050407';
    for (let i = 0; i < 14; i++) {
      const ax = 178 + (i % 4) * 42 + (i % 2) * 7;
      const ay = 185 + Math.floor(i / 4) * 44;
      ctx.beginPath();
      ctx.arc(ax, ay, 12 + (i % 3) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occult seal
    ctx.globalAlpha = 0.20;
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1035, 465, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const x = 1035 + Math.cos(a) * 160;
      const y = 465 + Math.sin(a) * 160;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1035, 465, 28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f7f1ff';
    ctx.font = '25px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Tölts fel egy térképet bal oldalt,', 370, 438);
    ctx.fillText('vagy használd ezt az üres táblát.', 370, 472);
    ctx.font = '15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#b013ff';
    ctx.fillText('Token: + Entitás. Kép: Entitás kép feltöltése. Mozgatás: húzás.', 370, 508);

    ctx.save();
    ctx.translate(1320, 480);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#a100ff';
    ctx.font = '18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('VERITAS IN OBSCURO', 0, 0);
    ctx.restore();

    ctx.restore();
  }

  function drawHexGrid(scene, rect) {
    const s = scene.gridSize || 70, R = hexR(scene), pointy = scene.gridType === 'hexV';
    const tl = screenToWorld(0, 0), br = screenToWorld(rect.width, rect.height);
    ctx.save();
    ctx.strokeStyle = isCainSystem() ? 'rgba(161,0,255,0.30)' : 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1 / camera.scale;
    ctx.beginPath();
    const hexPath = (cx, cy) => {
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 180) * (60 * k + (pointy ? 30 : 0));
        const px = cx + R * Math.cos(a), py = cy + R * Math.sin(a);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    if (pointy) {
      const rowH = R * 1.5;
      for (let r = Math.floor(tl.y / rowH) - 1; r <= Math.ceil(br.y / rowH) + 1; r++) {
        const xOff = ((r % 2) + 2) % 2 ? s / 2 : 0;
        for (let c = Math.floor((tl.x - xOff) / s) - 1; c <= Math.ceil((br.x - xOff) / s) + 1; c++) hexPath(c * s + xOff, r * rowH);
      }
    } else {
      const colW = R * 1.5;
      for (let c = Math.floor(tl.x / colW) - 1; c <= Math.ceil(br.x / colW) + 1; c++) {
        const yOff = ((c % 2) + 2) % 2 ? s / 2 : 0;
        for (let r = Math.floor((tl.y - yOff) / s) - 1; r <= Math.ceil((br.y - yOff) / s) + 1; r++) hexPath(c * colW, r * s + yOff);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawGrid(scene, rect) {
    if (scene.gridType === 'none') return;
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') { drawHexGrid(scene, rect); return; }
    const size = scene.gridSize || 70;
    const topLeft = screenToWorld(0, 0);
    const bottomRight = screenToWorld(rect.width, rect.height);
    const startX = Math.floor(topLeft.x / size) * size;
    const endX = Math.ceil(bottomRight.x / size) * size;
    const startY = Math.floor(topLeft.y / size) * size;
    const endY = Math.ceil(bottomRight.y / size) * size;

    ctx.save();
    ctx.strokeStyle = isCainSystem() ? 'rgba(161,0,255,0.26)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1 / camera.scale;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += size) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += size) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // ── Köd: puha szélű, maszk-alapú megjelenítés ─────────────────────────────
  // A köd műveletek listája (scene.fog): kör {x,y,r}, téglalap {t:'r',x,y,w,h}, sokszög {t:'p',pts}, teljes fedés {t:'a'}.
  // Az `e: 1` jelölésű művelet felfed (töröl). A kirajzolás egy gyorsítótárazott, kisebb felbontású maszkból történik,
  // így nincsenek kemény, "darabos" kör-lenyomatok, és a szín tetszőleges (nem csak fekete).
  let fogCache = null;
  let fogNoiseTile = null;

  function fogBounds(scene) {
    const img = scene.mapSrc && !isVideoMap(scene) ? getImage(scene.mapSrc) : null;
    let w = 1400, h = 900;
    if (img && img.complete && img.naturalWidth > 0) { w = img.naturalWidth; h = img.naturalHeight; }
    else if (isVideoMap(scene)) { const v = getVideo(scene.mapSrc); if (v && v.videoWidth > 0) { w = v.videoWidth; h = v.videoHeight; } }
    // a köd-elemek (pl. a térképen kívülre festett) is beleférjenek
    let minX = 0, minY = 0, maxX = w, maxY = h;
    for (const f of scene.fog) {
      if (f.t === 'p') { for (const pt of f.pts || []) { minX = Math.min(minX, pt.x); minY = Math.min(minY, pt.y); maxX = Math.max(maxX, pt.x); maxY = Math.max(maxY, pt.y); } }
      else if (f.t === 'r') { minX = Math.min(minX, f.x, f.x + f.w); minY = Math.min(minY, f.y, f.y + f.h); maxX = Math.max(maxX, f.x, f.x + f.w); maxY = Math.max(maxY, f.y, f.y + f.h); }
      else if (f.t !== 'a') { minX = Math.min(minX, f.x - f.r); minY = Math.min(minY, f.y - f.r); maxX = Math.max(maxX, f.x + f.r); maxY = Math.max(maxY, f.y + f.r); }
    }
    return { x: Math.floor(minX), y: Math.floor(minY), w: Math.ceil(maxX - minX), h: Math.ceil(maxY - minY) };
  }

  function fogSignature(scene, b) {
    let c = scene.fog.length;
    for (const f of scene.fog) {
      c = (c * 31 + Math.round((f.x || 0) * 3 + (f.y || 0) * 7 + (f.r || 0) * 11 + (f.w || 0) * 13 + (f.h || 0) * 17) + (f.e ? 5 : 0) + (f.t ? f.t.charCodeAt(0) : 0) + (f.pts ? f.pts.length * 19 : 0)) | 0;
    }
    const s = scene.fogStyle;
    return `${scene.id}|${c}|${s.soft}|${s.color}|${s.mist ? 1 : 0}|${s.animate ? 1 : 0}|${isPerf() ? 1 : 0}|${b.x},${b.y},${b.w},${b.h}`;
  }

  function drawFogOp(g, f, soft) {
    const erase = !!f.e;
    g.globalCompositeOperation = erase ? 'destination-out' : 'source-over';
    if (f.t === 'a') { g.fillStyle = '#000'; g.fillRect(-1e5, -1e5, 2e5, 2e5); return; }
    if (f.t === 'r' || f.t === 'p') {
      g.save();
      if (soft > 0 && 'filter' in g) g.filter = `blur(${(soft / 100) * 9}px)`;
      g.fillStyle = '#000';
      g.beginPath();
      if (f.t === 'r') g.rect(f.x, f.y, f.w, f.h);
      else { (f.pts || []).forEach((pt, i) => (i ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y))); g.closePath(); }
      g.fill();
      g.restore();
      return;
    }
    // kör-ecset: sugár-átmenettel puha szél
    const inner = Math.max(0, 1 - (soft / 100) * 0.75);
    const grad = g.createRadialGradient(f.x, f.y, f.r * inner, f.x, f.y, f.r);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
  }

  function getFogNoiseTile() {
    if (fogNoiseTile) return fogNoiseTile;
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const g = c.getContext('2d');
    // fodrozódó, csempézhető felhőfoltok (a széleken átlógó foltokat az átellenes oldalra is lerajzoljuk)
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 22 + Math.random() * 54;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        grad.addColorStop(0, `rgba(255,255,255,${0.10 + Math.random() * 0.12})`);
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
    fogNoiseTile = c;
    return c;
  }

  function buildFogLayer(scene, b, key) {
    const style = scene.fogStyle;
    const res = Math.min(1, 1600 / Math.max(b.w, b.h, 1));
    const W = Math.max(2, Math.ceil(b.w * res)), H = Math.max(2, Math.ceil(b.h * res));
    const mask = document.createElement('canvas');
    mask.width = W; mask.height = H;
    const mg = mask.getContext('2d');
    mg.scale(res, res); mg.translate(-b.x, -b.y);
    for (const f of scene.fog) drawFogOp(mg, f, style.soft);
    const base = document.createElement('canvas');
    base.width = W; base.height = H;
    const bg = base.getContext('2d');
    bg.fillStyle = style.color;
    bg.fillRect(0, 0, W, H);
    bg.globalCompositeOperation = 'destination-in';
    bg.drawImage(mask, 0, 0);
    bg.globalCompositeOperation = 'source-over';
    fogCache = { key, base, W, H, res, b, textured: null };
    if (style.mist && (!style.animate || isPerf())) {
      const tex = document.createElement('canvas');
      tex.width = W; tex.height = H;
      const tg = tex.getContext('2d');
      tg.drawImage(base, 0, 0);
      tg.globalCompositeOperation = 'source-atop';
      const k = Math.max(0.6, res * 2.4);
      tg.save(); tg.scale(k, k);
      tg.fillStyle = tg.createPattern(getFogNoiseTile(), 'repeat');
      tg.globalAlpha = 0.55;
      tg.fillRect(0, 0, W / k, H / k);
      tg.restore();
      fogCache.textured = tex;
    }
  }

  function drawFog(scene) {
    if (!scene.fog.length) return;
    const b = fogBounds(scene);
    const key = fogSignature(scene, b);
    if (!fogCache || fogCache.key !== key) buildFogLayer(scene, b, key);
    const style = scene.fogStyle;
    const asPlayer = uiState.playerView || state.role !== 'gm';
    const alpha = (asPlayer ? style.playerAlpha : style.gmAlpha) / 100;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (style.mist && style.animate && !isPerf()) {
      // animált, lassan sodródó köd-felhők: a színes réteget és a mozgó textúrát egy ideiglenes vásznon vonjuk össze
      const { base, W, H, res } = fogCache;
      let tmp = fogCache.tmp;
      if (!tmp) { tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H; fogCache.tmp = tmp; }
      const tg = tmp.getContext('2d');
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, W, H);
      tg.drawImage(base, 0, 0);
      tg.globalCompositeOperation = 'source-atop';
      const k = Math.max(0.6, res * 2.4);
      const tNow = performance.now() / 1000;
      tg.save(); tg.scale(k, k);
      tg.translate(-(tNow * 9) % 256, -(tNow * 4) % 256);
      tg.fillStyle = tg.createPattern(getFogNoiseTile(), 'repeat');
      tg.globalAlpha = 0.55;
      tg.fillRect(0, 0, W / k + 512, H / k + 512);
      tg.restore();
      ctx.drawImage(tmp, b.x, b.y, b.w, b.h);
    } else {
      ctx.drawImage(fogCache.textured || fogCache.base, b.x, b.y, b.w, b.h);
    }
    ctx.restore();
  }

  function fogChanged() { fogCache = null; }

  function drawTokenVisionZones(scene) {
    const tokens = visibleTokens(scene).filter(t => (t.darkvision?.enabled && Number(t.darkvision.range) > 0) || (t.sinPresence?.enabled && Number(t.sinPresence.range) > 0));
    if (!tokens.length) return;
    const time = performance.now();
    tokens.forEach(token => {
      const cx = token.x + token.w / 2;
      const cy = token.y + token.h / 2;
      const scale = Math.max(0.35, camera.scale || 1);

      if (token.darkvision?.enabled && Number(token.darkvision.range) > 0) {
        const r = Number(token.darkvision.range);
        const grad = ctx.createRadialGradient(cx, cy, Math.max(token.w, token.h) * 0.42, cx, cy, r);
        grad.addColorStop(0, 'rgba(147, 197, 253, 0.20)');
        grad.addColorStop(0.62, 'rgba(59, 130, 246, 0.10)');
        grad.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.save();
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(191, 219, 254, 0.50)';
        ctx.lineWidth = 1.4 / scale;
        ctx.setLineDash([5 / scale, 8 / scale]);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (token.sinPresence?.enabled && Number(token.sinPresence.range) > 0) {
        const level = clampNumber(token.sinPresence.level, 1, 3, 1);
        const r = Number(token.sinPresence.range);
        const pulse = Math.sin(time / 620 + level) * 0.5 + 0.5;
        const alpha = 0.08 + level * 0.045;
        const grad = ctx.createRadialGradient(cx, cy, Math.max(token.w, token.h) * 0.38, cx, cy, r);
        grad.addColorStop(0, `rgba(161, 0, 255, ${alpha + 0.05})`);
        grad.addColorStop(0.55, `rgba(161, 0, 255, ${alpha})`);
        grad.addColorStop(1, 'rgba(161, 0, 255, 0)');
        ctx.save();
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 138, 0, ${0.42 + pulse * 0.32})`;
        ctx.lineWidth = (1.8 + level * 0.6) / scale;
        ctx.setLineDash([10 / scale, 7 / scale, 2 / scale, 7 / scale]);
        ctx.lineDashOffset = -time / (90 - level * 12);
        ctx.beginPath();
        ctx.arc(cx, cy, r + (pulse * 4) / scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `${Math.max(10, 12 / scale)}px ui-monospace, monospace`;
        ctx.fillStyle = 'rgba(255, 177, 94, 0.88)';
        ctx.fillText(`SIN ${'I'.repeat(level)}`, cx + r * 0.7, cy - r * 0.7);
        ctx.restore();
      }
    });
  }

  function hasAnimatedAtmosphere(scene = activeScene()) {
    const preset = scene?.mood?.preset || 'none';
    const config = SCENE_MOODS[preset];
    const intensity = clampNumber(scene?.mood?.intensity, 0, 100, 35);
    if (isPerf()) return false;
    return !!((config?.animated && intensity > 0) || (scene?.particles?.type && scene.particles.type !== 'none') || (scene?.fog?.length && scene?.fogStyle?.mist && scene?.fogStyle?.animate));
  }

  function drawCainLivingFog(rect, intensity, time, mode = 'livingfog') {
    const strong = mode === 'catastrophe';
    const distortion = mode === 'sindistortion' || strong;
    const fogAlpha = (strong ? 0.16 : 0.10) + intensity * (strong ? 0.34 : 0.24);

    ctx.save();
    ctx.globalCompositeOperation = strong ? 'screen' : 'lighter';
    for (let i = 0; i < 11; i++) {
      const speed = 0.018 + (i % 4) * 0.008;
      const x = ((i * 193 + time * speed) % (rect.width + 360)) - 180;
      const y = rect.height * (0.12 + ((i * 29) % 80) / 100) + Math.sin(time / (1500 + i * 130) + i) * (24 + intensity * 34);
      const rx = 150 + (i % 3) * 74 + intensity * 90;
      const ry = 42 + (i % 4) * 18 + intensity * 50;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, rx);
      if (strong) {
        grad.addColorStop(0, `rgba(255, 46, 66, ${fogAlpha * 0.55})`);
        grad.addColorStop(0.42, `rgba(161, 0, 255, ${fogAlpha * 0.34})`);
      } else if (distortion) {
        grad.addColorStop(0, `rgba(200, 60, 255, ${fogAlpha * 0.52})`);
        grad.addColorStop(0.45, `rgba(0, 255, 225, ${fogAlpha * 0.18})`);
      } else {
        grad.addColorStop(0, `rgba(215, 220, 235, ${fogAlpha})`);
        grad.addColorStop(0.5, `rgba(120, 125, 145, ${fogAlpha * 0.42})`);
      }
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, Math.sin(time / 2600 + i) * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.06 + intensity * 0.18;
    ctx.strokeStyle = distortion ? '#c83cff' : '#d9e2ff';
    ctx.lineWidth = 1;
    for (let y = ((time * 0.035) % 7); y < rect.height; y += 7) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(rect.width, y + 0.5);
      ctx.stroke();
    }

    if (distortion) {
      ctx.globalAlpha = 0.12 + intensity * 0.26;
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const y = ((i * 73 + time * (0.05 + i * 0.003)) % rect.height);
        const shift = Math.sin(time / 210 + i * 1.7) * (8 + intensity * 28);
        ctx.strokeStyle = i % 2 ? '#00ffe1' : '#ff2e88';
        ctx.beginPath();
        ctx.moveTo(Math.max(0, shift), y);
        ctx.lineTo(Math.min(rect.width, rect.width + shift), y + Math.sin(i) * 3);
        ctx.stroke();
      }
    }

    if (strong) {
      const flash = Math.max(0, Math.sin(time / 155) - 0.78) * intensity;
      if (flash > 0) {
        ctx.globalAlpha = flash * 0.32;
        ctx.fillStyle = '#ff1f3d';
        ctx.fillRect(0, 0, rect.width, rect.height);
      }
    }

    ctx.restore();
  }

  function drawWeatherOverlay(rect, intensity, time, mode) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (mode === 'rain') {
      const count = Math.floor(95 + intensity * 230);
      ctx.strokeStyle = `rgba(190, 215, 255, ${0.18 + intensity * 0.34})`;
      ctx.lineWidth = 1 + intensity * 1.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < count; i++) {
        const seedX = (i * 131.7) % (rect.width + 260);
        const seedY = (i * 89.3) % (rect.height + 260);
        const fall = (time * (0.42 + intensity * 0.95) + i * 17) % (rect.height + 260);
        const x = (seedX + Math.sin(i * 12.9898) * 35 + fall * 0.16) % (rect.width + 260) - 130;
        const y = (seedY + fall) % (rect.height + 260) - 130;
        const len = 18 + intensity * 28 + (i % 7);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.34, y + len);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.05 + intensity * 0.12;
      ctx.fillStyle = '#8ab4ff';
      ctx.fillRect(0, 0, rect.width, rect.height);
    } else if (mode === 'snow') {
      const count = Math.floor(80 + intensity * 190);
      ctx.fillStyle = `rgba(245, 250, 255, ${0.38 + intensity * 0.46})`;
      for (let i = 0; i < count; i++) {
        const baseX = (i * 97.31) % (rect.width + 120);
        const fall = (time * (0.035 + intensity * 0.09) * (1 + (i % 5) * 0.18) + i * 23) % (rect.height + 120);
        const drift = Math.sin(time / (900 + (i % 9) * 120) + i * 1.7) * (10 + intensity * 28);
        const x = (baseX + drift) % (rect.width + 120) - 60;
        const y = fall - 60;
        const r = (1.2 + (i % 4) * 0.55 + intensity * 1.4);
        ctx.globalAlpha = 0.35 + ((i % 5) / 5) * 0.45;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.05 + intensity * 0.10;
      ctx.fillStyle = '#e8f4ff';
      ctx.fillRect(0, 0, rect.width, rect.height);
    }
    ctx.restore();
  }


  // ── Lebegő hangulat-részecskék (por, szentjánosbogár, hamu, parázs, falevél, spóra) ──
  function pHash(i, k) {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  const pMod = (a, b) => ((a % b) + b) % b;

  function drawSceneParticles(rect, scene) {
    const cfg = scene?.particles;
    if (!cfg || cfg.type === 'none' || isPerf()) return;
    const W = rect.width, H = rect.height;
    if (!(W > 0 && H > 0)) return;
    const n = Math.min(150, Math.round(clampNumber(cfg.density, 5, 100, 40) * 1.3));
    const t = performance.now() / 1000;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < n; i++) {
      const r1 = pHash(i, 1), r2 = pHash(i, 2), r3 = pHash(i, 3), r4 = pHash(i, 4);
      if (cfg.type === 'dust') {
        const x = pMod(r1 * W + t * (5 + r3 * 9) + Math.sin(t * 0.4 + i) * 14, W);
        const y = pMod(r2 * H + t * (2 + r4 * 5) + Math.cos(t * 0.3 + i) * 8, H);
        ctx.globalAlpha = 0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7));
        ctx.fillStyle = '#fff4d6';
        ctx.beginPath(); ctx.arc(x, y, 0.8 + r3 * 1.7, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'fireflies') {
        const x = pMod(r1 * W + Math.sin(t * (0.3 + r3 * 0.4) + i) * 70, W);
        const y = pMod(r2 * H + Math.cos(t * (0.25 + r4 * 0.4) + i * 2) * 45, H);
        const pulse = 0.5 + 0.5 * Math.sin(t * (1.1 + r3 * 1.6) + i * 3);
        ctx.fillStyle = '#c8ff7a';
        ctx.globalAlpha = 0.10 * pulse; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.25 * pulse; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5 + 0.5 * pulse; ctx.fillStyle = '#f7ffd0'; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'ash') {
        const x = pMod(r1 * W + Math.sin(t * 0.8 + i) * 22 + t * 4, W);
        const y = pMod(r2 * H + t * (14 + r3 * 24), H);
        ctx.globalAlpha = 0.3 + r3 * 0.3; ctx.fillStyle = r4 > 0.5 ? '#d1d1d6' : '#9a9aa2';
        ctx.beginPath(); ctx.arc(x, y, 1.1 + r4 * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'embers') {
        const x = pMod(r1 * W + Math.sin(t * 1.3 + i) * 18, W);
        const y = H - pMod(r2 * H + t * (30 + r3 * 55), H);
        ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i))) * 0.9;
        ctx.fillStyle = r3 > 0.5 ? '#fb923c' : '#fde047';
        ctx.beginPath(); ctx.arc(x, y, 1 + r4 * 2, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'leaves') {
        const x = pMod(r1 * W + Math.sin(t * 0.7 + i) * 40 + t * 10, W);
        const y = pMod(r2 * H + t * (22 + r3 * 30), H);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (0.8 + r3 * 2) + i);
        ctx.globalAlpha = 0.75; ctx.fillStyle = ['#a16207', '#65a30d', '#b45309', '#854d0e'][i % 4];
        ctx.beginPath(); ctx.ellipse(0, 0, 5 + r4 * 2, 2.4 + r3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (cfg.type === 'spores') {
        const x = pMod(r1 * W + Math.sin(t * 0.5 + i) * 28, W);
        const y = H - pMod(r2 * H + t * (9 + r3 * 14), H);
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + i * 2.1);
        ctx.globalAlpha = 0.2 + 0.6 * pulse;
        ctx.strokeStyle = r4 > 0.5 ? '#a5f3fc' : '#e9d5ff';
        ctx.lineWidth = 1.2;
        const s = 1.5 + pulse * 2.2;
        ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSceneMoodOverlay(rect, scene) {
    const mood = scene?.mood || {};
    const preset = mood.preset || 'none';
    const config = SCENE_MOODS[preset];
    const intensity = clampNumber(mood.intensity, 0, 100, 35) / 100;
    if (!config || intensity <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [r, g, b] = config.color;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.08 + intensity * 0.22})`;
    ctx.fillRect(0, 0, rect.width, rect.height);

    const [vr, vg, vb] = config.vignette;
    const grad = ctx.createRadialGradient(rect.width * 0.5, rect.height * 0.45, rect.height * 0.18, rect.width * 0.5, rect.height * 0.5, Math.max(rect.width, rect.height) * 0.7);
    grad.addColorStop(0, `rgba(${vr}, ${vg}, ${vb}, 0)`);
    grad.addColorStop(1, `rgba(${vr}, ${vg}, ${vb}, ${0.18 + intensity * 0.46})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    if (['livingfog', 'sindistortion', 'catastrophe'].includes(preset)) {
      drawCainLivingFog(rect, intensity, performance.now(), preset);
    }

    if (preset === 'rain' || preset === 'snow') {
      drawWeatherOverlay(rect, intensity, performance.now(), preset);
    }

    if (preset === 'casefile' || preset === 'sindistortion' || preset === 'catastrophe') {
      ctx.globalAlpha = 0.12 + intensity * 0.24;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let y = 0; y < rect.height; y += 5) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(rect.width, y + 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18 + intensity * 0.22;
      ctx.fillStyle = '#a100ff';
      ctx.font = '12px ui-monospace, monospace';
      const label = preset === 'sindistortion' ? 'SIN DISTORTION // ACTIVE' : preset === 'catastrophe' ? 'CATASTROPHE FILTER // ACTIVE' : 'CASE FILTER // ACTIVE';
      ctx.fillText(label, 16, rect.height - 18);
    }
    ctx.restore();
  }

  const STATUS_EFFECTS = [
    { id: 'poison',     emoji: '☠️', label: 'Mérgezett' },
    { id: 'fire',       emoji: '🔥', label: 'Égő' },
    { id: 'frozen',     emoji: '❄️', label: 'Fagyott' },
    { id: 'sleep',      emoji: '💤', label: 'Alszik' },
    { id: 'blind',      emoji: '👁️', label: 'Vak' },
    { id: 'stunned',    emoji: '💫', label: 'Elkábult' },
    { id: 'blessed',    emoji: '✨', label: 'Áldott' },
    { id: 'cursed',     emoji: '💀', label: 'Elátkozott' },
    { id: 'rage',       emoji: '😡', label: 'Dühödt' },
    { id: 'invisible',  emoji: '👻', label: 'Láthatatlan' },
    { id: 'restrained', emoji: '⛓️', label: 'Megkötözve' },
    { id: 'dead',       emoji: '💔', label: 'Halott' },
  ];

  function effectById(id) {
    return STATUS_EFFECTS.find(effect => effect.id === id) || null;
  }

  function ensureStatusStore(token) {
    if (!token) return;
    if (!Array.isArray(token.statuses)) token.statuses = [];
    if (!token.statusDurations || typeof token.statusDurations !== 'object') token.statusDurations = {};
  }

  function hasTokenStatus(token, statusId) {
    ensureStatusStore(token);
    return token.statuses.includes(statusId);
  }

  function toggleTokenStatus(token, statusId) {
    ensureStatusStore(token);
    const idx = token.statuses.indexOf(statusId);
    if (idx >= 0) {
      token.statuses.splice(idx, 1);
      delete token.statusDurations[statusId];
      return false;
    }
    token.statuses.push(statusId);
    if (!(statusId in token.statusDurations)) token.statusDurations[statusId] = 0;
    return true;
  }

  function setStatusDuration(token, statusId, value) {
    ensureStatusStore(token);
    if (!token.statuses.includes(statusId)) return;
    const n = Number(value);
    token.statusDurations[statusId] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function getStatusDuration(token, statusId) {
    ensureStatusStore(token);
    const n = Number(token.statusDurations[statusId]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function durationLabel(token, statusId) {
    const n = getStatusDuration(token, statusId);
    return n > 0 ? `${n} kör` : '∞';
  }

  function tickStatusDurations() {
    const scene = activeScene();
    let removed = [];
    scene.tokens.forEach(token => {
      ensureStatusStore(token);
      token.statuses.slice().forEach(statusId => {
        const n = getStatusDuration(token, statusId);
        if (n <= 0) return;
        if (n === 1) {
          token.statuses = token.statuses.filter(s => s !== statusId);
          delete token.statusDurations[statusId];
          const effect = effectById(statusId);
          removed.push(`${token.name || 'Token'}: ${effect?.label || statusId}`);
        } else {
          token.statusDurations[statusId] = n - 1;
        }
      });
    });
    saveSoon();
    syncUi();
    render();
    setStatus(removed.length ? `Lejárt állapotok: ${removed.join(', ')}` : 'Státusz időtartamok csökkentve.');
  }

  const AURA_EFFECTS = {
    blessed: {
      soft: 'rgba(250, 204, 21, 0.18)',
      ring: 'rgba(253, 224, 71, 0.86)',
      drift: 1
    },
    cursed: {
      soft: 'rgba(147, 51, 234, 0.18)',
      ring: 'rgba(216, 180, 254, 0.82)',
      drift: -1
    }
  };

  function hasAuraStatus(token) {
    return Array.isArray(token?.statuses) && token.statuses.some(status => AURA_EFFECTS[status]);
  }

  function isAnimatedGifMap(scene = activeScene()) {
    return !!scene?.mapSrc && /^data:image\/gif[;,]/i.test(scene.mapSrc);
  }

  function hasAnimatedAuras(scene = activeScene()) {
    if (!scene) return false;
    if (isVideoMap(scene) || isAnimatedGifMap(scene)) return true;           // a mozgó térkép teljesítmény módban is mozog
    if (isPerf()) return false;
    return hasAnimatedAtmosphere(scene) || visibleTokens(scene).some(token => hasAuraStatus(token) || hasParticleStatus(token) || token.sinPresence?.enabled) || hasTurnMarkers(scene);
  }

  function ensureAuraAnimation(scene = activeScene()) {
    if (hasAnimatedAuras(scene)) {
      if (!auraAnimationFrame && !auraAnimationTimeout) {
        const frameMs = (isVideoMap(scene) || isAnimatedGifMap(scene)) ? 1000 / 30 : AURA_FRAME_MS;
        auraAnimationTimeout = setTimeout(() => {
          auraAnimationTimeout = null;
          auraAnimationFrame = requestAnimationFrame(animateAuras);
        }, frameMs);
      }
      return;
    }
    if (auraAnimationTimeout) {
      clearTimeout(auraAnimationTimeout);
      auraAnimationTimeout = null;
    }
    if (auraAnimationFrame) {
      cancelAnimationFrame(auraAnimationFrame);
      auraAnimationFrame = null;
    }
  }

  function animateAuras() {
    auraAnimationFrame = null;
    if (!hasAnimatedAuras()) return;
    renderInFrame();
  }

  function drawStatusAuras(token, time) {
    if (!hasAuraStatus(token)) return;

    const statuses = token.statuses.filter(status => AURA_EFFECTS[status]);
    const cx = token.x + token.w / 2;
    const cy = token.y + token.h / 2;
    const scale = Math.max(0.35, camera.scale || 1);
    const baseRadius = Math.max(token.w, token.h) * 0.56;

    ctx.save();
    ctx.lineCap = 'round';

    statuses.forEach((status, index) => {
      const aura = AURA_EFFECTS[status];
      const pulse = Math.sin(time / 760 + index * 1.35) * 0.5 + 0.5;
      const radius = baseRadius + (6 + index * 5 + pulse * 4) / scale;

      // Olcsó aura: nincs radial gradient, nincs sok apró particle, csak két stroke.
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = aura.soft;
      ctx.lineWidth = (8 + pulse * 4) / scale;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.58 + pulse * 0.28;
      ctx.strokeStyle = aura.ring;
      ctx.lineWidth = (2.2 + pulse * 1.2) / scale;
      if (status === 'cursed') {
        ctx.setLineDash([7 / scale, 8 / scale]);
        ctx.lineDashOffset = (time / 120) * aura.drift;
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(cx, cy, radius + (2 / scale), 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.restore();
  }

  function resolveTokenFrame(token) {
    if (!token) return null;
    if (token.frameId) {
      const fromLibrary = state.tokenFrameLibrary?.find(frame => frame.id === token.frameId);
      if (fromLibrary?.src) return fromLibrary;
    }
    if (token.frameSrc) return { id: token.frameId || null, name: token.frameName || 'Keret', src: token.frameSrc };
    return null;
  }

  function tokenFramePadding(token) {
    // A keret nem a tokenre kerül, hanem köré: a token a keret belső részében ül.
    // A százalékos padding együtt nő/zsugorodik a tokennel, ezért zoomnál és átméretezésnél stabil marad.
    return Math.max(6, Math.min(token.w || 0, token.h || 0) * 0.28);
  }

  function tokenFrameBox(token) {
    const pad = tokenFramePadding(token);
    return {
      x: token.x - pad,
      y: token.y - pad,
      w: token.w + pad * 2,
      h: token.h + pad * 2
    };
  }

  function tokenVisualBox(token) {
    return resolveTokenFrame(token) ? tokenFrameBox(token) : { x: token.x, y: token.y, w: token.w, h: token.h };
  }

  function drawTokenFrame(token) {
    const frame = resolveTokenFrame(token);
    if (!frame?.src) return;
    const img = getImage(frame.src);
    if (!img || !img.complete || img.naturalWidth <= 0) return;
    const box = tokenFrameBox(token);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  function drawMultiSelectionOverlay() {
    const scene = activeScene();
    if (!scene) return;
    const selectedIds = multiSelectedTokenIds;
    if (selectedIds.size > 1) {
      for (const token of scene.tokens) {
        if (!selectedIds.has(token.id)) continue;
        const box = tokenVisualBox(token);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2 + 9 / camera.scale, box.h / 2 + 9 / camera.scale, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2.5 / camera.scale;
        ctx.setLineDash([7 / camera.scale, 5 / camera.scale]);
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();
        ctx.restore();
      }
    }
    if (drag?.kind === 'marquee') {
      const x = Math.min(drag.startWorldX, drag.currentWorldX), y = Math.min(drag.startWorldY, drag.currentWorldY);
      const w = Math.abs(drag.currentWorldX - drag.startWorldX), h = Math.abs(drag.currentWorldY - drag.startWorldY);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / camera.scale;
      ctx.setLineDash([8 / camera.scale, 5 / camera.scale]);
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  function drawTokenSelectionRing(token, selected = false) {
    const box = tokenVisualBox(token);
    const pad = (selected ? 4 : 2) / camera.scale;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const rx = box.w / 2 + pad;
    const ry = box.h / 2 + pad;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = (selected ? 4 : 2) / camera.scale;
    ctx.strokeStyle = selected ? '#fde68a' : 'rgba(229, 231, 235, 0.55)';
    ctx.stroke();
    ctx.restore();
  }


  // ── Token effekt-animációk (sebzés, gyógyítás, halál, kör-váltás, mozgás, státusz-részecskék) ──
  const tokenFx = new Map();      // tokenId -> { shake, flash, heal, death, turn }
  const tokenGlide = new Map();   // tokenId -> megjelenített pozíció (sima csúszáshoz)
  let fxBusy = false;
  let fxFrame = null;
  let glideLast = 0;
  let lastTurnKey = '';
  let lastTurnScene = '';
  const PARTICLE_STATUSES = ['fire', 'poison', 'frozen', 'sleep', 'stunned', 'rage'];
  const fxReduced = () => isPerf() || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function fxEntry(id) {
    let e = tokenFx.get(id);
    if (!e) { e = {}; tokenFx.set(id, e); }
    return e;
  }
  function fxKick() {
    if (fxFrame) return;
    fxFrame = requestAnimationFrame(() => { fxFrame = null; renderInFrame(); });
  }
  function fxTokenHit(token, mode) {
    if (!token || fxReduced()) return;
    const e = fxEntry(token.id), now = performance.now();
    if (mode === 'heal') {
      e.heal = { start: now, dur: 1000 };
      e.flash = { start: now, dur: 520, color: '34,197,94' };
    } else {
      e.shake = { start: now, dur: 420 };
      e.flash = { start: now, dur: 460, color: '239,68,68' };
      if (Number.isFinite(Number(token.hp)) && Number(token.hp) <= 0) e.death = { start: now, dur: 1400, seed: Math.random() * 10 };
    }
    fxKick();
  }
  function currentTurnName(scene) {
    if (!scene?.initiative?.length) return '';
    return String(scene.initiative[scene.initiativeTurnIndex || 0]?.name || '').trim().toLowerCase();
  }
  function isTurnToken(token, turnName) {
    return !!turnName && String(token.name || '').trim().toLowerCase() === turnName;
  }
  function hasTurnMarkers(scene) {
    const name = currentTurnName(scene);
    return !!name && visibleTokens(scene).some(t => isTurnToken(t, name));
  }
  function fxTurnStart(scene) {
    if (fxReduced()) return;
    const name = currentTurnName(scene);
    if (!name) return;
    const now = performance.now();
    scene.tokens.forEach(t => { if (isTurnToken(t, name)) fxEntry(t.id).turn = { start: now, dur: 1000 }; });
    fxKick();
  }
  function hasParticleStatus(token) {
    return Array.isArray(token?.statuses) && token.statuses.some(s => PARTICLE_STATUSES.includes(s));
  }

  // Token „kiszámított" eltolása: sima csúszás + rázkódás. Az effekt aktív voltát az fxBusy jelzi.
  function tokenFxOffset(t, now, glideK) {
    let g = tokenGlide.get(t.id);
    if (!g) { g = { x: t.x, y: t.y }; tokenGlide.set(t.id, g); }
    const gx = t.x - g.x, gy = t.y - g.y;
    if (Math.abs(gx) > 0.4 || Math.abs(gy) > 0.4) {
      if (fxReduced() || Math.hypot(gx, gy) > 2500) { g.x = t.x; g.y = t.y; }
      else { g.x += gx * glideK; g.y += gy * glideK; fxBusy = true; }
    } else { g.x = t.x; g.y = t.y; }
    let ox = g.x - t.x, oy = g.y - t.y;
    const fx = tokenFx.get(t.id);
    if (fx?.shake) {
      const p = (now - fx.shake.start) / fx.shake.dur;
      if (p < 1) { ox += Math.sin(p * Math.PI * 9) * (1 - p) * 8 / Math.max(0.5, camera.scale || 1); fxBusy = true; }
      else delete fx.shake;
    }
    return { ox, oy };
  }

  function drawTokenFxOverlay(t, now) {
    const fx = tokenFx.get(t.id);
    if (!fx) return;
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, r = Math.max(t.w, t.h) / 2;
    const sc = Math.max(0.35, camera.scale || 1);
    const prog = o => (now - o.start) / o.dur;

    if (fx.flash) {
      const p = prog(fx.flash);
      if (p < 1) {
        ctx.save(); ctx.globalAlpha = (1 - p) * 0.55; ctx.fillStyle = `rgb(${fx.flash.color})`;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.02, 0, Math.PI * 2); ctx.fill(); ctx.restore(); fxBusy = true;
      } else delete fx.flash;
    }
    if (fx.heal) {
      const p = prog(fx.heal);
      if (p < 1) {
        ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `800 ${Math.max(14, 20 / sc)}px system-ui`;
        for (let i = 0; i < 7; i++) {
          const ph = Math.min(1, Math.max(0, p * 1.25 - i * 0.05));
          if (ph <= 0) continue;
          const x = cx + (i - 3) * r * 0.3 + Math.sin(ph * 6 + i) * 4 / sc;
          const y = cy + r * 0.5 - ph * r * 1.7;
          ctx.globalAlpha = Math.max(0, 1 - ph);
          ctx.fillStyle = '#86efac'; ctx.strokeStyle = 'rgba(0,60,20,.8)'; ctx.lineWidth = 3 / sc;
          ctx.strokeText('+', x, y); ctx.fillText('+', x, y);
        }
        ctx.restore(); fxBusy = true;
      } else delete fx.heal;
    }
    if (fx.death) {
      const p = prog(fx.death);
      if (p < 1) {
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.9; ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = (5 * (1 - p) + 1) / sc;
        ctx.beginPath(); ctx.arc(cx, cy, r * (1 + p * 1.5), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#f87171'; ctx.lineWidth = 3 / sc;
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6 + fx.death.seed;
          const d0 = r * (0.5 + p * 1.7), d1 = d0 + r * 0.28 * (1 - p);
          ctx.globalAlpha = Math.max(0, 1 - p * 1.15);
          ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * d0, cy + Math.sin(a) * d0); ctx.lineTo(cx + Math.cos(a) * d1, cy + Math.sin(a) * d1); ctx.stroke();
        }
        ctx.globalAlpha = Math.min(1, (1 - p) * 1.6); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `${Math.max(24, 30 / sc)}px serif`;
        ctx.fillText('💀', cx, cy - r - p * 56 / sc);
        ctx.restore(); fxBusy = true;
      } else delete fx.death;
    }
    if (fx.turn) {
      const p = prog(fx.turn);
      if (p < 1) {
        ctx.save(); ctx.strokeStyle = '#fde047';
        for (let k = 0; k < 3; k++) {
          const q = Math.min(1, Math.max(0, p * 1.4 - k * 0.2));
          if (q <= 0) continue;
          ctx.globalAlpha = (1 - q) * 0.9; ctx.lineWidth = (4 * (1 - q) + 1) / sc;
          ctx.beginPath(); ctx.arc(cx, cy, r * (0.8 + q * 1.1), 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore(); fxBusy = true;
      } else delete fx.turn;
    }
    if (!fx.flash && !fx.heal && !fx.death && !fx.turn && !fx.shake) tokenFx.delete(t.id);
  }

  // Aktív kör jelzése: finoman forgó, pulzáló arany gyűrű
  function drawTurnMarker(t, time) {
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, sc = Math.max(0.35, camera.scale || 1);
    const pulse = Math.sin(time / 420) * 0.5 + 0.5;
    const radius = Math.max(t.w, t.h) * 0.62 + (3 + pulse * 4) / sc;
    ctx.save();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = (2.4 + pulse) / sc; ctx.globalAlpha = 0.65 + pulse * 0.3;
    ctx.setLineDash([10 / sc, 7 / sc]); ctx.lineDashOffset = -time / 60;
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Státusz-részecskék (tűz, méreg, fagy, alvás, kábulat, düh). Olcsó, determinisztikus rajzolás.
  function drawStatusParticles(t, time) {
    if (isPerf() || !hasParticleStatus(t)) return;
    const cx = t.x + t.w / 2, cy = t.y + t.h / 2, r = Math.max(t.w, t.h) / 2;
    const sc = Math.max(0.35, camera.scale || 1);
    ctx.save();
    t.statuses.forEach((s, si) => {
      if (!PARTICLE_STATUSES.includes(s)) return;
      if (s === 'fire' || s === 'poison') {
        const fire = s === 'fire';
        for (let i = 0; i < 6; i++) {
          const p = ((time / (fire ? 1100 : 1600)) + i / 6 + si * 0.13) % 1;
          const x = cx + (i - 2.5) * r * 0.32 + Math.sin(time / 380 + i * 1.7) * 5 / sc;
          const y = cy + r * 0.55 - p * r * (fire ? 1.5 : 1.2);
          ctx.globalAlpha = Math.max(0, (1 - p)) * 0.85;
          ctx.fillStyle = fire ? (p < 0.4 ? '#fde047' : p < 0.7 ? '#fb923c' : '#ef4444') : (i % 2 ? '#86efac' : '#4ade80');
          ctx.beginPath(); ctx.arc(x, y, (fire ? 5 - p * 3 : 3 + p * 3) / sc, 0, Math.PI * 2); ctx.fill();
          if (!fire) { ctx.strokeStyle = 'rgba(21,128,61,.8)'; ctx.lineWidth = 1 / sc; ctx.stroke(); }
        }
      } else if (s === 'frozen') {
        ctx.fillStyle = 'rgba(147,197,253,.20)'; ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(cx, cy, r * 1.02, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 5; i++) {
          const a = i * 1.26 + time / 2600;
          const tw = Math.sin(time / 260 + i * 2) * 0.5 + 0.5;
          const x = cx + Math.cos(a) * r * 0.95, y = cy + Math.sin(a) * r * 0.95, sz = (3 + tw * 3) / sc;
          ctx.globalAlpha = 0.45 + tw * 0.5; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.4 / sc;
          ctx.beginPath(); ctx.moveTo(x - sz, y); ctx.lineTo(x + sz, y); ctx.moveTo(x, y - sz); ctx.lineTo(x, y + sz); ctx.stroke();
        }
      } else if (s === 'sleep') {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#bfdbfe'; ctx.strokeStyle = 'rgba(30,58,138,.8)'; ctx.lineWidth = 3 / sc;
        for (let i = 0; i < 3; i++) {
          const p = ((time / 2400) + i / 3) % 1;
          const x = cx + r * 0.5 + p * r * 0.9 + Math.sin(p * 6) * 4 / sc, y = cy - r * 0.2 - p * r * 1.2;
          ctx.globalAlpha = Math.sin(p * Math.PI) * 0.95;
          ctx.font = `800 ${(12 + p * 12) / sc}px system-ui`;
          ctx.strokeText('Z', x, y); ctx.fillText('Z', x, y);
        }
      } else if (s === 'stunned') {
        ctx.font = `${Math.max(12, 15 / sc)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.95;
        for (let i = 0; i < 3; i++) {
          const a = time / 520 + i * (Math.PI * 2 / 3);
          ctx.fillText('⭐', cx + Math.cos(a) * r * 0.75, cy - r * 0.95 + Math.sin(a) * r * 0.22);
        }
      } else if (s === 'rage') {
        const pulse = Math.sin(time / 170) * 0.5 + 0.5;
        ctx.globalAlpha = 0.35 + pulse * 0.4; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = (3 + pulse * 3) / sc;
        ctx.beginPath(); ctx.arc(cx, cy, r * (1.05 + pulse * 0.08), 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const p = ((time / 900) + i / 4) % 1;
          ctx.globalAlpha = (1 - p) * 0.7; ctx.fillStyle = '#fca5a5';
          ctx.beginPath(); ctx.arc(cx + (i - 1.5) * r * 0.5, cy - r * 0.9 - p * r * 0.8, (4 - p * 2) / sc, 0, Math.PI * 2); ctx.fill();
        }
      }
    });
    ctx.restore();
  }

  // Token árnyék és névcímke (csapatszínnel, opcionális lekerekített háttérrel)
  const TEAM_COLORS = { ally: '#86efac', enemy: '#fca5a5', player: '#93c5fd', neutral: '#fde68a' };

  function drawTokenShadow(t) {
    if (state.tokenStyle?.shadow === false) return;
    const cx = t.x + t.w / 2, by = t.y + t.h;
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(cx + t.w * 0.04, by - t.h * 0.06, t.w * 0.46, Math.max(4, t.h * 0.15), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTokenLabel(t) {
    const style = state.tokenStyle || {};
    const sc = Math.max(0.35, camera.scale || 1);
    const base = clampNumber(style.size, 10, 24, 14);
    const size = Math.max(base * 0.85, base / sc);
    const text = t.name || 'Token';
    const color = TEAM_COLORS[t.team] || '#ffffff';
    const cx = t.x + t.w / 2;
    const y = t.y + t.h + 6 / sc;
    ctx.save();
    ctx.font = `700 ${size}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    if (style.label === 'pill') {
      const w = ctx.measureText(text).width + size * 1.1;
      const h = size * 1.45;
      const x = cx - w / 2;
      ctx.fillStyle = 'rgba(8, 7, 16, 0.78)';
      ctx.strokeStyle = t.team ? color : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5 / sc;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2); else ctx.rect(x, y, w, h);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(text, cx, y + size * 0.22);
    } else {
      ctx.fillStyle = color;
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 3 / sc;
      ctx.lineJoin = 'round';
      ctx.strokeText(text, cx, y);
      ctx.fillText(text, cx, y);
    }
    ctx.restore();
  }

  function drawTokens(scene) {    const auraTime = performance.now();
    fxBusy = false;
    const glideDt = glideLast ? Math.min(100, auraTime - glideLast) : 16;
    glideLast = auraTime;
    const glideK = 1 - Math.exp(-glideDt / 80);
    const turnName = currentTurnName(scene);
    // rétegek szerint: térkép-réteg alul, GM-réteg felül (a rétegen belül a meglévő sorrend marad)
    const ordered = visibleTokens(scene).map((t, i) => [t, i]).sort((a, b) => layerRank(a[0]) - layerRank(b[0]) || a[1] - b[1]).map(x => x[0]);
    for (const t of ordered) {
      const selected = t.id === state.selectedTokenId || multiSelectedTokenIds.has(t.id);
      const img = t.imageSrc ? getImage(t.imageSrc) : null;
      const fxOff = tokenFxOffset(t, auraTime, glideK);
      ctx.save();
      ctx.translate(fxOff.ox, fxOff.oy);
      drawTokenShadow(t);
      drawStatusAuras(t, auraTime);
      drawStatusParticles(t, auraTime);
      if (isTurnToken(t, turnName)) drawTurnMarker(t, auraTime);
      ctx.save();
      if (state.role === 'gm' && (t.visibleToPlayers === false || t.layer === 'gm')) {
        ctx.globalAlpha = 0.48;
      }
      if (img && img.complete && img.naturalWidth > 0) {
        roundClip(t.x, t.y, t.w, t.h, Math.min(t.w, t.h) * 0.12);
        ctx.drawImage(img, t.x, t.y, t.w, t.h);
        ctx.restore();
        ctx.save();
      } else {
        ctx.fillStyle = t.color || '#7c3aed';
        ctx.beginPath();
        ctx.arc(t.x + t.w / 2, t.y + t.h / 2, Math.min(t.w, t.h) / 2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawTokenFrame(t);
      drawTokenSelectionRing(t, selected);

      if (t.locked) {
        ctx.save();
        ctx.font = `${Math.max(13, 16 / camera.scale)}px system-ui`;
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 2 / camera.scale;
        const lockX = t.x + t.w - 18 / camera.scale;
        const lockY = t.y + 16 / camera.scale;
        ctx.strokeText('🔒', lockX, lockY);
        ctx.fillText('🔒', lockX, lockY);
        ctx.restore();
      }

      if (Number.isFinite(t.hp) && Number.isFinite(t.maxHp) && t.maxHp > 0) {
        const pct = Math.max(0, Math.min(1, t.hp / t.maxHp));
        const barH = 7 / camera.scale;
        const box = tokenVisualBox(t);
        const gap = 8 / camera.scale;
        const barY = box.y - barH - gap;
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(t.x, barY, t.w, barH);
        ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(t.x, barY, t.w * pct, barH);
      }

      drawTokenLabel(t);

      // Állapotjelzők
      if (Array.isArray(t.statuses) && t.statuses.length) {
        const iconSize = Math.max(14, 18 / camera.scale);
        ctx.font = `${iconSize}px serif`;
        t.statuses.forEach((sid, i) => {
          const effect = effectById(sid);
          if (!effect) return;
          const col = i % 4;
          const row = Math.floor(i / 4);
          const ix = t.x + col * (iconSize + 2 / camera.scale);
          const iy = t.y + 2 / camera.scale + row * (iconSize + 2 / camera.scale);
          ctx.fillText(effect.emoji, ix, iy + iconSize);
          const duration = getStatusDuration(t, sid);
          if (duration > 0) {
            ctx.save();
            ctx.font = `${Math.max(9, 10 / camera.scale)}px system-ui`;
            ctx.fillStyle = '#fde68a';
            ctx.strokeStyle = 'black';
            ctx.lineWidth = 2 / camera.scale;
            const label = String(duration);
            ctx.strokeText(label, ix + iconSize * 0.55, iy + iconSize + 2 / camera.scale);
            ctx.fillText(label, ix + iconSize * 0.55, iy + iconSize + 2 / camera.scale);
            ctx.restore();
          }
        });
      }

      ctx.restore();
      drawTokenFxOverlay(t, auraTime);
      renderHooks.token.forEach(h => safeStep(h.name, h.fn, ctx, t, auraTime));
      ctx.restore(); // fx eltolás
    }
  }


  // ── Harc-napló: ki mennyit sebzett / gyógyított, összesítővel ────────────────
  let hpSource = '';   // a HP popup „Ki okozta?” mezőjéből, egy műveletre érvényes

  function combatLog() {
    if (!Array.isArray(state.combatLog)) state.combatLog = [];
    return state.combatLog;
  }

  function recordCombat(token, amount, mode) {
    const source = String(hpSource || '').trim();
    hpSource = '';
    const scene = activeScene();
    const entry = {
      id: uid(), sceneId: scene?.id || '', round: scene?.round || 1,
      target: token.name || 'Token', source, amount: Math.round(Number(amount)),
      mode: mode === 'heal' ? 'heal' : 'damage', time: Date.now()
    };
    const log = combatLog();
    log.push(entry);
    if (log.length > 600) state.combatLog = log.slice(-600);
    const hpTxt = Number.isFinite(Number(token.hp)) && Number.isFinite(Number(token.maxHp)) ? ` (${token.hp}/${token.maxHp})` : '';
    const down = entry.mode === 'damage' && Number.isFinite(Number(token.hp)) && Number(token.hp) <= 0 ? ' 💀' : '';
    const who = source ? `${source} → ${entry.target}` : entry.target;
    addChat('system', 'Harc', `${entry.mode === 'heal' ? '💚' : '🗡'} ${who}: ${entry.mode === 'heal' ? '+' : '−'}${entry.amount} HP${hpTxt}${down}`, { gmOnly: true });
  }

  function combatSummaryText() {
    const log = combatLog();
    if (!log.length) return '';
    const sum = (filter, key) => {
      const m = new Map();
      log.filter(filter).forEach(e => { const k = e[key] || 'Ismeretlen'; m.set(k, (m.get(k) || 0) + e.amount); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
    };
    const rounds = log.map(e => e.round);
    const roundSpan = Math.max(...rounds) - Math.min(...rounds) + 1;
    const lines = [`📊 Harc összesítő · ${roundSpan} kör · ${log.length} esemény`];
    const dealt = sum(e => e.mode === 'damage' && e.source, 'source');
    const healed = sum(e => e.mode === 'heal' && e.source, 'source');
    const taken = sum(e => e.mode === 'damage', 'target');
    const received = sum(e => e.mode === 'heal', 'target');
    if (dealt) lines.push(`Kiosztott sebzés: ${dealt}`);
    if (healed) lines.push(`Kiosztott gyógyítás: ${healed}`);
    if (taken) lines.push(`Elszenvedett sebzés: ${taken}`);
    if (received) lines.push(`Kapott gyógyítás: ${received}`);
    const best = log.filter(e => e.mode === 'damage').sort((a, b) => b.amount - a.amount)[0];
    if (best) lines.push(`Legnagyobb találat: ${best.source ? best.source + ' → ' : ''}${best.target} ${best.amount}`);
    return lines.join('\n');
  }

  function postCombatSummary(reset = false) {
    const text = combatSummaryText();
    if (!text) { setStatus('Még nincs rögzített sebzés vagy gyógyítás.'); return false; }
    addChat('system', 'Harc', text, { gmOnly: true });
    document.dispatchEvent(new CustomEvent('feli:combat-summary', { detail: { text } }));
    if (reset) { state.combatLog = []; saveSoon(); }
    return true;
  }

  // HP változtatás egy helyről (felugró, tömeges szerkesztés): animáció és harc-napló is jár hozzá
  function applyHpChange(tk, val, mode, source = '') {
    hpSource = source;
    if (mode === 'damage') { tk.hp = Math.max(0, (tk.hp ?? 0) - val); addHpFloater(tk, val, 'damage'); }
    else { tk.hp = Math.min(tk.maxHp ?? (tk.hp ?? 0) + val, (tk.hp ?? 0) + val); addHpFloater(tk, val, 'heal'); }
  }

  const isHiddenToken = t => !!t && (t.visibleToPlayers === false || t.layer === 'gm');
  // A kezdeményezési lista csak nevet tárol: akkor titkos, ha ilyen nevű token csak rejtve van a jeleneten.
  function isHiddenName(scene, name) {
    const key = String(name || '').trim().toLowerCase();
    const same = (scene.tokens || []).filter(t => String(t.name || '').trim().toLowerCase() === key);
    return same.length > 0 && same.every(isHiddenToken);
  }

  // Token-akció: az akció neve + dobása a chatbe (több képlet ';'-vel elválasztva)
  function rollTokenAction(token, action) {
    const who = token.name || 'Token';
    // rejtett vagy GM-rétegű token dobása titkos: a játékos nézetbe és a Discordra sem mehet ki
    const hidden = isHiddenToken(token);
    const secret = hidden ? { gmOnly: true } : {};
    String(action.formula || '').split(';').map(s => s.trim()).filter(Boolean).forEach(formula => {
      try {
        const r = rollDice(formula);
        addChat('roll', who, (hidden ? '🙈 ' : '') + formatRollResult(r, `${action.name || 'Akció'}:`), secret);
        document.dispatchEvent(new CustomEvent('feli:roll', { detail: { who, ...rollAnim(r), hidden } }));
      } catch (err) {
        addChat('system', 'Rendszer', `Hibás képlet (${action.name || 'Akció'}): ${err.message}`, secret);
      }
    });
    // gyors akció: a lövedék-effekt (spellfx.js) a célzott tokenekre repülhet
    document.dispatchEvent(new CustomEvent('feli:token-action', { detail: { tokenId: token.id, action: { name: action.name || '', formula: action.formula || '', fx: action.fx || '' } } }));
  }

  function addHpFloater(token, amount, mode, opts = {}) {
    if (!token || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return;
    fxTokenHit(token, mode === 'heal' ? 'heal' : 'damage');
    if (opts.log !== false) recordCombat(token, amount, mode);
    hpFloaters.push({
      id: uid(),
      x: token.x + token.w / 2,
      y: token.y - 8,
      amount: Math.round(Number(amount)),
      mode: mode === 'heal' ? 'heal' : 'damage',
      start: performance.now(),
      duration: 850
    });
    if (hpFloaters.length > 30) hpFloaters = hpFloaters.slice(-30);
    ensureHpFloaterAnimation();
  }

  function ensureHpFloaterAnimation() {
    if (hpFloaterFrame) return;
    hpFloaterFrame = requestAnimationFrame(animateHpFloaters);
  }

  function animateHpFloaters() {
    hpFloaterFrame = null;
    if (!hpFloaters.length) return;
    const now = performance.now();
    hpFloaters = hpFloaters.filter(f => now - f.start < f.duration);
    renderInFrame();
    if (hpFloaters.length) hpFloaterFrame = requestAnimationFrame(animateHpFloaters);
  }

  function drawHpFloaters() {
    if (!hpFloaters.length) return;
    const now = performance.now();
    ctx.save();
    hpFloaters.forEach(f => {
      const t = Math.max(0, Math.min(1, (now - f.start) / f.duration));
      const y = f.y - 42 * t / Math.max(0.5, camera.scale || 1);
      const radius = (16 + 4 * (1 - t)) / Math.max(0.5, camera.scale || 1);
      const alpha = 1 - t;
      const label = `${f.mode === 'heal' ? '+' : '-'}${f.amount}`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.mode === 'heal' ? 'rgba(34,197,94,0.92)' : 'rgba(239,68,68,0.92)';
      ctx.beginPath();
      ctx.arc(f.x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 2 / Math.max(0.5, camera.scale || 1);
      ctx.stroke();
      ctx.font = `${Math.max(11, 12 / Math.max(0.5, camera.scale || 1))}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'white';
      ctx.fillText(label, f.x, y + 0.5 / Math.max(0.5, camera.scale || 1));
    });
    ctx.restore();
  }

  function roundClip(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.clip();
  }

  function drawDrawings(scene) {
    if (!Array.isArray(scene.drawings)) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const gmSees = state.role === 'gm' && !uiState.playerView;
    scene.drawings.forEach(stroke => {
      if (!Array.isArray(stroke.points) || stroke.points.length < 2) return;
      if (stroke.gm && !gmSees) return;   // GM-réteg rajza
      ctx.beginPath(); ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      stroke.points.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = stroke.color || '#fde68a';
      ctx.lineWidth = Math.max(1, Number(stroke.size) || 4) / camera.scale;
      ctx.setLineDash(stroke.gm ? [10 / camera.scale, 7 / camera.scale] : []);
      ctx.globalAlpha = stroke.gm ? 0.55 : 0.92; ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();
  }

  function currentDrawColor() { return document.getElementById('drawColorInput')?.value || '#fde68a'; }
  function currentDrawSize() { return Math.max(1, Number(document.getElementById('drawSizeInput')?.value) || 4); }
  function eraseDrawingAt(x, y) {
    const scene = activeScene(); const radius = Math.max(16, currentDrawSize() * 4) / camera.scale;
    for (let i = scene.drawings.length - 1; i >= 0; i--) {
      const points = scene.drawings[i].points || [];
      if (points.some(p => Math.hypot(p.x - x, p.y - y) <= radius)) { scene.drawings.splice(i, 1); return true; }
    }
    return false;
  }

  // ── Megosztott mutató (spotlight): a GM egere a játékos ablakban is látszik ──
  const POINTER_MESSAGE = 'felis-cauldron-pointer';
  let sharedPointer = null;       // { x, y, t, color, who } (csak a játékos ablakban él)
  let lastPointerSent = 0;

  function sendPointer(x, y) {
    const now = performance.now();
    if (now - lastPointerSent < 40) return;
    lastPointerSent = now;
    postToPlayerViewWindow({ type: POINTER_MESSAGE, payload: { x, y, who: state.username || '', color: '#fde047' } });
  }

  function drawPointer() {
    if (!sharedPointer) return;
    const age = performance.now() - sharedPointer.t;
    if (age > 1600) { sharedPointer = null; return; }
    const sc = Math.max(0.35, camera.scale || 1);
    const fade = Math.max(0, 1 - Math.max(0, age - 900) / 700);
    const pulse = Math.sin(performance.now() / 160) * 0.5 + 0.5;
    ctx.save();
    ctx.globalAlpha = fade;
    const grad = ctx.createRadialGradient(sharedPointer.x, sharedPointer.y, 0, sharedPointer.x, sharedPointer.y, 62 / sc);
    grad.addColorStop(0, 'rgba(253,224,71,.38)'); grad.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, 62 / sc, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = sharedPointer.color; ctx.lineWidth = (3 + pulse * 1.5) / sc;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, (20 + pulse * 4) / sc, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = sharedPointer.color;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, 4 / sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    fxBusy = true;
  }

  // Pillanatkép a vászonról (alapból úgy, ahogy a játékosok látják: GM-elemek és rejtett tokenek nélkül)
  async function snapshotBlob(asPlayer = true) {
    const main = el.canvas;
    const off = document.createElement('canvas');
    off.width = main.width; off.height = main.height;
    const prevCtx = ctx, prevPV = uiState.playerView, prevSel = state.selectedTokenId;
    const prevMulti = new Set(multiSelectedTokenIds);
    ctx = off.getContext('2d');
    if (asPlayer) { uiState.playerView = true; state.selectedTokenId = null; multiSelectedTokenIds.clear(); }
    try { renderNow(); }
    finally {
      ctx = prevCtx; uiState.playerView = prevPV; state.selectedTokenId = prevSel;
      multiSelectedTokenIds.clear(); prevMulti.forEach(id => multiSelectedTokenIds.add(id));
    }
    return new Promise(resolve => off.toBlob(resolve, 'image/png'));
  }

  // ── Ping: hullám-jelzés a térképen (a játékos ablakban is megjelenik) ─────
  const PING_MESSAGE = 'felis-cauldron-ping';
  const PING_KEY = 'felis-cauldron-ping-v1';
  let pings = [];

  function addPing(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    pings.push({ id: p.id || uid(), x: p.x, y: p.y, who: String(p.who || '').slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#fde047', start: performance.now(), dur: 1800 });
    if (pings.length > 12) pings = pings.slice(-12);
    try { window.FeliSound?.play('ping'); } catch (err) { /* nem kritikus */ }
    fxKick();
  }

  function sendPing(x, y) {
    const payload = {
      id: uid(), x, y,
      who: state.username || '',
      color: state.role === 'gm' ? '#fde047' : '#7dd3fc'
    };
    addPing(payload);
    if (uiState?.playerViewWindow) return;
    postToPlayerViewWindow({ type: PING_MESSAGE, payload });
    try { localStorage.setItem(PING_KEY, JSON.stringify({ ...payload, at: Date.now() })); } catch (err) { /* nem kritikus */ }
  }

  function drawPings() {
    if (!pings.length) return;
    const now = performance.now();
    pings = pings.filter(p => now - p.start < p.dur);
    const sc = Math.max(0.35, camera.scale || 1);
    pings.forEach(p => {
      const t = (now - p.start) / p.dur;
      ctx.save();
      ctx.strokeStyle = p.color;
      for (let k = 0; k < 3; k++) {
        const q = Math.min(1, Math.max(0, t * 1.5 - k * 0.22));
        if (q <= 0 || q >= 1) continue;
        ctx.globalAlpha = (1 - q) * 0.95;
        ctx.lineWidth = (5 * (1 - q) + 1.5) / sc;
        ctx.beginPath(); ctx.arc(p.x, p.y, (14 + q * 120) / sc, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, (7 + Math.sin(t * 22) * 1.5) / sc, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 2 / sc; ctx.stroke();
      if (p.who) {
        ctx.font = `700 ${14 / sc}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3 / sc; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.fillStyle = p.color;
        ctx.strokeText(p.who, p.x, p.y - 22 / sc); ctx.fillText(p.who, p.x, p.y - 22 / sc);
      }
      ctx.restore();
    });
    if (pings.length) fxBusy = true;
  }

  // ── Falak, ajtók, mérési sablonok, aurák ─────────────────────────
  let templateShape = null;   // { kind, x1, y1, x2, y2 } – átmeneti, nem kerül mentésbe
  const TEMPLATE_NAMES = { 'tpl-circle': 'Kör', 'tpl-cone': 'Kúp', 'tpl-cube': 'Kocka', 'tpl-line': 'Vonal' };

  function drawTokenAuras(scene) {
    visibleTokens(scene).forEach(token => {
      const aura = token.aura;
      if (!aura?.enabled || !(Number(aura.range) > 0)) return;
      const cx = token.x + token.w / 2;
      const cy = token.y + token.h / 2;
      const r = Number(aura.range) + Math.max(token.w, token.h) / 2;
      const scale = Math.max(0.35, camera.scale || 1);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = aura.color;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = aura.color;
      ctx.lineWidth = 1.6 / scale;
      ctx.setLineDash([8 / scale, 6 / scale]);
      ctx.stroke();
      ctx.restore();
    });
  }

  // A „Fal” eszköz a fal-típus listából (fal / ablak / egyirányú), az „Ajtó” eszköz az ajtó-típus listából (ajtó / zárt / titkos) választ
  function pickWallKind(tool) {
    const v = document.getElementById(tool === 'door' ? 'doorKindSelect' : 'wallKindSelect')?.value;
    if (tool === 'door') return ['door', 'locked', 'secret'].includes(v) ? v : 'door';
    return ['wall', 'window', 'oneway'].includes(v) ? v : 'wall';
  }

  function drawWalls(scene) {
    const showAll = state.role === 'gm' && !uiState.playerView;
    const scale = Math.max(0.35, camera.scale || 1);
    const tool = state.tool;
    const editing = tool === 'wall' || tool === 'door' || tool === 'wall-erase';
    if (!showAll) return;
    if (!Array.isArray(scene.walls)) return;
    if (!editing && !scene.walls.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    scene.walls.forEach(w => {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      if (w.kind === 'door') {
        ctx.strokeStyle = w.open ? 'rgba(74, 222, 128, 0.9)' : 'rgba(251, 146, 60, 0.95)';
        ctx.lineWidth = 6 / scale;
        ctx.setLineDash(w.open ? [4 / scale, 6 / scale] : []);
      } else if (w.kind === 'locked') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)'; ctx.lineWidth = 6 / scale; ctx.setLineDash([]);
      } else if (w.kind === 'secret') {
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)'; ctx.lineWidth = 5 / scale; ctx.setLineDash([3 / scale, 5 / scale]);
      } else if (w.kind === 'window') {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 4 / scale; ctx.setLineDash([10 / scale, 4 / scale]);
      } else if (w.kind === 'oneway') {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)'; ctx.lineWidth = 4 / scale; ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
        ctx.lineWidth = 4 / scale;
        ctx.setLineDash([]);
      }
      ctx.stroke();
      if (w.kind === 'oneway') {
        // nyilak az átjárható irányba (a vonal bal oldalára mutatnak)
        const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;          // az átjárás iránya (a blokkolt oldal ellenkezője)
        const steps = Math.max(1, Math.floor(len / (40 / scale)));
        ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 2 / scale;
        for (let i = 0; i < steps; i++) {
          const f = (i + 0.5) / steps, cx = w.x1 + dx * f, cy = w.y1 + dy * f, s = 7 / scale;
          ctx.beginPath(); ctx.moveTo(cx - nx * s - (dx / len) * s, cy - ny * s - (dy / len) * s); ctx.lineTo(cx + nx * s, cy + ny * s); ctx.lineTo(cx - nx * s + (dx / len) * s, cy - ny * s + (dy / len) * s); ctx.stroke();
        }
        ctx.restore();
      }
    });
    ctx.setLineDash([]);
    if (drag?.kind === 'wall-draw') {
      ctx.strokeStyle = drag.wallKind === 'door' ? 'rgba(251, 146, 60, 0.8)' : 'rgba(244, 114, 182, 0.7)';
      ctx.lineWidth = 4 / scale;
      ctx.setLineDash([6 / scale, 6 / scale]);
      ctx.beginPath(); ctx.moveTo(drag.x1, drag.y1); ctx.lineTo(drag.x2, drag.y2); ctx.stroke();
    }
    ctx.restore();
  }

  function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (d === 0) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  // A token középpontjának útja átvág-e zárt falon vagy zárt ajtón?
  function movementBlocked(scene, token, nx, ny) {
    if (scene.wallsBlock === false || !scene.walls?.length) return false;
    const ax = token.x + token.w / 2, ay = token.y + token.h / 2;
    const bx = nx + token.w / 2, by = ny + token.h / 2;
    if (ax === bx && ay === by) return false;
    return scene.walls.some(w => {
      if (w.kind === 'door' && w.open) return false;
      if (!segmentsCross(ax, ay, bx, by, w.x1, w.y1, w.x2, w.y2)) return false;
      if (w.kind === 'oneway') {
        // csak az „előlap" felől lehet átmenni; a hátoldal felől a fal blokkol
        const side = (w.x2 - w.x1) * (ay - w.y1) - (w.y2 - w.y1) * (ax - w.x1);
        return side > 0;
      }
      return true;
    });
  }

  function pointSegmentDistance(px, py, w) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - w.x1) * dx + (py - w.y1) * dy) / len2)) : 0;
    return Math.hypot(px - (w.x1 + t * dx), py - (w.y1 + t * dy));
  }

  function nearestWall(x, y, onlyDoors = false) {
    const limit = 14 / Math.max(0.35, camera.scale || 1);
    let best = null, bestD = limit;
    activeScene().walls.forEach(w => {
      if (onlyDoors && !['door', 'locked', 'secret'].includes(w.kind)) return;
      const d = pointSegmentDistance(x, y, w);
      if (d <= bestD) { best = w; bestD = d; }
    });
    return best;
  }

  // Érintett tokenek: a token középpontja a sablonon belül van-e (a térkép-réteg díszletei nem számítanak)
  function templateHitTokens(scene, t) {
    if (!t) return [];
    const dx = t.x2 - t.x1, dy = t.y2 - t.y1, len = Math.hypot(dx, dy);
    if (len < 2) return [];
    const grid = scene.gridSize || 70, ux = dx / len, uy = dy / len, vx = -uy, vy = ux;
    const inTemplate = tk => {
      const px = tk.x + tk.w / 2 - t.x1, py = tk.y + tk.h / 2 - t.y1;
      if (t.kind === 'tpl-circle') return Math.hypot(px, py) <= len;
      const s = px * ux + py * uy, lat = Math.abs(px * vx + py * vy);
      if (s < 0 || s > len) return false;
      return lat <= (t.kind === 'tpl-cone' ? s / 2 : t.kind === 'tpl-cube' ? len / 2 : grid / 2);
    };
    return visibleTokens(scene).filter(tk => tk.layer !== 'map').filter(inTemplate);
  }

  function drawTemplate(scene) {
    const t = templateShape;
    if (!t) return;
    const dx = t.x2 - t.x1, dy = t.y2 - t.y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const grid = scene.gridSize || 70;
    const ux = dx / len, uy = dy / len;       // irány
    const vx = -uy, vy = ux;                  // merőleges
    const scale = Math.max(0.35, camera.scale || 1);
    ctx.save();
    ctx.fillStyle = 'rgba(248, 113, 113, 0.28)';
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.95)';
    ctx.lineWidth = 2 / scale;
    ctx.beginPath();
    if (t.kind === 'tpl-circle') {
      ctx.arc(t.x1, t.y1, len, 0, Math.PI * 2);
    } else {
      const half = t.kind === 'tpl-cone' ? len / 2 : t.kind === 'tpl-cube' ? len / 2 : grid / 2;
      const px = t.x1 + ux * len, py = t.y1 + uy * len;
      if (t.kind === 'tpl-cone') {
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(px + vx * half, py + vy * half);
        ctx.lineTo(px - vx * half, py - vy * half);
      } else {
        ctx.moveTo(t.x1 + vx * half, t.y1 + vy * half);
        ctx.lineTo(px + vx * half, py + vy * half);
        ctx.lineTo(px - vx * half, py - vy * half);
        ctx.lineTo(t.x1 - vx * half, t.y1 - vy * half);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    const squares = gridDistanceCells(scene, t.x1, t.y1, t.x2, t.y2);
    const hits = templateHitTokens(scene, t);
    hits.forEach(tk => {
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3 / scale;
      ctx.beginPath(); ctx.arc(tk.x + tk.w / 2, tk.y + tk.h / 2, Math.max(tk.w, tk.h) * 0.6, 0, Math.PI * 2); ctx.stroke();
    });
    const hitNames = hits.map(tk => tk.name || 'Token');
    const text = `${TEMPLATE_NAMES[t.kind] || 'Sablon'}: ${formatDistance(scene, squares)}` + (hits.length ? ` · érintett: ${hits.length} (${hitNames.slice(0, 4).join(', ')}${hits.length > 4 ? '…' : ''})` : '');
    ctx.font = `${Math.max(13, 15 / scale)}px system-ui`;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(t.x2 + 10 / scale, t.y2 - 28 / scale, w + 16 / scale, 26 / scale);
    ctx.fillStyle = '#fecaca';
    ctx.fillText(text, t.x2 + 18 / scale, t.y2 - 9 / scale);
    ctx.restore();
  }

  function drawRuler(scene) {
    if (!ruler) return;

    if (Array.isArray(ruler.points)) {
      const points = ruler.points.map(p => ({ x: p.x, y: p.y }));
      if (ruler.active && ruler.preview) points.push({ x: ruler.preview.x, y: ruler.preview.y });
      if (!points.length) return;

      const scale = Math.max(0.35, camera.scale || 1);
      ctx.save();
      ctx.strokeStyle = '#fde68a';
      ctx.fillStyle = '#fde68a';
      ctx.lineWidth = 3 / scale;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (points.length === 1) {
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, 5 / scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();

      let totalPx = 0;
      let totalCells = 0;
      const grid = scene.gridSize || 70;
      for (let i = 0; i < points.length; i++) {
        ctx.beginPath();
        ctx.arc(points[i].x, points[i].y, 4.5 / scale, 0, Math.PI * 2);
        ctx.fill();
        if (i > 0) {
          const a = points[i - 1];
          const b = points[i];
          const segPx = Math.hypot(b.x - a.x, b.y - a.y);
          totalPx += segPx;
          const segCells = gridDistanceCells(scene, a.x, a.y, b.x, b.y);
          totalCells += segCells;
          if (points.length <= 7) {
            const segText = formatDistance(scene, segCells);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            ctx.save();
            ctx.font = `${Math.max(11, 12 / scale)}px system-ui`;
            const w = ctx.measureText(segText).width;
            ctx.fillStyle = 'rgba(0,0,0,0.68)';
            ctx.fillRect(mx + 7 / scale, my - 19 / scale, w + 12 / scale, 21 / scale);
            ctx.fillStyle = 'rgba(253,230,138,0.92)';
            ctx.fillText(segText, mx + 13 / scale, my - 4 / scale);
            ctx.restore();
          }
        }
      }

      const last = points[points.length - 1];
      const text = `Összesen: ${formatDistance(scene, totalCells)}`;
      ctx.font = `${Math.max(14, 16 / scale)}px system-ui`;
      const labelW = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(last.x + 10 / scale, last.y - 30 / scale, labelW + 18 / scale, 30 / scale);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(text, last.x + 19 / scale, last.y - 9 / scale);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.strokeStyle = '#fde68a';
    ctx.fillStyle = '#fde68a';
    ctx.lineWidth = 3 / camera.scale;
    ctx.beginPath();
    ctx.moveTo(ruler.x1, ruler.y1);
    ctx.lineTo(ruler.x2, ruler.y2);
    ctx.stroke();
    const dx = ruler.x2 - ruler.x1;
    const dy = ruler.y2 - ruler.y1;
    const px = Math.hypot(dx, dy);
    const squares = gridDistanceCells(scene, ruler.x1, ruler.y1, ruler.x2, ruler.y2);
    const text = formatDistance(scene, squares);
    ctx.font = `${Math.max(14, 16 / camera.scale)}px system-ui`;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    const mx = (ruler.x1 + ruler.x2) / 2;
    const my = (ruler.y1 + ruler.y2) / 2;
    ctx.fillRect(mx + 8, my - 24, ctx.measureText(text).width + 16, 28);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(text, mx + 16, my - 5);
    ctx.restore();
  }

  function hitToken(x, y) {
    const scene = activeScene();
    const tokens = selectableTokens(scene);
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i];
      if (x >= t.x && y >= t.y && x <= t.x + t.w && y <= t.y + t.h) return t;
    }
    return null;
  }

  function addToken(imageSrc) {
    pushHistory('Token hozzáadás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const size = scene.gridSize || 70;
    const p = snapPoint(center.x - size / 2, center.y - size / 2, { w: size, h: size });
    const token = {
      id: uid(),
      name: isCainSystem() ? `Entitás ${scene.tokens.length + 1}` : `Token ${scene.tokens.length + 1}`,
      x: p.x,
      y: p.y,
      w: size,
      h: size,
      color: isCainSystem() ? '#a100ff' : randomTokenColor(),
      imageSrc: imageSrc || null,
      hp: 10,
      maxHp: 10,
      visibleToPlayers: true,
      characterId: null,
      sheetImageSrc: '',
      sheetImageName: '',
      frameId: null,
      frameSrc: '',
      frameName: '',
      statuses: [],
      statusDurations: {},
      locked: false,
      darkvision: { enabled: false, range: 60 },
      sinPresence: { enabled: false, range: 120, level: 1 },
      notes: ''
    };
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
  }

  function wireSideSheetEvents() {
    el.sideSheetImage.addEventListener('load', () => {
      if (sideSheet.src) fitSideSheetToViewport();
    });
    el.sideSheetZoomOutBtn.addEventListener('click', () => zoomSideSheet(1 / 1.2));
    el.sideSheetZoomInBtn.addEventListener('click', () => zoomSideSheet(1.2));
    el.sideSheetZoomResetBtn.addEventListener('click', resetSideSheetToActualSize);
    el.sideSheetFitBtn.addEventListener('click', fitSideSheetToViewport);
    el.sideSheetViewport.addEventListener('wheel', evt => {
      evt.preventDefault();
      zoomSideSheet(evt.deltaY < 0 ? 1.12 : 1 / 1.12, evt.clientX, evt.clientY);
    }, { passive: false });
    el.sideSheetViewport.addEventListener('mousedown', evt => {
      if (!sideSheet.src) return;
      sideSheet.dragging = true;
      sideSheet.dragStartX = evt.clientX;
      sideSheet.dragStartY = evt.clientY;
      sideSheet.startX = sideSheet.x;
      sideSheet.startY = sideSheet.y;
      el.sideSheetViewport.classList.add('dragging');
    });
    window.addEventListener('mousemove', evt => {
      if (!sideSheet.dragging) return;
      sideSheet.x = sideSheet.startX + (evt.clientX - sideSheet.dragStartX);
      sideSheet.y = sideSheet.startY + (evt.clientY - sideSheet.dragStartY);
      updateSideSheetTransform();
    });
    window.addEventListener('mouseup', () => {
      if (!sideSheet.dragging) return;
      sideSheet.dragging = false;
      el.sideSheetViewport.classList.remove('dragging');
    });

    el.openLargeSheetBtn.addEventListener('click', () => openLargeSheetViewer());
    el.largeSheetCloseBtn.addEventListener('click', closeLargeSheetViewer);
    el.largeSheetBackdrop.addEventListener('click', closeLargeSheetViewer);
    el.largeSheetImage.addEventListener('load', () => {
      if (largeSheet.open) fitLargeSheetToViewport();
    });
    el.largeSheetZoomOutBtn.addEventListener('click', () => zoomLargeSheet(1 / 1.2));
    el.largeSheetZoomInBtn.addEventListener('click', () => zoomLargeSheet(1.2));
    el.largeSheetZoomResetBtn.addEventListener('click', resetLargeSheetToActualSize);
    el.largeSheetFitBtn.addEventListener('click', fitLargeSheetToViewport);
    el.largeSheetViewport.addEventListener('wheel', evt => {
      if (!largeSheet.open) return;
      evt.preventDefault();
      zoomLargeSheet(evt.deltaY < 0 ? 1.12 : 1 / 1.12, evt.clientX, evt.clientY);
    }, { passive: false });
    el.largeSheetViewport.addEventListener('mousedown', evt => {
      if (!largeSheet.open || !largeSheet.src) return;
      largeSheet.dragging = true;
      largeSheet.dragStartX = evt.clientX;
      largeSheet.dragStartY = evt.clientY;
      largeSheet.startX = largeSheet.x;
      largeSheet.startY = largeSheet.y;
      el.largeSheetViewport.classList.add('dragging');
    });
    window.addEventListener('mousemove', evt => {
      if (!largeSheet.dragging) return;
      largeSheet.x = largeSheet.startX + (evt.clientX - largeSheet.dragStartX);
      largeSheet.y = largeSheet.startY + (evt.clientY - largeSheet.dragStartY);
      updateLargeSheetTransform();
    });
    window.addEventListener('mouseup', () => {
      if (!largeSheet.dragging) return;
      largeSheet.dragging = false;
      el.largeSheetViewport.classList.remove('dragging');
    });
  }

  function randomTokenColor() {
    const colors = ['#7c3aed', '#2563eb', '#16a34a', '#dc2626', '#d97706', '#0891b2', '#be185d'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  // Réteg: a token a tömb végén (előre) vagy elején (hátra) rajzolódik.
  function reorderSelectedToken(toFront) {
    const scene = activeScene();
    const ids = multiSelectedTokenIds.size ? multiSelectedTokenIds : new Set(state.selectedTokenId ? [state.selectedTokenId] : []);
    if (!ids.size) return;
    pushHistory(toFront ? 'Token előre hozás' : 'Token hátra küldés');
    const picked = scene.tokens.filter(t => ids.has(t.id));
    const rest = scene.tokens.filter(t => !ids.has(t.id));
    scene.tokens = toFront ? [...rest, ...picked] : [...picked, ...rest];
    saveSoon(); renderTokens(); render();
    setStatus(toFront ? 'Token előrébb került a rétegek között.' : 'Token hátrébb került a rétegek között.');
  }

  function deleteSelectedToken() {
    const scene = activeScene();
    if (!state.selectedTokenId) return;
    pushHistory('Token törlés');
    scene.tokens = scene.tokens.filter(t => t.id !== state.selectedTokenId);
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
  }

  // Névsorszámozás: Goblin -> Goblin 2, Goblin 3 ... (a "másolat" és a meglévő sorszám levágásával)
  function uniqueTokenName(scene, rawName, onlyIfExists = false) {
    const base = String(rawName || 'Token').replace(/\s+másolat$/i, '').replace(/\s+\d+$/, '').trim() || 'Token';
    const re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s+(\\d+))?$', 'i');
    let max = 0, any = false;
    scene.tokens.forEach(t => {
      const m = re.exec(String(t.name || '').trim());
      if (m) { any = true; max = Math.max(max, m[1] ? Number(m[1]) : 1); }
    });
    if (onlyIfExists && !any) return base;
    return `${base} ${max + 1}`;
  }

  function duplicateSelectedToken() {
    const scene = activeScene();
    const t = selectedToken();
    if (!t) return;
    pushHistory('Token duplikálás');
    const copy = { ...t, id: uid(), name: uniqueTokenName(scene, t.name || 'Token'), actions: (t.actions || []).map(a => ({ ...a, id: uid() })), bars: (t.bars || []).map(b => ({ ...b, id: uid() })), attachedTo: '', deathSaves: { s: 0, f: 0 }, x: t.x + 20, y: t.y + 20, statuses: [...(t.statuses || [])], statusDurations: { ...(t.statusDurations || {}) }, darkvision: { ...(t.darkvision || {}) }, sinPresence: { ...(t.sinPresence || {}) } };
    scene.tokens.push(copy);
    state.selectedTokenId = copy.id;
    saveSoon();
    syncUi();
    render();
  }

  function addScene() {
    const name = prompt('Jelenet neve:', `Jelenet ${state.scenes.length + 1}`);
    if (!name) return;
    pushHistory('Jelenet hozzáadás');
    const scene = {
      id: uid(),
      name,
      mapSrc: null,
      gridSize: 70,
      showGrid: true,
      snapGrid: true,
      fog: [],
      tokens: [],
      transitionType: 'auto',
      mood: { preset: 'none', intensity: 35 },
      initiative: [],
      initiativeTurnIndex: 0,
      round: 1
    };
    state.scenes.push(scene);
    state.activeSceneId = scene.id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
  }

  function duplicateScene() {
    const scene = activeScene();
    if (!scene) return;
    pushHistory('Jelenet duplikálás');
    const copy = JSON.parse(JSON.stringify(scene));
    const idMap = new Map();
    copy.id = uid();
    copy.name = `${scene.name || 'Jelenet'} másolat`;
    copy.tokens = (copy.tokens || []).map(token => {
      const oldId = token.id;
      token.id = uid();
      idMap.set(oldId, token.id);
      return normalizeToken(token);
    });
    copy.initiative = (copy.initiative || []).map(item => ({ ...item, id: uid() }));
    state.scenes.push(copy);
    state.activeSceneId = copy.id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
    setStatus(`Jelenet duplikálva: ${copy.name}`);
  }

  function deleteScene() {
    if (state.scenes.length <= 1) {
      alert('Legalább egy jelenet kell.');
      return;
    }
    const scene = activeScene();
    if (!confirm(`Törlöd ezt a jelenetet?\n${scene.name}`)) return;
    pushHistory('Jelenet törlés');
    state.scenes = state.scenes.filter(s => s.id !== scene.id);
    state.activeSceneId = state.scenes[0].id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function fileToDataUrl(file, options = {}) {
    const isCompressibleImage = file?.type?.startsWith('image/') && !['image/gif', 'image/svg+xml'].includes(file.type);
    if (!isCompressibleImage) return readFileAsDataUrl(file);

    const maxDimension = options.maxDimension || 1600;
    const quality = options.quality ?? 0.84;
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          let { width, height } = img;
          const scale = Math.min(1, maxDimension / Math.max(width, height));
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const c = canvas.getContext('2d');
          c.imageSmoothingEnabled = true;
          c.imageSmoothingQuality = 'high';
          c.drawImage(img, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', quality);
          URL.revokeObjectURL(objectUrl);
          const saved = Math.max(0, file.size - dataUrl.length);
          if (scale < 1 || saved > file.size * 0.15) {
            setStatus(`Kép optimalizálva: ${file.name} · ${formatBytes(file.size)} → kb. ${formatBytes(dataUrl.length)}.`);
          }
          resolve(dataUrl);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          readFileAsDataUrl(file).then(resolve, reject);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        readFileAsDataUrl(file).then(resolve, reject);
      };
      img.src = objectUrl;
    });
  }

  function rollDice(expr) {
    const cleaned = String(expr || '').replace(/\s+/g, '').toLowerCase();
    const match = cleaned.match(/^(\d*)d(\d+)([+-]\d+)?$/);
    if (!match) throw new Error('Formátum: 1d20+5 vagy 2d6');
    const count = match[1] ? Number(match[1]) : 1;
    const sides = Number(match[2]);
    const mod = match[3] ? Number(match[3]) : 0;
    if (count < 1 || count > 100 || sides < 2 || sides > 10000) throw new Error('Túl nagy vagy hibás dobás.');
    const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
    const total = rolls.reduce((a, b) => a + b, 0) + mod;
    return { expr: cleaned, rolls, mod, total, count, sides };
  }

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

  function applySceneParticleChange() {
    const sel = document.getElementById('sceneParticlesSelect');
    const dens = document.getElementById('sceneParticlesDensity');
    if (!sel || !dens) return;
    const scene = activeScene();
    scene.particles = { type: sel.value, density: clampNumber(dens.value, 5, 100, 40) };
    normalizeSceneAtmosphere(scene);
    dens.disabled = scene.particles.type === 'none';
    saveSoon();
    render();
  }

  function renderSceneAtmosphereControls() {
    renderSceneParticleControls();    if (!el.sceneTransitionSelect || !el.sceneMoodSelect || !el.sceneMoodIntensity) return;
    const scene = activeScene();
    normalizeSceneAtmosphere(scene);
    el.sceneTransitionSelect.value = scene.transitionType || 'auto';
    el.sceneMoodSelect.value = scene.mood?.preset || 'none';
    el.sceneMoodIntensity.value = String(scene.mood?.intensity ?? 35);
  }

  function applySceneAtmosphereChange() {
    if (!el.sceneTransitionSelect || !el.sceneMoodSelect || !el.sceneMoodIntensity) return;
    const scene = activeScene();
    scene.transitionType = el.sceneTransitionSelect.value || 'auto';
    scene.mood = {
      preset: el.sceneMoodSelect.value || 'none',
      intensity: clampNumber(el.sceneMoodIntensity.value, 0, 100, 35)
    };
    normalizeSceneAtmosphere(scene);
    saveSoon();
    render();
  }

  function renderTokens() {
    const scene = activeScene();
    el.tokenList.innerHTML = '';
    scene.tokens.forEach(t => {
      const item = document.createElement('div');
      item.className = 'token-item' + (t.id === state.selectedTokenId ? ' active' : '');
      item.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><span></span>`;
      item.querySelector('strong').textContent = t.name || 'Token';
      const linkedCharacter = characterById(t.characterId);
      item.querySelector('.token-meta').textContent = `${Math.round(t.x)}, ${Math.round(t.y)} · ${t.hp ?? '-'} / ${t.maxHp ?? '-'}${linkedCharacter ? ' · ' + linkedCharacter.name : ''}`;
      item.querySelector('span').textContent = t.visibleToPlayers === false ? 'GM' : 'Látható';
      item.addEventListener('click', () => {
        state.selectedTokenId = t.id;
        if (t.characterId) state.selectedCharacterId = t.characterId;
        syncUi();
        render();
      });
      el.tokenList.appendChild(item);
    });
  }

  function renderTokenEditor() {
    const t = selectedToken();
    el.emptySelection.classList.toggle('hidden', !!t);
    el.tokenEditor.classList.toggle('hidden', !t);
    if (!t) {
      renderTokenSheetPreview(null);
      return;
    }
    el.tokName.value = t.name || '';
    el.tokHp.value = t.hp ?? '';
    el.tokMaxHp.value = t.maxHp ?? '';
    el.tokW.value = Math.round(t.w || 70);
    el.tokH.value = Math.round(t.h || 70);
    el.tokColor.value = t.color || '#7c3aed';
    fillTokenCharacterSelect(t.characterId || '');
    el.tokVisible.checked = t.visibleToPlayers !== false;
    if (el.tokLocked) el.tokLocked.checked = t.locked === true;
    if (el.tokAuraEnabled) el.tokAuraEnabled.checked = t.aura?.enabled === true;
    if (el.tokAuraRange) el.tokAuraRange.value = String(t.aura?.range ?? 60);
    if (el.tokAuraColor) el.tokAuraColor.value = t.aura?.color || '#38bdf8';
    if (el.tokTeam) el.tokTeam.value = t.team || '';
    if (el.tokDarkvisionEnabled) el.tokDarkvisionEnabled.checked = t.darkvision?.enabled === true;
    if (el.tokDarkvisionRange) el.tokDarkvisionRange.value = t.darkvision?.range ?? 60;
    if (el.tokSinPresenceEnabled) el.tokSinPresenceEnabled.checked = t.sinPresence?.enabled === true;
    if (el.tokSinPresenceRange) el.tokSinPresenceRange.value = t.sinPresence?.range ?? 120;
    if (el.tokSinPresenceLevel) el.tokSinPresenceLevel.value = String(t.sinPresence?.level ?? 1);
    el.tokNotes.value = t.notes || '';
    renderStatusPicker(t);
    renderTokenSheetPreview(t);
  }

  function renderStatusPicker(token) {
    const picker = document.getElementById('tokStatusPicker');
    if (!picker) return;
    picker.innerHTML = '';
    ensureStatusStore(token);
    const active = token.statuses;
    STATUS_EFFECTS.forEach(effect => {
      const wrap = document.createElement('div');
      wrap.className = 'status-entry';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'status-btn' + (active.includes(effect.id) ? ' active' : '');
      btn.title = `${effect.label} · ${active.includes(effect.id) ? durationLabel(token, effect.id) : 'kikapcsolva'}`;
      btn.textContent = effect.emoji;
      btn.addEventListener('click', () => {
        pushHistory(`Állapot váltás: ${effect.label}`);
        toggleTokenStatus(token, effect.id);
        saveSoon();
        renderStatusPicker(token);
        renderTokens();
        render();
      });

      const duration = document.createElement('input');
      duration.type = 'number';
      duration.min = '0';
      duration.max = '99';
      duration.placeholder = '∞';
      duration.className = 'status-duration';
      duration.title = 'Körök száma. Üres vagy 0 = manuális, nem jár le.';
      duration.disabled = !active.includes(effect.id);
      duration.value = active.includes(effect.id) && getStatusDuration(token, effect.id) > 0 ? getStatusDuration(token, effect.id) : '';
      duration.addEventListener('focus', () => pushHistory(`Állapot időtartam: ${effect.label}`));
      duration.addEventListener('input', () => {
        setStatusDuration(token, effect.id, duration.value);
        saveSoon();
        render();
      });
      duration.addEventListener('change', () => renderStatusPicker(token));

      wrap.appendChild(btn);
      wrap.appendChild(duration);
      picker.appendChild(wrap);
    });
  }

  function getTokenSheetData(token) {
    if (!token) return null;
    if (token.sheetImageSrc) {
      return {
        src: token.sheetImageSrc,
        name: token.sheetImageName || `${token.name || 'Token'} karakterlap`,
        source: 'token'
      };
    }
    const character = token.characterId ? characterById(token.characterId) : null;
    if (character && character.sheetFileSrc && (character.sheetFileType || '').startsWith('image/')) {
      return {
        src: character.sheetFileSrc,
        name: character.sheetFileName || character.name || `${token.name || 'Token'} karakterlap`,
        source: 'character'
      };
    }
    return null;
  }

  function renderTokenSheetPreview(token) {
    if (!el.tokSheetPreview) return;
    const data = getTokenSheetData(token);
    el.tokSheetPreview.innerHTML = '';
    if (el.clearTokSheetBtn) el.clearTokSheetBtn.disabled = !token || !token.sheetImageSrc;

    if (!token) {
      el.tokSheetPreview.textContent = 'Nincs kijelölve token.';
      updateSideSheetViewer(null);
      return;
    }
    if (!data) {
      el.tokSheetPreview.textContent = 'Ehhez a tokenhez még nincs saját feltöltött PNG/JPG lap.';
      updateSideSheetViewer(null);
      return;
    }

    if (data.source === 'character' && !token.sheetImageSrc) {
      const note = document.createElement('div');
      note.className = 'token-sheet-note';
      note.textContent = 'Jelenleg a hozzárendelt karakterlap képe látszik. Feltölthetsz külön, csak ehhez a tokenhez tartozó lapot is.';
      el.tokSheetPreview.appendChild(note);
    }

    const img = document.createElement('img');
    img.src = data.src;
    img.alt = data.name;
    img.title = 'A kép a lenti/jobb oldali nézőben nagyítható.';
    img.addEventListener('click', () => openLargeSheetViewer(token));
    el.tokSheetPreview.appendChild(img);

    updateSideSheetViewer(token);
  }

  async function setSelectedTokenSheet(file) {
    const token = selectedToken();
    if (!token || !file) return;
    pushHistory('Token karakterlap feltöltés');
    const url = await fileToDataUrl(file, { maxDimension: 1800, quality: 0.86 });
    token.sheetImageSrc = url;
    token.sheetImageName = file.name || 'karakterlap.png';
    saveSoon();
    renderTokenEditor();
    updateSideSheetViewer(token, true);
    setStatus('Token saját karakterlapja feltöltve.');
  }

  function clearSelectedTokenSheet() {
    const token = selectedToken();
    if (!token) return;
    pushHistory('Token karakterlap törlés');
    token.sheetImageSrc = '';
    token.sheetImageName = '';
    saveSoon();
    renderTokenEditor();
    updateSideSheetViewer(token, true);
    setStatus('Token karakterlap törölve.');
  }

  function updateSideSheetViewer(token = selectedToken(), forceReset = false) {
    if (!el.sideSheetViewport || !el.sideSheetImage || !el.sideSheetEmpty) return;
    const data = getTokenSheetData(token);

    if (!data) {
      sideSheet.tokenId = null;
      sideSheet.src = '';
      el.sideSheetImage.removeAttribute('src');
      if (el.openLargeSheetBtn) el.openLargeSheetBtn.disabled = true;
      el.sideSheetViewport.classList.add('hidden');
      el.sideSheetEmpty.classList.remove('hidden');
      el.sideSheetEmpty.textContent = token ? 'Ehhez a tokenhez nincs feltöltött PNG/JPG karakterlap.' : 'Nincs kiválasztott tokenlap.';
      updateSideSheetZoomLabel();
      return;
    }

    el.sideSheetEmpty.classList.add('hidden');
    if (el.openLargeSheetBtn) el.openLargeSheetBtn.disabled = false;
    el.sideSheetViewport.classList.remove('hidden');

    const changed = sideSheet.tokenId !== token.id || sideSheet.src !== data.src || forceReset;
    sideSheet.tokenId = token.id;
    sideSheet.src = data.src;

    if (el.sideSheetImage.src !== data.src) {
      el.sideSheetImage.src = data.src;
    }

    if (changed) {
      sideSheet.scale = 1;
      sideSheet.x = 0;
      sideSheet.y = 0;
      requestAnimationFrame(fitSideSheetToViewport);
    } else {
      updateSideSheetTransform();
      updateSideSheetZoomLabel();
    }
  }

  function fitSideSheetToViewport() {
    if (!el.sideSheetImage || !el.sideSheetViewport) return;
    const img = el.sideSheetImage;
    const rect = el.sideSheetViewport.getBoundingClientRect();

    if (img.naturalWidth && img.naturalHeight && rect.width && rect.height) {
      sideSheet.fitScale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight, 1);
      sideSheet.scale = sideSheet.fitScale;
    } else {
      sideSheet.fitScale = 1;
      sideSheet.scale = 1;
    }

    sideSheet.x = 0;
    sideSheet.y = 0;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

  function resetSideSheetToActualSize() {
    sideSheet.scale = 1;
    sideSheet.x = 0;
    sideSheet.y = 0;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

  function updateSideSheetTransform() {
    if (!el.sideSheetImage) return;
    el.sideSheetImage.style.transform = `translate(calc(-50% + ${sideSheet.x}px), calc(-50% + ${sideSheet.y}px)) scale(${sideSheet.scale})`;
  }

  function updateSideSheetZoomLabel() {
    if (el.sideSheetZoomResetBtn) {
      el.sideSheetZoomResetBtn.textContent = `${Math.round((sideSheet.scale || 1) * 100)}%`;
      el.sideSheetZoomResetBtn.title = 'Vissza 100%-ra';
    }
  }

  function zoomSideSheet(multiplier, anchorClientX = null, anchorClientY = null) {
    if (!sideSheet.src) return;

    const oldScale = sideSheet.scale || 1;
    const newScale = Math.max(0.05, Math.min(10, oldScale * multiplier));

    if (anchorClientX !== null && anchorClientY !== null && el.sideSheetViewport) {
      const rect = el.sideSheetViewport.getBoundingClientRect();
      const dx = anchorClientX - rect.left - rect.width / 2 - sideSheet.x;
      const dy = anchorClientY - rect.top - rect.height / 2 - sideSheet.y;
      const ratio = newScale / oldScale;
      sideSheet.x -= dx * (ratio - 1);
      sideSheet.y -= dy * (ratio - 1);
    }

    sideSheet.scale = newScale;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

  function openLargeSheetViewer(token = selectedToken()) {
    const data = getTokenSheetData(token);
    if (!data) {
      setStatus('Ehhez a tokenhez nincs megnyitható PNG/JPG karakterlap.');
      return;
    }

    largeSheet.open = true;
    largeSheet.src = data.src;
    largeSheet.tokenId = token ? token.id : null;
    largeSheet.scale = 1;
    largeSheet.x = 0;
    largeSheet.y = 0;
    largeSheet.dragging = false;

    el.largeSheetTitle.textContent = data.name || 'Token karakterlap';
    el.largeSheetImage.src = data.src;
    el.largeSheetWindow.classList.remove('hidden');
    el.largeSheetWindow.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(fitLargeSheetToViewport);
  }

  function closeLargeSheetViewer(evt) {
    if (evt) {
      evt.preventDefault();
      evt.stopPropagation();
    }
    largeSheet.open = false;
    largeSheet.dragging = false;
    el.largeSheetWindow.classList.add('hidden');
    el.largeSheetWindow.setAttribute('aria-hidden', 'true');
    el.largeSheetViewport.classList.remove('dragging');
  }

  function fitLargeSheetToViewport() {
    if (!el.largeSheetImage || !el.largeSheetViewport) return;
    const img = el.largeSheetImage;
    const rect = el.largeSheetViewport.getBoundingClientRect();

    if (img.naturalWidth && img.naturalHeight && rect.width && rect.height) {
      largeSheet.fitScale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight, 1);
      largeSheet.scale = largeSheet.fitScale;
    } else {
      largeSheet.fitScale = 1;
      largeSheet.scale = 1;
    }

    largeSheet.x = 0;
    largeSheet.y = 0;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function resetLargeSheetToActualSize() {
    largeSheet.scale = 1;
    largeSheet.x = 0;
    largeSheet.y = 0;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function updateLargeSheetTransform() {
    if (!el.largeSheetImage) return;
    el.largeSheetImage.style.transform = `translate(calc(-50% + ${largeSheet.x}px), calc(-50% + ${largeSheet.y}px)) scale(${largeSheet.scale})`;
  }

  function updateLargeSheetZoomLabel() {
    if (el.largeSheetZoomResetBtn) {
      el.largeSheetZoomResetBtn.textContent = `${Math.round((largeSheet.scale || 1) * 100)}%`;
      el.largeSheetZoomResetBtn.title = 'Vissza 100%-ra';
    }
  }

  function zoomLargeSheet(multiplier, anchorClientX = null, anchorClientY = null) {
    if (!largeSheet.open || !largeSheet.src) return;

    const oldScale = largeSheet.scale || 1;
    const newScale = Math.max(0.05, Math.min(12, oldScale * multiplier));

    if (anchorClientX !== null && anchorClientY !== null && el.largeSheetViewport) {
      const rect = el.largeSheetViewport.getBoundingClientRect();
      const dx = anchorClientX - rect.left - rect.width / 2 - largeSheet.x;
      const dy = anchorClientY - rect.top - rect.height / 2 - largeSheet.y;
      const ratio = newScale / oldScale;
      largeSheet.x -= dx * (ratio - 1);
      largeSheet.y -= dy * (ratio - 1);
    }

    largeSheet.scale = newScale;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function fillTokenCharacterSelect(currentId) {
    el.tokCharacter.innerHTML = '';
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Nincs hozzárendelve';
    el.tokCharacter.appendChild(empty);
    state.characters.forEach(character => {
      const option = document.createElement('option');
      option.value = character.id;
      option.textContent = character.name || 'Névtelen karakter';
      el.tokCharacter.appendChild(option);
    });
    el.tokCharacter.value = currentId || '';
  }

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

  function canvasMousePos(evt) {
    const rect = el.canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function rulerWorldPoint(w) {
    return { x: w.x, y: w.y };
  }

  function handleRulerClick(w) {
    const point = rulerWorldPoint(w);
    if (!ruler || !Array.isArray(ruler.points) || !ruler.active) {
      ruler = { points: [point], preview: point, active: true };
      setStatus('Mérés indult. Kattintással rakj új töréspontot, jobb klikk/Enter lezár, Esc töröl.');
      return;
    }
    const last = ruler.points[ruler.points.length - 1];
    if (!last || Math.hypot(last.x - point.x, last.y - point.y) > 3 / Math.max(0.35, camera.scale || 1)) {
      ruler.points.push(point);
      ruler.preview = point;
      const totalPx = ruler.points.slice(1).reduce((sum, p, i) => {
        const prev = ruler.points[i];
        return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
      }, 0);
      setStatus(`Mérés: ${formatDistance(activeScene(), ruler.points.slice(1).reduce((sum, p, i) => sum + gridDistanceCells(activeScene(), ruler.points[i].x, ruler.points[i].y, p.x, p.y), 0))} eddig.`);
    }
  }

  function finalizeRuler() {
    if (!ruler || !Array.isArray(ruler.points)) return;
    if (ruler.points.length < 2) {
      ruler = null;
      setStatus('Mérés törölve.');
      render();
      return;
    }
    ruler.active = false;
    ruler.preview = null;
    setStatus('Mérés lezárva. Esc törli, vagy Mérés eszközzel új mérés indítható.');
    render();
  }


  function onMouseDown(evt) {
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    mouse = { x: pos.x, y: pos.y, worldX: w.x, worldY: w.y };

    if (evt.button === 1 || spaceDown) {
      drag = { kind: 'pan', startX: pos.x, startY: pos.y, camX: camera.x, camY: camera.y };
      return;
    }

    if (uiState.playerView) {
      if (uiState.playerViewWindow) return;
      drag = { kind: 'pan', startX: pos.x, startY: pos.y, camX: camera.x, camY: camera.y };
      return;
    }

    const plug = toolPlugins.get(state.tool);
    if (plug) {
      const handled = plug.down ? plug.down(w, evt, pos) : true;
      if (handled !== false) { drag = { kind: 'plugin', plug }; render(); return; }
    }

    if (state.tool === 'ruler') {
      handleRulerClick(w);
      render();
      return;
    }

    if (state.tool === 'draw') {
      if (state.role !== 'gm') { setStatus('Rajzolni csak GM módban lehet.'); return; }
      pushHistory('Rajzolás');
      const stroke = { id: uid(), color: currentDrawColor(), size: currentDrawSize(), points: [{ x: w.x, y: w.y }] };
      if (state.role === 'gm' && uiState.activeLayer === 'gm') stroke.gm = true;   // GM-rétegen rajzolva: csak a GM látja
      activeScene().drawings.push(stroke); drag = { kind: 'draw', strokeId: stroke.id }; render(); return;
    }
    if (state.tool === 'draw-erase') {
      if (state.role !== 'gm') { setStatus('Rajzot csak GM módban törölhetsz.'); return; }
      pushHistory('Rajz törlése'); eraseDrawingAt(w.x, w.y); drag = { kind: 'draw-erase' }; render(); return;
    }

    if (state.tool.startsWith('tpl-')) {
      templateShape = { kind: state.tool, x1: w.x, y1: w.y, x2: w.x, y2: w.y };
      drag = { kind: 'template' };
      render();
      return;
    }

    if (state.tool === 'wall' || state.tool === 'door') {
      if (state.role !== 'gm') { setStatus('Falat csak GM módban rajzolhatsz.'); return; }
      const s = evt.altKey ? { x: w.x, y: w.y } : snapPoint(w.x, w.y);
      drag = { kind: 'wall-draw', wallKind: state.tool, x1: s.x, y1: s.y, x2: s.x, y2: s.y };
      render();
      return;
    }
    if (state.tool === 'wall-erase') {
      if (state.role !== 'gm') { setStatus('Falat csak GM módban törölhetsz.'); return; }
      const hit = nearestWall(w.x, w.y);
      if (hit) {
        pushHistory('Fal törlése');
        activeScene().walls = activeScene().walls.filter(x => x.id !== hit.id);
        saveSoon();
      }
      render();
      return;
    }

    if (state.tool === 'fog') {
      if (state.role !== 'gm') {
        setStatus('Ködöt csak GM módban szerkeszthetsz.');
        return;
      }
      pushHistory('Köd rajzolás');
      addFogAt(w.x, w.y);
      drag = { kind: 'fog' };
      render();
      return;
    }

    if (state.tool === 'fog-erase') {
      if (state.role !== 'gm') {
        setStatus('Ködöt csak GM módban szerkeszthetsz.');
        return;
      }
      pushHistory('Köd radírozás');
      eraseFogAt(w.x, w.y);
      drag = { kind: 'fog-erase' };
      render();
      return;
    }

    const token = hitToken(w.x, w.y);
    if (!token && evt.altKey) {
      sendPing(w.x, w.y);
      return;
    }
    if (!token && state.role === 'gm') {
      const door = nearestWall(w.x, w.y, true);
      if (door) {
        if (door.kind === 'locked') {
          pushHistory('Ajtó feloldása'); door.kind = 'door'; door.open = false;
          setStatus('Az ajtó feloldva. Kattints újra a kinyitáshoz.');
        } else if (door.kind === 'secret') {
          pushHistory('Titkos ajtó felfedése'); door.kind = 'door'; door.open = false;
          setStatus('A titkos ajtó felfedve (mostantól sima ajtó).');
        } else if (evt.ctrlKey && !door.open) {
          pushHistory('Ajtó zárolása'); door.kind = 'locked';
          setStatus('Az ajtó bezárva (zárolt).');
        } else {
          pushHistory(door.open ? 'Ajtó zárása' : 'Ajtó nyitása');
          door.open = !door.open;
          setStatus(door.open ? 'Ajtó kinyitva.' : 'Ajtó becsukva.');
        }
        saveSoon(); render();
        return;
      }
    }
    if (token) {
      // Shift-kattintás hozzáad/kivesz; sima kattintás egyetlen tokenre vált.
      if (evt.shiftKey) {
        if (multiSelectedTokenIds.has(token.id)) multiSelectedTokenIds.delete(token.id);
        else multiSelectedTokenIds.add(token.id);
      } else if (!multiSelectedTokenIds.has(token.id)) {
        multiSelectedTokenIds.clear();
        multiSelectedTokenIds.add(token.id);
      }
      state.selectedTokenId = token.id;
      if (token.characterId) state.selectedCharacterId = token.characterId;
      const movingTokens = activeScene().tokens.filter(t => multiSelectedTokenIds.has(t.id) && t.locked !== true);
      if (token.locked === true) setStatus(`${token.name || 'Token'} zárolva van. Jobb klikk → 🔓 oldás.`);
      if (movingTokens.length) {
        pushHistory(movingTokens.length > 1 ? 'Több token mozgatás' : 'Token mozgatás');
        drag = { kind: 'multi-token', anchorId: token.id, offsetX: w.x - token.x, offsetY: w.y - token.y,
          start: movingTokens.map(t => ({ id:t.id, x:t.x, y:t.y })) };
      }
      syncUi(); render();
    } else if (evt.shiftKey) {
      // Shift + üres terület húzása: kijelölő téglalap.
      drag = { kind:'marquee', startWorldX:w.x, startWorldY:w.y, currentWorldX:w.x, currentWorldY:w.y, additive:true };
      render();
    } else {
      multiSelectedTokenIds.clear();
      state.selectedTokenId = null;
      syncUi(); render();
    }
  }

  function onCanvasDoubleClick(evt) {
    if (uiState.playerView) return;
    { const pl = toolPlugins.get(state.tool); if (pl?.dblclick) { const pp = canvasMousePos(evt); if (pl.dblclick(screenToWorld(pp.x, pp.y), evt) !== false) { render(); return; } } }
    if (state.tool === 'ruler') {
      finalizeRuler();
      return;
    }
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    const token = hitToken(w.x, w.y);
    if (!token) {
      if (state.tool === 'select') sendPing(w.x, w.y);
      return;
    }
    state.selectedTokenId = token.id;
    if (token.characterId) state.selectedCharacterId = token.characterId;
    syncUi();
    updateSideSheetViewer(token, false);
    openLargeSheetViewer(token);
    setStatus('Token karakterlap megnyitva nagy ablakban.');
    render();
  }

  function onMouseMove(evt) {
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    mouse = { x: pos.x, y: pos.y, worldX: w.x, worldY: w.y };
    if (uiState.sharePointer && !uiState.playerViewWindow) sendPointer(w.x, w.y);
    const hoverPlug = toolPlugins.get(state.tool);
    if (hoverPlug?.hover && !drag) { hoverPlug.hover(w, evt, pos); render(); }

    if (state.tool === 'ruler' && ruler?.active && Array.isArray(ruler.points)) {
      ruler.preview = rulerWorldPoint(w);
      render();
      return;
    }

    if (!drag) return;

    if (drag.kind === 'plugin') { drag.plug.move?.(w, evt, pos); render(); return; }

    if (drag.kind === 'pan') {
      camera.x = drag.camX + (pos.x - drag.startX);
      camera.y = drag.camY + (pos.y - drag.startY);
      render();
      schedulePlayerViewCameraSync();
      return;
    }

    if (drag.kind === 'template' && templateShape) {
      templateShape.x2 = w.x; templateShape.y2 = w.y;
      render(); return;
    }
    if (drag.kind === 'wall-draw') {
      const s = evt.altKey ? { x: w.x, y: w.y } : snapPoint(w.x, w.y);
      drag.x2 = s.x; drag.y2 = s.y;
      render(); return;
    }

    if (drag.kind === 'multi-token') {
      const anchor = activeScene().tokens.find(t => t.id === drag.anchorId);
      if (!anchor) return;
      const target = snapPoint(w.x - drag.offsetX, w.y - drag.offsetY, anchor);
      const originalAnchor = drag.start.find(t => t.id === drag.anchorId);
      const dx = target.x - originalAnchor.x, dy = target.y - originalAnchor.y;
      drag.start.forEach(start => {
        const token = activeScene().tokens.find(t => t.id === start.id);
        if (!token) return;
        const p = snapPoint(start.x + dx, start.y + dy, token);
        if (!(evt.altKey && state.role === 'gm') && movementBlocked(activeScene(), token, p.x, p.y)) return;
        token.x = p.x; token.y = p.y;
      });
      if (tokenMoveHooks.length) { const info = { drag, dx, dy, tokens: drag.start.map(st => activeScene().tokens.find(tk => tk.id === st.id)).filter(Boolean) }; tokenMoveHooks.forEach(h => safeStep(h.name || 'token-mozgás', h.fn, info)); }
      render(); saveSoon(); return;
    }

    if (drag.kind === 'marquee') {
      drag.currentWorldX = w.x; drag.currentWorldY = w.y;
      render(); return;
    }

    if (drag.kind === 'ruler' && ruler) {
      ruler.x2 = w.x;
      ruler.y2 = w.y;
      render();
      return;
    }

    if (drag.kind === 'draw') {
      const stroke = activeScene().drawings.find(d => d.id === drag.strokeId);
      const last = stroke?.points?.at(-1);
      if (stroke && (!last || Math.hypot(last.x - w.x, last.y - w.y) > 1.5 / camera.scale)) stroke.points.push({ x:w.x, y:w.y });
      render(); saveSoon(); return;
    }
    if (drag.kind === 'draw-erase') { eraseDrawingAt(w.x, w.y); render(); saveSoon(); return; }

    if (drag.kind === 'fog') {
      addFogAt(w.x, w.y);
      render();
      saveSoon();
    }

    if (drag.kind === 'fog-erase') {
      eraseFogAt(w.x, w.y);
      render();
      saveSoon();
    }
  }

  function onMouseUp() {
    if (drag?.kind === 'plugin') { const pl = drag.plug; drag = null; pl.up?.(); saveSoon(); render(); return; }
    if (drag?.kind === 'wall-draw') {
      if (Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1) > 6) {
        pushHistory(drag.wallKind === 'door' ? 'Ajtó rajzolás' : 'Fal rajzolás');
        activeScene().walls.push({ id: uid(), x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, kind: pickWallKind(drag.wallKind), open: false });
      }
    }    if (drag?.kind === 'marquee') {
      const x1=Math.min(drag.startWorldX,drag.currentWorldX), x2=Math.max(drag.startWorldX,drag.currentWorldX);
      const y1=Math.min(drag.startWorldY,drag.currentWorldY), y2=Math.max(drag.startWorldY,drag.currentWorldY);
      selectableTokens(activeScene()).forEach(t => {
        const cx=t.x+t.w/2, cy=t.y+t.h/2;
        if (cx>=x1 && cx<=x2 && cy>=y1 && cy<=y2) multiSelectedTokenIds.add(t.id);
      });
      const last=[...multiSelectedTokenIds].at(-1);
      if(last) state.selectedTokenId=last;
      syncUi();
    }
    if (drag?.kind === 'multi-token' && tokenDropHooks.length) {
      const dropInfo = { tokens: drag.start.map(st => activeScene().tokens.find(tk => tk.id === st.id)).filter(Boolean), start: drag.start };
      tokenDropHooks.forEach(h => safeStep(h.name || 'token-elengedés', h.fn, dropInfo));
    }
    // Sablon letéve: a varázslat-effekt modul (spellfx.js) lejátszhatja rajta az animációt
    if (drag?.kind === 'template' && templateShape && Math.hypot(templateShape.x2 - templateShape.x1, templateShape.y2 - templateShape.y1) >= 8) {
      const sc = activeScene();
      document.dispatchEvent(new CustomEvent('feli:template-placed', { detail: {
        shape: { ...templateShape }, grid: sc.gridSize || 70, hitIds: templateHitTokens(sc, templateShape).map(tk => tk.id)
      } }));
    }
    const wasPan = drag?.kind === 'pan';
    drag = null;
    if (wasPan) publishPlayerViewCamera(true);
    saveSoon(); render();
  }

  function addFogAt(x, y) {
    const scene = activeScene();
    const r = getFogRadius();
    const last = scene.fog[scene.fog.length - 1];
    if (last && !last.e && !last.t && Math.hypot(last.x - x, last.y - y) < r * 0.32) return;
    scene.fog.push({ x, y, r });
    if (scene.fog.length > 6000) scene.fog = scene.fog.slice(-6000);
  }

  // Radír: a teljesen belefedett korábbi ecset-lenyomatokat töröljük, a többit puha felfedő lenyomat takarja el.
  function eraseFogAt(x, y) {
    const scene = activeScene();
    const eraseR = getFogRadius();
    scene.fog = scene.fog.filter(f => f.t || f.e || Math.hypot(f.x - x, f.y - y) + f.r > eraseR * 0.92);
    const hitsSomething = scene.fog.some(f => f.t || f.e || Math.hypot(f.x - x, f.y - y) < f.r + eraseR);
    if (!hitsSomething) return;
    const last = scene.fog[scene.fog.length - 1];
    if (last && last.e && !last.t && Math.hypot(last.x - x, last.y - y) < eraseR * 0.32) return;
    scene.fog.push({ x, y, r: eraseR, e: 1 });
    if (scene.fog.length > 6000) scene.fog = scene.fog.slice(-6000);
  }

  function getFogRadius() {
    const scene = activeScene();
    const sliderVal = el.fogSizeInput ? Number(el.fogSizeInput.value) : 45;
    return Math.max(20, sliderVal);
  }

  function onWheel(evt) {
    evt.preventDefault();
    if (uiState?.playerViewWindow) return;
    const pos = canvasMousePos(evt);
    const before = screenToWorld(pos.x, pos.y);
    const factor = evt.deltaY < 0 ? 1.1 : 0.9;
    camera.scale = Math.max(0.15, Math.min(4, camera.scale * factor));
    const after = screenToWorld(pos.x, pos.y);
    camera.x += (after.x - before.x) * camera.scale;
    camera.y += (after.y - before.y) * camera.scale;
    setStatus(`Zoom: ${Math.round(camera.scale * 100)}%`);
    render();
    publishPlayerViewCamera(true);
  }

  function safeFilename(text) {
    return String(text || 'kampany')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'kampany';
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportState() {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(state, `felis-cauldron-${safeFilename(getCurrentCampaign()?.name || 'kampany')}-${date}.json`);
  }

  function backupState() {
    const date = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    downloadJson(state, `felis-cauldron-backup-${date}.json`);
    setStatus('Biztonsági mentés letöltve JSON fájlba.');
  }

  function sanitizePlayerState() {
    const publicCharacters = state.characters.filter(c => c.publicToPlayers).map(c => ({
      ...c,
      notes: c.notes || '',
      journalNotes: '',
      cain: c.cain ? { ...c.cain, notes: '' } : c.cain
    }));
    const publicCharacterIds = new Set(publicCharacters.map(c => c.id));
    const cleanScenes = state.scenes.map(scene => ({
      ...scene,
      fog: Array.isArray(scene.fog) ? scene.fog : [],
      walls: [],
      // A zónák (és a „csak GM” üzenetük) a játékos nézetben nem jelennek meg, ne is kerüljenek át.
      zones: [],
      // A GM-réteg (tokenek, rajzok, alakzatok, feliratok) nem kerül át a játékosokhoz.
      drawings: (Array.isArray(scene.drawings) ? scene.drawings : []).filter(d => !d.gm),
      shapes: (Array.isArray(scene.shapes) ? scene.shapes : []).filter(s => !s.gm),
      tokens: scene.tokens.filter(t => t.visibleToPlayers !== false && t.layer !== 'gm').map(t => ({
        ...t,
        visibleToPlayers: true,
        notes: '',
        characterId: publicCharacterIds.has(t.characterId) ? t.characterId : null,
        // A béta karakterlap csak akkor megy át, ha a GM a játékosoknak láthatóra állította.
        betaSheet: t.betaSheet && t.betaSheet.publicToPlayers ? t.betaSheet : null
      })),
      initiative: scene.initiative.map(i => ({ ...i })),
      initiativeTurnIndex: scene.initiativeTurnIndex || 0,
      round: scene.round || 1
    }));
    return {
      ...state,
      username: 'Player View',
      role: 'player',
      selectedTokenId: null,
      selectedCharacterId: null,
      characters: publicCharacters,
      tokenLibrary: [],
      // GM-only adatok: session jegyzet és az asset könyvtár (még fel nem fedett térképek, propok).
      sessionNotes: '',
      assetLibrary: [],
      handouts: (Array.isArray(state.handouts) ? state.handouts : []).filter(h => h && h.shared).map(h => ({ ...h })),
      // Boltok: csak a megosztottak, GM-jegyzet és rejtett tárgyak nélkül (shop.js).
      shops: (Array.isArray(state.shops) ? state.shops : []).filter(s => s && s.shared).map(s => ({
        ...s,
        gmNote: '',
        items: (Array.isArray(s.items) ? s.items : []).filter(it => it && !it.hidden).map(it => ({ ...it }))
      })),
      encounters: [],
      scenes: cleanScenes,
      combatLog: [],
      // Partikincstár csak megosztva (kampany.js), órák csak a láthatók
      party: state.party && state.party.shared ? { shared: true, coins: { ...(state.party.coins || {}) }, items: (Array.isArray(state.party.items) ? state.party.items : []).map(it => ({ name: it.name, qty: it.qty })) } : null,
      clocks: (Array.isArray(state.clocks) ? state.clocks : []).filter(c => c && c.visible).map(c => ({ ...c })),
      // Frakciók: csak a láthatók, jegyzet és napló nélkül (kampany.js)
      factions: (Array.isArray(state.factions) ? state.factions : []).filter(f => f && f.visible).map(f => ({ id: f.id, name: f.name, rep: f.rep, color: f.color, icon: f.icon })),
      cain: state.cain ? { talismans: (state.cain.talismans || []).filter(t => t.visible !== false), hunt: state.cain.hunt ? { active: !!state.cain.hunt.active, phase: state.cain.hunt.phase || '' } : null } : null,
      inbox: [],
      difficultyCfg: null,
      chat: state.chat.filter(msg => !msg.gmOnly).slice(-80).map(msg => ({ ...msg }))
    };
  }

  function getPlayerViewStatePayload() {
    return {
      type: PLAYER_VIEW_STATE_MESSAGE,
      activeCampaignId: currentCampaignId || localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || '',
      campaignName: getCurrentCampaign()?.name || '',
      sentAt: Date.now(),
      state: sanitizePlayerState()
    };
  }

  function postToPlayerViewWindow(message) {
    if (uiState?.playerViewWindow) return false;
    if (!playerViewWindowRef || playerViewWindowRef.closed) return false;
    try {
      playerViewWindowRef.postMessage(message, '*');
      return true;
    } catch (err) {
      return false;
    }
  }

  function publishPlayerViewState(force = false) {
    if (uiState?.playerViewWindow) return;
    let payload;
    let serialized;
    let comparableSerialized;
    try {
      payload = getPlayerViewStatePayload();
      serialized = JSON.stringify(payload, media.replacer);
      // A sentAt minden hívásnál változik, ezért az összehasonlításból kivesszük.
      // Így csak valódi kampány/token változásnál küldünk új player állapotot.
      comparableSerialized = JSON.stringify({
        ...payload,
        sentAt: 0
      }, media.replacer);
    } catch (err) {
      return;
    }
    if (!force && comparableSerialized === lastPlayerViewStateSnapshot) return;
    lastPlayerViewStateSnapshot = comparableSerialized;
    try {
      localStorage.setItem(PLAYER_VIEW_STATE_KEY, serialized);
    } catch (err) {
      // Nagy, képekkel teli kampányoknál a localStorage betelhet. A postMessage ilyenkor is átviszi az élő állapotot.
    }
    postToPlayerViewWindow({ type: PLAYER_VIEW_STATE_MESSAGE, payload });
  }

  function schedulePlayerViewStateSync(force = false) {
    if (uiState?.playerViewWindow) return;
    // Ha nincs megnyitva külön player ablak, nincs mit élőben pumpálni.
    // Megnyitáskor az openPlayerViewWindow úgyis küld egy teljes force állapotot.
    if (!playerViewWindowRef || playerViewWindowRef.closed) return;

    if (force) {
      clearTimeout(playerViewStateSyncTimer);
      playerViewStateSyncTimer = null;
      publishPlayerViewState(true);
      return;
    }

    if (playerViewStateSyncTimer) return;
    playerViewStateSyncTimer = setTimeout(() => {
      playerViewStateSyncTimer = null;
      publishPlayerViewState(false);
    }, 45);
  }

  function applyPlayerViewStatePayload(raw, renderNow = true) {
    if (!uiState?.playerViewWindow || !raw) return false;
    let payload;
    try { payload = typeof raw === 'string' ? JSON.parse(raw) : raw; }
    catch (err) { return false; }

    if (payload?.type === PLAYER_VIEW_STATE_MESSAGE && payload.payload) payload = payload.payload;
    const incomingState = payload?.state && Array.isArray(payload.state.scenes) ? payload.state : payload;
    if (!incomingState || !Array.isArray(incomingState.scenes)) return false;

    try {
      state = migrate(incomingState);
      hydrateCurrentState();
      currentCampaignId = payload?.activeCampaignId || localStorage.getItem(ACTIVE_CAMPAIGN_KEY) || currentCampaignId || null;
      prepareStateForPlayerWindow();
      imageCache.clear();
      applyStoredPlayerViewCamera(false);
      if (renderNow) {
        syncUi();
        render();
      }
      return true;
    } catch (err) {
      console.warn('Player live state sync hiba:', err);
      return false;
    }
  }

  function applyStoredPlayerViewState(renderNow = true) {
    if (!uiState?.playerViewWindow) return false;
    try {
      return applyPlayerViewStatePayload(localStorage.getItem(PLAYER_VIEW_STATE_KEY), renderNow);
    } catch (err) {
      return false;
    }
  }

  function exportPlayerState() {
    const date = new Date().toISOString().slice(0, 10);
    downloadJson(sanitizePlayerState(), `felis-cauldron-player-view-${date}.json`);
    setStatus('Player export elkészült: csak a látható tokenek és publikus lapok kerültek bele.');
  }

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


  // ── Asset könyvtár ─────────────────────────────────────────────
  function createAsset(type, src, name) {
    pushHistory(type === 'map' ? 'Map asset hozzáadás' : 'Prop asset hozzáadás');
    const asset = normalizeAsset({
      id: uid(),
      type,
      src,
      name: name || (type === 'map' ? `Map ${state.assetLibrary.length + 1}` : `Prop ${state.assetLibrary.length + 1}`),
      createdAt: Date.now()
    }, state.assetLibrary.length);
    state.assetLibrary.push(asset);
    saveSoon();
    renderAssetLibrary();
    setStatus(`${asset.name} asset könyvtárba mentve.`);
  }

  function deleteAsset(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId);
    if (!asset) return;
    if (!confirm(`Törlöd ezt az assetet?\n${asset.name}`)) return;
    pushHistory('Asset törlés');
    state.assetLibrary = state.assetLibrary.filter(a => a.id !== assetId);
    saveSoon();
    renderAssetLibrary();
  }

  function applyAssetMap(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId && a.type === 'map');
    if (!asset || !asset.src) return;
    pushHistory('Asset map alkalmazás');
    activeScene().mapSrc = asset.src;
    saveSoon();
    render();
    setStatus(`Map betöltve az aktív jelenetre: ${asset.name}`);
  }

  function spawnAssetProp(assetId) {
    const asset = state.assetLibrary.find(a => a.id === assetId && a.type === 'prop');
    if (!asset || !asset.src) return;
    pushHistory('Asset prop bedobás');
    const scene = activeScene();
    const grid = scene.gridSize || 70;
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const p = snapPoint(center.x - grid / 2, center.y - grid / 2, { w: grid, h: grid });
    const token = normalizeToken({
      id: uid(), name: asset.name || 'Prop', x: p.x, y: p.y, w: grid, h: grid,
      color: asset.color || '#7c3aed', imageSrc: asset.src, hp: null, maxHp: null,
      visibleToPlayers: true, characterId: null, sheetImageSrc: '', sheetImageName: '',
      statuses: [], statusDurations: {}, locked: true, notes: 'Asset prop'
    });
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
    setStatus(`Prop bedobva zárolva: ${asset.name}`);
  }

  function renderAssetLibrary() {
    if (!el.assetLibraryList) return;
    el.assetLibraryList.innerHTML = '';
    if (!state.assetLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Még nincs asset. Tölts fel mapet vagy propot.';
      el.assetLibraryList.appendChild(empty);
      return;
    }
    state.assetLibrary.slice().reverse().forEach(asset => {
      const item = document.createElement('div');
      item.className = `asset-item ${asset.type}`;
      const thumb = document.createElement('div');
      thumb.className = 'library-thumb asset-thumb';
      if (asset.src) { const img = document.createElement('img'); img.src = asset.src; img.alt = asset.name; thumb.appendChild(img); }
      else thumb.textContent = asset.type === 'map' ? '🗺️' : '📦';
      const info = document.createElement('div');
      info.className = 'library-info';
      info.innerHTML = `<strong></strong><div class="token-meta">${asset.type === 'map' ? 'Map' : 'Prop'} · ${formatCampaignDate(asset.createdAt)}</div>`;
      info.querySelector('strong').textContent = asset.name || 'Asset';
      const actions = document.createElement('div');
      actions.className = 'asset-actions';
      const useBtn = document.createElement('button');
      useBtn.className = 'ghost';
      useBtn.textContent = asset.type === 'map' ? 'Map' : 'Bedob';
      useBtn.addEventListener('click', e => { e.stopPropagation(); asset.type === 'map' ? applyAssetMap(asset.id) : spawnAssetProp(asset.id); });
      const delBtn = document.createElement('button');
      delBtn.className = 'ghost danger';
      delBtn.textContent = '×';
      delBtn.title = 'Asset törlése';
      delBtn.addEventListener('click', e => { e.stopPropagation(); deleteAsset(asset.id); });
      actions.append(useBtn, delBtn);
      item.append(thumb, info, actions);
      item.addEventListener('dblclick', () => asset.type === 'map' ? applyAssetMap(asset.id) : spawnAssetProp(asset.id));
      el.assetLibraryList.appendChild(item);
    });
  }

  function renderSessionNotes() {
    if (!el.sessionNotes) return;
    if (document.activeElement !== el.sessionNotes) el.sessionNotes.value = state.sessionNotes || '';
  }

  function characterJournalCharacter() {
    const chars = visibleCharacters();
    if (!chars.length) return null;
    if (!selectedJournalCharacterId || !chars.some(c => c.id === selectedJournalCharacterId)) {
      selectedJournalCharacterId = state.selectedCharacterId && chars.some(c => c.id === state.selectedCharacterId) ? state.selectedCharacterId : chars[0].id;
    }
    return chars.find(c => c.id === selectedJournalCharacterId) || chars[0];
  }

  function renderCharacterJournal() {
    if (!el.characterJournalSelect || !el.characterJournalNotes || !el.toggleCharacterJournalBtn) return;
    const chars = visibleCharacters();
    const active = characterJournalCharacter();
    const isOpen = el.characterJournalEditor && !el.characterJournalEditor.classList.contains('hidden');

    el.characterJournalSelect.innerHTML = '';
    chars.forEach(character => {
      const option = document.createElement('option');
      option.value = character.id;
      option.textContent = character.name || 'Névtelen karakter';
      el.characterJournalSelect.appendChild(option);
    });
    el.characterJournalSelect.disabled = !chars.length;
    el.toggleCharacterJournalBtn.disabled = !chars.length;

    if (!chars.length) {
      el.toggleCharacterJournalBtn.textContent = '👥 Karakter notes';
      if (el.characterJournalTitle) el.characterJournalTitle.textContent = 'Nincs karakter';
      if (document.activeElement !== el.characterJournalNotes) el.characterJournalNotes.value = '';
      el.characterJournalNotes.disabled = true;
      return;
    }

    el.characterJournalSelect.value = active?.id || '';
    const title = active?.name || 'Karakter jegyzet';
    el.toggleCharacterJournalBtn.textContent = isOpen ? `📓 Notes: ${title}` : '👥 Karakter notes';
    if (el.characterJournalTitle) el.characterJournalTitle.textContent = `📓 ${title}`;
    if (document.activeElement !== el.characterJournalNotes) el.characterJournalNotes.value = active?.journalNotes || '';
    el.characterJournalNotes.disabled = state.role !== 'gm';
  }

  function openCharacterJournal(characterId = null) {
    const chars = visibleCharacters();
    if (!chars.length || !el.characterJournalEditor) return;
    selectedJournalCharacterId = characterId || state.selectedCharacterId || selectedJournalCharacterId || chars[0].id;
    el.characterJournalEditor.classList.remove('hidden');
    renderCharacterJournal();
    if (el.characterJournalNotes) el.characterJournalNotes.focus();
  }

  function closeCharacterJournal() {
    if (!el.characterJournalEditor) return;
    el.characterJournalEditor.classList.add('hidden');
    renderCharacterJournal();
  }

  function applyCharacterJournalChange() {
    const character = characterJournalCharacter();
    if (!character || state.role !== 'gm' || !el.characterJournalNotes) return;
    character.journalNotes = el.characterJournalNotes.value;
    saveSoon();
  }

  // ── Token keret könyvtár ───────────────────────────────────────
  function createTokenFrame(src, name = '') {
    if (!src) return;
    pushHistory('Token keret hozzáadás');
    const frame = normalizeTokenFrame({ id: uid(), name: name || `Keret ${state.tokenFrameLibrary.length + 1}`, src, createdAt: Date.now() }, state.tokenFrameLibrary.length);
    state.tokenFrameLibrary.push(frame);
    saveSoon();
    renderFrameLibrary();
    setStatus(`Keret feltöltve: ${frame.name}`);
  }

  function frameById(frameId) {
    return state.tokenFrameLibrary.find(frame => frame.id === frameId) || null;
  }

  function applyFrameToToken(tokenId, frameId) {
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;
    pushHistory('Token keret módosítás');
    const frame = frameById(frameId);
    if (!frame) {
      token.frameId = null;
      token.frameSrc = '';
      token.frameName = '';
      setStatus(`${token.name || 'Token'} kerete levéve.`);
    } else {
      token.frameId = frame.id;
      token.frameSrc = frame.src || '';
      token.frameName = frame.name || 'Keret';
      setStatus(`${token.name || 'Token'} kerete: ${token.frameName}.`);
    }
    saveSoon();
    syncUi();
    render();
  }

  function deleteTokenFrame(frameId) {
    const frame = frameById(frameId);
    if (!frame) return;
    if (!confirm(`Törlöd ezt a token keretet?\n${frame.name}`)) return;
    pushHistory('Token keret törlés');
    state.tokenFrameLibrary = state.tokenFrameLibrary.filter(item => item.id !== frameId);
    state.scenes.forEach(scene => {
      (scene.tokens || []).forEach(token => {
        if (token.frameId === frameId) {
          token.frameId = null;
          token.frameSrc = '';
          token.frameName = '';
        }
      });
    });
    state.tokenLibrary.forEach(entry => {
      if (entry.frameId === frameId) {
        entry.frameId = null;
        entry.frameSrc = '';
        entry.frameName = '';
      }
    });
    saveSoon();
    renderFrameLibrary();
    renderLibrary();
    render();
    setStatus(`Keret törölve: ${frame.name}`);
  }

  function renderFrameLibrary() {
    if (!el.frameLibraryList) return;
    el.frameLibraryList.innerHTML = '';
    if (!state.tokenFrameLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs még keret. Tölts fel egy átlátszó PNG-t.';
      el.frameLibraryList.appendChild(empty);
      return;
    }
    const token = selectedToken();
    state.tokenFrameLibrary.forEach(frame => {
      const item = document.createElement('div');
      item.className = 'frame-item' + (token?.frameId === frame.id ? ' active' : '');

      const thumb = document.createElement('div');
      thumb.className = 'library-thumb frame-thumb';
      if (frame.src) {
        const img = document.createElement('img');
        img.src = frame.src;
        img.alt = frame.name;
        thumb.appendChild(img);
      } else {
        thumb.textContent = '□';
      }

      const info = document.createElement('div');
      info.className = 'library-info';
      const nameEl = document.createElement('strong');
      nameEl.textContent = frame.name || 'Keret';
      const meta = document.createElement('div');
      meta.className = 'token-meta';
      meta.textContent = token ? (token.frameId === frame.id ? 'Kijelölt tokenen aktív' : 'Kattintás: kijelölt tokenre rakás') : 'Quick menüből is választható';
      info.appendChild(nameEl);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'asset-actions';
      const applyBtn = document.createElement('button');
      applyBtn.className = 'ghost';
      applyBtn.textContent = '🖼';
      applyBtn.title = 'Keret rá a kijelölt tokenre';
      applyBtn.disabled = !token;
      applyBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (token) applyFrameToToken(token.id, frame.id);
      });
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'danger ghost';
      deleteBtn.textContent = '×';
      deleteBtn.title = 'Keret törlése';
      deleteBtn.addEventListener('click', e => {
        e.stopPropagation();
        deleteTokenFrame(frame.id);
      });
      actions.appendChild(applyBtn);
      actions.appendChild(deleteBtn);

      item.appendChild(thumb);
      item.appendChild(info);
      item.appendChild(actions);
      item.addEventListener('click', () => {
        const current = selectedToken();
        if (current) applyFrameToToken(current.id, frame.id);
        else setStatus('Jelölj ki egy tokent, vagy jobb klikk → Keret.');
      });
      el.frameLibraryList.appendChild(item);
    });
  }

  function openFramePopup(screenX, screenY, tokenId) {
    const popup = document.getElementById('framePopup');
    if (!popup) return;
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;
    popup.innerHTML = '';
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top = (screenY / uiZoom() - 20) + 'px';

    const title = document.createElement('div');
    title.className = 'frame-popup-title';
    title.textContent = '🖼 Token keret';
    popup.appendChild(title);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'ghost frame-choice' + (!token.frameSrc ? ' active' : '');
    clearBtn.textContent = 'Keret nélkül';
    clearBtn.addEventListener('click', e => {
      e.stopPropagation();
      applyFrameToToken(tokenId, null);
      closeFramePopup();
    });
    popup.appendChild(clearBtn);

    if (!state.tokenFrameLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Még nincs keret feltöltve a bal oldali könyvtárban.';
      popup.appendChild(empty);
    } else {
      state.tokenFrameLibrary.forEach(frame => {
        const btn = document.createElement('button');
        btn.className = 'frame-choice' + (token.frameId === frame.id ? ' active' : '');
        btn.innerHTML = `<span class="frame-choice-thumb"></span><span></span>`;
        const thumb = btn.querySelector('.frame-choice-thumb');
        if (frame.src) {
          const img = document.createElement('img');
          img.src = frame.src;
          img.alt = '';
          thumb.appendChild(img);
        } else {
          thumb.textContent = '□';
        }
        btn.querySelector('span:last-child').textContent = frame.name || 'Keret';
        btn.addEventListener('click', e => {
          e.stopPropagation();
          applyFrameToToken(tokenId, frame.id);
          closeFramePopup();
        });
        popup.appendChild(btn);
      });
    }

    popup.classList.add('visible');
    setTimeout(() => document.addEventListener('click', closeFramePopupOnOutside, { once: true }), 0);
  }

  function closeFramePopupOnOutside() {
    closeFramePopup();
  }

  function closeFramePopup() {
    const popup = document.getElementById('framePopup');
    if (popup) popup.classList.remove('visible');
    document.removeEventListener('click', closeFramePopupOnOutside);
  }


  // ── Token könyvtár ──────────────────────────────────────────────
  let selectedLibraryId = null;

  function selectedLibraryEntry() {
    return state.tokenLibrary.find(e => e.id === selectedLibraryId) || null;
  }

  function createLibraryEntry(imageSrc) {
    pushHistory('Könyvtár elem létrehozás');
    const entry = normalizeLibraryEntry({ id: uid(), imageSrc: imageSrc || null });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
  }

  // NPC-generátorból érkező bejegyzés (npc-generator.html → tools.js → api.addLibraryNpc)
  function addLibraryNpc(data = {}) {
    pushHistory('NPC a token könyvtárba');
    const entry = normalizeLibraryEntry({
      id: uid(),
      name: String(data.name || 'NPC').trim().slice(0, 80) || 'NPC',
      notes: String(data.notes || '').slice(0, 4000),
      color: /^#[0-9a-f]{6}$/i.test(String(data.color || '')) ? data.color : undefined,
      folder: String(data.folder || 'NPC-k'),
      tags: Array.isArray(data.tags) ? data.tags : []
    });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
    return entry.id;
  }

  // Token-készítőből érkező kész token (token-keszito.html → tools.js → api.addLibraryToken): kép + név + méret
  function addLibraryToken(data = {}) {
    const src = String(data.imageSrc || '');
    if (!/^data:image\/(png|webp|jpeg);base64,/i.test(src)) throw new Error('bad-image');
    pushHistory('Token a könyvtárba');
    const cells = [1, 2, 3, 4].includes(Number(data.cells)) ? Number(data.cells) : 1;
    const side = 70 * cells;
    const entry = normalizeLibraryEntry({
      id: uid(),
      name: String(data.name || 'Token').trim().slice(0, 80) || 'Token',
      imageSrc: src,
      w: side, h: side,
      color: /^#[0-9a-f]{6}$/i.test(String(data.color || '')) ? data.color : undefined,
      notes: String(data.notes || '').slice(0, 4000),
      folder: String(data.folder || 'Tokenek'),
      tags: Array.isArray(data.tags) ? data.tags : []
    });
    state.tokenLibrary.push(entry);
    selectedLibraryId = entry.id;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
    return entry.id;
  }

  // Szörny a könyvből (konyvek.html → tools.js → api.addMonster): a token könyvtárba, vagy rögtön a jelenetre
  function addMonster(m = {}, opt = {}) {
    const image = s => /^data:image\/(png|webp|jpeg);base64,/i.test(String(s || '')) ? String(s) : '';
    const scene = activeScene();
    const grid = scene.gridSize || 70;
    const cells = clampNumber(m.cells, 1, 4, 1);
    const name = String(m.name || 'Szörny').trim().slice(0, 80) || 'Szörny';
    const hp = clampNumber(m.hp, 1, 99999, 10);
    const base = normalizeLibraryEntry({
      id: uid(), name, imageSrc: image(m.imageSrc) || null, hp, maxHp: hp, ac: m.ac === '' || m.ac == null ? '' : clampNumber(m.ac, 0, 99, 10),
      w: (opt.mode === 'library' ? 70 : grid) * cells, h: (opt.mode === 'library' ? 70 : grid) * cells,
      color: '#8f2d2d', notes: String(m.notes || '').slice(0, 8000), folder: 'Szörnyek', tags: Array.isArray(m.tags) ? m.tags : [],
      initiativeBonus: clampNumber(m.init, -10, 30, 0), cr: String(m.cr || ''), actions: m.actions,
      sheetImageSrc: image(m.sheetImageSrc), sheetImageName: image(m.sheetImageSrc) ? name : ''
    });
    if (opt.mode === 'library') {
      pushHistory('Szörny a könyvtárba');
      state.tokenLibrary.push(base);
      selectedLibraryId = base.id;
      saveSoon(); renderLibrary(); renderLibraryEditor();
      return { count: 1 };
    }
    pushHistory('Szörny a könyvből');
    const count = clampNumber(opt.count, 1, 20, 1);
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const cols = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) {
      const p = snapPoint(center.x + (i % cols - cols / 2) * base.w, center.y + (Math.floor(i / cols) - cols / 2) * base.h, base);
      // HP: az átlag, vagy tokenenként kidobva a könyv képletéből
      let own = hp;
      if (opt.rollHp && m.hpFormula) { try { own = Math.max(1, rollDice(m.hpFormula).total); } catch (err) { own = hp; } }
      const token = normalizeToken({
        id: uid(), name: uniqueTokenName(scene, name, count === 1), x: p.x, y: p.y, w: base.w, h: base.h, color: base.color, imageSrc: base.imageSrc,
        hp: own, maxHp: own, visibleToPlayers: opt.hidden !== true, team: 'enemy', characterId: null, cr: base.cr, notes: base.notes,
        sheetImageSrc: base.sheetImageSrc, sheetImageName: base.sheetImageName, actions: base.actions.map(a => ({ ...a, id: uid() })), statuses: [], statusDurations: {}
      });
      scene.tokens.push(token);
      state.selectedTokenId = token.id;
      if (opt.initiative) scene.initiative.push({ id: uid(), name: token.name, value: Math.floor(Math.random() * 20) + 1 + base.initiativeBonus });
    }
    if (opt.initiative) {
      // a soron lévő a helyén marad, ha már folyik a harc
      const cur = scene.initiative[scene.initiativeTurnIndex];
      scene.initiative.sort((a, b) => b.value - a.value);
      scene.initiativeTurnIndex = Math.max(0, scene.initiative.indexOf(cur));
    }
    saveSoon(); syncUi(); render();
    setStatus(`"${name}" a könyvből: ${count} token a jeleneten.`);
    return { count };
  }

  function deleteLibraryEntry() {
    if (!selectedLibraryId) return;
    if (!confirm('Törlöd ezt a könyvtár bejegyzést?')) return;
    pushHistory('Könyvtár elem törlés');
    state.tokenLibrary = state.tokenLibrary.filter(e => e.id !== selectedLibraryId);
    selectedLibraryId = null;
    saveSoon();
    renderLibrary();
    renderLibraryEditor();
  }

  function spawnLibraryEntryToScene(entryId) {
    const entry = state.tokenLibrary.find(e => e.id === entryId);
    if (!entry) return;
    pushHistory('Könyvtár token bedobás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const p = snapPoint(center.x - entry.w / 2, center.y - entry.h / 2, entry);
    const token = {
      id: uid(),
      name: uniqueTokenName(scene, entry.name, true),
      x: p.x,
      y: p.y,
      w: entry.w,
      h: entry.h,
      color: entry.color,
      imageSrc: entry.imageSrc || null,
      hp: entry.hp,
      maxHp: entry.maxHp,
      visibleToPlayers: true,
      characterId: null,
      sheetImageSrc: '',
      sheetImageName: '',
      frameId: entry.frameId || null,
      frameSrc: entry.frameSrc || '',
      frameName: entry.frameName || '',
      statuses: [...(entry.statuses || [])],
      statusDurations: {},
      cr: entry.cr || '',
      actions: (entry.actions || []).map(a => ({ ...a, id: uid() })),
      notes: entry.notes || ''
    };
    if (entry.sheetImageSrc) { token.sheetImageSrc = entry.sheetImageSrc; token.sheetImageName = entry.sheetImageName || ''; }
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
    setStatus(`"${entry.name}" bedobva a jelenetre.`);
  }

  function renderLibrary() {
    if (!el.libraryList) return;
    el.libraryList.innerHTML = '';
    if (!state.tokenLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs még könyvtár bejegyzés.';
      el.libraryList.appendChild(empty);
      return;
    }
    const libQuery = (document.getElementById('librarySearch')?.value || '').trim().toLowerCase();
    const libFolder = document.getElementById('libraryFolderFilter')?.value || '';
    const libShown = state.tokenLibrary.filter(entry => {
      if (libFolder === '__none' && entry.folder) return false;
      if (libFolder && libFolder !== '__none' && entry.folder !== libFolder) return false;
      if (!libQuery) return true;
      return [entry.name, entry.folder, ...(entry.tags || [])].some(v => String(v || '').toLowerCase().includes(libQuery));
    });
    if (!libShown.length) {
      const none = document.createElement('div');
      none.className = 'empty';
      none.textContent = 'Nincs a szűrésnek megfelelő bejegyzés.';
      el.libraryList.appendChild(none);
    }
    libShown.forEach(entry => {
      const item = document.createElement('div');
      item.className = 'library-item' + (entry.id === selectedLibraryId ? ' active' : '');

      // thumbnail
      const thumb = document.createElement('div');
      thumb.className = 'library-thumb';
      if (entry.imageSrc) {
        const img = document.createElement('img');
        img.src = entry.imageSrc;
        img.alt = entry.name;
        thumb.appendChild(img);
      } else {
        thumb.style.background = entry.color || '#7c3aed';
        thumb.textContent = (entry.name || '?')[0].toUpperCase();
      }

      const info = document.createElement('div');
      info.className = 'library-info';
      const nameEl = document.createElement('strong');
      nameEl.textContent = entry.name || 'NPC';
      const meta = document.createElement('div');
      meta.className = 'token-meta';
      const acText = entry.ac !== '' ? ` · AC ${entry.ac}` : '';
      const frameText = entry.frameSrc ? ` · 🖼 ${entry.frameName || 'keret'}` : '';
      meta.textContent = `HP ${entry.hp}/${entry.maxHp}${acText}${frameText}`;
      info.appendChild(nameEl);
      info.appendChild(meta);

      const spawnBtn = document.createElement('button');
      spawnBtn.className = 'ghost';
      spawnBtn.title = 'Bedobás az aktív jelenetre';
      spawnBtn.textContent = '▶';
      spawnBtn.addEventListener('click', e => {
        e.stopPropagation();
        spawnLibraryEntryToScene(entry.id);
      });

      item.appendChild(thumb);
      item.appendChild(info);
      item.appendChild(spawnBtn);
      item.addEventListener('click', () => {
        selectedLibraryId = entry.id;
        renderLibrary();
        renderLibraryEditor();
      });
      item.addEventListener('dblclick', () => spawnLibraryEntryToScene(entry.id));
      el.libraryList.appendChild(item);
    });
  }

  function renderLibraryEditor() {
    if (!el.libraryEditor) return;
    const entry = selectedLibraryEntry();
    el.libraryEditor.classList.toggle('hidden', !entry);
    if (!el.deleteLibraryEntryBtn || !el.spawnLibraryEntryBtn) return;
    el.deleteLibraryEntryBtn.disabled = !entry;
    el.spawnLibraryEntryBtn.disabled = !entry;
    if (!entry) return;
    el.libName.value = entry.name || '';
    el.libHp.value = entry.hp ?? '';
    el.libMaxHp.value = entry.maxHp ?? '';
    el.libAc.value = entry.ac ?? '';
    el.libW.value = entry.w || 70;
    el.libH.value = entry.h || 70;
    el.libColor.value = entry.color || '#7c3aed';
    el.libNotes.value = entry.notes || '';
  }

  function applyLibraryEditorChange() {
    const entry = selectedLibraryEntry();
    if (!entry) return;
    entry.name = el.libName.value.trim() || 'NPC';
    entry.hp = el.libHp.value === '' ? 10 : Number(el.libHp.value);
    entry.maxHp = el.libMaxHp.value === '' ? 10 : Number(el.libMaxHp.value);
    entry.ac = el.libAc.value === '' ? '' : Number(el.libAc.value);
    entry.w = Math.max(10, Number(el.libW.value) || 70);
    entry.h = Math.max(10, Number(el.libH.value) || 70);
    entry.color = el.libColor.value || '#7c3aed';
    entry.notes = el.libNotes.value;
    saveSoon();
    renderLibrary();
  }

  function selectedEncounter() {
    return state.encounters.find(enc => enc.id === selectedEncounterId) || null;
  }

  function createEncounter() {
    pushHistory('Encounter létrehozás');
    const encounter = normalizeEncounter({ id: uid(), name: `Encounter ${state.encounters.length + 1}`, entries: [] }, state.encounters.length);
    state.encounters.push(encounter);
    selectedEncounterId = encounter.id;
    saveSoon();
    renderEncounters();
    renderEncounterEditor();
  }

  function deleteEncounter() {
    const encounter = selectedEncounter();
    if (!encounter) return;
    if (!confirm(`Törlöd ezt az encountert?\n${encounter.name}`)) return;
    pushHistory('Encounter törlés');
    state.encounters = state.encounters.filter(enc => enc.id !== encounter.id);
    selectedEncounterId = state.encounters[0]?.id || null;
    saveSoon();
    renderEncounters();
    renderEncounterEditor();
  }

  function librarySnapshot(entry) {
    return {
      name: entry.name,
      imageSrc: entry.imageSrc || null,
      hp: entry.hp,
      maxHp: entry.maxHp,
      ac: entry.ac,
      w: entry.w,
      h: entry.h,
      color: entry.color,
      notes: entry.notes || '',
      frameId: entry.frameId || null,
      frameSrc: entry.frameSrc || '',
      frameName: entry.frameName || '',
      statuses: [...(entry.statuses || [])],
      cr: entry.cr || '',
      actions: (entry.actions || []).map(a => ({ ...a })),
      sheetImageSrc: entry.sheetImageSrc || '',
      sheetImageName: entry.sheetImageName || ''
    };
  }

  function addSelectedLibraryToEncounter() {
    const encounter = selectedEncounter();
    const entry = selectedLibraryEntry();
    if (!encounter || !entry) {
      setStatus('Válassz encountert és token könyvtár elemet.');
      return;
    }
    pushHistory('Encounter elem hozzáadás');
    encounter.entries.push({
      id: uid(),
      libraryId: entry.id,
      name: entry.name || 'NPC',
      count: Math.max(1, Math.min(30, Number(el.encounterCount?.value) || 1)),
      initiativeBonus: Number(el.encounterInitBonus?.value) || entry.initiativeBonus || 0,
      snapshot: librarySnapshot(entry)
    });
    saveSoon();
    renderEncounterEditor();
    renderEncounters();
  }

  function updateEncounterName() {
    const encounter = selectedEncounter();
    if (!encounter || !el.encounterName) return;
    encounter.name = el.encounterName.value.trim() || 'Encounter';
    saveSoon();
    renderEncounters();
  }

  function renderEncounters() {
    if (!el.encounterList) return;
    el.encounterList.innerHTML = '';
    if (!state.encounters.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs encounter. Hozz létre egyet.';
      el.encounterList.appendChild(empty);
      selectedEncounterId = null;
      return;
    }
    if (!selectedEncounterId || !state.encounters.some(e => e.id === selectedEncounterId)) selectedEncounterId = state.encounters[0].id;
    state.encounters.forEach(enc => {
      const item = document.createElement('div');
      item.className = 'encounter-item' + (enc.id === selectedEncounterId ? ' active' : '');
      const total = enc.entries.reduce((sum, entry) => sum + (Number(entry.count) || 0), 0);
      item.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><span>›</span>`;
      item.querySelector('strong').textContent = enc.name || 'Encounter';
      item.querySelector('.token-meta').textContent = `${enc.entries.length} típus · ${total} token`;
      item.addEventListener('click', () => {
        selectedEncounterId = enc.id;
        renderEncounters();
        renderEncounterEditor();
      });
      el.encounterList.appendChild(item);
    });
  }

  function renderEncounterEditor() {
    if (!el.encounterEditor) return;
    const encounter = selectedEncounter();
    el.encounterEditor.classList.toggle('hidden', !encounter);
    if (el.deleteEncounterBtn) el.deleteEncounterBtn.disabled = !encounter;
    if (!encounter) return;
    el.encounterName.value = encounter.name || '';
    el.encounterEntryList.innerHTML = '';
    encounter.entries.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = 'encounter-entry';
      row.innerHTML = `<div><strong></strong><div class="token-meta"></div></div><button class="ghost danger" title="Törlés">×</button>`;
      row.querySelector('strong').textContent = `${entry.count}× ${entry.name}`;
      row.querySelector('.token-meta').textContent = `Init ${entry.initiativeBonus >= 0 ? '+' : ''}${entry.initiativeBonus}`;
      row.querySelector('button').addEventListener('click', () => {
        pushHistory('Encounter elem törlés');
        encounter.entries.splice(index, 1);
        saveSoon();
        renderEncounterEditor();
        renderEncounters();
      });
      el.encounterEntryList.appendChild(row);
    });
  }

  function spawnEncounter() {
    const encounter = selectedEncounter();
    if (!encounter || !encounter.entries.length) {
      setStatus('Az encounter üres. Adj hozzá könyvtár elemeket.');
      return;
    }
    pushHistory('Encounter bedobás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const grid = scene.gridSize || 70;
    let spawned = 0;
    encounter.entries.forEach(encEntry => {
      const lib = state.tokenLibrary.find(e => e.id === encEntry.libraryId);
      const base = lib ? librarySnapshot(lib) : encEntry.snapshot;
      if (!base) return;
      const count = Math.max(1, Math.min(30, Number(encEntry.count) || 1));
      for (let i = 0; i < count; i++) {
        const col = spawned % 6;
        const row = Math.floor(spawned / 6);
        const p = snapPoint(center.x + (col - 2) * grid, center.y + row * grid, { w: grid, h: grid });
        const name = uniqueTokenName(scene, base.name, count === 1);
        const token = normalizeToken({
          id: uid(),
          name,
          x: p.x,
          y: p.y,
          w: base.w || grid,
          h: base.h || grid,
          color: base.color || '#7c3aed',
          imageSrc: base.imageSrc || null,
          hp: base.hp ?? 10,
          maxHp: base.maxHp ?? 10,
          visibleToPlayers: true,
          characterId: null,
          sheetImageSrc: base.sheetImageSrc || '',
          sheetImageName: base.sheetImageName || '',
          cr: base.cr || '',
          actions: (base.actions || []).map(a => ({ ...a, id: uid() })),
          statuses: [...(base.statuses || [])],
          statusDurations: {},
          notes: base.notes || ''
        });
        scene.tokens.push(token);
        scene.initiative.push({
          id: uid(),
          name,
          value: Math.floor(Math.random() * 20) + 1 + (Number(encEntry.initiativeBonus) || 0)
        });
        spawned++;
        state.selectedTokenId = token.id;
      }
    });
    scene.initiative.sort((a, b) => b.value - a.value);
    scene.initiativeTurnIndex = 0;
    saveSoon();
    syncUi();
    render();
    setStatus(`${encounter.name}: ${spawned} token bedobva és iniciativához adva.`);
  }



  // ── Béta karakterlap ─────────────────────────────────────────────
  let betaSheetTokenId = null;
  const betaEscape = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function defaultBetaSheet() { return { publicToPlayers:false, portraitSrc:'', type:'Medium humanoid', alignment:'', ac:10, speed:'30 ft.', proficiencyBonus:2, challenge:'1', xp:200, abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10}, skills:'', senses:'Passive Perception 10', resistances:'', immunities:'', conditionImmunities:'', vulnerabilities:'', languages:'', habitat:'', treasure:'', legendaryActions:0, legendaryResistance:0, hasLair:false, traits:[], actions:[], bonusActions:[], reactions:[], legendaryActionList:[] }; }
  function ensureBetaSheet(token) { if (!token.betaSheet || typeof token.betaSheet !== 'object') token.betaSheet=defaultBetaSheet(); const s=token.betaSheet, d=defaultBetaSheet(); for(const k of Object.keys(d)){if(s[k]===undefined)s[k]=d[k];} if(!s.abilities||typeof s.abilities!=='object')s.abilities=d.abilities; for(const a of Object.keys(d.abilities))s.abilities[a]=Number.isFinite(Number(s.abilities[a]))?Number(s.abilities[a]):10; for(const k of ['traits','actions','bonusActions','reactions','legendaryActionList'])if(!Array.isArray(s[k]))s[k]=[]; if(!s.portraitSrc&&token.imageSrc)s.portraitSrc=token.imageSrc; return s; }
  function betaToken(){return activeScene()?.tokens?.find(t=>t.id===betaSheetTokenId)||null;}
  function betaMod(n){const x=Math.floor(((Number(n)||10)-10)/2);return x>=0?`+${x}`:`${x}`;}
  function betaList(title,key,entries,editable){return `<section class="beta-feature-section"><div class="beta-section-title"><h3>${title}</h3>${editable?`<button type="button" class="ghost beta-add-entry" data-beta-add="${key}">+ Hozzáadás</button>`:''}</div><div class="beta-entry-list">${entries.length?entries.map(e=>`<article class="beta-entry"><div class="beta-entry-head"><input class="beta-entry-name" value="${betaEscape(e.name)}" ${editable?'':'disabled'} data-beta-list="${key}" data-beta-id="${betaEscape(e.id)}" data-beta-key="name">${editable?`<button type="button" class="danger ghost beta-delete-entry" data-beta-delete="${key}" data-beta-id="${betaEscape(e.id)}">✕</button>`:''}</div><textarea ${editable?'':'disabled'} data-beta-list="${key}" data-beta-id="${betaEscape(e.id)}" data-beta-key="text" placeholder="Leírás, dobás, sebzés, hatás...">${betaEscape(e.text)}</textarea></article>`).join(''):'<p class="empty">Még nincs itt bejegyzés.</p>'}</div></section>`;}
  function openBetaCharacterSheet(id){const t=activeScene()?.tokens?.find(x=>x.id===id),m=document.getElementById('betaSheetModal');if(!t||!m)return;if(state.role!=='gm'&&(!t.visibleToPlayers||!t.betaSheet?.publicToPlayers)){setStatus('Ez a karakterlap nem látható a játékosoknak.');return;}betaSheetTokenId=id;ensureBetaSheet(t);m.classList.remove('hidden');m.setAttribute('aria-hidden','false');renderBetaCharacterSheet();}
  function closeBetaCharacterSheet(){const m=document.getElementById('betaSheetModal');if(m){m.classList.add('hidden');m.setAttribute('aria-hidden','true');}betaSheetTokenId=null;}
  function renderBetaCharacterSheet(){const t=betaToken(),c=document.getElementById('betaSheetContent');if(!t||!c)return;const s=ensureBetaSheet(t),gm=state.role==='gm',p=safeImageSrc(s.portraitSrc||t.imageSrc), abilities=['str','dex','con','int','wis','cha'];document.getElementById('betaSheetTitle').textContent=t.name||'Névtelen karakter';const pb=document.getElementById('betaSheetPlayerToggle');pb.disabled=!gm;pb.textContent=s.publicToPlayers?'👁 Játékosoknak látható':'🚫 Csak GM';c.innerHTML=`<aside class="beta-sheet-sidebar"><div class="beta-portrait">${p?`<img src="${escapeHtml(p)}" alt="Portré">`:'<span>🧙</span>'}</div>${gm?'<label class="buttonlike ghost full">Portré feltöltése<input id="betaPortraitInput" type="file" accept="image/*" hidden></label>':''}<div class="beta-hp-box"><label>HP<input type="number" min="0" value="${Number(t.hp)||0}" ${gm?'':'disabled'} data-beta-token="hp"></label><label>Max HP<input type="number" min="1" value="${Number(t.maxHp)||1}" ${gm?'':'disabled'} data-beta-token="maxHp"></label></div><div class="beta-hp-bar" data-hp-bar><i></i></div>${[['speed','Sebesség'],['skills','Skillek'],['senses','Érzékek'],['resistances','Ellenállások'],['vulnerabilities','Sebezhetőségek'],['immunities','Immunitások'],['conditionImmunities','Condition immunities'],['languages','Nyelvek'],['habitat','Habitat'],['treasure','Treasure']].map(([k,l])=>`<label class="beta-field">${l}<textarea ${gm?'':'disabled'} data-beta="${k}">${betaEscape(s[k])}</textarea></label>`).join('')}</aside><main class="beta-sheet-main"><section class="beta-identity"><input class="beta-name-input" value="${betaEscape(t.name)}" ${gm?'':'disabled'} data-beta-name><div class="beta-identity-fields">${[['type','Típus'],['alignment','Alignment'],['ac','AC'],['challenge','Challenge'],['xp','XP'],['proficiencyBonus','Proficiency']].map(([k,l])=>`<label>${l}<input ${['ac','xp','proficiencyBonus'].includes(k)?'type="number"':''} value="${betaEscape(s[k])}" ${gm?'':'disabled'} data-beta="${k}"></label>`).join('')}</div></section><section class="beta-abilities">${abilities.map(k=>`<label class="beta-ability"><span>${k.toUpperCase()}</span><input type="number" min="1" max="30" value="${s.abilities[k]}" ${gm?'':'disabled'} data-beta="abilities.${k}"><strong>${betaMod(s.abilities[k])}</strong></label>`).join('')}</section><section class="beta-monster-flags"><label>Legendary action<input type="number" min="0" value="${Number(s.legendaryActions)||0}" ${gm?'':'disabled'} data-beta="legendaryActions"></label><label>Legendary resistance<input type="number" min="0" value="${Number(s.legendaryResistance)||0}" ${gm?'':'disabled'} data-beta="legendaryResistance"></label><label class="check"><input type="checkbox" ${s.hasLair?'checked':''} ${gm?'':'disabled'} data-beta="hasLair"> Has Lair</label></section>${betaList('Tulajdonságok','traits',s.traits,gm)}${betaList('Akciók','actions',s.actions,gm)}${betaList('Bónusz akciók','bonusActions',s.bonusActions,gm)}${betaList('Reakciók','reactions',s.reactions,gm)}${betaList('Legendary actionök','legendaryActionList',s.legendaryActionList,gm)}</main>`;bindBetaEvents(gm);}
  function bindBetaEvents(gm){const c=document.getElementById('betaSheetContent'),t=betaToken();document.getElementById('betaSheetCloseBtn').onclick=closeBetaCharacterSheet;document.querySelector('[data-beta-close]').onclick=closeBetaCharacterSheet;document.getElementById('betaSheetPlayerToggle').onclick=()=>{if(!gm)return;pushHistory('Béta karakterlap láthatóság');ensureBetaSheet(t).publicToPlayers=!ensureBetaSheet(t).publicToPlayers;saveSoon();renderBetaCharacterSheet();};const pi=document.getElementById('betaPortraitInput');if(pi)pi.onchange=async()=>{const f=pi.files?.[0];if(!f)return;pushHistory('Béta portré');ensureBetaSheet(t).portraitSrc=await fileToDataUrl(f,{maxDimension:800,quality:.9});saveSoon();renderBetaCharacterSheet();};c.querySelectorAll('[data-beta]').forEach(i=>i.addEventListener(i.type==='checkbox'?'change':'input',()=>{const s=ensureBetaSheet(t),ks=i.dataset.beta.split('.');let o=s;for(let n=0;n<ks.length-1;n++)o=o[ks[n]];o[ks.at(-1)]=i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value;saveSoon();renderTokens();if(ks[0]==='abilities')renderBetaCharacterSheet();}));c.querySelectorAll('[data-beta-token]').forEach(i=>i.oninput=()=>{t[i.dataset.betaToken]=Math.max(i.dataset.betaToken==='maxHp'?1:0,Number(i.value)||0);if(i.dataset.betaToken==='maxHp')t.hp=Math.min(t.hp,t.maxHp);saveSoon();renderTokens();});c.querySelector('[data-beta-name]')?.addEventListener('input',e=>{t.name=e.target.value;saveSoon();renderTokens();document.getElementById('betaSheetTitle').textContent=t.name||'Névtelen karakter';});c.querySelectorAll('.beta-add-entry').forEach(b=>b.onclick=()=>{pushHistory('Béta lista elem');ensureBetaSheet(t)[b.dataset.betaAdd].push({id:uid(),name:'Új képesség',text:''});saveSoon();renderBetaCharacterSheet();});c.querySelectorAll('.beta-delete-entry').forEach(b=>b.onclick=()=>{pushHistory('Béta lista törlés');const s=ensureBetaSheet(t);s[b.dataset.betaDelete]=s[b.dataset.betaDelete].filter(e=>e.id!==b.dataset.betaId);saveSoon();renderBetaCharacterSheet();});c.querySelectorAll('[data-beta-list]').forEach(i=>i.oninput=()=>{const e=ensureBetaSheet(t)[i.dataset.betaList].find(x=>x.id===i.dataset.betaId);if(e)e[i.dataset.betaKey]=i.value;saveSoon();});}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('betaSheetModal')?.classList.contains('hidden'))closeBetaCharacterSheet();});

  // ── Radial menü ─────────────────────────────────────────────────
  // A CSS zoom (--ui-zoom) miatt a fixed elemek koordinátái a zoomolt térben élnek.
  function canvasVisW() { return el.canvas ? el.canvas.getBoundingClientRect().width : 0; }
  function canvasVisH() { return el.canvas ? el.canvas.getBoundingClientRect().height : 0; }
  function uiZoom() {
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom'));
    return z > 0 ? z : 1;
  }
  let radialMenuTokenId = null;

  // 12 gomb: egyenletes, 30 fokos kiosztás, hogy semmi ne fedje egymást.
  const RADIAL_ITEMS = [
    { id: 'damage',     emoji: '⚔️',  label: 'Sebzés',             angle: 270, danger: false },
    { id: 'heal',       emoji: '💚',  label: 'Gyógyítás',          angle: 300, danger: false },
    { id: 'visible',    emoji: '👁️',  label: 'Látható / Rejtett',  angle: 330, danger: false },
    { id: 'lock',       emoji: '🔒',  label: 'Zárolás / oldás',    angle:   0, danger: false },
    { id: 'duplicate',  emoji: '📋',  label: 'Duplikálás',         angle:  30, danger: false },
    { id: 'initiative', emoji: '⚡',  label: 'Iniciativához',      angle:  60, danger: false },
    { id: 'status',     emoji: '✨',  label: 'Állapotjelzők',      angle:  90, danger: false },
    { id: 'frame',      emoji: '🖼️',  label: 'Keret hozzáadása',   angle: 120, danger: false },
    { id: 'beta-sheet', emoji: '📜',  label: 'Karakterlap',   angle: 150, danger: false },
    { id: 'library',    emoji: '📦',  label: 'Mentés könyvtárba',  angle: 180, danger: false },
    { id: 'center',     emoji: '🎯',  label: 'Középre kamera',     angle: 210, danger: false },
    { id: 'delete',     emoji: '🗑️',  label: 'Törlés',             angle: 240, danger: true  },
  ];

  function openRadialMenu(screenX, screenY, tokenId) {
    radialMenuTokenId = tokenId;
    const menu = document.getElementById('radialMenu');
    if (!menu) return;
    menu.innerHTML = '';
    // Keep the whole radial menu inside the visible viewport, including on
    // smaller windows and when the browser is zoomed in.
    const radius = RADIAL_ITEMS.length >= 14 ? 134 : RADIAL_ITEMS.length >= 11 ? 120 : (RADIAL_ITEMS.length > 8 ? 96 : 72);
    const edge = radius + 34;
    const z = uiZoom();
    const menuX = Math.max(edge, Math.min(window.innerWidth / z - edge, screenX / z));
    const menuY = Math.max(edge, Math.min(window.innerHeight / z - edge, screenY / z));
    menu.style.left = menuX + 'px';
    menu.style.top  = menuY + 'px';

    const center = document.createElement('div');
    center.className = 'radial-center';
    center.textContent = '⬡';
    menu.appendChild(center);

    RADIAL_ITEMS.forEach((item, idx) => {
      const ang = 270 + idx * 360 / RADIAL_ITEMS.length;
      const rad = (ang - 90) * Math.PI / 180;
      const x = Math.cos(rad) * radius;
      const y = Math.sin(rad) * radius;
      const btn = document.createElement('button');
      btn.className = 'radial-btn' + (item.danger ? ' danger' : '');
      btn.style.left = x + 'px';
      btn.style.top  = y + 'px';
      btn.innerHTML = `${item.emoji}<span class="radial-tooltip">${item.label}</span>`;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        closeRadialMenu();
        handleRadialAction(item.id, tokenId, screenX, screenY);
      });
      menu.appendChild(btn);
    });

    menu.classList.add('visible');

    // Kattintás máshol zárja be
    setTimeout(() => document.addEventListener('click', closeRadialMenuOnOutside, { once: true }), 0);
  }

  function closeRadialMenuOnOutside() {
    closeRadialMenu();
  }

  function closeRadialMenu() {
    const menu = document.getElementById('radialMenu');
    if (menu) menu.classList.remove('visible');
    radialMenuTokenId = null;
    document.removeEventListener('click', closeRadialMenuOnOutside);
  }

  // Külső modulok (pl. token-akciók) új körmenü-gombot kérhetnek: a Törlés elé kerül.
  const radialPlugins = new Map();
  function registerRadialAction(def) {
    if (radialPlugins.has(def.id)) return;
    radialPlugins.set(def.id, def.run);
    const at = Math.max(0, RADIAL_ITEMS.findIndex(i => i.id === 'delete'));
    RADIAL_ITEMS.splice(at, 0, { id: def.id, emoji: def.emoji, label: def.label, angle: 0, danger: false });
  }

  // Célzás (T): a megjelölt tokenekre a sebzés/gyógyítás egyszerre is alkalmazható
  const targetIds = new Set();
  function toggleTarget(id) {
    if (!id) return;
    if (targetIds.has(id)) targetIds.delete(id); else targetIds.add(id);
    render();
    setStatus(targetIds.size ? `Célzott tokenek: ${targetIds.size}. A sebzés felugróban „Célzottakra is” jelölhető.` : 'Nincs célzott token.');
  }

  function handleRadialAction(action, tokenId, screenX, screenY) {
    if (radialPlugins.has(action)) { radialPlugins.get(action)(tokenId, screenX, screenY); return; }
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token && action !== 'delete') return;

    if (action === 'damage' || action === 'heal') {
      openHpPopup(screenX, screenY, tokenId, action);
      return;
    }
    if (action === 'visible') {
      pushHistory('Token láthatóság');
      token.visibleToPlayers = !token.visibleToPlayers;
      saveSoon(); syncUi(); render();
      setStatus(`${token.name}: ${token.visibleToPlayers ? 'Látható' : 'Rejtett'}`);
      return;
    }
    if (action === 'lock') {
      pushHistory('Token zárolás');
      token.locked = !token.locked;
      saveSoon(); syncUi(); render();
      setStatus(`${token.name}: ${token.locked ? 'zárolva' : 'feloldva'}.`);
      return;
    }
    if (action === 'frame') {
      openFramePopup(screenX, screenY, tokenId);
      return;
    }
    if (action === 'beta-sheet') {
      // 5E karakterlap (charsheet5e.js): a karakterhez kötött tokennél a lap nyílik, egyébként a választó.
      if (window.FeliSheet5e && window.FeliSheet5e.fromToken(tokenId)) return;
      openBetaCharacterSheet(tokenId);
      return;
    }
    if (action === 'library') {
      pushHistory('Token mentés könyvtárba');
      const entry = normalizeLibraryEntry({
        id: uid(),
        name: token.name || 'NPC',
        imageSrc: token.imageSrc || null,
        hp: token.hp ?? 10,
        maxHp: token.maxHp ?? 10,
        ac: '',
        w: token.w || 70,
        h: token.h || 70,
        color: token.color || '#7c3aed',
        notes: token.notes || '',
        frameId: token.frameId || null,
        frameSrc: token.frameSrc || '',
        frameName: token.frameName || '',
        statuses: [...(token.statuses || [])]
      });
      state.tokenLibrary.push(entry);
      selectedLibraryId = entry.id;
      saveSoon(); renderLibrary(); renderLibraryEditor();
      setStatus(`${token.name} könyvtárba mentve.`);
      return;
    }
    if (action === 'duplicate') {
      pushHistory('Token duplikálás');
      const copy = { ...token, id: uid(), name: `${token.name || 'Token'} másolat`, x: token.x + 20, y: token.y + 20, statuses: [...(token.statuses || [])], statusDurations: { ...(token.statusDurations || {}) } };
      scene.tokens.push(copy);
      state.selectedTokenId = copy.id;
      saveSoon(); syncUi(); render();
      return;
    }
    if (action === 'initiative') {
      const initVal = prompt(`Iniciativa értéke – ${token.name}:`, '');
      if (initVal === null) return;
      const val = Number(initVal);
      if (!Number.isFinite(val)) { setStatus('Érvénytelen szám.'); return; }
      pushHistory('Iniciativa módosítás');
      const existing = scene.initiative.findIndex(i => i.name === token.name);
      if (existing >= 0) scene.initiative[existing].value = val;
      else scene.initiative.push({ id: uid(), name: token.name || 'Token', value: val });
      saveSoon(); renderInitiative();
      setStatus(`${token.name} hozzáadva az iniciativához (${val}).`);
      return;
    }
    if (action === 'status') {
      openStatusPopup(screenX, screenY, tokenId);
      return;
    }
    if (action === 'center') {
      const rect = el.canvas.getBoundingClientRect();
      const cx = token.x + token.w / 2;
      const cy = token.y + token.h / 2;
      camera.x = rect.width  / 2 - cx * camera.scale;
      camera.y = rect.height / 2 - cy * camera.scale;
      render();
      setStatus(`Kamera középre: ${token.name}`);
      return;
    }
    if (action === 'delete') {
      if (!token) return;
      pushHistory('Token törlés');
      scene.tokens = scene.tokens.filter(t => t.id !== tokenId);
      if (state.selectedTokenId === tokenId) state.selectedTokenId = null;
      saveSoon(); syncUi(); render();
      return;
    }
  }

  // HP popup
  function openHpPopup(screenX, screenY, tokenId, mode) {
    const popup = document.getElementById('hpPopup');
    const label = document.getElementById('hpPopupLabel');
    const input = document.getElementById('hpPopupInput');
    if (!popup) return;
    label.textContent = mode === 'damage' ? '⚔️ Sebzés mértéke' : '💚 Gyógyulás mértéke';
    const tRow = document.getElementById('hpTargetsRow'), tBox = document.getElementById('hpApplyTargets');
    if (tRow && tBox) {
      const many = targetIds.size > 0;
      tRow.classList.toggle('hidden', !many);
      document.getElementById('hpTargetCount').textContent = String(targetIds.size);
      tBox.checked = many && targetIds.has(tokenId);
    }
    input.value = '';
    const sourceList = document.getElementById('hpSourceList');
    if (sourceList) {
      sourceList.innerHTML = '';
      [...new Set(activeScene().tokens.map(t => t.name).filter(Boolean))].forEach(n => { const o = document.createElement('option'); o.value = n; sourceList.appendChild(o); });
    }
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top  = (screenY / uiZoom() - 20) + 'px';
    popup.classList.add('visible');
    input.focus();

    const applyDamage = () => {
      const val = Math.abs(Number(input.value));
      if (!Number.isFinite(val) || val === 0) return;
      const scene = activeScene();
      const token = scene.tokens.find(t => t.id === tokenId);
      if (!token) return;
      pushHistory(mode === 'damage' ? 'Sebzés' : 'Gyógyítás');
      const sourceName = document.getElementById('hpSourceInput')?.value || '';
      const victims = document.getElementById('hpApplyTargets')?.checked
        ? [...new Set([token.id, ...targetIds])].map(id => scene.tokens.find(x => x.id === id)).filter(Boolean)
        : [token];
      victims.forEach(tk => {
        hpSource = sourceName;
        if (mode === 'damage') {
          tk.hp = Math.max(0, (tk.hp ?? 0) - val);
          addHpFloater(tk, val, 'damage');
          setStatus(`${tk.name} sebzést kapott: -${val} HP (${tk.hp}/${tk.maxHp})${victims.length > 1 ? ` · összesen ${victims.length} token` : ''}`);
        } else {
          tk.hp = Math.min(tk.maxHp ?? tk.hp + val, (tk.hp ?? 0) + val);
          addHpFloater(tk, val, 'heal');
          setStatus(`${tk.name} gyógyult: +${val} HP (${tk.hp}/${tk.maxHp})${victims.length > 1 ? ` · összesen ${victims.length} token` : ''}`);
        }
      });      saveSoon(); renderTokens(); renderTokenEditor(); render();
      closeHpPopup();
    };

    document.getElementById('hpDamageBtn').onclick = () => { mode = 'damage'; applyDamage(); };
    document.getElementById('hpHealBtn').onclick   = () => { mode = 'heal';   applyDamage(); };
    document.getElementById('hpPopupCloseBtn').onclick = closeHpPopup;
    input.onkeydown = e => { if (e.key === 'Enter') applyDamage(); if (e.key === 'Escape') closeHpPopup(); };
  }

  function closeHpPopup() {
    const popup = document.getElementById('hpPopup');
    if (popup) popup.classList.remove('visible');
  }

  // Állapot popup
  function openStatusPopup(screenX, screenY, tokenId) {
    const popup = document.getElementById('statusPopup');
    if (!popup) return;
    popup.innerHTML = '';
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top  = (screenY / uiZoom() - 20) + 'px';

    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;

    ensureStatusStore(token);
    STATUS_EFFECTS.forEach(effect => {
      const btn = document.createElement('button');
      btn.className = 'status-btn' + (hasTokenStatus(token, effect.id) ? ' active' : '');
      btn.textContent = effect.emoji;
      btn.title = `${effect.label} · ${hasTokenStatus(token, effect.id) ? durationLabel(token, effect.id) : 'kikapcsolva'}`;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        pushHistory(`Állapot váltás: ${effect.label}`);
        const nowActive = toggleTokenStatus(token, effect.id);
        btn.classList.toggle('active', nowActive);
        saveSoon(); syncUi(); render();
      });
      popup.appendChild(btn);
    });

    popup.classList.add('visible');
    setTimeout(() => document.addEventListener('click', closeStatusPopupOnOutside, { once: true }), 0);
  }

  function closeStatusPopupOnOutside() {
    const popup = document.getElementById('statusPopup');
    if (popup) popup.classList.remove('visible');
    document.removeEventListener('click', closeStatusPopupOnOutside);
  }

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
