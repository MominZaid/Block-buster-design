# Block Buster Feature Implementation Plan

## Tasks from User Request

### Already Implemented ✅
1. **Boss HP on Top** - Already in draw.ts (lines 965-1003)
2. **Laser Attack Duration 2 Secs** - BOSS_LASER_DURATION = 2.0 in core.ts
3. **Boss Mock on Life Loss** - Already in engine.ts (lines 222-235) and draw.ts (1005-1026)
4. **Ball Speed Increase Over Time** - timeSpeedMultiplier in balance.ts, ball resets on level transition in engine.ts
5. **Damage Numbers on Boss** - bossDamageNumbers in engine.ts and draw.ts (1028-1046)
6. **Siege Mode Scaling** - siegeScale = 0.7 in engine.ts and draw.ts (line 50)
7. **Builder Preview Return to Menu** - builderPreview flag in engine.ts (line 1280-1283)
8. **Daily/Weekly Gem Rewards** - 5 gems daily, 10 gems weekly in App.tsx (lines 754-757)

### To Implement

#### Economy & Pricing
9. **Remove "SHARE" from Builder** - Remove share code references in App.tsx and Builder
10. **Paddles: BP → Gems** (Void Lord, Nebula Blade, Galaxy Rod) - Update skins.ts
11. **Premium Ball: BP → Gems** (Comet Core) - Update skins.ts
12. **Skins below 5000 BP: Increase price by 80%** - Update skins.ts
13. **Main Menu: Remove seed/week numbers** - Update App.tsx menu

#### Visual Effects & New Content
14. **Magma Ball Stun Effect on Boss Hit** - Add visual stun effect in engine.ts
15. **Add Map Backgrounds** (Black Hole, Volcano, etc.) - Update draw.ts background rendering
16. **Premium Ball Visual Effects:**
    - Demon Eye: Glossy blood-red eyeball with vertical slit pupil, ember veins, smoky red aura
    - Ghost Sphere: Translucent pale-blue with wavering glow, mist wisps, ghostly sparks
    - Solar Globe: Tiny radiant sun in glass sphere, molten orange-gold core, flares, halo
    - Candy Orb: Glossy pastel sphere, candy-swirl pattern, sugary sparkle, pink glow
    - Nebula Orb: Deep-violet with drifting magenta/blue clouds, tiny stars
    - Ember Orb: Dark cracked sphere glowing orange, fiery sparks
    - Gold Coin Orb: Polished gold with embossed coin details, bright glints
    - Supernova Orb: White-blue core, colorful rays, rippling halo, drifting particles
    - Pulsar Orb: Compact blue-white, rhythmic flashes, polar light beams
    - Aurora Orb: Glassy teal with flowing green/blue/violet ribbons
    - Galaxy Spiral Orb: Dark sphere with luminous spiral arms around golden center

## Monetization: Ads & In-App Purchases (current state)

> Recorded as-is. This section can be revised later — it describes what exists on disk,
> not what is recommended. See `ACCOUNT_ADS_DEPLOYMENT_PLAN.md` for setup steps.

### AdMob (banner / rewarded / interstitial)

- **Web** (`src/ads/index.ts`, `src/ads/rewarded.ts`): `initAds`, `requestRewardedAd`,
  `showRewardedAd`, `setBannerVisible`, `showInterstitial`. Pays `GEMS_PER_REWARDED_AD = 3`.
  "WATCH AD · +3 GEMS" button lives in `CloudAccountPanel.tsx`.
- **Android native** (`android/.../plugins/AdMobPlugin.java`): Rewarded / Interstitial / Banner
  via `com.google.android.gms:play-services-ads:25.5.0`. Registered in `MainActivity`.
  App ID `ca-app-pub-7122536896719240~3363519065` in `strings.xml` + `AndroidManifest.xml`.
- **✅ Connected via Capacitor plugin bridge.** The web ad manager now calls the native
  plugin through `window.Capacitor.Plugins.AdMobPlugin` (no fake `window.AdMob` shim, no
  dev-mode `setTimeout` simulations). Two rewarded placements are supported: `gems` and
  `extraLife`, each with its own ad unit ID and `RewardedAd` instance.
- **Rewarded ad flow:** `showRewardedAd(placement)` → `plugin.showRewardedAd({ placement })`
  → native `RewardedAd.show()` → Google's `OnUserEarnedRewardListener` →
  Capacitor event `rewardedAdEarned` → `bb-rewarded-ad-earned` CustomEvent → game layer.
  Rewards are granted ONLY from Google's listener; load/show failures resolve cleanly.
- **Extra life via ad:** When the player exhausts all 10 lives in Campaign or Survival,
  the Game Over popup shows a **"WATCH AD · +1 LIFE"** button. On completion the engine's
  `reviveLife()` restores 1 life and resumes the run. Limited to once per game over via the
  `extraLifeUsed` flag on the engine.
- **Ad unit IDs:** Banner, gems-rewarded, and extra-life-rewarded are configured in
  `.env.local` (`VITE_ADMOB_BANNER_ID`, `VITE_ADMOB_GEMS_REWARDED_ID`,
  `VITE_ADMOB_EXTRA_LIFE_REWARDED_ID`) and pushed to native via `setAdUnitIds`.
  `.env.example` holds empty placeholders only. All three are currently test IDs
  (`ca-app-pub-394025609942544/...`); switch to production IDs before going live.
- **Build:** Release AAB signed with `release.keystore` (alias `blockbuster-release`).
  Version code 4, version name "1.2.1". Built via `./gradlew bundleRelease`.

### Play Billing (in-app purchases)

- **Android native** (`android/.../plugins/PlayBillingPlugin.java`): Billing client v8.0.0,
  `initialize` / `queryGemPacks` / `purchaseGemPack` / `queryPurchases` /
  `acknowledgePurchase` + `onPurchasesUpdated` listener. Registered in `MainActivity`.
  `BILLING` permission + `play.billing.version=8.0.0` meta-data in `AndroidManifest.xml`.
- **Web** (`src/App.tsx` `GemShop` + `BPShop`): detects `Capacitor.isNativePlatform()` and
  calls `Plugins.PlayBillingPlugin`; falls back to a simulation on web preview.
- **⚠️ Known gaps (not yet fixed):**
  1. `BPShop` calls `purchaseGemPack({ packId: 'bp_thousand' })`, but the plugin's
     `productIdMap` only contains the 4 gem-pack IDs → every BP purchase on Android rejects
     with `"Invalid pack ID"`. BP is an in-game soft currency, not a Play Store SKU.
  2. ~~`acknowledgePurchase` is a stub — it resolves `acknowledged: true` without calling
     `billingClient.acknowledgePurchase()`. Unacknowledged purchases are refunded after 3 days.~~
     **Fixed** — now uses `billingClient.acknowledgePurchase()` with `AcknowledgePurchaseResponseListener`.
  3. ~~`purchaseGemPack` builds `BillingFlowParams` from a bare `ProductDetails` without the
     required `ProductDetailsParams` list in v8 → will throw at runtime.~~
     **Fixed** — now builds proper `BillingFlowParams` with `offerToken` from `ProductDetailsParams`.
  4. No server-side purchase verification — gems are credited on the client callback alone.
  5. ~~`google-services.json` is committed, but Firebase web credentials are not in `.env`,
     so cloud save / account linking won't work on web until filled in.~~
     **Closed** — web credentials are now in `.env.local` (gitignored); see "Changes applied".

### Changes applied

- **BP shop panel removed from Loadout** (`src/App.tsx`). BP is an in-game soft currency and
  not a Play Store SKU, so it was never purchasable on Android anyway (the native path rejected
  with `"Invalid pack ID"`). The panel, its `BP_PACK_LABELS`/`BP_PACK_PRICES` constants and its
  call site are gone. BP remains earnable in-game only. Gems untouched.
- **AdMob app ID wired** through the plugin (see AdMob section above).
- **Play Billing plugin fixed** (`android/.../PlayBillingPlugin.java`):
  - `productIdMap` contains 5 products: `starter`, `value`, `premium`, `mega` (gem packs) + `no_ads` (ad removal).
  - `purchaseGemPack` now sets the required `offerToken` on `ProductDetailsParams` (v8
    requires it; the old bare-`ProductDetails` form threw at runtime).
  - `acknowledgePurchase` now calls `billingClient.acknowledgePurchase(...)` with
    `AcknowledgePurchaseResponseListener` instead of the stub that just resolved `true`.
  - `onPurchasesUpdated` acknowledges the purchase *before* crediting gems, so Play does not
    auto-refund after 3 days and a restore does not re-grant.
  - New `restorePurchases` PluginMethod queries already-acknowledged purchases so a reinstall
    or device switch re-credits gems; `GemShop` calls it before each purchase flow.
- **`noAds` permanent ad removal added** (`src/game/core.ts`, `src/game/versus.ts`, `src/App.tsx`, `android/.../PlayBillingPlugin.java`, `functions/src/index.ts`):
  A non-consumable purchase via Play Billing that disables banner/interstitial ads for good.
  Rewarded ads still work. The field is part of `LoadoutState`, validated in the cloud-save
  snapshot schema (`src/firebaseClient.ts`), persisted in `loadLoadout`, and surfaced in the
  UI. This is the first Play Billing SKU that is a real product rather than a soft-currency
  top-up — see "Recommended direction" below.
  - **GemShop UI** (`src/App.tsx`): "REMOVE ADS" card ($7.99) in gem pack grid, disabled when owned
  - **PlayBillingPlugin.java**: `no_ads` mapped in `productIdMap`
  - **Server verification**: `verifyPurchase` Cloud Function sets `noAds: true` on Firestore, skips consumption
- **Dev server bound to `0.0.0.0:5173`** (`vite.config.ts`) so the web preview is reachable
  from other machines on the LAN during testing.
- **Firebase web credentials written to `.env.local`** — the client-side values from the
  Firebase Console (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
  `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`) are now populated, so
  `firebaseConfigured` is `true` on web and cloud save / anonymous + Google + Facebook
  sign-in work. The file is gitignored, so these public client keys never reach the repo.
  This closes gap #5 in the Play Billing section above.
- **Extra life via rewarded ad** (`src/game/engine.ts`, `src/App.tsx`, `src/ads/rewarded.ts`):
  In Campaign & Survival, when all 10 lives are exhausted, the Game Over popup shows
  **"WATCH AD · +1 LIFE"**. On completion, `engine.reviveLife()` restores 1 life and
  resumes the run. Limited to once per game over via `extraLifeUsed` flag.
- **AdMob plugin bridge complete** — native `AdMobPlugin.java` and TypeScript `src/ads/index.ts`
  connected via Capacitor plugin API. No fake `window.AdMob` shim. Two rewarded placements
  (`gems`, `extraLife`) with separate ad unit IDs and `RewardedAd` instances. Rewards granted
  ONLY from Google's `OnUserEarnedRewardListener`; Capacitor event `rewardedAdEarned` →
  `bb-rewarded-ad-earned` CustomEvent.
- **Ad Removal UI in GemShop** (`src/App.tsx`, `android/.../PlayBillingPlugin.java`, `functions/src/index.ts`):
  Added **"REMOVE ADS" ($7.99, non-consumable)** card to GemShop grid. Purchase sets `loadout.noAds = true`.
  Disables banner + interstitial ads; rewarded ads (extra life + gems) still work.
  - `PlayBillingPlugin.java`: added `no_ads` to `productIdMap`
  - `GemShop`: handles `no_ads` pack ID → sets `noAds: true` instead of awarding gems
  - `verifyPurchase` Cloud Function: sets `noAds: true` on Firestore user doc, skips consumption

### Recommended direction (not yet decided)

Selling **BP** through Play Billing is a policy risk — Google treats "virtual currency usable
to buy goods/services inside the app" as disallowed unless consumed within the app. Gems that
buy premium *cosmetic skins only* is the safer model. See the conversation for the two options
(gems-only IAP vs. both currencies) and which was recommended.

---

## Implementation Order

1. **Skins.ts** - Update paddle/ball pricing (BP→Gems, 80% increase for <5000 BP)
2. **Engine.ts** - Add Magma ball stun effect on boss hit
3. **Draw.ts** - Add map backgrounds, update premium ball renderers
4. **App.tsx** - Remove SHARE from builder, remove seed/week from main menu
5. **Core.ts** - Add map background definitions if needed

---

## Build & Release Checklist (for future projects)

### Environment Setup
- [ ] Android SDK installed (`ANDROID_HOME` set, platforms + build-tools 36+)
- [ ] Capacitor 8+ (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`)
- [ ] `release.keystore` generated: `keytool -genkey -v -keystore release.keystore -alias blockbuster-release -keyalg RSA -keysize 2048 -validity 10000`
- [ ] `strings.xml` has `admob_app_id` and `stripe_publishable_key`
- [ ] `AndroidManifest.xml` has `com.google.android.gms.ads.APPLICATION_ID` meta-data and `play.billing.version=8.0.0`

### Environment Files
- [ ] `.env.example` committed with **placeholders only** for:
  - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`
  - `VITE_ADMOB_BANNER_ID`, `VITE_ADMOB_GEMS_REWARDED_ID`, `VITE_ADMOB_EXTRA_LIFE_REWARDED_ID`
- [ ] `.env.local` (gitignored) with **real values** for all above keys
- [ ] `capacitor.config.ts` has no `server.url` pointing to Vite dev server

### Build Commands
```bash
# Web build
npm run build

# Capacitor sync
npx cap sync android

# Android release AAB
cd android && ./gradlew clean bundleRelease
# Output: app/build/outputs/bundle/release/app-release.aab
```

### Version Bumping
```gradle
// android/app/build.gradle
defaultConfig {
    versionCode 4        // increment for each Play Console upload
    versionName "1.2.1"  // semantic version
}
```

### Testing Before Release
- [ ] `adb install -r app-debug.apk` on physical device
- [ ] Verify rewarded ads load and complete (gems + extra life placements)
- [ ] Verify extra life flow: Game Over → "WATCH AD · +1 LIFE" → revive → resume
- [ ] Verify Play Billing: gem packs purchase, restore purchases, `noAds` non-consumable
- [ ] Verify Firebase: cloud save, anonymous/Google/Facebook auth
- [ ] Verify `noAds` disables banner/interstitial but not rewarded

### Play Console Upload
- [ ] Upload AAB to Internal/Closed/Open Testing track
- [ ] Test with licensed testers
- [ ] Switch ad unit IDs from test (`ca-app-pub-3940256099942544/...`) to production
- [ ] Promote to Production

---

## Firebase & Analytics (this session)

### ✅ Completed
- **Firebase agent skills installed** — `firebase@anthropic-plugin-directory` plugin enabled
  in Claude Code settings (MCP server: `npx firebase-tools@latest mcp`)
- **Google Analytics for Firebase wired up** — `@firebase/analytics@0.10.25` added as a
  direct dependency; `getAnalytics(app)` initialized in `src/firebaseClient.ts`
- **GA4 Measurement ID configured** — `VITE_FIREBASE_MEASUREMENT_ID=G-9Z2R7ZYF34`
  in `.env.local` (and documented in `.env.example`)
- **Screen view events logged** — `trackEvent("screen_view", { screen_name, mode, score })`
  fires on mount (menu) and on every screen transition via `handleScreen` in `App.tsx`
- **Build verified** — `npm run build` succeeds; analytics code confirmed in `dist/`
  (`firebase/analytics`, `getAnalytics`, `G-9Z2R7ZYF34`, `screen_view`)

### 🔄 Remaining
| Task | Status | Files |
|------|--------|-------|
| Native analytics logging (Java) — `FirebaseAnalytics.getInstance()` in `AdMobPlugin`, `PlayBillingPlugin`, `MainActivity` | **Not started** | `android/.../plugins/*.java` |
| Custom game events beyond screen_view (game_start, boss_defeat, gem_purchase, ad_reward) | **Not started** | `src/App.tsx` |
| `firebase login` for the MCP server to query the project | **Done** — `mominzaid835@gmail.com`, project `block-buster-d19ce` accessible | — |

## Current Work Status (this session)

### ✅ Completed
- **AdMob bridge complete** — 2 rewarded placements (`gems`, `extraLife`) via Capacitor plugin
- **Extra life via rewarded ad** — Campaign & Survival only, once per game over
- **Play Billing fixes** — `acknowledgePurchase`, `offerToken`, `restorePurchases`
- **Firebase web credentials** — `.env.local` populated, `firebaseConfigured=true`
- **Google Analytics for Firebase** — GA4 initialized, screen_view events logged (see above)
- **Ad Removal UI** — "REMOVE ADS" ($7.99, non-consumable) in GemShop
- **Server-side purchase verification** — Cloud Function `verifyPurchase`
- **Release AAB** — versionCode 4, versionName "1.2.1", signed

### 🔄 Remaining for Launch

| Task | Status | Files |
|------|--------|-------|
| Replace test AdMob IDs with production IDs | **Not started** | `.env.local`, `strings.xml` |
| Create Play Console service account for server verification | **Not started** | `functions/play-console-key.json` |
| Deploy `verifyPurchase` Cloud Function | **Not started** | `functions/src/index.ts` |
| Test end-to-end purchase flow on device | **Not started** | — |
| Upload AAB to Play Console Internal Testing | **Not started** | — |
| Promote to Production | **Not started** | — |

### Next Session Priority
1. Replace test AdMob IDs with production IDs in `.env.local` and `strings.xml`
2. Create Google Play Console service account, add `play-console-key.json` to `functions/`
3. Deploy Cloud Function: `cd functions && npm install && npm run deploy`
4. Build & test on physical device: `adb install -r app-debug.apk`
5. Test full purchase flow: GemShop → Play dialog → verify gems/noAds granted
6. Upload AAB to Play Console Internal Testing track

### Product Catalog (for Play Console setup)

| Internal ID | Play Store Product ID | Type | Price | Reward |
|-------------|----------------------|------|-------|--------|
| `starter` | `gem_pack_50` | Consumable | $0.99 | 50 gems |
| `value` | `gem_pack_120` | Consumable | $1.99 | 120 gems |
| `premium` | `gem_pack_300` | Consumable | $4.99 | 300 gems |
| `mega` | `gem_pack_800` | Consumable | $9.99 | 800 gems |
| `no_ads` | `no_ads` | **Non-consumable** | **$7.99** | **Permanent ad removal** |

### Key File Changes This Session

| File | Change |
|------|--------|
| `src/App.tsx` | Ad Removal card in GemShop, `purchaseGemPack` handles `no_ads` |
| `android/.../PlayBillingPlugin.java` | Added `no_ads` to `productIdMap` |
| `functions/src/index.ts` | `verifyPurchase` handles `no_ads`, sets `noAds: true` on Firestore |
| `android/app/build.gradle` | `versionCode 4`, `versionName "1.2.1"` |
| `src/firebaseClient.ts` | GA4 init (`getAnalytics`), `trackEvent()` helper, `measurementId` in config |
| `src/App.tsx` | `screen_view` events on mount + every screen transition |
| `package.json` | Added `@firebase/analytics` direct dependency |
| `.env.local` / `.env.example` | Added `VITE_FIREBASE_MEASUREMENT_ID=G-9Z2R7ZYF34` |
| `IMPLEMENTATION_PLAN.md` | Firebase & Analytics section added |
| `ACCOUNT_ADS_DEPLOYMENT_PLAN.md` | Full deployment guide with IAP model, product catalog, test IDs |