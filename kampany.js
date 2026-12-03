'use strict';
// Kampány-eszközök a VTT-ben (2026-12-01):
//   ⏳ Visszaszámláló órák (szegmentált körök; a láthatók a játékos nézet bal alsó sarkában)
//   💰 Partikincstár a játékos nézeten (a meglévő Csapat-készlet pénze és tárgyai, ha meg van osztva)
//   🛡 Mesélői paraván (lebegő ablak: szabály-emlékeztetők és jegyzet; billentyű: G)
//   📜 Ülésnapló (a session eleje óta: dobások, harc, kincstár, órák → másolás / wiki / Discord)
//   ⚔ Kijelöltekből csapat (a kijelölt tokenekből Encounter, amit később egy kattintással újra lerakhatsz)
//   🎭 Hangulat-jelenetek (zene + hangulat-szűrő + részecskék + villámlás egy gombnyomásra)
// Az adatok a kampány állapotában vannak: state.clocks, state.party.shared, state.gmScreen, state.sessionLog, state.moodScenes.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const S = () => A.getState();
  const isGm = () => S().role === 'gm';
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, fn, cls = 'ghost', title = '') => { const b = el('button', cls, text); b.type = 'button'; if (title) b.title = title; b.addEventListener('click', fn); return b; };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const notesPanel = document.querySelector('.session-notes-panel');

  // ═══ ⏳ Visszaszámláló órák ═════════════════════════════════════
  const CLOCK_COLORS = ['#c6a15b', '#c9524d', '#5fa883', '#6b9fd1', '#a57ad6', '#d9803f'];
  function clocks() { const s = S(); if (!Array.isArray(s.clocks)) s.clocks = []; return s.clocks; }
  // SVG kör szegmensekkel; onSeg(i): kattintás az i. szegmensre (a GM-nél)
  function clockSvg(c, size, onSeg) {
    const NS = 'http://www.w3.org/2000/svg', r = size / 2 - 3, cx = size / 2, n = Math.max(2, c.size);
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${size} ${size}`); svg.setAttribute('width', size); svg.setAttribute('height', size); svg.classList.add('clock-svg');
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2, a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2;
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', `M${cx} ${cx}L${cx + r * Math.cos(a0)} ${cx + r * Math.sin(a0)}A${r} ${r} 0 0 1 ${cx + r * Math.cos(a1)} ${cx + r * Math.sin(a1)}Z`);
      p.setAttribute('fill', i < c.filled ? (c.color || CLOCK_COLORS[0]) : 'rgba(0,0,0,.35)');
      p.setAttribute('stroke', 'rgba(236,226,207,.75)'); p.setAttribute('stroke-width', '1.5');
      if (onSeg) { p.style.cursor = 'pointer'; p.addEventListener('click', () => onSeg(i)); }
      svg.appendChild(p);
    }
    return svg;
  }
  const clockBox = el('details', 'fog-style-box clock-box');
  clockBox.innerHTML = '<summary>⏳ Visszaszámláló órák</summary>';
  const clockBody = el('div', 'clock-body'); clockBox.appendChild(clockBody);
  function setFilled(c, v) {
    const before = c.filled;
    c.filled = Math.max(0, Math.min(c.size, v));
    if (c.filled === c.size && before < c.size) A.addChat('system', 'Óra', `⏳ Betelt: ${c.name}!`, { gmOnly: !c.visible });
    A.save(); renderClocks(); A.syncUi && A.syncUi();
  }
  function renderClocks() {
    if (!isGm()) { clockBox.classList.add('hidden'); return; }
    clockBox.classList.remove('hidden');
    if (clockBody.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    clockBody.innerHTML = '';
    const list = clocks();
    if (!list.length) clockBody.appendChild(el('p', 'hint', 'Pl. „A rituálé befejeződik” 6 szegmenssel. Kattints egy szegmensre a kitöltéshez; a 👁 jelölésű órák a játékos nézeten is látszanak.'));
    list.forEach(c => {
      const row = el('div', 'clock-row');
      row.appendChild(clockSvg(c, 46, i => setFilled(c, c.filled === i + 1 ? i : i + 1)));
      const mid = el('div', 'clock-mid');
      const name = document.createElement('input'); name.type = 'text'; name.value = c.name; name.title = 'Az óra neve';
      name.addEventListener('input', () => { c.name = name.value; A.save(); });
      mid.append(name, el('small', 'hint', `${c.filled} / ${c.size}`));
      const acts = el('div', 'clock-acts');
      acts.append(
        btn('−', () => setFilled(c, c.filled - 1), 'ghost', 'Egy szegmens vissza'),
        btn('+', () => setFilled(c, c.filled + 1), 'ghost', 'Egy szegmens előre'),
        btn(c.visible ? '👁' : '🙈', () => { c.visible = !c.visible; A.save(); renderClocks(); A.syncUi && A.syncUi(); }, 'ghost', c.visible ? 'Látják a játékosok (kattints az elrejtéshez)' : 'Csak te látod (kattints, hogy a játékosok is lássák)'),
        btn('✕', () => { if (!confirm(`Törlöd: ${c.name}?`)) return; A.pushHistory('Óra törlése'); S().clocks = clocks().filter(x => x.id !== c.id); A.save(); renderClocks(); A.syncUi && A.syncUi(); }, 'ghost danger', 'Törlés'));
      row.append(mid, acts); clockBody.appendChild(row);
    });
    const add = el('div', 'row gap clock-add');
    const nm = document.createElement('input'); nm.type = 'text'; nm.placeholder = 'Új óra neve';
    const sz = document.createElement('select'); [4, 6, 8, 10, 12].forEach(n => { const o = el('option', '', `${n} szegmens`); o.value = n; if (n === 6) o.selected = true; sz.appendChild(o); });
    add.append(nm, sz, btn('+ Óra', () => {
      A.pushHistory('Új óra');
      clocks().push({ id: A.uid(), name: nm.value.trim() || 'Új óra', size: Number(sz.value), filled: 0, visible: true, color: CLOCK_COLORS[clocks().length % CLOCK_COLORS.length] });
      A.save(); renderClocks(); A.syncUi && A.syncUi();
    }, 'primary'));
    clockBody.appendChild(add);
  }

  // ═══ ⚜ Frakciók és hírnév ══════════════════════════════════════
  // state.factions: [{ id, name, icon, color, rep (−3…+3), note, visible, log: [{ t, from, to }] }]
  const TIERS = { '-3': ['Gyűlöl', '#b8433d'], '-2': ['Ellenséges', '#c9654d'], '-1': ['Barátságtalan', '#c99a4d'], 0: ['Semleges', '#9a8f7c'], 1: ['Barátságos', '#8fb86a'], 2: ['Szövetséges', '#5fa883'], 3: ['Rajong értetek', '#5fb0c9'] };
  const tier = r => TIERS[Math.max(-3, Math.min(3, Number(r) || 0))];
  const FACTION_ICONS = ['⚜', '⚔', '🛡', '👑', '🗝', '📚', '🕯', '🐉', '🌿', '⚙', '💀', '🪙'];
  function factions() { const s = S(); if (!Array.isArray(s.factions)) s.factions = []; return s.factions; }
  function setRep(f, v) {
    const to = Math.max(-3, Math.min(3, v)), from = Number(f.rep) || 0;
    if (to === from) return;
    f.rep = to;
    if (!Array.isArray(f.log)) f.log = [];
    f.log.unshift({ t: Date.now(), from, to }); f.log.length = Math.min(f.log.length, 40);
    A.addChat('system', 'Hírnév', `${f.icon || '⚜'} ${f.name}: ${tier(from)[0]} → ${tier(to)[0]} ${to > from ? '▲' : '▼'}`, { gmOnly: !f.visible });
    A.save(); renderFactions(); A.syncUi && A.syncUi();
  }
  const facBox = el('details', 'fog-style-box faction-box');
  facBox.innerHTML = '<summary>⚜ Frakciók és hírnév</summary>';
  const facBody = el('div', 'faction-body'); facBox.appendChild(facBody);
  const facOpen = new Set();   // melyik frakció jegyzete van nyitva
  function renderFactions() {
    if (!isGm()) { facBox.classList.add('hidden'); return; }
    facBox.classList.remove('hidden');
    if (facBody.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    facBody.innerHTML = '';
    const list = factions();
    if (!list.length) facBody.appendChild(el('p', 'hint', 'Céhek, házak, szekták… Mindegyiknél a −/+ vagy a sáv állítja, mennyire kedveli a csapatot. A 👁 jelölésűek a játékos nézeten is látszanak.'));
    list.forEach(f => {
      const row = el('div', 'faction-row');
      const top = el('div', 'faction-top');
      const ic = btn(f.icon || '⚜', () => { f.icon = FACTION_ICONS[(FACTION_ICONS.indexOf(f.icon) + 1) % FACTION_ICONS.length]; A.save(); renderFactions(); A.syncUi && A.syncUi(); }, 'ghost faction-ic', 'Ikon váltása');
      const name = document.createElement('input'); name.type = 'text'; name.value = f.name; name.title = 'A frakció neve';
      name.addEventListener('input', () => { f.name = name.value; A.save(); });
      name.addEventListener('change', () => A.syncUi && A.syncUi());
      const [tn, tc] = tier(f.rep);
      const lab = el('span', 'faction-tier', tn); lab.style.color = tc;
      top.append(ic, name, lab);
      const bar = el('div', 'faction-bar');
      for (let v = -3; v <= 3; v++) {
        const pip = el('button', 'faction-pip' + (v === 0 ? ' zero' : ''));
        pip.type = 'button'; pip.title = tier(v)[0];
        const on = (f.rep || 0) === 0 ? v === 0 : (f.rep > 0 ? v > 0 && v <= f.rep : v < 0 && v >= f.rep);
        if (on) pip.style.setProperty('--pc', tier(f.rep)[1]);
        pip.addEventListener('click', () => setRep(f, v));
        bar.appendChild(pip);
      }
      const acts = el('div', 'faction-acts');
      acts.append(
        btn('−', () => setRep(f, (f.rep || 0) - 1), 'ghost', 'Romlik a viszony'),
        btn('+', () => setRep(f, (f.rep || 0) + 1), 'ghost', 'Javul a viszony'),
        btn('📝', () => { facOpen.has(f.id) ? facOpen.delete(f.id) : facOpen.add(f.id); renderFactions(); }, 'ghost', 'Jegyzet és a változások'),
        btn(f.visible ? '👁' : '🙈', () => { f.visible = !f.visible; A.save(); renderFactions(); A.syncUi && A.syncUi(); }, 'ghost', f.visible ? 'Látják a játékosok (kattints az elrejtéshez)' : 'Csak te látod (kattints, hogy a játékosok is lássák)'),
        btn('✕', () => { if (!confirm(`Törlöd: ${f.name}?`)) return; A.pushHistory('Frakció törlése'); S().factions = factions().filter(x => x.id !== f.id); A.save(); renderFactions(); A.syncUi && A.syncUi(); }, 'ghost danger', 'Törlés'));
      const mid = el('div', 'faction-mid'); mid.append(bar, acts);
      row.append(top, mid);
      if (facOpen.has(f.id)) {
        const note = document.createElement('textarea'); note.rows = 3; note.placeholder = 'Kik ők, mit akarnak, ki a kapcsolattartó…'; note.value = f.note || '';
        note.addEventListener('input', () => { f.note = note.value; A.save(); });
        row.appendChild(note);
        const lg = (f.log || []).slice(0, 8);
        if (lg.length) {
          const ul = el('ul', 'faction-log');
          lg.forEach(x => ul.appendChild(el('li', '', `${new Date(x.t).toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' })}: ${tier(x.from)[0]} → ${tier(x.to)[0]}`)));
          row.appendChild(ul);
        }
      }
      row.style.setProperty('--fc', tc);
      facBody.appendChild(row);
    });
    const add = el('div', 'row gap clock-add');
    const nm = document.createElement('input'); nm.type = 'text'; nm.placeholder = 'Új frakció neve (pl. Őrzők)';
    const doAdd = () => {
      A.pushHistory('Új frakció');
      factions().push({ id: A.uid(), name: nm.value.trim() || 'Új frakció', icon: FACTION_ICONS[factions().length % FACTION_ICONS.length], rep: 0, note: '', visible: false, log: [] });
      A.save(); renderFactions(); A.syncUi && A.syncUi();
    };
    nm.addEventListener('keydown', e => { if (e.key === 'Enter') doAdd(); });
    add.append(nm, btn('+ Frakció', doAdd, 'primary'));
    facBody.appendChild(add);
  }

  // ═══ Játékos nézet: órák és kincstár (bal alsó sarok) ═══════════
  let playerBox = null;
  function renderPlayerBox() {
    if (!A.isPlayerWindow()) return;
    if (!playerBox) { playerBox = el('div', 'pv-campaign-box'); document.body.appendChild(playerBox); }
    const s = S(), list = (s.clocks || []).filter(c => c && c.visible), party = s.party && s.party.shared ? s.party : null;
    playerBox.innerHTML = '';
    list.forEach(c => {
      const item = el('div', 'pv-clock');
      item.appendChild(clockSvg(c, 54, null));
      item.appendChild(el('span', 'pv-clock-name', c.name));
      playerBox.appendChild(item);
    });
    const facs = (s.factions || []).filter(f => f && f.visible);
    if (facs.length) {
      const fb = el('div', 'pv-treasury pv-factions');
      fb.appendChild(el('b', '', '⚜ Hírnév'));
      facs.forEach(f => { const [tn, tc] = tier(f.rep); const r = el('div', 'pv-faction'); r.innerHTML = `${esc(f.icon || '⚜')} ${esc(f.name)}: <span style="color:${tc}">${tn}</span>`; fb.appendChild(r); });
      playerBox.appendChild(fb);
    }
    if (party) {
      const t = el('div', 'pv-treasury');
      t.appendChild(el('b', '', '💰 Partikincstár'));
      const coins = party.coins || {};
      const cl = ['pp', 'gp', 'ep', 'sp', 'cp'].filter(k => Number(coins[k])).map(k => `${coins[k]} ${k}`).join(' · ');
      t.appendChild(el('div', 'pv-coins', cl || 'üres'));
      const items = (party.items || []).filter(it => it && it.name && Number(it.qty) !== 0);
      if (items.length) t.appendChild(el('div', 'pv-items', items.map(it => `${it.name}${Number(it.qty) > 1 ? ' ×' + it.qty : ''}`).join(', ')));
      playerBox.appendChild(t);
    }
    playerBox.classList.toggle('show', list.length > 0 || !!party || facs.length > 0);
  }

  // ═══ 💰 Partikincstár megosztása (a Csapat-készlet mellé) ═══════
  const shareRow = el('label', 'party-share hint');
  const shareBox = document.createElement('input'); shareBox.type = 'checkbox';
  shareRow.append(shareBox, document.createTextNode(' 👁 Partikincstár a játékos nézeten (pénz és közös tárgyak)'));
  shareBox.addEventListener('change', () => { const s = S(); if (!s.party || typeof s.party !== 'object') s.party = {}; s.party.shared = shareBox.checked; A.save(); A.syncUi && A.syncUi(); });
  function renderShare() {
    const box = document.querySelector('.party-box');
    if (!box || !isGm()) { shareRow.remove(); return; }
    if (!box.contains(shareRow)) box.querySelector('summary')?.after(shareRow);
    shareBox.checked = !!(S().party && S().party.shared);
  }

  // ═══ 🛡 Mesélői paraván ═════════════════════════════════════════
  const RULES = [
    ['Nehézségi szintek (DC)', ['Nagyon könnyű 5 · Könnyű 10 · Közepes 15 · Nehéz 20 · Nagyon nehéz 25 · Szinte lehetetlen 30']],
    ['Fedezék', ['Félfedezék: +2 AC és DEX mentő', 'Háromnegyedes fedezék: +5 AC és DEX mentő', 'Teljes fedezék: nem célozható közvetlenül']],
    ['Állapotok (röviden)', [
      'Elvakult: nem lát; a támadásai hátrányosak, ellene előnyös', 'Megbénult / Kábult: nem cselekszik; ellene előny, közelről minden találat kritikus (bénultnál)',
      'Lefogott: sebessége 0', 'Földön fekvő: csak kúszhat; közelről ellene előny, távolról hátrány', 'Megrémült: hátrány, amíg látja a forrást; nem mehet közelebb hozzá',
      'Mérgezett: hátrány támadásra és képességpróbára', 'Láthatatlan: a támadásai előnyösek, ellene hátrány', 'Megbűvölt: nem támadhatja a bűvölőt',
      'Kimerültség: 1 hátrány próbákra · 2 fél sebesség · 3 hátrány támadásra és mentőkre · 4 fél max HP · 5 sebesség 0 · 6 halál']],
    ['Utazás', ['Gyors tempó: ~48 km/nap (−5 passzív Észlelés)', 'Normál tempó: ~38 km/nap', 'Lassú tempó: ~29 km/nap (lopakodhat)', 'Erőltetett menet: 8 óra után óránként KON mentő, különben kimerültség']],
    ['Látás és fény', ['Gyenge fény: hátrány a látáson alapuló Észlelésre', 'Sötétség: gyakorlatilag vak', 'Sötétlátás: sötétben gyenge fényként lát (színek nélkül)']],
    ['Pihenés', ['Rövid pihenő: 1 óra, életkockák elkölthetők', 'Hosszú pihenő: 8 óra, teljes HP, az életkockák fele vissza, 1 kimerültség le']],
    ['Gyors improvizáció', ['Ismeretlen ár? Kocsmai étel 1 sp, szállás 5 sp – 2 gp, ló 75 gp', 'Ha bizonytalan vagy: dobj d20-at – 10+ igen, 15+ igen és még valami jó']]
  ];
  let screenWin = null;
  function gmScreen() { const s = S(); if (!s.gmScreen || typeof s.gmScreen !== 'object') s.gmScreen = { notes: '' }; return s.gmScreen; }
  function toggleScreen() {
    if (screenWin) { screenWin.remove(); screenWin = null; return; }
    const w = el('div', 'gm-screen'); w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', 'Mesélői paraván');
    const head = el('div', 'gm-screen-head');
    head.append(el('b', '', '🛡 Mesélői paraván'), btn('✕', toggleScreen, 'ghost', 'Bezárás (G vagy Esc)'));
    const tabs = el('div', 'gm-screen-tabs'), body = el('div', 'gm-screen-body');
    const show = k => {
      tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === k));
      body.innerHTML = '';
      if (k === 'rules') RULES.forEach(([t, lines]) => { const sec = el('section'); sec.appendChild(el('h4', '', t)); lines.forEach(l => sec.appendChild(el('p', '', l))); body.appendChild(sec); });
      else {
        const ta = document.createElement('textarea'); ta.value = gmScreen().notes || ''; ta.placeholder = 'Jegyzet a sessionhöz: nevek, titkok, mi jön ezután… (kampányonként mentődik)';
        ta.addEventListener('input', () => { gmScreen().notes = ta.value; A.save(); });
        body.appendChild(ta); setTimeout(() => ta.focus(), 30);
      }
    };
    [['rules', '📏 Szabályok'], ['notes', '📝 Jegyzet']].forEach(([k, t]) => { const b = btn(t, () => show(k)); b.dataset.k = k; tabs.appendChild(b); });
    w.append(head, tabs, body);
    // húzható a fejlécénél
    let drag = null;
    head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; const r = w.getBoundingClientRect(); drag = { dx: e.clientX - r.left, dy: e.clientY - r.top }; head.setPointerCapture(e.pointerId); });
    head.addEventListener('pointermove', e => { if (!drag) return; w.style.left = Math.max(0, e.clientX - drag.dx) + 'px'; w.style.top = Math.max(0, e.clientY - drag.dy) + 'px'; w.style.right = 'auto'; });
    head.addEventListener('pointerup', () => { drag = null; });
    document.body.appendChild(w); screenWin = w; show('rules');
  }
  document.addEventListener('keydown', e => {
    if (A.isPlayerWindow() || !isGm() || document.body.classList.contains('hub-open') || document.body.classList.contains('relmap-open')) return;
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
    if (e.key === 'Escape' && screenWin && !typing) { toggleScreen(); return; }
    if (!typing && !e.ctrlKey && !e.altKey && !e.metaKey && (e.key === 'g' || e.key === 'G')) { e.preventDefault(); toggleScreen(); }
  });

  // ═══ 📜 Ülésnapló ═══════════════════════════════════════════════
  function sessionLog() {
    const s = S();
    if (!s.sessionLog || typeof s.sessionLog !== 'object') s.sessionLog = { start: 0 };
    if (!Array.isArray(s.sessionLog.history)) s.sessionLog.history = [];
    return s.sessionLog;
  }
  // ── 🗓 Session-idővonal: minden lezárt session egy bejegyzés ──
  // { id, start, end, title, summary (az ülésnapló szövege), recap („Az előző részben…” szöveg) }
  const history = () => sessionLog().history;
  const fmtDay = t => new Date(t).toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' });
  const noteOf = text => { const m = /(?:^|\n)# Jegyzet\n([\s\S]*?)(?:\n# |$)/.exec(text || ''); const t = m ? m[1].trim() : ''; return t && !/^\(Írd ide/.test(t) ? t : ''; };
  // az épp futó session bejegyzése (mentéskor / lezáráskor jön létre)
  function currentEntry(create) {
    const lg = sessionLog();
    if (!lg.start) return null;
    let e = lg.history.find(x => x.start === lg.start);
    if (!e && create) { e = { id: A.uid(), start: lg.start, end: 0, title: '', summary: '', recap: '' }; lg.history.push(e); }
    return e;
  }
  // a futó session lezárása: az ülésnapló bekerül az idővonalra (ha még nincs elmentve, az automatikus összefoglaló)
  function closeSession() {
    const lg = sessionLog();
    if (!lg.start) return null;
    const e = currentEntry(true);
    if (!e.summary) e.summary = buildSummary();
    e.end = e.end || Date.now();
    return e;
  }
  // új session: az előző lezárul, és (ha van mit) feljön az „Az előző részben…”
  function startSession() {
    const prev = closeSession();
    sessionLog().start = Date.now();
    A.save(); renderLogBox();
    A.setStatus('Session indul: innentől számol az ülésnapló.');
    if (prev || history().length) setTimeout(() => showRecap(), 150);
  }
  // „Az előző részben…”: a legutóbbi lezárt session rövid összefoglalója; szerkeszthető, és egy gombbal a játékosok elé kerül
  function lastClosed() { const st = sessionLog().start; return history().filter(e => e.start !== st).sort((a, b) => b.start - a.start)[0] || null; }
  function autoRecap(e) {
    const note = noteOf(e.summary);
    if (note) return note;
    const ev = /(?:^|\n)# Események\n([\s\S]*?)(?:\n# |$)/.exec(e.summary || '');
    const cl = /(?:^|\n)# Órák\n([\s\S]*?)(?:\n# |$)/.exec(e.summary || '');
    const parts = [];
    if (ev) parts.push(ev[1].trim());
    if (cl) parts.push(cl[1].trim());
    return parts.join('\n');
  }
  function showRecap(entry) {
    const e = entry || lastClosed();
    const ov = el('div', 'kampany-modal');
    const box = el('div', 'kampany-modal-box recap-box');
    box.appendChild(el('h3', '', '📖 Az előző részben…'));
    if (!e) {
      box.appendChild(el('p', 'hint', 'Még nincs lezárt session. A „Session indul” gomb a következő alkalommal lezárja ezt, és akkor itt lesz az összefoglalója.'));
      box.appendChild(btn('Bezárás', () => ov.remove(), 'primary'));
    } else {
      const n = history().slice().sort((a, b) => a.start - b.start).indexOf(e) + 1;
      box.appendChild(el('p', 'hint', `${n}. session${e.title ? ` – ${e.title}` : ''} · ${fmtDay(e.start)}. Írj ide pár mondatot (vagy hagyd, ahogy van); a „Felolvasom” a csetbe teszi a játékosoknak.`));
      const ta = document.createElement('textarea'); ta.className = 'recap-text';
      ta.value = e.recap || autoRecap(e);
      ta.placeholder = 'Pl. A csapat átjutott a Papírkerten, Minty összeveszett a Könyvtárossal, és valaki ellopta a kék kulcsot…';
      box.appendChild(ta);
      const keep = () => { e.recap = ta.value.trim(); A.save(); };
      const acts = el('div', 'row gap kampany-acts');
      acts.append(...[
        btn('📣 Felolvasom a játékosoknak', () => {
          keep();
          if (!e.recap) { A.setStatus('Előbb írj valamit az összefoglalóba.'); return; }
          A.addChat('system', 'Az előző részben…', `📖 Az előző részben…\n${e.recap}`);
          if (window.FeliDiscord && window.FeliDiscord.configured && window.FeliDiscord.configured() && confirm('Discordra is elküldjem?')) {
            window.FeliDiscord.send({ embeds: [{ title: '📖 Az előző részben…', description: e.recap.slice(0, 3800), color: 0xc6a15b }] });
          }
          A.setStatus('Az előző rész összefoglalója a csetben.'); ov.remove();
        }, 'primary', 'A csetbe kerül (mindenki látja), a játékos nézeten is'),
        btn('💾 Mentés', () => { keep(); A.setStatus('Elmentve az idővonalra.'); ov.remove(); }, 'ghost'),
        btn('🗓 Idővonal', () => { keep(); ov.remove(); showTimeline(); }, 'ghost'),
        btn('Bezárás', () => { keep(); ov.remove(); }, 'ghost')]);
      box.appendChild(acts);
    }
    ov.appendChild(box); ov.addEventListener('click', ev => { if (ev.target === ov) ov.remove(); });
    document.body.appendChild(ov);
    setTimeout(() => box.querySelector('textarea')?.focus(), 30);
  }
  // 🗓 Az idővonal ablak: minden session időrendben, a legújabb felül; kinyitva az ülésnapló, címe szerkeszthető
  function showTimeline() {
    const ov = el('div', 'kampany-modal');
    const box = el('div', 'kampany-modal-box timeline-box');
    box.appendChild(el('h3', '', '🗓 Session-idővonal'));
    const list = el('div', 'timeline-list');
    box.appendChild(list);
    const render = () => {
      list.innerHTML = '';
      const all = history().slice().sort((a, b) => a.start - b.start);
      const st = sessionLog().start;
      if (!all.length && !st) { list.appendChild(el('p', 'hint', 'Még nincs egy session sem. Nyomd meg a session elején a „▶ Session indul” gombot – a következő indításkor az előző ide kerül.')); return; }
      if (st && !all.find(e => e.start === st)) {
        const li = el('div', 'tl-item tl-now');
        li.innerHTML = `<div class="tl-dot"></div><div class="tl-main"><div class="tl-head"><b>${all.length + 1}. session – most megy</b><small>${esc(fmtDay(st))} óta</small></div></div>`;
        list.appendChild(li);
      }
      all.slice().reverse().forEach(e => {
        const n = all.indexOf(e) + 1, live = e.start === st;
        const li = el('details', 'tl-item' + (live ? ' tl-now' : ''));
        const mins = e.end ? Math.max(1, Math.round((e.end - e.start) / 60000)) : 0;
        const sum = el('summary', '');
        sum.innerHTML = `<div class="tl-dot"></div><div class="tl-main"><div class="tl-head"><b>${n}. session${e.title ? ` – ${esc(e.title)}` : ''}${live ? ' (most megy)' : ''}</b><small>${esc(fmtDay(e.start))}${mins ? ` · ${mins >= 60 ? `${Math.floor(mins / 60)} ó ${mins % 60} p` : `${mins} perc`}` : ''}</small></div>${e.recap || noteOf(e.summary) ? `<p class="tl-recap">${esc((e.recap || noteOf(e.summary)).slice(0, 220))}</p>` : ''}</div>`;
        li.appendChild(sum);
        const body = el('div', 'tl-body');
        const title = document.createElement('input'); title.type = 'text'; title.placeholder = 'Cím (pl. „A Papírkert titka”)'; title.value = e.title || '';
        title.addEventListener('change', () => { e.title = title.value.trim(); A.save(); render(); });
        const ta = document.createElement('textarea'); ta.value = e.summary || ''; ta.rows = 10;
        ta.addEventListener('change', () => { e.summary = ta.value; A.save(); });
        const acts = el('div', 'row gap');
        acts.append(
          btn('📖 Az előző részben…', () => { ov.remove(); showRecap(e); }, 'ghost', 'Ennek a sessionnek a rövid összefoglalója'),
          btn('📖 A Világ-wikibe', () => {
            const t = `${n}. session${e.title ? ` – ${e.title}` : ''} (${new Date(e.start).toLocaleDateString('hu-HU')})`;
            const b = (e.recap ? `# Az előző részben\n${e.recap}\n\n` : '') + (e.summary || '').split('\n').slice(1).join('\n').trim();
            if (window.FeliTools) { window.FeliTools.open('wiki'); window.FeliTools.send('wiki', { type: 'feli-wiki-open', title: t, cat: 'event', body: b }); }
            ov.remove();
          }, 'ghost'),
          btn('🗑 Törlés', () => {
            if (!confirm(`Törlöd a(z) ${n}. session bejegyzését az idővonalról?`)) return;
            const h = history(); h.splice(h.indexOf(e), 1); A.save(); render();
          }, 'ghost danger'));
        body.append(title, ta, acts);
        li.appendChild(body);
        list.appendChild(li);
      });
    };
    render();
    const acts = el('div', 'row gap kampany-acts');
    acts.append(btn('Bezárás', () => ov.remove(), 'primary'));
    box.appendChild(acts);
    ov.appendChild(box); ov.addEventListener('click', ev => { if (ev.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }
  function buildSummary() {
    const s = S(), start = sessionLog().start || 0, now = Date.now();
    const d = new Date(start || now), date = d.toLocaleDateString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric' });
    const chat = (s.chat || []).filter(m => (m.time || 0) >= start);
    const rolls = chat.filter(m => m.type === 'roll');
    const byWho = {};
    rolls.forEach(m => { const w = m.who || '?'; byWho[w] = (byWho[w] || 0) + 1; });
    const crit = rolls.filter(m => /krit|nat(?:ural)?\s*20|\b20\b.*✨/i.test(m.text || '')).length;
    const combat = (s.combatLog || []).filter(e => (e.time || 0) >= start);
    const dmg = {}, heal = {};
    combat.forEach(e => { const k = e.source || '(ismeretlen)'; if (e.mode === 'heal') heal[k] = (heal[k] || 0) + e.amount; else dmg[k] = (dmg[k] || 0) + e.amount; });
    const top = obj => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const party = s.party && Array.isArray(s.party.log) ? s.party.log.filter(e => e.t >= start) : [];
    const lines = [`# Ülésnapló – ${date}`];
    if (start) lines.push(`Kezdés: ${d.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' })} · időtartam: ${Math.max(1, Math.round((now - start) / 60000))} perc`);
    lines.push('', '# Dobások', rolls.length ? `- Összesen: **${rolls.length}** dobás${crit ? `, ebből ${crit} kritikusnak tűnő` : ''}` : '- Nem volt dobás.');
    top(byWho).forEach(([w, n]) => lines.push(`- ${w}: ${n}`));
    if (combat.length) {
      lines.push('', '# Harc', `- ${combat.length} sebzés / gyógyítás bejegyzés`);
      top(dmg).forEach(([w, n]) => lines.push(`- 🗡 ${w}: ${n} sebzés`));
      top(heal).forEach(([w, n]) => lines.push(`- 💚 ${w}: ${n} gyógyítás`));
    }
    const cl = (s.clocks || []).filter(c => c.filled > 0);
    if (cl.length) { lines.push('', '# Órák'); cl.forEach(c => lines.push(`- ${c.name}: ${c.filled}/${c.size}${c.filled === c.size ? ' (betelt)' : ''}`)); }
    if (party.length) { lines.push('', '# Kincstár'); party.slice(0, 15).reverse().forEach(e => lines.push(`- ${e.text}`)); }
    const facCh = (s.factions || []).map(f => { const ch = (f.log || []).filter(x => x.t >= start); return ch.length ? [f, ch[ch.length - 1].from, ch[0].to] : null; }).filter(Boolean);
    if (facCh.length) { lines.push('', '# Hírnév'); facCh.forEach(([f, a, b]) => lines.push(`- ${f.icon || '⚜'} ${f.name}: ${tier(a)[0]} → ${tier(b)[0]}`)); }
    const sys = chat.filter(m => m.type === 'system' && !m.gmOnly && /handout|jelenet|📜|🎬/i.test(m.text || '')).slice(-10);
    if (sys.length) { lines.push('', '# Események'); sys.forEach(m => lines.push(`- ${String(m.text).replace(/\n/g, ' ').slice(0, 160)}`)); }
    lines.push('', '# Jegyzet', '(Írd ide, mi történt a sessionön.)');
    return lines.join('\n');
  }
  function showSummary() {
    const text = buildSummary();
    const ov = el('div', 'kampany-modal');
    const box = el('div', 'kampany-modal-box');
    box.appendChild(el('h3', '', '📜 Ülésnapló'));
    const ta = document.createElement('textarea'); ta.value = text; box.appendChild(ta);
    const acts = el('div', 'row gap kampany-acts');
    acts.append(...[
      btn('📋 Másolás', async () => { try { await navigator.clipboard.writeText(ta.value); A.setStatus('Ülésnapló a vágólapon.'); } catch (e) { ta.select(); document.execCommand('copy'); } }),
      btn('📖 A Világ-wikibe', () => {
        const title = (ta.value.split('\n')[0] || 'Ülésnapló').replace(/^#\s*/, '').slice(0, 120);
        const body = ta.value.split('\n').slice(1).join('\n').trim();
        if (window.FeliTools) { window.FeliTools.open('wiki'); window.FeliTools.send('wiki', { type: 'feli-wiki-open', title, cat: 'event', body }); }
        ov.remove();
      }, 'ghost', 'Új „Esemény” oldal a wikiben ezzel a szöveggel (ha már van ilyen című, azt nyitja meg)'),
      window.FeliDiscord && window.FeliDiscord.configured && window.FeliDiscord.configured()
        ? btn('📣 Discordra', () => { window.FeliDiscord.send({ embeds: [{ title: '📜 Ülésnapló', description: ta.value.replace(/^# /gm, '**').slice(0, 3800), color: 0xc6a15b }] }); A.setStatus('Ülésnapló elküldve a Discordra.'); })
        : null,
      sessionLog().start ? btn('💾 Az idővonalra', () => {
        const e = currentEntry(true); e.summary = ta.value; e.end = Date.now(); A.save();
        A.setStatus('Az ülésnapló elmentve a session-idővonalra.');
      }, 'ghost', 'Ez a szöveg kerül a session-idővonalra (később is átírhatod)') : null,
      btn('🔄 Új session kezdése', () => {
        if (sessionLog().start) { const e = currentEntry(true); e.summary = ta.value; }
        ov.remove(); startSession();
      }, 'ghost', 'Ez a session lezárul (az idővonalra kerül), innentől számol a következő ülésnapló'),
      btn('Bezárás', () => ov.remove(), 'primary')].filter(Boolean));
    box.appendChild(acts);
    ov.appendChild(box); ov.addEventListener('click', e => { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }
  const logBox = el('details', 'fog-style-box sessionlog-box');
  logBox.innerHTML = '<summary>📜 Ülésnapló és paraván</summary>';
  const logBody = el('div', 'sessionlog-body'); logBox.appendChild(logBody);
  function renderLogBox() {
    if (!isGm()) { logBox.classList.add('hidden'); return; }
    logBox.classList.remove('hidden');
    logBody.innerHTML = '';
    const st = sessionLog().start;
    logBody.appendChild(el('p', 'hint', st ? `Ez a session ${new Date(st).toLocaleString('hu-HU', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} óta tart.` : 'Nyomd meg a session elején a „Session indul” gombot; a végén az „Ülésnapló” összefoglalja, mi történt.'));
    const row = el('div', 'row gap');
    row.append(
      btn(st ? '🔄 Új session indul' : '▶ Session indul', startSession, 'ghost', st ? 'Ez a session lezárul (az idővonalra kerül), és új indul' : 'Innentől számol az ülésnapló'),
      btn('📜 Ülésnapló', showSummary, 'primary'),
      btn('🛡 Paraván (G)', toggleScreen, 'ghost', 'Mesélői paraván: szabály-emlékeztetők és jegyzet'));
    logBody.appendChild(row);
    const n = history().length;
    const row2 = el('div', 'row gap');
    row2.append(
      btn('📖 Az előző részben…', () => showRecap(), 'ghost', 'Az előző session rövid összefoglalója – egy gombbal a játékosok elé'),
      btn(`🗓 Idővonal${n ? ` (${n})` : ''}`, showTimeline, 'ghost', 'Az eddigi sessionök időrendben, az ülésnaplókkal'));
    logBody.appendChild(row2);
  }

  // ═══ ⚔ Kijelöltekből csapat (Encounter) ═════════════════════════
  function encounterFromSelection() {
    const ids = A.selectedTokenIds ? A.selectedTokenIds() : [];
    const scene = A.activeScene(), sel = scene.tokens.filter(t => ids.includes(t.id) || (!ids.length && t.id === S().selectedTokenId));
    if (!sel.length) { A.setStatus('Előbb jelölj ki tokeneket (Shift + kattintás vagy húzás).'); return; }
    const groups = new Map();
    sel.forEach(t => {
      const base = String(t.name || 'Token').replace(/\s+\d+$/, '');
      if (!groups.has(base)) groups.set(base, { name: base, count: 0, snapshot: { name: base, w: t.w, h: t.h, color: t.color, imageSrc: t.imageSrc || null, hp: t.maxHp ?? t.hp ?? 10, maxHp: t.maxHp ?? 10, statuses: [], notes: t.notes || '' } });
      groups.get(base).count++;
    });
    const name = prompt('A csapat neve (később az Encounter listában egy kattintással újra lerakhatod):', [...groups.keys()].join(' + ').slice(0, 60));
    if (name === null) return;
    A.pushHistory('Csapat mentése');
    const s = S(); if (!Array.isArray(s.encounters)) s.encounters = [];
    s.encounters.push({ id: A.uid(), name: name.trim() || 'Csapat', entries: [...groups.values()].map(g => ({ id: A.uid(), libraryId: null, name: g.name, count: g.count, initiativeBonus: 0, snapshot: g.snapshot })) });
    A.save(); A.syncUi && A.syncUi();
    A.setStatus(`⚔ „${name.trim() || 'Csapat'}” elmentve az Encounterek közé (${sel.length} token).`);
  }
  const encList = document.getElementById('encounterList');
  const encBtn = btn('⚔ Kijelöltekből csapat', encounterFromSelection, 'ghost full', 'A térképen kijelölt tokenekből Encounter: később egy kattintással újra lerakod őket, és a kezdeményezésbe is bekerülnek');
  if (encList) encList.before(encBtn);

  // ═══ 🎭 Hangulat-jelenetek ══════════════════════════════════════
  const MOOD_DEFAULTS = [
    { name: '🍺 Kocsma este', mood: 'ember', intensity: 35, particles: 'dust', density: 30, lightning: false, music: 'Kocsma' },
    { name: '⚔ Csata', mood: 'blood', intensity: 40, particles: 'embers', density: 45, lightning: false, music: 'Csata' },
    { name: '🌧 Viharos éj', mood: 'rain', intensity: 55, particles: 'none', density: 40, lightning: true, music: '' },
    { name: '❄ Csata a hóban', mood: 'snow', intensity: 50, particles: 'none', density: 40, lightning: false, music: 'Csata' },
    { name: '🌙 Holdfényes erdő', mood: 'moon', intensity: 40, particles: 'fireflies', density: 35, lightning: false, music: '' },
    { name: '✨ Varázslat', mood: 'arcane', intensity: 45, particles: 'spores', density: 40, lightning: false, music: '' }
  ];
  function moods() { const s = S(); if (!Array.isArray(s.moodScenes)) s.moodScenes = MOOD_DEFAULTS.map(m => ({ id: A.uid(), ...m })); return s.moodScenes; }
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('feli-zenelejatszo') : null;
  let playerAlive = 0;
  if (bc) bc.addEventListener('message', e => { if (e.data && e.data.type === 'state') playerAlive = Date.now(); });
  function playMusicList(list) {
    if (!bc || !list) return;
    const sendIt = () => bc.postMessage({ type: 'cmd', action: 'playList', value: list });
    if (Date.now() - playerAlive < 5000) { sendIt(); return; }
    if (window.FeliMusic) (window.FeliMusic.ensure || window.FeliMusic.open)();
    let n = 0; const t = setInterval(() => { bc.postMessage({ type: 'hello' }); if (Date.now() - playerAlive < 5000 || ++n > 12) { clearInterval(t); sendIt(); } }, 600);
  }
  function applyMood(m) {
    const sc = A.activeScene();
    A.pushHistory('Hangulat-jelenet');
    sc.mood = { ...(sc.mood || {}), preset: m.mood || 'none', intensity: Number(m.intensity) || 35 };
    sc.particles = { type: m.particles || 'none', density: Number(m.density) || 40 };
    sc.lightning = { ...(sc.lightning || {}), enabled: !!m.lightning, freq: (sc.lightning && sc.lightning.freq) || 50, sound: !(sc.lightning && sc.lightning.sound === false) };
    A.save(); A.syncUi && A.syncUi(); A.render && A.render();
    document.dispatchEvent(new CustomEvent('feli:lightning-config'));
    if (m.music) playMusicList(m.music);
    A.setStatus(`🎭 ${m.name}${m.music ? ` (zene: ${m.music})` : ''}`);
  }
  const moodBox = el('details', 'fog-style-box mood-box');
  moodBox.innerHTML = '<summary>🎭 Hangulat-jelenetek</summary>';
  const moodBody = el('div', 'mood-body'); moodBox.appendChild(moodBody);
  function renderMoods() {
    if (!isGm()) { moodBox.classList.add('hidden'); return; }
    moodBox.classList.remove('hidden');
    moodBody.innerHTML = '';
    moodBody.appendChild(el('p', 'hint', 'Egy kattintás: hangulat-szűrő, részecskék, villámlás és zene a jelenetre. A zene a Zenék mappa azonos nevű almappája (lejátszási lista).'));
    const grid = el('div', 'mood-grid');
    moods().forEach(m => {
      const b = btn(m.name, () => applyMood(m), 'ghost mood-btn', `${m.music ? 'Zene: ' + m.music + ' · ' : ''}Jobb klikk: törlés`);
      b.addEventListener('contextmenu', e => { e.preventDefault(); if (confirm(`Törlöd: ${m.name}?`)) { S().moodScenes = moods().filter(x => x.id !== m.id); A.save(); renderMoods(); } });
      grid.appendChild(b);
    });
    moodBody.appendChild(grid);
    moodBody.appendChild(btn('💾 A mostani jelenet hangulata legyen egy új gomb', () => {
      const sc = A.activeScene();
      const name = prompt('A gomb neve (pl. „🏰 Trónterem”):', ''); if (!name) return;
      const music = prompt('Zene: a Zenék mappa melyik almappája szóljon? (üresen hagyva nem vált zenét)', '') || '';
      moods().push({ id: A.uid(), name: name.trim(), mood: (sc.mood && sc.mood.preset) || 'none', intensity: (sc.mood && sc.mood.intensity) || 35, particles: (sc.particles && sc.particles.type) || 'none', density: (sc.particles && sc.particles.density) || 40, lightning: !!(sc.lightning && sc.lightning.enabled), music: music.trim() });
      A.save(); renderMoods();
    }, 'ghost full'));
  }

  // ═══ Betöltés ══════════════════════════════════════════════════
  if (notesPanel) { notesPanel.appendChild(logBox); notesPanel.appendChild(clockBox); notesPanel.appendChild(facBox); notesPanel.appendChild(moodBox); }
  function renderAll() {
    if (A.isPlayerWindow()) { renderPlayerBox(); return; }
    renderClocks(); renderFactions(); renderShare(); renderLogBox(); renderMoods();
    encBtn.classList.toggle('hidden', !isGm());
  }
  document.addEventListener('feli:sync', renderAll);
  renderAll();
  window.FeliKampany = { toggleScreen, showSummary, showRecap, showTimeline, applyMood, clocks: () => clocks() };
})();
