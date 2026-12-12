import { Backdrop } from "./Backdrop";
import { ABtn } from "./ABtn";
import type { ReactElement } from "react";

export interface CannotAffordDialogProps {
  open: boolean;
  buyError: string;
  bp: number;
  gems: number;
  onClose: () => void;
  /** Structural superset of showGemsRewardAd/showBPAd from src/ads/rewarded. */
  showGemsRewardAd: (callback: (result: { status: string; gemsAwarded?: number }) => void) => void;
  showBPAd: (callback: (result: { status: string }) => void) => void;
  /** Called when the gems ad reward is successfully earned. */
  onGemsRewarded?: (gems: number) => void;
  /** Called when the BP ad reward is successfully earned. */
  onBPAdEarned?: () => void;
  /** Inner box classes — varies per call site (360px in Loadout, 420px in SkillShop). */
  boxClass?: string;
}

// Pixel-identical to the local IconRewardedAd that lived in App.tsx.
const IconRewardedAd = (): ReactElement => (
  <svg viewBox="0 0 16 16" className="w-4 h-4 fill-current">
    <rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" />
    <circle cx="8" cy="6" r="1.8" fill="currentColor" />
    <path d="M5 10l3 2 3-2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

/**
 * Shared "CANNOT AFFORD" dialog: shows the message, wallet, and the two
 * rewarded-ad buttons (gems / +400 BP). Reproduces the inline blocks that
 * used to live in Loadout and SkillShop.
 */
export function CannotAffordDialog({
  open,
  buyError,
  bp,
  gems,
  onClose,
  showGemsRewardAd,
  showBPAd,
  onGemsRewarded,
  onBPAdEarned,
  boxClass = "p-4 sm:p-7 w-full max-w-[360px]",
}: CannotAffordDialogProps) {
  if (!open) return null;

  return (
    <Backdrop>
      <div className={`panel-arcade anim-pop flex flex-col items-center gap-4 ${boxClass}`}>
        <h2 className="font-pixel text-[16px] text-blood text-glow-blood">CANNOT AFFORD</h2>
        <p className="font-pixel text-[10px] text-ink text-center leading-relaxed">{buyError}</p>
        <div className="flex items-center gap-2 panel-arcade px-4 py-2">
          <span className="font-pixel text-[10px] text-flame">{bp.toLocaleString()}</span>
          <span className="font-pixel text-[6px] text-dim">BP</span>
          <span className="font-pixel text-[10px] text-mag ml-2">✦ {gems}</span>
          <span className="font-pixel text-[6px] text-dim">GEMS</span>
        </div>
        {/* Watch Rewarded Ad for bonus currency when unable to afford */}
        <div className="flex flex-col gap-2 w-full">
          <button
            onClick={() => {
              onClose();
              showGemsRewardAd((result) => {
                if (result.status === "earned" && result.gemsAwarded && onGemsRewarded) {
                  onGemsRewarded(result.gemsAwarded);
                }
              });
            }}
            className="w-full py-2 border rounded text-[9px] font-pixel transition-all border-mag text-mag hover:bg-mag/10"
          >
            <IconRewardedAd /> WATCH AD · +3 GEMS
          </button>
          <button
            onClick={() => {
              onClose();
              showBPAd((result) => {
                if (result.status === "earned" && onBPAdEarned) {
                  onBPAdEarned();
                }
              });
            }}
            className="w-full py-2 border rounded text-[9px] font-pixel transition-all border-flame text-flame hover:bg-flame/10"
          >
            <IconRewardedAd /> WATCH AD · +400 BP
          </button>
        </div>
        <ABtn color="fire" onClick={onClose} className="w-full justify-center">OK</ABtn>
      </div>
    </Backdrop>
  );
}