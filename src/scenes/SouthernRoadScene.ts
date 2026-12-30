import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { MStoryFollowersController } from '../mStoryFollowers';
import { openWardCompassMiniGame } from '../wardCompassMiniGame';
import {
  ADVANCED_JOBS,
  CAMPFIRE_CHATS,
  LLEW_CAMPFIRE_CHATS,
  LLEW_NO_PEM_CAMPFIRE_CHATS,
  MERGED_CAMPFIRE_CHATS,
  CAMPFIRE_RECIPES,
  CRIMSON_DUSK_DURATION_SECONDS,
  ENEMY_TEMPLATES,
  EQUIPMENT_ITEMS,
  HUNTER_WARD_ARTS,
  LLEW_PARTY_SKILL_UNLOCKS,
  LLEW_SKILL_ORDER,
  OAKBREAKER_UPGRADES,
  PATH_CORE_SKILL_UNLOCKS,
  SILVER_LUNGE_UPGRADES,
  SOUTH_COBBLE_GATE_X,
  SOUTH_WORLD_HEIGHT,
  SOUTH_WORLD_MAX_X,
  SOUTH_WORLD_MIN_X,
  SOUTH_WORLD_SPAN_X,
  SOUTHERN_ROAD_QUEST_COORDS,
  getSouthernBoundsAtY,
} from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { openUnderwaterFishingMiniGame } from '../fishingMiniGame';
import {
  getHorseScaleForHeight,
  getLlewScaleForHeight,
  getNickScaleForHeight,
  getPartyAnimScaleComp,
  LLEW_MOUNTED_SCALE_MULT,
  resolveBrentPoseKey,
  UNMOUNTED_LLEW_HORSE_SCALE_MULT,
} from '../spriteScale';
import {
  getMountedHorseAnchorOffset,
  getMountedHorseScaleMult,
  getMountedRiderSeatOriginY,
  resolveMountedRiderId,
  type MountedRiderId,
} from '../mountedConfig';
import { gameStore } from '../state';
import type { DialoguePayload, EnemyKind, FacingDirection, TamedMountData } from '../types';
import { generateRandomWildHorse, getHorseCoatVisuals } from '../wildHorses';

// Widened organic landmass (x: -3200..11600, span 14,800px; y: 0..32,000px)
const WORLD_H = SOUTH_WORLD_HEIGHT;
const NORTH_GATE_X = 4200;
const NORTH_GATE_Y = 210;
const NORTH_GATE_HALF_W = 156;
const SOUTH_GATE_Y = WORLD_H - 210;
const SOUTH_GATE_HALF_W = 160;
const EAST_BRANCH_Y = 29400;
const EAST_BRANCH_HALF_H = 148;
const NORTH_EAST_ESTATE_Y = 1400;
const NORTH_EAST_ESTATE_HALF_H = 148;
const HUNTER_CAMP_Y = 16150;
const CRIMSON_DUSK_CYCLE_SECONDS = 240;

type WeatherMode = 'clear_breeze' | 'rolling_mist' | 'light_rainfall' | 'valley_fog' | 'thunderstorm';

interface RoadInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface RoadBlocker {
  x: number;
  y: number;
  r: number;
}

interface BridgeRect {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  angle: number;
}

interface RiverSample {
  x: number;
  y: number;
  nx: number;
  ny: number;
  halfW: number;
}

interface RoamingBeast {
  id: string;
  kind: EnemyKind;
  baseKind: EnemyKind;
  baseTex: string;
  baseAnimKey: string;
  baseScale: number;
  baseSpeed: number;
  isDuskTransformed: boolean;
  level: number;
  homeX: number;
  homeY: number;
  patrolRadius: number;
  patrolSpeed: number;
  angle: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Text;
  scale: number;
  animKey: string;
}

interface SkyBird {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  age: number;
  life: number;
  maxAlpha: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
}

interface WeatherFogVeil {
  sprite: Phaser.GameObjects.Image;
  speedX: number;
  speedY: number;
  baseAlpha: number;
  phase: number;
}

// Organic winding north-to-south cobblestone road sweeping across the width of the map
const ROAD_POINTS: Array<{ x: number; y: number }> = [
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
  { x: 4200, y: WORLD_H },
];

export interface SouthernRoadInitData {
  entry?: 'north_gate' | 'homestead_east' | 'estate_east';
  spawnPos?: { x: number; y: number };
  facing?: FacingDirection;
  arrivalIntro?: boolean;
  encounterCooldown?: number;
  defeatedSpawnId?: string | null;
}

export class SouthernRoadScene extends Phaser.Scene {
  private entryMode: 'north_gate' | 'homestead_east' | 'estate_east' | null = null;
  private spawnPos = { x: NORTH_GATE_X, y: 420 };
  private initialFacing: FacingDirection = 'down';
  private arrivalIntro = false;
  private encounterCooldown = 0;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private nickSprite!: Phaser.GameObjects.Sprite;
  private nickShadow!: Phaser.GameObjects.Image;
  private nickAura!: Phaser.GameObjects.Image;
  private barleySprite!: Phaser.GameObjects.Sprite;
  private barleyShadow!: Phaser.GameObjects.Image;
  private brentMountSprite: Phaser.GameObjects.Sprite | null = null;
  private brentMountShadow: Phaser.GameObjects.Image | null = null;
  private pathMountSprite: Phaser.GameObjects.Sprite | null = null;
  private pathMountShadow: Phaser.GameObjects.Image | null = null;
  private barleyParkedPos: { x: number; y: number } | null = null;
  private whistleSequenceActive = false;
  private compWasMoving = false;
  private nickWasMoving = false;
  private barleyWasMoving = false;

  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;
  private blockers: RoadBlocker[] = [];
  private interactives: RoadInteractive[] = [];
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private riverSamples: RiverSample[][] = [];
  private bridges: BridgeRect[] = [];
  private trailSegments: Array<{ x1: number; y1: number; x2: number; y2: number; halfW: number }> = [];
  private treePositions: Array<{ x: number; y: number }> = [];
  private roamingBeasts: RoamingBeast[] = [];
  private skyBirds: SkyBird[] = [];
  private nextBirdSpawnTimer = 2.5;

  // Dynamic weather & Crimson Dusk
  private weatherMode: WeatherMode = 'clear_breeze';
  private weatherTimer = 0;
  private weatherHoldDuration = 34;
  private weatherWeights = { clear: 1, mist: 0, rain: 0, fog: 0, storm: 0 };
  private weatherTintRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashAlpha = 0;
  private lightningTimer = 6.5;
  private thunderDelayTimer = -1;
  private pendingThunderIntensity = 0.72;
  private weatherFogVeils: WeatherFogVeil[] = [];
  private rainGfx: Phaser.GameObjects.Graphics | null = null;
  private rainDrops: Array<{ x: number; y: number; len: number; speed: number }> = [];
  private crimsonOverlayRect: Phaser.GameObjects.Rectangle | null = null;
  private crimsonGlowOverlay: Phaser.GameObjects.Rectangle | null = null;
  private crimsonCycleTimer = 0;
  private crimsonHudAccum = 0;
  private duskNodes: Array<{
    id: string;
    x: number;
    y: number;
    kind: 'herb' | 'relic';
    sprite: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Image;
    gathered: boolean;
  }> = [];
  private campWardLanternGlows: Phaser.GameObjects.Image[] = [];
  private campWardActive = false;
  private echoWisps: Array<{
    sprite: Phaser.GameObjects.Image;
    vx: number;
    vy: number;
    phase: number;
    cooldown: number;
  }> = [];
  private echoWhisperCooldown = 0;
  private lastSyncedDuskState = false;
  private amberPulseCommented = false;
  private amberPulseCooldown = 0;
  private curioCartPos = { x: 5480, y: 24200 };
  private milemarkers: Array<{ id: string; label: string; x: number; y: number }> = [];
  private dunstanQuestMarker: Phaser.GameObjects.Text | null = null;
  private sanctuaryQuestMarker: Phaser.GameObjects.Text | null = null;

  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private promptBanner!: Phaser.GameObjects.Text;
  private titleBg!: Phaser.GameObjects.Rectangle;
  private titleText!: Phaser.GameObjects.Text;
  private subtitleText!: Phaser.GameObjects.Text;
  private staticCullCells: Map<string, Phaser.GameObjects.Image[]> = new Map();
  private staticCullActiveKeys: Set<string> = new Set();
  private staticCullVisibleKeys: Set<string> = new Set();
  private staticCullPrevRange: { minCx: number; maxCx: number; minCy: number; maxCy: number } | null = null;
  private staticCullShowQueue: Array<{ obj: Phaser.GameObjects.Image; key: string }> = [];
  private staticCullShowHead = 0;
  private staticCullHideQueue: Array<{ obj: Phaser.GameObjects.Image; key: string }> = [];
  private staticCullHideHead = 0;

  // Semi-transparent edge-of-screen Story Quest compass pointer
  private questCompassContainer: Phaser.GameObjects.Container | null = null;
  private questCompassArrow: Phaser.GameObjects.Graphics | null = null;
  private questCompassAlpha = 0;
  private questCompassAngle = 0;
  private questCompassX = 0;
  private questCompassY = 0;
  private questCompassInitialized = false;
  private lastDefeatedSpawnId: string | null = null;
  private scoutQuestVisuals: Phaser.GameObjects.GameObject[] = [];
  private finchCourierTimer = 0;
  private finchAnomalyVisuals: Phaser.GameObjects.GameObject[] = [];
  private finchAnomalyInteractive: RoadInteractive | null = null;

  private dialogueOpen = false;
  private transitioning = false;
  private southBlockCooldown = 0;
  private elapsed = 0;
  private stepAudioTimer = 0;
  private forestAudioAccum = 0;
  private facingRight = true;
  private playerFacing: FacingDirection = 'down';
  private companionFacing: FacingDirection = 'down';
  private nickFacing: FacingDirection = 'down';
  private barleyFacing: FacingDirection = 'down';
  private resizeHandler: (() => void) | null = null;
  private gpInteractWasDown = false;
  private hunterCampCenter = { x: 4680, y: HUNTER_CAMP_Y };
  private eastBranchEndX = 7200;
  private northEastEstateEndX = 7200;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };

  private hunterPatrols: Array<{
    id: string;
    name: string;
    portrait: DialoguePayload['portrait'];
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
    minY: number;
    maxY: number;
    dir: 1 | -1;
    speed: number;
    offsetX: number;
    phase: number;
    isFemale: boolean;
    gifted: boolean;
    line: string;
    nickLine: string;
    interactive: RoadInteractive;
  }> = [];
  private roadEventCooldown = 26;
  private static persistedCrimsonCycleTimer = 0;
  private lastRoadEventIdx = -1;
  private activeRoadEvent: {
    id: string;
    objects: Phaser.GameObjects.GameObject[];
    interactiveId: string;
    x: number;
    y: number;
    chase?: {
      runner: Phaser.GameObjects.Sprite;
      pursuer: Phaser.GameObjects.Image;
      pursuerKind: EnemyKind;
      runnerShadow: Phaser.GameObjects.Image;
      pursuerShadow: Phaser.GameObjects.Image;
      tag: Phaser.GameObjects.Text;
      interactive: RoadInteractive;
      centerX: number;
      centerY: number;
      angle: number;
      radiusX: number;
      radiusY: number;
    };
  } | null = null;

  constructor() {
    super({ key: 'SouthernRoadScene' });
  }

  public getSaveLocationSnapshot(): import('../types').SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'SouthernRoadScene',
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      facing: this.playerFacing,
      companionPos: this.companion ? { x: Math.round(this.companion.x), y: Math.round(this.companion.y) } : null,
      sullivanPos: null,
    };
  }

  public init(data?: SouthernRoadInitData): void {
    this.hunterPatrols = [];
    this.roadEventCooldown = 26;
    this.activeRoadEvent = null;
    this.entryMode = data?.entry ?? null;
    this.lastDefeatedSpawnId = data?.defeatedSpawnId ?? null;
    if (data?.defeatedSpawnId) {
      gameStore.defeatedSpawnIds.add(data.defeatedSpawnId);
    }
    this.questCompassContainer = null;
    this.questCompassArrow = null;
    this.questCompassAlpha = 0;
    this.questCompassAngle = 0;
    this.questCompassX = 0;
    this.questCompassY = 0;
    this.questCompassInitialized = false;
    this.scoutQuestVisuals = [];

    const eastEdge = getSouthernBoundsAtY(EAST_BRANCH_Y).maxX;
    this.eastBranchEndX = eastEdge;
    const northEastEdge = getSouthernBoundsAtY(NORTH_EAST_ESTATE_Y).maxX;
    this.northEastEstateEndX = northEastEdge;
    if (data?.entry === 'homestead_east') {
      this.spawnPos = { x: eastEdge - 155, y: EAST_BRANCH_Y };
      this.initialFacing = data.facing ?? 'left';
    } else if (data?.entry === 'estate_east') {
      this.spawnPos = { x: northEastEdge - 155, y: NORTH_EAST_ESTATE_Y };
      this.initialFacing = data.facing ?? 'left';
    } else if (data?.entry === 'north_gate') {
      this.spawnPos = { x: NORTH_GATE_X, y: NORTH_GATE_Y + 185 };
      this.initialFacing = data.facing ?? 'down';
    } else if (data?.spawnPos) {
      this.spawnPos = { x: data.spawnPos.x, y: data.spawnPos.y };
      this.initialFacing = data.facing ?? 'down';
    } else {
      this.spawnPos = { x: NORTH_GATE_X, y: NORTH_GATE_Y + 185 };
      this.initialFacing = data?.facing ?? 'down';
    }

    this.arrivalIntro = Boolean(data?.arrivalIntro);
    this.encounterCooldown = Math.max(0, data?.encounterCooldown ?? 1.2);
    this.dialogueOpen = false;
    this.transitioning = false;
    this.southBlockCooldown = 0;
    this.elapsed = 0;
    this.stepAudioTimer = 0;
    this.forestAudioAccum = 0;
    this.facingRight = this.initialFacing !== 'left';
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.nickFacing = this.initialFacing;
    this.barleyFacing = this.initialFacing;
    this.brentMountSprite = null;
    this.brentMountShadow = null;
    this.pathMountSprite = null;
    this.pathMountShadow = null;
    this.barleyParkedPos = null;
    this.pathTrail = [];
    this.blockers = [];
    this.interactives = [];
    this.glows = [];
    this.riverSamples = [];
    this.bridges = [];
    this.trailSegments = [];
    this.treePositions = [];
    this.roamingBeasts = [];
    this.skyBirds = [];
    this.nextBirdSpawnTimer = 2.0;
    this.weatherMode = 'clear_breeze';
    this.weatherTimer = 0;
    this.weatherHoldDuration = Phaser.Math.FloatBetween(28, 42);
    this.weatherWeights = { clear: 1, mist: 0, rain: 0, fog: 0, storm: 0 };
    this.weatherTintRect = null;
    this.lightningFlashRect = null;
    this.lightningFlashAlpha = 0;
    this.lightningTimer = Phaser.Math.FloatBetween(5.5, 9.5);
    this.thunderDelayTimer = -1;
    this.pendingThunderIntensity = 0.72;
    this.weatherFogVeils = [];
    this.rainGfx = null;
    this.rainDrops = [];
    this.crimsonOverlayRect = null;
    this.crimsonGlowOverlay = null;
    this.crimsonCycleTimer = SouthernRoadScene.persistedCrimsonCycleTimer;
    this.crimsonHudAccum = 0;
    this.duskNodes = [];
    this.campWardLanternGlows = [];
    this.campWardActive = false;
    this.echoWisps = [];
    this.echoWhisperCooldown = 0;
    this.lastSyncedDuskState = false;
    this.amberPulseCommented = false;
    this.amberPulseCooldown = 0;
    this.milemarkers = [];
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'SouthernRoadScene'], 'Loading Southern Road...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'SouthernRoadScene';
    gameEvents.emit('hud:prompt', 'Shift: Run • M: Map • C: Menu • Q: Quest Log • B: Talk • E: Interact');

    // Restart & resume the Crimson Dusk timer across both overworld maps upon arriving on the Southern Road
    if (!gameStore.seenStoryBeats.has('crimson_dusk_resumed_post_mansion')) {
      gameStore.seenStoryBeats.add('crimson_dusk_resumed_post_mansion');
      gameStore.crimsonDuskActive = false;
      gameStore.crimsonDuskTimer = 0;
      this.crimsonCycleTimer = 0;
      SouthernRoadScene.persistedCrimsonCycleTimer = 0;
      gameStore.emitCrimsonDuskHud();
      void gameStore.saveNow();
    } else if (this.entryMode === 'north_gate' || this.entryMode === 'homestead_east') {
      gameStore.emitCrimsonDuskHud();
    }

    audioManager.setForestDensity(0.24, gameStore.crimsonDuskActive);
    audioManager.playBgm(
      gameStore.crimsonDuskActive
        ? 'crimson_dusk'
        : gameStore.mounted && gameStore.hasAnyMount()
          ? 'horse_ride'
          : 'southern_road'
    );

    this.cameras.main.setBackgroundColor('#6b7f59');
    this.cameras.main.setBounds(SOUTH_WORLD_MIN_X, 0, SOUTH_WORLD_SPAN_X, WORLD_H);

    // 1. Dedicated muted sage/mossy green storybook watercolor ground texture
    const worldCenterX = SOUTH_WORLD_MIN_X + SOUTH_WORLD_SPAN_X * 0.5;
    if (this.textures.exists('southern_road_grass_tile')) {
      this.add
        .tileSprite(worldCenterX, WORLD_H * 0.5, SOUTH_WORLD_SPAN_X, WORLD_H, 'southern_road_grass_tile')
        .setDepth(-120);
    } else if (this.textures.exists('grass_tile')) {
      this.add
        .tileSprite(worldCenterX, WORLD_H * 0.5, SOUTH_WORLD_SPAN_X, WORLD_H, 'grass_tile')
        .setTint(0xd7e3be)
        .setDepth(-120);
    } else {
      this.add.rectangle(worldCenterX, WORLD_H * 0.5, SOUTH_WORLD_SPAN_X, WORLD_H, 0x768c60).setDepth(-120);
    }

    // 2. Purely visual hand-drawn storybook hill contours, elevation shading & ridge lines (ZERO collision)
    this.buildVisualHillIndicators();

    // 3. Winding north-to-south cobblestone road + eastern cobblestone branch to the homestead yard
    this.buildCobbleRoads();

    // 4. Branching dirt wagon trails leading to atmospheric POIs
    this.buildWagonTrailsAndPOIs();

    // 5. Wide winding watercolor river with flat hand-drawn log bridges
    this.buildWideRiverAndBridges();

    // 6. Mid-map Hunter Base Camp (tents, usable campfire, training dummies, supply crates & 4 voiced Hunter NPCs)
    this.buildHunterBaseCamp();

    // 6a. Missing Scout Patrol multi-step clues, cornered Scout Aldric, and Hidden Memory-Woven Sanctuary entrance
    this.buildMissingScoutAndSanctuaryQuest();

    // 6a2. Finch's Field Test — Dusk-touched anomaly near the Southern Pass (activates once courier delivers Finch's Ward-Compass)
    this.finchCourierTimer = 0;
    this.finchAnomalyVisuals = [];
    this.finchAnomalyInteractive = null;
    this.buildFinchFieldTestAnomaly();

    // 6b. Roadside Curio Cart turnout (Lv. 10-20 cursed & non-cursed relics + pettable pack mule)
    this.buildCurioCartTurnout();

    // 7. Organic map perimeter fence (matching main overworld top-down watercolor fence) with 3 gate openings
    this.buildOrganicPerimeterFence();

    // 7b. Two Lv. 11-16 South Road Vaults (Sagehollow Vault & Mossveil Catacomb) + L Story Southern Pass Barrier
    this.buildSouthRoadDungeons();
    this.buildLlewSouthPassBarrier();

    // 7b. Fast-travel Milemarkers along key Southern Road landmarks (including right near the Homestead Lane)
    this.buildFastTravelMilemarkers();

    // 8. Scarce off-road campfires & tents + rich flora (tree clusters, standing stones, brush, mushrooms)
    this.buildScarceCampsAndFlora();

    // 8b. Crimson Dusk-blooming herbs & hidden Dusk Relics in the hollows (appear during Crimson Dusk)
    this.buildCrimsonDuskNodes();

    // 8c. Glowing harvestable herbs & ingredients for cooking and alchemy (strictly clear of roads & rivers)
    this.buildHarvestableIngredients();

    // 9. All-new roaming natural beasts (Lv. 10-20 scaling: 10-12 near entrances, 17-20 in the middle)
    this.spawnRoamingBeasts();

    // 9b. Wandering Hunter patrols along the Southern Road
    this.spawnHunterPatrols();

    // 10. Party sprites
    this.buildParty();

    // 11. Dynamic weather & Crimson Dusk overlays + sky birds
    this.createWeatherAndDuskOverlays();

    // 12. HUD banners & interaction ring
    this.interactHighlightRing = this.add
      .circle(0, 0, 28, 0xffdf8e, 0.2)
      .setStrokeStyle(2.5, 0xffdf8e, 0.92)
      .setVisible(false)
      .setDepth(35000);

    this.promptBanner = this.add
      .text(640, 84, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff6dc',
        backgroundColor: 'rgba(28, 20, 13, 0.88)',
        padding: { x: 16, y: 7 },
        stroke: '#120d08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(36200)
      .setVisible(false);

    this.titleBg = this.add
      .rectangle(640, 34, 520, 52, 0x261b11, 0.84)
      .setStrokeStyle(1.5, 0xdfb972, 0.68)
      .setScrollFactor(0)
      .setDepth(36180);
    this.titleText = this.add
      .text(640, 24, 'The Southern Road — Rolling Sage Hills', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff5dc',
        stroke: '#120c08',
        strokeThickness: 2,
      })
      .setResolution(2)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(36190);
    this.subtitleText = this.add
      .text(640, 46, 'Winding cobbled highway through hilly wilds, Hunter Base Camp & the Homestead Lane', {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '12.5px',
        color: '#ebd9bc',
      })
      .setResolution(2)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(36190);

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.initStaticWorldCulling();
    this.updateLayout();
    this.resizeHandler = () => this.updateLayout();
    this.scale.on('resize', this.resizeHandler);

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
      this.input.keyboard.on('keydown-H', () => {
        if (!this.dialogueOpen && !this.transitioning) {
          this.handleWhistleForHorses();
        }
      });
    }

    this.input.on('pointerdown', () => {
      if (this.dialogueOpen || this.transitioning) return;
      audioManager.unlock();
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    const onDialogueState = (open: boolean) => {
      this.dialogueOpen = open;
    };
    const onWhistleMounts = () => {
      if (!this.dialogueOpen && !this.transitioning) {
        this.handleWhistleForHorses();
      }
    };
    const onSouthFastTravel = (spotId: string) => {
      if (gameStore.isLlewPartyActive()) return;
      const m = this.milemarkers.find((s) => s.id === spotId);
      if (!m || this.transitioning) return;
      if (!gameStore.visitedLocations.has(spotId)) {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-toast', `Explore ${m.label} on foot first before teleporting there!`);
        return;
      }
      const FAST_TRAVEL_WP_COST = 8;
      if (gameStore.companion.mp < FAST_TRAVEL_WP_COST) {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Path Dunning • Low Spirit (WP)',
          portrait: 'path',
          speakerTone: 'path',
          body:
            `Path lifts his oak staff, tracing a pale silver wayfarer's sigil—only for the runes to flicker softly.\n\n` +
            `"Sorry, Cutlass—I need ${FAST_TRAVEL_WP_COST} WP to cast the teleportation spell (I only have ${gameStore.companion.mp} WP left). Let's rest at a campfire first!"`,
          actions: [
            {
              label: "Got It — We'll Rest First",
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
              },
            },
          ],
        } as DialoguePayload);
        return;
      }

      gameStore.companion.mp = Math.max(0, gameStore.companion.mp - FAST_TRAVEL_WP_COST);
      gameStore.emitHudUpdate();

      const destX = m.x + (m.id === 'ft_north_gate' ? 185 : -45);
      const destY = m.y + 38;

      const arriveAtDest = (withBurst: boolean) => {
        this.player.setPosition(destX, destY);
        this.companion.setPosition(destX - 58, destY - 26);
        this.nickSprite.setPosition(destX - 115, destY - 42);
        this.barleySprite.setPosition(destX - 175, destY - 52);
        this.pathTrail = [{ x: destX, y: destY }];
        this.syncMountedSprites();
        gameStore.southRoadPos = { x: Math.round(destX), y: Math.round(destY) };
        gameStore.revealSouthRoadAround(destX, destY, 1350);
        this.cameras.main.centerOn(destX, destY);
        this.cameras.main.fadeIn(260, 12, 10, 8);
        if (withBurst && this.textures.exists('veiled_rune_ring')) {
          const arriveRune = this.add
            .image(destX, destY, 'veiled_rune_ring')
            .setTint(0xffe999)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(1.2, 0.56)
            .setAlpha(0.85)
            .setDepth(destY - 4);
          this.tweens.add({
            targets: arriveRune,
            scaleX: 1.85,
            scaleY: 0.84,
            angle: 120,
            alpha: 0,
            duration: 580,
            ease: 'Quad.easeOut',
            onComplete: () => arriveRune.destroy(),
          });
        }
        gameEvents.emit('ui:show-toast', `✦ Path cast Wayfarer's Step → ${m.label} (-${FAST_TRAVEL_WP_COST} WP)`);
        void gameStore.saveNow();
      };

      if (gameStore.mounted) {
        // Mounted fast travel: instant Wayfarer's Step without dismounting
        audioManager.playSfx('arcane_teleport');
        this.cameras.main.fadeOut(220, 12, 10, 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          arriveAtDest(false);
        });
        return;
      }

      // On-foot fast travel: play Path's spell-casting teleport animation before transitioning
      this.transitioning = true;
      audioManager.playSfx('ward');
      const centerX = (this.player.x + this.companion.x) * 0.5;
      const centerY = Math.max(this.player.y, this.companion.y) - 4;
      const pathOrigX = this.companion.x;
      const pathOrigY = this.companion.y;
      const pathOrigScaleX = this.companion.scaleX;
      const pathOrigScaleY = this.companion.scaleY;
      const playerOrigScaleX = this.player.scaleX;
      const playerOrigScaleY = this.player.scaleY;
      const nickOrigScaleX = this.nickSprite.scaleX;
      const nickOrigScaleY = this.nickSprite.scaleY;

      const pathCastAnim = this.anims.exists('path-magic') ? 'path-magic' : 'path-attack';
      const pathCastScale = pathOrigScaleY * 0.78;
      this.companion.setFlipX(this.player.x < this.companion.x);
      this.companion.setTint(0xfff7dc);
      if (this.anims.exists(pathCastAnim)) {
        this.companion.setScale(pathCastScale, pathCastScale);
        this.companion.play(pathCastAnim);
      }
      const pathFloatTween = this.tweens.add({
        targets: this.companion,
        y: pathOrigY - 8,
        duration: 420,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
      });

      const staffOrb = this.textures.exists('collectable_halo')
        ? this.add
            .image(pathOrigX + (this.companion.flipX ? -18 : 18), pathOrigY - 76, 'collectable_halo')
            .setTint(0xa8ffda)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.25)
            .setAlpha(0.92)
            .setDepth(4892)
        : null;
      if (staffOrb) {
        this.tweens.add({
          targets: staffOrb,
          scale: 1.0,
          alpha: 0.72,
          duration: 380,
          yoyo: true,
          repeat: 2,
          ease: 'Sine.easeInOut',
        });
      }

      const outerRune = this.textures.exists('veiled_rune_ring')
        ? this.add
            .image(centerX, centerY, 'veiled_rune_ring')
            .setTint(0xffe999)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.2, 0.1)
            .setAlpha(0)
            .setDepth(centerY - 4)
        : null;
      const innerRune = this.textures.exists('ward_rune')
        ? this.add
            .image(centerX, centerY, 'ward_rune')
            .setTint(0x98f5ce)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.18, 0.09)
            .setAlpha(0)
            .setDepth(centerY - 3)
        : null;
      if (outerRune) {
        this.tweens.add({
          targets: outerRune,
          scaleX: 1.4,
          scaleY: 0.65,
          alpha: 0.85,
          angle: 200,
          duration: 1300,
          ease: 'Cubic.easeOut',
        });
      }
      if (innerRune) {
        this.tweens.add({
          targets: innerRune,
          scaleX: 0.7,
          scaleY: 0.34,
          alpha: 0.76,
          angle: -240,
          duration: 1300,
          ease: 'Cubic.easeOut',
        });
      }

      const castBanner = this.add
        .text(pathOrigX, pathOrigY - 118, `✦ Path weaves Wayfarer's Step → ${m.label}...`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '15px',
          color: '#fff6d6',
          backgroundColor: 'rgba(24, 20, 16, 0.88)',
          padding: { x: 11, y: 4 },
          stroke: '#120e0a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(4910)
        .setAlpha(0);
      this.tweens.add({ targets: castBanner, alpha: 1, y: castBanner.y - 10, duration: 260, ease: 'Quad.easeOut' });

      const spawnMotes = (waveIdx: number) => {
        if (!this.textures.exists('sparkle_star')) return;
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2 + waveIdx * 0.45;
          const rad = 48 + (i % 2) * 26;
          const sx = centerX + Math.cos(ang) * rad;
          const sy = centerY + Math.sin(ang) * rad * 0.46;
          const mote = this.add
            .image(sx, sy, 'sparkle_star')
            .setTint(i % 2 === 0 ? 0xffe894 : 0x9cf7d0)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.45 + (i % 3) * 0.12)
            .setAlpha(0.9)
            .setDepth(4894);
          this.tweens.add({
            targets: mote,
            x: centerX + Math.cos(ang + 1.0) * (rad * 0.45),
            y: sy - (78 + (i % 3) * 24),
            scale: 0.12,
            alpha: 0,
            duration: 680,
            ease: 'Sine.easeOut',
            onComplete: () => mote.destroy(),
          });
        }
      };
      spawnMotes(0);
      this.time.delayedCall(420, () => spawnMotes(1));
      this.time.delayedCall(840, () => {
        audioManager.playSfx('heal');
        if (this.anims.exists(pathCastAnim)) {
          this.companion.setScale(pathCastScale, pathCastScale);
          this.companion.play(pathCastAnim);
        }
        spawnMotes(2);
      });

      this.time.delayedCall(1280, () => {
        audioManager.playSfx('arcane_teleport');
        if (this.textures.exists('veiled_pillar')) {
          const pillar = this.add
            .image(centerX, centerY + 12, 'veiled_pillar')
            .setOrigin(0.5, 1)
            .setTint(0xfff4c4)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.4, 0.25)
            .setAlpha(0.95)
            .setDepth(4896);
          this.tweens.add({
            targets: pillar,
            scaleX: 1.9,
            scaleY: 2.3,
            alpha: 0,
            duration: 480,
            ease: 'Cubic.easeOut',
            onComplete: () => pillar.destroy(),
          });
        }
        const cleanupTargets = [outerRune, innerRune, staffOrb, castBanner].filter(Boolean);
        this.tweens.add({
          targets: cleanupTargets,
          alpha: 0,
          duration: 320,
          ease: 'Quad.easeIn',
          onComplete: () => {
            outerRune?.destroy();
            innerRune?.destroy();
            staffOrb?.destroy();
            castBanner.destroy();
          },
        });
        pathFloatTween.stop();
        const partyTargets = [this.player, this.companion, this.nickSprite].filter((sp) => sp && sp.visible);
        for (const member of partyTargets) {
          member.setTint(0xfff8dc);
          this.tweens.add({
            targets: member,
            y: member.y - 32,
            scaleX: member.scaleX * 0.55,
            scaleY: member.scaleY * 1.4,
            alpha: 0,
            duration: 340,
            ease: 'Cubic.easeIn',
          });
        }
        this.cameras.main.fadeOut(260, 236, 224, 190);
      });

      this.time.delayedCall(1760, () => {
        this.player.clearTint().setAlpha(1).setScale(playerOrigScaleX, playerOrigScaleY);
        this.companion.anims.stop();
        this.companion.setTexture('path_front').clearTint().setAlpha(1).setScale(pathOrigScaleX, pathOrigScaleY);
        this.nickSprite.clearTint().setAlpha(1).setScale(nickOrigScaleX, nickOrigScaleY);
        this.transitioning = false;
        arriveAtDest(true);
      });
    };
    // Mark the entry landmark as discovered so the player can teleport back to where they arrived
    if (this.entryMode === 'homestead_east') {
      gameStore.visitedLocations.add('ft_homestead_lane');
    } else if (this.entryMode === 'estate_east') {
      gameStore.visitedLocations.add('ft_estate_lane');
    } else if (this.entryMode === 'north_gate') {
      gameStore.visitedLocations.add('ft_north_gate');
    }
    if (gameStore.isLlewPartyActive()) {
      gameStore.seenStoryBeats.add('llew_story_on_southern_road');
      if (!gameStore.seenStoryBeats.has('southern_road_horses_whistled')) {
        gameStore.seenStoryBeats.add('southern_road_horses_whistled');
        const m1 = gameStore.getMount('brent');
        const m2 = gameStore.getMount('path');
        const m3 = gameStore.getMount('sullivan');
        if (m1) m1.pos = { x: Math.round(this.player.x - 110), y: Math.round(this.player.y + 38) };
        if (m2) m2.pos = { x: Math.round(this.player.x - 196), y: Math.round(this.player.y + 52) };
        if (m3) m3.pos = { x: Math.round(this.player.x - 282), y: Math.round(this.player.y + 34) };
        this.syncMountedSprites();
      }
    }
    this.createQuestCompass();

    const onQuestCompassToggle = () => {
      if (!gameStore.questCompassEnabled && this.questCompassContainer) {
        this.questCompassAlpha = 0;
        this.questCompassContainer.setAlpha(0);
      }
    };
    gameEvents.on('ui:dialogue-state', onDialogueState);
    gameEvents.on('ui:whistle-mounts', onWhistleMounts);
    gameEvents.on('southern-road:fast-travel', onSouthFastTravel);
    gameEvents.on('ui:quest-compass-toggled', onQuestCompassToggle);
    this.events.once('shutdown', () => {
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:whistle-mounts', onWhistleMounts);
      gameEvents.off('southern-road:fast-travel', onSouthFastTravel);
      gameEvents.off('ui:quest-compass-toggled', onQuestCompassToggle);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(420, 12, 10, 8);
    gameEvents.emit('screen:change', 'playing');
    gameEvents.emit('ui:exterior-loading-end');
    gameStore.emitHudUpdate();
    gameStore.emitCrimsonDuskHud();

    if (
      (this.lastDefeatedSpawnId === 'sr_missing_scout_ambush' ||
        gameStore.defeatedSpawnIds.has('sr_missing_scout_ambush')) &&
      !gameStore.seenStoryBeats.has('sr_missing_scout_rescued')
    ) {
      this.triggerScoutAldricRescueCutscene();
    } else if (this.arrivalIntro && !gameStore.seenStoryBeats.has('southern_road_arrived_intro')) {
      this.triggerArrivalIntro();
    } else if (gameStore.seenStoryBeats.has('sr_pending_rescue_thank_you')) {
      gameStore.seenStoryBeats.delete('sr_pending_rescue_thank_you');
      gameStore.stats.coin += 35;
      gameStore.stats.potions += 1;
      gameStore.addSalvage({ brass_gears: 1, coiled_springs: 1 });
      void gameStore.saveNow();
      gameStore.emitHudUpdate();
      this.time.delayedCall(380, () => {
        audioManager.playSfx('victory');
        audioManager.playSfx('thank_you_male');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Rescued Traveler • Grateful Wayfarer',
          portrait: 'south_scout',
          speakerTone: 'brent',
          body:
            '"Phew—thank you so much! You saved my hide out there! Take these road coins, a cordial, and some clockwork salvage I gathered—it\'s the least I can offer!"\n\n' +
            '✦ Rescue Reward: +35 Coin, +1 Traveler\'s Cordial, +1 Brass Gear & +1 Coiled Spring!',
          actions: [
            {
              label: 'Safe Travels!',
              primary: true,
              onClick: () => gameEvents.emit('ui:close-dialogue'),
            },
          ],
        } as DialoguePayload);
      });
    }
  }

  private triggerArrivalIntro(): void {
    gameStore.seenStoryBeats.add('southern_road_arrived_intro');
    gameStore.seenStoryBeats.add('southern_road_whistle_prompted');
    void gameStore.saveNow();
    gameStore.emitHudUpdate();
    const ownsMounts = gameStore.hasAnyMount() || gameStore.getStabledCount() > 0;
    this.time.delayedCall(540, () => {
      if (!this.scene.isActive('SouthernRoadScene')) return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'A New Road Ahead • Leaving the Branwen Homestead',
        portrait: 'nick',
        speakerTone: 'brent',
        body:
          'Stepping out from the Branwen homestead lane onto the winding cobblestone highway, the sunlit sage-green hills roll away toward the horizon—wide river bends glinting across the valley.\n\n' +
          'Nick glances down the long stretch of cobblestones with a wry nod: "Long road ahead, lads—and no sense wearing out your boots before we even reach the next ridge. Go on and whistle for your horses. And remember, you can always head back up the eastern lane to visit the Branwen house whenever you need rest or Finch\'s workbench."',
        actions: [
          {
            label: 'Continue',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'A New Road Ahead • Ready to Ride',
                portrait: 'nick',
                speakerTone: 'brent',
                body:
                  (ownsMounts
                    ? 'A wide, knowing grin crosses Nick\'s weathered face: "Stranger things have happened on these hills. Go ahead—give it a whistle and see who answers."'
                    : 'A warm grin crosses Nick\'s weathered face as he gazes across the sage slopes: "No horses yet? Whistle out to the hills anyway—stranger things have happened on this old road."') +
                  '\n\n✦ Story Quest Updated: A New Road Ahead — Whistle for your horses (press H or click the Whistle button)!',
                actions: [
                  {
                    label: 'Ready to Whistle',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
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
  }

  private hash(n: number): number {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  private getRoadCenterX(y: number): number {
    const cy = Phaser.Math.Clamp(y, 0, WORLD_H);
    for (let i = 0; i < ROAD_POINTS.length - 1; i++) {
      const a = ROAD_POINTS[i];
      const b = ROAD_POINTS[i + 1];
      if (cy >= a.y && cy <= b.y) {
        const t = (cy - a.y) / Math.max(1, b.y - a.y);
        const smooth = t * t * (3 - 2 * t);
        return Phaser.Math.Linear(a.x, b.x, smooth);
      }
    }
    return NORTH_GATE_X;
  }

  private getEastBranchY(x: number): number {
    const startX = this.getRoadCenterX(EAST_BRANCH_Y);
    const t = Phaser.Math.Clamp((x - startX) / Math.max(1, this.eastBranchEndX - startX), 0, 1);
    return EAST_BRANCH_Y + Math.sin(t * Math.PI * 1.4) * 110;
  }

  private isOnMainRoadOrEastBranch(x: number, y: number, pad = 125): boolean {
    if (Math.abs(x - this.getRoadCenterX(y)) <= pad) return true;
    const branchStartX = this.getRoadCenterX(EAST_BRANCH_Y) - 40;
    if (x >= branchStartX && x <= this.eastBranchEndX + 220) {
      if (Math.abs(y - this.getEastBranchY(x)) <= pad) return true;
    }
    const northEstateStartX = this.getRoadCenterX(NORTH_EAST_ESTATE_Y) - 40;
    if (x >= northEstateStartX && x <= this.northEastEstateEndX + 220) {
      if (Math.abs(y - NORTH_EAST_ESTATE_Y) <= pad) return true;
    }
    return false;
  }

  private isOnWagonTrail(x: number, y: number, pad = 68): boolean {
    for (const seg of this.trailSegments) {
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) continue;
      const t = Phaser.Math.Clamp(((x - seg.x1) * dx + (y - seg.y1) * dy) / lenSq, 0, 1);
      const px = seg.x1 + dx * t;
      const py = seg.y1 + dy * t;
      if (Math.hypot(x - px, y - py) <= seg.halfW + pad) return true;
    }
    return false;
  }

  private isInHunterCamp(x: number, y: number, pad = 0): boolean {
    return Math.hypot(x - this.hunterCampCenter.x, y - this.hunterCampCenter.y) <= 680 + pad;
  }

  private isOnBridge(x: number, y: number, pad = 16): boolean {
    for (const b of this.bridges) {
      const dx = x - b.cx;
      const dy = y - b.cy;
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.halfW + pad && Math.abs(ly) <= b.halfH + pad) return true;
    }
    return false;
  }

  private isInRiver(x: number, y: number, pad = 0): boolean {
    if (this.isOnBridge(x, y, 12)) return false;
    for (const samples of this.riverSamples) {
      for (let i = 0; i < samples.length; i += 2) {
        const s = samples[i];
        const d = Math.hypot(x - s.x, y - s.y);
        if (d < s.halfW + pad) return true;
      }
    }
    return false;
  }

  /**
   * Purely visual hand-drawn storybook hill contours, soft watercolor elevation shading,
   * gentle ridge lines, and decorative slope tufts/pebbles (ZERO collision).
   */
  private buildVisualHillIndicators(): void {
    const gfx = this.add.graphics().setDepth(-108);

    // 1. Broad rolling hills across the entire 32,000px valley (purely visual)
    const hillCount = 115;
    for (let i = 0; i < hillCount; i++) {
      const hy = 520 + (i / hillCount) * (WORLD_H - 1040) + (this.hash(i * 11.3) - 0.5) * 260;
      const bounds = getSouthernBoundsAtY(hy);
      const span = bounds.maxX - bounds.minX - 420;
      const hx = bounds.minX + 210 + this.hash(i * 17.7 + 3.1) * Math.max(400, span);
      const rx = 240 + this.hash(i * 23.1) * 340;
      const ry = 135 + this.hash(i * 29.3) * 190;

      // Soft leeward cool-moss watercolor elevation shadow wash (lower-right of mound)
      gfx.fillStyle(0x4c6141, 0.14);
      gfx.fillEllipse(hx + rx * 0.12, hy + ry * 0.18, rx * 2.08, ry * 1.92);
      gfx.fillStyle(0x576f49, 0.12);
      gfx.fillEllipse(hx + rx * 0.06, hy + ry * 0.09, rx * 1.72, ry * 1.62);

      // Sunlit sage-ochre watercolor hilltop crest highlight (upper-left of mound)
      gfx.fillStyle(0xb7c28d, 0.16);
      gfx.fillEllipse(hx - rx * 0.1, hy - ry * 0.16, rx * 1.38, ry * 1.18);
      gfx.fillStyle(0xd8d6a8, 0.13);
      gfx.fillEllipse(hx - rx * 0.14, hy - ry * 0.22, rx * 0.82, ry * 0.68);

      // Hand-drawn storybook elevation contour arcs (gentle arched ridge lines in delicate sepia ink)
      for (const ring of [1.0, 0.72, 0.44]) {
        const arcRx = rx * ring;
        const arcRy = ry * ring;
        const startAng = Math.PI * (1.08 + this.hash(i * 31.7 + ring) * 0.14);
        const endAng = Math.PI * (1.88 - this.hash(i * 37.3 + ring) * 0.14);
        const steps = 14;

        // Soft warm shadow under the ridge contour
        gfx.lineStyle(3.2, 0x4b5c3e, 0.14);
        gfx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const a = Phaser.Math.Linear(startAng, endAng, s / steps);
          const px = hx + Math.cos(a) * arcRx;
          const py = hy + Math.sin(a) * arcRy + 3;
          if (s === 0) gfx.moveTo(px, py);
          else gfx.lineTo(px, py);
        }
        gfx.strokePath();

        // Delicate sepia-ink storybook hill contour line
        gfx.lineStyle(1.6, 0x5c4d3b, 0.34);
        gfx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const a = Phaser.Math.Linear(startAng, endAng, s / steps);
          const jitter = (this.hash(i * 41.1 + s * 7.3 + ring * 5) - 0.5) * 4;
          const px = hx + Math.cos(a) * arcRx;
          const py = hy + Math.sin(a) * arcRy + jitter;
          if (s === 0) gfx.moveTo(px, py);
          else gfx.lineTo(px, py);
        }
        gfx.strokePath();
      }

      // Gentle storybook slope hachures & tiny grass tufts along the ridge crest (purely visual)
      const hachureCount = 6 + Math.floor(this.hash(i * 43.9) * 5);
      gfx.lineStyle(1.3, 0x516342, 0.38);
      for (let h = 0; h < hachureCount; h++) {
        const a = Phaser.Math.Linear(Math.PI * 1.15, Math.PI * 1.85, (h + 0.5) / hachureCount);
        const sx = hx + Math.cos(a) * rx * 0.78;
        const sy = hy + Math.sin(a) * ry * 0.78;
        // Tiny 3-blade grass tuft
        gfx.lineBetween(sx, sy, sx - 4, sy - 7);
        gfx.lineBetween(sx, sy, sx, sy - 9);
        gfx.lineBetween(sx, sy, sx + 4, sy - 6);
      }

      // Occasional tiny non-colliding watercolor slope pebbles tucked along the contour
      if (this.hash(i * 53.1) > 0.35) {
        for (let p = 0; p < 3; p++) {
          const a = Math.PI * (1.2 + this.hash(i * 59.3 + p * 11) * 0.6);
          const px = hx + Math.cos(a) * rx * (0.52 + p * 0.14);
          const py = hy + Math.sin(a) * ry * (0.52 + p * 0.14);
          const pw = 10 + this.hash(i * 61.7 + p) * 10;
          const ph = 6 + this.hash(i * 67.3 + p) * 6;
          gfx.fillStyle(0x8e8777, 0.52);
          gfx.fillEllipse(px, py, pw, ph);
          gfx.lineStyle(1.0, 0x4f4336, 0.38);
          gfx.strokeEllipse(px, py, pw, ph);
        }
      }
    }
  }

  private buildCobbleRoads(): void {
    const vergeGfx = this.add.graphics().setDepth(-94);

    // 1. Main winding north-to-south soft faded cobblestone highway verge (melts softly into sage grass)
    vergeGfx.lineStyle(286, 0x9ea57d, 0.13);
    vergeGfx.beginPath();
    for (let y = 0; y <= WORLD_H; y += 90) {
      const rx = this.getRoadCenterX(y);
      if (y === 0) vergeGfx.moveTo(rx, y);
      else vergeGfx.lineTo(rx, y);
    }
    vergeGfx.strokePath();
    vergeGfx.lineStyle(228, 0xa59a7a, 0.14);
    vergeGfx.beginPath();
    for (let y = 0; y <= WORLD_H; y += 90) {
      const rx = this.getRoadCenterX(y);
      if (y === 0) vergeGfx.moveTo(rx, y);
      else vergeGfx.lineTo(rx, y);
    }
    vergeGfx.strokePath();

    // Build a deeply feathered, sage-blended cobblestone tile texture so road verges melt naturally into the sage-green grass
    const hasCobble = this.textures.exists('cobble_road_tile');
    const softCobbleKey = 'sr_soft_cobble_tile';
    if (hasCobble && !this.textures.exists(softCobbleKey)) {
      const srcImg = this.textures.get('cobble_road_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const sz = 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.drawImage(srcImg, 0, 0, sz, sz);
        // Gentle warm sage-parchment wash so stone tones harmonize with the sage-green hillside
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(176, 184, 146, 0.36)';
        c2.fillRect(0, 0, sz, sz);
        // Extra-soft wide feathered left/right verges so cobbles dissolve organically into the surrounding grass
        c2.globalCompositeOperation = 'destination-in';
        const hGrad = c2.createLinearGradient(0, 0, sz, 0);
        hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        hGrad.addColorStop(0.16, 'rgba(0,0,0,0.08)');
        hGrad.addColorStop(0.30, 'rgba(0,0,0,0.42)');
        hGrad.addColorStop(0.5, 'rgba(0,0,0,0.74)');
        hGrad.addColorStop(0.70, 'rgba(0,0,0,0.42)');
        hGrad.addColorStop(0.84, 'rgba(0,0,0,0.08)');
        hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = hGrad;
        c2.fillRect(0, 0, sz, sz);
        // Soften top/bottom overlap edges so adjacent stamps blend seamlessly without banding
        const vGrad = c2.createLinearGradient(0, 0, 0, sz);
        vGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(0.28, 'rgba(0,0,0,1)');
        vGrad.addColorStop(0.72, 'rgba(0,0,0,1)');
        vGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = vGrad;
        c2.fillRect(0, 0, sz, sz);
        this.textures.addCanvas(softCobbleKey, cv);
      }
    }
    const roadTexKey = this.textures.exists(softCobbleKey) ? softCobbleKey : 'cobble_road_tile';

    // 2. Main soft faded cobble tiles (north-to-south)
    const step = 92;
    for (let y = 0; y <= WORLD_H; y += step) {
      const rx = this.getRoadCenterX(y);
      const rxNext = this.getRoadCenterX(Math.min(WORLD_H, y + step));
      const ang = Math.atan2(step, rxNext - rx) - Math.PI * 0.5;
      if (hasCobble) {
        this.add
          .image((rx + rxNext) * 0.5, y + step * 0.5, roadTexKey)
          .setDisplaySize(262, step + 82)
          .setRotation(ang)
          .setAlpha(0.72)
          .setDepth(-85);
      } else {
        this.add
          .rectangle((rx + rxNext) * 0.5, y + step * 0.5, 174, step + 30, 0xa89b82)
          .setRotation(ang)
          .setAlpha(0.74)
          .setDepth(-85);
      }
    }

    // 3. Eastern soft faded cobblestone branch near the south exit connecting to the Homestead Yard driveway
    const branchStartX = this.getRoadCenterX(EAST_BRANCH_Y);
    const branchEndX = this.eastBranchEndX + 220;
    vergeGfx.lineStyle(256, 0x9fa684, 0.16);
    vergeGfx.beginPath();
    for (let x = branchStartX; x <= branchEndX; x += 80) {
      const by = this.getEastBranchY(x);
      if (x === branchStartX) vergeGfx.moveTo(x, by);
      else vergeGfx.lineTo(x, by);
    }
    vergeGfx.strokePath();
    vergeGfx.lineStyle(186, 0xa89f80, 0.14);
    vergeGfx.beginPath();
    for (let x = branchStartX; x <= branchEndX; x += 80) {
      const by = this.getEastBranchY(x);
      if (x === branchStartX) vergeGfx.moveTo(x, by);
      else vergeGfx.lineTo(x, by);
    }
    vergeGfx.strokePath();

    const xStep = 90;
    for (let x = branchStartX; x <= branchEndX; x += xStep) {
      const by = this.getEastBranchY(x);
      const byNext = this.getEastBranchY(x + xStep);
      const ang = Math.atan2(byNext - by, xStep) + Math.PI * 0.5;
      if (hasCobble) {
        this.add
          .image(x + xStep * 0.5, (by + byNext) * 0.5, roadTexKey)
          .setDisplaySize(218, xStep + 72)
          .setRotation(ang)
          .setAlpha(0.76)
          .setDepth(-84);
      } else {
        this.add
          .rectangle(x + xStep * 0.5, (by + byNext) * 0.5, xStep + 28, 154, 0xa89b82)
          .setRotation(ang - Math.PI * 0.5)
          .setAlpha(0.82)
          .setDepth(-84);
      }
    }

    // 4. Straight-east cobblestone branch near the north end leading to the Grand Aristocratic Estate gate
    const northEastStartX = this.getRoadCenterX(NORTH_EAST_ESTATE_Y);
    const northEastEndX = this.northEastEstateEndX + 220;
    vergeGfx.lineStyle(256, 0x9fa684, 0.16);
    vergeGfx.beginPath();
    vergeGfx.moveTo(northEastStartX, NORTH_EAST_ESTATE_Y);
    vergeGfx.lineTo(northEastEndX, NORTH_EAST_ESTATE_Y);
    vergeGfx.strokePath();
    vergeGfx.lineStyle(186, 0xa89f80, 0.14);
    vergeGfx.beginPath();
    vergeGfx.moveTo(northEastStartX, NORTH_EAST_ESTATE_Y);
    vergeGfx.lineTo(northEastEndX, NORTH_EAST_ESTATE_Y);
    vergeGfx.strokePath();

    for (let x = northEastStartX; x <= northEastEndX; x += xStep) {
      if (hasCobble) {
        this.add
          .image(x + xStep * 0.5, NORTH_EAST_ESTATE_Y, roadTexKey)
          .setDisplaySize(218, xStep + 72)
          .setRotation(Math.PI * 0.5)
          .setAlpha(0.76)
          .setDepth(-84);
      } else {
        this.add
          .rectangle(x + xStep * 0.5, NORTH_EAST_ESTATE_Y, xStep + 28, 154, 0xa89b82)
          .setAlpha(0.82)
          .setDepth(-84);
      }
    }
  }

  private drawWagonTrail(points: Array<{ x: number; y: number }>, width = 94): void {
    const hasDirt = this.textures.exists('dirt_trail_tile');
    const softDirtKey = 'sr_soft_dirt_trail_tile';
    if (hasDirt && !this.textures.exists(softDirtKey)) {
      const srcImg = this.textures.get('dirt_trail_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const sz = 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.drawImage(srcImg, 0, 0, sz, sz);
        // Light sage-meadow color wash so earthen dirt harmonizes with the grass while remaining clearly readable
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(148, 162, 118, 0.20)';
        c2.fillRect(0, 0, sz, sz);
        // Wide feathered vertical borders (across trail width) so trail edges melt softly into grass
        c2.globalCompositeOperation = 'destination-in';
        const vGrad = c2.createLinearGradient(0, 0, 0, sz);
        vGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(0.15, 'rgba(0,0,0,0.22)');
        vGrad.addColorStop(0.32, 'rgba(0,0,0,0.76)');
        vGrad.addColorStop(0.5, 'rgba(0,0,0,0.95)');
        vGrad.addColorStop(0.68, 'rgba(0,0,0,0.76)');
        vGrad.addColorStop(0.85, 'rgba(0,0,0,0.22)');
        vGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = vGrad;
        c2.fillRect(0, 0, sz, sz);
        // Soft horizontal ends so adjacent trail stamps overlap seamlessly with zero rectangular seams
        const hGrad = c2.createLinearGradient(0, 0, sz, 0);
        hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        hGrad.addColorStop(0.28, 'rgba(0,0,0,1)');
        hGrad.addColorStop(0.72, 'rgba(0,0,0,1)');
        hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = hGrad;
        c2.fillRect(0, 0, sz, sz);
        this.textures.addCanvas(softDirtKey, cv);
      }
    }
    const dirtTexKey = this.textures.exists(softDirtKey) ? softDirtKey : 'dirt_trail_tile';

    // Compute cumulative polyline length so we can smoothly taper both road junctions and trail ends
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      segLens.push(l);
      totalLen += l;
    }

    // Soft painterly ground verge washes (blends under both dirt trail and cobble road)
    const gfx = this.add.graphics().setDepth(-93);
    if (points.length >= 2) {
      gfx.lineStyle(width + 44, 0x9aa17b, 0.16);
      gfx.beginPath();
      points.forEach((p, idx) => {
        if (idx === 0) gfx.moveTo(p.x, p.y);
        else gfx.lineTo(p.x, p.y);
      });
      gfx.strokePath();
      gfx.lineStyle(width + 20, 0x938260, 0.22);
      gfx.beginPath();
      points.forEach((p, idx) => {
        if (idx === 0) gfx.moveTo(p.x, p.y);
        else gfx.lineTo(p.x, p.y);
      });
      gfx.strokePath();
    }

    let walkedLen = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = segLens[i];
      this.trailSegments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, halfW: width * 0.52 });
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const segLen = 68;
      const count = Math.max(1, Math.round(dist / segLen));
      const step = dist / count;
      for (let s = 0; s < count; s++) {
        const t = (s + 0.5) / count;
        const cx = Phaser.Math.Linear(a.x, b.x, t);
        const cy = Phaser.Math.Linear(a.y, b.y, t);
        const along = walkedLen + t * dist;
        const fromStart = along;
        const fromEnd = Math.max(0, totalLen - along);

        // Smooth junction taper where wagon trails meet cobblestone roads (and gentle fade at trail ends)
        const startTaper = Phaser.Math.Clamp(fromStart / 260, 0, 1);
        const endTaper = Phaser.Math.Clamp(fromEnd / 170, 0, 1);
        const roadDist = Math.abs(cx - this.getRoadCenterX(cy));
        const roadBlend = Phaser.Math.Clamp((roadDist - 70) / 185, 0, 1);
        const junctionFactor = Math.min(startTaper, roadBlend);
        const smoothJ = junctionFactor * junctionFactor * (3 - 2 * junctionFactor);
        const smoothEnd = endTaper * endTaper * (3 - 2 * endTaper);

        // Gently widen/feather the mouth at the cobble road while keeping the main trail clearly visible
        const localWidth = width * (1.28 - 0.14 * smoothJ) * (0.82 + 0.18 * smoothEnd);
        const localAlpha = 0.88 * (0.22 + 0.78 * smoothJ) * (0.45 + 0.55 * smoothEnd);

        if (hasDirt) {
          this.add
            .image(cx, cy, dirtTexKey)
            .setDisplaySize(step + 64, localWidth)
            .setRotation(ang)
            .setAlpha(localAlpha)
            .setDepth(-89);
        } else {
          this.add
            .rectangle(cx, cy, step + 18, localWidth * 0.72, 0x9b8766, localAlpha * 0.85)
            .setRotation(ang)
            .setDepth(-89);
        }
      }
      walkedLen += dist;
    }
  }

  private buildWagonTrailsAndPOIs(): void {
    // POI 1: Overgrown Wayfarer's Shrine (west branch near y = 4600)
    const shrineY = 4600;
    const shrineRoadX = this.getRoadCenterX(shrineY);
    const shrineX = shrineRoadX - 1180;
    this.drawWagonTrail([
      { x: shrineRoadX, y: shrineY + 180 },
      { x: shrineRoadX - 420, y: shrineY + 80 },
      { x: shrineRoadX - 840, y: shrineY - 40 },
      { x: shrineX + 90, y: shrineY },
    ]);
    if (this.textures.exists('props_shrine')) {
      this.add.image(shrineX, shrineY - 2, 'ground_shadow').setScale(1.3, 0.75).setAlpha(0.32).setDepth(shrineY - 4);
      this.add.image(shrineX, shrineY, 'props_shrine').setOrigin(0.5, 0.92).setScale(0.48).setDepth(shrineY);
      this.addLanternGlow(shrineX, shrineY - 68, 0xb8f0c8, 1.35, 0.34);
      this.blockers.push({ x: shrineX, y: shrineY - 14, r: 48 });
      this.interactives.push({
        id: 'sr_poi_wayfarer_shrine',
        x: shrineX,
        y: shrineY + 26,
        radius: 108,
        label: 'Visit the Overgrown Wayfarer\'s Shrine',
        onInteract: () => {
          audioManager.playSfx('heal');
          const firstVisit = !gameStore.discoveredSites.has('sr_wayfarer_shrine');
          if (firstVisit) {
            gameStore.discoveredSites.add('sr_wayfarer_shrine');
            gameStore.stats.xp += 45;
          }
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Overgrown Wayfarer\'s Shrine',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Ivy and sweet sage curl around a weathered stone alcove carved with four traveler\'s lanterns. Fresh rainwater gathers in the shallow stone basin, catching the golden hillside light.\n\n' +
              'A calm warmth settles over the party—every ache from the road fades away.' +
              (firstVisit ? '\n\n✦ Discovered Overgrown Wayfarer\'s Shrine (+45 XP • Full HP & WP Restored)!' : '\n\n✦ Full HP & WP Restored!'),
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // POI 1b: First Vigil Lantern Cairn (dedicated northeastern ridge landmark for the post-archive Story Quest lead)
    const cairnX = SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.x;
    const cairnY = SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt.y;
    const cairnRoadX = this.getRoadCenterX(cairnY);
    this.drawWagonTrail([
      { x: cairnRoadX, y: cairnY + 140 },
      { x: cairnRoadX + 560, y: cairnY + 70 },
      { x: cairnRoadX + 1140, y: cairnY - 25 },
      { x: cairnX - 95, y: cairnY },
    ]);
    this.add.image(cairnX, cairnY - 2, 'ground_shadow').setScale(1.45, 0.82).setAlpha(0.34).setDepth(cairnY - 4);
    if (this.textures.exists('props_lorestone')) {
      this.add.image(cairnX, cairnY, 'props_lorestone').setOrigin(0.5, 0.92).setScale(0.52).setDepth(cairnY);
    } else if (this.textures.exists('props_shrine')) {
      this.add.image(cairnX, cairnY, 'props_shrine').setOrigin(0.5, 0.92).setScale(0.46).setDepth(cairnY);
    }
    const lanternOffsets = [
      { dx: -92, dy: -22 },
      { dx: -46, dy: -66 },
      { dx: 46, dy: -66 },
      { dx: 92, dy: -22 },
    ];
    for (const lo of lanternOffsets) {
      if (this.textures.exists('props_road_lantern')) {
        this.add
          .image(cairnX + lo.dx, cairnY + lo.dy, 'props_road_lantern')
          .setOrigin(0.5, 0.94)
          .setScale(0.29)
          .setDepth(cairnY + lo.dy);
      }
      this.addLanternGlow(cairnX + lo.dx, cairnY + lo.dy - 82, 0xffd074, 1.05, 0.36);
    }
    this.blockers.push({ x: cairnX, y: cairnY - 12, r: 44 });
    const showVigilBadge =
      gameStore.seenStoryBeats.has('sr_sanctuary_clue_found') &&
      !gameStore.seenStoryBeats.has('sr_vigil_haunt_visited');
    const vigilQuestBadge = this.createStoryQuestBadge(
      cairnX,
      cairnY - 178,
      'First Vigil Lantern Cairn',
      cairnY + 24,
      showVigilBadge
    );
    this.interactives.push({
      id: 'sr_poi_vigil_lantern_cairn',
      x: cairnX,
      y: cairnY + 28,
      radius: 118,
      label: 'Inspect the First Vigil Lantern Cairn',
      onInteract: () => {
        if (gameStore.isLlewPartyActive()) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'First Vigil Lantern Cairn',
            portrait: 'llew_trio',
            speakerTone: 'llew',
            body:
              'Four weathered bronze lanterns stand in a semicircle around the moss-etched ridge cairn, their sconces long cold.\n\n' +
              'Pemberton traces the faded crest on the stone: "First Vigil work—older than the King’s border stones, and still standing straight."\n\n' +
              'Orion peers inside the hollow fourth plinth: "Looks like an old lookout post or dead-drop. Whoever built it hasn’t lit these in years."\n\n' +
              'Hawke glances down the ridge road: "Old knights and dead-drops can wait. We’ve got our own trail to follow."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }
        const clueReady = gameStore.seenStoryBeats.has('sr_sanctuary_clue_found');
        const alreadyVisited = gameStore.seenStoryBeats.has('sr_vigil_haunt_visited');

        const openVigilStoriesDialogue = (isFirstVisit: boolean): void => {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'First Vigil Lantern Cairn • Old Haunt',
            portrait: 'nick',
            speakerTone: 'sullivan',
            body:
              'Four weathered bronze lanterns stand in a quiet semicircle around the moss-etched ridge cairn. As the party steps into the clearing, a warm amber spark leaps from Nick\'s hand—rekindling all four sconces in soft golden light.\n\n' +
              '"Still standing after all these winters," Nick murmurs, resting his fingers on the carved stone. "One lantern for each of the four of us. During the First Vigil, we met beside this cairn whenever the highland mists grew heavy—and we used the fourth plinth as a secret dead-drop to leave route charts for one another."\n\n' +
              'Brent looks over the four glowing sconces: "You promised to tell us what became of the other two heroes who walked beside you and Gray."',
            actions: [
              {
                label: 'Hear About the Third Hero (Ser Hadrian)',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Nick • Ser Hadrian of the Blessed Steel',
                    portrait: 'nick',
                    speakerTone: 'sullivan',
                    body:
                      'Nick touches the first bronze lantern, its flame burning a sharp, fierce gold.\n\n' +
                      '"That lantern belonged to Ser Hadrian—the finest swordsman of our fellowship, bearer of the blessed steel. At first, his courage held us all together. Yet every battle left him colder and more certain that mercy was weakness.\n\n' +
                      'Pride swallowed him whole, lads. Convinced only iron judgment could cleanse Teyrnas, Hadrian began hunting anyone touched by the Veil—even innocent folk we had sworn to shield. In the end, he broke from us on a lone, bitter crusade into the northern crags and never came down. His own righteousness turned him into the very terror we set out to end."',
                    actions: [
                      {
                        label: 'Hear About the Fourth Hero (Sister Linnet)',
                        primary: true,
                        onClick: () => {
                          audioManager.playSfx('click');
                          gameEvents.emit('ui:show-dialogue', {
                            speaker: 'Nick • Sister Linnet of the Silver Bell',
                            portrait: 'nick',
                            speakerTone: 'sullivan',
                            body:
                              'Nick moves to the second lantern, where the amber glow softens to a pale, mournful silver.\n\n' +
                              '"And this one was Sister Linnet\'s—our healer, who carried the silver bell. Path, you remind me of her in her kinder days. She couldn\'t bear watching a single soul suffer.\n\n' +
                              'When the darkness kept claiming villages faster than she could mend them, grief broke her. Desperate to silence death itself, Linnet began ringing forbidden chimes to bind fading spirits in stillness—refusing to let the dying pass on. The bell\'s echo slowly hollowed out her own mind until she wandered into the deep mists alone, chasing voices only she could hear."',
                            actions: [
                              {
                                label: 'Ask How This Connects to Gray',
                                primary: true,
                                onClick: () => {
                                  audioManager.playSfx('click');
                                  gameEvents.emit('ui:show-dialogue', {
                                    speaker: 'Nick • Four Lanterns, Four Warnings',
                                    portrait: 'nick',
                                    speakerTone: 'sullivan',
                                    body:
                                      'Nick\'s gaze settles on the last two lanterns—his own and Gray\'s.\n\n' +
                                      '"Hadrian fell to ruthless pride. Linnet fell to desperate grief. I fell to cowardice—hiding behind a peddler\'s hat for decades while the world burned. And Gray... Gray watched all of us fracture and swore he would weave a sanctuary where nobody he loved could ever be lost or hunted again.\n\n' +
                                      'That\'s why I brought you here, lads. Gray never forgets old habits—and if he led Sullivan and Lady Llew south, he would have checked our old dead-drop first." Kneeling beside the fourth lantern\'s hollow plinth, Nick slides out a wax-sealed Vigil Brass Seal and a freshly inked ridge parchment!',
                                    actions: [
                                      {
                                        label: 'Inspect Gray\'s Ridge Way-Chart',
                                        primary: true,
                                        onClick: () => {
                                          audioManager.playSfx('click');
                                          gameEvents.emit('ui:show-dialogue', {
                                            speaker: 'Party Discussion • Gray\'s Trail to the Borderlands',
                                            portrait: 'duo',
                                            speakerTone: 'brent',
                                            body:
                                              'Unrolling the parchment beneath the lantern glow reveals an old highland way-chart—with fresh violet ink tracing Gray\'s exact route through a hidden pass beyond the southern borderlands. Along the margin sits a calm note addressed to Nick:\n\n' +
                                              '"If you still remember where the four lanterns stand, old friend, follow the ridge road south before the mist closes. I will not turn you away."\n\n' +
                                              'Brent taps the hilt of his rapier with renewed resolve: "Gray actually left his trail for us to find! Now we know exactly where he\'s taking Sullivan and Lady Llew."\n' +
                                              'Path nods steadily: "And after hearing what happened to Hadrian and Linnet, we understand what we\'re walking into. Let\'s stock up along the Southern Road and be ready for whatever awaits beyond the pass."' +
                                              (isFirstVisit
                                                ? '\n\n✦ Story Quest Progressed: First Vigil Lantern Cairn Uncovered!\n✦ Rewards: +180 XP, +120 Coin, +2 Traveler\'s Cordials & Full Party Restore!'
                                                : ''),
                                            actions: [
                                              {
                                                label: 'Continue Along the Southern Road',
                                                primary: true,
                                                onClick: () => {
                                                  audioManager.playSfx('click');
                                                  gameStore.emitHudUpdate();
                                                  gameEvents.emit('ui:close-dialogue');
                                                  if (
                                                    isFirstVisit &&
                                                    !gameStore.seenStoryBeats.has('sr_finch_field_test_started')
                                                  ) {
                                                    this.time.delayedCall(2000, () => {
                                                      if (this.scene.isActive('SouthernRoadScene')) {
                                                        this.triggerFinchCourierIntercept();
                                                      }
                                                    });
                                                  }
                                                },
                                              },
                                            ],
                                          } as DialoguePayload);
                                        },
                                      },
                                    ],
                                  } as DialoguePayload);
                                },
                              },
                            ],
                          } as DialoguePayload);
                        },
                      },
                    ],
                  } as DialoguePayload);
                },
              },
            ],
          } as DialoguePayload);
        };

        if (clueReady && !alreadyVisited) {
          audioManager.playSfx('ward');
          gameStore.seenStoryBeats.add('sr_vigil_haunt_visited');
          gameStore.discoveredSites.add('sr_vigil_lantern_cairn');
          gameStore.stats.xp += 180;
          gameStore.stats.coin += 120;
          gameStore.stats.potions += 2;
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          vigilQuestBadge.setVisible(false);
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          openVigilStoriesDialogue(true);
          return;
        }

        if (alreadyVisited) {
          audioManager.playSfx('heal');
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'First Vigil Lantern Cairn',
            portrait: 'nick',
            speakerTone: 'sullivan',
            body:
              'All four bronze lanterns burn steadily in warm amber light around the carved cairn, casting a calm glow across the northeastern ridge.\n\n' +
              '"Good to see the old lanterns lit again, lads," Nick says quietly. "Take a breather whenever you need it—or ask if you want to hear the tales of Hadrian, Linnet, and the trail Gray left us."\n\n' +
              '✦ Full HP & WP Restored!',
            actions: [
              {
                label: 'Hear Nick\'s Tales of the Four Heroes',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  openVigilStoriesDialogue(false);
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
          return;
        }

        audioManager.playSfx('click');
        const firstDiscover = !gameStore.discoveredSites.has('sr_vigil_lantern_cairn');
        if (firstDiscover) {
          gameStore.discoveredSites.add('sr_vigil_lantern_cairn');
          gameStore.stats.xp += 35;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
        }
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'First Vigil Lantern Cairn',
          portrait: 'path',
          speakerTone: 'path',
          body:
            'Four ancient bronze lanterns stand unlit around a moss-covered stone cairn overlooking the northeastern hills. Faint chiseling along the plinth reads: "FOR THOSE WHO KEPT THE FIRST VIGIL."\n\n' +
            'Path studies the weathered stonework: "Someone important must have met here long ago—perhaps we\'ll learn its meaning once we uncover more clues further south."' +
            (firstDiscover ? '\n\n✦ Discovered First Vigil Lantern Cairn (+35 XP)!' : ''),
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // POI 2: Quiet Riverside Overlook (east branch near y = 9450, overlooking the wide northern river bend)
    const overlookY = 9850;
    const overlookRoadX = this.getRoadCenterX(overlookY);
    const overlookX = overlookRoadX + 1120;
    this.drawWagonTrail([
      { x: overlookRoadX, y: overlookY + 140 },
      { x: overlookRoadX + 460, y: overlookY + 60 },
      { x: overlookX - 80, y: overlookY },
    ]);
    if (this.textures.exists('props_road_lantern')) {
      this.add.image(overlookX - 65, overlookY - 12, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.32).setDepth(overlookY - 12);
      this.addLanternGlow(overlookX - 65, overlookY - 96, 0xffd788, 1.15, 0.38);
      this.blockers.push({ x: overlookX - 65, y: overlookY - 12, r: 22 });
    }
    if (this.textures.exists('props_lorestone')) {
      this.add.image(overlookX + 32, overlookY + 12, 'props_lorestone').setOrigin(0.5, 0.92).setScale(0.36).setDepth(overlookY + 12);
      this.blockers.push({ x: overlookX + 32, y: overlookY + 8, r: 28 });
    }
    this.interactives.push({
      id: 'sr_poi_riverside_overlook',
      x: overlookX,
      y: overlookY + 20,
      radius: 112,
      label: 'Pause at the Quiet Riverside Overlook',
      onInteract: () => {
        audioManager.playSfx('heal');
        const firstVisit = !gameStore.discoveredSites.has('sr_riverside_overlook');
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_riverside_overlook');
          gameStore.stats.xp += 45;
          gameStore.ingredients.moonleaf += 2;
        }
        gameStore.stats.mp = gameStore.stats.maxMp;
        gameStore.companion.mp = gameStore.companion.maxMp;
        void gameStore.saveNow();
        gameStore.emitHudUpdate();
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Quiet Riverside Overlook',
          portrait: 'duo',
          speakerTone: 'brent',
          body:
            'From this mossy limestone bluff, the broad southern river glitters below as willow boughs trail across the current. A carved stone reads:\n\n' +
            '"To every weary scout who pauses where the Sagewater bends—listen to the river, steady your breath, and carry the quiet south."' +
            (firstVisit ? '\n\n✦ Discovered Quiet Riverside Overlook (+45 XP, +2 Moonleaf & Full WP Restored)!' : '\n\n✦ Party WP Restored!'),
          actions: [{ label: 'Take in the View', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // POI 3: Mossy Stone Circle (west branch near y = 13200)
    const circleY = 13200;
    const circleRoadX = this.getRoadCenterX(circleY);
    const circleX = circleRoadX - 1560;
    this.drawWagonTrail([
      { x: circleRoadX, y: circleY + 160 },
      { x: circleRoadX - 540, y: circleY + 60 },
      { x: circleRoadX - 1080, y: circleY - 40 },
      { x: circleX + 160, y: circleY },
    ]);
    const stoneRingCount = 7;
    const ringRadius = 155;
    for (let i = 0; i < stoneRingCount; i++) {
      const a = (i / stoneRingCount) * Math.PI * 2;
      const sx = circleX + Math.cos(a) * ringRadius;
      const sy = circleY + Math.sin(a) * ringRadius * 0.72;
      const tex = i % 2 === 0 && this.textures.exists('props_celtic_standing_stone')
        ? 'props_celtic_standing_stone'
        : 'props_standing_stone';
      if (this.textures.exists(tex)) {
        this.add.image(sx, sy - 2, 'ground_shadow').setScale(0.9, 0.55).setAlpha(0.3).setDepth(sy - 4);
        this.add.image(sx, sy, tex).setOrigin(0.5, 0.92).setScale(0.38).setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 10, r: 28 });
      }
    }
    if (this.textures.exists('props_celtic_knot_cairn')) {
      this.add.image(circleX, circleY, 'props_celtic_knot_cairn').setOrigin(0.5, 0.9).setScale(0.34).setDepth(circleY);
      this.addLanternGlow(circleX, circleY - 36, 0x9ef0d6, 1.4, 0.34);
      this.blockers.push({ x: circleX, y: circleY - 6, r: 26 });
    }
    this.interactives.push({
      id: 'sr_poi_stone_circle',
      x: circleX,
      y: circleY + 26,
      radius: 112,
      label: 'Examine the Mossy Stone Circle',
      onInteract: () => {
        audioManager.playSfx('heal');
        const firstVisit = !gameStore.discoveredSites.has('sr_stone_circle');
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_stone_circle');
          gameStore.stats.xp += 60;
          gameStore.stats.revivalTonics += 1;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
        }
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Mossy Stone Circle',
          portrait: 'brent',
          speakerTone: 'brent',
          body:
            'Seven moss-furred monoliths lean inward around a spiral-carved cairn. Faint wind chimes seem to hum through the weathered grooves whenever a breeze sweeps down from the hills.\n\n' +
            (firstVisit
              ? 'Tucked inside a dry stone hollow at the cairn\'s base rests a corked amber Revival Tonic left by an earlier Hunter patrol!\n\n✦ Discovered Mossy Stone Circle (+60 XP & +1 Revival Tonic)!'
              : 'The ancient standing stones stand silent and steady beneath the drifting clouds.'),
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // POI 4: Ruined Watchtower & Old Wall (east branch near y = 19800)
    const ruinsY = 19800;
    const ruinsRoadX = this.getRoadCenterX(ruinsY);
    const ruinsX = ruinsRoadX + 1580;
    this.drawWagonTrail([
      { x: ruinsRoadX, y: ruinsY - 120 },
      { x: ruinsRoadX + 580, y: ruinsY - 30 },
      { x: ruinsRoadX + 1120, y: ruinsY + 40 },
      { x: ruinsX - 110, y: ruinsY + 10 },
    ]);
    const towerTex = this.textures.exists('props_ruined_watchtower') ? 'props_ruined_watchtower' : 'props_ruins';
    if (this.textures.exists(towerTex)) {
      this.add.image(ruinsX, ruinsY - 2, 'ground_shadow').setScale(1.65, 0.85).setAlpha(0.34).setDepth(ruinsY - 4);
      this.add.image(ruinsX, ruinsY, towerTex).setOrigin(0.5, 0.92).setScale(towerTex === 'props_ruined_watchtower' ? 0.58 : 0.56).setDepth(ruinsY);
      this.blockers.push({ x: ruinsX, y: ruinsY - 18, r: 58 });
    }
    const ruinsCacheOpen = gameStore.discoveredSites.has('sr_ruined_watchtower');
    const ruinsCacheSprite = this.textures.exists('props_cache')
      ? this.add
          .image(ruinsX - 112, ruinsY + 46, ruinsCacheOpen && this.textures.exists('props_cache_open') ? 'props_cache_open' : 'props_cache')
          .setOrigin(0.5, 0.9)
          .setScale(0.34)
          .setDepth(ruinsY + 46)
      : null;
    this.interactives.push({
      id: 'sr_poi_ruined_watchtower',
      x: ruinsX - 96,
      y: ruinsY + 46,
      radius: 108,
      label: ruinsCacheOpen ? 'Inspect the Ruined Watchtower' : 'Search the Ruined Watchtower Cache',
      onInteract: () => {
        const already = gameStore.discoveredSites.has('sr_ruined_watchtower');
        let rewardText = '+3 Brass Gears';
        let grantedGearId: string | null = null;
        if (!already) {
          gameStore.discoveredSites.add('sr_ruined_watchtower');
          let grantedLlewGear = false;
          if (gameStore.isLlewPartyActive()) {
            const gearId = gameStore.pickNextLlewTreasureGear();
            if (gearId && gameStore.grantEquipment(gearId)) {
              const def = gameStore.getEquipmentDef(gearId);
              if (def) {
                grantedLlewGear = true;
                grantedGearId = gearId;
                const cmp = gameStore.describeEquipmentChestComparison(gearId);
                rewardText = `⚔ ${def.name}${cmp.comparisonText ? `\n${cmp.comparisonText}` : ''}`;
              }
            }
          }
          if (!grantedLlewGear) {
            gameStore.addSalvage({ brass_gears: 3 });
          }
          if (ruinsCacheSprite && this.textures.exists('props_cache_open')) {
            ruinsCacheSprite.setTexture('props_cache_open');
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          audioManager.playSfx('victory');
        } else {
          audioManager.playSfx('click');
        }
        const equipActions = grantedGearId
          ? gameStore.describeEquipmentChestComparison(grantedGearId).equipOptions.map((opt) => ({
              label: opt.label,
              onClick: () => {
                audioManager.playSfx('click');
                gameStore.equipItem(opt.member, grantedGearId!);
                gameEvents.emit('ui:close-dialogue');
              },
            }))
          : [];
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Ruined Hillside Watchtower',
          portrait: gameStore.isLlewPartyActive() ? 'pemberton' : 'duo',
          speakerTone: gameStore.isLlewPartyActive() ? 'llew' : 'brent',
          body: already
            ? 'Crumbled sandstone walls and mossy battlements overlook the wide southern valley. Long ago, signal fires burned here to warn travelers of storm-fronts and wild herds.'
            : `Found: ${rewardText}`,
          actions: [
            ...equipActions,
            { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });

    // POI 5: Forgotten Supply Cache (west off-road clearing near y = 26000)
    const cacheY = 26000;
    const cacheRoadX = this.getRoadCenterX(cacheY);
    const cacheX = cacheRoadX - 1460;
    this.drawWagonTrail([
      { x: cacheRoadX, y: cacheY - 80 },
      { x: cacheRoadX - 520, y: cacheY + 10 },
      { x: cacheRoadX - 1020, y: cacheY - 25 },
      { x: cacheX + 95, y: cacheY },
    ]);
    const cacheAlready = gameStore.discoveredSites.has('sr_forgotten_cache');
    const forgottenSprite = this.textures.exists('props_cache')
      ? this.add
          .image(cacheX, cacheY, cacheAlready && this.textures.exists('props_cache_open') ? 'props_cache_open' : 'props_cache')
          .setOrigin(0.5, 0.9)
          .setScale(0.36)
          .setDepth(cacheY)
      : null;
    if (this.textures.exists('props_boulder')) {
      this.add.image(cacheX - 78, cacheY - 32, 'props_boulder').setOrigin(0.5, 0.9).setScale(0.34).setDepth(cacheY - 32);
      this.blockers.push({ x: cacheX - 78, y: cacheY - 38, r: 30 });
    }
    this.interactives.push({
      id: 'sr_poi_forgotten_cache',
      x: cacheX,
      y: cacheY + 12,
      radius: 98,
      label: cacheAlready ? 'Inspect Forgotten Hollow Cache' : 'Open Forgotten Supply Cache',
      onInteract: () => {
        const already = gameStore.discoveredSites.has('sr_forgotten_cache');
        if (!already) {
          gameStore.discoveredSites.add('sr_forgotten_cache');
          gameStore.stats.potions += 3;
          if (forgottenSprite && this.textures.exists('props_cache_open')) {
            forgottenSprite.setTexture('props_cache_open');
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          audioManager.playSfx('heal');
        } else {
          audioManager.playSfx('click');
        }
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Forgotten Supply Cache',
          portrait: 'path',
          speakerTone: 'path',
          body: already
            ? 'The weathered cedar supply chest sits empty beside the mossy boulders, its wax seal long cracked.'
            : 'Half-buried under fern fronds sits a waxed-canvas Hunter drop-box packed with fresh Traveler\'s Cordials!\n\n✦ Discovered Forgotten Cache: +3 Traveler\'s Cordials!',
          actions: [{ label: 'Pack Supplies', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // Dedicated South Road Salvage & Scrap Crates (single item type per chest!)
    const salvageCrates: Array<{
      id: string;
      name: string;
      y: number;
      offsetX: number;
      reward: { brass_gears?: number; coiled_springs?: number; cut_lenses?: number; iron_rivets?: number };
      rewardText: string;
      flavor: string;
    }> = [
      {
        id: 'sr_salvage_crate_north',
        name: 'Tinkerer\'s Roadside Salvage Chest',
        y: 6200,
        offsetX: 640,
        reward: { brass_gears: 4 },
        rewardText: '+4 Brass Gears',
        flavor:
          'Beside an overgrown mile-post sits an iron-banded tradesman\'s chest spilled open from an old broken axle—packed with clean brass clockwork gears for Finch\'s Tinkerer\'s Workbench!',
      },
      {
        id: 'sr_salvage_crate_mid',
        name: 'Riverbend Clockwork Scrap Cache',
        y: 16400,
        offsetX: -720,
        reward: { iron_rivets: 4 },
        rewardText: '+4 Iron Rivets',
        flavor:
          'Tucked under a mossy overhang off the South Road rests a weatherproof wooden crate stamped with an eastern tinker\'s cog-mark—brimming with forged iron rivets!',
      },
    ];
    for (const crate of salvageCrates) {
      const cx = this.getRoadCenterX(crate.y) + crate.offsetX;
      const cy = crate.y;
      const opened = gameStore.discoveredSites.has(crate.id);
      const crateSprite = this.textures.exists('props_cache')
        ? this.add
            .image(cx, cy, opened && this.textures.exists('props_cache_open') ? 'props_cache_open' : 'props_cache')
            .setOrigin(0.5, 0.9)
            .setScale(0.35)
            .setDepth(cy)
        : null;
      this.interactives.push({
        id: crate.id,
        x: cx,
        y: cy + 8,
        radius: 92,
        label: opened ? `Inspect ${crate.name}` : `Salvage ${crate.name}`,
        onInteract: () => {
          const already = gameStore.discoveredSites.has(crate.id);
          if (!already) {
            gameStore.discoveredSites.add(crate.id);
            gameStore.addSalvage(crate.reward);
            if (crateSprite && this.textures.exists('props_cache_open')) {
              crateSprite.setTexture('props_cache_open');
            }
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('victory');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: crate.name,
            portrait: 'brent',
            speakerTone: 'brent',
            body: already
              ? 'You already gathered every usable piece of salvage from this roadside chest.'
              : `${crate.flavor}\n\n✦ Salvaged: ${crate.rewardText}!\n(Bring Salvage & Scrap to Finch's Tinkerer's Workbench in her bedroom at the Branwen Home.)`,
            actions: [{ label: 'Stow Salvage', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // ── 4 Expanded Wilderness POIs populating the newly widened East & West basins ──

    // POI 6: Sunstone Bluff Lookout (NW Basin: x = -1350, y = 6200)
    const bluffX = -1350;
    const bluffY = 6200;
    const bluffRoadX = this.getRoadCenterX(bluffY);
    this.drawWagonTrail([
      { x: bluffRoadX, y: bluffY - 40 },
      { x: bluffRoadX - 1400, y: bluffY - 90 },
      { x: bluffRoadX - 3100, y: bluffY + 40 },
      { x: bluffX + 95, y: bluffY },
    ]);
    if (this.textures.exists('props_lorestone')) {
      this.add.image(bluffX, bluffY - 2, 'ground_shadow').setScale(1.3, 0.72).setAlpha(0.32).setDepth(bluffY - 4);
      this.add.image(bluffX, bluffY, 'props_lorestone').setOrigin(0.5, 0.92).setScale(0.46).setDepth(bluffY);
      this.addLanternGlow(bluffX, bluffY - 62, 0xffe49e, 1.45, 0.4);
      this.blockers.push({ x: bluffX, y: bluffY - 12, r: 36 });
    }
    this.interactives.push({
      id: 'sr_poi_sunstone_bluff',
      x: bluffX,
      y: bluffY + 24,
      radius: 112,
      label: 'Inspect Sunstone Bluff Lookout',
      onInteract: () => {
        const firstVisit = !gameStore.discoveredSites.has('sr_sunstone_bluff');
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_sunstone_bluff');
          gameStore.addSalvage({ cut_lenses: 3 });
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          audioManager.playSfx('victory');
        } else {
          audioManager.playSfx('heal');
        }
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Sunstone Bluff Lookout',
          portrait: 'brent',
          speakerTone: 'brent',
          body: firstVisit
            ? 'A sun-warmed limestone ridge overlooks the western meadows. Carved into the lookout marker is an old surveyor\'s compass, and tucked in a dry alcove sit three fine optical lenses!\n\n✦ Discovered Sunstone Bluff Lookout: +3 Cut Lenses!'
            : 'Golden sunlight sweeps across the broad western basin from the old surveyor\'s lookout.',
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // POI 7: Eastwood Ranger Watch-Camp (Eastern Timberlands: x = 9450, y = 14400)
    const eastCampX = 9450;
    const eastCampY = 14400;
    const eastCampRoadX = this.getRoadCenterX(eastCampY);
    this.drawWagonTrail([
      { x: eastCampRoadX, y: eastCampY + 80 },
      { x: eastCampRoadX + 1600, y: eastCampY - 50 },
      { x: eastCampRoadX + 3400, y: eastCampY + 40 },
      { x: eastCampX - 110, y: eastCampY },
    ]);
    if (this.textures.exists('props_campsite_tent')) {
      this.add.image(eastCampX + 74, eastCampY - 36, 'ground_shadow').setScale(1.65, 0.85).setAlpha(0.3).setDepth(eastCampY - 40);
      this.add.image(eastCampX + 74, eastCampY - 32, 'props_campsite_tent').setOrigin(0.5, 0.92).setScale(0.42).setFlipX(true).setDepth(eastCampY - 32);
      this.blockers.push({ x: eastCampX + 74, y: eastCampY - 44, r: 64 });
    }
    this.placeUsableCampfire(eastCampX - 48, eastCampY + 16, 'sr_eastwood_watch_fire', 'Eastwood Ranger Watch-Campfire');
    const eastCacheOpen = gameStore.discoveredSites.has('sr_eastwood_watch');
    const eastCacheSprite = this.textures.exists('props_cache')
      ? this.add
          .image(eastCampX + 12, eastCampY + 48, eastCacheOpen && this.textures.exists('props_cache_open') ? 'props_cache_open' : 'props_cache')
          .setOrigin(0.5, 0.9)
          .setScale(0.35)
          .setDepth(eastCampY + 48)
      : null;
    this.interactives.push({
      id: 'sr_poi_eastwood_watch',
      x: eastCampX + 12,
      y: eastCampY + 52,
      radius: 105,
      label: eastCacheOpen ? 'Inspect Eastwood Watch-Camp Cache' : 'Open Eastwood Ranger Supply Cache',
      onInteract: () => {
        const firstVisit = !gameStore.discoveredSites.has('sr_eastwood_watch');
        let rewardText = '+2 Revival Tonics';
        let grantedGearId: string | null = null;
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_eastwood_watch');
          let grantedLlewGear = false;
          if (gameStore.isLlewPartyActive()) {
            const gearId = gameStore.pickNextLlewTreasureGear();
            if (gearId && gameStore.grantEquipment(gearId)) {
              const def = gameStore.getEquipmentDef(gearId);
              if (def) {
                grantedLlewGear = true;
                grantedGearId = gearId;
                const cmp = gameStore.describeEquipmentChestComparison(gearId);
                rewardText = `⚔ ${def.name}${cmp.comparisonText ? `\n${cmp.comparisonText}` : ''}`;
              }
            }
          }
          if (!grantedLlewGear) {
            gameStore.stats.revivalTonics += 2;
          }
          if (eastCacheSprite && this.textures.exists('props_cache_open')) {
            eastCacheSprite.setTexture('props_cache_open');
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          audioManager.playSfx('victory');
        } else {
          audioManager.playSfx('click');
        }
        const equipActions = grantedGearId
          ? gameStore.describeEquipmentChestComparison(grantedGearId).equipOptions.map((opt) => ({
              label: opt.label,
              onClick: () => {
                audioManager.playSfx('click');
                gameStore.equipItem(opt.member, grantedGearId!);
                gameEvents.emit('ui:close-dialogue');
              },
            }))
          : [];
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Eastwood Ranger Watch-Camp',
          portrait: gameStore.isLlewPartyActive() ? 'pemberton' : 'duo',
          speakerTone: gameStore.isLlewPartyActive() ? 'llew' : 'brent',
          body: firstVisit
            ? `Found: ${rewardText}`
            : 'The ranger watch-camp rests quietly beneath the tall eastern pines. The nearby campfire is still ready if you need to rest or cook.',
          actions: [
            ...equipActions,
            { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });

    // POI 8: Riverbend Smuggler's Hoard (SW Moor: x = -1620, y = 22100)
    const hoardX = -1620;
    const hoardY = 22100;
    const hoardRoadX = this.getRoadCenterX(hoardY);
    this.drawWagonTrail([
      { x: hoardRoadX, y: hoardY + 120 },
      { x: hoardRoadX - 1800, y: hoardY + 40 },
      { x: hoardRoadX - 3800, y: hoardY - 60 },
      { x: hoardX + 100, y: hoardY },
    ]);
    const hoardOpen = gameStore.discoveredSites.has('sr_smugglers_hoard');
    const hoardSprite = this.textures.exists('props_cache')
      ? this.add
          .image(hoardX, hoardY, hoardOpen && this.textures.exists('props_cache_open') ? 'props_cache_open' : 'props_cache')
          .setOrigin(0.5, 0.9)
          .setScale(0.38)
          .setDepth(hoardY)
      : null;
    if (this.textures.exists('props_boulder')) {
      this.add.image(hoardX - 88, hoardY - 26, 'props_boulder').setOrigin(0.5, 0.9).setScale(0.38).setDepth(hoardY - 26);
      this.add.image(hoardX + 84, hoardY - 34, 'props_boulder').setOrigin(0.5, 0.9).setScale(0.32).setDepth(hoardY - 34);
      this.blockers.push({ x: hoardX - 88, y: hoardY - 32, r: 34 });
      this.blockers.push({ x: hoardX + 84, y: hoardY - 38, r: 28 });
    }
    this.interactives.push({
      id: 'sr_poi_smugglers_hoard',
      x: hoardX,
      y: hoardY + 16,
      radius: 108,
      label: hoardOpen ? 'Inspect Riverbend Smuggler\'s Hoard' : 'Loot Riverbend Smuggler\'s Hoard',
      onInteract: () => {
        const firstVisit = !gameStore.discoveredSites.has('sr_smugglers_hoard');
        let rewardText = '+150 Coin';
        let grantedGearId: string | null = null;
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_smugglers_hoard');
          let grantedLlewGear = false;
          if (gameStore.isLlewPartyActive()) {
            const gearId = gameStore.pickNextLlewTreasureGear();
            if (gearId && gameStore.grantEquipment(gearId)) {
              const def = gameStore.getEquipmentDef(gearId);
              if (def) {
                grantedLlewGear = true;
                grantedGearId = gearId;
                const cmp = gameStore.describeEquipmentChestComparison(gearId);
                rewardText = `⚔ ${def.name}${cmp.comparisonText ? `\n${cmp.comparisonText}` : ''}`;
              }
            }
          }
          if (!grantedLlewGear) {
            gameStore.stats.coin += 150;
          }
          if (hoardSprite && this.textures.exists('props_cache_open')) {
            hoardSprite.setTexture('props_cache_open');
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          audioManager.playSfx('victory');
        } else {
          audioManager.playSfx('click');
        }
        const equipActions = grantedGearId
          ? gameStore.describeEquipmentChestComparison(grantedGearId).equipOptions.map((opt) => ({
              label: opt.label,
              onClick: () => {
                audioManager.playSfx('click');
                gameStore.equipItem(opt.member, grantedGearId!);
                gameEvents.emit('ui:close-dialogue');
              },
            }))
          : [];
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Riverbend Smuggler\'s Hoard',
          portrait: gameStore.isLlewPartyActive() ? 'hawke' : 'path',
          speakerTone: gameStore.isLlewPartyActive() ? 'llew' : 'path',
          body: firstVisit
            ? `Found: ${rewardText}`
            : 'The tar-sealed smuggler\'s chest stands open beside the boulders above the southern riverbend.',
          actions: [
            ...equipActions,
            { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });

    // POI 9: Amber Cliff Shrine (SE Lowlands: x = 8350, y = 26600)
    const amberX = 8350;
    const amberY = 26600;
    const amberRoadX = this.getRoadCenterX(amberY);
    this.drawWagonTrail([
      { x: amberRoadX, y: amberY - 110 },
      { x: amberRoadX + 1350, y: amberY - 30 },
      { x: amberRoadX + 2700, y: amberY + 45 },
      { x: amberX - 95, y: amberY },
    ]);
    if (this.textures.exists('props_shrine')) {
      this.add.image(amberX, amberY - 2, 'ground_shadow').setScale(1.35, 0.78).setAlpha(0.32).setDepth(amberY - 4);
      this.add.image(amberX, amberY, 'props_shrine').setOrigin(0.5, 0.92).setScale(0.5).setDepth(amberY);
      this.addLanternGlow(amberX, amberY - 68, 0xffd088, 1.5, 0.42);
      this.blockers.push({ x: amberX, y: amberY - 14, r: 48 });
    }
    this.interactives.push({
      id: 'sr_poi_amber_cliff_shrine',
      x: amberX,
      y: amberY + 26,
      radius: 112,
      label: 'Pray at the Amber Cliff Shrine',
      onInteract: () => {
        audioManager.playSfx('heal');
        const firstVisit = !gameStore.discoveredSites.has('sr_amber_cliff_shrine');
        if (firstVisit) {
          gameStore.discoveredSites.add('sr_amber_cliff_shrine');
          gameStore.stats.xp += 65;
          gameStore.stats.atk += 2;
          gameStore.stats.def += 2;
          gameStore.companion.atk += 2;
          gameStore.companion.def += 2;
          gameStore.sullivan.atk += 2;
          gameStore.sullivan.def += 2;
        }
        gameStore.stats.hp = gameStore.stats.maxHp;
        gameStore.stats.mp = gameStore.stats.maxMp;
        gameStore.companion.hp = gameStore.companion.maxHp;
        gameStore.companion.mp = gameStore.companion.maxMp;
        gameStore.sullivan.hp = gameStore.sullivan.maxHp;
        gameStore.sullivan.mp = gameStore.sullivan.maxMp;
        void gameStore.saveNow();
        gameStore.emitHudUpdate();
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Amber Cliff Shrine',
          portrait: 'path',
          speakerTone: 'path',
          body:
            'Warm amber moss drapes a sandstone archway overlooking the south-eastern lowlands. As you pause in quiet reflection, a golden breeze steadies every heartbeat in the party.' +
            (firstVisit
              ? '\n\n✦ Discovered Amber Cliff Shrine (+65 XP, Permanent +2 ATK & +2 DEF to the entire party, & Full HP/WP Restored)!'
              : '\n\n✦ Full HP & WP Restored!'),
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // Outer-edge fence-line POIs & discoveries along the west-most and east-most basins
    const outerPois: Array<{
      id: string;
      siteKey: string;
      side: 'west' | 'east';
      y: number;
      inset: number;
      tex: string;
      scale: number;
      label: string;
      speaker: string;
      portrait: 'brent' | 'path' | 'nick';
      tone: 'brent' | 'path' | 'sullivan';
      body: string;
      rewardSummary: string;
      applyReward: () => void;
      isShrine?: boolean;
    }> = [
      {
        id: 'sr_poi_west_lantern_cairn',
        siteKey: 'sr_west_lantern_cairn',
        side: 'west',
        y: 6200,
        inset: 420,
        tex: 'props_shrine',
        scale: 0.44,
        label: 'Inspect West-Ridge Lantern Cairn',
        speaker: 'West-Ridge Lantern Cairn',
        portrait: 'brent',
        tone: 'brent',
        body: 'Stacked neatly beside the weathered western fence stands an old drover\'s lantern cairn, a tin weatherproof box tucked beneath the capstone holding gleaming brass clockwork gears.',
        rewardSummary: '+3 Brass Gears',
        applyReward: () => {
          gameStore.addSalvage({ brass_gears: 3 });
        },
      },
      {
        id: 'sr_poi_west_hunters_blind',
        siteKey: 'sr_west_hunters_blind',
        side: 'west',
        y: 14800,
        inset: 460,
        tex: 'props_supply_crate',
        scale: 0.42,
        label: 'Search Moss-Grown Hunter\'s Blind',
        speaker: 'Moss-Grown Hunter\'s Blind',
        portrait: 'nick',
        tone: 'sullivan',
        body: 'Half-hidden by wild heather along the western boundary sits an old Hunter scout blind. Inside a waxed oilskin satchel lie two sealed Revival Tonics.',
        rewardSummary: '+2 Revival Tonics',
        applyReward: () => {
          gameStore.stats.revivalTonics += 2;
        },
      },
      {
        id: 'sr_poi_west_boundary_bell',
        siteKey: 'sr_west_boundary_bell',
        side: 'west',
        y: 23600,
        inset: 440,
        tex: 'props_shrine',
        scale: 0.48,
        label: 'Ring the Western Boundary Bell Shrine',
        speaker: 'Western Boundary Bell Shrine',
        portrait: 'path',
        tone: 'path',
        body: 'A weathered bronze wayside bell hangs beneath a mossy stone arch near the far western fence. Its clear, resonant note rolls gently across the valley, warming weary limbs and fortifying the party\'s vitality.',
        rewardSummary: 'Permanent +10 Party Max HP & Full HP/WP Restored',
        isShrine: true,
        applyReward: () => {
          gameStore.stats.maxHp += 10;
          gameStore.companion.maxHp += 10;
          gameStore.sullivan.maxHp += 10;
        },
      },
      {
        id: 'sr_poi_east_tinker_cart',
        siteKey: 'sr_east_tinker_cart',
        side: 'east',
        y: 7800,
        inset: 430,
        tex: 'props_supply_crate',
        scale: 0.44,
        label: 'Salvage Overturned Tinker\'s Handcart',
        speaker: 'Overturned Tinker\'s Handcart',
        portrait: 'brent',
        tone: 'brent',
        body: 'Wedged against the eastern fence-line sits a long-abandoned tinker\'s handcart overgrown with clover. Its bolted toolbox still holds a pristine bundle of coiled springs.',
        rewardSummary: '+4 Coiled Springs',
        applyReward: () => {
          gameStore.addSalvage({ coiled_springs: 4 });
        },
      },
      {
        id: 'sr_poi_east_fence_milestone',
        siteKey: 'sr_east_fence_milestone',
        side: 'east',
        y: 16600,
        inset: 460,
        tex: 'props_road_signpost',
        scale: 0.42,
        label: 'Inspect East-Fence Wayfarer Cache',
        speaker: 'East-Fence Wayfarer Cache',
        portrait: 'path',
        tone: 'path',
        body: 'Carved with faded highland mileage marks near the eastern pasture fence, this old boundary stone conceals a dry stone hollow stocked with emergency Traveler\'s Cordials left for road patrols.',
        rewardSummary: '+3 Traveler\'s Cordials',
        applyReward: () => {
          gameStore.stats.potions += 3;
        },
      },
      {
        id: 'sr_poi_east_sunstone_cairn',
        siteKey: 'sr_east_sunstone_cairn',
        side: 'east',
        y: 25200,
        inset: 450,
        tex: 'props_shrine',
        scale: 0.48,
        label: 'Rest at the East-Boundary Sunstone Cairn',
        speaker: 'East-Boundary Sunstone Cairn',
        portrait: 'nick',
        tone: 'sullivan',
        body: 'Sunlight pools across a circle of pale highland stones tucked right beside the eastern perimeter fence. A calm hum steadies the party\'s focus and deepens everyone\'s reserve of Will.',
        rewardSummary: '+70 XP, Permanent +6 Party Max WP & Full HP/WP Restored',
        isShrine: true,
        applyReward: () => {
          gameStore.stats.xp += 70;
          gameStore.stats.maxMp += 6;
          gameStore.companion.maxMp += 6;
          gameStore.sullivan.maxMp += 6;
        },
      },
    ];

    for (const poi of outerPois) {
      const b = getSouthernBoundsAtY(poi.y);
      const px = poi.side === 'west' ? b.minX + poi.inset : b.maxX - poi.inset;
      const py = poi.y;
      const texKey = this.textures.exists(poi.tex) ? poi.tex : 'props_shrine';
      this.add.image(px, py - 2, 'ground_shadow').setScale(1.15, 0.68).setAlpha(0.32).setDepth(py - 4);
      this.add.image(px, py, texKey).setOrigin(0.5, 0.92).setScale(poi.scale).setDepth(py);
      this.addLanternGlow(px, py - 52, poi.isShrine ? 0xffd584 : 0xffe4a8, 1.25, 0.36);
      this.blockers.push({ x: px, y: py - 12, r: 40 });
      this.interactives.push({
        id: poi.id,
        x: px,
        y: py + 24,
        radius: 112,
        label: poi.label,
        onInteract: () => {
          audioManager.playSfx(poi.isShrine ? 'heal' : 'click');
          const firstVisit = !gameStore.discoveredSites.has(poi.siteKey);
          if (firstVisit) {
            gameStore.discoveredSites.add(poi.siteKey);
            poi.applyReward();
          }
          if (poi.isShrine) {
            gameStore.stats.hp = gameStore.stats.maxHp;
            gameStore.stats.mp = gameStore.stats.maxMp;
            gameStore.companion.hp = gameStore.companion.maxHp;
            gameStore.companion.mp = gameStore.companion.maxMp;
            gameStore.sullivan.hp = gameStore.sullivan.maxHp;
            gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: poi.speaker,
            portrait: poi.portrait,
            speakerTone: poi.tone,
            body:
              poi.body +
              (firstVisit
                ? `\n\n✦ Discovered ${poi.speaker} (${poi.rewardSummary})!`
                : poi.isShrine
                  ? '\n\n✦ Full HP & WP Restored!'
                  : '\n\n✦ Already searched—nothing further remains inside.'),
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }
  }

  /**
   * Wide winding watercolor river (wider than the northern map's rivers) with
   * flat hand-drawn watercolor log bridges angled cleanly at every crossing.
   */
  private buildWideRiverAndBridges(): void {
    // Two wide, sweeping river channels meandering west-to-east across the entire widened valley
    const riverDefs: Array<{ points: Array<{ x: number; y: number }>; baseHalfW: number }> = [
      {
        baseHalfW: 158, // ~316px wide river!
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
      },
      {
        baseHalfW: 166, // ~332px wide southern river!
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
      },
    ];

    const waterGfx = this.add.graphics().setDepth(-82);
    const hasWaterTile = this.textures.exists('river_water_tile');

    for (let rIdx = 0; rIdx < riverDefs.length; rIdx++) {
      const def = riverDefs[rIdx];
      const spline = new Phaser.Curves.Spline(def.points.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
      const totalLen = spline.getLength();
      const sampleCount = Math.max(80, Math.round(totalLen / 90));
      const samples: RiverSample[] = [];

      for (let i = 0; i <= sampleCount; i++) {
        const u = i / sampleCount;
        const pt = spline.getPoint(u);
        const tan = spline.getTangent(u).normalize();
        const nx = -tan.y;
        const ny = tan.x;
        const swell = 1 + 0.14 * Math.sin(u * Math.PI * 5 + rIdx * 2.1);
        samples.push({ x: pt.x, y: pt.y, nx, ny, halfW: def.baseHalfW * swell });
      }
      this.riverSamples.push(samples);

      // Build ribbon polygons for sandy bank, turquoise shallows, and deep slate-blue center current
      const buildRibbonPoly = (pad: number, scaleW = 1): Phaser.Math.Vector2[] => {
        const pts: Phaser.Math.Vector2[] = [];
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const w = s.halfW * scaleW + pad;
          pts.push(new Phaser.Math.Vector2(s.x + s.nx * w, s.y + s.ny * w));
        }
        for (let i = samples.length - 1; i >= 0; i--) {
          const s = samples[i];
          const w = s.halfW * scaleW + pad;
          pts.push(new Phaser.Math.Vector2(s.x - s.nx * w, s.y - s.ny * w));
        }
        return pts;
      };

      // Sandy mossy shoreline wash
      waterGfx.fillStyle(0x9b8c6b, 0.54);
      waterGfx.fillPoints(buildRibbonPoly(24), true);

      // Main watercolor river channel
      waterGfx.fillStyle(0x6fa8a8, 0.92);
      waterGfx.fillPoints(buildRibbonPoly(2), true);

      // Soft seafoam shallows edge
      waterGfx.fillStyle(0x9fd0cc, 0.38);
      waterGfx.fillPoints(buildRibbonPoly(-10, 0.92), true);

      // Deeper muted slate-blue center current
      waterGfx.fillStyle(0x4b748a, 0.45);
      waterGfx.fillPoints(buildRibbonPoly(0, 0.56), true);

      // Tiled water shimmer texture stamps along the channel
      if (hasWaterTile) {
        for (let i = 0; i < samples.length - 1; i += 2) {
          const a = samples[i];
          const b = samples[Math.min(samples.length - 1, i + 2)];
          const ang = Math.atan2(b.y - a.y, b.x - a.x);
          const span = Math.hypot(b.x - a.x, b.y - a.y);
          this.add
            .image((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 'river_water_tile')
            .setDisplaySize(span + 48, a.halfW * 1.88)
            .setRotation(ang)
            .setAlpha(0.55)
            .setDepth(-81);
        }
      }

      // Delicate sepia-ink shoreline contours
      waterGfx.lineStyle(2.4, 0x4b3d2f, 0.45);
      for (const side of [1, -1]) {
        waterGfx.beginPath();
        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          const px = s.x + s.nx * side * (s.halfW + 3);
          const py = s.y + s.ny * side * (s.halfW + 3);
          if (i === 0) waterGfx.moveTo(px, py);
          else waterGfx.lineTo(px, py);
        }
        waterGfx.strokePath();
      }

      // Find exact main cobble road crossing point & angle to place a wide flat log bridge!
      let bestSample = samples[0];
      let bestDiff = Infinity;
      for (const s of samples) {
        const diff = Math.abs(s.x - this.getRoadCenterX(s.y));
        if (diff < bestDiff) {
          bestDiff = diff;
          bestSample = s;
        }
      }
      const rxAbove = this.getRoadCenterX(bestSample.y - 120);
      const rxBelow = this.getRoadCenterX(bestSample.y + 120);
      const roadAngle = Math.atan2(240, rxBelow - rxAbove);
      const bridgeLen = bestSample.halfW * 2 + 120;
      const bridgeW = 216;
      const br: BridgeRect = {
        cx: bestSample.x,
        cy: bestSample.y,
        halfW: bridgeLen * 0.5,
        halfH: bridgeW * 0.5,
        angle: roadAngle,
      };
      this.bridges.push(br);

      // Render flat hand-drawn watercolor log bridge angled cleanly along the cobblestone road
      const bridgeTex = this.textures.exists('props_bridge_log_main') ? 'props_bridge_log_main' : 'props_bridge_log_trail';
      if (this.textures.exists(bridgeTex)) {
        this.add
          .image(br.cx + 5, br.cy + 8, 'ground_shadow')
          .setDisplaySize(bridgeLen + 26, bridgeW + 18)
          .setRotation(roadAngle)
          .setAlpha(0.28)
          .setDepth(-76);
        this.add
          .image(br.cx, br.cy, bridgeTex)
          .setOrigin(0.5, 0.5)
          .setDisplaySize(bridgeLen + 16, bridgeW)
          .setRotation(roadAngle)
          .setDepth(-74);
      }

      // Bankside reeds & lily pads (strictly clear of bridges!)
      const lilyKeys = ['props_lilypad_leaves', 'props_lilypad_cream', 'props_lilypad_blush'];
      for (let i = 3; i < samples.length - 3; i += 3) {
        const s = samples[i];
        if (this.isOnBridge(s.x, s.y, 120)) continue;
        const side = i % 2 === 0 ? 1 : -1;
        const rx = s.x + s.nx * side * (s.halfW + 14);
        const ry = s.y + s.ny * side * (s.halfW + 14);
        if (this.textures.exists('props_reeds_clump') && this.hash(i * 13.7 + rIdx) < 0.45) {
          this.add.image(rx, ry, 'props_reeds_clump').setOrigin(0.5, 0.92).setScale(0.28).setDepth(ry);
        }
        if (this.hash(i * 19.1 + rIdx) < 0.35) {
          const lx = s.x + s.nx * side * (s.halfW * 0.62);
          const ly = s.y + s.ny * side * (s.halfW * 0.62);
          const lk = lilyKeys[i % lilyKeys.length];
          if (this.textures.exists(lk)) {
            this.add.image(lx, ly, lk).setScale(0.18 + this.hash(i * 7.1) * 0.08).setAlpha(0.88).setDepth(-78);
          }
        }
      }
    }
  }

  /**
   * Hunter Base Camp in the middle of the Southern Road, just off the cobble road:
   * storybook tents, usable campfire (rest, cook, portable alchemy field kit),
   * training dummies, supply crates, and 4 voiced Hunter NPCs (Marshal Dunstan,
   * Torin Vale, Maeve Holt, and Quartermaster Garret Calder with Buy/Sell shop).
   */
  private buildHunterBaseCamp(): void {
    const roadX = this.getRoadCenterX(HUNTER_CAMP_Y);
    const cx = roadX + 760;
    const cy = HUNTER_CAMP_Y;
    this.hunterCampCenter = { x: cx, y: cy };

    // Cobble/dirt spur connecting the main cobble road cleanly into the Hunter Base Camp
    this.drawWagonTrail(
      [
        { x: roadX, y: cy - 30 },
        { x: roadX + 340, y: cy - 10 },
        { x: cx - 180, y: cy + 10 },
      ],
      134
    );

    // Warm compacted earth clearing beneath the camp
    const campGfx = this.add.graphics().setDepth(-87);
    campGfx.fillStyle(0x9b8967, 0.42);
    campGfx.fillEllipse(cx, cy, 1140, 820);
    campGfx.fillStyle(0xb19e7a, 0.32);
    campGfx.fillEllipse(cx - 20, cy + 10, 860, 600);

    // Camp Banner Signpost at the camp entry
    const signX = roadX + 260;
    const signY = cy - 95;
    if (this.textures.exists('props_road_signpost')) {
      this.add.image(signX, signY, 'props_road_signpost').setOrigin(0.5, 0.94).setScale(0.35).setDepth(signY);
      this.blockers.push({ x: signX, y: signY - 8, r: 22 });
    }
    // Hand-drawn storybook stone well on the southern-west outskirts of the Hunter Base Camp
    const wellX = cx - 420;
    const wellY = cy + 255;
    if (this.textures.exists('props_camp_stone_well')) {
      this.add.image(wellX, wellY - 4, 'ground_shadow').setScale(1.35, 0.72).setAlpha(0.32).setDepth(wellY - 6);
      this.add.image(wellX, wellY, 'props_camp_stone_well').setOrigin(0.5, 0.92).setScale(0.38).setDepth(wellY);
      this.blockers.push({ x: wellX, y: wellY - 14, r: 44 });
      this.interactives.push({
        id: 'sr_camp_stone_well',
        x: wellX,
        y: wellY + 18,
        radius: 108,
        label: 'Draw Cool Water from the Camp Well',
        onInteract: () => {
          audioManager.playSfx('heal');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hunter Camp Stone Well',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'You crank the weathered oak windlass and draw up a bucket of crisp, cold spring water. After a refreshing drink, the dust of the Southern Road feels far lighter.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // 3 Storybook Tents framing the camp perimeter
    const tents = [
      { x: cx - 220, y: cy - 230, scale: 0.44, flip: false },
      { x: cx + 230, y: cy - 220, scale: 0.46, flip: true },
      { x: cx + 310, y: cy + 170, scale: 0.42, flip: true },
    ];
    for (const t of tents) {
      if (this.textures.exists('props_campsite_tent')) {
        this.add.image(t.x, t.y - 4, 'ground_shadow').setScale(1.85, 0.95).setAlpha(0.32).setDepth(t.y - 6);
        this.add.image(t.x, t.y, 'props_campsite_tent').setOrigin(0.5, 0.92).setScale(t.scale).setFlipX(t.flip).setDepth(t.y);
        this.blockers.push({ x: t.x, y: t.y - 22, r: 72 });
      }
    }

    // Supply crates, barrels & camp provisions
    const supplies = [
      { x: cx + 115, y: cy - 110, key: 'props_camp_supplies', scale: 0.34, r: 30 },
      { x: cx + 185, y: cy - 60, key: 'props_dungeon_crate', scale: 0.25, r: 22 },
      { x: cx + 235, y: cy - 42, key: 'props_dungeon_barrel', scale: 0.25, r: 20 },
      { x: cx - 310, y: cy - 95, key: 'props_camp_supplies', scale: 0.32, r: 28 },
    ];
    for (const s of supplies) {
      if (this.textures.exists(s.key)) {
        this.add.image(s.x, s.y - 2, 'ground_shadow').setScale(0.9, 0.55).setAlpha(0.28).setDepth(s.y - 4);
        this.add.image(s.x, s.y, s.key).setOrigin(0.5, 0.92).setScale(s.scale).setDepth(s.y);
        this.blockers.push({ x: s.x, y: s.y - 8, r: s.r });
      }
    }

    // Outdoor Field Alchemy Station (hand-drawn storybook camp brazier & field-alchemy kit beside Hunter Maeve)
    const alchX = cx + 128;
    const alchY = cy + 206;
    this.add.image(alchX, alchY + 2, 'ground_shadow').setScale(1.15, 0.62).setAlpha(0.32).setDepth(alchY - 4);
    if (this.textures.exists('props_field_alchemy_brazier')) {
      this.add
        .image(alchX, alchY + 8, 'props_field_alchemy_brazier')
        .setOrigin(0.5, 0.88)
        .setScale(0.34)
        .setDepth(alchY);
    }
    this.addLanternGlow(alchX - 18, alchY - 22, 0xff9a42, 0.95, 0.34);
    this.addLanternGlow(alchX + 16, alchY - 34, 0x72f0d4, 0.72, 0.24);
    this.blockers.push({ x: alchX, y: alchY - 4, r: 30 });
    this.add
      .text(alchX, alchY - 68, '⚗ Field Alchemy Brazier', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '12px',
        color: '#e5fff6',
        backgroundColor: 'rgba(20, 32, 28, 0.84)',
        padding: { x: 6, y: 2 },
        stroke: '#0d1916',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(alchY + 40);
    this.interactives.push({
      id: 'hunter_camp_field_alchemy_station',
      x: alchX,
      y: alchY + 12,
      radius: 92,
      label: gameStore.isLlewPartyActive()
        ? 'Use Field Alchemy Station (Hawke)'
        : 'Use Field Alchemy Station (Path)',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:open-alchemy-workbench');
      },
    });

    // Training Dummies & Sparring Corner on the south-west side of camp
    const dummies = [
      { x: cx - 260, y: cy + 175 },
      { x: cx - 155, y: cy + 215 },
    ];
    for (const d of dummies) {
      if (this.textures.exists('props_sparring_dummy')) {
        this.add.image(d.x, d.y - 2, 'ground_shadow').setScale(1.1, 0.6).setAlpha(0.3).setDepth(d.y - 4);
        this.add.image(d.x, d.y, 'props_sparring_dummy').setOrigin(0.5, 0.92).setScale(0.3).setDepth(d.y);
        this.blockers.push({ x: d.x, y: d.y - 10, r: 28 });
      }
    }

    // Camp lanterns + Crimson Dusk perimeter ward lanterns (ignite brightly during Crimson Dusk!)
    for (const lp of [
      { x: cx - 340, y: cy + 55 },
      { x: cx + 350, y: cy + 20 },
      { x: cx - 340, y: cy - 165 },
      { x: cx + 340, y: cy - 165 },
    ]) {
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(lp.x, lp.y, 'props_road_lantern').setOrigin(0.5, 0.95).setScale(0.32).setDepth(lp.y);
        this.addLanternGlow(lp.x, lp.y - 90, 0xffcf78, 1.3, 0.42);
        if (this.textures.exists('soft_glow')) {
          const wardGlow = this.add
            .image(lp.x, lp.y - 90, 'soft_glow')
            .setTint(0xff9f45)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(2.1)
            .setAlpha(gameStore.crimsonDuskActive ? 0.52 : 0)
            .setDepth(lp.y + 182);
          this.campWardLanternGlows.push(wardGlow);
        }
        this.blockers.push({ x: lp.x, y: lp.y - 6, r: 22 });
      }
    }

    // Central Usable Campfire (Rest, Cook, Portable Alchemy Field Kit)
    this.placeUsableCampfire(cx - 25, cy + 15, 'hunter_base_camp_fire', 'Hunter Base Campfire');

    // ── 4 Voiced Hunter NPCs with distinct portraits, sprites, backstories & personalities ──
    const placeHunterNpc = (cfg: {
      id: string;
      x: number;
      y: number;
      tex: string;
      scale: number;
      nameTag: string;
      prompt: string;
      onTalk: () => void;
    }) => {
      this.add.image(cfg.x, cfg.y - 2, 'ground_shadow').setScale(0.84, 0.58).setAlpha(0.36).setDepth(cfg.y - 2);
      if (this.textures.exists(cfg.tex)) {
        this.add.image(cfg.x, cfg.y, cfg.tex).setOrigin(0.5, 1).setScale(cfg.scale).setDepth(cfg.y);
      }
      this.add
        .text(cfg.x, cfg.y - Math.round(cfg.scale * 512 + 36), cfg.nameTag, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '13px',
          color: '#fff6dc',
          backgroundColor: 'rgba(30, 20, 12, 0.82)',
          padding: { x: 8, y: 2 },
          stroke: '#120b06',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(cfg.y + 8);
      this.blockers.push({ x: cfg.x, y: cfg.y - 8, r: 24 });
      this.interactives.push({
        id: cfg.id,
        x: cfg.x,
        y: cfg.y + 10,
        radius: 96,
        label: cfg.prompt,
        onInteract: cfg.onTalk,
      });
    };

    // 1. Marshal Dunstan — Grizzled Veteran Lead Hunter (Tough-love mentor to Brent, quiet respect for Path)
    placeHunterNpc({
      id: 'hunter_npc_dunstan',
      x: cx - 35,
      y: cy - 175,
      tex: 'npc_marshal_dunstan',
      scale: 0.255,
      nameTag: 'Marshal Dunstan',
      prompt: 'Speak with Marshal Dunstan (Lead Hunter)',
      onTalk: () => this.openMarshalDunstanDialogue(),
    });
    const showDunstanQuestBadge =
      !gameStore.seenStoryBeats.has('sr_missing_scout_accepted') &&
      !gameStore.seenStoryBeats.has('sr_missing_scout_rescued');
    this.dunstanQuestMarker = this.createStoryQuestBadge(
      cx - 35,
      cy - 175 - 196,
      'A New Road Ahead',
      cy - 175 + 24,
      showDunstanQuestBadge
    );

    // 2. Hunter Torin Vale — Former training comrade who teases Brent affectionately about his rookie days
    placeHunterNpc({
      id: 'hunter_npc_torin',
      x: cx - 285,
      y: cy + 115,
      tex: 'npc_hunter_rowan',
      scale: 0.245,
      nameTag: 'Hunter Torin Vale',
      prompt: 'Speak with Hunter Torin Vale',
      onTalk: () => this.openHunterTorinDialogue(),
    });

    // 3. Hunter Maeve Holt — Veteran scout-Hunter surprised at how strong Brent has become
    placeHunterNpc({
      id: 'hunter_npc_maeve',
      x: cx + 25,
      y: cy + 205,
      tex: 'npc_hunter_tamsin',
      scale: 0.205,
      nameTag: 'Hunter Maeve Holt',
      prompt: 'Speak with Hunter Maeve Holt',
      onTalk: () => this.openHunterMaeveDialogue(),
    });

    // 4. Quartermaster Garret Calder — Former sparring partner & Camp Merchant (Buy/Sell basic supplies & gear)
    placeHunterNpc({
      id: 'hunter_npc_garret',
      x: cx + 290,
      y: cy - 35,
      tex: 'npc_hunter_bram',
      scale: 0.25,
      nameTag: 'Quartermaster Garret',
      prompt: 'Trade & Talk with Quartermaster Garret Calder',
      onTalk: () => {
        audioManager.playHunterGreeting(gameStore.isLlewPartyActive() ? 'garret_llew' : 'garret');
        this.openQuartermasterShop();
      },
    });
  }

  private openMarshalDunstanDialogue(playGreeting = true): void {
    if (playGreeting) {
      audioManager.playHunterGreeting('dunstan');
    }
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Marshal Dunstan • Lead Hunter',
        portrait: 'marshal_dunstan',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Marshal Dunstan straightens his greatcoat and offers a stiff, textbook Hunter\'s salute—all formal noble deference, none of the easy camaraderie he shares with his own rough-hewn scouts.\n\n' +
          '"My lords of House Llew. Fellow sworn Hunters are always afforded courtesy in my camp, of course... though I admit we seldom see the sons of a great house riding down through the mud this far south."\n\n' +
          'His weathered eyes flick briefly over Pemberton\'s spotless twin hilts and tailored coat with quiet, understated skepticism: "Word is you three took your Hunter training in a faraway city under specialized private instructors. Fine footwork for paved courtyards, I\'m sure—just remember the southern wilds don\'t follow fencing-hall rules, my lords."',
        actions: [
          {
            label: 'Train House Llew Martial & Support Skills',
            primary: true,
            onClick: () => this.openDunstanLlewSkillTraining(),
          },
          {
            label: 'Hear Pemberton\'s Reply',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Pemberton Llew • Hunter Base Camp',
                portrait: 'pemberton',
                speakerTone: 'llew',
                body:
                  'Pemberton lifts his chin with icy aristocratic dignity: "Our instructors in the capital were masters of their craft, Marshal—and House Llew has felled more than its share of beasts without needing a lecture on mud."\n\n' +
                  'Dunstan inclines his head politely, his tone impeccably formal yet unmistakably unconvinced: "Of course, my lord. Should your city-honed methods require a warm fire or field provisions before you ride on to the Southern Pass, our camp is at House Llew\'s disposal."',
                actions: [
                  {
                    label: 'Drill Skills with Marshal Dunstan',
                    primary: true,
                    onClick: () => this.openDunstanLlewSkillTraining(),
                  },
                  { label: 'Dismissed', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
            },
          },
          { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    const lv = gameStore.stats.level;
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Marshal Dunstan • Unbroken Crimson Dusk',
        portrait: 'marshal_dunstan',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Marshal Dunstan scans the crimson horizon with a grim, weathered frown before turning back to Brent and Path.\n\n' +
          '"This Crimson Dusk isn’t breaking, lads. None of the veterans here have ever seen it hold this long—the whole camp is on edge.\n\n' +
          'Still... looking at the two of you now, I can’t help but feel a surge of pride. You’ve grown genuinely powerful, Brent—and Path’s wards and healing have turned you both into Hunters any chapter would be honored to follow. Take my Camp Ward anytime you need it."',
        actions: [
          {
            label: 'Accept Temporary Camp Ward (Full Restore & Protection)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('ward');
              this.campWardActive = true;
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
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Marshal Dunstan • Camp Ward Bestowed',
                portrait: 'marshal_dunstan',
                speakerTone: 'brent',
                suppressGreeting: true,
                body:
                  'Marshal Dunstan traces a warm amber sigil across the air. Golden light washes over Brent, Path, and Nick, mending every bruise and renewing their stamina.\n\n' +
                  '✦ Party HP, WP & SP Fully Restored! • Camp Ward Active!',
                actions: [{ label: '"Thank you, Marshal."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
          { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.crimsonDuskActive) {
      const brentTrialReadyDusk = gameStore.isMasteryTrialAvailable('brent');
      const brentTrialDoneDusk = gameStore.hasCompletedMasteryTrial('brent');
      const brentActiveJobDusk = gameStore.getActiveAdvancedJob('brent');
      const duskActions: DialoguePayload['actions'] = [
        {
          label: 'Accept Temporary Camp Ward (Full Restore & Protection)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('ward');
            this.campWardActive = true;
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
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Marshal Dunstan • Camp Ward Bestowed',
              portrait: 'marshal_dunstan',
              speakerTone: 'brent',
              suppressGreeting: true,
              body:
                'Dunstan taps the brass lantern brazier and traces a crisp Hunter field-ward across the air—a warm golden sheen settles over Brent and his companions.\n\n' +
                '"There. That\'ll keep the chill off while the red haze lingers. Watch those drifting echo wisps—they won\'t drain your strength, just whisper old memories from the ones taken. Keep your steel steady."\n\n' +
                '✦ Temporary Hunter Camp Ward active (Full HP, WP & SP restored + Dusk resilience)!',
              actions: [{ label: 'Thank You, Marshal', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          label: gameStore.isMergedStoryActive()
            ? 'Train Party Skills (Brent, Path, Orion & Hawke)'
            : 'Train Hunter Arts (Wards & Silver Lunge)',
          onClick: () => this.openDunstanSkillTraining(),
        },
      ];
      if (brentTrialReadyDusk) {
        duskActions.push({
          label: "✦ Begin Brent's Level 20 Mastery Trial (Spar Marshal Dunstan)",
          onClick: () => this.openBrentMasteryTrial(),
        });
      } else if (brentTrialDoneDusk) {
        duskActions.push({
          label: `✦ Switch Brent's Advanced Job (Current: ${brentActiveJobDusk?.title ?? 'None'})`,
          onClick: () => this.openBrentJobSelection(true),
        });
      }
      duskActions.push({ label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') });

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Marshal Dunstan • Camp on High Alert',
        portrait: 'marshal_dunstan',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Marshal Dunstan stands squarely beneath the blazing amber perimeter ward lanterns, steel hand resting on his hilt while the red haze rolls across the southern ridges.\n\n' +
          '"Hunters don\'t crawl under blankets when the red dusk rolls in, lad—we light the perimeter wards and hold our ground! If you\'re heading back out into those hollows to gather Dusk-blooming herbs or hunt, take a fresh Camp Ward—or drill your Hunter Arts right here beneath the lanterns before you step past the line."',
        actions: duskActions,
      } as DialoguePayload);
      return;
    }

    const brentTrialReady = gameStore.isMasteryTrialAvailable('brent');
    const brentTrialDone = gameStore.hasCompletedMasteryTrial('brent');
    const brentActiveJob = gameStore.getActiveAdvancedJob('brent');
    const scoutQuestAccepted = gameStore.seenStoryBeats.has('sr_missing_scout_accepted');
    const scoutRescued = gameStore.seenStoryBeats.has('sr_missing_scout_rescued');
    const sanctuaryClueDone = gameStore.seenStoryBeats.has('sr_sanctuary_clue_found');
    const actions: DialoguePayload['actions'] = [];

    if (!scoutQuestAccepted && !scoutRescued) {
      actions.push({
        label: '★ Story Quest: Ask About Leads & Missing Patrols',
        primary: true,
        onClick: () => this.openMissingScoutQuestBriefing(),
      });
    } else if (scoutQuestAccepted && !scoutRescued) {
      actions.push({
        label: '★ Check Missing Scout Patrol Trail Report',
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          const c1 = gameStore.seenStoryBeats.has('sr_scout_clue_1_found');
          const c2 = gameStore.seenStoryBeats.has('sr_scout_clue_2_found');
          const c3 = gameStore.seenStoryBeats.has('sr_scout_clue_3_found');
          const stepHint = !c1
            ? 'Start at the Mossy Stone Circle in the western hills north-west of camp—Aldric\'s patrol checked in near those monoliths first.'
            : !c2
              ? 'Follow the trail from the stone circle south-east to the Ruined Watchtower.'
              : !c3
                ? 'Track that faint crimson-gold residue deeper into the south-west hills toward the Scorched Wardstones.'
                : 'Aldric\'s bootprints broke east from the wardstones toward a rocky hollow in the south-east hills—hurry before the wild beasts overwhelm him!';
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Marshal Dunstan • Missing Scout Patrol',
            portrait: 'marshal_dunstan',
            speakerTone: 'brent',
            suppressGreeting: true,
            body:
              'Marshal Dunstan taps the brass compass pinned to his map table.\n\n' +
              `"${stepHint} Follow the golden compass arrow along the edge of the screen or check the World Map [M]—every step of the trail is marked."`,
            actions: [{ label: 'We\'re On the Trail', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    if (brentTrialReady) {
      actions.push({
        label: "✦ Begin Brent's Level 20 Mastery Trial (Spar Marshal Dunstan)",
        primary: !(!scoutQuestAccepted && !scoutRescued),
        onClick: () => this.openBrentMasteryTrial(),
      });
    } else if (brentTrialDone) {
      actions.push({
        label: `✦ Switch Brent's Advanced Job (Current: ${brentActiveJob?.title ?? 'None'})`,
        primary: false,
        onClick: () => this.openBrentJobSelection(true),
      });
    }

    actions.push(
      {
        label: gameStore.isMergedStoryActive()
          ? 'Train Party Skills (Brent, Path, Orion & Hawke)'
          : 'Train Hunter Arts (Wards & Silver Lunge)',
        primary: scoutRescued && !brentTrialReady && !brentTrialDone,
        onClick: () => this.openDunstanSkillTraining(),
      },
      {
        label: '"We made it this far south, Marshal!"',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Marshal Dunstan • Lead Hunter',
            portrait: 'marshal_dunstan',
            speakerTone: 'brent',
            suppressGreeting: true,
            body:
              'A flicker of gruff, unmistakable pride softens the old Hunter\'s scowl—gone almost before Brent can catch it.\n\n' +
              `"Hmph. Still breathing in one piece after all those miles? I'll admit it—you didn't get past the northern hills on luck alone. Back when I first took command of this southern camp after the Ridge Winter, half our recruits couldn't hold a ward past sundown. You've got real steel in you now, lad—just don't let it go to your head."\n\n` +
              'He gives a single, respectful nod toward Path: "And you—good to see someone in this party still keeps a level head and watches the flank. Keep him out of trouble. When the road south opens up, I\'ll be counting on both of you."',
            actions: [
              {
                label: 'Ask About the Southern Hills',
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Marshal Dunstan • Field Briefing',
                    portrait: 'marshal_dunstan',
                    speakerTone: 'brent',
                    suppressGreeting: true,
                    body:
                      '"The wild beasts in this central basin—Mossback Bears, Briar Treants, and Stonehide Beasts—are a far cry from roadside vermin. Stick to the cobbles if wounded, use our campfire to brew remedies, and trade with Garret before pushing deeper.\n\n' +
                      (sanctuaryClueDone
                        ? 'Scout Aldric made it back to camp safe and sound thanks to Brent, Path, and Nick. Whatever waits beyond the far south gate, the Southern Garrison will be ready when the border opens."'
                        : 'As for the far south gate? Keep your focus on these hills for now until we know what\'s stirring out there."'),
                    actions: [{ label: 'Understood, Marshal', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                  } as DialoguePayload);
                },
              },
              { label: 'Salute & Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      },
      { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') }
    );

    const masteryHint = brentTrialReady
      ? '\n\n✦ Marshal Dunstan eyes Brent\'s stance with a sharp nod: "You\'ve come a long way, Branwen—step into the ring, it\'s time to test whether you\'re ready for a Master Hunter discipline."'
      : brentTrialDone && brentActiveJob
        ? `\n\n(Active Discipline: ${brentActiveJob.title} • Rank ${gameStore.getAdvancedJobProgress('brent')?.rank ?? 1}/5)`
        : '';
    const scoutHint = !scoutQuestAccepted && !scoutRescued
      ? '\n\n★ Marshal Dunstan\'s brow furrows as he glances toward a folded ridge map—one of his southern scout patrols is overdue.'
      : '';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Lead Hunter',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      suppressGreeting: true,
      body:
        'Marshal Dunstan folds his arms across his greatcoat, eyeing Brent\'s stance like a veteran drill-master.\n\n' +
        '"Stand straight, lad. Your shoulder still drops when you halt—keep your footwork tight on these southern slopes."' +
        scoutHint +
        masteryHint,
      actions,
    } as DialoguePayload);
  }

  private openMissingScoutQuestBriefing(): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Missing Scout Patrol',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      suppressGreeting: true,
      body:
        'Marshal Dunstan unrolls a weathered parchment map of the Southern Road across a supply crate, weighting its corners with iron lantern-hooks.\n\n' +
        '"You\'re asking if anyone spotted a tall, soft-spoken stranger escorting a noblewoman and a quiet lad down this highway? Funny thing—Scout Aldric sent back a signal-bird two evenings ago saying he\'d spotted an unbothered traveler in fine dark-trimmed clothes walking right past the wild beasts without drawing a blade.\n\n' +
        'Aldric went into the hills to tail him... and hasn\'t reported back since."',
      actions: [
        {
          label: 'Accept Story Quest: Missing Scout Patrol',
          primary: true,
          onClick: () => {
            audioManager.playSfx('levelup');
            gameStore.seenStoryBeats.add('sr_missing_scout_accepted');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            this.rebuildMissingScoutVisuals();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Missing Scout Patrol • Trail Through the Hills',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Brent exchanges a sharp, determined look with Path and Nick before nodding firmly to Marshal Dunstan.\n\n' +
                '"We\'ll find Scout Aldric and pick up that traveler\'s trail, Marshal!"\n\n' +
                'Dunstan taps a mossy stone circle inked north-west of camp: "Start at the Mossy Stone Circle in the western hills—that was Aldric\'s first relay point. Follow every clue he left across the ridges, and bring my scout back in one piece."\n\n' +
                '✦ Story Quest Started: Missing Scout Patrol — Investigate the first clue near the Mossy Stone Circle (follow the golden compass arrow & World Map [M])!',
              actions: [
                {
                  label: 'Follow the Trail!',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          },
        },
        {
          label: 'Prepare First & Return Shortly',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openDunstanLlewSkillTraining(feedback?: string): void {
    audioManager.playSfx('click');
    const actions: DialoguePayload['actions'] = [];
    const broLines: Record<'pemberton' | 'orion' | 'hawke', string[]> = {
      pemberton: [],
      orion: [],
      hawke: [],
    };
    let allMaxed = true;
    let hasHigherLocked = false;

    const broLabel = (bro: 'pemberton' | 'orion' | 'hawke'): string =>
      bro === 'pemberton'
        ? 'Pemberton (Rapiers & Leadership)'
        : bro === 'orion'
          ? 'Orion (War Axe & Brawler)'
          : 'Hawke (Greatsword & Tactics)';

    const pemAbsent = gameStore.isPembertonAbsent();
    for (const skillId of LLEW_SKILL_ORDER) {
      const current = gameStore.getLlewSkillSpec(skillId);
      if (pemAbsent && current.brother === 'pemberton') continue;
      const unlocked = gameStore.isLlewSkillUnlocked(skillId);
      const next = gameStore.getNextLlewSkillSpec(skillId);
      const broLv = gameStore.getLlewBrotherEffectiveLevel(current.brother);
      const targetLines = broLines[current.brother];

      if (!unlocked) {
        allMaxed = false;
        hasHigherLocked = true;
        targetLines.push(
          `🔒 ${current.title} — Unlocks at Pemberton Lv. ${LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner} (${current.summary})`
        );
        continue;
      }

      if (!next) {
        targetLines.push(`✓ ${current.title} (Max Rank) — ${current.summary}`);
        continue;
      }

      allMaxed = false;
      if (broLv >= next.minLevel) {
        const coinOk = gameStore.stats.coin >= next.coinCost;
        targetLines.push(`• ${current.title} → ${next.title} (${next.coinCost} Coin) — ${next.summary}`);
        actions.push({
          label: `Train ${next.shortTitle} (${next.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: broLabel(next.brother),
          onClick: () => {
            const res = gameStore.trainLlewSkillUpgrade(skillId);
            if (res.ok) {
              audioManager.playSfx('levelup');
              this.openDunstanLlewSkillTraining(
                `${res.title} mastered! Your battle menu now uses the upgraded tier.\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openDunstanLlewSkillTraining(`Marshal Dunstan grunts: "${res.reason}"`);
            }
          },
        });
      } else {
        hasHigherLocked = true;
        targetLines.push(
          `• ${current.title} (Current) — Next: ${next.title} unlocks at Lv. ${next.minLevel} (${next.coinCost} Coin)`
        );
      }
    }

    const pemLv = gameStore.getLlewBrotherEffectiveLevel('pemberton');
    const oriLv = gameStore.getLlewBrotherEffectiveLevel('orion');
    const hwkLv = gameStore.getLlewBrotherEffectiveLevel('hawke');

    const groupedSections: string[] = [
      ...(!pemAbsent ? [`【 Pemberton • Lv. ${pemLv} — Rapiers & Leadership 】\n${broLines.pemberton.join('\n')}`] : []),
      `【 Orion • Lv. ${oriLv} — War Axe & Brawler 】\n${broLines.orion.join('\n')}`,
      `【 Hawke • Lv. ${hwkLv} — Greatsword & Tactics 】\n${broLines.hawke.join('\n')}`,
    ];
    if (!allMaxed && actions.length === 0 && hasHigherLocked) {
      groupedSections.push(
        pemAbsent
          ? '• Higher martial tiers unlock as Orion and Hawke gain levels.'
          : '• Higher martial and leadership tiers unlock as Pemberton, Orion, and Hawke gain levels.'
      );
    }

    actions.push({
      label: allMaxed ? 'Salute Marshal Dunstan' : 'Return Later',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • House Llew Field Drills',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      shopLayout: true,
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        (feedback ? `${feedback}\n\n` : '') +
        (allMaxed
          ? '"Hmph—credit where it\'s due, my lords. Pemberton\'s leadership, Orion\'s grit, and Hawke\'s steel are all sharpened to master rank."\n\n'
          : `"If House Llew wants drills built for the southern wilds rather than a parlor floor, put down your Coin and step into the ring. (${gameStore.stats.coin} Coin)"\n\n`) +
        groupedSections.join('\n\n'),
      actions,
    } as DialoguePayload);
  }

  private openDunstanSkillTraining(feedback?: string): void {
    audioManager.playSfx('click');
    const actions: DialoguePayload['actions'] = [];
    const brentLines: string[] = [];
    const pathLines: string[] = [];
    let brentHasHigherLocked = false;
    let pathHasHigherLocked = false;

    for (const art of HUNTER_WARD_ARTS) {
      const learned = gameStore.learnedHunterWards.has(art.id);
      if (learned) {
        brentLines.push(`✓ ${art.name} (Mastered) — ${art.summary}`);
      } else if (gameStore.stats.level >= art.minLevel) {
        const coinOk = gameStore.stats.coin >= art.coinCost;
        brentLines.push(`• ${art.name} — ${art.coinCost} Coin: ${art.summary}`);
        actions.push({
          label: `Brent: Learn ${art.shortName} (${art.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: `Brent (Lv. ${gameStore.stats.level}) — Hunter Arts & Blade`,
          onClick: () => {
            const res = gameStore.learnHunterWard(art.id);
            if (res.ok) {
              audioManager.playSfx('ward');
              this.openDunstanSkillTraining(`Brent mastered ${art.name}! (${art.description})`);
            } else {
              audioManager.playSfx('click');
              this.openDunstanSkillTraining(`Marshal Dunstan grunts: "${res.reason}"`);
            }
          },
        });
      } else {
        brentHasHigherLocked = true;
      }
    }

    const nextLungeRank = gameStore.silverLungeRank + 1;
    const nextLunge = SILVER_LUNGE_UPGRADES[nextLungeRank];
    if (nextLunge) {
      if (gameStore.stats.level >= nextLunge.minLevel) {
        const coinOk = gameStore.stats.coin >= nextLunge.coinCost;
        brentLines.push(`• ${nextLunge.title} — ${nextLunge.coinCost} Coin: ${nextLunge.summary}`);
        actions.push({
          label: `Brent: Upgrade ${nextLunge.shortTitle} (${nextLunge.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: `Brent (Lv. ${gameStore.stats.level}) — Hunter Arts & Blade`,
          onClick: () => {
            const res = gameStore.trainSilverLungeUpgrade();
            if (res.ok) {
              audioManager.playSfx('levelup');
              this.openDunstanSkillTraining(`Brent mastered ${res.title}! (${res.description})`);
            } else {
              audioManager.playSfx('click');
              this.openDunstanSkillTraining(`Marshal Dunstan grunts: "${res.reason}"`);
            }
          },
        });
      } else {
        brentHasHigherLocked = true;
        brentLines.push(
          `• ${gameStore.getSilverLungeSpec().title} (Current) — Next: ${nextLunge.title} unlocks at Lv. ${nextLunge.minLevel} (${nextLunge.coinCost} Coin)`
        );
      }
    } else {
      const maxLunge = SILVER_LUNGE_UPGRADES[SILVER_LUNGE_UPGRADES.length - 1];
      brentLines.push(`✓ ${maxLunge.title} (Max Rank Mastered) — ${maxLunge.summary}`);
    }

    if (brentHasHigherLocked && brentLines.length === 0) {
      brentLines.push('• More advanced Hunter techniques will open for training as Brent grows stronger.');
    }

    // Path's Oakbreaker Quarterstaff Drills (B Story special exception by Marshal Dunstan)
    const curOak = gameStore.getOakbreakerSpec();
    const oakUnlocked = gameStore.isPathCoreSkillUnlocked('oakbreaker');
    const nextOakRank = gameStore.oakbreakerRank + 1;
    const nextOak = OAKBREAKER_UPGRADES[nextOakRank];
    if (!oakUnlocked) {
      pathHasHigherLocked = true;
      pathLines.push(
        `🔒 Oakbreaker — Unlocks at Path Lv. ${PATH_CORE_SKILL_UNLOCKS.oakbreaker} before advanced staff drills can begin.`
      );
    } else if (nextOak) {
      if (gameStore.companion.level >= nextOak.minLevel) {
        const coinOk = gameStore.stats.coin >= nextOak.coinCost;
        pathLines.push(`• ${curOak.title} → ${nextOak.title} (${nextOak.coinCost} Coin) — ${nextOak.summary}`);
        actions.push({
          label: `Path: Upgrade ${nextOak.shortTitle} (${nextOak.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: `Path (Lv. ${gameStore.companion.level}) — Quarterstaff Drills`,
          onClick: () => {
            const res = gameStore.trainOakbreakerUpgrade();
            if (res.ok) {
              audioManager.playSfx('levelup');
              this.openDunstanSkillTraining(
                `Path mastered ${res.title}! Oakbreaker now hits harder and scales deeper into higher levels.\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openDunstanSkillTraining(`Marshal Dunstan grunts: "${res.reason}"`);
            }
          },
        });
      } else {
        pathHasHigherLocked = true;
        pathLines.push(
          `• ${curOak.title} (Current) — Next: ${nextOak.title} unlocks at Path Lv. ${nextOak.minLevel} (${nextOak.coinCost} Coin)`
        );
      }
    } else {
      const maxOak = OAKBREAKER_UPGRADES[OAKBREAKER_UPGRADES.length - 1];
      pathLines.push(`✓ ${maxOak.title} (Max Rank Mastered) — ${maxOak.summary}`);
    }

    const groupedSections: string[] = [
      `【 Brent • Lv. ${gameStore.stats.level} — Hunter Arts & Blade Mastery 】\n${brentLines.join('\n')}`,
      `【 Path • Lv. ${gameStore.companion.level} — Quarterstaff Drills (Special Exception) 】\n${pathLines.join('\n')}`,
    ];

    const isMerged = gameStore.isMergedStoryActive();
    let broHasHigherLocked = false;
    if (isMerged) {
      const orionLines: string[] = [];
      const hawkeLines: string[] = [];
      const oriLv = gameStore.getLlewBrotherEffectiveLevel('orion');
      const hwkLv = gameStore.getLlewBrotherEffectiveLevel('hawke');

      for (const skillId of LLEW_SKILL_ORDER) {
        const current = gameStore.getLlewSkillSpec(skillId);
        if (current.brother === 'pemberton') continue;
        const next = gameStore.getNextLlewSkillSpec(skillId);
        const isOrion = current.brother === 'orion';
        const broLv = isOrion ? oriLv : hwkLv;
        const broName = isOrion ? 'Orion' : 'Hawke';
        const broCategory = isOrion
          ? `Orion (Lv. ${oriLv}) — War Axe & Brawler`
          : `Hawke (Lv. ${hwkLv}) — Greatsword & Tactics`;
        const targetLines = isOrion ? orionLines : hawkeLines;

        if (!next) {
          targetLines.push(`✓ ${current.title} (Max Rank Mastered) — ${current.summary}`);
          continue;
        }
        if (broLv >= next.minLevel) {
          const coinOk = gameStore.stats.coin >= next.coinCost;
          targetLines.push(`• ${current.title} → ${next.title} (${next.coinCost} Coin) — ${next.summary}`);
          actions.push({
            label: `${broName}: Train ${next.shortTitle} (${next.coinCost} Coin)`,
            primary: coinOk && actions.length === 0,
            category: broCategory,
            onClick: () => {
              const res = gameStore.trainLlewSkillUpgrade(skillId);
              if (res.ok) {
                audioManager.playSfx('levelup');
                this.openDunstanSkillTraining(
                  `${broName} mastered ${res.title}! ${broName}'s battle menu now uses the upgraded tier.\n(${res.description})`
                );
              } else {
                audioManager.playSfx('click');
                this.openDunstanSkillTraining(`Marshal Dunstan grunts: "${res.reason}"`);
              }
            },
          });
        } else {
          broHasHigherLocked = true;
          targetLines.push(
            `• ${current.title} (Current) — Next: ${next.title} unlocks at ${broName} Lv. ${next.minLevel} (${next.coinCost} Coin)`
          );
        }
      }

      groupedSections.push(
        `【 Orion • Lv. ${oriLv} — War Axe & Brawler 】\n${orionLines.join('\n')}`,
        `【 Hawke • Lv. ${hwkLv} — Greatsword & Tactics 】\n${hawkeLines.join('\n')}`
      );
    }

    if (actions.length === 0 && (brentHasHigherLocked || pathHasHigherLocked || broHasHigherLocked)) {
      groupedSections.push(
        isMerged
          ? '• Higher skill ranks unlock as Brent, Path, Orion, and Hawke gain levels.'
          : '• Higher skill ranks unlock as Brent and Path gain levels.'
      );
    }

    actions.push({
      label: 'Back to Marshal Dunstan',
      onClick: () => this.openMarshalDunstanDialogue(false),
    });

    const introQuote = isMerged
      ? '"Keep your guard crisp and your steel true, Branwen—and since House Llew\'s boys are riding beside you now, Orion and Hawke are welcome in the sparring ring too. I\'ll keep Path\'s quarterstaff drills sharp as well; put down your Coin and let\'s get to work."'
      : '"Keep your guard crisp and your steel true, Branwen. As for your tall friend with the oak staff—the Hunters don\'t ordinarily train magic-users, and don\'t go spreading word around the garrison that I\'ve gone soft. Still, Path\'s your companion and he\'s kept you breathing on these roads, so I\'ll make an exception and drill his quarterstaff form too."';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Hunter Skill Training',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      shopLayout: true,
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        (feedback ? `${feedback}\n\n` : '') +
        `Purse: ${gameStore.stats.coin} Coin\n` +
        `${introQuote}\n\n` +
        groupedSections.join('\n\n'),
      actions,
    } as DialoguePayload);
  }

  private openBrentMasteryTrial(): void {
    audioManager.playSfx('rapier');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Mastery Trial',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        'Marshal Dunstan draws a blunted iron training sabre and tosses his greatcoat onto a supply crate. The camp Hunters gather along the lantern posts as steel meets steel in a shower of crisp sparks.\n\n' +
        '"Show me what all that road-fighting taught you, Branwen! First exchange—keep your guard tight and answer my lunge!"',
      actions: [
        {
          label: 'Press Forward with a Blistering Rapier Feint',
          primary: true,
          onClick: () => this.advanceBrentMasteryTrial('duelist'),
        },
        {
          label: 'Trace a Ward-Arc & Counter Dunstan\'s Blow',
          onClick: () => this.advanceBrentMasteryTrial('marshal'),
        },
      ],
    } as DialoguePayload);
  }

  private advanceBrentMasteryTrial(style: 'duelist' | 'marshal'): void {
    audioManager.playSfx(style === 'duelist' ? 'rapier' : 'ward');
    const exchangeText =
      style === 'duelist'
        ? 'Brent pivots on his heel, parrying Dunstan\'s downward cut with a ringing flick of silver steel before answering with three lightning-fast feints that force the veteran Marshal back a full pace!'
        : 'Brent plants his boots, traces a blazing crimson-gold ward mid-stride, and catches Dunstan\'s heavy sabre blow square on the rune—turning the impact aside into a textbook riposte!';
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Mastery Trial Complete!',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        `${exchangeText}\n\n` +
        'Dunstan lowers his blade, breathing hard, and breaks into a rare, approving grin.\n\n' +
        '"Hah! Now THAT is a Hunter who\'s earned his spurs! You\'ve outgrown basic drills, Brent Branwen. From this day on, you\'re ready to claim a Master Hunter Advanced Job—and you can return to me or Instructor Gareth anytime to switch between your two disciplines.\n\n' +
        'Choose your first Mastery Discipline:"',
      actions: [
        {
          label: 'Choose Scarlet Blade (Multi-hit Rapier, Crit & Bleed)',
          primary: style === 'duelist',
          onClick: () => this.finalizeBrentJobChoice('crimson_duelist', false),
        },
        {
          label: 'Choose Ward-Marshal (Party Wards & Counter-Strikes)',
          primary: style === 'marshal',
          onClick: () => this.finalizeBrentJobChoice('ward_marshal', false),
        },
      ],
    } as DialoguePayload);
  }

  private openBrentJobSelection(isSwitch: boolean): void {
    audioManager.playSfx('click');
    const cd = ADVANCED_JOBS.crimson_duelist;
    const wm = ADVANCED_JOBS.ward_marshal;
    const cdProg = gameStore.getAdvancedJobProgress('brent', 'crimson_duelist');
    const wmProg = gameStore.getAdvancedJobProgress('brent', 'ward_marshal');
    const activeId = gameStore.advancedJobs.brent.activeJob;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Marshal Dunstan • Brent\'s Advanced Jobs',
      portrait: 'marshal_dunstan',
      speakerTone: 'brent',
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        'Each Advanced Job tracks its own Mastery Rank (Ranks 1–5) and grants a unique Passive Perk + Signature Mastery Skill in battle:\n\n' +
        `• ${cd.title} (Rank ${cdProg?.rank ?? 1}/5)${activeId === 'crimson_duelist' ? ' [ACTIVE]' : ''}\n` +
        `  Passive (${cd.passiveName}): ${cd.passiveSummary}\n` +
        `  Skill (${cd.skillName}): ${cd.skillSummary}\n\n` +
        `• ${wm.title} (Rank ${wmProg?.rank ?? 1}/5)${activeId === 'ward_marshal' ? ' [ACTIVE]' : ''}\n` +
        `  Passive (${wm.passiveName}): ${wm.passiveSummary}\n` +
        `  Skill (${wm.skillName}): ${wm.skillSummary}`,
      actions: [
        {
          label:
            activeId === 'crimson_duelist'
              ? 'Scarlet Blade (Currently Active)'
              : 'Activate Scarlet Blade',
          primary: activeId !== 'crimson_duelist',
          onClick: () => {
            if (activeId === 'crimson_duelist') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizeBrentJobChoice('crimson_duelist', isSwitch);
          },
        },
        {
          label:
            activeId === 'ward_marshal'
              ? 'Ward-Marshal (Currently Active)'
              : 'Activate Ward-Marshal',
          primary: activeId === 'crimson_duelist',
          onClick: () => {
            if (activeId === 'ward_marshal') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizeBrentJobChoice('ward_marshal', isSwitch);
          },
        },
        { label: 'Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    } as DialoguePayload);
  }

  private finalizeBrentJobChoice(jobId: 'crimson_duelist' | 'ward_marshal', isSwitch: boolean): void {
    const res = isSwitch
      ? gameStore.switchAdvancedJob('brent', jobId)
      : gameStore.completeMasteryTrialAndSelectJob('brent', jobId);
    if (!res.ok || !res.job) return;
    audioManager.playSfx('levelup');
    const prog = gameStore.getAdvancedJobProgress('brent');
    gameEvents.emit('ui:show-dialogue', {
      speaker: `✦ Brent • ${res.job.title} (Rank ${prog?.rank ?? 1})`,
      portrait: 'brent',
      speakerTone: 'brent',
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        (isSwitch
          ? `Brent shifts his stance and attunes his rapier to the ${res.job.title} discipline!\n\n`
          : `Brent salutes Marshal Dunstan as his Level 20 Mastery Trial concludes—claiming the title of ${res.job.title}!\n\n`) +
        `✦ Passive Perk — ${res.job.passiveName}: ${res.job.passiveSummary}\n` +
        `✦ Signature Mastery Skill — ${res.job.skillName}: ${res.job.skillSummary}\n\n` +
        'Battles at Level 20 will now earn Mastery Points toward Ranks 2–5. You can view your Mastery Rank in the Party Menu (C) and switch disciplines anytime with Marshal Dunstan or Instructor Gareth.',
      actions: [{ label: 'Ready for Battle!', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    } as DialoguePayload);
  }

  private openHunterTorinDialogue(): void {
    audioManager.playHunterGreeting(gameStore.isLlewPartyActive() ? 'torin_llew' : 'torin');
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hunter Torin Vale • Crimson Dusk Watch',
        portrait: 'hunter_torin',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Torin Vale keeps both hands tight on his stave, eyeing the crimson mist creeping around the camp perimeter.\n\n' +
          '"I’ve never seen a Crimson Dusk drag on like this, Brent—not once in all my years on the Southern Road. Everyone here is getting pretty unsettled.\n\n' +
          'Still... look at you! The way you carry your blade now—you’ve grown way stronger and sharper than the rookie who tripped over water buckets. If anyone can put an end to this red sky, it’s you."',
        actions: [{ label: '"We’re on it, Torin."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hunter Torin Vale • Southern Outrider',
        portrait: 'hunter_torin',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Torin Vale immediately drops his easy slouch, snapping his oak stave upright with stiff, overly formal deference.\n\n' +
          '"My lords of House Llew. Always an honor to cross paths with fellow sworn Hunters—especially gentlemen who studied under those specialized city masters up north."\n\n' +
          'He forces a polite smile that doesn\'t quite reach his eyes: "Must be nice learning your forms on swept stone floors. Out here in the bog and briars, the monsters don\'t usually wait for a proper salute before they charge—do mind your footing south of camp, my lords."',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hunter Torin Vale • Southern Outrider',
      portrait: 'hunter_torin',
      speakerTone: 'brent',
      suppressGreeting: true,
      body:
        'Torin Vale—a millwright\'s son who traded waterwheel gears for a Hunter\'s stave—leans on his oak pole with a wide, mischievous grin.\n\n' +
        '"Well, well! Look who finally wandered south without tripping over his own coat hem! Remember our second week of Hunter drills when you lunged at a straw dummy, snagged your bootlace, and tackled the water bucket instead?"',
      actions: [
        {
          label: '"That bucket was in the way, Torin!"',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hunter Torin Vale • Old Training Mate',
              portrait: 'hunter_torin',
              speakerTone: 'brent',
              suppressGreeting: true,
              body:
                'Torin laughs warmly and claps a hand toward Path: "Ha! Good to see you too, Path—you\'ve got the patience of a saint keeping him pointed straight on the road!\n\n' +
                'Seriously though, jokes aside... word reached camp about what you two pulled off up north. Marshal Dunstan won\'t say it to your face, but he\'s been grinning into his mug all week hearing you\'re holding your own as full Hunters."',
              actions: [{ label: 'Catch You Around Camp', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    } as DialoguePayload);
  }

  private openHunterMaeveDialogue(): void {
    audioManager.playHunterGreeting('maeve');
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hunter Maeve Holt • Crimson Dusk Watch',
        portrait: 'hunter_tamsin',
        speakerTone: 'path',
        suppressGreeting: true,
        body:
          'Maeve Holt lowers her spyglass from the red-stained ridgeline, her jaw set.\n\n' +
          '"A Crimson Dusk that won’t lift... I’ve never even heard an old-timer mention anything like it. The scouts are uneasy, and the beasts out on the road are twice as restless.\n\n' +
          'Still, watching you walk into camp just now—your footing, your presence—you’ve become a truly formidable Hunter, Brent. I’m glad it’s you and Path out there facing whatever’s behind this."',
        actions: [{ label: '"Stay safe, Maeve."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hunter Maeve Holt • Veteran Trail Scout',
        portrait: 'hunter_tamsin',
        speakerTone: 'path',
        suppressGreeting: true,
        body:
          'Maeve Holt folds her trail map neatly and gives the Llew brothers a crisp, formal nod—strictly professional, keeping a polite distance.\n\n' +
          '"My lords. Your Hunter commissions are respected here, naturally. I heard House Llew sent you to train in a faraway city with private sword-masters and ward-scholars."\n\n' +
          'Her gaze drifts calmly toward the misty ridgeline, her tone politely measured: "Academy tutors teach clean theory, I don\'t doubt it. Just keep in mind that reading storm-tracks, spotting a Briar Treant before it moves, and surviving a week in the wilds aren\'t lessons you find in a city hall. Safe riding, my lords."',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hunter Maeve Holt • Veteran Trail Scout',
      portrait: 'hunter_tamsin',
      speakerTone: 'path',
      suppressGreeting: true,
      body:
        'Maeve Holt—raised along the misty borderlands as a fur-trapper\'s daughter before earning her Hunter compass—looks up from her folded trail map and blinks in genuine surprise.\n\n' +
        '"Hold on—is that really you? Look at that stance, and the calm in your eyes... When we trained in the same Hunter cohort, you were still white-knuckling your hilt every time a shadow moved in the courtyard!"',
      actions: [
        {
          label: '"We\'ve had plenty of practice on the road."',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hunter Maeve Holt • Trail Scout',
              portrait: 'hunter_tamsin',
              speakerTone: 'path',
              suppressGreeting: true,
              body:
                'Maeve smiles with genuine admiration, tapping her brass compass.\n\n' +
                '"You can say that again. You move like a seasoned Hunter now—balanced, alert, and twice as strong as I ever expected. And having a dependable partner watching your blind side clearly made all the difference.\n\n' +
                'Watch the middle stretches of these hills, though. The Mossback Bears and Briar Treants out here hit hard—don\'t hesitate to rest at our fire whenever you need."',
              actions: [{ label: 'Thanks, Maeve', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    } as DialoguePayload);
  }

  private openQuartermasterShop(): void {
    audioManager.playSfx('click');
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Quartermaster Garret Calder • Camp Supplies',
        portrait: 'hunter_garret',
        speakerTone: 'brent',
        suppressGreeting: true,
        body:
          'Garret Calder sets down his ledger and bows with formal, measured deference.\n\n' +
          '"My lords of House Llew. City-trained Hunters rarely bother with a muddy field quartermaster, so I\'m honored you\'ve stopped by my crates. Our supplies aren\'t gilded like capital guild stock, mind you—just rough wilds-grade remedies and rations that actually keep a Hunter breathing out here. Care to browse?"',
        actions: [
          {
            label: 'Browse Camp Supplies',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              gameEvents.emit('ui:open-curio-shop', { mode: 'garret' });
            },
          },
          { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    gameEvents.emit('ui:open-curio-shop', { mode: 'garret' });
  }

  private isEquipmentCurrentlyEquipped(itemId: string): boolean {
    const eq = gameStore.equippedGear;
    for (const member of ['brent', 'path', 'sullivan'] as const) {
      if (eq[member]?.weapon === itemId || eq[member]?.trinket === itemId) {
        return true;
      }
    }
    return false;
  }

  private openQuartermasterSellMenu(statusNote?: string): void {
    const actions: DialoguePayload['actions'] = [];

    if (gameStore.stats.potions > 0) {
      actions.push({
        label: `Sell 1 Traveler's Cordial (+9 Coin • Have ${gameStore.stats.potions})`,
        onClick: () => {
          gameStore.stats.potions = Math.max(0, gameStore.stats.potions - 1);
          gameStore.stats.coin += 9;
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.openQuartermasterSellMenu('Sold 1 Traveler\'s Cordial for +9 Coin.');
        },
      });
    }
    if ((gameStore.stats.revivalTonics ?? 0) > 0) {
      actions.push({
        label: `Sell 1 Revival Tonic (+17 Coin • Have ${gameStore.stats.revivalTonics})`,
        onClick: () => {
          gameStore.stats.revivalTonics = Math.max(0, (gameStore.stats.revivalTonics ?? 0) - 1);
          gameStore.stats.coin += 17;
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.openQuartermasterSellMenu('Sold 1 Revival Tonic for +17 Coin.');
        },
      });
    }

    // List only UNEQUIPPED owned gear (equipped items are strictly hidden!)
    const sellableGear = EQUIPMENT_ITEMS.filter(
      (item) =>
        gameStore.ownedEquipment.has(item.id) &&
        !this.isEquipmentCurrentlyEquipped(item.id) &&
        (item.sellValue ?? 0) > 0
    );
    for (const item of sellableGear.slice(0, 8)) {
      const val = item.sellValue ?? 20;
      actions.push({
        label: `Sell ${item.name} (+${val} Coin)`,
        onClick: () => {
          gameStore.ownedEquipment.delete(item.id);
          gameStore.stats.coin += val;
          audioManager.playSfx('click');
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.openQuartermasterSellMenu(`Sold ${item.name} for +${val} Coin!`);
        },
      });
    }

    actions.push({
      label: 'Back to Supply Counter',
      primary: true,
      onClick: () => {
        audioManager.playSfx('click');
        this.openQuartermasterShop();
      },
    });

    const body =
      (statusNote ? `${statusNote}\n\n` : '') +
      `Coin Purse: ${gameStore.stats.coin} Coin\n\n` +
      (sellableGear.length === 0 && gameStore.stats.potions <= 0 && (gameStore.stats.revivalTonics ?? 0) <= 0
        ? '"Nothing spare to sell right now—equipped gear stays safely on your belt, of course!"'
        : '"Show me any spare gear or tonics you\'re not using. Anything currently equipped stays hidden so you never sell it by mistake."');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Quartermaster Garret Calder • Sell Spare Gear',
      portrait: 'hunter_garret',
      speakerTone: 'brent',
      noAutoSplit: true,
      suppressGreeting: true,
      shopLayout: true,
      body,
      actions,
    } as DialoguePayload);
  }

  private placeUsableCampfire(x: number, y: number, id: string, title: string): void {
    if (this.textures.exists('props_campfire')) {
      this.add.image(x, y - 2, 'ground_shadow').setScale(1.2, 0.72).setAlpha(0.34).setDepth(y - 2);
      this.add.image(x, y, 'props_campfire').setOrigin(0.5, 1).setScale(0.35).setDepth(y);
      this.addLanternGlow(x, y - 26, 0xffa64a, 1.85, 0.45);
      this.blockers.push({ x, y: y - 8, r: 34 });
    }
    if (this.textures.exists('props_camp_kettle_stew')) {
      this.add.image(x + 44, y + 6, 'props_camp_kettle_stew').setOrigin(0.5, 0.94).setScale(0.24).setDepth(y + 6);
    }
    this.interactives.push({
      id,
      x,
      y: y + 14,
      radius: 102,
      label: `Use ${title} (Rest • Cook • Alchemy)`,
      onInteract: () => this.openCampfireMenu(title),
    });
  }

  private openCampfireMenu(title: string): void {
    audioManager.playSfx('heal');
    gameStore.restAtCampfire(15);
    gameStore.emitHudUpdate();

    const actions: DialoguePayload['actions'] = [];
    if (gameStore.crimsonDuskActive) {
      actions.push({
        label: 'Sleep Through Crimson Dusk (Pass Instantly)',
        primary: true,
        onClick: () => {
          audioManager.playSfx('heal');
          gameEvents.emit('ui:close-dialogue');
          this.cameras.main.fadeOut(280, 18, 10, 14);
          this.time.delayedCall(300, () => {
            gameStore.endCrimsonDusk();
            this.crimsonCycleTimer = 0;
            audioManager.setForestDensity(0.24, false);
            audioManager.playBgm('southern_road');
            this.cameras.main.fadeIn(360, 240, 224, 196);
            gameStore.emitHudUpdate();
          });
        },
      });
    }

    actions.push(
      {
        label: 'Cook a Campfire Meal',
        primary: !gameStore.crimsonDuskActive,
        onClick: () => {
          audioManager.playSfx('click');
          this.openCampfireCookingMenu(title);
        },
      },
      {
        label: 'Portable Alchemy Field Kit (Brew Tonics & Remedies)',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
          gameEvents.emit('ui:open-alchemy-field-kit');
        },
      },
      {
        label: 'Share Stories by the Fire',
        onClick: () => {
          audioManager.playSfx('click');
          this.playSouthRoadCampfireStory(title);
        },
      },
      {
        label: 'Return to the Road',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    gameEvents.emit('ui:show-dialogue', {
      speaker: `${title} • Hearth & Kettle`,
      portrait: gameStore.isLlewPartyActive() ? 'pemberton' : 'brent',
      speakerTone: gameStore.isLlewPartyActive() ? 'llew' : 'brent',
      body:
        'Warm cedar embers crackle beneath the iron kettle as the party settles in by the fire. Everyone catches their breath and feels their strength fully restored.\n\n' +
        '✦ Party HP & WP fully restored!',
      actions,
    } as DialoguePayload);
  }

  private southRoadCampfireIndex = 0;

  private playSouthRoadCampfireStory(title: string): void {
    const isLlew = gameStore.isLlewPartyActive();
    const isMerged = gameStore.isMergedStoryActive();
    const nickInParty = !isMerged && gameStore.isNickActiveInParty();
    const isNickChat = (c: (typeof CAMPFIRE_CHATS)[number]) => c.id.startsWith('campfire_nick_');
    const isSullivanChat = (c: (typeof CAMPFIRE_CHATS)[number]) =>
      c.id.startsWith('campfire_morwen_') || c.openingPortrait === 'trio' || c.openingSpeaker === 'sullivan';
    const nickChats = CAMPFIRE_CHATS.filter(isNickChat);
    const duoChats = CAMPFIRE_CHATS.filter((c) => !isNickChat(c) && !isSullivanChat(c));
    const llewVisitedBranwen =
      gameStore.seenStoryBeats.has('llew_visited_branwen_home') ||
      gameStore.seenStoryBeats.has('branwen_home_finch_hawke_talk') ||
      gameStore.seenStoryBeats.has('llew_story_finch_gadget_gifted');
    const llewPool = gameStore.isPembertonAbsent()
      ? LLEW_NO_PEM_CAMPFIRE_CHATS
      : LLEW_CAMPFIRE_CHATS.filter(
          (c) => c.id !== 'llew_campfire_vivienne_and_finch' || llewVisitedBranwen
        );
    const pool = isLlew
      ? llewPool
      : isMerged
        ? MERGED_CAMPFIRE_CHATS
        : nickInParty
          ? [...nickChats, ...duoChats]
          : duoChats;
    if (pool.length === 0) return;

    const unseen = pool.find((c) => !gameStore.seenStoryBeats.has(c.id));
    const chat = unseen ?? pool[this.southRoadCampfireIndex % pool.length];
    this.southRoadCampfireIndex += 1;
    gameStore.seenStoryBeats.add(chat.id);

    const speakerLabel = isLlew
      ? chat.title || 'Llew Brothers • Campfire'
      : chat.openingSpeaker === 'nick'
        ? 'Nick • Fortune Keeper'
        : chat.openingSpeaker === 'brent'
          ? 'Brent Branwen'
          : 'Path • Healer';

    const tone: DialoguePayload['speakerTone'] = isLlew
      ? 'llew'
      : chat.openingSpeaker === 'nick' || chat.openingSpeaker === 'sullivan'
        ? 'sullivan'
        : chat.openingSpeaker === 'brent'
          ? 'brent'
          : 'path';

    gameEvents.emit('ui:show-dialogue', {
      speaker: chat.title || speakerLabel,
      portrait: chat.openingPortrait,
      speakerTone: tone,
      body: chat.openingText,
      actions: chat.choices.map((ch, idx) => ({
        label: ch.label,
        primary: idx === 0,
        onClick: () => {
          audioManager.playSfx('click');
          if (isLlew) {
            for (const id of ['pemberton', 'orion', 'hawke'] as const) {
              if (ch.bonusHp) {
                gameStore.rivalBrothers[id].hp = Math.min(
                  gameStore.rivalBrothers[id].maxHp,
                  gameStore.rivalBrothers[id].hp + ch.bonusHp
                );
              }
              if (ch.bonusMp) {
                gameStore.rivalBrothers[id].mp = Math.min(
                  gameStore.rivalBrothers[id].maxMp,
                  gameStore.rivalBrothers[id].mp + ch.bonusMp
                );
              }
            }
          } else {
            if (ch.bonusHp) {
              gameStore.stats.hp = Math.min(gameStore.stats.maxHp, gameStore.stats.hp + ch.bonusHp);
              gameStore.companion.hp = Math.min(gameStore.companion.maxHp, gameStore.companion.hp + ch.bonusHp);
              gameStore.sullivan.hp = Math.min(gameStore.sullivan.maxHp, gameStore.sullivan.hp + ch.bonusHp);
            }
            if (ch.bonusMp) {
              gameStore.stats.mp = Math.min(gameStore.stats.maxMp, gameStore.stats.mp + ch.bonusMp);
              gameStore.companion.mp = Math.min(gameStore.companion.maxMp, gameStore.companion.mp + ch.bonusMp);
              gameStore.sullivan.mp = Math.min(gameStore.sullivan.maxMp, gameStore.sullivan.mp + ch.bonusMp);
            }
          }
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: ch.replySpeaker ?? 'Campfire Story',
            portrait: ch.replyPortrait ?? chat.openingPortrait,
            speakerTone: ch.replyTone ?? (isLlew ? 'llew' : 'path'),
            body: `${ch.brentLine}\n\n${ch.pathReply}`,
            actions: [
              {
                label: 'Back to Campfire',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  this.openCampfireMenu(title);
                },
              },
            ],
          } as DialoguePayload);
        },
      })),
    } as DialoguePayload);
  }

  private openCampfireCookingMenu(title: string): void {
    const isLlew = gameStore.isLlewPartyActive();
    const inv = gameStore.ingredients;
    const actions: DialoguePayload['actions'] = CAMPFIRE_RECIPES.map((recipe) => {
      const canCook =
        inv.moonleaf >= (recipe.cost.moonleaf ?? 0) &&
        inv.mushroom >= (recipe.cost.mushroom ?? 0) &&
        inv.briarberry >= (recipe.cost.briarberry ?? 0);
      return {
        label: `${recipe.name} (${canCook ? 'Ready' : 'Need Ingredients'})`,
        primary: canCook,
        onClick: () => {
          const cooked = gameStore.cookRecipe(recipe.id);
          if (cooked) {
            audioManager.playSfx('heal');
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:show-dialogue', {
              speaker: isLlew ? `${title} • Orion's Campfire Cooking` : `${title} • Meal Prepared`,
              portrait: isLlew ? 'orion' : 'path',
              speakerTone: isLlew ? 'llew' : 'path',
              body: isLlew
                ? `Orion ladles out three steaming bowls of ${recipe.name} with a proud grin while Pemberton and Hawke gather round the coals!\n\n✦ ${recipe.buffSummary}`
                : `A fragrant pot of ${recipe.name} simmers over the embers!\n\n✦ ${recipe.buffSummary}`,
              actions: [{ label: 'Back to Campfire', primary: true, onClick: () => this.openCampfireMenu(title) }],
            } as DialoguePayload);
          } else {
            audioManager.playSfx('click');
            this.openCampfireCookingMenu(title);
          }
        },
      };
    });
    actions.push({
      label: 'Back to Campfire',
      onClick: () => {
        audioManager.playSfx('click');
        this.openCampfireMenu(title);
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: isLlew ? `${title} • Orion's Campfire Cooking` : `${title} • Campfire Cooking`,
      portrait: isLlew ? 'orion' : 'path',
      speakerTone: isLlew ? 'llew' : 'path',
      body: isLlew
        ? `Orion sets his heavy iron kettle over the crackling cedar coals and rolls up his sleeves.\nSatchel Ingredients: Moonleaf (${inv.moonleaf}) • Mushrooms (${inv.mushroom}) • Briarberries (${inv.briarberry})\n\nChoose a hearty trail meal for Orion to cook:`
        : `Satchel Ingredients: Moonleaf (${inv.moonleaf}) • Mushrooms (${inv.mushroom}) • Briarberries (${inv.briarberry})\n\n` +
          'Choose a hearty trail meal to simmer over the embers:',
      actions,
    } as DialoguePayload);
  }

  /**
   * Traces the entire organic Southern Road boundary with the exact same top-down
   * hand-drawn watercolor perimeter fence used on the northern overworld map,
   * leaving 3 open gateways:
   *  1. North Gate (links back to main overworld)
   *  2. South Exit (open cobble road, progression blocked with popup dialogue)
   *  3. East Cobblestone Branch (near south exit, connects to Homestead Yard)
   */
  private buildOrganicPerimeterFence(): void {
    const hasFenceH = this.textures.exists('props_starting_fence_h');
    const segLen = 148;
    const fenceThickness = 42;

    const placeFenceRun = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 12) return;
      const angle = Math.atan2(dy, dx);
      const count = Math.max(1, Math.round(len / segLen));
      const step = len / count;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const cx = x1 + dx * t;
        const cy = y1 + dy * t;
        this.add
          .image(cx + 4, cy + 6, 'ground_shadow')
          .setDisplaySize(step + 24, 28)
          .setRotation(angle)
          .setAlpha(0.22)
          .setDepth(cy - 4);
        if (hasFenceH) {
          this.add
            .image(cx, cy, 'props_starting_fence_h')
            .setOrigin(0.5, 0.5)
            .setDisplaySize(step + 22, fenceThickness)
            .setRotation(angle)
            .setDepth(cy);
        }
      }
    };

    // 1. Northern border fence with open gap at NORTH_GATE_X
    const northBounds = getSouthernBoundsAtY(NORTH_GATE_Y);
    placeFenceRun(northBounds.minX, NORTH_GATE_Y, NORTH_GATE_X - NORTH_GATE_HALF_W, NORTH_GATE_Y);
    placeFenceRun(NORTH_GATE_X + NORTH_GATE_HALF_W, NORTH_GATE_Y, northBounds.maxX, NORTH_GATE_Y);

    // 2. Southern border fence with open gap where cobble road exits south!
    const southRoadX = this.getRoadCenterX(SOUTH_GATE_Y);
    const southBounds = getSouthernBoundsAtY(SOUTH_GATE_Y);
    placeFenceRun(southBounds.minX, SOUTH_GATE_Y, southRoadX - SOUTH_GATE_HALF_W, SOUTH_GATE_Y);
    placeFenceRun(southRoadX + SOUTH_GATE_HALF_W, SOUTH_GATE_Y, southBounds.maxX, SOUTH_GATE_Y);

    // 3. West & East organic curved perimeter fences following getSouthernBoundsAtY(y)
    //    Break the eastern fence cleanly where the cobblestone branch exits to the Homestead Yard!
    const eastBranchExitY = this.getEastBranchY(this.eastBranchEndX);
    const eastClearHalfH = EAST_BRANCH_HALF_H + 96;
    const sampleStep = 170;
    let prevY = NORTH_GATE_Y;
    let prevB = getSouthernBoundsAtY(prevY);
    for (let y = NORTH_GATE_Y + sampleStep; y <= SOUTH_GATE_Y + sampleStep - 1; y += sampleStep) {
      const curY = Math.min(SOUTH_GATE_Y, y);
      const curB = getSouthernBoundsAtY(curY);
      // West organic perimeter
      placeFenceRun(prevB.minX, prevY, curB.minX, curY);

      // East organic perimeter — keep both eastern cobblestone lanes completely clear of fence segments
      const overlapsExit =
        curY >= eastBranchExitY - eastClearHalfH && prevY <= eastBranchExitY + eastClearHalfH;
      const overlapsBranch =
        curY >= EAST_BRANCH_Y - EAST_BRANCH_HALF_H && prevY <= EAST_BRANCH_Y + EAST_BRANCH_HALF_H;
      const overlapsNorthEastEstate =
        curY >= NORTH_EAST_ESTATE_Y - (NORTH_EAST_ESTATE_HALF_H + 96) &&
        prevY <= NORTH_EAST_ESTATE_Y + (NORTH_EAST_ESTATE_HALF_H + 96);
      if (!overlapsExit && !overlapsBranch && !overlapsNorthEastEstate) {
        placeFenceRun(prevB.maxX, prevY, curB.maxX, curY);
      }
      prevY = curY;
      prevB = curB;
      if (curY >= SOUTH_GATE_Y) break;
    }

    // Northern Gate Signpost & interactive
    if (this.textures.exists('props_road_signpost')) {
      this.add.image(NORTH_GATE_X + 168, NORTH_GATE_Y + 72, 'props_road_signpost').setOrigin(0.5, 0.94).setScale(0.32).setDepth(NORTH_GATE_Y + 72);
    }
    this.interactives.push({
      id: 'south_gate_return_north',
      x: NORTH_GATE_X,
      y: NORTH_GATE_Y + 55,
      radius: 138,
      label: 'Travel to the Northern Moorlands',
      onInteract: () => this.returnToOriginalOverworld(),
    });

    // North-East Estate Gate Signpost, Lantern & interactive
    const northEastGateX = this.northEastEstateEndX - 88;
    if (this.textures.exists('props_road_signpost')) {
      this.add
        .image(northEastGateX, NORTH_EAST_ESTATE_Y - 128, 'props_road_signpost')
        .setOrigin(0.5, 0.94)
        .setScale(0.34)
        .setDepth(NORTH_EAST_ESTATE_Y - 128);
      this.blockers.push({ x: northEastGateX, y: NORTH_EAST_ESTATE_Y - 134, r: 22 });
    }
    if (this.textures.exists('props_road_lantern')) {
      this.add
        .image(northEastGateX + 20, NORTH_EAST_ESTATE_Y + 132, 'props_road_lantern')
        .setOrigin(0.5, 0.94)
        .setScale(0.32)
        .setDepth(NORTH_EAST_ESTATE_Y + 132);
      this.addLanternGlow(northEastGateX + 20, NORTH_EAST_ESTATE_Y + 42, 0xffd788, 1.15, 0.38);
      this.blockers.push({ x: northEastGateX + 20, y: NORTH_EAST_ESTATE_Y + 126, r: 22 });
    }
    this.interactives.push({
      id: 'south_road_east_estate_gate',
      x: this.northEastEstateEndX - 65,
      y: NORTH_EAST_ESTATE_Y,
      radius: 155,
      label: 'Enter the Grand Estate Grounds',
      onInteract: () => this.enterEstateGrounds(),
    });

    // East Homestead Branch Signpost & interactive
    const eastGateX = this.eastBranchEndX - 88;
    if (this.textures.exists('props_road_signpost')) {
      this.add.image(eastGateX, EAST_BRANCH_Y - 128, 'props_road_signpost').setOrigin(0.5, 0.94).setScale(0.34).setDepth(EAST_BRANCH_Y - 128);
      this.blockers.push({ x: eastGateX, y: EAST_BRANCH_Y - 134, r: 22 });
    }
    if (this.textures.exists('props_road_lantern')) {
      this.add.image(eastGateX + 20, EAST_BRANCH_Y + 132, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.32).setDepth(EAST_BRANCH_Y + 132);
      this.addLanternGlow(eastGateX + 20, EAST_BRANCH_Y + 42, 0xffd788, 1.15, 0.38);
      this.blockers.push({ x: eastGateX + 20, y: EAST_BRANCH_Y + 126, r: 22 });
    }
    this.interactives.push({
      id: 'south_road_east_homestead_gate',
      x: this.eastBranchEndX - 65,
      y: EAST_BRANCH_Y,
      radius: 145,
      label: 'Follow East Lane to the Homestead Yard',
      onInteract: () => this.enterHomesteadYard(),
    });

    // Southern Exit Lanterns & Frontier Milepost
    for (const postX of [southRoadX - SOUTH_GATE_HALF_W - 12, southRoadX + SOUTH_GATE_HALF_W + 12]) {
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(postX, SOUTH_GATE_Y + 8, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.32).setDepth(SOUTH_GATE_Y + 8);
        this.addLanternGlow(postX, SOUTH_GATE_Y - 82, 0xffd27a, 1.1, 0.36);
        this.blockers.push({ x: postX, y: SOUTH_GATE_Y + 2, r: 22 });
      }
    }
    if (this.textures.exists('props_milestone')) {
      const mx = southRoadX + 185;
      const my = SOUTH_GATE_Y - 110;
      this.add.image(mx, my, 'props_milestone').setOrigin(0.5, 0.95).setScale(0.34).setDepth(my);
      this.blockers.push({ x: mx, y: my - 6, r: 24 });
      this.interactives.push({
        id: 'southern_road_frontier_milestone',
        x: mx,
        y: my + 16,
        radius: 96,
        label: 'Read Southern Frontier Milepost',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Southern Frontier Milepost',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              'A moss-draped stone milepost marks the southern pass beyond the fence.\n\n' +
              'Southward lies the salt-scented road into the Southern Coastlands; eastward lies the cobblestone lane to the family homestead yard; northward winds the long road through the sage hills and Hunter Base Camp.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    this.interactives.push({
      id: 'south_gate_enter_coast',
      x: southRoadX,
      y: SOUTH_GATE_Y - 36,
      radius: 138,
      label: gameStore.isLlewPartyActive()
        ? gameStore.seenStoryBeats.has('llew_story_barrier_shattered')
          ? 'Travel South to the Southern Coastlands'
          : gameStore.seenStoryBeats.has('llew_story_ward_breaker_crafted')
            ? "Use Finch's Ward-Breaker on the Violet Barrier"
            : 'Inspect Shimmering Violet Barrier'
        : gameStore.seenStoryBeats.has('sr_finch_field_test_done')
          ? 'Travel South to the Southern Coastlands'
          : gameStore.seenStoryBeats.has('sr_finch_field_test_started')
            ? 'Southern Pass (Calibrate Finch\'s Ward-Compass First)'
            : 'Southern Pass (Follow Leads North First)',
      onInteract: () => {
        if (gameStore.isLlewPartyActive()) {
          if (gameStore.seenStoryBeats.has('llew_story_barrier_shattered')) {
            this.enterSouthernCoast();
          } else {
            this.openLlewSouthPassBarrierDialogue();
          }
          return;
        }
        if (gameStore.seenStoryBeats.has('sr_finch_field_test_done')) {
          this.enterSouthernCoast();
        } else if (gameStore.seenStoryBeats.has('sr_vigil_haunt_visited') && !gameStore.seenStoryBeats.has('sr_finch_field_test_started')) {
          this.triggerFinchCourierIntercept();
        } else {
          this.triggerSouthExitBlockedDialogue();
        }
      },
    });
  }

  private llewBarrierVisuals: Phaser.GameObjects.GameObject[] = [];

  private buildSouthRoadDungeons(): void {
    const vaults: Array<{
      id: 'sagehollow_vault' | 'briarwood_hollow' | 'mossveil_catacomb';
      x: number;
      y: number;
      title: string;
      lvTag: string;
      compBeat: string;
      tint: number;
    }> = [
      {
        id: 'sagehollow_vault',
        x: SOUTHERN_ROAD_QUEST_COORDS.sagehollowVault.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.sagehollowVault.y,
        title: 'Sagehollow Cavern-Crypt',
        lvTag: 'Lv. 10–11',
        compBeat: 'llew_story_comp_capacitor',
        tint: 0xe6a85c,
      },
      {
        id: 'briarwood_hollow',
        x: SOUTHERN_ROAD_QUEST_COORDS.briarwoodHollow.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.briarwoodHollow.y,
        title: 'Briarwood Overgrown Hollow',
        lvTag: 'Lv. 12–14',
        compBeat: 'llew_story_comp_core',
        tint: 0x62d984,
      },
      {
        id: 'mossveil_catacomb',
        x: SOUTHERN_ROAD_QUEST_COORDS.mossveilCatacomb.x,
        y: SOUTHERN_ROAD_QUEST_COORDS.mossveilCatacomb.y,
        title: 'Mossveil Sunken Ruin',
        lvTag: 'Lv. 14–16',
        compBeat: 'llew_story_comp_coil',
        tint: 0x7cb8e8,
      },
    ];

    const vaultTexMap: Record<'sagehollow_vault' | 'briarwood_hollow' | 'mossveil_catacomb', string> = {
      sagehollow_vault: 'dungeon_sagehollow_vault',
      briarwood_hollow: 'dungeon_overgrown_hollow',
      mossveil_catacomb: 'dungeon_mossveil_ruin',
    };

    for (const v of vaults) {
      const texKey = vaultTexMap[v.id];
      this.add
        .image(v.x, v.y + 14, 'ground_shadow')
        .setScale(2.8, 1.3)
        .setAlpha(0.36)
        .setDepth(v.y - 12);
      if (this.textures.exists(texKey)) {
        this.add
          .image(v.x, v.y + 24, texKey)
          .setOrigin(0.5, 0.94)
          .setScale(0.46)
          .setDepth(v.y - 6);
      } else {
        const gfx = this.add.graphics().setDepth(v.y - 10);
        gfx.fillStyle(0x6c6860, 1);
        gfx.fillRoundedRect(v.x - 62, v.y - 84, 124, 92, 18);
        gfx.fillStyle(0x14121b, 0.96);
        gfx.fillRoundedRect(v.x - 36, v.y - 58, 72, 66, 14);
      }
      this.addLanternGlow(v.x, v.y - 42, v.tint, 1.35, 0.42);
      this.blockers.push({ x: v.x, y: v.y - 42, r: 46 });

      this.add
        .text(v.x, v.y - 146, `⛩ ${v.title} (${v.lvTag})`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '13.5px',
          color: '#fff6dc',
          backgroundColor: 'rgba(24, 20, 28, 0.86)',
          padding: { x: 8, y: 3 },
          stroke: '#120c14',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(v.y + 42);

      if (
        gameStore.isLlewPartyActive() &&
        gameStore.seenStoryBeats.has('llew_story_finch_prototype_accepted') &&
        !gameStore.seenStoryBeats.has(v.compBeat)
      ) {
        this.createStoryQuestBadge(v.x, v.y - 174, 'The Barrier & Prototype', v.y + 52, true);
      }

      this.interactives.push({
        id: `enter_${v.id}`,
        x: v.x,
        y: v.y + 26,
        radius: 112,
        label: `Enter ${v.title} (${v.lvTag})`,
        onInteract: () => {
          if (this.transitioning) return;
          this.transitioning = true;
          audioManager.playSfx('click');
          const returnPos = { x: v.x, y: v.y + 115 };
          gameStore.southRoadPos = returnPos;
          void gameStore.saveNow();
          const entryRoom =
            v.id === 'sagehollow_vault'
              ? 'cavern_entry'
              : v.id === 'briarwood_hollow'
                ? 'hollow_entry'
                : 'ruin_entry';
          this.cameras.main.fadeOut(280, 12, 10, 18);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start('PrototypeRealmScene', {
              realmId: v.id,
              roomId: entryRoom,
              returnPos,
              facing: 'up',
            });
          });
        },
      });
    }
  }

  private buildLlewSouthPassBarrier(): void {
    this.llewBarrierVisuals = [];
    if (!gameStore.isLlewPartyActive() || gameStore.seenStoryBeats.has('llew_story_barrier_shattered')) {
      return;
    }
    const southRoadX = this.getRoadCenterX(SOUTH_GATE_Y);
    const by = SOUTH_GATE_Y - 12;
    const spanW = SOUTH_GATE_HALF_W * 2 + 28;
    const halfSpan = spanW * 0.5;
    const barrierH = 124;

    // 1. Soft painterly ground aura & arched translucent arcane veil
    const groundGlow = this.add
      .ellipse(southRoadX, by + 2, spanW + 34, 34, 0x9b4de6, 0.34)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(by + 10);
    const veilOuter = this.add
      .ellipse(southRoadX, by - 52, spanW + 18, barrierH + 12, 0x6a26b8, 0.28)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(by + 13);
    const veilCore = this.add
      .ellipse(southRoadX, by - 50, spanW - 14, barrierH - 18, 0xc982ff, 0.24)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(by + 15);
    this.llewBarrierVisuals.push(groundGlow, veilOuter, veilCore);

    // 2. Painterly shimmering energy ribbons & arched arcane lattice across the pass
    const ribbonGfx = this.add.graphics().setDepth(by + 17).setBlendMode(Phaser.BlendModes.ADD);
    const drawWaveRibbon = (yBase: number, amp: number, freq: number, phase: number, color: number, width: number, alpha: number) => {
      ribbonGfx.lineStyle(width, color, alpha);
      ribbonGfx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = southRoadX - halfSpan + t * spanW;
        const arch = Math.sin(t * Math.PI) * 22;
        const py = yBase - arch + Math.sin(t * Math.PI * freq + phase) * amp;
        if (i === 0) ribbonGfx.moveTo(px, py);
        else ribbonGfx.lineTo(px, py);
      }
      ribbonGfx.strokePath();
    };
    drawWaveRibbon(by - 88, 6, 3.0, 0.2, 0xf2d4ff, 3.2, 0.85);
    drawWaveRibbon(by - 62, 9, 4.0, 1.4, 0xc276ff, 4.5, 0.72);
    drawWaveRibbon(by - 36, 7, 3.5, 2.6, 0x99d8ff, 2.8, 0.68);
    drawWaveRibbon(by - 12, 4, 2.5, 0.8, 0xe0aaff, 3.0, 0.78);
    for (const side of [-1, 1]) {
      const px = southRoadX + side * (halfSpan - 6);
      ribbonGfx.lineStyle(5, 0xe8c4ff, 0.82);
      ribbonGfx.lineBetween(px, by + 4, px, by - 114);
      ribbonGfx.lineStyle(2, 0xffffff, 0.9);
      ribbonGfx.lineBetween(px, by, px, by - 110);
    }
    this.llewBarrierVisuals.push(ribbonGfx);

    // 3. Glowing arcane rune sigils & concentric rune rings
    const runeGlyphs = ['ᛟ', '✦', 'ᚱ', '✧', 'ᛉ', '✦', 'ᚹ'];
    const runeOffsets = [-0.40, -0.26, -0.13, 0, 0.13, 0.26, 0.40];
    runeOffsets.forEach((frac, idx) => {
      const rx = southRoadX + frac * spanW;
      const archLift = Math.cos(frac * Math.PI * 1.1) * 18;
      const ry = by - 50 - archLift + (idx % 2 === 0 ? -8 : 10);
      const isCenter = idx === 3;

      const runeRing = this.add
        .circle(rx, ry, isCenter ? 24 : 15, 0xd89eff, isCenter ? 0.18 : 0.12)
        .setStrokeStyle(isCenter ? 2.4 : 1.6, isCenter ? 0xffffff : 0xe3b8ff, 0.86)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(by + 18);
      const runeText = this.add
        .text(rx, ry, runeGlyphs[idx % runeGlyphs.length], {
          fontFamily: 'Georgia, serif',
          fontSize: isCenter ? '22px' : '15px',
          color: isCenter ? '#ffffff' : '#f2d9ff',
          stroke: '#6a1cb8',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(by + 19);

      this.tweens.add({
        targets: [runeRing, runeText],
        y: ry - (isCenter ? 8 : 6),
        alpha: { from: 0.55, to: 1.0 },
        scale: { from: 0.92, to: 1.12 },
        duration: 1400 + idx * 170,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.llewBarrierVisuals.push(runeRing, runeText);
    });

    // 4. Drifting sparkly arcane particles across the barrier
    const sparkColors = [0xffffff, 0xf2d0ff, 0xc07bff, 0x9ee2ff];
    const hasSparkTex = this.textures.exists('sparkle_star');
    for (let i = 0; i < 18; i++) {
      const sx = southRoadX + Phaser.Math.Between(-Math.round(halfSpan - 12), Math.round(halfSpan - 12));
      const sy = by - Phaser.Math.Between(8, 102);
      const col = sparkColors[i % sparkColors.length];
      const sp = hasSparkTex
        ? this.add
            .image(sx, sy, 'sparkle_star')
            .setTint(col)
            .setScale(0.14 + (i % 3) * 0.06)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(by + 21)
        : this.add
            .circle(sx, sy, 2.5 + (i % 3), col, 0.92)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(by + 21);
      this.tweens.add({
        targets: sp,
        y: sy - Phaser.Math.Between(18, 36),
        x: sx + Phaser.Math.Between(-14, 14),
        alpha: { from: 0.25, to: 1.0 },
        duration: 1100 + (i % 5) * 320,
        delay: (i % 6) * 180,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.llewBarrierVisuals.push(sp);
    }

    const label = this.add
      .text(southRoadX, by - 124, '✦ Shimmering Violet Barrier', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#f3ddff',
        backgroundColor: 'rgba(42, 18, 66, 0.88)',
        padding: { x: 10, y: 4 },
        stroke: '#160926',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(by + 30);

    this.tweens.add({
      targets: [veilOuter, veilCore, ribbonGfx, groundGlow],
      alpha: { from: 0.62, to: 1.0 },
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.llewBarrierVisuals.push(label);

    if (
      !gameStore.seenStoryBeats.has('llew_story_barrier_inspected') ||
      gameStore.seenStoryBeats.has('llew_story_ward_breaker_crafted')
    ) {
      const barrierBadgeTitle = gameStore.seenStoryBeats.has('llew_story_finch_prototype_accepted')
        ? 'The Barrier & Prototype'
        : 'House & Honor';
      const badge = this.createStoryQuestBadge(southRoadX, by - 156, barrierBadgeTitle, by + 40, true);
      this.llewBarrierVisuals.push(badge);
    }
  }

  private openLlewSouthPassBarrierDialogue(): void {
    if (this.dialogueOpen || this.transitioning) return;
    audioManager.playSfx('ward');
    const seen = gameStore.seenStoryBeats;

    // Final step: Shatter the barrier with Finch's Ward-Breaker Prototype!
    if (seen.has('llew_story_ward_breaker_crafted') && !seen.has('llew_story_barrier_shattered')) {
      audioManager.pushFinchTheme('dialogue');
      gameEvents.emit('ui:show-dialogue', {
        speaker: "Southern Pass • Finch's Ward-Breaker Prototype",
        portrait: 'hawke',
        speakerTone: 'llew',
        body:
          'Hawke steps forward and levels Finch\'s gleaming brass Ward-Breaker Prototype at the pulsing violet wall. The Aether-Quartz Capacitor and Null-Silver Tuning Coil spin up with a crisp harmonic chime—then fire a lance of clear cyan-gold resonance straight into the veil!\n\n' +
          'With a ringing crash like shattered crystal, the shimmering violet barrier fractures and dissolves into harmless stardust, opening the cobblestone road south toward the Tidal Coastlands and Saltport Harbor!\n\n' +
          'Pemberton nods approvingly: "Remarkable craftsmanship from Miss Branwen. Mount up, brothers—Saltport Harbor awaits!"\n\n' +
          '✦ Barrier Shattered! The Southern Coastlands (Tidal area) and road to Saltport Harbor are now open!',
        actions: [
          {
            label: 'Shatter the Barrier & Open the Pass!',
            primary: true,
            onClick: () => {
              audioManager.playSfx('levelup');
              seen.add('llew_story_barrier_shattered');
              this.cameras.main.flash(420, 195, 240, 255);
              this.cameras.main.shake(260, 0.005);
              for (const obj of this.llewBarrierVisuals) {
                obj.destroy();
              }
              this.llewBarrierVisuals = [];
              const southGate = this.interactives.find((i) => i.id === 'south_gate_enter_coast');
              if (southGate) southGate.label = 'Travel South to the Southern Coastlands';
              gameStore.emitHudUpdate();
              void gameStore.saveNow();
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    // First inspection -> Hawke suggests asking Finch Branwen at the Branwen Home!
    if (!seen.has('llew_story_barrier_inspected')) {
      seen.add('llew_story_barrier_inspected');
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'House Llew • Shimmering Violet Barrier',
        portrait: 'hawke',
        speakerTone: 'llew',
        body:
          'A towering veil of shimmering violet energy seals the Southern Pass from pillar to pillar, humming with the same chilling signature as Lord Greaves\' bindings. Orion slams the flat of his axe against it, only for a wave of purple sparks to bounce him cleanly back.\n\n' +
          'Pemberton scowls: "Blasted sorcerer—he sealed the whole coastal road behind a harmonic ward! Steel alone won\'t cut through this, and none of us wield magic."\n\n' +
          'Hawke taps his chin, a sudden spark lighting his eyes: "Wait a second—what about Finch? Brent\'s sister lives right off the east lane of this road, and she\'s a brilliant clockwork tinkerer. If anyone around here can rig up a contraption to crack a magic ward, it\'s her!"\n\n' +
          '✦ Story Quest Updated: Visit Finch in her bedroom workshop at the Branwen Home (east off the Southern Road)!',
        actions: [
          {
            label: 'Head to the Branwen Home to Ask Finch',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    // Subsequent inspection while gathering components or before returning to Finch
    const hasCap = seen.has('llew_story_comp_capacitor');
    const hasCoil = seen.has('llew_story_comp_coil');
    const hint = !seen.has('llew_story_finch_prototype_accepted')
      ? 'Hawke glances back up the road: "Let\'s ride east to the Branwen Home and ask Finch if she can build something to shatter this barrier."'
      : hasCap && hasCoil
        ? 'Hawke pats his satchel: "We\'ve got both components! Let\'s head back to Finch at the Branwen Home so she can finish the Ward-Breaker Prototype."'
        : 'Hawke eyes the humming violet veil: "Still solid as iron. We need both rare components from Sagehollow Vault (Lv. 11–13) and Mossveil Catacomb (Lv. 14–16) so Finch can finish her Ward-Breaker."';
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Southern Pass • Shimmering Violet Barrier',
      portrait: 'hawke',
      speakerTone: 'llew',
      body: hint,
      actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    } as DialoguePayload);
  }

  /**
   * Scarce campfires (3) and lone tents (2) placed mostly off the beaten trails,
   * plus abundant storybook flora: tree clusters, standing stones, brush, boulders & mushrooms.
   */
  /**
   * Roadside turnout along the Southern Road featuring the Curio Cart,
   * the Curio-Peddler stocked with Level 10-20 cursed & non-cursed relics,
   * and the pettable pack mule. (Strictly NO Dual Rapiers, War Axes, or Greatswords!)
   */
  private buildCurioCartTurnout(): void {
    const cy = 24200;
    const roadX = this.getRoadCenterX(cy);
    const cx = roadX + 430;
    this.curioCartPos = { x: cx, y: cy };

    // Cobble/dirt turnout bay off the main road
    this.drawWagonTrail(
      [
        { x: roadX, y: cy - 110 },
        { x: cx - 120, y: cy - 25 },
        { x: cx - 60, y: cy + 50 },
        { x: roadX, y: cy + 130 },
      ],
      110
    );

    const turnoutGfx = this.add.graphics().setDepth(-87);
    turnoutGfx.fillStyle(0x9a8866, 0.36);
    turnoutGfx.fillEllipse(cx, cy, 520, 380);

    // Curio Cart prop
    if (this.textures.exists('props_curio_cart')) {
      this.add.image(cx + 24, cy - 22, 'ground_shadow').setScale(1.65, 0.85).setAlpha(0.32).setDepth(cy - 24);
      this.add.image(cx + 24, cy - 22, 'props_curio_cart').setOrigin(0.5, 0.92).setScale(0.42).setDepth(cy - 22);
      this.addLanternGlow(cx - 24, cy - 102, 0xb8f0e4, 1.35, 0.4);
      this.blockers.push({ x: cx + 24, y: cy - 30, r: 62 });
    }

    // Curio-Peddler NPC (Sable) standing right beside his Curio Cart
    const peddlerX = cx - 82;
    const peddlerY = cy + 28;
    const sableTex = this.textures.exists('npc_curio_peddler') ? 'npc_curio_peddler' : 'npc_sable';
    if (this.textures.exists(sableTex)) {
      this.add.image(peddlerX, peddlerY - 2, 'ground_shadow').setScale(0.8, 0.54).setAlpha(0.34).setDepth(peddlerY - 2);
      this.add.image(peddlerX, peddlerY, sableTex).setOrigin(0.5, 1).setScale(0.24).setDepth(peddlerY);
      this.blockers.push({ x: peddlerX, y: peddlerY - 8, r: 22 });
    }
    this.interactives.push({
      id: 'sr_curio_peddler',
      x: peddlerX,
      y: peddlerY + 12,
      radius: 102,
      label: 'Browse Curio Cart (Lv. 10–20 Relics & Cursed Trinkets)',
      onInteract: () => {
        audioManager.playSfx('click');
        this.openSouthernCurioShop();
      },
    });

    // Pettable Pack Mule resting beside the cart
    const muleX = cx + 148;
    const muleY = cy + 36;
    if (this.textures.exists('props_pack_mule')) {
      this.add.image(muleX, muleY - 2, 'ground_shadow').setScale(1.05, 0.58).setAlpha(0.32).setDepth(muleY - 2);
      this.add.image(muleX, muleY, 'props_pack_mule').setOrigin(0.5, 0.92).setScale(0.34).setDepth(muleY);
      this.blockers.push({ x: muleX, y: muleY - 8, r: 30 });
      this.interactives.push({
        id: 'sr_curio_mule',
        x: muleX,
        y: muleY + 12,
        radius: 92,
        label: 'Pet the Curio Cart Mule',
        onInteract: () => {
          audioManager.playSfx('mule_snort');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Curio Cart Pack Mule',
            portrait: 'pack_mule',
            speakerTone: 'path',
            body:
              'The sturdy pack mule flicks its long velvety ears and leans happily into your palm, tiny jade chimes tinkling softly from its leather halter as it munches on roadside sage clover.',
            actions: [{ label: 'Good Mule', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }
  }

  private openSouthernCurioShop(): void {
    audioManager.playSfx('click');
    audioManager.playNpcGreeting('sable', 'Sable the Curio-Peddler');
    gameEvents.emit('ui:open-curio-shop', { mode: 'southern_road' });
  }

  /**
   * Interactive Milemarkers & Fast-Travel Points along the Southern Road:
   *  - Northern Gate
   *  - Hunter Base Camp
   *  - Curio Cart Turnout
   *  - Homestead Lane (very near the eastern entrance to the homestead yard!)
   */
  private buildFastTravelMilemarkers(): void {
    const spots: Array<{ id: string; label: string; x: number; y: number }> = [
      { id: 'ft_north_gate', label: 'Northern Gate (Overworld Border)', x: NORTH_GATE_X - 185, y: NORTH_GATE_Y + 260 },
      {
        id: 'ft_estate_lane',
        label: 'Grand Estate Gate (North-East Entrance)',
        x: this.northEastEstateEndX - 240,
        y: NORTH_EAST_ESTATE_Y + 132,
      },
      { id: 'ft_hunter_camp', label: 'Hunter Base Camp', x: this.getRoadCenterX(HUNTER_CAMP_Y) + 195, y: HUNTER_CAMP_Y + 95 },
      { id: 'ft_curio_cart', label: 'Curio Cart Turnout', x: this.curioCartPos.x - 210, y: this.curioCartPos.y + 85 },
      { id: 'ft_homestead_lane', label: 'Homestead Lane (East Entrance)', x: this.eastBranchEndX - 240, y: EAST_BRANCH_Y + 132 },
      {
        id: 'ft_south_exit',
        label: 'Southern Pass Milemarker (Road to Harbor Town)',
        x: this.getRoadCenterX(SOUTH_GATE_Y - 140) - 185,
        y: SOUTH_GATE_Y - 140,
      },
    ];
    this.milemarkers = spots;

    for (const m of spots) {
      if (this.textures.exists('props_milestone')) {
        this.add.image(m.x, m.y - 2, 'ground_shadow').setScale(0.82, 0.5).setAlpha(0.3).setDepth(m.y - 3);
        this.add.image(m.x, m.y, 'props_milestone').setOrigin(0.5, 0.94).setScale(0.35).setDepth(m.y);
        this.addLanternGlow(m.x, m.y - 46, 0xffe49e, 0.9, 0.3);
        this.blockers.push({ x: m.x, y: m.y - 6, r: 22 });
      }
      this.interactives.push({
        id: `milemarker_${m.id}`,
        x: m.x,
        y: m.y + 16,
        radius: 108,
        label: `Read Milemarker — ${m.label}`,
        onInteract: () => this.openFastTravelMenu(m.id),
      });
    }
  }

  private openFastTravelMenu(currentId: string): void {
    audioManager.playSfx('click');
    if (gameStore.isLlewPartyActive()) {
      const current = this.milemarkers.find((m) => m.id === currentId);
      const isSouthExit = currentId === 'ft_south_exit';
      gameEvents.emit('ui:show-dialogue', {
        speaker: `Road Milemarker • ${current?.label ?? 'Southern Road'}`,
        portrait: 'pemberton',
        speakerTone: 'llew',
        body: isSouthExit
          ? 'The weathered limestone milemarker beside the Southern Pass points down the coastal switchback toward the harbor town.\n\n' +
            'Pemberton gazes south past the pass, resting a gloved hand on his reins: "Just beyond this pass lies the road to the harbor town and my contact. Stay sharp, Orion—Hawke. We ride through on horseback; House Llew needs no mage\'s parlor-trick teleportation."'
          : 'A carved limestone road milemarker etched with distances to the Northern Gate, House Llew\'s Estate, and the Southern Pass toward the harbor town.\n\n' +
            'Pemberton glances at the stone coolly: "Fast travel by teleportation is out of the question without a mage—and frankly, Sovereign, Ironwood, and Cinder will carry us down this road swiftly enough."',
        actions: [{ label: 'Back to the Road', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    const current = this.milemarkers.find((m) => m.id === currentId);
    if (current && !gameStore.visitedLocations.has(current.id)) {
      gameStore.visitedLocations.add(current.id);
      void gameStore.saveNow();
    }
    const label = current?.label ?? 'Southern Road Milemarker';
    gameEvents.emit('ui:show-dialogue', {
      speaker: `Stone Milemarker • ${label}`,
      portrait: 'duo',
      speakerTone: 'brent',
      body:
        `Carved directional arrows weather into the mossy stone here, marking ${label} along the winding sage hills.\n\n` +
        `(Tip: Open the World Map / Quest Log [M / Q] to cast Path's teleportation spell to any Southern Road landmark you have discovered.)`,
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

  /**
   * Scatter glowing harvestable herbs & ingredients for cooking and alchemy across the South Road,
   * strictly clear of cobblestone roads, rivers, Hunter Base Camp, and perimeter fences.
   */
  private static harvestRespawnUntil: Map<string, number> = new Map();

  private buildHarvestableIngredients(): void {
    const defs: Array<{ key: 'moonleaf' | 'mushroom' | 'briarberry'; name: string; tex: string; tint: number }> = [
      { key: 'moonleaf', name: 'Moonleaf Herb', tex: 'props_herbs', tint: 0xa8f5c8 },
      { key: 'mushroom', name: 'Lantern Mushroom', tex: 'props_mushrooms', tint: 0xffd98a },
      { key: 'briarberry', name: 'Wild Briarberry', tex: 'props_berry_bush', tint: 0xff9ec2 },
    ];
    const HARVEST_RESPAWN_MS = 120_000;
    const TARGET_COUNT = 84; // ~40% fewer than original 142
    const MIN_SPACING = 440;
    const placedPoints: Array<{ x: number; y: number }> = [];
    let placed = 0;

    for (let i = 0; i < 640 && placed < TARGET_COUNT; i++) {
      const sy = 1200 + (i / 640) * (WORLD_H - 2500) + (this.hash(i * 19.3) - 0.5) * 260;
      const b = getSouthernBoundsAtY(sy);
      const roadX = this.getRoadCenterX(sy);
      const side = i % 2 === 0 ? -1 : 1;
      const offset = 280 + this.hash(i * 31.7 + 4) * 4350;
      const sx = Phaser.Math.Clamp(roadX + side * offset, b.minX + 210, b.maxX - 210);

      // Strictly clear of roads, rivers, Hunter Base Camp, estates, and other harvestables
      if (Math.abs(sx - roadX) < 250) continue;
      if (this.isOnMainRoadOrEastBranch(sx, sy, 295)) continue;
      if (sx > roadX && Math.abs(sy - this.getEastBranchY(sx)) < 225) continue;
      if (sx > roadX - 260 && Math.abs(sy - NORTH_EAST_ESTATE_Y) < 360) continue;
      if (Math.hypot(sx - this.northEastEstateEndX, sy - NORTH_EAST_ESTATE_Y) < 800) continue;
      if (this.isInRiver(sx, sy, 200)) continue;
      if (this.isInHunterCamp(sx, sy, 280)) continue;
      if (Math.hypot(sx - this.curioCartPos.x, sy - this.curioCartPos.y) < 340) continue;
      if (placedPoints.some((p) => Math.hypot(p.x - sx, p.y - sy) < MIN_SPACING)) continue;

      placedPoints.push({ x: sx, y: sy });

      const d = defs[placed % defs.length];
      const tex = this.textures.exists(d.tex) ? d.tex : 'props_herbs';
      const glow = this.add
        .image(sx, sy - 14, this.textures.exists('collectable_halo') ? 'collectable_halo' : 'soft_glow')
        .setTint(d.tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.18)
        .setAlpha(0.68)
        .setDepth(sy - 2);
      this.glows.push({ sprite: glow, baseAlpha: 0.64, phase: placed * 0.7 });
      const sparkle = this.add
        .image(sx, sy - 26, 'sparkle_star')
        .setTint(0xfff4c2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.46)
        .setAlpha(0.82)
        .setDepth(sy + 2);
      this.glows.push({ sprite: sparkle, baseAlpha: 0.78, phase: placed * 1.1 + 0.5 });
      const sprite = this.add
        .image(sx, sy, tex)
        .setOrigin(0.5, 0.92)
        .setScale(d.key === 'briarberry' ? 0.28 : 0.31)
        .setDepth(sy);
      const nodeId = `sr_herb_${placed}`;

      const registerNodeInteractive = () => {
        if (this.interactives.some((it) => it.id === nodeId)) return;
        this.interactives.push({
          id: nodeId,
          x: sx,
          y: sy + 8,
          radius: 92,
          label: `Gather ${d.name}`,
          onInteract: () => {
            const now = Date.now();
            const until = SouthernRoadScene.harvestRespawnUntil.get(nodeId) ?? 0;
            if (now < until) return;
            SouthernRoadScene.harvestRespawnUntil.set(nodeId, now + HARVEST_RESPAWN_MS);
            audioManager.playSfx('heal');
            gameStore.ingredients[d.key] = (gameStore.ingredients[d.key] ?? 0) + 2;
            gameStore.emitHudUpdate();
            void gameStore.saveNow();
            sprite.setVisible(false);
            glow.setVisible(false);
            sparkle.setVisible(false);
            this.interactives = this.interactives.filter((it) => it.id !== nodeId);
            const lootTxt = this.add
              .text(sx, sy - 64, `+2 ${d.name}`, {
                fontFamily: 'MedievalSharp, Georgia, serif',
                fontSize: '19px',
                fontStyle: 'bold',
                color: '#d8ffd0',
                stroke: '#26140a',
                strokeThickness: 5,
              })
              .setOrigin(0.5)
              .setDepth(sy + 600);
            this.tweens.add({
              targets: lootTxt,
              y: lootTxt.y - 38,
              alpha: { from: 1, to: 0 },
              delay: 1400,
              duration: 900,
              ease: 'Quad.easeIn',
              onComplete: () => lootTxt.destroy(),
            });
            gameEvents.emit('ui:show-toast', `✦ Gathered +2 ${d.name} for cooking & alchemy!`);
            this.time.delayedCall(HARVEST_RESPAWN_MS, () => {
              if (!this.scene.isActive('SouthernRoadScene') || !sprite.active) return;
              SouthernRoadScene.harvestRespawnUntil.delete(nodeId);
              sprite.setVisible(true);
              glow.setVisible(true);
              sparkle.setVisible(true);
              registerNodeInteractive();
            });
          },
        });
      };

      const remainingCooldown = (SouthernRoadScene.harvestRespawnUntil.get(nodeId) ?? 0) - Date.now();
      if (remainingCooldown > 0) {
        sprite.setVisible(false);
        glow.setVisible(false);
        sparkle.setVisible(false);
        this.time.delayedCall(remainingCooldown, () => {
          if (!this.scene.isActive('SouthernRoadScene') || !sprite.active) return;
          SouthernRoadScene.harvestRespawnUntil.delete(nodeId);
          sprite.setVisible(true);
          glow.setVisible(true);
          sparkle.setVisible(true);
          registerNodeInteractive();
        });
      } else {
        registerNodeInteractive();
      }
      placed += 1;
    }

    // Add shimmering fishing spots along both Southern Road riverbanks (clear of bridges)
    const fishingSpots: Array<{ id: string; x: number; y: number; name: string }> = [
      { id: 'sr_fish_north_1', x: 2450, y: 8620, name: 'Northern River Shallows (West Bank)' },
      { id: 'sr_fish_north_2', x: 3550, y: 8810, name: 'Sagebend Fishing Hole' },
      { id: 'sr_fish_north_3', x: 5850, y: 9070, name: 'Eastern Reed Bank' },
      { id: 'sr_fish_south_1', x: 2550, y: 22830, name: 'Southern River Bend (West)' },
      { id: 'sr_fish_south_2', x: 3780, y: 22690, name: 'Willow Pool Fishing Spot' },
      { id: 'sr_fish_south_3', x: 5980, y: 22410, name: 'Amber Current Shallows' },
    ];
    for (let idx = 0; idx < fishingSpots.length; idx++) {
      const spot = fishingSpots[idx];
      const ripple = this.add
        .image(spot.x, spot.y + 42, 'soft_glow')
        .setTint(0x9ce8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.1, 0.55)
        .setAlpha(0.55)
        .setDepth(spot.y - 4);
      this.glows.push({ sprite: ripple, baseAlpha: 0.52, phase: idx * 1.3 });
      const glint = this.add
        .image(spot.x, spot.y + 38, 'sparkle_star')
        .setTint(0xd8f8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.58)
        .setAlpha(0.85)
        .setDepth(spot.y + 4);
      this.glows.push({ sprite: glint, baseAlpha: 0.8, phase: idx * 1.7 + 0.4 });
      const launchRiverFishing = () => {
        openUnderwaterFishingMiniGame({
          spotName: spot.name,
          environment: 'river',
          onCaught: (result) => {
            const catches = ['Silver River Trout', 'Golden Sage Carp', 'Speckled Brook Bass'];
            const rareCatches = ['Dewglass River Trout', 'Gilded Current Salmon', 'Sapphire Brook Pike'];
            const isRare = result.caughtKind === 'rare' || result.caughtKind === 'trophy';
            const isTreasure = result.caughtKind === 'treasure';
            const fishName = isRare
              ? rareCatches[Math.floor(Math.random() * rareCatches.length)]
              : catches[idx % catches.length];
            const fishCount = result.caughtKind === 'trophy' ? 3 : isRare ? 2 : 1;
            const coinGain = isTreasure ? 48 : isRare ? 24 : 0;

            audioManager.playSfx(isRare || isTreasure ? 'levelup' : 'heal');
            gameStore.catchFish(fishCount, coinGain);
            gameStore.ingredients.moonleaf = (gameStore.ingredients.moonleaf ?? 0) + 1;
            gameStore.stats.hp = Math.min(gameStore.stats.maxHp, gameStore.stats.hp + 20);
            gameStore.companion.hp = Math.min(gameStore.companion.maxHp, gameStore.companion.hp + 20);

            let bonusNote = '';
            if (isTreasure) {
              gameStore.stats.potions += 1;
              gameStore.monsterIngredients.moonlit_river_pearl =
                (gameStore.monsterIngredients.moonlit_river_pearl ?? 0) + 1;
              bonusNote = `\n✦ Sunken River Lockbox! (+${coinGain} Coin, +1 Traveler's Cordial & +1 Moonlit River Pearl!)`;
            } else if (isRare) {
              gameStore.monsterIngredients.silverfin_scale =
                (gameStore.monsterIngredients.silverfin_scale ?? 0) + 1;
              gameStore.recordRareFish(fishName);
              bonusNote = `\n★ Rare River Catch! (+${coinGain} Coin & +1 Silverfin Scale!)`;
            }

            gameStore.emitHudUpdate();
            void gameStore.saveNow();

            const rodTag = result.rod.tier > 0 ? ` (${result.rod.name})` : '';
            const isLlew = gameStore.isLlewPartyActive();
            gameEvents.emit('ui:show-dialogue', {
              speaker: isTreasure ? `✦ Sunken River Treasure • ${spot.name}` : `✦ Fishing Catch • ${fishName}!`,
              portrait: isLlew ? 'hawke' : 'brent',
              speakerTone: isLlew ? 'llew' : 'brent',
              body:
                `A crisp tug bends the line${rodTag}! You haul a gleaming ${fishName} from the clear southern current at ${spot.name}.\n\n` +
                `✦ Caught ${fishName}! (+${fishCount} Fish, +1 Moonleaf Herb, +20 Party HP restored)${bonusNote}`,
              actions: [
                {
                  label: 'Cast Line Again',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    this.time.delayedCall(60, () => launchRiverFishing());
                  },
                },
                {
                  label: 'Pack Up Rod',
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          },
        });
      };

      this.interactives.push({
        id: spot.id,
        x: spot.x,
        y: spot.y,
        radius: 115,
        label: `Cast Fishing Line — ${spot.name}`,
        onInteract: () => {
          launchRiverFishing();
        },
      });
    }

    // Scenic hand-painted watercolor fishing ponds along the Southern Road (matching North Moors style, strictly clear of roads, wagon trails, bridges, rivers & POIs)
    const roadFishingPonds: Array<{
      id: string;
      name: string;
      x: number;
      y: number;
      rx: number;
      ry: number;
      angle: number;
      flipX: boolean;
      tint: number;
    }> = [
      { id: 'sr_pond_fern_hollow', name: 'Fernhollow Mirror Pond', x: 2560, y: 3650, rx: 145, ry: 88, angle: -4, flipX: false, tint: 0xffffff },
      { id: 'sr_pond_briar_pool', name: 'Briarshade Lily Pond', x: 5860, y: 12150, rx: 155, ry: 92, angle: 5, flipX: true, tint: 0xf2f7fc },
      { id: 'sr_pond_moss_mere', name: 'Mossmere Woodland Pond', x: 2480, y: 19200, rx: 150, ry: 90, angle: -3, flipX: false, tint: 0xecf4f8 },
      { id: 'sr_pond_meadow_basin', name: 'Southmeadow Reed Pond', x: 5860, y: 24800, rx: 160, ry: 94, angle: 4, flipX: true, tint: 0xf4f8f2 },
    ];
    const cattailTints = [0xffffff, 0xf2f6e8, 0xe8efe0, 0xf7f2e4, 0xecf3e6];
    for (let pIdx = 0; pIdx < roadFishingPonds.length; pIdx++) {
      const pond = roadFishingPonds[pIdx];
      // Verify clearance against main road, wagon trails, and rivers; nudge safely outward if needed
      let px = pond.x;
      let py = pond.y;
      const isPondSpotClear = (cx: number, cy: number): boolean =>
        !this.isOnMainRoadOrEastBranch(cx, cy, pond.rx + 145) &&
        !this.isOnWagonTrail(cx, cy, pond.rx + 125) &&
        !this.isInRiver(cx, cy, pond.rx + 145) &&
        !this.isOnBridge(cx, cy, pond.rx + 145) &&
        !this.isInHunterCamp(cx, cy, pond.rx + 120);
      if (!isPondSpotClear(px, py)) {
        const dir = px < this.getRoadCenterX(py) ? -1 : 1;
        for (let attempt = 1; attempt <= 8; attempt++) {
          const candX = px + dir * attempt * 180;
          if (isPondSpotClear(candX, py)) {
            px = candX;
            break;
          }
        }
      }
      pond.x = px;
      pond.y = py;

      // Exact hand-painted watercolor pond sprite matching Northern Moorlands (OverworldScene)
      if (this.textures.exists('props_pond_watercolor')) {
        const scaleX = (pond.rx * 2.65) / 453;
        const scaleY = (pond.ry * 2.55) / 300;
        const pondImg = this.add
          .image(pond.x, pond.y, 'props_pond_watercolor')
          .setOrigin(0.5, 0.5)
          .setScale(scaleX, scaleY)
          .setFlipX(pond.flipX)
          .setAngle(pond.angle)
          .setDepth(-92);
        if (pond.tint !== 0xffffff) pondImg.setTint(pond.tint);
      } else {
        this.add.ellipse(pond.x, pond.y, pond.rx * 2.02, pond.ry * 2.02, 0x4c9596, 0.86).setDepth(-92);
      }

      // Lush hand-drawn cattail clusters on north/east/west edges, leaving south fishing bank wide open
      if (this.textures.exists('props_reeds_clump')) {
        const candidateAngles = [-Math.PI * 0.88, -Math.PI * 0.56, -Math.PI * 0.22, Math.PI * 0.04, Math.PI * 0.96];
        const seedBase = 9200 + pIdx * 137;
        for (let ci = 0; ci < candidateAngles.length; ci++) {
          const angJitter = (this.hash(seedBase + ci * 17) - 0.5) * 0.24;
          const ang = candidateAngles[ci] + angJitter;
          if (Math.sin(ang) > 0.2 && Math.abs(Math.cos(ang)) < 0.78) continue;
          const cx = pond.x + Math.cos(ang) * pond.rx * (1.03 + this.hash(seedBase + ci * 31) * 0.14);
          const cy = pond.y + Math.sin(ang) * pond.ry * (1.03 + this.hash(seedBase + ci * 43) * 0.14);
          if (this.isOnMainRoadOrEastBranch(cx, cy, 48) || this.isOnWagonTrail(cx, cy, 42)) continue;
          const stalks = 2 + Math.floor(this.hash(seedBase + ci * 59) * 3);
          for (let si = 0; si < stalks; si++) {
            const sx = cx + (this.hash(seedBase + ci * 97 + si * 13) - 0.5) * 44;
            const sy = cy + (this.hash(seedBase + ci * 101 + si * 19) - 0.5) * 24;
            if (sy > pond.y + pond.ry * 0.55 && Math.abs(sx - pond.x) < 115) continue;
            const sc = 0.175 + this.hash(seedBase + ci * 71 + si * 29) * 0.065;
            this.add
              .image(sx, sy - 1, 'ground_shadow')
              .setScale(sc * 1.7, sc * 0.82)
              .setAlpha(0.28)
              .setDepth(sy - 2);
            this.add
              .image(sx, sy, 'props_reeds_clump')
              .setOrigin(0.5, 0.92)
              .setScale(sc)
              .setFlipX(this.hash(seedBase + ci * 83 + si * 7) < 0.5)
              .setTint(cattailTints[Math.floor(this.hash(seedBase + ci * 61 + si * 11) * cattailTints.length)])
              .setDepth(sy);
          }
        }
      }

      const pondShimmer = this.add
        .image(pond.x, pond.y, 'soft_glow')
        .setTint(0xb5e8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.85, 1.0)
        .setAlpha(0.2)
        .setDepth(-88);
      this.glows.push({ sprite: pondShimmer, baseAlpha: 0.2, phase: pIdx * 1.6 + 0.3 });

      // Prevent walking into the pond center while keeping south fishing bank accessible
      this.blockers.push({ x: pond.x, y: pond.y - 6, r: Math.round(pond.ry * 0.92) });

      const launchPondFishing = () => {
        openUnderwaterFishingMiniGame({
          spotName: pond.name,
          environment: 'pond',
          isRareSpot: true,
          onCaught: (result) => {
            const rod = result.rod;
            const rodTag = rod.tier > 0 ? ` (${rod.name})` : '';
            const isTreasure = result.caughtKind === 'treasure';
            const isLlew = gameStore.isLlewPartyActive();
            let speaker = `🎣 Pond Catch • ${pond.name}`;
            let body = '';

            type PondReagentKey =
              | 'silverfin_scale'
              | 'dewglass_trout'
              | 'mire_reed_essence'
              | 'moonlit_river_pearl'
              | 'luminescent_roe'
              | 'abyssal_ink'
              | 'storm_scale'
              | 'starlight_essence';

            interface PondSpeciesEntry {
              name: string;
              minLb: number;
              maxLb: number;
              weight: number;
              coin: number;
              fishQty: number;
              tier: 'common' | 'rare' | 'trophy' | 'legendary';
              shape: 'standard' | 'koi' | 'eel' | 'whisker' | 'crowned';
              reagent?: PondReagentKey;
              reagentAmt?: number;
              reagentLabel?: string;
              bonusReagent?: PondReagentKey;
              bonusReagentLabel?: string;
              flavor: string;
            }

            const pondSpecies: PondSpeciesEntry[] = [
              // Common woodland pond catches
              {
                name: 'Silver Pond Trout',
                minLb: 1.6,
                maxLb: 4.4,
                weight: 30,
                coin: 14,
                fishQty: 1,
                tier: 'common',
                shape: 'standard',
                flavor: 'A brisk, silver-flanked trout darting through the sunlit shallows',
              },
              {
                name: 'Speckled Reed Perch',
                minLb: 1.2,
                maxLb: 3.6,
                weight: 28,
                coin: 15,
                fishQty: 1,
                tier: 'common',
                shape: 'standard',
                flavor: 'A bright olive-and-amber perch pulled from beneath the lily pads',
              },
              {
                name: 'Golden Sun-Carp',
                minLb: 2.8,
                maxLb: 6.8,
                weight: 22,
                coin: 18,
                fishQty: 1,
                tier: 'common',
                shape: 'standard',
                flavor: 'A plump copper-scaled carp gleaming like a minted coin',
              },
              // Unique Rare pond catches
              {
                name: 'Golden Mist Carp',
                minLb: 5.5,
                maxLb: 12.2,
                weight: 16,
                coin: 36,
                fishQty: 2,
                tier: 'rare',
                shape: 'standard',
                reagent: 'dewglass_trout',
                reagentAmt: 1,
                reagentLabel: '+1 Dewglass Trout',
                flavor: 'Its scales shimmer with a cool pearlescent dew prized by herbalists',
              },
              {
                name: 'Moonlit Ghost Koi',
                minLb: 6.8,
                maxLb: 14.6,
                weight: 14,
                coin: 46,
                fishQty: 2,
                tier: 'rare',
                shape: 'koi',
                reagent: 'moonlit_river_pearl',
                reagentAmt: 1,
                reagentLabel: '+1 Moonlit River Pearl',
                flavor: 'Trailing translucent silver fins like pale ribbon in the water',
              },
              {
                name: 'Emerald Lantern Eel',
                minLb: 7.4,
                maxLb: 16.0,
                weight: 13,
                coin: 52,
                fishQty: 2,
                tier: 'rare',
                shape: 'eel',
                reagent: 'mire_reed_essence',
                reagentAmt: 1,
                reagentLabel: '+1 Mire-Reed Essence',
                flavor: 'A sleek jade-scaled eel with a faint bioluminescent crest along its spine',
              },
              {
                name: 'Gilded Fern-Tench',
                minLb: 8.6,
                maxLb: 18.2,
                weight: 11,
                coin: 58,
                fishQty: 2,
                tier: 'rare',
                shape: 'standard',
                reagent: 'silverfin_scale',
                reagentAmt: 2,
                reagentLabel: '+2 Silverfin Scales',
                flavor: 'A bronze-and-emerald tench whose heavy scales ring softly like coins',
              },
              {
                name: 'Glassfin Lily-Dace',
                minLb: 6.4,
                maxLb: 13.8,
                weight: 10,
                coin: 64,
                fishQty: 2,
                tier: 'rare',
                shape: 'koi',
                reagent: 'luminescent_roe',
                reagentAmt: 1,
                reagentLabel: '+1 Luminescent Roe',
                flavor: 'Delicate crystalline fins scatter rainbow droplets across the mossy bank',
              },
              {
                name: 'Velvet-Whisker Loach',
                minLb: 10.2,
                maxLb: 21.5,
                weight: 9,
                coin: 72,
                fishQty: 2,
                tier: 'rare',
                shape: 'whisker',
                reagent: 'abyssal_ink',
                reagentAmt: 1,
                reagentLabel: '+1 Abyssal Ink',
                flavor: 'A deep-dwelling midnight loach with trailing golden barbels',
              },
              // Trophy & Legendary pond catches
              {
                name: 'Elder Mossback Catfish',
                minLb: 21.5,
                maxLb: 36.8,
                weight: 8,
                coin: 120,
                fishQty: 3,
                tier: 'trophy',
                shape: 'whisker',
                reagent: 'mire_reed_essence',
                reagentAmt: 2,
                reagentLabel: '+2 Mire-Reed Essence',
                bonusReagent: 'silverfin_scale',
                bonusReagentLabel: '+1 Silverfin Scale',
                flavor: 'An ancient whiskered giant draped in emerald pond-moss and weathered scars',
              },
              {
                name: 'Starlit Mirror-Koi',
                minLb: 26.0,
                maxLb: 43.5,
                weight: 4.5,
                coin: 195,
                fishQty: 4,
                tier: 'legendary',
                shape: 'koi',
                reagent: 'moonlit_river_pearl',
                reagentAmt: 2,
                reagentLabel: '+2 Moonlit River Pearls',
                bonusReagent: 'starlight_essence',
                bonusReagentLabel: '+1 Starlight Essence (Imbue Reagent)',
                flavor: 'Its mirror-bright scales reflect the twilight sky like a living constellation',
              },
              {
                name: 'Crowned Fernhollow Sturgeon',
                minLb: 34.5,
                maxLb: 57.0,
                weight: 3.4,
                coin: 245,
                fishQty: 4,
                tier: 'legendary',
                shape: 'crowned',
                reagent: 'luminescent_roe',
                reagentAmt: 2,
                reagentLabel: '+2 Luminescent Roe',
                bonusReagent: 'storm_scale',
                bonusReagentLabel: '+1 Storm-Scale (Imbue Reagent)',
                flavor: 'Armored in gilded scutes and a tall scalloped crest—a true freshwater monarch',
              },
              {
                name: 'Sovereign Willow-Leviathan',
                minLb: 41.0,
                maxLb: 66.5,
                weight: 2.4,
                coin: 295,
                fishQty: 5,
                tier: 'legendary',
                shape: 'crowned',
                reagent: 'starlight_essence',
                reagentAmt: 2,
                reagentLabel: '+2 Starlight Essence (Imbue Reagent)',
                bonusReagent: 'abyssal_ink',
                bonusReagentLabel: '+1 Abyssal Ink',
                flavor: 'A mythic deep-pond colossus whispered of by generations of woodland anglers',
              },
            ];

            if (isTreasure) {
              audioManager.playSfx('levelup');
              speaker = `✦ Sunken Pond Treasure • ${pond.name}!`;
              if (!gameStore.ownedEquipment.has('anglers_pearl_locket')) {
                gameStore.grantEquipment('anglers_pearl_locket');
                body =
                  `CLINK! Your hook snags a velvet-lined brass box resting on the mossy bed of ${pond.name}${rodTag}—inside gleams the Angler's Pearl Locket!\n\n` +
                  `★ New Pond Trinket Unlocked: Angler's Pearl Locket (+2 DEF, +1 SPD, +10 Max HP, +8 Max WP)!\nOpen the Party Menu (C) to equip it!`;
              } else if (!gameStore.ownedEquipment.has('sea_glass_tide_charm') && Math.random() < 0.55) {
                gameStore.grantEquipment('sea_glass_tide_charm');
                body =
                  `CLINK! Beneath the lily roots of ${pond.name}${rodTag}, your line hauls up a wave-worn Sea-Glass Tide Charm!\n\n` +
                  `★ New Trinket Unlocked: Sea-Glass Tide Charm (+4 ATK, +4 DEF, +2 SPD, +18 Max HP, +12 Max WP)!\nOpen the Party Menu (C) to equip it!`;
              } else {
                const coinBonus = 55 + Math.floor(Math.random() * 40);
                gameStore.stats.coin += coinBonus;
                gameStore.stats.potions += 1;
                gameStore.monsterIngredients.moonlit_river_pearl =
                  (gameStore.monsterIngredients.moonlit_river_pearl ?? 0) + 1;
                gameStore.emitHudUpdate();
                void gameStore.saveNow();
                body =
                  `CLINK! You pull up a wax-sealed apothecary coffer from ${pond.name}${rodTag}!\n\n` +
                  `✦ Sunken Haul: +${coinBonus} Coin • +1 Traveler's Cordial • +1 Moonlit River Pearl!`;
              }
            } else {
              // Filter species pool by hooked silhouette tier & shape
              const tierPool =
                result.caughtKind === 'trophy'
                  ? pondSpecies.filter((s) => s.tier === 'trophy' || s.tier === 'legendary')
                  : result.caughtKind === 'rare'
                    ? pondSpecies.filter((s) => s.tier === 'rare' || s.tier === 'trophy')
                    : pondSpecies.filter((s) => s.tier === 'common');

              const shapeMatches = tierPool.filter((s) => s.shape === result.silhouetteShape);
              const pool = shapeMatches.length > 0 ? shapeMatches : tierPool;

              const weighted = pool.map((s) => ({
                entry: s,
                w:
                  s.tier === 'legendary'
                    ? s.weight * (1 + rod.rareOddsBonus * 1.35)
                    : s.tier === 'trophy'
                      ? s.weight * (1 + rod.rareOddsBonus * 0.95)
                      : s.tier === 'rare'
                        ? s.weight * (1 + rod.rareOddsBonus * 0.55)
                        : s.weight,
              }));
              const totalW = weighted.reduce((acc, item) => acc + item.w, 0);
              let roll = Math.random() * totalW;
              let caught = weighted[0].entry;
              for (const item of weighted) {
                roll -= item.w;
                if (roll <= 0) {
                  caught = item.entry;
                  break;
                }
              }

              const weightRoll =
                caught.tier === 'legendary' || result.caughtKind === 'trophy'
                  ? 0.42 + Math.random() * 0.58
                  : Math.min(1, Math.random() + rod.rareOddsBonus * 0.14);
              const weightLb = Number((caught.minLb + weightRoll * (caught.maxLb - caught.minLb)).toFixed(1));
              const trophyCoinBonus = weightRoll > 0.85 ? Math.round(caught.coin * 0.25) : 0;
              const totalCoin = caught.coin + trophyCoinBonus;

              const gained: string[] = [
                `+${caught.fishQty} Fish`,
                `+${totalCoin} Coin${trophyCoinBonus > 0 ? ' (Trophy Size Bonus!)' : ''}`,
              ];

              gameStore.catchFish(caught.fishQty, totalCoin);

              if (caught.reagent) {
                gameStore.addMonsterIngredients({ [caught.reagent]: caught.reagentAmt ?? 1 });
                if (caught.reagentLabel) gained.push(`${caught.reagentLabel} (Alchemy/Imbue)`);
              } else if (Math.random() < 0.35 + rod.rareOddsBonus * 0.25) {
                gameStore.addMonsterIngredients({ mire_reed_essence: 1 });
                gained.push('+1 Mire-Reed Essence');
              }

              if (caught.bonusReagent) {
                gameStore.addMonsterIngredients({ [caught.bonusReagent]: 1 });
                if (caught.bonusReagentLabel) gained.push(caught.bonusReagentLabel);
              }

              if (caught.tier === 'legendary') {
                const legKey = `pond_legendary_catch:${caught.name}`;
                const firstTime = !gameStore.seenStoryBeats.has(legKey);
                gameStore.seenStoryBeats.add(legKey);
                gameStore.recordRareFish(caught.name);
                audioManager.playSfx('victory');
                speaker = `👑 LEGENDARY POND CATCH • ${pond.name}!`;
                const legendNote = firstTime
                  ? `\n\n🏆 NEW LEGENDARY POND TROPHY! ${caught.name} has been inscribed in your Angler's Log!`
                  : `\n\n👑 LEGENDARY HAUL! Another magnificent ${caught.name} landed from ${pond.name}!`;
                body =
                  `THE WATER ERUPTS! After a fierce tug-of-war${rodTag}, you haul a breathtaking ${caught.name} (${weightLb.toFixed(1)} lb) onto the bank!\n${caught.flavor}.\n\n` +
                  `✦ Trophy Haul: ${gained.join(' • ')}${legendNote}`;
              } else if (caught.tier === 'trophy' || caught.tier === 'rare') {
                gameStore.recordRareFish(caught.name);
                audioManager.playSfx('levelup');
                speaker =
                  caught.tier === 'trophy'
                    ? `🏆 Trophy Pond Catch • ${pond.name}!`
                    : `★ Rare Pond Catch • ${pond.name}!`;
                body =
                  `SPLASH! A gleaming ${caught.name} (${weightLb.toFixed(1)} lb) breaks the surface of ${pond.name}${rodTag}!\n${caught.flavor}.\n\n` +
                  `✦ Haul: ${gained.join(' • ')}!`;
              } else {
                audioManager.playSfx('heal');
                body =
                  `SPLASH! You reel in a lively ${caught.name} (${weightLb.toFixed(1)} lb) from ${pond.name}${rodTag}!\n${caught.flavor}.\n\n` +
                  `✦ Haul: ${gained.join(' • ')}!`;
              }
            }

            gameEvents.emit('ui:show-dialogue', {
              speaker,
              portrait: isLlew ? 'hawke' : 'path',
              speakerTone: isLlew ? 'llew' : 'path',
              body,
              actions: [
                {
                  label: 'Cast Line Again',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    this.time.delayedCall(60, () => launchPondFishing());
                  },
                },
                {
                  label: 'Pack Up Rod',
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
          },
        });
      };

      this.interactives.push({
        id: pond.id,
        x: pond.x,
        y: pond.y + pond.ry + 22,
        radius: 118,
        label: `🎣 Cast Pond Fishing Line (${pond.name})`,
        onInteract: () => {
          launchPondFishing();
        },
      });
    }

    // Scatter 24 glowing brass cogwheel salvage piles across the Southern Road for Finch's Tinkerer's Workbench
    const salvagePools: Array<{ label: string; reward: Partial<{ brass_gears: number; coiled_springs: number; prism_shards: number; ward_plates: number }> }> = [
      { label: '+2 Brass Gears & +1 Coiled Spring', reward: { brass_gears: 2, coiled_springs: 1 } },
      { label: '+2 Coiled Springs & +1 Ward Plate', reward: { coiled_springs: 2, ward_plates: 1 } },
      { label: '+1 Prism Shard & +2 Brass Gears', reward: { prism_shards: 1, brass_gears: 2 } },
      { label: '+2 Ward Plates & +1 Prism Shard', reward: { ward_plates: 2, prism_shards: 1 } },
    ];
    let salvagePlaced = 0;
    for (let i = 0; i < 80 && salvagePlaced < 24; i++) {
      const sy = 1400 + (i / 80) * (WORLD_H - 2800) + (this.hash(i * 43.1 + 9) - 0.5) * 340;
      const b = getSouthernBoundsAtY(sy);
      const roadX = this.getRoadCenterX(sy);
      const side = i % 2 === 0 ? 1 : -1;
      const offset = 260 + this.hash(i * 27.3 + 11) * 1680;
      const sx = Phaser.Math.Clamp(roadX + side * offset, b.minX + 210, b.maxX - 210);
      if (Math.abs(sx - roadX) < 210) continue;
      if (this.isOnMainRoadOrEastBranch(sx, sy, 260)) continue;
      if (sx > roadX && Math.abs(sy - this.getEastBranchY(sx)) < 200) continue;
      if (sx > roadX - 240 && Math.abs(sy - NORTH_EAST_ESTATE_Y) < 340) continue;
      if (Math.hypot(sx - this.northEastEstateEndX, sy - NORTH_EAST_ESTATE_Y) < 780) continue;
      if (this.isInRiver(sx, sy, 160)) continue;
      if (this.isInHunterCamp(sx, sy, 270)) continue;
      if (Math.hypot(sx - this.curioCartPos.x, sy - this.curioCartPos.y) < 330) continue;

      const sGlow = this.add
        .image(sx, sy - 12, this.textures.exists('collectable_halo') ? 'collectable_halo' : 'soft_glow')
        .setTint(0xffcf70)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.16)
        .setAlpha(0.66)
        .setDepth(sy - 2);
      this.glows.push({ sprite: sGlow, baseAlpha: 0.62, phase: salvagePlaced * 0.85 });
      const sSparkle = this.add
        .image(sx, sy - 24, 'sparkle_star')
        .setTint(0xffe8a6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.48)
        .setAlpha(0.84)
        .setDepth(sy + 2);
      this.glows.push({ sprite: sSparkle, baseAlpha: 0.78, phase: salvagePlaced * 1.2 + 0.3 });
      const cogTex = this.textures.exists('props_salvage_cogs') ? 'props_salvage_cogs' : 'props_herbs';
      const cogSprite = this.add
        .image(sx, sy, cogTex)
        .setOrigin(0.5, 0.92)
        .setScale(0.34)
        .setDepth(sy);
      const sNodeId = `sr_salvage_cogs_${salvagePlaced}`;
      const pool = salvagePools[salvagePlaced % salvagePools.length];
      let salvaged = false;
      this.interactives.push({
        id: sNodeId,
        x: sx,
        y: sy + 6,
        radius: 96,
        label: 'Salvage Brass Clockwork Parts',
        onInteract: () => {
          if (salvaged) return;
          salvaged = true;
          audioManager.playSfx('victory');
          gameStore.addSalvage(pool.reward);
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          cogSprite.setVisible(false);
          sGlow.setVisible(false);
          sSparkle.setVisible(false);
          this.interactives = this.interactives.filter((it) => it.id !== sNodeId);
          const lootTxt = this.add
            .text(sx, sy - 64, `+${pool.label}`, {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '19px',
              fontStyle: 'bold',
              color: '#ffe69c',
              stroke: '#26140a',
              strokeThickness: 5,
            })
            .setOrigin(0.5)
            .setDepth(sy + 600);
          this.tweens.add({
            targets: lootTxt,
            y: lootTxt.y - 38,
            alpha: { from: 1, to: 0 },
            delay: 1400,
            duration: 900,
            ease: 'Quad.easeIn',
            onComplete: () => lootTxt.destroy(),
          });
          gameEvents.emit('ui:show-toast', `⚙ Salvaged ${pool.label} for Finch's Workbench!`);
        },
      });
      salvagePlaced += 1;
    }
  }

  /**
   * Crimson Dusk Effect #1: Rare glowing Dusk-blooming herbs and hidden Dusk Relics
   * that manifest in the hollows ONLY while Crimson Dusk is active.
   */
  private buildCrimsonDuskNodes(): void {
    const spots: Array<{ id: string; x: number; y: number; kind: 'herb' | 'relic' }> = [
      { id: 'dusk_hollow_herb_1', x: this.getRoadCenterX(3400) - 820, y: 3400, kind: 'herb' },
      { id: 'dusk_hollow_relic_1', x: this.getRoadCenterX(7600) + 920, y: 7600, kind: 'relic' },
      { id: 'dusk_hollow_herb_2', x: this.getRoadCenterX(14200) - 960, y: 14200, kind: 'herb' },
      { id: 'dusk_hollow_relic_2', x: this.getRoadCenterX(18600) + 980, y: 18600, kind: 'relic' },
      { id: 'dusk_hollow_herb_3', x: this.getRoadCenterX(25200) - 860, y: 25200, kind: 'herb' },
      { id: 'dusk_hollow_relic_3', x: this.getRoadCenterX(28200) + 740, y: 28200, kind: 'relic' },
    ];
    const visibleNow = gameStore.crimsonDuskActive;

    for (const s of spots) {
      const tex =
        s.kind === 'herb'
          ? this.textures.exists('props_herbs')
            ? 'props_herbs'
            : 'props_mushrooms'
          : this.textures.exists('props_lorestone')
            ? 'props_lorestone'
            : 'props_cache';
      const glow = this.add
        .image(s.x, s.y - 18, this.textures.exists('soft_glow') ? 'soft_glow' : tex)
        .setTint(s.kind === 'herb' ? 0xff7aa8 : 0xffc864)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.65)
        .setAlpha(visibleNow ? 0.65 : 0)
        .setVisible(visibleNow)
        .setDepth(s.y - 1);
      const sprite = this.add
        .image(s.x, s.y, tex)
        .setOrigin(0.5, 0.92)
        .setScale(s.kind === 'herb' ? 0.3 : 0.34)
        .setTint(s.kind === 'herb' ? 0xffa6c9 : 0xffe09a)
        .setVisible(visibleNow)
        .setDepth(s.y);
      const node = { id: s.id, x: s.x, y: s.y, kind: s.kind, sprite, glow, gathered: false };
      this.duskNodes.push(node);

      this.interactives.push({
        id: s.id,
        x: s.x,
        y: s.y + 8,
        radius: 86,
        label: s.kind === 'herb' ? 'Gather Glowing Dusk-Bloom Herb' : 'Recover Hidden Dusk Relic',
        onInteract: () => {
          if (!gameStore.crimsonDuskActive || node.gathered) return;
          node.gathered = true;
          node.sprite.setVisible(false);
          node.glow.setVisible(false);
          audioManager.playSfx('heal');
          if (s.kind === 'herb') {
            gameStore.ingredients.moonleaf += 3;
            gameStore.ingredients.briarberry += 2;
            gameStore.stats.xp += 35;
          } else {
            gameStore.stats.coin += 65;
            gameStore.stats.xp += 55;
            gameStore.stats.potions += 1;
          }
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: s.kind === 'herb' ? 'Dusk-Blooming Herb' : 'Hidden Dusk Relic',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              s.kind === 'herb'
                ? 'Petals steeped in pale crimson dew unfurl only while the red haze blankets the hollows. You carefully tuck the glowing stems into your satchel!\n\n✦ Gathered +3 Moonleaf, +2 Briarberries & +35 XP!'
                : 'Beneath the crimson light, an ancient engraved charm catches your eye in the moss—invisible by daylight!\n\n✦ Recovered Hidden Dusk Relic (+65 Coin, +1 Traveler\'s Cordial & +55 XP)!',
            actions: [{ label: 'Continue', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }
  }

  private buildScarceCampsAndFlora(): void {
    // 1. Scarce off-road campfires (3 across the entire 32,000px road) & 2 lone tents
    const scarceCamps: Array<{ x: number; y: number; hasTent: boolean; id: string; title: string }> = [
      { x: this.getRoadCenterX(6200) + 1240, y: 6200, hasTent: true, id: 'sr_scarce_camp_1', title: 'Hillside Wayfarer Campfire' },
      { x: this.getRoadCenterX(21400) - 1180, y: 21400, hasTent: false, id: 'sr_scarce_camp_2', title: 'Mossy Hollow Campfire' },
      { x: this.getRoadCenterX(27400) + 980, y: 27400, hasTent: true, id: 'sr_scarce_camp_3', title: 'Southern Ridge Campfire' },
    ];
    for (const c of scarceCamps) {
      this.placeUsableCampfire(c.x, c.y, c.id, c.title);
      if (c.hasTent && this.textures.exists('props_campsite_tent')) {
        const tx = c.x + 118;
        const ty = c.y - 54;
        this.add.image(tx, ty - 4, 'ground_shadow').setScale(1.65, 0.88).setAlpha(0.3).setDepth(ty - 6);
        this.add.image(tx, ty, 'props_campsite_tent').setOrigin(0.5, 0.92).setScale(0.41).setDepth(ty);
        this.blockers.push({ x: tx, y: ty - 18, r: 64 });
      }
    }

    // 2. Roadside lanterns spaced gently along the 32,000px winding road
    for (let ly = 750; ly <= WORLD_H - 950; ly += 1650) {
      const rx = this.getRoadCenterX(ly);
      if (this.isOnBridge(rx, ly, 120) || this.isInRiver(rx, ly, 160)) continue;
      const side = Math.floor(ly / 1650) % 2 === 0 ? -144 : 144;
      const lx = rx + side;
      if (this.isInRiver(lx, ly, 90) || this.isOnBridge(lx, ly, 80)) continue;
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(lx, ly, 'props_road_lantern').setOrigin(0.5, 0.95).setScale(0.32).setDepth(ly);
        this.addLanternGlow(lx, ly - 92, 0xffd27a, 1.05, 0.35);
        this.blockers.push({ x: lx, y: ly - 6, r: 22 });
      }
    }

    const isClearForProp = (x: number, y: number, pad = 120): boolean => {
      const b = getSouthernBoundsAtY(y);
      if (x < b.minX + 135 || x > b.maxX - 135) return false;
      if (y < NORTH_GATE_Y + 180 || y > SOUTH_GATE_Y - 180) return false;
      if (this.isOnMainRoadOrEastBranch(x, y, pad + 65)) return false;
      if (this.isOnWagonTrail(x, y, pad)) return false;
      if (this.isInRiver(x, y, pad + 45)) return false;
      if (this.isOnBridge(x, y, pad + 75)) return false;
      if (this.isInHunterCamp(x, y, 110)) return false;
      for (const c of scarceCamps) {
        if (Math.hypot(x - c.x, y - c.y) < 230) return false;
      }
      for (const inter of this.interactives) {
        if (Math.hypot(x - inter.x, y - inter.y) < 220) return false;
      }
      for (const blk of this.blockers) {
        if (blk.r >= 65 && Math.hypot(x - blk.x, y - blk.y) < blk.r + pad + 95) return false;
      }
      return true;
    };

    // 3. Tree Clusters (oaks, pines, and occasional riverside willows)
    let seed = 8831;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const treeKeys = ['props_tree', 'props_pine_tree', 'props_weeping_willow'].filter((k) => this.textures.exists(k));
    const brushKeys = [
      'props_wild_bush',
      'props_flowering_bush',
      'props_moor_ferns',
      'props_wildflower_patch',
      'props_mushrooms',
    ].filter((k) => this.textures.exists(k));
    if (treeKeys.length > 0) {
      for (let cluster = 0; cluster < 204; cluster++) {
        const cy = 500 + rand() * (WORLD_H - 1000);
        const b = getSouthernBoundsAtY(cy);
        const cx = b.minX + 190 + rand() * Math.max(400, b.maxX - b.minX - 380);
        if (!isClearForProp(cx, cy, 130)) continue;
        const count = 3 + Math.floor(rand() * 4);
        for (let m = 0; m < count; m++) {
          const tx = cx + (rand() - 0.5) * 340;
          const ty = cy + (rand() - 0.5) * 260;
          if (!isClearForProp(tx, ty, 110)) continue;
          const tex = rand() < 0.54 ? treeKeys[0] : treeKeys[Math.floor(rand() * treeKeys.length)];
          const sc = 0.42 + rand() * 0.25;
          this.add.image(tx, ty - 4, 'ground_shadow').setScale(1.15 * sc * 2, 0.56 * sc * 2).setAlpha(0.32).setDepth(ty - 4);
          this.add.image(tx, ty, tex).setOrigin(0.5, 0.94).setScale(sc).setFlipX(rand() < 0.5).setDepth(ty);
          this.blockers.push({ x: tx, y: ty - 14, r: 28 });
          this.treePositions.push({ x: tx, y: ty });
          // Tuck organic ferns/bushes/mushrooms near tree bases for lush woodland clumps
          if (brushKeys.length > 0 && rand() < 0.65) {
            const fx = tx + (rand() - 0.5) * 110;
            const fy = ty + 14 + rand() * 34;
            if (isClearForProp(fx, fy, 64)) {
              const fTex = brushKeys[Math.floor(rand() * brushKeys.length)];
              const fSc = fTex === 'props_mushrooms' ? 0.22 + rand() * 0.1 : 0.26 + rand() * 0.15;
              this.add.image(fx, fy, fTex).setOrigin(0.5, 0.92).setScale(fSc).setFlipX(rand() < 0.5).setDepth(fy - 10);
            }
          }
        }
      }
    }

    // 4. Standing Stones & Boulders
    const stoneKeys = [
      'props_standing_stone',
      'props_celtic_standing_stone',
      'props_celtic_knot_cairn',
      'props_standing_trilithon',
      'props_boulder',
    ].filter((k) => this.textures.exists(k));
    if (stoneKeys.length > 0) {
      for (let i = 0; i < 144; i++) {
        const sy = 550 + rand() * (WORLD_H - 1100);
        const b = getSouthernBoundsAtY(sy);
        const sx = b.minX + 180 + rand() * Math.max(400, b.maxX - b.minX - 360);
        if (!isClearForProp(sx, sy, 95)) continue;
        const tex = stoneKeys[Math.floor(rand() * stoneKeys.length)];
        const isBoulder = tex === 'props_boulder';
        const sc = isBoulder ? 0.24 + rand() * 0.16 : 0.34 + rand() * 0.14;
        this.add.image(sx, sy - 2, 'ground_shadow').setScale(0.95, 0.52).setAlpha(0.28).setDepth(sy - 3);
        this.add.image(sx, sy, tex).setOrigin(0.5, 0.92).setScale(sc).setFlipX(rand() < 0.5).setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 10, r: isBoulder ? 24 : 30 });
      }
    }

    // 5. Lush Brush, Ferns, Wildflowers & Mushrooms across the entire widened valley
    if (brushKeys.length > 0) {
      for (let i = 0; i < 516; i++) {
        const fy = 450 + rand() * (WORLD_H - 900);
        const b = getSouthernBoundsAtY(fy);
        const fx = b.minX + 150 + rand() * Math.max(300, b.maxX - b.minX - 300);
        if (!isClearForProp(fx, fy, 64)) continue;
        const tex = brushKeys[Math.floor(rand() * brushKeys.length)];
        const isMush = tex === 'props_mushrooms';
        const sc = isMush ? 0.22 + rand() * 0.1 : 0.28 + rand() * 0.16;
        this.add.image(fx, fy, tex).setOrigin(0.5, 0.92).setScale(sc).setFlipX(rand() < 0.5).setDepth(fy - 10);
      }
    }
  }

  /**
   * Computes fixed, location-based Southern Road enemy level (10-15):
   *  - Starts at Level 10 near the Northern Exit and near the Branwen Homestead Exit
   *  - Keeps enemies around Hunter Base Camp at a fair Lv. 13 so camp outskirts stay gradual
   *  - Ramps smoothly up to Level 15 deeper out in the outer wilds and far basins
   */
  private computeSouthernEnemyLevel(y: number, jitterSeed: number, x?: number): number {
    const px = x ?? this.getRoadCenterX(y);
    const distFromNorth = Math.hypot((px - NORTH_GATE_X) * 0.65, y - NORTH_GATE_Y);
    const distFromEastEntry = Math.hypot((px - this.eastBranchEndX) * 0.65, y - EAST_BRANCH_Y);
    const nearestExitDist = Math.min(distFromNorth, distFromEastEntry);
    const progress = Phaser.Math.Clamp((nearestExitDist - 900) / 14500, 0, 1);
    let baseLv = 10 + progress * 5.0;

    // Pull levels down gently around Hunter Base Camp so outskirts stay around Lv. 13
    const distFromCamp = Math.hypot((px - this.hunterCampCenter.x) * 0.72, y - this.hunterCampCenter.y);
    if (distFromCamp < 3400) {
      const campBlend = 1 - Phaser.Math.Clamp((distFromCamp - 900) / 2500, 0, 1);
      const campTargetLv = 13.0;
      baseLv = Phaser.Math.Linear(baseLv, Math.min(baseLv, campTargetLv), campBlend);
    }

    const jitter = progress < 0.08 ? 0 : (this.hash(jitterSeed) - 0.5) * 1.1;
    return Phaser.Math.Clamp(Math.round(baseLv + jitter), 10, 15);
  }

  private spawnRoamingBeasts(): void {
    const configs: Array<{
      kind: EnemyKind;
      tex: string;
      anim: string;
      scale: number;
      speed: number;
    }> = [
      { kind: 'crag_boar', tex: 'enemy_crag_boar', anim: 'crag-boar-walk', scale: 0.245, speed: 78 },
      { kind: 'storm_hawk', tex: 'enemy_storm_hawk', anim: 'storm-hawk-fly', scale: 0.27, speed: 98 },
      { kind: 'mossback_bear', tex: 'enemy_mossback_bear', anim: 'mossback-bear-walk', scale: 0.3, speed: 66 },
      { kind: 'briar_treant', tex: 'enemy_briar_treant', anim: 'briar-treant-walk', scale: 0.31, speed: 62 },
      { kind: 'stonehide_beast', tex: 'enemy_stonehide_beast', anim: 'stonehide-beast-walk', scale: 0.31, speed: 70 },
    ];

    let seed = 9103;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const totalSpawns = 136;
    for (let i = 0; i < totalSpawns; i++) {
      const id = `sr_beast_${i}`;
      if (gameStore.defeatedSpawnIds.has(id)) continue;

      const sy = 1350 + (i / totalSpawns) * (WORLD_H - 3000) + (rand() - 0.5) * 340;
      const b = getSouthernBoundsAtY(sy);
      const roadX = this.getRoadCenterX(sy);
      // Scatter across roadside hills, wide basins, AND dedicated east-most / west-most fence stretches
      const sx =
        i >= 108
          ? i % 2 === 0
            ? b.minX + 260 + rand() * 760
            : b.maxX - 260 - rand() * 760
          : i % 3 === 0
            ? Phaser.Math.Clamp(roadX + (i % 2 === 0 ? -1 : 1) * (360 + rand() * 1450), b.minX + 260, b.maxX - 260)
            : b.minX + 280 + rand() * Math.max(400, b.maxX - b.minX - 560);

      // Keep safe breathing room around roads, Hunter Base Camp, Curio Cart, rivers, POIs, and gates
      if (Math.abs(sx - roadX) < 250) continue;
      if (this.isOnMainRoadOrEastBranch(sx, sy, 210)) continue;
      if (this.isInHunterCamp(sx, sy, 280)) continue;
      if (Math.hypot(sx - this.curioCartPos.x, sy - this.curioCartPos.y) < 1150) continue;
      if (this.isInRiver(sx, sy, 140)) continue;
      if (Math.hypot(sx - this.eastBranchEndX, sy - EAST_BRANCH_Y) < 460) continue;
      if (this.interactives.some((inter) => Math.hypot(sx - inter.x, sy - inter.y) < 280)) continue;

      const level = this.computeSouthernEnemyLevel(sy, i * 17.3 + 5.1, sx);
      // Pick beast tier matching level:
      // Lv 12-13: Crag Boar & Storm Hawk
      // Lv 14-16: Crag Boar, Storm Hawk, Mossback Bear, Briar Treant
      // Lv 17-20: Mossback Bear, Briar Treant, Stonehide Beast
      const pool =
        level <= 13
          ? [configs[0], configs[1]]
          : level <= 16
            ? [configs[0], configs[1], configs[2], configs[3]]
            : [configs[2], configs[3], configs[4]];
      const cfg = pool[Math.floor(rand() * pool.length)];
      if (!this.textures.exists(cfg.tex)) continue;

      const shadow = this.add
        .image(sx, sy - 2, 'ground_shadow')
        .setScale(cfg.kind === 'storm_hawk' ? 0.82 : 1.15, 0.58)
        .setAlpha(0.32)
        .setDepth(sy - 3);
      const sprite = this.add
        .sprite(sx, sy, cfg.tex)
        .setOrigin(0.5, cfg.kind === 'storm_hawk' ? 0.85 : 0.94)
        .setScale(cfg.scale)
        .setDepth(sy);
      if (this.anims.exists(cfg.anim)) {
        sprite.play(cfg.anim);
      }
      const tmpl = ENEMY_TEMPLATES[cfg.kind];
      const badge = this.add
        .text(sx, sy - 118, `Lv. ${level} ${tmpl.name}`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '12px',
          color: level >= 17 ? '#ffd6a6' : '#fff6dc',
          backgroundColor: 'rgba(28, 18, 12, 0.78)',
          padding: { x: 6, y: 2 },
          stroke: '#120b06',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(sy + 12);

      this.roamingBeasts.push({
        id,
        kind: cfg.kind,
        baseKind: cfg.kind,
        baseTex: cfg.tex,
        baseAnimKey: cfg.anim,
        baseScale: cfg.scale,
        baseSpeed: cfg.speed,
        isDuskTransformed: false,
        level,
        homeX: sx,
        homeY: sy,
        patrolRadius: 150 + rand() * 110,
        patrolSpeed: cfg.speed,
        angle: rand() * Math.PI * 2,
        sprite,
        shadow,
        badge,
        scale: cfg.scale,
        animKey: cfg.anim,
      });
    }

    this.syncSouthernDuskBeasts(gameStore.crimsonDuskActive);
  }

  private syncSouthernDuskBeasts(active: boolean): void {
    this.lastSyncedDuskState = active;
    const duskMap: Partial<
      Record<
        EnemyKind,
        { kind: EnemyKind; tex: string; anim: string; scale: number; speedMult: number; originY: number }
      >
    > = {
      crag_boar: {
        kind: 'crimson_wolf_pack',
        tex: 'crimson_wolf_walk',
        anim: 'crimson-wolf-walk',
        scale: 0.27,
        speedMult: 1.24,
        originY: 0.94,
      },
      storm_hawk: {
        kind: 'crimson_phantom',
        tex: 'crimson_phantom_float',
        anim: 'crimson-phantom-float',
        scale: 0.28,
        speedMult: 1.18,
        originY: 0.88,
      },
      mossback_bear: {
        kind: 'crimson_ghoul',
        tex: 'crimson_ghoul_walk',
        anim: 'crimson-ghoul-walk',
        scale: 0.31,
        speedMult: 1.22,
        originY: 0.94,
      },
      briar_treant: {
        kind: 'dusk_harvester',
        tex: 'dusk_harvester_walk',
        anim: 'dusk-harvester-walk',
        scale: 0.32,
        speedMult: 1.22,
        originY: 0.94,
      },
      stonehide_beast: {
        kind: 'dusk_stag',
        tex: 'dusk_stag_walk',
        anim: 'dusk-stag-walk',
        scale: 0.33,
        speedMult: 1.24,
        originY: 0.94,
      },
    };

    for (const beast of this.roamingBeasts) {
      if (!beast.sprite.active) continue;
      if (active) {
        if (beast.isDuskTransformed) continue;
        const duskCfg = duskMap[beast.baseKind];
        if (!duskCfg) continue;
        beast.isDuskTransformed = true;
        beast.kind = duskCfg.kind;
        beast.scale = duskCfg.scale;
        beast.animKey = duskCfg.anim;
        beast.patrolSpeed = Math.round(beast.baseSpeed * duskCfg.speedMult);
        if (this.textures.exists(duskCfg.tex)) {
          beast.sprite.setTexture(duskCfg.tex);
        }
        beast.sprite.setOrigin(0.5, duskCfg.originY).setScale(duskCfg.scale);
        if (this.anims.exists(duskCfg.anim)) {
          beast.sprite.play(duskCfg.anim);
        }
        const duskLv = Math.min(20, beast.level + 1);
        const tmpl = ENEMY_TEMPLATES[duskCfg.kind];
        beast.badge
          .setText(`☠ Lv. ${duskLv} ${tmpl.name}`)
          .setColor('#ff9e9e')
          .setBackgroundColor('rgba(52, 10, 18, 0.88)');
      } else {
        if (!beast.isDuskTransformed) continue;
        beast.isDuskTransformed = false;
        beast.kind = beast.baseKind;
        beast.scale = beast.baseScale;
        beast.animKey = beast.baseAnimKey;
        beast.patrolSpeed = beast.baseSpeed;
        if (this.textures.exists(beast.baseTex)) {
          beast.sprite.setTexture(beast.baseTex);
        }
        beast.sprite
          .setOrigin(0.5, beast.baseKind === 'storm_hawk' ? 0.85 : 0.94)
          .setScale(beast.baseScale);
        if (this.anims.exists(beast.baseAnimKey)) {
          beast.sprite.play(beast.baseAnimKey);
        }
        const tmpl = ENEMY_TEMPLATES[beast.baseKind];
        beast.badge
          .setText(`Lv. ${beast.level} ${tmpl.name}`)
          .setColor(beast.level >= 17 ? '#ffd6a6' : '#fff6dc')
          .setBackgroundColor('rgba(28, 18, 12, 0.78)');
      }
    }
  }

  private createWeatherAndDuskOverlays(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;

    this.weatherTintRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x22364a, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(35500);

    if (this.textures.exists('fog_wisp')) {
      for (let i = 0; i < 6; i++) {
        const sp = this.add
          .image(Phaser.Math.FloatBetween(0, viewW), Phaser.Math.FloatBetween(0, viewH), 'fog_wisp')
          .setScrollFactor(0)
          .setScale(Phaser.Math.FloatBetween(2.2, 3.6), Phaser.Math.FloatBetween(1.4, 2.2))
          .setAlpha(0)
          .setDepth(35520);
        this.weatherFogVeils.push({
          sprite: sp,
          speedX: Phaser.Math.FloatBetween(18, 36) * (i % 2 === 0 ? 1 : -1),
          speedY: Phaser.Math.FloatBetween(-5, 5),
          baseAlpha: Phaser.Math.FloatBetween(0.12, 0.22),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        });
      }
    }

    this.rainGfx = this.add.graphics().setScrollFactor(0).setDepth(35540);
    for (let i = 0; i < 115; i++) {
      this.rainDrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        len: 16 + Math.random() * 18,
        speed: 440 + Math.random() * 240,
      });
    }

    this.lightningFlashRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0xdbeeff, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0)
      .setDepth(35545);

    // Crimson Dusk atmospheric wash (mirrors OverworldScene)
    this.crimsonOverlayRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x16030a, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(gameStore.crimsonDuskActive ? 0.26 : 0)
      .setDepth(35600);
    this.crimsonGlowOverlay = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x8e1222, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setAlpha(gameStore.crimsonDuskActive ? 0.34 : 0)
      .setDepth(35601);
  }

  public getWeatherMode(): WeatherMode {
    return this.weatherMode;
  }

  public setWeatherMode(mode: WeatherMode, immediate = false): void {
    this.weatherMode = mode;
    this.weatherTimer = 0;
    this.weatherHoldDuration = Phaser.Math.FloatBetween(26, 44);
    if (immediate) {
      this.weatherWeights = {
        clear: mode === 'clear_breeze' ? 1 : 0,
        mist: mode === 'rolling_mist' ? 1 : 0,
        rain: mode === 'light_rainfall' ? 1 : 0,
        fog: mode === 'valley_fog' ? 1 : 0,
        storm: mode === 'thunderstorm' ? 1 : 0,
      };
    }
  }

  private updateWeatherAndBirds(dt: number): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const inCrimsonDusk = gameStore.crimsonDuskActive;

    // 1. Dynamic weather cycle (occasional thunderstorms when not in Crimson Dusk)
    if (!this.dialogueOpen && !this.transitioning) {
      this.weatherTimer += dt;
      if (this.weatherTimer >= this.weatherHoldDuration) {
        this.weatherTimer = 0;
        const modes: WeatherMode[] = inCrimsonDusk
          ? ['clear_breeze', 'rolling_mist', 'light_rainfall', 'valley_fog']
          : ['clear_breeze', 'rolling_mist', 'light_rainfall', 'valley_fog', 'thunderstorm'];
        const choices = modes.filter((m) => m !== this.weatherMode);
        this.weatherMode = choices[Phaser.Math.Between(0, choices.length - 1)];
        this.weatherHoldDuration =
          this.weatherMode === 'thunderstorm'
            ? Phaser.Math.FloatBetween(32, 48)
            : Phaser.Math.FloatBetween(26, 44);
      }
    }

    const blendRate = Math.min(1, dt * 0.32);
    const stormTarget = this.weatherMode === 'thunderstorm' && !inCrimsonDusk ? 1 : 0;
    this.weatherWeights.clear = Phaser.Math.Linear(this.weatherWeights.clear, this.weatherMode === 'clear_breeze' ? 1 : 0, blendRate);
    this.weatherWeights.mist = Phaser.Math.Linear(this.weatherWeights.mist, this.weatherMode === 'rolling_mist' ? 1 : 0, blendRate);
    this.weatherWeights.rain = Phaser.Math.Linear(this.weatherWeights.rain, this.weatherMode === 'light_rainfall' ? 1 : 0, blendRate);
    this.weatherWeights.fog = Phaser.Math.Linear(this.weatherWeights.fog, this.weatherMode === 'valley_fog' ? 1 : 0, blendRate);
    this.weatherWeights.storm = Phaser.Math.Linear(this.weatherWeights.storm, stormTarget, blendRate);

    const stormW = this.weatherWeights.storm;
    const effectiveRain = Math.min(1, this.weatherWeights.rain + stormW * 1.25);

    if (this.weatherTintRect) {
      const duskScale = inCrimsonDusk ? 0.35 : 1.0;
      if (stormW > 0.05) {
        this.weatherTintRect.setFillStyle(0x131d2e, 1);
        const tintAlpha =
          (stormW * 0.28 + this.weatherWeights.rain * 0.16 + this.weatherWeights.fog * 0.12) * duskScale;
        this.weatherTintRect.setAlpha(Math.min(0.30, tintAlpha));
      } else {
        this.weatherTintRect.setFillStyle(0x22364a, 1);
        const tintAlpha =
          (this.weatherWeights.rain * 0.16 + this.weatherWeights.fog * 0.12 + this.weatherWeights.mist * 0.05) *
          duskScale;
        this.weatherTintRect.setAlpha(tintAlpha);
      }
    }

    const veilScale =
      this.weatherWeights.mist * 0.55 + this.weatherWeights.fog * 1.0 + effectiveRain * 0.25 + stormW * 0.22;
    for (const v of this.weatherFogVeils) {
      const windBoost = 1 + stormW * 0.85;
      v.sprite.x += v.speedX * windBoost * dt;
      v.sprite.y += v.speedY * dt;
      if (v.sprite.x > viewW + 260) v.sprite.x = -260;
      if (v.sprite.x < -260) v.sprite.x = viewW + 260;
      if (v.sprite.y > viewH + 180) v.sprite.y = -180;
      if (v.sprite.y < -180) v.sprite.y = viewH + 180;
      v.sprite.setAlpha(v.baseAlpha * veilScale * (0.85 + 0.15 * Math.sin(this.elapsed * 0.9 + v.phase)));
    }

    if (this.rainGfx) {
      this.rainGfx.clear();
      if (effectiveRain > 0.04) {
        const activeDrops = stormW > 0.2 ? this.rainDrops.length : Math.min(55, this.rainDrops.length);
        const rainSpeedMult = 1 + stormW * 0.45;
        const rainSlant = 0.22 + stormW * 0.12;
        this.rainGfx.lineStyle(
          1.4 + stormW * 0.55,
          inCrimsonDusk ? 0xe8b8c0 : stormW > 0.35 ? 0xc8dcf0 : 0xd8e8f5,
          Math.min(0.52, (0.34 + stormW * 0.16) * effectiveRain)
        );
        for (let i = 0; i < activeDrops; i++) {
          const drop = this.rainDrops[i];
          drop.x -= drop.speed * rainSlant * rainSpeedMult * dt;
          drop.y += drop.speed * rainSpeedMult * dt;
          if (drop.y > viewH + 30) {
            drop.y = -20;
            drop.x = Math.random() * (viewW + 320);
          }
          if (drop.x < -40) drop.x = viewW + 30;
          const len = drop.len * (1 + stormW * 0.35);
          this.rainGfx.lineBetween(drop.x, drop.y, drop.x - len * rainSlant, drop.y + len);
        }
      }
    }

    // 1b. Brief lightning flashes & delayed rolling thunder during thunderstorms (never during Crimson Dusk)
    if (stormW > 0.45 && !inCrimsonDusk && !this.dialogueOpen && !this.transitioning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = Phaser.Math.FloatBetween(6.0, 13.0);
        this.lightningFlashAlpha = Phaser.Math.FloatBetween(0.36, 0.54);
        this.pendingThunderIntensity = Phaser.Math.FloatBetween(0.58, 0.92);
        this.thunderDelayTimer = Phaser.Math.FloatBetween(0.25, 0.9);
      }
    }
    if (this.thunderDelayTimer >= 0) {
      this.thunderDelayTimer -= dt;
      if (this.thunderDelayTimer <= 0) {
        this.thunderDelayTimer = -1;
        if (!inCrimsonDusk && stormW > 0.25) {
          audioManager.playThunder(this.pendingThunderIntensity);
          this.cameras.main.shake(180, 0.0016 * this.pendingThunderIntensity);
        }
      }
    }
    if (this.lightningFlashAlpha > 0.005) {
      this.lightningFlashAlpha = Math.max(0, this.lightningFlashAlpha - dt * 1.9);
    } else {
      this.lightningFlashAlpha = 0;
    }
    if (this.lightningFlashRect) {
      this.lightningFlashRect.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
      this.lightningFlashRect.setAlpha(inCrimsonDusk ? 0 : this.lightningFlashAlpha);
    }

    // 2. Flying birds fading smoothly in and out across the sky (occasional atmospheric pass)
    this.nextBirdSpawnTimer -= dt;
    if (this.nextBirdSpawnTimer <= 0 && this.skyBirds.length < 2 && this.textures.exists('props_wild_bird')) {
      this.nextBirdSpawnTimer = Phaser.Math.FloatBetween(11.0, 20.0);
      const cam = this.cameras.main;
      const fromLeft = Math.random() < 0.5;
      const sx = cam.scrollX + (fromLeft ? -80 : cam.width + 80);
      const sy = cam.scrollY + Phaser.Math.FloatBetween(60, Math.max(140, cam.height * 0.68));
      const sp = this.add
        .sprite(sx, sy, 'props_wild_bird')
        .setScale(Phaser.Math.FloatBetween(0.11, 0.17))
        .setFlipX(!fromLeft)
        .setAlpha(0)
        .setDepth(35450);
      if (this.anims.exists('wild-bird-fly')) {
        sp.play({ key: 'wild-bird-fly', startFrame: Phaser.Math.Between(0, 20) });
      }
      this.skyBirds.push({
        sprite: sp,
        vx: (fromLeft ? 1 : -1) * Phaser.Math.FloatBetween(115, 185),
        vy: Phaser.Math.FloatBetween(-22, 18),
        age: 0,
        life: Phaser.Math.FloatBetween(7.5, 11.5),
        maxAlpha: Phaser.Math.FloatBetween(0.68, 0.92),
        baseY: sy,
        bobAmp: Phaser.Math.FloatBetween(8, 18),
        bobFreq: Phaser.Math.FloatBetween(1.4, 2.3),
      });
    }

    for (let i = this.skyBirds.length - 1; i >= 0; i--) {
      const b = this.skyBirds[i];
      b.age += dt;
      b.sprite.x += b.vx * dt;
      b.baseY += b.vy * dt;
      b.sprite.y = b.baseY + Math.sin(b.age * b.bobFreq) * b.bobAmp;
      // Smooth fade-in and fade-out across flight lifetime
      const fadeIn = Phaser.Math.Clamp(b.age / 1.4, 0, 1);
      const fadeOut = Phaser.Math.Clamp((b.life - b.age) / 1.6, 0, 1);
      b.sprite.setAlpha(b.maxAlpha * Math.min(fadeIn, fadeOut));
      if (b.age >= b.life) {
        b.sprite.destroy();
        this.skyBirds.splice(i, 1);
      }
    }

    // 3. Crimson Dusk timer active across both overworld maps
    if (!gameStore.isCrimsonDuskPausedForStory() && !this.dialogueOpen && !this.transitioning) {
      if (gameStore.crimsonDuskActive) {
        gameStore.crimsonDuskTimer += dt;
        this.crimsonHudAccum += dt;
        if (gameStore.crimsonDuskTimer >= CRIMSON_DUSK_DURATION_SECONDS) {
          gameStore.endCrimsonDusk();
          this.crimsonCycleTimer = 0;
          SouthernRoadScene.persistedCrimsonCycleTimer = 0;
          audioManager.setForestDensity(0.24, false);
          audioManager.playBgm('southern_road');
        } else if (this.crimsonHudAccum >= 1.0) {
          this.crimsonHudAccum = 0;
          gameStore.emitCrimsonDuskHud();
        }
      } else {
        this.crimsonCycleTimer += dt;
        SouthernRoadScene.persistedCrimsonCycleTimer = this.crimsonCycleTimer;
        if (this.crimsonCycleTimer >= CRIMSON_DUSK_CYCLE_SECONDS) {
          this.crimsonCycleTimer = 0;
          SouthernRoadScene.persistedCrimsonCycleTimer = 0;
          if (gameStore.startCrimsonDusk()) {
            audioManager.setForestDensity(0.24, true);
            audioManager.playCrimsonDuskRumble(0.88);
            audioManager.playBgm('crimson_dusk');
          }
        }
      }
    }

    const duskActive = gameStore.crimsonDuskActive;
    if (duskActive !== this.lastSyncedDuskState) {
      this.syncSouthernDuskBeasts(duskActive);
    }
    const duskTarget = duskActive ? 1 : 0;
    if (this.crimsonOverlayRect && this.crimsonGlowOverlay) {
      this.crimsonOverlayRect.setAlpha(Phaser.Math.Linear(this.crimsonOverlayRect.alpha, duskTarget * 0.25, dt * 1.2));
      this.crimsonGlowOverlay.setAlpha(Phaser.Math.Linear(this.crimsonGlowOverlay.alpha, duskTarget * 0.34, dt * 1.2));
    }

    // 4. Southern Road Crimson Dusk Effects:
    //  (a) Dusk-blooming herbs & hidden Dusk Relics in the hollows
    for (const node of this.duskNodes) {
      const show = duskActive && !node.gathered;
      node.sprite.setVisible(show);
      node.glow.setVisible(show);
      if (show) {
        node.glow.setAlpha(0.52 + Math.sin(this.elapsed * 3.4 + node.x * 0.01) * 0.16);
      }
    }

    //  (b) Alerted Hunter Base Camp perimeter ward lanterns ignite brightly
    for (let i = 0; i < this.campWardLanternGlows.length; i++) {
      const wg = this.campWardLanternGlows[i];
      const targetA = duskActive ? 0.54 + Math.sin(this.elapsed * 3.2 + i) * 0.12 : 0;
      wg.setAlpha(Phaser.Math.Linear(wg.alpha, targetA, dt * 2.5));
    }

    //  (c) Faint crimson-gold Drifting Echo Wisps (NO WP/SP drain — eerie spell whispers & memory fragments!)
    if (this.echoWhisperCooldown > 0) this.echoWhisperCooldown = Math.max(0, this.echoWhisperCooldown - dt);
    if (duskActive) {
      if (this.echoWisps.length < 7 && this.textures.exists('soft_glow')) {
        const cam = this.cameras.main;
        const wx = cam.scrollX + Phaser.Math.FloatBetween(80, Math.max(200, cam.width - 80));
        const wy = cam.scrollY + Phaser.Math.FloatBetween(80, Math.max(200, cam.height - 80));
        const sp = this.add
          .image(wx, wy, 'soft_glow')
          .setTint(Math.random() < 0.5 ? 0xff7664 : 0xffc864)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.62)
          .setAlpha(0.55)
          .setDepth(35400);
        this.echoWisps.push({
          sprite: sp,
          vx: Phaser.Math.FloatBetween(-42, 42),
          vy: Phaser.Math.FloatBetween(-26, 26),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          cooldown: 0,
        });
      }
      const echoFragments = [
        'A faint crimson-gold wisp brushes past, carrying a whispered incantation: "...bind the thread... fold the name..."',
        'A drifting echo-wisp murmurs a fleeting memory: "...I promised I\'d be home before the orchard frost..."',
        'Warm gold flickers inside the red wisp—a distant voice whispers: "...don\'t forget the lantern on the sill..."',
        'A ghostly binding chant echoes softly through the grass: "...hollow the vessel... keep the ember..."',
      ];
      for (const w of this.echoWisps) {
        w.sprite.x += w.vx * dt;
        w.sprite.y += (w.vy + Math.sin(this.elapsed * 2.2 + w.phase) * 18) * dt;
        w.sprite.setAlpha(0.42 + Math.sin(this.elapsed * 3.1 + w.phase) * 0.2);
        if (w.cooldown > 0) w.cooldown = Math.max(0, w.cooldown - dt);
        const cam = this.cameras.main;
        if (Math.hypot(w.sprite.x - this.player.x, w.sprite.y - this.player.y) > 1300) {
          w.sprite.setPosition(
            cam.scrollX + Phaser.Math.FloatBetween(60, Math.max(180, cam.width - 60)),
            cam.scrollY + Phaser.Math.FloatBetween(60, Math.max(180, cam.height - 60))
          );
        }
        if (
          w.cooldown <= 0 &&
          this.echoWhisperCooldown <= 0 &&
          !this.dialogueOpen &&
          Phaser.Math.Distance.Between(this.player.x, this.player.y, w.sprite.x, w.sprite.y) < 58
        ) {
          w.cooldown = 10;
          this.echoWhisperCooldown = 9.0;
          const line = echoFragments[Phaser.Math.Between(0, echoFragments.length - 1)];
          const whisper = this.add
            .text(this.player.x, this.player.y - 118, line, {
              fontFamily: 'Spectral, Georgia, serif',
              fontSize: '14px',
              color: '#ffe5c4',
              backgroundColor: 'rgba(34, 14, 18, 0.86)',
              padding: { x: 10, y: 5 },
              wordWrap: { width: 380 },
              align: 'center',
            })
            .setOrigin(0.5)
            .setDepth(36100);
          // Hold at full readability for 5.4s while gently drifting up, then fade smoothly over 2.4s
          this.tweens.add({
            targets: whisper,
            y: whisper.y - 18,
            duration: 5400,
            ease: 'Sine.easeOut',
            onComplete: () => {
              if (!whisper.active) return;
              this.tweens.add({
                targets: whisper,
                y: whisper.y - 16,
                alpha: 0,
                duration: 2400,
                ease: 'Sine.easeIn',
                onComplete: () => whisper.destroy(),
              });
            },
          });
        }
      }
    } else if (this.echoWisps.length > 0) {
      for (const w of this.echoWisps) w.sprite.destroy();
      this.echoWisps = [];
      this.amberPulseCommented = false;
    }

    //  (d) Veteran Ally's Amber Pulse during Crimson Dusk (B Story Nick only — never on Hawke in L Story!)
    if (!gameStore.isLlewPartyActive() && duskActive && this.nickAura?.active) {
      this.nickAura.setVisible(true);
      this.nickAura.setScale(1.18 + Math.sin(this.elapsed * 4.4) * 0.16);
      this.nickAura.setAlpha(0.52 + Math.sin(this.elapsed * 4.4) * 0.16);
      if (this.amberPulseCooldown > 0) this.amberPulseCooldown = Math.max(0, this.amberPulseCooldown - dt);
      if (!this.amberPulseCommented && !this.dialogueOpen && gameStore.crimsonDuskTimer >= 4.0) {
        this.amberPulseCommented = true;
        this.amberPulseCooldown = 18;
        gameStore.stats.hp = Math.min(gameStore.stats.maxHp, gameStore.stats.hp + 12);
        gameStore.companion.hp = Math.min(gameStore.companion.maxHp, gameStore.companion.hp + 12);
        gameStore.emitHudUpdate();
        const pulseText = this.add
          .text(
            this.nickSprite.x,
            this.nickSprite.y - 130,
            '"Hrm... I can feel that distant crimson pull from here. Stay close—let my amber ward steady you." (+12 HP Pulse)',
            {
              fontFamily: 'Spectral, Georgia, serif',
              fontSize: '14px',
              color: '#ffe89a',
              backgroundColor: 'rgba(32, 20, 10, 0.88)',
              padding: { x: 10, y: 5 },
              wordWrap: { width: 380 },
              align: 'center',
            }
          )
          .setOrigin(0.5)
          .setDepth(36110);
        this.tweens.add({
          targets: pulseText,
          y: pulseText.y - 26,
          alpha: 0,
          duration: 4200,
          ease: 'Sine.easeIn',
          onComplete: () => pulseText.destroy(),
        });
      }
    } else if (this.nickAura?.active) {
      this.nickAura.setVisible(!gameStore.isLlewPartyActive()).setScale(0.85);
    }
  }

  private addLanternGlow(x: number, y: number, tint = 0xffcf7a, scale = 1.15, alpha = 0.38): void {
    if (!this.textures.exists('soft_glow')) return;
    const g = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(y + 180);
    this.glows.push({ sprite: g, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
  }

  private handleWhistleForHorses(): void {
    if (this.whistleSequenceActive) return;
    audioManager.playHorseWhistle();
    const note = this.add
      .text(this.player.x, this.player.y - 108, '♪ *whistle!*', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#ffe89a',
        stroke: '#26170b',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(35900);
    this.tweens.add({
      targets: note,
      y: note.y - 36,
      alpha: 0,
      duration: 950,
      ease: 'Sine.easeOut',
      onComplete: () => note.destroy(),
    });

    if (gameStore.seenStoryBeats.has('southern_road_horses_whistled')) {
      if (gameStore.hasAnyMount() && !gameStore.mounted) {
        const pemAbsent = gameStore.isPembertonAbsent();
        const leadSlot: 'brent' | 'path' = pemAbsent ? 'path' : 'brent';
        const compSlot: 'path' | 'sullivan' = pemAbsent ? 'sullivan' : 'path';
        const brentMount = gameStore.getMount(leadSlot);
        if (brentMount) {
          brentMount.pos = { x: Math.round(this.player.x - 68), y: Math.round(this.player.y + 18) };
        }
        const pathMount = gameStore.getMount(compSlot);
        if (pathMount) {
          pathMount.pos = { x: Math.round(this.companion.x - 64), y: Math.round(this.companion.y + 20) };
        }
        if (!pemAbsent) {
          const barleyPos = { x: Math.round(this.nickSprite.x - 74), y: Math.round(this.nickSprite.y + 18) };
          this.barleyParkedPos = barleyPos;
          const barleyMount = gameStore.getMount('sullivan');
          if (barleyMount) barleyMount.pos = barleyPos;
        }
        audioManager.playSfx('horse_nicker');
        this.syncMountedSprites();
        this.mStoryFollowers?.summonParkedMounts();
        gameEvents.emit('ui:show-toast', 'Your horses trot right to your side! Press Space Bar to mount.');
      }
      return;
    }
    this.whistleSequenceActive = true;
    gameStore.seenStoryBeats.add('southern_road_horses_whistled');

    // Clear any stale parked mount sprites before the arrival gallop so only one horse per member appears
    this.brentMountSprite?.destroy();
    this.brentMountSprite = null;
    this.brentMountShadow?.destroy();
    this.brentMountShadow = null;
    this.pathMountSprite?.destroy();
    this.pathMountSprite = null;
    this.pathMountShadow?.destroy();
    this.pathMountShadow = null;

    let brentMount = gameStore.partyMounts.brent;
    let pathMount = gameStore.partyMounts.path;

    // Pull any horses boarded in the Briarhollow Stable back to the party and clear their stalls
    const takeStabledHorse = () => {
      const idx = gameStore.stabledMounts.findIndex((m) => Boolean(m));
      if (idx < 0) return null;
      const horse = gameStore.stabledMounts[idx];
      gameStore.stabledMounts[idx] = null;
      if (horse) {
        horse.pos = null;
      }
      return horse;
    };

    if (!brentMount) {
      const stabled = takeStabledHorse();
      if (stabled) {
        brentMount = stabled;
        gameStore.assignMount('brent', stabled);
      }
    }
    if (!pathMount) {
      const stabled = takeStabledHorse();
      if (stabled) {
        pathMount = stabled;
        gameStore.assignMount('path', stabled);
      }
    }

    const hadMounts = Boolean(brentMount || pathMount);

    if (!hadMounts) {
      const usedNames = new Set<string>();
      const wildBrent = generateRandomWildHorse(0, usedNames);
      usedNames.add(wildBrent.name);
      const wildPath = generateRandomWildHorse(1, usedNames);
      brentMount = {
        uid: wildBrent.uid,
        name: wildBrent.name,
        coat: wildBrent.coat,
        coatLabel: wildBrent.coatLabel,
        personalityId: wildBrent.personalityId,
        personality: wildBrent.personality,
        bio: wildBrent.bio,
        pos: null,
        bondByRider: { brent: 18 },
      };
      pathMount = {
        uid: wildPath.uid,
        name: wildPath.name,
        coat: wildPath.coat,
        coatLabel: wildPath.coatLabel,
        personalityId: wildPath.personalityId,
        personality: wildPath.personality,
        bio: wildPath.bio,
        pos: null,
        bondByRider: { path: 18 },
      };
      gameStore.assignMount('brent', brentMount);
      gameStore.assignMount('path', pathMount);
    }

    const brentVis = getHorseCoatVisuals(brentMount?.coat ?? 'chestnut');
    const pathVis = getHorseCoatVisuals(pathMount?.coat ?? 'palomino');
    const brentTex = this.textures.exists(brentVis.textureKey) ? brentVis.textureKey : 'props_cart_horse';
    const pathTex = this.textures.exists(pathVis.textureKey) ? pathVis.textureKey : 'props_cart_horse';
    const brentHorseName = brentMount?.name ?? 'your steed';
    const pathHorseName = pathMount?.name ?? 'your partner\'s steed';

    void gameStore.saveNow();

    this.time.delayedCall(620, () => {
      if (!this.scene.isActive('SouthernRoadScene')) {
        this.whistleSequenceActive = false;
        return;
      }
      audioManager.playHorseHoofbeat(0, 0.72, 1.0);
      const brentCoat = brentMount?.coat ?? 'chestnut';
      const pathCoat = pathMount?.coat ?? 'palomino';
      const brentRunAnim = brentVis.runAnim || `wild-horse-${brentCoat}-run`;
      const pathRunAnim = pathVis.runAnim || `wild-horse-${pathCoat}-run`;
      const brentWalkAnim = brentVis.walkAnim || `wild-horse-${brentCoat}-walk`;
      const pathWalkAnim = pathVis.walkAnim || `wild-horse-${pathCoat}-walk`;
      const applyGallopScale = (sp: Phaser.GameObjects.Sprite, vis: ReturnType<typeof getHorseCoatVisuals>, fallback: number) => {
        if (vis.targetHeightSide) {
          const fh = sp.frame?.realHeight || sp.frame?.height || 512;
          const isLlewHorse = vis.coat === 'sovereign' || vis.coat === 'ironwood' || vis.coat === 'cinder';
          const targetH = vis.targetHeightSide * (isLlewHorse ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0);
          const s = getHorseScaleForHeight(sp.texture.key, targetH, fh);
          sp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
        } else {
          sp.setScale(fallback);
        }
      };

      // Start off-screen in the wilderness to the west-northwest and gallop smoothly into view at consistent unmounted scale
      const startX = this.player.x - 560;
      const startY = this.player.y - 240;
      const h1 = this.add
        .sprite(startX, startY, brentTex)
        .setOrigin(0.5, 0.92)
        .setFlipX(false)
        .setDepth(startY);
      const h2 = this.add
        .sprite(startX - 90, startY + 56, pathTex)
        .setOrigin(0.5, 0.92)
        .setFlipX(false)
        .setDepth(startY + 56);

      if (this.anims.exists(brentRunAnim)) h1.play(brentRunAnim);
      else if (this.anims.exists(brentWalkAnim)) h1.play(brentWalkAnim);
      applyGallopScale(h1, brentVis, 0.54);
      if (this.anims.exists(pathRunAnim)) h2.play(pathRunAnim);
      else if (this.anims.exists(pathWalkAnim)) h2.play(pathWalkAnim);
      applyGallopScale(h2, pathVis, 0.52);

      this.tweens.add({
        targets: h1,
        x: this.player.x - 92,
        y: this.player.y + 18,
        duration: 1650,
        ease: 'Cubic.easeOut',
        onUpdate: () => h1.setDepth(h1.y),
        onComplete: () => {
          if (h1.anims.isPlaying) h1.anims.stop();
          h1.setTexture(brentTex);
          applyGallopScale(h1, brentVis, 0.54);
        },
      });
      this.tweens.add({
        targets: h2,
        x: this.companion.x - 84,
        y: this.companion.y + 22,
        duration: 1780,
        ease: 'Cubic.easeOut',
        onUpdate: () => h2.setDepth(h2.y),
        onComplete: () => {
          if (h2.anims.isPlaying) h2.anims.stop();
          h2.setTexture(pathTex);
          applyGallopScale(h2, pathVis, 0.52);
          audioManager.playSfx('horse_nicker');
          gameStore.joinNick();
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'The Southern Road • Horses Answered!',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              `The rhythmic thunder of hooves answers your whistle across the sage hills—moments later, ${brentHorseName} and ${pathHorseName} gallop right up onto the cobblestones, snorting eagerly!\n\n` +
              '✦ Mounts ready! Press Space Bar anytime to mount or dismount.',
            actions: [
              {
                label: 'Call Them Close!',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('horse_nicker');
                  const bPos = { x: Math.round(h1.x), y: Math.round(h1.y) };
                  const pPos = { x: Math.round(h2.x), y: Math.round(h2.y) };
                  h1.destroy();
                  h2.destroy();
                  this.whistleSequenceActive = false;
                  const bMount = gameStore.getMount('brent');
                  if (bMount) bMount.pos = bPos;
                  const pMount = gameStore.getMount('path');
                  if (pMount) pMount.pos = pPos;
                  const barleyPos = { x: Math.round(this.nickSprite.x - 74), y: Math.round(this.nickSprite.y + 18) };
                  this.barleyParkedPos = barleyPos;
                  const barleyMount = gameStore.getMount('sullivan');
                  if (barleyMount) barleyMount.pos = barleyPos;
                  gameStore.mounted = false;
                  this.syncMountedSprites();
                  gameStore.seenStoryBeats.add('southern_road_camp_lead_active');
                  gameStore.emitHudUpdate();
                  void gameStore.saveNow();
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Nick • Where to Next?',
                    portrait: 'nick',
                    speakerTone: 'neutral',
                    body:
                      'Nick pats Barley\'s warm shoulder and looks out over the rolling sage hills, his expression narrowing in thought.\n\n' +
                      '"Now that our horses are right beside us, lads, I\'ll be square with you—I don\'t actually know where Gray\'s holed up these days. He\'s been careful about covering his tracks since the old times, and even my usual road contacts haven\'t pinned down his true whereabouts."',
                    actions: [
                      {
                        label: 'Hear Brent\'s Suggestion',
                        primary: true,
                        onClick: () => {
                          audioManager.playSfx('click');
                          gameEvents.emit('ui:show-dialogue', {
                            speaker: 'Brent • A Lead on the Southern Road',
                            portrait: 'brent',
                            speakerTone: 'brent',
                            body:
                              'Brent leans forward in his saddle, glancing up the winding cobbles with a sharp spark of determination.\n\n' +
                              '"Then let\'s ride for the Hunter Base Camp right here along the Southern Road! The Hunters patrol these hills day and night—they hear rumors and spot strange tracks that ordinary travelers miss. If anyone\'s caught wind of Graham or Sullivan, Marshal Dunstan and his scouts will know!"\n\n' +
                              '✦ Story Objective Updated: Speak with the Hunters at Hunter Base Camp (highlighted on your Map [M]).',
                            actions: [
                              {
                                label: 'Ride for Hunter Base Camp!',
                                primary: true,
                                onClick: () => {
                                  audioManager.playSfx('click');
                                  gameEvents.emit('ui:close-dialogue');
                                },
                              },
                            ],
                          } as DialoguePayload);
                        },
                      },
                    ],
                  } as DialoguePayload);
                },
              },
            ],
          } as DialoguePayload);
        },
      });
    });
  }

  private buildParty(): void {
    const b = getSouthernBoundsAtY(this.spawnPos.y);
    const startX = Phaser.Math.Clamp(this.spawnPos.x, b.minX + 80, b.maxX - 80);
    const startY = Phaser.Math.Clamp(this.spawnPos.y, NORTH_GATE_Y + 60, SOUTH_GATE_Y - 80);

    this.playerShadow = this.add.image(startX, startY - 2, 'ground_shadow').setScale(0.84, 0.66).setDepth(startY - 1);
    this.player = this.add.sprite(startX, startY, 'brent_front').setOrigin(0.5, 1).setScale(0.36).setDepth(startY);

    const compX = startX - 64;
    const compY = startY - 32;
    this.companionShadow = this.add.image(compX, compY - 2, 'ground_shadow').setScale(0.86, 0.66).setDepth(compY - 1);
    const pathComp = getPartyAnimScaleComp('path_front');
    this.companion = this.add.sprite(compX, compY, 'path_front').setOrigin(0.5, 1).setScale(0.33 * pathComp, 0.38 * pathComp).setDepth(compY);

    const nickX = compX - 96;
    const nickY = compY - 38;
    const nickTex = this.textures.exists('npc_nick_revealed') ? 'npc_nick_revealed' : 'npc_nick';
    this.nickShadow = this.add.image(nickX, nickY - 2, 'ground_shadow').setScale(0.84, 0.64).setDepth(nickY - 1);
    this.nickSprite = this.add.sprite(nickX, nickY, nickTex).setOrigin(0.5, 1).setScale(0.221).setDepth(nickY);
    this.nickAura = this.add
      .image(nickX, nickY - 82, 'soft_glow')
      .setTint(0xffbe4a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.85)
      .setAlpha(gameStore.isLlewPartyActive() ? 0 : 0.32)
      .setVisible(!gameStore.isLlewPartyActive())
      .setDepth(nickY + 2);
    const hideNickAndBarley = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
    if (hideNickAndBarley) {
      this.nickSprite.setVisible(false);
      this.nickShadow.setVisible(false);
      this.nickAura.setVisible(false).setAlpha(0);
    }

    const barleyX = nickX - 150;
    const barleyY = nickY - 34;
    const barleyTex = this.textures.exists('barley_riding_side') ? 'barley_riding_side' : 'props_cart_horse';
    this.barleyShadow = this.add.image(barleyX, barleyY - 2, 'ground_shadow').setScale(1.24, 0.66).setDepth(barleyY - 1);
    this.barleySprite = this.add
      .sprite(barleyX, barleyY, barleyTex)
      .setOrigin(0.5, 0.94)
      .setScale(barleyTex === 'barley_riding_side' ? 0.281 : 0.38)
      .setDepth(barleyY);
    if (hideNickAndBarley) {
      this.barleySprite.setVisible(false);
      this.barleyShadow.setVisible(false);
    }

    this.mStoryFollowers?.destroy();
    this.mStoryFollowers = new MStoryFollowersController(this, {
      zone: 'southern_road',
      mountedFollowDistOrion: 375,
      mountedFollowDistHawke: 545,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    this.pathTrail = [{ x: startX, y: startY }];
    gameStore.southRoadPos = { x: Math.round(startX), y: Math.round(startY) };
    gameStore.revealSouthRoadAround(startX, startY, 1350);
    this.whistleSequenceActive = false;
    this.nickWasMoving = false;
    this.barleyWasMoving = false;
    this.syncMountedSprites();
    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
    if (isMounted) {
      this.mStoryFollowers.syncMounts(true);
    }
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false, isMounted && Boolean(this.brentMountSprite));
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false, isMounted && Boolean(this.pathMountSprite));
    if (isMounted) {
      const leadSlot: 'brent' | 'path' = gameStore.isPembertonAbsent() ? 'path' : 'brent';
      const compSlot: 'path' | 'sullivan' = gameStore.isPembertonAbsent() ? 'sullivan' : 'path';
      if (this.brentMountSprite) {
        this.updateHorseMountVisual(this.brentMountSprite, this.player, gameStore.getMount(leadSlot), this.playerFacing, false, false);
      }
      if (this.pathMountSprite) {
        this.updateHorseMountVisual(this.pathMountSprite, this.companion, gameStore.getMount(compSlot), this.companionFacing, false, false);
      }
    }
    if (!hideNickAndBarley) {
      this.applyNickFacing(this.nickFacing, false, false, isMounted);
      this.updateBarleyVisual(this.barleyFacing, false, false, isMounted);
    }
  }

  private toggleMounted(): void {
    if (!gameStore.hasAnyMount()) return;
    const wasMounted = gameStore.mounted;
    gameStore.mounted = !gameStore.mounted;
    audioManager.playSfx('horse_nicker');

    const pemAbsent = gameStore.isPembertonAbsent();
    const leadSlot: 'brent' | 'path' = pemAbsent ? 'path' : 'brent';
    const compSlot: 'path' | 'sullivan' = pemAbsent ? 'sullivan' : 'path';

    if (wasMounted && !gameStore.mounted) {
      // Dismounting: park lead mount, companion mount, and Barley/Cinder right where the party dismounts
      const brentMount = gameStore.getMount(leadSlot);
      if (brentMount) {
        brentMount.pos = { x: Math.round(this.player.x - 42), y: Math.round(this.player.y + 22) };
      }
      const pathMount = gameStore.getMount(compSlot);
      if (pathMount) {
        pathMount.pos = { x: Math.round(this.companion.x - 36), y: Math.round(this.companion.y + 22) };
      }
      if (this.barleySprite && !pemAbsent) {
        const bp = { x: Math.round(this.barleySprite.x), y: Math.round(this.barleySprite.y) };
        this.barleyParkedPos = bp;
        const barleyMount = gameStore.getMount('sullivan');
        if (barleyMount) barleyMount.pos = bp;
      }
    } else if (!wasMounted && gameStore.mounted) {
      // Remounting: unpark Barley and bring all mounts back under the riders
      this.barleyParkedPos = null;
    }

    this.syncMountedSprites();
    if (!gameStore.crimsonDuskActive) {
      audioManager.playBgm(gameStore.mounted && gameStore.hasAnyMount() ? 'horse_ride' : 'southern_road');
    }
    gameStore.emitHudUpdate();
    void gameStore.saveNow();
  }

  private syncMountedSprites(): void {
    this.brentMountSprite?.destroy();
    this.brentMountSprite = null;
    this.brentMountShadow?.destroy();
    this.brentMountShadow = null;
    this.pathMountSprite?.destroy();
    this.pathMountSprite = null;
    this.pathMountShadow?.destroy();
    this.pathMountShadow = null;

    if (!gameStore.hasAnyMount()) return;

    const pemAbsent = gameStore.isPembertonAbsent();
    if (pemAbsent) {
      this.barleySprite?.setVisible(false);
      this.barleyShadow?.setVisible(false);
    }
    const brentMount = gameStore.getMount(pemAbsent ? 'path' : 'brent');
    const pathMount = gameStore.getMount(pemAbsent ? 'sullivan' : 'path');

    const scaleParkedHorse = (
      sp: Phaser.GameObjects.Sprite,
      vis: ReturnType<typeof getHorseCoatVisuals>,
      fallback: number,
      unmounted: boolean
    ) => {
      if (vis.targetHeightSide) {
        const fh = sp.frame?.realHeight || sp.frame?.height || 512;
        const isLlewHorse = vis.coat === 'sovereign' || vis.coat === 'ironwood' || vis.coat === 'cinder';
        const targetH = vis.targetHeightSide * (unmounted && isLlewHorse ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0);
        const s = getHorseScaleForHeight(sp.texture.key, targetH, fh);
        sp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
      } else {
        sp.setScale(fallback);
      }
    };

    if (gameStore.mounted) {
      if (brentMount) {
        const vis = getHorseCoatVisuals(brentMount.coat);
        this.brentMountSprite = this.add
          .sprite(this.player.x, this.player.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.player.y - 1);
        scaleParkedHorse(this.brentMountSprite, vis, 0.57, false);
      }

      if (pathMount) {
        const vis = getHorseCoatVisuals(pathMount.coat);
        this.pathMountSprite = this.add
          .sprite(this.companion.x, this.companion.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.companion.y - 1);
        scaleParkedHorse(this.pathMountSprite, vis, 0.55, false);
      }
      return;
    }

    // Dismounted after whistling: leave the horses parked in the world where last dismounted
    if (!gameStore.seenStoryBeats.has('southern_road_horses_whistled')) return;

    const inSouthBounds = (p?: { x: number; y: number } | null): p is { x: number; y: number } =>
      Boolean(p && p.x >= SOUTH_WORLD_MIN_X + 40 && p.x <= SOUTH_WORLD_MAX_X - 40 && p.y >= 40 && p.y <= WORLD_H - 40);

    let anchorX = this.player.x - 42;
    let anchorY = this.player.y + 22;

    if (brentMount) {
      const pos = inSouthBounds(brentMount.pos) ? brentMount.pos : { x: Math.round(this.player.x - 42), y: Math.round(this.player.y + 22) };
      brentMount.pos = pos;
      anchorX = pos.x;
      anchorY = pos.y;
      const vis = getHorseCoatVisuals(brentMount.coat);
      this.brentMountShadow = this.add
        .image(pos.x, pos.y - 2, 'ground_shadow')
        .setScale(1.48, 0.76)
        .setDepth(pos.y - 2);
      this.brentMountSprite = this.add
        .sprite(pos.x, pos.y, vis.textureKey)
        .setOrigin(0.5, 0.94)
        .setFlipX(this.playerFacing === 'left')
        .setDepth(pos.y);
      scaleParkedHorse(this.brentMountSprite, vis, 0.57, true);
    }

    if (pathMount) {
      const pos = inSouthBounds(pathMount.pos) ? pathMount.pos : { x: Math.round(anchorX - 78), y: Math.round(anchorY + 12) };
      pathMount.pos = pos;
      const vis = getHorseCoatVisuals(pathMount.coat);
      this.pathMountShadow = this.add
        .image(pos.x, pos.y - 2, 'ground_shadow')
        .setScale(1.46, 0.76)
        .setDepth(pos.y - 2);
      this.pathMountSprite = this.add
        .sprite(pos.x, pos.y, vis.textureKey)
        .setOrigin(0.5, 0.94)
        .setFlipX(this.companionFacing === 'left')
        .setDepth(pos.y);
      scaleParkedHorse(this.pathMountSprite, vis, 0.55, true);
    }

    if (!pemAbsent && !this.barleyParkedPos && this.barleySprite) {
      const barleyMount = gameStore.getMount('sullivan');
      const savedPos = inSouthBounds(barleyMount?.pos)
        ? barleyMount!.pos!
        : { x: Math.round(anchorX - 146), y: Math.round(anchorY + 4) };
      if (barleyMount) barleyMount.pos = savedPos;
      this.barleyParkedPos = savedPos;
      this.barleySprite.setPosition(savedPos.x, savedPos.y);
    }
  }

  private updateHorseMountVisual(
    mountSprite: Phaser.GameObjects.Sprite | null,
    riderSprite: Phaser.GameObjects.Sprite,
    mountData: TamedMountData | null,
    facing: FacingDirection,
    moving: boolean,
    isRunning: boolean,
    scaleMult = 1.0
  ): void {
    if (!mountSprite || !mountSprite.active || !mountData) return;
    const vis = getHorseCoatVisuals(mountData.coat);
    const bob = moving ? Math.abs(Math.sin(this.elapsed * (isRunning ? 13 : 9.5))) * 4.3 : 0;
    const riderSlot: 'lead' | 'companion' | 'third' =
      riderSprite === this.player ? 'lead' : riderSprite === this.companion ? 'companion' : 'third';
    const riderId: MountedRiderId = resolveMountedRiderId(riderSlot, {
      isLlewParty: gameStore.isLlewPartyActive(),
      isPembertonAbsent: gameStore.isPembertonAbsent(),
      isNickInParty: gameStore.isNickActiveInParty(),
    });
    const { dx: mountDx, dy: mountDy } = getMountedHorseAnchorOffset(riderId, facing, moving, 'southern_road');
    mountSprite.setPosition(riderSprite.x + mountDx, riderSprite.y + mountDy - bob);

    const leadMountMult = getMountedHorseScaleMult(riderId, 'southern_road');
    const effScaleMult = scaleMult * leadMountMult;
    const applyHorseScale = (sideMode: boolean, fallbackX: number, fallbackY = fallbackX) => {
      const targetH = sideMode ? vis.targetHeightSide : vis.targetHeightVert;
      if (targetH) {
        const fh = mountSprite.frame?.realHeight || mountSprite.frame?.height || 256;
        const s = getHorseScaleForHeight(mountSprite.texture.key, targetH, fh) * effScaleMult;
        const sx = s * (vis.stockyScaleX ?? 1.0);
        mountSprite.setScale(sx, s);
      } else {
        mountSprite.setScale(fallbackX * effScaleMult, fallbackY * effScaleMult);
      }
    };

    if (facing === 'down') {
      mountSprite.setDepth(riderSprite.y + 1);
      riderSprite.setDepth(riderSprite.y - 1);
      mountSprite.setFlipX(false);
      const frontAnim = isRunning && vis.frontRunAnim ? vis.frontRunAnim : vis.frontWalkAnim ?? 'wild-horse-front-walk';
      const frontTex = vis.frontTextureKey && this.textures.exists(vis.frontTextureKey) ? vis.frontTextureKey : 'wild_horse_front';
      if (vis.frontTextureKey) {
        mountSprite.clearTint();
      } else {
        mountSprite.setTint(vis.directionalTint);
      }
      if (moving && this.anims.exists(frontAnim)) {
        if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== frontAnim) {
          mountSprite.play(frontAnim);
        }
        mountSprite.anims.timeScale = vis.frontRunAnim ? 1.0 : isRunning ? 1.55 : 1.0;
      } else {
        if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
        if (mountSprite.texture.key !== frontTex) mountSprite.setTexture(frontTex);
      }
      applyHorseScale(false, 0.55, 0.5);
    } else if (facing === 'up') {
      mountSprite.setDepth(riderSprite.y - 1);
      riderSprite.setDepth(riderSprite.y + 1);
      mountSprite.setFlipX(false);
      const backAnim = isRunning && vis.backRunAnim ? vis.backRunAnim : vis.backWalkAnim ?? 'wild-horse-back-walk';
      const backTex = vis.backTextureKey && this.textures.exists(vis.backTextureKey) ? vis.backTextureKey : 'wild_horse_back';
      if (vis.backTextureKey) {
        mountSprite.clearTint();
      } else {
        mountSprite.setTint(vis.directionalTint);
      }
      if (moving && this.anims.exists(backAnim)) {
        if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== backAnim) {
          mountSprite.play(backAnim);
        }
        mountSprite.anims.timeScale = vis.backRunAnim ? 1.0 : isRunning ? 1.55 : 1.0;
      } else {
        if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
        if (mountSprite.texture.key !== backTex) mountSprite.setTexture(backTex);
      }
      applyHorseScale(false, 0.53, 0.49);
    } else {
      mountSprite.setDepth(riderSprite.y - 1);
      riderSprite.setDepth(riderSprite.y + 1);
      mountSprite.clearTint();
      mountSprite.setFlipX(facing === 'left');
      const targetAnim = isRunning ? vis.runAnim : vis.walkAnim;
      if (moving && this.anims.exists(targetAnim)) {
        if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== targetAnim) {
          mountSprite.play(targetAnim);
        }
        mountSprite.anims.timeScale = 1.0;
      } else {
        if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
        if (mountSprite.texture.key !== vis.textureKey) mountSprite.setTexture(vis.textureKey);
      }
      applyHorseScale(true, 0.57);
    }
  }

  private updateBarleyVisual(facing: FacingDirection, moving: boolean, isRunning: boolean, mounted: boolean): void {
    const sprite = this.barleySprite;
    if (!sprite || !sprite.active) return;
    if (gameStore.isPembertonAbsent()) {
      sprite.setVisible(false);
      this.barleyShadow?.setVisible(false);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      const cinderMount = gameStore.getMount('sullivan');
      if (mounted && cinderMount) {
        this.updateHorseMountVisual(sprite, this.nickSprite, cinderMount, facing, moving, isRunning, 1.0);
        return;
      }
      // Parked Cinder (nimble smoky-black courser with riding tack, scaled for unmounted field proportion)
      const isRearingNow = sprite.anims.isPlaying && sprite.anims.currentAnim?.key === 'cinder-courser-rear';
      sprite.clearTint();
      if (!isRearingNow) {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const cinderTex = this.textures.exists('cinder_tack_courser') ? 'cinder_tack_courser' : 'wild_horse_black';
        if (sprite.texture.key !== cinderTex) sprite.setTexture(cinderTex);
      }
      const cinderVis = getHorseCoatVisuals('cinder');
      const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
      const cinderS = getHorseScaleForHeight(
        sprite.texture.key,
        (cinderVis.targetHeightSide ?? 116) * UNMOUNTED_LLEW_HORSE_SCALE_MULT,
        fh
      );
      sprite
        .setOrigin(0.5, 0.94)
        .setScale(cinderS * (cinderVis.stockyScaleX ?? 0.95), cinderS)
        .setFlipX(facing === 'left')
        .setDepth(sprite.y);
      return;
    }
    const bob = mounted && moving ? Math.abs(Math.sin(this.elapsed * (isRunning ? 13 : 9.5))) * 4.3 : 0;
    if (mounted) {
      const { dx: mountDx, dy: mountDy } = getMountedHorseAnchorOffset('nick', facing, moving, 'southern_road');
      sprite.setPosition(this.nickSprite.x + mountDx, this.nickSprite.y + mountDy - bob);
    }
    // Use full horse scale when mounted OR when parked out in the field so Barley matches the other mounts
    const fullScale = mounted || this.barleyParkedPos !== null;

    sprite.clearTint();
    if (facing === 'down') {
      sprite.setFlipX(false);
      if (mounted) {
        sprite.setDepth(this.nickSprite.y + 1);
        this.nickSprite.setDepth(this.nickSprite.y - 1);
      } else {
        sprite.setDepth(sprite.y);
      }
      const targetAnim = isRunning ? 'barley-riding-run-front' : 'barley-riding-walk-front';
      if (moving && this.anims.exists(targetAnim)) {
        sprite.setScale(fullScale ? (isRunning ? 0.322 : 0.32) : isRunning ? 0.288 : 0.286);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_front') sprite.setTexture('barley_riding_front');
        sprite.setScale(fullScale ? 0.324 : 0.29);
      }
    } else if (facing === 'up') {
      sprite.setFlipX(false);
      if (mounted) {
        sprite.setDepth(this.nickSprite.y - 1);
        this.nickSprite.setDepth(this.nickSprite.y + 1);
      } else {
        sprite.setDepth(sprite.y);
      }
      const targetAnim = isRunning ? 'barley-riding-run-back' : 'barley-riding-walk-back';
      if (moving && this.anims.exists(targetAnim)) {
        sprite.setScale(fullScale ? (isRunning ? 0.31 : 0.305) : isRunning ? 0.276 : 0.272);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_back') sprite.setTexture('barley_riding_back');
        sprite.setScale(fullScale ? 0.196 : 0.175);
      }
    } else {
      sprite.setFlipX(facing === 'left');
      if (mounted) {
        sprite.setDepth(this.nickSprite.y - 1);
        this.nickSprite.setDepth(this.nickSprite.y + 1);
      } else {
        sprite.setDepth(sprite.y);
      }
      // Always use Barley's alert standing/walking/running animations on the South Road (never grazing pose!)
      const targetAnim = isRunning ? 'barley-riding-run-side' : 'barley-riding-walk-side';
      if (moving && this.anims.exists(targetAnim)) {
        sprite.setScale(
          fullScale
            ? isRunning
              ? 0.654
              : 0.425
            : isRunning
              ? 0.58
              : 0.378
        );
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_side') sprite.setTexture('barley_riding_side');
        sprite.setScale(fullScale ? 0.354 : 0.315);
      }
    }
    this.barleyShadow
      .setPosition(sprite.x, sprite.y - 2)
      .setScale(fullScale ? 1.65 : 1.32, fullScale ? 0.84 : 0.68)
      .setDepth(sprite.y - 2);
  }

  private applyNickFacing(dir: FacingDirection, moving: boolean, running: boolean, mounted: boolean): void {
    const sprite = this.nickSprite;
    if (!sprite || !sprite.active) return;
    const isSprinting = moving && running;
    sprite.clearTint();
    if (sprite.anims) sprite.anims.timeScale = 1.0;

    if (gameStore.isLlewPartyActive()) {
      if (mounted) {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const strideFreq = isSprinting ? 13 : 9.5;
        const stridePhase = this.elapsed * strideFreq;
        const bobOriginDelta = moving
          ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.022 : 0.016)
          : Math.sin(this.elapsed * 2.4) * 0.007;
        const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
        const texKey =
          dir === 'left' || dir === 'right'
            ? hawkeTravel ? 'hawke_travel_mounted_side' : 'hawke_mounted_side'
            : dir === 'up'
              ? hawkeTravel ? 'hawke_travel_mounted_back' : 'hawke_mounted_back'
              : hawkeTravel ? 'hawke_travel_mounted_front' : 'hawke_mounted_front';
        sprite.setFlipX(dir === 'left');
        if (this.textures.exists(texKey) && sprite.texture.key !== texKey) sprite.setTexture(texKey);
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 256;
        const targetH = (dir === 'left' || dir === 'right' ? 116 : dir === 'up' ? 118 : 120) * LLEW_MOUNTED_SCALE_MULT;
        const baseS = targetH / Math.max(1, fh);
        const seatOriginY = getMountedRiderSeatOriginY('hawke', dir, moving, isSprinting, 'southern_road');
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(baseS, baseS * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(
          dir === 'left' || dir === 'right'
            ? (moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 3.5 : 1.8) : 0) +
                (moving ? Math.sin(stridePhase) * (isSprinting ? 1.8 : 1.2) : Math.sin(this.elapsed * 2.4) * 0.6)
            : moving
              ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.2 : 1.4)
              : Math.sin(this.elapsed * 2.2) * 0.6
        );
        return;
      }
      const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
      sprite.setOrigin(0.5, 1);
      sprite.setAngle(0);
      const targetH = 104;
      const applyHawkeScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setScale(getLlewScaleForHeight(key, targetH, fh));
      };
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const animKey = hawkeTravel
          ? isSprinting
            ? 'hawke-travel-run'
            : 'hawke-travel-walk'
          : isSprinting
            ? 'hawke-run'
            : 'hawke-walk';
        if (moving && this.anims.exists(animKey)) {
          if (sprite.anims) sprite.anims.timeScale = 1.0;
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyHawkeScale(animKey);
          return;
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleSide = hawkeTravel ? 'hawke_travel' : 'hawke';
        if (this.textures.exists(idleSide) && sprite.texture.key !== idleSide) sprite.setTexture(idleSide);
        sprite.setFlipX(dir === 'right');
        applyHawkeScale(idleSide);
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = isSprinting ? 'run' : 'walk';
        const animKey = hawkeTravel
          ? dir === 'up'
            ? `hawke-travel-${verb}-up`
            : `hawke-travel-${verb}-down`
          : dir === 'up'
            ? `hawke-${verb}-up`
            : `hawke-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (sprite.anims) sprite.anims.timeScale = 1.0;
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyHawkeScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up'
        ? hawkeTravel ? 'hawke_travel_back' : 'hawke_back'
        : hawkeTravel ? 'hawke_travel_front' : 'hawke_front';
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyHawkeScale(idleKey);
      return;
    }

    if (mounted) {
      const strideFreq = isSprinting ? 13 : 9.5;
      const stridePhase = this.elapsed * strideFreq;
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.022 : 0.016)
        : Math.sin(this.elapsed * 2.4) * 0.007;
      const seatOriginY = getMountedRiderSeatOriginY('nick', dir, moving, isSprinting, 'southern_road');

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        if (moving && this.anims.exists('nick-mounted-ride-side')) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== 'nick-mounted-ride-side') {
            sprite.play('nick-mounted-ride-side');
          }
          sprite.anims.timeScale = isSprinting ? 1.28 : 1.0;
          sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
          sprite.setScale(0.217);
        } else {
          if (sprite.anims.isPlaying) sprite.anims.stop();
          const texKey = this.textures.exists('nick_mounted_side') ? 'nick_mounted_side' : 'nick_side';
          if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
          sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
          sprite.setScale(0.206);
        }
        sprite.setAngle(
          (moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 3.5 : 1.8) : 0) +
            (moving ? Math.sin(stridePhase) * (isSprinting ? 1.8 : 1.2) : Math.sin(this.elapsed * 2.4) * 0.6)
        );
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        sprite.setFlipX(false);
        const texKey =
          dir === 'up'
            ? this.textures.exists('nick_mounted_back')
              ? 'nick_mounted_back'
              : 'nick_back'
            : this.textures.exists('nick_mounted_front')
              ? 'nick_mounted_front'
              : 'npc_nick_revealed';
        if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
        const seatedScale = dir === 'up' ? 0.202 : 0.191;
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(seatedScale, seatedScale * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(moving ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.2 : 1.4) : Math.sin(this.elapsed * 2.2) * 0.6);
      }
      return;
    }

    const nickTargetHeight = 111;
    sprite.setOrigin(0.5, 1);
    sprite.setAngle(0);
    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      if (moving) {
        const animKey = isSprinting ? 'nick-run-side' : 'nick-walk-side';
        sprite.setScale(getNickScaleForHeight(animKey, nickTargetHeight));
        if (this.anims.exists(animKey) && (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey)) {
          sprite.play(animKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey = this.textures.exists('nick_side') ? 'nick_side' : 'npc_nick_revealed';
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        sprite.setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
      }
      return;
    }

    sprite.setFlipX(false);
    if (moving) {
      const animKey =
        dir === 'up' ? (isSprinting ? 'nick-run-back' : 'nick-walk-back') : isSprinting ? 'nick-run-front' : 'nick-walk-front';
      sprite.setScale(getNickScaleForHeight(animKey, nickTargetHeight));
      if (this.anims.exists(animKey) && (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey)) {
        sprite.play(animKey);
      }
    } else {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up' && this.textures.exists('nick_back') ? 'nick_back' : 'npc_nick_revealed';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      sprite.setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
    }
  }

  private applyHeroFacing(
    sprite: Phaser.GameObjects.Sprite,
    who: 'brent' | 'path',
    dir: FacingDirection,
    moving: boolean,
    running: boolean,
    mounted = false
  ): void {
    const isBrent = who === 'brent';
    const isSprinting = moving && running;

    if (gameStore.isLlewPartyActive()) {
      const bro = gameStore.isPembertonAbsent() ? (isBrent ? 'orion' : 'hawke') : isBrent ? 'pemberton' : 'orion';
      const hawkeTravel = bro === 'hawke' && gameStore.isHawkeTravelOutfitActive();
      if (mounted) {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const strideFreq = isSprinting ? 13 : 9.5;
        const stridePhase = this.elapsed * strideFreq;
        const bobOriginDelta = moving
          ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.024 : 0.018)
          : Math.sin(this.elapsed * 2.4) * 0.008;
        const mountPrefix = hawkeTravel ? 'hawke_travel' : bro;
        const texKey =
          dir === 'left' || dir === 'right'
            ? `${mountPrefix}_mounted_side`
            : dir === 'up'
              ? `${mountPrefix}_mounted_back`
              : `${mountPrefix}_mounted_front`;
        sprite.setFlipX(dir === 'left');
        if (this.textures.exists(texKey) && sprite.texture.key !== texKey) sprite.setTexture(texKey);
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 256;
        const targetH =
          (bro === 'orion'
            ? dir === 'left' || dir === 'right'
              ? 138
              : dir === 'up'
                ? 132
                : 134
            : bro === 'hawke'
              ? dir === 'left' || dir === 'right'
                ? 116
                : dir === 'up'
                  ? 130
                  : 120
              : (dir === 'left' || dir === 'right'
                  ? 140
                  : dir === 'up'
                    ? 134
                    : 136) * 1.08) * LLEW_MOUNTED_SCALE_MULT;
        const baseS = targetH / Math.max(1, fh);
        const seatOriginY = getMountedRiderSeatOriginY(bro, dir, moving, isSprinting, 'southern_road');
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(baseS, baseS * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(
          dir === 'left' || dir === 'right'
            ? (moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 4.0 : 2.0) : 0) +
                (moving ? Math.sin(stridePhase) * (isSprinting ? 2.2 : 1.4) : Math.sin(this.elapsed * 2.4) * 0.65)
            : moving
              ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.6 : 1.7)
              : Math.sin(this.elapsed * 2.2) * 0.65
        );
        return;
      }
      sprite.setOrigin(0.5, 1);
      sprite.setAngle(0);
      const targetH = bro === 'orion' ? 132 : bro === 'hawke' ? 104 : 136;
      const animPrefix = hawkeTravel ? 'hawke-travel' : bro;
      const texPrefix = hawkeTravel ? 'hawke_travel' : bro;
      const applyBroScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setScale(getLlewScaleForHeight(key, targetH, fh));
      };
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const animKey = isSprinting ? `${animPrefix}-run` : `${animPrefix}-walk`;
        if (moving && this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale(animKey);
          return;
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleSide = this.textures.exists(texPrefix) ? texPrefix : bro;
        if (this.textures.exists(idleSide) && sprite.texture.key !== idleSide) sprite.setTexture(idleSide);
        sprite.setFlipX(dir === 'right');
        applyBroScale(idleSide);
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = isSprinting ? 'run' : 'walk';
        const animKey = dir === 'up' ? `${animPrefix}-${verb}-up` : `${animPrefix}-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up' ? `${texPrefix}_back` : `${texPrefix}_front`;
      const resolvedIdle = this.textures.exists(idleKey) ? idleKey : dir === 'up' ? `${bro}_back` : `${bro}_front`;
      if (this.textures.exists(resolvedIdle) && sprite.texture.key !== resolvedIdle) sprite.setTexture(resolvedIdle);
      applyBroScale(resolvedIdle);
      return;
    }
    if (mounted) {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const riderId: MountedRiderId = isBrent ? 'brent' : 'path';
      const strideFreq = isSprinting ? 13 : 9.5;
      const stridePhase = this.elapsed * strideFreq;
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.024 : 0.018)
        : Math.sin(this.elapsed * 2.4) * 0.008;
      const mStoryBrentLift = gameStore.isMergedStoryActive() && riderId === 'brent' ? 0.045 : 0;
      const seatOriginY = getMountedRiderSeatOriginY(riderId, dir, moving, isSprinting, 'southern_road') + mStoryBrentLift;

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const seatedKey = isBrent ? 'brent_mounted_side' : 'path_mounted_side';
        if (sprite.texture.key !== seatedKey) sprite.setTexture(seatedKey);
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        const sx = isBrent ? 0.378 : 0.34;
        const sy = isBrent ? 0.378 : 0.36;
        sprite.setScale(sx, sy * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(
          (moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 4.0 : 2.0) : 0) +
            (moving ? Math.sin(stridePhase) * (isSprinting ? 2.2 : 1.4) : Math.sin(this.elapsed * 2.4) * 0.65)
        );
      } else {
        sprite.setFlipX(false);
        const seatedKey = isBrent
          ? dir === 'up'
            ? 'brent_mounted_back'
            : 'brent_mounted_front'
          : dir === 'up'
            ? 'path_mounted_back'
            : 'path_mounted_front';
        if (sprite.texture.key !== seatedKey) sprite.setTexture(seatedKey);
        const seatedScaleY = isBrent ? (dir === 'up' ? 0.292 : 0.41) : dir === 'up' ? 0.32 : 0.37;
        const seatedScaleX = isBrent ? (dir === 'up' ? 0.292 : 0.373) : dir === 'up' ? 0.3 : 0.345;
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(seatedScaleX, seatedScaleY * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(moving ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.6 : 1.7) : Math.sin(this.elapsed * 2.2) * 0.65);
      }
      return;
    }

    sprite.setAngle(0);
    const baseScaleY = isBrent ? 0.39 : 0.38;
    const applyCompScale = (key: string) => {
      const sy = baseScaleY * getPartyAnimScaleComp(key);
      const sx = who === 'path' ? sy * 0.86 : sy;
      sprite.setOrigin(0.5, 1).setScale(sx, sy);
    };

    if (isBrent) {
      sprite.setFlipX(false);
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(dir, moving, running, feathered);
      if (moving && this.anims.exists(poseKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== poseKey) sprite.play(poseKey);
        applyCompScale(poseKey);
        return;
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = moving ? resolveBrentPoseKey(dir, false, false, feathered) : poseKey;
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyCompScale(idleKey);
      return;
    }

    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      if (moving) {
        const animKey = running ? 'path-run' : 'path-walk';
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyCompScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = 'path_dunning';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyCompScale(idleKey);
      return;
    }

    sprite.setFlipX(false);
    if (moving) {
      const animKey =
        dir === 'up'
          ? running
            ? 'path-run-up'
            : 'path-walk-up'
          : running
            ? 'path-run-down'
            : 'path-walk-down';
      if (this.anims.exists(animKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
        applyCompScale(animKey);
        return;
      }
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const idleKey = dir === 'up' ? 'path_back' : 'path_front';
    if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    applyCompScale(idleKey);
  }

  private updateLayout(): void {
    const vw = this.scale.width || 1280;
    const vh = this.scale.height || 720;
    const cx = Math.round(vw * 0.5);
    this.titleBg?.setPosition(cx, 34);
    this.titleText?.setPosition(cx, 24);
    this.subtitleText?.setPosition(cx, 46);
    this.promptBanner?.setPosition(cx, 84);
    this.weatherTintRect?.setPosition(vw * 0.5, vh * 0.5).setSize(vw * 2.5, vh * 2.5);
    this.crimsonOverlayRect?.setPosition(vw * 0.5, vh * 0.5).setSize(vw * 2.5, vh * 2.5);
    this.crimsonGlowOverlay?.setPosition(vw * 0.5, vh * 0.5).setSize(vw * 2.5, vh * 2.5);
  }

  private returnToOriginalOverworld(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    gameStore.seenStoryBeats.add('southern_road_unlocked');
    void gameStore.saveNow();
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const returnPos = { x: SOUTH_COBBLE_GATE_X, y: 6040 };
      gameStore.playerPos = { ...returnPos };
      this.scene.start('OverworldScene', {
        restoredLocation: {
          x: returnPos.x,
          y: returnPos.y,
          facing: 'up',
        },
        encounterCooldown: 2.0,
      });
    });
  }

  private enterHomesteadYard(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('BranwenHomeScene', {
        roomId: 'exterior_grounds',
        spawnPos: { x: 245, y: 690 },
        facing: 'right',
      });
    });
  }

  private enterEstateGrounds(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('LlewMansionScene', {
        roomId: 'estate_grounds',
        spawnPos: { x: 435, y: 625 },
        facing: 'up',
      });
    });
  }

  private buildFinchFieldTestAnomaly(): void {
    const ax = SOUTHERN_ROAD_QUEST_COORDS.finchAnomaly.x;
    const ay = SOUTHERN_ROAD_QUEST_COORDS.finchAnomaly.y;
    const active =
      gameStore.seenStoryBeats.has('sr_finch_field_test_started') &&
      !gameStore.seenStoryBeats.has('sr_finch_field_test_done');

    const outer = this.add
      .ellipse(ax, ay, 165, 112, 0x7c3298, 0.22)
      .setStrokeStyle(3.5, 0xd88cff, 0.82)
      .setDepth(ay - 12)
      .setVisible(active);
    const core = this.add
      .circle(ax, ay - 26, 44, 0xc84878, 0.36)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(ay + 2)
      .setVisible(active);
    const badge = this.createStoryQuestBadge(ax, ay - 110, "Finch's Field Test: Dusk-Touched Anomaly", ay + 24, active);

    this.tweens.add({
      targets: [outer, core],
      scale: { from: 0.92, to: 1.09 },
      alpha: { from: 0.24, to: 0.44 },
      duration: 1150,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.finchAnomalyVisuals = [outer, core, badge];

    const anomalyInter: RoadInteractive = {
      id: 'sr_finch_dusk_anomaly',
      x: ax,
      y: ay + 12,
      radius: 132,
      label: active
        ? "Test Finch's Clockwork Ward-Compass on Dusk-Touched Anomaly"
        : 'Inspect Cleared Anomaly Ground',
      onInteract: () => {
        if (!gameStore.seenStoryBeats.has('sr_finch_field_test_started')) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Strange Roadside Shimmer',
            portrait: 'brent',
            speakerTone: 'brent',
            body: 'A faint wisp of violet mist curls over the stones here, too weak to read without specialized tools.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }
        if (gameStore.seenStoryBeats.has('sr_finch_field_test_done')) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: "Finch's Field Test • Calibrated",
            portrait: 'brent',
            speakerTone: 'brent',
            body: 'The Dusk-touched anomaly has dispersed cleanly, and Finch\'s Clockwork Ward-Compass hums steadily in Brent\'s coat pocket—ready to pierce Gray\'s wards along the Southern Coastlands.',
            actions: [{ label: 'Head South to the Coast', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }

        audioManager.pushFinchTheme('dialogue');
        openWardCompassMiniGame({
          onCancel: () => {
            audioManager.popFinchTheme('dialogue');
          },
          onComplete: () => {
            if (!this.scene.isActive('SouthernRoadScene')) {
              audioManager.popFinchTheme('dialogue');
              return;
            }
            gameStore.seenStoryBeats.add('sr_finch_field_test_done');
            gameStore.stats.xp += 220;
            gameStore.stats.coin += 150;
            audioManager.playSfx('ward');
            this.cameras.main.flash(360, 175, 240, 255);
            this.cameras.main.shake(220, 0.004);

            for (const obj of this.finchAnomalyVisuals) {
              if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Arc).setVisible === 'function') {
                (obj as Phaser.GameObjects.Arc).setVisible(false);
              }
            }
            anomalyInter.label = 'Inspect Cleared Anomaly Ground';
            const southGate = this.interactives.find((i) => i.id === 'south_gate_enter_coast');
            if (southGate) southGate.label = 'Travel South to the Southern Coastlands';

            gameStore.emitHudUpdate();
            void gameStore.saveNow();

            gameEvents.emit('ui:show-dialogue', {
              speaker: "Finch's Field Test • Ward-Compass Calibrated!",
              portrait: 'nick',
              speakerTone: 'sullivan',
              body:
                'Brent raises Finch\'s brass Clockwork Ward-Compass toward the swirling Dusk-touched rift while Nick channels a steady amber spark through its tuning dial. Its twin needles lock onto the violet frequencies with a crisp metallic whirr—unraveling the anomaly in a burst of clear cyan-gold light!\n\n' +
                'Nick whistles appreciatively: "Your sister\'s got a gift, Cutlass. That little brass marvel just sliced right through a Memory-Woven veil—it\'ll be worth its weight in gold against whatever wards Gray raised along the coast!"\n\n' +
                'Brent tucks the calibrated compass into his coat: "The Southern Pass is open ahead—let\'s cross into the Southern Coastlands and find Sullivan and Lady Llew!"\n\n' +
                '✦ Quest Complete: Finch\'s Field Test!\n✦ Calibrated: Finch\'s Clockwork Ward-Compass\n✦ Rewards: +220 XP, +150 Coin • Southern Pass Unlocked!',
              actions: [
                {
                  label: 'Head South to the Southern Coastlands',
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
      },
    };
    this.finchAnomalyInteractive = anomalyInter;
    this.interactives.push(anomalyInter);
  }

  private triggerFinchCourierIntercept(): void {
    if (gameStore.seenStoryBeats.has('sr_finch_field_test_started') || this.dialogueOpen) return;
    gameStore.seenStoryBeats.add('sr_finch_field_test_started');

    for (const obj of this.finchAnomalyVisuals) {
      if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Arc).setVisible === 'function') {
        (obj as Phaser.GameObjects.Arc).setVisible(true);
      }
    }
    if (this.finchAnomalyInteractive) {
      this.finchAnomalyInteractive.label = "Test Finch's Clockwork Ward-Compass on Dusk-Touched Anomaly";
    }
    const southGate = this.interactives.find((i) => i.id === 'south_gate_enter_coast');
    if (southGate) southGate.label = "Southern Pass (Calibrate Finch's Ward-Compass First)";

    audioManager.playSfx('horse_nicker');
    gameStore.emitHudUpdate();
    void gameStore.saveNow();

    audioManager.pushFinchTheme('dialogue');
    gameEvents.emit('ui:show-dialogue', {
      speaker: "Branwen Estate Courier • Finch's Field Test",
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'Hoofbeats clatter up the cobblestone road as a breathless courier bearing the Branwen estate crest reins in beside the party, handing Brent a velvet-wrapped brass instrument and a hasty note in Finch\'s neat handwriting.\n\n' +
        '"Lady Finch made me promise not to stop till this was in your hands, Master Brent! Her note says it\'s a prototype Clockwork Ward-Compass tuned to pierce Memory-Woven illusions—but she insists you and Master Nick calibrate it against a Dusk-touched anomaly right here on the Southern Road before crossing the pass to the coast!"\n\n' +
        'Nick turns the gleaming brass dial in his palm with a grin: "Smart girl. Look south along the road—a Dusk-touched anomaly is flaring just north of the pass. Let\'s run Finch\'s field test first!"\n\n' +
        '✦ New Story Quest: Finch\'s Field Test — Calibrate Finch\'s Clockwork Ward-Compass at the Dusk-touched anomaly (marked on the World Map & golden compass)!',
      actions: [
        {
          label: 'Accept Finch\'s Clockwork Ward-Compass',
          primary: true,
          onClick: () => {
            audioManager.playSfx('ward');
            gameEvents.emit('ui:close-dialogue');
            gameStore.emitHudUpdate();
          },
        },
      ],
    } as DialoguePayload);
  }

  private enterSouthernCoast(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('SouthernCoastScene', {
        entry: 'north_gate',
        facing: 'down',
        encounterCooldown: 1.8,
      });
    });
  }

  private triggerSouthExitBlockedDialogue(): void {
    if (this.southBlockCooldown > 0 || this.dialogueOpen) return;
    this.southBlockCooldown = 2.4;
    audioManager.playSfx('click');
    const testingCompass =
      gameStore.seenStoryBeats.has('sr_finch_field_test_started') &&
      !gameStore.seenStoryBeats.has('sr_finch_field_test_done');
    gameEvents.emit('ui:show-dialogue', {
      speaker: testingCompass ? "Southern Pass • Finish Finch's Field Test" : 'Southern Pass • Turn Back North',
      portrait: 'duo',
      speakerTone: 'brent',
      body: testingCompass
        ? 'You pause at the Southern Pass overlooking the coastal cliffs.\n\n"Hold on—let\'s calibrate Finch\'s Clockwork Ward-Compass on the Dusk-touched anomaly just north of here before we head down to the coast!"'
        : 'You pause at the open southern break in the fence where the cobblestones wind away into distant coastal hills.\n\n"Hold on—we shouldn\'t head further south yet. What we\'re looking for lies to the north!"',
      actions: [
        {
          label: testingCompass ? 'Calibrate Ward-Compass First' : 'Head Back North',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private isBlocked(x: number, y: number): boolean {
    const b = getSouthernBoundsAtY(y);
    // East cobblestone branches pass cleanly through their broken eastern fence openings
    const inEastGate = Math.abs(y - EAST_BRANCH_Y) <= EAST_BRANCH_HALF_H - 18 && x >= b.maxX - 45;
    const inNorthEastEstateGate =
      Math.abs(y - NORTH_EAST_ESTATE_Y) <= NORTH_EAST_ESTATE_HALF_H - 18 && x >= b.maxX - 45;
    if (!inEastGate && !inNorthEastEstateGate && (x < b.minX + 42 || x > b.maxX - 42)) return true;

    // North gate opening
    if (y < NORTH_GATE_Y + 26 && Math.abs(x - NORTH_GATE_X) > NORTH_GATE_HALF_W - 14) return true;

    // South exit: unlocked once Finch's Field Test is complete (B Story) or Violet Barrier is shattered (L Story)!
    const southRoadX = this.getRoadCenterX(SOUTH_GATE_Y);
    if (y > SOUTH_GATE_Y - 22) {
      if (Math.abs(x - southRoadX) <= SOUTH_GATE_HALF_W) {
        const southPassOpen = gameStore.isLlewPartyActive()
          ? gameStore.seenStoryBeats.has('llew_story_barrier_shattered')
          : gameStore.seenStoryBeats.has('sr_finch_field_test_done');
        if (southPassOpen) {
          return false;
        }
        return true; // Handled in update()
      }
      return true;
    }

    // Wide river blocks walking except on flat log bridges
    if (this.isInRiver(x, y, 8)) return true;

    for (const bl of this.blockers) {
      if (Math.hypot(x - bl.x, y - bl.y) < bl.r) return true;
    }
    return false;
  }

  private triggerBeastBattle(beast: RoamingBeast): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('encounter');
    this.cameras.main.flash(220, 255, 240, 200);
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('BattleScene', {
        enemyKind: beast.kind,
        spawnId: beast.id,
        inDungeon: false,
        forcedEnemyLevel: beast.isDuskTransformed ? Math.min(20, beast.level + 1) : beast.level,
        returnSouthernRoad: {
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          facing: this.playerFacing,
        },
      });
    });
  }

  private updateRoamingBeasts(dt: number): void {
    if (this.encounterCooldown > 0) {
      this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    }

    for (const beast of this.roamingBeasts) {
      if (!beast.sprite.active) continue;
      const distToPlayer = Phaser.Math.Distance.Between(this.player.x, this.player.y, beast.sprite.x, beast.sprite.y);
      // Only simulate nearby beasts for smooth performance across the 32,000px map
      if (distToPlayer > 1400) continue;

      let vx = 0;
      let vy = 0;
      const playerSafeInCamp =
        this.isInHunterCamp(this.player.x, this.player.y, 120) ||
        Math.hypot(this.player.x - this.curioCartPos.x, this.player.y - this.curioCartPos.y) < 520;
      if (!playerSafeInCamp && this.encounterCooldown <= 0 && distToPlayer < 320 && !this.dialogueOpen && !this.transitioning) {
        const ang = Math.atan2(this.player.y - beast.sprite.y, this.player.x - beast.sprite.x);
        vx = Math.cos(ang) * beast.patrolSpeed * 1.42;
        vy = Math.sin(ang) * beast.patrolSpeed * 1.42;
      } else {
        beast.angle += dt * 0.55;
        const tx = beast.homeX + Math.cos(beast.angle) * beast.patrolRadius;
        const ty = beast.homeY + Math.sin(beast.angle * 0.8) * beast.patrolRadius * 0.65;
        const dx = tx - beast.sprite.x;
        const dy = ty - beast.sprite.y;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          vx = (dx / d) * beast.patrolSpeed;
          vy = (dy / d) * beast.patrolSpeed;
        }
      }

      const nx = beast.sprite.x + vx * dt;
      const ny = beast.sprite.y + vy * dt;
      if (
        !this.isInRiver(nx, ny, 24) &&
        !this.isInHunterCamp(nx, ny, 140) &&
        Math.hypot(nx - this.curioCartPos.x, ny - this.curioCartPos.y) >= 680
      ) {
        beast.sprite.x = nx;
        beast.sprite.y = ny;
      }

      if (Math.abs(vx) > 4) {
        beast.sprite.setFlipX(vx < 0);
      }
      beast.sprite.setDepth(beast.sprite.y);
      beast.shadow.setPosition(beast.sprite.x, beast.sprite.y - 2).setDepth(beast.sprite.y - 2);
      beast.badge.setPosition(beast.sprite.x, beast.sprite.y - 118).setDepth(beast.sprite.y + 12);

      if (
        !this.dialogueOpen &&
        !this.transitioning &&
        this.encounterCooldown <= 0 &&
        !playerSafeInCamp &&
        beast.sprite.visible &&
        beast.sprite.alpha > 0.05 &&
        this.cameras.main.worldView.contains(beast.sprite.x, beast.sprite.y) &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, beast.sprite.x, beast.sprite.y) < 58
      ) {
        this.triggerBeastBattle(beast);
        return;
      }
    }
  }

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    this.updateStaticWorldCulling();

    if (this.southBlockCooldown > 0) {
      this.southBlockCooldown = Math.max(0, this.southBlockCooldown - dt);
    }

    const camWv = this.cameras.main.worldView;
    const cullLeft = (camWv.width > 0 ? camWv.x : this.cameras.main.scrollX) - 360;
    const cullRight = (camWv.width > 0 ? camWv.right : this.cameras.main.scrollX + (this.scale.width || 1280)) + 360;
    const cullTop = (camWv.height > 0 ? camWv.y : this.cameras.main.scrollY) - 360;
    const cullBottom = (camWv.height > 0 ? camWv.bottom : this.cameras.main.scrollY + (this.scale.height || 720)) + 360;

    for (const g of this.glows) {
      const sp = g.sprite;
      if (!sp.active || !sp.visible) continue;
      if (sp.x < cullLeft || sp.x > cullRight || sp.y < cullTop || sp.y > cullBottom) continue;
      sp.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 2.8 + g.phase) * 0.05);
    }

    this.updateWeatherAndBirds(dt);
    this.updateQuestCompass(dt);

    // Finch's Field Test: Branwen estate courier intercepts after ~25s anywhere on Southern Road or near the Southern Pass (B Story only)
    if (
      !gameStore.isLlewPartyActive() &&
      !this.dialogueOpen &&
      !this.transitioning &&
      gameStore.seenStoryBeats.has('sr_vigil_haunt_visited') &&
      !gameStore.seenStoryBeats.has('sr_finch_field_test_started')
    ) {
      this.finchCourierTimer += dt;
      if (this.finchCourierTimer >= 25 || this.player.y >= SOUTH_GATE_Y - 700) {
        this.triggerFinchCourierIntercept();
        return;
      }
    }

    // Dynamically adjust woodland canopy ambience (wind & birdsong) based on nearby tree clusters
    this.forestAudioAccum += dt;
    if (this.forestAudioAccum >= 0.6) {
      this.forestAudioAccum = 0;
      let nearbyTrees = 0;
      for (const tp of this.treePositions) {
        if (Math.abs(tp.y - this.player.y) < 520 && Math.abs(tp.x - this.player.x) < 520) {
          nearbyTrees += 1;
        }
      }
      audioManager.setForestDensity(Phaser.Math.Clamp(0.18 + nearbyTrees * 0.08, 0.18, 0.85), gameStore.crimsonDuskActive);
    }

    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
    const horsesWhistled = gameStore.seenStoryBeats.has('southern_road_horses_whistled');
    const pemAbsentNow = gameStore.isPembertonAbsent();
    const leadSlotNow: 'brent' | 'path' = pemAbsentNow ? 'path' : 'brent';
    const compSlotNow: 'path' | 'sullivan' = pemAbsentNow ? 'sullivan' : 'path';
    if (isMounted && ((!this.brentMountSprite && gameStore.getMount(leadSlotNow)) || this.brentMountShadow)) {
      this.barleyParkedPos = null;
      this.syncMountedSprites();
    } else if (
      !isMounted &&
      horsesWhistled &&
      !this.whistleSequenceActive &&
      !this.brentMountShadow &&
      gameStore.getMount(leadSlotNow)
    ) {
      this.syncMountedSprites();
    } else if (!isMounted && !horsesWhistled && (this.brentMountSprite || this.pathMountSprite)) {
      this.syncMountedSprites();
    }

    if (this.dialogueOpen || this.transitioning) {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false, isMounted && Boolean(this.brentMountSprite));
      this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false, isMounted && Boolean(this.pathMountSprite));
      this.applyNickFacing(this.nickFacing, false, false, isMounted);
      this.updateBarleyVisual(this.barleyFacing, false, false, isMounted);
      if (isMounted) {
        this.updateHorseMountVisual(this.brentMountSprite, this.player, gameStore.getMount(leadSlotNow), this.playerFacing, false, false);
        this.updateHorseMountVisual(this.pathMountSprite, this.companion, gameStore.getMount(compSlotNow), this.companionFacing, false, false);
      }
      this.interactHighlightRing.setVisible(false);
      this.promptBanner.setVisible(false);
      return;
    }

    let vx = 0;
    let vy = 0;
    let gpSprint = false;
    let gpInteractPressed = false;

    if (this.cursors?.left.isDown || this.keys?.A.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.keys?.D.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.keys?.W.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.keys?.S.isDown) vy += 1;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      if (Math.abs(ax) > 0.22) vx += ax;
      if (Math.abs(ay) > 0.22) vy += ay;
      if (pad.buttons[14]?.pressed) vx -= 1;
      if (pad.buttons[15]?.pressed) vx += 1;
      if (pad.buttons[12]?.pressed) vy -= 1;
      if (pad.buttons[13]?.pressed) vy += 1;
      gpSprint = Boolean(pad.buttons[1]?.pressed || pad.buttons[5]?.pressed);
      const aDown = Boolean(pad.buttons[0]?.pressed);
      gpInteractPressed = aDown && !this.gpInteractWasDown;
      this.gpInteractWasDown = aDown;
    } else {
      this.gpInteractWasDown = false;
    }

    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld()) || gpSprint;
    const leadMountMember = isMounted ? (gameStore.getMountedMembers()[0] ?? null) : null;
    const leadBondSpeedMult = leadMountMember ? gameStore.getMountSpeedMultiplier(leadMountMember) : 1;
    const speed = isMounted ? (isRunning ? 540 : 410) * leadBondSpeedMult : isRunning ? 340 : 230;
    const moving = Math.abs(vx) > 0.05 || Math.abs(vy) > 0.05;
    let movedThisFrame = false;

    if (moving) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
      const nextX = this.player.x + vx * dt;
      const nextY = this.player.y + vy * dt;

      // 1. North Gate -> automatically transition back to the Northern Moorlands when walking across the zone line
      if (vy < 0 && nextY <= NORTH_GATE_Y + 45 && Math.abs(this.player.x - NORTH_GATE_X) <= NORTH_GATE_HALF_W + 48) {
        this.returnToOriginalOverworld();
        return;
      }

      // 2. East Cobblestone Branches -> enter Homestead Yard or Grand Estate Grounds
      if (nextX >= this.eastBranchEndX + 18 && Math.abs(this.player.y - EAST_BRANCH_Y) <= EAST_BRANCH_HALF_H) {
        this.enterHomesteadYard();
        return;
      }
      if (
        nextX >= this.northEastEstateEndX + 18 &&
        Math.abs(this.player.y - NORTH_EAST_ESTATE_Y) <= NORTH_EAST_ESTATE_HALF_H
      ) {
        this.enterEstateGrounds();
        return;
      }

      // 3. South Exit -> once Finch's Field Test is complete (B Story) or Violet Barrier is shattered (L Story), transition to SouthernCoastScene
      const southRoadX = this.getRoadCenterX(SOUTH_GATE_Y);
      if (vy > 0 && nextY >= SOUTH_GATE_Y - 26 && Math.abs(this.player.x - southRoadX) <= SOUTH_GATE_HALF_W + 24) {
        if (gameStore.isLlewPartyActive()) {
          if (gameStore.seenStoryBeats.has('llew_story_barrier_shattered')) {
            this.enterSouthernCoast();
          } else {
            this.openLlewSouthPassBarrierDialogue();
          }
          return;
        }
        if (gameStore.seenStoryBeats.has('sr_finch_field_test_done')) {
          this.enterSouthernCoast();
        } else if (
          gameStore.seenStoryBeats.has('sr_vigil_haunt_visited') &&
          !gameStore.seenStoryBeats.has('sr_finch_field_test_started')
        ) {
          this.triggerFinchCourierIntercept();
        } else {
          this.triggerSouthExitBlockedDialogue();
        }
        return;
      }

      if (!this.isBlocked(nextX, nextY)) {
        this.player.x = nextX;
        this.player.y = nextY;
        movedThisFrame = true;
      } else {
        if (!this.isBlocked(nextX, this.player.y)) {
          this.player.x = nextX;
          movedThisFrame = true;
        }
        if (!this.isBlocked(this.player.x, nextY)) {
          this.player.y = nextY;
          movedThisFrame = true;
        }
      }

      if (Math.abs(vx) >= Math.abs(vy)) {
        this.playerFacing = vx < 0 ? 'left' : 'right';
        this.facingRight = vx >= 0;
      } else {
        this.playerFacing = vy < 0 ? 'up' : 'down';
      }

      const last = this.pathTrail[this.pathTrail.length - 1];
      if (!last || Math.hypot(this.player.x - last.x, this.player.y - last.y) > 10) {
        this.pathTrail.push({ x: this.player.x, y: this.player.y });
        if (this.pathTrail.length > 144) this.pathTrail.shift();
      }
    }

    if (movedThisFrame) {
      this.stepAudioTimer += dt;
      if (isMounted) {
        const bondRate = isRunning ? 0.35 : 0.24;
        for (const m of gameStore.getMountedMembers()) {
          gameStore.addMountBond(m, bondRate * dt);
        }
        if (this.stepAudioTimer >= (isRunning ? 0.24 : 0.36)) {
          this.stepAudioTimer = 0;
          audioManager.playHorseHoofbeat(0, isRunning ? 0.55 : 0.38, isRunning ? 1.15 : 0.95);
        }
      } else if (this.stepAudioTimer >= (isRunning ? 0.28 : 0.42)) {
        this.stepAudioTimer = 0;
        const onCobble = this.isOnMainRoadOrEastBranch(this.player.x, this.player.y, 102);
        audioManager.playFootstep(onCobble ? 'cobble' : 'grass');
      }
    } else {
      this.stepAudioTimer = Math.min(this.stepAudioTimer, 0.26);
    }

    this.applyHeroFacing(this.player, 'brent', this.playerFacing, moving, isRunning, isMounted && Boolean(this.brentMountSprite));
    this.player.setDepth(this.player.y);
    this.playerShadow
      .setPosition(this.player.x, this.player.y + (isMounted ? 26 : -2))
      .setScale(isMounted ? 1.48 : 0.84, isMounted ? 0.76 : 0.66)
      .setDepth(this.player.y - 2);
    const pemAbsentMount = gameStore.isPembertonAbsent();
    const leadMountSlot: 'brent' | 'path' = pemAbsentMount ? 'path' : 'brent';
    const compMountSlot: 'path' | 'sullivan' = pemAbsentMount ? 'sullivan' : 'path';
    if (isMounted) {
      this.updateHorseMountVisual(this.brentMountSprite, this.player, gameStore.getMount(leadMountSlot), this.playerFacing, moving, isRunning);
    }

    const sampleTrailAtDist = (distPx: number, fallback: { x: number; y: number }): { x: number; y: number } => {
      let accum = 0;
      for (let i = this.pathTrail.length - 1; i > 0; i--) {
        const a = this.pathTrail[i];
        const b = this.pathTrail[i - 1];
        accum += Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (accum >= distPx) return b;
      }
      return fallback;
    };

    const fwdX = this.playerFacing === 'right' ? 1 : this.playerFacing === 'left' ? -1 : 0;
    const fwdY = this.playerFacing === 'down' ? 1 : this.playerFacing === 'up' ? -1 : 0;

    // Companion follows Brent
    const pathFollowDist = isMounted ? 196 : isRunning ? 96 : 82;
    const compTarget = sampleTrailAtDist(pathFollowDist, {
      x: this.player.x - fwdX * pathFollowDist + (fwdY !== 0 ? 22 : 0),
      y: this.player.y - fwdY * pathFollowDist + (fwdX !== 0 ? 14 : 0),
    });
    const cdx = compTarget.x - this.companion.x;
    const cdy = compTarget.y - this.companion.y;
    const cdist = Math.hypot(cdx, cdy);
    const resolveSmoothFacing = (dx: number, dy: number, current: FacingDirection): FacingDirection => {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax < 0.4 && ay < 0.4) return current;
      // On diagonal mounted movement, align axis with the lead rider's facing so follower mounts (e.g. Cinder) turn cleanly
      if (isMounted && ax > 0.35 && ay > 0.35 && ax >= ay * 0.72 && ay >= ax * 0.72) {
        if (this.playerFacing === 'left' || this.playerFacing === 'right') {
          return dx < 0 ? 'left' : 'right';
        }
        return dy < 0 ? 'up' : 'down';
      }
      const isVert = current === 'up' || current === 'down';
      if (isVert) {
        if (ax >= ay * 1.15) return dx < 0 ? 'left' : 'right';
        return dy < 0 ? 'up' : 'down';
      }
      if (ay >= ax * 1.15) return dy < 0 ? 'up' : 'down';
      return dx < 0 ? 'left' : 'right';
    };

    const compHasDist = this.compWasMoving ? cdist > 5 : cdist > 16;
    const compMoving = compHasDist || (moving && cdist > 4);
    this.compWasMoving = compMoving;
    if (cdist > 4 && compMoving) {
      const step = Math.min(cdist, (speed * 0.98 + cdist * 1.35) * dt);
      this.companion.x += (cdx / cdist) * step;
      this.companion.y += (cdy / cdist) * step;
      this.companionFacing = resolveSmoothFacing(cdx, cdy, this.companionFacing);
    } else if (isMounted && !moving) {
      this.companionFacing = this.playerFacing;
    }
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, compMoving, isRunning, isMounted && Boolean(this.pathMountSprite));
    this.companion.setDepth(this.companion.y);
    this.companionShadow
      .setPosition(this.companion.x, this.companion.y + (isMounted ? 26 : -2))
      .setScale(isMounted ? 1.46 : 0.86, isMounted ? 0.76 : 0.66)
      .setDepth(this.companion.y - 2);
    if (isMounted) {
      this.updateHorseMountVisual(this.pathMountSprite, this.companion, gameStore.getMount(compMountSlot), this.companionFacing, compMoving, isRunning);
    }

    const hideNickAndBarleyUpdate = pemAbsentMount || gameStore.isMergedStoryActive();
    if (hideNickAndBarleyUpdate) {
      this.nickSprite.setVisible(false);
      this.nickShadow.setVisible(false);
      this.nickAura.setVisible(false).setAlpha(0);
      this.barleySprite.setVisible(false);
      this.barleyShadow.setVisible(false);
      this.mStoryFollowers?.update(
        dt,
        this.pathTrail,
        { x: this.companion.x, y: this.companion.y },
        this.playerFacing,
        isRunning,
        isMounted
      );
    } else {
      // Veteran ally / Hawke follows cleanly behind companion along the party trail (never pushed backwards!)
      const prevNickX = this.nickSprite.x;
      const prevNickY = this.nickSprite.y;
      const nickFollowDist = isMounted ? 392 : isRunning ? 196 : 164;
      const nickTarget = sampleTrailAtDist(nickFollowDist, {
        x: this.companion.x - fwdX * (isMounted ? 196 : 88),
        y: this.companion.y - fwdY * (isMounted ? 196 : 88),
      });
      const ndx = nickTarget.x - this.nickSprite.x;
      const ndy = nickTarget.y - this.nickSprite.y;
      const ndist = Math.hypot(ndx, ndy);
      const minNickPathGap = isMounted ? 176 : isRunning ? 84 : 72;
      const distToPath = Math.hypot(this.nickSprite.x - this.companion.x, this.nickSprite.y - this.companion.y);
      const movingTowardPath =
        (ndx * (this.companion.x - this.nickSprite.x) + ndy * (this.companion.y - this.nickSprite.y)) > 0;
      const effectiveMinGap = this.nickWasMoving ? minNickPathGap - 8 : minNickPathGap + 6;
      const nickCanAdvance = !(distToPath < effectiveMinGap && movingTowardPath);
      const nickWantsMove = nickCanAdvance && (this.nickWasMoving ? ndist > 8 : ndist > 18);
      if (nickWantsMove) {
        const step = Math.min(ndist, (speed * 0.96 + ndist * 1.35) * dt);
        this.nickSprite.x += (ndx / ndist) * step;
        this.nickSprite.y += (ndy / ndist) * step;
      }

      const actualDx = this.nickSprite.x - prevNickX;
      const actualDy = this.nickSprite.y - prevNickY;
      const actualNickStep = Math.hypot(actualDx, actualDy);
      const nickMoving = nickWantsMove && actualNickStep > 0.35;
      if (nickMoving) {
        // Always face the actual direction of travel so turning North<->South never makes a mount walk backwards
        this.nickFacing = resolveSmoothFacing(actualDx, actualDy, this.nickFacing);
      } else if (isMounted && !moving) {
        this.nickFacing = this.playerFacing;
      }
      this.nickWasMoving = nickMoving;

      this.applyNickFacing(this.nickFacing, nickMoving, isRunning, isMounted);
      this.nickSprite.setDepth(this.nickSprite.y);
      this.nickShadow
        .setPosition(this.nickSprite.x, this.nickSprite.y + (isMounted ? 26 : -2))
        .setScale(isMounted ? 1.48 : 0.84, isMounted ? 0.76 : 0.64)
        .setDepth(this.nickSprite.y - 2);
      if (gameStore.isLlewPartyActive()) {
        this.nickAura.setVisible(false).setAlpha(0);
      } else {
        this.nickAura
          .setVisible(true)
          .setPosition(this.nickSprite.x, this.nickSprite.y - (isMounted ? 96 : 82))
          .setAlpha(0.28 + Math.sin(this.elapsed * 2.5) * 0.06)
          .setDepth(this.nickSprite.y + 2);
      }
    }

    if (hideNickAndBarleyUpdate) {
      this.barleySprite.setVisible(false);
      this.barleyShadow.setVisible(false);
    } else if (isMounted) {
      this.barleyFacing = this.nickFacing;
      this.barleyWasMoving = this.nickWasMoving;
      this.updateBarleyVisual(this.barleyFacing, this.nickWasMoving, isRunning, true);
    } else if (horsesWhistled) {
      if (!this.barleyParkedPos) {
        this.barleyParkedPos = { x: Math.round(this.barleySprite.x), y: Math.round(this.barleySprite.y) };
      }
      this.barleySprite.setPosition(this.barleyParkedPos.x, this.barleyParkedPos.y);
      this.barleyWasMoving = false;
      this.updateBarleyVisual(this.barleyFacing, false, false, false);
      // Allow parked horses in the Southern Road to occasionally rear at consistent unmounted scale
      const rearSlots: Array<{ sp: Phaser.GameObjects.Sprite | null; member: 'brent' | 'path' | 'sullivan' }> = [
        { sp: this.brentMountSprite, member: leadMountSlot },
        { sp: this.pathMountSprite, member: compMountSlot },
        ...(gameStore.isLlewPartyActive() && !pemAbsentMount ? [{ sp: this.barleySprite, member: 'sullivan' as const }] : []),
      ];
      for (const slot of rearSlots) {
        const sp = slot.sp;
        const m = gameStore.getMount(slot.member);
        if (!sp || !sp.active || !m) continue;
        const vis = getHorseCoatVisuals(m.coat);
        if (!vis.rearAnim || !this.anims.exists(vis.rearAnim)) continue;
        const isRearing = sp.anims.isPlaying && sp.anims.currentAnim?.key === vis.rearAnim;
        if (isRearing) {
          if (vis.targetHeightSide) {
            const fh = sp.frame?.realHeight || sp.frame?.height || 512;
            const isLlewH = vis.coat === 'sovereign' || vis.coat === 'ironwood' || vis.coat === 'cinder';
            const s = getHorseScaleForHeight(sp.texture.key, vis.targetHeightSide * (isLlewH ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0), fh);
            sp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
          }
          continue;
        }
        const nextAt = (sp.getData('nextRearAt') as number | undefined) ?? this.elapsed + Phaser.Math.FloatBetween(5.5, 11.5);
        if (sp.getData('nextRearAt') === undefined) sp.setData('nextRearAt', nextAt);
        if (this.elapsed >= nextAt) {
          sp.setData('nextRearAt', this.elapsed + Phaser.Math.FloatBetween(8.5, 15.5));
          if (Math.random() < 0.35) {
            sp.play(vis.rearAnim);
            if (vis.targetHeightSide) {
              const fh = sp.frame?.realHeight || sp.frame?.height || 512;
              const isLlewH = vis.coat === 'sovereign' || vis.coat === 'ironwood' || vis.coat === 'cinder';
              const s = getHorseScaleForHeight(sp.texture.key, vis.targetHeightSide * (isLlewH ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0), fh);
              sp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
            }
            sp.once('animationcomplete', () => {
              if (!sp.active || gameStore.mounted) return;
              sp.setTexture(vis.textureKey);
              if (vis.targetHeightSide) {
                const fh = sp.frame?.realHeight || sp.frame?.height || 512;
                const isLlewH = vis.coat === 'sovereign' || vis.coat === 'ironwood' || vis.coat === 'cinder';
                const s = getHorseScaleForHeight(sp.texture.key, vis.targetHeightSide * (isLlewH ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0), fh);
                sp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
              }
            });
          }
        }
      }
    } else {
      const prevBarleyX = this.barleySprite.x;
      const prevBarleyY = this.barleySprite.y;
      const barleyFollowDist = isRunning ? 380 : 335;
      const barleyTarget = sampleTrailAtDist(barleyFollowDist, {
        x: this.nickSprite.x - fwdX * 165,
        y: this.nickSprite.y - fwdY * 165,
      });
      const bdx = barleyTarget.x - this.barleySprite.x;
      const bdy = barleyTarget.y - this.barleySprite.y;
      const bdist = Math.hypot(bdx, bdy);
      const barleyWantsMove = this.barleyWasMoving ? bdist > 12 : bdist > 26;
      if (barleyWantsMove) {
        const step = Math.min(bdist, (speed * 0.94 + bdist * 1.35) * dt);
        this.barleySprite.x += (bdx / bdist) * step;
        this.barleySprite.y += (bdy / bdist) * step;
        this.barleyFacing = Math.abs(bdx) >= Math.abs(bdy) ? (bdx < 0 ? 'left' : 'right') : bdy < 0 ? 'up' : 'down';
      }
      // Keep comfortable separation behind Nick so Barley never crowds or overlaps him when stepping outside
      const minBarleyNickGap = isRunning ? 152 : 136;
      const bnx = this.barleySprite.x - this.nickSprite.x;
      const bny = this.barleySprite.y - this.nickSprite.y;
      const bnDist = Math.hypot(bnx, bny);
      if (bnDist < minBarleyNickGap) {
        const ang = bnDist > 0.01 ? Math.atan2(bny, bnx) : Math.atan2(-fwdY || -0.2, -fwdX || -1);
        const bb = getSouthernBoundsAtY(this.nickSprite.y);
        this.barleySprite.x = Phaser.Math.Clamp(this.nickSprite.x + Math.cos(ang) * minBarleyNickGap, bb.minX + 60, bb.maxX - 60);
        this.barleySprite.y = Phaser.Math.Clamp(this.nickSprite.y + Math.sin(ang) * minBarleyNickGap, NORTH_GATE_Y + 28, SOUTH_GATE_Y - 30);
      }
      const actualBarleyStep = Math.hypot(this.barleySprite.x - prevBarleyX, this.barleySprite.y - prevBarleyY);
      const barleyMoving = barleyWantsMove && (moving || actualBarleyStep > 0.75);
      this.barleyWasMoving = barleyMoving;
      this.updateBarleyVisual(this.barleyFacing, barleyMoving, isRunning, false);
    }

    // Keep live Southern Road party coordinates synced for the World Map & fog of war
    gameStore.southRoadPos = { x: Math.round(this.player.x), y: Math.round(this.player.y) };

    // Update roaming wild beasts & check battle collisions
    this.updateRoamingBeasts(dt);

    // Update wandering Hunter patrols & South Road random roadside events
    this.updateHunterPatrols(dt);
    this.updateSouthRoadRandomEvents(dt);

    // Reveal Southern Road fog-of-war cells & mark landmarks discovered as the player explores
    gameStore.revealSouthRoadAround(this.player.x, this.player.y);
    for (const m of this.milemarkers) {
      if (!gameStore.visitedLocations.has(m.id) && Phaser.Math.Distance.Between(this.player.x, this.player.y, m.x, m.y) <= 580) {
        gameStore.visitedLocations.add(m.id);
        void gameStore.saveNow();
        gameEvents.emit('ui:show-toast', `✦ Landmark Discovered: ${m.label} (Fast-travel unlocked on World Map)`);
      }
    }

    // Nearest interactive proximity highlight ring & prompt banner
    let nearest: RoadInteractive | null = null;
    let bestD = Infinity;
    for (const pt of this.interactives) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y);
      if (d <= pt.radius && d < bestD) {
        bestD = d;
        nearest = pt;
      }
    }

    const eJustDown = Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.E));
    const spaceJustDown = Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.SPACE));

    if (nearest) {
      const pulse = 1 + 0.12 * Math.sin(this.elapsed * 5.2);
      this.interactHighlightRing.setPosition(nearest.x, nearest.y - 6).setScale(pulse, pulse * 0.56).setVisible(true);
      this.promptBanner.setText(`[E / Space] ${nearest.label}`).setVisible(true);
      if (gpInteractPressed || eJustDown || spaceJustDown) {
        nearest.onInteract();
      }
    } else {
      const isNearParkedHorse =
        !gameStore.mounted &&
        horsesWhistled &&
        [this.brentMountSprite, this.pathMountSprite, this.barleySprite].some(
          (h) =>
            h &&
            h.active &&
            h.visible &&
            Phaser.Math.Distance.Between(this.player.x, this.player.y, h.x, h.y) <= 135
        );
      if (isNearParkedHorse) {
        this.interactHighlightRing.setVisible(false);
        this.promptBanner.setText('[Space] Mount Horse').setVisible(true);
        if (spaceJustDown && this.elapsed > 0.45 && gameStore.hasAnyMount()) {
          this.toggleMounted();
        }
      } else {
        this.interactHighlightRing.setVisible(false);
        this.promptBanner.setVisible(false);
        if (spaceJustDown && this.elapsed > 0.45 && gameStore.mounted && gameStore.hasAnyMount()) {
          this.toggleMounted();
        }
      }
    }
  }

  private spawnHunterPatrols(): void {
    const patrolDefs: Array<{
      id: string;
      name: string;
      tex: string;
      portrait: DialoguePayload['portrait'];
      minY: number;
      maxY: number;
      startY: number;
      offsetX: number;
      speed: number;
      line: string;
      nickLine: string;
    }> = [
      {
        id: 'sr_patrol_north_1',
        name: 'Road Patrol Owen',
        tex: 'npc_hunter_rowan',
        portrait: 'south_scout',
        minY: 2600,
        maxY: 6200,
        startY: 4200,
        offsetX: -72,
        speed: 58,
        line: '"Quiet stretch north of the river today, though Crag Boars are rooting near the ditch. Keep your lantern trimmed!"',
        nickLine: '"Glad to see steady steel on the Southern Road—safe travels to you three!"',
      },
      {
        id: 'sr_patrol_midnorth_2',
        name: 'Road Patrol Tamsin',
        tex: 'npc_hunter_tamsin',
        portrait: 'hunter_tamsin',
        minY: 8800,
        maxY: 13200,
        startY: 10800,
        offsetX: 74,
        speed: 62,
        line: '"Storm Hawks have been circling south of the bridge. Watch the brush past the ridge!"',
        nickLine: '"No wonder the hawks are keeping their distance with you lot on the road!"',
      },
      {
        id: 'sr_patrol_midsouth_3',
        name: 'Road Patrol Bram',
        tex: 'npc_hunter_bram',
        portrait: 'south_scout',
        minY: 18400,
        maxY: 22600,
        startY: 20200,
        offsetX: -74,
        speed: 56,
        line: '"Just swept the cobbles south of Base Camp. Keep an eye out for Mossback Bears in the brush!"',
        nickLine: '"Keep your blades sharp—these southern hills have teeth!"',
      },
      {
        id: 'sr_patrol_south_4',
        name: 'Scout Corin • South Patrol',
        tex: 'npc_scout_corin',
        portrait: 'south_scout',
        minY: 24200,
        maxY: 28600,
        startY: 26600,
        offsetX: 70,
        speed: 64,
        line: '"Patrolling up from the homestead fork! Duck into a roadside campfire if Crimson Dusk rolls in."',
        nickLine: '"Safe miles to you, Brent, Path, and Nick!"',
      },
    ];

    for (let idx = 0; idx < patrolDefs.length; idx++) {
      const def = patrolDefs[idx];
      const isFemale = def.portrait === 'hunter_tamsin' || def.tex === 'npc_hunter_tamsin';
      const hasMaleWalkSheet = !isFemale && this.textures.exists('south_scout_walk_front');
      const hasFemaleWalkSheet = isFemale && this.textures.exists('female_scout_walk_front');
      const texKey = hasMaleWalkSheet
        ? 'south_scout_walk_front'
        : hasFemaleWalkSheet
          ? 'female_scout_walk_front'
          : this.textures.exists(def.tex)
            ? def.tex
            : isFemale && this.textures.exists('npc_hunter_tamsin')
              ? 'npc_hunter_tamsin'
              : 'npc_hunter_rowan';
      const x = this.getRoadCenterX(def.startY) + def.offsetX;
      const y = def.startY;
      const shadow = this.add.image(x, y - 2, 'ground_shadow').setScale(0.76, 0.56).setAlpha(0.55).setDepth(y - 1);
      // Alternate initial directions so camp and road scouts never walk in lockstep
      const initDir = (idx % 2 === 0 ? 1 : -1) as 1 | -1;
      const sprite = this.add
        .sprite(x, y, texKey)
        .setOrigin(0.5, 0.96)
        .setScale(hasMaleWalkSheet ? 0.22 : hasFemaleWalkSheet ? 0.205 : def.tex === 'npc_scout_corin' ? 0.45 : 0.205)
        .setDepth(y);
      if (hasMaleWalkSheet) {
        if (initDir < 0 && this.anims.exists('south-scout-walk-back')) {
          sprite.setScale(0.22).play('south-scout-walk-back');
        } else if (this.anims.exists('south-scout-walk-front')) {
          sprite.setScale(0.22).play('south-scout-walk-front');
        }
      } else if (hasFemaleWalkSheet) {
        if (initDir < 0 && this.anims.exists('female-scout-walk-back')) {
          sprite.setScale(0.205).play('female-scout-walk-back');
        } else if (this.anims.exists('female-scout-walk-front')) {
          sprite.setScale(0.205).play('female-scout-walk-front');
        }
      }

      const patrolRef = {
        id: def.id,
        name: def.name,
        portrait: def.portrait,
        sprite,
        shadow,
        minY: def.minY,
        maxY: def.maxY,
        dir: initDir,
        speed: def.speed,
        offsetX: def.offsetX,
        phase: Math.random() * Math.PI * 2,
        isFemale,
        gifted: false,
        line: def.line,
        nickLine: def.nickLine,
        interactive: null as unknown as RoadInteractive,
      };

      const interactive: RoadInteractive = {
        id: def.id,
        x,
        y,
        radius: 105,
        label: `Speak with ${def.name}`,
        onInteract: () => {
          audioManager.playSfx('click');
          audioManager.playSouthScoutWelcome(isFemale);
          const greeting = gameStore.isNickActiveInParty() ? patrolRef.nickLine : patrolRef.line;
          let bonusLine = '';
          if (!patrolRef.gifted) {
            patrolRef.gifted = true;
            gameStore.stats.potions += 1;
            gameStore.emitHudUpdate();
            bonusLine = '\n\n✦ Received +1 Traveler\'s Cordial for the road!';
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${patrolRef.name} • Southern Road Patrol`,
            portrait: patrolRef.portrait,
            speakerTone: 'brent',
            body: `${greeting}${bonusLine}`,
            actions: [
              {
                label: 'Safe Patrols!',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        },
      };
      patrolRef.interactive = interactive;
      this.interactives.push(interactive);
      this.hunterPatrols.push(patrolRef);
    }
  }

  private updateHunterPatrols(dt: number): void {
    const duskActive = gameStore.crimsonDuskActive;
    for (const p of this.hunterPatrols) {
      p.sprite.setVisible(!duskActive);
      p.shadow.setVisible(!duskActive);
      if (duskActive) continue;

      const distToPlayer = Math.abs(p.sprite.y - this.player.y);
      if (distToPlayer > 1800) continue;

      const prevX = p.interactive.x;
      const prevY = p.interactive.y;
      let nextY = p.sprite.y + p.dir * p.speed * dt;
      if (nextY <= p.minY) {
        p.dir = 1;
        nextY = p.minY;
      } else if (nextY >= p.maxY) {
        p.dir = -1;
        nextY = p.maxY;
      }
      let clampedY = Phaser.Math.Clamp(nextY, p.minY, p.maxY);
      const computePatrolX = (yPos: number): number => {
        let targetX = this.getRoadCenterX(yPos) + p.offsetX;
        // Smoothly funnel road patrols onto the center of any nearby river bridge so they cross on the planks
        for (const br of this.bridges) {
          const dy = Math.abs(yPos - br.cy);
          const approachSpan = br.halfW + 260;
          if (dy < approachSpan && Math.abs(targetX - br.cx) < 420) {
            const t = Phaser.Math.Clamp((dy - (br.halfW + 24)) / 236, 0, 1);
            const smooth = t * t * (3 - 2 * t);
            targetX = Phaser.Math.Linear(br.cx, targetX, smooth);
            break;
          }
        }
        return targetX;
      };
      let nextX = computePatrolX(clampedY);
      // Avoid walking into river water or through camp tents, well, crates, fire, or roadside props
      const hitsWater = this.isInRiver(nextX, clampedY, 8);
      if (hitsWater) {
        const roadCenterX = this.getRoadCenterX(clampedY);
        if (!this.isInRiver(roadCenterX, clampedY, 8)) {
          nextX = roadCenterX;
        }
      }
      const stillBlocked =
        this.isInRiver(nextX, clampedY, 8) ||
        this.blockers.some((b) => Math.hypot(nextX - b.x, clampedY - b.y) < b.r + 22);
      if (stillBlocked) {
        p.dir = (p.dir === 1 ? -1 : 1) as 1 | -1;
        clampedY = Phaser.Math.Clamp(p.sprite.y + p.dir * p.speed * dt, p.minY, p.maxY);
        nextX = computePatrolX(clampedY);
      }
      const dx = nextX - prevX;
      const dy = clampedY - prevY;
      p.phase += dt;

      if (p.isFemale) {
        if (p.dir < 0 && this.anims.exists('female-scout-walk-back')) {
          p.sprite.setFlipX(false);
          p.sprite.setRotation(0);
          p.sprite.setScale(0.205);
          if (!p.sprite.anims.isPlaying || p.sprite.anims.currentAnim?.key !== 'female-scout-walk-back') {
            p.sprite.play('female-scout-walk-back');
          }
          p.sprite.setPosition(nextX, clampedY).setDepth(clampedY);
        } else if (this.anims.exists('female-scout-walk-front')) {
          p.sprite.setFlipX(false);
          p.sprite.setRotation(0);
          p.sprite.setScale(0.205);
          if (!p.sprite.anims.isPlaying || p.sprite.anims.currentAnim?.key !== 'female-scout-walk-front') {
            p.sprite.play('female-scout-walk-front');
          }
          p.sprite.setPosition(nextX, clampedY).setDepth(clampedY);
        } else {
          if (Math.abs(dx) > 0.15) {
            p.sprite.setFlipX(dx < 0);
          }
          const strideBob = Math.abs(Math.sin(p.phase * 7.2)) * 5.5;
          p.sprite.setRotation(Math.sin(p.phase * 7.2) * 0.035);
          p.sprite.setPosition(nextX, clampedY - strideBob).setDepth(clampedY);
        }
      } else {
        // Patrols walk north/south along the Southern Road — always face back (up) when heading north and front (down) when heading south
        if (p.dir < 0 && this.anims.exists('south-scout-walk-back')) {
          p.sprite.setFlipX(false);
          p.sprite.setScale(0.22);
          if (!p.sprite.anims.isPlaying || p.sprite.anims.currentAnim?.key !== 'south-scout-walk-back') {
            p.sprite.play('south-scout-walk-back');
          }
        } else if (this.anims.exists('south-scout-walk-front')) {
          p.sprite.setFlipX(false);
          p.sprite.setScale(0.22);
          if (!p.sprite.anims.isPlaying || p.sprite.anims.currentAnim?.key !== 'south-scout-walk-front') {
            p.sprite.play('south-scout-walk-front');
          }
        }
        p.sprite.setPosition(nextX, clampedY).setDepth(clampedY);
      }

      p.shadow.setPosition(nextX, clampedY - 2).setDepth(clampedY - 1);
      p.interactive.x = nextX;
      p.interactive.y = clampedY;
    }
  }

  private clearActiveRoadEvent(): void {
    if (!this.activeRoadEvent) return;
    for (const obj of this.activeRoadEvent.objects) {
      if (obj && obj.scene) obj.destroy();
    }
    this.interactives = this.interactives.filter((i) => i.id !== this.activeRoadEvent?.interactiveId);
    this.activeRoadEvent = null;
  }

  private updateSouthRoadRandomEvents(dt: number): void {
    if (this.dialogueOpen || this.transitioning || gameStore.crimsonDuskActive) return;

    // Animate active monster chase event so both traveler and monster actually run & cross over roads!
    if (this.activeRoadEvent?.chase) {
      const ch = this.activeRoadEvent.chase;
      const prevRx = ch.runner.x;
      ch.angle += dt * 1.15;
      const rx = ch.centerX + Math.cos(ch.angle) * ch.radiusX;
      const ry = ch.centerY + Math.sin(ch.angle * 2) * ch.radiusY;
      const rvx = rx - prevRx;
      ch.runner.setPosition(rx, ry).setDepth(ry).setFlipX(rvx < 0);
      ch.runnerShadow.setPosition(rx, ry - 2).setDepth(ry - 1);
      ch.tag.setPosition(rx, ry - 118).setDepth(ry + 18);
      ch.interactive.x = rx;
      ch.interactive.y = ry;
      this.activeRoadEvent.x = rx;
      this.activeRoadEvent.y = ry;

      const pAng = ch.angle - 0.42;
      const prevPx = ch.pursuer.x;
      const px = ch.centerX + Math.cos(pAng) * ch.radiusX;
      const py = ch.centerY + Math.sin(pAng * 2) * ch.radiusY;
      const pvx = px - prevPx;
      const hop = Math.abs(Math.sin(this.elapsed * 12)) * 8;
      ch.pursuer.setPosition(px, py - hop).setDepth(py - 1).setFlipX(pvx < 0);
      ch.pursuerShadow.setPosition(px, py - 2).setDepth(py - 2);

      // Running or riding (even while mounted) directly into EITHER the chasing monster or the fleeing NPC starts the fight!
      const contactRadius = gameStore.mounted ? 90 : 72;
      const distRunner = Phaser.Math.Distance.Between(this.player.x, this.player.y, rx, ry);
      const distPursuer = Phaser.Math.Distance.Between(this.player.x, this.player.y, px, py);
      if (distRunner <= contactRadius || distPursuer <= contactRadius) {
        this.startRoadChaseRescueBattle(ch.pursuerKind);
        return;
      }
    }

    // Clean up an active roadside event once the player rides far past it
    if (this.activeRoadEvent) {
      const dist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.activeRoadEvent.x,
        this.activeRoadEvent.y
      );
      if (dist > 1350) {
        this.clearActiveRoadEvent();
      } else {
        return;
      }
    }

    // Don't spawn events directly inside the Hunter Base Camp or right at the gates
    if (Math.abs(this.player.y - HUNTER_CAMP_Y) < 620) return;
    if (this.player.y < NORTH_GATE_Y + 650 || this.player.y > SOUTH_GATE_Y - 650) return;

    this.roadEventCooldown -= dt;
    if (this.roadEventCooldown > 0) return;

    const spawned = this.spawnSouthRoadRandomEvent();
    this.roadEventCooldown = spawned ? Phaser.Math.FloatBetween(36, 58) : 6;
  }

  private startRoadChaseRescueBattle(pursuerKind: EnemyKind): void {
    if (this.transitioning) return;
    audioManager.playSfx('encounter');
    gameStore.seenStoryBeats.add('sr_pending_rescue_thank_you');
    this.clearActiveRoadEvent();
    this.transitioning = true;
    this.cameras.main.flash(220, 255, 240, 200);
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('BattleScene', {
        enemyKind: pursuerKind,
        spawnId: `sr_rescue_${Date.now()}`,
        inDungeon: false,
        forcedEnemyLevel: this.computeSouthernEnemyLevel(this.player.y, 13.7, this.player.x),
        returnSouthernRoad: {
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          facing: this.playerFacing,
        },
      });
    });
  }

  private isDryRoadsideEventSpot(x: number, y: number, requireChaseRoom = false): boolean {
    if (y < NORTH_GATE_Y + 700 || y > SOUTH_GATE_Y - 700) return false;
    if (Math.abs(y - HUNTER_CAMP_Y) < 540) return false;
    const bounds = getSouthernBoundsAtY(y);
    if (x < bounds.minX + 180 || x > bounds.maxX - 180) return false;
    const roadX = this.getRoadCenterX(y);
    // Keep well clear of both rivers and log bridges (isInRiver ignores bridges, so check isOnBridge explicitly too!)
    if (this.isOnBridge(roadX, y, 110) || this.isInRiver(roadX, y, 120)) return false;
    if (this.isOnBridge(x, y, 90) || this.isInRiver(x, y, 95)) return false;
    if (this.isBlocked(x, y)) return false;
    if (this.isInHunterCamp(x, y, 100)) return false;
    if (requireChaseRoom) {
      if (
        this.isInRiver(roadX, y - 130, 55) ||
        this.isInRiver(roadX, y + 130, 55) ||
        this.isOnBridge(roadX, y - 130, 60) ||
        this.isOnBridge(roadX, y + 130, 60)
      ) {
        return false;
      }
    }
    return true;
  }

  private spawnSouthRoadRandomEvent(): boolean {
    // Pick event kind first so chase events can also validate vertical room clear of rivers
    const kinds: Array<'chased_by_monster' | 'salvage_cache' | 'lantern_pilgrim' | 'fatespun_echo'> =
      gameStore.isLlewPartyActive()
        ? ['chased_by_monster', 'salvage_cache', 'lantern_pilgrim']
        : ['chased_by_monster', 'salvage_cache', 'lantern_pilgrim', 'fatespun_echo'];
    let idx = Math.floor(Math.random() * kinds.length);
    if (idx === this.lastRoadEventIdx) idx = (idx + 1) % kinds.length;
    const kind = kinds[idx];

    // Spawn ~420px ahead of the player's current heading along the South Road, searching nearby dry roadside spots
    const dirY = this.playerFacing === 'up' ? -1 : 1;
    const baseY = Phaser.Math.Clamp(this.player.y + dirY * 430, NORTH_GATE_Y + 720, SOUTH_GATE_Y - 720);
    const initialSide = Math.random() < 0.5 ? -1 : 1;
    const yOffsets = [0, 140 * dirY, -140 * dirY, 280 * dirY, -280 * dirY, 440 * dirY, -440 * dirY, 600 * dirY];
    const shoulderOffsets = [124, 148, 104];

    let evX = 0;
    let evY = 0;
    let side = initialSide;
    let foundSpot = false;

    for (const dy of yOffsets) {
      const candY = Phaser.Math.Clamp(baseY + dy, NORTH_GATE_Y + 720, SOUTH_GATE_Y - 720);
      const roadX = this.getRoadCenterX(candY);
      for (const s of [initialSide, -initialSide]) {
        for (const offset of shoulderOffsets) {
          const candX = roadX + s * offset;
          if (this.isDryRoadsideEventSpot(candX, candY, kind === 'chased_by_monster')) {
            evX = candX;
            evY = candY;
            side = s;
            foundSpot = true;
            break;
          }
        }
        if (foundSpot) break;
      }
      if (foundSpot) break;
    }

    if (!foundSpot) return false;
    this.lastRoadEventIdx = idx;

    const id = `sr_road_event_${Date.now()}`;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const shadow = this.add.image(evX, evY - 2, 'ground_shadow').setScale(0.82, 0.56).setAlpha(0.55).setDepth(evY - 1);
    objs.push(shadow);

    let label = 'Investigate Roadside Event';
    let tagLabel = '✦ Roadside Event';

    if (kind === 'chased_by_monster') {
      const hasRunAnim = this.anims.exists('south-scout-run-side') && this.textures.exists('south_scout_run_side');
      const runnerTex = hasRunAnim
        ? 'south_scout_run_side'
        : this.textures.exists('npc_scout_corin')
          ? 'npc_scout_corin'
          : 'npc_hunter_rowan';
      const runner = this.add
        .sprite(evX, evY, runnerTex)
        .setOrigin(0.5, 0.96)
        .setScale(hasRunAnim ? 0.225 : runnerTex === 'npc_scout_corin' ? 0.45 : 0.225)
        .setFlipX(side > 0)
        .setDepth(evY);
      if (hasRunAnim) {
        runner.play('south-scout-run-side');
      }
      // Audible call for help when the fleeing traveler appears!
      audioManager.playSfx('help_male');

      const pursuerKinds: EnemyKind[] = ['crag_boar', 'mossback_bear', 'storm_hawk'];
      const pursuerKind = pursuerKinds[Math.floor(Math.random() * pursuerKinds.length)];
      const pursuerTex = this.textures.exists(`enemy_${pursuerKind}`) ? `enemy_${pursuerKind}` : 'enemy_crag_boar';
      const pursuerShadow = this.add
        .image(evX + side * 66, evY - 2, 'ground_shadow')
        .setScale(0.95, 0.62)
        .setAlpha(0.55)
        .setDepth(evY - 3);
      const pursuer = this.add
        .image(evX + side * 66, evY - 10, pursuerTex)
        .setOrigin(0.5, 0.95)
        .setScale(pursuerKind === 'crag_boar' ? 0.245 : 0.28)
        .setFlipX(side > 0)
        .setDepth(evY - 2);
      objs.push(runner, pursuer, pursuerShadow);
      tagLabel = '⚠ Help! Monster Chase!';
      label = 'Help Traveler Chased by a Monster!';

      const interactive: RoadInteractive = {
        id,
        x: evX,
        y: evY,
        radius: 135,
        label,
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Panicked Traveler • Chased by a Beast!',
            portrait: 'south_scout',
            speakerTone: 'brent',
            body:
              '"Help! Please—that beast burst straight out of the sagebrush and has been chasing me across the cobbles! Step in before it catches my heels!"\n\n' +
              'Rescue the traveler to earn +35 Coin, +1 Traveler\'s Cordial, and a bundle of Salvage & Scrap.',
            actions: [
              {
                label: 'Step In & Fight the Monster!',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.startRoadChaseRescueBattle(pursuerKind);
                },
              },
              {
                label: 'Leave for Now',
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        },
      };
      this.interactives.push(interactive);

      const chaseTag = this.add
        .text(evX, evY - 118, tagLabel, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '13px',
          color: '#ffd4c8',
          backgroundColor: 'rgba(34, 22, 14, 0.86)',
          padding: { x: 8, y: 3 },
          stroke: '#120a05',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(evY + 18);
      objs.push(chaseTag);
      this.activeRoadEvent = {
        id,
        objects: objs,
        interactiveId: id,
        x: evX,
        y: evY,
        chase: {
          runner,
          pursuer,
          pursuerKind,
          runnerShadow: shadow,
          pursuerShadow,
          tag: chaseTag,
          interactive,
          centerX: this.getRoadCenterX(evY),
          centerY: evY,
          angle: side > 0 ? 0 : Math.PI,
          radiusX: 250,
          radiusY: 115,
        },
      };
      this.roadEventCooldown = 48;
      return true;
    } else if (kind === 'salvage_cache') {
      const crateTex = this.textures.exists('props_treasure_chest') ? 'props_treasure_chest' : 'ground_shadow';
      const crate = this.add.image(evX, evY, crateTex).setOrigin(0.5, 0.92).setScale(0.28).setDepth(evY);
      objs.push(crate);
      tagLabel = '✦ Lost Salvage Pack';
      label = 'Inspect Lost Salvage Pack';
      this.interactives.push({
        id,
        x: evX,
        y: evY,
        radius: 112,
        label,
        onInteract: () => {
          audioManager.playSfx('levelup');
          const salvageNotes = gameStore.addSalvage({ coiled_springs: 3 });
          gameStore.emitHudUpdate();
          this.clearActiveRoadEvent();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Roadside Find • Lost Tinkerer\'s Pack',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              `Tucked beside the wagon ruts sits a bounced leather pack stamped with brass rivets.\n\n` +
              `✦ Found ${salvageNotes.join(', ')} (usable at Finch's Tinkerer's Workbench)!`,
            actions: [
              {
                label: 'Pack It Up',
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
    } else if (kind === 'lantern_pilgrim') {
      const pilTex = this.textures.exists('npc_hunter_tamsin') ? 'npc_hunter_tamsin' : 'npc_hunter_rowan';
      const pilgrim = this.add.image(evX, evY, pilTex).setOrigin(0.5, 0.96).setScale(0.22).setDepth(evY);
      objs.push(pilgrim);
      tagLabel = '✦ Roadside Lantern Blessing';
      label = 'Speak with Traveling Lantern Keeper';
      this.interactives.push({
        id,
        x: evX,
        y: evY,
        radius: 112,
        label,
        onInteract: () => {
          audioManager.playHunterGreeting('lantern');
          audioManager.playSfx('heal');
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          gameStore.emitHudUpdate();
          // Detach interactive immediately so it can't be re-triggered, but keep her visible until she fades out gently
          this.interactives = this.interactives.filter((it) => it.id !== id);
          const fadingEvent = this.activeRoadEvent;
          this.activeRoadEvent = null;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Roadside Lantern Keeper',
            portrait: 'hunter_tamsin',
            speakerTone: 'path',
            body:
              '"Long road between mileposts, travelers—pause a heartbeat by my warm brass lamp and let the chill leave your shoulders."\n\n' +
              '✦ Full Party HP & WP restored!',
            actions: [
              {
                label: 'Thank You!',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                  if (fadingEvent) {
                    const fadeTargets = fadingEvent.objects.filter((o) => o && o.active);
                    if (fadeTargets.length > 0) {
                      this.tweens.add({
                        targets: fadeTargets,
                        alpha: 0,
                        duration: 1450,
                        ease: 'Sine.easeInOut',
                        onComplete: () => {
                          for (const o of fadeTargets) {
                            if (o && o.active) o.destroy();
                          }
                        },
                      });
                    }
                  }
                },
              },
            ],
          } as DialoguePayload);
        },
      });
    } else {
      const wisp = this.add
        .image(evX, evY - 38, 'sparkle_star')
        .setTint(0xffe69c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.1)
        .setDepth(evY + 4);
      this.tweens.add({
        targets: wisp,
        y: evY - 54,
        scale: 1.35,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      objs.push(wisp);
      tagLabel = '✦ Fatespun Omen';
      label = 'Touch the Shimmering Fatespun Echo';
      this.interactives.push({
        id,
        x: evX,
        y: evY,
        radius: 112,
        label,
        onInteract: () => {
          audioManager.playTarotChime();
          gameStore.stats.coin += 28;
          gameStore.addSalvage({ coiled_springs: 1 });
          gameStore.emitHudUpdate();
          this.clearActiveRoadEvent();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Roadside Omen • Fatespun Spark',
            portrait: gameStore.isNickActiveInParty() ? 'nick' : 'path',
            speakerTone: 'sullivan',
            body:
              (gameStore.isNickActiveInParty()
                ? 'Nick chuckles as the golden thread curls around your boots: "Heh—Fortune tossed a little silver down the road for us! Never turn down a kindly card."\n\n'
                : 'A warm golden thread of starlight unspools above the cobblestones, leaving a glint of lucky silver in the grass.\n\n') +
              '✦ Found +28 Coin and +1 Coiled Spring!',
            actions: [
              {
                label: 'Continue Onward',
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

    const tag = this.add
      .text(evX, evY - 108, tagLabel, {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffe8a8',
        backgroundColor: 'rgba(22, 16, 12, 0.84)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(evY + 12);
    objs.push(tag);

    this.activeRoadEvent = { id, objects: objs, interactiveId: id, x: evX, y: evY };
    return true;
  }

  // =========================================================================
  // MISSING SCOUT PATROL (4-STEP CLUE HUNT) + HIDDEN MEMORY-WOVEN SANCTUARY
  // =========================================================================

  private buildMissingScoutAndSanctuaryQuest(): void {
    // Hidden Memory-Woven Sanctuary Entrance nestled in the southern hills (west of the road near y = 28550)
    const sancX = SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x;
    const sancY = SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y;
    const roadXAtSanc = this.getRoadCenterX(sancY);
    this.drawWagonTrail([
      { x: roadXAtSanc, y: sancY + 80 },
      { x: roadXAtSanc - 480, y: sancY + 45 },
      { x: roadXAtSanc - 920, y: sancY + 15 },
      { x: sancX + 125, y: sancY + 55 },
    ]);

    if (this.textures.exists('props_memory_sanctuary_gate')) {
      this.add.image(sancX, sancY + 12, 'ground_shadow').setScale(2.15, 1.05).setAlpha(0.36).setDepth(sancY - 4);
      this.add
        .image(sancX, sancY, 'props_memory_sanctuary_gate')
        .setOrigin(0.5, 0.88)
        .setScale(0.62)
        .setDepth(sancY);
      // Solid portico footprint blocking walking behind/through the stone facade while leaving the front doorway smooth
      this.blockers.push(
        { x: sancX, y: sancY - 42, r: 74 },
        { x: sancX - 96, y: sancY - 36, r: 62 },
        { x: sancX + 96, y: sancY - 36, r: 62 },
        { x: sancX - 64, y: sancY - 102, r: 64 },
        { x: sancX + 64, y: sancY - 102, r: 64 },
        { x: sancX, y: sancY - 110, r: 68 }
      );
    }
    this.addLanternGlow(sancX, sancY - 48, 0xffd178, 1.5, 0.34);

    this.interactives.push({
      id: 'sr_memory_sanctuary_gate',
      x: sancX,
      y: sancY + 64,
      radius: 132,
      label: gameStore.seenStoryBeats.has('sr_sanctuary_unsealed')
        ? 'Enter the Memory-Woven Sanctuary'
        : gameStore.seenStoryBeats.has('sr_missing_scout_rescued')
          ? 'Unseal the Hidden Memory-Woven Sanctuary (Nick\'s Amber Power)'
          : 'Inspect Overgrown Hillside Stone Doors',
      onInteract: () => this.interactMemorySanctuaryEntrance(),
    });
    const showSanctuaryBadge =
      gameStore.seenStoryBeats.has('sr_missing_scout_rescued') &&
      !gameStore.seenStoryBeats.has('sr_sanctuary_clue_found');
    this.sanctuaryQuestMarker = this.createStoryQuestBadge(
      sancX,
      sancY - 148,
      'Echoes of the Fallen',
      sancY + 24,
      showSanctuaryBadge
    );

    // Build / refresh the active Missing Scout Patrol clue & cornered scout visuals
    this.rebuildMissingScoutVisuals();
  }

  private createStoryQuestBadge(
    x: number,
    y: number,
    questTitle: string,
    depth = 35800,
    initiallyVisible = true
  ): Phaser.GameObjects.Text {
    const badge = this.add
      .text(x, y, `★ ${questTitle}`, {
        fontFamily: "'MedievalSharp', Georgia, serif",
        fontSize: '13px',
        color: '#fff6d8',
        backgroundColor: 'rgba(130, 74, 20, 0.92)',
        padding: { x: 8, y: 3 },
        stroke: '#331c0a',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(depth)
      .setVisible(initiallyVisible);
    this.tweens.add({
      targets: badge,
      y: y - 7,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return badge;
  }

  private clearScoutQuestVisuals(): void {
    for (const obj of this.scoutQuestVisuals) {
      if (obj && obj.active) obj.destroy();
    }
    this.scoutQuestVisuals = [];
    this.interactives = this.interactives.filter((i) => !i.id.startsWith('sr_scout_step_'));
  }

  private addScoutBeacon(x: number, y: number, tint = 0xffe082, questTitle = 'Missing Scout Patrol'): void {
    const halo = this.add
      .image(x, y - 28, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.15)
      .setAlpha(0.45)
      .setDepth(y + 4);
    const starTex = this.textures.exists('sparkle_star') ? 'sparkle_star' : 'soft_glow';
    const star = this.add
      .image(x, y - 34, starTex)
      .setTint(0xfff1b8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.95)
      .setDepth(y + 6);
    this.tweens.add({
      targets: star,
      y: y - 46,
      scale: 1.18,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const questBadge = this.createStoryQuestBadge(x, y - 62, questTitle, y + 24, true);
    this.scoutQuestVisuals.push(halo, star, questBadge);
  }

  private rebuildMissingScoutVisuals(): void {
    this.clearScoutQuestVisuals();
    const seen = gameStore.seenStoryBeats;
    if (this.dunstanQuestMarker && this.dunstanQuestMarker.active) {
      this.dunstanQuestMarker.setVisible(
        !gameStore.isLlewPartyActive() &&
          !seen.has('sr_missing_scout_accepted') &&
          !seen.has('sr_missing_scout_rescued')
      );
    }
    if (this.sanctuaryQuestMarker && this.sanctuaryQuestMarker.active) {
      this.sanctuaryQuestMarker.setVisible(
        seen.has('sr_missing_scout_rescued') && !seen.has('sr_sanctuary_clue_found')
      );
    }
    if (!seen.has('sr_missing_scout_accepted') || seen.has('sr_missing_scout_rescued')) {
      // Update sanctuary gate interactive label if already rescued
      const gateInt = this.interactives.find((i) => i.id === 'sr_memory_sanctuary_gate');
      if (gateInt) {
        gateInt.label = seen.has('sr_sanctuary_unsealed')
          ? 'Enter the Memory-Woven Sanctuary'
          : seen.has('sr_missing_scout_rescued')
            ? 'Unseal the Hidden Memory-Woven Sanctuary (Nick\'s Amber Power)'
            : 'Inspect Overgrown Hillside Stone Doors';
      }
      return;
    }

    // STEP 1: Abandoned scout satchel & torn cloak near the Mossy Stone Circle
    if (!seen.has('sr_scout_clue_1_found')) {
      const { x, y } = SOUTHERN_ROAD_QUEST_COORDS.clue1;
      const satchelTex = this.textures.exists('props_cache') ? 'props_cache' : 'props_lorestone';
      const sh = this.add.image(x, y - 2, 'ground_shadow').setScale(0.75, 0.48).setAlpha(0.42).setDepth(y - 2);
      const sp = this.add.image(x, y, satchelTex).setOrigin(0.5, 0.92).setScale(0.28).setDepth(y);
      this.scoutQuestVisuals.push(sh, sp);
      this.addScoutBeacon(x, y);

      this.interactives.push({
        id: 'sr_scout_step_1',
        x,
        y: y + 10,
        radius: 112,
        label: 'Inspect Abandoned Scout Satchel & Torn Cloak (Clue 1/3)',
        onInteract: () => {
          audioManager.playSfx('heal');
          gameStore.seenStoryBeats.add('sr_scout_clue_1_found');
          gameStore.stats.xp += 45;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.rebuildMissingScoutVisuals();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Missing Scout Patrol • Clue 1 of 3',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Snagged on a moss-covered boulder beside the stone circle lies a Hunter scout satchel and a torn strip of olive-green cloak stamped with Scout Aldric\'s brass patrol tag.\n\n' +
              'Brent kneels to examine the damp earth: "No blood—just hurried bootprints and a second set of calm, measured footprints heading south-east toward the Ruined Watchtower. Aldric dropped his pack to move faster while tailing that stranger."\n\n' +
              '✦ Story Quest Updated: Follow the trail south-east to the Ruined Watchtower (+45 XP)!',
            actions: [{ label: 'Head for the Watchtower', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
      return;
    }

    // STEP 2: Disturbed earth & dropped lantern with crimson-gold residue near the Ruined Watchtower
    if (!seen.has('sr_scout_clue_2_found')) {
      const { x, y } = SOUTHERN_ROAD_QUEST_COORDS.clue2;
      const lanTex = this.textures.exists('props_road_lantern') ? 'props_road_lantern' : 'props_lorestone';
      const sh = this.add.image(x, y - 2, 'ground_shadow').setScale(0.7, 0.45).setAlpha(0.42).setDepth(y - 2);
      const sp = this.add.image(x, y, lanTex).setOrigin(0.5, 0.92).setScale(0.28).setAngle(22).setDepth(y);
      this.scoutQuestVisuals.push(sh, sp);
      this.addScoutBeacon(x, y, 0xffaa66);

      this.interactives.push({
        id: 'sr_scout_step_2',
        x,
        y: y + 10,
        radius: 112,
        label: 'Examine Dropped Lantern & Crimson-Gold Residue (Clue 2/3)',
        onInteract: () => {
          audioManager.playTarotChime();
          gameStore.seenStoryBeats.add('sr_scout_clue_2_found');
          gameStore.stats.xp += 50;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.rebuildMissingScoutVisuals();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Missing Scout Patrol • Clue 2 of 3',
            portrait: 'nick',
            speakerTone: 'sullivan',
            body:
              'Beside churned turf near the Ruined Watchtower sits a dented brass scout lantern coated in a delicate shimmer of crimson-gold dust.\n\n' +
              'Nick crouches and brushes a fingertip across the warm residue, his brow furrowing: "That shimmer isn\'t feral blight—it\'s preserved memory-thread. Calm, deliberate, and unmistakable. Gray paused right here, and Aldric kept shadowing him deeper into the south-west ridge."\n\n' +
              '✦ Story Quest Updated: Track the memory-echo trail to the Scorched Wardstones in the south-west hills (+50 XP)!',
            actions: [{ label: 'Track the Residue South-West', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
      return;
    }

    // STEP 3: Scorched wardstones & memory-echo residue deeper in the south-west hills
    if (!seen.has('sr_scout_clue_3_found')) {
      const { x, y } = SOUTHERN_ROAD_QUEST_COORDS.clue3;
      const stoneTex = this.textures.exists('prop_wardstone') ? 'prop_wardstone' : 'props_standing_stone';
      const offsets = [
        { dx: -44, dy: -8 },
        { dx: 0, dy: 12 },
        { dx: 46, dy: -4 },
      ];
      for (const o of offsets) {
        const sh = this.add.image(x + o.dx, y + o.dy - 2, 'ground_shadow').setScale(0.72, 0.46).setAlpha(0.4).setDepth(y + o.dy - 2);
        const st = this.add.image(x + o.dx, y + o.dy, stoneTex).setOrigin(0.5, 0.92).setScale(0.32).setDepth(y + o.dy);
        this.scoutQuestVisuals.push(sh, st);
      }
      this.addScoutBeacon(x, y, 0xffc864);

      this.interactives.push({
        id: 'sr_scout_step_3',
        x,
        y: y + 16,
        radius: 118,
        label: 'Inspect Scorched Wardstones & Echo Residue (Clue 3/3)',
        onInteract: () => {
          audioManager.playTarotChime();
          gameStore.seenStoryBeats.add('sr_scout_clue_3_found');
          gameStore.stats.xp += 55;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          this.rebuildMissingScoutVisuals();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Missing Scout Patrol • Clue 3 of 3',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Three weathered Hunter wardstones ring the hilltop clearing, their runes faintly singed with violet memory echoes. Deep beast-tracks cut straight across the ridge.\n\n' +
              'Path points east across the valley: "Look—a towering highland beast startled when the stranger walked calmly past it, and drove Scout Aldric east into the rocky hollow! Distant shouts are carrying on the breeze—Brent, Nick, hurry!"\n\n' +
              '✦ Story Quest Updated: Rescue Scout Aldric in the south-east rocky hollow (+55 XP)!',
            actions: [{ label: 'Ride to Rescue Scout Aldric!', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
      return;
    }

    // STEP 4: Cornered Scout Aldric facing the towering Mossmane Colossus boss
    const { x, y } = SOUTHERN_ROAD_QUEST_COORDS.scoutRescue;
    const scoutTex = this.textures.exists('npc_scout_corin')
      ? 'npc_scout_corin'
      : this.textures.exists('npc_hunter_rowan')
        ? 'npc_hunter_rowan'
        : 'npc_hunter_bram';
    const scoutSh = this.add.image(x, y - 2, 'ground_shadow').setScale(0.82, 0.56).setAlpha(0.48).setDepth(y - 2);
    const scoutSp = this.add
      .image(x, y, scoutTex)
      .setOrigin(0.5, 0.96)
      .setScale(scoutTex === 'npc_scout_corin' ? 0.44 : 0.24)
      .setDepth(y);
    const bossTex = this.textures.exists('enemy_mossmane_colossus')
      ? 'enemy_mossmane_colossus'
      : this.textures.exists('enemy_stonehide_beast')
        ? 'enemy_stonehide_beast'
        : 'enemy_crag_boar';
    const b1Sh = this.add.image(x - 86, y + 30, 'ground_shadow').setScale(1.45, 0.84).setAlpha(0.52).setDepth(y + 28);
    const b1 = this.add.image(x - 86, y + 30, bossTex).setOrigin(0.5, 0.94).setScale(0.36).setFlipX(true).setDepth(y + 30);
    this.scoutQuestVisuals.push(scoutSh, scoutSp, b1Sh, b1);
    this.addScoutBeacon(x, y - 24, 0xff9b6a);

    this.interactives.push({
      id: 'sr_scout_step_4_rescue',
      x,
      y: y + 18,
      radius: 138,
      label: 'Rescue Cornered Scout Aldric!',
      onInteract: () => {
        audioManager.playSfx('help_male');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Scout Aldric • Cornered by a Highland Boss!',
          portrait: 'south_scout',
          speakerTone: 'path',
          body:
            'Pinned against a mossy crag with a splintered spear, Scout Aldric waves desperately as a towering, moss-armored antlered colossus bellows and paws the earth!\n\n' +
            '"Over here! That massive Mossmane Colossus boxed me in after I trailed that strange traveler down the ridge—help me bring it down!"',
          actions: [
            {
              label: 'Draw Steel & Face the Mossmane Colossus!',
              primary: true,
              onClick: () => {
                audioManager.playSfx('encounter');
                gameEvents.emit('ui:close-dialogue');
                if (this.transitioning) return;
                this.transitioning = true;
                this.cameras.main.flash(220, 255, 240, 200);
                this.cameras.main.fadeOut(320, 12, 10, 8);
                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                  this.scene.start('BattleScene', {
                    enemyKind: 'mossmane_colossus',
                    spawnId: 'sr_missing_scout_ambush',
                    inDungeon: false,
                    forcedEnemyLevel: this.computeSouthernEnemyLevel(this.player.y, 29.3, this.player.x),
                    returnSouthernRoad: {
                      x: Math.round(this.player.x),
                      y: Math.round(this.player.y),
                      facing: this.playerFacing,
                    },
                  });
                });
              },
            },
            {
              label: 'Step Back & Prepare First',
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

  private triggerScoutAldricRescueCutscene(): void {
    gameStore.seenStoryBeats.add('sr_missing_scout_rescued');
    gameStore.stats.xp += 120;
    gameStore.stats.coin += 95;
    gameStore.stats.potions += 2;
    gameStore.stats.revivalTonics += 1;
    void gameStore.saveNow();
    gameStore.emitHudUpdate();
    this.rebuildMissingScoutVisuals();

    this.time.delayedCall(420, () => {
      if (!this.scene.isActive('SouthernRoadScene')) return;
      audioManager.playSfx('thank_you_male');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Scout Aldric • Rescued!',
        portrait: 'south_scout',
        speakerTone: 'path',
        body:
          'As the vanquished Mossmane Colossus retreats limping into the high bracken, Scout Aldric leans on his spear, catching his breath with grateful relief.\n\n' +
          '"Thank the lanterns—Marshal Dunstan sent the right crew! I owe you my hide out here. Take my spare field pouch as thanks, and listen close to what I saw before that beast cornered me..."',
        actions: [
          {
            label: 'Hear Scout Aldric\'s Report',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Scout Aldric • The Calm Traveler',
                portrait: 'south_scout',
                speakerTone: 'path',
                body:
                  'Aldric lowers his voice, glancing south-west across the rolling sage hills:\n\n' +
                  '"The traveler I was tailing wore fine, dark-trimmed clothes—completely calm and unbothered. The wild beasts parted right around him like sheep! He walked straight toward an overgrown sandstone portico hidden in the far southern hills, touched a carved crest on the doors, and vanished inside with a noblewoman and a quiet pale lad.\n\n' +
                  'When I tried the doors afterward, they wouldn\'t budge an inch—sealed tight by some kind of violet magic."',
                actions: [
                  {
                    label: 'Hear Nick\'s Plan',
                    primary: true,
                    onClick: () => {
                      audioManager.playTarotChime();
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Nick • Echoes of the Fallen',
                        portrait: 'nick',
                        speakerTone: 'sullivan',
                        body:
                          'Nick\'s expression sharpens with sudden recognition as he looks toward the southern hills.\n\n' +
                          '"An overgrown sandstone portico sealed by violet light... I know that old place. That\'s one of the forgotten Memory-Woven Sanctuaries from centuries ago. If Gray stepped inside, my own amber power can unseal those doors.\n\n' +
                          'Aldric, head straight back to Marshal Dunstan at Base Camp. Brent, Path—let\'s ride for the hidden sanctuary entrance in the southern hills!"\n\n' +
                          '✦ Missing Scout Patrol Complete (+120 XP, +95 Coin, +2 Cordials & +1 Revival Tonic)!\n' +
                          '✦ New Story Quest: Echoes of the Fallen — Unseal the Memory-Woven Sanctuary in the southern hills (marked on the World Map & compass)!',
                        actions: [
                          {
                            label: 'Head for the Hidden Sanctuary!',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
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
            },
          },
        ],
      } as DialoguePayload);
    });
  }

  private interactMemorySanctuaryEntrance(): void {
    const seen = gameStore.seenStoryBeats;
    if (seen.has('sr_sanctuary_unsealed')) {
      this.enterMemorySanctuary();
      return;
    }

    if (!seen.has('sr_missing_scout_rescued')) {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Overgrown Hillside Portico',
        portrait: 'nick',
        speakerTone: 'sullivan',
        body:
          'Weathered sandstone doors inlaid with a faded brass compass-and-thread crest sit half-buried in mossy boulders and creeping ivy. The heavy oak panels are sealed fast.\n\n' +
          'Nick eyes the doorway thoughtfully: "Old stonework—feels familiar, yet sealed tight. Let\'s finish checking in with Marshal Dunstan and the Hunters at Base Camp before prying into ancient hillside locks."',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }

    // Nick uses his amber power to unseal the Memory-Woven Sanctuary!
    audioManager.playTarotChime();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Echoes of the Fallen • Unsealing the Sanctuary',
      portrait: 'nick',
      speakerTone: 'sullivan',
      body:
        'Brent, Path, and Nick halt before the ivy-draped sandstone portico. Faint crimson-gold threads shimmer along the oak seams—identical to the residue from the Ruined Watchtower.\n\n' +
        'Nick steps forward and presses his palm squarely against the brass compass-and-thread crest. Warm amber light surges from his fingers, racing up the carved lintel until the ancient lock clicks open with a resonant harmonic chime and the tall double doors swing smoothly inward!',
      actions: [
        {
          label: 'Step Inside the Memory-Woven Sanctuary',
          primary: true,
          onClick: () => {
            audioManager.playSfx('ward');
            gameStore.seenStoryBeats.add('sr_sanctuary_unsealed');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:close-dialogue');
            this.enterMemorySanctuary();
          },
        },
        {
          label: 'Prepare Outside First',
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add('sr_sanctuary_unsealed');
            void gameStore.saveNow();
            this.rebuildMissingScoutVisuals();
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private enterMemorySanctuary(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 14, 11, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('MemorySanctuaryScene', {
        roomId: 'vestibule',
        returnPos: {
          x: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x,
          y: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y + 135,
        },
        facing: 'up',
      });
    });
  }

  // =========================================================================
  // EDGE-OF-SCREEN STORY QUEST COMPASS POINTER (RESPECTS QUEST LOG TOGGLE)
  // =========================================================================

  private createQuestCompass(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const compassGfx = this.add.graphics();
    // Subtle warm halo disc behind the arrow (matching OverworldScene storybook compass)
    compassGfx.fillStyle(0x2a1b10, 0.44);
    compassGfx.fillCircle(0, 0, 22);
    compassGfx.lineStyle(2, 0xf2cf7e, 0.88);
    compassGfx.strokeCircle(0, 0, 22);
    // Crisp pointed golden compass arrowhead pointing along +X
    compassGfx.fillStyle(0xffe7a0, 0.96);
    compassGfx.fillTriangle(15, 0, -9, -11, -5, 0);
    compassGfx.fillStyle(0xdca846, 0.96);
    compassGfx.fillTriangle(15, 0, -5, 0, -9, 11);
    compassGfx.lineStyle(1.8, 0x3b2210, 0.92);
    compassGfx.strokeTriangle(15, 0, -9, -11, -5, 0);
    compassGfx.strokeTriangle(15, 0, -5, 0, -9, 11);

    this.questCompassArrow = compassGfx;
    this.questCompassContainer = this.add
      .container(viewW * 0.5, viewH * 0.5, [compassGfx])
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(36210);
  }

  private getPrimaryStoryQuestTarget(): { x: number; y: number } | null {
    if (gameStore.isLlewPartyActive()) {
      const seen = gameStore.seenStoryBeats;
      if (!seen.has('llew_story_barrier_inspected')) {
        return { x: this.getRoadCenterX(SOUTH_GATE_Y), y: SOUTH_GATE_Y - 36 };
      }
      if (!seen.has('llew_story_finch_prototype_accepted')) {
        return { x: this.eastBranchEndX, y: EAST_BRANCH_Y };
      }
      if (!seen.has('llew_story_comp_capacitor')) {
        return SOUTHERN_ROAD_QUEST_COORDS.sagehollowVault;
      }
      if (!seen.has('llew_story_comp_core')) {
        return SOUTHERN_ROAD_QUEST_COORDS.briarwoodHollow;
      }
      if (!seen.has('llew_story_comp_coil')) {
        return SOUTHERN_ROAD_QUEST_COORDS.mossveilCatacomb;
      }
      if (!seen.has('llew_story_ward_breaker_crafted')) {
        return { x: this.eastBranchEndX, y: EAST_BRANCH_Y };
      }
      return { x: this.getRoadCenterX(SOUTH_GATE_Y), y: SOUTH_GATE_Y - 36 };
    }
    const seen = gameStore.seenStoryBeats;

    // 1. After whistling for horses -> visit Marshal Dunstan at Hunter Base Camp
    if (!seen.has('sr_missing_scout_accepted') && !seen.has('sr_missing_scout_rescued')) {
      if (seen.has('southern_road_horses_whistled') || seen.has('southern_road_camp_lead_active')) {
        return { x: this.hunterCampCenter.x, y: this.hunterCampCenter.y };
      }
      return null;
    }

    // 2. Missing Scout Patrol multi-step clue hunt
    if (!seen.has('sr_missing_scout_rescued')) {
      if (!seen.has('sr_scout_clue_1_found')) return SOUTHERN_ROAD_QUEST_COORDS.clue1;
      if (!seen.has('sr_scout_clue_2_found')) return SOUTHERN_ROAD_QUEST_COORDS.clue2;
      if (!seen.has('sr_scout_clue_3_found')) return SOUTHERN_ROAD_QUEST_COORDS.clue3;
      return SOUTHERN_ROAD_QUEST_COORDS.scoutRescue;
    }

    // 3. Echoes of the Fallen -> Memory-Woven Sanctuary entrance
    if (!seen.has('sr_sanctuary_clue_found')) {
      return SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance;
    }

    // 4. After Echoes of the Fallen -> First Vigil Lantern Cairn on the northeastern ridge
    if (!seen.has('sr_vigil_haunt_visited')) {
      return SOUTHERN_ROAD_QUEST_COORDS.fourHeroesHaunt;
    }

    // 5. Finch's Field Test -> Test Finch's prototype Clockwork Ward-Compass on the Dusk-touched anomaly
    if (seen.has('sr_finch_field_test_started') && !seen.has('sr_finch_field_test_done')) {
      return SOUTHERN_ROAD_QUEST_COORDS.finchAnomaly;
    }

    // 6. Head south toward/through the Southern Pass to the Southern Coastlands
    return { x: this.getRoadCenterX(SOUTH_GATE_Y), y: SOUTH_GATE_Y - 30 };
  }

  private updateQuestCompass(dt: number): void {
    const container = this.questCompassContainer;
    if (!container || !container.active) return;

    const target = gameStore.questCompassEnabled ? this.getPrimaryStoryQuestTarget() : null;
    const blocked = !target || this.dialogueOpen || this.transitioning;
    const dist = target ? Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) : 0;
    const shouldShow = !blocked && dist > 300;
    const desiredAlpha = shouldShow ? 0.68 + 0.08 * Math.sin(this.elapsed * 2.8) : 0;

    const alphaBlend = 1 - Math.exp(-7 * dt);
    this.questCompassAlpha = Phaser.Math.Linear(this.questCompassAlpha, desiredAlpha, alphaBlend);
    container.setAlpha(this.questCompassAlpha);
    if (this.questCompassAlpha < 0.01 || !target) return;

    const rawAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const cx = viewW * 0.5;
    const cy = viewH * 0.5;

    if (!this.questCompassInitialized) {
      this.questCompassAngle = rawAngle;
    } else {
      const diff = Phaser.Math.Angle.Wrap(rawAngle - this.questCompassAngle);
      this.questCompassAngle = Phaser.Math.Angle.Wrap(this.questCompassAngle + diff * (1 - Math.exp(-6.5 * dt)));
    }

    const dirX = Math.cos(this.questCompassAngle);
    const dirY = Math.sin(this.questCompassAngle);
    const padLeft = 26;
    const padRight = 26;
    const padTop = 34;
    const padBottom = 30;
    const maxRight = Math.max(40, viewW - padRight - cx);
    const maxLeft = Math.max(40, cx - padLeft);
    const maxDown = Math.max(40, viewH - padBottom - cy);
    const maxUp = Math.max(40, cy - padTop);

    const tx = dirX > 0.0001 ? maxRight / dirX : dirX < -0.0001 ? maxLeft / -dirX : Infinity;
    const ty = dirY > 0.0001 ? maxDown / dirY : dirY < -0.0001 ? maxUp / -dirY : Infinity;
    const tEdge = Math.min(tx, ty);
    const goalX = cx + dirX * tEdge;
    const goalY = cy + dirY * tEdge;

    if (!this.questCompassInitialized) {
      this.questCompassX = goalX;
      this.questCompassY = goalY;
      this.questCompassInitialized = true;
    } else {
      const posBlend = 1 - Math.exp(-8.5 * dt);
      this.questCompassX = Phaser.Math.Linear(this.questCompassX, goalX, posBlend);
      this.questCompassY = Phaser.Math.Linear(this.questCompassY, goalY, posBlend);
    }

    container.setPosition(this.questCompassX, this.questCompassY);
    if (this.questCompassArrow) {
      this.questCompassArrow.setRotation(this.questCompassAngle);
    }
  }

  private initStaticWorldCulling(): void {
    this.staticCullCells = new Map();
    this.staticCullActiveKeys = new Set();
    this.staticCullVisibleKeys = new Set();
    this.staticCullPrevRange = null;
    this.staticCullShowQueue = [];
    this.staticCullShowHead = 0;
    this.staticCullHideQueue = [];
    this.staticCullHideHead = 0;

    const dynamicSet = new Set<unknown>([
      this.player,
      this.playerShadow,
      this.companion,
      this.companionShadow,
      this.brentMountSprite,
      this.brentMountShadow,
      this.pathMountSprite,
      this.pathMountShadow,
      this.sullivanShadow,
      this.sullivanVeiledRing,
      this.sullivanVeiledRingInner,
      this.partyNickShadow,
      this.partyNickAura,
    ]);
    for (const g of this.glows) dynamicSet.add(g.sprite);
    for (const w of this.echoWisps) dynamicSet.add(w.sprite);
    for (const lg of this.campWardLanternGlows) dynamicSet.add(lg);

    const CELL_SIZE = 512;
    for (const child of this.children.list) {
      if (child.type !== 'Image') continue;
      if (dynamicSet.has(child)) continue;
      const img = child as Phaser.GameObjects.Image;
      if (img.scrollFactorX === 0 || img.scrollFactorY === 0) continue;
      if (img.depth < -95 || img.depth >= 35000) continue;
      if (!img.visible) continue;
      const cx = Math.floor(img.x / CELL_SIZE);
      const cy = Math.floor(img.y / CELL_SIZE);
      const key = `${cx},${cy}`;
      let bucket = this.staticCullCells.get(key);
      if (!bucket) {
        bucket = [];
        this.staticCullCells.set(key, bucket);
      }
      bucket.push(img);
      img.setVisible(false);
    }
    this.updateStaticWorldCulling(true);
  }

  private updateStaticWorldCulling(force = false): void {
    if (this.staticCullCells.size === 0) return;
    const CELL_SIZE = 512;
    const PRELOAD_MARGIN = 1400;
    const INNER_MARGIN = 320;
    const cam = this.cameras.main;
    const wv = cam.worldView;
    const viewX = wv.width > 0 ? wv.x : cam.scrollX;
    const viewY = wv.height > 0 ? wv.y : cam.scrollY;
    const viewR = wv.width > 0 ? wv.right : viewX + (this.scale.width || 1280);
    const viewB = wv.height > 0 ? wv.bottom : viewY + (this.scale.height || 720);

    const minCx = Math.floor((viewX - PRELOAD_MARGIN) / CELL_SIZE);
    const maxCx = Math.floor((viewR + PRELOAD_MARGIN) / CELL_SIZE);
    const minCy = Math.floor((viewY - PRELOAD_MARGIN) / CELL_SIZE);
    const maxCy = Math.floor((viewB + PRELOAD_MARGIN) / CELL_SIZE);

    const innerMinCx = Math.floor((viewX - INNER_MARGIN) / CELL_SIZE);
    const innerMaxCx = Math.floor((viewR + INNER_MARGIN) / CELL_SIZE);
    const innerMinCy = Math.floor((viewY - INNER_MARGIN) / CELL_SIZE);
    const innerMaxCy = Math.floor((viewB + INNER_MARGIN) / CELL_SIZE);

    const rangeChanged =
      force ||
      !this.staticCullPrevRange ||
      this.staticCullPrevRange.minCx !== minCx ||
      this.staticCullPrevRange.maxCx !== maxCx ||
      this.staticCullPrevRange.minCy !== minCy ||
      this.staticCullPrevRange.maxCy !== maxCy;

    if (rangeChanged) {
      this.staticCullPrevRange = { minCx, maxCx, minCy, maxCy };
      const nextKeys = new Set<string>();
      for (let cx = minCx; cx <= maxCx; cx++) {
        for (let cy = minCy; cy <= maxCy; cy++) {
          const key = `${cx},${cy}`;
          if (!this.staticCullCells.has(key)) continue;
          nextKeys.add(key);
          const isImmediate =
            force || (cx >= innerMinCx && cx <= innerMaxCx && cy >= innerMinCy && cy <= innerMaxCy);
          if (isImmediate && !this.staticCullVisibleKeys.has(key)) {
            const bucket = this.staticCullCells.get(key);
            if (bucket) {
              for (const obj of bucket) obj.setVisible(true);
            }
            this.staticCullVisibleKeys.add(key);
          } else if (!this.staticCullActiveKeys.has(key)) {
            const bucket = this.staticCullCells.get(key);
            if (bucket) {
              for (const obj of bucket) this.staticCullShowQueue.push({ obj, key });
            }
            this.staticCullVisibleKeys.add(key);
          }
        }
      }

      for (const prevKey of this.staticCullActiveKeys) {
        if (!nextKeys.has(prevKey)) {
          this.staticCullVisibleKeys.delete(prevKey);
          const bucket = this.staticCullCells.get(prevKey);
          if (bucket) {
            if (force) {
              for (const obj of bucket) obj.setVisible(false);
            } else {
              for (const obj of bucket) this.staticCullHideQueue.push({ obj, key: prevKey });
            }
          }
        }
      }

      this.staticCullActiveKeys = nextKeys;
    }

    const FRAME_BUDGET = 120;
    let processed = 0;
    while (this.staticCullShowHead < this.staticCullShowQueue.length && processed < FRAME_BUDGET) {
      const item = this.staticCullShowQueue[this.staticCullShowHead++];
      if (this.staticCullActiveKeys.has(item.key) && !item.obj.visible) {
        item.obj.setVisible(true);
        processed++;
      }
    }
    if (this.staticCullShowHead >= this.staticCullShowQueue.length) {
      this.staticCullShowQueue = [];
      this.staticCullShowHead = 0;
    }
    while (this.staticCullHideHead < this.staticCullHideQueue.length && processed < FRAME_BUDGET) {
      const item = this.staticCullHideQueue[this.staticCullHideHead++];
      if (!this.staticCullActiveKeys.has(item.key) && item.obj.visible) {
        item.obj.setVisible(false);
        processed++;
      }
    }
    if (this.staticCullHideHead >= this.staticCullHideQueue.length) {
      this.staticCullHideQueue = [];
      this.staticCullHideHead = 0;
    }
  }
}
