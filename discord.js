'use strict';
// Discord-kapcsolat: webhook (dobások, kör-váltás, harc-összesítő, jelenetváltás, handout),
// pillanatkép a vágólapra / Discordra, játékos-összefoglaló kép, dobás másolása Discord-formátumban.
// A webhook-URL csak ebben a böngészőben tárolódik (nem része a kampány-mentésnek vagy az exportnak).
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const KEY = 'feli-vtt-discord-v1';
  const WEBHOOK_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+$/;
  const DEFAULTS = { url: '', name: "Feli's Cauldron VTT", events: { rolls: true, turns: true, combat: true, scenes: false, handouts: true } };

  function loadCfg() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY)) || {};
      return { ...DEFAULTS, ...raw, events: { ...DEFAULTS.events, ...(raw.events || {}) } };
    } catch (err) { return { ...DEFAULTS, events: { ...DEFAULTS.events } }; }
  }
  let cfg = loadCfg();
  const saveCfg = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (err) { /* nem kritikus */ } };
  const configured = () => WEBHOOK_RE.test(cfg.url || '');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // ── Küldés (sorban, a Discord ráta-korlátjára figyelve) ────────────────
  let chain = Promise.resolve();
  function enqueue(job) { chain = chain.then(job).catch(err => console.warn('Discord küldés hiba:', err)).then(() => sleep(500)); }

  async function postWebhook(payload, file) {
    if (!configured()) return false;
    const base = { username: (cfg.name || DEFAULTS.name).slice(0, 80), allowed_mentions: { parse: [] }, ...payload };
    const attempt = async () => {
      if (file) {
        const fd = new FormData();
        fd.append('payload_json', JSON.stringify(base));
        fd.append('files[0]', file.blob, file.name || 'kep.png');
        return fetch(cfg.url, { method: 'POST', body: fd });
      }
      return fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(base) });
    };
    let res = await attempt();
    if (res.status === 429) {
      const j = await res.json().catch(() => ({}));
      await sleep(((j.retry_after || 1) * 1000) + 150);
      res = await attempt();
    }
    if (!res.ok) {
      A.setStatus(`Discord: a küldés nem sikerült (${res.status}). Ellenőrizd a webhook-URL-t.`);
      return false;
    }
    return true;
  }
  const send = (payload, file) => { if (configured()) enqueue(() => postWebhook(payload, file)); };

  // ── Tartalom-építők ───────────────────────────────────────────────
  const COLORS = { normal: 0xad98df, crit: 0xfacc15, fumble: 0xef4444, info: 0x60a5fa, harc: 0xf97316 };

  function rollEmbed(d) {
    if (d.cain) {
      return {
        title: `🎲 ${d.who || 'CAIN'} · ${d.cain.label || 'dobás'}`,
        description: `# ${d.total} siker\n[${d.values.join(', ')}]${d.cain.risk != null ? `\nKockázat: ${d.cain.risk}` : ''}`,
        color: d.cain.successes > 0 ? COLORS.crit : COLORS.fumble
      };
    }
    const nat = d.sides === 20 && (d.values.length === 1 || Number.isInteger(d.kept)) ? d.values[Number.isInteger(d.kept) ? d.kept : 0] : null;
    const modTxt = d.mod ? ` ${d.mod > 0 ? '+' : '−'} ${Math.abs(d.mod)}` : '';
    const dice = d.values.map((v, i) => (Number.isInteger(d.kept) && i !== d.kept ? `~~${v}~~` : String(v))).join(', ');
    const mode = d.mode === 'adv' ? ' · előny' : d.mode === 'dis' ? ' · hátrány' : '';
    return {
      title: `🎲 ${d.who || 'Dobás'} · d${d.sides}${mode}`,
      description: `# ${d.total}\n[${dice}]${modTxt}` + (nat === 20 ? '\n**KRITIKUS TALÁLAT!**' : nat === 1 ? '\n**Mellédobás…**' : ''),
      color: nat === 20 ? COLORS.crit : nat === 1 ? COLORS.fumble : COLORS.normal
    };
  }

  // ── Események ─────────────────────────────────────────────────────
  document.addEventListener('feli:roll', e => {
    const d = e.detail;
    if (!d || d.hidden || !cfg.events.rolls || !Array.isArray(d.values)) return;
    send({ embeds: [rollEmbed(d)] });
  });
  document.addEventListener('feli:chat-public', e => {
    const m = e.detail && e.detail.msg;
    if (!m || !cfg.events.rolls || m.type !== 'roll') return;
    send({ embeds: [{ title: `🎲 ${m.who || 'GM'} (felfedett dobás)`, description: String(m.text || '').slice(0, 1800), color: COLORS.normal }] });
  });
  document.addEventListener('feli:share-text', e => {
    const d = e.detail;
    if (!d || !d.text || !cfg.events.rolls) return;
    send({ embeds: [{ title: String(d.title || 'Statisztika').slice(0, 200), description: String(d.text).slice(0, 3800), color: COLORS.normal }] });
  });
  document.addEventListener('feli:turn', e => {
    const d = e.detail;
    if (!d || !cfg.events.turns || !d.name) return;
    send({ embeds: [{ title: `⚔ Következik: ${d.name}`, description: `Kör ${d.round || 1}${d.scene ? ` · ${d.scene}` : ''}`, color: COLORS.info }] });
  });
  document.addEventListener('feli:combat-summary', e => {
    if (!cfg.events.combat || !e.detail || !e.detail.text) return;
    send({ embeds: [{ title: 'Harc összesítő', description: e.detail.text.replace(/^📊 Harc összesítő/, '').trim().slice(0, 3800), color: COLORS.harc }] });
  });
  document.addEventListener('feli:scene-change', e => {
    if (!cfg.events.scenes || !e.detail) return;
    send({ embeds: [{ title: `📍 ${e.detail.name}`, description: 'A csapat új helyszínre érkezett.', color: COLORS.info }] });
  });
  // Handout megosztás (az extras.js által megosztottra állított handoutok)
  document.addEventListener('feli:handout-shared', async e => {
    const h = e.detail;
    if (!h || !cfg.events.handouts) return;
    const embed = { title: `📜 ${h.title || 'Handout'}`, description: String(h.text || '').slice(0, 3800), color: COLORS.normal };
    if (h.imageSrc) {
      try {
        const blob = await (await fetch(h.imageSrc)).blob();
        const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        embed.image = { url: `attachment://handout.${ext}` };
        send({ embeds: [embed] }, { blob, name: `handout.${ext}` });
        return;
      } catch (err) { console.warn(err); }
    }
    send({ embeds: [embed] });
  });

  // ── Vágólap / kép ────────────────────────────────────────────────
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function copyImage(blob, filename) {
    try {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('nincs képmásolás');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      A.setStatus('A kép a vágólapra került: beilleszthető a Discordba (Ctrl+V).');
    } catch (err) {
      download(blob, filename);
      A.setStatus('A böngésző nem engedte a vágólapot, ezért a kép letöltődött.');
    }
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); A.setStatus('Átmásolva: beilleszthető a Discordba.'); return true; }
    catch (err) { A.setStatus('A böngésző nem engedte a vágólapot.'); return false; }
  }

  $('copyViewBtn')?.addEventListener('click', async () => {
    const blob = await A.snapshotBlob(true);
    if (blob) copyImage(blob, 'nezet.png');
  });
  $('sendViewBtn')?.addEventListener('click', async () => {
    const blob = await A.snapshotBlob(true);
    if (!blob) return;
    send({ content: `📍 ${A.activeScene().name || 'Jelenet'}`, embeds: [{ image: { url: 'attachment://nezet.png' }, color: COLORS.info }] }, { blob, name: 'nezet.png' });
    A.setStatus('A nézet kép elküldve a Discordra.');
  });

  // Dobás másolása Discord-formátumban: kattints a dobásra a chatben
  $('chatLog')?.addEventListener('click', e => {
    const row = e.target.closest('.chat-message.roll');
    if (!row || e.target.closest('button')) return;
    const msg = A.getState().chat.find(m => m.id === row.dataset.msgId);
    if (!msg) return;
    const body = String(msg.text || '').replace(/^🙈\s*/, '').replace(/=\s*(-?\d+)\s*$/, '= **$1**');
    copyText(`🎲 **${msg.who || 'Dobás'}**: ${body}`);
  });

  // ── Játékos-összefoglaló kép ─────────────────────────────────────
  const STATUS_LABEL = {
    poison: '☠️ Mérgezett', fire: '🔥 Égő', frozen: '❄️ Fagyott', sleep: '💤 Alszik', blind: '👁️ Vak', stunned: '💫 Elkábult',
    blessed: '✨ Áldott', cursed: '💀 Elátkozott', rage: '😡 Dühödt', invisible: '👻 Láthatatlan', restrained: '⛓️ Megkötözve', dead: '💔 Halott'
  };

  function partyData() {
    const s = A.getState(), scene = A.activeScene();
    let tokens = scene.tokens.filter(t => t.visibleToPlayers !== false && Number.isFinite(Number(t.maxHp)) && Number(t.maxHp) > 0);
    const players = tokens.filter(t => t.team === 'player');
    if (players.length) tokens = players;
    const rows = tokens.map(t => {
      const ch = (s.characters || []).find(c => c.id === t.characterId && c.publicToPlayers);
      return { name: t.name || 'Token', hp: Number(t.hp) || 0, max: Number(t.maxHp), ac: ch && ch.ac != null && ch.ac !== '' ? ch.ac : null, statuses: (t.statuses || []).map(x => STATUS_LABEL[x] || x) };
    });
    const names = new Set(scene.tokens.filter(t => t.visibleToPlayers !== false).map(t => String(t.name || '').trim().toLowerCase()));
    const order = (scene.initiative || []).map((i, idx) => ({ name: names.has(String(i.name || '').trim().toLowerCase()) ? i.name : '???', value: i.value, active: idx === scene.initiativeTurnIndex }));
    return { rows, order, round: scene.round || 1, scene: scene.name || 'Jelenet' };
  }

  async function partyBlob() {
    const d = partyData();
    const css = getComputedStyle(document.documentElement);
    const col = (v, f) => (css.getPropertyValue(v).trim() || f);
    const bg = col('--bg', '#171625'), panel = col('--panel', '#242136'), text = col('--text', '#f0edf8'), muted = col('--muted', '#aaa4bd'), accent = col('--accent', '#ad98df');
    const W = 900, rowH = 74, head = 96;
    const orderH = d.order.length ? 66 : 0;
    const H = head + Math.max(1, d.rows.length) * rowH + orderH + 24;
    const c = document.createElement('canvas');
    c.width = W * 2; c.height = H * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.fillStyle = panel; g.fillRect(12, 12, W - 24, H - 24);
    g.strokeStyle = accent; g.globalAlpha = 0.55; g.lineWidth = 2; g.strokeRect(12, 12, W - 24, H - 24); g.globalAlpha = 1;
    g.fillStyle = text; g.font = '700 30px Georgia, serif'; g.textBaseline = 'alphabetic';
    g.fillText(d.scene, 36, 58);
    g.fillStyle = muted; g.font = '600 16px system-ui, sans-serif';
    g.fillText(`Kör ${d.round}`, 36, 82);
    if (!d.rows.length) { g.fillStyle = muted; g.font = '18px system-ui'; g.fillText('Nincs megjeleníthető karakter.', 36, head + 40); }
    d.rows.forEach((r, i) => {
      const y = head + i * rowH;
      g.fillStyle = text; g.font = '700 22px system-ui, sans-serif';
      g.fillText(r.name, 36, y + 26);
      const pct = Math.max(0, Math.min(1, r.hp / r.max));
      const bw = 420, bx = 36, by = y + 38;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(bx, by, bw, 16);
      g.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444'; g.fillRect(bx, by, bw * pct, 16);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.strokeRect(bx, by, bw, 16);
      g.fillStyle = text; g.font = '700 16px system-ui'; g.fillText(`${r.hp} / ${r.max} HP`, bx + bw + 14, by + 14);
      if (r.ac != null) { g.fillStyle = muted; g.font = '600 16px system-ui'; g.fillText(`AC ${r.ac}`, bx + bw + 120, by + 14); }
      if (r.statuses.length) { g.fillStyle = muted; g.font = '15px system-ui, "Segoe UI Emoji"'; g.fillText(r.statuses.join('  '), 36, y + 70); }
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(30, y + rowH - 2); g.lineTo(W - 30, y + rowH - 2); g.stroke();
    });
    if (d.order.length) {
      const y = head + Math.max(1, d.rows.length) * rowH + 10;
      g.fillStyle = muted; g.font = '700 13px system-ui'; g.fillText('KEZDEMÉNYEZÉS', 36, y + 14);
      let x = 36;
      d.order.slice(0, 10).forEach(o => {
        const label = `${o.name} ${o.value ?? ''}`.trim();
        g.font = '700 16px system-ui';
        const w = g.measureText(label).width + 24;
        g.fillStyle = o.active ? '#fde047' : 'rgba(255,255,255,.10)';
        g.beginPath(); if (g.roundRect) g.roundRect(x, y + 24, w, 30, 15); else g.rect(x, y + 24, w, 30); g.fill();
        g.fillStyle = o.active ? '#2a2000' : text; g.fillText(label, x + 12, y + 45);
        x += w + 8;
      });
    }
    return new Promise(resolve => c.toBlob(resolve, 'image/png'));
  }

  $('partySummaryBtn')?.addEventListener('click', async () => { const b = await partyBlob(); if (b) copyImage(b, 'osszefoglalo.png'); });
  $('partySummarySendBtn')?.addEventListener('click', async () => {
    const b = await partyBlob();
    if (!b) return;
    send({ embeds: [{ image: { url: 'attachment://osszefoglalo.png' }, color: COLORS.info }] }, { blob: b, name: 'osszefoglalo.png' });
    A.setStatus('Az összefoglaló kép elküldve a Discordra.');
  });

  // ── Beállítás-ablak (☰ Menü → 🔗 Discord) ───────────────────────────
  const EVENT_LABELS = [
    ['rolls', '🎲 Dobások (a felfedett rejtett dobások is)'],
    ['turns', '⚔ Kör-váltás a kezdeményezésben'],
    ['combat', '📊 Harc összesítő'],
    ['scenes', '📍 Jelenetváltás'],
    ['handouts', '📜 Megosztott handoutok']
  ];

  function updateButtons() {
    const on = configured();
    $('sendViewBtn')?.classList.toggle('hidden', !on);
    $('partySummarySendBtn')?.classList.toggle('hidden', !on);
  }

  function openSettings() {
    if ($('discordOverlay')) return;
    const box = document.createElement('div');
    box.id = 'discordOverlay';
    box.className = 'handout-overlay';
    const card = document.createElement('div');
    card.className = 'handout-card discord-card';
    card.innerHTML = `
      <h2>🔗 Discord kapcsolat</h2>
      <p class="hint">Hozz létre egy webhookot a Discord csatornán (Csatorna szerkesztése → Integrációk → Webhookok), és másold ide az URL-t.
        Az URL csak ebben a böngészőben tárolódik, nem kerül bele a kampány-exportba. A program kizárólag erre a címre küld, és csak azt, amit alább bekapcsolsz.</p>
      <label class="field">Webhook URL
        <input id="dcUrl" type="password" placeholder="https://discord.com/api/webhooks/..." autocomplete="off" spellcheck="false" />
      </label>
      <label class="check"><input id="dcShow" type="checkbox" /> URL megjelenítése</label>
      <label class="field">Küldő neve a Discordon
        <input id="dcName" type="text" maxlength="80" />
      </label>
      <div class="dc-events"></div>
      <p id="dcMsg" class="hint"></p>
      <div class="row gap">
        <button type="button" id="dcTest" class="grow">Teszt üzenet</button>
        <button type="button" id="dcSave" class="grow">Mentés</button>
        <button type="button" id="dcClose" class="ghost">Bezár</button>
      </div>`;
    box.appendChild(card);
    document.body.appendChild(box);

    const url = card.querySelector('#dcUrl'), name = card.querySelector('#dcName'), msg = card.querySelector('#dcMsg');
    url.value = cfg.url; name.value = cfg.name || DEFAULTS.name;
    const evBox = card.querySelector('.dc-events');
    EVENT_LABELS.forEach(([k, label]) => {
      const l = document.createElement('label'); l.className = 'check';
      const i = document.createElement('input'); i.type = 'checkbox'; i.dataset.ev = k; i.checked = !!cfg.events[k];
      l.append(i, document.createTextNode(' ' + label)); evBox.appendChild(l);
    });
    card.querySelector('#dcShow').addEventListener('change', e => { url.type = e.target.checked ? 'text' : 'password'; });
    const close = () => box.remove();
    const collect = () => {
      cfg = { url: url.value.trim(), name: name.value.trim() || DEFAULTS.name, events: Object.fromEntries([...evBox.querySelectorAll('input')].map(i => [i.dataset.ev, i.checked])) };
    };
    card.querySelector('#dcSave').addEventListener('click', () => {
      collect();
      if (cfg.url && !configured()) { msg.textContent = '⚠ Ez nem tűnik érvényes Discord webhook-URL-nek (https://discord.com/api/webhooks/szám/token).'; return; }
      saveCfg(); updateButtons();
      msg.textContent = cfg.url ? '✓ Elmentve.' : '✓ Elmentve (a Discord küldés ki van kapcsolva, mert nincs URL).';
    });
    card.querySelector('#dcTest').addEventListener('click', async () => {
      collect();
      if (!configured()) { msg.textContent = '⚠ Előbb adj meg érvényes webhook-URL-t.'; return; }
      msg.textContent = 'Küldés...';
      const ok = await postWebhook({ embeds: [{ title: '✅ Kapcsolat rendben', description: "Feli's Cauldron VTT – ide fognak érkezni a kiválasztott események.", color: COLORS.info }] });
      msg.textContent = ok ? '✓ A teszt üzenet megérkezett a csatornába.' : '⚠ A küldés nem sikerült. Ellenőrizd az URL-t.';
    });
    card.querySelector('#dcClose').addEventListener('click', close);
    box.addEventListener('click', e => { if (e.target === box) close(); });
  }

  const menu = document.querySelector('#menuPicker .menu-popover');
  if (menu) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ghost'; b.textContent = '🔗 Discord kapcsolat';
    b.addEventListener('click', openSettings);
    const first = menu.querySelector('#changeSystemBtn');
    if (first) first.insertAdjacentElement('afterend', b); else menu.prepend(b);
  }
  updateButtons();
  window.FeliDiscord = { send, configured, openSettings };
})();
