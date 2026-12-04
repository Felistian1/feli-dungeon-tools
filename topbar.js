'use strict';
// Fejléc rendezése: a ritkán használt gombok egy ☰ Menü ablakba kerülnek.
// A gombok DOM-csomópontjai változatlanok maradnak, így az app.js eseménykezelői tovább működnek.
(() => {
  const actions = document.querySelector('.top-actions');
  if (!actions || document.getElementById('menuPicker')) return;
  const $ = id => document.getElementById(id);

  const wrap = document.createElement('span');
  wrap.id = 'menuPicker';
  wrap.className = 'menu-picker';
  const toggle = document.createElement('button');
  toggle.type = 'button'; toggle.className = 'ghost'; toggle.textContent = '☰ Menü'; toggle.title = 'További műveletek';
  const pop = document.createElement('div');
  pop.className = 'theme-popover menu-popover';

  const groups = [
    ['Játék', [$('hubBtn'), $('changeSystemBtn')]],
    ['Eszközök', [$('openWikiBtn'), $('openNpcBtn'), $('openGalleryBtn'), $('openSheetsBtn'), $('openTokenBtn'), $('openPlannerBtn'), $('openMusicBtn'), $('openScrollBtn'), $('openTablesBtn'), $('openPlanBtn'), $('openCityBtn'), $('openWorldBtn'), $('openAtlasBtn'), $('openBooksBtn'), $('openHelpBtn')]],
    ['Mentés és csere', [$('exportBtn'), $('exportPlayerBtn'), $('backupBtn'), $('importInput')?.closest('label')]],
    ['Veszélyes', [$('resetBtn')]]
  ];
  groups.forEach(([title, nodes]) => {
    const items = nodes.filter(Boolean);
    if (!items.length) return;
    const h = document.createElement('h3');
    h.textContent = title;
    pop.appendChild(h);
    items.forEach(n => { n.removeAttribute('style'); pop.appendChild(n); });
  });

  wrap.append(toggle, pop);
  actions.appendChild(wrap);

  toggle.addEventListener('click', e => { e.stopPropagation(); document.querySelectorAll('.theme-popover.open').forEach(p => { if (p !== pop) p.classList.remove('open'); }); pop.classList.toggle('open'); if (pop.classList.contains('open') && window.FeliPlacePopover) window.FeliPlacePopover(pop, wrap); });
  pop.addEventListener('click', e => { if (e.target.closest('button, .buttonlike')) setTimeout(() => pop.classList.remove('open'), 0); });
  document.addEventListener('click', e => { if (!wrap.contains(e.target)) pop.classList.remove('open'); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') pop.classList.remove('open'); });

  // Sorrend: Dungeon Szerkesztő, ⌨, 🎨, ☰ mindig a sor végén
  ['openRelMapBtn', 'openDungeonEditorBtn', 'shortcutsBtn', 'themePicker'].forEach(id => { const n = $(id); if (n) actions.appendChild(n); });
  actions.appendChild(wrap);
})();
