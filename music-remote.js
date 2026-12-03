'use strict';
// 🎵 Zene a VTT fejlécében: lenyíló lejátszó. A zenét a zenelejatszo.html adja: ha nincs nyitva a külön ablaka,
// láthatatlanul a VTT-be ágyazva indul el (nem kell hozzá ablak). Ha később megnyitod az ablakot, az átveszi a zenét.
// A felület és a lejátszó egy BroadcastChannelen beszél ('feli-zenelejatszo'): a lejátszó küldi az állapotát és a számok listáját,
// innen parancsok mennek (lejátszás, szünet, következő, lista / szám indítása, hangerő, tekerés).
// A betöltés közben kért parancs a lejátszó elindulása után fut le.
(() => {
  if (document.documentElement.classList.contains('is-player-window')) return;
  const actions = document.querySelector('.top-actions');
  if (!actions || !('BroadcastChannel' in window)) return;
  const bc = new BroadcastChannel('feli-zenelejatszo');
  const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fmt = s => { if (!isFinite(s) || s < 0) return '0:00'; s = Math.floor(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  let st = null, stAt = 0, tracks = [], connected = false, pending = null, filter = null, blocked = false;

  // ---------- felület ----------
  const wrap = document.createElement('span');
  wrap.id = 'musicPicker';
  wrap.className = 'theme-picker music-picker';
  wrap.innerHTML = `
    <button type="button" class="ghost music-btn" id="musicBtn" title="Zene" aria-haspopup="true" aria-expanded="false">
      <span class="mz-note">🎵</span><span class="mz-eq" aria-hidden="true"><i></i><i></i><i></i></span>
    </button>
    <div class="theme-popover music-popover" role="dialog" aria-label="Zene">
      <div class="mz-head"><strong>🎵 Zene</strong><button type="button" class="mz-link" data-a="window" title="Külön ablakban: átveszi a zenét, és a VTT bezárása után is szól">⧉ Lejátszó ablak</button></div>
      <div class="mz-off">
        <p>Zenék betöltése…</p>
      </div>
      <div class="mz-on">
        <div class="mz-now"><span class="mz-disc"></span><span class="mz-meta"><b class="mz-title">–</b><small class="mz-list">&nbsp;</small></span></div>
        <div class="mz-prog"><span class="mz-cur">0:00</span><input type="range" class="mz-seek" min="0" max="1000" value="0" aria-label="Pozíció"><span class="mz-dur">0:00</span></div>
        <div class="mz-ctl">
          <button type="button" class="mz-ib" data-a="shuffle" title="Keverés">🔀</button>
          <button type="button" class="mz-ib" data-a="prev" title="Előző">⏮</button>
          <button type="button" class="mz-play" data-a="toggle" title="Lejátszás / szünet">▶</button>
          <button type="button" class="mz-ib" data-a="next" title="Következő">⏭</button>
          <button type="button" class="mz-ib" data-a="repeat" title="Ismétlés">🔁</button>
        </div>
        <div class="mz-vol"><button type="button" class="mz-ib" data-a="mute" title="Némítás">🔊</button><input type="range" class="mz-volr" min="0" max="100" value="70" aria-label="Hangerő"></div>
        <p class="mz-hint" hidden>A böngésző még egy kattintást kér: nyomd meg újra a ▶ gombot (ha nyitva van a lejátszó ablaka, akkor ott).</p>
        <div class="mz-chips"></div>
        <input type="search" class="mz-q" placeholder="Keresés a zenék között…" autocomplete="off">
        <ul class="mz-tracks"></ul>
      </div>
    </div>`;
  const before = document.getElementById('eyeModeBtn') || document.getElementById('themePicker');
  if (before && before.parentNode === actions) actions.insertBefore(wrap, before); else actions.appendChild(wrap);
  const btn = wrap.querySelector('#musicBtn'), pop = wrap.querySelector('.music-popover');
  const $ = sel => pop.querySelector(sel);

  // ---------- kapcsolat a lejátszóval ----------
  function send(action, value, extra) { bc.postMessage({ type: 'cmd', action, value, ...(extra || {}) }); }
  // Beágyazott lejátszó: csak ha egyik ablak sem válaszol (különben két zene szólna egyszerre)
  let frame = null, ensureT = 0;
  function ensure() {
    if (connected) { checkAlive(); return; }   // ha mégsem válaszol, a checkAlive indítja el
    if (ensureT) return;
    hello();
    if (frame) return;
    ensureT = setTimeout(() => {
      ensureT = 0;
      if (connected || frame) return;
      frame = document.createElement('iframe');
      frame.id = 'musicFrame'; frame.title = 'Zenelejátszó'; frame.allow = 'autoplay'; frame.hidden = true; frame.style.display = 'none';
      frame.src = 'zenelejatszo.html?beagyazva=1';
      document.body.appendChild(frame);
    }, 250);
  }
  // Parancs: ha még nem fut a lejátszó, elindítjuk, és betöltés után küldjük.
  function command(action, value, extra) {
    if (connected) { send(action, value, extra); checkAlive({ action, value, extra }); return; }
    pending = { action, value, extra };
    ensure();
  }
  bc.onmessage = e => {
    const m = e.data || {};
    if (m.type === 'handoff') { if (frame) { frame.remove(); frame = null; } return; }   // a külön ablak átvette
    if (m.type === 'bye') { connected = false; st = null; render(); setTimeout(() => { hello(); if (pop.classList.contains('open')) ensure(); }, 600); return; }
    if (m.type === 'blocked') { blocked = true; render(); return; }
    if (m.type !== 'state') return;
    const wasConnected = connected;
    connected = true;
    st = m; stAt = performance.now();
    if (m.playing) blocked = false;
    if (Array.isArray(m.tracks)) { tracks = m.tracks; if (pop.classList.contains('open')) renderLists(); }
    if (!wasConnected && pop.classList.contains('open')) renderLists();
    if (pending && Array.isArray(m.tracks)) { const p = pending; pending = null; send(p.action, p.value, p.extra); }
    render();
  };
  function hello() { bc.postMessage({ type: 'hello' }); }
  // Ha a lejátszó közben bezárult (pl. összeomlott), ne mutassunk régi állapotot
  // (lost: az a parancs, ami elveszett volna; az új lejátszó betöltése után fut le)
  function checkAlive(lost) {
    const before = stAt;
    hello();
    setTimeout(() => { if (stAt === before && connected) { if (lost) pending = lost; connected = false; st = null; render(); ensure(); } }, 900);
  }

  // ---------- kirajzolás ----------
  function render() {
    wrap.classList.toggle('connected', connected);
    const playing = !!(st && st.playing);
    btn.classList.toggle('playing', playing);
    btn.title = st && st.title ? `Zene: ${st.title}${playing ? '' : ' (szünet)'}` : 'Zene';
    if (!pop.classList.contains('open')) return;
    $('.mz-off').hidden = connected;
    $('.mz-on').hidden = !connected;
    if (!connected || !st) return;
    $('.mz-title').textContent = st.title || (st.total ? 'Válassz egy zenét' : 'Nincs zene a Zenék mappában');
    $('.mz-list').textContent = st.title ? (st.list || 'Zenék') : (st.status || '');
    $('.mz-play').textContent = playing ? '⏸' : '▶';
    $('.mz-play').title = playing ? 'Szünet' : 'Lejátszás';
    $('.mz-disc').classList.toggle('spin', playing);
    $('[data-a="shuffle"]').classList.toggle('on', st.shuffle);
    const rep = $('[data-a="repeat"]');
    rep.classList.toggle('on', st.repeat !== 'off');
    rep.textContent = st.repeat === 'one' ? '🔂' : '🔁';
    rep.title = { all: 'Ismétlés: a lista', one: 'Ismétlés: egy zene', off: 'Ismétlés: ki' }[st.repeat] || 'Ismétlés';
    $('[data-a="mute"]').textContent = st.muted || st.vol === 0 ? '🔇' : st.vol < 45 ? '🔉' : '🔊';
    const vr = $('.mz-volr');
    if (document.activeElement !== vr) { vr.value = st.vol; vr.style.setProperty('--p', (st.muted ? 0 : st.vol) + '%'); }
    $('.mz-hint').hidden = !blocked;
    tick();
    pop.querySelectorAll('.mz-tr').forEach(li => li.classList.toggle('cur', li.dataset.key === st.key));
  }
  let seeking = false;
  function tick() {
    if (!st || seeking) return;
    const cur = Math.min(st.dur || 0, st.cur + (st.playing ? (performance.now() - stAt) / 1000 : 0));
    const p = st.dur ? cur / st.dur : 0;
    $('.mz-cur').textContent = fmt(cur);
    $('.mz-dur').textContent = fmt(st.dur);
    const s = $('.mz-seek');
    s.value = Math.round(p * 1000);
    s.style.setProperty('--p', (p * 100).toFixed(1) + '%');
  }
  setInterval(() => { if (pop.classList.contains('open') && st && st.playing) tick(); }, 500);

  const topList = t => (t.list || '').split('/')[0];
  function renderLists() {
    if (!connected) return;
    if (filter === null) filter = st ? (st.filter || '') : '';
    const lists = [...new Set(tracks.map(topList).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu'));
    const loose = tracks.filter(t => !t.list).length;
    if (filter && filter !== '·' && !lists.includes(filter)) filter = '';
    const chip = (v, l, n) => `<button type="button" class="mz-chip ${filter === v ? 'on' : ''}" data-list="${esc(v)}">${esc(l)} <small>${n}</small></button>`;
    $('.mz-chips').innerHTML = tracks.length
      ? chip('', 'Mind', tracks.length) + lists.map(l => chip(l, l, tracks.filter(t => topList(t) === l).length)).join('') + (lists.length && loose ? chip('·', 'Egyéb', loose) : '')
        + `<button type="button" class="mz-chip mz-playlist" data-a="playList" title="A kijelölt lista lejátszása az elejétől (keverésnél véletlen sorrendben)">▶ Lista</button>`
      : '';
    renderTracks();
  }
  function renderTracks() {
    const q = $('.mz-q').value.trim().toLowerCase();
    const view = tracks.filter(t => (filter === '' || (filter === '·' ? !t.list : topList(t) === filter)) && (!q || (t.name + ' ' + t.list).toLowerCase().includes(q)));
    $('.mz-q').hidden = tracks.length < 8;
    $('.mz-tracks').innerHTML = view.length
      ? view.map(t => `<li class="mz-tr ${st && t.key === st.key ? 'cur' : ''}" data-key="${esc(t.key)}" title="Lejátszás"><span class="mz-tn">${esc(t.name)}</span>${t.list && filter !== t.list ? `<small>${esc(t.list)}</small>` : ''}</li>`).join('')
      : `<li class="mz-empty">${tracks.length ? 'Nincs találat.' : 'Másold a zenéket a program „Zenék” mappájába (almappák = listák), aztán a lejátszóban 🔄.'}</li>`;
  }

  // ---------- események ----------
  btn.addEventListener('click', e => {
    e.stopPropagation();
    document.querySelectorAll('.theme-popover.open').forEach(p => { if (p !== pop) p.classList.remove('open'); });
    const open = !pop.classList.contains('open');
    pop.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      if (window.FeliPlacePopover) window.FeliPlacePopover(pop, wrap);
      filter = null;
      render(); renderLists();
      if (connected) checkAlive(); else ensure();
    }
  });
  pop.addEventListener('click', e => {
    e.stopPropagation();
    const chip = e.target.closest('.mz-chip[data-list]');
    if (chip) { filter = chip.dataset.list; renderLists(); return; }
    const tr = e.target.closest('.mz-tr');
    if (tr) { command('playKey', tr.dataset.key, { list: filter || '' }); return; }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'window') { if (window.FeliMusic) window.FeliMusic.open(); return; }
    if (a === 'playList') { command('playList', filter || ''); return; }
    command(a);
  });
  $('.mz-q').addEventListener('input', renderTracks);
  $('.mz-q').addEventListener('keydown', e => e.stopPropagation());
  const seek = $('.mz-seek');
  seek.addEventListener('input', () => { seeking = true; seek.style.setProperty('--p', seek.value / 10 + '%'); if (st) $('.mz-cur').textContent = fmt(seek.value / 1000 * (st.dur || 0)); });
  seek.addEventListener('change', () => { seeking = false; command('seek', seek.value / 1000); });
  const volr = $('.mz-volr');
  let volT = 0;
  volr.addEventListener('input', () => {
    volr.style.setProperty('--p', volr.value + '%');
    clearTimeout(volT); volT = setTimeout(() => command('vol', Number(volr.value)), 40);
  });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) { pop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && pop.classList.contains('open')) { pop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });

  if (window.FeliMusic) window.FeliMusic.ensure = ensure;   // a hangulat-jelenetek is innen indítják (kampany.js)
  hello();
  render();
})();
