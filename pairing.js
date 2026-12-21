/* Loaded only by the extension worker. Never expose a device getter over IPC.
   A non-exportable CryptoKey is usable by the extension origin, not a defence
   against a fully compromised browser profile. */
function createPairingVault(boardKey) {
  'use strict';
  const database = 'bvr-pairing-' + boardKey;
  const store = 'devices';
  const encoder = new TextEncoder();
  const unavailable = () => Error('Device unavailable. Retry Website connection.');
  const valid = device => typeof device === 'string' && /^[A-Za-z0-9_-]{43}$/.test(device);
  const current = async () => (await chrome.storage.local.get(boardKey))[boardKey];

  // Finish the transaction, including durable write, before changing the pointer.
  function transact(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(database, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(store);
      open.onerror = () => reject(unavailable());
      open.onsuccess = () => {
        const db = open.result;
        try {
          const options = mode === 'readwrite' ? {durability:'strict'} : undefined;
          const tx = db.transaction(store, mode, options);
          tx.onabort = () => reject(unavailable());
          const request = operation(tx.objectStore(store));
          tx.oncomplete = () => resolve(request?.result);
        } catch { reject(unavailable()); }
        finally { db.close(); }
      };
    });
  }

  // Never bind to the site hostname, display name or version. These may change
  // on upgrade. Older code pairings learn their stable owner only after a GET.
  function params(profile, owner, iv) {
    const context = [1, boardKey, profile.credentialId, profile.link, profile.dev === true, owner];
    return {name:'AES-GCM', iv, additionalData:encoder.encode(JSON.stringify(context))};
  }
  async function read(profile) {
    const id = profile?.credentialId;
    if (!profile?.link || !id) throw unavailable();
    const row = await transact('readonly', s => s.get(id));
    if (!row || row.key?.extractable !== false ||
        row.owner !== (profile.owner ?? null)) throw unavailable();
    const bytes = await crypto.subtle.decrypt(params(profile, row.owner, row.iv), row.key, row.data);
    const device = new TextDecoder().decode(bytes);
    if (!valid(device)) throw unavailable();
    return device;
  }
  async function deviceFor(profile) {
    try {
      const device = await read(profile);
      const board = await current(), active = board?.profile;
      if (board?.enabled && active?.link === profile.link && active.dev === profile.dev &&
          active.credentialId === profile.credentialId && active.owner === profile.owner) return device;
    } catch { /* Do not surface storage or cryptographic internals to the caller. */ }
    throw unavailable();
  }

  // All mutations, including cleanup, share the worker's existing serial queue.
  // Read the committed pointer even after a failed write: it may have succeeded.
  async function prune() {
    try {
      const board = await current();
      const keep = board?.enabled && board.profile?.credentialId;
      // A damaged or temporarily unreadable pointer is not a disconnect.
      // Keep recoverable records until a valid pointer or explicit unpair.
      if (keep) await read(board.profile);
      else if (board?.enabled && board.profile?.link && !valid(board.profile.device)) return;
      if (!keep && indexedDB.databases &&
          !(await indexedDB.databases()).some(db => db.name === database)) return;
      await transact('readwrite', s => {
        const request = s.getAllKeys();
        request.onsuccess = () => {
          for (const id of request.result) if (id !== keep) s.delete(id);
        };
      });
    } catch { /* Retry cleanup at startup. Never roll back a committed pairing. */ }
  }

  // Use a fresh key and record for each pairing. Keep the old credential until
  // the single local settings write binds the new profile and its library.
  async function save(profile, device, commit) {
    if (!valid(device) || !profile.link || 'device' in profile) throw unavailable();
    const next = {...profile, credentialId:crypto.randomUUID()};
    const owner = profile.owner ?? null;
    const key = await crypto.subtle.generateKey({name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt(params(next, owner, iv), key, encoder.encode(device));
    try {
      await transact('readwrite', s => s.add({key, iv, data, owner}, next.credentialId));
      if (await read(next) !== device) throw unavailable();
      await commit(next);
      return next;
    } finally { await prune(); }
  }

  async function migrate(legacy) {
    const {device, ...profile} = legacy;
    if (profile.credentialId) throw unavailable();
    return save(profile, device, async next => {
      const board = await current(), active = board?.profile;
      if (!board?.enabled || active?.link !== profile.link || active.device !== device ||
          active.credentialId || active.dev !== profile.dev || active.owner !== profile.owner)
        throw unavailable();
      // Preserve current settings, including consent and the legacy ownership book.
      const {device:removed, ...clean} = active;
      await chrome.storage.local.set({[boardKey]:{...board, profile:{...clean, credentialId:next.credentialId}}});
    });
  }
  async function maintain() {
    const board = await current();
    if (board?.enabled && board.profile && Object.hasOwn(board.profile,'device'))
      await migrate(board.profile);
    else await prune();
  }
  return {save, migrate, deviceFor, maintain, prune};
}
