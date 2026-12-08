// Sync between devices, part 3 of 5: what this device keeps for itself. The
// key and the repository (given once, for every notebook), which device this
// is, the copy both sides last agreed on, and how the last sync went. Kept in
// a database of its own, df-sync, so none of it is ever in a backup or in the
// synced files. Until a key is given here, the one Rounds was given is used.
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});
  const DB = 'df-sync';
  const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

  let opening = null;
  function openDb() {
    if (!opening) {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'key' }); };
      opening = ask(r).then((db) => {
        db.onversionchange = () => { db.close(); opening = null; };
        return db;
      }, (err) => { opening = null; throw err; });
    }
    return opening;
  }
  async function getMeta(key, fallback = null) {
    const db = await openDb();
    const row = await ask(db.transaction('meta').objectStore('meta').get(key));
    return row && row.value != null ? row.value : fallback;
  }
  async function setMeta(key, value) {
    const db = await openDb();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put({ key, value });
    await new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error); });
  }

  // Which device this is, in a commit and on the sync status.
  function deviceLabel(ua) {
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua)) return 'iPad';
    if (/Android/.test(ua)) return 'Android phone';
    if (/Macintosh/.test(ua)) return 'Mac';
    return 'browser';
  }

  // owner/name, from that or a github.com address; '' when it isn't one.
  function repoOf(text) {
    const t = String(text == null ? '' : text).trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, '').replace(/\.git$/i, '').replace(/\/+$/, '');
    const repo = t.split('/').slice(0, 2).join('/');
    return /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : '';
  }

  // Rounds' key ({ repo, token }), read without ever making its database:
  // null when Rounds was never set up to sync on this device.
  async function roundsKey() {
    try {
      const known = await indexedDB.databases();
      if (!known.some((d) => d.name === 'rounds-device')) return null;
      const db = await ask(indexedDB.open('rounds-device'));
      try {
        if (!db.objectStoreNames.contains('meta')) return null;
        const row = await ask(db.transaction('meta').objectStore('meta').get('sync'));
        const v = row && row.value;
        return v && v.repo && v.token ? { repo: v.repo, token: v.token } : null;
      } finally { db.close(); }
    } catch (e) { return null; }
  }

  // { repo, token, device, from: 'here' | 'rounds' }, or null with no key anywhere.
  async function syncKey(ua = navigator.userAgent) {
    const own = await getMeta('key');
    const key = own && own.repo && own.token ? { ...own, from: 'here' } : await roundsKey().then((k) => (k ? { ...k, from: 'rounds' } : null));
    return key ? { repo: key.repo, token: key.token, from: key.from, device: deviceLabel(ua) } : null;
  }
  // The key given here; null takes it away (Rounds' is used again, if any).
  async function setSyncKey(repo, token) {
    const r = repoOf(repo);
    const t = String(token == null ? '' : token).trim();
    if (repo == null) return setMeta('key', null);
    if (!r || !t) throw new Error('Give the repository (owner/name) and the key.');
    await setMeta('key', { repo: r, token: t });
  }

  // The copy last agreed on, per notebook (null before the first sync).
  const getBase = (app) => getMeta(`base-${app}`);
  const setBase = (app, base) => setMeta(`base-${app}`, base);
  // How the last sync went, per notebook: { at, ok, error }.
  const getStatus = (app) => getMeta(`status-${app}`, { at: null, ok: null, error: null });
  const setStatus = (app, s) => setMeta(`status-${app}`, s);

  Object.assign(S, { getMeta, setMeta, deviceLabel, repoOf, roundsKey, syncKey, setSyncKey, getBase, setBase, getStatus, setStatus });
})();
