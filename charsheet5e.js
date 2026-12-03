'use strict';
// 5E karakterlap a VTT-ben: lebegő, húzható ablak(ok), a kampány karakteréhez (state.characters) kötve.
//  • Adat: character.dnd5e + a karakter alapmezői (név, játékos, faj, kaszt, szint, AC, HP, képességpontok),
//    így a jobb oldali „Karakterlapok” panel és ez a lap mindig ugyanazt mutatja.
//  • Token: a token-szerkesztő „Karakter” választójával vagy a 📜 körmenü-gombbal köthető hozzá.
//    A HP és a haláldobások a kötött tokenekkel együtt mozognak.
//  • PDF import: a hivatalos kitölthető 5E karakterlap (5E_CharacterSheet_Fillable.pdf) mezőit olvassa be.
//  • Kattintás egy képességre / mentőre / skillre / támadásra: dobás a chatbe (Shift = előny, Alt/Ctrl = hátrány).
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const S = () => A.getState();
  const canEdit = () => S().role === 'gm' && !A.isPlayerWindow();
  const isCain = () => S().system === 'cain';
  const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeImg = src => { const s = String(src || '').trim(); return /^(data:image\/|blob:|https?:\/\/)/i.test(s) ? s : ''; };
  const num = v => { const n = parseInt(String(v ?? '').replace(/[^\d-]/g, ''), 10); return Number.isFinite(n) ? n : null; };
  const sign = n => (n >= 0 ? '+' : '−') + Math.abs(n);

  const ABILS = [
    ['str', 'Erő', 'STR'], ['dex', 'Ügyesség', 'DEX'], ['con', 'Állóképesség', 'CON'],
    ['int', 'Intelligencia', 'INT'], ['wis', 'Bölcsesség', 'WIS'], ['cha', 'Karizma', 'CHA']
  ];
  // [kulcs, magyar név, eredeti név, képesség, PDF mező, PDF jelölőnégyzet]
  const SKILLS = [
    ['acrobatics', 'Akrobatika', 'Acrobatics', 'dex', 'Acrobatics', 23],
    ['animal', 'Állatidomítás', 'Animal Handling', 'wis', 'Animal', 24],
    ['arcana', 'Mágiaismeret', 'Arcana', 'int', 'Arcana', 25],
    ['athletics', 'Atlétika', 'Athletics', 'str', 'Athletics', 26],
    ['deception', 'Megtévesztés', 'Deception', 'cha', 'Deception', 27],
    ['history', 'Történelem', 'History', 'int', 'History', 28],
    ['insight', 'Éleslátás', 'Insight', 'wis', 'Insight', 29],
    ['intimidation', 'Megfélemlítés', 'Intimidation', 'cha', 'Intimidation', 30],
    ['investigation', 'Nyomozás', 'Investigation', 'int', 'Investigation', 31],
    ['medicine', 'Gyógyítás', 'Medicine', 'wis', 'Medicine', 32],
    ['nature', 'Természetismeret', 'Nature', 'int', 'Nature', 33],
    ['perception', 'Észlelés', 'Perception', 'wis', 'Perception', 34],
    ['performance', 'Előadás', 'Performance', 'cha', 'Performance', 35],
    ['persuasion', 'Meggyőzés', 'Persuasion', 'cha', 'Persuasion', 36],
    ['religion', 'Vallásismeret', 'Religion', 'int', 'Religion', 37],
    ['sleight', 'Kézügyesség', 'Sleight of Hand', 'dex', 'SleightofHand', 38],
    ['stealth', 'Lopakodás', 'Stealth', 'dex', 'Stealth', 39],
    ['survival', 'Túlélés', 'Survival', 'wis', 'Survival', 40]
  ];
  const SAVE_BOXES = { str: 11, dex: 18, con: 19, int: 20, wis: 21, cha: 22 };
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  // A hivatalos lap varázslat-mezői szintenként, fentről lefelé (név, „felkészítve” jelölő).
  const SPELL_ROWS = {
    0: { n: [1014, 1016, 1017, 1018, 1019, 1020, 1021, 1022], c: [] },
    1: { n: [1015, ...range(1023, 1033)], c: [251, 309, ...range(3010, 3019)] },
    2: { n: [1046, ...range(1034, 1045)], c: [313, 310, ...range(3020, 3030)] },
    3: { n: [1048, 1047, ...range(1049, 1059)], c: [315, 314, ...range(3031, 3041)] },
    4: { n: [1061, 1060, ...range(1062, 1072)], c: [317, 316, ...range(3042, 3052)] },
    5: { n: [1074, 1073, ...range(1075, 1081)], c: [319, 318, ...range(3053, 3059)] },
    6: { n: [1083, 1082, ...range(1084, 1090)], c: [321, 320, ...range(3060, 3066)] },
    7: { n: [1092, 1091, ...range(1093, 1099)], c: [323, 322, ...range(3067, 3073)] },
    8: { n: [10101, 10100, ...range(10102, 10106)], c: [325, 324, ...range(3074, 3078)] },
    9: { n: [10108, 10107, 10109, 101010, 101011, 101012, 101013], c: [327, 326, ...range(3079, 3083)] }
  };
  const TABS = [['main', '⚔️ Harc'], ['spells', '✨ Varázslatok'], ['gear', '🎒 Felszerelés'], ['story', '📖 Jellem & háttér']];

  // ── Adatmodell ────────────────────────────────────────────────────────────
  function blank() {
    const slots = {}, spells = {};
    for (let l = 1; l <= 9; l++) slots[l] = { total: 0, used: 0 };
    for (let l = 0; l <= 9; l++) spells[l] = [];
    return {
      background: '', alignment: '', xp: '', inspiration: false, profBonus: '', initiative: '', speed: '',
      hpTemp: '', hitDice: '', hitDiceTotal: '', death: { s: 0, f: 0 },
      saves: {}, skills: {}, attacks: [], attacksNotes: '', profLang: '', equipment: '',
      coins: { cp: '', sp: '', ep: '', gp: '', pp: '' }, treasure: '',
      personality: '', ideals: '', bonds: '', flaws: '', features: '', extraFeatures: '',
      age: '', height: '', weight: '', eyes: '', skin: '', hair: '', backstory: '', allies: '', faction: '',
      spellClass: '', spellAbility: '', spellDC: '', spellAtk: '', slots, spells, portrait: ''
    };
  }
  function sheet(ch) {
    const b = blank();
    const d = ch.dnd5e && typeof ch.dnd5e === 'object' ? ch.dnd5e : (ch.dnd5e = {});
    for (const k of Object.keys(b)) if (d[k] === undefined || d[k] === null) d[k] = b[k];
    if (typeof d.death !== 'object') d.death = { s: 0, f: 0 };
    ['saves', 'skills', 'coins'].forEach(k => { if (typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = b[k]; });
    if (!Array.isArray(d.attacks)) d.attacks = [];
    if (typeof d.slots !== 'object') d.slots = b.slots;
    if (typeof d.spells !== 'object') d.spells = b.spells;
    for (let l = 1; l <= 9; l++) if (!d.slots[l] || typeof d.slots[l] !== 'object') d.slots[l] = { total: 0, used: 0 };
    for (let l = 0; l <= 9; l++) if (!Array.isArray(d.spells[l])) d.spells[l] = [];
    ch.stats = ch.stats || {};
    return d;
  }

  // ── Számított értékek ─────────────────────────────────────────────────────
  const score = (ch, k) => { const n = num(ch.stats?.[k]); return n == null ? 10 : n; };
  const mod = (ch, k) => Math.floor((score(ch, k) - 10) / 2);
  const level = ch => Math.max(1, Math.min(20, num(ch.level) || 1));
  function pb(ch) { const o = num(sheet(ch).profBonus); return o != null ? o : 2 + Math.floor((level(ch) - 1) / 4); }
  const saveBonus = (ch, k) => mod(ch, k) + (sheet(ch).saves[k] ? pb(ch) : 0);
  function skillBonus(ch, key) {
    const s = SKILLS.find(x => x[0] === key);
    return mod(ch, s[3]) + (Number(sheet(ch).skills[key]) || 0) * pb(ch);
  }
  function initBonus(ch) { const o = num(sheet(ch).initiative); return o != null ? o : mod(ch, 'dex'); }
  function spellDC(ch) { const d = sheet(ch), o = num(d.spellDC); if (o != null) return o; return d.spellAbility ? 8 + pb(ch) + mod(ch, d.spellAbility) : null; }
  function spellAtk(ch) { const d = sheet(ch), o = num(d.spellAtk); if (o != null) return o; return d.spellAbility ? pb(ch) + mod(ch, d.spellAbility) : null; }

  // ── Tokenek ───────────────────────────────────────────────────────────────
  function linkedTokens(ch) {
    const out = [];
    (S().scenes || []).forEach(sc => (sc.tokens || []).forEach(t => { if (t.characterId === ch.id) out.push(t); }));
    return out;
  }
  function primaryToken(ch, win) {
    const all = linkedTokens(ch);
    if (win && win.tokenId) { const t = all.find(x => x.id === win.tokenId); if (t) return t; }
    const active = A.activeScene();
    return all.find(t => (active.tokens || []).includes(t)) || all[0] || null;
  }
  function currentHp(ch, win) {
    const t = primaryToken(ch, win);
    if (t) return { hp: num(t.hp) ?? 0, max: num(t.maxHp) ?? num(ch.maxHp) ?? 0 };
    return { hp: num(ch.hp) ?? 0, max: num(ch.maxHp) ?? 0 };
  }
  function setHp(ch, hp, max) {
    const m = Math.max(0, max ?? num(ch.maxHp) ?? 0);
    const h = Math.max(0, Math.min(m || hp, hp));
    ch.hp = h; ch.maxHp = m;
    linkedTokens(ch).forEach(t => { t.hp = h; t.maxHp = m || null; });
  }
  function deathOf(ch, win) {
    const t = primaryToken(ch, win);
    return t && t.deathSaves ? t.deathSaves : sheet(ch).death;
  }
  function setDeath(ch, s, f) {
    sheet(ch).death = { s, f };
    linkedTokens(ch).forEach(t => { t.deathSaves = { s, f }; });
  }

  // ── Dobások ───────────────────────────────────────────────────────────────
  function rollD20(ch, label, bonus, ev) {
    const mode = ev && ev.shiftKey ? 'adv' : (ev && (ev.altKey || ev.ctrlKey || ev.metaKey) ? 'dis' : null);
    const a = 1 + Math.floor(Math.random() * 20), b = 1 + Math.floor(Math.random() * 20);
    const who = ch.name || 'Karakter';
    const modTxt = bonus ? (bonus > 0 ? ` + ${bonus}` : ` - ${Math.abs(bonus)}`) : '';
    const expr = `1d20${bonus ? (bonus > 0 ? '+' + bonus : bonus) : ''}`;
    let text, total, anim;
    if (mode) {
      const kept = mode === 'adv' ? (a >= b ? 0 : 1) : (a <= b ? 0 : 1);
      const raw = kept === 0 ? a : b;
      total = raw + bonus;
      text = `${label}: ${mode === 'adv' ? 'Előny' : 'Hátrány'} ${expr}: [${a}, ${b}] → ${raw}${modTxt} = ${total}`;
      anim = { sides: 20, values: [a, b], kept, mod: bonus, total, mode };
    } else {
      total = a + bonus;
      text = `${label}: ${expr}: [${a}]${modTxt} = ${total}`;
      anim = { sides: 20, values: [a], kept: null, mod: bonus, total, mode: null };
    }
    A.addChat('roll', who, text);
    document.dispatchEvent(new CustomEvent('feli:roll', { detail: { who, ...anim, hidden: false } }));
    A.setStatus(`${who} – ${text}`);
  }
  function rollDamage(ch, label, txt) {
    const m = String(txt || '').replace(/\s+/g, '').match(/^(\d*d\d+(?:[+-]\d+)?)/i);
    if (!m) return;
    A.rollTokenAction({ name: ch.name || 'Karakter' }, { name: `${label} sebzés`, formula: m[1] });
  }

  // ── Ablakok ───────────────────────────────────────────────────────────────
  const wins = new Map(); // charId -> { el, charId, tokenId, tab }
  let zTop = 8600;
  const GEO_KEY = 'charsheet5e.ablak';
  function readGeo() { try { return JSON.parse(localStorage.getItem(GEO_KEY) || 'null'); } catch { return null; } }
  function writeGeo(el) {
    try { localStorage.setItem(GEO_KEY, JSON.stringify({ w: el.offsetWidth, h: el.offsetHeight })); } catch { /* nem kritikus */ }
  }
  const viewW = () => window.innerWidth / A.uiZoom();
  const viewH = () => window.innerHeight / A.uiZoom();

  function open(charId, opts = {}) {
    const ch = A.characterById(charId);
    if (!ch) return false;
    sheet(ch);
    let win = wins.get(charId);
    if (win) {
      if (opts.tokenId) win.tokenId = opts.tokenId;
      win.el.classList.remove('min');
      front(win);
      renderWin(win);
      return true;
    }
    const el = document.createElement('section');
    el.className = 'cs5e-win';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '5E karakterlap');
    if (A.standalone) {
      // Önálló oldalon (karakterlapok.html): egyszerre egy lap, középre igazított nagy ablakként
      [...wins.values()].forEach(close);
      el.classList.add('docked');
    } else {
      const geo = readGeo();
      const w = Math.min(geo?.w || 940, viewW() - 24), h = Math.min(geo?.h || 760, viewH() - 24);
      const n = wins.size;
      el.style.width = w + 'px';
      el.style.height = h + 'px';
      el.style.left = Math.max(8, (viewW() - w) / 2 + n * 28) + 'px';
      el.style.top = Math.max(8, (viewH() - h) / 2 + n * 28) + 'px';
    }
    document.body.appendChild(el);
    win = { el, charId, tokenId: opts.tokenId || null, tab: 'main' };
    wins.set(charId, win);
    wireWin(win);
    front(win);
    renderWin(win);
    return true;
  }
  function close(win) {
    if (!win) return;
    wins.delete(win.charId);
    win.el.classList.add('closing');
    setTimeout(() => win.el.remove(), 180);
    if (A.onSheetClose) A.onSheetClose(win.charId);
  }
  function front(win) { win.el.style.zIndex = String(++zTop); }

  function wireWin(win) {
    const el = win.el;
    el.addEventListener('pointerdown', () => front(win), true);
    // Húzás a fejlécnél (gombokon és mezőkön nem)
    el.addEventListener('pointerdown', e => {
      const head = e.target.closest('.cs5e-head');
      if (!head || e.target.closest('button, input, select, textarea, label') || e.button !== 0) return;
      if (matchMedia('(max-width: 760px)').matches || el.classList.contains('docked')) return;
      const z = A.uiZoom(), sx = e.clientX, sy = e.clientY, l0 = el.offsetLeft, t0 = el.offsetTop;
      head.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
      const move = ev => {
        const l = Math.max(-el.offsetWidth + 120, Math.min(viewW() - 120, l0 + (ev.clientX - sx) / z));
        const t = Math.max(0, Math.min(viewH() - 44, t0 + (ev.clientY - sy) / z));
        el.style.left = l + 'px'; el.style.top = t + 'px';
      };
      const up = () => { el.classList.remove('dragging'); head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up); };
      head.addEventListener('pointermove', move);
      head.addEventListener('pointerup', up);
      head.addEventListener('pointercancel', up);
    });
    if ('ResizeObserver' in window) {
      let t = 0;
      new ResizeObserver(() => { el.classList.toggle('narrow', el.offsetWidth < 840); clearTimeout(t); t = setTimeout(() => { if (wins.has(win.charId) && !el.classList.contains('min') && !el.classList.contains('docked')) writeGeo(el); }, 300); }).observe(el);
    }
    el.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(win); return; }
      // A VTT gyorsbillentyűi ne fussanak le gépelés közben
      if (e.target.matches('input, textarea, select')) e.stopPropagation();
    });
    el.addEventListener('click', e => onClick(win, e));
    el.addEventListener('input', e => onInput(win, e));
    el.addEventListener('change', e => onChange(win, e));
    // PDF ráhúzása az ablakra
    el.addEventListener('dragover', e => { if (canEdit() && [...(e.dataTransfer?.items || [])].some(i => i.kind === 'file')) { e.preventDefault(); el.classList.add('drop'); } });
    el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('drop'); });
    el.addEventListener('drop', e => {
      el.classList.remove('drop');
      const f = [...(e.dataTransfer?.files || [])].find(x => /pdf$/i.test(x.type) || /\.pdf$/i.test(x.name));
      if (!f || !canEdit()) return;
      e.preventDefault();
      importInto(A.characterById(win.charId), f, win);
    });
  }

  // ── Kirajzolás ────────────────────────────────────────────────────────────
  const ed = () => (canEdit() ? '' : 'disabled');
  function fld(label, path, value, opts = {}) {
    const type = opts.type || 'text';
    const attrs = `data-f="${path}" ${ed()} ${opts.ph ? `placeholder="${esc(opts.ph)}"` : ''} ${opts.min != null ? `min="${opts.min}"` : ''}`;
    const input = opts.area
      ? `<textarea ${attrs} rows="${opts.rows || 4}">${esc(value)}</textarea>`
      : `<input type="${type}" value="${esc(value)}" ${attrs}>`;
    return `<label class="cs5e-fld ${opts.cls || ''}"><span>${label}</span>${input}</label>`;
  }

  function renderWin(win) {
    const ch = A.characterById(win.charId);
    if (!ch) { close(win); return; }
    const d = sheet(ch);
    const body = win.el.querySelector('.cs5e-body');
    const scroll = body ? body.scrollTop : 0;
    const tok = primaryToken(ch, win);
    const portrait = safeImg(d.portrait) || safeImg(tok?.imageSrc);
    const linked = linkedTokens(ch).length;
    const gm = canEdit();
    const initials = (ch.name || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
    win.el.innerHTML = `
      <header class="cs5e-head">
        <div class="cs5e-portrait" title="${gm ? 'Portré cseréje' : ''}">
          ${portrait ? `<img src="${esc(portrait)}" alt="">` : `<span>${esc(initials)}</span>`}
          ${gm ? '<label class="cs5e-portrait-up">📷<input type="file" accept="image/*" data-act="portrait" hidden></label>' : ''}
        </div>
        <div class="cs5e-title">
          <input class="cs5e-name" value="${esc(ch.name)}" data-f="c.name" ${ed()} aria-label="Karakter neve">
          <div class="cs5e-sub">
            <span>${esc([ch.ancestry, [ch.className, ch.level !== '' ? `${ch.level}. szint` : ''].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || '5E karakterlap')}</span>
            ${A.standalone ? '' : `<span class="cs5e-link" title="A karakterhez kötött tokenek száma (az összes jelenetben)">${linked ? `🔗 ${linked} token` : '🔗 nincs token'}</span>`}
          </div>
        </div>
        <div class="cs5e-tools">
          ${gm ? `<label class="cs5e-btn" title="A hivatalos kitölthető 5E karakterlap (PDF) mezőinek beolvasása. Az ablakra is ráhúzhatod.">📄 PDF import<input type="file" accept="application/pdf,.pdf" data-act="pdf" hidden></label>
          <button type="button" class="cs5e-btn" data-act="rest" title="HP max., ideiglenes HP 0, varázslatslotok és haláldobások nullázása">🌙 Hosszú pihenő</button>
          ${A.standalone ? '' : `<button type="button" class="cs5e-btn" data-act="public" title="Látszik-e a játékos nézetben">${ch.publicToPlayers ? '👁 Játékosoknak látható' : '🚫 Csak GM'}</button>`}` : ''}
          ${A.sheetExtraTools ? A.sheetExtraTools(ch) : ''}
          <button type="button" class="cs5e-ico" data-act="min" title="Kis méret / vissza">▁</button>
          <button type="button" class="cs5e-ico danger" data-act="close" title="Bezárás (Esc)">✕</button>
        </div>
      </header>
      <nav class="cs5e-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" class="${win.tab === k ? 'on' : ''}" aria-selected="${win.tab === k}">${l}</button>`).join('')}</nav>
      <div class="cs5e-body" data-tabbody="${win.tab}">${renderTab(win, ch, d)}</div>
      <div class="cs5e-drop-hint">📄 Engedd el a PDF-et a beolvasáshoz</div>`;
    const nb = win.el.querySelector('.cs5e-body');
    nb.scrollTop = scroll;
    refresh(win);
  }

  function renderTab(win, ch, d) {
    if (win.tab === 'spells') return renderSpells(ch, d);
    if (win.tab === 'gear') return renderGear(ch, d);
    if (win.tab === 'story') return renderStory(ch, d);
    return renderMain(win, ch, d);
  }

  function renderMain(win, ch, d) {
    const gm = canEdit();
    const hp = currentHp(ch, win), death = deathOf(ch, win);
    const pct = hp.max > 0 ? Math.max(0, Math.min(100, hp.hp / hp.max * 100)) : 0;
    const profDot = (lvl, attr) => `<button type="button" class="cs5e-prof p${lvl}" ${attr} ${gm ? '' : 'disabled'} title="Jártasság: kattints a váltáshoz (nincs → jártas → szakértő)"></button>`;
    return `
      <section class="cs5e-ident">
        ${fld('Kaszt', 'c.className', ch.className, { ph: 'pl. Harcos' })}
        ${fld('Szint', 'c.level', ch.level, { type: 'number', min: 1, cls: 'n' })}
        ${fld('Faj / nép', 'c.ancestry', ch.ancestry)}
        ${fld('Háttér', 'd.background', d.background)}
        ${fld('Jellem', 'd.alignment', d.alignment, { ph: 'pl. Semleges jó' })}
        ${fld('XP', 'd.xp', d.xp, { cls: 'n' })}
        ${fld('Játékos', 'c.playerName', ch.playerName)}
      </section>
      <div class="cs5e-grid">
        <div class="cs5e-abils">
          ${ABILS.map(([k, hu, en]) => `
            <div class="cs5e-abil">
              <button type="button" class="cs5e-roll" data-roll="abil" data-k="${k}" title="${hu} próba (Shift: előny, Alt: hátrány)"><small>${en}</small><b data-calc="mod-${k}"></b><em>${hu}</em></button>
              <input type="number" min="1" max="30" value="${esc(ch.stats?.[k] ?? '')}" placeholder="10" data-f="c.stats.${k}" ${ed()} aria-label="${hu} pontszám">
            </div>`).join('')}
        </div>
        <div class="cs5e-col">
          <div class="cs5e-pills">
            <label class="cs5e-pill insp ${d.inspiration ? 'on' : ''}" title="Ihlet"><input type="checkbox" data-f="d.inspiration" ${d.inspiration ? 'checked' : ''} ${ed()}><span>✦</span>Ihlet</label>
            <label class="cs5e-pill" title="Jártassági bónusz – üresen a szintből számol"><b data-calc="pb"></b><input type="text" value="${esc(d.profBonus)}" data-f="d.profBonus" placeholder="auto" ${ed()}>Jártasság</label>
          </div>
          <div class="cs5e-box">
            <h4>Mentődobások</h4>
            ${ABILS.map(([k, hu]) => `<div class="cs5e-row">${profDot(d.saves[k] ? 1 : 0, `data-save="${k}"`)}<b data-calc="save-${k}"></b><button type="button" class="cs5e-roll txt" data-roll="save" data-k="${k}">${hu}</button></div>`).join('')}
          </div>
          <div class="cs5e-box">
            <h4>Készségek</h4>
            ${SKILLS.map(([k, hu, en, ab]) => `<div class="cs5e-row">${profDot(Number(d.skills[k]) || 0, `data-skill="${k}"`)}<b data-calc="skill-${k}"></b><button type="button" class="cs5e-roll txt" data-roll="skill" data-k="${k}" title="${en}">${hu} <small>${ab.toUpperCase()}</small></button></div>`).join('')}
          </div>
          <div class="cs5e-passive"><b data-calc="passive"></b><span>Passzív észlelés (Bölcsesség)</span></div>
        </div>
        <div class="cs5e-col">
          <div class="cs5e-combat">
            <label class="cs5e-shield" title="Páncélzat (AC)"><span>AC</span><input type="number" value="${esc(ch.ac)}" data-f="c.ac" ${ed()}></label>
            <button type="button" class="cs5e-stat cs5e-roll" data-roll="init" title="Kezdeményezés dobás"><span>Kezdem.</span><b data-calc="init"></b></button>
            <label class="cs5e-stat"><span>Sebesség</span><input type="text" value="${esc(d.speed)}" data-f="d.speed" placeholder="30 ft" ${ed()}></label>
          </div>
          <div class="cs5e-box cs5e-hp">
            <div class="cs5e-hp-top">
              <h4>Életerő</h4>
              <div class="cs5e-hp-bar"><i style="width:${pct}%"></i></div>
            </div>
            <div class="cs5e-hp-nums">
              <label><span>Jelenlegi</span><input type="number" min="0" value="${hp.hp}" data-hp="hp" ${ed()}></label>
              <i>/</i>
              <label><span>Max.</span><input type="number" min="0" value="${hp.max}" data-hp="max" ${ed()}></label>
              <label><span>Ideiglenes</span><input type="number" min="0" value="${esc(d.hpTemp)}" data-f="d.hpTemp" ${ed()}></label>
            </div>
            ${gm ? `<div class="cs5e-hp-quick"><input type="number" min="1" placeholder="érték" data-hpq aria-label="Sebzés vagy gyógyítás értéke"><button type="button" class="dmg" data-act="dmg">🗡 Sebzés</button><button type="button" class="heal" data-act="heal">✚ Gyógyítás</button></div>` : ''}
            <div class="cs5e-hp-foot">
              ${fld('Életkocka', 'd.hitDice', d.hitDice, { ph: 'pl. 3' })}
              ${fld('Összes', 'd.hitDiceTotal', d.hitDiceTotal, { ph: 'pl. 3d10' })}
              <div class="cs5e-death">
                <span>Haláldobás</span>
                <div title="Sikerek">✔ ${[1, 2, 3].map(i => `<button type="button" class="pip ok ${death.s >= i ? 'on' : ''}" data-death="s" data-i="${i}" ${gm ? '' : 'disabled'}></button>`).join('')}</div>
                <div title="Kudarcok">✖ ${[1, 2, 3].map(i => `<button type="button" class="pip bad ${death.f >= i ? 'on' : ''}" data-death="f" data-i="${i}" ${gm ? '' : 'disabled'}></button>`).join('')}</div>
              </div>
            </div>
          </div>
          <div class="cs5e-box">
            <div class="cs5e-box-head"><h4>Támadások</h4>${gm ? '<button type="button" class="cs5e-add" data-act="add-atk">+ Támadás</button>' : ''}</div>
            <div class="cs5e-atk-head"><span>Név</span><span>Találat</span><span>Sebzés / típus</span></div>
            ${d.attacks.length ? d.attacks.map(a => `
              <div class="cs5e-atk" data-id="${esc(a.id)}">
                <input value="${esc(a.name)}" data-atk="name" placeholder="Fegyver" ${ed()}>
                <input value="${esc(a.bonus)}" data-atk="bonus" placeholder="+5" ${ed()}>
                <input value="${esc(a.damage)}" data-atk="damage" placeholder="1d8+3 szúró" ${ed()}>
                <button type="button" class="cs5e-roll mini" data-roll="atk" title="Támadás + sebzés dobás">🎲</button>
                ${gm ? '<button type="button" class="cs5e-x" data-act="del-atk" title="Törlés">✕</button>' : ''}
              </div>`).join('') : '<p class="cs5e-empty">Még nincs támadás.</p>'}
            ${fld('Egyéb támadások és varázslás', 'd.attacksNotes', d.attacksNotes, { area: true, rows: 3 })}
          </div>
          <div class="cs5e-box">${fld('Egyéb jártasságok és nyelvek', 'd.profLang', d.profLang, { area: true, rows: 4 })}</div>
        </div>
      </div>`;
  }

  function renderSpells(ch, d) {
    const gm = canEdit();
    const lv = l => (l === 0 ? 'Trükkök (0. szint)' : `${l}. szint`);
    return `
      <section class="cs5e-spellhead">
        ${fld('Varázsló kaszt', 'd.spellClass', d.spellClass)}
        <label class="cs5e-fld"><span>Varázsképesség</span><select data-f="d.spellAbility" ${ed()}>
          <option value="">—</option>${ABILS.map(([k, hu]) => `<option value="${k}" ${d.spellAbility === k ? 'selected' : ''}>${hu}</option>`).join('')}
        </select></label>
        <label class="cs5e-big"><span>Mentő NF</span><b data-calc="sdc"></b><input value="${esc(d.spellDC)}" data-f="d.spellDC" placeholder="auto" ${ed()}></label>
        <label class="cs5e-big"><span>Varázstámadás</span><b data-calc="satk"></b><input value="${esc(d.spellAtk)}" data-f="d.spellAtk" placeholder="auto" ${ed()}></label>
        <button type="button" class="cs5e-btn" data-roll="spellatk" title="Varázstámadás dobás">🎲 Varázstámadás</button>
      </section>
      <div class="cs5e-spellgrid">
        ${range(0, 9).map(l => {
          const list = d.spells[l], slot = d.slots[l];
          if (!gm && l > 0 && !list.length && !(Number(slot?.total) > 0)) return '';
          return `<section class="cs5e-level" data-level="${l}">
            <header><b>${l === 0 ? '✧' : l}</b><span>${lv(l)}</span>
              ${l > 0 ? `<div class="cs5e-slots" title="Varázslatslotok: kattints egy pöttyre az elhasználáshoz">
                ${range(1, Math.max(0, Math.min(9, num(slot.total) || 0))).map(i => `<button type="button" class="slot ${i <= (num(slot.used) || 0) ? 'used' : ''}" data-slot="${l}" data-i="${i}" ${gm ? '' : 'disabled'}></button>`).join('')}
                <input type="number" min="0" max="9" value="${num(slot.total) || 0}" data-slottotal="${l}" title="Slotok száma" ${ed()}>
              </div>` : ''}
            </header>
            <div class="cs5e-spells">
              ${list.map(sp => `<div class="cs5e-spell" data-id="${esc(sp.id)}">
                ${l > 0 ? `<button type="button" class="prep ${sp.prep ? 'on' : ''}" data-act="prep" title="Felkészítve" ${gm ? '' : 'disabled'}></button>` : '<i class="dot">✧</i>'}
                <input value="${esc(sp.name)}" data-spell="name" placeholder="Varázslat neve" ${ed()}>
                ${gm ? '<button type="button" class="cs5e-x" data-act="del-spell" title="Törlés">✕</button>' : ''}
              </div>`).join('')}
              ${gm ? `<button type="button" class="cs5e-add ghost" data-act="add-spell" data-level="${l}">+ ${l === 0 ? 'Trükk' : 'Varázslat'}</button>` : (list.length ? '' : '<p class="cs5e-empty">—</p>')}
            </div>
          </section>`;
        }).join('')}
      </div>`;
  }

  function renderGear(ch, d) {
    const coins = [['cp', 'RP', 'réz'], ['sp', 'EP', 'ezüst'], ['ep', 'ElP', 'elektrum'], ['gp', 'AP', 'arany'], ['pp', 'PP', 'platina']];
    return `
      <div class="cs5e-gear">
        <section class="cs5e-coins">${coins.map(([k, en, hu]) => `<label class="cs5e-coin c-${k}"><span>${hu}</span><input value="${esc(d.coins[k])}" data-f="d.coins.${k}" placeholder="0" ${ed()}><small>${k.toUpperCase()}</small></label>`).join('')}</section>
        <div class="cs5e-box">${fld('Felszerelés', 'd.equipment', d.equipment, { area: true, rows: 14 })}</div>
        <div class="cs5e-box">${fld('Kincsek', 'd.treasure', d.treasure, { area: true, rows: 6 })}</div>
      </div>`;
  }

  function renderStory(ch, d) {
    return `
      <div class="cs5e-story">
        <section class="cs5e-looks">
          ${fld('Kor', 'd.age', d.age)}${fld('Magasság', 'd.height', d.height)}${fld('Testsúly', 'd.weight', d.weight)}
          ${fld('Szem', 'd.eyes', d.eyes)}${fld('Bőr', 'd.skin', d.skin)}${fld('Haj', 'd.hair', d.hair)}
        </section>
        <div class="cs5e-two">
          <div class="cs5e-box">
            ${fld('Személyiségjegyek', 'd.personality', d.personality, { area: true, rows: 3 })}
            ${fld('Eszmék', 'd.ideals', d.ideals, { area: true, rows: 2 })}
            ${fld('Kötelékek', 'd.bonds', d.bonds, { area: true, rows: 2 })}
            ${fld('Gyengeségek', 'd.flaws', d.flaws, { area: true, rows: 2 })}
          </div>
          <div class="cs5e-box">
            ${fld('Képességek és jellemvonások', 'd.features', d.features, { area: true, rows: 7 })}
            ${fld('További képességek', 'd.extraFeatures', d.extraFeatures, { area: true, rows: 4 })}
          </div>
        </div>
        <div class="cs5e-two">
          <div class="cs5e-box">${fld('Előtörténet', 'd.backstory', d.backstory, { area: true, rows: 9 })}</div>
          <div class="cs5e-box">
            ${fld('Frakció', 'd.faction', d.faction)}
            ${fld('Szövetségesek és szervezetek', 'd.allies', d.allies, { area: true, rows: 7 })}
          </div>
        </div>
      </div>`;
  }

  // Csak a számított értékeket és a nem fókuszban lévő mezőket frissíti (gépelés közben nincs újrarajzolás).
  function refresh(win) {
    const ch = A.characterById(win.charId);
    if (!ch) return;
    const set = (k, v) => { const e = win.el.querySelector(`[data-calc="${k}"]`); if (e) e.textContent = v; };
    ABILS.forEach(([k]) => { set('mod-' + k, sign(mod(ch, k))); set('save-' + k, sign(saveBonus(ch, k))); });
    SKILLS.forEach(([k]) => set('skill-' + k, sign(skillBonus(ch, k))));
    set('pb', sign(pb(ch)));
    set('passive', 10 + skillBonus(ch, 'perception'));
    set('init', sign(initBonus(ch)));
    const dc = spellDC(ch), at = spellAtk(ch);
    set('sdc', dc == null ? '—' : dc);
    set('satk', at == null ? '—' : sign(at));
    const hp = currentHp(ch, win);
    const bar = win.el.querySelector('.cs5e-hp-bar i');
    if (bar) {
      const p = hp.max > 0 ? Math.max(0, Math.min(100, hp.hp / hp.max * 100)) : 0;
      bar.style.width = p + '%';
      bar.parentElement.classList.toggle('low', p > 0 && p <= 30);
      bar.parentElement.classList.toggle('down', hp.max > 0 && hp.hp <= 0);
    }
    win.el.querySelectorAll('[data-hp]').forEach(i => { if (i !== document.activeElement) i.value = i.dataset.hp === 'hp' ? hp.hp : hp.max; });
  }

  // ── Szerkesztés ───────────────────────────────────────────────────────────
  let lastHistory = 0;
  function history(label) {
    const now = Date.now();
    if (now - lastHistory > 1500) A.pushHistory(label);
    lastHistory = now;
  }
  let sideT = 0;
  function sideRefresh() {
    clearTimeout(sideT);
    sideT = setTimeout(() => { try { A.renderCharacters(); A.renderCharacterEditor(); A.renderTokenEditor(); } catch { /* nem kritikus */ } }, 250);
  }
  function setPath(ch, path, value) {
    const [root, ...keys] = path.split('.');
    let o = root === 'c' ? ch : sheet(ch);
    for (let i = 0; i < keys.length - 1; i++) { if (typeof o[keys[i]] !== 'object' || !o[keys[i]]) o[keys[i]] = {}; o = o[keys[i]]; }
    o[keys.at(-1)] = value;
  }

  function onInput(win, e) {
    if (!canEdit()) return;
    const ch = A.characterById(win.charId);
    const t = e.target;
    if (!ch) return;
    if (t.dataset.f && t.type !== 'checkbox' && t.tagName !== 'SELECT') {
      history('5E karakterlap');
      const p = t.dataset.f;
      let v = t.value;
      if (p === 'c.level' || p === 'c.ac' || p.startsWith('c.stats.')) v = v === '' ? '' : Number(v);
      if (p === 'c.name') v = v.trim() ? v : 'Névtelen karakter';
      setPath(ch, p, v);
      A.save();
      refresh(win);
      if (p.startsWith('c.')) { sideRefresh(); if (p === 'c.name' || p === 'c.ancestry' || p === 'c.className' || p === 'c.level') updateSub(win, ch); }
      return;
    }
    if (t.dataset.atk) {
      const a = sheet(ch).attacks.find(x => x.id === t.closest('[data-id]')?.dataset.id);
      if (a) { history('5E támadás'); a[t.dataset.atk] = t.value; A.save(); }
      return;
    }
    if (t.dataset.spell) {
      const l = t.closest('[data-level]')?.dataset.level;
      const sp = sheet(ch).spells[l]?.find(x => x.id === t.closest('[data-id]')?.dataset.id);
      if (sp) { history('5E varázslat'); sp.name = t.value; A.save(); }
    }
  }

  function onChange(win, e) {
    const ch = A.characterById(win.charId);
    const t = e.target;
    if (!ch) return;
    if (t.dataset.act === 'pdf') { const f = t.files?.[0]; t.value = ''; if (f) importInto(ch, f, win); return; }
    if (t.dataset.act === 'portrait') {
      const f = t.files?.[0]; t.value = '';
      if (!f || !canEdit()) return;
      A.fileToDataUrl(f, { maxDimension: 600, quality: 0.9 }).then(src => { A.pushHistory('5E portré'); sheet(ch).portrait = src; A.save(); renderWin(win); });
      return;
    }
    if (!canEdit()) return;
    if (t.dataset.f && (t.type === 'checkbox' || t.tagName === 'SELECT')) {
      A.pushHistory('5E karakterlap');
      setPath(ch, t.dataset.f, t.type === 'checkbox' ? t.checked : t.value);
      A.save();
      if (t.type === 'checkbox') t.closest('.cs5e-pill')?.classList.toggle('on', t.checked);
      refresh(win);
      return;
    }
    if (t.dataset.hp) {
      A.pushHistory('5E HP');
      const cur = currentHp(ch, win);
      const v = Math.max(0, Number(t.value) || 0);
      if (t.dataset.hp === 'hp') setHp(ch, v, cur.max); else setHp(ch, Math.min(cur.hp, v), v);
      A.save(); A.render(); sideRefresh(); refresh(win);
      return;
    }
    if (t.dataset.slottotal) {
      A.pushHistory('5E slotok');
      const s = sheet(ch).slots[t.dataset.slottotal];
      s.total = Math.max(0, Math.min(9, Number(t.value) || 0));
      s.used = Math.min(num(s.used) || 0, s.total);
      A.save(); renderWin(win);
    }
  }

  function updateSub(win, ch) {
    const s = win.el.querySelector('.cs5e-sub span');
    if (s) s.textContent = [ch.ancestry, [ch.className, ch.level !== '' ? `${ch.level}. szint` : ''].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || '5E karakterlap';
  }

  function onClick(win, e) {
    const ch = A.characterById(win.charId);
    if (!ch) return;
    const d = sheet(ch);
    const b = e.target.closest('button, [data-tab]');
    if (!b || !win.el.contains(b)) return;
    if (b.dataset.tab) { win.tab = b.dataset.tab; renderWin(win); const nb = win.el.querySelector('.cs5e-body'); nb.scrollTop = 0; nb.classList.add('anim'); return; }
    const act = b.dataset.act, roll = b.dataset.roll;
    if (act === 'close') { close(win); return; }
    if (act === 'min') { win.el.classList.toggle('min'); return; }
    // A befogadó oldal saját gombjai (pl. karakterlapok.html: VTT-be, wikibe, törlés)
    if (act && act.startsWith('host-') && A.sheetAction) { A.sheetAction(act.slice(5), ch, win, b); return; }
    if (roll) {
      const k = b.dataset.k;
      if (roll === 'abil') rollD20(ch, `${ABILS.find(a => a[0] === k)[1]} próba`, mod(ch, k), e);
      else if (roll === 'save') rollD20(ch, `${ABILS.find(a => a[0] === k)[1]} mentő`, saveBonus(ch, k), e);
      else if (roll === 'skill') rollD20(ch, SKILLS.find(s => s[0] === k)[1], skillBonus(ch, k), e);
      else if (roll === 'init') rollD20(ch, 'Kezdeményezés', initBonus(ch), e);
      else if (roll === 'spellatk') { const at = spellAtk(ch); if (at == null) A.setStatus('Előbb válaszd ki a varázsképességet.'); else rollD20(ch, 'Varázstámadás', at, e); }
      else if (roll === 'atk') {
        const a = d.attacks.find(x => x.id === b.closest('[data-id]')?.dataset.id);
        if (a) { rollD20(ch, a.name || 'Támadás', num(a.bonus) || 0, e); rollDamage(ch, a.name || 'Támadás', a.damage); }
      }
      return;
    }
    if (!canEdit()) return;
    if (act === 'public') { A.pushHistory('Karakterlap láthatóság'); ch.publicToPlayers = !ch.publicToPlayers; A.save(); A.syncUi(); renderWin(win); return; }
    if (act === 'rest') {
      if (!confirm(`Hosszú pihenő: ${ch.name}\nHP maximumra, ideiglenes HP, varázslatslotok és haláldobások nullázva.`)) return;
      A.pushHistory('Hosszú pihenő');
      const cur = currentHp(ch, win);
      setHp(ch, cur.max, cur.max);
      d.hpTemp = '';
      for (let l = 1; l <= 9; l++) d.slots[l].used = 0;
      setDeath(ch, 0, 0);
      A.save(); A.render(); sideRefresh(); renderWin(win);
      A.addChat('system', 'Rendszer', `🌙 ${ch.name} kipihente magát (hosszú pihenő).`);
      return;
    }
    if (act === 'dmg' || act === 'heal') {
      const inp = win.el.querySelector('[data-hpq]');
      const v = Math.max(0, Math.floor(Number(inp?.value) || 0));
      if (!v) { inp?.focus(); return; }
      A.pushHistory(act === 'dmg' ? '5E sebzés' : '5E gyógyítás');
      const cur = currentHp(ch, win);
      let hp = cur.hp;
      if (act === 'dmg') {
        let rest = v;
        const temp = num(d.hpTemp) || 0;
        if (temp > 0) { const used = Math.min(temp, rest); d.hpTemp = temp - used || ''; rest -= used; }
        hp = Math.max(0, hp - rest);
      } else hp = Math.min(cur.max || hp + v, hp + v);
      const tok = primaryToken(ch, win);
      setHp(ch, hp, cur.max);
      if (tok && (A.activeScene().tokens || []).includes(tok)) {
        // Lebegő szám és találat-effekt a térképen: a VTT saját függvénye fut a régi HP-ról, utána visszaáll a kiszámolt érték.
        try { const keep = tok.hp; tok.hp = cur.hp; A.applyHpChange(tok, act === 'dmg' ? cur.hp - hp : hp - cur.hp, act === 'dmg' ? 'damage' : 'heal', '5E lap'); tok.hp = keep; } catch { /* nem kritikus */ }
      }
      if (inp) inp.value = '';
      A.save(); A.render(); sideRefresh(); renderWin(win);
      return;
    }
    if (b.dataset.save) { A.pushHistory('5E mentő jártasság'); d.saves[b.dataset.save] = !d.saves[b.dataset.save]; A.save(); b.className = `cs5e-prof p${d.saves[b.dataset.save] ? 1 : 0}`; refresh(win); return; }
    if (b.dataset.skill) { A.pushHistory('5E készség jártasság'); const k = b.dataset.skill; d.skills[k] = ((Number(d.skills[k]) || 0) + 1) % 3; A.save(); b.className = `cs5e-prof p${d.skills[k]}`; refresh(win); return; }
    if (b.dataset.death) {
      A.pushHistory('Haláldobás');
      const cur = deathOf(ch, win), i = Number(b.dataset.i);
      const s = b.dataset.death === 's' ? (cur.s >= i ? i - 1 : i) : cur.s;
      const f = b.dataset.death === 'f' ? (cur.f >= i ? i - 1 : i) : cur.f;
      setDeath(ch, s, f);
      A.save(); A.render(); renderWin(win);
      return;
    }
    if (b.dataset.slot) {
      A.pushHistory('Varázslatslot');
      const s = d.slots[b.dataset.slot], i = Number(b.dataset.i);
      s.used = (num(s.used) || 0) >= i ? i - 1 : i;
      A.save(); renderWin(win);
      return;
    }
    if (act === 'add-atk') { A.pushHistory('5E támadás'); d.attacks.push({ id: A.uid(), name: '', bonus: '', damage: '' }); A.save(); renderWin(win); win.el.querySelector('.cs5e-atk:last-of-type input')?.focus(); return; }
    if (act === 'del-atk') { A.pushHistory('5E támadás törlés'); const id = b.closest('[data-id]')?.dataset.id; d.attacks = d.attacks.filter(a => a.id !== id); A.save(); renderWin(win); return; }
    if (act === 'add-spell') {
      A.pushHistory('5E varázslat');
      const l = b.dataset.level;
      d.spells[l].push({ id: A.uid(), name: '', prep: false });
      A.save(); renderWin(win);
      const rows = win.el.querySelectorAll(`[data-level="${l}"] .cs5e-spell input`);
      rows[rows.length - 1]?.focus();
      return;
    }
    if (act === 'del-spell' || act === 'prep') {
      const l = b.closest('[data-level]')?.dataset.level, id = b.closest('[data-id]')?.dataset.id;
      A.pushHistory('5E varázslat');
      if (act === 'del-spell') d.spells[l] = d.spells[l].filter(x => x.id !== id);
      else { const sp = d.spells[l].find(x => x.id === id); if (sp) sp.prep = !sp.prep; }
      A.save(); renderWin(win);
    }
  }

  // ── PDF beolvasás (kitölthető űrlap mezői) ─────────────────────────────────
  const PDF = (() => {
    function latin1(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return s; }
    async function inflate(bytes) {
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
      const parts = []; let n = 0;
      try { for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; } }
      catch (err) { if (!n) throw err; } // a stream végi „szemét” nem baj, ha az adat megvan
      const out = new Uint8Array(n); let o = 0;
      parts.forEach(p => { out.set(p, o); o += p.length; });
      return out;
    }
    function scan(s) {
      const objs = new Map(), streams = [];
      const put = (num, body, pos) => { const old = objs.get(num); if (!old || old.pos <= pos) objs.set(num, { body, pos }); };
      const re = /(\d+)\s+\d+\s+obj\b/g;
      let m;
      while ((m = re.exec(s))) {
        const num = +m[1], p = m.index + m[0].length;
        const ei = s.indexOf('endobj', p);
        if (ei < 0) break;
        const si = s.indexOf('stream', p);
        if (si >= 0 && si < ei) {
          const dict = s.slice(p, si);
          let ds = si + 6;
          if (s[ds] === '\r') ds++;
          if (s[ds] === '\n') ds++;
          const lm = /\/Length\s+(\d+)\b(?!\s+\d+\s+R)/.exec(dict);
          let de = lm ? ds + Number(lm[1]) : -1;
          if (de < 0 || s.slice(de, de + 24).indexOf('endstream') < 0) de = s.indexOf('endstream', ds);
          put(num, dict, m.index);
          streams.push({ dict, ds, de, pos: m.index });
          const end = s.indexOf('endobj', de);
          re.lastIndex = end >= 0 ? end + 6 : de;
        } else {
          put(num, s.slice(p, ei), m.index);
          re.lastIndex = ei + 6;
        }
      }
      return { objs, streams, put };
    }
    function readString(s, i) { // s[i] === '('
      const out = []; let depth = 1; i++;
      while (i < s.length && depth > 0) {
        let c = s.charCodeAt(i);
        if (c === 92) { // \
          i++; const e = s[i];
          if (e === 'n') out.push(10); else if (e === 'r') out.push(13); else if (e === 't') out.push(9);
          else if (e === 'b') out.push(8); else if (e === 'f') out.push(12);
          else if (e === '\r') { if (s[i + 1] === '\n') i++; }
          else if (e === '\n') { /* sortörés folytatás */ }
          else if (/[0-7]/.test(e)) { let o = e; while (o.length < 3 && /[0-7]/.test(s[i + 1])) o += s[++i]; out.push(parseInt(o, 8) & 255); }
          else out.push(s.charCodeAt(i));
          i++; continue;
        }
        if (c === 40) depth++;
        else if (c === 41) { depth--; if (!depth) break; }
        out.push(c & 255); i++;
      }
      return new Uint8Array(out);
    }
    function readHex(s, i) { // s[i] === '<'
      const end = s.indexOf('>', i);
      let h = s.slice(i + 1, end).replace(/[^0-9a-f]/gi, '');
      if (h.length % 2) h += '0';
      const out = new Uint8Array(h.length / 2);
      for (let k = 0; k < out.length; k++) out[k] = parseInt(h.substr(k * 2, 2), 16);
      return out;
    }
    function text(bytes) {
      if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
      if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
      if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder().decode(bytes.subarray(3));
      if (bytes.some(b => b >= 0x80)) { try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { /* nem UTF-8 */ } }
      return latin1(bytes);
    }
    function valueAt(s, i, objs, depth = 0) {
      while (/\s/.test(s[i])) i++;
      const c = s[i];
      if (c === '(') return text(readString(s, i));
      if (c === '<' && s[i + 1] !== '<') return text(readHex(s, i));
      if (c === '/') { const n = /^\/([^\s/<>\[\]()]*)/.exec(s.slice(i, i + 80))[1].replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); return n !== 'Off'; }
      if (c === '[') return valueAt(s, i + 1, objs, depth);
      const r = /^(\d+)\s+\d+\s+R/.exec(s.slice(i, i + 30));
      if (r && depth < 3) { const o = objs.get(+r[1]); if (o) return valueAt(o.body, 0, objs, depth + 1); }
      return null;
    }
    function keyValue(body, key, objs) {
      const re = new RegExp('/' + key + '(?=[\\s(<\\/\\[0-9])', 'g');
      const m = re.exec(body);
      return m ? valueAt(body, m.index + key.length + 1, objs) : null;
    }
    async function fields(buffer) {
      const bytes = new Uint8Array(buffer);
      const s = latin1(bytes);
      if (!s.startsWith('%PDF')) throw new Error('Ez nem PDF fájl.');
      if (/\/Encrypt\s/.test(s)) throw new Error('Ez a PDF titkosított, ezért a mezői nem olvashatók. Mentsd el titkosítás nélkül (pl. „Nyomtatás → PDF”-be ne, hanem „Mentés másként”), és próbáld újra.');
      const { objs, streams, put } = scan(s);
      for (const st of streams) {
        if (!/\/Type\s*\/ObjStm/.test(st.dict)) continue;
        if (/\/Filter/.test(st.dict) && !/FlateDecode/.test(st.dict)) continue;
        let data;
        try {
          const raw = bytes.subarray(st.ds, st.de);
          data = latin1(/FlateDecode/.test(st.dict) ? await inflate(raw) : raw);
        } catch { continue; }
        const n = Number((/\/N\s+(\d+)/.exec(st.dict) || [])[1]) || 0;
        const first = Number((/\/First\s+(\d+)/.exec(st.dict) || [])[1]) || 0;
        const head = data.slice(0, first).trim().split(/\s+/).map(Number);
        for (let i = 0; i < n; i++) {
          const off = head[2 * i + 1], next = i < n - 1 ? head[2 * i + 3] : data.length - first;
          put(head[2 * i], data.slice(first + off, first + next), st.pos);
        }
      }
      const out = {};
      for (const { body } of objs.values()) {
        if (!/\/T\s*[(<]/.test(body)) continue;
        const name = keyValue(body, 'T', objs);
        if (typeof name !== 'string') continue;
        let v = keyValue(body, 'V', objs);
        if (v == null && /\/FT\s*\/Btn/.test(body)) v = keyValue(body, 'AS', objs);
        const key = name.trim().replace(/\s+/g, ' ');
        if (!(key in out) || (out[key] == null || out[key] === '' || out[key] === false)) out[key] = typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : v;
      }
      return out;
    }
    return { fields };
  })();

  // A PDF mezőiből a karakter adatai. Visszaadja, hány kitöltött mezőt talált.
  function applyPdf(ch, f) {
    const d = sheet(ch);
    const g = k => (typeof f[k] === 'string' ? f[k].trim() : '');
    const chk = n => f['Check Box ' + n] === true;
    const n = v => { const x = num(v); return x == null ? '' : x; };
    let filled = 0;
    Object.values(f).forEach(v => { if (v === true || (typeof v === 'string' && v.trim())) filled++; });
    if (!filled) return 0;

    const name = g('CharacterName') || g('CharacterName 2');
    if (name) ch.name = name;
    const cl = g('ClassLevel');
    if (cl) {
      const nums = (cl.match(/\d+/g) || []).map(Number).filter(x => x >= 1 && x <= 20);
      if (nums.length === 1) { ch.className = cl.replace(/[\s,]*\d+\.?\s*(szint|lvl|level)?\s*$/i, '').replace(/\d+/, '').trim() || cl; ch.level = nums[0]; }
      else { ch.className = cl; ch.level = nums.length ? nums.reduce((a, b) => a + b, 0) : ch.level; }
    }
    if (g('Race')) ch.ancestry = g('Race');
    if (g('PlayerName')) ch.playerName = g('PlayerName');
    d.background = g('Background'); d.alignment = g('Alignment'); d.xp = g('XP');
    ch.stats = ch.stats || {};
    ABILS.forEach(([k, , en]) => { const v = n(g(en)); if (v !== '') ch.stats[k] = v; });
    if (g('AC')) ch.ac = n(g('AC'));
    const max = n(g('HPMax')), cur = n(g('HPCurrent'));
    if (max !== '' || cur !== '') setHp(ch, cur !== '' ? cur : max, max !== '' ? max : cur);
    d.hpTemp = g('HPTemp'); d.hitDice = g('HD'); d.hitDiceTotal = g('HDTotal');
    d.speed = g('Speed');
    d.inspiration = !!g('Inspiration') && !/^(0|nem|no|-)$/i.test(g('Inspiration'));
    // Jártasság, kezdeményezés: csak akkor marad kézi érték, ha eltér a számítottól
    d.profBonus = ''; const pbv = num(g('ProfBonus')); if (pbv != null && pbv !== pb(ch)) d.profBonus = String(pbv);
    d.initiative = ''; const iv = num(g('Initiative')); if (iv != null && iv !== mod(ch, 'dex')) d.initiative = sign(iv).replace('−', '-');
    d.saves = {}; Object.entries(SAVE_BOXES).forEach(([k, box]) => { if (chk(box)) d.saves[k] = true; });
    d.skills = {};
    SKILLS.forEach(([k, , , ab, field, box]) => {
      let lvl = chk(box) ? 1 : 0;
      const v = num(g(field));
      if (v != null && v === mod(ch, ab) + 2 * pb(ch)) lvl = 2; // szakértelem
      if (lvl) d.skills[k] = lvl;
    });
    setDeath(ch, [12, 13, 14].filter(chk).length, [15, 16, 17].filter(chk).length);
    d.attacks = [['Wpn Name', 'Wpn1 AtkBonus', 'Wpn1 Damage'], ['Wpn Name 2', 'Wpn2 AtkBonus', 'Wpn2 Damage'], ['Wpn Name 3', 'Wpn3 AtkBonus', 'Wpn3 Damage']]
      .map(([a, b, c]) => ({ id: A.uid(), name: g(a), bonus: g(b), damage: g(c) }))
      .filter(a => a.name || a.bonus || a.damage);
    d.attacksNotes = g('AttacksSpellcasting');
    d.profLang = g('ProficienciesLang');
    d.equipment = g('Equipment');
    d.coins = { cp: g('CP'), sp: g('SP'), ep: g('EP'), gp: g('GP'), pp: g('PP') };
    d.treasure = g('Treasure');
    d.personality = g('PersonalityTraits'); d.ideals = g('Ideals'); d.bonds = g('Bonds'); d.flaws = g('Flaws');
    d.features = g('Features and Traits'); d.extraFeatures = g('Feat+Traits');
    d.age = g('Age'); d.height = g('Height'); d.weight = g('Weight'); d.eyes = g('Eyes'); d.skin = g('Skin'); d.hair = g('Hair');
    d.backstory = g('Backstory'); d.allies = g('Allies'); d.faction = g('FactionName');
    d.spellClass = g('Spellcasting Class 2');
    const sa = g('SpellcastingAbility 2').toLowerCase();
    d.spellAbility = /^int/.test(sa) ? 'int' : /^(wis|böl|bol)/.test(sa) ? 'wis' : /^(cha|kar)/.test(sa) ? 'cha' : /^(str|erő|ero)/.test(sa) ? 'str' : /^(dex|ügy|ugy)/.test(sa) ? 'dex' : /^(con|áll|all)/.test(sa) ? 'con' : '';
    d.spellDC = ''; const dcv = num(g('SpellSaveDC 2')); if (dcv != null && dcv !== spellDC(ch)) d.spellDC = String(dcv);
    d.spellAtk = ''; const atv = num(g('SpellAtkBonus 2')); if (atv != null && atv !== spellAtk(ch)) d.spellAtk = String(atv);
    for (let l = 1; l <= 9; l++) {
      const total = Math.max(0, Math.min(9, num(g('SlotsTotal ' + (18 + l))) || 0));
      d.slots[l] = { total, used: Math.max(0, Math.min(total, num(g('SlotsRemaining ' + (18 + l))) || 0)) };
    }
    for (let l = 0; l <= 9; l++) {
      const rows = SPELL_ROWS[l];
      d.spells[l] = rows.n.map((id, i) => ({ id: A.uid(), name: g('Spells ' + id), prep: rows.c[i] ? chk(rows.c[i]) : false })).filter(x => x.name);
    }
    return filled;
  }

  function hasContent(ch) {
    const d = sheet(ch);
    return !!(d.background || d.equipment || d.features || d.attacks.length || Object.keys(d.skills).length || range(0, 9).some(l => d.spells[l].length));
  }

  async function readPdf(file) {
    if (!('DecompressionStream' in window)) throw new Error('Ez a böngésző nem tudja kibontani a PDF-et (túl régi).');
    const f = await PDF.fields(await file.arrayBuffer());
    if (!Object.keys(f).length) throw new Error('Ebben a PDF-ben nincsenek kitölthető mezők. A hivatalos, kitölthető 5E karakterlapot (5E_CharacterSheet_Fillable.pdf) tudom beolvasni.');
    if (!('ClassLevel' in f) && !('CharacterName' in f) && !('STR' in f)) throw new Error('Ez a PDF űrlap nem a hivatalos 5E karakterlap, a mezőit nem ismerem fel.');
    return f;
  }

  async function importInto(ch, file, win) {
    if (!ch || !canEdit()) return;
    try {
      const f = await readPdf(file);
      if (hasContent(ch) && !confirm(`A PDF adatai felülírják „${ch.name}” lapjának mezőit. Mehet?`)) return;
      A.pushHistory('5E PDF import');
      const n = applyPdf(ch, f);
      if (!n) { alert('Ez a karakterlap üres, nincs benne kitöltött mező.'); return; }
      A.save(); A.syncUi(); A.render();
      if (win) renderWin(win);
      A.setStatus(`📄 PDF beolvasva: ${n} kitöltött mező → ${ch.name}.`);
    } catch (err) {
      console.warn('5E PDF import:', err);
      alert(err.message || 'A PDF beolvasása nem sikerült.');
    }
  }

  // Új kampány-karakter (opcionálisan tokenhez kötve)
  function createCharacter(name, tokenId) {
    const st = S();
    const ch = A.normalizeCharacter({
      id: A.uid(), name: name || `Karakter ${st.characters.length + 1}`, playerName: '', ancestry: '', className: '', level: '',
      ac: '', hp: '', maxHp: '', stats: { str: '', dex: '', con: '', int: '', wis: '', cha: '' },
      sheetLink: '', sheetFileName: '', sheetFileType: '', sheetFileSrc: '', publicToPlayers: false, notes: '', journalNotes: ''
    }, st.characters.length);
    sheet(ch);
    st.characters.push(ch);
    st.selectedCharacterId = ch.id;
    if (tokenId) {
      const t = A.activeScene().tokens.find(x => x.id === tokenId);
      if (t) {
        t.characterId = ch.id;
        if (num(t.maxHp) != null) { ch.maxHp = num(t.maxHp); ch.hp = num(t.hp) ?? ch.maxHp; }
      }
    }
    return ch;
  }

  function pickPdf() {
    return new Promise(resolve => {
      const i = document.createElement('input');
      i.type = 'file'; i.accept = 'application/pdf,.pdf';
      i.onchange = () => resolve(i.files?.[0] || null);
      i.click();
    });
  }

  async function newFromPdf(tokenId, file) {
    if (!canEdit()) return;
    file = file || await pickPdf();
    if (!file) return;
    try {
      const f = await readPdf(file);
      A.pushHistory('5E karakter PDF-ből');
      const tokName = tokenId ? A.activeScene().tokens.find(x => x.id === tokenId)?.name : '';
      const ch = createCharacter(tokName || file.name.replace(/\.pdf$/i, ''), tokenId);
      const n = applyPdf(ch, f);
      A.save(); A.syncUi(); A.render();
      open(ch.id, { tokenId });
      A.setStatus(n ? `📄 ${ch.name}: karakterlap PDF-ből létrehozva (${n} mező).` : `${ch.name}: a PDF üres volt, üres lap készült.`);
    } catch (err) {
      console.warn('5E PDF import:', err);
      alert(err.message || 'A PDF beolvasása nem sikerült.');
    }
  }

  // ── Választó: a még nem kötött token 📜 gombjára ───────────────────────────
  function chooser(tokenId) {
    const t = A.activeScene().tokens.find(x => x.id === tokenId);
    if (!t) return;
    document.getElementById('cs5ePick')?.remove();
    const chars = S().characters || [];
    const box = document.createElement('div');
    box.id = 'cs5ePick';
    box.className = 'cs5e-pick-wrap';
    box.innerHTML = `
      <div class="cs5e-pick" role="dialog" aria-label="Karakterlap a tokenhez">
        <header><div><small>KARAKTERLAP</small><strong>${esc(t.name || 'Token')}</strong></div><button type="button" class="cs5e-ico danger" data-x title="Bezárás">✕</button></header>
        <p>Ez a token még nincs karakterhez kötve. Válassz egy meglévő karaktert, vagy készíts újat – utána a 📜 gomb egyből a lapot nyitja.</p>
        ${chars.length ? `<div class="cs5e-pick-list">${chars.map(c => `<button type="button" data-link="${esc(c.id)}"><b>${esc((c.name || '?').slice(0, 1).toUpperCase())}</b><span>${esc(c.name)}<small>${esc([c.ancestry, c.className, c.level ? c.level + '. szint' : ''].filter(Boolean).join(' · ') || 'karakter')}</small></span></button>`).join('')}</div>` : ''}
        <div class="cs5e-pick-actions">
          <button type="button" data-new>＋ Új 5E karakterlap</button>
          <button type="button" data-pdf>📄 Új karakter PDF-ből</button>
          <button type="button" class="ghost" data-beta title="A régi, szörny-statblokk stílusú lap">🐉 Szörny-statblokk</button>
        </div>
      </div>`;
    document.body.appendChild(box);
    const done = () => box.remove();
    box.addEventListener('click', e => {
      if (e.target === box || e.target.closest('[data-x]')) { done(); return; }
      const link = e.target.closest('[data-link]');
      if (link) {
        A.pushHistory('Token karakterhez kötése');
        t.characterId = link.dataset.link;
        const ch = A.characterById(link.dataset.link);
        if (ch && num(ch.maxHp) != null) { t.maxHp = num(ch.maxHp); t.hp = num(ch.hp) ?? t.maxHp; }
        A.save(); A.syncUi(); A.render(); done();
        open(link.dataset.link, { tokenId });
        return;
      }
      if (e.target.closest('[data-new]')) {
        A.pushHistory('Új 5E karakterlap');
        const ch = createCharacter(t.name, tokenId);
        A.save(); A.syncUi(); A.render(); done();
        open(ch.id, { tokenId });
        return;
      }
      if (e.target.closest('[data-pdf]')) { done(); newFromPdf(tokenId); return; }
      if (e.target.closest('[data-beta]')) { done(); A.openBetaSheet(tokenId); }
    });
    box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); done(); } });
    setTimeout(() => box.querySelector('button[data-link], button[data-new]')?.focus(), 30);
  }

  // A 📜 körmenü-gomb (app.js): true = elintéztük, false = mehet a régi béta lap.
  function fromToken(tokenId) {
    if (isCain()) return false;
    const t = A.activeScene().tokens.find(x => x.id === tokenId);
    if (!t) return false;
    if (t.characterId && A.characterById(t.characterId)) {
      const ch = A.characterById(t.characterId);
      if (!canEdit() && !ch.publicToPlayers) { A.setStatus('Ez a karakterlap nem látható a játékosoknak.'); return true; }
      return open(t.characterId, { tokenId });
    }
    if (!canEdit()) return false;
    if (t.betaSheet) return false; // szörny statblokkja már van: az nyílik
    chooser(tokenId);
    return true;
  }

  // ── Karakterlapok panel: gombok ───────────────────────────────────────────
  function enhancePanel() {
    const actions = document.querySelector('.character-actions');
    if (actions && !document.getElementById('cs5eFromPdfBtn')) {
      const b = document.createElement('button');
      b.id = 'cs5eFromPdfBtn'; b.type = 'button'; b.className = 'ghost';
      b.textContent = '📄 PDF-ből';
      b.title = 'Új karakter a hivatalos kitölthető 5E karakterlap (PDF) adataiból';
      b.addEventListener('click', () => newFromPdf(null));
      actions.insertBefore(b, document.getElementById('deleteCharacterBtn'));
    }
    const editor = document.getElementById('characterEditor');
    if (editor && !document.getElementById('cs5eOpenBtn')) {
      const b = document.createElement('button');
      b.id = 'cs5eOpenBtn'; b.type = 'button'; b.className = 'cs5e-open-btn full';
      b.innerHTML = '📜 5E karakterlap megnyitása';
      b.addEventListener('click', () => { const ch = A.selectedCharacter(); if (ch) open(ch.id); });
      editor.prepend(b);
    }
    const list = document.getElementById('characterList');
    if (list && !list.dataset.cs5e) {
      list.dataset.cs5e = '1';
      list.addEventListener('dblclick', () => { if (isCain()) return; setTimeout(() => { const ch = A.selectedCharacter(); if (ch) open(ch.id); }, 0); });
    }
    const cain = isCain();
    document.getElementById('cs5eFromPdfBtn')?.classList.toggle('hidden', cain || !canEdit());
    document.getElementById('cs5eOpenBtn')?.classList.toggle('hidden', cain);
  }

  // ── Szinkron ──────────────────────────────────────────────────────────────
  document.addEventListener('feli:sync', () => {
    enhancePanel();
    if (isCain()) { [...wins.values()].forEach(close); return; }
    wins.forEach(win => {
      const ch = A.characterById(win.charId);
      if (!ch) { close(win); return; }
      if (win.el.contains(document.activeElement)) refresh(win); else renderWin(win);
    });
  });
  // A térképen kapott sebzés/gyógyítás (token HP) a nyitott lapon és a karakter adatában is látszódjon.
  let hookT = 0;
  A.addRenderHook('screen', () => {
    if (!wins.size || hookT) return;
    hookT = setTimeout(() => {
      hookT = 0;
      wins.forEach(win => {
        const ch = A.characterById(win.charId);
        if (!ch) return;
        const t = primaryToken(ch, win);
        if (t && (num(t.hp) !== num(ch.hp) || num(t.maxHp) !== num(ch.maxHp))) {
          ch.hp = num(t.hp) ?? ch.hp; ch.maxHp = num(t.maxHp) ?? ch.maxHp;
          if (canEdit()) A.save();
        }
        refresh(win);
        const ds = win.el.querySelectorAll('.cs5e-death .pip');
        if (ds.length && t && t.deathSaves) {
          ds.forEach(p => p.classList.toggle('on', Number(p.dataset.i) <= (p.dataset.death === 's' ? t.deathSaves.s : t.deathSaves.f)));
        }
      });
    }, 200);
  }, '5E karakterlap');

  enhancePanel();
  window.FeliSheet5e = { open, fromToken, newFromPdf, readPdfFields: f => PDF.fields(f), applyPdf, close: id => close(wins.get(id)) };
})();
