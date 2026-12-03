'use strict';
// Villámlás: időnként felvillanó ég, villám-vonal, kis rázkódás és (opcionálisan) mennydörgés.
// A GM ablak időzíti, a játékos ablak a localStorage-on keresztül szinkronban követi.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const KEY = 'feli-vtt-lightning-v1';
  const reduced = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPlayer = () => A.isPlayerWindow();

  function boltPath(width, height) {
    // csikorgó (cikcakkos) villám a képernyő tetejétől lefelé
    let x = width * (0.15 + Math.random() * 0.7);
    let y = 0;
    const pts = [[x, y]];
    while (y < height * (0.55 + Math.random() * 0.3)) {
      y += 24 + Math.random() * 46;
      x += (Math.random() - 0.5) * 70;
      pts.push([x, y]);
    }
    return pts;
  }

  function flash(withSound) {
    const layer = document.createElement('div');
    layer.className = 'fx-lightning';
    if (!reduced()) {
      const w = window.innerWidth / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1);
      const h = window.innerHeight / (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom')) || 1);
      const pts = boltPath(w, h);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      layer.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${d}" /></svg>`;
      document.body.classList.remove('fx-screen-shake-soft');
      void document.body.offsetWidth;
      document.body.classList.add('fx-screen-shake-soft');
      setTimeout(() => document.body.classList.remove('fx-screen-shake-soft'), 500);
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1100);
    if (withSound && window.FeliSound) setTimeout(() => window.FeliSound.play('thunder'), 350 + Math.random() * 900);
  }

  // GM ablak: véletlenszerű időzítés
  let nextAt = 0;
  function interval(freq) {
    const f = Math.max(5, Math.min(100, freq || 50)) / 100;     // 0.05 .. 1
    const base = 26000 - f * 20000;                              // 25s .. 6s
    return base * (0.6 + Math.random() * 0.8);
  }
  setInterval(() => {
    if (isPlayer() || document.hidden || document.documentElement.classList.contains('perf-mode')) return;
    const sc = A.activeScene();
    const l = sc && sc.lightning;
    if (!l || l.enabled !== true) { nextAt = 0; return; }
    const now = Date.now();
    if (!nextAt) { nextAt = now + interval(l.freq); return; }
    if (now < nextAt) return;
    nextAt = now + interval(l.freq);
    const withSound = l.sound !== false;
    flash(withSound);
    try { localStorage.setItem(KEY, JSON.stringify({ t: now, sound: withSound })); } catch (err) { /* nem kritikus */ }
  }, 1000);
  document.addEventListener('feli:lightning-config', () => { nextAt = 0; });

  // Játékos ablak: a GM villámaira reagál
  window.addEventListener('storage', e => {
    if (e.key !== KEY || !isPlayer() || !e.newValue) return;
    try { const p = JSON.parse(e.newValue); if (A.activeScene()?.lightning?.enabled && !document.documentElement.classList.contains('perf-mode')) flash(p.sound !== false); } catch (err) { /* hibás adat */ }
  });

  window.FeliWeatherFx = { flash };
})();
