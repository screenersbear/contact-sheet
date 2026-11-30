// New layout (round 2, 02 and 03): a guide over the whole screen with the
// short band (back, NEW LAYOUT, close), the step marks Size and Template,
// and Back / Next at the foot. Make it saves the layout, named for the day
// ("Layout, 21 Nov"; renamed from its More menu), and opens it. The Name
// step is gone (21 Nov, his yes). The steps themselves are drawn in
// new-layout-steps.js.
import { saveProject, listTemplates } from '../data/db.js';
import { blankLayout, layoutFromTemplate } from '../data/templates.js';
import { templateChoices } from '../data/story-templates.js';
import { DEFAULT_RATIO } from '../data/formats.js';
import { newLayoutLine, tell } from '../data/brain-lines.js';
import { openSheet } from '../components/sheet.js';
import { shortBandHtml, CLOSE } from '../components/band.js';
import { marksHtml } from '../components/guide-marks.js';
import { shortDate } from '../components/util.js';
import { seedStarters } from '../data/starters.js';
import { templateMenu } from './template-menu.js';
import { MARKS, sizeStep, templateStep } from './new-layout-steps.js';

const dateName = () => `Layout, ${shortDate(new Date().toISOString())}`;

// Resolves true once a layout is made, false if the guide was left.
export async function newLayout() {
  await seedStarters();
  return new Promise((resolve) => {
    let made = false;
    const W = { step: 0, ratio: DEFAULT_RATIO, template: '' };
    let list = [];
    const s = openSheet({ title: 'New layout', className: 'sheet-page sheet-guide', onClose: () => resolve(made) });
    s.body.innerHTML = `
      ${shortBandHtml({ name: 'New layout', backAttr: 'data-back', end: { label: 'Close', attr: 'data-close', svg: CLOSE } })}
      <div class="page-scroll" data-scroll></div>
      <div class="page-foot guide-foot">
        <button type="button" class="btn secondary" data-back>Back</button>
        <button type="button" class="btn primary" data-next></button>
      </div>`;
    const scroll = s.body.querySelector('[data-scroll]');
    const next = s.body.querySelector('[data-next]');

    async function draw(keepPlace = false) {
      // Any template fits any size (boxes keep their place relative to the
      // slide); Stories get their own set. A pick not on the list goes back to Blank.
      if (W.step === 1) {
        list = templateChoices(await listTemplates(), W.ratio);
        if (W.template && !list.some((t) => t.id === W.template)) W.template = '';
      }
      if (!s.overlay.isConnected) return;
      const blank = { ...blankLayout(W.ratio), name: 'Blank' };
      const body = W.step === 0 ? sizeStep(W) : templateStep(W, list, blank);
      const top = scroll.scrollTop;
      scroll.innerHTML = marksHtml(MARKS, W.step) + body;
      scroll.scrollTop = keepPlace ? top : 0;
      next.textContent = W.step < 1 ? `Next: ${MARKS[W.step + 1]}` : 'Make it';
    }

    async function make() {
      const t = list.find((x) => x.id === W.template);
      const layout = t ? layoutFromTemplate(t) : blankLayout(W.ratio);
      made = true;
      const p = await saveProject({ name: dateName(), photoIds: [], thumb: null, ...layout });
      s.close();
      location.hash = `#/edit/${p.id}`;
      tell(newLayoutLine({ ratio: p.ratio, template: !!t }));
    }

    function go(dir) {
      if (dir < 0 && W.step === 0) return s.close();
      if (dir > 0 && W.step === 1) return make();
      W.step += dir;
      draw();
    }

    s.body.addEventListener('click', (e) => {
      if (e.target.closest('[data-back]')) return go(-1);
      if (e.target.closest('[data-next]')) return go(1);
      const size = e.target.closest('[data-ratio]');
      if (size) {
        W.ratio = size.dataset.ratio;
        return draw(true);
      }
      const more = e.target.closest('[data-tmore]');
      if (more) {
        // Renamed, copied, moved or deleted: drawn again, and a deleted pick
        // goes back to Blank.
        return templateMenu(more.dataset.tmore, () => draw(true));
      }
      const use = e.target.closest('[data-use]');
      if (use) {
        W.template = use.dataset.use;
        draw(true);
      }
    });
    draw();
  });
}
