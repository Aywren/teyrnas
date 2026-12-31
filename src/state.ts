import {
  ADVANCED_JOBS,
  ADVANCED_JOB_MAX_RANK,
  ALCHEMY_MASTERY_RANKS,
  ALCHEMY_POTION_RECIPES,
  ARENA_CHALLENGES,
  BATTLE_GADGETS,
  BRIARHOLLOW_BOUNTIES,
  CAMPFIRE_RECIPES,
  CLOCKWORK_TRINKET_RECIPES,
  CRIMSON_DUSK_DURATION_SECONDS,
  CURIO_SHOP_ITEMS,
  DEFAULT_EQUIPPED_GEAR,
  DEFAULT_LLEW_SKILL_RANKS,
  ENEMY_TEMPLATES,
  EQUIPMENT_ITEMS,
  HUNTER_WARD_ARTS,
  LLEW_PARTY_SKILL_UNLOCKS,
  LLEW_SKILL_ORDER,
  LLEW_SKILL_UPGRADES,
  MASTERY_RANK_XP_REQUIREMENTS,
  OAKBREAKER_UPGRADES,
  SILVER_LUNGE_UPGRADES,
  INITIAL_PATH_STATS,
  INITIAL_QUEST,
  INITIAL_STATS,
  INITIAL_SULLIVAN_STATS,
  LOST_BOOKS,
  EASTERN_GATE_X,
  MERCHANT_QUEST_POOL,
  MONSTER_INGREDIENTS,
  OVERWORLD_FORAGE_NODES,
  MINI_CRYPT_SPELLBOOKS,
  MOORLAND_MINI_CRYPTS,
  PATH_CORE_SKILL_UNLOCKS,
  PATH_HOLY_SPELLS,
  RESTORATIVE_POTIONS,
  SALVAGE_MATERIALS,
  START_POS,
  STARTER_EQUIPMENT_IDS,
  STARTING_ZONE_BOUNDS,
  TAROT_CARDS,
  WEAPON_IMBUEMENTS,
  WEAPON_MODS,
  SOUTH_WORLD_HEIGHT,
  SOUTH_WORLD_MIN_X,
  SOUTH_WORLD_SPAN_X,
  COAST_WORLD_HEIGHT,
  COAST_WORLD_MIN_X,
  COAST_WORLD_SPAN_X,
  WORLD_HEIGHT,
  WORLD_MIN_Y,
  WORLD_SPAN_Y,
  WORLD_WIDTH,
  isInsideWorldBounds,
  rollMonsterIngredientDrops,
} from './data';

export const MAP_FOG_COLS = 80;
export const MAP_FOG_ROWS = 18;
export const DUNGEON_MAP_FOG_COLS = 36;
export const DUNGEON_MAP_FOG_ROWS = 26;
export const AMBUSH_FALLBACK_SECONDS = 120;
import { gameEvents, registerAutoSave, storageDelete, storageGet, storageSet } from './platform';
import type {
  ActiveAlchemyBuff,
  ActiveMealBuff,
  ActiveMerchantQuest,
  ActiveTarotPerk,
  AdvancedJobDefinition,
  AdvancedJobId,
  AdvancedJobMemberState,
  AdvancedJobProgressView,
  AdvancedJobRankStatBonus,
  AdvancedJobsSaveState,
  AlchemyMasteryPerks,
  AlchemyMasteryProgress,
  AlchemyMasteryRankDefinition,
  BattleGadgetId,
  BattleGadgetInventory,
  CampfireRecipe,
  ClockworkEffectId,
  CompanionStats,
  DungeonFloorMapData,
  SalvageId,
  SalvageInventory,
  WeaponModDefinition,
  WeaponModId,
  DungeonId,
  EnemyKind,
  EquipmentItemDefinition,
  EquipmentMemberId,
  EquippedGearMap,
  FacingDirection,
  GameScreen,
  HorseBondInfo,
  HorseBondTierId,
  HorseCoatId,
  HorsePersonalityId,
  HunterWardId,
  IngredientId,
  IngredientInventory,
  LlewSkillId,
  LlewSkillRankMap,
  LlewSkillTierDefinition,
  ManorRoomId,
  MonsterIngredientId,
  MonsterIngredientInventory,
  PartyMemberId,
  RestorativePotionId,
  RestorativePotionInventory,
  RivalBrotherId,
  RivalBrotherProfile,
  PathHolySpellId,
  PlayerStats,
  QuestProgress,
  SaveData,
  SavedLocation,
  StoryPartyBranch,
  SullivanStats,
  TamedMountData,
  TarotCardId,
  WeaponImbueDefinition,
  WeaponImbueId,
  WildHorseId,
} from './types';

function cloneDefaultRestorativePotions(): RestorativePotionInventory {
  return {
    greater_mending_elixir: 0,
    astral_clarity_tonic: 0,
    vanguard_vigor_draught: 0,
    grand_revival_elixir: 0,
    sovereign_panacea_vial: 0,
  };
}

function cloneDefaultMonsterIngredients(): MonsterIngredientInventory {
  return {
    grave_ash: 0,
    wisp_ichor: 0,
    fang_resin: 0,
    ember_shard: 0,
    starlight_essence: 0,
    silverfin_scale: 0,
    moonlit_river_pearl: 0,
    mire_reed_essence: 0,
    dewglass_trout: 0,
    abyssal_ink: 0,
    storm_scale: 0,
    luminescent_roe: 0,
  };
}

function cloneDefaultAdvancedJobs(): AdvancedJobsSaveState {
  return {
    brent: { trialCompleted: false, activeJob: null, jobs: {} },
    path: { trialCompleted: false, activeJob: null, jobs: {} },
  };
}

function sanitizeAdvancedJobMember(
  raw: unknown,
  member: 'brent' | 'path'
): AdvancedJobMemberState {
  const validIds: AdvancedJobId[] =
    member === 'brent' ? ['crimson_duelist', 'ward_marshal'] : ['dawnbringer', 'hearth_alchemist'];
  if (!raw || typeof raw !== 'object') {
    return { trialCompleted: false, activeJob: null, jobs: {} };
  }
  const r = raw as Partial<AdvancedJobMemberState>;
  const jobs: Partial<Record<AdvancedJobId, { rank: number; xp: number }>> = {};
  if (r.jobs && typeof r.jobs === 'object') {
    for (const id of validIds) {
      const slot = (r.jobs as Record<string, unknown>)[id];
      if (slot && typeof slot === 'object') {
        const s = slot as { rank?: unknown; xp?: unknown };
        const rank =
          typeof s.rank === 'number' && Number.isFinite(s.rank)
            ? Math.max(1, Math.min(ADVANCED_JOB_MAX_RANK, Math.floor(s.rank)))
            : 1;
        const xp =
          typeof s.xp === 'number' && Number.isFinite(s.xp) ? Math.max(0, Math.floor(s.xp)) : 0;
        jobs[id] = { rank, xp: rank >= ADVANCED_JOB_MAX_RANK ? 0 : xp };
      }
    }
  }
  const activeJob =
    typeof r.activeJob === 'string' && validIds.includes(r.activeJob as AdvancedJobId)
      ? (r.activeJob as AdvancedJobId)
      : null;
  if (activeJob && !jobs[activeJob]) {
    jobs[activeJob] = { rank: 1, xp: 0 };
  }
  return {
    trialCompleted: Boolean(r.trialCompleted || activeJob !== null),
    activeJob,
    jobs,
  };
}

export const STABLE_STALL_COUNT = 6;
export const STABLE_BOARD_FEE = 25;
export const STABLE_SWAP_FEE = 18;
export const STABLE_CARE_FEE = 22;
export const STABLE_FEED_ALL_FEE = 32;
export const PARTY_FEED_FEE = 18;
export const PARTY_GROOM_FEE = 10;
export const PARTY_GROOM_COOLDOWN_MS = 15000;

export interface HorseBondTierDefinition {
  level: number;
  tierId: HorseBondTierId;
  tierName: string;
  minPoints: number;
  speedBonusPct: number;
}

export const HORSE_BOND_TIERS: readonly HorseBondTierDefinition[] = [
  { level: 1, tierId: 'wary', tierName: 'Wary', minPoints: 0, speedBonusPct: 0 },
  { level: 2, tierId: 'familiar', tierName: 'Familiar', minPoints: 300, speedBonusPct: 3 },
  { level: 3, tierId: 'trusted', tierName: 'Trusted', minPoints: 780, speedBonusPct: 6 },
  { level: 4, tierId: 'devoted', tierName: 'Devoted', minPoints: 1500, speedBonusPct: 9 },
  { level: 5, tierId: 'soulbound', tierName: 'Soulbound', minPoints: 2600, speedBonusPct: 12 },
];

export const HORSE_BOND_MAX = HORSE_BOND_TIERS[HORSE_BOND_TIERS.length - 1].minPoints;

export function getHorseBondInfo(rawPoints: number | undefined): HorseBondInfo {
  const points = Math.max(0, Math.min(HORSE_BOND_MAX, Number.isFinite(rawPoints) ? (rawPoints as number) : 0));
  let tierIdx = 0;
  for (let i = HORSE_BOND_TIERS.length - 1; i >= 0; i--) {
    if (points >= HORSE_BOND_TIERS[i].minPoints) {
      tierIdx = i;
      break;
    }
  }
  const tier = HORSE_BOND_TIERS[tierIdx];
  const nextTier = HORSE_BOND_TIERS[tierIdx + 1] ?? null;
  const progressPct = nextTier
    ? Math.max(
        0,
        Math.min(100, Math.round(((points - tier.minPoints) / (nextTier.minPoints - tier.minPoints)) * 100))
      )
    : 100;
  return {
    level: tier.level,
    tierId: tier.tierId,
    tierName: tier.tierName,
    points: Math.floor(points),
    tierMin: tier.minPoints,
    nextThreshold: nextTier ? nextTier.minPoints : null,
    progressPct,
    speedBonusPct: tier.speedBonusPct,
  };
}

export function getMountBondInfo(mount: TamedMountData | null | undefined, rider: PartyMemberId): HorseBondInfo {
  const pts =
    mount?.coat === 'barley' && rider === 'sullivan'
      ? HORSE_BOND_MAX
      : (mount?.bondByRider?.[rider] ?? 0);
  return getHorseBondInfo(pts);
}

const VALID_HORSE_COATS: ReadonlySet<string> = new Set(['chestnut', 'dapple', 'black', 'palomino', 'barley']);
const VALID_HORSE_PERSONALITIES: ReadonlySet<string> = new Set(['spirited', 'gentle', 'cautious', 'playful']);

const LEGACY_HORSE_MIGRATION: Record<WildHorseId, Omit<TamedMountData, 'pos'>> = {
  ember: {
    uid: 'legacy_ember',
    name: 'Ember',
    coat: 'chestnut',
    coatLabel: 'Copper-Chestnut Mare',
    personalityId: 'spirited',
    personality: 'Spirited & Proud',
    bio: 'A fiery copper-chestnut mare with a white blaze and windswept auburn mane. She respects steady confidence and bold gentleness.',
  },
  mistral: {
    uid: 'legacy_mistral',
    name: 'Mistral',
    coat: 'dapple',
    coatLabel: 'Silver Dapple-Grey Stallion',
    personalityId: 'gentle',
    personality: 'Gentle & Curious',
    bio: 'A soft-eyed silver dapple stallion with a pale mane like moorland fog. He adores quiet humming, fragrant herbs, and soft touches.',
  },
  sable: {
    uid: 'legacy_sable',
    name: 'Sable',
    coat: 'black',
    coatLabel: 'Midnight-Black Stallion',
    personalityId: 'cautious',
    personality: 'Cautious & Watchful',
    bio: 'A sleek midnight-black stallion with a white star on his brow. Wary at first, he rewards calm patience with unshakeable loyalty.',
  },
  clover: {
    uid: 'legacy_clover',
    name: 'Clover',
    coat: 'palomino',
    coatLabel: 'Golden Palomino Mare',
    personalityId: 'playful',
    personality: 'Playful & Affectionate',
    bio: 'A sunlit golden palomino mare with a creamy flaxen mane and white socks. Cheerful and mischievous, she loves treats and playful attention.',
  },
};

function sanitizeBondByRider(raw: unknown): Partial<Record<PartyMemberId, number>> {
  const out: Partial<Record<PartyMemberId, number>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Record<string, unknown>;
  for (const m of ['brent', 'path', 'sullivan'] as PartyMemberId[]) {
    const val = r[m];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      out[m] = Math.max(0, Math.min(HORSE_BOND_MAX, Math.round(val * 10) / 10));
    }
  }
  return out;
}

function cloneMountData(mount: TamedMountData | null | undefined): TamedMountData | null {
  if (!mount) return null;
  return {
    ...mount,
    pos: mount.pos ? { x: mount.pos.x, y: mount.pos.y } : null,
    bondByRider: sanitizeBondByRider(mount.bondByRider),
  };
}

function sanitizeTamedMount(raw: unknown): TamedMountData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<TamedMountData>;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  const coat: HorseCoatId =
    r.uid === 'mount_llew_sovereign'
      ? 'sovereign'
      : r.uid === 'mount_llew_ironwood'
        ? 'ironwood'
        : r.uid === 'mount_llew_cinder'
          ? 'cinder'
          : typeof r.coat === 'string' && VALID_HORSE_COATS.has(r.coat)
            ? (r.coat as HorseCoatId)
            : 'chestnut';
  const personalityId: HorsePersonalityId =
    typeof r.personalityId === 'string' && VALID_HORSE_PERSONALITIES.has(r.personalityId)
      ? (r.personalityId as HorsePersonalityId)
      : 'gentle';
  const pos =
    r.pos && Number.isFinite(r.pos.x) && Number.isFinite(r.pos.y) ? { x: r.pos.x, y: r.pos.y } : null;
  const lockedToMember: PartyMemberId | undefined =
    r.lockedToMember === 'brent' || r.lockedToMember === 'path' || r.lockedToMember === 'sullivan'
      ? r.lockedToMember
      : coat === 'barley' || r.uid === 'mount_barley_nick'
        ? 'sullivan'
        : r.uid === 'mount_llew_sovereign'
          ? 'brent'
          : r.uid === 'mount_llew_ironwood'
            ? 'path'
            : r.uid === 'mount_llew_cinder'
              ? 'sullivan'
              : undefined;
  return {
    uid: typeof r.uid === 'string' && r.uid ? r.uid : `mount_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: r.name.trim(),
    coat,
    coatLabel: typeof r.coatLabel === 'string' && r.coatLabel ? r.coatLabel : 'Moorland Horse',
    personalityId,
    personality: typeof r.personality === 'string' && r.personality ? r.personality : 'Gentle & Curious',
    bio: typeof r.bio === 'string' && r.bio ? r.bio : `${r.name.trim()} is a loyal moorland steed.`,
    pos,
    bondByRider: sanitizeBondByRider(r.bondByRider),
    ...(lockedToMember ? { lockedToMember } : {}),
  };
}

/**
 * Permanent, mid-bond (~50% = 1300 / 2600, Tier 3 "Trusted") locked steeds for the Llew brothers in L Story.
 */
function createLlewBondedMounts(): Record<PartyMemberId, TamedMountData | null> {
  const midBond = Math.round(HORSE_BOND_MAX * 0.5);
  return {
    brent: {
      uid: 'mount_llew_sovereign',
      name: 'Sovereign',
      coat: 'sovereign',
      coatLabel: 'Silver-Dapple Noble Steed',
      personalityId: 'spirited',
      personality: 'Proud & Sleek',
      bio: "Pemberton's tall, sleek silver-dapple noble steed—outfitted in crimson-and-silver House Llew tack and answering only to Pemberton's hand.",
      pos: null,
      bondByRider: { brent: midBond },
      lockedToMember: 'brent',
    },
    path: {
      uid: 'mount_llew_ironwood',
      name: 'Ironwood',
      coat: 'ironwood',
      coatLabel: 'Stocky Draft Warhorse',
      personalityId: 'gentle',
      personality: 'Sturdy & Steadfast',
      bio: "Orion's stocky, broad-chested chestnut-bay draft warhorse with big feathered hooves and heavy leather war tack—solid as seasoned timber on any road.",
      pos: null,
      bondByRider: { path: midBond },
      lockedToMember: 'path',
    },
    sullivan: {
      uid: 'mount_llew_cinder',
      name: 'Cinder',
      coat: 'cinder',
      coatLabel: 'Smoky-Black Courser',
      personalityId: 'playful',
      personality: 'Nimble & Quick-Footed',
      bio: "Hawke's nimble smoky-black courser in fitted dark leather tack—light on its hooves and quick to match Hawke's sharp turns.",
      pos: null,
      bondByRider: { sullivan: midBond },
      lockedToMember: 'sullivan',
    },
  };
}

function migrateLegacyMount(id: WildHorseId | null | undefined, pos: { x: number; y: number } | null | undefined): TamedMountData | null {
  if (!id || !(id in LEGACY_HORSE_MIGRATION)) return null;
  const base = LEGACY_HORSE_MIGRATION[id];
  return {
    ...base,
    pos: pos && Number.isFinite(pos.x) && Number.isFinite(pos.y) ? { x: pos.x, y: pos.y } : null,
    bondByRider: {},
  };
}

const VALID_SAVE_SCENES: ReadonlySet<SavedLocation['scene']> = new Set([
  'OverworldScene',
  'InteriorScene',
  'ManorScene',
  'LlewMansionScene',
  'BranwenHomeScene',
  'SouthernRoadScene',
  'SouthernCoastScene',
  'MemorySanctuaryScene',
  'PrototypeRealmScene',
  'DungeonScene',
]);
const VALID_SANCTUARY_ROOMS: ReadonlySet<import('./types').SanctuaryRoomId> = new Set([
  'vestibule',
  'cloister',
  'scriptorium',
  'conservatory',
  'rotunda',
]);
const VALID_PROTOTYPE_REALMS: ReadonlySet<import('./types').PrototypeRealmId> = new Set([
  'sagehollow_vault',
  'briarwood_hollow',
  'mossveil_catacomb',
  'tidal_shipwreck',
  'tidal_grotto',
  'tidal_beacon',
  'sunken_starwell',
  'gray_stronghold',
  'sunken_cloister',
  'sunken_cloister_part2',
]);
const VALID_PROTOTYPE_ROOMS: ReadonlySet<import('./types').PrototypeRealmRoomId> = new Set([
  'cavern_entry',
  'cavern_corridor',
  'cavern_alcove',
  'cavern_gallery',
  'cavern_spring',
  'cavern_grotto',
  'cavern_vein',
  'cavern_mimic_den',
  'cavern_secret',
  'cavern_sanctum',
  'hollow_entry',
  'hollow_corridor',
  'hollow_labyrinth',
  'hollow_spring',
  'hollow_thicket',
  'hollow_secret',
  'hollow_sanctum',
  'ruin_entry',
  'ruin_corridor',
  'ruin_cloister',
  'ruin_spring',
  'ruin_vault',
  'ruin_secret',
  'ruin_sanctum',
  'wreck_entry',
  'wreck_corridor',
  'wreck_hold',
  'wreck_shoal',
  'wreck_promenade',
  'wreck_spring',
  'wreck_secret',
  'wreck_vault',
  'wreck_armory',
  'wreck_brig',
  'wreck_sanctum',
  'grotto_entry',
  'grotto_corridor',
  'grotto_arch',
  'grotto_chime_hall',
  'grotto_reef_vault',
  'grotto_pools',
  'grotto_spring',
  'grotto_nautilus_basin',
  'grotto_secret',
  'grotto_sanctum',
  'beacon_entry',
  'beacon_corridor',
  'beacon_armory',
  'beacon_gallery',
  'beacon_spring',
  'beacon_secret',
  'beacon_sanctum',
  'starwell_entry',
  'starwell_west_alcove',
  'starwell_east_alcove',
  'starwell_west_corridor',
  'starwell_central_corridor',
  'starwell_east_corridor',
  'starwell_spring',
  'starwell_west_hub',
  'starwell_rotunda',
  'starwell_east_hub',
  'starwell_east_vault',
  'starwell_nw_archive',
  'starwell_sanctum',
  'starwell_ne_observatory',
  'stronghold_vestibule',
  'stronghold_archive',
  'stronghold_cloister',
  'stronghold_gallery',
  'stronghold_overlook',
  'stronghold_lady_llew_quarters',
  'stronghold_grand_hallway',
  'stronghold_armory',
  'cloister_south_entry',
  'cloister_colonnade',
  'cloister_west_walk',
  'cloister_east_walk',
  'cloister_scriptorium',
  'cloister_west_reliquary',
  'cloister_east_choir',
  'cloister_lantern_gallery',
  'cloister_atrium',
  'cloister_west_nave',
  'cloister_east_nave',
  'cloister_central_chamber',
  'cloister2_west_bastion',
  'cloister2_stronghold_descent',
  'cloister2_east_scriptorium',
  'cloister2_west_reliquary',
  'cloister2_west_cloister_walk',
  'cloister2_northern_gallery',
  'cloister2_east_cloister_walk',
  'cloister2_east_sanctuary',
  'cloister2_west_nave',
  'cloister2_vigil_atrium',
  'cloister2_east_nave',
  'cloister2_echo_vestibule',
]);
const VALID_FACINGS: ReadonlySet<FacingDirection> = new Set(['left', 'right', 'up', 'down']);
const VALID_INTERIOR_IDS: ReadonlySet<'inn' | 'library' | 'stable' | 'abandoned_farmhouse' | 'salted_anchor'> = new Set([
  'inn',
  'library',
  'stable',
  'abandoned_farmhouse',
  'salted_anchor',
]);
const VALID_MANOR_ROOMS: ReadonlySet<ManorRoomId> = new Set([
  'foyer',
  'parlor',
  'study',
  'hallway',
  'sullivan_room',
  'cellar',
]);
const VALID_LLEW_MANSION_ROOMS: ReadonlySet<import('./types').LlewMansionRoomId> = new Set([
  'hall',
  'drawing_room',
  'cellar_cells',
  'old_armory',
  'estate_grounds',
  'west_hallway',
  'ballroom',
  'plush_library',
  'dining_hall',
  'upper_foyer',
  'pemberton_bedroom',
  'orion_bedroom',
  'hawke_bedroom',
  'lady_llew_bedroom',
]);
const VALID_BRANWEN_HOME_ROOMS: ReadonlySet<import('./types').BranwenHomeRoomId> = new Set([
  'main_hall',
  'kitchen',
  'parents_bedroom',
  'brent_bedroom',
  'finch_bedroom',
  'exterior_grounds',
]);
const VALID_DUNGEON_IDS: ReadonlySet<DungeonId> = new Set([
  'sunken_barrow',
  'watchtower_crypt',
  'moorland_catacombs',
  'whispering_mausoleum',
  'reaver_sanctum',
  'ashen_barrow',
  'starfall_catacomb',
  'duskspire_abyss',
  'sagehollow_vault',
  'briarwood_hollow',
  'mossveil_catacomb',
]);

function sanitizePoint(raw: unknown): { x: number; y: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as { x?: unknown; y?: unknown };
  if (typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y)) {
    return { x: Math.round(p.x), y: Math.round(p.y) };
  }
  return null;
}

function cloneSavedLocation(loc: SavedLocation | null | undefined): SavedLocation | null {
  if (!loc) return null;
  return {
    scene: loc.scene,
    x: Math.round(loc.x),
    y: Math.round(loc.y),
    facing: loc.facing,
    companionPos: loc.companionPos ? { x: Math.round(loc.companionPos.x), y: Math.round(loc.companionPos.y) } : null,
    sullivanPos: loc.sullivanPos ? { x: Math.round(loc.sullivanPos.x), y: Math.round(loc.sullivanPos.y) } : null,
    ...(loc.interiorId ? { interiorId: loc.interiorId } : {}),
    ...(loc.roomId ? { roomId: loc.roomId } : {}),
    ...(loc.mansionRoomId ? { mansionRoomId: loc.mansionRoomId } : {}),
    ...(loc.homeRoomId ? { homeRoomId: loc.homeRoomId } : {}),
    ...(loc.sanctuaryRoomId ? { sanctuaryRoomId: loc.sanctuaryRoomId } : {}),
    ...(loc.prototypeRealmId ? { prototypeRealmId: loc.prototypeRealmId } : {}),
    ...(loc.prototypeRoomId ? { prototypeRoomId: loc.prototypeRoomId } : {}),
    ...(loc.returnPos ? { returnPos: { x: Math.round(loc.returnPos.x), y: Math.round(loc.returnPos.y) } } : {}),
    ...(loc.dungeonId ? { dungeonId: loc.dungeonId } : {}),
    ...(typeof loc.floorIndex === 'number' && Number.isFinite(loc.floorIndex)
      ? { floorIndex: Math.max(0, Math.floor(loc.floorIndex)) }
      : {}),
  };
}

function sanitizeSavedLocation(
  raw: unknown,
  fallbackPos: { x: number; y: number }
): SavedLocation {
  if (!raw || typeof raw !== 'object') {
    return { scene: 'OverworldScene', x: Math.round(fallbackPos.x), y: Math.round(fallbackPos.y) };
  }
  const r = raw as Partial<SavedLocation>;
  const scene: SavedLocation['scene'] =
    typeof r.scene === 'string' && VALID_SAVE_SCENES.has(r.scene as SavedLocation['scene'])
      ? (r.scene as SavedLocation['scene'])
      : 'OverworldScene';
  const x = typeof r.x === 'number' && Number.isFinite(r.x) ? Math.round(r.x) : Math.round(fallbackPos.x);
  const y = typeof r.y === 'number' && Number.isFinite(r.y) ? Math.round(r.y) : Math.round(fallbackPos.y);
  const facing: FacingDirection | undefined =
    typeof r.facing === 'string' && VALID_FACINGS.has(r.facing as FacingDirection)
      ? (r.facing as FacingDirection)
      : undefined;
  const companionPos = sanitizePoint(r.companionPos);
  const sullivanPos = sanitizePoint(r.sullivanPos);
  const returnPos = sanitizePoint(r.returnPos) ?? undefined;

  if (scene === 'InteriorScene') {
    const interiorId =
      typeof r.interiorId === 'string' &&
      VALID_INTERIOR_IDS.has(r.interiorId as 'inn' | 'library' | 'stable' | 'abandoned_farmhouse' | 'salted_anchor')
        ? (r.interiorId as 'inn' | 'library' | 'stable' | 'abandoned_farmhouse' | 'salted_anchor')
        : 'inn';
    return { scene, x, y, facing, companionPos, sullivanPos, interiorId, returnPos };
  }
  if (scene === 'ManorScene') {
    const roomId =
      typeof r.roomId === 'string' && VALID_MANOR_ROOMS.has(r.roomId as ManorRoomId)
        ? (r.roomId as ManorRoomId)
        : 'foyer';
    return { scene, x, y, facing, companionPos, sullivanPos, roomId, returnPos };
  }
  if (scene === 'LlewMansionScene') {
    const mansionRoomId =
      typeof r.mansionRoomId === 'string' &&
      VALID_LLEW_MANSION_ROOMS.has(r.mansionRoomId as import('./types').LlewMansionRoomId)
        ? (r.mansionRoomId as import('./types').LlewMansionRoomId)
        : 'hall';
    return { scene, x, y, facing, companionPos, sullivanPos, mansionRoomId, returnPos };
  }
  if (scene === 'BranwenHomeScene') {
    const homeRoomId =
      typeof r.homeRoomId === 'string' &&
      VALID_BRANWEN_HOME_ROOMS.has(r.homeRoomId as import('./types').BranwenHomeRoomId)
        ? (r.homeRoomId as import('./types').BranwenHomeRoomId)
        : 'main_hall';
    return { scene, x, y, facing, companionPos, sullivanPos, homeRoomId, returnPos };
  }
  if (scene === 'SouthernRoadScene' || scene === 'SouthernCoastScene') {
    return { scene, x, y, facing, companionPos, sullivanPos };
  }
  if (scene === 'MemorySanctuaryScene') {
    const sanctuaryRoomId =
      typeof r.sanctuaryRoomId === 'string' &&
      VALID_SANCTUARY_ROOMS.has(r.sanctuaryRoomId as import('./types').SanctuaryRoomId)
        ? (r.sanctuaryRoomId as import('./types').SanctuaryRoomId)
        : 'vestibule';
    return { scene, x, y, facing, companionPos, sullivanPos, sanctuaryRoomId, returnPos };
  }
  if (scene === 'PrototypeRealmScene') {
    const prototypeRealmId =
      typeof r.prototypeRealmId === 'string' &&
      VALID_PROTOTYPE_REALMS.has(r.prototypeRealmId as import('./types').PrototypeRealmId)
        ? (r.prototypeRealmId as import('./types').PrototypeRealmId)
        : 'sagehollow_vault';
    const fallbackRoom: import('./types').PrototypeRealmRoomId =
      prototypeRealmId === 'sagehollow_vault'
        ? 'cavern_entry'
        : prototypeRealmId === 'briarwood_hollow'
          ? 'hollow_entry'
          : prototypeRealmId === 'mossveil_catacomb'
            ? 'ruin_entry'
            : prototypeRealmId === 'tidal_shipwreck'
              ? 'wreck_entry'
              : prototypeRealmId === 'tidal_grotto'
                ? 'grotto_entry'
                : prototypeRealmId === 'tidal_beacon'
                  ? 'beacon_entry'
                  : prototypeRealmId === 'sunken_starwell'
                    ? 'starwell_entry'
                    : prototypeRealmId === 'sunken_cloister'
                      ? 'cloister_south_entry'
                      : prototypeRealmId === 'sunken_cloister_part2'
                        ? 'cloister2_stronghold_descent'
                        : 'stronghold_vestibule';
    const expectedPrefix =
      prototypeRealmId === 'sagehollow_vault'
        ? 'cavern_'
        : prototypeRealmId === 'briarwood_hollow'
          ? 'hollow_'
          : prototypeRealmId === 'mossveil_catacomb'
            ? 'ruin_'
            : prototypeRealmId === 'tidal_shipwreck'
              ? 'wreck_'
              : prototypeRealmId === 'tidal_grotto'
                ? 'grotto_'
                : prototypeRealmId === 'tidal_beacon'
                  ? 'beacon_'
                  : prototypeRealmId === 'sunken_starwell'
                    ? 'starwell_'
                    : prototypeRealmId === 'sunken_cloister'
                      ? 'cloister_'
                      : prototypeRealmId === 'sunken_cloister_part2'
                        ? 'cloister2_'
                        : 'stronghold_';
    const prototypeRoomId =
      typeof r.prototypeRoomId === 'string' &&
      VALID_PROTOTYPE_ROOMS.has(r.prototypeRoomId as import('./types').PrototypeRealmRoomId) &&
      r.prototypeRoomId.startsWith(expectedPrefix)
        ? (r.prototypeRoomId as import('./types').PrototypeRealmRoomId)
        : fallbackRoom;
    return { scene, x, y, facing, companionPos, sullivanPos, prototypeRealmId, prototypeRoomId, returnPos };
  }
  if (scene === 'DungeonScene') {
    const dungeonId =
      typeof r.dungeonId === 'string' && VALID_DUNGEON_IDS.has(r.dungeonId as DungeonId)
        ? (r.dungeonId as DungeonId)
        : 'sunken_barrow';
    const floorIndex =
      typeof r.floorIndex === 'number' && Number.isFinite(r.floorIndex) ? Math.max(0, Math.floor(r.floorIndex)) : 0;
    return { scene, x, y, facing, companionPos, sullivanPos, dungeonId, floorIndex };
  }
  return { scene: 'OverworldScene', x, y, facing, companionPos, sullivanPos };
}

export type SaveSlotId = 1 | 2 | 3 | 4 | 5;

export interface SaveSlotSummary {
  slot: SaveSlotId;
  empty: boolean;
  level: number;
  coin: number;
  battlesWon: number;
  partyLabel: string;
  questLabel: string;
  playTimeSeconds: number | null;
}

export function formatPlayTime(seconds: number | null | undefined): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return '--';
  }
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

const SAVE_SLOTS: SaveSlotId[] = [1, 2, 3, 4, 5];
const ACTIVE_SLOT_KEY = 'active_save_slot';
const HIGH_SCORE_KEY = 'high_score';
const SOUTH_ROAD_FOG_CELLS = 48 * 96;
const SOUTH_COAST_FOG_CELLS = 48 * 64;
const MAX_SAVE_JSON_BYTES = 58000;

function slotKey(slot: SaveSlotId): string {
  return `save_slot_${slot}`;
}

function encodeCellBitset(cells: ReadonlySet<number> | readonly number[] | string | null | undefined, maxCells: number): string {
  if (typeof cells === 'string') return cells;
  if (!cells || typeof (cells as Iterable<number>)[Symbol.iterator] !== 'function') return '';
  const bytes = new Uint8Array(Math.ceil(maxCells / 8));
  let maxByteIdx = -1;
  for (const idx of cells) {
    if (Number.isInteger(idx) && idx >= 0 && idx < maxCells) {
      const byteIdx = idx >> 3;
      bytes[byteIdx] |= 1 << (idx & 7);
      if (byteIdx > maxByteIdx) maxByteIdx = byteIdx;
    }
  }
  if (maxByteIdx < 0) return '';
  let binary = '';
  for (let i = 0; i <= maxByteIdx; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `b64:${btoa(binary)}`;
}

function decodeCellBitset(raw: number[] | string | undefined | null, maxCells: number): Set<number> {
  const out = new Set<number>();
  if (Array.isArray(raw)) {
    for (const n of raw) {
      if (Number.isInteger(n) && n >= 0 && n < maxCells) {
        out.add(n);
      }
    }
    return out;
  }
  if (typeof raw === 'string' && raw.startsWith('b64:')) {
    try {
      const binary = atob(raw.slice(4));
      for (let i = 0; i < binary.length; i++) {
        const b = binary.charCodeAt(i);
        if (b === 0) continue;
        const base = i << 3;
        for (let bit = 0; bit < 8; bit++) {
          if (b & (1 << bit)) {
            const idx = base + bit;
            if (idx < maxCells) out.add(idx);
          }
        }
      }
    } catch {
      // Ignore malformed legacy strings
    }
  }
  return out;
}

function compactSaveSnapshotForStorage(raw: SaveData): SaveData {
  const copy = JSON.parse(JSON.stringify(raw)) as SaveData;
  copy.brentPartySnapshot = null;
  copy.llewPartySnapshot = null;
  if (Array.isArray(copy.exploredMapCells)) {
    copy.exploredMapCells = encodeCellBitset(copy.exploredMapCells, MAP_FOG_COLS * MAP_FOG_ROWS);
  }
  if (Array.isArray(copy.exploredSouthRoadCells)) {
    copy.exploredSouthRoadCells = encodeCellBitset(copy.exploredSouthRoadCells, SOUTH_ROAD_FOG_CELLS);
  }
  if (Array.isArray(copy.exploredSouthCoastCells)) {
    copy.exploredSouthCoastCells = encodeCellBitset(copy.exploredSouthCoastCells, SOUTH_COAST_FOG_CELLS);
  }
  return copy;
}

export function getStoryQuestTitle(
  q: Partial<QuestProgress> | undefined,
  seenBeats: ReadonlySet<string> | readonly string[],
  activePartyBranch?: string
): string {
  const hasBeat = (id: string) =>
    seenBeats instanceof Set ? seenBeats.has(id) : Array.isArray(seenBeats) && seenBeats.includes(id);
  if (activePartyBranch === 'llew_brothers') {
    if (
      hasBeat('llew_pemberton_taken') ||
      hasBeat('llew_story_pemberton_taken') ||
      hasBeat('llew_story_completed') ||
      hasBeat('starwell_artifact_recovered') ||
      hasBeat('llew_story_owen_asked_gray') ||
      hasBeat('llew_stronghold_found')
    ) {
      return "A Brother's Trail";
    }
    if (
      hasBeat('llew_story_dispatch_recovered') ||
      hasBeat('llew_story_saltport_brawl_won') ||
      hasBeat('llew_story_saltport_brawl_active_lock')
    ) {
      return 'The Sunken Starwell';
    }
    if (hasBeat('llew_story_courier_callum_met')) {
      return 'The Salted Anchor';
    }
    if (hasBeat('llew_story_barrier_shattered')) {
      return 'Find Courier Davin';
    }
    if (hasBeat('llew_story_finch_prototype_accepted')) {
      return 'The Barrier & Prototype';
    }
    return 'House & Honor';
  }
  const llewOvercome =
    Boolean(q?.hawkeDefeated && q?.orionDefeated && q?.pembertonDefeated) || Boolean(q?.llewAmbushCleared);

  if (hasBeat('red_story_4_done')) {
    return 'Beneath the Crimson Dusk — Starwell Breach';
  }
  if (hasBeat('red_story_started')) {
    return 'Beneath the Crimson Dusk';
  }
  if (hasBeat('post_final_battle_m_story_trio')) {
    return "Gray's Stronghold";
  }
  if (hasBeat('cloister_hidden_way_entered') || hasBeat('m_story_started') || hasBeat('merged_story_active')) {
    return 'The Hidden Way';
  }
  if (
    hasBeat('sr_finch_field_test_done') &&
    (hasBeat('coast_all_waystones_parley_seen') ||
      (hasBeat('coast_ward_west') && hasBeat('coast_ward_east') && hasBeat('coast_ward_south')))
  ) {
    return 'A Quiet Parley';
  }
  if (hasBeat('sr_finch_field_test_done')) {
    return 'Shattering the Seaward Wards';
  }
  if (hasBeat('sr_finch_field_test_started')) {
    return "Finch's Field Test";
  }
  if (hasBeat('sr_sanctuary_clue_found')) {
    return 'First Vigil Lantern';
  }
  if (hasBeat('sr_missing_scout_rescued')) {
    return 'Echoes of the Fallen';
  }
  if (hasBeat('sr_missing_scout_accepted')) {
    return 'Missing Scout Patrol';
  }
  if (hasBeat('branwen_home_nick_morning_cart_talk_done')) {
    return 'A New Road Ahead';
  }
  if (hasBeat('jail_break_branch_brent_path') || hasBeat('branwen_home_welcome_seen')) {
    return 'Home Sweet Home';
  }
  if (hasBeat('mercy_mission_trapped_in_cellar')) {
    return 'Jail Break';
  }
  if (q?.sullivanJoined && q?.reaverSlain && hasBeat('mercy_mission_pemberton_intercept')) {
    return 'Mercy Mission';
  }
  if (q?.sullivanJoined && q?.reaverSlain && hasBeat('home_hearth_morning_wake')) {
    return 'Signs of Morwen';
  }
  if (q?.sullivanJoined && q?.reaverSlain) {
    return 'Home and Hearth';
  }
  if (q?.sullivanJoined && !q?.reaverSlain && !hasBeat('reaver_awakening')) {
    return 'A New Companion';
  }
  if (q?.sullivanJoined && !q?.reaverSlain) {
    return 'The Fog-Crowned Sanctum';
  }
  if (q?.completed && !llewOvercome) {
    return 'On the Trail';
  }
  if (
    q?.completed &&
    llewOvercome &&
    !q?.easternGateUnlocked &&
    !q?.sullivanJoined &&
    (q?.deepInvestigationStage ?? 0) >= 1
  ) {
    return 'Deep Investigation';
  }
  if (q?.completed) {
    return 'Hunting East';
  }
  return 'Clear the Foggy Road';
}

function summarizeSaveData(slot: SaveSlotId, raw: SaveData | null): SaveSlotSummary {
  if (!raw || typeof raw !== 'object' || !raw.stats) {
    return {
      slot,
      empty: true,
      level: 1,
      coin: 0,
      battlesWon: 0,
      partyLabel: 'Empty Slot',
      questLabel: 'No saved journey yet',
      playTimeSeconds: null,
    };
  }
  const q = raw.quest;
  const seenBeats = Array.isArray(raw.seenStoryBeats) ? raw.seenStoryBeats : [];
  const isHearthguardTrio = raw.activePartyBranch === 'hearthguard_trio';
  const isLlewBranch = raw.activePartyBranch === 'llew_brothers';
  const isRedStory = seenBeats.includes('red_story_started');
  const isPostFinalTrio = seenBeats.includes('post_final_battle_m_story_trio');
  const isMergedStory =
    !isHearthguardTrio &&
    !isLlewBranch &&
    !isRedStory &&
    !isPostFinalTrio &&
    (seenBeats.includes('m_story_started') || seenBeats.includes('merged_story_active'));
  const pemTaken =
    seenBeats.includes('llew_pemberton_taken') ||
    seenBeats.includes('llew_story_pemberton_taken') ||
    seenBeats.includes('llew_story_completed') ||
    seenBeats.includes('starwell_artifact_recovered') ||
    seenBeats.includes('llew_story_owen_asked_gray') ||
    seenBeats.includes('llew_stronghold_found');
  const partyLabel = isHearthguardTrio
    ? raw.sullivanStarlightUnlocked || seenBeats.includes('sullivan_starlight_awakened')
      ? 'Sullivan (Astral Remnant)'
      : 'Sullivan, Pemberton & Lady Llew'
    : isLlewBranch
      ? pemTaken
        ? 'Orion & Hawke'
        : 'Pemberton, Orion & Hawke'
      : isRedStory && seenBeats.includes('red_story_six_party_ready')
        ? 'Brent, Path, Sullivan & House Llew'
      : isMergedStory
        ? 'Brent, Path, Orion & Hawke'
        : isRedStory || isPostFinalTrio || (q?.nickJoined && !q?.sullivanJoined)
          ? 'Brent, Path & Nick'
          : q?.sullivanJoined
            ? 'Brent, Path & Sullivan'
            : 'Brent & Path';
  const derivedTitle = getStoryQuestTitle(q, seenBeats, raw.activePartyBranch);
  const questLabel = derivedTitle;
  const playTimeSeconds =
    typeof raw.playTimeSeconds === 'number' && Number.isFinite(raw.playTimeSeconds) && raw.playTimeSeconds >= 0
      ? Math.floor(raw.playTimeSeconds)
      : null;
  return {
    slot,
    empty: false,
    level: Number.isFinite(raw.stats.level) ? raw.stats.level : 1,
    coin: Number.isFinite(raw.stats.coin) ? raw.stats.coin : 0,
    battlesWon: Number.isFinite(raw.battlesWon) ? raw.battlesWon : 0,
    partyLabel,
    questLabel,
    playTimeSeconds,
  };
}

function cloneDefaultIngredients(): IngredientInventory {
  return { moonleaf: 1, mushroom: 1, briarberry: 0, fish: 0 };
}

function cloneDefaultGear(): EquippedGearMap {
  return {
    brent: { ...DEFAULT_EQUIPPED_GEAR.brent },
    path: { ...DEFAULT_EQUIPPED_GEAR.path },
    sullivan: { ...DEFAULT_EQUIPPED_GEAR.sullivan },
  };
}

function cloneDefaultSave(): SaveData {
  return {
    schemaVersion: 7,
    stats: { ...INITIAL_STATS },
    companion: { ...INITIAL_PATH_STATS },
    sullivan: { ...INITIAL_SULLIVAN_STATS },
    quest: { ...INITIAL_QUEST },
    trackedQuestId: 'main',
    trackedQuestManual: false,
    playerPos: { ...START_POS },
    defeatedSpawnIds: [],
    seenStoryBeats: [],
    collectedRelics: [],
    discoveredSites: [],
    gatheredNodeIds: [],
    ingredients: cloneDefaultIngredients(),
    monsterIngredients: cloneDefaultMonsterIngredients(),
    activeMealBuff: null,
    activeAlchemyBuff: null,
    weaponImbues: {},
    alchemyBrews: 0,
    alchemyXp: 0,
    hawkeAlchemyBrews: 0,
    hawkeAlchemyXp: 0,
    clearedArenaTiers: [],
    activeTarotPerk: null,
    mealsCooked: 0,
    battlesWon: 0,
    playTimeSeconds: 0,
    campfireRests: 0,
    clearedDungeons: [],
    secretBossDefeated: false,
    visitedLocations: ['crossroads_shrine'],
    acceptedBounties: [],
    slainBounties: [],
    claimedBounties: [],
    bountyProgress: {},
    activeMerchantQuest: null,
    ownedEquipment: [...STARTER_EQUIPMENT_IDS],
    equippedGear: cloneDefaultGear(),
    acceptedBookQuests: [],
    foundBooks: [],
    returnedBooks: [],
    rareFishCaught: [],
    clearedMiniCrypts: [],
    graveyardWardedGraves: [],
    learnedHunterWards: [],
    silverLungeRank: 0,
    oakbreakerRank: 0,
    recoveredSpellbooks: [],
    resolve: { brent: 0, path: 0, sullivan: 0 },
    crimsonDuskActive: false,
    crimsonDuskTimer: 0,
    crimsonDuskCutsceneSeen: false,
    sullivanVeiledUnlocked: false,
    sullivanStarlightUnlocked: false,
    ambushFallbackTimer: 0,
    advancedJobs: cloneDefaultAdvancedJobs(),
  };
}

export class GameStateStore {
  public screen: GameScreen = 'title';
  public stats: PlayerStats = { ...INITIAL_STATS };
  public companion: CompanionStats = { ...INITIAL_PATH_STATS };
  public sullivan: SullivanStats = { ...INITIAL_SULLIVAN_STATS };
  public quest: QuestProgress = { ...INITIAL_QUEST };
  public advancedJobs: AdvancedJobsSaveState = cloneDefaultAdvancedJobs();
  public trackedQuestId = 'main';
  public trackedQuestManual = false;
  public playerPos = { ...START_POS };
  public defeatedSpawnIds: Set<string> = new Set();
  public startZoneRespawnAt: Record<string, number> = {};
  public dungeonRespawnAt: Record<string, number> = {};
  public questCompassEnabled = true;
  public seenStoryBeats: Set<string> = new Set();
  public collectedRelics: Set<string> = new Set();
  public discoveredSites: Set<string> = new Set();
  public gatheredNodeIds: Set<string> = new Set();
  public clearedDungeons: Set<string> = new Set();
  public secretBossDefeated = false;
  public visitedLocations: Set<string> = new Set(['crossroads_shrine']);
  public acceptedBounties: Set<string> = new Set();
  public slainBounties: Set<string> = new Set();
  public claimedBounties: Set<string> = new Set();
  public bountyProgress: Record<string, number> = {};
  public activeMerchantQuest: ActiveMerchantQuest | null = null;
  public ownedEquipment: Set<string> = new Set(STARTER_EQUIPMENT_IDS);
  public equippedGear: EquippedGearMap = cloneDefaultGear();
  public acceptedBookQuests: Set<string> = new Set();
  public foundBooks: Set<string> = new Set();
  public returnedBooks: Set<string> = new Set();
  public rareFishCaught: Set<string> = new Set();
  public clearedMiniCrypts: Set<string> = new Set();
  public graveyardWardedGraves: Set<string> = new Set();
  public learnedHunterWards: Set<string> = new Set();
  public silverLungeRank = 0;
  public oakbreakerRank = 0;
  public llewSkillRanks: LlewSkillRankMap = { ...DEFAULT_LLEW_SKILL_RANKS };
  public recoveredSpellbooks: Set<string> = new Set();
  public exploredMapCells: Set<number> = new Set();
  public exploredSouthRoadCells: Set<number> = new Set();
  public southRoadPos: { x: number; y: number } = { x: 4200, y: 420 };
  public exploredSouthCoastCells: Set<number> = new Set();
  public southCoastPos: { x: number; y: number } = { x: 4200, y: 420 };
  public worldMapRivers: Array<{
    name: string;
    width: number;
    points: Array<{ x: number; y: number }>;
  }> = [];
  public worldMapPonds: Array<{
    x: number;
    y: number;
    rx: number;
    ry: number;
    angle?: number;
    name?: string;
    lobes?: Array<{ dx: number; dy: number; rx: number; ry: number }>;
  }> = [];
  public resolve: Record<PartyMemberId, number> = { brent: 0, path: 0, sullivan: 0 };
  public crimsonDuskActive = false;
  public crimsonDuskTimer = 0;
  public crimsonDuskCutsceneSeen = false;
  public cellarPartingLevel = 10;
  public rivalBrothers: Record<RivalBrotherId, RivalBrotherProfile> = {
    pemberton: {
      id: 'pemberton',
      name: 'Pemberton',
      weaponClass: 'dual_rapiers',
      level: 10,
      maxLevel: 20,
      xp: 0,
      nextXp: 420,
      hp: 165,
      maxHp: 165,
      mp: 62,
      maxMp: 62,
      atk: 31,
      def: 15,
      equippedWeaponId: 'duelist_twin_rapiers',
      equippedTrinketId: null,
      resolve: 0,
      maxResolve: 100,
      resolveSkillName: 'Tempest Flurry',
      resolveSkillDesc: 'Unleashes a blinding four-strike Dual Rapier barrage that shreds enemy defenses.',
      supportSkillName: 'Field Triage',
      supportSkillCostWp: 10,
      supportSkillDesc: 'Non-magical battlefield dressing that steadies breathing and restores an ally\'s HP (costs 10 WP).',
    },
    orion: {
      id: 'orion',
      name: 'Orion',
      weaponClass: 'war_axe',
      level: 10,
      maxLevel: 20,
      xp: 0,
      nextXp: 420,
      hp: 195,
      maxHp: 195,
      mp: 48,
      maxMp: 48,
      atk: 35,
      def: 17,
      equippedWeaponId: 'iron_cleaver_war_axe',
      equippedTrinketId: null,
      resolve: 0,
      maxResolve: 100,
      resolveSkillName: 'Shatter-Cleaver Surge',
      resolveSkillDesc: 'Channels full Resolve into a crushing War Axe cleave that ignores half of enemy DEF.',
      supportSkillName: 'Vanguard Brace',
      supportSkillCostWp: 8,
      supportSkillDesc: 'Non-magical martial stance that steels resolve and boosts DEF against incoming blows (costs 8 WP).',
    },
    hawke: {
      id: 'hawke',
      name: 'Hawke',
      weaponClass: 'greatsword',
      level: 10,
      maxLevel: 20,
      xp: 0,
      nextXp: 420,
      hp: 185,
      maxHp: 185,
      mp: 54,
      maxMp: 54,
      atk: 33,
      def: 18,
      equippedWeaponId: 'knight_broad_greatsword',
      equippedTrinketId: null,
      resolve: 0,
      maxResolve: 100,
      resolveSkillName: 'Aegis Breaker',
      resolveSkillDesc: 'Delivers a sweeping Greatsword shockwave that deals heavy damage and bolsters ally DEF.',
      supportSkillName: 'Rallying Cry',
      supportSkillCostWp: 10,
      supportSkillDesc: 'Non-magical battle shout that restores allies\' SP and renews their fighting spirit (costs 10 WP).',
    },
  };

  public syncRivalBrothersFromCellarParting(referenceLevel?: number): void {
    const targetLv = Math.max(1, Math.min(20, Math.round(referenceLevel ?? this.cellarPartingLevel ?? this.stats.level)));
    this.cellarPartingLevel = targetLv;
    const lvDelta = Math.max(0, targetLv - 1);
    const highTier = targetLv >= 12;

    const specs: Array<{
      id: RivalBrotherId;
      baseHp: number;
      hpPerLv: number;
      baseMp: number;
      mpPerLv: number;
      baseAtk: number;
      atkPerLv: number;
      baseDef: number;
      defPerLv: number;
      weaponId: string;
    }> = [
      {
        id: 'pemberton',
        baseHp: 82,
        hpPerLv: 11,
        baseMp: 32,
        mpPerLv: 4,
        baseAtk: 15,
        atkPerLv: 2.2,
        baseDef: 9,
        defPerLv: 1.5,
        weaponId: highTier ? 'silvered_twin_rapiers' : 'duelist_twin_rapiers',
      },
      {
        id: 'orion',
        baseHp: 102,
        hpPerLv: 13.5,
        baseMp: 24,
        mpPerLv: 3,
        baseAtk: 17,
        atkPerLv: 2.5,
        baseDef: 10,
        defPerLv: 1.6,
        weaponId: highTier ? 'cragstone_war_axe' : 'iron_cleaver_war_axe',
      },
      {
        id: 'hawke',
        baseHp: 96,
        hpPerLv: 12.5,
        baseMp: 28,
        mpPerLv: 3.5,
        baseAtk: 16,
        atkPerLv: 2.3,
        baseDef: 11,
        defPerLv: 1.7,
        weaponId: highTier ? 'sunforged_greatsword' : 'knight_broad_greatsword',
      },
    ];

    for (const s of specs) {
      const bro = this.rivalBrothers[s.id];
      bro.level = targetLv;
      bro.maxLevel = 20;
      bro.maxHp = Math.round(s.baseHp + lvDelta * s.hpPerLv);
      bro.hp = bro.maxHp;
      bro.maxMp = Math.round(s.baseMp + lvDelta * s.mpPerLv);
      bro.mp = bro.maxMp;
      bro.atk = Math.round(s.baseAtk + lvDelta * s.atkPerLv);
      bro.def = Math.round(s.baseDef + lvDelta * s.defPerLv);
      bro.nextXp = Math.round((90 + lvDelta * 45) * 1.22);
      bro.equippedWeaponId = s.weaponId;
      bro.resolve = Math.max(0, Math.min(bro.maxResolve, bro.resolve));
    }
  }

  public gainRivalBrotherXp(id: RivalBrotherId, amount: number): boolean {
    const bro = this.rivalBrothers[id];
    if (!bro || bro.level >= bro.maxLevel || amount <= 0) return false;
    // L Story brothers level up slightly slower than the B Story party
    bro.xp += Math.max(1, Math.round(amount * 0.85));
    let leveled = false;
    while (bro.level < bro.maxLevel && bro.xp >= bro.nextXp) {
      bro.xp -= bro.nextXp;
      bro.level += 1;
      bro.nextXp = Math.round((90 + (bro.level - 1) * 45) * 1.22);
      bro.maxHp += 12;
      bro.hp = bro.maxHp;
      bro.maxMp += 4;
      bro.mp = bro.maxMp;
      bro.atk += 2;
      bro.def += 1;
      leveled = true;
    }
    return leveled;
  }

  public addRivalBrotherResolve(id: RivalBrotherId, delta: number): number {
    const bro = this.rivalBrothers[id];
    if (!bro) return 0;
    bro.resolve = Math.max(0, Math.min(bro.maxResolve, Math.round(bro.resolve + delta)));
    return bro.resolve;
  }

  public consumeRivalBrotherResolve(id: RivalBrotherId): boolean {
    const bro = this.rivalBrothers[id];
    if (!bro || bro.resolve < bro.maxResolve) return false;
    bro.resolve = 0;
    return true;
  }

  public activePartyBranch: StoryPartyBranch = 'brent_path';
  public brentPartySnapshot: SaveData | null = null;
  public llewPartySnapshot: SaveData | null = null;
  public mStoryPartySnapshot: SaveData | null = null;

  public static readonly LLEW_TREASURE_GEAR_POOL: readonly string[] = [
    'llew_crimson_dueling_rapiers',
    'llew_stormforged_war_axe',
    'llew_lionguard_greatsword',
    'llew_velvet_brigandine',
    'llew_noble_duelist_cape',
    'llew_signet_ring',
    'silvered_twin_rapiers',
    'cragstone_war_axe',
    'sunforged_greatsword',
    'llew_lioncrest_pauldrons',
    'llew_ironbound_baldric',
    'llew_vanguard_gorget',
  ];

  public pickNextLlewTreasureGear(): string | null {
    return GameStateStore.LLEW_TREASURE_GEAR_POOL.find((id) => !this.ownedEquipment.has(id)) ?? null;
  }

  public isLlewPartyActive(): boolean {
    return this.activePartyBranch === 'llew_brothers';
  }

  public isHearthguardPartyActive(): boolean {
    return this.activePartyBranch === 'hearthguard_trio';
  }

  public finalBattleSixRoster: {
    sullivan: PlayerStats;
    pemberton: CompanionStats;
    brent: PlayerStats;
    path: CompanionStats;
    orion: CompanionStats;
    hawke: SullivanStats;
  } | null = null;

  /**
   * Gathers Brent, Path, Hawke, Orion, Pemberton, and Sullivan's preserved stats, gear, skills, and potions
   * for the 6-character Final Battle showdown.
   */
  public prepareFinalBattleSixParty(): void {
    const mSnap = this.mStoryPartySnapshot;
    const baseSullivan: PlayerStats & { resonancePower?: number } = {
      ...this.stats,
      resonancePower:
        (this.stats as unknown as { resonancePower?: number }).resonancePower ??
        Math.max(this.sullivan.resonancePower ?? 25, Math.round((this.stats.atk ?? 42) * 1.25)),
    };
    const basePem: CompanionStats = { ...this.companion };
    const baseBrent: PlayerStats = mSnap?.stats ? { ...mSnap.stats } : { ...this.stats };
    const basePath: CompanionStats = mSnap?.companion ? { ...mSnap.companion } : { ...this.companion };
    const baseOrion: CompanionStats = mSnap?.mergedOrion
      ? { ...mSnap.mergedOrion }
      : { ...this.getMergedOrionStats() };
    const baseHawke: SullivanStats = mSnap?.mergedHawke
      ? { ...mSnap.mergedHawke }
      : { ...this.getMergedHawkeStats() };

    // Bring all consumable potions & tonics from M-Story + Hearthguard together
    if (mSnap?.stats) {
      this.stats.potions = Math.max(this.stats.potions, (this.stats.potions ?? 0) + (mSnap.stats.potions ?? 0));
      this.stats.revivalTonics = Math.max(
        this.stats.revivalTonics ?? 0,
        (this.stats.revivalTonics ?? 0) + (mSnap.stats.revivalTonics ?? 0)
      );
    }
    if (mSnap?.restorativePotions) {
      for (const [k, v] of Object.entries(mSnap.restorativePotions)) {
        const key = k as keyof typeof this.restorativePotions;
        this.restorativePotions[key] = (this.restorativePotions[key] ?? 0) + (v ?? 0);
      }
    }
    if (mSnap?.ownedEquipment) {
      for (const eqId of mSnap.ownedEquipment) {
        this.ownedEquipment.add(eqId);
      }
    }
    if (mSnap?.learnedHunterWards) {
      for (const w of mSnap.learnedHunterWards) this.learnedHunterWards.add(w);
    }
    if (mSnap?.recoveredSpellbooks) {
      for (const sb of mSnap.recoveredSpellbooks) this.recoveredSpellbooks.add(sb);
    }
    if (typeof mSnap?.silverLungeRank === 'number') {
      this.silverLungeRank = Math.max(this.silverLungeRank, mSnap.silverLungeRank);
    }
    if (typeof mSnap?.oakbreakerRank === 'number') {
      this.oakbreakerRank = Math.max(this.oakbreakerRank, mSnap.oakbreakerRank);
    }
    if (mSnap?.llewSkillRanks) {
      this.llewSkillRanks = { ...this.llewSkillRanks, ...mSnap.llewSkillRanks };
    }
    if (mSnap?.advancedJobs) {
      this.advancedJobs = JSON.parse(JSON.stringify(mSnap.advancedJobs));
    }
    // Map Sullivan's Hearthguard gear (slot 'brent') to slot 'sullivan', and restore Brent & Path's M-Story gear
    const sullivanGear = { ...this.equippedGear.brent };
    this.equippedGear.sullivan = sullivanGear;
    if (mSnap?.equippedGear?.brent) {
      this.equippedGear.brent = { ...mSnap.equippedGear.brent };
    }
    if (mSnap?.equippedGear?.path) {
      this.equippedGear.path = { ...mSnap.equippedGear.path };
    }
    if (mSnap?.mergedOrionGear) {
      this.mergedOrionGear = { ...mSnap.mergedOrionGear };
    }
    if (mSnap?.mergedHawkeGear) {
      this.mergedHawkeGear = { ...mSnap.mergedHawkeGear };
    }
    if (mSnap?.weaponMods) {
      this.weaponMods = { ...mSnap.weaponMods, ...this.weaponMods };
    }
    if (mSnap?.weaponImbues) {
      this.weaponImbues = { ...mSnap.weaponImbues, ...this.weaponImbues };
    }
    this.activePartyBranch = 'brent_path';
    this.finalBattleSixRoster = {
      sullivan: baseSullivan,
      pemberton: basePem,
      brent: baseBrent,
      path: basePath,
      orion: baseOrion,
      hawke: baseHawke,
    };
  }

  /**
   * Preserves all 6 Final Battle characters' levels, gear, items, and Sullivan's Astral Remnant
   * transformation, while restoring the active 3-person M Story party (Brent, Path, and Nick)
   * along with their M Story bonded horses before returning agency to the player.
   */
  public restorePostFinalBattleMStoryParty(): void {
    const mSnap = this.mStoryPartySnapshot;
    const roster = this.finalBattleSixRoster;

    if (roster) {
      this.stats = { ...roster.brent };
      this.companion = { ...roster.path };
      this.mergedOrion = { ...roster.orion };
      this.mergedHawke = { ...roster.hawke };
    } else if (mSnap) {
      this.stats = { ...mSnap.stats };
      this.companion = { ...mSnap.companion };
      if (mSnap.mergedOrion) this.mergedOrion = { ...mSnap.mergedOrion };
      if (mSnap.mergedHawke) this.mergedHawke = { ...mSnap.mergedHawke };
    }

    if (mSnap?.equippedGear?.brent) this.equippedGear.brent = { ...mSnap.equippedGear.brent };
    if (mSnap?.equippedGear?.path) this.equippedGear.path = { ...mSnap.equippedGear.path };
    if (mSnap?.mergedOrionGear) this.mergedOrionGear = { ...mSnap.mergedOrionGear };
    if (mSnap?.mergedHawkeGear) this.mergedHawkeGear = { ...mSnap.mergedHawkeGear };

    // Restore M Story bonded horses (including Nick's faithful cob Barley)
    if (mSnap?.partyMounts) {
      if (mSnap.partyMounts.brent && !this.partyMounts.brent) {
        this.partyMounts.brent = cloneMountData(mSnap.partyMounts.brent);
      }
      if (mSnap.partyMounts.path && !this.partyMounts.path) {
        this.partyMounts.path = cloneMountData(mSnap.partyMounts.path);
      }
      if (mSnap.partyMounts.sullivan) {
        this.partyMounts.sullivan = cloneMountData(mSnap.partyMounts.sullivan);
      }
    }
    if (!this.partyMounts.sullivan || this.partyMounts.sullivan.coat !== 'barley') {
      this.partyMounts.sullivan = {
        uid: 'mount_barley_nick',
        name: 'Barley',
        coat: 'barley',
        coatLabel: 'Cream-and-Taupe Pinto Cob',
        personalityId: 'gentle',
        personality: 'Steadfast & Loyal',
        bio: "Nick's faithful cream-and-taupe pinto cob—steady on every road in Teyrnas, answering only to Nick's hand on the reins.",
        pos: null,
        bondByRider: { sullivan: 160 },
        lockedToMember: 'sullivan',
      };
    }

    // Preserve Sullivan's Astral Remnant unlock & sprite state, while putting Nick in slot 3
    this.sullivanStarlightUnlocked = true;
    this.seenStoryBeats.add('sullivan_starlight_awakened');
    this.seenStoryBeats.add('branwen_home_nick_face_revealed');
    this.seenStoryBeats.add('post_final_battle_m_story_trio');
    this.activePartyBranch = 'brent_path';
    this.quest.nickJoined = true;
    this.quest.sullivanJoined = false;

    this.ownedEquipment.add('nick_amber_war_scythe');
    this.ownedEquipment.add('nick_astral_compass_trinket');
    this.equippedGear.sullivan = {
      weapon: 'nick_amber_war_scythe',
      trinket: 'nick_astral_compass_trinket',
      clockworkTrinket: null,
    };

    gameEvents.emit('mounts:changed');
    this.emitHudUpdate();
    gameEvents.emit('state:changed');
  }

  /**
   * Builds the 6-person Final Battle party layout for the Red Story Starwell Breach,
   * preserving all levels, stats, skills, Advanced Jobs, gear, and items earned by
   * Brent and Path during Red Story.
   */
  public prepareRedStorySixParty(): void {
    const brentLatest = { ...this.stats };
    const pathLatest = { ...this.companion };
    const prevRoster = this.finalBattleSixRoster;
    const mSnap = this.mStoryPartySnapshot;

    const sullivanStats: CharacterStats = prevRoster?.sullivan
      ? { ...prevRoster.sullivan }
      : {
          ...this.sullivan,
          name: 'Sullivan',
        };
    const pemStats: CharacterStats = prevRoster?.pemberton
      ? { ...prevRoster.pemberton }
      : this.llewPartySnapshot?.pemberton
        ? { ...this.llewPartySnapshot.pemberton }
        : {
            ...INITIAL_STATS,
            name: 'Pemberton',
            level: Math.max(20, brentLatest.level),
            hp: 310,
            maxHp: 310,
            mp: 85,
            maxMp: 85,
            sp: 100,
            maxSp: 100,
            atk: 52,
            def: 32,
          };
    const orionStats: CompanionStats = prevRoster?.orion
      ? { ...prevRoster.orion }
      : { ...this.getMergedOrionStats() };
    const hawkeStats: SullivanStats = prevRoster?.hawke
      ? { ...prevRoster.hawke }
      : { ...this.getMergedHawkeStats() };

    this.stats = brentLatest;
    this.companion = pathLatest;
    this.sullivan = sullivanStats;
    this.mergedOrion = orionStats;
    this.mergedHawke = hawkeStats;

    this.finalBattleSixRoster = {
      sullivan: { ...sullivanStats },
      pemberton: { ...pemStats },
      brent: { ...brentLatest },
      path: { ...pathLatest },
      orion: { ...orionStats },
      hawke: { ...hawkeStats },
    };

    this.sullivanStarlightUnlocked = true;
    this.seenStoryBeats.add('sullivan_starlight_awakened');
    this.seenStoryBeats.add('m_story_started');
    this.seenStoryBeats.add('red_story_six_party_ready');
    this.seenStoryBeats.delete('post_final_battle_m_story_trio');
    this.activePartyBranch = 'brent_path';
    this.quest.sullivanJoined = true;
    this.quest.nickJoined = false;
    this.emitHudUpdate();
    gameEvents.emit('state:changed');
  }

  public setFinalBattleDebugLevel20(): void {
    const lv20Xp = GameStateStore.xpForNextLevel(20);
    const boostToLv20 = <T extends { level: number; maxHp: number; hp: number; maxMp: number; mp: number; maxSp?: number; sp?: number; atk: number; def: number; nextXp?: number; xp?: number; healPower?: number; resonancePower?: number }>(
      u: T,
      minHp: number,
      minMp: number,
      minSp: number,
      minAtk: number,
      minDef: number
    ): T => {
      const delta = Math.max(0, 20 - (u.level || 1));
      u.level = 20;
      u.xp = 0;
      u.nextXp = lv20Xp;
      u.maxHp = Math.max(minHp, u.maxHp + delta * 14);
      u.hp = u.maxHp;
      u.maxMp = Math.max(minMp, u.maxMp + delta * 5);
      u.mp = u.maxMp;
      if (typeof u.maxSp === 'number') {
        u.maxSp = Math.max(minSp, u.maxSp + delta * 3);
        u.sp = u.maxSp;
      }
      u.atk = Math.max(minAtk, u.atk + delta * 3);
      u.def = Math.max(minDef, u.def + delta * 2);
      if (typeof u.healPower === 'number' && u.healPower > 0) {
        u.healPower = Math.max(44, u.healPower + delta * 3);
      }
      if (typeof u.resonancePower === 'number') {
        u.resonancePower = Math.max(64, u.resonancePower + delta * 4);
      }
      return u;
    };

    if (!this.isMergedStoryActive()) {
      this.startMergedStory();
    }
    this.ensureMergedBrotherStats();

    const legendaryGearIds = [
      'memory_echo_rapier',
      'memory_lantern_staff',
      'memory_reaver_war_axe',
      'memory_oath_greatsword',
      'memory_vigil_signet',
      'memory_choir_pendant',
      'memory_starlight_brooch',
      'memory_aegis_crest',
      'memory_unbroken_locket',
      'memory_pemberton_rapiers',
      'memory_sullivan_focus',
    ];
    for (const id of legendaryGearIds) {
      this.ownedEquipment.add(id);
    }

    // Unlock Lv. 20 player skills, spellbooks, wards, and advanced jobs
    for (const w of ['ember_ward', 'briar_aegis', 'frost_aegis', 'storm_banish', 'solaris_mirror'] as const) {
      this.learnedHunterWards.add(w);
    }
    for (const sb of [
      'spellbook_tidal_mending',
      'spellbook_hearth_renewal',
      'spellbook_dawnfire_judgment',
      'spellbook_astral_cataclysm',
    ] as const) {
      this.recoveredSpellbooks.add(sb);
    }
    this.silverLungeRank = 3;
    this.oakbreakerRank = 3;
    this.llewSkillRanks = {
      pemMelee: 3,
      pemMorale: 3,
      pemBanner: 3,
      orionMelee: 3,
      orionSecondWind: 3,
      hawkeMelee: 3,
      hawkeGrit: 3,
    };
    this.advancedJobs.brent.unlocked = true;
    this.advancedJobs.brent.activeJob = 'ward_marshal';
    this.advancedJobs.path.unlocked = true;
    this.advancedJobs.path.activeJob = 'dawnbringer';

    const orionGear = { weapon: 'memory_reaver_war_axe', trinket: 'memory_vigil_signet', clockworkTrinket: null };
    const hawkeGear = { weapon: 'memory_oath_greatsword', trinket: 'memory_starlight_brooch', clockworkTrinket: null };
    const brentGear = { weapon: 'memory_echo_rapier', trinket: 'memory_starlight_brooch', clockworkTrinket: null };
    const pathGear = { weapon: 'memory_lantern_staff', trinket: 'memory_choir_pendant', clockworkTrinket: null };
    const sullivanGear = { weapon: 'memory_sullivan_focus', trinket: 'memory_unbroken_locket', clockworkTrinket: null };
    const pembertonGear = { weapon: 'memory_pemberton_rapiers', trinket: 'memory_aegis_crest', clockworkTrinket: null };

    this.mergedOrionGear = { ...orionGear };
    this.mergedHawkeGear = { ...hawkeGear };

    // Ensure M-Story snapshot has Brent, Path, Orion, Hawke at Level 20 + legendary gear
    if (this.mStoryPartySnapshot) {
      boostToLv20(this.mStoryPartySnapshot.stats, 285, 102, 96, 74, 44);
      boostToLv20(this.mStoryPartySnapshot.companion, 255, 138, 76, 58, 36);
      if (this.mStoryPartySnapshot.mergedOrion) {
        boostToLv20(this.mStoryPartySnapshot.mergedOrion, 305, 84, 100, 78, 46);
      }
      if (this.mStoryPartySnapshot.mergedHawke) {
        boostToLv20(this.mStoryPartySnapshot.mergedHawke, 275, 96, 92, 75, 42);
      }
      this.mStoryPartySnapshot.equippedGear = {
        brent: { ...brentGear },
        path: { ...pathGear },
        sullivan: { ...sullivanGear },
      };
      this.mStoryPartySnapshot.mergedOrionGear = { ...orionGear };
      this.mStoryPartySnapshot.mergedHawkeGear = { ...hawkeGear };
      this.mStoryPartySnapshot.silverLungeRank = 3;
      this.mStoryPartySnapshot.oakbreakerRank = 3;
      this.mStoryPartySnapshot.llewSkillRanks = { ...this.llewSkillRanks };
    } else {
      boostToLv20(this.stats, 285, 102, 96, 74, 44);
      boostToLv20(this.companion, 255, 138, 76, 58, 36);
      if (this.mergedOrion) boostToLv20(this.mergedOrion, 305, 84, 100, 78, 46);
      if (this.mergedHawke) boostToLv20(this.mergedHawke, 275, 96, 92, 75, 42);
    }

    this.activateHearthguardParty();
    // Level Sullivan (slot 1 in Hearthguard) and Pemberton (slot 2 in Hearthguard) to Level 20 + legendary gear
    this.equippedGear.brent = { ...sullivanGear };
    this.equippedGear.path = { ...pembertonGear };
    this.equippedGear.sullivan = { ...sullivanGear };
    boostToLv20(this.stats, 280, 148, 82, 74, 42);
    boostToLv20(this.companion, 290, 98, 98, 76, 43);
    boostToLv20(this.sullivan, 280, 148, 82, 74, 42);
    if (this.mergedOrion) boostToLv20(this.mergedOrion, 305, 84, 100, 78, 46);
    if (this.mergedHawke) boostToLv20(this.mergedHawke, 275, 96, 92, 75, 42);

    this.sullivanStarlightUnlocked = true;
    this.seenStoryBeats.add('sullivan_starlight_awakened');
    this.seenStoryBeats.add('pemberton_crimson_transformed');
    this.emitHudUpdate();
  }

  /**
   * Debug helper: prepares the Hearthguard Trio (Sullivan, Pemberton, Lady Elenora)
   * at Level 20 with all Hidden Way 2 (sunken_cloister_part2) legendary gear,
   * clears all normal enemies in Hidden Way 2, and leaves both bosses open to test.
   */
  public prepareHiddenWay2BossTest(): void {
    const lv20Xp = GameStateStore.xpForNextLevel(20);
    const boostToLv20 = <
      T extends {
        level: number;
        maxHp: number;
        hp: number;
        maxMp: number;
        mp: number;
        maxSp?: number;
        sp?: number;
        atk: number;
        def: number;
        nextXp?: number;
        xp?: number;
        healPower?: number;
        resonancePower?: number;
      },
    >(
      u: T,
      minHp: number,
      minMp: number,
      minSp: number,
      minAtk: number,
      minDef: number
    ): T => {
      const delta = Math.max(0, 20 - (u.level || 1));
      u.level = 20;
      u.xp = 0;
      u.nextXp = lv20Xp;
      u.maxHp = Math.max(minHp, u.maxHp + delta * 14);
      u.hp = u.maxHp;
      u.maxMp = Math.max(minMp, u.maxMp + delta * 5);
      u.mp = u.maxMp;
      if (typeof u.maxSp === 'number') {
        u.maxSp = Math.max(minSp, u.maxSp + delta * 3);
        u.sp = u.maxSp;
      }
      u.atk = Math.max(minAtk, u.atk + delta * 3);
      u.def = Math.max(minDef, u.def + delta * 2);
      if (typeof u.healPower === 'number' && u.healPower > 0) {
        u.healPower = Math.max(44, u.healPower + delta * 3);
      }
      if (typeof u.resonancePower === 'number') {
        u.resonancePower = Math.max(64, u.resonancePower + delta * 4);
      }
      return u;
    };

    if (!this.isMergedStoryActive()) {
      this.startMergedStory();
    }
    this.activateHearthguardParty();

    const hiddenWay2LegendaryIds = [
      'memory_pemberton_rapiers',
      'memory_sullivan_focus',
      'memory_lady_llew_pistols',
      'memory_choir_pendant',
      'memory_starlight_brooch',
      'memory_aegis_crest',
      'memory_vigil_signet',
    ];
    for (const id of hiddenWay2LegendaryIds) {
      this.ownedEquipment.add(id);
    }

    // Hearthguard Trio gear slots: brent = Sullivan, path = Pemberton, sullivan = Lady Elenora
    this.equippedGear.brent = { weapon: 'memory_sullivan_focus', trinket: 'memory_choir_pendant', clockworkTrinket: null };
    this.equippedGear.path = { weapon: 'memory_pemberton_rapiers', trinket: 'memory_aegis_crest', clockworkTrinket: null };
    this.equippedGear.sullivan = { weapon: 'memory_lady_llew_pistols', trinket: 'memory_vigil_signet', clockworkTrinket: null };

    boostToLv20(this.stats, 280, 148, 82, 74, 42);
    boostToLv20(this.companion, 290, 98, 98, 76, 43);
    boostToLv20(this.sullivan, 275, 118, 92, 75, 41);

    this.sullivanStarlightUnlocked = false;
    this.sullivanVeiledUnlocked = true;
    this.quest.sullivanJoined = true;
    this.seenStoryBeats.delete('sullivan_starlight_awakened');
    this.seenStoryBeats.add('stronghold_armory_hearthguard_geared');

    const clearedNormalSpawns = [
      'cloister2_desc_1',
      'cloister2_bastion_1',
      'cloister2_bastion_2',
      'cloister2_script_1',
      'cloister2_script_2',
      'cloister2_wwalk_1',
      'cloister2_gal_1',
      'cloister2_ewalk_1',
      'cloister2_west_1',
      'cloister2_east_1',
      'cloister2_wnave_1',
      'cloister2_wnave_2',
      'cloister2_atr_1',
      'cloister2_enave_1',
      'cloister2_enave_2',
      'cloister2_vest_1',
      'cloister2_vest_2',
    ];
    for (const spawnId of clearedNormalSpawns) {
      this.defeatedSpawnIds.add(spawnId);
    }

    // Leave both Hidden Way 2 mini-bosses open to test
    this.defeatedSpawnIds.delete('cloister2_boss_younger_gray');
    this.defeatedSpawnIds.delete('cloister2_boss_younger_nick');
    this.seenStoryBeats.delete('cloister2_gray_defeated');
    this.seenStoryBeats.delete('cloister2_nick_defeated');
    this.seenStoryBeats.delete('cloister2_central_opened');
    this.seenStoryBeats.add('cloister2_oath_lantern_1_lit');
    this.seenStoryBeats.add('cloister2_oath_lantern_2_lit');
    this.seenStoryBeats.add('cloister2_oath_lantern_3_lit');
    this.seenStoryBeats.add('cloister2_oath_lanterns_complete');

    this.emitHudUpdate();
  }

  public getPembertonSovereignMount(): TamedMountData {
    return createLlewBondedMounts().brent!;
  }

  public isPembertonAbsent(): boolean {
    return (
      this.isLlewPartyActive() &&
      (this.seenStoryBeats.has('llew_pemberton_taken') ||
        this.seenStoryBeats.has('llew_story_pemberton_taken') ||
        this.seenStoryBeats.has('llew_story_completed') ||
        this.seenStoryBeats.has('llew_story_owen_asked_gray') ||
        this.seenStoryBeats.has('llew_stronghold_found'))
    );
  }

  public isHawkeTravelOutfitActive(): boolean {
    return this.isLlewPartyActive() && this.seenStoryBeats.has('llew_story_morning_adventure_wear');
  }

  public hasCompletedLlewStory(): boolean {
    if (
      this.seenStoryBeats.has('m_story_started') ||
      this.seenStoryBeats.has('llew_story_completed') ||
      this.seenStoryBeats.has('llew_story_pemberton_taken') ||
      this.seenStoryBeats.has('llew_pemberton_taken')
    ) {
      return true;
    }
    const llewBeats = this.llewPartySnapshot?.seenStoryBeats;
    if (Array.isArray(llewBeats)) {
      return (
        llewBeats.includes('llew_story_completed') ||
        llewBeats.includes('llew_story_pemberton_taken') ||
        llewBeats.includes('llew_pemberton_taken')
      );
    }
    return false;
  }

  public hasCompletedBStory(): boolean {
    if (
      this.seenStoryBeats.has('m_story_started') ||
      this.seenStoryBeats.has('stronghold_nick_gray_meeting_seen') ||
      this.seenStoryBeats.has('coast_stronghold_unsealed')
    ) {
      return true;
    }
    const brentBeats = this.brentPartySnapshot?.seenStoryBeats;
    if (Array.isArray(brentBeats)) {
      return (
        brentBeats.includes('stronghold_nick_gray_meeting_seen') ||
        brentBeats.includes('coast_stronghold_unsealed')
      );
    }
    return false;
  }

  public isMergedStoryActive(): boolean {
    return (
      this.seenStoryBeats.has('m_story_started') &&
      this.activePartyBranch !== 'hearthguard_trio' &&
      !this.seenStoryBeats.has('post_final_battle_m_story_trio')
    );
  }

  /**
   * Saves Brent, Path, Orion, and Hawke's full M Story state cleanly into mStoryPartySnapshot
   * and forms the Stronghold Part 2 Hearthguard 3-person party:
   *   Slot 1 (stats): Sullivan
   *   Slot 2 (companion): Pemberton Llew (Hearthguard / Crimson Duelist)
   *   Slot 3 (sullivan): Lady Elenora Llew (Dual Pistols)
   */
  public activateHearthguardParty(): void {
    if (this.activePartyBranch === 'hearthguard_trio') return;

    // Save Brent, Path, Orion, and Hawke's full M Story state cleanly so it can be restored later
    const mSnap = this.serialize();
    mSnap.brentPartySnapshot = null;
    mSnap.llewPartySnapshot = null;
    mSnap.mStoryPartySnapshot = null;
    mSnap.activePartyBranch = 'brent_path';
    this.mStoryPartySnapshot = JSON.parse(JSON.stringify(mSnap)) as SaveData;

    // Pull Pemberton's exact preserved L Story level, stats, and equipment from when Gray took him in the Sunken Starwell
    const llewSnap = this.llewPartySnapshot ?? null;
    const savedPem = llewSnap?.stats ?? null;
    const savedPemGear = llewSnap?.equippedGear?.brent ?? null;

    this.activePartyBranch = 'hearthguard_trio';
    this.seenStoryBeats.add('hearthguard_trio_active');
    this.seenStoryBeats.delete('pemberton_crimson_transformed');
    this.sullivanVeiledUnlocked = true;
    this.quest.sullivanJoined = true;

    // Isolate the Part 2 Hearthguard party's inventory completely from Brent, Path, Orion, and Hawke's gear/items/Legendaries
    // (their full inventory & Legendaries remain safely preserved inside this.mStoryPartySnapshot).
    this.ownedEquipment = new Set();
    this.ingredients = { moonleaf: 0, mushroom: 0, briarberry: 0, fish: 0 };
    this.monsterIngredients = cloneDefaultMonsterIngredients();
    this.salvage = { brass_gears: 0, coiled_springs: 0, cut_lenses: 0, iron_rivets: 0 };
    this.battleGadgets = {
      gadget_flash_bomb: 0,
      gadget_mend_capsule: 0,
      gadget_arc_snare: 0,
      gadget_smoke_canister: 0,
    };
    this.restorativePotions = cloneDefaultRestorativePotions();
    this.weaponMods = {};
    this.weaponImbues = {};
    this.honeyedOatTreats = 0;
    this.silverRibbons = 0;
    this.activeMealBuff = null;
    this.activeAlchemyBuff = null;
    this.activeTarotPerk = null;

    // Preserve only Pemberton's own weapon mods/imbues from before he was taken (if any)
    if (savedPemGear?.weapon) {
      if (llewSnap?.weaponMods?.[savedPemGear.weapon]) {
        this.weaponMods[savedPemGear.weapon] = llewSnap.weaponMods[savedPemGear.weapon];
      }
      if (llewSnap?.weaponImbues?.[savedPemGear.weapon]) {
        this.weaponImbues[savedPemGear.weapon] = llewSnap.weaponImbues[savedPemGear.weapon];
      }
    }

    // Slot 1: Sullivan — Level 18 Veiled Mystic with Lv. 18 stats & focus + separate Hearthguard supplies
    const sulLv = 18;
    const sulMaxHp = 248;
    const sulMaxMp = 126;
    this.stats = {
      ...this.stats,
      level: sulLv,
      hp: sulMaxHp,
      maxHp: sulMaxHp,
      mp: sulMaxMp,
      maxMp: sulMaxMp,
      sp: 72,
      maxSp: 72,
      atk: 40,
      def: 23,
      coin: 150,
      monsterCoins: 0,
      potions: 5,
      revivalTonics: 3,
    };
    this.ownedEquipment.add('sullivan_indigo_hearth_focus');
    this.ownedEquipment.add('sullivan_veiled_resonance_charm');
    this.equippedGear.brent = {
      weapon: 'sullivan_indigo_hearth_focus',
      trinket: 'sullivan_veiled_resonance_charm',
      clockworkTrinket: null,
    };

    // Slot 2: Pemberton Llew — exact preserved level, stats, and gear from the end of L Story
    const pemLv = savedPem?.level ?? Math.max(16, this.rivalBrothers.pemberton.level || 18);
    const pemMaxHp = savedPem?.maxHp ?? Math.max(255, 140 + (pemLv - 1) * 7.5);
    const pemMaxMp = savedPem?.maxMp ?? Math.max(76, 40 + (pemLv - 1) * 2.2);
    const pemMaxSp = savedPem?.maxSp ?? 75;
    this.companion = {
      ...this.companion,
      name: 'Pemberton Llew',
      level: pemLv,
      xp: savedPem?.xp ?? 0,
      nextXp: savedPem?.nextXp ?? Math.round(100 + pemLv * 55),
      hp: pemMaxHp,
      maxHp: pemMaxHp,
      mp: pemMaxMp,
      maxMp: pemMaxMp,
      sp: pemMaxSp,
      maxSp: pemMaxSp,
      atk: savedPem?.atk ?? Math.max(42, 20 + Math.round(pemLv * 1.4)),
      def: savedPem?.def ?? Math.max(24, 11 + Math.round(pemLv * 0.75)),
      healPower: Math.max(36, 18 + Math.round(pemLv * 1.05)),
    };
    if (savedPemGear?.weapon) this.ownedEquipment.add(savedPemGear.weapon);
    if (savedPemGear?.trinket) this.ownedEquipment.add(savedPemGear.trinket);
    if (savedPemGear?.clockworkTrinket) this.ownedEquipment.add(savedPemGear.clockworkTrinket);
    this.equippedGear.path = {
      weapon: savedPemGear?.weapon ?? 'llew_crimson_dueling_rapiers',
      trinket: savedPemGear?.trinket ?? 'llew_noble_duelist_cape',
      clockworkTrinket: savedPemGear?.clockworkTrinket ?? null,
    };
    if (this.equippedGear.path.weapon) this.ownedEquipment.add(this.equippedGear.path.weapon);
    if (this.equippedGear.path.trinket) this.ownedEquipment.add(this.equippedGear.path.trinket);

    // Slot 3: Lady Elenora Llew — Level 18 Aristocrat Sharpshooter (Dual Pistols equipped at Stronghold Armory)
    const ladyLv = 18;
    const ladyMaxHp = 232;
    const ladyMaxMp = 104;
    this.sullivan = {
      ...this.sullivan,
      name: 'Lady Elenora Llew',
      level: ladyLv,
      hp: ladyMaxHp,
      maxHp: ladyMaxHp,
      mp: ladyMaxMp,
      maxMp: ladyMaxMp,
      sp: 75,
      maxSp: 75,
      atk: 42,
      def: 21,
    };
    this.ownedEquipment.add('llew_silver_dueling_pistols');
    this.equippedGear.sullivan = {
      weapon: 'llew_silver_dueling_pistols',
      trinket: null,
      clockworkTrinket: null,
    };

    this.resolve = { brent: 0, path: 0, sullivan: 0 };
    this.emitHudUpdate();
    void this.saveNow();
  }

  /**
   * Called during the Stronghold Armory sequence when Pemberton retrieves his gear
   * and Lady Llew selects & auto-equips her Silver-Chased Dual Pistols and Markswoman Monocle.
   */
  public equipStrongholdArmoryGear(): void {
    this.ownedEquipment.add('llew_silver_dueling_pistols');
    this.ownedEquipment.add('llew_markswoman_monocle');
    if (this.isHearthguardPartyActive() && !this.equippedGear.brent?.trinket) {
      this.ownedEquipment.add('sullivan_veiled_resonance_charm');
      this.equippedGear.brent = {
        weapon: this.equippedGear.brent?.weapon ?? 'sullivan_indigo_hearth_focus',
        trinket: 'sullivan_veiled_resonance_charm',
        clockworkTrinket: this.equippedGear.brent?.clockworkTrinket ?? null,
      };
    }
    this.equippedGear.sullivan = {
      weapon: 'llew_silver_dueling_pistols',
      trinket: 'llew_markswoman_monocle',
      clockworkTrinket: this.equippedGear.sullivan?.clockworkTrinket ?? null,
    };
    this.seenStoryBeats.add('stronghold_armory_hearthguard_geared');
    this.emitHudUpdate();
    void this.saveNow();
  }

  /**
   * Restores Brent, Path, Orion, and Hawke's saved M Story party cleanly from mStoryPartySnapshot.
   */
  public restoreMergedStoryParty(): void {
    if (this.activePartyBranch !== 'hearthguard_trio' || !this.mStoryPartySnapshot) return;
    const snap = JSON.parse(JSON.stringify(this.mStoryPartySnapshot)) as SaveData;
    const preservedBeats = new Set(this.seenStoryBeats);
    const preservedDefeated = new Set(this.defeatedSpawnIds);
    this.applySaveData(snap);
    preservedBeats.forEach((b) => this.seenStoryBeats.add(b));
    preservedDefeated.forEach((d) => this.defeatedSpawnIds.add(d));
    this.activePartyBranch = 'brent_path';
    this.mStoryPartySnapshot = null;
    this.emitHudUpdate();
    void this.saveNow();
  }

  public mergedOrionMount: TamedMountData | null = null;
  public mergedHawkeMount: TamedMountData | null = null;
  public mergedOrion: CompanionStats | null = null;
  public mergedHawke: SullivanStats | null = null;

  public ensureMergedBrotherMounts(): void {
    const defaults = createLlewBondedMounts();
    if (!this.mergedOrionMount) {
      const snapOrion = this.llewPartySnapshot?.partyMounts?.path ?? null;
      this.mergedOrionMount = cloneMountData(snapOrion) ?? cloneMountData(defaults.path);
    }
    if (!this.mergedHawkeMount) {
      const snapHawke = this.llewPartySnapshot?.partyMounts?.sullivan ?? null;
      this.mergedHawkeMount = cloneMountData(snapHawke) ?? cloneMountData(defaults.sullivan);
    }
  }

  public mergedOrionGear: { weapon: string | null; trinket: string | null; clockworkTrinket?: string | null } = {
    weapon: null,
    trinket: null,
    clockworkTrinket: null,
  };
  public mergedHawkeGear: { weapon: string | null; trinket: string | null; clockworkTrinket?: string | null } = {
    weapon: null,
    trinket: null,
    clockworkTrinket: null,
  };

  public ensureMergedBrotherStats(): void {
    const llewSnap = this.llewPartySnapshot;
    if (!this.mergedOrion) {
      const snap = llewSnap?.companion;
      if (snap) {
        this.mergedOrion = { ...snap, name: 'Orion Llew' };
      } else {
        const lv = Math.max(18, this.stats.level);
        this.mergedOrion = {
          name: 'Orion Llew',
          level: lv,
          xp: 0,
          nextXp: GameStateStore.xpForNextLevel(lv),
          hp: Math.max(210, this.rivalBrothers.orion.maxHp),
          maxHp: Math.max(210, this.rivalBrothers.orion.maxHp),
          mp: 62,
          maxMp: 62,
          sp: 82,
          maxSp: 82,
          atk: Math.max(38, this.stats.atk + 4),
          def: Math.max(26, this.stats.def + 3),
          healPower: 0,
        };
      }
    }
    if (!this.mergedHawke) {
      const snap = llewSnap?.sullivan;
      if (snap) {
        this.mergedHawke = { ...snap, name: 'Hawke Llew' };
      } else {
        const lv = Math.max(18, this.stats.level);
        this.mergedHawke = {
          name: 'Hawke Llew',
          level: lv,
          xp: 0,
          nextXp: GameStateStore.xpForNextLevel(lv),
          hp: Math.max(185, this.rivalBrothers.hawke.maxHp),
          maxHp: Math.max(185, this.rivalBrothers.hawke.maxHp),
          mp: 68,
          maxMp: 68,
          sp: 78,
          maxSp: 78,
          atk: Math.max(36, this.stats.atk + 3),
          def: Math.max(22, this.stats.def + 1),
          resonancePower: 28,
        };
      }
    }
    if (llewSnap?.equippedGear?.path && !this.mergedOrionGear.weapon && !this.mergedOrionGear.trinket) {
      this.mergedOrionGear = { ...llewSnap.equippedGear.path };
    }
    if (llewSnap?.equippedGear?.sullivan && !this.mergedHawkeGear.weapon && !this.mergedHawkeGear.trinket) {
      this.mergedHawkeGear = { ...llewSnap.equippedGear.sullivan };
    }
    if (!this.mergedOrionGear.weapon) {
      this.mergedOrionGear.weapon = 'iron_cleaver_war_axe';
    }
    if (!this.mergedHawkeGear.weapon) {
      this.mergedHawkeGear.weapon = 'knight_broad_greatsword';
    }
    if (llewSnap?.llewSkillRanks) {
      for (const [k, v] of Object.entries(llewSnap.llewSkillRanks)) {
        const key = k as keyof LlewSkillRankMap;
        if (typeof v === 'number' && v > (this.llewSkillRanks[key] ?? 0)) {
          this.llewSkillRanks[key] = v;
        }
      }
    }
  }

  public getMergedBrotherGear(bro: 'orion' | 'hawke'): {
    weapon: string | null;
    trinket: string | null;
    clockworkTrinket?: string | null;
  } {
    this.ensureMergedBrotherStats();
    return bro === 'orion' ? this.mergedOrionGear : this.mergedHawkeGear;
  }

  public getMergedBrotherSpeedBonus(bro: 'orion' | 'hawke'): number {
    const gear = this.getMergedBrotherGear(bro);
    let bonus = 0;
    for (const id of [gear.weapon, gear.trinket, gear.clockworkTrinket ?? null]) {
      const stats = bro === 'orion' ? this.getMergedOrionStats() : this.getMergedHawkeStats();
      const def = this.getEquipmentDef(id);
      const effSpd = this.getEffectiveEquipmentStats(def, stats.level).speedBonus;
      if (effSpd) bonus += effSpd;
    }
    return bonus;
  }

  public canMergedBrotherEquipItem(bro: 'orion' | 'hawke', item: EquipmentItemDefinition): boolean {
    if (item.slot === 'trinket' || item.slot === 'clockwork_trinket') {
      if (item.allowedMembers && item.allowedMembers.length > 0) {
        return item.allowedMembers.includes(bro) || item.allowedMembers.includes(bro === 'orion' ? 'path' : 'sullivan');
      }
      return true;
    }
    if (item.slot === 'weapon') {
      if (bro === 'orion') return item.weaponClass === 'war_axe' || item.allowedMembers?.includes('orion') === true;
      return item.weaponClass === 'greatsword' || item.allowedMembers?.includes('hawke') === true;
    }
    return false;
  }

  public getMergedBrotherHoldingWeapon(weaponId: string): 'orion' | 'hawke' | null {
    if (!this.isMergedStoryActive() || this.isLlewPartyActive()) return null;
    if (this.getMergedBrotherGear('orion').weapon === weaponId) return 'orion';
    if (this.getMergedBrotherGear('hawke').weapon === weaponId) return 'hawke';
    return null;
  }

  public isWeaponEligibleForActiveParty(item: EquipmentItemDefinition): boolean {
    if (item.slot !== 'weapon') return false;
    if (this.isLlewPartyActive()) {
      return (
        item.allowedMembers.some((m) => m === 'pemberton' || m === 'orion' || m === 'hawke') ||
        item.storyArcGated === 'llew_brothers'
      );
    }
    if (this.isMergedStoryActive()) {
      return (
        item.allowedMembers.some((m) => this.isMemberInActiveParty(m)) ||
        this.canMergedBrotherEquipItem('orion', item) ||
        this.canMergedBrotherEquipItem('hawke', item)
      );
    }
    return item.allowedMembers.some((m) => this.isMemberInActiveParty(m)) && item.storyArcGated !== 'llew_brothers';
  }

  public applyMergedBrotherBonusDelta(
    bro: 'orion' | 'hawke',
    bonus: { atkBonus?: number; defBonus?: number; maxHpBonus?: number; maxMpBonus?: number } | null,
    sign: 1 | -1
  ): void {
    if (!bonus) return;
    const stats = bro === 'orion' ? this.getMergedOrionStats() : this.getMergedHawkeStats();
    const dAtk = (bonus.atkBonus ?? 0) * sign;
    const dDef = (bonus.defBonus ?? 0) * sign;
    const dHp = (bonus.maxHpBonus ?? 0) * sign;
    const dMp = (bonus.maxMpBonus ?? 0) * sign;
    stats.atk = Math.max(1, stats.atk + dAtk);
    stats.def = Math.max(0, stats.def + dDef);
    stats.maxHp = Math.max(20, stats.maxHp + dHp);
    stats.hp = Math.min(stats.maxHp, Math.max(1, stats.hp + Math.max(0, dHp)));
    stats.maxMp = Math.max(10, stats.maxMp + dMp);
    stats.mp = Math.min(stats.maxMp, Math.max(0, stats.mp + Math.max(0, dMp)));
  }

  public applyMergedBrotherGearDelta(
    bro: 'orion' | 'hawke',
    oldItem: EquipmentItemDefinition | null,
    newItem: EquipmentItemDefinition | null
  ): void {
    const oldImbue = oldItem?.slot === 'weapon' ? this.getWeaponImbue(oldItem.id) : null;
    const newImbue = newItem?.slot === 'weapon' ? this.getWeaponImbue(newItem.id) : null;
    const oldMod = oldItem?.slot === 'weapon' ? this.getWeaponMod(oldItem.id) : null;
    const newMod = newItem?.slot === 'weapon' ? this.getWeaponMod(newItem.id) : null;
    const stats = bro === 'orion' ? this.getMergedOrionStats() : this.getMergedHawkeStats();
    const oldEff = this.getEffectiveEquipmentStats(oldItem, stats.level);
    const newEff = this.getEffectiveEquipmentStats(newItem, stats.level);
    const dAtk =
      newEff.atkBonus +
      (newImbue?.atkBonus ?? 0) +
      (newMod?.atkBonus ?? 0) -
      (oldEff.atkBonus + (oldImbue?.atkBonus ?? 0) + (oldMod?.atkBonus ?? 0));
    const dDef =
      newEff.defBonus +
      (newImbue?.defBonus ?? 0) +
      (newMod?.defBonus ?? 0) -
      (oldEff.defBonus + (oldImbue?.defBonus ?? 0) + (oldMod?.defBonus ?? 0));
    const dHp =
      newEff.maxHpBonus +
      (newImbue?.maxHpBonus ?? 0) +
      (newMod?.maxHpBonus ?? 0) -
      (oldEff.maxHpBonus + (oldImbue?.maxHpBonus ?? 0) + (oldMod?.maxHpBonus ?? 0));
    const dMp =
      newEff.maxMpBonus +
      (newImbue?.maxMpBonus ?? 0) +
      (newMod?.maxMpBonus ?? 0) -
      (oldEff.maxMpBonus + (oldImbue?.maxMpBonus ?? 0) + (oldMod?.maxMpBonus ?? 0));
    stats.atk = Math.max(1, stats.atk + dAtk);
    stats.def = Math.max(0, stats.def + dDef);
    stats.maxHp = Math.max(20, stats.maxHp + dHp);
    stats.hp = Math.min(stats.maxHp, Math.max(1, stats.hp + Math.max(0, dHp)));
    stats.maxMp = Math.max(10, stats.maxMp + dMp);
    stats.mp = Math.min(stats.maxMp, Math.max(0, stats.mp + Math.max(0, dMp)));
  }

  public equipMergedBrotherItem(bro: 'orion' | 'hawke', itemId: string): boolean {
    const item = this.getEquipmentDef(itemId);
    if (!item || !this.canMergedBrotherEquipItem(bro, item)) return false;
    const gear = this.getMergedBrotherGear(bro);
    const otherBro: 'orion' | 'hawke' = bro === 'orion' ? 'hawke' : 'orion';
    const otherGear = this.getMergedBrotherGear(otherBro);

    // Unequip from Brent/Path/Sullivan if currently worn by them
    const partyHolder = this.isItemEquipped(itemId);
    if (partyHolder) {
      if (item.slot === 'trinket') this.unequipTrinket(partyHolder);
      else if (item.slot === 'clockwork_trinket') this.unequipClockworkTrinket(partyHolder);
    }
    // Unequip from the other Llew brother if currently worn by them
    if (item.slot === 'trinket' && otherGear.trinket === itemId) {
      this.applyMergedBrotherGearDelta(otherBro, item, null);
      otherGear.trinket = null;
    } else if (item.slot === 'clockwork_trinket' && otherGear.clockworkTrinket === itemId) {
      this.applyMergedBrotherGearDelta(otherBro, item, null);
      otherGear.clockworkTrinket = null;
    } else if (item.slot === 'weapon' && otherGear.weapon === itemId) {
      this.applyMergedBrotherGearDelta(otherBro, item, null);
      otherGear.weapon = null;
    }

    const slotKey = item.slot === 'clockwork_trinket' ? 'clockworkTrinket' : item.slot;
    const prevDef = this.getEquipmentDef(gear[slotKey] ?? null);
    if (prevDef?.id === item.id) return false;
    gear[slotKey] = item.id;
    this.applyMergedBrotherGearDelta(bro, prevDef, item);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public unequipMergedBrotherSlot(bro: 'orion' | 'hawke', slot: 'trinket' | 'clockwork_trinket'): void {
    const gear = this.getMergedBrotherGear(bro);
    const key = slot === 'clockwork_trinket' ? 'clockworkTrinket' : 'trinket';
    const prevDef = this.getEquipmentDef(gear[key] ?? null);
    if (!prevDef) return;
    gear[key] = null;
    this.applyMergedBrotherGearDelta(bro, prevDef, null);
    this.emitHudUpdate();
    void this.saveNow();
  }

  public autoEquipMergedBrother(bro: 'orion' | 'hawke'): {
    changed: boolean;
    weaponName?: string;
    trinketName?: string;
    clockworkName?: string;
  } {
    const gear = this.getMergedBrotherGear(bro);
    const otherBro: 'orion' | 'hawke' = bro === 'orion' ? 'hawke' : 'orion';
    const otherGear = this.getMergedBrotherGear(otherBro);
    const scoreItem = (it: EquipmentItemDefinition): number =>
      (it.atkBonus ?? 0) * 3.2 +
      (it.defBonus ?? 0) * 2.1 +
      (it.speedBonus ?? 0) * 1.8 +
      (it.maxHpBonus ?? 0) * 0.4 +
      (it.maxMpBonus ?? 0) * 0.45 +
      (it.resolveGainPct ?? 0) * 0.5 -
      (it.isCursed ? 8 : 0);

    const isTakenByOther = (id: string): boolean =>
      Boolean(this.isItemEquipped(id)) ||
      otherGear.weapon === id ||
      otherGear.trinket === id ||
      otherGear.clockworkTrinket === id;

    let changed = false;
    let weaponName: string | undefined;
    let trinketName: string | undefined;
    let clockworkName: string | undefined;

    for (const slot of ['weapon', 'trinket', 'clockwork_trinket'] as const) {
      const key = slot === 'clockwork_trinket' ? 'clockworkTrinket' : slot;
      const curDef = this.getEquipmentDef(gear[key] ?? null);
      const curScore = curDef ? scoreItem(curDef) : -999;
      const candidates = EQUIPMENT_ITEMS.filter(
        (it) =>
          it.slot === slot &&
          this.ownedEquipment.has(it.id) &&
          this.canMergedBrotherEquipItem(bro, it) &&
          (!isTakenByOther(it.id) || gear[key] === it.id)
      );
      let best = curDef;
      let bestScore = curScore;
      for (const cand of candidates) {
        const sc = scoreItem(cand);
        if (sc > bestScore) {
          bestScore = sc;
          best = cand;
        }
      }
      if (best && best.id !== gear[key]) {
        if (this.equipMergedBrotherItem(bro, best.id)) {
          changed = true;
          if (slot === 'weapon') weaponName = best.name;
          else if (slot === 'trinket') trinketName = best.name;
          else clockworkName = best.name;
        }
      }
    }
    return { changed, weaponName, trinketName, clockworkName };
  }

  public getMergedOrionStats(): CompanionStats {
    this.ensureMergedBrotherStats();
    return this.mergedOrion!;
  }

  public getMergedHawkeStats(): SullivanStats {
    this.ensureMergedBrotherStats();
    return this.mergedHawke!;
  }

  public getMergedOrionMount(): TamedMountData {
    this.ensureMergedBrotherMounts();
    return this.mergedOrionMount!;
  }

  public getMergedHawkeMount(): TamedMountData {
    this.ensureMergedBrotherMounts();
    return this.mergedHawkeMount!;
  }

  public startMergedStory(): void {
    if (this.activePartyBranch === 'llew_brothers') {
      this.switchBackToBrentParty();
    }
    this.removeNickFromParty();
    this.mounted = false;
    this.seenStoryBeats.add('m_story_started');
    this.seenStoryBeats.add('stronghold_orion_hawke_arrived');
    this.seenStoryBeats.add('llew_stronghold_convergence_seen');
    this.seenStoryBeats.add('coast_stronghold_unsealed');
    this.ensureMergedBrotherMounts();
    this.ensureMergedBrotherStats();

    // Combine all coin and all inventory (consumables, wearables, reagents, salvage, gadgets) from L Story into shared M Story inventory once
    const llewSnap = this.llewPartySnapshot;
    if (llewSnap && !this.seenStoryBeats.has('m_story_inventory_merged')) {
      this.seenStoryBeats.add('m_story_inventory_merged');
      this.stats.coin += Math.max(0, llewSnap.stats?.coin ?? 0);
      this.stats.monsterCoins = (this.stats.monsterCoins ?? 0) + Math.max(0, llewSnap.stats?.monsterCoins ?? 0);
      this.stats.potions += Math.max(0, llewSnap.stats?.potions ?? 0);
      this.stats.revivalTonics = (this.stats.revivalTonics ?? 0) + Math.max(0, llewSnap.stats?.revivalTonics ?? 0);
      this.honeyedOatTreats = (this.honeyedOatTreats ?? 0) + Math.max(0, llewSnap.honeyedOatTreats ?? 0);
      this.silverRibbons = (this.silverRibbons ?? 0) + Math.max(0, llewSnap.silverRibbons ?? 0);

      if (llewSnap.ingredients) {
        this.ingredients.moonleaf += Math.max(0, llewSnap.ingredients.moonleaf ?? 0);
        this.ingredients.mushroom += Math.max(0, llewSnap.ingredients.mushroom ?? 0);
        this.ingredients.briarberry += Math.max(0, llewSnap.ingredients.briarberry ?? 0);
        this.ingredients.fish += Math.max(0, llewSnap.ingredients.fish ?? 0);
      }
      if (llewSnap.monsterIngredients) {
        for (const [k, v] of Object.entries(llewSnap.monsterIngredients)) {
          const id = k as MonsterIngredientId;
          this.monsterIngredients[id] = (this.monsterIngredients[id] ?? 0) + Math.max(0, v ?? 0);
        }
      }
      if (llewSnap.salvage) {
        for (const [k, v] of Object.entries(llewSnap.salvage)) {
          const id = k as keyof SalvageInventory;
          this.salvage[id] = (this.salvage[id] ?? 0) + Math.max(0, v ?? 0);
        }
      }
      if (llewSnap.battleGadgets) {
        for (const [k, v] of Object.entries(llewSnap.battleGadgets)) {
          const id = k as BattleGadgetId;
          this.battleGadgets[id] = (this.battleGadgets[id] ?? 0) + Math.max(0, v ?? 0);
        }
      }
      if (llewSnap.restorativePotions) {
        for (const [k, v] of Object.entries(llewSnap.restorativePotions)) {
          const id = k as RestorativePotionId;
          this.restorativePotions[id] = (this.restorativePotions[id] ?? 0) + Math.max(0, v ?? 0);
        }
      }
      if (Array.isArray(llewSnap.ownedEquipment)) {
        for (const eqId of llewSnap.ownedEquipment) {
          this.ownedEquipment.add(eqId);
        }
      }
      if (llewSnap.weaponImbues) {
        for (const [wId, imbue] of Object.entries(llewSnap.weaponImbues)) {
          if (!this.weaponImbues[wId]) this.weaponImbues[wId] = imbue;
        }
      }
      if (llewSnap.weaponMods) {
        for (const [wId, mod] of Object.entries(llewSnap.weaponMods)) {
          if (!this.weaponMods[wId]) this.weaponMods[wId] = mod;
        }
      }
    }

    this.emitHudUpdate();
    void this.saveNow();
  }

  private syncRivalBrothersLStorySkills(): void {
    const pemSpec = this.isLlewSkillUnlocked('llew_pem_banner')
      ? this.getLlewSkillSpec('llew_pem_banner')
      : this.getLlewSkillSpec('llew_pem_morale');
    const orionSpec = this.getLlewSkillSpec('llew_orion_second_wind');
    const hawkeSpec = this.getLlewSkillSpec('llew_hawke_grit');

    this.rivalBrothers.pemberton.supportSkillName = pemSpec.shortTitle;
    this.rivalBrothers.pemberton.supportSkillCostWp = pemSpec.costAmount;
    this.rivalBrothers.pemberton.supportSkillDesc = pemSpec.description;

    this.rivalBrothers.orion.supportSkillName = orionSpec.shortTitle;
    this.rivalBrothers.orion.supportSkillCostWp = orionSpec.costAmount;
    this.rivalBrothers.orion.supportSkillDesc = orionSpec.description;

    this.rivalBrothers.hawke.supportSkillName = hawkeSpec.shortTitle;
    this.rivalBrothers.hawke.supportSkillCostWp = hawkeSpec.costAmount;
    this.rivalBrothers.hawke.supportSkillDesc = hawkeSpec.description;
  }

  /**
   * Preserves Brent, Path, and Nick's full party state, inventory, chests, collectables, and quest progress,
   * then switches the active party to Pemberton, Orion, and Hawke with completely separate inventory, skills,
   * overworld chests, and collectables.
   */
  public switchToLlewBrothersPath(brentReturnLocation?: SavedLocation | null): void {
    if (this.activePartyBranch === 'brent_path') {
      const snap = this.serialize();
      snap.brentPartySnapshot = null;
      snap.llewPartySnapshot = null;
      snap.activePartyBranch = 'brent_path';
      if (brentReturnLocation) {
        snap.savedLocation = cloneSavedLocation(brentReturnLocation);
      }
      this.brentPartySnapshot = JSON.parse(JSON.stringify(snap)) as SaveData;
    }

    const preservedBrent = this.brentPartySnapshot
      ? (JSON.parse(JSON.stringify(this.brentPartySnapshot)) as SaveData)
      : null;

    if (this.llewPartySnapshot) {
      const llewSnap = JSON.parse(JSON.stringify(this.llewPartySnapshot)) as SaveData;
      this.applySaveData(llewSnap);
      this.brentPartySnapshot = preservedBrent;
      this.llewPartySnapshot = null;
      this.activePartyBranch = 'llew_brothers';
      this.syncRivalBrothersLStorySkills();
    } else {
      // Fresh L Story start: completely separate inventory, collectables, wearables, consumables, chests, and World Map fog of war
      this.discoveredSites = new Set();
      this.collectedRelics = new Set();
      this.gatheredNodeIds = new Set();
      this.foundBooks = new Set();
      this.returnedBooks = new Set();
      this.acceptedBookQuests = new Set();
      this.recoveredSpellbooks = new Set();
      this.rareFishCaught = new Set();
      this.clearedMiniCrypts = new Set();
      this.exploredMapCells = new Set();
      this.exploredSouthRoadCells = new Set();
      this.exploredSouthCoastCells = new Set();
      this.visitedLocations = new Set();

      // Start L Story's Quest Journal completely fresh & separate from B Story (bounties, side quests, dungeons, notes)
      this.acceptedBounties = new Set();
      this.slainBounties = new Set();
      this.claimedBounties = new Set();
      this.bountyProgress = {};
      this.activeMerchantQuest = null;
      this.clearedDungeons = new Set();
      this.secretBossDefeated = false;
      this.graveyardWardedGraves = new Set();
      this.campfireRests = 0;
      this.mealsCooked = 0;
      this.horseRaceWins = 0;
      this.trackedQuestId = 'main';
      this.trackedQuestManual = false;

      // Clear all carried-over collectables, crafting/tinkering materials, and buffs
      this.ingredients = { moonleaf: 0, mushroom: 0, briarberry: 0, fish: 0 };
      this.monsterIngredients = cloneDefaultMonsterIngredients();
      this.salvage = { brass_gears: 0, coiled_springs: 0, cut_lenses: 0, iron_rivets: 0 };
      this.battleGadgets = {
        gadget_flash_bomb: 0,
        gadget_mend_capsule: 0,
        gadget_arc_snare: 0,
        gadget_smoke_canister: 0,
      };
      this.restorativePotions = cloneDefaultRestorativePotions();
      this.weaponMods = {};
      this.weaponImbues = {};
      this.honeyedOatTreats = 0;
      this.silverRibbons = 0;
      this.activeMealBuff = null;
      this.activeAlchemyBuff = null;
      this.activeTarotPerk = null;

      // Seed L Story starting currency & recovery items (completely separate from B Story's purse & satchel)
      this.stats.coin = 1500;
      this.stats.monsterCoins = 0;
      this.stats.potions = 5;
      this.stats.revivalTonics = 3;

      // Clear B Story skill progressions and initialize L Story skill kit cleanly
      this.learnedHunterWards = new Set();
      this.silverLungeRank = 0;
      this.oakbreakerRank = 0;
      this.sullivanVeiledUnlocked = false;
      this.sullivanStarlightUnlocked = false;
      this.advancedJobs = {
        brent: { trialCompleted: false, activeJob: null, jobs: {} },
        path: { trialCompleted: false, activeJob: null, jobs: {} },
      };
      this.resolve = { brent: 0, path: 0, sullivan: 0 };
      this.llewSkillRanks = { ...DEFAULT_LLEW_SKILL_RANKS };

      // L Story always starts Pemberton, Orion, and Hawke at Level 10 with their Level 10 base gear
      // (Silver-Hilted Dual Rapiers, Heavy Iron War Axe, Tempered Steel Greatsword).
      this.activePartyBranch = 'llew_brothers';
      this.syncRivalBrothersFromCellarParting(10);
      this.syncRivalBrothersLStorySkills();
      this.ownedEquipment = new Set(['duelist_twin_rapiers', 'iron_cleaver_war_axe', 'knight_broad_greatsword']);

      const pem = this.rivalBrothers.pemberton;
      const ori = this.rivalBrothers.orion;
      const hwk = this.rivalBrothers.hawke;
      const lv10NextXp = GameStateStore.xpForNextLevel(10);

      this.stats.level = 10;
      this.stats.xp = 0;
      this.stats.nextXp = lv10NextXp;
      this.stats.maxHp = pem.maxHp;
      this.stats.hp = pem.maxHp;
      this.stats.maxMp = pem.maxMp;
      this.stats.mp = pem.maxMp;
      this.stats.maxSp = 60;
      this.stats.sp = 60;
      this.stats.atk = pem.atk;
      this.stats.def = pem.def;

      this.companion.level = 10;
      this.companion.xp = 0;
      this.companion.nextXp = lv10NextXp;
      this.companion.maxHp = ori.maxHp;
      this.companion.hp = ori.maxHp;
      this.companion.maxMp = ori.maxMp;
      this.companion.mp = ori.maxMp;
      this.companion.maxSp = 60;
      this.companion.sp = 60;
      this.companion.atk = ori.atk;
      this.companion.def = ori.def;

      this.sullivan.level = 10;
      this.sullivan.xp = 0;
      this.sullivan.nextXp = lv10NextXp;
      this.sullivan.maxHp = hwk.maxHp;
      this.sullivan.hp = hwk.maxHp;
      this.sullivan.maxMp = hwk.maxMp;
      this.sullivan.mp = hwk.maxMp;
      this.sullivan.maxSp = 60;
      this.sullivan.sp = 60;
      this.sullivan.atk = hwk.atk;
      this.sullivan.def = hwk.def;

      this.equippedGear = {
        brent: { weapon: '', trinket: null, clockworkTrinket: null },
        path: { weapon: '', trinket: null, clockworkTrinket: null },
        sullivan: { weapon: '', trinket: null, clockworkTrinket: null },
      };
      this.equipItem('brent', 'duelist_twin_rapiers');
      this.equipItem('path', 'iron_cleaver_war_axe');
      this.equipItem('sullivan', 'knight_broad_greatsword');
      this.stats.hp = this.stats.maxHp;
      this.stats.mp = this.stats.maxMp;
      this.companion.hp = this.companion.maxHp;
      this.companion.mp = this.companion.maxMp;
      this.sullivan.hp = this.sullivan.maxHp;
      this.sullivan.mp = this.sullivan.maxMp;

      // Assign permanent, mid-bond (~50%) locked horses for L Story (Sovereign, Ironwood, Cinder)
      this.partyMounts = createLlewBondedMounts();
      this.stabledMounts = [null, null, null, null, null, null];
      this.horseTamingCutsceneSeen = true;

      this.mounted = false;
      this.savedLocation = {
        scene: 'LlewMansionScene',
        mansionRoomId: 'estate_grounds',
        x: 245,
        y: 272,
        facing: 'right',
      };
    }

    this.sanitizeActiveBranchInventory();
    this.emitHudUpdate();
    void this.saveNow();
  }

  /**
   * Preserves L Story's separate chests, collectables, gear, and quest progress, then restores
   * Brent, Path, and Nick's preserved party state from brentPartySnapshot.
   */
  public switchBackToBrentParty(): SavedLocation | null {
    const preservedLlews = JSON.parse(JSON.stringify(this.rivalBrothers)) as Record<RivalBrotherId, RivalBrotherProfile>;
    const preservedCellarLv = this.cellarPartingLevel;

    if (this.activePartyBranch === 'llew_brothers') {
      const llewSnap = this.serialize();
      llewSnap.brentPartySnapshot = null;
      llewSnap.llewPartySnapshot = null;
      llewSnap.activePartyBranch = 'llew_brothers';
      this.llewPartySnapshot = JSON.parse(JSON.stringify(llewSnap)) as SaveData;
    }

    const savedLlewSnap = this.llewPartySnapshot
      ? (JSON.parse(JSON.stringify(this.llewPartySnapshot)) as SaveData)
      : null;

    let returnLoc: SavedLocation | null = null;
    if (this.brentPartySnapshot) {
      const snap = JSON.parse(JSON.stringify(this.brentPartySnapshot)) as SaveData;
      returnLoc = snap.savedLocation ? cloneSavedLocation(snap.savedLocation) : null;
      this.applySaveData(snap);
    }
    this.rivalBrothers = preservedLlews;
    this.cellarPartingLevel = preservedCellarLv;
    this.llewPartySnapshot = savedLlewSnap;
    this.activePartyBranch = 'brent_path';
    this.sanitizeActiveBranchInventory();
    this.emitHudUpdate();
    void this.saveNow();
    return returnLoc ?? this.savedLocation;
  }

  public canMemberEquipItem(memberId: EquipmentMemberId, itemId: string): boolean {
    const def = EQUIPMENT_ITEMS.find((e) => e.id === itemId);
    if (!def) return false;
    if (!def.allowedMembers.includes(memberId)) return false;
    if (def.slot === 'weapon' && def.weaponClass) {
      if (memberId === 'pemberton') return def.weaponClass === 'dual_rapiers';
      if (memberId === 'orion') return def.weaponClass === 'war_axe';
      if (memberId === 'hawke') return def.weaponClass === 'greatsword';
      if (memberId === 'brent') return def.weaponClass === 'rapier';
      if (memberId === 'path') return def.weaponClass === 'staff';
      if (memberId === 'sullivan') return def.weaponClass === 'censer';
    }
    return true;
  }
  private discoverySpeakerIndex = 0;

  public nextDiscoverySpeaker(): 'brent' | 'path' | 'sullivan' {
    const order: Array<'brent' | 'path' | 'sullivan'> = this.quest.sullivanJoined
      ? ['brent', 'path', 'sullivan']
      : ['brent', 'path'];
    const pick = order[this.discoverySpeakerIndex % order.length];
    this.discoverySpeakerIndex = (this.discoverySpeakerIndex + 1) % order.length;
    return pick;
  }
  public sullivanVeiledUnlocked = false;
  public sullivanStarlightUnlocked = false;
  public ambushFallbackTimer = 0;
  public ingredients: IngredientInventory = cloneDefaultIngredients();
  public monsterIngredients: MonsterIngredientInventory = cloneDefaultMonsterIngredients();
  public salvage: SalvageInventory = { brass_gears: 0, coiled_springs: 0, cut_lenses: 0, iron_rivets: 0 };
  public battleGadgets: BattleGadgetInventory = {
    gadget_flash_bomb: 0,
    gadget_mend_capsule: 0,
    gadget_arc_snare: 0,
    gadget_smoke_canister: 0,
  };
  public restorativePotions: RestorativePotionInventory = cloneDefaultRestorativePotions();
  public weaponMods: Record<string, WeaponModId> = {};
  public tinkerRotationOffset = 0;
  public activeMealBuff: ActiveMealBuff | null = null;
  public activeAlchemyBuff: ActiveAlchemyBuff | null = null;
  public weaponImbues: Record<string, WeaponImbueId> = {};
  public alchemyBrews = 0;
  public alchemyXp = 0;
  public hawkeAlchemyBrews = 0;
  public hawkeAlchemyXp = 0;
  public clearedArenaTiers: Set<string> = new Set();
  public activeTarotPerk: ActiveTarotPerk | null = null;
  public silverRibbons = 0;
  public mealsCooked = 0;
  public battlesWon = 0;
  public playTimeSeconds = 0;
  public campfireRests = 0;
  public hasSavedGame = false;
  public activeSlot: SaveSlotId = 1;
  public slotSummaries: SaveSlotSummary[] = SAVE_SLOTS.map((s) => summarizeSaveData(s, null));
  public highScore = 0;
  public activeWardTurns = 0;
  public activeCalmTurns = 0;
  public activeEchoVeilTurns = 0;
  public activeEnemyDrainedTurns = 0;
  public activeSullivanVeiled = false;
  public activeSceneName = 'TitleScene';
  public activeDungeonMap: DungeonFloorMapData | null = null;
  public dungeonExploredCells: Record<string, Set<number>> = {};
  public partyMounts: Record<PartyMemberId, TamedMountData | null> = {
    brent: null,
    path: null,
    sullivan: null,
  };
  public stabledMounts: Array<TamedMountData | null> = Array.from({ length: STABLE_STALL_COUNT }, () => null);
  private mountGroomCooldownUntil: Record<string, number> = {};
  public horseTamingCutsceneSeen = false;
  public horseRaceWins = 0;
  public honeyedOatTreats = 0;
  public mounted = false;
  public savedLocation: SavedLocation | null = null;
  public isReloadingSave = false;

  private liveLocationCapturer: (() => SavedLocation | null) | null = null;
  private unsubscribeAutoSave: (() => void) | null = null;

  public setLiveLocationCapturer(fn: (() => SavedLocation | null) | null): void {
    this.liveLocationCapturer = fn;
  }

  public async refreshSlotSummaries(): Promise<SaveSlotSummary[]> {
    const raws = await Promise.all(
      SAVE_SLOTS.map((slot) => storageGet<SaveData | null>(slotKey(slot), null))
    );
    this.slotSummaries = SAVE_SLOTS.map((slot, i) => summarizeSaveData(slot, raws[i]));
    this.hasSavedGame = this.slotSummaries.some((s) => !s.empty);
    gameEvents.emit('slots:updated', {
      activeSlot: this.activeSlot,
      slots: this.slotSummaries,
      hasSavedGame: this.hasSavedGame,
    });
    return this.slotSummaries;
  }

  /**
   * Collects story/quest progression flags for spoiler-gating the Concept Art Gallery.
   * - In `'title'` mode: aggregates the union of all saved slots so players can browse
   *   art unlocked in any of their saved journeys while keeping unseen story spoilers
   *   strictly locked when no save has reached them.
   * - In `'ingame'` mode: inspects the active run (including split-branch snapshots)
   *   so the gallery matches the current journey's progression.
   */
  public async getGalleryProgressSnapshot(mode: 'title' | 'ingame'): Promise<{
    seenStoryBeats: Set<string>;
    visitedLocations: Set<string>;
    defeatedSpawnIds: Set<string>;
    llewAmbushCleared: boolean;
    sullivanJoined: boolean;
    nickJoined: boolean;
    metMorwenBeforeSullivan: boolean;
    hasMorwenKeepsake: boolean;
    deepInvestigationStage: number;
    crimsonDuskCutsceneSeen: boolean;
    sullivanVeiledUnlocked: boolean;
    horseTamingCutsceneSeen: boolean;
    hasAnySave: boolean;
  }> {
    const snap = {
      seenStoryBeats: new Set<string>(),
      visitedLocations: new Set<string>(),
      defeatedSpawnIds: new Set<string>(),
      llewAmbushCleared: false,
      sullivanJoined: false,
      nickJoined: false,
      metMorwenBeforeSullivan: false,
      hasMorwenKeepsake: false,
      deepInvestigationStage: 0,
      crimsonDuskCutsceneSeen: false,
      sullivanVeiledUnlocked: false,
    sullivanStarlightUnlocked: false,
      horseTamingCutsceneSeen: false,
      hasAnySave: false,
    };

    const mergeSave = (raw: SaveData | null | undefined) => {
      if (!raw || typeof raw !== 'object' || !raw.stats) return;
      snap.hasAnySave = true;
      if (Array.isArray(raw.seenStoryBeats)) {
        for (const beat of raw.seenStoryBeats) {
          if (typeof beat === 'string') snap.seenStoryBeats.add(beat);
        }
      }
      if (Array.isArray(raw.visitedLocations)) {
        for (const loc of raw.visitedLocations) {
          if (typeof loc === 'string') snap.visitedLocations.add(loc);
        }
      }
      if (Array.isArray(raw.defeatedSpawnIds)) {
        for (const spawnId of raw.defeatedSpawnIds) {
          if (typeof spawnId === 'string') snap.defeatedSpawnIds.add(spawnId);
        }
      }
      const q = raw.quest;
      if (q) {
        if (q.llewAmbushCleared || q.hawkeDefeated || q.orionDefeated || q.pembertonDefeated) {
          snap.llewAmbushCleared = true;
        }
        if (q.sullivanJoined) snap.sullivanJoined = true;
        if (q.nickJoined) snap.nickJoined = true;
        if (q.metMorwenBeforeSullivan) snap.metMorwenBeforeSullivan = true;
        if (q.hasMorwenKeepsake) snap.hasMorwenKeepsake = true;
        if (typeof q.deepInvestigationStage === 'number' && q.deepInvestigationStage > snap.deepInvestigationStage) {
          snap.deepInvestigationStage = q.deepInvestigationStage;
        }
      }
      if (raw.crimsonDuskCutsceneSeen) snap.crimsonDuskCutsceneSeen = true;
      if (raw.sullivanVeiledUnlocked) snap.sullivanVeiledUnlocked = true;
      if (raw.horseTamingCutsceneSeen) snap.horseTamingCutsceneSeen = true;

      // Also merge split-branch snapshots embedded inside the save
      if (raw.brentPartySnapshot && raw.brentPartySnapshot !== raw) {
        mergeSave(raw.brentPartySnapshot);
      }
      if (raw.llewPartySnapshot && raw.llewPartySnapshot !== raw) {
        mergeSave(raw.llewPartySnapshot);
      }
    };

    if (mode === 'ingame') {
      mergeSave(this.serialize());
    } else {
      const raws = await Promise.all(
        SAVE_SLOTS.map((slot) => storageGet<SaveData | null>(slotKey(slot), null))
      );
      for (const raw of raws) {
        mergeSave(raw);
      }
    }

    return snap;
  }

  public async hydrate(): Promise<void> {
    const storedSlot = await storageGet<number>(ACTIVE_SLOT_KEY, 1);
    if (SAVE_SLOTS.includes(storedSlot as SaveSlotId)) {
      this.activeSlot = storedSlot as SaveSlotId;
    }
    const raws = await Promise.all(
      SAVE_SLOTS.map((slot) => storageGet<SaveData | null>(slotKey(slot), null))
    );
    this.slotSummaries = SAVE_SLOTS.map((slot, i) => summarizeSaveData(slot, raws[i]));
    const storedHigh = await storageGet<number>(HIGH_SCORE_KEY, 0);
    this.highScore = Number.isFinite(storedHigh) ? storedHigh : 0;

    let raw = raws[this.activeSlot - 1];
    if (!raw || typeof raw !== 'object' || !raw.stats) {
      const firstIdx = raws.findIndex((r) => r && typeof r === 'object' && r.stats);
      if (firstIdx >= 0) {
        this.activeSlot = SAVE_SLOTS[firstIdx];
        raw = raws[firstIdx];
      }
    }

    if (raw && typeof raw === 'object' && raw.stats) {
      this.applySaveData(raw);
      this.hasSavedGame = true;
    } else {
      this.hasSavedGame = this.slotSummaries.some((s) => !s.empty);
    }

    // Autosave is disabled; saves occur only when the player manually chooses to save via Save/Load.
    gameEvents.emit('state:hydrated', { hasSavedGame: this.hasSavedGame });
    gameEvents.emit('slots:updated', {
      activeSlot: this.activeSlot,
      slots: this.slotSummaries,
      hasSavedGame: this.hasSavedGame,
    });

    // Migrate any legacy uncompressed save slots (large raw fog-of-war arrays) to compact bitset format
    // so existing players immediately recover ~150-200 KB of storage quota without losing any progress.
    void this.compactLegacySlotsInStorage(raws);
  }

  private needsLegacyCompaction(raw: SaveData | null | undefined): boolean {
    if (!raw || typeof raw !== 'object' || !raw.stats) return false;
    if (
      Array.isArray(raw.exploredMapCells) ||
      Array.isArray(raw.exploredSouthRoadCells) ||
      Array.isArray(raw.exploredSouthCoastCells)
    ) {
      return true;
    }
    if (raw.brentPartySnapshot && this.needsLegacyCompaction(raw.brentPartySnapshot)) return true;
    if (raw.llewPartySnapshot && this.needsLegacyCompaction(raw.llewPartySnapshot)) return true;
    return false;
  }

  private async compactLegacySlotsInStorage(existingRaws?: Array<SaveData | null>): Promise<boolean> {
    const raws =
      existingRaws ??
      (await Promise.all(SAVE_SLOTS.map((slot) => storageGet<SaveData | null>(slotKey(slot), null))));
    let compactedAny = false;
    for (let i = 0; i < SAVE_SLOTS.length; i++) {
      const slot = SAVE_SLOTS[i];
      const raw = raws[i];
      if (!raw || !this.needsLegacyCompaction(raw)) continue;
      const compacted = JSON.parse(JSON.stringify(raw)) as SaveData;
      if (Array.isArray(compacted.exploredMapCells)) {
        compacted.exploredMapCells = encodeCellBitset(compacted.exploredMapCells, MAP_FOG_COLS * MAP_FOG_ROWS);
      }
      if (Array.isArray(compacted.exploredSouthRoadCells)) {
        compacted.exploredSouthRoadCells = encodeCellBitset(compacted.exploredSouthRoadCells, SOUTH_ROAD_FOG_CELLS);
      }
      if (Array.isArray(compacted.exploredSouthCoastCells)) {
        compacted.exploredSouthCoastCells = encodeCellBitset(compacted.exploredSouthCoastCells, SOUTH_COAST_FOG_CELLS);
      }
      if (compacted.brentPartySnapshot) {
        compacted.brentPartySnapshot = compactSaveSnapshotForStorage(compacted.brentPartySnapshot);
      }
      if (compacted.llewPartySnapshot) {
        compacted.llewPartySnapshot = compactSaveSnapshotForStorage(compacted.llewPartySnapshot);
      }
      const res = await storageSet(slotKey(slot), compacted);
      if (res.ok) {
        compactedAny = true;
      }
    }
    return compactedAny;
  }

  private applySaveData(raw: SaveData): void {
    const def = cloneDefaultSave();
    const brentLv = Number.isFinite(raw.stats.level) ? raw.stats.level : def.stats.level;
    const brentFallbackMaxSp = def.stats.maxSp + Math.max(0, brentLv - 1) * 6;
    const brentMaxSp = Number.isFinite(raw.stats.maxSp) ? raw.stats.maxSp : brentFallbackMaxSp;
    this.stats = {
      ...def.stats,
      ...raw.stats,
      hp: Number.isFinite(raw.stats.hp) && raw.stats.hp > 0 ? raw.stats.hp : def.stats.hp,
      maxHp: Number.isFinite(raw.stats.maxHp) ? raw.stats.maxHp : def.stats.maxHp,
      mp: Number.isFinite(raw.stats.mp) ? raw.stats.mp : def.stats.mp,
      maxMp: Number.isFinite(raw.stats.maxMp) ? raw.stats.maxMp : def.stats.maxMp,
      sp: Number.isFinite(raw.stats.sp) ? Math.min(brentMaxSp, Math.max(0, raw.stats.sp)) : brentMaxSp,
      maxSp: brentMaxSp,
      level: brentLv,
      xp: Number.isFinite(raw.stats.xp) ? raw.stats.xp : def.stats.xp,
      nextXp: Number.isFinite(raw.stats.nextXp) ? raw.stats.nextXp : def.stats.nextXp,
      coin: Number.isFinite(raw.stats.coin) ? raw.stats.coin : def.stats.coin,
      monsterCoins: Number.isFinite(raw.stats.monsterCoins)
        ? Math.max(0, Math.floor(raw.stats.monsterCoins))
        : def.stats.monsterCoins,
      potions: Number.isFinite(raw.stats.potions) ? raw.stats.potions : def.stats.potions,
      revivalTonics: Number.isFinite(raw.stats.revivalTonics) ? raw.stats.revivalTonics : def.stats.revivalTonics,
    };
    const defComp = def.companion ?? { ...INITIAL_PATH_STATS };
    if (raw.companion && typeof raw.companion === 'object') {
      const compLevel = Number.isFinite(raw.companion.level) ? raw.companion.level : this.stats.level;
      const compFallbackMaxSp = defComp.maxSp + Math.max(0, compLevel - 1) * 5;
      const compMaxSp = Number.isFinite(raw.companion.maxSp) ? raw.companion.maxSp : compFallbackMaxSp;
      this.companion = {
        ...defComp,
        ...raw.companion,
        hp: Number.isFinite(raw.companion.hp) && raw.companion.hp > 0 ? raw.companion.hp : defComp.hp,
        maxHp: Number.isFinite(raw.companion.maxHp) ? raw.companion.maxHp : defComp.maxHp,
        mp: Number.isFinite(raw.companion.mp) ? raw.companion.mp : defComp.mp,
        maxMp: Number.isFinite(raw.companion.maxMp) ? raw.companion.maxMp : defComp.maxMp,
        sp: Number.isFinite(raw.companion.sp) ? Math.min(compMaxSp, Math.max(0, raw.companion.sp)) : compMaxSp,
        maxSp: compMaxSp,
        level: compLevel,
        xp: Number.isFinite(raw.companion.xp) ? raw.companion.xp : this.stats.xp,
        nextXp:
          Number.isFinite(raw.companion.nextXp) && raw.companion.nextXp > 0
            ? raw.companion.nextXp
            : this.stats.nextXp,
      };
    } else {
      const lvDelta = Math.max(0, this.stats.level - 1);
      this.companion = {
        ...defComp,
        level: this.stats.level,
        xp: this.stats.xp,
        nextXp: this.stats.nextXp,
        maxHp: defComp.maxHp + lvDelta * 20,
        hp: defComp.maxHp + lvDelta * 20,
        maxMp: defComp.maxMp + lvDelta * 7,
        mp: defComp.maxMp + lvDelta * 7,
        maxSp: defComp.maxSp + lvDelta * 5,
        sp: defComp.maxSp + lvDelta * 5,
        atk: defComp.atk + lvDelta * 3,
        def: defComp.def + lvDelta * 2,
        healPower: defComp.healPower + lvDelta * 8,
      };
    }

    const defSull = def.sullivan ?? { ...INITIAL_SULLIVAN_STATS };
    if (raw.sullivan && typeof raw.sullivan === 'object') {
      const sulLevel = Number.isFinite(raw.sullivan.level) ? raw.sullivan.level : this.stats.level;
      const sulFallbackMaxSp = defSull.maxSp + Math.max(0, sulLevel - 1) * 4;
      const sulMaxSp = Number.isFinite(raw.sullivan.maxSp) ? raw.sullivan.maxSp : sulFallbackMaxSp;
      this.sullivan = {
        ...defSull,
        ...raw.sullivan,
        hp: Number.isFinite(raw.sullivan.hp) && raw.sullivan.hp > 0 ? raw.sullivan.hp : defSull.hp,
        maxHp: Number.isFinite(raw.sullivan.maxHp) ? raw.sullivan.maxHp : defSull.maxHp,
        mp: Number.isFinite(raw.sullivan.mp) ? raw.sullivan.mp : defSull.mp,
        maxMp: Number.isFinite(raw.sullivan.maxMp) ? raw.sullivan.maxMp : defSull.maxMp,
        sp: Number.isFinite(raw.sullivan.sp) ? Math.min(sulMaxSp, Math.max(0, raw.sullivan.sp)) : sulMaxSp,
        maxSp: sulMaxSp,
        level: sulLevel,
      };
    } else {
      this.sullivan = this.buildScaledSullivan(this.stats.level);
    }

    this.quest = { ...def.quest, ...(raw.quest ?? {}) };
    if (this.quest.completed && !raw.quest?.firstQuestTurnedIn) {
      this.quest.firstQuestTurnedIn = true;
    }
    this.trackedQuestId =
      typeof raw.trackedQuestId === 'string' && raw.trackedQuestId.length > 0
        ? raw.trackedQuestId
        : 'main';
    this.trackedQuestManual =
      typeof raw.trackedQuestManual === 'boolean'
        ? raw.trackedQuestManual
        : this.trackedQuestId !== 'main';
    const p = raw.playerPos ?? def.playerPos;
    if ((raw.schemaVersion ?? 0) < 6 && Number.isFinite(p.x) && Number.isFinite(p.y)) {
      this.playerPos = {
        x: Math.round(p.x * 2),
        y: Math.round(p.y * (4400 / 2100)),
      };
    } else {
      this.playerPos = {
        x: Number.isFinite(p.x) ? p.x : def.playerPos.x,
        y: Number.isFinite(p.y) ? p.y : def.playerPos.y,
      };
    }
    this.savedLocation = sanitizeSavedLocation(raw.savedLocation, this.playerPos);
    if (this.savedLocation.scene === 'OverworldScene') {
      this.playerPos = { x: this.savedLocation.x, y: this.savedLocation.y };
    } else if (this.savedLocation.returnPos) {
      this.playerPos = { x: this.savedLocation.returnPos.x, y: this.savedLocation.returnPos.y };
    }
    this.defeatedSpawnIds = new Set(Array.isArray(raw.defeatedSpawnIds) ? raw.defeatedSpawnIds : []);
    this.seenStoryBeats = new Set(Array.isArray(raw.seenStoryBeats) ? raw.seenStoryBeats : []);
    if (!this.isLlewBrothersQuestComplete()) {
      this.quest.deepInvestigationStage = 0;
      this.seenStoryBeats.delete('llew_roadblock_retreated');
    }
    this.collectedRelics = new Set(Array.isArray(raw.collectedRelics) ? raw.collectedRelics : []);
    this.discoveredSites = new Set(Array.isArray(raw.discoveredSites) ? raw.discoveredSites : []);
    this.gatheredNodeIds = new Set(Array.isArray(raw.gatheredNodeIds) ? raw.gatheredNodeIds : []);
    this.clearedDungeons = new Set(Array.isArray(raw.clearedDungeons) ? raw.clearedDungeons : []);
    this.secretBossDefeated = Boolean(raw.secretBossDefeated);
    this.visitedLocations = new Set(
      Array.isArray(raw.visitedLocations) && raw.visitedLocations.length > 0
        ? raw.visitedLocations
        : ['crossroads_shrine']
    );
    this.visitedLocations.add('crossroads_shrine');
    this.acceptedBounties = new Set(Array.isArray(raw.acceptedBounties) ? raw.acceptedBounties : []);
    this.slainBounties = new Set(Array.isArray(raw.slainBounties) ? raw.slainBounties : []);
    this.claimedBounties = new Set(Array.isArray(raw.claimedBounties) ? raw.claimedBounties : []);
    this.bountyProgress =
      raw.bountyProgress && typeof raw.bountyProgress === 'object' ? { ...raw.bountyProgress } : {};
    this.activeMerchantQuest =
      raw.activeMerchantQuest && typeof raw.activeMerchantQuest === 'object' && raw.activeMerchantQuest.questId
        ? { ...raw.activeMerchantQuest }
        : null;
    const isLlewSave = raw.activePartyBranch === 'llew_brothers';
    const fallbackOwnedEquip = isLlewSave
      ? ['duelist_twin_rapiers', 'iron_cleaver_war_axe', 'knight_broad_greatsword']
      : STARTER_EQUIPMENT_IDS;
    this.ownedEquipment = new Set(
      Array.isArray(raw.ownedEquipment) && raw.ownedEquipment.length > 0
        ? isLlewSave
          ? [...raw.ownedEquipment]
          : [...STARTER_EQUIPMENT_IDS, ...raw.ownedEquipment]
        : fallbackOwnedEquip
    );
    const defaultBranchGear: EquippedGearMap = isLlewSave
      ? {
          brent: { weapon: 'duelist_twin_rapiers', trinket: null, clockworkTrinket: null },
          path: { weapon: 'iron_cleaver_war_axe', trinket: null, clockworkTrinket: null },
          sullivan: { weapon: 'knight_broad_greatsword', trinket: null, clockworkTrinket: null },
        }
      : cloneDefaultGear();
    this.equippedGear = raw.equippedGear
      ? {
          brent: { ...defaultBranchGear.brent, ...(raw.equippedGear.brent ?? {}) },
          path: { ...defaultBranchGear.path, ...(raw.equippedGear.path ?? {}) },
          sullivan: { ...defaultBranchGear.sullivan, ...(raw.equippedGear.sullivan ?? {}) },
        }
      : defaultBranchGear;
    this.acceptedBookQuests = new Set(Array.isArray(raw.acceptedBookQuests) ? raw.acceptedBookQuests : []);
    this.foundBooks = new Set(Array.isArray(raw.foundBooks) ? raw.foundBooks : []);
    this.returnedBooks = new Set(Array.isArray(raw.returnedBooks) ? raw.returnedBooks : []);
    this.rareFishCaught = new Set(Array.isArray(raw.rareFishCaught) ? raw.rareFishCaught : []);
    this.clearedMiniCrypts = new Set(Array.isArray(raw.clearedMiniCrypts) ? raw.clearedMiniCrypts : []);
    this.graveyardWardedGraves = new Set(
      Array.isArray(raw.graveyardWardedGraves) ? raw.graveyardWardedGraves : []
    );
    this.learnedHunterWards = new Set(
      Array.isArray(raw.learnedHunterWards) ? raw.learnedHunterWards : []
    );
    this.silverLungeRank =
      typeof raw.silverLungeRank === 'number' && Number.isFinite(raw.silverLungeRank)
        ? Math.max(0, Math.min(SILVER_LUNGE_UPGRADES.length - 1, Math.floor(raw.silverLungeRank)))
        : 0;
    this.oakbreakerRank =
      typeof raw.oakbreakerRank === 'number' && Number.isFinite(raw.oakbreakerRank)
        ? Math.max(0, Math.min(OAKBREAKER_UPGRADES.length - 1, Math.floor(raw.oakbreakerRank)))
        : 0;
    this.llewSkillRanks = { ...DEFAULT_LLEW_SKILL_RANKS };
    if (raw.llewSkillRanks && typeof raw.llewSkillRanks === 'object') {
      for (const skillId of LLEW_SKILL_ORDER) {
        const savedRank = raw.llewSkillRanks[skillId];
        const maxRank = Math.max(0, LLEW_SKILL_UPGRADES[skillId].length - 1);
        if (typeof savedRank === 'number' && Number.isFinite(savedRank)) {
          this.llewSkillRanks[skillId] = Math.max(0, Math.min(maxRank, Math.floor(savedRank)));
        }
      }
    }
    this.recoveredSpellbooks = new Set(
      Array.isArray(raw.recoveredSpellbooks) ? raw.recoveredSpellbooks : []
    );
    // Retroactively grant Tidal Waystone dungeon spellbooks for existing B Story saves that opened those chests
    if (!this.isLlewPartyActive()) {
      const retroSpellbookChests: Array<{ beat: string; spellbookId: string }> = [
        { beat: 'proto_realm_chest_brent_chest_wreck_secret_1', spellbookId: 'spellbook_tidal_mending' },
        { beat: 'proto_realm_chest_brent_chest_grotto_secret_1', spellbookId: 'spellbook_sea_beacon_psalms' },
        { beat: 'proto_realm_chest_brent_chest_beacon_secret_1', spellbookId: 'spellbook_astral_cataclysm' },
      ];
      for (const entry of retroSpellbookChests) {
        if (this.seenStoryBeats.has(entry.beat) && !this.recoveredSpellbooks.has(entry.spellbookId)) {
          this.grantSpellbook(entry.spellbookId);
        }
      }
    }
    const rsv = raw.resolve;
    this.resolve = {
      brent: Number.isFinite(rsv?.brent) ? Math.max(0, Math.min(100, Math.round(rsv!.brent))) : 0,
      path: Number.isFinite(rsv?.path) ? Math.max(0, Math.min(100, Math.round(rsv!.path))) : 0,
      sullivan: Number.isFinite(rsv?.sullivan) ? Math.max(0, Math.min(100, Math.round(rsv!.sullivan))) : 0,
    };
    this.crimsonDuskActive = Boolean(raw.crimsonDuskActive);
    this.crimsonDuskTimer = Number.isFinite(raw.crimsonDuskTimer) ? Math.max(0, raw.crimsonDuskTimer!) : 0;
    if (this.isRedStoryActive()) {
      this.crimsonDuskActive = true;
      this.crimsonDuskTimer = 0;
    } else {
      if (this.quest.nickJoined) {
        // Automatically restart the Crimson Dusk cycle across all zones when loading a save where Nick has joined
        this.seenStoryBeats.add('crimson_dusk_resumed_post_mansion');
        this.crimsonDuskActive = false;
        this.crimsonDuskTimer = 0;
      }
      if (
        this.seenStoryBeats.has('stronghold_meanwhile_crimson_dusk_paused') &&
        !this.seenStoryBeats.has('stronghold_meanwhile_crimson_dusk_resumed')
      ) {
        this.crimsonDuskActive = false;
        this.crimsonDuskTimer = 0;
      }
    }
    this.crimsonDuskCutsceneSeen =
      Boolean(raw.crimsonDuskCutsceneSeen) || this.seenStoryBeats.has('crimson_dusk_first_cutscene');
    this.sullivanVeiledUnlocked =
      Boolean(raw.sullivanVeiledUnlocked) || this.seenStoryBeats.has('sullivan_crimson_dusk_reveal');
    this.sullivanStarlightUnlocked =
      Boolean(raw.sullivanStarlightUnlocked) || this.seenStoryBeats.has('sullivan_starlight_awakened');
    this.ambushFallbackTimer = Number.isFinite(raw.ambushFallbackTimer)
      ? Math.max(0, Math.min(AMBUSH_FALLBACK_SECONDS, raw.ambushFallbackTimer!))
      : 0;
    if (!this.isAmbushFallbackEligible()) {
      this.ambushFallbackTimer = 0;
    }
    this.exploredMapCells = decodeCellBitset(raw.exploredMapCells, MAP_FOG_COLS * MAP_FOG_ROWS);
    this.exploredSouthRoadCells = decodeCellBitset(raw.exploredSouthRoadCells, SOUTH_ROAD_FOG_CELLS);
    this.exploredSouthCoastCells = decodeCellBitset(raw.exploredSouthCoastCells, SOUTH_COAST_FOG_CELLS);
    if (raw.partyMounts && typeof raw.partyMounts === 'object') {
      this.partyMounts = {
        brent: sanitizeTamedMount(raw.partyMounts.brent),
        path: sanitizeTamedMount(raw.partyMounts.path),
        sullivan: sanitizeTamedMount(raw.partyMounts.sullivan),
      };
    } else {
      this.partyMounts = {
        brent: migrateLegacyMount(raw.brentMountId, raw.brentMountPos),
        path: migrateLegacyMount(raw.pathMountId, raw.pathMountPos),
        sullivan: null,
      };
    }
    if (Array.isArray(raw.stabledMounts)) {
      this.stabledMounts = Array.from({ length: STABLE_STALL_COUNT }, (_, i) =>
        sanitizeTamedMount(raw.stabledMounts?.[i] ?? null)
      );
    } else {
      this.stabledMounts = Array.from({ length: STABLE_STALL_COUNT }, () => null);
    }
    this.mountGroomCooldownUntil = {};
    this.horseTamingCutsceneSeen = Boolean(
      raw.horseTamingCutsceneSeen || this.hasAnyMount() || this.stabledMounts.some(Boolean)
    );
    this.horseRaceWins = Number.isFinite(raw.horseRaceWins)
      ? Math.max(0, Math.floor(raw.horseRaceWins as number))
      : this.discoveredSites.has('home_horse_race_won')
        ? 1
        : 0;
    this.honeyedOatTreats = Number.isFinite(raw.honeyedOatTreats)
      ? Math.max(0, Math.floor(raw.honeyedOatTreats as number))
      : 0;
    this.mounted = Boolean(raw.mounted && this.hasAnyMount());
    this.revealMapAround(this.playerPos.x, this.playerPos.y, 960);
    const ing = raw.ingredients;
    this.ingredients = {
      moonleaf: Number.isFinite(ing?.moonleaf) ? Math.max(0, ing!.moonleaf) : 1,
      mushroom: Number.isFinite(ing?.mushroom) ? Math.max(0, ing!.mushroom) : 1,
      briarberry: Number.isFinite(ing?.briarberry) ? Math.max(0, ing!.briarberry) : 0,
      fish: Number.isFinite(ing?.fish) ? Math.max(0, ing!.fish) : 0,
    };
    const ming = raw.monsterIngredients;
    this.monsterIngredients = {
      grave_ash: Number.isFinite(ming?.grave_ash) ? Math.max(0, Math.floor(ming!.grave_ash)) : 0,
      wisp_ichor: Number.isFinite(ming?.wisp_ichor) ? Math.max(0, Math.floor(ming!.wisp_ichor)) : 0,
      fang_resin: Number.isFinite(ming?.fang_resin) ? Math.max(0, Math.floor(ming!.fang_resin)) : 0,
      ember_shard: Number.isFinite(ming?.ember_shard) ? Math.max(0, Math.floor(ming!.ember_shard)) : 0,
      starlight_essence: Number.isFinite(ming?.starlight_essence)
        ? Math.max(0, Math.floor(ming!.starlight_essence))
        : 0,
      silverfin_scale: Number.isFinite(ming?.silverfin_scale)
        ? Math.max(0, Math.floor(ming!.silverfin_scale))
        : 0,
      moonlit_river_pearl: Number.isFinite(ming?.moonlit_river_pearl)
        ? Math.max(0, Math.floor(ming!.moonlit_river_pearl))
        : 0,
      mire_reed_essence: Number.isFinite(ming?.mire_reed_essence)
        ? Math.max(0, Math.floor(ming!.mire_reed_essence))
        : 0,
      dewglass_trout: Number.isFinite(ming?.dewglass_trout)
        ? Math.max(0, Math.floor(ming!.dewglass_trout))
        : 0,
      abyssal_ink: Number.isFinite(ming?.abyssal_ink)
        ? Math.max(0, Math.floor(ming!.abyssal_ink))
        : 0,
      storm_scale: Number.isFinite(ming?.storm_scale)
        ? Math.max(0, Math.floor(ming!.storm_scale))
        : 0,
      luminescent_roe: Number.isFinite(ming?.luminescent_roe)
        ? Math.max(0, Math.floor(ming!.luminescent_roe))
        : 0,
    };
    const salv = raw.salvage;
    this.salvage = {
      brass_gears: Number.isFinite(salv?.brass_gears) ? Math.max(0, Math.floor(salv!.brass_gears)) : 0,
      coiled_springs: Number.isFinite(salv?.coiled_springs) ? Math.max(0, Math.floor(salv!.coiled_springs)) : 0,
      cut_lenses: Number.isFinite(salv?.cut_lenses) ? Math.max(0, Math.floor(salv!.cut_lenses)) : 0,
      iron_rivets: Number.isFinite(salv?.iron_rivets) ? Math.max(0, Math.floor(salv!.iron_rivets)) : 0,
    };
    const gad = raw.battleGadgets;
    this.battleGadgets = {
      gadget_flash_bomb: Number.isFinite(gad?.gadget_flash_bomb) ? Math.max(0, Math.floor(gad!.gadget_flash_bomb)) : 0,
      gadget_mend_capsule: Number.isFinite(gad?.gadget_mend_capsule) ? Math.max(0, Math.floor(gad!.gadget_mend_capsule)) : 0,
      gadget_arc_snare: Number.isFinite(gad?.gadget_arc_snare) ? Math.max(0, Math.floor(gad!.gadget_arc_snare)) : 0,
      gadget_smoke_canister: Number.isFinite(gad?.gadget_smoke_canister) ? Math.max(0, Math.floor(gad!.gadget_smoke_canister)) : 0,
    };
    const rest = raw.restorativePotions;
    this.restorativePotions = {
      greater_mending_elixir: Number.isFinite(rest?.greater_mending_elixir) ? Math.max(0, Math.floor(rest!.greater_mending_elixir)) : 0,
      astral_clarity_tonic: Number.isFinite(rest?.astral_clarity_tonic) ? Math.max(0, Math.floor(rest!.astral_clarity_tonic)) : 0,
      vanguard_vigor_draught: Number.isFinite(rest?.vanguard_vigor_draught) ? Math.max(0, Math.floor(rest!.vanguard_vigor_draught)) : 0,
      grand_revival_elixir: Number.isFinite(rest?.grand_revival_elixir) ? Math.max(0, Math.floor(rest!.grand_revival_elixir)) : 0,
      sovereign_panacea_vial: Number.isFinite(rest?.sovereign_panacea_vial) ? Math.max(0, Math.floor(rest!.sovereign_panacea_vial)) : 0,
    };
    this.weaponMods =
      raw.weaponMods && typeof raw.weaponMods === 'object' ? { ...raw.weaponMods } : {};
    this.tinkerRotationOffset = Number.isFinite(raw.tinkerRotationOffset)
      ? Math.max(0, Math.floor(raw.tinkerRotationOffset as number))
      : 0;
    this.activeMealBuff =
      raw.activeMealBuff && typeof raw.activeMealBuff === 'object' && raw.activeMealBuff.battlesLeft > 0
        ? { ...raw.activeMealBuff }
        : null;
    this.activeAlchemyBuff =
      raw.activeAlchemyBuff && typeof raw.activeAlchemyBuff === 'object' && raw.activeAlchemyBuff.battlesLeft > 0
        ? { ...raw.activeAlchemyBuff }
        : null;
    this.weaponImbues = {};
    if (raw.weaponImbues && typeof raw.weaponImbues === 'object') {
      const validIds = new Set<string>(WEAPON_IMBUEMENTS.map((w) => w.id));
      for (const [weaponId, imbueId] of Object.entries(raw.weaponImbues)) {
        if (typeof imbueId === 'string' && validIds.has(imbueId)) {
          this.weaponImbues[weaponId] = imbueId as WeaponImbueId;
        }
      }
    }
    // Retroactively reconcile equipped weapon imbue stat bonuses when loading pre-v7 saves
    if ((raw.schemaVersion ?? 0) < 7) {
      const preV7ImbueStats: Record<
        WeaponImbueId,
        { atkBonus: number; defBonus: number; maxHpBonus: number; maxMpBonus: number }
      > = {
        sunfire_edge: { atkBonus: 6, defBonus: 0, maxHpBonus: 0, maxMpBonus: 0 },
        moonfrost_ward: { atkBonus: 4, defBonus: 5, maxHpBonus: 0, maxMpBonus: 0 },
        stormgleam_rune: { atkBonus: 5, defBonus: 0, maxHpBonus: 0, maxMpBonus: 12 },
        blightbane_oil: { atkBonus: 7, defBonus: 0, maxHpBonus: 14, maxMpBonus: 0 },
        tideglass_edge: { atkBonus: 7, defBonus: 4, maxHpBonus: 0, maxMpBonus: 14 },
        starlight_sanctum: { atkBonus: 9, defBonus: 6, maxHpBonus: 0, maxMpBonus: 15 },
        abyssal_storm_edge: { atkBonus: 8, defBonus: 4, maxHpBonus: 0, maxMpBonus: 16 },
      };
      const members: PartyMemberId[] = ['brent', 'path', 'sullivan'];
      for (const member of members) {
        const eqWeaponId = this.equippedGear[member].weapon;
        if (!eqWeaponId) continue;
        const imbueId = this.weaponImbues[eqWeaponId];
        if (!imbueId) continue;
        const oldStats = preV7ImbueStats[imbueId];
        const newImbue = WEAPON_IMBUEMENTS.find((w) => w.id === imbueId);
        if (!oldStats || !newImbue) continue;
        const dAtk = newImbue.atkBonus - oldStats.atkBonus;
        const dDef = newImbue.defBonus - oldStats.defBonus;
        const dHp = newImbue.maxHpBonus - oldStats.maxHpBonus;
        const dMp = newImbue.maxMpBonus - oldStats.maxMpBonus;
        if (member === 'brent') {
          this.stats.atk = Math.max(1, this.stats.atk + dAtk);
          this.stats.def = Math.max(1, this.stats.def + dDef);
          this.stats.maxHp = Math.max(20, this.stats.maxHp + dHp);
          this.stats.hp = Math.min(this.stats.maxHp, Math.max(1, this.stats.hp));
          this.stats.maxMp = Math.max(10, this.stats.maxMp + dMp);
          this.stats.mp = Math.min(this.stats.maxMp, Math.max(0, this.stats.mp));
        } else if (member === 'path') {
          this.companion.atk = Math.max(1, this.companion.atk + dAtk);
          this.companion.def = Math.max(1, this.companion.def + dDef);
          this.companion.maxHp = Math.max(20, this.companion.maxHp + dHp);
          this.companion.hp = Math.min(this.companion.maxHp, Math.max(1, this.companion.hp));
          this.companion.maxMp = Math.max(10, this.companion.maxMp + dMp);
          this.companion.mp = Math.min(this.companion.maxMp, Math.max(0, this.companion.mp));
        } else {
          this.sullivan.atk = Math.max(1, this.sullivan.atk + dAtk);
          this.sullivan.def = Math.max(1, this.sullivan.def + dDef);
          this.sullivan.maxHp = Math.max(20, this.sullivan.maxHp + dHp);
          this.sullivan.hp = Math.min(this.sullivan.maxHp, Math.max(1, this.sullivan.hp));
          this.sullivan.maxMp = Math.max(10, this.sullivan.maxMp + dMp);
          this.sullivan.mp = Math.min(this.sullivan.maxMp, Math.max(0, this.sullivan.mp));
        }
      }
    }
    this.alchemyBrews =
      typeof raw.alchemyBrews === 'number' && Number.isFinite(raw.alchemyBrews)
        ? Math.max(0, Math.floor(raw.alchemyBrews))
        : 0;
    this.alchemyXp =
      typeof raw.alchemyXp === 'number' && Number.isFinite(raw.alchemyXp)
        ? Math.max(0, Math.floor(raw.alchemyXp))
        : 0;
    this.hawkeAlchemyBrews =
      typeof raw.hawkeAlchemyBrews === 'number' && Number.isFinite(raw.hawkeAlchemyBrews)
        ? Math.max(0, Math.floor(raw.hawkeAlchemyBrews))
        : 0;
    this.hawkeAlchemyXp =
      typeof raw.hawkeAlchemyXp === 'number' && Number.isFinite(raw.hawkeAlchemyXp)
        ? Math.max(0, Math.floor(raw.hawkeAlchemyXp))
        : 0;
    this.clearedArenaTiers = new Set(Array.isArray(raw.clearedArenaTiers) ? raw.clearedArenaTiers : []);
    this.activeTarotPerk =
      raw.activeTarotPerk && typeof raw.activeTarotPerk === 'object' && raw.activeTarotPerk.battlesLeft > 0
        ? { ...raw.activeTarotPerk }
        : null;
    this.silverRibbons =
      typeof raw.silverRibbons === 'number' && Number.isFinite(raw.silverRibbons)
        ? Math.max(0, Math.floor(raw.silverRibbons))
        : 0;
    this.mealsCooked = Number.isFinite(raw.mealsCooked) ? (raw.mealsCooked ?? 0) : 0;
    this.battlesWon = Number.isFinite(raw.battlesWon) ? raw.battlesWon : 0;
    this.playTimeSeconds =
      typeof raw.playTimeSeconds === 'number' && Number.isFinite(raw.playTimeSeconds) && raw.playTimeSeconds >= 0
        ? raw.playTimeSeconds
        : 0;
    this.campfireRests = Number.isFinite(raw.campfireRests) ? (raw.campfireRests ?? 0) : 0;
    this.advancedJobs = {
      brent: sanitizeAdvancedJobMember(raw.advancedJobs?.brent, 'brent'),
      path: sanitizeAdvancedJobMember(raw.advancedJobs?.path, 'path'),
    };
    this.activePartyBranch =
      raw.activePartyBranch === 'llew_brothers'
        ? 'llew_brothers'
        : raw.activePartyBranch === 'hearthguard_trio'
          ? 'hearthguard_trio'
          : 'brent_path';
    if (this.activePartyBranch === 'hearthguard_trio' && !this.equippedGear.brent?.trinket) {
      this.ownedEquipment.add('sullivan_veiled_resonance_charm');
      this.equippedGear.brent = {
        weapon: this.equippedGear.brent?.weapon ?? 'sullivan_indigo_hearth_focus',
        trinket: 'sullivan_veiled_resonance_charm',
        clockworkTrinket: this.equippedGear.brent?.clockworkTrinket ?? null,
      };
    }
    // Normalize older saves that previously triggered the removed Level 10 Northern Moorlands world refresh
    this.seenStoryBeats.delete('world_refresh_lv10_done');
    this.brentPartySnapshot = raw.brentPartySnapshot
      ? (JSON.parse(JSON.stringify(raw.brentPartySnapshot)) as SaveData)
      : null;
    this.llewPartySnapshot = raw.llewPartySnapshot
      ? (JSON.parse(JSON.stringify(raw.llewPartySnapshot)) as SaveData)
      : null;
    this.mStoryPartySnapshot = raw.mStoryPartySnapshot
      ? (JSON.parse(JSON.stringify(raw.mStoryPartySnapshot)) as SaveData)
      : null;
    if (typeof raw.cellarPartingLevel === 'number' && Number.isFinite(raw.cellarPartingLevel)) {
      this.cellarPartingLevel = Math.max(1, Math.min(20, Math.round(raw.cellarPartingLevel)));
    }
    if (raw.rivalBrothers && typeof raw.rivalBrothers === 'object') {
      for (const id of ['pemberton', 'orion', 'hawke'] as RivalBrotherId[]) {
        const savedBro = raw.rivalBrothers[id];
        if (savedBro && typeof savedBro === 'object') {
          this.rivalBrothers[id] = {
            ...this.rivalBrothers[id],
            ...savedBro,
            id,
          };
        }
      }
    }
    this.mergedOrion =
      raw.mergedOrion && typeof raw.mergedOrion === 'object' ? { ...raw.mergedOrion, name: 'Orion Llew' } : null;
    this.mergedHawke =
      raw.mergedHawke && typeof raw.mergedHawke === 'object' ? { ...raw.mergedHawke, name: 'Hawke Llew' } : null;
    this.mergedOrionGear =
      raw.mergedOrionGear && typeof raw.mergedOrionGear === 'object'
        ? {
            weapon: raw.mergedOrionGear.weapon ?? null,
            trinket: raw.mergedOrionGear.trinket ?? null,
            clockworkTrinket: raw.mergedOrionGear.clockworkTrinket ?? null,
          }
        : { weapon: null, trinket: null, clockworkTrinket: null };
    this.mergedHawkeGear =
      raw.mergedHawkeGear && typeof raw.mergedHawkeGear === 'object'
        ? {
            weapon: raw.mergedHawkeGear.weapon ?? null,
            trinket: raw.mergedHawkeGear.trinket ?? null,
            clockworkTrinket: raw.mergedHawkeGear.clockworkTrinket ?? null,
          }
        : { weapon: null, trinket: null, clockworkTrinket: null };
    this.mergedOrionMount = raw.mergedOrionMount ? sanitizeTamedMount(raw.mergedOrionMount) : null;
    this.mergedHawkeMount = raw.mergedHawkeMount ? sanitizeTamedMount(raw.mergedHawkeMount) : null;
    if (this.isMergedStoryActive()) {
      this.ensureMergedBrotherStats();
      this.ensureMergedBrotherMounts();
    }
    this.sanitizeActiveBranchInventory();
  }

  /**
   * Ensures B Story and L Story never leak or overwrite each other's owned equipment or equipped gear
   * when loading saves or switching branches via "Meanwhile...".
   */
  private sanitizeActiveBranchInventory(): void {
    if (this.activePartyBranch === 'llew_brothers') {
      const llewDefaults: Record<PartyMemberId, { bro: RivalBrotherId; weapon: string }> = {
        brent: { bro: 'pemberton', weapon: 'duelist_twin_rapiers' },
        path: { bro: 'orion', weapon: 'iron_cleaver_war_axe' },
        sullivan: { bro: 'hawke', weapon: 'knight_broad_greatsword' },
      };
      // Strip any B Story-exclusive weapons or soul-bound B Story items from L Story's ownedEquipment
      for (const id of [...this.ownedEquipment]) {
        const def = this.getEquipmentDef(id);
        if (!def) {
          this.ownedEquipment.delete(id);
          continue;
        }
        const isLlewUsable =
          this.canActivePartySlotEquipItem('brent', def) ||
          this.canActivePartySlotEquipItem('path', def) ||
          this.canActivePartySlotEquipItem('sullivan', def);
        if (!isLlewUsable) {
          this.ownedEquipment.delete(id);
        }
      }
      for (const slot of ['brent', 'path', 'sullivan'] as PartyMemberId[]) {
        const { bro, weapon: fallbackWeapon } = llewDefaults[slot];
        const eq = this.equippedGear[slot];
        const wDef = this.getEquipmentDef(eq.weapon);
        if (!wDef || !this.canActivePartySlotEquipItem(slot, wDef)) {
          eq.weapon = fallbackWeapon;
        }
        this.ownedEquipment.add(eq.weapon);
        this.rivalBrothers[bro].equippedWeaponId = eq.weapon;

        const tDef = this.getEquipmentDef(eq.trinket);
        if (eq.trinket && (!tDef || !this.canActivePartySlotEquipItem(slot, tDef))) {
          eq.trinket = null;
        }
        if (eq.trinket) this.ownedEquipment.add(eq.trinket);
        this.rivalBrothers[bro].equippedTrinketId = eq.trinket;

        const cwDef = this.getEquipmentDef(eq.clockworkTrinket ?? null);
        if (eq.clockworkTrinket && (!cwDef || !this.canActivePartySlotEquipItem(slot, cwDef))) {
          eq.clockworkTrinket = null;
        }
        if (eq.clockworkTrinket) this.ownedEquipment.add(eq.clockworkTrinket);
      }
    } else {
      // B Story: strip any L Story-gated items so branches stay 100% isolated (in M Story, both inventories are merged)
      const keepLlewGear = this.isMergedStoryActive();
      for (const id of [...this.ownedEquipment]) {
        const def = this.getEquipmentDef(id);
        if (!def || (!keepLlewGear && def.storyArcGated === 'llew_brothers')) {
          this.ownedEquipment.delete(id);
        }
      }
      for (const slot of ['brent', 'path', 'sullivan'] as PartyMemberId[]) {
        const eq = this.equippedGear[slot];
        const wDef = this.getEquipmentDef(eq.weapon);
        if (!wDef || wDef.storyArcGated === 'llew_brothers') {
          eq.weapon = DEFAULT_EQUIPPED_GEAR[slot].weapon;
        }
        this.ownedEquipment.add(eq.weapon);

        const tDef = this.getEquipmentDef(eq.trinket);
        if (eq.trinket && (!tDef || tDef.storyArcGated === 'llew_brothers')) {
          eq.trinket = null;
        }
        if (eq.trinket) this.ownedEquipment.add(eq.trinket);

        const cwDef = this.getEquipmentDef(eq.clockworkTrinket ?? null);
        if (eq.clockworkTrinket && (!cwDef || cwDef.storyArcGated === 'llew_brothers')) {
          eq.clockworkTrinket = null;
        }
        if (eq.clockworkTrinket) this.ownedEquipment.add(eq.clockworkTrinket);
      }
      this.syncHiddenWayLegendaryDrops();
    }
  }

  public syncHiddenWayLegendaryDrops(): void {
    if (this.isLlewPartyActive()) return;
    const mapping: ReadonlyArray<{ beats: string[]; itemId: string }> = [
      {
        beats: ['proto_realm_chest_brent_cloister_chest_brent_rapier', 'proto_realm_chest_llew_cloister_chest_brent_rapier'],
        itemId: 'memory_echo_rapier',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_path_staff', 'proto_realm_chest_llew_cloister_chest_path_staff'],
        itemId: 'memory_lantern_staff',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_orion_axe', 'proto_realm_chest_llew_cloister_chest_orion_axe'],
        itemId: 'memory_reaver_war_axe',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_hawke_greatsword', 'proto_realm_chest_llew_cloister_chest_hawke_greatsword'],
        itemId: 'memory_oath_greatsword',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_starlight_brooch', 'proto_realm_chest_llew_cloister_chest_starlight_brooch'],
        itemId: 'memory_starlight_brooch',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_aegis_crest', 'proto_realm_chest_llew_cloister_chest_aegis_crest'],
        itemId: 'memory_aegis_crest',
      },
      {
        beats: ['proto_realm_chest_brent_cloister_chest_choir_pendant', 'proto_realm_chest_llew_cloister_chest_choir_pendant'],
        itemId: 'memory_choir_pendant',
      },
      {
        beats: ['cloister_vigil_echoes_complete'],
        itemId: 'memory_vigil_signet',
      },
      {
        beats: ['cloister_chime_shrine_solved'],
        itemId: 'memory_unbroken_locket',
      },
    ];
    for (const entry of mapping) {
      if (entry.beats.some((b) => this.seenStoryBeats.has(b)) && this.getEquipmentDef(entry.itemId)) {
        this.ownedEquipment.add(entry.itemId);
      }
    }
  }

  public isMemberInActiveParty(member: EquipmentMemberId): boolean {
    if (this.activePartyBranch === 'llew_brothers') {
      if (member === 'pemberton') return !this.isPembertonAbsent();
      return member === 'orion' || member === 'hawke';
    }
    if (member === 'brent' || member === 'path') return true;
    if (member === 'sullivan') return Boolean(this.quest.sullivanJoined || this.quest.nickJoined);
    return false;
  }

  public useCordialOutOfBattle(member: PartyMemberId): { ok: boolean; message: string } {
    const isLlew = this.isLlewPartyActive();
    if ((!isLlew && !this.isMemberInActiveParty(member)) || (this.isPembertonAbsent() && member === 'brent')) {
      return { ok: false, message: 'That companion is not currently in the party.' };
    }
    if (this.stats.potions <= 0) {
      return { ok: false, message: 'No Traveler\'s Cordials left in the satchel.' };
    }
    const target = member === 'brent' ? this.stats : member === 'path' ? this.companion : this.sullivan;
    const name = isLlew
      ? member === 'brent'
        ? 'Pemberton'
        : member === 'path'
          ? 'Orion'
          : 'Hawke'
      : member === 'brent'
        ? 'Brent'
        : member === 'path'
          ? 'Path'
          : this.isNickActiveInParty()
            ? 'Nick'
            : 'Sullivan';
    if (target.hp <= 0) {
      return { ok: false, message: `${name} is fallen—use a Revival Tonic first!` };
    }
    if (target.hp >= target.maxHp && target.mp >= target.maxMp && target.sp >= target.maxSp) {
      return { ok: false, message: `${name} is already at full HP, WP, and SP!` };
    }
    const potencyPct = this.getAlchemyMasteryPerks().draughtPotencyPct;
    const mult = 1 + potencyPct / 100;
    const hpBefore = target.hp;
    const mpBefore = target.mp;
    const spBefore = target.sp;
    target.hp = Math.min(target.maxHp, target.hp + Math.round(45 * mult));
    target.mp = Math.min(target.maxMp, target.mp + Math.round(18 * mult));
    target.sp = Math.min(target.maxSp, target.sp + Math.round(22 * mult));
    this.stats.potions=Math.max(0,this.stats.potions-1);
  let h=[];
  return t.hp>o&&h.push(`+${t.hp-o} HP`),t.mp>d&&h.push(`+${t.mp-d} WP`),t.sp>u&&h.push(`+${t.sp-u} SP`),this.emitHudUpdate(),this.saveNow(), {
    ok:!0,message:`${a} drank a Traveler's Cordial and recovered ${h.join(", ")}!`
  }
  
  }
  useRevivalTonicOutOfBattle(r) {
    let e=this.isLlewPartyActive();
    if(!e&&!this.isMemberInActiveParty(r)||this.isPembertonAbsent()&&r==="brent")return {
      ok:!1,message:"That companion is not currently in the party."
    }
    ;
    if((this.stats.revivalTonics??0)<=0)return {
      ok:!1,message:"No Revival Tonics left in the satchel."
    }
    ;
    let t=r==="brent"?this.stats:r==="path"?this.companion:this.sullivan,a=e?r==="brent"?"Pemberton":r==="path"?"Orion":"Hawke":r==="brent"?"Brent":r==="path"?"Path":this.isNickActiveInParty()?"Nick":"Sullivan";
    if(t.hp>0)return {
      ok:!1,message:`${a} is already standing!`
    }
    ;
    let i=1+this.getAlchemyMasteryPerks().draughtPotencyPct/100,o=Math.min(t.maxHp,Math.max(18,Math.round(t.maxHp*.5*i)));
    return t.hp=o,t.mp=Math.min(t.maxMp,t.mp+Math.round(12*i)),this.stats.revivalTonics=Math.max(0,(this.stats.revivalTonics??0)-1),this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:`Revival Tonic revived ${a} with ${o} HP!`
    }
    
  }
  addRestorativePotion(r,e=1) {
    e<=0||(this.restorativePotions[r]=Math.max(0,(this.restorativePotions[r]??0)+e))
  }
  consumeRestorativePotion(r) {
    return(this.restorativePotions[r]??0)<=0?!1:(this.restorativePotions[r]=Math.max(0,(this.restorativePotions[r]??0)-1),!0)
  }
  getTotalRestorativePotions() {
    return Object.values(this.restorativePotions).reduce((r,e)=>r+Math.max(0,e??0),0)
  }
  useRestorativePotionOutOfBattle(r,e) {
    let t=RESTORATIVE_POTIONS.find(y=>y.id===r);
    if(!t)return {
      ok:!1,message:"Unknown restorative elixir."
    }
    ;
    if((this.restorativePotions[r]??0)<=0)return {
      ok:!1,message:`No ${t.name} left in the satchel.`
    }
    ;
    let a=this.isLlewPartyActive(),n=y=>a?y==="brent"?"Pemberton":y==="path"?"Orion":"Hawke":y==="brent"?"Brent":y==="path"?"Path":this.isNickActiveInParty()?"Nick":"Sullivan",i=y=>y==="brent"?this.stats:y==="path"?this.companion:this.sullivan,d=1+this.getAlchemyMasteryPerks().draughtPotencyPct/100;
    if(t.targetMode==="all_living") {
      let y=a?["brent","path","sullivan"]:this.isMemberInActiveParty("sullivan")?["brent","path","sullivan"]:["brent","path"];
      if(!y.some(x=> {
        let M=i(x);
        return M.hp>0&&(M.hp<M.maxHp||M.mp<M.maxMp||M.sp<M.maxSp)
      }
      ))return {
        ok:!1,message:"All living party members are already at full HP, WP, and SP!"
      }
      ;
      let w=Math.round(t.hpRestore*d),S=Math.round(t.mpRestore*d),_=Math.round(t.spRestore*d);
      for(let x of y) {
        let M=i(x);
        M.hp<=0||(M.hp=Math.min(M.maxHp,M.hp+w),M.mp=Math.min(M.maxMp,M.mp+S),M.sp=Math.min(M.maxSp,M.sp+_))
      }
      return this.consumeRestorativePotion(r),this.emitHudUpdate(),this.saveNow(), {
        ok:!0,message:`Used ${t.name} \u2014 restored +${w} HP, +${S} WP & +${_} SP to all living allies!`
      }
      
    }
    let u=e??"brent";
    if(!a&&!this.isMemberInActiveParty(u))return {
      ok:!1,message:"That companion is not currently in the party."
    }
    ;
    let h=i(u),c=n(u);
    if(t.targetMode==="fallen_ally") {
      if(h.hp>0)return {
        ok:!1,message:`${c} is already standing!`
      }
      ;
      let y=Math.min(1,t.reviveHpFrac??1),v=Math.min(h.maxHp,Math.max(20,Math.round(h.maxHp*y)));
      return h.hp=v,h.mp=Math.min(h.maxMp,h.mp+Math.round(t.mpRestore*d)),h.sp=Math.min(h.maxSp,h.sp+Math.round(t.spRestore*d)),this.consumeRestorativePotion(r),this.emitHudUpdate(),this.saveNow(), {
        ok:!0,message:`${t.name} revived ${c} with ${v} HP!`
      }
      
    }
    if(h.hp<=0)return {
      ok:!1,message:`${c} is fallen\u2014revive them first!`
    }
    ;
    if(h.hp>=h.maxHp&&h.mp>=h.maxMp&&h.sp>=h.maxSp)return {
      ok:!1,message:`${c} is already at full HP, WP, and SP!`
    }
    ;
    let p=h.hp,m=h.mp,f=h.sp;
    h.hp=Math.min(h.maxHp,h.hp+Math.round(t.hpRestore*d)),h.mp=Math.min(h.maxMp,h.mp+Math.round(t.mpRestore*d)),h.sp=Math.min(h.maxSp,h.sp+Math.round(t.spRestore*d)),this.consumeRestorativePotion(r);
    let g=[];
    return h.hp>p&&g.push(`+${h.hp-p} HP`),h.mp>m&&g.push(`+${h.mp-m} WP`),h.sp>f&&g.push(`+${h.sp-f} SP`),this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:`${c} drank a ${t.name} and recovered ${g.join(", ")}!`
    }
    
  }
  buildScaledSullivan(r) {
    let e=Math.max(0,r-1),t=INITIAL_SULLIVAN_STATS.maxHp+e*18,a=INITIAL_SULLIVAN_STATS.maxMp+e*8,n=INITIAL_SULLIVAN_STATS.maxSp+e*4;
    return {
      ...INITIAL_SULLIVAN_STATS,level:r,maxHp:t,hp:t,maxMp:a,mp:a,maxSp:n,sp:n,atk:INITIAL_SULLIVAN_STATS.atk+e*4,def:INITIAL_SULLIVAN_STATS.def+e*2,resonancePower:INITIAL_SULLIVAN_STATS.resonancePower+e*6
    }
    
  }
  syncSullivanForAmbush() {
    this.quest.sullivanJoined||(this.sullivan=this.buildScaledSullivan(this.stats.level))
  }
  isNickActiveInParty() {
    return this.soloNickReunionActive?!0:this.isLlewPartyActive()||this.isMergedStoryActive()?!1:!!(this.quest.nickJoined&&!this.quest.sullivanJoined)
  }
  beginSoloNickReunionBattle() {
    this.soloNickReunionActive||(this.soloNickReunionSnapshot= {
      sullivan: {
        ...this.sullivan
      }
      ,weapon:this.equippedGear.sullivan.weapon,trinket:this.equippedGear.sullivan.trinket,clockworkTrinket:this.equippedGear.sullivan.clockworkTrinket??null,resolve:this.resolve.sullivan
    }
    ,this.soloNickReunionActive=!0,this.sullivan.name="Nick",this.sullivan.level=25,this.sullivan.maxHp=350,this.sullivan.hp=350,this.sullivan.maxMp=145,this.sullivan.mp=145,this.sullivan.maxSp=110,this.sullivan.sp=110,this.sullivan.atk=58,this.sullivan.def=32,this.ownedEquipment.add("nick_amber_war_scythe"),this.ownedEquipment.add("nick_astral_compass_trinket"),this.equippedGear.sullivan.weapon="nick_amber_war_scythe",this.equippedGear.sullivan.trinket="nick_astral_compass_trinket",this.equippedGear.sullivan.clockworkTrinket=null,this.resolve.sullivan=55)
  }
  endSoloNickReunionBattle() {
    this.soloNickReunionActive&&(this.soloNickReunionActive=!1,this.soloNickReunionSnapshot&&(this.sullivan= {
      ...this.soloNickReunionSnapshot.sullivan
    }
    ,this.equippedGear.sullivan.weapon=this.soloNickReunionSnapshot.weapon,this.equippedGear.sullivan.trinket=this.soloNickReunionSnapshot.trinket,this.equippedGear.sullivan.clockworkTrinket=this.soloNickReunionSnapshot.clockworkTrinket,this.resolve.sullivan=this.soloNickReunionSnapshot.resolve,this.soloNickReunionSnapshot=null))
  }
  joinNick() {
    this.quest.nickJoined=!0,this.quest.sullivanJoined=!1,this.sullivan.name="Nick",this.sullivan.level=25,this.sullivan.maxHp=350,this.sullivan.hp=this.sullivan.maxHp,this.sullivan.maxMp=145,this.sullivan.mp=this.sullivan.maxMp,this.sullivan.maxSp=110,this.sullivan.sp=this.sullivan.maxSp,this.sullivan.atk=58,this.sullivan.def=32,this.ownedEquipment.add("nick_amber_war_scythe"),this.ownedEquipment.add("nick_astral_compass_trinket"),this.equippedGear.sullivan.weapon="nick_amber_war_scythe",this.equippedGear.sullivan.trinket="nick_astral_compass_trinket",this.equippedGear.sullivan.clockworkTrinket=null,(!this.partyMounts.sullivan||this.partyMounts.sullivan.coat!=="barley")&&(this.partyMounts.sullivan= {
      uid:"mount_barley_nick",name:"Barley",coat:"barley",coatLabel:"Cream-and-Taupe Pinto Cob",personalityId:"gentle",personality:"Steadfast & Loyal",bio:"Nick's faithful cream-and-taupe pinto cob\u2014steady on every road in Teyrnas, answering only to Nick's hand on the reins.",pos:null,bondByRider: {
        sullivan:160
      }
      ,lockedToMember:"sullivan"
    }
    ),gameEvents.emit("mounts:changed"),this.seenStoryBeats.add("crimson_dusk_resumed_post_mansion"),this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.emitCrimsonDuskHud(),this.emitHudUpdate(),this.saveNow()
  }
  removeNickFromParty() {
    this.quest.nickJoined=!1,this.quest.sullivanJoined=!1,this.partyMounts.sullivan=null,this.seenStoryBeats.add("nick_left_party_for_stronghold"),this.seenStoryBeats.add("stronghold_meanwhile_crimson_dusk_paused"),this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.crimsonDuskInteriorHudAccum=0,this.emitCrimsonDuskHud(),gameEvents.emit("mounts:changed"),this.emitHudUpdate(),this.saveNow()
  }
  joinSullivan() {
    this.quest.sullivanJoined||(this.quest.sullivanJoined=!0,this.sullivan.level<this.stats.level&&(this.sullivan=this.buildScaledSullivan(this.stats.level)),this.sullivan.hp<=0&&(this.sullivan.hp=Math.round(this.sullivan.maxHp*.6)),this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.emitCrimsonDuskHud(),this.emitHudUpdate(),this.saveNow())
  }
  setTrackedQuest(r,e=!0) {
    let t=r&&r.trim().length>0?r.trim():"main";
    this.trackedQuestId===t&&this.trackedQuestManual===e||(this.trackedQuestId=t,this.trackedQuestManual=e,this.emitHudUpdate(),this.saveNow())
  }
  clearManualTrackedQuest() {
    this.trackedQuestManual=!1
  }
  serialize() {
    return {
      schemaVersion:7,stats: {
        ...this.stats
      }
      ,companion: {
        ...this.companion
      }
      ,sullivan: {
        ...this.sullivan
      }
      ,quest: {
        ...this.quest
      }
      ,trackedQuestId:this.trackedQuestId,trackedQuestManual:this.trackedQuestManual,playerPos: {
        x:Math.round(this.playerPos.x),y:Math.round(this.playerPos.y)
      }
      ,defeatedSpawnIds:Array.from(this.defeatedSpawnIds),seenStoryBeats:Array.from(this.seenStoryBeats),collectedRelics:Array.from(this.collectedRelics),discoveredSites:Array.from(this.discoveredSites),gatheredNodeIds:Array.from(this.gatheredNodeIds),ingredients: {
        ...this.ingredients
      }
      ,monsterIngredients: {
        ...this.monsterIngredients
      }
      ,salvage: {
        ...this.salvage
      }
      ,battleGadgets: {
        ...this.battleGadgets
      }
      ,restorativePotions: {
        ...this.restorativePotions
      }
      ,weaponMods: {
        ...this.weaponMods
      }
      ,tinkerRotationOffset:this.tinkerRotationOffset,activeMealBuff:this.activeMealBuff? {
        ...this.activeMealBuff
      }
      :null,activeAlchemyBuff:this.activeAlchemyBuff? {
        ...this.activeAlchemyBuff
      }
      :null,weaponImbues: {
        ...this.weaponImbues
      }
      ,alchemyBrews:this.alchemyBrews,alchemyXp:this.alchemyXp,hawkeAlchemyBrews:this.hawkeAlchemyBrews,hawkeAlchemyXp:this.hawkeAlchemyXp,clearedArenaTiers:Array.from(this.clearedArenaTiers),activeTarotPerk:this.activeTarotPerk? {
        ...this.activeTarotPerk
      }
      :null,silverRibbons:this.silverRibbons,mealsCooked:this.mealsCooked,battlesWon:this.battlesWon,playTimeSeconds:Math.floor(this.playTimeSeconds),campfireRests:this.campfireRests,clearedDungeons:Array.from(this.clearedDungeons),secretBossDefeated:this.secretBossDefeated,visitedLocations:Array.from(this.visitedLocations),acceptedBounties:Array.from(this.acceptedBounties),slainBounties:Array.from(this.slainBounties),claimedBounties:Array.from(this.claimedBounties),bountyProgress: {
        ...this.bountyProgress
      }
      ,activeMerchantQuest:this.activeMerchantQuest? {
        ...this.activeMerchantQuest
      }
      :null,ownedEquipment:Array.from(this.ownedEquipment),equippedGear: {
        brent: {
          ...this.equippedGear.brent
        }
        ,path: {
          ...this.equippedGear.path
        }
        ,sullivan: {
          ...this.equippedGear.sullivan
        }
        
      }
      ,acceptedBookQuests:Array.from(this.acceptedBookQuests),foundBooks:Array.from(this.foundBooks),returnedBooks:Array.from(this.returnedBooks),rareFishCaught:Array.from(this.rareFishCaught),clearedMiniCrypts:Array.from(this.clearedMiniCrypts),graveyardWardedGraves:Array.from(this.graveyardWardedGraves),learnedHunterWards:Array.from(this.learnedHunterWards),silverLungeRank:this.silverLungeRank,oakbreakerRank:this.oakbreakerRank,llewSkillRanks: {
        ...this.llewSkillRanks
      }
      ,recoveredSpellbooks:Array.from(this.recoveredSpellbooks),resolve: {
        ...this.resolve
      }
      ,crimsonDuskActive:this.crimsonDuskActive,crimsonDuskTimer:this.crimsonDuskTimer,crimsonDuskCutsceneSeen:this.crimsonDuskCutsceneSeen,sullivanVeiledUnlocked:this.sullivanVeiledUnlocked,sullivanStarlightUnlocked:this.sullivanStarlightUnlocked,ambushFallbackTimer:this.ambushFallbackTimer,exploredMapCells:encodeCellBitset(this.exploredMapCells,MAP_FOG_COLS*MAP_FOG_ROWS),exploredSouthRoadCells:encodeCellBitset(this.exploredSouthRoadCells,4608),exploredSouthCoastCells:encodeCellBitset(this.exploredSouthCoastCells,3072),partyMounts: {
        brent:cloneMountData(this.partyMounts.brent),path:cloneMountData(this.partyMounts.path),sullivan:cloneMountData(this.partyMounts.sullivan)
      }
      ,stabledMounts:this.stabledMounts.map(r=>cloneMountData(r)),horseTamingCutsceneSeen:this.horseTamingCutsceneSeen,horseRaceWins:this.horseRaceWins,honeyedOatTreats:this.honeyedOatTreats,mounted:this.mounted,savedLocation:cloneSavedLocation(this.savedLocation)?? {
        scene:"OverworldScene",x:Math.round(this.playerPos.x),y:Math.round(this.playerPos.y)
      }
      ,storyQuestTitle:getStoryQuestTitle(this.quest,this.seenStoryBeats,this.activePartyBranch),advancedJobs: {
        brent: {
          trialCompleted:this.advancedJobs.brent.trialCompleted,activeJob:this.advancedJobs.brent.activeJob,jobs:Object.fromEntries(Object.entries(this.advancedJobs.brent.jobs).map(([r,e])=>[r,e? {
            ...e
          }
          : {
            rank:1,xp:0
          }
          ]))
        }
        ,path: {
          trialCompleted:this.advancedJobs.path.trialCompleted,activeJob:this.advancedJobs.path.activeJob,jobs:Object.fromEntries(Object.entries(this.advancedJobs.path.jobs).map(([r,e])=>[r,e? {
            ...e
          }
          : {
            rank:1,xp:0
          }
          ]))
        }
        
      }
      ,activePartyBranch:this.activePartyBranch,brentPartySnapshot:this.isMergedStoryActive()&&this.seenStoryBeats.has("m_story_inventory_merged")?null:this.brentPartySnapshot?compactSaveSnapshotForStorage(this.brentPartySnapshot):null,llewPartySnapshot:this.isMergedStoryActive()&&this.seenStoryBeats.has("m_story_inventory_merged")?null:this.llewPartySnapshot?compactSaveSnapshotForStorage(this.llewPartySnapshot):null,mStoryPartySnapshot:this.mStoryPartySnapshot?compactSaveSnapshotForStorage(this.mStoryPartySnapshot):null,cellarPartingLevel:this.cellarPartingLevel,rivalBrothers: {
        pemberton: {
          ...this.rivalBrothers.pemberton
        }
        ,orion: {
          ...this.rivalBrothers.orion
        }
        ,hawke: {
          ...this.rivalBrothers.hawke
        }
        
      }
      ,mergedOrion:this.isMergedStoryActive()? {
        ...this.getMergedOrionStats()
      }
      :null,mergedHawke:this.isMergedStoryActive()? {
        ...this.getMergedHawkeStats()
      }
      :null,mergedOrionGear:this.isMergedStoryActive()? {
        ...this.getMergedBrotherGear("orion")
      }
      :null,mergedHawkeGear:this.isMergedStoryActive()? {
        ...this.getMergedBrotherGear("hawke")
      }
      :null,mergedOrionMount:this.isMergedStoryActive()?cloneMountData(this.getMergedOrionMount()):null,mergedHawkeMount:this.isMergedStoryActive()?cloneMountData(this.getMergedHawkeMount()):null
    }
    
  }
  getActivePartyMembers() {
    return this.isLlewPartyActive()?this.isPembertonAbsent()?["path","sullivan"]:["brent","path","sullivan"]:this.quest.sullivanJoined||this.isNickActiveInParty()?["brent","path","sullivan"]:["brent","path"]
  }
  canTameWildHorses() {
    return!this.isLlewPartyActive()
  }
  isMountLocked(r) {
    return r?!!(r.lockedToMember||r.coat==="barley"||r.uid==="mount_barley_nick"||r.uid==="mount_llew_sovereign"||r.uid==="mount_llew_ironwood"||r.uid==="mount_llew_cinder"):!1
  }
  getMount(r) {
    return this.partyMounts[r]??null
  }
  getMountedMembers() {
    return this.getActivePartyMembers().filter(r=>!!this.partyMounts[r])
  }
  hasAnyMount() {
    return this.isMergedStoryActive()&&!this.isLlewPartyActive()?!0:this.getMountedMembers().length>0
  }
  getMountBond(r) {
    let e=this.partyMounts[r];
    return e?getMountBondInfo(e,r):null
  }
  getMountSpeedMultiplier(r) {
    let e=this.getMountBond(r);
    return e?1+e.speedBonusPct/100:1
  }
  addMountBond(r,e,t) {
    let a=this.partyMounts[r];
    if(!a||!Number.isFinite(e)||e<=0)return {
      leveledUp:!1,bond:a?getMountBondInfo(a,r):null
    }
    ;
    a.bondByRider||(a.bondByRider= {
      
    }
    );
    let n=a.bondByRider[r]??0,i=getHorseBondInfo(n),o=Math.max(0,Math.min(HORSE_BOND_MAX,n+e));
    a.bondByRider[r]=Math.round(o*100)/100;
    let d=getHorseBondInfo(o),u=d.level>i.level;
    return u&&!t?.silent&&gameEvents.emit("horse:bond-tier-up", {
      member:r,mountName:a.name,bond:d
    }
    ), {
      leveledUp:u,bond:d
    }
    
  }
  getMountGroomCooldownSec(r) {
    let t=(this.mountGroomCooldownUntil[r]??0)-Date.now();
    return t>0?Math.ceil(t/1e3):0
  }
  careForPartyMount(r,e) {
    let t=this.partyMounts[r];
    if(!t)return {
      ok:!1,reason:"No mount assigned."
    }
    ;
    if(e==="groom") {
      let i=this.getMountGroomCooldownSec(t.uid);
      if(i>0)return {
        ok:!1,reason:`${t.name} was just groomed (${i}s).`
      }
      ;
      if(this.stats.coin<10)return {
        ok:!1,reason:`Need ${PARTY_GROOM_FEE} Coin for grooming supplies & hoof oil.`
      }
      ;
      this.stats.coin-=10,this.mountGroomCooldownUntil[t.uid]=Date.now()+15000;
      let o=3,d=this.addMountBond(r,o);
      return gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
        ok:!0,bondGain:o,leveledUp:d.leveledUp,bond:d.bond
      }
      
    }
    if(this.stats.coin<18)return {
      ok:!1,reason:`Need ${PARTY_FEED_FEE} Coin for oats & crisp apples.`
    }
    ;
    this.stats.coin-=18;
    let a=6,n=this.addMountBond(r,a);
    return gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,bondGain:a,leveledUp:n.leveledUp,bond:n.bond
    }
    
  }
  getStabledMount(r) {
    return r<0||r>=6?null:this.stabledMounts[r]??null
  }
  getStabledCount() {
    return this.stabledMounts.filter(Boolean).length
  }
  boardMountInStall(r,e,t=25) {
    if(e<0||e>=6)return {
      ok:!1,reason:"Invalid stall."
    }
    ;
    if(this.stabledMounts[e])return {
      ok:!1,reason:"That stall is already occupied."
    }
    ;
    let a=this.partyMounts[r];
    if(!a)return {
      ok:!1,reason:"No mount assigned to board."
    }
    ;
    if(this.isMountLocked(a))return {
      ok:!1,reason:`${a.name} stays exclusively with Nick and cannot be boarded.`
    }
    ;
    if(this.stats.coin<t)return {
      ok:!1,reason:`Need ${t} Coin to board a horse.`
    }
    ;
    this.stats.coin-=t;
    let n=cloneMountData(a);
    return n.pos=null,this.stabledMounts[e]=n,this.partyMounts[r]=null,this.hasAnyMount()||(this.mounted=!1),gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,mount:n
    }
    
  }
  swapOrTakeStabledMount(r,e,t=18) {
    if(e<0||e>=6)return {
      ok:!1,reason:"Invalid stall."
    }
    ;
    let a=this.stabledMounts[e];
    if(!a)return {
      ok:!1,reason:"That stall is empty."
    }
    ;
    let n=this.partyMounts[r];
    if(this.isMountLocked(n))return {
      ok:!1,reason:`${n.name} stays exclusively with Nick and cannot be swapped out.`
    }
    ;
    if(this.stats.coin<t)return {
      ok:!1,reason:`Need ${t} Coin for stable service.`
    }
    ;
    this.stats.coin-=t;
    let i=cloneMountData(a);
    i.pos=null;
    let o=n?cloneMountData(n):null;
    return o&&(o.pos=null),this.partyMounts[r]=i,this.stabledMounts[e]=o,gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,taken:i,boarded:o
    }
    
  }
  careForStabledMount(r,e=22) {
    if(r<0||r>=6)return {
      ok:!1,reason:"Invalid stall."
    }
    ;
    let t=this.stabledMounts[r];
    if(!t)return {
      ok:!1,reason:"That stall is empty."
    }
    ;
    if(this.stats.coin<e)return {
      ok:!1,reason:`Need ${e} Coin for oats, apples, and grooming.`
    }
    ;
    this.stats.coin-=e,t.bondByRider||(t.bondByRider= {
      
    }
    );
    let a=[],n=this.getActivePartyMembers();
    for(let i of n) {
      let o=t.bondByRider[i]??0,d=getHorseBondInfo(o),u=Math.min(HORSE_BOND_MAX,o+5);
      t.bondByRider[i]=Math.round(u*100)/100;
      let h=getHorseBondInfo(u);
      h.level>d.level&&(a.push( {
        member:i,bond:h
      }
      ),gameEvents.emit("horse:bond-tier-up", {
        member:i,mountName:t.name,bond:h
      }
      ))
    }
    return gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,mountName:t.name,leveledUps:a
    }
    
  }
  careForAllStabledMounts(r=32) {
    let e=[];
    for(let a=0;
    a<6;
    a++)this.stabledMounts[a]&&e.push(a);
    if(e.length===0)return {
      ok:!1,reason:"No horses are currently stabled here."
    }
    ;
    if(this.stats.coin<r)return {
      ok:!1,reason:`Need ${r} Coin for stable oats, apples, and currying.`
    }
    ;
    this.stats.coin-=r;
    let t=this.getActivePartyMembers();
    for(let a of e) {
      let n=this.stabledMounts[a];
      if(n) {
        n.bondByRider||(n.bondByRider= {
          
        }
        );
        for(let i of t) {
          let o=n.bondByRider[i]??0,d=getHorseBondInfo(o),u=Math.min(HORSE_BOND_MAX,o+10);
          n.bondByRider[i]=Math.round(u*100)/100;
          let h=getHorseBondInfo(u);
          h.level>d.level&&gameEvents.emit("horse:bond-tier-up", {
            member:i,mountName:n.name,bond:h
          }
          )
        }
        
      }
      
    }
    return gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,count:e.length
    }
    
  }
  careForAllPartyMounts(r=32) {
    let e=this.getMountedMembers();
    if(e.length===0)return {
      ok:!1,reason:"No party members currently have a mount assigned."
    }
    ;
    if(this.stats.coin<r)return {
      ok:!1,reason:`Need ${r} Coin for stable oats, apples, and currying.`
    }
    ;
    this.stats.coin-=r;
    for(let t of e)this.addMountBond(t,6);
    return gameEvents.emit("mounts:changed"),this.emitHudUpdate(), {
      ok:!0,count:e.length
    }
    
  }
  releaseStabledMount(r) {
    if(r<0||r>=6)return null;
    let e=this.stabledMounts[r];
    return!e||this.isMountLocked(e)?null:(this.stabledMounts[r]=null,gameEvents.emit("mounts:changed", {
      released:e
    }
    ),this.emitHudUpdate(),e)
  }
  assignMount(r,e) {
    let t=this.partyMounts[r]??null;
    return this.isMountLocked(t)&&t?.uid!==e.uid||this.isMountLocked(e)&&e.lockedToMember&&e.lockedToMember!==r||(this.partyMounts[r]=cloneMountData(e),gameEvents.emit("mounts:changed"),this.emitHudUpdate(),this.saveNow()),t
  }
  swapMounts(r,e) {
    if(r===e||this.isHearthguardPartyActive())return;
    let t=this.partyMounts[r]??null,a=this.partyMounts[e]??null;
    this.isMountLocked(t)||this.isMountLocked(a)||(this.partyMounts[r]=a,this.partyMounts[e]=t,this.hasAnyMount()||(this.mounted=!1),gameEvents.emit("mounts:changed"),this.emitHudUpdate(),this.saveNow())
  }
  releaseMount(r) {
    let e=this.partyMounts[r]??null;
    return!e||this.isMountLocked(e)?null:(this.partyMounts[r]=null,this.hasAnyMount()||(this.mounted=!1),gameEvents.emit("mounts:changed", {
      released:e
    }
    ),this.emitHudUpdate(),this.saveNow(),e)
  }
  setMountPos(r,e) {
    let t=this.partyMounts[r];
    t&&(t.pos=e? {
      x:Math.round(e.x),y:Math.round(e.y)
    }
    :null)
  }
  revealMapAround(r,e,t=920) {
    let a=33600/MAP_FOG_COLS,n=9450/MAP_FOG_ROWS,i=Math.max(0,Math.floor((r-t)/a)),o=Math.min(MAP_FOG_COLS-1,Math.floor((r+t)/a)),d=Math.max(0,Math.floor((e- -2650-t)/n)),u=Math.min(MAP_FOG_ROWS-1,Math.floor((e- -2650+t)/n)),h=!1;
    for(let c=d;
    c<=u;
    c++) {
      let p=-2650+(c+.5)*n;
      for(let m=i;
      m<=o;
      m++) {
        let f=(m+.5)*a;
        if(Math.hypot(f-r,p-e)<=t+Math.max(a,n)*.45) {
          let g=c*MAP_FOG_COLS+m;
          this.exploredMapCells.has(g)||(this.exploredMapCells.add(g),h=!0)
        }
        
      }
      
    }
    return h
  }
  revealSouthRoadAround(r,e,t=1350) {
    let i=COAST_WORLD_SPAN_X/48,o=COAST_WORLD_HEIGHT/96,d=r-COAST_WORLD_MIN_X,u=Math.max(0,Math.floor((d-t)/i)),h=Math.min(47,Math.floor((d+t)/i)),c=Math.max(0,Math.floor((e-t)/o)),p=Math.min(95,Math.floor((e+t)/o)),m=!1;
    for(let f=c;
    f<=p;
    f++) {
      let g=(f+.5)*o;
      for(let y=u;
      y<=h;
      y++) {
        let v=COAST_WORLD_MIN_X+(y+.5)*i;
        if(Math.hypot(v-r,g-e)<=t+Math.max(i,o)*.45) {
          let w=f*48+y;
          this.exploredSouthRoadCells.has(w)||(this.exploredSouthRoadCells.add(w),m=!0)
        }
        
      }
      
    }
    return m
  }
  isSouthRoadRevealed(r,e) {
    let n=Math.max(0,Math.min(47,Math.floor((r-COAST_WORLD_MIN_X)/COAST_WORLD_SPAN_X*48))),i=Math.max(0,Math.min(95,Math.floor(e/COAST_WORLD_HEIGHT*96)));
    return this.exploredSouthRoadCells.has(i*48+n)
  }
  getSouthRoadExploredPercent() {
    return Math.min(100,Math.round(this.exploredSouthRoadCells.size/4608*100))
  }
  revealSouthCoastAround(r,e,t=1350) {
    if (!this.exploredSouthCoastCells) this.exploredSouthCoastCells = new Set();
    let i=SOUTH_WORLD_SPAN_X/48,o=SOUTH_WORLD_HEIGHT/64,d=r-SOUTH_WORLD_MIN_X,u=Math.max(0,Math.floor((d-t)/i)),h=Math.min(47,Math.floor((d+t)/i)),c=Math.max(0,Math.floor((e-t)/o)),p=Math.min(63,Math.floor((e+t)/o)),m=!1;
    for(let f=c;
    f<=p;
    f++) {
      let g=(f+.5)*o;
      for(let y=u;
      y<=h;
      y++) {
        let v=SOUTH_WORLD_MIN_X+(y+.5)*i;
        if(Math.hypot(v-r,g-e)<=t+Math.max(i,o)*.45) {
          let w=f*48+y;
          this.exploredSouthCoastCells.has(w)||(this.exploredSouthCoastCells.add(w),m=!0)
        }
        
      }
      
    }
    return m
  }
  isSouthCoastRevealed(r,e) {
    if (!this.exploredSouthCoastCells) this.exploredSouthCoastCells = new Set();
    let n=Math.max(0,Math.min(47,Math.floor((r-SOUTH_WORLD_MIN_X)/SOUTH_WORLD_SPAN_X*48))),i=Math.max(0,Math.min(63,Math.floor(e/SOUTH_WORLD_HEIGHT*64)));
    return this.exploredSouthCoastCells.has(i*48+n)
  }
  getSouthCoastExploredPercent() {
    if (!this.exploredSouthCoastCells) this.exploredSouthCoastCells = new Set();
    return Math.min(100,Math.round(this.exploredSouthCoastCells.size/3072*100))
  }
  isMapRevealed(r,e) {
    let t=33600/MAP_FOG_COLS,a=9450/MAP_FOG_ROWS,n=Math.max(0,Math.min(MAP_FOG_COLS-1,Math.floor(r/t))),i=Math.max(0,Math.min(MAP_FOG_ROWS-1,Math.floor((e- -2650)/a)));
    return this.exploredMapCells.has(i*MAP_FOG_COLS+n)
  }
  getExploredMapPercent() {
    let r=33600/MAP_FOG_COLS,e=9450/MAP_FOG_ROWS,t=0,a=0;
    for(let n=0;
    n<MAP_FOG_ROWS;
    n++) {
      let i=-2650+(n+.5)*e;
      for(let o=0;
      o<MAP_FOG_COLS;
      o++) {
        let d=(o+.5)*r;
        isInsideWorldBounds(d,i,0)&&(t++,this.exploredMapCells.has(n*MAP_FOG_COLS+o)&&a++)
      }
      
    }
    return t<=0?0:Math.min(100,Math.round(a/t*100))
  }
  getDungeonExploredSet(r,e) {
    let t=`${r}:f${e}`,a=this.dungeonExploredCells[t];
    return a||(a=new Set,this.dungeonExploredCells[t]=a),a
  }
  revealDungeonMapAround(r,e,t,a,n,i,o=320) {
    let d=this.getDungeonExploredSet(r,e),u=n/DUNGEON_MAP_FOG_COLS,h=i/DUNGEON_MAP_FOG_ROWS,c=Math.max(0,Math.floor((t-o)/u)),p=Math.min(DUNGEON_MAP_FOG_COLS-1,Math.floor((t+o)/u)),m=Math.max(0,Math.floor((a-o)/h)),f=Math.min(DUNGEON_MAP_FOG_ROWS-1,Math.floor((a+o)/h)),g=!1;
    for(let y=m;
    y<=f;
    y++) {
      let v=(y+.5)*h;
      for(let w=c;
      w<=p;
      w++) {
        let S=(w+.5)*u;
        if(Math.hypot(S-t,v-a)<=o+Math.max(u,h)*.45) {
          let _=y*DUNGEON_MAP_FOG_COLS+w;
          d.has(_)||(d.add(_),g=!0)
        }
        
      }
      
    }
    return g
  }
  isDungeonMapRevealed(r,e,t,a,n,i) {
    let o=this.getDungeonExploredSet(r,e),d=n/DUNGEON_MAP_FOG_COLS,u=i/DUNGEON_MAP_FOG_ROWS,h=Math.max(0,Math.min(DUNGEON_MAP_FOG_COLS-1,Math.floor(t/d))),c=Math.max(0,Math.min(DUNGEON_MAP_FOG_ROWS-1,Math.floor(a/u)));
    return o.has(c*DUNGEON_MAP_FOG_COLS+h)
  }
  getDungeonFloorExploredPercent(r) {
    let e=this.getDungeonExploredSet(r.dungeonId,r.floorIndex),t=r.floorW/DUNGEON_MAP_FOG_COLS,a=r.floorH/DUNGEON_MAP_FOG_ROWS,n=0,i=0;
    for(let o=0;
    o<DUNGEON_MAP_FOG_ROWS;
    o++) {
      let d=(o+.5)*a;
      if(!(d<r.marginTop-16||d>r.floorH-r.marginBottom+16))for(let u=0;
      u<DUNGEON_MAP_FOG_COLS;
      u++) {
        let h=(u+.5)*t;
        h<r.marginX-16||h>r.floorW-r.marginX+16||(n++,e.has(o*DUNGEON_MAP_FOG_COLS+u)&&i++)
      }
      
    }
    return n>0?Math.min(100,Math.round(i/n*100)):0
  }
  getMerchantQuestStatus() {
    if(!this.activeMerchantQuest)return null;
    let r=MERCHANT_QUEST_POOL.find(t=>t.id===this.activeMerchantQuest?.questId);
    if(!r)return null;
    let e=r.kind==="gather"&&r.ingredient?this.ingredients[r.ingredient]??0:this.activeMerchantQuest.progress;
    return {
      template:r,current:Math.min(e,r.targetCount),target:r.targetCount,ready:e>=r.targetCount
    }
    
  }
  isMerchantQuestCompletable(r) {
    if(r.requiresEasternGate&&!this.quest.easternGateUnlocked)return!1;
    if(!this.quest.easternGateUnlocked&&r.kind==="gather"&&r.ingredient&&r.ingredient!=="fish") {
      let t=this.ingredients[r.ingredient]??0;
      for(let a of OVERWORLD_FORAGE_NODES)a.ingredient===r.ingredient&&a.x<22800-150&&!this.gatheredNodeIds.has(a.id)&&(t+=a.amount);
      if(t<r.targetCount)return!1
    }
    return!0
  }
  assignRandomMerchantQuest() {
    let r=this.activeMerchantQuest?.questId,e=MERCHANT_QUEST_POOL.filter(i=>this.isMerchantQuestCompletable(i)),t=e.length>0?e:MERCHANT_QUEST_POOL.filter(i=>i.kind==="battle"||i.ingredient==="fish"),a=t.filter(i=>i.id!==r),n=a[Math.floor(Math.random()*a.length)]??t[0]??MERCHANT_QUEST_POOL[0];
    return this.activeMerchantQuest= {
      questId:n.id,progress:0
    }
    ,this.emitHudUpdate(),this.saveNow(),n
  }
  completeMerchantQuest() {
    let r=this.getMerchantQuestStatus();
    if(!r||!r.ready)return null;
    let e=r.template;
    e.kind==="gather"&&e.ingredient&&(this.ingredients[e.ingredient]=Math.max(0,(this.ingredients[e.ingredient]??0)-e.targetCount)),this.stats.coin+=e.coinReward;
    let t=e.potionReward??0;
    t>0&&(this.stats.potions+=t);
    let a=this.applyPartyXp(e.xpReward);
    return this.activeMerchantQuest=null,this.emitHudUpdate(),this.saveNow(), {
      title:e.title,coin:e.coinReward,xp:e.xpReward,potions:t,leveledUp:a.leveledUp
    }
    
  }
  getBountyProgress(r) {
    let e=BRIARHOLLOW_BOUNTIES.find(n=>n.id===r),t=e?.targetCount??1;
    if(this.slainBounties.has(r)||this.claimedBounties.has(r))return {
      current:t,target:t
    }
    ;
    if(!e||t<=1)return {
      current:0,target:1
    }
    ;
    let a=this.bountyProgress[r]??0;
    return {
      current:Math.min(t,a),target:t
    }
    
  }
  acceptBounty(r) {
    if(this.acceptedBounties.has(r)||this.claimedBounties.has(r))return!1;
    let e=BRIARHOLLOW_BOUNTIES.find(a=>a.id===r);
    if(!e)return!1;
    this.acceptedBounties.add(r);
    let t=e.targetCount??1;
    return t>1&&(this.bountyProgress[r]??0)>=t&&this.slainBounties.add(r),this.emitHudUpdate(),this.saveNow(),!0
  }
  claimBounty(r) {
    if(!this.slainBounties.has(r)||this.claimedBounties.has(r))return null;
    let e=BRIARHOLLOW_BOUNTIES.find(n=>n.id===r);
    if(!e)return null;
    this.claimedBounties.add(r);
    let t=Math.max(5,Math.round(e.rewards.coin*.75));
    if(this.stats.coin+=t,e.rewards.potions&&(this.stats.potions+=e.rewards.potions),e.rewards.revivalTonics&&(this.stats.revivalTonics=(this.stats.revivalTonics??0)+e.rewards.revivalTonics),e.rewards.monsterCoins&&this.addMonsterCoins(e.rewards.monsterCoins),e.rewards.ingredients) {
      let n=["moonleaf","mushroom","briarberry"];
      for(let i of n) {
        let o=e.rewards.ingredients[i]??0;
        o>0&&(this.ingredients[i]=(this.ingredients[i]??0)+o)
      }
      
    }
    e.rewards.monsterIngredients&&this.addMonsterIngredients(e.rewards.monsterIngredients),e.rewards.atkBonus&&(this.stats.atk+=e.rewards.atkBonus,this.companion.atk+=e.rewards.atkBonus,this.sullivan.atk+=e.rewards.atkBonus),e.rewards.defBonus&&(this.stats.def+=e.rewards.defBonus,this.companion.def+=e.rewards.defBonus,this.sullivan.def+=e.rewards.defBonus),e.rewards.maxMpBonus&&(this.stats.maxMp+=e.rewards.maxMpBonus,this.stats.mp=Math.min(this.stats.maxMp,this.stats.mp+e.rewards.maxMpBonus),this.companion.maxMp+=e.rewards.maxMpBonus,this.companion.mp=Math.min(this.companion.maxMp,this.companion.mp+e.rewards.maxMpBonus),this.sullivan.maxMp+=e.rewards.maxMpBonus,this.sullivan.mp=Math.min(this.sullivan.maxMp,this.sullivan.mp+e.rewards.maxMpBonus));
    let a=this.applyPartyXp(e.rewards.xp);
    return this.emitHudUpdate(),this.saveNow(), {
      leveledUp:a.leveledUp,newLevel:a.newLevel,pathNewLevel:a.pathNewLevel,summary:e.rewardSummary
    }
    
  }
  visitLocation(r) {
    return this.visitedLocations.has(r)?!1:(this.visitedLocations.add(r),this.emitHudUpdate(),this.saveNow(),!0)
  }
  async saveNow(r=!1) {
    if(!r)return {
      ok:!0,bytes:0
    }
    ;
    let e=this.liveLocationCapturer?.()??null;
    e&&(this.savedLocation=cloneSavedLocation(e),e.scene==="OverworldScene"?this.playerPos= {
      x:Math.round(e.x),y:Math.round(e.y)
    }
    :e.returnPos&&(this.playerPos= {
      x:Math.round(e.returnPos.x),y:Math.round(e.returnPos.y)
    }
    )),this.highScore=Math.max(this.highScore,this.getScore());
    let t=this.serialize(),a=JSON.stringify(t).length;
    a>58000&&(t.brentPartySnapshot&&(t.brentPartySnapshot.exploredMapCells="",t.brentPartySnapshot.exploredSouthRoadCells="",t.brentPartySnapshot.exploredSouthCoastCells=""),t.llewPartySnapshot&&(t.llewPartySnapshot.exploredMapCells="",t.llewPartySnapshot.exploredSouthRoadCells="",t.llewPartySnapshot.exploredSouthCoastCells=""),a=JSON.stringify(t).length);
    let n=await storageSet(slotKey(this.activeSlot),t);
    return n.ok||(await this.compactLegacySlotsInStorage(),n=await storageSet(slotKey(this.activeSlot),t)),n.ok?(this.hasSavedGame=!0,await storageSet(ACTIVE_SLOT_KEY,this.activeSlot),await storageSet(HIGH_SCORE_KEY,this.highScore),this.slotSummaries[this.activeSlot-1]=summarizeSaveData(this.activeSlot,t),gameEvents.emit("slots:updated", {
      activeSlot:this.activeSlot,slots:this.slotSummaries,hasSavedGame:this.hasSavedGame
    }
    ), {
      ok:!0,bytes:a
    }
    ):(console.warn(`[Save] Failed to persist slot ${this.activeSlot} (${a} bytes):`,n.error??"unknown error"), {
      ok:!1,error:n.error,bytes:a
    }
    )
  }
  async saveToSlot(r) {
    let e=this.activeSlot;
    this.activeSlot=r;
    let t=await this.saveNow(!0);
    return t.ok||(this.activeSlot=e),t
  }
  async loadSlot(r) {
    let e=await storageGet(slotKey(r),null);
    return!e||typeof e!="object"||!e.stats?!1:(this.activeSlot=r,await storageSet(ACTIVE_SLOT_KEY,r),this.applySaveData(e),this.hasSavedGame=!0,this.emitHudUpdate(),await this.refreshSlotSummaries(),!0)
  }
  async startNewInSlot(r) {
    if(r)this.activeSlot=r;
    else {
      let e=this.slotSummaries.find(t=>t.empty);
      e&&(this.activeSlot=e.slot)
    }
    await this.resetNewGame(),gameEvents.emit("slots:updated", {
      activeSlot:this.activeSlot,slots:this.slotSummaries,hasSavedGame:this.hasSavedGame
    }
    )
  }
  async deleteSlot(r) {
    if(await storageDelete(slotKey(r)),this.slotSummaries[r-1]=summarizeSaveData(r,null),this.hasSavedGame=this.slotSummaries.some(e=>!e.empty),this.activeSlot===r) {
      let e=this.slotSummaries.find(t=>!t.empty);
      e?(this.activeSlot=e.slot,await storageSet(ACTIVE_SLOT_KEY,this.activeSlot)):this.savedLocation=null
    }
    gameEvents.emit("slots:updated", {
      activeSlot:this.activeSlot,slots:this.slotSummaries,hasSavedGame:this.hasSavedGame
    }
    )
  }
  async exportAllSavesJson() {
    let r= {
      
    }
    ;
    for(let a of [1,2,3,4,5]) {
      let n=slotKey(a),i=await storageGet(n,null);
      i&&typeof i=="object"&&i.stats&&(r[n]=i)
    }
    let e=await storageGet(ACTIVE_SLOT_KEY,null);
    e!==null&&[1,2,3,4,5].includes(e)&&(r[ACTIVE_SLOT_KEY]=e);
    let t=await storageGet(HIGH_SCORE_KEY,null);
    return typeof t=="number"&&(r[HIGH_SCORE_KEY]=t),JSON.stringify( {
      format:"teyrnas-saves-v1",exportedAt:new Date().toISOString(),keys:r
    }
    ,null,2)
  }
  async importAllSavesJson(r) {
    let e=JSON.parse(r);
    if(!e||typeof e!="object")throw new Error("Save file must be a JSON object.");
    let t=e.format==="teyrnas-saves-v1"&&e.keys&&typeof e.keys=="object"?e.keys:e,a=new Set([...SAVE_SLOTS.map(i=>slotKey(i)),ACTIVE_SLOT_KEY,HIGH_SCORE_KEY]),n=0;
    for(let[i,o]of Object.entries(t)) {
      let d=i.startsWith("teyrnas_")?i.slice(8):i;
      if(!a.has(d)||o===null||o===void 0)continue;
      let u=o;
      if(typeof o=="string")try {
        u=JSON.parse(o)
      }
      catch {
        u=o
      }
      d.startsWith("save_slot_")&&(!u||typeof u!="object"||!u.stats)||(await storageSet(d,u),d===ACTIVE_SLOT_KEY&&[1,2,3,4,5].includes(u)&&(this.activeSlot=u),d===HIGH_SCORE_KEY&&typeof u=="number"&&(this.highScore=u),n++)
    }
    if(n===0)throw new Error("No valid Teyrnas Chronicles save slots found in file.");
    return await this.refreshSlotSummaries(),this.hasSavedGame=this.slotSummaries.some(i=>!i.empty),gameEvents.emit("slots:updated", {
      activeSlot:this.activeSlot,slots:this.slotSummaries,hasSavedGame:this.hasSavedGame
    }
    ), {
      count:n
    }
    
  }
  async resetNewGame() {
    let r=cloneDefaultSave();
    this.stats= {
      ...r.stats
    }
    ,this.companion= {
      ...INITIAL_PATH_STATS
    }
    ,this.sullivan= {
      ...INITIAL_SULLIVAN_STATS
    }
    ,this.quest= {
      ...r.quest
    }
    ,this.advancedJobs=cloneDefaultAdvancedJobs(),this.activePartyBranch="brent_path",this.brentPartySnapshot=null,this.llewPartySnapshot=null,this.mergedOrion=null,this.mergedHawke=null,this.mergedOrionGear= {
      weapon:null,trinket:null,clockworkTrinket:null
    }
    ,this.mergedHawkeGear= {
      weapon:null,trinket:null,clockworkTrinket:null
    }
    ,this.mergedOrionMount=null,this.mergedHawkeMount=null,this.cellarPartingLevel=10,this.trackedQuestId="main",this.trackedQuestManual=!1,this.partyMounts= {
      brent:null,path:null,sullivan:null
    }
    ,this.stabledMounts=Array.from( {
      length:6
    }
    ,()=>null),this.mountGroomCooldownUntil= {
      
    }
    ,this.horseTamingCutsceneSeen=!1,this.horseRaceWins=0,this.honeyedOatTreats=0,this.mounted=!1,this.playerPos= {
      ...r.playerPos
    }
    ,this.savedLocation=null,this.defeatedSpawnIds=new Set,this.seenStoryBeats=new Set,this.collectedRelics=new Set,this.discoveredSites=new Set,this.gatheredNodeIds=new Set,this.clearedDungeons=new Set,this.secretBossDefeated=!1,this.visitedLocations=new Set(["crossroads_shrine"]),this.acceptedBounties=new Set,this.slainBounties=new Set,this.claimedBounties=new Set,this.bountyProgress= {
      
    }
    ,this.activeMerchantQuest=null,this.ownedEquipment=new Set(STARTER_EQUIPMENT_IDS),this.equippedGear=cloneDefaultGear(),this.salvage= {
      brass_gears:0,coiled_springs:0,cut_lenses:0,iron_rivets:0
    }
    ,this.battleGadgets= {
      gadget_flash_bomb:0,gadget_mend_capsule:0,gadget_arc_snare:0,gadget_smoke_canister:0
    }
    ,this.restorativePotions=cloneDefaultRestorativePotions(),this.weaponMods= {
      
    }
    ,this.tinkerRotationOffset=0,this.acceptedBookQuests=new Set,this.foundBooks=new Set,this.returnedBooks=new Set,this.rareFishCaught=new Set,this.clearedMiniCrypts=new Set,this.graveyardWardedGraves=new Set,this.learnedHunterWards=new Set,this.silverLungeRank=0,this.oakbreakerRank=0,this.llewSkillRanks= {
      ...DEFAULT_LLEW_SKILL_RANKS
    }
    ,this.recoveredSpellbooks=new Set,this.resolve= {
      brent:0,path:0,sullivan:0
    }
    ,this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.crimsonDuskCutsceneSeen=!1,this.sullivanVeiledUnlocked=!1,this.sullivanStarlightUnlocked=!1,this.ambushFallbackTimer=0,this.exploredMapCells=new Set,this.exploredSouthRoadCells=new Set,this.southRoadPos= {
      x:4200,y:420
    }
    ,this.exploredSouthCoastCells=new Set,this.southCoastPos= {
      x:4200,y:420
    }
    ,this.activeDungeonMap=null,this.dungeonExploredCells= {
      
    }
    ,this.revealMapAround(this.playerPos.x,this.playerPos.y,960),this.startZoneRespawnAt= {
      
    }
    ,this.dungeonRespawnAt= {
      
    }
    ,this.ingredients=cloneDefaultIngredients(),this.monsterIngredients=cloneDefaultMonsterIngredients(),this.activeMealBuff=null,this.activeAlchemyBuff=null,this.weaponImbues= {
      
    }
    ,this.alchemyBrews=0,this.alchemyXp=0,this.hawkeAlchemyBrews=0,this.hawkeAlchemyXp=0,this.clearedArenaTiers=new Set,this.activeTarotPerk=null,this.silverRibbons=0,this.mealsCooked=0,this.battlesWon=0,this.playTimeSeconds=0,this.campfireRests=0,this.activeWardTurns=0,this.activeCalmTurns=0,this.activeEchoVeilTurns=0,this.activeEnemyDrainedTurns=0,this.activeSullivanVeiled=!1,this.emitHudUpdate()
  }
  resetTransientSessionState() {
    this.startZoneRespawnAt= {
      
    }
    ,this.dungeonRespawnAt= {
      
    }
    ,this.activeWardTurns=0,this.activeCalmTurns=0,this.activeEchoVeilTurns=0,this.activeEnemyDrainedTurns=0,this.activeSullivanVeiled=!1,this.mounted=!1,this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.ambushFallbackTimer=0,this.screen="title",this.activeSceneName="TitleScene",this.emitCrimsonDuskHud()
  }
  isDungeonSpawnDefeated(r) {
    if(!this.defeatedSpawnIds.has(r))return!1;
    if(r.includes("_boss"))return!0;
    let e=this.dungeonRespawnAt[r];
    return e&&Date.now()>=e?(this.defeatedSpawnIds.delete(r),delete this.dungeonRespawnAt[r],!1):!0
  }
  isAmbushFallbackEligible() {
    return this.isLlewBrothersQuestComplete()&&this.seenStoryBeats.has("sullivan_first_meeting")&&!this.quest.sullivanJoined&&!this.defeatedSpawnIds.has("northern_road_ambush")&&!this.seenStoryBeats.has("northern_road_ambush")
  }
  getAmbushFallbackRemainingSeconds() {
    return this.isAmbushFallbackEligible()?Math.max(0,Math.ceil(AMBUSH_FALLBACK_SECONDS-this.ambushFallbackTimer)):0
  }
  isRedStoryActive() {
    return this.seenStoryBeats.has("red_story_started")
  }
  getCrimsonDuskRemainingSeconds() {
    return this.isRedStoryActive()?CRIMSON_DUSK_DURATION_SECONDS:this.crimsonDuskActive?Math.max(0,Math.ceil(CRIMSON_DUSK_DURATION_SECONDS-this.crimsonDuskTimer)):0
  }
  isSullivanForcedVeiled() {
    return this.isLlewPartyActive()||this.isNickActiveInParty()?!1:!!(this.quest.sullivanJoined&&this.crimsonDuskActive)
  }
  isCrimsonDuskPausedForStory() {
    return this.seenStoryBeats.has("stronghold_meanwhile_crimson_dusk_paused")&&!this.seenStoryBeats.has("stronghold_meanwhile_crimson_dusk_resumed")?!0:this.quest.nickJoined?!1:this.seenStoryBeats.has("crimson_dusk_paused_mercy_mission")&&!this.seenStoryBeats.has("crimson_dusk_resumed_post_mansion")
  }
  startCrimsonDusk() {
    if(this.crimsonDuskActive||this.isCrimsonDuskPausedForStory())return!1;
    this.crimsonDuskActive=!0,this.crimsonDuskTimer=0,this.crimsonDuskInteriorHudAccum=0;
    for(let r of Array.from(this.defeatedSpawnIds))r.startsWith("dusk_boss_")&&this.defeatedSpawnIds.delete(r);
    return this.emitCrimsonDuskHud(),this.saveNow(),!0
  }
  endCrimsonDusk() {
    return this.isRedStoryActive()||!this.crimsonDuskActive?!1:(this.crimsonDuskActive=!1,this.crimsonDuskTimer=0,this.crimsonDuskInteriorHudAccum=0,this.emitCrimsonDuskHud(),this.saveNow(),!0)
  }
  tickActiveCrimsonDuskIndoors(r) {
    return this.isRedStoryActive()||!this.crimsonDuskActive||this.isCrimsonDuskPausedForStory()||r<=0?!1:(this.crimsonDuskTimer+=r,this.crimsonDuskInteriorHudAccum+=r,this.crimsonDuskTimer>=CRIMSON_DUSK_DURATION_SECONDS?(this.endCrimsonDusk(),this.emitHudUpdate(),!0):(this.crimsonDuskInteriorHudAccum>=1&&(this.crimsonDuskInteriorHudAccum=0,this.emitCrimsonDuskHud()),!1))
  }
  emitCrimsonDuskHud() {
    gameEvents.emit("hud:crimson-dusk", {
      active:this.crimsonDuskActive,remainingSeconds:this.getCrimsonDuskRemainingSeconds()
    }
    )
  }
  isStartingZoneGateOpen() {
    return!!(this.quest.firstQuestTurnedIn||this.quest.completed)
  }
  isLlewBrothersQuestComplete() {
    let r=this.quest;
    return!!(r.hawkeDefeated&&r.orionDefeated&&r.pembertonDefeated)||!!r.llewAmbushCleared||!!r.sullivanJoined
  }
  isFirstQuestReadyToTurnIn() {
    return!this.quest.firstQuestTurnedIn&&this.quest.ghoulsSlain>=this.quest.ghoulsTarget&&this.quest.phantomsSlain>=this.quest.phantomsTarget
  }
  turnInFirstQuest() {
    return this.isFirstQuestReadyToTurnIn()?(this.quest.completed=!0,this.quest.firstQuestTurnedIn=!0,this.stats.coin+=40,this.stats.potions+=1,this.emitHudUpdate(),gameEvents.emit("world:gate-opened"),this.saveNow(),!0):!1
  }
  getEquipmentDef(r) {
    return r?EQUIPMENT_ITEMS.find(e=>e.id===r)??null:null
  }
  isItemEquipped(r) {
    let e=["brent","path","sullivan"];
    for(let t of e)if(this.equippedGear[t].weapon===r||this.equippedGear[t].trinket===r||this.equippedGear[t].clockworkTrinket===r)return t;
    return null
  }
  applyImbueStatDelta(r,e,t) {
    if(!e)return;
    let a=e.atkBonus*t,n=e.defBonus*t,i=e.maxHpBonus*t,o=e.maxMpBonus*t;
    r==="brent"?(this.stats.atk=Math.max(1,this.stats.atk+a),this.stats.def=Math.max(1,this.stats.def+n),this.stats.maxHp=Math.max(20,this.stats.maxHp+i),this.stats.hp=Math.min(this.stats.maxHp,Math.max(1,this.stats.hp+Math.max(0,i))),this.stats.maxMp=Math.max(10,this.stats.maxMp+o),this.stats.mp=Math.min(this.stats.maxMp,Math.max(0,this.stats.mp+Math.max(0,o)))):r==="path"?(this.companion.atk=Math.max(1,this.companion.atk+a),this.companion.def=Math.max(1,this.companion.def+n),this.companion.maxHp=Math.max(20,this.companion.maxHp+i),this.companion.hp=Math.min(this.companion.maxHp,Math.max(1,this.companion.hp+Math.max(0,i))),this.companion.maxMp=Math.max(10,this.companion.maxMp+o),this.companion.mp=Math.min(this.companion.maxMp,Math.max(0,this.companion.mp+Math.max(0,o)))):(this.sullivan.atk=Math.max(1,this.sullivan.atk+a),this.sullivan.def=Math.max(1,this.sullivan.def+n),this.sullivan.maxHp=Math.max(20,this.sullivan.maxHp+i),this.sullivan.hp=Math.min(this.sullivan.maxHp,Math.max(1,this.sullivan.hp+Math.max(0,i))),this.sullivan.maxMp=Math.max(10,this.sullivan.maxMp+o),this.sullivan.mp=Math.min(this.sullivan.maxMp,Math.max(0,this.sullivan.mp+Math.max(0,o))))
  }
  getWeaponImbue(r) {
    if(!r)return null;
    let e=this.weaponImbues[r];
    return e?WEAPON_IMBUEMENTS.find(t=>t.id===e)??null:null
  }
  getEquippedWeaponImbue(r) {
    return this.getWeaponImbue(this.equippedGear[r].weapon)
  }
  addMonsterIngredients(r) {
    let e=[];
    for(let t of MONSTER_INGREDIENTS) {
      let a=r[t.id]??0;
      a>0&&(this.monsterIngredients[t.id]=(this.monsterIngredients[t.id]??0)+a,e.push(`+${a} ${t.name}`))
    }
    return e
  }
  hasMonsterIngredientCost(r) {
    for(let e of Object.keys(r)) {
      let t=r[e]??0;
      if((this.monsterIngredients[e]??0)<t)return!1
    }
    return!0
  }
  spendMonsterIngredientCost(r) {
    for(let e of Object.keys(r)) {
      let t=r[e]??0;
      t>0&&(this.monsterIngredients[e]=Math.max(0,(this.monsterIngredients[e]??0)-t))
    }
    
  }
  getAlchemyMasteryProgress() {
    let r=this.isLlewPartyActive(),e=Math.max(0,Math.floor(r?this.hawkeAlchemyXp:this.alchemyXp)),t=Math.max(0,Math.floor(r?this.hawkeAlchemyBrews:this.alchemyBrews)),a=0;
    for(let h=0;
    h<ALCHEMY_MASTERY_RANKS.length;
    h++)e>=ALCHEMY_MASTERY_RANKS[h].minXp&&(a=h);
    let n=ALCHEMY_MASTERY_RANKS[a],i=a+1<ALCHEMY_MASTERY_RANKS.length?ALCHEMY_MASTERY_RANKS[a+1]:null,o=e-n.minXp,d=i?i.minXp-n.minXp:null,u=i&&d&&d>0?Math.max(0,Math.min(100,Math.round(o/d*100))):100;
    return {
      rank:n,nextRank:i,totalBrews:t,xp:e,xpIntoRank:o,xpForNextRank:d,progressPct:u
    }
    
  }
  getAlchemyMasteryPerks() {
    let r=this.getAlchemyMasteryProgress().rank.perks;
    return!this.isLlewPartyActive()&&this.advancedJobs.path.activeJob==="hearth_alchemist"? {
      ...r,draughtPotencyPct:r.draughtPotencyPct+25
    }
    :r
  }
  tryConserveOneReagent(r,e) {
    if(e<=0||Math.random()>=e)return null;
    let t=Object.keys(r).filter(i=>(r[i]??0)>0);
    if(t.length===0)return null;
    let a=t[Math.floor(Math.random()*t.length)];
    this.monsterIngredients[a]=(this.monsterIngredients[a]??0)+1;
    let n=MONSTER_INGREDIENTS.find(i=>i.id===a);
    return n?n.shortName:a
  }
  grantAlchemyMasteryXp(r) {
    let e=this.isLlewPartyActive(),t=this.getAlchemyMasteryProgress().rank,a=Math.max(1,Math.round(e?r*.4:r));
    e?(this.hawkeAlchemyBrews+=1,this.hawkeAlchemyXp+=a):(this.alchemyBrews+=1,this.alchemyXp+=a);
    let n=this.getAlchemyMasteryProgress().rank,i=n.rankNumber>t.rankNumber;
    return {
      xpGained:a,rankedUp:i,newRank:i?n:null
    }
    
  }
  brewAlchemyPotion(r) {
    let e=this.isLlewPartyActive();
    if(e&&(this.rivalBrothers.hawke?.hp??0)<=0)return {
      ok:!1,message:"Only Hawke knows how to brew potions, and he is currently incapacitated! Revive Hawke first."
    }
    ;
    let t=ALCHEMY_POTION_RECIPES.find(c=>c.id===r);
    if(!t)return {
      ok:!1,message:"Unknown alchemy recipe."
    }
    ;
    if(!this.hasMonsterIngredientCost(t.cost))return {
      ok:!1,message:"Gather more monster or riverbank reagents before brewing this recipe."
    }
    ;
    let a=this.getAlchemyMasteryPerks();
    this.spendMonsterIngredientCost(t.cost);
    let n=[];
    if(t.potionsGain&&(this.stats.potions+=t.potionsGain),t.revivalTonicsGain&&(this.stats.revivalTonics=(this.stats.revivalTonics??0)+t.revivalTonicsGain),t.restorativeGain&&t.restorativeGain.qty>0&&this.addRestorativePotion(t.restorativeGain.id,t.restorativeGain.qty),t.fullPartyRestore)if(e)for(let c of["pemberton","orion","hawke"])this.rivalBrothers[c].hp=this.rivalBrothers[c].maxHp,this.rivalBrothers[c].mp=this.rivalBrothers[c].maxMp;
    else this.stats.hp=this.stats.maxHp,this.stats.mp=this.stats.maxMp,this.companion.hp=this.companion.maxHp,this.companion.mp=this.companion.maxMp,this.quest.sullivanJoined&&(this.sullivan.hp=this.sullivan.maxHp,this.sullivan.mp=this.sullivan.maxMp);
    if(t.buff) {
      let c=a.elixirBonusBattles;
      this.activeAlchemyBuff= {
        recipeId:t.id,name:t.name,...t.buff,battlesLeft:t.buff.battlesLeft+c
      }
      ,c>0&&n.push(`+${c} bonus battle${c===1?"":"s"} duration`)
    }
    a.bonusPotionChance>0&&Math.random()<a.bonusPotionChance&&(t.revivalTonicsGain&&!t.potionsGain?(this.stats.revivalTonics=(this.stats.revivalTonics??0)+1,n.push("+1 Bonus Revival Tonic")):(this.stats.potions+=1,n.push("+1 Bonus Traveler's Cordial")));
    let i=this.tryConserveOneReagent(t.cost,a.reagentSaveChance);
    i&&n.push(`Conserved 1 ${i}`);
    let o=t.fullPartyRestore?22:t.category==="elixir"?16:10,d=this.grantAlchemyMasteryXp(o);
    this.emitHudUpdate(),this.saveNow();
    let u=n.length>0?` \u2605 Mastery Perk: ${n.join(" \u2022 ")}!`:"",h=e?`Hawke corks the warm vial with a practiced smirk: "Good thing one of us paid attention to field-craft\u2014Pem would've ruined his cuffs and Orion would've crushed the mortar."`:`"${t.pathQuote}"`;
    return {
      ok:!0,message:`${e?"Hawke brewed":"Brewed"} ${t.name} (+${d.xpGained} Alchemy XP)!${u} ${h}`,xpGained:d.xpGained,rankedUp:d.rankedUp,newRank:d.newRank
    }
    
  }
  consumeAlchemyBattleCharge() {
    this.activeAlchemyBuff&&(this.activeAlchemyBuff.battlesLeft-=1,this.activeAlchemyBuff.battlesLeft<=0&&(this.activeAlchemyBuff=null),this.emitHudUpdate())
  }
  imbueWeapon(r,e) {
    let t=this.getEquipmentDef(r);
    if(!t||t.slot!=="weapon"||!this.ownedEquipment.has(r))return {
      ok:!1,message:"Select an owned weapon to imbue."
    }
    ;
    let a=WEAPON_IMBUEMENTS.find(m=>m.id===e);
    if(!a)return {
      ok:!1,message:"Unknown weapon imbuement."
    }
    ;
    if(this.weaponImbues[r]===e)return {
      ok:!1,message:`${t.name} already carries ${a.name}.`
    }
    ;
    if(!this.hasMonsterIngredientCost(a.cost))return {
      ok:!1,message:"Insufficient monster or riverbank reagents for this imbuement."
    }
    ;
    if(this.stats.coin<a.coinCost)return {
      ok:!1,message:`Insufficient Coin for Binding Fee \u2014 requires ${a.coinCost} Coin (you have ${this.stats.coin} Coin).`
    }
    ;
    let n=this.getAlchemyMasteryPerks();
    this.spendMonsterIngredientCost(a.cost),this.stats.coin-=a.coinCost;
    let i=this.isItemEquipped(r),o=this.getMergedBrotherHoldingWeapon(r),d=this.getWeaponImbue(r);
    i&&d&&this.applyImbueStatDelta(i,d,-1),o&&d&&this.applyMergedBrotherBonusDelta(o,d,-1),this.weaponImbues[r]=e,i&&this.applyImbueStatDelta(i,a,1),o&&this.applyMergedBrotherBonusDelta(o,a,1);
    let u=this.tryConserveOneReagent(a.cost,n.reagentSaveChance),h=this.grantAlchemyMasteryXp(20);
    this.emitHudUpdate(),this.saveNow();
    let c=this.isLlewPartyActive()?"Hawke":"Path",p=u?` \u2605 Conserved 1 ${u}!`:"";
    return {
      ok:!0,message:`${c} imbued ${t.name} with ${a.name} (-${a.coinCost} Coin Binding Fee, +${h.xpGained} Alchemy XP)!${p}`,xpGained:h.xpGained,rankedUp:h.rankedUp,newRank:h.newRank
    }
    
  }
  claimArenaChallengeReward(r) {
    let e=ARENA_CHALLENGES.find(o=>o.id===r);
    if(!e)return {
      firstClear:!1,rewardChips:[],summaryText:"",leveledUp:!1,brentLeveledUp:!1,pathLeveledUp:!1,newLevel:this.stats.level,pathNewLevel:this.companion.level,levelUps:[]
    }
    ;
    let t=!this.clearedArenaTiers.has(e.id);
    t&&this.clearedArenaTiers.add(e.id);
    let a=[],n=[],i=this.applyPartyXp(e.xpReward);
    if(a.push(`+${e.xpReward} XP Each`),t) {
      let o=e.firstClearRewards;
      if(this.stats.coin+=o.coin,a.push(`+${o.coin} Coin`),this.stats.monsterCoins=(this.stats.monsterCoins??0)+o.monsterCoins,a.push(`+${o.monsterCoins} Dusk Marks`),o.potions&&(this.stats.potions+=o.potions,a.push(`+${o.potions} Potions`)),o.revivalTonics&&(this.stats.revivalTonics=(this.stats.revivalTonics??0)+o.revivalTonics,a.push(`+${o.revivalTonics} Revival Tonic${o.revivalTonics===1?"":"s"}`)),o.equipmentId) {
        let d=this.grantEquipment(o.equipmentId),u=this.getEquipmentDef(o.equipmentId);
        d&&u&&(a.push(`Trinket: ${u.name}`),n.push(`\u2605 FIRST-CLEAR PRIZE: ${u.name}! (${u.description})`))
      }
      if(o.monsterIngredients) {
        let d=this.addMonsterIngredients(o.monsterIngredients);
        for(let u of d)a.push(u)
      }
      
    }
    else {
      let o=e.repeatClearRewards;
      if(this.stats.coin+=o.coin,a.push(`+${o.coin} Coin`),this.stats.monsterCoins=(this.stats.monsterCoins??0)+o.monsterCoins,a.push(`+${o.monsterCoins} Dusk Marks`),o.monsterIngredients) {
        let d=this.addMonsterIngredients(o.monsterIngredients);
        for(let u of d)a.push(u)
      }
      
    }
    return this.stats.hp=this.stats.maxHp,this.stats.mp=this.stats.maxMp,this.companion.hp=this.companion.maxHp,this.companion.mp=this.companion.maxMp,this.quest.sullivanJoined&&(this.sullivan.hp=this.sullivan.maxHp,this.sullivan.mp=this.sullivan.maxMp),this.emitHudUpdate(),this.saveNow(), {
      firstClear:t,rewardChips:a,summaryText:n.join(`
`),...i
    }
    
  }
  getEffectiveEquipmentStats(r,e) {
    if(!r)return {
      atkBonus:0,defBonus:0,speedBonus:0,maxHpBonus:0,maxMpBonus:0,healPowerBonus:0,resonanceBonus:0,resolveGainPct:0,levelScaleSteps:0
    }
    ;
    let t=r.scalesWithLevel?Math.max(0,Math.floor(e)-15):0,a=t,n=Math.floor(t*.5),i=t>0?r.legendaryEffect==="oath_swiftness"?Math.floor(t*.6):Math.floor(t*.34):0,o=t*3,d=t*2,u=r.healPowerBonus?t:0,h=r.resonanceBonus?t:0;
    return {
      atkBonus:(r.atkBonus??0)+a,defBonus:(r.defBonus??0)+n,speedBonus:(r.speedBonus??0)+i,maxHpBonus:(r.maxHpBonus??0)+o,maxMpBonus:(r.maxMpBonus??0)+d,healPowerBonus:(r.healPowerBonus??0)+u,resonanceBonus:(r.resonanceBonus??0)+h,resolveGainPct:r.resolveGainPct??0,levelScaleSteps:t
    }
    
  }
  hasLegendaryEffect(r,e) {
    if(r==="orion"||r==="hawke") {
      let o=this.getMergedBrotherGear(r),d=this.getEquipmentDef(o.weapon),u=this.getEquipmentDef(o.trinket),h=this.getEquipmentDef(o.clockworkTrinket??null);
      return d?.legendaryEffect===e||u?.legendaryEffect===e||h?.legendaryEffect===e
    }
    let t=this.equippedGear[r];
    if(!t)return!1;
    let a=this.getEquipmentDef(t.weapon),n=this.getEquipmentDef(t.trinket),i=this.getEquipmentDef(t.clockworkTrinket??null);
    return a?.legendaryEffect===e||n?.legendaryEffect===e||i?.legendaryEffect===e
  }
  applyLegendaryLevelUpDelta(r,e,t) {
    if(t<=e)return;
    if(r==="orion"||r==="hawke") {
      let f=this.getMergedBrotherGear(r),g=this.getEquipmentDef(f.weapon);
      if(!g?.scalesWithLevel)return;
      let y=this.getEffectiveEquipmentStats(g,e),v=this.getEffectiveEquipmentStats(g,t);
      this.applyMergedBrotherBonusDelta(r, {
        atkBonus:v.atkBonus-y.atkBonus,defBonus:v.defBonus-y.defBonus,maxHpBonus:v.maxHpBonus-y.maxHpBonus,maxMpBonus:v.maxMpBonus-y.maxMpBonus
      }
      ,1);
      return
    }
    let a=this.equippedGear[r],n=this.getEquipmentDef(a?.weapon??null);
    if(!n?.scalesWithLevel)return;
    let i=this.getEffectiveEquipmentStats(n,e),o=this.getEffectiveEquipmentStats(n,t),d=o.atkBonus-i.atkBonus,u=o.defBonus-i.defBonus,h=o.maxHpBonus-i.maxHpBonus,c=o.maxMpBonus-i.maxMpBonus,p=o.healPowerBonus-i.healPowerBonus,m=o.resonanceBonus-i.resonanceBonus;
    r==="brent"?(this.stats.atk+=d,this.stats.def+=u,this.stats.maxHp+=h,this.stats.hp=Math.min(this.stats.maxHp,this.stats.hp+Math.max(0,h)),this.stats.maxMp+=c,this.stats.mp=Math.min(this.stats.maxMp,this.stats.mp+Math.max(0,c))):r==="path"?(this.companion.atk+=d,this.companion.def+=u,this.companion.maxHp+=h,this.companion.hp=Math.min(this.companion.maxHp,this.companion.hp+Math.max(0,h)),this.companion.maxMp+=c,this.companion.mp=Math.min(this.companion.maxMp,this.companion.mp+Math.max(0,c)),this.companion.healPower+=p):(this.sullivan.atk+=d,this.sullivan.def+=u,this.sullivan.maxHp+=h,this.sullivan.hp=Math.min(this.sullivan.maxHp,this.sullivan.hp+Math.max(0,h)),this.sullivan.maxMp+=c,this.sullivan.mp=Math.min(this.sullivan.maxMp,this.sullivan.mp+Math.max(0,c)),this.sullivan.resonancePower+=m)
  }
  applyItemStatDelta(r,e,t) {
    if(!e)return;
    let a=r==="brent"?this.stats.level:r==="path"?this.companion.level:this.sullivan.level,n=this.getEffectiveEquipmentStats(e,a),i=e.slot==="weapon"?this.getWeaponImbue(e.id):null,o=(n.atkBonus+(i?.atkBonus??0))*t,d=(n.defBonus+(i?.defBonus??0))*t,u=(n.maxHpBonus+(i?.maxHpBonus??0))*t,h=(n.maxMpBonus+(i?.maxMpBonus??0))*t,c=n.healPowerBonus*t,p=n.resonanceBonus*t;
    r==="brent"?(this.stats.atk=Math.max(1,this.stats.atk+o),this.stats.def=Math.max(1,this.stats.def+d),this.stats.maxHp=Math.max(20,this.stats.maxHp+u),this.stats.hp=Math.min(this.stats.maxHp,Math.max(1,this.stats.hp+Math.max(0,u))),this.stats.maxMp=Math.max(10,this.stats.maxMp+h),this.stats.mp=Math.min(this.stats.maxMp,Math.max(0,this.stats.mp+Math.max(0,h)))):r==="path"?(this.companion.atk=Math.max(1,this.companion.atk+o),this.companion.def=Math.max(1,this.companion.def+d),this.companion.maxHp=Math.max(20,this.companion.maxHp+u),this.companion.hp=Math.min(this.companion.maxHp,Math.max(1,this.companion.hp+Math.max(0,u))),this.companion.maxMp=Math.max(10,this.companion.maxMp+h),this.companion.mp=Math.min(this.companion.maxMp,Math.max(0,this.companion.mp+Math.max(0,h))),this.companion.healPower=Math.max(10,this.companion.healPower+c)):(this.sullivan.atk=Math.max(1,this.sullivan.atk+o),this.sullivan.def=Math.max(1,this.sullivan.def+d),this.sullivan.maxHp=Math.max(20,this.sullivan.maxHp+u),this.sullivan.hp=Math.min(this.sullivan.maxHp,Math.max(1,this.sullivan.hp+Math.max(0,u))),this.sullivan.maxMp=Math.max(10,this.sullivan.maxMp+h),this.sullivan.mp=Math.min(this.sullivan.maxMp,Math.max(0,this.sullivan.mp+Math.max(0,h))),this.sullivan.resonancePower=Math.max(10,this.sullivan.resonancePower+p))
  }
  getMemberRelicEffects(r) {
    let e=this.getEquipmentDef(this.equippedGear[r].trinket),t=this.getEquipmentDef(this.equippedGear[r].weapon),a=this.getEquipmentDef(this.equippedGear[r].clockworkTrinket??null),n=this.getMemberWeaponMod(r);
    return {
      resolveGainPct:(e?.resolveGainPct??0)+(t?.resolveGainPct??0)+(a?.resolveGainPct??0)+(n?.resolveGainPct??0),mpCostPenalty:Math.max(0,(e?.mpCostPenalty??0)+(t?.mpCostPenalty??0)+(a?.mpCostPenalty??0))
    }
    
  }
  getMemberBaseSpeed(r) {
    let e=this.isLlewPartyActive(),t=r==="brent"?this.stats.level:r==="path"?this.companion.level:this.sullivan.level;
    return e?r==="sullivan"?24+t*1.5:r==="brent"?16+t*1.3:11+t*1.1:r==="brent"?16+t*1.35:r==="sullivan"?15+t*1.3:12+t*1.15
  }
  getMemberEquipmentSpeedBonus(r) {
    let e=this.equippedGear[r];
    if(!e)return 0;
    let t=r==="brent"?this.stats.level:r==="path"?this.companion.level:this.sullivan.level,a=this.getEquipmentDef(e.weapon),n=this.getEquipmentDef(e.trinket),i=this.getEquipmentDef(e.clockworkTrinket??null),o=this.getMemberWeaponMod(r);
    return this.getEffectiveEquipmentStats(a,t).speedBonus+(n?.speedBonus??0)+(i?.speedBonus??0)+(o?.speedBonus??0)
  }
  getMemberTotalSpeed(r) {
    return Math.max(1,Math.round(this.getMemberBaseSpeed(r)+this.getMemberEquipmentSpeedBonus(r)))
  }
  getMergedBrotherTotalSpeed(r) {
    let t=(r==="orion"?this.getMergedOrionStats():this.getMergedHawkeStats()).level,a=r==="hawke"?24+t*1.5:11+t*1.1,n=this.getMergedBrotherGear(r),i=this.getEquipmentDef(n.weapon),o=this.getEquipmentDef(n.trinket),d=this.getEquipmentDef(n.clockworkTrinket??null),u=n.weapon?this.getWeaponMod(n.weapon):null,h=this.getEffectiveEquipmentStats(i,t).speedBonus+(o?.speedBonus??0)+(d?.speedBonus??0)+(u?.speedBonus??0);
    return Math.max(1,Math.round(a+h))
  }
  scoreEquipmentForMember(r,e) {
    let t=e.atkBonus??0,a=e.defBonus??0,n=e.speedBonus??0,i=e.maxHpBonus??0,o=e.maxMpBonus??0,d=e.healPowerBonus??0,u=e.resonanceBonus??0,h=e.resolveGainPct??0,c=e.mpCostPenalty??0;
    return r==="brent"?t*4.2+a*3+n*1.6+i*.45+o*.65+h*.16-c*3:r==="path"?d*3.5+o*1.15+a*3+n*1.3+i*.45+t*2.2+h*.16-c*3:u*3.2+t*3.5+o*1.05+a*2.6+n*1.6+i*.42+h*.16-c*3
  }
  canActivePartySlotEquipItem(r,e) {
    if(this.isHearthguardPartyActive())return r==="brent"?e.allowedMembers.includes("sullivan"):r==="path"?e.allowedMembers.includes("pemberton"):r==="sullivan"?e.allowedMembers.includes("sullivan")&&(e.id==="memory_lady_llew_pistols"||e.id==="llew_silver_dueling_pistols"||e.slot!=="weapon"):!1;
    if(this.isLlewPartyActive()) {
      let t=r==="brent"?"pemberton":r==="path"?"orion":"hawke";
      return!!(e.allowedMembers.includes(t)||e.slot!=="weapon"&&!e.storyArcGated&&e.allowedMembers.includes(r))
    }
    return e.allowedMembers.includes(r)
  }
  autoEquipMember(r) {
    let e=EQUIPMENT_ITEMS.filter(h=> {
      if(!this.ownedEquipment.has(h.id)||!this.canActivePartySlotEquipItem(r,h))return!1;
      let c=this.isItemEquipped(h.id);
      return!c||c===r
    }
    ),t=!1,a=null,n=null,i=null,o=e.filter(h=>h.slot==="weapon");
    if(o.length>0) {
      let h=o[0],c=this.scoreEquipmentForMember(r,h);
      for(let p=1;
      p<o.length;
      p++) {
        let m=this.scoreEquipmentForMember(r,o[p]);
        m>c&&(c=m,h=o[p])
      }
      h.id!==this.equippedGear[r].weapon&&this.equipItem(r,h.id)&&(t=!0,a=h.name)
    }
    let d=e.filter(h=>h.slot==="trinket");
    if(d.length>0) {
      let h=null,c=0;
      for(let p of d) {
        let m=this.scoreEquipmentForMember(r,p);
        m>c&&(c=m,h=p)
      }
      h&&h.id!==this.equippedGear[r].trinket&&this.equipItem(r,h.id)&&(t=!0,n=h.name)
    }
    let u=e.filter(h=>h.slot==="clockwork_trinket");
    if(u.length>0) {
      let h=null,c=-1/0;
      for(let p of u) {
        let m=this.scoreEquipmentForMember(r,p);
        m>c&&(c=m,h=p)
      }
      h&&h.id!==(this.equippedGear[r].clockworkTrinket??null)&&this.equipItem(r,h.id)&&(t=!0,i=h.name)
    }
    return {
      changed:t,weaponName:a,trinketName:n,clockworkName:i
    }
    
  }
  addMonsterCoins(r) {
    let e=Math.max(0,Math.floor(r));
    e<=0||(this.stats.monsterCoins=(this.stats.monsterCoins??0)+e,this.emitHudUpdate(),this.saveNow())
  }
  buyCurioShopItem(r) {
    let e=CURIO_SHOP_ITEMS.find(a=>a.id===r);
    if(!e)return {
      ok:!1,message:"That curio is no longer on the velvet tray."
    }
    ;
    if(e.equipmentId&&this.ownedEquipment.has(e.equipmentId))return {
      ok:!1,message:`You already own ${e.name}.`
    }
    ;
    let t=this.stats.monsterCoins??0;
    return t<e.costMonsterCoins? {
      ok:!1,message:`Requires ${e.costMonsterCoins} Dusk Mark${e.costMonsterCoins===1?"":"s"} (you have ${t}).`
    }
    :(this.stats.monsterCoins=t-e.costMonsterCoins,e.equipmentId?(this.ownedEquipment.add(e.equipmentId),this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:`Acquired ${e.name}! Open the Party Menu (C) to equip it.`
    }
    ):e.consumableKind==="draught_pack"?(this.stats.potions+=3,this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:"Bought 3 Traveler's Cordials from Sable!"
    }
    ):e.consumableKind==="revival_pack"?(this.stats.revivalTonics=(this.stats.revivalTonics??0)+2,this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:"Bought 2 Phoenix Revival Tonics from Sable!"
    }
    ):e.consumableKind==="herb_bundle"?(this.ingredients.moonleaf+=3,this.ingredients.mushroom+=3,this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:"Added +3 Moonleaf & +3 Lantern Mushrooms to your camp pouch!"
    }
    ):e.consumableKind==="resolve_draft"?(this.addResolve("brent",35),this.addResolve("path",35),this.quest.sullivanJoined&&this.addResolve("sullivan",35),this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:"Party Resolve surged by +35%!"
    }
    ):(this.emitHudUpdate(),this.saveNow(), {
      ok:!0,message:`Purchased ${e.name}!`
    }
    ))
  }
  grantEquipment(r) {
    let e=r,t=this.getEquipmentDef(e);
    if(!t)return!1;
    if(this.isLlewPartyActive()&&t.slot==="weapon"&&!(t.allowedMembers.includes("pemberton")||t.allowedMembers.includes("orion")||t.allowedMembers.includes("hawke"))) {
      let n=this.pickNextLlewTreasureGear();
      if(!n)return this.stats.coin+=Math.max(45,Math.round(t.sellValue*.85)),this.emitHudUpdate(),this.saveNow(),!1;
      if(e=n,t=this.getEquipmentDef(e),!t)return!1
    }
    return this.ownedEquipment.has(e)?(this.stats.coin+=Math.round(t.sellValue*.75),this.emitHudUpdate(),this.saveNow(),!1):(this.ownedEquipment.add(e),this.emitHudUpdate(),this.saveNow(),!0)
  }
  public equipItem(member: PartyMemberId | 'orion' | 'hawke', itemId: string): boolean {
    if (member === 'orion' || member === 'hawke') {
      if (!this.isMergedStoryActive() || !this.ownedEquipment.has(itemId)) return false;
      return this.equipMergedBrotherItem(member, itemId);
    }
    if (member === 'sullivan' && this.isNickActiveInParty()) return false;
    if (!this.ownedEquipment.has(itemId)) return false;
    const item = this.getEquipmentDef(itemId);
    if (!item || !this.canActivePartySlotEquipItem(member, item)) return false;

    const prevHolder = this.isItemEquipped(itemId);
    if (prevHolder && prevHolder !== member) {
      if (prevHolder === 'sullivan' && this.isNickActiveInParty()) return false;
      if (item.slot === 'trinket') {
        this.unequipTrinket(prevHolder);
      } else if (item.slot === 'clockwork_trinket') {
        this.unequipClockworkTrinket(prevHolder);
      } else {
        return false;
      }
    }

    if (item.slot === 'weapon') {
      if (this.equippedGear[member].weapon === itemId) return false;
      const oldWeaponId = this.equippedGear[member].weapon;
      const oldItem = this.getEquipmentDef(oldWeaponId);
      this.applyItemStatDelta(member, oldItem, -1);
      this.applyWeaponModStatDelta(member, this.getWeaponMod(oldWeaponId), -1);
      this.equippedGear[member].weapon = itemId;
      if (this.isLlewPartyActive()) {
        const llewId: RivalBrotherId = member === 'brent' ? 'pemberton' : member === 'path' ? 'orion' : 'hawke';
        this.rivalBrothers[llewId].equippedWeaponId = itemId;
      }
      this.applyItemStatDelta(member, item, 1);
      this.applyWeaponModStatDelta(member, this.getWeaponMod(itemId), 1);
    } else if (item.slot === 'clockwork_trinket') {
      if ((this.equippedGear[member].clockworkTrinket ?? null) === itemId) return false;
      const oldItem = this.getEquipmentDef(this.equippedGear[member].clockworkTrinket ?? null);
      this.applyItemStatDelta(member, oldItem, -1);
      this.equippedGear[member].clockworkTrinket = itemId;
      this.applyItemStatDelta(member, item, 1);
    } else {
      if (this.equippedGear[member].trinket === itemId) return false;
      const oldItem = this.getEquipmentDef(this.equippedGear[member].trinket);
      this.applyItemStatDelta(member, oldItem, -1);
      this.equippedGear[member].trinket = itemId;
      if (this.isLlewPartyActive()) {
        const llewId: RivalBrotherId = member === 'brent' ? 'pemberton' : member === 'path' ? 'orion' : 'hawke';
        this.rivalBrothers[llewId].equippedTrinketId = itemId;
      }
      this.applyItemStatDelta(member, item, 1);
    }

    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }
  public getPartyMemberDisplayName(member: PartyMemberId | 'orion' | 'hawke'): string {
    if (member === 'orion') return 'Orion';
    if (member === 'hawke') return 'Hawke';
    if (this.isHearthguardPartyActive()) {
      return member === 'brent' ? 'Sullivan' : member === 'path' ? 'Pemberton' : 'Lady Llew';
    }
    if (member === 'brent') {
      return this.isLlewPartyActive() ? 'Pemberton' : 'Brent';
    }
    if (member === 'path') return this.isLlewPartyActive() ? 'Orion' : 'Path';
    if (this.isNickActiveInParty()) return 'Nick';
    return this.isLlewPartyActive() ? 'Hawke' : 'Sullivan';
  }

  public describeEquipmentChestComparison(itemId: string): { comparisonText: string; equipOptions: Array<{ member: PartyMemberId | 'orion' | 'hawke'; label: string }> } {
    const newDef = this.getEquipmentDef(itemId);
    if (!newDef) return { comparisonText: '', equipOptions: [] };
    const isMerged = this.isMergedStoryActive() && !this.isLlewPartyActive() && !this.isHearthguardPartyActive();
    const slots: Array<PartyMemberId | 'orion' | 'hawke'> = isMerged
      ? ['brent', 'path', 'orion', 'hawke', 'sullivan']
      : ['brent', 'path', 'sullivan'];
    const isSlotActive = (slot: PartyMemberId | 'orion' | 'hawke'): boolean => {
      if (slot === 'orion' || slot === 'hawke') return isMerged;
      if (this.isLlewPartyActive()) {
        if (slot === 'brent') return !this.isPembertonAbsent();
        return true;
      }
      if (this.isHearthguardPartyActive()) {
        return true;
      }
      return this.isMemberInActiveParty(slot);
    };
    const canSlotEquip = (slot: PartyMemberId | 'orion' | 'hawke'): boolean => {
      if (slot === 'orion' || slot === 'hawke') return this.canMergedBrotherEquipItem(slot, newDef);
      return this.canActivePartySlotEquipItem(slot, newDef);
    };
    const eligibleSlots = slots.filter((slot) => isSlotActive(slot) && canSlotEquip(slot));
    if (eligibleSlots.length === 0) return { comparisonText: '', equipOptions: [] };
    const lines: string[] = [];
    const equipOptions: Array<{ member: PartyMemberId | 'orion' | 'hawke'; label: string }> = [];
    const getSlotGear = (slot: PartyMemberId | 'orion' | 'hawke') =>
      slot === 'orion' || slot === 'hawke' ? this.getMergedBrotherGear(slot) : this.equippedGear[slot];
    const mergedHolder =
      isMerged
        ? (['orion', 'hawke'] as const).find((bro) => {
            const g = this.getMergedBrotherGear(bro);
            return g.weapon === itemId || g.trinket === itemId || g.clockworkTrinket === itemId;
          }) ?? null
        : null;
    const alreadyEquippedHolder = this.isItemEquipped(itemId) ?? mergedHolder;
    for (const slot of eligibleSlots) {
      const name = this.getPartyMemberDisplayName(slot);
      const gear = getSlotGear(slot);
      const curId = newDef.slot === 'weapon' ? gear.weapon : newDef.slot === 'clockwork_trinket' ? (gear.clockworkTrinket ?? null) : gear.trinket;
      const curDef = this.getEquipmentDef(curId);
      const isCurrentlyEquipped = curId === itemId;
      const dAtk = (newDef.atkBonus ?? 0) - (curDef?.atkBonus ?? 0);
      const dDef = (newDef.defBonus ?? 0) - (curDef?.defBonus ?? 0);
      const dSpd = (newDef.speedBonus ?? 0) - (curDef?.speedBonus ?? 0);
      const dHp = (newDef.maxHpBonus ?? 0) - (curDef?.maxHpBonus ?? 0);
      const dMp = (newDef.maxMpBonus ?? 0) - (curDef?.maxMpBonus ?? 0);
      const dHeal = (newDef.healPowerBonus ?? 0) - (curDef?.healPowerBonus ?? 0);
      const dRes = (newDef.resonanceBonus ?? 0) - (curDef?.resonanceBonus ?? 0);
      const score = dAtk * 2 + dDef * 1.8 + dSpd * 1.5 + dHp * 0.25 + dMp * 0.4 + dHeal * 1.2 + dRes * 1.2;
      const isUpgrade = !isCurrentlyEquipped && (!curDef || score > 1);
      const verdict = isCurrentlyEquipped
        ? '[EQUIPPED]'
        : !curDef
          ? '[▲ UPGRADE] (Empty slot)'
          : isUpgrade
            ? `[▲ UPGRADE] vs ${curDef.name}`
            : score < -1
              ? `[NOT AN UPGRADE] vs ${curDef.name}`
              : `[EVEN] vs ${curDef.name}`;
      lines.push(`• ${name}: ${verdict}`);
      if (!alreadyEquippedHolder) {
        const baseEquipLabel = eligibleSlots.length === 1 ? `Equip Now (${name})` : `Equip (${name})`;
        equipOptions.push({ member: slot, label: isUpgrade ? `▲ ${baseEquipLabel}` : baseEquipLabel });
      }
    }
    const header =
      eligibleSlots.length > 1 && !alreadyEquippedHolder
        ? 'Choose a party member to equip:\n'
        : '';
    return { comparisonText: `${header}${lines.join('\n')}`, equipOptions };
  }
public unequipTrinket(member: PartyMemberId): boolean {
    if (member === 'sullivan' && this.isNickActiveInParty()) return false;
    const currentId = this.equippedGear[member].trinket;
    if (!currentId) return false;
    const oldItem = this.getEquipmentDef(currentId);
    this.applyItemStatDelta(member, oldItem, -1);
    this.equippedGear[member].trinket = null;
    if (this.isLlewPartyActive()) {
      const llewId: RivalBrotherId = member === 'brent' ? 'pemberton' : member === 'path' ? 'orion' : 'hawke';
      this.rivalBrothers[llewId].equippedTrinketId = null;
    }
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public unequipClockworkTrinket(member: PartyMemberId): boolean {
    if (member === 'sullivan' && this.isNickActiveInParty()) return false;
    const currentId = this.equippedGear[member].clockworkTrinket ?? null;
    if (!currentId) return false;
    const oldItem = this.getEquipmentDef(currentId);
    this.applyItemStatDelta(member, oldItem, -1);
    this.equippedGear[member].clockworkTrinket = null;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  // ── Finch's Tinkerer's Workbench, Salvage & Scrap, Gadgets & Gear Mods ──

  public addSalvage(partial: Partial<SalvageInventory>): string[] {
    const notes: string[] = [];
    for (const def of SALVAGE_MATERIALS) {
      const qty = Math.max(0, Math.floor(partial[def.id] ?? 0));
      if (qty > 0) {
        this.salvage[def.id] = (this.salvage[def.id] ?? 0) + qty;
        notes.push(`+${qty} ${def.name}`);
      }
    }
    if (notes.length > 0) {
      this.emitHudUpdate();
      void this.saveNow();
    }
    return notes;
  }

  public hasSalvage(cost: Partial<SalvageInventory>): boolean {
    for (const def of SALVAGE_MATERIALS) {
      const req = Math.max(0, Math.floor(cost[def.id] ?? 0));
      if ((this.salvage[def.id] ?? 0) < req) return false;
    }
    return true;
  }

  public spendSalvage(cost: Partial<SalvageInventory>): boolean {
    if (!this.hasSalvage(cost)) return false;
    for (const def of SALVAGE_MATERIALS) {
      const req = Math.max(0, Math.floor(cost[def.id] ?? 0));
      if (req > 0) {
        this.salvage[def.id] = Math.max(0, (this.salvage[def.id] ?? 0) - req);
      }
    }
    return true;
  }

  public rollSalvageDrop(kind: EnemyKind, spawnId?: string): { drops: Partial<SalvageInventory>; notes: string[] } {
    const isSouthRoad =
      kind === 'crag_boar' ||
      kind === 'storm_hawk' ||
      kind === 'mossback_bear' ||
      kind === 'briar_treant' ||
      kind === 'stonehide_beast' ||
      Boolean(spawnId?.startsWith('sr_'));
    const isBossOrMimic =
      kind === 'mimic' ||
      kind === 'reaver' ||
      kind === 'mist_sovereign' ||
      kind === 'barrow_warden' ||
      kind === 'ashen_sentinel' ||
      kind === 'hollow_archivist' ||
      kind === 'pale_sovereign' ||
      kind === 'the_unremembered' ||
      kind.startsWith('bounty_');

    const luckBonus = this.isNickActiveInParty() ? 0.14 : 0;
    const chance = Math.min(1.0, (isBossOrMimic ? 1.0 : isSouthRoad ? 0.92 : 0.48) + luckBonus);
    if (Math.random() > chance) return { drops: {}, notes: [] };

    const pool: SalvageId[] = ['brass_gears', 'coiled_springs', 'cut_lenses', 'iron_rivets'];
    const drops: Partial<SalvageInventory> = {};
    let rolls = isBossOrMimic ? 3 : isSouthRoad ? (Math.random() < 0.65 ? 3 : 2) : Math.random() < 0.35 ? 2 : 1;
    if (this.isNickActiveInParty() && Math.random() < 0.22) rolls += 1;
    for (let i = 0; i < rolls; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      drops[pick] = (drops[pick] ?? 0) + 1;
    }
    const notes = this.addSalvage(drops);
    return { drops, notes };
  }

  public getTinkerRotationCycle(): number {
    return (Math.floor(this.battlesWon / 2) + this.tinkerRotationOffset) % 3;
  }

  public getBattlesUntilNextTinkerRotation(): number {
    return 2 - (this.battlesWon % 2);
  }

  public advanceTinkerRotation(): number {
    this.tinkerRotationOffset = (this.tinkerRotationOffset + 1) % 3;
    this.emitHudUpdate();
    void this.saveNow();
    return this.getTinkerRotationCycle();
  }

  public getWeaponMod(weaponId: string | null | undefined): WeaponModDefinition | null {
    if (!weaponId) return null;
    const modId = this.weaponMods[weaponId];
    if (!modId) return null;
    return WEAPON_MODS.find((m) => m.id === modId) ?? null;
  }

  public getMemberWeaponMod(member: PartyMemberId): WeaponModDefinition | null {
    return this.getWeaponMod(this.equippedGear[member].weapon);
  }

  private applyWeaponModStatDelta(member: PartyMemberId, mod: WeaponModDefinition | null, sign: 1 | -1): void {
    if (!mod) return;
    const atk = mod.atkBonus * sign;
    const def = mod.defBonus * sign;
    const mhp = mod.maxHpBonus * sign;
    const mmp = mod.maxMpBonus * sign;
    const heal = (mod.healPowerBonus ?? 0) * sign;
    const res = (mod.resonanceBonus ?? 0) * sign;
    if (member === 'brent') {
      this.stats.atk = Math.max(1, this.stats.atk + atk);
      this.stats.def = Math.max(1, this.stats.def + def);
      this.stats.maxHp = Math.max(20, this.stats.maxHp + mhp);
      this.stats.hp = Math.min(this.stats.maxHp, Math.max(1, this.stats.hp + Math.max(0, mhp)));
      this.stats.maxMp = Math.max(10, this.stats.maxMp + mmp);
      this.stats.mp = Math.min(this.stats.maxMp, Math.max(0, this.stats.mp + Math.max(0, mmp)));
    } else if (member === 'path') {
      this.companion.atk = Math.max(1, this.companion.atk + atk);
      this.companion.def = Math.max(1, this.companion.def + def);
      this.companion.maxHp = Math.max(20, this.companion.maxHp + mhp);
      this.companion.hp = Math.min(this.companion.maxHp, Math.max(1, this.companion.hp + Math.max(0, mhp)));
      this.companion.maxMp = Math.max(10, this.companion.maxMp + mmp);
      this.companion.mp = Math.min(this.companion.maxMp, Math.max(0, this.companion.mp + Math.max(0, mmp)));
      this.companion.healPower = Math.max(10, this.companion.healPower + heal);
    } else {
      this.sullivan.atk = Math.max(1, this.sullivan.atk + atk);
      this.sullivan.def = Math.max(1, this.sullivan.def + def);
      this.sullivan.maxHp = Math.max(20, this.sullivan.maxHp + mhp);
      this.sullivan.hp = Math.min(this.sullivan.maxHp, Math.max(1, this.sullivan.hp + Math.max(0, mhp)));
      this.sullivan.maxMp = Math.max(10, this.sullivan.maxMp + mmp);
      this.sullivan.mp = Math.min(this.sullivan.maxMp, Math.max(0, this.sullivan.mp + Math.max(0, mmp)));
      this.sullivan.resonancePower = Math.max(10, this.sullivan.resonancePower + res);
    }
  }

  public craftClockworkTrinket(recipeId: string): { ok: boolean; message: string; equipmentId?: string } {
    const recipe = CLOCKWORK_TRINKET_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return { ok: false, message: 'Blueprint not found.' };
    const eqDef = this.getEquipmentDef(recipe.equipmentId);
    if (!eqDef) return { ok: false, message: 'Clockwork Trinket definition missing.' };
    if (this.ownedEquipment.has(eqDef.id)) {
      return { ok: false, message: `${eqDef.name} is already crafted and in your satchel!` };
    }
    if (!this.hasSalvage(recipe.cost)) {
      return { ok: false, message: 'Not enough Salvage & Scrap for this blueprint.' };
    }
    this.spendSalvage(recipe.cost);
    this.ownedEquipment.add(eqDef.id);
    this.emitHudUpdate();
    void this.saveNow();
    return {
      ok: true,
      equipmentId: eqDef.id,
      message: `Crafted ${eqDef.name}! Equip it in the Clockwork Trinket slot in the Character Sheet (C).`,
    };
  }

  public craftBattleGadget(gadgetId: BattleGadgetId): { ok: boolean; message: string } {
    const def = BATTLE_GADGETS.find((g) => g.id === gadgetId);
    if (!def) return { ok: false, message: 'Gadget blueprint not found.' };
    if (!this.hasSalvage(def.cost)) {
      return { ok: false, message: 'Not enough Salvage & Scrap for this gadget.' };
    }
    this.spendSalvage(def.cost);
    this.battleGadgets[gadgetId] = (this.battleGadgets[gadgetId] ?? 0) + 1;
    this.emitHudUpdate();
    void this.saveNow();
    return {
      ok: true,
      message: `Crafted ${def.name} (×${this.battleGadgets[gadgetId]} in satchel)! Use it during battle.`,
    };
  }

  public consumeBattleGadget(gadgetId: BattleGadgetId): boolean {
    if ((this.battleGadgets[gadgetId] ?? 0) <= 0) return false;
    this.battleGadgets[gadgetId] = Math.max(0, this.battleGadgets[gadgetId] - 1);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public installWeaponMod(weaponId: string, modId: WeaponModId): { ok: boolean; message: string } {
    if (!this.ownedEquipment.has(weaponId)) {
      return { ok: false, message: 'Select an owned weapon to modify.' };
    }
    const weaponDef = this.getEquipmentDef(weaponId);
    const modDef = WEAPON_MODS.find((m) => m.id === modId);
    if (!weaponDef || weaponDef.slot !== 'weapon' || !modDef) {
      return { ok: false, message: 'Invalid weapon or mechanical mod.' };
    }
    if (this.weaponMods[weaponId] === modId) {
      return { ok: false, message: `${weaponDef.name} already has ${modDef.name} installed!` };
    }
    if (!this.hasSalvage(modDef.cost)) {
      return { ok: false, message: 'Not enough Salvage & Scrap for this mechanical mod.' };
    }
    this.spendSalvage(modDef.cost);
    const prevMod = this.getWeaponMod(weaponId);
    const holder = this.isItemEquipped(weaponId);
    const mergedHolder = this.getMergedBrotherHoldingWeapon(weaponId);
    if (holder && prevMod) {
      this.applyWeaponModStatDelta(holder, prevMod, -1);
    }
    if (mergedHolder && prevMod) {
      this.applyMergedBrotherBonusDelta(mergedHolder, prevMod, -1);
    }
    this.weaponMods[weaponId] = modId;
    if (holder) {
      this.applyWeaponModStatDelta(holder, modDef, 1);
    }
    if (mergedHolder) {
      this.applyMergedBrotherBonusDelta(mergedHolder, modDef, 1);
    }
    this.emitHudUpdate();
    void this.saveNow();
    return {
      ok: true,
      message: `Installed ${modDef.name} onto ${weaponDef.name} (${modDef.effectSummary})!`,
    };
  }

  public getMemberClockworkEffect(member: PartyMemberId): ClockworkEffectId | null {
    const cwId = this.equippedGear[member].clockworkTrinket ?? null;
    if (!cwId) return null;
    return this.getEquipmentDef(cwId)?.clockworkEffect ?? null;
  }

  public partyHasClockworkEffect(effect: ClockworkEffectId): boolean {
    const members: PartyMemberId[] = this.getActivePartyMembers();
    return members.some((m) => this.getMemberClockworkEffect(m) === effect);
  }

  public sellEquipment(itemId: string): { sold: boolean; price: number; name: string; reason?: string } {
    const item = this.getEquipmentDef(itemId);
    if (!item || !this.ownedEquipment.has(itemId)) {
      return { sold: false, price: 0, name: 'Item', reason: 'Not owned' };
    }
    const holder = this.isItemEquipped(itemId);
    if (holder) {
      const holderName = holder === 'brent' ? 'Brent' : holder === 'path' ? 'Path' : 'Sullivan';
      return {
        sold: false,
        price: 0,
        name: item.name,
        reason: `Currently equipped by ${holderName}`,
      };
    }
    if (this.isMergedStoryActive() && !this.isLlewPartyActive()) {
      for (const bro of ['orion', 'hawke'] as const) {
        const bg = this.getMergedBrotherGear(bro);
        if (bg.weapon === itemId || bg.trinket === itemId || bg.clockworkTrinket === itemId) {
          return {
            sold: false,
            price: 0,
            name: item.name,
            reason: `Currently equipped by ${bro === 'orion' ? 'Orion' : 'Hawke'}`,
          };
        }
      }
    }
    this.ownedEquipment.delete(itemId);
    this.stats.coin += item.sellValue;
    this.emitHudUpdate();
    void this.saveNow();
    return { sold: true, price: item.sellValue, name: item.name };
  }

  public acceptBookQuest(bookId: string): boolean {
    if (this.acceptedBookQuests.has(bookId) || this.returnedBooks.has(bookId)) return false;
    this.acceptedBookQuests.add(bookId);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public collectLostBook(bookId: string): boolean {
    if (this.foundBooks.has(bookId) || this.returnedBooks.has(bookId)) return false;
    this.acceptedBookQuests.add(bookId);
    this.foundBooks.add(bookId);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public returnLostBook(bookId: string): { title: string; coin: number; xp: number; leveledUp: boolean } | null {
    if (!this.foundBooks.has(bookId) || this.returnedBooks.has(bookId)) return null;
    const def = LOST_BOOKS.find((b) => b.id === bookId);
    if (!def) return null;
    this.returnedBooks.add(bookId);
    this.stats.coin += def.coinReward;
    const lv = this.applyPartyXp(def.xpReward);
    this.emitHudUpdate();
    void this.saveNow();
    return { title: def.title, coin: def.coinReward, xp: def.xpReward, leveledUp: lv.leveledUp };
  }

  public recordRareFish(speciesName: string): void {
    this.rareFishCaught.add(speciesName);
    this.emitHudUpdate();
    void this.saveNow();
  }

  public gatherForageNode(nodeId: string, ingredient: IngredientId, amount: number): boolean {
    if (this.gatheredNodeIds.has(nodeId)) return false;
    this.gatheredNodeIds.add(nodeId);
    this.ingredients[ingredient] = (this.ingredients[ingredient] ?? 0) + amount;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public catchFish(amount = 1, bonusCoin = 0): void {
    this.ingredients.fish = (this.ingredients.fish ?? 0) + amount;
    if (bonusCoin > 0) this.stats.coin += bonusCoin;
    this.emitHudUpdate();
    void this.saveNow();
  }

  public canCookRecipe(recipe: CampfireRecipe): boolean {
    const keys: IngredientId[] = ['moonleaf', 'mushroom', 'briarberry', 'fish'];
    return keys.every((k) => (this.ingredients[k] ?? 0) >= (recipe.cost[k] ?? 0));
  }

  public cookRecipe(recipeId: string): CampfireRecipe | null {
    const recipe = CAMPFIRE_RECIPES.find((r) => r.id === recipeId);
    if (!recipe || !this.canCookRecipe(recipe)) return null;

    const keys: IngredientId[] = ['moonleaf', 'mushroom', 'briarberry', 'fish'];
    for (const k of keys) {
      const cost = recipe.cost[k] ?? 0;
      if (cost > 0) {
        this.ingredients[k] = Math.max(0, (this.ingredients[k] ?? 0) - cost);
      }
    }

    this.restAtCampfire();
    if (recipe.bonusPotions) {
      this.stats.potions += recipe.bonusPotions;
    }

    this.activeMealBuff = {
      recipeId: recipe.id,
      name: recipe.name,
      battlesLeft: recipe.battlesDuration,
      atkBonusPct: recipe.atkBonusPct,
      defBonusPct: recipe.defBonusPct,
      critBonusPct: recipe.critBonusPct,
      mpRegenBonus: recipe.mpRegenBonus,
      startBattleHeal: recipe.startBattleHeal,
    };
    this.mealsCooked += 1;
    this.emitHudUpdate();
    void this.saveNow();
    return recipe;
  }

  public consumeMealBattleCharge(): void {
    if (!this.activeMealBuff) return;
    this.activeMealBuff.battlesLeft -= 1;
    if (this.activeMealBuff.battlesLeft <= 0) {
      this.activeMealBuff = null;
    }
    this.emitHudUpdate();
    void this.saveNow();
  }

  public applyTarotReading(cardId: TarotCardId, fee: number): ActiveTarotPerk | null {
    const card = TAROT_CARDS.find((c) => c.id === cardId);
    if (!card) return null;
    const cost = Math.max(0, Math.floor(fee));
    if (this.stats.coin < cost) return null;
    this.stats.coin -= cost;
    this.activeTarotPerk = {
      cardId: card.id,
      roman: card.roman,
      name: card.name,
      aspect: card.aspect,
      imageSrc: card.imageSrc,
      perkSummary: card.perkSummary,
      battlesLeft: card.battlesDuration,
      atkBonusPct: card.atkBonusPct,
      defBonusPct: card.defBonusPct,
      critBonusPct: card.critBonusPct,
      mpRegenBonus: card.mpRegenBonus,
      maxMpBonusPct: card.maxMpBonusPct,
      startBattleHeal: card.startBattleHeal,
      xpBonusPct: card.xpBonusPct,
      coinBonusPct: card.coinBonusPct,
    };
    this.emitHudUpdate();
    void this.saveNow();
    return this.activeTarotPerk;
  }

  public consumeTarotBattleCharge(): void {
    if (!this.activeTarotPerk) return;
    this.activeTarotPerk.battlesLeft -= 1;
    if (this.activeTarotPerk.battlesLeft <= 0) {
      this.activeTarotPerk = null;
    }
    this.emitHudUpdate();
    void this.saveNow();
  }

  public recordDiscovery(
    id: string,
    bonuses: {
      fullRest?: boolean;
      maxHpBonus?: number;
      maxMpBonus?: number;
      atkBonus?: number;
      defBonus?: number;
      xpBonus?: number;
      coinBonus?: number;
      potionBonus?: number;
      ingredientBonus?: Partial<IngredientInventory>;
    }
  ): boolean {
    const isFirstTime = !this.discoveredSites.has(id);
    if (isFirstTime) {
      this.discoveredSites.add(id);
      if (bonuses.maxHpBonus) {
        this.stats.maxHp += bonuses.maxHpBonus;
        this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + bonuses.maxHpBonus);
        this.companion.maxHp += bonuses.maxHpBonus;
        this.companion.hp = Math.min(this.companion.maxHp, this.companion.hp + bonuses.maxHpBonus);
        this.sullivan.maxHp += bonuses.maxHpBonus;
        this.sullivan.hp = Math.min(this.sullivan.maxHp, this.sullivan.hp + bonuses.maxHpBonus);
      }
      if (bonuses.maxMpBonus) {
        this.stats.maxMp += bonuses.maxMpBonus;
        this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + bonuses.maxMpBonus);
        this.companion.maxMp += bonuses.maxMpBonus;
        this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + bonuses.maxMpBonus);
        this.sullivan.maxMp += bonuses.maxMpBonus;
        this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + bonuses.maxMpBonus);
      }
      if (bonuses.atkBonus) {
        this.stats.atk += bonuses.atkBonus;
        this.companion.atk += bonuses.atkBonus;
        this.sullivan.atk += bonuses.atkBonus;
      }
      if (bonuses.defBonus) {
        this.stats.def += bonuses.defBonus;
        this.companion.def += bonuses.defBonus;
        this.sullivan.def += bonuses.defBonus;
      }
      if (bonuses.xpBonus) {
        this.applyPartyXp(bonuses.xpBonus);
      }
      if (bonuses.coinBonus) {
        this.stats.coin += bonuses.coinBonus;
      }
      if (bonuses.potionBonus) {
        this.stats.potions += bonuses.potionBonus;
      }
      if (bonuses.ingredientBonus) {
        const keys: IngredientId[] = ['moonleaf', 'mushroom', 'briarberry'];
        for (const k of keys) {
          const amt = bonuses.ingredientBonus[k] ?? 0;
          if (amt > 0) this.ingredients[k] = (this.ingredients[k] ?? 0) + amt;
        }
      }
    }

    if (bonuses.fullRest) {
      this.restAtShrine();
    } else if (isFirstTime) {
      this.emitHudUpdate();
      void this.saveNow();
    }
    return isFirstTime;
  }

  public collectRelic(
    id: string,
    bonuses: {
      defBonus?: number;
      atkBonus?: number;
      maxMpBonus?: number;
      coinBonus?: number;
      potionBonus?: number;
    }
  ): boolean {
    if (this.collectedRelics.has(id)) return false;
    this.collectedRelics.add(id);

    if (bonuses.defBonus) {
      this.stats.def += bonuses.defBonus;
      this.companion.def += bonuses.defBonus;
      this.sullivan.def += bonuses.defBonus;
    }
    if (bonuses.atkBonus) {
      this.stats.atk += bonuses.atkBonus;
      this.sullivan.atk += bonuses.atkBonus;
    }
    if (bonuses.maxMpBonus) {
      this.stats.maxMp += bonuses.maxMpBonus;
      this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + bonuses.maxMpBonus);
      this.companion.maxMp += bonuses.maxMpBonus;
      this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + bonuses.maxMpBonus);
      this.sullivan.maxMp += bonuses.maxMpBonus;
      this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + bonuses.maxMpBonus);
    }
    if (bonuses.coinBonus) {
      this.stats.coin += bonuses.coinBonus;
    }
    if (bonuses.potionBonus) {
      this.stats.potions += bonuses.potionBonus;
    }

    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public applyBanterBonus(hpBonus = 0, mpBonus = 0): void {
    if (hpBonus > 0) {
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + hpBonus);
      this.companion.hp = Math.min(this.companion.maxHp, this.companion.hp + hpBonus);
      if (this.quest.sullivanJoined) {
        this.sullivan.hp = Math.min(this.sullivan.maxHp, this.sullivan.hp + hpBonus);
      }
    }
    if (mpBonus > 0) {
      this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + mpBonus);
      this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + mpBonus);
      if (this.quest.sullivanJoined) {
        this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + mpBonus);
      }
    }
    if (hpBonus > 0 || mpBonus > 0) {
      this.emitHudUpdate();
    }
  }

  public getScore(): number {
    return this.stats.coin * 10 + this.stats.xp + (this.stats.level - 1) * 100 + this.battlesWon * 50;
  }

  public static readonly MAX_LEVEL = 20;

  public static xpForNextLevel(level: number): number {
    const lv = Math.max(1, Math.min(GameStateStore.MAX_LEVEL, level));
    const base = Math.round(90 + (lv - 1) * 55 + Math.pow(lv - 1, 2) * 14);
    if (lv <= 5) return base;
    // Slightly slower leveling curve for Levels 6-20 (~15% to ~32% more XP per level)
    const post5Mult = 1 + Math.min(0.32, 0.13 + (lv - 5) * 0.02);
    return Math.round(base * post5Mult);
  }

  public grantPartyXp(xpGain: number): void {
    if (xpGain <= 0) return;
    this.applyPartyXp(xpGain);
    this.emitHudUpdate();
    void this.saveNow();
  }

  /**
   * Computes the exact XP still needed for the lowest-level active party member
   * to reach MAX_LEVEL (20), accounting for partial XP already earned.
   */
  public getXpNeededToMaxForLowestActiveHero(): number {
    const maxLv = GameStateStore.MAX_LEVEL;
    const xpRemainingFor = (level: number, currentXp: number): number => {
      if (level >= maxLv) return 0;
      let total = Math.max(0, GameStateStore.xpForNextLevel(level) - Math.max(0, currentXp));
      for (let lv = level + 1; lv < maxLv; lv++) {
        total += GameStateStore.xpForNextLevel(lv);
      }
      return total;
    };

    const candidates: Array<{ level: number; xp: number }> = [
      { level: this.stats.level, xp: this.stats.xp },
      { level: this.companion.level, xp: this.companion.xp },
    ];
    if (this.isHearthguardPartyActive() || this.isLlewPartyActive()) {
      candidates.push({ level: this.sullivan.level, xp: this.sullivan.xp ?? 0 });
    } else if (this.isMergedStoryActive()) {
      const orion = this.getMergedOrionStats();
      const hawke = this.getMergedHawkeStats();
      candidates.push({ level: orion.level, xp: orion.xp });
      candidates.push({ level: hawke.level, xp: hawke.xp });
    }

    let maxNeeded = 0;
    for (const c of candidates) {
      const needed = xpRemainingFor(c.level, c.xp);
      if (needed > maxNeeded) maxNeeded = needed;
    }
    return maxNeeded;
  }

  public debugLevelActivePartyTo(targetLevel: number): { beforeLevel: number; afterLevel: number } {
    const clampedTarget = Math.min(GameStateStore.MAX_LEVEL, Math.max(1, Math.floor(targetLevel)));
    const beforeLevel = this.stats.level;
    let safety = 0;
    while (
      (this.stats.level < clampedTarget || this.companion.level < clampedTarget) &&
      safety < 40
    ) {
      safety += 1;
      const needed = Math.max(
        this.stats.level < clampedTarget ? Math.max(1, this.stats.nextXp - this.stats.xp) : 0,
        this.companion.level < clampedTarget ? Math.max(1, this.companion.nextXp - this.companion.xp) : 0
      );
      this.applyPartyXp(Math.max(1, needed));
    }
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.stats.sp = this.stats.maxSp;
    this.companion.hp = this.companion.maxHp;
    this.companion.mp = this.companion.maxMp;
    this.sullivan.hp = this.sullivan.maxHp;
    this.sullivan.mp = this.sullivan.maxMp;
    this.emitHudUpdate();
    void this.saveNow();
    return { beforeLevel, afterLevel: this.stats.level };
  }

  private applyPartyXp(xpGain: number): {
    leveledUp: boolean;
    brentLeveledUp: boolean;
    pathLeveledUp: boolean;
    newLevel: number;
    pathNewLevel: number;
    levelUps: Array<{
      name: string;
      oldLevel: number;
      newLevel: number;
      gains: string[];
      learnedSkills?: string[];
      trainableSkills?: string[];
    }>;
  } {
    const maxLv = GameStateStore.MAX_LEVEL;
    const isLlew = this.isLlewPartyActive();
    const effectiveXpGain = isLlew ? Math.round(xpGain * 1.85) : xpGain;
    const brentOldLv = this.stats.level;
    const pathOldLv = this.companion.level;
    const sulOldLv = this.sullivan.level;
    const brentBefore = {
      maxHp: this.stats.maxHp,
      maxMp: this.stats.maxMp,
      maxSp: this.stats.maxSp,
      atk: this.stats.atk,
      def: this.stats.def,
    };
    const pathBefore = {
      maxHp: this.companion.maxHp,
      maxMp: this.companion.maxMp,
      maxSp: this.companion.maxSp,
      atk: this.companion.atk,
      def: this.companion.def,
      healPower: this.companion.healPower,
    };
    const sulBefore = {
      maxHp: this.sullivan.maxHp,
      maxMp: this.sullivan.maxMp,
      maxSp: this.sullivan.maxSp,
      atk: this.sullivan.atk,
      def: this.sullivan.def,
      resonancePower: this.sullivan.resonancePower,
    };

    const pemAbsent = this.isPembertonAbsent();
    if (!pemAbsent && this.stats.level < maxLv) {
      this.stats.xp += effectiveXpGain;
    }
    if (this.companion.level < maxLv) {
      this.companion.xp += effectiveXpGain;
    }
    if (this.sullivan.level < maxLv && !this.isNickActiveInParty()) {
      this.sullivan.nextXp = GameStateStore.xpForNextLevel(this.sullivan.level);
      this.sullivan.xp = (this.sullivan.xp ?? 0) + effectiveXpGain;
    }

    // Leveling up increases max stats & power smoothly up to Level 20 without restoring current HP/WP
    let brentLeveledUp = false;
    let sulLeveledUp = false;
    while (!pemAbsent && this.stats.level < maxLv && this.stats.xp >= this.stats.nextXp) {
      this.stats.xp -= this.stats.nextXp;
      this.stats.level += 1;
      this.stats.nextXp = GameStateStore.xpForNextLevel(this.stats.level);
      this.stats.maxHp += 14;
      this.stats.maxMp += 5;
      this.stats.maxSp += 6;
      this.stats.sp = Math.min(this.stats.maxSp, this.stats.sp + 6);
      this.stats.atk += 3;
      this.stats.def += 2;

      if (this.sullivan.level < maxLv && !this.isNickActiveInParty()) {
        this.sullivan.level = this.stats.level;
        this.sullivan.nextXp = GameStateStore.xpForNextLevel(this.sullivan.level);
        this.sullivan.xp = this.stats.xp;
        this.sullivan.maxHp += 15;
        this.sullivan.maxMp += 7;
        this.sullivan.maxSp += 4;
        this.sullivan.sp = Math.min(this.sullivan.maxSp, this.sullivan.sp + 4);
        this.sullivan.atk += 3;
        this.sullivan.def += 2;
        this.sullivan.resonancePower += 6;
        sulLeveledUp = true;
      }

      brentLeveledUp = true;
    }
    if (pemAbsent) {
      let sulNext = this.sullivan.nextXp ?? GameStateStore.xpForNextLevel(this.sullivan.level);
      while (this.sullivan.level < maxLv && (this.sullivan.xp ?? 0) >= sulNext) {
        this.sullivan.xp = (this.sullivan.xp ?? 0) - sulNext;
        this.sullivan.level += 1;
        sulNext = GameStateStore.xpForNextLevel(this.sullivan.level);
        this.sullivan.nextXp = sulNext;
        this.sullivan.maxHp += 15;
        this.sullivan.maxMp += 7;
        this.sullivan.maxSp += 4;
        this.sullivan.sp = Math.min(this.sullivan.maxSp, this.sullivan.sp + 4);
        this.sullivan.atk += 3;
        this.sullivan.def += 2;
        this.sullivan.resonancePower += 6;
        sulLeveledUp = true;
      }
    }
    if (this.stats.level >= maxLv) {
      this.stats.level = maxLv;
      this.stats.xp = this.stats.nextXp;
    }
    if (!this.isNickActiveInParty()) {
      if (this.sullivan.level >= maxLv) {
        this.sullivan.level = maxLv;
        this.sullivan.nextXp = GameStateStore.xpForNextLevel(maxLv);
        this.sullivan.xp = this.sullivan.nextXp;
      } else if (!pemAbsent) {
        this.sullivan.nextXp = GameStateStore.xpForNextLevel(this.sullivan.level);
        this.sullivan.xp = Math.min(this.sullivan.nextXp, Math.max(0, this.stats.xp));
      }
    }

    let pathLeveledUp = false;
    while (this.companion.level < maxLv && this.companion.xp >= this.companion.nextXp) {
      this.companion.xp -= this.companion.nextXp;
      this.companion.level += 1;
      this.companion.nextXp = GameStateStore.xpForNextLevel(this.companion.level);
      this.companion.maxHp += 16;
      this.companion.maxMp += 6;
      this.companion.maxSp += 5;
      this.companion.sp = Math.min(this.companion.maxSp, this.companion.sp + 5);
      this.companion.atk += 2;
      this.companion.def += 2;
      this.companion.healPower += 7;

      pathLeveledUp = true;
    }
    if (this.companion.level >= maxLv) {
      this.companion.level = maxLv;
      this.companion.xp = this.companion.nextXp;
    }

    const isHearthguard = this.isHearthguardPartyActive();
    const collectLevelSkillUnlocks = (
      role: 'brent' | 'path' | 'pemberton' | 'orion' | 'hawke' | 'sullivan' | 'lady_llew',
      oldLv: number,
      newLv: number
    ): { learnedSkills: string[]; trainableSkills: string[] } => {
      const learnedSkills: string[] = [];
      const trainableSkills: string[] = [];
      if (newLv <= oldLv) return { learnedSkills, trainableSkills };
      if (role === 'brent') {
        for (const art of HUNTER_WARD_ARTS) {
          if (!this.learnedHunterWards.has(art.id) && oldLv < art.minLevel && newLv >= art.minLevel) {
            trainableSkills.push(art.name);
          }
        }
        for (const tier of SILVER_LUNGE_UPGRADES) {
          if (tier.rank > this.silverLungeRank && oldLv < tier.minLevel && newLv >= tier.minLevel) {
            trainableSkills.push(tier.shortTitle);
          }
        }
      } else if (role === 'path') {
        if (oldLv < PATH_CORE_SKILL_UNLOCKS.oakbreaker && newLv >= PATH_CORE_SKILL_UNLOCKS.oakbreaker) {
          learnedSkills.push('Oakbreaker');
        }
        if (oldLv < PATH_CORE_SKILL_UNLOCKS.soothe && newLv >= PATH_CORE_SKILL_UNLOCKS.soothe) {
          learnedSkills.push('Soothing Aura');
        }
        for (const sp of PATH_HOLY_SPELLS) {
          const alreadyFromBook = Boolean(sp.unlockSpellbookId && this.recoveredSpellbooks.has(sp.unlockSpellbookId));
          if (!alreadyFromBook && oldLv < sp.unlockLevel && newLv >= sp.unlockLevel) {
            learnedSkills.push(sp.name);
          }
        }
        for (const tier of OAKBREAKER_UPGRADES) {
          if (tier.rank > this.oakbreakerRank && oldLv < tier.minLevel && newLv >= tier.minLevel) {
            trainableSkills.push(tier.shortTitle);
          }
        }
      } else if (role === 'pemberton' || role === 'orion' || role === 'hawke') {
        if (role === 'pemberton' && oldLv < LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner && newLv >= LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner) {
          learnedSkills.push('House Banner');
        }
        for (const skillId of LLEW_SKILL_ORDER) {
          const curRank = this.llewSkillRanks[skillId] ?? 0;
          for (const tier of LLEW_SKILL_UPGRADES[skillId]) {
            if (tier.brother === role && tier.rank > curRank && oldLv < tier.minLevel && newLv >= tier.minLevel) {
              trainableSkills.push(tier.shortTitle);
            }
          }
        }
      }
      return { learnedSkills, trainableSkills };
    };
    const levelUps: Array<{
      name: string;
      oldLevel: number;
      newLevel: number;
      gains: string[];
      learnedSkills?: string[];
      trainableSkills?: string[];
    }> = [];
    if (brentLeveledUp) {
      const gains: string[] = [];
      if (this.stats.maxHp > brentBefore.maxHp) gains.push(`+${this.stats.maxHp - brentBefore.maxHp} Max HP`);
      if (this.stats.maxMp > brentBefore.maxMp) gains.push(`+${this.stats.maxMp - brentBefore.maxMp} Max WP`);
      if (this.stats.maxSp > brentBefore.maxSp) gains.push(`+${this.stats.maxSp - brentBefore.maxSp} Max SP`);
      if (this.stats.atk > brentBefore.atk) gains.push(`+${this.stats.atk - brentBefore.atk} ATK`);
      if (this.stats.def > brentBefore.def) gains.push(`+${this.stats.def - brentBefore.def} DEF`);
      const role1 = isHearthguard ? 'sullivan' : isLlew ? 'pemberton' : 'brent';
      const skills1 = collectLevelSkillUnlocks(role1, brentOldLv, this.stats.level);
      levelUps.push({
        name: isHearthguard ? 'Sullivan' : isLlew ? 'Pemberton' : 'Brent',
        oldLevel: brentOldLv,
        newLevel: this.stats.level,
        gains,
        ...skills1,
      });
    }
    if (this.stats.level > brentOldLv) {
      this.applyLegendaryLevelUpDelta('brent', brentOldLv, this.stats.level);
    }
    if (pathLeveledUp) {
      this.applyLegendaryLevelUpDelta('path', pathOldLv, this.companion.level);
      const gains: string[] = [];
      if (this.companion.maxHp > pathBefore.maxHp) gains.push(`+${this.companion.maxHp - pathBefore.maxHp} Max HP`);
      if (this.companion.maxMp > pathBefore.maxMp) gains.push(`+${this.companion.maxMp - pathBefore.maxMp} Max WP`);
      if (this.companion.maxSp > pathBefore.maxSp) gains.push(`+${this.companion.maxSp - pathBefore.maxSp} Max SP`);
      if (this.companion.atk > pathBefore.atk) gains.push(`+${this.companion.atk - pathBefore.atk} ATK`);
      if (this.companion.def > pathBefore.def) gains.push(`+${this.companion.def - pathBefore.def} DEF`);
      if (!isLlew && !isHearthguard && this.companion.healPower > pathBefore.healPower) {
        gains.push(`+${this.companion.healPower - pathBefore.healPower} Heal Power`);
      }
      const role2 = isHearthguard ? 'pemberton' : isLlew ? 'orion' : 'path';
      const skills2 = collectLevelSkillUnlocks(role2, pathOldLv, this.companion.level);
      levelUps.push({
        name: isHearthguard ? 'Pemberton' : isLlew ? 'Orion' : 'Path',
        oldLevel: pathOldLv,
        newLevel: this.companion.level,
        gains,
        ...skills2,
      });
    }
    const thirdActive =
      isHearthguard || isLlew || (!this.isMergedStoryActive() && this.quest.sullivanJoined && !this.isNickActiveInParty());
    if (sulLeveledUp && thirdActive) {
      this.applyLegendaryLevelUpDelta('sullivan', sulOldLv, this.sullivan.level);
      const gains: string[] = [];
      if (this.sullivan.maxHp > sulBefore.maxHp) gains.push(`+${this.sullivan.maxHp - sulBefore.maxHp} Max HP`);
      if (this.sullivan.maxMp > sulBefore.maxMp) gains.push(`+${this.sullivan.maxMp - sulBefore.maxMp} Max WP`);
      if (this.sullivan.maxSp > sulBefore.maxSp) gains.push(`+${this.sullivan.maxSp - sulBefore.maxSp} Max SP`);
      if (this.sullivan.atk > sulBefore.atk) gains.push(`+${this.sullivan.atk - sulBefore.atk} ATK`);
      if (this.sullivan.def > sulBefore.def) gains.push(`+${this.sullivan.def - sulBefore.def} DEF`);
      if (!isLlew && !isHearthguard && this.sullivan.resonancePower > sulBefore.resonancePower) {
        gains.push(`+${this.sullivan.resonancePower - sulBefore.resonancePower} Resonance`);
      }
      const role3 = isHearthguard ? 'lady_llew' : isLlew ? 'hawke' : 'sullivan';
      const skills3 = collectLevelSkillUnlocks(role3, sulOldLv, this.sullivan.level);
      levelUps.push({
        name: isHearthguard ? 'Lady Llew' : isLlew ? 'Hawke' : 'Sullivan',
        oldLevel: sulOldLv,
        newLevel: this.sullivan.level,
        gains,
        ...skills3,
      });
    }

    let mergedBrosLeveledUp = false;
    if (!isLlew && this.isMergedStoryActive()) {
      const bros: Array<{ id: 'orion' | 'hawke'; label: string; unit: CompanionStats | SullivanStats; hpInc: number; mpInc: number; spInc: number; atkInc: number; defInc: number }> = [
        { id: 'orion', label: 'Orion', unit: this.getMergedOrionStats(), hpInc: 16, mpInc: 6, spInc: 5, atkInc: 3, defInc: 2 },
        { id: 'hawke', label: 'Hawke', unit: this.getMergedHawkeStats(), hpInc: 15, mpInc: 7, spInc: 5, atkInc: 3, defInc: 2 },
      ];
      for (const b of bros) {
        const oldLv = b.unit.level;
        const before = {
          maxHp: b.unit.maxHp,
          maxMp: b.unit.maxMp,
          maxSp: b.unit.maxSp,
          atk: b.unit.atk,
          def: b.unit.def,
        };
        let broNextXp = GameStateStore.xpForNextLevel(b.unit.level);
        if (b.unit.level < maxLv) {
          b.unit.nextXp = broNextXp;
          b.unit.xp = (b.unit.xp ?? 0) + xpGain;
        }
        let broLeveled = false;
        while (b.unit.level < maxLv && (b.unit.xp ?? 0) >= broNextXp) {
          b.unit.xp = (b.unit.xp ?? 0) - broNextXp;
          b.unit.level += 1;
          broNextXp = GameStateStore.xpForNextLevel(b.unit.level);
          b.unit.nextXp = broNextXp;
          b.unit.maxHp += b.hpInc;
          b.unit.maxMp += b.mpInc;
          b.unit.maxSp += b.spInc;
          b.unit.sp = Math.min(b.unit.maxSp, (b.unit.sp ?? 0) + b.spInc);
          b.unit.atk += b.atkInc;
          b.unit.def += b.defInc;
          broLeveled = true;
        }
        if (b.unit.level >= maxLv) {
          b.unit.level = maxLv;
          b.unit.nextXp = GameStateStore.xpForNextLevel(maxLv);
          b.unit.xp = b.unit.nextXp;
        }
        if (broLeveled) {
          this.applyLegendaryLevelUpDelta(b.id, oldLv, b.unit.level);
          mergedBrosLeveledUp = true;
          const gains: string[] = [];
          if (b.unit.maxHp > before.maxHp) gains.push(`+${b.unit.maxHp - before.maxHp} Max HP`);
          if (b.unit.maxMp > before.maxMp) gains.push(`+${b.unit.maxMp - before.maxMp} Max WP`);
          if (b.unit.maxSp > before.maxSp) gains.push(`+${b.unit.maxSp - before.maxSp} Max SP`);
          if (b.unit.atk > before.atk) gains.push(`+${b.unit.atk - before.atk} ATK`);
          if (b.unit.def > before.def) gains.push(`+${b.unit.def - before.def} DEF`);
          const broSkills = collectLevelSkillUnlocks(b.id, oldLv, b.unit.level);
          levelUps.push({
            name: b.label,
            oldLevel: oldLv,
            newLevel: b.unit.level,
            gains,
            ...broSkills,
          });
        }
      }
    }

    return {
      leveledUp: brentLeveledUp || pathLeveledUp || (sulLeveledUp && thirdActive) || mergedBrosLeveledUp,
      brentLeveledUp,
      pathLeveledUp,
      newLevel: this.stats.level,
      pathNewLevel: this.companion.level,
      levelUps,
    };
  }

  public recordVictory(kind: EnemyKind, spawnId: string | null, xpGain: number, coinGain: number): {
    leveledUp: boolean;
    brentLeveledUp: boolean;
    pathLeveledUp: boolean;
    newLevel: number;
    pathNewLevel: number;
    levelUps: Array<{
      name: string;
      oldLevel: number;
      newLevel: number;
      gains: string[];
      learnedSkills?: string[];
      trainableSkills?: string[];
    }>;
    questJustCompleted: boolean;
    dungeonClearedName: string | null;
    secretBossJustSlain: boolean;
    bountyJustSlainTitle: string | null;
    bountyProgressNote: string | null;
    graveyardBountyCompleted: boolean;
    miniCryptCleared: {
      name: string;
      itemName: string;
      relicName: string;
      spellbookTitle: string;
      spellbookBlessing: string;
    } | null;
    newlyUnlockedHolySpells: string[];
    droppedEquipmentName: string | null;
    droppedElixirNote: string | null;
    droppedConsumableNote: string | null;
    droppedAlchemyNotes: string[];
    droppedSalvageNotes: string[];
    monsterCoinsGain: number;
    masteryGains: Array<{
      member: 'brent' | 'path';
      jobTitle: string;
      pointsGain: number;
      rankedUp: boolean;
      newRank: number;
      statSummary: string;
    }>;
  } {
    this.battlesWon += 1;
    if (spawnId) {
      this.defeatedSpawnIds.add(spawnId);
      if (spawnId.startsWith('start_zone_')) {
        this.startZoneRespawnAt[spawnId] = Date.now() + STARTING_ZONE_BOUNDS.respawnSeconds * 1000;
      } else if (spawnId.startsWith('dun_') && !spawnId.includes('_boss')) {
        // Slow dungeon enemy respawn timer (3 minutes) so cleared rooms stay calm while backtracking repopulates gradually
        this.dungeonRespawnAt[spawnId] = Date.now() + 180_000;
      }
    }

    const scaledCoinGain = coinGain > 0 ? Math.max(1, Math.round(coinGain * 0.72)) : 0;
    this.stats.coin += scaledCoinGain;
    // Dusk Marks drop from defeated monsters (human rivals do not drop Dusk Marks)
    const isHumanRival =
      kind === 'hawke' || kind === 'orion' || kind === 'pemberton' || kind === 'llew_trio';
    // Revival Tonic loot drops (guaranteed from bosses, occasional from dungeon foes; normal overworld fights roll via single-drop cap)
    const isBossLoot =
      kind === 'reaver' ||
      kind === 'mist_sovereign' ||
      kind === 'dusk_harvester' ||
      kind === 'dusk_stag' ||
      kind === 'the_unremembered' ||
      kind === 'llew_trio' ||
      kind === 'blight_stalker' ||
      kind === 'barrow_warden' ||
      kind === 'ashen_sentinel' ||
      kind === 'hollow_archivist' ||
      kind === 'pale_sovereign' ||
      kind.startsWith('bounty_') ||
      kind.startsWith('crypt_');
    const isDungeonOrRealmFight =
      Boolean(spawnId?.startsWith('dun_')) ||
      Boolean(spawnId?.includes('reaver_sanctum')) ||
      Boolean(spawnId?.startsWith('realm_')) ||
      Boolean(spawnId?.startsWith('cloister_')) ||
      kind.startsWith('cavern_') ||
      kind.startsWith('hollow_') ||
      kind.startsWith('ruin_') ||
      kind.startsWith('wreck_') ||
      kind.startsWith('grotto_') ||
      kind.startsWith('beacon_');
    const isBossOrMajorFoe = Boolean(ENEMY_TEMPLATES[kind]?.isBoss) || isBossLoot || kind === 'mimic';
    const isNormalOverworldFight = !isHumanRival && !isBossOrMajorFoe && !isDungeonOrRealmFight;
    const isTidalWaystoneNormalFight =
      !isHumanRival &&
      !isBossOrMajorFoe &&
      (kind.startsWith('wreck_') ||
        kind.startsWith('grotto_') ||
        kind.startsWith('beacon_') ||
        Boolean(spawnId?.startsWith('realm_wreck_')) ||
        Boolean(spawnId?.startsWith('realm_grotto_')) ||
        Boolean(spawnId?.startsWith('realm_beacon_')));
    const isCrimsonDuskOverworldFight =
      this.crimsonDuskActive &&
      !isHumanRival &&
      !isDungeonOrRealmFight &&
      kind !== 'mimic' &&
      !kind.startsWith('bounty_') &&
      !kind.startsWith('crypt_') &&
      kind !== 'the_unremembered' &&
      kind !== 'reaver' &&
      kind !== 'mist_sovereign';
    const isSingleDropOverworldFight =
      isNormalOverworldFight || isCrimsonDuskOverworldFight || isTidalWaystoneNormalFight;
    let monsterCoinsGain = 0;
    if (!isHumanRival) {
      if (kind === 'the_unremembered' || kind === 'reaver' || kind === 'mist_sovereign' || kind === 'pale_sovereign') {
        monsterCoinsGain = 5;
      } else if (isBossLoot) {
        monsterCoinsGain = 3;
      } else if (
        kind === 'crimson_ghoul' ||
        kind === 'crimson_phantom' ||
        kind === 'crimson_wolf_pack' ||
        kind === 'mimic' ||
        kind === 'bramble_stalker'
      ) {
        monsterCoinsGain = 2;
      } else {
        monsterCoinsGain = 1;
      }
      this.stats.monsterCoins = (this.stats.monsterCoins ?? 0) + monsterCoinsGain;
    }
    if ((isBossLoot && !isSingleDropOverworldFight) || (!isSingleDropOverworldFight && !isHumanRival && Math.random() < 0.22)) {
      this.stats.revivalTonics = (this.stats.revivalTonics ?? 0) + 1;
    }

    // Revive any KO'd party member with a sliver of HP after winning
    if (this.stats.hp <= 0) this.stats.hp = Math.round(this.stats.maxHp * 0.25);
    if (this.companion.hp <= 0) this.companion.hp = Math.round(this.companion.maxHp * 0.25);
    if ((this.quest.sullivanJoined || this.isLlewPartyActive()) && this.sullivan.hp <= 0) {
      this.sullivan.hp = Math.round(this.sullivan.maxHp * 0.25);
    }

    const prevPathLevel = this.companion.level;
    const levelResult = this.applyPartyXp(xpGain);
    const newlyUnlockedHolySpells: string[] = [];
    if (prevPathLevel < PATH_CORE_SKILL_UNLOCKS.oakbreaker && this.companion.level >= PATH_CORE_SKILL_UNLOCKS.oakbreaker) {
      newlyUnlockedHolySpells.push('Oakbreaker');
    }
    if (prevPathLevel < PATH_CORE_SKILL_UNLOCKS.soothe && this.companion.level >= PATH_CORE_SKILL_UNLOCKS.soothe) {
      newlyUnlockedHolySpells.push('Soothing Aura');
    }
    for (const sp of PATH_HOLY_SPELLS) {
      if (prevPathLevel < sp.unlockLevel && this.companion.level >= sp.unlockLevel) {
        newlyUnlockedHolySpells.push(sp.name);
      }
    }

    let dungeonClearedName: string | null = null;
    let secretBossJustSlain = false;
    let bountyJustSlainTitle: string | null = null;
    let bountyProgressNote: string | null = null;
    let graveyardBountyCompleted = false;
    let miniCryptCleared: {
      name: string;
      itemName: string;
      relicName: string;
      spellbookTitle: string;
      spellbookBlessing: string;
    } | null = null;

    for (const b of BRIARHOLLOW_BOUNTIES) {
      if (this.slainBounties.has(b.id) || this.claimedBounties.has(b.id)) continue;
      const target = b.targetCount ?? 1;
      if (target > 1 && b.targetKinds && b.targetKinds.includes(kind)) {
        const prefixes = b.matchSpawnPrefixes ?? [];
        const matchesLocation =
          prefixes.length === 0 || (spawnId != null && prefixes.some((p) => spawnId.startsWith(p)));
        if (matchesLocation) {
          const nextCount = Math.min(target, (this.bountyProgress[b.id] ?? 0) + 1);
          this.bountyProgress[b.id] = nextCount;
          if (nextCount >= target) {
            this.acceptedBounties.add(b.id);
            this.slainBounties.add(b.id);
            bountyJustSlainTitle = b.title;
            if (this.isGraveyardBounty(b.id)) graveyardBountyCompleted = true;
          } else if (this.acceptedBounties.has(b.id)) {
            bountyProgressNote = `${b.title}: ${nextCount}/${target}`;
          }
        }
      } else if (target === 1 && b.enemyKind === kind) {
        this.acceptedBounties.add(b.id);
        this.slainBounties.add(b.id);
        bountyJustSlainTitle = b.title;
        if (this.isGraveyardBounty(b.id)) graveyardBountyCompleted = true;
      }
    }

    // Check Moorland Graveyard optional mini-crypts (awards chest containing weapon/talisman + enchanted relic + spellbook!)
    const matchedCrypt = MOORLAND_MINI_CRYPTS.find(
      (c) => c.bossKind === kind && !this.clearedMiniCrypts.has(c.id)
    );
    if (matchedCrypt) {
      this.clearedMiniCrypts.add(matchedCrypt.id);
      this.ownedEquipment.add(matchedCrypt.rewardItemId);
      this.ownedEquipment.add(matchedCrypt.relicItemId);
      this.stats.coin += matchedCrypt.coinReward;

      const spellbook = MINI_CRYPT_SPELLBOOKS.find((sb) => sb.id === matchedCrypt.spellbookId);
      if (spellbook && !this.recoveredSpellbooks.has(spellbook.id)) {
        this.recoveredSpellbooks.add(spellbook.id);
        if (spellbook.maxMpBonus) {
          this.stats.maxMp += spellbook.maxMpBonus;
          this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + spellbook.maxMpBonus);
          this.companion.maxMp += spellbook.maxMpBonus;
          this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + spellbook.maxMpBonus);
          this.sullivan.maxMp += spellbook.maxMpBonus;
          this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + spellbook.maxMpBonus);
        }
        if (spellbook.defBonus) {
          this.stats.def += spellbook.defBonus;
          this.companion.def += spellbook.defBonus;
          this.sullivan.def += spellbook.defBonus;
        }
        if (spellbook.pathHealBonus) {
          this.companion.healPower += spellbook.pathHealBonus;
        }
      }

      const itemDef = EQUIPMENT_ITEMS.find((it) => it.id === matchedCrypt.rewardItemId);
      const relicDef = EQUIPMENT_ITEMS.find((it) => it.id === matchedCrypt.relicItemId);
      miniCryptCleared = {
        name: matchedCrypt.name,
        itemName: itemDef ? itemDef.name : matchedCrypt.rewardItemId,
        relicName: relicDef ? relicDef.name : matchedCrypt.relicItemId,
        spellbookTitle: spellbook ? spellbook.title : 'Ancient Spellbook',
        spellbookBlessing: spellbook ? spellbook.blessingSummary : 'Permanent magical blessing',
      };
    }

    if (this.activeMerchantQuest) {
      const mq = MERCHANT_QUEST_POOL.find((q) => q.id === this.activeMerchantQuest?.questId);
      if (mq && mq.kind === 'battle' && this.activeMerchantQuest.progress < mq.targetCount) {
        this.activeMerchantQuest.progress += 1;
      }
    }

    if (kind === 'ghoul' || kind === 'crimson_ghoul') {
      this.quest.ghoulsSlain = Math.min(this.quest.ghoulsTarget, this.quest.ghoulsSlain + 1);
    } else if (kind === 'phantom' || kind === 'crimson_phantom') {
      this.quest.phantomsSlain = Math.min(this.quest.phantomsTarget, this.quest.phantomsSlain + 1);
    } else if (kind === 'reaver') {
      this.quest.reaverSlain = true;
      if (!this.clearedDungeons.has('reaver_sanctum')) {
        this.clearedDungeons.add('reaver_sanctum');
        this.stats.atk += 5;
        this.companion.atk += 5;
        this.sullivan.atk += 5;
        this.stats.def += 4;
        this.companion.def += 4;
        this.sullivan.def += 4;
        this.stats.maxMp += 15;
        this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + 15);
        this.companion.maxMp += 15;
        this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + 15);
        this.sullivan.maxMp += 15;
        this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + 15);
      }
    } else if (kind === 'hawke') {
      this.quest.hawkeDefeated = true;
    } else if (kind === 'orion') {
      this.quest.orionDefeated = true;
    } else if (kind === 'pemberton') {
      this.quest.pembertonDefeated = true;
    } else if (kind === 'llew_trio') {
      this.quest.hawkeDefeated = true;
      this.quest.orionDefeated = true;
      this.quest.pembertonDefeated = true;
      this.quest.llewAmbushCleared = true;
    } else if (kind === 'barrow_warden' && !this.clearedDungeons.has('sunken_barrow')) {
      this.clearedDungeons.add('sunken_barrow');
      dungeonClearedName = 'Sunken Barrow';
      this.stats.coin += 90;
      this.stats.potions += 2;
      this.stats.maxHp += 15;
      this.companion.maxHp += 15;
      this.sullivan.maxHp += 15;
      this.stats.def += 3;
      this.companion.def += 3;
      this.sullivan.def += 3;
    } else if (kind === 'ashen_sentinel' && !this.clearedDungeons.has('watchtower_crypt')) {
      this.clearedDungeons.add('watchtower_crypt');
      dungeonClearedName = 'Watchtower Crypt';
      this.stats.coin += 110;
      this.stats.potions += 2;
      this.stats.atk += 4;
      this.companion.atk += 4;
      this.sullivan.atk += 4;
      this.stats.maxMp += 10;
      this.companion.maxMp += 10;
      this.sullivan.maxMp += 10;
    } else if (kind === 'hollow_archivist' && !this.clearedDungeons.has('moorland_catacombs')) {
      this.clearedDungeons.add('moorland_catacombs');
      this.seenStoryBeats.add('catacombs_memory_ledger');
      dungeonClearedName = 'Moorland Catacombs';
      this.stats.coin += 140;
      this.stats.potions += 2;
      this.stats.maxHp += 15;
      this.companion.maxHp += 15;
      this.sullivan.maxHp += 15;
      this.stats.maxMp += 12;
      this.companion.maxMp += 12;
      this.sullivan.maxMp += 12;
      this.stats.atk += 5;
      this.companion.atk += 5;
      this.sullivan.atk += 5;
      this.stats.def += 4;
      this.companion.def += 4;
      this.sullivan.def += 4;
    } else if (kind === 'pale_sovereign' && !this.clearedDungeons.has('whispering_mausoleum')) {
      this.clearedDungeons.add('whispering_mausoleum');
      dungeonClearedName = 'Whispering Mausoleum';
      this.stats.coin += 175;
      this.stats.potions += 3;
      this.stats.maxHp += 20;
      this.companion.maxHp += 20;
      this.sullivan.maxHp += 20;
      this.stats.maxMp += 15;
      this.companion.maxMp += 15;
      this.sullivan.maxMp += 15;
      this.stats.atk += 6;
      this.companion.atk += 6;
      this.sullivan.atk += 6;
      this.stats.def += 5;
      this.companion.def += 5;
      this.sullivan.def += 5;
      this.ownedEquipment.add('mausoleum_moonblade');
    } else if (kind === 'the_unremembered' && !this.secretBossDefeated) {
      this.secretBossDefeated = true;
      this.seenStoryBeats.add('secret_boss_unremembered');
      secretBossJustSlain = true;
      this.stats.coin += 200;
      this.stats.potions += 3;
      this.stats.maxHp += 20;
      this.companion.maxHp += 20;
      this.sullivan.maxHp += 20;
      this.stats.maxMp += 15;
      this.companion.maxMp += 15;
      this.sullivan.maxMp += 15;
      this.stats.atk += 6;
      this.companion.atk += 6;
      this.sullivan.atk += 6;
      this.stats.def += 4;
      this.companion.def += 4;
      this.sullivan.def += 4;
    }

    // First quest now requires turning in to Warden Mael to open the Crossroads Gate!
    const questJustCompleted =
      !this.quest.firstQuestTurnedIn &&
      !this.quest.completed &&
      (kind === 'ghoul' || kind === 'phantom') &&
      this.quest.ghoulsSlain >= this.quest.ghoulsTarget &&
      this.quest.phantomsSlain >= this.quest.phantomsTarget;

    // Roll enemy equipment drops, reagents, salvage & rare permanent stat elixirs
    let droppedEquipmentName: string | null = null;
    let droppedElixirNote: string | null = null;
    let droppedConsumableNote: string | null = null;
    let droppedAlchemyNotes: string[] = [];
    let droppedSalvageNotes: string[] = [];
    const isStarterSpawn = Boolean(spawnId?.startsWith('start_zone_'));
    const isHiddenWayEnemy =
      Boolean(spawnId?.startsWith('cloister_')) ||
      Boolean(spawnId?.startsWith('cloister2_')) ||
      kind === 'cloister_warden' ||
      kind === 'vigil_echoblade' ||
      kind === 'tapestry_wisp' ||
      kind === 'ser_hadrian' ||
      kind === 'sister_linnet' ||
      kind === 'younger_gray' ||
      kind === 'younger_nick';
    const candidateGearDrops: string[] = isHiddenWayEnemy
      ? []
      : this.isLlewPartyActive()
        ? [...GameStateStore.LLEW_TREASURE_GEAR_POOL]
        : kind === 'wolf_pack'
          ? ['wolfskin_cloak', 'wardens_quilted_doublet']
          : kind === 'phantom' || kind === 'bone_wisp' || kind === 'reaver' || kind === 'bounty_bell_wraith'
            ? ['spectral_lantern_charm', 'silver_ward_brooch', 'moonlit_echo_band']
            : kind === 'ghoul' || kind === 'crypt_crawler' || kind === 'blight_stalker'
              ? ['ghoulbone_talisman', 'silver_mail_hauberk', 'thornwood_rapier']
              : ['silver_mail_hauberk', 'briar_woven_mantle', 'spectral_lantern_charm'];

    if (isSingleDropOverworldFight) {
      // Normal & Crimson Dusk overworld fights across all overworld maps (Northern Moorlands, Southern Road, Southern Coastlands):
      // Chance of NO item drop, and when loot does drop, cap to strictly ONE item type per fight (Dusk Marks are awarded separately).
      const anyDropChance = 0.54 + (this.isNickActiveInParty() ? 0.08 : 0);
      if (Math.random() < anyDropChance) {
        const unownedPool = !isStarterSpawn ? candidateGearDrops.filter((id) => !this.ownedEquipment.has(id)) : [];
        type NormalDropCategory = 'equipment' | 'alchemy' | 'salvage' | 'consumable';
        const weightedChoices: Array<{ cat: NormalDropCategory; weight: number }> = [
          { cat: 'alchemy', weight: 36 },
          { cat: 'salvage', weight: 34 },
          { cat: 'consumable', weight: 14 },
        ];
        if (unownedPool.length > 0) {
          weightedChoices.push({ cat: 'equipment', weight: 16 });
        }
        const totalWeight = weightedChoices.reduce((sum, c) => sum + c.weight, 0);
        let roll = Math.random() * totalWeight;
        let pickedCat: NormalDropCategory = 'alchemy';
        for (const c of weightedChoices) {
          roll -= c.weight;
          if (roll <= 0) {
            pickedCat = c.cat;
            break;
          }
        }

        if (pickedCat === 'equipment' && unownedPool.length > 0) {
          const pickedId = unownedPool[Math.floor(Math.random() * unownedPool.length)];
          if (pickedId && this.grantEquipment(pickedId)) {
            const def = this.getEquipmentDef(pickedId);
            droppedEquipmentName = def ? def.name : pickedId;
          }
        } else if (pickedCat === 'alchemy') {
          const rolled = rollMonsterIngredientDrops(kind);
          const rolledKeys = Object.keys(rolled) as MonsterIngredientId[];
          let chosenIngredient: MonsterIngredientId;
          if (rolledKeys.length > 0) {
            chosenIngredient = rolledKeys[Math.floor(Math.random() * rolledKeys.length)];
          } else if (kind === 'phantom' || kind === 'bone_wisp' || kind === 'crimson_phantom' || kind === 'tide_stalker') {
            chosenIngredient = 'wisp_ichor';
          } else if (kind === 'ghoul' || kind === 'crimson_ghoul' || kind === 'stonehide_beast') {
            chosenIngredient = 'grave_ash';
          } else {
            chosenIngredient = 'fang_resin';
          }
          droppedAlchemyNotes = this.addMonsterIngredients({ [chosenIngredient]: 1 });
        } else if (pickedCat === 'salvage') {
          const pool: SalvageId[] = ['brass_gears', 'coiled_springs', 'cut_lenses', 'iron_rivets'];
          const pickedSalvage = pool[Math.floor(Math.random() * pool.length)];
          const isSouthRoadOrCoast =
            kind === 'crag_boar' ||
            kind === 'storm_hawk' ||
            kind === 'mossback_bear' ||
            kind === 'briar_treant' ||
            kind === 'stonehide_beast' ||
            kind === 'shellback_crab' ||
            kind === 'tide_stalker' ||
            kind === 'kelp_lurker' ||
            kind === 'reef_leviathan' ||
            Boolean(spawnId?.startsWith('sr_'));
          const qty = isSouthRoadOrCoast && Math.random() < 0.35 ? 2 : 1;
          droppedSalvageNotes = this.addSalvage({ [pickedSalvage]: qty });
        } else {
          this.stats.revivalTonics = (this.stats.revivalTonics ?? 0) + 1;
          droppedConsumableNote = '+1 Revival Tonic';
        }
      }
    } else {
      if (kind === 'mimic') {
        // Mimics ALWAYS drop cool treasure: an unowned rare gear/trinket if available, plus bonus hoard treasure!
        const mimicHoardPool = this.isLlewPartyActive()
          ? [...GameStateStore.LLEW_TREASURE_GEAR_POOL]
          : [
              'spectral_lantern_charm',
              'silver_ward_brooch',
              'moonlit_echo_band',
              'ghoulbone_talisman',
              'silver_mail_hauberk',
              'briar_woven_mantle',
              'thornwood_rapier',
              'gravekeepers_lantern_ring',
              'sovereign_hearth_band',
            ];
        const unownedMimicGear = mimicHoardPool.filter((id) => !this.ownedEquipment.has(id));
        if (unownedMimicGear.length > 0) {
          const pickedId = unownedMimicGear[Math.floor(Math.random() * unownedMimicGear.length)];
          if (pickedId && this.grantEquipment(pickedId)) {
            const def = this.getEquipmentDef(pickedId);
            droppedEquipmentName = def ? def.name : pickedId;
          }
        } else {
          // All hoard gear already owned: award a guaranteed permanent Stat Elixir + bonus hoard coin & Revival Tonic!
          const elixirs: Array<{ label: string; boost: { atk?: number; def?: number; maxHp?: number; maxMp?: number } }> = [
            { label: 'Mimic Hoard Elixir of Might (+1 Party ATK)', boost: { atk: 1 } },
            { label: 'Mimic Hoard Elixir of Iron (+1 Party DEF)', boost: { def: 1 } },
            { label: 'Mimic Hoard Elixir of Vitality (+6 Party Max HP)', boost: { maxHp: 6 } },
            { label: 'Mimic Hoard Elixir of Clarity (+4 Party Max WP)', boost: { maxMp: 4 } },
          ];
          const chosen = elixirs[Math.floor(Math.random() * elixirs.length)];
          if (chosen) {
            this.applyPermanentStatBoost(chosen.boost);
            droppedElixirNote = chosen.label;
          }
          this.stats.coin += 45;
          this.stats.revivalTonics = (this.stats.revivalTonics ?? 0) + 1;
        }
      } else if (!isStarterSpawn && !isHumanRival) {
        const unownedPool = candidateGearDrops.filter((id) => !this.ownedEquipment.has(id));
        const nickLuckDropBonus = this.isNickActiveInParty() ? 0.10 : 0;
        const dropChance =
          (kind === 'wolf_pack' ? 0.32 : kind === 'reaver' || kind === 'mist_sovereign' ? 0.55 : 0.24) + nickLuckDropBonus;
        if (unownedPool.length > 0 && Math.random() < dropChance) {
          const pickedId = unownedPool[Math.floor(Math.random() * unownedPool.length)];
          if (pickedId && this.grantEquipment(pickedId)) {
            const def = this.getEquipmentDef(pickedId);
            droppedEquipmentName = def ? def.name : pickedId;
          }
        }

        // Regular monsters never drop permanent stat boosts; keep them limited to bosses/bounties/special chests/quests/shops
        const elixirChance = isBossOrMajorFoe ? 0.3 : 0;
        if (elixirChance > 0 && Math.random() < elixirChance) {
          const elixirs: Array<{ label: string; boost: { atk?: number; def?: number; maxHp?: number; maxMp?: number } }> = [
            { label: 'Elixir of Might (+1 Party ATK)', boost: { atk: 1 } },
            { label: 'Elixir of Iron (+1 Party DEF)', boost: { def: 1 } },
            { label: 'Elixir of Vitality (+6 Party Max HP)', boost: { maxHp: 6 } },
            { label: 'Elixir of Clarity (+4 Party Max WP)', boost: { maxMp: 4 } },
          ];
          const chosen = elixirs[Math.floor(Math.random() * elixirs.length)];
          if (chosen) {
            this.applyPermanentStatBoost(chosen.boost);
            droppedElixirNote = chosen.label;
          }
        }
      }

      const rolledIngredients = rollMonsterIngredientDrops(kind);
      // Guarantee alchemy materials drop from enemies inside the Crypt (Fog-Crowned Sanctum)
      if (spawnId?.includes('reaver_sanctum') && Object.keys(rolledIngredients).length === 0) {
        const sanctumPool: Array<'grave_ash' | 'wisp_ichor' | 'ember_shard'> = ['grave_ash', 'wisp_ichor', 'ember_shard'];
        const guaranteed = sanctumPool[Math.floor(Math.random() * sanctumPool.length)];
        rolledIngredients[guaranteed] = 1;
      }
      droppedAlchemyNotes = this.addMonsterIngredients(rolledIngredients);
      if (!isHumanRival) {
        const { notes } = this.rollSalvageDrop(kind, spawnId ?? undefined);
        droppedSalvageNotes = notes;
      }
    }

    const masteryGains = this.awardMasteryPoints(xpGain);
    this.emitHudUpdate();
    void this.saveNow();
    return {
      ...levelResult,
      questJustCompleted,
      dungeonClearedName,
      secretBossJustSlain,
      bountyJustSlainTitle,
      bountyProgressNote,
      graveyardBountyCompleted,
      miniCryptCleared,
      newlyUnlockedHolySpells,
      droppedEquipmentName,
      droppedElixirNote,
      droppedConsumableNote,
      droppedAlchemyNotes,
      droppedSalvageNotes,
      monsterCoinsGain,
      masteryGains,
    };
  }

  public isMasteryTrialAvailable(member: 'brent' | 'path'): boolean {
    const lv = member === 'brent' ? this.stats.level : this.companion.level;
    return lv >= GameStateStore.MAX_LEVEL && !this.advancedJobs[member].trialCompleted;
  }

  public hasCompletedMasteryTrial(member: 'brent' | 'path'): boolean {
    return this.advancedJobs[member].trialCompleted;
  }

  public getActiveAdvancedJob(member: 'brent' | 'path'): AdvancedJobDefinition | null {
    const id = this.advancedJobs[member].activeJob;
    return id ? ADVANCED_JOBS[id] : null;
  }

  public getAdvancedJobProgress(
    member: 'brent' | 'path',
    jobId?: AdvancedJobId
  ): AdvancedJobProgressView | null {
    const id = jobId ?? this.advancedJobs[member].activeJob;
    if (!id) return null;
    const job = ADVANCED_JOBS[id];
    if (!job || job.member !== member) return null;
    const slot = this.advancedJobs[member].jobs[id] ?? { rank: 1, xp: 0 };
    const rank = Math.max(1, Math.min(ADVANCED_JOB_MAX_RANK, Math.floor(slot.rank)));
    const xp = rank >= ADVANCED_JOB_MAX_RANK ? 0 : Math.max(0, Math.floor(slot.xp));
    const nextRankXp =
      rank < ADVANCED_JOB_MAX_RANK ? MASTERY_RANK_XP_REQUIREMENTS[rank - 1] ?? null : null;
    const progressPct =
      nextRankXp && nextRankXp > 0
        ? Math.max(0, Math.min(100, Math.round((xp / nextRankXp) * 100)))
        : 100;
    const bonusSteps = Math.max(0, rank - 1);
    const b = job.perRankBonus;
    const totalBonuses: AdvancedJobRankStatBonus = {
      maxHp: b.maxHp * bonusSteps,
      maxMp: b.maxMp * bonusSteps,
      maxSp: b.maxSp * bonusSteps,
      atk: b.atk * bonusSteps,
      def: b.def * bonusSteps,
      healPower: b.healPower * bonusSteps,
    };
    return {
      job,
      rank,
      maxRank: ADVANCED_JOB_MAX_RANK,
      xp,
      nextRankXp,
      progressPct,
      totalBonuses,
    };
  }

  public getAverageMasteryRankAboveOne(): number {
    let sum = 0;
    let count = 0;
    for (const m of ['brent', 'path'] as const) {
      const prog = this.getAdvancedJobProgress(m);
      if (prog) {
        sum += Math.max(0, prog.rank - 1);
        count += 1;
      }
    }
    return count > 0 ? sum / count : 0;
  }

  private applyAdvancedJobStatDelta(
    member: 'brent' | 'path',
    jobId: AdvancedJobId,
    rankStepsDelta: number
  ): void {
    if (rankStepsDelta === 0) return;
    const b = ADVANCED_JOBS[jobId].perRankBonus;
    if (member === 'brent') {
      this.stats.maxHp = Math.max(40, this.stats.maxHp + b.maxHp * rankStepsDelta);
      this.stats.hp = Math.min(this.stats.maxHp, Math.max(1, this.stats.hp + (rankStepsDelta > 0 ? b.maxHp * rankStepsDelta : 0)));
      this.stats.maxMp = Math.max(10, this.stats.maxMp + b.maxMp * rankStepsDelta);
      this.stats.mp = Math.min(this.stats.maxMp, Math.max(0, this.stats.mp + (rankStepsDelta > 0 ? b.maxMp * rankStepsDelta : 0)));
      this.stats.maxSp = Math.max(20, this.stats.maxSp + b.maxSp * rankStepsDelta);
      this.stats.sp = Math.min(this.stats.maxSp, Math.max(0, this.stats.sp + (rankStepsDelta > 0 ? b.maxSp * rankStepsDelta : 0)));
      this.stats.atk = Math.max(5, this.stats.atk + b.atk * rankStepsDelta);
      this.stats.def = Math.max(2, this.stats.def + b.def * rankStepsDelta);
    } else {
      this.companion.maxHp = Math.max(40, this.companion.maxHp + b.maxHp * rankStepsDelta);
      this.companion.hp = Math.min(
        this.companion.maxHp,
        Math.max(1, this.companion.hp + (rankStepsDelta > 0 ? b.maxHp * rankStepsDelta : 0))
      );
      this.companion.maxMp = Math.max(10, this.companion.maxMp + b.maxMp * rankStepsDelta);
      this.companion.mp = Math.min(
        this.companion.maxMp,
        Math.max(0, this.companion.mp + (rankStepsDelta > 0 ? b.maxMp * rankStepsDelta : 0))
      );
      this.companion.maxSp = Math.max(20, this.companion.maxSp + b.maxSp * rankStepsDelta);
      this.companion.sp = Math.min(
        this.companion.maxSp,
        Math.max(0, this.companion.sp + (rankStepsDelta > 0 ? b.maxSp * rankStepsDelta : 0))
      );
      this.companion.atk = Math.max(5, this.companion.atk + b.atk * rankStepsDelta);
      this.companion.def = Math.max(2, this.companion.def + b.def * rankStepsDelta);
      this.companion.healPower = Math.max(10, this.companion.healPower + b.healPower * rankStepsDelta);
    }
  }

  private formatRankBonusSummary(b: AdvancedJobRankStatBonus, mult = 1): string {
    const parts: string[] = [];
    if (b.maxHp) parts.push(`+${b.maxHp * mult} HP`);
    if (b.maxMp) parts.push(`+${b.maxMp * mult} WP`);
    if (b.maxSp) parts.push(`+${b.maxSp * mult} SP`);
    if (b.atk) parts.push(`+${b.atk * mult} ATK`);
    if (b.healPower) parts.push(`+${b.healPower * mult} Heal/Holy`);
    if (b.def) parts.push(`+${b.def * mult} DEF`);
    return parts.join(', ');
  }

  public completeMasteryTrialAndSelectJob(
    member: 'brent' | 'path',
    jobId: AdvancedJobId
  ): { ok: boolean; reason?: string; job?: AdvancedJobDefinition } {
    const def = ADVANCED_JOBS[jobId];
    if (!def || def.member !== member) {
      return { ok: false, reason: 'Invalid Advanced Job for this hero.' };
    }
    const state = this.advancedJobs[member];
    const prevJob = state.activeJob;
    if (prevJob && prevJob !== jobId) {
      const prevRank = state.jobs[prevJob]?.rank ?? 1;
      this.applyAdvancedJobStatDelta(member, prevJob, -(prevRank - 1));
    }
    state.trialCompleted = true;
    state.activeJob = jobId;
    if (!state.jobs[jobId]) {
      state.jobs[jobId] = { rank: 1, xp: 0 };
    }
    if (prevJob !== jobId) {
      const nextRank = state.jobs[jobId]!.rank;
      this.applyAdvancedJobStatDelta(member, jobId, nextRank - 1);
    }
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, job: def };
  }

  public switchAdvancedJob(
    member: 'brent' | 'path',
    jobId: AdvancedJobId
  ): { ok: boolean; reason?: string; job?: AdvancedJobDefinition; rank?: number } {
    const state = this.advancedJobs[member];
    if (!state.trialCompleted) {
      return { ok: false, reason: 'Complete the Level 20 Mastery Trial first.' };
    }
    const def = ADVANCED_JOBS[jobId];
    if (!def || def.member !== member) {
      return { ok: false, reason: 'Invalid Advanced Job for this hero.' };
    }
    if (state.activeJob === jobId) {
      return { ok: false, reason: `${def.title} is already active.` };
    }
    const prevJob = state.activeJob;
    if (prevJob) {
      const prevRank = state.jobs[prevJob]?.rank ?? 1;
      this.applyAdvancedJobStatDelta(member, prevJob, -(prevRank - 1));
    }
    state.activeJob = jobId;
    if (!state.jobs[jobId]) {
      state.jobs[jobId] = { rank: 1, xp: 0 };
    }
    const nextRank = state.jobs[jobId]!.rank;
    this.applyAdvancedJobStatDelta(member, jobId, nextRank - 1);
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, job: def, rank: nextRank };
  }

  private awardMasteryPoints(xpGain: number): Array<{
    member: 'brent' | 'path';
    jobTitle: string;
    pointsGain: number;
    rankedUp: boolean;
    newRank: number;
    statSummary: string;
  }> {
    const results: Array<{
      member: 'brent' | 'path';
      jobTitle: string;
      pointsGain: number;
      rankedUp: boolean;
      newRank: number;
      statSummary: string;
    }> = [];
    if (xpGain <= 0) return results;
    // Deliberate post-cap pacing: convert battle XP into Mastery Points so Ranks 2–5 require sustained effort
    const basePoints = Math.max(12, Math.round(xpGain * 0.35));

    for (const member of ['brent', 'path'] as const) {
      const lv = member === 'brent' ? this.stats.level : this.companion.level;
      if (lv < GameStateStore.MAX_LEVEL) continue;
      const state = this.advancedJobs[member];
      if (!state.trialCompleted || !state.activeJob) continue;
      const jobId = state.activeJob;
      const job = ADVANCED_JOBS[jobId];
      if (!state.jobs[jobId]) {
        state.jobs[jobId] = { rank: 1, xp: 0 };
      }
      const slot = state.jobs[jobId]!;
      if (slot.rank >= ADVANCED_JOB_MAX_RANK) {
        continue;
      }
      slot.xp += basePoints;
      let ranksGained = 0;
      while (slot.rank < ADVANCED_JOB_MAX_RANK) {
        const needed = MASTERY_RANK_XP_REQUIREMENTS[slot.rank - 1];
        if (!needed || slot.xp < needed) break;
        slot.xp -= needed;
        slot.rank += 1;
        ranksGained += 1;
      }
      if (slot.rank >= ADVANCED_JOB_MAX_RANK) {
        slot.xp = 0;
      }
      if (ranksGained > 0) {
        this.applyAdvancedJobStatDelta(member, jobId, ranksGained);
      }
      results.push({
        member,
        jobTitle: job.title,
        pointsGain: basePoints,
        rankedUp: ranksGained > 0,
        newRank: slot.rank,
        statSummary: ranksGained > 0 ? this.formatRankBonusSummary(job.perRankBonus, ranksGained) : '',
      });
    }
    return results;
  }

  public isSpectralEnemy(kind: EnemyKind): boolean {
    const spectralKinds: EnemyKind[] = [
      'ghoul',
      'phantom',
      'bone_wisp',
      'bounty_lantern_jaw',
      'bounty_gravedigger_wraith',
      'bounty_bell_wraith',
      'bounty_mire_revenant',
      'bounty_cinder_warden',
      'bounty_starfall_archivist',
      'bounty_ashen_stag',
      'crypt_lantern_wraith',
      'crypt_bell_keeper',
      'pale_sovereign',
      'reaver',
      'mist_sovereign',
      'barrow_warden',
      'hollow_archivist',
      'the_unremembered',
      'crimson_ghoul',
      'crimson_phantom',
      'dusk_harvester',
      'dusk_stag',
      'ruin_tide_shade',
      'ruin_null_knight',
      'wreck_barnacle_mariner',
      'wreck_bilge_wisp',
      'wreck_dread_bosun',
      'starwell_acolyte',
      'starwell_wraith',
      'acolyte_red',
      'wraith_red',
      'beacon_salt_knight',
      'beacon_storm_keeper',
    ];
    return spectralKinds.includes(kind);
  }

  public addResolve(member: PartyMemberId, delta: number): number {
    const next = Math.max(0, Math.min(100, Math.round((this.resolve[member] ?? 0) + delta)));
    this.resolve[member] = next;
    return next;
  }

  public setResolve(member: PartyMemberId, value: number): void {
    this.resolve[member] = Math.max(0, Math.min(100, Math.round(value)));
  }

  public isPathCoreSkillUnlocked(skill: 'oakbreaker' | 'soothe'): boolean {
    return this.companion.level >= PATH_CORE_SKILL_UNLOCKS[skill];
  }

  public isPathHolySpellUnlocked(spellId: PathHolySpellId): boolean {
    const def = PATH_HOLY_SPELLS.find((s) => s.id === spellId);
    if (!def) return false;
    if (this.companion.level >= def.unlockLevel) return true;
    if (def.unlockSpellbookId && this.recoveredSpellbooks.has(def.unlockSpellbookId)) return true;
    return false;
  }

  public learnHunterWard(wardId: HunterWardId): { ok: boolean; reason?: string; name?: string } {
    const art = HUNTER_WARD_ARTS.find((w) => w.id === wardId);
    if (!art) return { ok: false, reason: 'Unknown ward art.' };
    if (this.learnedHunterWards.has(wardId)) {
      return { ok: false, reason: `Brent has already mastered ${art.name}.`, name: art.name };
    }
    if (this.stats.level < art.minLevel) {
      return {
        ok: false,
        reason: `Requires Hunter Level ${art.minLevel} (Brent is Lv. ${this.stats.level}).`,
        name: art.name,
      };
    }
    if (this.stats.coin < art.coinCost) {
      return {
        ok: false,
        reason: `Requires ${art.coinCost} Coin (you have ${this.stats.coin} Coin).`,
        name: art.name,
      };
    }
    this.stats.coin -= art.coinCost;
    this.learnedHunterWards.add(wardId);
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, name: art.name };
  }

  public getSilverLungeSpec(rank = this.silverLungeRank) {
    const idx = Math.max(0, Math.min(SILVER_LUNGE_UPGRADES.length - 1, rank));
    return SILVER_LUNGE_UPGRADES[idx];
  }

  public trainSilverLungeUpgrade(): { ok: boolean; reason?: string; title?: string; description?: string } {
    const nextRank = this.silverLungeRank + 1;
    const next = SILVER_LUNGE_UPGRADES[nextRank];
    if (!next) {
      return { ok: false, reason: 'Brent has already mastered the highest rank of Silver Lunge!' };
    }
    if (this.stats.level < next.minLevel) {
      return {
        ok: false,
        reason: `Requires Hunter Level ${next.minLevel} (Brent is Lv. ${this.stats.level}).`,
        title: next.title,
      };
    }
    if (this.stats.coin < next.coinCost) {
      return {
        ok: false,
        reason: `Requires ${next.coinCost} Coin (you have ${this.stats.coin} Coin).`,
        title: next.title,
      };
    }
    this.stats.coin -= next.coinCost;
    this.silverLungeRank = nextRank;
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, title: next.title, description: next.description };
  }

  public getOakbreakerSpec(rank = this.oakbreakerRank) {
    const idx = Math.max(0, Math.min(OAKBREAKER_UPGRADES.length - 1, rank));
    return OAKBREAKER_UPGRADES[idx];
  }

  public trainOakbreakerUpgrade(): { ok: boolean; reason?: string; title?: string; description?: string } {
    if (!this.isPathCoreSkillUnlocked('oakbreaker')) {
      return {
        ok: false,
        reason: `Path must reach Level ${PATH_CORE_SKILL_UNLOCKS.oakbreaker} to unlock Oakbreaker before drilling higher ranks (Path is Lv. ${this.companion.level}).`,
      };
    }
    const nextRank = this.oakbreakerRank + 1;
    const next = OAKBREAKER_UPGRADES[nextRank];
    if (!next) {
      return { ok: false, reason: 'Path has already mastered the highest rank of Oakbreaker!' };
    }
    if (this.companion.level < next.minLevel) {
      return {
        ok: false,
        reason: `Requires Path Level ${next.minLevel} (Path is Lv. ${this.companion.level}).`,
        title: next.title,
      };
    }
    if (this.stats.coin < next.coinCost) {
      return {
        ok: false,
        reason: `Requires ${next.coinCost} Coin (you have ${this.stats.coin} Coin).`,
        title: next.title,
      };
    }
    this.stats.coin -= next.coinCost;
    this.oakbreakerRank = nextRank;
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, title: next.title, description: next.description };
  }

  public grantSpellbook(spellbookId: string): { granted: boolean; spellbook?: (typeof MINI_CRYPT_SPELLBOOKS)[number] } {
    const sb = MINI_CRYPT_SPELLBOOKS.find((b) => b.id === spellbookId);
    if (!sb) return { granted: false };
    if (this.recoveredSpellbooks.has(sb.id)) return { granted: false, spellbook: sb };
    this.recoveredSpellbooks.add(sb.id);
    if (sb.maxMpBonus) {
      this.stats.maxMp += sb.maxMpBonus;
      this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + sb.maxMpBonus);
      this.companion.maxMp += sb.maxMpBonus;
      this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + sb.maxMpBonus);
      this.sullivan.maxMp += sb.maxMpBonus;
      this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + sb.maxMpBonus);
    }
    if (sb.pathHealBonus) {
      this.companion.healPower += sb.pathHealBonus;
    }
    if (sb.defBonus) {
      this.stats.def += sb.defBonus;
      this.companion.def += sb.defBonus;
      this.sullivan.def += sb.defBonus;
    }
    this.emitHudUpdate();
    void this.saveNow();
    return { granted: true, spellbook: sb };
  }

  public getLlewBrotherEffectiveLevel(brother: RivalBrotherId): number {
    if (this.isMergedStoryActive()) {
      if (brother === 'orion') {
        const mergedLv = this.getMergedOrionStats().level;
        const rivalLv = this.rivalBrothers.orion?.level ?? 10;
        return Math.max(mergedLv, rivalLv);
      }
      if (brother === 'hawke') {
        const mergedLv = this.getMergedHawkeStats().level;
        const rivalLv = this.rivalBrothers.hawke?.level ?? 10;
        return Math.max(mergedLv, rivalLv);
      }
      return this.rivalBrothers.pemberton?.level ?? 10;
    }
    const slotLv =
      brother === 'pemberton'
        ? this.stats.level
        : brother === 'orion'
          ? this.companion.level
          : this.sullivan.level;
    const rivalLv = this.rivalBrothers[brother]?.level ?? 10;
    return Math.max(slotLv, rivalLv);
  }

  public isLlewSkillUnlocked(skillId: LlewSkillId): boolean {
    if (skillId === 'llew_pem_banner') {
      return this.getLlewBrotherEffectiveLevel('pemberton') >= LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner;
    }
    return true;
  }

  public getLlewSkillRank(skillId: LlewSkillId): number {
    const tiers = LLEW_SKILL_UPGRADES[skillId];
    const raw = this.llewSkillRanks[skillId] ?? 0;
    return Math.max(0, Math.min(tiers.length - 1, Math.floor(raw)));
  }

  public getLlewSkillSpec(skillId: LlewSkillId, rank?: number): LlewSkillTierDefinition {
    const tiers = LLEW_SKILL_UPGRADES[skillId];
    const r = rank ?? this.getLlewSkillRank(skillId);
    const idx = Math.max(0, Math.min(tiers.length - 1, Math.floor(r)));
    return tiers[idx];
  }

  public getNextLlewSkillSpec(skillId: LlewSkillId): LlewSkillTierDefinition | null {
    const tiers = LLEW_SKILL_UPGRADES[skillId];
    const nextRank = this.getLlewSkillRank(skillId) + 1;
    return tiers[nextRank] ?? null;
  }

  public trainLlewSkillUpgrade(
    skillId: LlewSkillId
  ): { ok: boolean; reason?: string; title?: string; description?: string } {
    const baseSpec = LLEW_SKILL_UPGRADES[skillId][0];
    if ((this.isPembertonAbsent() || this.isMergedStoryActive()) && baseSpec.brother === 'pemberton') {
      return {
        ok: false,
        reason: 'Pemberton is not currently in the party.',
        title: baseSpec.title,
      };
    }
    if (!this.isLlewSkillUnlocked(skillId)) {
      const unlockLv =
        skillId === 'llew_pem_banner' ? LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner : baseSpec.minLevel;
      return {
        ok: false,
        reason: `${baseSpec.title} unlocks at Lv. ${unlockLv} before higher ranks can be drilled.`,
        title: baseSpec.title,
      };
    }
    const next = this.getNextLlewSkillSpec(skillId);
    if (!next) {
      const maxSpec = this.getLlewSkillSpec(skillId);
      return {
        ok: false,
        reason: `${maxSpec.title} is already at maximum rank!`,
        title: maxSpec.title,
      };
    }
    const broLv = this.getLlewBrotherEffectiveLevel(next.brother);
    const broName =
      next.brother === 'pemberton' ? 'Pemberton' : next.brother === 'orion' ? 'Orion' : 'Hawke';
    if (broLv < next.minLevel) {
      return {
        ok: false,
        reason: `Requires ${broName} Lv. ${next.minLevel} (currently Lv. ${broLv}).`,
        title: next.title,
      };
    }
    if (this.stats.coin < next.coinCost) {
      return {
        ok: false,
        reason: `Requires ${next.coinCost} Coin (you have ${this.stats.coin} Coin).`,
        title: next.title,
      };
    }
    this.stats.coin -= next.coinCost;
    this.llewSkillRanks[skillId] = next.rank;
    this.emitHudUpdate();
    void this.saveNow();
    return { ok: true, title: next.title, description: next.description };
  }

  public isGraveyardBounty(bountyId: string): boolean {
    const def = BRIARHOLLOW_BOUNTIES.find((b) => b.id === bountyId);
    return Boolean(def && def.region.toLowerCase().includes('graveyard'));
  }

  public placeGraveyardWard(graveId: string): boolean {
    if (this.graveyardWardedGraves.has(graveId)) return false;
    this.graveyardWardedGraves.add(graveId);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public getGraveyardWardReduction(kind: EnemyKind): number {
    const count = this.graveyardWardedGraves.size;
    if (count <= 0) return 0;
    if (!this.isSpectralEnemy(kind)) return 0;
    return Math.min(0.36, count * 0.12);
  }

  public restAtShrine(): void {
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.stats.sp = this.stats.maxSp;
    this.companion.hp = this.companion.maxHp;
    this.companion.mp = this.companion.maxMp;
    this.companion.sp = this.companion.maxSp;
    this.sullivan.hp = this.sullivan.maxHp;
    this.sullivan.mp = this.sullivan.maxMp;
    this.sullivan.sp = this.sullivan.maxSp;
    if (this.mergedOrion) {
      this.mergedOrion.hp = this.mergedOrion.maxHp;
      this.mergedOrion.mp = this.mergedOrion.maxMp;
      this.mergedOrion.sp = this.mergedOrion.maxSp;
    }
    if (this.mergedHawke) {
      this.mergedHawke.hp = this.mergedHawke.maxHp;
      this.mergedHawke.mp = this.mergedHawke.maxMp;
      this.mergedHawke.sp = this.mergedHawke.maxSp;
    }
    for (const id of ['pemberton', 'orion', 'hawke'] as const) {
      this.rivalBrothers[id].hp = this.rivalBrothers[id].maxHp;
      this.rivalBrothers[id].mp = this.rivalBrothers[id].maxMp;
    }
    for (const m of this.getMountedMembers()) {
      this.addMountBond(m, 2);
    }
    this.emitHudUpdate();
    void this.saveNow();
  }

  public restAtCampfire(resolveGain = 15): void {
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.stats.sp = this.stats.maxSp;
    this.companion.hp = this.companion.maxHp;
    this.companion.mp = this.companion.maxMp;
    this.companion.sp = this.companion.maxSp;
    this.sullivan.hp = this.sullivan.maxHp;
    this.sullivan.mp = this.sullivan.maxMp;
    this.sullivan.sp = this.sullivan.maxSp;
    if (this.mergedOrion) {
      this.mergedOrion.hp = this.mergedOrion.maxHp;
      this.mergedOrion.mp = this.mergedOrion.maxMp;
      this.mergedOrion.sp = this.mergedOrion.maxSp;
    }
    if (this.mergedHawke) {
      this.mergedHawke.hp = this.mergedHawke.maxHp;
      this.mergedHawke.mp = this.mergedHawke.maxMp;
      this.mergedHawke.sp = this.mergedHawke.maxSp;
    }
    for (const id of ['pemberton', 'orion', 'hawke'] as const) {
      this.rivalBrothers[id].hp = this.rivalBrothers[id].maxHp;
      this.rivalBrothers[id].mp = this.rivalBrothers[id].maxMp;
    }
    if (resolveGain > 0) {
      this.addResolve('brent', resolveGain);
      this.addResolve('path', resolveGain);
      if (this.quest.sullivanJoined) {
        this.addResolve('sullivan', resolveGain);
      }
    }
    for (const m of this.getMountedMembers()) {
      this.addMountBond(m, 3);
    }
    this.campfireRests += 1;
    this.emitHudUpdate();
    void this.saveNow();
  }

  public applyPermanentStatBoost(boost: {
    atk?: number;
    def?: number;
    maxHp?: number;
    maxMp?: number;
  }): void {
    if (boost.atk) {
      this.stats.atk += boost.atk;
      this.companion.atk += boost.atk;
      this.sullivan.atk += boost.atk;
    }
    if (boost.def) {
      this.stats.def += boost.def;
      this.companion.def += boost.def;
      this.sullivan.def += boost.def;
    }
    if (boost.maxHp) {
      this.stats.maxHp += boost.maxHp;
      this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + boost.maxHp);
      this.companion.maxHp += boost.maxHp;
      this.companion.hp = Math.min(this.companion.maxHp, this.companion.hp + boost.maxHp);
      this.sullivan.maxHp += boost.maxHp;
      this.sullivan.hp = Math.min(this.sullivan.maxHp, this.sullivan.hp + boost.maxHp);
    }
    if (boost.maxMp) {
      this.stats.maxMp += boost.maxMp;
      this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + boost.maxMp);
      this.companion.maxMp += boost.maxMp;
      this.companion.mp = Math.min(this.companion.maxMp, this.companion.mp + boost.maxMp);
      this.sullivan.maxMp += boost.maxMp;
      this.sullivan.mp = Math.min(this.sullivan.maxMp, this.sullivan.mp + boost.maxMp);
    }
    this.emitHudUpdate();
    void this.saveNow();
  }

  public buyEquipment(itemId: string, cost: number): boolean {
    if (this.stats.coin < cost) return false;
    if (this.ownedEquipment.has(itemId)) return false;
    const def = this.getEquipmentDef(itemId);
    if (!def) return false;
    this.stats.coin -= cost;
    this.ownedEquipment.add(itemId);
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public buyStatElixir(
    cost: number,
    boost: { atk?: number; def?: number; maxHp?: number; maxMp?: number }
  ): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.applyPermanentStatBoost(boost);
    return true;
  }

  public buyDraught(cost = 18): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.stats.potions += 1;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public buyRevivalTonic(cost = 32): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.stats.revivalTonics = (this.stats.revivalTonics ?? 0) + 1;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public grantSilverRibbon(count = 1): void {
    this.silverRibbons = Math.max(0, this.silverRibbons + count);
    this.emitHudUpdate();
    void this.saveNow();
  }

  public buySilverRibbon(cost = 15): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.silverRibbons += 1;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public offerSilverRibbonToWynthorn(): ActiveMealBuff | null {
    if (this.silverRibbons <= 0) return null;
    this.silverRibbons -= 1;
    this.activeMealBuff = {
      recipeId: 'wynthorn_silver_ribbon',
      name: "Wyndham's Silver-Wing Blessing",
      battlesLeft: 4,
      atkBonusPct: 18,
      defBonusPct: 15,
      critBonusPct: 12,
      mpRegenBonus: 3,
      startBattleHeal: 12,
    };
    this.emitHudUpdate();
    void this.saveNow();
    return this.activeMealBuff;
  }

  public buyIngredient(ingredient: IngredientId, cost: number, amount = 1): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.ingredients[ingredient] = (this.ingredients[ingredient] ?? 0) + amount;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public buyCampBundle(cost = 20): boolean {
    if (this.stats.coin < cost) return false;
    this.stats.coin -= cost;
    this.ingredients.moonleaf += 1;
    this.ingredients.mushroom += 1;
    this.ingredients.briarberry += 1;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public sellIngredient(ingredient: IngredientId, price: number): boolean {
    if ((this.ingredients[ingredient] ?? 0) <= 0) return false;
    this.ingredients[ingredient] -= 1;
    this.stats.coin += price;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public sellDraught(price = 9): boolean {
    if (this.stats.potions <= 0) return false;
    this.stats.potions -= 1;
    this.stats.coin += price;
    this.emitHudUpdate();
    void this.saveNow();
    return true;
  }

  public recoverAfterDefeat(): void {
    this.stats.hp = Math.round(this.stats.maxHp * 0.75);
    this.stats.mp = this.stats.maxMp;
    this.stats.sp = this.stats.maxSp;
    this.companion.hp = Math.round(this.companion.maxHp * 0.75);
    this.companion.mp = this.companion.maxMp;
    this.companion.sp = this.companion.maxSp;
    this.sullivan.hp = Math.round(this.sullivan.maxHp * 0.75);
    this.sullivan.mp = this.sullivan.maxMp;
    this.sullivan.sp = this.sullivan.maxSp;
    this.playerPos = { ...START_POS };
    this.activeWardTurns = 0;
    this.activeCalmTurns = 0;
    this.activeEchoVeilTurns = 0;
    this.activeEnemyDrainedTurns = 0;
    this.emitHudUpdate();
    void this.saveNow();
  }

  public emitHudUpdate(): void {
    gameEvents.emit('hud:update', {
      stats: { ...this.stats },
      companion: { ...this.companion },
      sullivan: { ...this.sullivan },
      quest: { ...this.quest },
    });
  }
}

export const gameStore = new GameStateStore();
