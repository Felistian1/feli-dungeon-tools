'use strict';
// Naptár és időjárás (kampányonként, a Játékidő panelhez kötve).
// A Játékidő „N. nap” értékéből saját naptár szerinti dátumot számol (hónapok, hét napjai, ünnepek, holdak, évszak),
// és naponta időjárást generál az éghajlat és az évszak alapján. Az időjárás egy gombbal a jelenetre tehető
// (eső / hó hangulat, zivatarnál villámlás), és bejelenthető a chatben.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const root = document.getElementById('calendarBody');
  const panel = document.getElementById('calendarPanel');
  if (!root || !panel) return;
  const state = () => A.getState();
  const isGm = () => state().role === 'gm';
  const rnd = n => Math.floor(Math.random() * n);
  const pick = a => a[rnd(a.length)];
  const weighted = list => { let n = Math.random() * list.reduce((s, x) => s + x[1], 0); for (const [v, w] of list) { if ((n -= w) < 0) return v; } return list[0][0]; };
  const mod = (a, b) => ((a % b) + b) % b;

  // ── Naptár-sablonok ──────────────────────────────────────────────
  const PRESETS = {
    gregorian: {
      label: 'Gregorián (magyar hónapnevek)',
      months: [['Január', 31], ['Február', 28], ['Március', 31], ['Április', 30], ['Május', 31], ['Június', 30], ['Július', 31], ['Augusztus', 31], ['Szeptember', 30], ['Október', 31], ['November', 30], ['December', 31]],
      weekdays: ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'],
      holidays: [[1, 1, 'Újév'], [3, 15, 'Nemzeti ünnep'], [8, 20, 'Államalapítás'], [10, 23, 'Nemzeti ünnep'], [12, 24, 'Szenteste'], [12, 25, 'Karácsony']],
      moons: [['Hold', 29.53, 0]],
      yearLabel: ''
    },
    fantasy: {
      label: 'Fantasy (12 × 30 nap)',
      months: [['Dérhó', 30], ['Fagyhó', 30], ['Olvadáshó', 30], ['Rügyhó', 30], ['Virághó', 30], ['Kalászhó', 30], ['Napheve', 30], ['Aratáshó', 30], ['Szürethó', 30], ['Ködhó', 30], ['Hamuhó', 30], ['Télelő', 30]],
      weekdays: ['Holdnap', 'Tűznap', 'Víznap', 'Fanap', 'Aranynap', 'Földnap', 'Napnap'],
      holidays: [[1, 1, 'Újév'], [4, 1, 'Rügyünnep'], [7, 15, 'Nyárközép'], [9, 30, 'Aratóbál'], [12, 30, 'Hosszú Éj']],
      moons: [['Ezüsthold', 28, 0], ['Vérhold', 47, 11]],
      yearLabel: 'KÉ'
    }
  };
  const CLIMATES = {
    temperate: 'Mérsékelt',
    cold: 'Hideg / északi',
    desert: 'Sivatagi',
    tropical: 'Trópusi',
    coastal: 'Tengerparti',
    mountain: 'Hegyvidéki'
  };

  function fromPreset(key) {
    const p = PRESETS[key] || PRESETS.fantasy;
    return {
      preset: key in PRESETS ? key : 'fantasy',
      months: p.months.map(([name, days]) => ({ name, days })),
      weekdays: [...p.weekdays],
      holidays: p.holidays.map(([m, d, name]) => ({ m, d, name })),
      moons: p.moons.map(([name, cycle, offset]) => ({ name, cycle, offset })),
      yearLabel: p.yearLabel
    };
  }

  function cal() {
    const s = state();
    let c = s.calendar;
    if (!c || typeof c !== 'object' || !Array.isArray(c.months) || !c.months.length) {
      c = s.calendar = { ...fromPreset('fantasy'), startYear: 1000, startMonth: 1, startDay: 1, startWeekday: 0, climate: 'temperate', autoWeather: true, announce: false, weather: null };
    }
    // védekezés hibás / kézzel szerkesztett adat ellen
    c.months = c.months.filter(m => m && m.name).map(m => ({ name: String(m.name).slice(0, 40), days: Math.max(1, Math.min(400, Math.round(Number(m.days)) || 30)) }));
    if (!c.months.length) c.months = fromPreset('fantasy').months;
    c.weekdays = (Array.isArray(c.weekdays) ? c.weekdays : []).map(w => String(w).slice(0, 30)).filter(Boolean);
    if (!c.weekdays.length) c.weekdays = ['1. nap'];
    c.holidays = (Array.isArray(c.holidays) ? c.holidays : []).filter(h => h && h.name);
    c.moons = (Array.isArray(c.moons) ? c.moons : []).filter(m => m && Number(m.cycle) > 1);
    c.startYear = Number.isFinite(Number(c.startYear)) ? Math.round(Number(c.startYear)) : 1000;
    c.startMonth = Math.max(1, Math.min(c.months.length, Math.round(Number(c.startMonth)) || 1));
    c.startDay = Math.max(1, Math.min(c.months[c.startMonth - 1].days, Math.round(Number(c.startDay)) || 1));
    c.startWeekday = mod(Math.round(Number(c.startWeekday)) || 0, c.weekdays.length);
    if (!CLIMATES[c.climate]) c.climate = 'temperate';
    c.yearLabel = String(c.yearLabel || '').slice(0, 16);
    return c;
  }

  // ── Dátumszámítás ────────────────────────────────────────────────
  const dayIndex = () => { const m = state().gameClock && Number(state().gameClock.minutes); return Math.max(0, Math.floor((Number.isFinite(m) ? m : 480) / 1440)); };
  const yearLength = c => c.months.reduce((s, m) => s + m.days, 0);
  function dayOfYearOf(c, month, day) { let d = 0; for (let i = 0; i < month - 1; i++) d += c.months[i].days; return d + day - 1; }

  function dateFor(c, idx) {
    const len = yearLength(c);
    const abs = dayOfYearOf(c, c.startMonth, c.startDay) + idx;
    const year = c.startYear + Math.floor(abs / len);
    let doy = mod(abs, len), m = 0;
    while (doy >= c.months[m].days) { doy -= c.months[m].days; m++; }
    const month = m + 1, day = doy + 1;
    const frac = dayOfYearOf(c, month, day) / len;
    // az év elején tél van (mint a gregorián naptárban)
    const season = frac < 0.16 || frac >= 0.91 ? 'winter' : frac < 0.41 ? 'spring' : frac < 0.66 ? 'summer' : 'autumn';
    return {
      year, month, day, season,
      monthName: c.months[m].name,
      weekday: c.weekdays[mod(c.startWeekday + idx, c.weekdays.length)],
      holidays: c.holidays.filter(h => Number(h.m) === month && Number(h.d) === day).map(h => h.name)
    };
  }
  const SEASONS = { winter: ['❄️', 'Tél'], spring: ['🌱', 'Tavasz'], summer: ['☀️', 'Nyár'], autumn: ['🍂', 'Ősz'] };
  const PHASES = [['🌑', 'újhold'], ['🌒', 'növő sarló'], ['🌓', 'első negyed'], ['🌔', 'növő hold'], ['🌕', 'telihold'], ['🌖', 'fogyó hold'], ['🌗', 'utolsó negyed'], ['🌘', 'fogyó sarló']];
  function moonPhase(moon, idx) {
    const cycle = Number(moon.cycle);
    const p = mod(idx + Number(moon.offset || 0), cycle) / cycle;
    return PHASES[Math.round(p * 8) % 8];
  }
  // „1000 KÉ, Dérhó 1.” vagy utótag nélkül „1492. Március 15.”
  const dateText = (c, d) => c.yearLabel ? `${d.year} ${c.yearLabel}, ${d.monthName} ${d.day}.` : `${d.year}. ${d.monthName} ${d.day}.`;

  // ── Időjárás ─────────────────────────────────────────────────────
  // [ikon, név, jelenet-hangulat, villám, rövid játékbeli hatás]
  const COND = {
    clear: ['☀️', 'Derült', null, false, ''],
    partly: ['⛅', 'Gomolyfelhős', null, false, ''],
    overcast: ['☁️', 'Borult', null, false, ''],
    drizzle: ['🌦', 'Szitáló eső', 'rain', false, 'Nyirkos, a tábortűz nehezen gyullad.'],
    rain: ['🌧', 'Eső', 'rain', false, 'A látás és a hallás romlik, a nyomok elmosódnak.'],
    storm: ['⛈', 'Zivatar', 'rain', true, 'Villámlás, viharos szél: a nyílt terep veszélyes, a távolsági lövés nehéz.'],
    fog: ['🌫', 'Köd', null, false, 'Rövid látótávolság, könnyű eltévedni vagy rajtaütni.'],
    snow: ['🌨', 'Havazás', 'snow', false, 'Lassabb utazás, a nyomok jól látszanak a hóban.'],
    blizzard: ['❄️', 'Hóvihar', 'snow', false, 'Szinte nulla látótáv, dermesztő hideg: menedék kell.'],
    windy: ['💨', 'Erős szél', null, false, 'A lángok kialszanak, a hangok elvesznek, a nyilak elsodródnak.'],
    heat: ['🔥', 'Hőség', null, false, 'Kimerítő meleg: sok víz kell, a páncél tortúra.'],
    sandstorm: ['🌪', 'Homokvihar', null, false, 'Szemet maró homok, a látás és a tájékozódás szinte lehetetlen.']
  };
  // éghajlat → évszak → [hőmérséklet min, max], feltétel-súlyok
  const CLIMATE_TABLE = {
    temperate: {
      winter: [[-8, 4], { clear: 3, partly: 2, overcast: 4, fog: 2, snow: 4, blizzard: 1, rain: 1, windy: 1 }],
      spring: [[4, 17], { clear: 3, partly: 4, overcast: 3, drizzle: 3, rain: 3, storm: 1, fog: 1, windy: 1 }],
      summer: [[16, 31], { clear: 6, partly: 4, overcast: 1, rain: 2, storm: 2, heat: 1 }],
      autumn: [[3, 16], { clear: 2, partly: 3, overcast: 4, drizzle: 3, rain: 3, fog: 3, windy: 2, storm: 1 }]
    },
    cold: {
      winter: [[-28, -8], { clear: 3, overcast: 3, snow: 5, blizzard: 3, windy: 2 }],
      spring: [[-6, 7], { clear: 3, partly: 3, overcast: 3, snow: 3, drizzle: 2, windy: 2 }],
      summer: [[6, 18], { clear: 4, partly: 4, overcast: 2, drizzle: 2, rain: 2, fog: 1 }],
      autumn: [[-6, 6], { overcast: 4, partly: 2, snow: 3, drizzle: 2, fog: 2, windy: 2 }]
    },
    desert: {
      winter: [[4, 20], { clear: 8, partly: 2, windy: 2, sandstorm: 1 }],
      spring: [[15, 32], { clear: 7, partly: 2, windy: 2, sandstorm: 2 }],
      summer: [[28, 46], { clear: 6, heat: 5, windy: 1, sandstorm: 2 }],
      autumn: [[14, 30], { clear: 7, partly: 2, windy: 2, sandstorm: 1, rain: 0.3 }]
    },
    tropical: {
      winter: [[20, 29], { clear: 4, partly: 4, rain: 2, storm: 1 }],
      spring: [[23, 32], { clear: 3, partly: 3, rain: 3, storm: 2, heat: 1 }],
      summer: [[25, 34], { partly: 2, rain: 5, storm: 4, heat: 2, overcast: 1 }],
      autumn: [[23, 31], { partly: 3, rain: 4, storm: 3, clear: 2 }]
    },
    coastal: {
      winter: [[0, 9], { overcast: 4, rain: 4, windy: 3, storm: 1, fog: 2, snow: 1 }],
      spring: [[7, 16], { partly: 4, clear: 2, drizzle: 3, fog: 3, windy: 2 }],
      summer: [[15, 26], { clear: 5, partly: 4, fog: 2, windy: 1, storm: 1 }],
      autumn: [[6, 16], { overcast: 4, rain: 4, windy: 3, storm: 2, fog: 2 }]
    },
    mountain: {
      winter: [[-20, -3], { clear: 3, snow: 5, blizzard: 3, windy: 2, fog: 1 }],
      spring: [[-4, 10], { clear: 3, partly: 3, snow: 2, rain: 2, fog: 2, windy: 2 }],
      summer: [[6, 20], { clear: 4, partly: 4, storm: 3, rain: 2, fog: 1 }],
      autumn: [[-4, 9], { overcast: 3, fog: 3, snow: 2, windy: 3, rain: 1 }]
    }
  };
  const WIND = [['szélcsend', 3], ['enyhe szellő', 5], ['élénk szél', 3], ['erős szél', 1]];
  const RELATED = { clear: ['partly', 'clear'], partly: ['clear', 'overcast'], overcast: ['partly', 'drizzle', 'fog'], drizzle: ['rain', 'overcast'], rain: ['drizzle', 'storm', 'overcast'], storm: ['rain', 'overcast'], fog: ['overcast', 'clear'], snow: ['snow', 'overcast', 'blizzard'], blizzard: ['snow'], windy: ['clear', 'partly'], heat: ['clear', 'heat'], sandstorm: ['windy', 'clear'] };

  function rollWeather(c, d, prev) {
    const [[tmin, tmax], weights] = CLIMATE_TABLE[c.climate][d.season];
    let cond = weighted(Object.entries(weights));
    // folytonosság: az előző nap időjárása 45%-ban „rokon” marad (ha az évszakban lehetséges)
    if (prev && COND[prev.cond] && Math.random() < 0.45) {
      const options = (RELATED[prev.cond] || []).filter(k => weights[k]);
      if (options.length) cond = pick(options);
    }
    let temp = tmin + Math.random() * (tmax - tmin);
    if (prev && Number.isFinite(prev.temp)) temp = (temp + prev.temp) / 2 + (Math.random() - 0.5) * 4;   // ne ugráljon napról napra
    if (cond === 'snow' || cond === 'blizzard') temp = Math.min(temp, 1);
    if (cond === 'heat') temp = Math.max(temp, tmax - 2);
    let wind = weighted(WIND);
    if (cond === 'storm' || cond === 'blizzard' || cond === 'windy' || cond === 'sandstorm') wind = 'viharos szél';
    return { day: d.idx, cond, temp: Math.round(temp), wind };
  }
  const weatherText = w => { const k = COND[w.cond] || COND.clear; return `${k[0]} ${k[1]}, ${w.temp} °C, ${w.wind}`; };

  function newWeather(announce) {
    const c = cal();
    const idx = dayIndex();
    const d = { ...dateFor(c, idx), idx };
    const prev = c.weather && c.weather.day === idx - 1 ? c.weather : (c.weather && c.weather.day < idx ? c.weather : null);
    c.weather = rollWeather(c, d, prev);
    A.save();
    if (announce) announceDay();
    render();
  }

  function announceDay() {
    const c = cal(), idx = dayIndex(), d = dateFor(c, idx);
    const parts = [`📅 ${dateText(c, d)} · ${d.weekday}`];
    if (d.holidays.length) parts.push(`🎉 ${d.holidays.join(', ')}`);
    if (c.weather && c.weather.day === idx) parts.push(weatherText(c.weather));
    A.addChat('system', 'Naptár', parts.join(' · '));
  }

  function applyToScene() {
    const c = cal();
    if (!c.weather) return;
    const k = COND[c.weather.cond] || COND.clear;
    const sc = A.activeScene();
    A.pushHistory('Időjárás a jelenetre');
    sc.mood = { ...(sc.mood || {}), preset: k[2] || 'none', intensity: sc.mood && sc.mood.intensity ? sc.mood.intensity : 45 };
    sc.lightning = { ...(sc.lightning || {}), enabled: !!k[3], freq: (sc.lightning && sc.lightning.freq) || 50, sound: !(sc.lightning && sc.lightning.sound === false) };
    A.save(); A.syncUi(); A.render();
    document.dispatchEvent(new CustomEvent('feli:lightning-config'));
    A.setStatus(`Időjárás a jelenetre: ${k[1]}${k[2] ? ' (hangulat: ' + (k[2] === 'rain' ? 'eső' : 'hó') + ')' : ' (hangulat-filter nélkül)'}${k[3] ? ', villámlással' : ''}.`);
  }

  // Új nap: ha be van kapcsolva, automatikusan új időjárás (és bejelentés)
  let lastSeenDay = null;
  function checkDayChange() {
    if (A.isPlayerWindow() || !isGm()) return;
    const c = cal(), idx = dayIndex();
    // első alkalom (betöltés / kampányváltás): ha nincs a mai napra időjárás, csendben generálunk egyet
    if (lastSeenDay === null) { lastSeenDay = idx; if (c.autoWeather && (!c.weather || c.weather.day !== idx)) newWeather(false); return; }
    if (idx === lastSeenDay) return;
    lastSeenDay = idx;
    if (c.autoWeather) newWeather(c.announce);
    else if (c.announce) announceDay();
  }

  // ── Megjelenítés ─────────────────────────────────────────────────
  function h(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return e;
  }

  let settingsOpen = false;
  function render() {
    if (A.isPlayerWindow()) { panel.classList.add('hidden'); return; }
    panel.classList.toggle('hidden', !isGm());
    if (!isGm()) return;
    // gépelés közben (beállítások) ne építsük újra a panelt, különben elveszne a szerkesztés
    const ae = document.activeElement;
    if (ae && root.contains(ae) && /TEXTAREA|INPUT|SELECT/.test(ae.tagName)) return;
    const c = cal(), idx = dayIndex(), d = dateFor(c, idx);
    const [sIcon, sName] = SEASONS[d.season];
    const kids = [];
    kids.push(h('div', { class: 'cal-date' },
      h('strong', {}, dateText(c, d)),
      h('span', { class: 'cal-weekday' }, d.weekday),
      h('span', { class: 'cal-season', title: 'Évszak' }, `${sIcon} ${sName}`)));
    if (d.holidays.length) kids.push(h('div', { class: 'cal-holiday' }, `🎉 ${d.holidays.join(', ')}`));
    if (c.moons.length) kids.push(h('div', { class: 'cal-moons' }, c.moons.map(m => { const [icon, name] = moonPhase(m, idx); return h('span', { title: `${m.name}: ${name}` }, `${icon} ${m.name}`); })));

    const w = c.weather && c.weather.day === idx ? c.weather : null;
    if (w) {
      const k = COND[w.cond] || COND.clear;
      kids.push(h('div', { class: 'cal-weather' },
        h('span', { class: 'cal-wicon' }, k[0]),
        h('div', {}, h('strong', {}, k[1]), h('small', {}, `${w.temp} °C · ${w.wind}`), k[4] ? h('p', {}, k[4]) : null)));
    } else {
      kids.push(h('p', { class: 'hint' }, c.weather ? 'Ehhez a naphoz még nincs időjárás.' : 'Még nincs időjárás. Generálj egyet!'));
    }
    kids.push(h('div', { class: 'row gap cal-actions' },
      h('button', { type: 'button', class: 'ghost', title: 'Új időjárás a mai napra', onclick: () => newWeather(false) }, '🎲 Időjárás'),
      h('button', { type: 'button', class: 'ghost', title: 'Eső / hó hangulat és villámlás a jelenleg nyitott jelenetre', disabled: !w, onclick: applyToScene }, '🎬 Jelenetre'),
      h('button', { type: 'button', class: 'ghost', title: 'Dátum és időjárás a chatbe', onclick: announceDay }, '💬 Chatbe')));
    kids.push(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.autoWeather, onchange: e => { c.autoWeather = e.target.checked; A.save(); } }), ' Új napon automatikus időjárás'));
    kids.push(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: c.announce, onchange: e => { c.announce = e.target.checked; A.save(); } }), ' Új napon bejelentés a chatben'));
    kids.push(settingsBox(c));
    root.replaceChildren(...kids);
  }

  // ── Beállítások ──────────────────────────────────────────────────
  function settingsBox(c) {
    const box = h('details', { class: 'fog-style-box cal-settings' });
    box.open = settingsOpen;
    box.addEventListener('toggle', () => { settingsOpen = box.open; });
    box.append(h('summary', {}, '⚙ Naptár beállítása'));

    const presetSel = h('select', {}, Object.entries(PRESETS).map(([k, p]) => h('option', { value: k }, p.label)), h('option', { value: 'custom' }, 'Saját'));
    presetSel.value = c.preset in PRESETS ? c.preset : 'custom';
    const monthsTa = h('textarea', { rows: '6', spellcheck: 'false' }); monthsTa.value = c.months.map(m => `${m.name}: ${m.days}`).join('\n');
    const weekTa = h('textarea', { rows: '2', spellcheck: 'false' }); weekTa.value = c.weekdays.join(', ');
    const holTa = h('textarea', { rows: '3', spellcheck: 'false' }); holTa.value = c.holidays.map(x => `${x.m}.${x.d} ${x.name}`).join('\n');
    const moonTa = h('textarea', { rows: '2', spellcheck: 'false' }); moonTa.value = c.moons.map(m => `${m.name}: ${m.cycle}, ${m.offset || 0}`).join('\n');
    const yearIn = h('input', { type: 'number', value: c.startYear });
    const labelIn = h('input', { type: 'text', maxlength: '16', value: c.yearLabel, placeholder: 'pl. KÉ' });
    const monthSel = h('select', {}, c.months.map((m, i) => h('option', { value: String(i + 1) }, m.name))); monthSel.value = String(c.startMonth);
    const dayIn = h('input', { type: 'number', min: '1', value: c.startDay });
    const wdSel = h('select', {}, c.weekdays.map((w, i) => h('option', { value: String(i) }, w))); wdSel.value = String(c.startWeekday);
    const climSel = h('select', {}, Object.entries(CLIMATES).map(([k, l]) => h('option', { value: k }, l))); climSel.value = c.climate;
    const msg = h('p', { class: 'hint' });

    presetSel.addEventListener('change', () => {
      if (presetSel.value === 'custom') return;
      const p = fromPreset(presetSel.value);
      monthsTa.value = p.months.map(m => `${m.name}: ${m.days}`).join('\n');
      weekTa.value = p.weekdays.join(', ');
      holTa.value = p.holidays.map(x => `${x.m}.${x.d} ${x.name}`).join('\n');
      moonTa.value = p.moons.map(m => `${m.name}: ${m.cycle}, ${m.offset}`).join('\n');
      labelIn.value = p.yearLabel;
      // a kezdő hónap és a hét napja listája is az új sablonhoz igazodjon
      const keepM = Math.min(Number(monthSel.value) || 1, p.months.length), keepW = Math.min(Number(wdSel.value) || 0, p.weekdays.length - 1);
      monthSel.replaceChildren(...p.months.map((m, i) => h('option', { value: String(i + 1) }, m.name))); monthSel.value = String(keepM);
      wdSel.replaceChildren(...p.weekdays.map((w, i) => h('option', { value: String(i) }, w))); wdSel.value = String(keepW);
    });
    [monthsTa, weekTa, holTa, moonTa].forEach(t => t.addEventListener('input', () => { presetSel.value = 'custom'; }));

    function save() {
      const months = monthsTa.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const m = l.match(/^(.+?)\s*[:;]\s*(\d+)\s*$/);
        return m ? { name: m[1].trim().slice(0, 40), days: Math.max(1, Math.min(400, Number(m[2]))) } : null;
      });
      if (!months.length || months.some(x => !x)) { msg.textContent = '⚠ A hónapok formája soronként: „Név: napok száma” (pl. Fagyhó: 30).'; return; }
      const weekdays = weekTa.value.split(/[,\n]/).map(s => s.trim()).filter(Boolean).slice(0, 20);
      if (!weekdays.length) { msg.textContent = '⚠ Adj meg legalább egy napnevet a héthez.'; return; }
      const holidays = holTa.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const m = l.match(/^(\d+)\.(\d+)\.?\s+(.+)$/);
        return m ? { m: Number(m[1]), d: Number(m[2]), name: m[3].trim().slice(0, 60) } : null;
      }).filter(Boolean);
      const moons = moonTa.value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
        const m = l.match(/^(.+?)\s*:\s*([\d.,]+)\s*(?:[,;]\s*(-?\d+))?\s*$/);
        return m ? { name: m[1].trim().slice(0, 30), cycle: Number(m[2].replace(',', '.')), offset: Number(m[3] || 0) } : null;
      }).filter(m => m && m.cycle > 1);
      A.pushHistory('Naptár beállítás');
      const c2 = state().calendar;
      Object.assign(c2, {
        preset: presetSel.value, months, weekdays, holidays, moons,
        startYear: Math.round(Number(yearIn.value)) || 0, yearLabel: labelIn.value.trim(),
        startMonth: Math.min(months.length, Number(monthSel.value) || 1), startDay: Number(dayIn.value) || 1,
        startWeekday: Math.min(weekdays.length - 1, Number(wdSel.value) || 0), climate: climSel.value
      });
      cal(); A.save(); render();
      A.setStatus('Naptár elmentve.');
    }

    const fld = (label, input) => h('label', { class: 'field' }, label, input);
    box.append(
      fld('Sablon', presetSel),
      fld('Hónapok (soronként: Név: napok)', monthsTa),
      fld('A hét napjai (vesszővel)', weekTa),
      h('div', { class: 'row gap' }, h('label', { class: 'field grow' }, 'Kezdő év', yearIn), h('label', { class: 'field grow' }, 'Év utótag', labelIn)),
      h('p', { class: 'hint' }, 'Az „1. nap” a Játékidőben ennek a dátumnak felel meg:'),
      h('div', { class: 'row gap' }, h('label', { class: 'field grow' }, 'Hónap', monthSel), h('label', { class: 'field tiny' }, 'Nap', dayIn)),
      fld('Az 1. nap a hét melyik napja', wdSel),
      fld('Ünnepek (soronként: hónap.nap Név)', holTa),
      fld('Holdak (soronként: Név: ciklus napokban, eltolás)', moonTa),
      fld('Éghajlat (az időjáráshoz)', climSel),
      h('button', { type: 'button', class: 'full', onclick: save }, 'Mentés'),
      msg);
    return box;
  }

  // ── Frissítés ────────────────────────────────────────────────────
  // A Játékidő gombjai az extras.js-ben vannak; a kattintásuk után nézzük meg, váltott-e a nap.
  document.addEventListener('click', e => {
    if (e.target.closest('[data-clock], #clockResetBtn, #clockNextDawnBtn')) setTimeout(() => { checkDayChange(); render(); }, 0);
  });
  document.addEventListener('feli:sync', () => {
    // kampányváltáskor az új kampány napjától indulunk (nem számít napváltásnak)
    const s = state();
    if (s !== lastState) { lastState = s; lastSeenDay = null; }
    checkDayChange(); render();
  });
  let lastState = state();
  window.FeliCalendar = { render, newWeather, announceDay, dateText: () => { const c = cal(); return dateText(c, dateFor(c, dayIndex())); } };
  render();
})();
