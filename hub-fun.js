'use strict';
// Apró mókák (2026-12-01) – a hub.js belső elemeire épül (window.FeliHubInt):
//   📖 repülő könyv (elkapható, Könyvfogó-címek a Vitrinben) · 😴 Elenora elalszik (7 gyors kattintás az arcára)
//   🥛 „csokitej” a keresőben · 🕳 „lyuk” beírása: a fekete lyuk elnyeli a kártyákat · 🐱 „feli” beírása: nyávogás
//   🌙 éjféli tinta (0:00–0:13) · 🎂 április 16.: Elenora születésnapja · 🎖 március 15. · 🐣 húsvét
//   🎲 természetes 20 / 1 a VTT-ben · 🛠 „debug” beírása: debug képernyő (témák, napszak, minden móka kipróbálható)
(() => {
  const H = window.FeliHubInt;
  if (!H || new URLSearchParams(location.search).get('playerView') === '1') return;
  const { overlay, esc } = H;
  const sound = k => { try { window.FeliSound && window.FeliSound.play(k); } catch (e) { /* hang nélkül is megy */ } };
  const perf = () => document.documentElement.classList.contains('perf-mode');
  const calm = () => H.calm();
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, '');
  const dialogOpen = () => !!overlay.querySelector('.hub-whatsnew');
  const lsInt = k => { try { return parseInt(localStorage.getItem(k), 10) || 0; } catch (e) { return 0; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* nem kritikus */ } };

  // ── közös: kis értesítő, emoji-eső, konfetti ──
  let toastEl = null, toastT = 0;
  function toast(html, ms = 3200, big = false) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'hub-award hf-toast'; toastEl.setAttribute('role', 'status'); }
    (H.isOpen() ? overlay : document.body).appendChild(toastEl);
    toastEl.classList.toggle('big', big);
    toastEl.innerHTML = html;
    toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }
  function layer(cls) {
    const l = document.createElement('div'); l.className = 'hf-layer ' + (cls || ''); l.setAttribute('aria-hidden', 'true');
    (H.isOpen() ? overlay : document.body).appendChild(l);
    return l;
  }
  // felülről hulló emojik / csillámok
  function rain(chars, n = 50, life = 5200) {
    if (perf()) return;
    const l = layer();
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i'); p.textContent = pick(chars);
      p.style.cssText = `left:${rnd(0, 100)}%;font-size:${rnd(16, 34).toFixed(0)}px`;
      l.appendChild(p);
      p.animate([
        { transform: `translateY(-12vh) rotate(${rnd(-40, 40)}deg)`, opacity: 0 },
        { opacity: 1, offset: .1 },
        { transform: `translate(${rnd(-80, 80)}px, 112vh) rotate(${rnd(-360, 360)}deg)`, opacity: .9 }
      ], { duration: rnd(2600, 4200), delay: rnd(0, 1400), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'both' });
    }
    setTimeout(() => l.remove(), life + 1400);
  }
  // egy pontból kirobbanó konfetti
  function burst(x, y, n = 60, colors = ['#ecd08f', '#ff6b8a', '#6bb6ff', '#6fcf8f', '#b07ae0', '#fff']) {
    if (perf()) return;
    const l = layer();
    for (let i = 0; i < n; i++) {
      const p = document.createElement('b'); p.className = 'hf-confetti';
      p.style.cssText = `left:${x}px;top:${y}px;background:${pick(colors)};width:${rnd(5, 10)}px;height:${rnd(8, 14)}px`;
      l.appendChild(p);
      const a = rnd(0, Math.PI * 2), v = rnd(120, 380);
      p.animate([
        { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * v}px), calc(-50% + ${Math.sin(a) * v - 80}px)) rotate(${rnd(180, 720)}deg)`, opacity: 1, offset: .45 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * v * 1.2}px), calc(-50% + ${Math.sin(a) * v + 360}px)) rotate(${rnd(720, 1080)}deg)`, opacity: 0 }
      ], { duration: rnd(1600, 2600), easing: 'cubic-bezier(.2,.7,.5,1)', fill: 'both' });
    }
    setTimeout(() => l.remove(), 3000);
  }
  const center = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // ═══ 📖 Repülő könyv ═══════════════════════════════════════════
  const BOOK_QUOTES = [
    'Ez a könyv a Tintavárosból szökött meg. Visszaküldöm a polcára.',
    'Egy szakácskönyv! A 13. oldalon csokitortás recept… Elenora már keresi.',
    'Valaki ráírta a borítójára: „Ne olvass el.” Persze, hogy kinyitod.',
    'Ez egy napló. Az utolsó bejegyzés holnapi dátumú.',
    'Félbehagyott történet. Talán majd egyszer te fejezed be.',
    'A lapjai között egy préselt levendula. Elenora kedvence.',
    'Egy versesköteg, ami csak éjfélkor rímel.',
    'Ez a könyv kuncogott, amikor elkaptad. Biztos csiklandós.',
    'Térképkönyv. A Kikötő, ahová soha nem érkezett hajó, is benne van… mégis.',
    'Üres lapok. Vagy csak még nem érdemelted ki, hogy lásd őket.'
  ];
  let bookEl = null, bookT = 0;
  function scheduleBook() { clearTimeout(bookT); bookT = setTimeout(tryBook, rnd(45, 120) * 1000); }
  function tryBook() {
    if (H.isOpen() && !calm() && !dialogOpen() && document.visibilityState === 'visible') launchBook(); else scheduleBook();
  }
  function launchBook() {
    if (bookEl) return;
    const fromLeft = Math.random() < .5, W = innerWidth, H0 = innerHeight;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hf-book'; b.title = 'Egy szökevény könyv! Kapd el!';
    b.innerHTML = '<span class="hf-cover l"></span><span class="hf-pages"></span><span class="hf-cover r"></span>';
    overlay.appendChild(b); bookEl = b;
    const y0 = rnd(.14, .7) * H0, amp = rnd(30, 80), pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10, x = fromLeft ? -80 + (W + 160) * t : W + 80 - (W + 160) * t;
      pts.push({ transform: `translate(${x}px, ${y0 + Math.sin(t * Math.PI * 3) * amp}px) rotate(${Math.sin(t * Math.PI * 3 + 1) * 12}deg) scaleX(${fromLeft ? 1 : -1})` });
    }
    const anim = b.animate(pts, { duration: rnd(9000, 13000), easing: 'linear', fill: 'forwards' });
    anim.onfinish = () => { b.remove(); bookEl = null; scheduleBook(); };
    b.addEventListener('click', e => { e.stopPropagation(); catchBook(b, anim); });
  }
  function catchBook(b, anim) {
    if (b.classList.contains('caught')) return;   // egy könyv csak egyszer számít, akárhányszor kattintasz rá
    anim.pause();
    const [x, y] = center(b);
    b.classList.add('caught');
    setTimeout(() => { anim.cancel(); b.remove(); bookEl = null; scheduleBook(); }, 650);
    sound('pop'); burst(x, y, 30, ['#ecd08f', '#c6a15b', '#fff3cf']);
    const n = lsInt('feli.konyvfogo') + 1; lsSet('feli.konyvfogo', n);
    const a = H.BOOK_AWARDS[n];
    if (a) { setTimeout(() => sound('chime'), 200); toast(`<span class="ic">${a[0]}</span><span><b>${esc(a[1])}</b><small>${esc(a[2])}</small></span>`, 4600, true); }
    else toast(`<span class="ic">📖</span><span><b>Elkaptad! (#${n})</b><small>${esc(pick(BOOK_QUOTES))}</small></span>`, 4200);
    H.updateVitrinLink();
  }
  scheduleBook();

  // ═══ 😴 Elenora elalszik (7 gyors kattintás az arcára) ══════════
  let faceClicks = [], asleep = false, zzzT = 0, sleepT = 0, wakeT = 0;
  overlay.addEventListener('click', e => {
    if (!e.target.closest('.he-face')) return;
    if (asleep) { e.stopPropagation(); wake(); return; }
    const now = Date.now();
    faceClicks = faceClicks.filter(t => now - t < 6000); faceClicks.push(now);
    if (faceClicks.length >= 7) { faceClicks = []; e.stopPropagation(); fallAsleep(); }
  }, true);
  function fallAsleep() {
    asleep = true; clearTimeout(wakeT);
    const el = H.elenoraLine('„Hááá… *ásít* … ennyi mesét egyszerre… …zzz… <i>csokitej… sütik…</i> …zzz…”', 'sleep');
    clearInterval(zzzT);
    zzzT = setInterval(() => {
      if (!asleep || perf()) return;
      const z = document.createElement('span'); z.className = 'hf-z'; z.textContent = pick(['z', 'Z', 'z']);
      el.appendChild(z); setTimeout(() => z.remove(), 2600);
    }, 700);
    clearTimeout(sleepT); sleepT = setTimeout(() => { if (asleep) wake(true); }, 60000);
  }
  function wake(gentle) {
    asleep = false; clearInterval(zzzT); clearTimeout(sleepT);
    overlay.querySelectorAll('.hf-z').forEach(z => z.remove());
    if (gentle) { H.elenoraLine('„*nyújtózik* …Mi? Én nem aludtam. Csak a szemhéjam belsejét olvastam.”'); return; }
    H.elenoraLine('„Hé! Épp a Necronomicont színeztem… álmomban. Most elfelejtettem, melyik csáp lett volna rózsaszín. 😾”', 'grumpy');
    clearTimeout(wakeT); wakeT = setTimeout(() => H.elenoraSay(true), 5000);
  }

  // ═══ 🥛 Csokitej a keresőben ═══════════════════════════════════
  const search = document.getElementById('hubSearchInput');
  let milkDone = false;
  function chocolateMilk() {
    sound('chime');
    rain(['🥛', '🍫', '💜', '💖', '🍪', '🥛'], 70);
    H.elenoraLine('„CSOKITEJ?! 💜 Tudtam, hogy te vagy a kedvenc Mesélőm. Ugye hoztál sütit is?”', 'happy');
  }
  if (search) search.addEventListener('input', () => {
    const v = fold(search.value);
    if (v === 'csokitej' || v === 'csokistej' || v === 'csokoladestej') { if (!milkDone) { milkDone = true; chocolateMilk(); } }
    else milkDone = false;
  });

  // ═══ 🕳 Fekete lyuk ═══════════════════════════════════════════
  let holeBusy = false;
  function blackHole() {
    if (holeBusy || !H.isOpen()) return;
    const cards = [...overlay.querySelectorAll('.hub-card, .hub-more button')].filter(c => c.offsetParent);
    if (!cards.length) return;
    holeBusy = true;
    const grid = overlay.querySelector('.hub-grid') || overlay;
    const [hx, hy] = center(grid);
    const hole = document.createElement('div'); hole.className = 'hf-hole'; hole.style.left = hx + 'px'; hole.style.top = hy + 'px';
    overlay.appendChild(hole);
    sound('gulp');
    H.elenoraLine('„Jaj, ne! A hátamon a lyuk… megint éhes lett!”', 'grumpy');
    const anims = cards.map((c, i) => {
      const [cx, cy] = center(c), dx = hx - cx, dy = hy - cy, rot = rnd(-540, 540);
      c.dataset.hfEnd = `translate(${dx}px,${dy}px) rotate(${rot}deg) scale(.04)`;
      return c.animate([{ transform: 'none', opacity: 1 }, { transform: c.dataset.hfEnd, opacity: 0 }],
        { duration: 900, delay: 250 + i * 70, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' });
    });
    const all = 250 + cards.length * 70 + 900;
    setTimeout(() => {
      hole.classList.add('hiccup');
      sound('pop');
      H.elenoraLine('„Hupsz… ezeket nem akartam elnyelni. Tessék, visszaadom! (Kicsit ragacsosak.)”');
      anims.forEach(a => a.cancel());
      const back = cards.map((c, i) => c.animate([{ transform: c.dataset.hfEnd, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 750, delay: i * 50, easing: 'cubic-bezier(.2,1.5,.4,1)', fill: 'backwards' }));
      Promise.all(back.map(a => a.finished.catch(() => {}))).then(() => {
        hole.classList.add('gone'); setTimeout(() => hole.remove(), 600);
        cards.forEach(c => delete c.dataset.hfEnd); holeBusy = false;
      });
    }, all + 600);
  }

  // ═══ 🐱 „feli”: a cicás logó pislog és nyávog ════════════════════
  function meow() {
    const logo = H.logo; if (!logo) return;
    sound('meow');
    logo.classList.remove('hf-meow'); void logo.offsetWidth; logo.classList.add('hf-meow');
    const m = document.createElement('span'); m.className = 'hf-miau'; m.textContent = pick(['Miau!', 'Mrrr… miau!', 'Miaú? 🐾', 'Prrr…']);
    logo.appendChild(m); setTimeout(() => { m.remove(); logo.classList.remove('hf-meow'); }, 1800);
  }

  // ═══ 🌙 Éjféli tinta · 🎂 szülinap · 🇭🇺 március 15. · 🐣 húsvét – díszek az évszak szerint ═══
  // Kokárda, ahogy a valódi: kívül piros, középen fehér, belül zöld, fodros szélekkel;
  // alatta két keresztbe lógó szalagvég, mindkettő piros-fehér-zöld csíkos, ferdén levágva.
  function scallop(cx, cy, r, bumps, depth) {
    let d = '';
    for (let i = 0; i <= bumps * 2; i++) {
      const a = (Math.PI * i) / bumps, rr = i % 2 ? r : r - depth;
      d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ' ' + (cy + Math.sin(a) * rr).toFixed(2);
    }
    return d + 'Z';
  }
  function cockadeSvg() {
    const R = '#d7282f', W = '#f6f4ef', G = '#1f5e36';
    // egy szalagvég: 3 csík (balról piros, fehér, zöld), az alja ferdén vágva
    const tail = (x, rot, flip) => `<g transform="translate(${x} 36) rotate(${rot})"><g clip-path="url(#hfTail${flip ? 'B' : 'A'})">
      <rect x="-7.5" y="0" width="5" height="46" fill="${R}"/><rect x="-2.5" y="0" width="5" height="46" fill="${W}"/><rect x="2.5" y="0" width="5" height="46" fill="${G}"/>
      <rect x="-7.5" y="0" width="15" height="46" fill="url(#hfWeave)" opacity=".35"/></g></g>`;
    const ruffleLines = (cx, cy, r1, r2, n, col) => Array.from({ length: n }, (_, i) => { const a = (Math.PI * 2 * i) / n; return `<path d="M${(cx + Math.cos(a) * r1).toFixed(1)} ${(cy + Math.sin(a) * r1).toFixed(1)}L${(cx + Math.cos(a) * r2).toFixed(1)} ${(cy + Math.sin(a) * r2).toFixed(1)}" stroke="${col}" stroke-width=".6"/>`; }).join('');
    return `<svg viewBox="0 0 60 88"><defs>
      <clipPath id="hfTailA"><path d="M-7.5 0H7.5V46L-7.5 40Z"/></clipPath><clipPath id="hfTailB"><path d="M-7.5 0H7.5V40L-7.5 46Z"/></clipPath>
      <pattern id="hfWeave" width="2" height="2" patternUnits="userSpaceOnUse"><path d="M0 0h1v1H0zM1 1h1v1H1z" fill="#000" opacity=".25"/></pattern>
      <radialGradient id="hfShade" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient></defs>
      ${tail(24, 16, false)}${tail(36, -16, true)}
      <path d="${scallop(30, 27, 25, 22, 2.6)}" fill="${R}"/>${ruffleLines(30, 27, 16, 24, 28, 'rgba(0,0,0,.18)')}
      <path d="${scallop(30, 27, 16.5, 18, 2)}" fill="${W}"/>${ruffleLines(30, 27, 8.5, 15.5, 22, 'rgba(0,0,0,.10)')}
      <path d="${scallop(30, 27, 8.5, 10, 1.6)}" fill="${G}"/><path d="M27 25q3-3 6 0t-3 5q-4-1-3-5" fill="none" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>
      <path d="${scallop(30, 27, 25, 22, 2.6)}" fill="url(#hfShade)"/></svg>`;
  }
  let lastSeason = null, bdayDone = false;
  function decorate(season) {
    // tinta-csöppek a kártyák alján (0:00–0:13)
    const mid = overlay.classList.contains('hub-midnight');
    overlay.querySelectorAll('.hub-card').forEach(c => {
      const has = c.querySelector('.hf-drips');
      if (mid && !has) {
        const d = document.createElement('span'); d.className = 'hf-drips'; d.setAttribute('aria-hidden', 'true');
        for (let i = 0; i < 4; i++) { const x = document.createElement('i'); x.style.cssText = `left:${rnd(8, 92).toFixed(0)}%;animation-delay:${rnd(0, 6).toFixed(1)}s;animation-duration:${rnd(4, 8).toFixed(1)}s`; d.appendChild(x); }
        c.appendChild(d);
      } else if (!mid && has) has.remove();
    });
    if (season === lastSeason) return;
    lastSeason = season;
    overlay.querySelectorAll('.hf-deco').forEach(n => n.remove());
    const logo = H.logo;
    if (season === 'szulinap' && logo) {
      const cake = document.createElement('span'); cake.className = 'hf-deco hf-cake'; cake.innerHTML = '<span class="flame"></span>🎂';
      cake.title = 'Április 16.: Elenora születésnapja (és a Mesteré is)!';
      logo.appendChild(cake);
    }
    if (season === 'marc15' && logo) {
      const k = document.createElement('span'); k.className = 'hf-deco hf-cockade'; k.title = 'Március 15. – nemzeti ünnep';
      k.innerHTML = cockadeSvg();
      logo.appendChild(k);
    }
    if (season === 'husvet') {
      const b = document.createElement('span'); b.className = 'hf-deco hf-bunny'; b.textContent = '🐰'; b.title = 'Kellemes húsvéti ünnepeket!';
      b.addEventListener('click', () => { sound('pop'); rain(['🥚', '🐣', '🌷', '🥚', '🐇'], 40); });
      overlay.appendChild(b);
    }
    if (season === 'szulinap' && H.isOpen() && !bdayDone) { bdayDone = true; setTimeout(birthdayParty, 900); }
  }
  function birthdayParty() {
    sound('chime');
    const logo = H.logo, [x, y] = logo ? center(logo) : [innerWidth / 2, innerHeight / 3];
    burst(x, y, 90);
    rain(['🎈', '🎉', '🎂', '✨', '🎈', '🧁'], 45);
    H.elenoraLine('„Ma van a szülinapom! És tudod mit? A tiéd is, Mester. <b>Boldog születésnapot nekünk!</b> 🎂”', 'happy');
  }
  document.addEventListener('feli:hub-season', e => decorate(e.detail.season));

  // ═══ 🎆 Tűzijáték: újév (jan. 1–6.) és szilveszter este (dec. 31. 18 órától) a főmenü hátterében ═══
  // Egy vászon a kártyák mögött; csak akkor fut, ha látszik a főmenü (teljesítmény módban nincs).
  const FW_COLORS = ['#ffd56a', '#ff6b8a', '#6bb6ff', '#7cf0a0', '#d49bff', '#ffffff', '#ff9a4a'];
  let fwCv = null, fwCtx = null, fwRaf = 0, fwRockets = [], fwParts = [], fwNext = 0, fwSeason = false, fwShowUntil = 0;
  function fwWanted() {
    if (!H.isOpen() || perf() || document.visibilityState !== 'visible') return false;
    return fwSeason || performance.now() < fwShowUntil;
  }
  function fwSize() {
    const r = overlay.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (fwCv.width !== w || fwCv.height !== h) { fwCv.width = w; fwCv.height = h; }
    return dpr;
  }
  function fwLaunch(x, y) {
    const W = fwCv.width, Hh = fwCv.height;
    const tx = x != null ? x : W * rnd(.12, .88), ty = y != null ? y : Hh * rnd(.1, .42);
    const sx = tx + rnd(-W * .06, W * .06), sy = Hh + 10;
    const t = rnd(55, 75);   // képkocka a robbanásig
    fwRockets.push({ x: sx, y: sy, vx: (tx - sx) / t, vy: (ty - sy) / t, life: t, col: pick(FW_COLORS) });
  }
  function fwExplode(r) {
    const n = Math.floor(rnd(60, 110)), sp = rnd(2.2, 4.6) * (fwCv.width / 1400 + .4), two = Math.random() < .35, ring = Math.random() < .25;
    const c1 = r.col, c2 = pick(FW_COLORS);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + rnd(-.05, .05), v = ring ? sp : sp * Math.sqrt(Math.random());
      fwParts.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(55, 95), max: 95, col: two && i % 2 ? c2 : c1, glitter: Math.random() < .3 });
    }
  }
  function fwTick(now) {
    fwRaf = 0;
    const want = fwWanted();
    if (!want && !fwRockets.length && !fwParts.length) { if (fwCtx) fwCtx.clearRect(0, 0, fwCv.width, fwCv.height); return; }
    const dpr = fwSize(), ctx = fwCtx;
    // halványuló csóvák: az előző képkockát kicsit kitöröljük
    ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(0, 0, fwCv.width, fwCv.height);
    ctx.globalCompositeOperation = 'lighter';
    if (want && now > fwNext) { fwLaunch(); if (Math.random() < .3) fwLaunch(); fwNext = now + rnd(700, 1800); }
    fwRockets = fwRockets.filter(r => {
      r.x += r.vx; r.y += r.vy; r.vy += .012; r.life--;
      ctx.fillStyle = r.col; ctx.beginPath(); ctx.arc(r.x, r.y, 1.8 * dpr, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,160,.5)'; ctx.beginPath(); ctx.arc(r.x - r.vx * 2, r.y - r.vy * 2, 1.2 * dpr, 0, 7); ctx.fill();
      if (r.life <= 0) { fwExplode(r); return false; }
      return true;
    });
    fwParts = fwParts.filter(p => {
      p.x += p.vx; p.y += p.vy; p.vx *= .985; p.vy = p.vy * .985 + .045; p.life--;
      const a = Math.max(0, p.life / p.max);
      if (p.glitter && Math.random() < .35) return p.life > 0;   // csillámlik: néha kimarad egy képkocka
      ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, (1.1 + a * 1.3) * dpr, 0, 7); ctx.fill();
      return p.life > 0;
    });
    ctx.globalAlpha = 1;
    fwRaf = requestAnimationFrame(fwTick);
  }
  function fwStart() {
    if (!fwCv) {
      fwCv = document.createElement('canvas'); fwCv.className = 'hf-fireworks'; fwCv.setAttribute('aria-hidden', 'true');
      fwCtx = fwCv.getContext('2d');
    }
    if (!fwCv.isConnected) overlay.prepend(fwCv);
    if (!fwRaf) fwRaf = requestAnimationFrame(fwTick);
  }
  // 10 másodperces tűzijáték bármikor (debug ablak), sűrűbb indítással
  function fireworks() {
    fwShowUntil = performance.now() + 10000; fwNext = 0; fwStart(); fwSize();
    for (let i = 0; i < 3; i++) setTimeout(() => fwLaunch(), i * 250);
    sound('chime');
  }
  function fwCheck(season) {
    const dbg = window.FeliHubDebug || {}, now = new Date();
    fwSeason = season === 'ujev' || (dbg.season == null && now.getMonth() === 11 && now.getDate() === 31 && now.getHours() >= 18);
    if (fwWanted()) fwStart();
  }
  document.addEventListener('feli:hub-season', e => fwCheck(e.detail.season));
  document.addEventListener('visibilitychange', () => { if (fwWanted()) fwStart(); });
  fwCheck(overlay.dataset.season || '');
  decorate(overlay.dataset.season || '');

  // ═══ 🎲 Természetes 20 / 1 a VTT-ben ═══════════════════════════
  function nat20() {
    sound('chime');
    rain(['✨', '⭐', '🌟', '✨', '💛'], 60, 4600);
    banner('TERMÉSZETES 20!', 'gold');
  }
  function nat1() {
    sound('sad');
    if (!perf()) {
      const l = layer('hf-gloom');
      const cloud = document.createElement('span'); cloud.className = 'hf-cloud'; cloud.textContent = '🌧️'; l.appendChild(cloud);
      setTimeout(() => l.remove(), 3200);
      const target = H.isOpen() ? overlay.querySelector('.hub-shell') : document.body;
      if (target && target.animate) target.animate([[0, 0], [-6, 0], [5, 0], [-4, 0], [3, 0], [0, 0]].map(([x]) => ({ translate: `${x}px 0` })), { duration: 500 });
    }
    banner('Természetes 1… 🥲', 'sad');
  }
  function banner(text, kind) {
    const b = document.createElement('div'); b.className = 'hf-banner ' + kind; b.textContent = text;
    (H.isOpen() ? overlay : document.body).appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }
  // ── 🕯 Kocka-átok: aki háromszor egymás után természetes 1-est dob, annak a kockája „átkozott” lesz
  //    a következő 3 dobásáig (csak látvány: lila füst és egy-egy sor a csetben, a dobás eredményéhez nem nyúl).
  // ── 🌠 Kívánság: ha a főmenüben elkaptál egy hullócsillagot, a következő d20-as dobásnál Elenora „rád gondol”.
  const vttChat = (who, text) => { try { const A = window.FeliVTT && window.FeliVTT.api; if (A && A.addChat) A.addChat('system', who, text); } catch (e) { /* nem kritikus */ } };
  const streak = {}, cursed = {};
  const CURSES = ['A kocka mostantól csak suttogva hajlandó gurulni.', 'A kockára egy kis tintafelhő telepedett. Nem tűnik barátságosnak.', 'A kocka három dobásig a Necronomicon színezőkönyvében lakik.', 'Elenora rárajzolt egy csápot a kockára. Ceruzával. Kitörölhetetlen ceruzával.'];
  function smoke() {
    if (perf()) return;
    const l = layer('hf-smoke');
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('b'); p.className = 'hf-puff';
      p.style.cssText = `left:${rnd(35, 65)}%;width:${rnd(40, 90)}px;height:${rnd(40, 90)}px`;
      l.appendChild(p);
      p.animate([{ transform: 'translate(-50%, 0) scale(.4)', opacity: 0 }, { opacity: .75, offset: .25 }, { transform: `translate(calc(-50% + ${rnd(-120, 120)}px), -${rnd(180, 340)}px) scale(1.6)`, opacity: 0 }],
        { duration: rnd(1600, 2600), delay: rnd(0, 500), easing: 'ease-out', fill: 'both' });
    }
    setTimeout(() => l.remove(), 3400);
  }
  function curse(who) {
    cursed[who] = 3; streak[who] = 0;
    sound('gulp'); smoke();
    vttChat('Elenora', `🕯 Három 1-es egymás után?! ${who} kockája mostantól átkozott! ${pick(CURSES)} (3 dobásig)`);
    banner('🕯 Átkozott kocka!', 'sad');
  }
  document.addEventListener('feli:roll', e => {
    const d = e.detail || {};
    if (d.hidden || d.cain || Number(d.sides) !== 20 || !Array.isArray(d.values) || !d.values.length) return;
    const kept = Number.isInteger(d.kept) ? d.kept : null;
    if (d.values.length !== 1 && kept === null) return;
    const nat = d.values[kept !== null ? kept : 0], who = String(d.who || '?');
    if (cursed[who] > 0) {
      cursed[who]--;
      setTimeout(() => { smoke(); if (!cursed[who]) vttChat('Elenora', `✨ ${who} kockájáról elszállt az átok. Elenora kiradírozta a csápot.`); }, 1300);
    }
    streak[who] = nat === 1 ? (streak[who] || 0) + 1 : 0;
    if (streak[who] >= 3) { setTimeout(() => curse(who), 1900); }
    if (nat === 20) setTimeout(nat20, 1500); else if (nat === 1) setTimeout(nat1, 1500);
    let wish = false; try { wish = localStorage.getItem('feli.kivansag') === '1'; } catch (er) { /* nem kritikus */ }
    if (wish) {
      try { localStorage.removeItem('feli.kivansag'); } catch (er) { /* nem kritikus */ }
      setTimeout(() => { vttChat('Elenora', `🌠 ${who}, ennél a dobásnál Elenora a hullócsillagos kívánságodra gondolt. ${nat >= 15 ? 'Úgy tűnik, működött!' : 'A csillag kicsit elfáradt útközben… de gondolt rád!'}`); rain(['🌠', '✨', '⭐'], 25, 3600); }, 1700);
    }
  });

  // ═══ 🐈‍⬛ Könyvtári cica: néha végigsétál a főmenü alján; megsimogatva dorombol ═══
  const CAT_SVG = '<svg viewBox="0 0 64 40" aria-hidden="true"><path class="tail" d="M12 22C3 19 2 7 8 4" stroke="#0d0a10" stroke-width="4" fill="none" stroke-linecap="round"/>'
    + '<g class="legs" fill="#0d0a10"><rect class="l1" x="15" y="27" width="4" height="12" rx="2"/><rect class="l2" x="21" y="27" width="4" height="12" rx="2"/><rect class="l1" x="36" y="27" width="4" height="12" rx="2"/><rect class="l2" x="42" y="27" width="4" height="12" rx="2"/></g>'
    + '<ellipse cx="30" cy="24" rx="18" ry="8.5" fill="#0d0a10"/><circle cx="48" cy="17" r="8" fill="#0d0a10"/><path d="M42 12l1-9 5 7zM50 10l5-7v10z" fill="#0d0a10"/>'
    + '<circle class="eye" cx="51" cy="16" r="1.7" fill="#ffd56a"/><path d="M55 19l7-1M55 20.5l7 1" stroke="#5a4c42" stroke-width=".6"/></svg>';
  let catEl = null, catT = 0;
  function scheduleCat() { clearTimeout(catT); catT = setTimeout(tryCat, rnd(90, 240) * 1000); }
  function tryCat() { if (H.isOpen() && !calm() && !dialogOpen() && document.visibilityState === 'visible') walkCat(); else scheduleCat(); }
  function walkCat() {
    if (catEl) return;
    const fromLeft = Math.random() < .5, W = innerWidth;
    const c = document.createElement('button'); c.type = 'button'; c.className = 'hf-cat'; c.title = 'A könyvtári cica. Megsimogatod?';
    c.innerHTML = CAT_SVG; overlay.appendChild(c); catEl = c;
    c.style.setProperty('--flip', fromLeft ? '1' : '-1');
    const anim = c.animate([{ transform: `translateX(${fromLeft ? -90 : W + 30}px) scaleX(${fromLeft ? 1 : -1})` }, { transform: `translateX(${fromLeft ? W + 30 : -90}px) scaleX(${fromLeft ? 1 : -1})` }],
      { duration: rnd(16000, 22000), easing: 'linear', fill: 'forwards' });
    anim.onfinish = () => { c.remove(); catEl = null; scheduleCat(); };
    c.addEventListener('click', e => {
      e.stopPropagation();
      if (c.classList.contains('purr')) return;
      anim.pause(); c.classList.add('purr'); sound('purr');
      const [x, y] = center(c);
      heartsAt(x, y - 20);
      const n = lsInt('feli.macska') + 1; lsSet('feli.macska', n);
      const a = H.CAT_AWARDS[n];
      if (a) toast(`<span class="ic">${a[0]}</span><span><b>${esc(a[1])}</b><small>${esc(a[2])}</small></span>`, 4600, true);
      else toast(`<span class="ic">🐾</span><span><b>Prrrrr… (#${n})</b><small>${esc(pick(['A cica hozzád dörgölőzött.', 'A cica lassan pislogott rád. Ez cicául azt jelenti: szeretlek.', 'A cica megmutatta a pocakját. Csapda? Talán.', 'A cica dorombol, mint egy kis motor.']))}</small></span>`, 3600);
      H.updateVitrinLink();
      setTimeout(() => { c.classList.remove('purr'); anim.play(); }, 2200);
    });
  }
  function heartsAt(x, y) {
    if (perf()) return;
    const l = layer();
    for (let i = 0; i < 7; i++) {
      const h = document.createElement('i'); h.textContent = pick(['💜', '❤', '💕']); h.style.cssText = `left:${x}px;top:${y}px;font-size:${rnd(14, 22)}px`;
      l.appendChild(h);
      h.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `translate(calc(-50% + ${rnd(-40, 40)}px), -${rnd(60, 110)}px) scale(1)`, opacity: 0 }], { duration: rnd(1200, 1800), delay: i * 90, fill: 'both' });
    }
    setTimeout(() => l.remove(), 2600);
  }
  scheduleCat();

  // ═══ 🌠 Hullócsillag: éjjel ritkán átsuhan az égen; elkapva kívánhatsz ═══
  let starT = 0, starEl = null;
  function scheduleStar() { clearTimeout(starT); starT = setTimeout(tryStar, rnd(25, 70) * 1000); }
  function tryStar() { if (H.isOpen() && !calm() && overlay.dataset.time === 'ejjel' && document.visibilityState === 'visible') shootingStar(); scheduleStar(); }
  function shootingStar() {
    if (starEl) return;
    const W = innerWidth, Hh = innerHeight, x0 = rnd(.15, .75) * W, y0 = rnd(.02, .2) * Hh, len = rnd(.25, .4) * W;
    const s = document.createElement('button'); s.type = 'button'; s.className = 'hf-star'; s.title = 'Hullócsillag! Kívánj valamit!';
    overlay.appendChild(s); starEl = s;
    const anim = s.animate([{ transform: `translate(${x0}px, ${y0}px) rotate(28deg)`, opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .75 },
      { transform: `translate(${x0 + len}px, ${y0 + len * .53}px) rotate(28deg)`, opacity: 0 }], { duration: 2600, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'forwards' });
    anim.onfinish = () => { s.remove(); starEl = null; };
    s.addEventListener('click', e => {
      e.stopPropagation(); anim.pause();
      const [x, y] = center(s); s.remove(); starEl = null;
      sound('chime'); burst(x, y, 40, ['#fff3cf', '#ffd56a', '#c9d8ff', '#ffffff']);
      try { localStorage.setItem('feli.kivansag', '1'); } catch (er) { /* nem kritikus */ }
      toast('<span class="ic">🌠</span><span><b>Elkaptad! Kívántál valamit?</b><small>Ne mondd el senkinek. Elenora titokban a következő dobásodra gondol.</small></span>', 4600);
      H.elenoraLine('„Láttam! Te is kívántál? Én mindig ugyanazt kívánom… de az titok. (Csokitej.)”', 'happy');
    });
  }
  scheduleStar();

  // ═══ 🐙 „necronomicon”: Elenora kiszínezi a főmenüt csápos firkákkal ═══
  function necronomicon() {
    if (!H.isOpen()) return;
    const W = innerWidth, Hh = innerHeight, cols = ['#a35cff', '#ff6fb5', '#5fd38a', '#6bb6ff', '#ffb347'];
    let paths = '';
    for (let i = 0; i < 9; i++) {
      // a szélről befelé tekergő csáp, a végén kunkorral
      const side = i % 4, t0 = rnd(.1, .9);
      const sx = side === 0 ? -20 : side === 1 ? W + 20 : t0 * W, sy = side === 2 ? -20 : side === 3 ? Hh + 20 : t0 * Hh;
      const tx = W * rnd(.25, .75), ty = Hh * rnd(.25, .75), dx = tx - sx, dy = ty - sy, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
      const amp = rnd(20, 60), waves = rnd(2, 4);
      let d = `M${sx.toFixed(0)} ${sy.toFixed(0)}`;
      for (let k = 1; k <= 40; k++) { const t = k / 40, w = Math.sin(t * Math.PI * waves) * amp * (1 - t * .6); d += `L${(sx + dx * t * .82 + nx * w).toFixed(1)} ${(sy + dy * t * .82 + ny * w).toFixed(1)}`; }
      const ex = sx + dx * .82, ey = sy + dy * .82, r = rnd(14, 26);
      for (let k = 1; k <= 18; k++) { const a = k / 18 * Math.PI * 2.2, rr = r * (1 - k / 22); d += `L${(ex + Math.cos(a) * rr - r).toFixed(1)} ${(ey + Math.sin(a) * rr).toFixed(1)}`; }
      const sw = rnd(9, 16);
      paths += `<path d="${d}" stroke="${pick(cols)}" stroke-width="${sw.toFixed(0)}" style="--len:4000;animation-delay:${(i * .12).toFixed(2)}s"/>`;
      // tapadókorongok
      for (let k = 0; k < 5; k++) { const t = rnd(.2, .75); paths += `<circle cx="${(sx + dx * t * .82).toFixed(0)}" cy="${(sy + dy * t * .82).toFixed(0)}" r="${(sw * .28).toFixed(1)}" class="sucker" style="animation-delay:${(1 + i * .12).toFixed(2)}s"/>`; }
    }
    const l = layer('hf-necro');
    l.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><filter id="hfCrayon"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5"/></filter></defs><g filter="url(#hfCrayon)">${paths}</g></svg>
      <span class="hf-necro-sign">— E. ♡</span>`;
    sound('gulp');
    H.elenoraLine('„Kiszíneztem! A csápok most lilák. Meg rózsaszínek. Szép lett, ugye? Ugye?!”', 'happy');
    setTimeout(() => l.classList.add('fade'), 4200);
    setTimeout(() => l.remove(), 5400);
  }

  // ═══ 🖥 „scp”: a főmenü darabokra esik, kék halál, a képcső összeomlik, és bekapcsol egy régi gép (scpnet.html) ═══
  // Kb. 4,5 mp. Csökkentett mozgásnál / teljesítmény módban rövid, nyugodt változat. A teljes képes villanások
  // szándékosan ritkák (másodpercenként legfeljebb kettő), a durvaságot a tépés, a szétcsúszás és a zaj adja.
  let scpBusy = false;
  function scpnet() {
    if (scpBusy || !H.isOpen() || !window.FeliTools) return;
    scpBusy = true;
    const l = document.createElement('div');
    l.className = 'hf-scp'; l.setAttribute('aria-hidden', 'true');
    document.body.appendChild(l);
    const launch = () => {
      scpBusy = false;
      if (!H.isOpen()) { l.remove(); return; }   // közben mást nyitottak meg
      H.hide();
      window.FeliTools.open('scpnet', { onClose: () => {
        H.show();
        H.elenoraLine('„Az a gép nincs is a katalógusban… és a Harang, az még szól? <i>Ne hallgasd sokáig.</i>”');
      } });
      setTimeout(() => l.remove(), 250);
    };
    if (perf() || calm()) {
      l.classList.add('calm'); l.innerHTML = '<p class="hs-link">SCPNET // SITE-41<br>KAPCSOLÓDÁS…</p>';
      setTimeout(launch, 700);
      return;
    }

    // a tépés: vízszintes sávokra szabdalt eltolás + szétcsúszó színcsatornák a valódi főmenün
    l.innerHTML = `<svg width="0" height="0" style="position:absolute"><filter id="hfTear" x="-5%" y="0" width="110%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.0001 0.05" numOctaves="1" seed="1" result="t"/>
        <feColorMatrix in="t" values="3 0 0 0 -1  0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 1" result="c"/>
        <feComponentTransfer in="c" result="n"><feFuncR type="discrete" tableValues="0 .2 .5 .5 .5 .8 1"/></feComponentTransfer>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feOffset in="d" dx="0" result="o1"/><feColorMatrix in="o1" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
        <feOffset in="d" dx="0" result="o2"/><feColorMatrix in="o2" values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0" result="gb"/>
        <feBlend in="r" in2="gb" mode="screen"/></filter></svg>
      <canvas width="200" height="112"></canvas><div class="hs-bars"></div><div class="hs-wins"></div><div class="hs-word"></div>`;
    const q = s => l.querySelector(s);
    const turb = q('feTurbulence'), disp = q('feDisplacementMap'), offs = l.querySelectorAll('feOffset');
    const cv = q('canvas'), cx = cv.getContext('2d'), img = cx.createImageData(cv.width, cv.height);
    const bars = q('.hs-bars'), wins = q('.hs-wins'), word = q('.hs-word');
    const parts = [...overlay.querySelectorAll('.hub-card, .hub-logo, #hubTitle')];
    const texts = [];
    const tw = document.createTreeWalker(overlay.querySelector('.hub-shell') || overlay, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) if (tw.currentNode.nodeValue.trim()) texts.push([tw.currentNode, tw.currentNode.nodeValue]);
    const GLY = '█▓▒░#@%&$§¤╬╠╣║7412ΨЖØÆ†‡', WORDS = ['LÁTLAK', 'HALLGASS', '02:14', 'KI VAN OTT?', 'NE CSUKD BE', 'VISSZHANG', '7412', 'HALLOD?'];
    const ERR = ['A(z) KONYVTAR.EXE nem válaszol.', 'A lapok hiányoznak: 0x7412', 'Valaki más is olvassa ezt az ablakot.', 'VISSZHANG.VXD betöltve.', 'Nem zárhatja be. Már nyitva van.',
      'Elenora nem található.', 'Verem túlcsordulás: Papírkert', 'A hang forrása: Ön mögött.'];
    const scramble = s => [...s].map(c => (c.trim() && Math.random() < .55 ? GLY[Math.floor(Math.random() * GLY.length)] : c)).join('');
    const restore = () => {
      overlay.style.filter = ''; overlay.classList.remove('hf-scp-on');
      parts.forEach(p => { p.style.translate = ''; p.style.rotate = ''; p.style.scale = ''; p.style.transition = ''; });
      texts.forEach(([n, v]) => { n.nodeValue = v; });
    };
    overlay.classList.add('hf-scp-on');
    parts.forEach(p => { p.style.transition = 'none'; });
    sound('glitch');

    const t0 = performance.now();
    let last = 0, nextWin = 1000, nextWord = 1300, winN = 0, phase = 0, timer = 0;
    const FLIPS = [1500, 2100, 2700, 3250];   // rövid színfordulások, ritkán
    const step = () => {
      const now = performance.now(), t = now - t0;
      if (!H.isOpen()) { clearInterval(timer); restore(); l.remove(); scpBusy = false; return; }
      // 0–0,4: első rándulás · 0,4–0,9: megáll, mintha semmi · 0,9–3,6: elszabadul · 3,6: kék halál · 4,2: a képcső összeomlik
      const k = t < 400 ? .35 : t < 900 ? 0 : Math.min(1, .25 + (t - 900) / 2000);
      if (t >= 3600 && phase === 0) {
        phase = 1; overlay.style.filter = 'brightness(0)';
        l.innerHTML = `<pre class="hs-bsod">VISSZHANG

Végzetes kivétel: 0E, hely: 0028:C0007412, VXD VISSZHANG(01)
A Könyvtár futása megszakadt.

*  Ne nyomjon meg semmit.
*  Ne nézzen hátra.

Már tudja, hogy itt van _</pre>`;
        return;
      }
      if (phase === 1) { if (t >= 4300) { phase = 2; l.innerHTML = '<i class="hs-crt"></i>'; } return; }
      if (phase === 2) { if (t >= 5000) { clearInterval(timer); restore(); l.innerHTML = ''; l.classList.add('black'); launch(); } return; }
      if (now - last < 55) return;
      last = now;
      // tépés és színcsúszás
      turb.setAttribute('seed', Math.floor(rnd(1, 900)));
      turb.setAttribute('baseFrequency', `0.0001 ${rnd(.006, .015 + k * .04).toFixed(4)}`);
      disp.setAttribute('scale', (k * rnd(150, 900)).toFixed(0));
      offs[0].setAttribute('dx', (k * rnd(-46, 46)).toFixed(0)); offs[1].setAttribute('dx', (k * rnd(-46, 46)).toFixed(0));
      const flip = FLIPS.some(f => t >= f && t < f + 130);
      overlay.style.filter = k ? `url(#hfTear) brightness(${(1 + k * 1.6).toFixed(2)}) saturate(${(1 + k * 2.5).toFixed(1)})${flip ? ' invert(1)' : ''}` : '';
      // a kártyák, a logó és a cím szétesnek
      parts.forEach(p => {
        if (!k) { p.style.translate = p.style.rotate = p.style.scale = ''; return; }
        if (Math.random() > .25 + k * .4) return;
        p.style.translate = `${(rnd(-260, 260) * k * k).toFixed(0)}px ${(rnd(-190, 190) * k * k).toFixed(0)}px`;
        p.style.rotate = `${(rnd(-38, 38) * k * k).toFixed(1)}deg`;
        p.style.scale = `${rnd(1 - k * .4, 1 + k * .9).toFixed(2)} ${rnd(1 - k * .6, 1 + k * .5).toFixed(2)}`;
      });
      texts.forEach(([n, v]) => { if (!k) n.nodeValue = v; else if (Math.random() < k * .5) n.nodeValue = scramble(v); });
      // zaj és színes sávok
      const d = img.data, rows = cv.height, cols = cv.width;
      for (let y = 0; y < rows; y++) {
        const hot = Math.random() < k * .14, hr = Math.random() * 255, hg = Math.random() * 255, hb = Math.random() * 255;
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4, g = Math.random() * 255;
          d[i] = hot ? hr : g; d[i + 1] = hot ? hg : g; d[i + 2] = hot ? hb : g;
          d[i + 3] = hot ? 190 : Math.random() < k * .3 ? 80 : 0;
        }
      }
      cx.putImageData(img, 0, 0);
      bars.innerHTML = Array.from({ length: Math.round(k * 12) }, () => `<b style="top:${rnd(0, 100).toFixed(1)}%;left:${rnd(-10, 70).toFixed(0)}%;width:${rnd(15, 80).toFixed(0)}%;height:${rnd(2, 46).toFixed(0)}px;background:${pick(['#ff0044cc', '#00ffd5cc', '#fff200b0', '#000', '#000', '#7a00ffb0'])}"></b>`).join('');
      // egyre több hibaablak, aztán a hang szavai
      while (t > nextWin && winN < 34) {
        winN++; nextWin += Math.max(35, 190 - winN * 9);
        const run = winN % 12, w = document.createElement('div'); w.className = 'hs-win';
        w.style.left = `${winN < 13 ? 12 + run * 2.4 : rnd(-4, 78)}%`; w.style.top = `${winN < 13 ? 10 + run * 4 : rnd(-2, 84)}%`;
        w.innerHTML = `<em>SCPNET</em><p><i>✖</i>${esc(pick(ERR))}</p><u>OK</u>`;
        wins.appendChild(w);
      }
      if (t > nextWord) {
        nextWord = t + rnd(260, 420);
        const wd = pick(WORDS), fs = Math.min(rnd(10, 20), 130 / wd.length); word.textContent = wd;
        word.style.cssText = `left:${rnd(2, Math.max(3, 96 - wd.length * fs * .64)).toFixed(0)}%;top:${rnd(5, 65).toFixed(0)}%;font-size:${fs.toFixed(1)}vw;transform:skewX(${rnd(-30, 30).toFixed(0)}deg) scaleY(${rnd(.5, 1.8).toFixed(2)})`;
      }
    };
    timer = setInterval(step, 30);
    step();
  }

  // ═══ 🍲 „kotyvasz”: a főmenü üstje kifut, elönti a képernyőt, és megnyílik Feli üstje (ust.html) ═══
  let potBusy = false;
  // a „tinta” szó ugyanígy a Tintakártyát nyitja (tinta.html), csak ott tinta árad
  function potGame(ink) {
    if (potBusy || scpBusy || !H.isOpen() || !window.FeliTools) return;
    potBusy = true;
    const l = document.createElement('div'); l.className = 'hf-pot' + (ink ? ' ink' : ''); l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l);
    const quick = perf() || calm();
    if (!quick) {
      l.innerHTML = `<div class="hp-wave"><svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path d="M0 60V28q75-34 150 0t150 0 150 0 150 0 150 0 150 0 150 0 150 0V60z"/></svg></div>`;
      const w = l.firstChild;
      for (let i = 0; i < 46; i++) { const b = document.createElement('i'), s = rnd(10, 64); b.style.cssText = `left:${rnd(0, 100)}%;width:${s}px;height:${s}px;animation-duration:${rnd(1.1, 2.6).toFixed(2)}s;animation-delay:${rnd(0, 1.9).toFixed(2)}s`; w.appendChild(b); }
      const logo = overlay.querySelector('.hub-logo'); if (logo) logo.animate([{ scale: 1 }, { scale: 1.12, rotate: '-5deg' }, { scale: 1.2, rotate: '6deg' }, { scale: 1.3, rotate: '-7deg' }, { scale: 1.42, rotate: '0deg' }], { duration: 1500 });
      H.erupt(); sound('eruption'); for (let i = 0; i < 9; i++) setTimeout(() => sound('pop'), 500 + i * 230);
    }
    setTimeout(() => {
      potBusy = false;
      if (!H.isOpen()) { l.remove(); return; }   // közben mást nyitottak meg
      H.hide();
      window.FeliTools.open(ink ? 'ink' : 'pot', { onClose: () => { H.show(); H.elenoraLine(ink ? '„Kártyáztatok? Én <i>sosem</i> hazudok! …Na jó, a tinta a kezemen nem az enyém.”' : '„Ott voltál? Tényleg? Ugye nem felejtettél el nekem <i>csokitejet</i> hozni?”', 'happy'); } });
      l.classList.add('off'); setTimeout(() => l.remove(), 900);
    }, quick ? 250 : 3000);
  }

  // ═══ 🍃 Szél: az egérrel arrébb lehet fújni a hópelyheket / szirmokat / leveleket ═══
  const snowLayer = overlay.querySelector('.hub-snow');
  let windRaf = 0, windX = 0, windY = 0;
  if (snowLayer) overlay.addEventListener('pointermove', e => {
    windX = e.clientX; windY = e.clientY;
    if (windRaf || perf()) return;
    windRaf = requestAnimationFrame(() => {
      windRaf = 0;
      if (getComputedStyle(snowLayer).display === 'none') return;
      const now = performance.now();
      for (const f of snowLayer.children) {
        const r = f.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = cx - windX, dy = cy - windY, dist = Math.hypot(dx, dy);
        if (dist < 120) {
          const k = (120 - dist) / 120 * 90, px = (f._wx || 0) + dx / (dist || 1) * k, py = (f._wy || 0) + dy / (dist || 1) * k;
          f._wx = Math.max(-260, Math.min(260, px)); f._wy = Math.max(-200, Math.min(200, py)); f._wt = now;
          f.style.translate = `${f._wx.toFixed(0)}px ${f._wy.toFixed(0)}px`;
        } else if (f._wt && now - f._wt > 900) { f._wx = 0; f._wy = 0; f._wt = 0; f.style.translate = ''; }
      }
    });
  });

  // ═══ 🎉 Session-évforduló: egy kampány első sessionjének évfordulóján Elenora emlékeztet ═══
  function campaignAnniversaries(forceDemo) {
    const out = [];
    let list = []; try { list = JSON.parse(localStorage.getItem('felis-cauldron-campaigns-v1') || '[]') || []; } catch (e) { /* nem kritikus */ }
    const today = new Date();
    for (const c of list) {
      if (!c || !c.id) continue;
      let st = null; try { st = JSON.parse(localStorage.getItem('felis-cauldron-campaign-state-' + c.id) || 'null'); } catch (e) { /* nem kritikus */ }
      const lg = st && st.sessionLog || {}, hist = Array.isArray(lg.history) ? lg.history.slice().sort((a, b) => a.start - b.start) : [];
      const firstStart = hist.length ? hist[0].start : lg.start || 0;
      if (!firstStart) continue;
      const f = new Date(firstStart), years = today.getFullYear() - f.getFullYear();
      const count = hist.length + (lg.start && !hist.some(h => h.start === lg.start) ? 1 : 0);
      if (forceDemo || (years > 0 && f.getMonth() === today.getMonth() && f.getDate() === today.getDate()))
        out.push({ name: c.name || 'Névtelen kampány', years: Math.max(1, years), count, first: hist[0] || null });
    }
    return out;
  }
  function anniversaryGreet(forceDemo) {
    const a = campaignAnniversaries(forceDemo)[0];
    if (!a) { if (forceDemo) H.elenoraLine('„Még nincs egy lezárt sessionöd sem… de ha lesz, az évfordulóján szólok! 🎉”'); return false; }
    const snip = a.first && (a.first.recap || a.first.title) ? ` Az elsőn: <i>${esc(String(a.first.recap || a.first.title).split('\n')[0].slice(0, 90))}</i>` : '';
    H.elenoraLine(`„Ma ${a.years === 1 ? 'egy' : a.years} éve kezdődött a(z) <b>${esc(a.name)}</b> kampány! Azóta ${a.count} session volt.${snip} 🎉”`, 'happy');
    sound('chime'); rain(['🎉', '📜', '✨', '🎲'], 30, 4000);
    return true;
  }
  setTimeout(() => {
    if (!H.isOpen()) return;
    const key = new Date().toDateString();
    let done = ''; try { done = localStorage.getItem('feli.evfordulo') || ''; } catch (e) { /* nem kritikus */ }
    if (done !== key && anniversaryGreet(false)) { try { localStorage.setItem('feli.evfordulo', key); } catch (e) { /* nem kritikus */ } }
  }, 2600);

  // ═══ ⌨ Titkos szavak a főmenüben: „debug”, „lyuk”, „feli”, „necronomicon” ═══════
  let buf = '';
  window.addEventListener('keydown', e => {
    if (!H.isOpen() || e.ctrlKey || e.altKey || e.metaKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || '')) return;
    if (dialogOpen()) { buf = ''; return; }
    if (e.key.length !== 1) return;
    buf = (buf + e.key.toLowerCase()).slice(-14);
    if (buf.endsWith('debug')) { buf = ''; showDebug(); }
    else if (buf.endsWith('lyuk')) { buf = ''; blackHole(); }
    else if (buf.endsWith('feli')) { buf = ''; meow(); }
    else if (buf.endsWith('necronomicon')) { buf = ''; necronomicon(); }
    else if (buf.endsWith('scp')) { buf = ''; scpnet(); }
    else if (buf.endsWith('kotyvasz')) { buf = ''; potGame(); }
    else if (buf.endsWith('tinta')) { buf = ''; potGame(true); }
  }, true);

  // ═══ 🛠 Debug képernyő ═════════════════════════════════════════
  const SEASONS = [
    ['', '🗓 Automatikus'], ['tel', '🎄 Karácsony'], ['ujev', '🎆 Újév'], ['valentin', '❤ Valentin'], ['marc15', '🎖 Március 15.'],
    ['husvet', '🐣 Húsvét'], ['szulinap', '🎂 Elenora szülinapja'], ['tavasz', '🌸 Tavasz'], ['nyar', '✨ Nyár'], ['osz', '🍂 Ősz'],
    ['halloween', '🎃 Halloween'], ['-', '⬜ Nincs téma']
  ];
  const TIMES = [['', '🕰 Automatikus'], ['reggel', '🌅 Reggel'], ['nappal', '☀ Nappal'], ['este', '🌆 Este'], ['ejjel', '🌙 Éjjel'], ['ejfel', '🖋 Éjféli tinta']];
  const EGGS = [
    ['erupt', '🔥 Kitörés'], ['book', '📖 Repülő könyv'], ['sleep', '😴 Elenora elalszik'], ['milk', '🥛 Csokitej'],
    ['hole', '🕳 Fekete lyuk'], ['meow', '🐱 Nyávogás'], ['bday', '🎂 Szülinapi buli'], ['nat20', '🎲 Természetes 20'],
    ['nat1', '🎲 Természetes 1'], ['easter', '🥚 Tojáseső'], ['fireworks', '🎆 Tűzijáték'], ['cat', '🐈‍⬛ Cica'], ['star', '🌠 Hullócsillag'], ['necro', '🐙 Necronomicon'], ['scp', '🖥 SCPNET'], ['pot', '🍲 Feli üstje'], ['ink', '🃏 Tintakártya'], ['curse', '🕯 Kocka-átok'], ['anniv', '🎉 Évforduló'], ['line', '💬 Elenora mond valamit'], ['whatsnew', '✨ Mi változott?']
  ];
  // Lebegő, áthúzható ablak: nem takarja le a főmenüt, minden mögötte is kattintható marad.
  // Csak a × zárja be; utána csak a „debug” újbóli begépelésével jön vissza. A helye megmarad (feli.debug.pos).
  let dbgEl = null;
  function debugBody() {
    const dbg = window.FeliHubDebug || {}, curS = dbg.season == null ? '' : (dbg.season || '-');
    const curT = dbg.time ? (dbg.midnight ? 'ejfel' : dbg.time) : '';
    const realK = H.seasonFor(new Date()), real = realK ? (SEASONS.find(s => s[0] === realK) || [0, realK])[1] : 'nincs';
    const btns = (list, kind, cur) => list.map(([k, t]) => `<button type="button" class="hd-b${k === cur ? ' on' : ''}" data-dbg="${kind}:${k}">${esc(t)}</button>`).join('');
    return `<p class="hd-sub">A téma és a napszak csak <b>újratöltésig</b> marad. Mai valódi téma: <b>${esc(real)}</b></p>
      <h3>Téma</h3><div class="hd-row">${btns(SEASONS, 'season', curS)}</div>
      <h3>Napszak</h3><div class="hd-row">${btns(TIMES, 'time', curT)}</div>
      <h3>Mókák</h3><div class="hd-row">${btns(EGGS, 'egg', null)}</div>
      <h3>Számlálók</h3><div class="hd-row hd-counts">
        <span>🔥 Kitörések: <b>${lsInt('feli.kitoresek')}</b></span><button type="button" class="hd-b" data-dbg="cnt:kitoresek:+">+1</button><button type="button" class="hd-b" data-dbg="cnt:kitoresek:0">0</button>
        <span>📖 Könyvek: <b>${lsInt('feli.konyvfogo')}</b></span><button type="button" class="hd-b" data-dbg="cnt:konyvfogo:+">+1</button><button type="button" class="hd-b" data-dbg="cnt:konyvfogo:0">0</button>
        <span>🐾 Cica: <b>${lsInt('feli.macska')}</b></span><button type="button" class="hd-b" data-dbg="cnt:macska:+">+1</button><button type="button" class="hd-b" data-dbg="cnt:macska:0">0</button>
      </div>
      <div class="hd-foot"><button type="button" class="hd-b" data-dbg="reset:">↺ Minden automatikus</button>
      <span>Titkos szavak: <b>debug</b> · <b>lyuk</b> · <b>feli</b> · <b>necronomicon</b> · <b>scp</b> · <b>kotyvasz</b> · <b>tinta</b> · keresőbe: <b>csokitej</b></span></div>`;
  }
  function renderDebug() { if (dbgEl) dbgEl.querySelector('.hd-body').innerHTML = debugBody(); }
  function showDebug() {
    if (dbgEl) { dbgEl.classList.remove('hd-flash'); void dbgEl.offsetWidth; dbgEl.classList.add('hd-flash'); return; }
    dbgEl = document.createElement('div');
    dbgEl.className = 'hf-debug'; dbgEl.setAttribute('role', 'dialog'); dbgEl.setAttribute('aria-label', 'Debug');
    dbgEl.innerHTML = `<div class="hd-head" title="Húzd ide-oda"><b>🛠 Debug</b><span>húzható</span><button type="button" class="hd-x" title="Bezárás (a „debug” begépelésével jön vissza)">×</button></div><div class="hd-body"></div>`;
    document.body.appendChild(dbgEl);
    // ugyanakkora legyen, mint a főmenü (az is kiegyenlíti a program nagyítását)
    const hz = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    if (hz !== 1) dbgEl.style.zoom = String(1 / hz);
    renderDebug();
    let pos = null; try { pos = JSON.parse(localStorage.getItem('feli.debug.pos') || 'null'); } catch (e) { /* nem kritikus */ }
    // x, y: képernyő-koordináta (clientX/Y); a program nagyítása (html zoom) miatt CSS-pixelre váltjuk
    const place = (x, y) => {
      const r = dbgEl.getBoundingClientRect(), z = (r.width / dbgEl.offsetWidth) || 1;
      x = Math.max(4, Math.min(innerWidth - r.width - 4, x)); y = Math.max(4, Math.min(innerHeight - 40, y));
      dbgEl.style.left = (x / z) + 'px'; dbgEl.style.top = (y / z) + 'px'; return [x, y];
    };
    place(pos ? pos[0] : innerWidth - dbgEl.getBoundingClientRect().width - 20, pos ? pos[1] : 70);
    // húzás a fejléccel
    const head = dbgEl.querySelector('.hd-head');
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('.hd-x')) return;
      const r = dbgEl.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      head.setPointerCapture(e.pointerId); dbgEl.classList.add('drag');
      const move = ev => place(ev.clientX - ox, ev.clientY - oy);
      const up = ev => {
        head.removeEventListener('pointermove', move); head.removeEventListener('pointerup', up); dbgEl.classList.remove('drag');
        try { localStorage.setItem('feli.debug.pos', JSON.stringify(place(ev.clientX - ox, ev.clientY - oy))); } catch (er) { /* nem kritikus */ }
      };
      head.addEventListener('pointermove', move); head.addEventListener('pointerup', up);
    });
    dbgEl.querySelector('.hd-x').addEventListener('click', () => { dbgEl.remove(); dbgEl = null; });
    // a debug ablakban kattintás / billentyű ne menjen át a VTT-nek
    dbgEl.addEventListener('pointerdown', e => e.stopPropagation());
    dbgEl.addEventListener('click', e => {
      const b = e.target.closest('[data-dbg]'); if (!b) return;
      const [kind, k, v] = b.dataset.dbg.split(':');
      const d = window.FeliHubDebug = window.FeliHubDebug || {};
      if (kind === 'season') { if (k) d.season = k === '-' ? '' : k; else delete d.season; H.applyTimeOfDay(); }
      else if (kind === 'time') { if (k) { d.time = k === 'ejfel' ? 'ejjel' : k; d.midnight = k === 'ejfel'; } else { delete d.time; delete d.midnight; } H.applyTimeOfDay(); if (k === 'ejfel') H.elenoraSay(true); }
      else if (kind === 'reset') { window.FeliHubDebug = {}; H.applyTimeOfDay(); H.elenoraSay(true); }
      else if (kind === 'cnt') { const key = 'feli.' + k; lsSet(key, v === '+' ? lsInt(key) + 1 : 0); H.updateVitrinLink(); }
      else if (kind === 'egg') runEgg(k);
      renderDebug();
    });
  }
  function runEgg(k) {
    if (k === 'erupt') H.erupt();
    else if (k === 'book') { clearTimeout(bookT); launchBook(); }
    else if (k === 'sleep') fallAsleep();
    else if (k === 'milk') chocolateMilk();
    else if (k === 'hole') blackHole();
    else if (k === 'meow') meow();
    else if (k === 'bday') birthdayParty();
    else if (k === 'nat20') nat20();
    else if (k === 'nat1') nat1();
    else if (k === 'easter') { sound('pop'); rain(['🥚', '🐣', '🌷', '🥚', '🐇'], 50); }
    else if (k === 'fireworks') fireworks();
    else if (k === 'cat') { clearTimeout(catT); walkCat(); }
    else if (k === 'star') shootingStar();
    else if (k === 'necro') necronomicon();
    else if (k === 'scp') scpnet();
    else if (k === 'pot') potGame();
    else if (k === 'ink') potGame(true);
    else if (k === 'curse') curse('Próba');
    else if (k === 'anniv') anniversaryGreet(true);
    else if (k === 'line') H.elenoraSay(true);
    else if (k === 'whatsnew') window.FeliWhatsNew && window.FeliWhatsNew();
  }

  window.FeliFun = { showDebug, launchBook, fallAsleep, chocolateMilk, blackHole, meow, birthdayParty, nat20, nat1, fireworks,
    burst: (x, y) => { fwStart(); const d = fwSize(); fwExplode({ x: x * d, y: y * d, col: pick(FW_COLORS) }); } };
})();
