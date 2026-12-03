  function wireSideSheetEvents() {
    el.sideSheetImage.addEventListener('load', () => {
      if (sideSheet.src) fitSideSheetToViewport();
    });
    el.sideSheetZoomOutBtn.addEventListener('click', () => zoomSideSheet(1 / 1.2));
    el.sideSheetZoomInBtn.addEventListener('click', () => zoomSideSheet(1.2));
    el.sideSheetZoomResetBtn.addEventListener('click', resetSideSheetToActualSize);
    el.sideSheetFitBtn.addEventListener('click', fitSideSheetToViewport);
    el.sideSheetViewport.addEventListener('wheel', evt => {
      evt.preventDefault();
      zoomSideSheet(evt.deltaY < 0 ? 1.12 : 1 / 1.12, evt.clientX, evt.clientY);
    }, { passive: false });
    el.sideSheetViewport.addEventListener('mousedown', evt => {
      if (!sideSheet.src) return;
      sideSheet.dragging = true;
      sideSheet.dragStartX = evt.clientX;
      sideSheet.dragStartY = evt.clientY;
      sideSheet.startX = sideSheet.x;
      sideSheet.startY = sideSheet.y;
      el.sideSheetViewport.classList.add('dragging');
    });
    window.addEventListener('mousemove', evt => {
      if (!sideSheet.dragging) return;
      sideSheet.x = sideSheet.startX + (evt.clientX - sideSheet.dragStartX);
      sideSheet.y = sideSheet.startY + (evt.clientY - sideSheet.dragStartY);
      updateSideSheetTransform();
    });
    window.addEventListener('mouseup', () => {
      if (!sideSheet.dragging) return;
      sideSheet.dragging = false;
      el.sideSheetViewport.classList.remove('dragging');
    });

    el.openLargeSheetBtn.addEventListener('click', () => openLargeSheetViewer());
    el.largeSheetCloseBtn.addEventListener('click', closeLargeSheetViewer);
    el.largeSheetBackdrop.addEventListener('click', closeLargeSheetViewer);
    el.largeSheetImage.addEventListener('load', () => {
      if (largeSheet.open) fitLargeSheetToViewport();
    });
    el.largeSheetZoomOutBtn.addEventListener('click', () => zoomLargeSheet(1 / 1.2));
    el.largeSheetZoomInBtn.addEventListener('click', () => zoomLargeSheet(1.2));
    el.largeSheetZoomResetBtn.addEventListener('click', resetLargeSheetToActualSize);
    el.largeSheetFitBtn.addEventListener('click', fitLargeSheetToViewport);
    el.largeSheetViewport.addEventListener('wheel', evt => {
      if (!largeSheet.open) return;
      evt.preventDefault();
      zoomLargeSheet(evt.deltaY < 0 ? 1.12 : 1 / 1.12, evt.clientX, evt.clientY);
    }, { passive: false });
    el.largeSheetViewport.addEventListener('mousedown', evt => {
      if (!largeSheet.open || !largeSheet.src) return;
      largeSheet.dragging = true;
      largeSheet.dragStartX = evt.clientX;
      largeSheet.dragStartY = evt.clientY;
      largeSheet.startX = largeSheet.x;
      largeSheet.startY = largeSheet.y;
      el.largeSheetViewport.classList.add('dragging');
    });
    window.addEventListener('mousemove', evt => {
      if (!largeSheet.dragging) return;
      largeSheet.x = largeSheet.startX + (evt.clientX - largeSheet.dragStartX);
      largeSheet.y = largeSheet.startY + (evt.clientY - largeSheet.dragStartY);
      updateLargeSheetTransform();
    });
    window.addEventListener('mouseup', () => {
      if (!largeSheet.dragging) return;
      largeSheet.dragging = false;
      el.largeSheetViewport.classList.remove('dragging');
    });
  }

  function randomTokenColor() {
    const colors = ['#7c3aed', '#2563eb', '#16a34a', '#dc2626', '#d97706', '#0891b2', '#be185d'];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  // Réteg: a token a tömb végén (előre) vagy elején (hátra) rajzolódik.
  function reorderSelectedToken(toFront) {
    const scene = activeScene();
    const ids = multiSelectedTokenIds.size ? multiSelectedTokenIds : new Set(state.selectedTokenId ? [state.selectedTokenId] : []);
    if (!ids.size) return;
    pushHistory(toFront ? 'Token előre hozás' : 'Token hátra küldés');
    const picked = scene.tokens.filter(t => ids.has(t.id));
    const rest = scene.tokens.filter(t => !ids.has(t.id));
    scene.tokens = toFront ? [...rest, ...picked] : [...picked, ...rest];
    saveSoon(); renderTokens(); render();
    setStatus(toFront ? 'Token előrébb került a rétegek között.' : 'Token hátrébb került a rétegek között.');
  }

  function deleteSelectedToken() {
    const scene = activeScene();
    if (!state.selectedTokenId) return;
    pushHistory('Token törlés');
    scene.tokens = scene.tokens.filter(t => t.id !== state.selectedTokenId);
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
  }

  // Névsorszámozás: Goblin -> Goblin 2, Goblin 3 ... (a "másolat" és a meglévő sorszám levágásával)
  function uniqueTokenName(scene, rawName, onlyIfExists = false) {
    const base = String(rawName || 'Token').replace(/\s+másolat$/i, '').replace(/\s+\d+$/, '').trim() || 'Token';
    const re = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:\\s+(\\d+))?$', 'i');
    let max = 0, any = false;
    scene.tokens.forEach(t => {
      const m = re.exec(String(t.name || '').trim());
      if (m) { any = true; max = Math.max(max, m[1] ? Number(m[1]) : 1); }
    });
    if (onlyIfExists && !any) return base;
    return `${base} ${max + 1}`;
  }

  function duplicateSelectedToken() {
    const scene = activeScene();
    const t = selectedToken();
    if (!t) return;
    pushHistory('Token duplikálás');
    const copy = { ...t, id: uid(), name: uniqueTokenName(scene, t.name || 'Token'), actions: (t.actions || []).map(a => ({ ...a, id: uid() })), bars: (t.bars || []).map(b => ({ ...b, id: uid() })), attachedTo: '', deathSaves: { s: 0, f: 0 }, x: t.x + 20, y: t.y + 20, statuses: [...(t.statuses || [])], statusDurations: { ...(t.statusDurations || {}) }, darkvision: { ...(t.darkvision || {}) }, sinPresence: { ...(t.sinPresence || {}) } };
    scene.tokens.push(copy);
    state.selectedTokenId = copy.id;
    saveSoon();
    syncUi();
    render();
  }

  function addScene() {
    const name = prompt('Jelenet neve:', `Jelenet ${state.scenes.length + 1}`);
    if (!name) return;
    pushHistory('Jelenet hozzáadás');
    const scene = {
      id: uid(),
      name,
      mapSrc: null,
      gridSize: 70,
      showGrid: true,
      snapGrid: true,
      fog: [],
      tokens: [],
      transitionType: 'auto',
      mood: { preset: 'none', intensity: 35 },
      initiative: [],
      initiativeTurnIndex: 0,
      round: 1
    };
    state.scenes.push(scene);
    state.activeSceneId = scene.id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
  }

  function duplicateScene() {
    const scene = activeScene();
    if (!scene) return;
    pushHistory('Jelenet duplikálás');
    const copy = JSON.parse(JSON.stringify(scene));
    const idMap = new Map();
    copy.id = uid();
    copy.name = `${scene.name || 'Jelenet'} másolat`;
    copy.tokens = (copy.tokens || []).map(token => {
      const oldId = token.id;
      token.id = uid();
      idMap.set(oldId, token.id);
      return normalizeToken(token);
    });
    copy.initiative = (copy.initiative || []).map(item => ({ ...item, id: uid() }));
    state.scenes.push(copy);
    state.activeSceneId = copy.id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
    setStatus(`Jelenet duplikálva: ${copy.name}`);
  }

  function deleteScene() {
    if (state.scenes.length <= 1) {
      alert('Legalább egy jelenet kell.');
      return;
    }
    const scene = activeScene();
    if (!confirm(`Törlöd ezt a jelenetet?\n${scene.name}`)) return;
    pushHistory('Jelenet törlés');
    state.scenes = state.scenes.filter(s => s.id !== scene.id);
    state.activeSceneId = state.scenes[0].id;
    state.selectedTokenId = null;
    saveSoon();
    syncUi();
    render();
    publishPlayerViewCamera(true);
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function fileToDataUrl(file, options = {}) {
    const isCompressibleImage = file?.type?.startsWith('image/') && !['image/gif', 'image/svg+xml'].includes(file.type);
    if (!isCompressibleImage) return readFileAsDataUrl(file);

    const maxDimension = options.maxDimension || 1600;
    const quality = options.quality ?? 0.84;
    return new Promise((resolve, reject) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          let { width, height } = img;
          const scale = Math.min(1, maxDimension / Math.max(width, height));
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const c = canvas.getContext('2d');
          c.imageSmoothingEnabled = true;
          c.imageSmoothingQuality = 'high';
          c.drawImage(img, 0, 0, width, height);
          let dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', quality);
          URL.revokeObjectURL(objectUrl);
          const saved = Math.max(0, file.size - dataUrl.length);
          if (scale < 1 || saved > file.size * 0.15) {
            setStatus(`Kép optimalizálva: ${file.name} · ${formatBytes(file.size)} → kb. ${formatBytes(dataUrl.length)}.`);
          }
          resolve(dataUrl);
        } catch (err) {
          URL.revokeObjectURL(objectUrl);
          readFileAsDataUrl(file).then(resolve, reject);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        readFileAsDataUrl(file).then(resolve, reject);
      };
      img.src = objectUrl;
    });
  }

  function rollDice(expr) {
    const cleaned = String(expr || '').replace(/\s+/g, '').toLowerCase();
    const match = cleaned.match(/^(\d*)d(\d+)([+-]\d+)?$/);
    if (!match) throw new Error('Formátum: 1d20+5 vagy 2d6');
    const count = match[1] ? Number(match[1]) : 1;
    const sides = Number(match[2]);
    const mod = match[3] ? Number(match[3]) : 0;
    if (count < 1 || count > 100 || sides < 2 || sides > 10000) throw new Error('Túl nagy vagy hibás dobás.');
    const rolls = Array.from({ length: count }, () => Math.floor(Math.random() * sides) + 1);
    const total = rolls.reduce((a, b) => a + b, 0) + mod;
    return { expr: cleaned, rolls, mod, total, count, sides };
  }

