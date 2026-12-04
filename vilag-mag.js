'use strict';
/* Világtérkép-generátor – a világkészítő mag.
   A domborzat John Olsson „Fractal Worldmap Generator” 2.2-jének (1999) JavaScript-átirata, GPL v2 vagy újabb licenccel.
   Az eredeti leírása és licence: Map Gen\Fractal Worldmap\.
   Olsson eljárása: a gömböt sok véletlen főkör („törésvonal”) mentén emeli az egyik, süllyeszti a másik oldalon,
   aztán a magasságokból a vízszint (a víz aránya) adja a partokat.
   Saját kiegészítések: ismételhető véletlen (mag), simítás, terület szerinti víz- és jégarány, jégsapkák,
   folyók és tavak (elárasztás + vízgyűjtő), éghajlati övek, városok és királyságok, kinagyított régió.
   A rajzolás (színek, domborzat-árnyék) itt van, a felület (térkép, glóbusz, feliratok) a vilagterkep.html-ben. */
(() => {
  const SENT = -2147483648, D2R = Math.PI / 180;   // SENT: az eredeti INT_MIN, „ide még nem ért törésvonal”
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const iceNoise = (lon, lat) => Math.sin(lon * .11 + lat * .05) * .016 + Math.sin(lon * .37 - lat * .23 + 1.7) * .009;
  const iceScore = (lat, v, lon) => Math.abs(lat) / 90 + (v > 0 ? v * .22 : v * .08) + iceNoise(lon, lat);

  // ───── kis kupac (prioritási sor) a kulcs-tömb szerint ─────
  function heap(n, key) {
    const a = new Int32Array(n); let s = 0;
    return {
      get size() { return s; },
      push(k) { let i = s++; a[i] = k; while (i) { const p = (i - 1) >> 1; if (key[a[p]] <= key[k]) break; a[i] = a[p]; i = p; } a[i] = k; },
      pop() { const top = a[0], last = a[--s]; let i = 0; while (true) { let c = 2 * i + 1; if (c >= s) break; if (c + 1 < s && key[a[c + 1]] < key[a[c]]) c++; if (key[a[c]] >= key[last]) break; a[i] = a[c]; i = c; } a[i] = last; return top; }
    };
  }

  // ═════ 1. domborzat: Olsson eljárása ═════
  // o: { W (szélesség, páros), seed, faults, water (0–100), ice (0–100) }
  // → rács: { W, H, h (−1…0 tenger, 0…1 szárazföld), ice, q, lat (soronként, fok), area (soronként cos), wrap, lon0, span }
  function generate(o) {
    const X = Math.max(64, (o.W | 0) & ~1), Y = X / 2, rand = rng(o.seed), map = new Int32Array(X * Y);
    const sinT = new Float32Array(2 * X); for (let i = 0; i < X; i++) sinT[i] = sinT[i + X] = Math.sin(i * 2 * Math.PI / X);
    for (let j = 0, row = 0; j < X; j++, row += Y) { map[row] = 0; for (let i = 1; i < Y; i++) map[row + i] = SENT; }
    const yDiv2 = Y / 2, yDivPI = Y / Math.PI;
    for (let a = 0; a < o.faults; a++) {   // egy törésvonal (az eredeti GenerateWorldMap)
      const up = rand() < .5, alpha = (rand() - .5) * Math.PI, beta = (rand() - .5) * Math.PI;
      const tanB = Math.tan(Math.acos(Math.cos(alpha) * Math.cos(beta))), xsi = Math.trunc(X / 2 - (X / Math.PI) * beta);
      for (let phi = 0, row = 0; phi < X / 2; phi++, row += Y) {
        const th = Math.min(Y - 1, Math.max(0, Math.trunc(yDivPI * Math.atan(sinT[xsi - phi + X] * tanB) + yDiv2))), k = row + th;
        map[k] = map[k] !== SENT ? map[k] + (up ? -1 : 1) : (up ? -1 : 1);
      }
    }
    const idx2 = (X / 2) * Y;   // a gömb másik fele tükrözve (az eredetiben is csak a felét számolja)
    for (let j = 0, row = 0; j < X / 2; j++, row += Y) for (let i = 1; i < Y; i++) map[row + idx2 + Y - i] = map[row + i];
    for (let j = 0, row = 0; j < X; j++, row += Y) { let c = map[row]; for (let i = 1; i < Y; i++) { const v = map[row + i]; if (v !== SENT) c += v; map[row + i] = c; } }
    const area = new Float32Array(Y), lat = new Float32Array(Y); let tot = 0;
    for (let i = 0; i < Y; i++) { lat[i] = 90 - (i + .5) / Y * 180; area[i] = Math.cos(lat[i] * D2R); tot += area[i] * X; }
    // simítás: a törésvonalak lépcsői helyett lágy domborzat; kelet–nyugat irányban körbefut, a sarkok felé szélesebben
    const hf = Float32Array.from(map), tmp = new Float32Array(X * Y), r = Math.max(1, Math.round(X / 380 * (o.smooth == null ? 1 : o.smooth))), pre = new Float64Array(X + 1);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < Y; y++) {
        const ry = Math.min(X / 2 - 1, Math.round(r / Math.max(.015, area[y])));
        for (let x = 0; x < X; x++) pre[x + 1] = pre[x] + hf[x * Y + y];
        const sum = (a, b) => a <= b ? pre[b + 1] - pre[a] : pre[X] - pre[a] + pre[b + 1];
        for (let x = 0; x < X; x++) tmp[x * Y + y] = sum(((x - ry) % X + X) % X, (x + ry) % X) / (2 * ry + 1);
      }
      for (let x = 0; x < X; x++) for (let y = 0; y < Y; y++) { let s = 0; for (let d = -r; d <= r; d++) s += tmp[x * Y + Math.max(0, Math.min(Y - 1, y + d))]; hf[x * Y + y] = s / (2 * r + 1); }
    }
    let max = -Infinity, min = Infinity; for (let i = 0; i < X * Y; i++) { const v = hf[i]; if (v > max) max = v; if (v < min) min = v; }
    if (max === min) max = min + 1;
    // vízszint: a gömb területének „water” százaléka kerül víz alá
    const B = 2048, hist = new Float64Array(B), bin = v => Math.min(B - 1, Math.floor((v - min) / (max - min) * B));
    for (let j = 0, row = 0; j < X; j++, row += Y) for (let i = 0; i < Y; i++) hist[bin(hf[row + i])] += area[i];
    let sea = min, acc = 0; const want = clamp(o.water, 0, 100) / 100 * tot;
    for (let b = 0; b < B; b++) { acc += hist[b]; if (acc >= want) { sea = min + (b + 1) / B * (max - min); break; } if (b === B - 1) sea = max + 1; }
    const W = X, H = Y, h = new Float32Array(W * H), q = new Uint8Array(W * H);
    for (let x = 0, row = 0; x < W; x++, row += Y) for (let y = 0; y < H; y++) {
      const v = hf[row + y], n = v < sea ? -Math.min(1, (sea - v) / Math.max(1e-6, sea - min)) : Math.min(1, (v - sea) / Math.max(1e-6, max - sea)), k = x + y * W;
      h[k] = n; q[k] = n < 0 ? 1 + Math.min(14, Math.floor((n + 1) * 15)) : 16 + Math.min(14, Math.floor(n * 15));   // az eredeti 1–15 / 16–30 színsávjai
    }
    // jégsapkák a sarkoktól: a szélességgel nő az esély, a hegyek hamarabb fagynak; a határ a kért területarányra áll be
    const ice = new Uint8Array(W * H), want2 = clamp(o.ice, 0, 100) / 100 * tot; let thr = 9;
    if (want2 > 0) {
      const sc = new Float32Array(W * H), hb = new Float64Array(B);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = x + y * W; sc[k] = iceScore(lat[y], h[k], (x + .5) / W * 360 - 180); hb[clamp(Math.floor(sc[k] / 1.3 * B), 0, B - 1)] += area[y]; }
      let a2 = 0; for (let b = B - 1; b >= 0; b--) { a2 += hb[b]; if (a2 >= want2) { thr = b / B * 1.3; break; } }
      for (let k = 0; k < W * H; k++) if (sc[k] >= thr) ice[k] = 1;
    }
    return { W, H, h, ice, q, lat, area, tot, wrap: true, lon0: -180, span: 360, iceThr: thr, seed: o.seed };
  }

  // ═════ 2. víz és éghajlat: nedvesség, hőmérséklet, tavak, folyók, övek ═════
  const BIOMES = ['Tenger', 'Jégmező', 'Örök hó', 'Kopár hegyvidék', 'Tundra', 'Tajga', 'Lombhullató erdő', 'Füves puszta', 'Sztyepp', 'Sivatag', 'Szavanna', 'Bozótos', 'Esőerdő', 'Tó'];
  function biomeOf(t, m, v, ice) {
    if (ice) return 1; if (v > .8) return 2; if (v > .58) return 3;
    if (t < .2) return 4; if (t < .36) return m > .3 ? 5 : 4;
    if (t < .64) return m < .22 ? 8 : m < .45 ? 7 : 6;
    return m < .2 ? 9 : m < .4 ? 10 : m < .62 ? 11 : 12;
  }
  // a rács szomszédai (8 irány; körbefutó rácsnál kelet–nyugat irányban átfordul)
  const DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1];
  function analyze(w, o = {}) {
    const { W, H, h, ice, lat, area, wrap } = w, N = W * H, cellDeg2 = (w.span / W) * (180 / H) * (w.latSpan ? w.latSpan / 180 : 1);
    const nb = (k, i) => { const x = k % W, y = (k - x) / W, nx = x + DX[i], ny = y + DY[i]; if (ny < 0 || ny >= H) return -1; if (nx < 0 || nx >= W) { if (!wrap) return -1; return ((nx + W) % W) + ny * W; } return nx + ny * W; };
    // nedvesség: a tengertől való távolság és a szélességi övek (egyenlítő és 60° nedves, 30° és a sarkok szárazak)
    const moist = new Float32Array(N), temp = new Float32Array(N);
    if (w.moistSrc) moist.set(w.moistSrc);
    else {
      const dist = new Int32Array(N).fill(-1), qu = new Int32Array(N); let qh = 0, qt = 0;
      for (let k = 0; k < N; k++) if (h[k] < 0) { dist[k] = 0; qu[qt++] = k; }
      while (qh < qt) { const c = qu[qh++]; for (const i of [1, 3, 4, 6]) { const n = nb(c, i); if (n >= 0 && dist[n] < 0) { dist[n] = dist[c] + 1; qu[qt++] = n; } } }
      const step = 180 / H;
      for (let y = 0; y < H; y++) { const band = .6 + .35 * Math.cos(6 * lat[y] * D2R); for (let x = 0; x < W; x++) { const k = x + y * W, d = dist[k] < 0 ? 999 : dist[k] * step; moist[k] = clamp(band * (.35 + .75 * Math.exp(-d / 14)) - Math.max(0, h[k]) * .25, 0, 1); } }
    }
    for (let y = 0; y < H; y++) { const c = Math.cos(lat[y] * D2R); for (let x = 0; x < W; x++) { const k = x + y * W; temp[k] = clamp(c - Math.max(0, h[k]) * .7, 0, 1); } }
    // elárasztás a tengertől befelé: a mélyedésekből tó lesz, és minden cella megkapja, hova folyik tovább (recv)
    const lvl = new Float32Array(N), recv = new Int32Array(N).fill(-1), done = new Uint8Array(N), order = new Int32Array(N), Q = heap(N, lvl); let no = 0;
    for (let k = 0; k < N; k++) {
      if (h[k] < 0) { for (let i = 0; i < 8; i++) { const n = nb(k, i); if (n >= 0 && h[n] >= 0) { done[k] = 1; lvl[k] = h[k]; Q.push(k); break; } } }
      else if (!wrap) { const x = k % W, y = (k - x) / W; if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { done[k] = 1; lvl[k] = h[k]; recv[k] = -2; Q.push(k); } }
    }
    if (!Q.size) { let m = 0; for (let k = 1; k < N; k++) if (h[k] < h[m]) m = k; done[m] = 1; lvl[m] = h[m]; Q.push(m); }
    while (Q.size) {
      const c = Q.pop(); if (h[c] >= 0) order[no++] = c;
      for (let i = 0; i < 8; i++) { const n = nb(c, i); if (n < 0 || done[n] || h[n] < 0) continue; done[n] = 1; lvl[n] = Math.max(h[n], lvl[c] + 1e-5); recv[n] = c; Q.push(n); }
    }
    const lake = new Uint8Array(N); for (let k = 0; k < N; k++) if (h[k] >= 0 && lvl[k] - h[k] > (o.lakeDepth || .02)) lake[k] = 1;
    // vízgyűjtő: minden cella a rá eső esőt (terület × nedvesség) továbbadja a folyásirányba
    const acc = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = x + y * W; if (h[k] >= 0) acc[k] = area[y] * cellDeg2 * (.15 + moist[k]); }
    for (let j = no - 1; j >= 0; j--) { const k = order[j], r = recv[k]; if (r >= 0 && h[r] >= 0) acc[r] += acc[k]; }
    const thr = (o.riverArea || 12) / (o.rivers == null ? 1 : Math.max(.2, o.rivers)), river = new Uint8Array(N), biome = new Uint8Array(N);
    for (let k = 0; k < N; k++) {
      if (h[k] < 0) { biome[k] = ice[k] ? 1 : 0; continue; }
      if (lake[k]) { biome[k] = ice[k] ? 1 : 13; continue; }
      biome[k] = biomeOf(temp[k], moist[k], h[k], ice[k]);
      if (acc[k] >= thr && !ice[k]) river[k] = acc[k] < thr * 5 ? 1 : acc[k] < thr * 30 ? 2 : 3;
    }
    Object.assign(w, { moist, temp, lvl, recv, lake, acc, river, biome, riverThr: thr });
    return w;
  }
  // a folyók vonalként (a kinagyított régióhoz és a díszítéshez): forrástól a torkolatig, hosszúság/szélesség pontokkal
  function riverLines(w, minClass = 1) {
    const { W, H, river, recv, acc, h, lake } = w, N = W * H, donors = new Uint8Array(N), seen = new Uint8Array(N), out = [];
    for (let k = 0; k < N; k++) if (river[k] >= minClass) { const r = recv[k]; if (r >= 0 && river[r] >= minClass) donors[r]++; }
    const ll = k => { const x = k % W, y = (k - x) / W; return { lon: w.lon0 + (x + .5) / W * w.span, lat: w.lat[y], a: acc[k] }; };
    for (let k = 0; k < N; k++) {
      if (river[k] < minClass || donors[k]) continue;
      const pts = []; let c = k;
      while (true) {
        if (seen[c]) { pts.push(ll(c)); break; }   // egy már megrajzolt folyóba ömlik
        seen[c] = 1; pts.push(ll(c)); const r = recv[c]; if (r < 0) break;
        if (h[r] < 0 || lake[r] || !river[r]) { pts.push(ll(r)); break; } c = r;
      }
      if (pts.length > 1) out.push(pts);
    }
    return out;
  }

  // ═════ 3. városok és királyságok ═════
  const NAME1 = ['Holló', 'Vas', 'Köd', 'Arany', 'Farkas', 'Szél', 'Ezüst', 'Hamu', 'Tölgy', 'Só', 'Sárkány', 'Róka', 'Kő', 'Hold', 'Rubin', 'Fekete', 'Méz', 'Dér', 'Viharos', 'Tövis', 'Fehér', 'Sas', 'Nyír', 'Borostyán', 'Szarvas', 'Bükk', 'Rozsdás', 'Csillag', 'Kristály', 'Mohos'];
  const NAME2 = ['vár', 'híd', 'rév', 'kapu', 'mező', 'halom', 'torony', 'liget', 'szirt', 'völgy', 'kút', 'fok', 'föld', 'őr', 'patak', 'falva', 'hegy', 'kő', 'tó', 'part'];
  const KSYL = [['Al', 'Ery', 'Mor', 'Tha', 'Vel', 'Zar', 'Ond', 'Kar', 'Is', 'Bel', 'Nor', 'Sy', 'Ark', 'Lum', 'Dra', 'Fel', 'Gal', 'Hel', 'Ost', 'Rav'], ['a', 'e', 'o', 'i', '', 'au', 'ei'], ['dor', 'thia', 'vane', 'mir', 'gard', 'heim', 'lon', 'ria', 'des', 'nar', 'wyn', 'thar', 'oss', 'eth', 'mar', 'goth']];
  const KTYPE = [['', ' Királyság'], ['', ' Birodalom'], ['', ' Hercegség'], ['', ' Kalifátus'], ['Szabad ', ' Városok'], ['', ' Fejedelemség'], ['', ' Köztársaság'], ['', ' Grófság']];
  const KCOL = ['#c0392b', '#2e86c1', '#d4ac0d', '#7d3c98', '#17a589', '#ca6f1e', '#a93226', '#1f618d', '#6c3483', '#239b56'];
  const unit = (lon, lat) => [Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R)];
  const angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / D2R;
  function places(w, o = {}) {
    const rand = rng(((o.seed || w.seed || 1) ^ 0x9e3779b9) >>> 0), { W, H, h, ice, lake, acc, moist, temp, area, lat } = w, N = W * H, thr = w.riverThr;
    const used = new Set(), name = () => { for (let i = 0; i < 40; i++) { const s = NAME1[Math.floor(rand() * NAME1.length)] + NAME2[Math.floor(rand() * NAME2.length)]; if (!used.has(s)) { used.add(s); return s; } } return 'Új' + used.size; };
    const kname = () => { const s = KSYL[0][Math.floor(rand() * KSYL[0].length)] + KSYL[1][Math.floor(rand() * KSYL[1].length)] + KSYL[2][Math.floor(rand() * KSYL[2].length)], t = KTYPE[Math.floor(rand() * KTYPE.length)], n = s[0] + s.slice(1).toLowerCase(); return t[0] + n + t[1]; };
    let landA = 0; const cand = [];
    const coastal = k => { for (let i = 0; i < 8; i++) { const n = nbW(w, k, i); if (n >= 0 && h[n] < 0) return true; } return false; };
    for (let y = 2; y < H - 2; y++) for (let x = 0; x < W; x++) {
      const k = x + y * W; if (h[k] < 0) continue; landA += area[y];
      if (ice[k] || lake[k] || h[k] > .55 || (x + y * 7) % 2) continue;
      const coast = coastal(k), rv = acc[k] > thr ? Math.log2(acc[k] / thr) + 1 : 0;
      cand.push([(coast ? 1 : 0) + Math.min(1.5, rv * .45) + moist[k] * .8 + (temp[k] > .35 && temp[k] < .92 ? .6 : 0) - h[k] * 2 + rand() * .45, k, coast, rv > 0]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    const landDeg2 = landA * (360 / W) * (180 / H), want = clamp(Math.round(landDeg2 / 420), 6, o.max || 40), K = clamp(Math.round(want / 6), 2, 7);
    const ll = k => { const x = k % W, y = (k - x) / W; return [w.lon0 + (x + .5) / W * w.span, lat[y]]; };
    const pick = [], sepC = Math.sqrt(landDeg2 / K) / 1.7, sep = Math.sqrt(landDeg2 / want) / 1.9;
    for (const c of cand) { if (pick.length >= K) break; const p = ll(c[1]), u = unit(p[0], p[1]); if (pick.every(q => angle(q.u, u) >= sepC)) pick.push({ k: c[1], u, lon: p[0], lat: p[1], cap: true, coast: c[2], river: c[3] }); }
    for (const c of cand) { if (pick.length >= want) break; const p = ll(c[1]), u = unit(p[0], p[1]); if (pick.every(q => angle(q.u, u) >= sep)) pick.push({ k: c[1], u, lon: p[0], lat: p[1], cap: false, coast: c[2], river: c[3] }); }
    // királyságok: a fővárosokból kiindulva a legolcsóbb úton (a hegy és a tó drága) foglalják el a szárazföldet
    const caps = pick.filter(p => p.cap), cost = new Float32Array(N).fill(Infinity), kmap = new Int16Array(N).fill(-1), Q = heap(N, cost);
    caps.forEach((c, i) => { cost[c.k] = 0; kmap[c.k] = i; Q.push(c.k); });
    while (Q.size) {
      const c = Q.pop(), y = Math.floor(c / W);
      for (let i = 0; i < 8; i++) {
        const n = nbW(w, c, i); if (n < 0 || h[n] < 0) continue;
        const d = (DX[i] && DY[i] ? 1.414 : 1) * (DX[i] ? Math.max(.05, area[y]) : 1), nc = cost[c] + d * (1 + 7 * Math.max(0, h[n]) + (lake[n] ? 4 : 0) + (ice[n] ? 6 : 0));
        if (nc < cost[n]) { cost[n] = nc; kmap[n] = kmap[c]; Q.push(n); }
      }
    }
    const kingdoms = caps.map((c, i) => ({ id: i, name: kname(), color: KCOL[i % KCOL.length], s: [0, 0, 0] }));
    for (let k = 0; k < N; k += 3) { const g = kmap[k]; if (g < 0) continue; const p = ll(k), u = unit(p[0], p[1]); const s = kingdoms[g].s; s[0] += u[0]; s[1] += u[1]; s[2] += u[2]; }
    for (const K2 of kingdoms) { const [a, b, c] = K2.s, l = Math.hypot(a, b, c) || 1; K2.lon = Math.atan2(b / l, a / l) / D2R; K2.lat = Math.asin(c / l) / D2R; delete K2.s; }
    const cities = pick.map(p => ({ id: p.lon.toFixed(1) + ',' + p.lat.toFixed(1), lon: +p.lon.toFixed(3), lat: +p.lat.toFixed(3), name: name(), cap: p.cap, kingdom: kmap[p.k], coast: p.coast, river: p.river, rank: p.cap ? 3 : (p.river && p.coast ? 2 : 1) }));
    return { cities, kingdoms, kmap };
  }
  function nbW(w, k, i) { const { W, H } = w, x = k % W, y = (k - x) / W, nx = x + DX[i], ny = y + DY[i]; if (ny < 0 || ny >= H) return -1; if (nx < 0 || nx >= W) { if (!w.wrap) return -1; return ((nx + W) % W) + ny * W; } return nx + ny * W; }

  // ═════ 4. kinagyított régió: a nagy felbontású világból bikubikusan, apró részletzajjal, saját vízgyűjtővel ═════
  function vnoise(seed) {
    const hs = (x, y, z) => { let a = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ seed; a = Math.imul(a ^ (a >>> 13), 1274126177); return ((a ^ (a >>> 16)) >>> 0) / 4294967295 * 2 - 1; };
    const f = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t;
    return (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), s = f(z - Z);
      return L(L(L(hs(X, Y, Z), hs(X + 1, Y, Z), u), L(hs(X, Y + 1, Z), hs(X + 1, Y + 1, Z), u), v), L(L(hs(X, Y, Z + 1), hs(X + 1, Y, Z + 1), u), L(hs(X, Y + 1, Z + 1), hs(X + 1, Y + 1, Z + 1), u), v), s); };
  }
  function cubic(p0, p1, p2, p3, t) { return p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); }
  function sampleH(g, lon, lat) {   // bikubikus mintavétel a világrácsból (kelet–nyugat irányban körbefut)
    const { W, H, h } = g, fx = ((lon + 180) / 360) * W - .5, fy = ((90 - lat) / 180) * H - .5, x = Math.floor(fx), y = Math.floor(fy), tx = fx - x, ty = fy - y;
    const at = (i, j) => h[((x + i) % W + W) % W + clamp(y + j, 0, H - 1) * W], row = j => cubic(at(-1, j), at(0, j), at(1, j), at(2, j), tx);
    return cubic(row(-1), row(0), row(1), row(2), ty);
  }
  function sampleN(g, arr, lon, lat) { const { W, H } = g, x = ((Math.floor((lon + 180) / 360 * W) % W) + W) % W, y = clamp(Math.floor((90 - lat) / 180 * H), 0, H - 1); return arr[x + y * W]; }
  // box: { lon0, lon1 (lon1 > lon0, lehet 180 fölött is), lat0 (déli), lat1 (északi) }; base: az elemzett 1024-es világ (nedvesség, királyságok), hi: a 2048-as domborzat
  function region(base, hi, box, o = {}) {
    const span = box.lon1 - box.lon0, latSpan = box.lat1 - box.lat0, mid = (box.lat0 + box.lat1) / 2, W = o.W || 1024;
    const H = clamp(Math.round(W * latSpan / (span * Math.max(.2, Math.cos(mid * D2R)))), 96, 1400), N = W * H;
    const lat = new Float32Array(H), area = new Float32Array(H); for (let y = 0; y < H; y++) { lat[y] = box.lat1 - (y + .5) / H * latSpan; area[y] = Math.cos(lat[y] * D2R); }
    const nz = vnoise(((base.seed || 1) ^ 0x2545F491) | 0), zoom = 360 / span, amp = .2 * clamp(Math.log2(zoom) / 5, .3, 1), f0 = 5 / (span * D2R), jit = span / 70;
    const h = new Float32Array(N), ice = new Uint8Array(N), moistSrc = new Float32Array(N), kmap = new Int16Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = x + y * W, lon = box.lon0 + (x + .5) / W * span, lo = ((lon + 540) % 360) - 180, u = unit(lo, lat[y]);
      let n = 0, a = 1, fr = f0; for (let oc = 0; oc < 5; oc++) { n += nz(u[0] * fr, u[1] * fr, u[2] * fr) * a; a *= .5; fr *= 2.03; }
      const b = sampleH(hi, lo, lat[y]), v = clamp(b + n * amp * (1 - .35 * Math.min(1, Math.abs(b) * 2)), -1, 1);
      h[k] = v; ice[k] = iceScore(lat[y], v, lo) >= base.iceThr ? 1 : 0;
      moistSrc[k] = base.moist ? sampleN(base, base.moist, lo, lat[y]) : .5; kmap[k] = o.kmap ? sampleN(base, o.kmap, lo + nz(u[1] * 9, u[2] * 9, u[0] * 9 + 50) * jit, lat[y] + nz(u[2] * 9 + 80, u[0] * 9, u[1] * 9) * jit) : -1;   // a határ a durva rácsból, kicsit hullámosítva
    }
    const g = { W, H, h, ice, lat, area, wrap: false, lon0: box.lon0, span, latSpan, moistSrc, kmap, seed: base.seed, iceThr: base.iceThr, box };
    analyze(g, { rivers: o.rivers, riverArea: (o.riverArea || 12) * .5, lakeDepth: .03 });
    return g;
  }
  // a régió apró településeinek (falvak, várak) helye; a világ városai mellé
  function hamlets(g, avoid, count) {
    const rand = rng(((g.seed || 1) ^ Math.round(g.lon0 * 977 + g.lat[0] * 131)) >>> 0), { W, H, h, ice, lake, acc, moist } = g, cand = [];
    for (let y = 3; y < H - 3; y += 2) for (let x = 3; x < W - 3; x += 2) {
      const k = x + y * W; if (h[k] < 0 || ice[k] || lake[k] || h[k] > .6) continue; let coast = false; for (let i = 0; i < 8; i++) { const n = nbW(g, k, i); if (n >= 0 && h[n] < 0) coast = true; }
      cand.push([(coast ? .8 : 0) + Math.min(1.2, acc[k] > g.riverThr ? Math.log2(acc[k] / g.riverThr) * .4 + .4 : 0) + moist[k] * .6 - h[k] * 1.5 + rand() * .9, x, y]);
    }
    cand.sort((a, b) => b[0] - a[0]);
    const pts = avoid.map(a => [(a.lon - g.lon0) / g.span * W, (g.box.lat1 - a.lat) / g.latSpan * H]), out = [], sep = Math.sqrt(W * H / Math.max(1, count)) * .55;
    const used = new Set(avoid.map(a => a.name));
    for (const c of cand) {
      if (out.length >= count) break; if (pts.some(p => Math.hypot(p[0] - c[1], p[1] - c[2]) < sep)) continue; pts.push([c[1], c[2]]);
      let nm = ''; for (let i = 0; i < 30 && (!nm || used.has(nm)); i++) nm = NAME1[Math.floor(rand() * NAME1.length)] + NAME2[Math.floor(rand() * NAME2.length)]; used.add(nm);
      out.push({ id: 'f' + c[1] + ',' + c[2], lon: g.lon0 + (c[1] + .5) / W * g.span, lat: g.lat[c[2]], name: nm, rank: 0, kind: rand() < .15 ? 'vár' : 'falu' });
    }
    return out;
  }

  // ═════ 5. rajzolás ═════
  const C = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const STYLES = {
    atlasz: { name: '🗺 Atlasz', sea: ['#0d2a52', '#1d4f86', '#3c7fb8', '#7fb8dc'], land: ['#5f9a4c', '#9bbd62', '#d6c77c', '#a8835a', '#8a7a6e', '#f4f2ee'], ice: ['#e9f2f8', '#ffffff'], coast: null, shade: .9, grid: 'rgba(255,255,255,.22)', river: '#3f7fc0', lake: '#5c9bd0', border: '#5a1d1d', ink: ['#fffaf0', '#14100c'] },
    biomok: { name: '🌿 Éghajlati övek', biome: true, sea: ['#0d2a52', '#1d4f86', '#3c7fb8', '#7fb8dc'], ice: ['#e9f2f8', '#ffffff'], coast: null, shade: .9, grid: 'rgba(255,255,255,.22)', river: '#3f7fc0', lake: '#5c9bd0', border: '#5a1d1d', ink: ['#fffaf0', '#14100c'] },
    pergamen: { name: '📜 Pergamen', sea: ['#7f9a96', '#9cb0a6', '#b6c2b0', '#ccd1b9'], land: ['#efe2bd', '#e8d6a8', '#d9c08a', '#c2a26b', '#9d7f52', '#7a5f3c'], ice: ['#f4ecd6', '#fbf6e8'], coast: '#4a3218', shade: 1.2, grid: 'rgba(74,50,24,.25)', waves: true, river: '#5d7c86', lake: '#9cb0a6', border: '#8a2a18', ink: ['#3a2612', '#efe2bd'] },
    eredeti: { name: '🖥 Eredeti (1999)', olsson: true, coast: null, shade: 0, grid: 'rgba(255,255,255,.25)', river: '#2266ff', lake: '#2266ff', border: '#000000', ink: ['#fffaf0', '#14100c'] },
    tervrajz: { name: '📐 Tervrajz', sea: ['#1c2f5a', '#22396b', '#284279', '#2e4b86'], land: ['#3d5c9c', '#4a69a8', '#5876b4', '#6683c0', '#7591cb', '#8aa3d6'], ice: ['#b9c8e8', '#d6e0f4'], coast: '#f2f6ff', shade: .5, grid: 'rgba(242,246,255,.28)', river: '#dfe8ff', lake: '#2e4b86', border: '#ffd27a', ink: ['#f2f6ff', '#1c2f5a'] },
    vulkan: { name: '🌋 Vulkáni', sea: ['#1a0c0a', '#2e110c', '#4a1a10', '#6b2a14'], land: ['#3a3533', '#4b4441', '#5e5450', '#7a3b22', '#c2551f', '#ffb347'], ice: ['#5a5552', '#8a8582'], coast: '#ff7a2f', shade: 1, grid: 'rgba(255,140,60,.25)', river: '#ff8a2a', lake: '#c2551f', border: '#ffd27a', ink: ['#ffe0b0', '#1a0c0a'] }
  };
  const BCOL = [null, '#eef4f8', '#f7f7f5', '#8b8178', '#a9a88a', '#4f7a5a', '#5d9450', '#a9c06a', '#c9c08a', '#e3cf8e', '#c9b85f', '#9aa55a', '#2f7a3c', null];
  const OR = [0,0,0,0,0,0,0,0,34,68,102,119,136,153,170,187,0,34,34,119,187,255,238,221,204,187,170,153,136,119,85,68,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  const OG = [0,0,17,51,85,119,153,204,221,238,255,255,255,255,255,255,68,102,136,170,221,187,170,136,136,102,85,85,68,51,51,34,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  const OB = [0,68,102,136,170,187,221,255,255,255,255,255,255,255,255,255,0,0,0,0,0,34,34,34,34,34,34,34,34,34,17,0,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  function ramp(stops, t) { const s = stops.map(C), f = clamp(t, 0, 1) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(f)), u = f - i; return [0, 1, 2].map(c => s[i][c] + (s[i + 1][c] - s[i][c]) * u); }
  // a rács képe (sík vetület); opt: { rivers, kmap, kingdoms (színek), olsson q }
  function texture(w, style, opt = {}) {
    const S = STYLES[style] || STYLES.atlasz, { W, H, h, ice, q } = w, img = new ImageData(W, H), d = img.data, wrap = w.wrap;
    const at = (x, y) => h[(wrap ? ((x % W) + W) % W : clamp(x, 0, W - 1)) + clamp(y, 0, H - 1) * W], gain = W / w.span * 360 / 256 * 1.2;
    const riv = opt.rivers !== false && w.river ? C(S.river) : null, lk = w.lake ? C(S.lake) : null, km = opt.kmap, kc = opt.kingdoms ? opt.kingdoms.map(K => C(K.color)) : null, bd = C(S.border);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = x + y * W, v = h[k], o = k * 4; let c;
      if (S.olsson && q) { const i = ice[k] ? (q[k] < 16 ? 32 : Math.min(48, q[k] + 17)) : q[k]; c = [OR[i], OG[i], OB[i]]; }
      else if (ice[k]) c = ramp(S.ice, v < 0 ? .2 : .6 + v * .4);
      else if (v < 0) { c = ramp(S.sea, 1 + v); if (S.waves && v > -.5 && ((x + Math.round(Math.sin(y * .7) * 2)) % 7 === 0) && ((y % 3) === 0)) c = c.map(z => z * .9); }
      else if (S.biome && w.biome && BCOL[w.biome[k]]) c = C(BCOL[w.biome[k]]);
      else c = ramp(S.land || STYLES.atlasz.land, Math.pow(v, .8));
      if (v >= 0 && !ice[k] && lk && w.lake[k]) c = lk.slice();
      else if (S.shade && v >= 0) { const g = (at(x - 1, y - 1) - at(x + 1, y + 1)) * gain * S.shade, f = clamp(1 + g, .6, 1.35); c = c.map(z => z * f); }
      if (km && kc && v >= 0 && km[k] >= 0) {
        const g = km[k]; c = c.map((z, i) => z * .86 + kc[g][i] * .14);
        if (((x + y) & 3) < 2) for (const i of [3, 4, 1, 6]) { const n = nbW(w, k, i); if (n >= 0 && h[n] >= 0 && km[n] >= 0 && km[n] !== g) { c = bd.slice(); break; } }
      }
      if (riv && w.river[k] && !ice[k]) c = riv.slice();
      if (S.coast && v >= 0 && (at(x - 1, y) < 0 || at(x + 1, y) < 0 || at(x, y - 1) < 0 || at(x, y + 1) < 0)) c = C(S.coast);
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    // a 2-es, 3-as folyók szélesebbek
    if (riv) for (let k = 0; k < W * H; k++) if (w.river[k] >= 2 && !ice[k]) for (const i of w.river[k] === 3 ? [1, 3, 4, 6] : [4, 6]) { const n = nbW(w, k, i); if (n >= 0 && h[n] >= 0) { const o = n * 4; d[o] = riv[0]; d[o + 1] = riv[1]; d[o + 2] = riv[2]; } }
    return img;
  }
  window.FeliVilag = { generate, analyze, riverLines, places, region, hamlets, texture, STYLES, BIOMES, rng };
})();
