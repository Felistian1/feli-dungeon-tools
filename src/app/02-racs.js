  // ── Rács-geometria: négyzet, hexagon (hegyes vagy lapos tetejű), rács nélkül ──
  const SQRT3 = Math.sqrt(3);
  const hexR = scene => (scene.gridSize || 70) / SQRT3;      // a hexagon köré írt kör sugara (a mezőméret = lapok közti távolság)

  function hexAxial(scene, x, y) {
    const R = hexR(scene);
    return scene.gridType === 'hexV'
      ? { q: (SQRT3 / 3 * x - y / 3) / R, r: (2 / 3 * y) / R }
      : { q: (2 / 3 * x) / R, r: (-x / 3 + SQRT3 / 3 * y) / R };
  }
  function hexCenterFromAxial(scene, q, r) {
    const R = hexR(scene);
    return scene.gridType === 'hexV'
      ? { x: R * SQRT3 * (q + r / 2), y: R * 1.5 * r }
      : { x: R * 1.5 * q, y: R * (SQRT3 / 2 * q + SQRT3 * r) };
  }
  function hexCenterAt(scene, x, y) {
    const a = hexAxial(scene, x, y);
    let rq = Math.round(a.q), rr = Math.round(a.r);
    const rs = Math.round(-a.q - a.r);
    const dq = Math.abs(rq - a.q), dr = Math.abs(rr - a.r), ds = Math.abs(rs + a.q + a.r);
    if (dq > dr && dq > ds) rq = -rr - rs;
    else if (dr > ds) rr = -rq - rs;
    return hexCenterFromAxial(scene, rq, rr);
  }

  // Két pont távolsága mezőkben, a jelenet rács-típusa és átlós-szabálya szerint
  function gridDistanceCells(scene, ax, ay, bx, by) {
    const size = scene.gridSize || 70;
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') {
      const a = hexAxial(scene, ax, ay), b = hexAxial(scene, bx, by);
      const dq = b.q - a.q, dr = b.r - a.r;
      return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr));
    }
    const dx = Math.abs(bx - ax) / size, dy = Math.abs(by - ay) / size;
    if (scene.gridType === 'square' && scene.diagonalRule === 'cheb') return Math.max(dx, dy);
    if (scene.gridType === 'square' && scene.diagonalRule === 'alt') return Math.max(dx, dy) + Math.min(dx, dy) / 2;
    return Math.hypot(dx, dy);
  }
  function formatDistance(scene, cells) {
    const v = cells * (scene.unitValue || 5);
    const txt = v >= 100 ? Math.round(v) : v.toFixed(v < 10 ? 1 : 0);
    return `${cells.toFixed(1)} mező · ${txt} ${scene.unitLabel || 'láb'}`;
  }

  function snapPoint(x, y, size) {
    const scene = activeScene();
    if (!scene.snapGrid || scene.gridType === 'none') return { x, y };
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') {
      const w = size?.w || 0, h = size?.h || 0;
      const c = hexCenterAt(scene, x + w / 2, y + h / 2);
      return { x: c.x - w / 2, y: c.y - h / 2 };
    }
    return { x: snap(x), y: snap(y) };
  }

  function getImage(src) {
    if (!src || String(src).startsWith('idb:')) return null; // hydrate után töltődik be
    if (imageCache.has(src)) return imageCache.get(src);
    const img = new Image();
    img.onload = () => { render(); ensureAuraAnimation(); };
    img.onerror = render;
    img.src = src;
    imageCache.set(src, img);
    return img;
  }

  function isVideoMap(scene = activeScene()) {
    return !!scene?.mapSrc && /^data:video\/(mp4|webm)[;,]/i.test(scene.mapSrc);
  }

  function getVideo(src) {
    if (!src) return null;
    if (videoCache.has(src)) return videoCache.get(src);
    const video = document.createElement('video');
    video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'auto';
    video.onloadeddata = () => { video.play().catch(() => {}); render(); ensureAuraAnimation(); };
    video.oncanplay = () => video.play().catch(() => {});
    video.onerror = render;
    video.src = src;
    videoCache.set(src, video);
    return video;
  }

  function visibleTokens(scene) {
    if (state.role === 'gm' && !uiState.playerView) return scene.tokens;
    return scene.tokens.filter(t => t.visibleToPlayers !== false && t.layer !== 'gm');
  }

  // Kijelölhető tokenek: a GM csak az aktív réteg elemeit fogja meg (mint a Roll20-ban), a játékos csak a token-réteget
  function selectableTokens(scene) {
    const layer = state.role === 'gm' && !uiState.playerView ? (uiState.activeLayer || 'token') : 'token';
    return visibleTokens(scene).filter(t => (t.layer || 'token') === layer);
  }

  function setActiveLayer(layer) {
    if (!TOKEN_LAYERS.includes(layer) || uiState.activeLayer === layer) return;
    uiState.activeLayer = layer;
    // a más rétegen lévő kijelölés megszűnik
    const scene = activeScene();
    [...multiSelectedTokenIds].forEach(id => { const t = scene.tokens.find(x => x.id === id); if (!t || t.layer !== layer) multiSelectedTokenIds.delete(id); });
    const sel = scene.tokens.find(t => t.id === state.selectedTokenId);
    if (sel && sel.layer !== layer) state.selectedTokenId = null;
    document.dispatchEvent(new CustomEvent('feli:layer', { detail: { layer } }));
    syncUi(); render();
  }

  function resizeCanvas() {
    const rect = el.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    el.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    el.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (uiState?.playerViewWindow) applyStoredPlayerViewCamera(false);
    render();
  }

  const chatCommandHooks = [];       // (text, who) => true, ha a modul kezelte a parancsot

