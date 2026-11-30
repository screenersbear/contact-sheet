// The list (round 2, list/, Starky 29 Nov): what's pending in every notebook,
// plus things you type yourself, for the list button in every band and on
// the shelf and the sheet it opens (shared/components/pending-sheet.js).
// A notebook's rows are DFWaiting's (waiting.js): the hand-offs not yet
// opened or tucked away, then its own items whose day has come. Only what's
// pending now: nothing coming up. Your own items are one list for the whole
// suite, kept on this phone and in a backup of all four; a notebook on its
// own keeps its own. window.DFPending.
(function () {
  'use strict';
  const { todayStr } = window.DFDataParts;

  // The notebooks in the shelf's order, and what the list calls them.
  const ORDER = ['ref', 'the-eye', 'contact-sheet', 'rounds'];
  const NAMES = { ref: 'Ref', 'the-eye': 'The Eye', 'contact-sheet': 'Layouts', rounds: 'Rounds' };

  // Said on window whenever what's pending may have changed (a notebook wrote
  // its items, you added or finished one of yours), so every list button
  // counts again.
  const EVENT = 'df-pending';
  const changed = () => window.dispatchEvent(new Event(EVENT));

  // ---------- Your own items ----------
  // [{ id, title, at }], newest first. In the suite, one list for all four
  // (df-yours); a notebook on its own keeps its own (df-yours-<app>), so a
  // copy never shows the suite's.
  const yoursKey = (app, suite) => (suite ? 'df-yours' : `df-yours-${app}`);
  const MOST = 200; // characters in one item
  const text = (s) => String(s ?? '').trim();
  const cleanYours = (x) => (x && typeof x.id === 'string' && x.id && text(x.title)
    ? { id: x.id, title: text(x.title).slice(0, MOST), at: typeof x.at === 'string' ? x.at : '' } : null);
  function readYours(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return Array.isArray(v) ? v.map(cleanYours).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function writeYours(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) { return false; }
    changed();
    return true;
  }
  let made = 0;
  const newId = (now) => `y${now.getTime().toString(36)}${(made++).toString(36)}`;
  // Adds one at the top; nothing for empty words or when storage fails.
  function addYours(key, title, now = new Date()) {
    const t = text(title).slice(0, MOST);
    if (!t) return null;
    const item = { id: newId(now), title: t, at: now.toISOString() };
    return writeYours(key, [item, ...readYours(key)]) ? item : null;
  }
  // DONE takes it off for good.
  const doneYours = (key, id) => writeYours(key, readYours(key).filter((x) => x.id !== id));

  // ---------- What a notebook row says ----------
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  // Days counted at noon, so a clock change never makes one day two.
  const noon = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
  const daysBetween = (a, b) => Math.round((noon(b) - noon(a)) / 864e5);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // "yesterday", a weekday within the week, else "12 Nov" (with the year
  // when it isn't this one).
  function setForWords(set, today) {
    const n = daysBetween(set, today);
    if (n === 1) return 'yesterday';
    if (n >= 2 && n <= 6) return WEEKDAYS[noon(set).getDay()];
    const d = noon(set);
    return `${d.getDate()} ${MONTHS[d.getMonth()]}${set.slice(0, 4) === today.slice(0, 4) ? '' : ` ${d.getFullYear()}`}`;
  }
  // The line under a row's title, worked out on the day it's read: a
  // deadline gone by says how long ago (in crimson), a shoot whose day has
  // gone asks if it happened, anything else keeps its own line.
  function lineOf(row, today) {
    if (row.late) return { line: `${plural(Math.max(1, daysBetween(row.late, today)), 'day')} past its deadline`, overdue: true };
    if (row.set) return { line: `Did it happen? It was set for ${setForWords(row.set, today)}`, overdue: false };
    return { line: row.line || '', overdue: false };
  }

  // ---------- The sheet's groups ----------
  // Yours first, then the notebook you're in, then the rest in the shelf's
  // order. A group with nothing in it isn't shown.
  function groupsOf({ yours = [], byApp = {}, here = null, today = todayStr() } = {}) {
    const out = [];
    if (yours.length) out.push({ id: 'yours', name: 'Yours', rows: yours.map((x) => ({ kind: 'yours', id: x.id, title: x.title })) });
    const apps = ORDER.includes(here) ? [here, ...ORDER.filter((a) => a !== here)] : ORDER;
    for (const app of apps) {
      const rows = (byApp[app] || []).map((r) => ({ ...r, ...lineOf(r, today) }));
      if (rows.length) out.push({ id: app, name: NAMES[app], rows });
    }
    return out;
  }
  const countOf = (groups) => groups.reduce((n, g) => n + g.rows.length, 0);
  // What the button says to a screen reader.
  const countWords = (n) => `Pending: ${n ? plural(n, 'thing') : 'nothing'}`;

  // Everything pending, from where you are. In the suite: every notebook,
  // hand-offs and all. A notebook on its own: only its own items and yours.
  async function gather({ here = null, suite = true, today = todayStr() } = {}) {
    const W = window.DFWaiting;
    const byApp = {};
    for (const app of suite ? ORDER : [here]) {
      try {
        byApp[app] = !W ? [] : suite ? await W.waitingIn(app, today) : W.ownWaiting(app, today).map((x) => W.ownRow(app, x));
      } catch (e) { byApp[app] = []; }
    }
    const groups = groupsOf({ yours: readYours(yoursKey(here, suite)), byApp, here, today });
    return { groups, count: countOf(groups) };
  }

  window.DFPending = { ORDER, NAMES, EVENT, changed, yoursKey, readYours, addYours, doneYours, setForWords, lineOf, groupsOf, countOf, countWords, gather };
})();
