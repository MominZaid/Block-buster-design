# Block Buster — Arcade Brick Siege

## About

Block Buster is a single-player and competitive arcade brick-breaker game built with **React + TypeScript + Vite + Tailwind CSS**. It blends classic Breakout mechanics with deep progression systems, multiple game modes, boss encounters, and a wide variety of power-ups and curses.

### Game modes

| Mode | Description |
|------|-------------|
| **Campaign** | Structured levels with escalating difficulty, boss fights, and a final goal |
| **Siege** | Line-clear-driven descent — finish rows or columns to advance the formation |
| **Endless Survive** | Survival mode with increasing difficulty and limited lives |
| **Daily / Weekly** | Time-limited challenge variants with global leaderboards |
| **Duel** | One-on-one competitive mode with a single shared ball and AI opponent |
| **Custom** | Configurable rules for solo play |
| **Builder** | Level editor for designing and sharing custom levels |

### Core systems

- **Boss system** — 7 unique bosses (titan, viper, matriarch, colossus, eclipse, prism, glitch), each with signature attacks and phases
- **Power-up system** — 49 distinct pickups split into helpful powers and curses
- **Time-based speed** — +10% per 30 active seconds, capped at 2.2× multiplier
- **Multi-ball** — Split Ball and Multi-Ball drops with a 14-ball cap and solo guarantee
- **Magma Ball** — Auto-activates after 30 seconds of survival
- **Paddle skills** — Unlockable abilities with cooldowns
- **Skins & cosmetics** — Customizable paddle, ball, and trail appearances
- **Progression & stats** — XP, high scores, achievements, and daily/weekly tracking

### Tech stack

- **Frontend**: React 18, TypeScript, Vite 7, Tailwind CSS
- **State**: React hooks and context
- **Rendering**: HTML5 Canvas 2D with custom rendering pipeline
- **Build**: Vite production build → `dist/`
- **Android**: Capacitor wrapper with native plugins (Play Billing, OAuth)

### Project structure

```
src/
├── App.tsx           # Main app shell, routing, menu, pause, settings
├── main.tsx          # Entry point
├── game/             # Core game engine
│   ├── engine.ts     # Game loop, collision, boss attacks, physics
│   ├── core.ts       # Types, constants, boss definitions, powers
│   ├── draw.ts       # Rendering pipeline
│   ├── versus.ts     # Duel mode logic
│   ├── levels.ts     # Level definitions and procedural generation
│   ├── balance.ts    # Difficulty tuning, SiegeGrid, speed multipliers
│   ├── skins.ts      # Cosmetic skins and visual effects
│   └── ...           # Audio, FX, input, save, settings modules
├── Settings.tsx      # Settings and player guide
└── ...
tests/
└── run-tests.cjs     # 33 headless regression tests
```

### Running the game

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run build      # Production build → dist/
npm run preview     # Preview production build
node tests/run-tests.cjs  # Run regression tests
```

This ZIP contains the updated React/TypeScript web-game source. It is not an Android APK, and no Android packaging/signing has been performed.

## Open and run in VS Code

1. Extract this ZIP into a new folder. Keep your original project as a backup.
2. Open the extracted folder in VS Code. The folder should contain `package.json`.
3. Install a current Node.js LTS release if Node.js/npm are not installed.
4. Open VS Code's terminal in this folder and run `npm ci` to install the existing locked dependencies.
5. Run `npm run dev` and open the local address printed in the terminal.
6. To create a production web build, run `npm run build`. The build output goes into `dist/`.
7. To preview that web build, run `npm run preview`.

To work with Claude Code, open this folder and tell Claude to inspect this README before proposing more changes. Do not paste account passwords or GitHub tokens into chat.

## Changes

### Siege: line-clear-driven descent

- Starts with four visible stationary rows.
- Bricks never move downward just because time passes. Automatic timed spawning and vertical oscillation are disabled in Siege.
- Finishing an occupied logical **row** advances the surviving formation by exactly 28 pixels and adds a new top row. Column clears do not trigger descent.
- Simultaneous row/column clears from one resolved batch of damage cause one advance, not several stacked drops.
- Empty lanes do not count as cleared lines. Losing a brick offscreen does not trigger a player clear.
- Line detection supports balls, bombs, waves, projectiles, and other damage paths, including when the main brick array has already been cleaned up.
- New rows always contain at least one brick, even on an unlucky spawn roll.

### Prank Ball naming

- Helpful pickup: **PRANK BALL** (ST), a brief catch followed by paddle-aimed release.
- Negative pickup: **PRANK BALL CURSE** (SB), with unpredictable release direction.
- Toasts and curse HUD labels use the new name. Internal `sticky`/`stickybad` identifiers are preserved to avoid breaking game logic.

### Settings / player guide

- Open **SETTINGS / GUIDE** from the main menu or while the game is paused.
- Includes sound control, movement/launch/pause controls, Siege rules, speed scaling, Magma, combo, shields, enemies, and Duel differences.
- Documents every pickup in the game's `POWERS` registry, with its badge, effect, helpful/curse label, and standard-challenge duration where applicable.
- Search by name, badge or effect, or filter to helpful pickups and curses.
- Purple Prank Ball Curse is explicitly distinguished from the helpful Prank Ball.
- Gameplay hotkeys cannot unpause the run while the guide is open. Escape closes it.

### Progressive ball speed

- Campaign, Siege, Daily, Weekly and Custom use smooth time-based acceleration: **+10% per 30 active seconds**, capped at a **2.2× time multiplier** after six minutes.
- Existing Campaign level/Siege phase scaling and temporary effects remain. Non-Duel target ball speed is capped at 860 game units/second.
- Duel uses the same time progression across the full match instead of resetting it after every lost ball.
- A lost life does not erase the speed ramp. A new run/match resets it. Pausing stops active time.
- Challenge-engine collision substeps adapt to speed to reduce missed collisions.

### More multi-ball opportunities

- On ordinary eligible bricks, direct Split/Multi-Ball drop chance is **34% while only one ball remains**, and **16% when multiple balls remain**. Normal random reward rolls can add further chances.
- A solo player gets a guaranteed Split Ball drop opportunity after twelve eligible brick breaks without a Split/Multi-Ball drop. It must still be caught; this is not an automatic extra ball.
- Cursed and poison bricks still produce negative pickups; they do not consume or override the solo guarantee.
- **Split Ball** adds two balls: one becomes three.
- **Multi-Ball** adds three balls: one becomes four. The original extra-ball loop only added two from a single source ball; this is fixed.
- The existing 14-ball cap remains.
- Duel retains its intentional one-ball competitive rules; the multi-ball changes apply to the challenge game modes.

## Verification

- All source TypeScript/TSX files transpiled with no syntax diagnostics.
- Strict semantic TypeScript checking of all `src/` files passed with zero diagnostics.
- **27 headless regression tests passed**, covering grid movement, row and column clears, cleanup/bomb cases, time-based speed, multiball counts/cap, weighted drops, curse preservation, Duel speed, and guide coverage.
- Run the included tests locally after installing dependencies: `node tests/run-tests.cjs`.
- Tests use mocked canvas/audio for game logic. A full Vite production build, visual browser playthrough, Android build, and device testing were **not** performed in this environment. Run a local build and playtest before publishing.

## Files changed or added

- `src/game/engine.ts`
- `src/game/core.ts`
- `src/game/draw.ts`
- `src/game/versus.ts`
- `src/game/balance.ts` (new)
- `src/App.tsx`
- `src/Settings.tsx` (new)
- `tests/run-tests.cjs` (new)
- `README.md` (new)

All other original source/configuration files and the original dependency lockfile are preserved.


## Account, cloud save, Android, and ads setup

See `ACCOUNT_ADS_DEPLOYMENT_PLAN.md` for the implementation status and setup steps. After adding Firebase/Capacitor dependencies, run `npm install` (not `npm ci` against the original lockfile) so npm updates `package-lock.json`; then run `npm run build`.

### Firebase Authentication

- **Web SDK** (`src/firebaseClient.ts`): Anonymous guest sign-in, Google/Facebook OAuth (popup/link), email-password sign-up (`signUpWithEmail`), and `onAuthStateChanged` auth monitoring.
- **Android native** (`android/app/src/main/java/.../MainActivity.java`): `FirebaseAuth.getInstance()` initialized in `onCreate`.
- **Gradle**: `google-services` plugin `4.5.0`, Firebase BoM `35.1.0`, `firebase-auth` dependency.
- **`google-services.json`** is present at `android/app/google-services.json` for project `block-buster-d19ce`, package `com.mominzaid.blockbuster`.
- **Web `.env`** (`VITE_FIREBASE_*`) is still required for web play; copy `.env.example` to `.env.local` and fill in your Firebase web app values.

### AdMob Ads

- **App ID**: `ca-app-pub-7122536896719240~3363519065` (in `strings.xml` + `AndroidManifest.xml` `APPLICATION_ID` meta-data).
- **SDK**: `com.google.android.gms:play-services-ads:25.5.0`.
- **Ad unit IDs**: Rewarded `ca-app-pub-7122536896719240/5261769149`, Banner `ca-app-pub-7122536896719240/9541914604`.
- **Plugin**: `AdMobPlugin.java` — Rewarded, Interstitial, and Banner via Capacitor.
- **AdMob policies**: Test ad unit IDs are used during development; switch to production IDs before going live. Ensure ad content complies with the [AdMob policies](https://google.com/admob/policies).

### Android build

```bash
cd android && ./gradlew assembleDebug   # build APK
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.mominzaid.blockbuster/.MainActivity
```

The Account / Sync panel provides guest and web Google/Facebook auth plus deliberate upload/load of local BP loadout and high scores. Firebase credentials are not included. Android OAuth and rewarded ads remain disabled until their native/provider integrations and credentials are configured.
