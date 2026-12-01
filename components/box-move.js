// Moving a box: where it lands when dragged, snapped to nearby lines and kept
// inside its room. Its size never changes (Starky, 1 Dec: move, not resize).

// start: the box as it was ({ x, y, w, h }), in strip units.
// dx, dy: how far the finger has gone, in strip units.
// opts.xs, opts.ys: lines to snap to (components/snapping.js snapTargets).
// opts.tol: how close counts as on a line. opts.room: [left, right] it may use.
// opts.H: the slide's height. opts.noSnap: no snapping (Alt held).
// Returns the new { x, y } and the lines it caught ({ gx, gy }, or null).
export function movedBox(start, dx, dy, { xs = [], ys = [], tol = 0, room, H, noSnap = false }) {
  const catchOn = (lo, w, lines) => {
    if (noSnap) return { v: lo, line: null };
    let best = null;
    for (const v of [lo, lo + w / 2, lo + w]) {
      for (const t of lines) {
        const d = t - v;
        if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, line: t };
      }
    }
    return best ? { v: lo + best.d, line: best.line } : { v: lo, line: null };
  };
  // Inside [lo, hi] if it fits; a box bigger than its room keeps covering it.
  const keep = (v, w, lo, hi) => Math.min(Math.max(v, Math.min(lo, hi - w)), Math.max(lo, hi - w));
  const sx = catchOn(start.x + dx, start.w, xs);
  const sy = catchOn(start.y + dy, start.h, ys);
  const [lo, hi] = room;
  const x = keep(sx.v, start.w, lo, hi);
  const y = keep(sy.v, start.h, 0, H);
  return {
    x: Math.round(x),
    y: Math.round(y),
    gx: x === sx.v ? sx.line : null,
    gy: y === sy.v ? sy.line : null,
  };
}
