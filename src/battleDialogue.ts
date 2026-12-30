import type { EnemyKind, PartyMemberId } from './types';
import { gameStore } from './state';

export type BattleLevelTier = 'novice' | 'seasoned' | 'veteran' | 'master';

export function getLevelTier(level: number): BattleLevelTier {
  if (level >= 15) return 'master';
  if (level >= 10) return 'veteran';
  if (level >= 5) return 'seasoned';
  return 'novice';
}

const recentLinesByKey = new Map<string, string[]>();

function pickFresh(key: string, lines: readonly string[]): string {
  if (lines.length === 0) return '';
  if (lines.length === 1) return lines[0];
  const recent = recentLinesByKey.get(key) ?? [];
  const maxHistory = Math.min(3, Math.max(1, lines.length - 1));
  const candidates = recent.length > 0 ? lines.filter((l) => !recent.includes(l)) : lines;
  const pool = candidates.length > 0 ? candidates : lines.filter((l) => l !== recent[recent.length - 1]);
  const finalPool = pool.length > 0 ? pool : lines;
  const chosen = finalPool[Math.floor(Math.random() * finalPool.length)] ?? lines[0];
  const nextRecent = [...recent, chosen].slice(-maxHistory);
  recentLinesByKey.set(key, nextRecent);
  return chosen;
}

type TieredLines = Record<BattleLevelTier, readonly string[]>;

// ============================================================================
// BRENT — Level-tiered combat callouts (Novice -> Seasoned -> Veteran -> Master)
// ============================================================================

const BRENT_STRIKE_LINES: TieredLines = {
  novice: [
    'Brent flicks his wrist with a grin: "Too slow! Watch the tip of the blade!"',
    'Brent pivots lightly on his boot heel: "Classic guild footwork—ha!"',
    'Brent flashes a cocky smirk: "Bet you didn\'t expect a rookie to fence like that!"',
    'Brent presses his advantage: "One clean thrust—just like practice!"',
    'Brent ducks and counters cleanly: "Try keeping up with a red coat!"',
    'Brent lunges with eager energy: "Ha! Instructor Gareth would give that one full marks!"',
  ],
  seasoned: [
    'Brent snaps into a sharp lunge: "Road-tested steel—let\'s see you parry this!"',
    'Brent glides past the guard: "Getting the hang of your rhythm already!"',
    'Brent feints high and drives low: "Not a rookie anymore—keep your eyes open!"',
    'Brent flashes a confident grin: "Clean line, faster recovery—take that!"',
    'Brent steps inside the foe\'s reach: "You left that flank wide open!"',
  ],
  veteran: [
    'Brent strikes with practiced economy: "Read your stance two beats ago."',
    'Brent\'s rapier flashes like silver rain: "No wasted motion—straight through!"',
    'Brent pivots smoothly off the cobbles: "I\'ve crossed blades with worse in deeper fog."',
    'Brent drives a crisp riposte: "Your guard\'s slipping—and I don\'t miss twice!"',
    'Brent narrows his eyes with cool focus: "Measured, sharp, and right on the mark."',
  ],
  master: [
    'Brent moves like a crimson shadow, steel singing: "Too late—the opening was mine from the start."',
    'With effortless poise, Brent threads a blinding thrust: "A single heartbeat is all I need."',
    'Brent\'s silver blade hums through the mist: "Not a flicker out of place—fall!"',
    'Calm as still water, Brent strikes true: "Every mile of Teyrnas forged this edge."',
    'Brent glides in and out before the dust settles: "Cleanest steel on the highway."',
  ],
};

const BRENT_LUNGE_LINES: TieredLines = {
  novice: [
    'Brent rockets forward in a crimson blur: "Here comes the finishing flourish!"',
    'Brent shouts with fierce delight: "Silver Lunge—straight through your guard!"',
    'Brent vaults off his front foot: "Remember the name—Brent Branwen!"',
    'Brent drives his rapier home in a streak of light: "Now THAT is how a Hunter strikes!"',
  ],
  seasoned: [
    'Brent coils and explodes forward: "Silver Lunge! Try dodging this!"',
    'A bright ribbon of silver arcs from Brent\'s blade: "Found the seam in your guard!"',
    'Brent charges with sharpened precision: "No holding back—break through!"',
    'Brent\'s boots bite the stones as he surges ahead: "Right through the center!"',
  ],
  veteran: [
    'Brent drops low and pierces the mist in a silver flash: "Silver Lunge—clean through!"',
    'Brent\'s eyes lock onto the weak point: "One decisive thrust—end their momentum!"',
    'With veteran poise, Brent drives a lightning-fast lunge: "Guard broken—take the point!"',
    'Brent streaks forward in disciplined fury: "You won\'t shrug off this one!"',
  ],
  master: [
    'Brent vanishes in a streak of crimson and starlight steel: "Silver Lunge—perfected!"',
    'A resonant chime rings off Brent\'s blade as he pierces clean through: "Nothing stands before this point!"',
    'Brent unleashes a masterwork thrust of blinding speed: "Watch the mist split in two!"',
    'With serene lethality, Brent drives the silver tip home: "Absolute precision!"',
  ],
};

const BRENT_WARD_LINES: TieredLines = {
  novice: [
    'Brent traces a blazing amber sigil: "Let\'s see you get past a proper Hunter Ward!"',
    'Brent snaps his fingers as golden runes flare: "Try hitting us through THAT!"',
    'Brent grins behind the humming rune circle: "See, Path? I DO remember my defensive drills!"',
    'Brent anchors the glowing ward in the cobbles: "Hold the line—nothing breaks this seal!"',
  ],
  seasoned: [
    'Brent carves a crisp amber ring with one smooth sweep: "Hunter Ward up—form on me!"',
    'Golden runes snap into place around the party: "We\'ll weather their worst and hit back harder!"',
    'Brent plants his stance behind the humming sigil: "My wards hold steadier every mile!"',
    'Brent flicks his blade to lock the rune circle: "Come on then—test this seal!"',
  ],
  veteran: [
    'Brent inks a blazing ward in mid-stride: "Formation locked—let them break against the runes!"',
    'The amber sigil flares with veteran discipline: "Not a scratch gets past my watch."',
    'Brent seals the ground with practiced calm: "Hunter Ward—steady as stone, sharp as steel."',
    'Golden geometry snaps around the party: "Every strike they throw only burns them back!"',
  ],
  master: [
    'With a single effortless flourish, Brent weaves a radiant Hunter Ward: "An unbroken bastion in the mist."',
    'Masterwork amber runes blaze across the cobbles: "Strike if you dare—the seal answers in fire."',
    'Brent anchors a luminous circle of pure resolve: "None of my companions fall while I draw breath."',
    'The ward hums like a cathedral bell at Brent\'s command: "Stand tall—this ground is ours."',
  ],
};

const BRENT_WARD_AEGIS_LINES: TieredLines = {
  novice: [
    'Brent sweeps his rapier in a wide golden arc: "Aegis Sanctuary Ward—stand together inside the ring!"',
    'Warm silver-gold runes bloom beneath every ally\'s boots: "Instructor Gareth\'s finest formation—nobody breaks through!"',
    'Brent concentrates hard as the sanctuary ring widens: "Alright—stay inside the light, everyone!"',
  ],
  seasoned: [
    'Brent locks the silver-gold sanctuary into the stones: "Aegis Ward raised—catch your breath behind this!"',
    'A warm dome of amber light steadies the party: "Together inside the ring—nothing touches us!"',
    'Brent raises his blade in salute as the ward blooms: "Shields up and wounds eased—let\'s hold!"',
  ],
  veteran: [
    'Brent anchors an unyielding Aegis Sanctuary: "Hold the formation—their fury dies at this border."',
    'Silver-gold runes flare with seasoned command: "Breathe easy, friends—my Aegis has us covered."',
    'Brent plants his boot at the center of the glowing seal: "Not an inch given today."',
  ],
  master: [
    'A cathedral of golden runes unfurls at Brent\'s gesture: "Aegis Sanctuary—an unbreakable refuge!"',
    'Master-forged warding light mends and shields the fellowship: "Strike all you like—you cannot reach us."',
    'Brent\'s eyes shine with calm certainty: "No shadow in Teyrnas cracks this sanctuary."',
  ],
};

const BRENT_WARD_THORNS_LINES: TieredLines = {
  novice: [
    'Brent slashes jagged crimson-amber runes into the stones: "Briar-Thorn Ward! Go ahead—strike us and regret it!"',
    'Crackling amber thorns coil around the party\'s ward: "Hit us if you dare—this seal bites back twice as hard!"',
    'Brent grins wickedly as the thorny sigil sparks: "Ooh, this one\'s going to sting!"',
  ],
  seasoned: [
    'Brent etches razor-sharp briar sigils across the ground: "Briar-Thorn Ward—every blow comes with a tax!"',
    'Jagged golden thorns spiral upward: "Swing at us and you\'ll only carve yourself up!"',
    'Brent smirks behind the bristling rune ring: "Let\'s see how eager they are to attack now!"',
  ],
  veteran: [
    'Brent inscribes a ruthless ring of crimson thorns: "Touch my party and pay in full."',
    'Crackling counter-runes coil like iron brambles: "Their own strength will undo them."',
    'Brent steps back with a fierce smile: "Briar-Thorn Ward set—come collect your thorns."',
  ],
  master: [
    'Blazing crimson-gold briars erupt at Brent\'s command: "Every reckless strike returns tenfold!"',
    'Brent weaves a living tempest of counter-runes: "Attack if you wish—the ward devours aggression."',
    'Master-etched thorns hum with lethal grace: "They\'ll break themselves upon our guard."',
  ],
};

const BRENT_WARD_BANISH_LINES: TieredLines = {
  novice: [
    'Brent drives his silver tip into a violet-gold sigil: "Spectral Banishing Ward—begone from this road!"',
    'Consecrated violet-amber fire erupts from the rune circle: "Let\'s see how a wraith handles a true Banishing Ward!"',
    'Brent shouts as silver-violet runes ignite: "Back to the mist with you!"',
  ],
  seasoned: [
    'Brent slams a radiant Banishing Ward into the cobbles: "Violet fire and silver steel—scatter!"',
    'Consecrated runes erupt beneath the foe: "This road belongs to the living!"',
    'Brent channels sharp Hunter fire through the seal: "Banishing Ward—clear the fog!"',
  ],
  veteran: [
    'Brent carves a searing banishment seal without hesitation: "Your haunt ends right here."',
    'Violet-gold flames roar outward from Brent\'s blade: "Burn away the shadow and hold the line!"',
    'With veteran command, Brent triggers the consecrated ward: "Back into the quiet dark!"',
  ],
  master: [
    'A blinding nova of violet-gold runes answers Brent\'s blade: "By Hunter\'s oath—BE BANISHED!"',
    'Master-inscribed banishing fire scours the battlefield: "No specter in Teyrnas endures this seal!"',
    'Brent lowers his rapier as consecrated light erupts: "Rest now—your haunting is over."',
  ],
};

const BRENT_SURGE_LINES: TieredLines = {
  novice: [
    'Brent\'s eyes blaze with golden resolve as his crimson coat whips wide: "CRIMSON WARD FLURRY—watch a true Hunter shine!"',
    'A halo of amber wards ignites along Brent\'s silver rapier: "My resolve won\'t falter—CRIMSON WARD FLURRY!"',
    'Brent leaps forward with everything he\'s got: "No backing down—CRIMSON WARD FLURRY!"',
  ],
  seasoned: [
    'Golden ward-light wreaths Brent\'s blade as he charges: "Everything I\'ve learned on this road—CRIMSON WARD FLURRY!"',
    'Brent\'s stance locks in burning focus: "Watch how far we\'ve come—CRIMSON WARD FLURRY!"',
    'Amber sparks trail Brent\'s crimson coat: "Breaking right through—CRIMSON WARD FLURRY!"',
  ],
  veteran: [
    'Brent exhales, blade blazing like a forge-star: "Steel, ward, and oath as one—CRIMSON WARD FLURRY!"',
    'A storm of crimson-gold arcs gathers around Brent: "No foe stands before us—CRIMSON WARD FLURRY!"',
    'Brent surges forward with veteran fury: "For every hearth in Teyrnas—CRIMSON WARD FLURRY!"',
  ],
  master: [
    'A sovereign halo of golden runes crowns Brent\'s rapier: "WITNESS A MASTER HUNTER—CRIMSON WARD FLURRY!"',
    'Time seems to still as crimson light splits the mist: "Unbroken steel, unbroken oath—CRIMSON WARD FLURRY!"',
    'Brent moves like living lightning in scarlet and gold: "The storm answers—CRIMSON WARD FLURRY!"',
  ],
};

// ============================================================================
// PATH — Level-tiered combat callouts
// ============================================================================

const PATH_STAFF_LINES: TieredLines = {
  novice: [
    'Path swings his oak staff earnestly: "I\'d rather talk it out, truly, but you leave me no choice!"',
    'Path steps forward firmly: "Mind your manners—and stay back from Cutlass!"',
    'Path delivers a crisp whack: "A gentle nudge with the oak staff, then."',
    'Path blinks in surprise at the solid hit: "People always underestimate a healer\'s reach!"',
    'Path braces his boots: "Back off! This oak has weathered worse than you!"',
  ],
  seasoned: [
    'Path pivots cleanly with his oak staff: "I\'ve walked too many foggy miles to hesitate now!"',
    'Path drives the iron-shod oak forward: "Step aside—my friends have a road to clear!"',
    'Path strikes with newfound steadiness: "Polite warning first, oak staff second!"',
    'Path snaps a crisp staff sweep: "Don\'t mistake kindness for an easy target!"',
  ],
  veteran: [
    'Path steps into the fray with calm authority: "You\'re in our way—and my patience is spent."',
    'Path\'s oak staff cracks through the mist: "A healer knows exactly where a blow hurts most."',
    'Path plants his stance like an ancient tree: "Stand back from my companions!"',
    'With practiced leverage, Path drives his staff home: "Steady hands, heavy oak!"',
  ],
  master: [
    'Path sweeps his iron-shod staff with serene power: "Mercy is a choice—not a weakness."',
    'The oak staff whistles through the fog like thunder: "None cross my fellowship unchallenged!"',
    'Path strikes with effortless, unshakable grace: "Rooted as the hills—unmoved by shadow!"',
    'A resonant crack echoes off Path\'s staff: "You\'ve tested a gentle man\'s limits."',
  ],
};

const PATH_OAKBREAKER_LINES: TieredLines = {
  novice: [
    'Path plants his boots and swings his oak staff in a ferocious two-handed arc: "Enough politeness—STAY DOWN!"',
    'Path\'s gentle smile vanishes as he brings his heavy battle staff crashing down: "Touch my friends again and see what happens!"',
    'With surprising leverage, Path drives a splintering overhead slam: "Healer doesn\'t mean harmless!"',
    'Path whips the iron-shod oak end around with bone-rattling force: "Let\'s see you shrug off a full Oakbreaker!"',
  ],
  seasoned: [
    'Path grips his staff with both hands and lunges: "Oakbreaker! Back off from my party!"',
    'Iron-shod oak whistles downward in a devastating arc: "I patch bones—and I can rattle them too!"',
    'Path\'s eyes flash emerald as he brings the staff down: "That\'s enough out of you—OAKBREAKER!"',
    'Path channels every ounce of road-hardened strength: "Feel the weight of Teyrnas oak!"',
  ],
  veteran: [
    'Path steps in like a falling timber, unleashing a crushing slam: "OAKBREAKER—shatter their guard!"',
    'Not a trace of hesitation remains in Path\'s swing: "You chose the wrong companions to corner!"',
    'The ground shudders beneath Path\'s two-handed strike: "Learn respect for a battle-healer\'s oak!"',
    'Path pivots with terrifying momentum: "Down you go—OAKBREAKER!"',
  ],
  master: [
    'Path\'s staff blazes with emerald force as he brings down a thunderous blow: "OAKBREAKER—yield before the storm!"',
    'Like an ancient oak falling in a gale, Path crashes through every defense: "No one harms those under my care!"',
    'With calm, overwhelming might, Path delivers a masterwork slam: "Shatter!"',
    'The mist parts around Path\'s iron-shod arc: "Remember that gentleness is earned through strength!"',
  ],
};

const PATH_OAKBREAKER_PROTECT_BRENT_LINES: TieredLines = {
  novice: [
    'Path sees Brent wounded—his gentle smile vanishes as he unleashes a ferocious two-handed staff slam: "Hands off Cutlass!"',
    'Path charges past Brent with fierce loyalty: "Nobody hurts my best friend while I\'m standing!"',
  ],
  seasoned: [
    'Path steps squarely in front of bruised Brent and slams his staff down: "You want Cutlass? Come through ME!"',
    'Path\'s calm breaks into protective thunder: "That\'s the last hit you land on Brent!"',
  ],
  veteran: [
    'Path intercepts the threat with a bone-rattling Oakbreaker: "Touch Cutlass again and I\'ll break more than your guard!"',
    'With fierce veteran resolve, Path drives the enemy back from Brent: "Stay behind me a breath, Cutlass—I\'ve got this!"',
  ],
  master: [
    'Emerald wrath flares around Path\'s oak as he shields Brent: "You dare wound my brother-in-arms?! DOWN!"',
    'Path\'s staff falls like judgment itself: "No shadow lays a finger on Cutlass while I draw breath!"',
  ],
};

const PATH_MEND_BRENT_LINES: TieredLines = {
  novice: [
    '"Easy there, Cutlass—try not to leap ahead without looking!"',
    '"Hold still a moment, Cutlass. You\'re no good to Teyrnas in pieces."',
    '"Honestly, Cutlass, you\'d charge straight through a stone wall if I let you."',
    '"Patching you up again! One day you\'ll owe me a whole bakery of oatbread."',
    '"There—warm light and fresh herbs. Now keep your guard up!"',
  ],
  seasoned: [
    '"Breathe easy, Cutlass—you\'re getting better at dodging, at least!"',
    '"Warm light on your shoulder, my friend—go finish what you started!"',
    '"Still keeping you stitched together, Cutlass—and proud of it."',
    '"Take a breath and reset your stance—you\'re good as new!"',
  ],
  veteran: [
    '"Right on cue, Cutlass—my light\'s always one step ahead of your blade."',
    '"Take this warmth and press the line, Brent—I\'ve got you."',
    '"Not a scar left to slow you down. Show them what a veteran Hunter looks like!"',
    '"We\'ve danced this rhythm a hundred times—back into the fray, Cutlass!"',
  ],
  master: [
    '"Dawn\'s warmth upon you, Cutlass—nothing on this road can keep you down."',
    '"Whole and unbroken—now lead the charge, my friend!"',
    '"My light and your steel move as one—fight without fear, Brent!"',
    '"Not even a scratch remains. Go claim the day, Cutlass!"',
  ],
};

const PATH_MEND_SELF_LINES: TieredLines = {
  novice: [
    '"Can\'t keep you safe if I fall first, Cutlass."',
    '"A quick breath and a healing word—still standing tall!"',
    '"Healer, mend thyself! Right back in the fight."',
  ],
  seasoned: [
    '"A steady breath and emerald light—good as new!"',
    '"Need to keep my own footing firm if I\'m anchoring this party."',
    '"Shaking off the bruises—I\'m not going anywhere."',
  ],
  veteran: [
    '"Composed, mended, and right back on the line."',
    '"Warmth in the ribs, steel in the grip—still standing."',
    '"Takes far more than that to drop a seasoned healer."',
  ],
  master: [
    '"Dawnlight answers my breath—unshaken and whole."',
    '"A moment of quiet grace, and the wound is gone."',
    '"My lantern doesn\'t flicker so easily."',
  ],
};

const PATH_MEND_SULLIVAN_LINES: TieredLines = {
  novice: [
    '"Don\'t worry—my healing light won\'t sting, Sullivan!"',
    '"Steady now, Sullivan. You\'re one of us—let me shoulder some of that."',
    '"Warmth for the road, my friend. Stay on your feet!"',
  ],
  seasoned: [
    '"Let the emerald light steady your veil, Sullivan—we\'re in this together!"',
    '"No hiding wounds from a healer, Sullivan—take this warmth."',
    '"You watch our blind sides, I\'ll mend your bruises—fair trade!"',
  ],
  veteran: [
    '"Sunlight and starlight work better side by side—breathe easy, Sullivan."',
    '"Stand tall, Sullivan—your echoes still have work to do."',
    '"My light holds fast for every member of this fellowship."',
  ],
  master: [
    '"Dawn embraces twilight—be whole again, my friend."',
    '"Not a shadow left to weigh you down, Sullivan. Shine on."',
    '"Restored in full—let our light and your echoes turn the tide."',
  ],
};

const PATH_SOOTHE_LINES: TieredLines = {
  novice: [
    '"Breathe, Cutlass. Steady hands win the day."',
    '"Keep your chin up and your footing firm—I\'ve got your back."',
    '"Let the mist wash right past us, my friend."',
    '"Warm light over all of us—don\'t let the fog rattle your nerves!"',
  ],
  seasoned: [
    '"Together now! No fear while my Soothing Aura holds!"',
    '"Feel the calm settle in—we fight smarter when our heads are clear."',
    '"A gentle barrier of dawnlight for the whole party!"',
    '"Breathe deep, everyone—let their blows glance right off us."',
  ],
  veteran: [
    '"Soothing Aura raised—steady pulse, unbroken formation!"',
    '"Warm emerald calm over every shoulder—hold fast!"',
    '"Let the mist howl all it wants; peace stands right here with us."',
    '"Our nerves are iron and our wounds are light—press forward!"',
  ],
  master: [
    '"A sanctuary of calm descends—no terror in Teyrnas shakes this fellowship."',
    '"Breathe in the dawn—we stand unbowed, unhurried, and whole."',
    '"My aura wraps us like hearthfire in midwinter—nothing breaks through."',
    '"Peace for our hearts, ruin for our foes—stand tall!"',
  ],
};

const PATH_HOLY_LINES: TieredLines = {
  novice: [
    'Path lifts his oak staff as bright golden sunbeams gather at its crown: "Warmth for friends—radiant judgment for shadows!"',
    'A crisp chime of sacred light rings from Path\'s outstretched palm: "May this holy light clear the fog!"',
    'Path murmurs dryly as radiant light flares from his staff: "Good thing no nervous town elders are watching—folk fear magic enough as it is!"',
    'Golden motes swirl around Path\'s staff before firing like dawnfire: "Light mends—and light banishes!"',
  ],
  seasoned: [
    'Path speaks a steady blessing as white-gold radiance streaks forward: "Step back into the dawn!"',
    'Warm sunlight arcs cleanly from Path\'s staff: "Let the fog answer to morning light!"',
    'Path channels a focused shaft of dawnfire: "I\'m done apologizing for this gift—shine!"',
    'Sacred chimes echo across the cobbles: "Clean light to burn away the chill!"',
  ],
  veteran: [
    'Path raises his staff with unshakable serenity: "By morning\'s grace, scatter into nothing!"',
    'A blazing lance of dawnlight answers Path\'s call: "Shadows don\'t linger where we walk!"',
    'Path\'s voice rings clear and resonant: "Radiant light—strip away their malice!"',
    'Pure golden fire surges from the oak crown: "Let this brilliance light the road home!"',
  ],
  master: [
    'Dawn itself answers Path\'s raised staff in blinding majesty: "Behold the unbroken light of Teyrnas!"',
    'A chorus of golden chimes fills the air as sacred fire descends: "No darkness endures the morning!"',
    'Path speaks with quiet, luminous authority: "Be cleansed—return to peace!"',
    'Sunlight pours through the mist like a breaking sky: "Rise, dawnfire!"',
  ],
};

const PATH_SURGE_LINES: TieredLines = {
  novice: [
    'Path raises his staff toward the breaking clouds as a cathedral of dawnlight descends: "SANCTUARY OF DAWN—no shadow claims my friends!"',
    'Radiant golden-emerald light pours across the battlefield from Path\'s heart: "Stand tall, everyone—SANCTUARY OF DAWN!"',
  ],
  seasoned: [
    'Path plants his oak staff and calls the morning sky down through the fog: "Together we endure—SANCTUARY OF DAWN!"',
    'Emerald and gold blossom across the cobbles: "My light won\'t let a single friend fall—SANCTUARY OF DAWN!"',
  ],
  veteran: [
    'Path\'s voice rings like a temple bell over the fray: "By hearth and horizon—SANCTUARY OF DAWN!"',
    'A radiant canopy of dawnfire shields the party and sears the dark: "Hold nothing back—SANCTUARY OF DAWN!"',
  ],
  master: [
    'The mist parts to reveal a blinding sky of gold and emerald: "DAWN UNBROKEN—SANCTUARY OF DAWN!"',
    'Path stands as a living beacon of grace and fury: "No night in Teyrnas outlasts our light—SANCTUARY OF DAWN!"',
  ],
};

// ============================================================================
// SULLIVAN — Level-tiered combat callouts
// ============================================================================

const SULLIVAN_MEMORY_DRAIN_LINES: TieredLines = {
  novice: [
    'Sullivan murmurs softly: "Only the surface echo of your fury—never more than I must."',
    'Sullivan draws the golden-indigo thread home: "Your resolve wavers... and my spirit steadies."',
    'Sullivan glances up with quiet poise: "A fleeting taste of courage and spite—enough to dull your blade."',
    'Sullivan draws a thread of twilight resonance: "Give me the edge of your malice—keep the rest."',
  ],
  seasoned: [
    'Sullivan closes his gloved hand around a golden spark: "Your strength feels lighter already, doesn\'t it?"',
    'Indigo ribbons curl gracefully to Sullivan\'s palm: "Borrowing a whisper of your momentum—my thanks."',
    'Sullivan\'s voice carries quiet composure: "Fury is loud, yet so easy to unthread."',
    'Silver-indigo wisps return to Sullivan\'s sleeve: "Your edge dims while our resolve brightens."',
  ],
  veteran: [
    'Sullivan plucks the foe\'s intent like a harp string: "A seasoned hand knows which memory to lift."',
    'Golden echoes flow effortlessly into Sullivan\'s cloak: "Your malice turns to fuel for my companions."',
    'Sullivan\'s silver gaze stays calm and sharp: "Every strike you remember how to throw—I can soften."',
    'Twilight threads coil with practiced precision: "Drained of venom, left only with doubt."',
  ],
  master: [
    'Sullivan\'s palm glows like a pale moon: "The valley\'s oldest memories answer me—surrender your fury."',
    'A symphony of indigo-gold ribbons obeys Sullivan\'s whisper: "Even ancient rage bows before the Remnant."',
    'Sullivan speaks with serene majesty: "I take the storm from your hands and leave only silence."',
    'Starlight and memory twine around Sullivan\'s fingers: "Effortless—and wholly ours."',
  ],
};

const SULLIVAN_ECHO_VEIL_LINES: TieredLines = {
  novice: [
    'Sullivan weaves an indigo shimmer around the party: "Stand behind the veil, Brent. Let their strikes miss their mark."',
    'Sullivan\'s eyes gleam like distant starlight: "A curtain of half-remembered dusk—even steel hesitates within it."',
    'Sullivan steps forward with quiet poise: "Strike at our shadows if you wish—you won\'t find flesh."',
    'Sullivan whispers a hushed twilight refrain: "Let the veil soften every blow meant for my companions."',
  ],
  seasoned: [
    'Indigo-silver echo-threads ripple around the trio: "Step lightly, friends—the veil bends their aim aside."',
    'Sullivan draws a graceful arc of twilight: "Let them swing at echoes while we press the advantage."',
    'A calm shimmer settles over Brent and Path: "My veil and your wards—a fine pairing."',
    'Sullivan smiles faintly beneath his cloak: "Now you see us... and now you strike the fog."',
  ],
  veteran: [
    'Sullivan drapes the field in layered twilight: "Echo Veil woven—every threat dulled before it lands."',
    'Starlight curtains shimmer seamlessly around the party: "We move as ghosts to their eyes."',
    'Sullivan nods to Brent and Path: "Strike freely—the veil will drink their retaliation."',
    'Twilight silk hums with veteran control: "Not a clean blow gets through this dusk."',
  ],
  master: [
    'An expanse of starlit dusk unfurls at Sullivan\'s command: "Walk unseen within the ancient veil, my friends."',
    'Reality itself seems to blur around the fellowship: "Their blades part only moonlight and mist."',
    'Sullivan\'s voice echoes softly across the valley: "No malice finds purchase beneath a master\'s veil."',
    'Silver constellations weave a seamless refuge: "Stand unharmed—the night shields its own."',
  ],
};

const SULLIVAN_RESONANCE_LINES: TieredLines = {
  novice: [
    'Sullivan raises a hand as an ancient chord hums through the fog: "This is not the crude trick the warrants claim..."',
    'A haunting resonance ripples from Sullivan\'s palm: "Listen closely—the ancient echoes remember far older names than ours."',
    'Starlight arcs off Sullivan\'s fingertips: "Every echo in this valley answers when I call."',
    'Sullivan speaks with quiet gravity: "Feel the weight of a hundred forgotten nights!"',
  ],
  seasoned: [
    'A crystalline chord rings through the fog: "Resonance aligned—let the echo shatter your guard!"',
    'Sullivan sweeps his sleeve in a bright indigo arc: "The valley sings with us now—hear it!"',
    'Twilight harmonics ripple across the battlefield: "A sharper note than last time—brace yourself."',
    'Silver sparks trail Sullivan\'s gesture: "Memories endure far longer than steel."',
  ],
  veteran: [
    'Sullivan strikes a deep, resonant note in the air: "A chorus of twilight—break before it!"',
    'Indigo starlight spears forward with veteran precision: "I no longer hide what I can weave."',
    'Sullivan\'s cloak billows in luminous wind: "Every echo we\'ve carried strikes as one!"',
    'A ringing wave of silver memory crashes home: "Hold fast to your sanity—here comes the chord!"',
  ],
  master: [
    'The whole valley seems to hum in harmony with Sullivan\'s hand: "Hear the song of the Veiled Remnant!"',
    'Pure umbral resonance tears through the gloom: "Centuries of memory, honed to a single luminous edge!"',
    'Sullivan speaks barely above a whisper, yet the stones tremble: "Resonate—and unravel."',
    'Constellations bloom along Sullivan\'s sleeves: "Nothing in the fog outlasts the ancient chord!"',
  ],
};

const SULLIVAN_UNVEIL_LINES: TieredLines = {
  novice: [
    'Sullivan sheds his mortal veil in a surging pillar of starlight, awakening his true Veiled Remnant form! (+55% Power, -30% Dmg Taken & Enhanced Drain/Veil)',
    'Radiant twilight echoes and spinning ancient runes erupt around Sullivan as he unleashes his true Veiled Remnant form! (+55% Power, -30% Dmg Taken & Enhanced Drain/Veil)',
  ],
  seasoned: [
    'Sullivan drops all restraint in a pillar of silver-indigo starlight: "For my friends, I cast off the disguise—behold the Veiled Remnant!" (+55% Power, -30% Dmg Taken)',
    'Ancient constellations ignite around Sullivan\'s cloak: "No more hiding in half-measures—Veiled Remnant awakened!" (+55% Power, -30% Dmg Taken)',
  ],
  veteran: [
    'Twin rings of starlight runes blaze around Sullivan: "You\'ve pushed us far enough—now face a true Veiled Remnant!" (+55% Power, -30% Dmg Taken)',
    'Sullivan rises on a tide of indigo luminance: "With Brent and Path beside me, I fear my own nature no longer!" (+55% Power, -30% Dmg Taken)',
  ],
  master: [
    'A sovereign pillar of twilight starlight splits the sky around Sullivan: "The Remnant stands unveiled—witness eternity!" (+55% Power, -30% Dmg Taken)',
    'Silver-gold runes wheel like galaxies at Sullivan\'s feet: "Let the valley remember who walks beside its defenders!" (+55% Power, -30% Dmg Taken)',
  ],
};

const SULLIVAN_SURGE_LINES: TieredLines = {
  novice: [
    'Sullivan raises both hands as a thousand silver-gold constellations wheel overhead: "ECLIPSE OF A THOUSAND ECHOES!"',
    'Ancient starlight converges around Sullivan\'s fingertips in resonant harmony: "Witness the memory of the valley—ECLIPSE OF A THOUSAND ECHOES!"',
  ],
  seasoned: [
    'Twilight stars gather in a breathtaking ring around Sullivan: "Every voice this road remembers—ECLIPSE OF A THOUSAND ECHOES!"',
    'Sullivan lifts both hands in luminous command: "Night and memory answer as one—ECLIPSE OF A THOUSAND ECHOES!"',
  ],
  veteran: [
    'Indigo starlight floods the battlefield as Sullivan speaks the old chords: "For this fellowship—ECLIPSE OF A THOUSAND ECHOES!"',
    'A grand celestial seal turns overhead: "Let every shadow be weighed and found wanting—ECLIPSE OF A THOUSAND ECHOES!"',
  ],
  master: [
    'The heavens themselves bend into Sullivan\'s twilight eclipse: "ALL MEMORIES CONVERGE—ECLIPSE OF A THOUSAND ECHOES!"',
    'Silver-gold memory constellations cascade across the dusk: "Behold the unbroken song of the Remnant—ECLIPSE OF A THOUSAND ECHOES!"',
  ],
};

// ============================================================================
// PUBLIC CALLOUT GETTERS
// ============================================================================

export type BrentActionKey =
  | 'strike'
  | 'lunge'
  | 'ward'
  | 'ward_aegis'
  | 'ward_thorns'
  | 'ward_banish'
  | 'resolve_surge';

export function getBrentActionLine(action: BrentActionKey, level: number): string {
  const tier = getLevelTier(level);
  const map: Record<BrentActionKey, TieredLines> = {
    strike: BRENT_STRIKE_LINES,
    lunge: BRENT_LUNGE_LINES,
    ward: BRENT_WARD_LINES,
    ward_aegis: BRENT_WARD_AEGIS_LINES,
    ward_thorns: BRENT_WARD_THORNS_LINES,
    ward_banish: BRENT_WARD_BANISH_LINES,
    resolve_surge: BRENT_SURGE_LINES,
  };
  return pickFresh(`brent:${action}:${tier}`, map[action][tier]);
}

export type PathActionKey =
  | 'staff'
  | 'oakbreaker'
  | 'oakbreaker_protect'
  | 'mend'
  | 'mend_self'
  | 'mend_sullivan'
  | 'soothe'
  | 'holy'
  | 'resolve_surge';

export function getPathActionLine(action: PathActionKey, level: number): string {
  const tier = getLevelTier(level);
  const map: Record<PathActionKey, TieredLines> = {
    staff: PATH_STAFF_LINES,
    oakbreaker: PATH_OAKBREAKER_LINES,
    oakbreaker_protect: PATH_OAKBREAKER_PROTECT_BRENT_LINES,
    mend: PATH_MEND_BRENT_LINES,
    mend_self: PATH_MEND_SELF_LINES,
    mend_sullivan: PATH_MEND_SULLIVAN_LINES,
    soothe: PATH_SOOTHE_LINES,
    holy: PATH_HOLY_LINES,
    resolve_surge: PATH_SURGE_LINES,
  };
  return pickFresh(`path:${action}:${tier}`, map[action][tier]);
}

export type SullivanActionKey =
  | 'memory_drain'
  | 'echo_veil'
  | 'resonance'
  | 'unveil'
  | 'resolve_surge';

export function getSullivanActionLine(action: SullivanActionKey, level: number): string {
  const tier = getLevelTier(level);
  const map: Record<SullivanActionKey, TieredLines> = {
    memory_drain: SULLIVAN_MEMORY_DRAIN_LINES,
    echo_veil: SULLIVAN_ECHO_VEIL_LINES,
    resonance: SULLIVAN_RESONANCE_LINES,
    unveil: SULLIVAN_UNVEIL_LINES,
    resolve_surge: SULLIVAN_SURGE_LINES,
  };
  return pickFresh(`sullivan:${action}:${tier}`, map[action][tier]);
}

// ============================================================================
// LEVEL-TIERED OPENING BANTER (for standard roaming & dungeon foes)
// ============================================================================

const STANDARD_OPENING_BY_TIER: Record<BattleLevelTier, { duo: readonly string[]; trio: readonly string[] }> = {
  novice: {
    duo: [
      'Brent bounces on his heels, rapier gleaming: "Leave it to me, Path—this\'ll take three seconds!"\nPath sighs: "Raise a Ward first, Cutlass—you always bite off more than you can chew!"',
      'Brent grins eagerly: "Ha! Just a warm-up—watch this masterwork footwork, Path!"\nPath mutters: "Please stay in healing range, Cutlass..."',
      'Brent points his blade down the misty cobbles: "Easy pickings! Right, Path?"\nPath laughs dryly: "You said that right before the rain barrel incident, Cutlass."',
    ],
    trio: [
      'Brent grins, flourishing his rapier: "Three of us now—let\'s show this thing what we can do!"\nSullivan murmurs: "Do try not to rush ahead of my veil, Brent."',
      'Path plants his oak staff beside Brent and Sullivan: "Wards, light, and twilight echoes—stay sharp, everyone!"',
    ],
  },
  seasoned: {
    duo: [
      'Brent drops cleanly into his guard: "We\'ve cleared plenty of these by now—ready, Path?"\nPath smiles: "Right at your shoulder, Cutlass!"',
      'Brent taps his rapier hilt with a confident smirk: "My wards are steadier and my edge is sharper—let\'s make this quick!"',
      'Path twirls his oak staff once: "Look at that stance, Cutlass—you\'re actually pacing yourself now!"\nBrent grins: "Learned from the best healer on the road!"',
    ],
    trio: [
      'Brent nods to his companions: "I\'ll anchor the front—Path, keep the light ready; Sullivan, soften their swing!"\nSullivan inclines his head: "Gladly."',
      'Path chuckles warmly: "Look at us—moving like a real company now! Ready when you are, Cutlass."',
      'Sullivan shifts into a poised stance: "You two set the tempo; my echoes will weave right through the gaps."',
    ],
  },
  veteran: {
    duo: [
      'Brent\'s eyes narrow with cool veteran focus: "Same mist, sharper blades. Let\'s clear the road, Path."\nPath nods: "On your mark, Cutlass."',
      'Brent draws his rapier in one fluid motion: "Not even a shiver anymore—just clean work."\nPath smiles: "And I\'ve got your blind side locked down."',
      'Path plants his iron-shod staff with quiet authority: "We\'ve weathered far darker haunts than this, Cutlass. Lead on."',
    ],
    trio: [
      'Brent exchanges a knowing glance with Path and Sullivan: "You know the drill—break their rhythm before they find it."',
      'Sullivan observes calmly: "A Hunter, a healer, and a Remnant—poor odds for whatever lurks in this fog."',
      'Path grins softly as emerald light warms his knuckles: "Look how far we\'ve come, Cutlass. Let\'s finish this cleanly!"',
    ],
  },
  master: {
    duo: [
      'Brent steps forward with effortless grace, silver blade humming: "Still testing us, Teyrnas? Let\'s remind the mist who walks this road."',
      'Path smiles serenely, oak staff glowing with faint dawnlight: "Not a shadow between here and the stones can rattle us now, Cutlass."',
      'Brent offers a calm salute to the foe: "Stand aside—or fall in three heartbeats. Your choice."',
    ],
    trio: [
      'Brent, Path, and Sullivan fall into effortless formation. Brent smirks: "We don\'t even need to call the plays anymore."\nPath laughs: "Still feels good to watch!"',
      'Sullivan murmurs with quiet pride: "Steel, dawnlight, and ancient twilight in perfect harmony. This won\'t take long."',
      'Brent\'s crimson coat settles in the mist: "Whatever this road throws at us, we answer together—let\'s end it."',
    ],
  },
};

const TIERED_OPENING_KINDS: ReadonlySet<EnemyKind> = new Set([
  'ghoul',
  'phantom',
  'wolf_pack',
  'crypt_crawler',
  'bone_wisp',
  'blight_stalker',
]);

export function getBattleOpeningLine(
  enemyKind: EnemyKind,
  enemyName: string,
  fallbackLines: readonly string[],
  partyAvgLevel: number,
  sullivanInBattle: boolean
): string {
  if (gameStore.isHearthguardPartyActive()) {
    const hgOpenings = [
      `${enemyName} steps out of the cloister mist!\nSullivan lifts a luminous indigo hand: "Keep your breathing steady, Pemberton—let the power answer your will. Lady Elenora, cover our flank."`,
      `${enemyName} bars the marble passage!\nPemberton draws his twin rapiers as crimson sparks curl along his sleeves: "Stay behind me, Mother—Sullivan, lead the pace."`,
      `${enemyName} closes in through the lantern-lit shadows!\nLady Llew clicks both flintlocks with unruffled poise: "Mind your posture, Pemberton. Let us show these echoes what the Hearthguard is made of."`,
      `${enemyName} lunges from the colonnade!\nSullivan steps forward calmly: "Together now—Hearthguard formation!"`,
    ];
    return pickFresh(`opening:hearthguard:${enemyKind}`, hgOpenings);
  }
  if (gameStore.isLlewPartyActive()) {
    if (gameStore.isPembertonAbsent()) {
      const llewDuoOpenings = [
        `${enemyName} steps into the path!\nOrion grips his war axe tightly: "Watch my flank, Hawke—just the two of us now. Let's cut through!"`,
        `${enemyName} lunges from the shadows!\nHawke raises his greatsword with quiet grit: "Stay sharp, Orion—nothing stops us here."`,
        `${enemyName} blocks the trail ahead!\nOrion plants his boots with grim resolve: "Out of our way, beast—House Llew isn't done yet!"`,
      ];
      return pickFresh(`opening:llew_duo:${enemyKind}`, llewDuoOpenings);
    }
    const llewOpenings = [
      `${enemyName} steps into the path!\nPemberton draws his twin rapiers: "Stay in formation, brothers—let's end this swiftly."`,
      `${enemyName} lunges from the shadows!\nOrion hefts his heavy war axe with a grin: "Finally, something worthy of my steel!"`,
      `${enemyName} blocks the trail ahead!\nHawke rests his greatsword across his shoulder: "Keep your eyes sharp, Pem—I've got our flank."`,
      `${enemyName} closes in for battle!\nPemberton lifts his chin coolly: "House Llew yields to no beast of these wilds. Forward!"`,
    ];
    return pickFresh(`opening:llew:${enemyKind}`, llewOpenings);
  }
  const tier = getLevelTier(partyAvgLevel);
  // Keep story bosses, rivals, and bounties on their authored narrative intros.
  // For regular roaming/dungeon foes at Seasoned+ (or occasionally at Novice), mix in level-tiered banter!
  if (TIERED_OPENING_KINDS.has(enemyKind) && (tier !== 'novice' || Math.random() < 0.45)) {
    const pool = sullivanInBattle
      ? STANDARD_OPENING_BY_TIER[tier].trio
      : STANDARD_OPENING_BY_TIER[tier].duo;
    const banter = pickFresh(`opening:${tier}:${sullivanInBattle ? '3' : '2'}`, pool);
    return `${enemyName} emerges from the mist!\n${banter}`;
  }
  return pickFresh(`opening:fixed:${enemyKind}`, fallbackLines ?? [`${enemyName} blocks the path ahead!`]);
}

// ============================================================================
// IDLE / TURN PROMPT BANTER
// ============================================================================

const TURN_PROMPTS: Record<PartyMemberId, TieredLines> = {
  brent: {
    novice: [
      'Brent bounces on his toes: "My turn! Strike, Silver Lunge, or lay down a Hunter Ward?"',
      'Brent grins, eyeing an opening: "Alright—let\'s show \'em some guild steel!"',
      'Brent adjusts his crimson collar: "What\'s the play—push forward or raise a Ward?"',
    ],
    seasoned: [
      'Brent steadies his breathing: "I see an opening—ready to press the line!"',
      'Brent tests the balance of his rapier: "Ward up or drive straight through?"',
      'Brent glances back at his allies: "Give the word—I\'ll lead the next exchange."',
    ],
    veteran: [
      'Brent reads the foe\'s stance calmly: "Their guard\'s leaning left—your call."',
      'Brent holds the front with cool precision: "Time to dictate the pace."',
      'Brent\'s silver blade gleams steadily: "Strike hard or lock down the ward?"',
    ],
    master: [
      'Brent stands serene amidst the mist: "Every opening is ours—what\'s the move?"',
      'Brent\'s blade hums softly: "One clean decision, and this road is ours."',
      'Brent smiles with quiet mastery: "Say the word—I\'ll cut right through."',
    ],
  },
  path: {
    novice: [
      'Path grips his oak staff: "Need a Gentle Mend, or shall I give them a proper whack?"',
      'Path checks everyone\'s footing: "I\'m right behind you, Cutlass—what do we need?"',
      'Path taps his herbal satchel: "Healing light or oak staff—just say the word!"',
    ],
    seasoned: [
      'Path stands ready, staff aglow: "Everyone holding up? I can mend or strike!"',
      'Path eyes the enemy\'s rhythm: "Soothing light, holy fire, or heavy oak?"',
      'Path offers a steady nod: "You set the pace, Cutlass—I\'ll anchor the party."',
    ],
    veteran: [
      'Path\'s gentle gaze turns sharp: "Say whether we need sanctuary or oak."',
      'Path balances his iron-shod staff effortlessly: "Ready to mend, shield, or smash."',
      'Path watches every angle: "Nobody falls on my watch—what\'s our play?"',
    ],
    master: [
      'Dawnlight curls softly around Path\'s oak staff: "Grace for friends, thunder for foes."',
      'Path stands like an unshakable beacon: "The road is calm where we walk—your call."',
      'Path smiles warmly: "Every spell and strike at the ready, Cutlass."',
    ],
  },
  sullivan: {
    novice: [
      'Sullivan lifts a gloved hand: "Shall I sap their fury with Memory Drain, or raise an Echo Veil?"',
      'Sullivan tracks the shadows: "My echoes are ready whenever you need them."',
      'Sullivan murmurs quietly: "A veil to guard us, or resonance to strike?"',
    ],
    seasoned: [
      'Sullivan weaves idle sparks of indigo: "Their resolve is fraying—shall I draw it away?"',
      'Sullivan glances calmly at Brent and Path: "Tell me where twilight serves us best."',
      'Sullivan\'s cloak stirs with silver light: "Ready to dim their edge or pierce their guard."',
    ],
    veteran: [
      'Sullivan\'s resonance hums like a distant bell: "I have the measure of this foe."',
      'Sullivan steadies the twilight echoes around his sleeves: "Drain, veil, or shatter—name it."',
      'Sullivan offers a faint, confident smile: "Every echo in this fog is listening."',
    ],
    master: [
      'Starlight orbits Sullivan\'s fingertips: "The twilight awaits my cue—command it."',
      'Sullivan speaks with tranquil power: "Memory, veil, or eclipse—the choice is ours."',
      'Sullivan\'s silver gaze shines serenely: "Let us finish this with grace."',
    ],
  },
};

export function getTurnPromptLine(
  actor: PartyMemberId,
  level: number,
  opts: { brentHp: number; brentMaxHp: number; pathHp: number; pathMaxHp: number; sullivanHp: number; sullivanMaxHp: number; sullivanInBattle: boolean }
): string {
  if (gameStore.isHearthguardPartyActive()) {
    const hgPrompts: Record<PartyMemberId, string[]> = {
      brent: [
        'Sullivan lifts an indigo-lit palm: "Shall I press with Veiled Resonance, draw their vigor, or raise an Echo Veil?"',
        'Sullivan scans the cloister shadows calmly: "I have the rhythm of this foe—what is our next move?"',
        'Starlight orbits Sullivan\'s fingertips: "Stay steady, Pemberton—tell me where my resonance serves best."',
      ],
      path: [
        'Pemberton shifts his twin rapiers as crimson sparks flicker: "Double Feint, Crimson Flourish, or a Hearthguard Rally?"',
        'Pemberton steadies his stance beside Lady Llew: "I\'m keeping the current under control—your call."',
        'Pemberton eyes an opening in their guard: "Give the word, Sullivan—I\'ll drive straight through."',
      ],
      sullivan: [
        'Lady Llew tilts her brass monocle with calm poise: "Twin Flintlock Shot, Gilded Crossfire, or shall I steady the line?"',
        'Lady Llew checks both flintlocks effortlessly: "Do point out whichever creature has annoyed you most."',
        'Lady Llew stands unruffled amidst the mist: "A clean volley or a moment of poise—your choice."',
      ],
    };
    return pickFresh(`turn:hearthguard:${actor}`, hgPrompts[actor]);
  }
  if (gameStore.isLlewPartyActive()) {
    if (gameStore.isPembertonAbsent()) {
      const llewDuoPrompts: Record<PartyMemberId, string[]> = {
        brent: ['Orion plants his boots firmly: "Nobody gets past House Llew—what\'s the call?"'],
        path: [
          'Orion grips his war axe firmly: "Right beside you, Hawke—ready to cleave or toss a cordial!"',
          'Orion plants his boots with quiet determination: "Nobody gets past House Llew—what\'s the call?"',
          'Orion exhales steadily, axe raised: "Stay tight, Hawke—let\'s clear this path!"',
        ],
        sullivan: [
          'Hawke scans the foe\'s footing: "I\'ve got the angle, Orion—strike, potion, or chain together?"',
          'Hawke taps his greatsword flat against his shoulder: "Ready when you are—let\'s finish this cleanly."',
          'Hawke narrows his eyes sharply: "Stay tight, Orion—I\'ll open their guard."',
        ],
      };
      return pickFresh(`prompt:llew_duo:${actor}`, llewDuoPrompts[actor]);
    }
    const llewPrompts: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton flourishes his twin rapiers: "An opening presents itself—shall I press the duel or call a Brotherhood Chain?"',
        'Pemberton eyes the foe coolly: "Precision and poise. Give the word and I\'ll cut through their guard."',
        'Pemberton glances sidelong with a smirk: "Keep up on the flank, Halston—or shall I say Hawke? Ready to chain?"',
      ],
      path: [
        'Orion rolls his broad shoulders, gripping his war axe: "Point me at \'em, Pem! Ready to cleave or toss a cordial!"',
        'Orion grins fiercely: "Watch and learn, Halston the Third—time for a proper axe swing!"',
        'Orion plants his boots firmly: "Nobody gets past House Llew—what\'s the call?"',
      ],
      sullivan: [
        'Hawke balances his greatsword with a wry smirk: "Watch this arc—and call me Halston one more time, Orion, I dare you."',
        'Hawke scans the foe\'s footing: "I\'ve got the angle—strike, potion, or chain with the brothers?"',
        'Hawke taps his greatsword flat against his shoulder: "Ready when you are—let\'s finish this cleanly."',
      ],
    };
    return pickFresh(`prompt:llew:${actor}`, llewPrompts[actor]);
  }
  const tier = getLevelTier(level);
  if (actor === 'path') {
    if (opts.brentHp <= 0) {
      return pickFresh('prompt:path:brentko', [
        'Path grips his battle staff urgently: "Hang on, Cutlass! I\'ll get you back on your feet!"',
        'Path\'s eyes blaze with emerald light: "Not on my watch, Brent—let me bring you back!"',
      ]);
    }
    if (opts.brentHp <= opts.brentMaxHp * 0.42) {
      return pickFresh('prompt:path:brentlow', [
        'Path frowns gently: "Cutlass, you\'re hurt! Hold still and let me patch you up."',
        'Path reaches for his satchel: "Brent, you\'re looking bruised—shall I cast Gentle Mend?"',
      ]);
    }
    if (opts.sullivanInBattle && opts.sullivanHp <= 0) {
      return 'Path calls out urgently: "Sullivan\'s down! Let me bring him back with Gentle Mend!"';
    }
    if (opts.sullivanInBattle && opts.sullivanHp <= opts.sullivanMaxHp * 0.42) {
      return 'Path glances toward Sullivan: "Sullivan took a hard knock—I can mend him right now!"';
    }
  }
  return pickFresh(`prompt:${actor}:${tier}`, TURN_PROMPTS[actor][tier]);
}

// ============================================================================
// HURT / HEAVY-HIT / LOW-HP / KO REACTIONS
// ============================================================================

export interface HitReactionContext {
  target: PartyMemberId;
  damage: number;
  targetHpAfter: number;
  targetMaxHp: number;
  isSpecial: boolean;
  wasMitigated: boolean;
  brentAlive: boolean;
  pathAlive: boolean;
  sullivanAlive: boolean;
  sullivanInBattle: boolean;
  levels: Record<PartyMemberId, number>;
}

const SELF_HEAVY_HIT_LINES: Record<PartyMemberId, TieredLines> = {
  brent: {
    novice: [
      'Brent winces, shaking out his sword-arm: "Oof—alright, that one actually stung!"',
      'Brent staggers back a half-step, grinning through a grimace: "Whoa! Okay, note to self—duck faster!"',
      'Brent rubs his shoulder, eyes wide: "Hey! Watch the coat—that hit like a runaway cart!"',
      'Brent catches his breath with a scrappy scowl: "Ow! Fine, you\'ve got my full attention now!"',
    ],
    seasoned: [
      'Brent grits his teeth and resets his stance: "Ngh—heavy swing! Won\'t catch me twice with that!"',
      'Brent slides back on his boots, sparks on his guard: "Solid hit... good thing I\'ve got tougher ribs now!"',
      'Brent wipes a smudge from his cheek: "Tch! Felt that one through my boots—my turn!"',
      'Brent steadies his rapier with a fierce grin: "Hit me like that again and you\'ll regret it!"',
    ],
    veteran: [
      'Brent absorbs the impact and plants his heel: "Hard blow—didn\'t break my guard, though."',
      'Brent exhales sharply, eyes narrowing: "Not bad. Now let me return the favor with interest."',
      'Brent shakes off the shockwave without flinching: "I\'ve taken worse from the Llew brothers—keep coming."',
      'Brent\'s jaw sets in veteran grit: "That had weight behind it. Good—wakes the blood up."',
    ],
    master: [
      'Brent shifts his weight cleanly through the blow: "A fierce strike... yet I still stand."',
      'Brent meets the foe\'s gaze with icy calm: "You landed one. Make peace with it—it\'s your last."',
      'Brent\'s crimson coat settles as he raises his blade: "Impressive force. Hardly enough to move me."',
      'Brent breathes out slowly, steel gleaming: "A scratch on seasoned armor—nothing more."',
    ],
  },
  path: {
    novice: [
      'Path stumbles back, clutching his ribs: "Ugh! That packed a wallop—my satchel nearly flew off!"',
      'Path winces, planting his oak staff to stay upright: "Oof! Careful—healers bruise easily too, you know!"',
      'Path catches his breath with a wry grimace: "Whoa—alright, that rattled my teeth!"',
      'Path blinks away a wince: "Ow! Good thing I packed extra bandages..."',
    ],
    seasoned: [
      'Path braces his oak staff against the cobbles: "Ngh—heavy hit! Good thing I\'m sturdier than I look!"',
      'Path exhales sharply and straightens up: "Oof... alright, politeness is officially over!"',
      'Path shakes out his bruised shoulder: "That stung—but I\'m not letting go of this line!"',
      'Path steadies his breathing with emerald light: "Takes more than one hard knock to shake me now."',
    ],
    veteran: [
      'Path absorbs the blow like rooted oak: "Hard strike—and I\'m still right here."',
      'Path\'s gentle brow furrows in stern resolve: "You hit hard. Let\'s see how well you take oak in return."',
      'Path exhales calmly, gripping his staff tighter: "Bruised, not broken—my friends still need me standing."',
      'Path plants both boots firmly: "A heavy blow, yes—but my footing holds."',
    ],
    master: [
      'Path stands unmoved as emerald motes soothe the sting: "Strike the oak all you wish—the roots hold deep."',
      'Path smiles faintly through the impact: "Is that all the mist can muster? Still standing."',
      'Path steadies his staff with tranquil grit: "I\'ve shouldered heavier burdens than that."',
      'With serene defiance, Path raises his chin: "You\'ll need far more to dim this light."',
    ],
  },
  sullivan: {
    novice: [
      'Sullivan staggers back, catching his balance: "Ngh... sharp blow. My veil slipped for a heartbeat."',
      'Sullivan presses a gloved hand to his side: "Tch... I had forgotten how much iron and claw can sting."',
      'Sullivan steadies himself with a sharp breath: "A harsh strike... I must keep my guard tighter."',
      'Sullivan winces quietly beneath his cloak: "That cut deeper than I expected..."',
    ],
    seasoned: [
      'Sullivan glides back to absorb the shock: "A heavy blow—I won\'t misread that angle again."',
      'Sullivan\'s gaze narrows: "Stings like winter wind... yet my resonance holds."',
      'Sullivan steadies his breath with a wry glance: "Brutal, if inelegant. Still standing."',
      'Sullivan exhales a hush of umbral resonance: "That drew blood—now you have my full attention."',
    ],
    veteran: [
      'Sullivan rides the impact with fluid grace: "Forceful... yet my cloak still stands between you and my friends."',
      'Sullivan\'s gaze hardens like cold starlight: "A painful strike—and a costly mistake to leave yourself open."',
      'Sullivan steadies his breath without a flinch: "I have endured centuries of twilight; this will not undo me."',
      'Sullivan tilts his head coolly: "Sharp. Let us see how you answer twilight in kind."',
    ],
    master: [
      'Indigo sparks scatter off Sullivan\'s cloak: "A worthy blow—scarcely a ripple in the veil."',
      'Sullivan stands serene as starlight seals the sting: "Pain is only another memory—and I master them all."',
      'Sullivan steadies his stance: "You struck true. It will not avail you."',
      'Sullivan adjusts his sleeve with quiet majesty: "A fleeting sting against an ancient tide."',
    ],
  },
};

const SELF_CRITICAL_HP_LINES: Record<PartyMemberId, TieredLines> = {
  brent: {
    novice: [
      'Brent pants hard, leaning on his rapier: "Huff... okay, that really hurt—Path, a little help here?!"',
      'Brent wipes his brow, knees trembling slightly: "Still standing! Barely... don\'t count me out yet!"',
      'Brent grits his teeth, crimson coat tattered: "Ugh—I\'m running on grit here, Path!"',
    ],
    seasoned: [
      'Brent drops to one knee for a heartbeat, then springs back up: "Not done yet! Keep your eyes on my blade!"',
      'Brent breathes raggedly with a stubborn smirk: "Alright, I\'m hurting—Path, whenever you\'ve got a spare Mend!"',
      'Brent tightens his grip on the rapier: "Still in the fight! You haven\'t dropped me yet!"',
    ],
    veteran: [
      'Brent spits out a sharp breath, stance low and lethal: "Bleeding, sure—but nowhere near finished."',
      'Brent plants his boots despite the wounds: "A Hunter holds the line until the last breath."',
      'Brent flashes a fierce, battered grin: "Cornering me just makes my riposte sharper."',
    ],
    master: [
      'Brent stands bloodied yet utterly unbowed: "Wounded—never broken. Come take another step."',
      'Brent\'s eyes blaze like banked embers: "You\'ve pushed me to the edge—now watch what answers."',
      'Brent raises his silver tip with steady hands: "Even on my last breath, this guard does not fall."',
    ],
  },
  path: {
    novice: [
      'Path leans heavily on his oak staff: "Whew... I\'m running low, Cutlass—need to patch myself up!"',
      'Path winces, clutching his side: "Ugh... can\'t let myself drop now—stay sharp, Brent!"',
      'Path catches his breath shakily: "That really took the wind out of me..."',
    ],
    seasoned: [
      'Path steadies himself against his staff: "I\'m hurting, Cutlass—give me a heartbeat to mend!"',
      'Path breathes through the ache: "Still on my feet—nobody\'s taking me out of this fight!"',
      'Path\'s knuckles whiten on the oak: "Rough hit... good thing I know a healing word or two."',
    ],
    veteran: [
      'Path refuses to yield a single step: "I\'ve mended worse on colder roads—I\'m still standing."',
      'Path exhales firmly, emerald sparks flickering: "Bruised to the bone, yet my staff stays up."',
      'Path meets the enemy\'s glare steadily: "You\'ll have to work harder than that to drop this healer."',
    ],
    master: [
      'Path stands battered yet luminous: "The dawn flickers—it never goes out."',
      'Path plants his staff like a pillar of stone: "Wounded, yes—unbroken, always."',
      'Path smiles calmly through the pain: "My light burns brightest when the night presses close."',
    ],
  },
  sullivan: {
    novice: [
      'Sullivan breathes softly, twilight echoes fraying at his hem: "My strength ebbs... I must be careful..."',
      'Sullivan steadies himself against the wind: "Ngh... my mortal guise is wearing dangerously thin."',
      'Sullivan glances at his companions: "Forgive me... I took the worst of that."',
    ],
    seasoned: [
      'Sullivan\'s expression sharpens: "Pushed to the brink... then let the echoes answer."',
      'Sullivan catches his breath, cloak tattered: "Still standing, Brent—do not fret for me yet."',
      'Sullivan grips his sleeve tightly: "A few more blows like that and I\'ll have no choice but to unveil..."',
    ],
    veteran: [
      'Sullivan stands poised despite his wounds: "Thin ice—yet my resonance remains unbroken."',
      'Sullivan exhales a silver shimmer: "Wounded, not defeated. Hold the line beside me."',
      'Sullivan\'s voice drops to a resonant hush: "You press too close to what sleeps beneath my cloak."',
    ],
    master: [
      'Starlight leaks from every seam of Sullivan\'s cloak: "At the edge of twilight, my true strength wakes."',
      'Sullivan stands serene amidst his wounds: "Even frayed, an ancient echo does not break."',
      'Sullivan gazes calmly through the fog: "You have bled me—now face the tide."',
    ],
  },
};

const ALLY_HEAVY_OR_LOW_REACTIONS: Record<
  PartyMemberId, // who got hurt
  Partial<Record<PartyMemberId, readonly string[]>> // who reacts
> = {
  brent: {
    path: [
      'Path winces: "Cutlass, you\'re bleeding badly—let me patch you up!"',
      'Path calls out: "Easy, Brent! Stay behind my staff for a breath!"',
      'Path\'s eyes widen: "Ouch—Cutlass, that looked nasty! Hold still on my turn!"',
      'Path grips his oak staff fiercely: "Brent! Don\'t push your luck—my healing light is ready!"',
    ],
    sullivan: [
      'Sullivan\'s voice tightens: "Brent! Don\'t shoulder every blow alone—let my veil take the next!"',
      'Sullivan glances sharply at Brent: "You took that hard, young Hunter—steady your footing!"',
      'Sullivan murmurs with rare urgency: "Hold fast, Brent—Path and I are right behind you."',
    ],
  },
  path: {
    brent: [
      'Brent glances back anxiously: "Path! You took a nasty hit—don\'t forget to heal yourself!"',
      'Brent tightens his grip: "Hold steady, Path—I\'ll draw its focus!"',
      'Brent scowls fiercely at the foe: "Hey! Pick on the guy with the sword, not my healer!"',
      'Brent shifts defensively toward Path: "You alright back there, Path? Keep behind my ward!"',
    ],
    sullivan: [
      'Sullivan steps half-forward, cloak flaring: "Path! Stay behind my echo veil for a breath—you\'re hurt."',
      'Sullivan\'s eyes flash silver: "They struck our healer... they\'ll pay for that oversight."',
      'Sullivan murmurs earnestly: "Tend to yourself first, Path—Brent and I will hold them off."',
    ],
  },
  sullivan: {
    path: [
      'Path calls out: "Sullivan, you\'re hurt—step back and let me mend that!"',
      'Path frowns with concern: "That was a rough blow, Sullivan—hold on, warmth is coming!"',
      'Path raises his staff anxiously: "Don\'t shoulder that in silence, Sullivan—let me heal you!"',
    ],
    brent: [
      'Brent glances over: "Careful, Sullivan—you\'re looking worn thin!"',
      'Brent snaps his rapier up: "Hey, Sullivan—stay behind my ward! I\'ve got the front!"',
      'Brent grits his teeth: "Whoa, nasty hit—hang tough, Sullivan, we\'re turning this around!"',
    ],
  },
};

const ALLY_KO_REACTIONS: Record<
  PartyMemberId, // who fell
  Partial<Record<PartyMemberId, readonly string[]>>
> = {
  brent: {
    path: [
      'Path cries out: "Brent!! Hang on, Cutlass—I\'m getting you back up!"',
      'Path steps forward fiercely: "No! Stay down a breath, Cutlass—my healing light is coming!"',
      'Path plants his oak staff with furious resolve: "You\'re NOT staying down, Brent—hold on!"',
    ],
    sullivan: [
      'Sullivan\'s voice sharpens: "Brent has fallen! Hold on—I won\'t let this end here!"',
      'Sullivan\'s eyes blaze silver-indigo: "You struck down the Hunter... now deal with me!"',
    ],
  },
  path: {
    brent: [
      'Brent shouts: "Path!! Hey—nobody lays a hand on my healer!"',
      'Brent\'s grin vanishes: "Path! Stay with me—I\'ll finish this fast!"',
      'Brent\'s eyes flash crimson-gold: "Path is down... alright, NOW you\'ve made me mad!"',
    ],
    sullivan: [
      'Sullivan whispers grimly: "Path is down... then the veil stands firm until this ends."',
      'Sullivan\'s cloak whips in silver wind: "The gentlest heart among us, felled... unforgivable."',
    ],
  },
  sullivan: {
    path: [
      'Path gasps: "Sullivan! Hold on—I\'ll bring you back with Gentle Mend!"',
      'Path\'s staff flares bright emerald: "Stay with us, Sullivan—you\'re not fading on my watch!"',
    ],
    brent: [
      'Brent grits his teeth: "Sullivan\'s down! Hang tight—we\'ve got this!"',
      'Brent plants his boots fiercely: "I promised you weren\'t walking alone anymore, Sullivan—hold on!"',
    ],
  },
};

const MITIGATED_SHUG_LINES: Record<PartyMemberId, readonly string[]> = {
  brent: [
    'Brent smirks behind the glowing barrier: "Ha! Barely scratched the paint!"',
    'Brent taps his blade cleanly: "See? That\'s why you never skimp on wards!"',
    'Brent grins: "Felt like a stiff breeze—nice work, team!"',
  ],
  path: [
    'Path exhales warmly: "Our defenses held—hardly a bruise!"',
    'Path smiles in relief: "That could have been far worse—well shielded!"',
    'Path taps his oak staff: "Steady wards save a lot of bandages!"',
  ],
  sullivan: [
    'Sullivan murmurs dryly: "All that fury, softened to a whisper."',
    'Sullivan inclines his head: "Our veil and wards held admirably."',
    'Sullivan remarks calmly: "Scarcely a ripple through our guard."',
  ],
};

export function getHitReactionLine(ctx: HitReactionContext): string {
  const { target, damage, targetHpAfter, targetMaxHp, isSpecial, wasMitigated, levels } = ctx;
  const hpRatio = targetHpAfter / Math.max(1, targetMaxHp);
  const dmgRatio = damage / Math.max(1, targetMaxHp);

  const livingAllies: PartyMemberId[] = [];
  if (target !== 'brent' && ctx.brentAlive) livingAllies.push('brent');
  if (target !== 'path' && ctx.pathAlive) livingAllies.push('path');
  if (target !== 'sullivan' && ctx.sullivanInBattle && ctx.sullivanAlive) livingAllies.push('sullivan');

  if (gameStore.isHearthguardPartyActive()) {
    const hgKo: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton steps forward with twin rapiers raised: "Sullivan\'s down! Hold the line, Mother—get a Revival Tonic on him!"',
        'Lady Llew clicks her flintlock sharply: "Sullivan has fallen—do not let them press the advantage, Pemberton!"',
      ],
      path: [
        'Lady Llew\'s cool composure flashes with fierce maternal steel: "Touch my son again and you will regret it. Sullivan, a tonic!"',
        'Sullivan weaves a protective arc of indigo light: "Pemberton\'s down—hold fast, Lady Elenora, we\'ll get him back on his feet!"',
      ],
      sullivan: [
        'Pemberton\'s eyes flare bright crimson: "Mother!! Nobody lays a hand on Lady Llew—get a tonic to her now!"',
        'Sullivan steps cleanly between the foe and Lady Llew: "Lady Elenora is down—I\'ll cover you, Pemberton!"',
      ],
    };
    const hgHit: Record<PartyMemberId, string[]> = {
      brent: [
        'Sullivan absorbs the impact with calm poise, indigo wisps steadying around him: "I\'m fine—keep your footing, Pemberton."',
        'Sullivan shifts cleanly out of the brunt of the strike: "A sharp blow, nothing more. Stay focused."',
      ],
      path: [
        'Pemberton grits his teeth as crimson sparks flare along his guard: "Tch—that stung. Stay behind me, Mother!"',
        'Pemberton recovers his stance swiftly: "I\'ve weathered worse than that. Let\'s answer back!"',
      ],
      sullivan: [
        'Lady Llew smooths her plum sleeve with icy disdain: "How terribly uncivilized. My turn."',
        'Lady Llew keeps both flintlocks level without flinching: "Scarcely a scratch—do carry on, Pemberton."',
      ],
    };
    if (targetHpAfter <= 0) {
      return pickFresh(`hit:hg:ko:${target}`, hgKo[target]);
    }
    return pickFresh(`hit:hg:${target}`, hgHit[target]);
  }
  if (gameStore.isLlewPartyActive()) {
    const llewKo: Record<PartyMemberId, Partial<Record<PartyMemberId, string[]>>> = {
      brent: {
        path: [
          'Orion roars in fury: "Pem\'s down! Nobody drops my brother and walks away—get a tonic on him!"',
          'Orion plants himself over Pemberton with his war axe: "Hang tough, Pem! I\'ve got the line!"',
        ],
        sullivan: [
          'Hawke curses under his breath, stepping in front of Pemberton: "Pem\'s down! Toss a Revival Tonic before they press!"',
          'Hawke narrows his eyes sharply: "Stay down a second, Pem—we\'ll get you back on your feet!"',
        ],
      },
      path: {
        brent: [
          'Pemberton\'s poise cracks with rare alarm: "Orion! Damn it—Hawke, get a tonic to Orion immediately!"',
          'Pemberton steps forward with twin rapiers raised: "You\'ll pay for felling my brother!"',
        ],
        sullivan: gameStore.isPembertonAbsent()
          ? [
              'Hawke grits his teeth, sweeping his greatsword wide: "Orion\'s down! Hold on, big guy—I\'m getting a tonic to you!"',
              'Hawke mutters darkly: "Big guy took a nasty one—hang in there, Orion!"',
            ]
          : [
              'Hawke grits his teeth, sweeping his greatsword wide: "Orion\'s down! Cover me while we revive him, Pem!"',
              'Hawke mutters darkly: "Big guy took a nasty one—hang in there, Orion!"',
            ],
      },
      sullivan: {
        brent: [
          'Pemberton snaps sharply: "Hawke! Don\'t you dare stay down—Orion, hold the front while we revive him!"',
          'Pemberton glares furiously across his twin blades: "Touch my youngest brother again and see what happens!"',
        ],
        path: [
          'Orion bellows angrily: "Hawke! Hang on, little brother—we\'re getting you right back up!"',
          'Orion hefts his war axe with a fierce scowl: "Nobody knocks Halston out on my watch!"',
        ],
      },
    };
    const llewLow: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton steadies his ragged breath, cuff torn: "Tch... careless! I need a cordial—or a moment to rally."',
        'Pemberton tightens his grip on both hilts: "House Llew does not yield! Stay sharp, brothers!"',
      ],
      path: gameStore.isPembertonAbsent()
        ? [
            'Orion grunts through a grimace, leaning on his axe: "Ugh—that packed a punch! Still standing, Hawke!"',
            'Orion wipes his brow with a stubborn grin: "Takes more than a few bruises to drop Orion Llew!"',
          ]
        : [
            'Orion grunts through a grimace, leaning on his axe: "Ugh—that packed a punch! Still standing, Pem!"',
            'Orion wipes his brow with a stubborn grin: "Takes more than a few bruises to drop Orion Llew!"',
          ],
      sullivan: [
        'Hawke winces, shifting his greatsword guard: "Tch... getting clipped a bit too often here. Watch my flank."',
        'Hawke catches his breath with a wry smirk: "Alright, that stung—definitely time for a cordial."',
      ],
    };
    const llewHeavy: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton recoils with offended fury: "How dare you scuff my coat! You\'ll regret that blow!"',
        'Pemberton pivots back into stance: "Ngh—crude strength! Let\'s answer with proper steel."',
      ],
      path: [
        'Orion staggers half a step and growls: "Oof! Alright—now you\'ve got my full attention!"',
        'Orion braces his boots with a bark of laughter: "Ha! Hits like a mule—my turn!"',
      ],
      sullivan: [
        'Hawke slides back across the stones: "Ngh—okay, that one actually had some weight behind it."',
        'Hawke shakes out his sword arm: "Clipped me! Won\'t let that angle slip twice."',
      ],
    };
    const llewMitigated: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton deflects the blow cleanly off his twin hilts: "Barely a scratch. Amateurish."',
        'Pemberton smirks coolly: "Our guard held—hardly worth the effort."',
      ],
      path: [
        'Orion shrugs off the glancing hit with a grin: "Hah! Felt like a pebble!"',
        'Orion taps his shoulder guard proudly: "Not getting through House Llew that easily!"',
      ],
      sullivan: [
        'Hawke catches the blow on the flat of his greatsword: "Nice try—not even close."',
        'Hawke smirks dryly: "All that wind-up for a glancing scrape?"',
      ],
    };

    if (targetHpAfter <= 0) {
      const order: PartyMemberId[] =
        target === 'brent' ? ['path', 'sullivan'] : target === 'path' ? ['brent', 'sullivan'] : ['path', 'brent'];
      for (const ally of order) {
        if (livingAllies.includes(ally)) {
          const pool = llewKo[target][ally];
          if (pool && pool.length > 0) return pickFresh(`llew:ko:${target}:${ally}`, pool);
        }
      }
      return '';
    }
    if (hpRatio <= 0.35) {
      return pickFresh(`llew:low:${target}`, llewLow[target]);
    }
    if (dmgRatio >= 0.22 || (isSpecial && dmgRatio >= 0.15)) {
      return pickFresh(`llew:heavy:${target}`, llewHeavy[target]);
    }
    if (wasMitigated && dmgRatio <= 0.12 && Math.random() < 0.45) {
      return pickFresh(`llew:mitigated:${target}`, llewMitigated[target]);
    }
    return '';
  }

  // 1. Target knocked out (0 HP) — always trigger an urgent ally reaction
  if (targetHpAfter <= 0) {
    // Prefer Path reacting to Brent/Sullivan, or Brent reacting to Path
    const preferredOrder: PartyMemberId[] =
      target === 'brent'
        ? ['path', 'sullivan']
        : target === 'path'
          ? ['brent', 'sullivan']
          : ['path', 'brent'];
    for (const ally of preferredOrder) {
      if (livingAllies.includes(ally)) {
        const pool = ALLY_KO_REACTIONS[target][ally];
        if (pool && pool.length > 0) {
          return pickFresh(`ko:${target}:${ally}`, pool);
        }
      }
    }
    return '';
  }

  // 2. Target dropped to critical low HP (<= 35%)
  if (hpRatio <= 0.35) {
    // Alternate between the hurt character speaking up and a living ally checking on them
    const useAlly = livingAllies.length > 0 && Math.random() < 0.55;
    if (useAlly) {
      const ally = livingAllies[Math.floor(Math.random() * livingAllies.length)];
      const pool = ALLY_HEAVY_OR_LOW_REACTIONS[target][ally];
      if (pool && pool.length > 0) {
        return pickFresh(`low:ally:${target}:${ally}`, pool);
      }
    }
    const tier = getLevelTier(levels[target]);
    return pickFresh(`low:self:${target}:${tier}`, SELF_CRITICAL_HP_LINES[target][tier]);
  }

  // 3. Heavy hit (>= 22% max HP, or an enemy special dealing >= 15% max HP)
  if (dmgRatio >= 0.22 || (isSpecial && dmgRatio >= 0.15)) {
    const useAlly = livingAllies.length > 0 && Math.random() < 0.32;
    if (useAlly) {
      const ally = livingAllies[Math.floor(Math.random() * livingAllies.length)];
      const pool = ALLY_HEAVY_OR_LOW_REACTIONS[target][ally];
      if (pool && pool.length > 0) {
        return pickFresh(`heavy:ally:${target}:${ally}`, pool);
      }
    }
    const tier = getLevelTier(levels[target]);
    return pickFresh(`heavy:self:${target}:${tier}`, SELF_HEAVY_HIT_LINES[target][tier]);
  }

  // 4. Mitigated / shrugged-off blow (occasional lively comment)
  if (wasMitigated && dmgRatio <= 0.12 && Math.random() < 0.45) {
    return pickFresh(`mitigated:${target}`, MITIGATED_SHUG_LINES[target]);
  }

  return '';
}

// ============================================================================
// VICTORY / RESOLUTION DIALOGUE (Level-tiered + Party composition + Battle state)
// ============================================================================

const VICTORY_DUO_LINES: TieredLines = {
  novice: [
    'Path dusts off his robes with a chuckle: "Good footwork, Cutlass—you still swing like a deckhand in a gale, though!"',
    'Path leans on his battle staff and smiles: "All in one piece, Cutlass! See what happens when you listen to me?"',
    'Path checks Brent\'s coat for tears: "Honestly, Cutlass, you\'re going to wear out that red coat before we reach the stones."',
    'Brent flourishes his rapier proudly: "Ha! Another one down! Tell me that didn\'t look like a veteran Hunter, Path!"\nPath laughs: "Getting closer every fight, Cutlass!"',
    'Brent grins, catching his breath: "See? Piece of cake!"\nPath wipes his brow: "Whew! Whoever said patrol duty was dull never walked with you, Cutlass."',
    'Path spins his staff once and laughs: "Not bad at all! Though my ribs wouldn\'t mind a quiet stretch of road next."',
  ],
  seasoned: [
    'Brent sheaths his rapier with a crisp click: "Clean finish! We\'re really hitting our stride out here, Path."\nPath smiles: "I\'ll say—barely had to chase after you this time!"',
    'Path taps his oak staff approvingly: "Your Hunter Wards and my light are fitting together like clockwork now, Cutlass."',
    'Brent grins, adjusting his crimson collar: "Not a novice patrol anymore—we\'ve got the measure of this road!"',
    'Path chuckles warmly: "Steady footing, sharp steel, and everyone still smiling. Now that\'s a proper victory!"',
    'Brent offers Path a quick fist-bump: "Couldn\'t have carved through that without you watching my blind side."',
    'Path breathes easy, emerald motes fading: "Each mile makes us tougher, Cutlass. Shall we press on?"',
  ],
  veteran: [
    'Brent flicks mist from his blade in one smooth motion: "Clean, fast, and decisive. Just how I like it."\nPath nods: "A textbook exchange, Cutlass."',
    'Path leans lightly on his iron-shod oak: "Remember when a single ghoul had you bouncing off the cobbles, Cutlass? Look at you now."\nBrent smirks: "Still got the bounce—just better aim."',
    'Brent surveys the clearing fog with calm pride: "No threat on this highway catches us flat-footed anymore."',
    'Path smiles with quiet admiration: "Seasoned steel up front, steady light behind—there\'s no road in Teyrnas we can\'t walk."',
    'Brent sheaths his silver blade effortlessly: "Another haunt quieted. Ready for the next mile, Path?"',
  ],
  master: [
    'Brent slides his rapier home before the mist even settles: "Not a wasted step. We\'ve come a long way from the Crossroads yard, Path."',
    'Path smiles serenely as dawnlight fades from his staff: "The whole road feels lighter once we\'ve passed through, Cutlass."',
    'Brent glances back with quiet warmth: "Best healer in Teyrnas, best partner I could ask for. Nothing stops us."',
    'Path chuckles softly: "They\'ll be telling fireside tales about a red coat and an oak staff for years, Cutlass."',
    'With effortless poise, Brent and Path share a knowing nod—masters of the foggy road, ready for whatever lies ahead.',
  ],
};

const VICTORY_TRIO_LINES: TieredLines = {
  novice: [
    'Brent beams at both companions: "A Hunter, a healer, and a wandering mystic—ha! Nothing stands a chance against us!"\nSullivan offers a faint smile: "An unusual rhythm, yet it works."',
    'Path laughs warmly: "We\'re still finding our step as three, and already look what we can handle!"',
    'Sullivan lowers his gaze with a quiet nod: "You fight with startling heart, Brent and Path. I am glad to stand at your side."',
    'Brent grins, wiping his blade: "Your echoes saved my hide back there, Sullivan—and Path kept us all breathing!"',
  ],
  seasoned: [
    'Sullivan inclines his head with genuine warmth: "Steel, dawnlight, and twilight echoes—our timing grows sharper with every skirmish."',
    'Brent grins over his shoulder: "Did you see that combo? Wards up, veil shimmering, staff swinging—we\'re unstoppable!"\nPath chuckles: "Steady now, Cutlass—though we DID look sharp!"',
    'Path smiles at Sullivan: "You\'re fitting right in with us, Sullivan. Even Brent\'s recklessness doesn\'t rattle you anymore!"\nSullivan replies dryly: "I have learned to anticipate it."',
    'Brent sheaths his rapier briskly: "Three different gifts, one solid front. Teyrnas doesn\'t know what hit it."',
    'Sullivan lets a silver wisp fade from his palm: "Another quiet stretch of road won together. Well fought, both of you."',
  ],
  veteran: [
    'Brent nods to Path and Sullivan with earned trust: "Didn\'t even need to shout a warning—we read each other like old friends."',
    'Path taps his oak staff proudly: "A veteran Hunter, a resolute healer, and a master of the veil—no wonder the mist gives way before us."',
    'Sullivan\'s expression softens: "For centuries I walked these roads alone. Fighting beside you two... feels like coming home."',
    'Brent smirks as the fog clears: "Pemberton Llew would lose his silk handkerchief if he saw how clean our teamwork is now."',
    'Path chuckles warmly while Sullivan gives a rare, amused nod: "Not a scratch we couldn\'t answer, and not a foe we couldn\'t turn."',
  ],
  master: [
    'Brent sheaths his silver blade in tranquil silence, sharing a proud smile with Path and Sullivan: "Three oaths, one unbroken fellowship. Nothing in Teyrnas breaks this line."',
    'Sullivan\'s cloak settles in fading starlight: "Even the oldest memories in this valley have rarely witnessed harmony like ours."',
    'Path lowers his radiant oak staff with a serene laugh: "Steel, dawn, and twilight—we\'ve turned the darkest roads of Teyrnas into our own."',
    'Brent looks down the clearing highway: "From rookie patrol to legends of the mist... glad I walked every mile with you two."',
    'Sullivan bows slightly to his companions: "Masterfully done, Brent and Path. Let the road ahead remember our names."',
  ],
};

const VICTORY_CLOSE_CALL_DUO_LINES: readonly string[] = [
  'Brent exhales heavily, leaning on his rapier: "Whew... too close! Remind me to buy the next round of oatbread, Path."\nPath laughs breathlessly: "Deal—after I bandage those scrapes!"',
  'Path wipes his brow in relief: "By the lanterns, that was a scrap! Everyone still in one piece? Let\'s catch our breath before moving on."',
  'Brent grins crookedly through the bruises: "Ha... still standing! That\'s what counts, right?"',
];

const VICTORY_CLOSE_CALL_TRIO_LINES: readonly string[] = [
  ...VICTORY_CLOSE_CALL_DUO_LINES,
  'Sullivan steadies his breathing, cloak dusty: "A hard-won victory... yet we refused to yield. Well endured, friends."',
];

const VICTORY_SOLO_SURVIVOR_LINES: Record<PartyMemberId, readonly string[]> = {
  brent: [
    'Brent drops to one knee, panting hard as he hurries to his friends: "Made it... hang in there, everyone—I won\'t let the road take us!"',
    'Brent sheaths his trembling blade and rushes to check on his companions: "That was way too close... up you get, team!"',
  ],
  path: [
    'Path exhales shakily, emerald light already gathering in his palms: "It\'s over... hold on, Cutlass—I\'ve got everyone!"',
    'Path leans on his oak staff, catching his breath: "Whew... never make me finish a fight alone again, alright?"',
  ],
  sullivan: [
    'Sullivan lowers his glowing hands and kneels beside his fallen friends: "The threat has passed... breathe easy, Brent and Path."',
    'Sullivan exhales in quiet relief: "You stood for me at the Stones—it was only right I held the line for you."',
  ],
};

const LEVEL_UP_QUIPS: Record<BattleLevelTier, readonly string[]> = {
  novice: [
    'Brent grins brightly: "Hey—did you feel that? My footwork\'s already getting sharper!"',
    'Path beams: "We\'re learning fast out here, Cutlass—keep that momentum going!"',
  ],
  seasoned: [
    'Brent tests his grip with a confident smirk: "Stronger every mile—those guild drills feel ages ago now!"',
    'Path smiles warmly: "Our wards and light are growing steadier by the day, my friend!"',
  ],
  veteran: [
    'Brent nods with quiet pride: "Sharper instincts, steadier hand—that\'s real road-forged strength."',
    'Path chuckles: "Look at us, Cutlass—seasoned veterans of the foggy road!"',
  ],
  master: [
    'Brent\'s silver blade hums in harmony: "Every battle hones us closer to perfection."',
    'Path gazes calmly down the misty highway: "There\'s no shadow left in Teyrnas that can match our resolve."',
  ],
};

export function getVictoryResolutionLine(opts: {
  partyAvgLevel: number;
  brentHp: number;
  brentMaxHp: number;
  pathHp: number;
  pathMaxHp: number;
  sullivanHp: number;
  sullivanMaxHp: number;
  sullivanInBattle: boolean;
}): string {
  if (gameStore.isHearthguardPartyActive()) {
    return pickFresh('victory:hearthguard', [
      'Sullivan lowers his glowing hand with a quiet nod: "Well fought, both of you. You\'re finding your footing faster than I hoped, Pemberton."',
      'Pemberton sheaths his twin rapiers as the crimson sparks fade: "Clean work. Are you quite alright, Mother?"',
      'Lady Llew holsters her smoking dueling pistols without a hair out of place: "Efficient and civil. Let us keep moving, Sullivan."',
    ]);
  }
  if (gameStore.isLlewPartyActive()) {
    if (gameStore.isPembertonAbsent()) {
      return pickFresh('victory:llew_duo', [
        'Orion rests his war axe across his shoulder, catching his breath: "We held the line, Hawke. Onward."',
        'Hawke wipes his greatsword clean with quiet grit: "Good work, Orion. Let\'s keep moving."',
      ]);
    }
    return pickFresh('victory:llew', [
      'Pemberton sheaths his twin rapiers with a crisp snap: "Clean, decisive, and worthy of House Llew. Forward, brothers."',
      'Orion rests his war axe across his shoulder with a hearty grin: "Ha! That didn\'t even work up a sweat!"',
      'Hawke wipes his greatsword clean with a wry smirk: "Not bad at all—keep that rhythm up and we\'ll reach Mother in no time."',
    ]);
  }
  const tier = getLevelTier(opts.partyAvgLevel);
  const sullivanActive = opts.sullivanInBattle && opts.sullivanHp > 0;
  const alive: PartyMemberId[] = [];
  if (opts.brentHp > 0) alive.push('brent');
  if (opts.pathHp > 0) alive.push('path');
  if (sullivanActive) alive.push('sullivan');

  // Solo survivor resolution if only one hero remained standing
  if (alive.length === 1) {
    const sole = alive[0];
    return pickFresh(`victory:solo:${sole}`, VICTORY_SOLO_SURVIVOR_LINES[sole]);
  }

  // Close-call resolution if someone fell or the party is badly battered
  const expectedSize = opts.sullivanInBattle ? 3 : 2;
  const anyLow =
    (opts.brentHp > 0 && opts.brentHp <= opts.brentMaxHp * 0.35) ||
    (opts.pathHp > 0 && opts.pathHp <= opts.pathMaxHp * 0.35) ||
    (sullivanActive && opts.sullivanHp <= opts.sullivanMaxHp * 0.35);

  if ((alive.length < expectedSize || anyLow) && Math.random() < 0.65) {
    const closePool = sullivanActive ? VICTORY_CLOSE_CALL_TRIO_LINES : VICTORY_CLOSE_CALL_DUO_LINES;
    return pickFresh(`victory:close:${sullivanActive ? '3' : '2'}`, closePool);
  }

  const pool = sullivanActive ? VICTORY_TRIO_LINES[tier] : VICTORY_DUO_LINES[tier];
  return pickFresh(`victory:${sullivanActive ? '3' : '2'}:${tier}`, pool);
}

export function getLevelUpQuip(newLevel: number): string {
  if (gameStore.isHearthguardPartyActive()) {
    return pickFresh('lvlup:hearthguard', [
      'Sullivan inclines his head approvingly: "Your resonance grows steadier with every clash, Pemberton."',
      'Pemberton flexes his gloved hand as crimson light settles smoothly: "It\'s finally answering my intent instead of fighting me."',
      'Lady Llew adjusts her cuffs with dry satisfaction: "Splendid form, both of you. Forward."',
    ]);
  }
  if (gameStore.isLlewPartyActive()) {
    if (gameStore.isPembertonAbsent()) {
      return pickFresh('lvlup:llew_duo', [
        'Orion flexes his grip on his war axe: "Felt that! Stronger already—we\'ll need every ounce of it to break Gray\'s barrier."',
        'Hawke nods grimly, testing his blade\'s balance: "Sharper than before. Keep pushing, Orion."',
      ]);
    }
    return pickFresh('lvlup:llew', [
      'Pemberton nods with sharp satisfaction: "Our form grows keener with every skirmish."',
      'Orion flexes his grip on his war axe: "Felt that! Stronger already!"',
      'Hawke grins sidelong: "Not bad—even Pem\'s footwork is looking faster."',
    ]);
  }
  const tier = getLevelTier(newLevel);
  return pickFresh(`lvlup:${tier}`, LEVEL_UP_QUIPS[tier]);
}

// ============================================================================
// RIVAL BROTHERS (HAWKE, ORION, PEMBERTON) — Rich Varied Battle Banter
// - Pemberton (Pem): stuck-up, fancy-footwork dual-rapier duelist; addresses Brent solely as "Branwen".
// - Orion: loyal, axe-swinging brute who follows Pem's lead.
// - Hawke: snarky, somewhat of a loner, wielding a broadsword.
// ============================================================================

export type RivalBrother = 'hawke' | 'orion' | 'pemberton';

const RIVAL_NORMAL_ATTACK_LINES: Record<RivalBrother, readonly string[]> = {
  hawke: [
    'Hawke scoffs as he swings his broadsword: "Too slow, Brent! That fugitive\'s bounty is ours."',
    'Hawke mutters with a sharp smirk: "Don\'t need Pem\'s lecture to put a rookie on the cobbles."',
    'Hawke shifts his grip on the heavy blade: "Smaller than you, sure—still hits twice as hard."',
    'Hawke drags the flat of his broadsword off his shoulder: "Do us both a favor and stay down, Brent. I\'ve got better things to do."',
    'Hawke steps in with a lazy, lethal arc: "Cute red coat. Shame about the holes I\'m about to put in it."',
    'Hawke rolls his eyes and lunges: "I prefer working solo, Brent—so let\'s wrap this up before Pem starts monologuing."',
    'Hawke flicks a wry grin over his steel: "All that fancy guild footwork, and you still leave your ribs wide open."',
    'Hawke hefts the oversized blade effortlessly: "Don\'t take it personal. Well—actually, take it a little personal."',
    'Hawke sidesteps with a dry chuckle: "You fight like you\'re still waiting for an instructor to blow a whistle, Brent."',
  ],
  orion: [
    'Orion bellows as he heaves his battleaxe: "Watch this, Pem! I\'ll chop right through \'em!"',
    'Orion grunts fiercely: "Nobody messes with my brothers—or steals our quarry!"',
    'Orion swings wide with brute force: "Pem said keep \'em back, so stay back, Brent!"',
    'Orion grins, hoisting the massive iron axe: "Hope you brought spare ribs, Brent—Pem wants this road cleared!"',
    'Orion charges forward like a boulder: "Outta the way! House Llew\'s coming through!"',
    'Orion laughs heartily as the axe whistles down: "Heavy iron beats skinny needles every time, right Pem?!"',
    'Orion plants his heavy boots in the mud: "Pem says hit \'em hard and don\'t overthink it—my favorite kind of plan!"',
    'Orion slams his shoulder forward into a wild chop: "Try blocking THIS with that toothpick, red-coat!"',
    'Orion booms with fierce loyalty: "Touch Hawke or Pem and you answer to my axe!"',
  ],
  pemberton: [
    'Pemberton sneers with immaculate footwork: "Sloppy guard, Branwen! That veiled fugitive belongs to House Llew!"',
    'Pemberton twirls twin silver rapiers: "Magic is a stain on Teyrnas—and you\'re consorting with it, Branwen!"',
    'Pemberton lunges with aristocratic disdain: "Observe real Hunter poise, Branwen—two blades, zero wasted motion!"',
    'Pemberton glides across the cobbles without specking his boots: "Honestly, Branwen, did the guild teach you to fence in a barn?"',
    'Pemberton flicks both silver tips in a crisp flourish: "One blade to break your rhythm, Branwen—the second to remind you of your station."',
    'Pemberton raises an eyebrow coolly: "How tiresome. A second-rate novice muddying a gentleman\'s duel, Branwen."',
    'Pemberton pivots on his heel in a dazzling cross-step: "Try to keep your eyes on BOTH points, Branwen!"',
    'Pemberton scoffs, cuffs spotless: "You flail like a tavern brawler, Branwen. Allow House Llew to demonstrate proper form!"',
    'Pemberton executes a haughty feint and twin thrust: "Every step choreographed, every cut deliberate—take notes, Branwen!"',
  ],
};

const RIVAL_SPECIAL_ATTACK_LINES: Record<RivalBrother, readonly string[]> = {
  hawke: [
    'Hawke drops his shoulder and whips his broadsword in a wide arc: "Guard-Breaker Sweep! Let\'s see that shiny ward hold up to real steel."',
    'Hawke smirks darkly as his heavy blade scrapes sparks off the stones: "You rely way too much on those glowing runes, Brent. Watch \'em crack."',
    'Hawke exhales a bored sigh before exploding into a brutal cleave: "Tired of dancing around your shield—breaking right through!"',
    'Hawke swings the greatsword low and wide: "No fancy footwork needed—just enough iron to scatter the whole lot of you!"',
    'Hawke grins sidelong: "Pem calls this \'uncouth.\' I call it efficient. Guard-Breaker Sweep!"',
    'Hawke twists his wrists into a vicious broadsword sweep: "Step back if you value your shins—this one\'s clearing the whole line!"',
    'Hawke chuckles grimly as the broadsword hums: "Let\'s shatter that little ward of yours and see how brave you look."',
  ],
  orion: [
    'Orion roars, leaping high with his battleaxe overhead: "EARTHSHAKER CLEAVE! Did ya see that jump, Pem?!"',
    'Orion slams his iron axe straight toward the cobbles: "Pem said break their footing—so I\'m shaking the whole road!"',
    'Orion grins wildly as the ground trembles under his boots: "Hold onto your hats! Nobody stands up to Orion\'s Earthshaker!"',
    'Orion heaves the massive axe with both hands: "Here comes the big one, Pem! Watch \'em bounce!"',
    'Orion bellows with unstoppable momentum: "Try dodging the ground itself, Brent—EARTHSHAKER CLEAVE!"',
    'Orion beats his chest once and brings the axe crashing down: "Iron resolve and heavy steel—just how Pem drilled me!"',
    'Orion laughs thunderously as pebbles jump from the cobbles: "Stand back, Hawke—I\'m flattening this whole road!"',
  ],
  pemberton: [
    'Pemberton\'s boots blur in an exquisite pirouette: "Silver Cross-Flurry! Witness the pinnacle of House Llew fencing, Branwen!"',
    'Twin silver blades weave a blinding lattice of steel: "Parry the left and the right pierces your spirit—checkmate, Branwen!"',
    'Pemberton smirks with icy elegance: "You bore me, Branwen. Let us see how your pathetic guard survives a Silver Cross-Flurry!"',
    'Pemberton glides forward like a ballroom fencer: "One, two, pivot, pierce! Immaculate—unlike your posture, Branwen!"',
    'Sparks chime off Pemberton\'s twin rapiers: "Allow me to strip away both your footing and your resolve, Branwen!"',
    'Pemberton adjusts his cuff mid-stride and strikes twice in a blink: "A masterwork cadence—far beyond a novice\'s grasp, Branwen!"',
    'Pemberton tilts his chin imperiously: "Two silver edges, one flawless line. Kneel before true pedigree, Branwen!"',
  ],
};

const RIVAL_TRIO_SPECIAL_LINES: readonly string[] = [
  'Pemberton snaps his twin rapiers into formation: "Enough dawdling! Close the vise on Branwen!"\nOrion roars, hoisting his battleaxe: "Right behind you, Pem!"\nHawke sighs with a crooked smirk: "Try not to clip my shoulder this time, Orion."',
  'Pemberton signals with a crisp flick of his wrist: "Llew Brothers Assault—show Branwen what pedigree looks like!"\nHawke drags his broadsword forward: "Only because I want this over with."\nOrion grins: "Here we go!"',
  'Orion charges beside his brothers: "Just like we practiced, Pem! Left flank\'s mine!"\nPemberton glides ahead: "Keep pace, Orion—and Hawke, do try to look dignified while we finish Branwen!"',
  'Hawke steps in first with a snarky glance back: "You two done posing, or are we actually fighting?"\nPemberton scoffs: "Mind your tone, Hawke! Strike together—leave Branwen no quarter!"',
  'Pemberton flourishes both blades in aristocratic triumph: "Three blades of House Llew moving as one—yield, Branwen!"\nOrion bellows: "Yeah! Nobody beats the Llews!"',
  'Hawke mutters as all three brothers surge forward: "Three against three... fine, now it\'s almost interesting."\nOrion laughs: "Watch out, Brent—Pem\'s calling the big combo!"',
];

const RIVAL_LOW_HP_TAUNT_LINES: Record<RivalBrother, readonly string[]> = {
  hawke: [
    'Hawke wipes blood from his lip with a sharp, crooked grin: "Heh... alright, rookie. Maybe you\'re not total dead weight after all."',
    'Hawke shifts his broadsword into a low, dangerous guard: "Don\'t look so pleased, Brent. Cornering me just makes me stop holding back."',
    'Hawke catches his breath, eyes narrowing: "Tch... Pem\'s never gonna let me hear the end of this if I lose. Guess I\'ll have to end it now."',
    'Hawke scoffs through a wince: "Not bad. Still not enough to keep me on the ground, though."',
    'Hawke tightens both hands on the broadsword hilt: "Alright—no more messing around. Let\'s see if you can survive a real swing."',
    'Hawke smirks dryly, coat torn: "You\'re stubborn, Brent. Annoying—but stubborn. My turn."',
  ],
  orion: [
    'Orion pants hard, grinning fiercely over his axe: "Huff... hey, you actually hit pretty hard! Good—Pem hates an easy fight anyway!"',
    'Orion slams his boot down to steady himself: "Ugh, that stung! Ain\'t dropping till Pem says we\'re done!"',
    'Orion shakes off a dizzy spell and hefts the iron axe: "Think a few bruises can stop an Orion charge?! Not a chance!"',
    'Orion grits his teeth with stubborn loyalty: "I promised Pem I\'d hold this road—and I NEVER break a promise to Pem!"',
    'Orion wipes his brow with his forearm: "Whew! Tougher than you look, Brent—let\'s see how you like my hardest swing!"',
    'Orion roars through the pain: "Still standing! Still swinging! Come on!"',
  ],
  pemberton: [
    'Pemberton\'s composure cracks as he spots dust on his cuff: "You—you scuffed my sleeve, Branwen?! Unforgivable!"',
    'Pemberton breathes sharply, twin rapiers trembling with offended pride: "Pure luck, Branwen! A street-brawler\'s fluke—nothing more!"',
    'Pemberton straightens his collar with icy fury: "Do not dare smirk at me, Branwen! House Llew does NOT yield to a novice!"',
    'Pemberton steps back into a razor-sharp stance: "Insolent upstart! I will carve some respect into that crimson coat, Branwen!"',
    'Pemberton glares down his nose despite his ragged breath: "A temporary lapse in tempo, Branwen. Watch how a true duelist finishes!"',
    'Pemberton hisses, silver blades flaring: "Enough of your crude flailing, Branwen—I am ending this farce right now!"',
  ],
};

const RIVAL_TRIO_LOW_HP_LINES: readonly string[] = [
  'Pemberton catches his breath, glaring furiously: "Impossible! Orion, tighten the line—Branwen is pressing us!"\nOrion grunts, hoisting his axe: "Still got plenty left in the tank, Pem!"',
  'Hawke smirks through a grimace, leaning on his broadsword: "Hate to say it, Pem, but the rookie\'s got teeth."\nPemberton snaps: "Silence, Hawke! Regroup and strike!"',
  'Orion plants himself between his brothers: "Nobody\'s dropping on my watch! Back me up, Hawke!"\nHawke rolls his eyes: "Relax, big guy—I\'m right here."',
  'Pemberton wipes his brow with stiff indignation: "This has gone on far too long, Branwen! Brothers—finish them!"\nHawke mutters: "Easy for you to shout from the cleanest boots in the clearing."',
];

const RIVAL_HIT_REACTION_LINES: Record<RivalBrother, readonly string[]> = {
  hawke: [
    'Hawke staggers back a step, scowling: "Tch—clipped me. Lucky angle, Brent."',
    'Hawke grits his teeth, catching the blow on his broadsword flat: "Okay, that one actually had some weight behind it."',
    'Hawke winces with a dry smirk: "Careful—ruin this coat and I\'ll actually have to start trying."',
    'Hawke slides back across the cobbles: "Ngh! Not as sloppy as you looked five minutes ago."',
    'Hawke shakes out his wrist: "Cute trick. Won\'t land twice."',
    'Hawke mutters under his breath: "Ugh... Pem\'s gonna lecture me about my guard after this."',
    'Hawke narrows his eyes sharply: "Alright, point taken. Now step back."',
  ],
  orion: [
    'Orion grunts, shrugging off the blow: "Oof! Hey—not bad for a little guy!"',
    'Orion winces, gripping his axe tighter: "Gah! That stung—wait till Pem sees how hard I hit back!"',
    'Orion stumbles half a step and laughs gruffly: "Ha! Felt like a mule kick—my turn!"',
    'Orion rubs his bruised shoulder: "Ow! Cheap shot! Hold still so I can return the favor!"',
    'Orion braces his boots with a fierce scowl: "Ngh! Takes way more than that to budge me!"',
    'Orion glares over his battleaxe: "Hey! Nobody knocks Orion Llew off balance!"',
    'Orion shakes his head with a growl: "Whoa—alright, now I\'m wide awake!"',
  ],
  pemberton: [
    'Pemberton recoils with offended dignity: "How DARE you, Branwen! Mind the silver trim!"',
    'Pemberton clicks his tongue sharply: "Crude! Utterly graceless form, Branwen!"',
    'Pemberton pivots back, brow twitching: "Tch... a glancing scratch, Branwen—hardly worth bragging over."',
    'Pemberton brushes his ruffled lapel furiously: "Barbarian footwork! That wasn\'t even a proper lunge, Branwen!"',
    'Pemberton\'s eyes flash with bruised pride: "A fortunate stumble on your part, Branwen. It will not happen again."',
    'Pemberton hisses through clenched teeth: "Gah! Keep your muddy steel off my coat, Branwen!"',
    'Pemberton steadies his twin rapiers stiffly: "Sloppy, loud, and entirely beneath my notice, Branwen."',
  ],
};

const RIVAL_PEMBERTON_HEALER_HIT_LINES: readonly string[] = [
  'Pemberton recoils with offended dignity: "How DARE you, hedge-healer! Mind the silver trim!"',
  'Pemberton clicks his tongue sharply: "Crude! Swinging a timber pole like a common brawler, hedge-healer!"',
  'Pemberton pivots back, brow twitching: "Tch... a glancing knock, hedge-healer—hardly worth bragging over."',
  'Pemberton brushes his ruffled lapel furiously: "Barbarian staff-work! Keep your splinters to yourself, hedge-healer!"',
  'Pemberton\'s eyes flash with bruised pride: "A fortunate swing on your part, hedge-healer. It will not happen again."',
  'Pemberton hisses through clenched teeth: "Gah! Keep that muddy oak staff off my coat, hedge-healer!"',
  'Pemberton steadies his twin rapiers stiffly: "Sloppy, loud, and entirely beneath my notice, hedge-healer."',
];

const RIVAL_WARD_REFLECT_LINES: Record<RivalBrother, readonly string[]> = {
  hawke: [
    'Hawke jerks his broadsword back from the glowing runes: "Tch—annoying little sparks! Hate fighting ward-users."',
    'Hawke shakes the sting from his knuckles: "Glowing traps... real classy, Brent."',
    'Hawke scowls at the crackling amber circle: "Next swing I\'m carving right through that rune."',
  ],
  orion: [
    'Orion yelps as the ward sparks off his axe: "Yowch! Hey, Pem—his shiny circle bit me back!"',
    'Orion shakes his tingling hands: "Gah! What kind of sneaky magic fence is that?!"',
    'Orion scowls at the glowing runes: "Quit hiding behind glowing lines and fight fair!"',
  ],
  pemberton: [
    'Pemberton snaps his rapier back with a disdainful sneer: "Tch! Hiding behind parlor-trick runes, Branwen? Cowardly!"',
    'Pemberton flicks embers off his pristine cuff: "Crude ward-craft, Branwen—a crutch for those who lack real steel!"',
    'Pemberton scowls icily: "A gentleman settles scores with blades, not glowing floor-scribbles, Branwen!"',
  ],
};

const RIVAL_TRIO_HIT_REACTIONS: readonly string[] = [
  'Pemberton snaps his blade up after taking the hit: "Orion! Cover the left flank—Branwen\'s getting bold!"\nOrion bellows: "On it, Pem!"',
  'Hawke winces, muttering sidelong: "Little help over here? No? Fine, I\'ll handle it myself."\nOrion calls out: "Hang on, Hawke—I gotcha!"',
  'Orion staggers back with a grunt: "Oof! They\'re hitting harder together, Pem!"\nPemberton scoffs: "Hold your posture, Orion! Do not let Branwen rattle you!"',
  'Hawke brushes dust from his shoulder: "Okay, the healer and the mystic are actually backing Brent up well."\nPemberton snaps: "Less commentary, Hawke—more steel!"',
];

export function getRivalAttackLine(
  brother: RivalBrother,
  opts: { isSpecial: boolean; isTrio: boolean; isLowHp: boolean }
): string {
  if (opts.isTrio && opts.isSpecial) {
    return pickFresh('rival:trio:special', RIVAL_TRIO_SPECIAL_LINES);
  }
  if (opts.isLowHp && Math.random() < 0.45) {
    if (opts.isTrio && Math.random() < 0.45) {
      return pickFresh('rival:trio:low', RIVAL_TRIO_LOW_HP_LINES);
    }
    return pickFresh(`rival:low:${brother}`, RIVAL_LOW_HP_TAUNT_LINES[brother]);
  }
  if (opts.isSpecial) {
    return pickFresh(`rival:special:${brother}`, RIVAL_SPECIAL_ATTACK_LINES[brother]);
  }
  return pickFresh(`rival:attack:${brother}`, RIVAL_NORMAL_ATTACK_LINES[brother]);
}

export function getRivalHitReactionLine(
  enemyKind: EnemyKind,
  opts: {
    hpAfter: number;
    maxHp: number;
    isHeavyOrCrit: boolean;
    isWardReflect?: boolean;
    crossedLowHp?: boolean;
    attacker?: 'brent' | 'path' | 'sullivan';
  }
): string {
  if (
    enemyKind !== 'hawke' &&
    enemyKind !== 'orion' &&
    enemyKind !== 'pemberton' &&
    enemyKind !== 'llew_trio'
  ) {
    return '';
  }
  if (opts.hpAfter <= 0) return '';

  const isTrio = enemyKind === 'llew_trio';
  const brother: RivalBrother = isTrio
    ? (['hawke', 'orion', 'pemberton'] as const)[Math.floor(Math.random() * 3)]
    : enemyKind;

  if (opts.isWardReflect) {
    return pickFresh(`rival:ward:${brother}`, RIVAL_WARD_REFLECT_LINES[brother]);
  }
  if (brother === 'pemberton' && opts.attacker === 'path') {
    if (opts.crossedLowHp || opts.isHeavyOrCrit || Math.random() < 0.5) {
      return pickFresh('rival:hit:pemberton:healer', RIVAL_PEMBERTON_HEALER_HIT_LINES);
    }
    return '';
  }
  if (opts.crossedLowHp) {
    if (isTrio) return pickFresh('rival:trio:low', RIVAL_TRIO_LOW_HP_LINES);
    return pickFresh(`rival:low:${brother}`, RIVAL_LOW_HP_TAUNT_LINES[brother]);
  }
  if (opts.isHeavyOrCrit || Math.random() < 0.5) {
    if (isTrio && Math.random() < 0.5) {
      return pickFresh('rival:trio:hit', RIVAL_TRIO_HIT_REACTIONS);
    }
    return pickFresh(`rival:hit:${brother}`, RIVAL_HIT_REACTION_LINES[brother]);
  }
  return '';
}

const BRENT_MISS_LINES: TieredLines = {
  novice: [
    'Brent stumbles half a step off-balance, flushing: "Hey—it moved! That didn\'t count!"',
    'Brent grimaces, snapping his rapier back into guard: "Gah! Swung too wide—Instructor Gareth would never let me hear the end of that!"',
    'Brent scoffs with a sheepish grin: "Just a warning thrust! Next one lands, watch!"',
    'Brent blinks at the empty air in front of his blade: "Whoa—slippery fog! Hold still next time!"',
  ],
  seasoned: [
    'Brent clicks his tongue and resets his footwork: "Tch—slipped past my point. Won\'t happen again."',
    'Brent exhales sharply, eyes narrowing: "Too eager on the lunge—steady, Brent."',
    'Brent recovers cleanly into stance: "A hair wide. I\'ve got their rhythm now."',
  ],
  veteran: [
    'Brent pivots smoothly back into guard: "Clean evade—I won\'t leave that angle open twice."',
    'Brent narrows his eyes with cool discipline: "A fraction off the mark. Adjusting."',
    'Brent flicks his wrist to clear the mist: "Noted. Next thrust won\'t miss."',
  ],
  master: [
    'Brent tilts his head in quiet acknowledgment: "A rare slip—well dodged."',
    'Brent settles his blade without a flicker of haste: "Even the mist bends steel once in a while. Not twice."',
    'Brent exhales calmly: "Half an inch wide—now I know your timing."',
  ],
};

const PATH_MISS_LINES: TieredLines = {
  novice: [
    'Path blinks as his oak staff whistles through empty air: "Whoa—well, I\'m a healer first, remember!"',
    'Path steadies his footing with an awkward chuckle: "Easy now... swinging oak is harder than it looks, Cutlass!"',
    'Path sighs good-naturedly: "Missed! Let\'s pretend that was just to give them a breeze."',
    'Path adjusts his grip on the heavy staff: "Oof—too slow! I\'ll aim better next turn, promise!"',
  ],
  seasoned: [
    'Path recovers his balance with a wry smile: "A fraction short—resetting my stance!"',
    'Path plants his boots firmly: "Quick on their feet—I\'ll time the next swing tighter."',
    'Path breathes out calmly: "Missed the mark, but my guard\'s still up."',
  ],
  veteran: [
    'Path pulls the iron-shod oak smoothly back to center: "Shrewd dodge—I won\'t telegraph the next one."',
    'Path nods with steady patience: "Missed by a hand\'s breadth. Staying grounded."',
    'Path shifts his weight cleanly: "Even seasoned oak swings wide on slick stone."',
  ],
  master: [
    'Path lowers his staff a fraction, unruffled: "Even the tallest oak bends in a sudden gust."',
    'Path smiles serenely as he resets his form: "A clean miss—patience will bring the opening."',
    'Path breathes evenly through the mist: "No rush. The next strike will find its mark."',
  ],
};

const SULLIVAN_MISS_LINES: TieredLines = {
  novice: [
    'Sullivan frowns softly as the silver-indigo echoes disperse: "My aim drifted... the echoes play tricks even on me."',
    'Sullivan draws his gloved hand back cleanly: "Elusive. I will not misjudge twice."',
    'Sullivan tilts his head, eyes glinting calmly: "A narrow miss—the echo slipped through my fingers."',
  ],
  seasoned: [
    'Sullivan steadies his sleeves as the twilight sparks fade: "They slipped the current—recalibrating."',
    'Sullivan exhales softly: "A fraction wide. Even echoes can stray in thick fog."',
    'Sullivan watches the foe with quiet focus: "Quick—but I have their measure now."',
  ],
  veteran: [
    'Sullivan folds his hand back with poised calm: "Missed by a heartbeat. It will not happen again."',
    'Sullivan tilts his head slightly: "A clever step aside—impressive."',
    'Sullivan lets the stray resonance settle: "Now I see where they lean."',
  ],
  master: [
    'Sullivan inclines his head in serene composure: "Even starlight can be sidestepped once."',
    'Sullivan lowers his fingers calmly: "A rare miss—the next resonance will not stray."',
    'Sullivan murmurs softly: "Fleeting... yet no shadow outruns memory for long."',
  ],
};

export function getMissReactionLine(actor: PartyMemberId, level: number): string {
  if (gameStore.isLlewPartyActive()) {
    const llewMiss: Record<PartyMemberId, string[]> = {
      brent: [
        'Pemberton clicks his tongue sharply and resets his blades. "Tch—slipped my point. That won\'t happen twice."',
        'Pemberton pivots cleanly back into stance. "A hair wide—adjusting my measure."',
      ],
      path: [
        'Orion grunts as his war axe whistles past. "Whoa—slippery bastard! Hold still for the next swing!"',
        'Orion hefts the axe back onto his shoulder. "Missed! Wait till the next one lands!"',
      ],
      sullivan: [
        'Hawke scoffs dryly, pulling his greatsword back into guard. "Clean dodge—won\'t give \'em that lane twice."',
        'Hawke narrows his eyes with a wry smirk. "A fraction short. I\'ve got their rhythm now."',
      ],
    };
    return pickFresh(`miss:llew:${actor}`, llewMiss[actor]);
  }
  if (gameStore.isHearthguardPartyActive()) {
    const hgMiss: Record<PartyMemberId, string[]> = {
      brent: [
        'Sullivan steadies his luminous palm. "Steady, Pemberton. Watch how they shift their weight before the next weave."',
        'Sullivan exhales calmly as the echo slips wide. "No rush. Breathe with the resonance and try again."',
      ],
      path: [
        'Pemberton winces as the crimson spark sputters wide. "Blast it—this power still pulls faster than my wrist expects!"',
        'Pemberton resets his rapiers, brow furrowed: "Too wide... Stellmere, how on earth do you keep this current from overshooting?"',
      ],
      sullivan: [
        'Lady Llew lowers her smoking pistol with dry poise. "How dreadfully rude of them to duck. I shall aim lower next time."',
        'Lady Llew clicks her flintlock smoothly. "A warning shot, purely out of courtesy. They will not receive a second."',
      ],
    };
    return pickFresh(`miss:hearthguard:${actor}`, hgMiss[actor]);
  }
  const tier = getLevelTier(level);
  if (actor === 'brent') {
    return pickFresh(`miss:brent:${tier}`, BRENT_MISS_LINES[tier]);
  }
  if (actor === 'path') {
    return pickFresh(`miss:path:${tier}`, PATH_MISS_LINES[tier]);
  }
  return pickFresh(`miss:sullivan:${tier}`, SULLIVAN_MISS_LINES[tier]);
}

export function getHearthguardBattleLine(
  member: 'sullivan' | 'pemberton' | 'lady_llew',
  kind: 'attack' | 'skill' | 'support' | 'transform' | 'opening'
): string {
  const bank: Record<typeof member, Record<typeof kind, readonly string[]>> = {
    sullivan: {
      opening: [
        'Sullivan steps to the fore, indigo light humming at his fingertips: "Don\'t fight the current, Pemberton. Let it answer your breath. Lady Elenora, watch our flanks."',
        'Sullivan lifts a calm hand as runes bloom. "Remember what I told you, Pemberton: the power obeys conviction, not fear. We hold this line together."',
      ],
      attack: [
        'Sullivan sweeps an arc of indigo starlight. "See how it follows the wrist, Pemberton? Let it flow. Don\'t force it!"',
        'Sullivan drives a clean resonant pulse forward. "Keep your shoulders loose, Pemberton. You\'re already steadier than five minutes ago!"',
      ],
      skill: [
        'Sullivan weaves a bright chime of Veiled resonance, "Watch the cadence, Pemberton. Draw the stillness in first, then release!"',
        'Indigo rings spiral from Sullivan\'s palm. "You\'re doing well, Pemberton. Trust the oath you swore!"',
      ],
      support: [
        'Sullivan wraps the trio in serene indigo light. "Breathe through it, Pemberton. I\'ve got your back while you find your footing."',
        'Warm starlight settles over Pemberton and Lady Llew. "There—let that calm the static in your veins."',
      ],
      transform: [
        'Sullivan sheds his mortal veil in a blazing indigo nova: "Indigo Remnant! Watch closely, Pemberton. This is what happens when you stop holding back!"',
        'Indigo starlight erupts across the chamber around Sullivan: "Veiled Sovereign awakened! Hold fast, both of you!"',
      ],
    },
    pemberton: {
      opening: [
        'Pemberton flexes his gloved fingers as faint crimson sparks dance along his cuffs. "I still can\'t tell if this power is listening to me or mocking me... Stay behind me, Mother."',
        'Pemberton draws his twin rapiers, eyeing the crimson shimmer warily. "Stellmere. If I accidentally scorch the masonry, I\'m blaming your crash course!"',
      ],
      attack: [
        'Pemberton lunges in a flicker of crimson steel. "Wait—did I move that fast? That... actually worked!"',
        'Crimson arcs trail Pemberton\'s twin blades. "Still feels strange in my chest—like holding lightning in a fencing glove—but it hits hard!"',
      ],
      skill: [
        'Pemberton channels a hesitant crimson flourish that blooms brighter than expected. "Whoa—all right, Stellmere, I think I get what you meant about the breath!"',
        'Pemberton exhales sharply as his blades flare red. "I\'m not entirely sure how I did that... but I\'m glad it hit them and not me."',
      ],
      support: [
        'Pemberton raises his blade in a rallying salute, crimson warmth pulsing outward. "Hold formation! Even if I\'m still learning this... I won\'t let either of you fall!"',
        'Pemberton strengthens his stance, channeling Hearthguard resolve. "Steady now. Mother, Stellmere, lean on my guard!"',
      ],
      transform: [
        'Crimson ribbons surge around Pemberton as he steps into the center! "Right—breathe, don\'t fight it... Crimson Duelist! Stellmere, tell me I\'m doing this right!"',
        'A brilliant scarlet shockwave erupts from Pemberton\'s rapiers! "By the stars, the rush—! Crimson Duelist unleashed!"',
      ],
    },
    lady_llew: {
      opening: [
        'Lady Llew clicks the hammers back on her twin dueling pistols with icy grace. "Really, boys, must we keep these ruffians waiting? Mind your posture, Pemberton."',
        'Lady Llew raises both silver-chased pistols without mussing a hair. "Graham kept me in a parlor for weeks. It is high time I reminded him why House Llew never travels unarmed."',
      ],
      attack: [
        'Lady Llew fires a crisp double-tap from her twin pistols. "Clean sightline, steady wrist. Honestly, fencing always looked like far too much cardio."',
        'Twin flashes crack from Lady Llew\'s pistols. "Do try to fall neatly, dear—you\'re making a dreadful mess of the flagstones."',
      ],
      skill: [
        'Lady Llew sweeps both dueling pistols in a lethal aristocratic crossfire. "Gilded Crossfire! A matriarch never wastes powder on a warning shot."',
        'Silver-chased barrels gleam as Lady Llew unleashes a pinpoint volley. "Watch closely, Pemberton. Precision beats theatrics every single afternoon."',
      ],
      support: [
        'Lady Llew reloads with effortless elegance, offering a dry, reassuring glance. "Chin up, Pemberton! Glowing eyes suit you far better than sulking. Now finish them."',
        'Lady Llew steadies the trio with aristocratic composure. "Deep breaths, gentlemen. We have a stronghold to exit before tea."',
      ],
      transform: [
        'Lady Llew lifts an amused brow at the radiant display. "How wonderfully theatrical. Do leave at least one target standing for my pistols."',
      ],
    },
  };
  return pickFresh(`hearthguard:${member}:${kind}`, bank[member][kind]);
}


