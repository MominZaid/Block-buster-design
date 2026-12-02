import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getAnalytics,
  logEvent,
  type Analytics,
} from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  FacebookAuthProvider,
  GoogleAuthProvider,
  getAuth,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
export type { User } from "firebase/auth";
import {
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import type { LoadoutState } from "./game/versus";

const env = import.meta.env;
const apiKey = env.VITE_FIREBASE_API_KEY?.trim();
const authDomain = env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
const projectId = env.VITE_FIREBASE_PROJECT_ID?.trim();
const appId = env.VITE_FIREBASE_APP_ID?.trim();
const measurementId = env.VITE_FIREBASE_MEASUREMENT_ID?.trim();

// Firebase app requires: apiKey, authDomain, projectId, appId
// measurementId is optional (for Analytics)
export const firebaseConfigured = Boolean(apiKey && authDomain && projectId && appId);

const config = { apiKey, authDomain, projectId, appId, measurementId };
const app = firebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(config))
  : null;
export const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;

/** Google Analytics for Firebase. `measurementId` (G-XXXXXXX) is optional and
 *  does NOT gate `firebaseConfigured` — only the core app fields do. Analytics
 *  is initialized here only when a measurement ID is present; without it,
 *  `trackEvent` is a no-op and no GA4 data is reported. */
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

/** Sign in with email and password. Does NOT link to guest - just signs in. */
export async function signInWithEmail(email: string, password: string): Promise<User> {
  const current = requireAuth();
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error("Email is required");
  if (!password) throw new Error("Password is required");

  const result = await signInWithEmailAndPassword(current, trimmedEmail, password);
  return result.user;
}

/** Link an email/password credential to the current anonymous user.
 *  This converts a guest account to a permanent email/password account. */
export async function linkGuestToEmail(email: string, password: string): Promise<User> {
  const current = requireAuth();
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error("Email is required");
  if (!password) throw new Error("Password is required");

  const guest = current.currentUser;
  if (!guest || !guest.isAnonymous) {
    throw new Error("No active guest session to link");
  }

  const credential = EmailAuthProvider.credential(trimmedEmail, password);
  const result = await linkWithCredential(guest, credential);
  return result.user;
}

/** Create an account with email and password. Does NOT link to anonymous users
 *  (users must explicitly use LINK TO EMAIL instead).
 *  Throws error with code 'auth/email-already-in-use' if email already registered. */
export async function signUpWithEmail(email: string, password: string, displayName?: string) {
  const current = requireAuth();
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error("Email is required");
  // Note: We do NOT link to existing anonymous user here.
  // If a guest wants to link, they should use LINK TO EMAIL flow instead.
  const credential = await createUserWithEmailAndPassword(current, trimmedEmail, password);
  if (displayName) await updateProfile(credential.user, { displayName });
  return credential.user;
}

/** Send a password reset email to the given email address. */
export async function resetPasswordWithEmail(email: string): Promise<void> {
  const current = requireAuth();
  const trimmedEmail = email.trim();
  if (!trimmedEmail) throw new Error("Email is required");
  await sendPasswordResetEmail(current, trimmedEmail);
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

/** Get the currently signed-in user, or null if no user is signed in. */
export function getCurrentUser(): User|null {
  return auth?.currentUser ?? null;
}

/** Get guest nickname from localStorage for the current session */
export function getGuestNickname(): string {
  try {
    return localStorage.getItem("guestNickname") || "";
  } catch {
    return "";
  }
}
