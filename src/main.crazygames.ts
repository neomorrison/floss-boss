// Entry point of the CrazyGames build (npm run build:crazygames). The normal build never loads this file.
// Order matters: the SDK and the save backend come first, the game's own modules load after them.
import { setStorageBackend } from './core/storage';
import { initSdk, localOnly, sdkStorage } from './platform/crazygames/sdk';
import './platform/crazygames/fonts.css';

async function start(): Promise<void> {
  const sdk = await initSdk();
  setStorageBackend(sdk ? sdkStorage(sdk) : localOnly);
  let name: string | null = null;
  if (sdk) {
    try { sdk.game.loadingStart(); } catch { /* ignore */ }
    try {
      // guests, slow and failed lookups play under a default name
      const user = sdk.user.isUserAccountAvailable
        ? await Promise.race([sdk.user.getUser(), new Promise<null>((r) => setTimeout(() => r(null), 3000))])
        : null;
      name = user?.username ?? null;
    } catch { /* ignore */ }
  }
  const [{ installCrazyGames }, { boot }] = await Promise.all([import('./platform/crazygames/platform'), import('./boot')]);
  installCrazyGames(sdk, name);
  boot();
}

void start();
