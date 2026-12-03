'use strict';
// Kocka-animáció: a chat dobások (feli:roll esemény) rövid animációt kapnak.
// d20-nál természetes 20 = kritikus, természetes 1 = mellédobás külön effekttel.
(() => {
  const KEY = 'feli-vtt-dice-fx';
  // Mód: '0' = nincs, '1' = 2D kártya, '3d' = 3D kocka fizikával (dice3d.js, ez az alapértelmezett).
  // Külön kulcsban, mert a régi jelölőnégyzet '1'-et írt a KEY-be, ami különben 2D-re kényszerítené.
  // A régi beállításból csak a kikapcsolást ('0') vesszük át.
  const MODE_KEY = 'feli-vtt-dice-anim';
  const mode = () => {
    try {
      const v = localStorage.getItem(MODE_KEY);
      if (v === '0' || v === '1' || v === '3d') return v;
      return localStorage.getItem(KEY) === '0' ? '0' : '3d';
    } catch (err) { return '3d'; }
  };
  const enabled = () => { if (document.documentElement.classList.contains('perf-mode')) return false; return mode() !== '0'; };
  const setMode = v => { try { localStorage.setItem(MODE_KEY, v); } catch (err) { /* nem kritikus */ } };
  const MAX_DICE = 8;
  const SHAPES = {
    4: 'polygon(50% 4%, 96% 90%, 4% 90%)',
    8: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
    10: 'polygon(50% 0, 96% 38%, 78% 96%, 22% 96%, 4% 38%)',
    12: 'polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%)',
    20: 'polygon(50% 0, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)'
  };
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let current = null;   // { layer, timers[] }
  function dismiss() {
    if (!current) return;
    current.timers.forEach(clearTimeout);
    current.timers.forEach(clearInterval);
    const { layer } = current;
    current = null;
    layer.classList.add('leaving');
    setTimeout(() => layer.remove(), 380);
  }

  function dieElement(sides, value, delay) {
    const wrap = document.createElement('div');
    wrap.className = 'fx-die-wrap';
    const die = document.createElement('div');
    die.className = 'fx-die d' + (SHAPES[sides] || sides === 6 ? sides : (sides === 100 ? 100 : 'x'));
    if (SHAPES[sides]) die.style.clipPath = SHAPES[sides];
    if (sides === 20) die.style.setProperty('--fx-size', '104px');
    die.style.setProperty('--fx-delay', delay + 's');
    const num = document.createElement('span');
    num.className = 'fx-num';
    num.textContent = String(1 + Math.floor(Math.random() * sides));
    die.appendChild(num);
    wrap.appendChild(die);
    return { wrap, die, num, value, sides };
  }

  function play(detail) {
    if (!enabled() || !detail || !Array.isArray(detail.values) || !detail.values.length) return;
    // 3D mód: ha a 3D modul ezt a kockát tudja, ő játssza le; különben (pl. d3) marad a 2D kártya
    // (a 3D-t kifejezetten választani kell / alapértelmezett, ezért a Windows „animációk kikapcsolva” beállítása sem tiltja le)
    if (mode() === '3d' && window.FeliDice3D) { dismiss(); if (window.FeliDice3D.play(detail)) return; }
    dismiss();
    const sides = Number(detail.sides) || 20;
    const values = detail.values;
    const shown = values.slice(0, MAX_DICE);
    const hidden = values.length - shown.length;
    const keptIdx = Number.isInteger(detail.kept) ? detail.kept : null;
    const natural = sides === 20 && (values.length === 1 || keptIdx !== null)
      ? values[keptIdx !== null ? keptIdx : 0] : null;
    const isCrit = natural === 20;
    const isFumble = natural === 1;
    const allMax = !isCrit && !isFumble && sides >= 4 && values.length > 0 && values.every(v => v === sides);

    const layer = document.createElement('div');
    const cain = detail.cain || null;                       // CAIN d6-kockakészlet: sikerek, kockázati kocka
    const cainFail = !!cain && cain.successes === 0;
    layer.className = 'fx-dice-layer' + (isCrit ? ' crit' : isFumble ? ' fumble' : '') + (cain ? (cainFail ? ' fumble cain' : ' cain') : '');
    const card = document.createElement('div'); card.className = 'fx-card';
    const who = document.createElement('div'); who.className = 'fx-who';
    const modeTxt = detail.mode === 'adv' ? ' · előny' : detail.mode === 'dis' ? ' · hátrány' : '';
    who.textContent = cain ? `${detail.who || 'Dobás'} · ${cain.label || 'CAIN'}${cain.hard ? ' · nehéz' : ''}` : `${detail.who || 'Dobás'} · d${sides}${modeTxt}`;
    const banner = document.createElement('div'); banner.className = 'fx-banner';
    banner.textContent = cain ? (cainFail ? 'KUDARC' : (cain.successes >= 3 ? 'NAGYSZERŰ SIKER' : 'SIKER')) : isCrit ? 'Kritikus találat!' : isFumble ? 'Mellédobás!' : '';
    const row = document.createElement('div'); row.className = 'fx-row';
    const total = document.createElement('div'); total.className = 'fx-total';
    const parts = [];
    if (hidden > 0) parts.push(`+${hidden} kocka`);
    if (detail.mod) parts.push(`${detail.mod > 0 ? '+' : '−'}${Math.abs(detail.mod)}`);
    if (cain && cain.risk != null) parts.push(`kockázat: ${cain.risk}`);
    total.innerHTML = cain ? `<span>${detail.total} siker</span>${parts.length ? `<small>${parts.join(' · ')}</small>` : ''}` : `<span>= ${detail.total}</span>${parts.length ? `<small>${parts.join(' · ')}</small>` : ''}`;
    card.append(who, row, banner, total);
    layer.appendChild(card);

    const dice = shown.map((v, i) => { const d = dieElement(sides, v, i * 0.09); row.appendChild(d.wrap); return d; });
    document.body.appendChild(layer);
    requestAnimationFrame(() => layer.classList.add('show'));

    const timers = [];
    current = { layer, timers };
    const tumbleMs = reduced() ? 0 : 900;

    // számok pörgése az eldőlésig
    if (tumbleMs) {
      const spin = setInterval(() => dice.forEach(d => { d.num.textContent = String(1 + Math.floor(Math.random() * d.sides)); }), 60);
      timers.push(spin);
      timers.push(setTimeout(() => clearInterval(spin), tumbleMs));
    }
    timers.push(setTimeout(() => {
      dice.forEach((d, i) => {
        d.num.textContent = String(d.value);
        d.die.classList.add('settled');
        if (cain) { d.die.classList.add(d.value >= cain.thr ? 'max' : 'dropped'); }
        else if (keptIdx !== null && i !== keptIdx) d.die.classList.add('dropped');
        else if (isCrit) d.die.classList.add('crit');
        else if (isFumble) d.die.classList.add('fumble');
        else if (allMax) d.die.classList.add('max');
      });
      total.classList.add('show');
      if (banner.textContent) banner.classList.add('show');
      if (isCrit || isFumble) { sparks(layer); screenFx(isCrit); }
    }, tumbleMs + dice.length * 90));

    const hold = (isCrit || isFumble) ? 2600 : 1700;
    timers.push(setTimeout(dismiss, tumbleMs + dice.length * 90 + hold));
  }

  // Képernyő-szintű effekt: villanás + rázkódás
  function screenFx(crit) {
    if (reduced()) return;
    const flash = document.createElement('div');
    flash.className = 'fx-screen-flash ' + (crit ? 'crit' : 'fumble');
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 800);
    const cls = crit ? 'fx-screen-shake' : 'fx-screen-shake-soft';
    document.body.classList.remove('fx-screen-shake', 'fx-screen-shake-soft');
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), 600);
  }

  function sparks(layer) {
    if (reduced()) return;
    for (let i = 0; i < 26; i++) {
      const s = document.createElement('i');
      s.className = 'fx-spark';
      const angle = (Math.PI * 2 * i) / 26 + Math.random() * 0.4;
      const dist = 120 + Math.random() * 170;
      s.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      s.style.setProperty('--dy', Math.sin(angle) * dist + 'px');
      s.style.setProperty('--fx-sd', Math.random() * 0.15 + 's');
      layer.appendChild(s);
    }
  }

  document.addEventListener('feli:roll', e => play(e.detail));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') dismiss(); });

  // Kapcsoló a chat panelben
  const form = document.getElementById('chatForm');
  if (form) {
    const label = document.createElement('label');
    label.className = 'field dice-anim-mode';
    const sel = document.createElement('select');
    sel.id = 'diceAnimMode';
    [['0', 'Nincs'], ['1', '2D kártya'], ['3d', '3D kocka (fizikával)']].forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); });
    sel.value = mode();
    sel.addEventListener('change', () => {
      setMode(sel.value);
      // azonnali próbadobás, hogy lásd, milyen
      if (sel.value !== '0') { const v = 1 + Math.floor(Math.random() * 20); play({ who: 'Próba', sides: 20, values: [v], kept: null, mod: 0, total: v, mode: null }); }
    });
    label.append(document.createTextNode('🎲 Dobás-animáció '), sel);
    form.insertAdjacentElement('afterend', label);
  }

  window.FeliDiceFx = { play, screenFx };
})();

// ── Kocka gombok a chat fölött ─────────────────────────────────
(() => {
  const form = document.getElementById('chatForm');
  const input = document.getElementById('chatInput');
  if (!form || !input || document.getElementById('diceBar')) return;
  const bar = document.createElement('div');
  bar.id = 'diceBar';
  bar.className = 'dice-bar';
  const buttons = document.createElement('div');
  buttons.className = 'dice-buttons';
  const opts = document.createElement('div');
  opts.className = 'dice-opts';
  const mk = (labelText, value) => {
    const l = document.createElement('label');
    l.textContent = labelText + ' ';
    const i = document.createElement('input');
    i.type = 'number'; i.value = String(value); i.step = '1';
    l.appendChild(i);
    return { l, i };
  };
  const count = mk('Darab', 1); count.i.min = '1'; count.i.max = '20';
  const mod = mk('Módosító', 0); mod.i.min = '-99'; mod.i.max = '99';
  const hiddenLabel = document.createElement('label');
  hiddenLabel.title = 'Rejtett GM-dobás: csak te látod, amíg a chatben a „Felfed” gombra nem kattintasz';
  const hiddenCb = document.createElement('input');
  hiddenCb.type = 'checkbox';
  hiddenLabel.append(hiddenCb, document.createTextNode(' 🙈 Rejtett'));
  opts.append(count.l, mod.l, hiddenLabel);

  function roll(sides) {
    const n = Math.max(1, Math.min(20, Math.round(Number(count.i.value) || 1)));
    const m = Math.max(-99, Math.min(99, Math.round(Number(mod.i.value) || 0)));
    const expr = `${n}d${sides}${m ? (m > 0 ? '+' : '') + m : ''}`;
    const draft = input.value;           // a félig megírt üzenetet nem veszítjük el
    input.value = `/${hiddenCb.checked ? 'gmroll' : 'roll'} ${expr}`;
    form.requestSubmit();
    input.value = draft;
  }
  [4, 6, 8, 10, 12, 20, 100].forEach(s => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ghost dice-btn';
    b.textContent = 'd' + s;
    b.title = `Dobás: d${s}`;
    b.addEventListener('click', () => roll(s));
    buttons.appendChild(b);
  });
  bar.append(buttons, opts);
  form.parentNode.insertBefore(bar, form);
})();
