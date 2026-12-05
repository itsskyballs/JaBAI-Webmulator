/* SPDX-License-Identifier: MIT */
// JaBAI Webmulator — Persistent MIDP RecordStore (IndexedDB + localStorage) & TubOL Download Guard

const DB_NAME = 'JaBAI_RMS';
const DB_VERSION = 1;
const STORE_NAME = 'recordStores';
const LS_PREFIX = 'JaBAI_RMS_';
const LEGACY_LS_PREFIX = 'jabai-rms:';

export function installTubolDownloadGuard(globalObj = typeof globalThis !== 'undefined' ? globalThis : null) {
  if (!globalObj || globalObj.__tubolDownloadGuardInstalled) return;
  globalObj.__tubolDownloadGuardInstalled = true;

  const anchorProto = globalObj.HTMLAnchorElement?.prototype;
  if (anchorProto && typeof anchorProto.click === 'function') {
    const origClick = anchorProto.click;
    anchorProto.click = function guardedAnchorClick(...args) {
      const dl = typeof this.download === 'string' ? this.download.trim() : '';
      const href = typeof this.href === 'string' ? this.href : '';
      if (dl === 'download.bin' || (dl && href.startsWith('blob:'))) {
        console.warn('[TubOL Guard] Blocked unexpected anchor download:', { download: dl, href });
        return undefined;
      }
      return origClick.apply(this, args);
    };
  }

  const URLClass = globalObj.URL;
  if (URLClass && typeof URLClass.createObjectURL === 'function') {
    const origCreateObjectURL = URLClass.createObjectURL.bind(URLClass);
    URLClass.createObjectURL = function guardedCreateObjectURL(obj, ...rest) {
      if (obj && typeof obj === 'object' && obj.type === 'application/octet-stream' && Number(obj.size) < 102400 && !obj._jabaiInternalMedia) {
        console.warn('[TubOL Guard] Blocked <100KB application/octet-stream Blob URL:', { size: obj.size, type: obj.type });
        return 'about:blank';
      }
      return origCreateObjectURL(obj, ...rest);
    };
  }
}

export class RecordStoreManager {
  constructor() {
    this.cache = new Map();
    this.dirty = new Set();
    this.flushTimer = 0;
    this.dbPromise = null;
    this.ready = this._preloadIndexedDB();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', () => this.flush());
      document?.addEventListener?.('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flush(); });
    }
  }
  flush() {
    if (this.flushTimer) { clearTimeout(this.flushTimer); this.flushTimer = 0; }
    for (const key of this.dirty) {
      const payload = this.cache.get(key);
      if (payload) {
        this._writeLocalStorage(key, payload);
        void this._putIndexedDB(key, payload);
      }
    }
    this.dirty.clear();
  }

  _openDB() {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    this.dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'name' });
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

  async _preloadIndexedDB() {
    const db = await this._openDB();
    if (!db) return;
    await new Promise(resolve => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          for (const entry of req.result || []) {
            if (entry?.name && !this.cache.has(entry.name)) {
              this.cache.set(entry.name, { nextId: entry.nextId || 1, records: entry.records || [] });
            }
          }
          resolve();
        };
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  _readLocalStorage(name) {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(`${LS_PREFIX}${name}`) ?? localStorage.getItem(`${LEGACY_LS_PREFIX}${name}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _writeLocalStorage(name, payload) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(`${LS_PREFIX}${name}`, JSON.stringify(payload));
    } catch {}
  }

  _removeLocalStorage(name) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(`${LS_PREFIX}${name}`);
      localStorage.removeItem(`${LEGACY_LS_PREFIX}${name}`);
    } catch {}
  }

  async _putIndexedDB(name, payload) {
    const db = await this._openDB();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ name, nextId: payload.nextId, records: payload.records });
    } catch {}
  }

  async _deleteIndexedDB(name) {
    const db = await this._openDB();
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(name);
    } catch {}
  }

  load(name) {
    const key = String(name || '');
    if (this.cache.has(key)) return this.cache.get(key);
    const saved = this._readLocalStorage(key);
    if (saved) {
      this.cache.set(key, saved);
      return saved;
    }
    return null;
  }

  save(name, payload) {
    const key = String(name || '');
    const normalized = {
      nextId: payload?.nextId || 1,
      records: Array.isArray(payload?.records) ? payload.records : []
    };
    this.cache.set(key, normalized);
    this.dirty.add(key);
    if (!this.flushTimer && typeof setTimeout === 'function') {
      this.flushTimer = setTimeout(() => this.flush(), 150);
    }
  }

  delete(name) {
    const key = String(name || '');
    this.cache.delete(key);
    this._removeLocalStorage(key);
    void this._deleteIndexedDB(key);
  }

  openRecordStore(name, createIfNecessary = true, vmStores = null) {
    const key = String(name || '');
    let store = vmStores?.get(key);
    if (!store) {
      const saved = this.load(key);
      if (saved) {
        store = { name: key, records: new Map(saved.records || []), nextId: saved.nextId || 1 };
      } else if (!createIfNecessary) {
        return null;
      } else {
        store = { name: key, records: new Map(), nextId: 1 };
      }
      vmStores?.set(key, store);
    }
    return store;
  }
}

export const defaultRecordStoreManager = new RecordStoreManager();
