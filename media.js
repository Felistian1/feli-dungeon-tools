'use strict';
// Média tároló: nagy képek (data URL) IndexedDB-ben, a mentett JSON-ban csak idb:<hash> hivatkozás.
// A nagy képeket (data URL) külön, blobként tároljuk IndexedDB-ben, a mentett JSON-ban
// csak "idb:<hash>" hivatkozás marad. A memóriában (state) továbbra is teljes data URL van,
// ezért a kód többi része változatlanul működik. Régi, beágyazott képek is betöltődnek.
window.FeliMedia = (() => {
  const MIN_LEN = 20000;
  const refByData = new Map();   // data URL -> ref (csak ha már biztosan elmentettük)
  const dataByRef = new Map();   // ref -> data URL (szinkron visszafejtéshez)
  const pending = new Set();     // épp mentés alatt lévő data URL-ek
  let dbPromise = null;
  let onCompacted = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      try {
        // v2: a 'meta' tár a mentés idejét tartja (a takarításhoz: friss képet nem törlünk)
        const rq = indexedDB.open('feli-vtt-media', 2);
        rq.onupgradeneeded = () => {
          const db = rq.result;
          if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        };
        rq.onsuccess = () => resolve(rq.result);
        rq.onerror = () => resolve(null);
        rq.onblocked = () => resolve(null);
      } catch (err) { resolve(null); }
    });
    return dbPromise;
  }

  function hashString(str) {
    let h1 = 0x811c9dc5, h2 = 5381;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = (Math.imul(h2, 33) + c) | 0;
    }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + str.length.toString(36);
  }

  function dataUrlToBlob(dataUrl) {
    const comma = dataUrl.indexOf(',');
    const meta = dataUrl.slice(5, comma);
    const mime = meta.split(';')[0] || 'application/octet-stream';
    const bin = /;base64/i.test(meta) ? atob(dataUrl.slice(comma + 1)) : decodeURIComponent(dataUrl.slice(comma + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  async function store(dataUrl) {
    pending.add(dataUrl);
    try {
      const db = await openDb();
      if (!db) return;
      const ref = 'idb:' + hashString(dataUrl);
      const blob = dataUrlToBlob(dataUrl);
      await new Promise((resolve, reject) => {
        const tx = db.transaction(['blobs', 'meta'], 'readwrite');
        tx.objectStore('blobs').put(blob, ref);
        tx.objectStore('meta').put(Date.now(), ref);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      refByData.set(dataUrl, ref);
      dataByRef.set(ref, dataUrl);
    } catch (err) {
      console.warn('Média mentés IndexedDB-be sikertelen, a kép beágyazva marad:', err);
    } finally {
      pending.delete(dataUrl);
      if (!pending.size && onCompacted) onCompacted();
    }
  }

  // JSON.stringify replacer: a már biztonságosan tárolt nagy képeket hivatkozásra cseréli.
  function replacer(key, value) {
    if (typeof value === 'string' && value.length >= MIN_LEN && value.startsWith('data:')) {
      const ref = refByData.get(value);
      if (ref) return ref;
      if (!pending.has(value)) store(value);
    }
    return value;
  }

  // Szinkron visszafejtés a már ismert hivatkozásokra (nincs villogás). Visszaadja, hány hivatkozás maradt feloldatlan.
  function resolveSync(root) {
    let unresolved = 0;
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      const keys = Array.isArray(node) ? node.keys() : Object.keys(node);
      for (const k of keys) {
        const v = node[k];
        if (typeof v === 'string') {
          if (v.startsWith('idb:')) { const d = dataByRef.get(v); if (d) node[k] = d; else unresolved++; }
        } else if (v && typeof v === 'object') walk(v);
      }
    })(root);
    return unresolved;
  }

  // A "idb:" hivatkozásokat visszatölti data URL-lé (helyben). true-val tér vissza, ha változott valami.
  async function hydrate(root) {
    const slots = [];
    (function walk(node) {
      if (!node || typeof node !== 'object') return;
      const keys = Array.isArray(node) ? node.keys() : Object.keys(node);
      for (const k of keys) {
        const v = node[k];
        if (typeof v === 'string') { if (v.startsWith('idb:')) slots.push([node, k, v]); }
        else if (v && typeof v === 'object') walk(v);
      }
    })(root);
    if (!slots.length) return false;
    const db = await openDb();
    if (!db) return false;
    const resolved = new Map();
    await Promise.all([...new Set(slots.map(s => s[2]))].map(ref => new Promise(resolve => {
      const rq = db.transaction('blobs').objectStore('blobs').get(ref);
      rq.onsuccess = async () => {
        if (rq.result) {
          try { const data = await blobToDataUrl(rq.result); resolved.set(ref, data); refByData.set(data, ref); dataByRef.set(ref, data); }
          catch (err) { console.warn(err); }
        }
        resolve();
      };
      rq.onerror = () => resolve();
    })));
    let changed = false;
    slots.forEach(([node, k, ref]) => {
      if (resolved.has(ref)) { node[k] = resolved.get(ref); changed = true; }
    });
    return changed;
  }

  // Takarítás: törli azokat a képeket, amikre már semmilyen mentett állapot nem hivatkozik.
  // Biztonsági okból csak a legalább `minAgeMs` régi (vagy időbélyeg nélküli) elemeket törli,
  // így egy épp most mentett kép akkor sem vész el, ha a hivatkozó állapot még nem került el a tárolóba.
  async function collectGarbage(minAgeMs = 24 * 3600 * 1000) {
    const db = await openDb();
    if (!db) return { removed: 0, kept: 0 };
    const used = new Set();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const v = localStorage.getItem(localStorage.key(i));
        if (v && v.includes('idb:')) (v.match(/idb:[0-9a-z]+/g) || []).forEach(r => used.add(r));
      }
    } catch (err) { return { removed: 0, kept: 0 }; }   // ha nem olvasható a tároló, inkább nem törlünk semmit
    const keys = await new Promise(resolve => {
      const rq = db.transaction('blobs').objectStore('blobs').getAllKeys();
      rq.onsuccess = () => resolve(rq.result || []);
      rq.onerror = () => resolve(null);
    });
    if (!keys) return { removed: 0, kept: 0 };
    const metas = await new Promise(resolve => {
      const out = new Map();
      const rq = db.transaction('meta').objectStore('meta').openCursor();
      rq.onsuccess = () => { const c = rq.result; if (c) { out.set(c.key, c.value); c.continue(); } else resolve(out); };
      rq.onerror = () => resolve(out);
    });
    const now = Date.now();
    const doomed = keys.filter(k => !used.has(k) && !(metas.has(k) && now - metas.get(k) < minAgeMs) && !pendingRefs().has(k));
    if (!doomed.length) return { removed: 0, kept: keys.length };
    await new Promise(resolve => {
      const tx = db.transaction(['blobs', 'meta'], 'readwrite');
      doomed.forEach(k => { tx.objectStore('blobs').delete(k); tx.objectStore('meta').delete(k); });
      tx.oncomplete = resolve; tx.onerror = resolve; tx.onabort = resolve;
    });
    doomed.forEach(k => { const d = dataByRef.get(k); if (d) refByData.delete(d); dataByRef.delete(k); });
    return { removed: doomed.length, kept: keys.length - doomed.length };
  }
  const pendingRefs = () => new Set([...pending].map(d => 'idb:' + hashString(d)));

  try { navigator.storage?.persist?.(); } catch (err) { /* nem kritikus */ }

  return { replacer, hydrate, resolveSync, collectGarbage, setOnCompacted(fn) { onCompacted = fn; } };
})();
