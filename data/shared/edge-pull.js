// Pulling past an end moves nothing (Starky, 29 Nov: on his iPhone, pulling
// down pulled the band away from the top of the screen and showed white
// behind it). Every list that scrolls has overscroll-behavior-y: none, so it
// doesn't bounce. This holds still what that can't: a drag that starts where
// nothing can scroll that way (the band, the section bar, a sheet's dim
// backdrop, the top of a list already at its top), which iOS can use to pull
// the whole page. A drag that can scroll something, a sideways one (turning
// sections), two fingers, a zoomed-in page, typing and anything that takes
// its own touches are left alone. Every notebook and the shelf load it, and
// it starts watching as it loads. window.DFEdgePull.
(function () {
  'use strict';
  const SCROLLS = /^(auto|scroll)$/;
  const CLIPS = /^(hidden|clip)$/;
  const TYPING = 'input, textarea, select, [contenteditable]';
  const LEAVE = 'leave';

  const canScroll = (size, room) => size > room + 1;

  // What a finger on el would move up and down: the nearest box that can
  // scroll that way, else the page if it can, else null (nothing can).
  // 'leave' when the drag is someone else's: a box that takes its own
  // touches (touch-action: none) or one that scrolls sideways.
  function scrollerOf(el, doc) {
    const view = doc.defaultView;
    const top = doc.documentElement;
    for (let e = el; e && e.nodeType === 1 && e !== doc.body && e !== top; e = e.parentElement) {
      const s = view.getComputedStyle(e);
      if (s.touchAction === 'none') return LEAVE;
      if (SCROLLS.test(s.overflowX) && canScroll(e.scrollWidth, e.clientWidth)) return LEAVE;
      if (SCROLLS.test(s.overflowY) && canScroll(e.scrollHeight, e.clientHeight)) return e;
    }
    const page = doc.scrollingElement;
    if (!page || !canScroll(page.scrollHeight, page.clientHeight)) return null;
    const held = [top, doc.body].some((e) => e && CLIPS.test(view.getComputedStyle(e).overflowY));
    return held ? null : page;
  }

  // Whether a drag that starts by moving dx, dy (px, down is +) would only
  // pull box past its end. box: as scrollerOf gives it.
  function pullsPastEnd(dx, dy, box) {
    if (box === LEAVE || Math.abs(dy) <= Math.abs(dx)) return false;
    if (!box) return true;
    if (dy > 0) return box.scrollTop <= 0;
    return box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
  }

  // Watches every drag on doc. The first move of a one-finger drag decides:
  // held still if it would only pull past an end, left alone otherwise.
  function holdEnds(doc) {
    const view = doc.defaultView;
    let start = null;
    doc.addEventListener('touchstart', (e) => {
      const t = e.touches;
      const target = e.target;
      const typing = !!(target && target.closest && target.closest(TYPING));
      const zoomed = !!view.visualViewport && view.visualViewport.scale > 1.01;
      start = t && t.length === 1 && !typing && !zoomed ? { x: t[0].clientX, y: t[0].clientY, target } : null;
    }, { passive: true });
    doc.addEventListener('touchmove', (e) => {
      if (!start) return;
      const t = e.touches;
      if (!t || t.length !== 1) { start = null; return; }
      const dx = t[0].clientX - start.x;
      const dy = t[0].clientY - start.y;
      if (!dx && !dy) return;
      const target = start.target;
      start = null;
      if (e.cancelable && pullsPastEnd(dx, dy, scrollerOf(target, doc))) e.preventDefault();
    }, { passive: false });
  }

  window.DFEdgePull = { scrollerOf, pullsPastEnd, holdEnds, LEAVE };
  holdEnds(document);
})();
