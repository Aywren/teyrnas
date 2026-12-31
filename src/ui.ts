import { audioManager } from './audio';
import { openRedesignedBountyBoard, type BountyBoardOpenPayload } from './bountyBoardModal';
import { isConceptArtGalleryOpen, openConceptArtGallery } from './conceptArtGallery';
import { openDebugStoryJump } from './debugStoryJump';
import { openMiniGameGallery } from './miniGameGallery';
import { getEquippedFishingRod } from './fishingMiniGame';
import { getSanctuaryMapData } from './scenes/MemorySanctuaryScene';
import {
  getPaintedRealmMapData,
  getPrototypeRealmEnemyProgress,
  type PaintedRealmMapData,
} from './scenes/PrototypeRealmScene';
import {
  ADVANCED_JOBS,
  ALCHEMY_POTION_RECIPES,
  ARCHIVE_ENTRIES,
  ARENA_CHALLENGES,
  BATTLE_GADGETS,
  BRANCH_ROADS,
  BRIARHOLLOW_BOUNTIES,
  BRIARHOLLOW_CENTER,
  CHARACTER_PROFILES,
  CLOCKWORK_TRINKET_RECIPES,
  CURIO_SHOP_ITEMS,
  DUNGEONS,
  EQUIPMENT_ITEMS,
  FAST_TRAVEL_LOCATIONS,
  GRAVEYARD_BOUNDS,
  HAUNTED_MANOR_CENTER,
  HIGHLAND_CAMP_TENT_POS,
  HUNTER_WARD_ARTS,
  LLEW_PARTY_SKILL_UNLOCKS,
  OAKBREAKER_UPGRADES,
  SILVER_LUNGE_UPGRADES,
  LOST_BOOKS,
  MERCY_MISSION_CARRIAGE_POS,
  MINI_CRYPT_SPELLBOOKS,
  MONSTER_INGREDIENTS,
  NPC_LOCATIONS,
  OVERWORLD_DISCOVERIES,
  OVERWORLD_FISHING_PONDS,
  OVERWORLD_RELICS,
  OVERWORLD_RIVERS,
  OVERWORLD_SPRING_POND,
  PAINTED_REALM_LORE_ENTRIES,
  PATH_CORE_SKILL_UNLOCKS,
  PATH_HOLY_SPELLS,
  RESOLVE_SURGE_INFO,
  RESTORATIVE_POTIONS,
  ROADSIDE_CAMPFIRES,
  ROAD_WAYPOINTS,
  getRestorativePotionDef,
  SALVAGE_MATERIALS,
  SOUTH_CROSSROADS_COBBLE_ROAD,
  SOUTH_WORLD_HEIGHT,
  SOUTH_WORLD_MAX_X,
  SOUTH_WORLD_MIN_X,
  SOUTH_WORLD_SPAN_X,
  COAST_WORLD_HEIGHT,
  COAST_WORLD_MAX_X,
  COAST_WORLD_MIN_X,
  COAST_WORLD_SPAN_X,
  getSouthernCoastBoundsAtY,
  getSouthernCoastShorelineY,
  SOUTHERN_COAST_ROAD_PTS,
  SOUTHERN_COAST_STRONGHOLD_ROAD_PTS,
  SOUTHERN_COAST_HARBOR_ROAD_PTS,
  getSouthernCoastRoadX,
  SOUTHERN_COAST_FAST_TRAVEL_SPOTS,
  SOUTHERN_COAST_QUEST_COORDS,
  SOUTHERN_ROAD_QUEST_COORDS,
  STANDING_STONES_CENTER,
  TAROT_CARDS,
  TAROT_READING_COST,
  WEAPON_IMBUEMENTS,
  WEAPON_MODS,
  WORLD_HEIGHT,
  WORLD_MIN_Y,
  WORLD_SPAN_Y,
  WORLD_WIDTH,
  getSouthernBoundsAtY,
  getWorldBoundsAtX,
} from './data';
import { gameEvents } from './platform';
import {
  DUNGEON_MAP_FOG_COLS,
  DUNGEON_MAP_FOG_ROWS,
  GameStateStore,
  MAP_FOG_COLS,
  MAP_FOG_ROWS,
  PARTY_FEED_FEE,
  PARTY_GROOM_FEE,
  STABLE_STALL_COUNT,
  formatPlayTime,
  gameStore,
  getMountBondInfo,
  getStoryQuestTitle,
} from './state';
import type {
  AlchemyMasteryRankDefinition,
  BattleCommand,
  BattleSnapshot,
  BattleTurn,
  CompanionStats,
  DialoguePayload,
  DungeonFloorMapData,
  EquipmentItemDefinition,
  PortraitId,
  GameScreen,
  HorseBondInfo,
  PartyMemberId,
  PlayerStats,
  QuestJournalEntry,
  QuestProgress,
  SullivanStats,
  TarotCardDefinition,
} from './types';
import { getHorseCoatVisuals } from './wildHorses';
import {
  detectSpeakerBeat,
  detectSpeakerFromHeading,
  splitDialogueIntoBeats,
  type SinglePortraitKey,
} from './dialogueSplitter';

function escapeRegexLiteral(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const LEGENDARY_LOOT_NAMES: Set<string> = new Set(
  EQUIPMENT_ITEMS.filter((i) => i.isLegendary).map((i) => i.name)
);

const SPECIAL_LOOT_NAMES: string[] = Array.from(
  new Set<string>([
    ...EQUIPMENT_ITEMS.map((i) => i.name),
    ...OVERWORLD_RELICS.map((r) => r.name),
    ...MINI_CRYPT_SPELLBOOKS.map((b) => b.title),
    ...LOST_BOOKS.map((b) => b.title),
    ...PATH_HOLY_SPELLS.map((s) => s.name),
    ...HUNTER_WARD_ARTS.map((w) => w.name),
    'Moonlit Silver Trout',
    'Golden Moorland Carp',
    'Sunken Brass Locket',
    'Guild Signet Ring',
    'Ancient Amber Brooch',
    'Rusty Campfire Ladle',
  ])
)
  .filter((name) => name.length >= 4)
  .sort((a, b) => b.length - a.length);

const SPECIAL_LOOT_REGEX =
  SPECIAL_LOOT_NAMES.length > 0
    ? new RegExp(`(${SPECIAL_LOOT_NAMES.map(escapeRegexLiteral).join('|')})`, 'g')
    : null;

function appendLootHighlightedNodes(parent: HTMLElement, segment: string): void {
  if (!segment) return;
  const UPGRADE_TOKEN = '[▲ UPGRADE]';
  if (segment.includes(UPGRADE_TOKEN)) {
    const parts = segment.split(UPGRADE_TOKEN);
    parts.forEach((part, idx) => {
      if (part) appendLootHighlightedNodes(parent, part);
      if (idx < parts.length - 1) {
        const badge = document.createElement('span');
        badge.textContent = '▲ UPGRADE';
        badge.style.display = 'inline-block';
        badge.style.background = 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)';
        badge.style.color = '#ffffff';
        badge.style.fontWeight = '800';
        badge.style.fontSize = '12px';
        badge.style.letterSpacing = '0.04em';
        badge.style.padding = '1px 8px';
        badge.style.borderRadius = '5px';
        badge.style.border = '1px solid #14532d';
        badge.style.boxShadow = '0 0 8px rgba(34, 197, 94, 0.45)';
        badge.style.verticalAlign = 'middle';
        parent.appendChild(badge);
      }
    });
    return;
  }
  if (!SPECIAL_LOOT_REGEX) {
    parent.appendChild(document.createTextNode(segment));
    return;
  }
  SPECIAL_LOOT_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SPECIAL_LOOT_REGEX.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(segment.slice(lastIndex, match.index)));
    }
    const span = document.createElement('span');
    const isLegendary = LEGENDARY_LOOT_NAMES.has(match[0]);
    span.className = isLegendary ? 'loot-highlight is-legendary' : 'loot-highlight';
    span.textContent = match[0];
    parent.appendChild(span);
    if (isLegendary) {
      const tag = document.createElement('span');
      tag.className = 'status-legendary-tag';
      tag.textContent = '✦ Legendary';
      parent.appendChild(tag);
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < segment.length) {
    parent.appendChild(document.createTextNode(segment.slice(lastIndex)));
  }
}

function renderHighlightedText(container: HTMLElement, text: string): void {
  container.textContent = '';
  if (!text) return;

  // Render **bold** and *italic* emphasis so no raw markdown asterisks ever appear in dialogue
  const mdRegex = /\*\*([^*\n]+?)\*\*|\*([^*\n]+?)\*/g;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = mdRegex.exec(text)) !== null) {
    if (m.index > lastIdx) {
      appendLootHighlightedNodes(container, text.slice(lastIdx, m.index));
    }
    if (m[1] !== undefined) {
      const strong = document.createElement('strong');
      appendLootHighlightedNodes(strong, m[1]);
      container.appendChild(strong);
    } else if (m[2] !== undefined) {
      const em = document.createElement('em');
      appendLootHighlightedNodes(em, m[2]);
      container.appendChild(em);
    }
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < text.length) {
    appendLootHighlightedNodes(container, text.slice(lastIdx));
  }
}

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing UI element #${id}`);
  return el;
}

const PORTRAIT_META: Record<SinglePortraitKey, { src: string; alt: string; frameClass: string }> = {
  brent: { src: 'assets/sprites/portrait_brent.png', alt: 'Brent Branwen', frameClass: 'brent-frame' },
  brent_feathered: { src: 'assets/sprites/portrait_brent_feathered.png', alt: 'Brent Branwen • Crest-Warden', frameClass: 'brent-frame' },
  path: { src: 'assets/sprites/portrait_path.png', alt: 'Path Dunning', frameClass: 'path-frame' },
  sullivan: { src: 'assets/sprites/portrait_sullivan.png', alt: 'Sullivan', frameClass: 'sullivan-frame' },
  sullivan_starlight: { src: 'assets/sprites/portrait_starlight_sullivan.png', alt: 'Sullivan • Astral Remnant', frameClass: 'sullivan-frame' },
  transformed_gray: { src: 'assets/sprites/portrait_transformed_gray.png', alt: 'Graham Greaves • Ascendant', frameClass: 'enemy-frame' },
  transformed_gray_no_glow: { src: 'assets/sprites/portrait_transformed_gray_no_glow.png', alt: 'Graham Greaves', frameClass: 'enemy-frame' },
  older_gray: { src: 'assets/sprites/portrait_older_gray.png', alt: 'Graham Greaves', frameClass: 'enemy-frame' },
  morwen: { src: 'assets/sprites/portrait_morwen.png', alt: 'Morwen', frameClass: 'morwen-frame' },
  morwen_half_ghost: { src: 'assets/sprites/portrait_morwen_half_ghost.png', alt: 'Morwen', frameClass: 'morwen-frame' },
  morwen_living: { src: 'assets/sprites/portrait_morwen_living.png', alt: 'Morwen', frameClass: 'morwen-frame' },
  toby_living: { src: 'assets/sprites/portrait_toby_living.png', alt: 'Toby Stellmere', frameClass: 'sullivan-frame' },
  julian_living: { src: 'assets/sprites/portrait_julian_living.png', alt: 'Julian Stellmere', frameClass: 'sullivan-frame' },
  clara_living: { src: 'assets/sprites/portrait_clara_living.png', alt: 'Clara Stellmere', frameClass: 'sullivan-frame' },
  evelyn_living: { src: 'assets/sprites/portrait_evelyn_living.png', alt: 'Evelyn Stellmere', frameClass: 'sullivan-frame' },
  pemberton: { src: 'assets/sprites/portrait_pemberton.png', alt: 'Pemberton Llew', frameClass: 'llew-frame' },
  pemberton_casual: { src: 'assets/sprites/portrait_pemberton_casual.png', alt: 'Pemberton Llew', frameClass: 'llew-frame' },
  pemberton_crimson: { src: 'assets/sprites/portrait_pemberton_crimson.png', alt: 'Pemberton Llew (Crimson)', frameClass: 'llew-frame' },
  hearthguard_pemberton: { src: 'assets/sprites/portrait_hearthguard_pemberton.png', alt: 'Pemberton Llew • Hearthguard', frameClass: 'llew-frame' },
  orion: { src: 'assets/sprites/portrait_orion.png', alt: 'Orion Llew', frameClass: 'llew-frame' },
  orion_casual: { src: 'assets/sprites/portrait_orion_casual.png', alt: 'Orion Llew', frameClass: 'llew-frame' },
  hearthguard_orion: { src: 'assets/sprites/portrait_hearthguard_orion.png', alt: 'Orion Llew • Hearthguard', frameClass: 'llew-frame' },
  hawke: { src: 'assets/sprites/portrait_hawke.png', alt: 'Hawke Llew', frameClass: 'llew-frame' },
  hearthguard_hawke: { src: 'assets/sprites/portrait_hearthguard_hawke.png', alt: 'Hawke Llew • Hearthguard', frameClass: 'llew-frame' },
  nick: { src: 'assets/sprites/portrait_nick.png', alt: 'Nick the Merchant', frameClass: 'path-frame' },
  nick_revealed: { src: 'assets/sprites/portrait_nick_revealed.png', alt: 'Nick • Fortune Keeper', frameClass: 'brent-frame' },
  nick_revealed_normal_eyes: { src: 'assets/sprites/portrait_nick_revealed_normal_eyes.png', alt: 'Nick • Fortune Keeper', frameClass: 'brent-frame' },
  eclipsed_ser_hadrin: { src: 'assets/sprites/portrait_eclipsed_ser_hadrin.png', alt: 'Eclipsed Ser Hadrian', frameClass: 'enemy-frame' },
  eclipsed_sister_linnet: { src: 'assets/sprites/portrait_eclipsed_sister_linnet.png', alt: 'Eclipsed Sister Linnet', frameClass: 'enemy-frame' },
  eclipsed_gray: { src: 'assets/sprites/portrait_eclipsed_gray.png', alt: 'Eclipsed Graham Greaves', frameClass: 'enemy-frame' },
  eclipsed_nick: { src: 'assets/sprites/portrait_eclipsed_nick.png', alt: 'Eclipsed Niklas Fenn', frameClass: 'enemy-frame' },
  eclipsed_brent: { src: 'assets/sprites/portrait_eclipsed_brent.png', alt: 'Eclipsed Brent Branwen', frameClass: 'enemy-frame' },
  eclipsed_path: { src: 'assets/sprites/portrait_eclipsed_path.png', alt: 'Eclipsed Path Dunning', frameClass: 'enemy-frame' },
  eclipsed_pemberton: { src: 'assets/sprites/portrait_eclipsed_pemberton.png', alt: 'Eclipsed Pemberton Llew', frameClass: 'enemy-frame' },
  eclipsed_orion: { src: 'assets/sprites/portrait_eclipsed_orion.png', alt: 'Eclipsed Orion Llew', frameClass: 'enemy-frame' },
  eclipsed_hawke: { src: 'assets/sprites/portrait_eclipsed_hawke.png', alt: 'Eclipsed Hawke Llew', frameClass: 'enemy-frame' },
  eclipsed_sullivan: { src: 'assets/sprites/eclipsed_sullivan_portrait.png', alt: 'Eclipsed Sullivan Stellmere', frameClass: 'enemy-frame' },
  warden: { src: 'assets/sprites/portrait_warden.png', alt: 'Warden Mael', frameClass: 'path-frame' },
  shepherd: { src: 'assets/sprites/portrait_shepherd.png', alt: 'Shepherd Callum', frameClass: 'path-frame' },
  rider: { src: 'assets/sprites/portrait_rider.png', alt: 'Passing Road Rider', frameClass: 'path-frame' },
  herbalist: { src: 'assets/sprites/portrait_herbalist.png', alt: 'Wandering Herb Gatherer', frameClass: 'path-frame' },
  traveler: { src: 'assets/sprites/portrait_traveler.png', alt: 'Startled Road Peddler', frameClass: 'path-frame' },
  farmer: { src: 'assets/sprites/portrait_farmer.png', alt: 'Briarhollow Farmer', frameClass: 'brent-frame' },
  bramble_dog: { src: 'assets/sprites/portrait_bramble_dog.png', alt: 'Bramble the Collie', frameClass: 'path-frame' },
  barley_horse: { src: 'assets/sprites/portrait_barley_horse.png', alt: 'Barley the Cart Horse', frameClass: 'path-frame' },
  pack_mule: { src: 'assets/sprites/portrait_pack_mule.png', alt: 'Thistle the Pack Mule', frameClass: 'path-frame' },
  mouser_cat: { src: 'assets/sprites/portrait_mouser_cat.png', alt: 'Mouser the Inn Cat', frameClass: 'brent-frame' },
  rowan: { src: 'assets/sprites/portrait_rowan.png', alt: 'Stablehand Rowan', frameClass: 'path-frame' },
  library_bird: { src: 'assets/sprites/portrait_library_bird.png', alt: 'Quill the Songbird', frameClass: 'path-frame' },
  bram: { src: 'assets/sprites/portrait_bram.png', alt: 'Innkeeper Bram', frameClass: 'brent-frame' },
  maren: { src: 'assets/sprites/portrait_maren.png', alt: 'Archivist Maren', frameClass: 'path-frame' },
  gareth: { src: 'assets/sprites/portrait_gareth.png', alt: 'Instructor Gareth', frameClass: 'brent-frame' },
  milo: { src: 'assets/sprites/portrait_milo.png', alt: 'Milo', frameClass: 'path-frame' },
  clara: { src: 'assets/sprites/portrait_clara.png', alt: 'Clara', frameClass: 'path-frame' },
  martha: { src: 'assets/sprites/portrait_martha.png', alt: 'Martha', frameClass: 'path-frame' },
  fern: { src: 'assets/sprites/portrait_herbalist.png', alt: 'Herbalist Fern', frameClass: 'path-frame' },
  halvard: { src: 'assets/sprites/portrait_halvard.png', alt: 'Elder Halvard', frameClass: 'brent-frame' },
  fenwick: { src: 'assets/sprites/portrait_fenwick.png', alt: 'Gate Warden Fenwick', frameClass: 'brent-frame' },
  justin: { src: 'assets/sprites/portrait_justin.png', alt: 'Minstrel Justin', frameClass: 'path-frame' },
  vespera: { src: 'assets/sprites/portrait_vespera.png', alt: 'Madame Vespera', frameClass: 'morwen-frame' },
  sable: { src: 'assets/sprites/portrait_sable.png', alt: 'Sable the Curio-Peddler', frameClass: 'morwen-frame' },
  ghost_clara: { src: 'assets/sprites/portrait_ghost_clara.png', alt: 'Clara', frameClass: 'sullivan-frame' },
  ghost_julian: { src: 'assets/sprites/portrait_ghost_julian.png', alt: 'Julian', frameClass: 'sullivan-frame' },
  ghost_evelyn: { src: 'assets/sprites/portrait_ghost_evelyn.png', alt: 'Evelyn', frameClass: 'sullivan-frame' },
  harbor_sailor: { src: 'assets/sprites/portrait_harbor_sailor.jpg', alt: 'Saltport Dockhand', frameClass: 'path-frame' },
  harbor_woman: { src: 'assets/sprites/portrait_harbor_woman.jpg', alt: 'Saltport Townswoman', frameClass: 'path-frame' },
  harbor_pirate_captain: { src: 'assets/sprites/portrait_harbor_pirate_captain.jpg', alt: 'Quartermaster Brinebeard', frameClass: 'brent-frame' },
  harbor_pirate_mate: { src: 'assets/sprites/portrait_harbor_pirate_mate.jpg', alt: 'Red-Mae the Deck-Mate', frameClass: 'brent-frame' },
  harbor_carys: { src: 'assets/sprites/portrait_carys.jpg', alt: 'Carys the Net-Mender', frameClass: 'path-frame' },
  harbor_old_sailor: { src: 'assets/sprites/portrait_old_sailor.jpg', alt: 'Old Sailor', frameClass: 'path-frame' },
  trainer_callum: { src: 'assets/sprites/portrait_trainer_callum.jpg', alt: 'Bosun-Instructor Callum', frameClass: 'brent-frame' },
  gray: { src: 'assets/sprites/portrait_edmund_ashworth.png', alt: 'Gray', frameClass: 'sullivan-frame' },
  harbor_master: { src: 'assets/sprites/portrait_harbor_master.jpg', alt: 'Harbor Master Owen', frameClass: 'brent-frame' },
  ghost_toby: { src: 'assets/sprites/portrait_ghost_toby.png', alt: 'Toby', frameClass: 'sullivan-frame' },
  mansion_butler: { src: 'assets/sprites/portrait_mansion_butler.png', alt: 'House Steward', frameClass: '' },
  estate_lapdog: { src: 'assets/sprites/portrait_estate_lapdog.png', alt: 'Duchess the Lapdog', frameClass: 'llew-frame' },
  lady_llew: { src: 'assets/sprites/portrait_lady_llew.png', alt: 'Lady Elenora Llew', frameClass: 'llew-frame' },
  edmund_ashworth: { src: 'assets/sprites/portrait_edmund_ashworth.png', alt: 'Graham Greaves', frameClass: 'sullivan-frame' },
  branwen_father: { src: 'assets/sprites/portrait_branwen_father.png', alt: 'Aldric Branwen', frameClass: 'brent-frame' },
  branwen_mother: { src: 'assets/sprites/portrait_branwen_mother.png', alt: 'Hazel Branwen', frameClass: 'brent-frame' },
  finch_branwen: { src: 'assets/sprites/portrait_finch_branwen.png', alt: 'Finch Branwen', frameClass: 'brent-frame' },
  courier_callum: { src: 'assets/sprites/portrait_courier_callum.png', alt: 'Davin', frameClass: 'llew-frame' },
  pirate_garrick: { src: 'assets/sprites/portrait_pirate_garrick.png', alt: 'Captain Brinehook Garrick', frameClass: 'enemy-frame' },
  pirate_ned: { src: 'assets/sprites/portrait_pirate_ned.png', alt: 'Barnacle Ned', frameClass: 'enemy-frame' },
  pirate_mags: { src: 'assets/sprites/portrait_pirate_mags.png', alt: 'Riptide Mags', frameClass: 'enemy-frame' },
  ser_hadrian: { src: 'assets/portraits/portrait_ser_hadrian.jpg', alt: 'Ser Hadrian of the First Vigil', frameClass: 'llew-frame' },
  sister_linnet: { src: 'assets/portraits/portrait_sister_linnet.jpg', alt: 'Sister Linnet of the First Vigil', frameClass: 'sullivan-frame' },
  younger_gray: { src: 'assets/portraits/portrait_younger_gray.jpg', alt: 'Graham Greaves', frameClass: 'sullivan-frame' },
  younger_nick: { src: 'assets/portraits/portrait_younger_nick.jpg', alt: 'Niklas Fenn', frameClass: 'brent-frame' },
  nanny_beatrice: { src: 'assets/sprites/portrait_nanny_beatrice.png', alt: 'Nanny Beatrice', frameClass: 'llew-frame' },
  vivienne_locke: { src: 'assets/sprites/portrait_vivienne_locke.png', alt: 'Lady Vivienne Vane', frameClass: 'llew-frame' },
  hunter_torin: { src: 'assets/portraits/portrait_hunter_rowan.jpg', alt: 'Hunter Torin Vale', frameClass: 'brent-frame' },
  hunter_tamsin: { src: 'assets/portraits/portrait_hunter_tamsin.jpg', alt: 'Hunter Maeve Holt', frameClass: 'path-frame' },
  hunter_garret: { src: 'assets/portraits/portrait_hunter_bram.jpg', alt: 'Quartermaster Garret Calder', frameClass: 'brent-frame' },
  marshal_dunstan: { src: 'assets/portraits/portrait_marshal_dunstan.jpg', alt: 'Marshal Dunstan', frameClass: 'brent-frame' },
  south_scout: { src: 'assets/portraits/portrait_south_scout.jpg', alt: 'Southern Road Scout', frameClass: 'path-frame' },
};

export class UIController {
  private titleOverlay = $('title-overlay');
  private exteriorLoadingOverlay = document.getElementById('exterior-loading-overlay') as HTMLElement | null;
  private exteriorLoadingActive = false;
  private exteriorLoadingHideTimer: number | null = null;
  private btnStart = $('btn-start') as HTMLButtonElement;
  private btnContinue = $('btn-continue') as HTMLButtonElement;
  private btnSaveSlots = $('btn-save-slots') as HTMLButtonElement;
  private btnMenuSaveSlots = $('btn-menu-save-slots') as HTMLButtonElement;
  private saveSlotsModal = $('save-slots-modal');
  private saveSlotsTitle = $('save-slots-title');
  private saveSlotsNote = $('save-slots-note');
  private saveSlotsList = $('save-slots-list');
  private btnCloseSaveSlots = $('btn-close-save-slots') as HTMLButtonElement;
  private saveSlotsOpen = false;
  private saveSlotsMode: 'title' | 'ingame' = 'title';

  private overworldHud = $('overworld-hud');
  private hudBrentRow = $('hud-brent-row');
  private hudPathRow = $('hud-path-row');
  private hudSullivanRow = $('hud-sullivan-row');
  private hudLevel = $('hud-level');
  private hudHpBar = $('hud-hp-bar');
  private hudHpVal = $('hud-hp-val');
  private hudMpBar = $('hud-mp-bar');
  private hudMpVal = $('hud-mp-val');
  private hudXpBar = $('hud-xp-bar');
  private hudXpVal = $('hud-xp-val');
  private hudPathLevel = $('hud-path-level');
  private hudPathHpBar = $('hud-path-hp-bar');
  private hudPathHpVal = $('hud-path-hp-val');
  private hudPathMpBar = $('hud-path-mp-bar');
  private hudPathMpVal = $('hud-path-mp-val');
  private hudPathXpBar = $('hud-path-xp-bar');
  private hudPathXpVal = $('hud-path-xp-val');
  private hudSullivanStrip = $('hud-sullivan-strip');
  private hudSullivanLevel = $('hud-sullivan-level');
  private hudSullivanHpBar = $('hud-sullivan-hp-bar');
  private hudSullivanHpVal = $('hud-sullivan-hp-val');
  private hudSullivanMpBar = $('hud-sullivan-mp-bar');
  private hudSullivanMpVal = $('hud-sullivan-mp-val');
  private hudSullivanXpRow = document.getElementById('hud-sullivan-xp-row');
  private hudSullivanXpBar = document.getElementById('hud-sullivan-xp-bar');
  private hudSullivanXpVal = document.getElementById('hud-sullivan-xp-val');
  private hudCoin = $('hud-coin');
  private hudPotions = $('hud-potions');
  private hudTarotPill = document.getElementById('hud-tarot-pill');
  private hudTarotName = document.getElementById('hud-tarot-name');
  private hudTarotMeta = document.getElementById('hud-tarot-meta');
  private hudQuestTitle = $('hud-quest-title');
  private hudQuestObjs = $('hud-quest-objs');
  private hudStoryBadge = document.getElementById('hud-story-badge');
  private hudMasteryQuest = document.getElementById('hud-mastery-quest');
  private hudMasteryTitle = document.getElementById('hud-mastery-title');
  private hudMasteryObjs = document.getElementById('hud-mastery-objs');
  private hudHiddenWaySideQuest = document.getElementById('hud-hidden-way-side-quest');
  private hudHiddenWaySideTitle = document.getElementById('hud-hidden-way-side-title');
  private hudHiddenWaySideObjs = document.getElementById('hud-hidden-way-side-objs');
  private hudPrompt = $('hud-prompt');
  private hudBanterRibbon = document.getElementById('hud-banter-ribbon');
  private hudBanterSpeaker = document.getElementById('hud-banter-speaker');
  private hudBanterBody = document.getElementById('hud-banter-body');
  private walkingBanterTimer: number | null = null;
  private horseBondToast = document.getElementById('horse-bond-toast');
  private horseBondToastTimer: number | null = null;
  private hudCrimsonDusk = $('hud-crimson-dusk');
  private hudCrimsonDuskTimer = $('hud-crimson-dusk-timer');
  private btnMenu = $('btn-menu') as HTMLButtonElement;
  private btnMap = document.getElementById('btn-map') as HTMLButtonElement | null;
  private btnWhistle = document.getElementById('btn-whistle') as HTMLButtonElement | null;
  private worldMapModal = document.getElementById('world-map-modal');
  private worldMapViewport = document.getElementById('world-map-viewport');
  private worldMapCanvas = document.getElementById('world-map-canvas') as HTMLCanvasElement | null;
  private worldMapExplored = document.getElementById('world-map-explored');
  private worldMapOpen = false;
  private mapZoom = 1.05;
  private mapCenterX = 1200;
  private mapCenterY = 3500;
  private mapDragging = false;
  private mapDragStartX = 0;
  private mapDragStartY = 0;
  private mapDragOriginX = 0;
  private mapDragOriginY = 0;
  private mapDragMovedDist = 0;
  private worldMapClickablePins: Array<{
    sx: number;
    sy: number;
    radius: number;
    x: number;
    y: number;
    name: string;
    fastTravelId?: string;
  }> = [];
  private hoveredMapPinName: string | null = null;
  private btnMute = $('btn-mute') as HTMLButtonElement;

  private partyMenuModal = $('party-menu-modal');
  private btnClosePartyMenu = $('btn-close-party-menu') as HTMLButtonElement;
  private btnMenuQuestLog = $('btn-menu-quest-log') as HTMLButtonElement;
  private menuCharTabs = $('menu-char-tabs');
  private statusPageContent = $('status-page-content');
  private menuPartyFooter = $('menu-party-footer');

  private questLogModal = $('quest-log-modal');
  private btnCloseQuestLog = $('btn-close-quest-log') as HTMLButtonElement;
  private btnToggleQuestCompass = document.getElementById('btn-toggle-quest-compass') as HTMLButtonElement | null;
  private qlTabQuests = $('ql-tab-quests') as HTMLButtonElement;
  private qlTabArchive = $('ql-tab-archive') as HTMLButtonElement;
  private qlTabTravel = $('ql-tab-travel') as HTMLButtonElement;
  private qlQuestsView = $('ql-quests-view');
  private qlArchiveView = $('ql-archive-view');
  private qlTravelView = $('ql-travel-view');
  private qlTravelHeader = $('ql-travel-header');
  private qlTravelList = $('ql-travel-list');
  private qlPlagueHeader = $('ql-plague-header');
  private qlArchivePlague = $('ql-archive-plague');
  private qlPatronHeader = $('ql-patron-header');
  private qlArchivePatron = $('ql-archive-patron');
  private qlBounties = $('ql-bounties');
  private qlMilestones = $('ql-milestones');
  private qlPartyFooter = $('ql-party-footer');

  private dialogueModal = $('dialogue-modal');
  private dialogueBox = this.dialogueModal.querySelector('.dialogue-box') as HTMLElement;
  private dialogueSceneArt = $('dialogue-scene-art');
  private dialogueSceneArtImg = $('dialogue-scene-art-img') as HTMLImageElement;
  private dialoguePortraits = $('dialogue-portraits');
  private dialogueSpeaker = $('dialogue-speaker');
  private dialogueSubtitle = document.getElementById('dialogue-subtitle');
  private dialogueBody = $('dialogue-body');
  private dialogueActions = $('dialogue-actions');

  private tarotModal = document.getElementById('tarot-modal');
  private tarotSubtitle = document.getElementById('tarot-subtitle');
  private tarotFeePill = document.getElementById('tarot-fee-pill');
  private tarotCardsGrid = document.getElementById('tarot-cards-grid');
  private tarotResultBanner = document.getElementById('tarot-result-banner');
  private btnCloseTarot = document.getElementById('btn-close-tarot') as HTMLButtonElement | null;
  private tarotModalOpen = false;
  private tarotDrawnCards: TarotCardDefinition[] = [];
  private tarotPicked = false;

  private curioShopModal = document.getElementById('curio-shop-modal');
  private curioPortraitMount = document.getElementById('curio-portrait-mount');
  private curioBalancePill = document.getElementById('curio-balance-pill');
  private curioTabs = document.getElementById('curio-tabs');
  private curioGrid = document.getElementById('curio-grid');
  private curioStatusBanner = document.getElementById('curio-status-banner');
  private btnCloseCurioShop = document.getElementById('btn-close-curio-shop') as HTMLButtonElement | null;
  private curioShopOpen = false;
  private curioShopTab: 'all' | 'cursed_relic' | 'rare_trinket' | 'consumable' | 'sell' | 'buyback' = 'all';
  private curioShopMode: 'dusk' | 'southern_road' | 'garret' | 'nick' | 'salted_anchor' = 'dusk';
  private shopSellQuantities: Record<string, number> = {};
  private shopBuybackList: Array<{
    key: string;
    kind: 'potions' | 'revival' | 'forage' | 'reagent' | 'equipment';
    itemId: string;
    name: string;
    badge: string;
    desc: string;
    unitPrice: number;
    qty: number;
  }> = [];

  private shopCompareModal = document.getElementById('shop-compare-modal');
  private shopCompareStoreBox = document.getElementById('shop-compare-store-box');
  private shopCompareMembers = document.getElementById('shop-compare-members');
  private btnCloseShopCompare = document.getElementById('btn-close-shop-compare') as HTMLButtonElement | null;
  private btnCloseShopCompareTop = document.getElementById('btn-close-shop-compare-top') as HTMLButtonElement | null;
  private shopCompareOpen = false;

  private alchemyModal = document.getElementById('alchemy-modal');
  private alchemyPortraitMount = document.getElementById('alchemy-portrait-mount');
  private alchemyActiveBuffPill = document.getElementById('alchemy-active-buff-pill');
  private alchemyRankBadge = document.getElementById('alchemy-rank-badge');
  private alchemyMasteryTitle = document.getElementById('alchemy-mastery-title');
  private alchemyMasteryXpText = document.getElementById('alchemy-mastery-xp-text');
  private alchemyMasteryBarFill = document.getElementById('alchemy-mastery-bar-fill') as HTMLElement | null;
  private alchemyMasteryActivePerks = document.getElementById('alchemy-mastery-active-perks');
  private alchemyMasteryNextReq = document.getElementById('alchemy-mastery-next-req');
  private alchemyRankupBanner = document.getElementById('alchemy-rankup-banner');
  private alchemyRankupHeading = document.getElementById('alchemy-rankup-heading');
  private alchemyRankupQuote = document.getElementById('alchemy-rankup-quote');
  private alchemyRankupPerk = document.getElementById('alchemy-rankup-perk');
  private btnDismissAlchemyRankup = document.getElementById('btn-dismiss-alchemy-rankup') as HTMLButtonElement | null;
  private alchemyReagentBar = document.getElementById('alchemy-reagent-bar');
  private alchemyTabs = document.getElementById('alchemy-tabs');
  private alchemyWeaponPicker = document.getElementById('alchemy-weapon-picker');
  private alchemyImbueFeeNote = document.getElementById('alchemy-imbue-fee-note');
  private alchemyGrid = document.getElementById('alchemy-grid');
  private alchemyStatusBanner = document.getElementById('alchemy-status-banner');
  private btnCloseAlchemy = document.getElementById('btn-close-alchemy') as HTMLButtonElement | null;
  private alchemyOpen = false;
  private alchemyMode: 'workbench' | 'field_kit' = 'workbench';
  private alchemyTab: 'potions' | 'imbue' = 'potions';
  private alchemySelectedWeaponId: string | null = null;

  private tinkerModal = document.getElementById('tinker-modal');
  private tinkerPortraitMount = document.getElementById('tinker-portrait-mount');
  private tinkerRotationPill = document.getElementById('tinker-rotation-pill');
  private tinkerSalvageBar = document.getElementById('tinker-salvage-bar');
  private tinkerTabs = document.getElementById('tinker-tabs');
  private tinkerWeaponPicker = document.getElementById('tinker-weapon-picker');
  private tinkerGrid = document.getElementById('tinker-grid');
  private tinkerStatusBanner = document.getElementById('tinker-status-banner');
  private btnCloseTinker = document.getElementById('btn-close-tinker') as HTMLButtonElement | null;
  private btnRotateTinker = document.getElementById('btn-rotate-tinker') as HTMLButtonElement | null;
  private tinkerOpen = false;
  private tinkerTab: 'trinkets' | 'gadgets' | 'mods' = 'trinkets';
  private tinkerSelectedWeaponId: string | null = null;

  private arenaModal = document.getElementById('arena-modal');
  private arenaPortraitMount = document.getElementById('arena-portrait-mount');
  private arenaProgressPill = document.getElementById('arena-progress-pill');
  private arenaGrid = document.getElementById('arena-grid');
  private arenaStatusBanner = document.getElementById('arena-status-banner');
  private btnCloseArena = document.getElementById('btn-close-arena') as HTMLButtonElement | null;
  private arenaOpen = false;
  private autoEquipFeedback: { member: PartyMemberId; text: string } | null = null;

  private cutsceneModal = $('cutscene-modal');
  private cutsceneArtFrame = $('cutscene-art-frame');
  private cutsceneArtImg = $('cutscene-art-img') as HTMLImageElement;
  private cutsceneChapter = $('cutscene-chapter');
  private cutsceneSpeaker = $('cutscene-speaker');
  private cutsceneText = $('cutscene-text');
  private btnCutsceneBack = $('btn-cutscene-back') as HTMLButtonElement;
  private btnCutsceneSkip = $('btn-cutscene-skip') as HTMLButtonElement;
  private btnCutsceneNext = $('btn-cutscene-next') as HTMLButtonElement;
  private cutsceneOpen = false;
  private cutscenePanels: Array<{ image: string; chapter: string; speaker: string; text: string; portrait?: PortraitId; onShow?: () => void }> = [];
  private cutsceneIndex = 0;
  private cutsceneFinishLabel = 'Begin Patrol';
  private cutsceneOnComplete: (() => void) | null = null;

  private meanwhileModal = $('meanwhile-card-modal');
  private meanwhileHeading = $('meanwhile-heading');
  private meanwhileSubtitle = $('meanwhile-subtitle');
  private meanwhilePortraits = $('meanwhile-portraits');
  private meanwhileBody = $('meanwhile-body');
  private btnMeanwhileContinue = $('btn-meanwhile-continue') as HTMLButtonElement;
  private meanwhileOpen = false;
  private meanwhileOnComplete: (() => void) | null = null;

  private battleHud = $('battle-hud');
  private btnBattleMute = $('btn-battle-mute') as HTMLButtonElement;
  private battleTurnLabel = $('battle-turn-label');
  private battleEnemyName = $('battle-enemy-name');
  private battleEnemyLv = $('battle-enemy-lv');
  private battleEnemySingleHp = $('battle-enemy-single-hp');
  private battleEnemyPackList = $('battle-enemy-pack-list');
  private battleEnemyHpBar = $('battle-enemy-hp-bar');
  private battleEnemyHpVal = $('battle-enemy-hp-val');
  private battleEnemyIntent = $('battle-enemy-intent');
  private battleEnemyDrainedBadge = $('battle-enemy-drained-badge');
  private battleLog = $('battle-log');

  private battlePartyStatus = $('battle-party-status');
  private battleBrentBox = $('battle-brent-box');
  private battleBrentLv = $('battle-brent-lv');
  private battleBrentHpBar = $('battle-brent-hp-bar');
  private battleBrentHpVal = $('battle-brent-hp-val');
  private battleBrentMpBar = $('battle-brent-mp-bar');
  private battleBrentMpVal = $('battle-brent-mp-val');
  private battleBrentSpBar = $('battle-brent-sp-bar');
  private battleBrentSpVal = $('battle-brent-sp-val');
  private battleBrentRsvBar = $('battle-brent-rsv-bar');
  private battleBrentRsvVal = $('battle-brent-rsv-val');

  private battlePathBox = $('battle-path-box');
  private battlePathLv = $('battle-path-lv');
  private battlePathHpBar = $('battle-path-hp-bar');
  private battlePathHpVal = $('battle-path-hp-val');
  private battlePathMpBar = $('battle-path-mp-bar');
  private battlePathMpVal = $('battle-path-mp-val');
  private battlePathSpBar = $('battle-path-sp-bar');
  private battlePathSpVal = $('battle-path-sp-val');
  private battlePathRsvBar = $('battle-path-rsv-bar');
  private battlePathRsvVal = $('battle-path-rsv-val');

  private battleSullivanBox = $('battle-sullivan-box');
  private hudSullivanPortrait = $('hud-sullivan-portrait') as HTMLImageElement;
  private hudSullivanPortraitVeiled = $('hud-sullivan-portrait-veiled') as HTMLImageElement;
  private hudNickPortrait = document.getElementById('hud-nick-portrait') as HTMLImageElement | null;
  private battleSullivanPortrait = $('battle-sullivan-portrait') as HTMLImageElement;
  private battleSullivanPortraitVeiled = $('battle-sullivan-portrait-veiled') as HTMLImageElement;
  private battleSullivanVeiledBadge = $('battle-sullivan-veiled-badge');
  private battleSullivanLv = $('battle-sullivan-lv');
  private battleSullivanHpBar = $('battle-sullivan-hp-bar');
  private battleSullivanHpVal = $('battle-sullivan-hp-val');
  private battleSullivanMpBar = $('battle-sullivan-mp-bar');
  private battleSullivanMpVal = $('battle-sullivan-mp-val');
  private battleSullivanSpBar = $('battle-sullivan-sp-bar');
  private battleSullivanSpVal = $('battle-sullivan-sp-val');
  private battleSullivanRsvBar = $('battle-sullivan-rsv-bar');
  private battleSullivanRsvVal = $('battle-sullivan-rsv-val');

  private battleBuffsPanel = document.getElementById('battle-buffs-panel');
  private battleBuffsList = document.getElementById('battle-buffs-list');
  private battleWindUpWarning = document.getElementById('battle-windup-warning');
  private battleWindUpHeader = document.getElementById('battle-windup-header');
  private battleWindUpTitle = document.getElementById('battle-windup-title');
  private battleWindUpTags = document.getElementById('battle-windup-tags');
  private battleWindUpTip = document.getElementById('battle-windup-tip');
  private battleWispRegenBanner = document.getElementById('battle-wisp-regen-banner');
  private battleWispRegenHeader = document.getElementById('battle-wisp-regen-header');
  private battleWispRegenTitle = document.getElementById('battle-wisp-regen-title');
  private battleWispRegenSub = document.getElementById('battle-wisp-regen-sub');
  private battleBossChatter = document.getElementById('battle-boss-chatter');
  private battleBossChatterImg = document.getElementById('battle-boss-chatter-portrait') as HTMLImageElement | null;
  private battleBossChatterSpeaker = document.getElementById('battle-boss-chatter-speaker');
  private battleBossChatterText = document.getElementById('battle-boss-chatter-text');
  private lastBossChatterSeq = -1;
  private lastWispRegenSeq = -1;
  private lastWindUpSeq = -1;
  private battleWardBadge = $('battle-ward-badge');
  private battleCalmBadge = $('battle-calm-badge');
  private battleEchoBadge = $('battle-echo-badge');
  private btnBattleItems = $('btn-battle-items') as HTMLButtonElement;
  private battleItemsCount = $('battle-items-count');
  private battleItemsPopover = document.getElementById('battle-items-popover');
  private battleItemsOpen = false;
  private btnBattleGadgets = document.getElementById('btn-battle-gadgets') as HTMLButtonElement | null;
  private battleGadgetsCount = document.getElementById('battle-gadgets-count');
  private battleGadgetsPopover = document.getElementById('battle-gadgets-popover');
  private battleGadgetsOpen = false;
  private btnBattleDefend = $('btn-battle-defend') as HTMLButtonElement;
  private btnBattleFlee = $('btn-battle-flee') as HTMLButtonElement;

  private battleCmdTabs = $('battle-cmd-tabs');
  private btnVeiledTransform = document.getElementById('btn-veiled-transform') as HTMLButtonElement | null;
  private veiledTransformLabel = document.getElementById('veiled-transform-label') as HTMLElement | null;
  private btnResolveSurge = $('btn-resolve-surge') as HTMLButtonElement;
  private resolveSurgeLabel = $('resolve-surge-label');
  private lastDisplayResolveHero: PartyMemberId = 'brent';
  private battleCommandsEl = $('battle-commands');

  private resultModal = $('result-modal');
  private resultTitle = $('result-title');
  private resultText = $('result-text');
  private resultRewards = $('result-rewards');
  private btnResultContinue = $('btn-result-continue') as HTMLButtonElement;
  private libraryModal = $('library-modal');
  private librarySubtitle = $('library-subtitle');
  private libraryShelfList = $('library-shelf-list');
  private libraryReaderTitle = $('library-reader-title');
  private libraryReaderMeta = $('library-reader-meta');
  private libraryReaderText = $('library-reader-text');
  private btnLibraryClose = $('btn-library-close') as HTMLButtonElement;

  private currentScreen: GameScreen = 'title';
  private dialogueOpen = false;
  private questLogOpen = false;
  private questLogTab: 'quests' | 'archive' | 'travel' = 'quests';
  private partyMenuOpen = false;
  private pendingReleaseMountMember: PartyMemberId | null = null;
  private selectedPartyMember: PartyMemberId | 'orion' | 'hawke' = 'brent';
  private partyMenuTab: 'character' | 'inventory' = 'character';
  private inventoryFilter: 'consumables' | 'wearable' | 'collectables' = 'consumables';
  private inventoryStatusNote = '';
  private resultOpen = false;
  private pendingVictoryResult: { victory: boolean; title: string; text: string; rewards: string[] } | null = null;
  private activeBattleActor: 'brent' | 'path' | 'sullivan' | 'orion' | 'hawke' | 'pemberton' | null = null;
  private lastBattleActor: 'brent' | 'path' | 'sullivan' | 'orion' | 'hawke' | 'pemberton' | null = null;
  private lastBattleTurn: BattleTurn | null = null;
  private battleCmdTab = 'all';
  private slotCommands: BattleCommand[] = [];
  private selectingMendTarget = false;
  private selectingMoraleTarget = false;
  private selectingEchoShareTarget = false;
  private selectingVigorShareTarget = false;
  private selectingReviveTarget = false;
  private selectingCordialTarget = false;
  private selectedRestorativePotionId: import('./types').RestorativePotionId | null = null;
  private selectedReviveItemId: 'revival_tonic' | 'grand_revival_elixir' = 'revival_tonic';
  private lastBattleSnap: BattleSnapshot | null = null;

  constructor() {
    this.bindDomEvents();
    this.bindGameEvents();
  }

  private emitSlotCommand(index: number): void {
    if (!this.activeBattleActor) return;
    const pemAbsent = gameStore.isPembertonAbsent();
    if (this.selectingCordialTarget && this.lastBattleSnap) {
      const snap = this.lastBattleSnap;
      const targets: Array<PartyMemberId | 'orion' | 'hawke' | 'pemberton' | 'graham' | 'cancel'> = [];
      if (!pemAbsent) targets.push('brent');
      targets.push('path');
      if (snap.mergedStoryBattle) targets.push('orion', 'hawke');
      if (snap.sullivanInBattle) targets.push('sullivan');
      if (snap.finalBattleSixParty) targets.push('pemberton');
      if (snap.starwellBreach?.active) targets.push('graham');
      targets.push('cancel');
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingCordialTarget = false;
        this.selectedRestorativePotionId = null;
        this.renderBattleHud(snap);
        return;
      }
      if (pick === 'graham') {
        const b = snap.starwellBreach;
        if (!b || b.anchorHp >= b.anchorMaxHp) return;
      } else {
        const targetHp =
          pick === 'brent'
            ? snap.stats.hp
            : pick === 'path'
              ? snap.companion.hp
              : pick === 'orion'
                ? (snap.mergedOrion?.hp ?? 0)
                : pick === 'hawke'
                  ? (snap.mergedHawke?.hp ?? 0)
                  : pick === 'pemberton'
                    ? (snap.finalPemberton?.hp ?? 0)
                    : snap.sullivan.hp;
        if (targetHp <= 0) {
          return;
        }
      }
      const cmdToEmit: BattleCommand = this.selectedRestorativePotionId
        ? (`use_${this.selectedRestorativePotionId}` as BattleCommand)
        : 'heal';
      this.selectingCordialTarget = false;
      this.selectedRestorativePotionId = null;
      gameEvents.emit('battle:command', cmdToEmit, pick as unknown as PartyMemberId);
      return;
    }
    if (this.selectingReviveTarget && this.lastBattleSnap) {
      const snap = this.lastBattleSnap;
      const targets: Array<PartyMemberId | 'cancel'> = pemAbsent
        ? ['path', 'sullivan', 'cancel']
        : snap.sullivanInBattle
          ? ['brent', 'path', 'sullivan', 'cancel']
          : ['brent', 'path', 'cancel'];
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingReviveTarget = false;
        this.selectedReviveItemId = 'revival_tonic';
        this.renderBattleHud(snap);
        return;
      }
      const isFallen =
        pick === 'brent'
          ? !pemAbsent && snap.stats.hp <= 0
          : pick === 'path'
            ? snap.companion.hp <= 0
            : snap.sullivanInBattle && snap.sullivan.hp <= 0;
      if (!isFallen) return;
      const reviveCmd: BattleCommand =
        this.selectedReviveItemId === 'grand_revival_elixir' ? 'use_grand_revival_elixir' : 'revive_tonic';
      this.selectingReviveTarget = false;
      this.selectedReviveItemId = 'revival_tonic';
      gameEvents.emit('battle:command', reviveCmd, pick);
      return;
    }
    if (this.selectingMendTarget && this.activeBattleActor === 'path' && this.lastBattleSnap) {
      const snap = this.lastBattleSnap;
      const targets: Array<PartyMemberId | 'orion' | 'hawke' | 'pemberton' | 'graham' | 'cancel'> = [];
      if (!pemAbsent) targets.push('brent');
      targets.push('path');
      if (snap.mergedStoryBattle) targets.push('orion', 'hawke');
      if (snap.sullivanInBattle) targets.push('sullivan');
      if (snap.finalBattleSixParty) targets.push('pemberton');
      if (snap.starwellBreach?.active) targets.push('graham');
      targets.push('cancel');
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingMendTarget = false;
        this.renderBattleHud(snap);
        return;
      }
      this.selectingMendTarget = false;
      gameEvents.emit('battle:command', 'mend', pick as unknown as PartyMemberId);
      return;
    }
    const isHearthguardMorale =
      gameStore.isHearthguardPartyActive() || Boolean(this.lastBattleSnap?.hearthguardBattle);
    if (
      this.selectingMoraleTarget &&
      this.lastBattleSnap &&
      ((this.activeBattleActor === 'brent' && gameStore.isLlewPartyActive() && !pemAbsent) ||
        (this.activeBattleActor === 'path' && isHearthguardMorale))
    ) {
      const targets: Array<'brent' | 'path' | 'sullivan' | 'cancel'> = this.lastBattleSnap.sullivanInBattle
        ? ['brent', 'path', 'sullivan', 'cancel']
        : ['brent', 'path', 'cancel'];
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingMoraleTarget = false;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
      this.selectingMoraleTarget = false;
      gameEvents.emit('battle:command', 'llew_pem_morale', pick);
      return;
    }
    if (this.selectingEchoShareTarget && this.activeBattleActor === 'sullivan' && this.lastBattleSnap) {
      const targets: Array<'brent' | 'path' | 'cancel'> = pemAbsent ? ['path', 'cancel'] : ['brent', 'path', 'cancel'];
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingEchoShareTarget = false;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
      this.selectingEchoShareTarget = false;
      gameEvents.emit('battle:command', 'echo_share', pick);
      return;
    }
    if (this.selectingVigorShareTarget && this.activeBattleActor === 'sullivan' && this.lastBattleSnap) {
      const targets: Array<'brent' | 'path' | 'cancel'> = ['brent', 'path', 'cancel'];
      const pick = targets[index];
      if (!pick) return;
      if (pick === 'cancel') {
        this.selectingVigorShareTarget = false;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
      this.selectingVigorShareTarget = false;
      gameEvents.emit('battle:command', 'vigor_share', pick);
      return;
    }
    const cmd = this.slotCommands[index];
    if (!cmd) return;
    if (
      cmd === 'llew_pem_morale' &&
      this.lastBattleSnap &&
      ((this.activeBattleActor === 'brent' && gameStore.isLlewPartyActive()) ||
        (this.activeBattleActor === 'path' && isHearthguardMorale))
    ) {
      const spec = gameStore.getLlewSkillSpec('llew_pem_morale');
      const actorMp = isHearthguardMorale
        ? this.lastBattleSnap.companion.mp
        : this.lastBattleSnap.stats.mp;
      if (actorMp >= spec.costAmount) {
        this.selectingMoraleTarget = true;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
    }
    if (cmd === 'mend' && this.activeBattleActor === 'path' && this.lastBattleSnap) {
      if (this.lastBattleSnap.companion.mp >= 6) {
        this.selectingMendTarget = true;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
    }
    if (
      cmd === 'echo_share' &&
      this.activeBattleActor === 'sullivan' &&
      this.lastBattleSnap &&
      !this.lastBattleSnap.finalBattleSixParty &&
      !gameStore.isNickActiveInParty()
    ) {
      if (this.lastBattleSnap.sullivan.mp >= 6) {
        this.selectingEchoShareTarget = true;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
    }
    if (
      cmd === 'vigor_share' &&
      this.activeBattleActor === 'sullivan' &&
      this.lastBattleSnap &&
      !this.lastBattleSnap.finalBattleSixParty &&
      !gameStore.isNickActiveInParty()
    ) {
      if (this.lastBattleSnap.sullivan.mp >= 6) {
        this.selectingVigorShareTarget = true;
        this.renderBattleHud(this.lastBattleSnap);
        return;
      }
    }
    gameEvents.emit('battle:command', cmd);
  }

  private bindDomEvents(): void {
    const pickMendAlly = (ally: PartyMemberId) => {
      if (this.selectingReviveTarget && this.activeBattleActor && this.lastBattleSnap) {
        const snap = this.lastBattleSnap;
        if (ally === 'sullivan' && !snap.sullivanInBattle) return;
        const isFallen =
          ally === 'brent'
            ? snap.stats.hp <= 0
            : ally === 'path'
              ? snap.companion.hp <= 0
              : snap.sullivan.hp <= 0;
        if (!isFallen) return;
        this.selectingReviveTarget = false;
        gameEvents.emit('battle:command', 'revive_tonic', ally);
        return;
      }
      const isHearthguardMoraleCard =
        gameStore.isHearthguardPartyActive() || Boolean(this.lastBattleSnap?.hearthguardBattle);
      if (
        this.selectingMoraleTarget &&
        ((this.activeBattleActor === 'brent' && gameStore.isLlewPartyActive()) ||
          (this.activeBattleActor === 'path' && isHearthguardMoraleCard))
      ) {
        if (ally === 'sullivan' && !this.lastBattleSnap?.sullivanInBattle) return;
        this.selectingMoraleTarget = false;
        gameEvents.emit('battle:command', 'llew_pem_morale', ally);
        return;
      }
      if (this.selectingEchoShareTarget && this.activeBattleActor === 'sullivan') {
        if (ally === 'brent' || ally === 'path') {
          this.selectingEchoShareTarget = false;
          gameEvents.emit('battle:command', 'echo_share', ally);
        }
        return;
      }
      if (this.selectingVigorShareTarget && this.activeBattleActor === 'sullivan') {
        if (ally === 'brent' || ally === 'path') {
          this.selectingVigorShareTarget = false;
          gameEvents.emit('battle:command', 'vigor_share', ally);
        }
        return;
      }
      if (!this.selectingMendTarget || this.activeBattleActor !== 'path') return;
      if (ally === 'sullivan' && !this.lastBattleSnap?.sullivanInBattle) return;
      this.selectingMendTarget = false;
      gameEvents.emit('battle:command', 'mend', ally);
    };
    this.battleBrentBox.addEventListener('click', () => {
      if (gameStore.isPembertonAbsent()) return;
      pickMendAlly('brent');
    });
    this.battlePathBox.addEventListener('click', () => pickMendAlly('path'));
    this.battleSullivanBox.addEventListener('click', () => pickMendAlly('sullivan'));

    this.btnStart.addEventListener('click', () => {
      gameEvents.emit('ui:start-new');
    });

    this.btnContinue.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      gameEvents.emit('ui:continue-save');
    });

    this.btnSaveSlots.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      void this.openSaveSlotsModal('title');
    });

    this.btnMenuSaveSlots.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.closePartyMenu();
      void this.openSaveSlotsModal('ingame');
    });

    document.getElementById('btn-title-gallery')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      void openConceptArtGallery('title');
    });

    document.getElementById('btn-title-minigames')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      void openMiniGameGallery();
    });

    document.getElementById('btn-title-debug-warp')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      openDebugStoryJump();
    });

    document.getElementById('btn-menu-debug-warp')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closePartyMenu();
      openDebugStoryJump();
    });

    gameEvents.on('ui:open-minigame-gallery', () => {
      void openMiniGameGallery();
    });

    document.getElementById('btn-menu-gallery')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.closePartyMenu();
      void openConceptArtGallery('ingame');
    });

    this.btnCloseSaveSlots.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeSaveSlotsModal();
    });

    document.getElementById('btn-export-saves')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      void (async () => {
        try {
          const json = await gameStore.exportAllSavesJson();
          const blob = new Blob([json], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'teyrnas-chronicles-saves.json';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          this.saveSlotsNote.textContent = '✓ Exported saves to teyrnas-chronicles-saves.json!';
        } catch (err) {
          this.saveSlotsNote.textContent = `Could not export saves: ${err instanceof Error ? err.message : String(err)}`;
        }
      })();
    });

    const importInput = document.getElementById('input-import-saves') as HTMLInputElement | null;
    document.getElementById('btn-import-saves')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      if (importInput) {
        importInput.value = '';
        importInput.click();
      }
    });
    importInput?.addEventListener('change', () => {
      const file = importInput.files?.[0];
      if (!file) return;
      void (async () => {
        try {
          const text = await file.text();
          const res = await gameStore.importAllSavesJson(text);
          this.renderSaveSlots(`✓ Imported ${res.count} save entries from "${file.name}"!`);
        } catch (err) {
          this.saveSlotsNote.textContent = `Import failed: ${err instanceof Error ? err.message : String(err)}`;
        }
      })();
    });

    this.saveSlotsModal.addEventListener('click', (e) => {
      if (e.target === this.saveSlotsModal) {
        audioManager.playSfx('click');
        this.closeSaveSlotsModal();
      }
    });

    this.btnMenu.addEventListener('click', () => {
      audioManager.unlock();
      this.togglePartyMenu();
    });

    this.hudBrentRow.addEventListener('click', () => {
      audioManager.unlock();
      this.openPartyMenu('brent');
    });

    this.hudPathRow.addEventListener('click', () => {
      audioManager.unlock();
      this.openPartyMenu('path');
    });

    this.hudSullivanRow.addEventListener('click', () => {
      if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
        audioManager.unlock();
        this.openPartyMenu('orion');
        return;
      }
      if (!gameStore.quest.sullivanJoined && !gameStore.isLlewPartyActive() && !gameStore.isNickActiveInParty()) return;
      audioManager.unlock();
      this.openPartyMenu('sullivan');
    });

    const hudFourthRow = document.getElementById('hud-fourth-row');
    hudFourthRow?.addEventListener('click', () => {
      if (!gameStore.isMergedStoryActive() || gameStore.isLlewPartyActive()) return;
      audioManager.unlock();
      this.openPartyMenu('hawke');
    });

    this.btnClosePartyMenu.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closePartyMenu();
    });

    this.btnMenuQuestLog.addEventListener('click', () => {
      audioManager.unlock();
      this.closePartyMenu();
      this.openQuestLog();
    });

    document.getElementById('btn-menu-unstuck')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.closePartyMenu();
      gameEvents.emit('ui:unstuck-player');
    });

    document.getElementById('btn-menu-main-title')?.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.closePartyMenu();
      this.closeQuestLog();
      this.closeWorldMap();
      this.closeSaveSlotsModal();
      this.closeDialogue();
      this.hideWalkingBanter();
      this.hideResult();
      gameEvents.emit('ui:return-to-title');
    });

    this.partyMenuModal.addEventListener('click', (e) => {
      if (e.target === this.partyMenuModal) {
        audioManager.playSfx('click');
        this.closePartyMenu();
      }
    });

    this.btnWhistle?.addEventListener('click', () => {
      this.btnWhistle?.blur();
      audioManager.unlock();
      this.closeQuestLog();
      this.closePartyMenu();
      gameEvents.emit('ui:whistle-mounts');
    });

    this.hudBanterRibbon?.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.playSfx('click');
      this.hideWalkingBanter();
    });
    document.getElementById('hud-banter-dismiss')?.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.playSfx('click');
      this.hideWalkingBanter();
    });

    this.btnMap?.addEventListener('click', () => {
      if (this.isMapDisabledInCurrentScene()) return;
      audioManager.unlock();
      audioManager.playSfx('click');
      if (this.worldMapOpen) {
        this.closeWorldMap();
      } else {
        this.closeQuestLog();
        this.closePartyMenu();
        this.openWorldMap();
      }
    });
    document.getElementById('btn-close-world-map')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeWorldMap();
    });
    document.getElementById('btn-map-zoom-in')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.setWorldMapZoom(this.mapZoom * 1.28);
    });
    document.getElementById('btn-map-zoom-out')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.setWorldMapZoom(this.mapZoom / 1.28);
    });
    document.getElementById('btn-map-center')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      const dMap = gameStore.activeDungeonMap;
      this.mapCenterX = dMap ? dMap.playerX : gameStore.playerPos.x;
      this.mapCenterY = dMap ? dMap.playerY : gameStore.playerPos.y;
      this.clampWorldMapCenter();
      this.renderWorldMap();
    });

    this.worldMapModal?.addEventListener('click', (e) => {
      if (e.target === this.worldMapModal) {
        audioManager.playSfx('click');
        this.closeWorldMap();
      }
    });

    if (this.worldMapViewport) {
      const findPinAtClientPos = (clientX: number, clientY: number) => {
        if (!this.worldMapViewport) return null;
        const rect = this.worldMapViewport.getBoundingClientRect();
        const lx = clientX - rect.left;
        const ly = clientY - rect.top;
        let best: (typeof this.worldMapClickablePins)[number] | null = null;
        let bestDist = Infinity;
        for (const pin of this.worldMapClickablePins) {
          const hitR = Math.max(18, pin.radius + 11);
          const d = Math.hypot(lx - pin.sx, ly - pin.sy);
          if (d <= hitR && d < bestDist) {
            best = pin;
            bestDist = d;
          }
        }
        return best;
      };

      const endDrag = (e?: PointerEvent) => {
        if (!this.mapDragging) return;
        this.mapDragging = false;
        this.worldMapViewport?.classList.remove('dragging');
        if (e && e.type === 'pointerup' && this.mapDragMovedDist < 8 && this.worldMapOpen) {
          if (gameStore.isLlewPartyActive()) return;
          const hit = findPinAtClientPos(e.clientX, e.clientY);
          if (hit) {
            audioManager.playSfx('click');
            this.closeWorldMap();
            if (gameStore.activeSceneName === 'SouthernRoadScene' && hit.fastTravelId) {
              gameEvents.emit('southern-road:fast-travel', hit.fastTravelId);
            } else if (gameStore.activeSceneName === 'SouthernCoastScene' && hit.fastTravelId) {
              gameEvents.emit('southern-coast:fast-travel', hit.fastTravelId);
            } else {
              gameEvents.emit('ui:fast-travel', {
                id: hit.fastTravelId,
                x: hit.x,
                y: hit.y,
                name: hit.name,
              });
            }
          }
        }
      };
      this.worldMapViewport.addEventListener('pointerdown', (e) => {
        if (!this.worldMapOpen) return;
        e.stopPropagation();
        this.mapDragging = true;
        this.mapDragMovedDist = 0;
        this.mapDragStartX = e.clientX;
        this.mapDragStartY = e.clientY;
        this.mapDragOriginX = this.mapCenterX;
        this.mapDragOriginY = this.mapCenterY;
        this.worldMapViewport?.classList.add('dragging');
        this.worldMapViewport?.setPointerCapture?.(e.pointerId);
      });
      this.worldMapViewport.addEventListener('pointermove', (e) => {
        if (!this.worldMapOpen || !this.worldMapViewport) return;
        if (!this.mapDragging) {
          const hovered = findPinAtClientPos(e.clientX, e.clientY);
          const nextName = hovered ? hovered.name : null;
          this.worldMapViewport.style.cursor = hovered ? 'pointer' : '';
          if (nextName !== this.hoveredMapPinName) {
            this.hoveredMapPinName = nextName;
            this.renderWorldMap();
          }
          return;
        }
        if (e.buttons === 0 && e.pointerType === 'mouse') {
          endDrag();
          return;
        }
        this.mapDragMovedDist = Math.max(
          this.mapDragMovedDist,
          Math.hypot(e.clientX - this.mapDragStartX, e.clientY - this.mapDragStartY)
        );
        const { scale } = this.getWorldMapMetrics();
        const dx = (e.clientX - this.mapDragStartX) / scale;
        const dy = (e.clientY - this.mapDragStartY) / scale;
        this.mapCenterX = this.mapDragOriginX - dx;
        this.mapCenterY = this.mapDragOriginY - dy;
        this.clampWorldMapCenter();
        this.renderWorldMap();
      });
      this.worldMapViewport.addEventListener('pointerup', (e) => endDrag(e));
      this.worldMapViewport.addEventListener('pointercancel', () => endDrag());
      this.worldMapViewport.addEventListener(
        'wheel',
        (e) => {
          if (!this.worldMapOpen) return;
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
          this.setWorldMapZoom(this.mapZoom * factor);
        },
        { passive: false }
      );
      window.addEventListener('resize', () => {
        if (!this.worldMapOpen) return;
        this.clampWorldMapCenter();
        this.renderWorldMap();
      });
    }

    this.btnCloseQuestLog.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeQuestLog();
    });

    const syncCompassToggleLabel = () => {
      if (!this.btnToggleQuestCompass) return;
      const on = gameStore.questCompassEnabled;
      this.btnToggleQuestCompass.textContent = on ? '✦ Compass Arrow: ON' : '✦ Compass Arrow: OFF';
      this.btnToggleQuestCompass.style.opacity = on ? '1' : '0.72';
    };
    syncCompassToggleLabel();
    this.btnToggleQuestCompass?.addEventListener('click', () => {
      audioManager.playSfx('click');
      gameStore.questCompassEnabled = !gameStore.questCompassEnabled;
      syncCompassToggleLabel();
      gameEvents.emit('ui:quest-compass-toggled', gameStore.questCompassEnabled);
    });

    this.qlTabQuests.addEventListener('click', () => {
      if (this.questLogTab !== 'quests') {
        audioManager.playSfx('click');
        this.questLogTab = 'quests';
        this.renderQuestLog();
      }
    });

    this.qlTabArchive.addEventListener('click', () => {
      if (this.questLogTab !== 'archive') {
        audioManager.playSfx('click');
        this.questLogTab = 'archive';
        this.renderQuestLog();
      }
    });

    this.qlTabTravel.addEventListener('click', () => {
      if (this.questLogTab !== 'travel') {
        audioManager.playSfx('click');
        this.questLogTab = 'travel';
        this.renderQuestLog();
      }
    });

    this.questLogModal.addEventListener('click', (e) => {
      if (e.target === this.questLogModal) {
        audioManager.playSfx('click');
        this.closeQuestLog();
      }
    });

    const onToggleMute = () => {
      audioManager.unlock();
      const muted = audioManager.toggleMute();
      const label = muted ? 'Sound: Off' : 'Sound: On';
      this.btnMute.textContent = label;
      this.btnBattleMute.textContent = label;
    };

    this.btnMute.addEventListener('click', onToggleMute);
    this.btnBattleMute.addEventListener('click', onToggleMute);

    this.btnVeiledTransform?.addEventListener('click', () => {
      if (!this.activeBattleActor || !this.btnVeiledTransform || this.btnVeiledTransform.disabled) return;
      this.battleItemsOpen = false;
      this.battleGadgetsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      audioManager.playSfx('click');
      gameEvents.emit('battle:command', 'veiled_transform_toggle');
    });

    this.btnResolveSurge.addEventListener('click', () => {
      if (!this.activeBattleActor || this.btnResolveSurge.disabled) return;
      this.battleItemsOpen = false;
      this.battleGadgetsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      gameEvents.emit('battle:command', 'resolve_surge');
    });

    this.btnBattleItems.addEventListener('click', () => {
      if (!this.activeBattleActor || this.btnBattleItems.disabled || !this.lastBattleSnap) return;
      this.battleGadgetsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      this.battleItemsOpen = !this.battleItemsOpen;
      this.renderBattleHud(this.lastBattleSnap);
    });

    this.btnBattleGadgets?.addEventListener('click', () => {
      if (!this.activeBattleActor || this.btnBattleGadgets?.disabled || !this.lastBattleSnap) return;
      this.battleItemsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      this.battleGadgetsOpen = !this.battleGadgetsOpen;
      this.renderBattleHud(this.lastBattleSnap);
    });

    this.btnBattleDefend.addEventListener('click', () => {
      if (!this.activeBattleActor || this.btnBattleDefend.disabled) return;
      this.battleItemsOpen = false;
      this.battleGadgetsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      gameEvents.emit('battle:command', 'defend');
    });

    this.btnBattleFlee.addEventListener('click', () => {
      if (!this.activeBattleActor || this.btnBattleFlee.disabled) return;
      this.battleItemsOpen = false;
      this.battleGadgetsOpen = false;
      this.selectingMendTarget = false;
      this.selectingMoraleTarget = false;
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      gameEvents.emit('battle:command', 'flee');
    });

    this.btnResultContinue.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.pendingVictoryResult) {
        const nextRes = this.pendingVictoryResult;
        this.pendingVictoryResult = null;
        this.renderBattleResultModal(nextRes);
        return;
      }
      this.hideResult();
      gameEvents.emit('battle:result-continue');
    });

    this.btnCutsceneNext.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.unlock();
      audioManager.playSfx('click');
      this.advanceCutscene();
    });

    this.cutsceneArtFrame.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.advanceCutscene();
    });

    this.btnCutsceneBack.addEventListener('click', (e) => {
      e.stopPropagation();
      audioManager.unlock();
      audioManager.playSfx('click');
      this.retreatCutscene();
    });

    this.btnCutsceneSkip.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.closeCutscene();
    });

    this.btnCloseTarot?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeTarotModal();
    });

    this.tarotModal?.addEventListener('click', (e) => {
      if (e.target === this.tarotModal) {
        audioManager.playSfx('click');
        this.closeTarotModal();
      }
    });

    this.btnCloseCurioShop?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeCurioShopModal();
    });

    this.curioShopModal?.addEventListener('click', (e) => {
      if (e.target === this.curioShopModal) {
        audioManager.playSfx('click');
        this.closeCurioShopModal();
      }
    });

    this.btnCloseShopCompare?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeShopCompareModal();
    });
    this.btnCloseShopCompareTop?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeShopCompareModal();
    });
    this.shopCompareModal?.addEventListener('click', (e) => {
      if (e.target === this.shopCompareModal) {
        audioManager.playSfx('click');
        this.closeShopCompareModal();
      }
    });

    this.curioTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.dataset.curioTab as 'all' | 'cursed_relic' | 'rare_trinket' | 'consumable' | 'sell' | 'buyback' | undefined;
        if (!nextTab || this.curioShopTab === nextTab) return;
        audioManager.playSfx('click');
        this.curioShopTab = nextTab;
        this.curioTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.curioTab === nextTab);
        });
        this.renderCurioShopGrid();
      });
    });

    this.btnCloseAlchemy?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeAlchemyWorkbenchModal();
    });
    this.btnDismissAlchemyRankup?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.alchemyRankupBanner?.classList.add('hidden');
    });
    this.alchemyTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        const nextTab = (btn.dataset.alchemyTab ?? 'potions') as 'potions' | 'imbue';
        this.alchemyTab = nextTab;
        this.alchemyTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderAlchemyWorkbench();
      });
    });

    this.btnCloseArena?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeTrainingArenaModal();
    });

    this.btnCloseTinker?.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeTinkerWorkbenchModal();
    });
    this.btnRotateTinker?.addEventListener('click', () => {
      audioManager.playSfx('click');
      gameStore.advanceTinkerRotation();
      if (this.tinkerStatusBanner) {
        const roman = ['I', 'II', 'III'][gameStore.getTinkerRotationCycle()] ?? 'I';
        this.tinkerStatusBanner.textContent = `Finch flips to Blueprint Cycle ${roman} on her drafting board!`;
      }
      this.renderTinkerWorkbench();
    });
    this.tinkerTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        const nextTab = (btn.dataset.tinkerTab ?? 'trinkets') as 'trinkets' | 'gadgets' | 'mods';
        this.tinkerTab = nextTab;
        this.tinkerTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderTinkerWorkbench();
      });
    });

    window.addEventListener('keydown', (e) => {
      if (this.saveSlotsOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          audioManager.playSfx('click');
          this.closeSaveSlotsModal();
        }
        return;
      }

      if (this.alchemyOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeAlchemyWorkbenchModal();
        }
        return;
      }

      if (this.tinkerOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeTinkerWorkbenchModal();
        }
        return;
      }

      if (this.arenaOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeTrainingArenaModal();
        }
        return;
      }

      if (this.shopCompareOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          audioManager.playSfx('click');
          this.closeShopCompareModal();
        }
        return;
      }

      if (this.curioShopOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeCurioShopModal();
        }
        return;
      }

      if (this.tarotModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeTarotModal();
        }
        return;
      }

      if (this.meanwhileOpen) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeMeanwhileCard();
        }
        return;
      }

      if (this.cutsceneOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeCutscene();
          return;
        }
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.advanceCutscene();
          return;
        }
        return;
      }

      if (this.currentScreen === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        gameEvents.emit('ui:start-new');
        return;
      }

      if (this.resultOpen && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        if (this.pendingVictoryResult) {
          const nextRes = this.pendingVictoryResult;
          this.pendingVictoryResult = null;
          this.renderBattleResultModal(nextRes);
          return;
        }
        this.hideResult();
        gameEvents.emit('battle:result-continue');
        return;
      }

      if (this.worldMapOpen) {
        if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closeWorldMap();
          return;
        }
        const panStep = 420 / this.mapZoom;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          this.panWorldMap(-panStep, 0);
          return;
        }
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          this.panWorldMap(panStep, 0);
          return;
        }
        if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
          e.preventDefault();
          this.panWorldMap(0, -panStep);
          return;
        }
        if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
          e.preventDefault();
          this.panWorldMap(0, panStep);
          return;
        }
        if (e.key === '+' || e.key === '=') {
          e.preventDefault();
          this.setWorldMapZoom(this.mapZoom * 1.25);
          return;
        }
        if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          this.setWorldMapZoom(this.mapZoom / 1.25);
          return;
        }
        return;
      }

      if (isConceptArtGalleryOpen()) return;

      if (this.partyMenuOpen) {
        if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
          e.preventDefault();
          audioManager.playSfx('click');
          this.closePartyMenu();
          return;
        }
        if (e.key === 'm' || e.key === 'M') {
          if (this.isMapDisabledInCurrentScene()) return;
          e.preventDefault();
          audioManager.playSfx('click');
          this.closePartyMenu();
          this.openWorldMap();
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const unlocked = this.getUnlockedPartyMembers();
          const idx = Math.max(0, unlocked.indexOf(this.selectedPartyMember));
          const delta = e.key === 'ArrowRight' ? 1 : -1;
          const next = unlocked[(idx + delta + unlocked.length) % unlocked.length];
          if (next && next !== this.selectedPartyMember) {
            audioManager.playSfx('click');
            this.selectedPartyMember = next;
            this.renderPartyMenu();
          }
          return;
        }
      }

      if (this.questLogOpen && (e.key === 'Escape' || e.key === 'q' || e.key === 'Q' || e.key === 'j' || e.key === 'J')) {
        e.preventDefault();
        audioManager.playSfx('click');
        this.closeQuestLog();
        return;
      }

      if (this.dialogueOpen && e.key === 'Escape') {
        e.preventDefault();
        this.closeDialogue();
        return;
      }

      if (
        this.currentScreen === 'playing' &&
        !this.dialogueOpen &&
        !this.questLogOpen &&
        !this.partyMenuOpen &&
        !this.saveSlotsOpen &&
        !this.worldMapOpen &&
        this.isWalkingBanterVisible() &&
        (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')
      ) {
        e.preventDefault();
        audioManager.playSfx('click');
        this.hideWalkingBanter();
        return;
      }

      if (
        this.currentScreen === 'playing' &&
        !this.dialogueOpen &&
        !this.questLogOpen &&
        !this.partyMenuOpen &&
        !this.saveSlotsOpen &&
        !this.worldMapOpen
      ) {
        if (e.key === 'm' || e.key === 'M') {
          if (this.isMapDisabledInCurrentScene()) return;
          e.preventDefault();
          audioManager.unlock();
          this.openWorldMap();
        } else if (e.key === 'c' || e.key === 'C' || e.key === 'Escape') {
          e.preventDefault();
          audioManager.unlock();
          this.openPartyMenu();
        } else if (e.key === 'q' || e.key === 'Q' || e.key === 'j' || e.key === 'J') {
          audioManager.unlock();
          this.openQuestLog();
        } else if (e.key === 'b' || e.key === 'B') {
          audioManager.unlock();
          gameEvents.emit('ui:open-banter');
        }
      }

      if (this.currentScreen === 'battle' && this.activeBattleActor && !this.resultOpen) {
        if (
          e.key === 'Escape' &&
          (this.selectingReviveTarget ||
            this.selectingCordialTarget ||
            this.battleItemsOpen ||
            this.selectingMendTarget ||
            this.selectingMoraleTarget ||
            this.selectingEchoShareTarget ||
            this.selectingVigorShareTarget)
        ) {
          e.preventDefault();
          this.selectingReviveTarget = false;
          this.selectingCordialTarget = false;
          this.battleItemsOpen = false;
          this.selectingMendTarget = false;
          this.selectingMoraleTarget = false;
          this.selectingEchoShareTarget = false;
          this.selectingVigorShareTarget = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        } else if (e.key >= '1' && e.key <= '9') {
          this.emitSlotCommand(Number(e.key) - 1);
        } else if (e.key === 'r' || e.key === 'R') {
          if (!this.btnResolveSurge.disabled) {
            this.selectingMendTarget = false;
            this.selectingMoraleTarget = false;
            this.selectingEchoShareTarget = false;
            this.selectingVigorShareTarget = false;
            this.selectingReviveTarget = false;
            gameEvents.emit('battle:command', 'resolve_surge');
          }
        }
      }
    });
  }

  private showHorseBondToast(title: string, subtitle?: string, durationMs = 3600): void {
    const el = this.horseBondToast;
    if (!el) return;
    if (this.horseBondToastTimer !== null) {
      window.clearTimeout(this.horseBondToastTimer);
      this.horseBondToastTimer = null;
    }
    el.innerHTML = subtitle
      ? `<div>${title}</div><div class="bond-toast-sub">${subtitle}</div>`
      : `<div>${title}</div>`;
    el.classList.add('visible');
    this.horseBondToastTimer = window.setTimeout(() => {
      el.classList.remove('visible');
      this.horseBondToastTimer = null;
    }, durationMs);
  }

  private bindGameEvents(): void {
    gameEvents.on('state:hydrated', ({ hasSavedGame }: { hasSavedGame: boolean }) => {
      if (hasSavedGame) {
        this.btnContinue.classList.remove('hidden');
      } else {
        this.btnContinue.classList.add('hidden');
      }
    });

    gameEvents.on('slots:updated', ({ hasSavedGame }: { hasSavedGame: boolean }) => {
      this.btnContinue.classList.toggle('hidden', !hasSavedGame);
      if (this.saveSlotsOpen) {
        this.renderSaveSlots();
      }
    });

    gameEvents.on('screen:change', (screen: GameScreen) => {
      this.currentScreen = screen;
      this.closeDialogue();
      this.closeTarotModal();
      this.closeQuestLog();
      this.closePartyMenu();
      this.closeWorldMap();
      this.closeSaveSlotsModal();
      this.hideResult();
      const isTavernBrawl = gameStore.activeSceneName === 'TavernBrawlScene' || gameStore.activeSceneName === 'HorseRaceScene';
      this.titleOverlay.classList.toggle('hidden', screen !== 'title');
      this.overworldHud.classList.toggle('hidden', screen !== 'playing' || isTavernBrawl || this.exteriorLoadingActive);
      this.battleHud.classList.toggle('hidden', screen !== 'battle');
      if (screen === 'playing' && !isTavernBrawl && !this.exteriorLoadingActive) {
        this.renderOverworldHud(gameStore.stats, gameStore.companion, gameStore.sullivan, gameStore.quest);
        this.renderCrimsonDuskHud(gameStore.crimsonDuskActive, gameStore.getCrimsonDuskRemainingSeconds());
      }
    });

    gameEvents.on('ui:exterior-loading-start', () => {
      this.exteriorLoadingActive = true;
      if (this.exteriorLoadingHideTimer !== null) {
        window.clearTimeout(this.exteriorLoadingHideTimer);
        this.exteriorLoadingHideTimer = null;
      }
      this.overworldHud.classList.add('hidden');
      this.hideWalkingBanter();
      if (this.exteriorLoadingOverlay) {
        this.exteriorLoadingOverlay.classList.remove('hidden');
        requestAnimationFrame(() => {
          this.exteriorLoadingOverlay?.classList.add('visible');
        });
      }
    });

    gameEvents.on('ui:exterior-loading-end', () => {
      this.exteriorLoadingActive = false;
      const isTavernBrawl = gameStore.activeSceneName === 'TavernBrawlScene' || gameStore.activeSceneName === 'HorseRaceScene';
      if (this.currentScreen === 'playing' && !isTavernBrawl) {
        this.overworldHud.classList.remove('hidden');
        this.renderOverworldHud(gameStore.stats, gameStore.companion, gameStore.sullivan, gameStore.quest);
        this.renderCrimsonDuskHud(gameStore.crimsonDuskActive, gameStore.getCrimsonDuskRemainingSeconds());
      }
      if (this.exteriorLoadingOverlay) {
        this.exteriorLoadingOverlay.classList.remove('visible');
        this.exteriorLoadingHideTimer = window.setTimeout(() => {
          this.exteriorLoadingHideTimer = null;
          if (!this.exteriorLoadingActive) {
            this.exteriorLoadingOverlay?.classList.add('hidden');
          }
        }, 220);
      }
    });

    gameEvents.on('ui:tavern-brawl-active', (active: boolean) => {
      this.overworldHud.classList.toggle('hidden', Boolean(active) || this.currentScreen !== 'playing' || this.exteriorLoadingActive);
      if (active) {
        this.hideWalkingBanter();
      }
    });

    gameEvents.on('ui:open-tarot', () => {
      this.openTarotModal();
    });

    gameEvents.on(
      'ui:open-curio-shop',
      (opts?: { mode?: 'dusk' | 'southern_road' | 'garret' | 'nick' | 'salted_anchor'; initialTab?: 'all' | 'cursed_relic' | 'rare_trinket' | 'consumable' | 'sell' }) => {
        this.openCurioShopModal(opts?.mode ?? 'dusk', opts?.initialTab ?? 'all');
      }
    );

    gameEvents.on('ui:open-bounty-board', (payload?: BountyBoardOpenPayload) => {
      this.closeDialogue();
      this.closeQuestLog();
      this.closePartyMenu();
      this.hideWalkingBanter();
      openRedesignedBountyBoard(payload);
    });

    gameEvents.on('ui:open-alchemy-workbench', () => {
      this.openAlchemyWorkbenchModal('workbench');
    });

    gameEvents.on('ui:open-alchemy-field-kit', () => {
      this.openAlchemyWorkbenchModal('field_kit');
    });

    gameEvents.on('ui:open-tinker-workbench', () => {
      this.openTinkerWorkbenchModal();
    });

    gameEvents.on('ui:open-training-arena', () => {
      this.openTrainingArenaModal();
    });

    gameEvents.on(
      'horse:bond-tier-up',
      ({ member, mountName, bond }: { member: PartyMemberId; mountName: string; bond: HorseBondInfo }) => {
        const riderName = member === 'brent' ? 'Brent' : member === 'path' ? 'Path' : 'Sullivan';
        audioManager.playSfx('horse_nicker');
        const speedSub =
          bond.speedBonusPct > 0
            ? `Bond Lv. ${bond.level}: ${bond.tierName} • +${bond.speedBonusPct}% Riding Speed`
            : `Bond Lv. ${bond.level}: ${bond.tierName}`;
        this.showHorseBondToast(`✦ ${mountName} & ${riderName} Grew Closer!`, speedSub);
        if (this.partyMenuOpen) {
          this.renderPartyMenu();
        }
      }
    );

    gameEvents.on('mounts:changed', () => {
      if (this.partyMenuOpen) {
        this.renderPartyMenu();
      }
    });

    gameEvents.on(
      'hud:crimson-dusk',
      (payload: { active: boolean; remainingSeconds: number }) => {
        this.renderCrimsonDuskHud(payload.active, payload.remainingSeconds);
      }
    );

    gameEvents.on(
      'hud:update',
      ({
        stats,
        companion,
        sullivan,
        quest,
      }: {
        stats: PlayerStats;
        companion: CompanionStats;
        sullivan?: SullivanStats;
        quest: QuestProgress;
      }) => {
        this.renderOverworldHud(stats, companion ?? gameStore.companion, sullivan ?? gameStore.sullivan, quest);
        this.renderCrimsonDuskHud(gameStore.crimsonDuskActive, gameStore.getCrimsonDuskRemainingSeconds());
        if (this.questLogOpen) {
          this.renderQuestLog();
        }
        if (this.partyMenuOpen) {
          this.renderPartyMenu();
        }
      }
    );

    gameEvents.on('hud:prompt', (text: string) => {
      const trimmed = text.trim();
      this.hudPrompt.classList.toggle('hidden', trimmed.length === 0);
      if (this.hudPrompt.textContent !== trimmed) {
        this.hudPrompt.textContent = trimmed;
      }
    });

    gameEvents.on('ui:show-dialogue', (payload: DialoguePayload) => {
      const wasOpen = this.dialogueOpen;
      this.closeQuestLog();
      this.closePartyMenu();
      this.hideWalkingBanter();
      if (!wasOpen && !payload.suppressGreeting) {
        audioManager.playNpcGreeting(payload.portrait, payload.speaker, gameStore.isLlewPartyActive());
      }
      this.openDialogue(payload);
    });

    gameEvents.on(
      'ui:show-banter',
      (payload: { speaker: string; speakerTone?: string; body: string; durationMs?: number }) => {
        this.showWalkingBanter(payload.speaker, payload.body, payload.speakerTone, payload.durationMs);
      }
    );

    gameEvents.on('ui:close-dialogue', () => {
      this.closeDialogue();
    });

    gameEvents.on('ui:show-toast', (message: string) => {
      if (!message) return;
      const existing = document.getElementById('pf-floating-loot-toast');
      if (existing) existing.remove();
      const el = document.createElement('div');
      el.id = 'pf-floating-loot-toast';
      renderHighlightedText(el, message);
      Object.assign(el.style, {
        position: 'fixed',
        top: '76px',
        left: '50%',
        transform: 'translateX(-50%) translateY(8px)',
        zIndex: '2600',
        pointerEvents: 'none',
        padding: '9px 20px',
        borderRadius: '10px',
        background: 'linear-gradient(180deg, rgba(46, 30, 20, 0.94), rgba(28, 17, 11, 0.95))',
        border: '1.5px solid rgba(232, 198, 128, 0.72)',
        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.45)',
        color: '#fff1cc',
        fontFamily: "'Cinzel', 'Crimson Text', Georgia, serif",
        fontSize: '15px',
        fontWeight: '600',
        letterSpacing: '0.02em',
        textAlign: 'center',
        maxWidth: 'min(90vw, 560px)',
        opacity: '0',
        transition: 'opacity 220ms ease-out, transform 220ms ease-out',
      });
      document.body.appendChild(el);
      requestAnimationFrame(() => {
        el.style.opacity = '1';
        el.style.transform = 'translateX(-50%) translateY(0)';
      });
      window.setTimeout(() => {
        el.style.opacity = '0';
        el.style.transform = 'translateX(-50%) translateY(-10px)';
        window.setTimeout(() => el.remove(), 260);
      }, 2600);
    });

    gameEvents.on(
      'ui:play-cutscene',
      (data: {
        panels: Array<{ image: string; chapter: string; speaker: string; text: string; portrait?: PortraitId; onShow?: () => void }>;
        finishLabel?: string;
        noAutoSplit?: boolean;
        hideBackAndSkip?: boolean;
        keepOpenOnComplete?: boolean;
        preserveBgm?: boolean;
        onComplete?: () => void;
      }) => {
        if (!data?.panels || data.panels.length === 0) return;
        this.closeQuestLog();
        this.closePartyMenu();
        this.closeDialogue();
        this.openCutscene(
          data.panels,
          data.finishLabel,
          data.onComplete,
          Boolean(data.noAutoSplit),
          Boolean(data.hideBackAndSkip),
          Boolean(data.keepOpenOnComplete),
          Boolean(data.preserveBgm)
        );
      }
    );

    this.btnMeanwhileContinue.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.closeMeanwhileCard();
    });

    gameEvents.on(
      'ui:show-meanwhile-card',
      (data: {
        heading?: string;
        subtitle?: string;
        body: string;
        portraits?: SinglePortraitKey[];
        buttonLabel?: string;
        onComplete?: () => void;
      }) => {
        this.closeQuestLog();
        this.closePartyMenu();
        this.closeDialogue();
        this.openMeanwhileCard(data);
      }
    );

    gameEvents.on('ui:open-quest-log', () => {
      if (this.currentScreen === 'playing') {
        this.openQuestLog();
      }
    });

    gameEvents.on('ui:open-party-menu', (member?: PartyMemberId) => {
      if (this.currentScreen === 'playing') {
        this.openPartyMenu(member);
      }
    });

    gameEvents.on('ui:open-save-slots', () => {
      if (this.currentScreen === 'playing') {
        void this.openSaveSlotsModal('ingame');
      }
    });

    gameEvents.on('ui:open-gallery', () => {
      void openConceptArtGallery(this.currentScreen === 'playing' ? 'ingame' : 'title');
    });

    gameEvents.on('battle:update', (snap: BattleSnapshot) => {
      this.renderBattleHud(snap);
    });

    this.btnLibraryClose.addEventListener('click', () => {
      audioManager.playSfx('click');
      this.libraryModal.classList.add('hidden');
      gameEvents.emit('ui:dialogue-state', false);
    });
    this.libraryModal.addEventListener('click', (e) => {
      if (e.target === this.libraryModal) {
        audioManager.playSfx('click');
        this.libraryModal.classList.add('hidden');
        gameEvents.emit('ui:dialogue-state', false);
      }
    });

    gameEvents.on(
      'ui:open-library',
      (payload: {
        subtitle?: string;
        initialBookId?: string;
        books: Array<{ id: string; group: string; title: string; meta: string; body: string }>;
      }) => {
        if (!payload?.books || payload.books.length === 0) return;
        gameEvents.emit('ui:close-dialogue');
        this.librarySubtitle.textContent =
          payload.subtitle ?? 'Select a volume from the shelves to read';
        this.libraryShelfList.innerHTML = '';

        const selectBook = (bookId: string) => {
          const found = payload.books.find((b) => b.id === bookId) ?? payload.books[0];
          this.libraryReaderTitle.textContent = found.title;
          this.libraryReaderMeta.textContent = found.meta;
          renderHighlightedText(this.libraryReaderText, found.body);
          this.libraryShelfList.querySelectorAll('.library-book-btn').forEach((el) => {
            el.classList.toggle('active', el.getAttribute('data-book-id') === found.id);
          });
        };

        let lastGroup = '';
        for (const book of payload.books) {
          if (book.group !== lastGroup) {
            lastGroup = book.group;
            const heading = document.createElement('div');
            heading.className = 'library-shelf-heading';
            heading.textContent = book.group;
            this.libraryShelfList.appendChild(heading);
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'library-book-btn';
          btn.setAttribute('data-book-id', book.id);
          const tEl = document.createElement('div');
          tEl.className = 'library-book-btn-title';
          tEl.textContent = book.title;
          const sEl = document.createElement('div');
          sEl.className = 'library-book-btn-sub';
          sEl.textContent = book.meta;
          btn.appendChild(tEl);
          btn.appendChild(sEl);
          btn.addEventListener('click', () => {
            audioManager.playSfx('click');
            selectBook(book.id);
          });
          this.libraryShelfList.appendChild(btn);
        }

        selectBook(payload.initialBookId ?? payload.books[0].id);
        this.libraryModal.classList.remove('hidden');
        gameEvents.emit('ui:dialogue-state', true);
      }
    );

    gameEvents.on(
      'battle:result',
      (res: {
        victory: boolean;
        title: string;
        text: string;
        rewards: string[];
        levelUps?: Array<{
          name: string;
          oldLevel: number;
          newLevel: number;
          gains: string[];
          learnedSkills?: string[];
          trainableSkills?: string[];
        }>;
      }) => {
        this.closeDialogue();
        if (res.victory && res.levelUps && res.levelUps.length > 0) {
          this.pendingVictoryResult = {
            victory: res.victory,
            title: res.title,
            text: res.text,
            rewards: res.rewards,
          };
          this.showLevelUpCelebration(res.levelUps);
          return;
        }
        this.pendingVictoryResult = null;
        this.renderBattleResultModal(res);
      }
    );
  }

  private spawnLevelUpConfetti(): void {
    const existing = document.getElementById('pf-levelup-confetti-layer');
    if (existing) existing.remove();
    const layer = document.createElement('div');
    layer.id = 'pf-levelup-confetti-layer';
    layer.style.cssText =
      'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2950;';
    document.body.appendChild(layer);

    const colors = ['#f6d365', '#e85d5d', '#58c48d', '#68a8f0', '#f4a261', '#fff2b2', '#c77dff'];
    const count = 58;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      const size = 6 + Math.random() * 7;
      const startX = 12 + Math.random() * 76;
      const driftX = (Math.random() - 0.5) * 180;
      const rot = 240 + Math.random() * 540;
      const delay = Math.random() * 550;
      const dur = 2100 + Math.random() * 1200;
      p.style.cssText =
        `position:absolute;top:-16px;left:${startX}vw;` +
        `width:${size}px;height:${size * (0.55 + Math.random() * 0.7)}px;` +
        `background:${colors[i % colors.length]};border-radius:${Math.random() > 0.5 ? '2px' : '50%'};` +
        `opacity:0.95;box-shadow:0 1px 3px rgba(0,0,0,0.2);`;
      layer.appendChild(p);
      if (typeof p.animate === 'function') {
        p.animate(
          [
            { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
            { transform: `translate3d(${driftX * 0.5}px, 48vh, 0) rotate(${rot * 0.5}deg)`, opacity: 0.95, offset: 0.55 },
            { transform: `translate3d(${driftX}px, 102vh, 0) rotate(${rot}deg)`, opacity: 0 },
          ],
          { duration: dur, delay, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)', fill: 'forwards' }
        );
      }
    }
    window.setTimeout(() => {
      layer.remove();
    }, 3900);
  }

  private showLevelUpCelebration(
    levelUps: Array<{
      name: string;
      oldLevel: number;
      newLevel: number;
      gains: string[];
      learnedSkills?: string[];
      trainableSkills?: string[];
    }>
  ): void {
    this.resultOpen = true;
    audioManager.playLevelUpFanfare();
    this.spawnLevelUpConfetti();

    const names = levelUps.map((l) => l.name);
    const headlineNames =
      names.length > 1
        ? `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`
        : names[0] ?? 'Party';
    const anyLearned = levelUps.some((l) => (l.learnedSkills?.length ?? 0) > 0);
    const anyTrainable = levelUps.some((l) => (l.trainableSkills?.length ?? 0) > 0);
    this.resultTitle.textContent = anyLearned
      ? '★ LEVEL UP & NEW SKILL LEARNED! ★'
      : levelUps.length > 1
        ? '✦ PARTY LEVEL UP! ✦'
        : '✦ LEVEL UP! ✦';
    this.resultText.innerHTML = '';
    this.resultText.scrollTop = 0;

    const intro = document.createElement('div');
    intro.className = 'result-narrative';
    intro.style.textAlign = 'center';
    intro.style.marginBottom = '10px';
    const introSub = anyLearned
      ? `${headlineNames} grew stronger and mastered important new abilities!`
      : anyTrainable
        ? `${headlineNames} grew stronger—new skill training is now available!`
        : `${headlineNames} grew stronger—new resolve awakens!`;
    intro.innerHTML =
      `<div class="result-line" style="font-style:italic;color:#6b4118;">${introSub}</div>`;
    this.resultText.appendChild(intro);

    const list = document.createElement('div');
    list.style.display = 'grid';
    list.style.gridTemplateColumns = levelUps.length >= 2 ? 'repeat(auto-fit, minmax(220px, 1fr))' : '1fr';
    list.style.gap = '10px';
    for (const lu of levelUps) {
      const card = document.createElement('div');
      card.style.cssText =
        'background:linear-gradient(180deg,rgba(255,249,232,0.96) 0%,rgba(244,228,191,0.92) 100%);' +
        'border:2px solid #c9922c;border-radius:10px;padding:10px 14px;' +
        'box-shadow:0 3px 10px rgba(84,48,14,0.16),inset 0 1px 0 rgba(255,255,255,0.75);';

      const header = document.createElement('div');
      header.style.cssText =
        'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;' +
        'font-family:Georgia,serif;font-weight:700;color:#4a2310;font-size:15px;';
      header.innerHTML =
        `<span>★ ${lu.name}</span>` +
        `<span style="background:#8a2121;color:#fff4cf;border:1px solid #e8ba54;border-radius:999px;padding:2px 10px;font-size:12.5px;white-space:nowrap;">Lv. ${lu.oldLevel} → Lv. ${lu.newLevel}</span>`;
      card.appendChild(header);

      const chipRow = document.createElement('div');
      chipRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;';
      for (const g of lu.gains) {
        const chip = document.createElement('span');
        chip.className = 'result-reward-chip';
        chip.textContent = g;
        chipRow.appendChild(chip);
      }
      card.appendChild(chipRow);

      if (lu.learnedSkills && lu.learnedSkills.length > 0) {
        const learnedBox = document.createElement('div');
        learnedBox.style.cssText =
          'margin-top:9px;padding:8px 11px;border-radius:8px;' +
          'background:linear-gradient(135deg,#fff4c2 0%,#ffe082 100%);' +
          'border:2px solid #c97b16;color:#5c1a0a;' +
          'box-shadow:0 2px 8px rgba(180,105,12,0.22);';
        learnedBox.innerHTML =
          `<div style="font-weight:800;font-size:12.5px;letter-spacing:0.04em;color:#8a2114;margin-bottom:3px;">★ NEW SKILL${lu.learnedSkills.length > 1 ? 'S' : ''} LEARNED! ★</div>` +
          `<div style="font-weight:700;font-size:13.5px;color:#3d1607;">${lu.learnedSkills.join(' • ')}</div>`;
        card.appendChild(learnedBox);
      }

      if (lu.trainableSkills && lu.trainableSkills.length > 0) {
        const trainBox = document.createElement('div');
        trainBox.style.cssText =
          'margin-top:8px;padding:8px 11px;border-radius:8px;' +
          'background:linear-gradient(135deg,#e9f7ee 0%,#ccead6 100%);' +
          'border:2px solid #2e7d4f;color:#143d25;' +
          'box-shadow:0 2px 6px rgba(32,96,58,0.16);';
        trainBox.innerHTML =
          `<div style="font-weight:800;font-size:12.5px;letter-spacing:0.04em;color:#1d5c37;margin-bottom:3px;">✦ NEW TRAINING AVAILABLE! ✦</div>` +
          `<div style="font-weight:700;font-size:13px;color:#113620;">${lu.trainableSkills.join(' • ')}</div>` +
          `<div style="font-size:11.5px;color:#27593b;margin-top:2px;">Visit a Hunter Trainer to train ${lu.trainableSkills.length > 1 ? 'these skills' : 'this skill'}!</div>`;
        card.appendChild(trainBox);
      }

      list.appendChild(card);
    }
    this.resultText.appendChild(list);

    this.resultRewards.innerHTML = '';
    this.resultRewards.classList.add('hidden');
    this.btnResultContinue.textContent = 'Cheers!';
    this.resultModal.classList.remove('hidden');
    this.btnResultContinue.focus();
  }

  private renderBattleResultModal(res: { victory: boolean; title: string; text: string; rewards: string[] }): void {
    this.resultOpen = true;
    this.btnResultContinue.textContent = 'Continue';
    this.resultTitle.textContent = res.title;
    this.resultText.innerHTML = '';
    this.resultText.scrollTop = 0;
    const paragraphs = res.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const narrativeLines: string[] = [];
    const highlightLines: string[] = [];
    const isHighlightLine = (line: string): boolean =>
      /^(LEVEL UP!|NEW SKILL LEARNED!|DUNGEON QUEST COMPLETE|QUEST READY:|MINI-CRYPT CHEST|SALVAGE & SCRAP|✦|★|⚙|•\s|AN OLD COMPANION|THE HOLLOW SOVEREIGN)/i.test(
        line
      );

    for (const para of paragraphs) {
      if (isHighlightLine(para)) {
        highlightLines.push(para);
      } else {
        narrativeLines.push(para);
      }
    }

    if (narrativeLines.length > 0) {
      const narBox = document.createElement('div');
      narBox.className = 'result-narrative';
      for (const para of narrativeLines) {
        const lineEl = document.createElement('div');
        const isSpeech = /["“”].+["“”]/.test(para);
        lineEl.className = isSpeech ? 'result-line result-speech' : 'result-line';
        renderHighlightedText(lineEl, para);
        narBox.appendChild(lineEl);
      }
      this.resultText.appendChild(narBox);
    }

    if (highlightLines.length > 0) {
      const hlBox = document.createElement('div');
      hlBox.className = 'result-highlights';
      for (const para of highlightLines) {
        const lineEl = document.createElement('div');
        lineEl.className = 'result-line';
        renderHighlightedText(lineEl, para);
        hlBox.appendChild(lineEl);
      }
      this.resultText.appendChild(hlBox);
    }

    this.resultRewards.innerHTML = '';
    if (res.rewards && res.rewards.length > 0) {
      this.resultRewards.classList.remove('hidden');
      const heading = document.createElement('div');
      heading.className = 'result-rewards-heading';
      heading.textContent = res.victory ? '✦ Spoils & Rewards ✦' : '✦ Battle Notes ✦';
      this.resultRewards.appendChild(heading);

      const chipList = document.createElement('div');
      chipList.className = 'result-rewards-list';
      for (const r of res.rewards) {
        const span = document.createElement('span');
        span.className = 'result-reward-chip';
        renderHighlightedText(span, r);
        chipList.appendChild(span);
      }
      this.resultRewards.appendChild(chipList);
    } else {
      this.resultRewards.classList.add('hidden');
    }
    this.resultModal.classList.remove('hidden');
    this.btnResultContinue.focus();
  }

  private renderCrimsonDuskHud(active: boolean, remainingSeconds: number): void {
    this.hudCrimsonDusk.classList.toggle('hidden', !active);
    if (!active) return;
    const isRedStory = gameStore.isRedStoryActive();
    this.hudCrimsonDuskTimer.classList.toggle('hidden', isRedStory);
    const subEl = this.hudCrimsonDusk.querySelector('.crimson-dusk-sub') as HTMLElement | null;
    if (subEl) subEl.classList.toggle('hidden', isRedStory);
    if (!isRedStory) {
      const mins = Math.floor(remainingSeconds / 60);
      const secs = Math.max(0, remainingSeconds % 60);
      this.hudCrimsonDuskTimer.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
  }

  private renderOverworldHud(s: PlayerStats, c: CompanionStats, sul: SullivanStats, q: QuestProgress): void {
    const brentRow = document.getElementById('hud-brent-row');
    const pathRow = document.getElementById('hud-path-row');
    const brentImg = document.getElementById('hud-brent-portrait') as HTMLImageElement | null;
    const pemImg = document.getElementById('hud-pemberton-portrait') as HTMLImageElement | null;
    const pemCasualImg = document.getElementById('hud-pemberton-casual-portrait') as HTMLImageElement | null;
    const brentNameEl = brentRow?.querySelector('.hero-name') as HTMLElement | null;
    const pathImg = document.getElementById('hud-path-portrait') as HTMLImageElement | null;
    const orionImg = document.getElementById('hud-orion-portrait') as HTMLImageElement | null;
    const orionCasualImg = document.getElementById('hud-orion-casual-portrait') as HTMLImageElement | null;
    const pathNameEl = pathRow?.querySelector('.companion-name') as HTMLElement | null;
    const hawkeImg = document.getElementById('hud-hawke-portrait') as HTMLImageElement | null;
    const hawkeCasualImg = document.getElementById('hud-hawke-casual-portrait') as HTMLImageElement | null;
    const hawkeTravelImg = document.getElementById('hud-hawke-travel-portrait') as HTMLImageElement | null;
    const thirdNameEl = (this.hudSullivanRow.querySelector('.sullivan-name') ??
      this.hudSullivanRow.querySelector('.hud-name')) as HTMLElement | null;

    const updateHudSp = (barId: string, valId: string, spVal: number, maxSpVal: number) => {
      const bar = document.getElementById(barId);
      const val = document.getElementById(valId);
      const cur = Math.max(0, Math.round(spVal ?? 0));
      const mx = Math.max(1, Math.round(maxSpVal ?? 1));
      if (bar) bar.style.width = `${Math.max(0, Math.min(100, (cur / mx) * 100))}%`;
      if (val) val.textContent = `${cur}/${mx}`;
    };

    const orionMergedImg = document.getElementById('hud-orion-merged-portrait') as HTMLImageElement | null;
    const hudFourthStrip = document.getElementById('hud-fourth-strip');

    if (gameStore.isHearthguardPartyActive()) {
      orionMergedImg?.classList.add('hidden');
      hudFourthStrip?.classList.add('hidden');
      brentRow?.classList.remove('hidden');

      // Slot 1: Sullivan
      const starlightSolo = gameStore.sullivanStarlightUnlocked;
      if (brentImg) {
        brentImg.classList.remove('hidden');
        brentImg.src = starlightSolo
          ? 'assets/sprites/portrait_starlight_sullivan.png'
          : 'assets/sprites/portrait_sullivan.png';
        brentImg.alt = 'Sullivan';
      }
      pemImg?.classList.add('hidden');
      pemCasualImg?.classList.add('hidden');
      if (brentNameEl) brentNameEl.textContent = 'Sullivan';
      this.hudLevel.textContent = starlightSolo ? `Lv. ${s.level} • Astral Remnant` : `Lv. ${s.level} • Veiled Mystic`;
      this.hudHpBar.style.width = `${Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100))}%`;
      this.hudHpVal.textContent = `${s.hp}/${s.maxHp}`;
      this.hudMpBar.style.width = `${Math.max(0, Math.min(100, (s.mp / Math.max(1, s.maxMp)) * 100))}%`;
      this.hudMpVal.textContent = `${s.mp}/${s.maxMp}`;
      updateHudSp('hud-sp-bar', 'hud-sp-val', s.sp, s.maxSp);
      this.hudXpBar.style.width = `${Math.max(0, Math.min(100, (s.xp / Math.max(1, s.nextXp)) * 100))}%`;
      this.hudXpVal.textContent = `${s.xp}/${s.nextXp}`;

      if (starlightSolo) {
        pathRow?.classList.add('hidden');
        this.hudSullivanStrip.classList.add('hidden');
      } else {
        pathRow?.classList.remove('hidden');
        // Slot 2: Pemberton Llew (Crimson Duelist)
      if (pathImg) {
        pathImg.classList.remove('hidden');
        pathImg.src = 'assets/sprites/portrait_pemberton.png';
        pathImg.alt = 'Pemberton Llew';
      }
      orionImg?.classList.add('hidden');
      orionCasualImg?.classList.add('hidden');
      if (pathNameEl) pathNameEl.textContent = 'Pemberton Llew';
      this.hudPathLevel.textContent = `Lv. ${c.level} • Crimson Duelist`;
      this.hudPathHpBar.style.width = `${Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100))}%`;
      this.hudPathHpVal.textContent = `${c.hp}/${c.maxHp}`;
      this.hudPathMpBar.style.width = `${Math.max(0, Math.min(100, (c.mp / Math.max(1, c.maxMp)) * 100))}%`;
      this.hudPathMpVal.textContent = `${c.mp}/${c.maxMp}`;
      updateHudSp('hud-path-sp-bar', 'hud-path-sp-val', c.sp, c.maxSp);
      this.hudPathXpBar.style.width = `${Math.max(0, Math.min(100, (c.xp / Math.max(1, c.nextXp)) * 100))}%`;
      this.hudPathXpVal.textContent = `${c.xp}/${c.nextXp}`;

      // Slot 3: Lady Elenora Llew (Dual Pistols)
      this.hudSullivanStrip.classList.remove('hidden');
      if (thirdNameEl) thirdNameEl.textContent = 'Lady Elenora Llew';
      this.hudSullivanLevel.textContent = `Lv. ${sul.level} • Dual Pistols`;
      this.hudSullivanPortrait.classList.remove('hidden');
      this.hudSullivanPortrait.src = 'assets/sprites/portrait_lady_llew.png';
      this.hudSullivanPortrait.alt = 'Lady Elenora Llew';
      this.hudSullivanPortraitVeiled.classList.add('hidden');
      this.hudNickPortrait?.classList.add('hidden');
      hawkeImg?.classList.add('hidden');
      hawkeCasualImg?.classList.add('hidden');
      this.hudSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (sul.hp / Math.max(1, sul.maxHp)) * 100))}%`;
      this.hudSullivanHpVal.textContent = `${sul.hp}/${sul.maxHp}`;
      this.hudSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (sul.mp / Math.max(1, sul.maxMp)) * 100))}%`;
      this.hudSullivanMpVal.textContent = `${sul.mp}/${sul.maxMp}`;
      updateHudSp('hud-sullivan-sp-bar', 'hud-sullivan-sp-val', sul.sp, sul.maxSp);
      const ladyXp = sul.xp ?? 0;
      const ladyNextXp = Math.max(1, sul.nextXp ?? 100);
      if (this.hudSullivanXpBar) this.hudSullivanXpBar.style.width = `${Math.max(0, Math.min(100, (ladyXp / ladyNextXp) * 100))}%`;
      if (this.hudSullivanXpVal) this.hudSullivanXpVal.textContent = `${ladyXp}/${ladyNextXp}`;
      }

      if (this.btnMap) {
        this.btnMap.classList.toggle('hidden', this.isMapDisabledInCurrentScene());
      }
      this.hudCoin.textContent = `Coin: ${s.coin}`;
      this.hudPotions.textContent = `Cordials: ${s.potions}`;
      this.hudTarotPill?.classList.add('hidden');
      const hgAccepted = this.getAcceptedQuests();
      const hgTracked = this.resolveTrackedQuest(hgAccepted);
      this.hudStoryBadge?.classList.toggle('hidden', !hgTracked.isStoryQuest);
      this.hudQuestTitle.textContent = hgTracked.title;
      this.hudQuestObjs.innerHTML = '';
      const div = document.createElement('div');
      div.className = `quest-obj${hgTracked.hudDone ? ' done' : ''}`;
      div.style.whiteSpace = 'pre-line';
      div.textContent = `${hgTracked.hudDone ? '✓' : '•'} ${hgTracked.hudObjective}`;
      this.hudQuestObjs.appendChild(div);
      this.syncHiddenWaySideQuestHud(hgAccepted);
      this.hudMasteryQuest?.classList.add('hidden');
      this.syncWhistleButton();
      return;
    }

    if (gameStore.isLlewPartyActive()) {
      orionMergedImg?.classList.add('hidden');
      hudFourthStrip?.classList.add('hidden');
      const pemAbsent = gameStore.isPembertonAbsent();
      brentRow?.classList.toggle('hidden', pemAbsent);
      const casualLlew =
        gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done') &&
        !gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear');
      const hawkeTravel = gameStore.isHawkeTravelOutfitActive();

      brentImg?.classList.add('hidden');
      pemImg?.classList.toggle('hidden', casualLlew);
      pemCasualImg?.classList.toggle('hidden', !casualLlew);
      if (brentNameEl) brentNameEl.textContent = 'Pemberton Llew';
      this.hudLevel.textContent = `Lv. ${s.level} • Dual Rapiers`;
      this.hudHpBar.style.width = `${Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100))}%`;
      this.hudHpVal.textContent = `${s.hp}/${s.maxHp}`;
      this.hudMpBar.style.width = `${Math.max(0, Math.min(100, (s.mp / Math.max(1, s.maxMp)) * 100))}%`;
      this.hudMpVal.textContent = `${s.mp}/${s.maxMp}`;
      updateHudSp('hud-sp-bar', 'hud-sp-val', s.sp, s.maxSp);
      this.hudXpBar.style.width = `${Math.max(0, Math.min(100, (s.xp / Math.max(1, s.nextXp)) * 100))}%`;
      this.hudXpVal.textContent = `${s.xp}/${s.nextXp}`;

      pathImg?.classList.add('hidden');
      orionImg?.classList.toggle('hidden', casualLlew);
      orionCasualImg?.classList.toggle('hidden', !casualLlew);
      if (pathNameEl) pathNameEl.textContent = 'Orion Llew';
      this.hudPathLevel.textContent = `Lv. ${c.level} • War Axe`;
      this.hudPathHpBar.style.width = `${Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100))}%`;
      this.hudPathHpVal.textContent = `${c.hp}/${c.maxHp}`;
      this.hudPathMpBar.style.width = `${Math.max(0, Math.min(100, (c.mp / Math.max(1, c.maxMp)) * 100))}%`;
      this.hudPathMpVal.textContent = `${c.mp}/${c.maxMp}`;
      updateHudSp('hud-path-sp-bar', 'hud-path-sp-val', c.sp, c.maxSp);
      this.hudPathXpBar.style.width = `${Math.max(0, Math.min(100, (c.xp / Math.max(1, c.nextXp)) * 100))}%`;
      this.hudPathXpVal.textContent = `${c.xp}/${c.nextXp}`;

      this.hudSullivanStrip.classList.remove('hidden');
      if (thirdNameEl) thirdNameEl.textContent = 'Hawke Llew';
      this.hudSullivanLevel.textContent = `Lv. ${sul.level} • Greatsword`;
      this.hudSullivanPortrait.classList.add('hidden');
      this.hudSullivanPortraitVeiled.classList.add('hidden');
      this.hudNickPortrait?.classList.add('hidden');
      hawkeImg?.classList.toggle('hidden', casualLlew || hawkeTravel);
      hawkeCasualImg?.classList.toggle('hidden', !casualLlew);
      hawkeTravelImg?.classList.toggle('hidden', casualLlew || !hawkeTravel);
      this.hudSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (sul.hp / Math.max(1, sul.maxHp)) * 100))}%`;
      this.hudSullivanHpVal.textContent = `${sul.hp}/${sul.maxHp}`;
      this.hudSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (sul.mp / Math.max(1, sul.maxMp)) * 100))}%`;
      this.hudSullivanMpVal.textContent = `${sul.mp}/${sul.maxMp}`;
      updateHudSp('hud-sullivan-sp-bar', 'hud-sullivan-sp-val', sul.sp, sul.maxSp);
      if (this.hudSullivanXpRow && this.hudSullivanXpBar && this.hudSullivanXpVal) {
        this.hudSullivanXpRow.classList.remove('hidden');
        const sulNextXp = sul.nextXp ?? GameStateStore.xpForNextLevel(sul.level);
        const sulXp = sul.xp ?? 0;
        this.hudSullivanXpBar.style.width = `${Math.max(0, Math.min(100, (sulXp / Math.max(1, sulNextXp)) * 100))}%`;
        this.hudSullivanXpVal.textContent = `${sulXp}/${sulNextXp}`;
      }

      if (this.btnMap) {
        this.btnMap.classList.toggle('hidden', this.isMapDisabledInCurrentScene());
      }
      this.hudCoin.textContent = `Coin: ${s.coin}`;
      this.hudPotions.textContent = `Cordials: ${s.potions}`;
      this.hudTarotPill?.classList.add('hidden');
      this.hudStoryBadge?.classList.remove('hidden');
      const llewHallEntered = gameStore.seenStoryBeats.has('llew_story_main_hall_first_entry');
      const llewBathed = gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done');
      const llewMorningReady =
        gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear') ||
        gameStore.seenStoryBeats.has('llew_story_estate_exit_unlocked');
      const llewOnSouthRoad = gameStore.seenStoryBeats.has('llew_story_on_southern_road');
      const barrierInspected = gameStore.seenStoryBeats.has('llew_story_barrier_inspected');
      const protoAccepted = gameStore.seenStoryBeats.has('llew_story_finch_prototype_accepted');
      const hasCap = gameStore.seenStoryBeats.has('llew_story_comp_capacitor');
      const hasCore = gameStore.seenStoryBeats.has('llew_story_comp_core');
      const hasCoil = gameStore.seenStoryBeats.has('llew_story_comp_coil');
      const wardBreakerCrafted = gameStore.seenStoryBeats.has('llew_story_ward_breaker_crafted');
      const barrierShattered = gameStore.seenStoryBeats.has('llew_story_barrier_shattered');
      const compCount = (hasCap ? 1 : 0) + (hasCore ? 1 : 0) + (hasCoil ? 1 : 0);
      const llewAccepted = this.getAcceptedQuests();
      const llewTracked = this.resolveTrackedQuest(llewAccepted);
      this.hudQuestTitle.textContent = llewTracked.title;
      this.hudQuestObjs.innerHTML = '';
      const div = document.createElement('div');
      div.className = 'quest-obj';
      div.style.whiteSpace = 'pre-line';
      div.textContent = `• ${llewTracked.hudObjective}`;
      this.hudQuestObjs.appendChild(div);
      this.syncHiddenWaySideQuestHud(llewAccepted);
      this.hudMasteryQuest?.classList.add('hidden');
      this.syncWhistleButton();
      return;
    }

    brentRow?.classList.remove('hidden');
    pathRow?.classList.remove('hidden');
    if (brentImg) {
      brentImg.src = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen')
        ? 'assets/sprites/portrait_brent_feathered.png'
        : 'assets/sprites/portrait_brent.png';
      brentImg.alt = 'Brent Branwen';
      brentImg.classList.remove('hidden');
    }
    pemImg?.classList.add('hidden');
    pemCasualImg?.classList.add('hidden');
    if (brentNameEl && brentNameEl.textContent !== 'Brent Branwen') {
      brentNameEl.textContent = 'Brent Branwen';
    }
    if (pathImg) {
      pathImg.src = 'assets/sprites/portrait_path.png';
      pathImg.alt = 'Path Dunning';
      pathImg.classList.remove('hidden');
    }
    orionImg?.classList.add('hidden');
    orionCasualImg?.classList.add('hidden');
    if (pathNameEl && pathNameEl.textContent !== 'Path Dunning') {
      pathNameEl.textContent = 'Path Dunning';
    }
    hawkeImg?.classList.add('hidden');
    hawkeCasualImg?.classList.add('hidden');
    hawkeTravelImg?.classList.add('hidden');

    this.hudLevel.textContent = `Lv. ${s.level} • Hunter`;
    this.hudHpBar.style.width = `${Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100))}%`;
    this.hudHpVal.textContent = `${s.hp}/${s.maxHp}`;
    this.hudMpBar.style.width = `${Math.max(0, Math.min(100, (s.mp / Math.max(1, s.maxMp)) * 100))}%`;
    this.hudMpVal.textContent = `${s.mp}/${s.maxMp}`;
    updateHudSp('hud-sp-bar', 'hud-sp-val', s.sp, s.maxSp);
    this.hudXpBar.style.width = `${Math.max(0, Math.min(100, (s.xp / Math.max(1, s.nextXp)) * 100))}%`;
    this.hudXpVal.textContent = `${s.xp}/${s.nextXp}`;

    this.hudPathLevel.textContent = `Lv. ${c.level} • Healer`;
    this.hudPathHpBar.style.width = `${Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100))}%`;
    this.hudPathHpVal.textContent = `${c.hp}/${c.maxHp}`;
    this.hudPathMpBar.style.width = `${Math.max(0, Math.min(100, (c.mp / Math.max(1, c.maxMp)) * 100))}%`;
    this.hudPathMpVal.textContent = `${c.mp}/${c.maxMp}`;
    updateHudSp('hud-path-sp-bar', 'hud-path-sp-val', c.sp, c.maxSp);
    this.hudPathXpBar.style.width = `${Math.max(0, Math.min(100, (c.xp / Math.max(1, c.nextXp)) * 100))}%`;
    this.hudPathXpVal.textContent = `${c.xp}/${c.nextXp}`;

    const mergedActive = gameStore.isMergedStoryActive();
    const nickActive = !mergedActive && gameStore.isNickActiveInParty();
    const showThirdSlot = mergedActive || q.sullivanJoined || nickActive;
    this.hudSullivanStrip.classList.toggle('hidden', !showThirdSlot);
    hudFourthStrip?.classList.toggle('hidden', !mergedActive);
    orionMergedImg?.classList.toggle('hidden', !mergedActive);

    if (mergedActive) {
      const orionData = gameStore.getMergedOrionStats();
      const hawkeData = gameStore.getMergedHawkeStats();
      if (thirdNameEl) thirdNameEl.textContent = 'Orion Llew';
      this.hudSullivanLevel.textContent = `Lv. ${orionData.level} • War Axe`;
      this.hudSullivanPortrait.classList.add('hidden');
      this.hudSullivanPortraitVeiled.classList.add('hidden');
      this.hudNickPortrait?.classList.add('hidden');
      orionMergedImg?.classList.remove('hidden');
      this.hudSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (orionData.hp / Math.max(1, orionData.maxHp)) * 100))}%`;
      this.hudSullivanHpVal.textContent = `${orionData.hp}/${orionData.maxHp}`;
      this.hudSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (orionData.mp / Math.max(1, orionData.maxMp)) * 100))}%`;
      this.hudSullivanMpVal.textContent = `${orionData.mp}/${orionData.maxMp}`;
      updateHudSp('hud-sullivan-sp-bar', 'hud-sullivan-sp-val', orionData.sp, orionData.maxSp);
      if (this.hudSullivanXpRow && this.hudSullivanXpBar && this.hudSullivanXpVal) {
        this.hudSullivanXpRow.classList.remove('hidden');
        const oNextXp = orionData.nextXp ?? GameStateStore.xpForNextLevel(orionData.level);
        const oXp = orionData.level >= 20 ? oNextXp : Math.min(oNextXp, orionData.xp ?? s.xp);
        const oPct = orionData.level >= 20 ? 100 : Math.max(0, Math.min(100, (oXp / Math.max(1, oNextXp)) * 100));
        this.hudSullivanXpBar.style.width = `${oPct}%`;
        this.hudSullivanXpVal.textContent = orionData.level >= 20 ? 'MAX' : `${oXp}/${oNextXp}`;
      }

      const fourthLevel = document.getElementById('hud-fourth-level');
      const fourthHpBar = document.getElementById('hud-fourth-hp-bar');
      const fourthHpVal = document.getElementById('hud-fourth-hp-val');
      const fourthMpBar = document.getElementById('hud-fourth-mp-bar');
      const fourthMpVal = document.getElementById('hud-fourth-mp-val');
      const fourthXpBar = document.getElementById('hud-fourth-xp-bar');
      const fourthXpVal = document.getElementById('hud-fourth-xp-val');
      if (fourthLevel) fourthLevel.textContent = `Lv. ${hawkeData.level} • Greatsword`;
      if (fourthHpBar) fourthHpBar.style.width = `${Math.max(0, Math.min(100, (hawkeData.hp / Math.max(1, hawkeData.maxHp)) * 100))}%`;
      if (fourthHpVal) fourthHpVal.textContent = `${hawkeData.hp}/${hawkeData.maxHp}`;
      if (fourthMpBar) fourthMpBar.style.width = `${Math.max(0, Math.min(100, (hawkeData.mp / Math.max(1, hawkeData.maxMp)) * 100))}%`;
      if (fourthMpVal) fourthMpVal.textContent = `${hawkeData.mp}/${hawkeData.maxMp}`;
      updateHudSp('hud-fourth-sp-bar', 'hud-fourth-sp-val', hawkeData.sp, hawkeData.maxSp);
      if (fourthXpBar && fourthXpVal) {
        const hNextXp = hawkeData.nextXp ?? GameStateStore.xpForNextLevel(hawkeData.level);
        const hXp = hawkeData.level >= 20 ? hNextXp : Math.min(hNextXp, hawkeData.xp ?? s.xp);
        const hPct = hawkeData.level >= 20 ? 100 : Math.max(0, Math.min(100, (hXp / Math.max(1, hNextXp)) * 100));
        fourthXpBar.style.width = `${hPct}%`;
        fourthXpVal.textContent = hawkeData.level >= 20 ? 'MAX' : `${hXp}/${hNextXp}`;
      }
    } else if (showThirdSlot) {
      const nameEl = thirdNameEl;
      if (nickActive) {
        if (nameEl) nameEl.textContent = 'Nick';
        this.hudSullivanLevel.textContent = `Lv. ??? • Fortune Keeper`;
        this.hudSullivanPortrait.classList.add('hidden');
        this.hudSullivanPortraitVeiled.classList.add('hidden');
        this.hudNickPortrait?.classList.remove('hidden');
      } else {
        if (nameEl) nameEl.textContent = 'Sullivan';
        const sulStarlight = gameStore.sullivanStarlightUnlocked;
        const sulVeiled = sulStarlight || gameStore.isSullivanForcedVeiled();
        this.hudSullivanLevel.textContent = sulStarlight
          ? `Lv. ${sul.level} • Astral Remnant`
          : sulVeiled
            ? `Lv. ${sul.level} • Veiled Remnant`
            : `Lv. ${sul.level} • Mystic`;
        this.hudNickPortrait?.classList.add('hidden');
        this.hudSullivanPortrait.classList.toggle('hidden', sulVeiled);
        if (sulStarlight) {
          this.hudSullivanPortraitVeiled.src = 'assets/sprites/portrait_starlight_sullivan.png';
        } else {
          this.hudSullivanPortraitVeiled.src = 'assets/sprites/portrait_sullivan_veiled.png';
        }
        this.hudSullivanPortraitVeiled.classList.toggle('hidden', !sulVeiled);
      }
      this.hudSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (sul.hp / Math.max(1, sul.maxHp)) * 100))}%`;
      this.hudSullivanHpVal.textContent = `${sul.hp}/${sul.maxHp}`;
      this.hudSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (sul.mp / Math.max(1, sul.maxMp)) * 100))}%`;
      this.hudSullivanMpVal.textContent = `${sul.mp}/${sul.maxMp}`;
      updateHudSp('hud-sullivan-sp-bar', 'hud-sullivan-sp-val', sul.sp, sul.maxSp);
      if (this.hudSullivanXpRow && this.hudSullivanXpBar && this.hudSullivanXpVal) {
        this.hudSullivanXpRow.classList.toggle('hidden', nickActive);
        if (!nickActive) {
          const sulNextXp = sul.nextXp ?? GameStateStore.xpForNextLevel(sul.level);
          const sulXp = sul.level >= 20 ? sulNextXp : Math.min(sulNextXp, sul.xp ?? s.xp);
          const sulXpPct = sul.level >= 20 ? 100 : Math.max(0, Math.min(100, (sulXp / Math.max(1, sulNextXp)) * 100));
          this.hudSullivanXpBar.style.width = `${sulXpPct}%`;
          this.hudSullivanXpVal.textContent = sul.level >= 20 ? 'MAX' : `${sulXp}/${sulNextXp}`;
        }
      }
    }

    if (this.btnMap) {
      this.btnMap.classList.toggle('hidden', this.isMapDisabledInCurrentScene());
    }

    this.hudCoin.textContent = `Coin: ${s.coin}`;
    this.hudPotions.textContent = `Cordials: ${s.potions}`;

    const activeTarot = gameStore.activeTarotPerk;
    if (this.hudTarotPill) {
      this.hudTarotPill.classList.toggle('hidden', !activeTarot);
      if (activeTarot && this.hudTarotName && this.hudTarotMeta) {
        this.hudTarotName.textContent = `✦ ${activeTarot.name}`;
        this.hudTarotMeta.textContent = `${activeTarot.perkSummary.replace(/\s*\(\d+ battles?\)/i, '')} (${activeTarot.battlesLeft}b)`;
      }
    }

    const acceptedQuests = this.getAcceptedQuests();
    const tracked = this.resolveTrackedQuest(acceptedQuests);
    this.hudStoryBadge?.classList.toggle('hidden', !tracked.isStoryQuest);
    this.hudQuestTitle.textContent = tracked.title;
    this.hudQuestObjs.innerHTML = '';
    const div = document.createElement('div');
    div.className = `quest-obj${tracked.hudDone ? ' done' : ''}`;
    div.style.whiteSpace = 'pre-line';
    div.textContent = `${tracked.hudDone ? '✓' : '•'} ${tracked.hudObjective}`;
    this.hudQuestObjs.appendChild(div);

    if (
      gameStore.crimsonDuskActive &&
      gameStore.activeSceneName === 'OverworldScene' &&
      !tracked.hudDone &&
      /\b(fenwick|gorin|halvard|gareth|vespera|rowan|tamsin|fern|warden|gatekeeper|stablemaster|villager|scout|farmer|speak with|talk to|return to|report to)\b/i.test(
        tracked.hudObjective
      ) &&
      !/\b(inn|library|manor|house|home|camp|sanctum|crypt|mansion|standing stones)\b/i.test(tracked.hudObjective)
    ) {
      const duskNote = document.createElement('div');
      duskNote.className = 'quest-obj';
      duskNote.style.color = '#f6b8b8';
      duskNote.style.fontSize = '11px';
      duskNote.style.marginTop = '4px';
      duskNote.style.lineHeight = '1.32';
      duskNote.textContent =
        '☾ Sheltering during Crimson Dusk — wait until the Dusk ends, or rest at a campfire to make it pass faster.';
      this.hudQuestObjs.appendChild(duskNote);
    }

    this.syncHiddenWaySideQuestHud(acceptedQuests);

    if (this.hudMasteryQuest && this.hudMasteryObjs) {
      const isLlewOrHearthguard = gameStore.isLlewPartyActive() || gameStore.isHearthguardPartyActive();
      const brentNeedsTrial = !isLlewOrHearthguard && gameStore.isMasteryTrialAvailable('brent');
      const pathNeedsTrial = !isLlewOrHearthguard && gameStore.isMasteryTrialAvailable('path');
      const showMasteryBox = brentNeedsTrial || pathNeedsTrial;
      this.hudMasteryQuest.classList.toggle('hidden', !showMasteryBox);
      if (showMasteryBox) {
        if (this.hudMasteryTitle) {
          this.hudMasteryTitle.textContent =
            brentNeedsTrial && pathNeedsTrial
              ? 'Level 20 Mastery Trials Available'
              : brentNeedsTrial
                ? "Brent's Level 20 Mastery Trial"
                : "Path's Level 20 Mastery Trial";
        }
        this.hudMasteryObjs.innerHTML = '';
        if (brentNeedsTrial) {
          const bDiv = document.createElement('div');
          bDiv.className = 'quest-obj';
          bDiv.textContent =
            '• Brent: Spar Marshal Dunstan at the Hunter Base Camp (South Road) — or visit Instructor Gareth in Briarhollow';
          this.hudMasteryObjs.appendChild(bDiv);
        } else if (gameStore.hasCompletedMasteryTrial('brent')) {
          const bDone = document.createElement('div');
          bDone.className = 'quest-obj done';
          bDone.textContent = "✓ Brent's Mastery Trial complete";
          this.hudMasteryObjs.appendChild(bDone);
        }
        if (pathNeedsTrial) {
          const pDiv = document.createElement('div');
          pDiv.className = 'quest-obj';
          pDiv.style.marginTop = this.hudMasteryObjs.childElementCount > 0 ? '3px' : '0';
          pDiv.textContent =
            '• Path: Seek Wyndham\'s blessing at the Statue of Wyndham in Briarhollow Village';
          this.hudMasteryObjs.appendChild(pDiv);
        } else if (gameStore.hasCompletedMasteryTrial('path')) {
          const pDone = document.createElement('div');
          pDone.className = 'quest-obj done';
          pDone.style.marginTop = this.hudMasteryObjs.childElementCount > 0 ? '3px' : '0';
          pDone.textContent = "✓ Path's Mastery Trial complete";
          this.hudMasteryObjs.appendChild(pDone);
        }
      }
    }

    this.syncWhistleButton();
  }

  private syncHiddenWaySideQuestHud(acceptedQuests: QuestJournalEntry[]): void {
    if (!this.hudHiddenWaySideQuest || !this.hudHiddenWaySideObjs) return;
    const isInHiddenWay =
      gameStore.activeSceneName.startsWith('PrototypeRealmScene:cloister_') ||
      gameStore.activeSceneName.startsWith('PrototypeRealmScene:cloister2_');
    const hiddenWaySideIds = new Set([
      'cloister_vigil_echoes',
      'cloister_chime_shrine',
      'cloister2_oath_lanterns',
    ]);
    const activeSideQuests = isInHiddenWay
      ? acceptedQuests.filter((q) => hiddenWaySideIds.has(q.id) && !q.completed)
      : [];

    if (activeSideQuests.length === 0) {
      this.hudHiddenWaySideQuest.classList.add('hidden');
      return;
    }

    this.hudHiddenWaySideQuest.classList.remove('hidden');
    this.hudHiddenWaySideObjs.innerHTML = '';

    if (activeSideQuests.length === 1) {
      const q = activeSideQuests[0];
      if (this.hudHiddenWaySideTitle) {
        this.hudHiddenWaySideTitle.textContent = q.title;
        this.hudHiddenWaySideTitle.classList.remove('hidden');
      }
      const obj = document.createElement('div');
      obj.className = 'quest-obj';
      obj.style.whiteSpace = 'pre-line';
      obj.textContent = `• ${q.hudObjective}`;
      this.hudHiddenWaySideObjs.appendChild(obj);
    } else {
      if (this.hudHiddenWaySideTitle) {
        this.hudHiddenWaySideTitle.textContent = '';
        this.hudHiddenWaySideTitle.classList.add('hidden');
      }
      for (const q of activeSideQuests) {
        const entry = document.createElement('div');
        entry.className = 'hidden-way-side-entry';
        const titleEl = document.createElement('div');
        titleEl.className = 'hidden-way-side-entry-title';
        titleEl.textContent = q.title;
        const objEl = document.createElement('div');
        objEl.className = 'quest-obj';
        objEl.style.whiteSpace = 'pre-line';
        objEl.textContent = `• ${q.hudObjective}`;
        entry.appendChild(titleEl);
        entry.appendChild(objEl);
        this.hudHiddenWaySideObjs.appendChild(entry);
      }
    }
  }

  private syncWhistleButton(): void {
    if (!this.btnWhistle) return;
    const ownsMount = gameStore.hasAnyMount();
    const inOverworld = gameStore.activeSceneName === 'OverworldScene';
    const inSouthernRoad = gameStore.activeSceneName === 'SouthernRoadScene';
    const inSouthernCoast = gameStore.activeSceneName === 'SouthernCoastScene';
    const canWhistle =
      (ownsMount && (inOverworld || inSouthernRoad || inSouthernCoast)) ||
      ((inSouthernRoad || inSouthernCoast) && !gameStore.seenStoryBeats.has('southern_road_horses_whistled'));
    this.btnWhistle.classList.toggle('hidden', !canWhistle);
  }

  private getAcceptedQuests(): QuestJournalEntry[] {
    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;
    const llewOvercome =
      Boolean(q.hawkeDefeated && q.orionDefeated && q.pembertonDefeated) || Boolean(q.llewAmbushCleared);

    const list: QuestJournalEntry[] = [];

    if (gameStore.isRedStoryActive()) {
      list.push({
        id: 'main',
        title: 'Beneath the Crimson Dusk',
        isStoryQuest: true,
        hudObjective: 'Explore The Sunken Starwell and find the source of the Crimson Dusk disruption',
        hudDone: false,
        completed: false,
        badgeText: 'Sunken Starwell',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml:
          'Under a permanent <strong>Crimson Dusk</strong>, <strong>Brent, Path, and Nick</strong> set out from Gray’s Stronghold toward <strong>The Sunken Starwell</strong> in the northeast to uncover what is tearing the Veil apart while the barrier holds.',
      });
    }

    // The Hidden Way — Part 2 (Hearthguard Trio: Sullivan, Pemberton & Lady Llew)
    const inHiddenWayPart2 =
      gameStore.isHearthguardPartyActive() &&
      (gameStore.activeSceneName.startsWith('PrototypeRealmScene:cloister2_') ||
        seen.has('stronghold_part2_cloister_unlocked'));
    if (inHiddenWayPart2) {
      const p2LanternsLit =
        (seen.has('cloister2_oath_lantern_1_lit') ? 1 : 0) +
        (seen.has('cloister2_oath_lantern_2_lit') ? 1 : 0) +
        (seen.has('cloister2_oath_lantern_3_lit') ? 1 : 0);
      const p2LanternsRemaining = 3 - p2LanternsLit;
      const p2GrayDone =
        seen.has('cloister2_gray_defeated') || gameStore.defeatedSpawnIds.has('cloister2_boss_younger_gray');
      const p2NickDone =
        seen.has('cloister2_nick_defeated') || gameStore.defeatedSpawnIds.has('cloister2_boss_younger_nick');
      const p2BossesCleared = (p2GrayDone ? 1 : 0) + (p2NickDone ? 1 : 0);
      const p2BossesRemaining = 2 - p2BossesCleared;

      const p2HudObjective =
        p2LanternsRemaining > 0
          ? `Light Oath Lanterns: ${p2LanternsLit}/3 (${p2LanternsRemaining} left) • Bosses: ${p2BossesRemaining} remaining`
          : p2BossesRemaining > 0
            ? `Oath Lanterns Lit (3/3)! Defeat ${p2BossesRemaining} ${p2BossesRemaining === 1 ? 'Boss' : 'Bosses'} (${p2BossesCleared}/2)`
            : 'Both Northern Seals claimed! Unlock the Central Chamber from the south threshold';

      const p2BadgeText =
        p2LanternsRemaining > 0
          ? `${p2LanternsLit}/3 Lanterns • ${p2BossesRemaining} Bosses`
          : p2BossesRemaining > 0
            ? `${p2BossesRemaining} ${p2BossesRemaining === 1 ? 'Boss' : 'Bosses'} Remaining`
            : 'Central Chamber Unsealed';

      list.push({
        id: 'main',
        title: 'The Hidden Way Part 2',
        isStoryQuest: true,
        hudObjective: p2HudObjective,
        hudDone: false,
        completed: false,
        badgeText: p2BadgeText,
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml:
          `<strong>Sullivan, Pemberton, and Lady Llew</strong> descend through the northern wing of <strong>The Hidden Way (Part 2)</strong>. ` +
          `Kindle all 3 <strong>Oath Lanterns</strong> (<strong>${p2LanternsLit}/3</strong> lit — Stronghold Descent, Northern Echo Gallery, and Southern Vigil Atrium) ` +
          `to unlock and defeat both Northern Echo bosses—<strong>Graham Greaves</strong> and <strong>Niklas Fenn</strong> (<strong>${p2BossesRemaining} remaining</strong>)—and unseal the <strong>Central Chamber</strong>.`,
      });
    } else if (gameStore.isMergedStoryActive()) {
      const cloisterEntered =
        seen.has('cloister_hidden_way_entered') ||
        gameStore.activeSceneName.startsWith('PrototypeRealmScene:cloister_');
      const cloisterSealsLit =
        (seen.has('cloister_seal_scriptorium_lit') ? 1 : 0) +
        (seen.has('cloister_seal_west_reliquary_lit') ? 1 : 0) +
        (seen.has('cloister_seal_east_choir_lit') ? 1 : 0);
      const cloisterSealsRemaining = 3 - cloisterSealsLit;
      const cloisterHadrianDone =
        seen.has('cloister_hadrian_defeated') || gameStore.defeatedSpawnIds.has('cloister_boss_ser_hadrian');
      const cloisterLinnetDone =
        seen.has('cloister_linnet_defeated') || gameStore.defeatedSpawnIds.has('cloister_boss_sister_linnet');
      const cloisterBossesCleared = (cloisterHadrianDone ? 1 : 0) + (cloisterLinnetDone ? 1 : 0);
      const cloisterBossesRemaining = 2 - cloisterBossesCleared;

      const hudObjective = cloisterEntered
        ? cloisterSealsRemaining > 0
          ? `Kindle First Vigil Seals: ${cloisterSealsLit}/3 (${cloisterSealsRemaining} left) • Bosses: ${cloisterBossesRemaining} remaining`
          : cloisterBossesRemaining > 0
            ? `Vigil Seals Lit (3/3)! Defeat ${cloisterBossesRemaining} ${cloisterBossesRemaining === 1 ? 'Boss' : 'Bosses'} (${cloisterBossesCleared}/2)`
            : 'Both First Vigil Seals claimed! Approach the Central Chamber doors in the Atrium'
        : "Search around Gray's Seaward Stronghold for a secret entrance (Brent, Path, Orion & Hawke)";

      const badgeText = cloisterEntered
        ? cloisterSealsRemaining > 0
          ? `${cloisterSealsLit}/3 Seals • ${cloisterBossesRemaining} Bosses`
          : cloisterBossesRemaining > 0
            ? `${cloisterBossesRemaining} ${cloisterBossesRemaining === 1 ? 'Boss' : 'Bosses'} Remaining`
            : 'Central Chamber Unsealed'
        : 'United Party • 4 Heroes';

      const descHtml = cloisterEntered
        ? `Beneath <strong>Gray's Seaward Stronghold</strong> lies <strong>The Sunken Cloister of Echoes (The Hidden Way)</strong>. Awaken all 3 <strong>First Vigil Seals</strong> (<strong>${cloisterSealsLit}/3</strong> lit — Entry Scriptorium, Western Vigil Reliquary, and Eastern Choir Alcove) to unseal and defeat both guardian bosses (<strong>Ser Hadrian</strong> & <strong>Sister Linnet</strong>, <strong>${cloisterBossesRemaining} remaining</strong>) and open the Central Chamber.`
        : 'United at last outside the unsealed gates of <strong>Gray\'s Seaward Stronghold</strong>, <strong>Brent, Path, Orion, and Hawke</strong> have joined forces as a four-man party! Rather than marching straight through the front doors into an ambush, search around the cliffs and perimeter of the Stronghold for a <strong>secret entrance</strong>.';

      list.push({
        id: 'main',
        title: "Gray's Seaward Stronghold • The Hidden Way",
        isStoryQuest: true,
        hudObjective,
        hudDone: false,
        completed: false,
        badgeText,
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml,
      });

      // Side Quest 1: Echoes of the First Vigil (Hidden Way Part 1)
      if (seen.has('cloister_vigil_echoes_started') || seen.has('cloister_vigil_echoes_complete')) {
        const seal1 = seen.has('cloister_seal_scriptorium_lit');
        const seal2 = seen.has('cloister_seal_west_reliquary_lit');
        const seal3 = seen.has('cloister_seal_east_choir_lit');
        const sealsLit = (seal1 ? 1 : 0) + (seal2 ? 1 : 0) + (seal3 ? 1 : 0);
        const complete = seen.has('cloister_vigil_echoes_complete');
        list.push({
          id: 'cloister_vigil_echoes',
          title: 'Echoes of the First Vigil',
          isStoryQuest: false,
          hudObjective: complete
            ? 'Claimed the First Vigil Memory Signet at the South Entry Reliquary'
            : sealsLit >= 3
              ? 'All 3 Vigil Seals awakened! Return to the Reliquary in the South Entry Colonnade'
              : `Awaken Hidden Vigil Seals across the Cloister side rooms (${sealsLit}/3)`,
          hudDone: complete,
          completed: complete,
          badgeText: complete ? 'Complete ✓' : sealsLit >= 3 ? 'Return to Reliquary!' : `Seals ${sealsLit}/3`,
          badgeClass: complete || sealsLit >= 3 ? 'done' : 'lead',
          descHtml: complete
            ? 'You awakened all three First Vigil Seals across the Cloister side wings and claimed the <strong>First Vigil Memory Signet</strong>.'
            : `Inspect and awaken the three hidden First Vigil Seals across the Cloister's side rooms: <strong>Sunken Scriptorium</strong> (${seal1 ? 'Lit ✓' : 'Unlit'}), <strong>Western Vigil Reliquary</strong> (${seal2 ? 'Lit ✓' : 'Unlit'}), and <strong>Eastern Choir Alcove</strong> (${seal3 ? 'Lit ✓' : 'Unlit'}).<br><strong>Reward:</strong> First Vigil Memory Signet &amp; Party XP`,
        });
      }

      // Side Quest 2: Chimes of the Sunken Choir (Ancient Resonance Shrine Puzzle)
      if (seen.has('cloister_chime_shrine_discovered') || seen.has('cloister_chime_shrine_solved')) {
        const solved = seen.has('cloister_chime_shrine_solved');
        list.push({
          id: 'cloister_chime_shrine',
          title: 'Chimes of the Sunken Choir',
          isStoryQuest: false,
          hudObjective: solved
            ? 'Attuned the Ancient Resonance Shrine and claimed the Locket of the Unbroken Oath'
            : 'Attune the three silver oath-chimes at the Resonance Shrine (Lantern Gallery)',
          hudDone: solved,
          completed: solved,
          badgeText: solved ? 'Complete ✓' : 'Puzzle Shrine',
          badgeClass: solved ? 'done' : 'lead',
          descHtml: solved
            ? 'You attuned the First Vigil\'s three oath-chimes (Steel, Lantern, Mercy), earning the Choir\'s restorative blessing and the <strong>Locket of the Unbroken Oath</strong>.'
            : 'In the <strong>Lantern Gallery</strong> east of the South Entry Colonnade stands an ancient resonance shrine. Read the Choir Oath Inscription nearby and strike the three silver chimes in the true First Vigil order.<br><strong>Reward:</strong> Locket of the Unbroken Oath &amp; Full Party Restoration',
        });
      }

      return list;
    }

    // L Story Branch Main Story Quest: "House & Honor"
    if (gameStore.isLlewPartyActive()) {
      const llewHallEntered = seen.has('llew_story_main_hall_first_entry');
      const llewBathed = seen.has('llew_story_bathing_chambers_done');
      const llewMorningReady =
        seen.has('llew_story_morning_adventure_wear') || seen.has('llew_story_estate_exit_unlocked');
      const llewOnSouthRoad = seen.has('llew_story_on_southern_road');
      const barrierInspected = seen.has('llew_story_barrier_inspected');
      const protoAccepted = seen.has('llew_story_finch_prototype_accepted');
      const hasCap = seen.has('llew_story_comp_capacitor');
      const hasCore = seen.has('llew_story_comp_core');
      const hasCoil = seen.has('llew_story_comp_coil');
      const wardBreakerCrafted = seen.has('llew_story_ward_breaker_crafted');
      const barrierShattered = seen.has('llew_story_barrier_shattered');
      const compCount = (hasCap ? 1 : 0) + (hasCore ? 1 : 0) + (hasCoil ? 1 : 0);

      const cavernProg = getPrototypeRealmEnemyProgress('sagehollow_vault');
      const hollowProg = getPrototypeRealmEnemyProgress('briarwood_hollow');
      const ruinProg = getPrototypeRealmEnemyProgress('mossveil_catacomb');

      const courierMet = seen.has('llew_story_courier_callum_met');
      const brawlWon = seen.has('llew_story_saltport_brawl_won');
      const brawlLostLock = seen.has('llew_story_saltport_brawl_active_lock');
      const mapRecovered = seen.has('llew_story_dispatch_recovered') || brawlWon || brawlLostLock;
      const pemTaken = gameStore.isPembertonAbsent();
      const owenConfirmed = seen.has('llew_owen_stronghold_confirmed');

      const llewHudObjective = !llewHallEntered
        ? 'Enter the Llew Mansion Main Hall and decide what to do next'
        : !llewBathed
          ? 'Ascend to the Upper Foyer and clean up in the Bathing Chambers'
          : !llewMorningReady
            ? 'Gather in the library to discuss what to do next'
            : !llewOnSouthRoad
              ? 'Head out on the road through the estate gates'
              : !barrierInspected
                ? 'Inspect the shimmering violet barrier at the Southern Pass'
                : !protoAccepted
                  ? 'Ask Finch Branwen at the Branwen Home for help breaking the barrier'
                  : !hasCap
                    ? cavernProg.allCleared
                      ? 'Step 1/3 — Sagehollow Cavern cleared! Collect the Aether-Quartz Capacitor in the Sanctum'
                      : `Step 1/3 — Sagehollow Cavern\nDefeat Normal Enemies: ${cavernProg.normalRemaining}\nBoss: ${cavernProg.bossRemaining}`
                    : !hasCore
                      ? hollowProg.allCleared
                        ? 'Step 2/3 — Briarwood Overgrown Hollow cleared! Collect the Verdant Resonance Core in the Sanctum'
                        : `Step 2/3 — Briarwood Overgrown Hollow\nDefeat Normal Enemies: ${hollowProg.normalRemaining}\nBoss: ${hollowProg.bossRemaining}`
                      : !hasCoil
                        ? ruinProg.allCleared
                          ? 'Step 3/3 — Mossveil Sunken Ruin cleared! Collect the Null-Silver Tuning Coil in the Sanctum'
                          : `Step 3/3 — Mossveil Sunken Ruin\nDefeat Normal Enemies: ${ruinProg.normalRemaining}\nBoss: ${ruinProg.bossRemaining}`
                        : !wardBreakerCrafted
                          ? 'Return to Finch Branwen with all 3 components to craft the Ward-Breaker'
                          : !barrierShattered
                            ? "Shatter the violet barrier at the Southern Pass with Finch's Ward-Breaker"
                            : !courierMet
                              ? "Find and speak with Pemberton's courier Davin along the northern coastal road"
                              : !mapRecovered
                                ? 'Head to The Salted Anchor tavern in Saltport Harbor to confront the pirate boss'
                                : !pemTaken
                                  ? brawlWon
                                    ? 'Follow the stolen map northeast to The Sunken Starwell (Lv. 18–20)'
                                    : 'Follow the stolen map northeast to The Sunken Starwell (or rematch Garrick at The Salted Anchor)'
                                  : !owenConfirmed
                                    ? 'Return to Harbor Master Owen in Saltport Harbor and ask about Gray\'s stronghold'
                                    : "Head to Gray's Seaward Stronghold along the eastern cliffs of the Southern Coastlands";

      const llewDescHtml = !llewHallEntered
        ? 'Emerging from the ivy-draped cellar exit onto the <strong>Llew Estate</strong> grounds, <strong>Pemberton, Orion, and Hawke</strong> must regroup inside the <strong>Main Hall</strong> and decide their next move to rescue <strong>Mother</strong> from <strong>Lord Greaves</strong>.'
        : !llewBathed
          ? 'Inside the Main Hall, <strong>Hawke</strong> convinced <strong>Pemberton</strong> and <strong>Orion</strong> to wash off the cellar grime and clear their heads before riding out. Ascend the grand staircase to the <strong>Upper Foyer</strong> and visit the <strong>Bathing Chambers</strong>.'
          : !llewMorningReady
            ? 'Cleaned up in casual noblewear, <strong>Pemberton, Orion, and Hawke</strong> are gathering in the <strong>Ornate Plush Library</strong> to discuss what to do next and plan how to rescue <strong>Mother</strong>.'
            : !llewOnSouthRoad
              ? 'Morning light breaks over House Llew. Dressed for travel with <strong>Sovereign, Ironwood, and Cinder</strong> waiting outside, head out on the road through the <strong>Wrought-Iron Crest Gate</strong>.'
              : !barrierInspected
                ? 'On the <strong>Southern Road</strong>, a shimmering violet barrier seals the <strong>Southern Pass</strong> leading to the Tidal Coastlands. Ride south and inspect the barrier at the gate.'
                : !protoAccepted
                  ? 'After inspecting the violet barrier at the Southern Pass, <strong>Hawke</strong> suggested visiting <strong>Finch Branwen</strong> in her bedroom workshop at the <strong>Branwen Home</strong> (east off the Southern Road) for an engineering solution.'
                  : !hasCap
                    ? `<strong>Step 1 of 3 — Sagehollow Cavern (Lv. 10–11):</strong> Defeat all normal enemies to unlock the Sanctum boss, then vanquish the guardian (defeated foes will not respawn).<br><strong>Defeat Normal Enemies: ${cavernProg.normalRemaining}<br>Boss: ${cavernProg.bossRemaining}</strong><br>Once cleared, collect the <strong>Aether-Quartz Capacitor</strong> in the Sanctum.`
                    : !hasCore
                      ? `<strong>Step 2 of 3 — Briarwood Overgrown Hollow (Lv. 12–14):</strong> With the Aether-Quartz Capacitor secured, clear all normal enemies to unlock the Sanctum boss, then vanquish the guardian (defeated foes will not respawn) to reveal the <strong>Verdant Resonance Core</strong> in the Sanctum.<br><strong>Defeat Normal Enemies: ${hollowProg.normalRemaining}<br>Boss: ${hollowProg.bossRemaining}</strong>`
                      : !hasCoil
                        ? `<strong>Step 3 of 3 — Mossveil Sunken Ruin (Lv. 14–16):</strong> With two components recovered, clear all normal enemies to unlock the Sanctum boss, then vanquish the guardian (defeated foes will not respawn) to reveal the <strong>Null-Silver Tuning Coil</strong> in the Sanctum.<br><strong>Defeat Normal Enemies: ${ruinProg.normalRemaining}<br>Boss: ${ruinProg.bossRemaining}</strong>`
                        : !wardBreakerCrafted
                          ? 'With all three components secured, return to <strong>Finch Branwen</strong> in her bedroom at the <strong>Branwen Home</strong> so she can craft the Ward-Breaker Prototype.'
                          : !barrierShattered
                            ? 'Armed with <strong>Finch\'s Ward-Breaker Prototype</strong>, ride back to the <strong>Southern Pass</strong> and shatter the shimmering violet barrier blocking the road to the Tidal Coastlands!'
                            : !courierMet
                              ? 'The violet barrier lies shattered and the coastal pass stands open! Ride south through the <strong>Southern Pass</strong> into the <strong>Southern Coastlands (Tidal area)</strong> toward <strong>Saltport Harbor</strong>.'
                              : !mapRecovered
                                ? 'Along the coastal road, the Llew brothers found Pemberton\'s wounded courier <strong>Davin</strong>, who revealed that the pirate boss out of <strong>Saltport Harbor</strong> ambushed him and stole the information he was sent to find. Head directly to <strong>The Salted Anchor</strong> tavern in <strong>Saltport Harbor</strong> (marked on your World Map and golden compass) to confront the pirate boss and recover the stolen map!'
                                : !pemTaken
                                  ? brawlWon
                                    ? 'Hawke lifted the stolen map right off <strong>Captain Brinehook Garrick</strong>, and Orion routed Garrick and his crew from <strong>The Salted Anchor</strong>, freeing Saltport Harbor! Regrouped north of town, the brothers charted the map\'s bearings northeast to <strong>The Sunken Starwell (Lv. 18–20)</strong>.'
                                    : 'Hawke successfully pickpocketed the stolen map from <strong>Captain Brinehook Garrick</strong> and escaped out the tavern window with Pemberton while Orion held the line! Regrouped north of Saltport Harbor, the brothers charted the map\'s bearings northeast to <strong>The Sunken Starwell (Lv. 18–20)</strong>—and you can return to <strong>The Salted Anchor</strong> anytime to rematch Garrick and free the harbor.'
                                  : !owenConfirmed
                                    ? 'Inside <strong>The Sunken Starwell</strong>, the medallion proved to be <strong>The Gifting</strong> itself, transforming Pemberton in crimson magic before <strong>Lord Greaves</strong> teleported him away to his stronghold. Shaken but unbroken, <strong>Orion and Hawke</strong> are returning to <strong>Harbor Master Owen</strong> in <strong>Saltport Harbor</strong> to ask about Gray\'s stronghold along the coast.'
                                    : '<strong>Harbor Master Owen</strong> confirmed that people have spotted a man matching <strong>Gray\'s</strong> description along the beaches near a strange, heavily warded structure no one has been able to enter. Head east along the <strong>Southern Coastlands</strong> to <strong>Gray\'s Seaward Stronghold</strong> to find a way past the barrier and reclaim <strong>Pemberton</strong> and <strong>Mother</strong>.';

      list.push({
        id: 'main',
        title: getStoryQuestTitle(q, seen, gameStore.activePartyBranch),
        isStoryQuest: true,
        hudObjective: llewHudObjective,
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml: llewDescHtml,
      });

      if (protoAccepted) {
        list.push({
          id: 'llew_chapter_house_honor',
          title: 'House & Honor',
          isStoryQuest: true,
          hudObjective: 'Regrouped at the estate and rode south to investigate the pass',
          hudDone: true,
          completed: true,
          badgeText: 'Complete ✓',
          badgeClass: 'done',
          extraCardClass: 'sullivan-warrant',
          descHtml:
            'Escaped the estate cellars, regrouped inside the Main Hall and library, rode out along the road south, and traced the sealed pass to a workshop engineering lead.',
        });
      }
      if (barrierShattered) {
        list.push({
          id: 'llew_chapter_barrier_prototype',
          title: 'The Barrier & Prototype',
          isStoryQuest: true,
          hudObjective: 'Recovered all 3 prototype components and opened the southern pass',
          hudDone: true,
          completed: true,
          badgeText: 'Complete ✓',
          badgeClass: 'done',
          extraCardClass: 'sullivan-warrant',
          descHtml:
            'Recovered the Aether-Quartz Capacitor, Verdant Resonance Core, and Null-Silver Tuning Coil, assembled the Ward-Breaker Prototype, and shattered the seal blocking the coastal pass.',
        });
      }
      if (courierMet) {
        list.push({
          id: 'llew_chapter_road_saltport',
          title: 'Road to Saltport Harbor',
          isStoryQuest: true,
          hudObjective: 'Crossed into the Southern Coastlands and found the wounded courier Davin',
          hudDone: true,
          completed: true,
          badgeText: 'Complete ✓',
          badgeClass: 'done',
          extraCardClass: 'sullivan-warrant',
          descHtml:
            'Crossed the unsealed Southern Pass into the Tidal Coastlands and aided Pemberton\'s wounded courier Davin, learning that the pirate boss at The Salted Anchor stole the artifact map.',
        });
      }
      if (mapRecovered) {
        list.push({
          id: 'llew_chapter_salted_anchor',
          title: 'The Salted Anchor',
          isStoryQuest: true,
          hudObjective: brawlWon
            ? 'Pickpocketed the map from Captain Garrick and routed his crew from The Salted Anchor'
            : 'Pickpocketed the map from Captain Garrick while Orion held the line at The Salted Anchor',
          hudDone: true,
          completed: true,
          badgeText: 'Complete ✓',
          badgeClass: 'done',
          extraCardClass: 'sullivan-warrant',
          descHtml: brawlWon
            ? 'Confronted Captain Brinehook Garrick inside The Salted Anchor, lifted the stolen map with Hawke\'s sleight of hand, and cleared the pirates out of Saltport Harbor in Orion\'s solo tavern brawl.'
            : 'Confronted Captain Brinehook Garrick inside The Salted Anchor, lifted the stolen map with Hawke\'s sleight of hand, and escaped with the map while Orion held off Garrick\'s crew. (Return to The Salted Anchor anytime for a rematch!)',
        });
      }
    } else {
    // 1. Main Story Quest (always accepted from the start)
    if (seen.has('jail_break_branch_brent_path') || seen.has('branwen_home_welcome_seen')) {
      const arrivedHome = seen.has('branwen_home_welcome_seen');
      const feastDone = seen.has('branwen_home_feast_done');
      const nickBellsHeard = seen.has('branwen_home_nick_bells_heard');
      const nickLawnTalkDone = seen.has('branwen_home_nick_lawn_talk_done');
      const nightMeetingActive = seen.has('branwen_home_night_meeting_active');
      const nightStoryDone = seen.has('branwen_home_nick_night_story_done');
      const morningFarewellsActive = seen.has('branwen_home_morning_farewells_active');
      const momDone = seen.has('branwen_home_farewell_mom_done');
      const dadDone = seen.has('branwen_home_farewell_dad_done');
      const finchDone = seen.has('branwen_home_farewell_finch_done');
      const farewellCount = (momDone ? 1 : 0) + (dadDone ? 1 : 0) + (finchDone ? 1 : 0);
      const allFarewellsDone = morningFarewellsActive && farewellCount === 3;
      const nickMorningCartDone = seen.has('branwen_home_nick_morning_cart_talk_done');
      const whistlePrompted = seen.has('southern_road_whistle_prompted');
      const horsesWhistled = seen.has('southern_road_horses_whistled');
      const scoutAccepted = seen.has('sr_missing_scout_accepted');
      const scoutClue1 = seen.has('sr_scout_clue_1_found');
      const scoutClue2 = seen.has('sr_scout_clue_2_found');
      const scoutClue3 = seen.has('sr_scout_clue_3_found');
      const scoutRescued = seen.has('sr_missing_scout_rescued');
      const sanctuaryUnsealed = seen.has('sr_sanctuary_unsealed');
      const sentinelDefeated = seen.has('sr_sanctuary_sentinel_defeated');
      const sanctuaryClueFound = seen.has('sr_sanctuary_clue_found');
      const vigilHauntVisited = seen.has('sr_vigil_haunt_visited');
      const echoIds = [
        'sanctuary_echo_1',
        'sanctuary_echo_2',
        'sanctuary_echo_3',
        'sanctuary_echo_4',
        'sanctuary_echo_5',
      ];
      const echoCount = echoIds.filter((id) => seen.has(id)).length;
      const remainingNames: string[] = [];
      if (!momDone) remainingNames.push('Mom');
      if (!dadDone) remainingNames.push('Dad');
      if (!finchDone) remainingNames.push('Finch');

      const finchFieldTestStarted = seen.has('sr_finch_field_test_started');
      const finchFieldTestDone = seen.has('sr_finch_field_test_done');
      const coastWaystonesUnbound =
        (seen.has('coast_ward_west') ? 1 : 0) +
        (seen.has('coast_ward_east') ? 1 : 0) +
        (seen.has('coast_ward_south') ? 1 : 0);
      const coastStrongholdUnsealed = seen.has('coast_stronghold_unsealed');
      const coastParleySeen = seen.has('coast_all_waystones_parley_seen') || coastWaystonesUnbound >= 3;
      const coastReached = seen.has('sr_coast_reached') || gameStore.activeSceneName === 'SouthernCoastScene';

      const mergedActive = gameStore.isMergedStoryActive();
      const cloisterEntered = seen.has('cloister_hidden_way_entered');
      const cloisterNormalIds = [
        'cloister_colonnade_warden',
        'cloister_colonnade_wisp',
        'cloister_west_echoblade',
        'cloister_west_warden',
        'cloister_east_wisp',
        'cloister_east_echoblade',
      ];
      const cloisterNormalCleared = cloisterNormalIds.filter((id) => gameStore.defeatedSpawnIds.has(id)).length;
      const cloisterNormalRemaining = cloisterNormalIds.length - cloisterNormalCleared;
      const cloisterHadrianDone =
        seen.has('cloister_hadrian_defeated') || gameStore.defeatedSpawnIds.has('cloister_boss_ser_hadrian');
      const cloisterLinnetDone =
        seen.has('cloister_linnet_defeated') || gameStore.defeatedSpawnIds.has('cloister_boss_sister_linnet');
      const cloisterBossesCleared = (cloisterHadrianDone ? 1 : 0) + (cloisterLinnetDone ? 1 : 0);
      const cloisterBossesRemaining = 2 - cloisterBossesCleared;

      const storyTitle = cloisterEntered || mergedActive
        ? 'The Hidden Way'
        : coastParleySeen && finchFieldTestDone
          ? 'A Quiet Parley'
          : finchFieldTestDone
            ? 'Shattering the Seaward Wards'
            : finchFieldTestStarted
              ? "Finch's Field Test"
              : sanctuaryClueFound
                ? 'First Vigil Lantern'
                : scoutRescued
                  ? 'Echoes of the Fallen'
                  : scoutAccepted
                    ? 'Missing Scout Patrol'
                    : nickMorningCartDone
                      ? 'A New Road Ahead'
                      : 'Home Sweet Home';

      const cloisterHudObjective =
        cloisterNormalRemaining > 0
          ? `Clear The Hidden Way: ${cloisterNormalRemaining} ${cloisterNormalRemaining === 1 ? 'Enemy' : 'Enemies'} & ${cloisterBossesRemaining} First Vigil ${cloisterBossesRemaining === 1 ? 'Boss' : 'Bosses'} left (${cloisterHadrianDone ? 'Ser Hadrian ✓' : 'Ser Hadrian'}, ${cloisterLinnetDone ? 'Sister Linnet ✓' : 'Sister Linnet'})`
          : cloisterBossesRemaining > 0
            ? `Defeat the First Vigil Bosses (${cloisterBossesCleared}/2): ${!cloisterHadrianDone ? 'Ser Hadrian (West Nave)' : ''}${!cloisterHadrianDone && !cloisterLinnetDone ? ' & ' : ''}${!cloisterLinnetDone ? 'Sister Linnet (East Nave)' : ''}`
            : 'Both First Vigil Seals claimed! Approach the Central Chamber doors in the Atrium';

      const storyHudObjective = cloisterEntered
        ? cloisterHudObjective
        : mergedActive
          ? 'Search the eastern cliffs near Gray\'s Seaward Stronghold for the Hidden Cliffside Crevice'
          : scoutRescued
        ? finchFieldTestDone
          ? coastStrongholdUnsealed
            ? 'Enter Gray\'s Seaward Stronghold as Nick to speak with Gray one-on-one'
            : coastWaystonesUnbound >= 3
              ? 'The warding is down! Approach Gray\'s Seaward Stronghold doors so Nick can enter alone'
              : coastReached
                ? !seen.has('coast_ward_west')
                  ? `Unbind the Westcliff Tidal Waystone & clear Wreckshore Graveyard (${coastWaystonesUnbound}/3)`
                  : !seen.has('coast_ward_east')
                    ? `Follow the compass to the Eastcove Tidal Waystone & clear Tideglass Grotto (${coastWaystonesUnbound}/3)`
                    : `Follow the compass to the Galebreak Headland Waystone & clear Stormwatch Sea-Keep (${coastWaystonesUnbound}/3)`
                : 'Cross the unlocked Southern Pass into the Southern Coastlands to pursue Gray'
          : vigilHauntVisited
            ? finchFieldTestStarted
              ? 'Test Finch\'s Clockwork Ward-Compass at the Dusk-touched anomaly on the Southern Road'
              : 'Head south along the Southern Road toward the pass (watch for a Branwen estate courier)'
            : sanctuaryClueFound
              ? 'Visit the First Vigil Lantern Cairn (NE Southern Road) to hear Nick\'s tale & trace Gray\'s route south'
              : sentinelDefeated
                ? 'Inspect Gray\'s Sealed Amber Folio on the Inner Archive Rotunda dais'
                : sanctuaryUnsealed
                  ? `Explore the Memory-Woven Sanctuary (${echoCount}/5 Echoes) & confront the Sentinel`
                  : 'Follow Nick to unseal the hidden Memory-Woven Sanctuary in the southern hills'
        : scoutAccepted
          ? !scoutClue1
            ? 'Investigate the scout satchel near the Mossy Stone Circle (Clue 1/3)'
            : !scoutClue2
              ? 'Follow the trail to the Ruined Watchtower lantern (Clue 2/3)'
              : !scoutClue3
                ? 'Track the crimson-gold residue to the Scorched Wardstones (Clue 3/3)'
                : 'Rescue cornered Scout Aldric in the south-east rocky hollow'
          : horsesWhistled
            ? 'Visit Hunter Base Camp on the Southern Road and speak with Marshal Dunstan'
            : whistlePrompted || nickMorningCartDone
              ? 'Whistle for the horses (press H or click Whistle)'
              : allFarewellsDone
                ? 'Speak with Nick waiting out in the Branwen Home yard'
                : morningFarewellsActive
                  ? `Tell family the party is heading back out (${farewellCount}/3): ${remainingNames.join(', ')}`
                  : nightStoryDone
                    ? 'Heard Nick\'s hidden tale of the four chosen heroes — prepare for the road ahead'
                    : nightMeetingActive
                      ? 'Slip outside and meet Nick at his cart under the cover of night'
                      : nickLawnTalkDone
                        ? 'Spoke with Nick by his cart — prepare the next step to rescue Sullivan'
                        : nickBellsHeard
                          ? 'Step outside onto the Sunlit Grounds and speak with Nick by his cart'
                          : feastDone
                            ? 'Enjoyed the Branwen family feast — prepare the next step to rescue Sullivan'
                            : arrivedHome
                              ? 'Settle in with the family, then return to Hazel for a welcome-home feast'
                              : 'Head to the Branwen Home and search for answers to rescue Sullivan';

      const storyDescHtml = cloisterEntered
        ? `Beneath <strong>Gray's Seaward Stronghold</strong> lies <strong>The Sunken Cloister of Echoes (The Hidden Way)</strong>. Clear all roaming Cloister enemies (<strong>${cloisterNormalCleared}/${cloisterNormalIds.length}</strong> cleared) and defeat both First Vigil mini-bosses — <strong>Ser Hadrian</strong> in the Western Nave (${cloisterHadrianDone ? 'Defeated ✓' : 'Awaiting'}) and <strong>Sister Linnet</strong> in the Eastern Nave (${cloisterLinnetDone ? 'Defeated ✓' : 'Awaiting'}) — to claim both Vigil Seals and unseal the Central Chamber.`
        : mergedActive
          ? 'With <strong>Brent, Path, Orion, and Hawke</strong> united under one banner, search the eastern cliffs near <strong>Gray\'s Seaward Stronghold</strong> for the shimmering <strong>Hidden Cliffside Crevice</strong> leading into the Sunken Cloister beneath the keep.'
          : scoutRescued
        ? finchFieldTestDone
          ? coastStrongholdUnsealed
            ? 'With the Seaward Wards shattered, <strong>Nick</strong> has stepped inside <strong>Gray\'s Seaward Stronghold</strong> on his own to try to reason with Gray face-to-face while Brent and Path wait nearby outside.'
            : coastWaystonesUnbound >= 3
              ? 'All three <strong>Tidal Waystones</strong> have been cleared and the barrier over <strong>Gray\'s Seaward Stronghold</strong> has fallen! Follow the golden compass to the <strong>Stronghold doors</strong> so <strong>Nick</strong> can enter alone to speak with Gray one-on-one first.'
              : coastReached
                ? !seen.has('coast_ward_west')
                  ? `Across the unlocked Southern Pass, <strong>Gray's Seaward Stronghold</strong> stands sealed behind three linked <strong>Tidal Waystones</strong>. Follow the golden compass to the first stone—the <strong>Westcliff Tidal Waystone</strong>—crack its seal with <strong>Finch's Ward-Compass</strong>, and clear <strong>Wreckshore Graveyard</strong> (${coastWaystonesUnbound}/3 cleared).`
                  : !seen.has('coast_ward_east')
                    ? `With the Westcliff Sea-Anchor severed, <strong>Finch's Ward-Compass</strong> now locks onto the second stone along the eastern bluffs! Follow the compass to the <strong>Eastcove Tidal Waystone</strong> and clear <strong>Tideglass Grotto</strong> (${coastWaystonesUnbound}/3 cleared).`
                    : `Two Sea-Anchors have fallen and <strong>Finch's Ward-Compass</strong> now points straight toward the final stone on the southern headland! Follow the compass to the <strong>Galebreak Headland Waystone</strong> and clear <strong>Stormwatch Sea-Keep</strong> (${coastWaystonesUnbound}/3 cleared) to shatter the barrier.`
                : 'With <strong>Finch\'s Clockwork Ward-Compass</strong> calibrated against the Dusk-touched anomaly, the <strong>Southern Pass</strong> at the bottom of the Southern Road is now open! Cross south into the <strong>Southern Coastlands</strong> to shatter the Seaward Wards sealing Gray\'s stronghold.'
          : vigilHauntVisited
            ? finchFieldTestStarted
              ? 'A <strong>Branwen estate courier</strong> intercepted the party with <strong>Finch\'s prototype Clockwork Ward-Compass</strong>. Before crossing into the Southern Coastlands, follow the golden compass to the nearby <strong>Dusk-touched anomaly</strong> on the Southern Road so Brent and Nick can calibrate it.'
              : 'At the <strong>First Vigil Lantern Cairn</strong>, Nick rekindled the four bronze lanterns and told Brent and Path the fates of <strong>Ser Hadrian</strong> and <strong>Sister Linnet</strong>, recovering Gray\'s ridge way-chart. Ride south along the Southern Road toward the pass—a courier from the Branwen estate is hurrying to catch up with you.'
            : sanctuaryClueFound
            ? 'Inside the Memory-Woven Sanctuary, the party learned that <strong>Gray</strong> is escorting Sullivan and Lady Llew further south to train Sullivan in the art of Gifting. Nick recalled an old secret rendezvous of the four chosen heroes in the northeastern hills—the <strong>First Vigil Lantern Cairn</strong>, where they hid route charts for the old southern passes. Ride to the cairn so Nick can tell you what became of the other two fallen heroes and check the plinth for Gray\'s hidden route toward the southern borderlands.'
            : sentinelDefeated
              ? 'The <strong>Memory-Woven Sentinel</strong> has bowed and dissolved in the <strong>Inner Archive Rotunda</strong>. Inspect the bronze armillary dais to uncover Gray\'s final folio and learn where he escorted Sullivan and Lady Llew.'
              : sanctuaryUnsealed
                ? `Nick unsealed the hidden <strong>Memory-Woven Sanctuary</strong> in the southern hills with his amber power. Explore its sprawling archival wings, listen to the suspended <strong>Echoes of the Fallen</strong> (${echoCount}/5 found), and face the <strong>Memory-Woven Sentinel</strong> guarding the Inner Archive Rotunda.`
                : 'After Brent, Path, and Nick rescued <strong>Scout Aldric</strong>, he reported seeing a calm, unbothered traveler in fine dark-trimmed clothes enter an overgrown sandstone portico in the far southern hills. Ride to the hidden <strong>Memory-Woven Sanctuary</strong> entrance so Nick can unseal it with his amber power.'
        : scoutAccepted
          ? !scoutClue1
            ? '<strong>Marshal Dunstan</strong> reported that <strong>Scout Aldric</strong> went missing while tailing a calm, unbothered stranger across the Southern Road hills. Follow the golden compass arrow and World Map [M] to check Aldric\'s first relay point near the <strong>Mossy Stone Circle</strong> (Clue 1/3).'
            : !scoutClue2
              ? 'Brent found Scout Aldric\'s abandoned satchel and torn cloak near the Mossy Stone Circle—his tracks lead south-east toward the <strong>Ruined Watchtower</strong> (Clue 2/3).'
              : !scoutClue3
                ? 'Near the Ruined Watchtower, Nick recognized faint crimson-gold memory-thread residue on Aldric\'s dropped lantern. Track the trail deeper into the south-west hills toward the <strong>Scorched Wardstones</strong> (Clue 3/3).'
                : 'At the Scorched Wardstones, Path spotted panicked tracks where hillside beasts drove Scout Aldric east into a rocky hollow. Ride south-east and rescue <strong>Scout Aldric</strong>!'
          : horsesWhistled
            ? 'Mounted up on the Southern Road, Nick admitted he doesn\'t know Graham\'s true whereabouts. Brent suggested heading to the <strong>Hunter Base Camp</strong> in the heart of the Southern Road to speak with <strong>Marshal Dunstan</strong> and his scouts.'
            : allFarewellsDone
              ? 'After resting through the night and saying heartfelt goodbyes to <strong>Hazel, Aldric, and Finch</strong>, Brent and Path are ready to return to the road with Nick\'s help to rescue Sullivan.'
              : morningFarewellsActive
                ? `Morning has dawned over the Branwen homestead after Nick\'s stunning revelation. Before setting out on the road again, speak with <strong>Mom, Dad, and Finch</strong> to say goodbye (${farewellCount}/3 spoken to).`
                : nightStoryDone
                  ? 'Beneath the moonlit sky beside his merchant cart, <strong>Nick</strong> finally broke his silence and shared a tale he had never told before—the history of the <strong>four chosen heroes</strong> who once sought to overcome the darkness of Teyrnas, and failed.'
                  : nightMeetingActive
                    ? 'Before Hazel called them back inside, <strong>Nick</strong> let slip that he knew Graham Greaves as "Gray" and asked <strong>Brent and Path</strong> to meet him outside by his cart under the cover of night. Step out onto the moonlit lawn and speak with Nick.'
                    : nickLawnTalkDone
                      ? 'After sharing a welcome-home feast with the Branwen family, <strong>Brent and Path</strong> sat beside <strong>Nick\'s cart</strong> on the Sunlit Grounds and confided in him about Sullivan\'s capture and the daunting power of Lord Greaves.'
                      : nickBellsHeard
                        ? 'Just after the Branwen family feast, the sound of jingling bells filled the air and Finch bolted outside—<strong>Nick\'s cart</strong> has arrived on the homestead! Head out onto the <strong>Sunlit Grounds</strong> and speak with Nick.'
                        : feastDone
                          ? 'Around the warm Branwen table, <strong>Brent, Path, Aldric, Hazel, and Finch</strong> shared a joyful welcome-home feast together. Rested and restored, Brent and Path are ready for whatever comes next in their search for Sullivan.'
                          : arrivedHome
                            ? 'After escaping the underground cells and parting ways with the Llew brothers around the cellar campfire, <strong>Brent and Path</strong> returned to the <strong>Branwen Home</strong>. Spend time with the family, then return to <strong>Hazel Branwen</strong> in the Main Hearth for a welcome-home feast.'
                            : 'After escaping the underground cells and parting ways with the Llew brothers around the cellar campfire, <strong>Brent and Path</strong> refused to meddle in ancient anti-magic relics—choosing instead to head for the Branwen Home and search for answers to rescue Sullivan.';

      const storyCompleted = coastStrongholdUnsealed;
      list.push({
        id: 'main',
        title: storyTitle,
        isStoryQuest: true,
        hudObjective: storyHudObjective,
        hudDone: storyCompleted,
        completed: storyCompleted,
        badgeText: storyCompleted ? 'Barrier Shattered' : 'Active',
        badgeClass: storyCompleted ? 'done' : 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml: storyDescHtml,
      });
    } else if (seen.has('mercy_mission_trapped_in_cellar')) {
      list.push({
        id: 'main',
        title: 'Jail Break',
        isStoryQuest: true,
        hudObjective: 'Find a way out of the mansion cellar and rescue Sullivan',
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml:
          'After effortlessly defeating Pemberton, Orion, and Hawke in the Drawing Room, <strong>Graham Greaves</strong> teleported the three Llew brothers into an underground holding cell—and when Brent and Path moved to help Sullivan, Graham locked them inside a nearby cell beneath the mansion as well. With Sullivan still upstairs in Graham\'s grasp, Brent and Path must find a way to escape.',
      });
    } else if (q.sullivanJoined && q.reaverSlain && seen.has('mercy_mission_pemberton_intercept')) {
      const edmundArrived = seen.has('mercy_mission_edmund_entrance');
      const parlourEscort = seen.has('mercy_mission_pemberton_parlour_escort');
      const boardedCarriage = seen.has('mercy_mission_boarded_carriage');
      const horsesStabled = seen.has('mercy_mission_horses_stabled');
      const noHorsesSkip = seen.has('mercy_mission_no_horses_skip');
      const hudObjective = edmundArrived
        ? 'Speak with Graham Greaves in the Drawing Room'
        : parlourEscort
          ? 'Speak with Lady Elenora Llew in the Drawing Room'
          : boardedCarriage
            ? 'Look around the Main Hall while you wait for Lady Llew\'s audience.'
            : horsesStabled
              ? 'Meet the noble carriage east of Briarhollow Village'
              : 'Speak with Stablehand Rowan inside Briarhollow Stable';
      const descHtml = edmundArrived
        ? 'In the Drawing Room, Sullivan tried to banish Lady Elenora Llew\'s Memory Plague, but the affliction proved older and stronger than his power. Moments after his heartfelt apology, a calm, unpretentious magic user named <strong>Graham Greaves</strong> teleported across the parlor, announcing himself with quiet composure.'
        : parlourEscort
          ? 'After a tense greeting in the Main Hall, Pemberton Llew thanked Brent, Path, and Sullivan for coming and led the party into the <strong>Drawing Room parlour</strong> to meet Lady Llew.'
        : boardedCarriage
          ? 'The noble carriage carried Brent, Path, and Sullivan down the lonely southern road to the <strong>Llew Family Mansion</strong>. Inside the Main Hall, the stuffy House Steward bade the party wait politely while Lady Llew prepares to take their audience.'
          : horsesStabled
            ? noHorsesSkip
              ? 'Pemberton Llew met the party at the edge of Briarhollow Village and swallowed his pride to ask for their help at the Llew family mansion far to the south. After talking it over, Brent, Path, and Sullivan agreed to go. Pemberton\'s velvet-draped <strong>noble carriage</strong> now waits beside the main road just east of Briarhollow Village—once the party has stocked up on supplies in town, head east to meet the carriage for the long trip south.'
              : 'Stablehand Rowan has seen to the party\'s horses for the journey ahead. Pemberton Llew\'s velvet-draped <strong>noble carriage</strong> now waits beside the main road just east of Briarhollow Village—once Brent, Path, and Sullivan have stocked up on supplies in town, head east to meet the carriage for the long trip south to the Llew family mansion.'
            : 'Pemberton Llew met the party unarmed at the edge of Briarhollow Village and swallowed his pride to ask for their help at the Llew family mansion far to the south. After talking it over, Brent, Path, and Sullivan agreed to go. Pemberton went to fetch a carriage and urged the party to stock up for the long trip, while Path suggested speaking with <strong>Stablehand Rowan</strong> inside <strong>Briarhollow Stable</strong> to board the party\'s horses before departing.';
      list.push({
        id: 'main',
        title: 'Mercy Mission',
        isStoryQuest: true,
        hudObjective,
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml,
      });
    } else if (q.sullivanJoined && q.reaverSlain && seen.has('home_hearth_morning_wake')) {
      const cluesFound = Math.min(5, Math.max(0, q.morwenCluesFound ?? 0));
      const reunited = seen.has('morwen_northern_reunion_done');
      const hudObjective = reunited
        ? 'Return to Briarhollow Village'
        : cluesFound >= 5
          ? 'Follow the final echo in the northern hills to reunite Sullivan & Morwen'
          : `Search the northern hills for signs of Morwen (${cluesFound}/5)`;
      const descHtml = reunited
        ? 'Beneath the silver mist of the northern hills, Sullivan and Morwen reunited at last, and Morwen infused her awareness into her embroidered handkerchief to travel safely beside him. Overjoyed to see them together again, Brent suggested returning to <strong>Briarhollow Village</strong> to consider the party\'s next step in uncovering the source of the Crimson Dusk.'
        : cluesFound >= 5
          ? 'All five signs of Morwen converge at a quiet overlook in the northern hills between Briarhollow Village and the Haunted Manor. Follow the highlighted marker on the World Map to reunite <strong>Sullivan</strong> and <strong>Morwen</strong>.'
          : `With fresh morning resolve, Brent, Path, and Sullivan are searching the rolling hills north of Briarhollow Village (between town and the Haunted Manor) for <strong>5 signs of Morwen</strong> (${cluesFound}/5 found). Follow the compass arrow and World Map highlight to each active clue.`;
      list.push({
        id: 'main',
        title: 'Signs of Morwen',
        isStoryQuest: true,
        hudObjective,
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml,
      });
    } else if (q.sullivanJoined && q.reaverSlain) {
      const greetedByHawke = seen.has('home_hearth_hawke_greeting');
      const sawInnCutscene = seen.has('home_hearth_inn_llew_cutscene');
      const talkedToInnLlews = seen.has('home_hearth_inn_llews_talked');
      const feastComplete = seen.has('home_hearth_feast_done');
      const hudObjective = feastComplete
        ? 'Rest for the night at Briarhollow Inn'
        : talkedToInnLlews
          ? 'Speak with Innkeeper Bram inside Briarhollow Inn'
          : sawInnCutscene
            ? 'Speak with Orion and Pemberton inside Briarhollow Inn'
            : greetedByHawke
              ? 'Head to Briarhollow Inn to rest'
              : 'Return to Briarhollow Village';
      const descHtml = feastComplete
        ? 'Innkeeper Bram hosted a warm hearth feast for Brent, Path, and Sullivan—and over dinner, Path told Sullivan about the pale spirit waiting by the lantern on <strong>Whispering Ridge</strong>.'
        : talkedToInnLlews
          ? 'Pemberton kept his cool and promised to speak with the party later, while Orion invited Brent to a game of dice. Speak with <strong>Innkeeper Bram</strong> behind the counter to rest and share a warm meal by the hearth.'
          : sawInnCutscene
            ? 'Spotting Pemberton and Orion sitting inside Briarhollow Inn left the air thick with tension—Brent cannot leave it hanging. Approach and <strong>speak with Orion and Pemberton</strong> near the hearthside table.'
            : greetedByHawke
              ? 'After speaking privately with Hawke Llew at the entrance of Briarhollow Village, Path suggests heading to <strong>Briarhollow Inn</strong> for a warm meal and a proper rest.'
              : 'With Cassian laid to rest and the heavy fog lifting from the moors, Path suggests heading back to Briarhollow Village for warmth, rest, and a quiet moment by the hearth.';
      list.push({
        id: 'main',
        title: 'Home and Hearth',
        isStoryQuest: true,
        hudObjective,
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml,
      });
    } else if (q.sullivanJoined && !q.reaverSlain && !seen.has('reaver_awakening')) {
      list.push({
        id: 'main',
        title: 'A New Companion',
        isStoryQuest: true,
        hudObjective: 'Rest at the camp west of the Standing Stones',
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml:
          'With Sullivan now traveling beside Brent and Path, head to <strong>Lanternwood Camp</strong> just west of the Standing Stones (highlighted on your World Map) to light a small fire and rest together.',
      });
    } else if (q.sullivanJoined && !q.reaverSlain) {
      list.push({
        id: 'main',
        title: 'The Fog-Crowned Sanctum',
        isStoryQuest: true,
        hudObjective: 'Enter the Fog-Crowned Sanctum crypt & defeat the Fog-Crowned Reaver (0/1)',
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml:
          'Follow the dirt spur southeast off the northern highway (highlighted on your World Map) to the <strong>Fog-Crowned Sanctum</strong> crypt and defeat Sullivan\'s cursed old comrade Cassian, the <strong>Fog-Crowned Reaver</strong> (0/1), to set him free.',
      });
    } else if (q.completed && !llewOvercome && !seen.has('llew_town_intercept') && !seen.has('llew_brothers_clash')) {
      list.push({
        id: 'main',
        title: 'On the Trail',
        isStoryQuest: true,
        hudObjective: 'Head to the Town',
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        descHtml:
          'With the Crossroads Road Gate unbarred, <strong>Head to the Town</strong> (Briarhollow Village, highlighted on your World Map) to pick up the trail north.',
      });
    } else if (q.completed && !llewOvercome) {
      const defeatedCount =
        (q.hawkeDefeated ? 1 : 0) + (q.orionDefeated ? 1 : 0) + (q.pembertonDefeated ? 1 : 0);
      list.push({
        id: 'main',
        title: 'On the Trail',
        isStoryQuest: true,
        hudObjective:
          defeatedCount > 0 ? `Overcome the Llew Brothers (${defeatedCount}/3)` : 'Overcome the Llew Brothers',
        hudDone: false,
        completed: false,
        badgeText: `Active • ${defeatedCount}/3`,
        badgeClass: 'lead',
        descHtml:
          `The three rival Llew brothers intercepted you at the edge of Briarhollow Village, determined to claim the northern bounty first. <strong>Overcome the Llew Brothers</strong> in battle to clear the way!<br>` +
          `Hawke Llew <strong>${q.hawkeDefeated ? '1/1' : '0/1'}</strong> &nbsp;|&nbsp; ` +
          `Orion Llew <strong>${q.orionDefeated ? '1/1' : '0/1'}</strong> &nbsp;|&nbsp; ` +
          `Pemberton Llew <strong>${q.pembertonDefeated ? '1/1' : '0/1'}</strong>`,
      });
    } else if (q.completed && llewOvercome && !q.easternGateUnlocked && !q.sullivanJoined && (q.deepInvestigationStage ?? 0) >= 1) {
      const stage = q.deepInvestigationStage ?? 1;
      const hudObjective =
        stage === 1
          ? 'Deep Investigation • Speak with Instructor Gareth in Briarhollow'
          : stage === 2
            ? 'Deep Investigation • Speak with Gate Warden Fenwick at the Eastern Gate'
            : stage === 3
              ? 'Deep Investigation • Speak with Elder Halvard in Briarhollow Square'
              : stage === 4
                ? 'Deep Investigation • Speak with Archivist Maren in Briarhollow Library'
                : stage === 5
                  ? 'Deep Investigation • Speak with Nick at His Merchant Wagon'
                  : stage === 6
                    ? 'Deep Investigation • Investigate the Haunted Manor'
                    : stage === 7
                      ? "Deep Investigation • Return to Briarhollow with Morwen's Handkerchief"
                      : stage === 8
                        ? 'Deep Investigation • Report Back to Elder Halvard in Briarhollow Square'
                        : "Deep Investigation • Deliver Elder's Letter to Gate Warden Fenwick";
      const descHtml =
        stage === 1
          ? 'With the Llew brothers driven off, Brent suggested looking around Briarhollow and hearing what the townsfolk have to say.<br><strong>Objective:</strong> Speak with <strong>Instructor Gareth</strong> at the eastern Hunter lodge in Briarhollow.'
          : stage === 2
            ? 'Instructor Gareth spoke of Briarhollow\'s growing hardships and warned that the gates along the eastern frontier fence have been bolted shut.<br><strong>Objective:</strong> Travel east along the road and speak with <strong>Gate Warden Fenwick</strong> at the eastern security gate.'
            : stage === 3
              ? 'Gate Warden Fenwick warned that dangers beyond the fence have grown and spirits now haunt the nearby hills, keeping Watchpost Gate sealed.<br><strong>Objective:</strong> Return to Briarhollow Square and speak with <strong>Elder Halvard</strong> to learn what must be done to open the gate.'
              : stage === 4
                ? 'Elder Halvard told you of a sad, lingering spirit of a woman haunting the nearby hills and frightening the townsfolk. He suggested starting with the local history in Briarhollow Library.<br><strong>Objective:</strong> Enter <strong>Briarhollow Library</strong> and speak with <strong>Archivist Maren</strong>.'
                : stage === 5
                  ? 'Archivist Maren noted there are plenty of legends to read around the library, but the old peddler Nick knows many stories that cannot be found in any book.<br><strong>Objective:</strong> Travel to <strong>Nick\'s Merchant Wagon</strong> (highlighted on your World Map) and speak with him.'
                  : stage === 6
                    ? 'Nick whispered that old roadfolk tie the weeping spirit of the hills to the abandoned estate on the northern ridge.<br><strong>Objective:</strong> Travel north to the <strong>Haunted Manor</strong> (highlighted on your World Map) and investigate what lingers there.'
                    : stage === 7
                      ? 'Inside the keepsake chest in the Haunted Manor, you found a delicate embroidered handkerchief bearing the name <strong>Morwen</strong>.<br><strong>Objective:</strong> Leave the Haunted Manor and return toward <strong>Briarhollow Village</strong> with the keepsake.'
                      : stage === 8
                        ? 'You returned Morwen\'s embroidered handkerchief to her spirit outside the Haunted Manor. She promised never to frighten the townsfolk again and vanished peacefully into the mist.<br><strong>Objective:</strong> Report back to <strong>Elder Halvard</strong> in Briarhollow Square (highlighted on your World Map).'
                        : 'Elder Halvard thanked you for calming the hills and gave you a sealed letter of permission to open Watchpost Gate.<br><strong>Objective:</strong> Deliver the letter to <strong>Gate Warden Fenwick</strong> at the eastern gate (highlighted on your World Map).';
      list.push({
        id: 'main',
        title: 'Deep Investigation',
        isStoryQuest: true,
        hudObjective,
        hudDone: false,
        completed: false,
        badgeText: `Active • ${stage}/9`,
        badgeClass: 'lead',
        descHtml,
      });
    } else if (q.completed) {
      const reaverNote = '<br><strong>Objective:</strong> Travel east past Watchpost Gate toward Milepost III and the Standing Stones.';
      list.push({
        id: 'main',
        title: 'Hunting East',
        isStoryQuest: true,
        hudObjective: 'Head east past Watchpost Gate toward the Standing Stones',
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        descHtml: `With Watchpost Gate unbarred and the rival brothers racing ahead down the highway, the trail leads east toward Milepost III and the ancient Standing Stones where heavy mist gathers.${reaverNote}`,
      });
    } else {
      const yardCleared = q.ghoulsSlain >= q.ghoulsTarget && q.phantomsSlain >= q.phantomsTarget;
      const trailNote = seen.has('sullivan_first_meeting')
        ? '<br><strong>Trail Note:</strong> Crossed paths with Sullivan near Milepost III—Brent recognized him as the eldest Stellmere brother from the Haunted Manor before he vanished north into the fog.'
        : seen.has('milepost_one')
          ? '<br><strong>Trail Note:</strong> Found silver embroidery torn from an indigo cloak near Milepost I.'
          : '';
      list.push({
        id: 'main',
        title: 'Clear the Foggy Road',
        isStoryQuest: true,
        hudObjective: yardCleared
          ? 'Talk to Warden Mael to open the Road Gate'
          : `Banish Ghouls (${q.ghoulsSlain}/${q.ghoulsTarget}) & Phantoms (${q.phantomsSlain}/${q.phantomsTarget})`,
        hudDone: false,
        completed: false,
        badgeText: 'Active',
        badgeClass: 'lead',
        descHtml:
          `Warden Mael tasked you and Path Dunning with clearing roaming specters inside the Crossroads yard before opening the road gate.<br>` +
          `Ghouls <strong>${q.ghoulsSlain}/${q.ghoulsTarget}</strong> &nbsp;|&nbsp; ` +
          `Phantoms <strong>${q.phantomsSlain}/${q.phantomsTarget}</strong> &nbsp;|&nbsp; ` +
          `Final Objective: <strong>Talk to Mael</strong><br>` +
          `<em>${
            yardCleared
              ? 'All specters cleared! Talk to Warden Mael beside the Crossroads gate to open the gate.'
              : 'Note: Talking to Warden Mael after clearing the yard will open the Road Gate.'
          }</em>${trailNote}`,
      });
    }

    // 2. Freeing Morwen Quest (only shown once started)
    const morwenStage = q.morwenCurseQuestStage ?? 0;
    if (morwenStage >= 1) {
      const sealBroken = morwenStage === 3 && seen.has('morwen_first_seal_broken');
      const hudObjective =
        morwenStage === 1
          ? 'Inspect the Whispering Ridge Lantern with Sullivan'
          : morwenStage === 2
            ? 'Ask Archivist Maren in Briarhollow Library about the Lantern-Bind'
            : sealBroken
              ? 'First Binding Seal shattered — Morwen awakens'
              : 'Return to the Whispering Ridge Lantern with the Liturgy';
      list.push({
        id: 'morwen',
        title: 'Freeing Morwen',
        isStoryQuest: false,
        hudObjective,
        hudDone: sealBroken,
        completed: sealBroken,
        badgeText: sealBroken ? 'Complete' : `Step ${morwenStage}/3`,
        badgeClass: sealBroken ? 'done' : 'lead',
        extraCardClass: 'sullivan-warrant',
        descHtml: sealBroken
          ? "First Binding Seal shattered! Morwen's spirit is awakening for the road ahead."
          : `${hudObjective}.`,
      });
    }
    }

    // 3. Accepted Briarhollow Bounties (unaccepted bounties are NOT shown)
    for (const b of BRIARHOLLOW_BOUNTIES) {
      const claimed = gameStore.claimedBounties.has(b.id);
      const slain = gameStore.slainBounties.has(b.id);
      const accepted = gameStore.acceptedBounties.has(b.id);
      if (!accepted && !slain && !claimed) continue;
      const prog = gameStore.getBountyProgress(b.id);
      const progressLine =
        !claimed && prog.target > 1
          ? `<br><strong>Progress:</strong> ${prog.current}/${prog.target} defeated (${b.region})`
          : '';
      const isSpecial = b.tier === 'special';
      const lvTag = b.recommendedLevel ? ` (Lv. ${b.recommendedLevel}+)` : '';
      list.push({
        id: `bounty:${b.id}`,
        title: `${isSpecial ? '★ Special Hunt' : 'Bounty'}: ${b.title}`,
        isStoryQuest: false,
        hudObjective: claimed
          ? `${isSpecial ? 'Special hunt' : 'Bounty'} reward claimed at the Town Bounty Board`
          : slain
            ? `Claim reward for ${b.title} at the Town Bounty Board`
            : prog.target > 1
              ? `Defeat targets (${prog.current}/${prog.target}) • ${b.region}`
              : `Hunt ${b.title} (${b.region})`,
        hudDone: claimed,
        completed: claimed,
        badgeText: claimed
          ? 'Claimed ✓'
          : slain
            ? 'Ready to Claim!'
            : prog.target > 1
              ? `Active • ${prog.current}/${prog.target}`
              : `Active • ${b.region}${lvTag}`,
        badgeClass: claimed || slain ? 'done' : 'lead',
        descHtml: `${b.description}${progressLine}<br><strong>Reward:</strong> ${b.rewardSummary}`,
      });
    }

    // 4. Accepted Lost-Book Quests (unaccepted books are NOT shown)
    for (const book of LOST_BOOKS) {
      const returned = gameStore.returnedBooks.has(book.id);
      const found = gameStore.foundBooks.has(book.id);
      const accepted = gameStore.acceptedBookQuests.has(book.id);
      if (!accepted && !found && !returned) continue;
      list.push({
        id: `book:${book.id}`,
        title: `Lost Book: ${book.title}`,
        isStoryQuest: false,
        hudObjective: returned
          ? 'Shelved in Briarhollow Library'
          : found
            ? `Return "${book.title}" to Briarhollow`
            : `Find "${book.title}" (${book.region})`,
        hudDone: returned,
        completed: returned,
        badgeText: returned
          ? 'Shelved ✓'
          : found
            ? 'Return to Briarhollow!'
            : `Searching • ${book.region}`,
        badgeClass: returned || found ? 'done' : 'lead',
        descHtml:
          `${returned ? 'Returned to Briarhollow Library—available to read on the library shelves!' : book.locationHint}<br>` +
          `<strong>Reward:</strong> +${book.coinReward} Coin &amp; +${book.xpReward} XP`,
      });
    }

    // 5. Nick's Active Merchant Quest (only shown when accepted)
    const mqStatus = gameStore.getMerchantQuestStatus();
    if (mqStatus) {
      list.push({
        id: 'merchant',
        title: `Nick's Job: ${mqStatus.template.title}`,
        isStoryQuest: false,
        hudObjective: mqStatus.ready
          ? "Return to Nick's Wagon to claim reward"
          : `${mqStatus.template.title} (${mqStatus.current}/${mqStatus.target})`,
        hudDone: false,
        completed: false,
        badgeText: mqStatus.ready ? 'Ready to Turn In!' : `Active • ${mqStatus.current}/${mqStatus.target}`,
        badgeClass: mqStatus.ready ? 'done' : 'lead',
        descHtml: `${mqStatus.template.description}<br><strong>Reward:</strong> +${mqStatus.template.coinReward} Coin &amp; +${mqStatus.template.xpReward} XP`,
      });
    }

    // 6. Discovered / Cleared Field Dungeons (only shown once visited or cleared)
    for (const dun of DUNGEONS) {
      if (dun.requiresWorldRefreshLv10) continue;
      const cleared = gameStore.clearedDungeons.has(dun.id);
      const discovered = gameStore.visitedLocations.has(dun.id);
      if (!discovered && !cleared) continue;
      list.push({
        id: `dungeon:${dun.id}`,
        title: dun.questTitle,
        isStoryQuest: false,
        hudObjective: cleared
          ? `Cleared ${dun.name} (${dun.floors.length}F)`
          : `Clear ${dun.name} (${dun.floors.length}F • ${dun.region})`,
        hudDone: cleared,
        completed: cleared,
        badgeText: cleared ? 'Cleared ✓' : `${dun.floors.length} Floors`,
        badgeClass: cleared ? 'done' : 'lead',
        descHtml: `<strong>${dun.region} • ${dun.name}:</strong> ${dun.questDescription}`,
      });
    }

    // 7. Hidden Way Part 2 Side Quest: Lanterns of the Unbroken Oath
    if (seen.has('cloister2_oath_lanterns_started') || seen.has('cloister2_oath_lanterns_complete')) {
      const l1 = seen.has('cloister2_oath_lantern_1_lit');
      const l2 = seen.has('cloister2_oath_lantern_2_lit');
      const l3 = seen.has('cloister2_oath_lantern_3_lit');
      const litCount = (l1 ? 1 : 0) + (l2 ? 1 : 0) + (l3 ? 1 : 0);
      const complete = seen.has('cloister2_oath_lanterns_complete');
      list.push({
        id: 'cloister2_oath_lanterns',
        title: 'Lanterns of the Unbroken Oath',
        isStoryQuest: false,
        hudObjective: complete
          ? 'Kindled all 3 First Vigil Oath Lanterns across the Northern Cloister'
          : `Kindle the dimmed First Vigil Oath Lanterns (${litCount}/3)`,
        hudDone: complete,
        completed: complete,
        badgeText: complete ? 'Complete ✓' : `Lanterns ${litCount}/3`,
        badgeClass: complete ? 'done' : 'lead',
        descHtml: complete
          ? 'Pemberton, Sullivan, and Lady Llew kindled all three dimmed Oath Lanterns across the Northern Cloister, preserving the First Vigil\'s memory and earning a <strong>Sovereign Panacea Vial</strong>.'
          : `Kindle the three dimmed First Vigil Oath Lanterns across the Northern Cloister: <strong>Stronghold Descent</strong> (${l1 ? 'Lit ✓' : 'Dim'}), <strong>Northern Echo Gallery</strong> (${l2 ? 'Lit ✓' : 'Dim'}), and <strong>Southern Vigil Atrium</strong> (${l3 ? 'Lit ✓' : 'Dim'}).<br><strong>Reward:</strong> Sovereign Panacea Vial &amp; Party XP`,
      });
    }

    return list;
  }

  private resolveTrackedQuest(quests: QuestJournalEntry[]): QuestJournalEntry {
    const activeStoryQuest = quests.find((entry) => entry.isStoryQuest && !entry.completed);
    if (gameStore.trackedQuestManual) {
      const manualActive = quests.find(
        (entry) => entry.id === gameStore.trackedQuestId && (!entry.completed || entry.id === 'main')
      );
      if (manualActive) {
        return manualActive;
      }
      // Manual choice completed or no longer active — fall back to active Story Quest
      gameStore.clearManualTrackedQuest();
    }
    if (activeStoryQuest) {
      return activeStoryQuest;
    }
    const wanted = gameStore.trackedQuestId || 'main';
    const activeMatch = quests.find((entry) => entry.id === wanted && !entry.completed);
    if (activeMatch) return activeMatch;
    return (
      quests.find((entry) => !entry.completed) ??
      quests.find((entry) => entry.isStoryQuest) ??
      quests[0]
    );
  }

  private renderBattleHud(snap: BattleSnapshot): void {
    this.lastBattleSnap = snap;
    const breachHud = document.getElementById('starwell-breach-hud');
    if (breachHud) {
      if (snap.starwellBreach?.active) {
        const b = snap.starwellBreach;
        breachHud.classList.remove('hidden');
        const statusEl = document.getElementById('breach-status-badge');
        if (statusEl) {
          const cdStr =
            typeof b.sealCountdown === 'number'
              ? b.sealCountdown <= 0
                ? ' • Sealed'
                : ` • Countdown: ${b.sealCountdown}`
              : '';
          statusEl.textContent = `Wave ${b.wave} • ${b.anchorStatus}${cdStr}`;
          statusEl.style.background =
            b.anchorStatus === 'Fraying Loom' || b.anchorStatus === 'Rift Collapse'
              ? 'rgba(176, 36, 72, 0.2)'
              : 'rgba(104, 42, 130, 0.16)';
          statusEl.style.color =
            b.anchorStatus === 'Fraying Loom' || b.anchorStatus === 'Rift Collapse' ? '#8c1738' : '#5c1e78';
        }
        const hpPct = Math.max(0, Math.min(100, (b.anchorHp / Math.max(1, b.anchorMaxHp)) * 100));
        const isAnchorCritical = hpPct <= 40;
        if (statusEl && isAnchorCritical) {
          statusEl.textContent = `Wave ${b.wave} • CRITICAL!`;
          statusEl.style.background = 'rgba(220, 28, 60, 0.28)';
          statusEl.style.color = '#a30f2b';
        }
        const hpBar = document.getElementById('breach-anchor-hp-bar');
        const hpVal = document.getElementById('breach-anchor-hp-val');
        if (hpBar) {
          hpBar.style.width = `${hpPct}%`;
          hpBar.style.background = isAnchorCritical ? 'linear-gradient(90deg,#c81d38,#ff4d6d)' : '';
        }
        if (hpVal) hpVal.textContent = `${Math.max(0, Math.round(b.anchorHp))}/${b.anchorMaxHp}`;
        const sealBar = document.getElementById('breach-seal-bar');
        const sealVal = document.getElementById('breach-seal-val');
        if (sealBar) sealBar.style.width = `${Math.max(0, Math.min(100, b.sealProgress))}%`;
        if (sealVal) sealVal.textContent = `${Math.round(b.sealProgress)}%`;
        const ovBar = document.getElementById('breach-overflow-bar');
        const ovVal = document.getElementById('breach-overflow-val');
        if (ovBar) ovBar.style.width = `${Math.max(0, Math.min(100, b.veilOverflow))}%`;
        if (ovVal) ovVal.textContent = `${Math.round(b.veilOverflow)}%`;
        const penaltyEl = document.getElementById('breach-veil-penalty');
        if (penaltyEl) {
          const ov = Math.round(b.veilOverflow);
          if (ov >= 75) {
            penaltyEl.textContent = '🔥 High Veil (75%+): Anchor +35% dmg • Backlash -10% • Seal +1%/rd';
            penaltyEl.style.color = '#a30f2b';
            penaltyEl.style.background = 'rgba(220, 28, 60, 0.16)';
          } else if (ov >= 50) {
            penaltyEl.textContent = '⚠ Medium Veil (50%+): Anchor +20% dmg • Backlash -6% • Seal +2%/rd';
            penaltyEl.style.color = '#9a3b0b';
            penaltyEl.style.background = 'rgba(215, 95, 25, 0.14)';
          } else if (ov >= 25) {
            penaltyEl.textContent = '⚠ Light Veil (25%+): Anchor +10% dmg • Backlash -3% • Seal +3%/rd';
            penaltyEl.style.color = '#7c5308';
            penaltyEl.style.background = 'rgba(210, 155, 30, 0.14)';
          } else {
            penaltyEl.textContent = '✦ Veil Calm (<25%): No penalty (Seal +4%/rd)';
            penaltyEl.style.color = '#2b5e3b';
            penaltyEl.style.background = 'rgba(46, 125, 72, 0.10)';
          }
        }
      } else {
        breachHud.classList.add('hidden');
      }
    }
    const isHearthguardMoraleGuard = Boolean(snap.hearthguardBattle || gameStore.isHearthguardPartyActive());
    if (
      !(
        (snap.turn === 'brent' && gameStore.isLlewPartyActive()) ||
        (snap.turn === 'path' && isHearthguardMoraleGuard)
      )
    ) {
      this.selectingMoraleTarget = false;
    }
    if (snap.turn !== 'path') {
      this.selectingMendTarget = false;
    }
    if (snap.turn !== 'sullivan') {
      this.selectingEchoShareTarget = false;
      this.selectingVigorShareTarget = false;
    }
    const pemAbsentHud = gameStore.isPembertonAbsent();
    const isHeroTurn =
      (!pemAbsentHud && snap.turn === 'brent') ||
      snap.turn === 'path' ||
      snap.turn === 'sullivan' ||
      snap.turn === 'orion' ||
      snap.turn === 'hawke' ||
      snap.turn === 'pemberton';
    const hasAnyFallen =
      (!pemAbsentHud && snap.stats.hp <= 0) ||
      snap.companion.hp <= 0 ||
      (snap.sullivanInBattle && snap.sullivan.hp <= 0) ||
      Boolean(snap.mergedStoryBattle && snap.mergedOrion && snap.mergedOrion.hp <= 0) ||
      Boolean(snap.mergedStoryBattle && snap.mergedHawke && snap.mergedHawke.hp <= 0) ||
      Boolean(snap.finalBattleSixParty && snap.finalPemberton && snap.finalPemberton.hp <= 0);
    const hasAnyReviveItem =
      (snap.stats.revivalTonics ?? 0) > 0 || (gameStore.restorativePotions.grand_revival_elixir ?? 0) > 0;
    const hasAnyCordialItem =
      snap.stats.potions > 0 ||
      (gameStore.restorativePotions.greater_mending_elixir ?? 0) > 0 ||
      (gameStore.restorativePotions.astral_clarity_tonic ?? 0) > 0 ||
      (gameStore.restorativePotions.vanguard_vigor_draught ?? 0) > 0;
    if (!isHeroTurn || !hasAnyFallen || !hasAnyReviveItem) {
      this.selectingReviveTarget = false;
    }
    if (!isHeroTurn || !hasAnyCordialItem) {
      this.selectingCordialTarget = false;
    }
    if (!isHeroTurn) {
      this.battleItemsOpen = false;
    }

    this.activeBattleActor =
      (!pemAbsentHud && snap.turn === 'brent') ||
      snap.turn === 'path' ||
      snap.turn === 'sullivan' ||
      snap.turn === 'orion' ||
      snap.turn === 'hawke' ||
      snap.turn === 'pemberton'
        ? snap.turn
        : null;
    if (this.activeBattleActor && this.activeBattleActor !== this.lastBattleActor) {
      this.battleCmdTab = 'all';
      this.selectingReviveTarget = false;
      this.selectingCordialTarget = false;
      this.battleItemsOpen = false;
      this.lastBattleActor = this.activeBattleActor;
    }

    const soloNickReunion = gameStore.soloNickReunionActive;
    const isLlewTurn = !soloNickReunion && gameStore.isLlewPartyActive();
    const isMergedBattle = !soloNickReunion && Boolean(snap.mergedStoryBattle);
    const isHearthguardBattle = !soloNickReunion && !snap.finalBattleSixParty && Boolean(snap.hearthguardBattle || gameStore.isHearthguardPartyActive());
    if (this.battleBrentBox) this.battleBrentBox.classList.toggle('hidden', soloNickReunion);
    if (this.battlePathBox) this.battlePathBox.classList.toggle('hidden', soloNickReunion);
    this.battleTurnLabel.classList.toggle('path-turn', snap.turn === 'path');
    this.battleTurnLabel.classList.toggle('sullivan-turn', snap.turn === 'sullivan');
    this.battleTurnLabel.textContent = snap.customParty
      ? snap.customParty.turnLabel
      : this.selectingReviveTarget
        ? 'Revival Tonic — Choose Fallen Ally'
        : this.selectingCordialTarget
          ? "Traveler's Cordial — Choose Living Ally"
          : snap.turn === 'brent' && !pemAbsentHud
            ? isHearthguardBattle
              ? "Sullivan's Turn"
              : isLlewTurn
                ? this.selectingMoraleTarget
                  ? `${gameStore.getLlewSkillSpec('llew_pem_morale').shortTitle} — Choose Brother`
                  : "Pemberton's Turn"
                : "Brent's Turn"
            : snap.turn === 'path' || (pemAbsentHud && snap.turn === 'brent')
              ? isHearthguardBattle
                ? this.selectingMoraleTarget
                  ? `${gameStore.getLlewSkillSpec('llew_pem_morale').shortTitle} — Choose Ally`
                  : "Pemberton's Turn"
                : isLlewTurn
                  ? "Orion's Turn"
                  : this.selectingMendTarget
                    ? 'Gentle Mend — Choose Ally'
                    : "Path's Turn"
              : snap.turn === 'orion'
                ? "Orion's Turn"
                : snap.turn === 'hawke'
                  ? "Hawke's Turn"
                  : snap.turn === 'sullivan'
                    ? isHearthguardBattle
                      ? "Lady Llew's Turn"
                      : isLlewTurn
                        ? "Hawke's Turn"
                        : gameStore.isNickActiveInParty()
                          ? "Nick's Turn"
                          : "Sullivan's Turn"
                    : snap.turn === 'enemy'
                      ? `${snap.enemies?.find((e) => e.acting)?.name ?? snap.enemyName}'s Turn`
                      : snap.turn === 'victory'
                        ? 'Victory!'
                        : snap.turn === 'defeat'
                          ? 'Defeat'
                          : 'Resolving...';

    // Sync party card names & portraits for L Story / M Story / Hearthguard Trio / custom party battles or restore defaults
    const nickActiveInBattle = !isMergedBattle && !isHearthguardBattle && gameStore.isNickActiveInParty();
    const defaultSlots: Array<{ box: HTMLElement; name: string; src: string; frameClass: string; isLlewFrame?: boolean }> = isHearthguardBattle
      ? [
          {
            box: this.battleBrentBox,
            name: 'Sullivan',
            src: snap.veiledTransformActive?.sullivan || snap.sullivanVeiled
              ? gameStore.sullivanStarlightUnlocked
                ? 'assets/sprites/portrait_starlight_sullivan.png'
                : 'assets/sprites/portrait_sullivan_veiled.png'
              : gameStore.sullivanStarlightUnlocked
                ? 'assets/sprites/portrait_starlight_sullivan.png'
                : 'assets/sprites/portrait_sullivan.png',
            frameClass: 'sullivan-frame',
          },
          {
            box: this.battlePathBox,
            name: 'Pemberton',
            src: snap.veiledTransformActive?.pemberton
              ? 'assets/sprites/portrait_pemberton_crimson.png'
              : 'assets/sprites/portrait_pemberton.png',
            frameClass: 'llew-frame',
            isLlewFrame: true,
          },
          {
            box: this.battleSullivanBox,
            name: 'Lady Llew',
            src: 'assets/sprites/portrait_lady_llew.png',
            frameClass: 'llew-frame',
            isLlewFrame: true,
          },
        ]
      : isLlewTurn
      ? [
          { box: this.battleBrentBox, name: 'Pemberton', src: 'assets/sprites/portrait_pemberton.png', frameClass: 'llew-frame', isLlewFrame: true },
          { box: this.battlePathBox, name: 'Orion', src: 'assets/sprites/portrait_orion.png', frameClass: 'llew-frame', isLlewFrame: true },
          {
            box: this.battleSullivanBox,
            name: 'Hawke',
            src: gameStore.isHawkeTravelOutfitActive()
              ? 'assets/sprites/portrait_hawke_travel.png'
              : 'assets/sprites/portrait_hawke.png',
            frameClass: 'llew-frame',
            isLlewFrame: true,
          },
        ]
      : isMergedBattle
        ? [
            {
              box: this.battleBrentBox,
              name: 'Brent',
              src: gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen')
                ? 'assets/sprites/portrait_brent_feathered.png'
                : 'assets/sprites/portrait_brent.png',
              frameClass: 'brent-frame',
            },
            { box: this.battlePathBox, name: 'Path', src: 'assets/sprites/portrait_path.png', frameClass: 'path-frame' },
            {
              box: this.battleSullivanBox,
              name: snap.finalBattleSixParty ? 'Sullivan' : 'Orion',
              src: snap.finalBattleSixParty ? 'assets/sprites/portrait_starlight_sullivan.png' : 'assets/sprites/portrait_orion.png',
              frameClass: snap.finalBattleSixParty ? 'sullivan-frame' : 'llew-frame',
              isLlewFrame: !snap.finalBattleSixParty,
            },
          ]
        : [
            {
              box: this.battleBrentBox,
              name: 'Brent',
              src: gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen')
                ? 'assets/sprites/portrait_brent_feathered.png'
                : 'assets/sprites/portrait_brent.png',
              frameClass: 'brent-frame',
            },
            { box: this.battlePathBox, name: 'Path', src: 'assets/sprites/portrait_path.png', frameClass: 'path-frame' },
            {
              box: this.battleSullivanBox,
              name: nickActiveInBattle ? 'Nick' : 'Sullivan',
              src: nickActiveInBattle
                ? gameStore.seenStoryBeats.has('red_story_breach_done')
                  ? 'assets/sprites/portrait_nick_revealed_normal_eyes.png'
                  : 'assets/sprites/portrait_nick_revealed.png'
                : gameStore.sullivanStarlightUnlocked
                  ? 'assets/sprites/portrait_starlight_sullivan.png'
                  : 'assets/sprites/portrait_sullivan.png',
              frameClass: 'sullivan-frame',
            },
          ];
    defaultSlots.forEach((def, idx) => {
      const custom = snap.customParty?.slots[idx];
      const nameEl = def.box.querySelector('.hero-name');
      if (nameEl) nameEl.textContent = custom ? custom.name : def.name;
      const frameEl = def.box.querySelector('.battle-portrait') as HTMLElement | null;
      if (frameEl) {
        const useLlewFrame = Boolean(custom || def.isLlewFrame);
        frameEl.classList.toggle('llew-frame', useLlewFrame);
        frameEl.classList.toggle('brent-frame', !useLlewFrame && def.frameClass === 'brent-frame');
        frameEl.classList.toggle('path-frame', !useLlewFrame && def.frameClass === 'path-frame');
        frameEl.classList.toggle('sullivan-frame', !useLlewFrame && def.frameClass === 'sullivan-frame');
        const targetSrc = custom ? custom.portraitSrc : def.src;
        const targetAlt = custom ? custom.name : def.name;
        if (frameEl.dataset.portraitSrc !== targetSrc) {
          frameEl.dataset.portraitSrc = targetSrc;
          const oldImg =
            idx === 2
              ? this.battleSullivanPortrait
              : (frameEl.querySelector('img') as HTMLImageElement | null);
          const freshImg = document.createElement('img');
          if (idx === 2) {
            freshImg.id = 'battle-sullivan-portrait';
            this.battleSullivanPortrait = freshImg;
          }
          freshImg.src = targetSrc;
          freshImg.alt = targetAlt;
          if (oldImg && oldImg.parentNode === frameEl) {
            frameEl.replaceChild(freshImg, oldImg);
          } else {
            frameEl.prepend(freshImg);
          }
        }
      }
    });

    const battleFourthBox = document.getElementById('battle-fourth-box');
    if (battleFourthBox) {
      battleFourthBox.classList.toggle('hidden', !isMergedBattle);
      battleFourthBox.classList.toggle('active-turn', isMergedBattle && snap.turn === 'hawke');
      if (isMergedBattle && snap.mergedHawke) {
        const h = snap.mergedHawke;
        const lvEl = document.getElementById('battle-fourth-lv');
        const hpBar = document.getElementById('battle-fourth-hp-bar');
        const hpVal = document.getElementById('battle-fourth-hp-val');
        const mpBar = document.getElementById('battle-fourth-mp-bar');
        const mpVal = document.getElementById('battle-fourth-mp-val');
        const spBar = document.getElementById('battle-fourth-sp-bar');
        const spVal = document.getElementById('battle-fourth-sp-val');
        if (lvEl) lvEl.textContent = `Lv. ${h.level}`;
        if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100))}%`;
        if (hpVal) hpVal.textContent = `${h.hp}/${h.maxHp}`;
        if (mpBar) mpBar.style.width = `${Math.max(0, Math.min(100, (h.mp / Math.max(1, h.maxMp)) * 100))}%`;
        if (mpVal) mpVal.textContent = `${h.mp}/${h.maxMp}`;
        if (spBar) spBar.style.width = `${Math.max(0, Math.min(100, ((h.sp ?? 0) / Math.max(1, h.maxSp ?? 1)) * 100))}%`;
        if (spVal) spVal.textContent = `${h.sp ?? 0}/${h.maxSp ?? 1}`;
        const rsvBar = document.getElementById('battle-fourth-rsv-bar');
        const rsvVal = document.getElementById('battle-fourth-rsv-val');
        const hawkeRsv = Math.max(0, Math.min(100, Math.round(snap.mergedResolve?.hawke ?? 0)));
        if (rsvBar) {
          rsvBar.style.width = `${hawkeRsv}%`;
          rsvBar.classList.toggle('full', hawkeRsv >= 100);
        }
        if (rsvVal) rsvVal.textContent = `${hawkeRsv}%`;
        battleFourthBox.classList.toggle('ko', h.hp <= 0);
      }
    }
    if (isMergedBattle && !snap.finalBattleSixParty && snap.mergedOrion) {
      const o = snap.mergedOrion;
      this.battleSullivanBox.classList.remove('hidden');
      this.battleSullivanBox.classList.toggle('active-turn', snap.turn === 'orion');
      this.battleSullivanBox.classList.toggle('ko', o.hp <= 0);
      this.battleSullivanLv.textContent = `Lv. ${o.level}`;
      this.battleSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (o.hp / Math.max(1, o.maxHp)) * 100))}%`;
      this.battleSullivanHpVal.textContent = `${o.hp}/${o.maxHp}`;
      this.battleSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (o.mp / Math.max(1, o.maxMp)) * 100))}%`;
      this.battleSullivanMpVal.textContent = `${o.mp}/${o.maxMp}`;
      const sulSpBar = document.getElementById('battle-sullivan-sp-bar');
      const sulSpVal = document.getElementById('battle-sullivan-sp-val');
      if (sulSpBar) sulSpBar.style.width = `${Math.max(0, Math.min(100, ((o.sp ?? 0) / Math.max(1, o.maxSp ?? 1)) * 100))}%`;
      if (sulSpVal) sulSpVal.textContent = `${o.sp ?? 0}/${o.maxSp ?? 1}`;
      const orionRsv = Math.max(0, Math.min(100, Math.round(snap.mergedResolve?.orion ?? snap.resolve?.sullivan ?? 0)));
      this.battleSullivanRsvBar.style.width = `${orionRsv}%`;
      this.battleSullivanRsvBar.classList.toggle('full', orionRsv >= 100);
      this.battleSullivanRsvVal.textContent = `${orionRsv}%`;
      this.battleSullivanVeiledBadge.classList.add('hidden');
      this.battleSullivanPortrait.classList.remove('hidden');
      this.battleSullivanPortraitVeiled.classList.add('hidden');
    }

    this.battleEnemyName.textContent = snap.enemyName;
    this.battleEnemyLv.textContent = snap.enemySubtitle;
    const isMultiEnemy = Boolean(snap.enemies && snap.enemies.length > 1);
    if (isMultiEnemy && snap.enemies) {
      this.battleEnemySingleHp.classList.add('hidden');
      this.battleEnemyPackList.classList.remove('hidden');
      this.battleEnemyDrainedBadge.classList.add('hidden');
      this.battleEnemyPackList.innerHTML = '';
      const livingCount = snap.enemies.filter((e) => e.alive).length;
      for (const foe of snap.enemies) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'battle-enemy-row';
        if (foe.selected && foe.alive) row.classList.add('selected');
        if (foe.acting && foe.alive) row.classList.add('acting');
        if (!foe.alive) {
          row.classList.add('defeated');
          row.disabled = true;
        }
        const top = document.createElement('div');
        top.className = 'battle-enemy-row-top';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'battle-enemy-row-name';
        if (foe.selected && foe.alive) {
          const mark = document.createElement('span');
          mark.className = 'battle-enemy-target-mark';
          mark.textContent = '▸';
          nameSpan.appendChild(mark);
        }
        const labelText = document.createTextNode(foe.shortLabel);
        nameSpan.appendChild(labelText);
        top.appendChild(nameSpan);

        const tags = document.createElement('span');
        tags.className = 'battle-enemy-row-tags';
        if (!foe.alive) {
          const koTag = document.createElement('span');
          koTag.className = 'battle-enemy-mini-tag';
          koTag.textContent = 'Defeated';
          tags.appendChild(koTag);
        } else {
          if (foe.drainedTurns > 0) {
            const dTag = document.createElement('span');
            dTag.className = 'battle-enemy-mini-tag';
            dTag.textContent = `ATK↓ ${foe.drainedTurns}t`;
            tags.appendChild(dTag);
          }
          if (foe.bleedTurns > 0) {
            const bTag = document.createElement('span');
            bTag.className = 'battle-enemy-mini-tag bleed';
            bTag.textContent = `Bleed ${foe.bleedTurns}t`;
            tags.appendChild(bTag);
          }
        }
        top.appendChild(tags);
        row.appendChild(top);

        const barRow = document.createElement('div');
        barRow.className = 'bar-row';
        const track = document.createElement('div');
        track.className = 'bar-track';
        const fill = document.createElement('div');
        fill.className = 'bar-fill bar-hp';
        const pct = foe.alive ? Math.max(0, Math.min(100, (foe.hp / Math.max(1, foe.maxHp)) * 100)) : 0;
        fill.style.width = `${pct}%`;
        track.appendChild(fill);
        const val = document.createElement('span');
        val.className = 'bar-val';
        val.textContent = foe.alive ? `${foe.hp}/${foe.maxHp}` : '0/' + foe.maxHp;
        barRow.appendChild(track);
        barRow.appendChild(val);
        row.appendChild(barRow);

        if (foe.alive) {
          row.addEventListener('click', () => {
            gameEvents.emit('battle:select-enemy', foe.index);
          });
        }
        this.battleEnemyPackList.appendChild(row);
      }
      if (livingCount > 1) {
        const hint = document.createElement('div');
        hint.className = 'battle-enemy-pack-hint';
        hint.textContent = window.matchMedia?.('(pointer: coarse)')?.matches
          ? 'Tap a foe to switch target'
          : 'Click a foe or press Tab to switch target';
        this.battleEnemyPackList.appendChild(hint);
      }
    } else {
      this.battleEnemySingleHp.classList.remove('hidden');
      this.battleEnemyPackList.classList.add('hidden');
      this.battleEnemyHpBar.style.width = `${Math.max(0, Math.min(100, (snap.enemyHp / snap.enemyMaxHp) * 100))}%`;
      this.battleEnemyHpVal.textContent = snap.customParty?.enemyHpDisplay ?? `${snap.enemyHp}/${snap.enemyMaxHp}`;
      if (snap.enemyDrainedTurns > 0) {
        const drainPct = snap.sullivanVeiled ? '35%' : '25%';
        this.battleEnemyDrainedBadge.textContent = `Drained: ${snap.enemyDrainedTurns}t (-${drainPct} ATK)`;
        this.battleEnemyDrainedBadge.classList.remove('hidden');
      } else {
        this.battleEnemyDrainedBadge.classList.add('hidden');
      }
    }
    this.battleEnemyIntent.textContent = snap.enemyIntent;
    const nextLogText = this.selectingReviveTarget
      ? 'Select which fallen party member to revive with a Revival Tonic (or click their status card).'
      : this.selectingCordialTarget
        ? snap.starwellBreach?.active
          ? "Select which living party member—or Graham (Anchor)—should receive the restorative."
          : "Select which living party member should drink a Traveler's Cordial (+45 HP, +18 WP & +22 SP)."
        : this.selectingMoraleTarget
          ? `Select which ${isHearthguardBattle ? 'ally' : 'brother'} Pemberton should rally with ${gameStore.getLlewSkillSpec('llew_pem_morale').shortTitle} (or click their status card).`
          : this.selectingMendTarget
            ? snap.starwellBreach?.active
              ? 'Select which party member—or Graham (Anchor)—Path should heal with Gentle Mend.'
              : 'Select which party member Path should heal with Gentle Mend (or click their status card).'
            : snap.logText;
    const nextDamageText =
      this.selectingReviveTarget || this.selectingCordialTarget || this.selectingMendTarget || this.selectingMoraleTarget
        ? ''
        : (snap.damageText ?? '');
    const combinedKey = `${nextLogText}\n||${nextDamageText}`;
    if (this.battleLog.dataset.logKey !== combinedKey) {
      this.battleLog.dataset.logKey = combinedKey;
      this.battleLog.innerHTML = '';
      const mainDiv = document.createElement('div');
      mainDiv.className = 'battle-log-main';
      const lines = nextLogText
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0);
      if (lines.length > 1) {
        for (const line of lines) {
          const lineDiv = document.createElement('div');
          lineDiv.className = 'battle-log-line';
          lineDiv.textContent = line;
          mainDiv.appendChild(lineDiv);
        }
      } else {
        mainDiv.textContent = nextLogText;
      }
      this.battleLog.appendChild(mainDiv);
      if (nextDamageText) {
        const dmgDiv = document.createElement('div');
        dmgDiv.className = 'battle-log-damage';
        dmgDiv.textContent = nextDamageText;
        this.battleLog.appendChild(dmgDiv);
      }
      this.battleLog.style.transition = 'none';
      this.battleLog.style.opacity = '0.78';
      void this.battleLog.offsetWidth;
      this.battleLog.style.transition = 'opacity 220ms ease-out';
      this.battleLog.style.opacity = '1';
    }

    const s = snap.stats;
    const c = snap.companion;
    const sul = snap.sullivan;
    const rsv = snap.resolve ?? { brent: 0, path: 0, sullivan: 0 };

    const pemAbsentBattle = gameStore.isPembertonAbsent();
    const battleFifthBox = document.getElementById('battle-fifth-box');
    if (battleFifthBox) {
      const showFifth = Boolean(snap.finalBattleSixParty && snap.mergedOrion);
      battleFifthBox.classList.toggle('hidden', !showFifth);
      battleFifthBox.classList.toggle('active-turn', showFifth && snap.turn === 'orion');
      if (showFifth && snap.mergedOrion) {
        const o = snap.mergedOrion;
        const lvEl = document.getElementById('battle-fifth-lv');
        const hpBar = document.getElementById('battle-fifth-hp-bar');
        const hpVal = document.getElementById('battle-fifth-hp-val');
        const mpBar = document.getElementById('battle-fifth-mp-bar');
        const mpVal = document.getElementById('battle-fifth-mp-val');
        const spBar = document.getElementById('battle-fifth-sp-bar');
        const spVal = document.getElementById('battle-fifth-sp-val');
        const rsvBar = document.getElementById('battle-fifth-rsv-bar');
        const rsvVal = document.getElementById('battle-fifth-rsv-val');
        if (lvEl) lvEl.textContent = `Lv. ${o.level}`;
        if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (o.hp / Math.max(1, o.maxHp)) * 100))}%`;
        if (hpVal) hpVal.textContent = `${o.hp}/${o.maxHp}`;
        if (mpBar) mpBar.style.width = `${Math.max(0, Math.min(100, (o.mp / Math.max(1, o.maxMp)) * 100))}%`;
        if (mpVal) mpVal.textContent = `${o.mp}/${o.maxMp}`;
        if (spBar) spBar.style.width = `${Math.max(0, Math.min(100, ((o.sp ?? 0) / Math.max(1, o.maxSp ?? 1)) * 100))}%`;
        if (spVal) spVal.textContent = `${o.sp ?? 0}/${o.maxSp ?? 1}`;
        const orionRsv = Math.max(0, Math.min(100, Math.round(snap.mergedResolve?.orion ?? 0)));
        if (rsvBar) {
          rsvBar.style.width = `${orionRsv}%`;
          rsvBar.classList.toggle('full', orionRsv >= 100);
        }
        if (rsvVal) rsvVal.textContent = `${orionRsv}%`;
        battleFifthBox.classList.toggle('ko', o.hp <= 0);
      }
    }
    const battleSixthBox = document.getElementById('battle-sixth-box');
    if (battleSixthBox) {
      const showSixth = Boolean(snap.finalBattleSixParty && snap.finalPemberton);
      battleSixthBox.classList.toggle('hidden', !showSixth);
      battleSixthBox.classList.toggle('active-turn', showSixth && snap.turn === 'pemberton');
      if (showSixth && snap.finalPemberton) {
        const p = snap.finalPemberton;
        const pImg = document.getElementById('battle-sixth-portrait') as HTMLImageElement | null;
        if (pImg) {
          pImg.src = snap.finalPembertonTransformed
            ? 'assets/sprites/portrait_pemberton_crimson.png'
            : 'assets/sprites/portrait_pemberton.png';
        }
        const lvEl = document.getElementById('battle-sixth-lv');
        const hpBar = document.getElementById('battle-sixth-hp-bar');
        const hpVal = document.getElementById('battle-sixth-hp-val');
        const mpBar = document.getElementById('battle-sixth-mp-bar');
        const mpVal = document.getElementById('battle-sixth-mp-val');
        const spBar = document.getElementById('battle-sixth-sp-bar');
        const spVal = document.getElementById('battle-sixth-sp-val');
        const rsvBar = document.getElementById('battle-sixth-rsv-bar');
        const rsvVal = document.getElementById('battle-sixth-rsv-val');
        if (lvEl) lvEl.textContent = `Lv. ${p.level}`;
        if (hpBar) hpBar.style.width = `${Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100))}%`;
        if (hpVal) hpVal.textContent = `${p.hp}/${p.maxHp}`;
        if (mpBar) mpBar.style.width = `${Math.max(0, Math.min(100, (p.mp / Math.max(1, p.maxMp)) * 100))}%`;
        if (mpVal) mpVal.textContent = `${p.mp}/${p.maxMp}`;
        if (spBar) spBar.style.width = `${Math.max(0, Math.min(100, ((p.sp ?? 0) / Math.max(1, p.maxSp ?? 1)) * 100))}%`;
        if (spVal) spVal.textContent = `${p.sp ?? 0}/${p.maxSp ?? 1}`;
        const pemRsv = Math.max(0, Math.min(100, Math.round(snap.finalPembertonResolve ?? 0)));
        if (rsvBar) {
          rsvBar.style.width = `${pemRsv}%`;
          rsvBar.classList.toggle('full', pemRsv >= 100);
        }
        if (rsvVal) rsvVal.textContent = `${pemRsv}%`;
        battleSixthBox.classList.toggle('ko', p.hp <= 0);
      }
    }
    this.battleBrentBox.classList.toggle('hidden', pemAbsentBattle || soloNickReunion);
    this.battlePathBox.classList.toggle('hidden', soloNickReunion);
    this.battlePartyStatus.classList.toggle('has-three', !soloNickReunion && !isMergedBattle && snap.sullivanInBattle && !pemAbsentBattle);
    this.battlePartyStatus.classList.toggle('has-four', isMergedBattle && !snap.finalBattleSixParty);
    this.battlePartyStatus.classList.toggle('has-six', Boolean(snap.finalBattleSixParty));
    this.battleSullivanBox.classList.toggle('hidden', !soloNickReunion && !snap.sullivanInBattle && !isMergedBattle);

    const chainContribs = snap.brotherhoodChainContributors ?? [];
    const mergedChainContribs = snap.mergedChainContributors ?? [];
    const syncChainBadge = (boxEl: HTMLElement, memberId: 'brent' | 'path' | 'sullivan') => {
      const header = boxEl.querySelector('.hero-header');
      if (!header) return;
      let badge = header.querySelector('.chain-ready-badge') as HTMLElement | null;
      const inChain = gameStore.isLlewPartyActive() && chainContribs.includes(memberId);
      if (inChain) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'chain-ready-badge';
          badge.textContent = '★ In Chain';
          badge.title = 'Already contributed to the active Brotherhood Chain';
          header.appendChild(badge);
        }
        badge.classList.remove('hidden');
      } else if (badge) {
        badge.classList.add('hidden');
      }
    };
    const syncMergedChainBadge = (boxEl: HTMLElement | null, broId: 'orion' | 'hawke' | 'pemberton') => {
      if (!boxEl) return;
      const header = boxEl.querySelector('.hero-header');
      if (!header) return;
      let badge = header.querySelector('.chain-ready-badge') as HTMLElement | null;
      const inChain = isMergedBattle && mergedChainContribs.includes(broId);
      if (inChain) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'chain-ready-badge';
          badge.textContent = '★ In Chain';
          badge.title = 'Already contributed to the active House Llew Chain';
          header.appendChild(badge);
        }
        badge.classList.remove('hidden');
      } else if (badge) {
        badge.classList.add('hidden');
      }
    };
    syncMergedChainBadge(battleFourthBox, 'hawke');
    syncMergedChainBadge(battleFifthBox, 'orion');
    syncMergedChainBadge(battleSixthBox, 'pemberton');
    if (isMergedBattle && !snap.finalBattleSixParty) {
      syncMergedChainBadge(this.battleSullivanBox, 'orion');
    }

    this.battleBrentLv.textContent = `Lv. ${s.level}`;
    this.battleBrentHpBar.style.width = `${Math.max(0, Math.min(100, (s.hp / Math.max(1, s.maxHp)) * 100))}%`;
    this.battleBrentHpVal.textContent = `${s.hp}/${s.maxHp}`;
    this.battleBrentMpBar.style.width = `${Math.max(0, Math.min(100, (s.mp / Math.max(1, s.maxMp)) * 100))}%`;
    this.battleBrentMpVal.textContent = `${s.mp}/${s.maxMp}`;
    this.battleBrentSpBar.style.width = `${Math.max(0, Math.min(100, ((s.sp ?? 0) / Math.max(1, s.maxSp ?? 1)) * 100))}%`;
    this.battleBrentSpVal.textContent = `${s.sp ?? 0}/${s.maxSp ?? 0}`;
    this.battleBrentRsvBar.style.width = `${Math.max(0, Math.min(100, rsv.brent ?? 0))}%`;
    this.battleBrentRsvBar.classList.toggle('full', (rsv.brent ?? 0) >= 100);
    this.battleBrentRsvVal.textContent = `${rsv.brent ?? 0}%`;
    this.battleBrentBox.classList.toggle('active-turn', !pemAbsentBattle && !soloNickReunion && snap.turn === 'brent');
    this.battleBrentBox.classList.remove('resolve-ready');
    this.battleBrentBox.classList.toggle('ko', s.hp <= 0);
    this.battleBrentBox.classList.toggle(
      'veiled-active',
      isHearthguardBattle && Boolean(snap.veiledTransformActive?.sullivan || snap.sullivanVeiled)
    );
    syncChainBadge(this.battleBrentBox, 'brent');
    this.battleBrentBox.style.cursor =
      this.selectingMendTarget || this.selectingMoraleTarget || (this.selectingReviveTarget && s.hp <= 0)
        ? 'pointer'
        : '';

    this.battlePathLv.textContent = `Lv. ${c.level}`;
    this.battlePathHpBar.style.width = `${Math.max(0, Math.min(100, (c.hp / Math.max(1, c.maxHp)) * 100))}%`;
    this.battlePathHpVal.textContent = `${c.hp}/${c.maxHp}`;
    this.battlePathMpBar.style.width = `${Math.max(0, Math.min(100, (c.mp / Math.max(1, c.maxMp)) * 100))}%`;
    this.battlePathMpVal.textContent = `${c.mp}/${c.maxMp}`;
    this.battlePathSpBar.style.width = `${Math.max(0, Math.min(100, ((c.sp ?? 0) / Math.max(1, c.maxSp ?? 1)) * 100))}%`;
    this.battlePathSpVal.textContent = `${c.sp ?? 0}/${c.maxSp ?? 0}`;
    this.battlePathRsvBar.style.width = `${Math.max(0, Math.min(100, rsv.path ?? 0))}%`;
    this.battlePathRsvBar.classList.toggle('full', (rsv.path ?? 0) >= 100);
    this.battlePathRsvVal.textContent = `${rsv.path ?? 0}%`;
    this.battlePathBox.classList.toggle('active-turn', !soloNickReunion && snap.turn === 'path');
    this.battlePathBox.classList.remove('resolve-ready');
    this.battlePathBox.classList.toggle('ko', c.hp <= 0);
    syncChainBadge(this.battlePathBox, 'path');
    this.battlePathBox.style.cursor =
      this.selectingMendTarget || this.selectingMoraleTarget || (this.selectingReviveTarget && c.hp <= 0)
        ? 'pointer'
        : '';

    if ((snap.sullivanInBattle && !isMergedBattle) || snap.finalBattleSixParty) {
      const showSlot3Veiled = !isHearthguardBattle && !isLlewTurn && Boolean(snap.sullivanVeiled);
      this.battleSullivanLv.textContent = nickActiveInBattle ? 'Lv. ???' : `Lv. ${sul.level}`;
      this.battleSullivanHpBar.style.width = `${Math.max(0, Math.min(100, (sul.hp / Math.max(1, sul.maxHp)) * 100))}%`;
      this.battleSullivanHpVal.textContent = `${sul.hp}/${sul.maxHp}`;
      this.battleSullivanMpBar.style.width = `${Math.max(0, Math.min(100, (sul.mp / Math.max(1, sul.maxMp)) * 100))}%`;
      this.battleSullivanMpVal.textContent = `${sul.mp}/${sul.maxMp}`;
      this.battleSullivanSpBar.style.width = `${Math.max(0, Math.min(100, ((sul.sp ?? 0) / Math.max(1, sul.maxSp ?? 1)) * 100))}%`;
      this.battleSullivanSpVal.textContent = `${sul.sp ?? 0}/${sul.maxSp ?? 0}`;
      this.battleSullivanRsvBar.style.width = `${Math.max(0, Math.min(100, rsv.sullivan ?? 0))}%`;
      this.battleSullivanRsvBar.classList.toggle('full', (rsv.sullivan ?? 0) >= 100);
      this.battleSullivanRsvVal.textContent = `${rsv.sullivan ?? 0}%`;
      this.battleSullivanBox.classList.toggle('active-turn', snap.turn === 'sullivan');
      this.battleSullivanBox.classList.remove('resolve-ready');
      this.battleSullivanBox.classList.toggle('ko', sul.hp <= 0);
      syncChainBadge(this.battleSullivanBox, 'sullivan');
      this.battleSullivanBox.classList.toggle('veiled-active', showSlot3Veiled);
      this.battleSullivanVeiledBadge.classList.toggle('hidden', !showSlot3Veiled);
      this.battleSullivanBox.style.cursor =
        this.selectingMendTarget || this.selectingMoraleTarget || (this.selectingReviveTarget && sul.hp <= 0)
          ? 'pointer'
          : '';
      this.battleSullivanPortrait.classList.toggle('hidden', showSlot3Veiled);
      if (showSlot3Veiled && gameStore.sullivanStarlightUnlocked) {
        this.battleSullivanPortraitVeiled.src = 'assets/sprites/portrait_starlight_sullivan.png';
      } else {
        this.battleSullivanPortraitVeiled.src = 'assets/sprites/portrait_sullivan_veiled.png';
      }
      this.battleSullivanPortraitVeiled.classList.toggle('hidden', !showSlot3Veiled);
    }

    // Dedicated Active Buffs panel to the left of the Battle UI dock
    const activeBuffEntries: Array<{ label: string; turns: string; cls: string }> = [];
    if (snap.wardTurns > 0) {
      const wardTag =
        snap.wardType === 'crimson_flurry'
          ? 'Golden Flurry'
          : snap.wardType === 'bastion'
            ? "Marshal's Bastion"
            : snap.wardType === 'briar_aegis'
              ? 'Briar-Aegis'
              : snap.wardType === 'solaris'
                ? 'Solaris Mirror'
                : snap.wardType === 'aegis'
                  ? 'Frost-Aegis'
            : snap.wardType === 'thorns'
              ? 'Wildflame Ward'
              : snap.wardType === 'banish'
                ? 'Storm-Banish'
                : snap.wardType === 'clockwork_auto_ward'
                  ? '⚙ Auto-Ward'
                  : snap.wardType === 'clockwork_smoke'
                    ? '⚙ Aether Smoke Ward'
                    : 'Ember Ward';
      const wardPrefix =
        snap.wardType === 'clockwork_auto_ward' || snap.wardType === 'clockwork_smoke' ? '' : '🛡 ';
      activeBuffEntries.push({
        label: `${wardPrefix}${wardTag}`,
        turns: `${snap.wardTurns}t`,
        cls: snap.wardType === 'clockwork_smoke' ? 'buff-veil' : 'buff-ward',
      });
    }
    if (snap.calmTurns > 0) {
      activeBuffEntries.push({ label: '🌿 Soothing Aura', turns: `${snap.calmTurns}t`, cls: 'buff-aura' });
    }
    if (snap.echoVeilTurns > 0) {
      const veilName = nickActiveInBattle ? '🃏 Fortune Ward' : '✦ Echo Veil';
      activeBuffEntries.push({ label: veilName, turns: `${snap.echoVeilTurns}t`, cls: 'buff-veil' });
    }
    if ((snap.gritTurns ?? 0) > 0) {
      const gritSpec = gameStore.getLlewSkillSpec('llew_hawke_grit', snap.gritRank ?? 0);
      activeBuffEntries.push({
        label: `🌪 ${gritSpec.shortTitle} (+${gritSpec.evadeBonusPct ?? 14}% Evade)`,
        turns: `${snap.gritTurns}t`,
        cls: 'buff-ward',
      });
    }
    if ((snap.nickFuryBuffTurns ?? 0) > 0) {
      activeBuffEntries.push({
        label: '🔥 Wheel of Fury (+30% ATK)',
        turns: `${snap.nickFuryBuffTurns}t`,
        cls: 'buff-card-fury',
      });
    }
    if ((snap.nickWellspringTurns ?? 0) > 0) {
      activeBuffEntries.push({
        label: '✨ Wellspring (+12 WP/t)',
        turns: `${snap.nickWellspringTurns}t`,
        cls: 'buff-card-wellspring',
      });
    }
    if ((snap.brentHasteTurns ?? 0) > 0) {
      activeBuffEntries.push({
        label: '⚡ Brent Haste (2× Act)',
        turns: `${snap.brentHasteTurns}t`,
        cls: 'buff-card-haste',
      });
    }
    if ((snap.pathHasteTurns ?? 0) > 0) {
      activeBuffEntries.push({
        label: '⚡ Path Haste (2× Act)',
        turns: `${snap.pathHasteTurns}t`,
        cls: 'buff-card-haste',
      });
    }
    if (snap.activeClockworkBuffs && snap.activeClockworkBuffs.length > 0) {
      for (const cw of snap.activeClockworkBuffs) {
        activeBuffEntries.push({
          label: cw.label,
          turns: cw.tag,
          cls: cw.cls,
        });
      }
    }
    if (snap.activeMealBuff) {
      activeBuffEntries.push({
        label: `🍲 ${snap.activeMealBuff.name}`,
        turns: `${snap.activeMealBuff.battlesLeft}b`,
        cls: 'buff-aura',
      });
    }
    if (snap.activeAlchemyBuff) {
      activeBuffEntries.push({
        label: `⚗ ${snap.activeAlchemyBuff.name}`,
        turns: `${snap.activeAlchemyBuff.battlesLeft}b`,
        cls: 'buff-veil',
      });
    }

    if (isLlewTurn && (snap.brotherhoodChainContributors?.length ?? 0) > 0) {
      const shortMap: Record<'brent' | 'path' | 'sullivan', string> = { brent: 'Pem', path: 'Orion', sullivan: 'Hawke' };
      const names = (snap.brotherhoodChainContributors ?? []).map((id) => shortMap[id]).join(' + ');
      activeBuffEntries.push({
        label: `★ Chain Ready: ${names}`,
        turns: `${snap.brotherhoodChainContributors!.length}/${pemAbsentBattle ? 2 : 3}`,
        cls: 'buff-aura',
      });
    }
    if (isMergedBattle && (snap.mergedChainContributors?.length ?? 0) > 0) {
      const names = (snap.mergedChainContributors ?? [])
        .map((id) => (id === 'pemberton' ? 'Pemberton' : id === 'orion' ? 'Orion' : 'Hawke'))
        .join(' + ');
      activeBuffEntries.push({
        label: `★ Chain Ready: ${names}`,
        turns: `${snap.mergedChainContributors!.length}/${snap.finalBattleSixParty ? 3 : 2}`,
        cls: 'buff-aura',
      });
    }

    if ((snap.bossStaggeredTurns ?? 0) > 0) {
      activeBuffEntries.push({
        label: '💥 Boss Staggered (+25% DMG)',
        turns: `${snap.bossStaggeredTurns}t`,
        cls: 'buff-boss-stagger',
      });
    }

    if (snap.defendingHeroes && snap.defendingHeroes.length > 0) {
      const nameFor = (id: 'brent' | 'path' | 'sullivan' | 'orion' | 'hawke'): string =>
        id === 'orion'
          ? 'Orion'
          : id === 'hawke'
            ? 'Hawke'
            : isHearthguardBattle
              ? id === 'brent'
                ? 'Sullivan'
                : id === 'path'
                  ? 'Pemberton'
                  : 'Lady Llew'
              : isLlewTurn
                ? id === 'brent'
                  ? 'Pem'
                  : id === 'path'
                    ? 'Orion'
                    : 'Hawke'
                : id === 'brent'
                  ? 'Brent'
                  : id === 'path'
                    ? 'Path'
                    : nickActiveInBattle
                      ? 'Nick'
                      : 'Sullivan';
      for (const hid of snap.defendingHeroes) {
        activeBuffEntries.push({
          label: `🛡 ${nameFor(hid)}: Defending (-50% DMG)`,
          turns: 'Guard',
          cls: 'buff-defend',
        });
      }
    }

    if (snap.activeDebuffs && snap.activeDebuffs.length > 0) {
      for (const db of snap.activeDebuffs) {
        activeBuffEntries.push({
          label: db.label,
          turns: db.tag,
          cls: db.cls,
        });
      }
    }

    // Top-of-Screen Storybook Boss Wind-Up Warning Box
    if (this.battleWindUpWarning) {
      const wu = snap.bossWindUp;
      const showWindUp = Boolean(wu && wu.active && snap.turn !== 'victory' && snap.turn !== 'defeat');
      const chatterVisible = Boolean(
        snap.bossChatter && snap.bossChatter.active && snap.turn !== 'victory' && snap.turn !== 'defeat'
      );
      if (!showWindUp || !wu) {
        this.battleWindUpWarning.classList.add('hidden');
        this.battleWindUpWarning.classList.remove('desperation', 'stacked-below-chatter');
        if (!wu || !wu.active) {
          this.lastWindUpSeq = -1;
        }
      } else {
        this.battleWindUpWarning.classList.remove('hidden');
        this.battleWindUpWarning.classList.toggle('desperation', Boolean(wu.desperation));
        this.battleWindUpWarning.classList.toggle('stacked-below-chatter', chatterVisible);
        if (wu.seq !== this.lastWindUpSeq) {
          this.lastWindUpSeq = wu.seq;
          // Retrigger entrance animation cleanly on a fresh wind-up
          this.battleWindUpWarning.style.animation = 'none';
          void this.battleWindUpWarning.offsetHeight;
          this.battleWindUpWarning.style.animation = '';
        }
        if (this.battleWindUpHeader) {
          this.battleWindUpHeader.textContent = wu.desperation
            ? '⚠ LOW-HP DESPERATION SURGE — BOSS WIND-UP!'
            : '⚠ BOSS WIND-UP — INCOMING HEAVY ATTACK!';
        }
        if (this.battleWindUpTitle) {
          this.battleWindUpTitle.textContent = `${wu.bossName} is charging ${wu.moveName}!`;
        }
        if (this.battleWindUpTags) {
          this.battleWindUpTags.innerHTML = '';
          const addTag = (text: string, extraCls = '') => {
            const span = document.createElement('span');
            span.className = `battle-windup-tag${extraCls ? ` ${extraCls}` : ''}`;
            span.textContent = text;
            this.battleWindUpTags!.appendChild(span);
          };
          addTag(
            wu.delivery === 'shockwave'
              ? '🌊 Party-Wide Shockwave (AoE)'
              : '🗡 Armor-Piercing Strike (Single Target)'
          );
          if (wu.debuff === 'stagger') {
            addTag('💫 Inflicts: Stagger (Delays Turn)', 'tag-debuff');
          } else if (wu.debuff !== 'none') {
            const dotLabel =
              wu.debuff === 'bleed'
                ? '🩸 Bleed'
                : wu.debuff === 'blight'
                  ? '☠ Blight'
                  : wu.debuff === 'frostbite'
                    ? '❄ Frostbite'
                    : '🔥 Burn';
            const turnsLabel = wu.debuffTurns ? ` (${wu.debuffTurns}t DoT)` : ' (DoT)';
            addTag(`Inflicts: ${dotLabel}${turnsLabel}`, 'tag-debuff');
          }
          if (wu.desperation) {
            addTag('🔥 Low-HP Surge (+28% Power)', 'tag-desperation');
          }
        }
        if (this.battleWindUpTip) {
          this.battleWindUpTip.textContent = wu.tip;
        }
      }
    }

    if (this.battleBossChatter) {
      const bc = snap.bossChatter;
      const showChatter = Boolean(bc && bc.active && snap.turn !== 'victory' && snap.turn !== 'defeat');
      const windUpVisible = Boolean(
        snap.bossWindUp && snap.bossWindUp.active && snap.turn !== 'victory' && snap.turn !== 'defeat'
      );
      const regenVisible = Boolean(
        snap.wispRegenBanner && snap.wispRegenBanner.active && snap.turn !== 'victory' && snap.turn !== 'defeat'
      );
      if (!showChatter || !bc) {
        this.battleBossChatter.classList.add('hidden');
        this.battleBossChatter.classList.remove('stacked');
        if (!bc || !bc.active) {
          this.lastBossChatterSeq = -1;
        }
      } else {
        this.battleBossChatter.classList.remove('hidden');
        this.battleBossChatter.classList.remove('stacked');
        if (bc.seq !== this.lastBossChatterSeq) {
          this.lastBossChatterSeq = bc.seq;
          this.battleBossChatter.style.animation = 'none';
          void this.battleBossChatter.offsetHeight;
          this.battleBossChatter.style.animation = '';
        }
        const meta = PORTRAIT_META[bc.portrait] ?? PORTRAIT_META.narrator;
        if (this.battleBossChatterImg) {
          this.battleBossChatterImg.src = meta.src;
          this.battleBossChatterImg.alt = bc.speaker || meta.alt;
        }
        if (this.battleBossChatterSpeaker) {
          this.battleBossChatterSpeaker.textContent = bc.speaker;
        }
        if (this.battleBossChatterText) {
          this.battleBossChatterText.textContent = bc.text;
        }
      }
    }

    // Top-of-Screen Storybook Memory Wisp Regeneration Banner
    if (this.battleWispRegenBanner) {
      const wr = snap.wispRegenBanner;
      const showRegen = Boolean(wr && wr.active && snap.turn !== 'victory' && snap.turn !== 'defeat');
      const windUpVisible = Boolean(
        snap.bossWindUp && snap.bossWindUp.active && snap.turn !== 'victory' && snap.turn !== 'defeat'
      );
      const chatterVisible = Boolean(
        snap.bossChatter && snap.bossChatter.active && snap.turn !== 'victory' && snap.turn !== 'defeat'
      );
      if (!showRegen || !wr) {
        this.battleWispRegenBanner.classList.add('hidden');
        this.battleWispRegenBanner.classList.remove('stacked', 'stacked-below-chatter');
        if (!wr || !wr.active) {
          this.lastWispRegenSeq = -1;
        }
      } else {
        this.battleWispRegenBanner.classList.remove('hidden');
        this.battleWispRegenBanner.classList.toggle('stacked', windUpVisible);
        this.battleWispRegenBanner.classList.toggle('stacked-below-chatter', chatterVisible);
        if (wr.seq !== this.lastWispRegenSeq) {
          this.lastWispRegenSeq = wr.seq;
          this.battleWispRegenBanner.style.animation = 'none';
          void this.battleWispRegenBanner.offsetHeight;
          this.battleWispRegenBanner.style.animation = '';
        }
        if (this.battleWispRegenHeader) {
          this.battleWispRegenHeader.textContent = wr.header || '✦ MEMORY WISP REGENERATED! ✦';
        }
        if (this.battleWispRegenTitle) {
          this.battleWispRegenTitle.textContent = wr.title;
        }
        if (this.battleWispRegenSub) {
          this.battleWispRegenSub.textContent = wr.subtitle;
        }
      }
    }

    // Keep legacy inline badges hidden now that buffs live in the dedicated left Active Buffs box
    this.battleWardBadge.classList.add('hidden');
    this.battleCalmBadge.classList.add('hidden');
    this.battleEchoBadge.classList.add('hidden');

    if (this.battleBuffsPanel && this.battleBuffsList) {
      if (activeBuffEntries.length === 0 && !isLlewTurn && !isMergedBattle && !isHearthguardBattle) {
        this.battleBuffsPanel.classList.add('hidden');
        this.battleBuffsList.innerHTML = '';
      } else {
        this.battleBuffsPanel.classList.remove('hidden');
        this.battleBuffsList.innerHTML = '';
        if (activeBuffEntries.length === 0) {
          const emptyRow = document.createElement('div');
          emptyRow.className = 'battle-buff-item';
          emptyRow.style.opacity = '0.68';
          emptyRow.textContent = 'No active buffs or debuffs';
          this.battleBuffsList.appendChild(emptyRow);
        } else {
          for (const entry of activeBuffEntries) {
            const row = document.createElement('div');
            row.className = `battle-buff-item ${entry.cls}`;
            const lbl = document.createElement('span');
            lbl.textContent = entry.label;
            const tEl = document.createElement('span');
            tEl.className = 'battle-buff-turns';
            tEl.textContent = entry.turns;
            row.append(lbl, tEl);
            this.battleBuffsList.appendChild(row);
          }
        }
      }
    }

    const canAct =
      snap.turn === 'brent' ||
      snap.turn === 'path' ||
      snap.turn === 'sullivan' ||
      snap.turn === 'orion' ||
      snap.turn === 'hawke' ||
      snap.turn === 'pemberton';
    const isFreshHeroTurn = canAct && snap.turn !== this.lastBattleTurn;
    this.lastBattleTurn = snap.turn;
    const hideUtilities = Boolean(snap.customParty?.hideUtilityButtons);
    const mOrion = snap.mergedStoryBattle ? (snap.mergedOrion ?? gameStore.getMergedOrionStats()) : null;
    const mHawke = snap.mergedStoryBattle ? (snap.mergedHawke ?? gameStore.getMergedHawkeStats()) : null;
    const fPem = snap.finalBattleSixParty ? (snap.finalPemberton ?? gameStore.finalBattleSixRoster?.pemberton ?? null) : null;
    const anchorHurt = Boolean(snap.starwellBreach?.active && snap.starwellBreach.anchorHp < snap.starwellBreach.anchorMaxHp);
    const anyHurt =
      (!pemAbsentBattle && s.hp < s.maxHp) ||
      c.hp < c.maxHp ||
      (snap.sullivanInBattle && sul.hp < sul.maxHp) ||
      Boolean(mOrion && mOrion.hp < mOrion.maxHp) ||
      Boolean(mHawke && mHawke.hp < mHawke.maxHp) ||
      Boolean(fPem && fPem.hp < fPem.maxHp) ||
      anchorHurt;
    const actorNeedsRestore =
      snap.turn === 'brent' && !pemAbsentBattle
        ? s.hp < s.maxHp || s.mp < s.maxMp || s.sp < s.maxSp
        : snap.turn === 'path'
          ? c.hp < c.maxHp || c.mp < c.maxMp || c.sp < c.maxSp
          : snap.turn === 'sullivan'
            ? sul.hp < sul.maxHp || sul.mp < sul.maxMp || sul.sp < sul.maxSp
            : false;

    const anyLivingNeedsRestore = soloNickReunion
      ? sul.hp > 0 && (sul.hp < sul.maxHp || sul.mp < sul.maxMp || sul.sp < sul.maxSp)
      : (!pemAbsentBattle && s.hp > 0 && (s.hp < s.maxHp || s.mp < s.maxMp || s.sp < s.maxSp)) ||
        (c.hp > 0 && (c.hp < c.maxHp || c.mp < c.maxMp || c.sp < c.maxSp)) ||
        (snap.sullivanInBattle && sul.hp > 0 && (sul.hp < sul.maxHp || sul.mp < sul.maxMp || sul.sp < sul.maxSp)) ||
        Boolean(mOrion && mOrion.hp > 0 && (mOrion.hp < mOrion.maxHp || mOrion.mp < mOrion.maxMp || (mOrion.sp ?? 0) < (mOrion.maxSp ?? 60))) ||
        Boolean(mHawke && mHawke.hp > 0 && (mHawke.hp < mHawke.maxHp || mHawke.mp < mHawke.maxMp || (mHawke.sp ?? 0) < (mHawke.maxSp ?? 60))) ||
        Boolean(fPem && fPem.hp > 0 && (fPem.hp < fPem.maxHp || fPem.mp < fPem.maxMp || (fPem.sp ?? 0) < (fPem.maxSp ?? 60))) ||
        anchorHurt;
    const anyFallen = soloNickReunion
      ? sul.hp <= 0
      : (!pemAbsentBattle && s.hp <= 0) ||
        c.hp <= 0 ||
        (snap.sullivanInBattle && sul.hp <= 0) ||
        Boolean(mOrion && mOrion.hp <= 0) ||
        Boolean(mHawke && mHawke.hp <= 0) ||
        Boolean(fPem && fPem.hp <= 0);
    const revivalTonics = s.revivalTonics ?? 0;
    const ownedRestorativePotions = RESTORATIVE_POTIONS.map((def) => ({
      def,
      qty: gameStore.restorativePotions[def.id] ?? 0,
    })).filter((entry) => entry.qty > 0);
    const totalUpgradedRestoratives = ownedRestorativePotions.reduce((sum, entry) => sum + entry.qty, 0);
    const totalBattleItems = Math.max(0, s.potions) + Math.max(0, revivalTonics) + totalUpgradedRestoratives;

    // Unified left-column "Items" button + parchment Battle Inventory popup (strictly HP/WP/SP/revive restorative items only)
    const thirdHeroLabel = nickActiveInBattle ? 'Nick' : 'Sullivan';
    if (hideUtilities || !canAct || totalBattleItems <= 0) {
      this.battleItemsOpen = false;
    }
    this.battleItemsCount.textContent = String(totalBattleItems);
    this.btnBattleItems.classList.toggle('open', this.battleItemsOpen);
    this.btnBattleItems.disabled = hideUtilities || !canAct || totalBattleItems <= 0;
    this.btnBattleItems.removeAttribute('title');
    this.btnBattleItems.setAttribute(
      'data-tooltip',
      hideUtilities
        ? 'Not available during this story confrontation'
        : totalBattleItems <= 0
          ? 'No restorative consumables in your satchel'
          : `Open Battle Satchel (${totalBattleItems} restorative item${totalBattleItems === 1 ? '' : 's'})`
    );
    if (this.battleItemsPopover) {
      this.battleItemsPopover.classList.toggle('hidden', !this.battleItemsOpen);
      if (this.battleItemsOpen) {
        this.battleItemsPopover.innerHTML = '';
        const head = document.createElement('div');
        head.className = 'battle-gadgets-popover-head';
        head.innerHTML = `<span>✦ Battle Satchel</span><button type="button" class="btn-secondary" style="font-size:10px;padding:1px 6px;line-height:1.1;">Close</button>`;
        head.querySelector('button')?.addEventListener('click', () => {
          this.battleItemsOpen = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        });
        this.battleItemsPopover.appendChild(head);

        // Upgraded restorative potions/elixirs/tonics first
        for (const { def, qty } of ownedRestorativePotions) {
          const itemBtn = document.createElement('button');
          itemBtn.type = 'button';
          itemBtn.className = 'battle-gadget-item-btn';
          const canUseItem = def.targetMode === 'fallen_ally' ? anyFallen : anyLivingNeedsRestore;
          itemBtn.disabled = !canUseItem;
          const subText =
            def.targetMode === 'fallen_ally'
              ? anyFallen
                ? def.battleSub
                : 'No fallen allies to revive'
              : anyLivingNeedsRestore
                ? def.battleSub
                : 'All living allies are at full HP, WP & SP';
          itemBtn.innerHTML = `<span class="battle-gadget-item-title">${def.icon} ${def.name} (×${qty})</span><span class="battle-gadget-item-sub">${subText}</span>`;
          itemBtn.addEventListener('click', () => {
            if (!canUseItem) return;
            this.battleItemsOpen = false;
            if (def.targetMode === 'all_living') {
              this.selectingCordialTarget = false;
              this.selectedRestorativePotionId = null;
              gameEvents.emit('battle:command', `use_${def.id}` as BattleCommand);
            } else if (def.targetMode === 'fallen_ally') {
              this.selectedReviveItemId = 'grand_revival_elixir';
              this.selectingReviveTarget = true;
              if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
            } else {
              this.selectedRestorativePotionId = def.id;
              this.selectingCordialTarget = true;
              if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
            }
          });
          this.battleItemsPopover.appendChild(itemBtn);
        }

        if (s.potions > 0) {
          const potBtn = document.createElement('button');
          potBtn.type = 'button';
          potBtn.className = 'battle-gadget-item-btn';
          potBtn.disabled = !anyLivingNeedsRestore;
          potBtn.innerHTML = `<span class="battle-gadget-item-title">🧪 Traveler's Cordial (×${s.potions})</span><span class="battle-gadget-item-sub">${anyLivingNeedsRestore ? 'Choose a living ally (+45 HP, +18 WP, +22 SP)' : 'All living allies are at full HP, WP & SP'}</span>`;
          potBtn.addEventListener('click', () => {
            if (!anyLivingNeedsRestore) return;
            this.battleItemsOpen = false;
            this.selectedRestorativePotionId = null;
            this.selectingCordialTarget = true;
            if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
          });
          this.battleItemsPopover.appendChild(potBtn);
        }

        if (revivalTonics > 0) {
          const revBtn = document.createElement('button');
          revBtn.type = 'button';
          revBtn.className = 'battle-gadget-item-btn';
          revBtn.disabled = !anyFallen;
          revBtn.innerHTML = `<span class="battle-gadget-item-title">✦ Revival Tonic (×${revivalTonics})</span><span class="battle-gadget-item-sub">${anyFallen ? 'Choose a fallen (0 HP) ally to revive to 50% HP' : 'No fallen allies to revive'}</span>`;
          revBtn.addEventListener('click', () => {
            if (!anyFallen) return;
            this.battleItemsOpen = false;
            this.selectedReviveItemId = 'revival_tonic';
            this.selectingReviveTarget = true;
            if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
          });
          this.battleItemsPopover.appendChild(revBtn);
        }

        if (gameStore.activeMealBuff || gameStore.activeAlchemyBuff) {
          const note = document.createElement('div');
          note.style.cssText = 'font-size:10.5px;color:#5a3b1c;padding:4px 6px;border-top:1px dashed rgba(107,69,34,0.28);';
          const activeLabels: string[] = [];
          if (gameStore.activeMealBuff) activeLabels.push(`Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft}b)`);
          if (gameStore.activeAlchemyBuff) activeLabels.push(`Elixir: ${gameStore.activeAlchemyBuff.name} (${gameStore.activeAlchemyBuff.battlesLeft}b)`);
          note.textContent = `Active: ${activeLabels.join(' • ')}`;
          this.battleItemsPopover.appendChild(note);
        }
      }
    }

    this.btnBattleDefend.disabled = !canAct;
    this.btnBattleDefend.removeAttribute('title');
    this.btnBattleDefend.setAttribute('data-tooltip', 'Guard and pass this turn without attacking or spending WP.');
    const fleeBlocked = hideUtilities || Boolean(snap.finalBattleSixParty);
    this.btnBattleFlee.disabled = fleeBlocked || !canAct;
    this.btnBattleFlee.removeAttribute('title');
    this.btnBattleFlee.setAttribute(
      'data-tooltip',
      fleeBlocked ? 'Cannot flee this confrontation.' : 'Retreat from non-storyline battles back to the road.'
    );

    const ownedGadgets = BATTLE_GADGETS.map((gad) => ({
      gad,
      qty: gameStore.battleGadgets[gad.id] ?? 0,
    })).filter((entry) => entry.qty > 0);
    const totalGadgets = ownedGadgets.reduce((sum, entry) => sum + entry.qty, 0);
    const gadgetsUnlocked = isLlewTurn
      ? gameStore.seenStoryBeats.has('llew_story_finch_gadget_gifted') ||
        gameStore.seenStoryBeats.has('llew_story_finch_prototype_accepted') ||
        gameStore.seenStoryBeats.has('branwen_home_finch_hawke_talk') ||
        totalGadgets > 0
      : gameStore.seenStoryBeats.has('finch_workbench_unlocked') ||
        gameStore.seenStoryBeats.has('branwen_home_finch_hawke_talk') ||
        gameStore.seenStoryBeats.has('branwen_home_farewell_finch_done') ||
        totalGadgets > 0;
    const showGadgetsBtn = gadgetsUnlocked && !hideUtilities;
    if (!showGadgetsBtn || !canAct || totalGadgets <= 0) {
      this.battleGadgetsOpen = false;
    }
    if (this.btnBattleGadgets) {
      this.btnBattleGadgets.classList.toggle('hidden', !showGadgetsBtn);
      this.btnBattleGadgets.classList.toggle('open', this.battleGadgetsOpen);
      this.btnBattleGadgets.disabled = !showGadgetsBtn || !canAct || totalGadgets <= 0;
      this.btnBattleGadgets.removeAttribute('title');
      this.btnBattleGadgets.setAttribute(
        'data-tooltip',
        totalGadgets <= 0
          ? "No Battle Gadgets carried — craft them at Finch's Tinkerer's Workbench!"
          : `Open Battle Gadgets pouch (${totalGadgets} ready)`
      );
    }
    if (this.battleGadgetsCount) {
      this.battleGadgetsCount.textContent = String(totalGadgets);
    }
    if (this.battleGadgetsPopover) {
      this.battleGadgetsPopover.classList.toggle('hidden', !this.battleGadgetsOpen);
      if (this.battleGadgetsOpen) {
        this.battleGadgetsPopover.innerHTML = '';
        const head = document.createElement('div');
        head.className = 'battle-gadgets-popover-head';
        head.innerHTML = `<span>⚙ Finch's Battle Gadgets</span><button type="button" class="btn-secondary" style="font-size:10px;padding:1px 6px;line-height:1.1;">Close</button>`;
        head.querySelector('button')?.addEventListener('click', () => {
          this.battleGadgetsOpen = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        });
        this.battleGadgetsPopover.appendChild(head);
        for (const { gad, qty } of ownedGadgets) {
          const gBtn = document.createElement('button');
          gBtn.type = 'button';
          gBtn.className = 'battle-gadget-item-btn';
          gBtn.setAttribute('data-tooltip', gad.description);
          gBtn.innerHTML = `<span class="battle-gadget-item-title">⚙ ${gad.shortLabel} (×${qty})</span><span class="battle-gadget-item-sub">${gad.effectSummary}</span>`;
          gBtn.addEventListener('click', () => {
            if (!this.activeBattleActor) return;
            this.battleGadgetsOpen = false;
            gameEvents.emit('battle:command', gad.id);
          });
          this.battleGadgetsPopover.appendChild(gBtn);
        }
      }
    }

    // Update Resolve Surge trigger button for the active (or displayed) hero across both B Story and L Story
    if (
      (!pemAbsentBattle && snap.turn === 'brent') ||
      snap.turn === 'path' ||
      snap.turn === 'sullivan'
    ) {
      this.lastDisplayResolveHero = snap.turn;
    } else if (pemAbsentBattle && this.lastDisplayResolveHero === 'brent') {
      this.lastDisplayResolveHero = 'path';
    } else if (this.lastDisplayResolveHero === 'sullivan' && !snap.sullivanInBattle) {
      this.lastDisplayResolveHero = pemAbsentBattle ? 'path' : 'brent';
    }
    const displayHero: PartyMemberId =
      (!pemAbsentBattle && snap.turn === 'brent') || snap.turn === 'path' || snap.turn === 'sullivan'
        ? snap.turn
        : pemAbsentBattle && this.lastDisplayResolveHero === 'brent'
          ? 'path'
          : this.lastDisplayResolveHero;
    const isMergedBroTurn = Boolean(snap.mergedStoryBattle && (snap.turn === 'orion' || snap.turn === 'hawke' || snap.turn === 'pemberton'));
    const heroResolve = isMergedBroTurn
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              snap.turn === 'pemberton'
                ? (snap.finalPembertonResolve ?? 0)
                : snap.turn === 'orion'
                  ? (snap.mergedResolve?.orion ?? rsv.sullivan ?? 0)
                  : (snap.mergedResolve?.hawke ?? 0)
            )
          )
        )
      : Math.max(0, Math.min(100, Math.round(rsv[displayHero] ?? 0)));
    const displayHeroShort = isMergedBroTurn
      ? snap.turn === 'pemberton'
        ? 'Pem'
        : snap.turn === 'orion'
          ? 'Orion'
          : 'Hawke'
      : isHearthguardBattle
        ? displayHero === 'brent'
          ? 'Sullivan'
          : displayHero === 'path'
            ? 'Pemberton'
            : 'Lady Llew'
        : isLlewTurn
          ? displayHero === 'brent'
            ? 'Pem'
            : displayHero === 'path'
              ? 'Orion'
              : 'Hawke'
          : displayHero === 'brent'
            ? 'Brent'
            : displayHero === 'path'
              ? 'Path'
              : nickActiveInBattle
                ? 'Nick'
                : 'Sullivan';
    const llewSurgeMap: Record<PartyMemberId, { name: string; description: string }> = {
      brent: {
        name: 'Tempest Flurry',
        description:
          'Pemberton unleashes a blinding twin-rapier barrage at 100% Resolve, carving through enemy defenses.',
      },
      path: {
        name: 'Shatter-Cleaver Surge',
        description:
          'Orion channels full Resolve into a crushing war-axe cleave that ignores half of enemy DEF.',
      },
      sullivan: {
        name: 'Aegis Breaker',
        description:
          'Hawke vaults into a thunderous greatsword arc that shatters enemy guard with full Resolve.',
      },
    };
    const hearthguardSurgeMap: Record<PartyMemberId, { name: string; description: string }> = {
      brent: RESOLVE_SURGE_INFO.sullivan,
      path: llewSurgeMap.brent,
      sullivan: {
        name: 'Sovereign Crossfire',
        description:
          'Lady Elenora unleashes a dazzling six-shot dual-pistol fusillade at 100% Resolve, piercing enemy guard.',
      },
    };
    const surgeInfo = isMergedBroTurn
      ? snap.turn === 'pemberton'
        ? llewSurgeMap.brent
        : snap.turn === 'orion'
          ? llewSurgeMap.path
          : llewSurgeMap.sullivan
      : isHearthguardBattle
        ? hearthguardSurgeMap[displayHero]
        : isLlewTurn
          ? llewSurgeMap[displayHero]
          : displayHero === 'sullivan' && nickActiveInBattle
            ? {
                name: 'Turn of the Wheel',
                description:
                  'A Fortune Keeper doesn\'t determine what Fortune weaves—draws a Fatespun card from Nick\'s deck for a useful buff or damage effect, with a rare chance at a devastating Astral Cataclysm.',
              }
            : RESOLVE_SURGE_INFO[displayHero];
    const heroResolveFull = !hideUtilities && heroResolve >= 100;
    const surgeReady = heroResolveFull && canAct;
    this.btnResolveSurge.classList.toggle('ready', heroResolveFull);
    this.btnResolveSurge.disabled = !surgeReady;
    this.resolveSurgeLabel.textContent = hideUtilities
      ? '✦ House Llew'
      : surgeReady
        ? `★ ${surgeInfo.name} [R]`
        : heroResolveFull
          ? `★ ${surgeInfo.name} (READY)`
          : `✦ ${displayHeroShort} Resolve ${heroResolve}%`;
    this.btnResolveSurge.removeAttribute('title');
    this.btnResolveSurge.setAttribute(
      'data-tooltip',
      hideUtilities
        ? 'House Llew stands united against Graham Greaves.'
        : `${surgeInfo.name} (Resolve Surge — 100% Resolve, 0 WP): ${surgeInfo.description}`
    );
    if (isFreshHeroTurn && document.activeElement === this.btnResolveSurge) {
      this.btnResolveSurge.blur();
    }

    // Veiled Transformation toggle stance button (aligned flush left with Resolve Surge)
    if (this.btnVeiledTransform && this.veiledTransformLabel) {
      const isSullivanTurn =
        (isHearthguardBattle && displayHero === 'brent') ||
        (!isHearthguardBattle && !isLlewTurn && !isMergedBattle && displayHero === 'sullivan' && !nickActiveInBattle);
      const isPembertonTurn =
        (isHearthguardBattle && displayHero === 'path') ||
        (isLlewTurn && displayHero === 'brent') ||
        (Boolean(snap.finalBattleSixParty) && snap.turn === 'pemberton');
      const showSullivanToggle =
        !hideUtilities &&
        isSullivanTurn &&
        Boolean(snap.veiledTransformAvailable?.sullivan ?? (gameStore.sullivanVeiledUnlocked && !snap.hideSullivanUnveil));
      const showPembertonToggle =
        !hideUtilities &&
        isPembertonTurn &&
        Boolean(
          snap.veiledTransformAvailable?.pemberton ??
            (isHearthguardBattle || gameStore.seenStoryBeats.has('pemberton_crimson_transformed'))
        );

      if (showSullivanToggle || showPembertonToggle) {
        const isCrimson = showPembertonToggle;
        const isActiveForm = isCrimson
          ? Boolean(snap.veiledTransformActive?.pemberton)
          : Boolean(snap.veiledTransformActive?.sullivan || snap.sullivanVeiled);
        const isSullivanLockedByCrimsonDusk = !isCrimson && isActiveForm && (gameStore.crimsonDuskActive || Boolean(snap.finalBattleSixParty));
        const isPemLockedFinal = isCrimson && isActiveForm && Boolean(snap.finalBattleSixParty);
        this.btnVeiledTransform.classList.remove('hidden');
        this.btnVeiledTransform.classList.toggle('veiled-indigo', !isCrimson);
        this.btnVeiledTransform.classList.toggle('veiled-crimson', isCrimson);
        this.btnVeiledTransform.classList.toggle('active-form', isActiveForm);
        this.btnVeiledTransform.disabled = !canAct || isSullivanLockedByCrimsonDusk || isPemLockedFinal;
        this.veiledTransformLabel.textContent = isCrimson
          ? isPemLockedFinal
            ? '★ Crimson Duelist (Locked)'
            : isActiveForm
              ? '★ Crimson Duelist (Revert)'
              : '✦ Crimson Duelist'
          : isSullivanLockedByCrimsonDusk
            ? '★ Indigo Remnant (Locked)'
            : isActiveForm
              ? '★ Indigo Remnant (Revert)'
              : '✦ Indigo Remnant';
        this.btnVeiledTransform.setAttribute(
          'data-tooltip',
          isCrimson
            ? isActiveForm
              ? 'Active Crimson Duelist stance (+30% ATK, +35% SPD, empowered Rally). Click to revert.'
              : 'Move to center, transform into Crimson Duelist, and unleash a Scarlet AoE burst (+30% ATK, +35% SPD & empowered Rally).'
            : isSullivanLockedByCrimsonDusk
              ? 'Active Indigo Remnant stance (+30% ATK, +35% SPD, empowered support skills). Locked during Crimson Dusk—cannot revert to normal form.'
              : isActiveForm
                ? 'Active Indigo Remnant stance (+30% ATK, +35% SPD, empowered support skills). Click to revert.'
                : 'Move to center, transform into Indigo Remnant, and unleash an Indigo AoE burst (+30% ATK, +35% SPD & empowered support skills).'
        );
      } else {
        this.btnVeiledTransform.classList.add('hidden');
        this.btnVeiledTransform.classList.remove('veiled-indigo', 'veiled-crimson', 'active-form');
        this.btnVeiledTransform.disabled = true;
      }
    }

    // Build category tabs & dynamic command list
    type CmdItem = {
      cmd: BattleCommand | null;
      title: string;
      sub: string;
      cls?: string;
      disabled: boolean;
      tooltip?: string;
      category: string;
      onClick?: () => void;
    };

    this.battleCmdTabs.innerHTML = '';
    this.battleCommandsEl.innerHTML = '';
    this.battleCommandsEl.classList.remove('grid-four');
    this.slotCommands = [];

    if (snap.customCommands) {
      this.battleCommandsEl.classList.add('grid-four');
      for (const item of snap.customCommands) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = !canAct || Boolean(item.disabled);
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => {
          audioManager.unlock();
          gameEvents.emit('battle:command', item.id);
        });
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    if (canAct && this.selectingCordialTarget) {
      const firstHeroLabel = isHearthguardBattle ? 'Sullivan' : isLlewTurn ? 'Pemberton' : 'Brent';
      const secondHeroLabel = isHearthguardBattle ? 'Pemberton' : isLlewTurn ? 'Orion' : 'Path';
      const thirdHeroLabelLlewSafe = isHearthguardBattle ? 'Lady Llew' : isLlewTurn ? 'Hawke' : thirdHeroLabel;
      const bNeeds = !pemAbsentBattle && s.hp > 0 && (s.hp < s.maxHp || s.mp < s.maxMp || s.sp < s.maxSp);
      const pNeeds = c.hp > 0 && (c.hp < c.maxHp || c.mp < c.maxMp || c.sp < c.maxSp);
      const sNeeds = sul.hp > 0 && (sul.hp < sul.maxHp || sul.mp < sul.maxMp || sul.sp < sul.maxSp);
      const activePotionCmd: BattleCommand = this.selectedRestorativePotionId
        ? (`use_${this.selectedRestorativePotionId}` as BattleCommand)
        : 'heal';
      const cordialChoices: CmdItem[] = [];
      if (!pemAbsentBattle && !soloNickReunion) {
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to ${firstHeroLabel}`,
          sub: s.hp <= 0 ? 'Fallen (Use Revival Item)' : bNeeds ? `${s.hp}/${s.maxHp} HP • ${s.mp}/${s.maxMp} WP` : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !bNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'brent');
          },
        });
      }
      if (!soloNickReunion) {
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to ${secondHeroLabel}`,
          sub: c.hp <= 0 ? 'Fallen (Use Revival Item)' : pNeeds ? `${c.hp}/${c.maxHp} HP • ${c.mp}/${c.maxMp} WP` : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !pNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'path');
          },
        });
      }
      if (snap.mergedStoryBattle && mOrion && mHawke) {
        const oNeeds =
          mOrion.hp > 0 &&
          (mOrion.hp < mOrion.maxHp || mOrion.mp < mOrion.maxMp || (mOrion.sp ?? 0) < (mOrion.maxSp ?? 60));
        const hNeeds =
          mHawke.hp > 0 &&
          (mHawke.hp < mHawke.maxHp || mHawke.mp < mHawke.maxMp || (mHawke.sp ?? 0) < (mHawke.maxSp ?? 60));
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to Orion`,
          sub:
            mOrion.hp <= 0
              ? 'Fallen (Use Revival Item)'
              : oNeeds
                ? `${mOrion.hp}/${mOrion.maxHp} HP • ${mOrion.mp}/${mOrion.maxMp} WP`
                : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !oNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'orion');
          },
        });
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to Hawke`,
          sub:
            mHawke.hp <= 0
              ? 'Fallen (Use Revival Item)'
              : hNeeds
                ? `${mHawke.hp}/${mHawke.maxHp} HP • ${mHawke.mp}/${mHawke.maxMp} WP`
                : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !hNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'hawke');
          },
        });
      }
      if (snap.sullivanInBattle) {
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to ${thirdHeroLabelLlewSafe}`,
          sub: sul.hp <= 0 ? 'Fallen (Use Revival Item)' : sNeeds ? `${sul.hp}/${sul.maxHp} HP • ${sul.mp}/${sul.maxMp} WP` : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !sNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'sullivan');
          },
        });
      }
      if (snap.finalBattleSixParty && fPem) {
        const pemNeeds =
          fPem.hp > 0 &&
          (fPem.hp < fPem.maxHp || fPem.mp < fPem.maxMp || (fPem.sp ?? 0) < (fPem.maxSp ?? 60));
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. Give to Pemberton`,
          sub:
            fPem.hp <= 0
              ? 'Fallen (Use Revival Item)'
              : pemNeeds
                ? `${fPem.hp}/${fPem.maxHp} HP • ${fPem.mp}/${fPem.maxMp} WP`
                : 'Full HP, WP & SP',
          cls: 'cmd-mend',
          disabled: !pemNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'pemberton' as unknown as PartyMemberId);
          },
        });
      }
      if (snap.starwellBreach?.active) {
        const b = snap.starwellBreach;
        const grahamNeeds = b.anchorHp < b.anchorMaxHp;
        cordialChoices.push({
          cmd: activePotionCmd,
          title: `${cordialChoices.length + 1}. ✨ Give to Graham (Anchor)`,
          sub: grahamNeeds ? `${Math.round(b.anchorHp)}/${b.anchorMaxHp} HP • Anchor` : 'Anchor at Full HP',
          cls: 'cmd-mend',
          disabled: !grahamNeeds,
          category: 'heal',
          onClick: () => {
            this.selectingCordialTarget = false;
            this.selectedRestorativePotionId = null;
            gameEvents.emit('battle:command', activePotionCmd, 'graham' as unknown as PartyMemberId);
          },
        });
      }
      cordialChoices.push({
        cmd: null,
        title: `${cordialChoices.length + 1}. Back`,
        sub: 'Cancel item use',
        disabled: false,
        category: 'heal',
        onClick: () => {
          this.selectingCordialTarget = false;
          this.selectedRestorativePotionId = null;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });
      for (const item of cordialChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = item.disabled;
        if (item.title.includes('Graham (Anchor)')) {
          btn.style.borderColor = 'rgba(110, 235, 160, 0.8)';
          btn.style.boxShadow = '0 0 8px rgba(95, 220, 145, 0.25)';
        }
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    if (canAct && this.selectingReviveTarget) {
      const firstHeroLabel = isHearthguardBattle ? 'Sullivan' : isLlewTurn ? 'Pemberton' : 'Brent';
      const secondHeroLabel = isHearthguardBattle ? 'Pemberton' : isLlewTurn ? 'Orion' : 'Path';
      const thirdHeroLabelLlewSafe = isHearthguardBattle ? 'Lady Llew' : isLlewTurn ? 'Hawke' : thirdHeroLabel;
      const activeReviveCmd: BattleCommand =
        this.selectedReviveItemId === 'grand_revival_elixir' ? 'use_grand_revival_elixir' : 'revive_tonic';
      const reviveChoices: CmdItem[] = [];
      if (!pemAbsentBattle && !soloNickReunion) {
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive ${firstHeroLabel}`,
          sub: s.hp <= 0 ? `0/${s.maxHp} HP — Fallen (Revive!)` : `${s.hp}/${s.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: s.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'brent');
          },
        });
      }
      if (!soloNickReunion) {
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive ${secondHeroLabel}`,
          sub: c.hp <= 0 ? `0/${c.maxHp} HP — Fallen (Revive!)` : `${c.hp}/${c.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: c.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'path');
          },
        });
      }
      if (snap.mergedStoryBattle && mOrion && mHawke) {
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive Orion`,
          sub: mOrion.hp <= 0 ? `0/${mOrion.maxHp} HP — Fallen (Revive!)` : `${mOrion.hp}/${mOrion.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: mOrion.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'orion');
          },
        });
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive Hawke`,
          sub: mHawke.hp <= 0 ? `0/${mHawke.maxHp} HP — Fallen (Revive!)` : `${mHawke.hp}/${mHawke.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: mHawke.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'hawke');
          },
        });
      }
      if (snap.sullivanInBattle) {
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive ${thirdHeroLabelLlewSafe}`,
          sub: sul.hp <= 0 ? `0/${sul.maxHp} HP — Fallen (Revive!)` : `${sul.hp}/${sul.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: sul.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'sullivan');
          },
        });
      }
      if (snap.finalBattleSixParty && fPem) {
        reviveChoices.push({
          cmd: activeReviveCmd,
          title: `${reviveChoices.length + 1}. Revive Pemberton`,
          sub: fPem.hp <= 0 ? `0/${fPem.maxHp} HP — Fallen (Revive!)` : `${fPem.hp}/${fPem.maxHp} HP (Standing)`,
          cls: 'cmd-mend',
          disabled: fPem.hp > 0,
          category: 'heal',
          onClick: () => {
            this.selectingReviveTarget = false;
            this.selectedReviveItemId = 'revival_tonic';
            gameEvents.emit('battle:command', activeReviveCmd, 'pemberton' as unknown as PartyMemberId);
          },
        });
      }
      reviveChoices.push({
        cmd: null,
        title: `${reviveChoices.length + 1}. Back`,
        sub: 'Cancel revival',
        disabled: false,
        category: 'heal',
        onClick: () => {
          this.selectingReviveTarget = false;
          this.selectedReviveItemId = 'revival_tonic';
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });

      for (const item of reviveChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = item.disabled;
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    const isHearthguardMoraleTurn = gameStore.isHearthguardPartyActive() || Boolean(snap.hearthguardBattle);
    if (
      this.selectingMoraleTarget &&
      ((snap.turn === 'brent' && gameStore.isLlewPartyActive()) ||
        (snap.turn === 'path' && isHearthguardMoraleTurn))
    ) {
      const isHearthguardMorale = isHearthguardMoraleTurn;
      const moraleSpec = gameStore.getLlewSkillSpec('llew_pem_morale');
      const name1 = isHearthguardMorale ? 'Sullivan' : 'Pemberton';
      const name2 = isHearthguardMorale ? 'Pemberton' : 'Orion';
      const name3 = isHearthguardMorale ? 'Lady Llew' : 'Hawke';
      const isAllyFull = (u: { hp: number; maxHp: number; mp: number; maxMp: number; sp: number; maxSp: number }) =>
        isHearthguardMorale
          ? u.hp >= u.maxHp && u.mp >= u.maxMp && u.sp >= u.maxSp
          : u.hp >= u.maxHp && u.mp >= u.maxMp;
      const moraleChoices: CmdItem[] = [
        {
          cmd: 'llew_pem_morale',
          title: `1. Rally ${name1}`,
          sub: isHearthguardMorale
            ? `${s.hp}/${s.maxHp} HP • ${s.mp}/${s.maxMp} WP • ${s.sp}/${s.maxSp} SP${s.hp <= 0 ? ' (Rally Up!)' : ''}`
            : `${s.hp}/${s.maxHp} HP • ${s.mp}/${s.maxMp} WP${s.hp <= 0 ? ' (Rally Up!)' : ''}`,
          cls: 'cmd-mend',
          disabled: isAllyFull(s),
          tooltip: `${moraleSpec.title}: +${moraleSpec.hpRestore ?? 52} HP & +${moraleSpec.wpRestore ?? 14} WP via leadership.`,
          category: 'support',
          onClick: () => {
            this.selectingMoraleTarget = false;
            gameEvents.emit('battle:command', 'llew_pem_morale', 'brent');
          },
        },
        {
          cmd: 'llew_pem_morale',
          title: `2. Rally ${name2}`,
          sub: isHearthguardMorale
            ? `${c.hp}/${c.maxHp} HP • ${c.mp}/${c.maxMp} WP • ${c.sp}/${c.maxSp} SP${c.hp <= 0 ? ' (Rally Up!)' : ''}`
            : `${c.hp}/${c.maxHp} HP • ${c.mp}/${c.maxMp} WP${c.hp <= 0 ? ' (Rally Up!)' : ''}`,
          cls: 'cmd-mend',
          disabled: isAllyFull(c),
          tooltip: `${moraleSpec.title}: +${moraleSpec.hpRestore ?? 52} HP & +${moraleSpec.wpRestore ?? 14} WP via leadership.`,
          category: 'support',
          onClick: () => {
            this.selectingMoraleTarget = false;
            gameEvents.emit('battle:command', 'llew_pem_morale', 'path');
          },
        },
      ];
      if (snap.sullivanInBattle) {
        moraleChoices.push({
          cmd: 'llew_pem_morale',
          title: `3. Rally ${name3}`,
          sub: isHearthguardMorale
            ? `${sul.hp}/${sul.maxHp} HP • ${sul.mp}/${sul.maxMp} WP • ${sul.sp}/${sul.maxSp} SP${sul.hp <= 0 ? ' (Rally Up!)' : ''}`
            : `${sul.hp}/${sul.maxHp} HP • ${sul.mp}/${sul.maxMp} WP${sul.hp <= 0 ? ' (Rally Up!)' : ''}`,
          cls: 'cmd-mend',
          disabled: isAllyFull(sul),
          tooltip: `${moraleSpec.title}: +${moraleSpec.hpRestore ?? 52} HP & +${moraleSpec.wpRestore ?? 14} WP via leadership.`,
          category: 'support',
          onClick: () => {
            this.selectingMoraleTarget = false;
            gameEvents.emit('battle:command', 'llew_pem_morale', 'sullivan');
          },
        });
      }
      moraleChoices.push({
        cmd: null,
        title: `${moraleChoices.length + 1}. Back`,
        sub: 'Cancel target selection',
        disabled: false,
        category: 'support',
        onClick: () => {
          this.selectingMoraleTarget = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });

      for (const item of moraleChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = item.disabled;
        if (item.tooltip) btn.setAttribute('data-tooltip', item.tooltip);
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    if (snap.turn === 'path' && this.selectingMendTarget) {
      const mendChoices: CmdItem[] = [
        {
          cmd: 'mend',
          title: '1. Mend Brent',
          sub: `${s.hp}/${s.maxHp} HP${s.hp <= 0 ? ' (Revive!)' : ''}`,
          cls: 'cmd-mend',
          disabled: s.hp >= s.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'brent');
          },
        },
        {
          cmd: 'mend',
          title: '2. Mend Path',
          sub: `${c.hp}/${c.maxHp} HP`,
          cls: 'cmd-mend',
          disabled: c.hp >= c.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'path');
          },
        },
      ];
      if (snap.mergedStoryBattle && mOrion && mHawke) {
        mendChoices.push({
          cmd: 'mend',
          title: `${mendChoices.length + 1}. Mend Orion`,
          sub: `${mOrion.hp}/${mOrion.maxHp} HP${mOrion.hp <= 0 ? ' (Revive!)' : ''}`,
          cls: 'cmd-mend',
          disabled: mOrion.hp >= mOrion.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'orion');
          },
        });
        mendChoices.push({
          cmd: 'mend',
          title: `${mendChoices.length + 1}. Mend Hawke`,
          sub: `${mHawke.hp}/${mHawke.maxHp} HP${mHawke.hp <= 0 ? ' (Revive!)' : ''}`,
          cls: 'cmd-mend',
          disabled: mHawke.hp >= mHawke.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'hawke');
          },
        });
      }
      if (snap.sullivanInBattle) {
        mendChoices.push({
          cmd: 'mend',
          title: `${mendChoices.length + 1}. Mend ${thirdHeroLabel}`,
          sub: `${sul.hp}/${sul.maxHp} HP${sul.hp <= 0 ? ' (Revive!)' : ''}`,
          cls: 'cmd-mend',
          disabled: sul.hp >= sul.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'sullivan');
          },
        });
      }
      if (snap.finalBattleSixParty && fPem) {
        mendChoices.push({
          cmd: 'mend',
          title: `${mendChoices.length + 1}. Mend Pemberton`,
          sub: `${fPem.hp}/${fPem.maxHp} HP${fPem.hp <= 0 ? ' (Revive!)' : ''}`,
          cls: 'cmd-mend',
          disabled: fPem.hp >= fPem.maxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'pemberton' as unknown as PartyMemberId);
          },
        });
      }
      if (snap.starwellBreach?.active) {
        const b = snap.starwellBreach;
        mendChoices.push({
          cmd: 'mend',
          title: `${mendChoices.length + 1}. ✨ Mend Graham (Anchor)`,
          sub: `${Math.round(b.anchorHp)}/${b.anchorMaxHp} HP • Anchor`,
          cls: 'cmd-mend',
          disabled: b.anchorHp >= b.anchorMaxHp,
          category: 'heal',
          onClick: () => {
            this.selectingMendTarget = false;
            gameEvents.emit('battle:command', 'mend', 'graham' as unknown as PartyMemberId);
          },
        });
      }
      mendChoices.push({
        cmd: null,
        title: `${mendChoices.length + 1}. Back`,
        sub: 'Cancel target selection',
        disabled: false,
        category: 'heal',
        onClick: () => {
          this.selectingMendTarget = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });

      for (const item of mendChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = item.disabled;
        if (item.title.includes('Graham (Anchor)')) {
          btn.style.borderColor = 'rgba(110, 235, 160, 0.8)';
          btn.style.boxShadow = '0 0 8px rgba(95, 220, 145, 0.25)';
        }
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    if (!isHearthguardBattle && snap.turn === 'sullivan' && this.selectingVigorShareTarget && !gameStore.isNickActiveInParty()) {
      const spGain = snap.sullivanVeiled ? 42 : 28;
      const vigorChoices: CmdItem[] = [
        {
          cmd: 'vigor_share',
          title: '1. Invigorate Brent',
          sub: `${s.sp}/${s.maxSp} SP (+${spGain} SP)`,
          cls: 'cmd-echo',
          disabled: s.hp <= 0 || s.sp >= s.maxSp,
          category: 'mystic',
          onClick: () => {
            this.selectingVigorShareTarget = false;
            gameEvents.emit('battle:command', 'vigor_share', 'brent');
          },
        },
        {
          cmd: 'vigor_share',
          title: '2. Invigorate Path',
          sub: `${c.sp}/${c.maxSp} SP (+${spGain} SP)`,
          cls: 'cmd-echo',
          disabled: c.hp <= 0 || c.sp >= c.maxSp,
          category: 'mystic',
          onClick: () => {
            this.selectingVigorShareTarget = false;
            gameEvents.emit('battle:command', 'vigor_share', 'path');
          },
        },
      ];
      if (snap.finalBattleSixParty) {
        const fPem = snap.finalPemberton ?? gameStore.finalBattleSixRoster?.pemberton;
        const mOrion = snap.mergedOrion ?? gameStore.getMergedOrionStats();
        const mHawke = snap.mergedHawke ?? gameStore.getMergedHawkeStats();
        if (fPem) {
          const pemSp = fPem.sp ?? 0;
          const pemMaxSp = fPem.maxSp ?? 60;
          vigorChoices.push({
            cmd: 'vigor_share',
            title: `${vigorChoices.length + 1}. Invigorate Pemberton`,
            sub: `${pemSp}/${pemMaxSp} SP (+${spGain} SP)`,
            cls: 'cmd-echo',
            disabled: fPem.hp <= 0 || pemSp >= pemMaxSp,
            category: 'mystic',
            onClick: () => {
              this.selectingVigorShareTarget = false;
              gameEvents.emit('battle:command', 'vigor_share', 'pemberton' as unknown as PartyMemberId);
            },
          });
        }
        vigorChoices.push({
          cmd: 'vigor_share',
          title: `${vigorChoices.length + 1}. Invigorate Orion`,
          sub: `${mOrion.sp ?? 0}/${mOrion.maxSp ?? 60} SP (+${spGain} SP)`,
          cls: 'cmd-echo',
          disabled: mOrion.hp <= 0 || (mOrion.sp ?? 0) >= (mOrion.maxSp ?? 60),
          category: 'mystic',
          onClick: () => {
            this.selectingVigorShareTarget = false;
            gameEvents.emit('battle:command', 'vigor_share', 'orion' as unknown as PartyMemberId);
          },
        });
        vigorChoices.push({
          cmd: 'vigor_share',
          title: `${vigorChoices.length + 1}. Invigorate Hawke`,
          sub: `${mHawke.sp ?? 0}/${mHawke.maxSp ?? 60} SP (+${spGain} SP)`,
          cls: 'cmd-echo',
          disabled: mHawke.hp <= 0 || (mHawke.sp ?? 0) >= (mHawke.maxSp ?? 60),
          category: 'mystic',
          onClick: () => {
            this.selectingVigorShareTarget = false;
            gameEvents.emit('battle:command', 'vigor_share', 'hawke' as unknown as PartyMemberId);
          },
        });
      }
      vigorChoices.push({
        cmd: null,
        title: `${vigorChoices.length + 1}. Back`,
        sub: 'Cancel target selection',
        disabled: false,
        category: 'mystic',
        onClick: () => {
          this.selectingVigorShareTarget = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });
      for (const item of vigorChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn ${item.cls ?? ''}`.trim();
        btn.disabled = item.disabled;
        const titleEl = document.createElement('span');
        titleEl.className = 'cmd-title';
        titleEl.textContent = item.title;
        const subEl = document.createElement('span');
        subEl.className = 'cmd-sub';
        subEl.textContent = item.sub;
        btn.appendChild(titleEl);
        btn.appendChild(subEl);
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    if (!isHearthguardBattle && !snap.finalBattleSixParty && snap.turn === 'sullivan' && this.selectingEchoShareTarget && !gameStore.isNickActiveInParty()) {
      const mpGain = snap.sullivanVeiled ? 48 : 32;
      const shareChoices: CmdItem[] = [
        {
          cmd: 'echo_share',
          title: '1. Infuse Brent',
          sub: `${s.mp}/${s.maxMp} WP (+${mpGain} WP)`,
          cls: 'cmd-echo',
          disabled: s.hp <= 0 || s.mp >= s.maxMp,
          category: 'mystic',
          onClick: () => {
            this.selectingEchoShareTarget = false;
            gameEvents.emit('battle:command', 'echo_share', 'brent');
          },
        },
        {
          cmd: 'echo_share',
          title: '2. Infuse Path',
          sub: `${c.mp}/${c.maxMp} WP (+${mpGain} WP)`,
          cls: 'cmd-echo',
          disabled: c.hp <= 0 || c.mp >= c.maxMp,
          category: 'mystic',
          onClick: () => {
            this.selectingEchoShareTarget = false;
            gameEvents.emit('battle:command', 'echo_share', 'path');
          },
        },
      ];
      if (snap.finalBattleSixParty) {
        const fPem = snap.finalPemberton ?? gameStore.finalBattleSixRoster?.pemberton;
        const mOrion = snap.mergedOrion ?? gameStore.getMergedOrionStats();
        const mHawke = snap.mergedHawke ?? gameStore.getMergedHawkeStats();
        if (fPem) {
          shareChoices.push({
            cmd: 'echo_share',
            title: `${shareChoices.length + 1}. Infuse Pemberton`,
            sub: `${fPem.mp}/${fPem.maxMp} WP (+${mpGain} WP)`,
            cls: 'cmd-echo',
            disabled: fPem.hp <= 0 || fPem.mp >= fPem.maxMp,
            category: 'mystic',
            onClick: () => {
              this.selectingEchoShareTarget = false;
              gameEvents.emit('battle:command', 'echo_share', 'pemberton' as unknown as PartyMemberId);
            },
          });
        }
        shareChoices.push({
          cmd: 'echo_share',
          title: `${shareChoices.length + 1}. Infuse Orion`,
          sub: `${mOrion.mp}/${mOrion.maxMp} WP (+${mpGain} WP)`,
          cls: 'cmd-echo',
          disabled: mOrion.hp <= 0 || mOrion.mp >= mOrion.maxMp,
          category: 'mystic',
          onClick: () => {
            this.selectingEchoShareTarget = false;
            gameEvents.emit('battle:command', 'echo_share', 'orion' as unknown as PartyMemberId);
          },
        });
        shareChoices.push({
          cmd: 'echo_share',
          title: `${shareChoices.length + 1}. Infuse Hawke`,
          sub: `${mHawke.mp}/${mHawke.maxMp} WP (+${mpGain} WP)`,
          cls: 'cmd-echo',
          disabled: mHawke.hp <= 0 || mHawke.mp >= mHawke.maxMp,
          category: 'mystic',
          onClick: () => {
            this.selectingEchoShareTarget = false;
            gameEvents.emit('battle:command', 'echo_share', 'hawke' as unknown as PartyMemberId);
          },
        });
      }
      shareChoices.push({
        cmd: null,
        title: `${shareChoices.length + 1}. Back`,
        sub: 'Cancel target selection',
        disabled: false,
        category: 'mystic',
        onClick: () => {
          this.selectingEchoShareTarget = false;
          if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
        },
      });
      for (const item of shareChoices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
        btn.disabled = item.disabled;
        btn.innerHTML = `<span class="cmd-title">${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
        btn.addEventListener('click', () => item.onClick?.());
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    }

    const isLlewBattle = gameStore.isLlewPartyActive();
    const isMergedBrotherTurn = snap.mergedStoryBattle && (snap.turn === 'orion' || snap.turn === 'hawke');
    const tabs: Array<{ id: string; label: string; glow?: boolean }> = isHearthguardBattle || isMergedBrotherTurn
      ? [{ id: 'all', label: 'All' }]
      : isLlewBattle
      ? [
          { id: 'all', label: 'All' },
          ...(displayHero === 'path'
            ? [
                { id: 'axe', label: 'Axe' },
                { id: 'support', label: 'Brawler' },
              ]
            : displayHero === 'sullivan'
              ? [
                  { id: 'greatsword', label: 'Greatsword' },
                  { id: 'support', label: 'Tactics' },
                ]
              : [
                  { id: 'blade', label: 'Rapiers' },
                  { id: 'support', label: 'Leadership' },
                ]),
          { id: 'chains', label: '★ Chains', glow: true },
        ]
      : displayHero === 'path'
        ? [
            { id: 'all', label: 'All' },
            { id: 'holy', label: 'Magic' },
            { id: 'heal', label: 'Heal' },
            { id: 'staff', label: 'Staff' },
          ]
        : displayHero === 'sullivan'
          ? [
              { id: 'all', label: 'All' },
              { id: 'mystic', label: 'Mystic' },
            ]
          : [
              { id: 'all', label: 'All' },
              { id: 'blade', label: 'Blade' },
              { id: 'wards', label: 'Wards' },
            ];

    if (!tabs.some((t) => t.id === this.battleCmdTab)) {
      this.battleCmdTab = 'all';
    }

    for (const t of tabs) {
      const tabBtn = document.createElement('button');
      tabBtn.type = 'button';
      const isActiveTab = this.battleCmdTab === t.id;
      tabBtn.className = `battle-cmd-tab${isActiveTab ? ' active' : ''}`;
      if (t.glow) {
        if (isActiveTab) {
          tabBtn.style.background = 'linear-gradient(180deg, #b83b2c 0%, #802018 100%)';
          tabBtn.style.borderColor = '#ffd978';
          tabBtn.style.color = '#fff6d6';
          tabBtn.style.boxShadow = '0 0 10px rgba(255, 206, 86, 0.72)';
        } else {
          tabBtn.style.background = 'linear-gradient(180deg, #ffe7a0 0%, #eab952 100%)';
          tabBtn.style.borderColor = '#b07a18';
          tabBtn.style.color = '#3b2106';
          tabBtn.style.fontWeight = '700';
          tabBtn.style.boxShadow = '0 0 8px rgba(255, 206, 86, 0.55)';
        }
      }
      tabBtn.textContent = t.label;
      tabBtn.addEventListener('click', () => {
        this.battleCmdTab = t.id;
        if (this.lastBattleSnap) this.renderBattleHud(this.lastBattleSnap);
      });
      this.battleCmdTabs.appendChild(tabBtn);
    }

    const allCmds: CmdItem[] = [];

    if (isHearthguardBattle && (displayHero === 'brent' || displayHero === 'path' || displayHero === 'sullivan')) {
      const sulTransformed = Boolean(snap.veiledTransformActive?.sullivan || snap.sullivanVeiled);
      const pemTransformed = Boolean(snap.veiledTransformActive?.pemberton);
      if (displayHero === 'brent') {
        // Slot 1: Sullivan (Veiled Mystic)
        allCmds.push(
          {
            cmd: 'resonance',
            title: 'Veiled Resonance',
            sub: sulTransformed ? '0 WP • Empowered Indigo Strike' : '0 WP • Indigo Starlight Strike',
            cls: 'cmd-echo',
            disabled: !canAct,
            category: 'all',
          },
          {
            cmd: 'memory_drain',
            title: gameStore.sullivanStarlightUnlocked ? 'Astral Pulse' : 'Memory Drain',
            sub: gameStore.sullivanStarlightUnlocked
              ? sulTransformed ? '0 WP • Radiant Astral Strike +18 WP' : '0 WP • Starlight Pulse +12 WP'
              : sulTransformed ? '0 WP • Heavy Drain +18 WP' : '0 WP • Drain +12 WP & Weaken',
            cls: 'cmd-echo',
            disabled: !canAct,
            category: 'all',
          },
          {
            cmd: 'echo_veil',
            title: gameStore.sullivanStarlightUnlocked ? 'Starlight Veil' : 'Echo Veil',
            sub: sulTransformed ? '10 WP • Greater Aegis + Heal' : '10 WP • Party Mitigation (3t)',
            cls: 'cmd-echo',
            disabled: !canAct || s.mp < 10,
            category: 'all',
          },
          {
            cmd: 'echo_share',
            title: gameStore.sullivanStarlightUnlocked ? 'Astral Infusion' : 'Starlight Infusion',
            sub: sulTransformed ? '8 WP • Party +HP/+WP/+SP' : '8 WP • Restore Party WP & SP',
            cls: 'cmd-echo',
            disabled: !canAct || s.mp < 8,
            category: 'all',
          },
          {
            cmd: 'vigor_share',
            title: gameStore.sullivanStarlightUnlocked ? 'Radiant Surge' : 'Vigor Share',
            sub: sulTransformed ? '8 WP • Empowered Haste (2t) + SP/WP' : '8 WP • Grant Pemberton Haste (2t) + SP/WP',
            cls: 'cmd-echo',
            disabled: !canAct || s.mp < 8,
            tooltip: 'Channels swift starlight into Pemberton and Lady Llew, granting Pemberton Haste (bonus turn for 2 rounds) and restoring SP & WP.',
            category: 'all',
          },
          {
            cmd: 'spectral_resonance',
            title: gameStore.sullivanStarlightUnlocked ? 'Celestial Convergence' : 'Spectral Resonance',
            sub: sulTransformed ? '12 WP • Unbound AoE Starlight Wave' : '12 WP • AoE Indigo Shockwave',
            cls: 'cmd-echo',
            disabled: !canAct || s.mp < 12,
            tooltip: 'Unleashes an ancient First Vigil starlight wave across every living enemy.',
            category: 'all',
          },
          {
            cmd: 'astral_sundering',
            title: '★ Twilight Convergence',
            sub: sulTransformed ? '18 WP • Lv.18 AoE Meteoric Pierce (-18% DEF, Drained, +Resolve)' : '18 WP • Lv.18 AoE Starfall (-18% DEF, Drained, +Resolve)',
            cls: 'cmd-mastery',
            disabled: !canAct || s.mp < 18,
            tooltip: 'Lv. 18 First Vigil Pinnacle: Calls converging indigo-gold starlight pillars across all foes, cracking DEF by 18%, inflicting Drained (2t), and granting +16 Resolve to the party.',
            category: 'all',
          }
        );
      } else if (displayHero === 'path') {
        // Slot 2: Pemberton Llew (Hearthguard / Crimson Duelist)
        const pemMoraleSpec = gameStore.getLlewSkillSpec('llew_pem_morale');
        const pemBannerSpec = gameStore.getLlewSkillSpec('llew_pem_banner');
        allCmds.push(
          {
            cmd: 'llew_pem_basic',
            title: 'Double Feint',
            sub: pemTransformed ? '0 SP • Crimson Twin-Rapier Strike' : '0 SP • Twin-Rapier Strike (+6 SP)',
            cls: 'cmd-attack',
            disabled: !canAct,
            category: 'all',
          },
          {
            cmd: 'llew_pem_melee',
            title: 'Crimson Flourish',
            sub: pemTransformed ? '14 SP • Blazing Crimson Barrage' : '14 SP • Heavy Multi-Hit Thrust',
            cls: 'cmd-skill',
            disabled: !canAct || c.sp < 14,
            category: 'all',
          },
          {
            cmd: 'llew_pem_morale',
            title: pemMoraleSpec.shortTitle,
            sub: pemTransformed
              ? `${pemMoraleSpec.costAmount} WP • Single-Target Empowered Rally (+HP/WP/SP)`
              : `${pemMoraleSpec.costAmount} WP • Single-Target Heal + WP/SP (Choose Ally)`,
            cls: 'cmd-heal',
            disabled: !canAct || c.mp < pemMoraleSpec.costAmount,
            tooltip: 'Choose Sullivan, Pemberton, or Lady Llew to rally with a focused HP, WP, and SP surge (can also rally fallen allies back up).',
            category: 'all',
          },
          {
            cmd: null,
            title: '★ Mark the Opening (Chain)',
            sub: 'Unavailable — Orion & Hawke are not in the party',
            cls: 'cmd-skill',
            disabled: true,
            tooltip: 'Brotherhood Chain Setup (Contribute): Disabled because Pemberton\'s brothers (Orion & Hawke) are not in the active party.',
            category: 'all',
          },
          {
            cmd: null,
            title: '★ Command the Finish (Chain)',
            sub: 'Unavailable — Orion & Hawke are not in the party',
            cls: 'cmd-skill',
            disabled: true,
            tooltip: 'Brotherhood Chain Finisher (Execute): Disabled because Pemberton\'s brothers (Orion & Hawke) are not in the active party.',
            category: 'all',
          },
          {
            cmd: 'llew_pem_banner',
            title: pemBannerSpec.shortTitle,
            sub: pemTransformed
              ? `${pemBannerSpec.costAmount} WP • Empowered Party Heal + Shield + WP/SP`
              : `${pemBannerSpec.costAmount} WP • Party-Wide Heal + WP/SP Boost`,
            cls: 'cmd-heal',
            disabled: !canAct || c.mp < pemBannerSpec.costAmount,
            tooltip: 'Group-wide House Banner Rally: restores HP, WP, and SP to Sullivan, Pemberton, and Lady Llew.',
            category: 'all',
          }
        );
      } else {
        // Slot 3: Lady Elenora Llew (Dual Dueling Pistols)
        allCmds.push(
          {
            cmd: 'lady_llew_basic',
            title: 'Twin Flintlock Shot',
            sub: '0 SP • Dual-Pistol Double-Tap (+6 SP)',
            cls: 'cmd-attack',
            disabled: !canAct,
            category: 'all',
          },
          {
            cmd: 'lady_llew_volley',
            title: 'Gilded Crossfire',
            sub: '14 SP • Dual-Pistol AoE Volley',
            cls: 'cmd-skill',
            disabled: !canAct || sul.sp < 14,
            category: 'all',
          },
          {
            cmd: 'lady_llew_poise',
            title: "Matriarch's Poise",
            sub: '10 WP • Party Heal + WP/SP Restore',
            cls: 'cmd-heal',
            disabled: !canAct || sul.mp < 10,
            category: 'all',
          }
        );
      }
    } else if (snap.finalBattleSixParty && snap.turn === 'pemberton') {
      const pem = snap.finalPemberton ?? gameStore.companion;
      const pemTransformed = Boolean(snap.finalPembertonTransformed ?? snap.veiledTransformActive?.pemberton);
      const contribs = snap.mergedChainContributors ?? [];
      const alreadyIn = contribs.includes('pemberton');
      const otherContribs = contribs.filter((id) => id !== 'pemberton');
      const otherIn = otherContribs.length > 0;
      const isTripleReady = !alreadyIn && otherContribs.length >= 2;
      const canContribute = canAct && !alreadyIn && contribs.length < 2 && pem.mp >= 6;
      const canExecute = canAct && otherIn;
      const pemMoraleSpec = gameStore.getLlewSkillSpec('llew_pem_morale');
      const pemCmds: CmdItem[] = [
        {
          cmd: 'llew_pem_basic',
          title: 'Double Feint',
          sub: pemTransformed ? '0 SP • Crimson Twin-Rapier Strike' : '0 SP • Twin-Rapier Strike (+6 SP)',
          cls: 'cmd-attack',
          disabled: !canAct,
          category: 'all',
        },
        {
          cmd: 'llew_pem_melee',
          title: 'Crimson Flourish',
          sub: pemTransformed ? '14 SP • Blazing Crimson Barrage' : '14 SP • Heavy Multi-Hit Thrust',
          cls: 'cmd-skill',
          disabled: !canAct || (pem.sp ?? 0) < 14,
          category: 'all',
        },
        {
          cmd: 'llew_pem_morale',
          title: pemMoraleSpec.shortTitle,
          sub: pemTransformed ? `${pemMoraleSpec.costAmount} WP • Empowered Rally` : `${pemMoraleSpec.costAmount} WP • Heal + WP/SP`,
          cls: 'cmd-heal',
          disabled: !canAct || pem.mp < pemMoraleSpec.costAmount,
          category: 'all',
        },
        {
          cmd: 'merged_chain_contribute',
          title: '★ Mark the Opening',
          sub: alreadyIn
            ? 'In Llew Chain • Ready'
            : otherIn
              ? '6 WP • Join Chain (Set up 3-Bro!)'
              : '6 WP • Setup Llew Chain',
          cls: 'cmd-ward',
          disabled: !canContribute,
          category: 'all',
        },
        {
          cmd: 'merged_chain_execute',
          title:
            canExecute && isTripleReady
              ? pemTransformed
                ? '★ 3-Bro Crimson Chain Finisher'
                : '★ 3-Bro Llew Chain Finisher'
              : pemTransformed
                ? '★ Crimson Chain Finisher'
                : '★ Command the Finish',
          sub:
            canExecute && isTripleReady
              ? pemTransformed
                ? 'EXECUTE: Scarlet Trinity (3-Bro)'
                : 'EXECUTE: Full Brotherhood (3-Bro)'
              : pemTransformed
                ? 'Empowered Crimson Llew Chain (2-Bro)'
                : 'Execute Llew Chain (2-Bro)',
          cls: 'cmd-mastery',
          disabled: !canExecute,
          category: 'all',
        },
        {
          cmd: 'llew_pem_banner',
          title: gameStore.getLlewSkillSpec('llew_pem_banner').shortTitle,
          sub: pemTransformed
            ? `${gameStore.getLlewSkillSpec('llew_pem_banner').costAmount} WP • Empowered Party Heal + Shield + WP/SP`
            : `${gameStore.getLlewSkillSpec('llew_pem_banner').costAmount} WP • Party-Wide Heal + WP/SP`,
          cls: 'cmd-heal',
          disabled: !canAct || pem.mp < gameStore.getLlewSkillSpec('llew_pem_banner').costAmount,
          tooltip: 'Group-wide House Banner Rally: restores HP, WP, and SP across all six party members.',
          category: 'all',
        },
      ];
      this.battleCmdTabs.innerHTML = '';
      this.battleCommandsEl.innerHTML = '';
      for (const item of pemCmds) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn ${item.cls ?? ''}`.trim();
        btn.disabled = item.disabled;
        btn.removeAttribute('title');
        if (item.tooltip) btn.setAttribute('data-tooltip', item.tooltip);
        const titleEl = document.createElement('span');
        titleEl.className = 'cmd-title';
        titleEl.textContent = item.title;
        const subEl = document.createElement('span');
        subEl.className = 'cmd-sub';
        subEl.textContent = item.sub;
        btn.appendChild(titleEl);
        btn.appendChild(subEl);
        btn.addEventListener('click', () => {
          if (item.cmd) gameEvents.emit('battle:command', item.cmd);
        });
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    } else if (snap.mergedStoryBattle && (snap.turn === 'orion' || snap.turn === 'hawke')) {
      const isOrion = snap.turn === 'orion';
      const bro = isOrion ? snap.mergedOrion ?? gameStore.getMergedOrionStats() : snap.mergedHawke ?? gameStore.getMergedHawkeStats();
      const otherBro = isOrion ? snap.mergedHawke ?? gameStore.getMergedHawkeStats() : snap.mergedOrion ?? gameStore.getMergedOrionStats();
      const contribs = snap.mergedChainContributors ?? [];
      const alreadyIn = contribs.includes(snap.turn);
      const otherContribs = contribs.filter((id) => id !== snap.turn);
      const otherIn = snap.finalBattleSixParty
        ? otherContribs.length > 0
        : contribs.includes(isOrion ? 'hawke' : 'orion') && otherBro.hp > 0;
      const canContribute = snap.finalBattleSixParty
        ? canAct && !alreadyIn && contribs.length < 2 && bro.mp >= 6
        : canAct && !alreadyIn && !otherIn && bro.mp >= 6;
      const canExecute = canAct && otherIn;
      const isTripleReady = Boolean(snap.finalBattleSixParty && !alreadyIn && otherContribs.length >= 2);
      const hasCrimsonPemInChain = Boolean(
        snap.finalBattleSixParty &&
          (snap.finalPembertonTransformed ?? snap.veiledTransformActive?.pemberton) &&
          contribs.includes('pemberton')
      );
      const meleeSpec = gameStore.getLlewSkillSpec(isOrion ? 'llew_orion_melee' : 'llew_hawke_melee');
      const supportSpec = gameStore.getLlewSkillSpec(isOrion ? 'llew_orion_second_wind' : 'llew_hawke_grit');
      const mergedCmds: CmdItem[] = [
        {
          cmd: isOrion ? 'llew_orion_basic' : 'llew_hawke_basic',
          title: isOrion ? 'War Axe Chop' : 'Greatsword Sweep',
          sub: '0 SP • +6 SP',
          cls: 'cmd-attack',
          disabled: !canAct,
          tooltip: isOrion
            ? 'Solid war-axe strike that builds +6 SP and charges Orion\'s Resolve.'
            : 'Sweeping greatsword strike that builds +6 SP and charges Hawke\'s Resolve.',
          category: 'all',
        },
        {
          cmd: isOrion ? 'llew_orion_melee' : 'llew_hawke_melee',
          title: meleeSpec.shortTitle,
          sub: meleeSpec.summary,
          cls: 'cmd-attack',
          disabled: !canAct || (bro.sp ?? 0) < meleeSpec.costAmount,
          tooltip: meleeSpec.description,
          category: 'all',
        },
        {
          cmd: isOrion ? 'llew_orion_second_wind' : 'llew_hawke_grit',
          title: supportSpec.shortTitle,
          sub: supportSpec.summary,
          cls: 'cmd-ward',
          disabled: !canAct || bro.mp < supportSpec.costAmount,
          tooltip: supportSpec.description,
          category: 'all',
        },
        {
          cmd: 'merged_chain_contribute',
          title: isOrion ? '★ Brace the Line' : '★ Slip the Flank',
          sub: alreadyIn
            ? snap.finalBattleSixParty
              ? 'In Llew Chain • Ready'
              : 'In 2-Bro Chain • Partner Executes'
            : snap.finalBattleSixParty && otherIn
              ? contribs.length >= 2
                ? '3-Bro Chain Ready • Use Execute!'
                : '6 WP • Join Chain (Set up 3-Bro!)'
              : otherIn
                ? '2-Bro Chain Ready • Use Execute!'
                : snap.finalBattleSixParty
                  ? '6 WP • Setup Llew Chain'
                  : '6 WP • Setup 2-Brother Chain',
          cls: 'cmd-ward',
          disabled: !canContribute,
          tooltip: snap.finalBattleSixParty
            ? 'Contribute to a 2-brother or 3-brother House Llew Chain with Pemberton, Orion, and Hawke.'
            : isOrion
              ? 'Contribute War-Axe Anchor to a 2-brother chain with Hawke.'
              : 'Contribute Greatsword Vanguard to a 2-brother chain with Orion.',
          category: 'all',
        },
        {
          cmd: 'merged_chain_execute',
          title: isTripleReady
            ? hasCrimsonPemInChain
              ? '★ 3-Bro Crimson Chain'
              : '★ 3-Bro Llew Chain'
            : isOrion
              ? '★ Shatter Together'
              : '★ Spring the Trap',
          sub: canExecute
            ? isTripleReady
              ? hasCrimsonPemInChain
                ? 'EXECUTE: Scarlet Trinity (3-Bro)'
                : 'EXECUTE: Full Brotherhood (3-Bro)'
              : hasCrimsonPemInChain
                ? 'EXECUTE: Crimson Convergence (2-Bro)'
                : isOrion
                  ? 'EXECUTE: Cragbreaker Tandem (2-Bro)'
                  : 'EXECUTE: Ironclad Twin-Cleaver (2-Bro)'
            : snap.finalBattleSixParty
              ? 'Chain Finisher • Partner must Contribute'
              : '2-Bro Finisher • Partner must Contribute',
          cls: isTripleReady ? 'cmd-mastery' : 'cmd-mend',
          disabled: !canExecute,
          tooltip: snap.finalBattleSixParty
            ? 'Unleash a synchronized 2-brother or 3-brother House Llew finisher.'
            : 'Unleash a synchronized 2-brother finisher between Orion and Hawke.',
          category: 'all',
        },
        {
          cmd: 'defend',
          title: 'Guard',
          sub: 'Halve damage until next turn',
          cls: 'cmd-ward',
          disabled: !canAct,
          tooltip: 'Brace into a tight defensive guard—halving incoming damage until your next turn and building Resolve.',
          category: 'all',
        },
      ];
      this.battleCmdTabs.innerHTML = '';
      this.battleCommandsEl.innerHTML = '';
      for (const item of mergedCmds) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cmd-btn ${item.cls ?? ''}`.trim();
        btn.disabled = item.disabled;
        btn.removeAttribute('title');
        if (item.tooltip) btn.setAttribute('data-tooltip', item.tooltip);
        const titleEl = document.createElement('span');
        titleEl.className = 'cmd-title';
        titleEl.textContent = item.title;
        const subEl = document.createElement('span');
        subEl.className = 'cmd-sub';
        subEl.textContent = item.sub;
        btn.appendChild(titleEl);
        btn.appendChild(subEl);
        btn.addEventListener('click', () => {
          if (item.cmd) gameEvents.emit('battle:command', item.cmd);
        });
        this.battleCommandsEl.appendChild(btn);
      }
      return;
    } else if (isLlewBattle) {
      const pemReady = s.hp > 0 && s.mp >= 10;
      const orionReady = c.hp > 0 && c.mp >= 10;
      const hawkeReady = sul.hp > 0 && sul.mp >= 10;
      const tripleReady = s.hp > 0 && c.hp > 0 && sul.hp > 0 && s.mp >= 14 && c.mp >= 14 && sul.mp >= 14;

      let pemBannerCmd: CmdItem | null = null;
      if (displayHero === 'brent') {
        const pemMelee = gameStore.getLlewSkillSpec('llew_pem_melee');
        const pemMorale = gameStore.getLlewSkillSpec('llew_pem_morale');
        const pemBanner = gameStore.getLlewSkillSpec('llew_pem_banner');
        const bannerUnlocked = gameStore.isLlewSkillUnlocked('llew_pem_banner');
        const anyNeedsMorale =
          s.hp < s.maxHp ||
          s.mp < s.maxMp ||
          c.hp < c.maxHp ||
          c.mp < c.maxMp ||
          (snap.sullivanInBattle && (sul.hp < sul.maxHp || sul.mp < sul.maxMp));

        allCmds.push(
          {
            cmd: 'llew_pem_basic',
            title: 'Double Feint',
            sub: '0 SP • Twin rapier strike (+6 SP)',
            disabled: !canAct,
            tooltip: 'Crisp dual-rapier thrust that builds +6 SP.',
            category: 'blade',
          },
          {
            cmd: 'llew_pem_melee',
            title: pemMelee.shortTitle,
            sub: pemMelee.summary,
            cls: 'cmd-strike',
            disabled: !canAct || s.sp < pemMelee.costAmount,
            tooltip: pemMelee.description,
            category: 'blade',
          },
          {
            cmd: 'llew_pem_morale',
            title: pemMorale.shortTitle,
            sub: pemMorale.summary,
            cls: 'cmd-mend',
            disabled: !canAct || s.mp < pemMorale.costAmount || !anyNeedsMorale,
            tooltip: pemMorale.description,
            category: 'support',
          }
        );

        if (bannerUnlocked) {
          pemBannerCmd = {
            cmd: 'llew_pem_banner',
            title: pemBanner.shortTitle,
            sub: pemBanner.summary,
            cls: 'cmd-mend',
            disabled: !canAct || s.mp < pemBanner.costAmount,
            tooltip: pemBanner.description,
            category: 'support',
          };
        } else if (this.battleCmdTab === 'support') {
          pemBannerCmd = {
            cmd: null,
            title: 'House Banner Rally (Locked)',
            sub: `Unlocks at Pemberton Lv. ${LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner}`,
            cls: 'cmd-mend',
            disabled: true,
            tooltip: pemBanner.description,
            category: 'support',
          };
        }
      } else if (displayHero === 'path') {
        const orionMelee = gameStore.getLlewSkillSpec('llew_orion_melee');
        const orionSurge = gameStore.getLlewSkillSpec('llew_orion_second_wind');

        allCmds.push(
          {
            cmd: 'llew_orion_basic',
            title: 'War Axe Chop',
            sub: '0 SP • Heavy axe blow (+6 SP)',
            disabled: !canAct,
            tooltip: 'Solid war-axe strike that builds +6 SP.',
            category: 'axe',
          },
          {
            cmd: 'llew_orion_melee',
            title: orionMelee.shortTitle,
            sub: orionMelee.summary,
            cls: 'cmd-strike',
            disabled: !canAct || c.sp < orionMelee.costAmount,
            tooltip: orionMelee.description,
            category: 'axe',
          },
          {
            cmd: 'llew_orion_second_wind',
            title: orionSurge.shortTitle,
            sub: orionSurge.summary,
            cls: 'cmd-mend',
            disabled: !canAct || c.mp < orionSurge.costAmount,
            tooltip: orionSurge.description,
            category: 'support',
          }
        );
      } else {
        const hawkeMelee = gameStore.getLlewSkillSpec('llew_hawke_melee');
        const hawkeGrit = gameStore.getLlewSkillSpec('llew_hawke_grit');

        allCmds.push(
          {
            cmd: 'llew_hawke_basic',
            title: 'Greatsword Sweep',
            sub: '0 SP • Broad steel arc (+6 SP)',
            disabled: !canAct,
            tooltip: 'Wide greatsword slash that builds +6 SP.',
            category: 'greatsword',
          },
          {
            cmd: 'llew_hawke_melee',
            title: hawkeMelee.shortTitle,
            sub: hawkeMelee.summary,
            cls: 'cmd-strike',
            disabled: !canAct || sul.sp < hawkeMelee.costAmount,
            tooltip: hawkeMelee.description,
            category: 'greatsword',
          },
          {
            cmd: 'llew_hawke_grit',
            title: hawkeGrit.shortTitle,
            sub: hawkeGrit.summary,
            cls: 'cmd-ward',
            disabled: !canAct || sul.mp < hawkeGrit.costAmount,
            tooltip: hawkeGrit.description,
            category: 'support',
          }
        );
      }

      const chainContributors = snap.brotherhoodChainContributors ?? [];
      const activeActorSlot: 'brent' | 'path' | 'sullivan' =
        displayHero === 'brent' ? 'brent' : displayHero === 'path' ? 'path' : 'sullivan';
      const activeActorWp = activeActorSlot === 'brent' ? s.mp : activeActorSlot === 'path' ? c.mp : sul.mp;
      const alreadyContributed = chainContributors.includes(activeActorSlot);
      const otherContributors = chainContributors.filter((id) => id !== activeActorSlot);
      const maxChainBrothers = pemAbsentBattle ? 2 : 3;
      const fullThreeBroChainReady = !pemAbsentBattle && !alreadyContributed && otherContributors.length >= 2;
      const canContribute =
        canAct &&
        !alreadyContributed &&
        !fullThreeBroChainReady &&
        !(pemAbsentBattle && otherContributors.length >= 1) &&
        activeActorWp >= 6;
      const canExecuteChain = canAct && otherContributors.length >= 1;
      const shortNames: Record<'brent' | 'path' | 'sullivan', string> = {
        brent: 'Pem',
        path: 'Orion',
        sullivan: 'Hawke',
      };
      const contribListStr =
        chainContributors.length > 0 ? chainContributors.map((id) => shortNames[id]).join(' + ') : 'None yet';

      const previewParticipants = Array.from(
        new Set<'brent' | 'path' | 'sullivan'>([...chainContributors, activeActorSlot])
      );
      const getChainComboPreview = (): string => {
        if (otherContributors.length < 1) return 'Requires ≥1 other brother contributed';
        if (!pemAbsentBattle && previewParticipants.length >= 3) {
          return activeActorSlot === 'brent'
            ? 'House Llew: Sovereign Finale (3-Bro AoE)'
            : activeActorSlot === 'path'
              ? 'House Llew: Ironclad Avalanche (3-Bro AoE)'
              : 'House Llew: Crimson Crest Horizon (3-Bro AoE)';
        }
        const hasPem = !pemAbsentBattle && previewParticipants.includes('brent');
        const hasOrion = previewParticipants.includes('path');
        const hasHawke = previewParticipants.includes('sullivan');
        if (hasPem && hasOrion) {
          return activeActorSlot === 'path' ? 'Tempest Cleave (Pem + Orion)' : 'Sunder & Skewer (Orion + Pem)';
        }
        if (hasPem && hasHawke) {
          return activeActorSlot === 'sullivan'
            ? 'Sovereign Cross-Slash (Pem + Hawke)'
            : 'Vanguard Riposte (Hawke + Pem)';
        }
        return activeActorSlot === 'sullivan'
          ? 'Ironclad Twin-Cleaver (Orion + Hawke)'
          : 'Cragbreaker Tandem (Hawke + Orion)';
      };

      const brotherChainNames: Record<'brent' | 'path' | 'sullivan', { contrib: string; exec: string; stance: string }> = {
        brent: { contrib: 'Mark the Opening', exec: 'Command the Finish', stance: 'Twin Rapier Opening' },
        path: { contrib: 'Brace the Line', exec: 'Shatter Together', stance: 'War-Axe Anchor' },
        sullivan: { contrib: 'Slip the Flank', exec: 'Spring the Trap', stance: 'Greatsword Vanguard' },
      };
      const broNames = brotherChainNames[activeActorSlot];

      const chainDefs: CmdItem[] = [
        {
          cmd: 'llew_chain_contribute',
          title: alreadyContributed
            ? `★ ${broNames.contrib} (Already in Chain)`
            : fullThreeBroChainReady
              ? `★ ${broNames.contrib} (3-Bro Ready)`
              : pemAbsentBattle && otherContributors.length >= 1
                ? `★ ${broNames.contrib} (Chain Ready)`
                : `★ ${broNames.contrib}`,
          sub: alreadyContributed
            ? `Already in Chain (${contribListStr}) • Cannot contribute again`
            : fullThreeBroChainReady
              ? `Full 3-Bro Chain Ready (${contribListStr}) • Use Execute below!`
              : pemAbsentBattle && otherContributors.length >= 1
                ? `Duo Chain Ready (${contribListStr}) • Use Execute below!`
                : `6 WP • Contribute ${broNames.stance} (${chainContributors.length}/${maxChainBrothers}: ${contribListStr})`,
          cls: 'cmd-ward',
          disabled: !canContribute,
          tooltip: alreadyContributed
            ? `Already in Chain: ${shortNames[activeActorSlot]} has already contributed to the active Brotherhood Chain (${contribListStr}). Another brother can Contribute or Execute the finisher!`
            : fullThreeBroChainReady
              ? `Full 3-Bro Chain Ready: Both other brothers (${contribListStr}) are already in position! Click ${broNames.exec} to join as the 3rd brother and unleash the full 3-brother chain!`
              : `Brotherhood Chain Setup (${broNames.contrib}): Spend your turn (6 WP) to add this brother's stance to the active Brotherhood Chain (persists across rounds until executed).`,
          category: 'chains',
        },
        {
          cmd: 'llew_chain_execute',
          title:
            otherContributors.length >= 2 && !alreadyContributed
              ? `★ ${broNames.exec} (3-Bro Chain!)`
              : `★ ${broNames.exec}`,
          sub: canExecuteChain
            ? otherContributors.length >= 2 && !alreadyContributed
              ? `JOIN & EXECUTE 3-BRO: ${getChainComboPreview()}`
              : `EXECUTE: ${getChainComboPreview()}`
            : `Execute Chain • Needs ≥1 other brother (${contribListStr})`,
          cls: 'cmd-mend',
          disabled: !canExecuteChain,
          tooltip:
            otherContributors.length >= 2 && !alreadyContributed
              ? `Brotherhood Chain Finisher (${broNames.exec}): Automatically adds ${shortNames[activeActorSlot]} as the 3rd brother and immediately unleashes the full 3-brother chain attack this turn!`
              : `Brotherhood Chain Finisher (${broNames.exec}): Unleash a synchronized 2- or 3-brother combined attack as soon as at least 1 other brother has contributed!`,
          category: 'chains',
        },
      ];
      for (const ch of chainDefs) {
        allCmds.push(ch);
      }
      if (pemBannerCmd) {
        allCmds.push(pemBannerCmd);
      }
    } else if (displayHero === 'path') {
      const oakUnlocked = c.level >= PATH_CORE_SKILL_UNLOCKS.oakbreaker;
      const sootheUnlocked = c.level >= PATH_CORE_SKILL_UNLOCKS.soothe;
      const oakSpec =
        OAKBREAKER_UPGRADES[Math.max(0, Math.min(OAKBREAKER_UPGRADES.length - 1, snap.oakbreakerRank ?? gameStore.oakbreakerRank ?? 0))];
      allCmds.push({
        cmd: 'staff',
        title: 'Battle Staff Strike',
        sub: '0 SP • Sturdy blow (+6 SP)',
        disabled: !canAct,
        category: 'staff',
      });
      if (oakUnlocked) {
        allCmds.push({
          cmd: 'oakbreaker',
          title: oakSpec.shortTitle,
          sub: oakSpec.summary,
          cls: 'cmd-ward',
          disabled: !canAct || c.sp < oakSpec.spCost,
          tooltip: oakSpec.description,
          category: 'staff',
        });
      } else if (this.battleCmdTab === 'staff') {
        allCmds.push({
          cmd: null,
          title: 'Oakbreaker (Locked)',
          sub: `Unlocks at Path Lv. ${PATH_CORE_SKILL_UNLOCKS.oakbreaker}`,
          cls: 'cmd-ward',
          disabled: true,
          category: 'staff',
        });
      }
      const pathMpPen = gameStore.getMemberRelicEffects('path').mpCostPenalty;
      const isHearthAlchemist = snap.pathActiveJob === 'hearth_alchemist';
      const isDawnbringer = snap.pathActiveJob === 'dawnbringer';
      const hasTidalMending = snap.recoveredSpellbooks.includes('spellbook_tidal_mending');
      const hasSaltMender = snap.recoveredSpellbooks.includes('spellbook_hearth_renewal');
      const healDiscount = isHearthAlchemist ? 2 : 0;
      const mendCost = Math.max(3, 6 - healDiscount) + pathMpPen;
      const sootheCost = Math.max(3, 16 - healDiscount) + pathMpPen;
      const effectiveMend = Math.round(c.healPower * (isHearthAlchemist ? 1.25 : 1.0) * (hasTidalMending ? 1.25 : 1.0));
      allCmds.push({
        cmd: 'mend',
        title: 'Gentle Mend',
        sub: `${mendCost} WP • Choose ally (+${effectiveMend} HP${hasSaltMender ? ', +10 SP, +6 WP' : ''})`,
        cls: 'cmd-mend',
        disabled: !canAct || c.mp < mendCost || !anyHurt,
        category: 'heal',
      });
      if (sootheUnlocked) {
        allCmds.push({
          cmd: 'soothe',
          title: 'Soothing Aura',
          sub: `${sootheCost} WP • Party heal & calm (${hasTidalMending ? '3t, +8 WP' : '2t'})`,
          cls: 'cmd-mend',
          disabled: !canAct || c.mp < sootheCost,
          category: 'heal',
        });
      } else if (this.battleCmdTab === 'heal') {
        allCmds.push({
          cmd: null,
          title: 'Soothing Aura (Locked)',
          sub: `Unlocks at Path Lv. ${PATH_CORE_SKILL_UNLOCKS.soothe}`,
          cls: 'cmd-mend',
          disabled: true,
          category: 'heal',
        });
      }

      for (const sp of PATH_HOLY_SPELLS) {
        const unlocked =
          c.level >= sp.unlockLevel ||
          Boolean(sp.unlockSpellbookId && snap.recoveredSpellbooks.includes(sp.unlockSpellbookId));
        if (unlocked) {
          allCmds.push({
            cmd: sp.id,
            title: sp.id === 'astral_cataclysm' ? `✦ ${sp.name}` : sp.name,
            sub: sp.summary,
            cls: sp.id === 'astral_cataclysm' ? 'cmd-mastery' : 'cmd-holy',
            disabled: !canAct || c.mp < sp.mpCost + pathMpPen,
            tooltip: sp.description,
            category: 'holy',
          });
        } else if (this.battleCmdTab === 'holy') {
          const lockHint =
            sp.id === 'astral_cataclysm'
              ? 'Unlocks at Path Lv. 10 (or Grimoire of the Astral Tide)'
              : sp.unlockLevel >= 99 && sp.unlockSpellbookId
                ? 'Find spellbook treasure'
                : `Unlocks at Path Lv. ${sp.unlockLevel}${sp.unlockSpellbookId ? ' or spellbook treasure' : ''}`;
          allCmds.push({
            cmd: null,
            title: `${sp.name} (Locked)`,
            sub: lockHint,
            cls: 'cmd-holy',
            disabled: true,
            tooltip: sp.description,
            category: 'holy',
          });
        }
      }

      if (isDawnbringer) {
        const jobDef = ADVANCED_JOBS.dawnbringer;
        const cost = jobDef.skillCost + pathMpPen;
        allCmds.push({
          cmd: 'radiant_aegis',
          title: `★ ${jobDef.skillName}`,
          sub: `${cost} WP • Holy burst & Party Barrier (2t)`,
          cls: 'cmd-mastery',
          disabled: !canAct || c.mp < cost,
          tooltip: jobDef.skillDescription,
          category: 'holy',
        });
      } else if (isHearthAlchemist) {
        const jobDef = ADVANCED_JOBS.hearth_alchemist;
        const cost = Math.max(3, jobDef.skillCost - healDiscount) + pathMpPen;
        allCmds.push({
          cmd: 'elixir_of_renewal',
          title: `★ ${jobDef.skillName}`,
          sub: `${cost} WP • Strong party heal, cleanse & +6 SP/WP`,
          cls: 'cmd-mastery',
          disabled: !canAct || c.mp < cost,
          tooltip: jobDef.skillDescription,
          category: 'heal',
        });
      }
    } else if (displayHero === 'sullivan') {
      if (gameStore.isNickActiveInParty()) {
        allCmds.push(
          {
            cmd: 'memory_drain',
            title: 'Fatespun Reap',
            sub: '0 WP • 0 SP • War Scythe & Fate Sever',
            cls: 'cmd-strike',
            disabled: !canAct,
            tooltip:
              'Nick sweeps his rune-etched war scythe in a devastating arc—dealing heavy damage and weakening the foe\'s attack at zero WP/SP cost.',
            category: 'blade',
          },
          {
            cmd: 'resonance',
            title: 'Astral Arcana',
            sub: '0 WP • Fatespun Wheel (3× SPACE)',
            cls: 'cmd-echo',
            disabled: !canAct,
            tooltip:
              'Spins Nick\'s Fatespun Wheel—tap SPACE (or click) up to 3 times inside the golden arc to empower a single-target astral blast against the targeted foe. Damage scales with each alignment, or fizzles if all 3 fade.',
            category: 'mystic',
          },
          {
            cmd: 'echo_veil',
            title: 'Draw of the Star',
            sub: '0 WP • 0 SP • Fatespun Ward & Flare',
            cls: 'cmd-ward',
            disabled: !canAct,
            tooltip:
              'Flips a protective Fatespun card—striking the foe with astral fire while weaving a golden ward that cuts enemy attack power at zero WP/SP cost.',
            category: 'mystic',
          },
          {
            cmd: 'vigor_share',
            title: 'Draw of the Swift',
            sub: '0 WP • 0 SP • +45 SP, +16 WP & Haste',
            cls: 'cmd-ward',
            disabled: !canAct,
            tooltip:
              'Draws the Swift Wind Fatespun card—significantly restoring Stamina (+45 SP) and Will (+16 WP) to party members while granting Haste (2 turns of double actions) at zero WP/SP cost.',
            category: 'mystic',
          }
        );
      } else {
        allCmds.push(
          {
            cmd: 'memory_drain',
            title: gameStore.sullivanStarlightUnlocked ? 'Astral Pulse' : 'Memory Drain',
            sub: gameStore.sullivanStarlightUnlocked
              ? snap.sullivanVeiled ? '0 WP • +55% astral dmg, +20 WP/+18 HP' : '0 WP • Starlight strike & +10 WP'
              : snap.sullivanVeiled ? '0 WP • +55% dmg, +20 WP/+18 HP' : '0 WP • Sap ATK & +10 WP',
            cls: 'cmd-echo',
            disabled: !canAct,
            tooltip: gameStore.sullivanStarlightUnlocked
              ? snap.sullivanVeiled
                ? 'Astral Remnant empowered: +55% starlight damage, Weakens foe ATK (-35% for 3t), +20 WP & +18 HP to Sullivan, +6 WP to allies.'
                : 'Strikes with radiant starlight, weakens foe ATK (-25% for 2t), and restores +10 WP & +6 HP to Sullivan.'
              : snap.sullivanVeiled
                ? 'Veiled Remnant empowered: +55% mystic damage, Deeply Drained (-35% foe ATK for 3t), +20 WP & +18 HP to Sullivan, +6 WP to allies.'
                : 'Deals mystic damage, applies Drained (-25% foe ATK for 2t), and restores +10 WP & +6 HP to Sullivan.',
            category: 'mystic',
          },
          {
            cmd: 'echo_veil',
            title: gameStore.sullivanStarlightUnlocked ? 'Starlight Veil' : 'Echo Veil',
            sub: snap.sullivanVeiled ? '8 WP • +55% dmg & -35% foe (3t)' : '8 WP • Dmg & -25% foe dmg',
            cls: 'cmd-echo',
            disabled: !canAct || sul.mp < 8,
            category: 'mystic',
          },
          {
            cmd: 'echo_share',
            title: gameStore.sullivanStarlightUnlocked ? 'Astral Infusion' : 'Echo Share',
            sub: snap.finalBattleSixParty
              ? '8 WP • Party +75 HP / +32 WP / +30 SP'
              : snap.sullivanVeiled
                ? '6 WP • Share +48 WP to ally'
                : '6 WP • Share +32 WP to ally',
            cls: 'cmd-echo',
            disabled: snap.finalBattleSixParty
              ? !canAct || sul.mp < 8
              : !canAct ||
                sul.mp < 6 ||
                !((s.hp > 0 && s.mp < s.maxMp) || (c.hp > 0 && c.mp < c.maxMp)),
            tooltip: snap.finalBattleSixParty
              ? 'Channels pure starlight across all six allies, restoring +75 HP, +32 WP, +30 SP, and +14 Resolve.'
              : 'Channel luminous starlight to a chosen ally to restore their WP.',
            category: 'mystic',
          },
          ...(snap.finalBattleSixParty
            ? [
                {
                  cmd: 'astral_sundering' as BattleCommand,
                  title: '★ Twilight Convergence',
                  sub: '18 WP • Heavy Astral Pillars (-18% DEF, Drained, +Resolve)',
                  cls: 'cmd-mastery',
                  disabled: !canAct || sul.mp < 18,
                  tooltip:
                    'Lv. 18 First Vigil Pinnacle: Calls converging indigo-gold starlight pillars upon Graham, cracking DEF by 18%, inflicting Drained (2t), and granting +16 Resolve to the party.',
                  category: 'mystic',
                },
              ]
            : []),
          ...(snap.finalBattleSixParty
            ? [
                {
                  cmd: 'vigor_share' as BattleCommand,
                  title: '★ Starfall Cascade',
                  sub: '14 WP • AoE Falling Stars (50% DEF Pierce)',
                  cls: 'cmd-mastery',
                  disabled: !canAct || sul.mp < 14,
                  tooltip:
                    'Calls a luminous rain of falling stars across Graham and every summoned Eclipsed Add. Cannot miss and ignores 50% of enemy DEF.',
                  category: 'mystic' as const,
                },
              ]
            : [
                {
                  cmd: 'vigor_share' as BattleCommand,
                  title: gameStore.sullivanStarlightUnlocked ? 'Radiant Surge' : 'Vigor Share',
                  sub: snap.sullivanVeiled ? '6 WP • Share +42 SP to ally' : '6 WP • Share +28 SP to ally',
                  cls: 'cmd-echo',
                  disabled:
                    !canAct ||
                    sul.mp < 6 ||
                    !(
                      (s.hp > 0 && s.sp < s.maxSp) ||
                      (c.hp > 0 && c.sp < c.maxSp)
                    ),
                  tooltip: 'Weave a warm surge of starlight vigor into a chosen ally to restore their Stamina (SP).',
                  category: 'mystic' as const,
                },
              ]),
          {
            cmd: 'resonance',
            title: gameStore.sullivanStarlightUnlocked ? 'Celestial Convergence' : 'Spectral Resonance',
            sub: snap.sullivanVeiled ? '10 WP • +55% piercing starlight' : '10 WP • Heavy piercing echo',
            cls: 'cmd-echo',
            disabled: !canAct || sul.mp < 10,
            category: 'mystic',
          }
        );
      }
    } else {
      // Brent Branwen
      const lungeSpec =
        SILVER_LUNGE_UPGRADES[Math.max(0, Math.min(SILVER_LUNGE_UPGRADES.length - 1, snap.silverLungeRank ?? 0))];
      const brentMpPen = gameStore.getMemberRelicEffects('brent').mpCostPenalty;
      const isCrimsonDuelist = snap.brentActiveJob === 'crimson_duelist';
      const isWardMarshal = snap.brentActiveJob === 'ward_marshal';
      const spDiscount = isCrimsonDuelist ? 2 : 0;
      const lungeSpCost = Math.max(4, lungeSpec.spCost - spDiscount);
      allCmds.push(
        {
          cmd: 'strike',
          title: 'Strike',
          sub: isCrimsonDuelist ? '0 SP • Rapier thrust (+8 SP, +12% Crit)' : '0 SP • Rapier thrust (+6 SP)',
          disabled: !canAct,
          category: 'blade',
        },
        {
          cmd: 'lunge',
          title: lungeSpec.shortTitle,
          sub: isCrimsonDuelist ? lungeSpec.summary.replace(/^\d+ SP/, `${lungeSpCost} SP`) : lungeSpec.summary,
          disabled: !canAct || s.sp < lungeSpCost,
          tooltip: lungeSpec.description,
          category: 'blade',
        }
      );

      // Show all learned defensive wards (replacing base Hunter Ward once any upgraded ward is trained)
      const learnedUpgradedWards = HUNTER_WARD_ARTS.filter(
        (art) => snap.learnedHunterWards.includes(art.id) && art.id !== 'ward_thorns' && art.id !== 'ward_banish'
      );
      if (learnedUpgradedWards.length > 0) {
        for (const art of learnedUpgradedWards) {
          allCmds.push({
            cmd: art.id,
            title: art.shortName,
            sub: art.summary,
            cls: 'cmd-ward',
            disabled: !canAct || s.mp < art.mpCost + brentMpPen,
            tooltip: art.description,
            category: 'wards',
          });
        }
      } else {
        allCmds.push({
          cmd: 'ward',
          title: 'Hunter Ward',
          sub: `${6 + brentMpPen} WP • -35% dmg, 45%+Lv ember reflect (3t)`,
          cls: 'cmd-ward',
          disabled: !canAct || s.mp < 6 + brentMpPen,
          tooltip:
            'Inscribes an Ember Hunter Ward for 3 turns, cutting incoming foe damage by 35% and reflecting 45% + level-scaled ember damage back to attackers.',
          category: 'wards',
        });
      }

      for (const art of HUNTER_WARD_ARTS) {
        const isBladeSkill = art.id === 'ward_thorns' || art.id === 'ward_banish';
        if (isBladeSkill && snap.learnedHunterWards.includes(art.id)) {
          const effSp = Math.max(4, art.mpCost - spDiscount);
          allCmds.push({
            cmd: art.id,
            title: art.shortName,
            sub: isCrimsonDuelist ? art.summary.replace(/^\d+ SP/, `${effSp} SP`) : art.summary,
            disabled: !canAct || s.sp < effSp,
            tooltip: art.description,
            category: 'blade',
          });
        }
      }

      if (isCrimsonDuelist) {
        const jobDef = ADVANCED_JOBS.crimson_duelist;
        const cost = Math.max(4, jobDef.skillCost - spDiscount);
        allCmds.push({
          cmd: 'scarlet_tempest',
          title: `★ ${jobDef.skillName}`,
          sub: `${cost} SP • 4-hit crit flurry & Bleed (3t)`,
          cls: 'cmd-mastery',
          disabled: !canAct || s.sp < cost,
          tooltip: jobDef.skillDescription,
          category: 'blade',
        });
      } else if (isWardMarshal) {
        const jobDef = ADVANCED_JOBS.ward_marshal;
        const cost = jobDef.skillCost + brentMpPen;
        allCmds.push({
          cmd: 'marshals_bastion',
          title: `★ ${jobDef.skillName}`,
          sub: `${cost} WP • Party Bastion Ward & counter-stance`,
          cls: 'cmd-mastery',
          disabled: !canAct || s.mp < cost,
          tooltip: jobDef.skillDescription,
          category: 'wards',
        });
      }
    }

    const visibleCmds =
      this.battleCmdTab === 'all'
        ? allCmds
        : allCmds.filter((item) => item.category === this.battleCmdTab);

    this.battleCommandsEl.classList.toggle('grid-four', visibleCmds.length > 6);

    let firstEnabledCmdBtn: HTMLButtonElement | null = null;
    visibleCmds.forEach((item, idx) => {
      if (item.cmd) {
        this.slotCommands[idx] = item.cmd;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-btn${item.cls ? ` ${item.cls}` : ''}`;
      btn.disabled = item.disabled;
      if (item.tooltip) btn.setAttribute('data-tooltip', item.tooltip);
      const numPrefix = idx < 9 ? `${idx + 1}. ` : '';
      btn.innerHTML = `<span class="cmd-title">${numPrefix}${item.title}</span><span class="cmd-sub">${item.sub}</span>`;
      btn.addEventListener('click', () => {
        if (item.onClick) {
          item.onClick();
        } else if (item.cmd) {
          this.emitSlotCommand(idx);
        }
      });
      this.battleCommandsEl.appendChild(btn);
      if (!firstEnabledCmdBtn && !item.disabled && item.cmd) {
        firstEnabledCmdBtn = btn;
      }
    });

    // Keep the normal default action (e.g. Strike / Battle Staff Strike / Memory Drain) focused on a fresh turn, never Resolve Surge
    if (isFreshHeroTurn && firstEnabledCmdBtn) {
      (firstEnabledCmdBtn as HTMLButtonElement).focus({ preventScroll: true });
    }
  }

  private isWalkingBanterVisible(): boolean {
    return Boolean(this.hudBanterRibbon && this.hudBanterRibbon.classList.contains('visible'));
  }

  private showWalkingBanter(speaker: string, body: string, speakerTone?: string, _durationMs = 6800): void {
    if (!this.hudBanterRibbon || !this.hudBanterSpeaker || !this.hudBanterBody) return;
    if (this.walkingBanterTimer !== null) {
      window.clearTimeout(this.walkingBanterTimer);
      this.walkingBanterTimer = null;
    }
    this.hudBanterSpeaker.textContent = speaker;
    this.hudBanterSpeaker.className = `walking-banter-speaker${speakerTone ? ` tone-${speakerTone}` : ''}`;
    renderHighlightedText(this.hudBanterBody, body);
    this.hudBanterRibbon.classList.remove('hidden');
    requestAnimationFrame(() => {
      this.hudBanterRibbon?.classList.add('visible');
    });
  }

  private hideWalkingBanter(): void {
    if (this.walkingBanterTimer !== null) {
      window.clearTimeout(this.walkingBanterTimer);
      this.walkingBanterTimer = null;
    }
    if (!this.hudBanterRibbon) return;
    this.hudBanterRibbon.classList.remove('visible');
    window.setTimeout(() => {
      if (this.hudBanterRibbon && !this.hudBanterRibbon.classList.contains('visible')) {
        this.hudBanterRibbon.classList.add('hidden');
      }
    }, 300);
  }

  private extractSceneSubtitle(heading: string): string | null {
    const idx = heading.indexOf('•');
    if (idx === -1) return null;
    const sub = heading.slice(idx + 1).trim();
    return sub.length > 0 ? sub : null;
  }

  private adaptTextForLlewParty(text: string, replaceNickAsHawke: boolean): string {
    if (gameStore.isPembertonAbsent()) {
      let out = text
        .replace(/\bBrent,\s*Path,\s*and\s+(?:Sullivan|Nick)\b/g, 'Orion and Hawke')
        .replace(/\bBrent,\s*Path\s*&\s*(?:Sullivan|Nick)\b/g, 'Orion & Hawke')
        .replace(/\bBrent\s+and\s+Path\b/g, 'Orion and Hawke')
        .replace(/\bBrent\s*&\s*Path\b/g, 'Orion & Hawke')
        .replace(/\bBrent\s+Branwen\b/g, 'Orion Llew')
        .replace(/\bPath\s+Dunning\b/g, 'Hawke Llew')
        .replace(
          /\bBrent['’]s\b(?!\s+(?:[Rr]oom|[Bb]edroom|[Bb]ed|Adventure\s+Desk|Legendary\s+Boomstick|&\s*Finch['’]s\s+[Bb]edrooms?)\b)/g,
          "Orion's"
        )
        .replace(
          /\bBrent\b(?!['’]s\s+(?:[Rr]oom|[Bb]edroom|[Bb]ed|Adventure\s+Desk|Legendary\s+Boomstick|&\s*Finch['’]s\s+[Bb]edrooms?)\b)/g,
          'Orion'
        )
        .replace(/\bCutlass\b/g, 'Orion')
        .replace(/\bPath['’]s\b/g, "Hawke's")
        .replace(/\bPath\b/g, 'Hawke')
        .replace(/\bSullivan['’]s\b/g, "Hawke's")
        .replace(/\bSullivan\b/g, 'Hawke');
      if (replaceNickAsHawke) {
        out = out.replace(/\bNick['’]s\b/g, "Hawke's").replace(/\bNick\b/g, 'Hawke');
      }
      return out;
    }
    let out = text
      .replace(/\bBrent,\s*Path,\s*and\s+(?:Sullivan|Nick)\b/g, 'Pemberton, Orion, and Hawke')
      .replace(/\bBrent,\s*Path\s*&\s*(?:Sullivan|Nick)\b/g, 'Pemberton, Orion & Hawke')
      .replace(/\bBrent\s+and\s+Path\b/g, 'Pemberton, Orion, and Hawke')
      .replace(/\bBrent\s*&\s*Path\b/g, 'Pemberton, Orion & Hawke')
      .replace(/\bBrent\s+Branwen\b/g, 'Pemberton Llew')
      .replace(/\bPath\s+Dunning\b/g, 'Orion Llew')
      .replace(
        /\bBrent['’]s\b(?!\s+(?:[Rr]oom|[Bb]edroom|[Bb]ed|Adventure\s+Desk|Legendary\s+Boomstick|&\s*Finch['’]s\s+[Bb]edrooms?)\b)/g,
        "Pemberton's"
      )
      .replace(
        /\bBrent\b(?!['’]s\s+(?:[Rr]oom|[Bb]edroom|[Bb]ed|Adventure\s+Desk|Legendary\s+Boomstick|&\s*Finch['’]s\s+[Bb]edrooms?)\b)/g,
        'Pemberton'
      )
      .replace(/\bCutlass\b/g, 'Pem')
      .replace(/\bPath's\b/g, "Orion's")
      .replace(/\bPath\b/g, 'Orion')
      .replace(/\bSullivan's\b/g, "Hawke's")
      .replace(/\bSullivan\b/g, 'Hawke');
    if (replaceNickAsHawke) {
      out = out.replace(/\bNick's\b/g, "Hawke's").replace(/\bNick\b/g, 'Hawke');
    }
    return out;
  }

  private adaptDialogueForLlewBranch(payload: DialoguePayload): DialoguePayload {
    if (!gameStore.isLlewPartyActive()) return payload;
    const pemAbsent = gameStore.isPembertonAbsent();
    // Leave authentic L Story dialogues that already feature Pemberton, Orion, or Hawke untouched
    const isNativeLlewPortrait =
      payload.portrait === 'pemberton' ||
      payload.portrait === 'pemberton_crimson' ||
      payload.portrait === 'orion' ||
      payload.portrait === 'hawke' ||
      payload.portrait === 'llew_trio';
    const mentionsLlew = /\b(Pemberton|Orion|Hawke|House Llew|Lady Llew|Nanny Beatrice|Graham Greaves)\b/.test(
      `${payload.speaker} ${payload.body}`
    );
    if (isNativeLlewPortrait || mentionsLlew) {
      const pemTrulyTaken =
        gameStore.seenStoryBeats.has('llew_pemberton_taken') ||
        gameStore.seenStoryBeats.has('llew_story_pemberton_taken') ||
        gameStore.seenStoryBeats.has('llew_story_completed');
      if (pemAbsent && pemTrulyTaken && (payload.portrait === 'pemberton' || payload.portrait === 'llew_trio')) {
        const nextPortrait: DialoguePayload['portrait'] = /\bHawke\b/.test(payload.speaker) ? 'hawke' : 'orion';
        return {
          ...payload,
          speaker: payload.speaker.replace(/\bPemberton\s+Llew\b/g, 'Orion Llew').replace(/\bPemberton\b/g, 'Orion'),
          portrait: nextPortrait,
        };
      }
      return payload;
    }

    const isBStoryPartyPortrait =
      payload.portrait === 'brent' ||
      payload.portrait === 'path' ||
      payload.portrait === 'sullivan' ||
      payload.portrait === 'duo' ||
      payload.portrait === 'trio';
    const mentionsBParty = /\b(Brent|Path|Cutlass|Sullivan)\b/.test(`${payload.speaker} ${payload.body}`);
    const isNickNpcShop = payload.portrait === 'nick' && !mentionsBParty;
    if (!isBStoryPartyPortrait && !mentionsBParty) return payload;

    const portraitMap: Partial<Record<NonNullable<DialoguePayload['portrait']>, NonNullable<DialoguePayload['portrait']>>> = pemAbsent
      ? {
          brent: 'orion',
          path: 'hawke',
          sullivan: 'hawke',
          duo: 'orion',
          trio: 'orion',
        }
      : {
          brent: 'pemberton',
          path: 'orion',
          sullivan: 'hawke',
          duo: 'llew_trio',
          trio: 'llew_trio',
        };
    const nextPortrait: DialoguePayload['portrait'] = payload.portrait
      ? (portraitMap[payload.portrait] ?? (payload.portrait === 'nick' && !isNickNpcShop ? 'hawke' : payload.portrait))
      : undefined;
    const replaceNick = !isNickNpcShop && !/\bNick's\s+(?:Wagon|Cart|Counter|Shop)\b/i.test(`${payload.speaker} ${payload.body}`);

    const nextSpeakerTone =
      payload.speakerTone === 'brent' || payload.speakerTone === 'path' || payload.speakerTone === 'sullivan'
        ? 'llew'
        : payload.speakerTone;

    return {
      ...payload,
      speaker: this.adaptTextForLlewParty(payload.speaker, replaceNick),
      body: this.adaptTextForLlewParty(payload.body, replaceNick),
      portrait: nextPortrait,
      speakerTone: nextSpeakerTone,
      actions: payload.actions?.map((a) => ({
        ...a,
        label: this.adaptTextForLlewParty(a.label, replaceNick),
      })),
    };
  }

  private openDialogue(rawPayload: DialoguePayload): void {
    const payload = this.adaptDialogueForLlewBranch(rawPayload);
    if (payload.shopLayout || payload.noAutoSplit) {
      this.renderDialogueBox(payload);
      return;
    }

    const pages = splitDialogueIntoBeats(
      payload.body,
      {
        heading: payload.speaker,
        fallbackPortrait: payload.portrait,
        fallbackTone: payload.speakerTone,
      },
      { shopLayout: payload.shopLayout }
    );
    const sceneSubtitle = this.extractSceneSubtitle(payload.speaker);
    const basePrimarySpeaker = payload.speaker.split('•')[0].trim();

    if (pages.length > 1) {
      const showPage = (idx: number): void => {
        const page = pages[idx];
        const nextPage = pages[idx + 1];
        const isLast = idx >= pages.length - 1;
        const pageOverride = payload.pageOverrides?.[idx];
        const pageSpeaker = pageOverride?.speaker ?? (page.speakerInfo ? page.speakerInfo.speaker : basePrimarySpeaker);
        const currentPortrait = pageOverride?.portrait ?? (page.speakerInfo ? page.speakerInfo.portrait : payload.portrait);
        const nextOverride = payload.pageOverrides?.[idx + 1];
        const nextPortrait = nextOverride?.portrait ?? nextPage?.speakerInfo?.portrait;
        const nextSpeakerName = nextOverride?.speaker ?? nextPage?.speakerInfo?.speaker;
        const nextSpeakerChanges = Boolean(nextPortrait) && nextPortrait !== currentPortrait;
        const nextLabel =
          nextSpeakerChanges && nextSpeakerName
            ? `Continue (${nextSpeakerName})`
            : 'Continue';
        const stepBadge = sceneSubtitle
          ? `${sceneSubtitle} • ${idx + 1}/${pages.length}`
          : `${idx + 1} / ${pages.length}`;
        const pagePayload: DialoguePayload = {
          ...payload,
          speaker: `${pageSpeaker} • ${stepBadge}`,
          portrait: currentPortrait,
          speakerTone: pageOverride?.speakerTone ?? (page.speakerInfo ? page.speakerInfo.tone : payload.speakerTone),
          body: page.text,
          actions: isLast
            ? payload.actions
            : [
                {
                  label: nextLabel,
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    showPage(idx + 1);
                  },
                },
              ],
        };
        this.renderDialogueBox(pagePayload);
      };
      showPage(0);
      return;
    }

    // Single-beat dialogue: if an explicit single speaker is detected in the text, ensure the speaker name & portrait match accurately
    const singleInfo = pages[0]?.speakerInfo ?? null;
    if (singleInfo) {
      this.renderDialogueBox({
        ...payload,
        speaker: sceneSubtitle ? `${singleInfo.speaker} • ${sceneSubtitle}` : singleInfo.speaker,
        portrait: singleInfo.portrait,
        speakerTone: singleInfo.tone,
      });
      return;
    }

    this.renderDialogueBox(payload);
  }

  private renderDialogueBox(payload: DialoguePayload): void {
    this.dialogueOpen = true;

    // Split optional "Speaker Name • Scene / Context" so the speaking character name stands out unmistakably
    const bulletIdx = payload.speaker.indexOf('•');
    const primarySpeaker = bulletIdx !== -1 ? payload.speaker.slice(0, bulletIdx).trim() : payload.speaker.trim();
    const subtitleText = bulletIdx !== -1 ? payload.speaker.slice(bulletIdx + 1).trim() : '';

    this.dialogueSpeaker.textContent = primarySpeaker || payload.speaker;
    this.dialogueSpeaker.className = 'dialogue-speaker';
    if (this.dialogueSubtitle) {
      if (subtitleText) {
        this.dialogueSubtitle.textContent = subtitleText;
        this.dialogueSubtitle.classList.remove('hidden');
      } else {
        this.dialogueSubtitle.textContent = '';
        this.dialogueSubtitle.classList.add('hidden');
      }
    }

    if (payload.sceneArt) {
      const targetSrc = payload.sceneArt;
      this.dialogueSceneArtImg.onload = () => {
        if (this.dialogueSceneArtImg.getAttribute('src') === targetSrc && this.dialogueSceneArtImg.naturalWidth > 0) {
          this.dialogueSceneArt.classList.remove('hidden');
        }
      };
      this.dialogueSceneArtImg.onerror = () => {
        this.dialogueSceneArt.classList.add('hidden');
      };
      this.dialogueSceneArt.classList.remove('hidden');
      this.dialogueSceneArtImg.src = targetSrc;
    } else {
      this.dialogueSceneArtImg.onload = null;
      this.dialogueSceneArtImg.onerror = null;
      this.dialogueSceneArt.classList.add('hidden');
      this.dialogueSceneArtImg.removeAttribute('src');
    }

    const toneClass =
      payload.speakerTone === 'path'
        ? 'tone-path'
        : payload.speakerTone === 'neutral'
          ? 'tone-neutral'
          : payload.speakerTone === 'sullivan'
            ? 'tone-sullivan'
            : payload.speakerTone === 'llew'
              ? 'tone-llew'
              : payload.speakerTone === 'morwen'
                ? 'tone-morwen'
                : 'tone-brent';
    this.dialogueSpeaker.classList.add(toneClass);
    if (this.dialogueBox) {
      this.dialogueBox.className = `parchment dialogue-box ${toneClass}${payload.largeShout ? ' large-shout' : ''}`;
    }
    this.dialogueModal.classList.toggle('dialogue-top-modal', payload.position === 'top');

    this.dialoguePortraits.innerHTML = '';
    this.dialoguePortraits.className = 'dialogue-portraits';
    if (payload.portrait) {
      let ids: SinglePortraitKey[] = [];
      if (payload.portrait === 'duo') {
        ids = ['brent', 'path'];
        this.dialoguePortraits.classList.add('duo');
      } else if (payload.portrait === 'trio') {
        ids = gameStore.isNickActiveInParty() ? ['brent', 'path', 'nick'] : ['brent', 'path', 'sullivan'];
        this.dialoguePortraits.classList.add('trio');
      } else if (payload.portrait === 'llew_trio') {
        ids = ['pemberton', 'orion', 'hawke'];
        this.dialoguePortraits.classList.add('trio');
      } else if (payload.portrait === 'orion_hawke') {
        ids = ['orion', 'hawke'];
        this.dialoguePortraits.classList.add('duo');
      } else if (payload.portrait === 'sullivan_morwen') {
        ids = ['sullivan', 'morwen'];
        this.dialoguePortraits.classList.add('duo');
      } else {
        let resolvedPortrait = payload.portrait;
        if (gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen') && resolvedPortrait === 'brent') {
          resolvedPortrait = 'brent_feathered';
        }
        if (gameStore.seenStoryBeats.has('red_story_breach_done')) {
          if (resolvedPortrait === 'nick_revealed' || resolvedPortrait === 'nick') {
            resolvedPortrait = 'nick_revealed_normal_eyes';
          } else if (resolvedPortrait === 'transformed_gray') {
            resolvedPortrait = 'transformed_gray_no_glow';
          }
        }
        ids = [resolvedPortrait];
      }

      const shortNames: Record<SinglePortraitKey, { label: string; tone: string }> = {
        brent: { label: 'Brent', tone: 'tone-brent' },
        brent_feathered: { label: 'Brent', tone: 'tone-brent' },
        path: { label: 'Path', tone: 'tone-path' },
        sullivan: { label: 'Sullivan', tone: 'tone-sullivan' },
        morwen: { label: 'Morwen', tone: 'tone-morwen' },
        morwen_half_ghost: { label: 'Morwen', tone: 'tone-morwen' },
      morwen_living: { label: 'Morwen', tone: 'tone-morwen' },
        toby_living: { label: 'Toby', tone: 'tone-sullivan' },
        julian_living: { label: 'Julian', tone: 'tone-sullivan' },
        clara_living: { label: 'Clara', tone: 'tone-sullivan' },
        evelyn_living: { label: 'Evelyn', tone: 'tone-sullivan' },
        older_gray: { label: 'Graham Greaves', tone: 'tone-enemy' },
        pemberton: { label: 'Pemberton', tone: 'tone-llew' },
        pemberton_casual: { label: 'Pemberton', tone: 'tone-llew' },
        pemberton_crimson: { label: 'Pemberton', tone: 'tone-llew' },
        hearthguard_pemberton: { label: 'Pemberton', tone: 'tone-llew' },
        orion: { label: 'Orion', tone: 'tone-llew' },
        orion_casual: { label: 'Orion', tone: 'tone-llew' },
        hearthguard_orion: { label: 'Orion', tone: 'tone-llew' },
        hawke: { label: 'Hawke', tone: 'tone-llew' },
        hearthguard_hawke: { label: 'Hawke', tone: 'tone-llew' },
        nick: { label: 'Nick', tone: 'tone-neutral' },
        nick_revealed: { label: 'Nick', tone: 'tone-brent' },
        nick_revealed_normal_eyes: { label: 'Nick', tone: 'tone-brent' },
        transformed_gray_no_glow: { label: 'Graham Greaves', tone: 'tone-enemy' },
        eclipsed_ser_hadrin: { label: 'Eclipsed Ser Hadrian', tone: 'tone-enemy' },
        eclipsed_sister_linnet: { label: 'Eclipsed Sister Linnet', tone: 'tone-enemy' },
        eclipsed_gray: { label: 'Eclipsed Graham Greaves', tone: 'tone-enemy' },
        eclipsed_nick: { label: 'Eclipsed Niklas Fenn', tone: 'tone-enemy' },
        eclipsed_brent: { label: 'Eclipsed Brent Branwen', tone: 'tone-enemy' },
        eclipsed_path: { label: 'Eclipsed Path Dunning', tone: 'tone-enemy' },
        eclipsed_pemberton: { label: 'Eclipsed Pemberton Llew', tone: 'tone-enemy' },
        eclipsed_orion: { label: 'Eclipsed Orion Llew', tone: 'tone-enemy' },
        eclipsed_hawke: { label: 'Eclipsed Hawke Llew', tone: 'tone-enemy' },
        eclipsed_sullivan: { label: 'Eclipsed Sullivan Stellmere', tone: 'tone-enemy' },
        warden: { label: 'Warden Mael', tone: 'tone-neutral' },
        bram: { label: 'Bram', tone: 'tone-neutral' },
        maren: { label: 'Maren', tone: 'tone-path' },
        gareth: { label: 'Gareth', tone: 'tone-neutral' },
        shepherd: { label: 'Callum', tone: 'tone-path' },
        rider: { label: 'Outrider', tone: 'tone-brent' },
        herbalist: { label: 'Gatherer', tone: 'tone-path' },
        traveler: { label: 'Finnegan', tone: 'tone-brent' },
        farmer: { label: 'Farmer', tone: 'tone-brent' },
        bramble_dog: { label: 'Bramble', tone: 'tone-path' },
        barley_horse: { label: 'Barley', tone: 'tone-path' },
        pack_mule: { label: 'Thistle', tone: 'tone-path' },
        mouser_cat: { label: 'Mouser', tone: 'tone-neutral' },
        rowan: { label: 'Rowan', tone: 'tone-path' },
        library_bird: { label: 'Quill', tone: 'tone-path' },
        milo: { label: 'Milo', tone: 'tone-path' },
        clara: { label: 'Clara', tone: 'tone-path' },
        martha: { label: 'Martha', tone: 'tone-path' },
        fern: { label: 'Fern', tone: 'tone-path' },
        halvard: { label: 'Elder Halvard', tone: 'tone-neutral' },
        fenwick: { label: 'Warden Fenwick', tone: 'tone-neutral' },
        justin: { label: 'Justin', tone: 'tone-path' },
        vespera: { label: 'Vespera', tone: 'tone-morwen' },
        sable: { label: 'Sable', tone: 'tone-morwen' },
        ghost_clara: { label: 'Clara', tone: 'tone-sullivan' },
        ghost_julian: { label: 'Julian', tone: 'tone-sullivan' },
        ghost_evelyn: { label: 'Evelyn', tone: 'tone-sullivan' },
        ghost_toby: { label: 'Toby', tone: 'tone-sullivan' },
        mansion_butler: { label: 'House Steward', tone: 'tone-neutral' },
        estate_lapdog: { label: 'Duchess', tone: 'tone-llew' },
        lady_llew: { label: 'Lady Llew', tone: 'tone-llew' },
        edmund_ashworth: { label: 'Graham', tone: 'tone-sullivan' },
        branwen_father: { label: 'Aldric Branwen', tone: 'tone-brent' },
        branwen_mother: { label: 'Hazel Branwen', tone: 'tone-brent' },
        finch_branwen: { label: 'Finch Branwen', tone: 'tone-brent' },
        courier_callum: { label: 'Davin • House Llew Courier', tone: 'tone-llew' },
        pirate_garrick: { label: 'Captain Brinehook Garrick', tone: 'tone-enemy' },
        pirate_ned: { label: 'Barnacle Ned', tone: 'tone-enemy' },
        pirate_mags: { label: 'Riptide Mags', tone: 'tone-enemy' },
        ser_hadrian: { label: 'Ser Hadrian', tone: 'tone-llew' },
        sister_linnet: { label: 'Sister Linnet', tone: 'tone-sullivan' },
        younger_gray: { label: 'Graham Greaves', tone: 'tone-sullivan' },
        younger_nick: { label: 'Niklas Fenn', tone: 'tone-brent' },
        nanny_beatrice: { label: 'Nanny Beatrice', tone: 'tone-llew' },
        vivienne_locke: { label: 'Lady Vivienne Vane', tone: 'tone-llew' },
        hunter_torin: { label: 'Torin Vale', tone: 'tone-brent' },
        hunter_tamsin: { label: 'Maeve Holt', tone: 'tone-path' },
        hunter_garret: { label: 'Garret Calder', tone: 'tone-brent' },
        marshal_dunstan: { label: 'Marshal Dunstan', tone: 'tone-brent' },
        south_scout: { label: 'Road Scout', tone: 'tone-path' },
        harbor_sailor: { label: 'Dockhand Emrys', tone: 'tone-path' },
        harbor_woman: { label: 'Mair the Fishwife', tone: 'tone-path' },
        harbor_pirate_captain: { label: 'Quartermaster Brinebeard', tone: 'tone-brent' },
        harbor_pirate_mate: { label: 'Red-Mae the Deck-Mate', tone: 'tone-brent' },
        harbor_carys: { label: 'Carys the Net-Mender', tone: 'tone-path' },
        harbor_old_sailor: { label: 'Old Sailor', tone: 'tone-path' },
        trainer_callum: { label: 'Bosun-Instructor Callum', tone: 'tone-brent' },
        gray: { label: 'Graham', tone: 'tone-sullivan' },
        harbor_master: { label: 'Harbor Master Owen', tone: 'tone-brent' },
      };

      for (const id of ids) {
        const meta = PORTRAIT_META[id];
        if (!meta) continue;
        const card = document.createElement('div');
        card.className = 'dialogue-portrait-card';
        const frame = document.createElement('div');
        frame.className = `portrait-frame ${meta.frameClass} dialogue-portrait`;
        const img = document.createElement('img');
        const casualLlew =
          gameStore.isLlewPartyActive() &&
          gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done') &&
          !gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear');
        img.src =
          id === 'nick' && gameStore.seenStoryBeats.has('branwen_home_nick_face_revealed')
            ? 'assets/sprites/portrait_nick_revealed.png'
            : casualLlew && id === 'pemberton'
              ? 'assets/sprites/portrait_pemberton_casual.png'
              : casualLlew && id === 'orion'
                ? 'assets/sprites/portrait_orion_casual.png'
                : casualLlew && id === 'hawke'
                  ? 'assets/sprites/portrait_hawke_casual.png'
                  : id === 'hawke' &&
                      (gameStore.isHawkeTravelOutfitActive() ||
                        gameStore.seenStoryBeats.has('nick_left_party_for_stronghold'))
                    ? 'assets/sprites/portrait_hawke_travel.png'
                    : meta.src;
        img.alt = meta.alt;
        frame.appendChild(img);
        card.appendChild(frame);

        const cap = document.createElement('div');
        const info = shortNames[id] ?? { label: meta.alt || primarySpeaker || 'Speaker', tone: toneClass };
        cap.className = `dialogue-portrait-name ${info.tone}`;
        let captionLabel = info.label;
        if (ids.length === 1 && payload.speaker) {
          const isNpcPortrait =
            id === 'traveler' ||
            id === 'herbalist' ||
            id === 'shepherd' ||
            id === 'farmer' ||
            id === 'rider' ||
            id === 'milo' ||
            id === 'clara' ||
            id === 'martha' ||
            id === 'fern' ||
            id === 'hunter_garret' ||
            id === 'hunter_tamsin' ||
            id === 'south_scout' ||
            id === 'pirate_ned' ||
            id === 'pirate_mags' ||
            id === 'pirate_garrick' ||
            id === 'harbor_pirate_captain' ||
            id === 'harbor_pirate_mate' ||
            id === 'harbor_sailor' ||
            id === 'harbor_woman' ||
            id === 'harbor_carys' ||
            id === 'harbor_master' ||
            id === 'trainer_callum' ||
            id === 'courier_callum';
          if (isNpcPortrait) {
            const rawName = payload.speaker.split('•')[0].trim();
            if (rawName.length > 0 && rawName.length <= 32) {
              captionLabel = rawName;
            }
          }
        }
        cap.textContent = captionLabel;
        card.appendChild(cap);

        this.dialoguePortraits.appendChild(card);
      }
    } else {
      this.dialoguePortraits.classList.add('hidden');
    }

    renderHighlightedText(this.dialogueBody, payload.body);
    this.dialogueBody.scrollTop = 0;
    this.dialogueActions.innerHTML = '';
    const isShopGrid = Boolean(payload.shopLayout);
    const isChoiceList =
      !isShopGrid &&
      payload.actions.length >= 2 &&
      payload.actions.every((a) => !a.primary && a.label.startsWith('"'));
    this.dialogueActions.className = isShopGrid
      ? 'dialogue-actions shop-grid'
      : isChoiceList
        ? 'dialogue-actions choice-list'
        : 'dialogue-actions';

    let lastCategory: string | undefined;
    for (const act of payload.actions) {
      if (isShopGrid && act.category && act.category !== lastCategory) {
        lastCategory = act.category;
        const header = document.createElement('div');
        header.className = 'dialogue-shop-category';
        header.textContent = act.category;
        this.dialogueActions.appendChild(header);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      const isShopFooter = isShopGrid && !act.category;
      btn.className = `${act.primary ? 'btn-primary' : 'btn-secondary'}${isShopFooter ? ' dialogue-shop-footer-btn' : ''}`;
      if (!isChoiceList && !isShopGrid) {
        btn.style.fontSize = '15px';
        btn.style.padding = '8px 16px';
      }
      if (act.label.startsWith('▲ ')) {
        btn.style.background = 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)';
        btn.style.borderColor = '#14532d';
        btn.style.color = '#ffffff';
        btn.style.fontWeight = '800';
        btn.style.boxShadow = '0 3px 10px rgba(22, 163, 74, 0.42)';
      }
      btn.textContent = act.label;
      btn.addEventListener('click', act.onClick);
      this.dialogueActions.appendChild(btn);
    }
    const isBattleDefeatDialogue =
      this.currentScreen === 'battle' ||
      this.currentScreen === 'gameover' ||
      payload.speaker.toLowerCase().includes('regroup') ||
      payload.speaker.toLowerCase().includes('defeat');
    this.dialogueModal.classList.toggle('battle-defeat-modal', isBattleDefeatDialogue);
    this.dialogueModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeDialogue(): void {
    if (!this.dialogueOpen) return;
    this.dialogueOpen = false;
    this.dialogueActions.innerHTML = '';
    this.dialogueModal.classList.remove('battle-defeat-modal');
    this.dialogueModal.classList.remove('dialogue-top-modal');
    this.dialogueModal.classList.add('hidden');
    audioManager.popFinchTheme('dialogue');
    gameEvents.emit('ui:dialogue-state', this.questLogOpen || this.partyMenuOpen || this.cutsceneOpen);
  }

  private openMeanwhileCard(data: {
    heading?: string;
    subtitle?: string;
    body: string;
    portraits?: SinglePortraitKey[];
    buttonLabel?: string;
    onComplete?: () => void;
  }): void {
    this.meanwhileHeading.textContent = data.heading ?? 'Meanwhile...';
    this.meanwhileSubtitle.textContent = data.subtitle ?? 'The Llew Estate • Beyond the Cellar Door';
    renderHighlightedText(this.meanwhileBody, data.body);
    this.btnMeanwhileContinue.textContent = data.buttonLabel ?? 'Continue';
    this.meanwhilePortraits.innerHTML = '';
    const portraits = data.portraits ?? ['pemberton', 'orion', 'hawke'];
    for (const id of portraits) {
      const meta = PORTRAIT_META[id];
      if (!meta) continue;
      const frame = document.createElement('div');
      frame.className = `portrait-frame ${meta.frameClass}`;
      const img = document.createElement('img');
      img.src = meta.src;
      img.alt = meta.alt;
      frame.appendChild(img);
      this.meanwhilePortraits.appendChild(frame);
    }
    this.meanwhileOnComplete = data.onComplete ?? null;
    this.meanwhileOpen = true;
    this.meanwhileModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeMeanwhileCard(): void {
    if (!this.meanwhileOpen) return;
    this.meanwhileOpen = false;
    this.meanwhileModal.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', this.questLogOpen || this.partyMenuOpen || this.cutsceneOpen);
    const cb = this.meanwhileOnComplete;
    this.meanwhileOnComplete = null;
    cb?.();
  }

  private cutsceneKeepOpenOnComplete = false;

  private openCutscene(
    panels: Array<{ image: string; chapter: string; speaker: string; text: string; portrait?: PortraitId; onShow?: () => void }>,
    finishLabel = 'Begin Patrol',
    onComplete?: () => void,
    noAutoSplit = false,
    hideBackAndSkip = false,
    keepOpenOnComplete = false,
    preserveBgm = false
  ): void {
    this.cutsceneKeepOpenOnComplete = keepOpenOnComplete;
    this.btnCutsceneBack.classList.toggle('hidden', hideBackAndSkip);
    this.btnCutsceneSkip.classList.toggle('hidden', hideBackAndSkip);
    // Expand any multi-character or long cutscene panels into concise individual speaker boxes while keeping the same illustration
    const expanded: Array<{ image: string; chapter: string; speaker: string; text: string; portrait?: PortraitId; onShow?: () => void }> = [];
    for (const panel of panels) {
      if (noAutoSplit) {
        expanded.push(panel);
        continue;
      }
      const beats = splitDialogueIntoBeats(panel.text, { heading: panel.speaker });
      const sceneSub = this.extractSceneSubtitle(panel.speaker);
      if (beats.length > 1) {
        beats.forEach((beat, bIdx) => {
          const beatSpeaker = beat.speakerInfo
            ? sceneSub
              ? `${beat.speakerInfo.speaker} • ${sceneSub}`
              : beat.speakerInfo.speaker
            : panel.speaker;
          expanded.push({
            image: panel.image,
            chapter: panel.chapter,
            speaker: beatSpeaker,
            text: beat.text,
            portrait: panel.portrait,
            onShow: bIdx === 0 ? panel.onShow : undefined,
          });
        });
      } else {
        const single = beats[0]?.speakerInfo;
        expanded.push({
          ...panel,
          speaker: single
            ? sceneSub
              ? `${single.speaker} • ${sceneSub}`
              : single.speaker
            : panel.speaker,
        });
      }
    }

    const isFinchCutscene =
      !preserveBgm &&
      panels.some(
        (p) =>
          p.image.toLowerCase().includes('finch') ||
          p.chapter.toLowerCase().includes('finch') ||
          p.speaker.toLowerCase().includes('finch')
      );
    if (isFinchCutscene) {
      audioManager.pushFinchTheme('cutscene');
    }

    this.cutscenePanels = expanded;
    this.cutsceneIndex = 0;
    this.cutsceneFinishLabel = finishLabel;
    this.cutsceneOnComplete = onComplete ?? null;
    this.cutsceneOpen = true;
    // Keep all panel images mounted so rapid advancing never aborts in-flight fetches
    this.cutsceneArtImg.style.display = 'none';
    this.cutsceneArtFrame.querySelectorAll('img.cutscene-panel-img').forEach((el) => el.remove());
    expanded.forEach((p, idx) => {
      const img = document.createElement('img');
      img.className = 'cutscene-panel-img';
      img.src = p.image;
      img.alt = p.speaker;
      img.style.display = idx === 0 ? 'block' : 'none';
      this.cutsceneArtFrame.insertBefore(img, this.cutsceneChapter);
    });
    this.renderCutscenePanel();
    this.cutsceneModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private renderCutscenePanel(): void {
    const panel = this.cutscenePanels[this.cutsceneIndex];
    if (!panel) {
      this.closeCutscene();
      return;
    }
    panel.onShow?.();
    const imgs = this.cutsceneArtFrame.querySelectorAll<HTMLImageElement>('img.cutscene-panel-img');
    imgs.forEach((img, idx) => {
      img.style.display = idx === this.cutsceneIndex ? 'block' : 'none';
    });
    this.cutsceneChapter.textContent = panel.chapter;

    const detected =
      detectSpeakerBeat(panel.text, { heading: panel.speaker }) ??
      detectSpeakerFromHeading(panel.speaker);
    this.cutsceneSpeaker.textContent = panel.speaker;
    this.cutsceneSpeaker.className = `cutscene-speaker${detected ? ` tone-${detected.tone}` : ''}`;

    const portraitHost = document.getElementById('cutscene-portrait');
    if (portraitHost) {
      portraitHost.innerHTML = '';
      const explicitPortrait = panel.portrait;
      const portraitKey = explicitPortrait ?? detected?.portrait;
      if (portraitKey) {
        const meta = PORTRAIT_META[portraitKey];
        const frame = document.createElement('div');
        frame.className = `portrait-frame ${meta.frameClass}`;
        const img = document.createElement('img');
        const casualLlew =
          gameStore.isLlewPartyActive() &&
          gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done') &&
          !gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear');
        img.src =
          portraitKey === 'brent' && gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen')
            ? 'assets/sprites/portrait_brent_feathered.png'
            : explicitPortrait
              ? meta.src
          : portraitKey === 'nick' && gameStore.seenStoryBeats.has('branwen_home_nick_face_revealed')
            ? 'assets/sprites/portrait_nick_revealed.png'
            : portraitKey === 'pemberton' && gameStore.seenStoryBeats.has('pemberton_crimson_transformed')
              ? 'assets/sprites/portrait_pemberton_crimson.png'
              : casualLlew && portraitKey === 'pemberton'
                ? 'assets/sprites/portrait_pemberton_casual.png'
                : casualLlew && portraitKey === 'orion'
                  ? 'assets/sprites/portrait_orion_casual.png'
                  : casualLlew && portraitKey === 'hawke'
                    ? 'assets/sprites/portrait_hawke_casual.png'
                    : portraitKey === 'hawke' &&
                        (gameStore.isHawkeTravelOutfitActive() ||
                          gameStore.seenStoryBeats.has('nick_left_party_for_stronghold'))
                      ? 'assets/sprites/portrait_hawke_travel.png'
                      : meta.src;
        img.alt = meta.alt;
        frame.appendChild(img);
        portraitHost.appendChild(frame);
        portraitHost.classList.remove('hidden');
      } else {
        portraitHost.classList.add('hidden');
      }
    }

    renderHighlightedText(this.cutsceneText, panel.text);
    const isFirst = this.cutsceneIndex <= 0;
    const isLast = this.cutsceneIndex >= this.cutscenePanels.length - 1;
    if (!this.btnCutsceneSkip.classList.contains('hidden')) {
      this.btnCutsceneBack.classList.remove('hidden');
    }
    this.btnCutsceneBack.disabled = isFirst;
    this.btnCutsceneBack.style.opacity = isFirst ? '0.45' : '';
    this.btnCutsceneBack.style.cursor = isFirst ? 'not-allowed' : '';
    this.btnCutsceneNext.textContent = isLast ? this.cutsceneFinishLabel : 'Next';
  }

  private retreatCutscene(): void {
    if (!this.cutsceneOpen || this.cutsceneIndex <= 0) return;
    this.cutsceneIndex -= 1;
    this.renderCutscenePanel();
  }

  private advanceCutscene(): void {
    if (!this.cutsceneOpen) return;
    if (this.cutsceneIndex + 1 < this.cutscenePanels.length) {
      this.cutsceneIndex += 1;
      this.renderCutscenePanel();
    } else {
      this.closeCutscene();
    }
  }

  private closeCutscene(): void {
    if (!this.cutsceneOpen) return;
    const cb = this.cutsceneOnComplete;
    const keepOpen = this.cutsceneKeepOpenOnComplete;
    this.cutsceneOnComplete = null;
    this.cutsceneKeepOpenOnComplete = false;
    this.cutsceneOpen = false;
    if (!keepOpen) {
      this.cutsceneModal.classList.add('hidden');
    }
    audioManager.popFinchTheme('cutscene');
    gameEvents.emit('ui:dialogue-state', this.questLogOpen || this.partyMenuOpen || this.dialogueOpen || this.worldMapOpen);
    if (cb) {
      cb();
    }
  }

  private getUnlockedPartyMembers(): Array<PartyMemberId | 'orion' | 'hawke'> {
    if (gameStore.isHearthguardPartyActive() && gameStore.sullivanStarlightUnlocked) {
      return ['brent'];
    }
    if (gameStore.isLlewPartyActive()) {
      return gameStore.isPembertonAbsent() ? ['path', 'sullivan'] : ['brent', 'path', 'sullivan'];
    }
    if (gameStore.isMergedStoryActive()) {
      return ['brent', 'path', 'orion', 'hawke'];
    }
    return gameStore.quest.sullivanJoined || gameStore.isNickActiveInParty()
      ? ['brent', 'path', 'sullivan']
      : ['brent', 'path'];
  }

  private getResolvedProfile(id: PartyMemberId | 'orion' | 'hawke'): typeof CHARACTER_PROFILES['brent'] {
    if (id === 'orion') {
      const orionMelee = gameStore.getLlewSkillSpec('llew_orion_melee');
      const orionSurge = gameStore.getLlewSkillSpec('llew_orion_second_wind');
      return {
        id: 'path',
        name: 'Orion Llew',
        role: 'War-Axe Vanguard',
        title: 'Middle Son of House Llew',
        weapon: 'Heavy War Axe',
        portraitSrc: 'assets/sprites/portrait_orion.png',
        themeClass: 'path',
        bio:
          'Broad-shouldered, blunt, and fiercely loyal to his brothers, Orion prefers the honest weight of a heavy war axe over capital salon etiquette. Always ready to charge into trouble ahead of Pemberton—or rib his youngest brother about his stuffy given name—Orion is the unshakable backbone of House Llew.',
        skills: [
          { name: 'War Axe Chop', cost: '0 SP', description: 'Heavy iron war-axe chop dealing physical damage and building +6 SP.' },
          { name: orionMelee.shortTitle, cost: `${orionMelee.costAmount} SP`, description: orionMelee.description },
          { name: orionSurge.shortTitle, cost: `${orionSurge.costAmount} WP`, description: orionSurge.description },
          { name: '★ Brace the Line', cost: '6 WP', description: 'Contribute War-Axe Anchor to the 2-brother chain with Hawke.' },
          { name: '★ Shatter Together', cost: 'Duo Ready', description: 'Execute a synchronized 2-brother finisher with Hawke.' },
        ],
      };
    }
    if (id === 'hawke') {
      const hawkeMelee = gameStore.getLlewSkillSpec('llew_hawke_melee');
      const hawkeGrit = gameStore.getLlewSkillSpec('llew_hawke_grit');
      return {
        id: 'sullivan',
        name: 'Hawke',
        role: 'Greatsword Striker',
        title: 'Youngest Son of House Llew',
        weapon: 'Tempered Greatsword',
        portraitSrc: 'assets/sprites/portrait_hawke_travel.png',
        themeClass: 'sullivan',
        bio:
          'Sharp-tongued, quick-witted, and fiercely insistent on being called "Hawke" instead of his stuffy given name Halston, the youngest Llew brother brings street-smart tactics to every fight. Resourceful with a lockpick or an alchemy flask, he is the only Llew with the patience to brew field potions and read an opening before blades cross.',
        skills: [
          { name: 'Greatsword Sweep', cost: '0 SP', description: 'Wide two-handed greatsword arc dealing physical damage and building +6 SP.' },
          { name: hawkeMelee.shortTitle, cost: `${hawkeMelee.costAmount} SP`, description: hawkeMelee.description },
          { name: hawkeGrit.shortTitle, cost: `${hawkeGrit.costAmount} WP`, description: hawkeGrit.description },
          { name: '★ Slip the Flank', cost: '6 WP', description: 'Contribute Greatsword Vanguard to the 2-brother chain with Orion.' },
          { name: '★ Spring the Trap', cost: 'Duo Ready', description: 'Execute a synchronized 2-brother finisher with Orion.' },
        ],
      };
    }
    if (gameStore.isHearthguardPartyActive()) {
      if (id === 'brent') {
        if (gameStore.sullivanStarlightUnlocked) {
          return {
            id: 'brent',
            name: 'Sullivan',
            role: 'Astral Remnant',
            title: 'Astral Remnant • Starlight Awakened',
            weapon: 'Astral Starlight & Convergence',
            portraitSrc: 'assets/sprites/portrait_starlight_sullivan.png',
            themeClass: 'sullivan',
            bio:
              'Answering Morwen\'s call through the shattered veil, Sullivan absorbed the chamber\'s awakened memories and ascended as an Astral Remnant. Radiant with starlight and unbound from shadow, he stands alone to confront Graham Greaves.',
            skills: [
              { name: 'Astral Resonance', cost: '0 WP', description: 'Crisp arc of radiant starlight dealing mystic damage and building Resolve.' },
              { name: 'Astral Pulse', cost: '0 WP', description: 'Radiates converging starlight to restore WP and weaken enemy attacks.' },
              { name: 'Starlight Veil', cost: '10 WP', description: 'Shrouds the party in luminous astral wards that cut incoming enemy damage.' },
              { name: 'Astral Infusion / Radiant Surge', cost: '8 WP', description: 'Channels pure starlight to restore WP or SP and empower allies.' },
              { name: 'Celestial Convergence', cost: '12 WP', description: 'Unleashes an ancient First Vigil starlight wave across every living enemy.' },
              { name: '★ Twilight Convergence', cost: '18 WP', description: 'Calls converging starlight pillars across all foes, cracking DEF, weakening ATK, and granting Resolve.' },
              { name: '★ Astral Remnant (Toggle)', cost: '0 WP • Anytime', description: 'Transform into Astral Remnant, unleash a Starlight AoE burst, and gain +ATK, +SPD & empowered astral skills.' },
            ],
          };
        }
        return {
          id: 'brent',
          name: 'Sullivan',
          role: 'Veiled Mystic',
          title: 'Indigo Remnant & Mentor',
          weapon: 'Veiled Starlight & Resonance',
          portraitSrc: 'assets/sprites/portrait_sullivan.png',
          themeClass: 'sullivan',
          bio:
            'After infiltrating Gray\'s stronghold under cover to learn the secrets of the Gifting and safeguard Lady Elenora, Sullivan has dropped his ruse and re-established the Hearthguard. Calm, encouraging, and deeply attuned to Veiled resonance, he now leads the escape while guiding Pemberton to master his newly awakened power.',
          skills: [
            { name: 'Veiled Resonance', cost: '0 WP', description: 'Crisp arc of indigo starlight dealing mystic damage and building Resolve.' },
            { name: 'Memory Drain', cost: '0 WP', description: 'Siphons enemy momentum to restore WP and weaken their attacks.' },
            { name: 'Echo Veil', cost: '10 WP', description: 'Shrouds the party in protective indigo resonance (greatly empowered while transformed).' },
            { name: 'Echo Share / Vigor Share', cost: '8 WP', description: 'Restores allies\' WP or SP and grants restorative starlight (empowered while transformed).' },
            { name: '★ Indigo Remnant (Toggle)', cost: '0 WP • Anytime', description: 'Move to center, transform into Veiled Sovereign, unleash an Indigo AoE burst, and gain +ATK, +SPD & empowered support skills.' },
          ],
        };
      }
      if (id === 'path') {
        return {
          id: 'path',
          name: 'Pemberton Llew',
          role: 'Crimson Duelist',
          title: 'First Sworn of the New Hearthguard',
          weapon: 'Twin Rapiers & Crimson Resonance',
          portraitSrc: 'assets/sprites/portrait_pemberton.png',
          themeClass: 'brent',
          bio:
            'Sworn to Teyrnas as the first new member of the re-established Hearthguard, Pemberton has had his unstable Starwell transformation sealed into completeness by Sullivan. Still uncertain of the surge humming beneath his skin, he fights fiercely beside his mother and Sullivan to break free of Gray\'s stronghold.',
          skills: [
            { name: 'Double Feint', cost: '0 SP', description: 'Crisp twin-rapier strike channeling crimson speed and building +6 SP.' },
            { name: 'Crimson Flourish', cost: '14 SP', description: 'Multi-hit crimson duelist flurry dealing heavy physical damage.' },
            { name: 'Hearthguard Rally', cost: '10 WP', description: 'Heals and fortifies the party\'s resolve (significantly stronger while transformed).' },
            { name: '★ Crimson Duelist (Toggle)', cost: '0 WP • Anytime', description: 'Move to center, awaken Crimson Duelist form, unleash a Scarlet AoE burst, and gain +ATK, +SPD & empowered Rally skills.' },
          ],
        };
      }
      return {
        id: 'sullivan',
        name: 'Lady Elenora Llew',
        role: 'Aristocrat Sharpshooter',
        title: 'Matriarch of House Llew',
        weapon: 'Dual Dueling Pistols',
        portraitSrc: 'assets/sprites/portrait_lady_llew.png',
        themeClass: 'path',
        bio:
          'Sharp-tongued, unflappable, and far deadlier than high-society parlors ever suspected, Lady Elenora Llew carries a matched pair of ornate silver-and-walnut dual dueling pistols beneath her traveling cloak. Refusing to play the helpless captive in Gray\'s stronghold, she fights alongside Sullivan and her eldest son with icy wit and lethal marksmanship.',
        skills: [
          { name: 'Twin Flintlock Shot', cost: '0 SP', description: 'Fires both dual dueling pistols in a crisp double-tap, dealing high precision damage.' },
          { name: 'Gilded Crossfire', cost: '14 SP', description: 'Sweeping dual-pistol volley striking all foes with silver-chased accuracy.' },
          { name: 'Matriarch\'s Poise', cost: '10 WP', description: 'Steadies the party with cool aristocratic resolve, healing HP and restoring WP/SP.' },
        ],
      };
    }
    if (gameStore.isLlewPartyActive()) {
      if (id === 'brent') {
        const pemMelee = gameStore.getLlewSkillSpec('llew_pem_melee');
        const pemMorale = gameStore.getLlewSkillSpec('llew_pem_morale');
        return {
          id: 'brent',
          name: 'Pemberton Llew',
          role: 'Twin-Rapier Duelist',
          title: 'Eldest Heir of House Llew',
          weapon: 'Dual Rapiers',
          portraitSrc: 'assets/sprites/portrait_pemberton.png',
          themeClass: 'brent',
          bio:
            'The proud, meticulously groomed eldest son of House Llew. Trained in the capital by private fencing masters, Pemberton wields twin rapiers with haughty precision and carries the heavy expectation of safeguarding his family\'s name—even if he would never admit how much he relies on his younger brothers.',
          skills: [
            { name: 'Double Feint', cost: '0 SP', description: 'Crisp dual-rapier thrust dealing physical damage and building +6 SP.' },
            { name: pemMelee.shortTitle, cost: `${pemMelee.costAmount} SP`, description: pemMelee.description },
            { name: pemMorale.shortTitle, cost: `${pemMorale.costAmount} WP`, description: pemMorale.description },
            { name: '★ Mark the Opening', cost: '6 WP', description: 'Contribute Twin Rapier Opening to the active Brotherhood Chain (persists across rounds).' },
            { name: '★ Command the Finish', cost: '≥2 Ready', description: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.' },
          ],
        };
      }
      if (id === 'path') {
        const orionMelee = gameStore.getLlewSkillSpec('llew_orion_melee');
        const orionSurge = gameStore.getLlewSkillSpec('llew_orion_second_wind');
        return {
          id: 'path',
          name: 'Orion Llew',
          role: 'War-Axe Vanguard',
          title: 'Middle Son of House Llew',
          weapon: 'Heavy War Axe',
          portraitSrc: 'assets/sprites/portrait_orion.png',
          themeClass: 'path',
          bio:
            'Broad-shouldered, blunt, and fiercely loyal to his brothers, Orion prefers the honest weight of a heavy war axe over capital salon etiquette. Always ready to charge into trouble ahead of Pemberton—or rib his youngest brother about his stuffy given name—Orion is the unshakable backbone of House Llew.',
          skills: [
            { name: 'War Axe Chop', cost: '0 SP', description: 'Heavy iron war-axe chop dealing physical damage and building +6 SP.' },
            { name: orionMelee.shortTitle, cost: `${orionMelee.costAmount} SP`, description: orionMelee.description },
            { name: orionSurge.shortTitle, cost: `${orionSurge.costAmount} WP`, description: orionSurge.description },
            { name: '★ Brace the Line', cost: '6 WP', description: 'Contribute War-Axe Anchor to the active Brotherhood Chain (persists across rounds).' },
            { name: '★ Shatter Together', cost: '≥2 Ready', description: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.' },
          ],
        };
      }
      const hawkeMelee = gameStore.getLlewSkillSpec('llew_hawke_melee');
      const hawkeGrit = gameStore.getLlewSkillSpec('llew_hawke_grit');
      return {
        id: 'sullivan',
        name: 'Hawke',
        role: 'Greatsword Striker',
        title: 'Youngest Son of House Llew',
        weapon: 'Tempered Greatsword',
        portraitSrc: gameStore.isHawkeTravelOutfitActive()
          ? 'assets/sprites/portrait_hawke_travel.png'
          : 'assets/sprites/portrait_hawke.png',
        themeClass: 'sullivan',
        bio:
          'Sharp-tongued, quick-witted, and fiercely insistent on being called "Hawke" instead of his stuffy given name Halston, the youngest Llew brother brings street-smart tactics to every fight. Resourceful with a lockpick or an alchemy flask, he is the only Llew with the patience to brew field potions and read an opening before blades cross.',
        skills: [
          { name: 'Greatsword Sweep', cost: '0 SP', description: 'Wide, balanced two-handed greatsword arc dealing physical damage and building +6 SP.' },
          { name: hawkeMelee.shortTitle, cost: `${hawkeMelee.costAmount} SP`, description: hawkeMelee.description },
          { name: hawkeGrit.shortTitle, cost: `${hawkeGrit.costAmount} WP`, description: hawkeGrit.description },
          { name: 'Novice Field Alchemy', cost: 'Passive', description: 'The only Llew brother capable of brewing potions and imbuing weapons.' },
          { name: '★ Slip the Flank', cost: '6 WP', description: 'Contribute Greatsword Vanguard to the active Brotherhood Chain (persists across rounds).' },
          { name: '★ Spring the Trap', cost: '≥2 Ready', description: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.' },
        ],
      };
    }
    if (id === 'sullivan' && gameStore.isNickActiveInParty()) {
      return {
        id: 'sullivan',
        name: 'Nick',
        role: 'Fortune Keeper',
        title: 'Former Hero of the Four • First Vigil',
        weapon: 'Amber War Scythe',
        portraitSrc: 'assets/sprites/portrait_nick_revealed.png',
        themeClass: 'sullivan',
        bio:
          'Long disguised as a whimsical wandering peddler behind a wide-brimmed hat and wool scarf, Niklas Fenn was once one of the Four of the First Vigil alongside Graham Greaves. Now riding beside Brent and Path with his faithful cob Barley, he weaves Fatespun Cards and ancient astral magic through his amber war scythe—still carrying the weight and guilt of confronting his fallen comrade.',
        skills: [
          {
            name: 'Fatespun Reap',
            cost: '0 WP / 0 SP',
            description: 'Leaps forward and sweeps his rune-etched war scythe for heavy melee damage and weakens foe ATK.',
          },
          {
            name: 'Astral Arcana',
            cost: '0 WP / 0 SP',
            description: 'Quick 3-chance Fatespun Wheel timing spell—damage and astral VFX scale with each alignment.',
          },
          {
            name: 'Draw of the Star',
            cost: '0 WP / 0 SP',
            description: 'Strikes with astral fire while weaving a protective golden ward that reduces enemy attack power.',
          },
          {
            name: 'Draw of the Swift',
            cost: '0 WP / 0 SP',
            description: 'Restores +45 SP & +16 WP to party members and grants Haste (2 turns of double actions).',
          },
          {
            name: 'Turn of the Wheel (Resolve Surge)',
            cost: '100% Resolve',
            description: 'Draws a Fatespun card on-screen to trigger a randomized buff or damage effect, with a rare chance at Astral Cataclysm.',
          },
          {
            name: 'Party Luck Aura (Passive)',
            cost: 'Passive',
            description: 'While Nick travels with the party, grants +6% Crit chance and improved rare-drop & salvage odds.',
          },
        ],
      };
    }
    return CHARACTER_PROFILES[id];
  }

  private togglePartyMenu(): void {
    if (this.partyMenuOpen) {
      audioManager.playSfx('click');
      this.closePartyMenu();
    } else {
      this.openPartyMenu();
    }
  }

  private openPartyMenu(member?: PartyMemberId | 'orion' | 'hawke'): void {
    audioManager.playSfx('click');
    this.closeDialogue();
    this.closeQuestLog();
    const unlocked = this.getUnlockedPartyMembers();
    if (member && unlocked.includes(member)) {
      this.selectedPartyMember = member;
      this.partyMenuTab = 'character';
    } else if (!unlocked.includes(this.selectedPartyMember)) {
      this.selectedPartyMember = unlocked[0] ?? 'brent';
    }
    this.inventoryStatusNote = '';
    this.partyMenuOpen = true;
    this.renderPartyMenu();
    this.partyMenuModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closePartyMenu(): void {
    if (!this.partyMenuOpen) return;
    this.partyMenuOpen = false;
    this.partyMenuModal.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', this.dialogueOpen || this.questLogOpen || this.worldMapOpen);
  }

  private renderPartyInventory(): void {
    const s = gameStore.stats;
    const c = gameStore.companion;
    const sul = gameStore.sullivan;
    const unlocked: PartyMemberId[] = gameStore.getActivePartyMembers();

    this.statusPageContent.classList.remove('status-page-grid');
    this.statusPageContent.classList.add('inventory-page-wrap');
    this.statusPageContent.innerHTML = '';

    const ownedWearables = EQUIPMENT_ITEMS.filter((it) => gameStore.ownedEquipment.has(it.id));
    const totalConsumables =
      (s.potions ?? 0) +
      (s.revivalTonics ?? 0) +
      (gameStore.honeyedOatTreats ?? 0) +
      (gameStore.silverRibbons ?? 0);
    const reagentCount = MONSTER_INGREDIENTS.reduce(
      (sum, def) => sum + (gameStore.monsterIngredients[def.id] ?? 0),
      0
    );
    const forageCount =
      (gameStore.ingredients.moonleaf ?? 0) +
      (gameStore.ingredients.mushroom ?? 0) +
      (gameStore.ingredients.briarberry ?? 0) +
      (gameStore.ingredients.fish ?? 0);
    const totalCollectables =
      reagentCount +
      forageCount +
      gameStore.collectedRelics.size +
      gameStore.recoveredSpellbooks.size +
      gameStore.foundBooks.size +
      gameStore.rareFishCaught.size;

    // Party-Wide Equipment & Tools Banner (Fishing Rod tier & rare-catch bonus)
    const rod = getEquippedFishingRod();
    const nextTierHint =
      rod.tier === 0
        ? 'Next: Oakwood Rod (+25% Rare & Treasure) — 15+ lb catch & 5 catches at Saltport Derby'
        : rod.tier === 1
          ? 'Next: Silverfin Rod (+55% Rare & Treasure) — 28+ lb catch & 15 catches at Saltport Derby'
          : rod.tier === 2
            ? 'Next: Stormcast Rod (+95% Rare & Treasure) — 42+ lb catch & 30 catches at Saltport Derby'
            : rod.tier === 3
              ? 'Next: Champion Emblem (+115% Rare & Treasure) — 65+ lb, 55 catches & 2 Legends at Saltport Derby'
              : '★ Maximum Angler Rank Reached — Saltport Harbor Grand Champion!';
    const toolsBanner = document.createElement('div');
    toolsBanner.className = 'inv-tools-banner';
    toolsBanner.style.cssText = [
      'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;',
      'padding:9px 12px;margin-bottom:8px;border-radius:10px;',
      'background:linear-gradient(135deg,rgba(248,236,204,0.95),rgba(232,212,170,0.92));',
      'border:2px solid #7a5228;box-shadow:inset 0 1px 0 rgba(255,252,240,0.75);',
    ].join('');
    toolsBanner.innerHTML = `
      <div style="display:flex;align-items:center;gap:9px;flex-wrap:wrap;">
        <span style="font-size:11px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#fff7e2;background:#5c3b1e;padding:3px 8px;border-radius:6px;">
          Party Tools
        </span>
        <span style="font-family:MedievalSharp,Georgia,serif;font-size:15px;font-weight:bold;color:#2c1a0e;">
          🎣 ${rod.name}
        </span>
        <span style="font-size:12.5px;font-weight:700;color:#1b5c4a;background:rgba(45,122,95,0.14);border:1px solid rgba(45,122,95,0.35);padding:2px 8px;border-radius:999px;">
          ${rod.shortBonus}
        </span>
      </div>
      <div style="font-size:11.5px;color:#5a3e24;font-style:italic;">
        ${nextTierHint}
      </div>
    `;
    this.statusPageContent.appendChild(toolsBanner);

    // Category filter bar
    const filterBar = document.createElement('div');
    filterBar.className = 'inv-filter-bar';
    const filters: Array<{ id: 'consumables' | 'wearable' | 'collectables'; label: string }> = [
      { id: 'consumables', label: `Consumables (${totalConsumables})` },
      { id: 'wearable', label: `Wearable Items (${ownedWearables.length})` },
      { id: 'collectables', label: `Collectables (${totalCollectables})` },
    ];
    for (const f of filters) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `inv-filter-btn${this.inventoryFilter === f.id ? ' active' : ''}`;
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        this.inventoryFilter = f.id;
        this.inventoryStatusNote = '';
        this.renderPartyMenu();
      });
      filterBar.appendChild(btn);
    }
    this.statusPageContent.appendChild(filterBar);

    if (this.inventoryStatusNote) {
      const banner = document.createElement('div');
      banner.className = 'inv-banner';
      banner.textContent = this.inventoryStatusNote;
      this.statusPageContent.appendChild(banner);
    }

    const memberName = (m: PartyMemberId) =>
      gameStore.isLlewPartyActive()
        ? m === 'brent'
          ? 'Pemberton'
          : m === 'path'
            ? 'Orion'
            : 'Hawke'
        : m === 'brent'
          ? 'Brent'
          : m === 'path'
            ? 'Path'
            : gameStore.isNickActiveInParty()
              ? 'Nick'
              : 'Sullivan';
    const getMemberStats = (m: PartyMemberId) => (m === 'brent' ? s : m === 'path' ? c : sul);

    if (this.inventoryFilter === 'consumables') {
      const potencyPct = gameStore.getAlchemyMasteryPerks().draughtPotencyPct;
      const mult = 1 + potencyPct / 100;
      const hpAmt = Math.round(45 * mult);
      const mpAmt = Math.round(18 * mult);
      const spAmt = Math.round(22 * mult);

      const grid = document.createElement('div');
      grid.className = 'inv-grid';

      // 1. Traveler's Cordial
      const cordialCard = document.createElement('div');
      cordialCard.className = 'inv-card';
      cordialCard.innerHTML = `
        <div class="inv-card-top">
          <span class="inv-card-name">Traveler's Cordial</span>
          <span class="inv-qty-badge">x${s.potions}</span>
        </div>
        <div class="inv-card-desc">Warm herbal restorative that recovers +${hpAmt} HP, +${mpAmt} WP &amp; +${spAmt} SP${potencyPct > 0 ? ` (includes +${potencyPct}% Alchemy Mastery)` : ''}.</div>
      `;
      const cordialActions = document.createElement('div');
      cordialActions.className = 'inv-actions';
      for (const m of unlocked) {
        const ms = getMemberStats(m);
        const needs = ms.hp > 0 && (ms.hp < ms.maxHp || ms.mp < ms.maxMp || ms.sp < ms.maxSp);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'inv-use-btn';
        btn.disabled = s.potions <= 0 || !needs;
        btn.textContent =
          ms.hp <= 0
            ? `${memberName(m)} (Fallen)`
            : needs
              ? `Use on ${memberName(m)} (${ms.hp}/${ms.maxHp} HP)`
              : `${memberName(m)} (Full)`;
        btn.addEventListener('click', () => {
          const res = gameStore.useCordialOutOfBattle(m);
          audioManager.playSfx(res.ok ? 'heal' : 'click');
          this.inventoryStatusNote = res.message;
          this.renderPartyMenu();
        });
        cordialActions.appendChild(btn);
      }
      cordialCard.appendChild(cordialActions);
      grid.appendChild(cordialCard);

      // 2. Revival Tonic
      const tonicQty = s.revivalTonics ?? 0;
      const tonicCard = document.createElement('div');
      tonicCard.className = 'inv-card';
      tonicCard.innerHTML = `
        <div class="inv-card-top">
          <span class="inv-card-name">Revival Tonic</span>
          <span class="inv-qty-badge">x${tonicQty}</span>
        </div>
        <div class="inv-card-desc">Restores a fallen (0 HP) ally to 50%+ Max HP and +12 WP outside or during battle.</div>
      `;
      const tonicActions = document.createElement('div');
      tonicActions.className = 'inv-actions';
      const fallenMembers = unlocked.filter((m) => getMemberStats(m).hp <= 0);
      if (fallenMembers.length === 0) {
        const okNote = document.createElement('span');
        okNote.className = 'inv-card-desc';
        okNote.style.fontStyle = 'italic';
        okNote.textContent = 'All party members are currently standing.';
        tonicActions.appendChild(okNote);
      } else {
        for (const m of fallenMembers) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inv-use-btn';
          btn.disabled = tonicQty <= 0;
          btn.textContent = `Revive ${memberName(m)}`;
          btn.addEventListener('click', () => {
            const res = gameStore.useRevivalTonicOutOfBattle(m);
            audioManager.playSfx(res.ok ? 'victory' : 'click');
            this.inventoryStatusNote = res.message;
            this.renderPartyMenu();
          });
          tonicActions.appendChild(btn);
        }
      }
      tonicCard.appendChild(tonicActions);
      grid.appendChild(tonicCard);

      // 2b. Upgraded Restorative Potions / Elixirs / Tonics (from Alchemy & Dungeon Chests)
      for (const rDef of RESTORATIVE_POTIONS) {
        const qty = gameStore.restorativePotions[rDef.id] ?? 0;
        if (qty <= 0) continue;
        const rCard = document.createElement('div');
        rCard.className = 'inv-card';
        rCard.innerHTML = `
          <div class="inv-card-top">
            <span class="inv-card-name">${rDef.icon} ${rDef.name}</span>
            <span class="inv-qty-badge">x${qty}</span>
          </div>
          <div class="inv-card-desc">${rDef.description}</div>
        `;
        const rActions = document.createElement('div');
        rActions.className = 'inv-actions';
        if (rDef.targetMode === 'all_living') {
          const anyNeeds = unlocked.some((m) => {
            const ms = getMemberStats(m);
            return ms.hp > 0 && (ms.hp < ms.maxHp || ms.mp < ms.maxMp || ms.sp < ms.maxSp);
          });
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inv-use-btn';
          btn.disabled = !anyNeeds;
          btn.textContent = anyNeeds ? 'Use on Whole Party' : 'Party Full';
          btn.addEventListener('click', () => {
            const res = gameStore.useRestorativePotionOutOfBattle(rDef.id);
            audioManager.playSfx(res.ok ? 'heal' : 'click');
            this.inventoryStatusNote = res.message;
            this.renderPartyMenu();
          });
          rActions.appendChild(btn);
        } else if (rDef.targetMode === 'fallen_ally') {
          if (fallenMembers.length === 0) {
            const okNote = document.createElement('span');
            okNote.className = 'inv-card-desc';
            okNote.style.fontStyle = 'italic';
            okNote.textContent = 'All party members are currently standing.';
            rActions.appendChild(okNote);
          } else {
            for (const m of fallenMembers) {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'inv-use-btn';
              btn.textContent = `Revive ${memberName(m)}`;
              btn.addEventListener('click', () => {
                const res = gameStore.useRestorativePotionOutOfBattle(rDef.id, m);
                audioManager.playSfx(res.ok ? 'victory' : 'click');
                this.inventoryStatusNote = res.message;
                this.renderPartyMenu();
              });
              rActions.appendChild(btn);
            }
          }
        } else {
          for (const m of unlocked) {
            const ms = getMemberStats(m);
            const needs = ms.hp > 0 && (ms.hp < ms.maxHp || ms.mp < ms.maxMp || ms.sp < ms.maxSp);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inv-use-btn';
            btn.disabled = !needs;
            btn.textContent =
              ms.hp <= 0
                ? `${memberName(m)} (Fallen)`
                : needs
                  ? `Use on ${memberName(m)} (${ms.hp}/${ms.maxHp} HP)`
                  : `${memberName(m)} (Full)`;
            btn.addEventListener('click', () => {
              const res = gameStore.useRestorativePotionOutOfBattle(rDef.id, m);
              audioManager.playSfx(res.ok ? 'heal' : 'click');
              this.inventoryStatusNote = res.message;
              this.renderPartyMenu();
            });
            rActions.appendChild(btn);
          }
        }
        rCard.appendChild(rActions);
        grid.appendChild(rCard);
      }

      // 3. Honeyed Oat Treats
      const treatsCard = document.createElement('div');
      treatsCard.className = 'inv-card';
      treatsCard.innerHTML = `
        <div class="inv-card-top">
          <span class="inv-card-name">Honeyed Oat Treats</span>
          <span class="inv-qty-badge">x${gameStore.honeyedOatTreats ?? 0}</span>
        </div>
        <div class="inv-card-desc">Sweet oat-and-clover biscuits loved by horses. Feed to bonded mounts to deepen horse bond &amp; speed.</div>
      `;
      grid.appendChild(treatsCard);

      // 4. Silver Ribbons
      const ribbonCard = document.createElement('div');
      ribbonCard.className = 'inv-card';
      ribbonCard.innerHTML = `
        <div class="inv-card-top">
          <span class="inv-card-name">Woven Silver Ribbons</span>
          <span class="inv-qty-badge">x${gameStore.silverRibbons ?? 0}</span>
        </div>
        <div class="inv-card-desc">Offer at the Statue of Wyndham in Briarhollow Square for a 4-battle blessing (+18% ATK, +15% DEF, +12% Crit).</div>
      `;
      grid.appendChild(ribbonCard);

      this.statusPageContent.appendChild(grid);

      // Active temporary buffs
      const activeBuffs: string[] = [];
      if (gameStore.activeMealBuff) {
        activeBuffs.push(`Campfire Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft} battles left)`);
      }
      if (gameStore.activeAlchemyBuff) {
        activeBuffs.push(`Alchemy Elixir: ${gameStore.activeAlchemyBuff.name} (${gameStore.activeAlchemyBuff.battlesLeft} battles left)`);
      }
      if (gameStore.activeTarotPerk) {
        activeBuffs.push(`Fatespun Blessing: ${gameStore.activeTarotPerk.name} (${gameStore.activeTarotPerk.battlesLeft} battles left)`);
      }
      if (activeBuffs.length > 0) {
        const buffTitle = document.createElement('div');
        buffTitle.className = 'inv-section-title';
        buffTitle.textContent = 'Active Party Blessings & Elixirs';
        this.statusPageContent.appendChild(buffTitle);
        const buffCard = document.createElement('div');
        buffCard.className = 'inv-card';
        buffCard.innerHTML = activeBuffs.map((b) => `<div class="inv-card-desc">✦ ${b}</div>`).join('');
        this.statusPageContent.appendChild(buffCard);
      }
    } else if (this.inventoryFilter === 'wearable') {
      const slotOrder: Record<string, number> = { weapon: 0, armor: 1, trinket: 2, clockwork_trinket: 3 };
      const sorted = [...ownedWearables].sort((a, b) => {
        const slotDiff = (slotOrder[a.slot] ?? 9) - (slotOrder[b.slot] ?? 9);
        if (slotDiff !== 0) return slotDiff;
        const legDiff = (b.isLegendary ? 1 : 0) - (a.isLegendary ? 1 : 0);
        return legDiff;
      });
      const isMergedInv = gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive();
      const orionGear = isMergedInv ? gameStore.getMergedBrotherGear('orion') : null;
      const hawkeGear = isMergedInv ? gameStore.getMergedBrotherGear('hawke') : null;
      const grid = document.createElement('div');
      grid.className = 'inv-grid';

      for (const item of sorted) {
        const holder = gameStore.isItemEquipped(item.id);
        const heldByOrion = Boolean(
          orionGear &&
            (orionGear.weapon === item.id || orionGear.trinket === item.id || orionGear.clockworkTrinket === item.id)
        );
        const heldByHawke = Boolean(
          hawkeGear &&
            (hawkeGear.weapon === item.id || hawkeGear.trinket === item.id || hawkeGear.clockworkTrinket === item.id)
        );
        const holderDisplay = holder
          ? memberName(holder)
          : heldByOrion
            ? 'Orion'
            : heldByHawke
              ? 'Hawke'
              : null;
        const imbue = item.slot === 'weapon' ? gameStore.getWeaponImbue(item.id) : null;
        const card = document.createElement('div');
        card.className = `inv-card${item.isLegendary ? ' is-legendary' : ''}`;

        const top = document.createElement('div');
        top.className = 'inv-card-top';
        const nameEl = document.createElement('span');
        nameEl.className = 'inv-card-name';
        nameEl.textContent = item.isLegendary ? `★ ${item.name}` : item.name;
        const badge = document.createElement('span');
        badge.className = 'inv-qty-badge';
        const slotLabel = item.slot === 'clockwork_trinket' ? 'CLOCKWORK' : item.slot.toUpperCase();
        badge.textContent = holderDisplay ? `${slotLabel} • ${holderDisplay}` : slotLabel;
        top.appendChild(nameEl);
        top.appendChild(badge);
        card.appendChild(top);

        const fmtInvSigned = (n: number, suffix: string): string => (n > 0 ? `+${n} ${suffix}` : `${n} ${suffix}`);
        const invStatParts: string[] = [];
        if (item.atkBonus) invStatParts.push(fmtInvSigned(item.atkBonus, 'ATK'));
        if (item.defBonus) invStatParts.push(fmtInvSigned(item.defBonus, 'DEF'));
        if (item.speedBonus) invStatParts.push(fmtInvSigned(item.speedBonus, 'SPD'));
        if (item.maxHpBonus) invStatParts.push(fmtInvSigned(item.maxHpBonus, 'Max HP'));
        if (item.maxMpBonus) invStatParts.push(fmtInvSigned(item.maxMpBonus, 'Max WP'));
        if (item.healPowerBonus) invStatParts.push(fmtInvSigned(item.healPowerBonus, 'Heal'));
        if (item.resonanceBonus) invStatParts.push(fmtInvSigned(item.resonanceBonus, 'Resonance'));
        if (item.resolveGainPct) invStatParts.push(`+${item.resolveGainPct}% Resolve`);
        if (item.mpCostPenalty) invStatParts.push(`+${item.mpCostPenalty} WP Cost`);
        if (invStatParts.length > 0) {
          const statLine = document.createElement('div');
          statLine.style.cssText = 'font-size:11.5px;font-weight:700;color:#6c3c16;margin:2px 0 3px;';
          statLine.textContent = invStatParts.join(' • ');
          card.appendChild(statLine);
        }

        if (imbue) {
          const imbTag = document.createElement('div');
          imbTag.style.cssText = `font-size:11px;font-weight:700;color:${imbue.badgeColor};`;
          imbTag.textContent = `✦ Imbued: ${imbue.name} (${imbue.effectSummary})`;
          card.appendChild(imbTag);
        }

        const desc = document.createElement('div');
        desc.className = 'inv-card-desc';
        desc.textContent = item.description;
        card.appendChild(desc);

        const actions = document.createElement('div');
        actions.className = 'inv-actions';
        const eligibleActive = unlocked.filter((m) => gameStore.canActivePartySlotEquipItem(m, item));
        for (const m of eligibleActive) {
          const alreadyOnM = holder === m;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inv-use-btn';
          btn.disabled = alreadyOnM;
          btn.textContent = alreadyOnM ? `Equipped (${memberName(m)})` : `Equip ${memberName(m)}`;
          btn.addEventListener('click', () => {
            audioManager.playSfx('click');
            gameStore.equipItem(m, item.id);
            this.inventoryStatusNote = `Equipped ${item.name} on ${memberName(m)}.`;
            this.renderPartyMenu();
          });
          actions.appendChild(btn);
        }
        if (isMergedInv) {
          for (const bro of ['orion', 'hawke'] as const) {
            if (!gameStore.canMergedBrotherEquipItem(bro, item)) continue;
            const broName = bro === 'orion' ? 'Orion' : 'Hawke';
            const alreadyOnBro = bro === 'orion' ? heldByOrion : heldByHawke;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'inv-use-btn';
            btn.disabled = alreadyOnBro;
            btn.textContent = alreadyOnBro ? `Equipped (${broName})` : `Equip ${broName}`;
            btn.addEventListener('click', () => {
              audioManager.playSfx('click');
              gameStore.equipMergedBrotherItem(bro, item.id);
              this.inventoryStatusNote = `Equipped ${item.name} on ${broName}.`;
              this.renderPartyMenu();
            });
            actions.appendChild(btn);
          }
        }
        card.appendChild(actions);
        grid.appendChild(card);
      }
      this.statusPageContent.appendChild(grid);
    } else {
      // Collectables: Alchemy Reagents, Foraged Ingredients, Spellbooks, Relics, Lost Books, Rare Fish
      const makeSection = (title: string, entries: Array<{ name: string; qty?: string; desc: string }>) => {
        const heading = document.createElement('div');
        heading.className = 'inv-section-title';
        heading.textContent = title;
        this.statusPageContent.appendChild(heading);

        const grid = document.createElement('div');
        grid.className = 'inv-grid';
        if (entries.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'inv-card';
          empty.innerHTML = '<div class="inv-card-desc" style="font-style:italic;">None collected yet.</div>';
          grid.appendChild(empty);
        } else {
          for (const entry of entries) {
            const card = document.createElement('div');
            card.className = 'inv-card';
            card.innerHTML = `
              <div class="inv-card-top">
                <span class="inv-card-name">${entry.name}</span>
                ${entry.qty ? `<span class="inv-qty-badge">${entry.qty}</span>` : ''}
              </div>
              <div class="inv-card-desc">${entry.desc}</div>
            `;
            grid.appendChild(card);
          }
        }
        this.statusPageContent.appendChild(grid);
      };

      const reagentEntries = MONSTER_INGREDIENTS.filter((d) => (gameStore.monsterIngredients[d.id] ?? 0) > 0).map(
        (d) => ({
          name: d.name,
          qty: `x${gameStore.monsterIngredients[d.id] ?? 0}`,
          desc: d.sourceHint,
        })
      );
      makeSection('Alchemy Reagents & Monster Materials', reagentEntries);

      const salvageEntries = SALVAGE_MATERIALS.map((d) => ({
        name: d.name,
        qty: `x${gameStore.salvage[d.id] ?? 0}`,
        desc: d.description,
      }));
      makeSection("Salvage & Scrap (Finch's Tinkerer's Workbench)", salvageEntries);

      const gadgetEntries = BATTLE_GADGETS.filter((g) => (gameStore.battleGadgets[g.id] ?? 0) > 0).map((g) => ({
        name: g.name,
        qty: `x${gameStore.battleGadgets[g.id] ?? 0}`,
        desc: g.effectSummary,
      }));
      if (gadgetEntries.length > 0) {
        makeSection('Clockwork Battle Gadgets (Single-Use)', gadgetEntries);
      }

      const ing = gameStore.ingredients;
      const forageEntries = [
        { name: 'Moonleaf Herb', qty: `x${ing.moonleaf ?? 0}`, desc: 'Fragrant silver-edged leaf used for campfire cooking and herbal brews.' },
        { name: 'Lantern Mushroom', qty: `x${ing.mushroom ?? 0}`, desc: 'Warm glowing woodland cap gathered across shaded glades and crypts.' },
        { name: 'Wild Briarberry', qty: `x${ing.briarberry ?? 0}`, desc: 'Tart autumn berries prized in hearty road stews.' },
        { name: 'River Fish', qty: `x${ing.fish ?? 0}`, desc: 'Fresh-caught silver trout ready for campfire roasting.' },
      ].filter((e) => e.qty !== 'x0');
      makeSection('Foraged Campfire Ingredients', forageEntries);

      const spellbookEntries = MINI_CRYPT_SPELLBOOKS.filter((sb) => gameStore.recoveredSpellbooks.has(sb.id)).map(
        (sb) => ({
          name: sb.title,
          qty: 'Learned',
          desc: sb.blessingSummary,
        })
      );
      makeSection('Recovered Spellbooks & Tomes', spellbookEntries);

      const relicEntries = OVERWORLD_RELICS.filter((r) => gameStore.collectedRelics.has(r.id)).map((r) => ({
        name: r.name,
        qty: 'Relic',
        desc: r.summary,
      }));
      makeSection(`Relics & Keepsakes (${relicEntries.length}/${OVERWORLD_RELICS.length})`, relicEntries);

      const bookEntries = LOST_BOOKS.filter(
        (b) => gameStore.foundBooks.has(b.id) || gameStore.returnedBooks.has(b.id)
      ).map((b) => ({
        name: b.title,
        qty: gameStore.returnedBooks.has(b.id) ? 'Returned' : 'In Pack',
        desc: `${b.region} — ${b.locationHint}`,
      }));
      if (bookEntries.length > 0) {
        makeSection('Lost Library Volumes', bookEntries);
      }
    }
  }

  private renderPartyMenu(): void {
    const unlocked = this.getUnlockedPartyMembers();
    if (!unlocked.includes(this.selectedPartyMember)) {
      this.selectedPartyMember = unlocked[0] ?? 'brent';
    }

    const s = gameStore.stats;
    const c = gameStore.companion;
    const sul = gameStore.sullivan;

    const getMemberLevel = (id: PartyMemberId | 'orion' | 'hawke'): number =>
      id === 'brent'
        ? s.level
        : id === 'path'
          ? c.level
          : id === 'orion'
            ? gameStore.getMergedOrionStats().level
            : id === 'hawke'
              ? gameStore.getMergedHawkeStats().level
              : sul.level;

    // Helper to create portrait <img> via DOM API so preview runtime's HTMLImageElement.src rewriter always applies
    const createPortraitImg = (src: string, alt: string): HTMLImageElement => {
      const img = document.createElement('img');
      img.src = src;
      img.alt = alt;
      return img;
    };

    // 1. Character selector tabs + dedicated Inventory tab
    this.menuCharTabs.innerHTML = '';
    for (const id of unlocked) {
      const profile = this.getResolvedProfile(id);
      const isNickTab = id === 'sullivan' && gameStore.isNickActiveInParty();
      const memberLevel = getMemberLevel(id);
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = `menu-char-tab tab-${profile.themeClass}${this.partyMenuTab === 'character' && id === this.selectedPartyMember ? ' active' : ''}`;

      const portraitFrame = document.createElement('div');
      portraitFrame.className = `portrait-frame ${profile.themeClass}-frame menu-tab-portrait`;
      portraitFrame.appendChild(createPortraitImg(profile.portraitSrc, profile.name));

      const textWrap = document.createElement('div');
      textWrap.className = 'menu-tab-text';
      const nameSpan = document.createElement('span');
      nameSpan.className = 'menu-tab-name';
      nameSpan.textContent = profile.name;
      const roleSpan = document.createElement('span');
      roleSpan.className = 'menu-tab-role';
      roleSpan.textContent = `${isNickTab ? 'Lv. ???' : `Lv. ${memberLevel}`} • ${profile.role}`;
      textWrap.appendChild(nameSpan);
      textWrap.appendChild(roleSpan);

      tab.appendChild(portraitFrame);
      tab.appendChild(textWrap);

      tab.addEventListener('click', () => {
        if (this.partyMenuTab !== 'character' || this.selectedPartyMember !== id) {
          audioManager.playSfx('click');
          this.partyMenuTab = 'character';
          this.selectedPartyMember = id;
          this.renderPartyMenu();
        }
      });
      this.menuCharTabs.appendChild(tab);
    }

    // Dedicated Party Inventory tab
    const invTab = document.createElement('button');
    invTab.type = 'button';
    invTab.className = `menu-char-tab tab-inventory${this.partyMenuTab === 'inventory' ? ' active' : ''}`;
    invTab.innerHTML = `
      <div class="menu-tab-text">
        <span class="menu-tab-name">✦ Inventory</span>
        <span class="menu-tab-role">Cordials: ${s.potions} • Gear &amp; Pack</span>
      </div>
    `;
    invTab.addEventListener('click', () => {
      if (this.partyMenuTab !== 'inventory') {
        audioManager.playSfx('click');
        this.partyMenuTab = 'inventory';
        this.inventoryStatusNote = '';
        this.renderPartyMenu();
      }
    });
    this.menuCharTabs.appendChild(invTab);

    if (this.partyMenuTab === 'inventory') {
      this.renderPartyInventory();
      const ing = gameStore.ingredients;
      const mealTag = gameStore.activeMealBuff
        ? ` • Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft}b)`
        : '';
      const tarotTag = gameStore.activeTarotPerk
        ? ` • Fatespun: ${gameStore.activeTarotPerk.name} (${gameStore.activeTarotPerk.battlesLeft}b)`
        : '';
      this.menuPartyFooter.innerHTML = `
        <span>Coin: ${s.coin} • Dusk Marks: ${s.monsterCoins ?? 0} • Cordials: ${s.potions}${mealTag}${tarotTag}</span>
        <span>Forage: ${ing.moonleaf} Herbs, ${ing.mushroom} Shrooms, ${ing.briarberry} Berries • Relics: ${gameStore.collectedRelics.size}/${OVERWORLD_RELICS.length}</span>
        <span>C / Esc Close</span>
      `;
      return;
    }

    this.statusPageContent.classList.remove('inventory-page-wrap');
    this.statusPageContent.classList.add('status-page-grid');

    // Full character sheet for Orion & Hawke during M Story matching Brent & Path's exact Party Screen UI
    if (this.selectedPartyMember === 'orion' || this.selectedPartyMember === 'hawke') {
      const broId: 'orion' | 'hawke' = this.selectedPartyMember;
      const isOrion = broId === 'orion';
      const profile = this.getResolvedProfile(broId);
      const broStats = isOrion ? gameStore.getMergedOrionStats() : gameStore.getMergedHawkeStats();
      const broMount = isOrion ? gameStore.getMergedOrionMount() : gameStore.getMergedHawkeMount();
      const broBond = getMountBondInfo(broMount, isOrion ? 'path' : 'sullivan');
      const broGear = gameStore.getMergedBrotherGear(broId);
      const equippedWeapon = gameStore.getEquipmentDef(broGear.weapon);
      const equippedTrinket = gameStore.getEquipmentDef(broGear.trinket);
      const equippedClockwork = gameStore.getEquipmentDef(broGear.clockworkTrinket ?? null);

      const hpPct = Math.max(0, Math.min(100, (broStats.hp / Math.max(1, broStats.maxHp)) * 100));
      const mpPct = Math.max(0, Math.min(100, (broStats.mp / Math.max(1, broStats.maxMp)) * 100));
      const spPct = Math.max(0, Math.min(100, ((broStats.sp ?? 0) / Math.max(1, broStats.maxSp ?? 1)) * 100));
      const nextXp = broStats.nextXp ?? GameStateStore.xpForNextLevel(broStats.level);
      const xpVal = broStats.level >= 20 ? nextXp : Math.min(nextXp, broStats.xp ?? 0);
      const isMaxLevel = broStats.level >= 20;
      const xpPct = isMaxLevel ? 100 : Math.max(0, Math.min(100, (xpVal / Math.max(1, nextXp)) * 100));

      const totalSpeed = gameStore.getMergedBrotherTotalSpeed(broId);
      const equipSpeedBonus = gameStore.getMergedBrotherSpeedBonus(broId);
      const speedDisplayVal =
        equipSpeedBonus > 0
          ? `${totalSpeed} (+${equipSpeedBonus})`
          : equipSpeedBonus < 0
            ? `${totalSpeed} (${equipSpeedBonus})`
            : `${totalSpeed}`;

      const fmtSigned = (n: number, suffix: string): string => (n > 0 ? `+${n} ${suffix}` : `${n} ${suffix}`);
      const formatGearBonuses = (item: EquipmentItemDefinition): string => {
        const eff = gameStore.getEffectiveEquipmentStats(item, broStats.level);
        const parts: string[] = [];
        if (eff.atkBonus) parts.push(fmtSigned(eff.atkBonus, 'ATK'));
        if (eff.defBonus) parts.push(fmtSigned(eff.defBonus, 'DEF'));
        if (eff.speedBonus) parts.push(fmtSigned(eff.speedBonus, 'SPD'));
        if (eff.maxHpBonus) parts.push(fmtSigned(eff.maxHpBonus, 'Max HP'));
        if (eff.maxMpBonus) parts.push(fmtSigned(eff.maxMpBonus, 'Max WP'));
        if (eff.healPowerBonus) parts.push(fmtSigned(eff.healPowerBonus, 'Heal'));
        if (eff.resonanceBonus) parts.push(fmtSigned(eff.resonanceBonus, 'Resonance'));
        if (eff.resolveGainPct) parts.push(`+${eff.resolveGainPct}% Resolve`);
        if (item.mpCostPenalty) parts.push(`+${item.mpCostPenalty} WP Cost`);
        if (item.clockworkEffectLabel) parts.push(`⚙ ${item.clockworkEffectLabel}`);
        if (item.legendaryEffectLabel) parts.push(`★ ${item.legendaryEffectLabel}`);
        if (item.scalesWithLevel) parts.push('↑ Scales w/ Lv');
        return parts.length > 0 ? parts.join(' • ') : 'Standard Issue';
      };

      const equippedWeaponImbue = equippedWeapon ? gameStore.getWeaponImbue(equippedWeapon.id) : null;
      const weaponImbueHtml = equippedWeaponImbue
        ? `
          <div class="status-equip-imbue" style="margin-top:6px;padding:4px 8px;border-radius:6px;background:rgba(28,18,12,0.12);border-left:3px solid ${equippedWeaponImbue.badgeColor};display:flex;flex-direction:column;gap:2px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="display:inline-block;padding:1px 7px;border-radius:999px;background:${equippedWeaponImbue.badgeColor};color:#fff7e8;font-size:10px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">✦ ${equippedWeaponImbue.elementLabel} Imbue</span>
              <strong style="font-size:12px;color:#3b2312;">${equippedWeaponImbue.name}</strong>
            </div>
            <span style="font-size:11px;color:#5a3920;">${equippedWeaponImbue.effectSummary}</span>
          </div>`
        : '';

      const weaponCardHtml = equippedWeapon
        ? `
          <div class="status-equip-slot${equippedWeapon.isLegendary ? ' is-legendary' : ''}">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Weapon${equippedWeapon.isLegendary ? ' <span class="status-legendary-tag">★ Legendary</span>' : ''}</span>
              <span class="ql-badge done">Equipped</span>
            </div>
            <div class="status-equip-name">${equippedWeapon.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedWeapon)}</div>
            ${weaponImbueHtml}
            <div class="status-equip-desc">${equippedWeapon.description}</div>
          </div>`
        : `
          <div class="status-equip-slot empty">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Weapon</span>
            </div>
            <div class="status-equip-name">None Equipped</div>
            <div class="status-equip-desc">Select a weapon from the satchel below.</div>
          </div>`;

      const trinketCardHtml = equippedTrinket
        ? `
          <div class="status-equip-slot${equippedTrinket.isLegendary ? ' is-legendary' : ''}">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Trinket${equippedTrinket.isLegendary ? ' <span class="status-legendary-tag">★ Legendary</span>' : ''}${equippedTrinket.isCursed ? ' <span class="status-cursed-tag">Cursed</span>' : ''}</span>
              <button type="button" id="btn-unequip-trinket" class="status-gear-btn" style="padding:2px 8px;font-size:11px;">Unequip</button>
            </div>
            <div class="status-equip-name">${equippedTrinket.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedTrinket)}</div>
            <div class="status-equip-desc">${equippedTrinket.description}</div>
          </div>`
        : `
          <div class="status-equip-slot empty">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Trinket</span>
            </div>
            <div class="status-equip-name">Empty Slot</div>
            <div class="status-equip-desc">Equip a charm, ring, or relic from the satchel below.</div>
          </div>`;

      const clockworkCardHtml = equippedClockwork
        ? `
          <div class="status-equip-slot" style="border-color:rgba(186,134,54,0.65);">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">⚙ Clockwork Trinket</span>
              <button type="button" id="btn-unequip-clockwork-trinket" class="status-gear-btn" style="padding:2px 8px;font-size:11px;">Unequip</button>
            </div>
            <div class="status-equip-name">${equippedClockwork.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedClockwork)}</div>
            <div class="status-equip-desc">${equippedClockwork.description}</div>
          </div>`
        : `
          <div class="status-equip-slot empty" style="border-color:rgba(186,134,54,0.45);">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">⚙ Clockwork Trinket</span>
            </div>
            <div class="status-equip-name">Empty Slot</div>
            <div class="status-equip-desc">Craft exclusive Clockwork Trinkets at Finch's Tinkerer's Workbench in her bedroom at the Branwen Home.</div>
          </div>`;

      const broVisuals = getHorseCoatVisuals(broMount.coat);
      const stabledCount = gameStore.getStabledCount();
      const stableFootnote =
        stabledCount > 0
          ? ` • Stable: ${stabledCount}/${STABLE_STALL_COUNT} boarded`
          : ' • SE Briarhollow Stable: 6 stalls';

      const mountCardHtml = `
          <div class="status-mount-card" style="margin-top:2px;padding:7px 9px;border-radius:9px;border:1.5px solid rgba(110,74,38,0.42);background:linear-gradient(180deg, rgba(249,241,222,0.94), rgba(236,222,193,0.94));box-shadow:inset 0 1px 0 rgba(255,255,255,0.55);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
              <span style="font-family:'MedievalSharp',Georgia,serif;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6e3f1d;font-weight:700;">Bonded Mount</span>
              <span class="ql-badge ${gameStore.mounted ? 'done' : ''}" style="font-size:10px;padding:1px 6px;">${gameStore.mounted ? 'Riding' : 'Tamed'}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div id="status-mount-portrait" class="portrait-frame ${profile.themeClass}-frame" style="width:48px;height:48px;flex:0 0 48px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%, #fbf4e2, #dfd0b0);overflow:hidden;"></div>
              <div style="min-width:0;flex:1;">
                <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#2e1c10;line-height:1.12;">${broMount.name}</div>
                <div style="font-size:11px;color:#6b4628;font-weight:600;margin-top:1px;">${broMount.coatLabel}</div>
                <div style="font-size:11px;color:#4a2f1a;margin-top:1px;"><strong>Trait:</strong> ${broMount.personality}</div>
              </div>
            </div>
            <div class="mount-bond-box">
              <div class="mount-bond-head">
                <span class="mount-bond-tier">Bond Lv. ${broBond.level} • ${broBond.tierName}</span>
                <span class="mount-bond-speed">${broBond.speedBonusPct > 0 ? `+${broBond.speedBonusPct}% Speed` : 'Base Speed'}</span>
              </div>
              <div class="mount-bond-track"><div class="mount-bond-fill" style="width:${broBond.progressPct}%"></div></div>
              <div class="mount-bond-meta">
                <span>Familiarity w/ ${isOrion ? 'Orion' : 'Hawke'}</span>
                <span>${broBond.nextThreshold !== null ? `${broBond.points} / ${broBond.nextThreshold}` : 'MAX BOND'}</span>
              </div>
            </div>
            <div style="font-size:10.5px;line-height:1.28;color:#3f2a19;margin-top:4px;">${broMount.bio}</div>
            <div style="font-size:10px;color:#6f4f32;margin-top:4px;border-top:1px dashed rgba(110,74,38,0.28);padding-top:3px;"><strong>H</strong>: Whistle • <strong>Space Bar</strong>: Mount / Dismount${stableFootnote}</div>
          </div>`;

      type BroKnownSkill = { name: string; cost: string; desc: string; accent?: string };
      const broKnownSkills: BroKnownSkill[] = isOrion
        ? (() => {
            const orionMelee = gameStore.getLlewSkillSpec('llew_orion_melee');
            const orionSurge = gameStore.getLlewSkillSpec('llew_orion_second_wind');
            return [
              {
                name: 'War Axe Chop',
                cost: '0 SP',
                desc: 'Heavy iron war-axe chop dealing physical damage and building +6 SP.',
              },
              {
                name: orionMelee.shortTitle,
                cost: `${orionMelee.costAmount} SP`,
                desc: orionMelee.description,
              },
              {
                name: orionSurge.shortTitle,
                cost: `${orionSurge.costAmount} WP`,
                desc: orionSurge.description,
              },
              {
                name: '★ Brace the Line',
                cost: '6 WP',
                desc: 'Contribute War-Axe Anchor to a 2-brother chain with Hawke.',
              },
              {
                name: '★ Shatter Together',
                cost: 'Partner Ready',
                desc: 'Unleash Cragbreaker Tandem — a synchronized 2-brother finisher with Hawke.',
                accent: '#8c5a2b',
              },
            ];
          })()
        : (() => {
            const hawkeMelee = gameStore.getLlewSkillSpec('llew_hawke_melee');
            const hawkeGrit = gameStore.getLlewSkillSpec('llew_hawke_grit');
            return [
              {
                name: 'Greatsword Sweep',
                cost: '0 SP',
                desc: 'Wide, balanced two-handed greatsword arc dealing physical damage and building +6 SP.',
              },
              {
                name: hawkeMelee.shortTitle,
                cost: `${hawkeMelee.costAmount} SP`,
                desc: hawkeMelee.description,
              },
              {
                name: hawkeGrit.shortTitle,
                cost: `${hawkeGrit.costAmount} WP`,
                desc: hawkeGrit.description,
              },
              {
                name: '★ Slip the Flank',
                cost: '6 WP',
                desc: 'Contribute Greatsword Vanguard to a 2-brother chain with Orion.',
              },
              {
                name: '★ Spring the Trap',
                cost: 'Partner Ready',
                desc: 'Unleash Ironclad Twin-Cleaver — a synchronized 2-brother finisher with Orion.',
                accent: '#48488c',
              },
            ];
          })();

      const autoEquipFeedbackKey = (isOrion ? 'path' : 'sullivan') as PartyMemberId;
      const roleBadgeClass = isOrion ? 'companion-role' : 'sullivan-role';

      this.statusPageContent.innerHTML = `
      <div class="status-identity-card">
        <div class="status-portrait-row">
          <div id="status-portrait-mount" class="portrait-frame ${profile.themeClass}-frame status-portrait"></div>
          <div style="min-width:0;">
            <h3 class="status-name theme-${profile.themeClass}">${profile.name}</h3>
            <div class="status-title-line">${profile.title}</div>
            <div class="status-badges">
              <span class="${roleBadgeClass}">${profile.role}</span>
              <span class="hero-level">Lv. ${broStats.level}</span>
            </div>
          </div>
        </div>
        <div>
          <div class="bar-row">
            <span class="bar-label">HP</span>
            <div class="bar-track"><div class="bar-fill bar-hp" style="width:${hpPct}%"></div></div>
            <span class="bar-val">${broStats.hp}/${broStats.maxHp}</span>
          </div>
          <div class="bar-row">
            <span class="bar-label">WP</span>
            <div class="bar-track"><div class="bar-fill bar-mp" style="width:${mpPct}%"></div></div>
            <span class="bar-val">${broStats.mp}/${broStats.maxMp}</span>
          </div>
          <div class="bar-row">
            <span class="bar-label" title="Stamina">SP</span>
            <div class="bar-track"><div class="bar-fill bar-sp" style="width:${spPct}%"></div></div>
            <span class="bar-val">${broStats.sp ?? 0}/${broStats.maxSp ?? 0}</span>
          </div>
          <div class="bar-row" style="margin-bottom:0;">
            <span class="bar-label">XP</span>
            <div class="bar-track"><div class="bar-fill bar-xp" style="width:${xpPct}%"></div></div>
            <span class="bar-val">${isMaxLevel ? 'MAX' : `${xpVal}/${nextXp}`}</span>
          </div>
        </div>
        <div class="status-stat-grid">
          <div class="status-stat-pill">
            <span class="status-stat-label">Attack</span>
            <span class="status-stat-value">${broStats.atk}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Defense</span>
            <span class="status-stat-value">${broStats.def}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Speed</span>
            <span class="status-stat-value">${speedDisplayVal}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Next Level</span>
            <span class="status-stat-value">${isMaxLevel ? 'MAX (Lv. 20)' : `${Math.max(0, nextXp - xpVal)} XP`}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Party Size</span>
            <span class="status-stat-value">${unlocked.length} Heroes</span>
          </div>
        </div>
        <div class="status-weapon-note">
          <strong>Arms &amp; Focus:</strong> ${profile.weapon}
        </div>
        ${mountCardHtml}
        ${
          gameStore.activeTarotPerk
            ? `
          <div class="status-tarot-card">
            <div id="status-tarot-thumb-mount" style="flex-shrink:0;display:flex;"></div>
            <div class="status-tarot-info">
              <div class="status-tarot-title">✦ Fatespun Omen: ${gameStore.activeTarotPerk.roman}. ${gameStore.activeTarotPerk.name}</div>
              <div class="status-tarot-perk">${gameStore.activeTarotPerk.perkSummary}</div>
              <div class="status-tarot-rem">${gameStore.activeTarotPerk.battlesLeft} battle${gameStore.activeTarotPerk.battlesLeft === 1 ? '' : 's'} remaining • Madame Vespera</div>
            </div>
          </div>`
            : ''
        }
      </div>

      <div class="status-details-col">
        <div>
          <div class="ql-section-title">Chronicle Note</div>
          <div class="status-bio-box theme-${profile.themeClass}">${profile.bio}</div>
        </div>
        <div>
          <div class="status-equip-header-row">
            <div class="ql-section-title">Equipped Gear</div>
            <button type="button" id="btn-auto-equip-member" class="btn-auto-equip">✦ Auto-Equip</button>
          </div>
          ${
            this.autoEquipFeedback && this.autoEquipFeedback.member === autoEquipFeedbackKey
              ? `<div class="status-auto-equip-note">${this.autoEquipFeedback.text}</div>`
              : ''
          }
          <div class="status-equip-grid">
            ${weaponCardHtml}
            ${trinketCardHtml}
            ${clockworkCardHtml}
          </div>
        </div>
        <div>
          <div class="ql-section-title">Equipment Satchel</div>
          <div id="status-gear-list" class="status-gear-list"></div>
        </div>
        <div>
          <div class="ql-section-title">Known Skills (${broKnownSkills.length})</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:7px;">
            ${broKnownSkills
              .map(
                (sk) => `
              <div style="padding:7px 9px;border-radius:8px;border:1.5px solid ${sk.accent ? `${sk.accent}66` : 'rgba(110,74,38,0.3)'};background:linear-gradient(175deg,rgba(255,250,236,0.92),rgba(242,230,202,0.88));box-shadow:inset 0 1px 0 rgba(255,255,255,0.55);">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;">
                  <strong style="font-family:'MedievalSharp',Georgia,serif;font-size:12.5px;color:${sk.accent ?? '#2e1a0c'};line-height:1.15;">${sk.name}</strong>
                  <span style="flex-shrink:0;padding:1px 6px;border-radius:999px;background:${sk.accent ?? 'rgba(107,69,34,0.14)'};color:${sk.accent ? '#fffaf0' : '#5b3818'};font-size:10px;font-weight:700;white-space:nowrap;">${sk.cost}</span>
                </div>
                <div style="font-size:11px;line-height:1.34;color:#422c19;">${sk.desc}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
      `;

      const portraitMount = this.statusPageContent.querySelector('#status-portrait-mount');
      if (portraitMount) {
        portraitMount.appendChild(createPortraitImg(profile.portraitSrc, profile.name));
      }

      const tarotThumbMount = this.statusPageContent.querySelector('#status-tarot-thumb-mount');
      if (tarotThumbMount && gameStore.activeTarotPerk) {
        const cardDef = TAROT_CARDS.find((card) => card.id === gameStore.activeTarotPerk?.cardId);
        const resolvedSrc = cardDef?.imageSrc ?? gameStore.activeTarotPerk.imageSrc;
        const tarotImg = createPortraitImg(resolvedSrc, gameStore.activeTarotPerk.name);
        tarotImg.className = 'status-tarot-thumb';
        tarotThumbMount.appendChild(tarotImg);
      }

      const mountPortraitEl = this.statusPageContent.querySelector('#status-mount-portrait');
      if (mountPortraitEl && broVisuals) {
        const mountPortraitSrc =
          broMount.coat === 'ironwood' || broMount.uid === 'mount_llew_ironwood'
            ? 'assets/sprites/portrait_ironwood_warhorse.jpg'
            : broMount.coat === 'cinder' || broMount.uid === 'mount_llew_cinder'
              ? 'assets/sprites/portrait_cinder_courser.jpg'
              : `assets/sprites/${broVisuals.textureKey}.png`;
        const mountImg = createPortraitImg(mountPortraitSrc, broMount.name);
        mountImg.style.width = '100%';
        mountImg.style.height = '100%';
        mountImg.style.objectFit = 'contain';
        mountImg.style.padding = '3px';
        mountPortraitEl.appendChild(mountImg);
      }

      const btnAutoEquip = this.statusPageContent.querySelector<HTMLButtonElement>('#btn-auto-equip-member');
      if (btnAutoEquip) {
        btnAutoEquip.addEventListener('click', () => {
          audioManager.playSfx('click');
          const res = gameStore.autoEquipMergedBrother(broId);
          if (res.changed) {
            const equippedParts: string[] = [];
            if (res.weaponName) equippedParts.push(res.weaponName);
            if (res.trinketName) equippedParts.push(res.trinketName);
            if (res.clockworkName) equippedParts.push(res.clockworkName);
            this.autoEquipFeedback = {
              member: autoEquipFeedbackKey,
              text: `✦ Equipped best available gear: ${equippedParts.join(' & ')}`,
            };
          } else {
            this.autoEquipFeedback = {
              member: autoEquipFeedbackKey,
              text: 'Already wearing the best available unequipped gear.',
            };
          }
          this.renderPartyMenu();
        });
      }

      const btnUnequipTrinket = this.statusPageContent.querySelector('#btn-unequip-trinket');
      if (btnUnequipTrinket) {
        btnUnequipTrinket.addEventListener('click', () => {
          audioManager.playSfx('click');
          gameStore.unequipMergedBrotherSlot(broId, 'trinket');
          this.renderPartyMenu();
        });
      }

      const btnUnequipClockwork = this.statusPageContent.querySelector('#btn-unequip-clockwork-trinket');
      if (btnUnequipClockwork) {
        btnUnequipClockwork.addEventListener('click', () => {
          audioManager.playSfx('click');
          gameStore.unequipMergedBrotherSlot(broId, 'clockwork_trinket');
          this.renderPartyMenu();
        });
      }

      const gearListEl = this.statusPageContent.querySelector('#status-gear-list');
      if (gearListEl) {
        const otherBro: 'orion' | 'hawke' = isOrion ? 'hawke' : 'orion';
        const otherGear = gameStore.getMergedBrotherGear(otherBro);
        const compatibleOwned = EQUIPMENT_ITEMS.filter(
          (it) =>
            (gameStore.ownedEquipment.has(it.id) ||
              broGear.weapon === it.id ||
              broGear.trinket === it.id ||
              broGear.clockworkTrinket === it.id) &&
            gameStore.canMergedBrotherEquipItem(broId, it)
        );
        const slotRank = (slot: string) => (slot === 'weapon' ? 0 : slot === 'trinket' ? 1 : 2);
        compatibleOwned.sort((a, b) => {
          const slotDiff = slotRank(a.slot) - slotRank(b.slot);
          if (slotDiff !== 0) return slotDiff;
          return (b.isLegendary ? 1 : 0) - (a.isLegendary ? 1 : 0);
        });

        for (const item of compatibleOwned) {
          const equippedHere =
            broGear.weapon === item.id ||
            broGear.trinket === item.id ||
            broGear.clockworkTrinket === item.id;
          const partyHolder = gameStore.isItemEquipped(item.id);
          const otherBroHolds =
            otherGear.weapon === item.id ||
            otherGear.trinket === item.id ||
            otherGear.clockworkTrinket === item.id;
          const holderName = partyHolder
            ? partyHolder === 'brent'
              ? 'Brent'
              : partyHolder === 'path'
                ? 'Path'
                : 'Sullivan'
            : otherBroHolds
              ? isOrion
                ? 'Hawke'
                : 'Orion'
              : null;

          const card = document.createElement('div');
          card.className = `status-gear-card${equippedHere ? ' equipped' : ''}${item.isLegendary ? ' is-legendary' : ''}`;
          const info = document.createElement('div');
          info.className = 'status-gear-info';
          const head = document.createElement('div');
          head.className = 'status-gear-head';
          const nameSpan = document.createElement('span');
          nameSpan.className = 'status-gear-name';
          nameSpan.textContent = item.name;
          const slotTag = document.createElement('span');
          slotTag.className = 'status-gear-slot-tag';
          slotTag.textContent =
            item.slot === 'weapon' ? 'Weapon' : item.slot === 'clockwork_trinket' ? '⚙ Clockwork' : 'Trinket';
          head.append(nameSpan, slotTag);
          if (item.isLegendary) {
            const legTag = document.createElement('span');
            legTag.className = 'status-legendary-tag';
            legTag.textContent = '★ Legendary';
            head.appendChild(legTag);
          }
          const bonusSpan = document.createElement('span');
          bonusSpan.className = `status-equip-bonus theme-${profile.themeClass}`;
          bonusSpan.textContent = formatGearBonuses(item);
          head.appendChild(bonusSpan);

          const desc = document.createElement('div');
          desc.className = 'status-equip-desc';
          desc.textContent = item.description;
          info.append(head, desc);

          const actions = document.createElement('div');
          actions.className = 'status-gear-actions';
          if (equippedHere) {
            const badge = document.createElement('span');
            badge.className = 'ql-badge done';
            badge.textContent = 'Equipped';
            actions.appendChild(badge);
          } else {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'status-gear-btn primary';
            btn.textContent = holderName ? `Swap (${holderName})` : 'Equip';
            btn.addEventListener('click', () => {
              audioManager.playSfx('click');
              gameStore.equipMergedBrotherItem(broId, item.id);
              this.renderPartyMenu();
            });
            actions.appendChild(btn);
          }
          card.append(info, actions);
          gearListEl.appendChild(card);
        }
        if (compatibleOwned.length === 0) {
          const empty = document.createElement('div');
          empty.className = 'status-gear-empty';
          empty.textContent = 'No compatible gear in the satchel yet.';
          gearListEl.appendChild(empty);
        }
      }

      const ing = gameStore.ingredients;
      const mealTag = gameStore.activeMealBuff
        ? ` • Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft}b)`
        : '';
      const tarotTag = gameStore.activeTarotPerk
        ? ` • Fatespun: ${gameStore.activeTarotPerk.name} (${gameStore.activeTarotPerk.battlesLeft}b)`
        : '';
      this.menuPartyFooter.innerHTML = `
        <span>Coin: ${s.coin} • Dusk Marks: ${s.monsterCoins ?? 0} • Cordials: ${s.potions}${mealTag}${tarotTag}</span>
        <span>Forage: ${ing.moonleaf} Herbs, ${ing.mushroom} Shrooms, ${ing.briarberry} Berries • Relics: ${gameStore.collectedRelics.size}/${OVERWORLD_RELICS.length}</span>
        <span>C / Esc Close</span>
      `;
      return;
    }

    // 2. Active character's individual status page
    const profile = this.getResolvedProfile(this.selectedPartyMember);
    const isNickMember = this.selectedPartyMember === 'sullivan' && gameStore.isNickActiveInParty();

    const level = getMemberLevel(this.selectedPartyMember);
    const hp =
      this.selectedPartyMember === 'brent' ? s.hp : this.selectedPartyMember === 'path' ? c.hp : sul.hp;
    const maxHp =
      this.selectedPartyMember === 'brent' ? s.maxHp : this.selectedPartyMember === 'path' ? c.maxHp : sul.maxHp;
    const mp =
      this.selectedPartyMember === 'brent' ? s.mp : this.selectedPartyMember === 'path' ? c.mp : sul.mp;
    const maxMp =
      this.selectedPartyMember === 'brent' ? s.maxMp : this.selectedPartyMember === 'path' ? c.maxMp : sul.maxMp;
    const sp =
      this.selectedPartyMember === 'brent' ? s.sp : this.selectedPartyMember === 'path' ? c.sp : sul.sp;
    const maxSp =
      this.selectedPartyMember === 'brent' ? s.maxSp : this.selectedPartyMember === 'path' ? c.maxSp : sul.maxSp;
    const atk =
      this.selectedPartyMember === 'brent' ? s.atk : this.selectedPartyMember === 'path' ? c.atk : sul.atk;
    const def =
      this.selectedPartyMember === 'brent' ? s.def : this.selectedPartyMember === 'path' ? c.def : sul.def;
    const totalSpeed = gameStore.getMemberTotalSpeed(this.selectedPartyMember);
    const equipSpeedBonus = gameStore.getMemberEquipmentSpeedBonus(this.selectedPartyMember);
    const speedDisplayVal =
      equipSpeedBonus > 0
        ? `${totalSpeed} (+${equipSpeedBonus})`
        : equipSpeedBonus < 0
          ? `${totalSpeed} (${equipSpeedBonus})`
          : `${totalSpeed}`;

    const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (mp / maxMp) * 100));
    const spPct = Math.max(0, Math.min(100, ((sp ?? 0) / Math.max(1, maxSp ?? 1)) * 100));

    const hasXp = !isNickMember;
    const sulNextXp = sul.nextXp ?? GameStateStore.xpForNextLevel(sul.level);
    const sulXp = sul.level >= 20 ? sulNextXp : Math.min(sulNextXp, sul.xp ?? s.xp);
    const memberXp =
      this.selectedPartyMember === 'path' ? c.xp : this.selectedPartyMember === 'sullivan' ? sulXp : s.xp;
    const memberNextXp =
      this.selectedPartyMember === 'path'
        ? c.nextXp
        : this.selectedPartyMember === 'sullivan'
          ? sulNextXp
          : s.nextXp;
    const isMaxLevel = level >= 20;
    const xpPct = isMaxLevel ? 100 : Math.max(0, Math.min(100, (memberXp / Math.max(1, memberNextXp)) * 100));

    const roleBadgeClass =
      profile.themeClass === 'brent'
        ? 'hero-role'
        : profile.themeClass === 'path'
          ? 'companion-role'
          : 'sullivan-role';

    const thirdStatLabel =
      this.selectedPartyMember === 'brent'
        ? 'Next Level'
        : this.selectedPartyMember === 'path'
          ? 'Heal Power'
          : 'Resonance';
    const thirdStatVal =
      this.selectedPartyMember === 'brent'
        ? s.level >= 20
          ? 'MAX (Lv. 20)'
          : `${Math.max(0, s.nextXp - s.xp)} XP`
        : this.selectedPartyMember === 'path'
          ? `${c.healPower}`
          : `${sul.resonancePower}`;

    const fourthStatLabel =
      this.selectedPartyMember === 'path' || (this.selectedPartyMember === 'sullivan' && !isNickMember)
        ? 'Next Level'
        : 'Party Size';
    const fourthStatVal =
      this.selectedPartyMember === 'path'
        ? c.level >= 20
          ? 'MAX (Lv. 20)'
          : `${Math.max(0, c.nextXp - c.xp)} XP`
        : this.selectedPartyMember === 'sullivan' && !isNickMember
          ? sul.level >= 20
            ? 'MAX (Lv. 20)'
            : `${Math.max(0, sulNextXp - sulXp)} XP`
          : `${unlocked.length} Heroes`;

    const xpBarHtml = hasXp
      ? `
          <div class="bar-row" style="margin-bottom:0;">
            <span class="bar-label">XP</span>
            <div class="bar-track"><div class="bar-fill bar-xp" style="width:${xpPct}%"></div></div>
            <span class="bar-val">${isMaxLevel ? 'MAX' : `${memberXp}/${memberNextXp}`}</span>
          </div>
        `
      : '';

    const memberId = this.selectedPartyMember;
    const memberGear = gameStore.equippedGear[memberId];
    const equippedWeapon = gameStore.getEquipmentDef(memberGear.weapon);
    const equippedTrinket = gameStore.getEquipmentDef(memberGear.trinket);
    const equippedClockwork = gameStore.getEquipmentDef(memberGear.clockworkTrinket ?? null);

    const fmtSigned = (n: number, suffix: string): string => (n > 0 ? `+${n} ${suffix}` : `${n} ${suffix}`);
    const formatGearBonuses = (item: EquipmentItemDefinition): string => {
      const mLv = memberId === 'brent' ? gameStore.stats.level : memberId === 'path' ? gameStore.companion.level : gameStore.sullivan.level;
      const eff = gameStore.getEffectiveEquipmentStats(item, mLv);
      const parts: string[] = [];
      if (eff.atkBonus) parts.push(fmtSigned(eff.atkBonus, 'ATK'));
      if (eff.defBonus) parts.push(fmtSigned(eff.defBonus, 'DEF'));
      if (eff.speedBonus) parts.push(fmtSigned(eff.speedBonus, 'SPD'));
      if (eff.maxHpBonus) parts.push(fmtSigned(eff.maxHpBonus, 'Max HP'));
      if (eff.maxMpBonus) parts.push(fmtSigned(eff.maxMpBonus, 'Max WP'));
      if (eff.healPowerBonus) parts.push(fmtSigned(eff.healPowerBonus, 'Heal'));
      if (eff.resonanceBonus) parts.push(fmtSigned(eff.resonanceBonus, 'Resonance'));
      if (eff.resolveGainPct) parts.push(`+${eff.resolveGainPct}% Resolve`);
      if (item.mpCostPenalty) parts.push(`+${item.mpCostPenalty} WP Cost`);
      if (item.clockworkEffectLabel) parts.push(`⚙ ${item.clockworkEffectLabel}`);
      if (item.legendaryEffectLabel) parts.push(`★ ${item.legendaryEffectLabel}`);
      if (item.scalesWithLevel) parts.push('↑ Scales w/ Lv');
      return parts.length > 0 ? parts.join(' • ') : 'Standard Issue';
    };

    const memberDisplayName = (id: PartyMemberId): string => {
      if (gameStore.isHearthguardPartyActive()) {
        return id === 'brent' ? 'Sullivan' : id === 'path' ? 'Pemberton' : 'Lady Llew';
      }
      if (gameStore.isLlewPartyActive()) {
        return id === 'brent' ? 'Pemberton' : id === 'path' ? 'Orion' : 'Hawke';
      }
      return id === 'brent' ? 'Brent' : id === 'path' ? 'Path' : gameStore.isNickActiveInParty() ? 'Nick' : 'Sullivan';
    };

    const equippedWeaponImbue = equippedWeapon ? gameStore.getWeaponImbue(equippedWeapon.id) : null;
    const weaponImbueHtml = equippedWeaponImbue
      ? `
          <div class="status-equip-imbue" style="margin-top:6px;padding:4px 8px;border-radius:6px;background:rgba(28,18,12,0.12);border-left:3px solid ${equippedWeaponImbue.badgeColor};display:flex;flex-direction:column;gap:2px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="display:inline-block;padding:1px 7px;border-radius:999px;background:${equippedWeaponImbue.badgeColor};color:#fff7e8;font-size:10px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">✦ ${equippedWeaponImbue.elementLabel} Imbue</span>
              <strong style="font-size:12px;color:#3b2312;">${equippedWeaponImbue.name}</strong>
            </div>
            <span style="font-size:11px;color:#5a3920;">${equippedWeaponImbue.effectSummary}</span>
          </div>
        `
      : '';

    const equippedWeaponMod = equippedWeapon ? gameStore.getWeaponMod(equippedWeapon.id) : null;
    const weaponModHtml = equippedWeaponMod
      ? `
          <div class="status-equip-imbue" style="margin-top:6px;padding:4px 8px;border-radius:6px;background:rgba(42,30,14,0.14);border-left:3px solid ${equippedWeaponMod.badgeColor};display:flex;flex-direction:column;gap:2px;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span style="display:inline-block;padding:1px 7px;border-radius:999px;background:${equippedWeaponMod.badgeColor};color:#fff7e8;font-size:10px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">⚙ ${equippedWeaponMod.badgeLabel} Mod</span>
              <strong style="font-size:12px;color:#3b2312;">${equippedWeaponMod.name}</strong>
            </div>
            <span style="font-size:11px;color:#5a3920;">${equippedWeaponMod.effectSummary}</span>
          </div>
        `
      : '';

    const weaponCardHtml = equippedWeapon
      ? `
          <div class="status-equip-slot${equippedWeapon.isLegendary ? ' is-legendary' : ''}">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Weapon${equippedWeapon.isLegendary ? ' <span class="status-legendary-tag">★ Legendary</span>' : ''}</span>
              <span class="ql-badge done">${isNickMember ? 'Soul-Bound' : 'Equipped'}</span>
            </div>
            <div class="status-equip-name">${equippedWeapon.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedWeapon)}</div>
            ${weaponImbueHtml}
            ${weaponModHtml}
            <div class="status-equip-desc">${equippedWeapon.description}</div>
          </div>
        `
      : `
          <div class="status-equip-slot empty">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Weapon</span>
            </div>
            <div class="status-equip-name">None Equipped</div>
            <div class="status-equip-desc">Select a weapon from the satchel below.</div>
          </div>
        `;

    const trinketCardHtml = equippedTrinket
      ? `
          <div class="status-equip-slot${equippedTrinket.isLegendary ? ' is-legendary' : ''}">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Trinket${equippedTrinket.isLegendary ? ' <span class="status-legendary-tag">★ Legendary</span>' : ''}${equippedTrinket.isCursed ? ' <span class="status-cursed-tag">Cursed</span>' : ''}</span>
              ${
                isNickMember
                  ? '<span class="ql-badge done">Soul-Bound</span>'
                  : '<button type="button" id="btn-unequip-trinket" class="status-gear-btn" style="padding:2px 8px;font-size:11px;">Unequip</button>'
              }
            </div>
            <div class="status-equip-name">${equippedTrinket.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedTrinket)}</div>
            <div class="status-equip-desc">${equippedTrinket.description}</div>
          </div>
        `
      : `
          <div class="status-equip-slot empty">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">Trinket</span>
            </div>
            <div class="status-equip-name">Empty Slot</div>
            <div class="status-equip-desc">Equip a charm, ring, or relic from the satchel below.</div>
          </div>
        `;

    const clockworkCardHtml = isNickMember
      ? ''
      : equippedClockwork
        ? `
          <div class="status-equip-slot" style="border-color:rgba(186,134,54,0.65);">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">⚙ Clockwork Trinket</span>
              <button type="button" id="btn-unequip-clockwork-trinket" class="status-gear-btn" style="padding:2px 8px;font-size:11px;">Unequip</button>
            </div>
            <div class="status-equip-name">${equippedClockwork.name}</div>
            <div class="status-equip-bonus theme-${profile.themeClass}">${formatGearBonuses(equippedClockwork)}</div>
            <div class="status-equip-desc">${equippedClockwork.description}</div>
          </div>
        `
        : `
          <div class="status-equip-slot empty" style="border-color:rgba(186,134,54,0.45);">
            <div class="status-equip-slot-head">
              <span class="status-equip-slot-label">⚙ Clockwork Trinket</span>
            </div>
            <div class="status-equip-name">Empty Slot</div>
            <div class="status-equip-desc">Craft exclusive Clockwork Trinkets at Finch's Tinkerer's Workbench in her bedroom at the Branwen Home.</div>
          </div>
        `;

    const getDisplayedMount = (m: PartyMemberId) =>
      gameStore.isHearthguardPartyActive()
        ? m === 'path'
          ? gameStore.getPembertonSovereignMount()
          : null
        : gameStore.getMount(m);
    const memberMount = getDisplayedMount(memberId);
    const mountVisuals = memberMount ? getHorseCoatVisuals(memberMount.coat) : null;
    const mountBond = memberMount
      ? getMountBondInfo(memberMount, gameStore.isHearthguardPartyActive() && memberId === 'path' ? 'brent' : memberId)
      : null;
    const groomCd = memberMount ? gameStore.getMountGroomCooldownSec(memberMount.uid) : 0;
    const stabledCount = gameStore.getStabledCount();
    const otherActiveMembers = gameStore.getActivePartyMembers().filter((m) => m !== memberId);
    const getShortMemberName = (m: PartyMemberId): string => {
      if (gameStore.isHearthguardPartyActive()) {
        return m === 'brent' ? 'Sullivan' : m === 'path' ? 'Pemberton' : 'Lady Llew';
      }
      if (gameStore.isLlewPartyActive()) {
        return m === 'brent' ? 'Pemberton' : m === 'path' ? 'Orion' : 'Hawke';
      }
      return m === 'brent' ? 'Brent' : m === 'path' ? 'Path' : gameStore.isNickActiveInParty() ? 'Nick' : 'Sullivan';
    };
    const isConfirmingRelease = this.pendingReleaseMountMember === memberId;
    const isLockedMount = gameStore.isMountLocked(memberMount);

    const mountBondHtml =
      memberMount && mountBond
        ? `
          <div class="mount-bond-box">
            <div class="mount-bond-head">
              <span class="mount-bond-tier">Bond Lv. ${mountBond.level} • ${mountBond.tierName}</span>
              <span class="mount-bond-speed">${mountBond.speedBonusPct > 0 ? `+${mountBond.speedBonusPct}% Speed` : 'Base Speed'}</span>
            </div>
            <div class="mount-bond-track">
              <div class="mount-bond-fill" style="width:${mountBond.progressPct}%"></div>
            </div>
            <div class="mount-bond-meta">
              <span>Familiarity w/ ${getShortMemberName(memberId)}</span>
              <span>${mountBond.nextThreshold !== null ? `${mountBond.points} / ${mountBond.nextThreshold}` : 'MAX BOND'}</span>
            </div>
          </div>
        `
        : '';

    const mountActionBtnsHtml = memberMount
      ? `
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;padding-top:5px;border-top:1px dashed rgba(110,74,38,0.28);">
            <button type="button" id="btn-mount-groom" class="btn-secondary" ${groomCd > 0 ? 'disabled' : ''} style="font-size:11px;padding:4px 8px;line-height:1.15;${groomCd > 0 ? 'opacity:0.65;' : ''}">${groomCd > 0 ? `Groom (${groomCd}s)` : `Groom (${PARTY_GROOM_FEE}g • +3 Bond)`}</button>
            <button type="button" id="btn-mount-feed" class="btn-secondary" style="font-size:11px;padding:4px 8px;line-height:1.15;border-color:rgba(138,90,32,0.55);color:#5c3412;">Feed Oats &amp; Apple (${PARTY_FEED_FEE}g)</button>
            ${
              isLockedMount
                ? `<span style="font-size:10.5px;color:#7a4e1e;font-style:italic;padding:4px 6px;">✦ Exclusive to ${getShortMemberName(memberId)} — cannot be swapped or released</span>`
                : `${otherActiveMembers
                    .filter((other) => !gameStore.isMountLocked(getDisplayedMount(other)))
                    .map((other) => {
                      const otherMount = getDisplayedMount(other);
                      const otherName = getShortMemberName(other);
                      const label = otherMount ? `Swap w/ ${otherName}` : `Give to ${otherName}`;
                      return `<button type="button" class="btn-secondary btn-mount-swap" data-target-member="${other}" style="font-size:11px;padding:4px 8px;line-height:1.15;">${label}</button>`;
                    })
                    .join('')}
                  ${
                    isConfirmingRelease
                      ? `<button type="button" id="btn-mount-release-confirm" class="btn-primary" style="font-size:11px;padding:4px 8px;line-height:1.15;background:linear-gradient(180deg,#a83226,#7d1f17);border-color:#5b130d;">Confirm Release</button>
                         <button type="button" id="btn-mount-release-cancel" class="btn-secondary" style="font-size:11px;padding:4px 8px;line-height:1.15;">Cancel</button>`
                      : `<button type="button" id="btn-mount-release" class="btn-secondary" style="font-size:11px;padding:4px 8px;line-height:1.15;color:#7a2219;border-color:rgba(138,40,30,0.45);">Release</button>`
                  }`
            }
          </div>
        `
      : (() => {
          const donors = otherActiveMembers.filter((m) => {
            const mMount = getDisplayedMount(m);
            return Boolean(mMount) && !gameStore.isMountLocked(mMount);
          });
          if (donors.length === 0) return '';
          return `
            <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;">
              ${donors
                .map((other) => {
                  const otherMount = getDisplayedMount(other)!;
                  const otherName = getShortMemberName(other);
                  return `<button type="button" class="btn-secondary btn-mount-swap" data-target-member="${other}" style="font-size:11px;padding:4px 8px;line-height:1.15;">Take ${otherMount.name} from ${otherName}</button>`;
                })
                .join('')}
            </div>
          `;
        })();

    const stableFootnote =
      stabledCount > 0
        ? ` • Stable: ${stabledCount}/${STABLE_STALL_COUNT} boarded`
        : ' • SE Briarhollow Stable: 6 stalls';

    const mountCardHtml = memberMount && mountVisuals
      ? `
          <div class="status-mount-card" style="margin-top:2px;padding:7px 9px;border-radius:9px;border:1.5px solid rgba(110,74,38,0.42);background:linear-gradient(180deg, rgba(249,241,222,0.94), rgba(236,222,193,0.94));box-shadow:inset 0 1px 0 rgba(255,255,255,0.55);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
              <span style="font-family:'MedievalSharp',Georgia,serif;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6e3f1d;font-weight:700;">Bonded Mount</span>
              <span class="ql-badge ${gameStore.mounted ? 'done' : ''}" style="font-size:10px;padding:1px 6px;">${gameStore.mounted ? 'Riding' : 'Tamed'}</span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div id="status-mount-portrait" class="portrait-frame ${profile.themeClass}-frame" style="width:48px;height:48px;flex:0 0 48px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 45%, #fbf4e2, #dfd0b0);overflow:hidden;"></div>
              <div style="min-width:0;flex:1;">
                <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#2e1c10;line-height:1.12;">${memberMount.name}</div>
                <div style="font-size:11px;color:#6b4628;font-weight:600;margin-top:1px;">${memberMount.coatLabel}</div>
                <div style="font-size:11px;color:#4a2f1a;margin-top:1px;"><strong>Trait:</strong> ${memberMount.personality}</div>
              </div>
            </div>
            ${mountBondHtml}
            ${mountActionBtnsHtml}
            <div style="font-size:10.5px;line-height:1.28;color:#3f2a19;margin-top:4px;">${memberMount.bio}</div>
            <div style="font-size:10px;color:#6f4f32;margin-top:4px;border-top:1px dashed rgba(110,74,38,0.28);padding-top:3px;"><strong>H</strong>: Whistle • <strong>Space Bar</strong>: Mount / Dismount${stableFootnote}</div>
          </div>
        `
      : `
          <div class="status-mount-card" style="margin-top:4px;padding:7px 9px;border-radius:9px;border:1.5px dashed rgba(110,74,38,0.34);background:rgba(246,238,218,0.68);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;">
              <span style="font-family:'MedievalSharp',Georgia,serif;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#6e3f1d;font-weight:700;">Bonded Mount</span>
              <span style="font-size:10px;color:#7a5a3a;">None</span>
            </div>
            <div style="font-size:11px;line-height:1.32;color:#5a3f28;">No horse assigned yet. Tame a wild horse on the Southern Moors, transfer one from a companion, or visit the SE Briarhollow Stable${stabledCount > 0 ? ` (${stabledCount}/${STABLE_STALL_COUNT} boarded)` : ''}.</div>
            ${mountActionBtnsHtml}
          </div>
        `;

    const isLlewActive = gameStore.isLlewPartyActive();
    const isHearthguard = gameStore.isHearthguardPartyActive();
    const showBrentPathJob = !isLlewActive && !isHearthguard;
    const jobProgress =
      showBrentPathJob && (memberId === 'brent' || memberId === 'path') ? gameStore.getAdvancedJobProgress(memberId) : null;
    const trialAvailable =
      showBrentPathJob && (memberId === 'brent' || memberId === 'path') ? gameStore.isMasteryTrialAvailable(memberId) : false;

    const advancedJobBadgeHtml = jobProgress
      ? `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:${jobProgress.job.badgeColor};color:#fff7e4;font-family:'MedievalSharp',Georgia,serif;font-size:11px;font-weight:700;letter-spacing:0.03em;box-shadow:0 1px 3px rgba(0,0,0,0.22);">✦ ${jobProgress.job.title} • Rank ${jobProgress.rank}</span>`
      : trialAvailable
        ? `<span style="display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#b06d14;color:#fff9e6;font-family:'MedievalSharp',Georgia,serif;font-size:11px;font-weight:700;">✦ Lv. 20 Trial Ready</span>`
        : '';

    const advancedJobSectionHtml = jobProgress
      ? (() => {
          const b = jobProgress.totalBonuses;
          const bonusParts: string[] = [];
          if (b.maxHp) bonusParts.push(`+${b.maxHp} HP`);
          if (b.maxMp) bonusParts.push(`+${b.maxMp} WP`);
          if (b.maxSp) bonusParts.push(`+${b.maxSp} SP`);
          if (b.atk) bonusParts.push(`+${b.atk} ATK`);
          if (b.healPower) bonusParts.push(`+${b.healPower} Heal/Holy`);
          if (b.def) bonusParts.push(`+${b.def} DEF`);
          const bonusLine =
            bonusParts.length > 0
              ? `<div style="font-size:11px;color:#5b3b18;margin-top:4px;"><strong>Mastery Rank Bonuses (Rank ${jobProgress.rank}):</strong> ${bonusParts.join(' • ')}</div>`
              : `<div style="font-size:11px;color:#6c4e2e;margin-top:4px;">Earn Mastery Points in Level 20 battles to unlock Rank 2–5 stat bonuses.</div>`;
          return `
        <div>
          <div class="ql-section-title">Advanced Job &amp; Mastery</div>
          <div style="padding:10px 12px;border-radius:10px;border:1.5px solid ${jobProgress.job.badgeColor};background:linear-gradient(165deg,rgba(253,245,222,0.94),rgba(241,226,188,0.92));box-shadow:inset 0 1px 0 rgba(255,252,240,0.65);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#2c180a;">✦ ${jobProgress.job.title} • Rank ${jobProgress.rank} / ${jobProgress.maxRank}</div>
              <span style="font-size:11px;font-weight:700;color:${jobProgress.job.badgeColor};">${jobProgress.nextRankXp !== null ? `${jobProgress.xp} / ${jobProgress.nextRankXp} Mastery Pts` : 'MAX MASTERY RANK'}</span>
            </div>
            <div class="bar-row" style="margin-bottom:6px;">
              <span class="bar-label" style="width:52px;">Mastery</span>
              <div class="bar-track"><div class="bar-fill bar-mastery" style="width:${jobProgress.progressPct}%"></div></div>
              <span class="bar-val">${jobProgress.nextRankXp !== null ? `${jobProgress.progressPct}%` : 'MAX'}</span>
            </div>
            <div style="font-size:12px;line-height:1.38;color:#3b2412;">
              <div><strong>Passive — ${jobProgress.job.passiveName}:</strong> ${jobProgress.job.passiveSummary}</div>
              <div style="margin-top:3px;"><strong>Mastery Skill — ★ ${jobProgress.job.skillName}:</strong> ${jobProgress.job.skillSummary}</div>
            </div>
            ${bonusLine}
            <div style="font-size:10.5px;color:#6d5133;margin-top:5px;border-top:1px dashed rgba(110,74,38,0.28);padding-top:4px;">Switch Advanced Jobs anytime at ${memberId === 'brent' ? 'Marshal Dunstan (Hunter Base Camp) or Instructor Gareth (Briarhollow)' : 'the Statue of Wyndham in Briarhollow Village'}.</div>
          </div>
        </div>
          `;
        })()
      : trialAvailable
        ? `
        <div>
          <div class="ql-section-title">Level 20 Mastery Trial Ready</div>
          <div style="padding:10px 12px;border-radius:10px;border:1.5px solid #c98f2e;background:linear-gradient(165deg,rgba(253,244,214,0.95),rgba(242,223,174,0.92));">
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#7a3310;margin-bottom:4px;">✦ Advanced Job Trial Unlocked!</div>
            <div style="font-size:12px;line-height:1.4;color:#3d2511;">
              ${
                memberId === 'brent'
                  ? 'Brent has reached Level 20! Spar <strong>Marshal Dunstan</strong> at the <strong>Hunter Base Camp</strong> on the South Road (or speak with Instructor Gareth in Briarhollow) to choose between <strong>Scarlet Blade</strong> and <strong>Ward-Marshal</strong>.'
                  : 'Path has reached Level 20! Seek Wyndham\'s blessing at the <strong>Statue of Wyndham</strong> in <strong>Briarhollow Village</strong> to choose between <strong>Dawnbringer</strong> and <strong>Hearth-Alchemist</strong>.'
              }
            </div>
          </div>
        </div>
        `
        : '';

    this.statusPageContent.innerHTML = `
      <div class="status-identity-card">
        <div class="status-portrait-row">
          <div id="status-portrait-mount" class="portrait-frame ${profile.themeClass}-frame status-portrait"></div>
          <div style="min-width:0;">
            <h3 class="status-name theme-${profile.themeClass}">${profile.name}</h3>
            <div class="status-title-line">${profile.title}</div>
            <div class="status-badges">
              <span class="${roleBadgeClass}">${profile.role}</span>
              <span class="hero-level">Lv. ${level}</span>
              ${advancedJobBadgeHtml}
            </div>
          </div>
        </div>
        <div>
          <div class="bar-row">
            <span class="bar-label">HP</span>
            <div class="bar-track"><div class="bar-fill bar-hp" style="width:${hpPct}%"></div></div>
            <span class="bar-val">${hp}/${maxHp}</span>
          </div>
          <div class="bar-row">
            <span class="bar-label">WP</span>
            <div class="bar-track"><div class="bar-fill bar-mp" style="width:${mpPct}%"></div></div>
            <span class="bar-val">${mp}/${maxMp}</span>
          </div>
          <div class="bar-row">
            <span class="bar-label" title="Stamina">SP</span>
            <div class="bar-track"><div class="bar-fill bar-sp" style="width:${spPct}%"></div></div>
            <span class="bar-val">${sp ?? 0}/${maxSp ?? 0}</span>
          </div>
          ${xpBarHtml}
        </div>
        <div class="status-stat-grid">
          <div class="status-stat-pill">
            <span class="status-stat-label">Attack</span>
            <span class="status-stat-value">${atk}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Defense</span>
            <span class="status-stat-value">${def}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">Speed</span>
            <span class="status-stat-value">${speedDisplayVal}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">${thirdStatLabel}</span>
            <span class="status-stat-value">${thirdStatVal}</span>
          </div>
          <div class="status-stat-pill">
            <span class="status-stat-label">${fourthStatLabel}</span>
            <span class="status-stat-value">${fourthStatVal}</span>
          </div>
        </div>
        <div class="status-weapon-note">
          <strong>Arms &amp; Focus:</strong> ${profile.weapon}
        </div>
        ${mountCardHtml}
        ${
          !isNickMember &&
          (gameStore.isHearthguardPartyActive() ? memberId === 'brent' : !isLlewActive && memberId === 'sullivan') &&
          gameStore.seenStoryBeats.has('morwen_northern_reunion_done')
            ? `
          <div class="status-mount-card" style="margin-top:6px;padding:8px 10px;border-radius:9px;border:1.5px solid rgba(114,132,196,0.68);background:linear-gradient(155deg,rgba(235,241,255,0.88),rgba(218,225,246,0.78));box-shadow:inset 0 0 12px rgba(126,148,214,0.22);">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;">
              <span style="font-family:'MedievalSharp',Georgia,serif;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#2c3568;font-weight:700;">✦ Key Item</span>
              <span style="font-size:10px;color:#4a558c;font-style:italic;">Bound Keepsake</span>
            </div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;color:#1f2752;margin-bottom:2px;">Morwen's Handkerchief</div>
            <div style="font-size:11.5px;line-height:1.34;color:#2e3761;">Morwen infused her luminous awareness into the silver-embroidered handkerchief Brent returned to her, allowing her to travel safely beside Sullivan.</div>
            <div style="font-size:10px;color:#556091;margin-top:4px;border-top:1px dashed rgba(85,96,145,0.3);padding-top:3px;">Cannot be equipped, sold, or stolen.</div>
          </div>
        `
            : ''
        }
        ${
          gameStore.activeTarotPerk
            ? `
          <div class="status-tarot-card">
            <div id="status-tarot-thumb-mount" style="flex-shrink:0;display:flex;"></div>
            <div class="status-tarot-info">
              <div class="status-tarot-title">✦ Fatespun Omen: ${gameStore.activeTarotPerk.roman}. ${gameStore.activeTarotPerk.name}</div>
              <div class="status-tarot-perk">${gameStore.activeTarotPerk.perkSummary}</div>
              <div class="status-tarot-rem">${gameStore.activeTarotPerk.battlesLeft} battle${gameStore.activeTarotPerk.battlesLeft === 1 ? '' : 's'} remaining • Madame Vespera</div>
            </div>
          </div>
        `
            : ''
        }
      </div>

      <div class="status-details-col">
        <div>
          <div class="ql-section-title">Chronicle Note</div>
          <div class="status-bio-box theme-${profile.themeClass}">${profile.bio}</div>
        </div>
        <div>
          <div class="status-equip-header-row">
            <div class="ql-section-title">${isNickMember ? 'Legendary Soul-Bound Gear' : 'Equipped Gear'}</div>
            ${
              isNickMember
                ? ''
                : '<button type="button" id="btn-auto-equip-member" class="btn-auto-equip">✦ Auto-Equip</button>'
            }
          </div>
          ${
            !isNickMember && this.autoEquipFeedback && this.autoEquipFeedback.member === memberId
              ? `<div class="status-auto-equip-note">${this.autoEquipFeedback.text}</div>`
              : ''
          }
          <div class="status-equip-grid">
            ${weaponCardHtml}
            ${trinketCardHtml}
            ${clockworkCardHtml}
          </div>
        </div>
        ${
          isNickMember
            ? ''
            : `
        <div>
          <div class="ql-section-title">Equipment Satchel</div>
          <div id="status-gear-list" class="status-gear-list"></div>
        </div>`
        }
        ${advancedJobSectionHtml}
        ${(() => {
          type KnownSkillItem = { name: string; cost: string; desc: string; accent?: string };
          const knownSkills: KnownSkillItem[] = [];
          if (gameStore.isHearthguardPartyActive()) {
            if (memberId === 'brent') {
              if (gameStore.sullivanStarlightUnlocked) {
                knownSkills.push(
                  {
                    name: 'Astral Resonance',
                    cost: '0 WP',
                    desc: 'Radiant starlight strike that channels Astral resonance and builds Resolve. Empowered while transformed.',
                  },
                  {
                    name: 'Astral Pulse',
                    cost: '0 WP',
                    desc: 'Radiates converging starlight into the target, dealing astral damage, restoring +12 WP (+18 WP transformed), and weakening foe ATK.',
                  },
                  {
                    name: 'Starlight Veil',
                    cost: '10 WP',
                    desc: 'Shrouds the party in luminous astral wards, cutting incoming enemy damage for 3 turns (4 turns + party heal while transformed).',
                  },
                  {
                    name: 'Astral Infusion',
                    cost: '8 WP',
                    desc: 'Channels pure starlight into allies, restoring WP and SP (plus HP while transformed).',
                  },
                  {
                    name: 'Radiant Surge',
                    cost: '8 WP',
                    desc: 'Weaves swift starlight vigor into allies, restoring SP and WP.',
                  },
                  {
                    name: 'Celestial Convergence',
                    cost: '12 WP',
                    desc: 'Unleashes an ancient First Vigil starlight wave across every living enemy.',
                  },
                  {
                    name: '★ Twilight Convergence',
                    cost: '18 WP',
                    desc: 'Lv. 18 Pinnacle: Calls converging starlight pillars across all foes, cracking DEF (-18%), weakening ATK, and granting +16 Resolve.',
                    accent: '#4a5aa8',
                  },
                  {
                    name: '★ Astral Remnant (Toggle)',
                    cost: '0 WP • Anytime',
                    desc: 'Awakens Sullivan\'s Astral Remnant form (+ATK, +SPD, empowered starlight skills, and an Astral AoE burst).',
                    accent: '#4a5aa8',
                  }
                );
              } else {
                knownSkills.push(
                  {
                    name: 'Veiled Resonance',
                    cost: '0 WP',
                    desc: 'Indigo starlight strike that channels Veiled resonance and builds Resolve. Empowered while transformed.',
                  },
                  {
                    name: 'Memory Drain',
                    cost: '0 WP',
                    desc: 'Draws memory tendrils from the target, dealing twilight damage, restoring +12 WP (+18 WP transformed), and inflicting Drained.',
                  },
                  {
                    name: 'Echo Veil',
                    cost: '10 WP',
                    desc: 'Shrouds the Hearthguard in resonant indigo light, reducing incoming damage for 3 turns (4 turns + party heal while transformed).',
                  },
                  {
                    name: 'Starlight Infusion',
                    cost: '8 WP',
                    desc: 'Infuses allies with twilight starlight, restoring WP and SP (plus HP while transformed).',
                },
                {
                  name: '✦ Veiled Sovereign',
                  cost: 'Toggle (7 WP/t)',
                  desc: 'Awakens Sullivan\'s indigo Veiled form, boosting attack, speed, and empowering all skills.',
                  accent: 'surge',
                },
                {
                  name: '★ Eclipse of a Thousand Echoes',
                  cost: '100% Resolve',
                  desc: 'Sullivan\'s Resolve Surge: engulfs all foes in blinding indigo twilight, dealing heavy AoE damage, inflicting Drained, and raising Echo Veil.',
                  accent: 'surge',
                }
              );
              }
            } else if (memberId === 'path') {
              knownSkills.push(
                {
                  name: 'Double Feint',
                  cost: '0 SP',
                  desc: 'Crisp twin-rapier strike dealing physical damage and building +6 SP. Empowered with crimson force while transformed.',
                },
                {
                  name: 'Crimson Flourish',
                  cost: '14 SP',
                  desc: 'Blazing multi-hit twin-rapier barrage that pierces enemy defenses.',
                },
                {
                  name: 'Hearthguard Rally',
                  cost: '10 WP',
                  desc: 'Rallies the Hearthguard, restoring party HP and SP (grants Echo Veil and Resolve while transformed).',
                },
                {
                  name: '✦ Crimson Duelist',
                  cost: 'Toggle (7 WP/t)',
                  desc: 'Unleashes Pemberton\'s crimson-veiled duelist form, boosting attack, speed, and empowering his skills.',
                  accent: 'surge',
                },
                {
                  name: '★ Tempest Flurry',
                  cost: '100% Resolve',
                  desc: 'Pemberton\'s Resolve Surge: unleashes a blinding twin-rapier barrage that carves through enemy defenses.',
                  accent: 'surge',
                }
              );
            } else {
              knownSkills.push(
                {
                  name: 'Twin Flintlock Shot',
                  cost: '0 SP',
                  desc: 'Crisp dual-pistol double-tap dealing reliable damage and building +6 SP.',
                },
                {
                  name: 'Gilded Crossfire',
                  cost: '14 SP',
                  desc: 'Sweeping dual-pistol volley that strikes every foe on the field.',
                },
                {
                  name: "Matriarch's Poise",
                  cost: '10 WP',
                  desc: 'Steadies the party with aristocratic resolve, restoring HP, WP, and SP across all allies.',
                },
                {
                  name: '★ Sovereign Crossfire',
                  cost: '100% Resolve',
                  desc: 'Lady Llew\'s Resolve Surge: unleashes a dazzling six-shot dual-pistol fusillade that pierces enemy guard.',
                  accent: 'surge',
                }
              );
            }
          } else if (gameStore.isLlewPartyActive()) {
            if (memberId === 'brent') {
              const pemMelee = gameStore.getLlewSkillSpec('llew_pem_melee');
              const pemMorale = gameStore.getLlewSkillSpec('llew_pem_morale');
              const pemBanner = gameStore.getLlewSkillSpec('llew_pem_banner');
              knownSkills.push(
                {
                  name: 'Double Feint',
                  cost: '0 SP',
                  desc: 'Crisp dual-rapier thrust dealing physical damage and building +6 SP.',
                },
                {
                  name: pemMelee.shortTitle,
                  cost: `${pemMelee.costAmount} SP`,
                  desc: pemMelee.description,
                },
                {
                  name: pemMorale.shortTitle,
                  cost: `${pemMorale.costAmount} WP`,
                  desc: pemMorale.description,
                }
              );
              if (gameStore.isLlewSkillUnlocked('llew_pem_banner')) {
                knownSkills.push({
                  name: pemBanner.shortTitle,
                  cost: `${pemBanner.costAmount} WP`,
                  desc: pemBanner.description,
                });
              }
              knownSkills.push(
                {
                  name: '★ Mark the Opening',
                  cost: '6 WP',
                  desc: 'Contribute Twin Rapier Opening to the active Brotherhood Chain (persists across rounds).',
                },
                {
                  name: '★ Command the Finish',
                  cost: '≥1 Ally Ready',
                  desc: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.',
                },
                {
                  name: '✦ Tempest Flurry',
                  cost: '100% Resolve',
                  desc: 'Unleashes a blinding four-strike Dual Rapier barrage that shreds enemy defenses.',
                  accent: '#a44a1c',
                }
              );
            } else if (memberId === 'path') {
              const orionMelee = gameStore.getLlewSkillSpec('llew_orion_melee');
              const orionSurge = gameStore.getLlewSkillSpec('llew_orion_second_wind');
              knownSkills.push(
                {
                  name: 'War Axe Chop',
                  cost: '0 SP',
                  desc: 'Heavy iron war-axe chop dealing physical damage and building +6 SP.',
                },
                {
                  name: orionMelee.shortTitle,
                  cost: `${orionMelee.costAmount} SP`,
                  desc: orionMelee.description,
                },
                {
                  name: orionSurge.shortTitle,
                  cost: `${orionSurge.costAmount} WP`,
                  desc: orionSurge.description,
                },
                {
                  name: '★ Brace the Line',
                  cost: '6 WP',
                  desc: 'Contribute War-Axe Anchor to the active Brotherhood Chain (persists across rounds).',
                },
                {
                  name: '★ Shatter Together',
                  cost: '≥1 Ally Ready',
                  desc: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.',
                },
                {
                  name: '✦ Shatter-Cleaver Surge',
                  cost: '100% Resolve',
                  desc: 'Channels full Resolve into a crushing War Axe cleave that ignores half of enemy DEF.',
                  accent: '#8c5a2b',
                }
              );
            } else {
              const hawkeMelee = gameStore.getLlewSkillSpec('llew_hawke_melee');
              const hawkeGrit = gameStore.getLlewSkillSpec('llew_hawke_grit');
              knownSkills.push(
                {
                  name: 'Greatsword Sweep',
                  cost: '0 SP',
                  desc: 'Wide, balanced two-handed greatsword arc dealing physical damage and building +6 SP.',
                },
                {
                  name: hawkeMelee.shortTitle,
                  cost: `${hawkeMelee.costAmount} SP`,
                  desc: hawkeMelee.description,
                },
                {
                  name: hawkeGrit.shortTitle,
                  cost: `${hawkeGrit.costAmount} WP`,
                  desc: hawkeGrit.description,
                },
                {
                  name: 'Novice Field Alchemy',
                  cost: 'Passive',
                  desc: 'The only Llew brother capable of brewing potions and imbuing weapons.',
                },
                {
                  name: '★ Slip the Flank',
                  cost: '6 WP',
                  desc: 'Contribute Greatsword Vanguard to the active Brotherhood Chain (persists across rounds).',
                },
                {
                  name: '★ Spring the Trap',
                  cost: '≥1 Ally Ready',
                  desc: 'Execute the active Brotherhood Chain with a synchronized 2- or 3-brother finisher.',
                },
                {
                  name: '✦ Aegis Breaker',
                  cost: '100% Resolve',
                  desc: 'Delivers a sweeping Greatsword shockwave that deals heavy damage and bolsters ally DEF.',
                  accent: '#48488c',
                }
              );
            }
          } else if (memberId === 'brent') {
            const brentJob = gameStore.getActiveAdvancedJob('brent');
            const isCD = brentJob?.id === 'crimson_duelist';
            const brentMpPen = gameStore.getMemberRelicEffects('brent').mpCostPenalty;
            const spDisc = isCD ? 2 : 0;
            const lungeSpec =
              SILVER_LUNGE_UPGRADES[Math.max(0, Math.min(SILVER_LUNGE_UPGRADES.length - 1, gameStore.silverLungeRank ?? 0))];
            const lungeSp = Math.max(4, 8 - spDisc);
            knownSkills.push(
              {
                name: 'Strike',
                cost: '0 SP',
                desc: isCD
                  ? 'Swift rapier thrust dealing physical damage, restoring +8 SP with +12% Crit chance.'
                  : 'Crisp rapier thrust dealing physical damage and restoring +6 SP.',
              },
              {
                name: lungeSpec.shortTitle,
                cost: `${lungeSp} SP`,
                desc: lungeSpec.description,
              }
            );
            const learnedUpgradedWards = HUNTER_WARD_ARTS.filter(
              (art) => gameStore.learnedHunterWards.has(art.id) && art.id !== 'ward_thorns' && art.id !== 'ward_banish'
            );
            const bestWard = learnedUpgradedWards[learnedUpgradedWards.length - 1] ?? null;
            if (bestWard) {
              knownSkills.push({
                name: bestWard.name,
                cost: `${bestWard.mpCost + brentMpPen} WP`,
                desc: bestWard.description,
              });
            } else {
              knownSkills.push({
                name: 'Hunter Ward',
                cost: `${6 + brentMpPen} WP`,
                desc: 'Inscribes an Ember Hunter Ward for 3 turns, cutting incoming foe damage by 35% and reflecting ~10% ember damage.',
              });
            }
            for (const art of HUNTER_WARD_ARTS) {
              if ((art.id === 'ward_thorns' || art.id === 'ward_banish') && gameStore.learnedHunterWards.has(art.id)) {
                knownSkills.push({
                  name: art.name,
                  cost: `${Math.max(4, art.mpCost - spDisc)} SP`,
                  desc: art.description,
                });
              }
            }
            if (brentJob) {
              const jCost =
                brentJob.skillCostType === 'sp'
                  ? `${Math.max(4, brentJob.skillCost - spDisc)} SP`
                  : `${brentJob.skillCost + brentMpPen} WP`;
              knownSkills.push({
                name: `★ ${brentJob.skillName}`,
                cost: jCost,
                desc: brentJob.skillDescription,
                accent: brentJob.badgeColor,
              });
            }
            knownSkills.push({
              name: `✦ ${RESOLVE_SURGE_INFO.brent.name}`,
              cost: '100% Resolve',
              desc: RESOLVE_SURGE_INFO.brent.description,
              accent: '#a44a1c',
            });
          } else if (memberId === 'path') {
            const pathJob = gameStore.getActiveAdvancedJob('path');
            const isHA = pathJob?.id === 'hearth_alchemist';
            const pathMpPen = gameStore.getMemberRelicEffects('path').mpCostPenalty;
            const healDisc = isHA ? 2 : 0;
            const mendCost = Math.max(3, 6 - healDisc) + pathMpPen;
            const sootheCost = Math.max(3, 10 - healDisc) + pathMpPen;
            knownSkills.push({
              name: 'Battle Staff Strike',
              cost: '0 SP',
              desc: 'Sturdy oak staff strike dealing physical damage and restoring +6 SP.',
            });
            if (c.level >= PATH_CORE_SKILL_UNLOCKS.oakbreaker) {
              const oakSpec = gameStore.getOakbreakerSpec();
              knownSkills.push({
                name: oakSpec.title,
                cost: `${oakSpec.spCost} SP`,
                desc: oakSpec.description,
              });
            }
            knownSkills.push({
              name: 'Gentle Mend',
              cost: `${mendCost} WP`,
              desc: `Channels warm healing light into a chosen ally (+${Math.round(c.healPower * (isHA ? 1.25 : 1))} HP), or revives a fallen ally.`,
            });
            if (c.level >= PATH_CORE_SKILL_UNLOCKS.soothe) {
              knownSkills.push({
                name: 'Soothing Aura',
                cost: `${sootheCost} WP`,
                desc: 'Heals the entire party and weaves a calming aura that softens incoming enemy strikes.',
              });
            }
            for (const sp of PATH_HOLY_SPELLS) {
              const unlocked =
                c.level >= sp.unlockLevel ||
                Boolean(sp.unlockSpellbookId && gameStore.recoveredSpellbooks.has(sp.unlockSpellbookId));
              if (unlocked) {
                knownSkills.push({
                  name: sp.name,
                  cost: `${sp.mpCost + pathMpPen} WP`,
                  desc: sp.description,
                });
              }
            }
            if (pathJob) {
              const jCost = `${Math.max(3, pathJob.skillCost - (isHA ? healDisc : 0)) + pathMpPen} WP`;
              knownSkills.push({
                name: `★ ${pathJob.skillName}`,
                cost: jCost,
                desc: pathJob.skillDescription,
                accent: pathJob.badgeColor,
              });
            }
            knownSkills.push({
              name: `✦ ${RESOLVE_SURGE_INFO.path.name}`,
              cost: '100% Resolve',
              desc: RESOLVE_SURGE_INFO.path.description,
              accent: '#2c6b48',
            });
          } else if (isNickMember) {
            knownSkills.push(
              {
                name: 'Fatespun Reap',
                cost: '0 Cost',
                desc: 'Sweeps his rune-etched war scythe for heavy damage and weakens the foe\'s attack power.',
              },
              {
                name: 'Astral Arcana',
                cost: '0 Cost',
                desc: 'Spins the Fatespun Wheel—tap SPACE up to 3 times inside the golden arc to empower an astral blast.',
              },
              {
                name: 'Draw of the Star',
                cost: '0 Cost',
                desc: 'Flips a protective Fatespun card, striking with astral fire while weaving a golden ward that reduces foe ATK.',
              },
              {
                name: 'Draw of the Swift',
                cost: '0 Cost',
                desc: 'Restores +45 SP and +16 WP to party members while granting Haste (2 turns of double actions).',
              },
              {
                name: '✦ Turn of the Wheel',
                cost: '100% Resolve',
                desc: 'Draws a Fatespun card from Nick\'s deck for a powerful party buff or strike, with a rare chance at Astral Cataclysm.',
                accent: '#9a5b16',
              }
            );
          } else if (gameStore.sullivanStarlightUnlocked) {
            knownSkills.push(
              {
                name: 'Astral Pulse',
                cost: '0 WP',
                desc: 'Strikes with radiant starlight, weakens foe ATK (-25% for 2t), and restores +10 WP & +6 HP to Sullivan.',
              },
              {
                name: 'Starlight Veil',
                cost: '8 WP',
                desc: 'Strikes with luminous starlight and wraps the party in a protective astral veil that cuts enemy damage by 25%.',
              },
              {
                name: 'Astral Infusion',
                cost: '6 WP',
                desc: 'Channels pure starlight into a chosen ally to restore +32 WP (+48 WP when Astral-awakened).',
              },
              {
                name: 'Radiant Surge',
                cost: '6 WP',
                desc: 'Weaves luminous starlight vigor into a chosen ally to restore +28 SP (+42 SP when Astral-awakened).',
              },
              {
                name: 'Celestial Convergence',
                cost: '10 WP',
                desc: 'Unleashes a piercing surge of condensed starlight that cuts cleanly through enemy defenses.',
              },
              {
                name: '✦ Astral Remnant',
                cost: '0 WP',
                desc: 'Awakens Sullivan\'s Astral Remnant form (+55% skill power, -30% incoming damage) bathed in Morwen\'s starlight.',
                accent: '#4a5aa8',
              }
            );
            knownSkills.push({
              name: `✦ ${RESOLVE_SURGE_INFO.sullivan.name}`,
              cost: '100% Resolve',
              desc: RESOLVE_SURGE_INFO.sullivan.description,
              accent: '#4a5aa8',
            });
          } else {
            knownSkills.push(
              {
                name: 'Memory Drain',
                cost: '0 WP',
                desc: 'Deals mystic damage, applies Drained (-25% foe ATK for 2t), and restores +10 WP & +6 HP to Sullivan.',
              },
              {
                name: 'Echo Veil',
                cost: '8 WP',
                desc: 'Strikes with twilight resonance and wraps the party in an Echo Veil that cuts enemy damage by 25%.',
              },
              {
                name: 'Echo Share',
                cost: '6 WP',
                desc: 'Channels twilight resonance into a chosen ally (Brent or Path) to restore +32 WP (+48 WP when Veiled).',
              },
              {
                name: 'Vigor Share',
                cost: '6 WP',
                desc: 'Weaves twilight vigor into a chosen ally (Brent or Path) to restore +28 SP (+42 SP when Veiled).',
              },
              {
                name: 'Spectral Resonance',
                cost: '10 WP',
                desc: 'Unleashes a heavy piercing mystic echo that cuts cleanly through enemy defenses.',
              }
            );
            if (gameStore.sullivanVeiledUnlocked) {
              knownSkills.push({
                name: '✦ Unveil Form',
                cost: '0 WP',
                desc: 'Transforms Sullivan into his Veiled Remnant form (+55% skill power, -30% incoming damage) once ≤40% HP or after Memory Drain.',
                accent: '#48488c',
              });
            }
            knownSkills.push({
              name: `✦ ${RESOLVE_SURGE_INFO.sullivan.name}`,
              cost: '100% Resolve',
              desc: RESOLVE_SURGE_INFO.sullivan.description,
              accent: '#48488c',
            });
          }

          return `
        <div>
          <div class="ql-section-title">Known Skills (${knownSkills.length})</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:7px;">
            ${knownSkills
              .map(
                (sk) => `
              <div style="padding:7px 9px;border-radius:8px;border:1.5px solid ${sk.accent ? `${sk.accent}66` : 'rgba(110,74,38,0.3)'};background:linear-gradient(175deg,rgba(255,250,236,0.92),rgba(242,230,202,0.88));box-shadow:inset 0 1px 0 rgba(255,255,255,0.55);">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px;">
                  <strong style="font-family:'MedievalSharp',Georgia,serif;font-size:12.5px;color:${sk.accent ?? '#2e1a0c'};line-height:1.15;">${sk.name}</strong>
                  <span style="flex-shrink:0;padding:1px 6px;border-radius:999px;background:${sk.accent ?? 'rgba(107,69,34,0.14)'};color:${sk.accent ? '#fffaf0' : '#5b3818'};font-size:10px;font-weight:700;white-space:nowrap;">${sk.cost}</span>
                </div>
                <div style="font-size:11px;line-height:1.34;color:#422c19;">${sk.desc}</div>
              </div>`
              )
              .join('')}
          </div>
        </div>
          `;
        })()}
      </div>
    `;

    const portraitMount = this.statusPageContent.querySelector('#status-portrait-mount');
    if (portraitMount) {
      portraitMount.appendChild(createPortraitImg(profile.portraitSrc, profile.name));
    }

    const tarotThumbMount = this.statusPageContent.querySelector('#status-tarot-thumb-mount');
    if (tarotThumbMount && gameStore.activeTarotPerk) {
      const cardDef = TAROT_CARDS.find((card) => card.id === gameStore.activeTarotPerk?.cardId);
      const resolvedSrc = cardDef?.imageSrc ?? gameStore.activeTarotPerk.imageSrc;
      const tarotImg = createPortraitImg(resolvedSrc, gameStore.activeTarotPerk.name);
      tarotImg.className = 'status-tarot-thumb';
      tarotThumbMount.appendChild(tarotImg);
    }

    const btnAutoEquip = this.statusPageContent.querySelector<HTMLButtonElement>('#btn-auto-equip-member');
    if (btnAutoEquip) {
      btnAutoEquip.addEventListener('click', () => {
        audioManager.playSfx('click');
        const res = gameStore.autoEquipMember(memberId);
        if (res.changed) {
          const equippedParts: string[] = [];
          if (res.weaponName) equippedParts.push(res.weaponName);
          if (res.trinketName) equippedParts.push(res.trinketName);
          if (res.clockworkName) equippedParts.push(res.clockworkName);
          this.autoEquipFeedback = {
            member: memberId,
            text: `✦ Equipped best available gear: ${equippedParts.join(' & ')}`,
          };
        } else {
          this.autoEquipFeedback = {
            member: memberId,
            text: 'Already wearing the best available unequipped gear.',
          };
        }
        this.renderPartyMenu();
      });
    }

    const mountPortraitEl = this.statusPageContent.querySelector('#status-mount-portrait');
    if (mountPortraitEl && memberMount && mountVisuals) {
      const mountPortraitSrc =
        memberMount.coat === 'barley'
          ? 'assets/sprites/portrait_barley_horse.png'
          : memberMount.coat === 'sovereign' || memberMount.uid === 'mount_llew_sovereign'
            ? 'assets/sprites/portrait_sovereign_steed.jpg'
            : memberMount.coat === 'ironwood' || memberMount.uid === 'mount_llew_ironwood'
              ? 'assets/sprites/portrait_ironwood_warhorse.jpg'
              : memberMount.coat === 'cinder' || memberMount.uid === 'mount_llew_cinder'
                ? 'assets/sprites/portrait_cinder_courser.jpg'
                : `assets/sprites/${mountVisuals.textureKey}.png`;
      const mountImg = createPortraitImg(mountPortraitSrc, memberMount.name);
      mountImg.style.width = '100%';
      mountImg.style.height = '100%';
      mountImg.style.objectFit = 'contain';
      mountImg.style.padding = '3px';
      mountPortraitEl.appendChild(mountImg);
    }

    const btnMountGroom = this.statusPageContent.querySelector<HTMLButtonElement>('#btn-mount-groom');
    if (btnMountGroom && memberMount) {
      btnMountGroom.addEventListener('click', () => {
        const res = gameStore.careForPartyMount(memberId, 'groom');
        if (!res.ok) {
          audioManager.playSfx('click');
          this.showHorseBondToast(res.reason ?? 'Cannot groom right now.', undefined, 2200);
          return;
        }
        audioManager.playSfx('horse_nicker');
        if (!res.leveledUp && res.bond) {
          this.showHorseBondToast(
            `✦ Brushed ${memberMount.name}'s Coat (+${res.bondGain} Bond)`,
            `Bond Lv. ${res.bond.level}: ${res.bond.tierName} (${res.bond.nextThreshold !== null ? `${res.bond.points}/${res.bond.nextThreshold}` : 'MAX'})`,
            2400
          );
        }
        this.renderPartyMenu();
      });
    }

    const btnMountFeed = this.statusPageContent.querySelector<HTMLButtonElement>('#btn-mount-feed');
    if (btnMountFeed && memberMount) {
      btnMountFeed.addEventListener('click', () => {
        const res = gameStore.careForPartyMount(memberId, 'feed');
        if (!res.ok) {
          audioManager.playSfx('click');
          this.showHorseBondToast(res.reason ?? 'Not enough coin.', undefined, 2400);
          return;
        }
        audioManager.playSfx('horse_nicker');
        if (!res.leveledUp && res.bond) {
          this.showHorseBondToast(
            `✦ Fed ${memberMount.name} Oats & Crisp Apples (+${res.bondGain} Bond)`,
            `Bond Lv. ${res.bond.level}: ${res.bond.tierName} (${res.bond.nextThreshold !== null ? `${res.bond.points}/${res.bond.nextThreshold}` : 'MAX'})`,
            2500
          );
        }
        this.renderPartyMenu();
      });
    }

    this.statusPageContent.querySelectorAll<HTMLButtonElement>('.btn-mount-swap').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.targetMember as PartyMemberId | undefined;
        if (!target) return;
        audioManager.playSfx('horse_nicker');
        this.pendingReleaseMountMember = null;
        gameStore.swapMounts(memberId, target);
        this.renderPartyMenu();
      });
    });

    const btnMountRelease = this.statusPageContent.querySelector('#btn-mount-release');
    if (btnMountRelease) {
      btnMountRelease.addEventListener('click', () => {
        audioManager.playSfx('click');
        this.pendingReleaseMountMember = memberId;
        this.renderPartyMenu();
      });
    }

    const btnMountReleaseCancel = this.statusPageContent.querySelector('#btn-mount-release-cancel');
    if (btnMountReleaseCancel) {
      btnMountReleaseCancel.addEventListener('click', () => {
        audioManager.playSfx('click');
        this.pendingReleaseMountMember = null;
        this.renderPartyMenu();
      });
    }

    const btnMountReleaseConfirm = this.statusPageContent.querySelector('#btn-mount-release-confirm');
    if (btnMountReleaseConfirm) {
      btnMountReleaseConfirm.addEventListener('click', () => {
        audioManager.playSfx('horse_nicker');
        this.pendingReleaseMountMember = null;
        gameStore.releaseMount(memberId);
        this.renderPartyMenu();
      });
    }

    const btnUnequipTrinket = this.statusPageContent.querySelector('#btn-unequip-trinket');
    if (btnUnequipTrinket) {
      btnUnequipTrinket.addEventListener('click', () => {
        audioManager.playSfx('click');
        gameStore.unequipTrinket(memberId);
      });
    }

    const btnUnequipClockwork = this.statusPageContent.querySelector('#btn-unequip-clockwork-trinket');
    if (btnUnequipClockwork) {
      btnUnequipClockwork.addEventListener('click', () => {
        audioManager.playSfx('click');
        gameStore.unequipClockworkTrinket(memberId);
      });
    }

    const gearListEl = this.statusPageContent.querySelector('#status-gear-list');
    if (gearListEl) {
      const compatibleOwned = EQUIPMENT_ITEMS.filter(
        (it) => gameStore.ownedEquipment.has(it.id) && gameStore.canActivePartySlotEquipItem(memberId, it)
      );
      // Sort weapons first, then trinkets, then clockwork trinkets
      const slotRank = (s: string) => (s === 'weapon' ? 0 : s === 'trinket' ? 1 : 2);
      compatibleOwned.sort((a, b) => {
        const slotDiff = slotRank(a.slot) - slotRank(b.slot);
        if (slotDiff !== 0) return slotDiff;
        return (b.isLegendary ? 1 : 0) - (a.isLegendary ? 1 : 0);
      });

      let hasSwappableOption = false;
      for (const item of compatibleOwned) {
        const holder = gameStore.isItemEquipped(item.id);
        const equippedHere = holder === memberId;
        if (!equippedHere) hasSwappableOption = true;

        const card = document.createElement('div');
        card.className = `status-gear-card${equippedHere ? ' equipped' : ''}${item.isLegendary ? ' is-legendary' : ''}`;

        const info = document.createElement('div');
        info.className = 'status-gear-info';

        const head = document.createElement('div');
        head.className = 'status-gear-head';
        const nameSpan = document.createElement('span');
        nameSpan.className = 'status-gear-name';
        nameSpan.textContent = item.name;
        const slotTag = document.createElement('span');
        slotTag.className = 'status-gear-slot-tag';
        slotTag.textContent =
          item.slot === 'weapon' ? 'Weapon' : item.slot === 'clockwork_trinket' ? '⚙ Clockwork' : 'Trinket';
        head.appendChild(nameSpan);
        head.appendChild(slotTag);
        if (item.isLegendary) {
          const legTag = document.createElement('span');
          legTag.className = 'status-legendary-tag';
          legTag.textContent = '★ Legendary';
          head.appendChild(legTag);
        }
        if (item.isCursed) {
          const cursedTag = document.createElement('span');
          cursedTag.className = 'status-cursed-tag';
          cursedTag.textContent = 'Cursed';
          head.appendChild(cursedTag);
        }
        const itemImbue = item.slot === 'weapon' ? gameStore.getWeaponImbue(item.id) : null;
        if (itemImbue) {
          const imbueTag = document.createElement('span');
          imbueTag.style.cssText = `display:inline-block;padding:1px 7px;border-radius:999px;background:${itemImbue.badgeColor};color:#fff7e8;font-size:10px;font-weight:700;letter-spacing:0.03em;`;
          imbueTag.textContent = `✦ ${itemImbue.name} (${itemImbue.elementLabel})`;
          head.appendChild(imbueTag);
        }
        const bonusSpan = document.createElement('span');
        bonusSpan.className = `status-equip-bonus theme-${profile.themeClass}`;
        bonusSpan.textContent = formatGearBonuses(item);
        head.appendChild(bonusSpan);

        const desc = document.createElement('div');
        desc.className = 'status-equip-desc';
        desc.textContent = itemImbue
          ? `${item.description} Imbued: ${itemImbue.effectSummary}.`
          : item.description;

        info.appendChild(head);
        info.appendChild(desc);

        const actions = document.createElement('div');
        actions.className = 'status-gear-actions';

        if (equippedHere) {
          const badge = document.createElement('span');
          badge.className = 'ql-badge done';
          badge.textContent = 'Equipped';
          actions.appendChild(badge);
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'status-gear-btn primary';
          btn.textContent = holder ? `Swap (${memberDisplayName(holder)})` : 'Equip';
          btn.addEventListener('click', () => {
            audioManager.playSfx('click');
            gameStore.equipItem(memberId, item.id);
          });
          actions.appendChild(btn);
        }

        card.appendChild(info);
        card.appendChild(actions);
        gearListEl.appendChild(card);
      }

      if (!hasSwappableOption) {
        const hint = document.createElement('div');
        hint.className = 'status-gear-hint';
        hint.textContent = 'Discover stronger weapons and trinkets in dungeons, crypts, and caches across Teyrnas.';
        gearListEl.appendChild(hint);
      }
    }

    // 3. Shared party supplies footer
    const ing = gameStore.ingredients;
    const mealTag = gameStore.activeMealBuff
      ? ` • Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft}b)`
      : '';
    const tarotTag = gameStore.activeTarotPerk
      ? ` • Fatespun: ${gameStore.activeTarotPerk.name} (${gameStore.activeTarotPerk.battlesLeft}b)`
      : '';
    this.menuPartyFooter.innerHTML = `
      <span>Coin: ${s.coin} • Dusk Marks: ${s.monsterCoins ?? 0} • Cordials: ${s.potions}${mealTag}${tarotTag}</span>
      <span>Forage: ${ing.moonleaf} Herbs, ${ing.mushroom} Shrooms, ${ing.briarberry} Berries • Relics: ${gameStore.collectedRelics.size}/${OVERWORLD_RELICS.length}</span>
      <span>← / → Switch Character • Esc / M Close</span>
    `;
  }

  private openTarotModal(): void {
    if (!this.tarotModal || !this.tarotCardsGrid) return;
    this.closeDialogue();
    this.closeQuestLog();
    this.closePartyMenu();
    this.hideWalkingBanter();

    // Shuffle the 6-card storybook deck and deal 3 distinct cards
    const deck = [...TAROT_CARDS];
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = deck[i];
      deck[i] = deck[j];
      deck[j] = tmp;
    }
    this.tarotDrawnCards = deck.slice(0, 3);
    this.tarotPicked = false;
    this.tarotModalOpen = true;

    if (this.tarotFeePill) {
      this.tarotFeePill.textContent = `Fee: ${TAROT_READING_COST} Coin (Have ${gameStore.stats.coin})`;
    }
    if (this.tarotSubtitle) {
      this.tarotSubtitle.textContent =
        'Madame Vespera fans three gilded Fatespun Cards across the candlelit cloth for Brent and his companions. Choose one omen to bind its passive blessing.';
    }
    if (this.tarotResultBanner) {
      this.tarotResultBanner.textContent =
        'Select one of the three drawn Fatespun Cards to seal the party\'s omen for 5 battles.';
    }
    if (this.btnCloseTarot) {
      this.btnCloseTarot.textContent = 'Step Back';
    }

    this.renderTarotCards();
    this.tarotModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeTarotModal(): void {
    if (!this.tarotModalOpen) return;
    this.tarotModalOpen = false;
    this.tarotModal?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', this.dialogueOpen || this.partyMenuOpen || this.questLogOpen || this.worldMapOpen);
  }

  private renderTarotCards(selectedId?: string): void {
    if (!this.tarotCardsGrid) return;
    this.tarotCardsGrid.innerHTML = '';

    for (const card of this.tarotDrawnCards) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tarot-card-choice';
      if (this.tarotPicked) {
        btn.disabled = true;
        if (card.id === selectedId) {
          btn.classList.add('selected');
        } else {
          btn.classList.add('dimmed');
        }
      }

      const artWrap = document.createElement('div');
      artWrap.className = 'tarot-card-art-wrap';
      const img = document.createElement('img');
      img.src = card.imageSrc;
      img.alt = `${card.roman}. ${card.name}`;
      artWrap.appendChild(img);

      const copyWrap = document.createElement('div');
      copyWrap.style.display = 'flex';
      copyWrap.style.flexDirection = 'column';
      copyWrap.style.flex = '1 1 auto';
      copyWrap.style.minWidth = '0';
      copyWrap.style.width = '100%';

      const title = document.createElement('div');
      title.className = 'tarot-card-name';
      title.textContent = `${card.roman}. ${card.name}`;

      const aspect = document.createElement('div');
      aspect.className = 'tarot-card-aspect';
      aspect.textContent = card.aspect;

      const omen = document.createElement('div');
      omen.className = 'tarot-card-omen';
      omen.textContent = card.omen;

      const badge = document.createElement('div');
      badge.className = 'tarot-card-perk-badge';
      badge.textContent = `✦ ${card.perkSummary}`;

      copyWrap.appendChild(title);
      copyWrap.appendChild(aspect);
      copyWrap.appendChild(omen);
      copyWrap.appendChild(badge);

      btn.appendChild(artWrap);
      btn.appendChild(copyWrap);

      btn.addEventListener('click', () => {
        if (this.tarotPicked) return;
        const applied = gameStore.applyTarotReading(card.id, TAROT_READING_COST);
        if (!applied) {
          audioManager.playSfx('click');
          if (this.tarotResultBanner) {
            this.tarotResultBanner.textContent = `The party needs ${TAROT_READING_COST} Coin to bind this reading.`;
          }
          return;
        }
        this.tarotPicked = true;
        audioManager.playTarotChime();
        if (this.tarotFeePill) {
          this.tarotFeePill.textContent = `Party Coin: ${gameStore.stats.coin}`;
        }
        if (this.tarotResultBanner) {
          this.tarotResultBanner.textContent = `✦ Fatespun Omen Bound: ${applied.roman}. ${applied.name} — ${applied.perkSummary} now guides Brent and the party!`;
        }
        if (this.btnCloseTarot) {
          this.btnCloseTarot.textContent = 'Return to Briarhollow';
        }
        this.renderTarotCards(card.id);
      });

      this.tarotCardsGrid.appendChild(btn);
    }
  }

  private openCurioShopModal(
    mode: 'dusk' | 'southern_road' | 'garret' | 'nick' | 'salted_anchor' = 'dusk',
    initialTab: 'all' | 'cursed_relic' | 'rare_trinket' | 'consumable' | 'sell' | 'buyback' = 'all'
  ): void {
    if (!this.curioShopModal || !this.curioGrid) return;
    this.closeDialogue();
    this.closeQuestLog();
    this.closePartyMenu();
    this.hideWalkingBanter();

    this.curioShopMode = mode;
    this.curioShopOpen = true;
    const effectiveTab = mode === 'salted_anchor' ? 'sell' : initialTab;
    this.curioShopTab = effectiveTab;
    this.shopSellQuantities = {};
    this.shopBuybackList = [];
    const titleEl = this.curioShopModal.querySelector<HTMLElement>('.curio-title');
    const subEl = this.curioShopModal.querySelector<HTMLElement>('.curio-subtitle');
    if (titleEl) {
      titleEl.textContent =
        mode === 'salted_anchor'
          ? 'The Salted Anchor • Tavern Counter'
          : mode === 'garret'
            ? "Quartermaster Garret's Supply Tent"
            : mode === 'nick'
              ? "Nick's Merchant Wagon"
              : mode === 'southern_road'
                ? "Sable's Southern Curio Cart"
                : "Sable's Curio Cart";
    }
    if (subEl) {
      subEl.textContent =
        mode === 'salted_anchor'
          ? 'Sell unneeded gear, curios, herbs, and fresh catch to the Tavern Keeper for fair Saltport Harbor coin.'
          : mode === 'garret'
            ? 'Hunter Base Camp provisions, sturdy field gear, and fair coin trade for traveling Hunters.'
            : mode === 'nick'
              ? 'Traveling provisions, fresh herbs, road gear, and honest coin for spare packs & catch.'
              : mode === 'southern_road'
                ? 'Rare Southern Road relics traded for Coin, alongside Cursed Relics & Curios traded for Dusk Marks.'
                : 'Cursed relics with sharp tradeoffs, rare trinkets, and road supplies traded solely for Dusk Marks.';
    }
    this.curioTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
      const tab = b.dataset.curioTab;
      b.classList.toggle('active', tab === effectiveTab);
      if (tab === 'all') {
        b.classList.toggle('hidden', mode === 'salted_anchor');
      } else if (tab === 'cursed_relic') {
        b.classList.toggle('hidden', mode === 'garret' || mode === 'nick' || mode === 'salted_anchor');
      } else if (tab === 'rare_trinket') {
        b.classList.toggle('hidden', mode === 'salted_anchor');
        b.textContent = mode === 'garret' ? 'Camp Gear' : mode === 'nick' ? 'Road Gear' : 'Rare Trinkets';
      } else if (tab === 'consumable') {
        b.classList.toggle('hidden', mode === 'salted_anchor');
        b.textContent = mode === 'garret' ? 'Provisions' : mode === 'nick' ? 'Supplies & Herbs' : 'Supplies & Curios';
      } else if (tab === 'sell') {
        b.classList.remove('hidden');
        b.textContent = '🪙 Sell Items';
      } else if (tab === 'buyback') {
        b.classList.add('hidden');
        b.textContent = '↩ Buyback';
      }
    });

    if (this.curioPortraitMount) {
      this.curioPortraitMount.innerHTML = '';
      const img = document.createElement('img');
      img.src =
        mode === 'salted_anchor'
          ? 'assets/portraits/portrait_salted_anchor_keeper.jpg'
          : mode === 'garret'
            ? 'assets/portraits/portrait_hunter_bram.jpg'
            : mode === 'nick'
              ? gameStore.isNickActiveInParty() || gameStore.seenStoryBeats.has('nick_face_reveal_done')
                ? 'assets/sprites/portrait_nick_revealed.png'
                : 'assets/sprites/portrait_nick.png'
              : 'assets/sprites/portrait_sable.png';
      img.alt =
        mode === 'salted_anchor'
          ? 'Salted Anchor Tavern Keeper'
          : mode === 'garret'
            ? 'Quartermaster Garret Calder'
            : mode === 'nick'
              ? 'Nick the Traveling Merchant'
              : 'Sable the Curio-Peddler';
      this.curioPortraitMount.appendChild(img);
    }

    if (this.curioStatusBanner) {
      this.curioStatusBanner.textContent =
        mode === 'garret'
          ? 'Quartermaster Garret Calder — "Grab what you need for the southern hills, Brent. Fair coin, buy or sell."'
          : mode === 'nick'
            ? 'Nick the Traveling Merchant — "Heh-heh! Cordials for sore ribs, herbs for the kettle, road gear, or fair silver for your spare pack!"'
            : mode === 'southern_road'
              ? 'Sable\'s Southern Curio Cart — Trade Coin for Southern Relics, Dusk Marks for Cursed Relics, or sell spare gear.'
              : 'Defeat monsters in battle to earn Dusk Marks, or switch to Sell Items to trade spare gear & supplies for Coin.';
    }

    this.renderCurioShopGrid();
    this.curioShopModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeCurioShopModal(): void {
    if (!this.curioShopOpen) return;
    this.closeShopCompareModal();
    this.curioShopOpen = false;
    this.shopBuybackList = [];
    this.curioShopModal?.classList.add('hidden');
    gameEvents.emit(
      'ui:dialogue-state',
      this.dialogueOpen ||
        this.questLogOpen ||
        this.partyMenuOpen ||
        this.cutsceneOpen ||
        this.worldMapOpen ||
        this.alchemyOpen ||
        this.arenaOpen
    );
  }

  private closeShopCompareModal(): void {
    if (!this.shopCompareOpen) return;
    this.shopCompareOpen = false;
    this.shopCompareModal?.classList.add('hidden');
  }

  private formatEquipmentSlotLabel(item: (typeof EQUIPMENT_ITEMS)[number]): string {
    if (item.slot === 'weapon') {
      const clsMap: Record<string, string> = {
        rapier: 'Weapon • Rapier',
        staff: 'Weapon • Staff',
        censer: 'Weapon • Censer',
        dual_rapiers: 'Weapon • Twin Rapiers',
        war_axe: 'Weapon • War Axe',
        greatsword: 'Weapon • Greatsword',
      };
      return (item.weaponClass && clsMap[item.weaponClass]) || 'Weapon';
    }
    if (item.slot === 'clockwork_trinket') return 'Clockwork Trinket';
    return item.isCursed ? 'Cursed Relic • Trinket' : 'Relic / Trinket';
  }

  private openShopCompareModal(item: (typeof EQUIPMENT_ITEMS)[number], priceText?: string): void {
    if (!this.shopCompareModal || !this.shopCompareStoreBox || !this.shopCompareMembers) return;
    audioManager.playSfx('click');

    // 1. Store Item Summary Box
    const slotLabel = this.formatEquipmentSlotLabel(item);
    const statChips: Array<{ text: string; curse?: boolean }> = [];
    if (item.atkBonus) statChips.push({ text: `${item.atkBonus > 0 ? '+' : ''}${item.atkBonus} ATK`, curse: item.atkBonus < 0 });
    if (item.defBonus) statChips.push({ text: `${item.defBonus > 0 ? '+' : ''}${item.defBonus} DEF`, curse: item.defBonus < 0 });
    if (item.speedBonus) statChips.push({ text: `${item.speedBonus > 0 ? '+' : ''}${item.speedBonus} SPD`, curse: item.speedBonus < 0 });
    if (item.maxHpBonus) statChips.push({ text: `${item.maxHpBonus > 0 ? '+' : ''}${item.maxHpBonus} Max HP`, curse: item.maxHpBonus < 0 });
    if (item.maxMpBonus) statChips.push({ text: `${item.maxMpBonus > 0 ? '+' : ''}${item.maxMpBonus} Max WP`, curse: item.maxMpBonus < 0 });
    if (item.healPowerBonus) statChips.push({ text: `${item.healPowerBonus > 0 ? '+' : ''}${item.healPowerBonus} Heal`, curse: item.healPowerBonus < 0 });
    if (item.resonanceBonus) statChips.push({ text: `${item.resonanceBonus > 0 ? '+' : ''}${item.resonanceBonus} Resonance`, curse: item.resonanceBonus < 0 });
    if (item.resolveGainPct) statChips.push({ text: `${item.resolveGainPct > 0 ? '+' : ''}${item.resolveGainPct}% Resolve`, curse: item.resolveGainPct < 0 });
    if (item.mpCostPenalty) statChips.push({ text: `+${item.mpCostPenalty} WP Skill Cost`, curse: true });
    if (item.clockworkEffectLabel) statChips.push({ text: `⚙ ${item.clockworkEffectLabel}` });

    const chipsHtml =
      statChips.length > 0
        ? statChips.map((c) => `<span class="shop-compare-stat-chip${c.curse ? ' curse' : ''}">${c.text}</span>`).join('')
        : '<span class="shop-compare-stat-chip">Special Effect</span>';

    this.shopCompareStoreBox.innerHTML = `
      <div class="shop-compare-store-top">
        <div class="shop-compare-store-name">${item.name}</div>
        <div style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="curio-item-badge">${slotLabel}</span>
          ${priceText ? `<span class="curio-price-tag">${priceText}</span>` : ''}
        </div>
      </div>
      <div class="shop-compare-stat-row">${chipsHtml}</div>
      ${item.curseNote ? `<div class="curio-item-curse" style="margin-top:2px;">⚠ ${item.curseNote}</div>` : ''}
      <div class="curio-item-desc" style="margin-top:2px;">${item.description}</div>
    `;

    // 2. Party Member Comparisons (supports both B Story and L Story active parties)
    this.shopCompareMembers.innerHTML = '';
    const activeMembers = gameStore.getActivePartyMembers();
    const isLlew = gameStore.isLlewPartyActive();
    const isNickActive = gameStore.isNickActiveInParty();

    const getMemberDisplayInfo = (memberId: PartyMemberId): { name: string; role: string } => {
      if (isLlew) {
        if (memberId === 'brent') return { name: 'Pemberton Llew', role: 'Twin Rapiers' };
        if (memberId === 'path') return { name: 'Orion Llew', role: 'War Axe' };
        return { name: 'Hawke Llew', role: 'Greatsword' };
      }
      if (memberId === 'brent') return { name: 'Brent Branwen', role: 'Witch Hunter • Rapier' };
      if (memberId === 'path') return { name: 'Path Dunning', role: 'Healer • Staff' };
      if (isNickActive) return { name: 'Nick', role: 'Traveling Guardian • Signature Gear' };
      return {
        name: 'Sullivan',
        role: gameStore.sullivanStarlightUnlocked ? 'Astral Remnant • Starlight Censer' : 'Veiled Remnant • Censer',
      };
    };

    const statDefs: Array<{
      label: string;
      get: (it: (typeof EQUIPMENT_ITEMS)[number] | null) => number;
      suffix?: string;
      invertGood?: boolean;
    }> = [
      { label: 'ATK', get: (it) => it?.atkBonus ?? 0 },
      { label: 'DEF', get: (it) => it?.defBonus ?? 0 },
      { label: 'SPD', get: (it) => it?.speedBonus ?? 0 },
      { label: 'HP', get: (it) => it?.maxHpBonus ?? 0 },
      { label: 'WP', get: (it) => it?.maxMpBonus ?? 0 },
      { label: 'Heal', get: (it) => it?.healPowerBonus ?? 0 },
      { label: 'Resonance', get: (it) => it?.resonanceBonus ?? 0 },
      { label: 'Resolve', get: (it) => it?.resolveGainPct ?? 0, suffix: '%' },
      { label: 'WP Cost', get: (it) => it?.mpCostPenalty ?? 0, invertGood: true },
    ];

    for (const memberId of activeMembers) {
      const info = getMemberDisplayInfo(memberId);
      const isNickLocked = memberId === 'sullivan' && isNickActive;
      const canEquip = !isNickLocked && gameStore.canActivePartySlotEquipItem(memberId, item);
      const eqGear = gameStore.equippedGear[memberId];
      const currentItemId =
        item.slot === 'weapon'
          ? eqGear?.weapon ?? null
          : item.slot === 'clockwork_trinket'
            ? eqGear?.clockworkTrinket ?? null
            : eqGear?.trinket ?? null;
      const currentItem = currentItemId ? gameStore.getEquipmentDef(currentItemId) : null;
      const alreadyEquipped = Boolean(currentItem && currentItem.id === item.id);

      const card = document.createElement('div');
      card.className = 'shop-compare-member-card';

      let badgeHtml = '';
      if (isNickLocked) {
        card.classList.add('ineligible');
        badgeHtml = '<span class="shop-compare-badge ineligible">🔒 Gear Locked</span>';
      } else if (!canEquip) {
        card.classList.add('ineligible');
        badgeHtml = '<span class="shop-compare-badge ineligible">✕ Cannot Equip</span>';
      } else if (alreadyEquipped) {
        badgeHtml = '<span class="shop-compare-badge equipped">✓ Equipped</span>';
      } else {
        const newScore = gameStore.scoreEquipmentForMember(memberId, item);
        const oldScore = currentItem ? gameStore.scoreEquipmentForMember(memberId, currentItem) : 0;
        const deltaScore = newScore - oldScore;
        if (deltaScore > 0.5) {
          card.classList.add('upgrade');
          badgeHtml = '<span class="shop-compare-badge upgrade">▲ Upgrade</span>';
        } else if (deltaScore < -0.5) {
          badgeHtml = '<span class="shop-compare-badge downgrade">▼ Downgrade</span>';
        } else {
          badgeHtml = '<span class="shop-compare-badge sidegrade">◆ Sidegrade</span>';
        }
      }

      const equippedLabel = currentItem ? currentItem.name : 'Empty';
      let diffHtml = '';
      if (isNickLocked) {
        diffHtml = '<span class="shop-compare-diff neutral">Nick always fights with his signature gear and cannot swap equipment.</span>';
      } else if (!canEquip) {
        diffHtml = `<span class="shop-compare-diff neutral">${info.name} cannot equip this ${item.slot === 'weapon' ? 'weapon class' : 'item'}.</span>`;
      } else if (alreadyEquipped) {
        diffHtml = '<span class="shop-compare-diff neutral">This exact item is already equipped in this slot.</span>';
      } else {
        const diffs: string[] = [];
        for (const sd of statDefs) {
          const diff = sd.get(item) - sd.get(currentItem);
          if (diff === 0) continue;
          const isGood = sd.invertGood ? diff < 0 : diff > 0;
          const sign = diff > 0 ? '+' : '';
          diffs.push(
            `<span class="shop-compare-diff ${isGood ? 'pos' : 'neg'}">${sd.label} ${sign}${diff}${sd.suffix ?? ''}</span>`
          );
        }
        diffHtml =
          diffs.length > 0
            ? diffs.join('')
            : '<span class="shop-compare-diff neutral">No direct stat change (special effect / slot swap)</span>';
      }

      card.innerHTML = `
        <div class="shop-compare-member-head">
          <div class="shop-compare-member-name">
            <span>${info.name}</span>
            <span style="font-family:Georgia,serif;font-size:11.5px;font-weight:400;color:#684a2d;">(${info.role})</span>
          </div>
          ${badgeHtml}
        </div>
        <div class="shop-compare-equipped-line"><strong>Current ${item.slot === 'weapon' ? 'Weapon' : item.slot === 'clockwork_trinket' ? 'Clockwork Slot' : 'Trinket'}:</strong> ${equippedLabel}</div>
        <div class="shop-compare-diffs">${diffHtml}</div>
      `;
      this.shopCompareMembers.appendChild(card);
    }

    this.shopCompareOpen = true;
    this.shopCompareModal.classList.remove('hidden');
  }

  private recordShopBuyback(entry: {
    key: string;
    kind: 'potions' | 'revival' | 'forage' | 'reagent' | 'equipment';
    itemId: string;
    name: string;
    badge: string;
    desc: string;
    unitPrice: number;
    qty: number;
  }): void {
    if (entry.qty <= 0) return;
    const existing = this.shopBuybackList.find((b) => b.key === entry.key && b.unitPrice === entry.unitPrice);
    if (existing) {
      existing.qty += entry.qty;
    } else {
      this.shopBuybackList.unshift({ ...entry });
    }
    this.syncShopBuybackTabButton();
  }

  private syncShopBuybackTabButton(): void {
    const btn = this.curioTabs?.querySelector<HTMLButtonElement>('[data-curio-tab="buyback"]');
    if (!btn) return;
    const totalCount = this.shopBuybackList.reduce((acc, b) => acc + b.qty, 0);
    btn.classList.toggle('hidden', totalCount <= 0 && this.curioShopTab !== 'buyback');
    btn.textContent = totalCount > 0 ? `↩ Buyback (${totalCount})` : '↩ Buyback';
  }

  private renderUnifiedBuybackTab(): void {
    if (!this.curioGrid) return;
    const coin = gameStore.stats.coin;
    if (this.curioBalancePill) {
      this.curioBalancePill.textContent = `🪙 Coin: ${coin}`;
    }
    this.syncShopBuybackTabButton();
    this.curioGrid.innerHTML = '';

    if (this.shopBuybackList.length === 0) {
      this.curioGrid.innerHTML =
        '<div style="grid-column:1/-1;padding:18px;text-align:center;color:#5c3d1e;font-style:italic;">No items sold during this visit. Items you sell here can be bought back at the exact sale price until you leave the shop.</div>';
      return;
    }

    for (const item of [...this.shopBuybackList]) {
      const card = document.createElement('div');
      card.className = 'curio-item-card';
      card.innerHTML = `
        <div class="curio-item-top">
          <div class="curio-item-name">${item.name}</div>
          <span class="curio-item-badge">Sold ×${item.qty}</span>
        </div>
        <div class="curio-item-desc">${item.desc}</div>
        <div style="font-size:11.5px;color:#5c3a18;margin-top:4px;">Buyback Price: <strong>${item.unitPrice} Coin</strong> each</div>
      `;

      const foot = document.createElement('div');
      foot.className = 'curio-item-footer';
      foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:8px;';

      const doBuyback = (nReq: number) => {
        const n = Math.min(nReq, item.qty);
        if (n <= 0) return;
        const totalCost = n * item.unitPrice;
        if (gameStore.stats.coin < totalCost) {
          audioManager.playSfx('click');
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = `Need ${totalCost} Coin to buy back ×${n} ${item.name} (have ${gameStore.stats.coin}).`;
          }
          return;
        }
        gameStore.stats.coin -= totalCost;
        if (item.kind === 'potions') {
          gameStore.stats.potions += n;
        } else if (item.kind === 'revival') {
          gameStore.stats.revivalTonics = (gameStore.stats.revivalTonics ?? 0) + n;
        } else if (item.kind === 'forage') {
          const fk = item.itemId as keyof typeof gameStore.ingredients;
          gameStore.ingredients[fk] = (gameStore.ingredients[fk] ?? 0) + n;
        } else if (item.kind === 'reagent') {
          gameStore.monsterIngredients[item.itemId] = (gameStore.monsterIngredients[item.itemId] ?? 0) + n;
        } else if (item.kind === 'equipment') {
          gameStore.ownedEquipment.add(item.itemId);
        }
        item.qty -= n;
        if (item.qty <= 0) {
          this.shopBuybackList = this.shopBuybackList.filter((b) => b !== item);
        }
        audioManager.playSfx('click');
        void gameStore.saveNow();
        gameStore.emitHudUpdate();
        if (this.curioStatusBanner) {
          this.curioStatusBanner.textContent = `↩ Bought back ${n > 1 ? `×${n} ` : ''}${item.name} for ${totalCost} Coin!`;
        }
        this.syncShopBuybackTabButton();
        this.renderCurioShopGrid();
      };

      if (item.qty > 1) {
        const buyOneBtn = document.createElement('button');
        buyOneBtn.type = 'button';
        buyOneBtn.className = 'btn-primary';
        buyOneBtn.style.cssText = 'font-size:11.5px;padding:4px 9px;';
        buyOneBtn.textContent = `Buy Back 1 (${item.unitPrice}g)`;
        buyOneBtn.disabled = coin < item.unitPrice;
        buyOneBtn.addEventListener('click', () => doBuyback(1));

        const buyAllBtn = document.createElement('button');
        buyAllBtn.type = 'button';
        buyAllBtn.className = 'btn-secondary';
        buyAllBtn.style.cssText = 'font-size:11.5px;padding:4px 9px;';
        buyAllBtn.textContent = `Buy Back All (${item.qty * item.unitPrice}g)`;
        buyAllBtn.disabled = coin < item.qty * item.unitPrice;
        buyAllBtn.addEventListener('click', () => doBuyback(item.qty));

        foot.append(buyOneBtn, buyAllBtn);
      } else {
        const priceEl = document.createElement('span');
        priceEl.className = 'curio-item-price';
        priceEl.textContent = `${item.unitPrice} Coin`;
        const buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'btn-primary';
        buyBtn.style.cssText = 'font-size:12px;padding:5px 12px;';
        buyBtn.textContent = 'Buy Back';
        buyBtn.disabled = coin < item.unitPrice;
        buyBtn.addEventListener('click', () => doBuyback(1));
        foot.append(priceEl, buyBtn);
      }

      card.appendChild(foot);
      this.curioGrid.appendChild(card);
    }
  }

  private renderUnifiedSellTab(): void {
    if (!this.curioGrid) return;
    const coin = gameStore.stats.coin;
    if (this.curioBalancePill) {
      this.curioBalancePill.textContent = `🪙 Coin: ${coin}`;
    }

    type SellStackEntry = {
      key: string;
      name: string;
      badge: string;
      desc: string;
      unitPrice: number;
      maxQty: number;
      onSell: (qty: number) => void;
    };

    const sellItems: SellStackEntry[] = [];

    if (gameStore.stats.potions > 0) {
      sellItems.push({
        key: 'stack_potions',
        name: "Traveler's Cordial",
        badge: `In Pack: ×${gameStore.stats.potions}`,
        desc: 'Herbal field draught restoring HP, WP, and SP.',
        unitPrice: 9,
        maxQty: gameStore.stats.potions,
        onSell: (qty) => {
          const n = Math.min(qty, gameStore.stats.potions);
          if (n <= 0) return;
          gameStore.stats.potions -= n;
          gameStore.stats.coin += n * 9;
          this.recordShopBuyback({
            key: 'stack_potions',
            kind: 'potions',
            itemId: 'potions',
            name: "Traveler's Cordial",
            badge: 'Consumable',
            desc: 'Herbal field draught restoring HP, WP, and SP.',
            unitPrice: 9,
            qty: n,
          });
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = `✦ Sold ×${n} Traveler's Cordial for +${n * 9} Coin!`;
          }
          this.renderCurioShopGrid();
        },
      });
    }

    const revQty = gameStore.stats.revivalTonics ?? 0;
    if (revQty > 0) {
      sellItems.push({
        key: 'stack_revival',
        name: 'Revival Tonic',
        badge: `In Pack: ×${revQty}`,
        desc: 'Rare restorative tonic that revives a fallen ally.',
        unitPrice: 16,
        maxQty: revQty,
        onSell: (qty) => {
          const cur = gameStore.stats.revivalTonics ?? 0;
          const n = Math.min(qty, cur);
          if (n <= 0) return;
          gameStore.stats.revivalTonics = cur - n;
          gameStore.stats.coin += n * 16;
          this.recordShopBuyback({
            key: 'stack_revival',
            kind: 'revival',
            itemId: 'revivalTonics',
            name: 'Revival Tonic',
            badge: 'Consumable',
            desc: 'Rare restorative tonic that revives a fallen ally.',
            unitPrice: 16,
            qty: n,
          });
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = `✦ Sold ×${n} Revival Tonic for +${n * 16} Coin!`;
          }
          this.renderCurioShopGrid();
        },
      });
    }

    const forageDefs: Array<{ id: keyof typeof gameStore.ingredients; name: string; price: number; desc: string }> = [
      { id: 'moonleaf', name: 'Moonleaf Herb', price: 4, desc: 'Fragrant roadside herb used in campfire cooking.' },
      { id: 'mushroom', name: 'Lantern Mushroom', price: 4, desc: 'Golden-capped wild mushroom prized by travelers.' },
      { id: 'briarberry', name: 'Wild Briarberry', price: 4, desc: 'Sweet-tart moorland berries for camp stews.' },
      { id: 'fish', name: 'Fresh River Fish', price: 7, desc: 'Freshly caught trout, carp, or perch from Teyrnas streams.' },
    ];
    for (const f of forageDefs) {
      const qty = gameStore.ingredients[f.id] ?? 0;
      if (qty <= 0) continue;
      sellItems.push({
        key: `forage_${f.id}`,
        name: f.name,
        badge: `In Pack: ×${qty}`,
        desc: f.desc,
        unitPrice: f.price,
        maxQty: qty,
        onSell: (nReq) => {
          const cur = gameStore.ingredients[f.id] ?? 0;
          const n = Math.min(nReq, cur);
          if (n <= 0) return;
          gameStore.ingredients[f.id] = cur - n;
          gameStore.stats.coin += n * f.price;
          this.recordShopBuyback({
            key: `forage_${f.id}`,
            kind: 'forage',
            itemId: String(f.id),
            name: f.name,
            badge: 'Ingredient',
            desc: f.desc,
            unitPrice: f.price,
            qty: n,
          });
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = `✦ Sold ×${n} ${f.name} for +${n * f.price} Coin!`;
          }
          this.renderCurioShopGrid();
        },
      });
    }

    for (const reg of MONSTER_INGREDIENTS) {
      const qty = gameStore.monsterIngredients[reg.id] ?? 0;
      if (qty <= 0) continue;
      sellItems.push({
        key: `reagent_${reg.id}`,
        name: reg.name,
        badge: `Alchemy ×${qty}`,
        desc: `Monster alchemy material (${reg.sourceHint}).`,
        unitPrice: 8,
        maxQty: qty,
        onSell: (nReq) => {
          const cur = gameStore.monsterIngredients[reg.id] ?? 0;
          const n = Math.min(nReq, cur);
          if (n <= 0) return;
          gameStore.monsterIngredients[reg.id] = cur - n;
          gameStore.stats.coin += n * 8;
          this.recordShopBuyback({
            key: `reagent_${reg.id}`,
            kind: 'reagent',
            itemId: reg.id,
            name: reg.name,
            badge: 'Reagent',
            desc: `Monster alchemy material (${reg.sourceHint}).`,
            unitPrice: 8,
            qty: n,
          });
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = `✦ Sold ×${n} ${reg.name} for +${n * 8} Coin!`;
          }
          this.renderCurioShopGrid();
        },
      });
    }

    // Unequipped spare gear only (strictly hide all currently equipped weapons, trinkets & clockwork trinkets!)
    const equippedIds = new Set<string>();
    for (const pid of ['brent', 'path', 'sullivan'] as PartyMemberId[]) {
      const g = gameStore.equippedGear[pid];
      if (!g) continue;
      if (g.weapon) equippedIds.add(g.weapon);
      if (g.trinket) equippedIds.add(g.trinket);
      if (g.clockworkTrinket) equippedIds.add(g.clockworkTrinket);
    }
    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      for (const bro of ['orion', 'hawke'] as const) {
        const bg = gameStore.getMergedBrotherGear(bro);
        if (bg.weapon) equippedIds.add(bg.weapon);
        if (bg.trinket) equippedIds.add(bg.trinket);
        if (bg.clockworkTrinket) equippedIds.add(bg.clockworkTrinket);
      }
    }
    for (const eq of EQUIPMENT_ITEMS) {
      if (!gameStore.ownedEquipment.has(eq.id)) continue;
      if (equippedIds.has(eq.id)) continue;
      if (eq.sellValue <= 0) continue;
      sellItems.push({
        key: `eq_${eq.id}`,
        name: eq.name,
        badge: eq.slot === 'weapon' ? 'Spare Weapon' : eq.slot === 'clockwork_trinket' ? 'Spare Clockwork' : 'Spare Trinket',
        desc: eq.description,
        unitPrice: eq.sellValue,
        maxQty: 1,
        onSell: () => {
          const res = gameStore.sellEquipment(eq.id);
          if (res.sold) {
            this.recordShopBuyback({
              key: `eq_${eq.id}`,
              kind: 'equipment',
              itemId: eq.id,
              name: eq.name,
              badge: eq.slot === 'weapon' ? 'Weapon' : eq.slot === 'clockwork_trinket' ? 'Clockwork' : 'Trinket',
              desc: eq.description,
              unitPrice: res.price,
              qty: 1,
            });
            audioManager.playSfx('click');
            if (this.curioStatusBanner) {
              this.curioStatusBanner.textContent = `✦ Sold ${eq.name} for +${res.price} Coin!`;
            }
            this.renderCurioShopGrid();
          }
        },
      });
    }

    this.curioGrid.innerHTML = '';
    if (sellItems.length === 0) {
      this.curioGrid.innerHTML =
        '<div style="grid-column:1/-1;padding:18px;text-align:center;color:#5c3d1e;font-style:italic;">Nothing spare to sell right now. Equipped gear is automatically protected and hidden here.</div>';
      return;
    }

    for (const it of sellItems) {
      const card = document.createElement('div');
      card.className = 'curio-item-card';
      const selQty = Math.max(1, Math.min(it.maxQty, this.shopSellQuantities[it.key] ?? 1));
      this.shopSellQuantities[it.key] = selQty;

      card.innerHTML = `
        <div class="curio-item-top">
          <div class="curio-item-name">${it.name}</div>
          <span class="curio-item-badge">${it.badge}</span>
        </div>
        <div class="curio-item-desc">${it.desc}</div>
        <div style="font-size:11.5px;color:#5c3a18;margin-top:4px;">Value: <strong>+${it.unitPrice} Coin</strong> each</div>
      `;

      const foot = document.createElement('div');
      foot.className = 'curio-item-footer';
      foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-top:8px;';

      if (it.maxQty > 1) {
        const qtyWrap = document.createElement('div');
        qtyWrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;';
        const btnMinus = document.createElement('button');
        btnMinus.type = 'button';
        btnMinus.className = 'btn-secondary';
        btnMinus.textContent = '−';
        btnMinus.style.cssText = 'padding:2px 7px;font-size:12px;line-height:1.1;';
        btnMinus.disabled = selQty <= 1;
        btnMinus.addEventListener('click', () => {
          audioManager.playSfx('click');
          this.shopSellQuantities[it.key] = Math.max(1, selQty - 1);
          this.renderCurioShopGrid();
        });
        const qtyLabel = document.createElement('span');
        qtyLabel.style.cssText = 'min-width:24px;text-align:center;font-size:12px;font-weight:700;color:#3d220e;';
        qtyLabel.textContent = String(selQty);
        const btnPlus = document.createElement('button');
        btnPlus.type = 'button';
        btnPlus.className = 'btn-secondary';
        btnPlus.textContent = '+';
        btnPlus.style.cssText = 'padding:2px 7px;font-size:12px;line-height:1.1;';
        btnPlus.disabled = selQty >= it.maxQty;
        btnPlus.addEventListener('click', () => {
          audioManager.playSfx('click');
          this.shopSellQuantities[it.key] = Math.min(it.maxQty, selQty + 1);
          this.renderCurioShopGrid();
        });
        qtyWrap.append(btnMinus, qtyLabel, btnPlus);

        const actionsWrap = document.createElement('div');
        actionsWrap.style.cssText = 'display:inline-flex;align-items:center;gap:5px;flex-wrap:wrap;';
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'btn-primary';
        sellBtn.style.cssText = 'font-size:11.5px;padding:4px 9px;';
        sellBtn.textContent = `Sell ${selQty} (+${selQty * it.unitPrice}g)`;
        sellBtn.addEventListener('click', () => it.onSell(selQty));

        const sellAllBtn = document.createElement('button');
        sellAllBtn.type = 'button';
        sellAllBtn.className = 'btn-secondary';
        sellAllBtn.style.cssText = 'font-size:11.5px;padding:4px 9px;';
        sellAllBtn.textContent = `Sell All (+${it.maxQty * it.unitPrice}g)`;
        sellAllBtn.addEventListener('click', () => it.onSell(it.maxQty));

        actionsWrap.append(sellBtn, sellAllBtn);
        foot.append(qtyWrap, actionsWrap);
      } else {
        const priceEl = document.createElement('span');
        priceEl.className = 'curio-item-price';
        priceEl.textContent = `+${it.unitPrice} Coin`;
        const sellBtn = document.createElement('button');
        sellBtn.type = 'button';
        sellBtn.className = 'btn-primary';
        sellBtn.style.cssText = 'font-size:12px;padding:5px 12px;';
        sellBtn.textContent = 'Sell';
        sellBtn.addEventListener('click', () => it.onSell(1));
        foot.append(priceEl, sellBtn);
      }

      card.appendChild(foot);
      this.curioGrid.appendChild(card);
    }
  }

  private renderCurioShopGrid(): void {
    if (!this.curioGrid) return;
    this.syncShopBuybackTabButton();

    if (this.curioShopTab === 'sell') {
      this.renderUnifiedSellTab();
      return;
    }
    if (this.curioShopTab === 'buyback') {
      this.renderUnifiedBuybackTab();
      return;
    }

    if (this.curioShopMode === 'nick') {
      const coin = gameStore.stats.coin;
      if (this.curioBalancePill) {
        this.curioBalancePill.textContent = `🪙 Coin: ${coin}`;
      }
      type NickEntry = {
        name: string;
        badge: string;
        category: 'consumable' | 'rare_trinket';
        desc: string;
        priceText: string;
        owned?: boolean;
        canBuy: boolean;
        btnLabel: string;
        equipmentDef?: (typeof EQUIPMENT_ITEMS)[number];
        onClick: () => void;
      };
      const entries: NickEntry[] = [
        {
          name: "Traveler's Cordial",
          badge: `Owned: ${gameStore.stats.potions}`,
          category: 'consumable',
          desc: 'Restores +45 HP, +18 WP & +22 SP in or out of battle. Nick keeps every cork fresh.',
          priceText: '18 Coin',
          canBuy: coin >= 18,
          btnLabel: coin >= 18 ? 'Buy' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 18) return;
            gameStore.stats.coin -= 18;
            gameStore.stats.potions += 1;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = 'Nick: "Heh-heh! One corked Traveler\'s Cordial tucked right into your pack!"';
            this.renderCurioShopGrid();
          },
        },
        {
          name: 'Revival Tonic',
          badge: `Owned: ${gameStore.stats.revivalTonics ?? 0}`,
          category: 'consumable',
          desc: 'Rare restorative tonic that brings a fallen ally back into the fight at 50% HP.',
          priceText: '32 Coin',
          canBuy: coin >= 32,
          btnLabel: coin >= 32 ? 'Buy' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 32) return;
            gameStore.stats.coin -= 32;
            gameStore.stats.revivalTonics = (gameStore.stats.revivalTonics ?? 0) + 1;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = 'Nick: "Prepared for the worst—one gleaming Revival Tonic!"';
            this.renderCurioShopGrid();
          },
        },
        {
          name: 'Moonleaf Herb Bundle (×2)',
          badge: `Owned: ${gameStore.ingredients.moonleaf}`,
          category: 'consumable',
          desc: 'Two crisp bundles of Moonleaf picked before the mist could dampen them.',
          priceText: '14 Coin',
          canBuy: coin >= 14,
          btnLabel: coin >= 14 ? 'Buy ×2' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 14) return;
            gameStore.stats.coin -= 14;
            gameStore.ingredients.moonleaf += 2;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = 'Nick: "Two crisp Moonleaf bundles for your camp kettle!"';
            this.renderCurioShopGrid();
          },
        },
        {
          name: 'Lantern Mushroom Bundle (×2)',
          badge: `Owned: ${gameStore.ingredients.mushroom}`,
          category: 'consumable',
          desc: 'Two honey-capped Lantern Mushrooms for hearty campfire stews.',
          priceText: '14 Coin',
          canBuy: coin >= 14,
          btnLabel: coin >= 14 ? 'Buy ×2' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 14) return;
            gameStore.stats.coin -= 14;
            gameStore.ingredients.mushroom += 2;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = 'Nick: "Two honey-capped Lantern Mushrooms—Path will work wonders with these!"';
            this.renderCurioShopGrid();
          },
        },
        {
          name: 'Wild Briarberry Basket (×2)',
          badge: `Owned: ${gameStore.ingredients.briarberry}`,
          category: 'consumable',
          desc: 'Sweet-tart moorland briarberries packed fresh in Nick\'s pantry.',
          priceText: '14 Coin',
          canBuy: coin >= 14,
          btnLabel: coin >= 14 ? 'Buy ×2' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 14) return;
            gameStore.stats.coin -= 14;
            gameStore.ingredients.briarberry += 2;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = 'Nick: "Two baskets of Wild Briarberries—sweet as summer!"';
            this.renderCurioShopGrid();
          },
        },
      ];
      for (const g of [
        { id: 'silver_duelist_foil', price: 85 },
        { id: 'briarwood_crook', price: 85 },
        { id: 'silver_ward_brooch', price: 70 },
        { id: 'moonlit_compass', price: 90 },
      ]) {
        const def = EQUIPMENT_ITEMS.find((e) => e.id === g.id);
        if (!def) continue;
        const owned = gameStore.ownedEquipment.has(def.id);
        entries.push({
          name: def.name,
          badge: 'Road Gear',
          category: 'rare_trinket',
          desc: def.description,
          priceText: `${g.price} Coin`,
          owned,
          canBuy: !owned && coin >= g.price,
          btnLabel: owned ? 'Owned' : coin >= g.price ? 'Purchase' : 'Need Coin',
          equipmentDef: def,
          onClick: () => {
            if (owned || gameStore.stats.coin < g.price) return;
            gameStore.stats.coin -= g.price;
            gameStore.grantEquipment(def.id);
            audioManager.playSfx('victory');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = `Nick: "Fine choice! ${def.name} is yours—equip it in the Party Menu (C)."`;
            this.renderCurioShopGrid();
          },
        });
      }
      const filteredN =
        this.curioShopTab === 'all' ? entries : entries.filter((e) => e.category === this.curioShopTab);
      this.curioGrid.innerHTML = '';
      for (const it of filteredN) {
        const card = document.createElement('div');
        card.className = `curio-item-card${it.owned ? ' owned' : ''}`;
        const top = document.createElement('div');
        top.className = 'curio-item-top';
        const nameEl = document.createElement('div');
        nameEl.className = 'curio-item-name';
        nameEl.textContent = it.name;
        const badgeEl = document.createElement('span');
        badgeEl.className = 'curio-item-badge';
        badgeEl.textContent = it.badge;
        top.append(nameEl, badgeEl);
        const descEl = document.createElement('div');
        descEl.className = 'curio-item-desc';
        descEl.textContent = it.desc;
        const foot = document.createElement('div');
        foot.className = 'curio-item-footer';
        const priceEl = document.createElement('span');
        priceEl.className = 'curio-item-price';
        priceEl.textContent = it.priceText;
        const actions = document.createElement('div');
        actions.className = 'curio-footer-actions';
        if (it.equipmentDef) {
          const cmpBtn = document.createElement('button');
          cmpBtn.type = 'button';
          cmpBtn.className = 'curio-compare-btn';
          cmpBtn.textContent = 'Compare';
          cmpBtn.addEventListener('click', () => this.openShopCompareModal(it.equipmentDef!, it.priceText));
          actions.appendChild(cmpBtn);
        }
        const buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'btn-primary';
        buyBtn.style.cssText = 'font-size:12px;padding:5px 12px;';
        buyBtn.disabled = !it.canBuy;
        buyBtn.textContent = it.btnLabel;
        buyBtn.addEventListener('click', it.onClick);
        actions.appendChild(buyBtn);
        foot.append(priceEl, actions);
        card.append(top, descEl, foot);
        this.curioGrid.appendChild(card);
      }
      return;
    }

    if (this.curioShopMode === 'garret') {
      const coin = gameStore.stats.coin;
      if (this.curioBalancePill) {
        this.curioBalancePill.textContent = `🪙 Coin: ${coin}`;
      }
      type GarretEntry = {
        name: string;
        badge: string;
        category: 'consumable' | 'rare_trinket';
        desc: string;
        priceText: string;
        owned?: boolean;
        canBuy: boolean;
        btnLabel: string;
        equipmentDef?: (typeof EQUIPMENT_ITEMS)[number];
        onClick: () => void;
      };
      const entries: GarretEntry[] = [
        {
          name: "Traveler's Cordial",
          badge: `Owned: ${gameStore.stats.potions}`,
          category: 'consumable',
          desc: 'Restores 45 HP in or out of battle. Essential for the southern hills.',
          priceText: '18 Coin',
          canBuy: coin >= 18,
          btnLabel: coin >= 18 ? 'Buy' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 18) return;
            gameStore.stats.coin -= 18;
            gameStore.stats.potions += 1;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = "✦ Bought +1 Traveler's Cordial!";
            this.renderCurioShopGrid();
          },
        },
        {
          name: 'Revival Tonic',
          badge: `Owned: ${gameStore.stats.revivalTonics ?? 0}`,
          category: 'consumable',
          desc: 'Revives a fallen ally in battle with restored vitality.',
          priceText: '34 Coin',
          canBuy: coin >= 34,
          btnLabel: coin >= 34 ? 'Buy' : 'Need Coin',
          onClick: () => {
            if (gameStore.stats.coin < 34) return;
            gameStore.stats.coin -= 34;
            gameStore.stats.revivalTonics = (gameStore.stats.revivalTonics ?? 0) + 1;
            audioManager.playSfx('heal');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = '✦ Bought +1 Revival Tonic!';
            this.renderCurioShopGrid();
          },
        },
      ];
      for (const g of [
        { id: 'trail_iron_rapier', price: 95 },
        { id: 'oak_scout_staff', price: 95 },
        { id: 'hunter_field_charm', price: 80 },
      ]) {
        const def = EQUIPMENT_ITEMS.find((e) => e.id === g.id);
        if (!def) continue;
        const owned = gameStore.ownedEquipment.has(def.id);
        entries.push({
          name: def.name,
          badge: 'Camp Gear',
          category: 'rare_trinket',
          desc: def.description,
          priceText: `${g.price} Coin`,
          owned,
          canBuy: !owned && coin >= g.price,
          btnLabel: owned ? 'Owned' : coin >= g.price ? 'Purchase' : 'Need Coin',
          equipmentDef: def,
          onClick: () => {
            if (owned || gameStore.stats.coin < g.price) return;
            gameStore.stats.coin -= g.price;
            gameStore.grantEquipment(def.id);
            audioManager.playSfx('victory');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) this.curioStatusBanner.textContent = `✦ Purchased ${def.name}!`;
            this.renderCurioShopGrid();
          },
        });
      }
      const filteredG =
        this.curioShopTab === 'all' ? entries : entries.filter((e) => e.category === this.curioShopTab);
      this.curioGrid.innerHTML = '';
      for (const it of filteredG) {
        const card = document.createElement('div');
        card.className = `curio-item-card${it.owned ? ' owned' : ''}`;
        const top = document.createElement('div');
        top.className = 'curio-item-top';
        const nameEl = document.createElement('div');
        nameEl.className = 'curio-item-name';
        nameEl.textContent = it.name;
        const badgeEl = document.createElement('span');
        badgeEl.className = 'curio-item-badge';
        badgeEl.textContent = it.badge;
        top.append(nameEl, badgeEl);
        const descEl = document.createElement('div');
        descEl.className = 'curio-item-desc';
        descEl.textContent = it.desc;
        const footer = document.createElement('div');
        footer.className = 'curio-item-footer';
        const priceEl = document.createElement('span');
        priceEl.className = 'curio-price-tag';
        priceEl.textContent = it.priceText;
        const actions = document.createElement('div');
        actions.className = 'curio-footer-actions';
        if (it.equipmentDef) {
          const cmpBtn = document.createElement('button');
          cmpBtn.type = 'button';
          cmpBtn.className = 'curio-compare-btn';
          cmpBtn.textContent = 'Compare';
          cmpBtn.addEventListener('click', () => this.openShopCompareModal(it.equipmentDef!, it.priceText));
          actions.appendChild(cmpBtn);
        }
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'curio-buy-btn';
        btn.textContent = it.btnLabel;
        btn.disabled = !it.canBuy;
        if (it.canBuy) btn.addEventListener('click', it.onClick);
        actions.appendChild(btn);
        footer.append(priceEl, actions);
        card.append(top, descEl, footer);
        this.curioGrid.appendChild(card);
      }
      return;
    }

    const balance = gameStore.stats.monsterCoins ?? 0;
    const coin = gameStore.stats.coin;
    this.curioGrid.innerHTML = '';

    if (this.curioShopMode === 'southern_road') {
      if (this.curioBalancePill) {
        this.curioBalancePill.textContent = `✦ Dusk Marks: ${balance}  •  🪙 Coin: ${coin}`;
      }
      const srWares: Array<{ id: string; price: number; category: 'cursed_relic' | 'rare_trinket'; badge: string }> = [
        { id: 'sr_cursed_dusk_fang', price: 240, category: 'cursed_relic', badge: 'Cursed Relic' },
        { id: 'sr_cursed_hollow_bell', price: 255, category: 'cursed_relic', badge: 'Cursed Relic' },
        { id: 'sr_cursed_ember_shackle', price: 270, category: 'cursed_relic', badge: 'Cursed Relic' },
        { id: 'sr_relic_sage_compass', price: 225, category: 'rare_trinket', badge: 'Southern Relic' },
        { id: 'sr_relic_amber_signet', price: 235, category: 'rare_trinket', badge: 'Southern Relic' },
        { id: 'sr_relic_river_charm', price: 230, category: 'rare_trinket', badge: 'Southern Relic' },
      ];
      const filteredSr =
        this.curioShopTab === 'all' ? srWares : srWares.filter((w) => w.category === this.curioShopTab);
      for (const w of filteredSr) {
        const def = EQUIPMENT_ITEMS.find((e) => e.id === w.id);
        if (!def) continue;
        const owned = gameStore.ownedEquipment.has(def.id);
        const canAfford = coin >= w.price;

        const card = document.createElement('div');
        card.className = `curio-item-card${w.category === 'cursed_relic' ? ' cursed' : ''}${owned ? ' owned' : ''}`;

        const top = document.createElement('div');
        top.className = 'curio-item-top';
        const nameEl = document.createElement('div');
        nameEl.className = 'curio-item-name';
        nameEl.textContent = def.name;
        const badgeEl = document.createElement('span');
        badgeEl.className = 'curio-item-badge';
        badgeEl.textContent = w.badge;
        top.appendChild(nameEl);
        top.appendChild(badgeEl);

        const descEl = document.createElement('div');
        descEl.className = 'curio-item-desc';
        descEl.textContent = def.description;

        card.appendChild(top);
        card.appendChild(descEl);

        const footer = document.createElement('div');
        footer.className = 'curio-item-footer';
        const priceEl = document.createElement('span');
        priceEl.className = 'curio-price-tag';
        priceEl.textContent = `${w.price} Coin`;

        const actions = document.createElement('div');
        actions.className = 'curio-footer-actions';

        const cmpBtn = document.createElement('button');
        cmpBtn.type = 'button';
        cmpBtn.className = 'curio-compare-btn';
        cmpBtn.textContent = 'Compare';
        cmpBtn.addEventListener('click', () => this.openShopCompareModal(def, `${w.price} Coin`));
        actions.appendChild(cmpBtn);

        const buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'curio-buy-btn';
        if (owned) {
          buyBtn.textContent = 'Owned';
          buyBtn.disabled = true;
        } else if (!canAfford) {
          buyBtn.textContent = 'Need Coin';
          buyBtn.disabled = true;
        } else {
          buyBtn.textContent = 'Purchase';
          buyBtn.addEventListener('click', () => {
            if (gameStore.stats.coin < w.price || gameStore.ownedEquipment.has(def.id)) return;
            gameStore.stats.coin -= w.price;
            gameStore.grantEquipment(def.id);
            audioManager.playSfx('victory');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            if (this.curioStatusBanner) {
              this.curioStatusBanner.textContent = `✦ Acquired ${def.name}! Equip it in the Party Menu (C).`;
            }
            this.renderCurioShopGrid();
          });
        }
        actions.appendChild(buyBtn);
        footer.appendChild(priceEl);
        footer.appendChild(actions);
        card.appendChild(footer);
        this.curioGrid.appendChild(card);
      }
    } else if (this.curioBalancePill) {
      this.curioBalancePill.textContent = `✦ Dusk Marks: ${balance}`;
    }

    const filtered =
      this.curioShopTab === 'all'
        ? CURIO_SHOP_ITEMS
        : CURIO_SHOP_ITEMS.filter((it) => it.category === this.curioShopTab);

    for (const item of filtered) {
      const owned = Boolean(item.equipmentId && gameStore.ownedEquipment.has(item.equipmentId));
      const canAfford = balance >= item.costMonsterCoins;
      const eqDef = item.equipmentId ? EQUIPMENT_ITEMS.find((e) => e.id === item.equipmentId) ?? null : null;

      const card = document.createElement('div');
      card.className = `curio-item-card${item.category === 'cursed_relic' ? ' cursed' : ''}${owned ? ' owned' : ''}`;

      const top = document.createElement('div');
      top.className = 'curio-item-top';
      const nameEl = document.createElement('div');
      nameEl.className = 'curio-item-name';
      nameEl.textContent = item.name;
      const badgeEl = document.createElement('span');
      badgeEl.className = 'curio-item-badge';
      badgeEl.textContent = item.badge;
      top.appendChild(nameEl);
      top.appendChild(badgeEl);

      const statsEl = document.createElement('div');
      statsEl.className = 'curio-item-stats';
      statsEl.textContent = item.tagline;

      const descEl = document.createElement('div');
      descEl.className = 'curio-item-desc';
      descEl.textContent = item.description;

      card.appendChild(top);
      card.appendChild(statsEl);
      if (item.curseNote) {
        const curseEl = document.createElement('div');
        curseEl.className = 'curio-item-curse';
        curseEl.textContent = `⚠ ${item.curseNote}`;
        card.appendChild(curseEl);
      }
      card.appendChild(descEl);

      const footer = document.createElement('div');
      footer.className = 'curio-item-footer';

      const priceText = `${item.costMonsterCoins} Dusk Mark${item.costMonsterCoins === 1 ? '' : 's'}`;
      const priceEl = document.createElement('span');
      priceEl.className = 'curio-price-tag';
      priceEl.textContent = priceText;

      const actions = document.createElement('div');
      actions.className = 'curio-footer-actions';

      if (eqDef) {
        const cmpBtn = document.createElement('button');
        cmpBtn.type = 'button';
        cmpBtn.className = 'curio-compare-btn';
        cmpBtn.textContent = 'Compare';
        cmpBtn.addEventListener('click', () => this.openShopCompareModal(eqDef, priceText));
        actions.appendChild(cmpBtn);
      }

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'curio-buy-btn';
      if (owned) {
        buyBtn.textContent = 'Owned';
        buyBtn.disabled = true;
      } else if (!canAfford) {
        buyBtn.textContent = 'Need Coins';
        buyBtn.disabled = true;
      } else {
        buyBtn.textContent = 'Purchase';
        buyBtn.addEventListener('click', () => {
          const res = gameStore.buyCurioShopItem(item.id);
          if (res.ok) {
            audioManager.playSfx('victory');
          } else {
            audioManager.playSfx('click');
          }
          if (this.curioStatusBanner) {
            this.curioStatusBanner.textContent = res.message;
          }
          this.renderCurioShopGrid();
        });
      }

      actions.appendChild(buyBtn);
      footer.appendChild(priceEl);
      footer.appendChild(actions);
      card.appendChild(footer);
      this.curioGrid.appendChild(card);
    }
  }

  private openAlchemyWorkbenchModal(mode: 'workbench' | 'field_kit' = 'workbench'): void {
    if (!this.alchemyModal || !this.alchemyGrid) return;
    this.closeDialogue();
    this.closeQuestLog();
    this.closePartyMenu();
    this.closeCurioShopModal();
    this.closeTrainingArenaModal();
    this.hideWalkingBanter();

    this.alchemyOpen = true;
    this.alchemyMode = mode;
    this.alchemyTab = 'potions';
    this.alchemyTabs?.classList.toggle('hidden', mode === 'field_kit');
    this.alchemyTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.alchemyTab === 'potions');
    });

    const isLlew = gameStore.isLlewPartyActive();
    const titleEl = this.alchemyModal.querySelector('.curio-title');
    if (titleEl) {
      titleEl.textContent = isLlew
        ? mode === 'field_kit'
          ? "Hawke's Portable Alchemy Field Kit"
          : "Hawke's Field Alchemy Station"
        : mode === 'field_kit'
          ? "Path's Portable Alchemy Field Kit"
          : "Path's Alchemy Workbench";
    }
    const subtitleEl = this.alchemyModal.querySelector('.curio-subtitle');
    if (subtitleEl) {
      subtitleEl.textContent = isLlew
        ? mode === 'field_kit'
          ? 'Only Hawke can brew potions for House Llew (Novice Alchemist — levels up slower than Path). Pemberton and Orion leave the flasks strictly to him.'
          : 'Only Hawke can brew potions and imbue weapons for House Llew (Novice Alchemist — separate, slower mastery track from Path).'
        : mode === 'field_kit'
          ? 'Brew simple restorative cordials and revival tonics over campfire embers. Advanced elixirs and weapon imbuements require a full alchemy station.'
          : 'Distill monster reagents and rare riverbank catches into restorative cordials, combat elixirs, and elemental weapon imbuements.';
    }

    if (this.alchemyPortraitMount) {
      this.alchemyPortraitMount.innerHTML = '';
      const img = document.createElement('img');
      img.src = isLlew ? 'assets/sprites/portrait_hawke.png' : 'assets/sprites/portrait_path.png';
      img.alt = isLlew
        ? mode === 'field_kit'
          ? 'Hawke with Portable Alchemy Field Kit'
          : 'Hawke at the Alchemy Station'
        : mode === 'field_kit'
          ? 'Path with Portable Alchemy Field Kit'
          : 'Path at the Alchemy Workbench';
      this.alchemyPortraitMount.appendChild(img);
    }

    const ownedWeapons = EQUIPMENT_ITEMS.filter(
      (it) =>
        it.slot === 'weapon' &&
        gameStore.ownedEquipment.has(it.id) &&
        it.allowedMembers.some((m) => gameStore.isMemberInActiveParty(m))
    );
    if (!this.alchemySelectedWeaponId || !ownedWeapons.some((w) => w.id === this.alchemySelectedWeaponId)) {
      this.alchemySelectedWeaponId = isLlew
        ? gameStore.rivalBrothers.pemberton.equippedWeaponId ?? ownedWeapons[0]?.id ?? null
        : gameStore.equippedGear.brent.weapon ?? ownedWeapons[0]?.id ?? null;
    }

    if (this.alchemyStatusBanner) {
      this.alchemyStatusBanner.textContent = isLlew
        ? mode === 'field_kit'
          ? 'Hawke\'s Field Kit (Only Hawke can brew): Brew simple tonics & remedies over campfire embers. Visit the Hunter Base Camp Field Alchemy Brazier for elixirs and weapon imbuements.'
          : 'Hawke\'s Alchemy (Only Hawke can brew & imbue): As a self-taught novice, Hawke levels up much more slowly than Path—but he can still brew potions and imbue blades.'
        : mode === 'field_kit'
          ? 'Campfire Field Kit: Brew simple tonics & remedies on the road. Visit Briarhollow\'s Workbench or the Hunter Base Camp Field Alchemy Brazier for elixirs and weapon imbuements.'
          : 'Gather monster reagents in battle and rare aquatic catches along shimmering riverbanks to brew cordials, elixirs, and weapon imbuements.';
    }
    this.alchemyRankupBanner?.classList.add('hidden');

    this.renderAlchemyWorkbench();
    this.alchemyModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeAlchemyWorkbenchModal(): void {
    if (!this.alchemyOpen) return;
    this.alchemyOpen = false;
    this.alchemyRankupBanner?.classList.add('hidden');
    this.alchemyModal?.classList.add('hidden');
    gameEvents.emit(
      'ui:dialogue-state',
      this.dialogueOpen ||
        this.questLogOpen ||
        this.partyMenuOpen ||
        this.cutsceneOpen ||
        this.worldMapOpen ||
        this.curioShopOpen ||
        this.tinkerOpen ||
        this.arenaOpen
    );
  }

  private openTinkerWorkbenchModal(): void {
    if (!this.tinkerModal || !this.tinkerGrid) return;
    this.closeDialogue();
    this.closeQuestLog();
    this.closePartyMenu();
    this.closeCurioShopModal();
    this.closeAlchemyWorkbenchModal();
    this.closeTrainingArenaModal();
    this.hideWalkingBanter();

    this.tinkerOpen = true;
    gameStore.seenStoryBeats.add('finch_workbench_unlocked');
    this.tinkerTab = 'trinkets';
    this.tinkerTabs?.querySelectorAll<HTMLButtonElement>('.curio-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tinkerTab === 'trinkets');
    });

    if (this.tinkerPortraitMount) {
      this.tinkerPortraitMount.innerHTML = '';
      const img = document.createElement('img');
      img.src = 'assets/sprites/portrait_finch_branwen.png';
      img.alt = 'Finch Branwen at her Tinkerer Workbench';
      this.tinkerPortraitMount.appendChild(img);
    }

    const ownedWeapons = EQUIPMENT_ITEMS.filter(
      (it) =>
        it.slot === 'weapon' &&
        gameStore.ownedEquipment.has(it.id) &&
        it.id !== 'nick_amber_war_scythe' &&
        gameStore.isWeaponEligibleForActiveParty(it)
    );
    if (!this.tinkerSelectedWeaponId || !ownedWeapons.some((w) => w.id === this.tinkerSelectedWeaponId)) {
      this.tinkerSelectedWeaponId = gameStore.equippedGear.brent.weapon ?? ownedWeapons[0]?.id ?? null;
    }

    if (this.tinkerStatusBanner) {
      this.tinkerStatusBanner.textContent =
        "Clockwork Trinkets can ONLY be crafted here—gather Salvage & Scrap from foes and chests (especially along the South Road)!";
    }

    this.renderTinkerWorkbench();
    this.tinkerModal.classList.remove('hidden');
    audioManager.pushFinchTheme('workbench');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeTinkerWorkbenchModal(): void {
    if (!this.tinkerOpen) return;
    this.tinkerOpen = false;
    this.tinkerModal?.classList.add('hidden');
    audioManager.popFinchTheme('workbench');
    gameEvents.emit(
      'ui:dialogue-state',
      this.dialogueOpen ||
        this.questLogOpen ||
        this.partyMenuOpen ||
        this.cutsceneOpen ||
        this.worldMapOpen ||
        this.curioShopOpen ||
        this.alchemyOpen ||
        this.arenaOpen
    );
  }

  private renderTinkerWorkbench(): void {
    if (!this.tinkerGrid) return;
    const cycle = gameStore.getTinkerRotationCycle();
    const roman = ['I', 'II', 'III'][cycle] ?? 'I';
    const battlesLeft = gameStore.getBattlesUntilNextTinkerRotation();

    if (this.tinkerRotationPill) {
      this.tinkerRotationPill.textContent = `⚙ Blueprint Cycle ${roman} (Rotates in ${battlesLeft} battle${battlesLeft === 1 ? '' : 's'})`;
    }

    if (this.tinkerSalvageBar) {
      this.tinkerSalvageBar.innerHTML = '';
      for (const mat of SALVAGE_MATERIALS) {
        const qty = gameStore.salvage[mat.id] ?? 0;
        const pill = document.createElement('span');
        pill.className = 'alchemy-reagent-pill';
        pill.title = `${mat.description} (${mat.sourceHint})`;
        pill.style.borderColor = mat.color;
        pill.innerHTML = `<span style="color:${mat.color};font-weight:700;">⚙</span> ${mat.shortName}: <strong>${qty}</strong>`;
        this.tinkerSalvageBar.appendChild(pill);
      }
    }

    const fmtCost = (cost: Partial<Record<string, number>>): string =>
      SALVAGE_MATERIALS.filter((m) => (cost[m.id] ?? 0) > 0)
        .map((m) => {
          const req = cost[m.id] ?? 0;
          const have = gameStore.salvage[m.id] ?? 0;
          const ok = have >= req;
          return `<span style="color:${ok ? '#2c5e2e' : '#962828'};font-weight:700;">${m.shortName} ${have}/${req}</span>`;
        })
        .join(' • ');

    this.tinkerGrid.innerHTML = '';

    if (this.tinkerTab === 'mods') {
      const isLlew = gameStore.isLlewPartyActive();
      const ownedWeapons = EQUIPMENT_ITEMS.filter(
        (it) =>
          it.slot === 'weapon' &&
          gameStore.ownedEquipment.has(it.id) &&
          it.id !== 'nick_amber_war_scythe' &&
          gameStore.isWeaponEligibleForActiveParty(it)
      );
      if (ownedWeapons.length > 0 && !ownedWeapons.some((w) => w.id === this.tinkerSelectedWeaponId)) {
        this.tinkerSelectedWeaponId = ownedWeapons[0].id;
      }
      if (this.tinkerWeaponPicker) {
        this.tinkerWeaponPicker.classList.remove('hidden');
        this.tinkerWeaponPicker.innerHTML = '<span style="font-weight:700;color:#4a2f18;margin-right:6px;">Target Weapon:</span>';
        const equippedByWeapon = new Map<string, string>();
        if (isLlew) {
          if (gameStore.rivalBrothers.pemberton.equippedWeaponId) {
            equippedByWeapon.set(gameStore.rivalBrothers.pemberton.equippedWeaponId, 'Pemberton');
          }
          if (gameStore.rivalBrothers.orion.equippedWeaponId) {
            equippedByWeapon.set(gameStore.rivalBrothers.orion.equippedWeaponId, 'Orion');
          }
          if (gameStore.rivalBrothers.hawke.equippedWeaponId) {
            equippedByWeapon.set(gameStore.rivalBrothers.hawke.equippedWeaponId, 'Hawke');
          }
        } else {
          const memberLabels: Array<{ id: PartyMemberId; label: string }> = [
            { id: 'brent', label: 'Brent' },
            { id: 'path', label: 'Path' },
            { id: 'sullivan', label: 'Sullivan' },
          ];
          for (const m of memberLabels) {
            const wId = gameStore.equippedGear[m.id]?.weapon;
            if (wId) equippedByWeapon.set(wId, m.label);
          }
          if (gameStore.isMergedStoryActive()) {
            const orionW = gameStore.getMergedBrotherGear('orion').weapon;
            if (orionW) equippedByWeapon.set(orionW, 'Orion');
            const hawkeW = gameStore.getMergedBrotherGear('hawke').weapon;
            if (hawkeW) equippedByWeapon.set(hawkeW, 'Hawke');
          }
        }
        for (const w of ownedWeapons) {
          const btn = document.createElement('button');
          btn.type = 'button';
          const curMod = gameStore.getWeaponMod(w.id);
          const wearer = equippedByWeapon.get(w.id);
          btn.className = `curio-tab-btn${w.id === this.tinkerSelectedWeaponId ? ' active' : ''}`;
          const tags: string[] = [];
          if (wearer) tags.push(`★ Equipped: ${wearer}`);
          if (curMod) tags.push(`⚙ ${curMod.badgeLabel}`);
          btn.textContent = tags.length > 0 ? `${w.name} [${tags.join(' • ')}]` : w.name;
          btn.addEventListener('click', () => {
            audioManager.playSfx('click');
            this.tinkerSelectedWeaponId = w.id;
            this.renderTinkerWorkbench();
          });
          this.tinkerWeaponPicker.appendChild(btn);
        }
      }

      const activeMods = WEAPON_MODS.filter((m) => m.rotationCycles.includes(cycle));
      for (const mod of activeMods) {
        const card = document.createElement('div');
        card.className = 'curio-item-card';
        const canAfford = gameStore.hasSalvage(mod.cost);
        const alreadyInstalled = Boolean(
          this.tinkerSelectedWeaponId && gameStore.weaponMods[this.tinkerSelectedWeaponId] === mod.id
        );
        card.innerHTML = `
          <div class="curio-card-top">
            <span class="curio-badge" style="background:${mod.badgeColor};color:#fff7e8;">⚙ ${mod.badgeLabel} Mod</span>
            <span class="curio-price">Cycle ${roman}</span>
          </div>
          <div class="curio-item-name">${mod.name}</div>
          <div class="curio-item-tagline">${mod.effectSummary}</div>
          <div class="curio-item-desc">${mod.description}<br><em style="color:#6c4c2a;">Finch: "${mod.finchQuote}"</em></div>
          <div style="font-size:12px;margin-top:6px;">Cost: ${fmtCost(mod.cost)}</div>
        `;
        const footer = document.createElement('div');
        footer.className = 'curio-card-footer';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-primary';
        btn.style.cssText = 'font-size:12.5px;padding:6px 12px;';
        btn.disabled = alreadyInstalled || !canAfford || !this.tinkerSelectedWeaponId;
        btn.textContent = alreadyInstalled ? 'Installed' : canAfford ? 'Install Mod' : 'Need Salvage';
        btn.addEventListener('click', () => {
          if (!this.tinkerSelectedWeaponId) return;
          const res = gameStore.installWeaponMod(this.tinkerSelectedWeaponId, mod.id);
          audioManager.playSfx(res.ok ? 'victory' : 'click');
          if (this.tinkerStatusBanner) this.tinkerStatusBanner.textContent = res.message;
          this.renderTinkerWorkbench();
        });
        footer.appendChild(btn);
        card.appendChild(footer);
        this.tinkerGrid.appendChild(card);
      }
      return;
    }

    this.tinkerWeaponPicker?.classList.add('hidden');

    if (this.tinkerTab === 'gadgets') {
      const activeGadgets = BATTLE_GADGETS.filter((g) => g.rotationCycles.includes(cycle));
      for (const gad of activeGadgets) {
        const card = document.createElement('div');
        card.className = 'curio-item-card';
        const canAfford = gameStore.hasSalvage(gad.cost);
        const ownedQty = gameStore.battleGadgets[gad.id] ?? 0;
        card.innerHTML = `
          <div class="curio-card-top">
            <span class="curio-badge">✦ Single-Use Gadget</span>
            <span class="curio-price">In Pack: ×${ownedQty}</span>
          </div>
          <div class="curio-item-name">${gad.name}</div>
          <div class="curio-item-tagline">${gad.effectSummary}</div>
          <div class="curio-item-desc">${gad.description}<br><em style="color:#6c4c2a;">Finch: "${gad.finchQuote}"</em></div>
          <div style="font-size:12px;margin-top:6px;">Cost: ${fmtCost(gad.cost)}</div>
        `;
        const footer = document.createElement('div');
        footer.className = 'curio-card-footer';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-primary';
        btn.style.cssText = 'font-size:12.5px;padding:6px 12px;';
        btn.disabled = !canAfford;
        btn.textContent = canAfford ? 'Assemble Gadget' : 'Need Salvage';
        btn.addEventListener('click', () => {
          const res = gameStore.craftBattleGadget(gad.id);
          audioManager.playSfx(res.ok ? 'heal' : 'click');
          if (this.tinkerStatusBanner) this.tinkerStatusBanner.textContent = res.message;
          this.renderTinkerWorkbench();
        });
        footer.appendChild(btn);
        card.appendChild(footer);
        this.tinkerGrid.appendChild(card);
      }
      return;
    }

    // Default tab: Clockwork Trinkets (Workbench Exclusive, Rotating)
    const activeTrinkets = CLOCKWORK_TRINKET_RECIPES.filter((r) => r.rotationCycles.includes(cycle));
    for (const rec of activeTrinkets) {
      const eq = gameStore.getEquipmentDef(rec.equipmentId);
      if (!eq) continue;
      const owned = gameStore.ownedEquipment.has(eq.id);
      const canAfford = gameStore.hasSalvage(rec.cost);
      const card = document.createElement('div');
      card.className = 'curio-item-card';
      card.innerHTML = `
        <div class="curio-card-top">
          <span class="curio-badge" style="background:#8a5a1e;color:#fff6dc;">⚙ ${eq.clockworkEffectLabel ?? 'Clockwork Trinket'}</span>
          <span class="curio-price">${owned ? 'Crafted' : `Cycle ${roman}`}</span>
        </div>
        <div class="curio-item-name">${eq.name}</div>
        <div class="curio-item-tagline">${eq.clockworkEffectSummary ?? ''}</div>
        <div class="curio-item-desc">${eq.description}<br><em style="color:#6c4c2a;">Finch: "${rec.finchQuote}"</em></div>
        <div style="font-size:12px;margin-top:6px;">Cost: ${fmtCost(rec.cost)}</div>
      `;
      const footer = document.createElement('div');
      footer.className = 'curio-card-footer';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary';
      btn.style.cssText = 'font-size:12.5px;padding:6px 12px;';
      btn.disabled = owned || !canAfford;
      btn.textContent = owned ? 'Already Crafted' : canAfford ? 'Craft Clockwork Trinket' : 'Need Salvage';
      btn.addEventListener('click', () => {
        const res = gameStore.craftClockworkTrinket(rec.id);
        audioManager.playSfx(res.ok ? 'victory' : 'click');
        if (this.tinkerStatusBanner) this.tinkerStatusBanner.textContent = res.message;
        this.renderTinkerWorkbench();
      });
      footer.appendChild(btn);
      card.appendChild(footer);
      this.tinkerGrid.appendChild(card);
    }
  }

  private showAlchemyRankUpCelebration(newRank: AlchemyMasteryRankDefinition): void {
    if (!this.alchemyRankupBanner) return;
    audioManager.playSfx('levelup');
    if (this.alchemyRankupHeading) {
      this.alchemyRankupHeading.textContent = `★ Path's Alchemy Mastery Rank Up — Rank ${newRank.roman}: ${newRank.title}!`;
    }
    if (this.alchemyRankupQuote) {
      this.alchemyRankupQuote.textContent = `Path: "${newRank.pathQuote}"`;
    }
    if (this.alchemyRankupPerk) {
      this.alchemyRankupPerk.textContent = `Unlocked Perks: ${newRank.perkSummary}`;
    }
    this.alchemyRankupBanner.classList.remove('hidden');
  }

  private formatMonsterIngredientCost(cost: Partial<Record<string, number>>): string {
    const parts: string[] = [];
    for (const def of MONSTER_INGREDIENTS) {
      const req = cost[def.id] ?? 0;
      if (req > 0) {
        const have = gameStore.monsterIngredients[def.id] ?? 0;
        parts.push(`${req} ${def.shortName} (${have})`);
      }
    }
    return parts.join(' • ');
  }

  private renderAlchemyWorkbench(): void {
    if (!this.alchemyGrid) return;

    const mastery = gameStore.getAlchemyMasteryProgress();
    const perks = mastery.rank.perks;

    const isLlew = gameStore.isLlewPartyActive();
    if (this.alchemyRankBadge) {
      this.alchemyRankBadge.textContent = `★ Rank ${mastery.rank.roman} • ${mastery.rank.title}`;
      (this.alchemyRankBadge as HTMLElement).style.background = mastery.rank.badgeColor;
    }
    if (this.alchemyMasteryTitle) {
      this.alchemyMasteryTitle.textContent = isLlew
        ? `Hawke's Novice Alchemy • ${mastery.totalBrews} Brew${mastery.totalBrews === 1 ? '' : 's'}`
        : `Path's Alchemy Mastery • ${mastery.totalBrews} Brew${mastery.totalBrews === 1 ? '' : 's'}`;
    }
    if (this.alchemyMasteryXpText) {
      this.alchemyMasteryXpText.textContent = mastery.nextRank
        ? `${mastery.xp} / ${mastery.nextRank.minXp} Alchemy XP`
        : `${mastery.xp} Alchemy XP • MAX RANK`;
    }
    if (this.alchemyMasteryBarFill) {
      this.alchemyMasteryBarFill.style.width = `${mastery.progressPct}%`;
    }
    if (this.alchemyMasteryActivePerks) {
      this.alchemyMasteryActivePerks.textContent = `Active Perks: ${mastery.rank.perkSummary}`;
    }
    if (this.alchemyMasteryNextReq) {
      if (mastery.nextRank) {
        const remaining = Math.max(0, mastery.nextRank.minXp - mastery.xp);
        this.alchemyMasteryNextReq.textContent = `Next (${remaining} XP): Rank ${mastery.nextRank.roman} ${mastery.nextRank.title} — ${mastery.nextRank.perkSummary}`;
      } else {
        this.alchemyMasteryNextReq.textContent = isLlew
          ? '★ Hawke has mastered field alchemy for House Llew!'
          : '★ Path has reached the pinnacle of Briarhollow Alchemy!';
      }
    }

    if (this.alchemyActiveBuffPill) {
      const buff = gameStore.activeAlchemyBuff;
      this.alchemyActiveBuffPill.textContent = buff
        ? `✦ Elixir: ${buff.name} (${buff.battlesLeft}b)`
        : '✦ No Active Elixir';
    }

    if (this.alchemyReagentBar) {
      this.alchemyReagentBar.innerHTML = '';
      for (const ing of MONSTER_INGREDIENTS) {
        const count = gameStore.monsterIngredients[ing.id] ?? 0;
        const pill = document.createElement('span');
        pill.className = 'alchemy-reagent-pill';
        pill.title = ing.sourceHint;
        const dot = document.createElement('span');
        dot.className = 'alchemy-reagent-dot';
        dot.style.background = ing.color;
        const label = document.createElement('span');
        label.textContent = `${ing.name}: ${count}`;
        pill.appendChild(dot);
        pill.appendChild(label);
        this.alchemyReagentBar.appendChild(pill);
      }
    }

    this.alchemyGrid.innerHTML = '';

    if (this.alchemyTab === 'potions' || this.alchemyMode === 'field_kit') {
      this.alchemyWeaponPicker?.classList.add('hidden');
      this.alchemyImbueFeeNote?.classList.add('hidden');
      const visibleRecipes =
        this.alchemyMode === 'field_kit'
          ? ALCHEMY_POTION_RECIPES.filter((r) => r.category === 'satchel')
          : ALCHEMY_POTION_RECIPES;
      for (const recipe of visibleRecipes) {
        const canCraft = gameStore.hasMonsterIngredientCost(recipe.cost);
        const card = document.createElement('div');
        card.className = 'curio-item-card';

        const top = document.createElement('div');
        top.className = 'curio-item-top';
        const nameEl = document.createElement('div');
        nameEl.className = 'curio-item-name';
        nameEl.textContent = recipe.name;
        const badgeEl = document.createElement('span');
        badgeEl.className = 'curio-item-badge';
        const rawXp = recipe.fullPartyRestore ? 22 : recipe.category === 'elixir' ? 16 : 10;
        const recipeXp = isLlew ? Math.max(1, Math.round(rawXp * 0.4)) : rawXp;
        badgeEl.textContent = `${recipe.category === 'satchel' ? 'Satchel' : 'Elixir'} • +${recipeXp} XP`;
        top.appendChild(nameEl);
        top.appendChild(badgeEl);

        const statsEl = document.createElement('div');
        statsEl.className = 'curio-item-stats';
        const extraBattleNote =
          recipe.buff && perks.elixirBonusBattles > 0
            ? ` (+${perks.elixirBonusBattles}b Mastery)`
            : '';
        statsEl.textContent = `${recipe.effectSummary}${extraBattleNote}`;

        const descEl = document.createElement('div');
        descEl.className = 'curio-item-desc';
        descEl.textContent = recipe.description;

        const footer = document.createElement('div');
        footer.className = 'curio-item-footer';
        const costEl = document.createElement('span');
        costEl.className = 'curio-price-tag';
        costEl.textContent = this.formatMonsterIngredientCost(recipe.cost);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'curio-buy-btn';
        btn.textContent = canCraft ? (isLlew ? 'Brew (Hawke)' : 'Brew') : 'Need Reagents';
        btn.disabled = !canCraft;
        btn.addEventListener('click', () => {
          const res = gameStore.brewAlchemyPotion(recipe.id);
          if (res.ok && res.rankedUp && res.newRank) {
            this.showAlchemyRankUpCelebration(res.newRank);
          } else {
            audioManager.playSfx(res.ok ? 'heal' : 'click');
          }
          if (this.alchemyStatusBanner) {
            this.alchemyStatusBanner.textContent = res.message;
          }
          this.renderAlchemyWorkbench();
        });

        footer.appendChild(costEl);
        footer.appendChild(btn);
        card.appendChild(top);
        card.appendChild(statsEl);
        card.appendChild(descEl);
        card.appendChild(footer);
        this.alchemyGrid.appendChild(card);
      }
      return;
    }

    // Imbue Weapons tab
    const ownedWeapons = EQUIPMENT_ITEMS.filter(
      (it) =>
        it.slot === 'weapon' &&
        gameStore.ownedEquipment.has(it.id) &&
        it.id !== 'nick_amber_war_scythe' &&
        gameStore.isWeaponEligibleForActiveParty(it)
    );
    if (!this.alchemySelectedWeaponId || !ownedWeapons.some((w) => w.id === this.alchemySelectedWeaponId)) {
      this.alchemySelectedWeaponId = ownedWeapons[0]?.id ?? null;
    }
    if (this.alchemyWeaponPicker) {
      this.alchemyWeaponPicker.classList.remove('hidden');
      this.alchemyWeaponPicker.innerHTML = '';
      for (const w of ownedWeapons) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `alchemy-weapon-chip${w.id === this.alchemySelectedWeaponId ? ' selected' : ''}`;
        const holder = gameStore.isItemEquipped(w.id);
        const mergedHolder = gameStore.getMergedBrotherHoldingWeapon(w.id);
        const holderName = holder
          ? isLlew
            ? holder === 'brent'
              ? 'Pemberton'
              : holder === 'path'
                ? 'Orion'
                : 'Hawke'
            : gameStore.isHearthguardPartyActive()
              ? holder === 'brent'
                ? 'Sullivan'
                : holder === 'path'
                  ? 'Pemberton'
                  : 'Lady Llew'
              : holder === 'brent'
                ? 'Brent'
                : holder === 'path'
                  ? 'Path'
                  : 'Sullivan'
          : mergedHolder
            ? mergedHolder === 'orion'
              ? 'Orion'
              : 'Hawke'
            : null;
        const holderTag = holderName ? ` (${holderName})` : '';
        chip.textContent = `${w.name}${holderTag}`;
        const curImbue = gameStore.getWeaponImbue(w.id);
        if (curImbue) {
          const tag = document.createElement('span');
          tag.className = 'alchemy-imbue-tag';
          tag.style.background = curImbue.badgeColor;
          tag.textContent = curImbue.elementLabel;
          chip.appendChild(tag);
        }
        chip.addEventListener('click', () => {
          audioManager.playSfx('click');
          this.alchemySelectedWeaponId = w.id;
          this.renderAlchemyWorkbench();
        });
        this.alchemyWeaponPicker.appendChild(chip);
      }
    }

    if (this.alchemyImbueFeeNote) {
      this.alchemyImbueFeeNote.classList.remove('hidden');
      this.alchemyImbueFeeNote.innerHTML =
        `<span><strong>Binding Fee (salts &amp; oils):</strong> Binding an element to steel requires distilled oils, silvered filings, and alchemical salts at the bench.</span>` +
        `<span class="alchemy-imbue-purse">Purse: ${gameStore.stats.coin} Coin</span>`;
    }

    const selectedWeapon = ownedWeapons.find((w) => w.id === this.alchemySelectedWeaponId) ?? null;
    const currentWeaponImbue = selectedWeapon ? gameStore.getWeaponImbue(selectedWeapon.id) : null;

    for (const imbue of WEAPON_IMBUEMENTS) {
      const alreadyApplied = currentWeaponImbue?.id === imbue.id;
      const hasReagents = gameStore.hasMonsterIngredientCost(imbue.cost);
      const hasCoin = gameStore.stats.coin >= imbue.coinCost;
      const card = document.createElement('div');
      card.className = `curio-item-card${alreadyApplied ? ' owned' : ''}`;

      const top = document.createElement('div');
      top.className = 'curio-item-top';
      const nameEl = document.createElement('div');
      nameEl.className = 'curio-item-name';
      nameEl.textContent = imbue.name;
      const badgeEl = document.createElement('span');
      badgeEl.className = 'curio-item-badge';
      badgeEl.style.background = imbue.badgeColor;
      badgeEl.style.color = '#fff';
      badgeEl.textContent = `${imbue.elementLabel} • +30 XP`;
      top.appendChild(nameEl);
      top.appendChild(badgeEl);

      const statsEl = document.createElement('div');
      statsEl.className = 'curio-item-stats';
      const imbueMasteryNote =
        perks.imbueStrikeBonus > 0 ? ` (+${perks.imbueStrikeBonus} Mastery strike dmg)` : '';
      statsEl.textContent = `${imbue.effectSummary}${imbueMasteryNote}`;

      const descEl = document.createElement('div');
      descEl.className = 'curio-item-desc';
      descEl.textContent = imbue.description;

      const footer = document.createElement('div');
      footer.className = 'curio-item-footer';
      const costStack = document.createElement('div');
      costStack.className = 'alchemy-imbue-cost-stack';
      const costEl = document.createElement('span');
      costEl.className = 'curio-price-tag';
      costEl.textContent = this.formatMonsterIngredientCost(imbue.cost);
      const coinEl = document.createElement('span');
      coinEl.className = `alchemy-coin-fee${!hasCoin && !alreadyApplied ? ' insufficient' : ''}`;
      coinEl.textContent = `Binding Fee: ${imbue.coinCost} Coin${!hasCoin && !alreadyApplied ? ' (Short)' : ''}`;
      costStack.appendChild(costEl);
      costStack.appendChild(coinEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'curio-buy-btn';
      if (!selectedWeapon) {
        btn.textContent = 'Select Weapon';
        btn.disabled = true;
      } else if (alreadyApplied) {
        btn.textContent = 'Imbued';
        btn.disabled = true;
      } else if (!hasReagents && !hasCoin) {
        btn.textContent = 'Need Reagents & Coin';
        btn.disabled = true;
      } else if (!hasCoin) {
        btn.textContent = `Need ${imbue.coinCost} Coin`;
        btn.disabled = true;
      } else if (!hasReagents) {
        btn.textContent = 'Need Reagents';
        btn.disabled = true;
      } else {
        btn.textContent = currentWeaponImbue ? 'Replace Imbue' : 'Imbue Weapon';
        btn.addEventListener('click', () => {
          const res = gameStore.imbueWeapon(selectedWeapon.id, imbue.id);
          if (res.ok && res.rankedUp && res.newRank) {
            this.showAlchemyRankUpCelebration(res.newRank);
          } else {
            audioManager.playSfx(res.ok ? 'victory' : 'click');
          }
          if (this.alchemyStatusBanner) {
            this.alchemyStatusBanner.textContent = res.message;
          }
          this.renderAlchemyWorkbench();
        });
      }

      footer.appendChild(costStack);
      footer.appendChild(btn);
      card.appendChild(top);
      card.appendChild(statsEl);
      card.appendChild(descEl);
      card.appendChild(footer);
      this.alchemyGrid.appendChild(card);
    }
  }

  private openTrainingArenaModal(): void {
    if (!this.arenaModal || !this.arenaGrid) return;
    this.closeDialogue();
    this.closeQuestLog();
    this.closePartyMenu();
    this.closeCurioShopModal();
    this.closeAlchemyWorkbenchModal();
    this.hideWalkingBanter();

    this.arenaOpen = true;
    if (this.arenaPortraitMount) {
      this.arenaPortraitMount.innerHTML = '';
      const img = document.createElement('img');
      img.src = 'assets/sprites/npc_arena_master.png';
      img.alt = 'Arena Master Tamsin';
      this.arenaPortraitMount.appendChild(img);
    }

    if (this.arenaStatusBanner) {
      const partyAvgLv = Math.round(
        gameStore.quest.sullivanJoined
          ? (gameStore.stats.level + gameStore.companion.level + gameStore.sullivan.level) / 3
          : (gameStore.stats.level + gameStore.companion.level) / 2
      );
      this.arenaStatusBanner.textContent =
        `Party Avg Lv. ${partyAvgLv} • Defeat or withdrawal safely restores HP, WP, and cordials outside the Arena.`;
    }

    this.renderTrainingArenaGrid();
    this.arenaModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeTrainingArenaModal(): void {
    if (!this.arenaOpen) return;
    this.arenaOpen = false;
    this.arenaModal?.classList.add('hidden');
    gameEvents.emit(
      'ui:dialogue-state',
      this.dialogueOpen ||
        this.questLogOpen ||
        this.partyMenuOpen ||
        this.cutsceneOpen ||
        this.worldMapOpen ||
        this.curioShopOpen ||
        this.alchemyOpen
    );
  }

  private renderTrainingArenaGrid(): void {
    if (!this.arenaGrid) return;
    const clearedCount = ARENA_CHALLENGES.filter((c) => gameStore.clearedArenaTiers.has(c.id)).length;
    if (this.arenaProgressPill) {
      this.arenaProgressPill.textContent = `✦ ${clearedCount} / ${ARENA_CHALLENGES.length} Tiers Cleared`;
    }

    this.arenaGrid.innerHTML = '';
    for (const ch of ARENA_CHALLENGES) {
      const cleared = gameStore.clearedArenaTiers.has(ch.id);
      const card = document.createElement('div');
      card.className = `curio-item-card${cleared ? ' owned' : ''}`;

      const top = document.createElement('div');
      top.className = 'curio-item-top';
      const nameEl = document.createElement('div');
      nameEl.className = 'curio-item-name';
      nameEl.textContent = `Tier ${ch.roman}: ${ch.title}`;
      const badgeEl = document.createElement('span');
      badgeEl.className = `arena-tier-badge${cleared ? ' cleared' : ''}`;
      badgeEl.textContent = cleared ? `✓ Cleared • Lv. ${ch.recommendedLevel}` : `Rec. Lv. ${ch.recommendedLevel}`;
      top.appendChild(nameEl);
      top.appendChild(badgeEl);

      const statsEl = document.createElement('div');
      statsEl.className = 'curio-item-stats';
      statsEl.textContent = cleared
        ? `Repeat Reward: ${ch.repeatClearSummary}`
        : `First-Clear Prize: ${ch.firstClearSummary}`;

      const descEl = document.createElement('div');
      descEl.className = 'curio-item-desc';
      descEl.textContent = ch.description;

      const footer = document.createElement('div');
      footer.className = 'curio-item-footer';
      const foeEl = document.createElement('span');
      foeEl.className = 'curio-price-tag';
      foeEl.textContent = `Opponent: ${ch.enemyTitle}`;

      const fightBtn = document.createElement('button');
      fightBtn.type = 'button';
      fightBtn.className = 'curio-buy-btn';
      fightBtn.textContent = cleared ? 'Spar Again' : 'Enter Bout';
      fightBtn.addEventListener('click', () => {
        audioManager.playSfx('click');
        this.closeTrainingArenaModal();
        gameEvents.emit('arena:start-challenge', { challengeId: ch.id });
      });

      footer.appendChild(foeEl);
      footer.appendChild(fightBtn);
      card.appendChild(top);
      card.appendChild(statsEl);
      card.appendChild(descEl);
      card.appendChild(footer);
      this.arenaGrid.appendChild(card);
    }
  }

  private toggleQuestLog(): void {
    if (this.questLogOpen) {
      audioManager.playSfx('click');
      this.closeQuestLog();
    } else {
      this.openQuestLog();
    }
  }

  private openQuestLog(): void {
    audioManager.playSfx('click');
    this.closeDialogue();
    this.closePartyMenu();
    this.questLogOpen = true;
    this.renderQuestLog();
    this.questLogModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
  }

  private closeQuestLog(): void {
    if (!this.questLogOpen) return;
    this.questLogOpen = false;
    this.questLogModal.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', this.dialogueOpen || this.partyMenuOpen || this.worldMapOpen);
  }

  private renderQuestLog(): void {
    const s = gameStore.stats;
    const c = gameStore.companion;
    const sul = gameStore.sullivan;
    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;

    this.qlTabQuests.classList.toggle('active', this.questLogTab === 'quests');
    this.qlTabArchive.classList.toggle('active', this.questLogTab === 'archive');
    this.qlTabTravel.classList.toggle('active', this.questLogTab === 'travel');
    this.qlQuestsView.classList.toggle('hidden', this.questLogTab !== 'quests');
    this.qlArchiveView.classList.toggle('hidden', this.questLogTab !== 'archive');
    this.qlTravelView.classList.toggle('hidden', this.questLogTab !== 'travel');

    // Fast Travel tab: disabled in L Story (no magic user in party to cast teleportation)
    if (gameStore.isLlewPartyActive()) {
      this.qlTravelHeader.textContent = 'Fast Travel — Unavailable (No Magic User in Party)';
      this.qlTravelList.innerHTML = '';
      const notice = document.createElement('div');
      notice.className = 'ql-bounty-card';
      notice.style.opacity = '0.9';
      notice.innerHTML = `
        <div class="ql-bounty-head">
          <span class="ql-bounty-name">Teleportation Unavailable</span>
          <span class="ql-badge">On Horseback</span>
        </div>
        <div class="ql-bounty-desc">
          Pemberton, Orion, and Hawke have no magic user in their company to cast teleportation spells. Travel Teyrnas on horseback with Sovereign, Ironwood, and Cinder instead!
        </div>
      `;
      this.qlTravelList.appendChild(notice);
    } else {
      const hideNicksCart = gameStore.isNickActiveInParty() || gameStore.isLlewPartyActive() || gameStore.isMergedStoryActive();
      const visibleFastTravel = FAST_TRAVEL_LOCATIONS.filter((l) => !(hideNicksCart && l.id === 'nicks_wagon'));
      const visitedCount = visibleFastTravel.filter((l) => gameStore.visitedLocations.has(l.id)).length;
      this.qlTravelHeader.textContent = `Visited Landmarks — Fast Travel (${visitedCount}/${visibleFastTravel.length} Discovered)`;
      this.qlTravelList.innerHTML = '';
      for (const loc of visibleFastTravel) {
        const visited = gameStore.visitedLocations.has(loc.id);
        const card = document.createElement('div');
        card.className = `ql-bounty-card${visited ? ' sullivan-warrant' : ''}`;
        if (!visited) card.style.opacity = '0.72';

        const head = document.createElement('div');
        head.className = 'ql-bounty-head';
        const title = document.createElement('span');
        title.className = 'ql-bounty-name';
        title.textContent = visited ? loc.name : `??? (${loc.region})`;
        const badge = document.createElement('span');
        badge.className = `ql-badge${visited ? ' done' : ''}`;
        badge.textContent = visited ? 'Visited' : 'Visit First';
        head.appendChild(title);
        head.appendChild(badge);

        const desc = document.createElement('div');
        desc.className = 'ql-bounty-desc';
        desc.textContent = visited
          ? `${loc.region} — ${loc.description}`
          : `Explore ${loc.region} on foot to unlock Fast Travel to this landmark.`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = visited ? 'btn-primary' : 'btn-secondary';
        btn.style.fontSize = '12.5px';
        btn.style.padding = '5px 12px';
        btn.textContent = visited ? `Fast Travel to ${loc.name}` : 'Locked (Unvisited)';
        btn.disabled = !visited;
        if (visited) {
          btn.addEventListener('click', () => {
            audioManager.playSfx('click');
            this.closeQuestLog();
            gameEvents.emit('ui:fast-travel', loc.id);
          });
        }

        card.appendChild(head);
        card.appendChild(desc);
        card.appendChild(btn);
        this.qlTravelList.appendChild(card);
      }
    }

    const acceptedQuests = this.getAcceptedQuests();
    const tracked = this.resolveTrackedQuest(acceptedQuests);

    this.qlBounties.innerHTML = acceptedQuests
      .map((entry) => {
        const isTracked = entry.id === tracked.id;
        const canTrack = !entry.completed || entry.id === 'main';
        const cardClasses = [
          'ql-bounty-card',
          entry.isStoryQuest ? 'story-quest-card' : '',
          entry.extraCardClass ?? '',
          canTrack ? 'trackable' : '',
          isTracked ? 'tracked' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const storyBadgeHtml = entry.isStoryQuest
          ? '<span class="ql-badge story-quest">Story Quest</span>'
          : '';
        const trackBtnHtml = canTrack
          ? `<button type="button" class="ql-track-btn${isTracked ? ' active' : ''}" data-track-quest="${entry.id}">${
              isTracked ? '★ Tracking' : 'Track'
            }</button>`
          : '';
        return `
          <div class="${cardClasses}"${canTrack ? ` data-track-quest="${entry.id}"` : ''}>
            <div class="ql-bounty-head">
              <span class="ql-bounty-title-group">
                <span class="ql-bounty-name">${entry.title}</span>
                ${storyBadgeHtml}
              </span>
              <span class="ql-bounty-head-right">
                ${trackBtnHtml}
                <span class="ql-badge ${entry.badgeClass}">${entry.badgeText}</span>
              </span>
            </div>
            <div class="ql-bounty-desc" style="margin-bottom:0;">
              ${entry.descHtml}
            </div>
          </div>
        `;
      })
      .join('');

    this.qlBounties.querySelectorAll<HTMLElement>('[data-track-quest]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const qid = el.getAttribute('data-track-quest');
        if (!qid) return;
        audioManager.playSfx('click');
        const clicked = acceptedQuests.find((entry) => entry.id === qid);
        const isManual = !clicked?.isStoryQuest || Boolean(clicked?.completed);
        gameStore.setTrackedQuest(qid, isManual);
        this.renderQuestLog();
      });
    });

    const isLlewJournal = gameStore.isLlewPartyActive();
    if (isLlewJournal) {
      const llewRoadClues = [
        {
          id: 'llew_clue_pass_seal',
          title: 'The Sealed Coastal Pass',
          source: 'Southern Pass Gate',
          summary:
            'A shimmering arcane seal blocks the main highway toward the coast. Ordinary blades rebound harmlessly off its lattice.',
          hint: 'Ride south down the highway and inspect the sealed pass gate.',
          unlocked: seen.has('llew_story_barrier_inspected'),
        },
        {
          id: 'llew_clue_workshop_lead',
          title: 'Clockwork Ward-Breaker Blueprint',
          source: 'Tinkerer Workshop',
          summary:
            'A custom harmonic prototype can overload the pass seal if supplied with three rare resonant components from nearby ruins.',
          hint: 'Follow up on the workshop engineering lead off the eastern branch road.',
          unlocked: seen.has('llew_story_finch_prototype_accepted'),
        },
        {
          id: 'llew_clue_capacitor',
          title: 'Aether-Quartz Capacitor',
          source: 'Sagehollow Cavern-Crypt',
          summary:
            'Recovered an intact Aether-Quartz Capacitor from the depths of Sagehollow Cavern-Crypt to channel the prototype surge.',
          hint: 'Delve into Sagehollow Cavern-Crypt (Lv. 10–11) for the first prototype component.',
          unlocked: seen.has('llew_story_comp_capacitor'),
        },
        {
          id: 'llew_clue_core',
          title: 'Verdant Resonance Core',
          source: 'Overgrown Hollow',
          summary:
            'Recovered the Verdant Resonance Core from the overgrown eastern thicket to stabilize the Ward-Breaker output.',
          hint: 'Search the overgrown eastern hollow (Lv. 12–14) for the second prototype component.',
          unlocked: seen.has('llew_story_comp_core'),
        },
        {
          id: 'llew_clue_coil',
          title: 'Null-Silver Tuning Coil',
          source: 'Mossveil Sunken Ruin',
          summary:
            'Recovered the Null-Silver Tuning Coil from Mossveil Sunken Ruin to attune the prototype frequency to the pass seal.',
          hint: 'Explore Mossveil Sunken Ruin (Lv. 14–16) for the third prototype component.',
          unlocked: seen.has('llew_story_comp_coil'),
        },
      ];

      const llewEstateClues = [
        {
          id: 'llew_clue_hall_regroup',
          title: 'Regrouping at the Estate',
          source: 'Estate Main Hall',
          summary:
            'After escaping the underground holding cells, the sibling trio regrouped inside the Main Hall to plan the rescue.',
          hint: 'Enter the estate Main Hall from the grounds.',
          unlocked: seen.has('llew_story_main_hall_first_entry'),
        },
        {
          id: 'llew_clue_library_plan',
          title: 'Council in the Library',
          source: 'Ornate Plush Library',
          summary:
            'Over estate maps and road dispatches in the library, the siblings resolved to ride south and track the coastal lead directly.',
          hint: 'Clean up upstairs and gather in the library to plan the next move.',
          unlocked: seen.has('llew_story_morning_adventure_wear') || seen.has('llew_story_estate_exit_unlocked'),
        },
        {
          id: 'llew_clue_prototype_built',
          title: 'Ward-Breaker Assembled',
          source: 'Clockwork Workbench',
          summary:
            'All three resonant components have been fitted into a single field-ready Ward-Breaker Prototype capable of shattering the pass seal.',
          hint: 'Return all three components to the workshop to assemble the prototype.',
          unlocked: seen.has('llew_story_ward_breaker_crafted'),
        },
        {
          id: 'llew_clue_pass_opened',
          title: 'Road to Saltport Harbor',
          source: 'Tidal Coastlands Approach',
          summary:
            'With the pass seal shattered, the coastal highway stands open toward Saltport Harbor and the next trail lead.',
          hint: 'Use the completed prototype at the sealed pass gate.',
          unlocked: seen.has('llew_story_barrier_shattered'),
        },
        {
          id: 'llew_clue_courier_davin',
          title: 'Davin\'s Stolen Dispatch',
          source: 'Coastal Highway Milestone',
          summary:
            'Found Pemberton\'s wounded courier Davin on the coastal road. The pirate boss at The Salted Anchor in Saltport Harbor ambushed him and stole the map to the ancient artifact.',
          hint: 'Ride south down the coastal road toward Saltport Harbor.',
          unlocked: seen.has('llew_story_courier_callum_met'),
        },
        {
          id: 'llew_clue_salted_anchor_heist',
          title: 'The Salted Anchor Heist',
          source: 'The Salted Anchor • Saltport Harbor',
          summary:
            'Hawke pickpocketed the stolen map right off Captain Brinehook Garrick\'s coat while Orion held off the pirate crew in a wild tavern brawl. The map points northeast to The Sunken Starwell (Lv. 18–20).',
          hint: 'Confront the pirate boss inside The Salted Anchor tavern in Saltport Harbor.',
          unlocked:
            seen.has('llew_story_dispatch_recovered') ||
            seen.has('llew_story_saltport_brawl_won') ||
            seen.has('llew_story_saltport_brawl_active_lock'),
        },
      ];

      const isPaintedRealmDiscovered = (realm: (typeof PAINTED_REALM_LORE_ENTRIES)[number]): boolean =>
        seen.has(realm.introBeat) || gameStore.visitedLocations.has(realm.id) || seen.has(realm.clearBeat);

      const paintedRealmCardsHtml = PAINTED_REALM_LORE_ENTRIES.map((realm) => {
        const discovered = isPaintedRealmDiscovered(realm);
        const cleared = seen.has(realm.clearBeat);
        if (discovered) {
          return `
            <div class="ql-bounty-card sullivan-warrant">
              <div class="ql-bounty-head">
                <span class="ql-bounty-name">${realm.title} (${realm.levelTag})</span>
                <span class="ql-badge done">${cleared ? 'Cleared' : 'Explored'}</span>
              </div>
              <div class="ql-bounty-desc" style="margin-bottom:2px;"><strong>Region:</strong> ${realm.regionLabel}</div>
              <div class="ql-bounty-desc" style="margin-bottom:${cleared ? '4px' : '0'};">${realm.discoveredSummary}</div>
              ${cleared ? `<div class="ql-bounty-desc" style="margin-bottom:0;"><strong>Sanctum Record:</strong> ${realm.clearedSummary}</div>` : ''}
            </div>
          `;
        }
        return `
          <div class="ql-bounty-card" style="opacity:0.74;">
            <div class="ql-bounty-head">
              <span class="ql-bounty-name">??? (Unexplored Realm • ${realm.levelTag})</span>
              <span class="ql-badge">Locked</span>
            </div>
            <div class="ql-bounty-desc" style="margin-bottom:0;"><em>Lead:</em> ${realm.undiscoveredHint}</div>
          </div>
        `;
      }).join('');

      const paintedFoundCount = PAINTED_REALM_LORE_ENTRIES.filter((r) => isPaintedRealmDiscovered(r)).length;
      const roadFound = llewRoadClues.filter((e) => e.unlocked).length;
      const estateFound = llewEstateClues.filter((e) => e.unlocked).length;
      this.qlPlagueHeader.textContent = `Road, Barrier & Painted Realms (${roadFound + paintedFoundCount}/${llewRoadClues.length + PAINTED_REALM_LORE_ENTRIES.length})`;
      this.qlPatronHeader.textContent = `Estate & Campaign Dossier (${estateFound}/${llewEstateClues.length})`;

      const renderLlewClues = (entries: typeof llewRoadClues): string =>
        entries
          .map((entry) => {
            if (entry.unlocked) {
              return `
                <div class="ql-bounty-card sullivan-warrant">
                  <div class="ql-bounty-head">
                    <span class="ql-bounty-name">${entry.title}</span>
                    <span class="ql-badge done">Discovered</span>
                  </div>
                  <div class="ql-bounty-desc" style="margin-bottom:2px;"><strong>Source:</strong> ${entry.source}</div>
                  <div class="ql-bounty-desc" style="margin-bottom:0;">${entry.summary}</div>
                </div>
              `;
            }
            return `
              <div class="ql-bounty-card" style="opacity:0.74;">
                <div class="ql-bounty-head">
                  <span class="ql-bounty-name">??? (Undiscovered Clue)</span>
                  <span class="ql-badge">Locked</span>
                </div>
                <div class="ql-bounty-desc" style="margin-bottom:0;"><em>Lead:</em> ${entry.hint}</div>
              </div>
            `;
          })
          .join('');

      this.qlArchivePlague.innerHTML = renderLlewClues(llewRoadClues) + paintedRealmCardsHtml;
      this.qlArchivePatron.innerHTML = renderLlewClues(llewEstateClues);

      const llewNotes: string[] = [];
      if (seen.has('llew_story_main_hall_first_entry')) {
        llewNotes.push('Estate Main Hall — Regrouped indoors after escaping the underground cells.');
      }
      if (seen.has('llew_story_bathing_chambers_done')) {
        llewNotes.push('Upper Foyer — Cleaned up in the Bathing Chambers before planning the road ahead.');
      }
      if (seen.has('llew_story_morning_adventure_wear') || seen.has('llew_story_estate_exit_unlocked')) {
        llewNotes.push('Estate Library — Settled on riding south at dawn in fresh travel gear.');
      }
      if (seen.has('llew_story_on_southern_road')) {
        llewNotes.push('Highway South — Rode out through the estate gates on horseback.');
      }
      if (seen.has('llew_story_barrier_inspected')) {
        llewNotes.push('Southern Pass — Discovered an impenetrable seal blocking the coastal road.');
      }
      if (seen.has('llew_story_finch_prototype_accepted')) {
        llewNotes.push('The Barrier & Prototype — Accepted the hunt for three resonant dungeon components.');
      }
      for (const realm of PAINTED_REALM_LORE_ENTRIES) {
        if (seen.has(realm.clearBeat)) {
          llewNotes.push(realm.journalClearedNote);
        } else if (isPaintedRealmDiscovered(realm)) {
          llewNotes.push(realm.journalDiscoveredNote);
        }
      }
      if (seen.has('llew_story_ward_breaker_crafted')) {
        llewNotes.push('Workshop — Assembled the Ward-Breaker Prototype from all three components.');
      }
      if (seen.has('llew_story_barrier_shattered')) {
        llewNotes.push('Southern Pass Opened — Shattered the seal and opened the road toward Saltport Harbor.');
      }
      if (seen.has('llew_story_courier_callum_met')) {
        llewNotes.push('Wounded Courier Davin — Learned the pirate boss at The Salted Anchor stole the artifact map.');
      }
      if (seen.has('llew_story_saltport_brawl_won')) {
        llewNotes.push('The Salted Anchor — Hawke lifted the stolen map and Orion routed Captain Garrick\'s crew, freeing Saltport Harbor!');
      } else if (seen.has('llew_story_dispatch_recovered') || seen.has('llew_story_saltport_brawl_active_lock')) {
        llewNotes.push('The Salted Anchor — Hawke lifted the stolen map and escaped while Orion held off Garrick\'s crew (rematch available at the tavern door).');
      }
      if (gameStore.campfireRests > 0) {
        llewNotes.push(`Roadside Campfire — Rested by the embers (${gameStore.campfireRests}×).`);
      }
      if (gameStore.mealsCooked > 0) {
        llewNotes.push(`Campfire Cooking — Prepared trail meals (${gameStore.mealsCooked}×).`);
      }
      for (const dun of DUNGEONS) {
        if (gameStore.clearedDungeons.has(dun.id)) {
          llewNotes.push(`${dun.name} — Cleared all ${dun.floors.length} dungeon floors in ${dun.region}.`);
        }
      }
      for (const relic of OVERWORLD_RELICS) {
        if (gameStore.collectedRelics.has(relic.id)) {
          llewNotes.push(relic.summary);
        }
      }
      for (const site of OVERWORLD_DISCOVERIES) {
        if (gameStore.discoveredSites.has(site.id)) {
          llewNotes.push(site.summary);
        }
      }

      this.qlMilestones.innerHTML = '';
      if (llewNotes.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'ql-milestone';
        empty.textContent = 'No journal notes recorded yet. Regroup inside the estate and begin the journey south.';
        this.qlMilestones.appendChild(empty);
      } else {
        for (const note of llewNotes) {
          const div = document.createElement('div');
          div.className = 'ql-milestone done';
          div.textContent = `✓ ${note}`;
          this.qlMilestones.appendChild(div);
        }
      }

      const ing = gameStore.ingredients;
      const leaderName = document.getElementById('hud-brent-name')?.textContent?.trim() || 'Eldest Sibling';
      const secondName = document.getElementById('hud-path-name')?.textContent?.trim() || 'Middle Sibling';
      const thirdName = document.getElementById('hud-sullivan-name')?.textContent?.trim() || 'Youngest Sibling';
      this.qlPartyFooter.innerHTML = `
        <span>${leaderName} (Lv. ${s.level}): ${s.hp}/${s.maxHp} HP • ${s.mp}/${s.maxMp} WP</span>
        <span>${secondName} (Lv. ${c.level}): ${c.hp}/${c.maxHp} HP • ${c.mp}/${c.maxMp} WP</span>
        <span>${thirdName} (Lv. ${sul.level}): ${sul.hp}/${sul.maxHp} HP • ${sul.mp}/${sul.maxMp} WP</span>
        <span>Dungeons: ${gameStore.clearedDungeons.size}/${DUNGEONS.length} • Coin: ${s.coin} • Cordials: ${s.potions} • Forage: ${ing.moonleaf}H / ${ing.mushroom}M / ${ing.briarberry}B</span>
      `;
      return;
    }

    // Memory Plague & Patron Archive Tab
    const isArchiveUnlocked = (id: string): boolean => {
      if (id === 'plague_milepost_echo') return seen.has('milepost_one');
      if (id === 'plague_veiled_remnant_nature') return seen.has('campfire_sullivan_truth');
      if (id === 'plague_catacombs_ledger') {
        return gameStore.clearedDungeons.has('moorland_catacombs') || seen.has('catacombs_memory_ledger');
      }
      if (id === 'plague_corvus_source') return gameStore.defeatedSpawnIds.has('mist_sovereign_nw');
      if (id === 'plague_unremembered_rift') {
        return gameStore.secretBossDefeated || seen.has('secret_boss_unremembered');
      }
      if (id === 'patron_rival_bounty') {
        return seen.has('llew_brothers_clash') || q.hawkeDefeated || q.orionDefeated || q.pembertonDefeated;
      }
      if (id === 'patron_signet_seal') return q.llewAmbushCleared;
      if (id === 'patron_lady_elenora') return seen.has('campfire_patron_twist');
      if (id === 'patron_edmund_ashworth') return seen.has('mercy_mission_edmund_entrance');
      return false;
    };

    const plagueEntries = ARCHIVE_ENTRIES.filter((e) => e.category === 'plague');
    const patronEntries = ARCHIVE_ENTRIES.filter((e) => e.category === 'patron');
    const plagueFound = plagueEntries.filter((e) => isArchiveUnlocked(e.id)).length;
    const patronFound = patronEntries.filter((e) => isArchiveUnlocked(e.id)).length;

    const bStoryPaintedRealms = PAINTED_REALM_LORE_ENTRIES.filter(
      (r) => seen.has(r.introBeat) || gameStore.visitedLocations.has(r.id) || seen.has(r.clearBeat)
    );
    const bStoryPaintedHtml = bStoryPaintedRealms
      .map((realm) => {
        const cleared = seen.has(realm.clearBeat);
        return `
          <div class="ql-bounty-card sullivan-warrant">
            <div class="ql-bounty-head">
              <span class="ql-bounty-name">${realm.title} (${realm.levelTag})</span>
              <span class="ql-badge done">${cleared ? 'Cleared' : 'Explored'}</span>
            </div>
            <div class="ql-bounty-desc" style="margin-bottom:2px;"><strong>Region:</strong> ${realm.regionLabel}</div>
            <div class="ql-bounty-desc" style="margin-bottom:${cleared ? '4px' : '0'};">${realm.discoveredSummary}</div>
            ${cleared ? `<div class="ql-bounty-desc" style="margin-bottom:0;"><strong>Sanctum Record:</strong> ${realm.clearedSummary}</div>` : ''}
          </div>
        `;
      })
      .join('');

    this.qlPlagueHeader.textContent = `Memory Plague Clues (${plagueFound}/${plagueEntries.length})`;
    this.qlPatronHeader.textContent = `House Llew, Patron Twists & Southern Realms (${patronFound + bStoryPaintedRealms.length}/${patronEntries.length + PAINTED_REALM_LORE_ENTRIES.length})`;

    const renderArchiveList = (entries: typeof ARCHIVE_ENTRIES): string =>
      entries
        .map((entry) => {
          const unlocked = isArchiveUnlocked(entry.id);
          if (unlocked) {
            return `
              <div class="ql-bounty-card sullivan-warrant">
                <div class="ql-bounty-head">
                  <span class="ql-bounty-name">${entry.title}</span>
                  <span class="ql-badge done">Discovered</span>
                </div>
                <div class="ql-bounty-desc" style="margin-bottom:2px;"><strong>Source:</strong> ${entry.source}</div>
                <div class="ql-bounty-desc" style="margin-bottom:0;">${entry.summary}</div>
              </div>
            `;
          }
          return `
            <div class="ql-bounty-card" style="opacity:0.74;">
              <div class="ql-bounty-head">
                <span class="ql-bounty-name">??? (Undiscovered Clue)</span>
                <span class="ql-badge">Locked</span>
              </div>
              <div class="ql-bounty-desc" style="margin-bottom:0;"><em>Lead:</em> ${entry.hint}</div>
            </div>
          `;
        })
        .join('');

    this.qlArchivePlague.innerHTML = renderArchiveList(plagueEntries);
    this.qlArchivePatron.innerHTML = renderArchiveList(patronEntries) + bStoryPaintedHtml;

    const discoveredNotes: string[] = [];
    if (seen.has('crossroads_departure')) {
      discoveredNotes.push('Crossroads Departure — Set out along the foggy road with Path Dunning.');
    }
    if (seen.has('milepost_one')) {
      discoveredNotes.push('Milepost I — Discovered silver thread from an indigo cloak on the stone.');
    }
    if (seen.has('road_bend_oath')) {
      discoveredNotes.push("Misty Bend — Recalled the Hunter's Oath with Path.");
    }
    if (seen.has('llew_brothers_clash')) {
      discoveredNotes.push('Rival Hunters — Crossed blades with the Llew brothers on the road.');
    }
    if (seen.has('sullivan_first_meeting')) {
      discoveredNotes.push('Milepost III — Spoke with Sullivan, realizing he is the eldest Stellmere brother from the Haunted Manor—and no monster.');
    }
    if (gameStore.campfireRests > 0) {
      discoveredNotes.push(`Roadside Campfire — Rested by the embers (${gameStore.campfireRests}×).`);
    }
    if (gameStore.mealsCooked > 0) {
      discoveredNotes.push(`Campfire Cooking — Prepared hearty trail meals (${gameStore.mealsCooked}×).`);
    }
    if (q.reaverSlain) {
      discoveredNotes.push('Standing Stones — Banished the Fog-Crowned Reaver.');
    }
    if (q.llewAmbushCleared) {
      discoveredNotes.push('Beyond the Stones — Drove back the Llew brothers at the monoliths.');
    }
    if (q.sullivanJoined) {
      discoveredNotes.push('New Companion — Sullivan now travels alongside Brent and Path.');
    }
    if (seen.has('campfire_sullivan_truth')) {
      discoveredNotes.push('Campfire Confidences — Learned Sullivan is a Veiled Remnant protecting Morwen from House Llew.');
    }
    if (seen.has('campfire_patron_twist')) {
      discoveredNotes.push("The Patron & The Plague — Uncovered that Lady Elenora Llew hired her own sons to capture a Veiled Remnant alive to cure her Memory Plague, while Sullivan continues searching for its true cause.");
    }
    if (gameStore.defeatedSpawnIds.has('mist_sovereign_nw')) {
      discoveredNotes.push("Northwestern Moors — Quieted The Hollow Sovereign, freeing stray memories across the northern hills.");
    }
    if (gameStore.secretBossDefeated) {
      discoveredNotes.push('East Misty Overlook — Quieted The Unremembered, freeing centuries of severed memories across Teyrnas!');
    }
    for (const dun of DUNGEONS) {
      if (gameStore.clearedDungeons.has(dun.id)) {
        discoveredNotes.push(`${dun.name} — Cleared all ${dun.floors.length} dungeon floors in ${dun.region}.`);
      }
    }
    for (const realm of PAINTED_REALM_LORE_ENTRIES) {
      if (seen.has(realm.clearBeat)) {
        discoveredNotes.push(realm.journalClearedNote);
      } else if (seen.has(realm.introBeat) || gameStore.visitedLocations.has(realm.id)) {
        discoveredNotes.push(realm.journalDiscoveredNote);
      }
    }
    if (seen.has('morwen_whispering_ridge')) {
      discoveredNotes.push("Whispering Ridge — Met Morwen's spectral apparition alongside Sullivan and vowed to guard their sanctuary.");
    } else if (seen.has('morwen_mist_echo')) {
      discoveredNotes.push('Whispering Ridge — Glimpsed a spectral apparition calling softly for Sullivan in the northern mist.');
    }
    for (const relic of OVERWORLD_RELICS) {
      if (gameStore.collectedRelics.has(relic.id)) {
        discoveredNotes.push(relic.summary);
      }
    }
    for (const site of OVERWORLD_DISCOVERIES) {
      if (gameStore.discoveredSites.has(site.id)) {
        discoveredNotes.push(site.summary);
      }
    }

    this.qlMilestones.innerHTML = '';
    if (discoveredNotes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'ql-milestone';
      empty.textContent = 'No journal notes recorded yet. Follow the foggy road north or explore the open fields.';
      this.qlMilestones.appendChild(empty);
    } else {
      for (const note of discoveredNotes) {
        const div = document.createElement('div');
        div.className = 'ql-milestone done';
        div.textContent = `✓ ${note}`;
        this.qlMilestones.appendChild(div);
      }
    }

    const sulFooter = q.sullivanJoined
      ? `<span>Sullivan (Lv. ${sul.level}): ${sul.hp}/${sul.maxHp} HP • ${sul.mp}/${sul.maxMp} WP</span>`
      : '';
    const ing = gameStore.ingredients;
    this.qlPartyFooter.innerHTML = `
      <span>Brent (Lv. ${s.level}): ${s.hp}/${s.maxHp} HP • ${s.mp}/${s.maxMp} WP</span>
      <span>Path (Lv. ${c.level}): ${c.hp}/${c.maxHp} HP • ${c.mp}/${c.maxMp} WP</span>
      ${sulFooter}
      <span>Dungeons: ${gameStore.clearedDungeons.size}/${DUNGEONS.length} • Coin: ${s.coin} • Cordials: ${s.potions} • Forage: ${ing.moonleaf}H / ${ing.mushroom}M / ${ing.briarberry}B</span>
    `;
  }

  private openSaveSlotsModal(mode: 'title' | 'ingame'): void {
    this.saveSlotsMode = mode;
    this.saveSlotsOpen = true;
    this.saveSlotsTitle.textContent = mode === 'title' ? 'Journey Save Slots' : 'Save & Load Slots';
    this.saveSlotsNote.textContent =
      mode === 'title'
        ? 'Select a parchment ledger to load a saved journey, or begin a fresh adventure without overwriting existing saves until you save in-game.'
        : `Currently playing in Slot ${gameStore.activeSlot}. Save your progress to any slot or load another ledger.`;
    this.renderSaveSlots();
    this.saveSlotsModal.classList.remove('hidden');
    if (mode === 'ingame') {
      gameEvents.emit('ui:dialogue-state', true);
    }
    void gameStore.refreshSlotSummaries();
  }

  private closeSaveSlotsModal(): void {
    if (!this.saveSlotsOpen) return;
    this.saveSlotsOpen = false;
    this.saveSlotsModal.classList.add('hidden');
    if (this.saveSlotsMode === 'ingame') {
      gameEvents.emit('ui:dialogue-state', false);
    }
    gameEvents.emit('ui:save-slots-closed');
  }

  private renderSaveSlots(statusNote?: string): void {
    if (statusNote) {
      this.saveSlotsNote.textContent = statusNote;
    }
    this.saveSlotsList.innerHTML = '';
    for (const info of gameStore.slotSummaries) {
      const card = document.createElement('div');
      card.className = 'ql-bounty-card save-slot-card';
      card.style.marginBottom = '0';

      const head = document.createElement('div');
      head.className = 'ql-bounty-head';
      const isCurrent = gameStore.activeSlot === info.slot;
      const nameSpan = document.createElement('span');
      nameSpan.className = 'ql-bounty-name';
      nameSpan.textContent = `Save Slot ${info.slot}${isCurrent ? ' • Active' : ''}`;
      const badge = document.createElement('span');
      badge.className = `ql-badge ${info.empty ? '' : 'done'}`;
      badge.textContent = info.empty ? 'Empty' : `Lv. ${info.level} • ${info.coin} Coin`;
      head.appendChild(nameSpan);
      head.appendChild(badge);

      const desc = document.createElement('div');
      desc.className = 'ql-bounty-desc';
      desc.style.marginBottom = '6px';
      desc.textContent = info.empty
        ? 'Empty ledger — ready for a new journey.'
        : `${info.partyLabel} • ${info.questLabel} • ${info.battlesWon} Battles Won • Time Played: ${formatPlayTime(info.playTimeSeconds)}`;

      const btnRow = document.createElement('div');
      btnRow.style.display = 'flex';
      btnRow.style.flexWrap = 'wrap';
      btnRow.style.alignItems = 'center';
      btnRow.style.width = '100%';
      btnRow.style.gap = '6px';

      if (this.saveSlotsMode === 'title') {
        if (!info.empty) {
          const btnLoad = document.createElement('button');
          btnLoad.type = 'button';
          btnLoad.className = 'btn-primary';
          btnLoad.style.fontSize = '12.5px';
          btnLoad.style.padding = '5px 12px';
          btnLoad.textContent = `Load Slot ${info.slot}`;
          btnLoad.addEventListener('click', () => {
            audioManager.unlock();
            audioManager.playSfx('click');
            this.closeSaveSlotsModal();
            gameEvents.emit('ui:continue-save', info.slot);
          });
          btnRow.appendChild(btnLoad);
        }

        const btnNew = document.createElement('button');
        btnNew.type = 'button';
        btnNew.className = info.empty ? 'btn-primary' : 'btn-secondary';
        btnNew.style.fontSize = '12.5px';
        btnNew.style.padding = '5px 12px';
        btnNew.textContent = info.empty ? `New Journey (Slot ${info.slot})` : `New Journey`;
        btnNew.addEventListener('click', () => {
          this.closeSaveSlotsModal();
          gameEvents.emit('ui:start-new', info.slot);
        });
        btnRow.appendChild(btnNew);
      } else {
        const btnSave = document.createElement('button');
        btnSave.type = 'button';
        btnSave.className = 'btn-primary';
        btnSave.style.fontSize = '12.5px';
        btnSave.style.padding = '5px 12px';
        btnSave.textContent = info.empty ? `Save to Slot ${info.slot}` : `Overwrite Slot ${info.slot}`;
        btnSave.addEventListener('click', async () => {
          audioManager.playSfx('click');
          const res = await gameStore.saveToSlot(info.slot);
          if (res.ok) {
            this.renderSaveSlots(`Saved your journey to Slot ${info.slot}!`);
          } else {
            this.renderSaveSlots(
              `Could not save to Slot ${info.slot} (${res.error ?? 'storage full'}). Try overwriting an unused slot and saving again.`
            );
          }
        });
        btnRow.appendChild(btnSave);

        if (!info.empty) {
          const btnLoad = document.createElement('button');
          btnLoad.type = 'button';
          btnLoad.className = 'btn-primary';
          btnLoad.style.fontSize = '12.5px';
          btnLoad.style.padding = '5px 12px';
          btnLoad.style.marginLeft = 'auto';
          btnLoad.textContent = `Load Slot ${info.slot}`;
          btnLoad.addEventListener('click', () => {
            audioManager.unlock();
            audioManager.playSfx('click');
            btnRow.innerHTML = '';
            const promptText = document.createElement('span');
            promptText.style.fontSize = '12.5px';
            promptText.style.fontWeight = 'bold';
            promptText.style.color = '#6e1f14';
            promptText.textContent = `Load Slot ${info.slot}? Unsaved progress will be lost.`;
            const btnYes = document.createElement('button');
            btnYes.type = 'button';
            btnYes.className = 'btn-primary';
            btnYes.style.fontSize = '12.5px';
            btnYes.style.padding = '5px 12px';
            btnYes.style.marginLeft = 'auto';
            btnYes.textContent = 'Yes';
            btnYes.addEventListener('click', () => {
              audioManager.playSfx('click');
              this.closeSaveSlotsModal();
              gameEvents.emit('ui:load-slot-in-game', info.slot);
            });
            const btnNo = document.createElement('button');
            btnNo.type = 'button';
            btnNo.className = 'btn-secondary';
            btnNo.style.fontSize = '12.5px';
            btnNo.style.padding = '5px 12px';
            btnNo.textContent = 'No';
            btnNo.addEventListener('click', () => {
              audioManager.playSfx('click');
              this.renderSaveSlots();
            });
            btnRow.appendChild(promptText);
            btnRow.appendChild(btnYes);
            btnRow.appendChild(btnNo);
          });
          btnRow.appendChild(btnLoad);
        }
      }

      card.appendChild(head);
      card.appendChild(desc);
      card.appendChild(btnRow);
      this.saveSlotsList.appendChild(card);
    }
  }

  private getActivePaintedRealmMap(): PaintedRealmMapData | null {
    const scene = gameStore.activeSceneName || '';
    if (scene.startsWith('MemorySanctuaryScene:')) {
      const roomId = scene.slice('MemorySanctuaryScene:'.length) as import('./types').SanctuaryRoomId;
      return getSanctuaryMapData(roomId);
    }
    if (!scene.startsWith('PrototypeRealmScene:')) return null;
    const roomId = scene.slice('PrototypeRealmScene:'.length) as import('./types').PrototypeRealmRoomId;
    return getPaintedRealmMapData(roomId);
  }

  private syncMapModalHeaderAndLegend(dMap: DungeonFloorMapData | null): void {
    const titleEl = this.worldMapModal?.querySelector('.quest-log-title');
    const legendEl = this.worldMapModal?.querySelector('.world-map-legend');
    const hintEl = this.worldMapModal?.querySelector('.world-map-hint');
    const paintedMap = !dMap ? this.getActivePaintedRealmMap() : null;
    if (dMap) {
      if (titleEl) {
        titleEl.textContent = `${dMap.dungeonName} — Floor ${dMap.floorIndex + 1} of ${dMap.totalFloors}`;
      }
      if (legendEl) {
        legendEl.innerHTML =
          '<span><span class="map-leg-dot" style="background:#b82525;"></span>Party</span>' +
          '<span><span class="map-leg-dot" style="background:#3e6e8f;"></span>Exit / Stairs Up</span>' +
          '<span><span class="map-leg-dot" style="background:#c27228;"></span>Stairs Down</span>' +
          '<span><span class="map-leg-dot" style="background:#e8b434;"></span>Chest</span>' +
          '<span><span class="map-leg-dot" style="background:#7d6f5d;"></span>Opened Chest</span>' +
          '<span><span class="map-leg-dot" style="background:#8a1c34;"></span>Boss</span>';
      }
      if (hintEl) {
        hintEl.textContent = 'Explore chambers to reveal rooms, stairs & chests • Drag to pan • Scroll to zoom';
      }
    } else if (paintedMap) {
      if (titleEl) {
        titleEl.textContent = `Chart of ${paintedMap.realmTitle} (${paintedMap.levelRange})`;
      }
      if (legendEl) {
        legendEl.innerHTML =
          '<span><span class="map-leg-dot" style="background:#b82525;box-shadow:0 0 5px #f0b83a;"></span>Current Room</span>' +
          '<span><span class="map-leg-dot" style="background:#f1e1bc;border:1px solid #5c3a1d;"></span>Visited</span>' +
          '<span><span class="map-leg-dot" style="background:#b8a280;border:1px dashed #6b5338;"></span>Unvisited</span>' +
          '<span><span class="map-leg-dot" style="background:#8a1c34;border:1px solid #e8b434;"></span>Boss Room</span>' +
          '<span><span class="map-leg-dot" style="background:#2d9d9a;"></span>Spring</span>';
      }
      if (hintEl) {
        hintEl.textContent = 'Grid room-connection chart • Press M or Esc to close';
      }
    } else if (gameStore.activeSceneName === 'SouthernCoastScene') {
      const isLlewMap = gameStore.isLlewPartyActive();
      if (titleEl) {
        titleEl.textContent = "Cartographer's Map of the Southern Coastlands";
      }
      if (legendEl) {
        legendEl.innerHTML =
          '<span><span class="map-leg-dot" style="background:#b82525;"></span>Party</span>' +
          '<span><span class="map-leg-dot" style="background:#ffe169;box-shadow:0 0 6px #f4b41a;"></span>Quest Objective</span>' +
          `<span><span class="map-leg-dot" style="background:#d99a26;"></span>${isLlewMap ? 'Milemarker' : 'Fast Travel'}</span>` +
          '<span><span class="map-leg-dot" style="background:#8a52d6;"></span>Tidal Waystone</span>' +
          '<span><span class="map-leg-dot" style="background:#4b3d68;"></span>Gray\'s Stronghold</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">🔥</span>Campfire</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">⛺</span>Tent</span>';
      }
      if (hintEl) {
        hintEl.textContent = isLlewMap
          ? 'Drag to pan • Scroll to zoom'
          : 'Click any discovered coastal milemarker to Fast Travel (8 WP) • Drag to pan • Scroll to zoom';
      }
    } else if (gameStore.activeSceneName === 'SouthernRoadScene') {
      const isLlewMap = gameStore.isLlewPartyActive();
      if (titleEl) {
        titleEl.textContent = "Cartographer's Map of the Southern Road";
      }
      if (legendEl) {
        legendEl.innerHTML =
          '<span><span class="map-leg-dot" style="background:#b82525;"></span>Party</span>' +
          '<span><span class="map-leg-dot" style="background:#ffe169;box-shadow:0 0 6px #f4b41a;"></span>Quest Objective</span>' +
          `<span><span class="map-leg-dot" style="background:#d99a26;"></span>${isLlewMap ? 'Road Waypoint' : 'Fast Travel'}</span>` +
          '<span><span class="map-leg-dot" style="background:#3e6e8f;"></span>Landmark / Shrine</span>' +
          '<span><span class="map-leg-dot" style="background:#6c4ea6;"></span>Sanctuary</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">🔥</span>Campfire</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">⛺</span>Tent</span>';
      }
      if (hintEl) {
        hintEl.textContent = isLlewMap
          ? 'Drag to pan • Scroll to zoom'
          : 'Click any discovered landmark to Fast Travel (8 WP) • Drag to pan • Scroll to zoom';
      }
    } else {
      const isLlewMap = gameStore.isLlewPartyActive();
      if (titleEl) {
        titleEl.textContent = "Cartographer's Map of Teyrnas";
      }
      if (legendEl) {
        legendEl.innerHTML =
          '<span><span class="map-leg-dot" style="background:#b82525;"></span>Party</span>' +
          '<span><span class="map-leg-dot" style="background:#ffe169;box-shadow:0 0 6px #f4b41a;"></span>Quest Objective</span>' +
          '<span><span class="map-leg-dot" style="background:#d99a26;"></span>Town / Camp</span>' +
          '<span><span class="map-leg-dot" style="background:#7a2e52;"></span>Dungeon</span>' +
          '<span><span class="map-leg-dot" style="background:#3e6e8f;"></span>Shrine / Landmark</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">🔥</span>Campfire</span>' +
          '<span><span style="display:inline-block;margin-right:4px;font-size:12px;line-height:1;">⛺</span>Tent</span>' +
          (isLlewMap ? '' : '<span><span class="map-leg-dot" style="background:#5b53a6;"></span>Standing Stones</span>');
      }
      if (hintEl) {
        hintEl.textContent = isLlewMap
          ? 'Drag to pan • Scroll to zoom'
          : 'Click any discovered location to Fast Travel (12 WP) • Drag to pan • Scroll to zoom';
      }
    }
  }

  private isMapDisabledInCurrentScene(): boolean {
    const scene = gameStore.activeSceneName || '';
    return (
      scene.startsWith('ManorScene') ||
      scene.startsWith('BranwenHomeScene') ||
      scene.startsWith('LlewMansionScene') ||
      scene.startsWith('InteriorScene')
    );
  }

  private openWorldMap(): void {
    if (!this.worldMapModal) return;
    if (this.isMapDisabledInCurrentScene()) return;
    this.worldMapOpen = true;
    const dMap = gameStore.activeDungeonMap;
    const paintedMap = !dMap ? this.getActivePaintedRealmMap() : null;
    const isSouthRoad = !dMap && !paintedMap && gameStore.activeSceneName === 'SouthernRoadScene';
    const isSouthCoast = !dMap && !paintedMap && gameStore.activeSceneName === 'SouthernCoastScene';
    this.syncMapModalHeaderAndLegend(dMap);
    this.mapCenterX = dMap
      ? dMap.playerX
      : paintedMap
        ? 0
        : isSouthCoast
          ? gameStore.southCoastPos.x
          : isSouthRoad
            ? gameStore.southRoadPos.x
            : gameStore.playerPos.x;
    this.mapCenterY = dMap
      ? dMap.playerY
      : paintedMap
        ? 0
        : isSouthCoast
          ? gameStore.southCoastPos.y
          : isSouthRoad
            ? gameStore.southRoadPos.y
            : gameStore.playerPos.y;
    this.mapZoom = dMap || paintedMap ? 1.0 : isSouthCoast || isSouthRoad ? 1.0 : 1.05;
    this.worldMapModal.classList.remove('hidden');
    gameEvents.emit('ui:dialogue-state', true);
    this.clampWorldMapCenter();
    this.renderWorldMap();
    requestAnimationFrame(() => {
      if (!this.worldMapOpen) return;
      this.clampWorldMapCenter();
      this.renderWorldMap();
    });
  }

  private closeWorldMap(): void {
    if (!this.worldMapOpen) return;
    this.worldMapOpen = false;
    this.mapDragging = false;
    this.worldMapViewport?.classList.remove('dragging');
    this.worldMapModal?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', this.dialogueOpen || this.questLogOpen || this.partyMenuOpen || this.cutsceneOpen);
  }

  private panWorldMap(dxWorld: number, dyWorld: number): void {
    if (!gameStore.activeDungeonMap && this.getActivePaintedRealmMap()) return;
    this.mapCenterX += dxWorld;
    this.mapCenterY += dyWorld;
    this.clampWorldMapCenter();
    this.renderWorldMap();
  }

  private setWorldMapZoom(nextZoom: number): void {
    if (!gameStore.activeDungeonMap && this.getActivePaintedRealmMap()) return;
    const isSouthern =
      !gameStore.activeDungeonMap &&
      (gameStore.activeSceneName === 'SouthernRoadScene' || gameStore.activeSceneName === 'SouthernCoastScene');
    const minZoom = isSouthern ? 0.22 : 0.55;
    this.mapZoom = Math.max(minZoom, Math.min(2.8, nextZoom));
    this.clampWorldMapCenter();
    this.renderWorldMap();
  }

  private getWorldMapMetrics(): { cssW: number; cssH: number; scale: number } {
    const rect = this.worldMapViewport?.getBoundingClientRect();
    const cssW = rect && rect.width > 40 ? Math.floor(rect.width) : 780;
    const cssH = rect && rect.height > 40 ? Math.floor(rect.height) : 440;
    const dMap = gameStore.activeDungeonMap;
    if (dMap) {
      const baseScale = Math.min((cssW - 36) / dMap.floorW, (cssH - 36) / dMap.floorH);
      return { cssW, cssH, scale: baseScale * this.mapZoom };
    }
    if (this.getActivePaintedRealmMap()) {
      return { cssW, cssH, scale: 1 };
    }
    if (gameStore.activeSceneName === 'SouthernCoastScene') {
      const baseScale = Math.max((cssW * 0.68) / COAST_WORLD_SPAN_X, 0.04);
      return { cssW, cssH, scale: baseScale * this.mapZoom };
    }
    if (gameStore.activeSceneName === 'SouthernRoadScene') {
      const baseScale = Math.max((cssW * 0.68) / SOUTH_WORLD_SPAN_X, 0.036);
      return { cssW, cssH, scale: baseScale * this.mapZoom };
    }
    const baseScale = Math.max(cssH / WORLD_SPAN_Y, 0.035);
    return { cssW, cssH, scale: baseScale * this.mapZoom };
  }

  private clampWorldMapCenter(): void {
    const { cssW, cssH, scale } = this.getWorldMapMetrics();
    const halfViewW = (cssW * 0.5) / scale;
    const halfViewH = (cssH * 0.5) / scale;
    const dMap = gameStore.activeDungeonMap;
    if (dMap) {
      if (halfViewW * 2 >= dMap.floorW) {
        this.mapCenterX = dMap.floorW * 0.5;
      } else {
        this.mapCenterX = Math.max(halfViewW, Math.min(dMap.floorW - halfViewW, this.mapCenterX));
      }
      if (halfViewH * 2 >= dMap.floorH) {
        this.mapCenterY = dMap.floorH * 0.5;
      } else {
        this.mapCenterY = Math.max(halfViewH, Math.min(dMap.floorH - halfViewH, this.mapCenterY));
      }
      return;
    }
    if (this.getActivePaintedRealmMap()) {
      this.mapCenterX = 0;
      this.mapCenterY = 0;
      return;
    }
    if (gameStore.activeSceneName === 'SouthernCoastScene') {
      const midX = COAST_WORLD_MIN_X + COAST_WORLD_SPAN_X * 0.5;
      if (halfViewW * 2 >= COAST_WORLD_SPAN_X) {
        this.mapCenterX = midX;
      } else {
        this.mapCenterX = Math.max(COAST_WORLD_MIN_X + halfViewW, Math.min(COAST_WORLD_MAX_X - halfViewW, this.mapCenterX));
      }
      if (halfViewH * 2 >= COAST_WORLD_HEIGHT) {
        this.mapCenterY = COAST_WORLD_HEIGHT * 0.5;
      } else {
        this.mapCenterY = Math.max(halfViewH, Math.min(COAST_WORLD_HEIGHT - halfViewH, this.mapCenterY));
      }
      return;
    }
    if (gameStore.activeSceneName === 'SouthernRoadScene') {
      const midX = SOUTH_WORLD_MIN_X + SOUTH_WORLD_SPAN_X * 0.5;
      if (halfViewW * 2 >= SOUTH_WORLD_SPAN_X) {
        this.mapCenterX = midX;
      } else {
        this.mapCenterX = Math.max(SOUTH_WORLD_MIN_X + halfViewW, Math.min(SOUTH_WORLD_MAX_X - halfViewW, this.mapCenterX));
      }
      if (halfViewH * 2 >= SOUTH_WORLD_HEIGHT) {
        this.mapCenterY = SOUTH_WORLD_HEIGHT * 0.5;
      } else {
        this.mapCenterY = Math.max(halfViewH, Math.min(SOUTH_WORLD_HEIGHT - halfViewH, this.mapCenterY));
      }
      return;
    }
    if (halfViewW * 2 >= WORLD_WIDTH) {
      this.mapCenterX = WORLD_WIDTH * 0.5;
    } else {
      this.mapCenterX = Math.max(halfViewW, Math.min(WORLD_WIDTH - halfViewW, this.mapCenterX));
    }
    const midY = WORLD_MIN_Y + WORLD_SPAN_Y * 0.5;
    if (halfViewH * 2 >= WORLD_SPAN_Y) {
      this.mapCenterY = midY;
    } else {
      this.mapCenterY = Math.max(WORLD_MIN_Y + halfViewH, Math.min(WORLD_HEIGHT - halfViewH, this.mapCenterY));
    }
  }

  private renderDungeonMap(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    scale: number,
    dMap: DungeonFloorMapData
  ): void {
    this.worldMapClickablePins = [];
    const toSx = (wx: number) => cssW * 0.5 + (wx - this.mapCenterX) * scale;
    const toSy = (wy: number) => cssH * 0.5 + (wy - this.mapCenterY) * scale;

    // 1. Dark crypt parchment backdrop
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.5,
      cssH * 0.12,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72
    );
    bgGrad.addColorStop(0, '#2c2529');
    bgGrad.addColorStop(1, '#181418');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const fx0 = toSx(0);
    const fy0 = toSy(0);
    const fw = dMap.floorW * scale;
    const fh = dMap.floorH * scale;

    // 2. Outer solid dungeon rock block
    ctx.fillStyle = '#332b34';
    ctx.fillRect(fx0, fy0, fw, fh);
    ctx.strokeStyle = '#141016';
    ctx.lineWidth = 2;
    ctx.strokeRect(fx0, fy0, fw, fh);

    // 3. Walkable dungeon floor interior (warm aged parchment stone)
    const ix = toSx(dMap.marginX - 18);
    const iy = toSy(dMap.marginTop - 18);
    const iw = (dMap.floorW - (dMap.marginX - 18) * 2) * scale;
    const ih = (dMap.floorH - (dMap.marginTop - 18) - (dMap.marginBottom - 18)) * scale;
    ctx.fillStyle = '#e5d6b8';
    ctx.fillRect(ix, iy, iw, ih);

    // Subtle stone flagstone grid lines inside walkable rooms
    ctx.strokeStyle = 'rgba(72, 56, 42, 0.14)';
    ctx.lineWidth = 1;
    const gridStep = 140;
    for (let gx = dMap.marginX; gx < dMap.floorW - dMap.marginX; gx += gridStep) {
      const sx = toSx(gx);
      ctx.beginPath();
      ctx.moveTo(sx, iy);
      ctx.lineTo(sx, iy + ih);
      ctx.stroke();
    }
    for (let gy = dMap.marginTop; gy < dMap.floorH - dMap.marginBottom; gy += gridStep) {
      const sy = toSy(gy);
      ctx.beginPath();
      ctx.moveTo(ix, sy);
      ctx.lineTo(ix + iw, sy);
      ctx.stroke();
    }

    // 4. Interior stone walls & pillars
    ctx.fillStyle = '#3a313c';
    ctx.strokeStyle = '#1b161d';
    ctx.lineWidth = 1.4;
    for (const w of dMap.walls) {
      const wx = toSx(w.x);
      const wy = toSy(w.y);
      const ww = w.w * scale;
      const wh = w.h * scale;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.strokeRect(wx, wy, ww, wh);
    }

    // 5. Fog of war over unexplored cells (revealing explored rooms & corridors)
    const exploredSet = gameStore.getDungeonExploredSet(dMap.dungeonId, dMap.floorIndex);
    const cellW = dMap.floorW / DUNGEON_MAP_FOG_COLS;
    const cellH = dMap.floorH / DUNGEON_MAP_FOG_ROWS;
    ctx.fillStyle = 'rgba(22, 18, 24, 0.97)';
    for (let r = 0; r < DUNGEON_MAP_FOG_ROWS; r++) {
      const cy0 = toSy(r * cellH);
      const ch = cellH * scale + 0.8;
      for (let c = 0; c < DUNGEON_MAP_FOG_COLS; c++) {
        if (exploredSet.has(r * DUNGEON_MAP_FOG_COLS + c)) continue;
        const cx0 = toSx(c * cellW);
        const cw = cellW * scale + 0.8;
        ctx.fillRect(cx0, cy0, cw, ch);
      }
    }

    const isVisible = (x: number, y: number) =>
      gameStore.isDungeonMapRevealed(dMap.dungeonId, dMap.floorIndex, x, y, dMap.floorW, dMap.floorH);

    // 6. Chests (shown once their room/corridor has been explored)
    for (const ch of dMap.chests) {
      if (!isVisible(ch.x, ch.y)) continue;
      const opened = gameStore.discoveredSites.has(ch.id);
      const sx = toSx(ch.x);
      const sy = toSy(ch.y);
      ctx.fillStyle = opened ? '#7d6f5d' : '#e8b434';
      ctx.strokeStyle = '#241a12';
      ctx.lineWidth = 1.6;
      ctx.fillRect(sx - 6, sy - 5, 12, 10);
      ctx.strokeRect(sx - 6, sy - 5, 12, 10);
      if (!opened) {
        ctx.fillStyle = '#fff3c4';
        ctx.fillRect(sx - 1.5, sy - 1, 3, 3);
      }
    }

    // 7. Stairs & Exit Doors
    const drawStairsPin = (x: number, y: number, label: string, color: string, isDown: boolean) => {
      if (!isVisible(x, y)) return;
      const sx = toSx(x);
      const sy = toSy(y);
      ctx.fillStyle = color;
      ctx.strokeStyle = '#f8f0dc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny up/down chevron inside marker
      ctx.strokeStyle = '#fffaf0';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      if (isDown) {
        ctx.moveTo(sx - 3.5, sy - 1.5);
        ctx.lineTo(sx, sy + 2.5);
        ctx.lineTo(sx + 3.5, sy - 1.5);
      } else {
        ctx.moveTo(sx - 3.5, sy + 1.5);
        ctx.lineTo(sx, sy - 2.5);
        ctx.lineTo(sx + 3.5, sy + 1.5);
      }
      ctx.stroke();

      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20, 16, 22, 0.82)';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillRect(sx - tw * 0.5, sy + 11, tw, 16);
      ctx.fillStyle = '#f7ebd2';
      ctx.fillText(label, sx, sy + 23);
    };

    drawStairsPin(dMap.upStairs.x, dMap.upStairs.y, dMap.upStairs.label, '#3e6e8f', false);
    if (dMap.downStairs) {
      drawStairsPin(dMap.downStairs.x, dMap.downStairs.y, dMap.downStairs.label, '#c27228', true);
    }

    // 8. Boss chamber marker on final floor (if explored and undefeated)
    if (dMap.bossPos && !dMap.bossDefeated() && isVisible(dMap.bossPos.x, dMap.bossPos.y)) {
      const bx = toSx(dMap.bossPos.x);
      const by = toSy(dMap.bossPos.y);
      ctx.fillStyle = '#8a1c34';
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by - 9);
      ctx.lineTo(bx + 9, by);
      ctx.lineTo(bx, by + 9);
      ctx.lineTo(bx - 9, by);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(28, 12, 18, 0.85)';
      ctx.fillRect(bx - 22, by + 11, 44, 16);
      ctx.fillStyle = '#ffe599';
      ctx.fillText('Boss', bx, by + 23);
    }

    // 9. Player position marker (always visible)
    const px = toSx(dMap.playerX);
    const py = toSy(dMap.playerY);
    ctx.fillStyle = 'rgba(184, 37, 37, 0.28)';
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b82525';
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20, 14, 14, 0.85)';
    ctx.fillRect(px - 17, py - 26, 34, 15);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText('You', px, py - 15);

    if (this.worldMapExplored) {
      this.worldMapExplored.textContent = `Floor Explored: ${gameStore.getDungeonFloorExploredPercent(dMap)}%`;
    }
  }

  private renderSouthRoadMap(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, scale: number): void {
    // Outer parchment sea & misty highland backdrop
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.5,
      cssH * 0.12,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72
    );
    bgGrad.addColorStop(0, '#d8c59e');
    bgGrad.addColorStop(0.75, '#c7b085');
    bgGrad.addColorStop(1, '#b39a6e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Exact shared widened SouthernRoadScene world geometry (x: -3200..11600, y: 0..32000)
    const srH = SOUTH_WORLD_HEIGHT;
    const toSx = (wx: number) => cssW * 0.5 + (wx - this.mapCenterX) * scale;
    const toSy = (wy: number) => cssH * 0.5 + (wy - this.mapCenterY) * scale;

    const roadPts: Array<{ x: number; y: number }> = [
      { x: 4200, y: 0 },
      { x: 4200, y: 900 },
      { x: 3780, y: 2400 },
      { x: 3260, y: 4400 },
      { x: 3680, y: 6600 },
      { x: 4680, y: 8800 },
      { x: 5260, y: 11200 },
      { x: 4820, y: 13600 },
      { x: 3820, y: 16000 },
      { x: 3180, y: 18400 },
      { x: 3560, y: 20800 },
      { x: 4720, y: 23000 },
      { x: 5180, y: 25400 },
      { x: 4540, y: 27600 },
      { x: 4180, y: 29400 },
      { x: 4200, y: 31000 },
      { x: 4200, y: srH },
    ];
    const roadCenter = (y: number): number => {
      const cy = Math.max(0, Math.min(srH, y));
      for (let i = 0; i < roadPts.length - 1; i++) {
        const a = roadPts[i];
        const b = roadPts[i + 1];
        if (cy >= a.y && cy <= b.y) {
          const t = (cy - a.y) / Math.max(1, b.y - a.y);
          const smooth = t * t * (3 - 2 * t);
          return a.x + (b.x - a.x) * smooth;
        }
      }
      return 4200;
    };

    // Exact contoured Southern Road widened organic landmass silhouette
    const traceSouthValley = () => {
      const steps = 112;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const y = (i / steps) * srH;
        const b = getSouthernBoundsAtY(y);
        if (i === 0) ctx.moveTo(toSx(b.minX), toSy(y));
        else ctx.lineTo(toSx(b.minX), toSy(y));
      }
      for (let i = steps; i >= 0; i--) {
        const y = (i / steps) * srH;
        const b = getSouthernBoundsAtY(y);
        ctx.lineTo(toSx(b.maxX), toSy(y));
      }
      ctx.closePath();
    };

    // Soft outer highland halo
    ctx.save();
    traceSouthValley();
    ctx.shadowColor = 'rgba(72, 48, 22, 0.36)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#dde5be';
    ctx.fill();
    ctx.restore();

    // Clip all interior terrain, rivers, roads, trails, and fog of war to the exact valley silhouette
    ctx.save();
    traceSouthValley();
    ctx.clip();

    // Rich sage-hills & southern coastal lowlands watercolor gradient
    const hillGrad = ctx.createLinearGradient(0, toSy(0), 0, toSy(srH));
    hillGrad.addColorStop(0, '#dae2bf');
    hillGrad.addColorStop(0.45, '#cfe0b2');
    hillGrad.addColorStop(0.88, '#dce2bc');
    hillGrad.addColorStop(0.97, '#e2d7ae');
    hillGrad.addColorStop(1, '#c8d8cf');
    ctx.fillStyle = hillGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle cartographer latitude/longitude grid across the widened landmass
    ctx.strokeStyle = 'rgba(116, 86, 48, 0.14)';
    ctx.lineWidth = 1;
    for (let gx = SOUTH_WORLD_MIN_X; gx <= SOUTH_WORLD_MAX_X; gx += 1200) {
      const sx = toSx(gx);
      if (sx < -20 || sx > cssW + 20) continue;
      ctx.beginPath();
      ctx.moveTo(sx, toSy(0));
      ctx.lineTo(sx, toSy(srH));
      ctx.stroke();
    }
    for (let gy = 2000; gy < srH; gy += 2000) {
      const sy = toSy(gy);
      if (sy < -20 || sy > cssH + 20) continue;
      ctx.beginPath();
      ctx.moveTo(toSx(SOUTH_WORLD_MIN_X), sy);
      ctx.lineTo(toSx(SOUTH_WORLD_MAX_X), sy);
      ctx.stroke();
    }

    // Southern Coast shoreline wash along the southern terminus (y = 31350..32000)
    const coastTopY = toSy(31450);
    const coastBotY = toSy(srH);
    if (coastBotY > -20 && coastTopY < cssH + 20) {
      const seaGrad = ctx.createLinearGradient(0, coastTopY, 0, coastBotY);
      seaGrad.addColorStop(0, 'rgba(112, 166, 184, 0.15)');
      seaGrad.addColorStop(0.45, 'rgba(84, 146, 174, 0.62)');
      seaGrad.addColorStop(1, 'rgba(58, 114, 148, 0.85)');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(toSx(SOUTH_WORLD_MIN_X), coastTopY, SOUTH_WORLD_SPAN_X * scale, coastBotY - coastTopY);
    }

    // Exact two wide watercolor rivers extending all the way to the widened west & east edges
    const riverDefs = [
      {
        width: 316,
        points: [
          { x: SOUTH_WORLD_MIN_X, y: 8150 },
          { x: -1200, y: 8320 },
          { x: 0, y: 8400 },
          { x: 1650, y: 8650 },
          { x: 3200, y: 9020 },
          { x: 4820, y: 9120 },
          { x: 6450, y: 9420 },
          { x: 8400, y: 9200 },
          { x: SOUTH_WORLD_MAX_X, y: 9480 },
        ],
        bridgeY: 9105,
      },
      {
        width: 332,
        points: [
          { x: SOUTH_WORLD_MIN_X, y: 23720 },
          { x: -1400, y: 23580 },
          { x: 0, y: 23450 },
          { x: 1800, y: 23180 },
          { x: 3450, y: 22920 },
          { x: 4720, y: 23000 },
          { x: 6350, y: 22620 },
          { x: 8400, y: 22880 },
          { x: SOUTH_WORLD_MAX_X, y: 22580 },
        ],
        bridgeY: 22995,
      },
    ];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const river of riverDefs) {
      const traceRiver = () => {
        ctx.beginPath();
        river.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(toSx(p.x), toSy(p.y));
          else ctx.lineTo(toSx(p.x), toSy(p.y));
        });
      };
      traceRiver();
      ctx.strokeStyle = 'rgba(138, 156, 132, 0.38)';
      ctx.lineWidth = Math.max(6, river.width * 1.48 * scale);
      ctx.stroke();

      traceRiver();
      ctx.strokeStyle = 'rgba(104, 162, 184, 0.56)';
      ctx.lineWidth = Math.max(4.4, river.width * 1.08 * scale);
      ctx.stroke();

      traceRiver();
      ctx.strokeStyle = 'rgba(72, 132, 166, 0.85)';
      ctx.lineWidth = Math.max(3, river.width * 0.78 * scale);
      ctx.stroke();

      traceRiver();
      ctx.strokeStyle = 'rgba(182, 224, 236, 0.54)';
      ctx.lineWidth = Math.max(1.2, river.width * 0.28 * scale);
      ctx.stroke();
    }

    // Branching dirt wagon trails leading to all POIs (including the 4 newly widened east & west wilds POIs!)
    const srTrails: Array<Array<{ x: number; y: number }>> = [
      // Overgrown Wayfarer's Shrine (west near y=4600)
      [
        { x: roadCenter(4780), y: 4780 },
        { x: roadCenter(4600) - 420, y: 4680 },
        { x: roadCenter(4600) - 840, y: 4560 },
        { x: roadCenter(4600) - 1180, y: 4600 },
      ],
      // First Vigil Lantern Cairn (northeastern ridge, x=5420, y=4850)
      [
        { x: roadCenter(4850), y: 4990 },
        { x: roadCenter(4850) + 560, y: 4920 },
        { x: roadCenter(4850) + 1140, y: 4825 },
        { x: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.x, y: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.y },
      ],
      // NEW: Sunstone Bluff Lookout (deep NW basin, x=-1350, y=6200)
      [
        { x: roadCenter(6200), y: 6200 },
        { x: 1650, y: 6320 },
        { x: 120, y: 6140 },
        { x: -1350, y: 6200 },
      ],
      // Quiet Riverside Overlook (east near y=9850)
      [
        { x: roadCenter(9990), y: 9990 },
        { x: roadCenter(9850) + 460, y: 9910 },
        { x: roadCenter(9850) + 1120, y: 9850 },
      ],
      // Mossy Stone Circle (west near y=13200)
      [
        { x: roadCenter(13360), y: 13360 },
        { x: roadCenter(13200) - 540, y: 13260 },
        { x: roadCenter(13200) - 1080, y: 13160 },
        { x: roadCenter(13200) - 1560, y: 13200 },
      ],
      // NEW: Eastwood Ranger Watch-Camp (deep Eastern Timberlands, x=9450, y=14400)
      [
        { x: roadCenter(14400), y: 14400 },
        { x: 6450, y: 14280 },
        { x: 8050, y: 14520 },
        { x: 9450, y: 14400 },
      ],
      // Ruined Watchtower (east near y=19800)
      [
        { x: roadCenter(19680), y: 19680 },
        { x: roadCenter(19800) + 580, y: 19770 },
        { x: roadCenter(19800) + 1120, y: 19840 },
        { x: roadCenter(19800) + 1580, y: 19800 },
      ],
      // NEW: Riverbend Smuggler's Hoard (deep SW moor, x=-1620, y=22100)
      [
        { x: roadCenter(22100), y: 22100 },
        { x: 1800, y: 22020 },
        { x: 80, y: 22180 },
        { x: -1620, y: 22100 },
      ],
      // Curio Cart Turnout (east near y=24200)
      [
        { x: roadCenter(24090), y: 24090 },
        { x: roadCenter(24200) + 430, y: 24200 },
        { x: roadCenter(24330), y: 24330 },
      ],
      // Forgotten Supply Cache (west near y=26000)
      [
        { x: roadCenter(25920), y: 25920 },
        { x: roadCenter(26000) - 520, y: 26010 },
        { x: roadCenter(26000) - 1020, y: 25975 },
        { x: roadCenter(26000) - 1460, y: 26000 },
      ],
      // NEW: Amber Cliff Shrine (SE lowlands terrace, x=8350, y=26600)
      [
        { x: roadCenter(26600), y: 26600 },
        { x: 6420, y: 26480 },
        { x: 8350, y: 26600 },
      ],
    ];
    ctx.strokeStyle = 'rgba(138, 98, 54, 0.78)';
    ctx.lineWidth = Math.max(1.8, 56 * scale);
    ctx.setLineDash([Math.max(4, 6 * this.mapZoom), Math.max(3, 4 * this.mapZoom)]);
    for (const trail of srTrails) {
      ctx.beginPath();
      trail.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toSx(p.x), toSy(p.y));
        else ctx.lineTo(toSx(p.x), toSy(p.y));
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Main winding north-to-south cobblestone highway (dark casing + warm stone center)
    const traceMainRoad = () => {
      ctx.beginPath();
      for (let y = 0; y <= srH; y += 240) {
        const sx = toSx(roadCenter(y));
        const sy = toSy(y);
        if (y === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    };
    traceMainRoad();
    ctx.strokeStyle = 'rgba(74, 54, 34, 0.48)';
    ctx.lineWidth = Math.max(5.5, 220 * scale);
    ctx.stroke();
    traceMainRoad();
    ctx.strokeStyle = '#c8b693';
    ctx.lineWidth = Math.max(3.2, 150 * scale);
    ctx.stroke();

    // Timber bridge markers where the highway crosses the two wide rivers
    for (const river of riverDefs) {
      const bx = toSx(roadCenter(river.bridgeY));
      const by = toSy(river.bridgeY);
      const bw = Math.max(8, 220 * scale);
      const bh = Math.max(10, 380 * scale);
      ctx.fillStyle = '#8b5e34';
      ctx.strokeStyle = '#3d2410';
      ctx.lineWidth = 1.4;
      ctx.fillRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
      ctx.strokeRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
    }

    // Curved eastern cobblestone branch to Branwen Homestead (exact EAST_BRANCH_Y = 29400)
    const branchY = 29400;
    const branchStartX = roadCenter(branchY);
    const branchEndX = getSouthernBoundsAtY(branchY).maxX;
    const traceEastBranch = () => {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const wx = branchStartX + (branchEndX - branchStartX) * t;
        const wy = branchY + Math.sin(t * Math.PI * 1.4) * 110;
        if (i === 0) ctx.moveTo(toSx(wx), toSy(wy));
        else ctx.lineTo(toSx(wx), toSy(wy));
      }
    };
    traceEastBranch();
    ctx.strokeStyle = 'rgba(74, 54, 34, 0.48)';
    ctx.lineWidth = Math.max(4.8, 190 * scale);
    ctx.stroke();
    traceEastBranch();
    ctx.strokeStyle = '#c8b693';
    ctx.lineWidth = Math.max(2.8, 130 * scale);
    ctx.stroke();

    // Hunter Base Camp clearing ring (y = 16150)
    const campX = roadCenter(16150) + 195;
    ctx.fillStyle = 'rgba(186, 146, 86, 0.52)';
    ctx.beginPath();
    ctx.arc(toSx(campX), toSy(16150), Math.max(7, 360 * scale), 0, Math.PI * 2);
    ctx.fill();

    // High-contrast Fog of War over unexplored Southern Road cells (exact 48x96 grid matching state.ts)
    const cols = 48;
    const rows = 96;
    const cellW = SOUTH_WORLD_SPAN_X / cols;
    const cellH = srH / rows;
    const drawCellW = cellW * scale;
    const drawCellH = cellH * scale;
    const pad = Math.max(2.5, Math.min(drawCellW, drawCellH) * 0.2);

    ctx.fillStyle = 'rgba(156, 138, 108, 0.94)';
    for (let r = 0; r < rows; r++) {
      const sy = toSy(r * cellH);
      if (sy + drawCellH < -pad || sy > cssH + pad) continue;
      for (let c = 0; c < cols; c++) {
        if (gameStore.exploredSouthRoadCells.has(r * cols + c)) continue;
        const sx = toSx(SOUTH_WORLD_MIN_X + c * cellW);
        if (sx + drawCellW < -pad || sx > cssW + pad) continue;
        ctx.fillRect(sx - pad * 0.5, sy - pad * 0.5, drawCellW + pad, drawCellH + pad);
      }
    }

    // Subtle swirling mist puffs on unexplored fog cells
    ctx.fillStyle = 'rgba(120, 102, 76, 0.26)';
    for (let r = 0; r < rows; r++) {
      const cy = toSy((r + 0.5) * cellH);
      if (cy < -drawCellH || cy > cssH + drawCellH) continue;
      for (let c = 0; c < cols; c++) {
        if (gameStore.exploredSouthRoadCells.has(r * cols + c)) continue;
        if ((r + c) % 2 !== 0) continue;
        const cx = toSx(SOUTH_WORLD_MIN_X + (c + 0.5) * cellW);
        if (cx < -drawCellW || cx > cssW + drawCellW) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(3.5, Math.min(drawCellW, drawCellH) * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Valley cartographer ink outline
    ctx.save();
    traceSouthValley();
    ctx.strokeStyle = '#6c4d2b';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 1. Fast-Travel Milemarkers (exact coordinates matching SouthernRoadScene.buildFastTravelMilemarkers)
    this.worldMapClickablePins = [];
    const curioCartX = roadCenter(24200) + 430;
    const northEstateEndX = getSouthernBoundsAtY(1400).maxX;
    const southSpots = [
      { id: 'ft_north_gate', label: 'Northern Gate', x: 4200 - 185, y: 210 + 260 },
      { id: 'ft_estate_lane', label: 'Grand Estate Gate', x: northEstateEndX - 240, y: 1400 + 132 },
      { id: 'ft_hunter_camp', label: 'Hunter Base Camp', x: roadCenter(16150) + 195, y: 16150 + 95 },
      { id: 'ft_curio_cart', label: 'Curio Cart Turnout', x: curioCartX - 210, y: 24200 + 85 },
      { id: 'ft_homestead_lane', label: 'Homestead Lane (Branwen Home)', x: branchEndX - 240, y: branchY + 132 },
    ];
    let discoveredCount = 0;
    for (const spot of southSpots) {
      const isDiscovered =
        gameStore.visitedLocations.has(spot.id) || gameStore.isSouthRoadRevealed(spot.x, spot.y);
      if (!isDiscovered) continue;
      discoveredCount += 1;
      const sx = toSx(spot.x);
      const sy = toSy(spot.y);
      if (sx < -40 || sx > cssW + 40 || sy < -40 || sy > cssH + 40) continue;
      this.worldMapClickablePins.push({
        sx,
        sy,
        radius: 24,
        x: spot.x,
        y: spot.y,
        name: spot.label,
        fastTravelId: spot.id,
      });
      const isHovered = this.hoveredMapPinName === spot.label;
      ctx.save();
      ctx.fillStyle = isHovered ? '#ffe082' : '#d6a447';
      ctx.strokeStyle = '#2d1a0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, isHovered ? 8.5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 12px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const lbl = `✦ ${spot.label}`;
      const tw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = isHovered ? 'rgba(92, 42, 16, 0.94)' : 'rgba(38, 24, 14, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 27, tw, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(lbl, sx, sy - 13);
      ctx.restore();
    }

    // 2. Roadside & Expanded Wilds POIs / Landmarks (revealed once explored in fog or discovered)
    const southPois = [
      { id: 'sr_wayfarer_shrine', label: "Wayfarer's Shrine", x: roadCenter(4600) - 1180, y: 4600, color: '#3e6e8f' },
      {
        id: 'sr_vigil_lantern_cairn',
        label: 'First Vigil Lantern Cairn',
        x: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.y,
        color: '#c98a2c',
      },
      { id: 'sr_sunstone_bluff', label: 'Sunstone Bluff Lookout', x: -1350, y: 6200, color: '#3e6e8f' },
      { id: 'sr_riverside_overlook', label: 'Riverside Overlook', x: roadCenter(9850) + 1120, y: 9850, color: '#3e6e8f' },
      { id: 'sr_stone_circle', label: 'Mossy Stone Circle', x: roadCenter(13200) - 1560, y: 13200, color: '#3e6e8f' },
      { id: 'sr_eastwood_watch', label: 'Eastwood Ranger Camp', x: 9450, y: 14400, color: '#d99a26' },
      { id: 'sr_ruined_watchtower', label: 'Ruined Watchtower', x: roadCenter(19800) + 1580, y: 19800, color: '#3e6e8f' },
      { id: 'sr_smugglers_hoard', label: "Riverbend Smuggler's Hoard", x: -1620, y: 22100, color: '#3e6e8f' },
      { id: 'sr_forgotten_cache', label: 'Forgotten Cache', x: roadCenter(26000) - 1460, y: 26000, color: '#3e6e8f' },
      { id: 'sr_amber_cliff_shrine', label: 'Amber Cliff Shrine', x: 8350, y: 26600, color: '#3e6e8f' },
      {
        id: 'sr_sanctuary_unsealed',
        label: 'Memory-Woven Sanctuary',
        x: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y,
        color: '#6c4ea6',
      },
    ];
    for (const poi of southPois) {
      const revealed =
        gameStore.discoveredSites.has(poi.id) ||
        gameStore.seenStoryBeats.has(poi.id) ||
        gameStore.isSouthRoadRevealed(poi.x, poi.y);
      if (!revealed) continue;
      const sx = toSx(poi.x);
      const sy = toSy(poi.y);
      if (sx < -40 || sx > cssW + 40 || sy < -40 || sy > cssH + 40) continue;
      ctx.save();
      ctx.fillStyle = poi.color;
      ctx.strokeStyle = '#22150a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 11px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const tw = ctx.measureText(poi.label).width + 10;
      ctx.fillStyle = 'rgba(32, 22, 14, 0.84)';
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 23, tw, 16, 5);
      ctx.fill();
      ctx.fillStyle = '#f5e9ce';
      ctx.fillText(poi.label, sx, sy - 10);
      ctx.restore();
    }

    // 3. Story Quest Map Highlight -> Dynamic active objective on Southern Road
    const srSeen = gameStore.seenStoryBeats;
    let srQuestTarget: { x: number; y: number; label: string } | null = null;
    if (gameStore.isLlewPartyActive()) {
      if (!srSeen.has('llew_story_barrier_inspected')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.y,
          label: '★ House & Honor: Inspect Southern Pass Barrier',
        };
      } else if (!srSeen.has('llew_story_finch_prototype_accepted')) {
        srQuestTarget = {
          x: roadCenter(29400) + 1450,
          y: 29400,
          label: '★ House & Honor: Ask Finch at Branwen Home',
        };
      } else if (!srSeen.has('llew_story_comp_capacitor')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.sagehollowVault.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.sagehollowVault.y,
          label: '★ The Barrier & Prototype: Sagehollow Cavern-Crypt (Lv. 10–11)',
        };
      } else if (!srSeen.has('llew_story_comp_core')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.briarwoodHollow.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.briarwoodHollow.y,
          label: '★ The Barrier & Prototype: Briarwood Hollow (Lv. 12–14)',
        };
      } else if (!srSeen.has('llew_story_comp_coil')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.mossveilCatacomb.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.mossveilCatacomb.y,
          label: '★ The Barrier & Prototype: Mossveil Sunken Ruin (Lv. 14–16)',
        };
      } else if (!srSeen.has('llew_story_ward_breaker_crafted')) {
        srQuestTarget = {
          x: roadCenter(29400) + 1450,
          y: 29400,
          label: '★ The Barrier & Prototype: Return to Craft Prototype',
        };
      } else if (!srSeen.has('llew_story_barrier_shattered')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.y,
          label: '★ The Barrier & Prototype: Shatter Southern Pass Barrier',
        };
      } else {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.y,
          label: '★ Road to Saltport Harbor',
        };
      }
    } else if (!srSeen.has('sr_missing_scout_accepted') && !srSeen.has('sr_missing_scout_rescued')) {
      if (srSeen.has('southern_road_horses_whistled') || srSeen.has('southern_road_camp_lead_active')) {
        srQuestTarget = {
          x: roadCenter(16150) + 195,
          y: 16150,
          label: '★ Story Objective: Hunter Base Camp',
        };
      }
    } else if (!srSeen.has('sr_missing_scout_rescued')) {
      if (!srSeen.has('sr_scout_clue_1_found')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.clue1.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.clue1.y,
          label: '★ Story Quest: Scout Satchel (Clue 1/3)',
        };
      } else if (!srSeen.has('sr_scout_clue_2_found')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.clue2.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.clue2.y,
          label: '★ Story Quest: Watchtower Lantern (Clue 2/3)',
        };
      } else if (!srSeen.has('sr_scout_clue_3_found')) {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.clue3.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.clue3.y,
          label: '★ Story Quest: Scorched Wardstones (Clue 3/3)',
        };
      } else {
        srQuestTarget = {
          x: SOUTHERN_ROAD_QUEST_COORDS.scoutRescue.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.scoutRescue.y,
          label: '★ Story Quest: Rescue Scout Aldric!',
        };
      }
    } else if (!srSeen.has('sr_sanctuary_clue_found')) {
      srQuestTarget = {
        x: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y,
        label: srSeen.has('sr_sanctuary_unsealed')
          ? '★ Story Quest: Memory-Woven Sanctuary'
          : '★ Story Quest: Unseal Hidden Sanctuary',
      };
    } else if (!srSeen.has('sr_vigil_haunt_visited')) {
      srQuestTarget = {
        x: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.y,
        label: '★ Story Lead: First Vigil Lantern Cairn',
      };
    } else if (srSeen.has('sr_finch_field_test_started') && !srSeen.has('sr_finch_field_test_done')) {
      srQuestTarget = {
        x: SOUTHERN_ROAD_QUEST_COORDS.finchAnomaly.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.finchAnomaly.y,
        label: "★ Finch's Field Test: Dusk-Touched Anomaly",
      };
    } else {
      srQuestTarget = {
        x: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.southernPassGate.y,
        label: srSeen.has('sr_finch_field_test_done')
          ? '★ Story Quest: Cross Southern Pass to the Coast'
          : '★ Head South Toward the Pass (Courier Approaching)',
      };
    }

    if (srQuestTarget) {
      const qx = toSx(srQuestTarget.x);
      const qy = toSy(srQuestTarget.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 112, 0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(qx, qy, 13.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e0a938';
      ctx.strokeStyle = '#2d1a0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(qx, qy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const qLbl = srQuestTarget.label;
      ctx.font = 'bold 12px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const qTw = ctx.measureText(qLbl).width + 14;
      ctx.fillStyle = 'rgba(72, 34, 12, 0.94)';
      ctx.beginPath();
      ctx.roundRect(qx - qTw * 0.5, qy + 15, qTw, 20, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#fff5dc';
      ctx.fillText(qLbl, qx, qy + 19);
      ctx.restore();
    }

    // 4. Mark dismounted / parked horses on the Southern Road map so they can always be located
    if (!gameStore.mounted && gameStore.seenStoryBeats.has('southern_road_horses_whistled')) {
      const southHorsePins: Array<{ x: number; y: number; label: string }> = [];
      for (const member of gameStore.getMountedMembers()) {
        const mount = gameStore.getMount(member);
        if (!mount?.pos) continue;
        if (mount.pos.x < SOUTH_WORLD_MIN_X || mount.pos.x > SOUTH_WORLD_MAX_X || mount.pos.y < 0 || mount.pos.y > srH) continue;
        const tooClose = southHorsePins.some((hp) => Math.hypot(mount.pos!.x - hp.x, mount.pos!.y - hp.y) <= 240);
        if (tooClose) continue;
        southHorsePins.push({
          x: mount.pos.x,
          y: mount.pos.y,
          label: `🐴 ${mount.name} & Horses`,
        });
      }
      for (const hp of southHorsePins) {
        const hx = toSx(hp.x);
        const hy = toSy(hp.y);
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 128, 0.96)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 8.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#d98a2b';
        ctx.strokeStyle = '#24160b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = 'bold 11px MedievalSharp, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#24140a';
        ctx.fillText(hp.label, hx + 1, hy - 10);
        ctx.fillStyle = '#fff2c4';
        ctx.fillText(hp.label, hx, hy - 11);
        ctx.restore();
      }
    }

    // 4b. Discovered Campfire & Tent icons (icon only, no text labels)
    const isSrPointDiscovered = (wx: number, wy: number): boolean => {
      const c = Math.max(0, Math.min(cols - 1, Math.floor(((wx - SOUTH_WORLD_MIN_X) / SOUTH_WORLD_SPAN_X) * cols)));
      const r = Math.max(0, Math.min(rows - 1, Math.floor((wy / srH) * rows)));
      return gameStore.exploredSouthRoadCells.has(r * cols + c);
    };
    const srCampIcons: Array<{ x: number; y: number; kind: 'campfire' | 'tent' }> = [
      { x: roadCenter(6200) + 1240, y: 6200, kind: 'campfire' },
      { x: roadCenter(6200) + 1358, y: 6146, kind: 'tent' },
      { x: roadCenter(16150) + 170, y: 16165, kind: 'campfire' },
      { x: roadCenter(16150) + 280, y: 16090, kind: 'tent' },
      { x: roadCenter(21400) - 1180, y: 21400, kind: 'campfire' },
      { x: roadCenter(27400) + 980, y: 27400, kind: 'campfire' },
      { x: roadCenter(27400) + 1098, y: 27346, kind: 'tent' },
    ];
    for (const item of srCampIcons) {
      if (!isSrPointDiscovered(item.x, item.y)) continue;
      this.drawMapCampIcon(ctx, toSx(item.x), toSy(item.y), item.kind);
    }

    // 5. Exact live Party position marker (using synced gameStore.southRoadPos!)
    ctx.save();
    const px = toSx(gameStore.southRoadPos.x);
    const py = toSy(gameStore.southRoadPos.y);
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 11.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b82424';
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(px, py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 11px MedievalSharp, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const pTw = ctx.measureText('Party').width + 10;
    ctx.fillStyle = 'rgba(34, 18, 12, 0.88)';
    ctx.beginPath();
    ctx.roundRect(px - pTw * 0.5, py + 12, pTw, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#fff5dc';
    ctx.fillText('Party', px, py + 14);

    // Compact corner compass & region banner
    ctx.fillStyle = 'rgba(245, 232, 202, 0.9)';
    ctx.strokeStyle = 'rgba(110, 78, 42, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(10, 8, 375, 46, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 14.5px MedievalSharp, Georgia, serif';
    ctx.fillStyle = '#3b2412';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('The Southern Road — Sage Hills & Coast', 18, 27);
    ctx.font = '11.5px Spectral, Georgia, serif';
    ctx.fillStyle = '#5a3d24';
    ctx.fillText(
      gameStore.isLlewPartyActive()
        ? 'Explore the Southern Road on horseback or on foot.'
        : "Click any discovered landmark to cast Path's teleportation spell.",
      18,
      44
    );
    ctx.restore();

    if (this.worldMapExplored) {
      this.worldMapExplored.textContent = gameStore.isLlewPartyActive()
        ? `Southern Road Explored: ${gameStore.getSouthRoadExploredPercent()}% (${discoveredCount}/${southSpots.length} Landmarks)`
        : `Southern Road Explored: ${gameStore.getSouthRoadExploredPercent()}% (${discoveredCount}/${southSpots.length} Fast Travel)`;
    }
  }

  private renderSouthCoastMap(ctx: CanvasRenderingContext2D, cssW: number, cssH: number, scale: number): void {
    const bgGrad = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, cssH * 0.12, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.72);
    bgGrad.addColorStop(0, '#d8c59e');
    bgGrad.addColorStop(0.75, '#c7b085');
    bgGrad.addColorStop(1, '#b39a6e');
    // Rich watercolor ocean sweeping up both the west and east sides of the Southern Coastlands peninsula
    const oceanBgGrad = ctx.createLinearGradient(0, 0, 0, cssH);
    oceanBgGrad.addColorStop(0, '#4f9bb2');
    oceanBgGrad.addColorStop(0.55, '#3b829d');
    oceanBgGrad.addColorStop(1, '#255c78');
    ctx.fillStyle = oceanBgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle ocean wave-ripple contour lines across the surrounding sea
    ctx.save();
    ctx.strokeStyle = 'rgba(214, 240, 246, 0.16)';
    ctx.lineWidth = 1.4;
    for (let wy = 40; wy < cssH; wy += 34) {
      ctx.beginPath();
      for (let wx = 0; wx <= cssW; wx += 28) {
        const yOff = Math.sin(wx * 0.03 + wy * 0.05) * 4;
        if (wx === 0) ctx.moveTo(wx, wy + yOff);
        else ctx.lineTo(wx, wy + yOff);
      }
      ctx.stroke();
    }
    ctx.restore();

    const srH = COAST_WORLD_HEIGHT;
    const toSx = (wx: number) => cssW * 0.5 + (wx - this.mapCenterX) * scale;
    const toSy = (wy: number) => cssH * 0.5 + (wy - this.mapCenterY) * scale;

    const tracePeninsulaLand = () => {
      const steps = 84;
      ctx.beginPath();
      // West coast running south from top edge down to the southern shoreline
      for (let i = 0; i <= steps; i++) {
        const y = (i / steps) * 14900;
        const b = getSouthernCoastBoundsAtY(y);
        const shoreY = getSouthernCoastShorelineY(b.minX);
        const clampedY = Math.min(y, shoreY);
        if (i === 0) ctx.moveTo(toSx(b.minX), toSy(clampedY));
        else ctx.lineTo(toSx(b.minX), toSy(clampedY));
      }
      // Southern shoreline running west -> east
      const bSouthW = getSouthernCoastBoundsAtY(14780).minX;
      const bSouthE = getSouthernCoastBoundsAtY(14780).maxX;
      for (let i = 0; i <= 40; i++) {
        const wx = bSouthW + (i / 40) * (bSouthE - bSouthW);
        ctx.lineTo(toSx(wx), toSy(getSouthernCoastShorelineY(wx)));
      }
      // East coast running north back up to top edge
      for (let i = steps; i >= 0; i--) {
        const y = (i / steps) * 14900;
        const b = getSouthernCoastBoundsAtY(y);
        const shoreY = getSouthernCoastShorelineY(b.maxX);
        const clampedY = Math.min(y, shoreY);
        ctx.lineTo(toSx(b.maxX), toSy(clampedY));
      }
      ctx.closePath();
    };

    // Soft turquoise shallow-water halo + seafoam contour hugging the west, south, and east peninsula edges
    ctx.save();
    tracePeninsulaLand();
    ctx.strokeStyle = 'rgba(130, 206, 212, 0.55)';
    ctx.lineWidth = Math.max(12, 460 * scale);
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 246, 245, 0.65)';
    ctx.lineWidth = Math.max(4, 150 * scale);
    ctx.stroke();
    ctx.shadowColor = 'rgba(24, 48, 62, 0.36)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#d6e0ba';
    ctx.fill();
    ctx.restore();

    ctx.save();
    tracePeninsulaLand();
    ctx.clip();

    // Coastal headland meadow -> sunlit dune beach sand along the peninsula interior
    const coastGrad = ctx.createLinearGradient(0, toSy(0), 0, toSy(15000));
    coastGrad.addColorStop(0, '#d6e2bd');
    coastGrad.addColorStop(0.76, '#cedcb4');
    coastGrad.addColorStop(0.92, '#e2d09c');
    coastGrad.addColorStop(1, '#e8d8a8');
    ctx.fillStyle = coastGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle sandy verge hugging the west & east peninsula coastlines inside the landmass
    ctx.save();
    tracePeninsulaLand();
    ctx.strokeStyle = 'rgba(226, 208, 156, 0.62)';
    ctx.lineWidth = Math.max(5, 240 * scale);
    ctx.stroke();
    ctx.restore();

    // Helper for cobblestone highways on the coastal map
    const drawMapCobbleRoad = (pts: ReadonlyArray<{ x: number; y: number }>, widthScale = 190) => {
      ctx.strokeStyle = '#6f5d42';
      ctx.lineWidth = Math.max(4.5, (widthScale + 44) * scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(toSx(pt.x), toSy(pt.y));
        else ctx.lineTo(toSx(pt.x), toSy(pt.y));
      });
      ctx.stroke();

      ctx.strokeStyle = '#b4a282';
      ctx.lineWidth = Math.max(2.6, widthScale * scale);
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(toSx(pt.x), toSy(pt.y));
        else ctx.lineTo(toSx(pt.x), toSy(pt.y));
      });
      ctx.stroke();
    };

    // Main coastal cobblestone road + cobblestone branch roads to Gray's Seaward Stronghold & Saltport Harbor
    drawMapCobbleRoad(SOUTHERN_COAST_ROAD_PTS, 195);
    drawMapCobbleRoad(SOUTHERN_COAST_STRONGHOLD_ROAD_PTS, 165);
    drawMapCobbleRoad(SOUTHERN_COAST_HARBOR_ROAD_PTS, 165);

    // Fog of war shroud (48 x 64 grid matching state.ts)
    const cols = 48;
    const rows = 64;
    const cellW = COAST_WORLD_SPAN_X / cols;
    const cellH = COAST_WORLD_HEIGHT / rows;
    ctx.fillStyle = 'rgba(210, 193, 158, 0.88)';
    for (let r = 0; r < rows; r++) {
      const sy0 = toSy(r * cellH);
      const sy1 = toSy((r + 1) * cellH);
      if (sy1 < -20 || sy0 > cssH + 20) continue;
      for (let c = 0; c < cols; c++) {
        if (gameStore.exploredSouthCoastCells.has(r * cols + c)) continue;
        const sx0 = toSx(COAST_WORLD_MIN_X + c * cellW);
        const sx1 = toSx(COAST_WORLD_MIN_X + (c + 1) * cellW);
        if (sx1 < -20 || sx0 > cssW + 20) continue;
        ctx.fillRect(sx0 - 1, sy0 - 1, sx1 - sx0 + 2, sy1 - sy0 + 2);
      }
    }
    ctx.restore();

    // Crisp coastal peninsula landmass ink outline
    ctx.save();
    tracePeninsulaLand();
    ctx.strokeStyle = 'rgba(92, 68, 42, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 1. Clickable Fast-Travel Milemarkers (Path's Teleport Spell — B Story only; disabled for L Story)
    const canFastTravel = !gameStore.isLlewPartyActive();
    this.worldMapClickablePins = [];
    let discoveredCount = 0;
    for (const spot of SOUTHERN_COAST_FAST_TRAVEL_SPOTS) {
      const isDiscovered =
        gameStore.visitedLocations.has(spot.id) || gameStore.isSouthCoastRevealed(spot.x, spot.y);
      if (!isDiscovered) continue;
      discoveredCount += 1;
      const sx = toSx(spot.x);
      const sy = toSy(spot.y);
      if (sx < -40 || sx > cssW + 40 || sy < -40 || sy > cssH + 40) continue;
      if (canFastTravel) {
        this.worldMapClickablePins.push({
          sx,
          sy,
          radius: 26,
          x: spot.x,
          y: spot.y,
          name: spot.label,
          fastTravelId: spot.id,
        });
      }
      const isHovered = canFastTravel && this.hoveredMapPinName === spot.label;
      ctx.save();
      if (canFastTravel) {
        ctx.strokeStyle = isHovered ? 'rgba(255, 232, 130, 0.95)' : 'rgba(255, 224, 130, 0.45)';
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.beginPath();
        ctx.arc(sx, sy, isHovered ? 13.5 : 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = !canFastTravel ? '#8a7e6a' : isHovered ? '#ffe082' : '#e0ab43';
      ctx.strokeStyle = '#2d1a0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, isHovered ? 8.5 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 12px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const lbl = canFastTravel ? `✦ ${spot.label} (Teleport • 8 WP)` : `• ${spot.label}`;
      const tw = ctx.measureText(lbl).width + 12;
      ctx.fillStyle = isHovered ? 'rgba(92, 42, 16, 0.94)' : 'rgba(38, 24, 14, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 28, tw, 19, 6);
      ctx.fill();
      ctx.fillStyle = canFastTravel ? '#fff5dc' : '#d2c7b2';
      ctx.fillText(lbl, sx, sy - 13);
      ctx.restore();
    }

    // 2. Tidal Waystones & Gray's Seaward Stronghold landmarks
    const seen = gameStore.seenStoryBeats;
    const isLlewCoastMap = gameStore.isLlewPartyActive();
    const coastLandmarks = [
      {
        label: isLlewCoastMap
          ? 'Warded Standing Stone (Westcliff)'
          : seen.has('coast_ward_west')
            ? '✓ Westcliff Waystone'
            : 'Westcliff Tidal Waystone',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.y,
        color: !isLlewCoastMap && seen.has('coast_ward_west') ? '#56b4cc' : '#8a52d6',
        done: !isLlewCoastMap && seen.has('coast_ward_west'),
      },
      {
        label: isLlewCoastMap
          ? 'Warded Standing Stone (Eastcove)'
          : seen.has('coast_ward_east')
            ? '✓ Eastcove Waystone'
            : 'Eastcove Tidal Waystone',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.y,
        color: !isLlewCoastMap && seen.has('coast_ward_east') ? '#56b4cc' : '#8a52d6',
        done: !isLlewCoastMap && seen.has('coast_ward_east'),
      },
      {
        label: isLlewCoastMap
          ? 'Warded Standing Stone (Galebreak)'
          : seen.has('coast_ward_south')
            ? '✓ Galebreak Waystone'
            : 'Galebreak Headland Waystone',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.y,
        color: !isLlewCoastMap && seen.has('coast_ward_south') ? '#56b4cc' : '#8a52d6',
        done: !isLlewCoastMap && seen.has('coast_ward_south'),
      },
      {
        label: 'First Vigil Lighthouse',
        x: 6280,
        y: 9850,
        color: '#e5b962',
        done: seen.has('coast_old_vigil_lighthouse_visited'),
      },
      {
        label: 'Saltport Harbor',
        x: SOUTHERN_COAST_QUEST_COORDS.harborTown.x,
        y: SOUTHERN_COAST_QUEST_COORDS.harborTown.y,
        color: '#c9883a',
        done: false,
      },
      {
        label: isLlewCoastMap ? 'Warded Cliffside Fortress' : "Gray's Seaward Stronghold",
        x: SOUTHERN_COAST_QUEST_COORDS.grayStronghold.x,
        y: SOUTHERN_COAST_QUEST_COORDS.grayStronghold.y,
        color: '#4b3d68',
        done: !isLlewCoastMap && seen.has('coast_stronghold_unsealed'),
      },
      {
        label: seen.has('starwell_artifact_recovered')
          ? '✓ The Sunken Starwell (Lv. 18–20)'
          : '✦ The Sunken Starwell (Lv. 18–20)',
        x: SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell.x,
        y: SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell.y,
        color: '#8fa8ff',
        done: seen.has('starwell_artifact_recovered'),
      },
    ];
    for (const lm of coastLandmarks) {
      const sx = toSx(lm.x);
      const sy = toSy(lm.y);
      if (sx < -40 || sx > cssW + 40 || sy < -40 || sy > cssH + 40) continue;
      ctx.save();
      ctx.fillStyle = lm.color;
      ctx.strokeStyle = '#fff3d4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 11.5px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const tw = ctx.measureText(lm.label).width + 12;
      ctx.fillStyle = 'rgba(26, 18, 34, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy + 10, tw, 18, 5);
      ctx.fill();
      ctx.fillStyle = lm.done ? '#bfeef8' : '#ffeec4';
      ctx.fillText(lm.label, sx, sy + 13);
      ctx.restore();
    }

    // 3. Active Story Quest golden marker
    const llewMapRecovered =
      seen.has('llew_story_dispatch_recovered') ||
      seen.has('llew_story_saltport_brawl_won') ||
      seen.has('llew_story_saltport_brawl_active_lock');
    const questTarget = gameStore.isLlewPartyActive()
      ? seen.has('llew_owen_stronghold_confirmed')
        ? { ...SOUTHERN_COAST_QUEST_COORDS.grayStronghold, label: "★ Gray's Seaward Stronghold" }
        : seen.has('llew_pemberton_taken') || seen.has('starwell_artifact_recovered')
          ? { ...SOUTHERN_COAST_QUEST_COORDS.harborMasterOwen, label: '★ Speak with Harbor Master Owen' }
          : llewMapRecovered
            ? { ...SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell, label: '★ The Sunken Starwell (Lv. 18–20)' }
            : seen.has('llew_story_courier_callum_met')
              ? { ...SOUTHERN_COAST_QUEST_COORDS.saltedAnchorTavern, label: '★ The Salted Anchor Tavern' }
              : {
                  ...SOUTHERN_COAST_QUEST_COORDS.courierDavin,
                  label: seen.has('llew_story_barrier_shattered')
                    ? '★ Speak with Courier Davin'
                    : '★ House & Honor: Courier Davin',
                }
      : !seen.has('coast_ward_west')
        ? { ...SOUTHERN_COAST_QUEST_COORDS.waystoneWest, label: '★ Unbind Westcliff Waystone' }
        : !seen.has('coast_ward_east')
          ? { ...SOUTHERN_COAST_QUEST_COORDS.waystoneEast, label: '★ Unbind Eastcove Waystone' }
          : !seen.has('coast_ward_south')
            ? { ...SOUTHERN_COAST_QUEST_COORDS.waystoneSouth, label: '★ Unbind Galebreak Waystone' }
            : !seen.has('coast_stronghold_unsealed')
              ? { ...SOUTHERN_COAST_QUEST_COORDS.grayStronghold, label: "★ Approach Gray's Stronghold" }
              : null;
    if (questTarget) {
      const qx = toSx(questTarget.x);
      const qy = toSy(questTarget.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 112, 0.96)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(qx, qy, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 224, 112, 0.24)';
      ctx.beginPath();
      ctx.arc(qx, qy, 14, 0, Math.PI * 2);
      ctx.fill();
      if (questTarget.label) {
        ctx.font = 'bold 12px MedievalSharp, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const tw = ctx.measureText(questTarget.label).width + 16;
        ctx.fillStyle = 'rgba(116, 62, 14, 0.94)';
        ctx.strokeStyle = 'rgba(255, 228, 136, 0.95)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(qx - tw * 0.5, qy - 38, tw, 21, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff7d6';
        ctx.fillText(questTarget.label, qx, qy - 21);
      }
      ctx.restore();
    }

    // 3b. Discovered Campfire & Tent icons (icon only, no text labels)
    const coastCampX = 4620;
    const coastCampY = 12360;
    const coastC = Math.max(0, Math.min(cols - 1, Math.floor(((coastCampX - COAST_WORLD_MIN_X) / COAST_WORLD_SPAN_X) * cols)));
    const coastR = Math.max(0, Math.min(rows - 1, Math.floor((coastCampY / COAST_WORLD_HEIGHT) * rows)));
    if (gameStore.exploredSouthCoastCells.has(coastR * cols + coastC)) {
      this.drawMapCampIcon(ctx, toSx(coastCampX), toSy(coastCampY), 'campfire');
    }

    // 4. Live Party Marker
    const px = toSx(gameStore.southCoastPos.x);
    const py = toSy(gameStore.southCoastPos.y);
    ctx.save();
    ctx.fillStyle = '#c42727';
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(px, py, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Corner banner
    ctx.save();
    ctx.fillStyle = 'rgba(245, 232, 202, 0.9)';
    ctx.strokeStyle = 'rgba(110, 78, 42, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(10, 8, 375, 46, 8);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 14.5px MedievalSharp, Georgia, serif';
    ctx.fillStyle = '#3b2412';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Southern Coastlands — Saltwind Cliffs & Coves', 18, 27);
    ctx.font = '11.5px Spectral, Georgia, serif';
    ctx.fillStyle = '#5a3d24';
    ctx.fillText(
      gameStore.isLlewPartyActive()
        ? 'Explore the Southern Coastlands on horseback or on foot.'
        : 'Click any discovered coastal milemarker to Fast Travel (8 WP).',
      18,
      44
    );
    ctx.restore();

    if (this.worldMapExplored) {
      this.worldMapExplored.textContent = gameStore.isLlewPartyActive()
        ? `Southern Coastlands Explored: ${gameStore.getSouthCoastExploredPercent()}% (${discoveredCount}/${SOUTHERN_COAST_FAST_TRAVEL_SPOTS.length} Milemarkers)`
        : `Southern Coastlands Explored: ${gameStore.getSouthCoastExploredPercent()}% (${discoveredCount}/${SOUTHERN_COAST_FAST_TRAVEL_SPOTS.length} Fast Travel)`;
    }
  }

  private renderPaintedRealmMap(
    ctx: CanvasRenderingContext2D,
    cssW: number,
    cssH: number,
    realmMap: PaintedRealmMapData
  ): void {
    this.worldMapClickablePins = [];

    // 1. Warm storybook parchment backdrop
    const bgGrad = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.48,
      Math.min(cssW, cssH) * 0.08,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72
    );
    bgGrad.addColorStop(0, '#f4e8cb');
    bgGrad.addColorStop(0.72, '#e4d0a6');
    bgGrad.addColorStop(1, '#cfb382');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle hand-drawn cartographer border
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 60, 28, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, cssW - 20, cssH - 20);
    ctx.strokeStyle = 'rgba(92, 60, 28, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(15, 15, cssW - 30, cssH - 30);

    // Faint drafting grid lines
    ctx.strokeStyle = 'rgba(110, 78, 42, 0.09)';
    ctx.lineWidth = 1;
    const gridStep = 28;
    for (let gx = 24; gx < cssW - 20; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 16);
      ctx.lineTo(gx, cssH - 16);
      ctx.stroke();
    }
    for (let gy = 24; gy < cssH - 20; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(16, gy);
      ctx.lineTo(cssW - 16, gy);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Compute clean responsive grid layout
    const padX = Math.max(46, cssW * 0.09);
    const padTop = Math.max(36, cssH * 0.09);
    const padBottom = Math.max(54, cssH * 0.14);
    const availW = Math.max(220, cssW - padX * 2);
    const availH = Math.max(180, cssH - padTop - padBottom);

    const cellW = availW / realmMap.cols;
    const cellH = availH / realmMap.rows;
    const boxW = Math.min(138, Math.max(82, cellW * 0.64));
    const boxH = Math.min(72, Math.max(52, cellH * 0.62));

    const totalGridW = (realmMap.cols - 1) * cellW + boxW;
    const totalGridH = (realmMap.rows - 1) * cellH + boxH;
    const originX = (cssW - totalGridW) * 0.5 + boxW * 0.5;
    const originY = padTop + (availH - totalGridH) * 0.5 + boxH * 0.5;

    const roomCenter = (col: number, row: number) => ({
      x: originX + col * cellW,
      y: originY + row * cellH,
    });

    const roomById = new Map(realmMap.rooms.map((r) => [r.id, r]));

    const strokeRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    };

    // 3. Draw doorway & corridor connections behind room blocks
    for (const conn of realmMap.connections) {
      const a = roomById.get(conn.from);
      const b = roomById.get(conn.to);
      if (!a || !b) continue;
      const ca = roomCenter(a.col, a.row);
      const cb = roomCenter(b.col, b.row);
      const known = a.visited || b.visited;

      const dc = b.col - a.col;
      const dr = b.row - a.row;
      const isOrtho = (Math.abs(dc) === 1 && dr === 0) || (Math.abs(dr) === 1 && dc === 0);

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawPath = () => {
        ctx.beginPath();
        if (isOrtho) {
          ctx.moveTo(ca.x, ca.y);
          ctx.lineTo(cb.x, cb.y);
        } else {
          // Clean 90° routed elbow corridor between non-orthogonal linked rooms
          const upper = a.row < b.row ? a : b;
          const lower = a.row < b.row ? b : a;
          const cu = roomCenter(upper.col, upper.row);
          const cl = roomCenter(lower.col, lower.row);
          const dirX = lower.col > upper.col ? 1 : -1;
          const elbowX = cu.x + dirX * (cellW * 0.52);
          const elbowY = cu.y + cellH * 0.5;
          ctx.moveTo(cu.x + dirX * (boxW * 0.45), cu.y);
          ctx.lineTo(elbowX, cu.y);
          ctx.lineTo(elbowX, elbowY);
          ctx.lineTo(cl.x - dirX * (boxW * 0.12), elbowY);
          ctx.lineTo(cl.x - dirX * (boxW * 0.12), cl.y - boxH * 0.45);
        }
      };

      // Outer ink outline of corridor
      drawPath();
      ctx.strokeStyle = known ? '#4f3319' : 'rgba(110, 84, 54, 0.42)';
      ctx.lineWidth = 11;
      if (!known) ctx.setLineDash([5, 4]);
      ctx.stroke();

      // Inner warm stone fill of corridor
      drawPath();
      ctx.setLineDash([]);
      ctx.strokeStyle = known ? '#ead7b0' : 'rgba(205, 186, 152, 0.65)';
      ctx.lineWidth = 6.5;
      ctx.stroke();

      // Subtle directional chevron if one-way shortcut
      if (!conn.bidirectional && !isOrtho) {
        const dirX = b.col > a.col ? 1 : -1;
        const midX = ca.x + dirX * (cellW * 0.52);
        const midY = ca.y + cellH * 0.25;
        ctx.fillStyle = known ? '#7a3b18' : 'rgba(110, 84, 54, 0.55)';
        ctx.beginPath();
        ctx.moveTo(midX, midY + 5);
        ctx.lineTo(midX - 5, midY - 3);
        ctx.lineTo(midX + 5, midY - 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Draw South "Exit to Road" doorway stub on entry room
    const entryRoom = realmMap.rooms.find((r) => r.hasSouthRoadExit);
    if (entryRoom) {
      const ce = roomCenter(entryRoom.col, entryRoom.row);
      const stubY0 = ce.y + boxH * 0.5;
      const stubY1 = stubY0 + 18;
      ctx.save();
      ctx.strokeStyle = '#4f3319';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(ce.x, stubY0 - 2);
      ctx.lineTo(ce.x, stubY1);
      ctx.stroke();
      ctx.strokeStyle = '#d7c299';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ce.x, stubY0 - 2);
      ctx.lineTo(ce.x, stubY1);
      ctx.stroke();

      ctx.font = '700 10.5px Georgia, serif';
      ctx.fillStyle = '#4e3319';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('▼ Exit to Road', ce.x, stubY1 + 3);
      ctx.restore();
    }

    // 5. Draw room blocks
    let visitedCount = 0;
    for (const room of realmMap.rooms) {
      if (room.visited) visitedCount += 1;
      const c = roomCenter(room.col, room.row);
      const rx = c.x - boxW * 0.5;
      const ry = c.y - boxH * 0.5;
      const isCurrent = room.id === realmMap.currentRoomId;

      ctx.save();

      // Current-room warm crimson-gold glow halo
      if (isCurrent) {
        ctx.shadowColor = 'rgba(190, 42, 36, 0.55)';
        ctx.shadowBlur = 14;
      } else {
        ctx.shadowColor = 'rgba(42, 24, 8, 0.22)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
      }

      strokeRoundedRect(rx, ry, boxW, boxH, 9);
      if (isCurrent) {
        const g = ctx.createLinearGradient(rx, ry, rx, ry + boxH);
        g.addColorStop(0, '#fff7df');
        g.addColorStop(1, '#f3dba4');
        ctx.fillStyle = g;
      } else if (room.isBoss && room.visited) {
        const g = ctx.createLinearGradient(rx, ry, rx, ry + boxH);
        g.addColorStop(0, '#f7e1dc');
        g.addColorStop(1, '#e6c1b8');
        ctx.fillStyle = g;
      } else if (room.visited) {
        const g = ctx.createLinearGradient(rx, ry, rx, ry + boxH);
        g.addColorStop(0, '#f8edd0');
        g.addColorStop(1, '#e8d3a5');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = '#cbb896';
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Room border
      strokeRoundedRect(rx, ry, boxW, boxH, 9);
      if (isCurrent) {
        ctx.strokeStyle = '#a81e24';
        ctx.lineWidth = 3;
        ctx.stroke();
        strokeRoundedRect(rx + 3, ry + 3, boxW - 6, boxH - 6, 6);
        ctx.strokeStyle = '#e5a933';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (room.isBoss && room.visited) {
        ctx.strokeStyle = '#7d162c';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      } else if (room.visited) {
        ctx.strokeStyle = '#57381b';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(104, 78, 48, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Room text
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (room.visited) {
        const [line1, line2] = room.shortLines;
        ctx.fillStyle = isCurrent ? '#3b150c' : room.isBoss ? '#4c0f1d' : '#3a220e';
        ctx.font = `700 ${boxW < 105 ? 10.5 : 11.5}px Georgia, serif`;
        const textCenterY = room.isBoss ? c.y + 4 : c.y;
        if (line2) {
          ctx.fillText(line1, c.x, textCenterY - 7, boxW - 14);
          ctx.fillText(line2, c.x, textCenterY + 8, boxW - 14);
        } else {
          ctx.fillText(line1, c.x, textCenterY, boxW - 14);
        }
      } else {
        ctx.fillStyle = 'rgba(78, 56, 32, 0.78)';
        ctx.font = '700 18px Georgia, serif';
        ctx.fillText('?', c.x, c.y - 4);
        ctx.font = 'italic 9.5px Georgia, serif';
        ctx.fillText(room.isSecret ? 'Hidden' : 'Unvisited', c.x, c.y + 13);
      }

      // Boss badge pill (top center of visited boss room only so unvisited boss rooms stay hidden)
      if (room.isBoss && room.visited) {
        const pillW = room.bossDefeated ? 68 : 56;
        const pillH = 16;
        const px = c.x - pillW * 0.5;
        const py = ry - 9;
        strokeRoundedRect(px, py, pillW, pillH, 8);
        ctx.fillStyle = room.bossDefeated ? '#5b4b31' : '#8a1932';
        ctx.fill();
        ctx.strokeStyle = '#f2c85b';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#fff5d6';
        ctx.font = '700 9.5px Georgia, serif';
        ctx.fillText(room.bossDefeated ? '♛ CLEARED' : '♛ BOSS', c.x, py + pillH * 0.5 + 0.5);
      }

      // Spring icon badge (top-left of visited spring room)
      if (room.isSpring && room.visited) {
        ctx.beginPath();
        ctx.arc(rx + 12, ry + 12, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#269c99';
        ctx.fill();
        ctx.strokeStyle = '#e8fffd';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Secret sparkle badge (top-left of visited secret room)
      if (room.isSecret && room.visited) {
        ctx.fillStyle = '#c28114';
        ctx.font = '700 11px Georgia, serif';
        ctx.fillText('✦', rx + 12, ry + 13);
      }

      // Current-room party indicator badge (top-right corner)
      if (isCurrent) {
        const badgeX = rx + boxW - 6;
        const badgeY = ry + 6;
        ctx.beginPath();
        ctx.arc(badgeX, badgeY, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = '#b82224';
        ctx.fill();
        ctx.strokeStyle = '#ffe58f';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff9e6';
        ctx.font = '700 10px Georgia, serif';
        ctx.fillText('★', badgeX, badgeY + 0.5);

        const tagW = 42;
        const tagH = 14;
        const tx = c.x - tagW * 0.5;
        const ty = ry + boxH - 6;
        strokeRoundedRect(tx, ty, tagW, tagH, 7);
        ctx.fillStyle = '#a81e24';
        ctx.fill();
        ctx.strokeStyle = '#f6d16b';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#fff7e0';
        ctx.font = '700 8.5px Georgia, serif';
        ctx.fillText('HERE', c.x, ty + tagH * 0.5 + 0.5);
      }

      ctx.restore();
    }

    // 6. Decorative storybook compass rose in bottom-right corner
    const compX = cssW - 44;
    const compY = cssH - 42;
    ctx.save();
    ctx.strokeStyle = 'rgba(92, 60, 28, 0.55)';
    ctx.fillStyle = 'rgba(92, 60, 28, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(compX, compY, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(compX, compY - 12);
    ctx.lineTo(compX + 3.5, compY);
    ctx.lineTo(compX, compY + 12);
    ctx.lineTo(compX - 3.5, compY);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 9px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('N', compX, compY - 16);
    ctx.restore();

    if (this.worldMapExplored) {
      this.worldMapExplored.textContent = `Rooms Discovered: ${visitedCount} / ${realmMap.rooms.length}`;
    }
  }

  private renderWorldMap(): void {
    if (!this.worldMapCanvas || !this.worldMapViewport) return;
    const { cssW, cssH, scale } = this.getWorldMapMetrics();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this.worldMapCanvas.width !== Math.floor(cssW * dpr) || this.worldMapCanvas.height !== Math.floor(cssH * dpr)) {
      this.worldMapCanvas.width = Math.floor(cssW * dpr);
      this.worldMapCanvas.height = Math.floor(cssH * dpr);
    }
    const ctx = this.worldMapCanvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    const dMap = gameStore.activeDungeonMap;
    if (dMap) {
      this.renderDungeonMap(ctx, cssW, cssH, scale, dMap);
      ctx.restore();
      return;
    }

    const paintedMap = this.getActivePaintedRealmMap();
    if (paintedMap) {
      this.renderPaintedRealmMap(ctx, cssW, cssH, paintedMap);
      ctx.restore();
      return;
    }

    if (gameStore.activeSceneName === 'SouthernCoastScene') {
      this.renderSouthCoastMap(ctx, cssW, cssH, scale);
      ctx.restore();
      return;
    }

    if (gameStore.activeSceneName === 'SouthernRoadScene') {
      this.renderSouthRoadMap(ctx, cssW, cssH, scale);
      ctx.restore();
      return;
    }

    // Outer unmapped parchment sea/mountain backdrop
    const bgGrad = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, cssH * 0.12, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.72);
    bgGrad.addColorStop(0, '#d8c59e');
    bgGrad.addColorStop(0.75, '#c7b085');
    bgGrad.addColorStop(1, '#b39a6e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    const toSx = (wx: number) => cssW * 0.5 + (wx - this.mapCenterX) * scale;
    const toSy = (wy: number) => cssH * 0.5 + (wy - this.mapCenterY) * scale;

    // Helper to trace the organic contoured realm silhouette
    const traceRealmPath = () => {
      const steps = 96;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const wx = (i / steps) * WORLD_WIDTH;
        const { minY } = getWorldBoundsAtX(wx);
        const sx = toSx(wx);
        const sy = toSy(minY);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      for (let i = steps; i >= 0; i--) {
        const wx = (i / steps) * WORLD_WIDTH;
        const { maxY } = getWorldBoundsAtX(wx);
        ctx.lineTo(toSx(wx), toSy(maxY));
      }
      ctx.closePath();
    };

    // Soft outer highland/shoreline halo
    ctx.save();
    traceRealmPath();
    ctx.shadowColor = 'rgba(72, 48, 22, 0.34)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#ebe0be';
    ctx.fill();
    ctx.restore();

    // Clip interior grid, roads, landmarks, and fog of war to the organic realm shape
    ctx.save();
    traceRealmPath();
    ctx.clip();

    const wx0 = toSx(0);
    const wy0 = toSy(WORLD_MIN_Y);
    const ww = WORLD_WIDTH * scale;
    const wh = WORLD_SPAN_Y * scale;

    ctx.strokeStyle = 'rgba(116, 86, 48, 0.15)';
    ctx.lineWidth = 1;
    for (let gx = 2000; gx < WORLD_WIDTH; gx += 2000) {
      const sx = toSx(gx);
      if (sx < -20 || sx > cssW + 20) continue;
      ctx.beginPath();
      ctx.moveTo(sx, wy0);
      ctx.lineTo(sx, wy0 + wh);
      ctx.stroke();
    }
    for (let gy = Math.ceil(WORLD_MIN_Y / 1000) * 1000; gy < WORLD_HEIGHT; gy += 1000) {
      const sy = toSy(gy);
      if (sy < -20 || sy > cssH + 20) continue;
      ctx.beginPath();
      ctx.moveTo(wx0, sy);
      ctx.lineTo(wx0 + ww, sy);
      ctx.stroke();
    }

    // Draw overworld rivers in soft storybook watercolor blue tones (underneath roads & fog of war)
    const mapRivers = gameStore.worldMapRivers.length > 0 ? gameStore.worldMapRivers : OVERWORLD_RIVERS;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const traceRiverPolyline = (pts: Array<{ x: number; y: number }>) => {
      ctx.beginPath();
      ctx.moveTo(toSx(pts[0].x), toSy(pts[0].y));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(toSx(pts[i].x), toSy(pts[i].y));
      }
    };
    for (const river of mapRivers) {
      if (river.points.length < 2) continue;
      // Soft sage-bank wash blending into parchment
      traceRiverPolyline(river.points);
      ctx.strokeStyle = 'rgba(138, 156, 132, 0.34)';
      ctx.lineWidth = Math.max(4.6, river.width * 1.65 * scale);
      ctx.stroke();

      // Translucent watercolor cerulean bleed
      traceRiverPolyline(river.points);
      ctx.strokeStyle = 'rgba(116, 168, 188, 0.48)';
      ctx.lineWidth = Math.max(3.2, river.width * 1.18 * scale);
      ctx.stroke();

      // Core muted watercolor slate-blue river channel
      traceRiverPolyline(river.points);
      ctx.strokeStyle = 'rgba(86, 142, 174, 0.78)';
      ctx.lineWidth = Math.max(2.0, river.width * 0.84 * scale);
      ctx.stroke();

      // Delicate pale seafoam current highlight
      traceRiverPolyline(river.points);
      ctx.strokeStyle = 'rgba(182, 220, 232, 0.52)';
      ctx.lineWidth = Math.max(0.9, river.width * 0.3 * scale);
      ctx.stroke();
    }

    // Draw all overworld ponds (spring pool, fishing ponds, and wilds ponds) in matching watercolor blue
    const mapPonds =
      gameStore.worldMapPonds.length > 0
        ? gameStore.worldMapPonds
        : [OVERWORLD_SPRING_POND, ...OVERWORLD_FISHING_PONDS];
    for (const pond of mapPonds) {
      const px = toSx(pond.x);
      const py = toSy(pond.y);
      const rx = Math.max(3.0, pond.rx * scale);
      const ry = Math.max(2.0, pond.ry * scale);
      if (px + rx * 2 < -24 || px - rx * 2 > cssW + 24 || py + ry * 2 < -24 || py - ry * 2 > cssH + 24) {
        continue;
      }
      const rot = ((pond.angle ?? 0) * Math.PI) / 180;
      const lobes = pond.lobes ?? [];

      ctx.save();
      ctx.translate(px, py);
      if (rot !== 0) ctx.rotate(rot);

      // Soft feathered bank halo
      ctx.fillStyle = 'rgba(138, 158, 132, 0.30)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.22, ry * 1.24, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const l of lobes) {
        ctx.beginPath();
        ctx.ellipse(
          l.dx * scale,
          l.dy * scale,
          Math.max(2.0, l.rx * scale) * 1.18,
          Math.max(1.4, l.ry * scale) * 1.18,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Main organic watercolor pond body (main ellipse + lobes)
      ctx.fillStyle = 'rgba(104, 158, 184, 0.76)';
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const l of lobes) {
        ctx.beginPath();
        ctx.ellipse(
          l.dx * scale,
          l.dy * scale,
          Math.max(1.8, l.rx * scale),
          Math.max(1.2, l.ry * scale),
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Deeper inner watercolor pool depth wash
      ctx.fillStyle = 'rgba(72, 124, 156, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, ry * 0.06, rx * 0.68, ry * 0.66, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft sunlit surface shimmer
      ctx.fillStyle = 'rgba(192, 226, 236, 0.46)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.16, -ry * 0.16, rx * 0.4, ry * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate cartographer ink rim
      ctx.strokeStyle = 'rgba(66, 98, 118, 0.42)';
      ctx.lineWidth = Math.max(0.75, Math.min(1.3, 18 * scale));
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();

    // Draw branching dirt wagon trails
    ctx.strokeStyle = 'rgba(138, 98, 54, 0.72)';
    ctx.lineWidth = Math.max(1.5, 42 * scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([Math.max(4, 6 * this.mapZoom), Math.max(3, 4 * this.mapZoom)]);
    for (const branch of BRANCH_ROADS) {
      if (branch.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(toSx(branch[0].x), toSy(branch[0].y));
      for (let i = 1; i < branch.length; i++) {
        ctx.lineTo(toSx(branch[i].x), toSy(branch[i].y));
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw main cobblestone highway + southbound cobbled road from Sanctum crossroads
    const cobbleRoads = [ROAD_WAYPOINTS, SOUTH_CROSSROADS_COBBLE_ROAD];
    for (const road of cobbleRoads) {
      if (road.length < 2) continue;
      ctx.strokeStyle = 'rgba(74, 54, 34, 0.45)';
      ctx.lineWidth = Math.max(3.2, 86 * scale);
      ctx.beginPath();
      ctx.moveTo(toSx(road[0].x), toSy(road[0].y));
      for (let i = 1; i < road.length; i++) {
        ctx.lineTo(toSx(road[i].x), toSy(road[i].y));
      }
      ctx.stroke();

      ctx.strokeStyle = '#c8b693';
      ctx.lineWidth = Math.max(1.8, 52 * scale);
      ctx.beginPath();
      ctx.moveTo(toSx(road[0].x), toSy(road[0].y));
      for (let i = 1; i < road.length; i++) {
        ctx.lineTo(toSx(road[i].x), toSy(road[i].y));
      }
      ctx.stroke();
    }

    // Briarhollow Village square & Moorland Graveyard & Standing Stones ring
    ctx.fillStyle = 'rgba(186, 146, 86, 0.38)';
    ctx.beginPath();
    ctx.arc(toSx(BRIARHOLLOW_CENTER.x), toSy(BRIARHOLLOW_CENTER.y), Math.max(6, 260 * scale), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(104, 114, 128, 0.34)';
    ctx.fillRect(
      toSx(GRAVEYARD_BOUNDS.x),
      toSy(GRAVEYARD_BOUNDS.y),
      GRAVEYARD_BOUNDS.w * scale,
      GRAVEYARD_BOUNDS.h * scale
    );

    ctx.strokeStyle = 'rgba(91, 83, 166, 0.72)';
    ctx.lineWidth = Math.max(1.5, 22 * scale);
    ctx.beginPath();
    ctx.arc(toSx(STANDING_STONES_CENTER.x), toSy(STANDING_STONES_CENTER.y), Math.max(5, 210 * scale), 0, Math.PI * 2);
    ctx.stroke();

    // Fog of War over unexplored cells (soft feathered misty parchment clouds)
    const cellW = WORLD_WIDTH / MAP_FOG_COLS;
    const cellH = WORLD_SPAN_Y / MAP_FOG_ROWS;
    const drawCellW = cellW * scale;
    const drawCellH = cellH * scale;
    const pad = Math.max(3, Math.min(drawCellW, drawCellH) * 0.22);

    ctx.fillStyle = 'rgba(204, 189, 160, 0.94)';
    for (let r = 0; r < MAP_FOG_ROWS; r++) {
      const sy = toSy(WORLD_MIN_Y + r * cellH);
      if (sy + drawCellH < -pad || sy > cssH + pad) continue;
      for (let c = 0; c < MAP_FOG_COLS; c++) {
        if (gameStore.exploredMapCells.has(r * MAP_FOG_COLS + c)) continue;
        const sx = toSx(c * cellW);
        if (sx + drawCellW < -pad || sx > cssW + pad) continue;
        ctx.fillRect(sx - pad * 0.5, sy - pad * 0.5, drawCellW + pad, drawCellH + pad);
      }
    }

    // Subtle swirling mist texture on unexplored tiles
    ctx.fillStyle = 'rgba(166, 146, 116, 0.24)';
    for (let r = 0; r < MAP_FOG_ROWS; r++) {
      for (let c = 0; c < MAP_FOG_COLS; c++) {
        if (gameStore.exploredMapCells.has(r * MAP_FOG_COLS + c)) continue;
        if ((r + c) % 2 !== 0) continue;
        const cx = toSx((c + 0.5) * cellW);
        const cy = toSy(WORLD_MIN_Y + (r + 0.5) * cellH);
        if (cx < -drawCellW || cx > cssW + drawCellW || cy < -drawCellH || cy > cssH + drawCellH) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, Math.min(drawCellW, drawCellH) * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore(); // end realm clip

    // Outer organic cartographer ink border
    traceRealmPath();
    ctx.strokeStyle = '#6c4d2b';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Collect revealed location markers
    type MapPin = {
      x: number;
      y: number;
      label: string;
      color: string;
      radius: number;
      priority: number;
      fastTravelId?: string;
    };
    const pins: MapPin[] = [];

    const hideNicksCartOnMap = gameStore.isNickActiveInParty() || gameStore.isLlewPartyActive() || gameStore.isMergedStoryActive();
    for (const loc of FAST_TRAVEL_LOCATIONS) {
      if (hideNicksCartOnMap && loc.id === 'nicks_wagon') continue;
      const matchingDun = loc.id === 'reaver_sanctum' ? DUNGEONS.find((d) => d.id === 'reaver_sanctum') : undefined;
      pins.push({
        x: matchingDun ? matchingDun.x : loc.x,
        y: matchingDun ? matchingDun.y : loc.y,
        label: loc.name,
        color:
          loc.id === 'haunted_manor'
            ? '#4d5ea8'
            : loc.id === 'reaver_sanctum'
              ? '#7a2e52'
              : loc.id === 'standing_stones'
                ? '#5b53a6'
                : '#d99a26',
        radius: loc.id === 'briarhollow_village' || loc.id === 'haunted_manor' ? 6.4 : 5.2,
        priority: 1,
        fastTravelId: loc.id,
      });
    }
    for (const dun of DUNGEONS) {
      if (dun.requiresWorldRefreshLv10) {
        continue;
      }
      if (
        pins.some(
          (p) =>
            p.fastTravelId === dun.id ||
            p.label === dun.name ||
            Math.hypot(p.x - dun.x, p.y - dun.y) < 260
        )
      ) {
        continue;
      }
      pins.push({
        x: dun.x,
        y: dun.y,
        label: dun.name,
        color: '#7a2e52',
        radius: 5.5,
        priority: 1,
      });
    }
    const extraLandmarks = [
      { x: NPC_LOCATIONS.milestone1.x, y: NPC_LOCATIONS.milestone1.y, label: 'Milepost I', color: '#3e6e8f', radius: 4, priority: 2 },
      { x: NPC_LOCATIONS.milestone2.x, y: NPC_LOCATIONS.milestone2.y, label: 'Milepost III', color: '#3e6e8f', radius: 4, priority: 2 },
      ...(hideNicksCartOnMap
        ? []
        : [{ x: NPC_LOCATIONS.nickWagon.x, y: NPC_LOCATIONS.nickWagon.y, label: "Nick's Wagon", color: '#c47b2b', radius: 4.8, priority: 1 }]),
      { x: STANDING_STONES_CENTER.x, y: STANDING_STONES_CENTER.y, label: 'Standing Stones', color: '#5b53a6', radius: 6, priority: 1 },
    ];
    for (const lm of extraLandmarks) {
      if (pins.some((p) => p.label === lm.label || Math.hypot(p.x - lm.x, p.y - lm.y) < 260)) continue;
      pins.push(lm);
    }
    for (const site of OVERWORLD_DISCOVERIES) {
      if (site.kind === 'cache') continue;
      if (pins.some((p) => Math.hypot(p.x - site.x, p.y - site.y) < 320)) continue;
      pins.push({
        x: site.x,
        y: site.y,
        label: site.name,
        color: '#3e6e8f',
        radius: 4.2,
        priority: 2,
      });
    }

    // Mark bonded horses wherever the player last dismounted so they can always be found on the map!
    const horsePins: Array<{ x: number; y: number; label: string }> = [];
    if (!gameStore.mounted) {
      for (const member of gameStore.getMountedMembers()) {
        const mount = gameStore.getMount(member);
        if (!mount?.pos) continue;
        const tooClose = horsePins.some((hp) => Math.hypot(mount.pos!.x - hp.x, mount.pos!.y - hp.y) <= 200);
        if (tooClose) continue;
        const ownerLabel = member === 'brent' ? "Brent's Mount" : member === 'path' ? "Path's Mount" : "Sullivan's Mount";
        horsePins.push({ x: mount.pos.x, y: mount.pos.y, label: `🐴 ${mount.name} (${ownerLabel})` });
      }
    }
    for (const hp of horsePins) {
      const sx = toSx(hp.x);
      const sy = toSy(hp.y);
      if (sx < -40 || sx > cssW + 40 || sy < -30 || sy > cssH + 30) continue;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 128, 0.96)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#d98a2b';
      ctx.strokeStyle = '#24160b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 11px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#24140a';
      ctx.fillText(hp.label, sx + 1, sy - 10);
      ctx.fillStyle = '#fff2c4';
      ctx.fillText(hp.label, sx, sy - 11);
      ctx.restore();
    }

    // Highlight Briarhollow Village on the World Map as the Story Quest objective during "On the Trail: Head to the Town"
    const qMap = gameStore.quest;
    const llewOvercomeMap =
      Boolean(qMap.hawkeDefeated && qMap.orionDefeated && qMap.pembertonDefeated) || Boolean(qMap.llewAmbushCleared);
    const onTheTrailHeadToTown =
      qMap.completed &&
      !llewOvercomeMap &&
      !gameStore.seenStoryBeats.has('llew_town_intercept') &&
      !gameStore.seenStoryBeats.has('llew_brothers_clash');
    if (onTheTrailHeadToTown) {
      const tx = toSx(BRIARHOLLOW_CENTER.x);
      const ty = toSy(BRIARHOLLOW_CENTER.y);
      if (tx >= -80 && tx <= cssW + 80 && ty >= -60 && ty <= cssH + 60) {
        ctx.save();
        // Outer golden-crimson Story Quest halo ring (always visible even through fog of war)
        ctx.fillStyle = 'rgba(207, 160, 73, 0.28)';
        ctx.beginPath();
        ctx.arc(tx, ty, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9b2626';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(tx, ty, 12.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fdf4dc';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(tx, ty, 9.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#9b2626';
        ctx.beginPath();
        ctx.arc(tx, ty, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'bold 12px MedievalSharp, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const qLabel = '★ Story Quest: Briarhollow Village';
        const tw = ctx.measureText(qLabel).width + 12;
        ctx.fillStyle = 'rgba(120, 27, 27, 0.92)';
        ctx.strokeStyle = '#cfa049';
        ctx.lineWidth = 1.2;
        ctx.fillRect(tx - tw * 0.5, ty - 34, tw, 18);
        ctx.strokeRect(tx - tw * 0.5, ty - 34, tw, 18);
        ctx.fillStyle = '#fdf4dc';
        ctx.fillText(qLabel, tx, ty - 19);
        ctx.restore();
      }
    }

    // Draw only revealed markers and record clickable screen-space pins for Fast Travel
    this.worldMapClickablePins = [];
    let hoveredPinDraw: { sx: number; sy: number; radius: number; label: string } | null = null;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (const pin of pins) {
      const discovered =
        gameStore.isMapRevealed(pin.x, pin.y) ||
        Boolean(pin.fastTravelId && gameStore.visitedLocations.has(pin.fastTravelId));
      if (!discovered) continue;
      const sx = toSx(pin.x);
      const sy = toSy(pin.y);
      if (sx < -40 || sx > cssW + 40 || sy < -30 || sy > cssH + 30) continue;

      this.worldMapClickablePins.push({
        sx,
        sy,
        radius: pin.radius,
        x: pin.x,
        y: pin.y,
        name: pin.label,
        fastTravelId: pin.fastTravelId,
      });

      const isHovered = this.hoveredMapPinName === pin.label;
      if (isHovered) {
        hoveredPinDraw = { sx, sy, radius: pin.radius, label: pin.label };
      }

      // Subtle golden fast-travel halo around clickable discovered locations
      ctx.strokeStyle = isHovered ? 'rgba(255, 226, 118, 0.96)' : 'rgba(230, 184, 76, 0.55)';
      ctx.lineWidth = isHovered ? 2.6 : 1.3;
      ctx.beginPath();
      ctx.arc(sx, sy, pin.radius + (isHovered ? 4.5 : 2.5), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = pin.color;
      ctx.strokeStyle = '#24160b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, pin.radius + (isHovered ? 1.2 : 0), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (pin.priority === 1 || this.mapZoom >= 0.72 || isHovered) {
        ctx.font = pin.priority === 1 || isHovered ? 'bold 11.5px "Cinzel", Georgia, serif' : '10.5px "Crimson Pro", Georgia, serif';
        const labelW = ctx.measureText(pin.label).width;
        const labelX = Math.max(labelW * 0.5 + 10, Math.min(cssW - labelW * 0.5 - 10, sx));
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(247, 238, 217, 0.92)';
        ctx.strokeText(pin.label, labelX, sy - pin.radius - 3);
        ctx.fillStyle = isHovered ? '#6e3208' : '#2b1b0e';
        ctx.fillText(pin.label, labelX, sy - pin.radius - 3);
      }
    }

    if (hoveredPinDraw) {
      const tipText = gameStore.isLlewPartyActive()
        ? hoveredPinDraw.label
        : `✦ Fast Travel: ${hoveredPinDraw.label} (12 WP)`;
      ctx.font = 'bold 11px "Crimson Pro", Georgia, serif';
      const tw = ctx.measureText(tipText).width + 16;
      const th = 22;
      const tx = Math.max(tw * 0.5 + 8, Math.min(cssW - tw * 0.5 - 8, hoveredPinDraw.sx));
      const ty = Math.min(cssH - 12, hoveredPinDraw.sy + hoveredPinDraw.radius + 26);
      ctx.fillStyle = 'rgba(32, 22, 14, 0.92)';
      ctx.strokeStyle = '#e5be63';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(tx - tw * 0.5, ty - th, tw, th, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3cf';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tipText, tx, ty - th * 0.5);
    }

    // Active Quest Objective highlights — rendered ABOVE the fog of war so players can see where to head even in unexplored areas!
    const questHighlights: Array<{ x: number; y: number; label: string; isPrimary: boolean }> = [];
    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;
    const llewDone =
      Boolean(q.hawkeDefeated && q.orionDefeated && q.pembertonDefeated) || Boolean(q.llewAmbushCleared);

    if (gameStore.isLlewPartyActive()) {
      // L Story has no Standing Stones or B Story Northern Moors quests
    } else if (!q.completed) {
      questHighlights.push({
        x: NPC_LOCATIONS.warden.x,
        y: NPC_LOCATIONS.warden.y,
        label: '★ Quest: Crossroads Gate',
        isPrimary: true,
      });
    } else if (!llewDone) {
      if (!onTheTrailHeadToTown) {
        questHighlights.push({
          x: NPC_LOCATIONS.llewRoadblock.x,
          y: NPC_LOCATIONS.llewRoadblock.y,
          label: '★ Quest: Llew Roadblock',
          isPrimary: true,
        });
      }
    } else if (llewDone && !q.easternGateUnlocked && !q.sullivanJoined && (q.deepInvestigationStage ?? 0) >= 1) {
      const stage = q.deepInvestigationStage ?? 1;
      if (stage === 1) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x + 805,
          y: BRIARHOLLOW_CENTER.y - 220,
          label: '★ Quest: Instructor Gareth',
          isPrimary: true,
        });
      } else if (stage === 2) {
        questHighlights.push({
          x: 22704,
          y: 1104,
          label: '★ Quest: Gate Warden Fenwick',
          isPrimary: true,
        });
      } else if (stage === 3) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x + 75,
          y: BRIARHOLLOW_CENTER.y + 80,
          label: '★ Quest: Elder Halvard',
          isPrimary: true,
        });
      } else if (stage === 4) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x + 85,
          y: BRIARHOLLOW_CENTER.y - 495,
          label: '★ Quest: Briarhollow Library',
          isPrimary: true,
        });
      } else if (stage === 5) {
        questHighlights.push({
          x: NPC_LOCATIONS.nickWagon.x,
          y: NPC_LOCATIONS.nickWagon.y,
          label: "★ Quest: Nick's Merchant Wagon",
          isPrimary: true,
        });
      } else if (stage === 6) {
        questHighlights.push({
          x: HAUNTED_MANOR_CENTER.x,
          y: HAUNTED_MANOR_CENTER.y,
          label: '★ Quest: Haunted Manor',
          isPrimary: true,
        });
      } else if (stage === 7) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x,
          y: BRIARHOLLOW_CENTER.y,
          label: '★ Quest: Return to Briarhollow',
          isPrimary: true,
        });
      } else if (stage === 8) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x + 75,
          y: BRIARHOLLOW_CENTER.y + 80,
          label: '★ Quest: Report to Elder Halvard',
          isPrimary: true,
        });
      } else {
        questHighlights.push({
          x: 22704,
          y: 1104,
          label: '★ Quest: Deliver Letter to Fenwick',
          isPrimary: true,
        });
      }
    } else if (!q.sullivanJoined) {
      questHighlights.push({
        x: STANDING_STONES_CENTER.x,
        y: STANDING_STONES_CENTER.y,
        label: '★ Quest: Standing Stones',
        isPrimary: true,
      });
    } else if (!q.reaverSlain && !seen.has('reaver_awakening')) {
      questHighlights.push({
        x: HIGHLAND_CAMP_TENT_POS.x,
        y: HIGHLAND_CAMP_TENT_POS.y,
        label: '★ Quest: Rest at the Camp',
        isPrimary: true,
      });
    } else if (!q.reaverSlain) {
      const sanctum = DUNGEONS.find((d) => d.id === 'reaver_sanctum');
      if (sanctum) {
        questHighlights.push({
          x: sanctum.x,
          y: sanctum.y,
          label: '★ Quest: Fog-Crowned Sanctum',
          isPrimary: true,
        });
      }
    } else if (q.sullivanJoined && q.reaverSlain && seen.has('mercy_mission_pemberton_intercept')) {
      if (!seen.has('mercy_mission_horses_stabled')) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x + 755,
          y: BRIARHOLLOW_CENTER.y + 370,
          label: '★ Quest: Briarhollow Stable (Rowan)',
          isPrimary: true,
        });
      } else {
        questHighlights.push({
          x: MERCY_MISSION_CARRIAGE_POS.x,
          y: MERCY_MISSION_CARRIAGE_POS.y,
          label: '★ Quest: Llew Noble Carriage',
          isPrimary: true,
        });
      }
    } else if (q.sullivanJoined && q.reaverSlain && seen.has('home_hearth_morning_wake')) {
      if (!seen.has('morwen_northern_reunion_done')) {
        const cluesFound = Math.min(5, Math.max(0, q.morwenCluesFound ?? 0));
        if (cluesFound < 5) {
          const activeSpot = q.morwenClueSpots?.[cluesFound] ?? { x: 17150, y: 420 };
          questHighlights.push({
            x: activeSpot.x,
            y: activeSpot.y,
            label: `★ Quest: Sign of Morwen (${cluesFound + 1}/5)`,
            isPrimary: true,
          });
        } else {
          const reunionSpot = q.morwenReunionSpot ?? { x: 17280, y: -420 };
          questHighlights.push({
            x: reunionSpot.x,
            y: reunionSpot.y,
            label: '★ Quest: Reunite Sullivan & Morwen',
            isPrimary: true,
          });
        }
      } else {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x,
          y: BRIARHOLLOW_CENTER.y,
          label: '★ Quest: Return to Briarhollow Village',
          isPrimary: true,
        });
      }
    } else if (q.sullivanJoined && q.reaverSlain) {
      if (seen.has('home_hearth_hawke_greeting')) {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x - 660,
          y: BRIARHOLLOW_CENTER.y - 145,
          label: '★ Quest: Briarhollow Inn',
          isPrimary: true,
        });
      } else {
        questHighlights.push({
          x: BRIARHOLLOW_CENTER.x,
          y: BRIARHOLLOW_CENTER.y,
          label: '★ Quest: Home and Hearth (Briarhollow)',
          isPrimary: true,
        });
      }
    }

    // Morwen curse quest objective highlight
    const morwenStage = q.morwenCurseQuestStage ?? 0;
    if (morwenStage === 1 || (morwenStage === 3 && !seen.has('morwen_first_seal_broken'))) {
      questHighlights.push({
        x: 16600,
        y: 820,
        label: '★ Quest: Whispering Ridge Lantern',
        isPrimary: false,
      });
    } else if (morwenStage === 2) {
      questHighlights.push({
        x: BRIARHOLLOW_CENTER.x,
        y: BRIARHOLLOW_CENTER.y - 120,
        label: '★ Quest: Briarhollow Library',
        isPrimary: false,
      });
    }

    // Accepted active bounty & special hunt highlights
    for (const b of BRIARHOLLOW_BOUNTIES) {
      if (gameStore.acceptedBounties.has(b.id) && !gameStore.slainBounties.has(b.id) && !gameStore.claimedBounties.has(b.id)) {
        questHighlights.push({
          x: b.x,
          y: b.y,
          label: b.tier === 'special' ? `★ Special Hunt: ${b.title}` : `★ Bounty: ${b.title}`,
          isPrimary: false,
        });
      }
    }

    for (const qh of questHighlights) {
      const sx = toSx(qh.x);
      const sy = toSy(qh.y);
      if (sx < -60 || sx > cssW + 60 || sy < -40 || sy > cssH + 40) continue;

      // Radiant golden beacon halo visible right through the fog of war
      const haloR = qh.isPrimary ? 22 : 16;
      const haloGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, haloR);
      haloGrad.addColorStop(0, 'rgba(255, 224, 102, 0.85)');
      haloGrad.addColorStop(0.55, 'rgba(240, 176, 48, 0.38)');
      haloGrad.addColorStop(1, 'rgba(240, 176, 48, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Dashed golden target ring
      ctx.strokeStyle = qh.isPrimary ? '#f4b41a' : '#e09d24';
      ctx.lineWidth = qh.isPrimary ? 2.2 : 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(sx, sy, qh.isPrimary ? 12 : 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Solid golden center diamond
      ctx.fillStyle = '#ffe169';
      ctx.strokeStyle = '#5c3208';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6);
      ctx.lineTo(sx + 6, sy);
      ctx.lineTo(sx, sy + 6);
      ctx.lineTo(sx - 6, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = qh.isPrimary ? 'bold 12px "Cinzel", Georgia, serif' : 'bold 10.5px "Cinzel", Georgia, serif';
      const qLabelW = ctx.measureText(qh.label).width;
      const qLabelX = Math.max(qLabelW * 0.5 + 10, Math.min(cssW - qLabelW * 0.5 - 10, sx));
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(42, 24, 10, 0.9)';
      ctx.strokeText(qh.label, qLabelX, sy - 14);
      ctx.fillStyle = '#ffe88a';
      ctx.fillText(qh.label, qLabelX, sy - 14);
    }

    // Discovered Campfire & Tent icons across Teyrnas Overworld (icon only, no text labels)
    const isOwPointDiscovered = (wx: number, wy: number): boolean => {
      const c = Math.max(0, Math.min(MAP_FOG_COLS - 1, Math.floor((wx / WORLD_WIDTH) * MAP_FOG_COLS)));
      const r = Math.max(0, Math.min(MAP_FOG_ROWS - 1, Math.floor(((wy - WORLD_MIN_Y) / WORLD_SPAN_Y) * MAP_FOG_ROWS)));
      return gameStore.exploredMapCells.has(r * MAP_FOG_COLS + c);
    };
    const owCampIcons: Array<{ x: number; y: number; kind: 'campfire' | 'tent' }> = [
      ...ROADSIDE_CAMPFIRES.map((cf) => ({ x: cf.x, y: cf.y, kind: 'campfire' as const })),
      { x: 654, y: 4249, kind: 'campfire' },
      { x: 520, y: 4235, kind: 'tent' },
      { x: HIGHLAND_CAMP_TENT_POS.x, y: HIGHLAND_CAMP_TENT_POS.y, kind: 'tent' },
    ];
    for (const item of owCampIcons) {
      if (!isOwPointDiscovered(item.x, item.y)) continue;
      this.drawMapCampIcon(ctx, toSx(item.x), toSy(item.y), item.kind);
    }

    // Player party marker (crimson-gold pin)
    const px = toSx(gameStore.playerPos.x);
    const py = toSy(gameStore.playerPos.y);
    ctx.fillStyle = 'rgba(184, 37, 37, 0.26)';
    ctx.beginPath();
    ctx.arc(px, py, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b82525';
    ctx.strokeStyle = '#fff3d1';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 11.5px "Cinzel", Georgia, serif';
    const partyLabelW = ctx.measureText('Party').width;
    const partyLabelX = Math.max(partyLabelW * 0.5 + 10, Math.min(cssW - partyLabelW * 0.5 - 10, px));
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(247, 238, 217, 0.95)';
    ctx.strokeText('Party', partyLabelX, py - 10);
    ctx.fillStyle = '#7d1616';
    ctx.fillText('Party', partyLabelX, py - 10);

    // Subtle hand-drawn compass rose in top-right corner of canvas
    const compX = cssW - 36;
    const compY = 36;
    ctx.strokeStyle = 'rgba(90, 62, 34, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(compX, compY, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(compX, compY - 14);
    ctx.lineTo(compX, compY + 14);
    ctx.moveTo(compX - 14, compY);
    ctx.lineTo(compX + 14, compY);
    ctx.stroke();
    ctx.fillStyle = '#5a3e22';
    ctx.font = 'bold 10px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', compX, compY - 24);

    ctx.restore();

    if (this.worldMapExplored) {
      this.worldMapExplored.textContent = `Explored: ${gameStore.getExploredMapPercent()}%`;
    }
  }

  private drawMapCampIcon(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    kind: 'campfire' | 'tent'
  ): void {
    ctx.save();
    ctx.fillStyle = kind === 'campfire' ? 'rgba(42, 22, 10, 0.82)' : 'rgba(34, 28, 18, 0.82)';
    ctx.strokeStyle = kind === 'campfire' ? '#f5b954' : '#e6d3a3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '11px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kind === 'campfire' ? '🔥' : '⛺', sx, sy + 0.5);
    ctx.restore();
  }

  private hideResult(): void {
    this.resultOpen = false;
    this.resultModal.classList.add('hidden');
  }
}
