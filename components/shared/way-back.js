// The way back to the notebooks (round 2, list/, DESIGN.md 9.2 and 9.4): in the
// suite, the notebooks glyph at the left of the section bar, then a thin
// divider (Layouts, with no section bar, has a slim bar of its own for it).
// It took the place of the notebooks button in the band, which is the list
// button now. The first time each notebook opens after the change, a note
// says so. A notebook on its own has no shelf to go back to: no glyph, no
// divider, no note (styles/shared/pending.css hides them). window.DFWayBack.
(function () {
  'use strict';
  const GLYPH = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="4.5" height="14" rx="1"/><rect x="9.5" y="3" width="4.5" height="16" rx="1"/><path d="M16 6.2l3.6-1 3 12.6-3.6 1z"/></svg>';
  // attrs: what the notebook's own back handler looks for (data-books, an id).
  const glyphHtml = (attrs = 'data-books') => `<button type="button" class="way-back" ${attrs} aria-label="Back to your notebooks">${GLYPH}</button>`;
  const html = (attrs) => `${glyphHtml(attrs)}<span class="way-back-rule" aria-hidden="true"></span>`;
  // Layouts' slim bar: only the glyph.
  const barHtml = (attrs) => `<nav class="way-back-bar" aria-label="Back">${glyphHtml(attrs)}</nav>`;

  // ---------- The one-time note ----------
  const SEEN = (app) => `df-way-back-seen-${app}`;
  const seen = (app) => { try { return localStorage.getItem(SEEN(app)) === '1'; } catch (e) { return true; } };
  const see = (app) => { try { localStorage.setItem(SEEN(app), '1'); } catch (e) { /* private mode: shown again next time */ } };
  // On screen: laid out (not hidden itself or by what holds it) and not invisible.
  const showing = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).opacity !== '0';
  let note = null;
  function putAway() {
    if (!note) return;
    note.forEach((el) => el.remove());
    note = null;
    document.removeEventListener('pointerdown', putAway, true);
    document.removeEventListener('keydown', putAway, true);
  }
  // Shown once the glyph is on screen and nothing covers the page; a tap
  // anywhere puts it away for good. The first visit's welcome says the same,
  // so a notebook opened for the first time doesn't get both.
  function showNote(app) {
    const s = window.DF_SUITE;
    if (!s || note || seen(app)) return false;
    if (s.firstVisit) { see(app); return false; }
    if ([...document.querySelectorAll('.sheet-overlay, .pl-sheet, [role="dialog"]')].some(showing)) return false;
    const glyph = [...document.querySelectorAll('.way-back')].find(showing);
    if (!glyph) return false;
    const r = glyph.getBoundingClientRect();
    const mark = glyph.querySelector('svg').getBoundingClientRect();
    const fromBottom = window.innerHeight - mark.top + 2; // the hairline stops just above the glyph
    const tag = document.createElement('div');
    tag.className = 'way-back-note';
    tag.setAttribute('role', 'status');
    tag.style.bottom = `${fromBottom + 32}px`;
    tag.innerHTML = '<b>Your notebooks</b><span>The way back is down here now. Swiping right still works.</span>';
    const hair = document.createElement('span');
    hair.className = 'way-back-hair';
    hair.setAttribute('aria-hidden', 'true');
    hair.style.left = `${r.left + r.width / 2 - 0.5}px`;
    hair.style.bottom = `${fromBottom}px`;
    document.body.append(tag, hair);
    note = [tag, hair];
    see(app);
    setTimeout(() => {
      if (!note) return;
      document.addEventListener('pointerdown', putAway, true);
      document.addEventListener('keydown', putAway, true);
    }, 0);
    return true;
  }

  window.DFWayBack = { GLYPH, html, glyphHtml, barHtml, showNote, putAway };
})();
