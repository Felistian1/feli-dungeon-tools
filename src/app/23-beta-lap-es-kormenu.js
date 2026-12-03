  // ── Béta karakterlap ─────────────────────────────────────────────
  let betaSheetTokenId = null;
  const betaEscape = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function defaultBetaSheet() { return { publicToPlayers:false, portraitSrc:'', type:'Medium humanoid', alignment:'', ac:10, speed:'30 ft.', proficiencyBonus:2, challenge:'1', xp:200, abilities:{str:10,dex:10,con:10,int:10,wis:10,cha:10}, skills:'', senses:'Passive Perception 10', resistances:'', immunities:'', conditionImmunities:'', vulnerabilities:'', languages:'', habitat:'', treasure:'', legendaryActions:0, legendaryResistance:0, hasLair:false, traits:[], actions:[], bonusActions:[], reactions:[], legendaryActionList:[] }; }
  function ensureBetaSheet(token) { if (!token.betaSheet || typeof token.betaSheet !== 'object') token.betaSheet=defaultBetaSheet(); const s=token.betaSheet, d=defaultBetaSheet(); for(const k of Object.keys(d)){if(s[k]===undefined)s[k]=d[k];} if(!s.abilities||typeof s.abilities!=='object')s.abilities=d.abilities; for(const a of Object.keys(d.abilities))s.abilities[a]=Number.isFinite(Number(s.abilities[a]))?Number(s.abilities[a]):10; for(const k of ['traits','actions','bonusActions','reactions','legendaryActionList'])if(!Array.isArray(s[k]))s[k]=[]; if(!s.portraitSrc&&token.imageSrc)s.portraitSrc=token.imageSrc; return s; }
  function betaToken(){return activeScene()?.tokens?.find(t=>t.id===betaSheetTokenId)||null;}
  function betaMod(n){const x=Math.floor(((Number(n)||10)-10)/2);return x>=0?`+${x}`:`${x}`;}
  function betaList(title,key,entries,editable){return `<section class="beta-feature-section"><div class="beta-section-title"><h3>${title}</h3>${editable?`<button type="button" class="ghost beta-add-entry" data-beta-add="${key}">+ Hozzáadás</button>`:''}</div><div class="beta-entry-list">${entries.length?entries.map(e=>`<article class="beta-entry"><div class="beta-entry-head"><input class="beta-entry-name" value="${betaEscape(e.name)}" ${editable?'':'disabled'} data-beta-list="${key}" data-beta-id="${betaEscape(e.id)}" data-beta-key="name">${editable?`<button type="button" class="danger ghost beta-delete-entry" data-beta-delete="${key}" data-beta-id="${betaEscape(e.id)}">✕</button>`:''}</div><textarea ${editable?'':'disabled'} data-beta-list="${key}" data-beta-id="${betaEscape(e.id)}" data-beta-key="text" placeholder="Leírás, dobás, sebzés, hatás...">${betaEscape(e.text)}</textarea></article>`).join(''):'<p class="empty">Még nincs itt bejegyzés.</p>'}</div></section>`;}
  function openBetaCharacterSheet(id){const t=activeScene()?.tokens?.find(x=>x.id===id),m=document.getElementById('betaSheetModal');if(!t||!m)return;if(state.role!=='gm'&&(!t.visibleToPlayers||!t.betaSheet?.publicToPlayers)){setStatus('Ez a karakterlap nem látható a játékosoknak.');return;}betaSheetTokenId=id;ensureBetaSheet(t);m.classList.remove('hidden');m.setAttribute('aria-hidden','false');renderBetaCharacterSheet();}
  function closeBetaCharacterSheet(){const m=document.getElementById('betaSheetModal');if(m){m.classList.add('hidden');m.setAttribute('aria-hidden','true');}betaSheetTokenId=null;}
  function renderBetaCharacterSheet(){const t=betaToken(),c=document.getElementById('betaSheetContent');if(!t||!c)return;const s=ensureBetaSheet(t),gm=state.role==='gm',p=safeImageSrc(s.portraitSrc||t.imageSrc), abilities=['str','dex','con','int','wis','cha'];document.getElementById('betaSheetTitle').textContent=t.name||'Névtelen karakter';const pb=document.getElementById('betaSheetPlayerToggle');pb.disabled=!gm;pb.textContent=s.publicToPlayers?'👁 Játékosoknak látható':'🚫 Csak GM';c.innerHTML=`<aside class="beta-sheet-sidebar"><div class="beta-portrait">${p?`<img src="${escapeHtml(p)}" alt="Portré">`:'<span>🧙</span>'}</div>${gm?'<label class="buttonlike ghost full">Portré feltöltése<input id="betaPortraitInput" type="file" accept="image/*" hidden></label>':''}<div class="beta-hp-box"><label>HP<input type="number" min="0" value="${Number(t.hp)||0}" ${gm?'':'disabled'} data-beta-token="hp"></label><label>Max HP<input type="number" min="1" value="${Number(t.maxHp)||1}" ${gm?'':'disabled'} data-beta-token="maxHp"></label></div><div class="beta-hp-bar" data-hp-bar><i></i></div>${[['speed','Sebesség'],['skills','Skillek'],['senses','Érzékek'],['resistances','Ellenállások'],['vulnerabilities','Sebezhetőségek'],['immunities','Immunitások'],['conditionImmunities','Condition immunities'],['languages','Nyelvek'],['habitat','Habitat'],['treasure','Treasure']].map(([k,l])=>`<label class="beta-field">${l}<textarea ${gm?'':'disabled'} data-beta="${k}">${betaEscape(s[k])}</textarea></label>`).join('')}</aside><main class="beta-sheet-main"><section class="beta-identity"><input class="beta-name-input" value="${betaEscape(t.name)}" ${gm?'':'disabled'} data-beta-name><div class="beta-identity-fields">${[['type','Típus'],['alignment','Alignment'],['ac','AC'],['challenge','Challenge'],['xp','XP'],['proficiencyBonus','Proficiency']].map(([k,l])=>`<label>${l}<input ${['ac','xp','proficiencyBonus'].includes(k)?'type="number"':''} value="${betaEscape(s[k])}" ${gm?'':'disabled'} data-beta="${k}"></label>`).join('')}</div></section><section class="beta-abilities">${abilities.map(k=>`<label class="beta-ability"><span>${k.toUpperCase()}</span><input type="number" min="1" max="30" value="${s.abilities[k]}" ${gm?'':'disabled'} data-beta="abilities.${k}"><strong>${betaMod(s.abilities[k])}</strong></label>`).join('')}</section><section class="beta-monster-flags"><label>Legendary action<input type="number" min="0" value="${Number(s.legendaryActions)||0}" ${gm?'':'disabled'} data-beta="legendaryActions"></label><label>Legendary resistance<input type="number" min="0" value="${Number(s.legendaryResistance)||0}" ${gm?'':'disabled'} data-beta="legendaryResistance"></label><label class="check"><input type="checkbox" ${s.hasLair?'checked':''} ${gm?'':'disabled'} data-beta="hasLair"> Has Lair</label></section>${betaList('Tulajdonságok','traits',s.traits,gm)}${betaList('Akciók','actions',s.actions,gm)}${betaList('Bónusz akciók','bonusActions',s.bonusActions,gm)}${betaList('Reakciók','reactions',s.reactions,gm)}${betaList('Legendary actionök','legendaryActionList',s.legendaryActionList,gm)}</main>`;bindBetaEvents(gm);}
  function bindBetaEvents(gm){const c=document.getElementById('betaSheetContent'),t=betaToken();document.getElementById('betaSheetCloseBtn').onclick=closeBetaCharacterSheet;document.querySelector('[data-beta-close]').onclick=closeBetaCharacterSheet;document.getElementById('betaSheetPlayerToggle').onclick=()=>{if(!gm)return;pushHistory('Béta karakterlap láthatóság');ensureBetaSheet(t).publicToPlayers=!ensureBetaSheet(t).publicToPlayers;saveSoon();renderBetaCharacterSheet();};const pi=document.getElementById('betaPortraitInput');if(pi)pi.onchange=async()=>{const f=pi.files?.[0];if(!f)return;pushHistory('Béta portré');ensureBetaSheet(t).portraitSrc=await fileToDataUrl(f,{maxDimension:800,quality:.9});saveSoon();renderBetaCharacterSheet();};c.querySelectorAll('[data-beta]').forEach(i=>i.addEventListener(i.type==='checkbox'?'change':'input',()=>{const s=ensureBetaSheet(t),ks=i.dataset.beta.split('.');let o=s;for(let n=0;n<ks.length-1;n++)o=o[ks[n]];o[ks.at(-1)]=i.type==='checkbox'?i.checked:i.type==='number'?Number(i.value):i.value;saveSoon();renderTokens();if(ks[0]==='abilities')renderBetaCharacterSheet();}));c.querySelectorAll('[data-beta-token]').forEach(i=>i.oninput=()=>{t[i.dataset.betaToken]=Math.max(i.dataset.betaToken==='maxHp'?1:0,Number(i.value)||0);if(i.dataset.betaToken==='maxHp')t.hp=Math.min(t.hp,t.maxHp);saveSoon();renderTokens();});c.querySelector('[data-beta-name]')?.addEventListener('input',e=>{t.name=e.target.value;saveSoon();renderTokens();document.getElementById('betaSheetTitle').textContent=t.name||'Névtelen karakter';});c.querySelectorAll('.beta-add-entry').forEach(b=>b.onclick=()=>{pushHistory('Béta lista elem');ensureBetaSheet(t)[b.dataset.betaAdd].push({id:uid(),name:'Új képesség',text:''});saveSoon();renderBetaCharacterSheet();});c.querySelectorAll('.beta-delete-entry').forEach(b=>b.onclick=()=>{pushHistory('Béta lista törlés');const s=ensureBetaSheet(t);s[b.dataset.betaDelete]=s[b.dataset.betaDelete].filter(e=>e.id!==b.dataset.betaId);saveSoon();renderBetaCharacterSheet();});c.querySelectorAll('[data-beta-list]').forEach(i=>i.oninput=()=>{const e=ensureBetaSheet(t)[i.dataset.betaList].find(x=>x.id===i.dataset.betaId);if(e)e[i.dataset.betaKey]=i.value;saveSoon();});}
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.getElementById('betaSheetModal')?.classList.contains('hidden'))closeBetaCharacterSheet();});

  // ── Radial menü ─────────────────────────────────────────────────
  // A CSS zoom (--ui-zoom) miatt a fixed elemek koordinátái a zoomolt térben élnek.
  function canvasVisW() { return el.canvas ? el.canvas.getBoundingClientRect().width : 0; }
  function canvasVisH() { return el.canvas ? el.canvas.getBoundingClientRect().height : 0; }
  function uiZoom() {
    const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-zoom'));
    return z > 0 ? z : 1;
  }
  let radialMenuTokenId = null;

  // 12 gomb: egyenletes, 30 fokos kiosztás, hogy semmi ne fedje egymást.
  const RADIAL_ITEMS = [
    { id: 'damage',     emoji: '⚔️',  label: 'Sebzés',             angle: 270, danger: false },
    { id: 'heal',       emoji: '💚',  label: 'Gyógyítás',          angle: 300, danger: false },
    { id: 'visible',    emoji: '👁️',  label: 'Látható / Rejtett',  angle: 330, danger: false },
    { id: 'lock',       emoji: '🔒',  label: 'Zárolás / oldás',    angle:   0, danger: false },
    { id: 'duplicate',  emoji: '📋',  label: 'Duplikálás',         angle:  30, danger: false },
    { id: 'initiative', emoji: '⚡',  label: 'Iniciativához',      angle:  60, danger: false },
    { id: 'status',     emoji: '✨',  label: 'Állapotjelzők',      angle:  90, danger: false },
    { id: 'frame',      emoji: '🖼️',  label: 'Keret hozzáadása',   angle: 120, danger: false },
    { id: 'beta-sheet', emoji: '📜',  label: 'Karakterlap',   angle: 150, danger: false },
    { id: 'library',    emoji: '📦',  label: 'Mentés könyvtárba',  angle: 180, danger: false },
    { id: 'center',     emoji: '🎯',  label: 'Középre kamera',     angle: 210, danger: false },
    { id: 'delete',     emoji: '🗑️',  label: 'Törlés',             angle: 240, danger: true  },
  ];

  function openRadialMenu(screenX, screenY, tokenId) {
    radialMenuTokenId = tokenId;
    const menu = document.getElementById('radialMenu');
    if (!menu) return;
    menu.innerHTML = '';
    // Keep the whole radial menu inside the visible viewport, including on
    // smaller windows and when the browser is zoomed in.
    const radius = RADIAL_ITEMS.length >= 14 ? 134 : RADIAL_ITEMS.length >= 11 ? 120 : (RADIAL_ITEMS.length > 8 ? 96 : 72);
    const edge = radius + 34;
    const z = uiZoom();
    const menuX = Math.max(edge, Math.min(window.innerWidth / z - edge, screenX / z));
    const menuY = Math.max(edge, Math.min(window.innerHeight / z - edge, screenY / z));
    menu.style.left = menuX + 'px';
    menu.style.top  = menuY + 'px';

    const center = document.createElement('div');
    center.className = 'radial-center';
    center.textContent = '⬡';
    menu.appendChild(center);

    RADIAL_ITEMS.forEach((item, idx) => {
      const ang = 270 + idx * 360 / RADIAL_ITEMS.length;
      const rad = (ang - 90) * Math.PI / 180;
      const x = Math.cos(rad) * radius;
      const y = Math.sin(rad) * radius;
      const btn = document.createElement('button');
      btn.className = 'radial-btn' + (item.danger ? ' danger' : '');
      btn.style.left = x + 'px';
      btn.style.top  = y + 'px';
      btn.innerHTML = `${item.emoji}<span class="radial-tooltip">${item.label}</span>`;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        closeRadialMenu();
        handleRadialAction(item.id, tokenId, screenX, screenY);
      });
      menu.appendChild(btn);
    });

    menu.classList.add('visible');

    // Kattintás máshol zárja be
    setTimeout(() => document.addEventListener('click', closeRadialMenuOnOutside, { once: true }), 0);
  }

  function closeRadialMenuOnOutside() {
    closeRadialMenu();
  }

  function closeRadialMenu() {
    const menu = document.getElementById('radialMenu');
    if (menu) menu.classList.remove('visible');
    radialMenuTokenId = null;
    document.removeEventListener('click', closeRadialMenuOnOutside);
  }

  // Külső modulok (pl. token-akciók) új körmenü-gombot kérhetnek: a Törlés elé kerül.
  const radialPlugins = new Map();
  function registerRadialAction(def) {
    if (radialPlugins.has(def.id)) return;
    radialPlugins.set(def.id, def.run);
    const at = Math.max(0, RADIAL_ITEMS.findIndex(i => i.id === 'delete'));
    RADIAL_ITEMS.splice(at, 0, { id: def.id, emoji: def.emoji, label: def.label, angle: 0, danger: false });
  }

  // Célzás (T): a megjelölt tokenekre a sebzés/gyógyítás egyszerre is alkalmazható
  const targetIds = new Set();
  function toggleTarget(id) {
    if (!id) return;
    if (targetIds.has(id)) targetIds.delete(id); else targetIds.add(id);
    render();
    setStatus(targetIds.size ? `Célzott tokenek: ${targetIds.size}. A sebzés felugróban „Célzottakra is” jelölhető.` : 'Nincs célzott token.');
  }

  function handleRadialAction(action, tokenId, screenX, screenY) {
    if (radialPlugins.has(action)) { radialPlugins.get(action)(tokenId, screenX, screenY); return; }
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token && action !== 'delete') return;

    if (action === 'damage' || action === 'heal') {
      openHpPopup(screenX, screenY, tokenId, action);
      return;
    }
    if (action === 'visible') {
      pushHistory('Token láthatóság');
      token.visibleToPlayers = !token.visibleToPlayers;
      saveSoon(); syncUi(); render();
      setStatus(`${token.name}: ${token.visibleToPlayers ? 'Látható' : 'Rejtett'}`);
      return;
    }
    if (action === 'lock') {
      pushHistory('Token zárolás');
      token.locked = !token.locked;
      saveSoon(); syncUi(); render();
      setStatus(`${token.name}: ${token.locked ? 'zárolva' : 'feloldva'}.`);
      return;
    }
    if (action === 'frame') {
      openFramePopup(screenX, screenY, tokenId);
      return;
    }
    if (action === 'beta-sheet') {
      // 5E karakterlap (charsheet5e.js): a karakterhez kötött tokennél a lap nyílik, egyébként a választó.
      if (window.FeliSheet5e && window.FeliSheet5e.fromToken(tokenId)) return;
      openBetaCharacterSheet(tokenId);
      return;
    }
    if (action === 'library') {
      pushHistory('Token mentés könyvtárba');
      const entry = normalizeLibraryEntry({
        id: uid(),
        name: token.name || 'NPC',
        imageSrc: token.imageSrc || null,
        hp: token.hp ?? 10,
        maxHp: token.maxHp ?? 10,
        ac: '',
        w: token.w || 70,
        h: token.h || 70,
        color: token.color || '#7c3aed',
        notes: token.notes || '',
        frameId: token.frameId || null,
        frameSrc: token.frameSrc || '',
        frameName: token.frameName || '',
        statuses: [...(token.statuses || [])]
      });
      state.tokenLibrary.push(entry);
      selectedLibraryId = entry.id;
      saveSoon(); renderLibrary(); renderLibraryEditor();
      setStatus(`${token.name} könyvtárba mentve.`);
      return;
    }
    if (action === 'duplicate') {
      pushHistory('Token duplikálás');
      const copy = { ...token, id: uid(), name: `${token.name || 'Token'} másolat`, x: token.x + 20, y: token.y + 20, statuses: [...(token.statuses || [])], statusDurations: { ...(token.statusDurations || {}) } };
      scene.tokens.push(copy);
      state.selectedTokenId = copy.id;
      saveSoon(); syncUi(); render();
      return;
    }
    if (action === 'initiative') {
      const initVal = prompt(`Iniciativa értéke – ${token.name}:`, '');
      if (initVal === null) return;
      const val = Number(initVal);
      if (!Number.isFinite(val)) { setStatus('Érvénytelen szám.'); return; }
      pushHistory('Iniciativa módosítás');
      const existing = scene.initiative.findIndex(i => i.name === token.name);
      if (existing >= 0) scene.initiative[existing].value = val;
      else scene.initiative.push({ id: uid(), name: token.name || 'Token', value: val });
      saveSoon(); renderInitiative();
      setStatus(`${token.name} hozzáadva az iniciativához (${val}).`);
      return;
    }
    if (action === 'status') {
      openStatusPopup(screenX, screenY, tokenId);
      return;
    }
    if (action === 'center') {
      const rect = el.canvas.getBoundingClientRect();
      const cx = token.x + token.w / 2;
      const cy = token.y + token.h / 2;
      camera.x = rect.width  / 2 - cx * camera.scale;
      camera.y = rect.height / 2 - cy * camera.scale;
      render();
      setStatus(`Kamera középre: ${token.name}`);
      return;
    }
    if (action === 'delete') {
      if (!token) return;
      pushHistory('Token törlés');
      scene.tokens = scene.tokens.filter(t => t.id !== tokenId);
      if (state.selectedTokenId === tokenId) state.selectedTokenId = null;
      saveSoon(); syncUi(); render();
      return;
    }
  }

  // HP popup
  function openHpPopup(screenX, screenY, tokenId, mode) {
    const popup = document.getElementById('hpPopup');
    const label = document.getElementById('hpPopupLabel');
    const input = document.getElementById('hpPopupInput');
    if (!popup) return;
    label.textContent = mode === 'damage' ? '⚔️ Sebzés mértéke' : '💚 Gyógyulás mértéke';
    const tRow = document.getElementById('hpTargetsRow'), tBox = document.getElementById('hpApplyTargets');
    if (tRow && tBox) {
      const many = targetIds.size > 0;
      tRow.classList.toggle('hidden', !many);
      document.getElementById('hpTargetCount').textContent = String(targetIds.size);
      tBox.checked = many && targetIds.has(tokenId);
    }
    input.value = '';
    const sourceList = document.getElementById('hpSourceList');
    if (sourceList) {
      sourceList.innerHTML = '';
      [...new Set(activeScene().tokens.map(t => t.name).filter(Boolean))].forEach(n => { const o = document.createElement('option'); o.value = n; sourceList.appendChild(o); });
    }
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top  = (screenY / uiZoom() - 20) + 'px';
    popup.classList.add('visible');
    input.focus();

    const applyDamage = () => {
      const val = Math.abs(Number(input.value));
      if (!Number.isFinite(val) || val === 0) return;
      const scene = activeScene();
      const token = scene.tokens.find(t => t.id === tokenId);
      if (!token) return;
      pushHistory(mode === 'damage' ? 'Sebzés' : 'Gyógyítás');
      const sourceName = document.getElementById('hpSourceInput')?.value || '';
      const victims = document.getElementById('hpApplyTargets')?.checked
        ? [...new Set([token.id, ...targetIds])].map(id => scene.tokens.find(x => x.id === id)).filter(Boolean)
        : [token];
      victims.forEach(tk => {
        hpSource = sourceName;
        if (mode === 'damage') {
          tk.hp = Math.max(0, (tk.hp ?? 0) - val);
          addHpFloater(tk, val, 'damage');
          setStatus(`${tk.name} sebzést kapott: -${val} HP (${tk.hp}/${tk.maxHp})${victims.length > 1 ? ` · összesen ${victims.length} token` : ''}`);
        } else {
          tk.hp = Math.min(tk.maxHp ?? tk.hp + val, (tk.hp ?? 0) + val);
          addHpFloater(tk, val, 'heal');
          setStatus(`${tk.name} gyógyult: +${val} HP (${tk.hp}/${tk.maxHp})${victims.length > 1 ? ` · összesen ${victims.length} token` : ''}`);
        }
      });      saveSoon(); renderTokens(); renderTokenEditor(); render();
      closeHpPopup();
    };

    document.getElementById('hpDamageBtn').onclick = () => { mode = 'damage'; applyDamage(); };
    document.getElementById('hpHealBtn').onclick   = () => { mode = 'heal';   applyDamage(); };
    document.getElementById('hpPopupCloseBtn').onclick = closeHpPopup;
    input.onkeydown = e => { if (e.key === 'Enter') applyDamage(); if (e.key === 'Escape') closeHpPopup(); };
  }

  function closeHpPopup() {
    const popup = document.getElementById('hpPopup');
    if (popup) popup.classList.remove('visible');
  }

  // Állapot popup
  function openStatusPopup(screenX, screenY, tokenId) {
    const popup = document.getElementById('statusPopup');
    if (!popup) return;
    popup.innerHTML = '';
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top  = (screenY / uiZoom() - 20) + 'px';

    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;

    ensureStatusStore(token);
    STATUS_EFFECTS.forEach(effect => {
      const btn = document.createElement('button');
      btn.className = 'status-btn' + (hasTokenStatus(token, effect.id) ? ' active' : '');
      btn.textContent = effect.emoji;
      btn.title = `${effect.label} · ${hasTokenStatus(token, effect.id) ? durationLabel(token, effect.id) : 'kikapcsolva'}`;
      btn.addEventListener('click', e => {
        e.stopPropagation();
        pushHistory(`Állapot váltás: ${effect.label}`);
        const nowActive = toggleTokenStatus(token, effect.id);
        btn.classList.toggle('active', nowActive);
        saveSoon(); syncUi(); render();
      });
      popup.appendChild(btn);
    });

    popup.classList.add('visible');
    setTimeout(() => document.addEventListener('click', closeStatusPopupOnOutside, { once: true }), 0);
  }

  function closeStatusPopupOnOutside() {
    const popup = document.getElementById('statusPopup');
    if (popup) popup.classList.remove('visible');
    document.removeEventListener('click', closeStatusPopupOnOutside);
  }

