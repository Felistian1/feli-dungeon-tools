'use strict';
// CAIN rendszer: d6-kockakészlet, talizmánok, a lap szabályai (stressz, sérülés, horog, pátosz, bűn),
// vadászat-követő (Feszültség és Nyomás), Bűn-lap végrehajtási talizmánnal, kategória-referencia.
// A mechanikát a CAIN 1.4 szabálykönyv alapszabályai szerint követi; a hosszú leírásokat nem tartalmazza.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const S = () => A.getMainState();
  const isCain = () => document.body.dataset.system === 'cain';
  const isGm = () => S().role === 'gm' && !A.isPlayerWindow();
  const d6 = () => 1 + Math.floor(Math.random() * 6);
  const d3 = () => Math.ceil(d6() / 2);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, fn, cls = 'ghost') => { const b = mk('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  const SKILLS = A.cainSkills || [];
  const RISK_LABEL = v => (v === 1 ? 'sokkal rosszabb' : v <= 3 ? 'rosszabb' : v <= 5 ? 'a várt' : 'jobb');
  const TENSION_MOVES = ['Segédek küldése (minionok)', 'Lesből támadás az exorcistákra', 'A hatóságok bevonása', 'Valaki elszakítása a csoporttól', 'Nehéz döntés kikényszerítése',
    'A helyzet eszkalálása', 'Ketyegő óra indítása vagy léptetése', 'Domén használata', 'Egy NPC megfenyegetése vagy kicsavarása', 'Új akadály'];
  const PHASES = ['Eligazítás', 'Érkezés', 'Nyomkövetés', 'Nyomozás', 'Felkészülés', 'Pihenés', 'Végrehajtás', 'Kivonás'];
  const SIN_TYPES = ['Ogre', 'Idol', 'Hound', 'Centipede', 'Toad', 'Lord'];

  // ═══ Állapot ═══════════════════════════════════════════════════
  function CS() {
    const s = S();
    if (!s.cain || typeof s.cain !== 'object') s.cain = {};
    const c = s.cain;
    c.talismans = Array.isArray(c.talismans) ? c.talismans : [];
    c.sins = Array.isArray(c.sins) ? c.sins : [];
    c.selectedSinId = c.selectedSinId || '';
    c.hunt = c.hunt && typeof c.hunt === 'object' ? c.hunt : {};
    const h = c.hunt;
    h.active = h.active === true; h.phase = h.phase || ''; h.conflict = h.conflict === true; h.briefing = h.briefing === true;
    h.riskTensionUsed = h.riskTensionUsed === true; h.divineScene = h.divineScene === true;
    return c;
  }
  function chars() {
    return (S().characters || []).map(ch => { ch.cain = A.normalizeCainSheet(ch.cain); ch.cain.hookList = Array.isArray(ch.cain.hookList) ? ch.cain.hookList : []; return ch; });
  }
  const save = () => A.save();
  const say = (text, gmOnly = false) => A.addChat('system', 'CAIN', text, gmOnly ? { gmOnly: true } : {});
  const persist = () => { save(); A.renderCharacters(); A.renderCharacterEditor(); renderAll(); };

  // ═══ Talizmánok ═════════════════════════════════════════════════
  function addTalisman(o) {
    const t = { id: A.uid(), name: o.name || 'Talizmán', size: clamp(Math.round(o.size) || 3, 1, 12), slashes: 0, kind: o.kind || 'task', visible: o.visible !== false };
    CS().talismans.push(t);
    return t;
  }
  const tByKind = k => CS().talismans.find(t => t.kind === k);

  function slash(t, n = 1) {
    const before = t.slashes;
    t.slashes = clamp(t.slashes + n, 0, t.size);
    if (t.kind === 'tension' && t.slashes >= t.size) tensionFilled(t);
    if (t.kind === 'pressure' && t.slashes >= t.size && before < t.size) say('⚠ A Nyomás betelt: a helyzet kicsúszik az irányításból. Nézd meg a Bűn nyomás-leírását.', true);
    return t;
  }
  function tensionFilled(t) {
    t.slashes = 0;
    const p = tByKind('pressure');
    if (p) slash(p, 1);
    const move = TENSION_MOVES[Math.floor(Math.random() * TENSION_MOVES.length)];
    say(`⚠ Feszültség-lépés! A Feszültség betelt (kiürült), a Nyomás +1${p ? ` (${p.slashes}/${p.size})` : ''}. Javasolt lépés: ${move}`, true);
  }

  function boxesEl(t, editable) {
    const wrap = mk('span', 'tal-boxes');
    for (let i = 1; i <= t.size; i++) {
      const b = mk('button', 'tal-box' + (i <= t.slashes ? ' on' : ''));
      b.type = 'button'; b.disabled = !editable;
      b.textContent = i <= t.slashes ? '╱' : '';
      b.addEventListener('click', () => { t.slashes = t.slashes === i ? i - 1 : i; if (t.kind === 'tension' && t.slashes >= t.size) tensionFilled(t); save(); renderAll(); });
      wrap.appendChild(b);
    }
    return wrap;
  }

  function renderTalismans() {
    const root = $('cainTalismanBody'); if (!root) return;
    root.innerHTML = '';
    if (!isGm()) { root.appendChild(mk('p', 'hint', 'A talizmánokat a GM kezeli.')); return; }
    const list = CS().talismans;
    if (!list.length) root.appendChild(mk('p', 'hint', 'Még nincs talizmán. Egy talizmán egy összetettebb feladatot követ: minden siker egy vágás.'));
    list.forEach(t => {
      const row = mk('div', 'tal-row' + (t.kind === 'tension' || t.kind === 'pressure' ? ' special' : ''));
      const name = document.createElement('input'); name.type = 'text'; name.value = t.name; name.maxLength = 40;
      name.addEventListener('input', () => { t.name = name.value; save(); });
      const top = mk('div', 'tal-top'); top.appendChild(name);
      const eye = btn(t.visible !== false ? '👁' : '🚫', () => { t.visible = t.visible === false; save(); renderAll(); }, 'ghost tal-mini');
      eye.title = t.visible !== false ? 'A játékosok látják' : 'Csak a GM látja';
      const del = btn('✕', () => { if (confirm(`Törlöd: ${t.name}?`)) { A.pushHistory('Talizmán törlése'); CS().talismans = CS().talismans.filter(x => x.id !== t.id); save(); renderAll(); } }, 'ghost danger tal-mini');
      top.append(eye, del);
      const mid = mk('div', 'tal-mid');
      mid.appendChild(boxesEl(t, true));
      const ctl = mk('span', 'tal-ctl');
      ctl.append(btn('−', () => { slash(t, -1); save(); renderAll(); }, 'ghost tal-mini'), btn('+ vágás', () => { A.pushHistory('Talizmán vágás'); slash(t, 1); save(); renderAll(); }, 'tal-mini'));
      mid.appendChild(ctl);
      row.append(top, mid);
      list.length && root.appendChild(row);
    });
    const add = mk('div', 'tal-add');
    const nm = document.createElement('input'); nm.type = 'text'; nm.placeholder = 'Új talizmán neve (pl. Rettegett Árnyak)'; nm.maxLength = 40;
    const sz = document.createElement('select');
    [['2', 'egyszerű (2)'], ['4', 'közepes (4)'], ['7', 'komplex (7)'], ['3', '3 szegmens'], ['6', '6 szegmens']].forEach(([v, l]) => { const o = mk('option', '', l); o.value = v; sz.appendChild(o); });
    add.append(nm, sz, btn('+ Talizmán', () => { A.pushHistory('Talizmán'); addTalisman({ name: nm.value.trim() || 'Talizmán', size: Number(sz.value) }); nm.value = ''; save(); renderAll(); }, ''));
    root.appendChild(add);
  }

  // ═══ CAIN-kockadobás ════════════════════════════════════════════
  let lastRoll = null;
  const rollState = { charId: '', skill: 'force', adv: 0, hard: false, risky: false, burst: false, burstPay: 'burst', divine: false, custom: 0 };

  function currentChar() {
    const list = chars();
    return list.find(c => c.id === rollState.charId) || list.find(c => c.id === S().selectedCharacterId) || list[0] || null;
  }
  function skillDice(ch, key) {
    if (!ch) return 0;
    if (key === 'psyche') return ch.cain.psyche;
    if (key === 'custom') return clamp(rollState.custom, 0, 3);
    return clamp(Number(ch.cain.skills[key]) || 0, 0, 3);
  }
  const skillLabel = key => key === 'psyche' ? 'PSYCHE' : key === 'custom' ? 'Egyéni' : (SKILLS.find(([k]) => k === key)?.[1] || key);

  // Egy teljes CAIN-dobás szabály szerint. opts: { skill, adv, hard, risky, burst, divine }
  function computePool(o) {
    const advDice = clamp(Number(o.adv) || 0, 0, 3) + (o.burst ? 1 : 0);
    const advCapped = Math.min(3, advDice);
    const pool = Math.max(0, o.skill + advCapped + (o.divine || 0));
    let dice, raw = null;
    if (pool === 0) { const a = d6(), b = d6(); raw = [a, b]; dice = [Math.min(a, b)]; }
    else dice = Array.from({ length: pool }, d6);
    const thr = o.hard ? 6 : 4;
    return { pool, dice, raw, thr, successes: dice.filter(v => v >= thr).length, risk: o.risky ? d6() : null, advCapped };
  }

  function performRoll(ch, o, label) {
    const c = ch?.cain;
    const notes = [];
    if (c) {
      if (o.burst) {
        if (o.burstPay === 'sin') { const g = d3(); c.sin += g; notes.push(`Burst helyett +${g} Bűn`); }
        else if (c.burst > 0) { c.burst--; notes.push('−1 burst'); }
        else { A.setStatus('Nincs több pszichikus kitörésed (burst). Válaszd a „Bűn” fizetést, vagy dobj nélküle.'); return null; }
      }
      if (o.divine) {
        o.divineDice = c.pathos;
      }
    }
    const divine = o.divine && c ? c.pathos : 0;
    const r = computePool({ ...o, divine });
    if (c && o.divine) { c.pathos = 0; c.divineUsed = true; CS().hunt.divineScene = true; notes.push(`Isteni Gyötrelem: +${divine}D`); }
    if (c && r.successes === 0) { c.pathos = clamp(c.pathos + 1, 0, 3); notes.push('+1 pátosz (sikertelen dobás)'); }
    if (r.risk === 1 && CS().hunt.active && !CS().hunt.riskTensionUsed) {
      CS().hunt.riskTensionUsed = true;
      const t = tByKind('tension'); if (t) { slash(t, 1); notes.push('1-es kockázati kocka: Feszültség +1'); }
    }
    const who = ch ? (ch.name || 'Exorcista') : 'Dobás';
    const parts = [`${who} · ${label}`, `${r.pool}D${o.hard ? ' · NEHÉZ' : ''}${o.risky ? ' · KOCKÁZATOS' : ''}`];
    const diceTxt = r.raw ? `[${r.raw.join(', ')}] → kisebb: ${r.dice[0]}` : `[${r.dice.join(', ')}]`;
    const riskTxt = r.risk != null ? ` · kockázat: ${r.risk} (${RISK_LABEL(r.risk)})` : '';
    const text = `${parts.join(' · ')}: ${diceTxt} → ${r.successes} siker${riskTxt}${notes.length ? '  (' + notes.join('; ') + ')' : ''}`;
    A.addChat('roll', who, text);
    document.dispatchEvent(new CustomEvent('feli:roll', { detail: { who, sides: 6, values: r.dice.slice(), kept: null, mod: 0, total: r.successes, mode: null, hidden: false, cain: { successes: r.successes, thr: r.thr, risk: r.risk, zero: !!r.raw, label, hard: !!o.hard } } }));
    lastRoll = { ...r, label, who, charId: ch ? ch.id : '' };
    save();
    if (c) { A.renderCharacters(); A.renderCharacterEditor(); }
    renderAll();
    return r;
  }

  function renderRoller() {
    const root = $('cainRollBody'); if (!root) return;
    root.innerHTML = '';
    if (!isGm()) { root.appendChild(mk('p', 'hint', 'A dobásokat a GM végzi.')); return; }
    const list = chars();
    const ch = currentChar();
    if (ch) rollState.charId = ch.id;

    const sel = document.createElement('select');
    if (!list.length) { const o = mk('option', '', '— nincs exorcista (használd az egyéni kockaszámot) —'); o.value = ''; sel.appendChild(o); }
    list.forEach(c => { const o = mk('option', '', c.name || 'Exorcista'); o.value = c.id; sel.appendChild(o); });
    sel.value = ch ? ch.id : '';
    sel.addEventListener('change', () => { rollState.charId = sel.value; renderRoller(); });
    root.appendChild(labeled('Exorcista', sel));

    if (ch) {
      const c = ch.cain;
      root.appendChild(mk('div', 'roll-status', `Stressz ${c.stress}/${stressCap(c)} · Sérülés ${c.injuries} · Burst ${c.burst} · Pátosz ${c.pathos}${c.divineUsed ? ' (Gyötrelem elhasználva)' : ''} · Bűn ${c.sin}/${c.sinCap}`));
    }

    const skillSel = document.createElement('select');
    [...SKILLS, ['psyche', 'PSYCHE'], ['custom', 'Egyéni kockaszám']].forEach(([k, l]) => { const o = mk('option', '', l + (k !== 'custom' && ch ? ` (${skillDice(ch, k)}D)` : '')); o.value = k; skillSel.appendChild(o); });
    skillSel.value = rollState.skill;
    skillSel.addEventListener('change', () => { rollState.skill = skillSel.value; renderRoller(); });
    root.appendChild(labeled('Készség', skillSel));
    if (rollState.skill === 'custom') {
      const cn = numInput(rollState.custom, 0, 3, v => { rollState.custom = v; });
      root.appendChild(labeled('Készség-kockák (0–3)', cn));
    }
    root.appendChild(labeled('Előny-kockák (0–3, a Burst is ide számít)', numInput(rollState.adv, 0, 3, v => { rollState.adv = v; })));

    const flags = mk('div', 'roll-flags');
    flags.append(check('Nehéz (csak a 6 sikeres)', rollState.hard, v => { rollState.hard = v; }), check('Kockázatos (kockázati kocka)', rollState.risky, v => { rollState.risky = v; }));
    const burstRow = mk('div', 'roll-burst');
    burstRow.appendChild(check('Burst: +1D', rollState.burst, v => { rollState.burst = v; renderRoller(); }));
    if (rollState.burst) {
      const pay = document.createElement('select');
      [['burst', 'fizetés: Burst'], ['sin', 'fizetés: Bűn (1d3)']].forEach(([v, l]) => { const o = mk('option', '', l); o.value = v; pay.appendChild(o); });
      pay.value = rollState.burstPay; pay.addEventListener('change', () => { rollState.burstPay = pay.value; });
      burstRow.appendChild(pay);
    }
    flags.appendChild(burstRow);
    const groupUsed = CS().hunt.divineScene;
    const canDivine = !!ch && ch.cain.pathos > 0 && !ch.cain.divineUsed && !groupUsed;
    const dv = check(`Isteni Gyötrelem (+${ch ? ch.cain.pathos : 0}D, a plafon fölött is)`, rollState.divine && canDivine, v => { rollState.divine = v; });
    dv.querySelector('input').disabled = !canDivine;
    dv.title = canDivine ? 'A pátoszt elégeted: pátoszonként +1D. Ülésenként egyszer, jelenetenként a csoportban egyszer.' : (groupUsed ? 'Ebben a jelenetben már használta valaki.' : (ch && ch.cain.divineUsed ? 'Ebben az ülésben már használtad.' : 'Nincs pátoszod.'));
    flags.appendChild(dv);
    root.appendChild(flags);

    const rollBtn = btn('🎲 Dobás', () => {
      const o = { skill: skillDice(ch, rollState.skill), adv: rollState.adv, hard: rollState.hard, risky: rollState.risky, burst: rollState.burst, burstPay: rollState.burstPay, divine: rollState.divine && canDivine };
      performRoll(ch, o, skillLabel(rollState.skill));
      rollState.burst = false; rollState.divine = false; rollState.adv = 0; renderRoller();
    }, 'roll-main');
    root.appendChild(rollBtn);
    const quick = mk('div', 'roll-quick');
    quick.append(
      btn('Sorsdobás (d6)', () => fateRoll()), btn('d3', () => { const v = d3(); A.addChat('roll', 'CAIN', `d3: ${v}`); }), btn('Kockázati kocka', () => { const v = d6(); A.addChat('roll', 'CAIN', `Kockázati kocka: ${v} (${RISK_LABEL(v)})`); })
    );
    root.appendChild(quick);

    if (lastRoll) {
      const box = mk('div', 'roll-result');
      box.appendChild(mk('div', 'roll-result-head', `${lastRoll.who} · ${lastRoll.label}: ${lastRoll.successes} siker`));
      box.appendChild(mk('div', 'roll-dice', lastRoll.raw ? `[${lastRoll.raw.join(', ')}] → ${lastRoll.dice[0]}` : lastRoll.dice.map(v => (v >= lastRoll.thr ? `【${v}】` : String(v))).join(' ')));
      if (lastRoll.successes > 0) {
        const tl = CS().talismans.filter(t => t.kind !== 'pressure' && t.kind !== 'tension');
        if (tl.length) {
          const row = mk('div', 'tal-add');
          const ts = document.createElement('select'); tl.forEach(t => { const o = mk('option', '', `${t.name} (${t.slashes}/${t.size})`); o.value = t.id; ts.appendChild(o); });
          row.append(ts, btn(`Vágás ×${lastRoll.successes}`, () => { const t = CS().talismans.find(x => x.id === ts.value); if (!t) return; A.pushHistory('Talizmán vágás'); slash(t, lastRoll.successes); say(`${t.name}: +${lastRoll.successes} vágás (${t.slashes}/${t.size})`); save(); renderAll(); }, ''));
          box.appendChild(row);
        }
      }
      root.appendChild(box);
    }
  }

  function fateRoll() { const v = d6(); A.addChat('roll', 'Admin', `Sorsdobás: ${v} (${v === 1 ? 'legrosszabb' : v <= 3 ? 'rossz' : v <= 5 ? 'jó' : 'legjobb'})`, { gmOnly: true }); A.setStatus(`Sorsdobás: ${v}`); }

  function labeled(text, node) { const l = mk('label', 'field', text + ' '); l.appendChild(node); return l; }
  function numInput(val, lo, hi, on) { const i = document.createElement('input'); i.type = 'number'; i.min = lo; i.max = hi; i.value = String(val); i.addEventListener('input', () => on(clamp(Number(i.value) || 0, lo, hi))); return i; }
  function check(text, on, fn) { const l = mk('label', 'check'); const i = document.createElement('input'); i.type = 'checkbox'; i.checked = !!on; i.addEventListener('change', () => fn(i.checked)); l.append(i, document.createTextNode(' ' + text)); return l; }

  // Chat-parancsok: /cain force +1 hard risky burst da   /cain 2 +1   /fate   /d3   /risk
  A.registerChatCommand((text, who) => {
    let m;
    if (/^\/fate\s*$/i.test(text)) { fateRoll(); return true; }
    if (/^\/d3\s*$/i.test(text)) { A.addChat('roll', who, `d3: ${d3()}`); return true; }
    if (/^\/risk\s*$/i.test(text)) { const v = d6(); A.addChat('roll', who, `Kockázati kocka: ${v} (${RISK_LABEL(v)})`); return true; }
    if (!(m = text.match(/^\/cain\b\s*(.*)$/i))) return false;
    const toks = m[1].toLowerCase().split(/\s+/).filter(Boolean);
    const ch = currentChar();
    const o = { skill: 0, adv: 0, hard: false, risky: false, burst: false, burstPay: 'burst', divine: false };
    let label = 'Dobás';
    toks.forEach(tk => {
      if (/^\+\d$/.test(tk)) o.adv += Number(tk.slice(1));
      else if (/^\d$/.test(tk)) { o.skill = clamp(Number(tk), 0, 3); label = `${o.skill}D`; }
      else if (['hard', 'nehez', 'nehéz'].includes(tk)) o.hard = true;
      else if (['risky', 'kockazatos', 'kockázatos'].includes(tk)) o.risky = true;
      else if (tk === 'burst') o.burst = true;
      else if (['da', 'gyotrelem', 'gyötrelem'].includes(tk)) o.divine = true;
      else {
        const found = [...SKILLS, ['psyche', 'PSYCHE']].find(([k, l]) => k === tk || l.toLowerCase() === tk);
        if (found) { o.skill = skillDice(ch, found[0]); label = found[1]; }
      }
    });
    if (o.divine && !(ch && ch.cain.pathos > 0 && !ch.cain.divineUsed && !CS().hunt.divineScene)) o.divine = false;
    performRoll(ch, o, label);
    return true;
  });

  // ═══ Lap-automatizálás ══════════════════════════════════════════
  const stressCap = c => Math.max(1, 6 - c.injuries);

  function takeStress(ch, n, nonlethal = false) {
    const c = ch.cain;
    if (c.dead) { A.setStatus('Ez az exorcista már halott.'); return; }
    if (n >= 7 && !nonlethal) { die(ch, `${n} stressz egy eseményből`); return; }
    if (c.injuries >= 3 && !nonlethal) { die(ch, 'a halál szélén további stresszt szenvedett'); return; }
    let remaining = n; const log = [];
    if (nonlethal) {
      c.stress = Math.min(c.stress + n, stressCap(c) - 1);
    } else {
      while (remaining > 0) {
        const cap = stressCap(c);
        const space = cap - c.stress;
        if (remaining < space) { c.stress += remaining; remaining = 0; }
        else {
          remaining -= space; c.stress = 0; c.injuries++; c.pathos = clamp(c.pathos + 1, 0, 3);
          log.push(`SÉRÜLÉS (${c.injuries}. sérülés, +1 pátosz)`);
          if (c.injuries >= 3) { log.push('a halál szélén áll: minden további stressz azonnali halált jelent'); remaining = 0; break; }
        }
      }
    }
    say(`${ch.name || 'Exorcista'}: +${n} stressz${nonlethal ? ' (nem halálos)' : ''} → ${c.stress}/${stressCap(c)}${log.length ? ' · ' + log.join('; ') : ''}`, false);
    persist();
  }
  function die(ch, why) {
    ch.cain.dead = true;
    say(`☠ ${ch.name || 'Exorcista'} azonnali halált halt (${why}). Dacolhat a sorssal: bűn-túlcsordulás áll be, és 1 sérülése gyógyul.`);
    persist();
  }
  function defyFate(ch) {
    const c = ch.cain;
    c.dead = false; c.injuries = Math.max(0, c.injuries - 1); c.stress = 0;
    c.sin = Math.max(c.sin, c.sinCap);
    say(`${ch.name || 'Exorcista'} dacol a sorssal: bűn-túlcsordulás (a jelenet végén ellenőrizd), 1 sérülés gyógyult.`);
    persist();
  }

  function sinOverflowCheck(ch) {
    const c = ch.cain;
    if (c.sin < c.sinCap) { A.setStatus('Nincs túlcsordulás: a Bűn a kapacitás alatt van.'); return; }
    if (c.sinCap <= 0) { say(`${ch.name}: nincs több bűn-mezője, az ellenállás-dobás automatikusan sikertelen. Feladja: antagonistává válik.`); persist(); return; }
    const die1 = d6(), total = die1 + c.sinMarks;
    const pass = die1 === 1 || total <= 6;
    if (pass) {
      c.sin = 0; c.sinCap = Math.max(0, c.sinCap - 2); c.sinMarks = clamp(c.sinMarks + 1, 0, 3);
      say(`${ch.name}: ellenállás-dobás d6 ${die1} + ${c.sinMarks - 1} Sin-jel = ${total}${die1 === 1 ? ' (az 1-es mindig átmegy)' : ''} → MEGTARTJA az irányítást. Minden bűn törölve, −2 bűn-mező, +1 Sin-jel (sorsold a jelet: 1d6, majd 1d6).`);
    } else {
      say(`${ch.name}: ellenállás-dobás d6 ${die1} + ${c.sinMarks} Sin-jel = ${total} → NEM sikerült. Feladja: új Bűn születik, az Admin veszi át. (Menekülés vagy harc.)`);
    }
    persist();
  }

  function missionEnd(ch, survived = true) {
    const c = ch.cain;
    if (survived) {
      c.sin = Math.ceil(c.sin / 2);
      c.missions++;
      const need = c.missions >= 7 ? 5 : c.missions >= 4 ? 4 : c.missions >= 2 ? 3 : c.missions >= 1 ? 2 : 1;
      if (need > c.cat) { c.cat = need; say(`${ch.name}: ${c.missions}. túlélt küldetés → Kategória ${need}.`); }
    }
    resetHunt(ch);
    persist();
  }
  function resetHunt(ch) {
    const c = ch.cain;
    c.stress = 0; c.injuries = 0; c.hookList = []; c.hooks = 0; c.afflictions = 0; c.burst = 3; c.kitPoints = 5; c.dead = false;
  }

  function sessionEnd(ch, yes) {
    const c = ch.cain;
    c.xp += yes;
    let gained = 0;
    while (c.xp >= 4) { c.xp -= 4; c.advances++; gained++; }
    c.pathos = 0; c.divineUsed = false;
    say(`${ch.name}: +${yes} XP${gained ? ` → ${gained} fejlődés (összesen ${c.advances})` : ''}. A pátosz törölve.`);
    persist();
  }

  function autoCard() {
    const root = $('cainCharacterEditor');
    if (!root) return;
    let card = $('cainAutoCard');
    if (!card) {
      card = mk('div', 'cain-card'); card.id = 'cainAutoCard';
      const anchor = root.querySelector('.cain-id-card');
      (anchor || root).insertAdjacentElement(anchor ? 'afterend' : 'afterbegin', card);
    }
    const ch = (S().characters || []).find(c => c.id === S().selectedCharacterId);
    card.classList.toggle('hidden', !ch || !isGm());
    card.innerHTML = '';
    if (!ch || !isGm()) return;
    ch.cain = A.normalizeCainSheet(ch.cain);
    ch.cain.hookList = Array.isArray(ch.cain.hookList) ? ch.cain.hookList : [];
    const c = ch.cain;
    card.appendChild(mk('h3', '', 'SZABÁLY-AUTOMATIKA'));
    card.appendChild(mk('div', 'auto-summary', `PSYCHE ${c.psyche} (a Kategória fele) · Bűn ${c.sin}/${c.sinCap} · Stressz ${c.stress}/${stressCap(c)} · Sérülés ${c.injuries}/3${c.dead ? ' · ☠ HALOTT' : c.injuries >= 3 ? ' · a halál szélén' : ''}`));

    // stressz
    const sRow = mk('div', 'auto-row');
    sRow.appendChild(mk('b', '', 'Stressz '));
    const nl = check('nem halálos', false, () => {}); nl.classList.add('auto-nl');
    [1, 2, 3].forEach(n => sRow.appendChild(btn(`+${n}`, () => { A.pushHistory('Stressz'); takeStress(ch, n, nl.querySelector('input').checked); }, 'tal-mini')));
    sRow.appendChild(btn('−1', () => { A.pushHistory('Stressz'); c.stress = Math.max(0, c.stress - 1); persist(); }, 'ghost tal-mini'));
    sRow.appendChild(nl);
    card.appendChild(sRow);
    if (c.dead) card.appendChild(btn('Dacolás a sorssal', () => { A.pushHistory('Dacolás'); defyFate(ch); }, 'full'));

    // burst, pátosz
    const bRow = mk('div', 'auto-row');
    bRow.append(mk('b', '', 'Burst '), btn('−1', () => { c.burst = Math.max(0, c.burst - 1); persist(); }, 'ghost tal-mini'), btn('+1', () => { c.burst = Math.min(3, c.burst + 1); persist(); }, 'ghost tal-mini'),
      mk('b', '', ' Pátosz '), btn('+1', () => { c.pathos = Math.min(3, c.pathos + 1); persist(); }, 'ghost tal-mini'), btn('0', () => { c.pathos = 0; persist(); }, 'ghost tal-mini'));
    card.appendChild(bRow);

    // bűn
    const sinRow = mk('div', 'auto-row');
    const sinBoxes = mk('span', 'sin-boxes');
    for (let i = 1; i <= c.sinCap; i++) sinBoxes.appendChild(mk('i', i <= c.sin ? 'on' : '', ''));
    sinRow.append(mk('b', '', 'Bűn '), sinBoxes);
    sinRow.append(btn('+1d3', () => { const g = d3(); c.sin += g; say(`${ch.name}: +${g} Bűn (${c.sin}/${c.sinCap})${c.sin >= c.sinCap ? ' — túlcsordulás a jelenet végén!' : ''}`); persist(); }, 'tal-mini'),
      btn('−1', () => { c.sin = Math.max(0, c.sin - 1); persist(); }, 'ghost tal-mini'),
      btn('Jelenet vége: túlcsordulás', () => { A.pushHistory('Bűn-túlcsordulás'); sinOverflowCheck(ch); }, 'ghost tal-mini'));
    card.appendChild(sinRow);

    // horgok
    card.appendChild(mk('b', '', 'Horgok (3 vágásos talizmánok)'));
    c.hookList.forEach(h => {
      const row = mk('div', 'tal-row');
      const nm = document.createElement('input'); nm.type = 'text'; nm.value = h.name; nm.maxLength = 50;
      nm.addEventListener('input', () => { h.name = nm.value; save(); });
      const t = { size: 3, slashes: h.slashes };
      const boxes = mk('span', 'tal-boxes');
      for (let i = 1; i <= 3; i++) { const b = mk('button', 'tal-box' + (i <= h.slashes ? ' on' : '')); b.type = 'button'; b.textContent = i <= h.slashes ? '╱' : ''; b.addEventListener('click', () => { h.slashes = h.slashes === i ? i - 1 : i; persist(); }); boxes.appendChild(b); }
      const top = mk('div', 'tal-top'); top.appendChild(nm);
      top.appendChild(btn('✕', () => { c.hookList = c.hookList.filter(x => x.id !== h.id); c.hooks = c.hookList.length; persist(); }, 'ghost danger tal-mini'));
      const mid = mk('div', 'tal-mid'); mid.appendChild(boxes);
      if (h.slashes >= 3) mid.appendChild(btn('Beváltás (Admin)', () => { say(`${ch.name}: a horog „${h.name}” beváltva: a következmények életbe lépnek.`); c.hookList = c.hookList.filter(x => x.id !== h.id); c.hooks = c.hookList.length; persist(); }, 'danger tal-mini'));
      row.append(top, mid); card.appendChild(row);
    });
    card.appendChild(btn('+ Horog', () => { c.hookList.push({ id: A.uid(), name: 'Új horog', slashes: 1 }); c.hooks = c.hookList.length; c.pathos = Math.min(3, c.pathos + 0); persist(); }, 'ghost full'));

    // vadászat / ülés
    const endRow = mk('div', 'auto-row');
    endRow.append(
      btn('Friss kezdés', () => { if (confirm('Új vadászat: stressz, sérülés, horog törlése, 3 burst, 5 kit-pont?')) { A.pushHistory('Friss kezdés'); resetHunt(ch); persist(); } }, 'ghost tal-mini'),
      btn('Küldetés vége (túlélte)', () => { A.pushHistory('Küldetés vége'); missionEnd(ch, true); }, 'ghost tal-mini'),
      btn('Ülés vége (XP)', () => openSessionEnd(ch), 'ghost tal-mini'));
    card.appendChild(endRow);
    card.appendChild(mk('p', 'hint', `Túlélt küldetések: ${c.missions} · Kategória 2/3/4/5 → 1/2/4/7 túlélt küldetés után. Bűn-kapacitás alapból 6 (a lapon állítható: ${c.sinCap}).`));
    const capRow = mk('div', 'auto-row');
    capRow.append(mk('b', '', 'Bűn-kapacitás '), btn('−', () => { c.sinCap = Math.max(0, c.sinCap - 1); persist(); }, 'ghost tal-mini'), btn('+', () => { c.sinCap = Math.min(9, c.sinCap + 1); persist(); }, 'ghost tal-mini'));
    card.appendChild(capRow);
  }

  function modal(title, build) {
    document.getElementById('cainModal')?.remove();
    const box = mk('div', 'handout-overlay'); box.id = 'cainModal';
    const card = mk('div', 'handout-card cain-modal');
    card.appendChild(mk('h2', '', title));
    const close = () => box.remove();
    build(card, close);
    box.appendChild(card);
    box.addEventListener('click', e => { if (e.target === box) close(); });
    document.body.appendChild(box);
    return close;
  }

  function openSessionEnd(ch) {
    modal(`Ülés vége: ${ch.name || 'Exorcista'}`, (card, close) => {
      const qs = ['Túlélted?', 'Követted az első ügynökség-pontot?', 'Követtél legalább egy kiemelt (félkövér) pontot?', 'Szenvedtél sérülést vagy afflikciót?'];
      const checks = qs.map(q => { const l = check(q, false, () => {}); card.appendChild(l); return l.querySelector('input'); });
      card.appendChild(btn('Mentés (+1 XP minden igenre)', () => { A.pushHistory('Ülés vége'); sessionEnd(ch, checks.filter(c => c.checked).length); close(); }, ''));
      card.appendChild(btn('Mégse', close));
    });
  }

  // ═══ Vadászat-követő ════════════════════════════════════════════
  function startHunt(reset) {
    A.pushHistory('Vadászat indítása');
    const c = CS();
    c.hunt = { active: true, phase: 'Eligazítás', conflict: false, briefing: true, riskTensionUsed: false, divineScene: false };
    if (!tByKind('tension')) addTalisman({ name: 'Feszültség', size: 3, kind: 'tension' });
    if (!tByKind('pressure')) addTalisman({ name: 'Nyomás', size: 6, kind: 'pressure' });
    tByKind('tension').slashes = 0; tByKind('pressure').slashes = 0;
    if (reset) chars().forEach(resetHunt);
    say('🕵 A vadászat elkezdődött. Feszültség (3) és Nyomás (6) talizmán kitéve. Az exorcisták friss állapotban érkeznek.');
    persist();
  }
  function sceneEnd() {
    const h = CS().hunt;
    const noTension = h.conflict || h.briefing || h.phase === 'Eligazítás';
    A.pushHistory('Jelenet vége');
    h.riskTensionUsed = false; h.divineScene = false;
    if (!noTension) { const t = tByKind('tension'); if (t) { slash(t, 1); say(`Jelenet vége: Feszültség ${t.slashes}/${t.size}.`, true); } }
    else say('Jelenet vége (konfliktus vagy eligazítás: a Feszültség nem nő).', true);
    h.conflict = false; h.briefing = false;
    persist();
  }
  function groupRest() {
    A.pushHistory('Pihenés');
    const p = tByKind('pressure'); if (p) slash(p, 1);
    CS().hunt.phase = 'Pihenés';
    const list = chars().filter(ch => !ch.cain.dead);
    modal('Csoportos pihenés (a Nyomás +1)', (card, close) => {
      card.appendChild(mk('p', 'hint', 'Mindenki 2d3-at dob, és minden kockát kioszt: Burst visszanyerése, stressz törlése vagy horog-vágás törlése. Ugyanarra kétszer is jöhet.'));
      const rows = list.map(ch => {
        const dice = [d3(), d3()];
        const row = mk('div', 'rest-row'); row.appendChild(mk('b', '', `${ch.name || 'Exorcista'}: ${dice.join(' és ')}`));
        const sels = dice.map(v => { const s = document.createElement('select'); [['burst', `+${v} Burst`], ['stress', `−${v} stressz`], ['hook', `−${v} horog-vágás`]].forEach(([k, l]) => { const o = mk('option', '', l); o.value = k; s.appendChild(o); }); row.appendChild(s); return s; });
        card.appendChild(row); return { ch, dice, sels };
      });
      card.appendChild(btn('Alkalmaz', () => {
        rows.forEach(({ ch, dice, sels }) => { const c = ch.cain; dice.forEach((v, i) => {
          const k = sels[i].value;
          if (k === 'burst') c.burst = Math.min(3, c.burst + v);
          else if (k === 'stress') c.stress = Math.max(0, c.stress - v);
          else { let left = v; c.hookList.forEach(h => { const r = Math.min(left, h.slashes); h.slashes -= r; left -= r; }); }
        }); });
        say('Pihenés alkalmazva: a pihenés mindenkinek visszaadta az erejét.');
        persist(); close();
      }, ''));
      card.appendChild(btn('Mégse', close));
    });
  }
  function huntEnd() {
    if (!confirm('Vége a vadászatnak? Mindenki túlélteként számít: a Bűn felére csökken, nő a küldetés-számláló, a lap frissül.')) return;
    A.pushHistory('Vadászat vége');
    chars().filter(ch => !ch.cain.dead).forEach(ch => missionEnd(ch, true));
    CS().hunt = { active: false, phase: '', conflict: false, briefing: false, riskTensionUsed: false, divineScene: false };
    CS().talismans = CS().talismans.filter(t => t.kind !== 'tension' && t.kind !== 'pressure');
    say('A vadászat véget ért. A Feszültség és Nyomás talizmánok lekerültek, mindenki lapja frissült.');
    persist();
  }

  function renderHunt() {
    const root = $('cainHuntBody'); if (!root) return;
    root.innerHTML = '';
    if (!isGm()) return;
    const c = CS(), h = c.hunt;
    if (!h.active) {
      root.appendChild(mk('p', 'hint', 'A vadászat követi a Feszültséget (3) és a Nyomást (6), a jelenetek múlását, a pihenést és a végrehajtást.'));
      const r = check('Az exorcisták lapja friss kezdéssel (0 stressz, 3 burst, 5 kit-pont)', true, () => {});
      root.appendChild(r);
      root.appendChild(btn('▶ Vadászat indítása', () => startHunt(r.querySelector('input').checked), 'full'));
      return;
    }
    const chips = mk('div', 'phase-chips');
    PHASES.forEach(p => { const b = mk('button', 'phase-chip' + (h.phase === p ? ' active' : ''), p); b.type = 'button'; b.addEventListener('click', () => { h.phase = p; if (p === 'Eligazítás') h.briefing = true; save(); renderAll(); }); chips.appendChild(b); });
    root.appendChild(chips);
    const t = tByKind('tension'), p = tByKind('pressure');
    [t, p].filter(Boolean).forEach(tl => { const row = mk('div', 'hunt-tal'); row.append(mk('b', '', tl.name + ' '), boxesEl(tl, true)); root.appendChild(row); });
    const flags = mk('div', 'roll-flags');
    flags.append(check('Konfliktus-jelenet (nincs Feszültség)', h.conflict, v => { h.conflict = v; save(); }), check('Eligazítás (nincs Feszültség)', h.briefing, v => { h.briefing = v; save(); }));
    root.appendChild(flags);
    const row = mk('div', 'auto-row');
    row.append(btn('Jelenet vége (+Feszültség)', sceneEnd, ''), btn('Pihenés', groupRest, 'ghost'), btn('Feszültség-lépés sorsolása', () => { say(`Javasolt Feszültség-lépés: ${TENSION_MOVES[Math.floor(Math.random() * TENSION_MOVES.length)]}`, true); }, 'ghost'));
    root.appendChild(row);
    const row2 = mk('div', 'auto-row');
    row2.append(btn('Végrehajtás (Bűn-lap)', () => { h.phase = 'Végrehajtás'; save(); renderAll(); document.querySelector('[data-pkey="cain-sin"]')?.scrollIntoView({ block: 'center' }); }, 'ghost'), btn('Vadászat vége', huntEnd, 'ghost danger'));
    root.appendChild(row2);
  }

  // ═══ Bűn-lap ═══════════════════════════════════════════════════
  const execCap = sin => 8 + (tByKind('pressure')?.slashes || 0) + (Number(sin.cat) || 0);
  function curSin() { const c = CS(); return c.sins.find(s => s.id === c.selectedSinId) || null; }

  function sinSlash(sin, n, label) {
    const cap = execCap(sin);
    sin.slashes = clamp((sin.slashes || 0) + n, 0, cap);
    if (!sin.inPalace && sin.slashes >= 4 && n > 0) { sin.slashes = Math.min(sin.slashes, 4); sin.shunted = true; say(`${sin.name || 'A Bűn'}: 4 vágás a palotáján kívül → visszavonul a palotájába, és ott marad, amíg a Nyomás nő.`, true); }
    if (sin.slashes >= cap) say(`${sin.name || 'A Bűn'} a végrehajtók kegyelmére szorult. Döntés: Végrehajt / Kudarc / Megkímél.`, false);
    save(); renderAll();
  }

  function payScrip(n) { chars().forEach(ch => { ch.cain.scrip = clamp(ch.cain.scrip + n, 0, 6); }); persist(); }

  function renderSin() {
    const root = $('cainSinBody'); if (!root) return;
    root.innerHTML = '';
    if (!isGm()) { root.appendChild(mk('p', 'hint', 'A Bűn-lap csak a GM-nek látszik.')); return; }
    const c = CS();
    const top = mk('div', 'tal-add');
    const sel = document.createElement('select');
    if (!c.sins.length) { const o = mk('option', '', '— nincs Bűn —'); o.value = ''; sel.appendChild(o); }
    c.sins.forEach(s => { const o = mk('option', '', s.name || 'Névtelen Bűn'); o.value = s.id; sel.appendChild(o); });
    sel.value = c.selectedSinId;
    sel.addEventListener('change', () => { c.selectedSinId = sel.value; save(); renderSin(); });
    top.append(sel, btn('+ Új Bűn', () => { A.pushHistory('Új Bűn'); const s = { id: A.uid(), name: 'Új Bűn', type: 'Ogre', form: '', cat: 2, inPalace: false, slashes: 0, shunted: false, domains: ['', '', ''], traumas: [], tensionMoves: '', reactions: '', powers: '', notes: '' }; c.sins.push(s); c.selectedSinId = s.id; save(); renderSin(); }, ''));
    root.appendChild(top);
    const sin = curSin();
    if (!sin) return;
    const f = (label, key, type = 'text') => { const i = type === 'area' ? document.createElement('textarea') : document.createElement('input'); if (type === 'area') i.rows = 3; else i.type = type; i.value = sin[key] ?? ''; i.addEventListener('input', () => { sin[key] = type === 'number' ? Number(i.value) || 0 : i.value; save(); if (key === 'cat' || key === 'name') renderSin(); }); return labeled(label, i); };
    root.appendChild(f('Név', 'name'));
    const typeSel = document.createElement('select'); SIN_TYPES.forEach(t => { const o = mk('option', '', t); o.value = t; typeSel.appendChild(o); }); typeSel.value = sin.type; typeSel.addEventListener('change', () => { sin.type = typeSel.value; save(); });
    root.appendChild(labeled('Típus', typeSel));
    root.appendChild(f('Forma', 'form'));
    root.appendChild(f('Kategória (0–7)', 'cat', 'number'));
    root.appendChild(check('A Bűn a palotájában van (nem vonulhat vissza)', sin.inPalace, v => { sin.inPalace = v; save(); }));

    // végrehajtási talizmán
    const cap = execCap(sin);
    const exec = mk('div', 'exec-box');
    exec.appendChild(mk('b', '', `Végrehajtási talizmán: ${sin.slashes || 0}/${cap}`));
    exec.appendChild(mk('div', 'hint', `Méret = 8 + Nyomás (${tByKind('pressure')?.slashes || 0}) + Kategória (${sin.cat || 0}).`));
    const bar = mk('div', 'exec-bar'); const fillEl = mk('i'); fillEl.style.width = Math.min(100, ((sin.slashes || 0) / cap) * 100) + '%'; bar.appendChild(fillEl); exec.appendChild(bar);
    const ctl = mk('div', 'auto-row');
    ctl.append(btn('+1 vágás', () => { A.pushHistory('Bűn vágás'); sinSlash(sin, 1); }, 'tal-mini'), btn('+2', () => { A.pushHistory('Bűn vágás'); sinSlash(sin, 2); }, 'tal-mini'), btn('−1', () => { sinSlash(sin, -1); }, 'ghost tal-mini'));
    exec.appendChild(ctl);
    if (sin.shunted) exec.appendChild(btn('A Bűn visszatért (gyógyulás: 1d3 vágás törölve)', () => { const g = (sin.slashes || 0) === 0 ? d3() + d3() : d3(); sin.slashes = Math.max(0, (sin.slashes || 0) - g); sin.shunted = false; say(`${sin.name}: gyógyul, ${g} vágás törölve.`, true); save(); renderAll(); }, 'ghost full'));
    if ((sin.slashes || 0) >= cap) {
      const out = mk('div', 'exec-out');
      const anyTrauma = (sin.traumas || []).some(t => t.revealed);
      out.append(
        btn('Végrehajt (+5 scrip)', () => { A.pushHistory('Végrehajtás'); payScrip(5); say(`${sin.name} végrehajtva! A küldetés sikeres, mindenki +5 scrip.`); }, ''),
        btn('Kudarc (−1 scrip)', () => { A.pushHistory('Kudarc'); payScrip(-1); say('A végrehajtás kudarc: a CAIN lecsap a területre. Mindenki −1 scrip.'); }, 'ghost danger'));
      const spare = btn('Megkímél (+3 scrip)', () => { A.pushHistory('Megkímélés'); payScrip(3); say(`${sin.name} megkímélve: a gazdatest visszanyerheti az uralmat. Mindenki +3 scrip.`); }, 'ghost');
      spare.disabled = !anyTrauma; spare.title = anyTrauma ? '' : 'Legalább egy trauma-kérdést meg kell válaszolni.';
      out.appendChild(spare); exec.appendChild(out);
    }
    root.appendChild(exec);

    // traumák
    root.appendChild(mk('h4', 'party-h', 'Traumák (ellenszerek)'));
    (sin.traumas = sin.traumas || []).forEach(tr => {
      const row = mk('div', 'tal-row');
      const q = document.createElement('input'); q.type = 'text'; q.placeholder = 'Trauma-kérdés'; q.value = tr.q || ''; q.addEventListener('input', () => { tr.q = q.value; save(); });
      const a = document.createElement('input'); a.type = 'text'; a.placeholder = 'A válasz (amit a nyomozók felfedezhetnek)'; a.value = tr.answer || ''; a.addEventListener('input', () => { tr.answer = a.value; save(); });
      const ctlr = mk('div', 'tal-mid');
      ctlr.appendChild(check('felfedve', tr.revealed, v => { tr.revealed = v; save(); renderSin(); }));
      const use = btn('Ellenszer (d3)', () => {
        const v = d3(); tr.used = true;
        const before = sin.slashes || 0; const maxSlash = cap - 1;
        sin.slashes = Math.min(maxSlash, before + v);
        say(`Ellenszer „${tr.q || 'trauma'}”: d3 = ${v}. Egy célpont ${v}-vel kevesebb stresszt szenved, a Bűn ${sin.slashes - before} vágást kap.`);
        save(); renderAll();
      }, 'tal-mini'); use.disabled = !tr.revealed || tr.used; use.title = 'Egy trauma csak egyszer használható.';
      ctlr.appendChild(use);
      ctlr.appendChild(btn('✕', () => { sin.traumas = sin.traumas.filter(x => x.id !== tr.id); save(); renderSin(); }, 'ghost danger tal-mini'));
      row.append(q, a, ctlr); root.appendChild(row);
    });
    root.appendChild(btn('+ Trauma-kérdés', () => { sin.traumas.push({ id: A.uid(), q: '', answer: '', revealed: false, used: false }); save(); renderSin(); }, 'ghost full'));
    root.appendChild(f('Domének (vesszővel)', 'domainsText'));
    root.appendChild(f('Feszültség-lépések', 'tensionMoves', 'area'));
    root.appendChild(f('Reakciók (konfliktusban)', 'reactions', 'area'));
    root.appendChild(f('Erők és képességek', 'powers', 'area'));
    root.appendChild(f('Jegyzetek', 'notes', 'area'));
    root.appendChild(btn('Bűn törlése', () => { if (confirm(`Törlöd: ${sin.name}?`)) { A.pushHistory('Bűn törlése'); c.sins = c.sins.filter(s => s.id !== sin.id); c.selectedSinId = c.sins[0]?.id || ''; save(); renderSin(); } }, 'ghost danger full'));
  }

  // ═══ Referencia ═════════════════════════════════════════════════
  const CAT_TABLE = [
    ['Emberek', ['egy', 'néhány', 'kis csoport', 'nagy csoport', 'tömeg', 'hatalmas tömeg', 'ezrek', 'sok ezer']],
    ['Méret', ['ember', 'nehéz bútor', 'nagy állat', 'jármű', 'nagy jármű', 'épület', 'nagy épület', 'felhőkarcoló']],
    ['Terület', ['személyes', 'pár ember', 'egy szoba', 'pár szoba', 'egész épület', 'háztömb', 'városnegyed', 'egész város']],
    ['Távolság', ['érintés', 'ugyanaz a szoba', 'az utca túloldala', 'a háztömb', 'pár háztömb', 'a város túloldala', 'látótáv', 'a horizonton túl']],
    ['Sebesség', ['átlagos ember', 'gyors ember', 'gyors állat', 'autó', 'vonat', 'maglev', 'repülő', 'vadászgép']],
    ['Nagyságrend', ['kicsi', 'észrevehető', 'nagy', 'nagyon nagy', 'hatalmas', 'pusztító', 'elsöprő', 'kataklizma']]
  ];
  function renderRef() {
    const root = $('cainRefBody'); if (!root) return;
    root.innerHTML = '';
    // összehasonlító
    const cmp = mk('div', 'ref-cmp');
    const a = document.createElement('select'), b = document.createElement('select');
    for (let i = 0; i <= 7; i++) { [a, b].forEach(s => { const o = mk('option', '', `CAT ${i}`); o.value = String(i); s.appendChild(o); }); }
    a.value = '3'; b.value = '3';
    const out = mk('div', 'ref-out');
    const verdict = () => {
      const x = Number(a.value), y = Number(b.value), d = x - y;
      let t;
      if (d >= 3) t = 'A cselekvő legalább 3 kategóriával magasabb: gyakran nem is kell dobni, és könnyebb vagy kevésbé kockázatos.';
      else if (d > 0) t = 'A cselekvő magasabb kategóriájú: a dobás könnyebb vagy kevésbé kockázatos, adhat az Admin +1D-t.';
      else if (d === 0) t = 'Azonos kategória: a szokásos szabályok érvényesek.';
      else if (d > -3) t = 'A cél magasabb kategóriájú: a dobás nehéz vagy kockázatos.';
      else t = 'A cél legalább 3 kategóriával magasabb: a cselekvés lehetetlen.';
      out.textContent = t;
    };
    [a, b].forEach(s => s.addEventListener('change', verdict)); verdict();
    cmp.append(labeled('Cselekvő', a), labeled('Cél', b), out);
    root.appendChild(cmp);
    root.appendChild(mk('p', 'hint', 'A hétköznapi (CAT 0) eszközökkel egy természetfeletti ellen (pl. Bűn) irányuló cselekvés mindig nehéz. A blaszfémiák és a PSYCHE a Kategóriával nőnek.'));
    // táblázat
    const det = mk('details', 'fog-style-box'); det.appendChild(mk('summary', '', 'Kategória-táblázat'));
    const tb = mk('div', 'cat-table');
    const head = mk('div', 'cat-row cat-head'); head.appendChild(mk('span', '', ''));
    for (let i = 0; i <= 7; i++) head.appendChild(mk('span', '', String(i)));
    tb.appendChild(head);
    CAT_TABLE.forEach(([name, cells]) => { const r = mk('div', 'cat-row'); r.appendChild(mk('b', '', name)); cells.forEach(c => r.appendChild(mk('span', '', c))); tb.appendChild(r); });
    det.appendChild(tb); root.appendChild(det);
    const det2 = mk('details', 'fog-style-box'); det2.appendChild(mk('summary', '', 'Gyors szabály-emlékeztető'));
    ['Kockakészlet: készség (0–3D) + előny (max +3D). Siker: 4+, nehéz esetén csak 6.', '0 kocka: 2d6, a kisebbet veszed.', 'Kockázati kocka: 1 sokkal rosszabb · 2–3 rosszabb · 4–5 várt · 6 jobb.',
      'Konfliktus-jelenetben minden dobás alapból kockázatos. A Feszültség nem nő konfliktusban és eligazításon.', 'Stressz: 1 vágás kisebb, 2–3 súlyos, 4+ halálos egy embernek. Minden sérülés −1 a stressz-maximumból, 3 sérülésnél a halál szélén vagy.',
      'Pátosz (max 3): sikertelen dobás, sérülés/afflikció, kitöltött horog, társ halála/túlcsordulása. Isteni Gyötrelem: +1D pátoszonként.'].forEach(x => det2.appendChild(mk('p', 'hint', '• ' + x)));
    root.appendChild(det2);
  }

  // ═══ Játékos nézet: talizmánok ══════════════════════════════════
  let playerBar = null;
  function renderPlayerBar() {
    if (!A.isPlayerWindow()) return;
    if (!playerBar) { playerBar = mk('div', 'cain-talisman-bar'); document.body.appendChild(playerBar); }
    const c = S().cain;
    const list = (c && c.talismans) || [];
    playerBar.innerHTML = '';
    playerBar.classList.toggle('show', isCain() && list.length > 0);
    list.forEach(t => {
      const item = mk('div', 'cain-tal-item' + (t.kind === 'pressure' ? ' pressure' : t.kind === 'tension' ? ' tension' : ''));
      item.appendChild(mk('span', 'cain-tal-name', t.name));
      const boxes = mk('span', 'tal-boxes');
      for (let i = 1; i <= t.size; i++) { const b = mk('i', 'tal-box' + (i <= t.slashes ? ' on' : ''), i <= t.slashes ? '╱' : ''); boxes.appendChild(b); }
      item.appendChild(boxes); playerBar.appendChild(item);
    });
  }

  // ═══ Betöltés ══════════════════════════════════════════════════
  function renderAll() {
    if (A.isPlayerWindow()) { renderPlayerBar(); return; }
    if (!isCain()) return;
    renderRoller(); renderHunt(); renderTalismans(); renderSin(); renderRef(); autoCard();
  }
  let lastSystem = document.body.dataset.system;
  document.addEventListener('feli:sync', () => {
    renderAll();
    const sysNow = document.body.dataset.system;
    if (sysNow === 'cain' && lastSystem !== 'cain') window.FeliTabs?.right?.activate('cain', false);
    lastSystem = sysNow;
  });
  renderAll();
  window.FeliCain = { performRoll, takeStress, addTalisman, startHunt };
})();
