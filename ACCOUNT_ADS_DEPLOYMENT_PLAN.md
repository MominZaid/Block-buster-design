# Block Buster — accounts, cloud saves, ads, and deployment

## Implemented in this ZIP

- Firebase client initialization from local Vite environment values.
- Account panel with guest sign-in, Google/Facebook sign-in on the web, provider linking for an existing guest or signed-in account, and sign-out.
- Explicit **Upload this device** / **Load cloud save** actions for the BP loadout and high scores. The app does not silently overwrite a save.
- Firestore rules scoped to the authenticated user's own save document, plus schema/range checks.
- Firebase Hosting and Firestore rules configuration, plus a Capacitor Android project configuration.
- A fail-closed rewarded-ad placeholder. It cannot show an ad and cannot award coins.

## Firebase setup (web)

1. Create a Firebase project and register a Web App. Enable **Authentication** providers: Anonymous, Google, and Facebook. Configure the Facebook App ID/secret in Firebase and its OAuth redirect URI in Meta. Add your development and production web domains to Firebase Authentication's authorized domains.
2. Copy `.env.example` to `.env.local` and fill `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_APP_ID` from Firebase's Web App config. These values are public client configuration; never put service-account keys, Facebook app secrets, or other private keys in `VITE_*` variables.
3. Install packages with `npm install` (this updates the existing lockfile for the new Firebase/Capacitor dependencies). Then run `npm run dev`.
4. Connect Firebase CLI: `npx firebase-tools login`, copy `.firebaserc.example` to `.firebaserc`, replace the project ID, then deploy with `npm run web:deploy`.

The first time, create the Firestore database in Firebase Console. Review `firestore.rules` before deployment. Rules restrict reads/writes to each user's own document, but BP and client-submitted high scores are still client-controlled; this is a casual-game save, not secure competitive scoring or a money balance. Do not use it to validate purchases or trusted rankings.

## Android packaging

The Capacitor config is present, but the native Android project and APK are not generated here. Install Node.js 22+, Android Studio 2025.2.1+ and Android SDK tools; then from the project folder run:

```bash
npm install
npx cap add android
npm run android:sync
npm run android:open
```

Build/run a debug app from Android Studio first. Google/Facebook native sign-in is intentionally disabled in the Android WebView until a native OAuth plugin, package/signing fingerprints, Android OAuth client IDs, and redirect/deep-link setup are added and tested. Android guest sign-in and cloud save need the Firebase web config and authorized domain set up. Do not treat an embedded WebView popup as a production Google sign-in flow.

## Rewarded ads

Ads are not active. The account panel shows a disabled notice; there is no ad request and no bonus BP can be claimed. To turn ads on, first choose and configure a provider for web and Android, use test ad units, implement an Android bridge where required, handle age-appropriate consent, and add a trusted reward-verification endpoint that validates provider callbacks and prevents duplicate reward transactions. Never award currency just because a client-side JavaScript callback says an ad completed. Provider account approval, ad IDs, privacy/consent configuration, and app/domain details are still required.

## Store/release work not performed

No external accounts were created, no credentials were supplied, and no website or Play Store release was made. Before launch, test account linking and recovery, cloud-save conflict behavior, Android login, mobile controls, consent/privacy disclosures, deletion flows, and ad policies for the intended audience.
