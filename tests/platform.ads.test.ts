import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  AD_MAX_MS, AD_START_TIMEOUT_MS, BREAK_GAP_MS, BREAK_WARMUP_MS, breakAllowed, createAdRunner, createGameplayTracker,
  type AdCallbacks, type AdEffects,
} from '../src/platform/crazygames/ads';

// A fake SDK: records what the runner does to the game and lets the test fire the callbacks by hand.
function rig(request?: (cb: AdCallbacks) => void) {
  const log: string[] = [];
  let cb: AdCallbacks | null = null;
  const fx: AdEffects = {
    request: (type, callbacks) => { log.push(`request:${type}`); cb = callbacks; request?.(callbacks); },
    block: (on) => log.push(`block:${on}`),
    pause: (on) => log.push(`pause:${on}`),
    mute: (on) => log.push(`mute:${on}`),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
  };
  const state = () => {
    const last = (k: string) => { const hit = [...log].reverse().find((l) => l.startsWith(k + ':')); return hit ? hit.endsWith('true') : false; };
    return { blocked: last('block'), paused: last('pause'), muted: last('mute') };
  };
  return { fx, log, state, cb: () => cb! };
}

describe('ad runner', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'warn').mockImplementation(() => undefined); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('blocks and pauses on request, mutes only when the ad starts, and hands everything back when it finishes', async () => {
    const r = rig();
    const runner = createAdRunner(r.fx);
    const p = runner.run('rewarded');
    expect(runner.busy()).toBe(true);
    expect(r.state()).toEqual({ blocked: true, paused: true, muted: false });
    r.cb().adStarted();
    expect(r.state()).toEqual({ blocked: true, paused: true, muted: true });
    r.cb().adFinished();
    await expect(p).resolves.toEqual({ ok: true });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
    expect(runner.busy()).toBe(false);
  });

  it('gives no reward and never mutes when the ad errors before starting', async () => {
    const r = rig();
    const runner = createAdRunner(r.fx);
    const p = runner.run('rewarded');
    r.cb().adError({ code: 'unfilled', message: 'no ad' });
    await expect(p).resolves.toEqual({ ok: false, code: 'unfilled' });
    expect(r.log).not.toContain('mute:true');
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
    expect(runner.busy()).toBe(false);
  });

  it('reports the SDK error codes as they come (adsDisabled, adblock, adCooldown) and "other" when there is none', async () => {
    for (const code of ['adsDisabled', 'adblock', 'adCooldown']) {
      const r = rig();
      const p = createAdRunner(r.fx).run('midgame');
      r.cb().adError({ code });
      await expect(p).resolves.toEqual({ ok: false, code });
    }
    const r = rig();
    const p = createAdRunner(r.fx).run('midgame');
    r.cb().adError(undefined);
    await expect(p).resolves.toEqual({ ok: false, code: 'other' });
  });

  it('unmutes and resumes when an ad errors after it started', async () => {
    const r = rig();
    const p = createAdRunner(r.fx).run('midgame');
    r.cb().adStarted();
    r.cb().adError({ code: 'other' });
    await expect(p).resolves.toEqual({ ok: false, code: 'other' });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
  });

  it('hands the game back when the SDK never answers', async () => {
    const r = rig();
    const runner = createAdRunner(r.fx);
    const p = runner.run('midgame');
    vi.advanceTimersByTime(AD_START_TIMEOUT_MS + 1);
    await expect(p).resolves.toEqual({ ok: false, code: 'timeout' });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
    expect(runner.busy()).toBe(false);
  });

  it('still mutes and pauses for an ad that starts after the timeout, without paying a reward', async () => {
    const r = rig();
    const runner = createAdRunner(r.fx);
    const p = runner.run('rewarded');
    vi.advanceTimersByTime(AD_START_TIMEOUT_MS + 1);
    await expect(p).resolves.toEqual({ ok: false, code: 'timeout' });
    r.cb().adStarted();
    expect(r.state()).toEqual({ blocked: true, paused: true, muted: true });
    expect(runner.busy()).toBe(true);
    r.cb().adFinished();
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
    expect(runner.busy()).toBe(false);
  });

  it('hands the game back when a started ad never reports its end', async () => {
    const r = rig();
    const p = createAdRunner(r.fx).run('midgame');
    r.cb().adStarted();
    vi.advanceTimersByTime(AD_MAX_MS + 1);
    await expect(p).resolves.toEqual({ ok: false, code: 'stuck' });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
  });

  it('survives a request that throws', async () => {
    const r = rig(() => { throw new Error('sdk gone'); });
    const runner = createAdRunner(r.fx);
    await expect(runner.run('midgame')).resolves.toEqual({ ok: false, code: 'other' });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
    expect(runner.busy()).toBe(false);
  });

  it('handles callbacks fired synchronously inside the request', async () => {
    const r = rig((cb) => cb.adError({ code: 'adCooldown' }));
    await expect(createAdRunner(r.fx).run('midgame')).resolves.toEqual({ ok: false, code: 'adCooldown' });
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
  });

  it('ignores repeated and out of order callbacks', async () => {
    const r = rig();
    const p = createAdRunner(r.fx).run('rewarded');
    r.cb().adStarted();
    r.cb().adStarted();
    r.cb().adFinished();
    r.cb().adFinished();
    r.cb().adError({ code: 'other' });
    r.cb().adStarted();
    await expect(p).resolves.toEqual({ ok: true });
    expect(r.log.filter((l) => l === 'mute:true')).toHaveLength(1);
    expect(r.state()).toEqual({ blocked: false, paused: false, muted: false });
  });

  it('refuses a second ad while one is in progress', async () => {
    const r = rig();
    const runner = createAdRunner(r.fx);
    const first = runner.run('midgame');
    await expect(runner.run('rewarded')).resolves.toEqual({ ok: false, code: 'busy' });
    expect(r.log.filter((l) => l.startsWith('request'))).toHaveLength(1);
    r.cb().adFinished();
    await expect(first).resolves.toEqual({ ok: true });
  });

  it('keeps going when an effect throws', async () => {
    const r = rig();
    r.fx.mute = () => { throw new Error('no audio'); };
    const p = createAdRunner(r.fx).run('midgame');
    r.cb().adStarted();
    r.cb().adFinished();
    await expect(p).resolves.toEqual({ ok: true });
    expect(r.state().blocked).toBe(false);
    expect(r.state().paused).toBe(false);
  });
});

describe('ads between rounds', () => {
  it('waits for the first minutes of play and keeps a gap after any ad', () => {
    expect(breakAllowed(10_000, { firstPlayAt: null, lastAdAt: null })).toBe(false);
    expect(breakAllowed(BREAK_WARMUP_MS - 1, { firstPlayAt: 0, lastAdAt: null })).toBe(false);
    expect(breakAllowed(BREAK_WARMUP_MS, { firstPlayAt: 0, lastAdAt: null })).toBe(true);
    const t = BREAK_WARMUP_MS + 60_000;
    expect(breakAllowed(t + BREAK_GAP_MS - 1, { firstPlayAt: 0, lastAdAt: t })).toBe(false);
    expect(breakAllowed(t + BREAK_GAP_MS, { firstPlayAt: 0, lastAdAt: t })).toBe(true);
  });
});

describe('gameplay tracker', () => {
  it('reports a start after a steady stretch, a stop at once, and nothing twice', () => {
    const sent: boolean[] = [];
    const t = createGameplayTracker((p) => sent.push(p), 400);
    t.update(false, 0);
    expect(sent).toEqual([]);
    t.update(true, 100);
    t.update(true, 300);
    expect(sent).toEqual([]);
    t.update(true, 500);
    expect(sent).toEqual([true]);
    t.update(true, 900);
    expect(sent).toEqual([true]);
    t.update(false, 1000);
    expect(sent).toEqual([true, false]);
    t.update(false, 1200);
    expect(sent).toEqual([true, false]);
  });

  it('does not report a start for a flicker', () => {
    const sent: boolean[] = [];
    const t = createGameplayTracker((p) => sent.push(p), 400);
    t.update(true, 0);
    t.update(false, 200);
    t.update(true, 300);
    t.update(true, 600);
    expect(sent).toEqual([]);
    t.update(true, 700);
    expect(sent).toEqual([true]);
  });
});
