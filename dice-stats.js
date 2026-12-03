'use strict';
// Dobás-statisztika és szerencsemérő: ki mennyit dobott, ki a szerencsés csillag és ki a sötét felhő.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const state = () => A.getMainState();
  const MIN_D20 = 5;     // ennyi d20 dobás után számít bele a „legjobb / legrosszabb átlag" címekbe

  function stats() {
    const s = state();
    if (!s.diceStats || typeof s.diceStats !== 'object') s.diceStats = {};
    return s.diceStats;
  }
  const entry = who => {
    const st = stats();
    if (!st[who]) st[who] = { rolls: 0, d20: 0, sum: 0, n20: 0, n1: 0, high: 0 };
    return st[who];
  };

  document.addEventListener('feli:roll', e => {
    const d = e.detail;
    if (!d || d.hidden || !Array.isArray(d.values) || !d.who) return;
    const en = entry(String(d.who).slice(0, 40));
    en.rolls++;
    en.high = Math.max(en.high, Number(d.total) || 0);
    if (d.sides === 20) {
      // előny/hátrány: csak a megtartott kocka számít; több d20 esetén mind
      const counted = Number.isInteger(d.kept) ? [d.values[d.kept]] : d.values;
      counted.forEach(v => { en.d20++; en.sum += v; if (v === 20) en.n20++; if (v === 1) en.n1++; });
    }
    A.save();
    renderTable();
  });

  // ── Felület: összecsukható rész a chat panelben ───────────────
  const chatPanel = document.querySelector('.chat-panel');
  if (!chatPanel) return;
  const box = document.createElement('details');
  box.className = 'fog-style-box dice-stats-box';
  box.innerHTML = '<summary>📊 Dobás-statisztika és szerencsemérő</summary>';
  const body = document.createElement('div'); body.className = 'dice-stats-body';
  box.appendChild(body);
  chatPanel.appendChild(box);

  const avg = e => (e.d20 ? e.sum / e.d20 : 0);

  function awards() {
    const rows = Object.entries(stats()).map(([who, e]) => ({ who, ...e, avg: avg(e) }));
    const eligible = rows.filter(r => r.d20 >= MIN_D20);
    const out = [];
    if (eligible.length >= 2) {
      const best = eligible.reduce((a, b) => (b.avg > a.avg ? b : a));
      const worst = eligible.reduce((a, b) => (b.avg < a.avg ? b : a));
      out.push(['⭐', 'Szerencsés csillag', `${best.who} (átlag ${best.avg.toFixed(1)}, ${best.d20} d20)`]);
      if (worst.who !== best.who) out.push(['☁️', 'Sötét felhő', `${worst.who} (átlag ${worst.avg.toFixed(1)}, ${worst.d20} d20)`]);
    }
    const crit = rows.filter(r => r.n20 > 0).sort((a, b) => b.n20 - a.n20)[0];
    if (crit) out.push(['👑', 'Kritikus király', `${crit.who} (${crit.n20}× természetes 20)`]);
    const fumble = rows.filter(r => r.n1 > 0).sort((a, b) => b.n1 - a.n1)[0];
    if (fumble) out.push(['🤡', 'Mellédobás-mester', `${fumble.who} (${fumble.n1}× természetes 1)`]);
    const high = rows.filter(r => r.high > 0).sort((a, b) => b.high - a.high)[0];
    if (high) out.push(['💥', 'Legnagyobb dobás', `${high.who} (${high.high})`]);
    return out;
  }

  function luckBar(a) {
    // 10,5 a várható átlag: ±50% → a csík széle
    const pct = Math.max(-50, Math.min(50, ((a - 10.5) / 10.5) * 100));
    const wrap = document.createElement('span'); wrap.className = 'luck-bar'; wrap.title = `${pct >= 0 ? '+' : ''}${pct.toFixed(0)}% a várható átlaghoz képest`;
    const mid = document.createElement('i'); mid.className = 'luck-mid';
    const fill = document.createElement('b'); fill.className = pct >= 0 ? 'pos' : 'neg';
    fill.style.width = Math.abs(pct) + '%';
    fill.style[pct >= 0 ? 'left' : 'right'] = '50%';
    wrap.append(mid, fill);
    return wrap;
  }

  function renderTable() {
    if (state().role !== 'gm') { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    body.innerHTML = '';
    const rows = Object.entries(stats()).map(([who, e]) => ({ who, ...e, avg: avg(e) })).sort((a, b) => b.rolls - a.rolls);
    if (!rows.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'Még nem volt dobás. A statisztika a chatben (és a kocka gombokkal, token-akciókkal) dobott nyilvános dobásokat számolja.'; body.appendChild(p); return; }

    const head = document.createElement('div'); head.className = 'ds-row ds-head';
    ['Név', 'Dobás', 'd20', 'Átlag', '20', '1'].forEach(h => { const s = document.createElement('span'); s.textContent = h; head.appendChild(s); });
    body.appendChild(head);
    rows.forEach(r => {
      const row = document.createElement('div'); row.className = 'ds-row';
      const name = document.createElement('strong'); name.textContent = r.who;
      const mk = t => { const s = document.createElement('span'); s.textContent = t; return s; };
      row.append(name, mk(String(r.rolls)), mk(String(r.d20)), mk(r.d20 ? r.avg.toFixed(1) : '—'), mk(String(r.n20)), mk(String(r.n1)));
      body.appendChild(row);
      if (r.d20 >= 3) { const lr = document.createElement('div'); lr.className = 'ds-luck'; lr.append(document.createTextNode('szerencse '), luckBar(r.avg)); body.appendChild(lr); }
    });

    const aw = awards();
    if (aw.length) {
      const list = document.createElement('div'); list.className = 'ds-awards';
      aw.forEach(([icon, title, text]) => { const l = document.createElement('div'); l.textContent = `${icon} ${title}: ${text}`; list.appendChild(l); });
      body.appendChild(list);
    }
    const btns = document.createElement('div'); btns.className = 'row gap';
    const share = document.createElement('button'); share.type = 'button'; share.className = 'grow'; share.textContent = '📣 Megosztás a chatben';
    share.addEventListener('click', () => {
      if (!aw.length) { A.setStatus('Még kevés a dobás a címekhez (legalább 5 d20 dobás kell).'); return; }
      const text = '🎲 Dobás-statisztika\n' + aw.map(([i, t, x]) => `${i} ${t}: ${x}`).join('\n');
      A.addChat('system', 'Statisztika', text);
      document.dispatchEvent(new CustomEvent('feli:share-text', { detail: { title: '🎲 Dobás-statisztika', text: aw.map(([i, t, x]) => `${i} **${t}**: ${x}`).join('\n') } }));
    });
    const reset = document.createElement('button'); reset.type = 'button'; reset.className = 'ghost danger'; reset.textContent = 'Nullázás';
    reset.addEventListener('click', () => { if (!confirm('Nullázod a dobás-statisztikát?')) return; A.pushHistory('Dobás-statisztika nullázása'); state().diceStats = {}; A.save(); renderTable(); });
    btns.append(share, reset);
    body.appendChild(btns);
  }

  document.addEventListener('feli:sync', renderTable);
  renderTable();
})();
