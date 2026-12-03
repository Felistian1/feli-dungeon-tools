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


