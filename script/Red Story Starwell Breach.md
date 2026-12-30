# **Red Story \- Starwell Breach: "Protect Gray"**

# **Encounter Setup & HUD Rules**

* **Objective:** Reach **100% Seal** (survive and stabilize for 3 escalating waves / \~6–8 turns) while keeping **Graham Greaves (Anchor)** above 0 HP.  
* **Party:** Brent, Path, Sullivan, Pemberton, Orion, Hawke. (Morwen in `morwen_half_ghost` state acts as an unselectable story presence on the edge of the arena.)  
* **Addition: Nick**   
  * non-playable, stands center, front of the party as an AI-driven ally.   
  * Can use his support skills on the party. Sometimes, rarely, uses his RS skill and pulls a card.   
  * Uses all of his normal sprites and battle animations.   
  * No UI for him \- he has no HP,WP,SP limitations.   
  * He is non-targetable by enemies in this battle. Basically there for show.   
* **UI Elements:**  
  * **Anchor HP** (Graham Greaves — centered back row, cannot take actions).  
  * **Seal Progress** (`0%` → `100%`, advances at the end of every round the Anchor stays standing, plus bonus progress from dampening/warding).  
  * **Veiled Overflow** (`0%` → `100%`; heavy Veiled/starlight magic spikes it, physical strikes and basic wards bleed it down).  
* **Enemies:**   
  * **Particle-effect Veiled creations**, getting larger and more dangerous looking as the fight stage progresses. Use generated particle and effects to indicate memory wisps and veiled energy nodes instead of animated sprite sheets

# **Beat 1: The Snap (Scenario → Battle Start)**

* **Trigger:** Story trigger \- after saving (or not) and exiting the previous cutscene with all mages focused on sealing the Passage  
* **Background Music:** bgm\_starwell\_breach  
* **Action:** The floor runes flare crimson. A fracture tears open behind the party—not a monster stepping out, just raw, roaring Veiled pressure pulling loose sparks of memory from the walls.  
* **The Turnaround:** Before Nick or Sullivan can stop him, **Graham steps into the breach first**, spreading both hands to catch the edges of the weave. His coat billows and snaps; his voice isn't grand—it's flat and breathless.  
  * *Gray:* "Hold the perimeter. Don't feed it—and don't let it touch the threads."  
  * *Pemberton (jaw tight, drawing twin rapiers):* "...We are not leaving him to deal with that on his own."  
* **Battle scene:** Use Starwell background   
* **HUD Locks In:** *Seal Progress: 0%* \| *Veil Overflow: 15%* \| *Win Condition: Hold the Anchor until the Seal closes.*  
  \|---\|

# **Beat 2: Wave 1 — "The Brace" (Turns 1–2)**

* **Enemies:** *Left Conduit* and *Right Conduit* (stationary fracture nodes) \+ 1–2 *Memory Undertows* (drifting, headless shades drawn toward Gray).  
* **Feel:** Teaches the player the new rules without punishing them too hard.  
* **Signature Beats:**  
  * **Anchor Status:** `Steady` — Gray doesn't lose HP on his own yet.  
* **Mid-Wave Micro-Line (End of Turn 2):**  
  * *Nick:* "Keep the wards plain, Brent\! Big starlight right now just feeds the crack\!"  
  * *Gray (strained):* "...Listen to the chandler." *(A small, tired nod to Nick's pre-Vigil trade.)*

# **Beat 3: Wave 2 — "The Drain" (Turns 3–4)**

* **Visual Shift:** Gray’s sprite drops to a **hunched, trembling stance**. His Anchor bar starts glowing pale violet.  
* **New Mechanic — *Fraying Loom*:** At the start of each round, Gray automatically spends **\~12% of his own Anchor HP** to keep the rift from widening—forcing the player to actively **heal/ward him** even if they clear every enemy.  
* **Enemies:** Conduits re-ignite and spawn a *Crimson Feedback* pulse that spikes **Veil Overflow** if left unchecked.  
* **Sympathy Beat (Turn 4 End):**  
  * *Combat log:* `Greaves’s hands tremble. The weave burns his palms.`  
  * *Gray (quiet, almost to himself):* "All those years trying to keep it from tearing... and I'm the one who cracked it."

# **Beat 4: Wave 3 — "Final Surge" (Turns 5–6 / Seal 75% → 100%)**

* **Visual Shift:** Crimson Dusk light bleeds through the chamber ceiling.   
* **HUD:** A **Seal Countdown** replaces the normal wave counter (`2` → `1` → `Sealed`).  
* **Threat:** Both Conduits overload into a single **Rift Collapse** telegraph aimed straight at Gray.  
* **Morwen’s Scripted Assist (Turn 6, right before the lethal hit):**  
  * Just as the final surge is about to break Gray's guard, **Morwen** (`morwen_half_ghost`) drifts directly into the space in front of him—solid enough now to catch the blow in silver-indigo threads.  
  * *Morwen:* "You don't have to hold it alone, Father."  
  * *Effect:* Absorbs the killing blow, drops Gray to **1 Anchor HP** (dramatic climax without a cheap Game Over), and pushes **Seal Progress to 100%**.

# **Beat 5: Victory Cut-In (The Catch)**

* **No Fanfare Jingle:** Instead of the normal victory pose, exit battle, cut to the room scene. The Rift snaps shut with a muffled *thump* and the crimson tint recedes just enough to breathe.  
* **Action:** Gray’s weave finally gives out and his knees buckle, replace him with wounded Gray sprite. **Nick and Sullivan** both move without hesitating—catching him under the arms before he hits the stone.  
* **Closing Exchange:**  
  * *Gray (blinking up, completely spent):* "...I still think mortals were fools to fear us."  
  * *Nick (half-smile, easing him down):* "Maybe. Good thing they just spent six minutes keeping you alive anyway."

