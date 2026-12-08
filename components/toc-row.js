// One layout as a row in a list (round 2, 01-home): a strip of its first
// slides, its name, "N slides · date" and its ... menu. The home page and
// Incoming both list layouts this way.
import { MORE } from './band.js';
import { esc, shortDate } from './util.js';
import { pageWord } from '../data/formats.js';

export function tocRowHtml(p, thumbUrl) {
  return `
      <div class="toc-row">
        <a class="toc-open" href="#/edit/${esc(p.id)}" draggable="false">
          <span class="toc-strip" aria-hidden="true">${thumbUrl ? `<img src="${thumbUrl}" alt="" draggable="false" />` : '<span class="toc-blank"></span>'}</span>
          <span class="toc-text">
            <span class="toc-name">${esc(p.name)}</span>
            <span class="toc-meta">${p.slides} ${esc(pageWord(p, p.slides !== 1))} · ${esc(shortDate(p.updatedAt))}</span>
          </span>
        </a>
        <button type="button" class="toc-more" data-layout-more="${esc(p.id)}" aria-label="More for ${esc(p.name)}">${MORE}</button>
      </div>`;
}
