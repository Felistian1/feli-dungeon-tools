'use strict';
// Token-eszközök: gyors akciók (körmenü), extra csíkok, halálmentők és koncentráció, CR, csatolás,
// célzás-jelölés, tömeges szerkesztés.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const state = () => A.getState();
  const scene = () => A.activeScene();
  const selected = () => scene().tokens.find(t => t.id === state().selectedTokenId) || null;
  const isGm = () => state().role === 'gm';
  const STATUSES = [['poison', '☠️ Mérgezett'], ['fire', '🔥 Égő'], ['frozen', '❄️ Fagyott'], ['sleep', '💤 Alszik'], ['blind', '👁️ Vak'], ['stunned', '💫 Elkábult'],
    ['blessed', '✨ Áldott'], ['cursed', '💀 Elátkozott'], ['rage', '😡 Dühödt'], ['invisible', '👻 Láthatatlan'], ['restrained', '⛓️ Megkötözve'], ['dead', '💔 Halott']];
  const commit = label => { A.pushHistory(label); };
  const changed = () => { A.save(); A.render(); };

  // ── Akciók a token szerkesztőben ───────────────────────────────
  function renderActions() {
    const list = $('tokActionList'), t = selected();
    if (!list) return;
    list.innerHTML = '';
    if (!t) return;
    (t.actions = t.actions || []).forEach(a => {
      const row = document.createElement('div'); row.className = 'mini-row';
      const name = document.createElement('input'); name.type = 'text'; name.placeholder = 'Név'; name.value = a.name; name.maxLength = 40;
      const f = document.createElement('input'); f.type = 'text'; f.placeholder = '1d20+4'; f.value = a.formula; f.maxLength = 80;
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost danger'; del.textContent = '✕';
      name.addEventListener('input', () => { a.name = name.value; A.save(); });
      f.addEventListener('input', () => { a.formula = f.value; A.save(); });
      name.addEventListener('focus', () => commit('Akció szerkesztése'));
      del.addEventListener('click', () => { commit('Akció törlése'); t.actions = t.actions.filter(x => x.id !== a.id); A.save(); renderActions(); });
      row.append(name, f, del);
      list.appendChild(row);
    });
  }
  $('tokActionAdd')?.addEventListener('click', () => {
    const t = selected(); if (!t) return;
    commit('Akció hozzáadása'); (t.actions = t.actions || []).push({ id: A.uid(), name: 'Támadás', formula: '1d20+4' });
    A.save(); renderActions();
  });

  // ── Csíkok ───────────────────────────────────────────────────
  function renderBars() {
    const list = $('tokBarList'), t = selected();
    if (!list) return;
    list.innerHTML = '';
    if (!t) return;
    (t.bars = t.bars || []).forEach(b => {
      const row = document.createElement('div'); row.className = 'mini-row bar-row';
      const name = document.createElement('input'); name.type = 'text'; name.value = b.name; name.placeholder = 'Név'; name.maxLength = 24;
      const val = document.createElement('input'); val.type = 'number'; val.value = String(b.value); val.title = 'Érték';
      const max = document.createElement('input'); max.type = 'number'; max.value = String(b.max); max.min = '1'; max.title = 'Max';
      const col = document.createElement('input'); col.type = 'color'; col.value = b.color;
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost danger'; del.textContent = '✕';
      name.addEventListener('input', () => { b.name = name.value; A.save(); });
      val.addEventListener('input', () => { b.value = Number(val.value) || 0; changed(); });
      max.addEventListener('input', () => { b.max = Math.max(1, Number(max.value) || 1); changed(); });
      col.addEventListener('input', () => { b.color = col.value; changed(); });
      del.addEventListener('click', () => { commit('Csík törlése'); t.bars = t.bars.filter(x => x.id !== b.id); changed(); renderBars(); });
      row.append(name, val, max, col, del);
      list.appendChild(row);
    });
  }
  $('tokBarAdd')?.addEventListener('click', () => {
    const t = selected(); if (!t) return;
    commit('Csík hozzáadása'); (t.bars = t.bars || []).push({ id: A.uid(), name: 'Ideiglenes HP', value: 0, max: 10, color: '#38bdf8' });
    changed(); renderBars();
  });

  // ── Jelzők ───────────────────────────────────────────────────
  function pips(container, key, color) {
    const t = selected();
    container.innerHTML = '';
    const n = t ? (t.deathSaves?.[key] || 0) : 0;
    for (let i = 1; i <= 3; i++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'pip' + (i <= n ? ' on' : ''); b.style.setProperty('--pip', color);
      b.addEventListener('click', () => {
        const tk = selected(); if (!tk) return;
        commit('Halálmentő');
        tk.deathSaves = tk.deathSaves || { s: 0, f: 0 };
        tk.deathSaves[key] = tk.deathSaves[key] === i ? i - 1 : i;
        changed(); pips(container, key, color);
      });
      container.appendChild(b);
    }
  }
  $('tokConcentrating')?.addEventListener('change', e => { const t = selected(); if (!t) return; commit('Koncentráció'); t.concentrating = e.target.checked; changed(); });
  $('tokCr')?.addEventListener('change', e => { const t = selected(); if (!t) return; commit('CR'); t.cr = e.target.value; A.save(); document.dispatchEvent(new Event('feli:cr-changed')); });
  $('tokAttach')?.addEventListener('change', e => { const t = selected(); if (!t) return; commit('Csatolás'); t.attachedTo = e.target.value; changed(); });

  function renderMisc() {
    const t = selected();
    if ($('tokConcentrating')) $('tokConcentrating').checked = !!t?.concentrating;
    if ($('tokCr')) $('tokCr').value = t?.cr || '';
    if ($('tokDsSuccess')) pips($('tokDsSuccess'), 's', '#22c55e');
    if ($('tokDsFail')) pips($('tokDsFail'), 'f', '#ef4444');
    const sel = $('tokAttach');
    if (sel) {
      sel.innerHTML = '<option value="">— nincs —</option>';
      scene().tokens.filter(x => !t || x.id !== t.id).forEach(x => { const o = document.createElement('option'); o.value = x.id; o.textContent = x.name || 'Token'; sel.appendChild(o); });
      sel.value = t?.attachedTo || '';
    }
  }

  // ── Körmenü: Akciók ─────────────────────────────────────────
  A.registerRadialAction({
    id: 'actions', emoji: '⚔', label: 'Akciók (gyors dobás)',
    run(tokenId, sx, sy) {
      const t = scene().tokens.find(x => x.id === tokenId);
      if (!t) return;
      document.getElementById('actionsPopup')?.remove();
      const z = A.uiZoom();
      const pop = document.createElement('div');
      pop.id = 'actionsPopup'; pop.className = 'actions-popup';
      pop.style.left = (sx / z + 16) + 'px'; pop.style.top = (sy / z - 20) + 'px';
      const h = document.createElement('div'); h.className = 'actions-title'; h.textContent = `${t.name || 'Token'} · akciók`; pop.appendChild(h);
      const acts = t.actions || [];
      if (!acts.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Még nincs akció ezen a tokenen.'; pop.appendChild(p); }
      acts.forEach(a => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost';
        b.innerHTML = '';
        const n = document.createElement('strong'); n.textContent = a.name; const f = document.createElement('small'); f.textContent = a.formula;
        b.append(n, f);
        b.addEventListener('click', () => { A.rollTokenAction(t, a); });
        pop.appendChild(b);
      });
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'ghost'; edit.textContent = '✎ Akciók szerkesztése';
      edit.addEventListener('click', () => { A.getState().selectedTokenId = t.id; A.syncUi(); window.FeliTabs?.right?.activate('token', false); pop.remove(); });
      pop.appendChild(edit);
      document.body.appendChild(pop);
      const away = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', away, true); } };
      setTimeout(() => document.addEventListener('mousedown', away, true), 0);
      document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { pop.remove(); document.removeEventListener('keydown', esc); } });
    }
  });
  A.registerRadialAction({
    id: 'target', emoji: '🏹', label: 'Célzás be/ki (T)',
    run(tokenId) { A.toggleTarget(tokenId); }
  });

  // ── Rajzolás a tokenen: csíkok, halálmentő, koncentráció, célkereszt, csatolás ──
  A.addRenderHook('token', (ctx, t) => {
    const cam = A.getCamera(), sc = Math.max(0.35, cam.scale || 1);
    const hasHp = Number.isFinite(t.hp) && Number.isFinite(t.maxHp) && t.maxHp > 0;
    // csíkok a HP-csík fölött
    const barH = 6 / sc, step = barH + 3 / sc;
    let y = t.y - (hasHp ? 7 / sc + 8 / sc + barH : 8 / sc) - step * 0;
    (t.bars || []).forEach((b, i) => {
      const by = y - (hasHp ? step * (i + 1) : step * i) - (hasHp ? 0 : barH);
      const pct = Math.max(0, Math.min(1, b.value / b.max));
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(t.x, by, t.w, barH);
      ctx.fillStyle = b.color; ctx.fillRect(t.x, by, t.w * pct, barH);
      ctx.restore();
    });
    // halálmentők
    if (hasHp && t.hp <= 0 && (t.deathSaves.s || t.deathSaves.f)) {
      ctx.save();
      const r = 5 / sc, cx0 = t.x + t.w / 2 - 3.2 * r * 1.0, cy = t.y + t.h + 26 / sc;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx0 + i * r * 2.4 - 4 * r, cy, r, 0, Math.PI * 2); ctx.fillStyle = i < t.deathSaves.s ? '#22c55e' : 'rgba(0,0,0,.5)'; ctx.fill(); ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1 / sc; ctx.stroke(); }
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx0 + i * r * 2.4 + 4 * r, cy, r, 0, Math.PI * 2); ctx.fillStyle = i < t.deathSaves.f ? '#ef4444' : 'rgba(0,0,0,.5)'; ctx.fill(); ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1 / sc; ctx.stroke(); }
      ctx.restore();
    }
    // koncentráció
    if (t.concentrating) {
      ctx.save();
      ctx.font = `${Math.max(14, 18 / sc)}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = '#c084fc'; ctx.shadowBlur = 8 / sc;
      ctx.fillText('🧠', t.x + t.w - 6 / sc, t.y + t.h - 6 / sc);
      ctx.restore();
    }
    // célkereszt
    if (A.targetIds().includes(t.id)) {
      const cx = t.x + t.w / 2, cy = t.y + t.h / 2, r = Math.max(t.w, t.h) * 0.62;
      const pulse = Math.sin(performance.now() / 280) * 0.5 + 0.5;
      ctx.save();
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2.5 / sc; ctx.globalAlpha = 0.85 + pulse * 0.15;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      const tick = r * 0.38;
      ctx.beginPath();
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dy]) => { ctx.moveTo(cx + dx * (r - tick * 0.3), cy + dy * (r - tick * 0.3)); ctx.lineTo(cx + dx * (r + tick), cy + dy * (r + tick)); });
      ctx.stroke();
      ctx.restore();
    }
  }, 'token-jelzők');

  // csatolási vonal (csak GM-nek)
  A.addRenderHook('world', (ctx, sc) => {
    if (!isGm() || A.isPlayerView()) return;
    const z = Math.max(0.35, A.getCamera().scale || 1);
    ctx.save(); ctx.setLineDash([4 / z, 5 / z]); ctx.strokeStyle = 'rgba(250,204,21,.7)'; ctx.lineWidth = 2 / z;
    sc.tokens.forEach(t => {
      if (!t.attachedTo) return;
      const p = sc.tokens.find(x => x.id === t.attachedTo); if (!p) return;
      ctx.beginPath(); ctx.moveTo(t.x + t.w / 2, t.y + t.h / 2); ctx.lineTo(p.x + p.w / 2, p.y + p.h / 2); ctx.stroke();
    });
    ctx.restore();
  }, 'csatolások');

  // csatolt tokenek együtt mozognak a "gazdájukkal"
  A.onTokenMove(info => {
    const sc = scene();
    const movingIds = new Set(info.tokens.map(t => t.id));
    if (!info.drag._att) {
      info.drag._att = [];
      info.tokens.forEach(parent => {
        const ps = info.drag.start.find(s => s.id === parent.id);
        if (!ps) return;
        sc.tokens.filter(c => c.attachedTo === parent.id && !movingIds.has(c.id)).forEach(c => info.drag._att.push({ child: c, parent, cx: c.x, cy: c.y, px: ps.x, py: ps.y }));
      });
    }
    info.drag._att.forEach(a => { a.child.x = a.cx + (a.parent.x - a.px); a.child.y = a.cy + (a.parent.y - a.py); });
  }, 'csatolt-tokenek');

  // ── Tömeges szerkesztés ───────────────────────────────────────
  const bulkIds = () => A.selectedTokenIds().filter(id => scene().tokens.some(t => t.id === id));
  function fillStatusSelects() {
    ['bulkStatusAdd', 'bulkStatusRemove'].forEach(id => {
      const sel = $(id); if (!sel || sel.options.length) return;
      sel.innerHTML = '<option value="">—</option>' + STATUSES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('');
    });
  }
  function syncBulk() {
    const panel = $('bulkPanel'); if (!panel) return;
    const n = bulkIds().length;
    panel.classList.toggle('hidden', !(n > 1 && isGm()));
    if ($('bulkCount')) $('bulkCount').textContent = String(n);
  }
  const tokensOf = () => bulkIds().map(id => scene().tokens.find(t => t.id === id)).filter(Boolean);

  $('bulkApply')?.addEventListener('click', () => {
    const list = tokensOf(); if (!list.length) return;
    commit('Tömeges szerkesztés');
    const w = Number($('bulkW').value), h = Number($('bulkH').value);
    const team = $('bulkTeam').value, vis = $('bulkVisible').value, lock = $('bulkLocked').value;
    const add = $('bulkStatusAdd').value, rem = $('bulkStatusRemove').value;
    list.forEach(t => {
      if (w >= 10) t.w = w;
      if (h >= 10) t.h = h;
      if (team !== '__') t.team = team;
      if (vis !== '__') t.visibleToPlayers = vis === '1';
      if (lock !== '__') t.locked = lock === '1';
      t.statuses = t.statuses || []; t.statusDurations = t.statusDurations || {};
      if (add && !t.statuses.includes(add)) { t.statuses.push(add); t.statusDurations[add] = 0; }
      if (rem) { t.statuses = t.statuses.filter(s => s !== rem); delete t.statusDurations[rem]; }
    });
    A.save(); A.syncUi(); A.render();
    A.setStatus(`${list.length} token módosítva.`);
    ['bulkW', 'bulkH'].forEach(id => { $(id).value = ''; });
    ['bulkTeam', 'bulkVisible', 'bulkLocked'].forEach(id => { $(id).value = '__'; });
    ['bulkStatusAdd', 'bulkStatusRemove'].forEach(id => { $(id).value = ''; });
  });
  const bulkHp = mode => {
    const v = Math.abs(Number($('bulkHpValue').value)); if (!(v > 0)) { A.setStatus('Adj meg egy HP értéket.'); return; }
    const list = tokensOf(); if (!list.length) return;
    commit(mode === 'damage' ? 'Tömeges sebzés' : 'Tömeges gyógyítás');
    list.forEach(t => A.applyHpChange(t, v, mode, $('hpSourceInput')?.value || ''));
    A.save(); A.syncUi(); A.render();
  };
  $('bulkDamage')?.addEventListener('click', () => bulkHp('damage'));
  $('bulkHeal')?.addEventListener('click', () => bulkHp('heal'));
  $('bulkTarget')?.addEventListener('click', () => { bulkIds().forEach(id => { if (!A.targetIds().includes(id)) A.toggleTarget(id); }); });
  $('bulkDelete')?.addEventListener('click', () => {
    const list = tokensOf(); if (!list.length || !confirm(`Törlöd a kijelölt ${list.length} tokent?`)) return;
    commit('Tömeges törlés');
    const ids = new Set(list.map(t => t.id));
    scene().tokens = scene().tokens.filter(t => !ids.has(t.id));
    state().selectedTokenId = null; A.save(); A.syncUi(); A.render();
  });

  fillStatusSelects();
  const refresh = () => { renderActions(); renderBars(); renderMisc(); syncBulk(); };
  document.addEventListener('feli:sync', refresh);
  refresh();
})();
