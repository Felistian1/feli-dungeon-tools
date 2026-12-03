'use strict';
// Zónák (üzenet / ping / áthelyezés, ha egy token belép) és token küldése másik jelenetre.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const state = () => A.getState();
  const scene = () => A.activeScene();
  const isGm = () => state().role === 'gm' && !A.isPlayerView();
  let draft = null;

  const inside = (z, x, y) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
  const center = t => ({ x: t.x + t.w / 2, y: t.y + t.h / 2 });

  // ── Rajzolás: téglalap húzása, majd űrlap ───────────────────
  A.registerTool('zone', {
    hint: 'Zóna: húzz egy téglalapot a területre, majd add meg, mi történjen belépéskor.',
    down(w) { if (state().role !== 'gm') { A.setStatus('Zónát csak GM módban lehet rajzolni.'); return false; } draft = { a: w, b: w }; },
    move(w) { if (draft) draft.b = w; },
    up() {
      if (!draft) return;
      const r = { x: Math.min(draft.a.x, draft.b.x), y: Math.min(draft.a.y, draft.b.y), w: Math.abs(draft.b.x - draft.a.x), h: Math.abs(draft.b.y - draft.a.y) };
      draft = null;
      if (r.w > 12 && r.h > 12) openForm({ id: A.uid(), name: 'Új zóna', ...r, action: 'message', text: '', gmOnly: true, targetSceneId: '', targetX: 200, targetY: 200, once: false, done: false }, true);
    },
    key(e) { if (e.code === 'Escape' && draft) { draft = null; return true; } }
  });

  A.addRenderHook('world', (ctx, sc, camera) => {
    if (!isGm()) return;
    const z = Math.max(0.35, camera.scale || 1);
    const zones = draft ? [...(sc.zones || []), { name: '', ...{ x: Math.min(draft.a.x, draft.b.x), y: Math.min(draft.a.y, draft.b.y), w: Math.abs(draft.b.x - draft.a.x), h: Math.abs(draft.b.y - draft.a.y) }, action: 'draft' }] : (sc.zones || []);
    if (!zones.length) return;
    ctx.save();
    ctx.setLineDash([8 / z, 6 / z]); ctx.lineWidth = 2 / z;
    for (const zn of zones) {
      const col = zn.action === 'teleport' ? '#38bdf8' : zn.action === 'ping' ? '#fde047' : zn.action === 'draft' ? '#a3a3a3' : '#c084fc';
      ctx.strokeStyle = col; ctx.fillStyle = col;
      ctx.globalAlpha = 0.10; ctx.fillRect(zn.x, zn.y, zn.w, zn.h); ctx.globalAlpha = 0.85; ctx.strokeRect(zn.x, zn.y, zn.w, zn.h);
      if (zn.name) { ctx.globalAlpha = 0.95; ctx.setLineDash([]); ctx.font = `700 ${13 / z}px system-ui`; ctx.textBaseline = 'top'; ctx.fillText(`${zn.action === 'teleport' ? '⇄ ' : '📍 '}${zn.name}`, zn.x + 6 / z, zn.y + 5 / z); ctx.setLineDash([8 / z, 6 / z]); }
    }
    ctx.restore();
  }, 'zónák');

  // ── Kiváltás: a token elengedésekor ─────────────────────────
  A.onTokenDrop(info => {
    const sc = scene();
    const zones = sc.zones || [];
    if (!zones.length) return;
    for (const t of info.tokens) {
      const now = center(t);
      const st = info.start.find(s => s.id === t.id);
      const was = st ? { x: st.x + t.w / 2, y: st.y + t.h / 2 } : null;
      for (const zn of zones) {
        if (zn.once && zn.done) continue;
        if (inside(zn, now.x, now.y) && !(was && inside(zn, was.x, was.y))) trigger(zn, t);
      }
    }
  }, 'zóna-kiváltás');

  function trigger(zn, token) {
    if (zn.once) { zn.done = true; A.save(); renderList(); }
    if (zn.action === 'message') {
      A.addChat('system', `📍 ${zn.name}`, `${token.name || 'Token'}: ${zn.text || '(nincs szöveg)'}`, zn.gmOnly ? { gmOnly: true } : {});
    } else if (zn.action === 'ping') {
      A.sendPing(zn.x + zn.w / 2, zn.y + zn.h / 2);
      if (zn.text) A.addChat('system', `📍 ${zn.name}`, zn.text, zn.gmOnly ? { gmOnly: true } : {});
    } else if (zn.action === 'teleport') {
      sendToScene(token, zn.targetSceneId, zn.targetX, zn.targetY, true);
    }
  }

  // ── Token áthelyezése másik jelenetre ───────────────────────
  function sendToScene(token, sceneId, x, y, viaZone = false) {
    const s = state(), from = scene(), to = s.scenes.find(sc => sc.id === sceneId);
    if (!to || to.id === from.id) { A.setStatus('Válassz egy másik jelenetet.'); return false; }
    A.pushHistory('Token áthelyezése jelenetre');
    from.tokens = from.tokens.filter(t => t.id !== token.id);
    token.x = Number.isFinite(x) ? x - token.w / 2 : token.x; token.y = Number.isFinite(y) ? y - token.h / 2 : token.y;
    to.tokens.push(token);
    if (s.selectedTokenId === token.id) s.selectedTokenId = null;
    A.save(); A.syncUi(); A.render();
    A.setStatus(`${token.name || 'Token'} átkerült ide: ${to.name}${viaZone ? ' (zóna)' : ''}.`);
    return true;
  }
  $('tokSendBtn')?.addEventListener('click', () => {
    const t = scene().tokens.find(x => x.id === state().selectedTokenId);
    const id = $('tokSendScene')?.value;
    if (!t || !id) { A.setStatus('Jelölj ki egy tokent és egy cél-jelenetet.'); return; }
    const target = state().scenes.find(sc => sc.id === id);
    sendToScene(t, id, undefined, undefined);
    if (target) A.setStatus(`${t.name || 'Token'} átkerült ide: ${target.name}.`);
  });

  // ── Űrlap ───────────────────────────────────────────────────
  function openForm(zn, isNew) {
    document.getElementById('zoneForm')?.remove();
    const others = state().scenes.filter(s => s.id !== scene().id);
    const box = document.createElement('div');
    box.id = 'zoneForm'; box.className = 'handout-overlay';
    const card = document.createElement('div'); card.className = 'handout-card zone-card';
    card.innerHTML = `
      <h2>📍 Zóna beállítása</h2>
      <label class="field">Név <input id="zfName" type="text" maxlength="40" /></label>
      <label class="field">Mi történjen, ha egy token belép?
        <select id="zfAction">
          <option value="message">Üzenet a chatben</option>
          <option value="ping">Ping a zónán (és opcionális üzenet)</option>
          <option value="teleport">Token áthelyezése másik jelenetre</option>
        </select>
      </label>
      <label class="field" id="zfTextWrap">Üzenet szövege <textarea id="zfText" rows="3" maxlength="400"></textarea></label>
      <label class="check" id="zfGmWrap"><input id="zfGm" type="checkbox" /> Az üzenetet csak a GM látja</label>
      <div id="zfTeleport">
        <label class="field">Cél-jelenet <select id="zfScene"></select></label>
        <div class="row gap"><label class="field grow">Cél X <input id="zfX" type="number" /></label><label class="field grow">Cél Y <input id="zfY" type="number" /></label></div>
        <p class="hint">A token a megadott pont körül jelenik meg a cél-jelenetben.</p>
      </div>
      <label class="check"><input id="zfOnce" type="checkbox" /> Csak egyszer aktiválódjon</label>
      <div class="row gap">
        <button type="button" id="zfSave" class="grow">Mentés</button>
        <button type="button" id="zfCancel" class="ghost">Mégse</button>
      </div>`;
    box.appendChild(card);
    document.body.appendChild(box);
    const q = id => card.querySelector('#' + id);
    q('zfName').value = zn.name; q('zfAction').value = zn.action; q('zfText').value = zn.text; q('zfGm').checked = zn.gmOnly !== false;
    q('zfX').value = String(zn.targetX); q('zfY').value = String(zn.targetY); q('zfOnce').checked = zn.once === true;
    const sel = q('zfScene');
    others.forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; sel.appendChild(o); });
    sel.value = others.some(s => s.id === zn.targetSceneId) ? zn.targetSceneId : (others[0]?.id || '');
    const upd = () => {
      const a = q('zfAction').value;
      q('zfTeleport').style.display = a === 'teleport' ? '' : 'none';
      q('zfTextWrap').style.display = a === 'teleport' ? 'none' : '';
      q('zfGmWrap').style.display = a === 'teleport' ? 'none' : '';
    };
    q('zfAction').addEventListener('change', upd); upd();
    const close = () => box.remove();
    q('zfCancel').addEventListener('click', close);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    q('zfSave').addEventListener('click', () => {
      if (q('zfAction').value === 'teleport' && !sel.value) { A.setStatus('Teleporthoz legalább két jelenet kell.'); return; }
      Object.assign(zn, {
        name: q('zfName').value.trim() || 'Zóna', action: q('zfAction').value, text: q('zfText').value.trim(), gmOnly: q('zfGm').checked,
        targetSceneId: sel.value, targetX: Number(q('zfX').value) || 0, targetY: Number(q('zfY').value) || 0, once: q('zfOnce').checked, done: false
      });
      A.pushHistory(isNew ? 'Zóna' : 'Zóna szerkesztése');
      if (isNew) scene().zones.push(zn);
      A.save(); renderList(); A.render(); close();
    });
  }

  // ── Lista ───────────────────────────────────────────────────
  function renderList() {
    const list = $('zoneList');
    if (!list) return;
    list.innerHTML = '';
    const zones = scene().zones || [];
    if (!zones.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Még nincs zóna ezen a jeleneten.'; list.appendChild(p); }
    zones.forEach(zn => {
      const row = document.createElement('div'); row.className = 'zone-row';
      const name = document.createElement('span'); name.className = 'zone-name';
      name.textContent = `${zn.action === 'teleport' ? '⇄' : zn.action === 'ping' ? '◎' : '✉'} ${zn.name}${zn.once && zn.done ? ' (lejárt)' : ''}`;
      const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'ghost'; edit.textContent = '✎'; edit.title = 'Szerkesztés';
      edit.addEventListener('click', () => openForm(zn, false));
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost danger'; del.textContent = '✕'; del.title = 'Törlés';
      del.addEventListener('click', () => { A.pushHistory('Zóna törlése'); scene().zones = scene().zones.filter(z => z.id !== zn.id); A.save(); renderList(); A.render(); });
      row.append(name, edit, del);
      list.appendChild(row);
    });
  }

  function refreshSendSelect() {
    const sel = $('tokSendScene');
    if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '';
    state().scenes.filter(s => s.id !== scene().id).forEach(s => { const o = document.createElement('option'); o.value = s.id; o.textContent = s.name; sel.appendChild(o); });
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  }
  document.addEventListener('feli:sync', () => { renderList(); refreshSendSelect(); });
  renderList(); refreshSendSelect();
})();
