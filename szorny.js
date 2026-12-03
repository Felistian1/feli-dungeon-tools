'use strict';
// 👹 Statblokk-felismerő: a könyvoldal szavaiból (helyükkel, launcher\KonyvSorok.cs) szörny-adatok.
// Mindkét D&D 5E formát érti: 2014 („Armor Class 14 (natural armor)”) és 2024 („AC 14 … CR 5 (XP 1,800; PB +3)”).
//   FeliSzorny.find(page)            → az oldal statblokkjai: [{ name, parts: [téglalap], monster }]
//   FeliSzorny.read(page, rect, név) → egy kijelölt téglalap szövegéből { monster, text }
// Minden koordináta az oldal szélességének arányában (0–1; a függőleges is ebben az egységben).
(() => {
  const SIZE = 'Tiny|Small|Medium|Large|Huge|Gargantuan', TYPE = 'aberration|beast|celestial|construct|dragon|elemental|fey|fiend|giant|humanoid|monstrosity|monstrosities|ooze|plant|undead|swarm';
  const ANCHOR = new RegExp(`^\\W*(${SIZE})(?:\\s+or\\s+(?:${SIZE}))?\\s+[^.]{0,40}?\\b(${TYPE})\\b[^.]{0,60}$`, 'i');
  const CELLS = { tiny: 1, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 };
  const HEADS = /^(actions|bonus actions|reactions|legendary actions|traits|mythic actions|lair actions|regional effects|variant)\b/i;
  const ABIL = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
  const median = a => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;

  // a felismerő tipikus tévesztései (l↔1, O↔0) csak számok és kockák környékén
  const fix = s => s.replace(/\bI-IP\b/g, 'HP').replace(/\bACU\b/g, 'AC 11').replace(/\bAC\s?([\dIlO|]{1,2})(?![\w-])/g, (_, n) => 'AC ' + n.replace(/[Il|]/g, '1').replace(/O/g, '0')).replace(/\b[lI][oO](?=\s?d\d)/g, '10').replace(/\bCR [oO]\b/g, 'CR 0').replace(/\bChallenge [oO]\b/g, 'Challenge 0').replace(/\b[lI|1]\s?d[lI|1][oO0]\b/g, '1d10').replace(/(\d)d[lI|1][oO0]\b/g, '$1d10').replace(/\bDRACON/g, 'DRAGON').replace(/\bDracon\b/g, 'Dragon').replace(/\bep[il]{2}\b/gi, 'evil').replace(/\buna ?igned\b/gi, 'unaligned').replace(/\b[lI|](?=d\d)/g, '1').replace(/\bI[O0]\b/g, '10').replace(/\b[lI](?=\d)/g, '1').replace(/(\d)[lI](?=\d|\b)/g, '$11').replace(/(\d)[oO](?=\d|\b|d\d)/g, '$10')
    .replace(/(\dd)[lI](?=\d)/g, '$11').replace(/(\dd1)[oO]\b/g, '$10').replace(/(\dd)[lI][oO]\b/g, '$110').replace(/[—–−]/g, '-').replace(/\bIfthe\b/g, 'If the').replace(/(\d) ,(\d{3})/g, '$1,$2').replace(/(\d)\.(\d{3})\s*XP/g, '$1,$2 XP');
  const num = s => { const n = parseInt(String(s).replace(/[lI|]/g, '1').replace(/[oO]/g, '0').replace(/[^\d-]/g, ''), 10); return isNaN(n) ? null : n; };

  // ───── szavak → sorok ─────
  function words(page) {
    if (page._words) return page._words;
    const W = page.w, out = [];
    page.lines.forEach((l, li) => l.forEach(([t, x, y, w, h]) => out.push({ t, x: x / W, y: y / W, w: w / W, h: h / W, li })));
    return (page._words = out);
  }
  function rowsOf(ws) {
    const mh = median(ws.map(w => w.h)) || .01, rows = [];
    for (const w of ws.slice().sort((a, b) => a.y + a.h / 2 - b.y - b.h / 2)) {
      const c = w.y + w.h / 2, r = rows.length && rows[rows.length - 1];
      if (r && Math.abs(c - r.c) < mh * .55) { r.ws.push(w); r.c = (r.c * (r.ws.length - 1) + c) / r.ws.length; } else rows.push({ c, ws: [w] });
    }
    return rows.map(r => {
      r.ws.sort((a, b) => a.x - b.x);
      const x = r.ws[0].x, y = Math.min(...r.ws.map(w => w.y)), e = r.ws[r.ws.length - 1];
      return { ws: r.ws, x, y, r: e.x + e.w, b: Math.max(...r.ws.map(w => w.y + w.h)), h: median(r.ws.map(w => w.h)), t: r.ws.map(w => w.t).join(' ') };
    });
  }
  // a két hasáb közötti üres sáv (ahol a legkevesebb szó megy át)
  function gutter(ws) {
    let best = .5, min = Infinity;
    for (let i = 0; i <= 32; i++) { const x = .42 + i * .005, n = ws.filter(w => w.x < x + .002 && w.x + w.w > x - .002).length + Math.abs(x - .5) * 4; if (n < min) { min = n; best = x; } }
    return best;
  }
  const inside = (ws, a) => ws.filter(w => { const x = w.x + w.w / 2, y = w.y + w.h / 2; return x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1; });
  const boxOf = rs => ({ x0: Math.max(0, Math.min(...rs.map(r => r.x)) - .012), x1: Math.min(1, Math.max(...rs.map(r => r.r)) + .012), y0: Math.max(0, Math.min(...rs.map(r => r.y)) - .008), y1: Math.max(...rs.map(r => r.b)) + .01 });

  // ───── statblokkok az oldalon ─────
  function find(page) {
    const ws = words(page); if (!ws.length) return [];
    const g = gutter(ws), H = page.h / page.w, cols = [inside(ws, { x0: 0, x1: g, y0: 0, y1: H }), inside(ws, { x0: g, x1: 1, y0: 0, y1: H })].map(rowsOf);
    const starts = [[], []];
    cols.forEach((rs, c) => rs.forEach((r, i) => {
      if (!ANCHOR.test(r.t) || r.t.length > 95) return;
      // valódi statblokk: nem sokkal alatta AC és HP
      const near = rs.slice(i + 1, i + 9).map(q => q.t).join(' \n ');
      if ([/\bAC[\dIlOU]{0,2}\b|Armor\s*Class/, /\bHP\b|\bI-IP\b|Hit\s*Points/i, /\bSpeed\b/].filter(re => re.test(near)).length < 2) return;
      let n = i, name = '';
      for (let k = i - 1; k >= Math.max(0, i - 2); k--) {   // a név közvetlenül fölötte (hosszú névnél két sor)
        const q = rs[k], gap = rs[k + 1].y - q.b;
        if (gap > r.h * 1.6 || !/[A-Za-z]{2}/.test(q.t) || q.t.length > 46 || (name && (/[.,;:]$|[a-z]{3}/.test(q.t) || Math.abs(q.h - rs[i - 1].h) > q.h * .25))) break;
        name = (q.t + ' ' + name).trim(); n = k;
      }
      starts[c].push({ c, i: n, anchor: i, name });
    }));
    const out = [];
    for (const c of [0, 1]) starts[c].forEach((s, k) => {
      const rs = cols[c], next = starts[c][k + 1];
      let main = rs.slice(s.i, next ? next.i : rs.length);
      main = trimEnd(main, s.anchor - s.i);
      const parts = [main];
      // ha a bal hasáb alján ér véget, a jobb hasáb tetején folytatódhat (nagy, kéthasábos statblokk)
      if (c === 0 && !next) {
        let right = cols[1].slice(0, starts[1].length ? starts[1][0].i : undefined);
        const top = rs[s.i].y, from = right.findIndex(r => HEADS.test(r.t.trim()) || /Attack Roll|Weapon Attack|Spell Attack|Saving Throw:/i.test(r.t));
        if (from >= 0) {
          // a fejezet előtti képesség-bekezdések is hozzá tartoznak, ha a keret teteje alatt vannak
          let a = from; while (a > 0 && right[a - 1].y > top - .02 && right[a].y - right[a - 1].b < right[a].h * 2.2 && main.length > 6 && !/\b(CR|Challenge)\b/.test(main.slice(-2).map(r => r.t).join())) a--;
          right = trimEnd(right.slice(a), 0); if (right.length) parts.push(right);
        }
      }
      const monster = parse(parts.flat(), s.name);
      if (monster.hp || monster.ac !== '') out.push({ name: monster.name, parts: parts.map(boxOf), monster });
    });
    return out;
  }
  // a statblokk vége: lábléc, vagy az Actions utáni új (nem statblokk-) címsor / nagy rés
  function trimEnd(rs, from) {
    let acts = from === 0 && rs.length && !ANCHOR.test(rs[0].t);
    const mh = median(rs.map(r => r.h));
    for (let i = from + 1; i < rs.length; i++) {
      const t = rs[i].t.trim();
      if (/^actions\b/i.test(t)) acts = true;
      const head = t.length > 3 && t.length < 50 && t === t.toUpperCase() && /[A-Z]{4}/.test(t) && !HEADS.test(t) && !/\b(STR|DEX|CON|INT|WIS|CHA|MOD|SAVE)\b/.test(t);
      if (acts && (head || rs[i].y - rs[i - 1].b > mh * 4)) return rs.slice(0, i);
    }
    const last = rs[rs.length - 1];
    return last && /^\W*\d{1,3}\W*$|^chapter\b|^\d+\s+[A-Z ]+$|^[A-Z ]+\s+\d+$/i.test(last.t.trim()) && !/\d\s*(ft|d\d)/.test(last.t) ? rs.slice(0, -1) : rs;
  }

  // ───── sorok → szörny ─────
  function abilities(rs) {
    const A = {};
    for (let i = 0; i < Math.min(rs.length, 26); i++) {
      const labels = rs[i].ws.filter(w => /^(STR|DEX|CON|INT|WIS|CHA)$/i.test(w.t));
      // 2014: fejléc-sor, alatta „19 (+4)” értékek – a fejléc helyéhez legközelebbi érték kell
      if (labels.length >= 3 && !/\d/.test(rs[i].t)) {
        const x0 = labels[0], k0 = ABIL.indexOf(x0.t.toLowerCase()), xl = labels[labels.length - 1], kl = ABIL.indexOf(xl.t.toLowerCase()), stepX = (xl.x + xl.w / 2 - x0.x - x0.w / 2) / Math.max(1, kl - k0);
        const start = x0.x + x0.w / 2 - k0 * stepX;
        for (const r of rs.slice(i + 1, i + 3)) r.ws.forEach((w, j) => {
          const nx = r.ws[j + 1], m = fix(w.t).match(/^(\d{1,2})(?:\(|$)/); if (!m || (!/\(/.test(w.t) && !(nx && /^\(/.test(nx.t)))) return;
          const k = Math.round((w.x + w.w - start) / stepX); if (k >= 0 && k < 6 && A[ABIL[k]] == null && +m[1] <= 30) A[ABIL[k]] = +m[1];
        });
        if (Object.keys(A).length) return A;
      }
      // 2024: „STR 20 +5 +5 DEX 12 +1 +1 CON 17 +3 +3” – a pontszám az előjel nélküli szám
      const row = /\b(STR|DEX|CON)/.test(rs[i].t) ? 0 : /\b(INT|WIS|CHA)/.test(rs[i].t) ? 3 : -1;
      if (row < 0 || !/\d/.test(rs[i].t)) continue;
      const x0 = rs[i].ws[0].x, wide = Math.max(.12, rs[i].r - x0) / 3, text = rs[i].ws;
      text.forEach((w, j) => {
        const g = w.t.match(/^(STR|DEX|CON|INT|WIS|CHA)(.*)$/i), raw = g ? g[2] : w.t;
        if (g && !raw) return;
        if (!/^[\dlIoO]{1,2}$/.test(raw)) return;
        const prev = j && text[j - 1].t.match(/^(STR|DEX|CON|INT|WIS|CHA)$/i), lab = g || prev, v = num(raw);
        const key = lab ? lab[1].toLowerCase() : ABIL[row + Math.min(2, Math.floor((w.x - x0) / wide))];
        if (v >= 1 && v <= 30 && A[key] == null) A[key] = v;
      });
    }
    return A;
  }
  function parse(rs, givenName) {
    const a = rs.findIndex(r => ANCHOR.test(r.t)), lines = rs.map(r => fix(r.t)), flat = lines.join('\n'), one = flat.replace(/\n/g, ' ');
    const m = { name: tidy(givenName || (a > 0 ? lines.slice(Math.max(0, a - 1), a).join(' ') : '')), kind: a >= 0 ? lines[a].trim() : '', cells: 1, ac: '', hp: '', hpFormula: '', speed: '', init: '', cr: '', abil: abilities(a >= 0 ? rs.slice(a) : rs), actions: [], notes: '' };
    const sz = m.kind.match(new RegExp(`\\b(${SIZE})\\b`, 'i')); if (sz) m.cells = CELLS[sz[1].toLowerCase()];
    const grab = re => { const q = one.match(re); return q ? q[1] : ''; };
    const ac = grab(/\b(?:AC|Armor\s*Class)\s*[:.]?\s*(\d{1,2})\b/i); if (ac) m.ac = +ac;
    const hp = one.match(/\b(?:HP|Hit\s*Points)\s*[:.]?\s*([\d,]{1,6})(?:\s*\(([^)]{2,22})\))?/i);
    if (hp) { m.hp = num(hp[1]) || ''; const f = (hp[2] || '').replace(/\s/g, ''); if (/^\d+d\d+([+-]\d+)?$/.test(f)) m.hpFormula = f; }
    if (!m.hp) {   // csak a kocka olvasható: az átlag kiszámolható (a könyv is így adja meg)
      const q = one.match(/\b(?:HP|Hit\s*Points)\s*\S{0,5}?\s*\(?\s*(\d+)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*\)/i);
      if (q) { const k = q[3] ? (q[3] === '-' ? -1 : 1) * q[4] : 0; m.hp = Math.max(1, Math.floor(q[1] * (+q[2] + 1) / 2) + k); m.hpFormula = `${q[1]}d${q[2]}${k ? (k > 0 ? '+' : '') + k : ''}`; }
    }
    const sp = flat.match(/\bSpeed\s*([^\n]*(?:\n[^\n]*\bft\.?[^\n]*)?)/i); if (sp) m.speed = sp[1].split(/\n/)[0].replace(/\bInitiative.*$/i, '').trim();
    const ini = grab(/\bInitiative\s*([+-]\s*\d+)/i); m.init = ini ? num(ini) : m.abil.dex ? Math.floor((m.abil.dex - 10) / 2) : 0;
    m.cr = grab(/\b(?:CR|Challenge)\s*[:.]?\s*(1\/[248]|\d{1,2})\b/);
    m.actions = actions(lines);
    const mod = v => { const k = Math.floor((v - 10) / 2); return `${v} (${k >= 0 ? '+' : ''}${k})`; };
    const ab = ABIL.filter(k => m.abil[k] != null).map(k => `${k.toUpperCase()} ${mod(m.abil[k])}`).join('  ');
    m.notes = [m.kind, `AC ${m.ac} · HP ${m.hp}${m.hpFormula ? ` (${m.hpFormula})` : ''} · Speed ${m.speed}${m.cr ? ` · CR ${m.cr}` : ''}`, ab, '', body(lines)].filter((x, i) => x || i === 3).join('\n').trim();
    return m;
  }
  const tidy = s => fix(s).replace(/[^\p{L}\p{N}' ,()-]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|[\s(-])(\p{L})/gu, (_, p, c) => p + c.toUpperCase()).replace(/\b(Of|The|And|In)\b/g, (w, _, i) => i ? w.toLowerCase() : w);
  // összefüggő bekezdések („Név. szöveg…” / fejezetcím), az elválasztások visszaragasztva
  const PARA = /^([A-Z][A-Za-z'’,/ -]{1,44}?(?:\s*\([^)]{1,40}\))?)\s*\.\s*(?=[A-Z"(])/;
  function paragraphs(lines) {
    const out = [];
    for (const raw of lines) {
      let l = raw.trim(); if (!l) continue;
      if (out.length && HEADS.test(out[out.length - 1]) && out[out.length - 1].length < 20) { out.push(l); continue; } const last = out[out.length - 1];
      const starts = HEADS.test(l) && l.length < 30 || (PARA.test(l) && (!last || /[.):"”]$/.test(last) || HEADS.test(last))) || /^(Skills|Senses|Languages|Saving Throws|Damage |Condition |Immunities|Resistances|Vulnerabilities|Gear|CR|Challenge|Proficiency)\b/.test(l) || (last && /^(CR|Challenge|Languages)\b/.test(last) && /^[A-Z]/.test(l));
      if (!last || starts) out.push(l); else out[out.length - 1] = /[a-z]-$/.test(last) ? last.slice(0, -1) + l : last + ' ' + l;
    }
    return out;
  }
  function body(lines) {
    const i = lines.findIndex(l => /^\s*(Saving Throws|Skills|Senses|Damage |Condition |Immunities|Resistances|Vulnerabilities|Gear|Languages)\b/.test(l));
    return paragraphs(lines.slice(Math.max(0, i))).join('\n');
  }
  const DICE = /\(?\b(\d{1,2}d\d{1,3})\s*(?:([+-])\s*(\d{1,3}))?\b/g;
  function actions(lines) {
    const out = [];
    for (const p of paragraphs(lines)) {
      const h = p.match(PARA) || p.match(/^([A-Z][A-Za-z' ]{2,30}?)\s+(?=Melee|Ranged)/); if (!h) continue;
      const hit = p.match(/(?:Attack(?:\s*Roll)?)\s*[:;.]?\s*([+-]\s*\d{1,2})/i), dc = p.match(/\bDC\s*(\d{1,2})/), ab = p.match(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+Sav/i);
      const text = p.replace(/\(escape DC[^)]*\)/gi, ''), dice = [...text.matchAll(DICE)].map(d => d[1] + (d[2] ? d[2] + d[3] : ''));
      if (!hit && !(dc && dice.length)) continue;
      const f = (hit ? ['1d20' + hit[1].replace(/\s/g, '')] : []).concat([...new Set(dice)].slice(0, 3));
      const short = h[1].replace(/\((Recharge[^)]*|\d\/Day[^)]*)\)/i, (_, r) => `(${r.replace(/Recharge\s*/i, '⟳').trim()})`).trim();
      const name = (dc && !hit ? `${short} · DC ${dc[1]}${ab ? ' ' + ab[1].slice(0, 3).toUpperCase() : ''}` : short).slice(0, 40);
      out.push({ name, formula: f.join(';').slice(0, 80) });
    }
    return out.slice(0, 14);
  }
  // kézi kijelölés: a téglalap szövege; széles keretnél két hasábként olvasva
  function read(page, a, name) {
    const ws = inside(words(page), a); if (!ws.length) return null;
    let rs; const g = gutter(words(page));
    if (a.x0 < g - .12 && a.x1 > g + .12) rs = rowsOf(ws.filter(w => w.x + w.w / 2 < g)).concat(rowsOf(ws.filter(w => w.x + w.w / 2 >= g))); else rs = rowsOf(ws);
    return { monster: parse(rs, name), rows: rs };
  }
  window.FeliSzorny = { find, read, parse };
})();
