// The CrazyGames host: gameplay and loading events, ads between rounds, two optional rewarded ads, the
// portal's mute setting, happytime. Only src/main.crazygames.ts imports this file, so none of it is in the
// normal build. With `sdk` null (script blocked, init failed) it installs a host with no ads at all.
import { audio } from '../../audio';
import { money } from '../../core/format';
import { store } from '../../core/store';
import { currentScreen, setLoopPaused } from '../../ui/app';
import { h } from '../../ui/dom';
import { isCleaning, pauseClean } from '../../ui/handson';
import { hubClockRunning } from '../../ui/hub';
import { icon } from '../../ui/icons';
import { modals } from '../../ui/modal';
import { toast } from '../../ui/toasts';
import { setPlatform, type OfferKind, type OfferOpts, type Platform } from '../index';
import { breakAllowed, createAdRunner, createGameplayTracker, type AdOutcome, type BreakClock } from './ads';
import type { Sdk } from './sdk';
import './crazygames.css';

const REWARD_GAP_MS = 60 * 1000;      // after a rewarded ad, the next offer waits at least this long
const MIN_TIP_OFFER = 5;              // a doubled tip smaller than this is not worth an ad

/** Set by vite.config.ts: false in the Basic Launch variant (npm run build:crazygames:basic), which ships
 * with no ad requests and no ad buttons at all. */
declare const __CG_ADS__: boolean;

interface Ads {
  busy(): boolean;
  breakPoint(): Promise<void>;
  offer(kind: OfferKind, opts: OfferOpts): HTMLElement | null;
}

/** Ads between rounds and the two optional rewarded offers. `firstPlayAt` reads when gameplay first began. */
function createAds(sdk: Sdk, firstPlayAt: () => number | null): Ads {
  const safe = (label: string, fn: () => void) => { try { fn(); } catch (e) { console.warn(`[crazygames] ${label}`, e); } };
  // ---- ads: one runner, a cover that swallows all input, the game frozen and (once an ad starts) muted
  let cover: HTMLElement | null = null;
  const swallow = (e: Event) => { e.stopPropagation(); e.preventDefault(); };
  const KEYS = ['keydown', 'keyup', 'keypress'] as const;
  const runner = createAdRunner({
    request: (type, cb) => sdk.ad.requestAd(type, cb),
    block(on) {
      if (on && !cover) {
        cover = h('div.cg-cover', { role: 'status', 'aria-live': 'polite' }, h('div.cg-cover-note', 'Ad break'));
        document.body.appendChild(cover);
        KEYS.forEach((k) => window.addEventListener(k, swallow, true));
      } else if (!on && cover) {
        cover.remove();
        cover = null;
        KEYS.forEach((k) => window.removeEventListener(k, swallow, true));
      }
    },
    pause(on) { setLoopPaused(on); pauseClean(on); },
    mute(on) { audio.mute('ad', on); },
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  });

  let lastAdAt: number | null = null;
  let lastRewardAt: number | null = null;
  let rewardedOff = false;            // the session has no rewarded ads (Basic Launch, kids mode, adblock)
  safe('adblock', () => { void sdk.ad.hasAdblock().then((blocked) => { if (blocked) rewardedOff = true; }).catch(() => undefined); });

  async function show(type: 'midgame' | 'rewarded'): Promise<AdOutcome> {
    const out = await runner.run(type);
    if (out.ok || out.code === 'stuck') lastAdAt = performance.now();
    return out;
  }

  // ---- the optional rewarded offers (a doubled tip, doubled earnings from the time away)
  function offer(kind: OfferKind, opts: OfferOpts): HTMLElement | null {
    if (rewardedOff || !(opts.amount > 0)) return null;
    if (kind === 'tip' && opts.amount < MIN_TIP_OFFER) return null;
    const now = performance.now();
    if (lastRewardAt !== null && now - lastRewardAt < REWARD_GAP_MS) return null;
    const label = kind === 'tip' ? 'Double the tip' : 'Double it';
    const b = h('button.btn.btn-ghost.btn-lg.btn-stack.cg-offer', { type: 'button' },
      h('span.row.gap-6', { style: 'justify-content:center' }, icon('play'), `${label} (+${money(opts.amount)})`),
      h('span.btn-sub', 'Watch a short ad'),
    ) as HTMLButtonElement;
    let used = false;
    b.addEventListener('click', async () => {
      if (used) return;
      used = true;
      b.disabled = true;
      const out = await show('rewarded');
      if (out.ok) {
        lastRewardAt = performance.now();
        safe('grant', () => opts.grant());
        b.replaceChildren(h('span.row.gap-6', { style: 'justify-content:center' }, icon('check'), kind === 'tip' ? 'Tip doubled' : 'Doubled'));
        b.classList.add('is-done');
        toast({ text: `+${money(opts.amount)} bonus`, kind: 'good', key: 'cg-offer' });
        return;
      }
      // no ad, no reward. The button goes away rather than stay clickable without effect.
      if (out.code === 'adsDisabled' || out.code === 'adblock') rewardedOff = true;
      b.remove();
      toast({
        text: out.code === 'adblock' ? 'Ads are blocked, so the bonus is not available' : 'No ad available right now. Try again later.',
        kind: 'info', key: 'cg-offer',
      });
    });
    return b;
  }

  return {
    busy: () => runner.busy(),
    async breakPoint() {
      if (!store.loaded || store.state.phase === 'school') return;
      const clock: BreakClock = { firstPlayAt: firstPlayAt(), lastAdAt };
      if (!breakAllowed(performance.now(), clock)) return;
      // the SDK reports cooldown, no fill, adblock or disabled ads through adError: the game just goes on
      await show('midgame');
    },
    offer,
  };
}

/** The game runs in an iframe on the portal: keep the wheel and the arrow keys from scrolling the page
 * around it (CrazyGames "common fixes"). Scrolling inside the game's own lists still works. Space is left
 * alone here: the clinic and the cleaning handle it themselves, and the clinic ignores a key that someone
 * else already cancelled. */
function installPageGuards(): void {
  const scrollsInside = (start: EventTarget | null, dy: number): boolean => {
    for (let el = start as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      const oy = getComputedStyle(el).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    return false;
  };
  window.addEventListener('wheel', (e) => { if (!scrollsInside(e.target, e.deltaY)) e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))) return;
    e.preventDefault();
  });
}

export function installCrazyGames(sdk: Sdk | null, playerName: string | null): void {
  installPageGuards();
  if (!sdk) {
    setPlatform({
      id: 'crazygames', directStart: true, playerName: () => null, loaded: () => undefined,
      breakPoint: () => Promise.resolve(), offer: () => null, celebrate: () => undefined,
    });
    return;
  }
  const safe = (label: string, fn: () => void) => { try { fn(); } catch (e) { console.warn(`[crazygames] ${label}`, e); } };

  // ---- the portal's own mute switch (also forced with ?muteAudio=true in local mode)
  const applyMute = (s: { muteAudio?: boolean } | undefined) => audio.mute('host', !!s?.muteAudio);
  safe('settings', () => {
    applyMute(sdk.game.settings);
    sdk.game.addSettingsChangeListener((s) => applyMute(s));
  });

  let firstPlayAt: number | null = null;
  const ads: Ads | null = __CG_ADS__ ? createAds(sdk, () => firstPlayAt) : null;

  // ---- gameplay start / stop, read from what is on screen a few times a second
  const tracker = createGameplayTracker((playing) => {
    if (playing && firstPlayAt === null) firstPlayAt = performance.now();
    safe('gameplay', () => { if (playing) sdk.game.gameplayStart(); else sdk.game.gameplayStop(); });
  });
  const playing = (): boolean => {
    if (ads?.busy() || document.hidden || modals.count > 0) return false;
    if (isCleaning()) return true;
    return currentScreen()?.name === 'hub' && hubClockRunning();
  };
  setInterval(() => tracker.update(playing(), performance.now()), 200);

  // ---- loading: the entry file sent loadingStart right after the SDK came up
  let loadingOpen = true;

  const impl: Platform = {
    id: 'crazygames',
    directStart: true,
    playerName: () => playerName,
    loaded() {
      if (!loadingOpen) return;
      loadingOpen = false;
      safe('loadingStop', () => sdk.game.loadingStop());
    },
    breakPoint: () => (ads ? ads.breakPoint() : Promise.resolve()),
    offer: (kind, opts) => (ads ? ads.offer(kind, opts) : null),
    celebrate() { safe('happytime', () => sdk.game.happytime()); },
  };
  setPlatform(impl);
}
