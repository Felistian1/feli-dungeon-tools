  // ── Lebegő hangulat-részecskék (por, szentjánosbogár, hamu, parázs, falevél, spóra) ──
  function pHash(i, k) {
    const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  const pMod = (a, b) => ((a % b) + b) % b;

  function drawSceneParticles(rect, scene) {
    const cfg = scene?.particles;
    if (!cfg || cfg.type === 'none' || isPerf()) return;
    const W = rect.width, H = rect.height;
    if (!(W > 0 && H > 0)) return;
    const n = Math.min(150, Math.round(clampNumber(cfg.density, 5, 100, 40) * 1.3));
    const t = performance.now() / 1000;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < n; i++) {
      const r1 = pHash(i, 1), r2 = pHash(i, 2), r3 = pHash(i, 3), r4 = pHash(i, 4);
      if (cfg.type === 'dust') {
        const x = pMod(r1 * W + t * (5 + r3 * 9) + Math.sin(t * 0.4 + i) * 14, W);
        const y = pMod(r2 * H + t * (2 + r4 * 5) + Math.cos(t * 0.3 + i) * 8, H);
        ctx.globalAlpha = 0.12 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7));
        ctx.fillStyle = '#fff4d6';
        ctx.beginPath(); ctx.arc(x, y, 0.8 + r3 * 1.7, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'fireflies') {
        const x = pMod(r1 * W + Math.sin(t * (0.3 + r3 * 0.4) + i) * 70, W);
        const y = pMod(r2 * H + Math.cos(t * (0.25 + r4 * 0.4) + i * 2) * 45, H);
        const pulse = 0.5 + 0.5 * Math.sin(t * (1.1 + r3 * 1.6) + i * 3);
        ctx.fillStyle = '#c8ff7a';
        ctx.globalAlpha = 0.10 * pulse; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.25 * pulse; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.5 + 0.5 * pulse; ctx.fillStyle = '#f7ffd0'; ctx.beginPath(); ctx.arc(x, y, 1.7, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'ash') {
        const x = pMod(r1 * W + Math.sin(t * 0.8 + i) * 22 + t * 4, W);
        const y = pMod(r2 * H + t * (14 + r3 * 24), H);
        ctx.globalAlpha = 0.3 + r3 * 0.3; ctx.fillStyle = r4 > 0.5 ? '#d1d1d6' : '#9a9aa2';
        ctx.beginPath(); ctx.arc(x, y, 1.1 + r4 * 2.2, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'embers') {
        const x = pMod(r1 * W + Math.sin(t * 1.3 + i) * 18, W);
        const y = H - pMod(r2 * H + t * (30 + r3 * 55), H);
        ctx.globalAlpha = (0.35 + 0.65 * Math.abs(Math.sin(t * 5 + i))) * 0.9;
        ctx.fillStyle = r3 > 0.5 ? '#fb923c' : '#fde047';
        ctx.beginPath(); ctx.arc(x, y, 1 + r4 * 2, 0, Math.PI * 2); ctx.fill();
      } else if (cfg.type === 'leaves') {
        const x = pMod(r1 * W + Math.sin(t * 0.7 + i) * 40 + t * 10, W);
        const y = pMod(r2 * H + t * (22 + r3 * 30), H);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * (0.8 + r3 * 2) + i);
        ctx.globalAlpha = 0.75; ctx.fillStyle = ['#a16207', '#65a30d', '#b45309', '#854d0e'][i % 4];
        ctx.beginPath(); ctx.ellipse(0, 0, 5 + r4 * 2, 2.4 + r3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (cfg.type === 'spores') {
        const x = pMod(r1 * W + Math.sin(t * 0.5 + i) * 28, W);
        const y = H - pMod(r2 * H + t * (9 + r3 * 14), H);
        const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + i * 2.1);
        ctx.globalAlpha = 0.2 + 0.6 * pulse;
        ctx.strokeStyle = r4 > 0.5 ? '#a5f3fc' : '#e9d5ff';
        ctx.lineWidth = 1.2;
        const s = 1.5 + pulse * 2.2;
        ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s, y); ctx.moveTo(x, y - s); ctx.lineTo(x, y + s); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSceneMoodOverlay(rect, scene) {
    const mood = scene?.mood || {};
    const preset = mood.preset || 'none';
    const config = SCENE_MOODS[preset];
    const intensity = clampNumber(mood.intensity, 0, 100, 35) / 100;
    if (!config || intensity <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const [r, g, b] = config.color;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${0.08 + intensity * 0.22})`;
    ctx.fillRect(0, 0, rect.width, rect.height);

    const [vr, vg, vb] = config.vignette;
    const grad = ctx.createRadialGradient(rect.width * 0.5, rect.height * 0.45, rect.height * 0.18, rect.width * 0.5, rect.height * 0.5, Math.max(rect.width, rect.height) * 0.7);
    grad.addColorStop(0, `rgba(${vr}, ${vg}, ${vb}, 0)`);
    grad.addColorStop(1, `rgba(${vr}, ${vg}, ${vb}, ${0.18 + intensity * 0.46})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, rect.width, rect.height);

    if (['livingfog', 'sindistortion', 'catastrophe'].includes(preset)) {
      drawCainLivingFog(rect, intensity, performance.now(), preset);
    }

    if (preset === 'rain' || preset === 'snow') {
      drawWeatherOverlay(rect, intensity, performance.now(), preset);
    }

    if (preset === 'casefile' || preset === 'sindistortion' || preset === 'catastrophe') {
      ctx.globalAlpha = 0.12 + intensity * 0.24;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let y = 0; y < rect.height; y += 5) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(rect.width, y + 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18 + intensity * 0.22;
      ctx.fillStyle = '#a100ff';
      ctx.font = '12px ui-monospace, monospace';
      const label = preset === 'sindistortion' ? 'SIN DISTORTION // ACTIVE' : preset === 'catastrophe' ? 'CATASTROPHE FILTER // ACTIVE' : 'CASE FILTER // ACTIVE';
      ctx.fillText(label, 16, rect.height - 18);
    }
    ctx.restore();
  }

  const STATUS_EFFECTS = [
    { id: 'poison',     emoji: '☠️', label: 'Mérgezett' },
    { id: 'fire',       emoji: '🔥', label: 'Égő' },
    { id: 'frozen',     emoji: '❄️', label: 'Fagyott' },
    { id: 'sleep',      emoji: '💤', label: 'Alszik' },
    { id: 'blind',      emoji: '👁️', label: 'Vak' },
    { id: 'stunned',    emoji: '💫', label: 'Elkábult' },
    { id: 'blessed',    emoji: '✨', label: 'Áldott' },
    { id: 'cursed',     emoji: '💀', label: 'Elátkozott' },
    { id: 'rage',       emoji: '😡', label: 'Dühödt' },
    { id: 'invisible',  emoji: '👻', label: 'Láthatatlan' },
    { id: 'restrained', emoji: '⛓️', label: 'Megkötözve' },
    { id: 'dead',       emoji: '💔', label: 'Halott' },
  ];

  function effectById(id) {
    return STATUS_EFFECTS.find(effect => effect.id === id) || null;
  }

  function ensureStatusStore(token) {
    if (!token) return;
    if (!Array.isArray(token.statuses)) token.statuses = [];
    if (!token.statusDurations || typeof token.statusDurations !== 'object') token.statusDurations = {};
  }

  function hasTokenStatus(token, statusId) {
    ensureStatusStore(token);
    return token.statuses.includes(statusId);
  }

  function toggleTokenStatus(token, statusId) {
    ensureStatusStore(token);
    const idx = token.statuses.indexOf(statusId);
    if (idx >= 0) {
      token.statuses.splice(idx, 1);
      delete token.statusDurations[statusId];
      return false;
    }
    token.statuses.push(statusId);
    if (!(statusId in token.statusDurations)) token.statusDurations[statusId] = 0;
    return true;
  }

  function setStatusDuration(token, statusId, value) {
    ensureStatusStore(token);
    if (!token.statuses.includes(statusId)) return;
    const n = Number(value);
    token.statusDurations[statusId] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function getStatusDuration(token, statusId) {
    ensureStatusStore(token);
    const n = Number(token.statusDurations[statusId]);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function durationLabel(token, statusId) {
    const n = getStatusDuration(token, statusId);
    return n > 0 ? `${n} kör` : '∞';
  }

  function tickStatusDurations() {
    const scene = activeScene();
    let removed = [];
    scene.tokens.forEach(token => {
      ensureStatusStore(token);
      token.statuses.slice().forEach(statusId => {
        const n = getStatusDuration(token, statusId);
        if (n <= 0) return;
        if (n === 1) {
          token.statuses = token.statuses.filter(s => s !== statusId);
          delete token.statusDurations[statusId];
          const effect = effectById(statusId);
          removed.push(`${token.name || 'Token'}: ${effect?.label || statusId}`);
        } else {
          token.statusDurations[statusId] = n - 1;
        }
      });
    });
    saveSoon();
    syncUi();
    render();
    setStatus(removed.length ? `Lejárt állapotok: ${removed.join(', ')}` : 'Státusz időtartamok csökkentve.');
  }

  const AURA_EFFECTS = {
    blessed: {
      soft: 'rgba(250, 204, 21, 0.18)',
      ring: 'rgba(253, 224, 71, 0.86)',
      drift: 1
    },
    cursed: {
      soft: 'rgba(147, 51, 234, 0.18)',
      ring: 'rgba(216, 180, 254, 0.82)',
      drift: -1
    }
  };

  function hasAuraStatus(token) {
    return Array.isArray(token?.statuses) && token.statuses.some(status => AURA_EFFECTS[status]);
  }

  function isAnimatedGifMap(scene = activeScene()) {
    return !!scene?.mapSrc && /^data:image\/gif[;,]/i.test(scene.mapSrc);
  }

  function hasAnimatedAuras(scene = activeScene()) {
    if (!scene) return false;
    if (isVideoMap(scene) || isAnimatedGifMap(scene)) return true;           // a mozgó térkép teljesítmény módban is mozog
    if (isPerf()) return false;
    return hasAnimatedAtmosphere(scene) || visibleTokens(scene).some(token => hasAuraStatus(token) || hasParticleStatus(token) || token.sinPresence?.enabled) || hasTurnMarkers(scene);
  }

  function ensureAuraAnimation(scene = activeScene()) {
    if (hasAnimatedAuras(scene)) {
      if (!auraAnimationFrame && !auraAnimationTimeout) {
        const frameMs = (isVideoMap(scene) || isAnimatedGifMap(scene)) ? 1000 / 30 : AURA_FRAME_MS;
        auraAnimationTimeout = setTimeout(() => {
          auraAnimationTimeout = null;
          auraAnimationFrame = requestAnimationFrame(animateAuras);
        }, frameMs);
      }
      return;
    }
    if (auraAnimationTimeout) {
      clearTimeout(auraAnimationTimeout);
      auraAnimationTimeout = null;
    }
    if (auraAnimationFrame) {
      cancelAnimationFrame(auraAnimationFrame);
      auraAnimationFrame = null;
    }
  }

  function animateAuras() {
    auraAnimationFrame = null;
    if (!hasAnimatedAuras()) return;
    renderInFrame();
  }

  function drawStatusAuras(token, time) {
    if (!hasAuraStatus(token)) return;

    const statuses = token.statuses.filter(status => AURA_EFFECTS[status]);
    const cx = token.x + token.w / 2;
    const cy = token.y + token.h / 2;
    const scale = Math.max(0.35, camera.scale || 1);
    const baseRadius = Math.max(token.w, token.h) * 0.56;

    ctx.save();
    ctx.lineCap = 'round';

    statuses.forEach((status, index) => {
      const aura = AURA_EFFECTS[status];
      const pulse = Math.sin(time / 760 + index * 1.35) * 0.5 + 0.5;
      const radius = baseRadius + (6 + index * 5 + pulse * 4) / scale;

      // Olcsó aura: nincs radial gradient, nincs sok apró particle, csak két stroke.
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.75;
      ctx.strokeStyle = aura.soft;
      ctx.lineWidth = (8 + pulse * 4) / scale;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.58 + pulse * 0.28;
      ctx.strokeStyle = aura.ring;
      ctx.lineWidth = (2.2 + pulse * 1.2) / scale;
      if (status === 'cursed') {
        ctx.setLineDash([7 / scale, 8 / scale]);
        ctx.lineDashOffset = (time / 120) * aura.drift;
      } else {
        ctx.setLineDash([]);
      }
      ctx.beginPath();
      ctx.arc(cx, cy, radius + (2 / scale), 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.restore();
  }

  function resolveTokenFrame(token) {
    if (!token) return null;
    if (token.frameId) {
      const fromLibrary = state.tokenFrameLibrary?.find(frame => frame.id === token.frameId);
      if (fromLibrary?.src) return fromLibrary;
    }
    if (token.frameSrc) return { id: token.frameId || null, name: token.frameName || 'Keret', src: token.frameSrc };
    return null;
  }

  function tokenFramePadding(token) {
    // A keret nem a tokenre kerül, hanem köré: a token a keret belső részében ül.
    // A százalékos padding együtt nő/zsugorodik a tokennel, ezért zoomnál és átméretezésnél stabil marad.
    return Math.max(6, Math.min(token.w || 0, token.h || 0) * 0.28);
  }

  function tokenFrameBox(token) {
    const pad = tokenFramePadding(token);
    return {
      x: token.x - pad,
      y: token.y - pad,
      w: token.w + pad * 2,
      h: token.h + pad * 2
    };
  }

  function tokenVisualBox(token) {
    return resolveTokenFrame(token) ? tokenFrameBox(token) : { x: token.x, y: token.y, w: token.w, h: token.h };
  }

  function drawTokenFrame(token) {
    const frame = resolveTokenFrame(token);
    if (!frame?.src) return;
    const img = getImage(frame.src);
    if (!img || !img.complete || img.naturalWidth <= 0) return;
    const box = tokenFrameBox(token);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    ctx.restore();
  }

  function drawMultiSelectionOverlay() {
    const scene = activeScene();
    if (!scene) return;
    const selectedIds = multiSelectedTokenIds;
    if (selectedIds.size > 1) {
      for (const token of scene.tokens) {
        if (!selectedIds.has(token.id)) continue;
        const box = tokenVisualBox(token);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2 + 9 / camera.scale, box.h / 2 + 9 / camera.scale, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2.5 / camera.scale;
        ctx.setLineDash([7 / camera.scale, 5 / camera.scale]);
        ctx.strokeStyle = '#38bdf8';
        ctx.stroke();
        ctx.restore();
      }
    }
    if (drag?.kind === 'marquee') {
      const x = Math.min(drag.startWorldX, drag.currentWorldX), y = Math.min(drag.startWorldY, drag.currentWorldY);
      const w = Math.abs(drag.currentWorldX - drag.startWorldX), h = Math.abs(drag.currentWorldY - drag.startWorldY);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.13)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2 / camera.scale;
      ctx.setLineDash([8 / camera.scale, 5 / camera.scale]);
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }
  }

  function drawTokenSelectionRing(token, selected = false) {
    const box = tokenVisualBox(token);
    const pad = (selected ? 4 : 2) / camera.scale;
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const rx = box.w / 2 + pad;
    const ry = box.h / 2 + pad;

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = (selected ? 4 : 2) / camera.scale;
    ctx.strokeStyle = selected ? '#fde68a' : 'rgba(229, 231, 235, 0.55)';
    ctx.stroke();
    ctx.restore();
  }


