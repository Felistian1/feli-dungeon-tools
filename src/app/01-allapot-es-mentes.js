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

