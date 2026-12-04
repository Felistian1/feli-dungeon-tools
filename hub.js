'use strict';
// Főmenü: oldalbetöltéskor minden előtt megjelenik (1 = OCRC, 2 = VTT, 3 = NPC-generátor, 4 = Világ-wiki, 5 = Arcképcsarnok,
// 6 = Token-készítő, 7 = Karakterlapok, 8 = Zenelejátszó, 9 = Session-naptár, ? / F1 = Súgó).
//  • A VTT és a zenelejátszó kivételével mind eszköz-réteg (tools.js), bezárásakor vissza ide.
//  • A zenelejátszó külön böngészőablakban nyílik (tools.js → FeliMusic), a főmenü közben nyitva marad.
//  • Feli's VTT  → kampányválasztó (ha még nincs belépve, előbb a belépés, utána a kampányválasztó).
// A VTT-ből a ☰ Menü → 🏠 Főmenü gombbal lehet visszajönni. A külön játékos ablakban nem jelenik meg.
(() => {
  const overlay = document.getElementById('hubOverlay');
  if (!overlay) return;
  if (document.documentElement.classList.contains('is-player-window')) { overlay.remove(); return; }
  const api = window.FeliVTT && window.FeliVTT.api;

  // Ablakhoz igazítás: széles nézetben a héj (1180 px-es terv) arányosan akkorára áll, hogy
  // görgetés nélkül kiférjen; keskeny nézetben egy oszlop, görgethető, eredeti méretben.
  // A VTT felület-nagyítása (--ui-zoom) nem hat rá (hub.css), így 100%-os böngészőn az ablakhoz igazodik.
  const shell = overlay.querySelector('.hub-shell');
  const wide = matchMedia('(min-width: 761px) and (min-height: 480px)');
  function fit() {
    if (!shell || overlay.classList.contains('hidden')) return;
    shell.style.zoom = '';
    if (!wide.matches) return;
    const k = Math.min((window.innerWidth - 48) / shell.offsetWidth, (window.innerHeight - 60) / shell.offsetHeight);
    // 0,72 alá nem megy (különben olvashatatlan lenne), ilyenkor inkább görgethető
    let z = Math.max(0.72, Math.min(1.2, k));
    shell.style.zoom = z.toFixed(3);
    // kicsinyítve a betűk kerekítése miatt a sorok máshol törhetnek: ha így is kilóg, még egy kicsit összébb
    for (let i = 0; i < 3 && z > 0.72 && shell.getBoundingClientRect().height > window.innerHeight - 44; i++) {
      z = Math.max(0.72, z * (window.innerHeight - 56) / shell.getBoundingClientRect().height);
      shell.style.zoom = z.toFixed(3);
    }
  }
  window.addEventListener('resize', fit);
  // Ami később jelenik meg vagy nő meg (üdvözlő sáv, évszakos díszek, betűtípus), az után újra igazítunk
  if (shell && 'ResizeObserver' in window) {
    let fitT = 0, lastH = 0;
    new ResizeObserver(() => {
      if (Math.abs(shell.offsetHeight - lastH) < 6) return;
      clearTimeout(fitT);
      fitT = setTimeout(() => { fit(); lastH = shell.offsetHeight; }, 60);
    }).observe(shell);
  }

  // Felszálló parázs a háttérben (teljesítmény módban és csökkentett mozgásnál a CSS elrejti)
  const embers = document.createElement('div');
  embers.className = 'hub-embers';
  embers.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 18; i++) {
    const e = document.createElement('i');
    const size = 1.5 + Math.random() * 2.6;
    e.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;--drift:${(Math.random() * 140 - 70).toFixed(0)}px;animation-duration:${(13 + Math.random() * 16).toFixed(1)}s;animation-delay:-${(Math.random() * 26).toFixed(1)}s`;
    embers.appendChild(e);
  }
  overlay.prepend(embers);

  // Kártyák finom megdöntése és fényfolt az egér alatt (csak egérrel, csökkentett mozgásnál nem)
  if (matchMedia('(hover: hover)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    overlay.addEventListener('pointermove', e => {
      const card = e.target.closest('.hub-card');
      if (!card || document.documentElement.classList.contains('perf-mode')) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((x - 0.5) * 7).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg');
      card.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    });
    overlay.addEventListener('pointerout', e => {
      const card = e.target.closest('.hub-card');
      if (card && !card.contains(e.relatedTarget)) { card.style.removeProperty('--rx'); card.style.removeProperty('--ry'); }
    });
  }

  // A főmenü alatt az ablak címe „Feli's Dungeon Tools”; bezáráskor visszaáll a VTT saját címe.
  // Üdvözlő sáv: napszak szerinti köszönés, a következő kitűzött session (Session-naptár), a legutóbbi kampány és egy tipp.
  // Csak olvas (feli.naptar, a VTT kampánylistája); minden megnyitáskor újraszámolja.
  const TIPS = [
    ['❓', 'Súgó: <b>?</b> vagy <b>F1</b>', 'help'],
    ['🎴', 'Az OCRC-be és a wikibe egy kattintással jönnek a csarnok karakterei', 'gallery'],
    ['✨', 'Sok karakter az OCRC-ben? <b>✨ Rendezés</b> a jobb alsó sarokban', 'ocrc'],
    ['💾', 'Néha készíts teljes mentést: <b>Mentés és költözés</b> lent', null],
    ['🎲', 'A VTT-ben <b>/gmroll</b> = rejtett dobás, csak te látod', null],
    ['🎵', 'Zene: a <b>Zenék</b> mappa almappái a lejátszási listák', 'music']
  ];
  const welcome = document.getElementById('hubWelcome');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // A következő session és a visszaszámlálás. Idő nélküli sessionnél 18:00-val számol; egy elkezdett session
  // 4 óráig „most megy”, utána a következő jön.
  const RUNNING_MS = 4 * 3600e3;
  function nextSession(now) {
    try {
      const d = JSON.parse(localStorage.getItem('feli.naptar') || '{}');
      const out = Object.keys(d.sessions || {}).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().map(k => {
        const s = d.sessions[k] || {}, [y, m, dd] = k.split('-').map(Number);
        const tm = /^(\d{1,2}):(\d{2})$/.exec(String(s.time || '')) || [0, 18, 0];
        return { k, time: s.time || '', title: s.title || '', at: new Date(y, m - 1, dd, +tm[1], +tm[2]) };
      }).find(s => s.at.getTime() + RUNNING_MS > now.getTime());
      return out || null;
    } catch (e) { return null; }
  }
  function countdown(ms) {
    const min = Math.max(1, Math.round(ms / 60e3)), h = Math.floor(min / 60), m = min % 60;
    if (h >= 48) return `még ${Math.round(h / 24)} nap`;
    if (h >= 1) return `még ${h} óra${m ? ` ${m} perc` : ''}`;
    return `még ${m} perc`;
  }
  let tipIdx = 0;
  function renderWelcome(newTip = true) {
    if (!welcome) return;
    const now = new Date(), h = now.getHours();
    const hi = h < 5 || h >= 22 ? 'Szép éjszakát' : h < 10 ? 'Jó reggelt' : h < 17 ? 'Szép napot' : 'Jó estét';   // ugyanazok a határok, mint a háttéré
    const parts = [`<span class="hw-hi">${hi}, Mesélő!</span>`];
    // következő session, visszaszámlálással
    const next = nextSession(now);
    if (next) {
      const ms = next.at - now;
      const today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const days = Math.round((new Date(next.at.getFullYear(), next.at.getMonth(), next.at.getDate()) - today0) / 864e5);
      const title = next.title ? ' · ' + esc(next.title) : '';
      const tt = 'title="Megnyitás a Session-naptárban"';
      if (ms <= 0) {
        parts.push(`<button type="button" data-hub="planner" class="hw-live" ${tt}>🔥 <b>Most megy a session!</b> <small>${esc(next.time || '')}${title}</small></button>`);
      } else if (days === 0) {
        parts.push(`<button type="button" data-hub="planner" class="hw-soon" ${tt}>🎲 Ma este session: <b>${esc(next.time || '18:00')}</b> <span class="hw-cd">${countdown(ms)}</span><small>${title}</small></button>`);
      } else {
        const label = next.at.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric', weekday: 'long' });
        const when = days === 1 ? `holnap · ${countdown(ms)}` : `${days} nap múlva`;
        parts.push(`<button type="button" data-hub="planner" class="${days === 1 ? 'hw-soon' : ''}" ${tt}>🎲 Következő session: <b>${esc(label)}${next.time ? ' ' + esc(next.time) : ''}</b> <small>${when}${title}</small></button>`);
      }
    } else {
      parts.push('<button type="button" data-hub="planner" title="Session-naptár: ki mikor ér rá">🗓 Még nincs kitűzött session <small>Session-naptár</small></button>');
    }
    // legutóbbi kampány
    try {
      const list = JSON.parse(localStorage.getItem('felis-cauldron-campaigns-v1') || '[]');
      const id = localStorage.getItem('felis-cauldron-active-campaign-v1');
      const c = Array.isArray(list) && (list.find(x => x && x.id === id) || null);
      if (c && c.name) parts.push(`<button type="button" data-hub="vtt" title="Feli's VTT: kampányválasztó">📚 Legutóbbi kampány: <b>${esc(c.name)}</b></button>`);
    } catch (e) { /* nem kritikus */ }
    if (newTip) tipIdx = Math.floor(Math.random() * TIPS.length);
    const t = TIPS[tipIdx];
    parts.push(t[2] ? `<button type="button" data-hub="${t[2]}" title="Tipp">${t[0]} ${t[1]}</button>` : `<span title="Tipp">${t[0]} ${t[1]}</span>`);
    welcome.innerHTML = parts.join('');
    welcome.hidden = false;
    // utolsó automatikus mentés (automentes.js) a „Mentés és költözés” mellett
    const saveLink = overlay.querySelector('.hub-hint a[href="atkoltozes.html"]');
    if (saveLink) {
      let s = {}; try { s = JSON.parse(localStorage.getItem('feli.automentes') || '{}') || {}; } catch (e) { /* nem kritikus */ }
      let tag = overlay.querySelector('.hub-autosave');
      if (!tag) { tag = document.createElement('small'); tag.className = 'hub-autosave'; saveLink.after(tag); }
      if (s.at) {
        const d = new Date(s.at), same = d.toDateString() === now.toDateString();
        const when = same ? 'ma ' + d.toLocaleTimeString('hu-HU', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('hu-HU', { month: 'short', day: 'numeric' });
        tag.textContent = ` (automatikus mentés: ${when})`;
        tag.title = `A mentesek\\auto mappában: ${s.file || ''} – naponta egyszer magától ment, az utolsó 10 marad meg.`;
      } else { tag.textContent = ''; tag.title = ''; }
    }
    // ki van belépve (a főmenü alján), kilépéssel
    const who = document.getElementById('hubUser');
    if (who) {
      let name = '';
      try { const s = JSON.parse(localStorage.getItem('felis-cauldron-mock-session-v1') || 'null'); name = s && (s.displayName || s.username) || ''; } catch (e) { /* nem kritikus */ }
      if (!name) name = document.getElementById('mockUserName')?.textContent || '';
      // who.innerHTML = name ? `👤 ${esc(name)} · <a href="#" data-hub="logout" title="Kilépés, és belépés más fiókkal">Kilépés</a>` : '';   // belépés kikapcsolva
      who.innerHTML = '';
      who.hidden = true;   // belépés kikapcsolva (eredetileg: who.hidden = !name;)
    }
  }

  // Napszakos háttér: reggel hajnalpír, nappal meleg aranyfény, este parázs (az eredeti), éjjel holdfény csillagokkal.
  const stars = document.createElement('div');
  stars.className = 'hub-stars'; stars.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 70; i++) {
    const s = document.createElement('i'), size = Math.random() < .15 ? 2.2 : 1.2;
    s.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 62).toFixed(1)}%;width:${size}px;height:${size}px;animation-duration:${(2.5 + Math.random() * 4).toFixed(1)}s;animation-delay:-${(Math.random() * 6).toFixed(1)}s`;
    stars.appendChild(s);
  }
  overlay.prepend(stars);
  // Karácsonyi időszak (november 30. – december 31.): hóesés és fényfüzér a cím alatt (januárban magától eltűnik).
  const snow = document.createElement('div');
  snow.className = 'hub-snow'; snow.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 46; i++) {
    const f = document.createElement('i'), s = 2 + Math.random() * 4;
    f.style.cssText = `left:${(Math.random() * 100).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;--sway:${(Math.random() * 60 - 30).toFixed(0)}px;opacity:${(.35 + Math.random() * .5).toFixed(2)};animation-duration:${(9 + Math.random() * 12).toFixed(1)}s,${(3 + Math.random() * 3).toFixed(1)}s;animation-delay:-${(Math.random() * 20).toFixed(1)}s,-${(Math.random() * 6).toFixed(1)}s`;
    snow.appendChild(f);
  }
  overlay.prepend(snow);
  const head = overlay.querySelector('.hub-head');
  if (head) {
    const lights = document.createElement('div');
    lights.className = 'hub-lights'; lights.setAttribute('aria-hidden', 'true');
    const cols = ['#ff5a4f', '#ffd25a', '#5fd38a', '#6bb6ff', '#ff8fd0'];
    for (let i = 0; i < 26; i++) { const b = document.createElement('i'); b.style.setProperty('--c', cols[i % cols.length]); b.style.animationDelay = `-${((i * 0.37) % 2.4).toFixed(2)}s`; lights.appendChild(b); }
    head.appendChild(lights);
  }
  // Húsvét vasárnapja (Gauss–Meeus-féle számítás, Gergely-naptár)
  function easterSunday(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  // A debug képernyő (hub-fun.js) ideiglenesen felülírhatja a témát és a napszakot: window.FeliHubDebug = { season, time }
  function seasonFor(now) {
    const m = now.getMonth(), d = now.getDate(), md = (m + 1) * 100 + d, inR = (a, b) => md >= a && md <= b;
    const es = easterSunday(now.getFullYear()), day = new Date(now.getFullYear(), m, d), diff = Math.round((day - es) / 864e5);
    if (md === 416) return 'szulinap';                 // Elenora (és a Mester) születésnapja
    if (inR(314, 315)) return 'marc15';                // nemzeti ünnep: kokárda, nemzeti színek
    if (diff >= -2 && diff <= 1) return 'husvet';      // nagypéntektől húsvéthétfőig
    return (m === 11 || md >= 1130) ? 'tel' : inR(101, 106) ? 'ujev' : inR(210, 214) ? 'valentin'
      : inR(320, 531) ? 'tavasz' : inR(621, 831) ? 'nyar' : inR(923, 1019) ? 'osz' : inR(1020, 1102) ? 'halloween' : '';
  }
  function applyTimeOfDay() {
    const now = new Date(), h = now.getHours(), dbg = window.FeliHubDebug || {};
    overlay.dataset.time = dbg.time || (h >= 5 && h < 10 ? 'reggel' : h >= 10 && h < 17 ? 'nappal' : h >= 17 && h < 22 ? 'este' : 'ejjel');
    // Éjféli tinta: 0:00–0:13 között a kártyákon csöpög a tinta, Elenora suttog (hub-fun.js)
    overlay.classList.toggle('hub-midnight', dbg.time ? dbg.midnight === true : (h === 0 && now.getMinutes() < 13));
    // Ünnepi és évszakos témák egész évben (a hub-snow réteg részecskéi az évszakhoz igazodnak):
    //   karácsony nov. 30 – dec. 31 (hó + fényfüzér) · újév jan. 1–6 (arany csillámok) · Valentin febr. 10–14 (szívek)
    //   március 14–15. (kokárda, nemzeti színű zászlófüzér) · húsvét nagypéntek – húsvéthétfő (tojások, nyuszi)
    //   április 16. Elenora születésnapja (lufik, torta a logón) · tavasz márc. 20 – máj. 31 (szirmok)
    //   nyár jún. 21 – aug. 31 (szentjánosbogarak) · ősz szept. 23 – okt. 19 (falevelek) · Halloween okt. 20 – nov. 2 (denevérek, tökök)
    const season = dbg.season != null ? dbg.season : seasonFor(now);
    if (season) overlay.dataset.season = season; else delete overlay.dataset.season;
    overlay.classList.toggle('hub-xmas', season === 'tel');
    document.dispatchEvent(new CustomEvent('feli:hub-season', { detail: { season } }));
  }

  // Élő logó: egér fölötte = forr az üst (buborékok, gőz), kattintás = szikraeső. Teljesítmény módban / csökkentett mozgásnál nincs.
  const logo = overlay.querySelector('.hub-logo');
  const calm = () => document.documentElement.classList.contains('perf-mode') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function puff(cls, css, life) {
    const p = document.createElement('i'); p.className = cls; p.style.cssText = css;
    logo.appendChild(p); setTimeout(() => p.remove(), life);
  }
  let boil = 0;
  function bubble() {
    const x = 34 + Math.random() * 32, s = 4 + Math.random() * 7, d = 900 + Math.random() * 900;
    puff('hub-bub', `left:${x}%;width:${s}px;height:${s}px;--dx:${(Math.random() * 24 - 12).toFixed(0)}px;animation-duration:${d}ms`, d);
    if (Math.random() < .35) puff('hub-steam', `left:${30 + Math.random() * 40}%;--dx:${(Math.random() * 30 - 15).toFixed(0)}px`, 2200);
  }
  // Titkos jutalom: a program számolja a kitöréseket (feli.kitoresek), és bizonyos számoknál címet ad.
  const AWARDS = {
    1: ['🔥', 'Felforraltad az üstöt!', 'Az első kitörésed.'],
    3: ['🔥', 'Már harmadszor!', 'Az üst kezd megkedvelni.'],
    5: ['⚗️', 'Üstkavaró', 'Öt kitörés: hivatalosan is.'],
    10: ['🧙', 'Üstmester', 'Tíz kitörés. Feli büszke rád.'],
    25: ['🌋', 'A Könyvtár tűzoltói már ismernek', 'Huszonöt kitörés.'],
    50: ['🐉', 'Az Örök Láng Őrzője', 'Ötven kitörés.'],
    100: ['👑', 'Legenda', 'Száz kitörés. Ezt senki nem fogja elhinni.']
  };
  const eruptions = () => { try { return parseInt(localStorage.getItem('feli.kitoresek'), 10) || 0; } catch (e) { return 0; } };
  // 🏆 Kitörés-vitrin: a megszerzett címek; a még meg nem szerzettek lakattal, csak a szükséges szám látszik.
  // A link csak az első kitörés után jelenik meg (addig titok).
  // 📖 Könyvfogó: a főmenün néha átrepülő könyvek elkapása (hub-fun.js számolja: feli.konyvfogo)
  const BOOK_AWARDS = {
    1: ['📖', 'Könyvfogó', 'Elkaptad az első szökevény könyvet.'],
    5: ['📚', 'Lapozó Vadász', 'Öt könyv vissza a polcra.'],
    10: ['🦋', 'A Repülő Könyvek Réme', 'Tíz könyv. Már szólnak egymásnak, ha jössz.'],
    25: ['🧺', 'A Polcok Pásztora', 'Huszonöt könyv terelve haza.'],
    50: ['🗝', 'Elenora Segédkönyvtárosa', 'Ötven könyv. Elenora sütit tett félre neked.']
  };
  const booksCaught = () => { try { return parseInt(localStorage.getItem('feli.konyvfogo'), 10) || 0; } catch (e) { return 0; } };
  // 🐈‍⬛ Macskasimogató: a főmenü alján néha átsétáló könyvtári cica megsimogatása (hub-fun.js: feli.macska)
  const CAT_AWARDS = {
    1: ['🐾', 'Macskasimogató', 'A könyvtári cica megengedte, hogy megsimogasd.'],
    5: ['💤', 'Dorombolás-mester', 'Öt simogatás. A cica már nem fut el.'],
    15: ['🧶', 'A Cica Kedvence', 'Tizenöt simogatás. Néha direkt erre jár.'],
    30: ['👑', 'Macskák Barátja', 'Harminc simogatás. A Könyvtár összes cicája ismer.']
  };
  const catsPetted = () => { try { return parseInt(localStorage.getItem('feli.macska'), 10) || 0; } catch (e) { return 0; } };
  function updateVitrinLink() {
    const a = overlay.querySelector('[data-hub="vitrin"]');
    if (a) { const n = eruptions(), b = booksCaught(), c = catsPetted(); a.parentElement.style.display = n || b || c ? '' : 'none'; a.title = `Vitrin – ${n} kitörés, ${b} elkapott könyv, ${c} simogatás`; }
  }
  function vitrinList(table, n, unit) {
    return `<ul class="hv-list">${Object.keys(table).map(Number).sort((a, b) => a - b).map(k => {
      const [ic, t, d] = table[k], got = n >= k;
      return got ? `<li class="got"><span class="ic">${ic}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span><em>${k}.</em></li>`
        : `<li class="locked"><span class="ic">🔒</span><span><b>???</b><small>${k} ${unit}</small></span><em>${k}.</em></li>`;
    }).join('')}</ul>`;
  }
  function showVitrin() {
    const n = eruptions(), b = booksCaught(), c = catsPetted();
    hubDialog(`<h2>🏆 Vitrin</h2>
      <p class="hw-sub">🔥 Kitörések: <b>${n}</b> · 📖 Elkapott könyvek: <b>${b}</b> · 🐾 Simogatások: <b>${c}</b></p>
      <h3 class="hv-h">🔥 Kitörés-címek</h3>${vitrinList(AWARDS, n, 'kitörésnél')}
      <p class="hw-sub hv-how">Tipp: kattints gyorsan tízszer a logóra.</p>
      ${b ? `<h3 class="hv-h">📖 Könyvfogó-címek</h3>${vitrinList(BOOK_AWARDS, b, 'elkapott könyvnél')}<p class="hw-sub hv-how">A szökevény könyvek néha átrepülnek a főmenün – kattints rájuk.</p>` : ''}
      ${c ? `<h3 class="hv-h">🐾 Macskasimogató-címek</h3>${vitrinList(CAT_AWARDS, c, 'simogatásnál')}<p class="hw-sub hv-how">A könyvtári cica néha átsétál a főmenü alján.</p>` : ''}
      <div class="hw-acts"><button type="button" class="hw-ok">Bezárás</button></div>`);
  }
  let eruptFn = null;   // a debug képernyőnek (hub-fun.js)
  if (logo) {
    logo.addEventListener('pointerenter', () => { if (calm() || boil) return; logo.classList.add('boil'); bubble(); boil = setInterval(bubble, 140); });
    logo.addEventListener('pointerleave', () => { clearInterval(boil); boil = 0; logo.classList.remove('boil'); });
    let awardEl = null, awardT = 0;
    function eruptionAward() {
      let n = 0;
      try { n = (parseInt(localStorage.getItem('feli.kitoresek'), 10) || 0) + 1; localStorage.setItem('feli.kitoresek', String(n)); } catch (e) { n = 1; }
      const a = AWARDS[n];
      if (!awardEl) { awardEl = document.createElement('div'); awardEl.className = 'hub-award'; awardEl.setAttribute('role', 'status'); overlay.appendChild(awardEl); }
      awardEl.classList.toggle('big', !!a);
      awardEl.innerHTML = a ? `<span class="ic">${a[0]}</span><span><b>${esc(a[1])}</b><small>${esc(a[2])}</small></span>` : `<span class="ic">🔥</span><span><b>Kitörés #${n}</b></span>`;
      awardEl.classList.remove('show'); void awardEl.offsetWidth; awardEl.classList.add('show');
      clearTimeout(awardT); awardT = setTimeout(() => awardEl.classList.remove('show'), a ? 4200 : 2200);
      updateVitrinLink();
    }

    // Gyors egymás utáni kattintások: egyre jobban izzik és remeg; a 10.-re kitör.
    let heat = 0, heatT = 0, erupting = false;
    const ERUPT_AT = 10;
    function erupt() {
      erupting = true; heat = 0; logo.style.removeProperty('--heat');
      logo.classList.remove('hot'); logo.classList.add('erupt');
      try { window.FeliSound?.play('eruption'); } catch (err) { /* hang nélkül is megy */ }
      setTimeout(eruptionAward, 700);
      const r = logo.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * .35;
      const layer = document.createElement('div'); layer.className = 'hub-eruption'; layer.setAttribute('aria-hidden', 'true');
      const flash = document.createElement('div'); flash.className = 'hub-flash'; flash.style.setProperty('--x', cx + 'px'); flash.style.setProperty('--y', cy + 'px');
      layer.appendChild(flash);
      const W = innerWidth, H = innerHeight;
      for (let i = 0; i < 140; i++) {
        const p = document.createElement('i');
        const flame = i % 5 === 0, size = flame ? 10 + Math.random() * 14 : 3 + Math.random() * 6;
        p.className = flame ? 'flame' : (i % 3 ? 'spark' : 'spark green');
        p.style.cssText = `left:${cx}px;top:${cy}px;width:${size}px;height:${size}px`;
        layer.appendChild(p);
        // felfelé-oldalra kilőve, majd gravitációval vissza: ívpálya három ponttal
        const a = -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.5, v = (.35 + Math.random() * .75) * Math.max(W, H) * .55;
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v, fall = H * (.5 + Math.random() * .6);
        const dur = 1400 + Math.random() * 1400;
        p.animate([
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(calc(-50% + ${vx * .55}px), calc(-50% + ${vy * .7}px)) scale(1)`, opacity: 1, offset: .35 },
          { transform: `translate(calc(-50% + ${vx}px), calc(-50% + ${vy * .4 + fall}px)) scale(.2)`, opacity: 0 }
        ], { duration: dur, delay: Math.random() * 260, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'both' });
      }
      overlay.appendChild(layer);
      // rengés: külön „translate” mozgás, így a héj saját (beúszó) animációjához nem nyúl
      if (shell && shell.animate) shell.animate(
        [[0, 0], [-9, 5], [8, -6], [-7, -4], [6, 5], [-4, 2], [3, -2], [-1, 1], [0, 0]].map(([x, y]) => ({ translate: `${x}px ${y}px` })),
        { duration: 900, easing: 'linear' });
      setTimeout(() => { layer.remove(); logo.classList.remove('erupt'); erupting = false; }, 3200);
    }
    eruptFn = () => { if (!erupting) erupt(); };
    logo.addEventListener('click', () => {
      if (calm() || erupting) return;
      heat++; clearTimeout(heatT);
      heatT = setTimeout(() => { heat = 0; logo.style.removeProperty('--heat'); logo.classList.remove('hot'); }, 1600);   // ha abbahagyod, lehűl
      if (heat >= ERUPT_AT) { clearTimeout(heatT); erupt(); return; }
      if (heat >= 3) { logo.classList.add('hot'); logo.style.setProperty('--heat', (heat / ERUPT_AT).toFixed(2)); }
      for (let i = 0; i < 26; i++) {
        const a = (Math.PI * 2 * i) / 26 + Math.random() * .3, r = 70 + Math.random() * 70;
        puff('hub-spark', `--sx:${(Math.cos(a) * r).toFixed(0)}px;--sy:${(Math.sin(a) * r - 30).toFixed(0)}px;animation-duration:${700 + Math.random() * 500}ms`, 1300);
      }
      logo.classList.remove('pop'); void logo.offsetWidth; logo.classList.add('pop');
    });
  }

  // Amíg a főmenü látszik: percenként frissül a visszaszámlálás és a napszak.
  let ticker = 0;
  function startTicker() {
    clearInterval(ticker);
    ticker = setInterval(() => { if (overlay.classList.contains('hidden')) { clearInterval(ticker); return; } renderWelcome(false); applyTimeOfDay(); }, 30e3);
  }

  let vttTitle = null;
  function show() {
    applyTimeOfDay();
    decorateCards();
    setTimeout(() => { if (typeof maybeWhatsNew === "function") maybeWhatsNew(); }, 900);
    renderWelcome();
    startTicker();
    updateVitrinLink();
    elenoraSay(false);
    if (document.title !== "Feli's Dungeon Tools") { vttTitle = document.title; document.title = "Feli's Dungeon Tools"; }
    else if (!vttTitle && window.__feliVttTitle) vttTitle = window.__feliVttTitle;   // a belépő már átírta
    overlay.classList.remove('hidden', 'leaving');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('hub-open');
    fit();
    setTimeout(() => overlay.querySelector('.hub-card')?.focus({ preventScroll: true }), 80);
  }

  function hide() {
    if (overlay.classList.contains('hidden')) return;
    if (vttTitle && document.title === "Feli's Dungeon Tools") document.title = vttTitle;
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('hub-open');
    const done = () => { overlay.classList.add('hidden'); overlay.classList.remove('leaving'); };
    if (document.documentElement.classList.contains('perf-mode') || matchMedia('(prefers-reduced-motion: reduce)').matches) { done(); return; }
    overlay.classList.add('leaving');
    setTimeout(done, 280);
  }

  // ===== Közös kereső: wiki, OCRC, Arcképcsarnok, Karakterlapok (csak olvasás; találatra az adott eszköz az adott elemre nyílik) =====
  const searchInput = document.getElementById('hubSearchInput');
  const results = document.getElementById('hubResults');
  const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const idbAllOf = (dbName, store) => new Promise(res => {
    let created = false, r;
    try { r = indexedDB.open(dbName); } catch (e) { res([]); return; }
    r.onupgradeneeded = () => { created = true; r.transaction.abort(); };
    r.onerror = () => res([]);
    r.onsuccess = () => {
      const db = r.result;
      if (created || !db.objectStoreNames.contains(store)) { db.close(); res([]); return; }
      try { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => { db.close(); res(q.result || []); }; q.onerror = () => { db.close(); res([]); }; }
      catch (e) { db.close(); res([]); }
    };
  });
  const lsJson = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  let searchIndex = null, indexAt = 0;
  async function buildIndex() {
    if (searchIndex && Date.now() - indexAt < 20000) return searchIndex;
    const items = [];
    // Világ-wiki
    for (const wid of lsJson('lore.index.v1') || []) {
      const w = lsJson('lore.world.v1.' + wid); if (!w || !Array.isArray(w.pages)) continue;
      for (const p of w.pages) items.push({ src: 'wiki', icon: '📖', title: p.title, sub: `Világ-wiki · ${w.name}`, text: [p.title, (p.tags || []).join(' '), p.body].join(' '), open: { tool: 'wiki', msg: { type: 'feli-wiki-open', title: p.title, cat: p.cat } } });
    }
    // OCRC
    for (const cid of lsJson('ocrel.index.v2') || []) {
      const ch = lsJson('ocrel.chart.v2.' + cid); if (!ch || !Array.isArray(ch.chars)) continue;
      for (const c of ch.chars) items.push({ src: 'ocrc', icon: '🕸', title: c.name || 'Névtelen', sub: `OCRC · ${ch.name}${c.title ? ' · ' + c.title : ''}`, text: [c.name, c.title, c.desc, (c.fields || []).map(f => f.k + ' ' + f.v).join(' ')].join(' '), open: { tool: 'ocrc', msg: { type: 'feli-ocrc-focus', chart: ch.id, char: c.id } } });
      for (const ev of (ch.timeline && ch.timeline.events) || []) items.push({ src: 'ocrc', icon: '⏳', title: ev.title || 'Esemény', sub: `OCRC idővonal · ${ch.name} · ${ev.year}`, text: [ev.title, ev.desc, ev.date].join(' '), open: { tool: 'ocrc', msg: { type: 'feli-ocrc-focus', chart: ch.id, char: '' } } });
    }
    // Arcképcsarnok
    for (const g of await idbAllOf('karakterkartyak', 'chars')) items.push({ src: 'gallery', icon: '🎴', title: g.name || 'Névtelen', sub: `Arcképcsarnok${g.epithet ? ' · ' + g.epithet : g.race || g.role ? ' · ' + [g.race, g.role].filter(Boolean).join(' · ') : ''}`, text: [g.name, g.epithet, g.race, g.role, g.home, g.desc, g.ability, g.note, (g.tags || []).join(' ')].join(' '), open: { tool: 'gallery', msg: { type: 'feli-gallery-open', id: g.id } } });
    // Karakterlapok
    for (const s of await idbAllOf('feli-karakterlapok', 'sheets')) items.push({ src: 'sheets', icon: '📜', title: s.name || 'Névtelen lap', sub: `Karakterlap${s.race || s.cls || s.class ? ' · ' + [s.race, s.cls || s.class].filter(Boolean).join(' · ') : ''}`, text: [s.name, s.race, s.cls, s.class, s.player].join(' '), open: { tool: 'sheets', msg: { type: 'feli-sheet-open', id: s.id } } });
    items.forEach(it => { it.ft = fold(it.title); it.fx = fold(it.text); });
    searchIndex = items; indexAt = Date.now();
    return items;
  }
  let selIdx = -1, shown = [];
  function openResult(it) {
    if (!it || !window.FeliTools) return;
    results.hidden = true; searchInput.value = '';
    markLast(it.open.tool);
    hide();
    window.FeliTools.open(it.open.tool, { onClose: show });
    window.FeliTools.send(it.open.tool, it.open.msg);
  }
  function drawResults() {
    results.replaceChildren();
    if (!shown.length) { results.innerHTML = '<div class="hr-empty">Nincs találat.</div>'; return; }
    shown.forEach((it, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hr-item' + (i === selIdx ? ' on' : '');
      b.innerHTML = `<span class="ic">${it.icon}</span><span class="tx"><b>${esc(it.title)}</b><small>${esc(it.sub)}</small></span>`;
      b.addEventListener('click', () => openResult(it));
      results.appendChild(b);
    });
  }
  let searchT = 0;
  async function runSearch() {
    const words = fold(searchInput.value).split(/\s+/).filter(w => w.length > 1);
    if (!words.length) { results.hidden = true; return; }
    const items = await buildIndex();
    shown = items.filter(it => words.every(w => it.fx.includes(w)))
      .map(it => ({ it, score: words.reduce((s, w) => s + (it.ft.startsWith(w) ? 4 : it.ft.includes(w) ? 2 : 0), 0) }))
      .sort((a, b) => b.score - a.score || a.it.title.localeCompare(b.it.title, 'hu')).slice(0, 30).map(x => x.it);
    selIdx = shown.length ? 0 : -1;
    drawResults(); results.hidden = false;
  }
  if (searchInput) {
    searchInput.addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(runSearch, 120); });
    searchInput.addEventListener('focus', () => { searchIndex = null; if (searchInput.value.trim()) runSearch(); });
    searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (searchInput.value) { searchInput.value = ''; results.hidden = true; } else searchInput.blur(); e.preventDefault(); return; }
      if (results.hidden || !shown.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); selIdx = (selIdx + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length; drawResults(); results.children[selIdx]?.scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); openResult(shown[selIdx]); }
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#hubSearch')) results.hidden = true; });
  }

  // ===== 📚 Végtelen Könyvtár kapcsoló: az Atlasz kártya (és a VTT menüjében az Atlasz gomb) csak bekapcsolva látszik =====
  // Alapból KI van kapcsolva; a beállítás megmarad (feli.hub.vegtelenKonyvtar = '1').
  const VK_KEY = 'feli.hub.vegtelenKonyvtar';
  function vkOn() { try { return localStorage.getItem(VK_KEY) === '1'; } catch (e) { return false; } }
  function applyVk() {
    const on = vkOn();
    const card = overlay.querySelector('.hub-card[data-hub="atlas"]');
    if (card) card.hidden = !on;
    overlay.querySelector('.hub-grid')?.classList.toggle('with-atlas', on);
    const t = document.getElementById('hubVkToggle');
    if (t) { t.setAttribute('aria-pressed', on ? 'true' : 'false'); t.classList.toggle('on', on); t.textContent = on ? '📚 Végtelen Könyvtár: be' : '📚 Végtelen Könyvtár'; }
    const mb = document.getElementById('openAtlasBtn');
    if (mb) mb.style.display = on ? '' : 'none';
    fit();
  }
  document.getElementById('hubVkToggle')?.addEventListener('click', () => {
    try { localStorage.setItem(VK_KEY, vkOn() ? '0' : '1'); } catch (e) { /* nem kritikus */ }
    applyVk();
    if (vkOn()) overlay.querySelector('.hub-card[data-hub="atlas"]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  applyVk();

  // „Legutóbb”: a legutóbb megnyitott eszköz kártyáján kis címke (feli.hub.last)
  const KEYS = { ocrc: 1, vtt: 2, npc: 3, wiki: 4, gallery: 5, token: 6, sheets: 7, music: 8, planner: 9, atlas: '0' };
  function markLast(id) { try { localStorage.setItem('feli.hub.last', id); } catch (e) { /* nem kritikus */ } }
  function decorateCards() {
    let last = ''; try { last = localStorage.getItem('feli.hub.last') || ''; } catch (e) { /* nem kritikus */ }
    overlay.querySelectorAll('.hub-card[data-hub]').forEach(card => {
      const id = card.dataset.hub;
      if (KEYS[id] && !card.querySelector('.hub-key')) {
        const k = document.createElement('span'); k.className = 'hub-key'; k.textContent = KEYS[id];
        k.title = `Billentyű: ${KEYS[id]}`; k.setAttribute('aria-hidden', 'true'); card.appendChild(k);
      }
      card.classList.toggle('is-last', id === last);
      let tag = card.querySelector('.hub-last');
      if (id === last && !tag) { tag = document.createElement('span'); tag.className = 'hub-last'; tag.textContent = 'legutóbb'; card.appendChild(tag); }
      else if (id !== last && tag) tag.remove();
    });
  }

  function openVtt() {
    markLast('vtt');
    hide();
    // Belépve: rögtön a kampányválasztó. Nincs belépve: a belépő ablak látszik, a belépés után jön a kampányválasztó.
    if (api && api.isLoggedIn && api.isLoggedIn()) api.showCampaignScreen && api.showCampaignScreen();
  }

  function openTool(id) {
    if (!window.FeliTools) return;
    if (KEYS[id] || id === 'books') markLast(id);
    hide();
    window.FeliTools.open(id, { onClose: show });
  }
  const openOcrc = () => openTool('ocrc');
  const openNpc = () => openTool('npc');
  const openWiki = () => openTool('wiki');
  const openGallery = () => openTool('gallery');
  const openToken = () => openTool('token');
  const openSheets = () => openTool('sheets');
  const openPlanner = () => openTool('planner');
  const openHelp = () => openTool('help');

  overlay.addEventListener('click', e => {
    const card = e.target.closest('[data-hub]');
    if (!card) return;
    if (card.dataset.hub === 'help') { e.preventDefault(); openHelp(); }
    else if (card.dataset.hub === 'ocrc') openOcrc();
    else if (card.dataset.hub === 'npc') openNpc();
    else if (card.dataset.hub === 'wiki') openWiki();
    else if (card.dataset.hub === 'gallery') openGallery();
    else if (card.dataset.hub === 'token') openToken();
    else if (card.dataset.hub === 'sheets') openSheets();
    else if (card.dataset.hub === 'planner') openPlanner();
    else if (card.dataset.hub === 'music') { markLast('music'); decorateCards(); window.FeliMusic && window.FeliMusic.open(); }   // külön ablak, a főmenü marad
    else if (card.dataset.hub === 'whatsnew') { e.preventDefault(); showWhatsNew(); }
    else if (card.dataset.hub === 'restore') { e.preventDefault(); showRestore(); }
    else if (card.dataset.hub === 'vitrin') { e.preventDefault(); showVitrin(); }
    else if (card.dataset.hub === 'elenora') { e.preventDefault(); elenoraSay(true); }
    else if (card.dataset.hub === 'elenora-off') { e.preventDefault(); elenoraOff(); }
    else if (['scroll', 'tables', 'plan', 'city', 'world', 'atlas', 'books'].includes(card.dataset.hub)) openTool(card.dataset.hub);
    else if (card.dataset.hub === 'logout') { e.preventDefault(); document.getElementById('mockLogoutBtn')?.click(); }
    else if (card.dataset.hub !== 'vtt') return;   // ismeretlen: nem visz a VTT-be
    else openVtt();
  });
  // Billentyűzet: 1–9 a kártyák (lásd fent), nyilak a kártyák között. Amíg a főmenü látszik,
  // a VTT gyorsbillentyűi nem kapják meg a leütést (capture fázis).
  window.addEventListener('keydown', e => {
    if (overlay.classList.contains('hidden') || overlay.classList.contains('leaving')) return;
    if (overlay.querySelector('.hub-whatsnew')) { e.stopPropagation(); return; }
    // a keresőben gépelve a számok és betűk a keresőé (a VTT sem kapja meg őket)
    if (e.target && e.target.id === 'hubSearchInput') { e.stopPropagation(); return; }
    if (e.key === '/') { e.preventDefault(); e.stopPropagation(); searchInput?.focus(); return; }
    if (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); return; }
    e.stopPropagation();
    if (e.key === '1') openOcrc();
    else if (e.key === '2') openVtt();
    else if (e.key === '3') openNpc();
    else if (e.key === '4') openWiki();
    else if (e.key === '5') openGallery();
    else if (e.key === '6') openToken();
    else if (e.key === '7') openSheets();
    else if (e.key === '8') { markLast('music'); decorateCards(); window.FeliMusic && window.FeliMusic.open(); }
    else if (e.key === '9') openPlanner();
    else if (e.key === '0' && vkOn()) openTool('atlas');
    else if (e.key === '?' || e.key === 'F1') { e.preventDefault(); openHelp(); }
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      const cards = [...overlay.querySelectorAll('.hub-card')];
      const i = cards.indexOf(document.activeElement);
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : cards.length - 1;
      cards[i < 0 ? 0 : (i + step) % cards.length].focus();
      e.preventDefault();
    }
  }, true);

  // Verziószám a főmenü jobb alsó sarkában. Új verziónál csak ezt kell átírni (és a FEJLESZTESEK.md tetejét).
  const VERSION = { num: '2.5', label: 'béta', date: '2026-12-03' };
  window.FeliVersion = VERSION;

  // „Mi változott?”: új kiadás után a főmenü egyszer magától megmutatja (feli.seenRelease), a hub-hint linkjéről bármikor.
  // Új kiadásnál: RELEASE.id-t átírni, és a listát cserélni.
  const RELEASE = {
    id: '2026-12-03',
    title: 'Újdonságok – v2.5',
    items: [
      ['🌍', 'Világtérkép-generátor', 'Egész világ egy kattintásra: folyók, éghajlati övek, országok, városok, forgatható glóbusz, kinagyítható régiók. A városra kattintva a Városgenerátor megrajzolja.'],
      ['📍', 'Városok helyekkel és vízzel', 'A Városgenerátorban folyó, tengerpart és kikötő, és kattintható fogadók, templomok, műhelyek. Minden mehet a wikibe, onnan vissza a térképre.'],
      ['📕', 'Könyvespolc', 'A „PDF BOOKS” mappa könyvei azonnal, élesen: lapozás, könyvjelzők és keresés az összes könyvben.'],
      ['👹', 'Szörny a könyvből a térképre', 'A könyv statblokkjából kész token: HP, AC, támadások, a lapja képe, és ha kéred, a rajza is.'],
      ['🏰', 'Városgenerátor', 'Középkori város egy kattintásra: jelenet háttere, handout vagy wiki-borító. A „További eszközök” sorban.'],
      ['🎵', 'Zene rögtön a VTT-ből', 'A fejléc 🎵 gombjából indul, nem kell hozzá külön ablak.'],
      ['🖥', 'SCPNET', 'Elenora szerint van egy gép, ami nincs a katalógusban… Négy javítással: a fertőzés állása is megmarad.'],
      ['🐛', 'Könyvmoly és Elenora firkái', 'Olvasás közben néha feltűnnek. A polcon a 🖍 Mókák gombbal kikapcsolhatók.'],
      ['🏠', 'A főmenü mindig kifér', 'Laptopon is görgetés nélkül, egyforma kártyákkal, Atlasszal együtt is.'],
      ['🖱', 'Saját egérmutató', 'Sötét nyíl aranyszegéllyel az egész programban.'],
      ['🐞', 'Főbugvadász-javítás', 'Egy repülő könyv már csak egyszer számít, akárhányszor kattintasz rá.']
    ]
  };
  function showWhatsNew() {
    const ov = document.createElement('div');
    ov.className = 'hub-whatsnew'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="hw-box"><h2>✨ ${esc(RELEASE.title)}</h2><p class="hw-sub">v${esc(VERSION.num)} ${esc(VERSION.label)}</p><ul>${
      RELEASE.items.map(([ic, t, d]) => `<li><span class="ic">${ic}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></li>`).join('')
    }</ul><div class="hw-acts"><button type="button" data-hub="help" class="hw-help">❓ Súgó</button><button type="button" class="hw-ok">Rendben</button></div></div>`;
    const close = () => { ov.remove(); try { localStorage.setItem('feli.seenRelease', RELEASE.id); } catch (e) { /* nem kritikus */ } };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.hw-ok') || e.target.closest('.hw-help')) close(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    overlay.appendChild(ov);
    setTimeout(() => ov.querySelector('.hw-ok')?.focus(), 30);
  }
  // Közös ablakkeret a főmenü kis ablakaihoz (Mi változott?, Visszaállítás, Vitrin…): Esc / háttérkattintás bezárja.
  function hubDialog(html, onClose) {
    const ov = document.createElement('div');
    ov.className = 'hub-whatsnew'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.innerHTML = `<div class="hw-box">${html}</div>`;
    let locked = false;
    const close = () => { if (locked) return; ov.remove(); onClose && onClose(); };
    ov.addEventListener('click', e => { if (e.target === ov || e.target.closest('.hw-ok')) close(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    overlay.appendChild(ov);
    setTimeout(() => ov.querySelector('.hw-ok')?.focus(), 30);
    return { el: ov, close, lock: v => { locked = v; } };
  }

  // 🔄 Visszaállítás: az automatikus mentések (mentesek\auto) listája, egy kattintással vissza
  async function showRestore() {
    const B = window.FeliAutoBackup;
    const dlg = hubDialog(`<h2>🔄 Visszaállítás</h2><p class="hw-sub">Az automatikus mentések (mentesek\\auto). Visszaállítás előtt a mostani állapotról is készül egy mentés, így ez is visszavonható.</p>
      <ul class="hr-list"><li><span class="ic">⏳</span><span><b>Mentések betöltése…</b></span></li></ul><p class="hr-log" hidden></p>
      <div class="hw-acts"><a href="atkoltozes.html" class="hr-file">💾 Fájlból (Mentés és költözés)</a><button type="button" class="hw-ok">Bezárás</button></div>`);
    const ul = dlg.el.querySelector('.hr-list'), logEl = dlg.el.querySelector('.hr-log');
    const log = (t, cls) => { logEl.hidden = false; logEl.textContent = t; logEl.className = 'hr-log' + (cls ? ' ' + cls : ''); };
    let files = [];
    try {
      if (!B || !B.list) throw new Error('nincs');
      files = await B.list();
    } catch (e) {
      ul.innerHTML = `<li><span class="ic">⚠</span><span><b>A mentések listája nem érhető el.</b><small>Ehhez a programot az exével kell indítani (régi exe esetén egyszer újra kell indítani). Fájlból a „Mentés és költözés” oldalon tudsz visszatölteni.</small></span></li>`;
      return;
    }
    if (!files.length) { ul.innerHTML = `<li><span class="ic">📭</span><span><b>Még nincs automatikus mentés.</b><small>Naponta egyszer, induláskor magától készül.</small></span></li>`; return; }
    const fmt = f => {
      const m = /(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})/.exec(f.name);
      const d = m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : new Date(f.time);
      return d.toLocaleString('hu-HU', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
    };
    ul.innerHTML = files.map((f, i) => `<li><span class="ic">${i === 0 ? '🆕' : '🗂'}</span><span><b>${esc(fmt(f))}</b><small>${(f.size / 1048576).toFixed(1)} MB · ${esc(f.name)}</small></span><button type="button" class="hr-go" data-name="${esc(f.name)}">Visszaállítás</button></li>`).join('');
    ul.addEventListener('click', e => {
      const btn = e.target.closest('.hr-go');
      if (!btn) return;
      // a visszaállítás külön oldalon fut, mert itt a VTT nyitva tartja az adatbázisait
      dlg.lock(true);
      log('Visszaállítás megnyitása…');
      location.href = 'atkoltozes.html?auto=' + encodeURIComponent(btn.dataset.name);
    });
  }
  window.FeliRestore = showRestore;

  // 📚 Elenora, a Végtelen Könyvtár Könyvtárosa a bal alsó sarokban: minden megnyitáskor mond valamit (tipp vagy csak úgy).
  // Az arcára kattintva újat mond; a × elrejti a buborékot (feli.hub.elenora = 'off'), az arcra kattintva visszajön.
  const ELENORA = [
    'A történetek sosem érnek véget… csak új fejezetet kapnak.',
    'Megint mesélni jöttél? Hoztál csokitejet is?',
    'Ha valamit elfelejtesz, írd be a wikibe. Én is mindent felírok… a borítókra.',
    'Az OCRC olyan, mint egy pókháló. Csak szebb. És kevesebb benne a pók.',
    'A <b>?</b> gombbal előjön a Súgó. Én sosem kérek segítséget, de te nyugodtan.',
    'Kiszíneztem a Necronomicont. A csápok most lilák.',
    'Naponta egyszer mindent elmentek neked. Nem kell megköszönni. Egy süti elég.',
    'Az üst nem szereti, ha sokszor egymás után megbököd. Én viszont igen.',
    'A chilit beledobtam a fekete lyukba. Senkinek sem hiányzik.',
    'Minden lélek egy könyv. Némelyiknek nagyon furcsa a borítója.',
    'A VTT-ben a <b>G</b> betűre előjön a paraván. Mögé lehet bújni. Én is szoktam.',
    'Láttál már csillogó charmot? Ha találsz egyet, az az enyém.',
    'Az ülés végén egy gombnyomásra összefoglalót kapsz. Én ezt fejben csinálom. Néha.',
    'Nem alszom. De ha mégis, ne ébressz fel.',
    'Levendulaillatú lett a Papírkert. Én voltam.',
    'Ha valami elromlott, a <b>🔄 Visszaállítás</b> visszaviszi az időt. Majdnem úgy, ahogy én.',
    'A csarnokból egy kattintással lesz token. Én egy pillantással csinálok könyvet. Az gyorsabb.',
    'A <b>/</b> gombbal mindent megtalálsz. Kivéve a sütijeimet. Azokat elrejtettem.'
  ];
  // éjfél után (0:00–0:13) suttogva
  const WHISPERS = [
    'Psszt… ilyenkor a könyvek álmodnak. Halkan lapozz.',
    'Éjfél van. A tinta most a legsötétebb… és a legbeszédesebb.',
    'Hallod? A polcok suttognak. Rólad.',
    'Ilyenkor a Legelső Könyv is kinyitja a szemét. Ne nézz vissza rá.',
    'Nem félek a sötétben. De azért ülj ide mellém egy kicsit.'
  ];
  // napszak szerint (a főmenü háttere szerinti napszak) és hétvégén
  const TIME_LINES = {
    reggel: ['*ásít* Jó reggelt… a könyvek még alszanak. Én is aludnék. Csak még egy kicsit.', 'Reggel van. A csokitejem kihűlt, mire kiolvastam egy fejezetet. Megint.', 'A reggeli fény a legjobb a polcok közt. Ilyenkor a por is aranyból van.'],
    nappal: ['Délután mindig a Papírkertben olvasok. A levendula ilyenkor illatozik a legjobban.', 'Ebéd? Sütit ettem. Az is étel. Szerintem.', 'Nappal a könyvek csendesek. Csak a nagyon régiek dünnyögnek.'],
    este: ['Este van… mesélsz nekem egy történetet? Egy rövidet. Jó, lehet hosszú is.', 'Esténként a lámpások maguktól gyúlnak ki. Én szoktam szólni nekik.', 'Ilyenkor jönnek a legjobb ötletek. És a legrosszabbak is. Írd le mindkettőt.'],
    ejjel: ['Még fent vagy? Én is. Bár nekem nem kell aludni… csak szeretek.', 'Éjjel a csillagok közelebb jönnek a Könyvtárhoz. Néha leesik egy. Figyeld!', 'Pszt. A polcok alszanak. Lábujjhegyen lapozz.']
  };
  const WEEKEND_LINES = ['Hétvége! Ilyenkor mindenki mesélni akar. A könyvek is.', 'Hétvégén dupla adag csokitej jár. Ez szabály. Én írtam.', 'Szombat van? Vagy vasárnap? A Könyvtárban mindig valami-nap van.'];
  function timeLines() {
    const day = new Date().getDay(), pool = (TIME_LINES[overlay.dataset.time] || TIME_LINES.nappal).slice();
    if (day === 0 || day === 6) pool.push(...WEEKEND_LINES);
    return pool;
  }
  let elIdx = -1, elEl = null;
  const elOff = () => { try { return localStorage.getItem('feli.hub.elenora') === 'off'; } catch (e) { return false; } };
  function elenoraSay(next) {
    if (!elEl) {
      elEl = document.createElement('div');
      elEl.className = 'hub-elenora';
      elEl.innerHTML = `<button type="button" class="he-face" data-hub="elenora" title="Elenora, a Végtelen Könyvtár Könyvtárosa – kattints, és mond mást"><img src="Arcképek/Elenora/elenora-buborek.jpg" alt="Elenora"></button>
        <div class="he-bubble" role="status"><span class="he-text"></span><button type="button" class="he-x" data-hub="elenora-off" title="Elenora most csendben marad (az arcára kattintva újra beszél)">×</button></div>`;
      // a buborék saját képe (Arcképek/Elenora/elenora-buborek.png / .jpg / .webp); ha nincs, a karakterlap képe, végül 📚
      const SRCS = ['elenora-buborek.png', 'elenora-buborek.webp', 'Elenora.webp'];
      const img = elEl.querySelector('img');
      img.addEventListener('error', () => {
        const nx = SRCS.shift();
        if (nx) { if (nx === 'Elenora.webp') img.classList.add('sheet'); img.src = 'Arcképek/Elenora/' + nx; }
        else elEl.querySelector('.he-face').textContent = '📚';
      });
      overlay.appendChild(elEl);
    }
    if (next && elOff()) { try { localStorage.removeItem('feli.hub.elenora'); } catch (e) { /* nem kritikus */ } }
    elEl.classList.toggle('quiet', elOff());
    if (elOff()) return;
    let line, mood = '';
    const ns = !next && elIdx < 0 ? nextSession(new Date()) : null;
    if (overlay.classList.contains('hub-midnight')) { line = WHISPERS[Math.floor(Math.random() * WHISPERS.length)]; mood = 'whisper'; }
    else if (!next && overlay.dataset.season === 'szulinap') { line = 'Ma van a szülinapom! És tudod mit? A tiéd is, Mester. <b>Boldog születésnapot nekünk!</b> 🎂'; mood = 'happy'; }
    else if (ns && ns.at.toDateString() === new Date().toDateString()) line = 'Ma mesélsz! Már alig várom, mi lesz a következő fejezet.';
    else if (Math.random() < .4) {   // napszakos / hétvégi mondat (az idő kb. 40%-ában)
      const pool = timeLines();
      line = pool[Math.floor(Math.random() * pool.length)];
    }
    else {
      let i; do { i = Math.floor(Math.random() * ELENORA.length); } while (ELENORA.length > 1 && i === elIdx);
      elIdx = i; line = ELENORA[i];
    }
    if (elIdx < 0) elIdx = 0;
    const t = elEl.querySelector('.he-text');
    t.innerHTML = `„${line}”`;
    ['whisper', 'sleep', 'grumpy', 'happy'].forEach(c => elEl.classList.toggle(c, c === mood));
    elEl.classList.remove('talk'); void elEl.offsetWidth; elEl.classList.add('talk');
  }
  // saját mondat (hub-fun.js: szülinap, csokitej, alvás, suttogás…); mood: CSS-osztály a buborékon ('', 'whisper', 'sleep', 'grumpy', 'happy')
  function elenoraLine(html, mood = '') {
    if (!elEl) elenoraSay(false);
    if (elOff()) { try { localStorage.removeItem('feli.hub.elenora'); } catch (e) { /* nem kritikus */ } elEl.classList.remove('quiet'); }
    elEl.querySelector('.he-text').innerHTML = html;
    ['whisper', 'sleep', 'grumpy', 'happy'].forEach(c => elEl.classList.toggle(c, c === mood));
    elEl.classList.remove('talk'); void elEl.offsetWidth; elEl.classList.add('talk');
    return elEl;
  }
  function elenoraOff() {
    try { localStorage.setItem('feli.hub.elenora', 'off'); } catch (e) { /* nem kritikus */ }
    elEl && elEl.classList.add('quiet');
  }

  function maybeWhatsNew() {
    if (overlay.classList.contains('hidden') || overlay.querySelector('.hub-whatsnew')) return;
    let seen = ''; try { seen = localStorage.getItem('feli.seenRelease') || ''; } catch (e) { /* nem kritikus */ }
    if (seen !== RELEASE.id) showWhatsNew();
  }
  window.FeliWhatsNew = showWhatsNew;
  const ver = document.createElement('div');
  ver.className = 'hub-version';
  ver.title = `Feli's Dungeon Tools ${VERSION.num} ${VERSION.label} (${VERSION.date}). A változások listája: FEJLESZTESEK.md`;
  ver.innerHTML = `v${esc(VERSION.num)} <span>${esc(VERSION.label)}</span>`;
  overlay.appendChild(ver);

  document.getElementById('hubBtn')?.addEventListener('click', show);
  window.FeliHub = { show, hide };
  // belső elemek a hub-fun.js-nek (easter eggek, debug képernyő)
  window.FeliHubInt = {
    overlay, logo, esc, hubDialog, applyTimeOfDay, seasonFor, elenoraSay, elenoraLine, showVitrin, updateVitrinLink,
    BOOK_AWARDS, CAT_AWARDS, calm, show, hide, erupt: () => eruptFn && eruptFn(), isOpen: () => !overlay.classList.contains('hidden')
  };
  // A belépés a főmenü előtt jön: ha még nincs belépve senki, a belépőképernyő látszik,
  // és a sikeres belépés / regisztráció után az app.js nyitja meg a főmenüt.
  // A BELÉPÉS EGYELŐRE KI VAN KAPCSOLVA (app.js, initMockAuth): a főmenü mindig rögtön jön. Visszakapcsoláshoz:
  // if (api && api.isLoggedIn && !api.isLoggedIn()) {
  //   overlay.classList.add('hidden'); overlay.setAttribute('aria-hidden', 'true');
  // } else show();
  show();
})();
