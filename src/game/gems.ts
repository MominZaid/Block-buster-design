/** Gem currency — premium currency earned in-game (boss defeats, rewarded ads) or bought with real money via Play Billing. BP is earned in-game only and is NOT purchasable. */
export const GEMS_PER_BOSS_DEFEAT = 5;
export const GEMS_PER_REWARDED_AD = 3;

/** Gem packs available for real-money purchase via Stripe. */
export const GEM_PACKS = [
  { id: "starter",  gems: 50,  price: 0.99,  label: "STARTER 50" },
  { id: "value",    gems: 120, price: 1.99,  label: "VALUE 120" },
  { id: "premium",  gems: 300, price: 4.99,  label: "PREMIUM 300" },
  { id: "mega",     gems: 800, price: 9.99,  label: "MEGA 800" },
] as const;

export type GemPack = (typeof GEM_PACKS)[number];

/** Minimum gem cost for any premium skin. */
export const PREMIUM_SKIN_MIN = 160;