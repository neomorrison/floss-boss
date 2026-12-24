/// <reference path="./crazygames-sdk-v3.d.ts" />
// CrazyGames SDK v3: start-up and the cloud save backend. This file must not import any game module:
// the entry file runs it before the game's own modules load (they read settings as soon as they load).
import type { StorageBackend } from '../../core/storage';

export type Sdk = CrazyGames.SDK;

const INIT_TIMEOUT_MS = 12000;

/**
 * Initialise the SDK that index.html loaded from the CrazyGames CDN. Resolves with the SDK when it is
 * usable (on CrazyGames, or its local test mode on localhost), and with null when it is not: the script
 * was blocked or failed to load, init failed or hung, or the page runs on a domain where the SDK disables
 * itself. With null the game still runs, without ads or cloud saves.
 */
export async function initSdk(): Promise<Sdk | null> {
  const sdk = (window as Partial<Window>).CrazyGames?.SDK;
  if (!sdk) {
    console.warn('[crazygames] SDK script not available: running without it');
    return null;
  }
  try {
    await Promise.race([
      sdk.init(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('init timed out')), INIT_TIMEOUT_MS)),
    ]);
  } catch (e) {
    console.warn('[crazygames] SDK init failed: running without it', e);
    return null;
  }
  const env = sdk.environment;
  if (env !== 'crazygames' && env !== 'local') {
    console.warn(`[crazygames] SDK environment is "${env}": running without it`);
    return null;
  }
  return sdk;
}

/** localStorage only, no cookies: what the portal build uses when the SDK is not usable. */
export const localOnly: StorageBackend = {
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => { localStorage.setItem(k, v); },
  removeItem: (k) => { localStorage.removeItem(k); },
  cookies: false,
};

/**
 * Saves through the SDK's Data module, so progress follows the player's CrazyGames account across devices
 * (the module keeps guests' data in the browser by itself). If a call throws (the 1 MB limit, the module
 * switched off for the game), the value goes to localStorage instead so nothing is lost in this browser.
 */
export function sdkStorage(sdk: Sdk): StorageBackend {
  const local = (fn: () => string | null | void): string | null => { try { return fn() ?? null; } catch { return null; } };
  return {
    cookies: false,
    getItem(k) {
      try {
        const v = sdk.data.getItem(k);
        if (v !== null && v !== undefined) return v;
      } catch (e) {
        console.warn('[crazygames] data.getItem', e);
      }
      return local(() => localStorage.getItem(k));
    },
    setItem(k, v) {
      try {
        sdk.data.setItem(k, v);
        // a copy written while the Data module was failing would shadow nothing now: drop it
        local(() => localStorage.removeItem(k));
      } catch (e) {
        console.warn('[crazygames] data.setItem', e);
        localStorage.setItem(k, v);
      }
    },
    removeItem(k) {
      try { sdk.data.removeItem(k); } catch (e) { console.warn('[crazygames] data.removeItem', e); }
      local(() => localStorage.removeItem(k));
    },
  };
}
