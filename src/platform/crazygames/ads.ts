// The ad flow of the CrazyGames build, kept free of the DOM and of the SDK object so it can be unit tested.
// One ad at a time. Whatever the SDK does (finishes, errors, throws, never answers, answers twice, answers
// late), the game always gets its input, clock and sound back, and a reward is only reported for an ad
// that started and finished inside its own request.
export type AdType = 'midgame' | 'rewarded';

export interface AdCallbacks {
  adStarted: () => void;
  adError: (error: { code?: string; message?: string } | undefined) => void;
  adFinished: () => void;
}

/** What the runner needs from the outside world. */
export interface AdEffects {
  request(type: AdType, callbacks: AdCallbacks): void;
  /** Cover the game so nothing can be clicked or typed. */
  block(on: boolean): void;
  /** Freeze the game clock and loops. */
  pause(on: boolean): void;
  /** Silence the game. Only called once an ad really started. */
  mute(on: boolean): void;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(id: unknown): void;
}

export type AdOutcome = { ok: true } | { ok: false; code: string };

export interface AdRunner {
  run(type: AdType): Promise<AdOutcome>;
  /** True from the request until the game is handed back. */
  busy(): boolean;
}

export const AD_START_TIMEOUT_MS = 8000;       // no answer at all from the SDK: give the game back
export const AD_MAX_MS = 4 * 60 * 1000;        // an ad that started but never reports its end

export function createAdRunner(fx: AdEffects, opts: { startTimeoutMs?: number; maxMs?: number } = {}): AdRunner {
  const startTimeout = opts.startTimeoutMs ?? AD_START_TIMEOUT_MS;
  const maxMs = opts.maxMs ?? AD_MAX_MS;
  let busy = false;

  function run(type: AdType): Promise<AdOutcome> {
    if (busy) return Promise.resolve({ ok: false, code: 'busy' });
    busy = true;
    return new Promise<AdOutcome>((resolve) => {
      let settled = false;      // the promise has an answer
      let showing = false;      // an ad is on screen right now (muted)
      let ended = false;        // adFinished or adError arrived: nothing after it counts
      let timer: unknown = null;
      const safe = (fn: () => void) => { try { fn(); } catch (e) { console.warn('[ads]', e); } };
      const arm = (ms: number, fn: () => void) => { if (timer !== null) fx.clearTimer(timer); timer = fx.setTimer(fn, ms); };
      const disarm = () => { if (timer !== null) { fx.clearTimer(timer); timer = null; } };
      const handBack = () => {
        disarm();
        if (showing) { showing = false; safe(() => fx.mute(false)); }
        safe(() => fx.pause(false));
        safe(() => fx.block(false));
        busy = false;
      };
      const settle = (o: AdOutcome) => {
        if (settled) return;
        settled = true;
        resolve(o);
      };

      safe(() => fx.block(true));
      safe(() => fx.pause(true));
      arm(startTimeout, () => {
        // the SDK never answered: hand the game back. A late adStarted still mutes and pauses again below.
        handBack();
        settle({ ok: false, code: 'timeout' });
      });

      const callbacks: AdCallbacks = {
        adStarted: () => {
          if (ended || showing) return;
          showing = true;
          if (settled) {
            // late start after the timeout: the game is running again, so stop it for the ad's duration
            busy = true;
            safe(() => fx.block(true));
            safe(() => fx.pause(true));
          }
          safe(() => fx.mute(true));
          arm(maxMs, () => { ended = true; handBack(); settle({ ok: false, code: 'stuck' }); });
        },
        adFinished: () => {
          if (ended) return;
          ended = true;
          const counted = showing || !settled;
          if (settled && !showing) return;          // finished without ever starting, after we gave up
          handBack();
          settle(counted ? { ok: true } : { ok: false, code: 'late' });
        },
        adError: (error) => {
          if (ended) return;
          ended = true;
          if (settled && !showing) return;
          handBack();
          settle({ ok: false, code: (error && typeof error.code === 'string' && error.code) || 'other' });
        },
      };

      try {
        fx.request(type, callbacks);
      } catch (e) {
        console.warn('[ads] request failed', e);
        ended = true;
        handBack();
        settle({ ok: false, code: 'other' });
      }
    });
  }

  return { run, busy: () => busy };
}

// ---------------------------------------------------------------- pacing of the ads between rounds
export interface BreakClock {
  /** When the player first got into gameplay this session (ms), or null if not yet. */
  firstPlayAt: number | null;
  /** When the last ad of any kind ended (ms), or null. */
  lastAdAt: number | null;
}

export const BREAK_WARMUP_MS = 2 * 60 * 1000;     // no ad between rounds in the first minutes of play
export const BREAK_GAP_MS = 3 * 60 * 1000;        // and never sooner than this after any other ad

/** Whether an ad may be asked for at a natural break right now. The SDK applies its own cooldown on top. */
export function breakAllowed(now: number, c: BreakClock): boolean {
  if (c.firstPlayAt === null || now - c.firstPlayAt < BREAK_WARMUP_MS) return false;
  if (c.lastAdAt !== null && now - c.lastAdAt < BREAK_GAP_MS) return false;
  return true;
}

// ---------------------------------------------------------------- gameplay start / stop reporting
/** Turns a per-tick "is the player playing" reading into start/stop calls: stop at once, start after a
 * short steady stretch (so a modal that flashes by does not produce a burst of events). */
export function createGameplayTracker(send: (playing: boolean) => void, steadyMs = 400) {
  let reported = false;
  let since: number | null = null;
  return {
    update(playing: boolean, now: number): void {
      if (!playing) {
        since = null;
        if (reported) { reported = false; send(false); }
        return;
      }
      if (reported) return;
      if (since === null) since = now;
      if (now - since >= steadyMs) { reported = true; send(true); }
    },
    get reported(): boolean { return reported; },
  };
}
