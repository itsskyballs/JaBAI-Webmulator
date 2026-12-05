/* SPDX-License-Identifier: MIT */
// Uyab Mobile — EMI Storage Daemon (IndexedDB + in-memory media gallery for Camera photos & 3gp videos)

const MEDIA_DB = 'Uyab_EMI_Media';
const MEDIA_STORE = 'media';

export class EmiStorageDaemon {
  constructor() {
    this.items = [];
    this.dbPromise = null;
    this.ready = this._loadAll();
  }

  _openDB() {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    this.dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(MEDIA_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(MEDIA_STORE)) {
            db.createObjectStore(MEDIA_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async _loadAll() {
    const db = await this._openDB();
    if (!db) return;
    await new Promise(resolve => {
      try {
        const tx = db.transaction(MEDIA_STORE, 'readonly');
        const req = tx.objectStore(MEDIA_STORE).getAll();
        req.onsuccess = () => {
          this.items = (req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async saveMedia(item) {
    const entry = {
      id: item.id || `emi_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: item.kind || 'photo',
      name: item.name || (item.kind === 'video' ? `VID_${Date.now()}.3gp` : `IMG_${Date.now()}.jpg`),
      mime: item.mime || (item.kind === 'video' ? 'video/3gpp' : 'image/jpeg'),
      dataUrl: item.dataUrl,
      width: item.width || 160,
      height: item.height || 120,
      createdAt: Date.now()
    };
    this.items.unshift(entry);
    const db = await this._openDB();
    if (db) {
      try {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).put(entry);
      } catch {}
    }
    return entry;
  }

  async deleteMedia(id) {
    this.items = this.items.filter(x => x.id !== id);
    const db = await this._openDB();
    if (db) {
      try {
        const tx = db.transaction(MEDIA_STORE, 'readwrite');
        tx.objectStore(MEDIA_STORE).delete(id);
      } catch {}
    }
  }

  listMedia() {
    return this.items;
  }
}
