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

/** Request the rewarded ad that grants 400 BP. */
export function requestBPAd(): Promise<RewardedAdResult> {
  return requestRewardedAd("bp");
}

/** Show the rewarded ad that grants 400 BP. */
export function showBPAd(onComplete: (result: RewardedAdResult) => void): void {
  showRewardedAd("bp", onComplete);
}

/** Request the rewarded ad for a skill charge. */
export function requestSkillChargeAd(): Promise<RewardedAdResult> {
  return requestRewardedAd("skillCharge");
}

/** Show the rewarded ad for a skill charge (1 charge per ad). */
export function showSkillChargeAd(
  onComplete: (result: RewardedAdResult) => void,
  skillId?: string,
): void {
  showRewardedAd("skillCharge", onComplete, skillId);
}