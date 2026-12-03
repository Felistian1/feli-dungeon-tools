'use strict';
// 🐛 Könyvmoly és 🖍 Elenora firkái a Könyvespolc olvasójában (a konyvek.html után töltődik be, annak változóit használja).
// Csak a képernyőn vannak: a PDF-hez, az oldalképekhez és a könyvből vett tokenekhez nem nyúlnak.
// Kapcsoló: ST.opt.moka (a polcon „🖍 Mókák”). Az olvasó 🖍 gombja: firka most · jobb klikk: moly most.
(() => {
  const rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
  const on = () => ST.opt.moka !== false, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sound = k => { try { const s = (EMBED && window.parent.FeliSound) || null; if (s) s.play(k); } catch (e) { /* nem kritikus */ } };
  const quiet = () => cur && !document.hidden && !pickMode && $('mon').hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  const st = document.createElement('style');
  st.textContent = `
.moly{position:absolute;z-index:3;width:74px;height:40px;margin:-20px 0 0 -37px;padding:0;border:0;background:none;cursor:pointer;filter:drop-shadow(0 3px 3px rgba(0,0,0,.45))}
.moly svg{display:block;width:100%;height:100%;overflow:visible}
.moly .seg{animation:molyW .7s ease-in-out infinite alternate}
.moly .seg:nth-of-type(2){animation-delay:.14s}.moly .seg:nth-of-type(3){animation-delay:.28s}.moly .seg:nth-of-type(4){animation-delay:.42s}
@keyframes molyW{from{transform:translateY(3px)}to{transform:translateY(-5px)}}
.moly.eat .head{animation:molyE .16s linear infinite alternate}@keyframes molyE{to{transform:translateX(5px)}}
.moly.hit{transition:transform .45s cubic-bezier(.3,1.6,.6,1),opacity .5s .5s;transform:scale(1.5,.18)!important;opacity:0;pointer-events:none}
.rag{position:absolute;z-index:2;bottom:0;right:0;width:15%;aspect-ratio:1;pointer-events:none}
.firka{position:absolute;z-index:2;transform:translate(-50%,-50%) rotate(var(--r,0deg));cursor:grab;touch-action:none;user-select:none}
.firka svg{display:block;width:100%;overflow:visible}
.firka path,.firka circle,.firka ellipse{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:5;stroke-dasharray:1;stroke-dashoffset:1;animation:firkaD 1.3s ease-out forwards;opacity:.88}
.firka .tele{fill:currentColor}
.firka text{font:italic 700 24px "Comic Sans MS","Segoe Print",cursive;opacity:0;animation:firkaT .5s 1.2s forwards}
@keyframes firkaD{to{stroke-dashoffset:0}}@keyframes firkaT{to{opacity:.9}}
.pick .firka,.pick .moly{pointer-events:none}
.mokaszo{position:fixed;left:50%;bottom:26px;z-index:9;transform:translateX(-50%);max-width:min(560px,90vw);padding:10px 17px;border-radius:12px;background:#221a15;border:1px solid var(--brass);font-style:italic;pointer-events:none;transition:opacity .4s}
@media (prefers-reduced-motion:reduce){.moly .seg,.moly .head{animation:none}.firka path,.firka circle,.firka ellipse,.firka text{animation:none;stroke-dashoffset:0;opacity:.9}}`;
  document.head.appendChild(st);
  let tT = 0;
  function tell(t) { document.querySelector('.mokaszo')?.remove(); const d = document.createElement('div'); d.className = 'mokaszo'; d.setAttribute('role', 'status'); d.textContent = t; document.body.appendChild(d); clearTimeout(tT); tT = setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, 4200); }

  // ═══ 🐛 Könyvmoly ═══════════════════════════════════════════════
  const COUNT = 'feli.konyvmoly', caught = () => { try { return Number(localStorage.getItem(COUNT)) || 0; } catch (e) { return 0; } };
  let moly = null;
  function bookworm() {
    if (moly || !cur || !pgs[page - 1]) return;
    const d = pgs[page - 1], b = document.createElement('button'), p = page, book = cur, r = d.offsetHeight / d.offsetWidth;
    b.className = 'moly'; b.type = 'button'; b.title = 'Csapd le!'; b.setAttribute('aria-label', 'Könyvmoly: csapd le!');
    b.innerHTML = `<svg viewBox="0 0 74 40"><g stroke="#4f6b1f" stroke-width="2"><circle class="seg" cx="11" cy="26" r="8" fill="#a8c94f"/><circle class="seg" cx="23" cy="25" r="9" fill="#b8d75e"/><circle class="seg" cx="36" cy="25" r="10" fill="#a8c94f"/>
      <g class="head"><circle cx="53" cy="22" r="13" fill="#c5e36c"/><path d="M46 10l-4-8M58 9l3-8" fill="none"/><g fill="#fff" stroke="#3a2510" stroke-width="1.8"><circle cx="49" cy="20" r="5"/><circle cx="60" cy="20" r="5"/></g><path d="M54 20h1" stroke="#3a2510"/><circle cx="50" cy="21" r="1.6" fill="#111" stroke="none"/><circle cx="61" cy="21" r="1.6" fill="#111" stroke="none"/><path d="M51 29q5 3 9-1" fill="none" stroke="#3a2510"/></g></g></svg>`;
    d.appendChild(b);
    // a lap széléről kanyarogva a jobb alsó sarokba; útközben bármikor lecsapható
    const x0 = -.02, y0 = rnd(.25, .6) * r, T = calm() ? 9000 : 13000, wob = rnd(.03, .07), t0 = performance.now(); let dead = false;
    moly = { off: () => { dead = true; b.remove(); moly = null; } };
    b.onclick = e => {
      e.stopPropagation(); if (dead) return; dead = true; moly = null; b.classList.add('hit'); setTimeout(() => b.remove(), 1100); sound('pop');
      const n = caught() + 1; try { localStorage.setItem(COUNT, String(n)); } catch (err) { /* nem kritikus */ }
      tell(any([`Splatty! Ez a ${n}. könyvmolyod.`, `Megvan! (${n}) „Még a tárgymutatónál tartottam!”`, `${n}. moly lecsapva. Elenora tapsol, a könyv fellélegzik.`, `„Pedig a lábjegyzetek a legfinomabbak…” (${n}. moly)`]));
    };
    const tick = () => {
      if (dead) return; if (cur !== book || page !== p || !b.isConnected) { if (moly) moly.off(); return; }
      const k = Math.min(1, (performance.now() - t0) / T), x = x0 + (.93 - x0) * k, y = y0 + (r - .05 - y0) * k + Math.sin(k * 14) * wob * (1 - k);
      b.style.left = x * 100 + '%'; b.style.top = y / r * 100 + '%';
      if (k < 1) { setTimeout(tick, 33); return; }
      b.classList.add('eat'); sound('gulp');
      setTimeout(() => { if (dead) return; dead = true; moly = null; b.remove(); if (cur === book && page === p) bite(d); }, 1800);
    };
    tick();
  }
  function bite(d) {   // megrágott sarok; lapozáskor eltűnik (clean)
    const e = document.createElement('div'); e.className = 'rag';
    e.innerHTML = '<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="M100 2q-13 1-14 14-15-3-17 11-14-1-13 13-15-1-14 13-14 1-12 14-15 1-14 15-13 4-14 18H100z" fill="#1b1715" stroke="#6b5a3c" stroke-width="2.5"/><g fill="#d8c9a2"><circle cx="34" cy="58" r="2"/><circle cx="20" cy="76" r="1.6"/><circle cx="62" cy="20" r="1.8"/></g></svg>';
    d.appendChild(e);
    tell(any(['Nyamm. A moly megette a sarkát. Lapozz, és begyógyul.', '„Kicsit száraz, de a szerző igyekezett.” – a moly', 'A moly megrágta az oldalt. Elenora szerint ez kritika.']));
  }

  // ═══ 🖍 Elenora firkái ═════════════════════════════════════════
  // rajzok 200 egység széles vásznon; a bajusz és társai az ábra közepe–felső részére kerülnek, és elhúzhatók
  const C = ['#d6306f', '#1f78d1', '#e0701a', '#2c9a4b', '#8b3fc7'];
  const DRAW = {
    bajusz: ['200 70', '<path class="tele" pathLength="1" d="M100 24C84 4 58 10 46 28 34 42 18 40 8 26 10 54 40 66 66 54 82 48 94 40 100 32 106 40 118 48 134 54 160 66 190 54 192 26 182 40 166 42 154 28 142 10 116 4 100 24Z"/>', '#33241c', .36],
    szemuveg: ['200 76', '<circle pathLength="1" cx="52" cy="40" r="32"/><circle pathLength="1" cx="148" cy="40" r="32"/><path pathLength="1" d="M84 36q16-12 32 0M20 34L2 24M180 34l18-10"/>', '', .3],
    korona: ['200 120', '<path pathLength="1" d="M24 108L12 30l44 38L100 10l44 58 44-38-12 78zM24 108h152"/><circle pathLength="1" cx="100" cy="84" r="9"/><circle pathLength="1" cx="58" cy="88" r="6"/><circle pathLength="1" cx="142" cy="88" r="6"/>', '#e0a11a', .14],
    nyul: ['200 130', '<path pathLength="1" d="M70 124C34 84 34 14 58 10 84 8 88 80 88 122M130 124C166 84 166 14 142 10 116 8 112 80 112 122"/><path pathLength="1" d="M68 96C54 70 54 36 62 30M132 96C146 70 146 36 138 30"/>', '', .12],
    sziv: ['200 150', '<path pathLength="1" d="M100 132C20 84 22 18 64 18c22 0 34 18 36 30 2-12 14-30 36-30 42 0 44 66-36 114z"/><text x="100" y="80" text-anchor="middle" stroke="none" fill="currentColor">cuki!</text>', '#d6306f', .3],
    nyil: ['200 110', '<path pathLength="1" d="M28 46C60 20 96 34 118 84M118 84l-26-10M118 84l10-28"/><text x="4" y="22" stroke="none" fill="currentColor">ő csak éhes</text>', '', .25],
    cica: ['200 130', '<path pathLength="1" d="M44 118C18 92 26 50 40 46L34 12l36 24q30-8 60 0l36-24-6 34c14 4 22 46-4 72-30 14-82 14-112 0z"/><circle pathLength="1" class="tele" cx="74" cy="72" r="5"/><circle pathLength="1" class="tele" cx="126" cy="72" r="5"/><path pathLength="1" d="M90 90q10 12 10 0 0 12 10 0M50 84L18 78M50 94L20 102M150 84l32-6M150 94l30 8"/>', '', .5]
  };
  const drawn = new Map();   // „fájl|oldal” → [{ kind, x, y, w, r, c }] (a könyv bezárásáig él)
  const key = p => cur.file + '|' + p;
  function put(p, f) {
    const d = pgs[p - 1]; if (!d || f.el && f.el.isConnected) return;
    const [box, svg, color] = DRAW[f.kind], e = document.createElement('div'), k = d.offsetHeight / d.offsetWidth; f.el = e;
    e.className = 'firka'; e.title = 'Elenora firkája: húzd odébb · dupla kattintás: radír';
    const set = () => { e.style.left = f.x * 100 + '%'; e.style.top = f.y / k * 100 + '%'; }; set();
    e.style.width = f.w * 100 + '%'; e.style.setProperty('--r', f.r + 'deg'); e.style.color = color || f.c;
    e.innerHTML = `<svg viewBox="0 0 ${box}" stroke="currentColor">${svg}</svg>`;
    let g = null;
    e.onpointerdown = ev => { if (ev.button) return; ev.stopPropagation(); ev.preventDefault(); g = { x: ev.clientX, y: ev.clientY, fx: f.x, fy: f.y }; e.setPointerCapture(ev.pointerId); };
    e.onpointermove = ev => { if (!g) return; const W = d.getBoundingClientRect().width; f.x = clamp(g.fx + (ev.clientX - g.x) / W, 0, 1); f.y = clamp(g.fy + (ev.clientY - g.y) / W, 0, k); set(); };
    e.onpointerup = e.onpointercancel = () => { g = null; };
    e.ondblclick = ev => { ev.stopPropagation(); drawn.set(key(p), (drawn.get(key(p)) || []).filter(x => x !== f)); e.remove(); sound('pop'); };
    d.appendChild(e);
  }
  // a legnagyobb rajzos, szövegmentes négyzet az oldalon (szöveg: a felismert szavak helye; rajz: ahol a kép változatos)
  async function artSpot(p, b) {
    const L = await linesOf(b, p), d = pgs[p - 1]; if (cur !== b || !d || !d._img) return null;
    const N = 26, M = Math.max(8, Math.round(N * L.h / L.w)), txt = new Uint8Array(N * M), S = 6, c = document.createElement('canvas'); c.width = N * S; c.height = M * S;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(d._img, 0, 0, c.width, c.height); const px = g.getImageData(0, 0, c.width, c.height).data;
    L.lines.forEach(l => l.forEach(([, x, y, w, h]) => { for (let j = Math.floor(y / L.h * M); j <= Math.min(M - 1, Math.floor((y + h) / L.h * M)); j++) for (let i = Math.floor(x / L.w * N); i <= Math.min(N - 1, Math.floor((x + w) / L.w * N)); i++) txt[j * N + i] = 1; }));
    const busy = new Float32Array(N * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { let s = 0, q = 0; for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) { const o = ((j * S + v) * c.width + i * S + u) * 4, l = px[o] * .3 + px[o + 1] * .6 + px[o + 2] * .1; s += l; q += l * l; } const m = s / (S * S); busy[j * N + i] = Math.sqrt(Math.max(0, q / (S * S) - m * m)) + (m < 190 ? 8 : 0); }
    let best = null;
    for (let n = 6; n <= 16; n++) for (let j = 1; j + n < M; j++) for (let i = 1; i + n < N; i++) {
      let t = 0, s = 0; for (let v = 0; v < n && !t; v++) for (let u = 0; u < n; u++) { const o = (j + v) * N + i + u; if (txt[o]) { t = 1; break; } s += Math.min(30, busy[o]); }
      const m = s / (n * n); if (!t && m > 11 && (!best || m * n > best.s)) best = { s: m * n, x: i / N, y: j / N, w: n / N };
    }
    return best;
  }
  let drawing = false;
  async function doodle(asked) {
    if (drawing || !cur) return; drawing = true; const p = page, b = cur;
    try {
      let a = null; try { a = await artSpot(p, b); } catch (e) { /* felismerő nélkül csak kérésre, középre rajzol */ }
      if (cur !== b || page !== p || (!asked && (!a || !quiet()))) return;
      const had = (drawn.get(key(p)) || []).map(f => f.kind), free = Object.keys(DRAW).filter(k => !had.includes(k));
      if (!free.length) { tell('„Erre az oldalra már nem fér több. Fordítsd meg a lapot, ott üres!”'); return; }
      const kind = any(free), s = a || { x: .3, y: .3, w: .4 }, w = clamp(s.w * rnd(.4, .55), .1, .24);
      const f = { kind, x: clamp(s.x + s.w / 2 + rnd(-.02, .02) + (had.length ? (had.length % 2 ? 1 : -1) * w * 1.05 : 0), .08, .92), y: s.y + s.w * DRAW[kind][3] * .6 + w * .2 + (had.length > 2 ? w : 0), w, r: rnd(-11, 11), c: any(C) };
      drawn.set(key(p), (drawn.get(key(p)) || []).concat([f])); put(p, f);
      tell(any(['„Így sokkal barátságosabb, nem?” – Elenora', '„Csak egy picit javítottam rajta. Ne mondd el a Könyvtárnak!”', '„Ez zsírkréta. Lejön. Talán.”', '„Hiányzott róla valami. Most már tökéletes.”', '„Ha nem tetszik, húzd odébb, vagy radírozd ki dupla kattintással!”']));
    } finally { drawing = false; }
  }

  // ═══ időzítés: ritkán, és csak nyugodt olvasás közben ═══════════════
  let nextMoly = Date.now() + rnd(3, 7) * 60000, nextFirka = Date.now() + rnd(2, 5) * 60000, seen = '', since = 0;
  const clean = () => { rows.querySelectorAll('.rag').forEach(e => e.remove()); };
  setInterval(() => {
    const k = cur ? key(page) : ''; if (k !== seen) { seen = k; since = Date.now(); clean(); }
    if (!cur) { drawn.clear(); return; }
    for (let p = page - 2; p <= page + 3; p++) (drawn.get(key(p)) || []).forEach(f => put(p, f));
    if (!on() || calm() || !quiet() || Date.now() - since < 5000) return;
    if (Date.now() > nextMoly) { nextMoly = Date.now() + rnd(4, 9) * 60000; bookworm(); }
    else if (Date.now() > nextFirka) { nextFirka = Date.now() + rnd(4, 8) * 60000; doodle(false); }
  }, 700);

  // ═══ gombok ════════════════════════════════════════════════════
  const t = $('mokaBtn'), q = $('firkaBtn');
  const sync = () => { t.textContent = on() ? '🖍 Mókák: be' : '🖍 Mókák: ki'; t.classList.toggle('on', on()); t.setAttribute('aria-pressed', on()); q.hidden = !on(); };
  t.onclick = () => { ST.opt.moka = !on(); save(); sync(); if (!on() && moly) moly.off(); };
  q.onclick = () => doodle(true);
  q.oncontextmenu = e => { e.preventDefault(); bookworm(); };
  sync();
  window.FeliKonyvMoka = { bookworm, doodle };
})();
