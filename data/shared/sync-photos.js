// Sync between devices, part 5 of 5: pictures. The words travel in one file
// per notebook (sync-run.js); each photo travels on its own, once, as
// <folder>/<id>.jpg in the private sync repository. A photo never changes
// after it's added, so each device sends each of its photos once and fetches
// each one it's missing once. A few each way per turn, so a turn stays short
// and a big library catches up over a few minutes.
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});
  const MOST = 6; // each way, per turn
  const WAIT = 10 * 60 * 1000; // a photo no device has sent yet is looked for again after this

  // The photos to move this turn. listed: the photo ids in the notebook's
  // records; here: the ids whose picture this device has; sent: the ids this
  // device knows are in the repository; waiting: ids not to look for now.
  // { send: [ids], fetch: [ids] }, at most `most` each.
  function photoPlan(listed, here, sent, waiting = [], most = MOST) {
    const has = new Set(here);
    const done = new Set(sent);
    const skip = new Set(waiting);
    const keep = new Set(listed);
    return {
      send: [...has].filter((id) => keep.has(id) && !done.has(id)).slice(0, most),
      fetch: [...keep].filter((id) => !has.has(id) && !skip.has(id)).slice(0, most),
    };
  }

  // The ids still waiting at `now` from { id: when it was last looked for }.
  const waitingAt = (looked, now) => Object.keys(looked).filter((id) => now - looked[id] < WAIT);

  const looked = {}; // per notebook: { id: when GitHub last had nothing for it }, for this visit

  // One turn of pictures. pics: { app, folder, listed(), here(), read(id), keep(id, bytes) }.
  // { sent, got }: how many moved each way.
  async function movePhotos(pics, now = Date.now) {
    const cfg = await S.syncKey();
    if (!cfg) return { sent: 0, got: 0 };
    const key = `sent-${pics.app}`;
    const sent = new Set(await S.getMeta(key, []));
    const mine = (looked[pics.app] = looked[pics.app] || {});
    const plan = photoPlan(await pics.listed(), await pics.here(), sent, waitingAt(mine, now()));
    let moved = 0;
    for (const id of plan.send) {
      const bytes = await pics.read(id);
      if (bytes && (await S.putBytes(cfg, `${pics.folder}/${id}.jpg`, bytes))) { sent.add(id); moved += 1; }
    }
    let got = 0;
    for (const id of plan.fetch) {
      const bytes = await S.getBytes(cfg, `${pics.folder}/${id}.jpg`);
      if (!bytes) { mine[id] = now(); continue; }
      await pics.keep(id, bytes);
      sent.add(id); // it's in the repository, so there's no sending it back
      got += 1;
    }
    if (moved || got) await S.setMeta(key, [...sent]);
    return { sent: moved, got };
  }

  Object.assign(S, { photoPlan, waitingAt, movePhotos });
  if (window.DFSync) window.DFSync.movePhotos = movePhotos;
})();
