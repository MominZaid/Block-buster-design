import React from "react";

export interface BackdropProps {
  children: React.ReactNode;
}

export function Backdrop({ children }: BackdropProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-[2px]">
      {children}
    </div>
  );
}