# CrazyGames submission checklist

Rules read from [docs.crazygames.com](https://docs.crazygames.com/) on 24 December 2026 and checked
against the CrazyGames build on the branch `feat/crazygames-cloud`. SDK version seen in testing: HTML5 SDK
v3 (3.8.4).

Status words used below:

| Status | Meaning |
| --- | --- |
| Pass | Checked here, in code or in headless Chrome, and it holds |
| Partial | Holds with a caveat that is written next to it |
| Fail | Does not hold yet |
| Not tested | Cannot be checked from this environment (real devices, real ads, the CrazyGames preview tool) |
| N/A | The rule is about something the game does not have |
| Yours | Only you can do or confirm it |

## How CrazyGames launches a game

CrazyGames publishes in two steps ([requirements intro](https://docs.crazygames.com/requirements/intro/),
[Basic Launch metrics](https://docs.crazygames.com/resources/basic-launch-metrics/)):

1. **Basic Launch.** A soft launch of 7 to 21 days. The SDK is optional and **ads are switched off by
   CrazyGames** even if the game asks for them. They look at play time (10+ minutes is good), day 1
   retention (10 to 15%), conversion (80%+ of visits reach one minute of play) and the cover's click rate.
2. **Full Launch.** Offered if the numbers are good. Everything in the Full sections below becomes
   mandatory, and ads start paying.

That is why there are two CrazyGames builds:

| Command | Folder | Use it for |
| --- | --- | --- |
| `npm run build:crazygames:basic` | `dist-crazygames-basic/` | The first submission (Basic Launch). SDK, gameplay and loading events, cloud save, mute setting. No ad request and no ad button anywhere, so there is nothing for QA to find "without effect" while ads are off |
| `npm run build:crazygames` | `dist-crazygames/` | Full Launch. The same plus ads between rounds and the two rewarded offers |

The normal site build (`npm run build`, `dist/`) has none of this. `node tools/check-builds.mjs` proves it
by scanning the three folders.

## Technical requirements

Source: [Technical requirements](https://docs.crazygames.com/requirements/technical/)

| # | Rule | Level | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | Total size at most 250 MB | Basic | Pass | 13.0 MB (`tools/check-builds.mjs`) |
| T2 | At most 1500 files | Basic | Pass | 325 files |
| T3 | Initial download at most 50 MB, measured up to the first gameplay start event | Basic | Pass | The whole build is 13.0 MB; 9.4 MB in 193 files is fetched before the first `gameplayStart` on a new player's first practical, because the title preloads the 3D scenes, models and sounds in the background (measured in headless Chrome) |
| T4 | At most 20 MB initial download to be eligible for the mobile homepage | Basic | Pass | Same numbers |
| T5 | Only relative paths inside the bundle | Basic | Pass | `base: './'` in `vite.config.ts`; the checker fails on any absolute `src`, `href` or `url()` |
| T6 | Externally loaded files must not delay gameplay past 20 seconds | Basic | Pass | The CrazyGames build loads nothing from another site except the SDK script. Fonts are bundled (`src/platform/crazygames/fonts/`) instead of Google Fonts |
| T7 | Works on Chrome and Edge | Basic | Partial | Played in headless Chromium 1243 at desktop and phone sizes. Edge is the same engine but was not run. Not tested on real hardware |
| T8 | Works on Safari (or it is disabled there) | Basic | Not tested | No Safari here. The audio unlock for iOS is in place (see T15) |
| T9 | Runs smoothly on a 4 GB Chromebook | Basic | Not tested | Software rendering here gives about 4 fps, which says nothing about real GPUs. The game has a Low quality setting (pixel ratio 1, no shadows). Worth checking on a cheap Chromebook before Full Launch |
| T10 | Mouse, keyboard and touch are supported | Basic | Pass | Pointer events throughout; keys 1 to 6 pick tools, Space reassures or pauses; touch tested at 800x450 and 390x844 |
| T11 | Playable in landscape on desktop | Basic | Pass | See the size table under Gameplay |
| T12 | Do not use touch detection to decide on mobile controls | Basic | Pass | No separate mobile controls. `@media (pointer: coarse)` only enlarges tap targets |
| T13 | Orientation is set in the submission form, no lock logic in the game | Basic | Yours | The game plays in both. Recommended setting: landscape and portrait both allowed |
| T14 | `user-select: none` on the body | Basic | Pass | `src/styles/base.css` (text fields stay selectable) |
| T15 | Audio comes back after iOS interrupts it (resume on a user gesture) | Basic | Partial | `src/audio/engine.ts` now keeps its gesture listener for the whole session and resumes a suspended context on touchend, pointerup, click or keydown. Not tested on an iPhone |
| T16 | Safe areas inside the CrazyGames app | Basic | Partial | The CrazyGames build maps the game's safe area variables to the SDK's `--safe-area-inset-*` (`crazygames.css`). Not tested in the app |
| T17 | Basic SDK use: a gameplay start event when the player reaches play | Basic (if SDK is used) | Pass | `gameplayStart` logged when the first practical starts |
| T18 | Full SDK use: gameplay start and stop events | Full | Pass | Start when a cleaning is on screen or the clinic clock runs; stop on result screens, menus, panels, modals, hidden tab and ads (`createGameplayTracker` in `src/platform/crazygames/ads.ts`) |
| T19 | Full SDK use: Data module for progress, if the game has progress | Full | Pass | See Account integration |
| T20 | Optional: loading start and stop events | Full | Pass | `loadingStart` right after SDK init, `loadingStop` when the first screen is up |
| T21 | Respect the `muteAudio` game setting | Full | Pass | Master gain goes to 0 with `?muteAudio=true` (checked in headless Chrome), and follows the settings change listener |
| T22 | Sitelock, if used, must whitelist all CrazyGames origins | Basic | N/A | No sitelock |
| T23 | Privacy notice if the game collects personal data beyond the SDK | Basic | Pass | The CrazyGames build collects nothing and contacts no other host. (The normal site build loads Google Fonts; the CrazyGames build does not) |
| T24 | No unwanted page scroll from wheel, arrows or space ([common fixes](https://docs.crazygames.com/resources/html5/common-fixes/)) | Guideline | Pass | `installPageGuards` in `src/platform/crazygames/platform.ts` cancels wheel and arrow scrolling outside the game's own lists. Space is cancelled by the clinic and the cleaning themselves, where it is a game key. The page itself cannot scroll (`overflow: hidden`) |

## Gameplay requirements

Source: [Gameplay requirements](https://docs.crazygames.com/requirements/gameplay/)

| # | Rule | Level | Status | Evidence |
| --- | --- | --- | --- | --- |
| G1 | Text and images readable at devicePixelRatio 1 on the listed iframe sizes | Basic | Pass | Every size in the table below was run in headless Chrome through title, new game, school, cleaning, result, clinic and a panel: no button or field cut off by the frame. This branch adds compact layouts for frames under 560 px tall; before it, the cleaning HUD covered the teeth at 800x450 |
| G2 | Text at least 11 px at 800x450 | Basic | Pass | Smallest text measured at 800x450 is 11 px (tool names and counters in the cleaning HUD); menus and the clinic are 12 px and up. Two labels are 10 px in narrow portrait only (tool names, the owner's nine button dock), where phones render at 2x or 3x |
| G3 | Physics independent of the monitor refresh rate | Basic | Pass | Every loop uses elapsed time (`dt`, capped at 0.1 s); the game clock is in game minutes per real second |
| G4 | English | Basic | Pass | English only, no translations |
| G5 | Intuitive controls, no restricted keys | Basic | Partial | Mouse or touch does everything. Escape closes panels and dialogs; it also leaves fullscreen on the web, which CrazyGames lists as a key to avoid. Nothing depends on it (every panel has a close button) |
| G6 | Loads quickly, no errors or crashes | Basic | Pass | No page errors in any headless run. First screen in under 1 second locally |
| G7 | Original name, assets and content | Basic | Yours | The name is free on the stores checked (see `docs/NAMES.md`). You confirm you hold the rights to the art, models, sounds and music |
| G8 | No custom fullscreen button | Basic | Pass | None in the game |
| G9 | No cross promotion, no links to other games, platforms or stores | Basic | Pass | The game has no outside links, tip links or store links in either build. The CrazyGames build also drops the canonical and social tags that point at the public site (`crazygames-html` in `vite.config.ts`) |
| G10 | PEGI 12 | Basic | Pass | Cartoon dentistry, no violence, no gambling, no bad language. CrazyGames makes the final call |
| G11 | New players land in gameplay at once, one click at most | Full | Pass | A new player on CrazyGames skips the title screen and the name form and lands on the first practical card: one click ("Start practical") starts the cleaning. Returning players get the title screen with Continue (one click) |

Sizes from G1, as CrazyGames lists them:

| Size | Used for | Result |
| --- | --- | --- |
| 800x450 | Mobile | Pass, compact layout |
| 821x462 | Desktop, small laptop | Pass, compact layout |
| 907x510 | Desktop | Pass, compact layout |
| 1077x606 | Desktop | Pass |
| 1080x607 | Tablet | Pass |
| 1216x684 | Desktop | Pass |
| 1280x720 | Desktop | Pass |
| 1366x768 | Desktop | Pass |
| 1536x864 | Desktop | Pass |
| 1920x1080 | Desktop, fullscreen | Pass |
| 390x844 | Portrait phone (not on their list) | Pass |

## Advertisement requirements

Source: [Advertisement requirements](https://docs.crazygames.com/requirements/ads/),
[Video ads SDK page](https://docs.crazygames.com/sdk/video-ads/),
[Midgame pacing](https://docs.crazygames.com/resources/midgame-ads-pacing/)

These apply to `dist-crazygames/`. The Basic Launch variant has no ad code.

| # | Rule | Status | Evidence |
| --- | --- | --- | --- |
| A1 | Basic Launch: the game runs smoothly with ads disabled, no freeze, no rewarded button without effect | Pass with the basic variant, Partial with the ads build | The basic variant has no ad buttons. The ads build asks, gets `adsDisabled`, removes the button with a "No ad available" note and offers no more rewarded ads that session: one dead click per session, which QA may not accept. Submit the basic variant first |
| A2 | Only ads requested through the CrazyGames SDK | Pass | No other ad code |
| A3 | Ads do not interrupt gameplay | Pass | Midgame ads are asked for at two points only: after a patient's result screen is closed and after the day report is closed |
| A4 | No ad before a reasonable amount of gameplay | Pass | None during hygiene school, none in the first 2 minutes of play (`BREAK_WARMUP_MS`). CrazyGames applies its own start delay and 3 minute cooldown on top |
| A5 | No midgame ad on a navigation button | Pass | Never tied to menus, panels or settings |
| A6 | No chained ads | Pass | One ad per break; after any ad the game waits 3 minutes before asking for a midgame ad again |
| A7 | The game is paused and the UI blocked from the request until `adFinished` or `adError` | Pass | A full screen cover swallows pointer and key input, the main loop and the cleaning loop stop. Clock checked frozen during a test ad |
| A8 | Unfilled or failed ads: the game goes on | Pass | Every error code resumes the game. Tested in the browser: error callback, an SDK that never answers (8 second timeout), SDK script blocked. 14 unit tests in `tests/platform.ads.test.ts` |
| A9 | Mute when the ad starts, not when it is requested; unmute after | Pass | Mute happens in `adStarted` only. Master gain measured 0 during a test ad and back to 0.8 after |
| A10 | Rewarded ads are not offered too often | Pass | Two placements. After one is watched, no new offer for 60 seconds. Tips under $5 get no offer |
| A11 | No reward needs more than one ad | Pass | One ad, one reward |
| A12 | The rewarded button is not on an active gameplay screen | Pass | It sits on the result screen after a cleaning and on the "While you were away" screen |
| A13 | The button is in a consistent place, not misleading; continuing without the ad is the same size and font | Partial | Same row, same size and font as Done or Collect. Done keeps the game's primary colour and the ad button is the neutral one, so the free path is the more prominent of the two. The rule's wording asks for the same colour; this errs on the side of the player |
| A14 | It is clear the reward is optional and that it costs watching an ad | Pass | Label "Double the tip (+$20)" with a play icon and the line "Watch a short ad"; Done is always there and never delayed |
| A15 | There is an alternative to watching | Pass | The reward doubles something the player already earned by playing. Nothing is locked behind ads |
| A16 | After `adFinished` the reward is clearly given | Pass | Button turns into "Tip doubled", a toast shows the bonus, the cash counter updates |
| A17 | After `adError` no reward | Pass | Checked in the browser (cash unchanged) and in unit tests |
| A18 | When no ad is available, tell the player to try later | Pass | Toast "No ad available right now. Try again later." |
| A19 | Players with an adblocker can play normally; no dead rewarded buttons; no popups | Pass | If `hasAdblock()` is true no rewarded offer is shown. If the error code is `adblock` the button goes away with a short note. Nothing else changes |
| A20 | Banners | N/A | No banner ads |

Rewarded placements and why they fit:

1. **Double the tip**, on the result screen after cleaning a patient. Patients tip for good work, so a
   doubled tip is a natural "end of round multiplier".
2. **Double the earnings from the time away**, on the "While you were away" screen for practice owners.
   The classic idle game offer, shown at most once per visit.

## Account integration

Source: [Account integration requirements](https://docs.crazygames.com/requirements/account-integration/),
[Data module](https://docs.crazygames.com/sdk/data/), [User module](https://docs.crazygames.com/sdk/user/)

| # | Rule | Level | Status | Evidence |
| --- | --- | --- | --- | --- |
| C1 | No external login | Basic | Pass | The game has no login at all |
| C2 | Guests can play | Basic | Pass | Nothing needs an account |
| C3 | Progress is saved to the CrazyGames account | Full | Pass | In the CrazyGames builds the three save slots, the settings and the legacy data go through `SDK.data` (`sdkStorage` in `src/platform/crazygames/sdk.ts`). No cookies are written. The Data module keeps guests' data in the browser and reloads the game when a guest logs in |
| C4 | Rely fully on the Data module, not on local saves | Full | Partial | Normal operation uses the Data module only. If a Data module call throws (module disabled in the submission form, the 1 MB limit) the value is kept in localStorage so the player does not lose the session. A save of a five location practice measured 38 to 63 KB per slot over 120 game days, far under 1 MB for three slots |
| C5 | Turn on the Progress Save option for the Data module in the submission form | Full | Yours | Without it the module throws `dataModuleDisabled` on CrazyGames |
| C6 | Use the CrazyGames username and avatar; no standalone in-game name needed | Full | Partial | A logged in player's first career is named after their CrazyGames username (guests get a default first name). The game keeps its own four avatars, and "New game" from the title screen still offers the name form for later careers |
| C7 | Automatic login for CrazyGames users | Full | N/A | No in-game accounts |

## Multiplayer and purchases

| # | Rule | Status |
| --- | --- | --- |
| M1 | [Multiplayer requirements](https://docs.crazygames.com/requirements/multiplayer/) | N/A, single player |
| M2 | [In-game purchases](https://docs.crazygames.com/sdk/in-game-purchases/) (invite only, Xsolla) | N/A, none |

## Covers and listing

Source: [Game covers](https://docs.crazygames.com/requirements/game-covers/). Files are in
`portal/crazygames/`.

| # | Rule | Status | Evidence |
| --- | --- | --- | --- |
| L1 | Landscape cover 1920x1080 | Pass | `cover-landscape-1920x1080.png` |
| L2 | Portrait cover 800x1200 | Pass | `cover-portrait-800x1200.png` |
| L3 | Square cover 800x800 | Pass | `cover-square-800x800.png` |
| L4 | No borders, no text other than the title, no icons or store logos | Pass | Made by `tools/portal-covers.mjs` from a real cleaning with the HUD hidden; the only text is the logo |
| L5 | Not blurry or pixelated | Pass | Captured at twice the size and scaled down |
| L6 | No copyrighted visuals you have no right to | Yours | Everything on the covers comes from the game itself |
| L7 | Guideline: do more than a plain screenshot | Partial | Real gameplay plus the logo. A commissioned illustration would likely get more clicks; the cover's click rate is one of the four Basic Launch numbers |
| L8 | Preview video, landscape 1080p 16:9, 15 to 20 seconds, under 50 MB | Yours | Not made. Software rendering here cannot record smooth video |
| L9 | Preview video, portrait 1080p 2:3, 15 to 20 seconds | Yours | Not made, same reason |
| L10 | Videos: no black screens, logo transitions, black bars, default mouse cursor, "Play now" text, app or social icons | Yours | Keep in mind when recording |
| L11 | Title, description, controls, tags | Pass | `portal/crazygames/listing.md` |

## Quality guidelines (optional, but they drive the Basic Launch numbers)

Source: [Quality guidelines](https://docs.crazygames.com/requirements/quality/)

| Guideline | Status | Note |
| --- | --- | --- |
| New players land in an onboarding that is played, not read | Pass | The first practical is a guided cleaning with six steps |
| Onboarding can be skipped | Pass | "Skip" on the tutorial banner |
| Clear goals, easy to learn | Pass | Checklist in every cleaning, goals panel, hint line in the clinic |
| The name is not easily confused with another game | Pass | See `docs/NAMES.md` |
| Interface fits the device | Partial | Fits every listed size. On very short phones in landscape (under about 375 px tall) the clinic's chair card covers much of the 3D view, and under about 340 px a long objective list can reach the Reassure button. Not tested on real phones |
| Avoid Escape and Ctrl+W | Partial | See G5 |

## Open items, most important first

1. **Preview videos (L8, L9).** Required at submission and not made.
2. **Real device checks (T8, T9, T15, T16).** Safari, an iPhone, a cheap Chromebook, the CrazyGames app.
3. **Rewarded button colour (A13).** If QA asks for the same colour as Done, give both the same class in
   `offer()` in `src/platform/crazygames/platform.ts`.
4. **Name form and avatars (C6).** Later careers still ask for a name, and the CrazyGames avatar is not
   shown. Small, and only relevant at Full Launch.
5. **Escape key (G5).** Closes panels and dialogs. Remove the two handlers (`src/ui/hub.ts`,
   `src/ui/modal.ts`) for the CrazyGames build if QA objects.
6. **Debug hooks.** `window.__fb` is in every build, as before. A player can use it to give themselves
   cash. No rule forbids it and there are no leaderboards, but it is easy to gate off for the portal build.
7. **Load before first play (T3).** 9.4 MB is well inside the limits, yet most of it is background
   preloading. If the conversion number is weak on slow connections, load the music after the first
   cleaning starts.

## What could not be tested here

- Real ads. The SDK's local mode shows a placeholder for a few seconds and always succeeds; error paths
  were forced by hand.
- The CrazyGames preview and QA tool on the developer portal (needs an account).
- Real phones, tablets, Safari, iOS audio, the CrazyGames app, a 4 GB Chromebook, real frame rates.
- The Data module against a real account: login while playing, two devices, two accounts on one device.
- Edge, Firefox.

## How the pieces fit

| File | Role |
| --- | --- |
| `src/platform/index.ts` | The small interface the game talks to. Its default does nothing, which is all the normal build contains |
| `src/main.crazygames.ts` | Entry of the CrazyGames builds: SDK init, cloud storage, then the game |
| `src/platform/crazygames/sdk.ts` | SDK start-up with fallbacks, Data module storage |
| `src/platform/crazygames/ads.ts` | The ad state machine, pacing and gameplay tracker, free of DOM and SDK so it is unit tested |
| `src/platform/crazygames/platform.ts` | Wires the above to the game: events, mute, ad cover, offers, page guards |
| `src/core/storage.ts` | Storage backend switch used by saves, settings and legacy data |
| `vite.config.ts` | Modes `crazygames` and `crazygames-basic`: swaps the entry, adds the SDK script, removes outside tags |
| `tools/check-builds.mjs` | Fails the build if the normal bundle contains portal code or a CrazyGames bundle points at another site |
