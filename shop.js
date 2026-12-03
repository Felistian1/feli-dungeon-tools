'use strict';
// Boltok / kereskedők: árulista, tokenhez rendelés, megmutatás a játékos nézeten.
// Adat: state.shops = [{ id, name, desc, gmNote, currency, markup, shared, sharedAt, items: [{ id, name, price, qty, desc, hidden }] }]
// Token: t.shopId (egy boltot több token is használhat).
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) { console.warn('shop.js: az app.js API nem érhető el.'); return; }
  const $ = id => document.getElementById(id);
  const state = () => A.getState();
  const isGm = () => state().role === 'gm' && !A.isPlayerWindow();

  const shops = () => { const s = state(); if (!Array.isArray(s.shops)) s.shops = []; return s.shops; };
  const shopById = id => shops().find(s => s.id === id) || null;
  const allTokens = () => {
    const s = state();
    const scenes = Array.isArray(s.scenes) ? s.scenes : [];
    return scenes.flatMap(sc => (Array.isArray(sc.tokens) ? sc.tokens : []));
  };
  const selectedToken = () => {
    const id = state().selectedTokenId;
    return id ? (A.activeScene().tokens || []).find(t => t.id === id) || null : null;
  };

  const QUICK_ITEMS = [
    ['Gyógyital', 50, 'Visszaad 2d4+2 HP-t.'],
    ['Erős gyógyital', 100, 'Visszaad 4d4+4 HP-t.'],
    ['Kötél (15 m)', 1, ''],
    ['Fáklya', 0.01, '1 óráig ég, 6 m fény.'],
    ['Útiélelem (1 nap)', 0.5, ''],
    ['Hálózsák', 1, ''],
    ['Lámpás', 5, ''],
    ['Olaj (korsó)', 0.1, ''],
    ['Nyílvessző (20 db)', 1, ''],
    ['Tőr', 2, '1d4 szúró, könnyű, dobható'],
    ['Hosszúkard', 15, '1d8 vágó, sokoldalú (1d10)'],
    ['Rövidíj', 25, '1d6 szúró, lőtáv 24/96 m'],
    ['Pajzs', 10, '+2 VO'],
    ['Láncing', 50, 'VO 13 + Ügy (max 2)'],
    ['Tolvajszerszám', 25, ''],
    ['Gyógyító készlet', 5, '10 használat']
  ];

  function newShop(name) {
    return { id: A.uid(), name: name || 'Új bolt', desc: '', gmNote: '', currency: 'arany', markup: 100, shared: false, sharedAt: 0, items: [] };
  }
  function newItem(name = '', price = 0, desc = '') {
    return { id: A.uid(), name, price, qty: '', desc, hidden: false };
  }
  function fmtNum(n) {
    const v = Math.round(Number(n) * 100) / 100;
    return Number.isFinite(v) ? String(v).replace('.', ',') : '0';
  }
  function finalPrice(shop, item) {
    const mult = Number.isFinite(Number(shop.markup)) ? Number(shop.markup) / 100 : 1;
    return (Number(item.price) || 0) * mult;
  }
  function priceText(shop, item) { return `${fmtNum(finalPrice(shop, item))} ${shop.currency || ''}`.trim(); }
  function stockText(item) {
    if (item.qty === '' || item.qty == null) return '∞';
    const q = Number(item.qty);
    return q > 0 ? `${q} db` : 'Elfogyott';
  }
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function setShared(shop, on) {
    A.pushHistory(on ? 'Bolt megmutatás' : 'Bolt elrejtés');
    shop.shared = !!on;
    if (on) shop.sharedAt = Date.now();
    A.save(); refresh();
    A.setStatus(on ? `Bolt megmutatva a játékosoknak: ${shop.name || 'Bolt'}` : `Bolt elrejtve: ${shop.name || 'Bolt'}`);
  }

  // ── Boltok panel ────────────────────────────────────────────────
  function renderPanel() {
    const panel = $('shopPanel');
    if (!panel) return;
    panel.classList.toggle('hidden', !isGm());
    const list = $('shopList');
    list.innerHTML = '';
    const tokens = allTokens();
    if (!shops().length) { list.appendChild(mk('div', 'empty', 'Még nincs bolt.')); return; }
    shops().forEach(shop => {
      const row = mk('div', 'shop-item');
      const b = mk('button', 'ghost shop-item-open');
      b.type = 'button';
      const used = tokens.filter(t => t.shopId === shop.id).length;
      const title = mk('span', 'shop-item-name');
      title.setAttribute('data-no-i18n', '');
      title.textContent = `${shop.shared ? '👁 ' : '🔒 '}${shop.name || 'Névtelen bolt'}`;
      b.appendChild(title);
      b.appendChild(mk('small', 'shop-item-meta', `${(shop.items || []).length} tárgy · ${used} token`));
      b.addEventListener('click', () => openEditor(shop.id));
      const share = mk('button', 'ghost shop-item-share', shop.shared ? '🙈' : '👁');
      share.type = 'button';
      share.title = shop.shared ? 'Elrejtés a játékosok elől' : 'Megmutatás a játékosoknak';
      share.addEventListener('click', () => setShared(shop, !shop.shared));
      row.append(b, share);
      list.appendChild(row);
    });
  }
  $('addShopBtn')?.addEventListener('click', () => {
    A.pushHistory('Új bolt');
    const shop = newShop();
    shops().push(shop);
    A.save(); refresh();
    openEditor(shop.id);
  });

  // ── Token panel: bolt hozzárendelése ────────────────────────────
  const NEW_OPT = '__new__';
  function renderTokenRow() {
    const row = $('tokShopRow'), sel = $('tokShop');
    if (!row || !sel) return;
    const t = selectedToken();
    row.classList.toggle('hidden', !t || !isGm());
    if (!t) return;
    if (document.activeElement !== sel) {
      sel.innerHTML = '';
      const none = mk('option', null, 'Nincs bolt'); none.value = ''; sel.appendChild(none);
      shops().forEach(s => { const o = mk('option', null, s.name || 'Névtelen bolt'); o.value = s.id; o.setAttribute('data-no-i18n', ''); sel.appendChild(o); });
      const add = mk('option', null, '+ Új bolt ehhez a tokenhez'); add.value = NEW_OPT; sel.appendChild(add);
      sel.value = shopById(t.shopId) ? t.shopId : '';
    }
    const shop = shopById(t.shopId);
    $('tokShopOpenBtn').disabled = !shop;
    $('tokShopShareBtn').disabled = !shop;
    $('tokShopShareBtn').textContent = shop && shop.shared ? '🙈 Elrejtés' : '👁 Megmutatás';
  }
  $('tokShop')?.addEventListener('change', e => {
    const t = selectedToken(); if (!t) return;
    A.pushHistory('Token bolt');
    if (e.target.value === NEW_OPT) {
      const shop = newShop(t.name ? `${t.name} boltja` : 'Új bolt');
      shops().push(shop);
      t.shopId = shop.id;
      A.save(); e.target.blur(); refresh();
      openEditor(shop.id);
      return;
    }
    t.shopId = e.target.value || null;
    A.save(); refresh();
  });
  $('tokShopOpenBtn')?.addEventListener('click', () => { const t = selectedToken(); if (t && shopById(t.shopId)) openEditor(t.shopId); });
  $('tokShopShareBtn')?.addEventListener('click', () => { const t = selectedToken(); const shop = t && shopById(t.shopId); if (shop) setShared(shop, !shop.shared); });

  // ── Szerkesztő ablak (GM) ───────────────────────────────────────
  let editingId = null;
  function closeEditor() { editingId = null; $('shopEditor')?.remove(); }
  function openEditor(id) { editingId = id; renderEditor(); }

  function field(label, input) { const l = mk('label', 'field'); l.append(label, input); return l; }
  function input(type, value, onInput, attrs = {}) {
    const i = document.createElement('input');
    i.type = type; i.value = value == null ? '' : value;
    Object.entries(attrs).forEach(([k, v]) => i.setAttribute(k, v));
    i.addEventListener('input', () => { onInput(i.value); A.save(); });
    return i;
  }

  function renderEditor() {
    const shop = shopById(editingId);
    let box = $('shopEditor');
    if (!shop || !isGm()) { closeEditor(); return; }
    if (!box) {
      box = mk('div', 'handout-overlay shop-overlay');
      box.id = 'shopEditor';
      box.addEventListener('mousedown', e => { if (e.target === box) closeEditor(); });
      box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeEditor(); } });
      document.body.appendChild(box);
      box.appendChild(mk('div', 'handout-card shop-card'));
    }
    // A kártya megmarad, csak a tartalma frissül: így a felugró animáció nem indul újra minden módosításnál.
    const card = box.firstChild;
    const scroll = card.scrollTop;
    card.innerHTML = '';
    requestAnimationFrame(() => { card.scrollTop = scroll; });

    const head = mk('div', 'shop-head');
    head.appendChild(mk('h2', null, '🛒 Bolt szerkesztése'));
    const closeBtn = mk('button', 'ghost', '✕'); closeBtn.type = 'button'; closeBtn.title = 'Bezár';
    closeBtn.addEventListener('click', closeEditor);
    head.appendChild(closeBtn);
    card.appendChild(head);

    const top = mk('div', 'shop-grid');
    top.appendChild(field('Név', input('text', shop.name, v => { shop.name = v; renderPanel(); renderTokenRow(); })));
    top.appendChild(field('Pénznem', input('text', shop.currency, v => { shop.currency = v; renderItemsPrices(); }, { placeholder: 'arany' })));
    top.appendChild(field('Árszorzó %', input('number', shop.markup, v => { shop.markup = v === '' ? 100 : Number(v); renderItemsPrices(); }, { min: '0', step: '5', title: '100 = alapár, 120 = drágább, 80 = alkudott ár' })));
    card.appendChild(top);

    const desc = document.createElement('textarea'); desc.rows = 2; desc.value = shop.desc || '';
    desc.placeholder = 'Ezt látják a játékosok (pl. „Poros pult, a kereskedő gyanakvóan méreget.”)';
    desc.addEventListener('input', () => { shop.desc = desc.value; A.save(); });
    card.appendChild(field('Leírás (játékosoknak)', desc));
    const note = document.createElement('textarea'); note.rows = 2; note.value = shop.gmNote || '';
    note.placeholder = 'Csak te látod (pl. orgazda, 10% kedvezmény a céhtagoknak)';
    note.addEventListener('input', () => { shop.gmNote = note.value; A.save(); });
    card.appendChild(field('GM jegyzet', note));

    // Tárgyak
    const table = mk('div', 'shop-items');
    const hdr = mk('div', 'shop-row shop-row-head');
    ['Tárgy', 'Alapár', 'Végár', 'Készlet', 'Leírás', ''].forEach(h => hdr.appendChild(mk('span', null, h)));
    table.appendChild(hdr);
    (shop.items || []).forEach(item => {
      const r = mk('div', 'shop-row' + (item.hidden ? ' is-hidden' : ''));
      r.dataset.id = item.id;
      r.appendChild(input('text', item.name, v => { item.name = v; }, { placeholder: 'Tárgy neve' }));
      r.appendChild(input('number', item.price, v => { item.price = v === '' ? 0 : Number(v); renderItemsPrices(); }, { min: '0', step: 'any' }));
      const fin = mk('span', 'shop-final'); fin.dataset.final = item.id; fin.textContent = priceText(shop, item); r.appendChild(fin);
      r.appendChild(input('number', item.qty, v => { item.qty = v === '' ? '' : Math.max(0, Math.floor(Number(v))); }, { min: '0', step: '1', placeholder: '∞', title: 'Üresen hagyva: korlátlan' }));
      r.appendChild(input('text', item.desc, v => { item.desc = v; }, { placeholder: 'Rövid leírás' }));
      const acts = mk('div', 'shop-acts');
      const sold = mk('button', 'ghost', '💰'); sold.type = 'button'; sold.title = 'Eladva (−1 készlet, bekerül a chatbe)';
      sold.addEventListener('click', () => sellItem(shop, item));
      const hide = mk('button', 'ghost', item.hidden ? '🙈' : '👁'); hide.type = 'button';
      hide.title = item.hidden ? 'Rejtett: a játékosok nem látják (kattints a megjelenítéshez)' : 'Látható a játékosoknak (kattints az elrejtéshez)';
      hide.addEventListener('click', () => { A.pushHistory('Bolt tárgy láthatóság'); item.hidden = !item.hidden; A.save(); renderEditor(); });
      const del = mk('button', 'ghost danger', '🗑'); del.type = 'button'; del.title = 'Tárgy törlése';
      del.addEventListener('click', () => { A.pushHistory('Bolt tárgy törlés'); shop.items = shop.items.filter(x => x.id !== item.id); A.save(); renderEditor(); renderPanel(); });
      acts.append(sold, hide, del);
      r.appendChild(acts);
      table.appendChild(r);
    });
    if (!(shop.items || []).length) table.appendChild(mk('div', 'empty', 'Még nincs tárgy. Adj hozzá egyet, vagy válassz a gyors listából.'));
    card.appendChild(table);

    const addRow = mk('div', 'row gap shop-add');
    const addBtn = mk('button', 'grow', '+ Tárgy'); addBtn.type = 'button';
    addBtn.addEventListener('click', () => {
      A.pushHistory('Bolt tárgy');
      if (!Array.isArray(shop.items)) shop.items = [];
      shop.items.push(newItem());
      A.save(); renderEditor(); renderPanel();
      const rows = $('shopEditor')?.querySelectorAll('.shop-row:not(.shop-row-head) input[type=text]');
      rows && rows.length && rows[rows.length - 2]?.focus();
    });
    const quick = document.createElement('select');
    quick.className = 'grow';
    const q0 = mk('option', null, '⚡ Gyors tárgy (5e, arany)…'); q0.value = ''; quick.appendChild(q0);
    QUICK_ITEMS.forEach(([n, p], i) => { const o = mk('option', null, `${n} – ${fmtNum(p)}`); o.value = String(i); quick.appendChild(o); });
    quick.addEventListener('change', () => {
      const q = QUICK_ITEMS[Number(quick.value)];
      if (!q) return;
      A.pushHistory('Bolt tárgy');
      if (!Array.isArray(shop.items)) shop.items = [];
      shop.items.push(newItem(q[0], q[1], q[2]));
      A.save(); renderEditor(); renderPanel();
    });
    addRow.append(addBtn, quick);
    card.appendChild(addRow);

    // Hozzárendelt tokenek
    const used = allTokens().filter(t => t.shopId === shop.id);
    const tokInfo = mk('p', 'hint');
    tokInfo.textContent = used.length ? `Tokenek: ${used.map(t => t.name || '?').join(', ')}` : 'Még egy tokenhez sincs hozzárendelve (Token fül → 🛒 Bolt).';
    tokInfo.setAttribute('data-no-i18n', '');
    card.appendChild(tokInfo);
    const sel = selectedToken();
    if (sel && sel.shopId !== shop.id) {
      const assign = mk('button', 'ghost', `🔗 Hozzárendelés a kijelölt tokenhez (${sel.name || '?'})`); assign.type = 'button';
      assign.addEventListener('click', () => { A.pushHistory('Token bolt'); sel.shopId = shop.id; A.save(); refresh(); });
      card.appendChild(assign);
    }

    const foot = mk('div', 'row gap shop-foot');
    const share = mk('button', shop.shared ? 'grow' : 'grow primary', shop.shared ? '🙈 Elrejtés a játékosok elől' : '👁 Megmutatás a játékosoknak'); share.type = 'button';
    share.addEventListener('click', () => setShared(shop, !shop.shared));
    const del = mk('button', 'danger ghost', 'Bolt törlése'); del.type = 'button';
    del.addEventListener('click', () => {
      if (!confirm(`Törlöd ezt a boltot? (${shop.name || 'Névtelen'})`)) return;
      A.pushHistory('Bolt törlés');
      const s = state();
      s.shops = shops().filter(x => x.id !== shop.id);
      allTokens().forEach(t => { if (t.shopId === shop.id) t.shopId = null; });
      A.save(); closeEditor(); refresh();
    });
    foot.append(share, del);
    card.appendChild(foot);
  }
  // Árak frissítése gépelés közben, újrarajzolás (és fókuszvesztés) nélkül.
  function renderItemsPrices() {
    const shop = shopById(editingId); if (!shop) return;
    (shop.items || []).forEach(it => { const n = document.querySelector(`#shopEditor [data-final="${it.id}"]`); if (n) n.textContent = priceText(shop, it); });
  }
  function sellItem(shop, item) {
    if (item.qty !== '' && item.qty != null && Number(item.qty) <= 0) { A.setStatus('Ebből már nincs készleten.'); return; }
    A.pushHistory('Bolt eladás');
    if (item.qty !== '' && item.qty != null) item.qty = Math.max(0, Number(item.qty) - 1);
    if (A.addChat) A.addChat('system', shop.name || 'Bolt', `🛒 Eladva: ${item.name || 'tárgy'} – ${priceText(shop, item)}`);
    A.save(); renderEditor();
  }

  // ── Játékos ablak: megosztott bolt felugró ──────────────────────
  const dismissed = new Set();
  function renderPlayerOverlay() {
    let box = $('shopOverlay');
    if (!A.isPlayerWindow()) { box?.remove(); return; }
    const shop = shops().filter(s => s.shared && !dismissed.has(s.id + '|' + (s.sharedAt || 0))).sort((a, b) => (b.sharedAt || 0) - (a.sharedAt || 0))[0];
    if (!shop) { box?.remove(); return; }
    if (!box) {
      box = mk('div', 'handout-overlay shop-overlay');
      box.id = 'shopOverlay';
      document.body.appendChild(box);
    }
    box.dataset.key = shop.id + '|' + (shop.sharedAt || 0);
    // Csak tényleges változáskor rajzoljuk újra, különben a belépő animáció minden szinkronnál újraindulna.
    const sig = JSON.stringify([shop.name, shop.desc, shop.currency, shop.markup, shop.items]);
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    if (!box.firstChild) box.appendChild(mk('div', 'handout-card shop-card shop-card-player'));
    const card = box.firstChild;
    card.innerHTML = '';
    const h = mk('h2', null, `🛒 ${shop.name || 'Bolt'}`); h.setAttribute('data-no-i18n', '');
    card.appendChild(h);
    if (shop.desc) { const p = mk('p', 'shop-desc', shop.desc); p.setAttribute('data-no-i18n', ''); card.appendChild(p); }
    const list = mk('div', 'shop-plist');
    (shop.items || []).forEach(item => {
      const out = item.qty !== '' && item.qty != null && Number(item.qty) <= 0;
      const r = mk('div', 'shop-prow' + (out ? ' is-out' : ''));
      const left = mk('div', 'shop-pname');
      const n = mk('strong', null, item.name || '?'); n.setAttribute('data-no-i18n', '');
      left.appendChild(n);
      if (item.desc) { const d = mk('small', null, item.desc); d.setAttribute('data-no-i18n', ''); left.appendChild(d); }
      r.appendChild(left);
      r.appendChild(mk('span', 'shop-pstock', stockText(item)));
      const pr = mk('span', 'shop-pprice', priceText(shop, item)); pr.setAttribute('data-no-i18n', '');
      r.appendChild(pr);
      list.appendChild(r);
    });
    if (!(shop.items || []).length) list.appendChild(mk('div', 'empty', 'A pult egyelőre üres.'));
    card.appendChild(list);
    const close = mk('button', 'ghost', 'Bezár'); close.type = 'button';
    close.addEventListener('click', () => { dismissed.add(box.dataset.key); renderPlayerOverlay(); });
    card.appendChild(close);
    box.appendChild(card);
  }

  // ── Frissítés ───────────────────────────────────────────────────
  function refresh() {
    renderPanel();
    renderTokenRow();
    renderPlayerOverlay();
    if (editingId) {
      const box = $('shopEditor');
      // Gépelés közben nem rajzoljuk újra (fókusz megmarad); visszavonás után igen.
      if (!shopById(editingId) || !isGm()) closeEditor();
      else if (!box || !box.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') renderEditor();
    }
  }
  document.addEventListener('feli:sync', refresh);
  refresh();
})();
