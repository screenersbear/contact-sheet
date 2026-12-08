// Sync between devices, part 2 of 5: the one file that talks to GitHub
// (Rounds' data/github.js, for every notebook). Reads and writes one file in
// the private sync repository through GitHub's contents API, with the key
// given once (cfg: { repo, token, device }). A file that hasn't changed since
// the last look is answered "not modified", which costs nothing against
// GitHub's limits, so looking every few seconds is fine.
// The master copy: tools/sync.py shared copies it into each notebook.
(function () {
  'use strict';
  const S = (window.DFSyncParts = window.DFSyncParts || {});
  const GITHUB = 'https://api.github.com';

  class SyncError extends Error {
    constructor(message, kind) {
      super(message);
      this.kind = kind; // offline, auth, repo, server
    }
  }

  async function call(cfg, path, { accept = 'application/vnd.github+json', etag = null, ...opts } = {}) {
    const headers = { Authorization: `Bearer ${cfg.token}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28' };
    if (opts.body) headers['Content-Type'] = 'application/json';
    if (etag) headers['If-None-Match'] = etag;
    try {
      return await fetch(`${GITHUB}${path}`, { cache: 'no-store', ...opts, headers });
    } catch (e) {
      throw new SyncError("Couldn't reach GitHub. It tries again once you're online.", 'offline');
    }
  }

  function explain(res, cfg) {
    if (res.status === 401) return new SyncError('GitHub turned the key down. If it expired or was deleted, make a new one and paste it in.', 'auth');
    if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') return new SyncError('GitHub asked to slow down. It tries again in a few minutes.', 'server');
    if (res.status === 403) return new SyncError(`The key isn't allowed to change ${cfg.repo}. Give it Contents: Read and write for that repository.`, 'auth');
    if (res.status === 404) return new SyncError(`GitHub can't find ${cfg.repo}, or the key can't see it.`, 'repo');
    return new SyncError(`GitHub answered with an error (${res.status}). It tries again by itself.`, 'server');
  }

  // Base64 of bytes (a picture) or of UTF-8 text, as GitHub wants it (names
  // can have accents), and back.
  function bytesToBase64(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const base64ToBytes = (b64) => Uint8Array.from(atob(String(b64).replace(/\s/g, '')), (c) => c.charCodeAt(0));
  const toBase64 = (text) => bytesToBase64(new TextEncoder().encode(text));
  const fromBase64 = (b64) => new TextDecoder().decode(base64ToBytes(b64));

  // The last answer for each file, kept while the page is open, for "not modified".
  const seen = new Map();
  const forget = () => seen.clear();

  // A file's text and version ({ sha, text }); text null when there's no file
  // yet (the repository is there). No repository, or no key for it, throws.
  async function readFile(cfg, name) {
    const path = `/repos/${cfg.repo}/contents/${name}`;
    const was = seen.get(`${cfg.repo}/${name}`);
    const res = await call(cfg, path, { etag: was ? was.etag : null });
    if (res.status === 304 && was) return { sha: was.sha, text: was.text };
    if (res.status === 404) {
      const repo = await call(cfg, `/repos/${cfg.repo}`);
      if (repo.ok) return { sha: null, text: null };
      throw explain(repo, cfg);
    }
    if (!res.ok) throw explain(res, cfg);
    const meta = await res.json();
    let text;
    if (meta.encoding === 'base64' && meta.content) text = fromBase64(meta.content);
    else {
      // Over 1 MB GitHub leaves the content out; ask for the file itself.
      const raw = await call(cfg, path, { accept: 'application/vnd.github.raw' });
      if (!raw.ok) throw explain(raw, cfg);
      text = await raw.text();
    }
    const etag = res.headers.get('etag');
    if (etag) seen.set(`${cfg.repo}/${name}`, { etag, sha: meta.sha, text });
    return { sha: meta.sha, text };
  }

  // Writes a file on top of the version read (sha). Its new version, or null
  // when another device wrote first (read again, then try again).
  async function writeFile(cfg, name, text, sha) {
    const body = { message: `Sync from ${cfg.device || 'a device'}`, content: toBase64(text) };
    if (sha) body.sha = sha;
    const res = await call(cfg, `/repos/${cfg.repo}/contents/${name}`, { method: 'PUT', body: JSON.stringify(body) });
    if (res.status === 409 || res.status === 422) return null;
    if (!res.ok) throw explain(res, cfg);
    seen.delete(`${cfg.repo}/${name}`);
    return (await res.json()).content.sha;
  }

  // A picture, written once and never changed after (sync-photos.js): true
  // when it's in the repository (written now, or there already), false when
  // another write landed at the same moment (it's tried again next turn).
  async function putBytes(cfg, name, bytes) {
    const body = { message: `Photo from ${cfg.device || 'a device'}`, content: bytesToBase64(bytes) };
    const res = await call(cfg, `/repos/${cfg.repo}/contents/${name}`, { method: 'PUT', body: JSON.stringify(body) });
    if (res.status === 409) return false;
    if (res.ok || res.status === 422) return true; // 422: a file of that name is there already
    throw explain(res, cfg);
  }
  // A picture's bytes, or null while no device has sent it yet.
  async function getBytes(cfg, name) {
    const res = await call(cfg, `/repos/${cfg.repo}/contents/${name}`, { accept: 'application/vnd.github.raw' });
    if (res.status === 404) return null;
    if (!res.ok) throw explain(res, cfg);
    return new Uint8Array(await res.arrayBuffer());
  }

  Object.assign(S, { SyncError, toBase64, fromBase64, bytesToBase64, base64ToBytes, readFile, writeFile, putBytes, getBytes, forget });
})();
