import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { MStoryFollowersController } from '../mStoryFollowers';
import { audioManager } from '../audio';
import { getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import { DUNGEON_ENTRY_COMMENTARY, DUNGEONS, ENEMY_TEMPLATES, LOST_BOOKS } from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { gameStore } from '../state';
import type { DialoguePayload, DungeonDefinition, DungeonId, EnemyKind, FacingDirection, SavedLocation } from '../types';

const FLOOR_W = 2200;
const FLOOR_H = 1540;
const REAVER_FLOOR_W = 2800;
const REAVER_FLOOR_H = 1960;
const WALL_MARGIN_X = 130;
const WALL_MARGIN_TOP = 130;
const WALL_MARGIN_BOTTOM = 115;

interface WallRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface FloorChestSpec {
  id: string;
  x: number;
  y: number;
  coin: number;
  potions: number;
  monsterCoins?: number;
  equipmentId?: string;
  isMimic?: boolean;
  summary: string;
}

interface SecretPassageSpec {
  id: string;
  triggerX: number;
  triggerY: number;
  wallRect: WallRect;
  triggerLabel: string;
}

type FurnitureKind =
  | 'coffin'
  | 'sarcophagus'
  | 'candelabra'
  | 'brazier'
  | 'urn'
  | 'crate'
  | 'barrel'
  | 'rubble'
  | 'pillar'
  | 'bookshelf';

interface FurnitureSpec {
  kind: FurnitureKind;
  x: number;
  y: number;
}

interface StoryClueSpec {
  id: string;
  x: number;
  y: number;
  label: string;
  speaker: string;
  portrait: 'sullivan' | 'trio' | 'brent' | 'path';
  body: string;
}

interface FloorArchitecture {
  floorW?: number;
  floorH?: number;
  walls: WallRect[];
  chests: FloorChestSpec[];
  torches: Array<{ x: number; y: number }>;
  furniture: FurnitureSpec[];
  storyClues?: StoryClueSpec[];
  secretPassage?: SecretPassageSpec;
  upStairs: { x: number; y: number; spawnOffsetX: number; spawnOffsetY: number };
  downStairs: { x: number; y: number; spawnOffsetX: number; spawnOffsetY: number };
  bossPos: { x: number; y: number };
  lostBook?: { bookId: string; x: number; y: number };
}

interface DungeonEnemyActor {
  id: string;
  kind: EnemyKind;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  homeX: number;
  homeY: number;
  patrolRadius: number;
  phase: number;
  isBoss: boolean;
  introLine?: string;
}

interface DungeonInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

const DUNGEON_CHEST_GEAR: Record<string, string> = {
  // Sunken Barrow (3 floors): 1 Brent rapier, 1 Path staff, 1 Sullivan focus, 1 trinket
  chest_sunken_barrow_f0_0: 'silver_duelist_foil',
  chest_sunken_barrow_f0_1: 'silver_ward_brooch',
  chest_sunken_barrow_f1_0: 'briarwood_crook',
  chest_sunken_barrow_f2_0: 'moonlit_echo_band',
  // Watchtower Crypt (3 floors): 1 Brent rapier, 1 Path staff, 1 trinket
  chest_watchtower_crypt_f0_0: 'ward_etched_estoc',
  chest_watchtower_crypt_f0_1: 'moonlit_compass',
  chest_watchtower_crypt_f1_0: 'runed_hawthorn_warstaff',
  // Moorland Catacombs (4 floors): 1 Sullivan focus, 1 Path staff, 1 Brent rapier, 1 trinket
  chest_moorland_catacombs_f0_0: 'starlight_cuff_focus',
  chest_moorland_catacombs_f1_1: 'sanctuary_heartstaff',
  chest_moorland_catacombs_f2_0: 'thornwood_rapier',
  chest_moorland_catacombs_f3_0: 'briar_woven_mantle',
  // Whispering Mausoleum (4 floors): 1 trinket, 1 Sullivan focus, 1 Path staff, 1 Brent rapier
  chest_whispering_mausoleum_f0_0: 'gravekeepers_lantern_ring',
  chest_whispering_mausoleum_f1_1: 'veiled_reliquary_sigil',
  chest_whispering_mausoleum_f2_0: 'dawnspire_mausoleum_staff',
  chest_whispering_mausoleum_f3_0: 'mausoleum_moonblade',
  // Fog-Crowned Sanctum (4 sprawling floors): 2 Sullivan weapon upgrades + 2 crypt trinkets + secret Floor 1 vault seal
  chest_reaver_sanctum_f0_0: 'sanctum_mistweave_chime',
  chest_reaver_sanctum_f0_secret: 'vaultkeepers_starlight_seal',
  chest_reaver_sanctum_f1_0: 'crypt_ward_medallion',
  chest_reaver_sanctum_f2_0: 'echo_bound_mantle',
  chest_reaver_sanctum_f3_0: 'cassians_echo_focus',
  // Sagehollow Cavern-Crypt (L Story Dungeon 1, Lv. 10-11): Tier 1 Llew weapons & armor
  chest_sagehollow_vault_f0_0: 'llew_crimson_dueling_rapiers',
  chest_sagehollow_vault_f1_0: 'llew_velvet_brigandine',
  chest_sagehollow_vault_f2_0: 'llew_stormforged_war_axe',
  // Briarwood Overgrown Hollow (L Story Dungeon 2, Lv. 12-14): Tier 2 Llew greatsword & trinkets
  chest_briarwood_hollow_f0_0: 'llew_lionguard_greatsword',
  chest_briarwood_hollow_f1_0: 'llew_noble_duelist_cape',
  chest_briarwood_hollow_f2_0: 'llew_signet_ring',
  chest_briarwood_hollow_f2_1: 'llew_lioncrest_pauldrons',
  // Mossveil Sunken Ruin (L Story Dungeon 3, Lv. 14-16): Tier 3 Llew weapons & trinkets for Coast/Starwell
  chest_mossveil_catacomb_f0_0: 'silvered_twin_rapiers',
  chest_mossveil_catacomb_f0_1: 'llew_ironbound_baldric',
  chest_mossveil_catacomb_f1_0: 'cragstone_war_axe',
  chest_mossveil_catacomb_f2_0: 'sunforged_greatsword',
  chest_mossveil_catacomb_f2_1: 'llew_vanguard_gorget',
};

function getFloorArchitecture(dungeonId: DungeonId, floorIndex: number): FloorArchitecture {
  const isMausoleum = dungeonId === 'whispering_mausoleum';

  const attachGear = (chests: FloorChestSpec[]): FloorChestSpec[] =>
    chests.map((c) => {
      const eqId = DUNGEON_CHEST_GEAR[c.id];
      if (!eqId) return c;
      const def = gameStore.getEquipmentDef(eqId);
      return {
        ...c,
        equipmentId: eqId,
        summary: def ? `${def.name}, ${c.summary}` : c.summary,
      };
    });

  // Dedicated sprawling 4-floor labyrinth for the major Story Quest Crypt: Fog-Crowned Sanctum (2800x1960)
  if (dungeonId === 'reaver_sanctum') {
    if (floorIndex === 0) {
      // Floor 1: Mist-Veiled Antechamber — Winding outer corridors, western reliquary, eastern ossuary, southern treasure vault
      return {
        floorW: REAVER_FLOOR_W,
        floorH: REAVER_FLOOR_H,
        upStairs: { x: 300, y: 270, spawnOffsetX: 105, spawnOffsetY: 50 },
        downStairs: { x: 2490, y: 1690, spawnOffsetX: -105, spawnOffsetY: -45 },
        bossPos: { x: 2450, y: 1650 },
        walls: [
          // West vestibule & winding north corridor
          { x: 620, y: 115, w: 70, h: 520 },
          { x: 112, y: 780, w: 780, h: 70 },
          // Central twisting nave dividers
          { x: 1140, y: 340, w: 70, h: 660 },
          { x: 1140, y: 340, w: 680, h: 70 },
          { x: 1750, y: 340, w: 70, h: 520 },
          // Eastern upper treasure vault (sealed by secret stone passage on south wall)
          { x: 2140, y: 115, w: 70, h: 640 },
          { x: 2140, y: 755, w: 120, h: 70 },
          { x: 2420, y: 755, w: 268, h: 70 },
          // Lower-west dead-end reliquary vault
          { x: 640, y: 1140, w: 70, h: 710 },
          { x: 112, y: 1260, w: 320, h: 70 },
          // Lower-center serpentine divider
          { x: 1140, y: 1240, w: 760, h: 70 },
          { x: 1520, y: 1310, w: 70, h: 360 },
          // Lower-east sanctum threshold wall
          { x: 2060, y: 1080, w: 70, h: 560 },
        ],
        secretPassage: {
          id: 'sanctum_f0_secret_passage',
          triggerX: 2208,
          triggerY: 836,
          wallRect: { x: 2260, y: 755, w: 160, h: 70 },
          triggerLabel: 'Press Glowing Rune Sconce',
        },
        chests: attachGear([
          {
            id: 'chest_reaver_sanctum_f0_0',
            x: 2510,
            y: 280,
            coin: 65,
            potions: 1,
            summary: '+65 Coin & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f0_secret',
            x: 2330,
            y: 300,
            coin: 180,
            potions: 2,
            monsterCoins: 3,
            isMimic: false,
            summary: '+180 Coin, +3 Dusk Marks, +2 Traveler\'s Cordials & +1 Moonleaf',
          },
          {
            id: 'chest_reaver_sanctum_f0_1',
            x: 310,
            y: 1680,
            coin: 72,
            potions: 1,
            isMimic: true,
            summary: '+72 Coin & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f0_2',
            x: 1460,
            y: 660,
            coin: 58,
            potions: 1,
            summary: '+58 Coin, +1 Traveler\'s Cordial & +1 Moonleaf',
          },
          {
            id: 'chest_reaver_sanctum_f0_3',
            x: 1320,
            y: 1680,
            coin: 68,
            potions: 1,
            summary: '+68 Coin & +1 Traveler\'s Cordial',
          },
        ]),
        torches: [
          { x: 655, y: 635 },
          { x: 892, y: 815 },
          { x: 1175, y: 1000 },
          { x: 1785, y: 860 },
          { x: 2175, y: 790 },
          { x: 675, y: 1140 },
          { x: 1555, y: 1670 },
          { x: 2095, y: 1640 },
        ],
        furniture: [
          { kind: 'brazier', x: 470, y: 260 },
          { kind: 'urn', x: 230, y: 640 },
          { kind: 'sarcophagus', x: 920, y: 280 },
          { kind: 'candelabra', x: 820, y: 260 },
          { kind: 'candelabra', x: 1020, y: 260 },
          { kind: 'coffin', x: 1340, y: 520 },
          { kind: 'coffin', x: 1580, y: 520 },
          { kind: 'urn', x: 1680, y: 810 },
          { kind: 'brazier', x: 1960, y: 500 },
          { kind: 'sarcophagus', x: 2450, y: 540 },
          { kind: 'urn', x: 2610, y: 560 },
          { kind: 'bookshelf', x: 240, y: 1020 },
          { kind: 'urn', x: 440, y: 1040 },
          { kind: 'sarcophagus', x: 420, y: 1460 },
          { kind: 'brazier', x: 900, y: 1480 },
          { kind: 'pillar', x: 920, y: 1060 },
          { kind: 'pillar', x: 1860, y: 1060 },
          { kind: 'coffin', x: 1760, y: 1540 },
          { kind: 'candelabra', x: 2290, y: 1380 },
          { kind: 'brazier', x: 2290, y: 1690 },
          { kind: 'rubble', x: 1360, y: 1100 },
          { kind: 'urn', x: 2560, y: 1120 },
        ],
        storyClues: [
          {
            id: 'crypt_clue_lantern',
            x: 470,
            y: 260,
            label: 'Inspect Dented Silver Lantern',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Tucked beside the carved stone brazier lies a dented silver traveler\'s lantern, its glass cracked and cold.\n\n' +
              'Sullivan kneels briefly, brushing dust from the crescent mark on its handle: "This was Cassian\'s lantern. Long before Crimson Dusk returned, he walked the winter passes ahead of lost merchants just so they\'d have a warm light to follow through the snow."',
          },
          {
            id: 'crypt_clue_oath_tablet',
            x: 240,
            y: 1020,
            label: 'Inspect Carved Sanctuary Scrolls',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Between the rotting shelves rests a slate tablet etched with the old Veiled Remnant vow: *"Take only stray warmth; leave every mortal whole."*\n\n' +
              'Deep, frantic scratch marks score through the final line. Sullivan\'s jaw tightens: "He carved those words himself to anchor his mind when the scarlet fog first began to pull at him..."',
          },
        ],
      };
    }

    if (floorIndex === 1) {
      // Floor 2: Gallery of Severed Memories — Grand east-to-west branching ossuary with 4 wings & central colonnade
      return {
        floorW: REAVER_FLOOR_W,
        floorH: REAVER_FLOOR_H,
        upStairs: { x: 2500, y: 980, spawnOffsetX: -110, spawnOffsetY: 0 },
        downStairs: { x: 290, y: 980, spawnOffsetX: 110, spawnOffsetY: 0 },
        bossPos: { x: 1400, y: 320 },
        walls: [
          // East & West foyer choke-gates
          { x: 2120, y: 460, w: 70, h: 320 },
          { x: 2120, y: 1180, w: 70, h: 340 },
          { x: 640, y: 460, w: 70, h: 320 },
          { x: 640, y: 1180, w: 70, h: 340 },
          // North branching gallery walls
          { x: 112, y: 540, w: 528, h: 70 },
          { x: 1020, y: 115, w: 70, h: 520 },
          { x: 1710, y: 115, w: 70, h: 520 },
          { x: 2190, y: 540, w: 498, h: 70 },
          // Central cruciform pillar chamber
          { x: 1140, y: 880, w: 520, h: 70 },
          { x: 1365, y: 660, w: 70, h: 560 },
          // South dead-end crypt vaults
          { x: 112, y: 1420, w: 528, h: 70 },
          { x: 1020, y: 1360, w: 70, h: 485 },
          { x: 1710, y: 1360, w: 70, h: 485 },
          { x: 2190, y: 1420, w: 498, h: 70 },
        ],
        chests: attachGear([
          {
            id: 'chest_reaver_sanctum_f1_0',
            x: 1400,
            y: 250,
            coin: 78,
            potions: 1,
            summary: '+78 Coin & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f1_1',
            x: 280,
            y: 270,
            coin: 70,
            potions: 1,
            isMimic: true,
            summary: '+70 Coin & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f1_2',
            x: 2520,
            y: 1710,
            coin: 82,
            potions: 1,
            summary: '+82 Coin, +1 Traveler\'s Cordial & +1 Wild Briarberry',
          },
          {
            id: 'chest_reaver_sanctum_f1_3',
            x: 1400,
            y: 1700,
            coin: 74,
            potions: 1,
            summary: '+74 Coin & +1 Traveler\'s Cordial',
          },
        ]),
        torches: [
          { x: 2155, y: 780 },
          { x: 2155, y: 1180 },
          { x: 675, y: 780 },
          { x: 675, y: 1180 },
          { x: 1055, y: 635 },
          { x: 1745, y: 635 },
          { x: 1055, y: 1360 },
          { x: 1745, y: 1360 },
        ],
        furniture: [
          { kind: 'sarcophagus', x: 860, y: 760 },
          { kind: 'sarcophagus', x: 1940, y: 760 },
          { kind: 'sarcophagus', x: 860, y: 1220 },
          { kind: 'sarcophagus', x: 1940, y: 1220 },
          { kind: 'brazier', x: 1230, y: 740 },
          { kind: 'brazier', x: 1570, y: 740 },
          { kind: 'brazier', x: 1230, y: 1120 },
          { kind: 'brazier', x: 1570, y: 1120 },
          { kind: 'bookshelf', x: 2480, y: 260 },
          { kind: 'urn', x: 2320, y: 310 },
          { kind: 'coffin', x: 320, y: 1680 },
          { kind: 'coffin', x: 520, y: 1680 },
          { kind: 'candelabra', x: 1240, y: 280 },
          { kind: 'candelabra', x: 1560, y: 280 },
          { kind: 'urn', x: 1220, y: 1680 },
          { kind: 'urn', x: 1580, y: 1680 },
          { kind: 'pillar', x: 850, y: 320 },
          { kind: 'pillar', x: 1950, y: 320 },
          { kind: 'pillar', x: 850, y: 1660 },
          { kind: 'pillar', x: 1950, y: 1660 },
          { kind: 'rubble', x: 2360, y: 1640 },
          { kind: 'urn', x: 460, y: 300 },
        ],
        storyClues: [
          {
            id: 'crypt_clue_songbook',
            x: 2480,
            y: 260,
            label: 'Inspect Water-Stained Songbook',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Open on the dusty shelf lies a handmade folio of tavern reels and lullabies, its ink blurred in jagged, trembling strokes toward the back pages.\n\n' +
              'Sullivan whispers softly: "Cassian tried to write down every song he\'d ever heard so Crimson Dusk couldn\'t erase them. Look at the last page—halfway through the verse, he forgot the words."',
          },
          {
            id: 'crypt_clue_broken_clasp',
            x: 860,
            y: 1220,
            label: 'Inspect Split Silver Cloak Clasp',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Resting atop the cold stone sarcophagus is a crescent cloak clasp cracked clean in two.\n\n' +
              'Sullivan\'s fingers hover over the jagged metal: "This is where his mortal veil finally shattered. After that night, he could no longer step onto the open road without the fog twisting around him."',
          },
        ],
      };
    }

    if (floorIndex === 2) {
      // Floor 3: Labyrinth of Violet Mist — Serpentine spiral maze with nested chapels & dead-end vaults
      return {
        floorW: REAVER_FLOOR_W,
        floorH: REAVER_FLOOR_H,
        upStairs: { x: 290, y: 1690, spawnOffsetX: 105, spawnOffsetY: -45 },
        downStairs: { x: 2500, y: 270, spawnOffsetX: -105, spawnOffsetY: 50 },
        bossPos: { x: 1400, y: 980 },
        walls: [
          // Outer spiral corridors (top-left chamber sealed by secret stone passage on south wall)
          { x: 580, y: 1120, w: 70, h: 725 },
          { x: 112, y: 680, w: 468, h: 70 },
          { x: 740, y: 680, w: 232, h: 70 },
          { x: 900, y: 115, w: 70, h: 565 },
          // Inner labyrinth rings with multiple turns
          { x: 900, y: 1080, w: 1020, h: 70 },
          { x: 1320, y: 420, w: 70, h: 660 },
          { x: 1320, y: 420, w: 840, h: 70 },
          { x: 2100, y: 420, w: 70, h: 1040 },
          // Southern twisting alcoves
          { x: 1180, y: 1460, w: 990, h: 70 },
          { x: 1680, y: 740, w: 70, h: 340 },
          { x: 2440, y: 960, w: 248, h: 70 },
        ],
        secretPassage: {
          id: 'sanctum_f2_secret_passage',
          triggerX: 792,
          triggerY: 762,
          wallRect: { x: 580, y: 680, w: 160, h: 70 },
          triggerLabel: 'Press Glowing Rune Sconce',
        },
        chests: attachGear([
          {
            id: 'chest_reaver_sanctum_f2_0',
            x: 270,
            y: 280,
            coin: 88,
            potions: 1,
            monsterCoins: 2,
            summary: '+88 Coin, +2 Dusk Marks & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f2_1',
            x: 1620,
            y: 1710,
            coin: 84,
            potions: 1,
            isMimic: true,
            summary: '+84 Coin & +1 Traveler\'s Cordial',
          },
          {
            id: 'chest_reaver_sanctum_f2_2',
            x: 1860,
            y: 660,
            coin: 92,
            potions: 1,
            summary: '+92 Coin, +1 Traveler\'s Cordial & +1 Lantern Mushroom',
          },
          {
            id: 'chest_reaver_sanctum_f2_3',
            x: 2540,
            y: 1690,
            coin: 90,
            potions: 1,
            summary: '+90 Coin & +1 Traveler\'s Cordial',
          },
        ]),
        torches: [
          { x: 615, y: 1120 },
          { x: 935, y: 715 },
          { x: 1355, y: 1080 },
          { x: 1715, y: 740 },
          { x: 2135, y: 455 },
          { x: 2135, y: 1460 },
          { x: 1180, y: 1495 },
          { x: 2440, y: 995 },
        ],
        furniture: [
          { kind: 'brazier', x: 540, y: 360 },
          { kind: 'sarcophagus', x: 540, y: 500 },
          { kind: 'urn', x: 740, y: 480 },
          { kind: 'coffin', x: 260, y: 960 },
          { kind: 'coffin', x: 430, y: 960 },
          { kind: 'brazier', x: 1120, y: 280 },
          { kind: 'pillar', x: 1120, y: 880 },
          { kind: 'sarcophagus', x: 1520, y: 880 },
          { kind: 'candelabra', x: 1460, y: 780 },
          { kind: 'candelabra', x: 1960, y: 780 },
          { kind: 'urn', x: 1960, y: 960 },
          { kind: 'brazier', x: 960, y: 1340 },
          { kind: 'bookshelf', x: 860, y: 1710 },
          { kind: 'urn', x: 1020, y: 1720 },
          { kind: 'sarcophagus', x: 1400, y: 1710 },
          { kind: 'brazier', x: 1920, y: 1710 },
          { kind: 'pillar', x: 2320, y: 700 },
          { kind: 'coffin', x: 2480, y: 1260 },
          { kind: 'brazier', x: 2320, y: 1260 },
          { kind: 'rubble', x: 2560, y: 740 },
          { kind: 'urn', x: 2340, y: 1690 },
        ],
        storyClues: [
          {
            id: 'crypt_clue_chalk_circle',
            x: 540,
            y: 360,
            label: 'Inspect Scorched Chalk Ring',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Around the cold brazier, faint amber ward-chalk has been drawn in a shaky circle—not from the outside, but from within.\n\n' +
              'Path gasps softly: "He tried to trap himself inside this room..." Sullivan nods heavily: "Cassian sealed himself down here so he wouldn\'t hurt a soul when the Crimson Dusk took over."',
          },
          {
            id: 'crypt_clue_unsent_letter',
            x: 1020,
            y: 1720,
            label: 'Inspect Folded Letter Under Urn',
            speaker: 'Sullivan • Environmental Memory',
            portrait: 'sullivan',
            body:
              'Tucked beneath the heavy clay urn is a folded parchment addressed simply to *Sullivan*:\n\n' +
              '*"If the red fog calls again, do not come looking for me. Keep the lantern lit for the others. I can feel the crown forming—and I don\'t know how much longer I\'ll remember your name."*\n\n' +
              'Sullivan folds the letter carefully inside his coat, his eyes shining in the torchlight.',
          },
        ],
      };
    }

    // Floor 4: Crown of Severed Echoes — Grand final approach with flanking reliquary vaults leading to Cassian's throne
    return {
      floorW: REAVER_FLOOR_W,
      floorH: REAVER_FLOOR_H,
      upStairs: { x: REAVER_FLOOR_W * 0.5, y: REAVER_FLOOR_H - 140, spawnOffsetX: 0, spawnOffsetY: -105 },
      downStairs: { x: REAVER_FLOOR_W * 0.5, y: 260, spawnOffsetX: 0, spawnOffsetY: 95 },
      bossPos: { x: REAVER_FLOOR_W * 0.5, y: 340 },
      walls: [
        // Lower nave flanks creating twin winding side-wings
        { x: 112, y: 1420, w: 940, h: 70 },
        { x: 1748, y: 1420, w: 940, h: 70 },
        { x: 660, y: 840, w: 70, h: 580 },
        { x: 2070, y: 840, w: 70, h: 580 },
        // Mid-hallway colonnade barriers
        { x: 1080, y: 980, w: 640, h: 70 },
        // Upper sanctum gate walls framing the boss throne
        { x: 112, y: 660, w: 860, h: 70 },
        { x: 1828, y: 660, w: 860, h: 70 },
      ],
      chests: attachGear([
        {
          id: 'chest_reaver_sanctum_f3_0',
          x: 290,
          y: 280,
          coin: 110,
          potions: 2,
          summary: '+110 Coin & +2 Traveler\'s Cordials',
        },
        {
          id: 'chest_reaver_sanctum_f3_1',
          x: 2510,
          y: 280,
          coin: 105,
          potions: 1,
          isMimic: true,
          summary: '+105 Coin & +1 Traveler\'s Cordial',
        },
        {
          id: 'chest_reaver_sanctum_f3_2',
          x: 340,
          y: 1140,
          coin: 96,
          potions: 1,
          summary: '+96 Coin, +1 Traveler\'s Cordial & +1 Moonleaf',
        },
        {
          id: 'chest_reaver_sanctum_f3_3',
          x: 2460,
          y: 1140,
          coin: 96,
          potions: 1,
          summary: '+96 Coin & +1 Traveler\'s Cordial',
        },
      ]),
      torches: [
        { x: 1052, y: 1455 },
        { x: 1748, y: 1455 },
        { x: 695, y: 840 },
        { x: 2105, y: 840 },
        { x: 972, y: 695 },
        { x: 1828, y: 695 },
        { x: 1080, y: 1015 },
        { x: 1720, y: 1015 },
      ],
      furniture: [
        { kind: 'brazier', x: 1140, y: 420 },
        { kind: 'brazier', x: 1660, y: 420 },
        { kind: 'brazier', x: 1140, y: 620 },
        { kind: 'brazier', x: 1660, y: 620 },
        { kind: 'pillar', x: 1060, y: 260 },
        { kind: 'pillar', x: 1740, y: 260 },
        { kind: 'sarcophagus', x: 560, y: 360 },
        { kind: 'sarcophagus', x: 2240, y: 360 },
        { kind: 'candelabra', x: 430, y: 360 },
        { kind: 'candelabra', x: 2370, y: 360 },
        { kind: 'urn', x: 1200, y: 860 },
        { kind: 'urn', x: 1600, y: 860 },
        { kind: 'sarcophagus', x: 920, y: 1220 },
        { kind: 'sarcophagus', x: 1880, y: 1220 },
        { kind: 'brazier', x: 1160, y: 1660 },
        { kind: 'brazier', x: 1640, y: 1660 },
        { kind: 'coffin', x: 340, y: 1680 },
        { kind: 'coffin', x: 540, y: 1680 },
        { kind: 'coffin', x: 2260, y: 1680 },
        { kind: 'coffin', x: 2460, y: 1680 },
        { kind: 'urn', x: 440, y: 920 },
        { kind: 'urn', x: 2360, y: 920 },
      ],
      storyClues: [
        {
          id: 'crypt_clue_frozen_cloak',
          x: 920,
          y: 1220,
          label: 'Inspect Frost-Bitten Cloak Strip',
          speaker: 'Sullivan • Environmental Memory',
          portrait: 'sullivan',
          body:
            'A torn ribbon of deep indigo wool is frozen fast to the edge of the marble sarcophagus.\n\n' +
            'Sullivan touches the frosted hem: "He dragged himself all the way down to this last hall, fighting the curse at every step. Even as the crown consumed him, he chose the deepest vault so no traveler above would suffer."',
        },
        {
          id: 'crypt_clue_crown_shard',
          x: 1600,
          y: 860,
          label: 'Inspect Humming Violet Shard',
          speaker: 'Sullivan • Environmental Memory',
          portrait: 'sullivan',
          body:
            'Beside the ancient urn rests a pale sliver of condensed mist—humming not with malice, but with a low, heartbreaking chime.\n\n' +
            'Brent lowers his voice: "It doesn\'t feel evil... it just feels exhausted." Sullivan nods quietly: "Then let us end his suffering together."',
        },
      ],
    };
  }

  // Dedicated Mausoleum multi-room coffin/sarcophagus layouts (alternating varied stair positions)
  if (isMausoleum && floorIndex % 2 === 0) {
    // Mausoleum Layout A: Top-Left Entry -> Branching Coffin Nave & Dead-End Crypts -> Bottom-Right Stairs
    const lostBook =
      floorIndex === 2 ? { bookId: 'book_mausoleum_elegies', x: 310, y: 1260 } : undefined;
    return {
      upStairs: { x: 290, y: 260, spawnOffsetX: 95, spawnOffsetY: 50 },
      downStairs: { x: 1920, y: 1300, spawnOffsetX: -95, spawnOffsetY: -45 },
      bossPos: { x: 1900, y: 1260 },
      lostBook,
      walls: [
        // Upper nave partition creating west vestibule & north sarcophagus gallery
        { x: 560, y: 115, w: 68, h: 430 },
        { x: 112, y: 620, w: 720, h: 68 },
        // Central mausoleum sanctuary dividers with side alcoves
        { x: 1160, y: 380, w: 68, h: 520 },
        { x: 1160, y: 380, w: 560, h: 68 },
        // Lower-west dead-end crypt room (holds lost book on F3!)
        { x: 640, y: 960, w: 68, h: 460 },
        { x: 112, y: 960, w: 340, h: 68 },
        // Lower-east ossuary divider
        { x: 1460, y: 840, w: 628, h: 68 },
      ],
      chests: attachGear([
        {
          id: `chest_${dungeonId}_f${floorIndex}_0`,
          x: 1520,
          y: 230,
          coin: 52 + floorIndex * 18,
          potions: 1,
          summary: `+${52 + floorIndex * 18} Coin & +1 Traveler's Cordial`,
        },
        {
          id: `chest_${dungeonId}_f${floorIndex}_1`,
          x: 920,
          y: 1280,
          coin: 64 + floorIndex * 20,
          potions: 1,
          summary: `+${64 + floorIndex * 20} Coin, +1 Traveler's Cordial & +1 Moonleaf`,
        },
      ]),
      torches: [
        { x: 594, y: 545 },
        { x: 832, y: 654 },
        { x: 1194, y: 900 },
        { x: 1720, y: 414 },
        { x: 674, y: 960 },
        { x: 1460, y: 874 },
      ],
      furniture: [
        { kind: 'sarcophagus', x: 920, y: 270 },
        { kind: 'sarcophagus', x: 1380, y: 630 },
        { kind: 'sarcophagus', x: 1780, y: 630 },
        { kind: 'coffin', x: 250, y: 820 },
        { kind: 'coffin', x: 420, y: 820 },
        { kind: 'coffin', x: 1560, y: 1120 },
        { kind: 'coffin', x: 1740, y: 1120 },
        { kind: 'candelabra', x: 780, y: 260 },
        { kind: 'candelabra', x: 1060, y: 260 },
        { kind: 'candelabra', x: 1320, y: 520 },
        { kind: 'candelabra', x: 1840, y: 520 },
        { kind: 'candelabra', x: 460, y: 1220 },
        { kind: 'bookshelf', x: 210, y: 1070 },
        { kind: 'pillar', x: 940, y: 820 },
        { kind: 'rubble', x: 1940, y: 280 },
      ],
    };
  }

  if (isMausoleum && floorIndex % 2 === 1) {
    // Mausoleum Layout B: Mid-East Entry -> Grand Pillared Ossuary & Side Crypts -> Mid-West Stairs / North Boss Sanctum
    return {
      upStairs: { x: 1920, y: 780, spawnOffsetX: -105, spawnOffsetY: 0 },
      downStairs: { x: 280, y: 780, spawnOffsetX: 105, spawnOffsetY: 0 },
      bossPos: { x: 1100, y: 285 },
      walls: [
        // East & West foyer flanks
        { x: 1580, y: 460, w: 68, h: 200 },
        { x: 1580, y: 920, w: 68, h: 240 },
        { x: 550, y: 460, w: 68, h: 200 },
        { x: 550, y: 920, w: 68, h: 240 },
        // North sanctum gate walls
        { x: 112, y: 460, w: 720, h: 68 },
        { x: 1368, y: 460, w: 720, h: 68 },
        // South ossuary alcove dividers (creating dead-end crypt pockets)
        { x: 860, y: 1080, w: 480, h: 68 },
        { x: 1066, y: 720, w: 68, h: 360 },
      ],
      chests: attachGear([
        {
          id: `chest_${dungeonId}_f${floorIndex}_0`,
          x: 270,
          y: 260,
          coin: 58 + floorIndex * 18,
          potions: 1,
          summary: `+${58 + floorIndex * 18} Coin & +1 Traveler's Cordial`,
        },
        {
          id: `chest_${dungeonId}_f${floorIndex}_1`,
          x: 1100,
          y: 1320,
          coin: 68 + floorIndex * 20,
          potions: 1,
          summary: `+${68 + floorIndex * 20} Coin, +1 Traveler's Cordial & +1 Wild Briarberry`,
        },
      ]),
      torches: [
        { x: 832, y: 494 },
        { x: 1368, y: 494 },
        { x: 584, y: 660 },
        { x: 1614, y: 660 },
        { x: 860, y: 1114 },
        { x: 1340, y: 1114 },
      ],
      furniture: [
        { kind: 'sarcophagus', x: 780, y: 790 },
        { kind: 'sarcophagus', x: 1420, y: 790 },
        { kind: 'sarcophagus', x: 1100, y: 185 },
        { kind: 'coffin', x: 260, y: 1260 },
        { kind: 'coffin', x: 420, y: 1260 },
        { kind: 'coffin', x: 1780, y: 1260 },
        { kind: 'coffin', x: 1940, y: 1260 },
        { kind: 'candelabra', x: 920, y: 290 },
        { kind: 'candelabra', x: 1280, y: 290 },
        { kind: 'candelabra', x: 720, y: 640 },
        { kind: 'candelabra', x: 1480, y: 640 },
        { kind: 'candelabra', x: 920, y: 1280 },
        { kind: 'candelabra', x: 1280, y: 1280 },
        { kind: 'pillar', x: 1850, y: 260 },
        { kind: 'rubble', x: 1700, y: 310 },
      ],
    };
  }

  const variant =
    ((dungeonId === 'sunken_barrow' ? 0 : dungeonId === 'watchtower_crypt' ? 1 : 2) + floorIndex) % 3;

  if (variant === 0) {
    // Winged Hall: Bottom-Center Up Stairs -> Top-Right Down Stairs (varied placement!)
    const lostBook =
      dungeonId === 'watchtower_crypt' && floorIndex === 1
        ? { bookId: 'book_lantern_oaths', x: 260, y: 260 }
        : undefined;
    return {
      upStairs: { x: FLOOR_W * 0.5, y: FLOOR_H - 135, spawnOffsetX: 0, spawnOffsetY: -95 },
      downStairs: { x: 1900, y: 255, spawnOffsetX: -95, spawnOffsetY: 50 },
      bossPos: { x: FLOOR_W * 0.5, y: 275 },
      lostBook,
      walls: [
        { x: 112, y: 1020, w: 690, h: 68 },
        { x: 1398, y: 1020, w: 690, h: 68 },
        { x: 460, y: 560, w: 72, h: 460 },
        { x: 1668, y: 560, w: 72, h: 460 },
        { x: 850, y: 650, w: 500, h: 170 },
        { x: 112, y: 420, w: 580, h: 68 },
        { x: 1508, y: 420, w: 580, h: 68 },
      ],
      chests: attachGear([
        {
          id: `chest_${dungeonId}_f${floorIndex}_0`,
          x: 270,
          y: 860,
          coin: 38 + floorIndex * 14,
          potions: 1,
          summary: `+${38 + floorIndex * 14} Coin & +1 Traveler's Cordial`,
        },
        {
          id: `chest_${dungeonId}_f${floorIndex}_1`,
          x: 1930,
          y: 860,
          coin: 46 + floorIndex * 16,
          potions: 1,
          summary: `+${46 + floorIndex * 16} Coin, +1 Traveler's Cordial & +1 Moonleaf`,
        },
      ]),
      torches: [
        { x: 800, y: 1055 },
        { x: 1400, y: 1055 },
        { x: 850, y: 735 },
        { x: 1350, y: 735 },
        { x: 690, y: 455 },
        { x: 1510, y: 455 },
      ],
      furniture: [
        { kind: 'crate', x: 220, y: 1240 },
        { kind: 'barrel', x: 295, y: 1255 },
        { kind: 'barrel', x: 1920, y: 1250 },
        { kind: 'crate', x: 1840, y: 1265 },
        { kind: 'pillar', x: 680, y: 860 },
        { kind: 'pillar', x: 1520, y: 860 },
        { kind: 'rubble', x: 350, y: 580 },
        { kind: 'rubble', x: 1850, y: 580 },
        { kind: 'bookshelf', x: 960, y: 870 },
        { kind: 'bookshelf', x: 1240, y: 870 },
        { kind: 'candelabra', x: 880, y: 280 },
        { kind: 'candelabra', x: 1320, y: 280 },
      ],
    };
  }

  if (variant === 1) {
    // Winding S-Corridor Labyrinth: Bottom-Left Up Stairs -> Top-Right Down Stairs
    const lostBook =
      dungeonId === 'watchtower_crypt' && floorIndex === 1
        ? { bookId: 'book_lantern_oaths', x: 300, y: 270 }
        : undefined;
    return {
      upStairs: { x: 290, y: 1310, spawnOffsetX: 95, spawnOffsetY: -45 },
      downStairs: { x: 1890, y: 255, spawnOffsetX: -95, spawnOffsetY: 50 },
      bossPos: { x: 1120, y: 265 },
      lostBook,
      walls: [
        { x: 560, y: 1060, w: 1528, h: 68 },
        { x: 112, y: 690, w: 1510, h: 68 },
        { x: 580, y: 115, w: 68, h: 380 },
        { x: 1440, y: 390, w: 648, h: 68 },
      ],
      chests: attachGear([
        {
          id: `chest_${dungeonId}_f${floorIndex}_0`,
          x: 1920,
          y: 1270,
          coin: 42 + floorIndex * 15,
          potions: 1,
          summary: `+${42 + floorIndex * 15} Coin & +1 Traveler's Cordial`,
        },
        {
          id: `chest_${dungeonId}_f${floorIndex}_1`,
          x: 1920,
          y: 560,
          coin: 52 + floorIndex * 18,
          potions: 1,
          summary: `+${52 + floorIndex * 18} Coin, +1 Traveler's Cordial & +1 Lantern Mushroom`,
        },
      ]),
      torches: [
        { x: 560, y: 1094 },
        { x: 1622, y: 724 },
        { x: 614, y: 495 },
        { x: 1440, y: 424 },
        { x: 340, y: 920 },
        { x: 1840, y: 560 },
      ],
      furniture: [
        { kind: 'crate', x: 840, y: 1280 },
        { kind: 'barrel', x: 920, y: 1290 },
        { kind: 'rubble', x: 1360, y: 1290 },
        { kind: 'pillar', x: 760, y: 890 },
        { kind: 'pillar', x: 1320, y: 890 },
        { kind: 'bookshelf', x: 240, y: 560 },
        { kind: 'bookshelf', x: 390, y: 560 },
        { kind: 'crate', x: 1120, y: 540 },
        { kind: 'barrel', x: 1195, y: 550 },
        { kind: 'candelabra', x: 920, y: 260 },
        { kind: 'candelabra', x: 1320, y: 260 },
      ],
    };
  }

  // Variant 2: Cloister Galleries & Inner Sanctum: Far-West Up Stairs -> Far-East Down Stairs
  const lostBook =
    dungeonId === 'watchtower_crypt' && floorIndex === 1
      ? { bookId: 'book_lantern_oaths', x: 1940, y: 270 }
      : undefined;
  return {
    upStairs: { x: 270, y: 310, spawnOffsetX: 95, spawnOffsetY: 50 },
    downStairs: { x: 1920, y: 1260, spawnOffsetX: -95, spawnOffsetY: -45 },
    bossPos: { x: FLOOR_W * 0.5, y: 760 },
    lostBook,
    walls: [
      { x: 540, y: 540, w: 360, h: 68 },
      { x: 1300, y: 540, w: 360, h: 68 },
      { x: 540, y: 980, w: 360, h: 68 },
      { x: 1300, y: 980, w: 360, h: 68 },
      { x: 540, y: 540, w: 68, h: 508 },
      { x: 1592, y: 540, w: 68, h: 508 },
      { x: 112, y: 760, w: 230, h: 64 },
      { x: 1858, y: 760, w: 230, h: 64 },
    ],
    chests: attachGear([
      {
        id: `chest_${dungeonId}_f${floorIndex}_0`,
        x: 240,
        y: 620,
        coin: 48 + floorIndex * 16,
        potions: 1,
        summary: `+${48 + floorIndex * 16} Coin & +1 Traveler's Cordial`,
      },
      {
        id: `chest_${dungeonId}_f${floorIndex}_1`,
        x: 1960,
        y: 620,
        coin: 55 + floorIndex * 18,
        potions: 1,
        summary: `+${55 + floorIndex * 18} Coin, +1 Traveler's Cordial & +1 Wild Briarberry`,
      },
    ]),
    torches: [
      { x: 900, y: 574 },
      { x: 1300, y: 574 },
      { x: 900, y: 1014 },
      { x: 1300, y: 1014 },
      { x: 342, y: 792 },
      { x: 1858, y: 792 },
    ],
    furniture: [
      { kind: 'bookshelf', x: 740, y: 650 },
      { kind: 'bookshelf', x: 1460, y: 650 },
      { kind: 'pillar', x: 740, y: 890 },
      { kind: 'pillar', x: 1460, y: 890 },
      { kind: 'crate', x: 240, y: 1220 },
      { kind: 'barrel', x: 315, y: 1235 },
      { kind: 'rubble', x: 1100, y: 240 },
      { kind: 'rubble', x: 1100, y: 1290 },
      { kind: 'candelabra', x: 930, y: 760 },
      { kind: 'candelabra', x: 1270, y: 760 },
    ],
  };
}

export class DungeonScene extends Phaser.Scene {
  private dungeonId: DungeonId = 'sunken_barrow';
  private floorIndex = 0;
  private dungeonDef!: DungeonDefinition;
  private spawnOverride: { x: number; y: number } | null = null;
  private spawnAt: 'up' | 'down' = 'up';
  private encounterCooldown = 0.8;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private sullivanSprite: Phaser.GameObjects.Sprite | null = null;
  private sullivanShadow: Phaser.GameObjects.Image | null = null;

  private playerFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private companionFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private sullivanFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private facingRight = true;
  private companionFacingRight = true;
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;

  private walls: WallRect[] = [];
  private enemies: DungeonEnemyActor[] = [];
  private interactives: DungeonInteractive[] = [];
  private torchGlows: Array<{ sprite: Phaser.GameObjects.Image; phase: number }> = [];
  private fogWisps: Array<{ sprite: Phaser.GameObjects.Image; speed: number; baseY: number; phase: number }> = [];
  private floorW = FLOOR_W;
  private floorH = FLOOR_H;
  private respawnCheckAccum = 0;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private interactHighlightTag!: Phaser.GameObjects.Text;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: DungeonInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;

  private dialogueOpen = false;
  private transitioning = false;
  private elapsed = 0;

  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };

  private savedFacing: FacingDirection | null = null;
  private savedCompanionPos: { x: number; y: number } | null = null;
  private savedSullivanPos: { x: number; y: number } | null = null;

  constructor() {
    super({ key: 'DungeonScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'DungeonScene',
      dungeonId: this.dungeonId,
      floorIndex: this.floorIndex,
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      facing: this.playerFacing,
      companionPos: this.companion ? { x: Math.round(this.companion.x), y: Math.round(this.companion.y) } : null,
      sullivanPos: this.sullivanSprite
        ? { x: Math.round(this.sullivanSprite.x), y: Math.round(this.sullivanSprite.y) }
        : null,
    };
  }

  public init(data?: {
    dungeonId?: DungeonId;
    floorIndex?: number;
    playerX?: number;
    playerY?: number;
    spawnAt?: 'up' | 'down';
    encounterCooldown?: number;
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    sullivanPos?: { x: number; y: number } | null;
  }): void {
    this.dungeonId = data?.dungeonId ?? 'sunken_barrow';
    this.dungeonDef = DUNGEONS.find((d) => d.id === this.dungeonId) ?? DUNGEONS[0];
    this.floorIndex = Phaser.Math.Clamp(data?.floorIndex ?? 0, 0, this.dungeonDef.floors.length - 1);
    this.spawnOverride =
      typeof data?.playerX === 'number' && typeof data?.playerY === 'number'
        ? { x: data.playerX, y: data.playerY }
        : null;
    this.spawnAt = data?.spawnAt ?? 'up';
    this.encounterCooldown = data?.encounterCooldown ?? 0.8;
    this.savedFacing = data?.facing ?? null;
    this.savedCompanionPos = data?.companionPos ?? null;
    this.savedSullivanPos = data?.sullivanPos ?? null;
  }

  private collidesWithWall(x: number, y: number, pad = 28): boolean {
    for (const w of this.walls) {
      if (x + pad > w.x && x - pad < w.x + w.w && y + pad > w.y && y - pad < w.y + w.h) {
        return true;
      }
    }
    return false;
  }

  private nudgeOutOfWalls(x: number, y: number): { x: number; y: number } {
    if (!this.collidesWithWall(x, y, 32)) return { x, y };
    for (let r = 40; r <= 260; r += 40) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const tx = Phaser.Math.Clamp(x + Math.cos(ang) * r, WALL_MARGIN_X + 20, this.floorW - WALL_MARGIN_X - 20);
        const ty = Phaser.Math.Clamp(y + Math.sin(ang) * r, WALL_MARGIN_TOP + 20, this.floorH - WALL_MARGIN_BOTTOM - 20);
        if (!this.collidesWithWall(tx, ty, 32)) return { x: tx, y: ty };
      }
    }
    return { x, y };
  }

  private bakeUnifiedDungeonBackdrop(
    items: FurnitureSpec[],
    sanctumAltarPos: { x: number; y: number } | null
  ): void {
    const isMausoleum = this.dungeonId === 'whispering_mausoleum' || this.dungeonId === 'reaver_sanctum';
    const maxDim = 2048;
    const scale = Math.min(1, maxDim / Math.max(this.floorW, this.floorH));
    const cw = Math.max(64, Math.round(this.floorW * scale));
    const ch = Math.max(64, Math.round(this.floorH * scale));
    const texKey = `unified_dungeon_bg_${this.dungeonId}_f${this.floorIndex}`;

    if (this.textures.exists(texKey)) {
      this.textures.remove(texKey);
    }
    const canvasTex = this.textures.createCanvas(texKey, cw, ch);
    const ctx = canvasTex?.getContext() ?? null;

    if (canvasTex && ctx) {
      ctx.save();
      ctx.scale(scale, scale);

      // 1. Cohesive hand-painted watercolor stone/hollow floor base tailored to each dungeon theme
      const isCavernCrypt = this.dungeonId === 'sagehollow_vault';
      const isForestHollow = this.dungeonId === 'briarwood_hollow';
      const isSunkenRuin = this.dungeonId === 'mossveil_catacomb';
      ctx.fillStyle = isForestHollow
        ? '#1d3022'
        : isSunkenRuin
          ? '#1e2c36'
          : isCavernCrypt
            ? '#2d241d'
            : isMausoleum
              ? '#252132'
              : '#262930';
      ctx.fillRect(0, 0, this.floorW, this.floorH);

      if (this.textures.exists('dungeon_floor_tile')) {
        const floorImg = this.textures.get('dungeon_floor_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
        const floorPat = ctx.createPattern(floorImg, 'repeat');
        if (floorPat) {
          ctx.save();
          ctx.fillStyle = floorPat;
          ctx.fillRect(0, 0, this.floorW, this.floorH);
          ctx.restore();
        }
      }
      // Unifying watercolor tint wash over floor flagstones
      ctx.fillStyle = isForestHollow
        ? 'rgba(34, 78, 44, 0.42)'
        : isSunkenRuin
          ? 'rgba(36, 68, 86, 0.38)'
          : isCavernCrypt
            ? 'rgba(84, 58, 38, 0.34)'
            : isMausoleum
              ? 'rgba(54, 46, 78, 0.34)'
              : 'rgba(56, 60, 70, 0.28)';
      ctx.fillRect(0, 0, this.floorW, this.floorH);

      // Soft painterly watercolor ambient shadows & mossy corner washes
      const drawWallOnCanvas = (
        x: number,
        y: number,
        w: number,
        h: number,
        washRgba: string,
        castShadow: boolean
      ) => {
        if (castShadow) {
          ctx.save();
          ctx.fillStyle = 'rgba(18, 14, 22, 0.42)';
          ctx.beginPath();
          ctx.roundRect(x + 6, y + h - 4, w, 20, 5);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
        if (this.textures.exists('dungeon_wall_tile')) {
          const wallImg = this.textures.get('dungeon_wall_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
          const wallPat = ctx.createPattern(wallImg, 'repeat');
          if (wallPat) {
            ctx.save();
            ctx.translate(x * 0.5, y * 0.5);
            ctx.scale(0.32, 0.32);
            ctx.fillStyle = wallPat;
            ctx.fillRect((x - x * 0.5) / 0.32, (y - y * 0.5) / 0.32, w / 0.32, h / 0.32);
            ctx.restore();
          }
        } else {
          ctx.fillStyle = isMausoleum ? '#49425c' : '#505660';
          ctx.fillRect(x, y, w, h);
        }
        ctx.fillStyle = washRgba;
        ctx.fillRect(x, y, w, h);
        ctx.restore();

        // Warm sepia storybook ink border & subtle stone lip highlight
        ctx.save();
        ctx.strokeStyle = 'rgba(38, 31, 26, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.strokeRect(x, y, w, h);
        ctx.strokeStyle = 'rgba(216, 210, 197, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(x + w - 2, y + 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(28, 23, 20, 0.3)';
        ctx.fillRect(x + 2, y + Math.max(0, h - 10), Math.max(0, w - 4), Math.min(10, h));
        ctx.restore();
      };

      const outerWash = isMausoleum ? 'rgba(42, 36, 58, 0.48)' : 'rgba(46, 50, 58, 0.45)';
      const innerWash = isMausoleum ? 'rgba(62, 54, 86, 0.32)' : 'rgba(66, 72, 82, 0.28)';

      // Outer storybook stone border walls
      drawWallOnCanvas(0, 0, this.floorW, WALL_MARGIN_TOP - 16, outerWash, true);
      drawWallOnCanvas(0, this.floorH - WALL_MARGIN_BOTTOM + 22, this.floorW, WALL_MARGIN_BOTTOM, outerWash, false);
      drawWallOnCanvas(
        0,
        WALL_MARGIN_TOP - 16,
        WALL_MARGIN_X - 18,
        this.floorH - (WALL_MARGIN_TOP - 16) - (WALL_MARGIN_BOTTOM - 22),
        outerWash,
        false
      );
      drawWallOnCanvas(
        this.floorW - WALL_MARGIN_X + 18,
        WALL_MARGIN_TOP - 16,
        WALL_MARGIN_X,
        this.floorH - (WALL_MARGIN_TOP - 16) - (WALL_MARGIN_BOTTOM - 22),
        outerWash,
        false
      );

      // Interior stone corridor walls (preserving exact this.walls collision geometry!)
      for (const w of this.walls) {
        drawWallOnCanvas(w.x, w.y, w.w, w.h, innerWash, true);
      }

      // Helper to paint a prop directly into the unified watercolor background with grounded contact shadow
      const paintPropIntoBackdrop = (
        key: string,
        x: number,
        y: number,
        propScale: number,
        originY: number,
        shadowRx: number,
        shadowRy: number,
        shadowOffY = 4
      ) => {
        // Soft watercolor contact shadow blending prop into the stone floor
        ctx.save();
        const grad = ctx.createRadialGradient(x, y + shadowOffY, 2, x, y + shadowOffY, Math.max(shadowRx, shadowRy));
        grad.addColorStop(0, 'rgba(16, 13, 20, 0.52)');
        grad.addColorStop(0.65, 'rgba(16, 13, 20, 0.24)');
        grad.addColorStop(1, 'rgba(16, 13, 20, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(x, y + shadowOffY, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (!this.textures.exists(key)) return;
        const img = this.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
        const dw = img.width * propScale;
        const dh = img.height * propScale;
        const dx = x - dw * 0.5;
        const dy = y - dh * originY;
        ctx.drawImage(img, dx, dy, dw, dh);

        // Subtle warm/cool atmospheric harmony wash so every baked prop feels painted in the same scene
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const blendGrad = ctx.createRadialGradient(x, y - dh * 0.25, 4, x, y - dh * 0.25, Math.max(dw, dh) * 0.6);
        blendGrad.addColorStop(0, isMausoleum ? 'rgba(110, 96, 150, 0.08)' : 'rgba(128, 122, 108, 0.07)');
        blendGrad.addColorStop(1, 'rgba(20, 18, 26, 0)');
        ctx.fillStyle = blendGrad;
        ctx.fillRect(dx, dy, dw, dh);
        ctx.restore();
      };

      // Sort props top-to-bottom so overlapping furniture bakes in natural painter's order
      const sortedItems = [...items].sort((a, b) => a.y - b.y);
      for (const f of sortedItems) {
        if (f.kind === 'coffin') {
          paintPropIntoBackdrop('props_dungeon_coffin', f.x, f.y + 10, 0.66, 0.88, 56, 26, 4);
        } else if (f.kind === 'sarcophagus') {
          paintPropIntoBackdrop('props_dungeon_sarcophagus', f.x, f.y + 12, 0.72, 0.88, 66, 30, 4);
        } else if (f.kind === 'candelabra') {
          paintPropIntoBackdrop('props_dungeon_candelabra', f.x, f.y + 4, 0.58, 0.96, 26, 15, 2);
          const glow = this.add
            .image(f.x, f.y - 58, 'soft_glow')
            .setTint(isMausoleum ? 0xa59bff : 0xffc66e)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(1.35)
            .setAlpha(0.55)
            .setDepth(f.y + 12);
          this.torchGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
        } else if (f.kind === 'brazier') {
          paintPropIntoBackdrop('props_dungeon_brazier', f.x, f.y + 6, 0.36, 0.92, 36, 20, 3);
          const glow = this.add
            .image(f.x, f.y - 52, 'soft_glow')
            .setTint(this.dungeonId === 'reaver_sanctum' ? 0xd29bff : 0xffb86a)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(1.55)
            .setAlpha(0.58)
            .setDepth(f.y + 14);
          this.torchGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
        } else if (f.kind === 'urn') {
          paintPropIntoBackdrop('props_dungeon_urn', f.x, f.y + 6, 0.30, 0.9, 30, 17, 3);
        } else if (f.kind === 'crate') {
          paintPropIntoBackdrop('props_dungeon_crate', f.x, f.y + 6, 0.56, 0.88, 32, 18, 3);
        } else if (f.kind === 'barrel') {
          paintPropIntoBackdrop('props_dungeon_barrel', f.x, f.y + 5, 0.52, 0.9, 26, 16, 3);
        } else if (f.kind === 'rubble') {
          paintPropIntoBackdrop('props_rock', f.x, f.y + 6, 0.30, 0.85, 44, 22, 4);
        } else if (f.kind === 'pillar') {
          paintPropIntoBackdrop('props_dungeon_pillar', f.x, f.y + 6, 0.66, 0.96, 36, 20, 4);
        } else if (f.kind === 'bookshelf') {
          paintPropIntoBackdrop('props_dungeon_bookshelf', f.x, f.y + 6, 0.68, 0.95, 52, 22, 4);
        }
      }

      // Bake Sanctum Floor 4 stone altar directly into the unified background as well
      if (sanctumAltarPos) {
        paintPropIntoBackdrop('props_sanctum_altar', sanctumAltarPos.x, sanctumAltarPos.y, 0.62, 0.72, 108, 44, 12);
      }

      // Soft storybook vignette framing the entire chamber as one unified hand-painted illustration
      const vig = ctx.createRadialGradient(
        this.floorW * 0.5,
        this.floorH * 0.5,
        Math.min(this.floorW, this.floorH) * 0.32,
        this.floorW * 0.5,
        this.floorH * 0.5,
        Math.max(this.floorW, this.floorH) * 0.68
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(10, 8, 16, 0.36)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.floorW, this.floorH);

      ctx.restore();
      canvasTex.refresh();

      this.add
        .image(this.floorW * 0.5, this.floorH * 0.5, texKey)
        .setDisplaySize(this.floorW, this.floorH)
        .setDepth(-100);
    }
  }

  private registerBakedPropInteractives(
    items: FurnitureSpec[],
    sanctumAltarPos: { x: number; y: number } | null
  ): void {
    const isNearExistingInteractive = (x: number, y: number, minDist = 78): boolean => {
      for (const existing of this.interactives) {
        if (Math.hypot(existing.x - x, existing.y - y) < minDist) return true;
      }
      return false;
    };

    const searchEntries: Array<{
      id: string;
      x: number;
      y: number;
      radius: number;
      label: string;
      title: string;
      emptyLine: string;
      lootKind: 'coin' | 'reagent' | 'potion' | 'none';
    }> = [];

    items.forEach((f, idx) => {
      if (
        f.kind !== 'bookshelf' &&
        f.kind !== 'crate' &&
        f.kind !== 'barrel' &&
        f.kind !== 'coffin' &&
        f.kind !== 'sarcophagus'
      ) {
        return;
      }
      // Make only ~40% of dungeon props interactable so dungeons feel selective rather than every prop yielding loot
      if ((idx * 7 + this.floorIndex * 3) % 5 >= 2) return;
      if (isNearExistingInteractive(f.x, f.y, 90)) return;
      // Avoid stacking multiple triggers on adjacent props
      if (searchEntries.some((e) => Math.hypot(e.x - f.x, e.y - f.y) < 240)) return;

      const baseId = `dungeon_prop_${this.dungeonId}_f${this.floorIndex}_${f.kind}_${idx}`;
      const roll = (idx + this.floorIndex) % 6;
      if (f.kind === 'bookshelf') {
        searchEntries.push({
          id: baseId,
          x: f.x,
          y: f.y,
          radius: 76,
          label: 'Inspect Crypt Bookcase',
          title: 'Weathered Crypt Bookcase',
          emptyLine: 'Rows of damp leather ledgers and faded ward-diagrams line the oak shelves, their ink softened by centuries of subterranean air.',
          lootKind: roll === 0 ? 'reagent' : roll === 2 ? 'coin' : 'none',
        });
      } else if (f.kind === 'crate' || f.kind === 'barrel') {
        searchEntries.push({
          id: baseId,
          x: f.x,
          y: f.y,
          radius: 72,
          label: f.kind === 'crate' ? 'Search Wooden Crates' : 'Check Supply Barrel',
          title: f.kind === 'crate' ? 'Old Crypt Crates' : 'Iron-Hooped Barrel',
          emptyLine: 'Only dry straw, wax stubs, and splintered staves remain inside the weathered storage containers.',
          lootKind: roll === 0 ? 'potion' : roll === 3 ? 'coin' : 'none',
        });
      } else {
        searchEntries.push({
          id: baseId,
          x: f.x,
          y: f.y,
          radius: 78,
          label: f.kind === 'sarcophagus' ? 'Inspect Carved Sarcophagus' : 'Inspect Sealed Coffin',
          title: f.kind === 'sarcophagus' ? 'Carved Stone Sarcophagus' : 'Weathered Crypt Coffin',
          emptyLine: 'The heavy stone lid rests undisturbed, etched with faded scrollwork and quiet prayers for peaceful rest.',
          lootKind: roll === 0 ? 'reagent' : roll === 4 ? 'coin' : 'none',
        });
      }
    });

    if (sanctumAltarPos && !isNearExistingInteractive(sanctumAltarPos.x, sanctumAltarPos.y, 85)) {
      searchEntries.push({
        id: `dungeon_prop_${this.dungeonId}_f${this.floorIndex}_altar`,
        x: sanctumAltarPos.x,
        y: sanctumAltarPos.y + 18,
        radius: 96,
        label: 'Inspect Ancient Stone Altar',
        title: 'Sanctum Stone Altar',
        emptyLine: 'Warm twin tapers still burn atop the carved stone altar, casting gentle amber light across the worn sanctuary engravings.',
        lootKind: this.floorIndex % 2 === 0 ? 'reagent' : 'none',
      });
    }

    for (const entry of searchEntries) {
      this.interactives.push({
        id: entry.id,
        x: entry.x,
        y: entry.y,
        radius: entry.radius,
        label: entry.label,
        onInteract: () => {
          const alreadySearched = gameStore.discoveredSites.has(entry.id);
          if (!alreadySearched && entry.lootKind !== 'none') {
            gameStore.discoveredSites.add(entry.id);
            let findText = '';
            if (entry.lootKind === 'potion') {
              gameStore.stats.potions += 1;
              findText = '\n\n✦ Found +1 Traveler\'s Cordial tucked safely inside!';
            } else if (entry.lootKind === 'reagent') {
              const reagent = this.floorIndex % 2 === 0 ? 'grave_ash' : 'wisp_ichor';
              const label = reagent === 'grave_ash' ? 'Grave Ash' : 'Spectral Ichor';
              gameStore.addMonsterIngredients({ [reagent]: 1 });
              findText = `\n\n✦ Gathered +1 ${label} for the Alchemy Workbench!`;
            } else {
              const coins = 4 + this.floorIndex * 2;
              gameStore.stats.coin += coins;
              findText = `\n\n✦ Found +${coins} tarnished Coin tucked in the dust!`;
            }
            audioManager.playSfx('heal');
            gameStore.emitHudUpdate();
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: entry.title,
              portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: 'path',
              body: `${entry.emptyLine}${findText}`,
              actions: [
                {
                  label: 'Step Back',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          } else {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: entry.title,
              portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: 'path',
              body: entry.emptyLine,
              actions: [
                {
                  label: 'Step Back',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          }
        },
      });
    }
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'DungeonScene'], 'Loading Dungeon...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'DungeonScene';
    this.dialogueOpen = false;
    this.transitioning = false;
    this.elapsed = 0;
    this.enemies = [];
    this.interactives = [];
    this.torchGlows = [];
    this.fogWisps = [];
    this.moveTarget = null;
    this.pendingInteract = null;
    this.sullivanSprite = null;
    this.sullivanShadow = null;

    const floor = this.dungeonDef.floors[this.floorIndex];
    const isFinalFloor = this.floorIndex >= this.dungeonDef.floors.length - 1;
    const arch = getFloorArchitecture(this.dungeonId, this.floorIndex);
    this.floorW = arch.floorW ?? FLOOR_W;
    this.floorH = arch.floorH ?? FLOOR_H;
    this.respawnCheckAccum = 0;
    this.walls = [...arch.walls];

    // 1. Unified hand-painted watercolor dungeon/crypt backdrop (floor, stone walls & static props integrated cleanly)
    const isMausoleum = this.dungeonId === 'whispering_mausoleum' || this.dungeonId === 'reaver_sanctum';
    this.cameras.main.setBackgroundColor(isMausoleum ? '#171422' : '#181a1f');
    const sanctumAltarPos =
      this.dungeonId === 'reaver_sanctum' && isFinalFloor
        ? { x: arch.bossPos.x, y: arch.bossPos.y - 118 }
        : null;
    this.bakeUnifiedDungeonBackdrop(arch.furniture, sanctumAltarPos);

    // Secret passage & glowing wall rune sconce (e.g., Fog-Crowned Sanctum Floor 1 top-right vault)
    if (arch.secretPassage) {
      const sp = arch.secretPassage;
      const alreadyOpen = gameStore.discoveredSites.has(sp.id);
      const wr = sp.wallRect;

      // Subtle darkened floor threshold revealed once the wall retracts (no harsh outline)
      const thresholdGfx = this.add.graphics().setDepth(-85).setAlpha(alreadyOpen ? 0.48 : 0);
      thresholdGfx.fillStyle(0x231d2d, 0.45);
      thresholdGfx.fillRoundedRect(wr.x + 4, wr.y + 4, wr.w - 8, wr.h - 8, 6);

      // Recessed rune sconce mounted into the stonework beside the secret stone slab (no vector outlines)
      const sconceX = sp.triggerX;
      const sconceY = sp.triggerY;
      const sconceGfx = this.add.graphics().setDepth(sconceY + 12);
      // Soft recessed iron/stone backing blended into the crypt masonry
      sconceGfx.fillStyle(0x282230, 0.78);
      sconceGfx.fillRoundedRect(sconceX - 13, sconceY - 30, 26, 36, 7);
      // Soft recessed rune crystal inset
      sconceGfx.fillStyle(alreadyOpen ? 0xf5d488 : 0x8cd9c8, 0.85);
      sconceGfx.fillCircle(sconceX, sconceY - 13, 7);
      sconceGfx.fillStyle(0xfff6dc, 0.78);
      sconceGfx.fillCircle(sconceX, sconceY - 13, 3);

      const sconceGlow = this.add
        .image(sconceX, sconceY - 13, 'soft_glow')
        .setTint(alreadyOpen ? 0xffd97a : 0x7fdcc8)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(alreadyOpen ? 1.15 : 1.75)
        .setAlpha(alreadyOpen ? 0.38 : 0.62)
        .setDepth(sconceY + 24);
      this.torchGlows.push({ sprite: sconceGlow, phase: 0.4 });

      if (!alreadyOpen) {
        this.walls.push(wr);

        const secretShadow = this.add.graphics().setDepth(3);
        secretShadow.fillStyle(0x141118, 0.34);
        secretShadow.fillRoundedRect(wr.x + 6, wr.y + wr.h - 4, wr.w, 16, 4);

        const secretTile = this.add
          .tileSprite(wr.x + wr.w * 0.5, wr.y + wr.h * 0.5, wr.w, wr.h, 'dungeon_wall_tile')
          .setTileScale(0.32, 0.32)
          .setTint(0x9a93b8)
          .setDepth(4.2);
        secretTile.tilePositionX = wr.x * 0.5;
        secretTile.tilePositionY = wr.y * 0.5;

        // No hard vector outline on the secret stone slab so it blends naturally into the crypt wall
        const secretTrim = this.add.graphics().setDepth(4.4);

        this.interactives.push({
          id: sp.id,
          x: sconceX,
          y: sconceY,
          radius: 88,
          label: sp.triggerLabel,
          onInteract: () => {
            if (gameStore.discoveredSites.has(sp.id)) return;
            gameStore.discoveredSites.add(sp.id);
            void gameStore.saveNow();

            // Remove collider & interactive trigger immediately
            const wIdx = this.walls.indexOf(wr);
            if (wIdx >= 0) this.walls.splice(wIdx, 1);
            const iIdx = this.interactives.findIndex((it) => it.id === sp.id);
            if (iIdx >= 0) this.interactives.splice(iIdx, 1);

            audioManager.playSfx('levelup');
            this.cameras.main.shake(360, 0.0085);

            // Shift sconce glow to warm unlocked gold
            sconceGlow.setTint(0xffd97a).setScale(1.45).setAlpha(0.5);

            // Dust puffs along the receding stone slab
            for (let p = 0; p < 5; p++) {
              const px = wr.x + 20 + p * ((wr.w - 40) / 4);
              const py = wr.y + wr.h * 0.5;
              const puff = this.add
                .image(px, py, 'fog_wisp')
                .setTint(0xd8f5ec)
                .setAlpha(0.68)
                .setScale(0.38)
                .setDepth(this.floorH + 30);
              this.tweens.add({
                targets: puff,
                y: py - 24,
                scaleX: 0.72,
                scaleY: 0.72,
                alpha: 0,
                duration: 750 + p * 80,
                ease: 'Sine.easeOut',
                onComplete: () => puff.destroy(),
              });
            }

            // Slide & dissolve the stone slab, revealing the carved threshold
            this.tweens.add({
              targets: [secretTile, secretTrim, secretShadow],
              y: '+=24',
              alpha: 0,
              duration: 640,
              ease: 'Cubic.easeInOut',
              onComplete: () => {
                secretTile.destroy();
                secretTrim.destroy();
                secretShadow.destroy();
              },
            });
            this.tweens.add({
              targets: thresholdGfx,
              alpha: 0.78,
              duration: 540,
              ease: 'Sine.easeOut',
            });

            this.time.delayedCall(460, () => {
              if (!this.scene.isActive()) return;
              const hasSullivan = Boolean(this.sullivanSprite);
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Secret Passage Discovered!',
                portrait: hasSullivan ? 'sullivan' : 'brent',
                speakerTone: hasSullivan ? 'sullivan' : 'brent',
                body:
                  'With a resonant chime, the glowing rune sconce sinks flush into the masonry. The sealed stone slab beside you rumbles and slides away into the floor, revealing a hidden reliquary vault!\n\n' +
                  (hasSullivan
                    ? 'Sullivan\'s eyes light up: "Sharp eyes—most travelers walk straight past this wall. Whatever the Sanctum keepers sealed behind here must be extraordinary."'
                    : 'Brent grins, peering into the glowing chamber: "Aha! I knew that sconce wasn\'t just for show—let\'s see what\'s hidden inside!"'),
                actions: [
                  {
                    label: 'Enter Secret Vault',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                    },
                  },
                ],
              } as DialoguePayload);
            });
          },
        });
      }
    }

    // Static dungeon & mausoleum props are now baked directly into the unified hand-painted backdrop above

    // Proximity interaction highlight ring & [E] badge (Haunted Manor style — no static floating item names!)
    this.interactHighlightRing = this.add
      .circle(0, 0, 28, 0xffe49e, 0.16)
      .setStrokeStyle(2.5, 0xffe49e, 0.92)
      .setDepth(this.floorH + 40)
      .setVisible(false);
    this.interactHighlightTag = this.add
      .text(0, 0, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#fff6d8',
        backgroundColor: 'rgba(28, 22, 16, 0.88)',
        padding: { x: 9, y: 4 },
        stroke: '#120e0a',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(this.floorH + 80)
      .setVisible(false);

    // Environmental storytelling points (no floating static names — subtle shimmer + proximity highlight ring!)
    if (arch.storyClues) {
      for (const clue of arch.storyClues) {
        const shimmer = this.add
          .image(clue.x, clue.y - 18, 'soft_glow')
          .setTint(0xd8c8ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.95)
          .setAlpha(0.36)
          .setDepth(clue.y + 18);
        this.torchGlows.push({ sprite: shimmer, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
        this.interactives.push({
          id: clue.id,
          x: clue.x,
          y: clue.y,
          radius: 72,
          label: clue.label,
          onInteract: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add(clue.id);
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: clue.speaker,
              portrait: clue.portrait,
              speakerTone: clue.portrait === 'sullivan' ? 'sullivan' : clue.portrait === 'path' ? 'path' : 'brent',
              body: clue.body,
              actions: [
                {
                  label: 'Step Back',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          },
        });
      }
    }

    // Flickering hand-drawn wall-mounted torch & candle sconces tucked cleanly against corridor walls
    for (const t of arch.torches) {
      // Subtle cast shadow beneath the iron wall bracket
      this.add.image(t.x + 2, t.y + 6, 'ground_shadow').setScale(0.36, 0.24).setAlpha(0.38).setDepth(t.y + 4);
      this.add
        .image(t.x, t.y + 4, 'props_dungeon_torch')
        .setOrigin(0.5, 0.8)
        .setScale(0.26)
        .setDepth(t.y + 8);
      const glow = this.add
        .image(t.x - 2, t.y - 44, 'soft_glow')
        .setTint(
          this.dungeonId === 'watchtower_crypt'
            ? 0xffc67c
            : this.dungeonId === 'whispering_mausoleum' || this.dungeonId === 'reaver_sanctum'
              ? 0xd6b4ff
              : 0x9ad0ff
        )
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.45)
        .setAlpha(0.52)
        .setDepth(t.y + 20);
      this.torchGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    }

    // Interactive Treasure Chests tucked into dead-end alcoves & side rooms (with weapons & trinkets!)
    const useCryptChestArt = this.dungeonId === 'reaver_sanctum' || this.dungeonId === 'whispering_mausoleum';
    const chestClosedTex = useCryptChestArt ? 'props_crypt_chest' : 'props_cache';
    const chestOpenTex = useCryptChestArt ? 'props_crypt_chest_open' : 'props_cache_open';
    const chestScale = useCryptChestArt ? 0.34 : 0.32;
    const hasExplicitMimic = arch.chests.some((c) => Boolean(c.isMimic));
    let floorMimicCount = 0;
    for (let chestIdx = 0; chestIdx < arch.chests.length; chestIdx++) {
      const chest = arch.chests[chestIdx];
      const alreadyOpened = gameStore.discoveredSites.has(chest.id);
      const wantsMimic = hasExplicitMimic
        ? Boolean(chest.isMimic)
        : !chest.equipmentId &&
          chest.isMimic !== false &&
          (chestIdx % 2 === 1 || (arch.chests.length === 1 && this.floorIndex % 2 === 1));
      const isMimicChest = wantsMimic && floorMimicCount < 1;
      if (isMimicChest) {
        floorMimicCount += 1;
      }
      const cShadow = this.add
        .image(chest.x, chest.y - 2, 'ground_shadow')
        .setScale(0.85, 0.58)
        .setAlpha(alreadyOpened ? 0.45 : 0.75)
        .setDepth(chest.y - 2);
      const cSprite = this.add
        .image(chest.x, chest.y, alreadyOpened ? chestOpenTex : chestClosedTex)
        .setOrigin(0.5, 0.9)
        .setScale(chestScale)
        .setDepth(chest.y);
      if (alreadyOpened) continue;
      const cGlow = this.add
        .image(chest.x, chest.y - 22, 'soft_glow')
        .setTint(chest.equipmentId ? 0xffe488 : 0xffd97a)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(chest.equipmentId ? 1.55 : 1.35)
        .setAlpha(0.66)
        .setDepth(chest.y - 1);
      this.torchGlows.push({ sprite: cGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
      this.interactives.push({
        id: chest.id,
        x: chest.x,
        y: chest.y,
        radius: 64,
        label: 'Open Treasure Chest',
        onInteract: () => {
          if (gameStore.discoveredSites.has(chest.id)) return;
          if (isMimicChest) {
            audioManager.playSfx('encounter');
            gameStore.discoveredSites.add(chest.id);
            cSprite.setTexture(chestOpenTex);
            cShadow.setAlpha(0.45);
            cGlow.setVisible(false);
            this.cameras.main.shake(220, 0.009);
            const isFirstMimic = !gameStore.seenStoryBeats.has('first_mimic_encounter');
            if (isFirstMimic) {
              gameStore.seenStoryBeats.add('first_mimic_encounter');
            }
            void gameStore.saveNow();

            // Dramatic floating "MIMIC!" shout above the chest every time!
            const shout = this.add
              .text(chest.x, chest.y - 72, 'MIMIC!', {
                fontFamily: 'Spectral, Georgia, serif',
                fontSize: '28px',
                fontStyle: 'bold',
                color: '#fff4c4',
                stroke: '#5a1410',
                strokeThickness: 6,
                backgroundColor: 'rgba(130, 24, 20, 0.86)',
                padding: { x: 10, y: 4 },
              })
              .setOrigin(0.5, 0.5)
              .setScale(0.6)
              .setDepth(this.floorH + 120);
            this.tweens.add({
              targets: shout,
              y: chest.y - 104,
              scaleX: 1.12,
              scaleY: 1.12,
              duration: 240,
              ease: 'Back.easeOut',
              onComplete: () => {
                this.time.delayedCall(2200, () => {
                  if (shout.active) {
                    this.tweens.add({
                      targets: shout,
                      alpha: 0,
                      duration: 650,
                      onComplete: () => shout.destroy(),
                    });
                  }
                });
              },
            });

            const launchMimicBattle = () => {
              this.transitioning = true;
              this.cameras.main.flash(260, 240, 210, 170);
              this.time.delayedCall(220, () => {
                this.scene.start('BattleScene', {
                  enemyKind: 'mimic',
                  spawnId: chest.id,
                  inDungeon: true,
                  returnDungeon: {
                    dungeonId: this.dungeonId,
                    floorIndex: this.floorIndex,
                    playerX: Math.round(this.player.x),
                    playerY: Math.round(this.player.y),
                  },
                });
              });
            };

            if (!isFirstMimic) {
              // Subsequent mimic chests: keep the MIMIC! pop-up & sound, skip the full character conversation
              this.transitioning = true;
              this.time.delayedCall(520, () => {
                if (this.scene.isActive()) {
                  launchMimicBattle();
                }
              });
              return;
            }

            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Ambush! • Crypt Mimic',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'As Brent lifts the brass latch, the heavy lid snaps wide open with a hiss—revealing rows of jagged ivory fangs and glowing amber eyes!\n\n' +
                'Brent leaps back in shock, drawing his silver rapier: "MIMIC!! Whoa—that chest just tried to bite my fingers off!"\n\n' +
                'Path raises his oak staff: "Steady, Cutlass—defeat it and whatever gold it\'s hoarding is ours!"',
              actions: [
                {
                  label: 'Draw Blades! (Fight Crypt Mimic)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    launchMimicBattle();
                  },
                },
              ],
            } as DialoguePayload);
            return;
          }
          const isLlewParty = gameStore.isLlewPartyActive();
          const chestKey = isLlewParty ? `llew_${chest.id}` : chest.id;
          audioManager.playSfx(chest.equipmentId ? 'levelup' : 'victory');
          gameStore.discoveredSites.add(chestKey);
          const scaledChestCoin = Math.max(8, Math.round(chest.coin * 0.65));
          gameStore.stats.coin += scaledChestCoin;
          gameStore.stats.potions += chest.potions;
          if (chest.monsterCoins) gameStore.stats.monsterCoins += chest.monsterCoins;
          if (chest.summary.includes('Moonleaf')) gameStore.ingredients.moonleaf += 1;
          if (chest.summary.includes('Lantern Mushroom')) gameStore.ingredients.mushroom += 1;
          if (chest.summary.includes('Wild Briarberry')) gameStore.ingredients.briarberry += 1;
          let gearNote = '';
          if (this.dungeonId === 'reaver_sanctum') {
            const sanctumReagents =
              this.floorIndex === 0
                ? { grave_ash: 1 }
                : this.floorIndex === 1
                  ? { wisp_ichor: 1 }
                  : this.floorIndex === 2
                    ? { grave_ash: 1 }
                    : { ember_shard: 1, starlight_essence: 1 };
            const addedNotes = gameStore.addMonsterIngredients(sanctumReagents);
            if (addedNotes.length > 0) {
              gearNote += `\n\n✦ Alchemy Materials Found: ${addedNotes.join(', ')}!`;
            }
          }
          const resolvedEquipId = isLlewParty
            ? chest.equipmentId
              ? !gameStore.ownedEquipment.has(chest.equipmentId)
                ? chest.equipmentId
                : gameStore.pickNextLlewTreasureGear()
              : this.floorIndex >= 1
                ? gameStore.pickNextLlewTreasureGear()
                : null
            : chest.equipmentId;
          let grantedEqId: string | null = null;
          if (resolvedEquipId) {
            const newlyAdded = gameStore.grantEquipment(resolvedEquipId);
            const eqDef = gameStore.getEquipmentDef(resolvedEquipId);
            if (eqDef) {
              if (newlyAdded) {
                grantedEqId = resolvedEquipId;
                gearNote += `\n\n⚔ ${eqDef.name}`;
              } else {
                gearNote += `\n\n(Duplicate ${eqDef.name} converted to extra coin)`;
              }
            }
          }
          const chestSalvagePool: Array<'brass_gears' | 'coiled_springs' | 'cut_lenses' | 'iron_rivets'> = [
            'brass_gears',
            'coiled_springs',
            'cut_lenses',
            'iron_rivets',
          ];
          const s1 = chestSalvagePool[Math.floor(Math.random() * chestSalvagePool.length)];
          const s2 = chestSalvagePool[Math.floor(Math.random() * chestSalvagePool.length)];
          const chestSalvage: Record<string, number> = {};
          chestSalvage[s1] = (chestSalvage[s1] ?? 0) + 1;
          if (Math.random() < 0.65) {
            chestSalvage[s2] = (chestSalvage[s2] ?? 0) + 1;
          }
          const salvageNotes = gameStore.addSalvage(chestSalvage);
          if (salvageNotes.length > 0) {
            gearNote += `\n\n⚙ Salvage: ${salvageNotes.join(', ')}`;
          }
          if (chest.id === 'chest_sunken_barrow_f0_1' && !gameStore.recoveredSpellbooks.has('spellbook_sunbeam_hymnal')) {
            gameStore.recoveredSpellbooks.add('spellbook_sunbeam_hymnal');
            gearNote +=
              '\n\n✦ Spellbook Found: Sunbeam Hymnal! Path learns the holy spell Sunbeam Smite (5 WP, +25% vs specters)!';
          }
          gameStore.emitHudUpdate();
          void gameStore.saveNow();

          cSprite.setTexture(chestOpenTex);
          cGlow.destroy();
          cShadow.setAlpha(0.45);
          this.interactives = this.interactives.filter((pt) => pt.id !== chest.id);

          const chestSpeaker = gameStore.nextDiscoverySpeaker();
          const baseGearNote = gearNote;
          const showDungeonChest = (closeOnEquip: boolean) => {
            const cmp = grantedEqId ? gameStore.describeEquipmentChestComparison(grantedEqId) : null;
            const fullNote = cmp?.comparisonText ? `${baseGearNote}\n\n${cmp.comparisonText}` : baseGearNote;
            const equipActions =
              grantedEqId && cmp
                ? cmp.equipOptions.map((opt) => ({
                    label: opt.label,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameStore.equipItem(opt.member, grantedEqId!);
                      if (closeOnEquip) {
                        gameEvents.emit('ui:close-dialogue');
                      } else {
                        showDungeonChest(false);
                      }
                    },
                  }))
                : [];
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Dungeon Treasure Chest',
              portrait: chestSpeaker,
              speakerTone: chestSpeaker,
              body: `Found: ${chest.summary}!${fullNote}`,
              actions: [
                ...equipActions,
                {
                  label: 'Pocket the Loot',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          };
          showDungeonChest(true);
        },
      });
    }

    // Optional Lost Library Book Pedestal inside this dungeon floor (hand-drawn watercolor lectern & tome)
    if (arch.lostBook && !gameStore.foundBooks.has(arch.lostBook.bookId) && !gameStore.returnedBooks.has(arch.lostBook.bookId)) {
      const bookDef = LOST_BOOKS.find((b) => b.id === arch.lostBook!.bookId);
      if (bookDef) {
        const bx = arch.lostBook.x;
        const by = arch.lostBook.y;
        const bShadow = this.add.image(bx, by + 2, 'ground_shadow').setScale(0.65, 0.42).setAlpha(0.52).setDepth(by - 2);
        const bGlow = this.add
          .image(bx, by - 26, 'memory_wisp')
          .setTint(0xffe596)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.8)
          .setAlpha(0.75)
          .setDepth(by - 1);
        this.torchGlows.push({ sprite: bGlow, phase: 0.4 });
        const bSprite = this.add
          .image(bx, by + 4, 'props_dungeon_tome_pedestal')
          .setOrigin(0.5, 0.92)
          .setScale(0.58)
          .setDepth(by);
        const bTag = this.addWorldTag(bx, by - 68, `Lost Book: ${bookDef.title}`);
        this.interactives.push({
          id: `lost_book_${bookDef.id}`,
          x: bx,
          y: by,
          radius: 68,
          label: `Recover "${bookDef.title}"`,
          onInteract: () => {
            if (!gameStore.collectLostBook(bookDef.id)) return;
            audioManager.playSfx('levelup');
            bGlow.destroy();
            bShadow.destroy();
            bSprite.destroy();
            bTag.destroy();
            this.interactives = this.interactives.filter((pt) => pt.id !== `lost_book_${bookDef.id}`);
            const bookSpeaker = gameStore.nextDiscoverySpeaker();
            const bookLine =
              bookSpeaker === 'sullivan'
                ? `Sullivan brushes the dust from the binding with quiet reverence: "A rare volume to survive these halls—${bookDef.giverName} will be glad to see it safe in Briarhollow's library."`
                : bookSpeaker === 'brent'
                  ? `Brent grins, tucking the tome carefully under his cloak: "${bookDef.giverName} back in Briarhollow is going to be thrilled we tracked this down!"`
                  : `Path smiles warmly: "${bookDef.giverName} in Briarhollow Village will be thrilled! Let's return it so it can be shelved and read in the Briarhollow Library."`;
            gameEvents.emit('ui:show-dialogue', {
              speaker: `Lost Book Found!`,
              portrait: bookSpeaker,
              speakerTone: bookSpeaker,
              body: `The party carefully brushes the dust off "${bookDef.title}"!\n\n${bookLine}`,
              actions: [
                {
                  label: 'Tuck Into Satchel',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          },
        });
      }
    }

    // Subtle subterranean drifting mist
    const wispCount = this.dungeonId === 'reaver_sanctum' ? 14 : 8;
    for (let i = 0; i < wispCount; i++) {
      const wy = Phaser.Math.Between(220, this.floorH - 180);
      const wisp = this.add
        .image(Phaser.Math.Between(180, this.floorW - 180), wy, 'fog_wisp')
        .setScale(Phaser.Math.FloatBetween(2.2, 3.6), Phaser.Math.FloatBetween(0.9, 1.4))
        .setAlpha(this.dungeonId === 'reaver_sanctum' ? 0.24 : 0.18)
        .setTint(this.dungeonId === 'whispering_mausoleum' || this.dungeonId === 'reaver_sanctum' ? 0xc2b6e6 : 0xa8bdd8)
        .setDepth(this.floorH + 10);
      this.fogWisps.push({
        sprite: wisp,
        speed: Phaser.Math.FloatBetween(10, 22),
        baseY: wy,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    // 2. Hand-drawn Ascending Stone Stairwell set into the floor (Exit to Overworld / Ascend to previous floor)
    const exitX = arch.upStairs.x;
    const exitY = arch.upStairs.y;
    this.add
      .image(exitX, exitY, 'props_stairs_up')
      .setOrigin(0.5, 0.56)
      .setScale(0.54)
      .setDepth(-70);
    const upGlow = this.add
      .image(exitX, exitY - 6, 'soft_glow')
      .setTint(0xffe7a6)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.7)
      .setAlpha(0.36)
      .setDepth(-69);
    this.torchGlows.push({ sprite: upGlow, phase: 1.2 });
    const exitLabel =
      this.floorIndex === 0 ? `Exit to ${this.dungeonDef.region}` : `Ascend to Floor ${this.floorIndex}`;
    this.addWorldTag(exitX, exitY - 72, exitLabel);
    this.interactives.push({
      id: 'dungeon_exit',
      x: exitX,
      y: exitY,
      radius: 76,
      label: exitLabel,
      onInteract: () => {
        audioManager.playSfx('click');
        if (this.floorIndex === 0) {
          this.exitToOverworld();
        } else {
          this.transitionToFloor(this.floorIndex - 1, 'down');
        }
      },
    });

    // 3. Hand-drawn Descending Stone Stairwell set recessed into the floor on non-final floors
    const downX = arch.downStairs.x;
    const downY = arch.downStairs.y;
    if (!isFinalFloor) {
      this.add
        .image(downX, downY, 'props_stairs_down')
        .setOrigin(0.5, 0.52)
        .setScale(0.54)
        .setDepth(-70);
      const downGlow = this.add
        .image(downX, downY - 4, 'soft_glow')
        .setTint(isMausoleum ? 0xb59eff : 0x88c0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.75)
        .setAlpha(0.34)
        .setDepth(-69);
      this.torchGlows.push({ sprite: downGlow, phase: 0.5 });

      const nextLabel = `Descend to Floor ${this.floorIndex + 2} (${this.dungeonDef.floors[this.floorIndex + 1].subtitle})`;
      this.addWorldTag(downX, downY - 74, nextLabel);
      this.interactives.push({
        id: 'dungeon_stairs_down',
        x: downX,
        y: downY,
        radius: 80,
        label: nextLabel,
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToFloor(this.floorIndex + 1, 'up');
        },
      });
    }

    // 3b. Fog-Crowned Sanctum Floor 4 centerpiece props: warm twin candle glows over the baked stone altar
    //     and an interactive glowing restoration rune spot slightly before the boss chamber threshold.
    if (this.dungeonId === 'reaver_sanctum' && isFinalFloor && sanctumAltarPos) {
      const altarX = sanctumAltarPos.x;
      const altarY = sanctumAltarPos.y;
      // Warm twin candle glows atop the background-integrated stone altar
      for (const cxOff of [-68, 66]) {
        const cGlow = this.add
          .image(altarX + cxOff, altarY - 58, 'soft_glow')
          .setTint(0xffd288)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.15)
          .setAlpha(0.58)
          .setDepth(altarY + 12);
        this.torchGlows.push({ sprite: cGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
      }

      // Interactive glowing runic restoration circle slightly before the final boss chamber
      const runeX = arch.bossPos.x;
      const runeY = 780;
      const runeRing = this.add
        .image(runeX, runeY, 'veiled_rune_ring')
        .setScale(0.92, 0.56)
        .setTint(0x7af5d8)
        .setAlpha(0.78)
        .setDepth(-68);
      this.tweens.add({
        targets: runeRing,
        alpha: { from: 0.58, to: 0.92 },
        scaleX: { from: 0.88, to: 0.96 },
        scaleY: { from: 0.53, to: 0.59 },
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      const runeGfx = this.add.graphics().setDepth(-67);
      runeGfx.lineStyle(2, 0x9efae2, 0.72);
      runeGfx.strokeEllipse(runeX, runeY, 126, 76);
      runeGfx.lineStyle(1.5, 0xffe8a6, 0.64);
      runeGfx.strokeEllipse(runeX, runeY, 82, 48);
      runeGfx.fillStyle(0xb8fff0, 0.55);
      runeGfx.fillCircle(runeX, runeY, 6);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        runeGfx.fillCircle(runeX + Math.cos(ang) * 52, runeY + Math.sin(ang) * 31, 3.2);
      }
      const runeGlow = this.add
        .image(runeX, runeY - 4, 'soft_glow')
        .setTint(0x7cf5d8)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(2.15, 1.35)
        .setAlpha(0.46)
        .setDepth(-66);
      this.torchGlows.push({ sprite: runeGlow, phase: 0.9 });

      this.interactives.push({
        id: 'sanctum_boss_restoration_rune',
        x: runeX,
        y: runeY,
        radius: 88,
        label: 'Channel Restoration Rune (Restore HP, WP & SP)',
        onInteract: () => {
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.stats.sp = gameStore.stats.maxSp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.companion.sp = gameStore.companion.maxSp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          gameStore.sullivan.sp = gameStore.sullivan.maxSp;
          gameStore.emitHudUpdate();
          void gameStore.saveNow();

          audioManager.playSfx('heal');

          // Rising luminous heal motes around the rune circle
          for (let i = 0; i < 7; i++) {
            const ox = runeX + Phaser.Math.Between(-56, 56);
            const oy = runeY + Phaser.Math.Between(-24, 24);
            const mote = this.add
              .image(ox, oy, 'soft_glow')
              .setTint(i % 2 === 0 ? 0x8efae0 : 0xffe9a3)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.48)
              .setAlpha(0.9)
              .setDepth(this.floorH + 40);
            this.tweens.add({
              targets: mote,
              y: oy - Phaser.Math.Between(65, 115),
              alpha: 0,
              scale: 0.9,
              duration: 760 + i * 70,
              ease: 'Sine.easeOut',
              onComplete: () => mote.destroy(),
            });
          }

          const bannerTxt = this.add
            .text(runeX, runeY - 62, '✦ Party HP, WP & SP Restored! ✦', {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '20px',
              fontStyle: 'bold',
              color: '#e8fff7',
              stroke: '#163830',
              strokeThickness: 5,
              backgroundColor: 'rgba(18, 42, 38, 0.84)',
              padding: { x: 10, y: 4 },
            })
            .setOrigin(0.5, 0.5)
            .setDepth(this.floorH + 120);
          this.tweens.add({
            targets: bannerTxt,
            y: runeY - 82,
            duration: 450,
            ease: 'Quad.easeOut',
          });
          this.tweens.add({
            targets: bannerTxt,
            y: runeY - 108,
            alpha: 0,
            delay: 3000,
            duration: 850,
            ease: 'Quad.easeIn',
            onComplete: () => bannerTxt.destroy(),
          });
        },
      });
    }

    // 3c. Register Haunted-Manor-style proximity-highlighted interactives for baked bookcases, crates/barrels, coffins, sarcophagi & altar
    this.registerBakedPropInteractives(arch.furniture, sanctumAltarPos);

    // 4. Patrolling dungeon monsters on this floor (with slow respawn support)
    for (const sp of floor.spawns) {
      if (gameStore.isDungeonSpawnDefeated(sp.id)) continue;
      this.spawnFloorEnemy(sp);
    }

    // 5. Final-floor Dungeon Boss
    if (floor.boss && !gameStore.defeatedSpawnIds.has(floor.boss.id)) {
      const b = floor.boss;
      const tmpl = ENEMY_TEMPLATES[b.kind];
      const bx = arch.bossPos.x;
      const by = arch.bossPos.y;
      this.add
        .image(bx, by - 4, 'veiled_rune_ring')
        .setScale(1.05, 0.45)
        .setTint(b.kind === 'ashen_sentinel' ? 0xff9d72 : b.kind === 'pale_sovereign' ? 0xc5a8ff : 0x8cb8ff)
        .setAlpha(0.62)
        .setDepth(by - 5);
      const shadow = this.add.image(bx, by - 2, 'ground_shadow').setScale(1.15, 0.85).setDepth(by - 2);
      const sprKey = b.kind === 'reaver' ? 'reaver_boss_float' : tmpl.spriteKey;
      const spr = this.add
        .sprite(bx, by, sprKey)
        .setOrigin(0.5, 0.94)
        .setScale(b.kind === 'reaver' ? 0.34 : 0.38)
        .setDepth(by);
      if (b.kind === 'reaver' && this.anims.exists('reaver-float')) {
        spr.play('reaver-float');
      } else if (b.kind === 'ashen_sentinel') {
        spr.setTint(0xffb49a);
      } else if (b.kind === 'pale_sovereign') {
        spr.setTint(0xd8c8ff);
      }
      this.enemies.push({
        id: b.id,
        kind: b.kind,
        sprite: spr,
        shadow,
        homeX: bx,
        homeY: by,
        patrolRadius: 0,
        phase: 0,
        isBoss: true,
        introLine: b.introLine,
      });
    }

    // 6. Party sprites — spawn accurately at the connecting stairwell (upStairs when descending, downStairs when ascending)!
    let rawStartX: number;
    let rawStartY: number;
    if (this.spawnOverride) {
      rawStartX = this.spawnOverride.x;
      rawStartY = this.spawnOverride.y;
    } else if (this.spawnAt === 'down' && !isFinalFloor) {
      rawStartX = arch.downStairs.x + arch.downStairs.spawnOffsetX;
      rawStartY = arch.downStairs.y + arch.downStairs.spawnOffsetY;
    } else {
      rawStartX = arch.upStairs.x + arch.upStairs.spawnOffsetX;
      rawStartY = arch.upStairs.y + arch.upStairs.spawnOffsetY;
    }
    const safeStart = this.nudgeOutOfWalls(rawStartX, rawStartY);
    const startX = safeStart.x;
    const startY = safeStart.y;
    const inwardDx = this.floorW * 0.5 - startX;
    const inwardDy = this.floorH * 0.5 - startY;
    const initFacing: FacingDirection =
      this.savedFacing ??
      (Math.abs(inwardDx) >= Math.abs(inwardDy)
        ? inwardDx >= 0
          ? 'right'
          : 'left'
        : inwardDy >= 0
          ? 'down'
          : 'up');
    const isLlewParty = gameStore.isLlewPartyActive();
    const brentInitTex = isLlewParty
      ? initFacing === 'up'
        ? 'pemberton_back'
        : initFacing === 'down'
          ? 'pemberton_front'
          : 'pemberton'
      : initFacing === 'up'
        ? 'brent_back'
        : initFacing === 'down'
          ? 'brent_front'
          : 'brent';
    const pathInitTex = isLlewParty
      ? initFacing === 'up'
        ? 'orion_back'
        : initFacing === 'down'
          ? 'orion_front'
          : 'orion'
      : initFacing === 'up'
        ? 'path_back'
        : initFacing === 'down'
          ? 'path_front'
          : 'path_dunning';
    const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
    const sulInitTex = isLlewParty
      ? initFacing === 'up'
        ? hawkeTravel ? 'hawke_travel_back' : 'hawke_back'
        : initFacing === 'down'
          ? hawkeTravel ? 'hawke_travel_front' : 'hawke_front'
          : hawkeTravel ? 'hawke_travel' : 'hawke'
      : initFacing === 'up'
        ? 'sullivan_back'
        : initFacing === 'down'
          ? 'sullivan_front'
          : 'sullivan';
    const initFlipX = initFacing === 'left';

    this.playerFacing = initFacing;
    this.companionFacing = initFacing;
    this.sullivanFacing = initFacing;

    this.playerShadow = this.add.image(startX, startY - 2, 'ground_shadow').setScale(0.62, 0.55).setDepth(startY - 1);
    this.player = this.add
      .sprite(startX, startY, brentInitTex)
      .setOrigin(0.5, 0.92)
      .setScale(isLlewParty ? 0.25 : 0.36)
      .setFlipX(initFlipX)
      .setDepth(startY);

    const rawCompX = this.savedCompanionPos ? this.savedCompanionPos.x : startX - 54;
    const rawCompY = this.savedCompanionPos ? this.savedCompanionPos.y : startY + 22;
    const safeComp = this.nudgeOutOfWalls(
      Phaser.Math.Clamp(rawCompX, WALL_MARGIN_X + 20, this.floorW - WALL_MARGIN_X - 20),
      Phaser.Math.Clamp(rawCompY, WALL_MARGIN_TOP + 20, this.floorH - WALL_MARGIN_BOTTOM - 20)
    );
    const compX = safeComp.x;
    const compY = safeComp.y;
    this.companionShadow = this.add.image(compX, compY - 2, 'ground_shadow').setScale(0.66, 0.56).setDepth(compY - 1);
    const pathInitComp = isLlewParty ? 1 : getPartyAnimScaleComp(pathInitTex);
    this.companion = this.add
      .sprite(compX, compY, pathInitTex)
      .setOrigin(0.5, 0.92)
      .setScale(isLlewParty ? 0.26 : 0.37 * pathInitComp * 0.86, isLlewParty ? 0.26 : 0.37 * pathInitComp)
      .setFlipX(initFlipX)
      .setDepth(compY);
    this.pathTrail = [{ x: startX, y: startY }];
    this.mStoryFollowers = new MStoryFollowersController(this, {
      scaleMult: 0.86,
      followDistOrion: 170,
      followDistHawke: 245,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    if (gameStore.quest.sullivanJoined || (isLlewParty && !gameStore.isPembertonAbsent())) {
      const rawSulX = this.savedSullivanPos ? this.savedSullivanPos.x : compX - 48;
      const rawSulY = this.savedSullivanPos ? this.savedSullivanPos.y : compY + 14;
      const safeSul = this.nudgeOutOfWalls(
        Phaser.Math.Clamp(rawSulX, WALL_MARGIN_X + 20, this.floorW - WALL_MARGIN_X - 20),
        Phaser.Math.Clamp(rawSulY, WALL_MARGIN_TOP + 20, this.floorH - WALL_MARGIN_BOTTOM - 20)
      );
      const sulX = safeSul.x;
      const sulY = safeSul.y;
      this.sullivanShadow = this.add.image(sulX, sulY - 2, 'ground_shadow').setScale(0.58, 0.52).setDepth(sulY - 1);
      this.sullivanSprite = this.add
        .sprite(sulX, sulY, sulInitTex)
        .setOrigin(0.5, 0.92)
        .setScale(isLlewParty ? 0.21 : 0.24)
        .setFlipX(initFlipX)
        .setDepth(sulY);
    }

    this.moveMarker = this.add
      .circle(startX, startY, 12, 0xe8c468, 0.25)
      .setStrokeStyle(2, 0xe8c468, 0.85)
      .setVisible(false)
      .setDepth(5);

    // 7. Camera & Floor Banner
    this.cameras.main.setBounds(0, 0, this.floorW, this.floorH);
    this.cameras.main.centerOn(startX, startY);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.fadeIn(260, 12, 15, 22);

    const banner = this.add
      .text(
        this.scale.width * 0.5,
        18,
        `${this.dungeonDef.name} — Floor ${floor.floorNumber}/${this.dungeonDef.floors.length}: ${floor.subtitle}`,
        {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '18px',
          color: '#f4ebd4',
          backgroundColor: 'rgba(20, 24, 34, 0.82)',
          padding: { x: 14, y: 6 },
        }
      )
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(2000);
    this.scale.on('resize', (sz: Phaser.Structs.Size) => {
      if (banner.active) banner.setX(sz.width * 0.5);
    });

    // 8. Input
    if (this.input.keyboard) {
      this.keys = {
        W: this.input.keyboard.addKey('W'),
        A: this.input.keyboard.addKey('A'),
        S: this.input.keyboard.addKey('S'),
        D: this.input.keyboard.addKey('D'),
        UP: this.input.keyboard.addKey('UP'),
        DOWN: this.input.keyboard.addKey('DOWN'),
        LEFT: this.input.keyboard.addKey('LEFT'),
        RIGHT: this.input.keyboard.addKey('RIGHT'),
        E: this.input.keyboard.addKey('E'),
        SPACE: this.input.keyboard.addKey('SPACE'),
        SHIFT: this.input.keyboard.addKey('SHIFT'),
      };
    }

    this.input.on('pointerdown', () => {
      if (this.dialogueOpen || this.transitioning) return;
      audioManager.unlock();
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    const onDialogueState = (open: boolean) => {
      this.dialogueOpen = open;
      if (open) {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
      }
    };
    const onMakeCampfire = () => {
      if (this.dialogueOpen || this.transitioning) return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path Dunning',
        portrait: 'path',
        speakerTone: 'path',
        body: '"The air down here is too damp and tight for a campfire, Cutlass. Let\'s climb back out to the open fields if we need to rest by the flames!"',
        actions: [
          {
            label: 'Keep Exploring',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
    };

    const onUnstuck = () => {
      let safe = { x: startX, y: startY };
      let found = false;
      for (let r = 20; r <= 280 && !found; r += 24) {
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI * 2) / 16;
          const cx = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * r, WALL_MARGIN_X + 12, this.floorW - WALL_MARGIN_X - 12);
          const cy = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * r, WALL_MARGIN_TOP + 12, this.floorH - WALL_MARGIN_BOTTOM - 12);
          if (!this.collidesWithWall(cx, cy, 26)) {
            safe = { x: cx, y: cy };
            found = true;
            break;
          }
        }
      }
      this.moveTarget = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(safe.x, safe.y).setDepth(safe.y);
      this.playerShadow.setPosition(safe.x, safe.y - 2).setDepth(safe.y - 1);
      this.companion.setPosition(safe.x - 32, safe.y + 8).setDepth(safe.y + 8);
      this.companionShadow.setPosition(safe.x - 32, safe.y + 6).setDepth(safe.y + 7);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(safe.x + 32, safe.y + 8).setDepth(safe.y + 8);
        this.sullivanShadow.setPosition(safe.x + 32, safe.y + 6).setDepth(safe.y + 7);
      }
      this.pathTrail = [{ x: safe.x, y: safe.y }];
      const toast = this.add
        .text(safe.x, safe.y - 102, 'Moved to nearest safe spot', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#fff6d6',
          backgroundColor: 'rgba(24, 20, 32, 0.9)',
          padding: { x: 12, y: 5 },
          stroke: '#100e18',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(4900);
      this.tweens.add({
        targets: toast,
        y: toast.y - 16,
        duration: 420,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: toast,
        y: toast.y - 34,
        alpha: 0,
        delay: 2600,
        duration: 850,
        ease: 'Quad.easeIn',
        onComplete: () => toast.destroy(),
      });
    };

    gameEvents.on('ui:dialogue-state', onDialogueState);
    gameEvents.on('ui:make-campfire', onMakeCampfire);
    gameEvents.on('ui:unstuck-player', onUnstuck);

    // Register live floor data for the in-dungeon M map
    gameStore.activeDungeonMap = {
      dungeonId: this.dungeonId,
      dungeonName: this.dungeonDef.name,
      floorIndex: this.floorIndex,
      totalFloors: this.dungeonDef.floors.length,
      floorW: this.floorW,
      floorH: this.floorH,
      marginX: WALL_MARGIN_X,
      marginTop: WALL_MARGIN_TOP,
      marginBottom: WALL_MARGIN_BOTTOM,
      walls: this.walls,
      playerX: this.player.x,
      playerY: this.player.y,
      upStairs: {
        x: arch.upStairs.x,
        y: arch.upStairs.y,
        label: this.floorIndex === 0 ? 'Exit Door' : 'Stairs Up',
      },
      downStairs: !isFinalFloor
        ? { x: arch.downStairs.x, y: arch.downStairs.y, label: 'Stairs Down' }
        : null,
      chests: arch.chests.map((c) => ({ id: c.id, x: c.x, y: c.y })),
      bossPos: isFinalFloor && floor.boss ? { x: arch.bossPos.x, y: arch.bossPos.y } : null,
      bossDefeated: () => (floor.boss ? gameStore.defeatedSpawnIds.has(floor.boss.id) : true),
    };
    gameStore.revealDungeonMapAround(
      this.dungeonId,
      this.floorIndex,
      this.player.x,
      this.player.y,
      this.floorW,
      this.floorH,
      340
    );

    this.events.once('shutdown', () => {
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:make-campfire', onMakeCampfire);
      gameEvents.off('ui:unstuck-player', onUnstuck);
      if (
        gameStore.activeDungeonMap &&
        gameStore.activeDungeonMap.dungeonId === this.dungeonId &&
        gameStore.activeDungeonMap.floorIndex === this.floorIndex
      ) {
        gameStore.activeDungeonMap = null;
      }
      audioManager.setMausoleumMode(false);
    });

    audioManager.setMausoleumMode(this.dungeonId === 'whispering_mausoleum');
    audioManager.playBgm('dungeon');
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    // Post-battle tragic revelation after defeating the Fog-Crowned Reaver
    if (
      this.dungeonId === 'reaver_sanctum' &&
      isFinalFloor &&
      gameStore.quest.reaverSlain &&
      !gameStore.seenStoryBeats.has('reaver_post_battle_truth')
    ) {
      gameStore.seenStoryBeats.add('reaver_post_battle_truth');
      void gameStore.saveNow();
      this.time.delayedCall(380, () => {
        if (this.transitioning || this.dialogueOpen) return;
        audioManager.playBgm('sullivan');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Sullivan • After the Mist Clears',
          portrait: 'sullivan',
          speakerTone: 'sullivan',
          body:
            'As the last violet wisps dissolve above the fractured altar, silence settles over the Fog-Crowned Sanctum. Sullivan remains kneeling beside the fading indigo embers, his head bowed.\n\n' +
            '"Rest now, Cassian..." Sullivan whispers, his voice barely steady. "I wish we could have reached you before the darkness took everything you were. At least the torment is finally over."\n\n' +
            'Path\'s breath catches softly, and Brent lowers his rapier in quiet respect.\n\n' +
            'Sullivan gazes down at his own trembling gloved hands, his brows drawing tight with sobering realization: "The heavy mist gripping the moors outside should clear now that Cassian is at peace—yet do not be misled. Cassian was never the cause of the Crimson Dusk. Someone else, far more powerful, is behind that scarlet sky... and every time it returns, I cannot stop fearing that one day I will end up trapped in agony just like him."',
          actions: [
            {
              label: '"You won\'t face Crimson Dusk alone, Sullivan—we\'ll never let that happen to you."',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent & Path • Oath in the Sanctum',
                  portrait: 'trio',
                  speakerTone: 'path',
                  body:
                    'Brent steps forward firmly, resting a hand on Sullivan\'s shoulder: "You gave your friend peace when no one else could, Sullivan. And hear me now—Path and I aren\'t going to let Crimson Dusk trap you like that. Not ever."\n\n' +
                    'Path nods gently, his oak staff casting a warm golden glow over all three of them: "You\'re not walking in the dark anymore, Sullivan. Whatever it takes to break Crimson Dusk\'s hold, we\'ll find it together."\n\n' +
                    'Sullivan rises slowly, steady and grateful: "...Thank you, my friends. Truly."\n\n' +
                    'Path smiles softly, glancing back toward the stairwell: "Come on, you two—let\'s head back to Briarhollow Village for a warm hearth and a real rest. We\'ve all earned it."',
                  actions: [
                    {
                      label: 'Head Back to Briarhollow',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        audioManager.playBgm('dungeon');
                        gameStore.emitHudUpdate();
                        gameEvents.emit('ui:close-dialogue');
                      },
                    },
                  ],
                } as DialoguePayload);
              },
            },
          ],
        } as DialoguePayload);
      });
    } else if (!this.spawnOverride && this.spawnAt === 'up') {
      // Party-aware travelling commentary when entering a dungeon or descending to deeper floors
      const beatKey = `dungeon_enter_${this.dungeonId}_f${this.floorIndex}`;
      const entries = DUNGEON_ENTRY_COMMENTARY[this.dungeonId];
      const entry = entries?.[this.floorIndex] ?? entries?.[entries.length - 1];
      if (entry && !gameStore.seenStoryBeats.has(beatKey)) {
        gameStore.seenStoryBeats.add(beatKey);
        void gameStore.saveNow();
        const isTrio = gameStore.quest.sullivanJoined;
        const script = isTrio ? entry.trio : entry.duo;
        this.time.delayedCall(340, () => {
          if (this.transitioning || this.dialogueOpen) return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: script.speaker,
            portrait: this.dungeonId === 'reaver_sanctum' && isTrio ? 'sullivan' : isTrio ? 'trio' : 'duo',
            speakerTone: isTrio ? 'sullivan' : 'path',
            body: script.body,
            actions: [
              {
                label: 'Press Deeper',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        });
      }
    }
  }

  private spawnFloorEnemy(
    sp: { id: string; kind: EnemyKind; x: number; y: number; patrolRadius: number },
    fadeIn = false
  ): void {
    const tmpl = ENEMY_TEMPLATES[sp.kind];
    const scaledPos = this.nudgeOutOfWalls(
      Math.round((sp.x / 1500) * this.floorW),
      Math.round((sp.y / 1060) * this.floorH)
    );
    const shadow = this.add
      .image(scaledPos.x, scaledPos.y - 2, 'ground_shadow')
      .setScale(0.68, 0.58)
      .setAlpha(fadeIn ? 0 : 1)
      .setDepth(scaledPos.y - 1);
    const spr = this.add
      .sprite(scaledPos.x, scaledPos.y, tmpl.spriteKey)
      .setOrigin(0.5, 0.92)
      .setScale(0.28)
      .setAlpha(fadeIn ? 0 : 1)
      .setDepth(scaledPos.y);
    if (fadeIn) {
      this.tweens.add({ targets: [spr, shadow], alpha: 1, duration: 750, ease: 'Sine.easeOut' });
    }
    this.enemies.push({
      id: sp.id,
      kind: sp.kind,
      sprite: spr,
      shadow,
      homeX: scaledPos.x,
      homeY: scaledPos.y,
      patrolRadius: Math.min(sp.patrolRadius, 64),
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      isBoss: false,
    });
  }

  private addWorldTag(x: number, y: number, label: string): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, label, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f4ebd4',
        backgroundColor: 'rgba(20, 24, 34, 0.84)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(this.floorH + 60);
  }

  private transitionToFloor(nextFloorIndex: number, spawnAt: 'up' | 'down'): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(220, 12, 15, 22);
    this.time.delayedCall(230, () => {
      this.scene.restart({
        dungeonId: this.dungeonId,
        floorIndex: nextFloorIndex,
        spawnAt,
        encounterCooldown: 0.9,
      });
    });
  }

  private exitToOverworld(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.setMausoleumMode(false);
    gameEvents.emit('ui:exterior-loading-start');
    if (this.dungeonDef.returnScene === 'SouthernRoadScene') {
      gameStore.southRoadPos = { x: this.dungeonDef.x, y: this.dungeonDef.y + 125 };
      this.cameras.main.fadeOut(220, 12, 15, 22);
      this.time.delayedCall(230, () => {
        this.scene.start('SouthernRoadScene', {
          spawnPos: { x: this.dungeonDef.x, y: this.dungeonDef.y + 125 },
          facing: 'down',
          encounterCooldown: 1.5,
        });
      });
      return;
    }
    gameStore.playerPos = { x: this.dungeonDef.x, y: this.dungeonDef.y + 85 };
    this.cameras.main.fadeOut(220, 12, 15, 22);
    this.time.delayedCall(230, () => {
      audioManager.playBgm('explore');
      this.scene.start('OverworldScene', { encounterCooldown: 1.5 });
    });
  }

  private startDungeonBattle(enemy: DungeonEnemyActor): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('encounter');

    const launch = () => {
      this.cameras.main.fadeOut(240, 12, 15, 22);
      this.time.delayedCall(250, () => {
        this.scene.start('BattleScene', {
          enemyKind: enemy.kind,
          spawnId: enemy.id,
          inDungeon: true,
          returnDungeon: {
            dungeonId: this.dungeonId,
            floorIndex: this.floorIndex,
            playerX: Math.round(this.player.x),
            playerY: Math.round(this.player.y),
          },
        });
      });
    };

    if (enemy.isBoss && enemy.introLine) {
      const tmpl = ENEMY_TEMPLATES[enemy.kind];
      const isSanctumBoss = enemy.kind === 'reaver';
      this.dialogueOpen = true;
      gameEvents.emit('ui:show-dialogue', {
        speaker: isSanctumBoss ? 'Sullivan' : `${tmpl.name} • Floor Boss`,
        portrait: isSanctumBoss ? 'sullivan' : gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: isSanctumBoss ? 'sullivan' : 'brent',
        body: enemy.introLine,
        actions: [
          {
            label: 'Draw Weapons!',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              launch();
            },
          },
        ],
      } as DialoguePayload);
    } else {
      launch();
    }
  }

  private resolveFacing(
    vx: number,
    vy: number,
    current: 'left' | 'right' | 'up' | 'down',
    threshold: number
  ): 'left' | 'right' | 'up' | 'down' {
    if (Math.abs(vy) > Math.abs(vx) * 1.15 && Math.abs(vy) > threshold) {
      return vy < 0 ? 'up' : 'down';
    }
    if (Math.abs(vx) > threshold) {
      return vx > 0 ? 'right' : 'left';
    }
    return current;
  }

  private applyCharacterFacing(
    sprite: Phaser.GameObjects.Sprite,
    isBrent: boolean,
    dir: 'left' | 'right' | 'up' | 'down',
    moving: boolean,
    baseScale: number,
    running = false
  ): void {
    const isSprinting = moving && running;
    if (gameStore.isLlewPartyActive()) {
      const bro = gameStore.isPembertonAbsent() ? (isBrent ? 'orion' : 'hawke') : isBrent ? 'pemberton' : 'orion';
      const targetH = bro === 'orion' ? 124 : 118;
      const applyBroScale = () => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setScale(targetH / Math.max(1, fh));
      };
      sprite.setAngle(0);
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const animKey = isSprinting ? `${bro}-run` : `${bro}-walk`;
        if (moving && this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale();
          return;
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (this.textures.exists(bro) && sprite.texture.key !== bro) sprite.setTexture(bro);
        applyBroScale();
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const animKey = isSprinting
          ? dir === 'up'
            ? `${bro}-run-up`
            : `${bro}-run-down`
          : dir === 'up'
            ? `${bro}-walk-up`
            : `${bro}-walk-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale();
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up' ? `${bro}_back` : `${bro}_front`;
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyBroScale();
      return;
    }
    const scaleX = isBrent ? baseScale : baseScale * 0.86;
    sprite.setAngle(0);
    if (isBrent) {
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(dir, moving, isSprinting, feathered);
      const comp = getPartyAnimScaleComp(poseKey);
      sprite.setFlipX(false);
      sprite.setScale(scaleX * comp, baseScale * comp);
      if (moving) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== poseKey) {
          sprite.play(poseKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== poseKey && this.textures.exists(poseKey)) sprite.setTexture(poseKey);
      }
      return;
    }
    if (dir === 'left' || dir === 'right') {
      if (moving) {
        const animKey = isBrent
          ? isSprinting
            ? 'brent-run'
            : 'brent-walk'
          : dir === 'left'
            ? isSprinting && this.anims.exists('path-run-west')
              ? 'path-run-west'
              : !isSprinting && this.anims.exists('path-walk-west')
                ? 'path-walk-west'
                : isSprinting
                  ? 'path-run'
                  : 'path-walk'
            : isSprinting
              ? 'path-run'
              : 'path-walk';
        const flip = dir === 'left' && (isBrent || (animKey !== 'path-run-west' && animKey !== 'path-walk-west'));
        const comp = isBrent ? 1 : getPartyAnimScaleComp(animKey);
        sprite.setFlipX(flip);
        sprite.setScale(scaleX * comp, baseScale * comp);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey = isBrent
          ? 'brent'
          : dir === 'left' && this.textures.exists('path_stand_west')
            ? 'path_stand_west'
            : 'path_dunning';
        const flip = dir === 'left' && (isBrent || idleKey !== 'path_stand_west');
        const comp = isBrent ? 1 : getPartyAnimScaleComp(idleKey);
        sprite.setFlipX(flip);
        sprite.setScale(scaleX * comp, baseScale * comp);
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      }
      return;
    }

    sprite.setFlipX(false);
    if (moving) {
      const animKey = isBrent
        ? dir === 'up'
          ? isSprinting
            ? 'brent-run-up'
            : 'brent-walk-up'
          : isSprinting
            ? 'brent-run-down'
            : 'brent-walk-down'
        : dir === 'up'
          ? isSprinting
            ? 'path-run-up'
            : 'path-walk-up'
          : isSprinting
            ? 'path-run-down'
            : 'path-walk-down';
      const comp = isBrent ? 1 : getPartyAnimScaleComp(animKey);
      sprite.setScale(scaleX * comp, baseScale * comp);
      if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
        sprite.play(animKey);
      }
    } else {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = isBrent
        ? dir === 'up'
          ? 'brent_back'
          : 'brent_front'
        : dir === 'up'
          ? 'path_back'
          : 'path_front';
      const comp = isBrent ? 1 : getPartyAnimScaleComp(idleKey);
      sprite.setScale(scaleX * comp, baseScale * comp);
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    }
  }

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    if (this.encounterCooldown > 0) {
      this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    }

    for (const tg of this.torchGlows) {
      tg.sprite.setAlpha(0.45 + 0.16 * Math.sin(this.elapsed * 4.2 + tg.phase));
    }
    for (const f of this.fogWisps) {
      f.sprite.x += f.speed * dt;
      f.sprite.y = f.baseY + Math.sin(this.elapsed * 0.7 + f.phase) * 8;
      if (f.sprite.x > this.floorW + 180) f.sprite.x = -180;
    }

    if (this.dialogueOpen || this.transitioning) {
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false);
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false);
      return;
    }

    // Periodic slow dungeon enemy respawn check (every 4s; enemies only respawn after 3 min & far from player)
    this.respawnCheckAccum += dt;
    if (this.respawnCheckAccum >= 4.0) {
      this.respawnCheckAccum = 0;
      const floor = this.dungeonDef.floors[this.floorIndex];
      for (const sp of floor.spawns) {
        if (this.enemies.some((e) => e.id === sp.id)) continue;
        if (gameStore.isDungeonSpawnDefeated(sp.id)) continue;
        const approxX = Math.round((sp.x / 1500) * this.floorW);
        const approxY = Math.round((sp.y / 1060) * this.floorH);
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, approxX, approxY) < 440) continue;
        this.spawnFloorEnemy(sp, true);
      }
    }

    let vx = 0;
    let vy = 0;
    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld());
    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;

      if (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) {
        const nearby = this.interactives.find(
          (pt) => Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y) <= pt.radius + 32
        );
        if (nearby) {
          nearby.onInteract();
          return;
        }
      }
    }

    const speed = isRunning ? 380 : 245;
    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 10) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
        if (this.pendingInteract) {
          const act = this.pendingInteract;
          this.pendingInteract = null;
          act.onInteract();
          return;
        }
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    const moving = Math.hypot(vx, vy) > 4;
    if (moving) {
      const tryX = Phaser.Math.Clamp(this.player.x + vx * dt, WALL_MARGIN_X, this.floorW - WALL_MARGIN_X);
      const tryY = Phaser.Math.Clamp(this.player.y + vy * dt, WALL_MARGIN_TOP, this.floorH - WALL_MARGIN_BOTTOM);
      if (!this.collidesWithWall(tryX, this.player.y, 26)) {
        this.player.x = tryX;
      }
      if (!this.collidesWithWall(this.player.x, tryY, 26)) {
        this.player.y = tryY;
      }
      this.playerFacing = this.resolveFacing(vx, vy, this.playerFacing, 12);
      if (this.playerFacing === 'left' || this.playerFacing === 'right') {
        this.facingRight = this.playerFacing === 'right';
      }
    }
    this.applyCharacterFacing(this.player, true, this.playerFacing, moving, 0.36, isRunning);
    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
    if (gameStore.activeDungeonMap) {
      gameStore.activeDungeonMap.playerX = this.player.x;
      gameStore.activeDungeonMap.playerY = this.player.y;
      if (moving) {
        gameStore.revealDungeonMapAround(
          this.dungeonId,
          this.floorIndex,
          this.player.x,
          this.player.y,
          this.floorW,
          this.floorH,
          320
        );
      }
    }

    // Companion follow
    const last = this.pathTrail[this.pathTrail.length - 1];
    if (!last || Phaser.Math.Distance.Between(last.x, last.y, this.player.x, this.player.y) > 8) {
      this.pathTrail.push({ x: this.player.x, y: this.player.y });
      if (this.pathTrail.length > 76) this.pathTrail.shift();
    }
    let followTarget = { x: this.player.x + (this.facingRight ? -58 : 58), y: this.player.y + 10 };
    let accum = 0;
    for (let i = this.pathTrail.length - 1; i > 0; i--) {
      accum += Phaser.Math.Distance.Between(this.pathTrail[i].x, this.pathTrail[i].y, this.pathTrail[i - 1].x, this.pathTrail[i - 1].y);
      if (accum >= 62) {
        followTarget = this.pathTrail[i - 1];
        break;
      }
    }
    const cdx = followTarget.x - this.companion.x;
    const cdy = followTarget.y - this.companion.y;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist > 14) {
      const step = Math.min(cdist, (isRunning ? 365 : 235) * dt);
      const mvX = (cdx / cdist) * step;
      const mvY = (cdy / cdist) * step;
      this.companion.x = Phaser.Math.Clamp(this.companion.x + mvX, WALL_MARGIN_X, this.floorW - WALL_MARGIN_X);
      this.companion.y = Phaser.Math.Clamp(this.companion.y + mvY, WALL_MARGIN_TOP, this.floorH - WALL_MARGIN_BOTTOM);
      this.companionFacing = this.resolveFacing(mvX, mvY, this.companionFacing, 0.35);
      if (this.companionFacing === 'left' || this.companionFacing === 'right') {
        this.companionFacingRight = this.companionFacing === 'right';
      }
      this.applyCharacterFacing(this.companion, false, this.companionFacing, true, 0.37, isRunning);
    } else {
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false);
    }
    this.companion.setDepth(this.companion.y);
    this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
    this.mStoryFollowers?.update(
      dt,
      this.pathTrail,
      { x: this.companion.x, y: this.companion.y },
      this.playerFacing,
      isRunning,
      false
    );

    if (this.sullivanSprite && this.sullivanShadow) {
      const sTargetX = this.companion.x + (this.companionFacingRight ? -84 : 84);
      const sTargetY = this.companion.y + 14;
      const sdx = sTargetX - this.sullivanSprite.x;
      const sdy = sTargetY - this.sullivanSprite.y;
      const sdist = Math.hypot(sdx, sdy);
      const baseScale = 0.24;
      const movingSul = sdist > 14 && sdist <= 240;
      const sulSprint = movingSul && isRunning;
      if (sdist > 240) {
        this.sullivanSprite.x = Phaser.Math.Clamp(sTargetX, WALL_MARGIN_X, this.floorW - WALL_MARGIN_X);
        this.sullivanSprite.y = Phaser.Math.Clamp(sTargetY, WALL_MARGIN_TOP, this.floorH - WALL_MARGIN_BOTTOM);
      } else if (movingSul) {
        const step = Math.min(sdist, (isRunning ? 360 : 230) * dt);
        const mvX = (sdx / sdist) * step;
        const mvY = (sdy / sdist) * step;
        this.sullivanSprite.x = Phaser.Math.Clamp(this.sullivanSprite.x + mvX, WALL_MARGIN_X, this.floorW - WALL_MARGIN_X);
        this.sullivanSprite.y = Phaser.Math.Clamp(this.sullivanSprite.y + mvY, WALL_MARGIN_TOP, this.floorH - WALL_MARGIN_BOTTOM);
        this.sullivanFacing = this.resolveFacing(mvX, mvY, this.sullivanFacing, 0.35);
      }
      this.sullivanSprite.setAngle(0);
      if (gameStore.isLlewPartyActive()) {
        const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
        this.sullivanSprite.clearTint();
        this.sullivanSprite.setOrigin(0.5, 0.92);
        const targetH = 104;
        const applyHawkeScale = () => {
          const fh = this.sullivanSprite?.frame?.realHeight || this.sullivanSprite?.frame?.height || 512;
          this.sullivanSprite?.setScale(targetH / Math.max(1, fh));
        };
        if (this.sullivanFacing === 'left' || this.sullivanFacing === 'right') {
          this.sullivanSprite.setFlipX(this.sullivanFacing === 'left');
          const animKey = hawkeTravel
            ? sulSprint ? 'hawke-travel-run' : 'hawke-travel-walk'
            : sulSprint ? 'hawke-run' : 'hawke-walk';
          if (movingSul && this.anims.exists(animKey)) {
            if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
              this.sullivanSprite.play(animKey);
            }
            applyHawkeScale();
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            const idleSide = hawkeTravel ? 'hawke_travel' : 'hawke';
            if (this.textures.exists(idleSide) && this.sullivanSprite.texture.key !== idleSide) {
              this.sullivanSprite.setTexture(idleSide);
            }
            this.sullivanSprite.setFlipX(this.sullivanFacing === 'right');
            applyHawkeScale();
          }
        } else {
          this.sullivanSprite.setFlipX(false);
          const verb = sulSprint ? 'run' : 'walk';
          const animKey = hawkeTravel
            ? this.sullivanFacing === 'up' ? `hawke-travel-${verb}-up` : `hawke-travel-${verb}-down`
            : this.sullivanFacing === 'up' ? `hawke-${verb}-up` : `hawke-${verb}-down`;
          if (movingSul && this.anims.exists(animKey)) {
            if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
              this.sullivanSprite.play(animKey);
            }
            applyHawkeScale();
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            const idleKey = this.sullivanFacing === 'up'
              ? hawkeTravel ? 'hawke_travel_back' : 'hawke_back'
              : hawkeTravel ? 'hawke_travel_front' : 'hawke_front';
            if (this.textures.exists(idleKey) && this.sullivanSprite.texture.key !== idleKey) {
              this.sullivanSprite.setTexture(idleKey);
            }
            applyHawkeScale();
          }
        }
      } else if (gameStore.isSullivanForcedVeiled()) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
        const pulseScale = baseScale * (1 + pulse * 0.025);
        this.sullivanSprite.setTint(
          Phaser.Display.Color.GetColor(225 + Math.round(pulse * 30), 232 + Math.round(pulse * 23), 255)
        );
        if (this.sullivanFacing === 'left' || this.sullivanFacing === 'right') {
          this.sullivanSprite.setFlipX(this.sullivanFacing === 'left');
          this.sullivanSprite.setScale(pulseScale, pulseScale);
          if (movingSul) {
            const animKey =
              sulSprint && this.anims.exists('companion3-empowered-run')
                ? 'companion3-empowered-run'
                : 'sullivan-veiled-walk';
            if (this.anims.exists(animKey)) {
              if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
                this.sullivanSprite.play(animKey);
              }
            }
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            if (this.sullivanSprite.texture.key !== 'sullivan_veiled') this.sullivanSprite.setTexture('sullivan_veiled');
          }
        } else {
          this.sullivanSprite.setFlipX(false);
          this.sullivanSprite.setScale(pulseScale, pulseScale);
          if (movingSul) {
            const runKey =
              this.sullivanFacing === 'up' ? 'companion3-empowered-run-up' : 'companion3-empowered-run-down';
            const walkKey = this.sullivanFacing === 'up' ? 'sullivan-veiled-walk-up' : 'sullivan-veiled-walk-down';
            const animKey = sulSprint && this.anims.exists(runKey) ? runKey : walkKey;
            if (this.anims.exists(animKey)) {
              if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
                this.sullivanSprite.play(animKey);
              }
            }
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            const idleKey =
              this.sullivanFacing === 'up' && this.textures.exists('sullivan_veiled_back')
                ? 'sullivan_veiled_back'
                : this.sullivanFacing === 'down' && this.textures.exists('sullivan_veiled_front')
                  ? 'sullivan_veiled_front'
                  : 'sullivan_veiled';
            if (this.sullivanSprite.texture.key !== idleKey) this.sullivanSprite.setTexture(idleKey);
          }
        }
      } else {
        this.sullivanSprite.clearTint();
        if (this.sullivanFacing === 'left' || this.sullivanFacing === 'right') {
          this.sullivanSprite.setFlipX(this.sullivanFacing === 'left');
          this.sullivanSprite.setScale(baseScale, baseScale);
          if (movingSul) {
            const animKey = sulSprint ? 'sullivan-run' : 'sullivan-walk';
            if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
              this.sullivanSprite.play(animKey);
            }
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            if (this.sullivanSprite.texture.key !== 'sullivan') this.sullivanSprite.setTexture('sullivan');
          }
        } else {
          this.sullivanSprite.setFlipX(false);
          const vScale = this.sullivanFacing === 'up' ? baseScale * 1.19 : baseScale;
          this.sullivanSprite.setScale(vScale, vScale);
          if (movingSul) {
            const animKey =
              this.sullivanFacing === 'up'
                ? sulSprint
                  ? 'sullivan-run-up'
                  : 'sullivan-walk-up'
                : sulSprint
                  ? 'sullivan-run-down'
                  : 'sullivan-walk-down';
            if (!this.sullivanSprite.anims.isPlaying || this.sullivanSprite.anims.currentAnim?.key !== animKey) {
              this.sullivanSprite.play(animKey);
            }
          } else {
            if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
            const idleKey = this.sullivanFacing === 'up' ? 'sullivan_back' : 'sullivan_front';
            if (this.sullivanSprite.texture.key !== idleKey) this.sullivanSprite.setTexture(idleKey);
          }
        }
      }
      this.sullivanSprite.setDepth(this.sullivanSprite.y);
      this.sullivanShadow.setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2).setDepth(this.sullivanSprite.y - 1);
    }

    // Patrol & aggressive aggro pursuit for dungeon enemies
    for (const e of this.enemies) {
      if (e.patrolRadius > 0) {
        const dxP = this.player.x - e.sprite.x;
        const dyP = this.player.y - e.sprite.y;
        const distToPlayer = Math.hypot(dxP, dyP);
        const distFromHome = Math.hypot(e.sprite.x - e.homeX, e.sprite.y - e.homeY);
        const aggroRadius = 340;
        const maxLeash = Math.max(420, e.patrolRadius + 300);

        if (this.encounterCooldown <= 0 && distToPlayer < aggroRadius && distFromHome < maxLeash && distToPlayer > 6) {
          const chaseSpeed = 158;
          const stepX = (dxP / distToPlayer) * chaseSpeed * dt;
          const stepY = (dyP / distToPlayer) * chaseSpeed * dt;
          const tryX = Phaser.Math.Clamp(e.sprite.x + stepX, WALL_MARGIN_X, this.floorW - WALL_MARGIN_X);
          const tryY = Phaser.Math.Clamp(e.sprite.y + stepY, WALL_MARGIN_TOP, this.floorH - WALL_MARGIN_BOTTOM);
          if (!this.collidesWithWall(tryX, e.sprite.y, 22)) e.sprite.x = tryX;
          if (!this.collidesWithWall(e.sprite.x, tryY, 22)) e.sprite.y = tryY;
          e.sprite.setFlipX(dxP > 0);
        } else {
          const ang = this.elapsed * 0.85 + e.phase;
          const targetX = e.homeX + Math.cos(ang) * e.patrolRadius;
          const targetY = e.homeY + Math.sin(ang * 1.2) * (e.patrolRadius * 0.45);
          const pdx = targetX - e.sprite.x;
          const pdy = targetY - e.sprite.y;
          const pdist = Math.hypot(pdx, pdy);
          if (pdist > 4) {
            const retStep = Math.min(pdist, 125 * dt);
            e.sprite.x += (pdx / pdist) * retStep;
            e.sprite.y += (pdy / pdist) * retStep;
            e.sprite.setFlipX(pdx > 0);
          }
        }
      } else {
        // Gentle hover for floating boss
        if (e.kind === 'hollow_archivist' || e.kind === 'reaver') {
          e.sprite.y = e.homeY + Math.sin(this.elapsed * 2.2) * 5;
        }
      }
      e.sprite.setDepth(e.sprite.y);
      e.shadow.setPosition(e.sprite.x, e.sprite.y - 2).setDepth(e.sprite.y - 1);

      if (this.encounterCooldown <= 0) {
        const triggerDist = e.isBoss ? 86 : 58;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, e.sprite.x, e.sprite.y) <= triggerDist) {
          this.startDungeonBattle(e);
          return;
        }
      }
    }

    // Nearby interactive prompt + Haunted Manor-style proximity highlight ring & [E] badge
    const near = this.interactives.find(
      (pt) => Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y) <= pt.radius + 26
    );
    if (near && this.interactHighlightRing && this.interactHighlightTag) {
      const pulse = 1 + 0.08 * Math.sin(this.elapsed * 5.2);
      this.interactHighlightRing.setPosition(near.x, near.y - 12).setScale(pulse).setVisible(true);
      this.interactHighlightTag
        .setPosition(near.x, near.y - 44)
        .setText(`[E] ${near.label}`)
        .setVisible(true);
    } else if (this.interactHighlightRing && this.interactHighlightTag) {
      this.interactHighlightRing.setVisible(false);
      this.interactHighlightTag.setVisible(false);
    }
    gameEvents.emit(
      'hud:prompt',
      near
        ? `Press E / Space or Click: ${near.label}`
        : `${this.dungeonDef.name} (Floor ${this.floorIndex + 1}/${this.dungeonDef.floors.length}) • C / Esc: Party Menu • Q: Quest Log`
    );
  }
}
