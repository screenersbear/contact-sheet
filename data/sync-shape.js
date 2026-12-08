// Layouts' records as they travel between devices (data/sync.js). Starky's
// choice (2026-12-03): the drafts, with the photos placed in them; not the
// rest of each draft's tray. So a photo travels only while it's in a frame,
// as its details (its picture travels on its own, shared sync-photos.js), and
// a draft travels without its tray and its small picture, which each device
// keeps. A draft gone on the other side goes here with its photos, as it does
// when it's deleted here. Plain functions, unit tested.

export const SYNC_STORES = ['projects', 'photos'];

// Pictures and files in a record (a Blob, an ArrayBuffer, typed bytes): never in the synced copy.
export const isBinary = (v) => !!v && typeof v === 'object' && (v instanceof ArrayBuffer || ArrayBuffer.isView(v) || typeof v.arrayBuffer === 'function');

// The ids of the photos in a draft's frames.
export function placedIds(project) {
  const ids = [];
  for (const f of Array.isArray(project && project.frames) ? project.frames : []) {
    if (f && f.photoId != null && !ids.includes(String(f.photoId))) ids.push(String(f.photoId));
  }
  return ids;
}

// Every key but these and the pictures.
function without(rec, keys) {
  const out = {};
  for (const k of Object.keys(rec)) if (!keys.includes(k) && !isBinary(rec[k])) out[k] = rec[k];
  return out;
}
const DRAFT_OWN = ['photoIds', 'thumb'];
const PHOTO_OWN = ['width', 'height', 'previewW', 'previewH', 'type'];

export const draftToSynced = (p) => without(p, DRAFT_OWN);
export const photoToSynced = (ph) => without(ph, PHOTO_OWN);

// A draft back as Layouts keeps it: this device's tray and small picture,
// with any photo now placed in it added to the tray.
export function draftFromSynced(p, had) {
  const tray = had && Array.isArray(had.photoIds) ? had.photoIds.slice() : [];
  for (const id of placedIds(p)) if (!tray.map(String).includes(id)) tray.push(id);
  const out = { ...p, photoIds: tray, thumb: had && had.thumb ? had.thumb : null };
  for (const k of Object.keys(had || {})) if (isBinary(had[k]) && !(k in out)) out[k] = had[k];
  return out;
}
// A photo back: this device's own pictures and sizes if it has it (a new one
// gets its pictures when they arrive).
export const photoFromSynced = (ph, had) => (had ? { ...had, ...ph } : { ...ph });

// What travels from here: the drafts, and the photos placed in them.
export function syncLists(lists) {
  const projects = Array.isArray(lists.projects) ? lists.projects : [];
  const placed = new Set(projects.flatMap(placedIds));
  const photos = (Array.isArray(lists.photos) ? lists.photos : []).filter((ph) => placed.has(String(ph.id)) && ph.kind !== 'video');
  return { projects: projects.map(draftToSynced), photos: photos.map(photoToSynced) };
}

// True while Layouts has no drafts yet: a new device joining takes the synced copy as it is.
export const syncFresh = (lists) => !(lists.projects || []).length;

// What to write so this device holds `data`: { put: { projects, photos },
// gone: { projects: [ids], photos: [ids] } }. A photo goes only with its
// draft. lists: what's here now. same(a, b): equal data.
export function syncChanges(lists, data, same) {
  const draftsHere = new Map((lists.projects || []).map((p) => [String(p.id), p]));
  const photosHere = new Map((lists.photos || []).map((ph) => [String(ph.id), ph]));
  const drafts = Array.isArray(data.projects) ? data.projects : [];
  const keep = new Set(drafts.map((p) => String(p.id)));
  const goneDrafts = [...draftsHere.keys()].filter((id) => !keep.has(id));
  const goneSet = new Set(goneDrafts);
  return {
    put: {
      projects: drafts.filter((p) => { const had = draftsHere.get(String(p.id)); return !had || !same(draftToSynced(had), p); })
        .map((p) => draftFromSynced(p, draftsHere.get(String(p.id)))),
      photos: (Array.isArray(data.photos) ? data.photos : []).filter((ph) => { const had = photosHere.get(String(ph.id)); return !had || !same(photoToSynced(had), ph); })
        .map((ph) => photoFromSynced(ph, photosHere.get(String(ph.id)))),
    },
    gone: { projects: goneDrafts, photos: [...photosHere.values()].filter((ph) => goneSet.has(String(ph.projectId))).map((ph) => String(ph.id)) },
  };
}

// True when there's nothing to write.
export const nothingToWrite = (c) => SYNC_STORES.every((s) => !c.put[s].length && !c.gone[s].length);

// True while sync should wait: a layout is open (its changes go once it's
// shut), a sheet is open, or a box has the cursor.
export function syncBusy(doc) {
  if (doc.querySelector('.sheet-overlay, [data-route="edit"]')) return true;
  const el = doc.activeElement;
  return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable === true);
}
