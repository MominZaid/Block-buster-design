# Block Buster Feature Implementation Plan

## Tasks from User Request

### Already Implemented ✅
1. **Boss HP on Top** - Already in draw.ts (lines 965-1003)
2. **Laser Attack Duration 2 Secs** - BOSS_LASER_DURATION = 2.0 in core.ts
3. **Boss Mock on Life Loss** - Already in engine.ts (lines 222-235) and draw.ts (1005-1026)
4. **Ball Speed Increase Over Time** - timeSpeedMultiplier in balance.ts, ball resets on level transition in engine.ts
5. **Damage Numbers on Boss** - bossDamageNumbers in engine.ts and draw.ts (1028-1046)
6. **Siege Mode Scaling** - siegeScale = 0.7 in engine.ts and draw.ts (line 50)
7. **Builder Preview Return to Menu** - builderPreview flag in engine.ts (line 1280-1283)
8. **Daily/Weekly Gem Rewards** - 5 gems daily, 10 gems weekly in App.tsx (lines 754-757)

### To Implement

#### Economy & Pricing
9. **Remove "SHARE" from Builder** - Remove share code references in App.tsx and Builder
10. **Paddles: BP → Gems** (Void Lord, Nebula Blade, Galaxy Rod) - Update skins.ts
11. **Premium Ball: BP → Gems** (Comet Core) - Update skins.ts
12. **Skins below 5000 BP: Increase price by 80%** - Update skins.ts
13. **Main Menu: Remove seed/week numbers** - Update App.tsx menu

#### Visual Effects & New Content
14. **Magma Ball Stun Effect on Boss Hit** - Add visual stun effect in engine.ts
15. **Add Map Backgrounds** (Black Hole, Volcano, etc.) - Update draw.ts background rendering
16. **Premium Ball Visual Effects:**
    - Demon Eye: Glossy blood-red eyeball with vertical slit pupil, ember veins, smoky red aura
    - Ghost Sphere: Translucent pale-blue with wavering glow, mist wisps, ghostly sparks
    - Solar Globe: Tiny radiant sun in glass sphere, molten orange-gold core, flares, halo
    - Candy Orb: Glossy pastel sphere, candy-swirl pattern, sugary sparkle, pink glow
    - Nebula Orb: Deep-violet with drifting magenta/blue clouds, tiny stars
    - Ember Orb: Dark cracked sphere glowing orange, fiery sparks
    - Gold Coin Orb: Polished gold with embossed coin details, bright glints
    - Supernova Orb: White-blue core, colorful rays, rippling halo, drifting particles
    - Pulsar Orb: Compact blue-white, rhythmic flashes, polar light beams
    - Aurora Orb: Glassy teal with flowing green/blue/violet ribbons
    - Galaxy Spiral Orb: Dark sphere with luminous spiral arms around golden center

---

## Implementation Order

1. **Skins.ts** - Update paddle/ball pricing (BP→Gems, 80% increase for <5000 BP)
2. **Engine.ts** - Add Magma ball stun effect on boss hit
3. **Draw.ts** - Add map backgrounds, update premium ball renderers
4. **App.tsx** - Remove SHARE from builder, remove seed/week from main menu
5. **Core.ts** - Add map background definitions if needed