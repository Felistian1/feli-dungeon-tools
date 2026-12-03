'use strict';
// Köd-eszközök: téglalap és sokszög befedés/felfedés, mindent befed, megjelenés-beállítások.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const gmOnly = () => { if (A.getState().role !== 'gm') { A.setStatus('Ködöt csak GM módban szerkeszthetsz.'); return false; } return true; };
  const norm = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });

  let rect = null;     // { a, b, erase }
  let poly = null;     // { pts, hover, erase }

  function addOp(op, label) {
    A.pushHistory(label);
    A.activeScene().fog.push(op);
    A.fogChanged();
    A.save();
  }

  function rectTool(erase) {
    return {
      hint: erase ? 'Téglalap felfedés: húzd a felfedendő területre.' : 'Téglalap köd: húzd a befedendő területre.',
      down(w) { if (!gmOnly()) return false; rect = { a: w, b: w, erase }; },
      move(w) { if (rect) rect.b = w; },
      up() {
        if (!rect) return;
        const r = norm(rect.a, rect.b);
        if (r.w > 8 && r.h > 8) addOp({ t: 'r', x: r.x, y: r.y, w: r.w, h: r.h, ...(rect.erase ? { e: 1 } : {}) }, rect.erase ? 'Köd téglalap felfedés' : 'Köd téglalap');
        rect = null;
      },
      key(e) { if (e.code === 'Escape') { rect = null; return true; } }
    };
  }

  function closePoly() {
    if (!poly || poly.pts.length < 3) { poly = null; return; }
    addOp({ t: 'p', pts: poly.pts.map(p => ({ x: Math.round(p.x), y: Math.round(p.y) })), ...(poly.erase ? { e: 1 } : {}) }, poly.erase ? 'Köd sokszög felfedés' : 'Köd sokszög');
    poly = null;
    A.render();
  }

  function polyTool(erase) {
    return {
      hint: erase ? 'Sokszög felfedés: kattints a csúcsokra, Enter vagy dupla kattintás zár, Esc megszakít.' : 'Sokszög köd: kattints a csúcsokra, Enter vagy dupla kattintás zár, Esc megszakít.',
      down(w) {
        if (!gmOnly()) return false;
        if (!poly || poly.erase !== erase) poly = { pts: [], hover: w, erase };
        if (poly.pts.length >= 3 && Math.hypot(w.x - poly.pts[0].x, w.y - poly.pts[0].y) < 14 / Math.max(0.35, A.getCamera().scale)) { closePoly(); return; }
        poly.pts.push(w);
      },
      up() {},
      hover(w) { if (poly) poly.hover = w; },
      dblclick() { if (poly) { poly.pts.pop(); closePoly(); } },
      key(e) {
        if (e.code === 'Enter' && poly) { closePoly(); return true; }
        if (e.code === 'Escape' && poly) { poly = null; return true; }
      }
    };
  }

  A.registerTool('fog-rect', rectTool(false));
  A.registerTool('fog-rect-erase', rectTool(true));
  A.registerTool('fog-poly', polyTool(false));
  A.registerTool('fog-poly-erase', polyTool(true));

  // előnézet
  A.addRenderHook('world', (ctx, scene, camera) => {
    const sc = Math.max(0.35, camera.scale || 1);
    ctx.save();
    ctx.lineWidth = 2 / sc;
    ctx.setLineDash([8 / sc, 6 / sc]);
    if (rect) {
      const r = norm(rect.a, rect.b);
      ctx.strokeStyle = rect.erase ? '#86efac' : '#93c5fd';
      ctx.fillStyle = rect.erase ? 'rgba(134,239,172,.12)' : 'rgba(147,197,253,.14)';
      ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeRect(r.x, r.y, r.w, r.h);
    }
    if (poly && poly.pts.length) {
      ctx.strokeStyle = poly.erase ? '#86efac' : '#93c5fd';
      ctx.beginPath(); ctx.moveTo(poly.pts[0].x, poly.pts[0].y);
      poly.pts.slice(1).forEach(p => ctx.lineTo(p.x, p.y));
      if (poly.hover) ctx.lineTo(poly.hover.x, poly.hover.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ctx.strokeStyle;
      poly.pts.forEach(p => { ctx.beginPath(); ctx.arc(p.x, p.y, 4 / sc, 0, Math.PI * 2); ctx.fill(); });
    }
    ctx.restore();
  }, 'köd-előnézet');

  // eszközváltáskor a félkész alakzatok eldobása
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-tool]')) { rect = null; poly = null; } });

  // ── Mindent befed + megjelenés-beállítások ─────────────────────
  $('fogCoverAllBtn')?.addEventListener('click', () => {
    if (!gmOnly()) return;
    if (!confirm('Az egész térképet befeded ködbe?')) return;
    A.pushHistory('Mindent befed');
    A.activeScene().fog = [{ t: 'a' }];
    A.fogChanged(); A.save(); A.render();
    A.setStatus('Az egész térkép be van fedve. A területeket a Felfed eszközökkel nyithatod meg.');
  });

  const style = () => A.activeScene().fogStyle;
  const PRESETS = ['#16233a', '#4a4f5c', '#2b1d44', '#1d3a33', '#c9b68c', '#07070b'];
  function apply(patch) { Object.assign(style(), patch); A.fogChanged(); A.save(); A.render(); }

  $('fogColorPreset')?.addEventListener('change', e => {
    if (e.target.value === 'custom') { $('fogColorInput').classList.remove('hidden'); return; }
    $('fogColorInput').classList.add('hidden');
    A.pushHistory('Köd színe'); apply({ color: e.target.value }); $('fogColorInput').value = e.target.value;
  });
  $('fogColorInput')?.addEventListener('input', e => apply({ color: e.target.value }));
  $('fogSoft')?.addEventListener('input', e => apply({ soft: Number(e.target.value) }));
  $('fogGmAlpha')?.addEventListener('input', e => apply({ gmAlpha: Number(e.target.value) }));
  $('fogPlayerAlpha')?.addEventListener('input', e => apply({ playerAlpha: Number(e.target.value) }));
  $('fogMist')?.addEventListener('change', e => apply({ mist: e.target.checked }));
  $('fogAnimate')?.addEventListener('change', e => apply({ animate: e.target.checked }));

  function sync() {
    const s = style();
    if (!s) return;
    const preset = PRESETS.includes(s.color.toLowerCase()) ? s.color.toLowerCase() : 'custom';
    if ($('fogColorPreset')) $('fogColorPreset').value = preset;
    if ($('fogColorInput')) { $('fogColorInput').value = s.color; $('fogColorInput').classList.toggle('hidden', preset !== 'custom'); }
    if ($('fogSoft')) $('fogSoft').value = String(s.soft);
    if ($('fogGmAlpha')) $('fogGmAlpha').value = String(s.gmAlpha);
    if ($('fogPlayerAlpha')) $('fogPlayerAlpha').value = String(s.playerAlpha);
    if ($('fogMist')) $('fogMist').checked = s.mist !== false;
    if ($('fogAnimate')) $('fogAnimate').checked = s.animate === true;
  }
  document.addEventListener('feli:sync', sync);
  sync();
})();
