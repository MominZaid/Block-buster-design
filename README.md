# Block Buster — gameplay update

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
- Finishing an occupied logical row **or** column advances the surviving formation by exactly 28 pixels and adds a new top row.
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

The Account / Sync panel provides guest and web Google/Facebook auth plus deliberate upload/load of local BP loadout and high scores. Firebase credentials are not included. Android OAuth and rewarded ads remain disabled until their native/provider integrations and credentials are configured.
