'use strict';
// 🍲 Feli üstje – vendégek a „Vendegek” mappából: minden almappa (vagy a mappába dobott kép) egy vendég.
// A vendég szövege a mappájában lévő vendeg.txt; az útmutató: Vendegek\_SABLON\HOGYAN.txt. A listát az exe adja (__vendegek.json).
window.USTVENDEG = (() => {
  const { BASE, FLAV, FX, DRINKS, REG, PASS } = window.UST;
  const nrm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const KEYS = { nev: 'name', 'a neve': 'name', foglalkozas: 'who', ki: 'who', 'ki o': 'who', tortenet: 'story', gyakran: 'often', mondja: 'ask', szoveg: 'ask', ker: 'want', 'mit ker': 'want', kerem: 'want', ital: 'want', csavar: 'fx', varazslat: 'fx', 'ha jo': 'ok', 'ha nem jo': 'no', 'ha rossz': 'no', hatas: 'eff', 'csavar hatasa': 'eff', bloff: 'bluff', kartyanal: 'cards', 'kartya kozben': 'cards' };
  const yes = s => /^(igen|i|yes|1|x|mindig)\b/.test(nrm(s));

  // ───── a szövegfájl: „Kulcs: szöveg” sorok; ami mögött nincs kulcs, az az előzőhöz tartozik, vagy maga a mondandó ─────
  function parseText(t) {
    const o = { name: '', who: '', story: false, often: false, bluff: '', cards: [], visits: [] }; let v = null, last = null, prev = '';
    const fresh = () => { v = { ask: [], want: '', fx: '', ok: [], no: [], eff: [] }; o.visits.push(v); last = null; };
    for (const raw of String(t || '').replace(/^﻿/, '').slice(0, 40000).split(/\r?\n/)) {
      const l = raw.trim(); if (l[0] === '#') continue;
      if (!l) { last = null; continue; }
      if (/^[-=*_]{3,}/.test(l)) { v = null; last = null; continue; }
      const m = l.match(/^([^:]{2,20}):\s*(.*)$/), k = m && KEYS[nrm(m[1])];
      if (k === 'name' || k === 'who') { o[k] = m[2].trim().slice(0, 60); last = null; continue; }
      if (k === 'story' || k === 'often') { o[k] = yes(m[2]); last = null; continue; }
      if (k === 'bluff') { o.bluff = m[2].trim().slice(0, 40); last = null; continue; }                       // Tintakártya (tinta.html)
      if (k === 'cards') { o.cards.push(m[2].trim()); last = o.cards; continue; }
      if (!v) fresh();
      if (k) {
        if (k === 'ask' && prev !== 'ask' && v.ask.length && (v.want || v.ok.length || v.no.length)) fresh();   // új rendelés kezdődik, elválasztó nélkül is
        if (k === 'want' || k === 'fx') { v[k] = m[2].trim(); last = null; } else if (m[2].trim()) { v[k].push(m[2].trim()); last = v[k]; } else { v[k].push(''); last = v[k]; }
        prev = k;
      } else if (last) last[last.length - 1] = (last[last.length - 1] + '\n' + l).trim();
      else { if (v.want || v.ok.length || v.no.length) fresh(); v.ask.push(l); last = v.ask; }
    }
    o.cards = o.cards.filter(Boolean).map(s => s.slice(0, 200));
    for (const x of o.visits) for (const k of ['ask', 'ok', 'no', 'eff']) x[k] = x[k].filter(Boolean).map(s => s.slice(0, 600));
    // ahol nincs „Kér:”, ott mindegyik mondandó külön rendelés (mindegyikből külön derül ki, mit kér)
    o.visits = o.visits.flatMap(x => !x.want && x.ask.length > 1 ? x.ask.map(a => ({ ...x, ask: [a] })) : [x]);
    o.visits = o.visits.filter(x => x.ask.length || x.want || x.fx || x.ok.length || x.no.length); return o;
  }

  // ───── mit kér? ─────
  const TEMPW = [[/^(jeges|jegesen|hideg|hidegen|hideget|fagyos|huvos)$/, 0], [/^(langyos|langyosan)$/, 1], [/^(forro|forron|forrot|meleg|melegen|meleget|gozolgo)$/, 2]];
  const BASEW = [['tej', /^tej(et|es|jel|bol)?$/], ['tea', /^(fekete ?)?tea(t|s|val)?$/], ['viz', /^(forras)?viz(et|es|zel)?$/], ['alma', /^alma(le|let|leves|s|t)?$/], ['kave', /^kave(t|s|val)?$/], ['bor', /^(voros ?)?bor(t|os|ral)?$/], ['sor', /^(barna ?)?sor(t|os|rel)?$/]];
  const FLAVW = Object.keys(FLAV).map(k => [k, { mez: /^mez(et|es|zel)?$/, citrom: /^citrom/, csoki: /^cs(oki|okolade)/, fahej: /^fahej/, menta: /^menta/, malna: /^malna/, gyomber: /^gyomber/, hab: /^(tejszin|hab$|habos|habot|habbal)/, bodza: /^bodza/, karamell: /^karamell?/, levendula: /^levendula/, szegfu: /^szegfu/ }[k]]);
  const FXW = { alom: /holdpor|alom|almos|nyugod|nyugtat|pihen/, bator: /sarkanypaprika|bator|tuz|lang/, vidam: /kuncogo|vidam|nevet|vicces/, lebeg: /felhopehely|lebeg|repul|konnyu/, beka: /beka/, szerencse: /szerencs/, fenylik: /csillagcukor|feny|ragyog|csillog/, oszinte: /igazmondo|zsalya|oszinte|igazat/, emlek: /emlek/, arny: /arny|lathatatlan|eltun|atlatszo/ };
  const ANY = /^(mindegy|barmi|barmilyen|akarmi|lepj meg|nem|nincs|)$/;
  const EMO = /\p{Extended_Pictographic}(?:‍\p{Extended_Pictographic}|️)*/u;
  const color = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (.55 - .28 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  // ismeretlen hozzávaló: saját üveg készül belőle, és csak akkor áll a polcon, amikor ez a vendég van itt
  function custom(map, raw, effect) {
    const emo = (raw.match(EMO) || [''])[0], name = raw.replace(new RegExp(EMO, 'gu'), '').replace(/\s+/g, ' ').trim().slice(0, 26); if (!name && !emo) return '';
    const label = name ? name[0].toUpperCase() + name.slice(1) : emo, id = 'x_' + (map === FX ? 'f' : 'i') + '_' + (nrm(name).replace(/ /g, '_') || 'e' + emo.codePointAt(0)), c = color(id);
    if (!map[id]) map[id] = map === FX ? [emo || '🌀', label, c, 0, 'valami egészen mást csinál', ['„Hű. Ez… ez most mi volt?”']] : [emo || '🫙', label, c, 0, label.toLowerCase() + ' ízű'];
    if (map === FX && effect && effect.length) map[id][5] = effect;
    return id;
  }
  const drinkBy = DRINKS.map(d => [nrm(d[0]), d]).sort((a, b) => b[0].length - a[0].length);
  const clean = s => s.replace(/^\s*(?:(?:egy|egy kis|kis|sok|rengeteg|csipet|kevés|jó|a|az|legyen|van benne|és|meg|kérek|kér)\s+)+/i, '').trim();
  function parseWant(txt, fxTxt, spoken, eff) {
    const w = { base: '', flav: [], temp: -1, fx: '', drink: '', any: false }, putD = d => { if (!w.drink) w.drink = d[0]; if (!w.base) w.base = d[1]; d[2].forEach(k => { if (!w.flav.includes(k)) w.flav.push(k); }); if (w.temp < 0) w.temp = d[3]; };
    const putF = k => { if (k && !w.flav.includes(k) && w.flav.length < 4) w.flav.push(k); };
    const word = x => { for (const [re, t] of TEMPW) if (re.test(x)) { w.temp = t; return true; } const b = BASEW.find(q => q[1].test(x)); if (b) { if (!w.base) w.base = b[0]; return true; } const f = FLAVW.find(q => q[1].test(x)); if (f) { putF(f[0]); return true; } return false; };
    for (let tok of String(txt || '').split(/[,+;&\n]| és | meg /i)) {
      tok = clean(tok); let n = nrm(tok); if (!n && !EMO.test(tok)) continue; if (n && ANY.test(n)) continue;
      const own = TEMPW.find(q => q[0].test(n.split(' ')[0])), whole = drinkBy.find(q => q[0] === n); if (whole) { putD(whole[1]); continue; }
      if (own && n.includes(' ')) { w.temp = own[1]; tok = tok.replace(/^\S+\s+/, ''); n = nrm(tok); const d2 = drinkBy.find(q => q[0] === n); if (d2) { const t = w.temp; putD(d2[1]); w.temp = t; continue; } }
      if (word(n) || (!EMO.test(tok) && n.includes(' ') && n.split(' ').every(x => { const s = { b: w.base, f: w.flav.slice(), t: w.temp }, ok = word(x); if (!ok) { w.base = s.b; w.flav = s.f; w.temp = s.t; } return ok; }))) continue;
      const fx = Object.keys(FXW).find(k => nrm(FX[k][1]) === n); if (fx) { w.fx = fx; continue; }
      putF(custom(FLAV, tok));
    }
    if (!w.base && !w.flav.length && w.temp < 0) {   // nincs „Kér:” – a kimondott szövegből próbáljuk kitalálni
      const s = nrm(spoken), d = drinkBy.find(q => s.includes(q[0])); if (d) putD(d[1]); else for (const x of s.split(' ')) if (x.length > 2 && !/^(meleg|hideg)/.test(x)) word(x);
      if (!w.base && !w.flav.length) { w.any = true; w.temp = -1; }
    }
    const f = nrm(fxTxt); if (fxTxt && !ANY.test(f)) w.fx = Object.keys(FXW).find(k => FXW[k].test(f)) || custom(FX, fxTxt, eff);
    return w;
  }

  // ───── vendégek összeállítása ─────
  const HAIR = ['#2f2a22', '#8a5a2a', '#c9a24a', '#a33d2a', '#3d6b58', '#5a2a5f'], pickBy = (a, s) => a[[...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7) % a.length];
  function build(e) {
    const dir = e.dir, file = {}, url = f => ['Vendegek', ...(e.loose ? [] : [dir]), f].map(encodeURIComponent).join('/');
    for (const f of e.files) { const k = nrm(f.replace(/\.[^.]+$/, '')); if (['alap', 'jo', 'rossz', 'alom', 'pislog'].includes(k) && !file[k]) file[k] = url(f); }
    if (!file.alap && e.files.length) { const f = e.files.find(x => !['jo', 'rossz', 'alom', 'pislog'].includes(nrm(x.replace(/\.[^.]+$/, '')))) || e.files[0]; file.alap = url(f); }
    const t = parseText(e.text), r = REG.find(x => x.dir === dir), p = PASS.people.find(x => 'Betero - ' + x[1] === dir), nm = dir.replace(/^Betero - /, '').replace(/\.[^.]+$/, '');
    if (nrm(t.name) === 'sablon sanyi') t.name = '';   // a lemásolt sablonban maradt név: a mappa neve számít
    if (nrm(t.who) === 'hivatasos pelda') t.who = '';
    const G = { id: r ? r.id : dir, dir, name: t.name || (r && r.name) || (p && p[0]) || nm, who: t.who || (r && r.who) || '', story: t.story, often: t.often, bluff: t.bluff, cards: t.cards, own: !r && !p, file, look: (r && r.look) || (p && p[2]) || { skin: pickBy(['#f0cdb0', '#d8a27c', '#9c6a48', '#8fb85a', '#a7b8d8'], nm), hair: pickBy(HAIR, nm), style: pickBy(['long', 'cap', 'bun', 'short', 'hood'], nm + 'x'), cloth: pickBy(['#5a4632', '#7d3f46', '#3f5c58', '#4d4a7a'], nm + 'y'), extra: '' } };
    G.visits = t.visits.map(v => ({ ask: v.ask, ok: v.ok, no: v.no, eff: v.eff, w: parseWant(v.want, v.fx, v.ask.join(' '), v.eff) }));
    return G;
  }
  async function load() {
    try {
      const r = await fetch('__vendegek.json', { cache: 'no-store' }); if (!r.ok) throw 0; const j = await r.json(), list = j.guests.filter(e => nrm(e.dir) !== 'beka').map(build), b = j.guests.find(e => nrm(e.dir) === 'beka');
      return { live: true, guests: list, frog: b ? build(b) : null };
    } catch (e) {   // régi exe: a beépített vendégek
      const im = dir => Object.fromEntries(['alap', 'jo', 'rossz', 'alom', 'pislog'].map(f => [f, `Vendegek/${encodeURIComponent(dir)}/${f}.png`]));
      return { live: false, frog: { file: { alap: 'Vendegek/Beka/alap.png' } }, guests: REG.map(r => ({ id: r.id, dir: r.dir, name: r.name, who: r.who, story: true, often: false, own: false, file: im(r.dir), look: r.look, visits: r.visits.map(v => ({ ask: [v.ask], ok: [v.ok], no: [v.no], w: parseWant(v.d, v.fx ? FX[v.fx][1] : '', '', []) })) }))
        .concat(PASS.people.map(p => ({ id: 'Betero - ' + p[1], dir: 'Betero - ' + p[1], name: p[0], who: '', story: false, often: false, own: false, file: im('Betero - ' + p[1]), look: p[2], visits: [] }))) };
    }
  }
  return { load, parseText, parseWant, build };
})();
