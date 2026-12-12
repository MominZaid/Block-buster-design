import React from "react";

export interface ABtnProps {
  children: React.ReactNode;
  onClick: () => void;
  color?: "fire" | "cyan" | "ghost";
  className?: string;
  disabled?: boolean;
}

export function ABtn({
  children,
  onClick,
  color = "fire",
  className = "",
  disabled = false,
}: ABtnProps) {
  const c =
    color === "fire"
      ? "border-fire text-flame hover:shadow-[0_0_28px_rgba(255,122,31,0.45)] shadow-[0_4px_0_#7a2d00]"
      : color === "cyan"
      ? "border-neon text-neon hover:shadow-[0_0_28px_rgba(62,242,255,0.4)] shadow-[0_4px_0_#0b3a45]"
      : "border-line text-dim hover:text-ink hover:border-dim";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`font-pixel text-[10px] uppercase tracking-wider px-5 py-3 border-2 bg-[#0b1022] flex items-center gap-2.5 transition-all duration-100 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer ${c} ${className} ${disabled ? "opacity-40 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  );
}