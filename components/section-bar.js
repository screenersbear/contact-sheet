// Layouts' section bar (DESIGN.md 9.4, as the other notebooks'): in the
// suite the way back to the notebooks at its left, then each section's
// mark over its name. Three bars side by side for LAYOUTS (the app's own
// mark, a strip of shots) and a round dropping into a tray for INCOMING.
// It took the place of the slim bar that held only the way back (6 Dec).
import { SECTIONS } from './sections.js';

const MARKS = {
  layouts: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="mk-1" x="1" y="3" width="6.5" height="18"/><rect class="mk-2" x="8.75" y="6.6" width="6.5" height="14.4"/><rect class="mk-1" x="16.5" y="9.5" width="6.5" height="11.5"/></svg>',
  incoming: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-2" cx="12" cy="7" r="5.5"/><path class="mk-1" d="M1 13h5l2 4h8l2-4h5v9H1z"/></svg>',
};

export function sectionBarHtml(at = 'layouts') {
  const way = window.DF_SUITE && window.DFWayBack ? window.DFWayBack.html() : '';
  const secs = SECTIONS.map((s) => `<a class="sec sec-${s.key}" href="${s.hash}" data-sec="${s.key}"${s.key === at ? ' aria-current="page"' : ''} draggable="false">${MARKS[s.key]}<span>${s.name}</span></a>`).join('');
  return `<nav class="nav-bar cs-sections${way ? ' has-way' : ''}" aria-label="Sections">${way}<div class="sec-row">${secs}</div></nav>`;
}

// The section you're on, in colour; the other in grey.
export function markSection(root, at) {
  root.querySelectorAll('.cs-sections .sec').forEach((a) => {
    if (a.dataset.sec === at) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
