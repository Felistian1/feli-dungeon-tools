'use strict';
// Alakzatok és szöveg a térképen (téglalap, kör, vonal, nyíl, felirat) + térkép színkorrekció vezérlői.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const scene = () => A.activeScene();
  const color = () => $('drawColorInput')?.value || '#fde68a';
  const width = () => Math.max(1, Number($('drawSizeInput')?.value) || 4);
  const fill = () => !!$('shapeFill')?.checked;
  const gm = () => { if (A.getState().role !== 'gm') { A.setStatus('Alakzatot rajzolni csak GM módban lehet.'); return false; } return true; };
  // GM-réteg: az ott rajzolt alakzat / felirat csak a GM-nek látszik (szaggatott, áttetsző)
  const onGmLayer = () => !!(A.getActiveLayer && A.getActiveLayer() === 'gm');
  const gmSees = () => A.getState().role === 'gm' && !A.isPlayerView();
  let draft = null;

  function tool(kind) {
    return {
      hint: kind === 'shape-text' ? 'Szöveg: kattints oda, ahová a feliratot szeretnéd.' : 'Húzd az alakzat méretéhez. Az Alakzat radír kattintásra töröl.',
      down(w) {
        if (!gm()) return false;
        if (kind === 'shape-text') { askText(w); return false; }
        draft = { id: A.uid(), type: kind.slice(6), x1: w.x, y1: w.y, x2: w.x, y2: w.y, color: color(), width: width(), fill: fill() };
        if (onGmLayer()) draft.gm = true;
      },
      move(w) { if (draft) { draft.x2 = w.x; draft.y2 = w.y; } },
      up() {
        if (!draft) return;
        if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) > 6) { A.pushHistory('Alakzat'); scene().shapes.push(draft); A.save(); }
        draft = null;
      },
      key(e) { if (e.code === 'Escape' && draft) { draft = null; return true; } }
    };
  }
  ['shape-rect', 'shape-circle', 'shape-line', 'shape-arrow'].forEach(k => A.registerTool(k, tool(k)));
  A.registerTool('shape-text', tool('shape-text'));

  A.registerTool('shape-erase', {
    hint: 'Kattints egy alakzatra vagy feliratra a törléséhez.',
    down(w) {
      if (!gm()) return false;
      const hit = nearest(w.x, w.y);
      if (hit) { A.pushHistory('Alakzat törlése'); scene().shapes = scene().shapes.filter(s => s.id !== hit.id); A.save(); }
    }
  });

  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }
  function nearest(x, y) {
    const lim = 14 / Math.max(0.35, A.getCamera().scale);
    let best = null, bd = lim;
    for (const s of scene().shapes) {
      let d = Infinity;
      if (s.type === 'text') d = Math.abs(x - s.x1) < (s.text.length * s.size * 0.32) && Math.abs(y - s.y1) < s.size ? 0 : Infinity;
      else if (s.type === 'rect') {
        const x0 = Math.min(s.x1, s.x2), x1 = Math.max(s.x1, s.x2), y0 = Math.min(s.y1, s.y2), y1 = Math.max(s.y1, s.y2);
        d = s.fill && x >= x0 && x <= x1 && y >= y0 && y <= y1 ? 0 : Math.min(segDist(x, y, x0, y0, x1, y0), segDist(x, y, x1, y0, x1, y1), segDist(x, y, x1, y1, x0, y1), segDist(x, y, x0, y1, x0, y0));
      } else if (s.type === 'circle') {
        const cx = (s.x1 + s.x2) / 2, cy = (s.y1 + s.y2) / 2, rx = Math.abs(s.x2 - s.x1) / 2 || 1, ry = Math.abs(s.y2 - s.y1) / 2 || 1;
        const k = Math.hypot((x - cx) / rx, (y - cy) / ry);
        d = s.fill && k <= 1 ? 0 : Math.abs(k - 1) * Math.min(rx, ry);
      } else d = segDist(x, y, s.x1, s.y1, s.x2, s.y2);
      if (d <= bd) { best = s; bd = d; }
    }
    return best;
  }

  // Szöveg beírása a vászon fölé tett kis beviteli mezővel (nem prompt, így minden böngészőben működik)
  function askText(w) {
    document.getElementById('shapeTextInput')?.remove();
    const host = document.querySelector('.stage-wrap'); if (!host) return;
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1;
    const cv = A.canvas().getBoundingClientRect(), hr = host.getBoundingClientRect();
    const p = A.worldToScreen(w.x, w.y);
    const input = document.createElement('input');
    input.id = 'shapeTextInput'; input.type = 'text'; input.maxLength = 80; input.placeholder = 'Felirat… (Enter = kész, Esc = mégse)';
    input.className = 'shape-text-input';
    input.style.left = ((cv.left - hr.left + p.x) / z) + 'px';
    input.style.top = ((cv.top - hr.top + p.y) / z) + 'px';
    host.appendChild(input);
    setTimeout(() => input.focus(), 0);
    const done = save => {
      const text = input.value.trim(); input.remove();
      if (save && text) { A.pushHistory('Felirat'); scene().shapes.push({ id: A.uid(), type: 'text', x1: w.x, y1: w.y, x2: w.x, y2: w.y, text, size: 16 + width() * 2, color: color(), ...(onGmLayer() ? { gm: true } : {}) }); A.save(); A.render(); }
    };
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    input.addEventListener('blur', () => done(true));
  }

  A.addRenderHook('world', (ctx, sc, camera) => {
    const list = draft ? [...sc.shapes, draft] : sc.shapes;
    if (!list.length) return;
    const z = Math.max(0.35, camera.scale || 1);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const showGm = gmSees();
    for (const s of list) {
      if (s.gm && !showGm) continue;
      ctx.globalAlpha = s.gm ? 0.55 : 1;
      ctx.setLineDash(s.gm && s.type !== 'text' ? [10 / z, 7 / z] : []);
      ctx.strokeStyle = s.color; ctx.fillStyle = s.color; ctx.lineWidth = s.width || 4;
      if (s.type === 'text') {
        ctx.font = `700 ${s.size}px system-ui, sans-serif`; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = Math.max(3, s.size / 6); ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(s.text, s.x1, s.y1); ctx.fillText(s.text, s.x1, s.y1);
        continue;
      }
      ctx.beginPath();
      if (s.type === 'rect') ctx.rect(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));
      else if (s.type === 'circle') ctx.ellipse((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, Math.abs(s.x2 - s.x1) / 2, Math.abs(s.y2 - s.y1) / 2, 0, 0, Math.PI * 2);
      else { ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); }
      if (s.fill && (s.type === 'rect' || s.type === 'circle')) { const a = ctx.globalAlpha; ctx.globalAlpha = a * 0.28; ctx.fill(); ctx.globalAlpha = a; }
      ctx.stroke();
      if (s.type === 'arrow') {
        const a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1), h = Math.max(14, (s.width || 4) * 4);
        ctx.beginPath();
        ctx.moveTo(s.x2, s.y2);
        ctx.lineTo(s.x2 - h * Math.cos(a - 0.45), s.y2 - h * Math.sin(a - 0.45));
        ctx.moveTo(s.x2, s.y2);
        ctx.lineTo(s.x2 - h * Math.cos(a + 0.45), s.y2 - h * Math.sin(a + 0.45));
        ctx.stroke();
      }
    }
    ctx.restore();
  }, 'alakzatok');

  // ── Térkép színkorrekció ─────────────────────────────────────
  const F = [['mapBrightness', 'brightness'], ['mapContrast', 'contrast'], ['mapSaturate', 'saturate'], ['mapHue', 'hue']];
  F.forEach(([id, key]) => {
    $(id)?.addEventListener('input', e => { scene().mapFilter[key] = Number(e.target.value); A.save(); A.render(); });
    $(id)?.addEventListener('change', () => A.pushHistory('Térkép színkorrekció'));
  });
  $('mapFilterReset')?.addEventListener('click', () => { A.pushHistory('Színkorrekció visszaállítás'); scene().mapFilter = { brightness: 100, contrast: 100, saturate: 100, hue: 0 }; A.save(); A.syncUi(); A.render(); });
  function sync() { const f = scene()?.mapFilter; if (!f) return; F.forEach(([id, key]) => { if ($(id)) $(id).value = String(f[key]); }); }
  document.addEventListener('feli:sync', sync);
  sync();
})();
