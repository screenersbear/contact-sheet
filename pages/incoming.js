// INCOMING (Starky, 6 Dec): the posts made from a shoot's finals in The
// Eye. Ones not looked over yet are slips at the top (posts-slip.js); below
// them, each hand-off looked over or tucked away, newest first: who it's from and when, the shoot, how
// many finals and posts, the posts as rows (open one to edit it), and LOOK
// THEM OVER, which opens the posts' page (posts.js). Nothing yet: the
// section's mark, big, with one line under it (DESIGN.md 7).
import { incomingOf, incomingLine } from '../data/incoming.js';
import { tocRowHtml } from '../components/toc-row.js';
import { esc } from '../components/util.js';

const C = () => window.DFConnect;
const MARK = '<svg class="in-empty-mark" viewBox="0 0 24 24" aria-hidden="true"><circle class="mk-2" cx="12" cy="7" r="5.5"/><path class="mk-1" d="M1 13h5l2 4h8l2-4h5v9H1z"/></svg>';
const EMPTY = `<div class="in-empty">${MARK}<p>Nothing in yet. When you pass a shoot's finals on from The Eye, the posts made from them land here.</p></div>`;

// The hand-offs, as they come from DFData (none when it isn't here).
export async function incomingLinks() {
  const D = window.DFData;
  if (!D || !D.linksWhere) return [];
  return incomingOf(await D.linksWhere({ toApp: 'contact-sheet', type: 'finals' }));
}

// projects: every layout (by id below); thumbs: their strips' addresses;
// slips: whether slips are showing above (then no empty line).
export function incomingHtml(links, projects, thumbs, slips = false) {
  const byId = new Map(projects.map((p) => [p.id, p]));
  const groups = links.filter((link) => link.openedAt || link.tuckedAt).map((link) => {
    const posts = link.postIds.map((id) => byId.get(id)).filter(Boolean);
    if (!posts.length) return '';
    const head = C() ? `<div class="df-slip-head">${C().tagHtml(link.fromApp)}<span class="df-slip-when">${esc(C().whenWords(link.createdAt))}</span></div>` : '';
    return `
      <section class="in-group" data-in="${esc(link.id)}">
        ${head}
        <h3 class="in-title">${esc(String(link.title || '').trim() || 'From a shoot')}</h3>
        <p class="in-line">${esc(incomingLine(link.count || 0, posts.length))}</p>
        <div class="in-rows">${posts.map((p) => tocRowHtml(p, thumbs.get(p.id))).join('')}</div>
        <button type="button" class="in-open" data-in-open="${esc(link.id)}">Look them over</button>
      </section>`;
  }).join('');
  return groups || (slips ? '' : EMPTY);
}
