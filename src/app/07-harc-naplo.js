  // ── Harc-napló: ki mennyit sebzett / gyógyított, összesítővel ────────────────
  let hpSource = '';   // a HP popup „Ki okozta?” mezőjéből, egy műveletre érvényes

  function combatLog() {
    if (!Array.isArray(state.combatLog)) state.combatLog = [];
    return state.combatLog;
  }

  function recordCombat(token, amount, mode) {
    const source = String(hpSource || '').trim();
    hpSource = '';
    const scene = activeScene();
    const entry = {
      id: uid(), sceneId: scene?.id || '', round: scene?.round || 1,
      target: token.name || 'Token', source, amount: Math.round(Number(amount)),
      mode: mode === 'heal' ? 'heal' : 'damage', time: Date.now()
    };
    const log = combatLog();
    log.push(entry);
    if (log.length > 600) state.combatLog = log.slice(-600);
    const hpTxt = Number.isFinite(Number(token.hp)) && Number.isFinite(Number(token.maxHp)) ? ` (${token.hp}/${token.maxHp})` : '';
    const down = entry.mode === 'damage' && Number.isFinite(Number(token.hp)) && Number(token.hp) <= 0 ? ' 💀' : '';
    const who = source ? `${source} → ${entry.target}` : entry.target;
    addChat('system', 'Harc', `${entry.mode === 'heal' ? '💚' : '🗡'} ${who}: ${entry.mode === 'heal' ? '+' : '−'}${entry.amount} HP${hpTxt}${down}`, { gmOnly: true });
  }

  function combatSummaryText() {
    const log = combatLog();
    if (!log.length) return '';
    const sum = (filter, key) => {
      const m = new Map();
      log.filter(filter).forEach(e => { const k = e[key] || 'Ismeretlen'; m.set(k, (m.get(k) || 0) + e.amount); });
      return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · ');
    };
    const rounds = log.map(e => e.round);
    const roundSpan = Math.max(...rounds) - Math.min(...rounds) + 1;
    const lines = [`📊 Harc összesítő · ${roundSpan} kör · ${log.length} esemény`];
    const dealt = sum(e => e.mode === 'damage' && e.source, 'source');
    const healed = sum(e => e.mode === 'heal' && e.source, 'source');
    const taken = sum(e => e.mode === 'damage', 'target');
    const received = sum(e => e.mode === 'heal', 'target');
    if (dealt) lines.push(`Kiosztott sebzés: ${dealt}`);
    if (healed) lines.push(`Kiosztott gyógyítás: ${healed}`);
    if (taken) lines.push(`Elszenvedett sebzés: ${taken}`);
    if (received) lines.push(`Kapott gyógyítás: ${received}`);
    const best = log.filter(e => e.mode === 'damage').sort((a, b) => b.amount - a.amount)[0];
    if (best) lines.push(`Legnagyobb találat: ${best.source ? best.source + ' → ' : ''}${best.target} ${best.amount}`);
    return lines.join('\n');
  }

  function postCombatSummary(reset = false) {
    const text = combatSummaryText();
    if (!text) { setStatus('Még nincs rögzített sebzés vagy gyógyítás.'); return false; }
    addChat('system', 'Harc', text, { gmOnly: true });
    document.dispatchEvent(new CustomEvent('feli:combat-summary', { detail: { text } }));
    if (reset) { state.combatLog = []; saveSoon(); }
    return true;
  }

  // HP változtatás egy helyről (felugró, tömeges szerkesztés): animáció és harc-napló is jár hozzá
  function applyHpChange(tk, val, mode, source = '') {
    hpSource = source;
    if (mode === 'damage') { tk.hp = Math.max(0, (tk.hp ?? 0) - val); addHpFloater(tk, val, 'damage'); }
    else { tk.hp = Math.min(tk.maxHp ?? (tk.hp ?? 0) + val, (tk.hp ?? 0) + val); addHpFloater(tk, val, 'heal'); }
  }

  const isHiddenToken = t => !!t && (t.visibleToPlayers === false || t.layer === 'gm');
  // A kezdeményezési lista csak nevet tárol: akkor titkos, ha ilyen nevű token csak rejtve van a jeleneten.
  function isHiddenName(scene, name) {
    const key = String(name || '').trim().toLowerCase();
    const same = (scene.tokens || []).filter(t => String(t.name || '').trim().toLowerCase() === key);
    return same.length > 0 && same.every(isHiddenToken);
  }

  // Token-akció: az akció neve + dobása a chatbe (több képlet ';'-vel elválasztva)
  function rollTokenAction(token, action) {
    const who = token.name || 'Token';
    // rejtett vagy GM-rétegű token dobása titkos: a játékos nézetbe és a Discordra sem mehet ki
    const hidden = isHiddenToken(token);
    const secret = hidden ? { gmOnly: true } : {};
    String(action.formula || '').split(';').map(s => s.trim()).filter(Boolean).forEach(formula => {
      try {
        const r = rollDice(formula);
        addChat('roll', who, (hidden ? '🙈 ' : '') + formatRollResult(r, `${action.name || 'Akció'}:`), secret);
        document.dispatchEvent(new CustomEvent('feli:roll', { detail: { who, ...rollAnim(r), hidden } }));
      } catch (err) {
        addChat('system', 'Rendszer', `Hibás képlet (${action.name || 'Akció'}): ${err.message}`, secret);
      }
    });
    // gyors akció: a lövedék-effekt (spellfx.js) a célzott tokenekre repülhet
    document.dispatchEvent(new CustomEvent('feli:token-action', { detail: { tokenId: token.id, action: { name: action.name || '', formula: action.formula || '', fx: action.fx || '' } } }));
  }

  function addHpFloater(token, amount, mode, opts = {}) {
    if (!token || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return;
    fxTokenHit(token, mode === 'heal' ? 'heal' : 'damage');
    if (opts.log !== false) recordCombat(token, amount, mode);
    hpFloaters.push({
      id: uid(),
      x: token.x + token.w / 2,
      y: token.y - 8,
      amount: Math.round(Number(amount)),
      mode: mode === 'heal' ? 'heal' : 'damage',
      start: performance.now(),
      duration: 850
    });
    if (hpFloaters.length > 30) hpFloaters = hpFloaters.slice(-30);
    ensureHpFloaterAnimation();
  }

  function ensureHpFloaterAnimation() {
    if (hpFloaterFrame) return;
    hpFloaterFrame = requestAnimationFrame(animateHpFloaters);
  }

  function animateHpFloaters() {
    hpFloaterFrame = null;
    if (!hpFloaters.length) return;
    const now = performance.now();
    hpFloaters = hpFloaters.filter(f => now - f.start < f.duration);
    renderInFrame();
    if (hpFloaters.length) hpFloaterFrame = requestAnimationFrame(animateHpFloaters);
  }

  function drawHpFloaters() {
    if (!hpFloaters.length) return;
    const now = performance.now();
    ctx.save();
    hpFloaters.forEach(f => {
      const t = Math.max(0, Math.min(1, (now - f.start) / f.duration));
      const y = f.y - 42 * t / Math.max(0.5, camera.scale || 1);
      const radius = (16 + 4 * (1 - t)) / Math.max(0.5, camera.scale || 1);
      const alpha = 1 - t;
      const label = `${f.mode === 'heal' ? '+' : '-'}${f.amount}`;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = f.mode === 'heal' ? 'rgba(34,197,94,0.92)' : 'rgba(239,68,68,0.92)';
      ctx.beginPath();
      ctx.arc(f.x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.lineWidth = 2 / Math.max(0.5, camera.scale || 1);
      ctx.stroke();
      ctx.font = `${Math.max(11, 12 / Math.max(0.5, camera.scale || 1))}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'white';
      ctx.fillText(label, f.x, y + 0.5 / Math.max(0.5, camera.scale || 1));
    });
    ctx.restore();
  }

  function roundClip(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.clip();
  }

  function drawDrawings(scene) {
    if (!Array.isArray(scene.drawings)) return;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const gmSees = state.role === 'gm' && !uiState.playerView;
    scene.drawings.forEach(stroke => {
      if (!Array.isArray(stroke.points) || stroke.points.length < 2) return;
      if (stroke.gm && !gmSees) return;   // GM-réteg rajza
      ctx.beginPath(); ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      stroke.points.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = stroke.color || '#fde68a';
      ctx.lineWidth = Math.max(1, Number(stroke.size) || 4) / camera.scale;
      ctx.setLineDash(stroke.gm ? [10 / camera.scale, 7 / camera.scale] : []);
      ctx.globalAlpha = stroke.gm ? 0.55 : 0.92; ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();
  }

  function currentDrawColor() { return document.getElementById('drawColorInput')?.value || '#fde68a'; }
  function currentDrawSize() { return Math.max(1, Number(document.getElementById('drawSizeInput')?.value) || 4); }
  function eraseDrawingAt(x, y) {
    const scene = activeScene(); const radius = Math.max(16, currentDrawSize() * 4) / camera.scale;
    for (let i = scene.drawings.length - 1; i >= 0; i--) {
      const points = scene.drawings[i].points || [];
      if (points.some(p => Math.hypot(p.x - x, p.y - y) <= radius)) { scene.drawings.splice(i, 1); return true; }
    }
    return false;
  }

