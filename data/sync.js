// Keeping Layouts' drafts the same on every device (the phone, the Mac): the
// drafts and the photos placed in them go to layouts/layouts.json in the
// private sync repository seconds after each save (or once a layout open on
// screen is shut), and each of those photos' pictures goes once, at the size
// it's edited at, as layouts/photos/<id>.jpg; the other devices' changes and
// pictures come in on their own (shared/data/sync-run.js and sync-photos.js).
// The rest of each tray stays on its device (Starky, 2026-12-03;
// data/sync-shape.js). With no sync key (Rounds' Options) nothing happens.
import * as db from './db.js';
import { stillsFromBytes } from './photos.js';
import { SYNC_STORES, syncLists, syncFresh, syncChanges, nothingToWrite, syncBusy, placedIds, photoToSynced } from './sync-shape.js';
import { toast } from '../components/toast.js';

const parts = () => window.DFSyncParts;
const WAITING = 'waiting-contact-sheet';
// A photo whose details came before its picture waits here (in this device's
// sync database), and still counts as here when this device sends its copy.
const waitingList = async () => (await parts().getMeta(WAITING, {})) || {};

const source = {
  app: 'contact-sheet',
  file: 'layouts/layouts.json',
  stores: SYNC_STORES,
  read: async () => {
    const lists = syncLists(await db.listForSync());
    const waiting = Object.values(await waitingList()).filter((ph) => !lists.photos.some((x) => String(x.id) === String(ph.id)));
    return { ...lists, photos: [...lists.photos, ...waiting.map(photoToSynced)] };
  },
  fresh: () => false, // set once the records are read (below)
  apply: async (data) => {
    const lists = await db.listForSync();
    const changes = syncChanges(lists, data, parts().same);
    const here = new Set(lists.photos.map((ph) => String(ph.id)));
    const waiting = await waitingList();
    for (const ph of changes.put.photos.filter((x) => !here.has(String(x.id)))) waiting[ph.id] = ph;
    for (const id of changes.gone.projects) for (const k of Object.keys(waiting)) if (String(waiting[k].projectId) === id) delete waiting[k];
    changes.put.photos = changes.put.photos.filter((x) => here.has(String(x.id)));
    await parts().setMeta(WAITING, waiting);
    if (!nothingToWrite(changes)) await db.applySynced(changes);
  },
};

const pics = {
  app: 'contact-sheet',
  folder: 'layouts/photos',
  listed: async () => [...new Set((await db.listProjects()).flatMap(placedIds))],
  here: () => db.previewIds(),
  read: (id) => db.getPreviewBytes(id),
  // A picture from another device: its details (waiting) and pictures, kept together.
  keep: async (id, bytes) => {
    const waiting = await waitingList();
    const rec = waiting[id];
    if (!rec) return;
    await db.keepFetched({ ...rec, ...(await stillsFromBytes(bytes)) });
    delete waiting[id];
    await parts().setMeta(WAITING, waiting);
  },
};

// One turn: the words, then a few pictures each way. True when anything came in.
async function turn() {
  if (syncBusy(document)) return { off: true };
  const lists = await db.listForSync();
  source.fresh = () => syncFresh(lists);
  const r = await window.DFSync.syncNow(source);
  if (r.off) return r;
  const p = await window.DFSync.movePhotos(pics);
  return { ...r, came: r.changedHere || p.got > 0 };
}

let auto = null;
let told = false; // a key GitHub turned down is said once, not every turn

// Starts sync; onCame() draws the screen again when anything came in.
export function startSync(onCame) {
  if (!window.DFSync || !window.DFSync.movePhotos || auto) return;
  auto = window.DFSync.autoSync(turn, (r) => {
    if (r.error) {
      if (r.error.kind === 'auth' && !told) { told = true; toast(`Sync: ${r.error.message}`, { ms: 6000 }); }
      return;
    }
    if (r.came) onCame();
  });
  db.onSaved(() => auto.soon());
  window.addEventListener('hashchange', () => auto.soon()); // a layout shut: its changes go
}
