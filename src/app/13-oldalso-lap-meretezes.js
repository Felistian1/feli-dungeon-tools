  function resetSideSheetToActualSize() {
    sideSheet.scale = 1;
    sideSheet.x = 0;
    sideSheet.y = 0;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

  function updateSideSheetTransform() {
    if (!el.sideSheetImage) return;
    el.sideSheetImage.style.transform = `translate(calc(-50% + ${sideSheet.x}px), calc(-50% + ${sideSheet.y}px)) scale(${sideSheet.scale})`;
  }

  function updateSideSheetZoomLabel() {
    if (el.sideSheetZoomResetBtn) {
      el.sideSheetZoomResetBtn.textContent = `${Math.round((sideSheet.scale || 1) * 100)}%`;
      el.sideSheetZoomResetBtn.title = 'Vissza 100%-ra';
    }
  }

  function zoomSideSheet(multiplier, anchorClientX = null, anchorClientY = null) {
    if (!sideSheet.src) return;

    const oldScale = sideSheet.scale || 1;
    const newScale = Math.max(0.05, Math.min(10, oldScale * multiplier));

    if (anchorClientX !== null && anchorClientY !== null && el.sideSheetViewport) {
      const rect = el.sideSheetViewport.getBoundingClientRect();
      const dx = anchorClientX - rect.left - rect.width / 2 - sideSheet.x;
      const dy = anchorClientY - rect.top - rect.height / 2 - sideSheet.y;
      const ratio = newScale / oldScale;
      sideSheet.x -= dx * (ratio - 1);
      sideSheet.y -= dy * (ratio - 1);
    }

    sideSheet.scale = newScale;
    updateSideSheetTransform();
    updateSideSheetZoomLabel();
  }

  function openLargeSheetViewer(token = selectedToken()) {
    const data = getTokenSheetData(token);
    if (!data) {
      setStatus('Ehhez a tokenhez nincs megnyitható PNG/JPG karakterlap.');
      return;
    }

    largeSheet.open = true;
    largeSheet.src = data.src;
    largeSheet.tokenId = token ? token.id : null;
    largeSheet.scale = 1;
    largeSheet.x = 0;
    largeSheet.y = 0;
    largeSheet.dragging = false;

    el.largeSheetTitle.textContent = data.name || 'Token karakterlap';
    el.largeSheetImage.src = data.src;
    el.largeSheetWindow.classList.remove('hidden');
    el.largeSheetWindow.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(fitLargeSheetToViewport);
  }

  function closeLargeSheetViewer(evt) {
    if (evt) {
      evt.preventDefault();
      evt.stopPropagation();
    }
    largeSheet.open = false;
    largeSheet.dragging = false;
    el.largeSheetWindow.classList.add('hidden');
    el.largeSheetWindow.setAttribute('aria-hidden', 'true');
    el.largeSheetViewport.classList.remove('dragging');
  }

  function fitLargeSheetToViewport() {
    if (!el.largeSheetImage || !el.largeSheetViewport) return;
    const img = el.largeSheetImage;
    const rect = el.largeSheetViewport.getBoundingClientRect();

    if (img.naturalWidth && img.naturalHeight && rect.width && rect.height) {
      largeSheet.fitScale = Math.min(rect.width / img.naturalWidth, rect.height / img.naturalHeight, 1);
      largeSheet.scale = largeSheet.fitScale;
    } else {
      largeSheet.fitScale = 1;
      largeSheet.scale = 1;
    }

    largeSheet.x = 0;
    largeSheet.y = 0;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function resetLargeSheetToActualSize() {
    largeSheet.scale = 1;
    largeSheet.x = 0;
    largeSheet.y = 0;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function updateLargeSheetTransform() {
    if (!el.largeSheetImage) return;
    el.largeSheetImage.style.transform = `translate(calc(-50% + ${largeSheet.x}px), calc(-50% + ${largeSheet.y}px)) scale(${largeSheet.scale})`;
  }

  function updateLargeSheetZoomLabel() {
    if (el.largeSheetZoomResetBtn) {
      el.largeSheetZoomResetBtn.textContent = `${Math.round((largeSheet.scale || 1) * 100)}%`;
      el.largeSheetZoomResetBtn.title = 'Vissza 100%-ra';
    }
  }

  function zoomLargeSheet(multiplier, anchorClientX = null, anchorClientY = null) {
    if (!largeSheet.open || !largeSheet.src) return;

    const oldScale = largeSheet.scale || 1;
    const newScale = Math.max(0.05, Math.min(12, oldScale * multiplier));

    if (anchorClientX !== null && anchorClientY !== null && el.largeSheetViewport) {
      const rect = el.largeSheetViewport.getBoundingClientRect();
      const dx = anchorClientX - rect.left - rect.width / 2 - largeSheet.x;
      const dy = anchorClientY - rect.top - rect.height / 2 - largeSheet.y;
      const ratio = newScale / oldScale;
      largeSheet.x -= dx * (ratio - 1);
      largeSheet.y -= dy * (ratio - 1);
    }

    largeSheet.scale = newScale;
    updateLargeSheetTransform();
    updateLargeSheetZoomLabel();
  }

  function fillTokenCharacterSelect(currentId) {
    el.tokCharacter.innerHTML = '';
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Nincs hozzárendelve';
    el.tokCharacter.appendChild(empty);
    state.characters.forEach(character => {
      const option = document.createElement('option');
      option.value = character.id;
      option.textContent = character.name || 'Névtelen karakter';
      el.tokCharacter.appendChild(option);
    });
    el.tokCharacter.value = currentId || '';
  }

