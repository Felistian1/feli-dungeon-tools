'use strict';
// Automatikus mentés: naponta egyszer (az első indításkor, kicsivel a betöltés után, a háttérben) összegyűjti
// az összes adatot – ugyanazt, amit a „💾 Mentés és költözés” is ment (minden localStorage-kulcs és IndexedDB-adatbázis) –,
// és elküldi az exének, ami a program mappája melletti mentesek\auto mappába írja (az utolsó 10 marad meg).
// Exe nélkül (sima böngészőből) vagy régi exével csendben kihagyja. A külön játékos ablakban nem fut.
(() => {
  if (new URLSearchParams(location.search).get('playerView') === '1') return;
  if (location.protocol === 'file:') return;
  const KEY = 'feli.automentes';       // { day: 'YYYY-MM-DD', at: ms, file, size } vagy { failedAt }
  const FORMAT = 'feli-dungeon-tools-full-backup';
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } };

  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const blobToDataUrl = b => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(f.error); f.readAsDataURL(b); });
  function bufToB64(buf) { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  async function enc(v) {
    if (v === null || typeof v !== 'object') return v;
    if (v instanceof Blob) return { __feli: 'blob', type: v.type, data: await blobToDataUrl(v) };
    if (v instanceof Date) return { __feli: 'date', v: v.getTime() };
    if (v instanceof ArrayBuffer) return { __feli: 'ab', data: bufToB64(v) };
    if (ArrayBuffer.isView(v)) return { __feli: 'ta', kind: v.constructor.name, data: bufToB64(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)) };
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await enc(x)); return out; }
    const out = {}; for (const k of Object.keys(v)) out[k] = await enc(v[k]); return out;
  }
  async function dumpDb(name) {
    const db = await req(indexedDB.open(name));
    const out = { name, version: db.version, stores: [] };
    try {
      for (const sn of [...db.objectStoreNames]) {
        const st = db.transaction(sn, 'readonly').objectStore(sn);
        const meta = {
          name: sn, keyPath: st.keyPath, autoIncrement: st.autoIncrement,
          indexes: [...st.indexNames].map(i => { const ix = st.index(i); return { name: ix.name, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry }; }),
          records: []
        };
        const raw = [];
        await new Promise((res, rej) => {
          const c = st.openCursor();
          c.onsuccess = () => { const cur = c.result; if (cur) { raw.push([cur.key, cur.value]); cur.continue(); } else res(); };
          c.onerror = () => rej(c.error);
        });
        for (const [k, v] of raw) meta.records.push([await enc(k), await enc(v)]);
        out.stores.push(meta);
      }
    } finally { db.close(); }
    return out;
  }

  async function backupNow() {
    const ls = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== KEY) ls[k] = localStorage.getItem(k); }
    const names = indexedDB.databases ? (await indexedDB.databases()).map(d => d.name).filter(Boolean) : [];
    const dbs = [];
    for (const n of names) dbs.push(await dumpDb(n));
    const body = JSON.stringify({ format: FORMAT, version: 1, created: new Date().toISOString(), from: location.origin + ' (automatikus mentés)', localStorage: ls, indexedDB: dbs });
    const res = await fetch('__automentes', { method: 'POST', headers: { 'X-Feli': '1', 'Content-Type': 'application/json' }, body });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const info = await res.json().catch(() => ({}));
    const state = { day: today(), at: Date.now(), file: info.file || '', size: info.size || body.length };
    localStorage.setItem(KEY, JSON.stringify(state));
    return state;
  }

  // Naponta egyszer; sikertelen próba (pl. régi exe) után legközelebb csak 6 óra múlva próbálja újra.
  function due() {
    const s = read();
    if (s.day === today()) return false;
    if (s.failedAt && Date.now() - s.failedAt < 6 * 3600e3) return false;
    return true;
  }
  let running = false;
  async function run(force) {
    if (running || (!force && !due())) return null;
    running = true;
    try { return await backupNow(); }
    catch (e) {
      try { const s = read(); s.failedAt = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) { /* nem kritikus */ }
      console.info('Automatikus mentés kihagyva:', e && e.message || e);
      return null;
    } finally { running = false; }
  }
  // a betöltés után kicsivel, amikor a program már nyugalomban van
  const start = () => setTimeout(() => (window.requestIdleCallback || (f => f()))(() => run(false)), 12000);
  if (document.readyState === 'complete') start(); else addEventListener('load', start);

  // ── Visszaállítás (a főmenü „🔄 Visszaállítás” ablakából) ──
  // Ugyanaz, mint az atkoltozes.html betöltése: a localStorage-kulcsok felülíródnak, az adatbázisok újraépülnek.
  function b64ToBuf(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; }
  async function dec(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await dec(x)); return out; }
    if (v.__feli === 'blob') return await (await fetch(v.data)).blob();
    if (v.__feli === 'date') return new Date(v.v);
    if (v.__feli === 'ab') return b64ToBuf(v.data);
    if (v.__feli === 'ta') { const C = self[v.kind] || Uint8Array; return new C(b64ToBuf(v.data)); }
    const out = {}; for (const k of Object.keys(v)) out[k] = await dec(v[k]); return out;
  }
  function deleteDb(name, log) {
    return new Promise((res, rej) => {
      const r = indexedDB.deleteDatabase(name);
      r.onsuccess = () => res(); r.onerror = () => rej(r.error);
      r.onblocked = () => log && log(`A(z) „${name}” adatbázist egy másik ablak használja – zárd be a program többi ablakát…`);
    });
  }
  async function restoreDb(d, log) {
    await deleteDb(d.name, log);
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open(d.name, Math.max(1, d.version || 1));
      r.onupgradeneeded = () => {
        for (const st of d.stores) {
          const opts = {}; if (st.keyPath != null) opts.keyPath = st.keyPath; if (st.autoIncrement) opts.autoIncrement = true;
          const os = r.result.createObjectStore(st.name, opts);
          for (const ix of st.indexes || []) os.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry });
        }
      };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    try {
      for (const st of d.stores) {
        const items = [];
        for (const [k, v] of st.records) items.push([await dec(k), await dec(v)]);
        await new Promise((res, rej) => {
          const tx = db.transaction(st.name, 'readwrite'), os = tx.objectStore(st.name);
          for (const [k, v] of items) { if (st.keyPath != null) os.put(v); else os.put(v, k); }
          tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
        });
      }
    } finally { db.close(); }
  }
  async function list() {
    const res = await fetch('__automentes.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const j = await res.json();
    return Array.isArray(j.files) ? j.files : [];
  }
  // name: a mentés fájlneve; log(szöveg): állapotjelzés. Előtte a mostani állapotról is készül egy mentés,
  // így a visszaállítás is visszavonható (ugyanebből a listából).
  async function restore(name, log) {
    log = log || (() => {});
    log('A mentés beolvasása…');
    const res = await fetch('__automentes/' + encodeURIComponent(name), { cache: 'no-store' });
    if (!res.ok) throw new Error('A mentés nem olvasható (HTTP ' + res.status + ').');
    const data = await res.json();
    if (!data || !/^feli-dungeon-tools-(full-)?backup$/.test(data.format) || typeof data.localStorage !== 'object') throw new Error('Ez nem teljes mentés.');
    log('Biztonsági mentés a mostani állapotról…');
    try { await backupNow(); } catch (e) { throw new Error('A biztonsági mentés nem sikerült, ezért nem állítottam vissza semmit (' + (e && e.message || e) + ').'); }
    let n = 0;
    for (const [k, v] of Object.entries(data.localStorage)) { if (k === KEY) continue; localStorage.setItem(k, String(v)); n++; }
    const dbs = data.indexedDB || [];
    for (const d of dbs) { log(`Adatbázis visszatöltése: ${d.name}…`); await restoreDb(d, log); }
    return { keys: n, dbs: dbs.length, created: data.created };
  }

  window.FeliAutoBackup = { run: () => run(true), last: read, list, restore };
})();
