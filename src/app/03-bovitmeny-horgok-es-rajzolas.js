  // ── Bővítmény-horgok: a külön modulok (extras, fog, shapes stb.) ezeken keresztül csatlakoznak ──
  const toolPlugins = new Map();      // eszköz-azonosító -> { down, move, up, hover, dblclick, key, context, hint, cursor }
  const renderHooks = { afterGrid: [], world: [], screen: [], token: [] };
  const tokenMoveHooks = [];          // (info) a token-húzás közben
  const tokenDropHooks = [];          // (info) a token elengedésekor

  // Egy hibás rajzoló-szakasz ne vigye magával az egész felületet: a hiba egyszer kiíródik, a többi szakasz fut tovább.
  const loggedStageErrors = new Set();
  function safeStep(name, fn, ...args) {
    try { return fn(...args); }
    catch (err) {
      if (!loggedStageErrors.has(name)) {
        loggedStageErrors.add(name);
        console.error(`Hiba a(z) "${name}" lépésben (a többi lépés tovább fut):`, err);
      }
      return undefined;
    }
  }
  function safeStage(name, fn) {
    ctx.save();
    try { fn(); }
    catch (err) {
      if (!loggedStageErrors.has(name)) {
        loggedStageErrors.add(name);
        console.error(`Rajzolási hiba a(z) "${name}" szakaszban (kihagyva):`, err);
      }
    }
    ctx.restore();
  }

  // Gyorsítás (2026-12-01): a render() kérések képkockánként egyszer rajzolnak (egér- / húzás-események
  // akár 500-szor is jöhetnek másodpercenként). Ahol azonnal kell a kép (pl. pillanatkép), ott renderNow().
  // Amíg a főmenü vagy egy teljes képernyős eszköz takarja a VTT-t, nem rajzol; utána egyszer frissít.
  let renderQueued = 0, renderSkipped = false;
  const vttCovered = () => !uiState?.playerViewWindow && (document.body.classList.contains('hub-open') || document.body.classList.contains('relmap-open'));
  function render() {
    if (renderQueued) return;
    renderQueued = requestAnimationFrame(() => {
      renderQueued = 0;
      if (vttCovered()) { renderSkipped = true; return; }
      renderNow();
    });
  }
  // már egy requestAnimationFrame-en belülről (animációk): rögtön rajzol, nem vár még egy képkockát
  function renderInFrame() {
    if (vttCovered()) { renderSkipped = true; return; }
    if (renderQueued) { cancelAnimationFrame(renderQueued); renderQueued = 0; }
    renderNow();
  }
  new MutationObserver(() => { if (renderSkipped && !vttCovered()) { renderSkipped = false; render(); } })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });

  function renderNow() {
    const rect = el.canvas.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    safeStage('háttér', () => drawBackground(rect.width, rect.height));

    ctx.translate(camera.x, camera.y);
    ctx.scale(camera.scale, camera.scale);

    const scene = activeScene();
    safeStage('térkép', () => drawMap(scene));
    if (scene.showGrid) safeStage('rács', () => drawGrid(scene, rect));
    renderHooks.afterGrid.forEach(h => safeStage(h.name, () => h.fn(ctx, scene, camera)));
    safeStage('köd', () => drawFog(scene));
    safeStage('látás-zónák', () => drawTokenVisionZones(scene));
    safeStage('aurák', () => drawTokenAuras(scene));
    safeStage('rajzok', () => drawDrawings(scene));
    safeStage('falak', () => drawWalls(scene));
    safeStage('tokenek', () => drawTokens(scene));
    renderHooks.world.forEach(h => safeStage(h.name, () => h.fn(ctx, scene, camera)));
    safeStage('kijelölés', () => drawMultiSelectionOverlay());
    safeStage('HP számok', () => drawHpFloaters());
    safeStage('ping', () => drawPings());
    safeStage('mutató', () => drawPointer());
    safeStage('sablon', () => drawTemplate(scene));
    safeStage('mérés', () => drawRuler(scene));

    ctx.restore();
    safeStep('hangulat', drawSceneMoodOverlay, rect, scene);
    safeStep('részecskék', drawSceneParticles, rect, scene);
    renderHooks.screen.forEach(h => safeStep(h.name, h.fn, ctx, rect, scene));
    safeStep('animáció-ütemezés', ensureAuraAnimation, scene);
    if (fxBusy) fxKick();
  }

  function drawBackground(w, h) {
    if (isCainSystem()) {
      const grad = ctx.createRadialGradient(w * 0.42, h * 0.3, 30, w * 0.5, h * 0.48, Math.max(w, h));
      grad.addColorStop(0, '#17101e');
      grad.addColorStop(0.45, '#08070b');
      grad.addColorStop(1, '#020204');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#a100ff';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = '#ffffff';
      for (let x = 8; x < w; x += 22) {
        for (let y = 10; y < h; y += 22) {
          if ((x * 17 + y * 13) % 37 < 3) ctx.fillRect(x, y, 1, 1);
        }
      }
      ctx.restore();
      return;
    }
    const ct = canvasTheme();
    const grad = ctx.createRadialGradient(w * 0.2, h * 0.15, 20, w * 0.35, h * 0.4, Math.max(w, h));
    grad.addColorStop(0, ct.bgA);
    grad.addColorStop(1, ct.bgB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // A vászon színei a választott témából (Feli's Dungeon, Szemkímélő, Erdő …); „Automatikus” témánál az eredeti sötétkék.
  let canvasThemeCache = null;
  function canvasTheme() {
    const root = document.documentElement;
    const key = (root.dataset.theme || '') + '|' + root.style.getPropertyValue('--t-bg');
    if (canvasThemeCache && canvasThemeCache.key === key) return canvasThemeCache;
    const cs = getComputedStyle(root), v = n => cs.getPropertyValue(n).trim();
    canvasThemeCache = root.dataset.theme && v('--t-bg')
      ? { key, bgA: v('--t-surface') || '#1f2b46', bgB: v('--t-deep') || '#0b1020', board: v('--t-bg') || '#111827', edge: v('--t-line') ? `rgba(${v('--t-line')}, .25)` : '#334155', text: v('--t-fg2') || '#94a3b8' }
      : { key, bgA: '#1f2b46', bgB: '#0b1020', board: '#111827', edge: '#334155', text: '#94a3b8' };
    return canvasThemeCache;
  }
  // témaváltáskor azonnal újrarajzolunk (az egyedi szín változását a gyorsítótár kulcsa a következő rajzoláskor észleli)
  new MutationObserver(() => { canvasThemeCache = null; try { render(); } catch (err) { /* nem kritikus */ } })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // Térkép színkorrekció (fényerő, kontraszt, telítettség, színárnyalat)
  function mapFilterCss(scene) {
    const f = scene?.mapFilter;
    if (!f) return '';
    const b = f.brightness ?? 100, c = f.contrast ?? 100, s = f.saturate ?? 100, h = f.hue ?? 0;
    if (b === 100 && c === 100 && s === 100 && h === 0) return '';
    return `brightness(${b}%) contrast(${c}%) saturate(${s}%) hue-rotate(${h}deg)`;
  }
  function withMapFilter(scene, draw) {
    const css = mapFilterCss(scene);
    if (!css || !('filter' in ctx)) { draw(); return; }
    ctx.save();
    ctx.filter = css;
    try { draw(); } finally { ctx.restore(); }
  }

  function drawMap(scene) {
    if (!scene.mapSrc) {
      if (isCainSystem()) {
        drawCainEmptyBoard();
        return;
      }
      ctx.save();
      const ct = canvasTheme();
      ctx.fillStyle = ct.board;
      ctx.fillRect(0, 0, 1400, 900);
      ctx.strokeStyle = ct.edge;
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, 1400, 900);
      ctx.fillStyle = ct.text;
      ctx.font = '28px system-ui';
      // két rövidebb sorban, hogy keskenyebb nézetben se fusson ki a képből
      ctx.fillText('Tölts fel egy térképet bal oldalt,', 70, 100);
      ctx.fillText('vagy használd ezt az üres táblát.', 70, 138);
      ctx.font = '18px system-ui';
      ctx.fillText('Token: + Token. Kép: Token kép feltöltése. Mozgatás: húzás.', 70, 180);
      ctx.restore();
      return;
    }
    if (isVideoMap(scene)) {
      const video = getVideo(scene.mapSrc);
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        withMapFilter(scene, () => ctx.drawImage(video, 0, 0));
      } else {
        ctx.fillStyle = canvasTheme().board; ctx.fillRect(0, 0, 1400, 900);
        ctx.fillStyle = canvasTheme().text; ctx.fillText('MP4 térkép betöltése...', 60, 80);
      }
      return;
    }
    const img = getImage(scene.mapSrc);
    if (img && img.complete && img.naturalWidth > 0) {
      withMapFilter(scene, () => ctx.drawImage(img, 0, 0));
    } else {
      ctx.fillStyle = canvasTheme().board;
      ctx.fillRect(0, 0, 1400, 900);
      ctx.fillStyle = canvasTheme().text;
      ctx.fillText('Térkép betöltése...', 60, 80);
    }
  }

  function drawCainEmptyBoard() {
    ctx.save();
    ctx.fillStyle = '#050407';
    ctx.fillRect(0, 0, 1400, 900);

    // Halftone / dossier noise
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#23142f';
    for (let x = 12; x < 1400; x += 12) {
      for (let y = 12; y < 900; y += 12) {
        if ((x + y * 3) % 48 === 0) ctx.fillRect(x, y, 2, 2);
      }
    }

    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#a100ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, 1372, 872);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0, 0, 1400, 900);

    ctx.fillStyle = '#a100ff';
    ctx.font = '16px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('EVIDENCE BOARD // 01', 44, 42);
    ctx.fillText('CASE_INSTITUTE', 1180, 42);
    ctx.fillText('CAIN VTT // FILE_01 // TEMPORAL', 890, 878);
    ctx.fillText('△ LOG: SYS_OK', 1230, 878);

    // Ghosted entity silhouette
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#f2f2f2';
    ctx.beginPath();
    ctx.ellipse(245, 325, 130, 210, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050407';
    for (let i = 0; i < 14; i++) {
      const ax = 178 + (i % 4) * 42 + (i % 2) * 7;
      const ay = 185 + Math.floor(i / 4) * 44;
      ctx.beginPath();
      ctx.arc(ax, ay, 12 + (i % 3) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Occult seal
    ctx.globalAlpha = 0.20;
    ctx.strokeStyle = '#f2f2f2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(1035, 465, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const x = 1035 + Math.cos(a) * 160;
      const y = 465 + Math.sin(a) * 160;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1035, 465, 28, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f7f1ff';
    ctx.font = '25px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('Tölts fel egy térképet bal oldalt,', 370, 438);
    ctx.fillText('vagy használd ezt az üres táblát.', 370, 472);
    ctx.font = '15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#b013ff';
    ctx.fillText('Token: + Entitás. Kép: Entitás kép feltöltése. Mozgatás: húzás.', 370, 508);

    ctx.save();
    ctx.translate(1320, 480);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#a100ff';
    ctx.font = '18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('VERITAS IN OBSCURO', 0, 0);
    ctx.restore();

    ctx.restore();
  }

  function drawHexGrid(scene, rect) {
    const s = scene.gridSize || 70, R = hexR(scene), pointy = scene.gridType === 'hexV';
    const tl = screenToWorld(0, 0), br = screenToWorld(rect.width, rect.height);
    ctx.save();
    ctx.strokeStyle = isCainSystem() ? 'rgba(161,0,255,0.30)' : 'rgba(255,255,255,0.20)';
    ctx.lineWidth = 1 / camera.scale;
    ctx.beginPath();
    const hexPath = (cx, cy) => {
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 180) * (60 * k + (pointy ? 30 : 0));
        const px = cx + R * Math.cos(a), py = cy + R * Math.sin(a);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    if (pointy) {
      const rowH = R * 1.5;
      for (let r = Math.floor(tl.y / rowH) - 1; r <= Math.ceil(br.y / rowH) + 1; r++) {
        const xOff = ((r % 2) + 2) % 2 ? s / 2 : 0;
        for (let c = Math.floor((tl.x - xOff) / s) - 1; c <= Math.ceil((br.x - xOff) / s) + 1; c++) hexPath(c * s + xOff, r * rowH);
      }
    } else {
      const colW = R * 1.5;
      for (let c = Math.floor(tl.x / colW) - 1; c <= Math.ceil(br.x / colW) + 1; c++) {
        const yOff = ((c % 2) + 2) % 2 ? s / 2 : 0;
        for (let r = Math.floor((tl.y - yOff) / s) - 1; r <= Math.ceil((br.y - yOff) / s) + 1; r++) hexPath(c * colW, r * s + yOff);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawGrid(scene, rect) {
    if (scene.gridType === 'none') return;
    if (scene.gridType === 'hexV' || scene.gridType === 'hexH') { drawHexGrid(scene, rect); return; }
    const size = scene.gridSize || 70;
    const topLeft = screenToWorld(0, 0);
    const bottomRight = screenToWorld(rect.width, rect.height);
    const startX = Math.floor(topLeft.x / size) * size;
    const endX = Math.ceil(bottomRight.x / size) * size;
    const startY = Math.floor(topLeft.y / size) * size;
    const endY = Math.ceil(bottomRight.y / size) * size;

    ctx.save();
    ctx.strokeStyle = isCainSystem() ? 'rgba(161,0,255,0.26)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1 / camera.scale;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += size) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += size) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();
    ctx.restore();
  }

