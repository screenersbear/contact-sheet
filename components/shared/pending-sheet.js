// The list (round 2, list/, DESIGN.md 9.10): the list button in every band
// and on the shelf, and the sheet it opens: PENDING with its count, Add your
// own, YOURS, then a header per notebook. What's in it: shared/data/pending.js.
// Each place says where it is and how to open a row of its own (setup); a
// row of another notebook opens that notebook at it. The buttons count again
// whenever what's pending may have changed. Looks: styles/shared/pending.css.
// window.DFList.
(function () {
  'use strict';
  const P = window.DFPending;
  if (!P) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const line = (d, size, w = 2) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const TICK = (size, w = 2) => line('<polyline points="5 12.5 10 17.5 19 7"/>', size, w);
  const CLOSE = line('<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>', 18);
  const PLUS = line('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>', 18);
  const CHEVRON = line('<polyline points="9 5 16 12 9 19"/>', 16);
  // Each notebook's chip: its mark in its colours (as on the hand-off slips).
  const CHIPS = {
    ref: '<g transform="translate(12 12) rotate(45) translate(-6 -6)"><rect width="6" height="6" fill="#FFAFAB"/><rect x="6" width="6" height="6" fill="#FFFFFF"/><rect y="6" width="6" height="6" fill="#FFFFFF"/><rect x="6" y="6" width="6" height="6" fill="#FFAFAB"/></g>',
    'the-eye': '<circle cx="12" cy="12" r="6.5" fill="none" stroke="#313D45" stroke-width="3"/>',
    'contact-sheet': '<rect x="5" y="6" width="3.6" height="12" fill="#E2E600"/><rect x="10.2" y="8.4" width="3.6" height="9.6" fill="#FFFFFF"/><rect x="15.4" y="10.3" width="3.6" height="7.7" fill="#E2E600"/>',
    rounds: '<path d="M4 18 A8 8 0 0 1 20 18" fill="none" stroke="#313D45" stroke-width="2.2"/><circle cx="5.2" cy="13.4" r="2.3" fill="#FFD100"/><circle cx="12" cy="10" r="1.8" fill="#FFFFFF"/><circle cx="18.8" cy="13.4" r="1.4" fill="#FFD100"/>',
  };
  const chip = (app) => `<span class="pl-chip pl-chip-${app}" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24">${CHIPS[app]}</svg></span>`;
  // Nothing pending: a ring with a quarter of mango.
  const EMPTY_MARK = '<svg viewBox="0 0 24 24" width="72" height="72" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#313D45" stroke-width="3"/><path d="M12 12 L12 1.5 A10.5 10.5 0 0 1 22.5 12 Z" fill="#FFD100"/></svg>';

  // Where this page is: a notebook's id or 'shelf'; whether it's in the suite
  // (the shelf always is); how to open a row of its own, and (the shelf) of
  // any notebook.
  let here = null, suite = false, openHere = null, openOther = null;
  let groups = [], count = null, asking = null, sheet = null, opener = null;
  const yoursKey = () => P.yoursKey(here, suite);

  // ---------- The buttons ----------
  // In a band: a ring with a tick, or a disc with the count. On the shelf:
  // the tick alone, or a small ink disc.
  function inner(shelf) {
    if (!count) return shelf ? TICK(18) : `<span>${TICK(18)}</span>`;
    return `<span class="pl-n">${count}</span>`;
  }
  function paint(b) {
    const shelf = b.classList.contains('shelf-pending');
    b.classList.toggle('has-n', !!count);
    b.setAttribute('aria-label', P.countWords(count || 0));
    b.innerHTML = inner(shelf);
  }
  const buttonHtml = ({ shelf = false } = {}) => `<button type="button" class="${shelf ? 'shelf-pending' : 'ring-btn pending-btn'}${count ? ' has-n' : ''}" data-pending aria-label="${P.countWords(count || 0)}">${inner(shelf)}</button>`;
  const paintAll = () => document.querySelectorAll('[data-pending]').forEach(paint);

  // Counted again when something may have changed; one count at a time,
  // and one more if asked while counting.
  let running = false, again = false;
  async function refresh() {
    if (!here) return;
    if (running) { again = true; return; }
    running = true;
    try {
      do {
        again = false;
        const r = await P.gather({ here, suite });
        groups = r.groups; count = r.count;
        paintAll();
        if (sheet) drawGroups();
      } while (again);
    } catch (e) { /* the buttons keep what they showed */ } finally { running = false; }
  }

  // ---------- The sheet ----------
  const rowsHtml = (g, gi) => g.rows.map((r, ri) => (r.kind === 'yours' ? yoursHtml(r) : `
    <button type="button" class="pl-row" data-open="${gi}.${ri}"><span class="pl-text"><span class="pl-title">${esc(r.title)}</span>${r.line ? `<span class="pl-line${r.overdue ? ' pl-late' : ''}">${esc(r.line)}</span>` : ''}</span><span class="pl-chev">${CHEVRON}</span></button>`)).join('');
  function yoursHtml(r) {
    const on = asking === r.id;
    const box = `<button type="button" class="pl-box${on ? ' on' : ''}" data-tick="${esc(r.id)}" aria-pressed="${on}" aria-label="Done: ${esc(r.title)}"><span>${on ? TICK(16, 3) : ''}</span></button>`;
    const row = `<div class="pl-mine">${box}<span class="pl-title">${esc(r.title)}</span></div>`;
    if (!on) return `<div class="pl-yours">${row}</div>`;
    return `<div class="pl-yours asking">${row}<div class="pl-ask"><span>Done with this one?</span><button type="button" class="pl-done" data-done="${esc(r.id)}">Done</button><button type="button" class="pl-not-yet" data-not-yet>Not yet</button></div></div>`;
  }
  const groupHtml = (g, gi) => `
    <section class="pl-group" data-group="${g.id}">
      <div class="pl-head">${g.id === 'yours' ? '' : chip(g.id)}<h3>${esc(g.name)}</h3><span class="pl-count">${g.rows.length}</span></div>
      ${rowsHtml(g, gi)}
    </section>`;
  const emptyHtml = '<div class="pl-empty">' + EMPTY_MARK + '<p class="pl-empty-title">Nothing pending.</p><p class="pl-empty-line">What needs you in any notebook shows up here on its own.</p></div>';
  function drawGroups() {
    sheet.querySelector('.pl-count-all').textContent = count || '';
    sheet.classList.toggle('pl-none', !count);
    sheet.querySelector('.pl-groups').innerHTML = count ? groups.map(groupHtml).join('') : emptyHtml;
  }

  function open(from) {
    if (sheet || !here) return;
    opener = from || null;
    asking = null;
    const dim = document.createElement('div');
    dim.className = 'pl-dim';
    const el = document.createElement('section');
    el.className = 'pl-sheet';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Pending');
    el.tabIndex = -1;
    el.innerHTML = `
      <span class="pl-grab" aria-hidden="true"></span>
      <div class="pl-top"><h2>Pending<span class="pl-count-all"></span></h2><button type="button" class="pl-close" aria-label="Close"><span>${CLOSE}</span></button></div>
      <form class="pl-add"><label>${PLUS}<input type="text" name="title" placeholder="Add your own" maxlength="200" autocomplete="off" enterkeyhint="done" aria-label="Add your own"></label><button type="submit" class="pl-add-btn" hidden>Add</button></form>
      <div class="pl-groups"></div>`;
    document.body.append(dim, el);
    sheet = el;
    drawGroups();
    requestAnimationFrame(() => { dim.classList.add('in'); el.classList.add('in'); });
    setTimeout(() => { dim.classList.add('in'); el.classList.add('in'); }, 30); // a hidden tab has no frames
    el.focus({ preventScroll: true });
    dim.addEventListener('click', close);
    el.addEventListener('click', onSheetClick);
    const input = el.querySelector('input');
    const add = el.querySelector('.pl-add-btn');
    input.addEventListener('input', () => { add.hidden = !input.value.trim(); });
    el.querySelector('.pl-add').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!P.addYours(yoursKey(), input.value)) return;
      input.value = '';
      add.hidden = true;
    });
    refresh();
  }
  function close() {
    if (!sheet) return;
    const el = sheet, dim = el.previousElementSibling;
    sheet = null;
    el.classList.remove('in');
    if (dim) dim.classList.remove('in');
    setTimeout(() => { el.remove(); if (dim) dim.remove(); }, 260);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }
  function onSheetClick(e) {
    const t = e.target;
    if (t.closest('.pl-close')) { close(); return; }
    const tick = t.closest('[data-tick]');
    if (tick) { asking = asking === tick.dataset.tick ? null : tick.dataset.tick; drawGroups(); return; }
    if (t.closest('[data-not-yet]')) { asking = null; drawGroups(); return; }
    const done = t.closest('[data-done]');
    if (done) { asking = null; P.doneYours(yoursKey(), done.dataset.done); return; }
    const row = t.closest('[data-open]');
    if (row) {
      const [gi, ri] = row.dataset.open.split('.').map(Number);
      const r = groups[gi] && groups[gi].rows[ri];
      if (r) { close(); openRow(r); }
    }
  }
  // Where it lives: here, through the page's own opener; on the shelf, its
  // book; in another notebook, that notebook at it.
  function openRow(r) {
    const params = r.params || {};
    if (r.to === here && openHere) { openHere(params); return; }
    if (openOther) { openOther(r.to, params); return; }
    const url = window.DFData && window.DFData.notebookUrl(r.to, r.params || null);
    if (url) location.assign(url);
  }

  // ---------- Set up ----------
  // { here, suite, openHere(params), openOther(app, params) }.
  function setup(o) {
    here = o.here;
    suite = o.suite !== undefined ? !!o.suite : !!window.DF_SUITE;
    openHere = o.openHere || null;
    openOther = o.openOther || null;
    refresh();
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-pending]');
    if (b) { e.preventDefault(); open(b); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet) close(); });
  window.addEventListener(P.EVENT, refresh);
  window.addEventListener('storage', (e) => { if (!e.key || /^df-(yours|waiting|links)/.test(e.key)) refresh(); });
  window.addEventListener('hashchange', refresh);
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  window.DFList = { setup, refresh, buttonHtml, open, close, paintAll, isOpen: () => !!sheet };
})();
