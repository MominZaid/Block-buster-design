# Google Play Policy Audit — Block Buster - Nova

Prepared for Play Console internal-testing / production submission.
Package: `com.mominzaid.blockbuster` · versionCode 6 · versionName 1.2.2
minSdk 28 · targetSdk 35 · Capacitor (web game in native shell) · 2026-12-26

Status legend: [FIXED] code changed this audit · [VERIFY] needs a live/console check
or credentials this session could not reach · [NOTE] no code change needed.

## App model

- 2D arcade brick-breaker. No violence, no UGC, no messaging, no social features.
- Monetization: AdMob (banner, interstitial, four rewarded placements) + Google Play
  Billing 8.0.0 — four consumable gem packs, one consumable "watch rewards bonus",
  one non-consumable ad-removal product. All digital-goods purchases go through Play
  Billing on native; there is no alternate checkout reachable from the Android app.
- Backend: Firebase (Auth email/password + legacy anonymous, Firestore saves, GA4).
  Guest nickname and progress cached locally. No backend purchase-token service
  exists, so billing idempotency is client-side best-effort (trade-off noted below).
- Declared content rating: "Everyone". Not children-directed.

## Findings

### HIGH

1. Ad removal IAP did not suppress interstitials.
   [FIXED] `start()` in `src/App.tsx` now gates the run-start interstitial on
   `!loadout.noAds`, matching the banner. No other interstitial call sites exist
   (searched the whole `src/` tree; `showInterstitial` is called only at run start).

2. Restore re-credited consumable gems on every run.
   [FIXED] `restorePurchases` credits a consumable only when its `purchaseToken`
   was not previously credited (recorded in `localStorage bb_credited_tokens`) and
   then consumes it via the new `billing.consumePurchase` so it does not resurface.
   New purchases record their token and consume it after verified delivery.
   [NOTE] No backend here, so this is client-side best-effort, not tamper-proof:
   a device wipe clears the token list and a Play reinstall re-credits once. A
   server-side token ledger (Firestore) is the reliable fix if replay-resistance
   matters; add it later.

3. Non-consumable `no_ads` was never acknowledged.
   [FIXED] The native purchase path calls `acknowledgePurchase` after delivery; the
   restore path acknowledges any past `no_ads` purchase. Consumables are consumed,
   not acknowledged. [FIXED] Native billing errors now fail closed — the old catch
   that granted simulated gems / `noAds` on a native failure is removed; only the
   explicit non-native web preview simulates, and that path is dead in a Play build.

4. Google test ad-unit IDs were the native fallback.
   [FIXED] `AdMobPlugin.java` no longer defaults to Google sample units; a
   placement with no configured production unit is disabled (load/show return
   "unavailable"/"disabled") instead of serving test ads.
   [VERIFY] Confirm the release AAB actually has the production app ID
   (`ca-app-pub-7122536896719240~3363519065`) and every `VITE_ADMOB_*` unit ID
   baked in. Missing config now disables the placement rather than falling back.

5. Cleartext HTTP was permitted for all traffic.
   [FIXED] `usesCleartextTraffic` removed; `network_security_config.xml` base config
   is now `cleartextTrafficPermitted=false` and the emulator domains
   (`localhost`, `10.0.2.2`) live only in `<debug-overrides>`. No production
   endpoint uses HTTP (Firebase/AdMob/Billing are all HTTPS), so blocking cleartext
   is safe.
   [VERIFY] Confirm no code path opens a raw `http://` URL at runtime.

6. Stripe plugin shipped in the Android build.
   [FIXED] `StripePlugin.java`, the `com.stripe` dependency, its ProGuard rules,
   the `autoVerify` deep-link intent-filter, and the placeholder test key were all
   removed. No JS references Stripe. Digital goods are purchased only through
   Play Billing. [NOTE] A genuinely web-only Stripe flow, if you want it, must be
   unreachable from the Android app (web build only); nothing Android code invokes
   it now.

### MEDIUM

7. No ad-consent (UMP) mechanism; AD_ID permission declared.
   [FIXED] Added `com.google.android.ump:user-messaging-platform:3.2.0` and wired
   consent before `MobileAds.initialize` in `MainActivity`, applying limited-use
   flags (`setLimitedAdDataCollection` / `setLimitedAdPersonalizationEnabled`) from
   the UMP state. [VERIFY] AdMob-console targeting (personalized vs non-
   personalized per region) must match this. UMP covers EEA/UK/Switzerland; treat
   California and other regions separately — UMP is not a blanket consent law
   everywhere. Do not load ad data before the consent flow completes.
   [NOTE] Java not compiled here; run the Android build to confirm the UMP v3
   lambda/anonymous signatures resolve.

8. Unused permissions.
   [FIXED] Removed `WAKE_LOCK`, `FOREGROUND_SERVICE`,
   `FOREGROUND_SERVICE_DATA_SYNC` (nothing starts a foreground service; WorkManager
   and the WorkManager dependency were removed with them). Kept INTERNET,
   ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE, AD_ID, BILLING.

9. Rewarded-ads economy was uncapped.
   [FIXED] Added an in-app daily cap (`REWARDED_DAILY_CAP = 20` total rewarded
   watches across gems/BP/skill/extra-life, tracked in `bb_rewarded_daily`)
   guarding every rewarded-watch handler. [VERIFY] Also set AdMob server-side
   frequency caps and state the gem/BP rates in the store listing.

10. Banner placement during gameplay.
    [FIXED] The native `AdView` was created but never attached to the view
    hierarchy (so it was actually invisible before). It is now attached to the
    window bottom with proper `FrameLayout` params, so it occupies a real bottom
    strip. [VERIFY] Visually confirm on a small portrait device that it does not
    cover the skill buttons or play field; reserve bottom safe-area padding if it
    does.

### LOW / other defects

11. Reward callback lifecycle.
    [FIXED] `showRewardedAd` now settles one ad transaction exactly once: the first
    terminal native result or `rewardedAdEarned` event wins, all others are dropped,
    and the listener + timers are removed on every path. Earned rewards are granted
    only on `status==="earned" && verified` and deduped by `transactionId`
    (`grantedRewards`). Load/preload calls never grant.

12. `initAds()` / `preloadInterstitial()` used *show* calls as preloads.
    [FIXED] Added native load-only methods (`loadInterstitial`,
    `loadRewardedPlacement`) and switched the JS preload + interstitial preload to
    them, so app initialization and preloads never display an ad.
    [FIXED] Added explicit `VITE_ADMOB_INTERSTITIAL_ID` interstitial config and pass
    it through `setAdUnitIds`.

13. Duplicate Daily/Weekly gem reward.
    [FIXED] The engine awards quest gems authoritatively in
    `checkChallengeQuests` (gated by `questGemsAwarded`); the duplicate award on
    victory in `App.handleScreen` was removed. One award path.

14. Other UI/flow defects.
    [FIXED] Victory text now says "SUPERNOVA BALL SKIN UNLOCKED" (supernova is a
    ball skin, matching `skins.ts`). The GameOver extra-life ad option is hidden
    for Daily/Weekly (which `requestExtraLifeAd` rejects), so the button no longer
    advertises a flow that can't run.

### Unverified / external (must be confirmed, not code)

- AdMob console: targeting per region, frequency caps, and that the uploaded AAB's
  packaged ad config has no test IDs. [VERIFY]
- Play Console data-safety declarations: AdMob ad interactions; GA4 device/app/
  crash/diagnostic data; Firebase Auth email + guest nickname; Firestore save data.
  Privacy policy URL must name the same processors and be live. [VERIFY]
- Store listing prices must come from Play regional pricing, not the hardcoded
  USD strings in `src/App.tsx` (`GEM_PACK_PRICES`). [VERIFY]
- Release keystore password is committed in `android/app/build.gradle`; rotate or
  move to CI secrets before a signing ceremony. [VERIFY]
- Content rating "Everyone" and not children-directed: standard (possibly
  personalized) ads allowed; re-check if the rating changes. [VERIFY]

## Tests

Written and passing: `scripts/check-ads.ts` (esbuild → `.world-check/check-ads.cjs`,
run like the other `check-*.ts` suites). 11/11 pass. Covers:
- rewarded callback settles exactly once whether the `rewardedAdEarned` event or the
  native resolving call arrives first (T1, T2);
- duplicate `transactionId` dropped, no second grant (T3);
- error/unavailable settles once, grants nothing, listener removed on every
  terminal path (T4);
- unconfigured placement disables without a native show call; unit ID surfaces
  empty (T5);
- `preloadInterstitial` uses load-only `loadInterstitial`, never `showInterstitial`
  (T6);
- `showInterstitial` delegates to native show (T7).

Not yet automated (need a native/test-billing fixture): noAds blocking the
run-start interstitial, native billing error granting nothing, duplicate
restore-token credits-once, and the consumable-consumed / non-consumable-
acknowledged round-trip. These are verified manually against a test billing
account (no live purchases).

Note: the repo's `tests/run-tests.cjs` is broken (Firebase `import.meta.env` in
CJS); the `check-*.ts` suites bundle with esbuild instead.

## Verification run this session

- `npx tsc --noEmit` passes after all JS changes.
- `sh gradlew :app:compileReleaseJavaWithJavac` PASSES — the UMP consent,
  `consumePurchase`, and `ConsumeParams` edits compile in a release build.
- `node .world-check/check-ads.cjs` — 11/11 pass.
- Not run: full `assembleRelease` AAB packaging, merged-manifest inspection, and
  any live billing/ad test. No Play Console or AdMob console access from here.

## Files changed

- `src/App.tsx` — interstitial noAds gate; restore idempotency + consume; native
  billing fail-closed; no_ads ack; consumable token record + consume; rewarded
  daily cap; duplicate quest-gem award removed; supernova text; GameOver extra-life
  hidden for Daily/Weekly; Stripe comment fixed.
- `src/ads/index.ts` — load-only preloads; interstitial config; rewarded one-shot
  settlement + transactionId dedupe.
- `android/app/src/main/.../plugins/AdMobPlugin.java` — test-ID fallbacks removed;
  placements disable when unconfigured; banner attached; load-only methods.
- `android/app/src/main/.../plugins/PlayBillingPlugin.java` — `consumePurchase`.
- `android/app/src/main/.../MainActivity.java` — UMP consent before AdMob init;
  Stripe plugin unregistered.
- `android/app/src/main/AndroidManifest.xml` — cleartext off; 3 permissions removed;
  Stripe deep link removed.
- `android/app/src/main/res/xml/network_security_config.xml` — base config HTTPS.
- `android/app/build.gradle` — UMP dependency; Stripe + WorkManager deps removed.
- `android/app/proguard-rules.pro` — Stripe + WorkManager rules removed.
- deleted `android/app/.../plugins/StripePlugin.java`.
