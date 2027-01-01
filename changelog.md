**January 1, 2027**

### Release Notes (`04140cd`)

**Battle Talk Bubbles & Banter System**
- **In-World Talk Bubbles Above Speakers**: Moved character battle banter out of the bottom battle log box and into compact, high-contrast speech bubbles positioned above each speaking character's head (with speaker-tinted borders, directional tails, and safe clamping away from the top HUD and bottom command bar).
- **Waiting-Turn ("Ready") Bubbles**: Characters awaiting player input now display their turn-prompt banter in a persistent talk bubble above their head until a battle selection is made, including the character acting first at the start of battle.
- **Post-Return Attack & Casting Banter**: Attack banter (including normal strikes, Llew Trio/Merged/Final actions, Path's spells, Sullivan's casting skills, and Resolve Surges) now appears after the character returns to their home position and remains visible long enough to read (`4.2s–6.8s`).
- **Multi-Speaker & Rival Banter**: Multi-line banter exchanges (such as brothers responding to each other, Brotherhood Chains, Final Fight Llew Chains, opening/victory exchanges, hit reactions, and Llew brothers acting as rival enemies) now split per speaker and render simultaneous bubbles with automatic overlap avoidance.
- **Character-Specific Resolve Surge Banter**: All Resolve Surge skills now show character- and skill-specific banter in talk bubbles rather than combat result summaries.
- **Enemy-Only Battle Log Box**: Character banter is filtered out of the bottom UI box (`#battle-log`) so it focuses on enemy information, intent, and combat outcomes.

**Combat Bug Fix**
- **Sullivan AOE vs. Young Nick (`XVII. THE STAR`)**: Fixed `dealToTarget` in Hearthguard mode to pass `isAoE` through to `dealDamageToEnemy`, ensuring Sullivan's AOE skills properly shatter Young Nick's `XVII. THE STAR` mechanic.

**December 31, 2026**

Here are the full release notes:

### Story, Exploration & Cutscenes
- **L Story → M Story Handoff** ([PrototypeRealmScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/PrototypeRealmScene.ts), [SouthernCoastScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/SouthernCoastScene.ts))
  - When B Story is already completed, L Story now waits until Orion and Hawke speak with **Harbor Master Owen** in Saltport Harbor and learn where to go next before showing the **"Currently"** card and transitioning into M Story.
- **Starwell Pylons & Boss Room Doorway** ([PrototypeRealmScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/PrototypeRealmScene.ts))
  - Redrew the sealed astral barrier to the **Ritual Astrolabe Chamber** (`north_to_starwell_sanctum` in `starwell_east_hub`) as a symmetrical front-facing Gothic pointed-arch barrier anchored to the stone threshold (`realm_starwell_vestibule.png`), fixing the floating/angled appearance.
  - Added **House Llew** brother banter when both Astral Resonance Pylons are lit, indicating that the passage in the **Eastern Chart Crossing** has opened.
- **Dungeon Restoration Springs** ([PrototypeRealmScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/PrototypeRealmScene.ts))
  - Replaced multi-paragraph restoration spring chatter across all dungeons (Finch's dungeons, Sea Stones, Sunken Starwell, and Hidden Ways Parts 1 & 2) with a single concise dialogue box + restoration message.
- **Post-Nick Solo Fight Scaling** ([PrototypeRealmScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/PrototypeRealmScene.ts))
  - Scaled up **Hawke** (`76` → `90 * postScaleMult`) and **kneeling Nick** (`0.138/0.18` → `0.172/0.223`) in `playCentralReunionPostBattleSequence()` so they match the rest of the room while keeping Hawke shorter than his brothers.

### Boss Fights & Combat Balance
- **Vigil Bosses & Unmade Vessel Banner Behavior** ([BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - Made all **First Vigil** and **Unmade Vessel** (`Phase II: Unbound Hunger`, `Astral Counter Active`, `First Vigil Echo Broken!`) purple instruction banners persist (`durationMs = 0`) until resolved or boss defeat.
  - Replaced the `Memory Wisp Regenerated!` purple banner with a floating `✦ WISP RESPAWNED!` / `✦ WISPS RESPAWNED!` popup so active mechanic instructions aren't overwritten.
- **Ser Hadrian (Hidden Ways 1)** ([BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - Excluded ward-reflected damage (e.g., Solaris Mirror) from breaking **Blessed Steel Stance**.
  - Updated **Blessed Steel Stance** so basic attacks and normal skills are mitigated (`-30%`) and trigger `SHIELD RIPOSTE`, requiring a **Brotherhood Chain, Resolve Surge, or Ward** to break/lower his stance.
- **Young Nick (Hidden Ways 2 — XVII. The Star)** ([BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - Removed `"Chain"` references from Hidden Ways 2 counter text and tightened **XVII. The Star** so single-target skills no longer shatter it—only an **AoE attack or Resolve Surge** breaks the mirage.
- **Eclipsed Ser Hadrian Attack Scale (Nick Solo Fight)** ([BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - Fixed `eclipsed-hadrian-attack` shrinking by ~25% during attack animations by scaling with opaque character height (`472 / 528`) rather than frame height (`512 / 768`).
- **The Unmade Vessel Pacing & Balance** ([data.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/data.ts), [BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - Increased HP (`960` → `1280`) and DEF (`62` → `66`), added Phase 1 **Porcelain Shell (-45% Chain DMG)**, and moved Phase 2 trigger earlier (`55%` → `65%` HP).
  - Toned down Phase 2 pressure: ATK buff (`+18%` → `+8%`), Shockwave (`22% HP / -5 WP&SP` → `15% HP / -3 WP&SP`), Astral Shard bolts/heal (`+28` → `+18 HP`), Star-Rift Cleave cadence (every `2nd` → `3rd` turn at `0.50x`), and wind-up sap (`-8` → `-5 WP/SP`).
- **Skills & Naming** ([types.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/types.ts), [data.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/data.ts), [ui.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/ui.ts), [BattleScene.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/scenes/BattleScene.ts))
  - **Hawke's Kicked-Up Grit**: Added `35% / 50% / 65% / 80%` counter-reflect across Ranks I–IV (non-stacking with Brent's Wards; stronger reflect overrides).
  - **Path's Astral Cataclysm**: Raised cost (`34` → `42 WP`), increased damage scaling (`1.56 → 1.78` Heal Power, `0.38 → 0.45` ATK), and fixed log text (`pierces 56% DEF`).
  - **Brent's Resolve Surge**: Renamed **Crimson Ward Flurry** / **Crimson Flurry Ward** → **Golden Ward Flurry** / **Golden Flurry Ward**.
  - **Nick's Draw of the Swift**: Removed Brent & Path references from tooltips so it refers to **party members**.

### Equipment, UI & Performance
- **Hidden Ways 1 Legendary Trinkets** ([data.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/data.ts))
  - Buffed **Starlight Echo Brooch** (`+18 ATK, +12 DEF, +11 SPD, +54 HP, +20 WP, +24% Resolve`) and **First Vigil Aegis Crest** (`+14 ATK, +18 DEF, +8 SPD, +68 HP, +26 WP, +22% Resolve`) so both outscore Starwell drops (like Eclipse-Crest Sovereign Mantle) for auto-equip and remain usable by all party members.
- **Alchemy Table Weapon Labels** ([ui.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/ui.ts))
  - Fixed the **Imbue Weapons** tab across all alchemy tables to show **Pemberton / Orion / Hawke** during L Story (and **Sullivan / Pemberton / Lady Llew** during Hearthguard Trio) instead of Brent / Path.
- **Save & Load Screen** ([ui.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/ui.ts))
  - Added an inline **Yes / No** confirmation prompt when clicking **Load Slot** in-game, and removed the **Erase** save button.
- **Minigame Lag Fixes** ([fishingMiniGame.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/fishingMiniGame.ts), [pickpocketMiniGame.ts](file:///c:/Users/Wren/Desktop/teyrnas-import/src/pickpocketMiniGame.ts))
  - Removed `backdrop-filter: blur(...)` over the live WebGL canvas in both minigames, cached the fishing backdrop/aura sprites onto offscreen canvases (`{ alpha: false }`), and switched the pickpocketing needle to GPU-composited `transform: translate3d(...)`.

### Level Up Celebration — Learned & Trainable Skill Highlights
- **New Skills Learned Banner**: When a character levels up and automatically unlocks new abilities (such as Path's `Oakbreaker`, `Soothing Aura`, and level-unlocked Holy Spells, or Pemberton's `House Banner`), the post-battle Level Up modal now updates its title to `★ LEVEL UP & NEW SKILL LEARNED! ★` and displays a highlighted gold callout (`★ NEW SKILL(S) LEARNED! ★`) listing the newly unlocked skills.
- **New Training Available Banner**: When leveling up meets the level requirement for unlearned or un-upgraded trainable skills (Brent's Hunter Ward Arts and `Silver Lunge` upgrades, Path's `Oakbreaker` upgrades, and Llew brothers' skill upgrades), a green callout (`✦ NEW TRAINING AVAILABLE! ✦`) lists the newly eligible training options with a reminder to visit a Hunter Trainer.
- **Updated Summary Messaging**: The Level Up celebration intro text adapts dynamically depending on whether new skills were learned or new training became available.
