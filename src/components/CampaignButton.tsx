import { Backdrop } from "./ui/Backdrop";
import { ABtn } from "./ui/ABtn";
import { useState } from "react";

export interface CampaignButtonProps {
  savedLevel: number | null;
  currentBp: number;
  currentGems: number;
  onStartNew: () => void;
  onContinue: (paidWith: "bp" | "gems") => void;
}

export function CampaignButton({
  savedLevel,
  currentBp,
  currentGems,
  onStartNew,
  onContinue,
}: CampaignButtonProps) {
  const [showDialog, setShowDialog] = useState(false);

  const handleOpenCampaign = () => setShowDialog(true);

  const canAffordBp = currentBp >= 1500;
  const canAffordGems = currentGems >= 5;
  const canContinue = savedLevel !== null && (canAffordBp || canAffordGems);

  // Handle double-click protection
  const [processing, setProcessing] = useState(false);
  const handlePaidContinue = (paidWith: "bp" | "gems") => {
    if (processing) return;
    setProcessing(true);
    onContinue(paidWith);
    setShowDialog(false);
  };

  return (
    <>
      <button
        onClick={handleOpenCampaign}
        className="group w-full panel-arcade p-3.5 text-left transition-all hover:-translate-y-1 hover:border-fire hover:shadow-[0_0_34px_rgba(255,122,31,0.35)] cursor-pointer"
      >
        <div className="text-fire flex items-center gap-2.5 mb-2.5">
          <svg viewBox="0 0 20 16" className="w-7 h-6 fill-current">
            <rect x="0" y="1" width="8" height="5" rx="1"/>
            <rect x="10" y="1" width="8" height="5" rx="1" opacity="0.7"/>
            <rect x="5" y="8" width="8" height="5" rx="1" opacity="0.5"/>
            <rect x="0" y="9" width="4" height="5" rx="1" opacity="0.3"/>
            <rect x="14" y="9" width="4" height="5" rx="1" opacity="0.3"/>
          </svg>
          <span className="font-pixel text-[12px]">CAMPAIGN</span>
          <span className="ml-auto font-pixel text-[6px] bg-fire text-white px-1.5 py-0.5">100 LVLS</span>
        </div>
        <p className="text-[12px] leading-snug text-dim font-medium">
          100 levels. Bosses every 5 levels. Burst, Laser, Meteor &amp; Chain drops.
        </p>
        <div className="mt-2 font-pixel text-[7px] text-neon">
          ✦ 650 Gems total: 10/20/30...100 per milestone + 5 per boss
        </div>
        <div className="mt-1 font-pixel text-[7px] text-ember">
          BEST <span className="text-flame">{savedLevel ? savedLevel * 10 : 0}+</span>
          {savedLevel && savedLevel > 0 && (
            <span className="text-cyan ml-1">(Continue: Lv. {savedLevel})</span>
          )}
        </div>
      </button>

      {showDialog && (
        <Backdrop>
          <div className="panel-arcade anim-pop flex flex-col items-center gap-4 w-full max-w-sm p-5">
            <h2 className="font-pixel text-[18px] text-flame mb-2">CAMPAIGN</h2>

            {savedLevel && savedLevel > 0 ? (
              <div className="text-center">
                <p className="font-pixel text-[10px] text-dim mb-3">
                  Resume from Level {savedLevel}
                </p>
                <p className="font-pixel text-[8px] text-ember mb-4">
                  Pay 1500 BP or 5 Gems to continue
                </p>
              </div>
            ) : (
              <div className="text-center">
                <p className="font-pixel text-[10px] text-dim mb-3">
                  No campaign progress to continue
                </p>
                <p className="font-pixel text-[8px] text-ember mb-4">
                  Complete levels in campaign to save progress
                </p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 w-full">
              <ABtn
                color="fire"
                onClick={onStartNew}
                className="flex-1 justify-center"
                disabled={processing}
              >
                START NEW GAME
              </ABtn>

              <ABtn
                color="cyan"
                onClick={() => handlePaidContinue("bp")}
                className="flex-1 justify-center"
                disabled={!canAffordBp || !canContinue || processing}
              >
                CONTINUE (1500 BP)
              </ABtn>

              <ABtn
                color="ghost"
                onClick={() => handlePaidContinue("gems")}
                className="flex-1 justify-center"
                disabled={!canAffordGems || !canContinue || processing}
              >
                CONTINUE (5 Gems)
              </ABtn>
            </div>

            {!canAffordBp && savedLevel && (
              <span className="font-pixel text-[6px] text-dim">
                Insufficient BP ({currentBp}/{1500})
              </span>
            )}
            {!canAffordGems && savedLevel && (
              <span className="font-pixel text-[6px] text-dim">
                Insufficient Gems ({currentGems}/5)
              </span>
            )}
          </div>
        </Backdrop>
      )}
    </>
  );
}