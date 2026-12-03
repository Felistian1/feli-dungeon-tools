'use strict';
// 3D kocka fizikával (külső könyvtár nélkül, internet nélkül is működik).
// A chat-dobás eredménye előre ismert: a fizikát előre lefuttatjuk, megnézzük, melyik lap (d4-nél csúcs) kerül felülre,
// és a lapok számozását úgy cseréljük, hogy ott pont a dobott szám álljon. Így a látvány mindig egyezik a chattel.
// Kezeli: d4, d6, d8, d10, d12, d20, d100 (két d10: tízes és egyes). Más kockánál a 2D animáció marad.
(() => {
  const PHI = (1 + Math.sqrt(5)) / 2;
  // ── vektor és kvaternió segédek ─────────────────────────────────
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const qMul = (a, b) => [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  const qNorm = q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
  function qRot(q, v) {
    const [w, x, y, z] = q;
    const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx)];
  }
  function qFromTo(a, b) {
    const d = dot(a, b);
    if (d < -0.9999) { let ax = cross([1, 0, 0], a); if (len(ax) < 1e-3) ax = cross([0, 1, 0], a); ax = norm(ax); return [0, ax[0], ax[1], ax[2]]; }
    const c = cross(a, b);
    return qNorm([1 + d, c[0], c[1], c[2]]);
  }
  function qSlerp(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    if (d < 0) { b = b.map(x => -x); d = -d; }
    if (d > 0.9995) return qNorm(a.map((x, i) => x + (b[i] - x) * t));
    const th = Math.acos(d), s = Math.sin(th);
    const wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
    return a.map((x, i) => x * wa + b[i] * wb);
  }
  const randQ = () => { const u = Math.random(), v = Math.random(), w = Math.random(); return [Math.sqrt(1 - u) * Math.sin(2 * Math.PI * v), Math.sqrt(1 - u) * Math.cos(2 * Math.PI * v), Math.sqrt(u) * Math.sin(2 * Math.PI * w), Math.sqrt(u) * Math.cos(2 * Math.PI * w)]; };

  // ── kocka-geometriák ─────────────────────────────────────────────
  // A lapok rendezése a lap középpontja körüli szög szerint, kifelé mutató normálissal.
  function buildFaces(verts, faceSets) {
    return faceSets.map(set => {
      const c = mul(set.reduce((s, i) => add(s, verts[i]), [0, 0, 0]), 1 / set.length);
      const n0 = norm(c);
      let e1 = sub(verts[set[0]], mul(n0, dot(verts[set[0]], n0))); e1 = norm(e1);
      const e2 = cross(n0, e1);
      const idx = [...set].sort((a, b) => { const pa = sub(verts[a], c), pb = sub(verts[b], c); return Math.atan2(dot(pa, e2), dot(pa, e1)) - Math.atan2(dot(pb, e2), dot(pb, e1)); });
      // Newell-normális
      let n = [0, 0, 0];
      for (let i = 0; i < idx.length; i++) { const p = verts[idx[i]], q = verts[idx[(i + 1) % idx.length]]; n = add(n, [(p[1] - q[1]) * (p[2] + q[2]), (p[2] - q[2]) * (p[0] + q[0]), (p[0] - q[0]) * (p[1] + q[1])]); }
      n = norm(n);
      if (dot(n, c) < 0) { idx.reverse(); n = mul(n, -1); }
      return { idx, n, c };
    });
  }
  // A lapokat a duális test csúcsiránya jelöli ki: az adott irányban legtávolabbi csúcsok alkotják a lapot.
  function fromDual(verts, normals) {
    verts = verts.map(norm);
    const sets = normals.map(n0 => { const n = norm(n0); const ds = verts.map(v => dot(v, n)); const m = Math.max(...ds); return ds.map((d, i) => [d, i]).filter(x => x[0] > m - 1e-4).map(x => x[1]); });
    return { verts, faces: buildFaces(verts, sets) };
  }
  const signs3 = () => { const out = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) out.push([a, b, c]); return out; };
  // ikozaéder (0, ±φ, ±1) ciklikus elrendezésben – így duálisa pontosan a lenti dodekaéder
  const ICO = []; for (const a of [-1, 1]) for (const b of [-1, 1]) { ICO.push([0, a * PHI, b], [a * PHI, b, 0], [b, 0, a * PHI]); }
  const DOD = [...signs3()]; for (const a of [-1, 1]) for (const b of [-1, 1]) { DOD.push([0, a / PHI, b * PHI], [a / PHI, b * PHI, 0], [b * PHI, 0, a / PHI]); }
  const TET = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function d10Geo() {
    const h = (1 - Math.cos(Math.PI / 5)) / (1 + Math.cos(Math.PI / 5)) * 1;   // síklapú „sárkány” lapokhoz
    const verts = [[0, 0, 1], [0, 0, -1]];
    for (let j = 0; j < 10; j++) { const a = j * Math.PI / 5; verts.push([Math.cos(a), Math.sin(a), j % 2 ? h : -h]); }
    const r = j => 2 + ((j % 10) + 10) % 10;
    const sets = [];
    for (let k = 0; k < 5; k++) { sets.push([0, r(2 * k - 1), r(2 * k), r(2 * k + 1)]); sets.push([1, r(2 * k), r(2 * k + 1), r(2 * k + 2)]); }
    const vs = verts.map(v => v.slice());
    return { verts: vs, faces: buildFaces(vs, sets) };
  }
  const GEO = {
    4: fromDual(TET, TET.map(v => mul(v, -1))),
    6: fromDual(signs3(), AX),
    8: fromDual(AX, signs3()),
    10: d10Geo(),
    12: fromDual(DOD, ICO),
    20: fromDual(ICO, DOD)
  };
  const SIZE = { 4: 1.2, 6: 1.02, 8: 1.05, 10: 1.0, 12: 1.06, 20: 1.1 };
  const FONT = { 4: 0.3, 6: 0.62, 8: 0.5, 10: 0.42, 12: 0.42, 20: 0.36 };
  const COLOR = { 4: '#16a34a', 6: '#ea580c', 8: '#0d9488', 10: '#2563eb', 12: '#db2777', 20: '#7c3aed', tens: '#1e40af' };
  // Kocka-skinek (a chat alatti választóban, dice-fx.js; a beállítás közös a játékos ablakkal: localStorage)
  //   color: a kocka színe (nincs = a kockatípus saját színe), ink: a számok színe, alpha: áttetszőség, crit / fumble: kiemelés
  const SKIN_KEY = 'feli-vtt-dice-skin';
  const SKINS = {
    klasszikus: { name: 'Klasszikus (színes)' },
    arany: { name: 'Arany', color: '#c9a24a', ink: '#3a2608', crit: '#ffe27a' },
    csont: { name: 'Csont', color: '#e6d9bd', ink: '#4a3a28' },
    kristaly: { name: 'Kristály', color: '#8fd8ff', ink: '#ffffff', alpha: 0.78 },
    tinta: { name: 'A Könyvtár tintája', color: '#2e2448', ink: '#ecd08f', crit: '#ecd08f' },
    ver: { name: 'Vér', color: '#8e1f22', ink: '#f3d7b0' },
    smaragd: { name: 'Smaragd', color: '#1f7a52', ink: '#e9ffe9' }
  };
  const skin = () => { let k = 'klasszikus'; try { k = localStorage.getItem(SKIN_KEY) || k; } catch (e) { /* nem kritikus */ } return SKINS[k] || SKINS.klasszikus; };

  // ── fizika ──────────────────────────────────────────────────────
  const G = 2600, DT = 1 / 240, REST = 0.32, MU = 0.5;
  function makeBody(type, R, W, H, i, n) {
    const geo = GEO[type === 'tens' ? 10 : type];
    const lane = (i + 0.5) / n;
    return {
      type, geo, R,
      // a jobb alsó részből dobjuk, a kockák a képernyő közepe táján állnak meg
      pos: [W * (0.8 + Math.random() * 0.1), H * (0.6 + lane * 0.25), R * 4 + Math.random() * 60],
      vel: [-(420 + Math.random() * 300), -(120 + Math.random() * 220) + (lane - 0.5) * 220, 120 + Math.random() * 200],
      w: [(Math.random() - 0.5) * 34, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 22],
      q: randQ(), rest: 0, done: false, frames: []
    };
  }
  const lowest = b => { let m = Infinity, mv = null; for (const v of b.geo.verts) { const r = mul(qRot(b.q, v), b.R); const z = b.pos[2] + r[2]; if (z < m) { m = z; mv = r; } } return [m, mv]; };
  function step(b, W, H) {
    if (b.done || b.settled) return;
    b.vel[2] -= G * DT;
    b.pos = add(b.pos, mul(b.vel, DT));
    const wq = [0, b.w[0], b.w[1], b.w[2]];
    const dq = qMul(wq, b.q);
    b.q = qNorm([b.q[0] + 0.5 * DT * dq[0], b.q[1] + 0.5 * DT * dq[1], b.q[2] + 0.5 * DT * dq[2], b.q[3] + 0.5 * DT * dq[3]]);
    const [minZ, r] = lowest(b);
    const I = 0.3 * b.R * b.R;
    if (minZ < 0) {
      b.pos[2] -= minZ;
      const vp = add(b.vel, cross(b.w, r));
      if (vp[2] < 0) {
        const n = [0, 0, 1];
        const rn = cross(r, n);
        const jn = -(1 + REST) * vp[2] / (1 + dot(rn, rn) / I);
        b.vel = add(b.vel, mul(n, jn));
        b.w = add(b.w, mul(cross(r, mul(n, jn)), 1 / I));
        const vt = [vp[0], vp[1], 0], vtl = len(vt);
        if (vtl > 1e-3) {
          const t = mul(vt, 1 / vtl), rt = cross(r, t);
          const jt = Math.max(-vtl / (1 + dot(rt, rt) / I), -MU * jn);
          b.vel = add(b.vel, mul(t, jt));
          b.w = add(b.w, mul(cross(r, mul(t, jt)), 1 / I));
        }
      }
      b.w = mul(b.w, 0.992); b.vel[0] *= 0.996; b.vel[1] *= 0.996;
      // gördülési ellenállás: lassan billegő kocka gyorsabban megáll (különben a d8 sokáig ringatózik)
      if (len(b.vel) < 140 && len(b.w) < 6) { b.w = mul(b.w, 0.965); b.vel[0] *= 0.985; b.vel[1] *= 0.985; }
    }
    // a képernyő szélei
    const m = b.R;
    if (b.pos[0] < m) { b.pos[0] = m; b.vel[0] = Math.abs(b.vel[0]) * 0.55; b.w[2] *= -0.6; }
    if (b.pos[0] > W - m) { b.pos[0] = W - m; b.vel[0] = -Math.abs(b.vel[0]) * 0.55; b.w[2] *= -0.6; }
    if (b.pos[1] < m) { b.pos[1] = m; b.vel[1] = Math.abs(b.vel[1]) * 0.55; }
    if (b.pos[1] > H - m) { b.pos[1] = H - m; b.vel[1] = -Math.abs(b.vel[1]) * 0.55; }
    // nyugalom
    const slow = minZ < 3 && len(b.vel) < 35 && len(b.w) < 2.2;
    b.rest = slow ? b.rest + DT : 0;
    if (b.rest > 0.15) b.done = true;
  }
  function collide(a, b) {
    if (a.settled && b.settled) return;
    const d = sub(b.pos, a.pos), dl = len(d), min = (a.R + b.R) * 0.85;
    if (dl >= min || dl < 1e-6) return;
    const n = mul(d, 1 / dl);
    // a már nyugvó kocka fix akadály (nem mozdulhat, különben a kép és az eredmény elcsúszna)
    if (a.settled || b.settled) {
      const mover = a.settled ? b : a, dir = a.settled ? n : mul(n, -1);
      mover.pos = add(mover.pos, mul(dir, min - dl));
      const rv = dot(mover.vel, dir);
      if (rv < 0) { mover.vel = sub(mover.vel, mul(dir, (1 + 0.45) * rv)); mover.done = false; mover.rest = 0; }
      return;
    }
    const push = (min - dl) / 2;
    a.pos = sub(a.pos, mul(n, push)); b.pos = add(b.pos, mul(n, push));
    const rv = dot(sub(b.vel, a.vel), n);
    if (rv < 0) { const j = -(1 + 0.45) * rv / 2; a.vel = sub(a.vel, mul(n, j)); b.vel = add(b.vel, mul(n, j)); a.done = b.done = false; a.rest = b.rest = 0; }
  }
  // a nyugvó kockát pontosan lapra fektetjük (rövid, sima elfordulás)
  function settle(b) {
    let best = null, bz = Infinity;
    b.geo.faces.forEach((f, i) => { const z = qRot(b.q, f.n)[2]; if (z < bz) { bz = z; best = i; } });
    const nW = qRot(b.q, b.geo.faces[best].n);
    const target = qMul(qFromTo(nW, [0, 0, -1]), b.q);
    const from = b.q, fromPos = b.pos.slice();
    const tmp = { ...b, q: target };
    const endZ = fromPos[2] - lowest(tmp)[0];
    for (let k = 1; k <= 10; k++) {
      const t = k / 10, e = t * t * (3 - 2 * t);
      b.frames.push({ p: [fromPos[0], fromPos[1], fromPos[2] + (endZ - fromPos[2]) * e], q: qSlerp(from, target, e) });
    }
    b.q = target; b.pos = [fromPos[0], fromPos[1], endZ];
  }
  function simulate(bodies, W, H) {
    const maxSteps = Math.round(3.0 / DT);
    for (let s = 0; s < maxSteps; s++) {
      bodies.forEach(b => step(b, W, H));
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) collide(bodies[i], bodies[j]);
      if (s % 4 === 0) bodies.forEach(b => { if (!b.settled) b.frames.push({ p: b.pos.slice(), q: b.q.slice() }); });
      bodies.forEach(b => { if (b.done && !b.settled) { b.settled = true; settle(b); } });
      if (bodies.every(b => b.settled)) break;
    }
    bodies.forEach(b => { if (!b.settled) { b.settled = true; settle(b); } });
  }

  // ── a dobott szám a felső lapra ──────────────────────────────────
  function topIndex(b) {
    if (b.type === 4) { let best = 0, bz = -Infinity; b.geo.verts.forEach((v, i) => { const z = qRot(b.q, v)[2]; if (z > bz) { bz = z; best = i; } }); return best; }
    let best = 0, bz = -Infinity; b.geo.faces.forEach((f, i) => { const z = qRot(b.q, f.n)[2]; if (z > bz) { bz = z; best = i; } }); return best;
  }
  function assignLabels(b, wanted) {
    const count = b.type === 4 ? 4 : b.geo.faces.length;
    let labels;
    if (b.type === 'tens') labels = Array.from({ length: 10 }, (_, i) => (i === 0 ? '00' : String(i * 10)));
    else if (b.type === 'units') labels = Array.from({ length: 10 }, (_, i) => String(i));
    else labels = Array.from({ length: count }, (_, i) => String(i + 1));
    const top = topIndex(b), want = labels.indexOf(wanted);
    if (want >= 0 && want !== top) [labels[top], labels[want]] = [labels[want], labels[top]];
    b.labels = labels;
  }

  // ── rajzolás ────────────────────────────────────────────────────
  // enyhe rálátás felülről: a felső lap (a dobott szám) szemből látszik, de az oldalak is
  const TILT = 0.32, CT = Math.cos(TILT), ST = Math.sin(TILT);
  const LIGHT = norm([-0.45, -0.55, 0.9]);
  const proj = p => [p[0], p[1] * CT - p[2] * ST, p[1] * ST + p[2] * CT];
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255;
    const f = c => Math.max(0, Math.min(255, Math.round(c * k)));
    return `rgb(${f(r)},${f(g)},${f(bl)})`;
  }
  function drawDie(ctx, b, fr, dpr, st) {
    const p = proj(fr.p);
    const R = b.R;
    // árnyék az asztalon
    const sh = proj([fr.p[0] + fr.p[2] * 0.25, fr.p[1] + fr.p[2] * 0.15, 0]);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = (st.alpha ?? 1) * Math.max(0.12, 0.38 - fr.p[2] / 900);
    ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(sh[0], sh[1], R * 0.95, R * 0.95 * CT, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = st.alpha ?? 1;
    const base = st.color;
    const vs = b.geo.verts.map(v => mul(qRot(fr.q, v), R));
    for (const f of b.geo.faces) {
      const n = qRot(fr.q, f.n);
      const nd = n[1] * ST + n[2] * CT;
      if (nd <= 0.001) continue;
      const pts = f.idx.map(i => proj(add(fr.p, vs[i])));
      const k = 0.5 + 0.55 * Math.max(0, dot(n, LIGHT));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath();
      ctx.fillStyle = shade(base, k); ctx.fill();
      ctx.strokeStyle = shade(base, 0.55); ctx.lineWidth = 1.2; ctx.stroke();
      if (!b.labels || nd < 0.2) continue;
      const c = mul(qRot(fr.q, f.c), R);
      const textOn = (pos, up, text, size) => {
        // a lap síkjában fekvő szöveg: két vetített tengelyből affin transzformáció
        const right = norm(cross(up, n));
        const P = proj(add(fr.p, pos)), Pr = proj(add(add(fr.p, pos), mul(right, 10))), Pu = proj(add(add(fr.p, pos), mul(up, 10)));
        let ax = [(Pr[0] - P[0]) / 10, (Pr[1] - P[1]) / 10], ay = [-(Pu[0] - P[0]) / 10, -(Pu[1] - P[1]) / 10];
        if (ax[0] * ay[1] - ax[1] * ay[0] < 0) ax = [-ax[0], -ax[1]];
        ctx.setTransform(dpr * ax[0], dpr * ax[1], dpr * ay[0], dpr * ay[1], dpr * P[0], dpr * P[1]);
        ctx.font = `800 ${size}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = st.ink || '#fff';
        ctx.fillText(text, 0, 0);
        if (text === '6' || text === '9') { ctx.fillRect(-size * 0.22, size * 0.42, size * 0.44, Math.max(1.5, size * 0.07)); }
      };
      if (b.type === 4) {
        f.idx.forEach(vi => { const v = vs[vi]; const pos = add(c, mul(sub(v, c), 0.56)); textOn(pos, norm(sub(v, c)), b.labels[vi], R * FONT[4]); });
      } else {
        const fi = b.geo.faces.indexOf(f);
        const up = norm(sub(vs[f.idx[0]], c));
        const typeKey = b.type === 'tens' || b.type === 'units' ? 10 : b.type;
        const txt = b.labels[fi];
        textOn(c, up, txt, R * FONT[typeKey] * (txt.length > 1 ? 0.8 : 1));
      }
    }
    ctx.globalAlpha = 1;
  }

  // ── eredmény-címke ──────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
  .d3-canvas{position:fixed;inset:0;width:100vw;height:100vh;z-index:13500;pointer-events:none}
  .d3-result{position:fixed;left:50%;bottom:9vh;transform:translate(-50%,10px);z-index:13501;pointer-events:none;opacity:0;transition:opacity .25s,transform .25s;
    display:flex;flex-direction:column;align-items:center;gap:2px;padding:10px 22px 12px;border-radius:18px;background:rgba(12,10,24,.86);color:#f5f3ff;
    border:1px solid rgba(167,139,250,.45);box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:Nunito,system-ui,sans-serif;text-align:center}
  .d3-result.show{opacity:1;transform:translate(-50%,0)}
  .d3-result .who{font-size:13px;font-weight:700;opacity:.8}
  .d3-result .tot{font-size:34px;font-weight:900;line-height:1.1}
  .d3-result .sub{font-size:12px;opacity:.75}
  .d3-result .ban{font-size:15px;font-weight:900;letter-spacing:.06em;text-transform:uppercase}
  .d3-result.crit{border-color:#facc15;box-shadow:0 0 40px rgba(250,204,21,.45)} .d3-result.crit .ban{color:#facc15}
  .d3-result.fumble{border-color:#ef4444;box-shadow:0 0 40px rgba(239,68,68,.4)} .d3-result.fumble .ban{color:#f87171}`;
  document.head.appendChild(style);

  let current = null;
  function stop() {
    if (!current) return;
    const c = current; current = null;
    cancelAnimationFrame(c.raf); c.timers.forEach(clearTimeout);
    c.canvas.style.transition = 'opacity .35s'; c.canvas.style.opacity = '0'; c.res.classList.remove('show');
    setTimeout(() => { c.canvas.remove(); c.res.remove(); }, 380);
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });

  const SUPPORTED = new Set([4, 6, 8, 10, 12, 20, 100]);
  const MAX_DICE = 10;

  // true: lejátszotta; false: ezt a dobást nem tudja (a 2D animáció marad)
  function play(detail) {
    const sides = Number(detail && detail.sides);
    if (!detail || !Array.isArray(detail.values) || !detail.values.length || !SUPPORTED.has(sides)) return false;
    stop();
    const W = innerWidth, H = innerHeight / CT;   // az asztal a dőlt nézet miatt „hosszabb”
    const base = Math.max(22, Math.min(40, Math.min(innerWidth, innerHeight) / 24));
    const cain = detail.cain || null;
    const keptIdx = Number.isInteger(detail.kept) ? detail.kept : null;
    // kockák listája (d100: tízes + egyes)
    const specs = [];
    detail.values.forEach((v, vi) => {
      if (sides === 100) { specs.push({ type: 'tens', want: Math.floor((v % 100) / 10) === 0 ? '00' : String(Math.floor((v % 100) / 10) * 10), vi }); specs.push({ type: 'units', want: String(v % 10), vi }); }
      else specs.push({ type: sides, want: String(v), vi });
    });
    const shown = specs.slice(0, MAX_DICE);
    const hiddenCount = detail.values.length - new Set(shown.map(s => s.vi)).size;
    const bodies = shown.map((s, i) => { const t = s.type === 'units' ? 10 : s.type; const b = makeBody(s.type === 'tens' ? 'tens' : s.type === 'units' ? 'units' : t, base * SIZE[t === 'tens' ? 10 : t], W, H, i, shown.length); b.spec = s; return b; });
    // a d100 két kockája d10-es geometriát használ
    bodies.forEach(b => { if (b.type === 'tens' || b.type === 'units') b.geo = GEO[10]; });
    simulate(bodies, W, H);
    bodies.forEach(b => assignLabels(b, b.spec.want));

    const natural = sides === 20 && (detail.values.length === 1 || keptIdx !== null) ? detail.values[keptIdx !== null ? keptIdx : 0] : null;
    const isCrit = natural === 20, isFumble = natural === 1;
    const cainFail = !!cain && cain.successes === 0;

    const canvas = document.createElement('canvas');
    canvas.className = 'd3-canvas';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');

    const res = document.createElement('div');
    res.className = 'd3-result' + (isCrit ? ' crit' : isFumble || cainFail ? ' fumble' : cain ? ' crit' : '');
    const modeTxt = detail.mode === 'adv' ? ' · előny' : detail.mode === 'dis' ? ' · hátrány' : '';
    const who = document.createElement('div'); who.className = 'who';
    who.textContent = cain ? `${detail.who || 'Dobás'} · ${cain.label || 'CAIN'}${cain.hard ? ' · nehéz' : ''}` : `${detail.who || 'Dobás'} · ${detail.values.length}d${sides}${modeTxt}`;
    const tot = document.createElement('div'); tot.className = 'tot'; tot.textContent = cain ? `${detail.total} siker` : `= ${detail.total}`;
    const subParts = [];
    if (hiddenCount > 0) subParts.push(`+${hiddenCount} kocka nem látszik`);
    if (detail.mod) subParts.push(`módosító ${detail.mod > 0 ? '+' : '−'}${Math.abs(detail.mod)}`);
    if (cain && cain.risk != null) subParts.push(`kockázat: ${cain.risk}`);
    const sub = document.createElement('div'); sub.className = 'sub'; sub.textContent = subParts.join(' · ');
    const ban = document.createElement('div'); ban.className = 'ban';
    ban.textContent = cain ? (cainFail ? 'Kudarc' : (cain.successes >= 3 ? 'Nagyszerű siker' : 'Siker')) : isCrit ? 'Kritikus találat!' : isFumble ? 'Mellédobás!' : '';
    res.append(who, tot);
    if (ban.textContent) res.append(ban);
    if (sub.textContent) res.append(sub);
    document.body.appendChild(res);

    const total = Math.max(...bodies.map(b => b.frames.length));
    const t0 = performance.now();
    const timers = [];
    current = { canvas, res, raf: 0, timers };
    let finished = false;
    const sk = skin();
    const styleOf = (b, settled) => {
      const vi = b.spec.vi, v = detail.values[vi];
      let color = sk.color || (b.type === 'tens' ? COLOR.tens : COLOR[b.type === 'units' ? 10 : b.type]);
      let alpha = sk.alpha || 1, ink = sk.ink || '#fff';
      if (cain) color = settled && v >= (cain.thr || 4) ? (sk.crit || '#ca8a04') : (sk.color || '#3b2a63');
      if (settled) {
        if (keptIdx !== null && vi !== keptIdx) alpha *= 0.4;
        else if (isCrit && sides === 20) { color = sk.crit || '#ca8a04'; if (sk.crit) ink = '#2a1a05'; }
        else if (isFumble && sides === 20) { color = '#b91c1c'; ink = '#fff'; }
        if (cain && v < (cain.thr || 4)) alpha *= 0.55;
      }
      return { color, alpha, ink };
    };
    const frame = now => {
      // a requestAnimationFrame időbélyege a képkocka elejét jelzi, ezért lehet kicsit korábbi, mint t0
      const fi = Math.max(0, Math.floor((now - t0) / (1000 / 60)));
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // távolabbi (a képernyőn feljebb lévő) kocka előbb
      const order = bodies.map(b => ({ b, fr: b.frames[Math.min(fi, b.frames.length - 1)] })).sort((x, y) => proj(x.fr.p)[2] - proj(y.fr.p)[2]);
      order.forEach(({ b, fr }) => drawDie(ctx, b, fr, dpr, styleOf(b, fi >= b.frames.length - 1)));
      if (fi >= total - 1) {
        if (!finished) {
          finished = true;
          res.classList.add('show');
          if ((isCrit || isFumble) && window.FeliDiceFx && window.FeliDiceFx.screenFx) window.FeliDiceFx.screenFx(isCrit);
          timers.push(setTimeout(stop, (isCrit || isFumble) ? 3200 : 2300));
        }
        if (fi > total + 2) return;   // utolsó kép marad, nincs több rajzolás
      }
      if (current && current.canvas === canvas) current.raf = requestAnimationFrame(frame);
    };
    current.raf = requestAnimationFrame(frame);
    return true;
  }

  // Önellenőrzés (rajzolás nélkül): minden kockára visszaadja a kívánt és a ténylegesen felül lévő számot,
  // valamint azt, hogy a végső helyzetben tényleg lapon fekszik-e.
  function selfTest(sides, values) {
    const W = 1280, H = 800 / CT;
    const specs = [];
    values.forEach(v => {
      if (sides === 100) { specs.push({ type: 'tens', want: Math.floor((v % 100) / 10) === 0 ? '00' : String(Math.floor((v % 100) / 10) * 10) }); specs.push({ type: 'units', want: String(v % 10) }); }
      else specs.push({ type: sides, want: String(v) });
    });
    const bodies = specs.map((s, i) => { const b = makeBody(s.type, 30, W, H, i, specs.length); b.geo = GEO[typeof s.type === 'number' ? s.type : 10]; b.spec = s; return b; });
    const t0 = performance.now();
    simulate(bodies, W, H);
    const ms = performance.now() - t0;
    return bodies.map(b => {
      assignLabels(b, b.spec.want);
      const top = topIndex(b);
      const downZ = Math.min(...b.geo.faces.map(f => qRot(b.q, f.n)[2]));
      return { want: b.spec.want, top: b.labels[top], flat: downZ < -0.999, frames: b.frames.length, ms: Math.round(ms) };
    });
  }

  window.FeliDice3D = { play, stop, supports: s => SUPPORTED.has(Number(s)), selfTest, skins: Object.entries(SKINS).map(([k, s]) => [k, s.name]), skinKey: SKIN_KEY };

  // Skin-választó a dobás-animáció mellé (a chat alatt); csak 3D módban látszik
  const modeSel = document.getElementById('diceAnimMode');
  if (modeSel) {
    const lab = document.createElement('label'); lab.className = 'field dice-anim-mode dice-skin';
    const sel = document.createElement('select'); sel.id = 'diceSkin'; sel.title = 'A 3D kockák kinézete';
    Object.entries(SKINS).forEach(([k, s]) => { const o = document.createElement('option'); o.value = k; o.textContent = s.name; sel.appendChild(o); });
    try { sel.value = localStorage.getItem(SKIN_KEY) || 'klasszikus'; } catch (e) { /* nem kritikus */ }
    const sync = () => { lab.style.display = modeSel.value === '3d' ? '' : 'none'; };
    sel.addEventListener('change', () => {
      try { localStorage.setItem(SKIN_KEY, sel.value); } catch (e) { /* nem kritikus */ }
      const v = 1 + Math.floor(Math.random() * 20);   // próbadobás az új kinézettel
      window.FeliDiceFx && window.FeliDiceFx.play({ who: 'Próba', sides: 20, values: [v], kept: null, mod: 0, total: v, mode: null });
    });
    modeSel.addEventListener('change', sync); sync();
    lab.append(document.createTextNode('🎨 Kocka '), sel);
    (modeSel.closest('label') || modeSel).insertAdjacentElement('afterend', lab);
  }
})();
