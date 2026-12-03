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


