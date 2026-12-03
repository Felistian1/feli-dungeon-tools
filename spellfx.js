'use strict';
// Varázslat-effektek és lövedékek a térképen (saját részecske-motor, internet nélkül is működik).
//  • Varázslat-sablon letételekor (Eszközök → 🎯 Varázslat-sablonok → Effekt) animáció fut végig a területen,
//    az érintett tokenek felvillannak.
//  • Lövedék: jobb klikk egy tokenen → 💫 Támadás / varázslat erre…, vagy egy gyors akció, ha vannak célzott (🏹) tokenek.
// Az effektek a külön játékos ablakban (Discord) is lejátszódnak. Teljesítmény módban nincsenek.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A || !A.addRenderHook) return;
  const IS_PLAYER = A.isPlayerWindow();
  const SYNC_KEY = 'feli-vtt-spellfx-v1';
  const MSG_TYPE = 'feli-spellfx';
  const TYPE_KEY = 'feli-vtt-spellfx-type';
  const perf = () => document.documentElement.classList.contains('perf-mode');
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - t, 3);

  // ── típusok ────────────────────────────────────────────────────
  const AREA_TYPES = [
    ['none', '✨', 'Nincs effekt'], ['fire', '🔥', 'Tűz'], ['ice', '❄️', 'Jég'], ['lightning', '⚡', 'Villám'],
    ['poison', '☠️', 'Méreg'], ['holy', '☀️', 'Szent fény'], ['arcane', '🔮', 'Arkán'], ['thunder', '💥', 'Lökéshullám']
  ];
  const PROJ_TYPES = [
    ['arrow', '🏹', 'Nyíl'], ['fireball', '🔥', 'Tűzlabda'], ['magic', '💫', 'Mágikus lövedék'], ['ice', '❄️', 'Jégszilánk'],
    ['lightning', '⚡', 'Villám'], ['poison', '☠️', 'Mérges köpet'], ['holy', '☀️', 'Szent fény'], ['slash', '⚔️', 'Közelharci csapás']
  ];
  const COLOR = { fire: '#f97316', ice: '#7dd3fc', lightning: '#93c5fd', poison: '#4ade80', holy: '#fcd34d', arcane: '#c084fc', thunder: '#e2e8f0', arrow: '#fde68a', fireball: '#f97316', magic: '#c084fc', slash: '#f8fafc' };
  const SOUND = { fire: 'explosion', fireball: 'explosion', lightning: 'thunder', thunder: 'explosion', holy: 'bell', slash: 'sword' };
  const sound = t => { if (!IS_PLAYER && SOUND[t] && window.FeliSound) { try { window.FeliSound.play(SOUND[t]); } catch (e) { /* nem kritikus */ } } };

  // ── motor ──────────────────────────────────────────────────────
  const effects = [];     // { kind, type, t0, dur, ... }
  const parts = [];       // részecskék
  let raf = 0, last = 0, skew = 0;
  const clock = () => performance.now() + skew;   // saját óra (a teszt-léptetés miatt eltolható)
  function kick() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; advance(); A.render(); if (effects.length || parts.length) kick(); else last = 0; }); }
  // A részecskék a valós eltelt idő szerint öregednek (lassú gépen / háttérben sem halmozódnak fel);
  // a mozgás lépésköze korlátozott, hogy nagy ugrásnál se repüljenek el.
  function advance() {
    const now = clock();
    const elapsed = last ? (now - last) / 1000 : 0.016; last = now;
    const dt = Math.min(0.05, elapsed);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += elapsed;
      if (!(p.life < p.max)) { parts.splice(i, 1); continue; }
      p.vx *= p.drag || 1; p.vy *= p.drag || 1;
      p.vy += (p.grav || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    effects.forEach(e => e.update && e.update(now, dt));
    for (let i = effects.length - 1; i >= 0; i--) if (now - effects[i].t0 > effects[i].dur) effects.splice(i, 1);
  }
  const P = o => { if (parts.length < 900) parts.push(Object.assign({ life: 0, vx: 0, vy: 0 }, o)); };

  // ── sablon-geometria (ugyanaz, mint az app.js sablonjáé) ──────────
  function geo(s, grid) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len, vx = -uy, vy = ux;
    const half = s.kind === 'tpl-cone' || s.kind === 'tpl-cube' ? len / 2 : grid / 2;
    const cx = s.kind === 'tpl-circle' ? s.x1 : s.x1 + ux * len / 2, cy = s.kind === 'tpl-circle' ? s.y1 : s.y1 + uy * len / 2;
    const area = s.kind === 'tpl-circle' ? Math.PI * len * len : s.kind === 'tpl-cone' ? len * half : len * half * 2;
    return { len, ux, uy, vx, vy, half, cx, cy, area };
  }
  function shapePath(ctx, s, g) {
    ctx.beginPath();
    if (s.kind === 'tpl-circle') { ctx.arc(s.x1, s.y1, g.len, 0, Math.PI * 2); return; }
    const px = s.x1 + g.ux * g.len, py = s.y1 + g.uy * g.len;
    if (s.kind === 'tpl-cone') { ctx.moveTo(s.x1, s.y1); ctx.lineTo(px + g.vx * g.half, py + g.vy * g.half); ctx.lineTo(px - g.vx * g.half, py - g.vy * g.half); }
    else { ctx.moveTo(s.x1 + g.vx * g.half, s.y1 + g.vy * g.half); ctx.lineTo(px + g.vx * g.half, py + g.vy * g.half); ctx.lineTo(px - g.vx * g.half, py - g.vy * g.half); ctx.lineTo(s.x1 - g.vx * g.half, s.y1 - g.vy * g.half); }
    ctx.closePath();
  }
  // véletlen pont a sablonon belül; `along` = 0..1, mennyire van a kiindulóponttól (söpréshez)
  function sample(s, g) {
    if (s.kind === 'tpl-circle') { const r = g.len * Math.sqrt(Math.random()), a = Math.random() * Math.PI * 2; return { x: s.x1 + Math.cos(a) * r, y: s.y1 + Math.sin(a) * r, along: r / g.len }; }
    const along = s.kind === 'tpl-cone' ? Math.sqrt(Math.random()) : Math.random();
    const d = along * g.len, w = s.kind === 'tpl-cone' ? d / 2 : g.half;
    const lat = rnd(-1, 1) * w;
    return { x: s.x1 + g.ux * d + g.vx * lat, y: s.y1 + g.uy * d + g.vy * lat, along };
  }

  // villám: cikcakkos vonal két pont között (opcionálisan ágakkal)
  function bolt(x1, y1, x2, y2, jag, branches) {
    const segs = [], n = Math.max(6, Math.round(Math.hypot(x2 - x1, y2 - y1) / (jag * 0.9)));
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    const pts = [[x1, y1]];
    for (let i = 1; i < n; i++) { const t = i / n, off = rnd(-1, 1) * jag * (1 - Math.abs(t - 0.5)); pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]); }
    pts.push([x2, y2]); segs.push(pts);
    if (branches) for (let b = 0; b < branches; b++) {
      const i = 1 + Math.floor(Math.random() * (pts.length - 2)), [bx, by] = pts[i];
      const ang = Math.atan2(dy, dx) + rnd(-1.1, 1.1), bl = l * rnd(0.12, 0.3);
      segs.push(bolt(bx, by, bx + Math.cos(ang) * bl, by + Math.sin(ang) * bl, jag * 0.6, 0)[0]);
    }
    return segs;
  }
  function drawBolt(ctx, segs, alpha, width, color) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    segs.forEach((pts, i) => {
      const w = i ? width * 0.5 : width;
      ctx.beginPath(); pts.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.globalAlpha = alpha * 0.45; ctx.strokeStyle = color; ctx.lineWidth = w * 3.2; ctx.stroke();
      ctx.globalAlpha = alpha; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w; ctx.stroke();
    });
    ctx.restore();
  }
  function star(ctx, x, y, r, spikes, rot) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) { const rr = i % 2 ? r * 0.28 : r, a = rot + i * Math.PI / spikes; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
  }
  function glow(ctx, x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const fireColor = f => f < 0.18 ? '#fff7ae' : f < 0.4 ? '#fbbf24' : f < 0.62 ? '#f97316' : f < 0.82 ? '#dc2626' : '#3f3f46';

  // ── részecske-rajzolás ─────────────────────────────────────────
  function drawParts(ctx) {
    for (const p of parts) {
      const f = p.life / p.max;
      ctx.save();
      if (p.add) ctx.globalCompositeOperation = 'lighter';
      const a = (p.alpha ?? 1) * (p.fadeIn ? Math.min(1, f / p.fadeIn) : 1) * (1 - Math.pow(f, p.fadePow || 1.6));
      ctx.globalAlpha = clamp(a, 0, 1);
      const size = p.size * (p.grow ? 1 + f * p.grow : 1 - f * (p.shrink ?? 0.6));
      if (p.kind === 'flame') {
        const c = fireColor(f);
        if (f > 0.82) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha *= 0.45; }
        glow(ctx, p.x, p.y, Math.max(0.5, size * (f > 0.82 ? 1.6 : 1)), c, ctx.globalAlpha);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.4, size), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'streak') {
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.6, size * 0.5); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke();
      } else if (p.kind === 'puff') {
        glow(ctx, p.x, p.y, Math.max(1, size), p.color, ctx.globalAlpha);
      } else if (p.kind === 'shard') {
        ctx.fillStyle = p.color; ctx.translate(p.x, p.y); ctx.rotate(p.rot + f * (p.spin || 0));
        ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.35, 0); ctx.lineTo(0, size); ctx.lineTo(-size * 0.35, 0); ctx.closePath(); ctx.fill();
      } else if (p.kind === 'twinkle') {
        ctx.fillStyle = p.color; star(ctx, p.x, p.y, Math.max(0.6, size * (0.6 + 0.4 * Math.sin(p.life * 18))), 4, p.rot || 0); ctx.fill();
      } else if (p.kind === 'bubble') {
        ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(0.6, size * 0.25); ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.6, size), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // ── területi effektek ──────────────────────────────────────────
  function areaEffect(type, s, grid, hits) {
    const g = geo(s, grid), now = clock();
    const cells = clamp(g.area / (grid * grid), 1, 120);
    const sweep = s.kind === 'tpl-circle' ? 0.18 : 0.35;      // ennyi idő alatt ér végig a „front”
    const dur = { fire: 1700, ice: 1800, lightning: 1100, poison: 2400, holy: 1900, arcane: 1800, thunder: 1300 }[type] || 1500;
    const e = { kind: 'area', type, s, g, grid, t0: now, dur, hits, spawnAcc: 0 };
    // előre elkészített elemek
    if (type === 'ice') e.crystals = Array.from({ length: Math.round(clamp(cells * 1.6, 5, 60)) }, () => { const p = sample(s, g); return { ...p, r: grid * rnd(0.14, 0.3), rot: rnd(0, Math.PI), shattered: false }; });
    if (type === 'poison') e.clouds = Array.from({ length: Math.round(clamp(cells * 1.2, 4, 40)) }, () => { const p = sample(s, g); return { ...p, r: grid * rnd(0.5, 0.95), dx: rnd(-8, 8), dy: rnd(-10, 2) }; });
    if (type === 'holy') e.beams = Array.from({ length: Math.round(clamp(cells * 0.9, 3, 30)) }, () => ({ ...sample(s, g), w: grid * rnd(0.12, 0.26), h: grid * rnd(1.1, 2.1), d: rnd(0, 0.5) }));
    if (type === 'lightning') e.boltT = 0;
    e.update = (t, dt) => {
      const el = (t - e.t0) / 1000;
      const front = clamp(el / sweep, 0, 1);
      const spawnFor = (until, perCell, fn) => {
        if (el > until) return;
        e.spawnAcc += perCell * cells * dt;
        while (e.spawnAcc >= 1) { e.spawnAcc -= 1; const p = sample(s, g); if (p.along <= front + 0.02) fn(p); }
      };
      if (type === 'fire') spawnFor(0.95, 22, p => P({ kind: 'flame', add: true, x: p.x, y: p.y, vx: rnd(-12, 12), vy: -rnd(25, 70) * grid / 70, max: rnd(0.45, 0.85), size: grid * rnd(0.18, 0.38), shrink: 0.5 }));
      if (type === 'poison') spawnFor(1.8, 2.2, p => P({ kind: 'bubble', x: p.x, y: p.y, vy: -rnd(8, 22), vx: rnd(-6, 6), max: rnd(0.6, 1.1), size: grid * rnd(0.04, 0.09), color: '#bbf7d0', grow: 0.6 }));
      if (type === 'holy') spawnFor(1.4, 5, p => P({ kind: 'twinkle', add: true, x: p.x, y: p.y, vy: -rnd(15, 40), max: rnd(0.6, 1.2), size: grid * rnd(0.05, 0.11), color: '#fef3c7', rot: rnd(0, 1) }));
      if (type === 'arcane') spawnFor(1.1, 7, p => { const a = Math.atan2(p.y - g.cy, p.x - g.cx); P({ kind: 'spark', add: true, x: p.x, y: p.y, vx: -Math.sin(a) * 60 - Math.cos(a) * 30, vy: Math.cos(a) * 60 - Math.sin(a) * 30, max: rnd(0.5, 0.9), size: grid * rnd(0.03, 0.06), color: pick(['#e9d5ff', '#c084fc', '#a855f7']) }); });
      if (type === 'thunder' && !e.dusted && el > 0.05) {
        e.dusted = true;
        for (let i = 0; i < clamp(cells * 4, 12, 110); i++) { const p = sample(s, g); const a = Math.atan2(p.y - s.y1, p.x - s.x1); const sp = rnd(60, 160) * grid / 70; P({ kind: 'puff', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, drag: 0.94, max: rnd(0.6, 1.1), size: grid * rnd(0.15, 0.3), grow: 1.4, color: 'rgba(214,211,209,0.55)' }); }
      }
      if (type === 'ice') e.crystals.forEach(c => {
        if (!c.shattered && el > 1.15 + c.along * 0.2) {
          c.shattered = true;
          for (let k = 0; k < 5; k++) { const a = rnd(0, Math.PI * 2), sp = rnd(40, 110) * grid / 70; P({ kind: 'shard', x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, grav: 140, max: rnd(0.4, 0.7), size: c.r * rnd(0.25, 0.45), rot: a, spin: rnd(-6, 6), color: pick(['#e0f2fe', '#bae6fd', '#ffffff']) }); }
        }
      });
      if (type === 'lightning') { e.boltT -= dt; if (e.boltT <= 0 && el < 0.85) { e.boltT = 0.07; e.bolts = makeAreaBolts(s, g, grid); } }
    };
    return e;
  }
  function makeAreaBolts(s, g, grid) {
    const out = [];
    if (s.kind === 'tpl-line') out.push(...bolt(s.x1, s.y1, s.x2, s.y2, grid * 0.35, 3));
    else {
      const n = s.kind === 'tpl-circle' ? 5 : 4;
      for (let i = 0; i < n; i++) { const p = sample(s, g); const from = s.kind === 'tpl-circle' ? [g.cx, g.cy] : [s.x1, s.y1]; out.push(...bolt(from[0], from[1], p.x, p.y, grid * 0.3, 1)); }
    }
    return out;
  }
  function drawArea(ctx, e, now) {
    const el = (now - e.t0) / 1000, d = e.dur / 1000, { s, g, grid, type } = e;
    const inOut = (a, b, c) => el < a ? el / a : el < b ? 1 : Math.max(0, 1 - (el - b) / c);
    ctx.save();
    // alap-ragyogás a területen
    const base = { fire: ['rgba(251,146,60,0.42)', 0.15, 0.7, 0.7], ice: ['rgba(186,230,253,0.40)', 0.3, 1.2, 0.5], lightning: ['rgba(191,219,254,0.55)', 0.04, 0.05, 0.8], poison: ['rgba(74,222,128,0.26)', 0.4, 1.6, 0.6], holy: ['rgba(253,230,138,0.40)', 0.3, 1.3, 0.6], arcane: ['rgba(192,132,252,0.30)', 0.3, 1.2, 0.5], thunder: ['rgba(226,232,240,0.30)', 0.05, 0.1, 0.5] }[type];
    if (base) {
      let a = inOut(base[1], base[2], base[3]);
      if (type === 'lightning') a = (Math.sin(el * 55) > 0.2 ? 1 : 0.25) * Math.max(0, 1 - el / 0.9);
      shapePath(ctx, s, g); ctx.save(); ctx.clip();
      ctx.globalAlpha = clamp(a, 0, 1); ctx.fillStyle = base[0];
      ctx.fillRect(g.cx - g.len * 2, g.cy - g.len * 2, g.len * 4, g.len * 4);
      ctx.restore();
    }
    if (type === 'ice') {
      e.crystals.forEach(c => {
        if (c.shattered) return;
        const grow = clamp((el - c.along * 0.35) / 0.35, 0, 1); if (grow <= 0) return;
        ctx.save(); ctx.globalAlpha = 0.9; ctx.fillStyle = 'rgba(224,242,254,0.85)'; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = Math.max(1, grid * 0.02);
        star(ctx, c.x, c.y, c.r * ease(grow), 6, c.rot); ctx.fill(); ctx.stroke(); ctx.restore();
      });
    }
    if (type === 'poison') {
      const a = inOut(0.45, 1.7, 0.7);
      shapePath(ctx, s, g); ctx.save(); ctx.clip();
      e.clouds.forEach(c => { const k = ease(clamp((el - c.along * 0.3) / 0.6, 0, 1)); glow(ctx, c.x + c.dx * el, c.y + c.dy * el, c.r * (0.6 + 0.5 * k), 'rgba(34,197,94,0.55)', a * k * 0.8); });
      ctx.restore();
    }
    if (type === 'holy') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      e.beams.forEach(b => {
        const k = clamp((el - b.d) / 0.35, 0, 1) * Math.max(0, 1 - Math.max(0, el - 1.2) / 0.6); if (k <= 0) return;
        const gr = ctx.createLinearGradient(b.x, b.y - b.h, b.x, b.y);
        gr.addColorStop(0, 'rgba(254,243,199,0)'); gr.addColorStop(0.7, 'rgba(253,230,138,0.65)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
        ctx.globalAlpha = k; ctx.fillStyle = gr; ctx.fillRect(b.x - b.w / 2, b.y - b.h * ease(k), b.w, b.h * ease(k));
      });
      ctx.restore();
    }
    if (type === 'arcane') {
      const a = inOut(0.3, 1.25, 0.5), rot = el * 1.6;
      const R = s.kind === 'tpl-circle' ? g.len : Math.min(g.len, g.half * 2) * 0.5;
      const cx = s.kind === 'tpl-circle' ? s.x1 : g.cx, cy = s.kind === 'tpl-circle' ? s.y1 : g.cy;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a; ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = Math.max(1, grid * 0.04);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.92 * ease(clamp(el / 0.4, 0, 1)), 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.72 * ease(clamp(el / 0.5, 0, 1)), 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e9d5ff'; ctx.font = `${Math.max(8, grid * 0.28)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const glyphs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃ';
      for (let i = 0; i < 12; i++) { const ang = rot + i * Math.PI / 6; ctx.fillText(glyphs[i], cx + Math.cos(ang) * R * 0.82, cy + Math.sin(ang) * R * 0.82); }
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) { const ang = -rot * 0.7 + i * Math.PI * 4 / 5; const x = cx + Math.cos(ang) * R * 0.7, y = cy + Math.sin(ang) * R * 0.7; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke(); ctx.restore();
      if (el > 1.1 && el < 1.35) { shapePath(ctx, s, g); ctx.save(); ctx.clip(); ctx.globalAlpha = 1 - (el - 1.1) / 0.25; ctx.fillStyle = 'rgba(233,213,255,0.5)'; ctx.fillRect(g.cx - g.len * 2, g.cy - g.len * 2, g.len * 4, g.len * 4); ctx.restore(); }
    }
    if (type === 'thunder') {
      const R = s.kind === 'tpl-circle' ? g.len : g.len;
      shapePath(ctx, s, g); ctx.save(); ctx.clip();
      for (let k = 0; k < 3; k++) { const f = clamp((el - k * 0.12) / 0.7, 0, 1); if (f <= 0 || f >= 1) continue; ctx.globalAlpha = (1 - f) * 0.9; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = grid * 0.12 * (1 - f) + 1; ctx.beginPath(); ctx.arc(s.x1, s.y1, R * ease(f), 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    if (type === 'lightning' && e.bolts && el < 0.9) drawBolt(ctx, e.bolts, Math.sin(el * 70) > -0.3 ? 1 : 0.35, Math.max(1.5, grid * 0.045), '#93c5fd');
    if (type === 'fire' && el < 0.3) { // kezdő felvillanás
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, s.kind === 'tpl-circle' ? s.x1 : s.x1, s.kind === 'tpl-circle' ? s.y1 : s.y1, (s.kind === 'tpl-circle' ? g.len : g.len * 0.6) * ease(el / 0.3), 'rgba(255,237,160,0.9)', 1 - el / 0.3);
      ctx.restore();
    }
    ctx.restore();
    // az érintett tokenek felvillannak (a söpréssel együtt)
    drawHits(ctx, e.hits, el - 0.1, COLOR[type] || '#fff', grid, d);
  }
  function drawHits(ctx, hits, el, color, grid, d) {
    if (!hits || !hits.length) return;
    hits.forEach(h => {
      const t = el - (h.delay || 0);
      if (t < 0 || t > 0.9) return;
      const f = t / 0.9;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(ctx, h.x, h.y, h.r * (1.1 + f * 0.6), color, (1 - f) * 0.75);
      ctx.globalAlpha = (1 - f); ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, grid * 0.06) * (1 - f * 0.6);
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r * (1 + f * 0.7), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    });
  }

  // ── lövedékek ──────────────────────────────────────────────────
  const SPEED = { arrow: 1500, fireball: 700, magic: 850, ice: 1100, poison: 620, holy: 900 };
  function projEffect(type, from, to, grid, opts = {}) {
    const now = clock() + (opts.delay || 0);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const instant = type === 'lightning' || type === 'slash';
    const travel = instant ? 0 : Math.max(180, dist / (SPEED[type] || 900) * 1000);
    const e = { kind: 'proj', type, from, to, grid, t0: now, travel, dur: travel + 1000, hit: false, trail: [], curve: opts.curve || 0 };
    e.pos = f => {
      const x = lerp(from.x, to.x, f), y = lerp(from.y, to.y, f);
      const nx = -(to.y - from.y) / (dist || 1), ny = (to.x - from.x) / (dist || 1);
      const bend = type === 'poison' ? -Math.sin(Math.PI * f) * dist * 0.18 : Math.sin(Math.PI * f) * e.curve * dist;
      return { x: x + nx * bend, y: y + ny * bend };
    };
    e.update = (t, dt) => {
      const el = t - e.t0; if (el < 0) return;
      const f = clamp(el / (travel || 1), 0, 1);
      const p = instant ? to : e.pos(f);
      if (!instant && f < 1) {
        e.trail.push({ x: p.x, y: p.y }); if (e.trail.length > 14) e.trail.shift();
        if (type === 'fireball') for (let i = 0; i < 3; i++) P({ kind: 'flame', add: true, x: p.x + rnd(-4, 4), y: p.y + rnd(-4, 4), vx: rnd(-20, 20), vy: rnd(-30, 5), max: rnd(0.25, 0.5), size: grid * rnd(0.12, 0.22) });
        if (type === 'holy' && Math.random() < 0.7) P({ kind: 'twinkle', add: true, x: p.x, y: p.y, vx: rnd(-20, 20), vy: rnd(-20, 20), max: 0.5, size: grid * 0.07, color: '#fef3c7' });
        if (type === 'ice' && Math.random() < 0.6) P({ kind: 'spark', add: true, x: p.x, y: p.y, vx: rnd(-15, 15), vy: rnd(-15, 15), max: 0.4, size: grid * 0.035, color: '#e0f2fe' });
        if (type === 'poison' && Math.random() < 0.5) P({ kind: 'spark', x: p.x, y: p.y, vy: 60, max: 0.4, size: grid * 0.04, color: '#4ade80', grav: 200 });
      }
      if (!e.hit && el >= travel) { e.hit = true; impact(type, to, grid); }
    };
    return e;
  }
  function impact(type, to, grid) {
    const burst = (n, o) => { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(o.min, o.max) * grid / 70; P(Object.assign({ x: to.x, y: to.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }, typeof o.make === 'function' ? o.make(a) : o.make)); } };
    if (type === 'fireball') { burst(46, { min: 60, max: 220, make: () => ({ kind: 'flame', add: true, drag: 0.92, max: rnd(0.4, 0.8), size: grid * rnd(0.2, 0.4) }) }); sound('fireball'); }
    else if (type === 'arrow') burst(12, { min: 40, max: 120, make: () => ({ kind: 'streak', max: rnd(0.2, 0.35), size: grid * 0.06, color: '#fde68a' }) });
    else if (type === 'magic') burst(18, { min: 50, max: 140, make: () => ({ kind: 'twinkle', add: true, drag: 0.93, max: rnd(0.35, 0.6), size: grid * 0.08, color: pick(['#e9d5ff', '#c084fc']) }) });
    else if (type === 'ice') burst(14, { min: 50, max: 150, make: a => ({ kind: 'shard', grav: 160, max: rnd(0.35, 0.6), size: grid * rnd(0.08, 0.14), rot: a, spin: rnd(-8, 8), color: pick(['#e0f2fe', '#bae6fd', '#fff']) }) });
    else if (type === 'poison') { burst(22, { min: 40, max: 130, make: () => ({ kind: 'spark', grav: 220, max: rnd(0.35, 0.6), size: grid * rnd(0.04, 0.08), color: pick(['#4ade80', '#22c55e', '#86efac']) }) }); P({ kind: 'puff', x: to.x, y: to.y, max: 1.1, size: to.r * 1.2, grow: 0.8, color: 'rgba(34,197,94,0.5)' }); }
    else if (type === 'holy') { burst(24, { min: 50, max: 160, make: () => ({ kind: 'twinkle', add: true, drag: 0.93, max: rnd(0.4, 0.8), size: grid * rnd(0.06, 0.12), color: pick(['#fef3c7', '#fcd34d', '#fff']) }) }); sound('holy'); }
    else if (type === 'lightning') { burst(16, { min: 60, max: 180, make: () => ({ kind: 'streak', add: true, max: rnd(0.15, 0.3), size: grid * 0.06, color: '#bfdbfe' }) }); sound('lightning'); }
    else if (type === 'slash') { burst(10, { min: 50, max: 140, make: () => ({ kind: 'streak', add: true, max: rnd(0.15, 0.3), size: grid * 0.05, color: '#fff' }) }); sound('slash'); }
  }
  function drawProj(ctx, e, now) {
    const el = now - e.t0; if (el < 0) return;
    const { type, from, to, grid, travel } = e;
    const f = clamp(el / (travel || 1), 0, 1);
    ctx.save();
    if (type === 'lightning') {
      if (el < 380) { if (!e.segs || Math.floor(el / 60) !== e.segT) { e.segT = Math.floor(el / 60); e.segs = bolt(from.x, from.y, to.x, to.y, grid * 0.3, 2); } drawBolt(ctx, e.segs, Math.sin(el / 18) > -0.4 ? 1 : 0.4, Math.max(1.5, grid * 0.05), '#93c5fd'); }
    } else if (type === 'slash') {
      const k = clamp(el / 260, 0, 1);
      if (k < 1) {
        const ang = Math.atan2(to.y - from.y, to.x - from.x), r = to.r * 1.25;
        ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
        const a0 = ang - 1.3, a1 = ang - 1.3 + 2.6 * ease(k);
        ctx.globalAlpha = 1 - k * 0.6; ctx.lineWidth = Math.max(2, grid * 0.09) * (1 - k * 0.5);
        ctx.beginPath(); ctx.arc(to.x, to.y, r, a0 + Math.max(0, a1 - a0 - 1.4), a1); ctx.stroke();
      }
    } else if (f < 1) {
      const p = e.pos(f);
      // csóva
      ctx.globalCompositeOperation = 'lighter';
      e.trail.forEach((q, i) => { const k = (i + 1) / e.trail.length; ctx.globalAlpha = k * 0.4; ctx.fillStyle = COLOR[type] || '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.8, grid * 0.05 * k), 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      const ang = Math.atan2(to.y - from.y, to.x - from.x);
      if (type === 'arrow') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.translate(p.x, p.y); ctx.rotate(ang);
        const L = grid * 0.7;
        ctx.strokeStyle = '#a16207'; ctx.lineWidth = Math.max(1.5, grid * 0.035); ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.moveTo(grid * 0.12, 0); ctx.lineTo(-grid * 0.04, -grid * 0.06); ctx.lineTo(-grid * 0.04, grid * 0.06); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(-L - grid * 0.1, -grid * 0.07); ctx.lineTo(-L + grid * 0.08, 0); ctx.lineTo(-L - grid * 0.1, grid * 0.07); ctx.closePath(); ctx.fill();
      } else if (type === 'ice') {
        ctx.translate(p.x, p.y); ctx.rotate(ang);
        glow(ctx, 0, 0, grid * 0.3, 'rgba(186,230,253,0.8)', 0.8);
        ctx.globalAlpha = 1; ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(grid * 0.28, 0); ctx.lineTo(0, -grid * 0.07); ctx.lineTo(-grid * 0.2, 0); ctx.lineTo(0, grid * 0.07); ctx.closePath(); ctx.fill();
      } else {
        const col = { fireball: 'rgba(253,186,116,1)', magic: 'rgba(216,180,254,1)', poison: 'rgba(134,239,172,1)', holy: 'rgba(254,243,199,1)' }[type] || '#fff';
        const rr = grid * (type === 'fireball' ? 0.26 : type === 'magic' ? 0.12 : 0.18);
        glow(ctx, p.x, p.y, rr * 2.4, col, 0.7);
        ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, rr * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    if (el >= travel) drawHits(ctx, [{ x: to.x, y: to.y, r: to.r }], (el - travel) / 1000, COLOR[type] || '#fff', grid, 1);
  }

  // ── rajzolás legfelül (a tokenek, a sablon és a hangulat-szűrő fölött), térkép-koordinátákban ──
  A.addRenderHook('screen', ctx => {
    if (!effects.length && !parts.length) return;
    const now = clock(), cam = A.getCamera();
    ctx.save();
    ctx.translate(cam.x, cam.y); ctx.scale(cam.scale, cam.scale);
    effects.forEach(e => { try { e.kind === 'area' ? drawArea(ctx, e, now) : drawProj(ctx, e, now); } catch (err) { console.warn('Varázslat-effekt hiba:', err); } });
    drawParts(ctx);
    ctx.restore();
  }, 'varázslat-effektek');

  // ── lejátszás + szinkron a játékos ablakkal ─────────────────────
  const seen = new Set();
  function run(payload) {
    if (!payload || seen.has(payload.id) || perf()) return;
    seen.add(payload.id); if (seen.size > 200) seen.clear();
    const grid = Number(payload.grid) || 70;
    if (payload.kind === 'area') {
      effects.push(areaEffect(payload.type, payload.shape, grid, payload.hits || []));
      sound(payload.type);
    } else if (payload.kind === 'proj') {
      (payload.targets || []).forEach((to, i) => {
        if (payload.type === 'magic') for (let k = 0; k < 3; k++) effects.push(projEffect('magic', payload.from, to, grid, { delay: i * 120 + k * 110, curve: rnd(-0.35, 0.35) }));
        else effects.push(projEffect(payload.type, payload.from, to, grid, { delay: i * 140 }));
      });
    }
    kick();
  }
  function broadcast(payload) {
    if (IS_PLAYER) return;
    try { A.postToPlayerView && A.postToPlayerView({ type: MSG_TYPE, payload }); } catch (e) { /* nem kritikus */ }
    try { localStorage.setItem(SYNC_KEY, JSON.stringify({ ...payload, at: Date.now() })); } catch (e) { /* nem kritikus */ }
  }
  function play(payload) { payload.id = payload.id || A.uid(); run(payload); broadcast(payload); }
  if (IS_PLAYER) {
    window.addEventListener('message', e => { const m = e.data; if (m && typeof m === 'object' && m.type === MSG_TYPE) run(m.payload); });
    window.addEventListener('storage', e => { if (e.key === SYNC_KEY && e.newValue) { try { run(JSON.parse(e.newValue)); } catch (err) { /* hibás adat */ } } });
  }

  // a játékosok számára látható tokenek (a rejtettek helyzete ne szivárogjon ki a játékos ablakba)
  const publicToken = t => t && t.visibleToPlayers !== false && t.layer !== 'gm';
  const center = t => ({ x: t.x + t.w / 2, y: t.y + t.h / 2, r: Math.max(t.w, t.h) / 2 });

  // ── varázslat-sablon → területi effekt ──────────────────────────
  const getType = () => { try { const v = localStorage.getItem(TYPE_KEY); return AREA_TYPES.some(t => t[0] === v) ? v : 'fire'; } catch (e) { return 'fire'; } };
  let lastArea = null;
  document.addEventListener('feli:template-placed', e => {
    const d = e.detail; if (!d || !d.shape) return;
    const type = getType();
    const sc = A.activeScene();
    const g = geo(d.shape, d.grid);
    const hitsFor = pub => (d.hitIds || []).map(id => sc.tokens.find(t => t.id === id)).filter(t => t && (!pub || publicToken(t))).map(t => {
      const c = center(t);
      const along = d.shape.kind === 'tpl-circle' ? Math.hypot(c.x - d.shape.x1, c.y - d.shape.y1) / g.len : ((c.x - d.shape.x1) * g.ux + (c.y - d.shape.y1) * g.uy) / g.len;
      return { ...c, delay: clamp(along, 0, 1) * (d.shape.kind === 'tpl-circle' ? 0.18 : 0.35) };
    });
    lastArea = { shape: { ...d.shape }, grid: d.grid, hitIds: d.hitIds };
    if (type === 'none') return;
    const id = A.uid();
    run({ id, kind: 'area', type, shape: d.shape, grid: d.grid, hits: hitsFor(false) });
    broadcast({ id, kind: 'area', type, shape: d.shape, grid: d.grid, hits: hitsFor(true) });
  });

  // ── lövedék indítása ────────────────────────────────────────────
  function fire(type, sourceId, targetIdList) {
    const sc = A.activeScene();
    const src = sc.tokens.find(t => t.id === sourceId);
    const targets = targetIdList.map(id => sc.tokens.find(t => t.id === id)).filter(t => t && t.id !== sourceId);
    if (!src || !targets.length) return false;
    const grid = sc.gridSize || 70;
    const id = A.uid();
    run({ id, kind: 'proj', type, grid, from: center(src), targets: targets.map(center) });
    // a játékos ablakba csak akkor, ha a támadó látható; a rejtett célpontok kimaradnak
    if (publicToken(src)) { const pub = targets.filter(publicToken).map(center); if (pub.length) broadcast({ id, kind: 'proj', type, grid, from: center(src), targets: pub }); }
    return true;
  }
  // gyors akció neve alapján tippelt lövedék
  function guessType(name, src, target, grid) {
    const n = String(name || '').toLowerCase();
    if (/t[űu]z|fire|láng|flame|izzó|égő/.test(n)) return 'fireball';
    if (/jég|jeg|ice|frost|fagy|hideg|cold/.test(n)) return 'ice';
    if (/vill|lightning|shock|electr|menny|thunder/.test(n)) return 'lightning';
    if (/méreg|mereg|poison|sav|acid|toxi|venom/.test(n)) return 'poison';
    if (/gyógy|gyogy|heal|szent|holy|radiant|sacred|fény|feny|guiding|smite/.test(n)) return 'holy';
    if (/mágik|magik|magic|arcane|missile|eldritch|varázs|varazs|lövedék|loveded|sugár|ray|bolt/.test(n)) return 'magic';
    if (/íj|nyíl|nyil|bow|arrow|crossbow|számszer|dart|javelin|dobó|dobo|parittya|sling/.test(n)) return 'arrow';
    if (/kard|sword|fejsze|balta|axe|buzog|mace|tőr|tor\b|dagger|kalapács|hammer|bot\b|staff|ököl|fist|harap|bite|karom|claw|csap|slash|szúr|lándzsa|spear|pöröly|maul|rapier|scimitar|sabre|szablya/.test(n)) return 'slash';
    if (src && target) { const d = Math.hypot(src.x - target.x, src.y - target.y); return d <= grid * 1.6 ? 'slash' : 'arrow'; }
    return 'arrow';
  }
  document.addEventListener('feli:token-action', e => {
    if (IS_PLAYER || perf()) return;
    const d = e.detail || {};
    const targets = (A.targetIds ? A.targetIds() : []).filter(id => id !== d.tokenId);
    if (!targets.length) return;
    const sc = A.activeScene(), src = sc.tokens.find(t => t.id === d.tokenId), first = sc.tokens.find(t => t.id === targets[0]);
    if (!src) return;
    const type = (d.action && d.action.fx) || guessType(d.action && d.action.name, src && center(src), first && center(first), sc.gridSize || 70);
    fire(type, d.tokenId, targets);
  });

  // ── célpont kiválasztása kattintással ───────────────────────────
  let picking = null;
  function tokenAtClient(cx, cy) {
    // ugyanúgy, mint az app.js canvasMousePos-a
    const r = A.canvas().getBoundingClientRect();
    const w = A.screenToWorld(cx - r.left, cy - r.top);
    const toks = A.activeScene().tokens.filter(t => A.getState().role === 'gm' || publicToken(t));
    for (let i = toks.length - 1; i >= 0; i--) { const t = toks[i]; if (w.x >= t.x && w.y >= t.y && w.x <= t.x + t.w && w.y <= t.y + t.h) return t; }
    return null;
  }
  function stopPicking(msg) { if (!picking) return; picking = null; A.canvas().style.cursor = ''; if (msg) A.setStatus(msg); }
  window.addEventListener('mousedown', e => {
    if (!picking || e.target !== A.canvas() || e.button !== 0) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = tokenAtClient(e.clientX, e.clientY);
    const p = picking;
    if (!t || t.id === p.sourceId) { stopPicking('Lövés megszakítva.'); return; }
    stopPicking('');
    fire(p.type, p.sourceId, [t.id]);
  }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && picking) stopPicking('Lövés megszakítva.'); });

  // ── körmenü: 💫 Támadás / varázslat erre… ───────────────────────
  if (!IS_PLAYER && A.registerRadialAction) A.registerRadialAction({
    id: 'spellfx', emoji: '💫', label: 'Támadás / varázslat erre…',
    run(tokenId, sx, sy) {
      const src = A.activeScene().tokens.find(x => x.id === tokenId);
      if (!src) return;
      document.getElementById('spellfxPopup')?.remove();
      const z = A.uiZoom ? A.uiZoom() : 1;
      const pop = document.createElement('div');
      pop.id = 'spellfxPopup'; pop.className = 'actions-popup';
      pop.style.left = (sx / z + 16) + 'px'; pop.style.top = (sy / z - 20) + 'px';
      const targets = (A.targetIds ? A.targetIds() : []).filter(id => id !== tokenId);
      const h = document.createElement('div'); h.className = 'actions-title';
      h.textContent = `${src.name || 'Token'} · ${targets.length ? `célpont: ${targets.length} 🎯` : 'kattints majd a célpontra'}`;
      pop.appendChild(h);
      PROJ_TYPES.forEach(([k, icon, name]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost';
        const n = document.createElement('strong'); n.textContent = `${icon} ${name}`; b.appendChild(n);
        b.addEventListener('click', () => {
          pop.remove();
          if (perf()) { A.setStatus('Teljesítmény módban az effektek ki vannak kapcsolva.'); return; }
          if (targets.length) { fire(k, tokenId, targets); return; }
          picking = { type: k, sourceId: tokenId };
          A.canvas().style.cursor = 'crosshair';
          A.setStatus(`${icon} ${name}: kattints a célpont tokenre (Esc: mégse).`);
        });
        pop.appendChild(b);
      });
      document.body.appendChild(pop);
      const away = ev => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('mousedown', away, true); } };
      setTimeout(() => document.addEventListener('mousedown', away, true), 0);
      document.addEventListener('keydown', function esc(ev) { if (ev.key === 'Escape') { pop.remove(); document.removeEventListener('keydown', esc); } });
    }
  });

  // ── Effekt-választó a Varázslat-sablonok csoportban ─────────────
  if (!IS_PLAYER) {
    const grid = document.querySelector('[data-tool="tpl-circle"]')?.closest('.tool-grid');
    if (grid) {
      const row = document.createElement('div');
      row.className = 'row gap spellfx-row';
      const label = document.createElement('label'); label.className = 'field grow';
      const sel = document.createElement('select'); sel.id = 'spellfxType';
      AREA_TYPES.forEach(([k, icon, name]) => { const o = document.createElement('option'); o.value = k; o.textContent = `${icon} ${name}`; sel.appendChild(o); });
      sel.value = getType();
      sel.addEventListener('change', () => { try { localStorage.setItem(TYPE_KEY, sel.value); } catch (e) { /* nem kritikus */ } });
      label.append('Effekt', sel);
      const replay = document.createElement('button'); replay.type = 'button'; replay.className = 'ghost'; replay.textContent = '▶';
      replay.title = 'Az utoljára letett sablon effektjének újrajátszása';
      replay.addEventListener('click', () => {
        if (!lastArea) { A.setStatus('Előbb tegyél le egy varázslat-sablont.'); return; }
        document.dispatchEvent(new CustomEvent('feli:template-placed', { detail: { ...lastArea, hitIds: (A.templateHitTokens ? A.templateHitTokens(lastArea.shape) : []).map(t => t.id) } }));
      });
      row.append(label, replay);
      grid.insertAdjacentElement('afterend', row);
    }
  }

  window.FeliSpellFx = { play, fire, areaTypes: AREA_TYPES.map(t => t[0]), projTypes: PROJ_TYPES.map(t => t[0]), stats: () => ({ effects: effects.length, parts: parts.length, running: !!raf }),
    // teszteléshez: az óra előretekerése ms ezredmásodperccel, 16 ms-os lépésekben, majd rajzolás
    _advance(ms) { for (let t = 0; t < ms; t += 16) { skew += 16; advance(); } A.render(); } };
})();
