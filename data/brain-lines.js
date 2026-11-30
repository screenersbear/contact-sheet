// For the brain: the choices Layouts writes down for shakusky's brain
// (Starky's own AI on his Mac), each as one short line: the kind, what he did
// and a few plain words. Never a layout's or template's name, who it's for or
// a photo. The kinds and their switches are in data/shared/brain-notes.js
// (Options > For the brain); tell() hands a line over and never gets in the
// way: with the notes gone, or a line that can't be kept, Layouts works the same.
import { RATIOS } from './formats.js';

const plain = (v) => (typeof v === 'string' ? v.trim() : '');
const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);

/** A size in his words ("Feed post 4:5"), or '' for one Layouts doesn't have. */
export function sizeName(ratio) {
  return Object.hasOwn(RATIOS, ratio) ? RATIOS[ratio].label : '';
}

/** A layout just made: its size, and whether it started blank or from a template. Null for a size it doesn't know. */
export function newLayoutLine({ ratio, template } = {}) {
  const item = sizeName(ratio);
  if (!item) return null;
  return { kind: 'layouts', action: 'add', item, context: { start: template === true ? 'A template' : 'Blank' } };
}

/** A grid picked for a slide (added: for a new slide), with the layout's size. Null without the grid's name. */
export function gridLine({ name, ratio, added } = {}) {
  const said = plain(name);
  if (!said) return null;
  const item = /^Same as /.test(said) ? 'Same as the one before' : said;
  return { kind: 'grids', action: added === true ? 'add' : 'pick', item, context: { size: sizeName(ratio) } };
}

/** An export saved: the size, how many slides, how many of them videos, and shared or downloaded. Null with nothing saved. */
export function exportLine({ ratio, slides, videos, shared } = {}) {
  const item = sizeName(ratio);
  if (!item || !whole(slides)) return null;
  return { kind: 'exports', action: 'send', item, context: { slides, videos: Math.min(whole(videos), slides), how: shared === true ? 'Shared' : 'Downloaded' } };
}

/** The notebook colour he picked. Null without its name. */
export function colorLine(name) {
  const item = plain(name);
  return item ? { kind: 'colors', action: 'pick', item } : null;
}

/** Hands one line to the brain's notes: → the line kept, or null (also with no line or no notes). Never throws. */
export function tell(line, notes = globalThis.DFBrainNotes) {
  try {
    return notes.note('contact-sheet', line.kind, line.action, line.item, line.context) || null;
  } catch (e) {
    return null;
  }
}
