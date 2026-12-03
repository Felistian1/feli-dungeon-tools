'use strict';
// Token-könyvtár: mappák, címkék, keresés és CR a bejegyzésekhez.
(() => {
  const A = window.FeliVTT && window.FeliVTT.api;
  if (!A) return;
  const $ = id => document.getElementById(id);
  const entry = () => A.selectedLibraryEntry();

  function folders() { return [...new Set(A.getState().tokenLibrary.map(e => e.folder).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu')); }

  function refreshFilter() {
    const sel = $('libraryFolderFilter'); if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="">Minden mappa</option><option value="__none">(mappa nélkül)</option>' + folders().map(f => `<option value="${f.replace(/"/g, '&quot;')}">📁 ${f.replace(/</g, '&lt;')}</option>`).join('');
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    const dl = $('libFolderList'); if (dl) dl.innerHTML = folders().map(f => `<option value="${f.replace(/"/g, '&quot;')}"></option>`).join('');
  }

  function syncEditor() {
    const e = entry();
    if ($('libFolder')) $('libFolder').value = e?.folder || '';
    if ($('libTags')) $('libTags').value = (e?.tags || []).join(', ');
    if ($('libCr')) $('libCr').value = e?.cr || '';
  }

  const touch = () => { A.save(); A.renderLibrary(); refreshFilter(); };
  $('libFolder')?.addEventListener('input', ev => { const e = entry(); if (!e) return; e.folder = ev.target.value.trim().slice(0, 40); touch(); });
  $('libTags')?.addEventListener('input', ev => { const e = entry(); if (!e) return; e.tags = ev.target.value.split(',').map(s => s.trim().slice(0, 24)).filter(Boolean).slice(0, 12); touch(); });
  $('libCr')?.addEventListener('change', ev => { const e = entry(); if (!e) return; A.pushHistory('Könyvtár CR'); e.cr = ev.target.value; A.save(); });
  $('librarySearch')?.addEventListener('input', () => A.renderLibrary());
  $('libraryFolderFilter')?.addEventListener('change', () => A.renderLibrary());

  document.addEventListener('feli:sync', () => { refreshFilter(); syncEditor(); });
  // a könyvtár-elem kiválasztásakor a lista újrarajzolódik: ilyenkor a szerkesztő mezőit is frissítjük
  $('libraryList')?.addEventListener('click', () => setTimeout(syncEditor, 0));
  refreshFilter(); syncEditor();
})();
