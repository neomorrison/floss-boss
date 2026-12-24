import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as sim from '../src/sim';
import { browserStorage, setStorageBackend, type StorageBackend } from '../src/core/storage';
import { saveGame, loadGame, listSlots, deleteSave, loadSettings, saveSettings } from '../src/core/save';
import { loadLegacy, saveLegacy } from '../src/core/legacy';
import { sdkStorage } from '../src/platform/crazygames/sdk';

function memory(): Map<string, string> & { api: { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } } {
  const m = new Map<string, string>() as ReturnType<typeof memory>;
  m.api = { getItem: (k) => (m.has(k) ? m.get(k)! : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); } };
  return m;
}
const game = (name: string) => sim.newGame({ name, avatar: 1, seed: 7, nowMs: 0 });

describe('a swapped storage backend (portal builds)', () => {
  let cloud: ReturnType<typeof memory>;
  let local: ReturnType<typeof memory>;
  let cookieWrites: string[];
  beforeEach(() => {
    cloud = memory();
    local = memory();
    cookieWrites = [];
    (globalThis as any).localStorage = local.api;
    (globalThis as any).document = { get cookie() { return ''; }, set cookie(v: string) { cookieWrites.push(v); } };
    (globalThis as any).location = { pathname: '/' };
  });
  afterEach(() => setStorageBackend(browserStorage));

  it('sends saves, settings and legacy to the backend and writes no cookie', () => {
    const backend: StorageBackend = { ...cloud.api, cookies: false };
    setStorageBackend(backend);
    const info = saveGame(game('Cloud'), 2);
    expect(info.local).toBe(true);
    expect(info.cookie).toBe(false);
    saveSettings({ ...loadSettings(), music: 0.1 });
    saveLegacy({ ...loadLegacy(), points: 3 });
    expect([...cloud.keys()].sort()).toEqual(['flossboss.legacy', 'flossboss.save.2', 'flossboss.settings']);
    expect(local.size).toBe(0);
    expect(cookieWrites).toEqual([]);
    expect(loadGame(2)?.player.name).toBe('Cloud');
    expect(listSlots()[1].head?.name).toBe('Cloud');
    expect(loadSettings().music).toBe(0.1);
    expect(loadLegacy().points).toBe(3);
    deleteSave(2);
    expect(loadGame(2)).toBeNull();
    expect(cookieWrites).toEqual([]);
  });

  it('CrazyGames Data module: falls back to this browser when the module throws, and reads that copy back', () => {
    let broken = false;
    const data = {
      getItem: (k: string) => { if (broken) throw new Error('dataModuleDisabled'); return cloud.api.getItem(k); },
      setItem: (k: string, v: string) => { if (broken) throw new Error('dataLimitExcedeed'); cloud.api.setItem(k, v); },
      removeItem: (k: string) => { if (broken) throw new Error('dataModuleDisabled'); cloud.api.removeItem(k); },
      clear: () => cloud.clear(),
    };
    setStorageBackend(sdkStorage({ data } as never));
    saveGame(game('Ann'), 1);
    expect(cloud.has('flossboss.save')).toBe(true);
    expect(local.size).toBe(0);

    broken = true;
    expect(saveGame(game('Bea'), 1).local).toBe(true);
    expect(local.has('flossboss.save')).toBe(true);
    expect(loadGame(1)?.player.name).toBe('Bea');

    // the module works again: the next save goes to it and the stale browser copy is dropped
    broken = false;
    saveGame(game('Cy'), 1);
    expect(local.has('flossboss.save')).toBe(false);
    expect(loadGame(1)?.player.name).toBe('Cy');
  });
});
