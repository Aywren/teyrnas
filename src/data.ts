import type {
  AlchemyMasteryRankDefinition,
  AlchemyPotionRecipe,
  ArchiveEntry,
  ArenaChallengeDefinition,
  BossWindUpProfile,
  BountyContractDefinition,
  CampfireRecipe,
  CharacterProfileData,
  CompanionStats,
  CurioShopEntry,
  CutscenePanel,
  DungeonDefinition,
  DungeonId,
  EnemyKind,
  EnemyTemplate,
  EquipmentItemDefinition,
  EquippedGearMap,
  HunterWardArtDefinition,
  IngredientId,
  LlewSkillId,
  LlewSkillRankMap,
  LlewSkillTierDefinition,
  LostBookDefinition,
  MiniCryptDefinition,
  MonsterIngredientDefinition,
  MonsterIngredientId,
  MonsterIngredientInventory,
  NpcLoreProfile,
  OakbreakerUpgradeDefinition,
  OverworldCampfire,
  OverworldDiscovery,
  OverworldEnemySpawn,
  OverworldForageNode,
  OverworldRareRiverSpot,
  OverworldRelic,
  PartyMemberId,
  PathHolySpellDefinition,
  PlayerStats,
  QuestProgress,
  SilverLungeUpgradeDefinition,
  SpellbookDefinition,
  StoryBeat,
  SullivanStats,
  TarotCardDefinition,
  WeaponImbueDefinition,
} from './types';

export const WORLD_WIDTH = 33600;
export const WORLD_MIN_Y = -2650;
export const WORLD_HEIGHT = 6800;
export const WORLD_SPAN_Y = WORLD_HEIGHT - WORLD_MIN_Y;

/**
 * Organic contoured realm boundary: preserves the full [0..4700] east-west highway corridor
 * while bulging north into highland reaches (including the Haunted Manor's rear courtyard graveyard)
 * and south into fenlands & sunlit hollows.
 */
export function getWorldBoundsAtX(x: number): { minY: number; maxY: number } {
  const smoothLobe = (cx: number, halfW: number, amp: number): number => {
    const t = (x - cx) / halfW;
    if (Math.abs(t) >= 1) return 0;
    return amp * 0.5 * (1 + Math.cos(Math.PI * t));
  };
  const northExpand = Math.max(
    smoothLobe(9200, 5200, 1850),
    smoothLobe(17600, 4800, 1950),
    smoothLobe(17650, 2400, 2580),
    smoothLobe(26600, 5400, 1900)
  );
  const southExpand = Math.max(
    smoothLobe(8600, 4800, 1850),
    smoothLobe(18400, 5600, 1950),
    smoothLobe(27800, 4600, 1500)
  );
  return {
    minY: Math.max(WORLD_MIN_Y, -northExpand),
    maxY: Math.min(WORLD_HEIGHT, 4700 + southExpand),
  };
}

export function isInsideWorldBounds(x: number, y: number, margin = 70): boolean {
  if (x < margin || x > WORLD_WIDTH - margin) return false;
  const { minY, maxY } = getWorldBoundsAtX(x);
  return y >= minY + margin && y <= maxY - margin;
}

export const BRIARHOLLOW_CENTER = { x: 16800, y: 2000 };
export const MERCY_MISSION_CARRIAGE_POS = { x: 18240, y: 1965 };
export const STANDING_STONES_CENTER = { x: 31400, y: 560 };
export const HIGHLAND_CAMP_TENT_POS = { x: 28480, y: 1080 };
export const HAUNTED_MANOR_CENTER = { x: 17650, y: -1580 };

export const START_POS = { x: 525, y: 3715 };

export const INITIAL_STATS: PlayerStats = {
  level: 1,
  hp: 80,
  maxHp: 80,
  mp: 30,
  maxMp: 30,
  sp: 42,
  maxSp: 42,
  atk: 15,
  def: 5,
  xp: 0,
  nextXp: 90,
  coin: 15,
  monsterCoins: 0,
  potions: 3,
  revivalTonics: 1,
};

export const INITIAL_PATH_STATS: CompanionStats = {
  name: 'Path Dunning',
  level: 1,
  hp: 96,
  maxHp: 96,
  mp: 36,
  maxMp: 36,
  sp: 38,
  maxSp: 38,
  atk: 12,
  def: 7,
  healPower: 38,
  xp: 0,
  nextXp: 90,
};

export const INITIAL_SULLIVAN_STATS: SullivanStats = {
  name: 'Sullivan',
  level: 1,
  hp: 88,
  maxHp: 88,
  mp: 42,
  maxMp: 42,
  sp: 32,
  maxSp: 32,
  atk: 16,
  def: 5,
  resonancePower: 25,
};

export const BRENT_BANTER = {
  strike: [
    'Brent flicks his wrist with a grin: "Too slow! Watch the tip of the blade!"',
    'Brent pivots lightly on his boot heel: "Classic guild footwork—ha!"',
    'Brent flashes a cocky smirk: "Bet you didn\'t expect a novice to fence like that!"',
    'Brent presses his advantage: "One clean thrust—just like practice!"',
    'Brent ducks and counters cleanly: "Try keeping up with a red coat!"',
  ],
  ward: [
    'Brent traces a blazing amber sigil: "Let\'s see you get past a proper Hunter Ward!"',
    'Brent snaps his fingers as golden runes flare: "Try hitting us through THAT!"',
    'Brent grins behind the humming rune circle: "See, Path? I DO remember my defensive drills!"',
    'Brent anchors the glowing ward in the cobbles: "Hold the line—nothing breaks this seal!"',
  ],
  lunge: [
    'Brent rockets forward in a crimson blur: "Here comes the finishing flourish!"',
    'Brent shouts with fierce delight: "Silver Lunge—straight through your guard!"',
    'Brent vaults off his front foot: "Remember the name—Brent Branwen!"',
    'Brent drives his rapier home in a streak of light: "Now THAT is how a Hunter strikes!"',
  ],
  ward_aegis: [
    'Brent sweeps his rapier in a wide golden arc: "Aegis Sanctuary Ward—stand together inside the ring!"',
    'Warm silver-gold runes bloom beneath every ally\'s boots: "Instructor Gareth\'s finest formation—nobody breaks through!"',
  ],
  ward_thorns: [
    'Brent slashes jagged crimson-amber runes into the stones: "Briar-Thorn Ward! Go ahead—strike us and regret it!"',
    'Crackling amber thorns coil around the party\'s ward: "Hit us if you dare—this seal bites back twice as hard!"',
  ],
  ward_banish: [
    'Brent drives his silver tip into a violet-gold sigil: "Spectral Banishing Ward—begone from this road!"',
    'Consecrated violet-amber fire erupts from the rune circle: "Let\'s see how a wraith handles a true Banishing Ward!"',
  ],
  resolve_surge: [
    'Brent\'s eyes blaze with golden resolve as his coat whips wide: "GOLDEN WARD FLURRY—watch a true Hunter shine!"',
    'A halo of amber wards ignites along Brent\'s silver rapier: "My resolve won\'t falter—GOLDEN WARD FLURRY!"',
  ],
};

export const PATH_BANTER = {
  mend: [
    '"Easy there, Cutlass—try not to leap ahead without looking!"',
    '"Hold still a moment, Cutlass. You\'re no good to Teyrnas in pieces."',
    '"Honestly, Cutlass, you\'d charge straight through a stone wall if I let you."',
    '"Breathe easy—that scratch won\'t slow you down now."',
    '"Patching you up again! One day you\'ll owe me a whole bakery of oatbread."',
    '"There—warm light and fresh herbs. Now keep your guard up!"',
  ],
  mend_self: [
    '"Can\'t keep you safe if I fall first, Cutlass."',
    '"A quick breath and a healing word—still standing tall!"',
    '"Healer, mend thyself! Right back in the fight."',
  ],
  mend_sullivan: [
    '"Don\'t worry—my healing light won\'t sting, Sullivan!"',
    '"Steady now, Sullivan. You\'re one of us—let me shoulder some of that."',
    '"Warmth for the road, my friend. Stay on your feet!"',
  ],
  soothe: [
    '"Breathe, Cutlass. Steady hands win the day."',
    '"Keep your chin up and your footing firm—I\'ve got your back."',
    '"Let the mist wash right past us, my friend."',
    '"Warm light over all of us—don\'t let the fog rattle your nerves!"',
    '"Together now! No fear while my aura holds!"',
  ],
  staff: [
    '"I\'d rather talk it out, truly, but you leave me no choice!"',
    '"Mind your manners—and stay back from Cutlass!"',
    '"A gentle nudge with the oak staff, then."',
    '"People always underestimate a healer\'s reach!"',
    '"Back off! This oak has weathered worse than you!"',
  ],
  oakbreaker: [
    'Path plants his boots and swings his oak staff in a ferocious two-handed arc: "Enough politeness—STAY DOWN!"',
    'Path\'s gentle smile vanishes as he brings his heavy battle staff crashing down: "Touch my friends again and see what happens!"',
    'With terrifying leverage, Path drives a splintering overhead slam: "Healer doesn\'t mean harmless!"',
    'Path whips the iron-shod oak end around with bone-rattling force: "Let\'s see you shrug off a full Oakbreaker!"',
  ],
  holy: [
    'Path lifts his oak staff as bright golden sunbeams gather at its crown: "Warmth for friends—radiant judgment for shadows!"',
    'A crisp chime of sacred light rings from Path\'s outstretched palm: "May this holy light clear the fog!"',
    'Path speaks a quiet blessing as pure white-gold radiance streaks forward: "Step back into the dawn!"',
    'Golden motes swirl around Path\'s staff before firing like dawnfire: "Light mends—and light banishes!"',
    'Path murmurs dryly as radiant light flares from his staff: "Good thing no nervous town elders are watching—folk fear magic enough as it is!"',
  ],
  resolve_surge: [
    'Path raises his staff toward the breaking clouds as a cathedral of dawnlight descends: "SANCTUARY OF DAWN—no shadow claims my friends!"',
    'Radiant golden-emerald light pours across the battlefield from Path\'s heart: "Stand tall, everyone—SANCTUARY OF DAWN!"',
  ],
  victory: [
    'Path dusts off his robes with a chuckle: "Good footwork, Cutlass—you still swing like a deckhand in a gale, though!"',
    'Path leans on his battle staff and smiles: "All in one piece, Cutlass! See what happens when you listen to me?"',
    'Path checks Brent\'s coat for tears: "Honestly, Cutlass, you\'re going to wear out that red coat before we reach the stones."',
    'Path offers a warm nod: "Well fought, my friend. Now catch your breath before you charge off again."',
    'Path spins his staff once and laughs: "Not bad at all! Though my ribs wouldn\'t mind a quiet stretch of road next."',
    'Path wipes his brow: "Whew! Whoever said patrol duty was dull never walked with you, Cutlass."',
  ],
};

export const SULLIVAN_BANTER = {
  memory_drain: [
    'Sullivan murmurs softly: "Only the surface echo of your fury—never more than I must."',
    'Sullivan draws the golden-indigo thread home: "Your resolve wavers... and my spirit steadies."',
    'Sullivan murmurs with quiet poise: "A fleeting taste of courage and spite—enough to dull your blade."',
    'Sullivan exhales a ribbon of indigo echoes: "Give me the edge of your malice—keep the rest."',
    'Sullivan closes his gloved hand around a golden spark: "Your strength feels lighter already, doesn\'t it?"',
  ],
  echo_veil: [
    'Sullivan weaves an indigo shimmer around the party: "Stand behind the veil, Brent. Let their strikes miss their mark."',
    'Sullivan\'s eyes gleam like distant starlight: "A curtain of half-remembered dusk—even steel hesitates within it."',
    'Sullivan steps forward with quiet poise: "Strike at our shadows if you wish—you won\'t find flesh."',
    'Sullivan whispers an old lullaby of echoes: "Let the veil soften every blow meant for my companions."',
  ],
  resonance: [
    'Sullivan raises a hand as an ancient chord hums through the fog: "This is not the crude trick the warrants claim..."',
    'A haunting resonance ripples from Sullivan\'s palm: "Listen closely—the echoes remember far older names than ours."',
    'Starlight arcs off Sullivan\'s fingertips: "Every echo in this valley answers when I call."',
    'Sullivan speaks with quiet gravity: "Feel the weight of a hundred forgotten nights!"',
  ],
  unveil: [
    'Sullivan sheds his mortal veil in a surging pillar of starlight, awakening his true Veiled Remnant form! (+55% Power, -30% Dmg Taken & Enhanced Drain/Veil)',
    'Radiant indigo echoes and spinning ancient runes erupt around Sullivan as he unleashes his true Veiled Remnant form! (+55% Power, -30% Dmg Taken & Enhanced Drain/Veil)',
  ],
  resolve_surge: [
    'Sullivan raises both hands as a thousand silver-gold constellations wheel overhead: "ECLIPSE OF A THOUSAND ECHOES!"',
    'Ancient starlight converges around Sullivan\'s fingertips in resonant harmony: "Witness the memory of the valley—ECLIPSE OF A THOUSAND ECHOES!"',
  ],
};

export const BATTLE_OPENING_BANTER: Record<EnemyKind, string[]> = {
  ghoul: [
    'A Restless Ghoul lunges from the fog!\nBrent beams, flourishing his rapier: "Leave it to me, Path—this\'ll take three seconds!"\nPath sighs: "Raise a Ward first, Cutlass—you always bite off more than you can chew!"',
    'A Restless Ghoul prowls across the cobbles!\nBrent grins eagerly: "Ha! Just a warm-up—watch this masterwork footwork, Path!"\nPath mutters: "Please stay in healing range, Cutlass..."',
  ],
  phantom: [
    'A Wandering Phantom drifts out of the mist!\nBrent bounces on his heels: "A real wraith? Oh, wait till the guild hears I handled one on my first patrol!"\nPath raises his staff: "Steady, Cutlass—my Soothing Aura will keep us standing."',
    'A Wandering Phantom raises its pale lantern!\nBrent points his rapier excitedly: "Easy pickings! Right, Path?"\nPath laughs dryly: "You said that right before the rain barrel incident, Cutlass."',
  ],
  reaver: [
    'The Fog-Crowned Reaver descends from the Standing Stones in a gale of violet mist!\nSullivan\'s eyes narrow against the rising wind: "Stay sharp, Brent and Path—that is the Fog-Crowned Reaver, a sovereign of severed memories! Do not let its crown break your focus!"\nBrent flourishes his rapier: "Three against one crown? Let\'s shatter it!"',
  ],
  mist_sovereign: [
    'A gaunt figure in tattered twilight rises from the ancient moors—The Hollow Sovereign, a restless apparition wreathed in stray memories!\nSullivan steadies his stance: "Be on your guard—whatever echoes shaped this spirit, it has lingered on these hills far too long."',
  ],
  hawke: [
    'Hawke Llew rests his heavy broadsword across one shoulder with a snarky smirk:\n"A novice in bright red? Pem wasn\'t kidding. Stay out of our race for that veiled fugitive\'s bounty, Brent."',
  ],
  orion: [
    'Orion Llew hefts his massive iron battleaxe onto his shoulder:\n"Pem says nobody beats the Llew brothers to the bounty target! Step aside, Brent!"',
  ],
  pemberton: [
    'Pemberton Llew flourishes both silver rapiers with haughty poise:\n"A novice and a frowned-upon hedge-mender chasing the Road Warden\'s fugitive? Allow a proper Hunter to teach you your place, Branwen!"',
  ],
  llew_trio: [
    'Pemberton, Orion, and Hawke Llew close in around the Standing Stones!\nBrent steps beside Sullivan and Path: "Three against one isn\'t a hunt, Pemberton—now it\'s three against three!"',
  ],
  crypt_crawler: [
    'A slate-scaled Crypt Crawler scrambles out of the damp stonework!\nPath tightens his grip on his staff: "Thick stone hide, Cutlass—silver strikes and wards will crack it!"',
  ],
  bone_wisp: [
    'A Bone Wisp drifts from the vaulted ceiling, its iron lantern rattling with pale cyan fire!\nBrent raises his rapier: "Watch its chill, Path—stay behind my ward!"',
  ],
  blight_stalker: [
    'A thorn-draped Blight Stalker uncoils from the roots of the crypt!\nPath murmurs: "Nasty briars on that one, Cutlass—let\'s clear it before it traps us."',
  ],
  barrow_warden: [
    'Heavy stone boots thunder across the crypt floor as the Barrow Warden raises its rune-etched halberd!\nBrent smirks: "Now that\'s a proper vault guardian. Ready, Path?"',
  ],
  ashen_sentinel: [
    'Embers hiss across the sunken watchtower vault as the Ashen Sentinel steps into the blue torchlight!\nPath braces his staff: "Hold steady, Cutlass—its strikes hit like falling masonry!"',
  ],
  hollow_archivist: [
    'Glowing parchment scrolls whirl around the Hollow Archivist as it lifts its lantern staff!\n"Names... faces... all filed away in the dark..."\nBrent grips his rapier: "Not ours!"',
  ],
  the_unremembered: [
    'A weeping rift of twilight silk and cracked silver rises deep in East Misty Overlook—The Unremembered, a towering convergence of centuries of severed memories!\nPath gasps: "Cutlass... the whole meadow is remembering at once!"',
  ],
  wolf_pack: [
    'A pack of Moorland Wolves stalks out of the tall meadow grass, amber eyes gleaming!\nBrent grins, flourishing his rapier: "A whole pack? Ha! Watch how fast a Hunter handles this, Path!"\nPath plants his oak staff: "Mind the flanks, Cutlass—wolves never charge one at a time!"',
    'Low growls ripple across the misty field as a Moorland Wolf Pack fans out around the grass!\nBrent steps forward eagerly: "Don\'t worry, Path, I\'ll take the alpha!"\nPath sighs warmly: "Keep your Hunter Ward up, Cutlass—we\'re taking them together!"',
  ],
  bounty_lantern_jaw: [
    'Amber lantern-light flickers inside the hunched jaws of the Lantern-Jaw Ghoul!\nBrent draws his rapier with a grin: "Briarhollow\'s bounty target—right where the poster said! Ready, Path?"\nPath steadies his staff: "Watch those ember-scorched claws, Cutlass!"',
  ],
  bounty_bell_wraith: [
    'A solemn silver chime echoes across the misty downs as the Bell-Wraith drifts into view!\nPath shivers: "That\'s the curfew spirit from Briarhollow\'s board..."\nBrent sets his stance: "Let\'s ring down its curtain!"',
  ],
  bounty_mire_revenant: [
    'Cold bog-mist swirls around the Mire-Crowned Revenant as it rises above the reeds!\nBrent lifts his ward-etched blade: "Biggest contract on Briarhollow\'s board—let\'s earn every coin!"\nPath nods firmly: "Stay sharp and keep your wards bright!"',
  ],
  bounty_gravedigger_wraith: [
    'A tall, lantern-hung spirit wrapped in tattered burial shrouds drifts between the mossy headstones of the Moorland Graveyard!\nBrent raises his silver rapier: "The Shroud-Bearer from Briarhollow\'s bounty board—right among the graves!"\nPath grips his oak staff: "Mind its freezing shroud-lashes, Cutlass—keep your Hunter Ward up!"',
  ],
  pale_sovereign: [
    'The marble lid of the grand sarcophagus grinds open and the Pale Sovereign of the Mausoleum rises in a swirl of funeral mist!\nBrent lowers into his guard: "Four floors of coffins and crypts—all leading to you!"\nPath raises his oak staff: "Stay behind the wards, Cutlass—this spirit is ancient!"',
  ],
  crypt_bell_keeper: [
    'Bronze chains rattle inside the mossy burial vault as the Warden of the Ashen Bell steps forth from the candlelight!\nBrent tightens his grip on his rapier: "An ancient crypt guardian—and look at that silver blade resting on the altar behind it!"\nPath readies his staff: "Mind the shockwave of that tolling bell, Cutlass!"',
  ],
  crypt_lantern_wraith: [
    'Cold amber mist curls out of the sunken vault as the Sepulcher Lantern Wraith drifts into the torchlight!\nPath narrows his eyes: "A powerful spectral keeper guarding an old Hunter\'s talisman!"\nBrent smirks: "Good thing we brought wards and steel!"',
  ],
  crimson_ghoul: [
    'Beneath the blood-red fog, a jagged Bloodmoon Ravager lurches forward with glowing crimson eyes!\nBrent raises his silver rapier: "That\'s no ordinary ghoul—Crimson Dusk twisted it into something far nastier!"\nPath grips his oak staff: "Keep your Hunter Ward up, Cutlass—its claws hit twice as hard!"',
  ],
  crimson_phantom: [
    'A Scarlet Revenant glides through the crimson haze, its iron censer burning with blood-amber fire!\nPath shivers: "Crimson Dusk empowers the wraiths, Cutlass—stay close to my healing light!"\nBrent sets his stance: "Let\'s banish it back into the fog!"',
  ],
  crimson_wolf_pack: [
    'Low, resonant snarls echo through the red mist as a Duskfang Pack bursts from the shadowed grass!\nBrent flashes a tense grin: "Bigger, meaner, and glowing red—just how I like a challenge!"\nPath plants his staff firmly: "Careful, Cutlass—Crimson Dusk makes these packs relentless!"',
  ],
  dusk_harvester: [
    'A towering hooded figure emerges from the blood-red mist, dragging a curved rusted scythe and a flickering crimson lantern—The Crimson Harvester!\nPath\'s voice drops to a whisper: "Cutlass... that\'s one of the Crimson Dusk stalkers! Stay behind your strongest wards!"\nBrent tightens his grip on his rapier: "Then we stand our ground and cut it down!"',
  ],
  dusk_stag: [
    'The ground trembles beneath gnarled crimson antlers as The Bloodthorn Stag steps out of the scarlet fog, pale ribs gleaming through dark mist!\nBrent gasps: "What in Teyrnas is THAT?!"\nPath raises his staff in golden light: "A dread sovereign of Crimson Dusk, Cutlass—give it everything we have!"',
  ],
  mimic: [
    'Iron hinges shriek as a Crypt Mimic snaps its fanged lid wide open, gold coins clattering across the flagstones!\nBrent shouts in surprise, rapier snapping up: "MIMIC! Note to self—poke every dungeon chest with steel BEFORE opening it!"\nPath braces his staff: "Watch that lashing tongue, Cutlass—at least its hoard will be worth the trouble!"',
  ],
  bramble_stalker: [
    'Twisted oak roots and thorny brambles heave upright out of the heather as a Bramble Stalker lurches forward, amber eyes aglow!\n"Watch those thorn-lashed claws—it\'s tougher than dry bark!"',
    'A rustle of mossy vines parts the tall moorland grass—a gnarled Bramble Stalker steps into your path, snapping twisted branches!',
  ],
  crag_boar: [
    'Gravel sprays across the hillside as a bristling Crag Boar lowers its curved ivory tusks and charges down the slope!\n"Brace your footing—those slate-ridged shoulders hit like a battering ram!"',
  ],
  storm_hawk: [
    'A shrill cry splits the hillside breeze as a Storm Hawk folds its silver-slate wings and dives straight toward the road!\n"Eyes up! Keep your guard high against those gale-fast talons!"',
  ],
  mossback_bear: [
    'The mossy turf trembles beneath heavy paws as a colossal Mossback Bear rises from the bracken with a deep, rattling roar!\n"Steady now—don\'t let that massive frame rush our line!"',
  ],
  briar_treant: [
    'Ancient oak roots wrench free from the hillside loam as a towering Briar Treant lurches forward, thorny vines whipping through the air!\n"Watch those lashing brambles—strike clean between its swings!"',
  ],
  stonehide_beast: [
    'Limestone plates grind together with a thunderous clack as a massive Stonehide Beast lowers its curled slate horns across the ridge!\n"That hide is solid rock—time your strikes and hold your wards!"',
  ],
  shellback_crab: [
    'Barnacle-crusted slate plates clatter across the coastal shingle as a giant Barnacle Shellback raises its serrated pincers!\n"Watch those heavy claws—aim for the seams between its coral shell!"',
  ],
  tide_stalker: [
    'A wet hiss ripples through the sea-grass as a sleek Finback Tidestalker fans its amber cheek-frills and lunges forward!\n"Quick on its webbed feet—keep your guard tight and strike true!"',
  ],
  kelp_lurker: [
    'Dripping ribbons of dark sea-kelp part with a low rumble as a hulking Kelp-Mantled Lurker lumbers out of the salt mist!\n"Steady now—don\'t let those barnacle-armored arms pin us down!"',
  ],
  reef_leviathan: [
    'The coastal turf shudders beneath plated claws as an armored Coral-Crowned Reefclaw lowers its spiral nautilus shell to charge!\n"That shell is thick as a sea-cliff—set your wards and strike between its blows!"',
  ],
  bounty_silvermane_alpha: [
    'A chilling howl splits the highland breeze as the Silvermane Pack-Lord bounds onto the ridge, silver fur bristling with frost!\n"That\'s the alpha from the town contract—keep your guard up and strike clean!"',
  ],
  bounty_cinder_warden: [
    'Heavy iron greaves ring across the fen stones as the Cinder-Horned Warden hefts its glowing furnace halberd!\n"Look at the heat rolling off that armor—set your wards before it swings!"',
  ],
  bounty_starfall_archivist: [
    'Falling motes of violet starlight swirl around the Starfall Shade-Keeper as it drifts forward, ancient runes humming in the air!\n"Our Starfall Crest contract target—stay sharp and shatter its astral wards!"',
  ],
  bounty_ashen_stag: [
    'The ground shudders beneath starlit hooves as the Ashen-Antlered Monarch lowers its towering crown of bone and pale flame!\n"The pinnacle hunt from the Town Bounty Board—give it everything we have!"',
  ],
  memory_sentinel: [
    'Golden silk threads unfurl across the rotunda mosaic as the Memory-Woven Sentinel raises its lantern-halberd with quiet, unyielding poise!\n"It is guarding the archive itself—steady the wards and break its pattern!"',
  ],
  mossmane_colossus: [
    'Earth and heather shake as the Mossmane Colossus—a towering highland stag-bear armored in mossy crag-stone—crashes into the rocky hollow with a thunderous bellow!\n"Keep Scout Aldric behind us—that ancient beast is no ordinary ridge prowler! Hold your wards and break its charge!"',
  ],
  cavern_crystal_beetle: [
    'Amethyst plates chime like struck glass as an Amethyst Shard-Beetle scrambles down the mineral wall, mandibles sparking with amber light!\n"Watch that crystal shell—strike between the plates!"',
  ],
  cavern_myconid: [
    'A soft puff of luminous golden spores drifts through the cavern air as a Glowcap Spore-Stalker rises from the mossy boulders!\n"Hold your breath and cut it down before those spores thicken!"',
  ],
  cavern_quartz_golem: [
    'Stone and amber crystal grind together with a resonant roar as the Quartz-Heart Golem heaves itself off the vault dais, the Aether-Quartz Capacitor blazing inside its chest!\n"There is the capacitor—shatter its guard and claim it!"',
  ],
  hollow_thorn_hound: [
    'Thorny rose-briars whip aside as a Briar-Thorn Stalker bounds onto the mossy flagstones, emerald eyes gleaming beneath a mane of wild petals!\n"Quick beast—keep our line tight and watch those briar claws!"',
  ],
  hollow_moss_sprite: [
    'Autumn leaves and golden fireflies swirl into a whistling vortex as a Canopy Root-Wisp turns its carved wooden mask toward the path!\n"Don\'t let its darting gusts split our formation!"',
  ],
  hollow_heartwood_stag: [
    'Dappled emerald light floods the ancient oak sanctum as the towering Heartwood Briar-Stag lowers its colossal branching antlers—the Verdant Resonance Core shining like a living emerald heart between them!\n"Majestic or not, we need that resonance core—stand ready!"',
  ],
  ruin_tide_shade: [
    'A rusted sea-glass lantern flares with pale teal mist as a Salt-Mist Revenant drifts forward from behind a barnacle-crusted pillar!\n"Cold blade, colder mist—stay sharp and break its guard!"',
  ],
  ruin_gargoyle: [
    'Cracked sea-slate wings unfurl with a heavy grinding screech as a Sunken Slate Gargoyle drops from its mossy plinth!\n"Carved stone and coastal moss—hit the glowing rune seams!"',
  ],
  ruin_null_knight: [
    'Pale azure runes ignite along weathered sea-slate plate as the Sunken Relic Knight raises its humming silver halberd before the Null-Silver Tuning Coil!\n"The final piece waits behind that halberd—give it everything we have!"',
  ],
  wreck_barnacle_mariner: [
    'Weathered planks groan as a Barnacle-Bound Mariner steps from the sea-fog, hoisting a glowing turquoise ship lantern and a salt-pitted cutlass!\n"Watch that boarding blade—the sea hasn\'t slowed its swing!"',
  ],
  wreck_bilge_wisp: [
    'A cracked brass ship lantern sways through tattered phantom sails as a Bilge-Lantern Wraith coils forward in cold seafoam flame!\n"Keep steady—don\'t let its ghostly squall scatter our guard!"',
  ],
  wreck_dread_bosun: [
    'Phantom timbers creak like a full gale as the Captain of the Sovereign Hulk strides down the splintered quarterdeck, hefting a colossal rusted anchor-halberd!\n"Hold the line! Break the Captain\'s guard and quiet this wreck!"',
  ],
  grotto_glass_jelly: [
    'Iridescent aquamarine chimes echo across the tidepools as a Sea-Glass Medusae drifts overhead, trailing luminous crystal ribbons!\n"Graceful, aye—but those stinging glass tendrils cut deep!"',
  ],
  grotto_coral_crawler: [
    'Wet shingle clacks sharply as a Prism-Shell Hermit heaves its towering spire of fused sea-glass and rose coral across the mosaic causeway!\n"Thick shell and heavy claws—strike between its lunges!"',
  ],
  grotto_tideglass_warden: [
    'Shafts of ocean skylight refract into dazzling emerald rays as the Singing Tideglass Sentinel rises from the shrine dais, crystal trident humming with tidal resonance!\n"Stand firm—shatter its prismatic ward!"',
  ],
  beacon_gale_gull: [
    'A piercing sea-cry rings off the slate arches as a Tempest-Plume Skua dives through ribbons of crackling coastal spray!\n"Quick on the wing—keep your guard up for its diving gusts!"',
  ],
  beacon_salt_knight: [
    'Storm-lantern gold flares inside a barnacle-crusted visor as a Salt-Crusted Watchman levels its tall slate halberd across the flagstones!\n"Heavy coastal plate—time your counters and break its stance!"',
  ],
  beacon_storm_keeper: [
    'The sunken Fresnel beacon roars to life in blinding amber and storm-blue as the Keeper of the Sunken Beacon steps from the belfry dais, crackling storm-pike raised high!\n"Here comes the full coastal gale—hold together and bring the Keeper down!"',
  ],
  starwell_sentinel: [
    'Carved obsidian plates chime softly as a Star-Etched Sentinel steps from the constellation alcoves, leveling its silver-inlaid astral halberd!\n"Ancient guard construct—mind its reach and strike between its sweeps!"',
  ],
  starwell_acolyte: [
    'A gaunt Hollowed Acolyte glides across the dark slate floor, its cracked silver astrolabe mask tilted toward you as pale starlight flares inside its lantern!\n"Stay sharp—those hollowed ritualists channel stinging astral bolts!"',
  ],
  starwell_wraith: [
    'Tarnished silver chains rattle in the gloom as a Vault Wraith uncoils from the obsidian shadows, twin star-pale eyes burning with cold hunger!\n"Watch those lashing chains—keep your footing steady!"',
  ],
  sentinel_red: [
    'Scarlet Dusk light flares across cracked obsidian plates as a Crimson-Etched Sentinel marches from the alcove, leveling a blood-lit halberd!\n"The Veil\'s distortion has supercharged these constructs—brace for heavy strikes!"',
  ],
  acolyte_red: [
    'A Dusk-Hollowed Acolyte drifts across the slate floor, crimson flame roaring inside its lantern as it raises a blood-stained astrolabe mask!\n"Stay sharp—those Dusk-warped ritualists channel lethal scarlet bolts!"',
  ],
  wraith_red: [
    'Glowing red chains whip through the dark observatory air as a Bloodveil Wraith lunges out of the torn mist!\n"Keep your guard up—its crimson chains cut deep!"',
  ],
  breach_conduit_left: [
    'Raw violet-crimson pressure fractures along the chamber floor as the Veil tears wide behind the party!\nGraham steps into the breach first, catching the weave with both hands: "Hold the perimeter. Don’t feed it—and don’t let it touch the threads."',
  ],
  breach_conduit_right: [
    'A twin fracture conduit crackles across the right flank, pulling sparks of memory from the obsidian walls!',
  ],
  breach_undertow: [
    'A drifting, headless Memory Undertow uncoils from the rift, lunging straight toward Graham’s weave!',
  ],
  breach_crimson_pulse: [
    'A volatile Crimson Feedback node ignites in the breach, threatening to spike Veil Overflow!',
  ],
  starwell_abomination: [
    'Fractured brass astrolabe rings grind and shriek as THE UNMADE VESSEL drags itself up from the sunken dais, weeping luminous violet starlight from beneath a cracked porcelain mask!\n\nA rasping, layered whisper echoes off the obsidian dome: "He said I was... unworthy... locked me beneath the stars... Give me the spark he stole... GIVE IT TO ME!"\n\nPemberton raises both rapiers, pale with disgust: "By the Crown... this is what Gray left rotting down here? Hold the line, brothers—put this poor wretch to rest!"',
  ],
  cloister_warden: [
    'A tall Cloister Warden steps out from between the pale marble columns, its bronze halberd humming with violet-amber lantern light!\n"Hold formation—these First Vigil sentinels hit hard and guard every archway!"',
  ],
  vigil_echoblade: [
    'A shimmering Vigil Echo-Blade glides across the marble tiles, raising a luminous memory rapier in a crisp First Vigil salute!\n"Watch that footwork—fast blade, zero wasted motion!"',
  ],
  tapestry_wisp: [
    'Golden-embroidered silk ribbons unspool from the wall tapestries as a glowing Tapestry Wisp drifts into the corridor!\n"Don\'t let those woven threads tangle your guard!"',
  ],
  memory_wisp: [
    'A radiant Memory Wisp coalesces from golden-violet lantern light, its crystalline core humming in resonant harmony with the First Vigil!\n"Stay sharp—those wisps siphon our strength if we let them linger!"',
  ],
  ser_hadrian: [
    'Gleaming ivory-and-gold plate resonates through the vaulted nave as SER HADRIAN OF THE FIRST VIGIL steps forward in his uncorrupted prime, raising both longsword and lantern-crested shield!\n\n"Stand and be measured, trespassers of the Sunken Cloister," his steady voice rings out. "Only those who can endure the oath of the First Vigil may pass beyond this seal!"',
  ],
  sister_linnet: [
    'Warm amber-violet starlight blooms along the marble colonnade as SISTER LINNET OF THE FIRST VIGIL glides forth in her uncorrupted prime, her brass lantern-staff chiming softly!\n\n"A heavy burden brought the four of you beneath these cliffs," she says with serene resolve. "Show me the strength of your bond—and prove you are ready for what awaits in the Central Chamber."',
  ],
  younger_gray: [
    'Silver-violet starlight swirls along the vaulted marble as an echo of GRAHAM GREAVES—uncorrupted, long-haired, and draped in the flowing mage robes of the First Vigil—raises his gleaming arcane staff!\n\n"I remember the vow I swore before the world broke my faith," the young archmage speaks with quiet, luminous gravity. "Stand fast, Pemberton, Sullivan, and Lady Elenora—show me whether your resolve can endure the light I once carried!"',
  ],
  younger_nick: [
    'Golden amber sparks chime across the flagstones as an echo of NIKLAS FENN—bright-eyed, poised, and clad in First Vigil battle gear—spins his glowing war scythe into a crisp guard!\n\n"Hah! Look who came knocking from the north side of the Cloister," the young Fortune Keeper grins warmly. "No hard feelings, friends—if you want the seal to the Central Chamber, you\'ll have to earn it across my blade!"',
  ],
};

export const RIVAL_ATTACK_BANTER: Record<'hawke' | 'orion' | 'pemberton', string[]> = {
  hawke: [
    'Hawke scoffs as he swings his broadsword: "Too slow, Brent! That fugitive\'s bounty is ours."',
    'Hawke mutters with a sharp smirk: "Don\'t need Pem\'s lecture to put a rookie on the cobbles."',
    'Hawke shifts his grip on the heavy blade: "Smaller than you, sure—still hits twice as hard."',
  ],
  orion: [
    'Orion bellows as he heaves his battleaxe: "Watch this, Pem! I\'ll chop right through \'em!"',
    'Orion grunts fiercely: "Nobody messes with my brothers—or steals our quarry!"',
    'Orion swings wide with brute force: "Pem said keep \'em back, so stay back, Brent!"',
  ],
  pemberton: [
    'Pemberton sneers with immaculate footwork: "Sloppy guard, Branwen! That veiled fugitive belongs to House Llew!"',
    'Pemberton twirls twin silver rapiers: "Magic is a stain on Teyrnas—and you\'re consorting with it, Branwen!"',
    'Pemberton lunges with aristocratic disdain: "Observe real Hunter poise, Branwen—two blades, zero wasted motion!"',
  ],
  transformed_gray: [
    'All six stand shoulder to shoulder beneath the shattered skyscape as Graham Greaves blazes with stolen starlight—one final battle to end it!',
  ],
};

export const RIVAL_VICTORY_BANTER: Record<'hawke' | 'orion' | 'pemberton' | 'llew_trio', string> = {
  hawke:
    'Hawke catches his breath, resting his broadsword on the cobbles with a grudging snark: "Tch... lucky footwork, Brent. Don\'t expect Orion or Pem to go easy on you—our Patron in the capital paid for that veiled target alive."',
  orion:
    'Orion drops to one knee, panting over his heavy axe: "Ugh... Pem\'s gonna be mad... Fine, you\'re tougher than you look, Brent! Still ain\'t letting you beat us to that mystic!"',
  pemberton:
    'Pemberton wipes a bead of sweat from his brow with a silk handkerchief, glaring down his nose in aristocratic indignation: "Hmph... don\'t flatter yourself, Branwen. You only got the upper hand because it was two against one—with a hedge-mender hovering at your elbow! In a proper duel of equals, you wouldn\'t last ten seconds. Regardless, House Llew will still claim that fugitive and end the Memory Plague first!"',
  llew_trio:
    'Pemberton lowers his twin rapiers, breathing hard as a silver-waxed letter slips from his coat pocket onto the mossy cobbles. Hawke catches sight of the handwriting and freezes, his smug smirk vanishing: "Wait... Pem. Look at the seal on the Patron\'s contract. That\'s not the High Warden\'s crest—that\'s Mother\'s signet ring."\n\nPemberton snatches the parchment back, pale and furious as Orion shields their retreat: "Hold your tongue, Hawke! This isn\'t finished, Branwen—not while the Memory Plague is hollowing out Teyrnas!"',
};

export const INTRO_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/intro_panel_1.jpg',
    chapter: 'Prologue • I of III',
    speaker: 'Brent & Path • Setting Out on the Foggy Road',
    text:
      'Brent adjusts his crimson coat and points eagerly down the misty cobbles, silver rapier gleaming at his hip: "Here we are, Path—my very first patrol as a sworn novice Hunter! And if we claim that Road Warden bounty before the smug Llew brothers do, every tavern in Teyrnas will know my name!"\n\n' +
      'Path Dunning—his childhood best friend—chuckles warmly beside him with his oak battle staff: "Easy there, Cutlass. Let\'s clear the Crossroads paddock and get Warden Mael to open the road gate before we start spending that bounty coin."',
  },
  {
    image: 'assets/backgrounds/intro_panel_2.jpg',
    chapter: 'Prologue • II of III',
    speaker: 'Crossroads Shrine • Warden Mael\'s Bounty',
    text:
      'Ahead inside the walled Crossroads yard, Warden Mael\'s Quest Board flutters with urgent notices. Restless Ghouls and Wandering Phantoms have overrun the pasture, and the road gate stays barred until Brent proves himself and reports back to Warden Mael.\n\n' +
      'Path taps his herbal satchel: "Check in with Warden Mael or read the Quest Board first, Cutlass—and remember there\'s a warm campfire right beside the Quest Board and more along the road whenever we need to rest, cook foraged herbs, and catch our breath."',
  },
  {
    image: 'assets/backgrounds/intro_panel_3.jpg',
    chapter: 'Prologue • III of III',
    speaker: 'North Toward the Standing Stones',
    text:
      'Beyond the gate lies the prize every Hunter on the highway is racing for: a hefty Road Warden bounty on an unnamed wandering mystic in a flowing indigo cloak, last seen drifting north toward the ancient Standing Stones.\n\n' +
      'Brent rests a hand on his rapier hilt while Path falls into step at his shoulder: "Those Llew brothers think the bounty is already theirs. My Hunter Wards up front, your healing light at my back—let\'s beat them to the target!"',
  },
];

export const LLEW_INTRO_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_llew_intro_1.jpg',
    chapter: 'Rival Encounter • I of II',
    speaker: 'The Llew Brothers • Road Before Briarhollow Village',
    text:
      'Just before the lantern-lit roofs of Briarhollow Village appear through the fog, three armed Hunters step out across the cobblestones to bar the road.\n\n' +
      'At their center stands Pemberton Llew—the eldest, all aristocratic poise, slicked-back blonde hair, and twin silver rapiers. Beside him looms lean-muscular Orion, hoisting a heavy iron battleaxe over his shoulder, while smaller-statured Hawke smirks snarkily with an oversized greatsword.',
  },
  {
    image: 'assets/backgrounds/cutscene_rivals.jpg',
    chapter: 'Rival Encounter • II of II',
    speaker: 'Brent & Path vs. House Llew',
    text:
      'Brent steps forward with a hand on his rapier hilt, while tall Path Dunning plants his oak battle staff steadily at his shoulder.\n\n' +
      'Pemberton sneers down his nose: "Well, well—Branwen, fresh out of novice drills, trailing an unsanctioned hedge-mender whose magic makes decent folk shudder. Turn back before you embarrass the guild. House Llew is already on that veiled fugitive\'s heels, and that bounty is ours!"',
  },
];

export const LLEW_RETREAT_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_llew_retreat.jpg',
    chapter: 'Rivals Cleared • I of II',
    speaker: 'Pemberton, Orion & Hawke Llew',
    text:
      'Pemberton snaps his twin silver rapiers back into their scabbards and flicks an imaginary speck of mud from his cuff with bruised aristocratic pride.\n\n' +
      '"Do not flatter yourself, Branwen. A muddy roadbend and a hedge-mender hovering at your elbow hardly constitute a proper duel. Consider this a temporary courtesy—House Llew has far grander business ahead than trading scratches in the weeds."\n\n' +
      'Orion slings his heavy battleaxe over his shoulder, glaring back with a stubborn scowl: "Yeah! What Pem said! You got lucky this time, Brent—next time we ain\'t taking turns!"',
  },
  {
    image: 'assets/backgrounds/cutscene_llew_retreat.jpg',
    chapter: 'Rivals Cleared • II of II',
    speaker: 'Hawke Llew • Parting Shot',
    text:
      'Hawke lingers a step behind his brothers, resting his broadsword lazily across his shoulder with a snarky, sidelong smirk.\n\n' +
      '"Gotta admit, rookie—watching Pem lose his composure over a scuffed sleeve almost made the bruises worth it. Try not to trip over your own red coat on the way to the Standing Stones, Brent. We\'ll still beat you to the prize."\n\n' +
      'With that, the three Llew brothers turn up the foggy cobbles toward Briarhollow Village, leaving the northern road open ahead.',
  },
];

export const MORWEN_MEET_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_morwen_meet.jpg',
    chapter: 'Whispering Ridge • I of II',
    speaker: 'A Lantern in the Silver Fog',
    text:
      'High along the wind-hushed bend of Whispering Ridge, the mist turns pearlescent and still. Above the mossy cobbles drifts a translucent apparition—a graceful woman in gossamer twilight-indigo and silver embroidery, her moonlit hair trailing like starlight.\n\n' +
      'Beside a weathered roadside lantern, she extends one luminous hand toward the fog, as if listening for footsteps she has waited years to hear.',
  },
  {
    image: 'assets/backgrounds/cutscene_ridge_echo.jpg',
    chapter: 'Whispering Ridge • II of II',
    speaker: 'Morwen • Spirit of the Ridge',
    text:
      'As Brent and Path step into the pale glow, her silver eyes lift with quiet recognition and ache—a gentle echo cast across miles of mist, keeping a silent vigil over the northern road.\n\n' +
      'She does not raise a hand in malice; instead, the twilight air hums softly around her like a half-remembered lullaby.',
  },
];

export const SULLIVAN_MEET_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_sullivan_milestone3.jpg',
    chapter: 'Milestone III • I of II',
    speaker: 'A Figure in the Silver Mist',
    text:
      'Beside the lantern-lit stone of Milepost III, the rain suddenly hushes and a cool silver stillness settles across the cobbles. Out of the swirling twilight fog steps a slender wandering mystic—flowing golden-blonde hair, deep indigo cloak, and silver-threaded robes catching the warm lantern light.\n\n' +
      'Faint wisps of silver echoes curl peacefully from his unguarded hand as his calm gaze takes in Brent\'s crimson Hunter coat and Path\'s oak battle staff—and something about the stranger\'s indigo-and-silver bearing strikes a sudden, uncanny chord of recognition in Brent.',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_milestone3.jpg',
    chapter: 'Milestone III • II of II',
    speaker: 'Brent, Path & the Wandering Mystic',
    text:
      'Brent\'s hand hovers near his silver rapier hilt while Path steps steadily beside him, gripping his oak staff without raising it to strike. In the lantern\'s glow, the stranger\'s features echo the faded portraits Brent and Path saw inside the Haunted Manor.\n\n' +
      'Neither blade nor spell is loosed—for the figure in the mist does not crouch like a beast from a Road Warden warrant. Instead, he waits quietly beneath the lantern\'s glow to speak.',
  },
];

export const LLEW_SHOWDOWN_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_stones_stand.jpg',
    chapter: 'Standing Stones Showdown • I of II',
    speaker: 'House Llew Corners Sullivan',
    text:
      'Beneath the pale overcast sky at the Standing Stones, Brent and Path burst into the clearing to find Sullivan kneeling on the misty grass—his cloak torn, wounded and bleeding, surrounded by all three Llew brothers.\n\n' +
      'Orion swings his heavy battleaxe wide. Cornered and breathless, Sullivan sees a clear opening to tear a fatal memory straight from Orion\'s mind—yet he stops himself, spending his fading strength on a silver veil to deflect the axe harmlessly instead.',
  },
  {
    image: 'assets/backgrounds/cutscene_stones_stand.jpg',
    chapter: 'Standing Stones Showdown • II of II',
    speaker: 'Brent & Path Step Forward',
    text:
      'Path gasps as he watches Sullivan choose mercy even while bleeding: he knows all too well what it feels like to be feared and hunted for a gift Teyrnas refuses to understand.\n\n' +
      'Brent plants himself between Pemberton\'s twin rapiers and the wounded mystic with his own blade drawn, while Path raises his oak staff in a flare of warm emerald light.',
  },
];

export const SULLIVAN_JOIN_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_trio_join.jpg',
    chapter: 'A New Fellowship • I of II',
    speaker: 'Quiet Returns to the Stones',
    text:
      'With the rival brothers driven back into the fog, a calm stillness settles across the moonlit Standing Stones. Brent sheaths his silver rapier and steps forward with an open hand, while Path rests easily on his oak staff with a warm smile.\n\n' +
      'For the first time in years of walking the lonely borders of the realm, Sullivan looks up not to raised blades, but to two companions offering trust without a warrant or a price.',
  },
  {
    image: 'assets/backgrounds/cutscene_trio_join.jpg',
    chapter: 'A New Fellowship • II of II',
    speaker: 'Brent, Path & Sullivan',
    text:
      'Sullivan clasps Brent\'s gloved hand in a firm handshake, a rare, faint smile touching his lips as the ancient runestones hum softly behind them.\n\n' +
      'What began as a two-man patrol along the crossroads now walks onward as three—a novice Hunter, a steadfast healer, and a wandering mystic bound by a shared promise.',
  },
];

export const CRIMSON_DUSK_CYCLE_SECONDS = 240; // 4 minutes of overworld time before Crimson Dusk descends
export const CRIMSON_DUSK_DURATION_SECONDS = 300; // 5 minutes duration (or rest at an inn/campfire to wait until dawn)

export const CRIMSON_DUSK_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • I of III',
    speaker: 'Brent & Path • Crimson Dusk Returns',
    text:
      'A sudden chill sweeps across the misty cobbles as the pale valley clouds bleed into a deep, ominous crimson. Shadows lengthen beneath the pine boughs, and the drifting fog takes on a dark red sheen.\n\n' +
      'Brent tightens his grip on his rapier hilt with a grim scowl, glancing up at the scarlet sky: "Ugh—Crimson Dusk already?! Feels like we just weathered the last one!"',
  },
  {
    image: 'assets/backgrounds/cutscene_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • II of III',
    speaker: 'Path Dunning • Growing Frequency',
    text:
      'Path plants his oak battle staff firmly, his gentle expression turning grave: "It\'s been happening far more often lately, Cutlass—and nobody in the guild or the villages knows what\'s been causing it."\n\n' +
      '"While Crimson Dusk lingers over the roads, lesser specters and beasts twist into far stronger, deadlier forms—and terrifying roaming bosses emerge across the moors until the scarlet haze finally lifts."',
  },
  {
    image: 'assets/backgrounds/cutscene_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • III of III',
    speaker: 'Brent & Path • Shelter or Stand Guard',
    text:
      'Brent narrows his eyes toward the northern road: "Think it\'s got something to do with that veiled fugitive we\'re tracking? Folk say strange magic follows a bounty like that—bet we\'re getting close!"\n\n' +
      'Path shakes his head uncertainly, glancing toward Briarhollow\'s shuttered roofs: "Hard to say, Cutlass. The villagers stay bolted indoors until Crimson Dusk passes—so keep your Hunter Wards bright, steer clear of the roaming bosses unless we\'re ready, or hurry to the Briarhollow Inn to sleep until the pale mist returns!"',
  },
];

export const INN_LLEW_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    chapter: 'Home and Hearth • Briarhollow Inn',
    speaker: 'Briarhollow Inn • Hearthside Table',
    text:
      'Warm firelight and the scent of spiced stew greet Brent, Path, and Sullivan as the heavy timber door of Briarhollow Inn swings open. Across the patterned rug beside the roaring stone hearth sit two unmistakable figures: Pemberton Llew, slouched back with arms folded and a deeply grouchy scowl, and Orion Llew, leaning happily across the round table to roll a handful of ivory dice.',
  },
  {
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    chapter: 'Home and Hearth • Briarhollow Inn',
    speaker: 'Pemberton Llew • A Taut Silence',
    text:
      'The rattle of Orion\'s dice halts mid-roll as both brothers spot Sullivan stepping into the firelight beside Brent and Path. For one sharp, breathless moment, the hearthside air pulls tight—Pemberton\'s jaw clenches and his eyes narrow coldly upon Sullivan, while Orion freezes with his fingers hovering over the table.',
  },
  {
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    chapter: 'Home and Hearth • Briarhollow Inn',
    speaker: 'Pemberton Llew • Keeping His Word',
    text:
      'Pemberton\'s knuckles whiten against his burgundy sleeves—yet he does not rise, nor does he reach for a blade. Instead, he lets out a stiff, irritated huff, turns his shoulder sharply back toward the fireplace, and glares down at his untouched mug, begrudgingly honoring the promise Hawke wrung from him.',
  },
  {
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    chapter: 'Home and Hearth • Briarhollow Inn',
    speaker: 'Orion Llew • Breaking the Tension',
    text:
      'Seeing his brother stand down, Orion exhales softly and scoops the ivory dice back into his palm with a sheepish half-grin: "Heh... fire\'s big enough for everyone tonight. Come on, Pem, roll already—it\'s your turn."',
  },
  {
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    chapter: 'Home and Hearth • Briarhollow Inn',
    speaker: 'Sullivan • Quiet Relief',
    text:
      'Brent\'s hand eases away from his rapier hilt, and Path lets out a quiet, warm smile. Beside them, Sullivan lowers his shoulders with genuine relief, stepping further into the golden hearthglow of Briarhollow Inn without a single cry of alarm.',
  },
];

export const INN_HEARTH_FEAST_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_inn_hearth_feast.jpg',
    chapter: 'Home and Hearth • The Hearthside Feast',
    speaker: 'Innkeeper Bram • Briarhollow Inn',
    text:
      'True to his word, Innkeeper Bram clears the finest table beside the crackling stone hearth and brings out steaming bowls of root-vegetable stew, crusty warm loaves, sliced meadow cheese, and tall mugs of spiced apple cider. For the first time since the road east, Brent, Path, and Sullivan set aside their worries and gather around the firelight.',
  },
  {
    image: 'assets/backgrounds/cutscene_inn_hearth_feast.jpg',
    chapter: 'Home and Hearth • The Hearthside Feast',
    speaker: 'Brent, Path & Sullivan • Restored by the Fire',
    text:
      'Laughter and quiet conversation mingle with the gentle crackle of pine logs as the three companions share the warm meal. The chill of the Fog-Crowned Sanctum melts from their bones, restoring the party\'s full strength, spirit, and stamina.',
  },
];

export const BRANWEN_FAMILY_FEAST_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_branwen_family_feast.jpg',
    chapter: 'Home Sweet Home • The Welcome-Home Feast',
    speaker: 'Hazel Branwen • The Branwen Table',
    text:
      'True to her promise, Hazel fills the long oak table beside the crackling stone hearth with golden roast poultry, steaming herb soup, crusty warm loaves, and a freshly baked berry pie. Cleaned up and out of his travel-worn red coat for once, Brent settles in wearing casual noble wear—a crisp linen shirt and embroidered waistcoat—looking right at home.',
  },
  {
    image: 'assets/backgrounds/cutscene_branwen_family_feast.jpg',
    chapter: 'Home Sweet Home • The Welcome-Home Feast',
    speaker: 'Aldric & Finch • Hearthside Laughter',
    text:
      'Aldric raises a wooden tankard at the head of the table in a hearty toast to Brent and Path\'s safe return, while Finch laughs across the candlelight—trading playful jabs with her brother and peppering Path with enthusiastic questions about their travels.',
  },
  {
    image: 'assets/backgrounds/cutscene_branwen_family_feast.jpg',
    chapter: 'Home Sweet Home • The Welcome-Home Feast',
    speaker: 'Brent & Path • Warmth & Renewal',
    text:
      'For one golden evening, the shadow of Lord Greaves and the cold iron of the Llew cellar feel a world away. Surrounded by family warmth, good food, and the easy comfort of home, Brent and Path feel their strength and spirits wholly restored.',
  },
];

export const NICK_FACE_REVEAL_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_nick_reveal.jpg',
    chapter: 'Home Sweet Home • Beneath the Brim',
    speaker: 'Nick • The Mask Falls Away',
    text:
      'Under the quiet, starlit night sky, Nick lifts one weathered hand to draw away his wide-brimmed hat, and with the other unwinds the thick knitted scarf that has hidden his face on every foggy road of Teyrnas.',
  },
  {
    image: 'assets/backgrounds/cutscene_nick_reveal.jpg',
    chapter: 'Home Sweet Home • Beneath the Brim',
    speaker: 'Nick • One of the Four',
    text:
      'For the first time, Brent and Path see the man beneath the peddler\'s disguise: a grizzled, weathered face—once unmistakably handsome—marked by a deep old scar, with luminous, glowing amber eyes and faint wisps of ancient golden power drifting softly into the night air.',
  },
];

export const BRANWEN_DEPARTURE_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_branwen_departure.jpg',
    chapter: 'Home Sweet Home • A New Road Ahead',
    speaker: 'Brent, Path, Nick & Barley • Leaving the Homestead',
    text:
      'Under a bright morning sky, Brent and Path set out down the cobblestone driveway of the Branwen homestead—guided now by Nick, hatless and scarred with his quiet amber glow, and faithful Barley trotting steadily beside him.',
  },
  {
    image: 'assets/backgrounds/cutscene_branwen_departure.jpg',
    chapter: 'Home Sweet Home • A New Road Ahead',
    speaker: 'Brent Branwen • Into the Wide World',
    text:
      'Behind them, the sunlit gables of home grow smaller across the green hills. Ahead lies the trail of Graham Greaves, the truth of the Crimson Dusk, and the promise to bring Sullivan home.',
  },
];

export const MORWEN_CLUE_DETAILS: Array<{
  title: string;
  speaker: string;
  portrait: 'sullivan' | 'path' | 'brent';
  tone: 'sullivan' | 'path' | 'brent';
  body: string;
}> = [
  {
    title: 'Silver-Edged Ribbon',
    speaker: 'Sullivan • Sign of Morwen (1/5)',
    portrait: 'sullivan',
    tone: 'sullivan',
    body:
      'Snagged gently on a dew-wet briar bush is a thin strip of gossamer indigo silk threaded with pale silver. Sullivan lifts it carefully with trembling fingers.\n\n' +
      '"This weave belongs to Morwen\'s cloak... Even hollowed of her strength, a faint thread of her echo still clings to it. Look—the silver dust drifts further into the northern hills."',
  },
  {
    title: 'Indigo Lantern Wax',
    speaker: 'Path • Sign of Morwen (2/5)',
    portrait: 'path',
    tone: 'path',
    body:
      'Atop a mossy fieldstone cairn sits a pool of cold, faintly luminous indigo wax, untouched by wind or rain. Path kneels beside it, holding his oak staff near the glow.\n\n' +
      '"She paused here to shelter her lantern—there\'s still a gentle warmth lingering beneath the frost. She\'s moving higher through the heather, Sullivan. Let\'s keep following the trail."',
  },
  {
    title: 'Shimmering Mist Footprints',
    speaker: 'Brent Branwen • Sign of Morwen (3/5)',
    portrait: 'brent',
    tone: 'brent',
    body:
      'Pressed across a patch of pale hillside clover are soft, translucent footprints that glimmer like moonlight on dew before fading slowly into the grass.\n\n' +
      '"Those tracks are fresh, Sullivan—no wraith leaves steps that calm and steady. She\'s searching these hills just as hard as we are. Keep heading north!"',
  },
  {
    title: 'Echoing Shawl Clasp',
    speaker: 'Sullivan • Sign of Morwen (4/5)',
    portrait: 'sullivan',
    tone: 'sullivan',
    body:
      'Half-buried beside a weathered birch root lies a small tarnished silver crescent clasp, humming softly with the sorrowful resonance of the Hollowing. Sullivan closes his hand over it.\n\n' +
      '"She wore this the night she stood between the dark and my family... Her power is nearly spent, yet she refused to fade completely. One more sign—we are almost upon her."',
  },
  {
    title: 'Hilltop Lullaby Resonance',
    speaker: 'Sullivan • Sign of Morwen (5/5)',
    portrait: 'sullivan',
    tone: 'sullivan',
    body:
      'A soft, silver-blue breeze sweeps across the ridge, carrying the faintest hum of an old twilight lullaby. Sullivan\'s breath catches as every lingering thread of mist converges toward a quiet overlook in the northern hills.\n\n' +
      '"There—just ahead on the quiet hillcrest! I can feel her echo unmistakably now. Brent, Path... Morwen is waiting just ahead."',
  },
];

export const MORWEN_REUNION_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_sullivan_morwen_reunion.jpg',
    chapter: 'Signs of Morwen • Across the Mist',
    speaker: 'Sullivan • Northern Hills Overlook',
    text:
      'At the quiet crest of the northern hills, beneath a pale canopy of drifting silver mist, Morwen stands waiting beside her softly glowing lantern. Still bound in the ghostly translucent form of the Hollowing, she turns slowly as footsteps approach—and freezes the instant her eyes meet Sullivan\'s.',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_morwen_reunion.jpg',
    chapter: 'Signs of Morwen • Across the Mist',
    speaker: 'Morwen • A Gentle Touch',
    text:
      'Without a word, Morwen drifts forward across the heather and lifts her luminous, spectral hand to gently caress Sullivan\'s cheek. Though her fingers are cool as starlight, Sullivan leans into her touch without hesitation, staring up at her with an ache of longing and devotion held across long, lonely years.',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_morwen_reunion.jpg',
    chapter: 'Signs of Morwen • Across the Mist',
    speaker: 'Sullivan • A Promise Renewed',
    text:
      'Sullivan\'s voice trembles softly as he covers her translucent hand with his own: "Morwen... forgive me for taking so long to find my way back to you. I swear on everything left in me—Brent, Path, and I will find a way to break the Hollowing and bring you and my family home."',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_morwen_reunion.jpg',
    chapter: 'Signs of Morwen • Across the Mist',
    speaker: 'Brent & Path • Standing Witness',
    text:
      'A few paces back in the hillside grass, Brent lowers his gaze in quiet respect while Path clasps his hands warmly around his oak staff—giving Sullivan and Morwen a peaceful moment together under the silver sky.',
  },
];

export const MERCY_MISSION_CARRIAGE_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_mercy_carriage_interior.jpg',
    chapter: 'Mercy Mission • The Road South',
    speaker: 'Brent Branwen • Inside the Noble Carriage',
    text:
      'The heavy mahogany door clicks shut and the Llew family carriage rolls smoothly south along the misty cobbles. Brent sinks into the plush burgundy velvet bench with a low whistle, running a gloved hand along the gold-trimmed woodwork: "Well, I\'ll give Pemberton one thing—House Llew certainly knows how to travel. These cushions are softer than half the beds in Briarhollow!"',
  },
  {
    image: 'assets/backgrounds/cutscene_mercy_carriage_interior.jpg',
    chapter: 'Mercy Mission • The Road South',
    speaker: 'Path • A Quiet Caution',
    text:
      'Path rests a hand thoughtfully along his oak staff as golden lantern light sways across the carriage windows. "It is comfortable, Cutlass... though I can\'t shake a quiet worry. Not long ago the Llew brothers were drawing steel on us at every turn. Are we certain this invitation to their estate isn\'t some kind of trap?"',
  },
  {
    image: 'assets/backgrounds/cutscene_mercy_carriage_interior.jpg',
    chapter: 'Mercy Mission • The Road South',
    speaker: 'Sullivan • Across the Aisle',
    text:
      'Across the cabin, Sullivan gazes thoughtfully out at the drifting green hills, his gloved fingers resting along the window sill. "The thought crossed my mind as well, Path. Pemberton\'s pride runs deep, and House Llew\'s walls may hold more thorns than welcome. Yet Hawke\'s plea was real—and Lady Elenora is truly suffering."',
  },
  {
    image: 'assets/backgrounds/cutscene_mercy_carriage_interior.jpg',
    chapter: 'Mercy Mission • The Road South',
    speaker: 'Brent, Path & Sullivan • Resolved Together',
    text:
      'Brent nods firmly, resting a steady hand near his rapier hilt while meeting Path and Sullivan\'s eyes: "Trap or no trap, we stick together—a Hunter, a healer, and a mystic watching each other\'s backs. Lady Llew needs help, and we\'re going to try to help her no matter the risk." Together, the party braces as the grand gates of the Llew Family Mansion rise ahead through the southern mist.',
  },
];

export const SULLIVAN_HEAL_LADY_LLEW_CUTSCENE_PANELS: CutscenePanel[] = [
  {
    image: 'assets/backgrounds/cutscene_sullivan_heal_lady_llew.jpg',
    chapter: 'Mercy Mission • The Drawing Room I of III',
    speaker: 'Sullivan • Reaching for the Fading Thread',
    text:
      'Sullivan steps gently before the green velvet wingback armchair and extends one open hand toward Lady Elenora Llew. Soft silver-indigo starlight blooms across his palm, coiling in delicate, luminous wisps toward her brow as she closes her eyes in quiet, guarded hope.',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_heal_lady_llew.jpg',
    chapter: 'Mercy Mission • The Drawing Room II of III',
    speaker: 'Sullivan • An Older Affliction',
    text:
      'For a heartbeat the starlight catches—then trembles. Beneath the surface of Lady Llew\'s mind, dark, stubborn threads resist his reach with a weight far older and deeper than any wandering wisp of the road. Sullivan\'s brow creases with strain as the silver glow gutters and retreats into his fingers, unable to loosen the plague\'s hold.',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_heal_lady_llew.jpg',
    chapter: 'Mercy Mission • The Drawing Room III of III',
    speaker: 'Sullivan • Heartfelt Apology',
    text:
      'Sullivan lowers his hand slowly, his eyes filled with quiet, heartfelt sorrow as he bows his head before Lady Llew.\n\n' +
      '"I have not the power to banish this affliction. I am old, yet there are things out there that are older still. Though I know not where to seek them out."',
  },
];

export const STORY_NPC_PROFILES: Record<'lady_llew' | 'edmund_ashworth', NpcLoreProfile> = {
  lady_llew: {
    id: 'lady_llew',
    name: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    title: 'Mistress of Llew Family Mansion',
    portraitSrc: 'assets/sprites/portrait_lady_llew.png',
    spriteSrc: 'assets/sprites/npc_lady_llew_seated.png',
    bio:
      'An older, thin, strict noblewoman of sharp contours and sharper wit. Proud and exacting even in illness, Lady Elenora Llew has fallen victim to the Memory Plague, watching her most cherished recollections fray away like ink from old parchment.',
  },
  edmund_ashworth: {
    id: 'edmund_ashworth',
    name: 'Graham Greaves',
    role: 'Enigmatic Magic User',
    title: 'Keeper of Quiet Craft',
    portraitSrc: 'assets/sprites/portrait_edmund_ashworth.png',
    spriteSrc: 'assets/sprites/npc_edmund_ashworth.png',
    signaturePower: 'Memory Weaving',
    signaturePowerDescription:
      'The rare arcane craft of rewriting, erasing, or stitching together living memories.',
    bio:
      'A calm, unpretentious middle-aged magic user—known formally as Lord Greaves, or simply "Gray" to old acquaintances—dressed in simple, well-tailored garments finer than common folk yet free of noble ostentation. Behind his quiet, composed, laid-back poise lies unmistakable arcane mastery, particularly in the subtle art of Memory Weaving.',
    hiddenLore:
      'Secretly sympathetic to Sullivan and Path, Graham Greaves walks a dark road to weave new, persecution-free lives for Veiled Remnants and magic users—an agenda and true role that remain entirely hidden from the player for now.',
  },
};

export const SULLIVAN_CRIMSON_DUSK_CUTSCENE_PANELS: Array<{
  image: string;
  chapter: string;
  speaker: string;
  text: string;
}> = [
  {
    image: 'assets/backgrounds/cutscene_sullivan_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • Veiled Awakening I of III',
    speaker: 'Sullivan • The Veil Tears Open',
    text:
      'As the dark crimson twilight floods the road, Sullivan\'s composure shatters. He gasps sharply and drops to his knees on the cobbles, clutching his chest in sudden agony as searing threads of silver-indigo starlight rip out from beneath his cloak.\n\n' +
      'Sullivan chokes out in panicked desperation: "N-no—not now! Stay back, both of you—I can\'t hold it! The scarlet mist is tearing my veil apart—agh!!"\n\n' +
      'Brent stumbles forward a step, eyes wide with alarm: "Sullivan!! What\'s happening to you?! Hang on!" Path drops to one knee beside him, gripping his oak staff: "His pulse is blazing like starlight—the mist itself is bending around him!"',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • Veiled Awakening II of III',
    speaker: 'Sullivan • The Curse of His Kind',
    text:
      'With a blinding burst of silver-indigo runes, the agony subsides and Sullivan rises unsteadily to his feet—transformed into his otherworldly Veiled Remnant form, luminous echoes and ancient sigils curling around his shoulders. He stares down at his glowing hands with shaken, weary sorrow.\n\n' +
      'Sullivan speaks softly, his voice still trembling from the pain: "Please... step back if you must. I tried to hold it down, truly—it is beyond my strength to stop when Crimson Dusk falls. It is part of the ancient curse my kind carry. The scarlet haze rips open our mortal veil whether we will it or not."',
  },
  {
    image: 'assets/backgrounds/cutscene_sullivan_crimson_dusk.jpg',
    chapter: 'Crimson Dusk • Veiled Awakening III of III',
    speaker: 'Brent & Path • Sympathy & Resolve',
    text:
      'The shock slowly fades from Path\'s eyes, replaced by deep, gentle sympathy: "A curse you never asked for... no wonder you stayed away from towns whenever the sky turned red. You\'ve been carrying that alone for so long, Sullivan."\n\n' +
      'Brent lowers his rapier with a steady, determined look: "Hey—it caught us off guard, sure, but you\'re still our friend. And if it\'s a curse pulling your power out of control, maybe there\'s a way we can help you master it—some old lore, a ward, or an archive in Briarhollow!"\n\n' +
      'A quiet relief softens Sullivan\'s luminous eyes. While Crimson Dusk endures, he remains in his empowered Veiled Remnant form—far stronger and shielded from harm (though far too unsettling for any tavern innkeeper to let the party sleep through the night)—and from this night on, he can freely Unveil his form in any battle!',
  },
];

export const CRIMSON_DUSK_VARIANT_MAP: Partial<Record<EnemyKind, EnemyKind>> = {
  ghoul: 'crimson_ghoul',
  phantom: 'crimson_phantom',
  wolf_pack: 'crimson_wolf_pack',
  bramble_stalker: 'crimson_ghoul',
};

export const CRIMSON_DUSK_ROAMING_BOSS_SPAWNS: OverworldEnemySpawn[] = [
  { id: 'dusk_boss_harvester_north', kind: 'dusk_harvester', x: 6520, y: 1520, patrolRadius: 150, patrolSpeed: 54 },
  { id: 'dusk_boss_stag_west', kind: 'dusk_stag', x: 1620, y: 1780, patrolRadius: 165, patrolSpeed: 58 },
  { id: 'dusk_boss_harvester_east', kind: 'dusk_harvester', x: 6880, y: 2820, patrolRadius: 155, patrolSpeed: 54 },
  { id: 'dusk_boss_stag_south', kind: 'dusk_stag', x: 2920, y: 3480, patrolRadius: 160, patrolSpeed: 56 },
];

// Additional Crimson Dusk roaming encounters so the scarlet twilight feels ominous without overwhelming the player
export const CRIMSON_DUSK_EXTRA_SPAWNS: OverworldEnemySpawn[] = [
  { id: 'dusk_extra_duskfang_west', kind: 'crimson_wolf_pack', x: 1680, y: 2220, patrolRadius: 110, patrolSpeed: 56 },
  { id: 'dusk_extra_ravager_bend', kind: 'crimson_ghoul', x: 3340, y: 2960, patrolRadius: 95, patrolSpeed: 48 },
  { id: 'dusk_extra_revenant_downs', kind: 'crimson_phantom', x: 4220, y: 3440, patrolRadius: 105, patrolSpeed: 50 },
  { id: 'dusk_extra_revenant_valley', kind: 'crimson_phantom', x: 4720, y: 2740, patrolRadius: 100, patrolSpeed: 52 },
  { id: 'dusk_extra_ravager_north', kind: 'crimson_ghoul', x: 6160, y: 1780, patrolRadius: 95, patrolSpeed: 48 },
];

export const STORY_BEATS: Record<string, StoryBeat> = {
  opening_intro: {
    id: 'opening_intro',
    title: 'Crossroads Shrine • First Patrol',
    openingSpeaker: 'brent',
    openingPortrait: 'duo',
    openingText:
      'Cool Teyrnas mist curls over the cobblestones as Brent adjusts his crimson Hunter coat and beams down the foggy highway, silver rapier gleaming at his hip.\n\n' +
      '"Here we are, Path—my very first road patrol as a sworn Hunter! Warden Mael posted a starter bounty right here inside the walled Crossroads yard to clear the Restless Ghouls and Wandering Phantoms before he opens the road gate—and beyond it, a huge warrant on some veiled fugitive in an indigo cloak sighted heading north! I\'m NOT letting those arrogant Llew brothers beat us to that bounty!"\n\n' +
      'Path Dunning—Brent\'s childhood best friend and gentle roadside healer—leans on his oak battle staff with a fond chuckle: "One bounty at a time, Cutlass! Let\'s clear the specters here in the Crossroads yard and report back to Warden Mael so he\'ll unbar the road gate. Keep your Hunter Wards ready, and stop by the campfire next to the Quest Board whenever you need a breather."',
    choices: [
      {
        label: '"Lead on—let\'s clear the yard and get that road gate open!"',
        brentLine:
          'Brent grins brightly and pats the hilt of his rapier: "With my blade up front and your healing staff at my back, we\'ll clear these specters, open the gate, and beat House Llew to that big bounty!"',
        pathReply:
          'Path smiles warmly, adjusting his herbal satchel: "Right behind you, Cutlass. Watch the mist—and explore the whole yard before heading back to Warden Mael!"',
      },
      {
        label: '"First, let\'s check the Quest Board and talk to Warden Mael."',
        brentLine:
          'Brent nods eagerly toward the lantern-lit crossroads just ahead: "Good thinking, Path—a proper Hunter always reads the bounty board before drawing steel."',
        pathReply:
          'Path laughs softly: "Now that\'s the spirit, Cutlass! Check the Quest Board beside us, clear the specters in the yard, and then report to Warden Mael right by the Crossroads Road Gate to the east so he\'ll unbar it for us."',
      },
    ],
  },
  crossroads_departure: {
    id: 'crossroads_departure',
    title: 'Path Dunning',
    openingSpeaker: 'path',
    openingPortrait: 'path',
    openingText:
      'Path adjusts the strap of his healer\'s satchel and glances up the foggy cobbles, keeping his oak staff tucked close.\n\n' +
      '"First real road patrol since you earned that crimson coat, Cutlass—and Warden Mael\'s warrant is no small quarry. An unnamed wandering mystic clad in a flowing indigo cloak and silver-threaded garments. Folk whisper the fugitive feeds on emotional memories, though half the rumors on this road grow taller with every mile. Still, I know you\'re itching to claim that bounty before the Llew brothers can!"',
    choices: [
      {
        label: '"That bounty is ours—and I brought the best healer in Teyrnas!"',
        brentLine:
          'Brent meets Path\'s eyes with an eager grin: "If we bring in that veiled target ahead of Pemberton Llew, nobody at the guild hall will ever call me a rookie again! Besides, you\'ve patched up my bruises since our first training yard drills."',
        pathReply:
          'Path laughs warmly, tapping his oak staff on the cobbles: "Flattery won\'t get you an extra slice of oatbread before noon, Cutlass! Stay in reach of my staff, alright?" (+4 WP to party)',
        bonusMp: 4,
      },
      {
        label: '"You know I only let you call me Cutlass, right?"',
        brentLine:
          'Brent chuckles, adjusting his collar: "Anyone else calls me Cutlass and I correct them. You get a pass because you carry the bandages—and because we\'re splitting that bounty coin!"',
        pathReply:
          'Path smiles warmly: "Bandages, oatbread, and enough patience for the both of us. Stick with me, my friend—we\'ll track the fugitive\'s trail and clear this road before moonset."',
        bonusMp: 4,
      },
      {
        label: '"I\'ll watch the road—you watch my blind side."',
        brentLine:
          'Brent nods earnestly: "I\'ll keep the Hunter Wards up and hold the front. Just keep that staff ready behind me so we can beat House Llew to the prize."',
        pathReply:
          'Path beams with quiet pride: "Now that sounds like a seasoned Hunter talking! Careful footing saves sore ribs, Cutlass. Lead on." (+6 HP to party)',
        bonusHp: 6,
      },
    ],
  },
  milepost_one: {
    id: 'milepost_one',
    title: 'Path Dunning • Milepost I',
    openingSpeaker: 'path',
    openingPortrait: 'path',
    openingText:
      'Path runs his fingers over a stray silver thread snagged on the lantern iron of Milepost I, frowning gently.\n\n' +
      '"Look here, Cutlass—silver embroidery torn from an indigo cloak, and a faint memory-echo still humming in the stone. The veiled fugitive came right past here heading north toward the Standing Stones. Strange, though... my healer senses can feel the echo, and it doesn\'t feel cruel or monstrous at all. It feels ancient... and terribly weary."',
    choices: [
      {
        label: '"Don\'t let a trick of the mist soften you, Path—that bounty is ours!"',
        brentLine:
          'Brent rests a hand on his hilt, eyes sharp: "Whatever that stranger really is, the Wardens posted a huge bounty—and the Llew brothers are already racing us up this road to steal it. We push north!"',
        pathReply:
          'Path nods slowly, gripping his oak staff: "You\'re right to stay on guard, Cutlass. Still, keep your eyes open—something about this warrant doesn\'t add up."',
      },
      {
        label: '"Ancient and weary? Maybe there\'s more to our target than the rumors."',
        brentLine:
          'Brent glances north into the silver mist: "Warden Mael\'s warrant painted the fugitive as a simple monster... yet nobody at the crossroads was harmed. Still, I want to reach him before Pemberton does."',
        pathReply:
          'Path murmurs thoughtfully: "People in Teyrnas are quick to fear anything unfamiliar, my friend. Let\'s keep our wards sharp and see this veiled stranger with our own eyes." (+5 WP)',
        bonusMp: 5,
      },
    ],
  },
  road_bend_oath: {
    id: 'road_bend_oath',
    title: 'Path Dunning • Misty Bend',
    openingSpeaker: 'path',
    openingPortrait: 'path',
    openingText:
      'Halfway up the winding cobbles, silver wisps curl around the travelers\' boots. Path slows to catch his breath and looks over at Brent.\n\n' +
      '"Do you still remember the vow we made on the steps of the lantern-house, Cutlass—the rainy morning you first pinned on the Hunter\'s clasp, when the guild elders told you to leave a magic-user like me behind?"',
    choices: [
      {
        label: '"Stand between the mist and the hearth—never walk alone."',
        brentLine:
          'Brent\'s smirk softens into quiet resolve: "Stand between the mist and the hearth, no matter how cold the night. And I told the elders I\'d rather walk beside a true friend than any proud guildsman."',
        pathReply:
          'Path\'s eyes crinkle with warmth: "You remembered the part that matters most, Cutlass. Let\'s take a moment to catch our breath—my spirit feels steadier already." (+6 WP to party)',
        bonusMp: 6,
      },
      {
        label: '"Mostly I remember you packing three loaves of oatbread."',
        brentLine:
          'Brent laughs under his breath: "Honestly, Path, I remember you stuffing three loaves of oatbread into your satchel for a two-hour march."',
        pathReply:
          'Path laughs aloud, patting his satchel: "And who ate two of them before noon, Cutlass? Take a bite now while the road is quiet—it\'ll keep your sword-arm steady!" (+10 HP to party)',
        bonusHp: 10,
      },
    ],
  },
  meadow_sparring_memories: {
    id: 'meadow_sparring_memories',
    title: 'Brent & Path • Milepost II Wagers',
    openingSpeaker: 'brent',
    openingPortrait: 'duo',
    openingText:
      'Beside the mossy stone of Milepost II, Brent hops onto a low roadside boulder and slashes a bright silver arc through the mist, grinning back over his shoulder.\n\n' +
      '"Ha! Did you see that lunge, Path? Just like back behind the Branwen orchard wall—only now it\'s real guild silver instead of a peeled ash switch! Tell me honestly: at this pace, we\'re going to clear the whole northern highway before sundown, aren\'t we?"\n\n' +
      'Path leans on his oak battle staff, suppressing a fond laugh: "Back behind that orchard wall, Cutlass, you tripped over a turnip crate, snapped your wooden sword in half, and tried to convince your father\'s stablemaster it was a \'tactical roll.\' Still—your footwork really has come a long way."',
    choices: [
      {
        label: '"That turnip crate was sabotaged—and you know it!"',
        brentLine:
          'Brent leaps off the boulder with mock indignation, flourishing his rapier: "That crate was NOT there five seconds earlier! Besides, watch my balance now—not a single stumble since we left the Crossroads!"',
        pathReply:
          'Path chuckles warmly, steadying his satchel: "Fair enough, Cutlass. Just remember to watch the cobbles as well as the horizon—wet moss doesn\'t care how shiny your clasp is. Here, take a breather." (+6 HP to party)',
        bonusHp: 6,
      },
      {
        label: '"I only got good because you spent every summer sparring with me."',
        brentLine:
          'Brent\'s rookie bravado softens into a genuine grin as he taps Path\'s oak staff with his hilt: "Half the guild instructors couldn\'t keep up with my drills, yet you stood in the mud with me every afternoon from age ten onward."',
        pathReply:
          'Path smiles quietly, his voice warm: "Somebody had to make sure you didn\'t poke your own eye out before you turned sixteen, Cutlass. Wouldn\'t trade those summers for all the coin in Teyrnas." (+5 WP to party)',
        bonusMp: 5,
      },
      {
        label: '"Bet you a hot supper in Briarhollow I spot the next specter first!"',
        brentLine:
          'Brent squints dramatically up the foggy valley, bouncing on the balls of his boots: "First one to call out a prowler gets a full bowl of stew on the other\'s coin once we reach Briarhollow!"',
        pathReply:
          'Path raises an eyebrow with dry amusement: "Deal, Cutlass—though while your nose is pointed at the treetops, I\'m the one watching the boot-tracks in the mud. Hope your coin purse is ready." (+5 WP to party)',
        bonusMp: 5,
      },
    ],
  },
  cloaked_stranger_sighting: {
    id: 'cloaked_stranger_sighting',
    title: 'Brent & Path • A Silhouette in the Fog',
    openingSpeaker: 'brent',
    openingPortrait: 'duo',
    openingText:
      'Farther down the winding cobbles, a slender figure in a flowing indigo cloak pauses beneath a pine bough—silver embroidery catching the pale mist for a single heartbeat before the stranger turns smoothly and slips away into the drifting fog.\n\n' +
      'Brent freezes, one hand flying to his silver rapier: "Path—did you just see that?! Tall cloak, deep indigo, silver trim—that\'s the fugitive from Warden Mael\'s warrant! Hey—wait up!"\n\n' +
      'By the time Brent takes three eager steps forward, the road ahead is empty save for a faint ribbon of silver echoes dissolving into the heather. Path lowers his oak staff slowly: "Gone without a sound, Cutlass... didn\'t even disturb the tall grass. And yet—he didn\'t look like a cornered beast at all. He just looked back once, and walked on."',
    choices: [
      {
        label: '"We\'re right on his trail! Let\'s pick up the pace!"',
        brentLine:
          'Brent\'s eyes light up with rookie determination as he adjusts his crimson collar: "That proves the trail is fresh—and he\'s heading straight past Briarhollow! If we keep moving, we\'ll catch up before anyone else even spots him!"',
        pathReply:
          'Path shakes his head with a steady, grounded smile: "Keep your footing, Cutlass—running blind into thick mist is how people twist ankles. Steady pace wins a long hunt." (+5 WP to party)',
        bonusMp: 5,
      },
      {
        label: '"Did you see how fast he vanished? That wasn\'t ordinary stealth."',
        brentLine:
          'Brent peers down the empty cobblestones, lowering his voice slightly: "Okay, I\'ll admit it—that gave me chills. One second he was right there by the bend, the next... nothing but silver mist."',
        pathReply:
          'Path murmurs thoughtfully, resting a hand on his satchel: "Whatever kind of magic he carries, Cutlass, it didn\'t feel hostile at all. Stay sharp, and let\'s keep our eyes open as we head toward Briarhollow." (+6 HP to party)',
        bonusHp: 6,
      },
    ],
  },
  oatbread_and_ambition: {
    id: 'oatbread_and_ambition',
    title: 'Path Dunning • Heather Hollow',
    openingSpeaker: 'brent',
    openingPortrait: 'brent',
    openingText:
      'Where the cobblestones dip through a quiet hollow scented with wild heather, Brent marches briskly ahead, rehearsing his grand entrance at the top of his voice.\n\n' +
      '"Picture it, Path: we stroll into Briarhollow Village, drop the Road Warden\'s seal on the inn counter, and by next week the guild hall is hanging a portrait of \'Brent Branwen, Swiftblade of the Foggy Road\'! Maybe they\'ll even double my stipend!"\n\n' +
      'Path catches up without breaking a sweat, holding out a dry cloth and a small tin of boot-wax: "Slow down, Swiftblade. You haven\'t noticed your left bootlace has been untied for a quarter-mile, and your crimson cuff is soaked through with meadow dew. Guild portraits don\'t keep blisters off your heels."',
    choices: [
      {
        label: '"Alright, alright—tie-up break. What would I do without you, Path?"',
        brentLine:
          'Brent blinks down at his flapping bootlace, groans sheepishly, and drops to one knee to retie it: "Okay, okay, point taken. If I\'d tripped into Briarhollow face-first, nobody would ever let me live it down."',
        pathReply:
          'Path laughs softly and tosses him a warm crust of oatbread: "That\'s why every over-eager noble Hunter needs a sensible childhood friend carrying boot-wax and rations. Eat up, Cutlass—we\'ve still got miles to walk." (+8 HP to party)',
        bonusHp: 8,
      },
      {
        label: '"A true Hunter doesn\'t fear damp cuffs—fortune favors the bold!"',
        brentLine:
          'Brent puffs out his chest, strikes a heroic fencing stance in the swirling mist—and promptly lets out a loud sneeze that echoes off the pine trees.',
        pathReply:
          'Path shakes his head with an affectionate sigh, tapping his oak staff so a gentle puff of warming light dries Brent\'s collar: "Fortune also favors dry socks, Cutlass. There—now keep moving before you catch a chill!" (+6 WP to party)',
        bonusMp: 6,
      },
      {
        label: '"Hey—when they paint that portrait, you\'re standing right beside me."',
        brentLine:
          'Brent pauses mid-stride, his usual grin turning earnest and fierce: "I mean it, Path. Nobody tells my story without Path Dunning right there in the frame, oak staff and all—no matter what the guild elders mutter."',
        pathReply:
          'Path blinks, genuinely touched, then offers a steady smile: "Careful, Cutlass—talk like that and I might actually start believing we\'ll make the history books. Lead on, my friend." (+6 HP, +4 WP to party)',
        bonusHp: 6,
        bonusMp: 4,
      },
    ],
  },
  lanterns_of_briarhollow: {
    id: 'lanterns_of_briarhollow',
    title: 'Brent & Path • Briarhollow Rise',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'As the highway turns northward up a gentle rise, the faint scent of peat fires and baking bread drifts southward through the mist. Path pauses and shields his eyes, nodding toward a warm amber glow flickering far ahead.\n\n' +
      '"Smell that, Cutlass? Hearth-smoke from Briarhollow Village—we\'re finally getting close. Once we pass those roofs, we\'re truly out in the deep northern wilds... and I\'ve got a feeling the road ahead is going to ask far more of us than any training yard drill ever did."',
    choices: [
      {
        label: '"Let it! We\'ve dreamed of walking Teyrnas\'s open roads since we were kids!"',
        brentLine:
          'Brent rests a hand on his silver rapier, eyes shining with electric anticipation: "New towns, real bounties, ancient stones in the fog—this is everything we used to stay up talking about on the lantern-house roof, Path! I can\'t wait to see what\'s next!"',
        pathReply:
          'Path chuckles warmly, glad his friend\'s spark hasn\'t dimmed an inch: "Never change, Cutlass—just let\'s stop at the Briarhollow Inn for a hot meal and local rumors before you go charging up to the Standing Stones, alright?" (+6 WP to party)',
        bonusMp: 6,
      },
      {
        label: '"Wait—are you nervous, Path? Or just hungry for real hearth stew?"',
        brentLine:
          'Brent elbows his friend playfully with a crooked smirk: "Be honest—are you worried about what\'s waiting north of town, or are you already daydreaming about Briarhollow\'s tavern kitchen?"',
        pathReply:
          'Path laughs under his breath, hefting his oak staff: "A bit of both, Cutlass. Word on the road says rival Hunters and stranger mist are gathering past the village—so a full stomach and steady nerves won\'t hurt." (+8 HP to party)',
        bonusHp: 8,
      },
      {
        label: '"Whatever\'s waiting past Briarhollow, we face it together—just like always."',
        brentLine:
          'Brent bumps his shoulder lightly against Path\'s, his voice quiet and sure: "Specters, warrants, smug rivals, or whatever else Teyrnas throws at us—as long as you\'re at my back, I\'m ready for the whole northern road."',
        pathReply:
          'Path meets his gaze with calm, unwavering resolve: "Side by side, Cutlass. Come on—let\'s see what\'s waiting just beyond this bend." (+6 HP, +4 WP to party)',
        bonusHp: 6,
        bonusMp: 4,
      },
    ],
  },
  llew_brothers_clash: {
    id: 'llew_brothers_clash',
    title: 'The Llew Brothers • Rival Hunters',
    openingSpeaker: 'llew',
    openingPortrait: 'llew_trio',
    cutsceneImage: 'assets/backgrounds/cutscene_rivals.jpg',
    openingText:
      'Orion grins fiercely, hefting his iron battleaxe: "Yeah! Tell \'em, Pem! Nobody beats the Llew brothers to that mystic!"\n\n' +
      'Hawke smirks sidelong: "Easy, Pem. Let Brent keep his bright red coat—makes him easier to spot when he\'s eating our dust."\n\n' +
      'Pemberton rests a gloved hand on his twin silver hilts: "Well, Branwen? Step aside like a sensible novice—or try your luck."',
    choices: [
      {
        label: '"Not a chance, Pemberton—that bounty is ours, and keep Path\'s name out of your mouth!"',
        brentLine:
          'Brent steps cleanly in front of Path, hand on his rapier: "You\'re loud for three Hunters still standing in the mud, Pemberton. Path has saved more lives than your silver-trimmed coat has ever seen—and we\'re claiming that fugitive\'s bounty before House Llew gets near him!"',
        pathReply:
          'Path grips his oak staff, voice steady despite the sting of Pemberton\'s sneer: "Easy, Cutlass—they want to bait us."\n\n' +
          'Hawke steps forward, hoisting his oversized broadsword off his shoulder with a snarky sigh: "Fine, Pem—I\'ll test the rookie myself while you keep your cuffs clean. Ready, Brent?"',
        replySpeaker: 'Hawke Llew & Path',
        replyPortrait: 'hawke',
        replyTone: 'llew',
        triggerBattleKind: 'hawke',
      },
      {
        label: '"A race for the bounty? Then stop talking and try to outrun us!"',
        brentLine:
          'Brent flashes a bold grin: "If House Llew is so eager to collect that warrant coin first, why are you wasting breath blocking the road, Llew? Scared a novice will catch the target ahead of you?"',
        pathReply:
          'Pemberton\'s brow twitches in irritation: "Insolent little upstart! Orion—remind Branwen who owns this road!"\n\n' +
          'Orion laughs, swinging his battleaxe forward: "On it, Pem! Hold still, Brent—this\'ll only bruise a lot!"',
        replySpeaker: 'Orion Llew & Pemberton',
        replyPortrait: 'orion',
        replyTone: 'llew',
        triggerBattleKind: 'orion',
      },
    ],
  },
  sullivan_first_meeting: {
    id: 'sullivan_first_meeting',
    title: 'Sullivan • Wandering Mystic',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    cutsceneImage: 'assets/backgrounds/cutscene_sullivan_milestone3.jpg',
    useSullivanBgm: true,
    openingText:
      'Beneath the warm lantern of Milepost III, the cloaked wanderer inclines his head politely without reaching for a weapon.\n\n' +
      '"Another crimson Hunter coat... and those three loud brothers are not far behind you. Since you have chased me all this way for a handful of Road Warden coin, you may at least know my name—I am Sullivan. Tell me, young Hunter: did the warrants tell you I am a monster who devours souls? I took only a stray sorrow from a weeping traveler so I would not fade—not a drop of harm."\n\n' +
      'At the name "Sullivan," Brent\'s eyes widen. The golden hair, the indigo-and-silver cloak, the quiet bearing—every detail matches the eldest brother from the portraits inside the Haunted Manor on the northern ridge.',
    choices: [
      {
        label: '"Wait—Sullivan Stellmere?! From the Haunted Manor... you\'re still alive?!"',
        brentLine:
          'Brent lowers the tip of his silver rapier in stunned disbelief: "Hold on... Sullivan? The eldest brother of House Stellmere? Path and I walked through the Haunted Manor on the northern ridge—after what happened to your family, how are you still... well, alive? The Llew brothers are hunting you like a monster, and they won\'t stop to ask questions!"',
        pathReply:
          'Sullivan freezes for a heartbeat, his composed poise giving way to genuine, nostalgic surprise: "...Stellmere? Wait—it has been so many years since anyone spoke that name aloud to me that I had almost forgotten it was mine. You two visited my old family home on the ridge?"\n\n' +
          'His gaze softens as it settles on Path\'s oak staff: "You carry magic in a land that frowns upon it, healer... you know how swiftly fear writes a warrant. I am a Veiled Remnant, not the monster their rumors paint—and I will not fight you here."\n\n' +
          'A gentle wave of indigo-silver resonance ripples across the cobbles without causing a single scratch, and Sullivan vanishes north toward the Standing Stones. Path exhales softly: "He could have struck us, Cutlass... and he didn\'t. As a magic user, I know all too well how people fear what they don\'t understand before learning the truth." Brent nods slowly, eyes fixed on the northern fog: "Yeah... whatever happened to House Stellmere, Sullivan doesn\'t seem like the monster the Wardens sent us to hunt."',
        replySpeaker: 'Sullivan & Path',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
      },
      {
        label: '"You\'re the eldest Stellmere brother from the Haunted Manor... how are you still alive?"',
        brentLine:
          'Brent eases his stance, studying Sullivan in quiet amazement: "Path and I saw your family\'s portraits inside the Haunted Manor—you\'re Sullivan Stellmere, the eldest brother. After everything that happened to that estate, I can\'t believe you\'re still \'alive.\' And you didn\'t even raise a hand against us. If you\'re not the monster the warrants claim, why run toward the Standing Stones?"',
        pathReply:
          'Sullivan blinks in unmistakable surprise, a flicker of quiet nostalgia softening his gaze: "...Stellmere. I have gone so long without hearing that name spoken in relation to myself that it feels like an echo from another life. You and your companion truly walked those silent halls?"\n\n' +
          'Silver thread catches the lantern light as he glances north: "I run because no warrant ever asks what my kind truly are—only how fast we can be silenced. And the Llew brothers hunt for glory, not truth."\n\n' +
          'A mournful chime of twilight resonance veils his retreat into the northern fog. Path lowers his oak staff with a gentle sigh: "I understand him more than he knows, Cutlass—being a magic user teaches you quickly how people fear before they ever bother learning the truth. He\'s no monster." Brent agrees with a resolute nod: "Agreed, Path. Whatever the Wardens wrote on that warrant, Sullivan doesn\'t seem like the monster they sent us to hunt. Let\'s reach the Standing Stones before Pemberton corners him." (+6 WP)',
        replySpeaker: 'Sullivan & Path',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusMp: 6,
      },
    ],
  },
  northern_road_ambush: {
    id: 'northern_road_ambush',
    title: 'Ambush in the Mist',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    useSullivanBgm: true,
    openingText:
      'Suddenly, the fog curdles black around you—a towering, thorn-draped Blight Stalker erupts from the mist-choked briars, its jagged tendrils slamming across the ground to pin Brent and Path back!\n\n' +
      'Before its crushing swipe can land, a flare of silver-indigo light splits the mist. Sullivan steps directly between the beast and Brent, deflecting the thorny blow with a resonant chime!\n\n' +
      'Brent catches his breath, eyes wide: "Sullivan?! Why are you stepping in for us when we were carrying a Road Warden warrant?!"\n\n' +
      'Sullivan keeps his gaze fixed on the lunging monster, voice calm and unyielding: "Because no one deserves to be torn apart alone in this fog—least of all a young Hunter who chose to listen instead of swing. Stand with me, Brent and Path!"',
    choices: [
      {
        label: '"Side by side then, Sullivan—let\'s cut this monster down!"',
        brentLine:
          'Brent steadies his silver rapier beside Sullivan, grinning fiercely: "You just saved our skins, Sullivan—looks like I owe you one! Path, keep us standing!"',
        pathReply:
          'Path raises his battle staff with warm relief: "Thank goodness you were still on the road, Sullivan! Together now, Cutlass!"\n\n' +
          'Sullivan nods once, silver twilight echoes coiling around his cuffs: "Strike on my mark!"',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        triggerBattleKind: 'blight_stalker',
      },
      {
        label: '"You risked yourself for us... I won\'t forget this, Sullivan!"',
        brentLine:
          'Brent plants his boots firmly on the wet cobbles: "Whatever the warrants say, a monster doesn\'t step in front of a claw to save two strangers. Let\'s finish this thing together!"',
        pathReply:
          'Sullivan\'s expression softens for a fraction of a second before sharpening back onto the Blight Stalker: "Save your thanks until the cobbles are clear, Brent. Ready your ward!"',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        triggerBattleKind: 'blight_stalker',
      },
    ],
  },
  sullivan_temporary_parting: {
    id: 'sullivan_temporary_parting',
    title: 'Sullivan • Parting Ways in the Fog',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    useSullivanBgm: true,
    openingText:
      'The Blight Stalker dissolves into scattered dry briars and pale ash. Brent lowers his rapier, breathing hard, and looks at Sullivan with unmistakable respect.\n\n' +
      'Sullivan glances northeast toward the distant ridge, where faint shouts and clanking steel echo through the fog: "The Llew brothers have picked up my trail again. If they see me walking beside you, Pemberton will brand you both traitors to the guild."\n\n' +
      'He steps back into the silver mist, inclining his head gently: "You and Path fought bravely. I must draw House Llew away toward the Standing Stones—do not let their pride drag you into my shadow."',
    choices: [
      {
        label: '"No way—you just saved our lives! If the Llews corner you, we\'re coming!"',
        brentLine:
          'Brent calls after him earnestly: "Hold on, Sullivan! You didn\'t run when that thing ambushed us—so don\'t expect us to look the other way if Pemberton gangs up on you!"',
        pathReply:
          'Sullivan pauses at the edge of the mist, a faint, startled warmth crossing his pale features before he slips quietly north out of sight. Path rests a hand on Brent\'s shoulder: "He\'s not the monster the warrants painted, Cutlass. Let\'s hurry to the Standing Stones before Pemberton catches him." (+10 HP & +8 WP)',
        replySpeaker: 'Path Dunning',
        replyPortrait: 'path',
        replyTone: 'path',
        bonusHp: 10,
        bonusMp: 8,
      },
      {
        label: '"Thank you, Sullivan. Stay safe—we won\'t let House Llew hunt you down."',
        brentLine:
          'Brent sheaths his blade with quiet determination: "I owe you my life now, Sullivan. Whatever happens at the Standing Stones, I know whose side I\'m on."',
        pathReply:
          'Sullivan offers a solemn nod before vanishing into the northern mist. Path exhales softly: "That settles it, Cutlass—forget the bounty. Let\'s make sure Pemberton doesn\'t corner him alone." (+10 HP & +8 WP)',
        replySpeaker: 'Path Dunning',
        replyPortrait: 'path',
        replyTone: 'path',
        bonusHp: 10,
        bonusMp: 8,
      },
    ],
  },
  standing_stones_threshold: {
    id: 'standing_stones_threshold',
    title: 'Path Dunning • Standing Stones',
    openingSpeaker: 'path',
    openingPortrait: 'path',
    openingText:
      'The ancient Standing Stones rise out of the silver fog ahead, humming with spectral resonance. Path steps close beside Brent, gripping his battle staff with both hands.\n\n' +
      '"Listen, Cutlass—steel clashing right inside the monolith ring! The Llew brothers must have cornered Sullivan among the Standing Stones—hurry, let\'s get up there before Pemberton does something we can\'t undo!"',
    choices: [
      {
        label: '"My Hunter Ward, your Soothing Aura—side by side."',
        brentLine:
          'Brent meets Path\'s gaze with steady confidence: "I\'ll anchor the ward and hold the front. You keep us standing, Path—let\'s see what Pemberton is doing to Sullivan."',
        pathReply:
          'Path smiles brightly, oak staff glowing faintly with calm green light: "Look at you, Cutlass—talking tactics before charging in! With both of us standing firm, House Llew won\'t have it their way tonight." (+8 HP & +6 WP)',
        bonusHp: 8,
        bonusMp: 6,
      },
      {
        label: '"Watch my crimson coat—I\'m not letting them corner him three-on-one."',
        brentLine:
          'Brent flashes a bold grin and steps forward: "Stay ready, Path. Time to crash House Llew\'s little ambush at the Stones!"',
        pathReply:
          'Path lets out a warm laugh and falls into step right at Brent\'s shoulder: "Of course you are, Cutlass. Just don\'t outrun my healing aura, alright? On your mark!" (+6 HP)',
        bonusHp: 6,
      },
    ],
  },
  sullivan_ambush: {
    id: 'sullivan_ambush',
    title: 'Standing Stones • The Llew Ambush',
    openingSpeaker: 'llew',
    openingPortrait: 'llew_trio',
    cutsceneImage: 'assets/backgrounds/cutscene_stones_stand.jpg',
    useSullivanBgm: true,
    openingText:
      'Pemberton\'s expression twists into a cold sneer as he eyes Brent and Path standing between House Llew and the kneeling mystic.\n\n' +
      '"Out of the way, Branwen! You and your hedge-healer have no business meddling in House Llew\'s warrant. Dead or alive, Sullivan\'s bounty belongs to us!"\n\n' +
      'Orion lowers his heavy battleaxe a fraction, glancing uneasily at Sullivan: "Wait, Pem... he had me dead to rights a second ago, and he didn\'t strike."\n\n' +
      'Pemberton snaps sharply: "He\'s a fugitive mystic playing on your pity, Orion! Hawke—flank them! If Branwen wants to stand with a monster, we\'ll cut through all three of them!"',
    choices: [
      {
        label: '"Back off, Pemberton! Three-on-one is over—we\'re standing with Sullivan!"',
        brentLine:
          'Brent holds his silver rapier steady in front of Sullivan: "He risked his life for us on the road and just spared your own brother. If you want Sullivan, Pemberton, you go through me and Path first!"',
        pathReply:
          'Path channels warm emerald light around Sullivan to steady him as he rises to his feet: "You\'re not alone anymore, Sullivan. Hold fast, Cutlass!"\n\n' +
          'Sullivan\'s eyes widen in quiet astonishment as silver resonance gathers around his hands: "You would defy fellow Hunters... for me? Then let me stand beside you, Brent and Path!"',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        triggerBattleKind: 'llew_trio',
      },
      {
        label: '"Listen to Orion, Pemberton—Sullivan chose mercy. Call off the hunt!"',
        brentLine:
          'Brent levels his blade with calm resolve: "Even your own brother saw it! Sullivan could have dropped Orion cold and chose mercy instead. Lower your blades—or face all three of us!"',
        pathReply:
          'Pemberton snarls and raises his twin rapiers: "Enough talk—take them all down!"\n\n' +
          'Sullivan rises evenly beside Brent and Path, dark silver resonance gathering around him: "Thank you, both of you. My resonance is yours—let us drive them back together!"',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        triggerBattleKind: 'llew_trio',
      },
    ],
  },
  sullivan_joined: {
    id: 'sullivan_joined',
    title: 'Sullivan • Ally in the Mist',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    cutsceneImage: 'assets/backgrounds/cutscene_trio_join.jpg',
    useSullivanBgm: true,
    openingText:
      'As the Llew brothers retreat into the fog swearing revenge, quiet returns to the Standing Stones. Sullivan lowers his hands and bows his head slightly to Brent and Path.\n\n' +
      '"In all my years walking the misty borders of Teyrnas, no Hunter has ever lowered his blade for me—and no healer has ever looked past the rumors. People call me a simple memory-eater because they lack the words for what my kind truly are... yet the truth runs far older and deeper than any Road Warden\'s parchment."\n\n' +
      'Path offers a gentle smile: "Folk here frown on my healing magic too, Sullivan. If the road is cold to outsiders, we might as well walk it together. What do you say, Cutlass?"',
    choices: [
      {
        label: '"Welcome to the party, Sullivan—we\'ll uncover the truth together."',
        brentLine:
          'Brent sheaths his rapier and offers Sullivan a firm handshake: "You proved who you are back there when you spared Orion. Walk with us, Sullivan—and whenever you\'re ready to tell us what you really are, we\'ll listen."',
        pathReply:
          'Sullivan clasps Brent\'s hand, a rare, faint smile touching his lips: "Then my resonance travels beside yours, Brent and Path. Until the mist reveals its deeper secrets." (Sullivan has joined the party!)\n\n' +
          'Path adjusts his satchel with a warm nod: "That was a rough scrap, everyone. Why don\'t we head back toward Briarhollow Village to catch our breath and stock up?"\n\n' +
          'Sullivan hesitates, glancing down the western road: "A town? With Road Warden warrants still pinned to tavern boards, walking into Briarhollow seems... unwise."\n\n' +
          'Brent grins reassuringly, resting a hand on his shoulder: "Relax, Sullivan—we\'ll keep your secret. The folk in Briarhollow already know Path and me, and they\'re not the type to turn away a friend of ours."\n\n' +
          'Path glances west along the quiet ridge and smiles: "Even so, Briarhollow is a long walk after a fight like that. There\'s a Warden camping tent just west of the Standing Stones—why don\'t we stop there first, put a pot over a small fire, and simply rest for a bit?"\n\n' +
          'Sullivan lets out a quiet breath, his shoulders easing: "A warm fire away from crowded streets sounds welcome indeed. Let us rest at the camp west of the Stones."',
        replySpeaker: 'Sullivan Joins the Party!',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusHp: 12,
        bonusMp: 10,
      },
      {
        label: '"Stick close—with the Llews still out there, we\'re stronger as three."',
        brentLine:
          'Brent grins, adjusting his crimson hat: "Pemberton won\'t give up easily, and neither do we. A Hunter, a healer, and a wandering mystic—Teyrnas won\'t know what hit it."',
        pathReply:
          'Path laughs warmly while Sullivan gives a quiet, wry nod: "An unlikely fellowship indeed, Brent. Still... for the first time in a long while, I do not feel hunted." (Sullivan has joined the party!)\n\n' +
          'Path checks his herb pouch: "Before we push any farther, let\'s head back toward Briarhollow Village for a hot meal and fresh supplies."\n\n' +
          'Sullivan pauses warily: "Walking into a village while rumors and warrants still linger... are you certain that is wise?"\n\n' +
          'Brent flashes an easy grin: "Don\'t worry, Sullivan—your secret\'s safe with us. The locals in Briarhollow already know Path and me well, and they\'ll treat you right."\n\n' +
          'Path gestures gently down the western highway: "Before we make the trek all the way to town, though, let\'s take a real breather first. That camping tent just west of the Standing Stones is close—we can light a small cooking fire and rest there."\n\n' +
          'Sullivan nods softly: "Gladly. A quiet rest by the fire will do all three of us good."',
        replySpeaker: 'Sullivan Joins the Party!',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusHp: 12,
        bonusMp: 10,
      },
    ],
  },
  highland_camp_rest_talk: {
    id: 'highland_camp_rest_talk',
    title: 'Lanternwood Camp • A Quiet Rest',
    openingSpeaker: 'path',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'A gentle hiss rises from the small cast-iron pot suspended over the crackling twigs as warm amber light settles over the three companions sitting around the fire.\n\n' +
      'Path stretches his shoulders with a soft, contented sigh, resting his wooden staff across his knees: "You know... it feels awfully nice to just sit still for a while. No ghouls lunging out of the brush, no rushing down the cobbles racing after a Hunt..."\n\n' +
      'Brent leans back slightly with a relaxed grin, warming his hands near the little flames: "You can say that again, Path—I didn\'t realize how sore my boots were until we sat down. First time since leaving the Crossroads that we aren\'t chasing some warrant or trying to beat the Llews to a bounty."\n\n' +
      'Sullivan gazes quietly into the embers, a faint, genuine smile softening his pale features: "And for me... it is the first evening in longer than I care to count that I am not running from being hunted. Sitting beside a fire without watching the tree line for steel—it is a strange, welcome kind of peace."',
    choices: [
      {
        label: '"Get used to it, Sullivan—you\'ve got two friends watching your back now."',
        brentLine:
          'Brent chuckles warmly, giving Sullivan a reassuring nod across the small fire: "Well, get comfortable with it. No more racing for a Hunt, and no more running alone in the mist—we\'ve got each other\'s backs now."',
        pathReply:
          'Path smiles brightly as the little pot simmers over the coals, while Sullivan inclines his head in quiet gratitude: "A rare mercy on these roads, Brent. Thank you—both of you."',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
      },
      {
        label: '"Just don\'t let Path burn whatever\'s in that pot."',
        brentLine:
          'Brent grins playfully across the coals: "I\'m all for a peaceful night off the Hunt, Sullivan—just keep one eye on Path\'s stew pot before he invents a new kind of moss tea."',
        pathReply:
          'Path laughs softly, nudging the embers with a twig while Sullivan lets out a quiet, amused breath: "Hey, my meadow broth has kept you standing since the Crossroads, Cutlass! Still... it really is good to catch our breath together."',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'path',
      },
    ],
  },
  reaver_awakening: {
    id: 'reaver_awakening',
    title: 'Sullivan • The Fog-Crowned Sanctum',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    useSullivanBgm: true,
    openingText:
      'As the deep, bone-chilling fog swallows the highland clearing and the strange subterranean rumble fades into a hollow echo, Brent, Path, and Sullivan spring to their feet, eyes scanning the swirling mist.\n\n' +
      'Brent\'s hand flies to his silver rapier hilt: "What on earth was that tremor?! The fog just rolled in out of nowhere!"\n\n' +
      'Sullivan\'s expression darkens with quiet sorrow as he faces southeast toward the hidden ridge: "That rumble came from the Fog-Crowned Sanctum—an ancient sealed crypt southeast of the northern road. The clashing steel at the Stones has stirred the Fog-Crowned Reaver inside its lair..."\n\n' +
      'He pauses, his gloved hand tightening over his cloak as if holding back an unspoken grief: "I owe you both the truth. The creature bound inside that crypt was once an old comrade of mine—Cassian. He succumbed completely to the tormenting curse of Crimson Dusk. Every time that scarlet haze descends, it tears open the curse my kind carry and drives weaker Veiled Remnants toward madness. That is why I truly roam these roads: I am searching for the cause of Crimson Dusk so I can put an end to it."\n\n' +
      'Sullivan looks steadily between Brent and Path: "I do not seek Cassian\'s destruction out of hatred. Bound in that endless torment, defeating the Fog-Crowned Reaver is the only mercy left to release him from his pain. Will you walk into the crypt with me?"',
    choices: [
      {
        label: '"If releasing Cassian is the right thing to do, we stand with you, Sullivan."',
        brentLine:
          'Brent meets Sullivan\'s eyes with quiet resolve: "You don\'t have to carry that grief alone anymore, Sullivan. We\'ll help set Cassian free in that crypt—and we\'ll help you find whatever is causing Crimson Dusk too!"',
        pathReply:
          'Path nods warmly, gripping his oak staff with steady purpose: "Mercy over hatred—that\'s a cause worth walking for. Whenever we\'re ready, we can follow the eastern highland trail southeast of the northern road to the Fog-Crowned Sanctum!"',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
      },
      {
        label: '"We\'ll watch your back in the crypt—show us the trail to the Sanctum."',
        brentLine:
          'Brent glances toward the misty southeastern ridge: "Whatever curse Crimson Dusk laid on Cassian, we\'ll face it together—and then we\'ll track down what\'s causing it. Lead the way whenever you\'re ready, Sullivan."',
        pathReply:
          'Sullivan inclines his head in deep gratitude: "Thank you, my friends. Follow the dirt spur branching southeast off the northern highway past Milepost III. My resonance will unseal the Fog-Crowned Sanctum\'s doorway so we can finally bring Cassian peace."',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
      },
    ],
  },
  morwen_mist_echo: {
    id: 'morwen_mist_echo',
    title: 'Whispering Ridge • A Spectral Apparition',
    openingSpeaker: 'morwen',
    openingPortrait: 'morwen',
    cutsceneImage: 'assets/backgrounds/cutscene_ridge_echo.jpg',
    useSullivanBgm: true,
    openingText:
      'Where the northern ridge path curves through silver fog, a translucent figure hovers just above the wet cobbles—a serene woman clad in gossamer twilight-indigo and silver embroidery, her moonlit hair drifting like mist.\n\n' +
      'Her pale silver eyes flicker with sudden longing as she reaches out a hand toward the mist—then catch Brent\'s crimson Hunter coat, recoiling like a candle flame in a draft: "No... a Hunter\'s crimson. Forgive me—I must not linger while steel walks this ridge."\n\n' +
      'She pauses one fragile heartbeat, her voice echoing like moonlight on rain: "If you are hunting the cloaked wanderer on this road... his name is Sullivan. He is no monster. If you find him before the others do... please tell him Morwen still keeps the lantern lit."',
    choices: [
      {
        label: '"Wait—his name is Sullivan? We aren\'t here to hurt anyone—who are you?"',
        brentLine:
          'Brent lowers his rapier hand in surprise, calling gently into the swirling fog: "Hold on! So the wanderer\'s name is Sullivan? We\'re not with the Llew brothers—please, stay and tell us what\'s going on!"',
        pathReply:
          'The spectral echo softens for a heartbeat before thinning away into shimmering silver mist. Path exhales in awe: "She wasn\'t a hostile wraith at all, Cutlass... and now we finally know the wanderer\'s name—Sullivan. If we ever cross paths with him, we have to tell him Morwen is waiting."',
        replySpeaker: 'Path Dunning',
        replyPortrait: 'path',
        replyTone: 'path',
        bonusMp: 4,
      },
      {
        label: '"Hold on—\'Sullivan\'? Keep your staff ready, Path—what kind of apparition was that?"',
        brentLine:
          'Brent watches the lingering silver wisps fade along the mossy ridge stones: "The Road Warden warrants never even gave the fugitive a name... and she just called him Sullivan, like she\'s been waiting for him a long time."',
        pathReply:
          'Path murmurs quietly, resting his oak staff against his palm: "It felt like a memory cast across miles of fog—like someone trying to watch over him from afar. Remember both names, Cutlass: Sullivan, and Morwen."',
        replySpeaker: 'Path Dunning',
        replyPortrait: 'path',
        replyTone: 'path',
      },
    ],
  },
  morwen_whispering_ridge: {
    id: 'morwen_whispering_ridge',
    title: 'Morwen • Echo of the Veiled Remnant',
    openingSpeaker: 'morwen',
    openingPortrait: 'sullivan_morwen',
    cutsceneImage: 'assets/backgrounds/cutscene_ridge_echo.jpg',
    useSullivanBgm: true,
    openingText:
      'Along the quiet bend of Whispering Ridge, the silver fog parts around a shimmering watercolor apparition—a graceful woman in a flowing twilight-indigo and silver-mist gown, her translucent cloak trailing like starlight over the cobbles.\n\n' +
      'Sullivan stops dead in his tracks, his composure breaking into a breathless whisper: "Morwen... you cast an echo all the way out to the ridge? You know how much strength it costs you to weave across this distance!"\n\n' +
      'Morwen\'s luminous pale eyes soften with aching relief as she drifts closer, her translucent hand hovering inches from Sullivan\'s sleeve: "I felt the Llew brothers\' iron closing in near the Standing Stones, Sullivan. I could not bear to sit in silence while you drew their blades away from me—not after the dawn we lost everyone else."\n\n' +
      'She turns her serene, haunting gaze toward Brent and Path: "Our valley was peaceful once. Elders, weavers, children who only ever gathered the stray warmth of passing memories so we would not fade... until Hunters came with torches and warrants, and left only ash and mist behind. Sullivan carried that grief alone for decades so I could stay hidden. Yet here you stand—a crimson-coated Hunter and a gentle healer—shielding him instead of striking him down."',
    choices: [
      {
        label: '"We know what happened to your people, Morwen. You and Sullivan are safe with us."',
        brentLine:
          'Brent bows his head respectfully, keeping his rapier sheathed at his hip: "No warrant can excuse what was done to your valley, Morwen. Sullivan trusted us with his life—and we\'ll make sure House Llew never finds your sanctuary."',
        pathReply:
          'Morwen\'s luminous eyes glisten like moonlight on rain as silver-indigo warmth washes gently over the party: "Then perhaps the road through Teyrnas is not as cold as I feared. Watch over him for me, Brent and Path—he hides his true Veiled Remnant strength until the last breath, even when he is hurting."\n\n' +
          'Sullivan touches his silver crescent clasp, voice quiet and steady: "Rest now, Morwen. Save your light—I will return when the road is finally clear." (+12 HP & +10 WP to party)',
        replySpeaker: 'Morwen & Sullivan',
        replyPortrait: 'sullivan_morwen',
        replyTone: 'morwen',
        bonusHp: 12,
        bonusMp: 10,
      },
      {
        label: '"Sullivan spoke of you by the campfire—he led the Llews away to protect you."',
        brentLine:
          'Brent glances warmly between the two Veiled Remnants: "He never once thought of himself out here, Morwen—only of keeping you out of Pemberton\'s reach. You mean everything to him."',
        pathReply:
          'A wistful, tender smile touches Morwen\'s lips as drifting wisps of silver memory swirl between her and Sullivan: "Foolish, stubborn wanderer... always carrying the whole night on his shoulders. Thank you, both of you, for walking beside him when the mist grew dark. Take this sliver of sanctuary light to steady your hearts."\n\n' +
          'Sullivan whispers softly as her apparition gently dims into a peaceful shimmer: "Until we meet beyond the fog, my love." (+12 HP & +10 WP to party)',
        replySpeaker: 'Morwen & Sullivan',
        replyPortrait: 'sullivan_morwen',
        replyTone: 'morwen',
        bonusHp: 12,
        bonusMp: 10,
      },
    ],
  },
  tell_sullivan_about_morwen: {
    id: 'tell_sullivan_about_morwen',
    title: 'Brent, Path & Sullivan • A Vision on Whispering Ridge',
    openingSpeaker: 'path',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'As the three companions walk the foggy cobbles together, Path slows his stride and glances carefully toward Sullivan.\n\n' +
      '"Sullivan... now that we\'ve traveled together a while, there\'s something Cutlass and I have been meaning to tell you. Before we ever met you at the Standing Stones, we climbed the Whispering Ridge trail north of Briarhollow—and we saw a pale woman in gossamer indigo and silver mist waiting beside a roadside lantern."\n\n' +
      'Sullivan stops dead in his tracks, the breath catching in his throat his gaze widening in quiet shock: "Wait... on Whispering Ridge? Gossamer indigo, silver embroidery... keeping vigil by a lantern? You saw Morwen?!"',
    choices: [
      {
        label: '"She wasn\'t hostile at all—she looked like she was waiting for someone she loved."',
        brentLine:
          'Brent nods earnestly, hand resting on his rapier hilt: "At first I thought she was a wraith, Sullivan—but she didn\'t raise a hand against us. She just listened to the mist with this quiet ache, like she\'d been waiting years to hear your footsteps."',
        pathReply:
          'Sullivan exhales a quiet, unsteady breath, a tremor of relief and longing softening his guarded poise: "Then her echo still endures along the ridge... all this time I feared the Memory Plague had dimmed her completely. Thank you, Brent—thank you, Path. Once our work at the Standing Stones is done, I swear I will find a way to bring her home." (+8 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusMp: 8,
      },
      {
        label: '"She\'s still up there on Whispering Ridge—we can go back to her together!"',
        brentLine:
          'Brent grins warmly and claps Sullivan\'s shoulder: "You don\'t have to keep running alone anymore, Sullivan. Whatever\'s keeping her tied to that ridge, the three of us will figure it out together!"',
        pathReply:
          'Sullivan lets out a quiet, steady breath, his gaze bright with renewed purpose: "For centuries I walked these roads alone to keep her hidden... I never imagined I would have friends standing beside me when the time came to reach her again." (+10 HP & +6 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 10,
        bonusMp: 6,
      },
    ],
  },
  sullivan_crimson_dusk_confession: {
    id: 'sullivan_crimson_dusk_confession',
    title: 'Sullivan • The Weight of Crimson Dusk',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    useSullivanBgm: true,
    openingText:
      'As the three companions walk a quiet stretch of foggy cobbles, Sullivan slows his pace and glances up at the pale sky with a heavy, distant gaze.\n\n' +
      'Sullivan speaks softly, breaking the silence: "We have fought side by side through enough mist now that I owe you both the truth of why I roam these roads at all. I am not merely fleeing Road Warden warrants."\n\n' +
      'Path slows beside him, listening gently: "You don\'t have to carry it alone anymore, Sullivan. What are you searching for?"\n\n' +
      'Sullivan exhales quietly: "I am hunting the source of Crimson Dusk. Every time that scarlet haze descends, it tears open the curse my kind carry—ripping away our mortal veils, driving weaker Veiled Remnants toward madness, and twisting the mist into something ravenous. Someone—or something—is forcing Crimson Dusk to return more and more often. My true quest is to find what is causing it and put an end to it before it consumes what little remains of my people."',
    choices: [
      {
        label: '"Then your quest is our quest too, Sullivan. We\'ll stop it together."',
        brentLine:
          'Brent rests a steady hand on his rapier hilt, smiling warmly: "A Hunter, a healer, and a Veiled Remnant—sounds like the exact team Teyrnas needs to track down whatever\'s turning the sky red. Count us in, Sullivan!"',
        pathReply:
          'Path nods with quiet determination: "Stopping Crimson Dusk protects both the villages and your kind, Sullivan. Wherever the trail leads, we walk it together."\n\n' +
          'Sullivan looks between Brent and Path, genuine gratitude softening his guarded eyes: "Thank you, Brent... thank you, Path. For the first time in centuries, I believe we might actually succeed." (+12 HP & +10 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusHp: 12,
        bonusMp: 10,
      },
      {
        label: '"Any leads yet on what\'s triggering Crimson Dusk?"',
        brentLine:
          'Brent narrows his eyes toward the misty horizon: "If something is forcing Crimson Dusk to return faster, it has to be leaving a trail—old ruins, crypt seals, or dark resonance. Where do we start looking?"',
        pathReply:
          'Sullivan inclines his head thoughtfully: "The echoes grow sharpest near ancient crypts and forgotten monoliths—places where old wards have begun to fray. Keep your eyes open as we explore Teyrnas; every clue we uncover brings us closer to the root of the scarlet haze." (+12 HP & +10 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 12,
        bonusMp: 10,
      },
    ],
  },
  morwen_curse_quest_hook: {
    id: 'morwen_curse_quest_hook',
    title: 'New Quest Arc • The Binding of Whispering Ridge',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan_morwen',
    cutsceneImage: 'assets/backgrounds/cutscene_morwen_meet.jpg',
    useSullivanBgm: true,
    openingText:
      'With the Fog-Crowned Reaver banished, the swirling violet storm above the Standing Stones parts—yet Sullivan suddenly stiffens, catching a sharp, trembling resonance drifting southwest from Whispering Ridge.\n\n' +
      '"No... wait! When the Reaver\'s crown shattered, its fog lifted just enough for me to feel the truth. Morwen is NOT merely casting a distant echo onto Whispering Ridge—an ancient ghostly curse, a Spectral Tether left behind by the old rift, is binding her spirit to the ridge stones so she cannot walk free!"\n\n' +
      'Path grips his oak staff with quiet determination: "A ghostly binding curse? Then our work isn\'t finished yet, Sullivan. If we break that tether, could Morwen walk beside us in the waking world?"\n\n' +
      'Sullivan looks to Brent and Path with fierce hope: "Yes—if we unravel the curse without shattering her spirit! First, let us return to the Binding Lantern at Whispering Ridge (north of Briarhollow Village) to inspect the spectral tether—then we\'ll search Briarhollow Library for an old unbinding rite."',
    choices: [
      {
        label: '"Count us in! Let\'s inspect the Binding Lantern on Whispering Ridge!"',
        brentLine:
          'Brent flourishes his silver rapier with a bright, resolute grin: "A ghostly curse holding your dearest friend captive? Not on our watch, Sullivan! We\'ll break every seal and bring Morwen into our party!"',
        pathReply:
          'Path smiles warmly: "Quest Started — Freeing Morwen (Step 1 of 3): Visit the Whispering Ridge Lantern north of Briarhollow Village to examine the ghostly binding tether with Sullivan."',
        replySpeaker: 'Path Dunning • Quest Updated',
        replyPortrait: 'trio',
        replyTone: 'path',
      },
      {
        label: '"Lead the way, Sullivan—we\'ll free Morwen together."',
        brentLine:
          'Brent meets Sullivan\'s gaze steadily: "You saved us on the northern road and stood by us against the Reaver. Now it\'s our turn to help save the person you love."',
        pathReply:
          'Sullivan bows his head in quiet gratitude: "Thank you, my friends. Quest Started — Freeing Morwen (Step 1 of 3): Return to Whispering Ridge north of Briarhollow Village to trace the ghostly curse binding Morwen."',
        replySpeaker: 'Sullivan • Quest Updated',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
      },
    ],
  },
};

export const LLEW_CAMPFIRE_CHATS: StoryBeat[] = [
  {
    id: 'llew_campfire_orion_stew',
    title: 'Campfire Talk • Orion\'s Trail Stew',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'Orion kneels beside the crackling cedar embers, stirring a fragrant iron kettle of spiced root-and-herb stew with surprising gentleness for a man who swings a war axe.\n\n' +
      'Orion grins proudly as he ladles out three steaming bowls: "Taste that, Pem! A pinch of wild rosemary, roasted parsnips, and a dash of hearth-pepper—learned the trick watching the estate cooks when we were kids. Even our capital tutors never fed us this well!"',
    choices: [
      {
        label: 'Pemberton: "I suppose it is... unexpectedly edible."',
        brentLine:
          'Pemberton takes one dignified, cautious spoonful—then blinks and quietly takes a second before clearing his throat: "Hmph. Not up to House Llew\'s silver-plate service, naturally... though I will admit the seasoning is remarkably balanced, Orion."',
        pathReply:
          'Hawke bursts out laughing over his own steaming bowl: "Translation: Pem\'s about to ask for seconds when he thinks nobody\'s looking! Keep stirring, Orion—you\'re the only reason we haven\'t starved on hardtack."',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • Campfire Cooking',
        replyTone: 'llew',
        bonusHp: 14,
        bonusMp: 8,
      },
      {
        label: 'Hawke: "Save the biggest bowl for me, Orion!"',
        brentLine:
          'Hawke holds out his wooden bowl with an eager grin: "Pile it high, brother—if we\'re going to track down Pemberton\'s harbor contact and outwit Lord Greaves, I refuse to do it on an empty stomach."',
        pathReply:
          'Orion chuckles warmly and ladles a generous second helping into Hawke\'s bowl before sliding a full portion to Pemberton: "Plenty in the pot for all three of us. Eat up while it\'s hot!"',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • Campfire Cooking',
        replyTone: 'llew',
        bonusHp: 16,
        bonusMp: 6,
      },
    ],
  },
  {
    id: 'llew_campfire_horses_bond',
    title: 'Campfire Talk • Sovereign, Ironwood & Cinder',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'Beyond the warm firelight, Sovereign, Ironwood, and Cinder stand tethered near a patch of sweet clover, ears flicking contentedly as Orion flips sizzling hearth-cakes on a flat stone beside the coals.\n\n' +
      'Orion glances over his shoulder with a fond grin: "Ironwood\'s been pulling double duty all afternoon—and Cinder practically prances every time Hawke whistles. Good thing we brought our own horses instead of relying on hired post-nags."',
    choices: [
      {
        label: 'Pemberton: "House Llew breeds only the finest steeds."',
        brentLine:
          'Pemberton smooths his cuff, looking over at Sovereign with quiet, genuine affection: "Father hand-picked Sovereign\'s bloodline himself. He never flinches in fog or steel—he\'s carried me through worse roads than this."',
        pathReply:
          'Hawke smirks while tossing Cinder an apple core: "And Cinder\'s still faster off the mark than both of yours. Just ask Miss Branwen." Orion laughs: "Careful, Hawke—your ears go red every time you bring her up!"',
        replyPortrait: 'hawke',
        replySpeaker: 'The Llew Brothers • By the Fire',
        replyTone: 'llew',
        bonusHp: 12,
        bonusMp: 10,
      },
      {
        label: 'Hawke: "Cinder could outrun both of yours blindfolded."',
        brentLine:
          'Hawke leans back on his elbows with a cheeky grin: "Sovereign has posture and Ironwood can haul a boulder, sure—but if we ever need to outrun a storm or a pack of beasts, Cinder\'s already half a mile down the road."',
        pathReply:
          'Orion flips another golden hearth-cake onto a plate with a hearty laugh: "Keep talking, little brother—you\'ll be eating burnt crust if you insult Ironwood while I\'m holding the skillet!"',
        replyPortrait: 'orion',
        replySpeaker: 'Orion • Campfire Cook',
        replyTone: 'llew',
        bonusHp: 15,
        bonusMp: 8,
      },
    ],
  },
  {
    id: 'llew_campfire_saving_mother',
    title: 'Campfire Talk • Bringing Mother Home',
    openingPortrait: 'pemberton',
    openingSpeaker: 'brent',
    openingText:
      'The fire settles into a steady amber glow as Orion passes around tin mugs of spiced cider he warmed in the coals. For a long moment, none of the three brothers speak.\n\n' +
      'Pemberton gazes into the flames, his aristocratic poise giving way to quiet resolve: "When Lord Greaves took Mother right out of our own parlor, I felt... powerless. I swore I would never let House Llew stand helpless like that again."',
    choices: [
      {
        label: 'Orion: "You don\'t have to carry it all alone, Pem."',
        brentLine:
          'Orion sets a warm, heavy hand on Pemberton\'s shoulder: "Listen to me, brother. Father isn\'t here, and Mother needs us—but you\'ve got me and Hawke right beside you. We\'re going to track down that artifact, break Greaves\'s wards, and bring her home."',
        pathReply:
          'Hawke nods quietly, his usual banter replaced by steady loyalty: "Orion\'s right. Three blades of House Llew—not one. Now drink Orion\'s cider before it goes cold, Pem." Pemberton manages a rare, genuine smile.',
        replyPortrait: 'hawke',
        replySpeaker: 'Brothers\' Oath • Campfire',
        replyTone: 'llew',
        bonusHp: 16,
        bonusMp: 12,
      },
      {
        label: 'Hawke: "Next time Greaves won\'t catch us off guard."',
        brentLine:
          'Hawke rests a hand on his greatsword hilt, eyes glinting in the firelight: "He only beat us because we walked in blind to old magic. Once we meet your contact in the harbor town and arm ourselves properly, we\'ll settle that score."',
        pathReply:
          'Pemberton inclines his head firmly, raising his tin mug: "To Mother\'s safe return—and to House Llew\'s honor." Orion clinks his mug against theirs: "To Mother!"',
        replyPortrait: 'pemberton',
        replySpeaker: 'Brothers\' Oath • Campfire',
        replyTone: 'llew',
        bonusHp: 14,
        bonusMp: 14,
      },
    ],
  },
  {
    id: 'llew_campfire_vivienne_and_finch',
    title: 'Campfire Talk • Matters of the Heart',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'Orion skewered wild mushrooms and salted pork over the coals, the savory aroma drifting across the camp as Hawke pokes thoughtfully at a stray ember with a twig.\n\n' +
      'Orion glances sideways at Hawke with a knowing grin: "You\'ve been mighty quiet since we left the Branwen house, Hawke. Still thinking about those brass gears—or the inventor who handed you that Flash Bomb?"',
    choices: [
      {
        label: 'Hawke: "I was purely admiring her craftsmanship!"',
        brentLine:
          'Hawke sits up too fast, nearly spilling his plate as his ears flush crimson: "Ahem! Miss Branwen happens to be a remarkably talented tinkerer—and a formidable rider, I might add! There\'s nothing unusual about respecting competence!"',
        pathReply:
          'Even Pemberton lets out a dry, understated chuckle: "Oh, quite. A pity my own matrimonial arrangements with Lady Vivienne Vane are rather less... enthusiastic." Orion hands them both skewers: "Eat up, you two—one problem at a time!"',
        replyPortrait: 'pemberton',
        replySpeaker: 'Pemberton & Orion • Campfire Teasing',
        replyTone: 'llew',
        bonusHp: 12,
        bonusMp: 12,
      },
      {
        label: 'Pemberton: "At least one of us has cheerful prospects."',
        brentLine:
          'Pemberton sighs softly, staring up at the stars: "Say what you will, Hawke—at least when you speak with Miss Branwen, nobody is negotiating timber tariffs and wedding guest lists across a tea tray."',
        pathReply:
          'Orion nudges Pemberton gently with a warm plate of food: "Remember what the Steward told you, Pem. Once we rescue Mother, you tell her the truth. And Hawke—don\'t forget to ask Finch for a rematch on the way back!"',
        replyPortrait: 'orion',
        replySpeaker: 'Orion • Campfire Wisdom',
        replyTone: 'llew',
        bonusHp: 15,
        bonusMp: 10,
      },
    ],
  },
];

/** L Story campfire chats when Pemberton has been taken by Gray (strictly Orion & Hawke). */
export const LLEW_NO_PEM_CAMPFIRE_CHATS: StoryBeat[] = [
  {
    id: 'llew_nopem_campfire_finding_pem',
    title: 'Campfire Talk • Bringing Pem Back',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'The firelight flickers across two wooden bowls instead of three. Orion stirs the simmering kettle in quiet concentration before setting a steaming portion beside Hawke.\n\n' +
      'Orion speaks low, his usual boom gentled by worry: "I keep looking over my shoulder waiting for Pem to tell me my posture\'s sloppy or my stew needs less salt. Seeing Gray take him right out of the Starwell... I\'ve never felt colder in my life, Hawke."',
    choices: [
      {
        label: 'Hawke: "We\'re getting him and Mother back—both of them."',
        brentLine:
          'Hawke grips his mug tightly, his jaw set with fierce determination: "Gray thinks he broke us by grabbing Pem first. He\'s wrong. We\'ve got Harbor Master Owen\'s lead on that cliffside fortress—and we\'re not stopping until both Pem and Mother walk out of there alive."',
        pathReply:
          'Orion lets out a steady breath and bumps his fist against Hawke\'s shoulder: "You\'re right. Pem\'s counting on us not to fold. Eat up, little brother—we\'ll need every ounce of strength we\'ve got when we reach those cliffs."',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • By the Fire',
        replyTone: 'llew',
        bonusHp: 16,
        bonusMp: 12,
      },
      {
        label: 'Orion: "Keep your head sharp—Gray won\'t fight fair."',
        brentLine:
          'Orion rests his hand on the haft of his war axe, eyes fixed on the embers: "Whatever that crimson medallion did to Pem\'s eyes, it wasn\'t him—it was Gray\'s sorcery. When we catch up to them, we stay close and watch each other\'s backs."',
        pathReply:
          'Hawke nods quietly, checking the edge of his greatsword: "Count on it, Orion. Just the two of us for now—so neither of us gets to do anything reckless without the other right behind him."',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • By the Fire',
        replyTone: 'llew',
        bonusHp: 14,
        bonusMp: 14,
      },
    ],
  },
  {
    id: 'llew_nopem_campfire_starwell_echoes',
    title: 'Campfire Talk • Echoes of the Starwell',
    openingPortrait: 'hawke',
    openingSpeaker: 'brent',
    openingText:
      'Wind off the sea-cliffs bends the campfire smoke inland as Hawke pokes thoughtfully at a glowing cedar log with a twig, his brows knitted.\n\n' +
      'Hawke mutters, half to himself: "That obsidian observatory—the Sunken Starwell—Gray left it behind years ago, and he still knew the exact second we touched that medallion. How long has he been watching our family, Orion?"',
    choices: [
      {
        label: 'Orion: "Long enough that it ends on the coast."',
        brentLine:
          'Orion leans forward, elbows on his knees, firelight catching the iron edge of his axe: "However long he\'s been scheming, he\'s run out of shadows to hide behind. Owen says folks spotted him near the cliffs—so that\'s where we take the fight."',
        pathReply:
          'Hawke manages a thin, resolute smirk as he lifts his bowl: "Fair enough. Let\'s finish this stew and get back on the road—Pem\'s probably already annoyed we\'re taking this long to show up."',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • Coastal Watch',
        replyTone: 'llew',
        bonusHp: 15,
        bonusMp: 10,
      },
      {
        label: 'Hawke: "I\'m glad Finch gave us that Ward-Breaker."',
        brentLine:
          'Hawke glances down at his satchel with a quiet exhale: "Without Finch\'s prototype cracking the Southern Pass, we\'d never even have made it down to the coast. If we ever get a quiet afternoon again, I owe her a real thank-you."',
        pathReply:
          'Orion smiles warmly, ladling another spoonful into Hawke\'s bowl: "Once we bring Pem and Mother home, I\'ll ride with you to the Branwen place myself so you can thank her properly. Deal?"',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • Coastal Watch',
        replyTone: 'llew',
        bonusHp: 14,
        bonusMp: 12,
      },
    ],
  },
  {
    id: 'llew_nopem_campfire_brothers_watch',
    title: 'Campfire Talk • Two Blades in the Dark',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'Beyond the firelight, Ironwood and Cinder stand shoulder to shoulder near the road while Orion warms two tin mugs of spiced cider beside the coals.\n\n' +
      'Orion hands a mug to Hawke with a steady look: "You\'ve been carrying twice your weight ever since the Starwell, Hawke—picking locks, scouting roads, keeping your cool when I wanted to smash through every wall in sight. Pem would be proud of you."',
    choices: [
      {
        label: 'Hawke: "Don\'t get sappy on me now, Orion."',
        brentLine:
          'Hawke hides a small smile behind his steaming mug: "Careful—if you start talking like that, I\'ll think you\'re softening up. Besides, someone had to keep you from charging a cliffside fortress bare-handed."',
        pathReply:
          'Orion laughs softly, clinking his tin mug against Hawke\'s: "Hah! Fair point. To finding Pem and Mother—and making it home in one piece."',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • Brothers\' Watch',
        replyTone: 'llew',
        bonusHp: 16,
        bonusMp: 12,
      },
      {
        label: 'Orion: "We\'ll take turns on watch tonight."',
        brentLine:
          'Orion settles back against his pack: "Get an hour of shut-eye while I watch the road, Hawke. We\'ve got a long stretch ahead of us before we reach those sea-cliffs."',
        pathReply:
          'Hawke shakes his head with a loyal grin: "Thirty minutes each, and not a minute more. We\'re in this together, brother."',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • Brothers\' Watch',
        replyTone: 'llew',
        bonusHp: 15,
        bonusMp: 15,
      },
    ],
  },
];

/** M Story campfire chats featuring ALL FOUR united party members (Brent, Path, Orion, Hawke) and nobody else. */
export const MERGED_CAMPFIRE_CHATS: StoryBeat[] = [
  {
    id: 'merged_campfire_four_blades',
    title: 'Campfire Talk • Four Blades Around One Fire',
    openingPortrait: 'brent',
    openingSpeaker: 'brent',
    openingText:
      'Four bedrolls ring the crackling hearth-fire as sea mist drifts past the pines. Brent polishes the silver guard of his rapier while Path steeps Moonleaf tea, Orion sharpens his heavy war axe, and Hawke balances a brass tension wrench across his knuckles.\n\n' +
      'Brent grins across the flames: "Have to admit, if you\'d told me back at Briarhollow Crossroads that I\'d be sharing campfire tea with two Llew brothers, I\'d have asked which mushroom Path put in the stew."',
    choices: [
      {
        label: 'Hawke: "Funny—we were saying the exact same thing about a Branwen."',
        brentLine:
          'Hawke smirks without missing a beat: "A week ago we were racing you down the highway. Now you\'re covering my blind side with a rapier while Orion and Path hold the whole front line together."',
        pathReply:
          'Path chuckles warmly as he passes around four steaming mugs, while Orion raises his cup with a booming grin: "Say what you will about old rivalries—four blades around one fire beats fighting Gray\'s monsters alone any day of the week!"',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • Campfire',
        replyTone: 'llew',
        bonusHp: 18,
        bonusMp: 14,
      },
      {
        label: 'Path: "We actually make a remarkably balanced team."',
        brentLine:
          'Path smiles over the kettle: "Brent\'s speed and wards, Orion\'s iron defense, Hawke\'s sharp eye for every trap and weak seam, and my healing staff keeping everyone standing—it\'s like the four of us were built for this fight."',
        pathReply:
          'Orion nods firmly and Brent taps his hat brim in salute as Hawke grins: "Alright, alright—don\'t let it go to Branwen\'s head, Path, or he\'ll start composing ballads about us before breakfast!"',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • Campfire',
        replyTone: 'llew',
        bonusHp: 16,
        bonusMp: 16,
      },
    ],
  },
  {
    id: 'merged_campfire_kettle_and_herbs',
    title: 'Campfire Talk • Orion & Path\'s Trail Kettle',
    openingPortrait: 'orion',
    openingSpeaker: 'brent',
    openingText:
      'A mouthwatering aroma of wild rosemary, roasted root vegetables, and Moonleaf broth curls upward from the campfire kettle—prepared jointly by Orion and Path, who have spent the last twenty minutes happily trading recipes.\n\n' +
      'Orion ladles out four generous bowls: "Wait till you try this, lads! Path showed me how to steep crushed Moonleaf right into the stock—smells better than any banquet hall in the capital!"',
    choices: [
      {
        label: 'Brent: "Path, you\'ve finally found a worthy co-chef!"',
        brentLine:
          'Brent takes an eager spoonful and his eyes widen: "Whoa—that\'s genuinely incredible! Usually Path has to stop me from burning the oatbread, and now we\'ve got a four-star roadside kitchen!"',
        pathReply:
          'Path laughs softly as Hawke immediately holds his bowl out for seconds: "Careful, Brent—if Orion and Path keep cooking like this, we\'ll never convince anyone we\'re roughing it on the trail."',
        replyPortrait: 'hawke',
        replySpeaker: 'Hawke Llew • Campfire Feast',
        replyTone: 'llew',
        bonusHp: 20,
        bonusMp: 12,
      },
      {
        label: 'Hawke: "Just leave enough in the pot for second helpings!"',
        brentLine:
          'Hawke grins, already halfway through his bowl: "Orion\'s stew was already the only thing keeping me alive on the Southern Road—adding Path\'s herbs is practically unfair."',
        pathReply:
          'Orion beams proudly while Path slides extra toasted oatbread across to Brent and Hawke: "Plenty for all four of us. Eat up while it\'s hot—those stronghold walls won\'t crack themselves."',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • Campfire Feast',
        replyTone: 'llew',
        bonusHp: 18,
        bonusMp: 14,
      },
    ],
  },
  {
    id: 'merged_campfire_cellar_memories',
    title: 'Campfire Talk • From the Cellar to the Coast',
    openingPortrait: 'hawke',
    openingSpeaker: 'brent',
    openingText:
      'The fire crackles low as Hawke leans back against a mossy stone, tossing a spare lockpick in the air and catching it cleanly.\n\n' +
      'Hawke glances at Brent and Path with a wry smile: "You know, looking back at that underground cellar in our estate... if you two hadn\'t trusted us enough to break out together, none of us would be sitting here tonight."',
    choices: [
      {
        label: 'Brent: "Good thing you\'re handy with a lockpick, Hawke."',
        brentLine:
          'Brent chuckles, warming his hands near the coals: "I\'ll give you credit—picking an iron cell door in the dark while keeping your cool takes nerve. And Orion hauling those bars aside didn\'t hurt either."',
        pathReply:
          'Orion rumbles a warm laugh and Path nods gently: "We may have taken different roads south, but I\'m glad they led us back together when it mattered most."',
        replyPortrait: 'path',
        replySpeaker: 'Path Dunning • Campfire',
        replyTone: 'path',
        bonusHp: 16,
        bonusMp: 16,
      },
      {
        label: 'Orion: "And we\'re finishing what we started in that cellar."',
        brentLine:
          'Orion\'s expression steadies with quiet resolve: "Greaves locked us all down there thinking he could separate us and pick us off one by one. Instead, he put the four of us on the exact same side."',
        pathReply:
          'Brent, Path, and Hawke each raise their tin mugs toward the center of the fire—four companions bound by trust, ready to face whatever waits inside the Stronghold.',
        replyPortrait: 'orion',
        replySpeaker: 'Brent, Path, Orion & Hawke • Campfire',
        replyTone: 'llew',
        bonusHp: 18,
        bonusMp: 14,
      },
    ],
  },
  {
    id: 'merged_campfire_after_the_stronghold',
    title: 'Campfire Talk • When the Dust Settles',
    openingPortrait: 'path',
    openingSpeaker: 'path',
    openingText:
      'Starlight filters through the coastal pines as Path wraps a warm linen bandage around a scrape on Orion\'s forearm, while Brent and Hawke sit across the embers sketching rough routes in the dirt.\n\n' +
      'Path asks softly, his voice calm and hopeful: "Once we get inside Gray\'s Stronghold, rescue your family, and put an end to the Memory Plague... what\'s the first thing everyone wants to do when we get home?"',
    choices: [
      {
        label: 'Brent: "A proper feast at the Branwen hearth—everyone invited."',
        brentLine:
          'Brent smiles warmly: "Mom\'s hearth stew, Dad\'s tall stories, Finch showing off her latest clockwork contraption—and Orion and Hawke actually sitting at our table as guests instead of racing past the gate!"',
        pathReply:
          'Hawke\'s ears go faintly pink as Orion lets out a delighted laugh: "Hah! Did you hear that, Hawke? An official invitation to the Branwen table! Better polish your boots!" Path grins as Brent chuckles.',
        replyPortrait: 'orion',
        replySpeaker: 'Orion Llew • By the Fire',
        replyTone: 'llew',
        bonusHp: 18,
        bonusMp: 16,
      },
      {
        label: 'Orion: "Sleep for three straight days—then rebuild."',
        brentLine:
          'Orion stretches his broad shoulders with a grin: "Three days of real sleep in a real bed, a proper supper with Mother, and then helping clear every last specter off the roads of Teyrnas."',
        pathReply:
          'Brent nods with a bright grin while Hawke raises his mug and Path smiles: "Sounds like a promise worth fighting for. Let\'s make sure all four of us see that morning."',
        replyPortrait: 'path',
        replySpeaker: 'Brent, Path, Orion & Hawke • By the Fire',
        replyTone: 'path',
        bonusHp: 16,
        bonusMp: 18,
      },
    ],
  },
];

export const CAMPFIRE_CHATS: StoryBeat[] = [
  {
    id: 'campfire_brent_bragging',
    title: 'Roadside Campfire • Tall Tales & Silver Footwork',
    openingSpeaker: 'brent',
    openingPortrait: 'duo',
    openingText:
      'Sparks leap above the mossy stones as the party recovers full HP and WP. Before the oatbread has even finished warming, Brent springs to his feet with his rapier half-drawn, lunging dramatically at a completely innocent fern.\n\n' +
      '"Did you see that footwork back on the cobbles, Path?! Give me another fortnight on this road and the guild hall will be carving my name above the hearth! Three ghouls? Five phantoms? Honestly, with my noble fencing form and a proper Hunter\'s Ward, I could clear the whole northern highway before supper!"\n\n' +
      'Path doesn\'t even look up from turning the oatbread on the flat stone, a gentle, fond smile tugging at his lips: "Steady there, Cutlass—you\'re going to skewer our firewood. Correct me if I\'m wrong, though... wasn\'t that the same grand fencing form you used at age eleven when you swore you could leap the manor\'s duck pond in one bound and ended up wearing pondweed for a cape?"',
    choices: [
      {
        label: '"That duck pond was wider than it looked—and my rapier form IS getting sharper!"',
        brentLine:
          'Brent puffs out his chest, nearly tripping over his own scabbard before catching himself with a sheepish grin: "Fine, the pond won that round! Still, you have to admit—most minor nobles sit in silk parlors sipping tea while I\'m out here facing real specters!"',
        pathReply:
          'Path chuckles warmly, handing Brent a steaming mug of herbal tea: "I\'ll give you courage, Cutlass—you\'ve got enough for three Hunters, even if common sense sometimes has to jog to catch up. Out here in the mud, staying alive beats looking grand in a tapestry. Now sit down and drink before your bravado catches a chill." (+6 HP to party)',
        bonusHp: 6,
      },
      {
        label: '"Alright, alright... maybe I did almost bite off more than I could chew earlier."',
        brentLine:
          'Brent lets out a rueful laugh, sliding his rapier back into its scabbard and dropping onto the log beside Path: "Okay, maybe I got a little carried away. If your oak staff and healing light hadn\'t been right behind me, that ghoul would\'ve ruined my best crimson coat."',
        pathReply:
          'Path\'s eyes crinkle with gentle warmth as he nudges Brent\'s shoulder: "And that\'s why we make a good pair, Cutlass. You bring the noble spark that leaps first, and this old commoner brings the bandages, the oatbread, and the reminder to check your footing. You\'ll be a fine Hunter yet—one step at a time." (+6 WP to party)',
        bonusMp: 6,
      },
    ],
  },
  {
    id: 'campfire_rookie_wager',
    title: 'Roadside Campfire • Parlor Dreams & Muddy Boots',
    openingSpeaker: 'brent',
    openingPortrait: 'duo',
    openingText:
      'Rain taps gently against the oak leaves while the campfire dries the travelers\' cloaks and restores full HP and WP. Brent leans back on his elbows, grinning ear to ear as he polishes the silver guard of his rapier with his sleeve.\n\n' +
      '"Mark my words, Path—when we march back into town after clearing this road, the bards are going to write ballads about us! \'The Fearless Novice Hunter Who Never Flinched!\' My father\'s steward will drop his silver tray when he hears I went toe-to-toe with fog specters without breaking a sweat!"\n\n' +
      'Path sets the kettle off the coals and pours two cups, chuckling softly: "Without breaking a sweat, Cutlass? You tripped over your own bedroll twice this morning, and I\'m still picking burrs out of your cloak. Folk from the lower lanes know better than to trust a ballad—a real day\'s work is quiet, muddy, and mostly about keeping your boots dry."',
    choices: [
      {
        label: '"Come on, Path—admit you want a verse in the ballad too!"',
        brentLine:
          'Brent nudges Path\'s boot playfully: "Picture it: \'And beside him walked Path Dunning, whose oak staff and oatbread saved the realm!\' Tell me you wouldn\'t grin hearing that at the baker\'s stall."',
        pathReply:
          'Path shakes his head, laughing softly into his mug: "Only if the next verse mentions who had to fish you out of the millstream when we were nine because you challenged a swan to a duel, Cutlass. Keep your feet on the earth, my friend—the road ahead is plenty tall enough without our stories." (+6 WP to party)',
        bonusMp: 6,
      },
      {
        label: '"You\'re right... a warm fire and dry boots beat a bard\'s song any night."',
        brentLine:
          'Brent\'s boastful grin softens into something earnest as he looks across the amber embers: "My tutors at the estate always talked about glory and family honor. You\'re the only one who ever asks whether I\'ve eaten or slept."',
        pathReply:
          'Path smiles warmly and passes Brent a toasted slice of oatbread: "Glory doesn\'t mend a blistered heel, Cutlass—and it definitely doesn\'t cook supper. Save your grand lunges for the monsters, and leave the sensible worrying to me." (+8 HP to party)',
        bonusHp: 8,
      },
    ],
  },
  {
    id: 'campfire_oatbread',
    title: 'Roadside Campfire • Warm Coals',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'A ring of mossy stones crackles to life along the cobbles, pushing back the silver mist. Path warms thick slices of oatbread on a flat river stone while your wounds and weariness fade.\n\n' +
      '"Full HP and WP restored! Smell that, Cutlass? Dry oak smoke, toasted oatbread, and a pinch of wild thyme. Beats soggy trail rations by a mile—though if you try to snatch the crust before it cools, I\'m tapping your knuckles with my staff."',
    choices: [
      {
        label: '"Nobody makes a cold road feel like home like you do, Path."',
        brentLine:
          'Brent stretches his boots toward the embers, smiling warmly: "Half a mile back I was shivering in the rain. Now I could walk to the Standing Stones twice over."',
        pathReply:
          'Path laughs softly and hands Brent the warmer crust: "A steady fire and a steady friend—that\'s all we need. Eat up, Cutlass; the night is still young."',
      },
      {
        label: '"Hear those owls in the oaks? Sounds like the woods are watching."',
        brentLine:
          'Brent tilts his crimson hat back, listening to the distant hoots through the rustling leaves: "Even the owls sound calmer once a fire is lit."',
        pathReply:
          'Path nods, gazing up at the misty boughs: "My grandmother used to say owls only call where the road still remembers kindness. Rest your sword-arm a moment, Cutlass."',
      },
    ],
  },
  {
    id: 'campfire_llew_race',
    title: 'Roadside Campfire • Racing the Llew Brothers',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'Amber firelight dances across the wet cobblestones as the party recovers full health and magic beside the flames. Rain patters softly on the oak leaves overhead.\n\n' +
      'Path stirs the embers thoughtfully: "Cutlass... those Llew brothers are ruthless. Pemberton acts like the whole highway belongs to House Llew, Orion only swings because he\'s fiercely loyal to his brother, and Hawke looks like he\'d rather be anywhere else. They\'re racing us to Sullivan just for glory and coin."',
    choices: [
      {
        label: '"Pemberton can brag all he wants—we\'ll reach Sullivan first."',
        brentLine:
          'Brent polishes the silver guard of his rapier by the firelight: "Fancy twin rapiers don\'t make a good Hunter. We follow the clues, stay sharp, and beat House Llew to the Stones."',
        pathReply:
          'Path smiles gratefully, patting Brent\'s shoulder: "And we\'ll actually look at the truth when we find Sullivan—not just swing first like Pemberton. Rest easy a minute longer, Cutlass."',
      },
      {
        label: '"Let them race ahead—we\'ve got each other\'s backs, Path."',
        brentLine:
          'Brent glances warmly at his friend: "Three brothers who barely agree on where to camp versus the two of us? I like our odds, Path."',
        pathReply:
          'Path chuckles warmly in the firelight: "That\'s the spirit, Cutlass. Come on—finish your tea before we take the road again."',
      },
    ],
  },
  {
    id: 'campfire_sullivan_mystery',
    title: 'Roadside Campfire • What Lies Beneath the Mist',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'Embers drift upward into the cool night air as Brent, Path, and Sullivan recover full health and magic around the crackling stones. Firelight warms Sullivan\'s quiet features—and for a fleeting second, his eyes reflect a pale, ancient luminescence that looks older than any mortal lantern.\n\n' +
      'Path offers Sullivan a warm mug of herbal tea: "You know, Sullivan... folk in Teyrnas keep me at arm\'s length for simple healing magic. I can\'t imagine how lonely it\'s been carrying what you carry."\n\n' +
      'Sullivan gazes quietly into the coals: "Lonely, yes... and amusingly misunderstood. The Wardens write crude warrants as if a Veiled Remnant were some common ghoul. In truth, what my kind are—what we remember, and why we walk between fading echoes—is far older than the kingdoms of Teyrnas."',
    choices: [
      {
        label: '"Whatever you truly are, Sullivan, you chose mercy at the Stones."',
        brentLine:
          'Brent leans back against his pack, meeting Sullivan\'s gaze squarely: "Warrants only print half-truths. I saw you shield Orion when you could have hurt him—that tells me all I need to know."',
        pathReply:
          'Sullivan inclines his head, a genuine warmth softening his gaze: "Rare words from a Hunter, Brent. Perhaps, when the road leads deeper into Teyrnas, I will trust you both with my true nature."',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
      },
      {
        label: '"Older than Teyrnas? You\'re full of secrets, aren\'t you?"',
        brentLine:
          'Brent smiles wryly across the flames: "A wandering mystic with ancient memory echoes—no wonder the Llew brothers couldn\'t figure you out."',
        pathReply:
          'Path chuckles gently while Sullivan offers a faint, enigmatic smile: "Secrets keep a traveler alive, Brent. Still... sharing a fire with a fearless Hunter and a kind-hearted healer is a memory I will gladly keep."',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
      },
    ],
  },
  {
    id: 'campfire_stellmere_name',
    title: 'Roadside Campfire • A Name Beneath the Stars',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'High above the misty oaks, a clear patch of night sky opens to reveal three bright highland stars curving beside a pale crescent moon. Path glances upward as he stirs the ember kettle.\n\n' +
      '"You know, Cutlass, back in Briarhollow\'s archives they say the old northern astronomers—House Stellmere—used to chart those exact winter constellations from their ridge manor. Funny how a whole noble family can become a legend."\n\n' +
      'Across the fire, Sullivan\'s cup freezes halfway to his lips. His composed mask slips into genuine, unguarded astonishment as his gaze lifts to Path.\n\n' +
      '"...Stellmere?" Sullivan repeats softly, almost testing the syllables on his tongue. "Forgive me—you startled me. I have wandered the fog as simply \'Sullivan\' for so many lifetimes that I had nearly forgotten my own family\'s name. Hearing it spoken beside a warm fire... it catches me off guard."',
    choices: [
      {
        label: '"Wait—YOU\'RE a Stellmere?! The star-loving northern house?!"',
        brentLine:
          'Brent blinks in awe, leaning forward across the coals: "Sullivan Stellmere! No wonder you know every constellation over Teyrnas—my father\'s tutors still talk about how House Stellmere kept the northern roads lit for travelers!"',
        pathReply:
          'Sullivan lets out a quiet, deeply moved breath, a rare, gentle smile warming his features: "Long ago, when I was still mortal, yes... My parents believed every star had a lantern-keeper\'s duty. Thank you both—I had thought that name would fade from Teyrnas forever, yet here it is, still remembered with kindness." (+8 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusMp: 8,
      },
      {
        label: '"It\'s a good name, Sullivan. You don\'t have to let it fade away."',
        brentLine:
          'Brent smiles softly, poking a cedar log into bright sparks: "You\'ve been carrying everyone else\'s memories for centuries, Sullivan. Let us help you hold onto yours—Stellmere is a name worth keeping."',
        pathReply:
          'Path nods warmly, pouring Sullivan a fresh splash of herbal tea: "Starlight and open hearths—that sounds just like you, my friend."\n\n' +
          'Sullivan\'s eyes shine softly in the firelight: "...Sullivan Stellmere. Perhaps, walking beside the two of you, it is no longer a name that belongs only to ghosts." (+10 HP & +6 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusHp: 10,
        bonusMp: 6,
      },
    ],
  },
  {
    id: 'campfire_sullivan_sustenance',
    title: 'Roadside Campfire • Beyond Bread & Broth',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'Steam curls from the iron kettle as Path ladles out bowls of warm herb broth and toasted oatbread. Brent is halfway through his first loaf when he notices Sullivan sitting quietly across the embers, his untouched bowl still resting beside his knee.\n\n' +
      'Brent tilts his head, frowning in concern: "Hey, Sullivan—you haven\'t taken a single bite since we left the Standing Stones. Did Path burn the rosemary again, or are you really not hungry?"\n\n' +
      'Path chuckles softly, glancing across the fire: "My rosemary is spotless, Cutlass—though I did wonder myself, Sullivan. You never touch rations on the road."\n\n' +
      'Sullivan offers a faint, candid smile, folding his gloved hands neatly over his knee: "Your cooking smells wonderful, Path, truly—it simply offers me no nourishment anymore. My kind do not eat mortal bread or broth. We are sustained by the memories and emotions of others—the stray warmth of laughter around a hearth, a flash of courage on the road, even a quiet ache of longing."\n\n' +
      'The fire pops softly, and Sullivan\'s expression grows grave: "When taken gently—only the loose shimmer people naturally shed—no one feels a thing. Yet there is a real danger to what we are. If a Veiled Remnant grows desperate, starving, or reckless and consumes too much from a single person, it tears into living memories and vitality alike—leaving the victim hollowed out, confused, and lost in a cold, drifting fog. That is why I keep strict restraint... and why Crimson Dusk terrifies me when it drives weaker Remnants into blind hunger."',
    choices: [
      {
        label: '"You\'ve been holding back all this time just to keep people safe. We trust you, Sullivan."',
        brentLine:
          'Brent sets his bowl down and meets Sullivan\'s gaze squarely, his grin softening into sincere respect: "Anyone can talk about restraint when it\'s easy, Sullivan. Living with a hunger like that for centuries and never crossing the line—that takes real strength. You\'re safe around our campfire."',
        pathReply:
          'Path nods warmly, adding a fresh cedar log to the flames: "Well said, Cutlass. If the warmth of good company and a terrible joke or two from Brent helps keep you steady on the road, you\'re welcome to all the stray cheer we\'ve got."\n\n' +
          'A quiet, genuine warmth softens Sullivan\'s guarded expression: "Then I am in far better company than I ever dared hope for. Thank you, both of you." (+10 HP & +8 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusHp: 10,
        bonusMp: 8,
      },
      {
        label: '"Can you still taste food at all—or is it just like ash?"',
        brentLine:
          'Brent leans forward curiously, resting his chin on his palm: "Wait—even if it doesn\'t keep you going, can you still taste a good hearth-cake or a mug of spiced cider, or does it just feel empty?"',
        pathReply:
          'Sullivan glances at the steaming bowl beside him with a faint, wistful smile: "Only a ghost of the flavor remains—like remembering a song from another room. Yet watching friends share a meal beside a warm fire gives off its own bright comfort, and that is more than enough to sustain me without ever taking too much." (+8 HP & +10 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 8,
        bonusMp: 10,
      },
    ],
  },
  {
    id: 'campfire_sullivan_truth',
    title: 'Roadside Campfire • Embers of Memory & House Llew',
    openingSpeaker: 'sullivan',
    openingPortrait: 'sullivan',
    useSullivanBgm: true,
    openingText:
      'Rain hisses softly against the warm stones while golden embers drift into the misty oaks. As Brent and Path recover their strength, Sullivan rests his chin lightly on his fingers, staring into the firelight.\n\n' +
      '"You asked what I truly am, Brent. My kind are called the Veiled Remnant—ancient twilight wanderers who sustain ourselves on emotional memories, the bright shimmer of courage, longing, or sorrow that mortals shed like lantern light. We never needed to harm a soul; we only ever sipped the fading surface echo so we would not unravel into the fog."\n\n' +
      'For a long moment, only the crackle of the fire fills the silence. Sullivan\'s voice softens with an old, quiet grief: "Long before the Llew brothers ever lifted a blade, my family lived peacefully in a hidden valley—elders, quiet artisans, even innocent children who had never known a day of malice. A band of Hunters found us anyway. We had hurt no one, yet being Veiled Remnant was enough for them. By dawn, no one was spared... only I survived."\n\n' +
      'He looks north through the mist, his gaze steady: "That is why I could not let history repeat itself. Deeper in Teyrnas waits Morwen—another Veiled Remnant, and the one person in this long world I love. House Llew\'s elders built their prestige on hunting every trace of ancient magic for the guild halls. When Pemberton caught wind of our lineage, he swore to claim a Veiled Remnant as his trophy for House Llew\'s name, with Orion following out of fierce loyalty and Hawke trailing behind in bitter silence. I led them onto this foggy road to draw their blades far away from Morwen."',
    choices: [
      {
        label: '"I\'m so sorry, Sullivan... No one should ever suffer that. We\'ll protect Morwen too."',
        brentLine:
          'Brent lowers his cup, his voice quiet and steady: "What those Hunters did to your family was a stain on the cloak I wear, Sullivan. You were never monsters—and House Llew won\'t lay a finger on you or Morwen while Path and I stand beside you."',
        pathReply:
          'Path rests a gentle hand on Sullivan\'s shoulder, his eyes glistening in the firelight: "I\'m so sorry for your family, Sullivan. Folk in Teyrnas are too quick to fear what they don\'t understand. You\'re not walking alone anymore—we\'ll help keep Morwen safe."\n\n' +
          'Sullivan looks up with rare, deep gratitude: "Thank you, Brent... and Path. When this road finally clears, I would be honored for Morwen to meet the only Hunter and healer who chose mercy over fear." (+8 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusMp: 8,
      },
      {
        label: '"A true Hunter guards the innocent—Pemberton\'s pride ends with us."',
        brentLine:
          'Brent rests a hand on his rapier hilt, firelight flashing across his crimson coat: "Those Hunters broke every oath worth keeping when they harmed your family. And Pemberton is chasing pride, not justice. You don\'t have to carry Morwen\'s safety alone anymore, Sullivan."',
        pathReply:
          'Sullivan lets out a quiet, steady breath, a faint smile warming his expression: "For decades I walked these roads remembering that dawn and expecting steel from every crimson coat. Hearing those words from you, Brent—and seeing Path\'s gentleness beside you—feels like a memory worth keeping forever." (+10 HP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 10,
      },
    ],
  },
  {
    id: 'campfire_patron_twist',
    title: 'Roadside Campfire • The Patron & The Memory Plague',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'Path unfolds the crumpled written order to capture Sullivan by the firelight—the silver-waxed missive that slipped out of Pemberton\'s hand at the Standing Stones—and tilts the parchment toward the embers.\n\n' +
      '"Cutlass, Sullivan—look closely at the back of the order Pemberton dropped. Just like Hawke realized from the seal, the Llew brothers weren\'t hired by the Road Wardens at all. This written order came straight from Lady Elenora Llew—their own mother! And right beneath the bounty terms, she wrote a private plea in her own hand: she\'s caught the Memory Plague herself, and she\'s already losing the memory of her late-husband\'s face."\n\n' +
      'Sullivan goes very still beside the amber sparks: "So that is why the order insisted on a live capture... Travelers along this highway are arriving in Teyrnas unable to remember their own loved ones, and the Wardens blamed me. Yet I have no hand in it; I have been searching these roads for whatever is truly causing the Memory Plague..."\n\n' +
      'Path lowers the missive softly: "She didn\'t hire her sons to execute you, Sullivan—it\'s right here in her own words. She was desperate for a Veiled Remnant to RESTORE her stolen memories, and Pemberton was so blind with pride he never even read past the seal!"\n\n' +
      'Sullivan\'s voice drops with solemn resolve: "Whatever is draining memories along this highway, I intend to find its true cause before more families suffer the same hollow sorrow."',
    choices: [
      {
        label: '"You\'re not searching alone, Sullivan—we\'ll uncover the cause together."',
        brentLine:
          'Brent rests a steady hand on his silver rapier: "Whether it\'s House Llew\'s Patron or whatever shadow is behind the Memory Plague, we stand side by side. If we find its cause, maybe we can even help Lady Elenora remember."',
        pathReply:
          'Sullivan inclines his head, starlight glinting in his eyes: "A Hunter willing to heal a rival house\'s sorrow... Teyrnas is luckier than it knows, Brent. Together, we will follow every clue until we uncover what is behind the Memory Plague." (+10 WP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusMp: 10,
      },
      {
        label: '"No wonder Hawke looked pale when he recognized his mother\'s seal!"',
        brentLine:
          'Brent shakes his head in amazement: "Pemberton was marching around bragging about guild honor while his own mother was secretly hoping a Veiled Remnant could save her memories."',
        pathReply:
          'Path nods gently: "People fear magic until the night they desperately need it, Cutlass. Let\'s gather herbs, cook a hearty meal, and keep searching for the truth behind the Memory Plague!" (+12 HP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'path',
        bonusHp: 12,
      },
    ],
  },
  {
    id: 'campfire_crimson_coat',
    title: 'Roadside Campfire • Coat, Hat & Satchel',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'Sparks pop merrily above the river stones as the night chill recedes. Path pulls a spool of crimson thread from his seemingly bottomless satchel and gestures at a small bramble tear near Brent\'s cuff.\n\n' +
      '"Honestly, Cutlass, you march through waist-high briars in a bright red coat like you\'re daring every ghoul in Teyrnas to spot you from two hills away. Hand me your sleeve—and no, I\'m not letting you stitch it yourself again. Last time you sewed your pocket shut."',
    choices: [
      {
        label: '"Hey, a Hunter has to make an entrance—even for specters."',
        brentLine:
          'Brent grins, holding out his cuff while tipping his wide-brimmed hat: "If the mist is going to look gloomy all evening, somebody has to bring a little color to the road. Besides, you\'re the one hauling half a bakery in that satchel."',
        pathReply:
          'Path chuckles, neatly knotting the crimson thread: "Oatbread, dried moonleaf, spare bandages, and sewing thread have saved us more times than that fancy flourish of yours, Cutlass. There—good as new."',
      },
      {
        label: '"Wait—do you seriously carry thread matched to my coat?"',
        brentLine:
          'Brent blinks in genuine surprise as he watches Path\'s deft stitches: "You bought crimson thread before we even left the crossroads, didn\'t you?"',
        pathReply:
          'Path smiles sheepishly without looking up from his work: "I know how you charge headfirst into brambles, Cutlass. Somebody has to keep Teyrnas\'s most reckless Hunter looking presentable." (+6 HP to party)',
        bonusHp: 6,
      },
    ],
  },
  {
    id: 'campfire_healing_hands',
    title: 'Roadside Campfire • Quiet Emerald Light',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'The fire settles into a low, golden bed of coals while mist curls softly around the oak trunks. Path holds his palms toward the warmth, a faint emerald shimmer flickering across his knuckles before he curls his fingers shut.\n\n' +
      '"Sometimes I still catch myself hiding my hands when a merchant cart rolls past, Cutlass. Back home, the first time I mended a neighbor\'s sprained ankle, they thanked me—then crossed the street every morning after. Folks act like healing magic is a cracked lantern that might burn the whole village down."',
    choices: [
      {
        label: '"Your magic is the warmest thing on this whole road, Path."',
        brentLine:
          'Brent pokes the embers with a twig, his tone quiet and certain: "Let them cross the street if they\'re blind. You\'ve stitched me back together after ghoul claws and phantom chills without ever asking for a single coin. That\'s not something to hide."',
        pathReply:
          'Path exhales slowly, the tension leaving his shoulders as a warm smile returns: "You always know how to cut right through the fog, Cutlass. As long as you\'re out in front taking hits, I\'ll keep this light shining right behind you." (+6 WP to party)',
        bonusMp: 6,
      },
      {
        label: '"Is that why you came out on the highway with a novice Hunter?"',
        brentLine:
          'Brent glances across the coals with a wry, fond smile: "You could have stayed in a quiet herb-shop instead of chasing warrants through the rain with me."',
        pathReply:
          'Path laughs softly, leaning back against his oak battle staff: "And leave you to live on raw turnips and stubbornness? Not a chance, Cutlass. Out here on the road, my hands actually feel like they belong."',
      },
    ],
  },
  {
    id: 'campfire_memory_plague_whispers',
    title: 'Roadside Campfire • Whispers of the Memory Plague',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'A cool breeze sweeps across the cobblestones, bending the campfire flames toward the northern hills. Path sets a kettle of water beside the stones and lowers his voice.\n\n' +
      '"Cutlass, I can\'t stop thinking about the travelers we heard of at the crossroads—folk walking off this highway unable to recall their own siblings\' names. The Wardens blame the Memory Plague on Sullivan, yet the Llew brothers\' mysterious Patron in the capital paid a small fortune to take him alive. Why would anyone pay extra to keep a monster breathing?"',
    choices: [
      {
        label: '"Whoever hired House Llew wants something only Sullivan can do."',
        brentLine:
          'Brent taps the silver pommel of his rapier thoughtfully: "You don\'t pay triple bounty for a live capture unless your quarry holds a cure—or a secret. Pemberton is too proud to ask questions, which means it\'s up to us to find out."',
        pathReply:
          'Path nods slowly, stirring crushed moonleaf into the steaming kettle: "That\'s my Hunter—thinking past the bounty poster. Whoever the Patron is, we\'ll get to the bottom of this Memory Plague before anyone else loses who they love."',
      },
      {
        label: '"Imagine forgetting the people who matter most... It gives me chills."',
        brentLine:
          'Brent stares into the dancing sparks, suddenly quiet: "Swords and wards can stop a ghoul, Path, but something that steals a person\'s memories? That\'s a crueler kind of shadow."',
        pathReply:
          'Path slides a steaming mug into Brent\'s hands with a reassuring nod: "Then we\'ll remember twice as fiercely, Cutlass—and we\'ll track the truth straight to the Standing Stones." (+5 WP to party)',
        bonusMp: 5,
      },
    ],
  },
  {
    id: 'campfire_starlight_watch',
    title: 'Roadside Campfire • First Watch & Sparring Tales',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'High above the misty canopy, a break in the clouds lets a handful of silver stars shine down on the road. Path leans his oak battle staff against a stone and stifles a yawn.\n\n' +
      '"Remember our very first sparring drill behind the guild yard, Cutlass? You swore a rapier was too fast for an oak staff to ever parry—and then you tripped over a rain barrel trying a double lunge."',
    choices: [
      {
        label: '"That rain barrel moved, Path, and you know it!"',
        brentLine:
          'Brent laughs aloud, nearly spilling his tea: "The cobblestones were slick and you poked my boot when I wasn\'t looking! Next time we hit dry ground, I\'m demanding a proper rematch."',
        pathReply:
          'Path grins from ear to ear: "Anytime you like, Cutlass—though I\'ll keep Gentle Mend ready for your bruised pride. Get some rest; I\'ve got first watch." (+8 HP to party)',
        bonusHp: 8,
      },
      {
        label: '"We\'ve come a long way since that muddy yard, haven\'t we?"',
        brentLine:
          'Brent looks up at the clearing stars, resting a hand on his ward-etched scabbard: "Back then I could barely hold a Hunter Ward for ten seconds. Now we\'re holding the whole foggy road."',
        pathReply:
          'Path\'s expression softens with quiet pride: "You\'ve grown into a fine Hunter, Cutlass. Still a little reckless, mind you—but there\'s nobody else I\'d rather share a watch with."',
      },
    ],
  },
  {
    id: 'campfire_childhood_branwen',
    title: 'Roadside Campfire • Young Lord Branwen & The Orchard Wall',
    openingSpeaker: 'path',
    openingPortrait: 'duo',
    openingText:
      'Path tosses a dry twig onto the glowing coals and chuckles to himself, watching Brent carefully brush road-dust off the silver embroidery of his crimson coat.\n\n' +
      '"You know, Cutlass, every time you straighten your cuffs like that, I still see the nine-year-old heir of House Branwen climbing over his own family\'s orchard wall in muddy boots just to trade apple tarts with the miller\'s boy. Your steward nearly fainted when he caught you sharing my patched cloak in the rain."',
    choices: [
      {
        label: '"Being a minor noble never beat sneaking out to the creek with you, Path."',
        brentLine:
          'Brent grins warmly across the firelight: "My family\'s parlor had silver teacups and three-hour lectures on heraldry. You had wooden practice swords and blackberry pies—easy choice, if you ask me."',
        pathReply:
          'Path laughs aloud, shaking his head fondly: "Funny how some folk still bow to the Branwen name and look right past a commoner like me—yet you never once treated me like anything less than a brother, Cutlass. Here, have the last honey-cake." (+8 HP to party)',
        bonusHp: 8,
      },
      {
        label: '"Careful, Path—keep teasing House Branwen and I\'ll pull rank on campfire duty."',
        brentLine:
          'Brent puts on his most exaggerated aristocratic posture, tipping his wide-brimmed hat: "As a scion of the minor House of Branwen, I formally decree that you are on kettle-scrubbing duty tonight."',
        pathReply:
          'Path bursts out laughing and taps Brent\'s boot with his oak staff: "Oh, pardon me, Your Lordship! Only if Your Lordship remembers who taught you how to tie a proper camp knot when we were ten. Same old Cutlass." (+6 WP to party)',
        bonusMp: 6,
      },
    ],
  },
  {
    id: 'campfire_trio_oatbread',
    title: 'Roadside Campfire • Toasted Oatbread & Twilight Tea',
    openingSpeaker: 'path',
    openingPortrait: 'trio',
    openingText:
      'Golden firelight wraps the clearing in warmth as Path balances three tin mugs around the coals and slides a toasted slice of oatbread onto a clean linen square for Sullivan.\n\n' +
      '"Go on, Sullivan—try it while it\'s still crisp! I know you Veiled Remnant sustain yourselves on emotional echoes, but you can\'t travel with me and Cutlass without sharing supper by the fire."',
    choices: [
      {
        label: '"Careful, Sullivan—refuse Path\'s oatbread and he lectures for an hour."',
        brentLine:
          'Brent chuckles from across the flames, already halfway through his own slice: "Trust me on this one, Sullivan. Eat the bread and compliment the moonleaf tea—it\'s the only way to survive a march with Path."',
        pathReply:
          'Sullivan takes a tentative bite, blinking in quiet surprise before a rare, genuine smile touches his lips: "Warm... and faintly sweet of honey and hearth-smoke. I had forgotten how comforting simple mortal fare can be. Thank you, Path—and do not listen to Brent; I would gladly take a second slice." (+8 HP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 8,
      },
      {
        label: '"Does sharing a meal leave a good memory-echo, Sullivan?"',
        brentLine:
          'Brent leans forward with genuine curiosity: "If your kind feel the warmth people leave behind, Path\'s campfire cooking must glow like a lighthouse."',
        pathReply:
          'Sullivan holds his mug between pale fingers, smiling warmly: "More than you know, Brent. After decades of cold mist and wary stares, the quiet laughter around this fire is brighter than any starlight."',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
      },
    ],
  },
  {
    id: 'campfire_trio_magic_kinship',
    title: 'Roadside Campfire • Carrying Magic in Teyrnas',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'The rain slows to a gentle patter on the leaves overhead. Across the embers, Sullivan watches Path mend a scraped knuckle on Brent\'s hand with a soft pulse of emerald light.\n\n' +
      'Sullivan speaks quietly across the hearth: "It still astonishes me, Path—how gently you wield your gift even in a land that whispers against every spark of magic. And how easily Brent trusts it."',
    choices: [
      {
        label: '"Magic isn\'t good or evil—it\'s the person holding it that counts."',
        brentLine:
          'Brent flexes his freshly mended hand and looks from Path to Sullivan: "A Hunter who swings at everything unfamiliar isn\'t protecting Teyrnas—he\'s just feeding fear. Path uses his light to heal, and you use your echoes to shield us. That\'s good enough for me."',
        pathReply:
          'Path smiles warmly while Sullivan bows his head in quiet respect: "If the guild halls of Teyrnas had more Hunters with your heart, Brent, neither healers nor Veiled Remnant would ever have to walk in shadows." (+8 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusMp: 8,
      },
      {
        label: '"Path taught me that the bravest thing you can do is stay kind."',
        brentLine:
          'Brent grins warmly at his friend: "Half the villages along this road gave Path cold stares, and he still patched up every sprained wrist and blistered heel he met."',
        pathReply:
          'Path rubs the back of his neck, blushing slightly in the firelight: "Oh, hush, Cutlass... Though it is nice having another magic-user around the fire who understands, Sullivan. Makes the road feel a lot less lonely."',
        replySpeaker: 'Path Dunning',
        replyPortrait: 'path',
        replyTone: 'path',
      },
    ],
  },
  {
    id: 'campfire_trio_after_the_mist',
    title: 'Roadside Campfire • When the Fog Finally Clears',
    openingSpeaker: 'sullivan',
    openingPortrait: 'trio',
    useSullivanBgm: true,
    openingText:
      'Embers spiral lazily into the twilight sky as the party rests beside the stones. Sullivan traces a faint silver rune in the air with one fingertip, watching it dissolve into harmless starlight.\n\n' +
      '"Once we uncover what is causing the Memory Plague along this road... I keep wondering what will become of House Llew. Lady Elenora sought me out of a mother\'s grief, desperate to remember the husband she lost. Even Pemberton\'s pride was sharpened by watching his mother fade."',
    choices: [
      {
        label: '"If we can help Lady Elenora remember, maybe House Llew will finally see the truth."',
        brentLine:
          'Brent rests his chin on his knuckles, staring thoughtfully into the coals: "Pemberton is insufferable, sure, and Orion swings first—but nobody deserves to lose the memories of the people they love. If ending the plague heals her too, that\'s a victory worth earning."',
        pathReply:
          'Path nods softly and Sullivan\'s gaze brightens with quiet hope: "A fierce Hunter with a healer\'s mercy... Morwen will be very glad to hear of you both, Brent. And when the fog clears, perhaps Teyrnas can begin to mend as well." (+10 WP to party)',
        replySpeaker: 'Path & Sullivan',
        replyPortrait: 'trio',
        replyTone: 'sullivan',
        bonusMp: 10,
      },
      {
        label: '"First we find the cause of the Memory Plague—then you and Morwen deserve some real peace."',
        brentLine:
          'Brent offers Sullivan a steady, encouraging nod: "You\'ve spent long enough running from warrants and drawing blades away from Whispering Ridge. When this road is clear, you two shouldn\'t have to hide anymore."',
        pathReply:
          'Sullivan lets out a long, peaceful breath, a faint smile warming his pale features: "Peace beside Morwen, with friends welcome at our lantern whenever the road brings them north... That is a future I scarcely dared imagine before meeting you and Path, Brent." (+10 HP to party)',
        replySpeaker: 'Sullivan',
        replyPortrait: 'sullivan',
        replyTone: 'sullivan',
        bonusHp: 10,
      },
    ],
  },
  {
    id: 'campfire_morwen_handkerchief_warmth',
    title: 'Roadside Campfire • A Voice in the Silver Thread',
    openingSpeaker: 'morwen',
    openingPortrait: 'morwen',
    useSullivanBgm: true,
    openingText:
      'As the campfire settles into a soft golden glow, a faint silver shimmer ripples beside Sullivan\'s cloak. Morwen\'s gentle voice drifts into the quiet clearing like wind-chimes.\n\n' +
      '"The firelight feels almost warm from inside the cloth, Sullivan... and it is good to hear laughter around you again. Brent, Path—thank you both for walking beside him when the road grew dark."',
    choices: [
      {
        label: '"Any friend of Sullivan\'s has a seat by our fire, Morwen."',
        brentLine:
          'Brent smiles warmly toward the faint silver glow beside Sullivan\'s lapel: "It\'s good having you along, Morwen—even if it\'s from inside a handkerchief. Just speak up whenever the trail gets quiet."',
        pathReply:
          'Morwen\'s laughter chimes softly through the embers while Sullivan bows his head with a quiet, fond smile: "Careful, Brent—keep offering such kindness and I may start giving advice on your swordsmanship too." (+8 Max WP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusMp: 8,
      },
      {
        label: '"Path\'s camp stew is even better when everyone shares it—we\'ll get you back to a real bowl soon."',
        brentLine:
          'Brent grins, nudging Path\'s kettle with a wooden spoon: "Once we cure the Hollowing, Path owes you a full bowl of Briarhollow stew, Morwen—no excuses!"',
        pathReply:
          'Path beams warmly as Morwen\'s starlight brightens gently against Sullivan\'s cloak: "That is a promise I intend to hold you both to, Path and Brent. Rest well tonight, all three of you." (+10 HP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusHp: 10,
      },
    ],
  },
  {
    id: 'campfire_morwen_hollowing_memories',
    title: 'Roadside Campfire • Younger Days in Love',
    openingSpeaker: 'morwen',
    openingPortrait: 'morwen',
    useSullivanBgm: true,
    openingText:
      'Beneath a clear canopy of stars, Sullivan leans back against a mossy log as a soft silver mist curls upward beside the campfire, carrying Morwen\'s voice with warm, nostalgic fondness.\n\n' +
      '"Do you remember our younger days before the Hollowing, Sullivan—when you were courting me along the orchard wall? You brought me bruised highland pears wrapped in silver ribbon and tried so hard to sound dignified while blushing to your ears. Those were the happiest evenings of my life."',
    choices: [
      {
        label: '"Wait—Sullivan courted Morwen with highland pears and silver ribbon?! We need every detail!"',
        brentLine:
          'Brent grins in delighted surprise while Sullivan clears his throat, a rare flush touching his pale cheeks: "Hold on—our brooding mystic used to sneak orchard pears to court Morwen?!"',
        pathReply:
          'Morwen\'s laughter chimes softly through the embers with tender affection: "He truly did, Brent—and he still looks just as flustered when teased. Hold onto that warmth, Sullivan; the Hollowing can never steal the love we shared." (+8 WP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusMp: 8,
      },
      {
        label: '"We\'ll bring those happy evenings back for both of you—and for Sullivan\'s family too."',
        brentLine:
          'Brent\'s expression softens into quiet determination as Path smiles warmly beside him: "Once we cure the Hollowing, you two are getting every quiet evening under the stars back."',
        pathReply:
          'Sullivan offers a quiet, heartfelt nod as Morwen\'s starlight glows steady and bright: "With Brent and Path walking beside us, I truly believe our happiest days are not only behind us." (+10 HP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusHp: 10,
      },
    ],
  },
  {
    id: 'campfire_morwen_starlight_watch',
    title: 'Roadside Campfire • Watching Over Sullivan',
    openingSpeaker: 'morwen',
    openingPortrait: 'morwen',
    useSullivanBgm: true,
    openingText:
      'Crackling pine sparks drift skyward as Morwen\'s luminous whisper drifts softly through the camp clearing.\n\n' +
      '"Sullivan, you still step into harm\'s way without guarding your own flank. Even hollowed as I am, I have enough starlight left to step between you and a fatal blow when the dark presses close—so please, let Brent and Path share the burden too."',
    choices: [
      {
        label: '"Hear that, Sullivan? Even Morwen says not to play the lone hero!"',
        brentLine:
          'Brent points a mock-stern finger at Sullivan across the fire: "She\'s right—if you drop your guard, Path and I are right here to back you up!"',
        pathReply:
          'Morwen\'s shimmer pulses softly in quiet approval as Sullivan inclines his head: "Good. Watch over him for me, Brent and Path—and if a lethal strike ever slips through, I will still be right there to shield him." (+8 WP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusMp: 8,
      },
      {
        label: '"Thank you for watching his back, Morwen—we\'ll keep him standing."',
        brentLine:
          'Path smiles warmly and Brent nods steadily: "Between Path\'s wards, my rapier, and your starlight, Morwen, Sullivan is in the safest company in Teyrnas."',
        pathReply:
          'A gentle chime of silver light ripples around the campfire, easing the party\'s fatigue: "Then I can rest easy inside the cloth, knowing he is never alone again." (+12 HP to party)',
        replySpeaker: 'Morwen',
        replyPortrait: 'morwen',
        replyTone: 'morwen',
        bonusHp: 12,
      },
    ],
  },
  {
    id: 'campfire_nick_fatespun_deck',
    title: 'Campfire • Shuffling the Fatespun Deck',
    openingSpeaker: 'nick',
    openingPortrait: 'nick',
    openingText:
      'Firelight dances across Nick\'s sleeves as he rifles a worn deck of hand-inked Fatespun Cards between his weathered fingers. Brent leans forward over his knees, eyeing the shimmering gold edges, while Path tends the simmering kettle.\n\n' +
      'Nick chuckles warmly: "Go on, Cutlass—you\'ve been staring at my deck since dusk. Want to hear why a Fortune Keeper never peeks at the top card before dawn?"',
    choices: [
      {
        label: '"Wait—can\'t you just rig the draw so Fortune always favors us?"',
        brentLine:
          'Brent grins mischievously: "Come on, Nick! You\'re a Fortune Keeper—couldn\'t you stack a few lucky cards on top for the road ahead?"',
        pathReply:
          'Nick taps the deck with a knowing smile: "Heh—that\'s the first lesson every keeper learns, lad. A Fortune Keeper doesn\'t determine what Fortune weaves; she deals good and bad alike. Our job is simply to meet whichever card turns face-up with steady hands." Path nods warmly as the embers crackle. (+10 WP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusMp: 10,
      },
      {
        label: '"I\'d rather earn our luck the honest way—just keep the kettle warm!"',
        brentLine:
          'Brent laughs and claps Path\'s shoulder: "Keep your mysteries, Nick—between Path\'s stew, my rapier, and your scythe, we\'ll handle whatever turns up!"',
        pathReply:
          'Nick laughs heartily, tucking the Fatespun deck back into his indigo robe: "Spoken like a true Branwen! Now pass me a mug of Path\'s broth before it cools—best camp cook on either side of the hills." (+16 HP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusHp: 16,
      },
    ],
  },
  {
    id: 'campfire_nick_old_company',
    title: 'Campfire • Four Mugs & Old Roads',
    openingSpeaker: 'nick',
    openingPortrait: 'nick',
    openingText:
      'Nick gazes quietly into the rising sparks, his war scythe resting neatly across a fallen cedar log. Path hands him a tin cup of steaming moonleaf tea.\n\n' +
      '"You two remind me more of my old company than you know," Nick murmurs softly. "Same stubborn courage, same loud teasing around a fire. Only difference is—this time, I intend to see every single one of us walk home whole."',
    choices: [
      {
        label: '"Tell us what your old friends were like, Nick."',
        brentLine:
          'Path sets down his ladle gently: "We\'d be honored to hear about them, Nick—if you feel like sharing."',
        pathReply:
          'Nick smiles with quiet warmth: "Loud, fearless, and terrible at keeping boots dry. Even Gray was the first to share his cloak in a storm, back before the dark twisted him. Remembering who he used to be is why we\'re out on this road." (+12 WP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusMp: 12,
      },
      {
        label: '"We\'re bringing Sullivan back, and we\'ve got your back too."',
        brentLine:
          'Brent lifts his mug in a steady salute: "You\'re not walking alone anymore, Nick. We\'re a party now—every last mile."',
        pathReply:
          'Nick raises his tin cup to clink against Brent\'s and Path\'s, his shoulders visibly lighter: "Heh... well said, lads. To the road ahead, and to bringing our quiet star-watcher home." (+18 HP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusHp: 18,
      },
    ],
  },
  {
    id: 'campfire_nick_barley_oats',
    title: 'Campfire • Barley\'s Midnight Snack',
    openingSpeaker: 'path',
    openingPortrait: 'path',
    openingText:
      'Just beyond the ring of firelight, Barley snorts contentedly and nudges Nick\'s saddlebag until a crisp apple rolls out into the grass. Brent bursts out laughing.\n\n' +
      'Path smiles, shaking his head: "That horse has better manners—and better timing—than half the tavern regulars in Briarhollow, Nick."',
    choices: [
      {
        label: '"How long have you and Barley been traveling together?"',
        brentLine:
          'Brent tosses Barley a second apple core: "Seriously, Nick—that cob acts like he understands every word you say!"',
        pathReply:
          'Nick pats Barley\'s broad neck fondly: "Long enough that he knows which roads hide bog-mud and which inns skimp on oats. A good mount is worth ten pouches of silver on a long march—treat yours kindly, lads." (+15 HP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusHp: 15,
      },
      {
        label: '"Just make sure he doesn\'t raid Path\'s herb satchel!"',
        brentLine:
          'Brent grins: "One nibble of Path\'s moonleaf bundle and Barley will start glowing in the dark!"',
        pathReply:
          'Path laughs softly and buckles his satchel tighter while Nick chuckles: "No promises, Cutlass—Barley\'s got a sharp nose for anything sweet. Better keep the briarberries high!" (+10 WP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusMp: 10,
      },
    ],
  },
  {
    id: 'campfire_nick_bringing_sullivan_home',
    title: 'Campfire • Keeping Watch for Dawn',
    openingSpeaker: 'brent',
    openingPortrait: 'brent',
    openingText:
      'Brent wipes down his rapier by the embers while Nick sketches a faint constellation in the dirt with the butt of his war scythe.\n\n' +
      'Brent glances up: "You know, Nick, when we first met you by the wagon, I thought you were just an eccentric old peddler with a fondness for bad jokes. Never guessed you were a legend in disguise."',
    choices: [
      {
        label: '"Your peddler act was honestly pretty convincing."',
        brentLine:
          'Brent grins: "That giant hat and wool scarf fooled both of us—and half the shire!"',
        pathReply:
          'Nick lets out his familiar, mischievous chuckle: "Heh-heh! Never underestimate a tall hat and a good kettle, Cutlass. Folk tell a humble peddler ten times more truth than they ever tell a famed mage." (+14 HP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusHp: 14,
      },
      {
        label: '"Whatever waits down the road, we\'re glad you\'re with us."',
        brentLine:
          'Path nods sincerely across the fire: "Truly, Nick. Knowing you\'re watching our flank makes even the dark roads feel steadier."',
        pathReply:
          'Nick inclines his head warmly, his astral runes glowing softly in the dusk: "And walking beside two bright young hearts keeps an old hero\'s lantern burning. Get some rest, friends—tomorrow we push onward." (+12 WP to party)',
        replySpeaker: 'Nick',
        replyPortrait: 'nick',
        replyTone: 'sullivan',
        bonusMp: 12,
      },
    ],
  },
];

export const INITIAL_QUEST: QuestProgress = {
  accepted: true,
  ghoulsSlain: 0,
  ghoulsTarget: 2,
  phantomsSlain: 0,
  phantomsTarget: 2,
  completed: false,
  firstQuestTurnedIn: false,
  reaverSlain: false,
  hawkeDefeated: false,
  orionDefeated: false,
  pembertonDefeated: false,
  llewAmbushCleared: false,
  sullivanJoined: false,
  metMorwenBeforeSullivan: false,
  morwenCurseQuestStage: 0,
  manorUnlocked: false,
  easternGateUnlocked: false,
  morwenUnlocked: false,
  campRestCompleted: false,
};

export const ENEMY_TEMPLATES: Record<EnemyKind, EnemyTemplate> = {
  ghoul: {
    kind: 'ghoul',
    name: 'Restless Ghoul',
    subtitle: 'Lv. 1 Specter',
    maxHp: 62,
    atk: 13,
    def: 3,
    xpReward: 28,
    coinReward: 14,
    attackName: 'Rending Claws',
    specialName: 'Grave Lunging Swipe',
    spriteKey: 'ghoul',
  },
  phantom: {
    kind: 'phantom',
    name: 'Wandering Phantom',
    subtitle: 'Lv. 2 Wraith',
    maxHp: 78,
    atk: 16,
    def: 4,
    xpReward: 38,
    coinReward: 20,
    attackName: 'Lantern Chill',
    specialName: 'Mistbound Wail',
    spriteKey: 'phantom',
  },
  reaver: {
    kind: 'reaver',
    name: 'Fog-Crowned Reaver',
    subtitle: 'Road Warden Bane • Boss',
    maxHp: 215,
    atk: 24,
    def: 8,
    xpReward: 115,
    coinReward: 75,
    attackName: 'Spectral Scythe',
    specialName: 'Hollow Tempest',
    spriteKey: 'reaver_boss',
    isBoss: true,
  },
  mist_sovereign: {
    kind: 'mist_sovereign',
    name: 'The Hollow Sovereign',
    subtitle: 'Rogue Veiled Remnant • Boss',
    maxHp: 185,
    atk: 20,
    def: 7,
    xpReward: 135,
    coinReward: 95,
    attackName: 'Ravenous Memory Tear',
    specialName: 'Plague of Forgotten Echoes',
    spriteKey: 'phantom',
    isBoss: true,
  },
  hawke: {
    kind: 'hawke',
    name: 'Hawke Llew',
    subtitle: 'Youngest Llew',
    maxHp: 205,
    atk: 27,
    def: 13,
    xpReward: 78,
    coinReward: 45,
    attackName: 'Broadsword Slash',
    specialName: 'Guard-Breaker Sweep',
    spriteKey: 'hawke',
    isHumanRival: true,
  },
  orion: {
    kind: 'orion',
    name: 'Orion Llew',
    subtitle: 'Middle Llew',
    maxHp: 185,
    atk: 26,
    def: 15,
    xpReward: 78,
    coinReward: 46,
    attackName: 'Heavy Axe Cleave',
    specialName: 'Earthshaker Cleave',
    spriteKey: 'orion',
    isHumanRival: true,
  },
  pemberton: {
    kind: 'pemberton',
    name: 'Pemberton Llew',
    subtitle: 'Eldest Llew',
    maxHp: 245,
    atk: 28,
    def: 16,
    xpReward: 110,
    coinReward: 70,
    attackName: 'Dual-Rapier Flurry',
    specialName: 'Silver Cross-Flurry',
    spriteKey: 'pemberton',
    isBoss: true,
    isHumanRival: true,
  },
  llew_trio: {
    kind: 'llew_trio',
    name: 'The Llew Brothers',
    subtitle: 'Pemberton, Orion & Hawke • Boss',
    maxHp: 340,
    atk: 27,
    def: 16,
    xpReward: 185,
    coinReward: 120,
    attackName: 'Dual-Rapier Flurry',
    specialName: 'Llew Brothers Assault',
    spriteKey: 'pemberton',
    isBoss: true,
    isHumanRival: true,
  },
  crypt_crawler: {
    kind: 'crypt_crawler',
    name: 'Crypt Crawler',
    subtitle: 'Dungeon Beast',
    maxHp: 96,
    atk: 18,
    def: 6,
    xpReward: 46,
    coinReward: 26,
    attackName: 'Slate-Claw Maul',
    specialName: 'Crushing Burrow Pounce',
    spriteKey: 'crypt_crawler',
  },
  bone_wisp: {
    kind: 'bone_wisp',
    name: 'Bone Wisp',
    subtitle: 'Crypt Lantern Specter',
    maxHp: 84,
    atk: 20,
    def: 5,
    xpReward: 48,
    coinReward: 28,
    attackName: 'Pale Lantern Hex',
    specialName: 'Rune-Ribbon Snare',
    spriteKey: 'bone_wisp',
  },
  blight_stalker: {
    kind: 'blight_stalker',
    name: 'Blight Stalker',
    subtitle: 'Deep Vault Stalker',
    maxHp: 112,
    atk: 22,
    def: 6,
    xpReward: 56,
    coinReward: 34,
    attackName: 'Bramble Rake',
    specialName: 'Thorn-Root Lash',
    spriteKey: 'blight_stalker',
  },
  barrow_warden: {
    kind: 'barrow_warden',
    name: 'Barrow Warden',
    subtitle: 'Sunken Barrow • Dungeon Boss',
    maxHp: 135,
    atk: 17,
    def: 6,
    xpReward: 95,
    coinReward: 70,
    attackName: 'Runed Halberd Cleave',
    specialName: 'Tombstone Tremor',
    spriteKey: 'barrow_warden',
    isBoss: true,
  },
  ashen_sentinel: {
    kind: 'ashen_sentinel',
    name: 'Ashen Sentinel',
    subtitle: 'Watchtower Crypt • Dungeon Boss',
    maxHp: 160,
    atk: 19,
    def: 7,
    xpReward: 115,
    coinReward: 85,
    attackName: 'Cinder Halberd Sweep',
    specialName: 'Watchtower Judgment',
    spriteKey: 'barrow_warden',
    isBoss: true,
  },
  hollow_archivist: {
    kind: 'hollow_archivist',
    name: 'Hollow Archivist',
    subtitle: 'Moorland Catacombs • Dungeon Boss',
    maxHp: 175,
    atk: 20,
    def: 7,
    xpReward: 130,
    coinReward: 100,
    attackName: 'Forgotten Verse Lash',
    specialName: 'Erased Ledger Tempest',
    spriteKey: 'hollow_archivist',
    isBoss: true,
  },
  the_unremembered: {
    kind: 'the_unremembered',
    name: 'The Unremembered',
    subtitle: 'East Misty Overlook • Secret Boss',
    maxHp: 215,
    atk: 22,
    def: 8,
    xpReward: 165,
    coinReward: 130,
    attackName: 'Severed Echo Grasp',
    specialName: 'Crown of Stolen Names',
    spriteKey: 'the_unremembered',
    isBoss: true,
  },
  wolf_pack: {
    kind: 'wolf_pack',
    name: 'Moorland Wolf Pack',
    subtitle: 'Lv. 2 Field Pack',
    maxHp: 92,
    atk: 17,
    def: 4,
    xpReward: 48,
    coinReward: 24,
    attackName: 'Pack Lunge',
    specialName: 'Moonlit Howl & Rush',
    spriteKey: 'wolf',
  },
  bramble_stalker: {
    kind: 'bramble_stalker',
    name: 'Bramble Stalker',
    subtitle: 'Lv. 2 Moorland Thorn-Fiend',
    maxHp: 96,
    atk: 16,
    def: 6,
    xpReward: 46,
    coinReward: 23,
    attackName: 'Thorn-Claw Lash',
    specialName: 'Bramble Snare Rush',
    spriteKey: 'bramble_stalker',
  },
  bounty_lantern_jaw: {
    kind: 'bounty_lantern_jaw',
    name: 'Lantern-Jaw Ghoul',
    subtitle: 'Briarhollow Bounty • Unique Ghoul',
    maxHp: 145,
    atk: 20,
    def: 5,
    xpReward: 72,
    coinReward: 38,
    attackName: 'Cinder-Claw Swipe',
    specialName: 'Swallowed Lantern Flare',
    spriteKey: 'ghoul',
  },
  bounty_bell_wraith: {
    kind: 'bounty_bell_wraith',
    name: 'Bell-Wraith of the Downs',
    subtitle: 'Briarhollow Bounty • Unique Spirit',
    maxHp: 175,
    atk: 23,
    def: 6,
    xpReward: 92,
    coinReward: 48,
    attackName: 'Curfew Toll',
    specialName: 'Silver Knell Wail',
    spriteKey: 'phantom',
  },
  bounty_mire_revenant: {
    kind: 'bounty_mire_revenant',
    name: 'Mire-Crowned Revenant',
    subtitle: 'Briarhollow Bounty • Elite Spirit',
    maxHp: 220,
    atk: 26,
    def: 7,
    xpReward: 120,
    coinReward: 65,
    attackName: 'Bog-Mist Lash',
    specialName: 'Sunken Crown Tempest',
    spriteKey: 'phantom',
  },
  bounty_gravedigger_wraith: {
    kind: 'bounty_gravedigger_wraith',
    name: 'The Shroud-Bearer of Moorland',
    subtitle: 'Briarhollow Bounty • Graveyard Spirit',
    maxHp: 245,
    atk: 27,
    def: 8,
    xpReward: 140,
    coinReward: 78,
    attackName: 'Burial Shroud Lash',
    specialName: 'Graveyard Fog Toll',
    spriteKey: 'phantom',
  },
  bounty_silvermane_alpha: {
    kind: 'bounty_silvermane_alpha',
    name: 'Silvermane Pack-Lord',
    subtitle: 'Special Hunt Contract • Alpha Dire Beast',
    maxHp: 285,
    atk: 32,
    def: 12,
    xpReward: 195,
    coinReward: 110,
    attackName: 'Moonfang Rend',
    specialName: 'Silver Gale Howl',
    spriteKey: 'wolf_pack',
    isBoss: true,
  },
  bounty_cinder_warden: {
    kind: 'bounty_cinder_warden',
    name: 'Cinder-Horned Warden',
    subtitle: 'Special Hunt Contract • Ember Guardian',
    maxHp: 340,
    atk: 36,
    def: 15,
    xpReward: 250,
    coinReward: 145,
    attackName: 'Furnace Halberd Cleave',
    specialName: 'Smoldering Pyre Surge',
    spriteKey: 'barrow_warden',
    isBoss: true,
  },
  bounty_starfall_archivist: {
    kind: 'bounty_starfall_archivist',
    name: 'Starfall Shade-Keeper',
    subtitle: 'Special Hunt Contract • Astral Wraith',
    maxHp: 395,
    atk: 41,
    def: 18,
    xpReward: 320,
    coinReward: 185,
    attackName: 'Starlight Shard Volley',
    specialName: 'Celestial Veil Collapse',
    spriteKey: 'hollow_archivist',
    isBoss: true,
  },
  bounty_ashen_stag: {
    kind: 'bounty_ashen_stag',
    name: 'Ashen-Antlered Monarch',
    subtitle: 'Special Hunt Contract • Elder Sovereign',
    maxHp: 460,
    atk: 46,
    def: 21,
    xpReward: 410,
    coinReward: 235,
    attackName: 'Starlit Antler Charge',
    specialName: 'Ashen Crown Stampede',
    spriteKey: 'dusk_stag',
    isBoss: true,
  },
  pale_sovereign: {
    kind: 'pale_sovereign',
    name: 'The Pale Sovereign',
    subtitle: 'Whispering Mausoleum • Crypt Boss',
    maxHp: 195,
    atk: 21,
    def: 7,
    xpReward: 150,
    coinReward: 120,
    attackName: 'Sarcophagus Cleave',
    specialName: 'Funeral Bell Requiem',
    spriteKey: 'hollow_archivist',
    isBoss: true,
  },
  crypt_bell_keeper: {
    kind: 'crypt_bell_keeper',
    name: 'Warden of the Ashen Bell',
    subtitle: 'Moorland Mini-Crypt • Vault Mini-Boss',
    maxHp: 145,
    atk: 18,
    def: 6,
    xpReward: 95,
    coinReward: 70,
    attackName: 'Ashen Halberd Sweep',
    specialName: 'Tolling Crypt Resonance',
    spriteKey: 'barrow_warden',
    isBoss: true,
  },
  crypt_lantern_wraith: {
    kind: 'crypt_lantern_wraith',
    name: 'Sepulcher Lantern Wraith',
    subtitle: 'Moorland Mini-Crypt • Vault Mini-Boss',
    maxHp: 155,
    atk: 19,
    def: 6,
    xpReward: 105,
    coinReward: 75,
    attackName: 'Sepulcher Wick Lash',
    specialName: 'Cold Amber Gale',
    spriteKey: 'phantom',
    isBoss: true,
  },
  crimson_ghoul: {
    kind: 'crimson_ghoul',
    name: 'Bloodmoon Ravager',
    subtitle: 'Crimson Dusk • Empowered Ghoul',
    maxHp: 86,
    atk: 29,
    def: 14,
    xpReward: 62,
    coinReward: 34,
    attackName: 'Crimson Bone-Claw',
    specialName: 'Dusk Frenzied Rend',
    spriteKey: 'crimson_ghoul',
  },
  crimson_phantom: {
    kind: 'crimson_phantom',
    name: 'Scarlet Revenant',
    subtitle: 'Crimson Dusk • Empowered Wraith',
    maxHp: 96,
    atk: 32,
    def: 16,
    xpReward: 74,
    coinReward: 42,
    attackName: 'Blood-Lantern Searing',
    specialName: 'Crimson Shroud Tempest',
    spriteKey: 'crimson_phantom',
  },
  crimson_wolf_pack: {
    kind: 'crimson_wolf_pack',
    name: 'Duskfang Pack',
    subtitle: 'Crimson Dusk • Dire Pack',
    maxHp: 104,
    atk: 32,
    def: 15,
    xpReward: 84,
    coinReward: 46,
    attackName: 'Duskfang Lunge',
    specialName: 'Crimson Howl & Savage Rush',
    spriteKey: 'crimson_wolf',
  },
  dusk_harvester: {
    kind: 'dusk_harvester',
    name: 'The Crimson Harvester',
    subtitle: 'Crimson Dusk • Roaming Boss',
    maxHp: 215,
    atk: 42,
    def: 21,
    xpReward: 210,
    coinReward: 145,
    attackName: 'Rusted Scythe Reap',
    specialName: 'Lantern of the Scarlet Harvest',
    spriteKey: 'dusk_harvester',
    isBoss: true,
  },
  dusk_stag: {
    kind: 'dusk_stag',
    name: 'The Bloodthorn Stag',
    subtitle: 'Crimson Dusk • Roaming Boss',
    maxHp: 235,
    atk: 41,
    def: 22,
    xpReward: 225,
    coinReward: 155,
    attackName: 'Crimson Antler Gore',
    specialName: 'Bramble-Mist Stampede',
    spriteKey: 'dusk_stag',
    isBoss: true,
  },
  mimic: {
    kind: 'mimic',
    name: 'Crypt Mimic',
    subtitle: 'Ambush • Hoard Hunter',
    maxHp: 94,
    atk: 21,
    def: 7,
    xpReward: 84,
    coinReward: 74,
    attackName: 'Splinter-Fang Chomp',
    specialName: 'Greed-Tongue Lash',
    spriteKey: 'mimic',
  },
  crag_boar: {
    kind: 'crag_boar',
    name: 'Crag Boar',
    subtitle: 'Lv. 10 Wild Beast',
    maxHp: 148,
    atk: 26,
    def: 11,
    xpReward: 92,
    coinReward: 48,
    attackName: 'Tusk Gore',
    specialName: 'Crag Stampede',
    spriteKey: 'enemy_crag_boar',
  },
  storm_hawk: {
    kind: 'storm_hawk',
    name: 'Storm Hawk',
    subtitle: 'Lv. 11 Wild Raptor',
    maxHp: 136,
    atk: 29,
    def: 9,
    xpReward: 98,
    coinReward: 52,
    attackName: 'Gale Talons',
    specialName: 'Tempest Dive',
    spriteKey: 'enemy_storm_hawk',
  },
  mossback_bear: {
    kind: 'mossback_bear',
    name: 'Mossback Bear',
    subtitle: 'Lv. 15 Wild Brute',
    maxHp: 218,
    atk: 35,
    def: 15,
    xpReward: 142,
    coinReward: 74,
    attackName: 'Moss-Claw Mauling',
    specialName: 'Timber Quake',
    spriteKey: 'enemy_mossback_bear',
  },
  briar_treant: {
    kind: 'briar_treant',
    name: 'Briar Treant',
    subtitle: 'Lv. 17 Wildwood Warden',
    maxHp: 248,
    atk: 38,
    def: 18,
    xpReward: 168,
    coinReward: 86,
    attackName: 'Thorn Lash',
    specialName: 'Bramble Snare',
    spriteKey: 'enemy_briar_treant',
  },
  stonehide_beast: {
    kind: 'stonehide_beast',
    name: 'Stonehide Beast',
    subtitle: 'Lv. 19 Crag Behemoth',
    maxHp: 292,
    atk: 42,
    def: 22,
    xpReward: 196,
    coinReward: 105,
    attackName: 'Granite Charge',
    specialName: 'Boulder Tremor',
    spriteKey: 'enemy_stonehide_beast',
  },
  shellback_crab: {
    kind: 'shellback_crab',
    name: 'Barnacle Shellback',
    subtitle: 'Lv. 16 Armored Tide-Crab',
    maxHp: 238,
    atk: 34,
    def: 23,
    xpReward: 162,
    coinReward: 84,
    attackName: 'Serrated Pincer',
    specialName: 'Coral Shell Slam',
    spriteKey: 'enemy_shellback_crab',
  },
  tide_stalker: {
    kind: 'tide_stalker',
    name: 'Finback Tidestalker',
    subtitle: 'Lv. 17 Amphibious Sea-Hound',
    maxHp: 222,
    atk: 39,
    def: 16,
    xpReward: 170,
    coinReward: 88,
    attackName: 'Riptide Snap',
    specialName: 'Brine-Fin Lunge',
    spriteKey: 'enemy_tide_stalker',
  },
  kelp_lurker: {
    kind: 'kelp_lurker',
    name: 'Kelp-Mantled Lurker',
    subtitle: 'Lv. 18 Coastal Tide-Beast',
    maxHp: 274,
    atk: 40,
    def: 20,
    xpReward: 186,
    coinReward: 98,
    attackName: 'Kelp-Whip Smash',
    specialName: 'Undertow Grasp',
    spriteKey: 'enemy_kelp_lurker',
  },
  reef_leviathan: {
    kind: 'reef_leviathan',
    name: 'Coral-Crowned Reefclaw',
    subtitle: 'Lv. 19 Nautilus Behemoth',
    maxHp: 304,
    atk: 43,
    def: 25,
    xpReward: 208,
    coinReward: 114,
    attackName: 'Sea-Stone Crush',
    specialName: 'Tidebreak Charge',
    spriteKey: 'enemy_reef_leviathan',
  },
  memory_sentinel: {
    kind: 'memory_sentinel',
    name: 'Memory-Woven Sentinel',
    subtitle: 'Boss • Archive Guardian Construct',
    maxHp: 390,
    atk: 38,
    def: 34,
    xpReward: 260,
    coinReward: 150,
    attackName: 'Lantern Halberd Sweep',
    specialName: 'Gilded Thread Binding',
    spriteKey: 'enemy_memory_sentinel',
    isBoss: true,
  },
  mossmane_colossus: {
    kind: 'mossmane_colossus',
    name: 'Mossmane Colossus',
    subtitle: 'Boss • Sovereign of the Highland Crags',
    maxHp: 485,
    atk: 54,
    def: 46,
    xpReward: 340,
    coinReward: 210,
    attackName: 'Antler Crush',
    specialName: 'Crag-Breaker Slam',
    spriteKey: 'enemy_mossmane_colossus',
    isBoss: true,
  },
  cavern_crystal_beetle: {
    kind: 'cavern_crystal_beetle',
    name: 'Amethyst Shard-Beetle',
    subtitle: 'Lv. 10–11 Cavern Crystal Scuttler',
    maxHp: 215,
    atk: 31,
    def: 20,
    xpReward: 260,
    coinReward: 68,
    attackName: 'Quartz Mandible Snap',
    specialName: 'Prismatic Shell Charge',
    spriteKey: 'cavern_crystal_beetle',
  },
  cavern_myconid: {
    kind: 'cavern_myconid',
    name: 'Glowcap Spore-Stalker',
    subtitle: 'Lv. 10–11 Bioluminescent Myconid',
    maxHp: 198,
    atk: 32,
    def: 16,
    xpReward: 255,
    coinReward: 66,
    attackName: 'Root-Tendril Lash',
    specialName: 'Amber Spore Burst',
    spriteKey: 'cavern_myconid',
  },
  cavern_quartz_golem: {
    kind: 'cavern_quartz_golem',
    name: 'Quartz-Heart Golem',
    subtitle: 'Boss • Lv. 11 Cavern Resonance Guardian',
    maxHp: 540,
    atk: 46,
    def: 44,
    xpReward: 950,
    coinReward: 210,
    attackName: 'Crystalline Fist Slam',
    specialName: 'Aether-Quartz Tremor',
    spriteKey: 'cavern_quartz_golem',
    isBoss: true,
  },
  hollow_thorn_hound: {
    kind: 'hollow_thorn_hound',
    name: 'Briar-Thorn Stalker',
    subtitle: 'Lv. 12–14 Overgrown Hollow Predator',
    maxHp: 242,
    atk: 36,
    def: 20,
    xpReward: 320,
    coinReward: 84,
    attackName: 'Briar-Claw Pounce',
    specialName: 'Rose-Thorn Mauling',
    spriteKey: 'hollow_thorn_hound',
  },
  hollow_moss_sprite: {
    kind: 'hollow_moss_sprite',
    name: 'Canopy Root-Wisp',
    subtitle: 'Lv. 12–14 Ancient Hollow Spirit',
    maxHp: 222,
    atk: 35,
    def: 19,
    xpReward: 310,
    coinReward: 82,
    attackName: 'Leaf-Gale Slash',
    specialName: 'Firefly Thorn Vortex',
    spriteKey: 'hollow_moss_sprite',
  },
  hollow_heartwood_stag: {
    kind: 'hollow_heartwood_stag',
    name: 'Heartwood Briar-Stag',
    subtitle: 'Boss • Lv. 14 Sovereign of the Overgrown Hollow',
    maxHp: 585,
    atk: 52,
    def: 48,
    xpReward: 1200,
    coinReward: 250,
    attackName: 'Root-Antler Gore',
    specialName: 'Verdant Heartwood Surge',
    spriteKey: 'hollow_heartwood_stag',
    isBoss: true,
  },
  ruin_tide_shade: {
    kind: 'ruin_tide_shade',
    name: 'Salt-Mist Revenant',
    subtitle: 'Lv. 14–16 Sunken Ruin Sentinel',
    maxHp: 268,
    atk: 40,
    def: 22,
    xpReward: 380,
    coinReward: 102,
    attackName: 'Barnacle-Spear Thrust',
    specialName: 'Tidal Lantern Chill',
    spriteKey: 'ruin_tide_shade',
  },
  ruin_gargoyle: {
    kind: 'ruin_gargoyle',
    name: 'Sunken Slate Gargoyle',
    subtitle: 'Lv. 14–16 Runic Ruin Watcher',
    maxHp: 288,
    atk: 39,
    def: 26,
    xpReward: 390,
    coinReward: 106,
    attackName: 'Sea-Slate Dive',
    specialName: 'Runic Wing Shatter',
    spriteKey: 'ruin_gargoyle',
  },
  ruin_null_knight: {
    kind: 'ruin_null_knight',
    name: 'Sunken Relic Knight',
    subtitle: 'Boss • Lv. 16 Warden of the Null-Silver Spire',
    maxHp: 630,
    atk: 58,
    def: 54,
    xpReward: 1450,
    coinReward: 300,
    attackName: 'Null-Silver Halberd Cleave',
    specialName: 'Azure Spire Judgment',
    spriteKey: 'ruin_null_knight',
    isBoss: true,
  },
  wreck_barnacle_mariner: {
    kind: 'wreck_barnacle_mariner',
    name: 'Barnacle-Bound Mariner',
    subtitle: 'Lv. 18–19 Spectral Shipwreck Deckhand',
    maxHp: 310,
    atk: 46,
    def: 28,
    xpReward: 225,
    coinReward: 124,
    attackName: 'Salt-Pitted Cutlass Slash',
    specialName: 'Lantern-Fog Boarding Strike',
    spriteKey: 'wreck_barnacle_mariner',
  },
  wreck_bilge_wisp: {
    kind: 'wreck_bilge_wisp',
    name: 'Bilge-Lantern Wraith',
    subtitle: 'Lv. 18–19 Phantom Ship-Lantern Spirit',
    maxHp: 282,
    atk: 48,
    def: 24,
    xpReward: 220,
    coinReward: 120,
    attackName: 'Seafoam Ember Lash',
    specialName: 'Ghostly Squall Flare',
    spriteKey: 'wreck_bilge_wisp',
  },
  wreck_dread_bosun: {
    kind: 'wreck_dread_bosun',
    name: 'Captain of the Sovereign Hulk',
    subtitle: 'Boss • Lv. 19 Spectral Flagship Commander',
    maxHp: 720,
    atk: 64,
    def: 58,
    xpReward: 620,
    coinReward: 360,
    attackName: 'Iron Anchor-Halberd Cleave',
    specialName: 'Broadside Maelstrom',
    spriteKey: 'wreck_dread_bosun',
    isBoss: true,
  },
  grotto_glass_jelly: {
    kind: 'grotto_glass_jelly',
    name: 'Sea-Glass Medusae',
    subtitle: 'Lv. 18–20 Luminous Tidepool Drifter',
    maxHp: 292,
    atk: 47,
    def: 26,
    xpReward: 232,
    coinReward: 128,
    attackName: 'Prism Tendril Sting',
    specialName: 'Refracted Tideflash',
    spriteKey: 'grotto_glass_jelly',
  },
  grotto_coral_crawler: {
    kind: 'grotto_coral_crawler',
    name: 'Prism-Shell Hermit',
    subtitle: 'Lv. 18–20 Coral-Spire Tidepool Crustacean',
    maxHp: 334,
    atk: 45,
    def: 34,
    xpReward: 240,
    coinReward: 132,
    attackName: 'Slate-Claw Crush',
    specialName: 'Coral Spire Ram',
    spriteKey: 'grotto_coral_crawler',
  },
  grotto_tideglass_warden: {
    kind: 'grotto_tideglass_warden',
    name: 'Singing Tideglass Sentinel',
    subtitle: 'Boss • Lv. 20 Crystalline Grotto Guardian',
    maxHp: 755,
    atk: 66,
    def: 62,
    xpReward: 660,
    coinReward: 390,
    attackName: 'Aquamarine Trident Sweep',
    specialName: 'Resonant Sea-Glass Cascade',
    spriteKey: 'grotto_tideglass_warden',
    isBoss: true,
  },
  beacon_gale_gull: {
    kind: 'beacon_gale_gull',
    name: 'Tempest-Plume Skua',
    subtitle: 'Lv. 19–20 Cliffside Storm-Seabird',
    maxHp: 286,
    atk: 50,
    def: 25,
    xpReward: 246,
    coinReward: 136,
    attackName: 'Salt-Gale Talon Dive',
    specialName: 'Squall-Wing Cyclone',
    spriteKey: 'beacon_gale_gull',
  },
  beacon_salt_knight: {
    kind: 'beacon_salt_knight',
    name: 'Salt-Crusted Watchman',
    subtitle: 'Lv. 19–20 Sea-Slate Fortress Sentinel',
    maxHp: 346,
    atk: 48,
    def: 35,
    xpReward: 254,
    coinReward: 142,
    attackName: 'Weathered Halberd Hew',
    specialName: 'Cliffside Bastion Smash',
    spriteKey: 'beacon_salt_knight',
  },
  beacon_storm_keeper: {
    kind: 'beacon_storm_keeper',
    name: 'Keeper of the Sunken Beacon',
    subtitle: 'Boss • Lv. 20 Lighthouse Prism Colossus',
    maxHp: 790,
    atk: 68,
    def: 64,
    xpReward: 710,
    coinReward: 420,
    attackName: 'Storm-Pike Thrust',
    specialName: 'Fresnel Tempest Beam',
    spriteKey: 'beacon_storm_keeper',
    isBoss: true,
  },
  starwell_sentinel: {
    kind: 'starwell_sentinel',
    name: 'Star-Etched Sentinel',
    subtitle: 'Lv. 18–20 Obsidian Observatory Construct',
    maxHp: 365,
    atk: 55,
    def: 38,
    xpReward: 265,
    coinReward: 148,
    attackName: 'Astral Halberd Sweep',
    specialName: 'Constellation Cleave',
    spriteKey: 'starwell_sentinel',
  },
  starwell_acolyte: {
    kind: 'starwell_acolyte',
    name: 'Hollowed Acolyte',
    subtitle: 'Lv. 18–20 Masked Observatory Ritualist',
    maxHp: 328,
    atk: 58,
    def: 30,
    xpReward: 255,
    coinReward: 142,
    attackName: 'Pale Lantern Bolt',
    specialName: 'Severed Starlight',
    spriteKey: 'starwell_acolyte',
  },
  starwell_wraith: {
    kind: 'starwell_wraith',
    name: 'Vault Wraith',
    subtitle: 'Lv. 19–20 Chained Astral Apparition',
    maxHp: 352,
    atk: 61,
    def: 32,
    xpReward: 278,
    coinReward: 158,
    attackName: 'Star-Chain Rend',
    specialName: 'Hollow Chill',
    spriteKey: 'starwell_wraith',
  },
  sentinel_red: {
    kind: 'sentinel_red',
    name: 'Crimson-Etched Sentinel',
    subtitle: 'Lv. 20 Crimson Dusk Observatory Construct',
    maxHp: 880,
    atk: 84,
    def: 64,
    xpReward: 420,
    coinReward: 235,
    attackName: 'Crimson Halberd Rend',
    specialName: 'Bloodstar Cleave',
    spriteKey: 'red_sentinel_overworld',
  },
  acolyte_red: {
    kind: 'acolyte_red',
    name: 'Dusk-Hollowed Acolyte',
    subtitle: 'Lv. 20 Crimson Veil Ritualist',
    maxHp: 760,
    atk: 88,
    def: 54,
    xpReward: 405,
    coinReward: 225,
    attackName: 'Scarlet Lantern Bolt',
    specialName: 'Bloodmoon Severance',
    spriteKey: 'acolyte_red_idle_sheet',
  },
  wraith_red: {
    kind: 'wraith_red',
    name: 'Bloodveil Wraith',
    subtitle: 'Lv. 20 Dusk-Warped Astral Apparition',
    maxHp: 820,
    atk: 92,
    def: 58,
    xpReward: 440,
    coinReward: 245,
    attackName: 'Crimson Chain Lash',
    specialName: 'Veil-Tear Chill',
    spriteKey: 'red_wraith_overworld',
  },
  breach_conduit_left: {
    kind: 'breach_conduit_left',
    name: 'Left Conduit',
    subtitle: 'Stationary Veil Fracture Node',
    maxHp: 420,
    atk: 124,
    def: 28,
    xpReward: 0,
    coinReward: 0,
    attackName: 'Fracture Lash',
    specialName: 'Rift Overload',
    spriteKey: 'memory_wisp',
  },
  breach_conduit_right: {
    kind: 'breach_conduit_right',
    name: 'Right Conduit',
    subtitle: 'Stationary Veil Fracture Node',
    maxHp: 420,
    atk: 124,
    def: 28,
    xpReward: 0,
    coinReward: 0,
    attackName: 'Fracture Lash',
    specialName: 'Rift Overload',
    spriteKey: 'memory_wisp',
  },
  breach_undertow: {
    kind: 'breach_undertow',
    name: 'Memory Undertow',
    subtitle: 'Drifting Veiled Shade',
    maxHp: 290,
    atk: 130,
    def: 22,
    xpReward: 0,
    coinReward: 0,
    attackName: 'Thread Pull',
    specialName: 'Anchor Drain',
    spriteKey: 'memory_wisp',
  },
  breach_crimson_pulse: {
    kind: 'breach_crimson_pulse',
    name: 'Crimson Feedback',
    subtitle: 'Volatile Overflow Node',
    maxHp: 330,
    atk: 142,
    def: 24,
    xpReward: 0,
    coinReward: 0,
    attackName: 'Scarlet Surge',
    specialName: 'Overflow Pulse',
    spriteKey: 'memory_wisp',
  },
  starwell_abomination: {
    kind: 'starwell_abomination',
    name: 'The Unmade Vessel',
    subtitle: 'Boss • Lv. 20 Botched-Ritual Abomination',
    maxHp: 1280,
    atk: 75,
    def: 66,
    xpReward: 880,
    coinReward: 540,
    attackName: 'Star-Starved Claw Rend',
    specialName: 'Fracturing Star-Rift',
    spriteKey: 'starwell_abomination',
    isBoss: true,
  },
  cloister_warden: {
    kind: 'cloister_warden',
    name: 'Cloister Warden',
    subtitle: 'Lv. 19 First Vigil Sentinel',
    maxHp: 580,
    atk: 78,
    def: 66,
    xpReward: 340,
    coinReward: 205,
    attackName: 'Marble Halberd Sweep',
    specialName: 'Lantern Oath-Breaker',
    spriteKey: 'enemy_cloister_warden',
  },
  vigil_echoblade: {
    kind: 'vigil_echoblade',
    name: 'Vigil Echo-Blade',
    subtitle: 'Lv. 19 Memory Duelist',
    maxHp: 515,
    atk: 82,
    def: 56,
    xpReward: 330,
    coinReward: 195,
    attackName: 'Silver Echo Thrust',
    specialName: 'Riposte of the Vigil',
    spriteKey: 'enemy_vigil_echoblade',
  },
  tapestry_wisp: {
    kind: 'tapestry_wisp',
    name: 'Tapestry Wisp',
    subtitle: 'Lv. 19 Woven Memory Spirit',
    maxHp: 480,
    atk: 76,
    def: 58,
    xpReward: 320,
    coinReward: 190,
    attackName: 'Gilded Thread Lash',
    specialName: 'Amber-Violet Weave',
    spriteKey: 'enemy_tapestry_wisp',
  },
  memory_wisp: {
    kind: 'memory_wisp',
    name: 'Memory Wisp',
    subtitle: 'Lv. 20 First Vigil Echo',
    maxHp: 280,
    atk: 66,
    def: 48,
    xpReward: 0,
    coinReward: 0,
    attackName: 'Memory Siphon',
    specialName: 'Resonance Volley',
    spriteKey: 'enemy_memory_wisp',
  },
  ser_hadrian: {
    kind: 'ser_hadrian',
    name: 'Ser Hadrian',
    subtitle: 'Lv. 20 First Vigil Knight (Prime)',
    maxHp: 3250,
    atk: 116,
    def: 110,
    xpReward: 880,
    coinReward: 520,
    attackName: 'Oathbound Greatsword Cleave',
    specialName: 'Radiant Vigil Bastion',
    spriteKey: 'enemy_ser_hadrian',
    isBoss: true,
  },
  sister_linnet: {
    kind: 'sister_linnet',
    name: 'Sister Linnet',
    subtitle: 'Lv. 20 First Vigil Mystic (Prime)',
    maxHp: 2980,
    atk: 112,
    def: 102,
    xpReward: 880,
    coinReward: 520,
    attackName: 'Lantern-Staff Radiance',
    specialName: 'Tapestry of the First Vigil',
    spriteKey: 'enemy_sister_linnet',
    isBoss: true,
  },
  younger_gray: {
    kind: 'younger_gray',
    name: 'Graham Greaves',
    subtitle: 'Lv. 20 First Vigil Archmage (Prime)',
    maxHp: 2350,
    atk: 110,
    def: 82,
    xpReward: 780,
    coinReward: 460,
    attackName: 'Starlight Staff Arc',
    specialName: 'Starlight Convergence',
    spriteKey: 'enemy_younger_gray',
    isBoss: true,
  },
  transformed_gray: {
    kind: 'transformed_gray',
    name: 'Graham Greaves',
    subtitle: 'Lv. 20 Ascendant Archmage',
    maxHp: 4500,
    atk: 165,
    def: 132,
    xpReward: 1500,
    coinReward: 900,
    attackName: 'Veil-Torn Singularity',
    specialName: 'Abyssal Memory Convergence',
    spriteKey: 'transformed_gray_boss_ref',
    isBoss: true,
  },
  younger_nick: {
    kind: 'younger_nick',
    name: 'Niklas Fenn',
    subtitle: 'Lv. 20 First Vigil Reaver (Prime)',
    maxHp: 2450,
    atk: 108,
    def: 92,
    xpReward: 780,
    coinReward: 460,
    attackName: 'Amber Scythe Sweep',
    specialName: 'Amber Eclipse Reap',
    spriteKey: 'enemy_younger_nick',
    isBoss: true,
  },
};

/**
 * Themed telegraphed boss wind-up profiles across both B Story and L Story.
 * Each boss uses either an Armor-Piercing single-target strike OR a Party-Wide Shockwave
 * (never both), optionally paired with a single themed debuff (Stagger or a 2-3t HP DoT)
 * on unblocked hits.
 */
export const BOSS_WINDUP_PROFILES: Partial<Record<EnemyKind, BossWindUpProfile>> = {
  // Story & Overworld Bosses
  reaver: {
    delivery: 'shockwave',
    debuff: 'frostbite',
    debuffTurns: 2,
    moveName: 'Hollow Tempest',
    windUpVerb: 'draws a freezing vortex of violet mist around its spectral crown',
    vfxColor: 0x99d6ff,
  },
  mist_sovereign: {
    delivery: 'shockwave',
    debuff: 'blight',
    debuffTurns: 3,
    moveName: 'Plague of Forgotten Echoes',
    windUpVerb: 'condenses swirling miasma across the entire battleground',
    vfxColor: 0x8be07e,
  },
  pemberton: {
    delivery: 'armor_piercing',
    debuff: 'bleed',
    debuffTurns: 2,
    moveName: 'Silver Cross-Flurry',
    windUpVerb: 'drops into a razor-sharp duelist stance, twin silver rapiers gleaming',
    vfxColor: 0xff7b82,
  },
  llew_trio: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Llew Brothers Assault',
    windUpVerb: 'signals his brothers into a synchronized vanguard charge',
    vfxColor: 0xffc470,
  },

  // B Story Dungeon & Crypt Bosses
  barrow_warden: {
    delivery: 'shockwave',
    debuff: 'none',
    moveName: 'Tombstone Tremor',
    windUpVerb: 'hoists its massive gravestone slab overhead to shatter the floor',
    vfxColor: 0xd8c39e,
  },
  ashen_sentinel: {
    delivery: 'armor_piercing',
    debuff: 'burn',
    debuffTurns: 2,
    moveName: 'Watchtower Judgment',
    windUpVerb: 'kindles white-hot embers along its heavy halberd edge',
    vfxColor: 0xff944d,
  },
  hollow_archivist: {
    delivery: 'shockwave',
    debuff: 'blight',
    debuffTurns: 2,
    moveName: 'Erased Ledger Tempest',
    windUpVerb: 'tears open cursed ledger pages that bleed toxic black ink into the air',
    vfxColor: 0x99e088,
  },
  the_unremembered: {
    delivery: 'armor_piercing',
    debuff: 'blight',
    debuffTurns: 3,
    moveName: 'Crown of Stolen Names',
    windUpVerb: 'focuses a lance of hollowing memory-blight at a single soul',
    vfxColor: 0xb08cff,
  },
  pale_sovereign: {
    delivery: 'shockwave',
    debuff: 'frostbite',
    debuffTurns: 3,
    moveName: 'Funeral Bell Requiem',
    windUpVerb: 'raises its funerary bell as rime-frost creeps over the flagstones',
    vfxColor: 0xa6e4ff,
  },
  crypt_bell_keeper: {
    delivery: 'shockwave',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Tolling Crypt Resonance',
    windUpVerb: 'draws back its iron clapper for a bone-rattling shockwave toll',
    vfxColor: 0xffd17a,
  },
  crypt_lantern_wraith: {
    delivery: 'armor_piercing',
    debuff: 'burn',
    debuffTurns: 2,
    moveName: 'Cold Amber Gale',
    windUpVerb: 'superheats the ghostly amber flame inside its swinging censer',
    vfxColor: 0xffa652,
  },

  // High-Tier Bounty Hunt Bosses
  bounty_silvermane_alpha: {
    delivery: 'armor_piercing',
    debuff: 'bleed',
    debuffTurns: 2,
    moveName: 'Silver Gale Rend',
    windUpVerb: 'crouches low with bared silver fangs, locking onto a single target',
    vfxColor: 0xff8088,
  },
  bounty_cinder_warden: {
    delivery: 'shockwave',
    debuff: 'burn',
    debuffTurns: 3,
    moveName: 'Smoldering Pyre Surge',
    windUpVerb: 'fans roaring hearth-fire across its charred antlers to scorch the whole party',
    vfxColor: 0xff7e3b,
  },
  bounty_starfall_archivist: {
    delivery: 'shockwave',
    debuff: 'none',
    moveName: 'Celestial Veil Collapse',
    windUpVerb: 'draws falling starlight into an overwhelming astral wave',
    vfxColor: 0xb6c8ff,
  },
  bounty_ashen_stag: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Ashen Crown Stampede',
    windUpVerb: 'lowers its towering ashen antlers for a guard-shattering charge',
    vfxColor: 0xffcf7a,
  },

  // Crimson Dusk Roaming Bosses
  dusk_harvester: {
    delivery: 'armor_piercing',
    debuff: 'bleed',
    debuffTurns: 3,
    moveName: 'Lantern of the Scarlet Harvest',
    windUpVerb: 'sweeps its crimson reaping blade back to carve straight through armor',
    vfxColor: 0xff6b78,
  },
  dusk_stag: {
    delivery: 'armor_piercing',
    debuff: 'bleed',
    debuffTurns: 2,
    moveName: 'Bramble-Mist Stampede',
    windUpVerb: 'paws the blood-red mist, lining up a razor-thorned antler gore',
    vfxColor: 0xff7580,
  },

  // Sanctuary & Southern Road / Coast Bosses
  memory_sentinel: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Gilded Thread Binding',
    windUpVerb: 'coils taut golden chains to pin and smash through a hero\'s guard',
    vfxColor: 0xffe08a,
  },
  mossmane_colossus: {
    delivery: 'shockwave',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Highland Stampede',
    windUpVerb: 'rears back with a Bramblehide Roar, hardening its stone plates (+DEF) to quake the entire hollow',
    vfxColor: 0xe6f5a3,
  },
  wreck_dread_bosun: {
    delivery: 'shockwave',
    debuff: 'burn',
    debuffTurns: 2,
    moveName: 'Broadside Maelstrom',
    windUpVerb: 'lights a row of spectral black-powder fuses for a sweeping broadside',
    vfxColor: 0xff9248,
  },
  grotto_tideglass_warden: {
    delivery: 'armor_piercing',
    debuff: 'frostbite',
    debuffTurns: 2,
    moveName: 'Resonant Sea-Glass Cascade',
    windUpVerb: 'aligns razor-edged sea-glass shards rimed in freezing brine',
    vfxColor: 0x8ef2ff,
  },
  beacon_storm_keeper: {
    delivery: 'shockwave',
    debuff: 'none',
    moveName: 'Fresnel Tempest Beam',
    windUpVerb: 'rotates the blazing beacon lens to sweep gale-force light across all foes',
    vfxColor: 0xffe48a,
  },
  starwell_abomination: {
    delivery: 'shockwave',
    debuff: 'blight',
    debuffTurns: 3,
    moveName: 'Fracturing Star-Rift',
    windUpVerb: 'locks its fractured brass astrolabe rings into alignment as star-blight pours forth',
    vfxColor: 0xc58cff,
  },
  ser_hadrian: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Radiant Vigil Bastion',
    windUpVerb: 'raises his lantern-crested shield and draws his golden greatsword into a crushing overhead arc',
    vfxColor: 0xffe296,
  },
  sister_linnet: {
    delivery: 'shockwave',
    debuff: 'none',
    moveName: 'Tapestry of the First Vigil',
    windUpVerb: 'lifts her brass lantern-staff as woven violet-amber starlight ripples across the marble floor',
    vfxColor: 0xd1a8ff,
  },
  younger_gray: {
    delivery: 'shockwave',
    debuff: 'blight',
    debuffTurns: 2,
    moveName: 'Starlight Convergence',
    windUpVerb: 'lifts his silver-amber staff high as radiant starlight rings converge across the vaulted chamber',
    vfxColor: 0x5c7cfa,
  },
  transformed_gray: {
    delivery: 'shockwave',
    debuff: 'blight',
    debuffTurns: 2,
    moveName: 'Abyssal Memory Convergence',
    windUpVerb: 'tears open a swirling abyssal rift of stolen memories across the skyscape',
    vfxColor: 0x7b5cff,
  },
  younger_nick: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Amber Eclipse Reap',
    windUpVerb: 'drops low and spins his amber-runed war scythe into a blazing crescent arc aimed straight through guard',
    vfxColor: 0xffa438,
  },

  // L Story Dungeon Bosses (Sagehollow Cavern, Briarwood Hollow, Mossveil Sunken Ruin)
  cavern_quartz_golem: {
    delivery: 'shockwave',
    debuff: 'none',
    moveName: 'Aether-Quartz Tremor',
    windUpVerb: 'plants its crystalline fists into the cavern floor to unleash a seismic shockwave',
    vfxColor: 0xd0a2ff,
  },
  hollow_heartwood_stag: {
    delivery: 'armor_piercing',
    debuff: 'bleed',
    debuffTurns: 2,
    moveName: 'Verdant Heartwood Surge',
    windUpVerb: 'bristles with jagged briar-antlers poised to impale straight through steel',
    vfxColor: 0xff8a7a,
  },
  ruin_null_knight: {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: 'Azure Spire Judgment',
    windUpVerb: 'couches its relic halberd in an unstoppable armor-piercing thrust',
    vfxColor: 0xaad8ff,
  },
};

export function getBossWindUpProfile(kind: EnemyKind, fallbackSpecialName?: string): BossWindUpProfile {
  const existing = BOSS_WINDUP_PROFILES[kind];
  if (existing) return existing;
  return {
    delivery: 'armor_piercing',
    debuff: 'stagger',
    debuffTurns: 1,
    moveName: fallbackSpecialName || 'Crushing Strike',
    windUpVerb: 'gathers dark momentum for a devastating blow',
    vfxColor: 0xffb870,
  };
}

export const SOUTH_WORLD_MIN_X = -3200;
export const SOUTH_WORLD_MAX_X = 11600;
export const SOUTH_WORLD_SPAN_X = SOUTH_WORLD_MAX_X - SOUTH_WORLD_MIN_X;
export const SOUTH_WORLD_HEIGHT = 32000;

/**
 * Shared organic, asymmetric landmass silhouette for the Southern Road.
 * Used identically by SouthernRoadScene (fences, rivers, spawns, collisions)
 * and the Cartographer's World Map (M) so terrain and boundaries match 1:1.
 */
export function getSouthernBoundsAtY(y: number): { minX: number; maxX: number } {
  const cy = Math.max(0, Math.min(SOUTH_WORLD_HEIGHT, y));
  const lobe = (center: number, halfSpan: number, amp: number): number => {
    const t = (cy - center) / halfSpan;
    if (Math.abs(t) >= 1) return 0;
    return amp * 0.5 * (1 + Math.cos(Math.PI * t));
  };

  // Asymmetric organic landmass: broad NW Whispering Basin, deep Eastern Timberlands,
  // sweeping SW Riverbend Moor, and wide Southern Coastal Plains with natural coves & passes.
  const westExpand =
    lobe(6200, 4400, 4600) +   // Broad NW basin (reaches x ≈ -2400)
    lobe(12400, 3400, 1550) +  // Narrower mid-west ridge
    lobe(22400, 4800, 4800) +  // Deep SW riverbend moor (reaches x ≈ -2600)
    lobe(29200, 3600, 3200);   // Broad SW coastal plain

  const eastExpand =
    lobe(4600, 3400, 1850) +   // Moderate NE bluff
    lobe(14800, 5200, 4850) +  // Deep Eastern Timberlands east of Hunter Camp (reaches x ≈ 10950)
    lobe(24800, 4200, 2950) +  // SE cove & cliff terrace
    lobe(29600, 3400, 3450);   // Wide SE Homestead & Coastal Plains

  // Subtle organic edge undulation so borders never look uniform or geometric
  const westRipple = Math.sin(cy * 0.00115) * 260 + Math.cos(cy * 0.0023) * 140;
  const eastRipple = Math.cos(cy * 0.00105 + 1.1) * 280 + Math.sin(cy * 0.0021) * 150;

  const minX = Math.max(SOUTH_WORLD_MIN_X + 260, 2240 - westExpand + westRipple);
  const maxX = Math.min(SOUTH_WORLD_MAX_X - 260, 6160 + eastExpand + eastRipple);
  return { minX, maxX };
}

export const SOUTHERN_ROAD_QUEST_COORDS = {
  hunterCamp: { x: 4015, y: 16150 },
  clue1: { x: 3320, y: 13260 },
  clue2: { x: 4720, y: 19860 },
  clue3: { x: 2560, y: 24650 },
  scoutRescue: { x: 5620, y: 26850 },
  sanctuaryEntrance: { x: 2880, y: 28550 },
  fourHeroesHaunt: { x: 5420, y: 4850 },
  finchAnomaly: { x: 4680, y: 29250 },
  southernPassGate: { x: 4200, y: 31760 },
  sagehollowVault: { x: 2050, y: 12200 },
  briarwoodHollow: { x: 5600, y: 18400 },
  mossveilCatacomb: { x: 6850, y: 24400 },
} as const;

export const COAST_WORLD_MIN_X = -1600;
export const COAST_WORLD_MAX_X = 9600;
export const COAST_WORLD_SPAN_X = COAST_WORLD_MAX_X - COAST_WORLD_MIN_X;
export const COAST_WORLD_HEIGHT = 17600;

export function getSouthernCoastBoundsAtY(y: number): { minX: number; maxX: number } {
  const cy = Math.max(0, Math.min(COAST_WORLD_HEIGHT, y));
  const lobe = (center: number, halfSpan: number, amp: number): number => {
    const t = (cy - center) / halfSpan;
    if (Math.abs(t) >= 1) return 0;
    return amp * 0.5 * (1 + Math.cos(Math.PI * t));
  };
  // Peninsula silhouette: narrows gracefully toward the southern headlands so the ocean
  // sweeps visibly up both the west and east sides without submerging any roads, towns, or landmarks.
  const westExpand = lobe(5000, 3900, 2150) + lobe(11200, 3900, 2050);
  const eastExpand = lobe(7300, 4100, 2450) + lobe(12300, 3500, 1750);
  const westRipple = Math.sin(cy * 0.0014) * 185 + Math.cos(cy * 0.0027) * 95;
  const eastRipple = Math.cos(cy * 0.0013 + 0.8) * 190 + Math.sin(cy * 0.0025) * 100;
  const minX = Math.max(COAST_WORLD_MIN_X + 760, 2220 - westExpand + westRipple);
  const maxX = Math.min(COAST_WORLD_MAX_X - 760, 6120 + eastExpand + eastRipple);
  return { minX, maxX };
}

export function getSouthernCoastShorelineY(x: number): number {
  return (
    14780 +
    Math.sin(x * 0.00085) * 320 +
    Math.cos(x * 0.0019 + 0.6) * 155
  );
}

export const SOUTHERN_COAST_ROAD_PTS: Array<{ x: number; y: number }> = [
  { x: 4200, y: 0 },
  { x: 4200, y: 950 },
  { x: 3720, y: 2650 },
  { x: 3180, y: 4700 },
  { x: 3920, y: 6900 },
  { x: 4920, y: 8900 },
  { x: 4520, y: 10950 },
  { x: 4200, y: 12750 },
  { x: 4200, y: 13260 },
];

export const SOUTHERN_COAST_STRONGHOLD_ROAD_PTS: Array<{ x: number; y: number }> = [
  { x: 4200, y: 12660 },
  { x: 3420, y: 12860 },
  { x: 2560, y: 13080 },
  { x: 1820, y: 13280 },
  { x: 1380, y: 13345 },
  { x: 1110, y: 13320 },
];

export const SOUTHERN_COAST_HARBOR_ROAD_PTS: Array<{ x: number; y: number }> = [
  { x: 4240, y: 12440 },
  { x: 4860, y: 12720 },
  { x: 5360, y: 13220 },
  { x: 5820, y: 13290 },
  { x: 6080, y: 13260 },
];

export function getSouthernCoastRoadX(y: number): number {
  const cy = Math.max(0, Math.min(13260, y));
  for (let i = 0; i < SOUTHERN_COAST_ROAD_PTS.length - 1; i++) {
    const a = SOUTHERN_COAST_ROAD_PTS[i];
    const b = SOUTHERN_COAST_ROAD_PTS[i + 1];
    if (cy >= a.y && cy <= b.y) {
      const t = (cy - a.y) / Math.max(1, b.y - a.y);
      const smooth = t * t * (3 - 2 * t);
      return a.x + (b.x - a.x) * smooth;
    }
  }
  return 4200;
}

export const SOUTHERN_COAST_QUEST_COORDS = {
  northPass: { x: 4200, y: 340 },
  courierDavin: { x: 3855, y: 2480 },
  sunkenStarwell: { x: 5420, y: 2950 },
  waystoneWest: { x: 430, y: 4650 },
  waystoneEast: { x: 7220, y: 7450 },
  waystoneSouth: { x: 2150, y: 10650 },
  harborTown: { x: 6080, y: 13180 },
  harborMasterOwen: { x: 6155, y: 13465 },
  saltedAnchorTavern: { x: 5786, y: 13064 },
  harborNorthRegroup: { x: 5780, y: 12420 },
  grayStronghold: { x: 1080, y: 13260 },
} as const;

export const SOUTHERN_COAST_FAST_TRAVEL_SPOTS = [
  { id: 'ft_coast_pass', label: 'Saltwind Pass (North Gate)', x: 4015, y: 520 },
  { id: 'ft_coast_crossroads', label: 'Tidewatch Crossroads', x: 4160, y: 6950 },
  { id: 'ft_coast_harbor', label: 'Saltport Harbor', x: 5620, y: 13040 },
  { id: 'ft_coast_cove', label: 'Galebreak Cove', x: 4460, y: 12320 },
] as const;

export const BRIARHOLLOW_BOUNTIES: BountyContractDefinition[] = [
  {
    id: 'bounty_lantern_jaw',
    title: 'The Lantern-Jaw Ghoul',
    enemyKind: 'bounty_lantern_jaw',
    spawnId: 'bounty_spawn_lantern_jaw',
    region: 'West Hollow',
    x: 1180,
    y: 2290,
    patrolRadius: 110,
    patrolSpeed: 50,
    description:
      'A hunched, ember-eyed ghoul prowling West Hollow that steals and swallows traveler lanterns whole.',
    rewardSummary: '45 Coin • 65 XP • +2 Cordials • +2 Lantern Mushrooms',
    rewards: {
      coin: 45,
      xp: 65,
      potions: 2,
      ingredients: { mushroom: 2 },
    },
  },
  {
    id: 'bounty_bell_wraith',
    title: 'The Bell-Wraith of the Downs',
    enemyKind: 'bounty_bell_wraith',
    spawnId: 'bounty_spawn_bell_wraith',
    region: 'Southern Downs',
    x: 3040,
    y: 3680,
    patrolRadius: 115,
    patrolSpeed: 54,
    description:
      'A silver-veiled spirit ringing a phantom curfew bell across the Southern Downs, luring shepherds off the cobbles.',
    rewardSummary: '60 Coin • 85 XP • +2 Moonleaf • +2 Party DEF',
    rewards: {
      coin: 60,
      xp: 85,
      ingredients: { moonleaf: 2 },
      defBonus: 2,
    },
  },
  {
    id: 'bounty_mire_revenant',
    title: 'The Mire-Crowned Revenant',
    enemyKind: 'bounty_mire_revenant',
    spawnId: 'bounty_spawn_mire_revenant',
    region: 'Eastern Overlook',
    x: 6640,
    y: 2620,
    patrolRadius: 115,
    patrolSpeed: 56,
    description:
      'An ancient bog-spirit crowned in glowing marsh reeds, rallying restless specters along the Eastern Overlook.',
    rewardSummary: '85 Coin • 115 XP • +3 Cordials • +3 Party ATK',
    rewards: {
      coin: 85,
      xp: 115,
      potions: 3,
      atkBonus: 3,
    },
  },
  {
    id: 'bounty_graveyard_ghouls',
    title: 'Moorland Graveyard Ghoul Sweep',
    enemyKind: 'ghoul',
    spawnId: '',
    region: 'Moorland Graveyard',
    x: 5360,
    y: 3560,
    patrolRadius: 0,
    patrolSpeed: 0,
    targetCount: 2,
    targetKinds: ['ghoul'],
    matchSpawnPrefixes: ['graveyard_', 'dun_maus_'],
    description:
      'Defeat 2 Restless Ghouls skulking among the Moorland Graveyard headstones or inside the Whispering Mausoleum.',
    rewardSummary: '75 Coin • 95 XP • +2 Cordials • +2 Moonleaf Herbs',
    rewards: {
      coin: 75,
      xp: 95,
      potions: 2,
      ingredients: { moonleaf: 2 },
    },
  },
  {
    id: 'bounty_graveyard_specters',
    title: 'Wandering Specters of the Crypts',
    enemyKind: 'phantom',
    spawnId: '',
    region: 'Moorland Graveyard & Mausoleum',
    x: 5760,
    y: 3560,
    patrolRadius: 0,
    patrolSpeed: 0,
    targetCount: 2,
    targetKinds: ['phantom', 'bone_wisp'],
    matchSpawnPrefixes: ['graveyard_', 'dun_maus_'],
    description:
      'Banish 2 Wandering Phantoms or Crypt Bone Wisps haunting the Moorland Graveyard and the halls of the Whispering Mausoleum.',
    rewardSummary: '90 Coin • 115 XP • +2 Cordials • +2 Briarberries • +2 Party DEF',
    rewards: {
      coin: 90,
      xp: 115,
      potions: 2,
      ingredients: { briarberry: 2 },
      defBonus: 2,
    },
  },
  {
    id: 'bounty_gravedigger_wraith',
    title: 'The Shroud-Bearer of Moorland',
    enemyKind: 'bounty_gravedigger_wraith',
    spawnId: 'bounty_spawn_gravedigger_wraith',
    region: 'Moorland Graveyard',
    x: 5835,
    y: 3565,
    patrolRadius: 72,
    patrolSpeed: 48,
    description:
      'A towering, shroud-draped graveyard spirit drifting between the eastern tombstones of the Moorland Graveyard, calling restless dead from the Whispering Mausoleum.',
    rewardSummary: '115 Coin • 150 XP • +3 Cordials • +3 Party ATK • +10 Max WP',
    rewards: {
      coin: 115,
      xp: 150,
      potions: 3,
      atkBonus: 3,
      maxMpBonus: 10,
    },
  },
  {
    id: 'bounty_silvermane_alpha',
    title: 'The Silvermane Pack-Lord',
    tier: 'special',
    recommendedLevel: 8,
    enemyKind: 'bounty_silvermane_alpha',
    spawnId: 'bounty_spawn_silvermane_alpha',
    region: 'Northern Highlands',
    x: 11850,
    y: -520,
    patrolRadius: 120,
    patrolSpeed: 64,
    description:
      'A massive silver-furred dire alpha stalking the Northern Highlands ridges, scattering trade caravans under moonlight.',
    rewardSummary:
      '220 Coin • 260 XP • +3 Dusk Marks • +2 Wildfang Resin • +1 Ashen Ember Shard',
    rewards: {
      coin: 220,
      xp: 260,
      monsterCoins: 3,
      monsterIngredients: { fang_resin: 2, ember_shard: 1 },
    },
  },
  {
    id: 'bounty_cinder_warden',
    title: 'The Cinder-Horned Warden',
    tier: 'special',
    recommendedLevel: 10,
    enemyKind: 'bounty_cinder_warden',
    spawnId: 'bounty_spawn_cinder_warden',
    region: 'Southern Fenlands',
    x: 9120,
    y: 5180,
    patrolRadius: 110,
    patrolSpeed: 48,
    description:
      'An ancient armored barrow guardian wreathed in furnace embers, marching out of the Southern Fenlands to claim stray travelers.',
    rewardSummary:
      '310 Coin • 340 XP • +4 Dusk Marks • +1 Ashen Ember Shard • +1 Grave Ash • +1 Starlight Essence',
    rewards: {
      coin: 310,
      xp: 340,
      monsterCoins: 4,
      monsterIngredients: { ember_shard: 1, grave_ash: 1, starlight_essence: 1 },
    },
  },
  {
    id: 'bounty_starfall_archivist',
    title: 'The Starfall Shade-Keeper',
    tier: 'special',
    recommendedLevel: 12,
    enemyKind: 'bounty_starfall_archivist',
    spawnId: 'bounty_spawn_starfall_archivist',
    region: 'Eastern Starfall Crest',
    x: 26900,
    y: -880,
    patrolRadius: 125,
    patrolSpeed: 54,
    description:
      'A spectral lore-warden haunting the Eastern Starfall Crest, weaving falling starlight into cutting wards that shatter steel.',
    rewardSummary:
      '420 Coin • 440 XP • +5 Dusk Marks • +1 Starlight Essence • +2 Spectral Ichor',
    rewards: {
      coin: 420,
      xp: 440,
      monsterCoins: 5,
      monsterIngredients: { starlight_essence: 1, wisp_ichor: 2 },
    },
  },
  {
    id: 'bounty_ashen_stag',
    title: 'The Ashen-Antlered Monarch',
    tier: 'special',
    recommendedLevel: 14,
    enemyKind: 'bounty_ashen_stag',
    spawnId: 'bounty_spawn_ashen_stag',
    region: 'Far Eastern Wilds',
    x: 30450,
    y: 2320,
    patrolRadius: 135,
    patrolSpeed: 58,
    description:
      'A towering elder stag of ash and starlit bone roaming the Far Eastern Wilds—the pinnacle hunt contract on the town board.',
    rewardSummary:
      '580 Coin • 560 XP • +7 Dusk Marks • +2 Starlight Essence • +1 Ashen Ember Shard • +1 Revival Tonic',
    rewards: {
      coin: 580,
      xp: 560,
      monsterCoins: 7,
      revivalTonics: 1,
      monsterIngredients: { starlight_essence: 2, ember_shard: 1 },
    },
  },
];

export const DUNGEON_ENTRY_COMMENTARY: Record<
  DungeonId,
  Array<{ duo: { speaker: string; body: string }; trio: { speaker: string; body: string } }>
> = {
  sunken_barrow: [
    {
      duo: {
        speaker: 'Brent & Path • Sunken Barrow',
        body:
          'Cold mossy air rolls up the stone steps as Brent loosens his rapier. "Whoa—now THIS looks like a real monster lair! Keep your staff close, Path!"\n\nPath peers down the echoing corridors, ducking slightly beneath the low stone lintel: "Careful, Cutlass—old barrows twist into dead ends, and there\'s no telling what\'s nesting behind those walls. Let\'s check the side alcoves for supplies too."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Sunken Barrow',
        body:
          'Cold mossy air rolls up the stone steps. Brent grins nervously, hand on his rapier: "Smells like ancient dust and trouble—my favorite!"\n\nPath ducks beneath the low archway: "Stay close, both of you. These corridors split fast."\n\nSullivan\'s eyes shimmer softly in the blue torchlight: "These stones remember centuries of vigil... and something heavy still paces the lower vault. Tread carefully."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Flooded Ossuary Passage (Floor 2)',
        body:
          'Shallow subterranean water laps softly against the mossy flagstones as Brent hops over a puddle. "Brr—watch your boots, Path! Half this ossuary is ankle-deep in cold spring water!"\n\nPath holds his glowing staff higher to light the vaulted ceiling: "Look at the carved reliefs along the alcoves, Cutlass—old barrow guardians laid out row by row. We\'re not at the bottom yet, so pace your WP and check the side chambers before we find the next stairs down."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Flooded Ossuary Passage (Floor 2)',
        body:
          'Drips echo across the flooded stone passage. Brent shakes water off his boot heel: "Wet cobbles, creaking vaults, and another staircase somewhere ahead—definitely earning our pay today!"\n\nPath steadies his staff: "Good practice keeping our footing on slick stone."\n\nSullivan glances down the dim flooded corridor: "These middle halls served as an ossuary buffer before the deepest sepulcher. Restless spirits linger here, though the true guardian waits one level below."',
      },
    },
    {
      duo: {
        speaker: "Brent & Path • Warden's Sepulcher (Floor 3)",
        body:
          'The torchlight dims as they descend into the deepest sepulcher. Path grips his oak staff tighter: "Feel that chill? The walls are vibrating—the Barrow Warden itself is guarding this floor, Cutlass."\n\nBrent flashes a confident grin: "Good! My wards are warmed up and ready!"',
      },
      trio: {
        speaker: "Brent, Path & Sullivan • Warden's Sepulcher (Floor 3)",
        body:
          'A low metallic echo drifts down the sunken hallways. Sullivan pauses, lifting a gloved hand: "The Barrow Warden\'s ward-seal is still intact down here. Its blows carry old rune-weight."\n\nPath nods firmly: "I\'ll keep our health up." Brent flicks his rapier: "And I\'ll break its guard!"',
      },
    },
  ],
  watchtower_crypt: [
    {
      duo: {
        speaker: 'Brent & Path • Watchtower Crypt',
        body:
          'Ash drifts across cracked flagstones beneath the ruined watchtower. Brent whistles low: "Look at the scorch marks on these walls... think whatever burned the tower is still down here?"\n\nPath checks his herb satchel: "Almost certainly, Cutlass. Stick to the lit halls and watch every corner."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Watchtower Crypt',
        body:
          'Warm cinders drift through the dark stonework. Brent coughs softly: "Dry air, soot everywhere... definitely not a cozy tavern."\n\nSullivan traces a finger along a charred ward-stone: "The old garrison tried to seal a rift here with fire. Half the passages collapsed into dead ends—keep your eyes open." Path adds: "And keep our backs covered!"',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Sunken Watch Armory (Floor 2)',
        body:
          'Rusted halberd racks and cracked shields line the middle vault. Brent taps a soot-blackened breastplate with his scabbard: "Whoa—this must\'ve been the old watchtower armory! Reckon they left anything still sharp down here?"\n\nPath scans the shadowy cross-halls: "Keep an eye out for supply chests, Cutlass, and stay sharp—we\'ve still got one deeper level below this armory."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Sunken Watch Armory (Floor 2)',
        body:
          'Rows of tarnished weapon racks gleam faintly in the torchlight. Brent whistles: "Look at all this old steel—this garrison was ready for a siege."\n\nSullivan touches a charred banner: "The watchmen held this armory to the last, sealing their commander in the vault beneath us. Let us clear these halls and ready ourselves for the lowest floor." Path nods: "Right behind you both."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Vault of Embers (Floor 3)',
        body:
          'Heat shimmers down the narrow corridors of the lowest crypt. Path wipes his brow: "Whew—this floor feels like an iron forge! Whatever commands this vault is right ahead, Cutlass."\n\nBrent grins: "Then let\'s finish this cleanly!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Vault of Embers (Floor 3)',
        body:
          'Embers float past the blue sconces of the lowest vault. Sullivan narrows his eyes: "An Ashen Sentinel stands watch ahead—bound to these stones by oath and ember."\n\nPath raises his staff: "Then we\'ll give it a proper rest—together." Brent smirks: "Lead the way!"',
      },
    },
  ],
  moorland_catacombs: [
    {
      duo: {
        speaker: 'Brent & Path • Moorland Catacombs',
        body:
          'Whispering drafts curl through the labyrinthine halls of the Moorland Catacombs. Path glances back at the stairs: "I don\'t like how quiet it is down here, Cutlass. Even the torches barely flicker."\n\nBrent squares his shoulders: "Quiet means we\'ll hear anything coming first. Let\'s map these halls and grab whatever treasure they hid!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Moorland Catacombs',
        body:
          'Faint silver ink-dust drifts through the ancient catacomb corridors. Sullivan\'s voice drops to a hush: "This place... it\'s an archive of forgotten names. The air itself is heavy with stolen memories."\n\nPath places a reassuring hand on Sullivan\'s shoulder: "We\'ve got your back." Brent nods sharply: "Nobody\'s losing their memories on our watch!"',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Deep Catacombs',
        body:
          'The stone passages twist deeper beneath the moors. Brent murmurs: "Okay, I\'ll admit it—this place is seriously spooky. Good thing you\'re here, Path."\n\nPath chuckles warmly: "Always am, Cutlass. Keep your rapier up and check those side rooms."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Deep Catacombs',
        body:
          'Shadows stretch long between the catacomb pillars. Sullivan murmurs: "We are nearing the heart of the archive. Every echo down here sounds like a half-remembered voice."\n\nBrent tightens his grip: "Then let\'s keep moving before it tries to add ours." Path nods: "Stay close, everyone."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • The Archivist\'s Chamber',
        body:
          'Floating parchment scraps drift out of the deepest hall. Path breathes out slowly: "This is the bottom floor, Cutlass—whatever commands these catacombs is right ahead."\n\nBrent smiles fiercely: "One last fight, then we head back into the fresh air!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • The Archivist\'s Chamber',
        body:
          'Glowing runes pulse along the deepest catacomb walls. Sullivan steps forward beside Brent and Path: "The Hollow Archivist waits just beyond these walls—guarding the ledger of the Memory Plague."\n\nPath raises his glowing staff: "Together, then." Brent grins: "Let\'s finish this!"',
      },
    },
  ],
  ashen_barrow: [
    {
      duo: {
        speaker: 'Brent & Path • Ashen Barrow Vault (Lv. 11–13)',
        body:
          'Dry ember-ash drifts up the newly unsealed stone stairs beneath the Misty Bend Highlands. Brent draws his rapier: "This vault wasn\'t open before—and the air down here feels twice as fierce!"\n\nPath steadies his oak staff: "Stay sharp, Brent. Whatever woke with the world refresh is guarding real treasure below."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Ashen Barrow Vault (Lv. 11–13)',
        body:
          'Cinder-warm drafts curl out of the unsealed highland vault. Sullivan narrows his eyes: "An ancient barrow stirred by the deeper unrest across Teyrnas—keep our wards raised and move together."',
      },
    },
  ],
  starfall_catacomb: [
    {
      duo: {
        speaker: 'Brent & Path • Starfall Catacomb (Lv. 14–16)',
        body:
          'Pale starlit masonry hums beneath the South Downs Ridge. Path exhales softly: "Every stone here vibrates with old power, Brent—this catacomb is far deadlier than the early crypts!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Starfall Catacomb (Lv. 14–16)',
        body:
          'Silver dust shimmers along the vaulted ceiling. Sullivan narrows his eyes as he reads the faded runes along the arch: "Old Hearthguard wards once sealed these halls. Tread carefully—fierce echoes wait ahead."',
      },
    },
  ],
  duskspire_abyss: [
    {
      duo: {
        speaker: 'Brent & Path • Duskspire Abyssal Crypt (Lv. 17–18)',
        body:
          'Cold indigo twilight pours from the deepest unsealed crypt in the Far Eastern Highlands. Brent flashes a daring grin: "Lv. 17–18 monsters down here? Good thing we\'ve got the steel for it!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Duskspire Abyssal Crypt (Lv. 17–18)',
        body:
          'Ancient runic pillars tower over the abyssal stairs. Sullivan steadies his stance beside Brent and Path: "This is the most perilous crypt in the realm—stand together and claim what lies at the bottom."',
      },
    },
  ],
  sagehollow_vault: [
    {
      duo: {
        speaker: 'House Llew • Sagehollow Cavern-Crypt (Lv. 10–11)',
        body:
          'Cool mineral drafts rise from the torchlit cavern-crypt hidden beneath the western sage hills. Hawke taps the hilt of his greatsword: "Finch said an Aether-Quartz Capacitor should be humming somewhere at the bottom of this crypt. Stay sharp—whatever\'s down here won\'t hand it over politely."\n\nPemberton draws his twin rapiers with a crisp ring: "Then let\'s take it quickly and get back on the road."',
      },
      trio: {
        speaker: 'House Llew • Sagehollow Cavern-Crypt (Lv. 10–11)',
        body:
          'Cool mineral drafts rise from the torchlit cavern-crypt hidden beneath the western sage hills. Orion hefts his war axe: "Three floors down and a vault guardian at the bottom—just the warm-up we needed."',
      },
    },
  ],
  briarwood_hollow: [
    {
      duo: {
        speaker: 'House Llew • Briarwood Overgrown Hollow (Lv. 12–14)',
        body:
          'Thick mossy vines and twisted roots arch overhead inside the dense overgrown forest hollow. Orion grins, resting his war axe on his shoulder: "Now this feels like proper wilds—Finch\'s Verdant Resonance Core is deeper inside this tangle."',
      },
      trio: {
        speaker: 'House Llew • Briarwood Overgrown Hollow (Lv. 12–14)',
        body:
          'Dappled emerald light filters through the tangled canopy of the overgrown hollow. Pemberton brushes a stray vine off his sleeve: "Keep formation—forest beasts love striking from the brush."',
      },
    },
  ],
  mossveil_catacomb: [
    {
      duo: {
        speaker: 'House Llew • Mossveil Sunken Ruin (Lv. 14–16)',
        body:
          'Cold sea-slate drafts curl through the ancient sunken cliffside stone ruin. Hawke checks the corridor ahead: "Null-Silver Tuning Coil—Finch\'s final missing piece. The echoes down here feel much heavier, so watch your flanks."\n\nPemberton steadies his twin blades: "House Llew does not flinch. Forward."',
      },
      trio: {
        speaker: 'House Llew • Mossveil Sunken Ruin (Lv. 14–16)',
        body:
          'Salt-crusted flagstones glisten along the sunken cliffside ruin. Orion grins fiercely: "Heavy wards, fiercer monsters—good. Let\'s claim that tuning coil and shatter Greaves\' barrier."',
      },
    },
  ],
  whispering_mausoleum: [
    {
      duo: {
        speaker: 'Brent & Path • Whispering Mausoleum',
        body:
          'Heavy iron doors groan shut behind them as tall wax candelabras flicker along rows of carved stone sarcophagi. Brent swallows hard, then flashes a crooked grin: "Four floors of ancient tombs beneath the graveyard? Now THIS is a real Hunter\'s test!"\n\nPath tightens his grip on his oak staff: "Watch the side vaults and dead ends, Cutlass—old mausoleums hide both restless dead and forgotten heirlooms."',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Whispering Mausoleum',
        body:
          'Candlelight dances across marble coffins and mossy crypt arches. Sullivan\'s voice softens: "Generations of old Teyrnas wardens and scholars rest beneath this graveyard—and something restless has stirred their halls."\n\nPath nods: "Let\'s tread respectfully and keep our wards ready." Brent grins: "And keep an eye out for treasure chests!"',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Ossuary Wing',
        body:
          'The scent of beeswax and cold stone deepens on the second floor. Path peers past a leaning candelabra: "These halls branch every which way, Cutlass—remember which staircase we came down!"\n\nBrent pats his rapier hilt: "Got it mapped in my head already. Mostly!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Ossuary Wing',
        body:
          'Winding crypt galleries stretch into the candlelight. Sullivan glances down a shadowed side hall: "These alcoves hold relics and lost writings from before the plague. Search carefully."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Sarcophagus Gallery',
        body:
          'Grand marble sarcophagi line the pillared gallery. Brent whispers: "Whoa... look at the carvings on these lids. Think one of Briarhollow\'s lost ancient books is tucked down here?"\n\nPath smiles warmly: "Only one way to find out—stay sharp, Cutlass!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Sarcophagus Gallery',
        body:
          'Blue-white wisps curl around tall iron candelabras. Sullivan murmurs: "We are nearly at the deepest vault. Whatever rules this mausoleum can feel our footsteps."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Crypt of the Pale Sovereign',
        body:
          'A chilling choir of wind echoes through the lowest sanctum. Path raises his glowing oak staff: "This is the heart of the mausoleum, Cutlass—steady your breath and keep your Hunter Ward bright!"\n\nBrent steps forward with fire in his eyes: "Let\'s lay the Pale Sovereign to rest!"',
      },
      trio: {
        speaker: 'Brent, Path & Sullivan • Crypt of the Pale Sovereign',
        body:
          'Silver dust swirls around the grand altar sarcophagus. Sullivan raises his gloved hand: "The Pale Sovereign guards the oldest grief in these hills. Stand together, friends—we will grant it peace."',
      },
    },
  ],
  reaver_sanctum: [
    {
      duo: {
        speaker: 'Brent & Path • Fog-Crowned Sanctum (Floor 1)',
        body:
          'Freezing violet mist curls down the ancient stone stairs of the Fog-Crowned Sanctum. Path tightens his grip on his staff: "This whole hall is humming with the same resonance we felt at the Standing Stones, Cutlass."',
      },
      trio: {
        speaker: 'Sullivan • Quiet Reflection (Floor 1)',
        body:
          'Sullivan pauses by the frost-rimmed doorway, his voice low and distant: "Cassian was the steadiest among us, once—always the first to share a warm word when the winter fog grew heavy. Even beneath this chill, I can still feel a faint echo of the friend he used to be."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Gallery of Severed Memories (Floor 2)',
        body:
          'Ancient sarcophagi and flickering braziers line the winding crypt corridors. Brent keeps his rapier ready: "Stay close, Path—this place goes deep."',
      },
      trio: {
        speaker: 'Sullivan • Quiet Reflection (Floor 2)',
        body:
          'Sullivan gazes down the winding stone gallery, eyes softening with quiet sorrow: "Cassian used to keep the songs of passing travelers alive so no road would ever feel empty. When Crimson Dusk tore through his veil, it left only the hunger and the ache behind."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Labyrinth of Violet Mist (Floor 3)',
        body:
          'Violet fog coils tightly around the crypt pillars. Path murmurs softly: "We\'re getting close to the heart of the sanctum, Cutlass."',
      },
      trio: {
        speaker: 'Sullivan • Quiet Reflection (Floor 3)',
        body:
          'Sullivan slows his step as the violet haze thickens around the braziers: "He feels us drawing near... Part of me still wishes I could reach the comrade I knew beneath that crown—even if laying him to rest is the only mercy left."',
      },
    },
    {
      duo: {
        speaker: 'Brent & Path • Crown of Severed Echoes (Floor 4)',
        body:
          'Ahead lies the shattered throne of condensed fog. Brent levels his silver rapier: "Time to end the Reaver\'s reign over the northern road!"',
      },
      trio: {
        speaker: 'Sullivan • Quiet Reflection (Floor 4)',
        body:
          'Sullivan exhales quietly, starlight gathering around his gloved hand: "Beyond these pillars waits what remains of Cassian. Steady your hearts, my friends—let us grant an old comrade the peace Crimson Dusk stole from him."',
      },
    },
  ],
};

export function getDungeonLevelProfile(
  dungeonId: DungeonId,
  partyAvgLevel?: number
): {
  minLv: number;
  maxLv: number;
  bossLv: number;
  baseProgress: number;
  floorStepProgress: number;
} {
  switch (dungeonId) {
    case 'sunken_barrow':
      return { minLv: 2, maxLv: 3, bossLv: 3, baseProgress: 0.08, floorStepProgress: 0.05 };
    case 'moorland_catacombs':
      return { minLv: 2, maxLv: 4, bossLv: 4, baseProgress: 0.12, floorStepProgress: 0.06 };
    case 'watchtower_crypt':
      return { minLv: 3, maxLv: 4, bossLv: 4, baseProgress: 0.18, floorStepProgress: 0.08 };
    case 'whispering_mausoleum':
      return { minLv: 3, maxLv: 4, bossLv: 5, baseProgress: 0.18, floorStepProgress: 0.06 };
    case 'ashen_barrow':
      return { minLv: 11, maxLv: 13, bossLv: 13, baseProgress: 1.05, floorStepProgress: 0.12 };
    case 'starfall_catacomb':
      return { minLv: 14, maxLv: 16, bossLv: 16, baseProgress: 1.38, floorStepProgress: 0.14 };
    case 'duskspire_abyss':
      return { minLv: 17, maxLv: 18, bossLv: 18, baseProgress: 1.72, floorStepProgress: 0.15 };
    case 'sagehollow_vault':
      return { minLv: 10, maxLv: 11, bossLv: 11, baseProgress: 0.96, floorStepProgress: 0.1 };
    case 'briarwood_hollow':
      return { minLv: 12, maxLv: 14, bossLv: 14, baseProgress: 1.18, floorStepProgress: 0.12 };
    case 'mossveil_catacomb':
      return { minLv: 14, maxLv: 16, bossLv: 16, baseProgress: 1.38, floorStepProgress: 0.14 };
    case 'reaver_sanctum':
    default: {
      const partyLv = Math.max(3, Math.min(20, Math.round(partyAvgLevel ?? 8)));
      const minLv = Math.max(2, partyLv - 1);
      const maxLv = Math.min(20, partyLv + 1);
      const bossLv = Math.min(20, partyLv + 1);
      return {
        minLv,
        maxLv,
        bossLv,
        baseProgress: Math.min(1.0, Math.max(0.25, (partyLv - 1) / 11)),
        floorStepProgress: 0.08,
      };
    }
  }
}

export const DUNGEONS: DungeonDefinition[] = [
  {
    id: 'sagehollow_vault',
    name: 'Sagehollow Cavern-Crypt',
    region: 'Southern Road — Western Sage Hills',
    x: 2050,
    y: 12200,
    returnScene: 'SouthernRoadScene',
    questTitle: 'Recover the Aether-Quartz Capacitor (Lv. 10–11)',
    questDescription:
      'Descend three underground cavern-crypt floors beneath the Western Sage Hills and defeat the Vault Resonance Warden to claim the Aether-Quartz Capacitor.',
    rewardSummary: 'Aether-Quartz Capacitor, +220 Coin, +2 Cordials',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Torchlit Cavern Gallery',
        spawns: [
          { id: 'dun_sage_f1_1', kind: 'crypt_crawler', x: 500, y: 540, patrolRadius: 95 },
          { id: 'dun_sage_f1_2', kind: 'bone_wisp', x: 1040, y: 440, patrolRadius: 95 },
          { id: 'dun_sage_f1_3', kind: 'crypt_bell_keeper', x: 780, y: 860, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Quartz Ossuary (Hidden Reliquary)',
        spawns: [
          { id: 'dun_sage_f2_1', kind: 'crypt_bell_keeper', x: 520, y: 580, patrolRadius: 90 },
          { id: 'dun_sage_f2_2', kind: 'crypt_lantern_wraith', x: 1120, y: 500, patrolRadius: 95 },
          { id: 'dun_sage_f2_3', kind: 'bone_wisp', x: 840, y: 900, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Resonance Core Chamber',
        spawns: [
          { id: 'dun_sage_f3_1', kind: 'crypt_bell_keeper', x: 480, y: 600, patrolRadius: 85 },
          { id: 'dun_sage_f3_2', kind: 'crypt_lantern_wraith', x: 840, y: 880, patrolRadius: 90 },
        ],
        boss: {
          id: 'dun_sagehollow_boss',
          kind: 'ashen_sentinel',
          x: 1090,
          y: 490,
          introLine:
            'A towering stone-and-ember sentinel lurches from the vaulted cavern alcove, its chest pulsing with a crystal Aether-Quartz Capacitor!\n\nHawke raises his greatsword: "There\'s Finch\'s capacitor—right in its core! Take it down!"',
        },
      },
    ],
    rewards: { xpBonus: 440, coinBonus: 220, potionBonus: 2 },
  },
  {
    id: 'briarwood_hollow',
    name: 'Briarwood Overgrown Hollow',
    region: 'Southern Road — Eastern Briar Thicket',
    x: 5600,
    y: 18400,
    returnScene: 'SouthernRoadScene',
    questTitle: 'Recover the Verdant Resonance Core (Lv. 12–14)',
    questDescription:
      'Venture through three dense, overgrown forest hollow chambers tangled with ancient roots and defeat the Heartwood Stalker to claim the Verdant Resonance Core.',
    rewardSummary: 'Verdant Resonance Core, +260 Coin, +2 Cordials',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Tangled Canopy Glade',
        spawns: [
          { id: 'dun_briar_f1_1', kind: 'bramble_stalker', x: 500, y: 540, patrolRadius: 95 },
          { id: 'dun_briar_f1_2', kind: 'crypt_crawler', x: 1040, y: 440, patrolRadius: 95 },
          { id: 'dun_briar_f1_3', kind: 'bone_wisp', x: 780, y: 860, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Moss-Woven Root Labyrinth',
        spawns: [
          { id: 'dun_briar_f2_1', kind: 'bramble_stalker', x: 520, y: 590, patrolRadius: 90 },
          { id: 'dun_briar_f2_2', kind: 'crypt_lantern_wraith', x: 1120, y: 490, patrolRadius: 95 },
          { id: 'dun_briar_f2_3', kind: 'crypt_bell_keeper', x: 840, y: 900, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Sanctum of the Heartwood',
        spawns: [
          { id: 'dun_briar_f3_1', kind: 'bramble_stalker', x: 470, y: 610, patrolRadius: 85 },
          { id: 'dun_briar_f3_2', kind: 'crypt_lantern_wraith', x: 840, y: 880, patrolRadius: 90 },
        ],
        boss: {
          id: 'dun_briarwood_boss',
          kind: 'hollow_archivist',
          x: 1090,
          y: 490,
          introLine:
            'Twisted emerald roots part around a towering woodland revenant cradling a glowing Verdant Resonance Core!\n\nOrion grips his war axe: "That\'s Finch\'s second piece—let\'s chop our way through!"',
        },
      },
    ],
    rewards: { xpBonus: 540, coinBonus: 260, potionBonus: 2 },
  },
  {
    id: 'mossveil_catacomb',
    name: 'Mossveil Sunken Ruin',
    region: 'Southern Road — Southeastern Cliff Ridge',
    x: 6850,
    y: 24400,
    returnScene: 'SouthernRoadScene',
    questTitle: 'Recover the Null-Silver Tuning Coil (Lv. 14–16)',
    questDescription:
      'Brave three ancient sunken cliffside stone ruin floors along the Southeastern Ridge and vanquish the Ruin Null-Wraith to claim the Null-Silver Tuning Coil.',
    rewardSummary: 'Null-Silver Tuning Coil, +300 Coin, +2 Cordials',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Sunken Sea-Slate Nave',
        spawns: [
          { id: 'dun_moss_f1_1', kind: 'crypt_lantern_wraith', x: 500, y: 550, patrolRadius: 95 },
          { id: 'dun_moss_f1_2', kind: 'crypt_bell_keeper', x: 1050, y: 440, patrolRadius: 95 },
          { id: 'dun_moss_f1_3', kind: 'crimson_phantom', x: 800, y: 860, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Flooded Cliffside Cloister',
        spawns: [
          { id: 'dun_moss_f2_1', kind: 'crimson_phantom', x: 520, y: 590, patrolRadius: 90 },
          { id: 'dun_moss_f2_2', kind: 'crypt_lantern_wraith', x: 1120, y: 500, patrolRadius: 95 },
          { id: 'dun_moss_f2_3', kind: 'crypt_bell_keeper', x: 840, y: 900, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Sanctum of the Null-Wraith',
        spawns: [
          { id: 'dun_moss_f3_1', kind: 'crimson_phantom', x: 480, y: 610, patrolRadius: 85 },
          { id: 'dun_moss_f3_2', kind: 'crypt_lantern_wraith', x: 840, y: 890, patrolRadius: 90 },
        ],
        boss: {
          id: 'dun_mossveil_boss',
          kind: 'pale_sovereign',
          x: 1090,
          y: 490,
          introLine:
            'Cold violet mist coalesces around a crowned spectral sovereign clutching a humming Null-Silver Tuning Coil!\n\nPemberton narrows his eyes, twin rapiers gleaming: "That coil belongs to us—finish it, brothers!"',
        },
      },
    ],
    rewards: { xpBonus: 640, coinBonus: 300, potionBonus: 2 },
  },
  {
    id: 'ashen_barrow',
    name: 'Ashen Barrow Vault',
    region: 'Misty Bend Highlands',
    x: 6850,
    y: 1120,
    requiresWorldRefreshLv10: true,
    questTitle: 'Purge the Ashen Barrow Vault (Lv. 11–13)',
    questDescription:
      'Unsealed after the Level 10 World Refresh: brave three ember-choked chambers beneath the Misty Bend Highlands and vanquish the Ashen Barrow Warden.',
    rewardSummary: '+220 Coin, +2 Revival Tonics, +24 Max HP & +4 ATK to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Cinder Antechamber',
        spawns: [
          { id: 'dun_ashen_f1_1', kind: 'crypt_crawler', x: 480, y: 540, patrolRadius: 95 },
          { id: 'dun_ashen_f1_2', kind: 'bone_wisp', x: 1020, y: 440, patrolRadius: 95 },
          { id: 'dun_ashen_f1_3', kind: 'bramble_stalker', x: 760, y: 840, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Smoldering Reliquary',
        spawns: [
          { id: 'dun_ashen_f2_1', kind: 'crypt_bell_keeper', x: 520, y: 580, patrolRadius: 95 },
          { id: 'dun_ashen_f2_2', kind: 'crypt_lantern_wraith', x: 1140, y: 490, patrolRadius: 95 },
          { id: 'dun_ashen_f2_3', kind: 'bone_wisp', x: 840, y: 900, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Vault of the Ashen Sentinel',
        spawns: [
          { id: 'dun_ashen_f3_1', kind: 'crypt_bell_keeper', x: 450, y: 610, patrolRadius: 85 },
          { id: 'dun_ashen_boss', kind: 'ashen_sentinel', x: 1090, y: 490, patrolRadius: 65 },
        ],
      },
    ],
    rewards: { xpBonus: 420, coinBonus: 220, potionBonus: 3, maxHpBonus: 24, atkBonus: 4 },
  },
  {
    id: 'starfall_catacomb',
    name: 'Starfall Catacomb',
    region: 'South Downs Ridge',
    x: 19650,
    y: 3180,
    requiresWorldRefreshLv10: true,
    questTitle: 'Calm the Starfall Catacomb (Lv. 14–16)',
    questDescription:
      'Unsealed after the Level 10 World Refresh: descend three starlit tombs south of Briarhollow and defeat the Starfall Pale Sovereign.',
    rewardSummary: '+320 Coin, +3 Cordials, +28 Max HP & +16 Max WP to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Starlit Nave',
        spawns: [
          { id: 'dun_star_f1_1', kind: 'crypt_lantern_wraith', x: 490, y: 550, patrolRadius: 95 },
          { id: 'dun_star_f1_2', kind: 'bone_wisp', x: 1060, y: 430, patrolRadius: 95 },
          { id: 'dun_star_f1_3', kind: 'crypt_bell_keeper', x: 820, y: 860, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Hall of Fallen Lanterns',
        spawns: [
          { id: 'dun_star_f2_1', kind: 'crimson_phantom', x: 540, y: 600, patrolRadius: 90 },
          { id: 'dun_star_f2_2', kind: 'crypt_lantern_wraith', x: 1120, y: 500, patrolRadius: 95 },
          { id: 'dun_star_f2_3', kind: 'crypt_crawler', x: 820, y: 920, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Sanctum of the Starfall Sovereign',
        spawns: [
          { id: 'dun_star_f3_1', kind: 'crypt_lantern_wraith', x: 460, y: 630, patrolRadius: 85 },
          { id: 'dun_star_boss', kind: 'pale_sovereign', x: 1090, y: 490, patrolRadius: 65 },
        ],
      },
    ],
    rewards: { xpBonus: 680, coinBonus: 320, potionBonus: 3, maxHpBonus: 28, maxMpBonus: 16, defBonus: 4 },
  },
  {
    id: 'duskspire_abyss',
    name: 'Duskspire Abyssal Crypt',
    region: 'Far Eastern Highlands',
    x: 29450,
    y: 2420,
    requiresWorldRefreshLv10: true,
    questTitle: 'Conquer the Duskspire Abyssal Crypt (Lv. 17–18)',
    questDescription:
      'Unsealed after the Level 10 World Refresh: brave the deadliest abyssal crypt in the Far Eastern Highlands and vanquish the Hollow Archivist.',
    rewardSummary: '+460 Coin, +4 Cordials, +34 Max HP, +6 ATK & +5 DEF to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Abyssal Threshold',
        spawns: [
          { id: 'dun_dusk_f1_1', kind: 'crimson_ghoul', x: 500, y: 540, patrolRadius: 95 },
          { id: 'dun_dusk_f1_2', kind: 'crimson_phantom', x: 1040, y: 430, patrolRadius: 95 },
          { id: 'dun_dusk_f1_3', kind: 'crypt_bell_keeper', x: 790, y: 870, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Choir of Severed Stars',
        spawns: [
          { id: 'dun_dusk_f2_1', kind: 'crimson_phantom', x: 520, y: 600, patrolRadius: 90 },
          { id: 'dun_dusk_f2_2', kind: 'crypt_lantern_wraith', x: 1120, y: 500, patrolRadius: 95 },
          { id: 'dun_dusk_f2_3', kind: 'crimson_wolf_pack', x: 840, y: 920, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Throne of the Duskspire Archivist',
        spawns: [
          { id: 'dun_dusk_f3_1', kind: 'crimson_ghoul', x: 450, y: 630, patrolRadius: 85 },
          { id: 'dun_dusk_boss', kind: 'hollow_archivist', x: 1090, y: 490, patrolRadius: 65 },
        ],
      },
    ],
    rewards: { xpBonus: 980, coinBonus: 460, potionBonus: 4, maxHpBonus: 34, atkBonus: 6, defBonus: 5 },
  },
  {
    id: 'sunken_barrow',
    name: 'Sunken Barrow',
    region: 'Western Fields',
    x: 640,
    y: 2295,
    questTitle: 'Silence the Sunken Barrow',
    questDescription:
      'Descend three mossy crypt floors beneath the Western Fields, clear the Crypt Crawlers and Bone Wisps, and defeat the Barrow Warden.',
    rewardSummary: '+90 Coin, +2 Cordials, +15 Max HP & +3 DEF to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Mossy Antechamber',
        spawns: [
          { id: 'dun_barrow_f1_1', kind: 'crypt_crawler', x: 460, y: 560, patrolRadius: 95 },
          { id: 'dun_barrow_f1_2', kind: 'bone_wisp', x: 1040, y: 420, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Flooded Ossuary Passage',
        spawns: [
          { id: 'dun_barrow_f2a_1', kind: 'crypt_crawler', x: 520, y: 610, patrolRadius: 95 },
          { id: 'dun_barrow_f2a_2', kind: 'bone_wisp', x: 1180, y: 520, patrolRadius: 95 },
          { id: 'dun_barrow_f2a_3', kind: 'ghoul', x: 840, y: 920, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: "Warden's Sepulcher",
        spawns: [
          { id: 'dun_barrow_f2_1', kind: 'crypt_crawler', x: 420, y: 640, patrolRadius: 85 },
          { id: 'dun_barrow_f2_2', kind: 'bone_wisp', x: 1080, y: 620, patrolRadius: 85 },
        ],
        boss: {
          id: 'dun_barrow_boss',
          kind: 'barrow_warden',
          x: 750,
          y: 250,
          introLine:
            'Ancient stone armor grinds awake beneath the blue torches. The Barrow Warden plants its rune-etched halberd before the tomb altar, daring the Hunter and his party to pass!',
        },
      },
    ],
    rewards: { xpBonus: 120, coinBonus: 90, potionBonus: 2, maxHpBonus: 15, defBonus: 3 },
  },
  {
    id: 'watchtower_crypt',
    name: 'Watchtower Crypt',
    region: 'South Downs',
    x: 19400,
    y: 3840,
    questTitle: 'Reclaim the Watchtower Vault',
    questDescription:
      'Explore three subterranean vault floors beneath the South Downs, battle Wandering Phantoms and Crypt Crawlers, and defeat the Ashen Sentinel.',
    rewardSummary: '+110 Coin, +2 Cordials, +4 ATK & +10 Max WP to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Collapsed Garrison',
        spawns: [
          { id: 'dun_watch_f1_1', kind: 'phantom', x: 470, y: 520, patrolRadius: 95 },
          { id: 'dun_watch_f1_2', kind: 'crypt_crawler', x: 1050, y: 580, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Sunken Watch Armory',
        spawns: [
          { id: 'dun_watch_f2a_1', kind: 'crypt_crawler', x: 540, y: 480, patrolRadius: 95 },
          { id: 'dun_watch_f2a_2', kind: 'bone_wisp', x: 1160, y: 640, patrolRadius: 95 },
          { id: 'dun_watch_f2a_3', kind: 'phantom', x: 820, y: 980, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Vault of Embers',
        spawns: [
          { id: 'dun_watch_f2_1', kind: 'crypt_crawler', x: 430, y: 610, patrolRadius: 85 },
          { id: 'dun_watch_f2_2', kind: 'bone_wisp', x: 1070, y: 590, patrolRadius: 85 },
        ],
        boss: {
          id: 'dun_watch_boss',
          kind: 'ashen_sentinel',
          x: 750,
          y: 250,
          introLine:
            'Red embers flare inside a cracked iron visor as the Ashen Sentinel steps from the fallen watchtower vault, guarding the ancient ward-keys with relentless fury!',
        },
      },
    ],
    rewards: { xpBonus: 145, coinBonus: 110, potionBonus: 2, atkBonus: 4, maxMpBonus: 10 },
  },
  {
    id: 'moorland_catacombs',
    name: 'Moorland Catacombs',
    region: 'Northwestern Moors',
    x: 2650,
    y: 680,
    questTitle: 'Purge the Moorland Catacombs',
    questDescription:
      'Brave four deep, sprawling catacomb floors beneath the Northwestern Moors tied to the Memory Plague, and vanquish the Hollow Archivist.',
    rewardSummary: '+140 Coin, +2 Cordials, +5 ATK, +4 DEF, +15 Max HP, +12 Max WP & Archive Clue',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Hall of Faded Seals',
        spawns: [
          { id: 'dun_moor_f1_1', kind: 'bone_wisp', x: 450, y: 540, patrolRadius: 95 },
          { id: 'dun_moor_f1_2', kind: 'crypt_crawler', x: 1060, y: 480, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Gallery of Stolen Names',
        spawns: [
          { id: 'dun_moor_f2_1', kind: 'crypt_crawler', x: 440, y: 590, patrolRadius: 95 },
          { id: 'dun_moor_f2_2', kind: 'bone_wisp', x: 760, y: 450, patrolRadius: 85 },
          { id: 'dun_moor_f2_3', kind: 'phantom', x: 1080, y: 590, patrolRadius: 95 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Vault of Echoing Whispers',
        spawns: [
          { id: 'dun_moor_f3a_1', kind: 'phantom', x: 520, y: 520, patrolRadius: 95 },
          { id: 'dun_moor_f3a_2', kind: 'crypt_crawler', x: 1140, y: 740, patrolRadius: 95 },
          { id: 'dun_moor_f3a_3', kind: 'bone_wisp', x: 820, y: 1060, patrolRadius: 90 },
        ],
      },
      {
        floorNumber: 4,
        subtitle: 'Sanctum of the Archivist',
        spawns: [
          { id: 'dun_moor_f3_1', kind: 'bone_wisp', x: 430, y: 630, patrolRadius: 85 },
          { id: 'dun_moor_f3_2', kind: 'phantom', x: 1070, y: 630, patrolRadius: 85 },
        ],
        boss: {
          id: 'dun_moor_boss',
          kind: 'hollow_archivist',
          x: 750,
          y: 250,
          introLine:
            'Tattered memory-scrolls spiral through the freezing air as the Hollow Archivist raises its glowing lantern staff. "Every forgotten face along the Teyrnas road belongs in my ledger!"',
        },
      },
    ],
    rewards: { xpBonus: 185, coinBonus: 140, potionBonus: 2, maxHpBonus: 15, maxMpBonus: 12, atkBonus: 5, defBonus: 4 },
  },
  {
    id: 'whispering_mausoleum',
    name: 'Whispering Mausoleum',
    region: 'Moorland Graveyard',
    x: 16190,
    y: 3540,
    questTitle: 'Quiet the Whispering Mausoleum',
    questDescription:
      'Descend five sprawling crypt floors beneath the Moorland Graveyard—exploring coffin halls, sarcophagus rooms, and hidden dead ends—and lay the Pale Sovereign to rest.',
    rewardSummary: '+175 Coin, +3 Cordials, +6 ATK, +5 DEF, +20 Max HP & Mausoleum Moonblade',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Hall of Weeping Statues',
        spawns: [
          { id: 'dun_maus_f1_1', kind: 'ghoul', x: 420, y: 520, patrolRadius: 85 },
          { id: 'dun_maus_f1_2', kind: 'bone_wisp', x: 1080, y: 460, patrolRadius: 85 },
          { id: 'dun_maus_f1_3', kind: 'crypt_crawler', x: 760, y: 760, patrolRadius: 80 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Ossuary Wing',
        spawns: [
          { id: 'dun_maus_f2_1', kind: 'bone_wisp', x: 410, y: 360, patrolRadius: 85 },
          { id: 'dun_maus_f2_2', kind: 'crypt_crawler', x: 1120, y: 660, patrolRadius: 85 },
          { id: 'dun_maus_f2_3', kind: 'phantom', x: 740, y: 520, patrolRadius: 85 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Sarcophagus Gallery',
        spawns: [
          { id: 'dun_maus_f3_1', kind: 'crypt_crawler', x: 380, y: 680, patrolRadius: 85 },
          { id: 'dun_maus_f3_2', kind: 'bone_wisp', x: 1090, y: 380, patrolRadius: 85 },
          { id: 'dun_maus_f3_3', kind: 'ghoul', x: 820, y: 760, patrolRadius: 80 },
        ],
      },
      {
        floorNumber: 4,
        subtitle: 'Nave of the Silver Vigil',
        spawns: [
          { id: 'dun_maus_f4a_1', kind: 'phantom', x: 480, y: 520, patrolRadius: 90 },
          { id: 'dun_maus_f4a_2', kind: 'bone_wisp', x: 1160, y: 620, patrolRadius: 90 },
          { id: 'dun_maus_f4a_3', kind: 'crypt_crawler', x: 820, y: 1020, patrolRadius: 85 },
        ],
      },
      {
        floorNumber: 5,
        subtitle: 'Crypt of the Pale Sovereign',
        spawns: [
          { id: 'dun_maus_f4_1', kind: 'bone_wisp', x: 430, y: 620, patrolRadius: 80 },
          { id: 'dun_maus_f4_2', kind: 'phantom', x: 1070, y: 620, patrolRadius: 80 },
        ],
        boss: {
          id: 'dun_maus_boss',
          kind: 'pale_sovereign',
          x: 750,
          y: 250,
          introLine:
            'Candelabras flare icy violet as the grand marble sarcophagus slides open. The Pale Sovereign rises from centuries of vigil, raising a frosted sepulcher blade!',
        },
      },
    ],
    rewards: { xpBonus: 220, coinBonus: 175, potionBonus: 3, maxHpBonus: 20, maxMpBonus: 15, atkBonus: 6, defBonus: 5 },
  },
  {
    id: 'reaver_sanctum',
    name: 'Fog-Crowned Sanctum',
    region: 'Eastern Highlands',
    x: 30540,
    y: 1680,
    questTitle: 'Banish the Fog-Crowned Reaver',
    questDescription:
      'Journey southeast from the northern highway with Sullivan to the Fog-Crowned Sanctum, brave its four sprawling mist-bound halls, and banish the Fog-Crowned Reaver.',
    rewardSummary: '+160 Coin, +3 Cordials, +5 ATK, +4 DEF & +15 Max WP to party',
    floors: [
      {
        floorNumber: 1,
        subtitle: 'Mist-Veiled Antechamber',
        spawns: [
          { id: 'dun_reaver_f1_1', kind: 'phantom', x: 380, y: 420, patrolRadius: 95 },
          { id: 'dun_reaver_f1_2', kind: 'bone_wisp', x: 1080, y: 310, patrolRadius: 95 },
          { id: 'dun_reaver_f1_3', kind: 'bone_wisp', x: 740, y: 690, patrolRadius: 85 },
          { id: 'dun_reaver_f1_4', kind: 'crypt_crawler', x: 340, y: 880, patrolRadius: 90 },
          { id: 'dun_reaver_f1_5', kind: 'phantom', x: 1210, y: 760, patrolRadius: 95 },
          { id: 'dun_reaver_f1_6', kind: 'ghoul', x: 890, y: 920, patrolRadius: 85 },
        ],
      },
      {
        floorNumber: 2,
        subtitle: 'Gallery of Severed Memories',
        spawns: [
          { id: 'dun_reaver_f2a_1', kind: 'phantom', x: 460, y: 360, patrolRadius: 95 },
          { id: 'dun_reaver_f2a_2', kind: 'crypt_crawler', x: 1160, y: 460, patrolRadius: 95 },
          { id: 'dun_reaver_f2a_3', kind: 'bone_wisp', x: 840, y: 910, patrolRadius: 90 },
          { id: 'dun_reaver_f2a_4', kind: 'ghoul', x: 320, y: 780, patrolRadius: 90 },
          { id: 'dun_reaver_f2a_5', kind: 'phantom', x: 1240, y: 860, patrolRadius: 90 },
          { id: 'dun_reaver_f2a_6', kind: 'bone_wisp', x: 760, y: 290, patrolRadius: 85 },
        ],
      },
      {
        floorNumber: 3,
        subtitle: 'Labyrinth of Violet Mist',
        spawns: [
          { id: 'dun_reaver_f3a_1', kind: 'bone_wisp', x: 420, y: 460, patrolRadius: 90 },
          { id: 'dun_reaver_f3a_2', kind: 'phantom', x: 1140, y: 380, patrolRadius: 90 },
          { id: 'dun_reaver_f3a_3', kind: 'ghoul', x: 820, y: 920, patrolRadius: 85 },
          { id: 'dun_reaver_f3a_4', kind: 'crypt_crawler', x: 360, y: 890, patrolRadius: 90 },
          { id: 'dun_reaver_f3a_5', kind: 'phantom', x: 1230, y: 820, patrolRadius: 90 },
          { id: 'dun_reaver_f3a_6', kind: 'bone_wisp', x: 760, y: 540, patrolRadius: 85 },
        ],
      },
      {
        floorNumber: 4,
        subtitle: 'Crown of Severed Echoes',
        spawns: [
          { id: 'dun_reaver_f2_1', kind: 'phantom', x: 390, y: 660, patrolRadius: 85 },
          { id: 'dun_reaver_f2_2', kind: 'bone_wisp', x: 1120, y: 640, patrolRadius: 85 },
          { id: 'dun_reaver_f4_3', kind: 'ghoul', x: 740, y: 820, patrolRadius: 85 },
          { id: 'dun_reaver_f4_4', kind: 'crypt_crawler', x: 420, y: 920, patrolRadius: 85 },
          { id: 'dun_reaver_f4_5', kind: 'phantom', x: 1140, y: 900, patrolRadius: 85 },
        ],
        boss: {
          id: 'dun_reaver_boss',
          kind: 'reaver',
          x: 750,
          y: 250,
          introLine:
            'Violet fog erupts around the fractured altar as Cassian—twisted into the Fog-Crowned Reaver—coalesces in full fury! Sullivan raises his hand beside Brent and Path: "Forgive me, old friend... shatter the crown and let us grant him peace!"',
        },
      },
    ],
    rewards: { xpBonus: 210, coinBonus: 160, potionBonus: 3, atkBonus: 5, defBonus: 4, maxMpBonus: 15 },
  },
];

export const SECRET_BOSS_LOCATION = {
  x: 22600,
  y: 2220,
  region: 'East Misty Overlook',
  name: 'Echoing Rift • The Unremembered',
};

export const ARCHIVE_ENTRIES: ArchiveEntry[] = [
  {
    id: 'plague_milepost_echo',
    category: 'plague',
    title: 'Silver Thread & Weary Echoes',
    source: 'Milepost I Investigation',
    summary:
      "A silver thread from Sullivan's indigo cloak left a gentle, weary memory-echo on Milepost I—contradicting Warden Mael's warrant painting him as a ravenous monster.",
    hint: 'Investigate Milepost I along the foggy road north of the crossroads.',
  },
  {
    id: 'plague_veiled_remnant_nature',
    category: 'plague',
    title: 'True Nature of the Veiled Remnant',
    source: 'Campfire Confidences with Sullivan',
    summary:
      "Sullivan revealed that Veiled Remnant only sip harmless surface echoes of emotion. Someone else—a rogue kinsman—must be stripping travelers' memories bare.",
    hint: 'Share stories at a campfire after Sullivan joins the party.',
  },
  {
    id: 'plague_catacombs_ledger',
    category: 'plague',
    title: "The Hollow Archivist's Ledger",
    source: 'Moorland Catacombs (Floor 3)',
    summary:
      'Inside the deepest chamber of the Moorland Catacombs, the Hollow Archivist hoarded scrolls of names severed by the Memory Plague—proving the affliction was being harvested deliberately.',
    hint: 'Clear all 3 floors of the Moorland Catacombs in the Northwestern Moors.',
  },
  {
    id: 'plague_corvus_source',
    category: 'plague',
    title: "Echoes of the Hollow Sovereign",
    source: 'Northwestern Moors Boss',
    summary:
      "Quieting The Hollow Sovereign freed thousands of stray golden memories across the Northwestern Moors—yet the deeper cause of the Memory Plague remains a mystery Sullivan is determined to solve.",
    hint: 'Challenge The Hollow Sovereign in the far Northwestern Moors.',
  },
  {
    id: 'plague_unremembered_rift',
    category: 'plague',
    title: 'Echoes of The Unremembered',
    source: 'East Misty Overlook • Secret Rift',
    summary:
      "Deep in East Misty Overlook, a weeping convergence of centuries of severed memories took shape as The Unremembered. Quieting it returned lost warmth to Teyrnas's oldest forgotten souls.",
    hint: 'Explore deep into the eastern misty paths of East Misty Overlook.',
  },
  {
    id: 'patron_rival_bounty',
    category: 'patron',
    title: "House Llew's Race for the Quarry",
    source: 'Roadblock Clash with the Llew Brothers',
    summary:
      'Pemberton, Orion, and Hawke Llew are hunting Sullivan for a mysterious capital Patron who demanded a live capture—and paid far beyond normal Road Warden rates.',
    hint: 'Confront the Llew brothers along the upper foggy road.',
  },
  {
    id: 'patron_signet_seal',
    category: 'patron',
    title: 'The Silver-Waxed Signet Ring',
    source: 'Standing Stones Ambush',
    summary:
      "When Pemberton dropped the Patron's contract at the Standing Stones, Hawke froze in shock: the crest wasn't the High Warden's seal—it was their own mother's signet ring.",
    hint: 'Defeat the Llew Brothers ambush beyond the Northern Standing Stones.',
  },
  {
    id: 'patron_lady_elenora',
    category: 'patron',
    title: "Lady Elenora's Desperate Cure",
    source: 'Campfire Revelation • The Patron & The Plague',
    summary:
      "Lady Elenora Llew contracted the Memory Plague and forgot her late husband's face. She hired her own sons to bring back a Veiled Remnant alive hoping Sullivan could restore her memories—a truth Pemberton never even knew.",
    hint: 'Rest and share stories at a campfire once Sullivan has joined your party.',
  },
  {
    id: 'patron_edmund_ashworth',
    category: 'patron',
    title: 'Graham Greaves • The Unannounced Visitor',
    source: 'Llew Family Mansion • Drawing Room',
    summary:
      'Moments after Sullivan failed to banish Lady Elenora\'s Memory Plague, a calm, unpretentious magic user named Graham Greaves—addressed by Lady Llew as "Lord Greaves" (and, when her patience frayed, simply "Gray")—teleported straight into the Drawing Room. Whispered to practice the rare craft of Memory Weaving, his true purpose remains quietly unspoken.',
    hint: 'Speak with Lady Elenora Llew in the Drawing Room of the Llew Family Mansion.',
  },
];

export const FAST_TRAVEL_LOCATIONS: Array<{
  id: string;
  name: string;
  region: string;
  x: number;
  y: number;
  description: string;
}> = [
  {
    id: 'crossroads_shrine',
    name: 'Crossroads Shrine',
    region: 'Lower Highway',
    x: 525,
    y: 3715,
    description: "Warden Mael's lantern shrine and quest board at the start of the foggy road.",
  },
  {
    id: 'sunken_barrow',
    name: 'Sunken Barrow',
    region: 'Western Fields',
    x: 640,
    y: 2380,
    description: 'Ancient 2-floor mossy crypt tucked among the Western Fields.',
  },
  {
    id: 'milepost_one',
    name: 'Milepost I',
    region: 'Lower Foggy Road',
    x: 2780,
    y: 2955,
    description: 'First lantern-post north along the cobblestone highway, just across Briarbrook Bridge.',
  },
  {
    id: 'sable_curio_cart',
    name: "Sable's Curio Cart",
    region: 'Mid-Road Clearing',
    x: 4960,
    y: 3395,
    description: "Sable the Curio-Peddler's lantern-lit cart where Cursed Relics and rare curios are traded for Dusk Marks.",
  },
  {
    id: 'misty_bend',
    name: 'Misty Bend Campfire',
    region: 'Mid-Road',
    x: 5450,
    y: 3045,
    description: 'Warm roadside campfire stones at the bend of the Teyrnas highway.',
  },
  {
    id: 'milepost_two',
    name: 'Milepost II',
    region: 'Heather Ridge',
    x: 9600,
    y: 2120,
    description: 'Mossy lantern-stone high along the winding Heather Ridge highway toward Briarhollow.',
  },
  {
    id: 'briarhollow_village',
    name: 'Briarhollow Village',
    region: 'Mid-Road Town',
    x: 16800,
    y: 2060,
    description: 'Cozy timber-framed village along the foggy road with an inn and herbalist.',
  },
  {
    id: 'watchtower_crypt',
    name: 'Watchtower Crypt',
    region: 'South Downs',
    x: 19400,
    y: 3925,
    description: 'Collapsed 2-floor watchtower vault beneath the South Downs.',
  },
  {
    id: 'whispering_mausoleum',
    name: 'Moorland Graveyard & Mausoleum',
    region: 'Moorland Graveyard',
    x: 16190,
    y: 3630,
    description: 'Sprawling mist-draped graveyard surrounding the 4-floor Whispering Mausoleum.',
  },
  {
    id: 'moorland_catacombs',
    name: 'Moorland Catacombs',
    region: 'Northwestern Moors',
    x: 2650,
    y: 765,
    description: 'Deep 3-floor catacombs tied to the Memory Plague in the northern moors.',
  },
  {
    id: 'nicks_wagon',
    name: "Nick's Merchant Wagon",
    region: 'East Side Road',
    x: 20800,
    y: 3320,
    description: "An eccentric travelling merchant's lantern-lit wagon parked along the East Overlook spur.",
  },
  {
    id: 'east_overlook',
    name: 'East Overlook Campfire',
    region: 'East Misty Overlook',
    x: 20700,
    y: 2980,
    description: 'Quiet overlook camp bordering the misty eastern paths.',
  },
  {
    id: 'standing_stones',
    name: 'Standing Stones Camp',
    region: 'Northern Monoliths',
    x: 29600,
    y: 760,
    description: 'Ancient stone circle high along the northern foggy highway.',
  },
  {
    id: 'reaver_sanctum',
    name: 'Fog-Crowned Sanctum',
    region: 'Eastern Highlands',
    x: 30200,
    y: 1840,
    description: 'Mist-bound highland crypt where the Fog-Crowned Reaver gathers severed echoes.',
  },
  {
    id: 'haunted_manor',
    name: 'Haunted Manor',
    region: 'Far Northern Estate',
    x: 17650,
    y: -1360,
    description: 'Abandoned ancestral estate of House Stellmere, star-loving nobility of the northern reaches, ringed by twisted dead trees and silent gates.',
  },
];

// Gently winding, loop-free cobblestone highway across the 3x-expanded 33600x4700 realm
export const ROAD_WAYPOINTS: Array<{ x: number; y: number }> = [
  { x: 675, y: 3775 },
  { x: 1020, y: 3640 },
  { x: 1520, y: 3440 },
  { x: 2040, y: 3180 },
  { x: 2300, y: 3050 }, // Briarbrook River arched stone bridge
  { x: 2740, y: 2940 }, // Milepost I & West Hollow wagon fork
  { x: 3480, y: 3020 }, // Briarbrook Pond wagon fork
  { x: 4280, y: 3120 }, // South Meadow wagon fork
  { x: 5450, y: 3040 }, // Misty Bend Campfire
  { x: 6850, y: 2740 },
  { x: 8250, y: 2360 },
  { x: 9600, y: 2120 }, // Milepost II (Heather Ridge) & North Ridge wagon fork
  { x: 10800, y: 2260 },
  { x: 11600, y: 2560 }, // Heatherburn Brook arched stone bridge
  { x: 12650, y: 2860 }, // Heather Hollow gentle valley curve & South Hollow wagon fork
  { x: 13900, y: 2960 },
  { x: 15100, y: 2680 }, // Moorland Graveyard wagon fork
  { x: 16150, y: 2320 }, // Llew Roadblock & East Overlook wagon fork
  { x: 16800, y: 2060 }, // Briarhollow Village
  { x: 18100, y: 1820 },
  { x: 19600, y: 1520 },
  { x: 21400, y: 1280 }, // Whispering Ridge trail rejoin
  { x: 22800, y: 1180 }, // Milepost III
  { x: 24400, y: 1420 },
  { x: 26000, y: 1340 },
  { x: 27400, y: 1120 }, // Northern Road Ambush & Eastern Highlands wagon fork
  { x: 28800, y: 920 },
  { x: 29900, y: 740 }, // Standing Stones Camp approach
  { x: 31400, y: 560 }, // Standing Stones
];

// Gently winding cobblestone road branching south from the Fog-Crowned Sanctum crossroads
// all the way through the open southern border fence and off the southern edge of the map
export const SOUTH_COBBLE_GATE_X = 27560;
export const SOUTH_COBBLE_GATE_HALF_WIDTH = 135;
export const SOUTH_CROSSROADS_COBBLE_ROAD: Array<{ x: number; y: number }> = [
  { x: 27400, y: 1120 }, // Attached cleanly to the main highway at the Sanctum crossroads
  { x: 27360, y: 1680 },
  { x: 27520, y: 2320 },
  { x: 27310, y: 3020 },
  { x: 27180, y: 3740 },
  { x: 27340, y: 4480 },
  { x: 27480, y: 5260 }, // Meets the Old Cairn Coast dirt trail
  { x: 27540, y: 5860 },
  { x: 27560, y: 6180 }, // Passes cleanly through the open southern border fence
  { x: 27580, y: 6920 }, // Runs off the southern edge of the map
];

// Branching dirt wagon trails off the main cobblestone highway for wide, rewarding exploration
export const BRANCH_ROADS: Array<Array<{ x: number; y: number }>> = [
  // 0: West Hollow spur branching NW from Milepost I (north of Briarbrook River & clear of starting fence)
  [
    { x: 2740, y: 2940 },
    { x: 2320, y: 2580 },
    { x: 1740, y: 2360 },
    { x: 1220, y: 2140 },
    { x: 880, y: 1820 },
  ],
  // 1: Briarbrook Pond & North Meadow spur branching N past Briarbrook Pond
  [
    { x: 3480, y: 3020 },
    { x: 3440, y: 2680 },
    { x: 3460, y: 2360 },
    { x: 3380, y: 2040 },
    { x: 3180, y: 1720 },
  ],
  // 2: South Meadow spur branching S toward the Southern Downs & Wayside Shrine
  [
    { x: 4280, y: 3120 },
    { x: 4320, y: 3420 },
    { x: 4380, y: 3680 },
    { x: 4480, y: 3920 },
  ],
  // 3: Heather Ridge North Overlook spur branching N from Milepost II toward ancient ruins & lorestone
  [
    { x: 9600, y: 2120 },
    { x: 9780, y: 1780 },
    { x: 10020, y: 1440 },
    { x: 10240, y: 1140 },
  ],
  // 4: Heather Hollow South Downs spur branching S from Heather Hollow toward hidden field chest & abbey trail
  [
    { x: 12650, y: 2860 },
    { x: 12820, y: 3220 },
    { x: 13040, y: 3560 },
    { x: 13260, y: 3820 },
  ],
  // 5: Moorland Graveyard spur branching SE toward the Whispering Mausoleum
  [
    { x: 15100, y: 2680 },
    { x: 15540, y: 2940 },
    { x: 15980, y: 3220 },
  ],
  // 6: East Misty Overlook spur branching SE from Briarhollow approach across Mistvale Creek to Nick's Wagon
  [
    { x: 16150, y: 2320 },
    { x: 17450, y: 2640 },
    { x: 18750, y: 2880 },
    { x: 19800, y: 2880 }, // Mistvale Creek stone bridge
    { x: 20700, y: 2820 },
  ],
  // 7: Upper Whispering Ridge scenic arc branching N from Briarhollow past Morwen & Elder's Spring
  [
    { x: 16800, y: 2060 },
    { x: 16460, y: 1460 },
    { x: 16600, y: 820 },
    { x: 18400, y: 780 },
    { x: 20100, y: 960 },
    { x: 21400, y: 1280 },
  ],
  // 8: Eastern Highlands spur branching SE from the northern highway to the Fog-Crowned Sanctum
  [
    { x: 27400, y: 1120 },
    { x: 28450, y: 1360 },
    { x: 29400, y: 1580 },
    { x: 30200, y: 1760 },
  ],
  // 9: Misty Bend North Pinewood track branching N into the wide northern meadows
  [
    { x: 6850, y: 2740 },
    { x: 6720, y: 2320 },
    { x: 6420, y: 1860 },
    { x: 6040, y: 1420 },
    { x: 5620, y: 1080 },
  ],
  // 10: Misty Bend South Moor track branching SE across the southern downs
  [
    { x: 6850, y: 2740 },
    { x: 7260, y: 3180 },
    { x: 7840, y: 3560 },
    { x: 8560, y: 3820 },
    { x: 9380, y: 3920 },
  ],
  // 11: Heather Valley North Glade path branching N into the rolling ridge
  [
    { x: 13900, y: 2960 },
    { x: 13780, y: 2480 },
    { x: 13520, y: 1980 },
    { x: 13160, y: 1520 },
    { x: 12720, y: 1140 },
  ],
  // 12: Mistvale South Moorland wagon trail extending SE from Nick's Wagon clearing
  [
    { x: 20700, y: 2820 },
    { x: 21850, y: 3180 },
    { x: 23150, y: 3460 },
    { x: 24500, y: 3420 },
    { x: 25750, y: 3080 },
  ],
  // 13: Northern Highway South Moor spur branching S from the eastern highway toward the lower downs
  [
    { x: 24400, y: 1420 },
    { x: 24680, y: 1940 },
    { x: 25140, y: 2420 },
    { x: 25750, y: 3080 },
  ],
  // 14: Far Eastern Highland Lookout track winding SE from the Sanctum ridge
  [
    { x: 30200, y: 1760 },
    { x: 30920, y: 2220 },
    { x: 31580, y: 2740 },
    { x: 32080, y: 3320 },
  ],
  // 15: Northern Mistwood Reach loop winding north from Misty Bend into the high pinewood ridge and back to Heather Valley
  [
    { x: 5620, y: 1080 },
    { x: 6480, y: 220 },
    { x: 7750, y: -620 },
    { x: 9350, y: -1240 },
    { x: 11100, y: -820 },
    { x: 12280, y: 120 },
    { x: 12720, y: 1140 },
  ],
  // 16: Briarhollow Northern Highlands ridge road arching above Whispering Ridge
  [
    { x: 16600, y: 820 },
    { x: 16850, y: -120 },
    { x: 17650, y: -880 },
    { x: 19050, y: -620 },
    { x: 19850, y: 180 },
    { x: 20100, y: 960 },
  ],
  // 16b: Far North Haunted Manor estate lane branching north from the Briarhollow Highlands ridge
  [
    { x: 17650, y: -880 },
    { x: 17650, y: -1120 },
    { x: 17650, y: -1380 },
  ],
  // 17: Starfall Ridge northern highland circuit north of the Eastern Highway
  [
    { x: 24400, y: 1420 },
    { x: 24950, y: 220 },
    { x: 25850, y: -820 },
    { x: 27150, y: -1320 },
    { x: 28650, y: -760 },
    { x: 29600, y: 180 },
    { x: 30300, y: 680 },
  ],
  // 18: Whispering Fen southern marshland loop branching south from Misty Bend South Moor
  [
    { x: 7840, y: 3560 },
    { x: 7720, y: 4580 },
    { x: 8320, y: 5680 },
    { x: 9620, y: 5820 },
    { x: 10640, y: 4920 },
    { x: 9380, y: 3920 },
  ],
  // 19: Sunlit Hollows southern valley road sweeping south of the Moorland Graveyard to East Overlook
  [
    { x: 16800, y: 3940 },
    { x: 17220, y: 5040 },
    { x: 18480, y: 5980 },
    { x: 20120, y: 5760 },
    { x: 21380, y: 4860 },
    { x: 21850, y: 3180 },
  ],
  // 20: Old Cairn Coast southern track looping south of the Eastern Moor
  [
    { x: 25750, y: 3080 },
    { x: 26350, y: 4220 },
    { x: 27480, y: 5380 },
    { x: 28960, y: 5220 },
    { x: 30140, y: 4180 },
    { x: 30920, y: 2220 },
  ],
];

export interface OverworldRiverDefinition {
  name: string;
  width: number;
  seed: number;
  points: Array<{ x: number; y: number }>;
}

export interface OverworldPondDefinition {
  id?: string;
  name?: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
  flipX?: boolean;
  angle?: number;
  tint?: number;
  lobes: Array<{ dx: number; dy: number; rx: number; ry: number }>;
}

// Organic winding watercolor rivers flowing across Teyrnas (shared by OverworldScene & World Map)
export const OVERWORLD_RIVERS: OverworldRiverDefinition[] = [
  {
    name: 'Briarbrook River',
    width: 56,
    seed: 1.7,
    points: [
      { x: -120, y: 2630 },
      { x: 340, y: 2575 },
      { x: 760, y: 2665 },
      { x: 1180, y: 2600 },
      { x: 1580, y: 2680 },
      { x: 1960, y: 2675 },
      { x: 2150, y: 2850 },
      { x: 2300, y: 3050 }, // Main road stone bridge crossing
      { x: 2520, y: 3220 },
      { x: 2675, y: 3410 },
      { x: 2720, y: 3600 },
      { x: 2690, y: 3860 },
      { x: 2610, y: 4140 },
      { x: 2540, y: 4540 },
      { x: 2480, y: 4980 }, // Runs cleanly off the southern border
    ],
  },
  {
    name: 'Heatherburn Brook',
    width: 50,
    seed: 3.1,
    points: [
      { x: 11080, y: -1950 }, // Runs cleanly off the expanded northern border
      { x: 11160, y: -1260 },
      { x: 11220, y: -620 },
      { x: 11260, y: -60 },
      { x: 11380, y: 620 },
      { x: 11520, y: 1280 },
      { x: 11480, y: 1940 },
      { x: 11600, y: 2560 }, // Main road arched stone bridge crossing in Heather Valley
      { x: 11720, y: 3180 },
      { x: 11640, y: 3820 },
      { x: 11540, y: 4520 },
      { x: 11420, y: 5280 },
      { x: 11320, y: 6020 },
      { x: 11240, y: 6720 }, // Runs cleanly off the expanded southern border
    ],
  },
  {
    name: 'Mistvale Creek',
    width: 50,
    seed: 4.3,
    points: [
      { x: 23820, y: 2420 }, // Flows naturally out of Mistvale Spring Pool
      { x: 22600, y: 2465 },
      { x: 21400, y: 2520 },
      { x: 20450, y: 2585 },
      { x: 19880, y: 2640 },
      { x: 19800, y: 2880 }, // East Overlook stone bridge crossing
      { x: 19820, y: 3160 },
      { x: 19900, y: 3420 },
      { x: 19920, y: 3640 },
      { x: 19980, y: 3840 }, // South Downs stone bridge crossing
      { x: 20060, y: 4160 },
      { x: 20120, y: 4760 },
      { x: 20210, y: 5460 },
      { x: 20290, y: 6160 },
      { x: 20360, y: 6820 }, // Runs cleanly off the expanded southern border
    ],
  },
];

// Natural spring headwater pond where Mistvale Creek rises
export const OVERWORLD_SPRING_POND: OverworldPondDefinition = {
  id: 'mistvale_spring_pool',
  name: 'Mistvale Spring Pool',
  x: 23880,
  y: 2420,
  rx: 170,
  ry: 98,
  tint: 0xf2f7fc,
  lobes: [
    { dx: -54, dy: -14, rx: 108, ry: 66 },
    { dx: 54, dy: 12, rx: 104, ry: 64 },
    { dx: 10, dy: -26, rx: 90, ry: 54 },
  ],
};

// Named hand-drawn watercolor fishing ponds (shared by OverworldScene & World Map)
export const OVERWORLD_FISHING_PONDS: Array<Required<OverworldPondDefinition>> = [
  {
    id: 'briarbrook_pond',
    name: 'Briarbrook Pond',
    x: 3180,
    y: 2400,
    rx: 138,
    ry: 78,
    flipX: false,
    angle: -3,
    tint: 0xffffff,
    lobes: [
      { dx: -44, dy: -14, rx: 92, ry: 58 },
      { dx: 48, dy: 10, rx: 88, ry: 54 },
      { dx: 8, dy: -26, rx: 74, ry: 46 },
    ],
  },
  {
    id: 'misty_moor_pool',
    name: 'Misty Moor Pool',
    x: 1880,
    y: 1780,
    rx: 146,
    ry: 82,
    flipX: true,
    angle: 4,
    tint: 0xf1f6fb,
    lobes: [
      { dx: -52, dy: 12, rx: 90, ry: 56 },
      { dx: 46, dy: -16, rx: 94, ry: 58 },
      { dx: -6, dy: 24, rx: 78, ry: 46 },
    ],
  },
  {
    id: 'whispering_reed_pond',
    name: 'Whispering Reed Pond',
    x: 18900,
    y: 3580,
    rx: 150,
    ry: 84,
    flipX: false,
    angle: 2,
    tint: 0xf8f5eb,
    lobes: [
      { dx: -48, dy: -12, rx: 96, ry: 58 },
      { dx: 52, dy: 14, rx: 92, ry: 56 },
      { dx: 12, dy: -24, rx: 82, ry: 48 },
    ],
  },
];

// Rare shimmering riverbank fishing spots (3 west of the Watchpost Gate, 1 east; clear of bridges, roads & trees)
export const OVERWORLD_RARE_RIVER_SPOTS: OverworldRareRiverSpot[] = [
  {
    id: 'sunlit_willow_eddy',
    name: 'Sunlit Willow Eddy',
    riverIndex: 0,
    targetX: 2690,
    targetY: 3860,
    preferredSideDir: { dx: 1, dy: 0 },
    region: 'west',
    accentTint: 0x8de2f2,
  },
  {
    id: 'heather_shallows_bend',
    name: 'Heather Shallows Bend',
    riverIndex: 1,
    targetX: 11660,
    targetY: 3680,
    preferredSideDir: { dx: 1, dy: 0 },
    region: 'west',
    accentTint: 0x9ce8d6,
  },
  {
    id: 'silver_reed_bend',
    name: 'Silver-Reed Bend',
    riverIndex: 2,
    targetX: 20090,
    targetY: 4460,
    preferredSideDir: { dx: 1, dy: 0 },
    region: 'west',
    accentTint: 0x8cd6f0,
  },
  {
    id: 'moonpearl_headwaters',
    name: 'Moonpearl Headwaters',
    riverIndex: 2,
    targetX: 23420,
    targetY: 2435,
    preferredSideDir: { dx: 0, dy: -1 },
    region: 'east',
    accentTint: 0xf5df9b,
  },
];

// Weathered wooden wayposts & lantern cairns placed at each wagon-trail fork to spark curiosity off the main road
export const WAGON_TRAIL_SIGNPOSTS: Array<{
  id: string;
  x: number;
  y: number;
  dirX: number;
  dirY: number;
  label: string;
  inscription: string;
  glowColor: number;
}> = [
  {
    id: 'sign_west_hollow',
    x: 2645,
    y: 2820,
    dirX: -0.78,
    dirY: -0.62,
    label: '↖ West Hollow Wagon Trail',
    inscription:
      'A mossy cedar sign-arrow points northwest down the rutted wagon track:\n\n"WEST HOLLOW — OLD WILLOW STASH, SUNKEN BARROW & LANTERN SHRINE."\nFresh wheel ruts vanish into silver clover—and a faint amber candle-glow flickers beyond the trees.',
    glowColor: 0xffd890,
  },
  {
    id: 'sign_briarbrook_pond',
    x: 3560,
    y: 2890,
    dirX: -0.08,
    dirY: -0.99,
    label: '↑ Briarbrook Pond & Ruins',
    inscription:
      'A tilted plank nailed to a mossy stake reads in faded charcoal:\n\n"BRIARBROOK POND — GOOD TROUT BITE. KEEP NORTH FOR THE SUNKEN WAYSTATION ARCH."\nSilver mist curls lazily off the water to the north.',
    glowColor: 0x9cd8f5,
  },
  {
    id: 'sign_south_meadow',
    x: 4195,
    y: 3255,
    dirX: 0.14,
    dirY: 0.99,
    label: '↓ South Downs Trail',
    inscription:
      'Carved neatly into weathered oak beside the southern wagon ruts:\n\n"SOUTH DOWNS WAYSIDE SHRINE — A WARM CANDLE FOR WEARY FEET."\nThe scent of wild briarberries drifts up from the lower meadow.',
    glowColor: 0xffcf88,
  },
  {
    id: 'sign_heather_ridge_north',
    x: 9740,
    y: 1995,
    dirX: 0.48,
    dirY: -0.88,
    label: '↗ Highland Lore Stone',
    inscription:
      'An ancient slate marker beside the northern wagon spur bears a weathered Traveler\'s Guild rune:\n\n"HIGHLAND RISE — SILVER-ETCHED LORE STONE & WAYFARER\'S CHEST."\nA pale indigo hum drifts down from the grassy ridge.',
    glowColor: 0xb8ceff,
  },
  {
    id: 'sign_heather_hollow_south',
    x: 12785,
    y: 2995,
    dirX: 0.42,
    dirY: 0.91,
    label: '↘ Rolling South Fields',
    inscription:
      'A battered Warden supply-post leans over the southern wagon track:\n\n"OLD PATROL CACHE LOST IN THE TALL GRASS — WATCH FOR WOLF TRACKS."\nSomeone tied a strip of crimson cloth to the post as a trail marker.',
    glowColor: 0xffc680,
  },
  {
    id: 'sign_moorland_graveyard',
    x: 15240,
    y: 2815,
    dirX: 0.78,
    dirY: 0.62,
    label: '↘ Moorland Graveyard',
    inscription:
      'An iron-banded signpost half-swallowed by ivy warns travelers heading southeast:\n\n"MOORLAND GRAVEYARD & WHISPERING MAUSOLEUM — TREAD SOFTLY AFTER DUSK."\nDistant lantern-light glimmers between mossy stone pillars.',
    glowColor: 0x98b8ff,
  },
  {
    id: 'sign_east_overlook',
    x: 16680,
    y: 2315,
    dirX: 0.92,
    dirY: 0.39,
    label: '→ East Overlook & Peddler',
    inscription:
      'Scrawled in bright chalk over an old bridge-post:\n\n"NICK\'S WAGON OVER MISTVALE BRIDGE — WARM KETTLE, RARE WARES & ODD JOBS! (Heh-heh!)"\nThe faint chime of hanging brass lanterns carries on the eastern breeze.',
    glowColor: 0xffe094,
  },
  {
    id: 'sign_whispering_ridge',
    x: 16655,
    y: 1865,
    dirX: -0.25,
    dirY: -0.97,
    label: '↑ Whispering Ridge Trail',
    inscription:
      'A slender birch signpost at the northern edge of Briarhollow reads:\n\n"WHISPERING RIDGE — ELDER\'S ELIXIR SPRING & HIGH MOOR OVERLOOK."\nSilvery wisps drift silently up the hillside path.',
    glowColor: 0xbcd4ff,
  },
  {
    id: 'sign_eastern_highlands',
    x: 27620,
    y: 1245,
    dirX: 0.92,
    dirY: 0.39,
    label: '↘ Fog-Crowned Sanctum',
    inscription:
      'A frost-rimmed waystone stands where the highland wagon track splits southeast:\n\n"EASTERN HIGHLANDS — FOG-CROWNED SANCTUM & OLD TOME LECTERN."\nCold violet mist spills lazily across the wheel ruts.',
    glowColor: 0xc29cff,
  },
];

export const OVERWORLD_SPAWNS: OverworldEnemySpawn[] = [
  // Walled Crossroads Starting Zone spawns (4 Ghouls & 4 Phantoms — compact starting pasture; respawn after ~2.5 min)
  { id: 'start_zone_ghoul_1', kind: 'ghoul', x: 1080, y: 3620, patrolRadius: 75, patrolSpeed: 38 },
  { id: 'start_zone_ghoul_2', kind: 'ghoul', x: 1580, y: 3920, patrolRadius: 78, patrolSpeed: 38 },
  { id: 'start_zone_ghoul_3', kind: 'ghoul', x: 880, y: 4180, patrolRadius: 76, patrolSpeed: 40 },
  { id: 'start_zone_ghoul_4', kind: 'ghoul', x: 360, y: 3220, patrolRadius: 74, patrolSpeed: 38 },
  { id: 'start_zone_phantom_1', kind: 'phantom', x: 1460, y: 3020, patrolRadius: 78, patrolSpeed: 42 },
  { id: 'start_zone_phantom_2', kind: 'phantom', x: 1180, y: 4040, patrolRadius: 80, patrolSpeed: 42 },
  { id: 'start_zone_phantom_3', kind: 'phantom', x: 860, y: 2980, patrolRadius: 76, patrolSpeed: 42 },
  { id: 'start_zone_phantom_4', kind: 'phantom', x: 1720, y: 3580, patrolRadius: 76, patrolSpeed: 44 },

  // Main foggy road spawns spaced naturally across the 3x-length highway (well clear of Briarhollow Village at 16800, 2000)
  { id: 'ghoul_south', kind: 'ghoul', x: 2150, y: 3340, patrolRadius: 88, patrolSpeed: 42 },
  { id: 'ghoul_mid', kind: 'ghoul', x: 3920, y: 3070, patrolRadius: 95, patrolSpeed: 45 },
  { id: 'ghoul_misty_bend_east', kind: 'ghoul', x: 7450, y: 2560, patrolRadius: 95, patrolSpeed: 45 },
  { id: 'ghoul_heather_valley', kind: 'ghoul', x: 12950, y: 2880, patrolRadius: 92, patrolSpeed: 45 },
  { id: 'phantom_heather_rise', kind: 'phantom', x: 14650, y: 2790, patrolRadius: 92, patrolSpeed: 48 },
  { id: 'phantom_bend', kind: 'phantom', x: 18850, y: 1680, patrolRadius: 100, patrolSpeed: 50 },
  { id: 'phantom_stones', kind: 'phantom', x: 21850, y: 1240, patrolRadius: 100, patrolSpeed: 52 },
  { id: 'phantom_high_road', kind: 'phantom', x: 25250, y: 1380, patrolRadius: 100, patrolSpeed: 52 },
  { id: 'phantom_sanctum_trail', kind: 'phantom', x: 29100, y: 1520, patrolRadius: 95, patrolSpeed: 52 },

  // Moorland Graveyard roaming undead surrounding the Whispering Mausoleum (centered at 16190, 3540)
  { id: 'graveyard_ghoul_west', kind: 'ghoul', x: 15930, y: 3440, patrolRadius: 74, patrolSpeed: 44 },
  { id: 'graveyard_phantom_east', kind: 'phantom', x: 16440, y: 3420, patrolRadius: 78, patrolSpeed: 48 },
  { id: 'graveyard_ghoul_south', kind: 'ghoul', x: 16020, y: 3740, patrolRadius: 76, patrolSpeed: 45 },
  { id: 'graveyard_phantom_se', kind: 'phantom', x: 16400, y: 3730, patrolRadius: 76, patrolSpeed: 50 },

  // Branching wagon-trail spawns
  { id: 'ghoul_west_branch', kind: 'ghoul', x: 1640, y: 2440, patrolRadius: 90, patrolSpeed: 44 },
  { id: 'ghoul_west_hollow_deep', kind: 'ghoul', x: 1040, y: 2010, patrolRadius: 78, patrolSpeed: 46 },
  { id: 'ghoul_east_overlook', kind: 'ghoul', x: 17900, y: 2740, patrolRadius: 88, patrolSpeed: 45 },
  { id: 'phantom_east_branch', kind: 'phantom', x: 19050, y: 2880, patrolRadius: 95, patrolSpeed: 50 },
  { id: 'ghoul_east_overlook_deep', kind: 'ghoul', x: 20450, y: 2840, patrolRadius: 74, patrolSpeed: 46 },

  // Open-field roaming specters & optional Moorland Boss across the 3x-length moors
  { id: 'ghoul_nw_meadow', kind: 'ghoul', x: 4600, y: 1560, patrolRadius: 120, patrolSpeed: 44 },
  { id: 'phantom_nw_ruins', kind: 'phantom', x: 8400, y: 1120, patrolRadius: 115, patrolSpeed: 48 },
  { id: 'mist_sovereign_nw', kind: 'mist_sovereign', x: 5800, y: 660, patrolRadius: 85, patrolSpeed: 46 },
  { id: 'ghoul_se_downs', kind: 'ghoul', x: 6400, y: 3720, patrolRadius: 115, patrolSpeed: 44 },
  { id: 'ghoul_se_abbey', kind: 'ghoul', x: 21800, y: 3760, patrolRadius: 115, patrolSpeed: 46 },
  { id: 'phantom_se_meadow', kind: 'phantom', x: 23800, y: 2240, patrolRadius: 115, patrolSpeed: 50 },

  // Roaming Moorland Wolf Packs across the wide open outer fields (2–3 wolves per encounter)
  { id: 'wolf_pack_west_fields', kind: 'wolf_pack', x: 1280, y: 2420, patrolRadius: 120, patrolSpeed: 58 },
  { id: 'wolf_pack_nw_moors', kind: 'wolf_pack', x: 3400, y: 1180, patrolRadius: 130, patrolSpeed: 60 },
  { id: 'wolf_pack_highlands', kind: 'wolf_pack', x: 11200, y: 860, patrolRadius: 130, patrolSpeed: 62 },
  { id: 'wolf_pack_south_downs', kind: 'wolf_pack', x: 9200, y: 3920, patrolRadius: 125, patrolSpeed: 58 },
  { id: 'wolf_pack_se_downs', kind: 'wolf_pack', x: 20850, y: 4620, patrolRadius: 130, patrolSpeed: 60 },
  { id: 'wolf_pack_far_east', kind: 'wolf_pack', x: 26400, y: 2960, patrolRadius: 130, patrolSpeed: 62 },

  // Expanded Northern Highlands & Southern Fenlands roaming encounters
  { id: 'ghoul_mistwood_north', kind: 'ghoul', x: 7600, y: -480, patrolRadius: 115, patrolSpeed: 46 },
  { id: 'wolf_pack_mistwood_ridge', kind: 'wolf_pack', x: 9650, y: -1120, patrolRadius: 135, patrolSpeed: 62 },
  // Haunted Manor rear courtyard graveyard patrolling phantoms (north of HAUNTED_MANOR_CENTER at 17650, -1580)
  { id: 'manor_graveyard_phantom_west', kind: 'phantom', x: 17405, y: -2120, patrolRadius: 68, patrolSpeed: 44 },
  { id: 'manor_graveyard_phantom_east', kind: 'phantom', x: 17895, y: -2115, patrolRadius: 68, patrolSpeed: 46 },
  { id: 'manor_graveyard_phantom_north', kind: 'phantom', x: 17650, y: -2255, patrolRadius: 76, patrolSpeed: 45 },
  { id: 'phantom_starfall_west', kind: 'phantom', x: 25700, y: -740, patrolRadius: 125, patrolSpeed: 54 },
  { id: 'wolf_pack_starfall_crest', kind: 'wolf_pack', x: 27900, y: -1160, patrolRadius: 135, patrolSpeed: 64 },
  { id: 'ghoul_whispering_fen_w', kind: 'ghoul', x: 8250, y: 5380, patrolRadius: 115, patrolSpeed: 46 },
  { id: 'phantom_whispering_fen_e', kind: 'phantom', x: 9850, y: 5520, patrolRadius: 115, patrolSpeed: 50 },
  { id: 'wolf_pack_sunlit_hollows', kind: 'wolf_pack', x: 18600, y: 5720, patrolRadius: 130, patrolSpeed: 60 },
  { id: 'ghoul_sunlit_hollows_e', kind: 'ghoul', x: 20450, y: 5380, patrolRadius: 120, patrolSpeed: 48 },
  { id: 'phantom_cairn_coast', kind: 'phantom', x: 28100, y: 5220, patrolRadius: 125, patrolSpeed: 54 },

  // Bramble Stalkers roaming open unpopulated woodland glades & moorland clearings
  { id: 'bramble_nw_heather_glade', kind: 'bramble_stalker', x: 4200, y: 240, patrolRadius: 125, patrolSpeed: 48 },
  { id: 'bramble_nw_pine_hollow', kind: 'bramble_stalker', x: 5850, y: -340, patrolRadius: 125, patrolSpeed: 50 },
  { id: 'bramble_mistwood_east_glade', kind: 'bramble_stalker', x: 13450, y: -680, patrolRadius: 130, patrolSpeed: 50 },
  { id: 'bramble_north_meadow_thicket', kind: 'bramble_stalker', x: 14800, y: 520, patrolRadius: 125, patrolSpeed: 48 },
  { id: 'bramble_sw_moss_hollow', kind: 'bramble_stalker', x: 4450, y: 4180, patrolRadius: 125, patrolSpeed: 46 },
  { id: 'bramble_sw_fen_edge', kind: 'bramble_stalker', x: 6100, y: 4880, patrolRadius: 125, patrolSpeed: 48 },
  { id: 'bramble_south_central_downs', kind: 'bramble_stalker', x: 13400, y: 4650, patrolRadius: 130, patrolSpeed: 50 },
  { id: 'bramble_south_briar_clearing', kind: 'bramble_stalker', x: 15150, y: 5480, patrolRadius: 130, patrolSpeed: 50 },
  { id: 'bramble_east_highland_ridge', kind: 'bramble_stalker', x: 22800, y: -520, patrolRadius: 130, patrolSpeed: 52 },
  { id: 'bramble_east_wild_thicket', kind: 'bramble_stalker', x: 24600, y: 960, patrolRadius: 130, patrolSpeed: 52 },
  { id: 'bramble_se_open_moors', kind: 'bramble_stalker', x: 24200, y: 4650, patrolRadius: 130, patrolSpeed: 52 },

  // Optional Overworld Boss Fights in the spacious open regions east of Watchpost Gate (Lv. 6–10)
  { id: 'opt_boss_east_downs_warden', kind: 'barrow_warden', x: 24980, y: 3720, patrolRadius: 140, patrolSpeed: 42 },
  { id: 'opt_boss_starfall_archivist', kind: 'hollow_archivist', x: 27860, y: -640, patrolRadius: 150, patrolSpeed: 46 },
  { id: 'opt_boss_highland_sentinel', kind: 'ashen_sentinel', x: 31820, y: 2680, patrolRadius: 155, patrolSpeed: 44 },
  { id: 'opt_boss_cairn_stag', kind: 'dusk_stag', x: 31240, y: 5180, patrolRadius: 165, patrolSpeed: 52 },
];

export const ROADSIDE_CAMPFIRES: OverworldCampfire[] = [
  { id: 'camp_crossroads_board', name: 'Crossroads Campfire', x: 500, y: 3825 },
  { id: 'camp_lower_fork', name: 'Misty Bend Campfire', x: 5450, y: 2895 },
  { id: 'camp_heather_hollow_trail', name: 'Heather Hollow Trail Camp', x: 13240, y: 3360 },
  { id: 'camp_mistvale_crossing', name: 'Mistvale Crossing Camp', x: 18580, y: 2680 },
  { id: 'camp_whispering_ridge', name: 'Whispering Ridge Trail Camp', x: 19250, y: 690 },
  { id: 'camp_eastern_milepost', name: 'Eastern Heather Campfire', x: 24420, y: 1620 },
  { id: 'camp_mistwood_reach', name: 'Mistwood Ridge Campfire', x: 9380, y: -1020 },
  { id: 'camp_starfall_crest', name: 'Starfall Ridge Campfire', x: 27180, y: -1080 },
  { id: 'camp_sunlit_hollows', name: 'Sunlit Hollows Campfire', x: 18520, y: 5760 },
];

export interface PaintedRealmLoreEntry {
  id: 'sagehollow_vault' | 'briarwood_hollow' | 'mossveil_catacomb';
  title: string;
  regionLabel: string;
  levelTag: string;
  introBeat: string;
  clearBeat: string;
  componentName: string;
  discoveredSummary: string;
  clearedSummary: string;
  journalDiscoveredNote: string;
  journalClearedNote: string;
  undiscoveredHint: string;
}

export const PAINTED_REALM_LORE_ENTRIES: PaintedRealmLoreEntry[] = [
  {
    id: 'sagehollow_vault',
    title: 'Sagehollow Cavern',
    regionLabel: 'Southern Road • Western Quarry Cut',
    levelTag: 'Lv. 10–11',
    introBeat: 'proto_realm_intro_cavern',
    clearBeat: 'llew_story_comp_capacitor',
    componentName: 'Aether-Quartz Capacitor',
    discoveredSummary:
      'Carved beneath the western bluffs of the Southern Road, Sagehollow Cavern is an old quarry-engineered vault lit by amber wall sconces and veined with singing amethyst and pale quartz. Cool subterranean drafts chime through the crystal galleries, past collapsed sluice grottos and a luminous mineral spring that mends weary travelers.',
    clearedSummary:
      'Deep within the Resonance Sanctum of Sagehollow Cavern, its crystalline guardian drew surging harmonics from the amethyst seams. Quieting the vault yielded the intact Aether-Quartz Capacitor needed for Finch\'s Ward-Breaker Prototype, leaving the singing galleries calm once more.',
    journalDiscoveredNote:
      'Sagehollow Cavern — Explored the torchlit amethyst and quartz galleries beneath the western Southern Road bluffs, discovering old quarry survey lanterns and a luminous mineral spring.',
    journalClearedNote:
      'Sagehollow Cavern Cleared — Quieted the Resonance Sanctum guardian and recovered the Aether-Quartz Capacitor for Finch\'s workshop prototype.',
    undiscoveredHint:
      'Search the western cliffs off the Southern Road for the torchlit mouth of Sagehollow Cavern (Lv. 10–11).',
  },
  {
    id: 'briarwood_hollow',
    title: 'Briarwood Overgrown Hollow',
    regionLabel: 'Southern Road • Eastern Timberland',
    levelTag: 'Lv. 12–14',
    introBeat: 'proto_realm_intro_hollow',
    clearBeat: 'llew_story_comp_core',
    componentName: 'Verdant Resonance Core',
    discoveredSummary:
      'Hidden behind braided oak roots east of the highway, Briarwood Overgrown Hollow opens into a hushed cathedral of dappled emerald sunlight, mossy stone arches, and wild briar thickets. Old wayfarer cairns and a clear forest spring nestle among the roots, while territorial woodland beasts prowl the fern-draped glades.',
    clearedSummary:
      'At the heart of the root-woven glade, an ancient Sovereign of the Overgrown Hollow nested around a pulsing knot of living amber-green crystal. Besting it freed the Verdant Resonance Core, restoring quiet balance to the emerald canopy.',
    journalDiscoveredNote:
      'Briarwood Overgrown Hollow — Ventured beneath the braided oak roots east of the Southern Road into sunlit emerald glades, moss-clad cairns, and a soothing woodland spring.',
    journalClearedNote:
      'Briarwood Overgrown Hollow Cleared — Overcame the Sovereign of the Overgrown Hollow and claimed the Verdant Resonance Core.',
    undiscoveredHint:
      'Follow the eastern forest trail off the Southern Road to uncover Briarwood Overgrown Hollow (Lv. 12–14).',
  },
  {
    id: 'mossveil_catacomb',
    title: 'Mossveil Sunken Ruin',
    regionLabel: 'Southern Road • Far South Cliffside',
    levelTag: 'Lv. 14–16',
    introBeat: 'proto_realm_intro_ruin',
    clearBeat: 'llew_story_comp_coil',
    componentName: 'Null-Silver Tuning Coil',
    discoveredSummary:
      'Sunk into the sea-slate slopes near the southern cliffs, Mossveil Sunken Ruin is a half-drowned relic of older watch-builders—its rain-slick flagstones, crumbling colonnades, and silent cistern veiled in dripping curtains of pale moss and cold teal lantern light.',
    clearedSummary:
      'Beyond the drowned pillared halls, the Spire Sanctum guarded a precision-wound Null-Silver Tuning Coil tuned to coastal ward-harmonics. Defeating the sanctum\'s sentinel secured the final component for Finch\'s Ward-Breaker Prototype.',
    journalDiscoveredNote:
      'Mossveil Sunken Ruin — Descended into the moss-draped, teal-lit colonnades and sunken cistern carved into the far southern cliffs.',
    journalClearedNote:
      'Mossveil Sunken Ruin Cleared — Conquered the Spire Sanctum guardian and retrieved the Null-Silver Tuning Coil.',
    undiscoveredHint:
      'Explore the sea-slate cliffs near the lower Southern Road to locate Mossveil Sunken Ruin (Lv. 14–16).',
  },
];

export const OVERWORLD_RELICS: OverworldRelic[] = [
  {
    id: 'moonlit_wardstone',
    name: 'Moonlit Wardstone',
    region: 'West Hollow',
    x: 860,
    y: 1760,
    textureKey: 'prop_wardstone',
    summary: 'West Hollow — Recovered the Moonlit Wardstone (+2 Party DEF, +1 Cordial, +25 Coin).',
    discoveryText:
      'Half-buried beneath mossy roots in the West Hollow clearing rests a hand-carved Moonlit Wardstone—an old Hunter talisman etched with warm silver-gold sigils that still hum against the mist.',
    pathComment:
      'Path examines the glowing runes with quiet wonder: "Old road-warden craft, Cutlass! Carrying this stone steadies the air around all of us—even the ghouls won\'t bite as hard." (+2 Party DEF, +1 Traveler\'s Cordial, +25 Coin)',
    sullivanComment:
      'Sullivan traces the silver sigil lightly: "A kindly ward—woven to shelter travelers rather than bind them. Hold it close, Brent; its memory is warm." (+2 Party DEF, +1 Traveler\'s Cordial, +25 Coin)',
    defBonus: 2,
    coinBonus: 25,
    potionBonus: 1,
  },
  {
    id: 'twilight_echo_charm',
    name: 'Twilight Echo Charm',
    region: 'East Misty Overlook',
    x: 20680,
    y: 2740,
    textureKey: 'prop_echo_charm',
    summary: 'East Misty Overlook — Found the Twilight Echo Charm (+6 Party Max WP, +2 ATK, +1 Cordial, +30 Coin).',
    discoveryText:
      'Tucked beside a wind-carved cairn at the East Misty Overlook glints a braided indigo-and-gold Twilight Echo Charm, humming softly with a forgotten traveler\'s song.',
    pathComment:
      'Path smiles as the charm\'s gentle resonance fills the mist: "Good thing we explored the overlook, Cutlass! My healing reserves already feel deeper—and there\'s coin and a fresh cordial tucked beside the cairn." (+6 Party Max WP, +2 ATK, +1 Traveler\'s Cordial, +30 Coin)',
    sullivanComment:
      'Sullivan pauses, noticing the braided twilight thread: "An echo-charm of Veiled Remnant craft... perhaps one Morwen herself left as a lantern for wanderers. Its resonance strengthens us all." (+6 Party Max WP, +2 ATK, +1 Traveler\'s Cordial, +30 Coin)',
    atkBonus: 2,
    maxMpBonus: 6,
    coinBonus: 30,
    potionBonus: 1,
  },
  {
    id: 'starlight_sigil',
    name: 'Starlight Ward Sigil',
    region: 'Northwestern Moors',
    x: 1960,
    y: 520,
    textureKey: 'prop_wardstone',
    summary: 'Northwestern Moors — Claimed the Starlight Ward Sigil (+2 ATK, +2 Party DEF, +40 Coin).',
    discoveryText:
      'Far across the misty northwestern fields stands a solitary silver-veined wardstone untouched by passing patrols. Its surface shimmers with starlight ink that answers Brent\'s rapier clasp.',
    pathComment:
      'Path lets out a soft whistle: "Look how far off the cobbles we wandered, Cutlass—and it paid off! That old sigil hums like a bell." (+2 ATK, +2 Party DEF, +40 Coin)',
    sullivanComment:
      'Sullivan bows his head slightly before the stone: "A boundary marker from the age when Hunters and Veiled Remnant walked these fields in peace. Take its strength, Brent." (+2 ATK, +2 Party DEF, +40 Coin)',
    atkBonus: 2,
    defBonus: 2,
    coinBonus: 40,
  },
  {
    id: 'starfall_crown_brooch',
    name: 'Starfall Crest Brooch',
    region: 'Starfall Ridge (North)',
    x: 27140,
    y: -1460,
    textureKey: 'prop_wardstone',
    summary: 'Starfall Ridge — Claimed the Starfall Crest Brooch (+3 Party ATK, +8 Party Max WP, +50 Coin).',
    discoveryText:
      'Atop the windswept northern heights of Starfall Ridge rests a star-etched silver brooch set inside a hollow wardstone, humming with crisp highland air.',
    pathComment:
      'Path shades his eyes as the silver crest flashes: "What a climb, Cutlass! That highland wardstone was practically waiting for us—my spell reserves feel twice as clear!" (+3 Party ATK, +8 Party Max WP, +50 Coin)',
    sullivanComment:
      'Sullivan gazes north across the mist-wreathed ridge: "Old star-watchers once kept vigil here before the Fog-Crowned Reaver stirred. Wear its light well." (+3 Party ATK, +8 Party Max WP, +50 Coin)',
    atkBonus: 3,
    maxMpBonus: 8,
    coinBonus: 50,
  },
  {
    id: 'sunlit_amber_charm',
    name: 'Sunlit Hollows Amber Charm',
    region: 'Sunlit Hollows (South)',
    x: 19240,
    y: 6120,
    textureKey: 'prop_wardstone',
    summary: 'Sunlit Hollows — Claimed the Amber Charm (+8 Party Max WP, +2 Party DEF, +1 Cordial, +45 Coin).',
    discoveryText:
      'Deep in the southern Sunlit Hollows, nestled amid mossy stones beside a quiet trail bend, glows a honey-clear Amber Charm warm as late afternoon sun.',
    pathComment:
      'Path holds the warm amber up to the light: "Feels like bottled summer, Cutlass! Worth every step south of the graveyard." (+8 Party Max WP, +2 Party DEF, +1 Traveler\'s Cordial, +45 Coin)',
    sullivanComment:
      'Sullivan nods softly: "Warmth preserved beneath the roots of the valley. It will steady our breath when the crimson mist returns." (+8 Party Max WP, +2 Party DEF, +1 Traveler\'s Cordial, +45 Coin)',
    maxMpBonus: 8,
    defBonus: 2,
    potionBonus: 1,
    coinBonus: 45,
  },
];

export const OVERWORLD_DISCOVERIES: OverworldDiscovery[] = [
  // Northwest open-field discoveries
  {
    id: 'shrine_north_meadow',
    kind: 'shrine',
    name: 'Mossy Lantern Shrine',
    region: 'Northwest Meadow',
    x: 920,
    y: 1080,
    textureKey: 'props_shrine',
    summary: 'Northwest Meadow — Lit the Mossy Lantern Shrine (Full Rest & +4 Party Max HP).',
    discoveryText:
      'Deep in the quiet meadow northwest of the road stands a weathered stone wayside shrine. A single stubborn candle still burns inside its recessed alcove, pushing back the silver mist.',
    pathComment:
      'Path gently trims the wick with a warm smile: "Roadside shrines like this used to guide shepherds and healers across the moors, Cutlass. Take a breath—my shoulders feel lighter already." (Full HP/WP Restored & +4 Party Max HP)',
    sullivanComment:
      'Sullivan warms his fingers near the tiny flame: "Even out here in the empty fields, someone remembered to keep a light for lost travelers." (Full HP/WP Restored & +4 Party Max HP)',
    fullRest: true,
    maxHpBonus: 4,
  },
  {
    id: 'ruins_veiled_arch',
    kind: 'ruins',
    name: 'Sunken Waystation Arch',
    region: 'Mistvale Ruins',
    x: 3180,
    y: 1580,
    textureKey: 'props_ruins',
    summary: 'Mistvale Ruins — Explored the Sunken Waystation Arch (+35 Coin & +2 Moonleaf Herbs).',
    discoveryText:
      'Ivy-draped stone pillars and a crumbling archway rise from the open field north of Briarbrook Pond. Faint silver-indigo scrollwork curls along the fallen keystone.',
    pathComment:
      'Path crouches by the mossy rubble, gathering fresh herbs and a pouch of old silver pence: "This arch is centuries older than the Warden road, Cutlass. Good eye spotting it through the mist!" (+35 Coin & +2 Moonleaf Herbs)',
    sullivanComment:
      'Sullivan traces the weathered keystone quietly: "A waystation of my kin, long before the warrants began... Thank you for walking these fields with me, Brent." (+35 Coin & +2 Moonleaf Herbs)',
    coinBonus: 35,
    ingredientBonus: { moonleaf: 2 },
  },
  {
    id: 'cache_west_woods',
    kind: 'cache',
    name: "Abandoned Hunter's Cache",
    region: 'Western Fields',
    x: 540,
    y: 3160,
    textureKey: 'props_cache',
    summary: "Western Fields — Opened an Abandoned Hunter's Cache (Ghoulbone Talisman).",
    discoveryText:
      'Tucked behind a stand of gnarled oaks west of the lower highway sits a weathered iron-strapped supply chest—left behind by an old Road Warden patrol.',
    pathComment:
      'Path lifts the carved charm from the velvet lining: "A Ghoulbone Talisman, Cutlass! That\'ll keep us steady against the specters out here." (Gear: Ghoulbone Talisman)',
    sullivanComment:
      'Sullivan glances at the faded crimson clasp: "A thoughtful Warden left this talisman for those who follow. Let us put it to wiser use than House Llew would." (Gear: Ghoulbone Talisman)',
    equipmentId: 'ghoulbone_talisman',
  },
  {
    id: 'lorestone_ridge_west',
    kind: 'lorestone',
    name: 'Silver-Etched Lore Stone',
    region: 'Highland Field',
    x: 10260,
    y: 1060,
    textureKey: 'props_lorestone',
    summary: 'Highland Field — Deciphered the Silver-Etched Lore Stone (+30 XP & +4 Party Max WP).',
    discoveryText:
      'A tall mossy obelisk stands alone on the northern rise above Heather Ridge, its slate face carved with twin verses—one in old Teyrnas script, the other in shimmering silver-indigo runes: "Where mist meets hearth, let neither blade nor shadow break the truce."',
    pathComment:
      'Path reads the inscription twice, eyes bright: "Look at that, Cutlass—Teyrnas wasn\'t always afraid of magic. Folk used to share these roads in peace." (+30 XP & +4 Party Max WP)',
    sullivanComment:
      'Sullivan\'s expression softens as he reads the second verse: "My elders spoke of this stone. It feels... strangely comforting to know the mist did not erase every promise." (+30 XP & +4 Party Max WP)',
    xpBonus: 30,
    maxMpBonus: 4,
  },

  {
    id: 'cache_briarbrook_staff',
    kind: 'cache',
    name: 'Mossy Willow Stash',
    region: 'West Hollow Grove',
    x: 1180,
    y: 1980,
    textureKey: 'props_cache',
    summary: 'Briarbrook North Meadow — Found the Mossy Willow Stash (Riverwillow Battle Staff).',
    discoveryText:
      'Tucked beneath the roots of an old riverbank willow sits a waxed canvas traveler\'s bundle—inside rests a supple Riverwillow Battle Staff bound in brass rings.',
    pathComment:
      'Path lifts the balanced willow staff with a wide grin: "Now THAT feels right in the hands, Cutlass! Light on the swing and warm with mending light!" (Gear: Riverwillow Battle Staff)',
    sullivanComment:
      'Sullivan nods approvingly at the brass-bound wood: "River-willow conducts soothing light cleanly. A fine match for your craft, Path." (Gear: Riverwillow Battle Staff)',
    equipmentId: 'riverwillow_battle_staff',
  },

  // Southeast open-field discoveries
  {
    id: 'shrine_south_downs',
    kind: 'shrine',
    name: 'South Downs Wayside Shrine',
    region: 'South Downs',
    x: 4490,
    y: 3980,
    textureKey: 'props_shrine',
    summary: 'South Downs — Rested at the South Downs Wayside Shrine (Full Rest & +4 Party Max WP).',
    discoveryText:
      'South of the main cobblestones down the meadow wagon trail, a mossy lantern shrine overlooks the rolling meadow. Warm amber candlelight flickers gently behind its weathered stone sill.',
    pathComment:
      'Path rests his oak staff against the shrine and exhales happily: "Worth stepping off the road for, eh Cutlass? Nothing steadies a healer\'s spirit like a quiet wayside flame." (Full HP/WP Restored & +4 Party Max WP)',
    sullivanComment:
      'Sullivan inclines his head to the steady candle: "A gentle harbor in the fog. My resonance feels clearer already." (Full HP/WP Restored & +4 Party Max WP)',
    fullRest: true,
    maxMpBonus: 4,
  },
  {
    id: 'cache_south_fields',
    kind: 'cache',
    name: "Warden's Lost Field Chest",
    region: 'Rolling South Fields',
    x: 13280,
    y: 3860,
    textureKey: 'props_cache',
    summary: "Rolling South Fields — Found the Warden's Lost Field Chest (Road-Warden Sabre).",
    discoveryText:
      'Half-hidden in tall meadow grass down the Heather Hollow south trail lies a sturdy oak field chest marked with the lantern seal of Teyrnas—holding a polished Road-Warden Sabre.',
    pathComment:
      'Path grins as he lifts the wrapped blade: "A proper Road-Warden Sabre tucked inside, Cutlass—still sharp as the day it was forged!" (Gear: Road-Warden Sabre)',
    sullivanComment:
      'Sullivan smiles faintly at the neatly oiled sabre: "A well-prepared patrol left this behind. Put it to good use, Brent." (Gear: Road-Warden Sabre)',
    equipmentId: 'crossroads_fencing_sabre',
  },
  {
    id: 'ruins_east_downs',
    kind: 'ruins',
    name: 'Overgrown Abbey Arch',
    region: 'Eastern Downs',
    x: 22200,
    y: 3680,
    textureKey: 'props_ruins',
    summary: 'Eastern Downs — Investigated the Overgrown Abbey Arch (Herbalist\'s Yew Staff).',
    discoveryText:
      'Out in the wide southeastern fields stands the broken stone arch of an old herbalist abbey, its fallen lintels carpeted in clover. Resting beneath the alcove is a carved Herbalist\'s Yew Staff.',
    pathComment:
      'Path runs a reverent hand along the carved yew wood: "An old healer\'s cloister, Cutlass—and this yew staff still hums with warm light!" (Gear: Herbalist\'s Yew Staff)',
    sullivanComment:
      'Sullivan glances gently at Path: "Your craft has deep roots in Teyrnas, Path. That yew staff belongs in your hands." (Gear: Herbalist\'s Yew Staff)',
    equipmentId: 'herbalists_yew_staff',
  },
  {
    id: 'lorestone_east_meadow',
    kind: 'lorestone',
    name: 'Whispering Meadow Obelisk',
    region: 'Far Eastern Meadow',
    x: 24800,
    y: 1960,
    textureKey: 'props_lorestone',
    summary: 'Far Eastern Meadow — Studied the Whispering Meadow Obelisk (+35 XP & +2 Party ATK).',
    discoveryText:
      'Standing sentinel in the misty eastern fields below the Standing Stones is a moss-veined lore stone humming with restless wind. Its etched runes warn of the Fog-Crowned Reaver that gathers stray specters to the northern monoliths.',
    pathComment:
      'Path taps the weathered warning with his staff: "Good to know what we\'re walking into, Cutlass—every bit of foresight sharpens our edge." (+35 XP & +2 Party ATK)',
    sullivanComment:
      'Sullivan studies the resonating grooves: "The Reaver feeds on fear as much as fog. Stand steady beside me, Brent, and its crown will shatter." (+35 XP & +2 Party ATK)',
    xpBonus: 35,
    atkBonus: 2,
  },

  // Additional World Equipment Chests & Permanent Stat Shrines / Tomes
  {
    id: 'cache_briar_ridge',
    kind: 'cache',
    name: "Wayfarer's Iron Chest",
    region: 'Briar Ridge',
    x: 9980,
    y: 1380,
    textureKey: 'props_cache',
    summary: "Briar Ridge — Opened the Wayfarer's Iron Chest (Warden's Quilted Coat).",
    discoveryText:
      'Nestled behind a moss-draped boulder along the northern Heather Ridge wagon spur sits an iron-banded travel chest containing a reinforced Warden\'s Quilted Coat.',
    pathComment:
      'Path inspects the sturdy stitching with approval: "Thick quilted lining with silver ward-thread, Cutlass! Whoever wears this coat will shrug off nasty claws." (Gear: Warden\'s Quilted Coat)',
    sullivanComment:
      'Sullivan nods approvingly at the reinforced doublet: "Fine road armor—well worth keeping off the main cobbles to find." (Gear: Warden\'s Quilted Coat)',
    equipmentId: 'wardens_quilted_doublet',
  },
  {
    id: 'shrine_elixir_spring',
    kind: 'shrine',
    name: "Elder's Elixir Spring",
    region: 'Northern Moors',
    x: 17600,
    y: 880,
    textureKey: 'props_shrine',
    summary: "Northern Moors — Drank from the Elder's Elixir Spring (Full Rest, +12 Party Max HP & +2 Party DEF).",
    discoveryText:
      'A clear mineral spring wells up inside a carved stone basin high on the Whispering Ridge moors, its waters shimmering with faint amber warmth—an ancient Elixir Spring once tended by traveling healers.',
    pathComment:
      'Path dips a wooden cup into the glowing spring and beams: "Pure vitality elixir, Cutlass! One sip and our stamina feels permanently stronger!" (Full Rest, +12 Party Max HP & +2 Party DEF)',
    sullivanComment:
      'Sullivan tastes the cool starlit water in quiet wonder: "Even my old bones feel steadier. A true blessing of the moors." (Full Rest, +12 Party Max HP & +2 Party DEF)',
    fullRest: true,
    maxHpBonus: 12,
    defBonus: 2,
  },
  {
    id: 'tome_hunters_monolith',
    kind: 'lorestone',
    name: 'Tome of the Crimson Blade',
    region: 'Eastern Highlands',
    x: 28850,
    y: 1620,
    textureKey: 'props_lorestone',
    summary: 'Eastern Highlands — Studied the Tome of the Crimson Blade (Thornwood Rapier, +3 Party ATK & +8 Party Max WP).',
    discoveryText:
      'Set into a sheltered stone lectern overlooking the eastern valley rests a brass-bound Hunter\'s Tome beside a finely balanced Thornwood Rapier.',
    pathComment:
      'Path turns the illustrated pages carefully: "Old guild swordsmanship and ward-breathing forms—both of us picked up a sharper edge just reading it!" (Gear: Thornwood Rapier, +3 Party ATK & +8 Party Max WP)',
    sullivanComment:
      'Sullivan traces the silver ink diagrams: "Discipline forged before the warrants turned bitter. Carry both its lessons and its blade." (Gear: Thornwood Rapier, +3 Party ATK & +8 Party Max WP)',
    atkBonus: 3,
    maxMpBonus: 8,
    equipmentId: 'thornwood_rapier',
  },
  {
    id: 'cache_sunken_outpost',
    kind: 'cache',
    name: "Watchman's Sunken Footlocker",
    region: 'Southeastern Meadow',
    x: 19380,
    y: 3445,
    textureKey: 'props_cache',
    summary: "Southeastern Meadow — Looted Watchman's Footlocker (Briar-Woven Mantle).",
    discoveryText:
      'Half-sunk beside fallen boundary stones in the southeastern meadow lies a brass-locked footlocker holding a neatly folded Briar-Woven Mantle.',
    pathComment:
      'Path whistles softly as he unrolls the mantle: "A ward-woven cloak! We\'re going to be ready for anything out here, Cutlass." (Gear: Briar-Woven Mantle)',
    sullivanComment:
      'Sullivan folds the briar-stitched cloak respectfully: "Sturdy craft—this meadow rewards those who look closely." (Gear: Briar-Woven Mantle)',
    equipmentId: 'briar_woven_mantle',
  },
  // Expanded Northern Highlands & Southern Fenlands discoveries
  {
    id: 'shrine_mistwood_reach',
    kind: 'shrine',
    name: 'Mistwood Pine Shrine',
    region: 'Mistwood Reach (North)',
    x: 8420,
    y: -920,
    textureKey: 'props_shrine',
    summary: 'Mistwood Reach — Rested at the Mistwood Pine Shrine (Full Rest, +6 Party Max WP & +25 Coin).',
    discoveryText:
      'Sheltered beneath tall northern pines stands a carved lantern shrine fragrant with cedar resin and mountain mist.',
    pathComment:
      'Path warms his hands by the shrine lantern: "That northern pine air clears the head right out, Cutlass! Everyone\'s back to full strength." (Full Rest, +6 Party Max WP, +25 Coin)',
    sullivanComment:
      'Sullivan inclines his head respectfully: "Quiet shrines like this kept travelers sane long before the highway was paved." (Full Rest, +6 Party Max WP, +25 Coin)',
    fullRest: true,
    maxMpBonus: 6,
    coinBonus: 25,
  },
  {
    id: 'cache_mistwood_ranger',
    kind: 'cache',
    name: "Ranger's Highland Satchel",
    region: 'Mistwood Reach (North)',
    x: 10820,
    y: -980,
    textureKey: 'props_cache',
    summary: "Mistwood Reach — Recovered Ranger's Highland Satchel (+3 Traveler's Cordials).",
    discoveryText:
      'Wedged between mossy boulders overlooking the northern ridge sits an oiled leather ranger satchel stocked with fresh Traveler\'s Cordials.',
    pathComment:
      'Path grins as he counts the stoppered vials: "Three untouched draughts! Good thing we followed the high track, Cutlass." (+3 Traveler\'s Cordials)',
    sullivanComment:
      'Sullivan checks the wax seal: "Left by an old frontier scout. Better in our packs than lost to the weather." (+3 Traveler\'s Cordials)',
    potionBonus: 3,
  },
  {
    id: 'lorestone_briar_highlands',
    kind: 'lorestone',
    name: 'Highland Shepherd Waystone',
    region: 'Briarhollow Highlands (North)',
    x: 17960,
    y: -1020,
    textureKey: 'props_lorestone',
    summary: 'Briarhollow Highlands — Read the Shepherd Waystone (+2 Party ATK, +8 Party Max HP).',
    discoveryText:
      'High above Briarhollow Village, an ancient stone pillar bears carved verses describing how shepherds used silver bells to turn back dusk-stalkers.',
    pathComment:
      'Path traces the weathered lettering: "Look at the valley from up here, Cutlass! You can practically see the Inn chimney smoke." (+2 Party ATK, +8 Party Max HP)',
    sullivanComment:
      'Sullivan looks out over the rooftops far below: "A peaceful vantage. It reminds me what we are trying to protect." (+2 Party ATK, +8 Party Max HP)',
    atkBonus: 2,
    maxHpBonus: 8,
  },
  {
    id: 'lorestone_starfall_obelisk',
    kind: 'lorestone',
    name: 'Starfall Vigil Obelisk',
    region: 'Starfall Ridge (North)',
    x: 28520,
    y: -940,
    textureKey: 'props_lorestone',
    summary: 'Starfall Ridge — Studied the Starfall Vigil Obelisk (+2 Party DEF, +6 Party Max WP, +35 Coin).',
    discoveryText:
      'A slender slate obelisk etched with star charts leans against the northern wind, its base ringed with silver offerings from bygone Wardens.',
    pathComment:
      'Path sketches a constellation into his notebook: "Old star-charts! Feels like we\'re walking through a storybook up here." (+2 Party DEF, +6 Party Max WP, +35 Coin)',
    sullivanComment:
      'Sullivan\'s fingers hover over the star-glyphs: "They tracked the cycles of the crimson mist from this ridge... the answers are closer than we knew." (+2 Party DEF, +6 Party Max WP, +35 Coin)',
    defBonus: 2,
    maxMpBonus: 6,
    coinBonus: 35,
  },
  {
    id: 'shrine_whispering_fen',
    kind: 'shrine',
    name: 'Willow-Mist Fen Shrine',
    region: 'Whispering Fen (South)',
    x: 8820,
    y: 5940,
    textureKey: 'props_shrine',
    summary: 'Whispering Fen — Rested at the Willow-Mist Fen Shrine (Full Rest, +10 Party Max HP & +30 Coin).',
    discoveryText:
      'On a dry stone rise in the southern Whispering Fen glows a moss-draped lantern shrine whose gentle warmth keeps the marsh chill at bay.',
    pathComment:
      'Path lets out a relieved sigh: "Dry stone and a warm shrine flame—just what our boots needed down in the fen!" (Full Rest, +10 Party Max HP, +30 Coin)',
    sullivanComment:
      'Sullivan listens to the reeds rustle: "Even in the deepest marshes, someone took care to keep a light burning." (Full Rest, +10 Party Max HP, +30 Coin)',
    fullRest: true,
    maxHpBonus: 10,
    coinBonus: 30,
  },
  {
    id: 'cache_fen_smuggler',
    kind: 'cache',
    name: 'Sunken Fen Strongbox',
    region: 'Whispering Fen (South)',
    x: 10380,
    y: 5280,
    textureKey: 'props_cache',
    summary: 'Whispering Fen — Opened the Sunken Fen Strongbox (+85 Coin).',
    discoveryText:
      'Tucked behind an upturned willow root along the southern fen trail lies an iron-banded strongbox brimming with dry silver coin.',
    pathComment:
      'Path hefted the coin pouch with a laugh: "Ha! Not a bad haul for getting our boots muddy, Cutlass!" (+85 Coin)',
    sullivanComment:
      'Sullivan nods approvingly: "Coin well earned. The road ahead will be easier for it." (+85 Coin)',
    coinBonus: 85,
  },
  {
    id: 'lorestone_sunlit_orchard',
    kind: 'lorestone',
    name: 'Old Orchard Milestone',
    region: 'Sunlit Hollows (South)',
    x: 20460,
    y: 5840,
    textureKey: 'props_lorestone',
    summary: 'Sunlit Hollows — Inspected the Old Orchard Milestone (+2 Party ATK, +2 Party DEF, +30 Coin).',
    discoveryText:
      'Beside the southern hollow road stands a sun-warmed milestone carved with apple boughs and a traveler\'s blessing for steady blades.',
    pathComment:
      'Path smiles at the carving: "Before the fog rolled in, folks used to picnic all through these southern hollows. Let\'s make sure they can again!" (+2 Party ATK, +2 Party DEF, +30 Coin)',
    sullivanComment:
      'Sullivan touches the carved boughs gently: "A gentler memory than most these stones hold. I am glad we found it." (+2 Party ATK, +2 Party DEF, +30 Coin)',
    atkBonus: 2,
    defBonus: 2,
    coinBonus: 30,
  },
  {
    id: 'shrine_cairn_coast',
    kind: 'shrine',
    name: 'Southwatch Beacon Shrine',
    region: 'Old Cairn Coast (South)',
    x: 28260,
    y: 5480,
    textureKey: 'props_shrine',
    summary: 'Old Cairn Coast — Lit the Southwatch Beacon Shrine (Full Rest, +2 Party ATK, +40 Coin).',
    discoveryText:
      'Perched on the southern cairn bluffs stands an old signal shrine overlooking the misty lowlands, its brass brazier still ready to flare with warm gold fire.',
    pathComment:
      'Path shields his eyes from the cheerful spark: "Now THAT is a proper beacon! Ready for anything the eastern road throws at us, Cutlass." (Full Rest, +2 Party ATK, +40 Coin)',
    sullivanComment:
      'Sullivan watches the golden embers rise into the fog: "A light at the southern rim of the realm. Well lit, my friends." (Full Rest, +2 Party ATK, +40 Coin)',
    fullRest: true,
    atkBonus: 2,
    coinBonus: 40,
  },
  // Open-region treasure chests east of Watchpost Gate
  {
    id: 'cache_east_watchpost_supply',
    kind: 'cache',
    name: "Frontier Watch Coffer",
    region: 'Eastern Watchpost Downs',
    x: 24180,
    y: 3180,
    textureKey: 'props_cache',
    summary: 'Eastern Watchpost Downs — Opened the Frontier Watch Coffer (+3 Traveler\'s Cordials).',
    discoveryText:
      'Tucked beside a wind-scoured mile cairn south of the eastern highway rests a brass-bound coffer left by frontier outriders.',
    pathComment:
      'Path lifts three fresh herbal cordials from the chest: "Outriders always pack smart—this will keep everyone standing strong east of the gate!" (+3 Traveler\'s Cordials)',
    sullivanComment:
      'Sullivan checks the dry wax seals: "Well preserved and sorely needed on these open downs." (+3 Traveler\'s Cordials)',
    potionBonus: 3,
  },
  {
    id: 'cache_starfall_vault',
    kind: 'cache',
    name: "Starfall Astronomer's Chest",
    region: 'Starfall Ridge (North)',
    x: 26850,
    y: -1120,
    textureKey: 'props_cache',
    summary: "Starfall Ridge — Opened the Starfall Astronomer's Chest (+110 Coin).",
    discoveryText:
      'Beneath a stunted highland pine on Starfall Ridge sits an iron-clasped chest holding neatly stacked silver coin.',
    pathComment:
      'Path whistles softly at the gleaming coin inside: "Every climb up this ridge pays for itself twice over!" (+110 Coin)',
    sullivanComment:
      'Sullivan studies the etched brass clasp: "Well kept against the ridge winds—ready for the road ahead." (+110 Coin)',
    coinBonus: 110,
  },
  {
    id: 'cache_highland_reliquary',
    kind: 'cache',
    name: 'Highland Sentinel Strongbox',
    region: 'Eastern Highlands',
    x: 31680,
    y: 1940,
    textureKey: 'props_cache',
    summary: 'Eastern Highlands — Opened the Highland Sentinel Strongbox (+3 Traveler\'s Cordials).',
    discoveryText:
      'Resting in a mossy hollow east of the highlands trail lies a stout oak strongbox reinforced with silver bands.',
    pathComment:
      'Path hoists the lid with a grin: "Reinforced oak and still bone-dry inside! Fresh draughts for the road." (+3 Traveler\'s Cordials)',
    sullivanComment:
      'Sullivan bows slightly toward the old sentinel mark: "Their watch ended long ago, yet their stores still guard the living." (+3 Traveler\'s Cordials)',
    potionBonus: 3,
  },
  {
    id: 'cache_cairn_coast_hoard',
    kind: 'cache',
    name: "Cairn Coast Mariner's Chest",
    region: 'Old Cairn Coast (South)',
    x: 29650,
    y: 5260,
    textureKey: 'props_cache',
    summary: "Old Cairn Coast — Opened the Cairn Coast Mariner's Chest (+145 Coin).",
    discoveryText:
      'Half-sheltered by weathered coastal boulders sits a tar-sealed mariner\'s chest heavy with highland coin.',
    pathComment:
      'Path eyes the glittering hoard with a laugh: "No wonder the old maps marked this headland—what a find!" (+145 Coin)',
    sullivanComment:
      'Sullivan steadies the heavy lid: "Fortunes kept out of the tide, ready for the battles ahead." (+145 Coin)',
    coinBonus: 145,
  },
  // Sullivan-exclusive eastern weapon upgrade chests (only appear/drop once Sullivan has joined the party)
  {
    id: 'cache_sullivan_twilight_censer',
    kind: 'cache',
    name: 'Resonance Wayfarer Chest',
    region: 'Eastern Watchpost Downs',
    x: 24920,
    y: 2240,
    textureKey: 'props_cache',
    requiresSullivanJoined: true,
    summary: 'Eastern Watchpost Downs — Claimed the Twilight Chord Censer for Sullivan (+5 ATK, +9 Resonance, +8 Max WP).',
    discoveryText:
      'A silver-inlaid chest hums softly in answer to Sullivan\'s footsteps—opening to reveal a finely chased Twilight Chord Censer wrapped in indigo silk.',
    pathComment:
      'Path grins as the silver censer chimes cleanly: "It didn\'t even unlatch until Sullivan walked up! That\'s definitely meant for him." (Weapon: Twilight Chord Censer)',
    sullivanComment:
      'Sullivan lifts the resonant censer with quiet wonder: "An old mystic\'s chime tuned to steady twilight echoes. Its harmony will serve the party well." (Weapon: Twilight Chord Censer)',
    equipmentId: 'twilight_chord_censer',
  },
  {
    id: 'cache_sullivan_moonstone_signet',
    kind: 'cache',
    name: 'Starlit Reliquary Chest',
    region: 'Starfall Ridge (North)',
    x: 29480,
    y: -620,
    textureKey: 'props_cache',
    requiresSullivanJoined: true,
    summary: 'Starfall Ridge — Claimed the Moonstone Echo Signet for Sullivan (+8 ATK, +2 DEF, +16 Resonance, +12 Max WP).',
    discoveryText:
      'Carved with crescent glyphs that awaken only in Sullivan\'s presence, this ridge-top chest holds the luminous Moonstone Echo Signet.',
    pathComment:
      'Path watches the moonstone gleam against the highland sky: "That chime practically sings when Sullivan holds it—talk about an upgrade!" (Weapon: Moonstone Echo Signet)',
    sullivanComment:
      'Sullivan slips the moonstone signet over his wrist: "Clear as mountain starlight. With this, no shadow will dull my resonance." (Weapon: Moonstone Echo Signet)',
    equipmentId: 'moonstone_echo_signet',
  },
  {
    id: 'cache_sullivan_astral_chime',
    kind: 'cache',
    name: 'Astral Sovereign Coffer',
    region: 'Old Cairn Coast (South)',
    x: 32420,
    y: 4680,
    textureKey: 'props_cache',
    requiresSullivanJoined: true,
    summary: 'Old Cairn Coast — Claimed the Astral Sovereign Chime for Sullivan (+11 ATK, +3 DEF, +22 Resonance, +16 Max WP).',
    discoveryText:
      'At the far eastern rim of the cairn bluffs, a star-sealed coffer answers Sullivan\'s resonance and unveils the masterwork Astral Sovereign Chime.',
    pathComment:
      'Path lets out an amazed whistle: "Look at the starlight on that filigree—Sullivan\'s echoes are going to shake the whole valley!" (Weapon: Astral Sovereign Chime)',
    sullivanComment:
      'Sullivan holds the sovereign chime aloft as pale gold light ripples across his cloak: "A masterwork of forgotten keepers—and now it stands beside Brent and Path." (Weapon: Astral Sovereign Chime)',
    equipmentId: 'astral_sovereign_chime',
  },
];

export const INGREDIENT_META: Record<
  IngredientId,
  { name: string; plural: string; textureKey: string; color: string; hint: string }
> = {
  moonleaf: {
    name: 'Moonleaf Herb',
    plural: 'Moonleaf Herbs',
    textureKey: 'props_herbs',
    color: '#9fe6c0',
    hint: 'Soothing silvery-green meadow herb prized by roadside healers.',
  },
  mushroom: {
    name: 'Lantern Mushroom',
    plural: 'Lantern Mushrooms',
    textureKey: 'props_mushrooms',
    color: '#ffd685',
    hint: 'Warm honey-capped woodland mushroom that makes rich campfire stews.',
  },
  briarberry: {
    name: 'Wild Briarberry',
    plural: 'Wild Briarberries',
    textureKey: 'props_berries',
    color: '#e698b8',
    hint: 'Sweet-tart crimson and twilight berries gathered in the open fields.',
  },
  fish: {
    name: 'Brook Trout',
    plural: 'Brook Trout',
    textureKey: 'props_cache',
    color: '#88d4f0',
    hint: 'Fresh silver-scaled trout caught in Teyrnas ponds and streams—great for grilling or selling.',
  },
};

export const OVERWORLD_FORAGE_NODES: OverworldForageNode[] = [
  // Along the foggy main road edges across the 3x-length highway
  { id: 'forage_road_1', ingredient: 'moonleaf', x: 890, y: 3550, amount: 1 },
  { id: 'forage_road_2', ingredient: 'mushroom', x: 1320, y: 3600, amount: 1 },
  { id: 'forage_road_3', ingredient: 'briarberry', x: 1850, y: 3390, amount: 1 },
  { id: 'forage_road_4', ingredient: 'moonleaf', x: 3080, y: 2860, amount: 1 },
  { id: 'forage_road_5', ingredient: 'mushroom', x: 6120, y: 2840, amount: 1 },
  { id: 'forage_valley_1', ingredient: 'moonleaf', x: 10350, y: 2360, amount: 1 },
  { id: 'forage_valley_2', ingredient: 'briarberry', x: 13450, y: 3060, amount: 1 },
  { id: 'forage_road_6', ingredient: 'briarberry', x: 15820, y: 2490, amount: 1 },
  { id: 'forage_road_7', ingredient: 'moonleaf', x: 17650, y: 1960, amount: 1 },
  { id: 'forage_road_8', ingredient: 'mushroom', x: 20450, y: 1460, amount: 1 },
  { id: 'forage_road_9', ingredient: 'briarberry', x: 24100, y: 1290, amount: 1 },
  { id: 'forage_road_10', ingredient: 'moonleaf', x: 28450, y: 840, amount: 2 },

  // Along the branching wagon trails
  { id: 'forage_west_1', ingredient: 'mushroom', x: 1780, y: 2480, amount: 1 },
  { id: 'forage_west_2', ingredient: 'moonleaf', x: 1120, y: 2220, amount: 2 },
  { id: 'forage_east_1', ingredient: 'briarberry', x: 17100, y: 2540, amount: 1 },
  { id: 'forage_east_2', ingredient: 'mushroom', x: 19300, y: 2780, amount: 2 },
  { id: 'forage_ridge_1', ingredient: 'moonleaf', x: 16480, y: 1320, amount: 1 },
  { id: 'forage_ridge_2', ingredient: 'briarberry', x: 19200, y: 820, amount: 2 },

  // Out in the wide NW, mid & SE open fields
  { id: 'forage_nw_1', ingredient: 'briarberry', x: 2100, y: 1620, amount: 2 },
  { id: 'forage_nw_2', ingredient: 'moonleaf', x: 6400, y: 1120, amount: 2 },
  { id: 'forage_nw_3', ingredient: 'mushroom', x: 10600, y: 1280, amount: 2 },
  { id: 'forage_nw_4', ingredient: 'briarberry', x: 860, y: 1420, amount: 2 },
  { id: 'forage_se_1', ingredient: 'moonleaf', x: 4420, y: 3620, amount: 2 },
  { id: 'forage_se_2', ingredient: 'mushroom', x: 12980, y: 3420, amount: 2 },
  { id: 'forage_se_3', ingredient: 'briarberry', x: 21400, y: 3860, amount: 2 },
  { id: 'forage_se_4', ingredient: 'moonleaf', x: 26600, y: 2480, amount: 2 },

  // Expanded Northern Highlands & Southern Fenlands forage groves
  { id: 'forage_north_mist_1', ingredient: 'mushroom', x: 7180, y: -320, amount: 2 },
  { id: 'forage_north_mist_2', ingredient: 'moonleaf', x: 9880, y: -1160, amount: 2 },
  { id: 'forage_north_briar_1', ingredient: 'briarberry', x: 17320, y: -620, amount: 2 },
  { id: 'forage_north_briar_2', ingredient: 'moonleaf', x: 19240, y: -480, amount: 2 },
  { id: 'forage_north_star_1', ingredient: 'mushroom', x: 26080, y: -960, amount: 2 },
  { id: 'forage_north_star_2', ingredient: 'briarberry', x: 28840, y: -520, amount: 2 },
  { id: 'forage_south_fen_1', ingredient: 'moonleaf', x: 7940, y: 4920, amount: 2 },
  { id: 'forage_south_fen_2', ingredient: 'mushroom', x: 9420, y: 5680, amount: 2 },
  { id: 'forage_south_hollow_1', ingredient: 'briarberry', x: 17560, y: 5260, amount: 2 },
  { id: 'forage_south_hollow_2', ingredient: 'moonleaf', x: 19620, y: 5820, amount: 2 },
  { id: 'forage_south_cairn_1', ingredient: 'mushroom', x: 26920, y: 4780, amount: 2 },
  { id: 'forage_south_cairn_2', ingredient: 'briarberry', x: 29240, y: 4860, amount: 2 },
];

export const CAMPFIRE_RECIPES: CampfireRecipe[] = [
  {
    id: 'brook_trout_grill',
    name: 'Herb-Grilled Brook Trout',
    description: 'Freshly caught Brook Trout seared over camp embers with Moonleaf Herbs.',
    buffSummary: '+22% ATK, +15% DEF & +12% Crit (4 battles)',
    cost: { fish: 1, moonleaf: 1 },
    battlesDuration: 4,
    atkBonusPct: 22,
    defBonusPct: 15,
    critBonusPct: 12,
    mpRegenBonus: 2,
    startBattleHeal: 18,
    reactionLine:
      'Crisp silver-scaled trout sizzles over the coals! Brent grins: "Who knew a novice Hunter was also Teyrnas\'s finest angler?" Path laughs: "Save a fillet for the road, Cutlass!"',
  },
  {
    id: 'hearth_stew',
    name: "Path's Hearth Stew",
    description: 'Simmered Lantern Mushrooms and Moonleaf Herbs in a warm iron kettle.',
    buffSummary: '+15% ATK, +20% DEF & +15 Start-of-Battle HP (2 battles)',
    cost: { moonleaf: 1, mushroom: 1 },
    battlesDuration: 2,
    atkBonusPct: 15,
    defBonusPct: 20,
    critBonusPct: 0,
    mpRegenBonus: 0,
    startBattleHeal: 15,
    reactionLine:
      'Path ladles steaming bowls around the stones with a proud grin: "Nothing beats fresh Lantern Mushrooms and Moonleaf over oak embers, Cutlass! You\'ll feel that warmth in your sword-arm."',
  },
  {
    id: 'briarberry_oatcake',
    name: 'Briarberry Oatcakes',
    description: 'Toasted oatbread glazed with crushed Wild Briarberries and Moonleaf.',
    buffSummary: '+15% Crit Chance, +3 WP/turn Regen & +1 Cordial (2 battles)',
    cost: { briarberry: 1, moonleaf: 1 },
    battlesDuration: 2,
    atkBonusPct: 0,
    defBonusPct: 0,
    critBonusPct: 15,
    mpRegenBonus: 3,
    startBattleHeal: 0,
    bonusPotions: 1,
    reactionLine:
      'Sweet berry steam drifts into the mist as Brent bites into a warm oatcake. Path tucks an extra herbal cordial into the satchel: "Sharp eyes and steady spirit, Cutlass!"',
  },
  {
    id: 'roasted_skewers',
    name: 'Roasted Lantern Skewers',
    description: 'Savory honey-capped mushrooms blistered over glowing campfire coals.',
    buffSummary: '+22% Party ATK & +10% Crit Chance (2 battles)',
    cost: { mushroom: 2 },
    battlesDuration: 2,
    atkBonusPct: 22,
    defBonusPct: 0,
    critBonusPct: 10,
    mpRegenBonus: 0,
    startBattleHeal: 0,
    reactionLine:
      'Golden-brown skewers crackle above the fire. Brent grins as he takes a bite: "Careful, Path—keep cooking like this and I\'ll forget we\'re on a foggy patrol!"',
  },
  {
    id: 'sanctuary_feast',
    name: 'Twilight Sanctuary Feast',
    description: 'A hearty pot of Moonleaf tea, roasted mushrooms, and spiced briarberries.',
    buffSummary: '+20% ATK, +20% DEF, +12% Crit & +3 WP/turn (3 battles)',
    cost: { moonleaf: 1, mushroom: 1, briarberry: 1 },
    battlesDuration: 3,
    atkBonusPct: 20,
    defBonusPct: 20,
    critBonusPct: 12,
    mpRegenBonus: 3,
    startBattleHeal: 15,
    reactionLine:
      'A rich aroma of wild herbs, warm mushrooms, and twilight berries fills the clearing. Even the mist seems to pause around the firelight as the party shares a hearty feast!',
  },
];

export const NPC_LOCATIONS = {
  warden: { x: 1845, y: 3130 },
  questBoard: { x: 495, y: 3545 },
  milestone1: { x: 2785, y: 3085 },
  milestoneMid: { x: 9600, y: 2005 },
  llewRoadblock: { x: 16240, y: 2260 },
  milestone2: { x: 23480, y: 1225 },
  morwenApparition: { x: 16600, y: 760 },
  nickWagon: { x: 20860, y: 3260 },
  sableCurioCart: { x: 4920, y: 3320 },
};

export interface MerchantQuestTemplate {
  id: string;
  kind: 'gather' | 'battle';
  title: string;
  description: string;
  ingredient?: IngredientId;
  targetCount: number;
  coinReward: number;
  xpReward: number;
  potionReward?: number;
  requiresEasternGate?: boolean;
}

export const MERCHANT_QUEST_POOL: MerchantQuestTemplate[] = [
  {
    id: 'nick_gather_moonleaf',
    kind: 'gather',
    title: 'Silver-Tipped Moonleaf',
    description: 'Bring Nick 2 sprigs of Moonleaf Herb from the misty fields.',
    ingredient: 'moonleaf',
    targetCount: 2,
    coinReward: 32,
    xpReward: 40,
    potionReward: 1,
  },
  {
    id: 'nick_gather_mushroom',
    kind: 'gather',
    title: 'Lantern-Cap Brew',
    description: 'Bring Nick 2 Lantern Mushrooms for his wagon stove.',
    ingredient: 'mushroom',
    targetCount: 2,
    coinReward: 34,
    xpReward: 42,
    potionReward: 1,
  },
  {
    id: 'nick_gather_briarberry',
    kind: 'gather',
    title: 'Wild Briarberry Jam',
    description: 'Bring Nick 2 handfuls of Wild Briarberries from the hedgerows.',
    ingredient: 'briarberry',
    targetCount: 2,
    coinReward: 36,
    xpReward: 45,
    potionReward: 1,
  },
  {
    id: 'nick_battle_road',
    kind: 'battle',
    title: 'Clear the Trade Trails',
    description: 'Win 2 battles in the wilds so Nick\'s wagon axles stay safe.',
    targetCount: 2,
    coinReward: 45,
    xpReward: 55,
    potionReward: 1,
  },
  {
    id: 'nick_gather_fish',
    kind: 'gather',
    title: 'Fresh Brook Trout Supper',
    description: 'Catch 2 Brook Trout at any pond or stream and bring them to Nick.',
    ingredient: 'fish',
    targetCount: 2,
    coinReward: 42,
    xpReward: 48,
    potionReward: 1,
  },
  {
    id: 'nick_battle_prowlers',
    kind: 'battle',
    title: 'Drive Off Moorland Prowlers',
    description: 'Win 3 battles against roaming foes across the open moors.',
    targetCount: 3,
    coinReward: 65,
    xpReward: 75,
    potionReward: 2,
  },
];

export const MERCHANT_INTRO_CUTSCENE_PANELS: CutscenePanel[] = [
  {
    image: 'assets/backgrounds/cutscene_merchant_wagon.jpg',
    chapter: 'Roadside Encounter • I of II',
    speaker: 'The Local Trader',
    text:
      'Where the misty cobbles widen beneath ancient oaks, a patched-canvas merchant wagon glows with hanging brass lanterns. Beside the spokes grazes Barley, a sturdy piebald draft horse, while the local trader sits perched upon a low stool—bundled in heavy wool, scarf drawn high, with warm amber eyes glinting beneath his wide brim.',
  },
  {
    image: 'assets/backgrounds/cutscene_merchant_wagon.jpg',
    chapter: 'Roadside Encounter • II of II',
    speaker: 'More Than Meets the Eye',
    text:
      'Every farmer and road-warden along the highway knows him as the local trader, yet scarcely a soul truly knows where he came from or how long his wheels have rolled these foggy lanes. He laughs in odd, muffled chuckles and deals in peculiar curiosities—and though his wares are fair, one look at his quiet, watchful gaze leaves little doubt: he is a little strange, and there is clearly far more to him than meets the eye.',
  },
];

export const NICK_HEARTHGUARD_STORY: { title: string; body: string } = {
  title: 'Nick • The Hearthguard & The Ritual of Remembrance',
  body:
    'Nick lowers his brass lantern and lets out a quiet, reverent whistle as a faint shimmer of starlight drifts beside Sullivan\'s shoulder.\n\n' +
    '"Hrm-heh... well now. Haven\'t felt starlight woven that gentle in a long, long stretch of years, friends. Folks today whisper frightened words about \'Veiled Remnants,\' forgetting what they used to be called when the roads were still whole. Back then, their kind were named the Hearthguard—heroic protectors of the realm who stood watch between sleeping villages and the encroaching dark. Morwen was a Hearthguard, too—one of the noblest to ever carry a lantern."\n\n' +
    'Nick taps the rim of his wide hat, his expression softening as he looks toward Sullivan. "What folk call the Gift isn\'t some stray curse caught in the fog. The Gift can only be passed from one Hearthguard to another through a sacred ritual of remembrance—and it was Morwen herself who performed that ritual to Gift Sullivan, binding her starlit spark to his so they could stand together as guardians of the realm."',
};

export const NICK_STORIES: Array<{ title: string; body: string }> = [
  {
    title: 'The Merchant • The Heir of House Stellmere',
    body:
      'The merchant lowers his brass lantern until its amber glow catches only the rim of his wide felt hat, his voice dropping to a hush softer than road-mist.\n\n' +
      '"Hrm-heh... if your boots ever carry you north where the pines lean over broken iron gates, mind the Haunted Manor of House Stellmere on the ridge, travelers. Once it was the proudest, star-loving house in the shire—brass star-globes in the study, warm hearth-smoke, silvery winged wolf stonework in the courtyard, five children laughing beneath the eaves. Then ruin fell in a single winter night, and the shutters never opened to morning again."\n\n' +
      'He taps the warm glass of his lantern, his gaze heavy with quiet sorrow. "Yet old Lord Stellmere\'s eldest son never truly laid down his burden. Folk along the back roads still sight a solitary figure walking the fog-bound lanes—searching the wilds for a love lost to the dark, and hunting some forgotten way to redeem his fallen family\'s name. If ever you cross paths with a quiet wanderer who carries more grief than coin... walk gently, friends. Some debts are heavier than iron."',
  },
  {
    title: 'Nick • Four Mugs on the Shelf',
    body:
      'Nick adjusts his tall felt hat and taps four chipped tin mugs hanging inside his wagon—three of them thick with dust.\n\n' +
      '"Heh-heh... folk always ask why a solitary peddler carries four camp mugs and a kettle big enough for a warband. Old habit, friends. Long ago, I traveled with three loud, stubborn souls who swore they\'d march straight into the spreading dark and snuff it out for good. Never came back down the ridge, they didn\'t. Still keep their mugs polished on rainy nights... just in case."\n\n' +
      'Path lowers his voice gently: "I\'m sorry, Nick. They sound like brave companions." Nick chuckles softly behind his scarf: "Bravest fools in Teyrnas, lad. Now—buy a draught before I get sentimental!"',
  },
  {
    title: 'Nick • The Lantern That Never Went Out',
    body:
      'Nick lifts the small brass lantern hooked to his coat strap; its flame burns a steady, warm gold even in the damp wind.\n\n' +
      '"Heh-heh... spotted a shiny crest on a rusted shield once, way past the northern fog. Folks in Briarhollow still whisper about the old Chosen Company—four heroes who marched out to break the darkness and simply vanished without a victory song. Funny thing about losing a fight like that: the dark doesn\'t always kill every last spark. Sometimes one quiet ember just puts on a wide hat, packs a wagon, and keeps the roads lit for the next generation."\n\n' +
      'Brent blinks: "Wait—Nick, were YOU—?" Nick pulls his tall hat lower with a mischievous wheeze: "Me? Just an old merchant with creaky knees and good prices, Cutlass!"',
  },
  {
    title: 'Nick • The Watch That Ticks Backwards',
    body:
      'Nick tilts his broad-brimmed hat back as a weird, muffled chuckle rumbles behind his thick scarf.\n\n' +
      '"Heh-heh... ever trade two salted herrings for a brass pocket-watch in a foggy hamlet, friends? Did it last winter south of the moors. Next morning, the whole village was gone—just sheep and wet clover. Still got the watch in my coat lining, though. Whenever mist rolls over the axles, it ticks backwards and smells faintly of cinnamon. Terrible for telling noon, lovely for finding shortcuts!"\n\n' +
      'Path blinks slowly: "...Did you just say your pocket-watch smells like cinnamon, Nick?" Brent grins: "Honestly, I kind of want one."',
  },
  {
    title: 'Nick • The Singing Turnip of Mossbridge',
    body:
      'Nick shifts his heavy wool coat and lets out an odd, raspy giggle from beneath his high collar.\n\n' +
      '"Hrm-heh-heh! Bought a sack of cellar turnips off a bridge-keeper once, right? Halfway up the ridge, one of \'em starts humming an old tavern ballad every time my wheels hit a rut! Sang harmony with my kettle, too. Kept it on the dashboard for a fortnight until a very polite badger climbed up on the tailgate, dropped four copper pence on the counter, and trotted off with it. Fair trade is a fair trade, eh?"\n\n' +
      'Path leans over to Brent: "Cutlass... please don\'t buy any turnips from him."',
  },
  {
    title: 'Nick • The Shadow That Borrowed My Boots',
    body:
      'Nick taps one of the hanging brass lanterns beside his wagon counter with a wry, amused grin.\n\n' +
      '"Heh-heh-heh... friendly bit of road advice for a young Hunter: never hang two lit lanterns on the exact same wheel-spoke at midnight. Did it once out in the Western Fields, and my own shadow unhooked itself from my heels and wandered off for three whole days! Came back on Tuesday with muddy hems and a pocket stuffed full of dry pine needles. Still won\'t tell me where it went."\n\n' +
      'Brent eyes the lantern nervously: "Good to know... I think?"',
  },
  {
    title: 'Nick • The Customer Who Paid in Quiet',
    body:
      'Nick pulls his layered scarf a touch closer, a quiet, peculiar chuckle escaping his collar.\n\n' +
      '"Hrm-heh... all sorts wander these side roads, you know. Last autumn, a tall, silver-spoken fellow in a flowing indigo cloak stopped right where you\'re standing. Didn\'t want a draught or a lantern-wick—just asked for a ball of waxed twine and paid me in a teacup of pure silver silence. Kept it corked in a spice jar under the counter. Whenever the wolves howl too close, I crack the lid for a second and the whole clearing goes hush. Funny old world, Teyrnas is."',
  },
];

export const TREE_POSITIONS: Array<{ x: number; y: number; scale: number }> = [
  // Crossroads & lower road framing (unchanged cozy start)
  { x: 220, y: 3620, scale: 0.64 },
  { x: 360, y: 3420, scale: 0.58 },
  { x: 780, y: 3460, scale: 0.64 },
  { x: 640, y: 4080, scale: 0.62 },
  { x: 1120, y: 3940, scale: 0.66 },
  { x: 1620, y: 3740, scale: 0.60 },
  { x: 1220, y: 3260, scale: 0.62 },
  { x: 1740, y: 3040, scale: 0.64 },
  { x: 2260, y: 3380, scale: 0.60 },

  // Western fields & West Hollow
  { x: 440, y: 2980, scale: 0.64 },
  { x: 760, y: 2490, scale: 0.60 },
  { x: 1180, y: 2470, scale: 0.62 },
  { x: 680, y: 2280, scale: 0.66 },
  { x: 540, y: 1720, scale: 0.62 },
  { x: 1120, y: 1660, scale: 0.64 },
  { x: 1560, y: 2080, scale: 0.60 },
  { x: 2040, y: 2480, scale: 0.65 },
  { x: 2560, y: 2560, scale: 0.62 },

  // Northwest open meadows, Misty Bend & Heather Ridge
  { x: 1240, y: 1140, scale: 0.64 },
  { x: 2160, y: 980, scale: 0.62 },
  { x: 3180, y: 1280, scale: 0.60 },
  { x: 4360, y: 1680, scale: 0.64 },
  { x: 4980, y: 2620, scale: 0.62 },
  { x: 5880, y: 3340, scale: 0.66 },
  { x: 6780, y: 2240, scale: 0.64 },
  { x: 7680, y: 2860, scale: 0.62 },
  { x: 8660, y: 1840, scale: 0.58 },
  { x: 9280, y: 2520, scale: 0.64 },

  // Heather Valley, Heatherburn Brook & Briarhollow approach
  { x: 10340, y: 1760, scale: 0.62 },
  { x: 11140, y: 2040, scale: 0.65 },
  { x: 12060, y: 2360, scale: 0.62 },
  { x: 12820, y: 2440, scale: 0.64 },
  { x: 13460, y: 3380, scale: 0.60 },
  { x: 14280, y: 2560, scale: 0.62 },
  { x: 14820, y: 3220, scale: 0.64 },
  { x: 15620, y: 2180, scale: 0.60 },
  { x: 16240, y: 1560, scale: 0.60 },
  { x: 16980, y: 940, scale: 0.64 },
  { x: 18220, y: 580, scale: 0.62 },
  { x: 19640, y: 740, scale: 0.64 },
  { x: 18920, y: 1280, scale: 0.60 },
  { x: 20520, y: 1120, scale: 0.62 },

  // South Downs, Mistvale Creek & East Misty Overlook
  { x: 3540, y: 4040, scale: 0.64 },
  { x: 4720, y: 3780, scale: 0.60 },
  { x: 7540, y: 3920, scale: 0.66 },
  { x: 10820, y: 3540, scale: 0.62 },
  { x: 13820, y: 3760, scale: 0.64 },
  { x: 15460, y: 4040, scale: 0.60 },
  { x: 17420, y: 3220, scale: 0.62 },
  { x: 18460, y: 3920, scale: 0.65 },
  { x: 19080, y: 3380, scale: 0.62 },
  { x: 20380, y: 3620, scale: 0.64 },
  { x: 21490, y: 3420, scale: 0.60 },
  { x: 17480, y: 2880, scale: 0.64 },
  { x: 18640, y: 2480, scale: 0.60 },
  { x: 20240, y: 2460, scale: 0.62 },
  { x: 21620, y: 2680, scale: 0.66 },
  { x: 23180, y: 2480, scale: 0.62 },
  { x: 21940, y: 1860, scale: 0.64 },
  { x: 23760, y: 1860, scale: 0.60 },

  // Northern Highway, Milepost III & Standing Stones framing
  { x: 22180, y: 760, scale: 0.64 },
  { x: 23620, y: 920, scale: 0.62 },
  { x: 24920, y: 1680, scale: 0.64 },
  { x: 26440, y: 940, scale: 0.62 },
  { x: 27920, y: 640, scale: 0.60 },
  { x: 29140, y: 1120, scale: 0.64 },
  { x: 30480, y: 1180, scale: 0.66 },
  { x: 30960, y: 360, scale: 0.60 },
  { x: 32160, y: 660, scale: 0.62 },
];

export const CHARACTER_PROFILES: Record<PartyMemberId, CharacterProfileData> = {
  brent: {
    id: 'brent',
    name: 'Brent Branwen',
    role: 'Hunter',
    title: 'Novice Hunter of Teyrnas',
    weapon: 'Silver-Hilted Rapier & Ward Sigils',
    portraitSrc: 'assets/sprites/portrait_brent.png',
    themeClass: 'brent',
    bio: 'A newly minted Hunter of the minor noble Branwen family—over-excitable, a little too optimistic about his own swordsmanship, and still very wet behind the ears. Brent often bites off more than he can chew, yet his warm heart and lifelong loyalty to his childhood friend Path never waver.',
    skills: [
      {
        name: 'Rapier Strike',
        cost: '0 WP',
        description: 'A swift, reliable steel thrust with a chance to land a critical hit.',
      },
      {
        name: 'Hunter Ward',
        cost: '6 WP',
        description: 'Inscribes an ember-lit protective rune for 3 turns, cutting incoming foe damage by 35% and returning ~10% ember damage to attackers.',
      },
      {
        name: 'Silver Lunge',
        cost: '8 WP',
        description: 'A high-impact piercing rapier art with heightened critical strike chance.',
      },
    ],
  },
  path: {
    id: 'path',
    name: 'Path Dunning',
    role: 'Healer',
    title: 'Steadfast Roadside Healer',
    weapon: 'Carved Oak Battle Staff & Herbal Satchel',
    portraitSrc: 'assets/sprites/portrait_path.png',
    themeClass: 'path',
    bio: 'A warm-hearted commoner who has been Brent\'s closest friend since childhood—long before either of them wore a cloak or carried a staff. Always packing oatbread, bandages, and patience, Path keeps his over-eager noble friend grounded whenever Cutlass leaps headfirst into trouble.',
    skills: [
      {
        name: 'Battle Staff Strike',
        cost: '0 WP',
        description: 'A sturdy oak-staff blow that keeps encroaching foes off balance.',
      },
      {
        name: 'Gentle Mend',
        cost: '6 WP',
        description: 'Channels warm emerald light to restore HP to the most injured party member (scales with Heal Power).',
      },
      {
        name: 'Soothing Aura',
        cost: '10 WP',
        description: 'Heals the entire party and weaves a calming ward that reduces enemy damage by 30% for 2 turns.',
      },
    ],
  },
  sullivan: {
    id: 'sullivan',
    name: 'Sullivan',
    role: 'Wandering Mystic',
    title: 'Veiled Remnant of the Mist',
    weapon: 'Silver-Threaded Indigo Cloak & Resonance',
    portraitSrc: 'assets/sprites/portrait_sullivan.png',
    themeClass: 'sullivan',
    bio: 'A serene wandering mystic in a flowing indigo cloak with golden-blonde flowing hair. Once the eldest mortal heir of House Stellmere—a star-loving noble family of the northern reach—Sullivan has walked the mist for so long that he rarely hears his old surname spoken aloud, carrying the quiet memory of his lost family with steady grace. Falsely hunted by warrants and House Llew, he chose mercy at the Standing Stones and walks beside Brent and Path to safeguard Morwen.',
    skills: [
      {
        name: 'Memory Drain',
        cost: '0 WP',
        description: 'Deals mystic damage, applies Drained (-25% foe ATK for 2t; -35% for 3t when Veiled), and restores WP & HP.',
      },
      {
        name: 'Echo Veil',
        cost: '8 WP',
        description: 'Strikes with twilight resonance and shrouds the party (-25% foe dmg for 2t; -35% for 3t when Veiled).',
      },
      {
        name: 'Spectral Resonance',
        cost: '10 WP',
        description: 'Unleashes a piercing chord of ancient twilight energy scaled by Resonance (heightened crit when Veiled).',
      },
      {
        name: 'Unveil Form',
        cost: 'Special',
        description: 'Unlocks at ≤40% HP or after Memory Drain; awakens Sullivan\'s Veiled Remnant form (+55% Power, -30% dmg taken, +20% crit, enhanced Drain/Veil & +6 WP/turn).',
      },
    ],
  },
};

export const STARTING_ZONE_BOUNDS = {
  wallX: 1940,
  wallTopY: 2780,
  gateY: 3230,
  gateHalfHeight: 120,
  respawnSeconds: 150, // 2.5 minutes respawn for starting-zone specters
};

export const EASTERN_GATE_X = 22800;

/**
 * Computes gradual overworld enemy level and scaling progress based on distance
 * outside the walled Crossroads starting area.
 * - Inside starting area: Lv. 1 (pathProgress = 0)
 * - West of the locked Watchpost gate (x < EASTERN_GATE_X): strictly Lv. 1-5
 * - East of the Watchpost gate (x >= EASTERN_GATE_X): Lv. 6 (closest to gate) to Lv. 10 (furthest east)
 */
export function computeOverworldEnemyScaling(
  x: number,
  y: number,
  isBoss: boolean,
  isInStartZone: boolean,
  _postReunionHighScale = false
): { pathProgress: number; level: number } {
  if (isInStartZone) {
    return { pathProgress: 0, level: 1 };
  }
  const dx = Math.max(0, x - STARTING_ZONE_BOUNDS.wallX);
  const dy = Math.max(0, STARTING_ZONE_BOUNDS.wallTopY - y);
  const distOutsideStart = Math.hypot(dx, dy);
  let pathProgress = Math.max(0, Math.min(1.0, distOutsideStart / 29000));
  let level = Math.min(
    20,
    Math.max(1, Math.round(1.4 + pathProgress * 10.0) + (isBoss ? 3 : 0))
  );
  if (x < EASTERN_GATE_X) {
    // Keep all monsters west of the locked Watchpost gate strictly under Lv. 6 (Lv. 1-5)
    pathProgress = Math.min(0.36, pathProgress);
    level = Math.min(5, Math.max(1, level));
  } else {
    // Spread creatures east of Watchpost Gate from Lv. 6 (closest to gate) to Lv. 10 (furthest east)
    const eastSpan = Math.max(1, WORLD_WIDTH - 600 - EASTERN_GATE_X);
    const eastProgress = Math.max(0, Math.min(1, (x - EASTERN_GATE_X) / eastSpan));
    pathProgress = 0.42 + eastProgress * 0.58;
    level = Math.min(10, Math.max(6, Math.round(6 + eastProgress * 4)));
  }
  return { pathProgress, level };
}

export const GRAVEYARD_BOUNDS = {
  x: 15800,
  y: 3240,
  w: 780,
  h: 620,
  centerX: 16190,
  centerY: 3540,
};

export const HUNTER_WARD_ARTS: HunterWardArtDefinition[] = [
  {
    id: 'ward_aegis',
    name: 'Frost-Aegis Ward',
    shortName: 'Frost-Aegis',
    mpCost: 9,
    minLevel: 1,
    coinCost: 90,
    summary: '9 WP • -42% dmg, 60%+Lv frost reflect (3t)',
    description:
      'Inscribes a frost-rimmed sanctuary circle around the party for 3 turns, cutting incoming foe damage by 42% and biting attackers back for 60% + level-scaled frost return damage.',
  },
  {
    id: 'ward_solaris',
    name: 'Solaris Mirror Ward',
    shortName: 'Solaris Mirror',
    mpCost: 11,
    minLevel: 7,
    coinCost: 220,
    summary: '11 WP • -46% dmg, 85%+ATK solar reflect & +10 SP (3t)',
    description:
      'Raises a radiant golden mirror-ward around the party for 3 turns, cutting incoming foe damage by 46%, reflecting 85% + level/ATK solar counter-damage, and restoring +10 SP to Brent on every counter.',
  },
  {
    id: 'ward_briar_aegis',
    name: 'Vanguard Briar-Aegis Ward',
    shortName: 'Briar-Aegis',
    mpCost: 14,
    minLevel: 13,
    coinCost: 420,
    summary: '14 WP • -52% dmg, 110%+ATK thorn reflect + Bleed (3t)',
    description:
      'Weaves an emerald-crimson thorn barrier around the party for 3 turns, cutting incoming foe damage by 52%, reflecting 110% + level/ATK razor-thorn damage, and inflicting Crimson Bleed (2t) on attackers.',
  },
  {
    id: 'ward_thorns',
    name: 'Crimson Riposte',
    shortName: 'Crimson Riposte',
    mpCost: 8,
    minLevel: 2,
    coinCost: 140,
    summary: '8 SP • 2-hit flurry + Crimson Bleed (2t)',
    description:
      'Unleashes two rapid crimson-steel thrusts in succession that pierce 50% DEF, scale strongly with Brent\'s level, and inflict Crimson Bleed (2t).',
  },
  {
    id: 'ward_banish',
    name: 'Silver Flèche',
    shortName: 'Silver Flèche',
    mpCost: 10,
    minLevel: 3,
    coinCost: 200,
    summary: '10 SP • Execution piercer (+25% vs hurt/bleed)',
    description:
      'A blistering silver-inscribed fencing finisher that punches through 68% of foe DEF, deals +25% execution damage to bleeding or <50% HP targets, and deals +50% vs specters.',
  },
];

export const SILVER_LUNGE_UPGRADES: SilverLungeUpgradeDefinition[] = [
  {
    rank: 0,
    title: 'Silver Lunge',
    shortTitle: 'Silver Lunge',
    minLevel: 1,
    coinCost: 0,
    spCost: 8,
    atkMult: 1.72,
    defPiercePct: 0.40,
    critChance: 0.24,
    summary: '8 SP • Guard-shatter thrust (-15% DEF)',
    description:
      'A swift silver-edged piercing thrust dealing 1.72× ATK that scales with Brent\'s level, ignores 40% of enemy DEF, and shatters foe DEF by 15% for the battle.',
  },
  {
    rank: 1,
    title: 'Silver Lunge II (Tempered Piercer)',
    shortTitle: 'Silver Lunge II',
    minLevel: 4,
    coinCost: 150,
    spCost: 11,
    atkMult: 1.98,
    defPiercePct: 0.46,
    critChance: 0.28,
    summary: '11 SP • Empowered shatter (-15% DEF)',
    description:
      'Tempered Hunter footwork sharpens Silver Lunge into a focused 1.98× ATK strike that ignores 46% DEF, shatters foe DEF by 15%, and carries a 28% crit chance.',
  },
  {
    rank: 2,
    title: 'Silver Lunge III (Gilded Comet)',
    shortTitle: 'Silver Lunge III',
    minLevel: 8,
    coinCost: 300,
    spCost: 14,
    atkMult: 2.24,
    defPiercePct: 0.53,
    critChance: 0.32,
    summary: '14 SP • Blistering shatter (-20% DEF)',
    description:
      'A keen veteran lunge dealing 2.24× ATK, shearing through 53% of enemy DEF, shattering foe DEF by 20%, and carrying a 32% crit chance.',
  },
  {
    rank: 3,
    title: 'Silver Lunge IV (Sovereign Fang)',
    shortTitle: 'Silver Lunge IV',
    minLevel: 12,
    coinCost: 500,
    spCost: 18,
    atkMult: 2.52,
    defPiercePct: 0.60,
    critChance: 0.36,
    summary: '18 SP • Master shatter (-20% DEF)',
    description:
      'The pinnacle of Road Hunter fencing: a disciplined 2.52× ATK piercing lunge that cuts through 60% DEF, shatters foe DEF by 20%, and carries a 36% crit chance.',
  },
];

export const OAKBREAKER_UPGRADES: OakbreakerUpgradeDefinition[] = [
  {
    rank: 0,
    title: 'Oakbreaker',
    shortTitle: 'Oakbreaker',
    minLevel: 3,
    coinCost: 0,
    spCost: 8,
    atkMult: 1.78,
    protectAtkMult: 2.05,
    defPiercePct: 0.45,
    critChance: 0.28,
    levelScalePerLv: 0.025,
    summary: '8 SP • Heavy oak slam (pierces 45% DEF, scales w/ Lv.)',
    description:
      'Path plants his boots and drives a ferocious two-handed oak staff slam dealing 1.78× ATK (2.05× when Brent is hurt), ignoring 45% DEF and scaling with Path\'s level.',
  },
  {
    rank: 1,
    title: 'Oakbreaker II (Splintering Arc)',
    shortTitle: 'Oakbreaker II',
    minLevel: 6,
    coinCost: 180,
    spCost: 11,
    atkMult: 2.04,
    protectAtkMult: 2.34,
    defPiercePct: 0.52,
    critChance: 0.32,
    levelScalePerLv: 0.032,
    summary: '11 SP • Crushing staff slam (pierces 52% DEF, strong scaling)',
    description:
      'Hunter leverage drills turn Path\'s battle staff into a 2.04× ATK guard-breaker (2.34× protecting Brent), shattering 52% DEF with a 32% crit chance and stronger level scaling.',
  },
  {
    rank: 2,
    title: 'Oakbreaker III (Heartwood Breaker)',
    shortTitle: 'Oakbreaker III',
    minLevel: 10,
    coinCost: 360,
    spCost: 14,
    atkMult: 2.30,
    protectAtkMult: 2.62,
    defPiercePct: 0.58,
    critChance: 0.36,
    levelScalePerLv: 0.038,
    summary: '14 SP • Devastating overhead slam (pierces 58% DEF, high scaling)',
    description:
      'A bone-rattling veteran staff form delivering 2.30× ATK (2.62× protecting Brent), cleaving through 58% DEF with a 36% crit chance and high level scaling.',
  },
  {
    rank: 3,
    title: 'Oakbreaker IV (Sovereign Timberfall)',
    shortTitle: 'Oakbreaker IV',
    minLevel: 14,
    coinCost: 580,
    spCost: 18,
    atkMult: 2.58,
    protectAtkMult: 2.92,
    defPiercePct: 0.65,
    critChance: 0.40,
    levelScalePerLv: 0.045,
    summary: '18 SP • Masterwork oak slam (pierces 65% DEF, peak scaling)',
    description:
      'Marshal Dunstan\'s finest quarterstaff form: a thunderous 2.58× ATK slam (2.92× protecting Brent) shearing through 65% DEF with a 40% crit chance and peak level scaling.',
  },
];

export const DEFAULT_LLEW_SKILL_RANKS: LlewSkillRankMap = {
  llew_pem_melee: 0,
  llew_pem_morale: 0,
  llew_pem_banner: 0,
  llew_orion_melee: 0,
  llew_orion_second_wind: 0,
  llew_hawke_melee: 0,
  llew_hawke_grit: 0,
};

export const LLEW_PARTY_SKILL_UNLOCKS = {
  llew_pem_banner: 10,
} as const;

export const LLEW_SKILL_ORDER: readonly LlewSkillId[] = [
  'llew_pem_melee',
  'llew_pem_morale',
  'llew_pem_banner',
  'llew_orion_melee',
  'llew_orion_second_wind',
  'llew_hawke_melee',
  'llew_hawke_grit',
];

export const LLEW_SKILL_UPGRADES: Record<LlewSkillId, LlewSkillTierDefinition[]> = {
  llew_pem_melee: [
    {
      skillId: 'llew_pem_melee',
      brother: 'pemberton',
      kind: 'melee',
      rank: 0,
      title: 'Silver Cross-Flurry',
      shortTitle: 'Silver Cross-Flurry',
      minLevel: 10,
      coinCost: 0,
      costType: 'sp',
      costAmount: 8,
      atkMult: 1.48,
      defPiercePct: 0.28,
      critChance: 0.22,
      summary: '8 SP • Twin rapier cross-cut (pierces 28% DEF)',
      description:
        'Pemberton\'s signature twin-rapier fencing flourish: a crisp 1.48× ATK cross-strike that pierces 28% DEF with a 22% crit chance.',
    },
    {
      skillId: 'llew_pem_melee',
      brother: 'pemberton',
      kind: 'melee',
      rank: 1,
      title: 'Silver Cross-Flurry II',
      shortTitle: 'Silver Cross-Flurry II',
      minLevel: 11,
      coinCost: 200,
      costType: 'sp',
      costAmount: 11,
      atkMult: 1.64,
      defPiercePct: 0.34,
      critChance: 0.25,
      summary: '11 SP • Refined twin flurry (pierces 34% DEF)',
      description:
        'Sharpened aristocratic footwork drives both rapiers for 1.64× ATK, piercing 34% DEF with a 25% crit chance.',
    },
    {
      skillId: 'llew_pem_melee',
      brother: 'pemberton',
      kind: 'melee',
      rank: 2,
      title: 'Silver Cross-Flurry III',
      shortTitle: 'Silver Cross-Flurry III',
      minLevel: 14,
      coinCost: 380,
      costType: 'sp',
      costAmount: 14,
      atkMult: 1.82,
      defPiercePct: 0.40,
      critChance: 0.28,
      summary: '14 SP • Blistering twin flurry (pierces 40% DEF)',
      description:
        'A dazzling duel-master cadence delivering 1.82× ATK, shearing through 40% DEF with a 28% crit chance.',
    },
    {
      skillId: 'llew_pem_melee',
      brother: 'pemberton',
      kind: 'melee',
      rank: 3,
      title: 'Silver Cross-Flurry IV',
      shortTitle: 'Silver Cross-Flurry IV',
      minLevel: 17,
      coinCost: 600,
      costType: 'sp',
      costAmount: 18,
      atkMult: 2.02,
      defPiercePct: 0.46,
      critChance: 0.32,
      summary: '18 SP • Masterwork twin flurry (pierces 46% DEF)',
      description:
        'The pinnacle of House Llew twin-blade fencing: 2.02× ATK piercing 46% DEF with a 32% crit chance.',
    },
  ],
  llew_pem_morale: [
    {
      skillId: 'llew_pem_morale',
      brother: 'pemberton',
      kind: 'morale_single',
      rank: 0,
      title: 'Noble Rally',
      shortTitle: 'Noble Rally',
      minLevel: 10,
      coinCost: 0,
      costType: 'wp',
      costAmount: 6,
      hpRestore: 68,
      wpRestore: 14,
      summary: '6 WP • Choose ally (+68 HP, +14 WP morale)',
      description:
        'Non-magical leadership command: Pemberton steadies a chosen brother with commanding charisma, restoring +68 HP and +14 WP through sheer resolve.',
    },
    {
      skillId: 'llew_pem_morale',
      brother: 'pemberton',
      kind: 'morale_single',
      rank: 1,
      title: 'Noble Rally II',
      shortTitle: 'Noble Rally II',
      minLevel: 11,
      coinCost: 190,
      costType: 'wp',
      costAmount: 9,
      hpRestore: 96,
      wpRestore: 20,
      summary: '9 WP • Choose ally (+96 HP, +20 WP morale)',
      description:
        'Unshakable noble composure spurs a chosen brother back into fighting trim, restoring +96 HP and +20 WP through charisma and discipline.',
    },
    {
      skillId: 'llew_pem_morale',
      brother: 'pemberton',
      kind: 'morale_single',
      rank: 2,
      title: 'Noble Rally III',
      shortTitle: 'Noble Rally III',
      minLevel: 14,
      coinCost: 350,
      costType: 'wp',
      costAmount: 12,
      hpRestore: 126,
      wpRestore: 28,
      summary: '12 WP • Choose ally (+126 HP, +28 WP morale)',
      description:
        'Pemberton\'s razor-sharp battlefield presence reignites an ally\'s grit, restoring +126 HP and +28 WP without a drop of magic.',
    },
    {
      skillId: 'llew_pem_morale',
      brother: 'pemberton',
      kind: 'morale_single',
      rank: 3,
      title: 'Noble Rally IV',
      shortTitle: 'Noble Rally IV',
      minLevel: 17,
      coinCost: 550,
      costType: 'wp',
      costAmount: 15,
      hpRestore: 164,
      wpRestore: 38,
      summary: '15 WP • Choose ally (+164 HP, +38 WP morale)',
      description:
        'Supreme House Llew leadership: one steely command steels a brother\'s heart for +164 HP and +38 WP.',
    },
  ],
  llew_pem_banner: [
    {
      skillId: 'llew_pem_banner',
      brother: 'pemberton',
      kind: 'morale_party',
      rank: 0,
      title: 'House Banner Rally',
      shortTitle: 'House Banner Rally',
      minLevel: 10,
      coinCost: 0,
      costType: 'wp',
      costAmount: 10,
      hpRestore: 56,
      wpRestore: 12,
      summary: '10 WP • Whole party (+56 HP, +12 WP morale)',
      description:
        'Non-magical leadership command (unlocks at Lv. 10): Pemberton rallies the entire House Llew line at once, restoring +56 HP and +12 WP to every standing brother.',
    },
    {
      skillId: 'llew_pem_banner',
      brother: 'pemberton',
      kind: 'morale_party',
      rank: 1,
      title: 'House Banner Rally II',
      shortTitle: 'House Banner Rally II',
      minLevel: 15,
      coinCost: 400,
      costType: 'wp',
      costAmount: 14,
      hpRestore: 84,
      wpRestore: 18,
      summary: '14 WP • Whole party (+84 HP, +18 WP morale)',
      description:
        'A ringing call to House Llew pride galvanizes all three brothers, restoring +84 HP and +18 WP across the entire party.',
    },
    {
      skillId: 'llew_pem_banner',
      brother: 'pemberton',
      kind: 'morale_party',
      rank: 2,
      title: 'House Banner Rally III',
      shortTitle: 'House Banner Rally III',
      minLevel: 18,
      coinCost: 650,
      costType: 'wp',
      costAmount: 18,
      hpRestore: 118,
      wpRestore: 26,
      summary: '18 WP • Whole party (+118 HP, +26 WP morale)',
      description:
        'Pemberton\'s commanding presence turns the tide of battle, restoring +118 HP and +26 WP to the whole party through pure leadership.',
    },
  ],
  llew_orion_melee: [
    {
      skillId: 'llew_orion_melee',
      brother: 'orion',
      kind: 'melee',
      rank: 0,
      title: 'Timber-Splitter Cleave',
      shortTitle: 'Timber-Splitter',
      minLevel: 10,
      coinCost: 0,
      costType: 'sp',
      costAmount: 8,
      atkMult: 1.54,
      defPiercePct: 0.30,
      critChance: 0.18,
      summary: '8 SP • Crushing war-axe chop (pierces 30% DEF)',
      description:
        'Orion heaves his war axe overhead and brings it down for 1.54× ATK, splitting through 30% DEF with an 18% crit chance.',
    },
    {
      skillId: 'llew_orion_melee',
      brother: 'orion',
      kind: 'melee',
      rank: 1,
      title: 'Timber-Splitter Cleave II',
      shortTitle: 'Timber-Splitter II',
      minLevel: 11,
      coinCost: 200,
      costType: 'sp',
      costAmount: 11,
      atkMult: 1.72,
      defPiercePct: 0.36,
      critChance: 0.21,
      summary: '11 SP • Heavy war-axe smash (pierces 36% DEF)',
      description:
        'Drilled shoulder-drive puts brutal weight behind Orion\'s axe for 1.72× ATK, cleaving through 36% DEF with a 21% crit chance.',
    },
    {
      skillId: 'llew_orion_melee',
      brother: 'orion',
      kind: 'melee',
      rank: 2,
      title: 'Timber-Splitter Cleave III',
      shortTitle: 'Timber-Splitter III',
      minLevel: 14,
      coinCost: 380,
      costType: 'sp',
      costAmount: 14,
      atkMult: 1.92,
      defPiercePct: 0.42,
      critChance: 0.24,
      summary: '14 SP • Bone-rattling cleave (pierces 42% DEF)',
      description:
        'A thunderous two-handed axe blow dealing 1.92× ATK and smashing through 42% DEF with a 24% crit chance.',
    },
    {
      skillId: 'llew_orion_melee',
      brother: 'orion',
      kind: 'melee',
      rank: 3,
      title: 'Timber-Splitter Cleave IV',
      shortTitle: 'Timber-Splitter IV',
      minLevel: 17,
      coinCost: 600,
      costType: 'sp',
      costAmount: 18,
      atkMult: 2.12,
      defPiercePct: 0.48,
      critChance: 0.28,
      summary: '18 SP • Earth-shaking cleave (pierces 48% DEF)',
      description:
        'Orion\'s supreme brawler finisher: a staggering 2.12× ATK war-axe cleave that tears through 48% DEF with a 28% crit chance.',
    },
  ],
  llew_orion_second_wind: [
    {
      skillId: 'llew_orion_second_wind',
      brother: 'orion',
      kind: 'sp_party',
      rank: 0,
      title: 'Ironclad Surge',
      shortTitle: 'Ironclad Surge',
      minLevel: 10,
      coinCost: 0,
      costType: 'wp',
      costAmount: 8,
      spRestore: 22,
      summary: '8 WP • Party brawler rally (+22 SP all)',
      description:
        'Non-magical brawler rally: Orion pounds his chest and roars a second wind into his brothers, restoring +22 SP to the entire party.',
    },
    {
      skillId: 'llew_orion_second_wind',
      brother: 'orion',
      kind: 'sp_party',
      rank: 1,
      title: 'Ironclad Surge II',
      shortTitle: 'Ironclad Surge II',
      minLevel: 12,
      coinCost: 200,
      costType: 'wp',
      costAmount: 11,
      spRestore: 32,
      summary: '11 WP • Party brawler rally (+32 SP all)',
      description:
        'Orion\'s booming battle-bark shakes off fatigue across the line, restoring +32 SP to every standing brother.',
    },
    {
      skillId: 'llew_orion_second_wind',
      brother: 'orion',
      kind: 'sp_party',
      rank: 2,
      title: 'Ironclad Surge III',
      shortTitle: 'Ironclad Surge III',
      minLevel: 15,
      coinCost: 380,
      costType: 'wp',
      costAmount: 15,
      spRestore: 44,
      summary: '15 WP • Party brawler rally (+44 SP all)',
      description:
        'Pure brawler adrenaline surges through the formation, restoring +44 SP to the entire House Llew party.',
    },
    {
      skillId: 'llew_orion_second_wind',
      brother: 'orion',
      kind: 'sp_party',
      rank: 3,
      title: 'Ironclad Surge IV',
      shortTitle: 'Ironclad Surge IV',
      minLevel: 18,
      coinCost: 580,
      costType: 'wp',
      costAmount: 19,
      spRestore: 58,
      summary: '19 WP • Party brawler rally (+58 SP all)',
      description:
        'An unstoppable second wind from Orion\'s iron lungs, restoring +58 SP across all three brothers.',
    },
  ],
  llew_hawke_melee: [
    {
      skillId: 'llew_hawke_melee',
      brother: 'hawke',
      kind: 'melee',
      rank: 0,
      title: 'Breaker\'s Arc',
      shortTitle: 'Breaker\'s Arc',
      minLevel: 10,
      coinCost: 0,
      costType: 'sp',
      costAmount: 8,
      atkMult: 1.50,
      defPiercePct: 0.26,
      critChance: 0.20,
      summary: '8 SP • Sweeping greatsword cut (pierces 26% DEF)',
      description:
        'Hawke whips his oversized greatsword in a deceptive low-to-high arc for 1.50× ATK, cutting through 26% DEF with a 20% crit chance.',
    },
    {
      skillId: 'llew_hawke_melee',
      brother: 'hawke',
      kind: 'melee',
      rank: 1,
      title: 'Breaker\'s Arc II',
      shortTitle: 'Breaker\'s Arc II',
      minLevel: 11,
      coinCost: 200,
      costType: 'sp',
      costAmount: 11,
      atkMult: 1.68,
      defPiercePct: 0.32,
      critChance: 0.23,
      summary: '11 SP • Keen greatsword sweep (pierces 32% DEF)',
      description:
        'Tighter leverage turns Hawke\'s greatsword into a 1.68× ATK guard-breaker, piercing 32% DEF with a 23% crit chance.',
    },
    {
      skillId: 'llew_hawke_melee',
      brother: 'hawke',
      kind: 'melee',
      rank: 2,
      title: 'Breaker\'s Arc III',
      shortTitle: 'Breaker\'s Arc III',
      minLevel: 14,
      coinCost: 380,
      costType: 'sp',
      costAmount: 14,
      atkMult: 1.86,
      defPiercePct: 0.38,
      critChance: 0.26,
      summary: '14 SP • Fierce greatsword slash (pierces 38% DEF)',
      description:
        'A wickedly fast greatsword rend delivering 1.86× ATK and slicing through 38% DEF with a 26% crit chance.',
    },
    {
      skillId: 'llew_hawke_melee',
      brother: 'hawke',
      kind: 'melee',
      rank: 3,
      title: 'Breaker\'s Arc IV',
      shortTitle: 'Breaker\'s Arc IV',
      minLevel: 17,
      coinCost: 600,
      costType: 'sp',
      costAmount: 18,
      atkMult: 2.06,
      defPiercePct: 0.44,
      critChance: 0.30,
      summary: '18 SP • Master greatsword rend (pierces 44% DEF)',
      description:
        'Hawke\'s deadliest greatsword draw: a 2.06× ATK steel cyclone piercing 44% DEF with a 30% crit chance.',
    },
  ],
  llew_hawke_grit: [
    {
      skillId: 'llew_hawke_grit',
      brother: 'hawke',
      kind: 'grit',
      rank: 0,
      title: 'Kicked-Up Grit',
      shortTitle: 'Kicked-Up Grit',
      minLevel: 10,
      coinCost: 0,
      costType: 'wp',
      costAmount: 8,
      evadeBonusPct: 14,
      dmgReducePct: 16,
      reflectPct: 35,
      durationTurns: 3,
      summary: '8 WP • 3t: +14% evade, -16% dmg & 35% reflect',
      description:
        'Non-magical street-smart tactic: Hawke boots a blinding spray of gravel and dust into the foe\'s eyes, boosting party evasion (+14%), cutting enemy damage (-16%), and reflecting 35% of hit damage back for 3 rounds.',
    },
    {
      skillId: 'llew_hawke_grit',
      brother: 'hawke',
      kind: 'grit',
      rank: 1,
      title: 'Kicked-Up Grit II',
      shortTitle: 'Kicked-Up Grit II',
      minLevel: 12,
      coinCost: 200,
      costType: 'wp',
      costAmount: 11,
      evadeBonusPct: 19,
      dmgReducePct: 22,
      reflectPct: 50,
      durationTurns: 3,
      summary: '11 WP • 3t: +19% evade, -22% dmg & 50% reflect',
      description:
        'A sharper boot-flick and greatsword dust-fan shroud the line, granting +19% party evasion, -22% incoming damage, and 50% counter-reflect for 3 rounds.',
    },
    {
      skillId: 'llew_hawke_grit',
      brother: 'hawke',
      kind: 'grit',
      rank: 2,
      title: 'Kicked-Up Grit III',
      shortTitle: 'Kicked-Up Grit III',
      minLevel: 15,
      coinCost: 380,
      costType: 'wp',
      costAmount: 14,
      evadeBonusPct: 24,
      dmgReducePct: 28,
      reflectPct: 65,
      durationTurns: 3,
      summary: '14 WP • 3t: +24% evade, -28% dmg & 65% reflect',
      description:
        'Hawke whips up a stinging squall of road grit that throws foes off balance, granting +24% party evasion, -28% incoming damage, and 65% counter-reflect for 3 rounds.',
    },
    {
      skillId: 'llew_hawke_grit',
      brother: 'hawke',
      kind: 'grit',
      rank: 3,
      title: 'Kicked-Up Grit IV',
      shortTitle: 'Kicked-Up Grit IV',
      minLevel: 18,
      coinCost: 580,
      costType: 'wp',
      costAmount: 18,
      evadeBonusPct: 30,
      dmgReducePct: 34,
      reflectPct: 80,
      durationTurns: 3,
      summary: '18 WP • 3t: +30% evade, -34% dmg & 80% reflect',
      description:
        'Masterwork dirty-fighting brilliance: a choking cyclone of gravel and steel glare grants +30% party evasion, -34% incoming damage, and 80% counter-reflect for 3 rounds.',
    },
  ],
};

export const PATH_CORE_SKILL_UNLOCKS = {
  oakbreaker: 3,
  soothe: 6,
} as const;

export const PATH_HOLY_SPELLS: PathHolySpellDefinition[] = [
  {
    id: 'holy_smite',
    name: 'Briarburst',
    mpCost: 6,
    unlockLevel: 1,
    unlockSpellbookId: 'spellbook_sunbeam_hymnal',
    nonHoly: true,
    summary: '6 WP • Hedge-mage thorn burst (+Bleed 2t)',
    description:
      'Summons a snapping burst of hedge-magic thorns and wild gale effective against EVERY foe type, scaling with Path\'s level and Heal Power and inflicting Bleed (2t). Empowered (+18%) by the Sunbeam Hymnal.',
  },
  {
    id: 'holy_ray',
    name: 'Verdant Lash',
    mpCost: 14,
    unlockLevel: 6,
    nonHoly: true,
    summary: '14 WP • Wild-root surge (-12% DEF & self-mend)',
    description:
      'Calls a surging lance of wild roots and star-charged wind effective against EVERY foe type, piercing 72% DEF, cracking target DEF by 12%, and mending Path\'s HP.',
  },
  {
    id: 'astral_cataclysm',
    name: 'Astral Cataclysm',
    mpCost: 42,
    unlockLevel: 10,
    unlockSpellbookId: 'spellbook_astral_cataclysm',
    nonHoly: true,
    summary: '42 WP • Starfall barrage (pierces 56% DEF, hits all)',
    description:
      'Calls down a devastating cascade of sapphire-gold starlight meteors effective against EVERY foe type, piercing 56% DEF and striking all living enemies. Unlocked at Path Lv. 10 (or via the Grimoire of the Astral Tide for +15% bonus power).',
  },
  {
    id: 'holy_judgment',
    name: 'Dawnfire Judgment',
    mpCost: 24,
    unlockLevel: 15,
    unlockSpellbookId: 'spellbook_sanctified_radiance',
    summary: '24 WP • Radiant pillar & party mend (all foes)',
    description:
      'Unleashes a towering pillar of golden-white dawnfire effective against all foes (+25% vs specters) while mending all living allies in its warm afterglow.',
  },
];

export const ADVANCED_JOB_MAX_RANK = 5;

/**
 * Mastery Points required to advance from Rank 1→2, 2→3, 3→4, and 4→5.
 * Tuned so advancing through Ranks 2–5 requires sustained effort and multiple tough battles.
 */
export const MASTERY_RANK_XP_REQUIREMENTS: readonly number[] = [450, 850, 1400, 2200];

export const ADVANCED_JOBS: Record<import('./types').AdvancedJobId, import('./types').AdvancedJobDefinition> = {
  crimson_duelist: {
    id: 'crimson_duelist',
    member: 'brent',
    title: 'Scarlet Blade',
    badgeColor: '#a62632',
    tagline: 'Blistering rapier combos, lethal critical strikes, and crimson bleed pressure.',
    passiveName: 'Scarlet Cadence',
    passiveSummary: '+15% Melee Crit Chance, -2 SP cost on melee skills, & +3 bonus SP on Strike.',
    skillCommand: 'scarlet_tempest',
    skillName: 'Scarlet Tempest',
    skillCostType: 'sp',
    skillCost: 10,
    skillCategory: 'blade',
    skillSummary: '8 SP • 4-hit AoE rapier flurry (2.6× ATK, 55% DEF pierce, +10%/rk) + Crit & Bleed (3t)',
    skillDescription:
      'Unleashes a blinding 4-hit rapier tempest with elevated critical chance, piercing enemy guard and inflicting Crimson Bleed for 3 turns.',
    perRankBonus: {
      maxHp: 14,
      maxMp: 0,
      maxSp: 6,
      atk: 6,
      def: 2,
      healPower: 0,
    },
  },
  ward_marshal: {
    id: 'ward_marshal',
    member: 'brent',
    title: 'Ward-Marshal',
    badgeColor: '#94621f',
    tagline: 'Fortified party-wide Hunter wards, iron discipline, and punishing counter-strikes.',
    passiveName: 'Bastion Discipline',
    passiveSummary: '+10% extra damage mitigation & +25% counter-reflect power on all Hunter Wards.',
    skillCommand: 'marshals_bastion',
    skillName: "Marshal's Bastion",
    skillCostType: 'mp',
    skillCost: 10,
    skillCategory: 'wards',
    skillSummary: '10 WP • Party Bastion Ward (-56% to -64% dmg, 135%–195%+ATK counter, +5 SP/counter, 3t)',
    skillDescription:
      'Inscribes a commanding golden-crimson Bastion Ward around the entire party for 3 turns, cutting incoming foe damage sharply while launching swift counter-strikes whenever foes attack.',
    perRankBonus: {
      maxHp: 20,
      maxMp: 6,
      maxSp: 0,
      atk: 3,
      def: 6,
      healPower: 0,
    },
  },
  dawnbringer: {
    id: 'dawnbringer',
    member: 'path',
    title: 'Dawnbringer',
    badgeColor: '#b58420',
    tagline: 'Radiant holy sorcery blessed by Wyndham, paired with protective dawnlight barriers.',
    passiveName: 'Wyndham\'s Radiance',
    passiveSummary: '+20% Holy Spell power & +4 passive WP regeneration each turn.',
    skillCommand: 'radiant_aegis',
    skillName: 'Radiant Aegis',
    skillCostType: 'mp',
    skillCost: 20,
    skillCategory: 'holy',
    skillSummary: '20 WP • Heavy holy burst (+10%/rk) + Party Radiant Barrier (-28% to -36% dmg, 2–3t)',
    skillDescription:
      'Calls down a blazing column of consecrated dawnlight that sears the enemy (+25% vs specters) and wraps the entire party in a Radiant Barrier (-28% to -36% incoming damage).',
    perRankBonus: {
      maxHp: 12,
      maxMp: 8,
      maxSp: 0,
      atk: 2,
      def: 3,
      healPower: 7,
    },
  },
  hearth_alchemist: {
    id: 'hearth_alchemist',
    member: 'path',
    title: 'Hearth-Alchemist',
    badgeColor: '#2d7856',
    tagline: 'Potent restorative draughts, status cleansing, and masterful tonic & WP efficiency.',
    passiveName: 'Apothecary\'s Touch',
    passiveSummary: '+25% healing & cordial potency, and -2 WP cost on Path\'s healing skills.',
    skillCommand: 'elixir_of_renewal',
    skillName: 'Elixir of Renewal',
    skillCostType: 'mp',
    skillCost: 16,
    skillCategory: 'mend',
    skillSummary: '14 WP • Strong party heal (+10%/rk), cleanse, +6–14 SP/WP & Soothing Aura (2t)',
    skillDescription:
      'Releases an aromatic draught of golden hearth-herbs that heavily mends all living allies, cleanses battle weariness (+6 to +14 SP & WP to allies), and raises Soothing Aura for 2 turns.',
    perRankBonus: {
      maxHp: 18,
      maxMp: 8,
      maxSp: 0,
      atk: 0,
      def: 4,
      healPower: 6,
    },
  },
};

export const ADVANCED_JOBS_LIST: import('./types').AdvancedJobDefinition[] = Object.values(ADVANCED_JOBS);

export const RESOLVE_SURGE_INFO: Record<
  PartyMemberId,
  { name: string; shortSub: string; description: string }
> = {
  brent: {
    name: 'Golden Ward Flurry',
    shortSub: '3-hit crit flurry + 2t Ember Ward',
    description:
      'Unleashes a swift 3-hit golden-amber rapier flurry (never misses, piercing DEF, guaranteed final crit) and automatically inscribes a 2-turn Ember Ward (-35% foe dmg, ~10% ember return).',
  },
  path: {
    name: 'Sanctuary of Dawn',
    shortSub: 'Light party mend, +4 WP & radiant burst',
    description:
      'Calls down a canopy of dawnlight that lightly mends all allies (reviving KO\'d friends), restores +4 WP, raises Soothing Aura, and sears the enemy with holy radiance (never misses).',
  },
  sullivan: {
    name: 'Eclipse of a Thousand Echoes',
    shortSub: 'Twilight burst + Drain (2t) & Veil (2t)',
    description:
      'Summons a wheeling constellation of ancient memories for a focused twilight burst (never misses), inflicts Drained (2t), and raises a 2-turn Echo Veil.',
  },
};

export const MINI_CRYPT_SPELLBOOKS: SpellbookDefinition[] = [
  {
    id: 'spellbook_sanctified_radiance',
    title: 'Codex of Sanctified Radiance',
    cryptId: 'mini_crypt_ashen_bell',
    blessingSummary: '+5 Max WP (Party), +6 Heal Power (Path), unlocks Dawnfire Judgment & +15% Holy Spell Power',
    excerpt:
      'Bound in pale vellum and gold-leaf clasp, its illuminated margins detail ancient hymns of dawnfire used by moorland healers to turn back restless spirits. Path reads a single stanza aloud and feels warm radiance settle into his oak staff.',
    maxMpBonus: 5,
    pathHealBonus: 6,
  },
  {
    id: 'spellbook_warding_seals',
    title: 'Grimoire of Warding Seals',
    cryptId: 'mini_crypt_lantern_vault',
    blessingSummary: '+6 Max WP & +3 DEF (Party), +15% Hunter Ward Counter-Burn Power',
    excerpt:
      'An iron-clasped Hunter manual penned by the first bell-wardens of the Moorland Graveyard. Its geometric watercolor diagrams reveal how to weave violet-gold resonance directly into protective runes so every ward strikes back harder.',
    maxMpBonus: 6,
    defBonus: 3,
  },
  {
    id: 'spellbook_tidal_mending',
    title: 'Tome of Rising Tides',
    cryptId: 'tidal_shipwreck',
    blessingSummary: '+5 Max WP (Party), +5 Heal Power (Path), upgrades Gentle Mend (+25% heal) & Soothing Aura (+1 turn & +8 party WP)',
    excerpt:
      'Bound in salt-cured vellum with silver kelp clasps, this coastal healer\'s manual teaches how to channel the steady rhythm of incoming tides—deepening Gentle Mend and extending Soothing Aura with refreshing vigor.',
    maxMpBonus: 5,
    pathHealBonus: 5,
  },
  {
    id: 'spellbook_hearth_renewal',
    title: 'Codex of the Salt-Mender',
    cryptId: 'southern_coast',
    blessingSummary: '+5 Max WP (Party), +5 Heal Power (Path), upgrades Gentle Mend (+10 SP & +6 WP to target) & fortifies Soothing Aura',
    excerpt:
      'Recovered from a barnacle-sealed coastal cache, its hand-painted botanical marginalia describe sea-thrift infusions that restore stamina and willpower alongside every Gentle Mend.',
    maxMpBonus: 5,
    pathHealBonus: 5,
  },
  {
    id: 'spellbook_sea_beacon_psalms',
    title: 'Psalms of the Sea-Beacon',
    cryptId: 'tidal_grotto',
    blessingSummary: '+6 Max WP (Party), +6 Heal Power (Path), upgrades Sunbeam Smite, Sanctified Ray & Dawnfire Judgment (+22% Holy Power & stronger self/party mends)',
    excerpt:
      'Inlaid with slivers of singing aquamarine sea-glass, these luminous hymns amplify every holy spell Path casts—turning Sanctified Ray and Dawnfire Judgment into radiant coastal beacons.',
    maxMpBonus: 6,
    pathHealBonus: 6,
  },
  {
    id: 'spellbook_astral_cataclysm',
    title: 'Grimoire of the Astral Tide',
    cryptId: 'tidal_beacon',
    blessingSummary: '+8 Max WP (Party), +8 Heal Power (Path), unlocks Path\'s ultimate all-purpose spell: Astral Cataclysm (42 WP)',
    excerpt:
      'A star-chart grimoire sealed inside Stormwatch Sea-Keep\'s inner vault. Its celestial diagrams weave ocean tides and starfall into Astral Cataclysm—a pure, all-purpose torrent of starlight that shatters any foe regardless of nature.',
    maxMpBonus: 8,
    pathHealBonus: 8,
  },
];

export const MOORLAND_MINI_CRYPTS: MiniCryptDefinition[] = [
  {
    id: 'mini_crypt_ashen_bell',
    name: 'Crypt of the Ashen Bell',
    x: 8450,
    y: 5250,
    bossKind: 'crypt_bell_keeper',
    bossSpawnId: 'graveyard_minicrypt_ashen_bell',
    rewardItemId: 'grave_silver_rapier',
    relicItemId: 'ashen_bell_reliquary',
    spellbookId: 'spellbook_sanctified_radiance',
    coinReward: 65,
    xpReward: 75,
    loreIntro:
      'A mossy burial vault tucked deep in the misty southern fenlands. Warm candlelight flickers behind a half-ajar iron gate, illuminating an enchanted crypt chest holding a gleaming Hunter rapier, an Ashen Bell Reliquary, and an ancient spellbook—guarded by the towering Warden of the Ashen Bell.',
  },
  {
    id: 'mini_crypt_lantern_vault',
    name: 'Vault of the Lantern Bearer',
    x: 26200,
    y: -450,
    bossKind: 'crypt_lantern_wraith',
    bossSpawnId: 'graveyard_minicrypt_lantern_vault',
    rewardItemId: 'consecrated_ward_talisman',
    relicItemId: 'sepulcher_starlight_censer',
    spellbookId: 'spellbook_warding_seals',
    coinReward: 75,
    xpReward: 85,
    loreIntro:
      'An overgrown stone sepulcher standing alone in the quiet eastern highland reaches. An enchanted vault chest glints beside a cold amber lantern—filled with a Consecrated Ward Talisman, a Sepulcher Starlight Censer, and a rare Hunter grimoire—guarded by the restless Sepulcher Lantern Wraith.',
  },
];

export const MOORLAND_WARD_GRAVES: Array<{ id: string; name: string; x: number; y: number }> = [
  { id: 'grave_ward_nw', name: 'Northwestern Elder Grave', x: 5375, y: 3445 },
  { id: 'grave_ward_ne', name: 'Northeastern Bell-Ringer Grave', x: 5770, y: 3445 },
  { id: 'grave_ward_sw', name: 'Southwestern Lantern-Keeper Grave', x: 5355, y: 3715 },
];

export const EQUIPMENT_ITEMS: EquipmentItemDefinition[] = [
  {
    id: 'tideglass_ward_charm',
    name: 'Tideglass Ward-Charm',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    defBonus: 8,
    speedBonus: 3,
    maxHpBonus: 28,
    maxMpBonus: 14,
    sellValue: 180,
    description: 'A sea-smoothed sapphire prism recovered from the Westcliff Tidal Waystone (+6 ATK, +8 DEF, +3 SPD, +28 Max HP, +14 Max WP).',
  },
  {
    id: 'saltwind_hunters_mantle',
    name: 'Saltwind Hunter\'s Mantle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 12,
    speedBonus: 3,
    maxHpBonus: 42,
    maxMpBonus: 12,
    sellValue: 220,
    description: 'Storm-treated coastal cloak woven with silver thread from Eastcove\'s shrine (+12 DEF, +3 SPD, +42 Max HP, +12 Max WP).',
  },
  {
    id: 'seaward_runeblade',
    name: 'Seaward Runeblade',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 20,
    defBonus: 7,
    speedBonus: 4,
    maxHpBonus: 32,
    maxMpBonus: 16,
    sellValue: 280,
    description: 'A wave-etched silver rapier tempered by coastal wards at Galebreak Headland (+20 ATK, +7 DEF, +4 SPD, +32 Max HP, +16 Max WP).',
  },
  // The Salted Anchor — Tide-Draw 21 High-Stakes Prize Vault Exclusives
  {
    id: 'salted_anchor_compass',
    name: "Gilded Mariner's Sextant",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 9,
    defBonus: 9,
    speedBonus: 5,
    maxHpBonus: 36,
    maxMpBonus: 16,
    sellValue: 320,
    description: "An inlaid brass navigator's sextant won from Dealer Trystan's high-stakes vault in Saltport Harbor (+9 ATK, +9 DEF, +5 SPD, +36 Max HP, +16 Max WP).",
  },
  {
    id: 'abyssal_pearl_locket',
    name: 'Abyssal Pearl Medallion',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    defBonus: 15,
    speedBonus: 4,
    maxHpBonus: 55,
    maxMpBonus: 22,
    healPowerBonus: 10,
    sellValue: 480,
    description: 'A deep-sea iridescent pearl set in salt-proof filigree, prized by seasoned Saltport captains (+6 ATK, +15 DEF, +4 SPD, +55 Max HP, +22 Max WP, +10 Heal).',
  },
  {
    id: 'corsair_lucky_band',
    name: "Corsair's Gilded Signet",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 14,
    defBonus: 10,
    speedBonus: 6,
    maxHpBonus: 40,
    resolveGainPct: 25,
    sellValue: 650,
    description: "A lucky admiral's signet ring etched with four harbor suits, reserved for Tide-Draw 21 high rollers (+14 ATK, +10 DEF, +6 SPD, +40 Max HP, +25% Resolve).",
  },
  {
    id: 'salted_tide_sabre',
    name: 'Tidebreaker Boarding Sabre',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 25,
    defBonus: 9,
    speedBonus: 5,
    maxHpBonus: 38,
    maxMpBonus: 18,
    sellValue: 750,
    description: "A masterwork navy-gilded dueling sabre from The Salted Anchor's back-room vault (+25 ATK, +9 DEF, +5 SPD, +38 Max HP, +18 Max WP).",
  },
  {
    id: 'harbor_stormglass_rod',
    name: 'Stormglass Beacon Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 14,
    defBonus: 10,
    speedBonus: 4,
    healPowerBonus: 22,
    maxHpBonus: 42,
    maxMpBonus: 26,
    sellValue: 750,
    description: 'A lighthouse-crystal staff that channels calming tide-light from Saltport Harbor (+14 ATK, +10 DEF, +4 SPD, +22 Heal, +42 Max HP, +26 Max WP).',
  },
  {
    id: 'corsair_twin_rapiers',
    name: 'Gilded Corsair Twin-Blades',
    slot: 'weapon',
    weaponClass: 'dual_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['brent'],
    atkBonus: 25,
    defBonus: 9,
    speedBonus: 5,
    maxHpBonus: 36,
    maxMpBonus: 18,
    sellValue: 750,
    description: "A matched pair of gilt-hilted maritime dueling blades from Trystan's Admiral's Vault (+25 ATK, +9 DEF, +5 SPD, +36 Max HP, +18 Max WP).",
  },
  {
    id: 'sea_iron_boarding_axe',
    name: 'Barnacle-Etched Boarding Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['path'],
    atkBonus: 24,
    defBonus: 12,
    speedBonus: 3,
    maxHpBonus: 48,
    maxMpBonus: 14,
    sellValue: 750,
    description: "A heavy sea-iron boarding war-axe tempered against salt and storm from Trystan's Admiral's Vault (+24 ATK, +12 DEF, +3 SPD, +48 Max HP, +14 Max WP).",
  },
  {
    id: 'tideforged_greatsword',
    name: "Tideforged Admiral's Claymore",
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['sullivan'],
    atkBonus: 26,
    defBonus: 10,
    speedBonus: 4,
    maxHpBonus: 44,
    maxMpBonus: 16,
    sellValue: 750,
    description: "A wave-patterned ceremonial claymore kept locked in The Salted Anchor's highest-stakes vault (+26 ATK, +10 DEF, +4 SPD, +44 Max HP, +16 Max WP).",
  },
  {
    id: 'beacon_keepers_storm_rapier',
    name: 'Stormwatch Fresnel Rapier',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 27,
    defBonus: 10,
    speedBonus: 6,
    maxHpBonus: 46,
    maxMpBonus: 22,
    resolveGainPct: 15,
    sellValue: 820,
    description: 'A storm-lit dueling rapier forged from the Sunken Beacon\'s Fresnel brass and tide-tempered steel (+27 ATK, +10 DEF, +6 SPD, +46 Max HP, +22 Max WP, +15% Resolve).',
  },
  {
    id: 'beacon_keepers_aegis_axe',
    name: 'Fresnel Storm-Cleaver',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['path', 'orion'],
    atkBonus: 28,
    defBonus: 13,
    speedBonus: 4,
    maxHpBonus: 54,
    maxMpBonus: 18,
    resolveGainPct: 15,
    sellValue: 820,
    description: 'A thunder-etched lighthouse war-axe claimed from the Keeper of the Sunken Beacon (+28 ATK, +13 DEF, +4 SPD, +54 Max HP, +18 Max WP, +15% Resolve).',
  },
  {
    id: 'nick_amber_war_scythe',
    name: 'Amber-Runed War Scythe',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 18,
    defBonus: 6,
    speedBonus: 3,
    maxHpBonus: 35,
    resolveGainPct: 20,
    sellValue: 0,
    description: 'Nick\'s dramatic mystical war scythe—a weathered iron crescent blade etched with glowing amber runes (+18 ATK, +6 DEF, +3 SPD, +35 Max HP, +20% Resolve).',
  },
  {
    id: 'trail_iron_rapier',
    name: 'Trail-Forged Field Rapier',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 6,
    defBonus: 2,
    speedBonus: 2,
    maxHpBonus: 10,
    sellValue: 45,
    description: 'Sturdy standard-issue Hunter rapier balanced for long southern road patrols (+6 ATK, +2 DEF, +2 SPD, +10 Max HP).',
  },
  {
    id: 'oak_scout_staff',
    name: 'Ash-Bound Scout Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 4,
    speedBonus: 1,
    healPowerBonus: 8,
    maxMpBonus: 10,
    sellValue: 45,
    description: 'Iron-shod ashwood quarterstaff carried by southern Hunter field medics (+4 ATK, +1 SPD, +8 Heal, +10 Max WP).',
  },
  {
    id: 'hunter_field_charm',
    name: 'Hunter\'s Brass Field Buckle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 4,
    speedBonus: 1,
    maxHpBonus: 16,
    sellValue: 38,
    description: 'Dependable leather-and-brass clasp issued at southern Hunter camps (+3 ATK, +4 DEF, +1 SPD, +16 Max HP).',
  },
  // Southern Road Curio Cart — Level 10–20 Cursed & Non-Cursed Relics
  {
    id: 'sr_cursed_dusk_fang',
    name: 'Cursed Dusk-Fang Pendant',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 14,
    defBonus: -5,
    speedBonus: 3,
    resolveGainPct: 22,
    isCursed: true,
    curseNote: 'Cursed Tradeoff: -5 DEF in exchange for fierce +14 ATK, +3 SPD & +22% Resolve Gain.',
    sellValue: 135,
    description: 'A jagged crimson-veined fang that sharpens strikes at the cost of your guard (+14 ATK, +3 SPD, +22% Resolve, -5 DEF).',
  },
  {
    id: 'sr_cursed_hollow_bell',
    name: 'Hollow-Bell Chime (Cursed)',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 10,
    speedBonus: 2,
    healPowerBonus: 18,
    resonanceBonus: 18,
    maxHpBonus: -28,
    isCursed: true,
    curseNote: 'Cursed Tradeoff: -28 Max HP in exchange for potent +10 ATK, +2 SPD, +18 Heal & +18 Resonance.',
    sellValue: 140,
    description: 'A cracked silver handbell humming with eerie resonance (+10 ATK, +2 SPD, +18 Heal, +18 Resonance, -28 Max HP).',
  },
  {
    id: 'sr_cursed_ember_shackle',
    name: 'Blood-Oath Ember Shackle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 16,
    speedBonus: -2,
    maxHpBonus: 26,
    mpCostPenalty: 3,
    isCursed: true,
    curseNote: 'Cursed Tradeoff: -2 SPD & +3 WP cost on skills in exchange for +16 ATK & +26 Max HP.',
    sellValue: 145,
    description: 'A heavy blackened-iron cuff that fuels brutal strikes (+16 ATK, +26 Max HP, -2 SPD, +3 Skill WP Cost).',
  },
  {
    id: 'sr_relic_sage_compass',
    name: 'Sagehill Wayfarer\'s Compass',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 7,
    defBonus: 7,
    speedBonus: 3,
    maxHpBonus: 28,
    maxMpBonus: 14,
    sellValue: 125,
    description: 'Clean brass-and-jade trail compass prized by veteran southern scouts (+7 ATK, +7 DEF, +3 SPD, +28 Max HP, +14 Max WP).',
  },
  {
    id: 'sr_relic_amber_signet',
    name: 'Amber-Lantern Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 8,
    defBonus: 6,
    speedBonus: 2,
    resolveGainPct: 14,
    maxHpBonus: 22,
    sellValue: 130,
    description: 'Warm amber-set band that steadies focus in drawn-out fights (+8 ATK, +6 DEF, +2 SPD, +22 Max HP, +14% Resolve).',
  },
  {
    id: 'sr_relic_river_charm',
    name: 'Sagewater Pearl Brooch',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 9,
    speedBonus: 2,
    healPowerBonus: 12,
    maxHpBonus: 32,
    maxMpBonus: 18,
    sellValue: 128,
    description: 'Smooth river-pearl clasp that cools fever and wards off heavy blows (+9 DEF, +2 SPD, +12 Heal, +32 Max HP, +18 Max WP).',
  },
  // Story-Arc-Gated Weapon Classes (Dual Rapiers, War Axe, Greatsword — never sold or dropped on Southern Road)
  {
    id: 'duelist_twin_rapiers',
    name: 'Silver-Hilted Dual Rapiers',
    slot: 'weapon',
    weaponClass: 'dual_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton'],
    atkBonus: 10,
    speedBonus: 4,
    resolveGainPct: 10,
    sellValue: 110,
    description: 'Matched pair of slender dueling rapiers balanced for rapid twin-blade parries (+10 ATK, +4 SPD, +10% Resolve).',
  },
  {
    id: 'silvered_twin_rapiers',
    name: 'Gale-Edge Dual Rapiers',
    slot: 'weapon',
    weaponClass: 'dual_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton'],
    atkBonus: 16,
    defBonus: 4,
    speedBonus: 6,
    resolveGainPct: 15,
    sellValue: 220,
    description: 'Masterwork twin blades tempered for high-level duels (+16 ATK, +4 DEF, +6 SPD, +15% Resolve).',
  },
  {
    id: 'quartz_heart_rapiers',
    name: 'Quartz-Heart Twin Rapiers',
    slot: 'weapon',
    weaponClass: 'dual_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton'],
    atkBonus: 19,
    defBonus: 6,
    speedBonus: 6,
    maxMpBonus: 15,
    resolveGainPct: 18,
    sellValue: 280,
    description:
      'Resonant amber-quartz twin rapiers claimed from the Quartz-Heart Golem in Sagehollow Cavern (+19 ATK, +6 DEF, +6 SPD, +15 Max WP, +18% Resolve).',
  },
  {
    id: 'quartz_heart_rapier',
    name: 'Quartz-Heart Resonant Rapier',
    slot: 'weapon',
    weaponClass: 'rapier',
    allowedMembers: ['brent'],
    atkBonus: 19,
    defBonus: 6,
    speedBonus: 6,
    maxMpBonus: 15,
    resolveGainPct: 18,
    sellValue: 280,
    description:
      'An amber-quartz ward-tempered rapier claimed from the Quartz-Heart Golem in Sagehollow Cavern (+19 ATK, +6 DEF, +6 SPD, +15 Max WP, +18% Resolve).',
  },
  {
    id: 'heartwood_briar_mantle',
    name: 'Heartwood Briar Mantle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    defBonus: 11,
    maxHpBonus: 48,
    maxMpBonus: 16,
    speedBonus: 4,
    sellValue: 310,
    description:
      'A supple woodland mantle woven from living oak heartwood fiber and golden briar thread, found in the Whispering Tree-Shrine (+11 DEF, +48 Max HP, +16 Max WP, +4 SPD).',
  },
  {
    id: 'heartwood_cleaver_axe',
    name: 'Heartwood Cleaver War Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['orion'],
    atkBonus: 21,
    defBonus: 6,
    maxHpBonus: 42,
    resolveGainPct: 16,
    sellValue: 320,
    description:
      'A heavy war axe hafted in living Briarwood heartwood claimed from the Hollow Guardian (+21 ATK, +6 DEF, +42 Max HP, +16% Resolve).',
  },
  {
    id: 'nullsilver_greatsword',
    name: 'Null-Silver Greatsword',
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['hawke'],
    atkBonus: 23,
    defBonus: 6,
    maxHpBonus: 34,
    resolveGainPct: 18,
    sellValue: 350,
    description:
      'A radiant null-silver greatsword claimed from the Relic Knight in Mossveil Catacomb (+23 ATK, +6 DEF, +34 Max HP, +18% Resolve).',
  },
  {
    id: 'starwell_sovereign_signet',
    name: 'Starwell Sovereign Signet',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 10,
    defBonus: 10,
    maxHpBonus: 55,
    maxMpBonus: 25,
    speedBonus: 8,
    resolveGainPct: 20,
    sellValue: 480,
    description:
      'An abyssal star-gold signet claimed from The Sunken Starwell astrolabe (+10 ATK, +10 DEF, +55 Max HP, +25 Max WP, +8 SPD, +20% Resolve).',
  },
  {
    id: 'navigator_astrolabe_crest',
    name: "Navigator's Astrolabe Crest",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    atkBonus: 12,
    defBonus: 10,
    maxHpBonus: 45,
    maxMpBonus: 22,
    speedBonus: 6,
    resolveGainPct: 15,
    sellValue: 380,
    description:
      'A silver-and-brass celestial astrolabe relic recovered from the hidden Sunken Astrolabe Chamber (+12 ATK, +10 DEF, +45 Max HP, +22 Max WP, +6 SPD, +15% Resolve).',
  },
  {
    id: 'llew_silver_dueling_pistols',
    name: 'Silver-Chased Dual Pistols',
    slot: 'weapon',
    weaponClass: 'censer',
    allowedMembers: ['sullivan'],
    atkBonus: 22,
    defBonus: 4,
    speedBonus: 6,
    maxHpBonus: 24,
    sellValue: 320,
    description:
      'A matched pair of walnut-and-silver dueling pistols selected by Lady Elenora Llew from the Stronghold Armory (+22 ATK, +4 DEF, +6 SPD, +24 Max HP).',
  },
  {
    id: 'llew_markswoman_monocle',
    name: "Matriarch's Sighting Monocle",
    slot: 'trinket',
    allowedMembers: ['sullivan'],
    atkBonus: 10,
    defBonus: 8,
    speedBonus: 5,
    maxMpBonus: 18,
    sellValue: 260,
    description:
      'A filigree brass-and-quartz markswoman trinket calibrated for pinpoint dual-pistol volleys (+10 ATK, +8 DEF, +5 SPD, +18 Max WP).',
  },
  {
    id: 'sullivan_indigo_hearth_focus',
    name: 'Indigo Hearthguard Signet',
    slot: 'weapon',
    weaponClass: 'censer',
    allowedMembers: ['brent', 'sullivan'],
    atkBonus: 21,
    defBonus: 6,
    speedBonus: 4,
    resonanceBonus: 18,
    maxMpBonus: 24,
    sellValue: 310,
    description:
      'An ancient First Vigil resonance focus attuned to Sullivan\'s Indigo Remnant power (+21 ATK, +6 DEF, +4 SPD, +18 Resonance, +24 Max WP).',
  },
  {
    id: 'sullivan_veiled_resonance_charm',
    name: 'Veiled Resonance Talisman',
    slot: 'trinket',
    allowedMembers: ['brent', 'sullivan'],
    atkBonus: 10,
    defBonus: 8,
    speedBonus: 5,
    maxHpBonus: 20,
    maxMpBonus: 22,
    resonanceBonus: 12,
    resolveGainPct: 12,
    sellValue: 260,
    description:
      'A silver-filigree twilight charm tuned to Sullivan\'s Veiled Remnant aura, amplifying his resonance strikes and Resolve flow (+10 ATK, +8 DEF, +5 SPD, +20 Max HP, +22 Max WP, +12 Resonance, +12% Resolve).',
  },
  {
    id: 'iron_cleaver_war_axe',
    name: 'Heavy Iron War Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['orion'],
    atkBonus: 13,
    speedBonus: -2,
    maxHpBonus: 18,
    sellValue: 110,
    description: 'Broad-headed steel war axe built to split heavy shields and stone-hide beasts (+13 ATK, +18 Max HP, -2 SPD).',
  },
  {
    id: 'cragstone_war_axe',
    name: 'Cragbreaker War Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['orion'],
    atkBonus: 20,
    defBonus: 3,
    speedBonus: -3,
    maxHpBonus: 32,
    sellValue: 225,
    description: 'Massive forged war axe weighted for devastating level 10–20 cleaves (+20 ATK, +3 DEF, +32 Max HP, -3 SPD).',
  },
  {
    id: 'knight_broad_greatsword',
    name: 'Tempered Steel Greatsword',
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['hawke'],
    atkBonus: 12,
    defBonus: 4,
    speedBonus: -1,
    maxHpBonus: 16,
    sellValue: 110,
    description: 'Two-handed broad greatsword delivering sweeping arcs and sturdy guards (+12 ATK, +4 DEF, +16 Max HP, -1 SPD).',
  },
  {
    id: 'sunforged_greatsword',
    name: 'Highland Vanguard Greatsword',
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['hawke'],
    atkBonus: 18,
    defBonus: 7,
    speedBonus: -1,
    maxHpBonus: 28,
    sellValue: 225,
    description: 'Heavy master-forged greatsword balanced for veteran front-line clashes (+18 ATK, +7 DEF, +28 Max HP, -1 SPD).',
  },
  // L Story Treasure Chest & Drop Upgrades (Mid-Tier Weapons, Armor & Trinkets for Pemberton, Orion & Hawke)
  {
    id: 'llew_crimson_dueling_rapiers',
    name: 'Crimson Crest Dual Rapiers',
    slot: 'weapon',
    weaponClass: 'dual_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton'],
    atkBonus: 13,
    defBonus: 2,
    speedBonus: 5,
    resolveGainPct: 12,
    sellValue: 165,
    description: 'Fine ruby-pommeled twin rapiers forged for aristocratic road duels (+13 ATK, +2 DEF, +5 SPD, +12% Resolve).',
  },
  {
    id: 'llew_stormforged_war_axe',
    name: 'Stormforged Cleaver War Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['orion'],
    atkBonus: 16,
    defBonus: 2,
    speedBonus: -2,
    maxHpBonus: 24,
    sellValue: 165,
    description: 'Broad storm-quenched battleaxe weighted to crush heavy armor and stone hides (+16 ATK, +2 DEF, +24 Max HP, -2 SPD).',
  },
  {
    id: 'llew_lionguard_greatsword',
    name: 'Lionguard Claymore Greatsword',
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['hawke'],
    atkBonus: 15,
    defBonus: 5,
    speedBonus: -1,
    maxHpBonus: 22,
    sellValue: 165,
    description: 'Fullered highland greatsword with a gilded lion crossguard (+15 ATK, +5 DEF, +22 Max HP, -1 SPD).',
  },
  {
    id: 'llew_velvet_brigandine',
    name: 'House Llew Velvet Brigandine',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    defBonus: 7,
    maxHpBonus: 26,
    speedBonus: 3,
    sellValue: 150,
    description: 'Tailored velvet riding coat lined with riveted steel plates (+7 DEF, +3 SPD, +26 Max HP).',
  },
  {
    id: 'llew_noble_duelist_cape',
    name: 'Silver-Trimmed Duelist Mantle',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 5,
    defBonus: 5,
    speedBonus: 5,
    resolveGainPct: 12,
    sellValue: 165,
    description: 'Weighted half-cape woven with silver wire for swift parries and commanding presence (+5 ATK, +5 DEF, +5 SPD, +12% Resolve).',
  },
  {
    id: 'llew_signet_ring',
    name: 'Heirloom Lion Signet Ring',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 6,
    defBonus: 4,
    speedBonus: 2,
    maxMpBonus: 16,
    resolveGainPct: 10,
    sellValue: 175,
    description: 'Heavy gold signet engraved with a roaring lion that steels the wearer\'s resolve (+6 ATK, +4 DEF, +2 SPD, +16 Max WP, +10% Resolve).',
  },
  {
    id: 'llew_lioncrest_pauldrons',
    name: 'Gilded Lioncrest Pauldrons',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 4,
    defBonus: 9,
    speedBonus: -1,
    maxHpBonus: 32,
    sellValue: 195,
    description: 'Articulated shoulder plates chased with House Llew\'s heraldry (+4 ATK, +9 DEF, +32 Max HP, -1 SPD).',
  },
  {
    id: 'llew_ironbound_baldric',
    name: 'Reinforced Vanguard Baldric',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 7,
    defBonus: 6,
    speedBonus: 1,
    maxHpBonus: 28,
    sellValue: 205,
    description: 'Heavy steel-buckled sword belt built for quick draws and punishing strikes (+7 ATK, +6 DEF, +1 SPD, +28 Max HP).',
  },
  {
    id: 'llew_vanguard_gorget',
    name: 'Tempered Vanguard Gorget',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 3,
    defBonus: 10,
    speedBonus: -1,
    maxHpBonus: 38,
    maxMpBonus: 12,
    sellValue: 215,
    description: 'Masterwork tempered-steel collar armor forged for noble captains (+3 ATK, +10 DEF, +38 Max HP, +12 Max WP, -1 SPD).',
  },
  {
    id: 'finch_crafted_gear_charm',
    name: "Finch's Brass-Gear Riding Charm",
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 4,
    defBonus: 4,
    speedBonus: 5,
    resolveGainPct: 15,
    sellValue: 180,
    description: 'A custom spring-wound brass charm crafted by Finch Branwen for Hawke after their meadow race (+4 ATK, +4 DEF, +5 SPD, +15% Resolve).',
  },
  {
    id: 'starwell_astral_twin_rapiers',
    name: 'Astral-Inlaid Twin Rapiers',
    slot: 'weapon',
    weaponClass: 'twin_rapiers',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton'],
    atkBonus: 24,
    defBonus: 4,
    speedBonus: 7,
    maxHpBonus: 28,
    resolveGainPct: 18,
    sellValue: 340,
    description: 'Lv. 18 Starwell Forged • Matched silver-slate dueling blades etched with glowing constellation lines (+24 ATK, +4 DEF, +7 SPD, +28 Max HP, +18% Resolve).',
  },
  {
    id: 'starwell_eclipse_war_axe',
    name: 'Eclipse-Forged Great Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['orion'],
    atkBonus: 27,
    defBonus: 6,
    speedBonus: 2,
    maxHpBonus: 48,
    resolveGainPct: 14,
    sellValue: 355,
    description: 'Lv. 18 Starwell Forged • Heavy obsidian-rimmed battleaxe balanced with a brass orrery counterweight (+27 ATK, +6 DEF, +2 SPD, +48 Max HP, +14% Resolve).',
  },
  {
    id: 'starwell_zenith_greatsword',
    name: 'Zenith Constellation Claymore',
    slot: 'weapon',
    weaponClass: 'greatsword',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['hawke'],
    atkBonus: 25,
    defBonus: 7,
    speedBonus: 4,
    maxHpBonus: 38,
    resolveGainPct: 16,
    sellValue: 350,
    description: 'Lv. 18 Starwell Forged • Broad star-steel greatsword whose fuller hums with pale violet starlight (+25 ATK, +7 DEF, +4 SPD, +38 Max HP, +16% Resolve).',
  },
  {
    id: 'starwell_orrery_duelist_cloak',
    name: 'Starwell Meridian Cloak',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 8,
    defBonus: 10,
    speedBonus: 6,
    maxHpBonus: 42,
    resolveGainPct: 16,
    sellValue: 310,
    description: 'Lv. 18 Starwell Gear • Midnight-indigo mantle threaded with starlight wire and brass clasps (+8 ATK, +10 DEF, +6 SPD, +42 Max HP, +16% Resolve).',
  },
  {
    id: 'starwell_obsidian_heart_plate',
    name: 'Obsidian Star-Heart Cuirass',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 6,
    defBonus: 14,
    maxHpBonus: 58,
    maxMpBonus: 20,
    sellValue: 325,
    description: 'Lv. 18 Starwell Gear • Layered dark-slate breastplate inlaid with protective silver sigils (+6 ATK, +14 DEF, +58 Max HP, +20 Max WP).',
  },
  {
    id: 'starwell_astral_compass_ring',
    name: 'Celestial Wayfarer Signet',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 10,
    defBonus: 8,
    speedBonus: 7,
    maxHpBonus: 30,
    resolveGainPct: 18,
    sellValue: 335,
    description: 'Lv. 18 Starwell Gear • Brass astrolabe ring tuned to sharpen reflexes and resolve (+10 ATK, +8 DEF, +7 SPD, +30 Max HP, +18% Resolve).',
  },
  {
    id: 'starwell_sovereign_crown_clasp',
    name: 'Astral Sovereign Crown-Clasp',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 14,
    defBonus: 14,
    speedBonus: 8,
    maxHpBonus: 55,
    maxMpBonus: 24,
    resolveGainPct: 20,
    sellValue: 480,
    description: '★ Vault Relic • Golden star-compass clasp forged for House Llew champions (+14 ATK, +14 DEF, +8 SPD, +55 Max HP, +24 Max WP, +20% Resolve).',
  },
  {
    id: 'starwell_vanguard_pauldron',
    name: 'Starwell Vanguard Pauldrons',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 11,
    defBonus: 12,
    maxHpBonus: 48,
    maxMpBonus: 16,
    sellValue: 330,
    description: 'Lv. 18 Starwell Gear • Meteoric-steel shoulder plates etched with House Llew wards (+11 ATK, +12 DEF, +48 Max HP, +16 Max WP).',
  },
  {
    id: 'starwell_starlight_baldric',
    name: 'Astral-Woven Duelist Baldric',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 12,
    defBonus: 9,
    speedBonus: 6,
    maxHpBonus: 40,
    resolveGainPct: 15,
    sellValue: 340,
    description: 'Lv. 18 Starwell Gear • Reinforced silver-thread sword belt balanced for swift counters (+12 ATK, +9 DEF, +6 SPD, +40 Max HP, +15% Resolve).',
  },
  {
    id: 'starwell_starforged_war_belt',
    name: 'Starforged Lion War-Belt',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 13,
    defBonus: 11,
    speedBonus: 4,
    maxHpBonus: 50,
    maxMpBonus: 20,
    sellValue: 360,
    description: 'Lv. 19 Starwell Gear • Heavy star-iron war belt empowering every strike (+13 ATK, +11 DEF, +4 SPD, +50 Max HP, +20 Max WP).',
  },
  {
    id: 'starwell_eclipse_crest_mantle',
    name: 'Eclipse-Crest Sovereign Mantle',
    slot: 'trinket',
    storyArcGated: 'llew_brothers',
    allowedMembers: ['pemberton', 'orion', 'hawke'],
    atkBonus: 13,
    defBonus: 13,
    speedBonus: 7,
    maxHpBonus: 60,
    resolveGainPct: 20,
    sellValue: 450,
    description: '★ Vault Relic • Midnight-velvet war mantle lined with star-silver mail (+13 ATK, +13 DEF, +7 SPD, +60 Max HP, +20% Resolve).',
  },
  {
    id: 'brents_legendary_boomstick',
    name: 'Brent\'s Legendary Boomstick',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 14,
    defBonus: 3,
    speedBonus: 1,
    maxHpBonus: 20,
    maxMpBonus: 10,
    sellValue: 420,
    description:
      'A thunderous, brass-inlaid double-barreled arcane blunderbuss crafted especially for Brent by Dark Chicken. Etched with laughing ember-runes that pack a serious wallop (+14 ATK, +3 DEF, +1 SPD, +20 Max HP, +10 Max WP).',
  },
  // Level 10 World Refresh — High-Tier Lv. 10–20 Treasures (Chests & Fishing)
  {
    id: 'hearthguard_sunblade',
    name: 'Hearthguard Sunblade',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 11,
    defBonus: 4,
    speedBonus: 3,
    maxHpBonus: 24,
    sellValue: 260,
    description: 'Master-forged rapier tempered in old Hearthguard embers for Brent (+11 ATK, +4 DEF, +3 SPD, +24 Max HP).',
  },
  {
    id: 'astral_briar_staff',
    name: 'Astral Briar Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 7,
    speedBonus: 3,
    healPowerBonus: 18,
    maxMpBonus: 18,
    sellValue: 250,
    description: 'Moon-blessed heartwood staff humming with restorative starlight for Path (+7 ATK, +3 SPD, +18 Heal, +18 Max WP).',
  },
  {
    id: 'starveil_censer',
    name: 'Starveil Hearthguard Censer',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 10,
    speedBonus: 3,
    resonanceBonus: 20,
    maxMpBonus: 18,
    sellValue: 265,
    description: 'Ancient silver Hearthguard relic that amplifies Sullivan\'s twilight resonance (+10 ATK, +3 SPD, +20 Resonance, +18 Max WP).',
  },
  {
    id: 'sovereign_hearth_band',
    name: 'Sovereign Hearth Band',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    defBonus: 6,
    speedBonus: 3,
    maxHpBonus: 28,
    maxMpBonus: 16,
    sellValue: 280,
    description: 'Refreshed high-tier treasure ring forged for veteran Lv. 10–20 travelers (+6 ATK, +6 DEF, +3 SPD, +28 Max HP, +16 Max WP).',
  },
  {
    id: 'abyssal_angler_crown',
    name: 'Abyssal Angler\'s Crown',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 5,
    defBonus: 7,
    speedBonus: 2,
    maxHpBonus: 26,
    maxMpBonus: 18,
    sellValue: 290,
    description: 'Rare sunken treasure hauled from refreshed Teyrnas ponds (+5 ATK, +7 DEF, +2 SPD, +26 Max HP, +18 Max WP).',
  },
  {
    id: 'arena_bronze_signet',
    name: 'Arena Bronze Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    defBonus: 6,
    speedBonus: 1,
    maxHpBonus: 24,
    sellValue: 220,
    description: 'Hammered bronze sparring ring awarded for clearing Tier III of the Combat Training Arena (+6 ATK, +6 DEF, +1 SPD, +24 Max HP).',
  },
  {
    id: 'vanguard_war_medallion',
    name: 'Vanguard War-Medallion',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 10,
    defBonus: 8,
    speedBonus: 2,
    maxHpBonus: 36,
    maxMpBonus: 18,
    sellValue: 340,
    description: 'Iron-and-gold frontier medallion won in Tier IV of the Combat Training Arena (+10 ATK, +8 DEF, +2 SPD, +36 Max HP, +18 Max WP).',
  },
  {
    id: 'sovereign_sparring_crest',
    name: 'Sovereign\'s Sparring Crest',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 14,
    defBonus: 12,
    speedBonus: 3,
    maxHpBonus: 48,
    maxMpBonus: 28,
    resolveGainPct: 10,
    sellValue: 480,
    description: 'Silvered crest awarded to Tier V Arena champions (+14 ATK, +12 DEF, +3 SPD, +48 Max HP, +28 Max WP, +10% Resolve Gain).',
  },
  {
    id: 'grand_arena_crown',
    name: 'Crown of the Grand Arena',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 18,
    defBonus: 16,
    speedBonus: 4,
    maxHpBonus: 65,
    maxMpBonus: 35,
    resolveGainPct: 15,
    sellValue: 680,
    description: 'Masterwork laurel forged for conquerors of the Lv. 20 Apex Arena Trial (+18 ATK, +16 DEF, +4 SPD, +65 Max HP, +35 Max WP, +15% Resolve Gain).',
  },
  // Discoverable Garden Keepsake & Secret Cellar Armory Relics
  {
    id: 'sunlit_clover_locket',
    name: 'Sunlit Clover Locket',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 3,
    speedBonus: 1,
    maxHpBonus: 16,
    maxMpBonus: 8,
    sellValue: 95,
    description: 'Brass-resin keepsake enclosing a pressed four-leaf clover from the family garden (+3 ATK, +3 DEF, +1 SPD, +16 Max HP, +8 Max WP).',
  },
  {
    id: 'gilded_vault_foil',
    name: 'Gilded Vault Foil',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 7,
    defBonus: 2,
    speedBonus: 3,
    maxMpBonus: 6,
    sellValue: 135,
    description: 'Ceremonial steel rapier preserved in oiled velvet inside the hidden cellar armory (+7 ATK, +2 DEF, +3 SPD, +6 Max WP).',
  },
  {
    id: 'quartermaster_iron_signet',
    name: 'Quartermaster\'s Iron Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 5,
    defBonus: 6,
    speedBonus: 1,
    maxHpBonus: 22,
    sellValue: 145,
    description: 'Heavy iron-and-brass seal ring once worn by the estate\'s old armory warden (+5 ATK, +6 DEF, +1 SPD, +22 Max HP).',
  },
  // Starter weapons (always owned, never lost)
  {
    id: 'novice_rapier',
    name: 'Novice Silver Rapier',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 0,
    speedBonus: 1,
    sellValue: 12,
    description: 'Standard-issue Road Hunter fencing blade etched with a beginner\'s ward (+1 SPD).',
  },
  {
    id: 'oak_bostaff',
    name: 'Weathered Oak Battle Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 0,
    sellValue: 12,
    description: 'Sturdy iron-shod walking staff that channels Path\'s soothing light.',
  },
  {
    id: 'indigo_resonance_focus',
    name: 'Silver-Threaded Cuffs',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 0,
    speedBonus: 1,
    sellValue: 15,
    description: 'Woven indigo sleeves that focus twilight resonance without drawing steel (+1 SPD).',
  },

  // Findable Weapons
  {
    id: 'silver_duelist_foil',
    name: 'Silver Duelist Foil',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 3,
    defBonus: 1,
    speedBonus: 2,
    sellValue: 32,
    description: 'Balanced silver-alloy rapier with a crescent basket hilt (+3 ATK, +1 DEF, +2 SPD).',
  },
  {
    id: 'ward_etched_estoc',
    name: 'Ward-Etched Estoc',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 5,
    defBonus: 1,
    speedBonus: 1,
    maxMpBonus: 4,
    sellValue: 54,
    description: 'Heavy Hunter blade inlaid with amber ward-runes (+5 ATK, +1 DEF, +1 SPD, +4 Max WP).',
  },
  {
    id: 'mausoleum_moonblade',
    name: 'Mausoleum Moonblade',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 8,
    defBonus: 2,
    speedBonus: 3,
    maxMpBonus: 8,
    sellValue: 95,
    description: 'Ancient silvered sepulcher rapier recovered from the Whispering Mausoleum (+8 ATK, +2 DEF, +3 SPD, +8 Max WP).',
  },
  {
    id: 'briarwood_crook',
    name: 'Briarwood Healer Crook',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 2,
    speedBonus: 1,
    healPowerBonus: 5,
    maxMpBonus: 4,
    sellValue: 34,
    description: 'Carved moorland briarwood staff humming with herbal warmth (+2 ATK, +1 SPD, +5 Heal, +4 Max WP).',
  },
  {
    id: 'lantern_ash_staff',
    name: 'Lantern-Ash Battle Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 4,
    defBonus: 1,
    speedBonus: 1,
    healPowerBonus: 10,
    maxMpBonus: 6,
    sellValue: 58,
    description: 'Crowned with an ember-glass finial that amplifies mending light (+4 ATK, +1 DEF, +1 SPD, +10 Heal, +6 Max WP).',
  },
  {
    id: 'sanctuary_heartstaff',
    name: 'Sanctuary Heartstaff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 6,
    defBonus: 2,
    speedBonus: 2,
    healPowerBonus: 14,
    maxHpBonus: 10,
    sellValue: 92,
    description: 'Sacred white-oak staff from the deep crypts (+6 ATK, +2 DEF, +2 SPD, +14 Heal, +10 Max HP).',
  },
  {
    id: 'starlight_cuff_focus',
    name: 'Starlight Resonance Bracers',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 4,
    speedBonus: 2,
    resonanceBonus: 7,
    maxMpBonus: 6,
    sellValue: 52,
    description: 'Silver-filigree bracers that sharpen twilight chords (+4 ATK, +2 SPD, +7 Resonance, +6 Max WP).',
  },
  {
    id: 'veiled_reliquary_sigil',
    name: 'Veiled Reliquary Sigil',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 7,
    defBonus: 1,
    speedBonus: 3,
    resonanceBonus: 14,
    maxMpBonus: 10,
    sellValue: 96,
    description: 'An heirloom crescent chime from the Whispering Mausoleum (+7 ATK, +1 DEF, +3 SPD, +14 Resonance, +10 Max WP).',
  },
  {
    id: 'twilight_chord_censer',
    name: 'Twilight Chord Censer',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 5,
    speedBonus: 1,
    resonanceBonus: 9,
    maxMpBonus: 8,
    sellValue: 68,
    description: 'Silver-chased mystic censer from the Eastern Downs that harmonizes twilight echoes (+5 ATK, +1 SPD, +9 Resonance, +8 Max WP).',
  },
  {
    id: 'moonstone_echo_signet',
    name: 'Moonstone Echo Signet',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 8,
    defBonus: 2,
    speedBonus: 3,
    resonanceBonus: 16,
    maxMpBonus: 12,
    sellValue: 112,
    description: 'Luminous moonstone focus from Starfall Ridge that sharpens spectral resonance (+8 ATK, +2 DEF, +3 SPD, +16 Resonance, +12 Max WP).',
  },
  {
    id: 'astral_sovereign_chime',
    name: 'Astral Sovereign Chime',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 11,
    defBonus: 3,
    speedBonus: 4,
    resonanceBonus: 22,
    maxMpBonus: 16,
    sellValue: 148,
    description: 'Masterwork star-filigree chime from the Old Cairn Coast bluffs (+11 ATK, +3 DEF, +4 SPD, +22 Resonance, +16 Max WP).',
  },
  {
    id: 'sanctum_mistweave_chime',
    name: 'Sanctum Mistweave Chime',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 6,
    defBonus: 2,
    speedBonus: 2,
    resonanceBonus: 12,
    maxMpBonus: 10,
    sellValue: 86,
    description: 'Silver-inlaid crypt chime from the Fog-Crowned Sanctum that sharpens Sullivan\'s twilight resonance (+6 ATK, +2 DEF, +2 SPD, +12 Resonance, +10 Max WP).',
  },
  {
    id: 'vaultkeepers_starlight_seal',
    name: "Vaultkeeper's Starlight Seal",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    defBonus: 5,
    speedBonus: 3,
    maxHpBonus: 26,
    maxMpBonus: 18,
    resolveGainPct: 25,
    sellValue: 135,
    description: 'Hidden reliquary crest sealed behind the Sanctum\'s rune passage (+6 ATK, +5 DEF, +3 SPD, +26 Max HP, +18 Max WP, +25% Resolve Gain).',
  },
  {
    id: 'cassians_echo_focus',
    name: "Cassian's Echo Focus",
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 9,
    defBonus: 3,
    speedBonus: 3,
    resonanceBonus: 18,
    maxMpBonus: 14,
    sellValue: 124,
    description: 'A luminous twilight relic once carried by Sullivan\'s old comrade Cassian (+9 ATK, +3 DEF, +3 SPD, +18 Resonance, +14 Max WP).',
  },

  // Universal Trinkets (equippable by any party member)
  {
    id: 'crypt_ward_medallion',
    name: 'Crypt-Ward Medallion',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 3,
    speedBonus: 1,
    maxHpBonus: 14,
    maxMpBonus: 8,
    sellValue: 74,
    description: 'Runed silver medallion from the Fog-Crowned Sanctum that steadies the bearer against crypt chill (+3 DEF, +1 SPD, +14 Max HP, +8 Max WP).',
  },
  {
    id: 'echo_bound_mantle',
    name: 'Echo-Bound Mantle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 4,
    defBonus: 3,
    speedBonus: 3,
    maxMpBonus: 12,
    sellValue: 96,
    description: 'Woven mist-silk clasp from the deep Fog-Crowned Sanctum (+4 ATK, +3 DEF, +3 SPD, +12 Max WP).',
  },
  {
    id: 'travelers_luck_charm',
    name: "Traveler's Luck Charm",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 1,
    speedBonus: 1,
    maxHpBonus: 8,
    sellValue: 22,
    description: 'Braided oat-straw and brass road charm (+1 DEF, +1 SPD, +8 Max HP).',
  },
  {
    id: 'silver_ward_brooch',
    name: 'Silver Ward Brooch',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 2,
    speedBonus: 1,
    maxMpBonus: 6,
    sellValue: 38,
    description: 'Cloak clasp inscribed with protective Road Warden sigils (+2 DEF, +1 SPD, +6 Max WP).',
  },
  {
    id: 'moonlit_compass',
    name: 'Moonlit Brass Compass',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 2,
    speedBonus: 2,
    maxHpBonus: 8,
    sellValue: 40,
    description: 'Old surveyor compass whose needle points toward hidden relics (+2 ATK, +2 SPD, +8 Max HP).',
  },
  {
    id: 'anglers_pearl_locket',
    name: "Angler's Pearl Locket",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 2,
    speedBonus: 1,
    maxHpBonus: 10,
    maxMpBonus: 8,
    sellValue: 48,
    description: 'Luminous freshwater pearl locket fished from a misty pond (+2 DEF, +1 SPD, +10 Max HP, +8 Max WP).',
  },
  {
    id: 'sea_glass_tide_charm',
    name: 'Sea-Glass Tide Charm',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 4,
    defBonus: 4,
    speedBonus: 2,
    maxHpBonus: 18,
    maxMpBonus: 12,
    sellValue: 145,
    description: 'Wave-polished teal sea-glass bound in silvered wire, fished from deep coastal waters (+4 ATK, +4 DEF, +2 SPD, +18 Max HP, +12 Max WP).',
  },
  {
    id: 'sunken_mariner_locket',
    name: "Sunken Mariner's Locket",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 5,
    defBonus: 6,
    speedBonus: 2,
    maxHpBonus: 26,
    maxMpBonus: 16,
    sellValue: 210,
    description: 'Barnacle-kissed brass compass-locket hauled from a coastal reef (+5 ATK, +6 DEF, +2 SPD, +26 Max HP, +16 Max WP).',
  },
  {
    id: 'abyssal_pearl_pendant',
    name: 'Abyssal Pearl Pendant',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 7,
    defBonus: 7,
    speedBonus: 3,
    maxHpBonus: 34,
    maxMpBonus: 22,
    sellValue: 320,
    description: 'Iridescent black-gold sea pearl reclaimed from a legendary ocean catch (+7 ATK, +7 DEF, +3 SPD, +34 Max HP, +22 Max WP).',
  },
  {
    id: 'gravekeepers_lantern_ring',
    name: "Gravekeeper's Lantern Ring",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 2,
    speedBonus: 1,
    maxHpBonus: 10,
    sellValue: 56,
    description: 'Warm amber-set iron ring from the Moorland Graveyard (+3 ATK, +2 DEF, +1 SPD, +10 Max HP).',
  },
  {
    id: 'sarcophagus_signet',
    name: 'Sarcophagus Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 4,
    defBonus: 2,
    speedBonus: 2,
    maxMpBonus: 10,
    sellValue: 78,
    description: 'Royal sepulcher signet hidden deep within the Whispering Mausoleum (+4 ATK, +2 DEF, +2 SPD, +10 Max WP).',
  },
  {
    id: 'grave_silver_rapier',
    name: 'Grave-Silver Rapier',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 6,
    defBonus: 2,
    speedBonus: 3,
    maxMpBonus: 6,
    sellValue: 76,
    description: 'Rare consecrated Hunter rapier recovered from the Crypt of the Ashen Bell (+6 ATK, +2 DEF, +3 SPD, +6 Max WP).',
  },
  {
    id: 'consecrated_ward_talisman',
    name: 'Consecrated Ward Talisman',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 3,
    speedBonus: 1,
    maxHpBonus: 10,
    maxMpBonus: 8,
    sellValue: 82,
    description: 'Rare Hunter talisman from the Vault of the Lantern Bearer that bolsters wards against specters (+3 ATK, +3 DEF, +1 SPD, +10 Max HP, +8 Max WP).',
  },
  {
    id: 'ashen_bell_reliquary',
    name: 'Ashen Bell Reliquary',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 3,
    speedBonus: 1,
    maxMpBonus: 8,
    healPowerBonus: 6,
    sellValue: 88,
    description: 'Rare enchanted bronze reliquary from the Crypt of the Ashen Bell chest that chimes with holy warmth (+3 ATK, +3 DEF, +1 SPD, +8 Max WP, +6 Heal).',
  },
  {
    id: 'sepulcher_starlight_censer',
    name: 'Sepulcher Starlight Censer',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 2,
    speedBonus: 1,
    maxHpBonus: 12,
    resonanceBonus: 7,
    sellValue: 92,
    description: 'Rare enchanted silver censer from the Vault of the Lantern Bearer chest brimming with twilight embers (+3 ATK, +2 DEF, +1 SPD, +12 Max HP, +7 Resonance).',
  },
  {
    id: 'manor_cellar_keepsake',
    name: 'Silverwing Guardian Locket',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 2,
    defBonus: 3,
    speedBonus: 2,
    maxHpBonus: 12,
    maxMpBonus: 8,
    resonanceBonus: 6,
    sellValue: 94,
    description: 'Heirloom silver locket of House Stellmere etched with a winged wolf guardian and crescent stars, hidden beneath the parlor floorboards (+2 ATK, +3 DEF, +2 SPD, +12 Max HP, +8 Max WP, +6 Resonance).',
  },
  // Additional World, Merchant, & Enemy-Drop Weapons, Armor, and Trinkets
  {
    id: 'crossroads_fencing_sabre',
    name: 'Road-Warden Sabre',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 2,
    defBonus: 1,
    speedBonus: 1,
    sellValue: 28,
    description: 'Curved patrol sabre balanced for brisk highway skirmishes (+2 ATK, +1 DEF, +1 SPD).',
  },
  {
    id: 'thornwood_rapier',
    name: 'Thornwood Rapier',
    slot: 'weapon',
    allowedMembers: ['brent'],
    atkBonus: 4,
    defBonus: 1,
    speedBonus: 2,
    maxHpBonus: 6,
    sellValue: 48,
    description: 'Briar-guarded fencing blade forged in the Eastern Highlands (+4 ATK, +1 DEF, +2 SPD, +6 Max HP).',
  },
  {
    id: 'herbalists_yew_staff',
    name: "Herbalist's Yew Staff",
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 3,
    speedBonus: 1,
    healPowerBonus: 7,
    maxMpBonus: 5,
    sellValue: 42,
    description: 'Supple yew healing staff carved with cloister leaf-sigils (+3 ATK, +1 SPD, +7 Heal, +5 Max WP).',
  },
  {
    id: 'riverwillow_battle_staff',
    name: 'Riverwillow Battle Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 3,
    defBonus: 1,
    speedBonus: 1,
    healPowerBonus: 6,
    maxMpBonus: 5,
    sellValue: 40,
    description: 'Brass-bound willow battle staff recovered near Briarbrook (+3 ATK, +1 DEF, +1 SPD, +6 Heal, +5 Max WP).',
  },
  {
    id: 'ironbound_oak_quarterstaff',
    name: 'Ironbound Oak Battle Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 4,
    defBonus: 1,
    speedBonus: -1,
    healPowerBonus: 7,
    maxMpBonus: 4,
    sellValue: 46,
    description: 'Heavy iron-shod battle staff forged for breaking spectral guards (+4 ATK, +1 DEF, +7 Heal, +4 Max WP, -1 SPD).',
  },
  {
    id: 'runed_hawthorn_warstaff',
    name: 'Runed Hawthorn Warstaff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 6,
    defBonus: 2,
    speedBonus: 2,
    healPowerBonus: 12,
    maxMpBonus: 8,
    sellValue: 74,
    description: 'Ward-inscribed hawthorn warstaff prized by traveling road-healers (+6 ATK, +2 DEF, +2 SPD, +12 Heal, +8 Max WP).',
  },
  {
    id: 'dawnspire_mausoleum_staff',
    name: 'Dawnspire Battle Staff',
    slot: 'weapon',
    allowedMembers: ['path'],
    atkBonus: 8,
    defBonus: 2,
    speedBonus: 3,
    healPowerBonus: 18,
    maxHpBonus: 12,
    maxMpBonus: 8,
    sellValue: 108,
    description: 'Radiant silver-capped warstaff from the Whispering Mausoleum (+8 ATK, +2 DEF, +3 SPD, +18 Heal, +12 Max HP, +8 Max WP).',
  },
  {
    id: 'moonlit_echo_band',
    name: 'Moonlit Echo Band',
    slot: 'weapon',
    allowedMembers: ['sullivan'],
    atkBonus: 5,
    speedBonus: 2,
    resonanceBonus: 9,
    maxMpBonus: 7,
    sellValue: 64,
    description: 'Woven silver cuff that hums with clear moorland starlight (+5 ATK, +2 SPD, +9 Resonance, +7 Max WP).',
  },
  {
    id: 'wardens_quilted_doublet',
    name: "Warden's Quilted Coat",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 2,
    speedBonus: 1,
    maxHpBonus: 10,
    sellValue: 34,
    description: 'Reinforced travel armor lined with silver ward-stitching (+2 DEF, +1 SPD, +10 Max HP).',
  },
  {
    id: 'briar_woven_mantle',
    name: 'Briar-Woven Mantle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 3,
    speedBonus: 1,
    maxHpBonus: 10,
    maxMpBonus: 6,
    sellValue: 52,
    description: 'Heavy moorland cloak threaded with protective briar wards (+3 DEF, +1 SPD, +10 Max HP, +6 Max WP).',
  },
  {
    id: 'silver_mail_hauberk',
    name: 'Silver-Link Hauberk',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 4,
    speedBonus: -1,
    maxHpBonus: 14,
    sellValue: 74,
    description: 'Supple silver-ringed mail worn beneath a traveler\'s coat (+4 DEF, +14 Max HP, -1 SPD).',
  },
  {
    id: 'wolfskin_cloak',
    name: 'Moorland Wolfskin Cloak',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 2,
    defBonus: 2,
    speedBonus: 2,
    maxHpBonus: 10,
    sellValue: 54,
    description: 'Warm fur-lined mantle claimed from a fierce Moorland Wolf Pack (+2 ATK, +2 DEF, +2 SPD, +10 Max HP).',
  },
  {
    id: 'spectral_lantern_charm',
    name: 'Spectral Lantern Charm',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 2,
    speedBonus: 2,
    maxMpBonus: 8,
    sellValue: 58,
    description: 'Miniature glass lantern infused with captured wraithfire (+3 ATK, +2 DEF, +2 SPD, +8 Max WP).',
  },
  {
    id: 'ghoulbone_talisman',
    name: 'Ghoul-Ward Buckler',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 2,
    speedBonus: -1,
    maxHpBonus: 12,
    sellValue: 44,
    description: 'Sturdy brass-rimmed arm buckler etched against restless claws (+2 DEF, +12 Max HP, -1 SPD).',
  },
  {
    id: 'sullivans_family_signet',
    name: 'Starlight Heirloom Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 3,
    speedBonus: 2,
    maxMpBonus: 10,
    resonanceBonus: 8,
    sellValue: 110,
    description: "Ancestral indigo-and-silver signet of House Stellmere from Sullivan's childhood keepsake chest (+3 ATK, +3 DEF, +2 SPD, +10 Max WP, +8 Resonance).",
  },
  // Sable the Curio-Peddler — Cursed Relics & Rare Trinkets (traded for Dusk Marks)
  {
    id: 'bloodglass_signet',
    name: 'Bloodglass Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 7,
    speedBonus: 2,
    maxHpBonus: -14,
    isCursed: true,
    curseNote: 'Curse: -14 Max HP',
    sellValue: 64,
    description: 'Crimson-veined glass signet from Sable\'s curio cart that sharpens every strike at the cost of vitality (+7 ATK, +2 SPD, -14 Max HP).',
  },
  {
    id: 'hollow_bell_pendant',
    name: 'Hollow Bell Pendant',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    speedBonus: 1,
    maxMpBonus: 16,
    healPowerBonus: 8,
    resonanceBonus: 10,
    defBonus: -2,
    isCursed: true,
    curseNote: 'Curse: -2 DEF',
    sellValue: 72,
    description: 'Cracked silver sanctuary bell that amplifies mending and resonance arts while thinning the bearer\'s guard (+1 SPD, +16 Max WP, +8 Heal, +10 Resonance, -2 DEF).',
  },
  {
    id: 'gallowglass_monocle',
    name: 'Gallowglass Monocle',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 5,
    speedBonus: 2,
    resolveGainPct: 35,
    mpCostPenalty: 2,
    isCursed: true,
    curseNote: 'Curse: Skills cost +2 WP',
    sellValue: 82,
    description: 'Tarnished brass lens etched with spectral runes; Resolve surges build much faster, though every art demands +2 extra WP (+5 ATK, +2 SPD, +35% Resolve Gain, +2 WP Cost).',
  },
  {
    id: 'ironbound_censer_charm',
    name: 'Ironbound Censer Charm',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 5,
    speedBonus: -2,
    maxHpBonus: 22,
    atkBonus: -3,
    isCursed: true,
    curseNote: 'Curse: -3 ATK & -2 SPD',
    sellValue: 74,
    description: 'Heavy iron-chained curio censer that fortifies the bearer\'s body while weighing down offensive swings (+5 DEF, +22 Max HP, -3 ATK, -2 SPD).',
  },
  {
    id: 'ashen_hourglass_locket',
    name: 'Ashen Hourglass Locket',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    speedBonus: 3,
    maxMpBonus: 12,
    resonanceBonus: 6,
    resolveGainPct: 25,
    maxHpBonus: -12,
    defBonus: -2,
    isCursed: true,
    curseNote: 'Curse: -12 Max HP & -2 DEF',
    sellValue: 94,
    description: 'Sealed glass pendant filled with pale grave-sand that fuels battle fervor and arcane tempo at a steep physical toll (+6 ATK, +3 SPD, +12 Max WP, +6 Resonance, +25% Resolve, -12 Max HP, -2 DEF).',
  },
  {
    id: 'lantern_moth_brooch',
    name: 'Lantern-Moth Brooch',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 2,
    speedBonus: 2,
    maxHpBonus: 12,
    maxMpBonus: 8,
    sellValue: 58,
    description: 'Iridescent enameled moth clasp from Sable\'s velvet tray that steadies and quickens the bearer in dark clearings (+2 DEF, +2 SPD, +12 Max HP, +8 Max WP).',
  },
  {
    id: 'brass_clockwork_spur',
    name: 'Brass-Clockwork Spur',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    speedBonus: 3,
    atkBonus: 2,
    defBonus: 1,
    resolveGainPct: 12,
    sellValue: 65,
    description:
      "A gleaming brass-and-gearwork riding spur crafted by Finch Branwen. Its tiny wound springs quicken the wearer's speed and agility in battle (+3 SPD, +2 ATK, +1 DEF, +12% Resolve gain).",
  },
  {
    id: 'wayfarers_obsidian_charm',
    name: "Wayfarer's Obsidian Charm",
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 2,
    speedBonus: 2,
    maxMpBonus: 6,
    sellValue: 66,
    description: 'Smooth volcanic stone bound in tarnished silver wire, prized by night-road scouts (+3 ATK, +2 DEF, +2 SPD, +6 Max WP).',
  },
  {
    id: 'nick_astral_compass_trinket',
    name: "Astral Wayfarer's Astrolabe",
    slot: 'trinket',
    allowedMembers: ['sullivan'],
    atkBonus: 8,
    defBonus: 6,
    speedBonus: 3,
    maxHpBonus: 30,
    maxMpBonus: 25,
    resonanceBonus: 12,
    resolveGainPct: 20,
    sellValue: 0,
    description:
      "An ancient celestial brass-and-starlight astrolabe forged in an older age and soul-bound to Nick. Its spinning rings steady his astral magic and cannot be removed or traded (+8 ATK, +6 DEF, +3 SPD, +30 Max HP, +25 Max WP, +12 Resonance).",
  },
  // ── Exclusive Clockwork Trinkets (ONLY craftable at Finch's Tinkerer's Workbench) ──
  {
    id: 'clockwork_first_strike_watch',
    name: 'Chrono-Escapement Pocketwatch',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 4,
    defBonus: 2,
    speedBonus: 3,
    clockworkEffect: 'first_strike',
    clockworkEffectLabel: 'First-Strike',
    clockworkEffectSummary: 'Triggers an immediate opening clockwork strike at the start of every battle.',
    sellValue: 120,
    description:
      "Finch's precision-geared brass pocketwatch. Its hair-trigger escapement launches a swift First-Strike opening blow as soon as battle begins (+4 ATK, +2 DEF, +3 SPD • First-Strike). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  {
    id: 'clockwork_aegis_brooch',
    name: 'Aegis Spring-Loaded Brooch',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    defBonus: 5,
    maxHpBonus: 24,
    clockworkEffect: 'auto_ward',
    clockworkEffectLabel: 'Auto-Ward',
    clockworkEffectSummary: 'Automatically raises a 2-turn protective Ward at the start of battle.',
    sellValue: 125,
    description:
      "A coiled-spring brass ward clasp that snaps open at the first sign of hostility, raising a protective Ward for 2 turns at battle start (+5 DEF, +24 Max HP • Auto-Ward). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  {
    id: 'clockwork_voltaic_monocle',
    name: 'Voltaic Gearwork Monocle',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 6,
    speedBonus: 2,
    maxMpBonus: 12,
    clockworkEffect: 'crit_caliper',
    clockworkEffectLabel: 'Critical Caliper',
    clockworkEffectSummary: '+22% critical strike chance on attacks and combat skills.',
    sellValue: 135,
    description:
      "Faceted cut lenses mounted in a rotating brass rim that highlight enemy weak joints, granting +22% critical hit chance (+6 ATK, +2 SPD, +12 Max WP • Critical Caliper). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  {
    id: 'clockwork_dynamo_pendulum',
    name: 'Dynamo Resolve Pendulum',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 3,
    defBonus: 3,
    speedBonus: 3,
    resolveGainPct: 18,
    clockworkEffect: 'swift_resolve',
    clockworkEffectLabel: 'Swift Resolve',
    clockworkEffectSummary: 'Starts every battle with +20% bonus Resolve and boosts Resolve gain.',
    sellValue: 130,
    description:
      "A humming miniature flywheel pendulum that banks kinetic momentum, starting every battle with +20% Resolve (+3 ATK, +3 DEF, +3 SPD, +18% Resolve Gain • Swift Resolve). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  {
    id: 'clockwork_siphon_ring',
    name: 'Siphon-Coil Lantern Ring',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    speedBonus: 1,
    maxMpBonus: 16,
    healPowerBonus: 4,
    resonanceBonus: 4,
    clockworkEffect: 'mp_siphon',
    clockworkEffectLabel: 'WP Siphon',
    clockworkEffectSummary: 'Restores +6 WP to the bearer at the start of every turn.',
    sellValue: 130,
    description:
      "Micro-wound copper coils wrapped around a cut prism lens, drawing ambient ether back into the bearer's reserves (+1 SPD, +16 Max WP, +4 Heal/Resonance • +6 WP/turn). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  {
    id: 'clockwork_counter_spur',
    name: 'Mainspring Counter-Spur',
    slot: 'clockwork_trinket',
    allowedMembers: ['brent', 'path', 'sullivan'],
    atkBonus: 5,
    defBonus: 3,
    speedBonus: 3,
    maxHpBonus: 18,
    clockworkEffect: 'counter_spark',
    clockworkEffectLabel: 'Counter-Spark',
    clockworkEffectSummary: 'Discharges a brass-arc counter-jolt whenever the party takes a hit.',
    sellValue: 140,
    description:
      "Riveted brass-and-spring heelwork that stores impact force and snaps back with a crackling spark counter whenever an enemy strikes (+5 ATK, +3 DEF, +3 SPD, +18 Max HP • Counter-Spark). Crafted exclusively at Finch's Tinkerer's Workbench.",
  },
  // The Hidden Way (Sunken Cloister of Echoes Part 1) — Legendary First Vigil Weapons (Level-Scaling) & Trinkets (Fixed)
  {
    id: 'memory_echo_rapier',
    name: 'Echo-Etched Vigil Rapier',
    slot: 'weapon',
    weaponClass: 'rapier',
    allowedMembers: ['brent'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 32,
    defBonus: 11,
    speedBonus: 10,
    maxHpBonus: 36,
    maxMpBonus: 26,
    resolveGainPct: 24,
    legendaryEffect: 'echo_riposte',
    legendaryEffectLabel: 'Vigil Echo Strike',
    legendaryEffectSummary: 'Attacks and skills unleash a First Vigil echo aftershock dealing +18% bonus astral damage.',
    sellValue: 960,
    description:
      '★ LEGENDARY • A silver-and-amber dueling rapier etched with First Vigil memory runes from the Sunken Scriptorium. Already outclasses every earlier blade and grows even stronger as Brent levels up (+32 ATK, +11 DEF, +10 SPD, +36 Max HP, +26 Max WP, +24% Resolve • Vigil Echo Strike: +18% bonus astral echo damage).',
  },
  {
    id: 'memory_lantern_staff',
    name: 'Memory-Weave Lantern Staff',
    slot: 'weapon',
    weaponClass: 'staff',
    allowedMembers: ['path'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 24,
    defBonus: 14,
    speedBonus: 8,
    maxHpBonus: 58,
    maxMpBonus: 42,
    healPowerBonus: 32,
    resonanceBonus: 20,
    resolveGainPct: 18,
    legendaryEffect: 'lantern_mending',
    legendaryEffectLabel: 'Lantern Benediction',
    legendaryEffectSummary: 'Whenever Path acts in battle, restores +8 WP to Path and +14 HP to the most injured ally.',
    sellValue: 960,
    description:
      '★ LEGENDARY • An ivory-and-brass lantern staff woven with luminous First Vigil memory threads. Already outclasses every earlier staff and grows even stronger as Path levels up (+24 ATK, +14 DEF, +8 SPD, +58 Max HP, +42 Max WP, +32 Heal Power, +20 Resonance, +18% Resolve • Lantern Benediction).',
  },
  {
    id: 'memory_reaver_war_axe',
    name: 'Memory-Forged Vigil War Axe',
    slot: 'weapon',
    weaponClass: 'war_axe',
    allowedMembers: ['orion'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 34,
    defBonus: 10,
    speedBonus: 2,
    maxHpBonus: 56,
    maxMpBonus: 18,
    resolveGainPct: 18,
    legendaryEffect: 'thunder_cleave',
    legendaryEffectLabel: 'Remembered Thunder',
    legendaryEffectSummary: 'Strikes unleash +20% armor-piercing thunder damage and grant Orion +8% bonus Resolve.',
    sellValue: 960,
    description:
      '★ LEGENDARY • A radiant crescent war axe tempered in the Western Vigil Reliquary, humming with remembered thunder. Already outclasses every earlier axe and grows even stronger as Orion levels up (+34 ATK, +10 DEF, +2 SPD, +56 Max HP, +18 Max WP, +18% Resolve • Remembered Thunder).',
  },
  {
    id: 'memory_oath_greatsword',
    name: 'Oathkeeper Memory Greatsword',
    slot: 'weapon',
    weaponClass: 'greatsword',
    allowedMembers: ['hawke'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 33,
    defBonus: 13,
    speedBonus: 14,
    maxHpBonus: 58,
    maxMpBonus: 20,
    resolveGainPct: 18,
    legendaryEffect: 'oath_swiftness',
    legendaryEffectLabel: 'Quicksilver Vigil',
    legendaryEffectSummary: 'Channels First Vigil swiftness—high SPD lets Hawke nearly take two turns per round, with +14% radiant edge on hit.',
    sellValue: 960,
    description:
      '★ LEGENDARY • A weightless gilded First Vigil greatsword recovered from the Lantern Gallery. Already outclasses every earlier greatsword and grows even stronger as Hawke levels up (+33 ATK, +13 DEF, +14 SPD, +58 Max HP, +20 Max WP, +18% Resolve • Quicksilver Vigil: grants blazing speed for near-double turns).',
  },
  {
    id: 'memory_vigil_signet',
    name: 'First Vigil Memory Signet',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    isLegendary: true,
    atkBonus: 11,
    defBonus: 9,
    speedBonus: 7,
    maxHpBonus: 38,
    maxMpBonus: 24,
    resolveGainPct: 22,
    legendaryEffect: 'vigil_fervor',
    legendaryEffectLabel: 'First Vigil Fervor',
    legendaryEffectSummary: 'Bearer begins every battle with +25% bonus Resolve.',
    sellValue: 480,
    description:
      '★ LEGENDARY • An embossed amber-and-gold signet of the First Vigil, awarded for awakening the three hidden Cloister seals (+11 ATK, +9 DEF, +7 SPD, +38 Max HP, +24 Max WP, +22% Resolve • Starts battle with +25% Resolve).',
  },
  {
    id: 'memory_choir_pendant',
    name: 'Sunken Choir Echo Pendant',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    isLegendary: true,
    atkBonus: 9,
    defBonus: 10,
    speedBonus: 6,
    maxHpBonus: 34,
    maxMpBonus: 30,
    healPowerBonus: 15,
    resonanceBonus: 15,
    legendaryEffect: 'choir_harmony',
    legendaryEffectLabel: 'Choir Harmony',
    legendaryEffectSummary: 'Restores +8 WP to the bearer at the start of every battle round.',
    sellValue: 460,
    description:
      '★ LEGENDARY • A translucent lavender crystal pendant that hums with the Sunken Cloister\'s guiding lanterns (+9 ATK, +10 DEF, +6 SPD, +34 Max HP, +30 Max WP, +15 Heal, +15 Resonance • +8 WP every round).',
  },
  {
    id: 'memory_starlight_brooch',
    name: 'Starlight Echo Brooch',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    isLegendary: true,
    atkBonus: 18,
    defBonus: 12,
    speedBonus: 11,
    maxHpBonus: 54,
    maxMpBonus: 20,
    resolveGainPct: 24,
    legendaryEffect: 'starlight_edge',
    legendaryEffectLabel: 'Starlight Precision',
    legendaryEffectSummary: 'Grants +18% bonus critical hit chance on attacks and combat skills.',
    sellValue: 460,
    description:
      '★ LEGENDARY • A silver-filigree brooch inset with a shard of First Vigil starlight that sharpens every strike (+18 ATK, +12 DEF, +11 SPD, +54 Max HP, +20 Max WP, +24% Resolve • +18% Crit Chance).',
  },
  {
    id: 'memory_aegis_crest',
    name: 'First Vigil Aegis Crest',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    isLegendary: true,
    atkBonus: 14,
    defBonus: 18,
    speedBonus: 8,
    maxHpBonus: 68,
    maxMpBonus: 26,
    resolveGainPct: 22,
    legendaryEffect: 'vigil_fervor',
    legendaryEffectLabel: 'First Vigil Bulwark',
    legendaryEffectSummary: 'Bearer begins every battle with +25% bonus Resolve and stalwart First Vigil defense.',
    sellValue: 480,
    description:
      '★ LEGENDARY • A gilded shield-crest of the First Vigil recovered from the Western Vigil Reliquary, bolstering guard and battle spirit alike (+14 ATK, +18 DEF, +8 SPD, +68 Max HP, +26 Max WP, +22% Resolve • Starts battle with +25% Resolve).',
  },
  {
    id: 'memory_unbroken_locket',
    name: 'Locket of the Unbroken Oath',
    slot: 'trinket',
    allowedMembers: ['brent', 'path', 'sullivan', 'pemberton', 'orion', 'hawke'],
    isLegendary: true,
    atkBonus: 13,
    defBonus: 13,
    speedBonus: 7,
    maxHpBonus: 52,
    maxMpBonus: 30,
    healPowerBonus: 15,
    resonanceBonus: 17,
    resolveGainPct: 24,
    legendaryEffect: 'unbroken_oath',
    legendaryEffectLabel: 'Unbroken Oath',
    legendaryEffectSummary: 'Restores +14 HP and +6 WP to the bearer at the start of every battle round.',
    sellValue: 520,
    description:
      '★ LEGENDARY • A warm brass locket gifted by the Ancient Resonance Shrine, anchoring the bearer\'s spirit in First Vigil harmony (+13 ATK, +13 DEF, +7 SPD, +52 Max HP, +30 Max WP, +15 Heal Power, +17 Resonance, +24% Resolve • +14 HP & +6 WP every round).',
  },
  // The Hidden Way (Sunken Cloister of Echoes Part 2) — Legendary First Vigil Weapons for Pemberton, Sullivan & Lady Llew
  {
    id: 'memory_pemberton_rapiers',
    name: 'Vigil-Etched Twin Rapiers',
    slot: 'weapon',
    weaponClass: 'rapier',
    allowedMembers: ['path', 'pemberton'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 34,
    defBonus: 12,
    speedBonus: 12,
    maxHpBonus: 42,
    maxMpBonus: 26,
    resolveGainPct: 24,
    legendaryEffect: 'echo_riposte',
    legendaryEffectLabel: 'Vigil Echo Strike',
    legendaryEffectSummary: 'Attacks and skills unleash a First Vigil echo aftershock dealing +18% bonus astral damage.',
    sellValue: 960,
    description:
      '★ LEGENDARY • A matched pair of First Vigil dueling rapiers inlaid with silver starlight, balanced for Pemberton\'s twin-blade form (+34 ATK, +12 DEF, +12 SPD, +42 Max HP, +26 Max WP, +24% Resolve • Vigil Echo Strike: +18% bonus astral echo damage).',
  },
  {
    id: 'memory_sullivan_focus',
    name: 'First Vigil Starlight Focus',
    slot: 'weapon',
    weaponClass: 'censer',
    allowedMembers: ['brent', 'sullivan'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 30,
    defBonus: 14,
    speedBonus: 10,
    maxHpBonus: 46,
    maxMpBonus: 44,
    resonanceBonus: 32,
    resolveGainPct: 22,
    legendaryEffect: 'choir_harmony',
    legendaryEffectLabel: 'Starlight Conduit',
    legendaryEffectSummary: 'Restores +8 WP to Sullivan at the start of every battle round and empowers Veiled resonance.',
    sellValue: 960,
    description:
      '★ LEGENDARY • An ancient First Vigil starlight signet attuned to Sullivan\'s Veiled resonance (+30 ATK, +14 DEF, +10 SPD, +46 Max HP, +44 Max WP, +32 Resonance, +22% Resolve • Starlight Conduit: +8 WP every round).',
  },
  {
    id: 'memory_lady_llew_pistols',
    name: 'Gilded Vigil Dual Pistols',
    slot: 'weapon',
    weaponClass: 'censer',
    allowedMembers: ['sullivan'],
    isLegendary: true,
    scalesWithLevel: true,
    atkBonus: 35,
    defBonus: 10,
    speedBonus: 13,
    maxHpBonus: 40,
    maxMpBonus: 24,
    resolveGainPct: 22,
    legendaryEffect: 'starlight_edge',
    legendaryEffectLabel: 'Gilded Precision',
    legendaryEffectSummary: 'Grants +18% bonus critical hit chance on dual-pistol shots and volleys.',
    sellValue: 960,
    description:
      '★ LEGENDARY • A masterwork pair of silver-and-amber flintlock dueling pistols from the First Vigil vault, balanced for Lady Elenora Llew (+35 ATK, +10 DEF, +13 SPD, +40 Max HP, +24 Max WP, +22% Resolve • Gilded Precision: +18% Crit Chance).',
  },
];

export const SALVAGE_MATERIALS: import('./types').SalvageMaterialDefinition[] = [
  {
    id: 'brass_gears',
    name: 'Brass Gears',
    shortName: 'Brass Gears',
    sourceHint: 'South Road foes, caches & dungeon chests',
    description:
      "Precision-toothed brass cogwheels salvaged from ruined mechanisms and road foes. Can be used at a Tinkerer's Workbench to craft Clockwork Trinkets, battle gadgets, and gear mods.",
    color: '#c89238',
  },
  {
    id: 'coiled_springs',
    name: 'Coiled Springs',
    shortName: 'Coiled Springs',
    sourceHint: 'South Road foes, supply crates & wild beasts',
    description:
      "Tempered steel mainsprings that hold crisp kinetic snap. Can be used at a Tinkerer's Workbench to assemble high-tempo Clockwork Trinkets and spring-loaded gadgets.",
    color: '#6b8fa8',
  },
  {
    id: 'cut_lenses',
    name: 'Cut Lenses',
    shortName: 'Cut Lenses',
    sourceHint: 'South Road watchtowers, phantoms & chests',
    description:
      "Faceted optical glass lenses that focus starlight and sparks. Can be used at a Tinkerer's Workbench to craft precision optics, Clockwork Trinkets, and arc gadgets.",
    color: '#76b5c5',
  },
  {
    id: 'iron_rivets',
    name: 'Iron Rivets',
    shortName: 'Iron Rivets',
    sourceHint: 'South Road salvage crates, chests & sturdy foes',
    description:
      "Heavy forged iron rivets and reinforcement plates recovered across the roads. Can be used at a Tinkerer's Workbench to forge mechanical gear mods and Clockwork Trinkets.",
    color: '#8e847b',
  },
];

export const CLOCKWORK_TRINKET_RECIPES: import('./types').ClockworkTrinketRecipe[] = [
  {
    id: 'tinker_first_strike_watch',
    equipmentId: 'clockwork_first_strike_watch',
    cost: { brass_gears: 3, coiled_springs: 2, cut_lenses: 1 },
    rotationCycles: [0, 2],
    finchQuote: "Set the hairspring just shy of snapping—blink and you'll strike before the monster even raises a claw!",
  },
  {
    id: 'tinker_aegis_brooch',
    equipmentId: 'clockwork_aegis_brooch',
    cost: { brass_gears: 2, coiled_springs: 2, iron_rivets: 3 },
    rotationCycles: [0, 1],
    finchQuote: "A spring-loaded ward plate! The second trouble lunges, it snaps open and takes the sting right out of it.",
  },
  {
    id: 'tinker_voltaic_monocle',
    equipmentId: 'clockwork_voltaic_monocle',
    cost: { brass_gears: 2, cut_lenses: 3, iron_rivets: 1 },
    rotationCycles: [1, 2],
    finchQuote: "Dual-faceted prisms calibrated to spot every hairline crack in armor—Brent's going to love this one!",
  },
  {
    id: 'tinker_dynamo_pendulum',
    equipmentId: 'clockwork_dynamo_pendulum',
    cost: { brass_gears: 3, coiled_springs: 3, iron_rivets: 1 },
    rotationCycles: [0, 2],
    finchQuote: "Every step winds the flywheel tighter, so you walk into battle already humming with Resolve!",
  },
  {
    id: 'tinker_siphon_ring',
    equipmentId: 'clockwork_siphon_ring',
    cost: { brass_gears: 2, cut_lenses: 2, coiled_springs: 2 },
    rotationCycles: [1, 2],
    finchQuote: "Tiny copper coils tuned to ambient ether—Path won't run dry of ward-power mid-fight with this on!",
  },
  {
    id: 'tinker_counter_spur',
    equipmentId: 'clockwork_counter_spur',
    cost: { coiled_springs: 3, iron_rivets: 3, brass_gears: 2 },
    rotationCycles: [0, 1],
    finchQuote: "They hit you, the mainspring recoils, and ZZT—a brass spark right back in their teeth!",
  },
];

export const BATTLE_GADGETS: import('./types').BattleGadgetDefinition[] = [
  {
    id: 'gadget_flash_bomb',
    name: 'Clockwork Flash-Bomb',
    shortLabel: 'Flash-Bomb',
    effectSummary: 'Deals 55–75 brass-arc dmg & weakens enemy ATK for 2 turns (Single-Use)',
    description:
      'A pocket brass sphere packed with magnesium powder and a cut prism lens. Blinds and rattles foes in battle.',
    cost: { brass_gears: 1, cut_lenses: 1 },
    rotationCycles: [0, 1, 2],
    finchQuote: "Pull the brass pin, toss, and squint—works wonders on howling road beasts!",
  },
  {
    id: 'gadget_mend_capsule',
    name: 'Spring-Wound Mend Capsule',
    shortLabel: 'Mend Capsule',
    effectSummary: 'Restores +45% HP & +20 WP to the whole party in battle (Single-Use)',
    description:
      'A pressurized copper canister that mists soothing herbal vapor across the whole party on impact.',
    cost: { coiled_springs: 1, cut_lenses: 1 },
    rotationCycles: [0, 1],
    finchQuote: "One twist of the cap and it pops like a champagne cork of instant first aid!",
  },
  {
    id: 'gadget_arc_snare',
    name: 'Arc-Coil Stun Snare',
    shortLabel: 'Arc Snare',
    effectSummary: 'Deals 75–95 piercing spark dmg & cracks enemy DEF (Single-Use)',
    description:
      'A coiled wire trap weighted with iron rivets that lashes out with concentrated clockwork lightning.',
    cost: { coiled_springs: 1, iron_rivets: 2 },
    rotationCycles: [1, 2],
    finchQuote: "Careful handling the coils—it packs enough snap to rattle a stonehide beast!",
  },
  {
    id: 'gadget_smoke_canister',
    name: 'Aether Smoke-Canister',
    shortLabel: 'Smoke Canister',
    effectSummary: 'Grants 2-turn Ward & +20% Resolve to all allies in battle (Single-Use)',
    description:
      'Releases a shimmering veil of ward-charged mist that shields the party and steadies their nerves.',
    cost: { brass_gears: 1, iron_rivets: 1 },
    rotationCycles: [0, 2],
    finchQuote: "Remember that violet vial on my desk? Turns out it makes a fantastic tactical ward-screen!",
  },
];

export const WEAPON_MODS: import('./types').WeaponModDefinition[] = [
  {
    id: 'mod_serrated_cog',
    name: 'Serrated Cog-Edge Mod',
    badgeLabel: 'Cog-Edge',
    badgeColor: '#b56e28',
    effectSummary: '+5 ATK on modded weapon',
    description: 'Micro-geared brass edge teeth that bite deeper on every strike.',
    cost: { brass_gears: 2, iron_rivets: 2 },
    rotationCycles: [0, 2],
    atkBonus: 5,
    defBonus: 0,
    maxHpBonus: 0,
    maxMpBonus: 0,
    finchQuote: "Just a few interlocking brass teeth along the guard—clean, balanced, and mean!",
  },
  {
    id: 'mod_rivet_guard',
    name: 'Reinforced Rivet-Guard Mod',
    badgeLabel: 'Rivet-Guard',
    badgeColor: '#5c6b78',
    effectSummary: '+4 DEF • +16 Max HP on modded weapon',
    description: 'Tempered iron rivet bracing riveted cleanly onto the hilt or shaft for sturdy parrying.',
    cost: { iron_rivets: 3, coiled_springs: 1 },
    rotationCycles: [0, 1],
    atkBonus: 0,
    defBonus: 4,
    maxHpBonus: 16,
    maxMpBonus: 0,
    finchQuote: "Won't add an ounce of awkward weight, and it'll turn aside a boar's tusk clean!",
  },
  {
    id: 'mod_prism_focus',
    name: 'Prism-Lens Focus Mod',
    badgeLabel: 'Prism-Focus',
    badgeColor: '#3a7d96',
    effectSummary: '+3 ATK • +14 Max WP • +4 Heal/Resonance',
    description: 'Mounts a hand-cut optical lens near the pommel to channel healing and ward energy cleanly.',
    cost: { cut_lenses: 2, brass_gears: 2 },
    rotationCycles: [1, 2],
    atkBonus: 3,
    defBonus: 0,
    maxHpBonus: 0,
    maxMpBonus: 14,
    healPowerBonus: 4,
    resonanceBonus: 4,
    finchQuote: "Refracts wardlight twice before it leaves the grip—efficiency up thirty percent!",
  },
  {
    id: 'mod_quick_wind',
    name: 'Quick-Wind Escapement Mod',
    badgeLabel: 'Quick-Wind',
    badgeColor: '#8d5b9e',
    effectSummary: '+4 ATK • +2 DEF • +4 SPD • +12% Resolve Gain',
    description: 'Tucks a miniature tensioned mainspring into the pommel for snappy follow-throughs.',
    cost: { coiled_springs: 2, brass_gears: 2, iron_rivets: 1 },
    rotationCycles: [0, 1, 2],
    atkBonus: 4,
    defBonus: 2,
    speedBonus: 4,
    maxHpBonus: 0,
    maxMpBonus: 0,
    resolveGainPct: 12,
    finchQuote: "Every parry winds the pommel spring—you'll feel the rhythm click right into place!",
  },
];

export const CURIO_SHOP_ITEMS: CurioShopEntry[] = [
  {
    id: 'curio_bloodglass_signet',
    category: 'cursed_relic',
    name: 'Bloodglass Signet',
    costMonsterCoins: 6,
    equipmentId: 'bloodglass_signet',
    badge: 'Cursed Relic • Trinket',
    tagline: '+7 ATK • +3 SPD • Curse: -14 Max HP',
    curseNote: 'Drains 14 Max HP while worn.',
    description: 'A crimson-veined glass ring that lends razor precision to every blow, sipping quietly at the bearer\'s vigor.',
  },
  {
    id: 'curio_hollow_bell_pendant',
    category: 'cursed_relic',
    name: 'Hollow Bell Pendant',
    costMonsterCoins: 7,
    equipmentId: 'hollow_bell_pendant',
    badge: 'Cursed Relic • Trinket',
    tagline: '+2 SPD • +16 Max WP • +8 Heal • +10 Resonance • Curse: -2 DEF',
    curseNote: 'Lowers Defense by 2 while worn.',
    description: 'A fractured silver sanctuary bell that deepens spell reserves and healing chords while leaving the wearer exposed.',
  },
  {
    id: 'curio_gallowglass_monocle',
    category: 'cursed_relic',
    name: 'Gallowglass Monocle',
    costMonsterCoins: 8,
    equipmentId: 'gallowglass_monocle',
    badge: 'Cursed Relic • Trinket',
    tagline: '+5 ATK • +3 SPD • +35% Resolve Gain • Curse: +2 Skill WP Cost',
    curseNote: 'Skills & spells cost +2 extra WP.',
    description: 'A tarnished brass lens etched with spectral sigils that hastens Resolve Surges at the price of hungrier arts.',
  },
  {
    id: 'curio_ironbound_censer_charm',
    category: 'cursed_relic',
    name: 'Ironbound Censer Charm',
    costMonsterCoins: 7,
    equipmentId: 'ironbound_censer_charm',
    badge: 'Cursed Relic • Trinket',
    tagline: '+5 DEF • +22 Max HP • Curse: -3 ATK, -2 SPD',
    curseNote: 'Reduces Attack by 3 and Speed by 2 while worn.',
    description: 'A heavy iron-chained curio censer that turns aside monstrous claws while weighing down the bearer\'s strikes.',
  },
  {
    id: 'curio_ashen_hourglass_locket',
    category: 'cursed_relic',
    name: 'Ashen Hourglass Locket',
    costMonsterCoins: 9,
    equipmentId: 'ashen_hourglass_locket',
    badge: 'Cursed Relic • Trinket',
    tagline: '+6 ATK • +5 SPD • +12 Max WP • +6 Resonance • +25% Resolve • Curse: -12 Max HP, -2 DEF',
    curseNote: 'Lowers Max HP by 12 and Defense by 2.',
    description: 'Sealed grave-sand trickling inside antique glass—grants fierce arcane momentum to those willing to risk fragile footing.',
  },
  {
    id: 'curio_lantern_moth_brooch',
    category: 'rare_trinket',
    name: 'Lantern-Moth Brooch',
    costMonsterCoins: 5,
    equipmentId: 'lantern_moth_brooch',
    badge: 'Rare Trinket',
    tagline: '+2 DEF • +3 SPD • +12 Max HP • +8 Max WP',
    description: 'An iridescent enameled moth pin that hums gently near restless spirits, keeping the wearer hale and swift.',
  },
  {
    id: 'curio_wayfarers_obsidian_charm',
    category: 'rare_trinket',
    name: "Wayfarer's Obsidian Charm",
    costMonsterCoins: 6,
    equipmentId: 'wayfarers_obsidian_charm',
    badge: 'Rare Trinket',
    tagline: '+3 ATK • +2 DEF • +3 SPD • +6 Max WP',
    description: 'A polished volcanic pebble bound in silver wire, traded by night-road scouts for steady steel and keen composure.',
  },
  {
    id: 'curio_draught_pack',
    category: 'consumable',
    name: "Alchemist's Cordial Pack (×3)",
    costMonsterCoins: 2,
    consumableKind: 'draught_pack',
    badge: 'Rare Supply',
    tagline: '+3 Traveler\'s Cordials',
    description: 'Three stoppered amber vials brewed with mountain clover to restore party health in battle or on the trail.',
  },
  {
    id: 'curio_revival_pack',
    category: 'consumable',
    name: 'Phoenix Revival Tonic (×2)',
    costMonsterCoins: 3,
    consumableKind: 'revival_pack',
    badge: 'Rare Supply',
    tagline: '+2 Revival Tonics',
    description: 'Two luminous golden tonics capable of rousing fallen companions back into the fray during desperate fights.',
  },
  {
    id: 'curio_herb_bundle',
    category: 'consumable',
    name: 'Satchel of Rare Camp Herbs',
    costMonsterCoins: 2,
    consumableKind: 'herb_bundle',
    badge: 'Rare Supply',
    tagline: '+3 Moonleaf • +3 Lantern Mushrooms',
    description: 'A fragrant wax-paper bundle of dried Moonleaf and Lantern-Caps ready for hearty campfire cooking.',
  },
  {
    id: 'curio_resolve_draft',
    category: 'consumable',
    name: 'Bottled Resolve Draft',
    costMonsterCoins: 3,
    consumableKind: 'resolve_draft',
    badge: 'Rare Curio',
    tagline: '+35% Resolve to All Party Members',
    description: 'A sparkling spiced tonic that kindles immediate battle resolve across the whole party before your next clash.',
  },
];

export const DEFAULT_EQUIPPED_GEAR: EquippedGearMap = {
  brent: { weapon: 'novice_rapier', trinket: 'travelers_luck_charm', clockworkTrinket: null },
  path: { weapon: 'oak_bostaff', trinket: null, clockworkTrinket: null },
  sullivan: { weapon: 'indigo_resonance_focus', trinket: null, clockworkTrinket: null },
};

export const STARTER_EQUIPMENT_IDS: string[] = [
  'novice_rapier',
  'oak_bostaff',
  'indigo_resonance_focus',
  'travelers_luck_charm',
];

export const LOST_BOOKS: LostBookDefinition[] = [
  {
    id: 'book_herbals_of_old',
    title: "Herbalist's Almanac of the First Mist",
    giver: 'maren',
    giverName: 'Herbalist Fern',
    locationHint: 'Lost near the Sunken Waystation Arch in the Mistvale Ruins (northwest of Briarhollow).',
    region: 'Mistvale Ruins',
    coinReward: 55,
    xpReward: 70,
    body:
      'Recovered for Briarhollow Library — Pressed Moonleaf & Watercolor Plates:\n\n' +
      '"Long before Road Wardens carried steel lanterns, hedge-healers brewed Moonleaf and Lantern Mushrooms over cedar coals to keep winter fog-fever at bay. Our elders wrote that mending magic was never meant to be feared—it is simply kindness given a spark.\n\n' +
      'Margin note in faded green ink: Whoever finds this almanac in the ruins, bring it back to Briarhollow so young healers remember they are not alone."',
  },
  {
    id: 'book_lantern_oaths',
    title: 'Ledger of the First Road Wardens',
    giver: 'bram',
    giverName: 'Innkeeper Bram',
    locationHint: 'Carried into the Watchtower Crypt (Floor 2) beneath the South Downs.',
    region: 'Watchtower Crypt (2F)',
    coinReward: 70,
    xpReward: 95,
    body:
      'Recovered for Briarhollow Library — Brass-Clasped Watchtower Ledger:\n\n' +
      '"Year 42 of the High Road: Let every novice who pins on the crimson coat remember that the coat is dyed red for mercy, not vanity. A bounty coin buys supper, yet a Warden\'s true measure is whether travelers reach the inn by dusk.\n\n' +
      'Final entry before the tower fell: House Llew\'s envoys demanded we rewrite the warrants to favor noble purses. We sealed this ledger in the lower vault so the original oaths would outlast them."',
  },
  {
    id: 'book_mausoleum_elegies',
    title: 'Elegies of the Whispering Mausoleum',
    giver: 'maren',
    giverName: 'Herbalist Fern',
    locationHint: 'Sealed on Floor 3 (Sarcophagus Gallery) of the Whispering Mausoleum inside the Moorland Graveyard.',
    region: 'Whispering Mausoleum (3F)',
    coinReward: 95,
    xpReward: 130,
    body:
      'Recovered for Briarhollow Library — Silver-Edged Funeral Folio:\n\n' +
      '"Beneath the crooked headstones of the Moorland Graveyard sleep the poets, bell-ringers, and quiet mystics who first built the standing stones. They laid down beside marble sarcophagi with a single promise carved into the lintel:\n\n' +
      'Let no grief become a cage, and let no memory be stolen in the dark. When the Pale Sovereign\'s bell falls silent at last, the valley\'s mist shall turn gentle once more."',
  },
];

export const TAROT_READING_COST = 12;

export const TAROT_CARDS: TarotCardDefinition[] = [
  {
    id: 'silver_hound',
    roman: 'I',
    name: 'The Silver Hound',
    aspect: 'Swiftness & Keen Edge',
    imageSrc: 'assets/sprites/tarot_silver_hound.jpg',
    omen: 'A pale highland hound bounds cleanly through silver twilight—foretelling decisive strikes and sudden openings for the Hunter.',
    perkSummary: '+15% Crit Chance & +10% ATK (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 10,
    defBonusPct: 0,
    critBonusPct: 15,
    mpRegenBonus: 0,
    maxMpBonusPct: 0,
    startBattleHeal: 0,
    xpBonusPct: 0,
    coinBonusPct: 0,
  },
  {
    id: 'watchful_lantern',
    roman: 'II',
    name: 'The Watchful Lantern',
    aspect: 'Shelter & Steadfast Ward',
    imageSrc: 'assets/sprites/tarot_lantern.jpg',
    omen: 'Amber lamplight steadies the cobblestones ahead—promising sturdy footing and gentle warmth at the start of every clash.',
    perkSummary: '+18% DEF & +12 Battle-Start HP (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 0,
    defBonusPct: 18,
    critBonusPct: 0,
    mpRegenBonus: 0,
    maxMpBonusPct: 0,
    startBattleHeal: 12,
    xpBonusPct: 0,
    coinBonusPct: 0,
  },
  {
    id: 'starlit_veil',
    roman: 'III',
    name: 'The Starlit Veil',
    aspect: 'Arcane Clarity & Focus',
    imageSrc: 'assets/sprites/tarot_starlit_veil.jpg',
    omen: 'Constellations drift between ancient stones—lending the party deep focus and a steady flow of arcane focus each round.',
    perkSummary: '+4 WP/Turn & +15% Battle WP Reserve (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 0,
    defBonusPct: 0,
    critBonusPct: 0,
    mpRegenBonus: 4,
    maxMpBonusPct: 15,
    startBattleHeal: 0,
    xpBonusPct: 0,
    coinBonusPct: 0,
  },
  {
    id: 'gilded_rapier',
    roman: 'IV',
    name: 'The Gilded Rapier',
    aspect: 'Courage & Sharp Steel',
    imageSrc: 'assets/sprites/tarot_gilded_rapier.jpg',
    omen: 'Wild briar roses curl around a sunlit blade—heralding bold strikes that pierce through heavy armor and shadowed foes alike.',
    perkSummary: '+18% Party ATK (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 18,
    defBonusPct: 0,
    critBonusPct: 0,
    mpRegenBonus: 0,
    maxMpBonusPct: 0,
    startBattleHeal: 0,
    xpBonusPct: 0,
    coinBonusPct: 0,
  },
  {
    id: 'ancient_oak',
    roman: 'V',
    name: 'The Ancient Oak',
    aspect: 'Enduring Roots & Vigor',
    imageSrc: 'assets/sprites/tarot_ancient_oak.jpg',
    omen: 'Deep roots hold fast beneath a rising sun—anchoring Brent and his companions with balanced strength and resilient defense.',
    perkSummary: '+14% DEF & +10% ATK (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 10,
    defBonusPct: 14,
    critBonusPct: 0,
    mpRegenBonus: 0,
    maxMpBonusPct: 0,
    startBattleHeal: 0,
    xpBonusPct: 0,
    coinBonusPct: 0,
  },
  {
    id: 'wandering_moon',
    roman: 'VI',
    name: 'The Wandering Moon',
    aspect: 'Wayfarer\'s Fortune',
    imageSrc: 'assets/sprites/tarot_wandering_moon.jpg',
    omen: 'A harvest moon silvers the riverbend and compass needle—drawing richer coin purses and swifter wisdom from every victory.',
    perkSummary: '+25% Battle XP & +30% Battle Coin (5 battles)',
    battlesDuration: 5,
    atkBonusPct: 0,
    defBonusPct: 0,
    critBonusPct: 0,
    mpRegenBonus: 0,
    maxMpBonusPct: 0,
    startBattleHeal: 0,
    xpBonusPct: 25,
    coinBonusPct: 30,
  },
];

export const ALCHEMY_WORKBENCH_POS = {
  x: BRIARHOLLOW_CENTER.x + 755,
  y: BRIARHOLLOW_CENTER.y + 370,
};

export const TRAINING_ARENA_POS = {
  x: BRIARHOLLOW_CENTER.x - 710,
  y: BRIARHOLLOW_CENTER.y - 790,
};

export const MONSTER_INGREDIENTS: MonsterIngredientDefinition[] = [
  {
    id: 'grave_ash',
    name: 'Grave Ash',
    shortName: 'Grave Ash',
    sourceHint: 'Dropped by ghouls, crawlers, and barrow wardens',
    color: '#7d7367',
  },
  {
    id: 'wisp_ichor',
    name: 'Spectral Ichor',
    shortName: 'Ichor',
    sourceHint: 'Dropped by phantoms, wisps, and wraiths',
    color: '#4e7ea6',
  },
  {
    id: 'fang_resin',
    name: 'Wildfang Resin',
    shortName: 'Resin',
    sourceHint: 'Dropped by wolf packs, bramble stalkers, and beasts',
    color: '#5b8a4e',
  },
  {
    id: 'ember_shard',
    name: 'Ashen Ember Shard',
    shortName: 'Ember Shard',
    sourceHint: 'Dropped by crimson foes, sentinels, and dungeon bosses',
    color: '#c45b2c',
  },
  {
    id: 'starlight_essence',
    name: 'Starlight Essence',
    shortName: 'Starlight',
    sourceHint: 'Dropped by high-tier bosses, eastern wilds foes, and arena bouts',
    color: '#8c62b8',
  },
  {
    id: 'silverfin_scale',
    name: 'Silverfin Scale',
    shortName: 'Silverfin',
    sourceHint: 'Caught at rare shimmering riverbank fishing spots',
    color: '#5fa8c9',
  },
  {
    id: 'moonlit_river_pearl',
    name: 'Moonlit River Pearl',
    shortName: 'River Pearl',
    sourceHint: 'Caught at rare shimmering riverbank fishing spots',
    color: '#d4bd7c',
  },
  {
    id: 'mire_reed_essence',
    name: 'Mire-Reed Essence',
    shortName: 'Mire-Reed',
    sourceHint: 'Caught at rare shimmering riverbank fishing spots',
    color: '#4d9a7a',
  },
  {
    id: 'dewglass_trout',
    name: 'Dewglass Trout',
    shortName: 'Dewglass',
    sourceHint: 'Caught at rare shimmering riverbank fishing spots',
    color: '#7ec4d8',
  },
  {
    id: 'abyssal_ink',
    name: 'Abyssal Ink',
    shortName: 'Abyssal Ink',
    sourceHint: 'Harvested from rare & legendary ocean catches along the Southern Coastlands',
    color: '#3e4a8c',
  },
  {
    id: 'storm_scale',
    name: 'Storm-Scale',
    shortName: 'Storm-Scale',
    sourceHint: 'Harvested from rare & legendary ocean catches along the Southern Coastlands',
    color: '#3ea4b8',
  },
  {
    id: 'luminescent_roe',
    name: 'Luminescent Roe',
    shortName: 'Luminous Roe',
    sourceHint: 'Harvested from rare & legendary ocean catches along the Southern Coastlands',
    color: '#e6b85c',
  },
];

export const RESTORATIVE_POTIONS: import('./types').RestorativePotionDefinition[] = [
  {
    id: 'greater_mending_elixir',
    name: 'Greater Mending Elixir',
    icon: '🧪',
    targetMode: 'living_ally',
    hpRestore: 115,
    mpRestore: 35,
    spRestore: 40,
    description: 'Concentrated alchemical restorative that mends deep wounds and restores focus and stamina.',
    battleSub: 'Choose a living ally (+115 HP, +35 WP, +40 SP)',
  },
  {
    id: 'astral_clarity_tonic',
    name: 'Astral Clarity Tonic',
    icon: '✨',
    targetMode: 'living_ally',
    hpRestore: 65,
    mpRestore: 65,
    spRestore: 45,
    description: 'Luminous starlight tonic that surges Willpower while restoring HP and SP.',
    battleSub: 'Choose a living ally (+65 HP, +65 WP, +45 SP)',
  },
  {
    id: 'vanguard_vigor_draught',
    name: 'Vanguard Vigor Draught',
    icon: '⚡',
    targetMode: 'living_ally',
    hpRestore: 85,
    mpRestore: 30,
    spRestore: 75,
    description: 'Potent warrior draught that floods Stamina and restores battle vigor.',
    battleSub: 'Choose a living ally (+85 HP, +30 WP, +75 SP)',
  },
  {
    id: 'grand_revival_elixir',
    name: 'Grand Revival Elixir',
    icon: '✦',
    targetMode: 'fallen_ally',
    hpRestore: 0,
    mpRestore: 35,
    spRestore: 40,
    reviveHpFrac: 1.0,
    description: 'Master-grade restorative that revives a fallen ally to 100% HP with +35 WP & +40 SP.',
    battleSub: 'Revive a fallen ally to 100% HP (+35 WP, +40 SP)',
  },
  {
    id: 'sovereign_panacea_vial',
    name: 'Sovereign Panacea Vial',
    icon: '🌟',
    targetMode: 'all_living',
    hpRestore: 120,
    mpRestore: 45,
    spRestore: 50,
    description: 'Radiant party-wide panacea that restores +120 HP, +45 WP & +50 SP to all living allies.',
    battleSub: 'Restore all living allies (+120 HP, +45 WP, +50 SP)',
  },
];

export function getRestorativePotionDef(
  id: import('./types').RestorativePotionId
): import('./types').RestorativePotionDefinition | undefined {
  return RESTORATIVE_POTIONS.find((p) => p.id === id);
}

export const ALCHEMY_POTION_RECIPES: AlchemyPotionRecipe[] = [
  {
    id: 'camp_trail_remedy',
    name: 'Trailside Mending Tonic',
    category: 'satchel',
    description: 'Steeps purified Grave Ash over warm embers into a simple, dependable restorative draught.',
    effectSummary: '+1 Traveler\'s Cordial added to satchel',
    cost: { grave_ash: 1 },
    potionsGain: 1,
    pathQuote: 'Simple, warm, and steady—just the thing to patch a scrape out on the road.',
  },
  {
    id: 'mending_draught_batch',
    name: 'Mending Cordial Batch',
    category: 'satchel',
    description: 'Distills purified Grave Ash and Wildfang Resin into two clean restorative flasks.',
    effectSummary: '+2 Traveler\'s Cordials added to satchel',
    cost: { grave_ash: 1, fang_resin: 1 },
    potionsGain: 2,
    pathQuote: 'Steady flame, clear glass—two crisp Traveler\'s Cordials ready for the road!',
  },
  {
    id: 'dawnfire_revival_tonic',
    name: 'Dawnfire Revival Tonic',
    category: 'satchel',
    description: 'Binds shimmering Spectral Ichor with warm Grave Ash to knit fallen allies back into the fray.',
    effectSummary: '+1 Revival Tonic added to satchel',
    cost: { wisp_ichor: 1, grave_ash: 1 },
    revivalTonicsGain: 1,
    pathQuote: 'A bright silver tincture—keep this tucked safe in case a fight turns fierce.',
  },
  {
    id: 'dewglass_mending_draughts',
    name: 'Dewglass Restorative Flasks',
    category: 'satchel',
    description: 'Clarifies Dewglass Trout oil with Mire-Reed Essence into a bright trio of Traveler\'s Cordials and a revival tonic.',
    effectSummary: '+3 Traveler\'s Cordials & +1 Revival Tonic added to satchel',
    cost: { dewglass_trout: 1, mire_reed_essence: 1 },
    potionsGain: 3,
    revivalTonicsGain: 1,
    pathQuote: 'Cool as river glass and twice as soothing—our satchel is stocked for a long trek!',
  },
  {
    id: 'brew_greater_mending_elixir',
    name: 'Greater Mending Elixir',
    category: 'satchel',
    description: 'Distills Wildfang Resin and Spectral Ichor into a potent flask restoring +115 HP, +35 WP & +40 SP in battle.',
    effectSummary: '+1 Greater Mending Elixir added to satchel',
    cost: { fang_resin: 1, wisp_ichor: 1 },
    restorativeGain: { id: 'greater_mending_elixir', qty: 1 },
    pathQuote: 'Rich amber clarity—twice the restorative punch of a standard cordial!',
  },
  {
    id: 'brew_astral_clarity_tonic',
    name: 'Astral Clarity Tonic',
    category: 'satchel',
    description: 'Infuses Starlight Essence with Spectral Ichor into a bright vial restoring +65 HP, +65 WP & +45 SP.',
    effectSummary: '+1 Astral Clarity Tonic added to satchel',
    cost: { wisp_ichor: 1, starlight_essence: 1 },
    restorativeGain: { id: 'astral_clarity_tonic', qty: 1 },
    pathQuote: 'Crisp as starlight—one sip refills a caster\'s focus right in the thick of battle.',
  },
  {
    id: 'brew_vanguard_vigor_draught',
    name: 'Vanguard Vigor Draught',
    category: 'satchel',
    description: 'Steeps Ember Shard and Wildfang Resin into a brisk tonic restoring +85 HP, +30 WP & +75 SP.',
    effectSummary: '+1 Vanguard Vigor Draught added to satchel',
    cost: { ember_shard: 1, fang_resin: 1 },
    restorativeGain: { id: 'vanguard_vigor_draught', qty: 1 },
    pathQuote: 'Warm spice and iron nerve—keeps the front line swinging without pause!',
  },
  {
    id: 'brew_grand_revival_elixir',
    name: 'Grand Revival Elixir',
    category: 'satchel',
    description: 'Refines Ember Shard and Starlight Essence into a radiant restorative that revives a fallen ally to 100% HP, +35 WP & +40 SP.',
    effectSummary: '+1 Grand Revival Elixir added to satchel',
    cost: { ember_shard: 1, starlight_essence: 1 },
    restorativeGain: { id: 'grand_revival_elixir', qty: 1 },
    pathQuote: 'A true lifeline—brings a fallen companion straight back at full strength.',
  },
  {
    id: 'brew_sovereign_panacea_vial',
    name: 'Sovereign Panacea Vial',
    category: 'satchel',
    description: 'Bottles master-grade starlight alchemy into a party-wide vial restoring +120 HP, +45 WP & +50 SP to all living allies.',
    effectSummary: '+1 Sovereign Panacea Vial added to satchel',
    cost: { ember_shard: 1, starlight_essence: 2 },
    restorativeGain: { id: 'sovereign_panacea_vial', qty: 1 },
    pathQuote: 'One uncorked vial lifts the whole party at once—save this for the toughest fights!',
  },
  {
    id: 'sunfire_brew',
    name: 'Sunfire Vanguard Brew',
    category: 'elixir',
    description: 'A crackling amber draught that sharpens strikes and critical precision.',
    effectSummary: '+18% Party ATK & +10% CRIT (4 battles)',
    cost: { fang_resin: 2, ember_shard: 1 },
    buff: {
      battlesLeft: 4,
      atkBonusPct: 18,
      defBonusPct: 0,
      critBonusPct: 10,
      mpRegenBonus: 0,
      startBattleHeal: 0,
    },
    pathQuote: 'Smells of toasted clove and hearthfire—our strikes will bite right through armor!',
  },
  {
    id: 'ironbark_elixir',
    name: 'Ironbark Bastion Elixir',
    category: 'elixir',
    description: 'Thick earthen tonic that steels the party against heavy blows and mends wounds as battle opens.',
    effectSummary: '+20% Party DEF & +22 Start-of-Battle Heal (4 battles)',
    cost: { grave_ash: 2, wisp_ichor: 1 },
    buff: {
      battlesLeft: 4,
      atkBonusPct: 0,
      defBonusPct: 20,
      critBonusPct: 0,
      mpRegenBonus: 0,
      startBattleHeal: 22,
    },
    pathQuote: 'A bit earthy on the tongue, I admit, but nothing on the moor will easily dent us.',
  },
  {
    id: 'silverfin_quicksilver_elixir',
    name: 'Silverfin Quicksilver Elixir',
    category: 'elixir',
    description: 'A luminous cerulean tonic steeped with Silverfin Scales and Dewglass Trout to quicken strikes and sustain focus.',
    effectSummary: '+16% Party ATK, +16% CRIT & +6 WP Regen/Turn (5 battles)',
    cost: { silverfin_scale: 2, dewglass_trout: 1 },
    buff: {
      battlesLeft: 5,
      atkBonusPct: 16,
      defBonusPct: 0,
      critBonusPct: 16,
      mpRegenBonus: 6,
      startBattleHeal: 0,
    },
    pathQuote: 'Bright as a darting trout in clear shallows—our bladework will feel effortless!',
  },
  {
    id: 'astral_clarity_draught',
    name: 'Astral Clarity Draught',
    category: 'elixir',
    description: 'Luminous violet infusion distilled from Starlight Essence that sustains spells across long gauntlets.',
    effectSummary: '+15% ATK, +15% DEF & +8 WP Regen/Turn (5 battles)',
    cost: { wisp_ichor: 1, starlight_essence: 1 },
    buff: {
      battlesLeft: 5,
      atkBonusPct: 15,
      defBonusPct: 15,
      critBonusPct: 0,
      mpRegenBonus: 8,
      startBattleHeal: 12,
    },
    pathQuote: 'Clear as mountain starlight—my staff feels positively humming with energy!',
  },
  {
    id: 'moonpearl_aegis_draught',
    name: 'Moonpearl Tideward Draught',
    category: 'elixir',
    description: 'Crushed Moonlit River Pearl steeped with Mire-Reed Essence and Silverfin Scale restores the party and weaves a resilient river-ward.',
    effectSummary: 'Full Party HP/WP + 22% DEF, +12% ATK, +10 WP Regen & +30 Start-of-Battle Heal (5 battles)',
    cost: { moonlit_river_pearl: 1, mire_reed_essence: 1, silverfin_scale: 1 },
    fullPartyRestore: true,
    buff: {
      battlesLeft: 5,
      atkBonusPct: 12,
      defBonusPct: 22,
      critBonusPct: 0,
      mpRegenBonus: 10,
      startBattleHeal: 30,
    },
    pathQuote: 'That pearlescent shimmer is pure river craft—our whole party feels renewed!',
  },
  {
    id: 'sovereign_panacea',
    name: 'Sovereign\'s Grand Panacea',
    category: 'elixir',
    description: 'Master-grade alchemical elixir that fully restores the party, stocks the satchel, and empowers every stat.',
    effectSummary: 'Full Party HP/WP + 2 Potions + 1 Revival Tonic + 22% ATK / 18% DEF / 12% CRIT / +10 WP Regen (5 battles)',
    cost: { ember_shard: 2, starlight_essence: 2 },
    potionsGain: 2,
    revivalTonicsGain: 1,
    fullPartyRestore: true,
    buff: {
      battlesLeft: 5,
      atkBonusPct: 22,
      defBonusPct: 18,
      critBonusPct: 12,
      mpRegenBonus: 10,
      startBattleHeal: 28,
    },
    pathQuote: 'My finest work yet! Even the fiercest eastern titans will feel the weight of this brew.',
  },
  {
    id: 'abyssal_tide_elixir',
    name: 'Abyssal Surge Elixir',
    category: 'elixir',
    description: 'Distills Abyssal Ink, Storm-Scale, and Luminescent Roe from legendary coastal catches into an electrifying pelagic tonic.',
    effectSummary: 'Full Party HP/WP + 1 Revival Tonic + 24% ATK / 20% DEF / 14% CRIT / +12 WP Regen (5 battles)',
    cost: { abyssal_ink: 1, storm_scale: 1, luminescent_roe: 1 },
    revivalTonicsGain: 1,
    fullPartyRestore: true,
    buff: {
      battlesLeft: 5,
      atkBonusPct: 24,
      defBonusPct: 20,
      critBonusPct: 14,
      mpRegenBonus: 12,
      startBattleHeal: 34,
    },
    pathQuote: 'Pure deep-sea alchemy—you can practically hear the tide roaring in the flask!',
  },
];

export const WEAPON_IMBUEMENTS: WeaponImbueDefinition[] = [
  {
    id: 'sunfire_edge',
    name: 'Sunfire Edge',
    elementLabel: 'Fire',
    badgeColor: '#c95322',
    description: 'Tempers the weapon with molten ember oil so every strike flares with searing heat.',
    effectSummary: '+4 ATK & +4 Fire strike damage',
    cost: { ember_shard: 2, fang_resin: 1 },
    coinCost: 75,
    atkBonus: 4,
    defBonus: 0,
    maxHpBonus: 0,
    maxMpBonus: 0,
    elementalStrikeBonus: 4,
  },
  {
    id: 'moonfrost_ward',
    name: 'Moonfrost Ward',
    elementLabel: 'Frost',
    badgeColor: '#2f6f9e',
    description: 'Etches cool silver frost runes along the grip, bolstering defense and chilling foes.',
    effectSummary: '+3 ATK, +4 DEF & +3 Frost strike damage',
    cost: { wisp_ichor: 2, grave_ash: 1 },
    coinCost: 85,
    atkBonus: 3,
    defBonus: 4,
    maxHpBonus: 0,
    maxMpBonus: 0,
    elementalStrikeBonus: 3,
  },
  {
    id: 'stormgleam_rune',
    name: 'Stormgleam Rune',
    elementLabel: 'Storm',
    badgeColor: '#6d54a8',
    description: 'Channels crackling resonant static that expands the wielder\'s WP pool and arcs on impact.',
    effectSummary: '+4 ATK, +10 Max WP & +3 Storm strike damage',
    cost: { wisp_ichor: 1, fang_resin: 2 },
    coinCost: 95,
    atkBonus: 4,
    defBonus: 0,
    maxHpBonus: 0,
    maxMpBonus: 10,
    elementalStrikeBonus: 3,
  },
  {
    id: 'blightbane_oil',
    name: 'Blightbane Coating',
    elementLabel: 'Bane',
    badgeColor: '#3f7d49',
    description: 'A potent hunter\'s varnish distilled from ash and embers that strengthens vitality and tears through monsters.',
    effectSummary: '+5 ATK, +12 Max HP & +4 Bane strike damage',
    cost: { grave_ash: 2, ember_shard: 1 },
    coinCost: 115,
    atkBonus: 5,
    defBonus: 0,
    maxHpBonus: 12,
    maxMpBonus: 0,
    elementalStrikeBonus: 4,
  },
  {
    id: 'tideglass_edge',
    name: 'Tideglass Current',
    elementLabel: 'Tide',
    badgeColor: '#2d8da8',
    description: 'Tempers the weapon with iridescent Silverfin Scales and crushed Moonlit River Pearl so strikes flow with swift aquatic force.',
    effectSummary: '+5 ATK, +3 DEF, +10 Max WP & +5 Tide strike damage',
    cost: { silverfin_scale: 2, moonlit_river_pearl: 1 },
    coinCost: 150,
    atkBonus: 5,
    defBonus: 3,
    maxHpBonus: 0,
    maxMpBonus: 10,
    elementalStrikeBonus: 5,
  },
  {
    id: 'starlight_sanctum',
    name: 'Starlight Sanctum',
    elementLabel: 'Radiant',
    badgeColor: '#b58624',
    description: 'Masterwork celestial infusion that crowns a weapon with radiant power across offense, guard, and magic.',
    effectSummary: '+7 ATK, +4 DEF, +12 Max WP & +6 Radiant strike damage',
    cost: { starlight_essence: 2, ember_shard: 1 },
    coinCost: 200,
    atkBonus: 7,
    defBonus: 4,
    maxHpBonus: 0,
    maxMpBonus: 12,
    elementalStrikeBonus: 6,
  },
  {
    id: 'abyssal_storm_edge',
    name: 'Abyssal Stormbind',
    elementLabel: 'Tempest',
    badgeColor: '#2b4f8c',
    description: 'Binds Abyssal Ink, Storm-Scales, and Luminescent Roe into a tempest-forged pelagic edge that crackles with deep-sea lightning.',
    effectSummary: '+8 ATK, +4 DEF, +16 Max WP & +7 Tempest strike damage',
    cost: { abyssal_ink: 1, storm_scale: 2, luminescent_roe: 1 },
    coinCost: 225,
    atkBonus: 8,
    defBonus: 4,
    maxHpBonus: 0,
    maxMpBonus: 16,
    elementalStrikeBonus: 7,
  },
];

export const ALCHEMY_MASTERY_RANKS: AlchemyMasteryRankDefinition[] = [
  {
    id: 'apprentice',
    rankNumber: 1,
    roman: 'I',
    title: 'Apprentice Alchemist',
    minXp: 0,
    badgeColor: '#7a6248',
    perkSummary: 'Basic cordial brewing & elemental weapon imbuements unlocked at Fern\'s workbench.',
    pathQuote: 'Every master brewer starts with clean glass and a steady flame!',
    perks: {
      bonusPotionChance: 0,
      draughtPotencyPct: 0,
      elixirBonusBattles: 0,
      reagentSaveChance: 0,
      imbueStrikeBonus: 0,
    },
  },
  {
    id: 'journeyman',
    rankNumber: 2,
    roman: 'II',
    title: 'Journeyman Alchemist',
    minXp: 60,
    badgeColor: '#4a7a50',
    perkSummary: '+20% Cordial HP/WP/SP potency & 25% chance to brew +1 bonus potion.',
    pathQuote:
      'Aha! Look at the clarity in that flask, Cutlass—not a single cloudy drop. My cordials will mend deeper wounds now, and I can often coax an extra vial out of the same batch!',
    perks: {
      bonusPotionChance: 0.25,
      draughtPotencyPct: 20,
      elixirBonusBattles: 0,
      reagentSaveChance: 0,
      imbueStrikeBonus: 0,
    },
  },
  {
    id: 'adept',
    rankNumber: 3,
    roman: 'III',
    title: 'Adept Alchemist',
    minXp: 160,
    badgeColor: '#376c96',
    perkSummary: '+30% Cordial potency, 35% bonus brew chance, & +1 extra battle on brewed Elixirs.',
    pathQuote:
      'Herbalist Fern showed me how to seal the essence before the steam escapes! Our combat elixirs will linger an extra battle now—no more fading mid-gauntlet.',
    perks: {
      bonusPotionChance: 0.35,
      draughtPotencyPct: 30,
      elixirBonusBattles: 1,
      reagentSaveChance: 0,
      imbueStrikeBonus: 0,
    },
  },
  {
    id: 'master',
    rankNumber: 4,
    roman: 'IV',
    title: 'Master Alchemist',
    minXp: 320,
    badgeColor: '#7b4c96',
    perkSummary: '+40% Cordial potency, 45% bonus brew, +1 Elixir battle, 25% reagent save, & +1 Imbue strike dmg.',
    pathQuote:
      'Steady hands, patient heat! I\'m wasting almost nothing at the mortar anymore—a quarter of my brews spare a whole reagent, and my elemental weapon coatings burn even brighter!',
    perks: {
      bonusPotionChance: 0.45,
      draughtPotencyPct: 40,
      elixirBonusBattles: 1,
      reagentSaveChance: 0.25,
      imbueStrikeBonus: 1,
    },
  },
  {
    id: 'grand_alchemist',
    rankNumber: 5,
    roman: 'V',
    title: 'Grand Alchemist',
    minXp: 550,
    badgeColor: '#b57f22',
    perkSummary: '+55% Cordial potency, 60% bonus brew, +2 Elixir battles, 35% reagent save, & +2 Imbue strike dmg.',
    pathQuote:
      'Grand Alchemist of Briarhollow! Wait till Fern sees the shimmer on this distillate—every cordial, elixir, and weapon rune I craft now carries the finest alchemy in the realm!',
    perks: {
      bonusPotionChance: 0.6,
      draughtPotencyPct: 55,
      elixirBonusBattles: 2,
      reagentSaveChance: 0.35,
      imbueStrikeBonus: 2,
    },
  },
];

export const ARENA_CHALLENGES: ArenaChallengeDefinition[] = [
  {
    id: 'arena_tier_1',
    tierNumber: 1,
    roman: 'I',
    title: 'Bronze Spar — Timberland Pack',
    recommendedLevel: 5,
    enemyKind: 'wolf_pack',
    enemyTitle: 'Arena Pack Alpha & Hounds',
    description: 'A brisk warm-up drill against swift moorland wolves to test opening turns and ward timing.',
    targetLevel: 5,
    hpMult: 1.0,
    atkMult: 0.92,
    defMult: 0.9,
    xpReward: 75,
    firstClearSummary: '200 Coin • +2 Dusk Marks • +2 Potions • 1x Wildfang Resin',
    repeatClearSummary: '80 Coin • +1 Dusk Mark',
    firstClearRewards: {
      coin: 200,
      monsterCoins: 2,
      potions: 2,
      monsterIngredients: { fang_resin: 1 },
    },
    repeatClearRewards: {
      coin: 80,
      monsterCoins: 1,
    },
  },
  {
    id: 'arena_tier_2',
    tierNumber: 2,
    roman: 'II',
    title: 'Iron Vanguard — Barrow Sentinel',
    recommendedLevel: 8,
    enemyKind: 'barrow_warden',
    enemyTitle: 'Ironclad Barrow Champion',
    description: 'A sturdy armored sentinel built to punish reckless swings and reward steady defense.',
    targetLevel: 8,
    hpMult: 1.15,
    atkMult: 1.0,
    defMult: 1.05,
    xpReward: 135,
    firstClearSummary: '380 Coin • +3 Dusk Marks • +1 Revival Tonic • 1x Grave Ash, 1x Spectral Ichor',
    repeatClearSummary: '140 Coin • +2 Dusk Marks',
    firstClearRewards: {
      coin: 380,
      monsterCoins: 3,
      revivalTonics: 1,
      monsterIngredients: { grave_ash: 1, wisp_ichor: 1 },
    },
    repeatClearRewards: {
      coin: 140,
      monsterCoins: 2,
    },
  },
  {
    id: 'arena_tier_3',
    tierNumber: 3,
    roman: 'III',
    title: 'Silver Gauntlet — Ember Construct',
    recommendedLevel: 11,
    enemyKind: 'ashen_sentinel',
    enemyTitle: 'Forge-Waked Ashen Sentinel',
    description: 'High-tier Lv. 11 crucible bout designed for post-refresh parties breaking into veteran builds.',
    targetLevel: 11,
    hpMult: 1.3,
    atkMult: 1.08,
    defMult: 1.12,
    xpReward: 220,
    firstClearSummary: 'Trinket: Arena Bronze Signet • 600 Coin • +4 Dusk Marks • 1x Ashen Ember Shard',
    repeatClearSummary: '220 Coin • +2 Dusk Marks',
    firstClearRewards: {
      coin: 600,
      monsterCoins: 4,
      equipmentId: 'arena_bronze_signet',
      monsterIngredients: { ember_shard: 1 },
    },
    repeatClearRewards: {
      coin: 220,
      monsterCoins: 2,
    },
  },
  {
    id: 'arena_tier_4',
    tierNumber: 4,
    roman: 'IV',
    title: 'Dusk Champion — Crimson Harvester',
    recommendedLevel: 14,
    enemyKind: 'dusk_harvester',
    enemyTitle: 'Scarlet Arena Harvester',
    description: 'A relentless Lv. 14 endurance trial against a conjured Dusk Harvester with devastating cleaves.',
    targetLevel: 14,
    hpMult: 1.48,
    atkMult: 1.16,
    defMult: 1.2,
    xpReward: 340,
    firstClearSummary: 'Trinket: Vanguard War-Medallion • 950 Coin • +6 Dusk Marks • 1x Ember Shard, 1x Starlight',
    repeatClearSummary: '320 Coin • +3 Dusk Marks',
    firstClearRewards: {
      coin: 950,
      monsterCoins: 6,
      equipmentId: 'vanguard_war_medallion',
      monsterIngredients: { ember_shard: 1, starlight_essence: 1 },
    },
    repeatClearRewards: {
      coin: 320,
      monsterCoins: 3,
    },
  },
  {
    id: 'arena_tier_5',
    tierNumber: 5,
    roman: 'V',
    title: 'Pale Trial — Spectral Sovereign',
    recommendedLevel: 17,
    enemyKind: 'pale_sovereign',
    enemyTitle: 'Grand Duelist of the Pale Ring',
    description: 'Master-class Lv. 17 bout demanding weapon imbuements, alchemical elixirs, and sharp party synergy.',
    targetLevel: 17,
    hpMult: 1.68,
    atkMult: 1.24,
    defMult: 1.28,
    xpReward: 490,
    firstClearSummary: 'Trinket: Sovereign\'s Sparring Crest • 1400 Coin • +8 Dusk Marks • +3 Potions • +2 Revivals • 1x Starlight',
    repeatClearSummary: '460 Coin • +4 Dusk Marks',
    firstClearRewards: {
      coin: 1400,
      monsterCoins: 8,
      potions: 3,
      revivalTonics: 2,
      equipmentId: 'sovereign_sparring_crest',
      monsterIngredients: { starlight_essence: 1 },
    },
    repeatClearRewards: {
      coin: 460,
      monsterCoins: 4,
    },
  },
  {
    id: 'arena_tier_6',
    tierNumber: 6,
    roman: 'VI',
    title: 'Apex Legend — Echo of the Unremembered',
    recommendedLevel: 20,
    enemyKind: 'the_unremembered',
    enemyTitle: 'Apex Echo of the Grand Arena',
    description: 'The ultimate Lv. 20 benchmark bout. Prove your max-level build against Master Tamsin\'s mightiest conjured legend.',
    targetLevel: 20,
    hpMult: 1.9,
    atkMult: 1.32,
    defMult: 1.36,
    xpReward: 720,
    firstClearSummary: 'Trinket: Crown of the Grand Arena • 2200 Coin • +12 Dusk Marks • 2x Starlight, 1x Ember Shard',
    repeatClearSummary: '700 Coin • +6 Dusk Marks',
    firstClearRewards: {
      coin: 2200,
      monsterCoins: 12,
      equipmentId: 'grand_arena_crown',
      monsterIngredients: { starlight_essence: 2, ember_shard: 1 },
    },
    repeatClearRewards: {
      coin: 700,
      monsterCoins: 6,
    },
  },
];

export function rollMonsterIngredientDrops(kind: EnemyKind): Partial<MonsterIngredientInventory> {
  if (kind === 'hawke' || kind === 'orion' || kind === 'pemberton' || kind === 'llew_trio') {
    return {};
  }
  const drops: Partial<MonsterIngredientInventory> = {};
  const add = (id: MonsterIngredientId, qty: number) => {
    drops[id] = (drops[id] ?? 0) + qty;
  };

  switch (kind) {
    case 'ghoul':
    case 'crypt_crawler':
      if (Math.random() < 0.65) add('grave_ash', 1);
      if (kind === 'crypt_crawler' && Math.random() < 0.25) add('ember_shard', 1);
      break;
    case 'bounty_gravedigger_wraith':
      if (Math.random() < 0.55) add('grave_ash', 1);
      break;
    case 'barrow_warden':
    case 'bounty_mire_revenant':
      if (Math.random() < 0.55) add('grave_ash', 1);
      if (Math.random() < 0.18) add('ember_shard', 1);
      break;
    case 'phantom':
    case 'bone_wisp':
      if (Math.random() < 0.62) add('wisp_ichor', 1);
      if (kind === 'bone_wisp' && Math.random() < 0.25) add('grave_ash', 1);
      break;
    case 'crypt_bell_keeper':
    case 'crypt_lantern_wraith':
    case 'bounty_bell_wraith':
      if (Math.random() < 0.72) add('wisp_ichor', 1);
      if (Math.random() < 0.28) add('ember_shard', 1);
      break;
    case 'wolf_pack':
    case 'bramble_stalker':
    case 'blight_stalker':
      if (Math.random() < 0.38) add('fang_resin', 1);
      break;
    case 'mimic':
      // Mimics always drop guaranteed rare alchemy reagents as part of their treasure hoard
      add('ember_shard', 1);
      add('starlight_essence', 1);
      add(Math.random() < 0.5 ? 'wisp_ichor' : 'fang_resin', 1);
      break;
    case 'bounty_lantern_jaw':
      if (Math.random() < 0.55) add('fang_resin', 1);
      break;
    case 'bounty_silvermane_alpha':
      if (Math.random() < 0.65) add('fang_resin', 1);
      if (Math.random() < 0.3) add('ember_shard', 1);
      break;
    case 'bounty_cinder_warden':
      if (Math.random() < 0.65) add('grave_ash', 1);
      if (Math.random() < 0.4) add('ember_shard', 1);
      break;
    case 'bounty_starfall_archivist':
      if (Math.random() < 0.65) add('wisp_ichor', 1);
      if (Math.random() < 0.35) add('starlight_essence', 1);
      break;
    case 'bounty_ashen_stag':
      if (Math.random() < 0.5) add('ember_shard', 1);
      if (Math.random() < 0.45) add('starlight_essence', 1);
      break;
    case 'crimson_ghoul':
      if (Math.random() < 0.4) add('grave_ash', 1);
      if (Math.random() < 0.18) add('ember_shard', 1);
      break;
    case 'crimson_phantom':
      if (Math.random() < 0.4) add('wisp_ichor', 1);
      if (Math.random() < 0.18) add('ember_shard', 1);
      break;
    case 'crimson_wolf_pack':
      if (Math.random() < 0.4) add('fang_resin', 1);
      if (Math.random() < 0.18) add('ember_shard', 1);
      break;
    case 'ashen_sentinel':
    case 'dusk_harvester':
    case 'dusk_stag':
      if (Math.random() < 0.45) add('ember_shard', 1);
      if (Math.random() < 0.22) add('starlight_essence', 1);
      break;
    case 'hollow_archivist':
      if (Math.random() < 0.55) add('wisp_ichor', 1);
      if (Math.random() < 0.25) add('starlight_essence', 1);
      break;
    case 'reaver':
    case 'mist_sovereign':
    case 'pale_sovereign':
    case 'the_unremembered':
      add('ember_shard', 1);
      add('starlight_essence', 1);
      if (kind === 'the_unremembered' && Math.random() < 0.35) add('starlight_essence', 1);
      break;
    default:
      if (Math.random() < 0.35) add('grave_ash', 1);
      break;
  }
  return drops;
}



