/** Ad Manager — unified wrapper for AdMob (web + Android via Capacitor). */
import { GEM_PACKS, GEMS_PER_REWARDED_AD } from "../game/gems";

type AdStatus = "unavailable" | "loading" | "ready" | "earned";

export interface RewardedAdResult {
  status: AdStatus;
  transactionId?: string;
  verified?: boolean;
  gemsAwarded?: number;
}

export interface InterstitialResult {
  status: "unavailable" | "shown" | "dismissed" | "error";
}

export interface BannerResult {
  status: "hidden" | "showing" | "error";
}

let rewardedAdReady = false;
let interstitialReady = false;
let bannerShowing = false;
let adMobInitialized = false;
const rewardedAdCallbacks: ((result: RewardedAdResult) => void)[] = [];

/** Initialize AdMob (call once on app start). */
export async function initAds(): Promise<void> {
  if (adMobInitialized) return;
  adMobInitialized = true;

  // On web: we'd load the AdMob SDK and request test ads
  // On Android: we'd use Capacitor AdMob plugin
  console.log("[Ads] Initializing AdMob (test mode)");

  // Preload a rewarded ad
  preloadRewardedAd();

  // Preload an interstitial
  preloadInterstitial();
}

/** Request a rewarded video ad. Returns immediately if cached, otherwise loads one. */
export async function requestRewardedAd(): Promise<RewardedAdResult> {
  // In test mode, simulate an immediate reward
  if (import.meta.env.DEV || import.meta.env.MODE === "development") {
    await new Promise(r => setTimeout(r, 500));
    return {
      status: "earned",
      transactionId: `test_${Date.now()}`,
      verified: true,
      gemsAwarded: GEMS_PER_REWARDED_AD,
    };
  }

  if (!rewardedAdReady) {
    preloadRewardedAd();
    return { status: "loading" };
  }

  rewardedAdReady = false; // consume the loaded ad
  preloadRewardedAd(); // start loading the next one

  // In production, this would show the actual ad and wait for completion
  // For now, we return a placeholder that the UI can act on
  return { status: "ready" };
}

/** Show a rewarded ad and call back with the result. */
export function showRewardedAd(onComplete: (result: RewardedAdResult) => void): void {
  rewardedAdCallbacks.push(onComplete);

  // Trigger the actual ad show in the native layer
  if (typeof window !== "undefined" && (window as any).AdMob) {
    (window as any).AdMob.showRewardedAd?.();
  }
}

/** Callback from native layer when rewarded ad completes. */
export function onRewardedAdEarned(verified: boolean): void {
  const result: RewardedAdResult = {
    status: "earned",
    transactionId: `ad_${Date.now()}`,
    verified,
    gemsAwarded: verified ? GEMS_PER_REWARDED_AD : 0,
  };

  rewardedAdCallbacks.forEach(cb => cb(result));
  rewardedAdCallbacks.length = 0;
}

/** Preload next rewarded ad. */
export function preloadRewardedAd(): void {
  // In production: call AdMob loadRewardedAd()
  setTimeout(() => { rewardedAdReady = true; }, 1000);
}

/** Preload interstitial ad. */
export function preloadInterstitial(): void {
  // In production: call AdMob loadInterstitial()
  setTimeout(() => { interstitialReady = true; }, 1500);
}

/** Show an interstitial ad (e.g., between menu and game). */
export async function showInterstitial(): Promise<InterstitialResult> {
  if (!interstitialReady) {
    preloadInterstitial();
    return { status: "unavailable" };
  }

  interstitialReady = false;
  preloadInterstitial();

  if (typeof window !== "undefined" && (window as any).AdMob) {
    return (window as any).AdMob.showInterstitial?.() ?? { status: "unavailable" };
  }

  return { status: "shown" };
}

/** Show/hide banner ad at bottom of screen. */
export async function setBannerVisible(visible: boolean): Promise<BannerResult> {
  bannerShowing = visible;

  if (typeof window !== "undefined" && (window as any).AdMob) {
    return (window as any).AdMob.setBannerVisible?.(visible) ?? { status: visible ? "showing" : "hidden" };
  }

  return { status: visible ? "showing" : "hidden" };
}

/** Check if banner is showing. */
export function isBannerVisible(): boolean {
  return bannerShowing;
}

/** Get list of available gem packs for Stripe integration. */
export function getGemPacks() {
  return GEM_PACKS;
}