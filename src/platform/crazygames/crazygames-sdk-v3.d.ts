/**
 * TypeScript declarations for the CrazyGames HTML5 SDK v3.
 *
 * Load the SDK with `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>`, then add this file to your project
 * (for example next to your sources, or with `/// <reference path="crazygames-sdk-v3.d.ts" />`) to type `window.CrazyGames.SDK`.
 * The latest version is always at https://sdk.crazygames.com/crazygames-sdk-v3.d.ts and the docs at https://docs.crazygames.com/sdk/intro/
 *
 * Every method that returns a Promise rejects with an {@link CrazyGames.SDKError}. When the SDK runs in the `disabled` environment
 * (any domain other than CrazyGames and localhost), `init()` still resolves, but reading any module (`ad`, `user`, ...) throws.
 */
declare namespace CrazyGames {
  /** The SDK, available as `window.CrazyGames.SDK` once the script has loaded. */
  const SDK: SDK;

  interface SDK {
    /**
     * Initializes the SDK, which is unusable until the returned Promise resolves. Await it before the game starts, for example on
     * the loading screen. It also preloads the data of the `data` module.
     * @see https://docs.crazygames.com/sdk/intro/#getting-started
     */
    init(): Promise<void>;
    /**
     * Where the SDK runs:
     * - `crazygames`: on CrazyGames, where everything works.
     * - `local`: on localhost or 127.0.0.1, or with the `?useLocalSdk=true` query parameter. Ads show an overlay text instead and
     *   events are logged to the console.
     * - `disabled`: on any other domain. `init()` resolves, but reading any module (`ad`, `user`, ...) throws, so check the
     *   environment after `init()` before using them.
     * - `uninitialized`: `init()` hasn't finished yet.
     * @see https://docs.crazygames.com/sdk/intro/#development-testing
     */
    readonly environment: Environment;
    /** Video ads and adblock detection. */
    readonly ad: AdModule;
    /** Banner ads. */
    readonly banner: BannerModule;
    /** Game events, settings and multiplayer features. */
    readonly game: GameModule;
    /** The CrazyGames account of the player. */
    readonly user: UserModule;
    /** Player data that is saved to the CrazyGames account and synced across devices. */
    readonly data: DataModule;
    /** Tracking of in-game purchases. */
    readonly analytics: AnalyticsModule;
  }

  type Environment = 'crazygames' | 'local' | 'disabled' | 'uninitialized';

  /**
   * The SDK's error format: a Promise method rejects with an object like `{ code: 'userAlreadySignedIn', message: 'The user is already signed in' }`.
   * The docs list the codes each method can return.
   */
  interface SDKError {
    code: string;
    message: string;
  }

  // ad

  /** `midgame`: at natural breaks, like after a death or a finished level. `rewarded`: the player chooses to watch it for a reward. */
  type AdType = 'midgame' | 'rewarded';

  /**
   * - `adsDisabled`: there are no ads in this session, for example during a Basic Launch, in Kids mode, or for midgame ads in offline mode.
   * - `unfilled`: there was no ad to show.
   * - `adblock`: the player uses an adblocker.
   * - `adCooldown`: the ad was requested too soon after the previous one. Midgame ads usually need 3 minutes in between.
   * - `other`: anything else.
   */
  type AdErrorCode = 'adsDisabled' | 'unfilled' | 'adblock' | 'adCooldown' | 'other';

  interface AdError {
    code: AdErrorCode;
    message: string;
  }

  interface AdCallbacks {
    /** The ad started: mute the audio and pause the game. */
    adStarted: () => void;
    /** The ad couldn't be shown, which also happens when no ad is available: resume the game and unmute it. */
    adError: (error: AdError) => void;
    /** The ad finished: resume the game and unmute it. For a rewarded ad, give the reward. */
    adFinished: () => void;
  }

  interface AdModule {
    /**
     * Shows a video ad. Pause the game and mute it in `adStarted`, and resume it in both `adFinished` and `adError`.
     * @see https://docs.crazygames.com/sdk/video-ads/
     */
    requestAd(adType: AdType, callbacks: AdCallbacks): void;
    /**
     * Whether the player uses an adblocker. The detection isn't foolproof, so the game must still work with an adblocker.
     * @see https://docs.crazygames.com/sdk/video-ads/#adblock-detection
     */
    hasAdblock(): Promise<boolean>;
  }

  // banner

  /**
   * A static banner. `id` is the id of a container element, sized exactly like the banner, that is already on the page.
   * The sizes are 728x90, 300x250, 320x50, 468x60 and 320x100.
   */
  interface BannerRequest {
    id: string;
    width: number;
    height: number;
  }

  /** Banner methods reject with these codes, and with the id of the banner's container. */
  type BannerErrorCode =
    | 'bannersDisabled'
    | 'unfilled'
    | 'missingId'
    | 'notVisible'
    | 'notCreated'
    | 'noAvailableSizes'
    | 'noAvailableSize'
    | 'videoAdPlaying'
    | 'invalidSize'
    | 'bannerCooldown'
    | 'maxRefreshReached'
    | 'other';

  interface BannerError {
    code: BannerErrorCode;
    message: string;
    containerId?: string;
  }

  /**
   * CrazyGames refreshes visible banners by itself. There must be at least 20 seconds between two requests for the same container,
   * and the banner must be fully inside the game window.
   * @see https://docs.crazygames.com/sdk/banners/
   */
  interface BannerModule {
    /** Renders a banner of the given size in the container. Rejects with a {@link BannerError}. */
    requestBanner(banner: BannerRequest): Promise<void>;
    /**
     * Fills the container with the largest banner that fits and centers it. The container must have a size. Rejects with a
     * {@link BannerError}, `noAvailableSizes` when no banner fits.
     */
    requestResponsiveBanner(containerId: string): Promise<void>;
    /** Removes the banner from the container. Clear banners after hiding them, so they don't flash when new ones are requested. */
    clearBanner(containerId: string): void;
    clearAllBanners(): void;
  }

  // game

  interface GameSettings {
    /** Disable the in-game chat. Force it locally with `?disableChat=true`. */
    disableChat: boolean;
    /** Mute all the game audio, whatever the game's own audio setting is. Force it locally with `?muteAudio=true`. */
    muteAudio: boolean;
  }

  type SettingsChangeListener = (newSettings: GameSettings) => void;

  type JoinRoomListener = (inviteParams: { [key: string]: string }) => void;

  /**
   * A room is the place where the player plays or waits, like a lobby or a match. It doesn't need to exist on a server.
   * Send the fields alone or together, for example `{ isJoinable: false }` when the room is full.
   */
  interface UpdateRoomInput {
    /** Unique across regions, for example the room id joined with the region id. */
    roomId?: string;
    /** Whether the player can invite others to the room, or be joined by them. */
    isJoinable?: boolean;
    /** Passed to the players that join through an invite or through the player's profile. */
    inviteParams?: { [key: string]: string } | null;
  }

  /** The codes of the errors that game methods throw, like `invalidArguments` from `updateRoom`. */
  type GameErrorCode = 'invalidRoomId' | 'invalidArguments' | 'unexpectedError';

  interface GameModule {
    /**
     * The settings to respect. Respecting `muteAudio` is required.
     * @see https://docs.crazygames.com/sdk/game/#game-settings
     */
    readonly settings: GameSettings;
    /**
     * When true, send the player straight into a joinable multiplayer game, without menus.
     * @see https://docs.crazygames.com/sdk/game/#instant-multiplayer
     */
    readonly isInstantMultiplayer: boolean;
    /**
     * True when the player plays a downloaded copy in the CrazyGames app, maybe without internet. Hide the multiplayer,
     * leaderboards and purchases then.
     * @see https://docs.crazygames.com/sdk/game/#offline-mode
     */
    readonly isOfflineMode: boolean;
    /**
     * The params of the invite link the game was opened with, or null. Read them when the game starts.
     * @see https://docs.crazygames.com/sdk/game/#invite-link
     */
    readonly inviteParams: { [key: string]: string } | null;
    /**
     * Celebrates a notable moment on the website, like beating a boss or a new highscore. Use it sparingly, not for every level.
     * @see https://docs.crazygames.com/sdk/game/#happy-time
     */
    happytime(): void;
    /**
     * Call whenever the player starts or resumes playing: game start, resume, revive, next level.
     * @see https://docs.crazygames.com/sdk/game/#gameplay-startstop
     */
    gameplayStart(): void;
    /**
     * Call on every break: menu, end of a level, pause. Not when the player switches tabs, CrazyGames handles that.
     * @see https://docs.crazygames.com/sdk/game/#gameplay-startstop
     */
    gameplayStop(): void;
    /** @see https://docs.crazygames.com/sdk/game/#game-loading-startstop */
    loadingStart(): void;
    /** @see https://docs.crazygames.com/sdk/game/#game-loading-startstop */
    loadingStop(): void;
    /**
     * Reports how much of the game the player has completed, as an integer from 0 to 100. Throws when it isn't one.
     * @see https://docs.crazygames.com/sdk/game/#game-completion-percentage
     */
    reportGameCompletedPercentage(percentage: number): void;
    /**
     * Returns a CrazyGames link that opens the game with these params, which the invited player reads from `inviteParams`.
     * @see https://docs.crazygames.com/sdk/game/#invite-link
     */
    inviteLink(params: { [key: string]: string }): string;
    /**
     * @deprecated Use `updateRoom` instead.
     * @see https://docs.crazygames.com/sdk/game/#invite-button
     */
    showInviteButton(params: { [key: string]: string }): string;
    /** @see https://docs.crazygames.com/sdk/game/#invite-button */
    hideInviteButton(): void;
    /** One param of the invite link the game was opened with, or null. */
    getInviteParam(name: string): string | null;
    addSettingsChangeListener(listener: SettingsChangeListener): void;
    removeSettingsChangeListener(listener: SettingsChangeListener): void;
    /**
     * Tells CrazyGames which room the player is in, so friends can join them.
     * @see https://docs.crazygames.com/sdk/game/#room-data
     */
    updateRoom(params: UpdateRoomInput): void;
    /** Call when the player leaves the room. */
    leftRoom(): void;
    /**
     * Called when the player, already in the game, joins a friend from a notification, an invite link or the friends list.
     * @see https://docs.crazygames.com/sdk/game/#room-join-listener
     */
    addJoinRoomListener(listener: JoinRoomListener): void;
    removeJoinRoomListener(listener: JoinRoomListener): void;
    /**
     * Data about the player's game state, like `{ level: 12 }`, attached to the feedback the players send you.
     * @see https://docs.crazygames.com/sdk/game/#game-context
     */
    setGameContext(context: Record<string, unknown> | null): void;
    clearGameContext(): void;
  }

  // user

  interface User {
    /** Don't use this for authentication, use `getUserToken` instead. */
    __dangerousUserId: string;
    /** 6 to 20 letters, digits, dots and underscores. */
    username: string;
    profilePictureUrl: string;
  }

  /** In the ua-parser-js format. */
  interface Software {
    name?: string;
    version?: string;
  }

  type DeviceType = 'mobile' | 'tablet' | 'desktop';

  interface Device {
    type: DeviceType;
  }

  /** `google_play_store` and `apple_store` are the CrazyGames app. */
  type ApplicationType = 'google_play_store' | 'apple_store' | 'pwa' | 'web';

  interface SystemInfo {
    /** For example `US`. */
    countryCode: string;
    /** For example `en-US`. Use it to pick the game's language. */
    locale: string;
    browser?: Software;
    os?: Software;
    device?: Device;
    applicationType?: ApplicationType;
  }

  /** Called with the user when the player logs in. Logging out reloads the page instead. */
  type AuthListener = (user?: User | null) => void;

  interface AccountLinkPromptResponse {
    response: 'yes' | 'no';
  }

  /** `page` starts at 1, `size` is at most 50. */
  interface ListFriendsOptions {
    page: number;
    size: number;
  }

  interface Friend {
    id: string;
    username: string;
    profilePictureUrl: string;
  }

  interface FriendsPage {
    friends: Friend[];
    page: number;
    size: number;
    hasMore: boolean;
    total: number;
  }

  /**
   * `IN_GAME_AUTH` is recommended, its keys are at https://userportal.crazygames.com/.well-known/jwks.json. `IN_GAME_AUTH_LEGACY`
   * is the default, its key is at https://sdk.crazygames.com/publicKey.json.
   */
  type SigningKeyType = 'IN_GAME_AUTH' | 'IN_GAME_AUTH_LEGACY';

  interface GetUserTokenOptions {
    /** Use the same key in every call, the SDK caches the token. */
    signingKeyType?: SigningKeyType;
  }

  interface UserModule {
    /**
     * Whether CrazyGames accounts are available. False when the game is embedded on other sites, so check it before using any
     * account feature. Force it locally with `?user_account_available=false`.
     * @see https://docs.crazygames.com/sdk/user/#check-availability
     */
    readonly isUserAccountAvailable: boolean;
    /** @see https://docs.crazygames.com/sdk/user/#system-info */
    readonly systemInfo: SystemInfo;
    /**
     * Opens the CrazyGames sign in popup and resolves with the user. Rejects with `showAuthPromptInProgress`, `userAlreadySignedIn`
     * or `userCancelled`.
     * @see https://docs.crazygames.com/sdk/user/#auth-prompt
     */
    showAuthPrompt(): Promise<User | null>;
    /**
     * Asks the player to link their CrazyGames account to their account in your game. Rejects with `showAccountLinkPromptInProgress`
     * or `userNotAuthenticated`.
     * @see https://docs.crazygames.com/sdk/user/#account-link-prompt
     */
    showAccountLinkPrompt(): Promise<AccountLinkPromptResponse>;
    /**
     * The logged in user, or null for a guest.
     * @see https://docs.crazygames.com/sdk/user/#get-current-user
     */
    getUser(): Promise<User | null>;
    /** @see https://docs.crazygames.com/sdk/user/#auth-listener */
    addAuthListener(listener: AuthListener): void;
    removeAuthListener(listener: AuthListener): void;
    /**
     * A JWT that identifies the player to your back-end, which must verify it. It expires after an hour, so get a new one each time
     * instead of storing it. Rejects with `userNotAuthenticated` for a guest, or with `unexpectedError`.
     * @see https://docs.crazygames.com/sdk/user/#get-user-token
     */
    getUserToken(options?: GetUserTokenOptions): Promise<string | null>;
    /**
     * A short lived Xsolla token for the player, linking their purchases to their CrazyGames account. Get a new one each time.
     * Needs to be set up by CrazyGames first.
     * @see https://docs.crazygames.com/sdk/in-game-purchases/#get-xsolla-token
     */
    getXsollaUserToken(): Promise<string | null>;
    /**
     * Submits a leaderboard score, both encrypted and in plain text. The back-end validates it.
     * @see https://docs.crazygames.com/sdk/leaderboards-client/#score-reporting
     */
    submitScore(scoreData: { encryptedScore: string; score?: number }): void;
    /**
     * One page of the player's friends. Rejects with `userNotAuthenticated`, `rateLimited` (one call per 250ms),
     * `requestInProgress` or `unexpectedError`.
     * @see https://docs.crazygames.com/sdk/user/#get-friends
     */
    listFriends(options: ListFriendsOptions): Promise<FriendsPage>;
  }

  // data

  type DataErrorCode = 'dataLimitExcedeed' | 'dataModuleDisabled' | 'other';

  /**
   * The same API as `localStorage`, but saved to the player's CrazyGames account and synced across their devices. It only works
   * after `init()` and when progress saving through the data module was selected when submitting the game. The data can be at most
   * 1MB as JSON, otherwise `setItem` throws `dataLimitExcedeed`.
   * @see https://docs.crazygames.com/sdk/data/
   */
  interface DataModule {
    clear(): void;
    getItem(key: string): string | null;
    removeItem(key: string): void;
    setItem(key: string, value: string): void;
  }

  // analytics

  type PaymentProvider = 'xsolla';

  interface AnalyticsModule {
    /**
     * Tracks an order once it is `done`, with the order object from Xsolla.
     * @see https://docs.crazygames.com/sdk/in-game-purchases/#order-tracking
     */
    trackOrder(paymentProvider: PaymentProvider, order: object): void;
  }
}

interface Window {
  CrazyGames: typeof CrazyGames;
}
