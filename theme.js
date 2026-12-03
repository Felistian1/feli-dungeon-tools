'use strict';
// UI témaváltó. A <head>-ben töltődik be, hogy a mentett téma villanás nélkül érvényesüljön.
(() => {
  const KEY = 'feli-vtt-theme-v1';
  // Alapértelmezett téma (ha még nincs választás): a főmenü sötét fantasy stílusa
  const DEFAULT_THEME = 'dungeon';
  const THEMES = [
    { id: 'dungeon', label: "Feli's Dungeon", dot: '#c6a15b', hint: 'Alapértelmezett: a főmenü sötét fantasy stílusa' },
    { id: 'night', label: 'Szemkímélő', dot: '#6f5b3c', hint: 'Még sötétebb, tompább, kisebb kontrasztú, meleg tónusú (gyors váltás: 🌙 gomb)' },
    { id: '', label: 'Automatikus', dot: '#7c3aed', hint: 'A játékrendszer saját színei' },
    { id: 'academy', label: 'Akadémia', dot: '#9b86d0' },
    { id: 'midnight', label: 'Éjfél', dot: '#4a86d6' },
    { id: 'forest', label: 'Erdő', dot: '#3f9b6a' },
    { id: 'crimson', label: 'Rubin', dot: '#bf3f5f' },
    { id: 'ember', label: 'Borostyán', dot: '#c98a2b' },
    { id: 'graphite', label: 'Grafit', dot: '#6b7280' },
    { id: 'parchment', label: 'Pergamen', dot: '#e4d9c0', hint: 'Világos téma' },
    { id: 'custom', label: 'Egyedi szín', dot: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }
  ];
  const CUSTOM_VARS = ['--t-bg', '--t-surface', '--t-deep', '--t-acc', '--t-btn', '--t-fg', '--t-fg2', '--t-line', '--t-shadow', '--t-gold', '--t-lift', '--t-on-btn'];

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (err) { return {}; } };
  const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (err) { /* nem kritikus */ } };

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return [124, 58, 237];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHsl([r, g, b]) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;
  function hslToRgbTriplet(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)].map(v => Math.round(v * 255)).join(',');
  }

  function applyCustom(hex) {
    const [h, s0] = rgbToHsl(hexToRgb(hex));
    const s = Math.max(0.25, Math.min(0.85, s0 || 0.5));
    const root = document.documentElement.style;
    root.setProperty('--t-bg', hsl(h, s * 0.45, 0.09));
    root.setProperty('--t-surface', hsl(h, s * 0.4, 0.17));
    root.setProperty('--t-deep', hsl(h, s * 0.5, 0.06));
    root.setProperty('--t-acc', hslToRgbTriplet(h, Math.min(0.9, s + 0.1), 0.74));
    root.setProperty('--t-btn', hsl(h, s * 0.8, 0.5));
    root.setProperty('--t-fg', hsl(h, 0.3, 0.95));
    root.setProperty('--t-fg2', hsl(h, 0.14, 0.7));
    root.setProperty('--t-line', hslToRgbTriplet(h, 0.2, 0.85));
    root.setProperty('--t-shadow', '0,0,0');
    root.setProperty('--t-gold', hslToRgbTriplet(h, Math.min(0.9, s + 0.1), 0.7));
    root.setProperty('--t-lift', 'white');
    root.setProperty('--t-on-btn', '#fff');
  }
  function clearCustom() { CUSTOM_VARS.forEach(v => document.documentElement.style.removeProperty(v)); }

  // a mentett választás; ha még nincs (vagy ismeretlen), az alapértelmezett téma
  const themeOf = pref => typeof pref.theme === 'string' && THEMES.some(t => t.id === pref.theme) ? pref.theme : DEFAULT_THEME;
  function apply(pref) {
    const id = themeOf(pref);
    const root = document.documentElement;
    clearCustom();
    if (!id) root.removeAttribute('data-theme');
    else {
      if (id === 'custom') applyCustom(pref.custom || '#7c3aed');
      root.setAttribute('data-theme', id);
    }
  }

  // Felület mérete (a teljes UI, így a betűk is nagyobbak/kisebbek): 60–130%, alap 75%
  const SIZE_KEY = 'feli-vtt-ui-size-v1';
  const SIZE_MIN = 60, SIZE_MAX = 130;
  // Alapméret, ha még nincs saját beállítás: nagy képernyőn kicsit nagyobb, hogy ne legyenek apróak a betűk
  // (1700 px-től 85%, 1400 px-től 80%, alatta 75%). A kézi beállítás mindig felülírja.
  const sizeDefault = () => { const w = window.innerWidth || 1280; return w >= 1700 ? 85 : w >= 1400 ? 80 : 75; };
  function readSize() {
    try {
      const raw = localStorage.getItem(SIZE_KEY), v = Number(raw);
      return raw !== null && v >= SIZE_MIN && v <= SIZE_MAX ? v : sizeDefault();
    } catch (err) { return sizeDefault(); }
  }
  function applySize(percent, notify = true) {
    document.documentElement.style.setProperty('--ui-zoom', String(percent / 100));
    if (notify) window.dispatchEvent(new Event('resize')); // a vászon újraméretezéséhez
  }

  // Teljesítmény mód: kevesebb animáció (képernyőmegosztás vagy lassabb gép mellett)
  const PERF_KEY = 'feli-vtt-perf-v1';
  const perfOn = () => { try { return localStorage.getItem(PERF_KEY) === '1'; } catch (err) { return false; } };
  function applyPerf(on, notify = true) {
    document.documentElement.classList.toggle('perf-mode', !!on);
    if (notify) document.dispatchEvent(new Event('feli:perf'));
  }

  apply(read());
  applySize(readSize(), false);
  // saját beállítás nélkül az alapméret az ablak átméretezésekor is igazodik
  let sizeT;
  window.addEventListener('resize', () => {
    clearTimeout(sizeT);
    sizeT = setTimeout(() => {
      let saved = null; try { saved = localStorage.getItem(SIZE_KEY); } catch (err) { /* nem kritikus */ }
      if (saved !== null) return;
      const want = String(sizeDefault() / 100);
      if (document.documentElement.style.getPropertyValue('--ui-zoom') !== want) applySize(sizeDefault());
    }, 250);
  });
  applyPerf(perfOn(), false);  // Más ablak (pl. játékos nézet) változtatásakor is frissítünk.
  window.addEventListener('storage', e => { if (e.key === KEY) apply(read()); if (e.key === SIZE_KEY) applySize(readSize()); if (e.key === PERF_KEY) applyPerf(perfOn()); });

  // Lenyíló ablak elhelyezése: alapból az anyagombhoz jobbra igazítva, de sosem lóghat ki a képernyőről.
  window.FeliPlacePopover = function (pop, anchor) {
    pop.style.left = '';
    pop.style.right = '0';
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;
    const r = pop.getBoundingClientRect();
    const vw = window.innerWidth;
    let dx = 0;
    if (r.left < 8) dx = 8 - r.left;
    else if (r.right > vw - 8) dx = (vw - 8) - r.right;
    if (dx) {
      const a = anchor.getBoundingClientRect();
      pop.style.right = 'auto';
      pop.style.left = ((r.left + dx) - a.left) / z + 'px';
    }
  };

  function buildPicker() {
    const actions = document.querySelector('.top-actions');
    if (!actions || document.getElementById('themePicker')) return;
    const wrap = document.createElement('span');
    wrap.id = 'themePicker';
    wrap.className = 'theme-picker';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ghost'; btn.title = 'Téma és színek'; btn.textContent = '🎨';
    const pop = document.createElement('div');
    pop.className = 'theme-popover';
    pop.innerHTML = '<h3>🎨 Felület témája</h3>';
    const grid = document.createElement('div');
    grid.className = 'theme-grid';
    const custom = document.createElement('label');
    custom.className = 'theme-custom';
    custom.innerHTML = '<span>Egyedi szín:</span>';
    const picker = document.createElement('input');
    picker.type = 'color';
    custom.appendChild(picker);

    function sync() {
      const pref = read();
      grid.querySelectorAll('.theme-swatch').forEach(b => b.classList.toggle('active', b.dataset.theme === themeOf(pref)));
      syncEye();
      picker.value = pref.custom || '#7c3aed';
      custom.style.display = pref.theme === 'custom' ? 'flex' : 'none';
    }
    THEMES.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'theme-swatch'; b.dataset.theme = t.id;
      if (t.hint) b.title = t.hint;
      const dot = document.createElement('span'); dot.className = 'theme-dot'; dot.style.background = t.dot;
      b.append(dot, document.createTextNode(t.label));
      b.addEventListener('click', () => { const pref = { ...read(), theme: t.id }; write(pref); apply(pref); sync(); });
      grid.appendChild(b);
    });
    picker.addEventListener('input', () => { const pref = { ...read(), theme: 'custom', custom: picker.value }; write(pref); apply(pref); });
    const size = document.createElement('div');
    size.className = 'size-control';
    const sizeLabel = document.createElement('label');
    const sizeName = document.createElement('span'); sizeName.textContent = 'Felület / betűméret';
    const sizeVal = document.createElement('strong');
    sizeLabel.append(sizeName, sizeVal);
    const slider = document.createElement('input');
    slider.type = 'range'; slider.min = String(SIZE_MIN); slider.max = String(SIZE_MAX); slider.step = '5';
    const btns = document.createElement('div'); btns.className = 'row-btns';
    // „Alap”: a saját beállítás törlődik, és újra az ablakmérethez igazodó alapméret érvényes
    const resetSize = () => { try { localStorage.removeItem(SIZE_KEY); } catch (err) { /* nem kritikus */ } const v = sizeDefault(); applySize(v); slider.value = String(v); sizeVal.textContent = v + '%'; };
    const mk = (text, delta) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'theme-swatch'; b.textContent = text; b.addEventListener('click', () => delta === null ? resetSize() : setSize(readSize() + delta)); return b; };
    btns.append(mk('A−', -5), mk('Alap', null), mk('A+', 5));
    function setSize(v) {
      const clamped = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(v / 5) * 5));
      try { localStorage.setItem(SIZE_KEY, String(clamped)); } catch (err) { /* nem kritikus */ }
      applySize(clamped);
      slider.value = String(clamped); sizeVal.textContent = clamped + '%';
    }
    slider.addEventListener('input', () => setSize(Number(slider.value)));
    slider.value = String(readSize()); sizeVal.textContent = readSize() + '%';
    size.append(sizeLabel, slider, btns);
    const perf = document.createElement('label');
    perf.className = 'theme-custom perf-toggle';
    perf.title = 'Kikapcsolja a díszítő animációkat (részecskék, ködmozgás, villám, token-effektek, áttűnések), hogy képernyőmegosztás mellett is simán fusson';
    const perfBox = document.createElement('input');
    perfBox.type = 'checkbox'; perfBox.checked = perfOn();
    perfBox.addEventListener('change', () => { try { localStorage.setItem(PERF_KEY, perfBox.checked ? '1' : '0'); } catch (err) { /* nem kritikus */ } applyPerf(perfBox.checked); });
    perf.append(perfBox, document.createTextNode(' ⚡ Teljesítmény mód (kevesebb animáció)'));
    pop.append(grid, custom, size, perf);
    wrap.append(btn, pop);
    actions.appendChild(wrap);

    // 🌙 Szemkímélő mód gyors kapcsoló: a 'night' téma és az előző téma között vált
    const eye = document.createElement('button');
    eye.type = 'button'; eye.className = 'ghost'; eye.id = 'eyeModeBtn';
    function syncEye() {
      const on = themeOf(read()) === 'night';
      eye.textContent = on ? '☀️' : '🌙';
      eye.title = on ? 'Szemkímélő mód kikapcsolása' : 'Szemkímélő mód (sötétebb, tompább színek)';
      eye.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    eye.addEventListener('click', () => {
      const pref = read(), cur = themeOf(pref);
      const next = cur === 'night'
        ? { ...pref, theme: pref.prevTheme && pref.prevTheme !== 'night' ? pref.prevTheme : DEFAULT_THEME }
        : { ...pref, theme: 'night', prevTheme: cur };
      write(next); apply(next); sync();
    });
    actions.insertBefore(eye, wrap);
    window.addEventListener('storage', e => { if (e.key === KEY) sync(); });
    btn.addEventListener('click', e => { e.stopPropagation(); sync(); document.querySelectorAll('.theme-popover.open').forEach(p => { if (p !== pop) p.classList.remove('open'); }); pop.classList.toggle('open'); if (pop.classList.contains('open')) window.FeliPlacePopover(pop, wrap); });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) pop.classList.remove('open'); });
    window.addEventListener('keydown', e => { if (e.key === 'Escape') pop.classList.remove('open'); });
    sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildPicker);
  else buildPicker();
})();
