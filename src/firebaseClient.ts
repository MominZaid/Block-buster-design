import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAnalytics,
  logEvent,
  type Analytics,
} from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  FacebookAuthProvider,
  GoogleAuthProvider,
  getAuth,
  linkWithPopup,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import type { LoadoutState } from "./game/versus";

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: env.VITE_FIREBASE_APP_ID?.trim(),
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID?.trim(),
};
export const firebaseConfigured = Object.values(config).every((value) => Boolean(value));
const app = firebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(config as {apiKey:string; authDomain:string; projectId:string; appId:string; measurementId:string}))
  : null;
export const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

/** Google Analytics for Firebase. `measurementId` (G-XXXXXXX) is optional —
 *  Analytics still initializes and logs events when absent, but no data is
 *  reported to GA4. The API secret is only needed for server-side measurement
 *  protocol; the client SDK sends events automatically. */
let analytics: Analytics | null = null;
if (app && config.measurementId) {
  // getAnalytics is safe to call once per app; it auto-creates the gtag script.
  // The measurementId is read from the app config, so it is picked up automatically.
  analytics = getAnalytics(app);
}
export const analyticsEnabled = Boolean(analytics);

/** Log a custom analytics event. No-op when Analytics is unavailable. */
export function trackEvent(name: string, params?: Record<string, unknown>): void {
  if (!analytics) return;
  try { logEvent(analytics, name, params); } catch { /* never block the UI */ }
}

export interface CloudSnapshot {
  schemaVersion: 1;
  loadout: LoadoutState;
  highScores: { c:number; s:number; sp:number; d?:number; w?:number; v?:number };
}

function requireAuth() {
  if (!auth) throw new Error("Firebase is not configured. Copy .env.example to .env.local and enter your Firebase web app values.");
  return auth;
}
function requireDb() {
  if (!db) throw new Error("Firebase is not configured. Copy .env.example to .env.local and enter your Firebase web app values.");
  return db;
}

export function watchAuth(callback:(user:User|null)=>void) {
  return auth ? onAuthStateChanged(auth, callback) : () => undefined;
}
export async function startGuestSession() {
  const current = requireAuth();
  return current.currentUser ?? (await signInAnonymously(current)).user;
}

function isNativeContainer() {
  const cap = (window as Window & { Capacitor?: { isNativePlatform?:()=>boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}
export async function authenticateProvider(providerName:"google"|"facebook") {
  const current = requireAuth();
  if (isNativeContainer()) {
    throw new Error("Google/Facebook native sign-in is not enabled in this Android build yet. Configure a native OAuth plugin and its platform credentials before enabling it.");
  }
  const provider = providerName === "google" ? new GoogleAuthProvider() : new FacebookAuthProvider();
  if (providerName === "google") provider.setCustomParameters({ prompt:"select_account" });
  const user = current.currentUser;
  if (user) {
    const alreadyLinked = user.providerData.some((item) => item.providerId === provider.providerId);
    if (alreadyLinked) return user;
    // Link, rather than replace, the anonymous account so its guest save keeps the same UID.
    return (await linkWithPopup(user, provider)).user;
  }
  return (await signInWithPopup(current, provider)).user;
}
export async function endSession() {
  await signOut(requireAuth());
}

/** Create an account with email and password. Links to existing anonymous guest if present. */
export async function signUpWithEmail(email: string, password: string, displayName?: string) {
  const current = requireAuth();
  const user = current.currentUser;
  if (user && user.isAnonymous) {
    const credential = await createUserWithEmailAndPassword(current, email, password);
    await updateProfile(credential.user, displayName ? { displayName } : {});
    return credential.user;
  }
  const credential = await createUserWithEmailAndPassword(current, email, password);
  if (displayName) await updateProfile(credential.user, { displayName });
  return credential.user;
}

function validateSnapshot(value:unknown): CloudSnapshot {
  if (!value || typeof value !== "object") throw new Error("Cloud save is malformed.");
  const raw=value as Partial<CloudSnapshot>;
  const l=raw.loadout as Partial<LoadoutState>|undefined;
  const h=raw.highScores as CloudSnapshot["highScores"]|undefined;
  if (raw.schemaVersion!==1 || !l || !h || !Number.isInteger(l.bp) || (l.bp??-1)<0 || !Array.isArray(l.unlockedPaddles) || !Array.isArray(l.unlockedBalls) || typeof l.paddle!=="string" || typeof l.ball!=="string" || !Number.isInteger(l.shields) || (l.shields??-1)<0 || (l.noAds!=null && typeof l.noAds!=="boolean") || !Number.isFinite(h.c) || !Number.isFinite(h.s) || !Number.isFinite(h.sp)) {
    throw new Error("Cloud save has an unsupported or invalid shape.");
  }
  return raw as CloudSnapshot;
}
export async function saveCloudSnapshot(uid:string, snapshot:CloudSnapshot) {
  const firestore=requireDb();
  const cleanScores=Object.fromEntries(Object.entries(snapshot.highScores).filter(([,value])=>value!==undefined));
  await setDoc(doc(firestore,"users",uid,"gameSaves","main"), {
    schemaVersion:1,
    snapshot:{schemaVersion:1,loadout:snapshot.loadout,highScores:cleanScores},
    updatedAt:serverTimestamp(),
  });
}
export async function readCloudSnapshot(uid:string):Promise<CloudSnapshot|null> {
  const firestore=requireDb();
  const result=await getDoc(doc(firestore,"users",uid,"gameSaves","main"));
  if (!result.exists()) return null;
  return validateSnapshot(result.data().snapshot);
}
