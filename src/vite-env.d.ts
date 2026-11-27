/// <reference types="vite/client" />

declare global {
  interface Window {
    handleWatchGemsAd: () => void;
    handleWatchBPAd: () => void;
    handleWatchSkillAd: (skillId: string) => void;
  }
}
