'use strict';
// D&D 5e segédletek a GM-nek: passzív értékek, csapat-készlet (pénz, tárgyak, napló), találkozás-nehézség becslő.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const state = () => A.getState();
  const scene = () => A.activeScene();
  const mod = score => Math.floor(((Number(score) || 10) - 10) / 2);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // ═══ Passzív értékek ═══════════════════════════════════════════
  const charList = $('characterList');
  const passiveBox = el('details', 'fog-style-box passive-box');
  passiveBox.innerHTML = '<summary>🧠 Passzív értékek (a csapat áttekintése)</summary>';
  const passiveTable = el('div', 'passive-table');
  passiveBox.appendChild(passiveTable);
  charList?.insertAdjacentElement('afterend', passiveBox);

  function passiveEntities() {
    const s = state();
    const rows = [];
    (s.characters || []).forEach(c => rows.push({ name: c.name || 'Karakter', int: c.int, wis: c.wis, bonus: (c.passiveBonus = c.passiveBonus || {}) }));
    scene().tokens.forEach(t => {
      const ab = t.betaSheet && t.betaSheet.abilities;
      if (!ab) return;
      if (rows.some(r => r.name === t.name)) return;
      t.betaSheet.passiveBonus = t.betaSheet.passiveBonus || {};
      rows.push({ name: t.name || 'Token', int: ab.int, wis: ab.wis, bonus: t.betaSheet.passiveBonus });
    });
    return rows;
  }

  function renderPassives() {
    if (state().role !== 'gm') { passiveBox.classList.add('hidden'); return; }
    passiveBox.classList.remove('hidden');
    passiveTable.innerHTML = '';
    const rows = passiveEntities();
    if (!rows.length) { passiveTable.appendChild(el('p', 'hint', 'Még nincs karakterlap. A passzív értékek az INT és WIS értékekből számolódnak (10 + módosító + bónusz).')); return; }
    const head = el('div', 'passive-row passive-head');
    ['Név', 'Észlelés', 'Nyomozás', 'Beleérzés'].forEach(h => head.appendChild(el('span', '', h)));
    passiveTable.appendChild(head);
    rows.forEach(r => {
      const row = el('div', 'passive-row');
      row.appendChild(el('strong', '', r.name));
      [['perception', r.wis], ['investigation', r.int], ['insight', r.wis]].forEach(([k, score]) => {
        const cell = el('span', 'passive-cell');
        const val = el('b', '', String(10 + mod(score) + (Number(r.bonus[k]) || 0)));
        const bonus = document.createElement('input');
        bonus.type = 'number'; bonus.value = String(r.bonus[k] ?? 0); bonus.title = 'Bónusz (pl. jártasság)';
        bonus.addEventListener('input', () => { r.bonus[k] = Number(bonus.value) || 0; val.textContent = String(10 + mod(score) + (Number(r.bonus[k]) || 0)); A.save(); });
        cell.append(val, bonus);
        row.appendChild(cell);
      });
      passiveTable.appendChild(row);
    });
  }

  // ═══ Csapat-készlet ═════════════════════════════════════════════
  const COINS = [['pp', 'pp', 1000], ['gp', 'gp', 100], ['ep', 'ep', 50], ['sp', 'sp', 10], ['cp', 'cp', 1]];   // cp-ben mért érték
  function party() {
    const s = state();
    if (!s.party || typeof s.party !== 'object') s.party = {};
    const p = s.party;
    p.coins = p.coins && typeof p.coins === 'object' ? p.coins : {};
    COINS.forEach(([k]) => { p.coins[k] = Number(p.coins[k]) || 0; });
    p.items = Array.isArray(p.items) ? p.items : [];
    p.log = Array.isArray(p.log) ? p.log : [];
    return p;
  }

  const notesPanel = document.querySelector('.session-notes-panel');
  const partyBox = el('details', 'fog-style-box party-box');
  partyBox.innerHTML = '<summary>💰 Csapat-készlet</summary>';
  const partyBody = el('div', 'party-body');
  partyBox.appendChild(partyBody);
  notesPanel?.appendChild(partyBox);

  function logEntry(text) { const p = party(); p.log.unshift({ t: Date.now(), text }); p.log = p.log.slice(0, 60); }

  function renderParty() {
    if (state().role !== 'gm') { partyBox.classList.add('hidden'); return; }
    partyBox.classList.remove('hidden');
    if (partyBody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;   // gépelés közben ne építsük újra
    const p = party();
    partyBody.innerHTML = '';
    const coins = el('div', 'coin-row');
    COINS.forEach(([k, label]) => {
      const l = el('label', 'coin');
      l.appendChild(el('span', '', label));
      const i = document.createElement('input'); i.type = 'number'; i.value = String(p.coins[k]);
      i.addEventListener('change', () => { const old = p.coins[k]; p.coins[k] = Number(i.value) || 0; if (p.coins[k] !== old) logEntry(`${label}: ${old} → ${p.coins[k]}`); A.save(); renderParty(); });
      l.appendChild(i); coins.appendChild(l);
    });
    partyBody.appendChild(coins);
    const total = COINS.reduce((s, [k, , v]) => s + p.coins[k] * v, 0);
    partyBody.appendChild(el('p', 'hint', `Összérték: ${(total / 100).toFixed(2)} gp`));

    // tranzakció
    const tx = el('div', 'row gap tx-row');
    const amt = document.createElement('input'); amt.type = 'number'; amt.min = '1'; amt.placeholder = 'Összeg'; amt.className = 'grow';
    const cur = document.createElement('select'); COINS.forEach(([k, l]) => { const o = document.createElement('option'); o.value = k; o.textContent = l; if (k === 'gp') o.selected = true; cur.appendChild(o); });
    const note = document.createElement('input'); note.type = 'text'; note.placeholder = 'Megjegyzés (pl. zsákmány, szállás)'; note.className = 'grow';
    const plus = el('button', 'ghost', '+ Bevétel'); plus.type = 'button';
    const minus = el('button', 'ghost danger', '− Kiadás'); minus.type = 'button';
    const apply = sign => {
      const n = Math.abs(Number(amt.value)); if (!(n > 0)) { A.setStatus('Adj meg egy összeget.'); return; }
      A.pushHistory('Csapat-készlet');
      p.coins[cur.value] += sign * n;
      logEntry(`${sign > 0 ? '+' : '−'}${n} ${cur.value}${note.value.trim() ? ' · ' + note.value.trim() : ''}`);
      A.save(); renderParty();
    };
    plus.addEventListener('click', () => apply(1)); minus.addEventListener('click', () => apply(-1));
    tx.append(amt, cur); partyBody.appendChild(tx);
    const tx2 = el('div', 'row gap'); tx2.append(note, plus, minus); partyBody.appendChild(tx2);

    // osztás
    const split = el('div', 'row gap');
    const n = document.createElement('input'); n.type = 'number'; n.min = '1'; n.value = String(Math.max(1, (state().characters || []).length || 4)); n.title = 'Hány főre osszuk'; n.style.width = '64px';
    const sb = el('button', 'ghost', 'Osztás főre'); sb.type = 'button';
    const out = el('span', 'hint split-out', '');
    sb.addEventListener('click', () => {
      const k = Math.max(1, Math.round(Number(n.value) || 1)); const each = total / k;
      out.textContent = `${k} főre: ${(each / 100).toFixed(2)} gp / fő (maradék: ${((total - Math.floor(each) * k) / 100).toFixed(2)} gp)`;
    });
    split.append(n, sb, out); partyBody.appendChild(split);

    // tárgyak
    partyBody.appendChild(el('h4', 'party-h', 'Közös tárgyak'));
    p.items.forEach(it => {
      const row = el('div', 'mini-row item-row');
      const name = document.createElement('input'); name.type = 'text'; name.value = it.name; name.placeholder = 'Tárgy';
      const qty = document.createElement('input'); qty.type = 'number'; qty.value = String(it.qty); qty.min = '0'; qty.title = 'Darab';
      const del = el('button', 'ghost danger', '✕'); del.type = 'button';
      name.addEventListener('input', () => { it.name = name.value; A.save(); });
      qty.addEventListener('input', () => { it.qty = Number(qty.value) || 0; A.save(); });
      del.addEventListener('click', () => { A.pushHistory('Tárgy törlése'); p.items = p.items.filter(x => x.id !== it.id); logEntry(`Tárgy eltávolítva: ${it.name}`); A.save(); renderParty(); });
      row.append(name, qty, del); partyBody.appendChild(row);
    });
    const add = el('button', 'ghost full', '+ Tárgy'); add.type = 'button';
    add.addEventListener('click', () => { A.pushHistory('Tárgy'); p.items.push({ id: A.uid(), name: 'Új tárgy', qty: 1 }); logEntry('Új tárgy felvéve'); A.save(); renderParty(); });
    partyBody.appendChild(add);

    // napló
    partyBody.appendChild(el('h4', 'party-h', 'Napló'));
    const log = el('div', 'party-log');
    p.log.slice(0, 12).forEach(e => log.appendChild(el('div', 'party-log-line', `${new Date(e.t).toLocaleString('hu-HU', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${e.text}`)));
    if (!p.log.length) log.appendChild(el('p', 'hint', 'Még nincs bejegyzés.'));
    partyBody.appendChild(log);
  }

  // ═══ Találkozás-nehézség becslő ═════════════════════════════════
  const XP = { '0': 10, '1/8': 25, '1/4': 50, '1/2': 100, '1': 200, '2': 450, '3': 700, '4': 1100, '5': 1800, '6': 2300, '7': 2900, '8': 3900, '9': 5000, '10': 5900,
    '11': 7200, '12': 8400, '13': 10000, '14': 11500, '15': 13000, '16': 15000, '17': 18000, '18': 20000, '19': 22000, '20': 25000, '21': 33000, '22': 41000, '23': 50000,
    '24': 62000, '25': 75000, '26': 90000, '27': 105000, '28': 120000, '29': 135000, '30': 155000 };
  const THRESH = [null, [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700],
    [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700],
    [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
  const MULT = [1, 1.5, 2, 2.5, 3, 4];
  const multIndex = n => (n <= 1 ? 0 : n === 2 ? 1 : n <= 6 ? 2 : n <= 10 ? 3 : n <= 14 ? 4 : 5);

  const encPanel = document.querySelector('.encounter-panel');
  const diffBox = el('details', 'fog-style-box difficulty-box');
  diffBox.innerHTML = '<summary>⚖ Nehézség-becslő (D&D 5e)</summary>';
  const diffBody = el('div', 'difficulty-body');
  diffBox.appendChild(diffBody);
  encPanel?.appendChild(diffBox);

  function renderDifficulty() {
    if (state().role !== 'gm') { diffBox.classList.add('hidden'); return; }
    diffBox.classList.remove('hidden');
    if (diffBody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    diffBody.innerHTML = '';
    const s = state(), sc = scene();
    const pcs = (s.characters || []).filter(c => Number(c.level) > 0);
    const tokenPlayers = sc.tokens.filter(t => t.team === 'player');
    const defSize = pcs.length || tokenPlayers.length || 4;
    const defLevel = pcs.length ? Math.round(pcs.reduce((a, c) => a + Number(c.level), 0) / pcs.length) : 3;
    const cfg = (s.difficultyCfg = s.difficultyCfg || {});
    const size = Math.max(1, Number(cfg.size) || defSize), level = Math.max(1, Math.min(20, Number(cfg.level) || defLevel));

    const cfgRow = el('div', 'row gap');
    const sizeIn = document.createElement('input'); sizeIn.type = 'number'; sizeIn.min = '1'; sizeIn.value = String(size);
    const lvlIn = document.createElement('input'); lvlIn.type = 'number'; lvlIn.min = '1'; lvlIn.max = '20'; lvlIn.value = String(level);
    const l1 = el('label', 'field grow', 'Játékosok száma '); l1.appendChild(sizeIn);
    const l2 = el('label', 'field grow', 'Átlagos szint '); l2.appendChild(lvlIn);
    sizeIn.addEventListener('change', () => { cfg.size = Number(sizeIn.value) || 0; A.save(); renderDifficulty(); });
    lvlIn.addEventListener('change', () => { cfg.level = Number(lvlIn.value) || 0; A.save(); renderDifficulty(); });
    cfgRow.append(l1, l2); diffBody.appendChild(cfgRow);

    const monsters = sc.tokens.filter(t => t.team !== 'player' && t.cr && XP[t.cr] != null);
    if (!monsters.length) { diffBody.appendChild(el('p', 'hint', 'A jelenet tokenjeihez add meg a CR-t (token szerkesztő → Jelzők), a „Játékos” csapatú tokeneket nem számoljuk.')); return; }
    const baseXp = monsters.reduce((a, t) => a + XP[t.cr], 0);
    let mi = multIndex(monsters.length);
    if (size < 3) mi = Math.min(MULT.length - 1, mi + 1); else if (size >= 6) mi = Math.max(0, mi - 1);
    const adjusted = Math.round(baseXp * MULT[mi]);
    const th = THRESH[level].map(v => v * size);
    const label = adjusted >= th[3] ? ['Halálos', '#ef4444'] : adjusted >= th[2] ? ['Nehéz', '#f97316'] : adjusted >= th[1] ? ['Közepes', '#eab308'] : adjusted >= th[0] ? ['Könnyű', '#22c55e'] : ['Triviális', '#94a3b8'];

    const head = el('div', 'diff-head');
    const badge = el('strong', 'diff-badge', label[0]); badge.style.background = label[1];
    head.append(badge, el('span', '', ` ${adjusted} módosított XP · ${monsters.length} szörny · ×${MULT[mi]}`));
    diffBody.appendChild(head);
    const bar = el('div', 'diff-bar');
    const max = th[3] * 1.25;
    const fillEl = el('i'); fillEl.style.width = Math.min(100, adjusted / max * 100) + '%'; fillEl.style.background = label[1];
    bar.appendChild(fillEl);
    [0, 1, 2, 3].forEach(i => { const m = el('b'); m.style.left = (th[i] / max * 100) + '%'; m.title = ['Könnyű', 'Közepes', 'Nehéz', 'Halálos'][i] + ' küszöb: ' + th[i]; bar.appendChild(m); });
    diffBody.appendChild(bar);
    diffBody.appendChild(el('p', 'hint', `Küszöbök (${size} fő, ${level}. szint): könnyű ${th[0]} · közepes ${th[1]} · nehéz ${th[2]} · halálos ${th[3]} XP. Alap XP: ${baseXp}.`));
  }

  function refresh() { renderPassives(); renderParty(); renderDifficulty(); }
  document.addEventListener('feli:sync', refresh);
  document.addEventListener('feli:cr-changed', renderDifficulty);
  refresh();
})();
