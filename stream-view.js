'use strict';
// Stream-barát játékos nézet: a játékos ablakban (amit a Discordon megosztasz) állandó sáv mutatja
// a kört és a kezdeményezési sorrendet, jelenetváltáskor pedig rövid helyszín-felirat jelenik meg.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A || !A.isPlayerWindow()) return;
  const KEY = 'feli-vtt-stream-bar';
  const enabled = () => { try { return localStorage.getItem(KEY) !== '0'; } catch (err) { return true; } };

  const bar = document.createElement('div');
  bar.id = 'streamBar';
  bar.className = 'stream-bar';
  document.body.appendChild(bar);
  const title = document.createElement('div');
  title.className = 'stream-title';
  document.body.appendChild(title);

  let lastSceneId = null;
  function render() {
    const s = A.getState(), scene = A.activeScene();
    if (!scene) return;
    // helyszín-felirat: az első betöltéskor nem, csak váltáskor
    if (lastSceneId && lastSceneId !== scene.id) {
      title.textContent = scene.name || 'Jelenet';
      title.classList.remove('show'); void title.offsetWidth; title.classList.add('show');
    }
    lastSceneId = scene.id;

    const list = scene.initiative || [];
    if (!enabled() || !list.length) { bar.classList.remove('show'); return; }
    // csak a játékosoknak látható tokenek nevét mutatjuk (a rejtettek ide át sem kerülnek), a többi "???"
    const names = new Set((scene.tokens || []).map(t => String(t.name || '').trim().toLowerCase()));
    bar.innerHTML = '';
    const round = document.createElement('span');
    round.className = 'stream-round';
    round.textContent = `Kör ${scene.round || 1}`;
    bar.appendChild(round);
    list.slice(0, 12).forEach((entry, idx) => {
      const chip = document.createElement('span');
      chip.className = 'stream-chip' + (idx === scene.initiativeTurnIndex ? ' active' : '');
      const visible = names.has(String(entry.name || '').trim().toLowerCase());
      chip.textContent = visible ? entry.name : '???';
      bar.appendChild(chip);
    });
    bar.classList.add('show');
  }
  document.addEventListener('feli:sync', render);
  window.addEventListener('keydown', e => {
    if (e.key === 'i' || e.key === 'I') {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
      try { localStorage.setItem(KEY, enabled() ? '0' : '1'); } catch (err) { /* nem kritikus */ }
      render();
    }
  });
  render();
})();
