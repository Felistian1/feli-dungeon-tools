'use strict';
/* Világtérkép-generátor – a világkészítő mag.
   John Olsson „Fractal Worldmap Generator” 2.2-jének (1999) JavaScript-átirata, GPL v2 vagy újabb licenccel.
   Az eredeti C-forrás és a licenc: Map Gen\Fractal Worldmap\.
   Ugyanaz az eljárás: a gömböt sok véletlen főkör („törésvonal”) mentén emeli az egyik, süllyeszti a másik oldalon,
   aztán a magasságokból a vízszint (a víz aránya) és a sarki jégsapkák (elárasztásos kitöltés) adják a térképet.
   Eltérések: ismételhető véletlen (mag), tetszőleges felbontás, a víz és a jég aránya a gömb valódi területe szerint,
   a jégsapka-kitöltés rekurzió nélkül. A rajzolás (színek, domborzat-árnyék, gömb) itt, a felület a vilagterkep.html-ben. */
(() => {
  const SENT = -2147483648;   // az eredeti INT_MIN: „ide még nem ért törésvonal”
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // o: { W (szélesség, páros), seed, faults, water (0–100), ice (0–100) } → { W, H, h (−1…0 tenger, 0…1 szárazföld), ice (1 = jég) }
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
    // a gömb másik fele tükrözve (az eredetiben is csak a felét számolja)
    const idx2 = (X / 2) * Y;
    for (let j = 0, row = 0; j < X / 2; j++, row += Y) for (let i = 1; i < Y; i++) map[row + idx2 + Y - i] = map[row + i];
    // oszloponként összegezve lesz belőle magasság
    let max = -Infinity, min = Infinity;
    for (let j = 0, row = 0; j < X; j++, row += Y) { let c = map[row]; for (let i = 1; i < Y; i++) { const v = map[row + i]; if (v !== SENT) c += v; map[row + i] = c; } }
    const area = new Float32Array(Y); let tot = 0; for (let i = 0; i < Y; i++) { area[i] = Math.cos(((i + .5) / Y - .5) * Math.PI); tot += area[i] * X; }
    // simítás (újítás): a törésvonalak éles lépcsői helyett lágy domborzat; kelet–nyugat irányban körbefut
    const hf = Float32Array.from(map), tmp = new Float32Array(X * Y), r = Math.max(1, Math.round(X / 380 * (o.smooth == null ? 1 : o.smooth)));
    for (let pass = 0; pass < 2; pass++) {
      // kelet–nyugat irányban a sarkok felé szélesebben (a gömbön ott egy pixel kisebb terület), körbefutó mozgóátlaggal
      const pre = new Float64Array(X + 1);
      for (let y = 0; y < Y; y++) {
        const ry = Math.min(X / 2 - 1, Math.round(r / Math.max(.015, area[y])));
        for (let x = 0; x < X; x++) pre[x + 1] = pre[x] + hf[x * Y + y];
        const sum = (a, b) => a <= b ? pre[b + 1] - pre[a] : pre[X] - pre[a] + pre[b + 1];
        for (let x = 0; x < X; x++) tmp[x * Y + y] = sum(((x - ry) % X + X) % X, (x + ry) % X) / (2 * ry + 1);
      }
      for (let x = 0; x < X; x++) for (let y = 0; y < Y; y++) { let s = 0; for (let d = -r; d <= r; d++) s += tmp[x * Y + Math.max(0, Math.min(Y - 1, y + d))]; hf[x * Y + y] = s / (2 * r + 1); }
    }
    for (let i = 0; i < X * Y; i++) { const v = hf[i]; if (v > max) max = v; if (v < min) min = v; }
    if (max === min) max = min + 1;
    // vízszint: ahol a gömb területének „water” százaléka víz alá kerül (szélesség szerint súlyozva)
    const B = 2048, hist = new Float64Array(B), bin = v => Math.min(B - 1, Math.floor((v - min) / (max - min) * B));
    for (let j = 0, row = 0; j < X; j++, row += Y) for (let i = 0; i < Y; i++) hist[bin(hf[row + i])] += area[i];
    let sea = min, acc = 0; const want = Math.max(0, Math.min(100, o.water)) / 100 * tot;
    for (let b = 0; b < B; b++) { acc += hist[b]; if (acc >= want) { sea = min + (b + 1) / B * (max - min); break; } if (b === B - 1) sea = max + 1; }
    // kimenet sorfolytonosan (x + y·W), normált magassággal
    const W = X, H = Y, h = new Float32Array(W * H), q = new Uint8Array(W * H);
    for (let x = 0, row = 0; x < W; x++, row += Y) for (let y = 0; y < H; y++) {
      const v = hf[row + y], n = v < sea ? -Math.min(1, (sea - v) / Math.max(1e-6, sea - min)) : Math.min(1, (v - sea) / Math.max(1e-6, max - sea)), k = x + y * W;
      h[k] = n; q[k] = n < 0 ? 1 + Math.min(14, Math.floor((n + 1) * 15)) : 16 + Math.min(14, Math.floor(n * 15));   // az eredeti 1–15 / 16–30 színsávjai
    }
    // jégsapkák a sarkoktól befelé: a szélességgel nő az esély, a hegyek hamarabb fagynak, a mély tenger később;
    // a határ úgy áll be, hogy a jég a gömb területének a kért részét fedje (az eredeti elárasztásos kitöltése helyett,
    // ami nagy felbontásnál a partok mentén végigkúszott)
    const ice = new Uint8Array(W * H), want2 = Math.max(0, Math.min(100, o.ice)) / 100 * tot;
    if (want2 > 0) {
      const sc = new Float32Array(W * H), hb = new Float64Array(B);
      for (let y = 0; y < H; y++) { const lat = Math.abs((y + .5) / H - .5) * 2; for (let x = 0; x < W; x++) { const k = x + y * W, v = h[k]; sc[k] = lat + (v > 0 ? v * .22 : v * .08) + Math.sin(x * 12.9898 / W * 40 + y * .37) * .012; hb[Math.max(0, Math.min(B - 1, Math.floor(sc[k] / 1.3 * B)))] += area[y]; } }
      let a2 = 0, thr = 2; for (let b = B - 1; b >= 0; b--) { a2 += hb[b]; if (a2 >= want2) { thr = b / B * 1.3; break; } }
      for (let k = 0; k < W * H; k++) if (sc[k] >= thr) ice[k] = 1;
    }
    return { W, H, h, ice, q };
  }

  // ───── színvilágok: tenger (mélytől a partig) és szárazföld (parttól a csúcsig) színátmenetei ─────
  const C = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
  const STYLES = {
    atlasz: { name: '🗺 Atlasz', sea: ['#0d2a52', '#1d4f86', '#3c7fb8', '#7fb8dc'], land: ['#5f9a4c', '#9bbd62', '#d6c77c', '#a8835a', '#8a7a6e', '#f4f2ee'], ice: ['#e9f2f8', '#ffffff'], coast: null, shade: .9, grid: 'rgba(255,255,255,.22)' },
    pergamen: { name: '📜 Pergamen', sea: ['#7f9a96', '#9cb0a6', '#b6c2b0', '#ccd1b9'], land: ['#efe2bd', '#e8d6a8', '#d9c08a', '#c2a26b', '#9d7f52', '#7a5f3c'], ice: ['#f4ecd6', '#fbf6e8'], coast: '#4a3218', shade: 1.2, grid: 'rgba(74,50,24,.25)', waves: true },
    eredeti: { name: '🖥 Eredeti (1999)', olsson: true, coast: null, shade: 0, grid: 'rgba(255,255,255,.25)' },
    tervrajz: { name: '📐 Tervrajz', sea: ['#1c2f5a', '#22396b', '#284279', '#2e4b86'], land: ['#3d5c9c', '#4a69a8', '#5876b4', '#6683c0', '#7591cb', '#8aa3d6'], ice: ['#b9c8e8', '#d6e0f4'], coast: '#f2f6ff', shade: .5, grid: 'rgba(242,246,255,.28)' },
    vulkan: { name: '🌋 Vulkáni', sea: ['#1a0c0a', '#2e110c', '#4a1a10', '#6b2a14'], land: ['#3a3533', '#4b4441', '#5e5450', '#7a3b22', '#c2551f', '#ffb347'], ice: ['#5a5552', '#8a8582'], coast: '#ff7a2f', shade: 1, grid: 'rgba(255,140,60,.25)' }
  };
  // az eredeti program 49 színes palettája (1–15 tenger, 16–31 szárazföld, 32–48 jég)
  const OR = [0,0,0,0,0,0,0,0,34,68,102,119,136,153,170,187,0,34,34,119,187,255,238,221,204,187,170,153,136,119,85,68,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  const OG = [0,0,17,51,85,119,153,204,221,238,255,255,255,255,255,255,68,102,136,170,221,187,170,136,136,102,85,85,68,51,51,34,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  const OB = [0,68,102,136,170,187,221,255,255,255,255,255,255,255,255,255,0,0,0,0,0,34,34,34,34,34,34,34,34,34,17,0,255,250,245,240,235,230,225,220,215,210,205,200,195,190,185,180,175];
  function ramp(stops, t) { const s = stops.map(C), f = Math.max(0, Math.min(1, t)) * (s.length - 1), i = Math.min(s.length - 2, Math.floor(f)), u = f - i; return [0, 1, 2].map(c => s[i][c] + (s[i + 1][c] - s[i][c]) * u); }

  // a világ képe sík (szélesség–hosszúság) vetületben; lon0: a kép közepének hosszúsága fokban
  function texture(w, style, opt = {}) {
    const S = STYLES[style] || STYLES.atlasz, { W, H, h, ice, q } = w, img = new ImageData(W, H), d = img.data, sh = Math.round((opt.lon0 || 0) / 360 * W);
    const at = (x, y) => h[((x % W) + W) % W + Math.max(0, Math.min(H - 1, y)) * W];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const sx = ((x + sh) % W + W) % W, k = sx + y * W, v = h[k], o = (x + y * W) * 4; let c;
      if (S.olsson) { const i = ice[k] ? (q[k] < 16 ? 32 : Math.min(48, q[k] + 17)) : q[k]; c = [OR[i], OG[i], OB[i]]; }
      else if (ice[k]) c = ramp(S.ice, v < 0 ? .2 : .6 + v * .4);
      else if (v < 0) { c = ramp(S.sea, 1 + v); if (S.waves && v > -.5 && ((x + Math.round(Math.sin(y * .7) * 2)) % 7 === 0) && ((y % 3) === 0)) c = c.map(z => z * .9); }
      else c = ramp(S.land, Math.pow(v, .8));
      if (S.shade && v >= 0) { const g = (at(sx - 1, y - 1) - at(sx + 1, y + 1)) * W / 256 * 1.2 * S.shade, f = Math.max(.6, Math.min(1.35, 1 + g)); c = c.map(z => z * f); }
      if (S.coast && v >= 0 && (at(sx - 1, y) < 0 || at(sx + 1, y) < 0 || at(sx, y - 1) < 0 || at(sx, y + 1) < 0)) c = C(S.coast);
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    return img;
  }
  window.FeliVilag = { generate, texture, STYLES };
})();
