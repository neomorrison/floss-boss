// Key/value storage behind the save system. The default backend is the browser's localStorage (looked up
// on every call, so tests can stub it) with the cookie backup switched on. A portal build can swap the
// backend before the game boots: see setStorageBackend.
export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  /** Whether the save system may also write its compact cookie backup. */
  readonly cookies: boolean;
}

export const browserStorage: StorageBackend = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => { localStorage.setItem(k, v); },
  removeItem: (k) => { localStorage.removeItem(k); },
  cookies: true,
};

let backend: StorageBackend = browserStorage;

export function setStorageBackend(b: StorageBackend): void {
  backend = b;
}

/** The active backend. Calls can throw (private mode, quota): callers keep their own try/catch. */
export const storage = {
  getItem: (k: string): string | null => backend.getItem(k),
  setItem: (k: string, v: string): void => backend.setItem(k, v),
  removeItem: (k: string): void => backend.removeItem(k),
  get cookies(): boolean { return backend.cookies; },
};
