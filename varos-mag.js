/* Középkori városgenerátor – JavaScript-átültetés.
   Eredeti: „Medieval Fantasy City Generator” (TownGeneratorOS), © Oleg Dolya (Watabou), Haxe/OpenFL.
   Licenc: GNU General Public License v3 (lásd „Map Gen/LICENSE”); ez az átirat ugyanúgy a GPL v3 alá tartozik.
   Változtatások (2026-12-03): Haxe → JavaScript; választható fal / vár / piactér; védelem a végtelen ciklusok ellen;
   rajzolás és felület külön fájlban (varosgenerator.html). */
'use strict';
(() => {
  // ───── véletlen (azonos mag = azonos város) ─────
  const N = 2147483647; let seed = 1;
  const R = {
    reset(s) { seed = s; },
    float() { seed = Math.floor((seed * 48271) % N); return seed / N; },
    normal() { return (R.float() + R.float() + R.float()) / 3; },
    int(a, b) { return Math.trunc(a + R.float() * (b - a)); },
    bool(c = .5) { return R.float() < c; },
    fuzzy() { return R.normal(); }
  };
  const bad = m => { throw new Error(m); };

  // ───── pontok és tömbök ─────
  const pt = (x = 0, y = 0) => ({ x, y });
  const sub = (a, b) => pt(a.x - b.x, a.y - b.y), add = (a, b) => pt(a.x + b.x, a.y + b.y), mul = (a, f) => pt(a.x * f, a.y * f);
  const len = a => Math.hypot(a.x, a.y), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), dot = (a, b) => a.x * b.x + a.y * b.y;
  const norm = (a, l = 1) => { const k = len(a); return k ? mul(a, l / k) : pt(); };
  const rot90 = a => pt(-a.y, a.x), setp = (a, b) => { a.x = b.x; a.y = b.y; }, sign = v => (v > 0) - (v < 0);
  const last = a => a[a.length - 1], drop = (a, e) => { const i = a.indexOf(e); if (i >= 0) a.splice(i, 1); };
  const minBy = (a, f) => { let r = a[0], m = f(r); for (let i = 1; i < a.length; i++) { const v = f(a[i]); if (v < m) { r = a[i]; m = v; } } return r; };
  const maxBy = (a, f) => { let r = a[0], m = f(r); for (let i = 1; i < a.length; i++) { const v = f(a[i]); if (v > m) { r = a[i]; m = v; } } return r; };
  const pick = a => a[Math.trunc(R.float() * a.length)];

  const cross = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
  function intersect(x1, y1, dx1, dy1, x2, y2, dx2, dy2) {
    const d = dx1 * dy2 - dy1 * dx2; if (d === 0) return null;
    const t2 = (dy1 * (x2 - x1) - dx1 * (y2 - y1)) / d;
    return pt(dx1 !== 0 ? (x2 - x1 + dx2 * t2) / dx1 : (y2 - y1 + dy2 * t2) / dy1, t2);
  }
  const lerp = (a, b, r = .5) => pt(a.x + (b.x - a.x) * r, a.y + (b.y - a.y) * r);
  const dist2line = (x1, y1, dx, dy, x0, y0) => (dx * y0 - dy * x0 + (y1 + dy) * x1 - (x1 + dx) * y1) / Math.sqrt(dx * dx + dy * dy);

  // ───── sokszögek (pontok tömbje; a szomszédos városrészek ugyanazokat a pont-objektumokat használják) ─────
  const P = {
    square(p) { let s = 0, a = last(p); for (const b of p) { s += a.x * b.y - b.x * a.y; a = b; } return s / 2; },
    edges(p, f) { for (let i = 0; i < p.length; i++) f(p[i], p[(i + 1) % p.length], i); },
    perimeter(p) { let l = 0; P.edges(p, (a, b) => { l += dist(a, b); }); return l; },
    compactness(p) { const l = P.perimeter(p); return 4 * Math.PI * P.square(p) / (l * l); },
    center(p) { const c = pt(); for (const v of p) { c.x += v.x; c.y += v.y; } return mul(c, 1 / p.length); },
    centroid(p) {
      let x = 0, y = 0, a = 0;
      P.edges(p, (v, w) => { const f = cross(v.x, v.y, w.x, w.y); a += f; x += (v.x + w.x) * f; y += (v.y + w.y) * f; });
      return pt(x / (3 * a), y / (3 * a));
    },
    next: (p, a) => p[(p.indexOf(a) + 1) % p.length],
    prev: (p, a) => p[(p.indexOf(a) + p.length - 1) % p.length],
    vector: (p, v) => sub(P.next(p, v), v),
    convex: p => p.every((v, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return cross(v.x - a.x, v.y - a.y, b.x - v.x, b.y - v.y) > 0; }),
    smoothVertex(p, v, f = 1) { const a = P.prev(p, v), b = P.next(p, v); return pt((a.x + v.x * f + b.x) / (2 + f), (a.y + v.y * f + b.y) / (2 + f)); },
    smoothAll: (p, f) => p.map((v, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return pt((a.x + v.x * f + b.x) / (2 + f), (a.y + v.y * f + b.y) / (2 + f)); }),
    // az eredeti is így számol (az első csúcs távolsága); a városok kinézete erre van hangolva
    distance: (p, q) => dist(p[0], q),
    findEdge(p, a, b) { const i = p.indexOf(a); return i !== -1 && p[(i + 1) % p.length] === b ? i : -1; },
    borders(p, q) {
      for (let i = 0; i < p.length; i++) {
        const j = q.indexOf(p[i]);
        if (j !== -1) { const n = p[(i + 1) % p.length]; if (n === q[(j + 1) % q.length] || n === q[(j + q.length - 1) % q.length]) return true; }
      }
      return false;
    },
    split(p, a, b) { let i = p.indexOf(a), j = p.indexOf(b); if (i > j) [i, j] = [j, i]; return [p.slice(i, j + 1), p.slice(j).concat(p.slice(0, i + 1))]; },
    cut(p, p1, p2, gap = 0) {
      const dx1 = p2.x - p1.x, dy1 = p2.y - p1.y; let e1 = 0, r1 = 0, e2 = 0, r2 = 0, count = 0;
      P.edges(p, (a, b, i) => {
        const t = intersect(p1.x, p1.y, dx1, dy1, a.x, a.y, b.x - a.x, b.y - a.y);
        if (t && t.y >= 0 && t.y <= 1) { if (count === 0) { e1 = i; r1 = t.x; } else if (count === 1) { e2 = i; r2 = t.x; } count++; }
      });
      if (count !== 2) return [p.slice()];
      const a = pt(p1.x + dx1 * r1, p1.y + dy1 * r1), b = pt(p1.x + dx1 * r2, p1.y + dy1 * r2);
      let h1 = [a, ...p.slice(e1 + 1, e2 + 1), b], h2 = [b, ...p.slice(e2 + 1), ...p.slice(0, e1 + 1), a];
      if (gap > 0) { h1 = P.peel(h1, b, gap / 2); h2 = P.peel(h2, a, gap / 2); }
      const v = sub(p[(e1 + 1) % p.length], p[e1]);
      return cross(dx1, dy1, v.x, v.y) > 0 ? [h1, h2] : [h2, h1];
    },
    peel(p, v1, d) { const v2 = P.next(p, v1), n = norm(rot90(sub(v2, v1)), d); return P.cut(p, add(v1, n), add(v2, n))[0]; },
    shrink(p, d) { let q = p.slice(); P.edges(p, (a, b, i) => { if (d[i] > 0) { const n = norm(rot90(sub(b, a)), d[i]); q = P.cut(q, add(a, n), add(b, n))[0]; } }); return q; },
    shrinkEq: (p, d) => P.shrink(p, p.map(() => d)),
    // befelé tolás homorú sokszögnél: önmetszések feloldása, majd a legnagyobb rész
    buffer(p, d) {
      const q = [], D = 1e-6;
      P.edges(p, (a, b, i) => { if (d[i] === 0) q.push(a, b); else { const n = norm(rot90(sub(b, a)), d[i]); q.push(add(a, n), add(b, n)); } });
      let was, lastEdge = 0, guard = 0;
      do {
        was = false; const n = q.length;
        if (++guard > 300) bad('buffer');
        for (let i = lastEdge; i < n - 2 && !was; i++) {
          lastEdge = i;
          const a = q[i], dx1 = q[i + 1].x - a.x, dy1 = q[i + 1].y - a.y;
          for (let j = i + 2; j < (i > 0 ? n : n - 1); j++) {
            const b = q[j], c = j < n - 1 ? q[j + 1] : q[0], t = intersect(a.x, a.y, dx1, dy1, b.x, b.y, c.x - b.x, c.y - b.y);
            if (t && t.x > D && t.x < 1 - D && t.y > D && t.y < 1 - D) {
              const m = pt(a.x + dx1 * t.x, a.y + dy1 * t.x);
              q.splice(j + 1, 0, m); q.splice(i + 1, 0, m); was = true; break;
            }
          }
        }
      } while (was);
      const regular = q.map((_, i) => i); let best = null, bestSq = -Infinity;
      while (regular.length) {
        const idx = [], start = regular[0]; let i = start;
        do {
          idx.push(i); drop(regular, i);
          if (idx.length > q.length) bad('buffer');
          const nx = (i + 1) % q.length, v = q[nx]; let n1 = q.indexOf(v); if (n1 === nx) n1 = q.lastIndexOf(v);
          i = n1 === -1 ? nx : n1;
        } while (i !== start);
        const part = idx.map(k => q[k]), s = P.square(part); if (s > bestSq) { best = part; bestSq = s; }
      }
      return best;
    },
    weights(p, c) { const d = p.map(v => 1 / dist(v, c)), s = d.reduce((a, b) => a + b, 0); return d.map(v => v / s); },
    rect: (w, h) => [pt(-w / 2, -h / 2), pt(w / 2, -h / 2), pt(w / 2, h / 2), pt(-w / 2, h / 2)],
    circle: r => Array.from({ length: 16 }, (_, i) => pt(r * Math.cos(i / 8 * Math.PI), r * Math.sin(i / 8 * Math.PI))),
    rotate(p, a) { const c = Math.cos(a), s = Math.sin(a); for (const v of p) { const x = v.x * c - v.y * s; v.y = v.y * c + v.x * s; v.x = x; } },
    offset(p, o) { const { x, y } = o; for (const v of p) { v.x += x; v.y += y; } },
    inside(p, q) { let r = false; P.edges(p, (a, b) => { if ((a.y > q.y) !== (b.y > q.y) && q.x < (b.x - a.x) * (q.y - a.y) / (b.y - a.y) + a.x) r = !r; }); return r; }
  };

  // ───── Voronoi ─────
  function triangle(p1, p2, p3) {
    const s = (p2.x - p1.x) * (p2.y + p1.y) + (p3.x - p2.x) * (p3.y + p2.y) + (p1.x - p3.x) * (p1.y + p3.y);
    const t = { p1, p2: s > 0 ? p2 : p3, p3: s > 0 ? p3 : p2 };
    // körülírt kör (az eredeti képlete nullával osztott, ha két pont egy magasságban volt)
    const bx = p2.x - p1.x, by = p2.y - p1.y, cx = p3.x - p1.x, cy = p3.y - p1.y, d = 2 * (bx * cy - by * cx), b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
    t.c = pt(p1.x + (cy * b2 - by * c2) / d, p1.y + (bx * c2 - cx * b2) / d); t.r = dist(t.c, p1);
    return t;
  }
  const hasEdge = (t, a, b) => (t.p1 === a && t.p2 === b) || (t.p2 === a && t.p3 === b) || (t.p3 === a && t.p1 === b);
  function voronoi(vertices) {
    let x0 = 1e10, y0 = 1e10, x1 = -1e9, y1 = -1e9;
    for (const v of vertices) { x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); }
    const dx = (x1 - x0) / 4, dy = (y1 - y0) / 4; x0 -= dx; x1 += dx; y0 -= dy; y1 += dy;
    const c1 = pt(x0, y0), c2 = pt(x0, y1), c3 = pt(x1, y0), c4 = pt(x1, y1);
    const V = { frame: [c1, c2, c3, c4], points: [c1, c2, c3, c4], tris: [triangle(c1, c2, c3), triangle(c2, c3, c4)] };
    for (const p of vertices) {
      const split = V.tris.filter(t => dist(p, t.c) < t.r); if (!split.length) continue;
      V.points.push(p); const a = [], b = [];
      for (const t of split) for (const [u, w] of [[t.p1, t.p2], [t.p2, t.p3], [t.p3, t.p1]]) if (!split.some(o => o !== t && hasEdge(o, w, u))) { a.push(u); b.push(w); }
      let i = 0, guard = 0;
      do { V.tris.push(triangle(p, a[i], b[i])); i = a.indexOf(b[i]); if (i < 0 || ++guard > a.length) bad('voronoi'); } while (i !== 0);
      const gone = new Set(split); V.tris = V.tris.filter(t => !gone.has(t));
    }
    return V;
  }
  function regions(V) {   // csak a kereten belüli cellák, a pontok sorrendjében
    const by = new Map(V.points.map(p => [p, []])), frame = new Set(V.frame);
    for (const t of V.tris) for (const p of [t.p1, t.p2, t.p3]) by.get(p).push(t);
    const out = [];
    for (const p of V.points) {
      const ts = by.get(p); if (!ts.length || ts.some(t => frame.has(t.p1) || frame.has(t.p2) || frame.has(t.p3))) continue;
      ts.sort((v, w) => {
        const x1 = v.c.x - p.x, y1 = v.c.y - p.y, x2 = w.c.x - p.x, y2 = w.c.y - p.y;
        if (x1 >= 0 && x2 < 0) return 1; if (x2 >= 0 && x1 < 0) return -1;
        if (x1 === 0 && x2 === 0) return y2 > y1 ? 1 : -1;
        return sign(x2 * y1 - x1 * y2);
      });
      out.push({ seed: p, ts });
    }
    return out;
  }
  function relax(V, which) {
    const pts = V.points.filter(p => !V.frame.includes(p));
    for (const r of regions(V)) if (which.includes(r.seed)) { drop(pts, r.seed); pts.push(P.center(r.ts.map(t => t.c))); }
    return voronoi(pts);
  }

  // ───── darabolás ─────
  const MAIN = 2, REGULAR = 1, ALLEY = .6;
  function bisect(p, v, ratio, angle, gap) {
    const n = P.next(p, v), p1 = lerp(v, n, ratio), d = sub(n, v), c = Math.cos(angle), s = Math.sin(angle);
    return P.cut(p, p1, pt(p1.x - (d.y * c + d.x * s), p1.y + (d.x * c - d.y * s)), gap);
  }
  function radial(p, gap) { const c = P.centroid(p), out = []; P.edges(p, (a, b) => out.push(P.shrink([c, a, b], [gap / 2, 0, gap / 2]))); return out; }
  function semiRadial(p, gap) {
    const m = P.centroid(p), c = minBy(p, v => dist(v, m)), out = []; gap /= 2;
    P.edges(p, (a, b) => { if (a !== c && b !== c) out.push(P.shrink([c, a, b], [P.findEdge(p, c, a) === -1 ? gap : 0, 0, P.findEdge(p, b, c) === -1 ? gap : 0])); });
    return out;
  }
  function ring(p, th) {
    const sl = []; P.edges(p, (a, b) => { const v = sub(b, a), n = norm(rot90(v), th); sl.push({ a: add(a, n), b: add(b, n), l: len(v) }); });
    sl.sort((a, b) => a.l - b.l); const peel = []; let q = p;
    for (const s of sl) { const h = P.cut(q, s.a, s.b); q = h[0]; if (h.length === 2) peel.push(h[1]); }
    return peel;
  }
  function alleys(p, minSq, grid, size, empty = .04, split = true, depth = 0) {
    if (depth > 40) return [];
    let v = null, l = -1; P.edges(p, (a, b) => { const d = dist(a, b); if (d > l) { l = d; v = a; } });
    const spread = .8 * grid, ratio = (1 - spread) / 2 + R.float() * spread;
    const b = (R.float() - .5) * Math.PI / 6 * grid * (P.square(p) < minSq * 4 ? 0 : 1);
    let out = [];
    for (const h of bisect(p, v, ratio, b, split ? ALLEY : 0)) {
      const sq = P.square(h);
      if (!(sq >= minSq * Math.pow(2, 4 * size * (R.float() - .5)))) { if (!R.bool(empty) && sq > 0) out.push(h); }
      else out = out.concat(alleys(h, minSq, grid, size, empty, sq > minSq / (R.float() * R.float()), depth + 1));
    }
    return out;
  }
  const longest = p => minBy(p, v => -len(P.vector(p, v)));
  function ortho(poly, minSq, fill) {
    if (!(P.square(poly) >= minSq)) return [poly];
    const c1 = P.vector(poly, longest(poly)), c2 = rot90(c1);
    const slice = (p, depth) => {
      if (depth > 30) return [];
      const v0 = longest(p), v1 = P.next(p, v0), v = sub(v1, v0), p1 = lerp(v0, v1, .4 + R.float() * .2);
      const c = Math.abs(dot(v, c1)) < Math.abs(dot(v, c2)) ? c1 : c2; let out = [];
      for (const h of P.cut(p, p1, add(p1, c))) {
        if (P.square(h) < minSq * Math.pow(2, R.normal() * 2 - 1)) { if (R.bool(fill)) out.push(h); } else out = out.concat(slice(h, depth + 1));
      }
      return out;
    };
    for (let i = 0; i < 60; i++) { const b = slice(poly, 0); if (b.length) return b; }
    return [poly];
  }

  // ───── városfal ─────
  class Wall {
    constructor(real, model, patches, reserved) {
      this.patches = patches;
      if (patches.length === 1) this.shape = patches[0].shape;
      else {
        this.shape = circumference(patches);
        if (real) { const f = Math.min(1, 40 / patches.length), s = this.shape.map(v => reserved.includes(v) ? pt(v.x, v.y) : P.smoothVertex(this.shape, v, f)); this.shape.forEach((v, i) => setp(v, s[i])); }
      }
      this.gates = []; this.towers = [];
      const shape = this.shape;
      const ent = shape.filter(v => !reserved.includes(v) && (patches.length === 1 || patches.filter(p => p.shape.includes(v)).length > 1));
      if (!ent.length) bad('Rossz alakú fal');
      do {
        const i = R.int(0, ent.length), gate = ent[i]; this.gates.push(gate);
        if (real) {
          const outer = model.byVertex(gate).filter(w => !patches.includes(w));
          if (outer.length === 1 && outer[0].shape.length > 3) {   // nincs kivezető út: a külső rész kettévágva
            const o = outer[0], w = sub(P.next(shape, gate), P.prev(shape, gate)), out = pt(w.y, -w.x);
            const far = maxBy(o.shape, v => { if (shape.includes(v) || reserved.includes(v)) return -Infinity; const d = sub(v, gate); return dot(d, out) / len(d); });
            const halves = P.split(o.shape, gate, far); if (halves.some(h => h.length < 3)) bad('Rossz kapu');
            model.patches.splice(model.patches.indexOf(o), 1, ...halves.map(patch));
          }
        }
        if (i === 0) { ent.splice(0, 2); ent.pop(); } else if (i === ent.length - 1) { ent.splice(i - 1, 2); ent.shift(); } else ent.splice(i - 1, 3);
      } while (ent.length >= 3);
      if (real) for (const g of this.gates) setp(g, P.smoothVertex(shape, g));
    }
    buildTowers() { this.towers = this.shape.filter(v => !this.gates.includes(v)); }
    radius() { return Math.max(...this.shape.map(len)); }
    bordersBy(p, a, b) { return (this.patches.includes(p) ? P.findEdge(this.shape, a, b) : P.findEdge(this.shape, b, a)) !== -1; }
    borders(p) { const inn = this.patches.includes(p); return this.shape.some((a, i) => { const b = this.shape[(i + 1) % this.shape.length]; return (inn ? P.findEdge(p.shape, a, b) : P.findEdge(p.shape, b, a)) !== -1; }); }
  }
  const patch = shape => ({ shape: shape.slice(), ward: null, withinWalls: false, withinCity: false });
  function circumference(ws) {
    if (ws.length === 1) return ws[0].shape.slice();
    const A = [], B = [];
    for (const w of ws) P.edges(w.shape, (a, b) => { if (!ws.some(o => P.findEdge(o.shape, b, a) !== -1)) { A.push(a); B.push(b); } });
    const out = []; let i = 0;
    do { out.push(A[i]); i = A.indexOf(B[i]); if (i < 0 || out.length > A.length) bad('Rossz körvonal'); } while (i !== 0);
    return out;
  }

  // ───── negyedek ─────  (args: alleys-paraméterek; rate: hova való; kisebb = jobb)
  const mid = m => m.plaza ? P.center(m.plaza.shape) : m.center;
  const F = () => R.float();
  const WARDS = {
    iparos: { args: () => [10 + 80 * F() * F(), .5 + F() * .2, .6] },
    kapu: { args: () => [10 + 50 * F() * F(), .5 + F() * .3, .7] },
    kereskedo: { args: () => [50 + 60 * F() * F(), .5 + F() * .3, .7, .15], rate: (m, p) => P.distance(p.shape, mid(m)) },
    nyomor: { args: () => [10 + 30 * F() * F(), .6 + F() * .4, .8, .03], rate: (m, p) => -P.distance(p.shape, mid(m)) },
    hivatal: { args: () => [80 + 30 * F() * F(), .1 + F() * .3, .3], rate: (m, p) => m.plaza && P.borders(p.shape, m.plaza.shape) ? 0 : P.distance(p.shape, mid(m)) },
    nemes: {
      args: () => [80 + 30 * F() * F(), .5 + F() * .3, .8, .2],
      rate: (m, p) => m.patches.reduce((r, o) => o.ward && P.borders(o.shape, p.shape) ? r + (o.ward.type === 'nyomor') - (o.ward.type === 'park') : r, 0)
    },
    templom: {
      build: (m, p) => R.bool(.4) ? ring(m.block(p), 2 + F() * 4) : ortho(m.block(p), 50, .8),
      rate: (m, p) => m.plaza && P.borders(p.shape, m.plaza.shape) ? -1 / P.square(p.shape) : P.distance(p.shape, mid(m)) * P.square(p.shape)
    },
    katonai: {
      build: (m, p) => { const b = m.block(p); return alleys(b, Math.sqrt(P.square(b)) * (1 + F()), .1 + F() * .3, .3, .25); },
      rate: (m, p) => m.citadel && P.borders(m.citadel.shape, p.shape) ? 0 : m.wall && m.wall.borders(p) ? 1 : !m.citadel && !m.wall ? 0 : Infinity
    },
    park: { build: (m, p) => { const b = m.block(p); return P.compactness(b) >= .7 ? radial(b, ALLEY) : semiRadial(b, ALLEY); } },
    piac: {
      build(m, p) {
        const statue = R.bool(.6), off = statue || R.bool(.3); let a, b, l = -1, o;
        P.edges(p.shape, (u, v) => { const d = dist(u, v); if (d > l) { l = d; a = u; b = v; } });
        if (statue) { o = P.rect(1 + F(), 1 + F()); P.rotate(o, Math.atan2(b.y - a.y, b.x - a.x)); } else o = P.circle(1 + F());
        P.offset(o, off ? lerp(P.centroid(p.shape), lerp(a, b), .2 + F() * .4) : P.centroid(p.shape));
        return [o];
      },
      rate: (m, p) => m.inner.some(o => o.ward && o.ward.type === 'piac' && P.borders(o.shape, p.shape)) ? Infinity : m.plaza ? P.square(p.shape) / P.square(m.plaza.shape) : P.distance(p.shape, m.center)
    },
    tanya: { build(m, p) { const h = P.rect(4, 4), pos = lerp(pick(p.shape), P.centroid(p.shape), .3 + F() * .4); P.rotate(h, F() * Math.PI); P.offset(h, pos); return ortho(h, 8, .5); } },
    var: { build: (m, p) => { const b = P.shrinkEq(p.shape, MAIN * 2); return ortho(b, Math.sqrt(P.square(b)) * 4, .6); } },
    mezo: { build: () => [] }
  };
  const I = 'iparos', ORDER = [I, I, 'kereskedo', I, I, 'templom', I, I, I, I, I, I, I, I, 'hivatal', I, 'nyomor', I, 'nyomor', 'nemes', 'piac',
    'nyomor', I, I, I, 'nyomor', I, I, I, 'katonai', 'nyomor', I, 'park', 'nemes', 'piac', 'kereskedo'];
  const ward = type => { const d = WARDS[type]; return { type, args: d.args ? d.args() : null, geometry: [] }; };

  // ───── a város ─────
  class City {
    constructor(size, opt) {
      this.n = size;
      const yes = (v, r) => v === true || v === false ? v : r;
      this.want = { plaza: yes(opt.plaza, R.bool()), citadel: yes(opt.citadel, R.bool()), walls: yes(opt.walls, R.bool()) };
      this.buildPatches(); this.optimize(); this.buildWalls(); this.buildStreets(); this.createWards();
      for (const p of this.patches) this.geometry(p);
    }
    byVertex(v) { return this.patches.filter(p => p.shape.includes(v)); }
    neighbours(p) { return this.patches.filter(o => o !== p && P.borders(o.shape, p.shape)); }
    enclosed(p) { return p.withinCity && (p.withinWalls || this.neighbours(p).every(o => o.withinCity)); }

    buildPatches() {
      const sa = F() * 2 * Math.PI, pts = [];
      for (let i = 0; i < this.n * 8; i++) { const a = sa + Math.sqrt(i) * 5, r = i === 0 ? 0 : 10 + i * (2 + F()); pts.push(pt(Math.cos(a) * r, Math.sin(a) * r)); }
      let V = voronoi(pts);
      for (let i = 0; i < 3; i++) V = relax(V, [V.points[0], V.points[1], V.points[2], V.points[this.n]]);
      V.points.sort((a, b) => sign(len(a) - len(b)));
      this.patches = []; this.inner = []; this.plaza = this.citadel = this.wall = null;
      regions(V).forEach((r, i) => {
        const p = patch(r.ts.map(t => t.c)); this.patches.push(p);
        if (i === 0) { this.center = minBy(p.shape, len); if (this.want.plaza) this.plaza = p; }
        else if (i === this.n && this.want.citadel) { this.citadel = p; p.withinCity = true; }
        if (i < this.n) { p.withinCity = true; p.withinWalls = this.want.walls; this.inner.push(p); }
      });
    }
    optimize() {   // a túl közeli kereszteződések összevonása
      const dirty = [];
      for (const w of this.citadel ? this.inner.concat([this.citadel]) : this.inner) {
        for (let i = 0; i < w.shape.length; i++) {
          const a = w.shape[i], b = w.shape[(i + 1) % w.shape.length];
          if (a === b || dist(a, b) >= 8) continue;
          for (const o of this.byVertex(b)) if (o !== w) { o.shape[o.shape.indexOf(b)] = a; dirty.push(o); }
          a.x = (a.x + b.x) / 2; a.y = (a.y + b.y) / 2; drop(w.shape, b);
        }
      }
      for (const w of dirty) w.shape.splice(0, w.shape.length, ...new Set(w.shape));
      if (this.patches.some(p => p.shape.length < 3 && p.withinCity)) bad('Elfajult negyed');
      this.patches = this.patches.filter(p => p.shape.length > 2);
    }
    buildWalls() {
      const reserved = this.citadel ? this.citadel.shape.slice() : [];
      this.border = new Wall(this.want.walls, this, this.inner, reserved);
      if (this.want.walls) { this.wall = this.border; this.wall.buildTowers(); }
      const r = this.border.radius() * 3;
      this.patches = this.patches.filter(p => P.distance(p.shape, this.center) < r);
      this.gates = this.border.gates;
      if (this.citadel) {
        const c = this.citadel, w = ward('var');
        w.wall = new Wall(true, this, [c], c.shape.filter(v => this.byVertex(v).some(p => !p.withinCity)));
        w.wall.buildTowers(); c.ward = w;
        if (P.compactness(c.shape) < .75) bad('Rossz alakú vár');
        this.gates = this.gates.concat(w.wall.gates);
      }
    }
    buildStreets() {
      const links = new Map(), inner = new Set(), outer = new Set(), border = new Set(this.border.shape), gates = new Set(this.gates);
      const blocked = new Set([...(this.citadel ? this.citadel.shape : []), ...(this.wall ? this.wall.shape : [])].filter(v => !gates.has(v)));
      for (const p of this.patches) {
        for (const v of p.shape) { if (!links.has(v)) links.set(v, new Map()); if (!blocked.has(v) && !border.has(v)) (p.withinCity ? inner : outer).add(v); }
        P.edges(p.shape, (a, b) => { if (!blocked.has(a) && !blocked.has(b)) { const d = dist(a, b); links.get(a).set(b, d); links.get(b).set(a, d); } });
      }
      // legrövidebb út a cél felé (az eredményben a kezdőpont az utolsó, mint az eredetiben)
      const path = (from, to, exclude) => {
        const closed = new Set(exclude), open = new Set([from]), came = new Map(), g = new Map([[from, 0]]);
        while (open.size) {
          let cur = null; for (const v of open) if (cur === null || g.get(v) < g.get(cur)) cur = v;
          if (cur === to) { const out = [cur]; while (came.has(cur)) out.push(cur = came.get(cur)); return out; }
          open.delete(cur); closed.add(cur);
          for (const [n, d] of links.get(cur) || []) { if (closed.has(n)) continue; const s = g.get(cur) + d; if (!open.has(n)) open.add(n); else if (s >= g.get(n)) continue; came.set(n, cur); g.set(n, s); }
        }
        return null;
      };
      this.streets = []; this.roads = [];
      for (const gate of this.gates) {
        const end = this.plaza ? minBy(this.plaza.shape, v => dist(v, gate)) : this.center;
        const st = path(gate, end, outer); if (!st) bad('Nincs út a kapuhoz'); this.streets.push(st);
        if (this.border.gates.includes(gate)) { const far = norm(gate, 1000), rd = path(minBy([...links.keys()], v => dist(v, far)), gate, inner); if (rd) this.roads.push(rd); }
      }
      const seg = [];
      for (const s of this.streets.concat(this.roads)) for (let i = 1; i < s.length; i++) {
        const a = s[i - 1], b = s[i];
        if (this.plaza && this.plaza.shape.includes(a) && this.plaza.shape.includes(b)) continue;
        if (!seg.some(e => e[0] === a && e[1] === b)) seg.push([a, b]);
      }
      this.arteries = [];
      while (seg.length) {
        const [a, b] = seg.pop(); let done = false;
        for (const s of this.arteries) { if (s[0] === b) { s.unshift(a); done = true; break; } if (last(s) === a) { s.push(b); done = true; break; } }
        if (!done) this.arteries.push([a, b]);
      }
      for (const s of this.arteries) { const m = P.smoothAll(s, 3); for (let i = 1; i < s.length - 1; i++) setp(s[i], m[i]); }
    }
    createWards() {
      const free = this.inner.slice();
      if (this.plaza) { this.plaza.ward = ward('piac'); drop(free, this.plaza); }
      for (const g of this.border.gates) for (const p of this.byVertex(g)) if (p.withinCity && !p.ward && R.bool(this.wall ? .5 : .2)) { p.ward = ward('kapu'); drop(free, p); }
      const order = ORDER.slice();
      for (let i = 0; i < Math.trunc(order.length / 10); i++) { const k = R.int(0, order.length - 1); [order[k], order[k + 1]] = [order[k + 1], order[k]]; }
      while (free.length) {
        const type = order.length ? order.shift() : 'nyomor', rate = WARDS[type].rate;
        const best = rate ? minBy(free, p => rate(this, p)) : pick(free);
        best.ward = ward(type); drop(free, best);
      }
      if (this.wall) for (const g of this.wall.gates) if (!R.bool(1 / (this.n - 5))) for (const p of this.byVertex(g)) if (!p.ward) { p.withinCity = true; p.ward = ward('kapu'); }
      this.radius = 0;
      for (const p of this.patches) {
        if (p.withinCity) for (const v of p.shape) this.radius = Math.max(this.radius, len(v));
        else if (!p.ward) p.ward = ward(R.bool(.2) && P.compactness(p.shape) >= .7 ? 'tanya' : 'mezo');
      }
    }
    onArtery(a, b) { return this.arteries.some(s => s.includes(a) && s.includes(b)); }
    block(p) {
      const inn = !this.wall || p.withinWalls, d = [];
      P.edges(p.shape, (a, b) => {
        if (this.wall && this.wall.bordersBy(p, a, b)) { d.push(MAIN / 2); return; }
        const street = (inn && this.plaza && P.findEdge(this.plaza.shape, b, a) !== -1) || this.onArtery(a, b);
        d.push((street ? MAIN : inn ? REGULAR : ALLEY) / 2);
      });
      return P.convex(p.shape) ? P.shrink(p.shape, d) : P.buffer(p.shape, d);
    }
    geometry(p) {
      const w = p.ward;
      if (w.args) { w.geometry = alleys(this.block(p), ...w.args); if (!this.enclosed(p)) this.outskirts(p); }
      else w.geometry = WARDS[w.type].build(this, p);
      w.geometry = w.geometry.filter(g => g && g.length > 2 && g.every(v => isFinite(v.x) && isFinite(v.y)));
    }
    outskirts(p) {   // a város szélén ritkulnak a házak
      const edges = [], S = p.shape;
      const addEdge = (a, b, f) => {
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(...S.map(v => (v !== a && v !== b ? dist2line(a.x, a.y, dx, dy, v.x, v.y) : 0) * f));
        edges.push({ x: a.x, y: a.y, dx, dy, d });
      };
      P.edges(S, (a, b) => {
        if (this.onArtery(a, b)) addEdge(a, b, 1);
        else { const n = this.patches.find(o => P.findEdge(o.shape, b, a) !== -1); if (n && n.withinCity) addEdge(a, b, this.enclosed(n) ? 1 : .4); }
      });
      const dens = S.map(v => this.gates.includes(v) ? 1 : this.byVertex(v).every(o => o.withinCity) ? 2 * F() : 0);
      p.ward.geometry = p.ward.geometry.filter(b => {
        let m = 1; for (const e of edges) for (const v of b) m = Math.min(m, dist2line(e.x, e.y, e.dx, e.dy, v.x, v.y) / e.d);
        const q = P.weights(S, P.center(b)).reduce((s, k, i) => s + k * dens[i], 0);
        return R.fuzzy() > m / q;
      });
    }
  }

  // Ugyanaz a (méret, mag, beállítás) mindig ugyanazt a várost adja. A rosszul sikerült alaprajzot (mint az eredeti) újrakezdi.
  function generate(size, seedValue, opt = {}) {
    R.reset(Math.max(1, Math.trunc(seedValue) % (N - 1)));
    let err;
    for (let i = 0; i < 400; i++) { try { const c = new City(size, opt); c.tries = i + 1; return c; } catch (e) { err = e; } }
    throw err;
  }
  window.FeliVaros = { generate, P };
})();
