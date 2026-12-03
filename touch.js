'use strict';
// Érintés támogatás a vászonhoz: 1 ujj = egér (húzás), hosszú nyomás = jobb klikk menü,
// 2 ujj = pinch zoom + pálya mozgatás.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const canvas = A.canvas();
  if (!canvas) return;

  const LONG_PRESS_MS = 550;
  const MOVE_TOLERANCE = 10;
  let single = null;   // { id, x, y, startX, startY, timer, long }
  let pinch = null;    // { dist, midX, midY, cam }

  const mouseEvt = (type, t) => new MouseEvent(type, { bubbles: true, cancelable: true, clientX: t.clientX, clientY: t.clientY, button: 0, buttons: type === 'mouseup' ? 0 : 1, view: window });
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

  function endSingle(dispatchUp = true, at = null) {
    if (!single) return;
    clearTimeout(single.timer);
    if (dispatchUp) window.dispatchEvent(mouseEvt('mouseup', at || { clientX: single.x, clientY: single.y }));
    single = null;
  }

  canvas.addEventListener('touchstart', e => {
    if (A.isPlayerWindow()) return;
    e.preventDefault();
    if (e.touches.length >= 2) {
      endSingle(true);
      const [a, b] = [e.touches[0], e.touches[1]];
      pinch = { dist: dist(a, b), midX: (a.clientX + b.clientX) / 2, midY: (a.clientY + b.clientY) / 2, cam: A.getCamera() };
      return;
    }
    const t = e.touches[0];
    single = { x: t.clientX, y: t.clientY, startX: t.clientX, startY: t.clientY, long: false, timer: null };
    canvas.dispatchEvent(mouseEvt('mousedown', t));
    single.timer = setTimeout(() => {
      if (!single) return;
      single.long = true;
      const at = { clientX: single.x, clientY: single.y };
      window.dispatchEvent(mouseEvt('mouseup', at));
      canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: at.clientX, clientY: at.clientY, button: 2, view: window }));
    }, LONG_PRESS_MS);
  }, { passive: false });

  canvas.addEventListener('touchmove', e => {
    if (A.isPlayerWindow()) return;
    e.preventDefault();
    if (pinch && e.touches.length >= 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const d = dist(a, b);
      const midX = (a.clientX + b.clientX) / 2, midY = (a.clientY + b.clientY) / 2;
      const rect = canvas.getBoundingClientRect();
      const s0 = pinch.cam.scale;
      const s1 = Math.max(0.15, Math.min(4, s0 * (d / (pinch.dist || 1))));
      const wx = (pinch.midX - rect.left - pinch.cam.x) / s0;
      const wy = (pinch.midY - rect.top - pinch.cam.y) / s0;
      A.setCamera({ scale: s1, x: midX - rect.left - wx * s1, y: midY - rect.top - wy * s1 });
      return;
    }
    if (!single || single.long) return;
    const t = e.touches[0];
    single.x = t.clientX; single.y = t.clientY;
    if (Math.hypot(t.clientX - single.startX, t.clientY - single.startY) > MOVE_TOLERANCE) clearTimeout(single.timer);
    canvas.dispatchEvent(mouseEvt('mousemove', t));
  }, { passive: false });

  function onEnd(e) {
    if (A.isPlayerWindow()) return;
    if (pinch) { if (e.touches.length < 2) pinch = null; return; }
    if (!single) return;
    const t = e.changedTouches[0] || { clientX: single.x, clientY: single.y };
    endSingle(!single.long, t);
  }
  canvas.addEventListener('touchend', e => { e.preventDefault(); onEnd(e); }, { passive: false });
  canvas.addEventListener('touchcancel', onEnd);
})();
