  function canvasMousePos(evt) {
    const rect = el.canvas.getBoundingClientRect();
    return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
  }

  function rulerWorldPoint(w) {
    return { x: w.x, y: w.y };
  }

  function handleRulerClick(w) {
    const point = rulerWorldPoint(w);
    if (!ruler || !Array.isArray(ruler.points) || !ruler.active) {
      ruler = { points: [point], preview: point, active: true };
      setStatus('Mérés indult. Kattintással rakj új töréspontot, jobb klikk/Enter lezár, Esc töröl.');
      return;
    }
    const last = ruler.points[ruler.points.length - 1];
    if (!last || Math.hypot(last.x - point.x, last.y - point.y) > 3 / Math.max(0.35, camera.scale || 1)) {
      ruler.points.push(point);
      ruler.preview = point;
      const totalPx = ruler.points.slice(1).reduce((sum, p, i) => {
        const prev = ruler.points[i];
        return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
      }, 0);
      setStatus(`Mérés: ${formatDistance(activeScene(), ruler.points.slice(1).reduce((sum, p, i) => sum + gridDistanceCells(activeScene(), ruler.points[i].x, ruler.points[i].y, p.x, p.y), 0))} eddig.`);
    }
  }

  function finalizeRuler() {
    if (!ruler || !Array.isArray(ruler.points)) return;
    if (ruler.points.length < 2) {
      ruler = null;
      setStatus('Mérés törölve.');
      render();
      return;
    }
    ruler.active = false;
    ruler.preview = null;
    setStatus('Mérés lezárva. Esc törli, vagy Mérés eszközzel új mérés indítható.');
    render();
  }


  function onMouseDown(evt) {
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    mouse = { x: pos.x, y: pos.y, worldX: w.x, worldY: w.y };

    if (evt.button === 1 || spaceDown) {
      drag = { kind: 'pan', startX: pos.x, startY: pos.y, camX: camera.x, camY: camera.y };
      return;
    }

    if (uiState.playerView) {
      if (uiState.playerViewWindow) return;
      drag = { kind: 'pan', startX: pos.x, startY: pos.y, camX: camera.x, camY: camera.y };
      return;
    }

    const plug = toolPlugins.get(state.tool);
    if (plug) {
      const handled = plug.down ? plug.down(w, evt, pos) : true;
      if (handled !== false) { drag = { kind: 'plugin', plug }; render(); return; }
    }

    if (state.tool === 'ruler') {
      handleRulerClick(w);
      render();
      return;
    }

    if (state.tool === 'draw') {
      if (state.role !== 'gm') { setStatus('Rajzolni csak GM módban lehet.'); return; }
      pushHistory('Rajzolás');
      const stroke = { id: uid(), color: currentDrawColor(), size: currentDrawSize(), points: [{ x: w.x, y: w.y }] };
      if (state.role === 'gm' && uiState.activeLayer === 'gm') stroke.gm = true;   // GM-rétegen rajzolva: csak a GM látja
      activeScene().drawings.push(stroke); drag = { kind: 'draw', strokeId: stroke.id }; render(); return;
    }
    if (state.tool === 'draw-erase') {
      if (state.role !== 'gm') { setStatus('Rajzot csak GM módban törölhetsz.'); return; }
      pushHistory('Rajz törlése'); eraseDrawingAt(w.x, w.y); drag = { kind: 'draw-erase' }; render(); return;
    }

    if (state.tool.startsWith('tpl-')) {
      templateShape = { kind: state.tool, x1: w.x, y1: w.y, x2: w.x, y2: w.y };
      drag = { kind: 'template' };
      render();
      return;
    }

    if (state.tool === 'wall' || state.tool === 'door') {
      if (state.role !== 'gm') { setStatus('Falat csak GM módban rajzolhatsz.'); return; }
      const s = evt.altKey ? { x: w.x, y: w.y } : snapPoint(w.x, w.y);
      drag = { kind: 'wall-draw', wallKind: state.tool, x1: s.x, y1: s.y, x2: s.x, y2: s.y };
      render();
      return;
    }
    if (state.tool === 'wall-erase') {
      if (state.role !== 'gm') { setStatus('Falat csak GM módban törölhetsz.'); return; }
      const hit = nearestWall(w.x, w.y);
      if (hit) {
        pushHistory('Fal törlése');
        activeScene().walls = activeScene().walls.filter(x => x.id !== hit.id);
        saveSoon();
      }
      render();
      return;
    }

    if (state.tool === 'fog') {
      if (state.role !== 'gm') {
        setStatus('Ködöt csak GM módban szerkeszthetsz.');
        return;
      }
      pushHistory('Köd rajzolás');
      addFogAt(w.x, w.y);
      drag = { kind: 'fog' };
      render();
      return;
    }

    if (state.tool === 'fog-erase') {
      if (state.role !== 'gm') {
        setStatus('Ködöt csak GM módban szerkeszthetsz.');
        return;
      }
      pushHistory('Köd radírozás');
      eraseFogAt(w.x, w.y);
      drag = { kind: 'fog-erase' };
      render();
      return;
    }

    const token = hitToken(w.x, w.y);
    if (!token && evt.altKey) {
      sendPing(w.x, w.y);
      return;
    }
    if (!token && state.role === 'gm') {
      const door = nearestWall(w.x, w.y, true);
      if (door) {
        if (door.kind === 'locked') {
          pushHistory('Ajtó feloldása'); door.kind = 'door'; door.open = false;
          setStatus('Az ajtó feloldva. Kattints újra a kinyitáshoz.');
        } else if (door.kind === 'secret') {
          pushHistory('Titkos ajtó felfedése'); door.kind = 'door'; door.open = false;
          setStatus('A titkos ajtó felfedve (mostantól sima ajtó).');
        } else if (evt.ctrlKey && !door.open) {
          pushHistory('Ajtó zárolása'); door.kind = 'locked';
          setStatus('Az ajtó bezárva (zárolt).');
        } else {
          pushHistory(door.open ? 'Ajtó zárása' : 'Ajtó nyitása');
          door.open = !door.open;
          setStatus(door.open ? 'Ajtó kinyitva.' : 'Ajtó becsukva.');
        }
        saveSoon(); render();
        return;
      }
    }
    if (token) {
      // Shift-kattintás hozzáad/kivesz; sima kattintás egyetlen tokenre vált.
      if (evt.shiftKey) {
        if (multiSelectedTokenIds.has(token.id)) multiSelectedTokenIds.delete(token.id);
        else multiSelectedTokenIds.add(token.id);
      } else if (!multiSelectedTokenIds.has(token.id)) {
        multiSelectedTokenIds.clear();
        multiSelectedTokenIds.add(token.id);
      }
      state.selectedTokenId = token.id;
      if (token.characterId) state.selectedCharacterId = token.characterId;
      const movingTokens = activeScene().tokens.filter(t => multiSelectedTokenIds.has(t.id) && t.locked !== true);
      if (token.locked === true) setStatus(`${token.name || 'Token'} zárolva van. Jobb klikk → 🔓 oldás.`);
      if (movingTokens.length) {
        pushHistory(movingTokens.length > 1 ? 'Több token mozgatás' : 'Token mozgatás');
        drag = { kind: 'multi-token', anchorId: token.id, offsetX: w.x - token.x, offsetY: w.y - token.y,
          start: movingTokens.map(t => ({ id:t.id, x:t.x, y:t.y })) };
      }
      syncUi(); render();
    } else if (evt.shiftKey) {
      // Shift + üres terület húzása: kijelölő téglalap.
      drag = { kind:'marquee', startWorldX:w.x, startWorldY:w.y, currentWorldX:w.x, currentWorldY:w.y, additive:true };
      render();
    } else {
      multiSelectedTokenIds.clear();
      state.selectedTokenId = null;
      syncUi(); render();
    }
  }

  function onCanvasDoubleClick(evt) {
    if (uiState.playerView) return;
    { const pl = toolPlugins.get(state.tool); if (pl?.dblclick) { const pp = canvasMousePos(evt); if (pl.dblclick(screenToWorld(pp.x, pp.y), evt) !== false) { render(); return; } } }
    if (state.tool === 'ruler') {
      finalizeRuler();
      return;
    }
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    const token = hitToken(w.x, w.y);
    if (!token) {
      if (state.tool === 'select') sendPing(w.x, w.y);
      return;
    }
    state.selectedTokenId = token.id;
    if (token.characterId) state.selectedCharacterId = token.characterId;
    syncUi();
    updateSideSheetViewer(token, false);
    openLargeSheetViewer(token);
    setStatus('Token karakterlap megnyitva nagy ablakban.');
    render();
  }

  function onMouseMove(evt) {
    const pos = canvasMousePos(evt);
    const w = screenToWorld(pos.x, pos.y);
    mouse = { x: pos.x, y: pos.y, worldX: w.x, worldY: w.y };
    if (uiState.sharePointer && !uiState.playerViewWindow) sendPointer(w.x, w.y);
    const hoverPlug = toolPlugins.get(state.tool);
    if (hoverPlug?.hover && !drag) { hoverPlug.hover(w, evt, pos); render(); }

    if (state.tool === 'ruler' && ruler?.active && Array.isArray(ruler.points)) {
      ruler.preview = rulerWorldPoint(w);
      render();
      return;
    }

    if (!drag) return;

    if (drag.kind === 'plugin') { drag.plug.move?.(w, evt, pos); render(); return; }

    if (drag.kind === 'pan') {
      camera.x = drag.camX + (pos.x - drag.startX);
      camera.y = drag.camY + (pos.y - drag.startY);
      render();
      schedulePlayerViewCameraSync();
      return;
    }

    if (drag.kind === 'template' && templateShape) {
      templateShape.x2 = w.x; templateShape.y2 = w.y;
      render(); return;
    }
    if (drag.kind === 'wall-draw') {
      const s = evt.altKey ? { x: w.x, y: w.y } : snapPoint(w.x, w.y);
      drag.x2 = s.x; drag.y2 = s.y;
      render(); return;
    }

    if (drag.kind === 'multi-token') {
      const anchor = activeScene().tokens.find(t => t.id === drag.anchorId);
      if (!anchor) return;
      const target = snapPoint(w.x - drag.offsetX, w.y - drag.offsetY, anchor);
      const originalAnchor = drag.start.find(t => t.id === drag.anchorId);
      const dx = target.x - originalAnchor.x, dy = target.y - originalAnchor.y;
      drag.start.forEach(start => {
        const token = activeScene().tokens.find(t => t.id === start.id);
        if (!token) return;
        const p = snapPoint(start.x + dx, start.y + dy, token);
        if (!(evt.altKey && state.role === 'gm') && movementBlocked(activeScene(), token, p.x, p.y)) return;
        token.x = p.x; token.y = p.y;
      });
      if (tokenMoveHooks.length) { const info = { drag, dx, dy, tokens: drag.start.map(st => activeScene().tokens.find(tk => tk.id === st.id)).filter(Boolean) }; tokenMoveHooks.forEach(h => safeStep(h.name || 'token-mozgás', h.fn, info)); }
      render(); saveSoon(); return;
    }

    if (drag.kind === 'marquee') {
      drag.currentWorldX = w.x; drag.currentWorldY = w.y;
      render(); return;
    }

    if (drag.kind === 'ruler' && ruler) {
      ruler.x2 = w.x;
      ruler.y2 = w.y;
      render();
      return;
    }

    if (drag.kind === 'draw') {
      const stroke = activeScene().drawings.find(d => d.id === drag.strokeId);
      const last = stroke?.points?.at(-1);
      if (stroke && (!last || Math.hypot(last.x - w.x, last.y - w.y) > 1.5 / camera.scale)) stroke.points.push({ x:w.x, y:w.y });
      render(); saveSoon(); return;
    }
    if (drag.kind === 'draw-erase') { eraseDrawingAt(w.x, w.y); render(); saveSoon(); return; }

    if (drag.kind === 'fog') {
      addFogAt(w.x, w.y);
      render();
      saveSoon();
    }

    if (drag.kind === 'fog-erase') {
      eraseFogAt(w.x, w.y);
      render();
      saveSoon();
    }
  }

  function onMouseUp() {
    if (drag?.kind === 'plugin') { const pl = drag.plug; drag = null; pl.up?.(); saveSoon(); render(); return; }
    if (drag?.kind === 'wall-draw') {
      if (Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1) > 6) {
        pushHistory(drag.wallKind === 'door' ? 'Ajtó rajzolás' : 'Fal rajzolás');
        activeScene().walls.push({ id: uid(), x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, kind: pickWallKind(drag.wallKind), open: false });
      }
    }    if (drag?.kind === 'marquee') {
      const x1=Math.min(drag.startWorldX,drag.currentWorldX), x2=Math.max(drag.startWorldX,drag.currentWorldX);
      const y1=Math.min(drag.startWorldY,drag.currentWorldY), y2=Math.max(drag.startWorldY,drag.currentWorldY);
      selectableTokens(activeScene()).forEach(t => {
        const cx=t.x+t.w/2, cy=t.y+t.h/2;
        if (cx>=x1 && cx<=x2 && cy>=y1 && cy<=y2) multiSelectedTokenIds.add(t.id);
      });
      const last=[...multiSelectedTokenIds].at(-1);
      if(last) state.selectedTokenId=last;
      syncUi();
    }
    if (drag?.kind === 'multi-token' && tokenDropHooks.length) {
      const dropInfo = { tokens: drag.start.map(st => activeScene().tokens.find(tk => tk.id === st.id)).filter(Boolean), start: drag.start };
      tokenDropHooks.forEach(h => safeStep(h.name || 'token-elengedés', h.fn, dropInfo));
    }
    // Sablon letéve: a varázslat-effekt modul (spellfx.js) lejátszhatja rajta az animációt
    if (drag?.kind === 'template' && templateShape && Math.hypot(templateShape.x2 - templateShape.x1, templateShape.y2 - templateShape.y1) >= 8) {
      const sc = activeScene();
      document.dispatchEvent(new CustomEvent('feli:template-placed', { detail: {
        shape: { ...templateShape }, grid: sc.gridSize || 70, hitIds: templateHitTokens(sc, templateShape).map(tk => tk.id)
      } }));
    }
    const wasPan = drag?.kind === 'pan';
    drag = null;
    if (wasPan) publishPlayerViewCamera(true);
    saveSoon(); render();
  }

  function addFogAt(x, y) {
    const scene = activeScene();
    const r = getFogRadius();
    const last = scene.fog[scene.fog.length - 1];
    if (last && !last.e && !last.t && Math.hypot(last.x - x, last.y - y) < r * 0.32) return;
    scene.fog.push({ x, y, r });
    if (scene.fog.length > 6000) scene.fog = scene.fog.slice(-6000);
  }

  // Radír: a teljesen belefedett korábbi ecset-lenyomatokat töröljük, a többit puha felfedő lenyomat takarja el.
  function eraseFogAt(x, y) {
    const scene = activeScene();
    const eraseR = getFogRadius();
    scene.fog = scene.fog.filter(f => f.t || f.e || Math.hypot(f.x - x, f.y - y) + f.r > eraseR * 0.92);
    const hitsSomething = scene.fog.some(f => f.t || f.e || Math.hypot(f.x - x, f.y - y) < f.r + eraseR);
    if (!hitsSomething) return;
    const last = scene.fog[scene.fog.length - 1];
    if (last && last.e && !last.t && Math.hypot(last.x - x, last.y - y) < eraseR * 0.32) return;
    scene.fog.push({ x, y, r: eraseR, e: 1 });
    if (scene.fog.length > 6000) scene.fog = scene.fog.slice(-6000);
  }

  function getFogRadius() {
    const scene = activeScene();
    const sliderVal = el.fogSizeInput ? Number(el.fogSizeInput.value) : 45;
    return Math.max(20, sliderVal);
  }

  function onWheel(evt) {
    evt.preventDefault();
    if (uiState?.playerViewWindow) return;
    const pos = canvasMousePos(evt);
    const before = screenToWorld(pos.x, pos.y);
    const factor = evt.deltaY < 0 ? 1.1 : 0.9;
    camera.scale = Math.max(0.15, Math.min(4, camera.scale * factor));
    const after = screenToWorld(pos.x, pos.y);
    camera.x += (after.x - before.x) * camera.scale;
    camera.y += (after.y - before.y) * camera.scale;
    setStatus(`Zoom: ${Math.round(camera.scale * 100)}%`);
    render();
    publishPlayerViewCamera(true);
  }

