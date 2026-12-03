  // ── Token keret könyvtár ───────────────────────────────────────
  function createTokenFrame(src, name = '') {
    if (!src) return;
    pushHistory('Token keret hozzáadás');
    const frame = normalizeTokenFrame({ id: uid(), name: name || `Keret ${state.tokenFrameLibrary.length + 1}`, src, createdAt: Date.now() }, state.tokenFrameLibrary.length);
    state.tokenFrameLibrary.push(frame);
    saveSoon();
    renderFrameLibrary();
    setStatus(`Keret feltöltve: ${frame.name}`);
  }

  function frameById(frameId) {
    return state.tokenFrameLibrary.find(frame => frame.id === frameId) || null;
  }

  function applyFrameToToken(tokenId, frameId) {
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;
    pushHistory('Token keret módosítás');
    const frame = frameById(frameId);
    if (!frame) {
      token.frameId = null;
      token.frameSrc = '';
      token.frameName = '';
      setStatus(`${token.name || 'Token'} kerete levéve.`);
    } else {
      token.frameId = frame.id;
      token.frameSrc = frame.src || '';
      token.frameName = frame.name || 'Keret';
      setStatus(`${token.name || 'Token'} kerete: ${token.frameName}.`);
    }
    saveSoon();
    syncUi();
    render();
  }

  function deleteTokenFrame(frameId) {
    const frame = frameById(frameId);
    if (!frame) return;
    if (!confirm(`Törlöd ezt a token keretet?\n${frame.name}`)) return;
    pushHistory('Token keret törlés');
    state.tokenFrameLibrary = state.tokenFrameLibrary.filter(item => item.id !== frameId);
    state.scenes.forEach(scene => {
      (scene.tokens || []).forEach(token => {
        if (token.frameId === frameId) {
          token.frameId = null;
          token.frameSrc = '';
          token.frameName = '';
        }
      });
    });
    state.tokenLibrary.forEach(entry => {
      if (entry.frameId === frameId) {
        entry.frameId = null;
        entry.frameSrc = '';
        entry.frameName = '';
      }
    });
    saveSoon();
    renderFrameLibrary();
    renderLibrary();
    render();
    setStatus(`Keret törölve: ${frame.name}`);
  }

  function renderFrameLibrary() {
    if (!el.frameLibraryList) return;
    el.frameLibraryList.innerHTML = '';
    if (!state.tokenFrameLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Nincs még keret. Tölts fel egy átlátszó PNG-t.';
      el.frameLibraryList.appendChild(empty);
      return;
    }
    const token = selectedToken();
    state.tokenFrameLibrary.forEach(frame => {
      const item = document.createElement('div');
      item.className = 'frame-item' + (token?.frameId === frame.id ? ' active' : '');

      const thumb = document.createElement('div');
      thumb.className = 'library-thumb frame-thumb';
      if (frame.src) {
        const img = document.createElement('img');
        img.src = frame.src;
        img.alt = frame.name;
        thumb.appendChild(img);
      } else {
        thumb.textContent = '□';
      }

      const info = document.createElement('div');
      info.className = 'library-info';
      const nameEl = document.createElement('strong');
      nameEl.textContent = frame.name || 'Keret';
      const meta = document.createElement('div');
      meta.className = 'token-meta';
      meta.textContent = token ? (token.frameId === frame.id ? 'Kijelölt tokenen aktív' : 'Kattintás: kijelölt tokenre rakás') : 'Quick menüből is választható';
      info.appendChild(nameEl);
      info.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'asset-actions';
      const applyBtn = document.createElement('button');
      applyBtn.className = 'ghost';
      applyBtn.textContent = '🖼';
      applyBtn.title = 'Keret rá a kijelölt tokenre';
      applyBtn.disabled = !token;
      applyBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (token) applyFrameToToken(token.id, frame.id);
      });
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'danger ghost';
      deleteBtn.textContent = '×';
      deleteBtn.title = 'Keret törlése';
      deleteBtn.addEventListener('click', e => {
        e.stopPropagation();
        deleteTokenFrame(frame.id);
      });
      actions.appendChild(applyBtn);
      actions.appendChild(deleteBtn);

      item.appendChild(thumb);
      item.appendChild(info);
      item.appendChild(actions);
      item.addEventListener('click', () => {
        const current = selectedToken();
        if (current) applyFrameToToken(current.id, frame.id);
        else setStatus('Jelölj ki egy tokent, vagy jobb klikk → Keret.');
      });
      el.frameLibraryList.appendChild(item);
    });
  }

  function openFramePopup(screenX, screenY, tokenId) {
    const popup = document.getElementById('framePopup');
    if (!popup) return;
    const scene = activeScene();
    const token = scene.tokens.find(t => t.id === tokenId);
    if (!token) return;
    popup.innerHTML = '';
    popup.style.left = (screenX / uiZoom() + 16) + 'px';
    popup.style.top = (screenY / uiZoom() - 20) + 'px';

    const title = document.createElement('div');
    title.className = 'frame-popup-title';
    title.textContent = '🖼 Token keret';
    popup.appendChild(title);

    const clearBtn = document.createElement('button');
    clearBtn.className = 'ghost frame-choice' + (!token.frameSrc ? ' active' : '');
    clearBtn.textContent = 'Keret nélkül';
    clearBtn.addEventListener('click', e => {
      e.stopPropagation();
      applyFrameToToken(tokenId, null);
      closeFramePopup();
    });
    popup.appendChild(clearBtn);

    if (!state.tokenFrameLibrary.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Még nincs keret feltöltve a bal oldali könyvtárban.';
      popup.appendChild(empty);
    } else {
      state.tokenFrameLibrary.forEach(frame => {
        const btn = document.createElement('button');
        btn.className = 'frame-choice' + (token.frameId === frame.id ? ' active' : '');
        btn.innerHTML = `<span class="frame-choice-thumb"></span><span></span>`;
        const thumb = btn.querySelector('.frame-choice-thumb');
        if (frame.src) {
          const img = document.createElement('img');
          img.src = frame.src;
          img.alt = '';
          thumb.appendChild(img);
        } else {
          thumb.textContent = '□';
        }
        btn.querySelector('span:last-child').textContent = frame.name || 'Keret';
        btn.addEventListener('click', e => {
          e.stopPropagation();
          applyFrameToToken(tokenId, frame.id);
          closeFramePopup();
        });
        popup.appendChild(btn);
      });
    }

    popup.classList.add('visible');
    setTimeout(() => document.addEventListener('click', closeFramePopupOnOutside, { once: true }), 0);
  }

  function closeFramePopupOnOutside() {
    closeFramePopup();
  }

  function closeFramePopup() {
    const popup = document.getElementById('framePopup');
    if (popup) popup.classList.remove('visible');
    document.removeEventListener('click', closeFramePopupOnOutside);
  }


