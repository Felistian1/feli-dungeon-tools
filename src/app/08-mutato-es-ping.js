  // ── Megosztott mutató (spotlight): a GM egere a játékos ablakban is látszik ──
  const POINTER_MESSAGE = 'felis-cauldron-pointer';
  let sharedPointer = null;       // { x, y, t, color, who } (csak a játékos ablakban él)
  let lastPointerSent = 0;

  function sendPointer(x, y) {
    const now = performance.now();
    if (now - lastPointerSent < 40) return;
    lastPointerSent = now;
    postToPlayerViewWindow({ type: POINTER_MESSAGE, payload: { x, y, who: state.username || '', color: '#fde047' } });
  }

  function drawPointer() {
    if (!sharedPointer) return;
    const age = performance.now() - sharedPointer.t;
    if (age > 1600) { sharedPointer = null; return; }
    const sc = Math.max(0.35, camera.scale || 1);
    const fade = Math.max(0, 1 - Math.max(0, age - 900) / 700);
    const pulse = Math.sin(performance.now() / 160) * 0.5 + 0.5;
    ctx.save();
    ctx.globalAlpha = fade;
    const grad = ctx.createRadialGradient(sharedPointer.x, sharedPointer.y, 0, sharedPointer.x, sharedPointer.y, 62 / sc);
    grad.addColorStop(0, 'rgba(253,224,71,.38)'); grad.addColorStop(1, 'rgba(253,224,71,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, 62 / sc, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = sharedPointer.color; ctx.lineWidth = (3 + pulse * 1.5) / sc;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, (20 + pulse * 4) / sc, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = sharedPointer.color;
    ctx.beginPath(); ctx.arc(sharedPointer.x, sharedPointer.y, 4 / sc, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    fxBusy = true;
  }

  // Pillanatkép a vászonról (alapból úgy, ahogy a játékosok látják: GM-elemek és rejtett tokenek nélkül)
  async function snapshotBlob(asPlayer = true) {
    const main = el.canvas;
    const off = document.createElement('canvas');
    off.width = main.width; off.height = main.height;
    const prevCtx = ctx, prevPV = uiState.playerView, prevSel = state.selectedTokenId;
    const prevMulti = new Set(multiSelectedTokenIds);
    ctx = off.getContext('2d');
    if (asPlayer) { uiState.playerView = true; state.selectedTokenId = null; multiSelectedTokenIds.clear(); }
    try { renderNow(); }
    finally {
      ctx = prevCtx; uiState.playerView = prevPV; state.selectedTokenId = prevSel;
      multiSelectedTokenIds.clear(); prevMulti.forEach(id => multiSelectedTokenIds.add(id));
    }
    return new Promise(resolve => off.toBlob(resolve, 'image/png'));
  }

  // ── Ping: hullám-jelzés a térképen (a játékos ablakban is megjelenik) ─────
  const PING_MESSAGE = 'felis-cauldron-ping';
  const PING_KEY = 'felis-cauldron-ping-v1';
  let pings = [];

  function addPing(p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    pings.push({ id: p.id || uid(), x: p.x, y: p.y, who: String(p.who || '').slice(0, 24), color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#fde047', start: performance.now(), dur: 1800 });
    if (pings.length > 12) pings = pings.slice(-12);
    try { window.FeliSound?.play('ping'); } catch (err) { /* nem kritikus */ }
    fxKick();
  }

  function sendPing(x, y) {
    const payload = {
      id: uid(), x, y,
      who: state.username || '',
      color: state.role === 'gm' ? '#fde047' : '#7dd3fc'
    };
    addPing(payload);
    if (uiState?.playerViewWindow) return;
    postToPlayerViewWindow({ type: PING_MESSAGE, payload });
    try { localStorage.setItem(PING_KEY, JSON.stringify({ ...payload, at: Date.now() })); } catch (err) { /* nem kritikus */ }
  }

  function drawPings() {
    if (!pings.length) return;
    const now = performance.now();
    pings = pings.filter(p => now - p.start < p.dur);
    const sc = Math.max(0.35, camera.scale || 1);
    pings.forEach(p => {
      const t = (now - p.start) / p.dur;
      ctx.save();
      ctx.strokeStyle = p.color;
      for (let k = 0; k < 3; k++) {
        const q = Math.min(1, Math.max(0, t * 1.5 - k * 0.22));
        if (q <= 0 || q >= 1) continue;
        ctx.globalAlpha = (1 - q) * 0.95;
        ctx.lineWidth = (5 * (1 - q) + 1.5) / sc;
        ctx.beginPath(); ctx.arc(p.x, p.y, (14 + q * 120) / sc, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, (7 + Math.sin(t * 22) * 1.5) / sc, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 2 / sc; ctx.stroke();
      if (p.who) {
        ctx.font = `700 ${14 / sc}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3 / sc; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.fillStyle = p.color;
        ctx.strokeText(p.who, p.x, p.y - 22 / sc); ctx.fillText(p.who, p.x, p.y - 22 / sc);
      }
      ctx.restore();
    });
    if (pings.length) fxBusy = true;
  }

