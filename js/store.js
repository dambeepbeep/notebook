// The whole notebook is one document in IndexedDB, on this device only.
let db;
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('daily-notebook', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
export const load = async () => {
  db = await open();
  // iOS can close the connection while the app is in the background.
  db.onclose = () => { db = null; };
  return new Promise((ok, no) => {
    const r = db.transaction('kv').objectStore('kv').get('state');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
};
const put = (state) => new Promise((ok, no) => {
  const tx = db.transaction('kv', 'readwrite');
  tx.objectStore('kv').put(state, 'state');
  tx.oncomplete = () => ok();
  tx.onerror = tx.onabort = () => no(tx.error);
});
export const save = async (state) => {
  try { if (!db) db = await open(); await put(state); }
  catch { db = await open(); await put(state); }
};
