/** Reward-specific helpers used by the game UI. */
import {
  requestRewardedAd,
  showRewardedAd,
  type RewardedAdResult,
  type RewardedPlacement,
} from "./index";

export type { RewardedAdResult, RewardedPlacement };

/** Request the rewarded ad that grants the configured gem reward. */
export function requestGemsRewardAd(): Promise<RewardedAdResult> {
  return requestRewardedAd("gems");
}

/** Show the rewarded ad that grants the configured gem reward. */
export function showGemsRewardAd(onComplete: (result: RewardedAdResult) => void): void {
  showRewardedAd("gems", onComplete);
}

/** Request the rewarded ad offered when the player runs out of lives. */
export function requestExtraLifeAd(): Promise<RewardedAdResult> {
  return requestRewardedAd("extraLife");
}

/** Show the rewarded ad for an extra life. */
export function showExtraLifeAd(onComplete: (result: RewardedAdResult) => void): void {
  showRewardedAd("extraLife", onComplete);
}