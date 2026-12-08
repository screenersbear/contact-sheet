// Layouts' two sections (Starky, 6 Dec): LAYOUTS, every layout you've made,
// and INCOMING, the posts made from a shoot's finals in The Eye. Which one
// an address is, and where a swipe or an arrow key goes from each.
export const SECTIONS = [
  { key: 'layouts', name: 'Layouts', hash: '#/contents' },
  { key: 'incoming', name: 'Incoming', hash: '#/incoming' },
];

// '/incoming' is Incoming; the home page's other addresses are Layouts.
export function sectionOfHash(h) {
  return h === '/incoming' ? 'incoming' : 'layouts';
}

// The address a swipe goes to: dir 1 is on (a swipe left), -1 back (a swipe
// right). Back from the first section shuts the notebook ('#/'); on from
// the last goes nowhere (null).
export function stepFrom(key, dir) {
  const at = SECTIONS.findIndex((s) => s.key === key);
  if (at < 0 || !dir) return null;
  const next = at + Math.sign(dir);
  if (next < 0) return '#/';
  return SECTIONS[next] ? SECTIONS[next].hash : null;
}
