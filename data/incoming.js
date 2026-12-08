// What's in Incoming (Starky, 6 Dec): every hand-off of a shoot's finals
// from The Eye that has been made into posts, newest first, whether or not
// its slip was looked over or tucked away. Hand-offs still being made, or
// whose posts are all gone, aren't listed.
export function incomingOf(links) {
  if (!Array.isArray(links)) return [];
  const when = (l) => String(l.createdAt || l.madeAt);
  return links
    .filter((l) => l && l.type === 'finals' && l.toApp === 'contact-sheet' && l.madeAt && Array.isArray(l.postIds) && l.postIds.length > 0)
    .sort((a, b) => when(b).localeCompare(when(a)));
}

// The line under a hand-off's name: "6 finals · 2 posts".
export function incomingLine(finals, posts) {
  const n = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const words = (v, one, many) => `${n(v)} ${n(v) === 1 ? one : many}`;
  return `${words(finals, 'final', 'finals')} · ${words(posts, 'post', 'posts')}`;
}
