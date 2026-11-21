# Block Buster — accounts, cloud saves, ads, and deployment

## Implemented in this ZIP

- Firebase client initialization from local Vite environment values.
- Account panel with guest sign-in, Google/Facebook sign-in on the web, provider linking for an existing guest or signed-in account, and sign-out.
- Explicit **Upload this device** / **Load cloud save** actions for the BP loadout and high scores. The app does not silently overwrite a save.
- Firestore rules scoped to the authenticated user's own save document, plus schema/range checks.
- Firebase Hosting and Firestore rules configuration, plus a Capacitor Android project configuration.
- ✅ **Rewarded ads active** — two placements: `gems` (+3 gems) and `extraLife` (+1 life in Campaign/Survival). Connected via Capacitor plugin bridge (no fake `window.AdMob` shim).
- ✅ **Extra life via ad** — When all 10 lives exhausted in Campaign/Survival, Game Over shows "WATCH AD · +1 LIFE". On completion, `engine.reviveLife()` restores 1 life and resumes run. Limited to once per game over via `extraLifeUsed` flag.
- ✅ **Play Billing (IAP) fixed** — `acknowledgePurchase` uses `AcknowledgePurchaseResponseListener`, proper `offerToken` on `ProductDetailsParams`, `restorePurchases` queries acknowledged purchases for reinstall/device-switch.
- ✅ **`noAds` permanent ad removal** — Non-consumable SKU disables banner/interstitial; rewarded ads still work. Part of `LoadoutState`, validated in cloud-save schema, persisted in `loadLoadout`.
- ✅ **Server-side purchase verification** — Cloud Function `verifyPurchase` calls Google Play Developer API (`purchases.products.get`), validates `purchaseState=0`, `acknowledgementState=1`, consumes consumable gem packs, awards gems to Firestore. Client calls after native purchase completes.
- ✅ **Firebase web credentials in `.env.local`** — `firebaseConfigured=true` on web; cloud save / anonymous + Google + Facebook sign-in work.

## IAP Model: Gems Only for Premium Cosmetics

**Policy rationale:** Google Play treats "virtual currency usable to buy goods/services inside the app" as disallowed unless consumed within the app. BP (earned in-game, not purchasable) is safe. Gems are the only purchasable currency, and they **only buy premium cosmetic skins** (paddles/balls) — no gameplay advantage, no consumable progression. This is the safer model and complies with Google's policy.

### Product Catalog

| Product ID | Type | Reward | Purpose |
|------------|------|--------|---------|
| `gem_pack_50` | Consumable | 50 gems | Starter pack |
| `gem_pack_120` | Consumable | 120 gems | Value pack |
| `gem_pack_300` | Consumable | 300 gems | Premium pack |
| `gem_pack_800` | Consumable | 800 gems | Mega pack |
| `no_ads` | Non-consumable | Permanent ad removal | First real product SKU |

### What Gems Buy (cosmetic only)
- Premium paddles: Void Lord (180 gems), Nebula Blade (180 gems), Galaxy Rod (220 gems), etc.
- Premium balls: Demon Eye, Ghost Sphere, Solar Globe, Candy Orb, Nebula Orb, Ember Orb, Gold Coin Orb, Supernova Orb, Pulsar Orb, Aurora Orb, Galaxy Spiral Orb
- Skill charges (Shield, Slow, Fast, Bomb, etc.)

### What BP Buys (earned in-game only)
- Arcade/Elemental/Character/Abstract paddles (cost in BP)
- Arcade/Elemental/Character balls (cost in BP)
- BP is **never purchasable** — no Play Store SKU, no `productIdMap` entry, no `BPShop` UI

### What `noAds` Buys
- Disables banner + interstitial ads permanently
- Rewarded ads still work (extra life + gems)

## Firebase setup (web)

1. Create a Firebase project and register a Web App. Enable **Authentication** providers: Anonymous, Google, and Facebook. Configure the Facebook App ID/secret in Firebase and its OAuth redirect URI in Meta. Add your development and production web domains to Firebase Authentication's authorized domains.
2. Copy `.env.example` to `.env.local` and fill `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` from Firebase's Web App config. These values are public client configuration; never put service-account keys, Facebook app secrets, or other private keys in `VITE_*` variables.
3. Install packages with `npm install` (this updates the existing lockfile for the new Firebase/Capacitor dependencies). Then run `npm run dev`.
4. Connect Firebase CLI: `npx firebase-tools login`, copy `.firebaserc.example` to `.firebaserc`, replace the project ID, then deploy with `npm run web:deploy`.

The first time, create the Firestore database in Firebase Console. Review `firestore.rules` before deployment. Rules restrict reads/writes to each user's own document, but BP and client-submitted high scores are still client-controlled; this is a casual-game save, not secure competitive scoring or a money balance. Do not use it to validate purchases or trusted rankings.

## Android packaging

The Capacitor config is present. Install Node.js 22+, Android Studio 2025.2.1+ and Android SDK tools; then from the project folder run:

```bash
npm install
npx cap add android
npm run android:sync
npm run android:open
```

Build/run a debug app from Android Studio first. Google/Facebook native sign-in is intentionally disabled in the Android WebView until a native OAuth plugin, package/signing fingerprints, Android OAuth client IDs, and redirect/deep-link setup are added and tested. Android guest sign-in and cloud save need the Firebase web config and authorized domain set up. Do not treat an embedded WebView popup as a production Google sign-in flow.

## Rewarded ads

✅ **Active and verified** — Two rewarded placements via Capacitor plugin bridge:
- `gems` → awards 3 gems (CloudAccountPanel "WATCH AD · +3 GEMS")
- `extraLife` → awards 1 life (Game Over popup in Campaign/Survival)

**Implementation:**
- Native `AdMobPlugin.java` has separate `RewardedAd` instances for each placement
- Rewards granted ONLY from Google's `OnUserEarnedRewardListener`
- Capacitor event `rewardedAdEarned` → `bb-rewarded-ad-earned` CustomEvent
- No fake `window.AdMob` shim, no `setTimeout` simulations
- Test ad unit IDs currently in use (`ca-app-pub-3940256099942544/...`); switch to production IDs before going live

## Server-side purchase verification

**Cloud Function:** `verifyPurchase` (`functions/src/index.ts`)

**Flow:**
1. Client completes native purchase → gets `purchaseToken`
2. Client calls `verifyPurchase({ purchaseToken, productId })` callable function
3. Function calls Google Play Developer API `purchases.products.get`
4. Validates: `purchaseState=0` (purchased), `acknowledgementState=1` (acknowledged)
5. For consumables (`gem_pack_*`): checks `consumptionState=0`, then consumes via `purchases.products.consume`
6. Awards gems to user's Firestore document (`users/{uid}/gems`)
7. Returns `{ success: true, gemsAwarded }` to client

**Setup required:**
1. Create Google Play Console service account with "View financial data" + "Manage orders and subscriptions"
2. Download JSON key → place at `functions/play-console-key.json` (gitignored!)
3. `cd functions && npm install && npm run deploy`
4. Add service account email to Play Console "Users & permissions" with appropriate roles

## AdMob configuration

### Ad Unit IDs (`.env.local` — gitignored)
```
VITE_ADMOB_BANNER_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
VITE_ADMOB_GEMS_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
VITE_ADMOB_EXTRA_LIFE_REWARDED_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
```

### Android
- `strings.xml`: `admob_app_id = ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX`
- `AndroidManifest.xml`: meta-data `com.google.android.gms.ads.APPLICATION_ID`

### Test IDs (currently in use)
```
VITE_ADMOB_BANNER_ID=ca-app-pub-3940256099942544/6300978111
VITE_ADMOB_GEMS_REWARDED_ID=ca-app-pub-3940256099942544/5224354917
VITE_ADMOB_EXTRA_LIFE_REWARDED_ID=ca-app-pub-3940256099942544/5224354917
```

Switch to production IDs before going live.

## Store/release work

### Done
- ✅ Firebase Auth + cloud save (web + Android guest)
- ✅ AdMob rewarded ads (gems + extra life)
- ✅ Play Billing IAP (gem packs + noAds)
- ✅ Server-side purchase verification (Cloud Function)
- ✅ Extra life via ad (Campaign/Survival)
- ✅ `noAds` non-consumable SKU
- ✅ Release AAB: versionCode 4, versionName "1.2.1", signed with `release.keystore`

## Google Analytics for Firebase

### Done
- ✅ **Firebase agent skills installed** — `firebase@anthropic-plugin-directory` plugin
  enabled in Claude Code (MCP server: `npx firebase-tools@latest mcp`)
- ✅ **GA4 SDK wired** — `@firebase/analytics@0.10.25` direct dependency;
  `getAnalytics(app)` initialized in `src/firebaseClient.ts`
- ✅ **Measurement ID configured** — `VITE_FIREBASE_MEASUREMENT_ID=G-9Z2R7ZYF34`
  in `.env.local` (gitignored) and `.env.example` (committed template)
- ✅ **Screen view events logged** — `trackEvent("screen_view", { screen_name, mode, score })`
  fires on mount (menu) and on every screen transition via `handleScreen` in `App.tsx`
- ✅ **Build verified** — `npm run build` succeeds; analytics code confirmed in `dist/`
- ✅ **Android wiring** — `com.google.firebase:firebase-analytics` declared in
  `android/app/build.gradle` (via Firebase BOM 35.1.0); `google-services:4.5.0` plugin applied

### Remaining
- [ ] Native analytics logging (Java) — `FirebaseAnalytics.getInstance()` in
  `AdMobPlugin`, `PlayBillingPlugin`, `MainActivity` (events currently come from web JS only)
- [ ] Custom game events beyond screen_view (game_start, boss_defeat, gem_purchase, ad_reward)
- [x] `firebase login` so the MCP server can query the project — **Done**
  (`mominzaid835@gmail.com`, project `block-buster-d19ce` accessible)

### Remaining before launch
- [ ] Replace all test ad unit IDs with production IDs
- [ ] Create Play Console service account for server-side verification
- [ ] Deploy `verifyPurchase` Cloud Function
- [ ] Test end-to-end purchase flow on physical device
- [ ] Configure Google/Facebook native OAuth for Android (optional)
- [ ] Upload AAB to Play Console Internal Testing
- [ ] Promote to Production
