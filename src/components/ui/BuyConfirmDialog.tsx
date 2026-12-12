import { Backdrop } from "./Backdrop";
import { ABtn } from "./ABtn";
import type { ReactElement } from "react";

export interface BuyConfirmDialogProps {
  open: boolean;
  title: string;
  /** Inner box classes (padding, width…) — differs per call site. */
  boxClass: string;
  /** "stack" = column on mobile, row on sm+; "row" = side by side always. */
  buttonsLayout: "stack" | "row";
  /** Pre-rendered preview element (PaddleThumb / BallThumb / skill tag). */
  preview: ReactElement;
  name: string;
  /** Displayed cost, e.g. "5,000". */
  costLabel: string;
  currency: "GEMS" | "BP";
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Shared "BUY THIS …?" confirmation dialog. Replaces the inline blocks that
 * used to live in Loadout (BUY THIS ITEM?) and SkillShop (BUY THIS SKILL?).
 */
export function BuyConfirmDialog({
  open,
  title,
  boxClass,
  buttonsLayout,
  preview,
  name,
  costLabel,
  currency,
  onCancel,
  onConfirm,
}: BuyConfirmDialogProps) {
  if (!open) return null;

  return (
    <Backdrop>
      <div className={`panel-arcade anim-pop flex flex-col items-center gap-4 ${boxClass}`}>
        <h2 className="font-pixel text-[16px] text-flame text-glow-fire">{title}</h2>
        <div className="flex flex-col items-center gap-2">
          {preview}
          <div className="font-pixel text-[8px] text-ink text-center">{name}</div>
        </div>
        <p className="font-ui text-[12px] text-dim text-center font-medium">
          This will spend <span className="text-flame">{costLabel}</span> {currency} from your wallet.
        </p>
        <div className={`flex ${buttonsLayout === "stack" ? "flex-col sm:flex-row" : "flex-row"} gap-3 w-full`}>
          <ABtn color="ghost" onClick={onCancel} className="flex-1 justify-center">CANCEL</ABtn>
          <ABtn color="fire" onClick={onConfirm} className="flex-1 justify-center">CONFIRM BUY</ABtn>
        </div>
      </div>
    </Backdrop>
  );
}