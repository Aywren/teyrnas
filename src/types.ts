export type GameScreen = 'title' | 'playing' | 'battle' | 'gameover';

export type EnemyKind =
  | 'ghoul'
  | 'phantom'
  | 'reaver'
  | 'mist_sovereign'
  | 'hawke'
  | 'orion'
  | 'pemberton'
  | 'llew_trio'
  | 'orion_hawke'
  | 'crypt_crawler'
  | 'bone_wisp'
  | 'blight_stalker'
  | 'barrow_warden'
  | 'ashen_sentinel'
  | 'hollow_archivist'
  | 'the_unremembered'
  | 'wolf_pack'
  | 'bounty_lantern_jaw'
  | 'bounty_bell_wraith'
  | 'bounty_mire_revenant'
  | 'bounty_gravedigger_wraith'
  | 'bounty_silvermane_alpha'
  | 'bounty_cinder_warden'
  | 'bounty_starfall_archivist'
  | 'bounty_ashen_stag'
  | 'pale_sovereign'
  | 'crypt_bell_keeper'
  | 'crypt_lantern_wraith'
  | 'crimson_ghoul'
  | 'crimson_phantom'
  | 'crimson_wolf_pack'
  | 'dusk_harvester'
  | 'dusk_stag'
  | 'mimic'
  | 'bramble_stalker'
  | 'crag_boar'
  | 'storm_hawk'
  | 'mossback_bear'
  | 'briar_treant'
  | 'stonehide_beast'
  | 'shellback_crab'
  | 'tide_stalker'
  | 'kelp_lurker'
  | 'reef_leviathan'
  | 'memory_sentinel'
  | 'mossmane_colossus'
  | 'cavern_crystal_beetle'
  | 'cavern_myconid'
  | 'cavern_quartz_golem'
  | 'hollow_thorn_hound'
  | 'hollow_moss_sprite'
  | 'hollow_heartwood_stag'
  | 'ruin_tide_shade'
  | 'ruin_gargoyle'
  | 'ruin_null_knight'
  | 'wreck_barnacle_mariner'
  | 'wreck_bilge_wisp'
  | 'wreck_dread_bosun'
  | 'grotto_glass_jelly'
  | 'grotto_coral_crawler'
  | 'grotto_tideglass_warden'
  | 'beacon_gale_gull'
  | 'beacon_salt_knight'
  | 'beacon_storm_keeper'
  | 'starwell_sentinel'
  | 'starwell_acolyte'
  | 'starwell_wraith'
  | 'sentinel_red'
  | 'acolyte_red'
  | 'wraith_red'
  | 'breach_conduit_left'
  | 'breach_conduit_right'
  | 'breach_undertow'
  | 'breach_crimson_pulse'
  | 'starwell_abomination'
  | 'cloister_warden'
  | 'vigil_echoblade'
  | 'tapestry_wisp'
  | 'memory_wisp'
  | 'ser_hadrian'
  | 'sister_linnet'
  | 'younger_gray'
  | 'transformed_gray'
  | 'transformed_gray_no_glow'
  | 'younger_nick';

export interface BountyContractDefinition {
  id: string;
  title: string;
  /** 'standard' for regular village bounties; 'special' for high-tier monster hunt contracts. */
  tier?: 'standard' | 'special';
  /** Suggested party level displayed on high-tier hunt contracts. */
  recommendedLevel?: number;
  enemyKind: EnemyKind;
  spawnId: string;
  region: string;
  x: number;
  y: number;
  patrolRadius: number;
  patrolSpeed: number;
  /** Optional multi-kill target count (defaults to 1 unique target when omitted). */
  targetCount?: number;
  /** Enemy kinds that count toward this cull bounty. */
  targetKinds?: EnemyKind[];
  /** Spawn ID prefixes (e.g. 'graveyard_', 'dun_maus_') restricting where kills count. */
  matchSpawnPrefixes?: string[];
  description: string;
  rewardSummary: string;
  rewards: {
    coin: number;
    xp: number;
    potions?: number;
    revivalTonics?: number;
    monsterCoins?: number;
    ingredients?: Partial<IngredientInventory>;
    monsterIngredients?: Partial<MonsterIngredientInventory>;
    atkBonus?: number;
    defBonus?: number;
    maxMpBonus?: number;
  };
}

export type DungeonId =
  | 'sunken_barrow'
  | 'watchtower_crypt'
  | 'moorland_catacombs'
  | 'whispering_mausoleum'
  | 'reaver_sanctum'
  | 'ashen_barrow'
  | 'starfall_catacomb'
  | 'duskspire_abyss'
  | 'sagehollow_vault'
  | 'briarwood_hollow'
  | 'mossveil_catacomb';

export type EquipmentSlot = 'weapon' | 'trinket' | 'clockwork_trinket';

export type ClockworkEffectId =
  | 'first_strike'
  | 'auto_ward'
  | 'crit_caliper'
  | 'swift_resolve'
  | 'mp_siphon'
  | 'counter_spark';

export type WeaponClass =
  | 'rapier'
  | 'staff'
  | 'censer'
  | 'dual_rapiers'
  | 'war_axe'
  | 'greatsword';

export type RivalBrotherId = 'pemberton' | 'orion' | 'hawke';
export type EquipmentMemberId = PartyMemberId | RivalBrotherId;

export interface RivalBrotherProfile {
  id: RivalBrotherId;
  name: string;
  weaponClass: 'dual_rapiers' | 'war_axe' | 'greatsword';
  level: number;
  maxLevel: number;
  xp: number;
  nextXp: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  equippedWeaponId: string;
  equippedTrinketId: string | null;
  resolve: number;
  maxResolve: number;
  resolveSkillName: string;
  resolveSkillDesc: string;
  supportSkillName: string;
  supportSkillCostWp: number;
  supportSkillDesc: string;
}

export interface EquipmentItemDefinition {
  id: string;
  name: string;
  slot: EquipmentSlot;
  weaponClass?: WeaponClass;
  storyArcGated?: 'llew_brothers';
  allowedMembers: EquipmentMemberId[];
  atkBonus?: number;
  defBonus?: number;
  speedBonus?: number;
  maxHpBonus?: number;
  maxMpBonus?: number;
  healPowerBonus?: number;
  resonanceBonus?: number;
  isCursed?: boolean;
  curseNote?: string;
  resolveGainPct?: number;
  mpCostPenalty?: number;
  clockworkEffect?: ClockworkEffectId;
  clockworkEffectLabel?: string;
  clockworkEffectSummary?: string;
  isLegendary?: boolean;
  scalesWithLevel?: boolean;
  legendaryEffect?:
    | 'echo_riposte'
    | 'lantern_mending'
    | 'thunder_cleave'
    | 'oath_swiftness'
    | 'vigil_fervor'
    | 'choir_harmony'
    | 'starlight_edge'
    | 'unbroken_oath';
  legendaryEffectLabel?: string;
  legendaryEffectSummary?: string;
  sellValue: number;
  description: string;
}

export interface CurioShopEntry {
  id: string;
  category: 'cursed_relic' | 'rare_trinket' | 'consumable';
  name: string;
  costMonsterCoins: number;
  equipmentId?: string;
  consumableKind?: 'draught_pack' | 'revival_pack' | 'herb_bundle' | 'resolve_draft';
  badge: string;
  tagline: string;
  curseNote?: string;
  description: string;
}

export interface MemberEquippedGear {
  weapon: string;
  trinket: string | null;
  clockworkTrinket?: string | null;
}

export type EquippedGearMap = Record<PartyMemberId, MemberEquippedGear>;

export interface LostBookDefinition {
  id: string;
  title: string;
  giver: 'bram' | 'maren';
  giverName: string;
  locationHint: string;
  region: string;
  body: string;
  coinReward: number;
  xpReward: number;
}

export interface DungeonFloorSpawn {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  patrolRadius: number;
}

export interface DungeonFloorConfig {
  floorNumber: number;
  subtitle: string;
  spawns: DungeonFloorSpawn[];
  boss?: {
    id: string;
    kind: EnemyKind;
    x: number;
    y: number;
    introLine: string;
  };
}

export interface DungeonDefinition {
  id: DungeonId;
  name: string;
  region: string;
  x: number;
  y: number;
  returnScene?: 'OverworldScene' | 'SouthernRoadScene';
  requiresWorldRefreshLv10?: boolean;
  questTitle: string;
  questDescription: string;
  rewardSummary: string;
  floors: DungeonFloorConfig[];
  rewards: {
    xpBonus: number;
    coinBonus: number;
    potionBonus: number;
    maxHpBonus?: number;
    maxMpBonus?: number;
    atkBonus?: number;
    defBonus?: number;
  };
}

export interface ArchiveEntry {
  id: string;
  category: 'plague' | 'patron';
  title: string;
  source: string;
  summary: string;
  hint: string;
}

export interface FastTravelLocation {
  id: string;
  name: string;
  region: string;
  x: number;
  y: number;
  description: string;
}

export interface PlayerStats {
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  sp: number;
  maxSp: number;
  atk: number;
  def: number;
  xp: number;
  nextXp: number;
  coin: number;
  monsterCoins: number;
  potions: number;
  revivalTonics: number;
}

export interface CompanionStats {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  sp: number;
  maxSp: number;
  atk: number;
  def: number;
  healPower: number;
  xp: number;
  nextXp: number;
}

export interface SullivanStats {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  sp: number;
  maxSp: number;
  atk: number;
  def: number;
  resonancePower: number;
  xp?: number;
  nextXp?: number;
}

export interface QuestProgress {
  accepted: boolean;
  ghoulsSlain: number;
  ghoulsTarget: number;
  phantomsSlain: number;
  phantomsTarget: number;
  completed: boolean;
  firstQuestTurnedIn?: boolean;
  reaverSlain: boolean;
  hawkeDefeated: boolean;
  orionDefeated: boolean;
  pembertonDefeated: boolean;
  llewAmbushCleared: boolean;
  sullivanJoined: boolean;
  nickJoined?: boolean;
  metMorwenBeforeSullivan?: boolean;
  /** 0 = not started, 1 = inspect Whispering Ridge tether, 2 = consult Briarhollow Library, 3 = first seal broken (recruitment arc ready) */
  morwenCurseQuestStage?: 0 | 1 | 2 | 3;
  /** Unlocked later in the story; while false, ghost children outside the Haunted Manor stay hidden and the manor cannot be entered. */
  manorUnlocked?: boolean;
  /** Unlocked later in the story; while false, the top-down gates along the eastern frontier fence remain closed. */
  easternGateUnlocked?: boolean;
  /** Unlocked later in the story; while false, Morwen does not appear in the overworld. */
  morwenUnlocked?: boolean;
  /** Story Quest "Deep Investigation": 0 = not started, 1 = talk to Instructor Gareth, 2 = talk to Gate Warden Fenwick, 3 = talk to Elder Halvard, 4 = speak with Archivist Maren in Briarhollow Library, 5 = speak with Nick at his Merchant Wagon, 6 = investigate the Haunted Manor, 7 = leave Haunted Manor with Morwen's keepsake, 8 = report back to Elder Halvard, 9 = deliver sealed permission letter to Gate Warden Fenwick */
  deepInvestigationStage?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  /** Non-equippable, non-sellable quest keepsake (Morwen's embroidered handkerchief) looted from the manor keepsake box */
  hasMorwenKeepsake?: boolean;
  /** Non-equippable, non-sellable sealed letter from Elder Halvard authorizing Gate Warden Fenwick to open Watchpost Gate */
  hasGatePermissionLetter?: boolean;
  /** True once the party finishes resting around the small cooking fire at the Eastern Highland camp tent */
  campRestCompleted?: boolean;
  /** Number of Morwen clue signs found in the northern hills (0..5) */
  morwenCluesFound?: number;
  /** Persisted 5 randomly scattered clue spots between Briarhollow Village and Haunted Manor */
  morwenClueSpots?: Array<{ x: number; y: number }>;
  /** Final northern hills reunion spot where Sullivan and Morwen reunite after finding 5/5 signs */
  morwenReunionSpot?: { x: number; y: number };
}

export type PartyMemberId = 'brent' | 'path' | 'sullivan';

export interface CharacterSkillInfo {
  name: string;
  cost: string;
  description: string;
}

export interface CharacterProfileData {
  id: PartyMemberId;
  name: string;
  role: string;
  title: string;
  weapon: string;
  portraitSrc: string;
  themeClass: 'brent' | 'path' | 'sullivan';
  bio: string;
  skills: CharacterSkillInfo[];
}

export type PortraitId =
  | 'brent'
  | 'brent_feathered'
  | 'path'
  | 'duo'
  | 'trio'
  | 'sullivan'
  | 'sullivan_starlight'
  | 'transformed_gray'
  | 'transformed_gray_no_glow'
  | 'older_gray'
  | 'morwen'
  | 'morwen_half_ghost'
  | 'morwen_living'
  | 'toby_living'
  | 'julian_living'
  | 'clara_living'
  | 'evelyn_living'
  | 'sullivan_morwen'
  | 'pemberton'
  | 'pemberton_casual'
  | 'pemberton_crimson'
  | 'hearthguard_pemberton'
  | 'orion'
  | 'orion_casual'
  | 'hearthguard_orion'
  | 'hawke'
  | 'hearthguard_hawke'
  | 'llew_trio'
  | 'orion_hawke'
  | 'nick'
  | 'nick_revealed'
  | 'nick_revealed_normal_eyes'
  | 'eclipsed_ser_hadrin'
  | 'eclipsed_sister_linnet'
  | 'eclipsed_gray'
  | 'eclipsed_nick'
  | 'eclipsed_brent'
  | 'eclipsed_path'
  | 'eclipsed_pemberton'
  | 'eclipsed_orion'
  | 'eclipsed_hawke'
  | 'eclipsed_sullivan'
  | 'warden'
  | 'bram'
  | 'maren'
  | 'gareth'
  | 'shepherd'
  | 'rider'
  | 'herbalist'
  | 'traveler'
  | 'farmer'
  | 'bramble_dog'
  | 'barley_horse'
  | 'pack_mule'
  | 'mouser_cat'
  | 'rowan'
  | 'library_bird'
  | 'milo'
  | 'clara'
  | 'martha'
  | 'fern'
  | 'halvard'
  | 'fenwick'
  | 'justin'
  | 'vespera'
  | 'sable'
  | 'ghost_clara'
  | 'ghost_julian'
  | 'ghost_evelyn'
  | 'ghost_toby'
  | 'mansion_butler'
  | 'estate_lapdog'
  | 'lady_llew'
  | 'edmund_ashworth'
  | 'branwen_father'
  | 'branwen_mother'
  | 'finch_branwen'
  | 'courier_callum'
  | 'pirate_garrick'
  | 'pirate_ned'
  | 'pirate_mags'
  | 'ser_hadrian'
  | 'sister_linnet'
  | 'younger_gray'
  | 'transformed_gray'
  | 'transformed_gray_no_glow'
  | 'younger_nick'
  | 'nanny_beatrice'
  | 'vivienne_locke'
  | 'hunter_torin'
  | 'hunter_tamsin'
  | 'hunter_garret'
  | 'marshal_dunstan'
  | 'south_scout'
  | 'harbor_sailor'
  | 'harbor_woman'
  | 'harbor_pirate_captain'
  | 'harbor_pirate_mate'
  | 'harbor_carys'
  | 'harbor_old_sailor'
  | 'trainer_callum'
  | 'gray'
  | 'harbor_master';

export type BranwenHomeRoomId =
  | 'main_hall'
  | 'kitchen'
  | 'parents_bedroom'
  | 'brent_bedroom'
  | 'finch_bedroom'
  | 'exterior_grounds';

export interface NpcLoreProfile {
  id: 'lady_llew' | 'edmund_ashworth';
  name: string;
  role: string;
  title: string;
  portraitSrc: string;
  spriteSrc: string;
  signaturePower?: string;
  signaturePowerDescription?: string;
  bio: string;
  /** Internal story-bible lore not yet revealed to the player in-game. */
  hiddenLore?: string;
}

export type TarotCardId =
  | 'silver_hound'
  | 'watchful_lantern'
  | 'starlit_veil'
  | 'gilded_rapier'
  | 'ancient_oak'
  | 'wandering_moon';

export interface TarotCardDefinition {
  id: TarotCardId;
  roman: string;
  name: string;
  aspect: string;
  imageSrc: string;
  omen: string;
  perkSummary: string;
  battlesDuration: number;
  atkBonusPct: number;
  defBonusPct: number;
  critBonusPct: number;
  mpRegenBonus: number;
  maxMpBonusPct: number;
  startBattleHeal: number;
  xpBonusPct: number;
  coinBonusPct: number;
}

export interface ActiveTarotPerk {
  cardId: TarotCardId;
  roman: string;
  name: string;
  aspect: string;
  imageSrc: string;
  perkSummary: string;
  battlesLeft: number;
  atkBonusPct: number;
  defBonusPct: number;
  critBonusPct: number;
  mpRegenBonus: number;
  maxMpBonusPct: number;
  startBattleHeal: number;
  xpBonusPct: number;
  coinBonusPct: number;
}

export type WildHorseId = 'ember' | 'mistral' | 'sable' | 'clover';

export type HorseCoatId = 'chestnut' | 'dapple' | 'black' | 'palomino' | 'barley' | 'sovereign' | 'ironwood' | 'cinder';
export type HorsePersonalityId = 'spirited' | 'gentle' | 'cautious' | 'playful';

export type HorseBondTierId = 'wary' | 'familiar' | 'trusted' | 'devoted' | 'soulbound';

export interface HorseBondInfo {
  level: number;
  tierId: HorseBondTierId;
  tierName: string;
  points: number;
  tierMin: number;
  nextThreshold: number | null;
  progressPct: number;
  speedBonusPct: number;
}

export interface TamedMountData {
  uid: string;
  name: string;
  coat: HorseCoatId;
  coatLabel: string;
  personalityId: HorsePersonalityId;
  personality: string;
  bio: string;
  pos: { x: number; y: number } | null;
  /** Familiarity / bond points (0..400) tracked separately per rider */
  bondByRider?: Partial<Record<PartyMemberId, number>>;
  /** When set, this mount is exclusively bonded to one rider and cannot be swapped, given away, stabled, or released */
  lockedToMember?: PartyMemberId;
}

export type IngredientId = 'moonleaf' | 'mushroom' | 'briarberry' | 'fish';

export interface IngredientInventory {
  moonleaf: number;
  mushroom: number;
  briarberry: number;
  fish: number;
}

export interface ActiveMealBuff {
  recipeId: string;
  name: string;
  battlesLeft: number;
  atkBonusPct: number;
  defBonusPct: number;
  critBonusPct: number;
  mpRegenBonus: number;
  startBattleHeal: number;
}

export interface CampfireRecipe {
  id: string;
  name: string;
  description: string;
  buffSummary: string;
  cost: Partial<IngredientInventory>;
  battlesDuration: number;
  atkBonusPct: number;
  defBonusPct: number;
  critBonusPct: number;
  mpRegenBonus: number;
  startBattleHeal: number;
  bonusPotions?: number;
  reactionLine: string;
}

export type MonsterIngredientId =
  | 'grave_ash'
  | 'wisp_ichor'
  | 'fang_resin'
  | 'ember_shard'
  | 'starlight_essence'
  | 'silverfin_scale'
  | 'moonlit_river_pearl'
  | 'mire_reed_essence'
  | 'dewglass_trout'
  | 'abyssal_ink'
  | 'storm_scale'
  | 'luminescent_roe';

export interface MonsterIngredientInventory {
  grave_ash: number;
  wisp_ichor: number;
  fang_resin: number;
  ember_shard: number;
  starlight_essence: number;
  silverfin_scale: number;
  moonlit_river_pearl: number;
  mire_reed_essence: number;
  dewglass_trout: number;
  abyssal_ink: number;
  storm_scale: number;
  luminescent_roe: number;
}

export interface OverworldRareRiverSpot {
  id: string;
  name: string;
  riverIndex: number;
  targetX: number;
  targetY: number;
  preferredSideDir: { dx: number; dy: number };
  region: 'west' | 'east';
  accentTint: number;
}

export interface MonsterIngredientDefinition {
  id: MonsterIngredientId;
  name: string;
  shortName: string;
  sourceHint: string;
  color: string;
}

export interface ActiveAlchemyBuff {
  recipeId: string;
  name: string;
  battlesLeft: number;
  atkBonusPct: number;
  defBonusPct: number;
  critBonusPct: number;
  mpRegenBonus: number;
  startBattleHeal: number;
}

export type RestorativePotionId =
  | 'greater_mending_elixir'
  | 'astral_clarity_tonic'
  | 'vanguard_vigor_draught'
  | 'grand_revival_elixir'
  | 'sovereign_panacea_vial';

export type RestorativePotionInventory = Record<RestorativePotionId, number>;

export interface RestorativePotionDefinition {
  id: RestorativePotionId;
  name: string;
  icon: string;
  targetMode: 'living_ally' | 'fallen_ally' | 'all_living';
  hpRestore: number;
  mpRestore: number;
  spRestore: number;
  /** Fraction of max HP restored when reviving a fallen ally (0..1) */
  reviveHpFrac?: number;
  description: string;
  battleSub: string;
}

export interface AlchemyPotionRecipe {
  id: string;
  name: string;
  category: 'satchel' | 'elixir';
  description: string;
  effectSummary: string;
  cost: Partial<MonsterIngredientInventory>;
  potionsGain?: number;
  revivalTonicsGain?: number;
  restorativeGain?: { id: RestorativePotionId; qty: number };
  fullPartyRestore?: boolean;
  buff?: Omit<ActiveAlchemyBuff, 'recipeId' | 'name'>;
  pathQuote: string;
}

export type WeaponImbueId =
  | 'sunfire_edge'
  | 'moonfrost_ward'
  | 'stormgleam_rune'
  | 'blightbane_oil'
  | 'starlight_sanctum'
  | 'tideglass_edge'
  | 'abyssal_storm_edge';

export interface WeaponImbueDefinition {
  id: WeaponImbueId;
  name: string;
  elementLabel: string;
  badgeColor: string;
  description: string;
  effectSummary: string;
  cost: Partial<MonsterIngredientInventory>;
  coinCost: number;
  atkBonus: number;
  defBonus: number;
  maxHpBonus: number;
  maxMpBonus: number;
  elementalStrikeBonus: number;
}

export type SalvageId = 'brass_gears' | 'coiled_springs' | 'cut_lenses' | 'iron_rivets';

export interface SalvageInventory {
  brass_gears: number;
  coiled_springs: number;
  cut_lenses: number;
  iron_rivets: number;
}

export interface SalvageMaterialDefinition {
  id: SalvageId;
  name: string;
  shortName: string;
  sourceHint: string;
  description: string;
  color: string;
}

export type BattleGadgetId =
  | 'gadget_flash_bomb'
  | 'gadget_mend_capsule'
  | 'gadget_arc_snare'
  | 'gadget_smoke_canister';

export interface BattleGadgetInventory {
  gadget_flash_bomb: number;
  gadget_mend_capsule: number;
  gadget_arc_snare: number;
  gadget_smoke_canister: number;
}

export interface BattleGadgetDefinition {
  id: BattleGadgetId;
  name: string;
  shortLabel: string;
  effectSummary: string;
  description: string;
  cost: Partial<SalvageInventory>;
  rotationCycles: number[];
  finchQuote: string;
}

export type WeaponModId =
  | 'mod_serrated_cog'
  | 'mod_rivet_guard'
  | 'mod_prism_focus'
  | 'mod_quick_wind';

export interface WeaponModDefinition {
  id: WeaponModId;
  name: string;
  badgeLabel: string;
  badgeColor: string;
  effectSummary: string;
  description: string;
  cost: Partial<SalvageInventory>;
  rotationCycles: number[];
  atkBonus: number;
  defBonus: number;
  speedBonus?: number;
  maxHpBonus: number;
  maxMpBonus: number;
  healPowerBonus?: number;
  resonanceBonus?: number;
  resolveGainPct?: number;
  finchQuote: string;
}

export interface ClockworkTrinketRecipe {
  id: string;
  equipmentId: string;
  cost: Partial<SalvageInventory>;
  rotationCycles: number[];
  finchQuote: string;
}

export type AlchemyMasteryRankId = 'apprentice' | 'journeyman' | 'adept' | 'master' | 'grand_alchemist';

export interface AlchemyMasteryPerks {
  /** Chance (0..1) to brew an extra bonus potion or tonic */
  bonusPotionChance: number;
  /** Extra % restoration potency on Traveler's Cordials (HP/WP/SP) and Revival Tonics */
  draughtPotencyPct: number;
  /** Extra battles added to brewed Combat Elixir buff durations */
  elixirBonusBattles: number;
  /** Chance (0..1) to conserve 1 spent reagent when brewing or imbuing */
  reagentSaveChance: number;
  /** Bonus elemental strike damage added to all imbued weapons */
  imbueStrikeBonus: number;
}

export interface AlchemyMasteryRankDefinition {
  id: AlchemyMasteryRankId;
  rankNumber: number;
  roman: string;
  title: string;
  minXp: number;
  badgeColor: string;
  perkSummary: string;
  pathQuote: string;
  perks: AlchemyMasteryPerks;
}

export interface AlchemyMasteryProgress {
  rank: AlchemyMasteryRankDefinition;
  nextRank: AlchemyMasteryRankDefinition | null;
  totalBrews: number;
  xp: number;
  xpIntoRank: number;
  xpForNextRank: number | null;
  progressPct: number;
}

export interface ArenaChallengeDefinition {
  id: string;
  tierNumber: number;
  roman: string;
  title: string;
  recommendedLevel: number;
  enemyKind: EnemyKind;
  enemyTitle: string;
  description: string;
  targetLevel: number;
  hpMult: number;
  atkMult: number;
  defMult: number;
  xpReward: number;
  firstClearSummary: string;
  repeatClearSummary: string;
  firstClearRewards: {
    coin: number;
    monsterCoins: number;
    potions?: number;
    revivalTonics?: number;
    equipmentId?: string;
    monsterIngredients?: Partial<MonsterIngredientInventory>;
  };
  repeatClearRewards: {
    coin: number;
    monsterCoins: number;
    monsterIngredients?: Partial<MonsterIngredientInventory>;
  };
}

export interface OverworldForageNode {
  id: string;
  ingredient: IngredientId;
  x: number;
  y: number;
  amount: number;
}

export interface OverworldDiscovery {
  id: string;
  kind: 'shrine' | 'ruins' | 'cache' | 'lorestone';
  name: string;
  region: string;
  x: number;
  y: number;
  textureKey: string;
  summary: string;
  discoveryText: string;
  pathComment: string;
  sullivanComment: string;
  fullRest?: boolean;
  maxHpBonus?: number;
  maxMpBonus?: number;
  atkBonus?: number;
  defBonus?: number;
  xpBonus?: number;
  coinBonus?: number;
  potionBonus?: number;
  ingredientBonus?: Partial<IngredientInventory>;
  equipmentId?: string;
  optionalBattleKind?: EnemyKind;
  requiresSullivanJoined?: boolean;
}

export interface ActiveMerchantQuest {
  questId: string;
  progress: number;
}

export interface QuestJournalEntry {
  id: string;
  title: string;
  isStoryQuest: boolean;
  hudObjective: string;
  hudDone: boolean;
  completed: boolean;
  badgeText: string;
  badgeClass: '' | 'lead' | 'done';
  descHtml: string;
  extraCardClass?: string;
}

export interface SaveData {
  schemaVersion: number;
  stats: PlayerStats;
  companion?: CompanionStats;
  sullivan?: SullivanStats;
  quest: QuestProgress;
  trackedQuestId?: string;
  trackedQuestManual?: boolean;
  playerPos: { x: number; y: number };
  defeatedSpawnIds: string[];
  seenStoryBeats?: string[];
  collectedRelics?: string[];
  discoveredSites?: string[];
  gatheredNodeIds?: string[];
  ingredients?: IngredientInventory;
  monsterIngredients?: MonsterIngredientInventory;
  salvage?: SalvageInventory;
  battleGadgets?: BattleGadgetInventory;
  restorativePotions?: RestorativePotionInventory;
  weaponMods?: Record<string, WeaponModId>;
  tinkerRotationOffset?: number;
  activeMealBuff?: ActiveMealBuff | null;
  activeAlchemyBuff?: ActiveAlchemyBuff | null;
  weaponImbues?: Record<string, WeaponImbueId>;
  alchemyBrews?: number;
  alchemyXp?: number;
  hawkeAlchemyBrews?: number;
  hawkeAlchemyXp?: number;
  clearedArenaTiers?: string[];
  activeTarotPerk?: ActiveTarotPerk | null;
  silverRibbons?: number;
  mealsCooked?: number;
  battlesWon: number;
  campfireRests?: number;
  clearedDungeons?: string[];
  secretBossDefeated?: boolean;
  visitedLocations?: string[];
  acceptedBounties?: string[];
  slainBounties?: string[];
  claimedBounties?: string[];
  bountyProgress?: Record<string, number>;
  activeMerchantQuest?: ActiveMerchantQuest | null;
  ownedEquipment?: string[];
  equippedGear?: EquippedGearMap;
  horseRaceWins?: number;
  honeyedOatTreats?: number;
  acceptedBookQuests?: string[];
  foundBooks?: string[];
  returnedBooks?: string[];
  rareFishCaught?: string[];
  clearedMiniCrypts?: string[];
  graveyardWardedGraves?: string[];
  learnedHunterWards?: string[];
  silverLungeRank?: number;
  oakbreakerRank?: number;
  recoveredSpellbooks?: string[];
  resolve?: Record<PartyMemberId, number>;
  crimsonDuskActive?: boolean;
  crimsonDuskTimer?: number;
  crimsonDuskCutsceneSeen?: boolean;
  sullivanVeiledUnlocked?: boolean;
  sullivanStarlightUnlocked?: boolean;
  ambushFallbackTimer?: number;
  exploredMapCells?: number[] | string;
  exploredSouthRoadCells?: number[] | string;
  exploredSouthCoastCells?: number[] | string;
  brentMountId?: WildHorseId | null;
  pathMountId?: WildHorseId | null;
  brentMountPos?: { x: number; y: number } | null;
  pathMountPos?: { x: number; y: number } | null;
  partyMounts?: Record<PartyMemberId, TamedMountData | null>;
  stabledMounts?: Array<TamedMountData | null>;
  horseTamingCutsceneSeen?: boolean;
  mounted?: boolean;
  savedLocation?: SavedLocation | null;
  storyQuestTitle?: string;
  playTimeSeconds?: number;
  advancedJobs?: AdvancedJobsSaveState;
  activePartyBranch?: StoryPartyBranch;
  brentPartySnapshot?: SaveData | null;
  llewPartySnapshot?: SaveData | null;
  mStoryPartySnapshot?: SaveData | null;
  cellarPartingLevel?: number;
  rivalBrothers?: Record<RivalBrotherId, RivalBrotherProfile>;
  llewSkillRanks?: LlewSkillRankMap;
  mergedOrion?: CompanionStats | null;
  mergedHawke?: SullivanStats | null;
  mergedOrionGear?: { weapon: string | null; trinket: string | null; clockworkTrinket?: string | null } | null;
  mergedHawkeGear?: { weapon: string | null; trinket: string | null; clockworkTrinket?: string | null } | null;
  mergedOrionMount?: TamedMountData | null;
  mergedHawkeMount?: TamedMountData | null;
}

export type StoryPartyBranch = 'brent_path' | 'llew_brothers' | 'hearthguard_trio';

export type BrentAdvancedJobId = 'crimson_duelist' | 'ward_marshal';
export type PathAdvancedJobId = 'dawnbringer' | 'hearth_alchemist';
export type AdvancedJobId = BrentAdvancedJobId | PathAdvancedJobId;

export interface AdvancedJobRankStatBonus {
  maxHp: number;
  maxMp: number;
  maxSp: number;
  atk: number;
  def: number;
  healPower: number;
}

export interface AdvancedJobDefinition {
  id: AdvancedJobId;
  member: 'brent' | 'path';
  title: string;
  badgeColor: string;
  tagline: string;
  passiveName: string;
  passiveSummary: string;
  skillCommand: 'scarlet_tempest' | 'marshals_bastion' | 'radiant_aegis' | 'elixir_of_renewal';
  skillName: string;
  skillCostType: 'sp' | 'mp';
  skillCost: number;
  skillCategory: 'blade' | 'wards' | 'holy' | 'mend';
  skillSummary: string;
  skillDescription: string;
  perRankBonus: AdvancedJobRankStatBonus;
}

export interface AdvancedJobSlotProgress {
  rank: number;
  xp: number;
}

export interface AdvancedJobMemberState {
  trialCompleted: boolean;
  activeJob: AdvancedJobId | null;
  jobs: Partial<Record<AdvancedJobId, AdvancedJobSlotProgress>>;
}

export interface AdvancedJobsSaveState {
  brent: AdvancedJobMemberState;
  path: AdvancedJobMemberState;
}

export interface AdvancedJobProgressView {
  job: AdvancedJobDefinition;
  rank: number;
  maxRank: number;
  xp: number;
  nextRankXp: number | null;
  progressPct: number;
  totalBonuses: AdvancedJobRankStatBonus;
}

export type FacingDirection = 'left' | 'right' | 'up' | 'down';

export type LlewMansionRoomId =
  | 'hall'
  | 'drawing_room'
  | 'cellar_cells'
  | 'old_armory'
  | 'estate_grounds'
  | 'west_hallway'
  | 'ballroom'
  | 'plush_library'
  | 'dining_hall'
  | 'upper_foyer'
  | 'pemberton_bedroom'
  | 'orion_bedroom'
  | 'hawke_bedroom'
  | 'lady_llew_bedroom';

export type SanctuaryRoomId = 'vestibule' | 'cloister' | 'scriptorium' | 'conservatory' | 'rotunda';

export type PrototypeRealmId =
  | 'sagehollow_vault'
  | 'briarwood_hollow'
  | 'mossveil_catacomb'
  | 'tidal_shipwreck'
  | 'tidal_grotto'
  | 'tidal_beacon'
  | 'sunken_starwell'
  | 'gray_stronghold'
  | 'sunken_cloister'
  | 'sunken_cloister_part2';

export type PrototypeRealmRoomId =
  | 'cavern_entry'
  | 'cavern_corridor'
  | 'cavern_alcove'
  | 'cavern_gallery'
  | 'cavern_spring'
  | 'cavern_grotto'
  | 'cavern_vein'
  | 'cavern_mimic_den'
  | 'cavern_secret'
  | 'cavern_sanctum'
  | 'hollow_entry'
  | 'hollow_corridor'
  | 'hollow_labyrinth'
  | 'hollow_spring'
  | 'hollow_thicket'
  | 'hollow_secret'
  | 'hollow_sanctum'
  | 'ruin_entry'
  | 'ruin_corridor'
  | 'ruin_cloister'
  | 'ruin_spring'
  | 'ruin_vault'
  | 'ruin_secret'
  | 'ruin_sanctum'
  | 'wreck_entry'
  | 'wreck_corridor'
  | 'wreck_hold'
  | 'wreck_shoal'
  | 'wreck_promenade'
  | 'wreck_spring'
  | 'wreck_secret'
  | 'wreck_vault'
  | 'wreck_armory'
  | 'wreck_brig'
  | 'wreck_sanctum'
  | 'grotto_entry'
  | 'grotto_corridor'
  | 'grotto_arch'
  | 'grotto_chime_hall'
  | 'grotto_reef_vault'
  | 'grotto_pools'
  | 'grotto_spring'
  | 'grotto_nautilus_basin'
  | 'grotto_secret'
  | 'grotto_sanctum'
  | 'beacon_entry'
  | 'beacon_corridor'
  | 'beacon_armory'
  | 'beacon_gallery'
  | 'beacon_spring'
  | 'beacon_secret'
  | 'beacon_sanctum'
  | 'starwell_entry'
  | 'starwell_west_alcove'
  | 'starwell_east_alcove'
  | 'starwell_west_corridor'
  | 'starwell_central_corridor'
  | 'starwell_east_corridor'
  | 'starwell_spring'
  | 'starwell_west_hub'
  | 'starwell_rotunda'
  | 'starwell_east_hub'
  | 'starwell_east_vault'
  | 'starwell_nw_archive'
  | 'starwell_sanctum'
  | 'starwell_ne_observatory'
  | 'stronghold_vestibule'
  | 'stronghold_archive'
  | 'stronghold_cloister'
  | 'stronghold_gallery'
  | 'stronghold_overlook'
  | 'stronghold_lady_llew_quarters'
  | 'stronghold_grand_hallway'
  | 'stronghold_armory'
  | 'cloister_south_entry'
  | 'cloister_colonnade'
  | 'cloister_west_walk'
  | 'cloister_east_walk'
  | 'cloister_scriptorium'
  | 'cloister_west_reliquary'
  | 'cloister_east_choir'
  | 'cloister_lantern_gallery'
  | 'cloister_atrium'
  | 'cloister_west_nave'
  | 'cloister_east_nave'
  | 'cloister_central_chamber'
  | 'cloister2_stronghold_descent'
  | 'cloister2_west_bastion'
  | 'cloister2_east_scriptorium'
  | 'cloister2_west_cloister_walk'
  | 'cloister2_northern_gallery'
  | 'cloister2_east_cloister_walk'
  | 'cloister2_west_reliquary'
  | 'cloister2_east_sanctuary'
  | 'cloister2_west_nave'
  | 'cloister2_vigil_atrium'
  | 'cloister2_east_nave'
  | 'cloister2_echo_vestibule';

export interface SavedLocation {
  scene:
    | 'OverworldScene'
    | 'InteriorScene'
    | 'ManorScene'
    | 'LlewMansionScene'
    | 'BranwenHomeScene'
    | 'SouthernRoadScene'
    | 'SouthernCoastScene'
    | 'MemorySanctuaryScene'
    | 'PrototypeRealmScene'
    | 'DungeonScene';
  x: number;
  y: number;
  facing?: FacingDirection;
  companionPos?: { x: number; y: number } | null;
  sullivanPos?: { x: number; y: number } | null;
  interiorId?: 'inn' | 'library' | 'stable' | 'abandoned_farmhouse' | 'salted_anchor';
  roomId?: ManorRoomId;
  mansionRoomId?: LlewMansionRoomId;
  homeRoomId?: BranwenHomeRoomId;
  sanctuaryRoomId?: SanctuaryRoomId;
  prototypeRealmId?: PrototypeRealmId;
  prototypeRoomId?: PrototypeRealmRoomId;
  returnPos?: { x: number; y: number };
  dungeonId?: DungeonId;
  floorIndex?: number;
}

export type HunterWardId = 'ward_aegis' | 'ward_solaris' | 'ward_briar_aegis' | 'ward_thorns' | 'ward_banish';

export interface HunterWardArtDefinition {
  id: HunterWardId;
  name: string;
  shortName: string;
  mpCost: number;
  minLevel: number;
  coinCost: number;
  summary: string;
  description: string;
}

export interface SilverLungeUpgradeDefinition {
  rank: number;
  title: string;
  shortTitle: string;
  minLevel: number;
  coinCost: number;
  spCost: number;
  atkMult: number;
  defPiercePct: number;
  critChance: number;
  summary: string;
  description: string;
}

export interface OakbreakerUpgradeDefinition {
  rank: number;
  title: string;
  shortTitle: string;
  minLevel: number;
  coinCost: number;
  spCost: number;
  atkMult: number;
  protectAtkMult: number;
  defPiercePct: number;
  critChance: number;
  levelScalePerLv: number;
  summary: string;
  description: string;
}

export type LlewSkillId =
  | 'llew_pem_melee'
  | 'llew_pem_morale'
  | 'llew_pem_banner'
  | 'llew_orion_melee'
  | 'llew_orion_second_wind'
  | 'llew_hawke_melee'
  | 'llew_hawke_grit';

export type LlewSkillRankMap = Record<LlewSkillId, number>;

export interface LlewSkillTierDefinition {
  skillId: LlewSkillId;
  brother: RivalBrotherId;
  kind: 'melee' | 'morale_single' | 'morale_party' | 'sp_party' | 'grit';
  rank: number;
  title: string;
  shortTitle: string;
  minLevel: number;
  coinCost: number;
  costType: 'sp' | 'wp';
  costAmount: number;
  atkMult?: number;
  defPiercePct?: number;
  critChance?: number;
  hpRestore?: number;
  wpRestore?: number;
  spRestore?: number;
  evadeBonusPct?: number;
  dmgReducePct?: number;
  reflectPct?: number;
  durationTurns?: number;
  summary: string;
  description: string;
}

export type PathHolySpellId = 'holy_smite' | 'holy_ray' | 'holy_judgment' | 'astral_cataclysm';

export interface PathHolySpellDefinition {
  id: PathHolySpellId;
  name: string;
  mpCost: number;
  unlockLevel: number;
  unlockSpellbookId?: string;
  nonHoly?: boolean;
  summary: string;
  description: string;
}

export interface SpellbookDefinition {
  id: string;
  title: string;
  cryptId: string;
  blessingSummary: string;
  excerpt: string;
  maxMpBonus: number;
  defBonus?: number;
  pathHealBonus?: number;
}

export interface MiniCryptDefinition {
  id: string;
  name: string;
  x: number;
  y: number;
  bossKind: EnemyKind;
  bossSpawnId: string;
  rewardItemId: string;
  relicItemId: string;
  spellbookId: string;
  coinReward: number;
  xpReward: number;
  loreIntro: string;
}

export interface EnemyTemplate {
  kind: EnemyKind;
  name: string;
  subtitle: string;
  maxHp: number;
  atk: number;
  def: number;
  xpReward: number;
  coinReward: number;
  attackName: string;
  specialName: string;
  spriteKey: string;
  isBoss?: boolean;
  isHumanRival?: boolean;
}

export interface OverworldEnemySpawn {
  id: string;
  kind: EnemyKind;
  x: number;
  y: number;
  patrolRadius: number;
  patrolSpeed: number;
}

export interface OverworldCampfire {
  id: string;
  name: string;
  x: number;
  y: number;
}

export interface OverworldRelic {
  id: string;
  name: string;
  region: string;
  x: number;
  y: number;
  textureKey: string;
  summary: string;
  discoveryText: string;
  pathComment: string;
  sullivanComment: string;
  defBonus?: number;
  atkBonus?: number;
  maxMpBonus?: number;
  coinBonus?: number;
  potionBonus?: number;
}

export interface DialogueAction {
  label: string;
  primary?: boolean;
  category?: string;
  onClick: () => void;
}

export interface DialoguePayload {
  speaker: string;
  body: string;
  portrait?: PortraitId;
  speakerTone?: 'brent' | 'path' | 'neutral' | 'sullivan' | 'llew' | 'morwen';
  sceneArt?: string;
  suppressGreeting?: boolean;
  shopLayout?: boolean;
  noAutoSplit?: boolean;
  largeShout?: boolean;
  position?: 'top' | 'bottom';
  pageOverrides?: Record<
    number,
    {
      speaker?: string;
      portrait?: PortraitId;
      speakerTone?: 'brent' | 'path' | 'neutral' | 'sullivan' | 'llew' | 'morwen';
    }
  >;
  actions: DialogueAction[];
}

export interface CutscenePanel {
  image: string;
  chapter: string;
  speaker: string;
  text: string;
  portrait?: PortraitId;
}

export interface BanterChoice {
  label: string;
  brentLine: string;
  pathReply: string;
  replySpeaker?: string;
  replyPortrait?: PortraitId;
  replyTone?: 'brent' | 'path' | 'neutral' | 'sullivan' | 'llew' | 'morwen';
  bonusHp?: number;
  bonusMp?: number;
  triggerBattleKind?: EnemyKind;
}

export interface StoryBeat {
  id: string;
  title: string;
  openingSpeaker: 'path' | 'brent' | 'sullivan' | 'llew' | 'morwen' | 'nick';
  openingPortrait: PortraitId;
  openingText: string;
  cutsceneImage?: string;
  useSullivanBgm?: boolean;
  choices: BanterChoice[];
}

export type BattleCommand =
  | 'strike'
  | 'ward'
  | 'ward_aegis'
  | 'ward_solaris'
  | 'ward_briar_aegis'
  | 'ward_thorns'
  | 'ward_banish'
  | 'lunge'
  | 'revive_tonic'
  | 'heal'
  | 'use_greater_mending_elixir'
  | 'use_astral_clarity_tonic'
  | 'use_vanguard_vigor_draught'
  | 'use_grand_revival_elixir'
  | 'use_sovereign_panacea_vial'
  | 'defend'
  | 'flee'
  | 'staff'
  | 'oakbreaker'
  | 'mend'
  | 'soothe'
  | 'holy_smite'
  | 'holy_ray'
  | 'holy_judgment'
  | 'astral_cataclysm'
  | 'memory_drain'
  | 'echo_veil'
  | 'echo_share'
  | 'vigor_share'
  | 'resonance'
  | 'spectral_resonance'
  | 'astral_sundering'
  | 'unveil'
  | 'resolve_surge'
  | 'gadget_flash_bomb'
  | 'gadget_mend_capsule'
  | 'gadget_arc_snare'
  | 'gadget_smoke_canister'
  | 'scarlet_tempest'
  | 'marshals_bastion'
  | 'radiant_aegis'
  | 'elixir_of_renewal'
  | 'chain_pem_orion'
  | 'chain_orion_pem'
  | 'chain_pem_hawke'
  | 'chain_hawke_pem'
  | 'chain_orion_hawke'
  | 'chain_triple_llew'
  | 'llew_pem_basic'
  | 'llew_pem_melee'
  | 'llew_pem_morale'
  | 'llew_pem_banner'
  | 'llew_orion_basic'
  | 'llew_orion_melee'
  | 'llew_orion_second_wind'
  | 'llew_hawke_basic'
  | 'llew_hawke_melee'
  | 'llew_hawke_grit'
  | 'llew_chain_contribute'
  | 'llew_chain_execute'
  | 'merged_chain_contribute'
  | 'merged_chain_execute'
  | 'veiled_transform_toggle'
  | 'lady_llew_basic'
  | 'lady_llew_volley'
  | 'lady_llew_poise';

export type BattleTurn = 'brent' | 'path' | 'sullivan' | 'orion' | 'hawke' | 'pemberton' | 'enemy' | 'busy' | 'victory' | 'defeat';

export type ActiveWardKind =
  | 'base'
  | 'aegis'
  | 'solaris'
  | 'briar_aegis'
  | 'thorns'
  | 'banish'
  | 'crimson_flurry'
  | 'bastion'
  | 'clockwork_auto_ward'
  | 'clockwork_smoke';

export interface BattleEnemySnapshot {
  index: number;
  name: string;
  shortLabel: string;
  level: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  drainedTurns: number;
  bleedTurns: number;
  acting: boolean;
  selected: boolean;
}

export type BossWindUpDelivery = 'armor_piercing' | 'shockwave';
export type HeroDotKind = 'bleed' | 'blight' | 'frostbite' | 'burn';
export type BossWindUpDebuffKind = 'none' | 'stagger' | HeroDotKind;

export interface BossWindUpProfile {
  /** 'armor_piercing' (single-target ~35-45% max HP bypassing most DEF) or 'shockwave' (party-wide AoE cleave) */
  delivery: BossWindUpDelivery;
  /** Optional secondary debuff on unblocked hits (never stacked with both armor-piercing and shockwave) */
  debuff: BossWindUpDebuffKind;
  /** Turns for limited-turn HP DoT (2-3t) or 1 for Stagger */
  debuffTurns?: number;
  /** Optional custom move title (defaults to enemyTemplate.specialName) */
  moveName?: string;
  /** Flavor wind-up verb/phrase */
  windUpVerb?: string;
  /** Visual accent color hex */
  vfxColor?: number;
}

export interface BattleWindUpAlert {
  active: boolean;
  bossName: string;
  moveName: string;
  delivery: BossWindUpDelivery;
  debuff: BossWindUpDebuffKind;
  debuffTurns?: number;
  desperation: boolean;
  tip: string;
  /** Monotonic counter incremented each time a new wind-up begins so UI can trigger entrance/read timer */
  seq: number;
}

export interface BattleSnapshot {
  turn: BattleTurn;
  enemyName: string;
  enemySubtitle: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyIntent: string;
  enemyDrainedTurns: number;
  enemies?: BattleEnemySnapshot[];
  selectedEnemyIndex?: number;
  actingEnemyIndex?: number | null;
  wardTurns: number;
  wardType: ActiveWardKind;
  calmTurns: number;
  echoVeilTurns: number;
  gritTurns?: number;
  gritRank?: number;
  brotherhoodChainContributors?: Array<'brent' | 'path' | 'sullivan'>;
  mergedStoryBattle?: boolean;
  finalBattleSixParty?: boolean;
  finalPemberton?: CompanionStats;
  finalPembertonTransformed?: boolean;
  finalPembertonResolve?: number;
  hearthguardBattle?: boolean;
  veiledTransformActive?: { sullivan: boolean; pemberton: boolean };
  veiledTransformAvailable?: { sullivan: boolean; pemberton: boolean };
  mergedOrion?: CompanionStats;
  mergedHawke?: SullivanStats;
  mergedResolve?: { orion: number; hawke: number };
  mergedChainContributors?: Array<'orion' | 'hawke' | 'pemberton'>;
  nickFuryBuffTurns?: number;
  nickWellspringTurns?: number;
  brentHasteTurns?: number;
  pathHasteTurns?: number;
  activeClockworkBuffs?: Array<{ label: string; tag: string; cls: string }>;
  activeDebuffs?: Array<{ label: string; tag: string; cls: string }>;
  defendingHeroes?: Array<'brent' | 'path' | 'sullivan' | 'orion' | 'hawke'>;
  bossWindUp?: BattleWindUpAlert | null;
  wispRegenBanner?: {
    active: boolean;
    header?: string;
    title: string;
    subtitle: string;
    seq: number;
  } | null;
  bossChatter?: {
    active: boolean;
    portrait: PortraitId;
    speaker: string;
    text: string;
    seq: number;
  } | null;
  bossStaggeredTurns?: number;
  starwellBreach?: {
    active: boolean;
    wave: 1 | 2 | 3;
    turn: number;
    sealProgress: number;
    veilOverflow: number;
    anchorHp: number;
    anchorMaxHp: number;
    anchorStatus: 'Steady' | 'Strained' | 'Fraying Loom' | 'Rift Collapse';
    sealCountdown?: number | null;
  } | null;
  logText: string;
  damageText?: string;
  stats: PlayerStats;
  companion: CompanionStats;
  sullivan: SullivanStats;
  sullivanInBattle: boolean;
  sullivanVeiled: boolean;
  sullivanCanUnveil: boolean;
  hideSullivanUnveil?: boolean;
  sullivanUsedMemoryDrain: boolean;
  activeMealBuff: ActiveMealBuff | null;
  activeAlchemyBuff: ActiveAlchemyBuff | null;
  activeTarotPerk: ActiveTarotPerk | null;
  learnedHunterWards: string[];
  silverLungeRank: number;
  oakbreakerRank?: number;
  llewSkillRanks?: LlewSkillRankMap;
  recoveredSpellbooks: string[];
  resolve: Record<PartyMemberId, number>;
  brentActiveJob?: BrentAdvancedJobId | null;
  brentMasteryRank?: number;
  pathActiveJob?: PathAdvancedJobId | null;
  pathMasteryRank?: number;
  customParty?: {
    turnLabel: string;
    enemyHpDisplay?: string;
    slots: [
      { name: string; portraitSrc: string },
      { name: string; portraitSrc: string },
      { name: string; portraitSrc: string },
    ];
    hideUtilityButtons?: boolean;
  };
  customCommands?: Array<{
    id: string;
    title: string;
    sub: string;
    cls?: string;
    disabled?: boolean;
  }>;
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    score: number;
    lives: number;
    player: {
      x: number;
      y: number;
      hp: number;
      maxHp: number;
      mp: number;
      maxMp: number;
      level: number;
      xp: number;
      coin: number;
      monsterCoins: number;
      wardTurns: number;
    };
    companion: {
      name: string;
      hp: number;
      maxHp: number;
      mp: number;
      maxMp: number;
      level: number;
      xp: number;
      nextXp: number;
      calmTurns: number;
    };
    sullivan: {
      joined: boolean;
      name: string;
      hp: number;
      maxHp: number;
      mp: number;
      maxMp: number;
      level: number;
      echoVeilTurns: number;
      enemyDrainedTurns: number;
      veiled: boolean;
      veiledUnlocked: boolean;
    };
    resolve: Record<PartyMemberId, number>;
    learnedHunterWards: string[];
    recoveredSpellbooks: string[];
    collectedRelics: string[];
    discoveredSites: string[];
    clearedDungeons: string[];
    secretBossDefeated: boolean;
    ingredients: IngredientInventory;
    activeMealBuff: ActiveMealBuff | null;
    activeTarotPerk: ActiveTarotPerk | null;
    quest: QuestProgress;
    crimsonDusk: {
      active: boolean;
      timerSeconds: number;
      remainingSeconds: number;
      cutsceneSeen: boolean;
    };
    ambushFallback?: {
      eligible: boolean;
      timerSeconds: number;
      remainingSeconds: number;
      deferredByCrimsonDusk: boolean;
    };
    activeScene: string;
    playTimeSeconds?: number;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startBattle?(kind?: EnemyKind): void;
  openBanter?(beatId?: string): void;
  openQuestLog?(): void;
  openPartyMenu?(member?: PartyMemberId): void;
  makeCampfire?(): void;
  recruitSullivan?(): void;
  teleportToMorwen?(): void;
  setSullivanHp?(hp: number): void;
  setResolve?(member: PartyMemberId, value: number): void;
  enterDungeon?(id?: DungeonId, floor?: number): void;
  teleportToSecretBoss?(): void;
  triggerCrimsonDusk?(): void;
  endCrimsonDusk?(): void;
  advanceCrimsonDuskTimer?(seconds: number): void;
  teleportToBriarhollow?(): void;
  teleportToHauntedManor?(): void;
  enterManor?(room?: ManorRoomId): void;
  enterLlewMansion?(room?: LlewMansionRoomId): void;
  enterBranwenHome?(room?: BranwenHomeRoomId): void;
  enterSouthernRoad?(spawnPos?: { x: number; y: number }): void;
  enterSouthernCoast?(
    spawnPos?: { x: number; y: number },
    opts?: { facing?: FacingDirection; strongholdMeanwhileCutscene?: boolean; mStoryStartCutscene?: boolean }
  ): void;
  enterMemorySanctuary?(room?: SanctuaryRoomId): void;
  enterPrototypeRealm?(realmId?: PrototypeRealmId, roomId?: PrototypeRealmRoomId): void;
  startDreamBgTest?(): void;
  startReunionTest?(): void;
  startFinalBattleSaveSpot?(): void;
  startFinalBattlePostBattle4?(): void;
  startRedStoryStarwellCoastTest?(): void;
  startRedStoryBreachAftermathTest?(): void;
  startFinStory1Test?(): void;
  startFinStory5Test?(): void;
  startFinStory6Test?(): void;
  startHorseRace?(): void;
  enterInn?(): void;
  enterStable?(): void;
  enterLibrary?(): void;
  interactInterior?(id: string): boolean;
  openTarotModal?(): void;
  openCurioShop?(): void;
  openAlchemyWorkbench?(): void;
  openTinkerWorkbench?(): void;
  openBountyBoard?(tab?: 'standard' | 'special'): void;
  openTrainingArena?(): void;
  openDiceMiniGame?(): void;
  getCurrentBgmTrack?(): string;
  addMonsterCoins?(amount: number): void;
  setWeaponImbue?(member: PartyMemberId, imbueId: WeaponImbueId): void;
  teleport?(x: number, y: number): void;
}

export type ManorRoomId = 'foyer' | 'parlor' | 'study' | 'hallway' | 'sullivan_room' | 'cellar';

export interface DungeonFloorMapData {
  dungeonId: DungeonId;
  dungeonName: string;
  floorIndex: number;
  totalFloors: number;
  floorW: number;
  floorH: number;
  marginX: number;
  marginTop: number;
  marginBottom: number;
  walls: Array<{ x: number; y: number; w: number; h: number }>;
  playerX: number;
  playerY: number;
  upStairs: { x: number; y: number; label: string };
  downStairs: { x: number; y: number; label: string } | null;
  chests: Array<{ id: string; x: number; y: number }>;
  bossPos: { x: number; y: number } | null;
  bossDefeated: () => boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        clear(): Promise<void>;
        keys(): Promise<string[]>;
        onAutoSave(
          callback: (reason: string) => Record<string, unknown> | unknown | void,
          options?: { intervalMs?: number; key?: string }
        ): () => void;
      };
      gamepad?: {
        setControls(controls: unknown): void;
      };
    };
  }
}
