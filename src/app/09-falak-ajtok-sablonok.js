  // ── Falak, ajtók, mérési sablonok, aurák ─────────────────────────
  let templateShape = null;   // { kind, x1, y1, x2, y2 } – átmeneti, nem kerül mentésbe
  const TEMPLATE_NAMES = { 'tpl-circle': 'Kör', 'tpl-cone': 'Kúp', 'tpl-cube': 'Kocka', 'tpl-line': 'Vonal' };

  function drawTokenAuras(scene) {
    visibleTokens(scene).forEach(token => {
      const aura = token.aura;
      if (!aura?.enabled || !(Number(aura.range) > 0)) return;
      const cx = token.x + token.w / 2;
      const cy = token.y + token.h / 2;
      const r = Number(aura.range) + Math.max(token.w, token.h) / 2;
      const scale = Math.max(0.35, camera.scale || 1);
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = aura.color;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = aura.color;
      ctx.lineWidth = 1.6 / scale;
      ctx.setLineDash([8 / scale, 6 / scale]);
      ctx.stroke();
      ctx.restore();
    });
  }

  // A „Fal” eszköz a fal-típus listából (fal / ablak / egyirányú), az „Ajtó” eszköz az ajtó-típus listából (ajtó / zárt / titkos) választ
  function pickWallKind(tool) {
    const v = document.getElementById(tool === 'door' ? 'doorKindSelect' : 'wallKindSelect')?.value;
    if (tool === 'door') return ['door', 'locked', 'secret'].includes(v) ? v : 'door';
    return ['wall', 'window', 'oneway'].includes(v) ? v : 'wall';
  }

  function drawWalls(scene) {
    const showAll = state.role === 'gm' && !uiState.playerView;
    const scale = Math.max(0.35, camera.scale || 1);
    const tool = state.tool;
    const editing = tool === 'wall' || tool === 'door' || tool === 'wall-erase';
    if (!showAll) return;
    if (!Array.isArray(scene.walls)) return;
    if (!editing && !scene.walls.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    scene.walls.forEach(w => {
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      if (w.kind === 'door') {
        ctx.strokeStyle = w.open ? 'rgba(74, 222, 128, 0.9)' : 'rgba(251, 146, 60, 0.95)';
        ctx.lineWidth = 6 / scale;
        ctx.setLineDash(w.open ? [4 / scale, 6 / scale] : []);
      } else if (w.kind === 'locked') {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.95)'; ctx.lineWidth = 6 / scale; ctx.setLineDash([]);
      } else if (w.kind === 'secret') {
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)'; ctx.lineWidth = 5 / scale; ctx.setLineDash([3 / scale, 5 / scale]);
      } else if (w.kind === 'window') {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'; ctx.lineWidth = 4 / scale; ctx.setLineDash([10 / scale, 4 / scale]);
      } else if (w.kind === 'oneway') {
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)'; ctx.lineWidth = 4 / scale; ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.85)';
        ctx.lineWidth = 4 / scale;
        ctx.setLineDash([]);
      }
      ctx.stroke();
      if (w.kind === 'oneway') {
        // nyilak az átjárható irányba (a vonal bal oldalára mutatnak)
        const dx = w.x2 - w.x1, dy = w.y2 - w.y1, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;          // az átjárás iránya (a blokkolt oldal ellenkezője)
        const steps = Math.max(1, Math.floor(len / (40 / scale)));
        ctx.save(); ctx.setLineDash([]); ctx.lineWidth = 2 / scale;
        for (let i = 0; i < steps; i++) {
          const f = (i + 0.5) / steps, cx = w.x1 + dx * f, cy = w.y1 + dy * f, s = 7 / scale;
          ctx.beginPath(); ctx.moveTo(cx - nx * s - (dx / len) * s, cy - ny * s - (dy / len) * s); ctx.lineTo(cx + nx * s, cy + ny * s); ctx.lineTo(cx - nx * s + (dx / len) * s, cy - ny * s + (dy / len) * s); ctx.stroke();
        }
        ctx.restore();
      }
    });
    ctx.setLineDash([]);
    if (drag?.kind === 'wall-draw') {
      ctx.strokeStyle = drag.wallKind === 'door' ? 'rgba(251, 146, 60, 0.8)' : 'rgba(244, 114, 182, 0.7)';
      ctx.lineWidth = 4 / scale;
      ctx.setLineDash([6 / scale, 6 / scale]);
      ctx.beginPath(); ctx.moveTo(drag.x1, drag.y1); ctx.lineTo(drag.x2, drag.y2); ctx.stroke();
    }
    ctx.restore();
  }

  function segmentsCross(ax, ay, bx, by, cx, cy, dx, dy) {
    const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (d === 0) return false;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  // A token középpontjának útja átvág-e zárt falon vagy zárt ajtón?
  function movementBlocked(scene, token, nx, ny) {
    if (scene.wallsBlock === false || !scene.walls?.length) return false;
    const ax = token.x + token.w / 2, ay = token.y + token.h / 2;
    const bx = nx + token.w / 2, by = ny + token.h / 2;
    if (ax === bx && ay === by) return false;
    return scene.walls.some(w => {
      if (w.kind === 'door' && w.open) return false;
      if (!segmentsCross(ax, ay, bx, by, w.x1, w.y1, w.x2, w.y2)) return false;
      if (w.kind === 'oneway') {
        // csak az „előlap" felől lehet átmenni; a hátoldal felől a fal blokkol
        const side = (w.x2 - w.x1) * (ay - w.y1) - (w.y2 - w.y1) * (ax - w.x1);
        return side > 0;
      }
      return true;
    });
  }

  function pointSegmentDistance(px, py, w) {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - w.x1) * dx + (py - w.y1) * dy) / len2)) : 0;
    return Math.hypot(px - (w.x1 + t * dx), py - (w.y1 + t * dy));
  }

  function nearestWall(x, y, onlyDoors = false) {
    const limit = 14 / Math.max(0.35, camera.scale || 1);
    let best = null, bestD = limit;
    activeScene().walls.forEach(w => {
      if (onlyDoors && !['door', 'locked', 'secret'].includes(w.kind)) return;
      const d = pointSegmentDistance(x, y, w);
      if (d <= bestD) { best = w; bestD = d; }
    });
    return best;
  }

  // Érintett tokenek: a token középpontja a sablonon belül van-e (a térkép-réteg díszletei nem számítanak)
  function templateHitTokens(scene, t) {
    if (!t) return [];
    const dx = t.x2 - t.x1, dy = t.y2 - t.y1, len = Math.hypot(dx, dy);
    if (len < 2) return [];
    const grid = scene.gridSize || 70, ux = dx / len, uy = dy / len, vx = -uy, vy = ux;
    const inTemplate = tk => {
      const px = tk.x + tk.w / 2 - t.x1, py = tk.y + tk.h / 2 - t.y1;
      if (t.kind === 'tpl-circle') return Math.hypot(px, py) <= len;
      const s = px * ux + py * uy, lat = Math.abs(px * vx + py * vy);
      if (s < 0 || s > len) return false;
      return lat <= (t.kind === 'tpl-cone' ? s / 2 : t.kind === 'tpl-cube' ? len / 2 : grid / 2);
    };
    return visibleTokens(scene).filter(tk => tk.layer !== 'map').filter(inTemplate);
  }

  function drawTemplate(scene) {
    const t = templateShape;
    if (!t) return;
    const dx = t.x2 - t.x1, dy = t.y2 - t.y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const grid = scene.gridSize || 70;
    const ux = dx / len, uy = dy / len;       // irány
    const vx = -uy, vy = ux;                  // merőleges
    const scale = Math.max(0.35, camera.scale || 1);
    ctx.save();
    ctx.fillStyle = 'rgba(248, 113, 113, 0.28)';
    ctx.strokeStyle = 'rgba(252, 165, 165, 0.95)';
    ctx.lineWidth = 2 / scale;
    ctx.beginPath();
    if (t.kind === 'tpl-circle') {
      ctx.arc(t.x1, t.y1, len, 0, Math.PI * 2);
    } else {
      const half = t.kind === 'tpl-cone' ? len / 2 : t.kind === 'tpl-cube' ? len / 2 : grid / 2;
      const px = t.x1 + ux * len, py = t.y1 + uy * len;
      if (t.kind === 'tpl-cone') {
        ctx.moveTo(t.x1, t.y1);
        ctx.lineTo(px + vx * half, py + vy * half);
        ctx.lineTo(px - vx * half, py - vy * half);
      } else {
        ctx.moveTo(t.x1 + vx * half, t.y1 + vy * half);
        ctx.lineTo(px + vx * half, py + vy * half);
        ctx.lineTo(px - vx * half, py - vy * half);
        ctx.lineTo(t.x1 - vx * half, t.y1 - vy * half);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    const squares = gridDistanceCells(scene, t.x1, t.y1, t.x2, t.y2);
    const hits = templateHitTokens(scene, t);
    hits.forEach(tk => {
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3 / scale;
      ctx.beginPath(); ctx.arc(tk.x + tk.w / 2, tk.y + tk.h / 2, Math.max(tk.w, tk.h) * 0.6, 0, Math.PI * 2); ctx.stroke();
    });
    const hitNames = hits.map(tk => tk.name || 'Token');
    const text = `${TEMPLATE_NAMES[t.kind] || 'Sablon'}: ${formatDistance(scene, squares)}` + (hits.length ? ` · érintett: ${hits.length} (${hitNames.slice(0, 4).join(', ')}${hits.length > 4 ? '…' : ''})` : '');
    ctx.font = `${Math.max(13, 15 / scale)}px system-ui`;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(t.x2 + 10 / scale, t.y2 - 28 / scale, w + 16 / scale, 26 / scale);
    ctx.fillStyle = '#fecaca';
    ctx.fillText(text, t.x2 + 18 / scale, t.y2 - 9 / scale);
    ctx.restore();
  }

  function drawRuler(scene) {
    if (!ruler) return;

    if (Array.isArray(ruler.points)) {
      const points = ruler.points.map(p => ({ x: p.x, y: p.y }));
      if (ruler.active && ruler.preview) points.push({ x: ruler.preview.x, y: ruler.preview.y });
      if (!points.length) return;

      const scale = Math.max(0.35, camera.scale || 1);
      ctx.save();
      ctx.strokeStyle = '#fde68a';
      ctx.fillStyle = '#fde68a';
      ctx.lineWidth = 3 / scale;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (points.length === 1) {
        ctx.beginPath();
        ctx.arc(points[0].x, points[0].y, 5 / scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();

      let totalPx = 0;
      let totalCells = 0;
      const grid = scene.gridSize || 70;
      for (let i = 0; i < points.length; i++) {
        ctx.beginPath();
        ctx.arc(points[i].x, points[i].y, 4.5 / scale, 0, Math.PI * 2);
        ctx.fill();
        if (i > 0) {
          const a = points[i - 1];
          const b = points[i];
          const segPx = Math.hypot(b.x - a.x, b.y - a.y);
          totalPx += segPx;
          const segCells = gridDistanceCells(scene, a.x, a.y, b.x, b.y);
          totalCells += segCells;
          if (points.length <= 7) {
            const segText = formatDistance(scene, segCells);
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2;
            ctx.save();
            ctx.font = `${Math.max(11, 12 / scale)}px system-ui`;
            const w = ctx.measureText(segText).width;
            ctx.fillStyle = 'rgba(0,0,0,0.68)';
            ctx.fillRect(mx + 7 / scale, my - 19 / scale, w + 12 / scale, 21 / scale);
            ctx.fillStyle = 'rgba(253,230,138,0.92)';
            ctx.fillText(segText, mx + 13 / scale, my - 4 / scale);
            ctx.restore();
          }
        }
      }

      const last = points[points.length - 1];
      const text = `Összesen: ${formatDistance(scene, totalCells)}`;
      ctx.font = `${Math.max(14, 16 / scale)}px system-ui`;
      const labelW = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(last.x + 10 / scale, last.y - 30 / scale, labelW + 18 / scale, 30 / scale);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(text, last.x + 19 / scale, last.y - 9 / scale);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.strokeStyle = '#fde68a';
    ctx.fillStyle = '#fde68a';
    ctx.lineWidth = 3 / camera.scale;
    ctx.beginPath();
    ctx.moveTo(ruler.x1, ruler.y1);
    ctx.lineTo(ruler.x2, ruler.y2);
    ctx.stroke();
    const dx = ruler.x2 - ruler.x1;
    const dy = ruler.y2 - ruler.y1;
    const px = Math.hypot(dx, dy);
    const squares = gridDistanceCells(scene, ruler.x1, ruler.y1, ruler.x2, ruler.y2);
    const text = formatDistance(scene, squares);
    ctx.font = `${Math.max(14, 16 / camera.scale)}px system-ui`;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    const mx = (ruler.x1 + ruler.x2) / 2;
    const my = (ruler.y1 + ruler.y2) / 2;
    ctx.fillRect(mx + 8, my - 24, ctx.measureText(text).width + 16, 28);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(text, mx + 16, my - 5);
    ctx.restore();
  }

  function hitToken(x, y) {
    const scene = activeScene();
    const tokens = selectableTokens(scene);
    for (let i = tokens.length - 1; i >= 0; i--) {
      const t = tokens[i];
      if (x >= t.x && y >= t.y && x <= t.x + t.w && y <= t.y + t.h) return t;
    }
    return null;
  }

  function addToken(imageSrc) {
    pushHistory('Token hozzáadás');
    const scene = activeScene();
    const center = screenToWorld(canvasVisW() / 2, canvasVisH() / 2);
    const size = scene.gridSize || 70;
    const p = snapPoint(center.x - size / 2, center.y - size / 2, { w: size, h: size });
    const token = {
      id: uid(),
      name: isCainSystem() ? `Entitás ${scene.tokens.length + 1}` : `Token ${scene.tokens.length + 1}`,
      x: p.x,
      y: p.y,
      w: size,
      h: size,
      color: isCainSystem() ? '#a100ff' : randomTokenColor(),
      imageSrc: imageSrc || null,
      hp: 10,
      maxHp: 10,
      visibleToPlayers: true,
      characterId: null,
      sheetImageSrc: '',
      sheetImageName: '',
      frameId: null,
      frameSrc: '',
      frameName: '',
      statuses: [],
      statusDurations: {},
      locked: false,
      darkvision: { enabled: false, range: 60 },
      sinPresence: { enabled: false, range: 120, level: 1 },
      notes: ''
    };
    scene.tokens.push(token);
    state.selectedTokenId = token.id;
    saveSoon();
    syncUi();
    render();
  }

