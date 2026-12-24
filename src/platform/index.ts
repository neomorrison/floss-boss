// Where the game is hosted. The game talks to its host through this small interface and nothing else.
// The default (`web`) does nothing at all, which is what the normal build ships. A portal build installs
// its own implementation from its own entry file before the game boots, so no portal code or text ever
// reaches the normal bundle.
export type BreakKind = 'clean' | 'day';
export type OfferKind = 'tip' | 'away';

export interface OfferOpts {
  /** The extra dollars on offer. */
  amount: number;
  /** Pay the extra out. Called at most once, and only when the host confirms the player earned it. */
  grant(): void;
}

export interface Platform {
  readonly id: string;
  /** True when a brand new player should land on the first practical card instead of the title and form. */
  readonly directStart: boolean;
  /** The name the host knows the player by, if any. */
  playerName(): string | null;
  /** The first playable screen is up. Safe to call more than once. */
  loaded(): void;
  /** A natural pause between rounds (a clean was paid out, a day report was read). Always resolves. */
  breakPoint(kind: BreakKind): Promise<void>;
  /** An optional extra the host can attach to a payout screen, or null when there is nothing to offer. */
  offer(kind: OfferKind, opts: OfferOpts): HTMLElement | null;
  /** A big win worth telling the host about (graduation, a promotion, the gala). */
  celebrate(): void;
}

const web: Platform = {
  id: 'web',
  directStart: false,
  playerName: () => null,
  loaded: () => undefined,
  breakPoint: () => Promise.resolve(),
  offer: () => null,
  celebrate: () => undefined,
};

let current: Platform = web;

export function setPlatform(p: Platform): void {
  current = p;
}

/** The active host. Looked up on every call so an implementation installed before boot is always used. */
export const platform: Platform = {
  get id() { return current.id; },
  get directStart() { return current.directStart; },
  playerName: () => current.playerName(),
  loaded: () => current.loaded(),
  breakPoint: (kind) => current.breakPoint(kind).catch(() => undefined),
  offer: (kind, opts) => { try { return current.offer(kind, opts); } catch { return null; } },
  celebrate: () => { try { current.celebrate(); } catch { /* ignore */ } },
};
