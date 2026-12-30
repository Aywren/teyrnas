import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { MStoryFollowersController } from '../mStoryFollowers';
import { createNobleCarriage, type NobleCarriageInstance } from '../carriage';
import { detectSpeakerBeat } from '../dialogueSplitter';
import { openUnderwaterFishingMiniGame, type FishingCatchResult } from '../fishingMiniGame';
import { LivingWorldController, type ChaseTravelerProfile } from '../livingWorld';
import { getHorseScaleForHeight, getLlewScaleForHeight, getNickScaleForHeight, getPartyAnimScaleComp, LLEW_MOUNTED_SCALE_MULT, resolveBrentPoseKey } from '../spriteScale';
import {
  getMountedHorseAnchorOffset,
  getMountedRiderSeatOriginY,
  resolveMountedRiderId,
  type MountedRiderId,
} from '../mountedConfig';
import {
  ADVANCED_JOBS,
  ALCHEMY_WORKBENCH_POS,
  ARENA_CHALLENGES,
  BRANCH_ROADS,
  BRIARHOLLOW_BOUNTIES,
  BRIARHOLLOW_CENTER,
  TRAINING_ARENA_POS,
  CAMPFIRE_CHATS,
  LLEW_CAMPFIRE_CHATS,
  LLEW_NO_PEM_CAMPFIRE_CHATS,
  MERGED_CAMPFIRE_CHATS,
  CAMPFIRE_RECIPES,
  CRIMSON_DUSK_CUTSCENE_PANELS,
  CRIMSON_DUSK_CYCLE_SECONDS,
  CRIMSON_DUSK_DURATION_SECONDS,
  CRIMSON_DUSK_EXTRA_SPAWNS,
  CRIMSON_DUSK_ROAMING_BOSS_SPAWNS,
  CRIMSON_DUSK_VARIANT_MAP,
  DUNGEONS,
  EASTERN_GATE_X,
  ENEMY_TEMPLATES,
  EQUIPMENT_ITEMS,
  FAST_TRAVEL_LOCATIONS,
  getDungeonLevelProfile,
  GRAVEYARD_BOUNDS,
  HAUNTED_MANOR_CENTER,
  HIGHLAND_CAMP_TENT_POS,
  HUNTER_WARD_ARTS,
  LLEW_PARTY_SKILL_UNLOCKS,
  LLEW_SKILL_ORDER,
  OAKBREAKER_UPGRADES,
  PATH_CORE_SKILL_UNLOCKS,
  SILVER_LUNGE_UPGRADES,
  INGREDIENT_META,
  INTRO_CUTSCENE_PANELS,
  LLEW_INTRO_CUTSCENE_PANELS,
  LLEW_RETREAT_CUTSCENE_PANELS,
  LLEW_SHOWDOWN_CUTSCENE_PANELS,
  LOST_BOOKS,
  MERCHANT_INTRO_CUTSCENE_PANELS,
  MERCY_MISSION_CARRIAGE_CUTSCENE_PANELS,
  MERCY_MISSION_CARRIAGE_POS,
  MORWEN_CLUE_DETAILS,
  MORWEN_MEET_CUTSCENE_PANELS,
  MORWEN_REUNION_CUTSCENE_PANELS,
  MINI_CRYPT_SPELLBOOKS,
  MOORLAND_MINI_CRYPTS,
  MOORLAND_WARD_GRAVES,
  NICK_HEARTHGUARD_STORY,
  NICK_STORIES,
  NPC_LOCATIONS,
  OVERWORLD_DISCOVERIES,
  OVERWORLD_FISHING_PONDS,
  OVERWORLD_FORAGE_NODES,
  OVERWORLD_RARE_RIVER_SPOTS,
  OVERWORLD_RELICS,
  OVERWORLD_RIVERS,
  OVERWORLD_SPAWNS,
  OVERWORLD_SPRING_POND,
  ROAD_WAYPOINTS,
  ROADSIDE_CAMPFIRES,
  SECRET_BOSS_LOCATION,
  SOUTH_COBBLE_GATE_HALF_WIDTH,
  SOUTH_COBBLE_GATE_X,
  SOUTH_CROSSROADS_COBBLE_ROAD,
  STANDING_STONES_CENTER,
  STARTING_ZONE_BOUNDS,
  STORY_BEATS,
  SULLIVAN_CRIMSON_DUSK_CUTSCENE_PANELS,
  SULLIVAN_JOIN_CUTSCENE_PANELS,
  SULLIVAN_MEET_CUTSCENE_PANELS,
  TAROT_READING_COST,
  TREE_POSITIONS,
  WAGON_TRAIL_SIGNPOSTS,
  WORLD_HEIGHT,
  WORLD_MIN_Y,
  WORLD_SPAN_Y,
  WORLD_WIDTH,
  computeOverworldEnemyScaling,
  getWorldBoundsAtX,
  isInsideWorldBounds,
} from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { AMBUSH_FALLBACK_SECONDS, gameStore, type SaveSlotId } from '../state';
import { WildHorseHerdController, getHorseCoatVisuals } from '../wildHorses';
import type {
  DialoguePayload,
  DungeonDefinition,
  EnemyKind,
  FacingDirection,
  MonsterIngredientId,
  OverworldDiscovery,
  OverworldEnemySpawn,
  OverworldForageNode,
  OverworldRareRiverSpot,
  OverworldRelic,
  PartyMemberId,
  PortraitId,
  SavedLocation,
  StoryBeat,
  TamedMountData,
} from '../types';

/**
 * Gates ambient/random story pop-ups (Fog-Crowned Reaver road trigger, Morwen random road chatter,
 * and random Patron/House Llew campfire chats) so they only play when explicitly woven into the
 * structured Story Quest flow, while keeping all dialogue data intact.
 */
const ENABLE_AMBIENT_STORY_POPUPS = false;

interface RoamingSpecter {
  spawn: OverworldEnemySpawn;
  baseKind: EnemyKind;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  bossAura?: Phaser.GameObjects.Image;
  bossRing?: Phaser.GameObjects.Ellipse;
  bossParticleTimer?: number;
  angle: number;
  baseX: number;
  baseY: number;
  chasing?: boolean;
}

interface InteractivePoint {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

type WeatherMode = 'rolling_mist' | 'sudden_rainfall' | 'eerie_fog' | 'thunderstorm';

interface CachedFoliageSprite {
  x: number;
  y: number;
  texKey: string;
  originY: number;
  scale: number;
  shadowScaleX: number;
  shadowScaleY: number;
  shadowAlpha: number;
  flipX: boolean;
  tint: number;
}

interface CachedWildForageNode {
  nodeId: string;
  ingredient: 'moonleaf' | 'mushroom' | 'briarberry';
  x: number;
  y: number;
}

interface CachedDecorativePond {
  x: number;
  y: number;
  rx: number;
  ry: number;
  angle: number;
  tint: number;
  flipX: boolean;
  lobes: Array<{ dx: number; dy: number; rx: number; ry: number }>;
}

interface CachedScatterProp {
  x: number;
  y: number;
  texKey: string;
  scale: number;
  originY: number;
  depth: number;
  flipX: boolean;
  tint: number;
  angle: number;
  shadowScaleX: number;
  shadowScaleY: number;
  shadowAlpha: number;
  shadowOffsetY: number;
  shadowDepth: number;
  isTree?: boolean;
  wispScale?: number;
  wispOffsetY?: number;
  wispPhase?: number;
}

let cachedWildScatterSpawns: OverworldEnemySpawn[] | null = null;
let cachedDecorativePondsLayout: CachedDecorativePond[] | null = null;
let cachedOverworldScatterLayout: {
  props: CachedScatterProp[];
  placed: Array<{ x: number; y: number; r: number }>;
} | null = null;
let cachedFoliageLayout: {
  sprites: CachedFoliageSprite[];
  forageNodes: CachedWildForageNode[];
} | null = null;

interface RainStreak {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  baseAlpha: number;
  baseSpeed: number;
  heavyOnly: boolean;
}

interface WeatherFogVeil {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  baseYFrac: number;
  phase: number;
  baseAlpha: number;
  band: 'top' | 'bottom' | 'edge';
}

interface RainRipple {
  sprite: Phaser.GameObjects.Image;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface EmberMote {
  sprite: Phaser.GameObjects.Image;
  originX: number;
  originY: number;
  vy: number;
  driftPhase: number;
  life: number;
  maxLife: number;
}

interface CollectableSparkle {
  sprite: Phaser.GameObjects.Image;
  offsetX: number;
  baseY: number;
  phase: number;
  speed: number;
  driftY: number;
  baseScale: number;
}

interface RelicVisual {
  relic: OverworldRelic;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  sparkles: CollectableSparkle[];
  tag?: Phaser.GameObjects.Text;
  baseY: number;
  phase: number;
}

interface ForageVisual {
  node: OverworldForageNode;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  sparkles: CollectableSparkle[];
  tag?: Phaser.GameObjects.Text;
  phase: number;
}

export class OverworldScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private sullivanSprite: Phaser.GameObjects.Sprite | null = null;
  private sullivanShadow: Phaser.GameObjects.Image | null = null;
  private morwenSprite: Phaser.GameObjects.Image | null = null;
  private morwenGlow: Phaser.GameObjects.Image | null = null;
  private morwenRing: Phaser.GameObjects.Image | null = null;
  private morwenWisps: Array<{ sprite: Phaser.GameObjects.Image; phase: number; radius: number; baseY: number }> = [];
  private manorGhostApparitions: Array<{
    id: string;
    sprite: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Image;
    tag: Phaser.GameObjects.Text;
    baseX: number;
    baseY: number;
    phase: number;
    cycleDuration: number;
    visibleAlpha: number;
  }> = [];
  private llewVisuals: Phaser.GameObjects.GameObject[] = [];
  private gateHeckleLlewVisuals: Phaser.GameObjects.GameObject[] = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;
  private companionFacingRight = true;
  private companionFacing: 'left' | 'right' | 'up' | 'down' = 'right';
  private sullivanFacing: 'left' | 'right' | 'up' | 'down' = 'right';
  private sullivanBgmActive = false;
  private cozyHearthMode = false;
  private moveTarget: { x: number; y: number } | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private specters: RoamingSpecter[] = [];
  private interactives: InteractivePoint[] = [];
  private fogWisps: Array<{ sprite: Phaser.GameObjects.Image; speed: number; baseY: number; phase: number; baseAlpha: number }> = [];
  private lastWispTint = -1;
  private lastVeilTint = -1;
  private lastRainTint = -1;
  private rainStreaks: RainStreak[] = [];
  private weatherMode: WeatherMode = 'rolling_mist';
  private weatherTimer = 0;
  private weatherHoldDuration = 34;
  private weatherWeights = { mist: 1, rain: 0, fog: 0, storm: 0 };
  private weatherFogVeils: WeatherFogVeil[] = [];
  private rainRipples: RainRipple[] = [];
  private rainRippleTimer = 0;
  private weatherTintRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashAlpha = 0;
  private lightningTimer = 6.5;
  private thunderDelayTimer = -1;
  private pendingThunderIntensity = 0.72;
  private lanternGlows: Array<{ sprite: Phaser.GameObjects.Image; phase: number }> = [];
  private roadsideCampfireGlows: Array<{ sprite: Phaser.GameObjects.Image; phase: number }> = [];
  private relicVisuals: RelicVisual[] = [];
  private forageVisuals: ForageVisual[] = [];
  private discoverySprites: Map<string, Phaser.GameObjects.Image> = new Map();
  private campfireSprite: Phaser.GameObjects.Image | null = null;
  private campfireShadow: Phaser.GameObjects.Image | null = null;
  private campfireGlow: Phaser.GameObjects.Image | null = null;
  private campfireTag: Phaser.GameObjects.Text | null = null;
  private campfireEmbers: EmberMote[] = [];
  private campfireChatIndex = 0;
  private nickStoryIndex = 0;
  private fishingActive = false;
  private fishingPondName = '';
  private fishingRareSpot: OverworldRareRiverSpot | null = null;
  private fishingPhase = 0;
  private fishingSpeed = 2.4;
  private fishingZoneCenter = 0.5;
  private fishingZoneHalf = 0.16;
  private fishingContainer: Phaser.GameObjects.Container | null = null;
  private fishingBobber: Phaser.GameObjects.Arc | null = null;
  private fishingBarWidth = 260;
  private rareRiverSpotVisuals: Array<{
    waterGlow: Phaser.GameObjects.Image;
    ringOuter: Phaser.GameObjects.Ellipse;
    ringInner: Phaser.GameObjects.Ellipse;
    motes: Array<{ sprite: Phaser.GameObjects.Image; baseX: number; baseY: number; phase: number; speed: number }>;
    phase: number;
  }> = [];
  private pondColliders: Array<{
    x: number;
    y: number;
    rx: number;
    ry: number;
    lobes: Array<{ dx: number; dy: number; rx: number; ry: number }>;
  }> = [];
  private solidEllipses: Array<{ x: number; y: number; rx: number; ry: number }> = [];
  private riverSegments: Array<{ x1: number; y1: number; x2: number; y2: number; halfWidth: number }> = [];
  private bridgeRects: Array<{ cx: number; cy: number; halfW: number; halfH: number; angle: number }> = [];
  private startGateBarGfx: Phaser.GameObjects.Graphics | null = null;
  private startGateSprite: Phaser.GameObjects.Image | null = null;
  private startGateShadow: Phaser.GameObjects.Image | null = null;
  private startGateLanterns: Phaser.GameObjects.Image[] = [];
  private startGateTag: Phaser.GameObjects.Text | null = null;
  private cloakedSightingTriggered = false;
  private wardenTag: Phaser.GameObjects.Text | null = null;
  private wardenReadyGlow: Phaser.GameObjects.Image | null = null;
  private questTurnInIndicators: Array<{
    container: Phaser.GameObjects.Container;
    glow: Phaser.GameObjects.Image | null;
    baseY: number;
    phase: number;
    isReady: () => boolean;
  }> = [];
  private graveyardWardVisuals: Array<{
    id: string;
    x: number;
    y: number;
    runeSprite: Phaser.GameObjects.Image;
    purpleAura: Phaser.GameObjects.Image;
    pulseTimer: number;
    phase: number;
  }> = [];
  private respawnCheckAccum = 0;
  private crimsonOverlayRect: Phaser.GameObjects.Rectangle | null = null;
  private crimsonGlowOverlay: Phaser.GameObjects.Rectangle | null = null;
  private crimsonHudSyncAccum = 0;
  private villageNpcObjects: Phaser.GameObjects.GameObject[] = [];
  private villageWalkers: Array<{
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
    interactive: InteractivePoint;
    waypoints: Array<{ x: number; y: number }>;
    wpIdx: number;
    speed: number;
    pauseTimer: number;
    pauseDuration: number;
    walkAnim: string;
    idleTex: string;
  }> = [];
  private readonly villageNpcInteractiveIds = new Set<string>([
    'briarhollow_innkeeper',
    'briarhollow_herbalist',
    'briarhollow_hunter_trainer',
    'briarhollow_elder_halvard',
    'eastern_gate_warden_fenwick',
    'briarhollow_kid_pip',
    'briarhollow_kid_wren',
    'briarhollow_laundry_agnes',
  ]);
  private easternBorderFenceSegments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  private easternGateVisuals: Array<{
    id: string;
    x: number;
    y: number;
    halfH: number;
    shadow: Phaser.GameObjects.Image;
    sprite: Phaser.GameObjects.Image;
    lanterns: Phaser.GameObjects.Image[];
  }> = [];
  private llewInterceptInProgress = false;
  private hawkeTownGreetingInProgress = false;
  private hawkeGreetingVisuals: Phaser.GameObjects.GameObject[] = [];
  private pembertonTownInterceptInProgress = false;
  private pembertonInterceptVisuals: Phaser.GameObjects.GameObject[] = [];
  private mercyCarriageInstance: NobleCarriageInstance | null = null;
  private mercyCarriageTag: Phaser.GameObjects.Text | null = null;
  private mercyCarriageCollisionAdded = false;
  private morwenClueVisuals: Phaser.GameObjects.GameObject[] = [];
  private llewEncounterPos: { x: number; y: number } | null = null;
  private mainRoadSplineWorld: Array<{ x: number; y: number }> = [];
  private southCobbleRoadSplineWorld: Array<{ x: number; y: number }> = [];
  private southRoadBarrierCooldown = 0;
  private dismountNoticeUntilMs = 0;
  private branchRoadSplinesWorld: Array<Array<{ x: number; y: number }>> = [];
  private stepDistAccum = 0;
  private mountGaitPhase = 0;
  private mountHoofStep = 0;
  private stepSide = 1;
  private footstepParticles: Array<{
    sprite: Phaser.GameObjects.Image;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    baseScale: number;
  }> = [];
  private morwenVanishing = false;
  private milepostSullivanSprite: Phaser.GameObjects.Image | null = null;
  private milepostSullivanShadow: Phaser.GameObjects.Image | null = null;
  private milepostSullivanGlow: Phaser.GameObjects.Image | null = null;
  private milepostSullivanTag: Phaser.GameObjects.Text | null = null;
  private livingWorld: LivingWorldController | null = null;
  private wildHorses: WildHorseHerdController | null = null;
  private brentMountSprite: Phaser.GameObjects.Sprite | null = null;
  private pathMountSprite: Phaser.GameObjects.Sprite | null = null;
  private sullivanMountSprite: Phaser.GameObjects.Sprite | null = null;
  private mountKey: Phaser.Input.Keyboard.Key | null = null;
  private whistleKey: Phaser.Input.Keyboard.Key | null = null;
  private whistleCooldown = 0;
  private buildingOccluders: Array<{
    sprite: Phaser.GameObjects.Image;
    baseY: number;
    halfW: number;
    topReach: number;
  }> = [];
  private staticCullCells: Map<string, Array<Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible>> = new Map();
  private staticCullActiveKeys: Set<string> = new Set();
  private staticCullVisibleKeys: Set<string> = new Set();
  private staticCullPrevRange: { minCx: number; maxCx: number; minCy: number; maxCy: number } | null = null;
  private staticCullShowQueue: Array<{ obj: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible; key: string }> = [];
  private staticCullShowHead = 0;
  private staticCullHideQueue: Array<{ obj: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible; key: string }> = [];
  private staticCullHideHead = 0;
  private solidEllipseGrid: Map<string, Array<{ x: number; y: number; rx: number; ry: number }>> = new Map();
  private solidEllipseGridCount = -1;
  private occludedSilhouettes: Array<{
    ring: Phaser.GameObjects.Arc;
    glow: Phaser.GameObjects.Image;
  }> = [];
  private static pendingChaseRescueReward = false;
  private static pendingChaseRescueProfile: ChaseTravelerProfile | null = null;
  private milepostSullivanDeparting = false;
  private placedTrees: Array<{ x: number; y: number; scale: number }> = [];
  private forestAudioAccum = 0;
  private currentForestDensity = 0;
  private roadEventCooldown = 55;
  private storyEventGraceTimer = 0;
  private storyEventSequenceActive = false;
  private campRestSequenceActive = false;
  private partySittingAtCamp = false;
  private deepFogOverlayRect: Phaser.GameObjects.Rectangle | null = null;
  private deepFogBands: Array<{
    sprite: Phaser.GameObjects.Image;
    speed: number;
    baseY: number;
    amp: number;
    phase: number;
    targetAlpha: number;
  }> = [];
  private deepFogActive = false;
  private questCompassContainer: Phaser.GameObjects.Container | null = null;
  private questCompassArrow: Phaser.GameObjects.Graphics | null = null;
  private questCompassAngle = 0;
  private questCompassX = 0;
  private questCompassY = 0;
  private questCompassAlpha = 0;
  private questCompassInitialized = false;
  private clearingDuskForShowdown = false;
  private sullivanTransformAnimActive = false;
  private sullivanVeiledGlow: Phaser.GameObjects.Image | null = null;
  private sullivanStuckTimer = 0;
  private ambushIntroInProgress = false;
  private ambushPostDuskDelay = 0;
  private ambushMonsterSprite: Phaser.GameObjects.Image | null = null;
  private ambushMonsterShadow: Phaser.GameObjects.Image | null = null;
  private ambushMonsterAura: Phaser.GameObjects.Image | null = null;
  private lastRoadEventKind = -1;
  private activeRoadEvent: {
    id: string;
    kind: 'pilgrim' | 'lantern_keeper' | 'memory_echo' | 'wagon_pack' | 'traveling_peddler';
    sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
    glow: Phaser.GameObjects.Image | null;
    tag: Phaser.GameObjects.Text;
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    departing: boolean;
    resolved: boolean;
  } | null = null;

  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };

  private dialogueOpen = false;
  private transitioningToBattle = false;
  private standingStonesRetryPending = false;
  private ambushPartingPending = false;
  private fastTraveling = false;
  private nickBanishCooldown = 0;
  private encounterCooldown = 0;
  private returnedFromFlee = false;
  private wolfHowlCooldown = 6;
  private elapsed = 0;
  private pendingInteract: InteractivePoint | null = null;
  private facingRight = true;
  private playerFacing: 'left' | 'right' | 'up' | 'down' = 'right';
  private resizeHandler: (() => void) | null = null;
  private restoredLocation: {
    x: number;
    y: number;
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    sullivanPos?: { x: number; y: number } | null;
  } | null = null;

  constructor() {
    super({ key: 'OverworldScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'OverworldScene',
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
    encounterCooldown?: number;
    fledFromBattle?: boolean;
    restoredLocation?: {
      x: number;
      y: number;
      facing?: FacingDirection;
      companionPos?: { x: number; y: number } | null;
      sullivanPos?: { x: number; y: number } | null;
    } | null;
  }): void {
    this.dialogueOpen = false;
    this.transitioningToBattle = false;
    this.standingStonesRetryPending = false;
    this.ambushPartingPending = false;
    this.fastTraveling = false;
    this.nickBanishCooldown = 0;
    this.sullivanBgmActive = false;
    this.cozyHearthMode = false;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.restoredLocation = data?.restoredLocation ?? null;
    const restoredFacing = this.restoredLocation?.facing ?? 'right';
    this.facingRight = restoredFacing !== 'left';
    this.playerFacing = restoredFacing;
    this.companionFacingRight = restoredFacing !== 'left';
    this.companionFacing = restoredFacing;
    this.sullivanFacing = restoredFacing;
    this.pathTrail = [];
    this.encounterCooldown = data?.encounterCooldown ?? 0;
    this.returnedFromFlee = Boolean(data?.fledFromBattle);
    this.wolfHowlCooldown = 6;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core'], 'Loading Teyrnas...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'OverworldScene';
    this.specters = [];
    this.interactives = [];
    this.llewVisuals = [];
    this.gateHeckleLlewVisuals = [];
    this.sullivanSprite = null;
    this.sullivanShadow = null;
    this.morwenSprite = null;
    this.morwenGlow = null;
    this.morwenRing = null;
    this.morwenWisps = [];
    this.manorGhostApparitions = [];
    this.fogWisps = [];
    this.rainStreaks = [];
    this.weatherMode = 'rolling_mist';
    this.weatherTimer = 0;
    this.weatherHoldDuration = Phaser.Math.FloatBetween(26, 38);
    this.weatherWeights = { mist: 1, rain: 0, fog: 0, storm: 0 };
    this.weatherFogVeils = [];
    this.rainRipples = [];
    this.rainRippleTimer = 0;
    this.weatherTintRect = null;
    this.lightningFlashRect = null;
    this.lightningFlashAlpha = 0;
    this.lightningTimer = Phaser.Math.FloatBetween(5.5, 9.5);
    this.thunderDelayTimer = -1;
    this.pendingThunderIntensity = 0.72;
    this.lanternGlows = [];
    this.roadsideCampfireGlows = [];
    this.relicVisuals = [];
    this.forageVisuals = [];
    this.discoverySprites.clear();
    this.campfireSprite = null;
    this.campfireShadow = null;
    this.campfireGlow = null;
    this.campfireTag = null;
    this.campfireEmbers = [];
    this.pondColliders = [];
    this.solidEllipses = [];
    this.riverSegments = [];
    this.bridgeRects = [];
    this.fishingRareSpot = null;
    this.rareRiverSpotVisuals = [];
    this.startGateBarGfx = null;
    this.startGateSprite = null;
    this.startGateShadow = null;
    this.startGateLanterns = [];
    this.startGateTag = null;
    this.cloakedSightingTriggered = false;
    this.hawkeTownGreetingInProgress = false;
    this.hawkeGreetingVisuals = [];
    this.pembertonTownInterceptInProgress = false;
    this.pembertonInterceptVisuals = [];
    this.mercyCarriageInstance = null;
    this.mercyCarriageTag = null;
    this.mercyCarriageCollisionAdded = false;
    this.morwenClueVisuals = [];
    this.questTurnInIndicators = [];
    this.graveyardWardVisuals = [];
    this.buildingOccluders = [];
    this.staticCullCells = new Map();
    this.staticCullActiveKeys = new Set();
    this.staticCullVisibleKeys = new Set();
    this.staticCullPrevRange = null;
    this.staticCullShowQueue = [];
    this.staticCullShowHead = 0;
    this.staticCullHideQueue = [];
    this.staticCullHideHead = 0;
    this.solidEllipseGrid = new Map();
    this.solidEllipseGridCount = -1;
    this.dismountNoticeUntilMs = 0;
    this.occludedSilhouettes = [0xffcf88, 0x9ef0b8, 0xa8c0ff].map((tint) => ({
      ring: this.add
        .circle(0, 0, 22, tint, 0.24)
        .setStrokeStyle(2.5, tint, 0.88)
        .setDepth(4350)
        .setVisible(false),
      glow: this.add
        .image(0, 0, 'soft_glow')
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.35)
        .setAlpha(0.45)
        .setDepth(4348)
        .setVisible(false),
    }));
    this.villageNpcObjects = [];
    this.villageWalkers = [];
    this.crimsonOverlayRect = null;
    this.crimsonGlowOverlay = null;
    this.crimsonHudSyncAccum = 0;
    this.respawnCheckAccum = 0;
    this.mainRoadSplineWorld = [];
    this.southCobbleRoadSplineWorld = [];
    this.southRoadBarrierCooldown = 0;
    this.branchRoadSplinesWorld = [];
    this.stepDistAccum = 0;
    this.mountGaitPhase = 0;
    this.mountHoofStep = 0;
    this.stepSide = 1;
    this.footstepParticles = [];
    this.morwenVanishing = false;
    this.milepostSullivanSprite = null;
    this.milepostSullivanShadow = null;
    this.milepostSullivanGlow = null;
    this.milepostSullivanTag = null;
    this.milepostSullivanDeparting = false;
    this.activeRoadEvent = null;
    this.roadEventCooldown = 55;
    this.storyEventGraceTimer = 0;
    this.storyEventSequenceActive = false;
    this.campRestSequenceActive = false;
    this.partySittingAtCamp = false;
    this.deepFogOverlayRect = null;
    this.deepFogBands = [];
    this.deepFogActive = false;
    this.questCompassContainer = null;
    this.questCompassArrow = null;
    this.questCompassAlpha = 0;
    this.questCompassInitialized = false;
    this.clearingDuskForShowdown = false;
    this.sullivanTransformAnimActive = false;
    this.sullivanVeiledGlow = null;
    this.sullivanStuckTimer = 0;
    this.ambushIntroInProgress = false;
    this.ambushPostDuskDelay = 0;
    this.ambushMonsterSprite = null;
    this.ambushMonsterShadow = null;
    this.ambushMonsterAura = null;
    this.ambushSullivanSprite = null;
    this.ambushSullivanShadow = null;
    this.ambushSullivanGlow = null;
    this.elapsed = 0;

    this.cameras.main.setBounds(0, WORLD_MIN_Y, WORLD_WIDTH, WORLD_SPAN_Y);

    // 1. Seamless watercolor meadow grass ground covering the expanded organic north-south realm
    const grass = this.add.tileSprite(
      WORLD_WIDTH / 2,
      WORLD_MIN_Y + WORLD_SPAN_Y / 2,
      WORLD_WIDTH,
      WORLD_SPAN_Y,
      'grass_tile'
    );
    grass.setTileScale(0.5, 0.5);
    grass.setDepth(-4100);

    // 2. Winding cobblestone road rendered with seamless road_tile stamps along ROAD_WAYPOINTS
    const staticCullStartIdx = this.children.length;
    this.buildWindingRoad();

    // 3. Static world props & landmarks (Y-sorted)
    this.buildWorldProps();
    this.initStaticWorldCulling(staticCullStartIdx, this.children.length);

    // 4. Destination ring for click-to-move
    this.moveMarker = this.add.circle(0, 0, 18, 0xe9bf5e, 0.18).setStrokeStyle(2, 0x8f2222, 0.85);
    this.moveMarker.setVisible(false).setDepth(-3990);

    // 5. Brent Branwen (hero), Path Dunning (healer), and Sullivan (once joined)
    const desiredStartX = this.restoredLocation?.x ?? gameStore.playerPos.x;
    const desiredStartY = this.restoredLocation?.y ?? gameStore.playerPos.y;
    const startX = Phaser.Math.Clamp(desiredStartX, 120, WORLD_WIDTH - 120);
    const startBounds = getWorldBoundsAtX(startX);
    const startY = Phaser.Math.Clamp(desiredStartY, startBounds.minY + 120, startBounds.maxY - 120);
    gameStore.playerPos = { x: startX, y: startY };
    this.playerShadow = this.add.image(startX, startY - 2, 'ground_shadow').setScale(0.75, 0.66);
    this.player = this.add.sprite(startX, startY, 'brent').setOrigin(0.5, 1).setScale(0.36);
    this.player.setDepth(startY);
    this.playerShadow.setDepth(startY - 1);

    const savedComp = this.restoredLocation?.companionPos;
    const useSavedComp =
      savedComp &&
      Number.isFinite(savedComp.x) &&
      Number.isFinite(savedComp.y) &&
      Math.hypot(savedComp.x - startX, savedComp.y - startY) <= 450;
    const compStartX = Phaser.Math.Clamp(useSavedComp ? savedComp.x : startX - 58, 80, WORLD_WIDTH - 80);
    const compBounds = getWorldBoundsAtX(compStartX);
    const compStartY = Phaser.Math.Clamp(
      useSavedComp ? savedComp.y : startY + 12,
      compBounds.minY + 110,
      compBounds.maxY - 80
    );
    this.companionShadow = this.add.image(compStartX, compStartY - 2, 'ground_shadow').setScale(0.84, 0.68);
    const pathComp = getPartyAnimScaleComp('path_dunning');
    this.companion = this.add.sprite(compStartX, compStartY, 'path_dunning').setOrigin(0.5, 1).setScale(0.37 * pathComp * 0.86, 0.37 * pathComp);
    this.companion.setDepth(compStartY);
    this.companionShadow.setDepth(compStartY - 1);
    this.pathTrail = [{ x: startX, y: startY }];
    gameStore.revealMapAround(startX, startY, 960);
    this.mStoryFollowers?.destroy();
    this.mStoryFollowers = new MStoryFollowersController(this, { zone: 'overworld' });
    this.mStoryFollowers.spawn(compStartX, compStartY, this.playerFacing);

    if (gameStore.isLlewPartyActive() || gameStore.quest.sullivanJoined || gameStore.isNickActiveInParty()) {
      const savedSul = this.restoredLocation?.sullivanPos;
      const useSavedSul =
        savedSul &&
        Number.isFinite(savedSul.x) &&
        Number.isFinite(savedSul.y) &&
        Math.hypot(savedSul.x - startX, savedSul.y - startY) <= 500;
      const sulStartX = Phaser.Math.Clamp(useSavedSul ? savedSul.x : compStartX - 54, 80, WORLD_WIDTH - 80);
      const sulBounds = getWorldBoundsAtX(sulStartX);
      const sulStartY = Phaser.Math.Clamp(
        useSavedSul ? savedSul.y : compStartY + 10,
        sulBounds.minY + 110,
        sulBounds.maxY - 80
      );
      this.spawnSullivanFollower(sulStartX, sulStartY);
    }

    // Apply initial facing visuals before mount restoration
    this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, false);
    this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, false);
    if (this.sullivanSprite) {
      this.applySullivanFacing(this.sullivanFacing, false, false, false);
    }

    // 5a. Restore mounted horse sprites & rider formation AFTER player, companion, and Sullivan sprites exist
    if (gameStore.mounted && gameStore.hasAnyMount()) {
      const mountedMembers = gameStore.getMountedMembers();
      const fwdX = this.playerFacing === 'right' ? 1 : this.playerFacing === 'left' ? -1 : 0;
      const fwdY = this.playerFacing === 'down' ? 1 : this.playerFacing === 'up' ? -1 : 0;
      const isVertical = fwdY !== 0;
      mountedMembers.forEach((member, slotIdx) => {
        const sprite =
          member === 'brent' ? this.player : member === 'path' ? this.companion : this.sullivanSprite;
        if (!sprite) return;
        if (slotIdx === 0) {
          sprite.setPosition(this.player.x, this.player.y);
        } else {
          const followDist = isVertical ? (slotIdx === 1 ? 168 : 340) : slotIdx === 1 ? 196 : 196 + (slotIdx - 1) * 215;
          const offsetX = isVertical ? (slotIdx % 2 === 1 ? 24 : -24) : -fwdX * followDist;
          const offsetY = isVertical ? -fwdY * followDist : slotIdx % 2 === 1 ? 14 : -10;
          const tx = Phaser.Math.Clamp(this.player.x + offsetX, 70, WORLD_WIDTH - 70);
          const ty = Phaser.Math.Clamp(this.player.y + offsetY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
          if (!this.isBlockedBySolidProps(tx, ty, 12)) {
            sprite.setPosition(tx, ty);
          } else {
            sprite.setPosition(this.player.x + (isVertical ? 0 : offsetX * 0.5), this.player.y + (isVertical ? offsetY * 0.5 : offsetY));
          }
        }
      });
      this.syncMountedSprites();
      const pemAbsentInit = gameStore.isPembertonAbsent();
      if (this.brentMountSprite) {
        this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, true);
        this.updateSingleMountVisual(this.brentMountSprite, this.player, gameStore.getMount(pemAbsentInit ? 'path' : 'brent'), this.playerFacing, false, false);
      }
      if (this.pathMountSprite) {
        this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, true);
        this.updateSingleMountVisual(this.pathMountSprite, this.companion, gameStore.getMount(pemAbsentInit ? 'sullivan' : 'path'), this.companionFacing, false, false);
      }
      if (this.sullivanMountSprite && this.sullivanSprite) {
        this.applySullivanFacing(this.sullivanFacing, false, false, true);
        this.updateSingleMountVisual(this.sullivanMountSprite, this.sullivanSprite, gameStore.getMount('sullivan'), this.sullivanFacing, false, false);
      }
    }

    // 5b. Spawn rival brothers roadblock / retreat sequence AFTER party sprites exist
    this.buildLlewRoadblockEncounter();

    // 6. Roaming Specters (Restless Ghouls & Wandering Phantoms + Fog-Crowned Reaver + Crimson Dusk variants/bosses)
    this.spawnSpecters();

    // 7. Drifting watercolor mist wisps, ink-and-wash rain streaks, and Crimson Dusk darkness overlay
    this.spawnFogLayers();
    this.spawnRainStreaks();
    this.createCrimsonDuskOverlay();
    this.syncCrimsonDuskVisuals(true);

    // 8. Camera follow & responsive zoom (center immediately on player so reloads snap cleanly)
    this.cameras.main.centerOn(startX, startY);
    this.cameras.main.startFollow(this.player, true, 0.24, 0.24);
    this.updateCameraZoom();
    this.cameras.main.fadeIn(240, 14, 12, 18);
    gameEvents.emit('ui:exterior-loading-end');
    this.resizeHandler = () => this.updateCameraZoom();
    this.scale.on('resize', this.resizeHandler);

    // 9. Controls: Keyboard + Click/Tap-to-move
    if (this.input.keyboard) {
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        UP: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        DOWN: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        LEFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        RIGHT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    this.input.on('pointerdown', () => {
      audioManager.unlock();
      if (this.fishingActive) {
        this.resolveFishingAttempt();
        return;
      }
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    const onDialogueState = (open: boolean | { open?: boolean }) => {
      const isOpen = typeof open === 'object' && open !== null ? Boolean(open.open) : Boolean(open);
      this.dialogueOpen = isOpen;
      if (isOpen) {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
      }
      if (!isOpen && this.cozyHearthMode) {
        this.cozyHearthMode = false;
        if (!this.sullivanBgmActive && !this.transitioningToBattle) {
          audioManager.playBgm(this.getOverworldBgmTrack());
        }
      }
      if (!isOpen && this.ambushSullivanSprite?.active && gameStore.seenStoryBeats.has('sullivan_temporary_parting')) {
        this.departAmbushRoadSullivan();
      }
    };
    const onOpenJournal = () => {
      if (this.transitioningToBattle) return;
      this.openJournalDialogue();
    };
    const onOpenBanter = (beatId?: string) => {
      if (this.transitioningToBattle) return;
      this.openContextualBanter(beatId);
    };
    const onMakeCampfire = () => {
      if (this.dialogueOpen || this.transitioningToBattle) return;
      this.makeCampfire();
    };
    const onForceBattle = (kind: EnemyKind) => {
      if (this.transitioningToBattle) return;
      this.triggerBattle(kind, null);
    };
    const onSullivanJoined = () => {
      this.spawnSullivanFollower(this.companion.x - 52, this.companion.y + 10);
    };
    const onTeleportMorwen = () => {
      const m = NPC_LOCATIONS.morwenApparition;
      this.moveTarget = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(m.x - 108, m.y + 12);
      this.companion.setPosition(m.x - 168, m.y + 22);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(m.x - 220, m.y + 26);
        this.sullivanShadow.setPosition(m.x - 220, m.y + 24);
      }
      gameStore.playerPos = { x: this.player.x, y: this.player.y };
      this.cameras.main.centerOn(m.x - 50, m.y);
    };
    const onTeleportSecretBoss = () => {
      const sb = SECRET_BOSS_LOCATION;
      this.moveTarget = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(sb.x - 110, sb.y + 16);
      this.companion.setPosition(sb.x - 165, sb.y + 26);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(sb.x - 215, sb.y + 30);
        this.sullivanShadow.setPosition(sb.x - 215, sb.y + 28);
      }
      gameStore.playerPos = { x: this.player.x, y: this.player.y };
      this.cameras.main.centerOn(sb.x - 40, sb.y);
    };
    const onFastTravel = (payload: string | { id?: string; x: number; y: number; name: string }) => {
      if (this.transitioningToBattle) return;
      if (gameStore.isLlewPartyActive()) return;
      const FAST_TRAVEL_MP_COST = 12;

      let targetX = 0;
      let targetY = 0;
      let targetName = 'Destination';
      if (typeof payload === 'string') {
        if (!gameStore.visitedLocations.has(payload)) return;
        const loc = FAST_TRAVEL_LOCATIONS.find((l) => l.id === payload);
        if (!loc) return;
        targetX = loc.x;
        targetY = loc.y;
        targetName = loc.name;
      } else {
        if (!payload || !Number.isFinite(payload.x) || !Number.isFinite(payload.y)) return;
        if (payload.id && !gameStore.visitedLocations.has(payload.id) && !gameStore.isMapRevealed(payload.x, payload.y)) {
          return;
        }
        if (!payload.id && !gameStore.isMapRevealed(payload.x, payload.y)) return;
        targetX = payload.x;
        targetY = payload.y;
        targetName = payload.name;
      }

      // Check Path's WP before weaving the teleport spell
      if (gameStore.companion.mp < FAST_TRAVEL_MP_COST) {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Path Dunning • Low Spirit (WP)',
          portrait: 'path',
          speakerTone: 'path',
          body:
            'Path lifts his oak staff, tracing a pale silver wayfarer\'s sigil in the mist—only for the runes to flicker and fade into gentle sparks.\n\n' +
            `"Whew... sorry, Cutlass—my spirit is running too low to cast the teleport spell right now (needs ${FAST_TRAVEL_MP_COST} WP; I only have ${gameStore.companion.mp} WP left). Let's rest at a campfire or inn before I try weaving that!"`,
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

      if (this.fastTraveling) return;

      this.fastTraveling = true;
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);

      const beginTeleportCast = () => {
        // Spend healer's WP and cast Wayfarer's Step teleport spell!
        gameStore.companion.mp = Math.max(0, gameStore.companion.mp - FAST_TRAVEL_MP_COST);
        gameStore.emitHudUpdate();
        audioManager.playSfx('ward');

        const safeDest = this.findDryLandPosition(targetX, targetY);
        const centerX = (this.player.x + this.companion.x) * 0.5;
        const centerY = Math.max(this.player.y, this.companion.y) - 4;
        const pathOrigX = this.companion.x;
        const pathOrigY = this.companion.y;
        const pathOrigScaleX = this.companion.scaleX;
        const pathOrigScaleY = this.companion.scaleY;
        const playerOrigY = this.player.y;
        const playerOrigScaleX = this.player.scaleX;
        const playerOrigScaleY = this.player.scaleY;
        const sulOrigY = this.sullivanSprite ? this.sullivanSprite.y : 0;
        const sulOrigScaleX = this.sullivanSprite ? this.sullivanSprite.scaleX : 0.36;
        const sulOrigScaleY = this.sullivanSprite ? this.sullivanSprite.scaleY : 0.36;

      // Helper for arrival/departure starlight burst
      const spawnTeleportBurst = (bx: number, by: number, tintA = 0xfff5c2, tintB = 0x9ef5cf) => {
        const ring = this.add
          .image(bx, by, 'collectable_halo')
          .setTint(tintA)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.6)
          .setAlpha(0.95)
          .setDepth(4880);
        this.tweens.add({
          targets: ring,
          scale: 3.1,
          alpha: 0,
          duration: 520,
          ease: 'Quad.easeOut',
          onComplete: () => ring.destroy(),
        });
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const dist = 28 + (i % 3) * 20;
          const star = this.add
            .image(bx + Math.cos(ang) * 14, by + Math.sin(ang) * 10, 'sparkle_star')
            .setTint(i % 2 === 0 ? tintA : tintB)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.76)
            .setAlpha(0.95)
            .setDepth(4895);
          this.tweens.add({
            targets: star,
            x: bx + Math.cos(ang) * dist * 2.0,
            y: by + Math.sin(ang) * dist - 48,
            scale: 0.14,
            alpha: 0,
            duration: 540,
            ease: 'Quad.easeOut',
            onComplete: () => star.destroy(),
          });
        }
      };

      // Phase 1 (0ms – 1550ms): Path raises his oak staff and channels glowing wayfarer runes!
      const pathCastAnim = this.anims.exists('path-magic') ? 'path-magic' : 'path-attack';
      const pathCastScale = pathOrigScaleY * 0.78;
      this.companion.setFlipX(this.player.x < this.companion.x);
      this.companion.setTint(0xfff7dc);
      if (this.anims.exists(pathCastAnim)) {
        this.companion.setScale(pathCastScale, pathCastScale);
        this.companion.play(pathCastAnim);
      }
      // Subtle staff-raising channeling lift for Path
      const pathFloatTween = this.tweens.add({
        targets: this.companion,
        y: pathOrigY - 8,
        duration: 460,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
      });

      // Glowing staff-tip aura pulsing above Path
      const staffOrb = this.add
        .image(pathOrigX + (this.companion.flipX ? -18 : 18), pathOrigY - 76, 'collectable_halo')
        .setTint(0xa8ffda)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.25)
        .setAlpha(0.92)
        .setDepth(4892);
      this.tweens.add({
        targets: staffOrb,
        scale: 1.05,
        alpha: 0.72,
        duration: 420,
        yoyo: true,
        repeat: 2,
        ease: 'Sine.easeInOut',
      });

      // Ground-level rotating arcane rune circle beneath the party
      const outerRune = this.add
        .image(centerX, centerY, 'veiled_rune_ring')
        .setTint(0xffe999)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.2, 0.1)
        .setAlpha(0)
        .setDepth(centerY - 4);
      const innerRune = this.add
        .image(centerX, centerY, 'ward_rune')
        .setTint(0x98f5ce)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.18, 0.09)
        .setAlpha(0)
        .setDepth(centerY - 3);
      this.tweens.add({
        targets: outerRune,
        scaleX: 1.45,
        scaleY: 0.68,
        alpha: 0.88,
        angle: 220,
        duration: 1550,
        ease: 'Cubic.easeOut',
      });
      this.tweens.add({
        targets: innerRune,
        scaleX: 0.72,
        scaleY: 0.34,
        alpha: 0.78,
        angle: -260,
        duration: 1550,
        ease: 'Cubic.easeOut',
      });

      // Floating spell-cast banner above Path
      const castBanner = this.add
        .text(pathOrigX, pathOrigY - 122, `✦ Path weaves Wayfarer's Step → ${targetName}...`, {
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
      this.tweens.add({
        targets: castBanner,
        alpha: 1,
        y: castBanner.y - 10,
        duration: 280,
        ease: 'Quad.easeOut',
      });

      // Rising spiral starlight motes around the party across 4 waves
      const spawnSpiralWave = (waveIdx: number) => {
        const count = 8;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + waveIdx * 0.45;
          const rad = 52 + (i % 2) * 28;
          const sx = centerX + Math.cos(ang) * rad;
          const sy = centerY + Math.sin(ang) * rad * 0.48;
          const mote = this.add
            .image(sx, sy, i % 3 === 0 ? 'memory_wisp' : 'sparkle_star')
            .setTint(i % 2 === 0 ? 0xffe894 : 0x9cf7d0)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.45 + (i % 3) * 0.14)
            .setAlpha(0.9)
            .setDepth(4894);
          this.tweens.add({
            targets: mote,
            x: centerX + Math.cos(ang + 1.1) * (rad * 0.45),
            y: sy - (82 + (i % 3) * 26),
            scale: 0.12,
            alpha: 0,
            duration: 720,
            ease: 'Sine.easeOut',
            onComplete: () => mote.destroy(),
          });
        }
      };
      spawnSpiralWave(0);
      this.time.delayedCall(380, () => spawnSpiralWave(1));
      this.time.delayedCall(760, () => {
        audioManager.playSfx('heal');
        if (this.anims.exists(pathCastAnim)) {
          this.companion.setScale(pathCastScale, pathCastScale);
          this.companion.play(pathCastAnim);
        }
        spawnSpiralWave(2);
      });
      this.time.delayedCall(1140, () => spawnSpiralWave(3));

      // Phase 2 (1520ms – 1980ms): Radiant pillar erupts & the whole party dissolves into starlight!
      this.time.delayedCall(1520, () => {
        audioManager.playSfx('ward');
        spawnTeleportBurst(centerX, centerY - 36);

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
          scaleX: 1.95,
          scaleY: 2.35,
          alpha: 0,
          duration: 520,
          ease: 'Cubic.easeOut',
          onComplete: () => pillar.destroy(),
        });

        this.tweens.add({
          targets: [outerRune, innerRune, staffOrb, castBanner],
          alpha: 0,
          duration: 360,
          ease: 'Quad.easeIn',
          onComplete: () => {
            outerRune.destroy();
            innerRune.destroy();
            staffOrb.destroy();
            castBanner.destroy();
          },
        });

        pathFloatTween.stop();
        const partyTargets: Phaser.GameObjects.Sprite[] = [this.player, this.companion];
        if (this.sullivanSprite && this.sullivanSprite.visible) {
          partyTargets.push(this.sullivanSprite);
        }
        for (const member of partyTargets) {
          member.setTint(0xfff8dc);
          this.tweens.add({
            targets: member,
            y: member.y - 34,
            scaleX: member.scaleX * 0.55,
            scaleY: member.scaleY * 1.45,
            alpha: 0,
            duration: 380,
            ease: 'Cubic.easeIn',
          });
        }

        this.cameras.main.fadeOut(280, 236, 224, 190);
      });

      // Phase 3 (2120ms): Re-materialize cleanly at destination!
      this.time.delayedCall(2120, () => {
        this.player.clearTint();
        this.player.setAlpha(1);
        this.player.setScale(playerOrigScaleX, playerOrigScaleY);
        this.player.setPosition(safeDest.x, safeDest.y);

        this.companion.anims.stop();
        this.companion.setTexture('path');
        this.companion.clearTint();
        this.companion.setAlpha(1);
        this.companion.setScale(pathOrigScaleX, pathOrigScaleY);
        this.companion.setPosition(safeDest.x - 54, safeDest.y + 14);

        if (this.sullivanSprite && this.sullivanShadow) {
          this.sullivanSprite.clearTint();
          this.sullivanSprite.setAlpha(1);
          this.sullivanSprite.setScale(sulOrigScaleX, sulOrigScaleY);
          this.sullivanSprite.setPosition(safeDest.x - 102, safeDest.y + 22);
          this.sullivanShadow.setPosition(safeDest.x - 102, safeDest.y + 20);
        }
        // Keep unused original Y reference tidy in case of partial tween
        void playerOrigY;
        void sulOrigY;

        this.pathTrail = [{ x: safeDest.x, y: safeDest.y }];
        gameStore.playerPos = { x: Math.round(safeDest.x), y: Math.round(safeDest.y) };
        const movedHorseSpots =
          this.wildHorses?.teleportOwnedHorsesNear(
            safeDest.x,
            safeDest.y,
            (hx, hy, roadPad = 24) => this.isPointOnRoad(hx, hy, roadPad)
          ) ?? [];
        for (const hs of movedHorseSpots) {
          spawnTeleportBurst(hs.x, hs.y - 28, 0xffe999, 0x98f5ce);
        }
        if (movedHorseSpots.length > 0) {
          void gameStore.saveNow();
        }
        this.encounterCooldown = 2.0;
        this.fastTraveling = false;
        this.cameras.main.centerOn(safeDest.x, safeDest.y);
        this.cameras.main.fadeIn(300, 240, 228, 196);

        // Arrival rune flash & starlight burst
        const arriveRune = this.add
          .image(safeDest.x, safeDest.y, 'veiled_rune_ring')
          .setTint(0xffe999)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.3, 0.6)
          .setAlpha(0.85)
          .setDepth(safeDest.y - 4);
        this.tweens.add({
          targets: arriveRune,
          scaleX: 1.9,
          scaleY: 0.85,
          angle: 120,
          alpha: 0,
          duration: 620,
          ease: 'Quad.easeOut',
          onComplete: () => arriveRune.destroy(),
        });
        spawnTeleportBurst(safeDest.x, safeDest.y - 32);
        this.updateForestAmbience(true);
        if (!this.sullivanBgmActive && !this.cozyHearthMode) {
          audioManager.playBgm(this.getOverworldBgmTrack());
        }

        const toast = this.add
          .text(safeDest.x, safeDest.y - 114, `✦ Path cast Wayfarer's Step → ${targetName} (-${FAST_TRAVEL_MP_COST} WP)`, {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '15px',
            color: '#fff6d6',
            backgroundColor: 'rgba(28, 22, 16, 0.9)',
            padding: { x: 12, y: 5 },
            stroke: '#120e0a',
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
          y: toast.y - 38,
          alpha: 0,
          delay: 3400,
          duration: 900,
          ease: 'Quad.easeIn',
          onComplete: () => toast.destroy(),
        });
      });
      };

      if (gameStore.mounted) {
        // Mounted fast travel: instant Wayfarer's Step without dismounting (consistent with Southern Road)
        gameStore.companion.mp = Math.max(0, gameStore.companion.mp - FAST_TRAVEL_MP_COST);
        gameStore.emitHudUpdate();
        audioManager.playSfx('arcane_teleport');
        const safeDest = this.findDryLandPosition(targetX, targetY);
        this.cameras.main.fadeOut(220, 12, 10, 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.player.setPosition(safeDest.x, safeDest.y);
          this.companion.setPosition(safeDest.x - 58, safeDest.y - 24);
          if (this.sullivanSprite && this.sullivanShadow) {
            this.sullivanSprite.setPosition(safeDest.x - 115, safeDest.y - 38);
            this.sullivanShadow.setPosition(safeDest.x - 115, safeDest.y - 40);
          }
          this.pathTrail = [{ x: safeDest.x, y: safeDest.y }];
          gameStore.playerPos = { x: Math.round(safeDest.x), y: Math.round(safeDest.y) };
          this.encounterCooldown = 2.0;
          this.fastTraveling = false;
          this.cameras.main.centerOn(safeDest.x, safeDest.y);
          this.cameras.main.fadeIn(260, 12, 10, 8);
          this.updateForestAmbience(true);
          if (!this.sullivanBgmActive && !this.cozyHearthMode) {
            audioManager.playBgm(this.getOverworldBgmTrack());
          }
          gameEvents.emit(
            'ui:show-toast',
            `✦ Path cast Wayfarer's Step → ${targetName} (-${FAST_TRAVEL_MP_COST} WP)`
          );
          void gameStore.saveNow();
        });
      } else {
        beginTeleportCast();
      }
    };

    const onGateOpened = () => {
      this.refreshStartingZoneGateVisual();
    };

    const onTriggerCrimsonDusk = () => {
      if (!gameStore.isStartingZoneGateOpen()) {
        gameStore.quest.completed = true;
        gameStore.quest.firstQuestTurnedIn = true;
        this.refreshStartingZoneGateVisual();
      }
      if (this.isInsideStartingZone(this.player.x, this.player.y)) {
        const outX = STARTING_ZONE_BOUNDS.wallX + 180;
        const outY = STARTING_ZONE_BOUNDS.gateY;
        this.player.setPosition(outX, outY);
        this.companion.setPosition(outX - 54, outY + 14);
        if (this.sullivanSprite && this.sullivanShadow) {
          this.sullivanSprite.setPosition(outX - 102, outY + 20);
          this.sullivanShadow.setPosition(outX - 102, outY + 18);
        }
        gameStore.playerPos = { x: outX, y: outY };
        this.cameras.main.centerOn(outX, outY);
      }
      this.enterCrimsonDusk();
    };

    const onEndCrimsonDusk = () => {
      this.exitCrimsonDusk(false);
    };

    const onTeleportBriarhollow = () => {
      const bx = BRIARHOLLOW_CENTER.x - 340;
      const by = 2000 - 120;
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(bx, by);
      this.companion.setPosition(bx - 54, by + 14);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(bx - 102, by + 20);
        this.sullivanShadow.setPosition(bx - 102, by + 18);
      }
      this.pathTrail = [{ x: bx, y: by }];
      gameStore.playerPos = { x: bx, y: by };
      this.cameras.main.centerOn(bx, by);
    };

    const onTeleportHauntedManor = () => {
      const mx = HAUNTED_MANOR_CENTER.x;
      const my = HAUNTED_MANOR_CENTER.y + 235;
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(mx, my);
      this.companion.setPosition(mx - 54, my + 16);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(mx + 54, my + 16);
        this.sullivanShadow.setPosition(mx + 54, my + 14);
      }
      this.pathTrail = [{ x: mx, y: my }];
      gameStore.playerPos = { x: mx, y: my };
      gameStore.revealMapAround(mx, my, 920);
      this.cameras.main.centerOn(mx, my - 90);
    };

    const onWhistleMounts = () => {
      this.whistleForMounts();
    };
    const onMountsChanged = () => {
      this.wildHorses?.buildHerd();
      this.syncMountedSprites();
      if (this.player) {
        this.applyCharacterFacing(
          this.player,
          true,
          this.playerFacing,
          false,
          0.36,
          false,
          Boolean(gameStore.mounted && this.brentMountSprite)
        );
      }
      if (this.companion) {
        this.applyCharacterFacing(
          this.companion,
          false,
          this.companionFacing,
          false,
          0.37,
          false,
          Boolean(gameStore.mounted && this.pathMountSprite)
        );
      }
      if (this.sullivanSprite) {
        this.applySullivanFacing(this.sullivanFacing, false, false, Boolean(gameStore.mounted && this.sullivanMountSprite));
      }
      audioManager.playBgm(this.getOverworldBgmTrack());
    };
    const onPlayCutscene = () => {
      if (this.scene.isActive() && gameStore.mounted) {
        this.dismountHorses(true, true);
      }
    };
    gameEvents.on('ui:play-cutscene', onPlayCutscene);
    gameEvents.on('ui:dialogue-state', onDialogueState);
    gameEvents.on('ui:open-journal', onOpenJournal);
    gameEvents.on('ui:open-banter', onOpenBanter);
    gameEvents.on('ui:make-campfire', onMakeCampfire);
    gameEvents.on('ui:whistle-mounts', onWhistleMounts);
    gameEvents.on('mounts:changed', onMountsChanged);
    const onUnstuck = () => {
      if (!this.player) return;
      let safe: { x: number; y: number } | null = null;
      for (let r = 24; r <= 360 && !safe; r += 28) {
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI * 2) / 16;
          const cx = this.player.x + Math.cos(ang) * r;
          const cy = this.player.y + Math.sin(ang) * r;
          if (
            isInsideWorldBounds(cx, cy, 85) &&
            !this.isBlockedByTerrain(cx, cy) &&
            !this.isBlockedByWater(cx, cy, 32, false) &&
            !this.isBlockedBySolidProps(cx, cy, 24)
          ) {
            safe = { x: cx, y: cy };
            break;
          }
        }
      }
      if (!safe) {
        const roadPts = this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS;
        let best = roadPts[0] ?? { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y + 120 };
        let bestD = Infinity;
        for (const pt of roadPts) {
          const d = Math.hypot(pt.x - this.player.x, pt.y - this.player.y);
          if (d < bestD) {
            bestD = d;
            best = pt;
          }
        }
        safe = { x: best.x, y: best.y };
      }
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker?.setVisible(false);
      this.player.setPosition(safe.x, safe.y).setDepth(safe.y);
      this.playerShadow?.setPosition(safe.x, safe.y - 2).setDepth(safe.y - 1);
      this.companion?.setPosition(safe.x - 42, safe.y + 12).setDepth(safe.y + 12);
      this.companionShadow?.setPosition(safe.x - 42, safe.y + 10).setDepth(safe.y + 11);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(safe.x + 42, safe.y + 12).setDepth(safe.y + 12);
        this.sullivanShadow.setPosition(safe.x + 42, safe.y + 10).setDepth(safe.y + 11);
      }
      this.pathTrail = [{ x: safe.x, y: safe.y }];
      gameStore.playerPos = { x: Math.round(safe.x), y: Math.round(safe.y) };
      const toast = this.add
        .text(safe.x, safe.y - 108, 'Moved to nearest safe spot', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#fff6d6',
          backgroundColor: 'rgba(28, 22, 16, 0.9)',
          padding: { x: 12, y: 5 },
          stroke: '#120e0a',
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
        y: toast.y - 36,
        alpha: 0,
        delay: 2600,
        duration: 850,
        ease: 'Quad.easeIn',
        onComplete: () => toast.destroy(),
      });
    };

    const onStartArenaChallenge = (payload?: { challengeId?: string }) => {
      if (!this.scene.isActive() || this.transitioningToBattle) return;
      const ch = ARENA_CHALLENGES.find((c) => c.id === payload?.challengeId);
      if (!ch) return;
      this.transitioningToBattle = true;
      audioManager.playSfx('encounter');
      const returnPos = {
        x: TRAINING_ARENA_POS.x + 128,
        y: TRAINING_ARENA_POS.y + 112,
      };
      gameStore.playerPos = { ...returnPos };
      gameStore.screen = 'battle';
      this.scene.start('BattleScene', {
        enemyKind: ch.enemyKind,
        arenaChallengeId: ch.id,
        arenaReturnPos: returnPos,
      });
    };

    gameEvents.on('ui:fast-travel', onFastTravel);
    gameEvents.on('arena:start-challenge', onStartArenaChallenge);
    gameEvents.on('world:gate-opened', onGateOpened);
    gameEvents.on('ui:unstuck-player', onUnstuck);
    gameEvents.on('debug:start-battle', onForceBattle);
    gameEvents.on('debug:sullivan-joined', onSullivanJoined);
    gameEvents.on('debug:teleport-morwen', onTeleportMorwen);
    gameEvents.on('debug:teleport-secret-boss', onTeleportSecretBoss);
    gameEvents.on('debug:trigger-crimson-dusk', onTriggerCrimsonDusk);
    gameEvents.on('debug:end-crimson-dusk', onEndCrimsonDusk);
    gameEvents.on('debug:teleport-briarhollow', onTeleportBriarhollow);
    gameEvents.on('debug:teleport-haunted-manor', onTeleportHauntedManor);

    this.events.once('shutdown', () => {
      gameEvents.off('ui:play-cutscene', onPlayCutscene);
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:open-journal', onOpenJournal);
      gameEvents.off('ui:open-banter', onOpenBanter);
      gameEvents.off('ui:make-campfire', onMakeCampfire);
      gameEvents.off('ui:whistle-mounts', onWhistleMounts);
      gameEvents.off('mounts:changed', onMountsChanged);
      gameEvents.off('ui:fast-travel', onFastTravel);
      gameEvents.off('arena:start-challenge', onStartArenaChallenge);
      gameEvents.off('world:gate-opened', onGateOpened);
      gameEvents.off('ui:unstuck-player', onUnstuck);
      gameEvents.off('debug:start-battle', onForceBattle);
      gameEvents.off('debug:sullivan-joined', onSullivanJoined);
      gameEvents.off('debug:teleport-morwen', onTeleportMorwen);
      gameEvents.off('debug:teleport-secret-boss', onTeleportSecretBoss);
      gameEvents.off('debug:trigger-crimson-dusk', onTriggerCrimsonDusk);
      gameEvents.off('debug:end-crimson-dusk', onEndCrimsonDusk);
      gameEvents.off('debug:teleport-briarhollow', onTeleportBriarhollow);
      gameEvents.off('debug:teleport-haunted-manor', onTeleportHauntedManor);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      this.livingWorld?.destroy();
      this.livingWorld = null;
      this.wildHorses?.destroy();
      this.wildHorses = null;
      this.brentMountSprite?.destroy();
      this.brentMountSprite = null;
      this.pathMountSprite?.destroy();
      this.pathMountSprite = null;
      this.sullivanMountSprite?.destroy();
      this.sullivanMountSprite = null;
      audioManager.setForestDensity(0, false);
      audioManager.setEasternWildsBlend(0);
      audioManager.setHauntedManorMode(false);
    });

    this.inBriarhollowAudioZone = Boolean(
      this.player &&
        this.player.x >= BRIARHOLLOW_CENTER.x - 1120 &&
        this.player.x <= BRIARHOLLOW_CENTER.x + 1320 &&
        this.player.y >= BRIARHOLLOW_CENTER.y - 1040 &&
        this.player.y <= BRIARHOLLOW_CENTER.y + 1020
    );
    this.inEasternWildsAudioZone = Boolean(this.player && this.player.x >= EASTERN_GATE_X);
    this.updateForestAmbience(true);
    audioManager.playBgm(this.getOverworldBgmTrack());
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();
    gameStore.emitCrimsonDuskHud();

    if (OverworldScene.pendingChaseRescueReward) {
      OverworldScene.pendingChaseRescueReward = false;
      const rescued = OverworldScene.pendingChaseRescueProfile;
      OverworldScene.pendingChaseRescueProfile = null;
      if (!this.returnedFromFlee) {
        this.time.delayedCall(380, () => {
          if (this.dialogueOpen || this.transitioningToBattle) return;
          const coin = 35;
          gameStore.stats.coin += coin;
          gameStore.stats.potions += 1;
          gameStore.emitHudUpdate();
          audioManager.playSfx('heal');
          audioManager.playSfx(rescued?.voiceGender === 'female' ? 'thank_you_female' : 'thank_you_male');
          const speaker = rescued ? `${rescued.name} • ${rescued.roleTitle}` : 'Peddler Finnegan • Grateful Traveler';
          const portrait = rescued?.portrait ?? 'traveler';
          const thankBody =
            rescued?.thankBody ??
            '"Oh, bless your steel and your quick boots! That monster sprang straight out of the heather and chased me half a mile! I\'d have lost my pack—and my hide—if you hadn\'t stepped in.\n\n' +
              'Please, take these coins and a spare draught from my satchel—it\'s the least I owe you!"';
          const farewellLabel = rescued?.farewellLabel ?? 'Safe Travels, Finnegan!';
          gameEvents.emit('ui:show-dialogue', {
            speaker,
            portrait,
            speakerTone: 'brent',
            suppressGreeting: true,
            body: `${thankBody}\n\n✦ Gratitude Reward: +${coin} Coin & +1 Traveler's Cordial!`,
            actions: [
              {
                label: farewellLabel,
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

    // Post-battle town-border Llew duel handoff: defeated brother sulks and leads into the next brother's fight (with option to heal/prepare first)
    const llewAnyDefeated =
      gameStore.quest.hawkeDefeated || gameStore.quest.orionDefeated || gameStore.quest.pembertonDefeated;
    if (
      (gameStore.seenStoryBeats.has('llew_brothers_clash') || llewAnyDefeated) &&
      !gameStore.seenStoryBeats.has('llew_roadblock_retreated') &&
      !gameStore.quest.llewAmbushCleared
    ) {
      if (llewAnyDefeated && !gameStore.seenStoryBeats.has('llew_brothers_clash')) {
        gameStore.seenStoryBeats.add('llew_brothers_clash');
      }
      const q = gameStore.quest;
      const lv = Math.max(1, Math.min(20, gameStore.stats.level));
      if (q.hawkeDefeated && !q.orionDefeated && !q.pembertonDefeated && !gameStore.seenStoryBeats.has('llew_post_first_hawke')) {
        gameStore.seenStoryBeats.add('llew_post_first_hawke');
        void gameStore.saveNow();
        this.time.delayedCall(380, () => {
          if (this.dialogueOpen || this.transitioningToBattle) return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke & Orion Llew',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Hawke leans on his broadsword, scowling at the scuffed cobbles with bruised pride.\n\n' +
              '"Tch... lucky footwork, Brent. My boots slipped on the damp moss—that\'s the only reason you tagged me."\n\n' +
              'Orion steps forward with a loud scoff, heaving his iron battleaxe off his shoulder: "Quit making excuses, Hawke, and get back in line! Move aside—let a real heavy hitter show Branwen what House Llew can do!"',
            actions: [
              {
                label: `Duel Orion Llew (Battleaxe • Lv. ${lv})`,
                primary: true,
                onClick: () => this.confirmLlewDuel('orion', 'Orion Llew'),
              },
              {
                label: 'Step Back & Heal / Prepare',
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        });
      } else if (q.orionDefeated && !q.hawkeDefeated && !q.pembertonDefeated && !gameStore.seenStoryBeats.has('llew_post_first_orion')) {
        gameStore.seenStoryBeats.add('llew_post_first_orion');
        void gameStore.saveNow();
        this.time.delayedCall(380, () => {
          if (this.dialogueOpen || this.transitioningToBattle) return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Orion & Hawke Llew',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              'Orion plants the butt of his iron battleaxe in the mud, muttering darkly as he rubs his bruised shoulder.\n\n' +
              '"Gah... cheap ward tricks! Pem didn\'t tell me the rookie was gonna dance around like a startled rabbit instead of trading proper blows!"\n\n' +
              'Hawke steps past his sulking brother with a wry smirk, lifting his oversized broadsword: "Honestly, Orion, watching you swing at empty air was painful. Step back before you embarrass us further—my turn, Brent."',
            actions: [
              {
                label: `Duel Hawke Llew (Broadsword • Lv. ${lv})`,
                primary: true,
                onClick: () => this.confirmLlewDuel('hawke', 'Hawke Llew'),
              },
              {
                label: 'Step Back & Heal / Prepare',
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        });
      } else if (q.hawkeDefeated && q.orionDefeated && !q.pembertonDefeated && !gameStore.seenStoryBeats.has('llew_post_second_pemberton')) {
        gameStore.seenStoryBeats.add('llew_post_second_pemberton');
        void gameStore.saveNow();
        this.time.delayedCall(380, () => {
          if (this.dialogueOpen || this.transitioningToBattle) return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton Llew',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'Behind him, Hawke and Orion trade muttered excuses while catching their breath. Pemberton pinches the bridge of his nose in aristocratic exasperation, then draws both silver rapiers with a crisp metallic ring.\n\n' +
              '"Useless, the both of you. If you want a novice put in his place, you must do it yourself. Step up, Branwen—let us see how long you last against the eldest of House Llew."',
            actions: [
              {
                label: `Duel Pemberton Llew (Dual Rapiers • Lv. ${lv})`,
                primary: true,
                onClick: () => this.confirmLlewDuel('pemberton', 'Pemberton Llew'),
              },
              {
                label: 'Step Back & Heal / Prepare',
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

    // Auto-start "Deep Investigation" if all three rival brothers have already been defeated and retreated
    if (
      gameStore.isLlewBrothersQuestComplete() &&
      gameStore.seenStoryBeats.has('llew_roadblock_retreated') &&
      !gameStore.quest.easternGateUnlocked &&
      !gameStore.quest.sullivanJoined &&
      (gameStore.quest.deepInvestigationStage ?? 0) === 0
    ) {
      this.time.delayedCall(420, () => {
        if (!this.dialogueOpen && !this.transitioningToBattle) {
          this.startDeepInvestigationQuest();
        }
      });
    }

    // Home and Hearth: Morning wake-up outside Briarhollow Inn after the cozy hearth feast rest
    if (
      gameStore.seenStoryBeats.has('home_hearth_morning_pending') &&
      !gameStore.seenStoryBeats.has('home_hearth_morning_wake')
    ) {
      gameStore.seenStoryBeats.add('home_hearth_morning_wake');
      if (gameStore.crimsonDuskActive) {
        this.exitCrimsonDusk(true);
      }
      gameStore.restAtShrine();
      void gameStore.saveNow();
      this.notifyStoryEventTriggered(26);
      this.time.delayedCall(420, () => {
        if (this.dialogueOpen || this.transitioningToBattle) return;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Brent Branwen • Briarhollow Morning',
          portrait: 'brent',
          speakerTone: 'brent',
          body:
            'Crisp morning sunlight filters over the thatched roofs outside Briarhollow Inn as Brent steps onto the cobbles, stretching his shoulders with fresh energy.\n\n' +
            '"Now THAT was a real night\'s sleep! Sullivan, listen—Path and I talked it over, and I\'m ready whenever you are. Let\'s head up to Whispering Ridge and help look for Morwen."',
          actions: [
            {
              label: 'Continue (Path)',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Path • Briarhollow Morning',
                  portrait: 'path',
                  speakerTone: 'path',
                  body:
                    'Path steps into the warm morning air beside Brent, smiling gently as he adjusts his sage cloak and oak staff.\n\n' +
                    '"Count me in completely, Sullivan. You stood beside us in the Fog-Crowned Sanctum—now let us stand beside you. We\'re ready and willing to help search for Morwen and find a cure for the Hollowing together."',
                  actions: [
                    {
                      label: 'Continue (Sullivan)',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:show-dialogue', {
                          speaker: 'Sullivan • Briarhollow Morning',
                          portrait: 'sullivan',
                          speakerTone: 'sullivan',
                          body:
                            'Sullivan pauses beneath the bright morning eaves of Briarhollow Inn, a quiet, deeply grateful smile touching his expression.\n\n' +
                            '"Thank you—both of you. Knowing Morwen still waits beneath the lantern on Whispering Ridge gives me more hope than I have dared to feel in years. Whenever the party is ready, the northern ridge trail awaits."',
                          actions: [
                            {
                              label: 'Set Out Together',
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

    // Spawn the single currently active Sign of Morwen (or final reunion overlook) in the northern hills
    this.refreshActiveMorwenClueMarker();
    // Spawn Pemberton's noble carriage beside the main road east of Briarhollow once Mercy Mission begins
    this.refreshMercyMissionCarriage();

    // Post-battle story progression: Northern Road Ambush parting -> Llew Ambush -> Sullivan Joins -> Fog-Crowned Reaver
    const postSouthRoadOrNick =
      gameStore.isNickActiveInParty() ||
      gameStore.seenStoryBeats.has('sullivan_joined') ||
      gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done') ||
      gameStore.seenStoryBeats.has('southern_road_arrived_intro') ||
      gameStore.seenStoryBeats.has('southern_road_unlocked');
    if (
      !postSouthRoadOrNick &&
      gameStore.isLlewBrothersQuestComplete() &&
      gameStore.defeatedSpawnIds.has('northern_road_ambush') &&
      !gameStore.seenStoryBeats.has('sullivan_temporary_parting') &&
      !gameStore.quest.sullivanJoined
    ) {
      this.ambushPartingPending = true;
      this.encounterCooldown = Math.max(this.encounterCooldown, 2.5);
      this.spawnAmbushRoadSullivan();
      const tryPlayParting = () => {
        if (!this.scene.isActive() || this.transitioningToBattle) {
          this.ambushPartingPending = false;
          return;
        }
        if (this.dialogueOpen) {
          this.time.delayedCall(250, tryPlayParting);
          return;
        }
        this.ambushPartingPending = false;
        this.playStoryBeat(STORY_BEATS.sullivan_temporary_parting);
      };
      this.time.delayedCall(450, tryPlayParting);
    } else if (!postSouthRoadOrNick && gameStore.quest.llewAmbushCleared && !gameStore.quest.sullivanJoined) {
      this.positionPartyAtStandingStonesTalk();
      this.time.delayedCall(450, () => {
        if (!this.dialogueOpen && !this.transitioningToBattle) {
          this.positionPartyAtStandingStonesTalk();
          this.playStoryBeat(STORY_BEATS.sullivan_joined);
        }
      });
    } else if (
      ENABLE_AMBIENT_STORY_POPUPS &&
      gameStore.quest.reaverSlain &&
      gameStore.quest.sullivanJoined &&
      !gameStore.seenStoryBeats.has('morwen_curse_quest_hook')
    ) {
      gameStore.quest.morwenCurseQuestStage = 1;
      void gameStore.saveNow();
      this.time.delayedCall(520, () => {
        if (!this.dialogueOpen && !this.transitioningToBattle) {
          this.playStoryBeat(STORY_BEATS.morwen_curse_quest_hook);
        }
      });
    } else if (!gameStore.seenStoryBeats.has('opening_intro') && gameStore.battlesWon === 0) {
      gameStore.seenStoryBeats.add('opening_intro');
      void gameStore.saveNow();
      this.time.delayedCall(260, () => {
        if (!this.dialogueOpen && !this.transitioningToBattle) {
          gameEvents.emit('ui:play-cutscene', { panels: INTRO_CUTSCENE_PANELS });
        }
      });
    }
  }

  private updateCameraZoom(): void {
    const minDim = Math.min(this.scale.width, this.scale.height);
    const zoom = minDim < 560 ? 0.86 : 1.0;
    this.cameras.main.setZoom(zoom);
    this.resizeCrimsonDuskOverlay();
  }

  private sampleWorldCatmullRom(
    pts: Array<{ x: number; y: number }>,
    subdivisions = 12
  ): Array<{ x: number; y: number }> {
    const out: Array<{ x: number; y: number }> = [];
    if (pts.length < 2) return pts.slice();
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const steps = i === pts.length - 2 ? subdivisions + 1 : subdivisions;
      for (let s = 0; s < steps; s++) {
        const t = s / subdivisions;
        const t2 = t * t;
        const t3 = t2 * t;
        const x =
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y =
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        out.push({ x, y });
      }
    }
    return out;
  }

  private buildWindingRoad(): void {
    this.mainRoadSplineWorld = this.sampleWorldCatmullRom(ROAD_WAYPOINTS, 12);
    this.southCobbleRoadSplineWorld = this.sampleWorldCatmullRom(SOUTH_CROSSROADS_COBBLE_ROAD, 12);
    this.branchRoadSplinesWorld = BRANCH_ROADS.map((branch) => this.sampleWorldCatmullRom(branch, 12));

    const numChunks = 3;
    const chunkWorldW = WORLD_WIDTH / numChunks;
    const roadW = 2560;
    const roadH = 1760;
    const scaleX = roadW / chunkWorldW;
    const scaleY = roadH / WORLD_SPAN_Y;
    const toRoadY = (wy: number): number => (wy - WORLD_MIN_Y) * scaleY;
    const k = roadW / 4080;

    const cobbleKey = this.textures.exists('cobble_road_tile') ? 'cobble_road_tile' : 'road_tile';
    const dirtKey = this.textures.exists('dirt_trail_tile') ? 'dirt_trail_tile' : 'road_tile';
    const cobbleImg = this.textures.get(cobbleKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const dirtImg = this.textures.get(dirtKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;

    const hash = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const sampleSpline = (
      pts: Array<{ x: number; y: number }>,
      stepPx = 8
    ): Array<{ x: number; y: number; nx: number; ny: number; dist: number }> => {
      const scaled = pts.map((p) => ({ x: p.x * scaleX, y: toRoadY(p.y) }));
      const raw: Array<{ x: number; y: number }> = [];
      if (scaled.length < 2) return [];
      const tension = 0.35;
      for (let i = 0; i < scaled.length - 1; i++) {
        const p0 = scaled[Math.max(0, i - 1)];
        const p1 = scaled[i];
        const p2 = scaled[i + 1];
        const p3 = scaled[Math.min(scaled.length - 1, i + 2)];
        const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const steps = Math.max(4, Math.ceil(segLen / stepPx));
        for (let s = 0; s < steps; s++) {
          const t = s / steps;
          const t2 = t * t;
          const t3 = t2 * t;
          const m1x = (p2.x - p0.x) * tension;
          const m1y = (p2.y - p0.y) * tension;
          const m2x = (p3.x - p1.x) * tension;
          const m2y = (p3.y - p1.y) * tension;
          const h00 = 2 * t3 - 3 * t2 + 1;
          const h10 = t3 - 2 * t2 + t;
          const h01 = -2 * t3 + 3 * t2;
          const h11 = t3 - t2;
          raw.push({
            x: h00 * p1.x + h10 * m1x + h01 * p2.x + h11 * m2x,
            y: h00 * p1.y + h10 * m1y + h01 * p2.y + h11 * m2y,
          });
        }
      }
      raw.push(scaled[scaled.length - 1]);

      const out: Array<{ x: number; y: number; nx: number; ny: number; dist: number }> = [];
      let accumDist = 0;
      for (let i = 0; i < raw.length; i++) {
        if (i > 0) {
          accumDist += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y);
        }
        const prev = raw[Math.max(0, i - 1)];
        const next = raw[Math.min(raw.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        out.push({
          x: raw[i].x,
          y: raw[i].y,
          nx: -dy / len,
          ny: dx / len,
          dist: accumDist,
        });
      }
      return out;
    };

    const strokeSamples = (
      targetCtx: CanvasRenderingContext2D,
      samples: Array<{ x: number; y: number }>,
      width: number
    ) => {
      if (samples.length < 2) return;
      targetCtx.lineWidth = width;
      targetCtx.beginPath();
      targetCtx.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) {
        targetCtx.lineTo(samples[i].x, samples[i].y);
      }
      targetCtx.stroke();
    };

    const makePattern = (
      targetCtx: CanvasRenderingContext2D,
      img: HTMLImageElement | HTMLCanvasElement,
      tileSize: number
    ): CanvasPattern | null => {
      const patCanvas = document.createElement('canvas');
      patCanvas.width = tileSize;
      patCanvas.height = tileSize;
      const pctx = patCanvas.getContext('2d');
      if (!pctx) return null;
      pctx.drawImage(img, 0, 0, tileSize, tileSize);
      return targetCtx.createPattern(patCanvas, 'repeat');
    };

    const needsBuild = Array.from({ length: numChunks }, (_, idx) => `watercolor_road_overlay_v6_${idx}`).some(
      (kName) => !this.textures.exists(kName)
    );

    if (needsBuild) {
      const mainSamples = sampleSpline(ROAD_WAYPOINTS, 7 * k);
      const southCobbleSamples = sampleSpline(SOUTH_CROSSROADS_COBBLE_ROAD, 7 * k);
      const cobbleSampleSets = [mainSamples, southCobbleSamples];
      const branchSampleSets = BRANCH_ROADS.map((branch) => sampleSpline(branch, 7 * k));

      const junctionPts: Array<{ x: number; y: number }> = [];
      if (SOUTH_CROSSROADS_COBBLE_ROAD.length > 0) {
        junctionPts.push({
          x: SOUTH_CROSSROADS_COBBLE_ROAD[0].x * scaleX,
          y: toRoadY(SOUTH_CROSSROADS_COBBLE_ROAD[0].y),
        });
      }
      for (const branch of BRANCH_ROADS) {
        if (branch.length > 0) {
          junctionPts.push({ x: branch[0].x * scaleX, y: toRoadY(branch[0].y) });
          junctionPts.push({
            x: branch[branch.length - 1].x * scaleX,
            y: toRoadY(branch[branch.length - 1].y),
          });
        }
      }
      const isNearJunction = (x: number, y: number, radius = 38 * k): boolean =>
        junctionPts.some((j) => Math.hypot(x - j.x, y - j.y) < radius);

      const branchClearings = [
        { x: 880, y: 1820, rx: 58 * k, ry: 46 * k, rot: 0.1 },
        { x: 20700, y: 2820, rx: 62 * k, ry: 48 * k, rot: -0.1 },
        { x: NPC_LOCATIONS.nickWagon.x, y: NPC_LOCATIONS.nickWagon.y + 8, rx: 72 * k, ry: 56 * k, rot: -0.06 },
        { x: GRAVEYARD_BOUNDS.centerX - 180, y: GRAVEYARD_BOUNDS.y, rx: 46 * k, ry: 36 * k, rot: 0.12 },
      ];

      const mainClearings = [
        { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y, rx: 108 * k, ry: 74 * k, rot: -0.12 },
        { x: STANDING_STONES_CENTER.x, y: STANDING_STONES_CENTER.y, rx: 82 * k, ry: 60 * k, rot: 0.2 },
      ];

      const isInsideMainClearing = (px: number, py: number, pad = 6 * k): boolean =>
        mainClearings.some((c) => {
          const dx = px - c.x * scaleX;
          const dy = py - toRoadY(c.y);
          const cos = Math.cos(-c.rot);
          const sin = Math.sin(-c.rot);
          const lx = dx * cos - dy * sin;
          const ly = dx * sin + dy * cos;
          const rx = Math.max(1, c.rx - pad);
          const ry = Math.max(1, c.ry - pad);
          return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) < 1;
        });

      const branchCanvas = document.createElement('canvas');
      branchCanvas.width = roadW;
      branchCanvas.height = roadH;
      const bCtx = branchCanvas.getContext('2d');

      const mainCanvas = document.createElement('canvas');
      mainCanvas.width = roadW;
      mainCanvas.height = roadH;
      const mCtx = mainCanvas.getContext('2d');

      const dirtPattern = bCtx ? makePattern(bCtx, dirtImg, Math.round(112 * k)) : null;
      const cobblePattern = mCtx ? makePattern(mCtx, cobbleImg, Math.round(96 * k)) : null;

      for (let chunkIdx = 0; chunkIdx < numChunks; chunkIdx++) {
        const texKey = `watercolor_road_overlay_v6_${chunkIdx}`;
        if (this.textures.exists(texKey)) continue;

        const roadTex = this.textures.createCanvas(texKey, roadW, roadH);
        if (!roadTex || !bCtx || !mCtx) continue;
        const ctx = roadTex.getContext();
        const offsetX = chunkIdx * roadW;

        // =========================================================================
        // LAYER 1: BRANCHING WAGON TRAILS & DIRT FOOTPATHS
        // =========================================================================
        bCtx.clearRect(0, 0, roadW, roadH);
        bCtx.save();
        bCtx.translate(-offsetX, 0);

        // 1a. Packed-earth trail mask + side clearings
        bCtx.save();
        bCtx.lineCap = 'round';
        bCtx.lineJoin = 'round';
        bCtx.filter = 'blur(2px)';
        bCtx.strokeStyle = 'rgba(255,255,255,1)';
        bCtx.fillStyle = 'rgba(255,255,255,1)';
        for (const samples of branchSampleSets) {
          strokeSamples(bCtx, samples, 36 * k);
        }
        for (const c of branchClearings) {
          bCtx.beginPath();
          bCtx.ellipse(c.x * scaleX, toRoadY(c.y), c.rx, c.ry, c.rot, 0, Math.PI * 2);
          bCtx.fill();
        }
        bCtx.restore();

        // 1b. Fill masked wagon trails with seamless watercolor packed dirt
        bCtx.save();
        bCtx.globalCompositeOperation = 'source-in';
        if (dirtPattern) {
          bCtx.fillStyle = dirtPattern;
          bCtx.fillRect(offsetX, 0, roadW, roadH);
        }
        bCtx.restore();

        // 1c. Warm earthy ochre-umber watercolor glaze & wagon wheel ruts
        bCtx.save();
        bCtx.globalCompositeOperation = 'source-atop';
        bCtx.fillStyle = 'rgba(138, 96, 52, 0.24)';
        bCtx.fillRect(offsetX, 0, roadW, roadH);

        bCtx.lineCap = 'round';
        bCtx.lineJoin = 'round';
        branchSampleSets.forEach((samples, bIdx) => {
          bCtx.strokeStyle = 'rgba(132, 138, 86, 0.28)';
          strokeSamples(bCtx, samples, 8 * k);

          for (const side of [-1, 1]) {
            const rutOffset = side * 7.8 * k;
            bCtx.strokeStyle = 'rgba(78, 50, 26, 0.44)';
            bCtx.lineWidth = 4.4 * k;
            bCtx.beginPath();
            samples.forEach((pt, idx) => {
              const wobble = (hash(bIdx * 97 + idx * 0.65 + side * 31) - 0.5) * 1.9 * k;
              const rx = pt.x + pt.nx * (rutOffset + wobble);
              const ry = pt.y + pt.ny * (rutOffset + wobble);
              if (idx === 0) bCtx.moveTo(rx, ry);
              else bCtx.lineTo(rx, ry);
            });
            bCtx.stroke();

            bCtx.strokeStyle = 'rgba(58, 38, 20, 0.46)';
            bCtx.lineWidth = 1.0;
            let penDown = false;
            bCtx.beginPath();
            samples.forEach((pt, idx) => {
              const gapWave = Math.sin(pt.dist * (0.09 / k) + bIdx * 2.1 + side * 1.7);
              const wobble = (hash(bIdx * 131 + idx * 0.7 + side * 19) - 0.5) * 1.4 * k;
              const rx = pt.x + pt.nx * (rutOffset + wobble);
              const ry = pt.y + pt.ny * (rutOffset + wobble);
              if (gapWave > -0.45) {
                if (!penDown) {
                  bCtx.moveTo(rx, ry);
                  penDown = true;
                } else {
                  bCtx.lineTo(rx, ry);
                }
              } else {
                penDown = false;
              }
            });
            bCtx.stroke();
          }
        });
        bCtx.restore();

        // 1e. Soft warm sepia watercolor edge shadow beneath dirt trails
        bCtx.save();
        bCtx.globalCompositeOperation = 'destination-over';
        bCtx.lineCap = 'round';
        bCtx.lineJoin = 'round';
        bCtx.strokeStyle = 'rgba(74, 54, 34, 0.24)';
        for (const samples of branchSampleSets) {
          strokeSamples(bCtx, samples, 46 * k);
        }
        bCtx.fillStyle = 'rgba(74, 54, 34, 0.22)';
        for (const c of branchClearings) {
          bCtx.beginPath();
          bCtx.ellipse(c.x * scaleX, toRoadY(c.y), c.rx + 7 * k, c.ry + 6 * k, c.rot, 0, Math.PI * 2);
          bCtx.fill();
        }
        bCtx.restore();

        // 1f. Delicate broken hand-inked verge strokes along wagon trail borders
        bCtx.save();
        bCtx.lineCap = 'round';
        branchSampleSets.forEach((samples, bIdx) => {
          for (const side of [-1, 1]) {
            bCtx.strokeStyle = 'rgba(66, 48, 30, 0.42)';
            bCtx.lineWidth = 1.0;
            let penDown = false;
            bCtx.beginPath();
            samples.forEach((pt, idx) => {
              const dash = Math.sin(pt.dist * (0.11 / k) + bIdx * 3.7 + side * 2.4);
              const jitter = (hash(bIdx * 59 + idx + side * 13) - 0.5) * 2.4 * k;
              const ex = pt.x + pt.nx * (side * 17 * k + jitter);
              const ey = pt.y + pt.ny * (side * 17 * k + jitter);
              if (dash > -0.15) {
                if (!penDown) {
                  bCtx.moveTo(ex, ey);
                  penDown = true;
                } else {
                  bCtx.lineTo(ex, ey);
                }
              } else {
                penDown = false;
              }
            });
            bCtx.stroke();
          }
        });
        bCtx.restore();
        bCtx.restore(); // undo translate(-offsetX, 0)

        // =========================================================================
        // LAYER 2: SOFTER, WEATHERED COBBLESTONE HIGHWAY (faded gently into grass)
        // =========================================================================
        mCtx.clearRect(0, 0, roadW, roadH);
        mCtx.save();
        mCtx.translate(-offsetX, 0);

        const startLoopCx = 500 * scaleX;
        const startLoopCy = toRoadY(3810);
        const startLoopRx = 180 * scaleX;
        const startLoopRy = 140 * scaleY;
        const strokeStartLoop = (targetCtx: CanvasRenderingContext2D, width: number) => {
          targetCtx.lineWidth = width;
          targetCtx.beginPath();
          targetCtx.ellipse(startLoopCx, startLoopCy, startLoopRx, startLoopRy, 0, 0, Math.PI * 2);
          targetCtx.stroke();
        };

        // 2a. Softly feathered mask so cobblestone edges melt naturally into meadow grass
        mCtx.save();
        mCtx.lineCap = 'round';
        mCtx.lineJoin = 'round';
        mCtx.filter = 'blur(3.5px)';
        mCtx.strokeStyle = 'rgba(255,255,255,0.86)';
        mCtx.fillStyle = 'rgba(255,255,255,0.88)';
        for (const samples of cobbleSampleSets) {
          strokeSamples(mCtx, samples, 54 * k);
        }
        strokeStartLoop(mCtx, 46 * k);
        for (const c of mainClearings) {
          mCtx.beginPath();
          mCtx.ellipse(c.x * scaleX, toRoadY(c.y), c.rx, c.ry, c.rot, 0, Math.PI * 2);
          mCtx.fill();
        }
        mCtx.restore();

        // 2b. Fill with softer weathered cobblestones so grass faintly shows through
        mCtx.save();
        mCtx.globalCompositeOperation = 'source-in';
        mCtx.globalAlpha = 0.66;
        if (cobblePattern) {
          mCtx.fillStyle = cobblePattern;
          mCtx.fillRect(offsetX, 0, roadW, roadH);
        }
        mCtx.restore();

        // 2c. Soft mossy-meadow & parchment watercolor glaze blending stones into terrain
        mCtx.save();
        mCtx.globalCompositeOperation = 'source-atop';
        mCtx.lineCap = 'round';
        mCtx.lineJoin = 'round';
        mCtx.fillStyle = 'rgba(154, 162, 126, 0.24)';
        mCtx.fillRect(offsetX, 0, roadW, roadH);
        mCtx.strokeStyle = 'rgba(92, 82, 58, 0.12)';
        for (const samples of cobbleSampleSets) {
          strokeSamples(mCtx, samples, 54 * k);
        }
        strokeStartLoop(mCtx, 46 * k);
        mCtx.strokeStyle = 'rgba(244, 234, 208, 0.16)';
        for (const samples of cobbleSampleSets) {
          strokeSamples(mCtx, samples, 24 * k);
        }
        strokeStartLoop(mCtx, 20 * k);
        mCtx.restore();

        // 2d. Gentle feathered mossy-earth verge wash
        mCtx.save();
        mCtx.globalCompositeOperation = 'destination-over';
        mCtx.lineCap = 'round';
        mCtx.lineJoin = 'round';
        mCtx.strokeStyle = 'rgba(84, 76, 54, 0.18)';
        for (const samples of cobbleSampleSets) {
          strokeSamples(mCtx, samples, 68 * k);
        }
        strokeStartLoop(mCtx, 60 * k);
        mCtx.fillStyle = 'rgba(84, 76, 54, 0.15)';
        for (const c of mainClearings) {
          mCtx.beginPath();
          mCtx.ellipse(c.x * scaleX, toRoadY(c.y), c.rx + 10 * k, c.ry + 8 * k, c.rot, 0, Math.PI * 2);
          mCtx.fill();
        }
        mCtx.restore();

        // 2e. Subtle, partially overgrown curbstones & delicate faded ink contour
        mCtx.save();
        const curbColors = ['#cfc5ab', '#c4b89e', '#b9b29a', '#c9be9f', '#b4ac96'];
        const curbSpacing = 17.5 * k;
        for (const samples of cobbleSampleSets) {
          for (const side of [-1, 1]) {
            let nextCurbDist = (side === -1 ? 4 : 11) * k;
            let curbIdx = 0;

            mCtx.strokeStyle = 'rgba(72, 58, 42, 0.22)';
            mCtx.lineWidth = 0.9;
            mCtx.lineCap = 'round';
            let penDown = false;
            mCtx.beginPath();
            for (let i = 0; i < samples.length; i++) {
              const pt = samples[i];
              if (pt.x < offsetX - 60 || pt.x > offsetX + roadW + 60) {
                penDown = false;
                continue;
              }
              const edgeX = pt.x + pt.nx * (side * 27.5 * k);
              const edgeY = pt.y + pt.ny * (side * 27.5 * k);
              const skip = isNearJunction(edgeX, edgeY, 40 * k) || isInsideMainClearing(edgeX, edgeY, 4 * k);
              const dash = Math.sin(pt.dist * (0.08 / k) + side * 1.9);
              if (!skip && dash > -0.35) {
                if (!penDown) {
                  mCtx.moveTo(edgeX, edgeY);
                  penDown = true;
                } else {
                  mCtx.lineTo(edgeX, edgeY);
                }
              } else {
                penDown = false;
              }
            }
            mCtx.stroke();

            for (let i = 1; i < samples.length - 1; i++) {
              const pt = samples[i];
              if (pt.dist < nextCurbDist) continue;
              nextCurbDist = pt.dist + curbSpacing + (hash(curbIdx * 17 + side * 41) - 0.5) * 6 * k;
              curbIdx++;
              if (pt.x < offsetX - 40 || pt.x > offsetX + roadW + 40) continue;

              const cx = pt.x + pt.nx * (side * 25.5 * k);
              const cy = pt.y + pt.ny * (side * 25.5 * k);
              if (isNearJunction(cx, cy, 44 * k) || isInsideMainClearing(cx, cy, 4 * k)) continue;

              const tangentAngle = Math.atan2(-pt.nx, pt.ny);
              const stoneLen = (4.2 + hash(curbIdx * 29 + side * 7) * 2.4) * k;
              const stoneWid = (2.3 + hash(curbIdx * 43 + side * 11) * 1.1) * k;
              const col = curbColors[Math.floor(hash(curbIdx * 53 + side * 19) * curbColors.length)];

              mCtx.save();
              mCtx.globalAlpha = 0.44;
              mCtx.translate(cx, cy);
              mCtx.rotate(tangentAngle + (hash(curbIdx * 13 + side) - 0.5) * 0.22);
              mCtx.fillStyle = col;
              mCtx.strokeStyle = 'rgba(72, 58, 42, 0.30)';
              mCtx.lineWidth = 0.8;
              mCtx.beginPath();
              mCtx.roundRect(-stoneLen, -stoneWid, stoneLen * 2, stoneWid * 2, 1.8);
              mCtx.fill();
              mCtx.stroke();
              mCtx.restore();
            }
          }
        }
        mCtx.restore();
        mCtx.restore(); // undo translate(-offsetX, 0)

        // Composite branch trails underneath, then softly faded main cobblestone road on top
        ctx.clearRect(0, 0, roadW, roadH);
        ctx.drawImage(branchCanvas, 0, 0);
        ctx.drawImage(mainCanvas, 0, 0);
        roadTex.refresh();
      }
    }

    for (let chunkIdx = 0; chunkIdx < numChunks; chunkIdx++) {
      const texKey = `watercolor_road_overlay_v6_${chunkIdx}`;
      this.add
        .image(chunkIdx * chunkWorldW + chunkWorldW / 2, WORLD_MIN_Y + WORLD_SPAN_Y / 2, texKey)
        .setDisplaySize(chunkWorldW, WORLD_SPAN_Y)
        .setDepth(-4088);
    }
  }

  private buildWorldProps(): void {
    // Gnarled oak trees are placed after buildings & homesteads are registered so none overlap houses or roofs
    this.placedTrees = [];

    // Warden Mael NPC (standing right beside the Crossroads Road Gate as gatekeeper)
    const wLoc = NPC_LOCATIONS.warden;
    this.add.image(wLoc.x, wLoc.y - 2, 'ground_shadow').setScale(0.72, 0.6).setDepth(wLoc.y - 1);
    this.add.image(wLoc.x, wLoc.y, 'warden_npc').setOrigin(0.5, 1).setScale(0.33).setDepth(wLoc.y);
    this.addLanternGlow(wLoc.x + 26, wLoc.y - 60);
    this.wardenReadyGlow = this.add
      .image(wLoc.x, wLoc.y - 84, 'soft_glow')
      .setTint(0xffe07a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.65)
      .setAlpha(0)
      .setDepth(wLoc.y + 8);
    this.wardenTag = null;
    this.addStoryQuestIndicator(wLoc.x, wLoc.y - 120, 'Clear the Foggy Road', () =>
      gameStore.isFirstQuestReadyToTurnIn()
    );
    this.interactives.push({
      id: 'warden',
      x: wLoc.x,
      y: wLoc.y,
      radius: 76,
      label: gameStore.isFirstQuestReadyToTurnIn()
        ? 'Turn In Quest to Warden Mael (Open Gate!)'
        : 'Talk to Warden Mael (Gatekeeper)',
      onInteract: () => this.openWardenDialogue(),
    });

    // Quest Board
    const qLoc = NPC_LOCATIONS.questBoard;
    this.add.image(qLoc.x, qLoc.y - 2, 'ground_shadow').setScale(0.85, 0.65).setDepth(qLoc.y - 1);
    this.add.image(qLoc.x, qLoc.y, 'props_questboard').setOrigin(0.5, 1).setScale(0.30).setDepth(qLoc.y);
    this.addWorldTag(qLoc.x, qLoc.y - 108, 'Quest Board');
    this.interactives.push({
      id: 'quest_board',
      x: qLoc.x,
      y: qLoc.y,
      radius: 62,
      label: 'Read Quest Board',
      onInteract: () => this.openQuestBoardDialogue(),
    });

    // Cozy starter campsite at the very bottom of the Crossroads starter area
    const campTentX = 520;
    const campTentY = 4235;
    this.add.image(campTentX, campTentY - 4, 'ground_shadow').setScale(1.85, 0.92).setDepth(campTentY - 2);
    this.add
      .image(campTentX, campTentY, 'props_campsite_tent')
      .setOrigin(0.5, 0.9)
      .setScale(0.46)
      .setDepth(campTentY);
    this.addLanternGlow(campTentX - 84, campTentY - 92);

    const campFireX = campTentX + 134;
    const campFireY = campTentY + 14;
    this.add.image(campFireX, campFireY - 2, 'ground_shadow').setScale(0.95, 0.62).setDepth(campFireY - 2);
    const campGlow = this.add
      .image(campFireX, campFireY - 22, 'soft_glow')
      .setScale(2.2)
      .setTint(0xffaa4c)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.56)
      .setDepth(campFireY - 1);
    this.roadsideCampfireGlows.push({ sprite: campGlow, phase: 1.4 });
    this.add
      .image(campFireX, campFireY, 'props_campfire')
      .setOrigin(0.5, 0.92)
      .setScale(0.28)
      .setDepth(campFireY);
    // Solid collision footprint covering the full starter campsite tent (canopy, lantern post, bedrolls & chest) and fire
    this.solidEllipses.push(
      { x: campTentX - 4, y: campTentY - 72, rx: 112, ry: 72 },
      { x: campTentX + 12, y: campTentY - 22, rx: 106, ry: 36 },
      { x: campFireX, y: campFireY - 8, rx: 24, ry: 16 }
    );
    this.interactives.push({
      id: 'starter_bottom_campsite',
      x: campFireX,
      y: campFireY,
      radius: 96,
      label: 'Rest & Cook at Crossroads Campsite',
      onInteract: () => this.restAtRoadsideCampfire(campFireX, campFireY),
    });

    // 3 well-spaced distant Warden Field Tents beside far main & side roads (safe shelter through Crimson Dusk even with Sullivan!)
    const distantWardenTents = [
      { id: 'warden_tent_heather_ridge', name: 'Heather Ridge Warden Tent', x: 9620, y: 1520 },
      { id: 'warden_tent_mistvale_south', name: 'Mistvale South Warden Tent', x: 23180, y: 3180 },
      {
        id: 'warden_tent_highland_road',
        name: 'Lanternwood Camp',
        x: HIGHLAND_CAMP_TENT_POS.x,
        y: HIGHLAND_CAMP_TENT_POS.y,
      },
    ];
    for (const tent of distantWardenTents) {
      const pos = this.findOffRoadGrassPosition(tent.x, tent.y, 115);
      const isHighlandCamp = tent.id === 'warden_tent_highland_road';
      this.add.image(pos.x, pos.y - 4, 'ground_shadow').setScale(1.85, 0.92).setDepth(pos.y - 2);
      this.add
        .image(pos.x, pos.y, 'props_campsite_tent')
        .setOrigin(0.5, 0.9)
        .setScale(0.46)
        .setDepth(pos.y);
      this.addLanternGlow(pos.x - 84, pos.y - 92);
      this.solidEllipses.push(
        { x: pos.x - 4, y: pos.y - 72, rx: 112, ry: 72 },
        { x: pos.x + 12, y: pos.y - 22, rx: 106, ry: 36 }
      );

      let smallFireX = pos.x + 8;
      let smallFireY = pos.y + 62;
      if (isHighlandCamp) {
        this.addWorldTag(pos.x, pos.y - 142, 'Lanternwood Camp');
        // Cozy cooking fire with a cast-iron pot suspended over it in the middle of Lanternwood Camp
        smallFireX = pos.x + 8;
        smallFireY = pos.y + 62;
        this.add.image(smallFireX, smallFireY + 2, 'ground_shadow').setScale(0.68, 0.48).setDepth(smallFireY - 2);
        this.add
          .image(smallFireX, smallFireY, 'props_small_cooking_fire')
          .setOrigin(0.5, 0.85)
          .setScale(0.26)
          .setDepth(smallFireY);
        const fireGlow = this.add
          .image(smallFireX, smallFireY - 12, 'soft_glow')
          .setScale(1.25)
          .setTint(0xffaa52)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.55)
          .setDepth(smallFireY + 28);
        this.roadsideCampfireGlows.push({ sprite: fireGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
        // Soft rising watercolor smoke wisps (using real fog_wisp texture, never missing ember_dot)
        for (let ei = 0; ei < 6; ei++) {
          const wisp = this.add
            .image(smallFireX, smallFireY - 16, 'fog_wisp')
            .setScale(Phaser.Math.FloatBetween(0.16, 0.28))
            .setTint(0xe8dfd0)
            .setAlpha(0.45)
            .setDepth(smallFireY + 35);
          this.campfireEmbers.push({
            sprite: wisp,
            originX: smallFireX,
            originY: smallFireY - 16,
            vy: Phaser.Math.FloatBetween(14, 24),
            life: Phaser.Math.FloatBetween(0, 1.8),
            maxLife: Phaser.Math.FloatBetween(1.4, 2.2),
            driftPhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          });
        }
        this.solidEllipses.push({ x: smallFireX, y: smallFireY - 4, rx: 24, ry: 16 });
        this.addStoryQuestIndicator(
          pos.x,
          pos.y - 164,
          'A New Companion',
          () => Boolean(gameStore.quest.sullivanJoined && !gameStore.seenStoryBeats.has('reaver_awakening'))
        );
      }

      this.interactives.push({
        id: tent.id,
        x: isHighlandCamp ? smallFireX : pos.x,
        y: isHighlandCamp ? smallFireY : pos.y + 28,
        radius: isHighlandCamp ? 132 : 96,
        label: `Shelter & Rest at ${tent.name}`,
        onInteract: () => {
          audioManager.playSfx('click');
          if (
            isHighlandCamp &&
            gameStore.quest.sullivanJoined &&
            !gameStore.seenStoryBeats.has('reaver_awakening') &&
            !this.campRestSequenceActive
          ) {
            this.startHighlandCampRestSequence(pos.x, pos.y, smallFireX, smallFireY);
            return;
          }
          const inDusk = gameStore.crimsonDuskActive;
          const remSec = gameStore.getCrimsonDuskRemainingSeconds();
          const mins = Math.floor(remSec / 60);
          const secs = Math.max(0, remSec % 60);
          const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
          const actions: DialoguePayload['actions'] = [];

          if (inDusk) {
            actions.push({
              label: `Sleep Through Crimson Dusk (${timeStr} left • Full Rest)`,
              primary: true,
              onClick: () => {
                audioManager.playSfx('heal');
                gameStore.restAtShrine();
                this.exitCrimsonDusk(true);
                const sulNote = gameStore.quest.sullivanJoined
                  ? ' Out here under sturdy Warden canvas—far from nervous tavern guests—even Sullivan can finally lower his guard and rest until the scarlet mist clears and his mortal veil returns.'
                  : '';
                gameEvents.emit('ui:show-dialogue', {
                  speaker: `${tent.name} • Dawn Returns`,
                  portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
                  speakerTone: 'path',
                  body: `The party shelters inside the weathered Warden tent while Crimson Dusk passes over the moors.${sulNote}\n\nBy morning, pale silver mist returns and everyone is restored to full HP & WP!`,
                  actions: [
                    {
                      label: 'Step Back onto the Road',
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
          } else {
            actions.push({
              label: 'Rest Inside Warden Tent (Full HP & WP)',
              primary: true,
              onClick: () => {
                audioManager.playSfx('heal');
                gameStore.restAtShrine();
                gameStore.emitHudUpdate();
                gameEvents.emit('ui:show-dialogue', {
                  speaker: `${tent.name} • Rested`,
                  portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
                  speakerTone: 'path',
                  body: 'Dry wool blankets, a tin lantern, and shelter from the moorland wind. The party catches a restorative rest—full HP & WP restored!',
                  actions: [
                    {
                      label: 'Continue Journey',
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

          actions.push({
            label: 'Step Back',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          });

          gameEvents.emit('ui:show-dialogue', {
            speaker: `${tent.name} • Field Shelter`,
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
            speakerTone: 'neutral',
            body: inDusk
              ? 'A sturdy Road Warden field tent staked securely against the wind, stocked with dry blankets and a hooded lantern.\n\nUnlike the crowded Briarhollow Inn, nobody out here will be spooked by Sullivan—your whole party can shelter safely until Crimson Dusk passes!'
              : 'A sturdy Road Warden field tent pitched along the quiet verge, stocked with dry wool blankets and a warm lantern for weary travelers.',
            actions,
          } as DialoguePayload);
        },
      });
    }

    // Milestones along the foggy road
    const m1 = NPC_LOCATIONS.milestone1;
    this.add.image(m1.x, m1.y - 2, 'ground_shadow').setScale(0.75, 0.6).setDepth(m1.y - 1);
    this.add.image(m1.x, m1.y, 'props_milestone').setOrigin(0.5, 1).setScale(0.32).setDepth(m1.y);
    this.addLanternGlow(m1.x + 22, m1.y - 62);
    this.addWorldTag(m1.x, m1.y - 108, 'Milepost I');
    this.interactives.push({
      id: 'milestone_1',
      x: m1.x,
      y: m1.y,
      radius: 58,
      label: 'Inspect Milepost I',
      onInteract: () => this.openMilestoneDialogue(1),
    });

    const mMid = NPC_LOCATIONS.milestoneMid;
    this.add.image(mMid.x, mMid.y - 2, 'ground_shadow').setScale(0.75, 0.6).setDepth(mMid.y - 1);
    this.add.image(mMid.x, mMid.y, 'props_milestone').setOrigin(0.5, 1).setScale(0.32).setDepth(mMid.y);
    this.addLanternGlow(mMid.x + 22, mMid.y - 62);
    this.addWorldTag(mMid.x, mMid.y - 108, 'Milepost II');
    this.interactives.push({
      id: 'milestone_mid',
      x: mMid.x,
      y: mMid.y,
      radius: 58,
      label: 'Inspect Milepost II',
      onInteract: () => this.openMilestoneDialogue(2),
    });

    const m2 = NPC_LOCATIONS.milestone2;
    this.add.image(m2.x, m2.y - 2, 'ground_shadow').setScale(0.75, 0.6).setDepth(m2.y - 1);
    this.add.image(m2.x, m2.y, 'props_milestone').setOrigin(0.5, 1).setScale(0.32).setDepth(m2.y);
    this.addLanternGlow(m2.x + 22, m2.y - 62);
    this.addWorldTag(m2.x, m2.y - 108, 'Milepost III');
    this.interactives.push({
      id: 'milestone_2',
      x: m2.x,
      y: m2.y,
      radius: 58,
      label: 'Inspect Milepost III',
      onInteract: () => this.openMilestoneDialogue(3),
    });

    // Place Sullivan visibly near Milepost II only after the Llew brothers quest is complete; he departs once the meeting finishes
    if (
      gameStore.isLlewBrothersQuestComplete() &&
      !gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      !gameStore.seenStoryBeats.has('sullivan_first_cutscene') &&
      !gameStore.quest.sullivanJoined
    ) {
      const sx = m2.x + 68;
      const sy = m2.y + 20;
      this.milepostSullivanShadow = this.add
        .image(sx, sy - 2, 'ground_shadow')
        .setScale(0.84, 0.68)
        .setDepth(sy - 2);
      this.milepostSullivanGlow = this.add
        .image(sx, sy - 54, 'memory_wisp')
        .setScale(2.0, 2.5)
        .setTint(0x9fb8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.32)
        .setDepth(sy - 1);
      this.milepostSullivanSprite = this.add
        .image(sx, sy, 'sullivan')
        .setOrigin(0.5, 1)
        .setScale(0.245)
        .setFlipX(true)
        .setDepth(sy);
      this.interactives.push({
        id: 'milepost2_sullivan',
        x: sx,
        y: sy,
        radius: 90,
        label: 'Speak with Cloaked Wanderer',
        onInteract: () => {
          if (
            gameStore.seenStoryBeats.has('sullivan_first_meeting') ||
            gameStore.seenStoryBeats.has('sullivan_first_cutscene') ||
            gameStore.quest.sullivanJoined
          ) {
            return;
          }
          this.playStoryBeat(STORY_BEATS.sullivan_first_meeting);
        },
      });
    }

    // Merchant's Travelling Wagon parked along the East Overlook side road (hidden once he joins the party or during L Story)
    const nLoc = NPC_LOCATIONS.nickWagon;
    if (!gameStore.isNickActiveInParty() && !gameStore.isLlewPartyActive() && !gameStore.isMergedStoryActive()) {
      this.add.image(nLoc.x, nLoc.y - 2, 'ground_shadow').setScale(1.85, 1.05).setDepth(nLoc.y - 2);
      this.add.image(nLoc.x, nLoc.y, 'props_merchant_wagon').setOrigin(0.5, 0.94).setScale(0.50).setDepth(nLoc.y);
      this.addLanternGlow(nLoc.x - 86, nLoc.y - 102);
      this.addLanternGlow(nLoc.x + 76, nLoc.y - 120);
      this.addWorldTag(nLoc.x, nLoc.y - 178, "Nick's Merchant Wagon");
      this.addQuestTurnInIndicator(nLoc.x, nLoc.y - 216, () => Boolean(gameStore.getMerchantQuestStatus()?.ready));
      this.addStoryQuestIndicator(
        nLoc.x,
        nLoc.y - 204,
        'Deep Investigation',
        () =>
          !gameStore.quest.easternGateUnlocked &&
          gameStore.isLlewBrothersQuestComplete() &&
          (gameStore.quest.deepInvestigationStage ?? 0) === 5 &&
          !gameStore.getMerchantQuestStatus()?.ready
      );
      // Solid collision bounds around the merchant wagon so the party cannot walk through it
      this.solidEllipses.push(
        { x: nLoc.x, y: nLoc.y - 54, rx: 108, ry: 56 },
        { x: nLoc.x, y: nLoc.y - 18, rx: 104, ry: 28 }
      );
      this.interactives.push({
        id: 'nicks_wagon',
        x: nLoc.x,
        y: nLoc.y - 16,
        radius: 138,
        label: "Visit Nick's Merchant Wagon",
        onInteract: () => this.openNickWagonMenu(),
      });
    }

    // Sable the Curio-Peddler — Mysterious Traveling Merchant parked at a scenic roadside clearing
    const sLoc = NPC_LOCATIONS.sableCurioCart;
    this.add.image(sLoc.x, sLoc.y - 2, 'ground_shadow').setScale(1.85, 1.02).setDepth(sLoc.y - 2);
    const curioCartSprite = this.add
      .image(sLoc.x, sLoc.y, 'props_curio_cart')
      .setOrigin(0.5, 0.92)
      .setScale(0.46)
      .setDepth(sLoc.y);
    this.buildingOccluders.push({
      sprite: curioCartSprite,
      baseY: sLoc.y,
      halfW: 118,
      topReach: 210,
    });
    // Eerie pale-jade and antique amber lantern glows around the curio cart
    this.addLanternGlow(sLoc.x - 92, sLoc.y - 98);
    this.addLanternGlow(sLoc.x + 88, sLoc.y - 104);
    const jadeAura = this.add
      .image(sLoc.x + 96, sLoc.y - 54, 'soft_glow')
      .setTint(0x76f0c4)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.85)
      .setAlpha(0.28)
      .setDepth(sLoc.y + 4);
    this.tweens.add({
      targets: jadeAura,
      alpha: 0.46,
      scale: 2.15,
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const sableX = sLoc.x + 114;
    const sableY = sLoc.y + 18;
    this.add.image(sableX, sableY - 2, 'ground_shadow').setScale(0.70, 0.50).setDepth(sableY - 1);
    const sableSprite = this.add
      .image(sableX, sableY, 'npc_curio_peddler')
      .setOrigin(0.5, 0.96)
      .setScale(0.24)
      .setDepth(sableY);
    this.tweens.add({
      targets: sableSprite,
      scaleY: 0.235,
      y: sableY - 1.5,
      duration: 2300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.addWorldTag(sLoc.x + 18, sLoc.y - 208, "Sable's Curio Cart");
    // Solid collision around the curio cart and Sable so the party cannot walk through them
    this.solidEllipses.push(
      { x: sLoc.x, y: sLoc.y - 46, rx: 98, ry: 48 },
      { x: sableX, y: sableY - 12, rx: 28, ry: 18 }
    );
    this.interactives.push({
      id: 'sable_curio_merchant',
      x: sableX - 18,
      y: sableY + 8,
      radius: 135,
      label: "Browse Sable's Curio Cart",
      onInteract: () => this.openSableCurioDialogue(),
    });

    // Shaggy, long-eared pack mule Thistle grazing peacefully in the grass beside the curio cart
    const muleX = sLoc.x - 156;
    const muleY = sLoc.y + 38;
    this.add.image(muleX, muleY - 2, 'ground_shadow').setScale(1.24, 0.64).setAlpha(0.44).setDepth(muleY - 2);
    const hasMuleAnim =
      this.anims.exists('pack-mule-graze') && this.textures.exists('props_pack_mule_graze');
    const packMuleSprite = this.add
      .sprite(muleX, muleY, hasMuleAnim ? 'props_pack_mule_graze' : 'props_pack_mule')
      .setOrigin(0.5, 0.97)
      .setScale(0.42)
      .setDepth(muleY);
    if (hasMuleAnim) {
      packMuleSprite.play('pack-mule-graze');
    } else {
      this.tweens.add({
        targets: packMuleSprite,
        scaleY: 0.412,
        duration: 1900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    this.solidEllipses.push({ x: muleX, y: muleY - 14, rx: 58, ry: 22 });
    let thistlePetCount = 0;
    const thistleReactions = [
      'You scratch Thistle gently between his long, tufted ears. His ears flick with delight, his tiny brass collar bells give a soft chime, and he lets out a warm, rumbling snort as he nuzzles your palm.\n\n' +
        'From beside the cart comes a quiet, fond chuckle from the curio-peddler: "Easy, Thistle—don\'t go trading my finest trinkets for ear-scratches. Surest hooves on the road, that one."',
      'Thistle lifts his velvety cream muzzle from the clover, blowing a warm puff of meadow-sweet breath across your fingers before leaning his shaggy shoulder happily against your hand.',
      'You stroke along Thistle\'s dusty taupe neck beneath his worn leather straps. His dark brown eyes half-close in quiet contentment, his tail giving a lazy swish as his brass bells tinkle softly in the dusk air.',
    ];
    const petPackMule = () => {
      audioManager.unlock();
      audioManager.playSfx('mule_snort');
      thistlePetCount += 1;
      this.tweens.add({
        targets: packMuleSprite,
        angle: { from: -2.0, to: 1.8 },
        duration: 155,
        yoyo: true,
        repeat: 1,
        ease: 'Sine.easeInOut',
        onComplete: () => packMuleSprite.setAngle(0),
      });
      const heartPop = this.add
        .text(muleX + 38, muleY - 92, '♥ *snort!*', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#ffe69e',
          stroke: '#2a1a10',
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(muleY + 120);
      this.tweens.add({
        targets: heartPop,
        y: heartPop.y - 16,
        duration: 380,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: heartPop,
        y: heartPop.y - 34,
        alpha: 0,
        delay: 1800,
        duration: 750,
        ease: 'Quad.easeIn',
        onComplete: () => heartPop.destroy(),
      });
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Thistle • Pack Mule',
        portrait: 'pack_mule',
        speakerTone: 'path',
        body: thistleReactions[(thistlePetCount - 1) % thistleReactions.length],
        actions: [
          {
            label: 'Pet Thistle Again',
            primary: true,
            onClick: () => petPackMule(),
          },
          {
            label: 'Back to the Road',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
    };
    this.interactives.push({
      id: 'curio_cart_mule',
      x: muleX,
      y: muleY,
      radius: 96,
      label: 'Pet Thistle the Pack Mule',
      onInteract: () => petPackMule(),
    });

    // Sturdy, feather-footed piebald draft cart horse & camp props beside the merchant wagon (hidden once he joins the party or during L Story)
    if (!gameStore.isNickActiveInParty() && !gameStore.isLlewPartyActive() && !gameStore.isMergedStoryActive()) {
      const horseX = nLoc.x - 168;
      const horseY = nLoc.y + 42;
      this.add.image(horseX, horseY - 2, 'ground_shadow').setScale(1.42, 0.72).setAlpha(0.46).setDepth(horseY - 2);
      const cartHorseSprite = this.add
        .image(horseX, horseY, 'props_cart_horse')
        .setOrigin(0.5, 0.92)
        .setScale(0.46)
        .setDepth(horseY);
      this.tweens.add({
        targets: cartHorseSprite,
        scaleY: 0.452,
        duration: 1850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.solidEllipses.push({ x: horseX, y: horseY - 14, rx: 68, ry: 24 });
      let barleyPetCount = 0;
      const barleyReactions = [
        'You scratch Barley gently behind his ears and along his broad piebald neck. His feathered hooves shift in the clover as he lets out a warm, soft whinny and nudges your hand for another pat.\n\n' +
          'From the wagon tailgate comes a fond, muffled chuckle: "Heh-heh... easy now, Barley! Strongest shoulders on the eastern road—hauls my whole pantry through mud and mist without breaking a sweat."',
        'Barley lowers his broad cream-and-taupe muzzle into your palm, blowing a warm puff of clover-scented air across your fingers before shaking his thick golden mane with a gentle, contented whinny.',
        'You stroke the bridge of Barley\'s soft nose beneath his leather halter. His dark brown eyes half-close in quiet bliss as he leans his sturdy shoulder affectionately against you, earning a soft brass jingle from his harness rings.',
      ];
      const petCartHorse = () => {
        audioManager.unlock();
        audioManager.playSfx('horse_nicker');
        barleyPetCount += 1;
        this.tweens.add({
          targets: cartHorseSprite,
          angle: { from: -2.2, to: 1.8 },
          duration: 160,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
          onComplete: () => cartHorseSprite.setAngle(0),
        });
        const heartPop = this.add
          .text(horseX - 58, horseY - 96, '♥ *whinny!*', {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '16px',
            color: '#ffe69e',
            stroke: '#2a1a10',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 0.5)
          .setDepth(horseY + 120);
        this.tweens.add({
          targets: heartPop,
          y: heartPop.y - 16,
          duration: 380,
          ease: 'Quad.easeOut',
        });
        this.tweens.add({
          targets: heartPop,
          y: heartPop.y - 34,
          alpha: 0,
          delay: 1800,
          duration: 750,
          ease: 'Quad.easeIn',
          onComplete: () => heartPop.destroy(),
        });
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Barley • Piebald Cart Horse',
          portrait: 'barley_horse',
          speakerTone: 'path',
          body: barleyReactions[(barleyPetCount - 1) % barleyReactions.length],
          actions: [
            {
              label: 'Pet Barley Again',
              primary: true,
              onClick: () => petCartHorse(),
            },
            {
              label: 'Back to the Road',
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
              },
            },
          ],
        } as DialoguePayload);
      };
      this.interactives.push({
        id: 'nicks_cart_horse',
        x: horseX,
        y: horseY,
        radius: 96,
        label: 'Pet Barley the Cart Horse',
        onInteract: () => petCartHorse(),
      });

      // Cozy camp details tucked in the dirt clearing beside the wagon and campfire
      const kettleX = nLoc.x + 178;
      const kettleY = nLoc.y + 44;
      this.add.image(kettleX, kettleY - 2, 'ground_shadow').setScale(0.95, 0.56).setAlpha(0.42).setDepth(kettleY - 2);
      this.add
        .image(kettleX, kettleY, 'props_camp_kettle_stew')
        .setOrigin(0.5, 0.9)
        .setScale(0.40)
        .setDepth(kettleY);
      this.addLanternGlow(kettleX - 6, kettleY - 26);
      this.solidEllipses.push({ x: kettleX, y: kettleY - 12, rx: 34, ry: 18 });

      const suppliesX = nLoc.x + 132;
      const suppliesY = nLoc.y - 24;
      this.add.image(suppliesX, suppliesY - 2, 'ground_shadow').setScale(0.92, 0.54).setAlpha(0.38).setDepth(suppliesY - 2);
      this.add
        .image(suppliesX, suppliesY, 'props_camp_supplies')
        .setOrigin(0.5, 0.9)
        .setScale(0.36)
        .setDepth(suppliesY);
      this.addLanternGlow(suppliesX + 26, suppliesY - 20);
      this.solidEllipses.push({ x: suppliesX, y: suppliesY - 10, rx: 34, ry: 16 });
    }

    // Rival Hunters roadblock is built in buildLlewRoadblockEncounter() after player & companion sprites exist.

    // Visible roadside campfire spots along the foggy road & branching paths
    for (const spot of ROADSIDE_CAMPFIRES) {
      this.add.image(spot.x, spot.y - 2, 'ground_shadow').setScale(0.95, 0.72).setDepth(spot.y - 2);
      this.add.image(spot.x, spot.y, 'props_campfire').setOrigin(0.5, 0.88).setScale(0.32).setDepth(spot.y);
      const glow = this.add
        .image(spot.x, spot.y - 18, 'soft_glow')
        .setScale(2.35)
        .setTint(0xffa84c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.56)
        .setDepth(spot.y + 120);
      this.roadsideCampfireGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });

      // Subtle rising embers for each roadside campfire
      for (let i = 0; i < 5; i++) {
        const ember = this.add
          .image(spot.x, spot.y - 20, 'ember_spark')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(spot.y + 130)
          .setScale(Phaser.Math.FloatBetween(0.24, 0.50));
        this.campfireEmbers.push({
          sprite: ember,
          originX: spot.x,
          originY: spot.y - 18,
          vy: Phaser.Math.FloatBetween(20, 40),
          driftPhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          life: Phaser.Math.FloatBetween(0, 1.4),
          maxLife: Phaser.Math.FloatBetween(1.1, 1.8),
        });
      }

      this.solidEllipses.push({ x: spot.x, y: spot.y - 10, rx: 24, ry: 14 });
      this.interactives.push({
        id: spot.id,
        x: spot.x,
        y: spot.y,
        radius: 68,
        label: `Rest at ${spot.name}`,
        onInteract: () => this.restAtRoadsideCampfire(spot.x, spot.y),
      });
    }

    // Discoverable unique relics down West Hollow & East Misty Overlook (glowing & sparkling, no hover text)
    for (const relic of OVERWORLD_RELICS) {
      if (gameStore.collectedRelics.has(relic.id)) continue;
      const shadow = this.add.image(relic.x, relic.y - 2, 'ground_shadow').setScale(0.72, 0.56).setDepth(relic.y - 2);
      const halo = this.add
        .image(relic.x, relic.y - 26, 'collectable_halo')
        .setTint(0xffe799)
        .setScale(0.95)
        .setAlpha(0.72)
        .setDepth(relic.y - 1.5);
      const glow = this.add
        .image(relic.x, relic.y - 34, 'memory_wisp')
        .setScale(1.95)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.76)
        .setDepth(relic.y - 1);
      const sprite = this.add.image(relic.x, relic.y, relic.textureKey).setOrigin(0.5, 0.92).setScale(0.36).setDepth(relic.y);

      const sparkles: CollectableSparkle[] = [];
      const offsets = [-22, -7, 10, 24];
      for (let i = 0; i < offsets.length; i++) {
        const sx = relic.x + offsets[i];
        const sy = relic.y - 16 - (i % 3) * 16;
        const star = this.add
          .image(sx, sy, 'sparkle_star')
          .setTint(i % 2 === 0 ? 0xfff8d6 : 0xdce8ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.55)
          .setAlpha(0.85)
          .setDepth(relic.y + 4);
        sparkles.push({
          sprite: star,
          offsetX: offsets[i],
          baseY: sy,
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          speed: Phaser.Math.FloatBetween(2.2, 3.6),
          driftY: Phaser.Math.FloatBetween(12, 22),
          baseScale: Phaser.Math.FloatBetween(0.46, 0.78),
        });
      }

      this.relicVisuals.push({
        relic,
        sprite,
        shadow,
        halo,
        glow,
        sparkles,
        baseY: relic.y,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });

      this.interactives.push({
        id: `relic_${relic.id}`,
        x: relic.x,
        y: relic.y,
        radius: 64,
        label: `Inspect ${relic.name}`,
        onInteract: () => this.collectOverworldRelic(relic),
      });
    }

    // Open-field discoveries (wayside shrines, weathered ruins, abandoned hunter caches, ancient lore stones)
    for (const site of OVERWORLD_DISCOVERIES) {
      if (site.requiresSullivanJoined && !gameStore.quest.sullivanJoined) continue;
      this.spawnDiscoverySite(site);
    }

    // Enterable multi-floor dungeons out in the open fields
    // (Keep requiresWorldRefreshLv10 dungeons unplaced in the Northern Moorlands even on saves that previously set world_refresh_lv10_done)
    for (const dun of DUNGEONS) {
      if (dun.requiresWorldRefreshLv10) {
        continue;
      }
      const isSanctum = dun.id === 'reaver_sanctum';
      if (isSanctum) {
        // Distinct gothic stone crypt building entrance set cleanly off the road with a small graveyard behind it
        this.add.image(dun.x, dun.y - 4, 'ground_shadow').setScale(2.55, 1.35).setDepth(dun.y - 2);
        const cryptSprite = this.add
          .image(dun.x, dun.y, 'props_sanctum_crypt')
          .setOrigin(0.5, 0.9)
          .setScale(0.58)
          .setDepth(dun.y);
        this.buildingOccluders.push({
          sprite: cryptSprite,
          baseY: dun.y,
          halfW: 138,
          topReach: 255,
        });
        this.solidEllipses.push({ x: dun.x - 10, y: dun.y - 78, rx: 108, ry: 64 });
        this.addLanternGlow(dun.x - 18, dun.y - 108);
        this.addLanternGlow(dun.x + 88, dun.y - 98);
        const sanctumGlow = this.add
          .image(dun.x + 34, dun.y - 62, 'soft_glow')
          .setTint(gameStore.clearedDungeons.has(dun.id) ? 0x9ef0b8 : 0xb394ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.9)
          .setAlpha(0.42)
          .setDepth(dun.y + 3);
        this.lanternGlows.push({ sprite: sanctumGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });

        // Small atmospheric graveyard tucked behind the Sanctum crypt
        const graveStones: Array<{ dx: number; dy: number; key: string; sc: number; flip?: boolean }> = [
          { dx: -165, dy: -205, key: 'props_gravestone_arch', sc: 0.34 },
          { dx: -92, dy: -245, key: 'props_gravestone_cross', sc: 0.32 },
          { dx: -18, dy: -268, key: 'props_gravestone_slab', sc: 0.33 },
          { dx: 64, dy: -252, key: 'props_gravestone_arch', sc: 0.34, flip: true },
          { dx: 142, dy: -212, key: 'props_gravestone_cross', sc: 0.31 },
          { dx: -115, dy: -165, key: 'props_gravestone_slab', sc: 0.30 },
          { dx: 112, dy: -158, key: 'props_gravestone_slab', sc: 0.30, flip: true },
        ];
        for (const g of graveStones) {
          const gx = dun.x + g.dx;
          const gy = dun.y + g.dy;
          this.add.image(gx, gy - 2, 'ground_shadow').setScale(0.62, 0.4).setAlpha(0.45).setDepth(gy - 2);
          this.add
            .image(gx, gy, g.key)
            .setOrigin(0.5, 0.92)
            .setScale(g.sc)
            .setFlipX(Boolean(g.flip))
            .setDepth(gy);
          this.solidEllipses.push({ x: gx, y: gy - 8, rx: 18, ry: 11 });
        }
        // Weathered wrought-iron back fence & stone corner pillars framing the small graveyard
        const fenceY = dun.y - 308;
        for (const fx of [dun.x - 120, dun.x, dun.x + 120]) {
          this.add.image(fx, fenceY, 'props_graveyard_fence_h').setOrigin(0.5, 0.9).setScale(0.48).setDepth(fenceY);
        }
        for (const px of [dun.x - 196, dun.x + 196]) {
          this.add.image(px, fenceY + 4, 'props_graveyard_pillar').setOrigin(0.5, 0.92).setScale(0.36).setDepth(fenceY + 4);
          this.solidEllipses.push({ x: px, y: fenceY - 4, rx: 18, ry: 12 });
        }
        // Two gnarled dead trees flanking the back graveyard
        this.add.image(dun.x - 235, dun.y - 235, 'props_dead_tree_1').setOrigin(0.5, 0.94).setScale(0.44).setDepth(dun.y - 235);
        this.add.image(dun.x + 235, dun.y - 225, 'props_dead_tree_2').setOrigin(0.5, 0.94).setScale(0.44).setDepth(dun.y - 225);
        this.solidEllipses.push(
          { x: dun.x - 235, y: dun.y - 242, rx: 28, ry: 16 },
          { x: dun.x + 235, y: dun.y - 232, rx: 28, ry: 16 }
        );
      } else {
        this.add.image(dun.x, dun.y - 2, 'ground_shadow').setScale(1.65, 1.0).setDepth(dun.y - 2);
        this.add
          .image(dun.x, dun.y, 'props_dungeon_entrance')
          .setOrigin(0.5, 0.92)
          .setScale(0.46)
          .setDepth(dun.y);
        const dunGlow = this.add
          .image(dun.x, dun.y - 36, 'soft_glow')
          .setTint(gameStore.clearedDungeons.has(dun.id) ? 0x9ef0b8 : 0x7cb0ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.7)
          .setAlpha(0.45)
          .setDepth(dun.y - 1);
        this.lanternGlows.push({ sprite: dunGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
      }

      const statusMark = gameStore.clearedDungeons.has(dun.id) ? '✓ ' : '';
      if (dun.id !== 'whispering_mausoleum') {
        this.addWorldTag(
          dun.x,
          isSanctum ? dun.y - 246 : dun.y - 134,
          `${statusMark}${dun.region} • ${dun.name} (${dun.floors.length}F)`
        );
      }
      this.interactives.push({
        id: `dungeon_${dun.id}`,
        x: isSanctum ? dun.x + 28 : dun.x,
        y: isSanctum ? dun.y + 18 : dun.y,
        radius: isSanctum ? 115 : 86,
        label: `Enter ${dun.name}`,
        onInteract: () => this.openDungeonEntrance(dun),
      });
    }

    // Secret late-game boss encounter deep in East Misty Overlook
    const sb = SECRET_BOSS_LOCATION;
    this.add
      .image(sb.x, sb.y - 4, 'veiled_rune_ring')
      .setScale(1.25, 0.52)
      .setTint(gameStore.secretBossDefeated ? 0xffe49c : 0x8ea8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.68)
      .setDepth(sb.y - 4);
    const sbGlow = this.add
      .image(sb.x, sb.y - 72, 'memory_wisp')
      .setScale(2.8)
      .setTint(gameStore.secretBossDefeated ? 0xffe49c : 0xa6beff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.55)
      .setDepth(sb.y - 2);
    this.lanternGlows.push({ sprite: sbGlow, phase: 1.4 });
    if (!gameStore.secretBossDefeated) {
      this.add
        .image(sb.x, sb.y, 'the_unremembered')
        .setOrigin(0.5, 0.94)
        .setScale(0.38)
        .setAlpha(0.92)
        .setDepth(sb.y);
    } else {
      this.add
        .image(sb.x, sb.y, 'props_lorestone')
        .setOrigin(0.5, 0.94)
        .setScale(0.42)
        .setDepth(sb.y);
    }
    this.addWorldTag(
      sb.x,
      sb.y - 152,
      gameStore.secretBossDefeated
        ? `${sb.region} • Quieted Rift of Memories`
        : `${sb.region} • ${sb.name}`
    );
    this.interactives.push({
      id: 'secret_boss_rift',
      x: sb.x,
      y: sb.y,
      radius: 96,
      label: gameStore.secretBossDefeated ? 'Reflect at the Quieted Rift' : 'Confront The Unremembered',
      onInteract: () => this.interactSecretBossRift(),
    });

    // Briarhollow Village: spacious, airy storybook hamlet with grand varied buildings proportional to the Haunted Manor
    const villageX = BRIARHOLLOW_CENTER.x;
    const villageY = BRIARHOLLOW_CENTER.y;
    const cottages: Array<{
      x: number;
      y: number;
      texture: 'props_briarhollow_inn' | 'props_briarhollow_library' | 'props_village_cottage_alt' | 'props_cottage';
      scale: number;
      flip: boolean;
      tint: number;
      rx: number;
      ry: number;
    }> = [
      // NW Tavern & Inn (distinct two-story timber inn with hanging lantern sign, well north of main road)
      { x: villageX - 660, y: villageY - 195, texture: 'props_briarhollow_inn', scale: 1.08, flip: false, tint: 0xffffff, rx: 186, ry: 104 },
      // Briarhollow Stone Medieval Library (distinct arched stone archive hall, clear of north ridge trail)
      { x: villageX + 85, y: villageY - 495, texture: 'props_briarhollow_library', scale: 1.08, flip: false, tint: 0xffffff, rx: 186, ry: 104 },
      // NE residential cottage (varied cedar-shingled L-shaped cottage)
      { x: villageX + 610, y: villageY - 485, texture: 'props_village_cottage_alt', scale: 0.98, flip: true, tint: 0xf8f1e4, rx: 168, ry: 92 },
      // SW Washer Woman's Cottage (relocated cleanly south of Branch Road 6 onto a clear meadow plot!)
      { x: villageX - 360, y: villageY + 725, texture: 'props_village_cottage_alt', scale: 0.96, flip: false, tint: 0xf2ebe0, rx: 164, ry: 90 },
      // SE Herbalist Fern's mossy garden cottage
      { x: villageX + 575, y: villageY + 345, texture: 'props_cottage', scale: 1.18, flip: true, tint: 0xf2ead8, rx: 164, ry: 92 },
      // Far-east Hunter Lodge (well north of main highway)
      { x: villageX + 990, y: villageY - 320, texture: 'props_cottage', scale: 1.14, flip: false, tint: 0xf5e8d8, rx: 158, ry: 90 },
    ];
    for (const cot of cottages) {
      const buildingDepth =
        cot.texture === 'props_briarhollow_inn'
          ? cot.y - 44
          : cot.texture === 'props_briarhollow_library'
            ? cot.y - 36
            : cot.y - 40;
      this.add.image(cot.x, cot.y - 2, 'ground_shadow').setScale(cot.scale * 4.4, cot.scale * 2.25).setDepth(buildingDepth - 2);
      const cotImg = this.add
        .image(cot.x, cot.y, cot.texture)
        .setOrigin(0.5, 0.92)
        .setScale(cot.scale)
        .setFlipX(cot.flip)
        .setTint(cot.tint)
        .setDepth(buildingDepth);
      this.buildingOccluders.push({
        sprite: cotImg,
        baseY: buildingDepth,
        halfW: Math.round(cot.rx * 1.48),
        topReach: Math.round(cot.scale * 440),
      });
      this.addLanternGlow(cot.x + (cot.flip ? -68 : 68), cot.y - 102);
      // Logical solid building footprint matching the scaled building sprite while keeping front doorway steps open
      if (cot.texture === 'props_briarhollow_library') {
        // Keep the front-right arched doorway and stone steps completely clear of collision snagging
        this.solidEllipses.push({ x: cot.x - 18, y: cot.y - 98, rx: 150, ry: 78 });
      } else if (cot.texture === 'props_briarhollow_inn') {
        // Keep the front-left arched doorway and steps clear while keeping the main Inn structure solid
        this.solidEllipses.push({ x: cot.x + 18, y: cot.y - 96, rx: 162, ry: 82 });
      } else {
        this.solidEllipses.push({ x: cot.x, y: cot.y - cot.ry * 0.65, rx: cot.rx + 10, ry: cot.ry + 4 });
      }
    }
    this.add.image(villageX, villageY - 2, 'ground_shadow').setScale(1.05, 0.68).setDepth(villageY - 2);
    this.add
      .image(villageX, villageY, 'props_village_well')
      .setOrigin(0.5, 0.92)
      .setScale(0.38)
      .setDepth(villageY);
    this.solidEllipses.push({ x: villageX, y: villageY - 12, rx: 32, ry: 18 });

    // Statue of Wyndham — Majestic Silvery Winged Wolf Guardian of the Realm in Briarhollow Village Square
    const wynX = villageX + 205;
    const wynY = villageY - 45;
    this.add.image(wynX, wynY - 2, 'ground_shadow').setScale(1.45, 0.85).setAlpha(0.52).setDepth(wynY - 2);
    this.add
      .image(wynX, wynY, 'props_wynthorn_statue')
      .setOrigin(0.5, 0.92)
      .setScale(0.42)
      .setDepth(wynY);
    const wynGlow = this.add
      .image(wynX, wynY - 82, 'soft_glow')
      .setTint(0xd4e6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(2.1)
      .setAlpha(0.32)
      .setDepth(wynY + 2);
    this.lanternGlows.push({ sprite: wynGlow, phase: 0.9 });
    this.solidEllipses.push({ x: wynX, y: wynY - 12, rx: 46, ry: 24 });
    this.addWorldTag(wynX, wynY - 168, 'Statue of Wyndham');
    this.interactives.push({
      id: 'briarhollow_wynthorn_statue',
      x: wynX,
      y: wynY,
      radius: 64,
      label: 'Examine Statue of Wyndham',
      onInteract: () => this.openWynthornStatueDialogue(),
    });

    // Enterable Briarhollow Village Library (cleanly accessible front doorway below the enlarged stone Library)
    const libX = villageX + 85;
    const libY = villageY - 495;
    this.addWorldTag(libX, libY - 305, 'Briarhollow Library');
    this.addQuestTurnInIndicator(libX, libY - 345, () =>
      LOST_BOOKS.some((b) => gameStore.foundBooks.has(b.id) && !gameStore.returnedBooks.has(b.id))
    );
    this.addStoryQuestIndicator(
      libX,
      libY - 332,
      'Deep Investigation',
      () =>
        !gameStore.quest.easternGateUnlocked &&
        gameStore.isLlewBrothersQuestComplete() &&
        (gameStore.quest.deepInvestigationStage ?? 0) === 4 &&
        !LOST_BOOKS.some((b) => gameStore.foundBooks.has(b.id) && !gameStore.returnedBooks.has(b.id))
    );
    this.interactives.push({
      id: 'briarhollow_library',
      x: libX + 58,
      y: libY + 22,
      radius: 175,
      label: 'Enter Briarhollow Library',
      onInteract: () => this.enterBriarhollowInterior('library', libX + 64, libY + 114),
    });

    // Briarhollow Bounty Board (positioned cleanly on the village grass just off the road)
    const bBoardX = villageX - 310;
    const bBoardY = villageY + 10;
    this.add.image(bBoardX, bBoardY - 2, 'ground_shadow').setScale(0.9, 0.65).setDepth(bBoardY - 1);
    this.add.image(bBoardX, bBoardY, 'props_questboard').setOrigin(0.5, 0.96).setScale(0.32).setDepth(bBoardY);
    this.addLanternGlow(bBoardX + 22, bBoardY - 68);
    this.addWorldTag(bBoardX, bBoardY - 110, 'Briarhollow Bounty Board');
    this.addQuestTurnInIndicator(bBoardX, bBoardY - 148, () =>
      BRIARHOLLOW_BOUNTIES.some((b) => gameStore.slainBounties.has(b.id) && !gameStore.claimedBounties.has(b.id))
    );
    this.interactives.push({
      id: 'briarhollow_bounty_board',
      x: bBoardX,
      y: bBoardY,
      radius: 74,
      label: 'Inspect Briarhollow Bounty Board',
      onInteract: () => this.openBriarhollowBountyBoard(),
    });

    // Enterable Briarhollow Inn building (cleanly accessible doorway below the enlarged Inn)
    const innX = villageX - 660;
    const innY = villageY - 195;
    this.addWorldTag(innX, innY - 305, 'Briarhollow Inn');
    this.addStoryQuestIndicator(
      innX,
      innY - 332,
      'Home and Hearth',
      () =>
        gameStore.quest.sullivanJoined &&
        gameStore.quest.reaverSlain &&
        gameStore.seenStoryBeats.has('home_hearth_hawke_greeting') &&
        !gameStore.seenStoryBeats.has('home_hearth_feast_done')
    );
    this.interactives.push({
      id: 'briarhollow_inn_building',
      x: innX - 68,
      y: innY + 6,
      radius: 175,
      label: 'Enter Briarhollow Tavern & Inn',
      onInteract: () => this.enterBriarhollowInterior('inn', innX - 64, innY + 96),
    });

    // Enterable Briarhollow Stable on the southeast side of town (6-stall boarding, swapping & horse care)
    const stableX = villageX + 960;
    const stableY = villageY + 250;
    const stableDepth = stableY - 42;
    this.add.image(stableX, stableY - 2, 'ground_shadow').setScale(0.96 * 4.4, 0.96 * 2.25).setDepth(stableDepth - 2);
    const stableSprite = this.add
      .image(stableX, stableY, 'props_village_stable')
      .setOrigin(0.5, 0.92)
      .setScale(0.96)
      .setDepth(stableDepth);
    this.buildingOccluders.push({
      sprite: stableSprite,
      baseY: stableDepth,
      halfW: 255,
      topReach: 410,
    });
    this.addLanternGlow(stableX - 18, stableY - 104);
    // Solid footprint matching the full front stone foundation & trough so the party never clips under the Stable
    this.solidEllipses.push({ x: stableX - 10, y: stableY - 60, rx: 196, ry: 98 });
    this.addWorldTag(stableX, stableY - 468, 'Briarhollow Stable').setDepth(Math.max(2000, stableY + 200));
    this.addStoryQuestIndicator(
      stableX,
      stableY - 494,
      'Mercy Mission',
      () =>
        gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept') &&
        !gameStore.seenStoryBeats.has('mercy_mission_horses_stabled')
    );
    this.interactives.push({
      id: 'briarhollow_stable',
      x: stableX + 44,
      y: stableY + 48,
      radius: 155,
      label: 'Enter Briarhollow Stable',
      onInteract: () => this.enterBriarhollowInterior('stable', stableX + 44, stableY + 128),
    });

    // Innkeeper tends the hearth inside Briarhollow Inn (avoid duplicate outdoor copy)

    // Madame Vespera's Storybook Pavilion Tent positioned south along the wagon path (generous clearance from the laundry cottage)
    const vesperaTentX = villageX + 260;
    const vesperaTentY = villageY + 790;
    const vesperaTentDepth = vesperaTentY - 26;
    this.add
      .image(vesperaTentX, vesperaTentY - 4, 'ground_shadow')
      .setScale(2.55, 1.32)
      .setDepth(vesperaTentDepth - 2);
    const vesperaTentSprite = this.add
      .image(vesperaTentX, vesperaTentY, 'props_fortune_tent')
      .setOrigin(0.5, 0.9)
      .setScale(0.56)
      .setDepth(vesperaTentDepth);
    this.buildingOccluders.push({
      sprite: vesperaTentSprite,
      baseY: vesperaTentDepth,
      halfW: 145,
      topReach: 260,
    });
    this.addLanternGlow(vesperaTentX + 4, vesperaTentY - 96);
    this.addLanternGlow(vesperaTentX + 86, vesperaTentY - 122);
    this.solidEllipses.push({ x: vesperaTentX - 8, y: vesperaTentY - 48, rx: 116, ry: 72 });

    const vesperaX = vesperaTentX + 78;
    const vesperaY = vesperaTentY + 26;
    const vesperaShadow = this.add.image(vesperaX, vesperaY - 2, 'ground_shadow').setScale(0.74, 0.54).setDepth(vesperaY - 1);
    const vesperaSprite = this.add
      .image(vesperaX, vesperaY, 'npc_fortuneteller')
      .setOrigin(0.5, 0.96)
      .setScale(0.28)
      .setDepth(vesperaY);
    this.villageNpcObjects.push(vesperaShadow, vesperaSprite);
    this.interactives.push({
      id: 'briarhollow_vespera_tent',
      x: vesperaX,
      y: vesperaY,
      radius: 96,
      label: 'Consult Madame Vespera (Fatespun Cards)',
      onInteract: () => this.openVesperaTentDialogue(),
    });

    // Herbalist Fern (Outside the SE garden cottage — scaled to full adult NPC size & distinct from Archivist Maren)
    const fernX = villageX + 365;
    const fernY = villageY + 375;
    const fernShadow = this.add.image(fernX, fernY - 2, 'ground_shadow').setScale(0.74, 0.56).setDepth(fernY - 1);
    const fernSprite = this.add.image(fernX, fernY, 'npc_herbalist').setOrigin(0.5, 0.92).setScale(0.34).setFlipX(true).setDepth(fernY);
    this.villageNpcObjects.push(fernShadow, fernSprite);
    this.addQuestTurnInIndicator(fernX, fernY - 132, () =>
      !gameStore.crimsonDuskActive &&
      LOST_BOOKS.some((b) => b.giver === 'maren' && gameStore.foundBooks.has(b.id) && !gameStore.returnedBooks.has(b.id))
    );
    this.interactives.push({
      id: 'briarhollow_herbalist',
      x: fernX,
      y: fernY,
      radius: 80,
      label: 'Speak with Herbalist Fern',
      onInteract: () => this.openMarenDialogue(),
    });

    // Alchemy Crafting Workbench beside Herbalist Fern's garden cottage (for Path's potion brewing & weapon imbuements)
    const benchX = ALCHEMY_WORKBENCH_POS.x;
    const benchY = ALCHEMY_WORKBENCH_POS.y;
    this.add
      .image(benchX, benchY - 2, 'ground_shadow')
      .setScale(1.45, 0.78)
      .setAlpha(0.5)
      .setDepth(benchY - 2);
    this.add
      .image(benchX, benchY, 'props_alchemy_workbench')
      .setOrigin(0.5, 0.9)
      .setScale(0.54)
      .setDepth(benchY);
    this.addLanternGlow(benchX + 18, benchY - 62);
    this.solidEllipses.push({ x: benchX, y: benchY - 22, rx: 58, ry: 30 });
    this.addWorldTag(benchX, benchY - 122, 'Alchemy Workbench').setDepth(benchY + 200);
    this.interactives.push({
      id: 'briarhollow_alchemy_workbench',
      x: benchX,
      y: benchY + 18,
      radius: 96,
      label: gameStore.isLlewPartyActive() ? 'Use Alchemy Workbench (Hawke)' : 'Use Alchemy Workbench (Path)',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:open-alchemy-workbench');
      },
    });

    // Combat Training Arena on the WNW outskirts of Briarhollow Village (clear of all roads, cottages, and NPCs)
    const arenaX = TRAINING_ARENA_POS.x;
    const arenaY = TRAINING_ARENA_POS.y;
    this.add
      .image(arenaX, arenaY - 4, 'ground_shadow')
      .setScale(4.2, 2.2)
      .setAlpha(0.42)
      .setDepth(arenaY - 2);
    const arenaSprite = this.add
      .image(arenaX, arenaY, 'props_training_arena')
      .setOrigin(0.5, 0.88)
      .setScale(0.92)
      .setDepth(arenaY);
    this.buildingOccluders.push({
      sprite: arenaSprite,
      baseY: arenaY,
      halfW: 230,
      topReach: 340,
    });
    this.addLanternGlow(arenaX - 72, arenaY - 120);
    this.addLanternGlow(arenaX + 92, arenaY - 108);
    this.solidEllipses.push({ x: arenaX - 18, y: arenaY - 74, rx: 175, ry: 94 });
    this.addWorldTag(arenaX, arenaY - 285, 'Combat Training Arena');

    const masterX = arenaX + 128;
    const masterY = arenaY + 42;
    const tamsinShadow = this.add
      .image(masterX, masterY - 2, 'ground_shadow')
      .setScale(0.76, 0.56)
      .setDepth(masterY - 1);
    const tamsinSprite = this.add
      .image(masterX, masterY, 'npc_arena_master')
      .setOrigin(0.5, 0.94)
      .setScale(0.46)
      .setDepth(masterY);
    const tamsinTag = this.addWorldTag(masterX, masterY - 128, 'Arena Master Tamsin');
    this.villageNpcObjects.push(tamsinShadow, tamsinSprite, tamsinTag);
    this.interactives.push({
      id: 'briarhollow_training_arena',
      x: masterX,
      y: masterY + 12,
      radius: 122,
      label: 'Challenge Combat Training Arena (Master Tamsin)',
      onInteract: () => {
        audioManager.playSfx('click');
        if (gameStore.crimsonDuskActive) {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Combat Training Arena • Closed',
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
            speakerTone: 'path',
            body: 'The timber arena gates are latched shut and Arena Master Tamsin has taken shelter indoors. The Combat Training Arena is closed to competition until the red dusk passes.',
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
          return;
        }
        gameEvents.emit('ui:open-training-arena');
      },
    });

    // Hunter Trainer Gareth (Outside the relocated eastern lodge — hides indoors during Crimson Dusk)
    const garethX = villageX + 805;
    const garethY = villageY - 220;
    const garethShadow = this.add.image(garethX, garethY - 2, 'ground_shadow').setScale(0.64, 0.48).setDepth(garethY - 1);
    const garethSprite = this.add
      .image(garethX, garethY, 'trainer_gareth')
      .setOrigin(0.5, 0.92)
      .setScale(0.23)
      .setFlipX(true)
      .setDepth(garethY);
    this.villageNpcObjects.push(garethShadow, garethSprite);
    this.addLanternGlow(garethX - 20, garethY - 62);
    this.addStoryQuestIndicator(
      garethX,
      garethY - 122,
      'Deep Investigation',
      () =>
        !gameStore.crimsonDuskActive &&
        gameStore.isLlewBrothersQuestComplete() &&
        (gameStore.quest.deepInvestigationStage ?? 0) === 1
    );
    this.interactives.push({
      id: 'briarhollow_hunter_trainer',
      x: garethX,
      y: garethY,
      radius: 88,
      label: 'Train Hunter Arts with Instructor Gareth',
      onInteract: () => this.openHunterTrainerDialogue(),
    });

    // Elder Halvard — Grizzled Town Elder & Frontier Watch Leader standing in Briarhollow Village Square (well clear of the statue; shelters indoors during Crimson Dusk)
    const halvardX = wynX - 130;
    const halvardY = wynY + 125;
    const halvardShadow = this.add
      .image(halvardX, halvardY - 2, 'ground_shadow')
      .setScale(0.76, 0.58)
      .setDepth(halvardY - 1);
    const halvardSprite = this.add
      .image(halvardX, halvardY, 'npc_elder_halvard')
      .setOrigin(0.5, 0.97)
      .setScale(0.34)
      .setDepth(halvardY);
    this.villageNpcObjects.push(halvardShadow, halvardSprite);
    this.addStoryQuestIndicator(
      halvardX,
      halvardY - 122,
      'Deep Investigation',
      () =>
        !gameStore.crimsonDuskActive &&
        gameStore.isLlewBrothersQuestComplete() &&
        ((gameStore.quest.deepInvestigationStage ?? 0) === 3 ||
          (!gameStore.quest.easternGateUnlocked && (gameStore.quest.deepInvestigationStage ?? 0) === 8))
    );
    this.interactives.push({
      id: 'briarhollow_elder_halvard',
      x: halvardX,
      y: halvardY,
      radius: 104,
      label: 'Speak with Elder Halvard',
      onInteract: () => this.openElderHalvardDialogue(),
    });

    // Briarhollow Village Clothesline beside the relocated SW washer woman's cottage (completely clear south of Branch Road 6)
    const lineX = villageX - 105;
    const lineY = villageY + 705;
    this.add.image(lineX, lineY - 2, 'ground_shadow').setScale(1.85, 0.55).setAlpha(0.32).setDepth(lineY - 2);
    this.add
      .image(lineX, lineY, 'props_clothesline')
      .setOrigin(0.5, 0.92)
      .setScale(0.48)
      .setDepth(lineY);
    this.solidEllipses.push({ x: lineX, y: lineY - 8, rx: 66, ry: 18 });

    // Helper to spawn animated Briarhollow townspeople who hide indoors during Crimson Dusk
    const spawnVillageWalker = (opts: {
      id: string;
      label: string;
      speaker: string;
      portrait: PortraitId;
      body: string;
      walkTex: string;
      walkAnim: string;
      idleTex: string;
      scale: number;
      shadowScale: number;
      waypoints: Array<{ x: number; y: number }>;
      speed: number;
      pauseDuration: number;
    }) => {
      const start = opts.waypoints[0];
      const shadow = this.add
        .image(start.x, start.y - 2, 'ground_shadow')
        .setScale(opts.shadowScale, opts.shadowScale * 0.72)
        .setAlpha(0.44)
        .setDepth(start.y - 2);
      const sprite = this.add
        .sprite(start.x, start.y, opts.walkTex)
        .setOrigin(0.5, 0.94)
        .setScale(opts.scale)
        .setDepth(start.y);
      if (this.anims.exists(opts.walkAnim)) {
        sprite.play(opts.walkAnim);
      }
      this.villageNpcObjects.push(shadow, sprite);

      const interactive: InteractivePoint = {
        id: opts.id,
        x: start.x,
        y: start.y,
        radius: 76,
        label: opts.label,
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: opts.speaker,
            portrait: opts.portrait,
            speakerTone: 'neutral',
            body: opts.body,
            actions: [
              {
                label: 'Take Care!',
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
      this.interactives.push(interactive);

      this.villageWalkers.push({
        sprite,
        shadow,
        interactive,
        waypoints: opts.waypoints,
        wpIdx: 1 % opts.waypoints.length,
        speed: opts.speed,
        pauseTimer: 0,
        pauseDuration: opts.pauseDuration,
        walkAnim: opts.walkAnim,
        idleTex: opts.idleTex,
      });
    };

    // 1. Milo — playful village boy chasing his hoop across the southern square
    spawnVillageWalker({
      id: 'briarhollow_kid_pip',
      label: 'Talk to Milo (Playing)',
      speaker: 'Milo • Village Kid',
      portrait: 'milo',
      body:
        'Milo skids to a stop with a bright grin, wooden hoop tucked under one arm.\n\n' +
        '"Whoa—a real crimson-coat Hunter! Did you see how fast I beat Clara to the village well? When I grow up I\'m gonna carry a silver rapier just like yours and chase every ghoul clean off the moors! ...Well, after Ma lets me stay out past dusk, anyway!"',
      walkTex: 'village_kid_boy_walk',
      walkAnim: 'village-kid-boy-walk',
      idleTex: 'npc_village_kid_boy',
      scale: 0.31,
      shadowScale: 0.58,
      waypoints: [
        { x: villageX - 245, y: villageY + 215 },
        { x: villageX - 85, y: villageY + 255 },
        { x: villageX - 155, y: villageY + 145 },
      ],
      speed: 72,
      pauseDuration: 0.9,
    });

    // 2. Clara — lively village girl skipping near the square green & winged wolf statue
    spawnVillageWalker({
      id: 'briarhollow_kid_wren',
      label: 'Talk to Clara (Playing)',
      speaker: 'Clara • Village Kid',
      portrait: 'clara',
      body:
        'Clara twirls to a halt, her braid bouncing as she catches her breath.\n\n' +
        '"Hee-hee! Don\'t listen to Milo—I reached the well first, he just counted from the wrong cobblestone! Whenever the sky turns red, Mama rings the supper bell and we bolt straight indoors, but while the mist is pale we play tag all afternoon!"',
      walkTex: 'village_kid_girl_walk',
      walkAnim: 'village-kid-girl-walk',
      idleTex: 'npc_village_kid_girl',
      scale: 0.31,
      shadowScale: 0.58,
      waypoints: [
        { x: villageX + 125, y: villageY + 195 },
        { x: villageX + 265, y: villageY + 140 },
        { x: villageX + 195, y: villageY + 265 },
      ],
      speed: 68,
      pauseDuration: 1.0,
    });

    // 3. Martha — village lady hanging out the wash along the clothesline (full adult NPC size)
    spawnVillageWalker({
      id: 'briarhollow_laundry_agnes',
      label: 'Talk to Martha (Hanging Wash)',
      speaker: 'Martha • Briarhollow Villager',
      portrait: 'martha',
      body: gameStore.isLlewPartyActive()
        ? 'Martha shifts her wicker laundry basket onto one hip, eyes widening in good-humored surprise at the three noble brothers.\n\n' +
          '"Oh my goodness—three fine noble brothers marching right past my clothesline! Careful where you swing those boots, lads, I just scrubbed these linens clean! If you\'re looking for hot supper or a soft bed, Bram\'s hearth at the inn is warm, and mind your coats if that red mist blows in off the moor."'
        : 'Martha shifts her wicker laundry basket onto one hip and pins a fresh linen shirt neatly onto the rope.\n\n' +
          '"Good day to you, young Hunters! Trying to get the sheets dried while there\'s a dry breeze off the heather—once that red dusk mist rolls in, we pull the laundry off the line and bolt every shutter tight. Bless you for keeping the highway safe for our folk!"',
      walkTex: 'laundry_lady_walk',
      walkAnim: 'laundry-lady-walk',
      idleTex: 'npc_laundry_lady',
      scale: 0.43,
      shadowScale: 0.7,
      waypoints: [
        { x: lineX - 74, y: lineY + 34 },
        { x: lineX + 74, y: lineY + 34 },
      ],
      speed: 38,
      pauseDuration: 2.2,
    });

    // Walled-off Crossroads Starting Zone & Road Gate
    this.buildStartingZoneWall();
    // Winding north-to-south frontier fence just west of shifted Milepost III with highway gateway opening
    this.buildEasternHighwayFence();

    // Stylized watercolor top-down border fence tracing the entire walkable perimeter of the overworld map
    this.buildWorldBorderFence();

    // Large Moorland Graveyard surrounding the Whispering Mausoleum
    this.buildMoorlandGraveyard();

    // Abandoned Haunted Manor of Sullivan's noble family in the far north (with rear courtyard graveyard)
    this.buildHauntedManorEstate();
    this.buildStandingStonesMonument();
    this.buildAbandonedFarmstead();

    // Living world: Briarhollow sheep pasture, farmer fields, wilderness homesteads, herb gatherers, horseback riders & chase events
    this.livingWorld = new LivingWorldController({
      scene: this,
      getPlayerPos: () => ({ x: this.player?.x ?? gameStore.playerPos.x, y: this.player?.y ?? gameStore.playerPos.y }),
      getRoadSpline: () => (this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS),
      isDialogueOpen: () => this.dialogueOpen || this.transitioningToBattle,
      isBlockedForNpc: (x: number, y: number) =>
        !isInsideWorldBounds(x, y, 100) ||
        this.isBlockedByTerrain(x, y) ||
        this.isBlockedByWater(x, y, 36, false) ||
        this.isBlockedBySolidProps(x, y, 22),
      addSolidEllipse: (x: number, y: number, rx: number, ry: number) => {
        this.solidEllipses.push({ x, y, rx, ry });
      },
      addInteractive: (inter) => {
        this.interactives.push(inter);
      },
      removeInteractive: (id: string) => {
        const idx = this.interactives.findIndex((item) => item.id === id);
        if (idx >= 0) this.interactives.splice(idx, 1);
      },
      startRescueBattle: (kind: EnemyKind, _onVictory: () => void, traveler: ChaseTravelerProfile) => {
        OverworldScene.pendingChaseRescueReward = true;
        OverworldScene.pendingChaseRescueProfile = traveler;
        this.triggerBattle(kind, null);
      },
      isStoryEventProtected: (x: number, y: number) =>
        this.dialogueOpen ||
        this.transitioningToBattle ||
        this.llewInterceptInProgress ||
        this.hawkeTownGreetingInProgress ||
        this.pembertonTownInterceptInProgress ||
        this.storyEventSequenceActive ||
        this.clearingDuskForShowdown ||
        this.storyEventGraceTimer > 0 ||
        this.isNearStoryEventZone(x, y),
      registerBuildingOccluder: (sprite, baseY, halfW, topReach) => {
        this.buildingOccluders.push({ sprite, baseY, halfW, topReach });
      },
    });
    this.livingWorld.buildAll();

    // Wild Horse Herd roaming the southern moors (with horse-taming minigame & dual rideable mounts for Brent & Path)
    this.wildHorses = new WildHorseHerdController({
      scene: this,
      getPlayerPos: () => ({ x: this.player?.x ?? gameStore.playerPos.x, y: this.player?.y ?? gameStore.playerPos.y }),
      isDialogueOpen: () => this.dialogueOpen || this.transitioningToBattle,
      isBlockedForHorse: (x: number, y: number) =>
        !isInsideWorldBounds(x, y, 120) ||
        this.isBlockedByTerrain(x, y) ||
        this.isBlockedByWater(x, y, 36, false) ||
        this.isBlockedBySolidProps(x, y, 28),
      addInteractive: (inter) => {
        this.interactives.push(inter);
      },
      removeInteractive: (id: string) => {
        const idx = this.interactives.findIndex((item) => item.id === id);
        if (idx >= 0) this.interactives.splice(idx, 1);
      },
      onMountRequested: () => {
        this.mountHorses();
      },
      spawnSparkles: (x: number, y: number, color: number) => {
        this.spawnGatherBurst(x, y, color);
      },
    });
    this.wildHorses.buildHerd();
    this.mountKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.M) ?? null;
    this.whistleKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.H) ?? null;

    // Gnarled oak trees (skip any tree that would hide an item, tome, shrine, NPC, building, or grow on any road/trail)
    // Trim 40% of procedural tree scatter to reduce overworld clutter while keeping forests natural
    for (let treeIdx = 0; treeIdx < TREE_POSITIONS.length; treeIdx++) {
      if (treeIdx % 5 === 1 || treeIdx % 5 === 3) continue;
      const tree = TREE_POSITIONS[treeIdx];
      if (
        this.isTreeBlockingRuinOrArch(tree.x, tree.y) ||
        this.isPointOnRoad(tree.x, tree.y, 64) ||
        this.isOverlappingAnyBuilding(tree.x, tree.y, 155, 75, 240)
      ) {
        continue;
      }
      this.placedTrees.push(tree);
      this.add.image(tree.x, tree.y - 4, 'ground_shadow').setScale(tree.scale * 2.1, tree.scale * 1.4).setDepth(tree.y - 2);
      this.add.image(tree.x, tree.y, 'props_tree').setOrigin(0.5, 0.92).setScale(tree.scale).setDepth(tree.y);
    }

    // Scenic organic watercolor ponds, winding rivers & wooden/stone bridges with fishing mini-game
    this.spawnPondsAndStreams();

    // Overworld Lost Library Books
    this.spawnOverworldLostBooks();

    // Rich environmental landmarks sprinkled across the open fields (standing stones, spooky ruins, shrines)
    this.spawnOpenFieldLandmarks();

    // Gatherable herbs, mushrooms & wild berries — keep strictly off cobblestone roads & wagon trails!
    for (const node of OVERWORLD_FORAGE_NODES) {
      if (gameStore.gatheredNodeIds.has(node.id)) continue;
      const safeGrass = this.findOffRoadGrassPosition(node.x, node.y);
      const nx = safeGrass.x;
      const ny = safeGrass.y;
      const meta = INGREDIENT_META[node.ingredient];
      const haloTint =
        node.ingredient === 'moonleaf'
          ? 0xaef5cf
          : node.ingredient === 'mushroom'
            ? 0xffda7a
            : 0xf7a4cb;
      const starTint =
        node.ingredient === 'moonleaf'
          ? 0xe8ffec
          : node.ingredient === 'mushroom'
            ? 0xfff5c8
            : 0xffe4f2;

      const shadow = this.add.image(nx, ny - 2, 'ground_shadow').setScale(0.64, 0.46).setDepth(ny - 2);
      const halo = this.add
        .image(nx, ny - 14, 'collectable_halo')
        .setTint(haloTint)
        .setScale(0.84)
        .setAlpha(0.76)
        .setDepth(ny - 1.5);
      const glow = this.add
        .image(nx, ny - 22, 'soft_glow')
        .setScale(1.48)
        .setTint(haloTint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.72)
        .setDepth(ny - 1);
      const sprite = this.add
        .image(nx, ny, meta.textureKey)
        .setOrigin(0.5, 0.92)
        .setScale(0.27)
        .setDepth(ny);

      const sparkles: CollectableSparkle[] = [];
      const offsets = [-18, 2, 19];
      for (let i = 0; i < offsets.length; i++) {
        const sx = nx + offsets[i];
        const sy = ny - 14 - i * 11;
        const star = this.add
          .image(sx, sy, 'sparkle_star')
          .setTint(i === 1 ? 0xfffbe0 : starTint)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.48)
          .setAlpha(0.85)
          .setDepth(ny + 4);
        sparkles.push({
          sprite: star,
          offsetX: offsets[i],
          baseY: sy,
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          speed: Phaser.Math.FloatBetween(2.3, 3.8),
          driftY: Phaser.Math.FloatBetween(10, 18),
          baseScale: Phaser.Math.FloatBetween(0.42, 0.72),
        });
      }

      const placedNode: OverworldForageNode = { ...node, x: nx, y: ny };
      this.forageVisuals.push({
        node: placedNode,
        sprite,
        shadow,
        halo,
        glow,
        sparkles,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });

      this.interactives.push({
        id: `forage_${node.id}`,
        x: nx,
        y: ny,
        radius: 56,
        label: `Gather ${meta.name}`,
        onInteract: () => this.gatherForage(placedNode),
      });
    }

    // Subtle storybook watercolor fence/stone-wall guidance along key story stretches (open-ended so fields stay freely explorable)
    this.buildRoadsideGuidanceFences();

    // Intriguing weathered wooden signposts & flickering lantern cairns at each branching wagon trail
    this.buildWagonTrailSignposts();
    // Occasional glowing roadside lantern posts along the main cobblestone highway (clear of all props, signs, trees & NPCs)
    this.buildRoadsideLanterns();

    // Subtle breadcrumb signpost north of Briarhollow pointing up Whispering Ridge toward Morwen's silver lantern glow (beside the trail)
    const ridgePos = this.findRoadsideVerge(BRIARHOLLOW_CENTER.x - 240, 1655, -0.35, -0.9, 16);
    const ridgeSignX = ridgePos.x;
    const ridgeSignY = ridgePos.y;
    this.add.image(ridgeSignX, ridgeSignY + 2, 'ground_shadow').setScale(0.58, 0.38).setAlpha(0.4).setDepth(ridgeSignY - 2);
    this.add
      .image(ridgeSignX, ridgeSignY, 'props_road_signpost')
      .setOrigin(0.5, 0.94)
      .setScale(0.36)
      .setTint(0xe8f0ff)
      .setDepth(ridgeSignY);
    const ridgeBeacon = this.add
      .image(ridgeSignX - 14, ridgeSignY - 50, 'memory_wisp')
      .setTint(0xb8d0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.1)
      .setAlpha(0.52)
      .setDepth(ridgeSignY + 2);
    this.lanternGlows.push({ sprite: ridgeBeacon, phase: 2.1 });
    this.addWorldTag(ridgeSignX, ridgeSignY - 96, 'Whispering Ridge Trail ↑');
    this.interactives.push({
      id: 'whispering_ridge_signpost',
      x: ridgeSignX,
      y: ridgeSignY,
      radius: 72,
      label: 'Read Whispering Ridge Trail Marker',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Whispering Ridge Trail Marker',
          portrait: gameStore.quest.sullivanJoined ? 'trio' : 'path',
          speakerTone: 'path',
          body:
            'Weathered lettering points north up the misty ridge loop: "WHISPERING RIDGE — WATCH FOR SILVER LANTERN-LIGHT IN THE HIGH FOG."\n\n' +
            'Path peers north toward a faint pearlescent shimmer glowing above the ridge bend: "Hear that soft humming on the wind, Cutlass? There\'s a pale lantern-light up along Whispering Ridge—worth taking a look!"',
          actions: [
            {
              label: 'Continue North',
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

    // Whispering Ridge trail bend landmark (original north-of-town Morwen apparition removed; party meets her in the post-manor quest)
    const morwenLoc = NPC_LOCATIONS.morwenApparition;

    // Whispering Ridge Binding Lantern (stands cleanly on the grassy shoulder beside the trail)
    const bindX = morwenLoc.x + 88;
    const bindY = morwenLoc.y - 110;
    this.add.image(bindX, bindY - 2, 'ground_shadow').setScale(0.75, 0.55).setDepth(bindY - 2);
    this.add.image(bindX, bindY, 'props_shrine').setOrigin(0.5, 0.94).setScale(0.36).setTint(0xdce6ff).setDepth(bindY);
    const bindGlow = this.add
      .image(bindX, bindY - 48, 'memory_wisp')
      .setTint(0x9fb8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.65)
      .setAlpha(0.54)
      .setDepth(bindY + 2);
    this.lanternGlows.push({ sprite: bindGlow, phase: 0.7 });
    this.addWorldTag(bindX, bindY - 108, 'Whispering Ridge Lantern');
    this.interactives.push({
      id: 'morwen_binding_lantern',
      x: bindX,
      y: bindY,
      radius: 88,
      label: 'Inspect Whispering Ridge Lantern',
      onInteract: () => this.openMorwenBindingLanternDialogue(),
    });
  }

  private vanishMorwenApparition(): void {
    gameStore.seenStoryBeats.add('morwen_vanished');
    this.interactives = this.interactives.filter((item) => item.id !== 'morwen_apparition');
    if (this.morwenVanishing || (!this.morwenSprite && !this.morwenGlow && !this.morwenRing)) {
      return;
    }
    this.morwenVanishing = true;
    const targets: Phaser.GameObjects.Image[] = [];
    if (this.morwenSprite) targets.push(this.morwenSprite);
    if (this.morwenGlow) targets.push(this.morwenGlow);
    if (this.morwenRing) targets.push(this.morwenRing);
    for (const mw of this.morwenWisps) {
      targets.push(mw.sprite);
    }

    const mLoc = NPC_LOCATIONS.morwenApparition;
    this.spawnGatherBurst(mLoc.x, mLoc.y - 46, 0xc8d8ff);

    this.tweens.add({
      targets,
      alpha: 0,
      y: '-=34',
      duration: 1050,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        for (const t of targets) {
          if (t && t.scene) t.destroy();
        }
        this.morwenSprite = null;
        this.morwenGlow = null;
        this.morwenRing = null;
        this.morwenWisps = [];
        this.morwenVanishing = false;
      },
    });
  }

  private buildRoadsideGuidanceFences(): void {
    // Connected hand-drawn watercolor top-down stone-and-timber fence runs matching the starting-area fence,
    // rotated cleanly along horizontal, vertical, and diagonal road shoulders across the 3x-length map.
    const polylines: Array<Array<{ x: number; y: number }>> = [
      // Milepost I northern road shoulder (diagonal top-down fence past Milepost I, clear of West Hollow fork & pond)
      [
        { x: 2880, y: 2745 },
        { x: 3040, y: 2785 },
        { x: 3200, y: 2825 },
      ],
      // Misty Bend northern climb shoulder (guides smoothly east toward Heather Ridge)
      [
        { x: 6040, y: 2775 },
        { x: 6360, y: 2700 },
        { x: 6680, y: 2625 },
      ],
      // Heather Ridge northern shoulder approaching Milepost II
      [
        { x: 8560, y: 2155 },
        { x: 8880, y: 2095 },
        { x: 9200, y: 2045 },
      ],
      // Heather Hollow southern sweep shoulder (guides eye along the gentle valley curve toward Briarhollow)
      [
        { x: 13260, y: 3060 },
        { x: 13620, y: 3095 },
        { x: 13980, y: 3085 },
      ],
      // Briarhollow Rise approach western shoulder (guides smoothly toward Llew roadblock & Briarhollow Village)
      [
        { x: 15540, y: 2430 },
        { x: 15740, y: 2355 },
        { x: 15940, y: 2285 },
      ],
      // Briarhollow northern trailhead shoulder (curves gently up toward Whispering Ridge & Morwen)
      [
        { x: 16380, y: 1740 },
        { x: 16330, y: 1575 },
        { x: 16295, y: 1410 },
      ],
      // Northern Highway shoulder approaching Milepost III
      [
        { x: 21820, y: 1120 },
        { x: 22120, y: 1090 },
        { x: 22420, y: 1070 },
      ],
      // Standing Stones final approach northern rail
      [
        { x: 28980, y: 760 },
        { x: 29280, y: 705 },
        { x: 29580, y: 655 },
      ],
    ];

    const segW = 148;

    for (const pts of polylines) {
      for (let p = 0; p < pts.length - 1; p++) {
        const a = pts[p];
        const b = pts[p + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 20) continue;

        const rawAngle = Math.atan2(dy, dx);
        const count = Math.max(1, Math.round(segLen / segW));
        const step = segLen / count;
        const uniformScale = (step + 22) / 512;

        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const cx = a.x + dx * t;
          const cy = a.y + dy * t;
          if (this.isPointOnRoad(cx, cy, 12)) continue;
          this.add
            .image(cx + 4, cy + 6, 'ground_shadow')
            .setDisplaySize(step + 26, 30)
            .setRotation(rawAngle)
            .setAlpha(0.24)
            .setDepth(cy - 4);
          this.add
            .image(cx, cy, 'props_starting_fence_h')
            .setOrigin(0.5, 0.5)
            .setScale(uniformScale)
            .setRotation(rawAngle)
            .setDepth(cy);
        }

        // Continuous collision circles along the fence line (works cleanly for any diagonal angle)
        const collSteps = Math.max(2, Math.ceil(segLen / 38));
        for (let c = 0; c <= collSteps; c++) {
          const ct = c / collSteps;
          const colX = a.x + dx * ct;
          const colY = a.y + dy * ct;
          if (this.isPointOnRoad(colX, colY, 12)) continue;
          this.solidEllipses.push({
            x: colX,
            y: colY,
            rx: 20,
            ry: 16,
          });
        }
      }
    }
  }

  private findRoadsideVerge(x: number, y: number, biasX = 0, biasY = 0, pad = 16): { x: number; y: number } {
    if (!this.isPointOnRoad(x, y, pad)) return { x, y };
    let best: { x: number; y: number; score: number } | null = null;
    for (let r = 20; r <= 240; r += 16) {
      for (let i = 0; i < 16; i += 1) {
        const ang = (i / 16) * Math.PI * 2;
        const cx = x + Math.cos(ang) * r;
        const cy = y + Math.sin(ang) * r;
        if (this.isPointOnRoad(cx, cy, pad)) continue;
        // Prefer the verge near the intended branch direction while staying as close as possible to the fork
        const align = Math.cos(ang) * biasX + Math.sin(ang) * biasY;
        const score = r - align * 28;
        if (!best || score < best.score) {
          best = { x: cx, y: cy, score };
        }
      }
      if (best) return { x: best.x, y: best.y };
    }
    return { x, y };
  }

  private buildRoadsideLanterns(): void {
    const roadPts = this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS;
    if (roadPts.length < 4) return;

    const placedLanterns: Array<{ x: number; y: number }> = [];
    const spacing = 1380;
    let accum = 460;
    let sideToggle = 1;

    const isClearForLantern = (lx: number, ly: number): boolean => {
      if (!isInsideWorldBounds(lx, ly, 160)) return false;
      if (lx < STARTING_ZONE_BOUNDS.wallX + 260) return false;
      if (Math.abs(lx - 22800) < 240) return false; // Eastern Watchpost Line / Gate
      if (Math.hypot(lx - BRIARHOLLOW_CENTER.x, ly - BRIARHOLLOW_CENTER.y) < 620) return false;
      if (Math.hypot(lx - STANDING_STONES_CENTER.x, ly - STANDING_STONES_CENTER.y) < 420) return false;
      if (this.isPointOnRoad(lx, ly, 12)) return false;
      if (this.isBlockedByTerrain(lx, ly)) return false;
      if (this.isBlockedByWater(lx, ly, 76, false)) return false;
      if (this.isBlockedBySolidProps(lx, ly, 62)) return false;
      for (const t of this.placedTrees) {
        if (Math.hypot(lx - t.x, ly - t.y) < 135) return false;
      }
      for (const inter of this.interactives) {
        if (Math.hypot(lx - inter.x, ly - inter.y) < 150) return false;
      }
      for (const cf of ROADSIDE_CAMPFIRES) {
        if (Math.hypot(lx - cf.x, ly - cf.y) < 200) return false;
      }
      for (const prev of placedLanterns) {
        if (Math.hypot(lx - prev.x, ly - prev.y) < 650) return false;
      }
      return true;
    };

    for (let i = 1; i < roadPts.length - 1; i++) {
      const prev = roadPts[i - 1];
      const curr = roadPts[i];
      const next = roadPts[i + 1];
      accum += Math.hypot(curr.x - prev.x, curr.y - prev.y);
      if (accum < spacing) continue;

      const tx = next.x - prev.x;
      const ty = next.y - prev.y;
      const tLen = Math.hypot(tx, ty) || 1;
      const perpX = -ty / tLen;
      const perpY = tx / tLen;

      let chosen: { x: number; y: number; side: number } | null = null;
      for (const side of [sideToggle, -sideToggle]) {
        const lx = Math.round(curr.x + perpX * side * 102);
        const ly = Math.round(curr.y + perpY * side * 102);
        if (isClearForLantern(lx, ly)) {
          chosen = { x: lx, y: ly, side };
          break;
        }
      }
      if (!chosen) continue;

      accum = 0;
      sideToggle = -chosen.side;
      placedLanterns.push({ x: chosen.x, y: chosen.y });

      const { x: lx, y: ly } = chosen;
      // Face the hanging lantern bracket gently inward toward the cobblestone road
      const towardRoadX = curr.x - lx;
      const flipX = towardRoadX < 0;

      this.add.image(lx, ly + 2, 'ground_shadow').setScale(0.56, 0.36).setAlpha(0.42).setDepth(ly - 2);
      this.add
        .image(lx, ly, 'props_road_lantern')
        .setOrigin(0.5, 0.94)
        .setScale(0.36)
        .setFlipX(flipX)
        .setDepth(ly);
      this.solidEllipses.push({ x: lx, y: ly - 4, rx: 14, ry: 8 });

      const lanternX = lx + (flipX ? -18 : 18);
      const lanternY = ly - 64;
      const glow = this.add
        .image(lanternX, lanternY, 'soft_glow')
        .setTint(0xffc966)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.18)
        .setAlpha(0.52)
        .setDepth(ly + 2);
      this.lanternGlows.push({ sprite: glow, phase: placedLanterns.length * 1.13 });
    }
  }

  private buildWagonTrailSignposts(): void {
    // Hand-drawn watercolor wooden wayposts and flickering lantern wisps sitting cleanly beside each branching road
    for (let idx = 0; idx < WAGON_TRAIL_SIGNPOSTS.length; idx++) {
      const sign = WAGON_TRAIL_SIGNPOSTS[idx];
      const pos = this.findRoadsideVerge(sign.x, sign.y, sign.dirX, sign.dirY, 16);
      const sx = pos.x;
      const sy = pos.y;
      const flipLeft = sign.dirX < -0.15;

      // Soft ground shadow + hand-drawn watercolor wooden signpost sprite
      this.add.image(sx, sy + 2, 'ground_shadow').setScale(0.58, 0.38).setAlpha(0.4).setDepth(sy - 2);
      this.add
        .image(sx, sy, 'props_road_signpost')
        .setOrigin(0.5, 0.94)
        .setScale(0.36)
        .setFlipX(flipLeft)
        .setDepth(sy);

      // Warm flickering lantern glow aligned with the wrought-iron hanging lantern
      const lanternX = sx + (flipLeft ? 14 : -14);
      const lanternY = sy - 50;
      const glow = this.add
        .image(lanternX, lanternY, 'soft_glow')
        .setTint(sign.glowColor)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.95)
        .setAlpha(0.44)
        .setDepth(sy + 1);
      this.lanternGlows.push({ sprite: glow, phase: idx * 1.37 });

      this.addWorldTag(sx, sy - 96, sign.label);
      this.interactives.push({
        id: sign.id,
        x: sx,
        y: sy,
        radius: 74,
        label: `Read Signpost: ${sign.label}`,
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: `Weathered Waypost • ${sign.label}`,
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'path',
            speakerTone: 'path',
            body: sign.inscription,
            actions: [
              {
                label: 'Follow the Trail',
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

  private openMorwenBindingLanternDialogue(): void {
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    audioManager.playSfx('click');
    const stage = gameStore.quest.morwenCurseQuestStage ?? 0;

    if (stage === 1 && gameStore.quest.sullivanJoined) {
      gameStore.quest.morwenCurseQuestStage = 2;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('ward');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Sullivan • Spectral Tether Discovered (Step 1/3)',
        portrait: 'sullivan',
        speakerTone: 'sullivan',
        body:
          'Sullivan kneels beside the pale stone lantern, his gloved fingers hovering inches above a ring of jagged, cold violet runes etched beneath the moss.\n\n' +
          '"There it is... an old Lantern-Bind curse! Someone wove a ghostly tether into this wayside shrine long ago—trapping Morwen\'s spirit so she can only echo along Whispering Ridge and never step free."\n\n' +
          'Path examines the glowing sigils closely: "If we break it blindly with raw steel, it could hurt her. Archivist Maren inside Briarhollow Library keeps the oldest ward-chronicles in Teyrnas—let\'s ask her for a safe unbinding rite!"\n\n' +
          '(Quest Updated — Freeing Morwen Step 2 of 3: Enter Briarhollow Library and speak with Archivist Maren.)',
        actions: [
          {
            label: 'Head to Briarhollow Library',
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

    if (stage === 2) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Whispering Ridge Lantern • Quest Step 2/3',
        portrait: 'trio',
        speakerTone: 'sullivan',
        body:
          'Cold violet binding runes still hum beneath the silver lantern.\n\n' +
          'Sullivan glances south toward the roofs of Briarhollow: "We must not rush the tether. Let us enter Briarhollow Library and ask Archivist Maren for an unbinding liturgy first."',
        actions: [
          {
            label: 'Continue',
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

    if (stage === 3 && !gameStore.seenStoryBeats.has('morwen_first_seal_broken')) {
      gameStore.seenStoryBeats.add('morwen_first_seal_broken');
      gameStore.restAtShrine();
      gameStore.stats.maxMp += 6;
      gameStore.companion.maxMp += 6;
      gameStore.sullivan.maxMp += 6;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('levelup');
      this.spawnGatherBurst(NPC_LOCATIONS.morwenApparition.x + 76, NPC_LOCATIONS.morwenApparition.y - 24, 0xd8e8ff);

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Morwen & Sullivan • First Binding Seal Shattered!',
        portrait: 'sullivan_morwen',
        speakerTone: 'morwen',
        body:
          'Reading aloud from Archivist Maren\'s Liturgy of the Unbound Lantern, Brent traces a silver Hunter Ward around the shrine while Path pours warm dawnlight into the stone and Sullivan weaves his indigo resonance through the cracks.\n\n' +
          'CRACK! The cold violet tether shatters into harmless drifting starlight! For a radiant moment, Morwen\'s form solidifies in warm silver-gold light beside the lantern—her voice clear and close at last:\n\n' +
          '"Sullivan... Brent... Path! The weight on my spirit just broke in half! Two deeper anchor-seals still echo beyond the northern mists—but I can already feel the wind against my hands again. Wait for me... soon I will walk beside all three of you!"\n\n' +
          '(First Curse Seal Broken! +6 Max WP to Party & Full Rest • Morwen\'s Recruitment Arc Unlocked!)',
        actions: [
          {
            label: '"We\'ll bring you home, Morwen!"',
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

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Whispering Ridge Lantern',
      portrait: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
      speakerTone: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
      body: gameStore.seenStoryBeats.has('morwen_first_seal_broken')
        ? 'The silver lantern now burns with a warm, unshackled starlight glow. Morwen\'s first binding seal has been shattered, and her spirit is already growing stronger for the road ahead.'
        : 'A tall, moss-draped stone lantern hums softly with pale silver light along the Whispering Ridge bend—as if keeping a quiet vigil for someone long missed.',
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

  private buildStandingStonesMonument(): void {
    const cx = STANDING_STONES_CENTER.x;
    const cy = STANDING_STONES_CENTER.y;

    // Grand Stonehenge-style glowing runic monolith ring matching the Standing Stones cutscene artwork,
    // always visible as a landmark while leaving a generous southwestern road opening into the circle.
    const trilithons: Array<{ dx: number; dy: number; scale: number; tint?: number; flipX?: boolean }> = [
      { dx: 0, dy: -235, scale: 0.72, tint: 0xeaf2fc },
      { dx: -235, dy: -130, scale: 0.64, tint: 0xe0eaf6 },
      { dx: 235, dy: -125, scale: 0.65, tint: 0xe0eaf6, flipX: true },
    ];
    for (const tri of trilithons) {
      const tx = cx + tri.dx;
      const ty = cy + tri.dy;
      this.add.image(tx, ty - 4, 'ground_shadow').setScale(tri.scale * 4.8, tri.scale * 1.75).setAlpha(0.76).setDepth(ty - 2);
      const arch = this.add
        .image(tx, ty, 'props_standing_trilithon')
        .setOrigin(0.5, 0.94)
        .setScale(tri.scale)
        .setDepth(ty);
      if (tri.tint) arch.setTint(tri.tint);
      if (tri.flipX) arch.setFlipX(true);
      const glow = this.add
        .image(tx, ty - 92 * (tri.scale / 0.65), 'memory_wisp')
        .setScale(tri.scale * 4.6, tri.scale * 3.4)
        .setTint(0x9ec0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.42)
        .setDepth(ty + 1);
      this.lanternGlows.push({ sprite: glow, phase: Math.abs(tri.dx) * 0.01 });
    }

    const pillars: Array<{ dx: number; dy: number; scale: number; flipX?: boolean; tint?: number }> = [
      { dx: -128, dy: -205, scale: 0.60, tint: 0xe4edf8 },
      { dx: 132, dy: -200, scale: 0.62, flipX: true, tint: 0xe4edf8 },
      { dx: -285, dy: -12, scale: 0.64, tint: 0xdce7f4 },
      { dx: 288, dy: 4, scale: 0.65, flipX: true, tint: 0xdce7f4 },
      { dx: -242, dy: 142, scale: 0.56, tint: 0xdfe9f5 },
      { dx: 252, dy: 138, scale: 0.58, flipX: true, tint: 0xdfe9f5 },
      { dx: 120, dy: 206, scale: 0.54, tint: 0xe2ecf7 },
    ];
    for (const p of pillars) {
      const px = cx + p.dx;
      const py = cy + p.dy;
      this.add.image(px, py - 3, 'ground_shadow').setScale(p.scale * 2.4, p.scale * 1.2).setAlpha(0.76).setDepth(py - 2);
      const stone = this.add
        .image(px, py, 'props_standing_stone')
        .setOrigin(0.5, 0.95)
        .setScale(p.scale)
        .setDepth(py);
      if (p.flipX) stone.setFlipX(true);
      if (p.tint) stone.setTint(p.tint);
      const glow = this.add
        .image(px, py - 98 * (p.scale / 0.58), 'memory_wisp')
        .setScale(p.scale * 2.9, p.scale * 3.5)
        .setTint(0xa8c8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.40)
        .setDepth(py + 1);
      this.lanternGlows.push({ sprite: glow, phase: (px + py) * 0.01 });
    }

    // Center mystical resonance ring & runic glow on the cobbles (always visible)
    this.add
      .image(cx, cy + 6, 'veiled_rune_ring')
      .setScale(1.85, 0.78)
      .setTint(0x9ec0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.48)
      .setDepth(-5);
    const centerGlow = this.add
      .image(cx, cy + 6, 'memory_wisp')
      .setScale(5.2, 2.5)
      .setTint(0x98b8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.36)
      .setDepth(-4);
    this.lanternGlows.push({ sprite: centerGlow, phase: 0.7 });

    // Only show the wounded Sullivan & Llew brothers tableau once the party has met Sullivan at Milepost III & completed the northern road ambush!
    if (
      gameStore.isLlewBrothersQuestComplete() &&
      gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      gameStore.defeatedSpawnIds.has('northern_road_ambush') &&
      !gameStore.quest.llewAmbushCleared &&
      !gameStore.quest.sullivanJoined
    ) {
      const sulX = cx - 12;
      const sulY = cy + 28;
      this.add.image(sulX, sulY - 2, 'ground_shadow').setScale(0.95, 0.65).setAlpha(0.78).setDepth(sulY - 2);
      const sulMist = this.add
        .image(sulX, sulY - 28, 'memory_wisp')
        .setScale(1.85, 1.55)
        .setTint(0xb4ccff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.36)
        .setDepth(sulY - 1);
      this.lanternGlows.push({ sprite: sulMist, phase: 1.9 });
      this.add
        .image(sulX, sulY, 'sullivan_wounded')
        .setOrigin(0.5, 0.94)
        .setScale(0.40)
        .setDepth(sulY);

      const rivals: Array<{ key: string; dx: number; dy: number; scale: number }> = [
        { key: 'pemberton', dx: 82, dy: 18, scale: 0.27 },
        { key: 'orion', dx: 132, dy: 4, scale: 0.30 },
        { key: 'hawke', dx: 122, dy: 46, scale: 0.24 },
      ];
      for (const r of rivals) {
        const rx = cx + r.dx;
        const ry = cy + r.dy;
        this.add.image(rx, ry - 2, 'ground_shadow').setScale(0.76, 0.58).setAlpha(0.76).setDepth(ry - 2);
        this.add
          .image(rx, ry, r.key)
          .setOrigin(0.5, 1)
          .setScale(r.scale)
          .setDepth(ry);
      }
    }
  }

  private ambushSullivanSprite: Phaser.GameObjects.Sprite | null = null;
  private ambushSullivanShadow: Phaser.GameObjects.Image | null = null;
  private ambushSullivanGlow: Phaser.GameObjects.Image | null = null;

  private spawnAmbushRoadSullivan(): void {
    if (this.ambushSullivanSprite && this.ambushSullivanSprite.active) return;
    if (!this.player) return;
    const sx = Phaser.Math.Clamp(this.player.x + 84, 120, WORLD_WIDTH - 120);
    const sy = Phaser.Math.Clamp(this.player.y - 14, 140, WORLD_HEIGHT - 120);
    this.ambushSullivanShadow = this.add
      .image(sx, sy - 2, 'ground_shadow')
      .setScale(0.84, 0.68)
      .setAlpha(0.82)
      .setDepth(sy - 2);
    this.ambushSullivanGlow = this.add
      .image(sx, sy - 46, 'memory_wisp')
      .setScale(2.0, 2.4)
      .setTint(0xa8c2ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.42)
      .setDepth(sy - 1);
    this.ambushSullivanSprite = this.add
      .sprite(sx, sy, 'sullivan')
      .setOrigin(0.5, 1)
      .setScale(0.245)
      .setFlipX(true)
      .setDepth(sy);
    this.spawnGatherBurst(sx, sy - 44, 0xb8ccff);
  }

  private startNorthernRoadAmbushSequence(): void {
    if (
      this.ambushIntroInProgress ||
      this.dialogueOpen ||
      this.transitioningToBattle ||
      !this.player
    ) {
      return;
    }
    if (gameStore.crimsonDuskActive) {
      this.disperseCrimsonDuskForAmbush();
      return;
    }
    if (this.ambushPostDuskDelay > 0) {
      return;
    }

    this.ambushIntroInProgress = true;
    this.storyEventSequenceActive = true;
    this.dialogueOpen = true;
    gameStore.ambushFallbackTimer = 0;
    this.notifyStoryEventTriggered(22);

    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    // Clean up any stale ambush visuals before staging the sequence
    if (this.ambushMonsterSprite?.scene) this.ambushMonsterSprite.destroy();
    if (this.ambushMonsterShadow?.scene) this.ambushMonsterShadow.destroy();
    if (this.ambushMonsterAura?.scene) this.ambushMonsterAura.destroy();
    this.ambushMonsterSprite = null;
    this.ambushMonsterShadow = null;
    this.ambushMonsterAura = null;

    if (this.ambushSullivanSprite?.scene) this.ambushSullivanSprite.destroy();
    if (this.ambushSullivanShadow?.scene) this.ambushSullivanShadow.destroy();
    if (this.ambushSullivanGlow?.scene) this.ambushSullivanGlow.destroy();
    this.ambushSullivanSprite = null;
    this.ambushSullivanShadow = null;
    this.ambushSullivanGlow = null;

    // Pick approach side with ample room on the overworld
    const side =
      this.player.x > WORLD_WIDTH - 420
        ? -1
        : this.player.x < 420
          ? 1
          : this.facingRight
            ? 1
            : -1;

    // Face Brent and Path toward the approaching Blight Stalker
    this.facingRight = side > 0;
    this.playerFacing = side > 0 ? 'right' : 'left';
    this.companionFacing = this.playerFacing;
    this.applyCharacterFacing(
      this.player,
      true,
      this.playerFacing,
      false,
      0.36,
      false,
      Boolean(gameStore.mounted && this.brentMountSprite)
    );
    this.applyCharacterFacing(
      this.companion,
      false,
      this.companionFacing,
      false,
      0.37,
      false,
      Boolean(gameStore.mounted && this.pathMountSprite)
    );

    const monsterStartX = Phaser.Math.Clamp(this.player.x + side * 315, 120, WORLD_WIDTH - 120);
    const monsterStartY = Phaser.Math.Clamp(this.player.y - 8, 150, WORLD_HEIGHT - 130);
    const monsterStopX = Phaser.Math.Clamp(this.player.x + side * 164, 120, WORLD_WIDTH - 120);
    const monsterStopY = Phaser.Math.Clamp(this.player.y - 4, 150, WORLD_HEIGHT - 130);

    // Stage 1: Blight Stalker erupts from the mist and stalks toward the party
    audioManager.playSfx('encounter');
    this.spawnGatherBurst(monsterStartX, monsterStartY - 48, 0x3b6e44);
    this.cameras.main.shake(180, 0.0045);

    const monsterShadow = this.add
      .image(monsterStartX, monsterStartY - 2, 'ground_shadow')
      .setScale(1.08, 0.78)
      .setAlpha(0)
      .setDepth(monsterStartY - 2);
    const monsterAura = this.add
      .image(monsterStartX, monsterStartY - 54, 'memory_wisp')
      .setScale(2.3, 2.7)
      .setTint(0x4b7a44)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(monsterStartY - 1);
    const monsterSprite = this.add
      .image(monsterStartX, monsterStartY, 'blight_stalker')
      .setOrigin(0.5, 1)
      .setScale(0.32)
      .setFlipX(side < 0)
      .setAlpha(0)
      .setDepth(monsterStartY);

    this.ambushMonsterShadow = monsterShadow;
    this.ambushMonsterAura = monsterAura;
    this.ambushMonsterSprite = monsterSprite;

    this.tweens.add({
      targets: [monsterSprite, monsterShadow],
      alpha: { from: 0, to: 1 },
      duration: 280,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: monsterAura,
      alpha: { from: 0, to: 0.44 },
      duration: 280,
      ease: 'Quad.easeOut',
    });

    // Stalking approach walk with heavy step bob & slight body sway
    const walkState = { t: 0 };
    this.tweens.add({
      targets: walkState,
      t: 1,
      duration: 1180,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (!monsterSprite.active) return;
        const p = walkState.t;
        const curX = Phaser.Math.Linear(monsterStartX, monsterStopX, p);
        const curY = Phaser.Math.Linear(monsterStartY, monsterStopY, p);
        const stepBob = Math.abs(Math.sin(p * Math.PI * 4)) * 7;
        const sway = Math.sin(p * Math.PI * 4) * 3.5;
        monsterSprite.setPosition(curX, curY - stepBob).setAngle(sway).setDepth(curY);
        if (monsterShadow.active) {
          monsterShadow.setPosition(curX, curY - 2).setDepth(curY - 2);
        }
        if (monsterAura.active) {
          monsterAura.setPosition(curX, curY - 54 - stepBob * 0.5).setDepth(curY - 1);
        }
      },
      onComplete: () => {
        if (!monsterSprite.active || !this.player || !this.player.active) {
          this.ambushIntroInProgress = false;
          this.storyEventSequenceActive = false;
          this.dialogueOpen = false;
          return;
        }
        monsterSprite.setPosition(monsterStopX, monsterStopY).setAngle(0).setDepth(monsterStopY);
        if (monsterShadow.active) monsterShadow.setPosition(monsterStopX, monsterStopY - 2).setDepth(monsterStopY - 2);
        if (monsterAura.active) monsterAura.setPosition(monsterStopX, monsterStopY - 54).setDepth(monsterStopY - 1);

        // Stage 2: Sullivan phases in directly between the party and the Blight Stalker!
        const sullivanX = Math.round((this.player.x + monsterStopX) * 0.5);
        const sullivanY = Math.round((this.player.y + monsterStopY) * 0.5 - 2);

        this.sullivanBgmActive = true;
        audioManager.playBgm('sullivan');
        audioManager.playSfx('heal');
        this.spawnGatherBurst(sullivanX, sullivanY - 46, 0xb8ccff);
        this.cameras.main.shake(150, 0.004);

        const phaseRing = this.add
          .image(sullivanX, sullivanY - 6, 'veiled_rune_ring')
          .setTint(0xa8c2ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.55, 0.28)
          .setAlpha(0.9)
          .setDepth(sullivanY - 1);
        this.tweens.add({
          targets: phaseRing,
          scaleX: 1.65,
          scaleY: 0.78,
          angle: 95,
          alpha: 0,
          duration: 640,
          ease: 'Cubic.easeOut',
          onComplete: () => phaseRing.destroy(),
        });

        this.ambushSullivanShadow = this.add
          .image(sullivanX, sullivanY - 2, 'ground_shadow')
          .setScale(0.84, 0.68)
          .setAlpha(0)
          .setDepth(sullivanY - 2);
        this.ambushSullivanGlow = this.add
          .image(sullivanX, sullivanY - 46, 'memory_wisp')
          .setScale(2.1, 2.5)
          .setTint(0xa8c2ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0)
          .setDepth(sullivanY - 1);
        this.ambushSullivanSprite = this.add
          .sprite(sullivanX, sullivanY, 'sullivan')
          .setOrigin(0.5, 1)
          .setScale(0.14, 0.30)
          .setFlipX(side < 0)
          .setAlpha(0)
          .setDepth(sullivanY);

        this.tweens.add({
          targets: this.ambushSullivanSprite,
          alpha: 1,
          scaleX: 0.245,
          scaleY: 0.245,
          duration: 520,
          ease: 'Cubic.easeOut',
        });
        this.tweens.add({
          targets: this.ambushSullivanShadow,
          alpha: 0.82,
          duration: 420,
          ease: 'Quad.easeOut',
        });
        this.tweens.add({
          targets: this.ambushSullivanGlow,
          alpha: 0.48,
          duration: 420,
          ease: 'Quad.easeOut',
        });

        // Subtle ward recoil pushing the Blight Stalker slightly back
        const recoilX = Phaser.Math.Clamp(monsterStopX + side * 26, 120, WORLD_WIDTH - 120);
        this.tweens.add({
          targets: [monsterSprite, monsterShadow, monsterAura],
          x: recoilX,
          duration: 260,
          ease: 'Quad.easeOut',
        });

        // Stage 3: Hold the dramatic tableau briefly, then run the dialogue (which launches the battle)
        this.time.delayedCall(920, () => {
          this.ambushIntroInProgress = false;
          this.storyEventSequenceActive = false;
          this.dialogueOpen = false;
          if (!this.transitioningToBattle && this.player && this.player.active) {
            this.playStoryBeat(STORY_BEATS.northern_road_ambush);
          }
        });
      },
    });
  }

  private departAmbushRoadSullivan(): void {
    const sprite = this.ambushSullivanSprite;
    if (!sprite || !sprite.active) {
      this.ambushSullivanSprite = null;
      return;
    }
    const shadow = this.ambushSullivanShadow;
    const glow = this.ambushSullivanGlow;
    this.ambushSullivanSprite = null;
    this.ambushSullivanShadow = null;
    this.ambushSullivanGlow = null;

    // Turn northeast toward the Standing Stones and walk away using Sullivan's walking animation
    sprite.setFlipX(false);
    sprite.play('sullivan-walk');
    const targets: Phaser.GameObjects.GameObject[] = [sprite];
    if (shadow && shadow.active) targets.push(shadow);
    if (glow && glow.active) targets.push(glow);

    this.tweens.add({
      targets,
      x: '+=290',
      y: '-=62',
      duration: 2150,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (sprite.active) {
          sprite.setDepth(sprite.y);
          if (shadow && shadow.active) shadow.setDepth(sprite.y - 2);
          if (glow && glow.active) glow.setDepth(sprite.y - 1);
        }
      },
      onComplete: () => {
        if (!sprite.active) return;
        this.tweens.add({
          targets,
          x: '+=120',
          y: '-=26',
          alpha: 0,
          duration: 900,
          ease: 'Quad.easeIn',
          onComplete: () => {
            sprite.destroy();
            shadow?.destroy();
            glow?.destroy();
          },
        });
      },
    });
  }

  private departMilepostSullivan(): void {
    this.interactives = this.interactives.filter((item) => item.id !== 'milepost2_sullivan');
    if (this.milepostSullivanTag && this.milepostSullivanTag.scene) {
      this.milepostSullivanTag.destroy();
    }
    this.milepostSullivanTag = null;
    if (this.milepostSullivanDeparting || !this.milepostSullivanSprite) return;
    this.milepostSullivanDeparting = true;
    this.milepostSullivanSprite.setFlipX(false);
    this.spawnGatherBurst(this.milepostSullivanSprite.x, this.milepostSullivanSprite.y - 44, 0xb8ccff);
    const targets: Phaser.GameObjects.Image[] = [this.milepostSullivanSprite];
    if (this.milepostSullivanShadow) targets.push(this.milepostSullivanShadow);
    if (this.milepostSullivanGlow) targets.push(this.milepostSullivanGlow);

    this.tweens.add({
      targets,
      x: '+=185',
      y: '-=125',
      alpha: 0,
      duration: 1650,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        for (const t of targets) {
          if (t && t.scene) t.destroy();
        }
        this.milepostSullivanSprite = null;
        this.milepostSullivanShadow = null;
        this.milepostSullivanGlow = null;
        this.milepostSullivanDeparting = false;
      },
    });
  }

  private openMorwenEncounter(): void {
    if (gameStore.quest.sullivanJoined) {
      const isReplay = gameStore.seenStoryBeats.has('morwen_whispering_ridge');
      this.playStoryBeat(STORY_BEATS.morwen_whispering_ridge, isReplay);
    } else {
      const isReplay = gameStore.seenStoryBeats.has('morwen_mist_echo');
      this.playStoryBeat(STORY_BEATS.morwen_mist_echo, isReplay);
    }
  }

  private spawnSullivanFollower(x: number, y: number): void {
    this.spawnSullivanExclusiveChests();
    if (this.sullivanSprite || gameStore.isPembertonAbsent()) return;
    const sx = Phaser.Math.Clamp(x, 80, WORLD_WIDTH - 80);
    const sy = Phaser.Math.Clamp(y, 110, WORLD_HEIGHT - 80);
    this.sullivanShadow = this.add.image(sx, sy - 2, 'ground_shadow').setScale(0.75, 0.62).setDepth(sy - 1);
    this.sullivanSprite = this.add.sprite(sx, sy, 'sullivan').setOrigin(0.5, 1).setScale(0.24).setDepth(sy);
  }

  private positionPartyAtStandingStonesTalk(): void {
    if (gameStore.mounted) {
      this.dismountHorses(false, true);
    }
    const cx = STANDING_STONES_CENTER.x;
    const cy = STANDING_STONES_CENTER.y;
    const brentX = cx - 54;
    const brentY = cy + 18;
    const pathX = cx - 114;
    const pathY = cy + 6;
    const sulX = cx + 62;
    const sulY = cy + 14;

    this.player.setPosition(brentX, brentY).setDepth(brentY);
    this.playerShadow.setPosition(brentX, brentY - 2).setDepth(brentY - 1);
    gameStore.playerPos = { x: brentX, y: brentY };

    this.companion.setPosition(pathX, pathY).setDepth(pathY);
    this.companionShadow.setPosition(pathX, pathY - 2).setDepth(pathY - 1);
    this.pathTrail = [{ x: brentX, y: brentY }];

    if (!this.sullivanSprite) {
      this.spawnSullivanFollower(sulX, sulY);
    }
    if (this.sullivanSprite) {
      this.sullivanSprite.setPosition(sulX, sulY).setDepth(sulY);
    }
    if (this.sullivanShadow) {
      this.sullivanShadow.setPosition(sulX, sulY - 2).setDepth(sulY - 1);
    }

    this.playerFacing = 'right';
    this.facingRight = true;
    this.companionFacing = 'right';
    this.sullivanFacing = 'left';
    this.applyCharacterFacing(this.player, true, 'right', false, 0.36);
    this.applyCharacterFacing(this.companion, false, 'right', false, 0.37);
    this.applySullivanFacing('left', false);
    this.cameras.main.centerOn(cx, cy + 8);
  }

  private addLanternGlow(x: number, y: number): Phaser.GameObjects.Image {
    const glow = this.add.image(x, y, 'soft_glow').setScale(1.15).setBlendMode(Phaser.BlendModes.ADD).setDepth(y + 120);
    this.lanternGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    return glow;
  }

  private addWorldTag(x: number, y: number, text: string): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#2a1e16',
        backgroundColor: '#f4ebd4d8',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(2000);
  }

  private addQuestTurnInIndicator(x: number, y: number, isReady: () => boolean, symbol: '?' | '!' = '?'): void {
    const glow = this.add
      .image(0, 0, 'soft_glow')
      .setTint(0xffe07a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.15)
      .setAlpha(0.65);

    const badge = this.add.graphics();
    // Subtle storybook drop shadow
    badge.fillStyle(0x2a1a0e, 0.28);
    badge.fillCircle(2, 3, 18);
    // Warm parchment medallion with gilded inner rim & hand-inked sepia outline
    badge.fillStyle(0xf8e7bb, 0.98);
    badge.fillCircle(0, 0, 17);
    badge.lineStyle(2.5, 0xd49a2a, 0.95);
    badge.strokeCircle(0, 0, 14.5);
    badge.lineStyle(2, 0x452814, 0.95);
    badge.strokeCircle(0, 0, 17);
    // Small downward pointer tip toward the NPC's head
    badge.fillStyle(0xf8e7bb, 0.98);
    badge.fillTriangle(-6, 14, 6, 14, 0, 23);
    badge.lineStyle(2, 0x452814, 0.95);
    badge.lineBetween(-6, 14, 0, 23);
    badge.lineBetween(6, 14, 0, 23);

    const mark = this.add
      .text(0, -1, symbol, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#8c2318',
        stroke: '#fff4d2',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5);

    const container = this.add.container(x, y, [glow, badge, mark]).setDepth(2250);
    const readyNow = isReady();
    container.setVisible(readyNow);

    this.questTurnInIndicators.push({
      container,
      glow,
      baseY: y,
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      isReady,
    });
  }

  private addStoryQuestIndicator(x: number, y: number, questTitle: string, isReady: () => boolean): void {
    const badge = this.add
      .text(0, 0, `★ ${questTitle}`, {
        fontFamily: "'MedievalSharp', Georgia, serif",
        fontSize: '13px',
        color: '#fff6d8',
        backgroundColor: 'rgba(130, 74, 20, 0.92)',
        padding: { x: 8, y: 3 },
        stroke: '#331c0a',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1);

    const container = this.add.container(x, y, [badge]).setDepth(2250);
    const readyNow = isReady();
    container.setVisible(readyNow);

    this.questTurnInIndicators.push({
      container,
      glow: null,
      baseY: y,
      phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      isReady,
    });
  }

  private inBriarhollowAudioZone = false;
  private inEasternWildsAudioZone = false;

  private getOverworldBgmTrack():
    | 'explore'
    | 'eastern_wilds'
    | 'crimson_dusk'
    | 'cozy_hearth'
    | 'horse_ride' {
    if (this.cozyHearthMode) return 'cozy_hearth';
    if (gameStore.crimsonDuskActive) return 'crimson_dusk';
    if (gameStore.mounted && gameStore.hasAnyMount()) return 'horse_ride';
    if (this.player) {
      // Briarhollow Village hearth music covers all corners of the expanded town (Inn, Training Arena, Library, Cottages, Stable, Herbalist, Vespera's Tent) with smooth hysteresis
      const dxTown = this.player.x - BRIARHOLLOW_CENTER.x;
      const dyTown = this.player.y - BRIARHOLLOW_CENTER.y;
      if (
        !this.inBriarhollowAudioZone &&
        dxTown >= -1120 &&
        dxTown <= 1320 &&
        dyTown >= -1040 &&
        dyTown <= 1020
      ) {
        this.inBriarhollowAudioZone = true;
      } else if (
        this.inBriarhollowAudioZone &&
        (dxTown < -1210 || dxTown > 1410 || dyTown < -1130 || dyTown > 1110)
      ) {
        this.inBriarhollowAudioZone = false;
      }
      if (this.inBriarhollowAudioZone) {
        return 'cozy_hearth';
      }
      // Smooth hysteresis around the eastern frontier gate so crossing never oscillates
      if (!this.inEasternWildsAudioZone && this.player.x >= EASTERN_GATE_X + 40) {
        this.inEasternWildsAudioZone = true;
      } else if (this.inEasternWildsAudioZone && this.player.x <= EASTERN_GATE_X - 40) {
        this.inEasternWildsAudioZone = false;
      }
      if (this.inEasternWildsAudioZone) {
        return 'eastern_wilds';
      }
    }
    return 'explore';
  }

  private getMountedLeadMember(): PartyMemberId | null {
    if (!gameStore.mounted) return null;
    const mountedMembers = gameStore.getMountedMembers();
    return mountedMembers[0] ?? null;
  }

  private mountHorses(): void {
    const mountedMembers = gameStore.getMountedMembers();
    if (mountedMembers.length === 0) return;
    gameStore.mounted = true;

    // Seed clean initial positions for trailing mounted riders so horses never start overlapping
    if (this.player) {
      const pemAbsent = gameStore.isPembertonAbsent();
      const backSign = this.facingRight ? -1 : 1;
      mountedMembers.forEach((member, slotIdx) => {
        const sprite = pemAbsent
          ? member === 'path'
            ? this.player
            : member === 'sullivan'
              ? this.companion
              : null
          : member === 'brent'
            ? this.player
            : member === 'path'
              ? this.companion
              : this.sullivanSprite;
        if (!sprite) return;
        if (slotIdx === 0) {
          sprite.setPosition(this.player.x, this.player.y);
        } else {
          const followDist = slotIdx === 1 ? 196 : 196 + (slotIdx - 1) * 215;
          const offsetX = backSign * followDist;
          const offsetY = slotIdx % 2 === 1 ? 14 : -10;
          const tx = Phaser.Math.Clamp(this.player.x + offsetX, 70, WORLD_WIDTH - 70);
          const ty = Phaser.Math.Clamp(this.player.y + offsetY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
          if (!this.isBlockedBySolidProps(tx, ty, 12)) {
            sprite.setPosition(tx, ty);
          } else {
            sprite.setPosition(this.player.x, this.player.y + offsetY);
          }
        }
      });
      this.pathTrail = [{ x: this.player.x, y: this.player.y }];
    }

    this.wildHorses?.buildHerd();
    this.syncMountedSprites();
    audioManager.playBgm(this.getOverworldBgmTrack());
    gameStore.emitHudUpdate();
    void gameStore.saveNow();
  }

  private syncMountedPartyVisibility(): void {
    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
    if (!isMounted) {
      this.player?.setVisible(true);
      this.playerShadow?.setVisible(true);
      this.companion?.setVisible(true);
      this.companionShadow?.setVisible(true);
      this.sullivanSprite?.setVisible(true);
      this.sullivanShadow?.setVisible(true);
      return;
    }

    const pemAbsent = gameStore.isPembertonAbsent();
    const brentMounted = Boolean(gameStore.getMount(pemAbsent ? 'path' : 'brent'));
    const pathMounted = Boolean(gameStore.getMount(pemAbsent ? 'sullivan' : 'path'));
    const sullivanMounted = Boolean(
      !pemAbsent &&
        (gameStore.isLlewPartyActive() || gameStore.quest.sullivanJoined || gameStore.isNickActiveInParty()) &&
        gameStore.getMount('sullivan')
    );

    this.player?.setVisible(brentMounted);
    this.playerShadow?.setVisible(brentMounted);
    this.companion?.setVisible(pathMounted);
    this.companionShadow?.setVisible(pathMounted);
    this.sullivanSprite?.setVisible(sullivanMounted);
    this.sullivanShadow?.setVisible(sullivanMounted);
    if (!sullivanMounted && this.sullivanVeiledGlow && this.sullivanVeiledGlow.active) {
      this.sullivanVeiledGlow.setVisible(false);
    }
  }

  private dismountHorses(preserveBgm = false, trotAway = false): void {
    if (!gameStore.mounted) return;
    const mountedMembers = gameStore.getMountedMembers();
    const pemAbsent = gameStore.isPembertonAbsent();
    gameStore.mounted = false;

    if (this.player) {
      const backDx = this.facingRight ? -58 : 58;
      // Bring all party members cleanly beside the player position when dismounting
      if (this.companion) {
        const compMember: PartyMemberId = pemAbsent ? 'sullivan' : 'path';
        if (!mountedMembers.includes(compMember) || mountedMembers[0] === compMember) {
          this.companion.setPosition(this.player.x + backDx, this.player.y + 8);
          this.companionShadow?.setPosition(this.companion.x, this.companion.y - 2);
        }
      }
      if (!pemAbsent && this.sullivanSprite) {
        if (!mountedMembers.includes('sullivan') || mountedMembers[0] === 'sullivan') {
          this.sullivanSprite.setPosition(this.player.x + backDx * 1.75, this.player.y + 12);
          this.sullivanShadow?.setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2);
        }
      }

      // Park each mounted member's horse with clean non-overlapping spacing
      mountedMembers.forEach((member, idx) => {
        const rider = pemAbsent
          ? member === 'path'
            ? this.player
            : member === 'sullivan'
              ? this.companion
              : null
          : member === 'brent'
            ? this.player
            : member === 'path'
              ? this.companion
              : this.sullivanSprite;
        const baseX = rider ? rider.x : this.player.x;
        const baseY = rider ? rider.y : this.player.y;
        const parkX = Phaser.Math.Clamp(baseX + (idx === 0 ? 34 : -34 * idx), 90, WORLD_WIDTH - 90);
        const parkY = Phaser.Math.Clamp(baseY + 8 + idx * 14, WORLD_MIN_Y + 110, WORLD_HEIGHT - 90);
        gameStore.setMountPos(member, { x: parkX, y: parkY });
      });
    }

    this.brentMountSprite?.destroy();
    this.brentMountSprite = null;
    this.pathMountSprite?.destroy();
    this.pathMountSprite = null;
    this.sullivanMountSprite?.destroy();
    this.sullivanMountSprite = null;

    this.syncMountedPartyVisibility();
    if (this.player) {
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, false);
    }
    if (this.companion) {
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, false);
    }
    if (this.sullivanSprite) {
      this.applySullivanFacing(this.sullivanFacing, false, false, false);
    }
    const idx = this.interactives.findIndex((i) => i.id === 'dismount_active_horse');
    if (idx >= 0) this.interactives.splice(idx, 1);
    this.wildHorses?.buildHerd();
    if (trotAway && this.player) {
      this.wildHorses?.trotOwnedHorsesAway(this.player.x, this.player.y, 240);
    }
    if (!preserveBgm && !this.sullivanBgmActive) {
      audioManager.playBgm(this.getOverworldBgmTrack());
    }
    gameStore.emitHudUpdate();
    void gameStore.saveNow();
  }

  private whistleForMounts(): void {
    if (!this.player || this.dialogueOpen || this.transitioningToBattle) return;
    if (gameStore.mounted) return;
    if (!gameStore.hasAnyMount()) return;
    if (this.whistleCooldown > 0) return;

    this.whistleCooldown = 2.0;
    audioManager.playHorseWhistle();

    const note = this.add
      .text(this.player.x, this.player.y - 104, '♪ *whistle!*', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#ffe89c',
        stroke: '#24140a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(this.player.y + 120);
    this.tweens.add({
      targets: note,
      y: note.y - 14,
      duration: 360,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: note,
      y: note.y - 28,
      alpha: 0,
      delay: 1800,
      duration: 750,
      ease: 'Quad.easeIn',
      onComplete: () => note.destroy(),
    });

    const summonedCount = this.wildHorses?.summonOwnedHorses(this.player.x, this.player.y, this.facingRight) ?? 0;
    this.mStoryFollowers?.summonParkedMounts();
    if (summonedCount > 0 || this.mStoryFollowers?.isActive()) {
      this.time.delayedCall(420, () => {
        audioManager.playSfx('horse_nicker');
      });
    }
  }

  private syncMountedSprites(): void {
    this.brentMountSprite?.destroy();
    this.brentMountSprite = null;
    this.pathMountSprite?.destroy();
    this.pathMountSprite = null;
    this.sullivanMountSprite?.destroy();
    this.sullivanMountSprite = null;
    const existingIdx = this.interactives.findIndex((i) => i.id === 'dismount_active_horse');
    if (existingIdx >= 0) this.interactives.splice(existingIdx, 1);

    if (!gameStore.mounted || !gameStore.hasAnyMount()) {
      gameStore.mounted = false;
      this.syncMountedPartyVisibility();
      return;
    }

    const pemAbsent = gameStore.isPembertonAbsent();
    const brentMount = gameStore.getMount(pemAbsent ? 'path' : 'brent');
    if (brentMount && this.player) {
      const visuals = getHorseCoatVisuals(brentMount.coat);
      this.brentMountSprite = this.add
        .sprite(this.player.x, this.player.y, visuals.textureKey)
        .setOrigin(0.5, 0.94)
        .setScale(0.57)
        .setDepth(this.player.y - 1);
    }

    const pathMount = gameStore.getMount(pemAbsent ? 'sullivan' : 'path');
    if (pathMount && this.companion) {
      const visuals = getHorseCoatVisuals(pathMount.coat);
      this.pathMountSprite = this.add
        .sprite(this.companion.x, this.companion.y, visuals.textureKey)
        .setOrigin(0.5, 0.94)
        .setScale(0.55)
        .setDepth(this.companion.y - 1);
    }

    const sullivanMount =
      (!pemAbsent && gameStore.isLlewPartyActive()) || gameStore.quest.sullivanJoined || gameStore.isNickActiveInParty()
        ? gameStore.getMount('sullivan')
        : null;
    if (sullivanMount && this.sullivanSprite) {
      const visuals = getHorseCoatVisuals(sullivanMount.coat);
      const isBarley = sullivanMount.coat === 'barley';
      this.sullivanMountSprite = this.add
        .sprite(this.sullivanSprite.x, this.sullivanSprite.y, visuals.textureKey)
        .setOrigin(0.5, 0.94)
        .setScale(isBarley ? 0.281 : 0.56)
        .setDepth(this.sullivanSprite.y - 1);
    }

    const leadMember = pemAbsent ? 'path' : this.getMountedLeadMember();
    const leadMount = leadMember ? gameStore.getMount(leadMember) : null;
    if (leadMount && this.player) {
      this.interactives.push({
        id: 'dismount_active_horse',
        x: this.player.x,
        y: this.player.y,
        radius: 68,
        label: `Dismount ${leadMount.name} (or press Space Bar)`,
        onInteract: () => this.dismountHorses(),
      });
    }

    this.syncMountedPartyVisibility();
  }

  private updateSingleMountVisual(
    mountSprite: Phaser.GameObjects.Sprite | null,
    riderSprite: Phaser.GameObjects.Sprite,
    mountData: TamedMountData | null,
    facing: 'left' | 'right' | 'up' | 'down',
    moving: boolean,
    isRunning: boolean
  ): void {
    if (!mountSprite || !mountSprite.active || !mountData) return;
    const visuals = getHorseCoatVisuals(mountData.coat);
    const isBarley = mountData.coat === 'barley';

    const bob = moving ? Math.abs(Math.sin(this.elapsed * (isRunning ? 13 : 9.5))) * 4.3 : 0;
    const riderSlot: 'lead' | 'companion' | 'third' =
      riderSprite === this.player ? 'lead' : riderSprite === this.companion ? 'companion' : 'third';
    const riderId: MountedRiderId = resolveMountedRiderId(riderSlot, {
      isLlewParty: gameStore.isLlewPartyActive(),
      isPembertonAbsent: gameStore.isPembertonAbsent(),
      isNickInParty: gameStore.isNickActiveInParty(),
    });
    const { dx: mountDx, dy: mountDy } = getMountedHorseAnchorOffset(riderId, facing, moving, 'overworld');
    mountSprite.setPosition(riderSprite.x + mountDx, riderSprite.y + mountDy - bob);

    const applyHorseScale = (sideMode: boolean, fallbackX: number, fallbackY = fallbackX) => {
      const targetH = sideMode ? visuals.targetHeightSide : visuals.targetHeightVert;
      if (targetH) {
        const fh = mountSprite.frame?.realHeight || mountSprite.frame?.height || 256;
        const s = getHorseScaleForHeight(mountSprite.texture.key, targetH, fh);
        const sx = s * (visuals.stockyScaleX ?? 1.0);
        mountSprite.setScale(sx, s);
      } else {
        mountSprite.setScale(fallbackX, fallbackY);
      }
    };

    if (facing === 'down') {
      mountSprite.setDepth(riderSprite.y + 1);
      riderSprite.setDepth(riderSprite.y - 1);
      mountSprite.setFlipX(false);
      if (isBarley) {
        mountSprite.clearTint();
        const targetAnim = isRunning ? 'barley-riding-run-front' : 'barley-riding-walk-front';
        if (moving && this.anims.exists(targetAnim)) {
          mountSprite.setScale(isRunning ? 0.322 : 0.32);
          if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== targetAnim) {
            mountSprite.play(targetAnim);
          }
        } else {
          if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
          if (mountSprite.texture.key !== 'barley_riding_front') mountSprite.setTexture('barley_riding_front');
          mountSprite.setScale(0.324);
        }
      } else {
        const frontAnim =
          isRunning && visuals.frontRunAnim ? visuals.frontRunAnim : visuals.frontWalkAnim ?? 'wild-horse-front-walk';
        const frontTex =
          visuals.frontTextureKey && this.textures.exists(visuals.frontTextureKey)
            ? visuals.frontTextureKey
            : 'wild_horse_front';
        if (visuals.frontTextureKey) {
          mountSprite.clearTint();
        } else {
          mountSprite.setTint(visuals.directionalTint);
        }
        if (moving && this.anims.exists(frontAnim)) {
          if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== frontAnim) {
            mountSprite.play(frontAnim);
          }
          mountSprite.anims.timeScale = visuals.frontRunAnim ? 1.0 : isRunning ? 1.55 : 1.0;
        } else {
          if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
          if (mountSprite.texture.key !== frontTex) mountSprite.setTexture(frontTex);
        }
        applyHorseScale(false, 0.55, 0.5);
      }
    } else if (facing === 'up') {
      mountSprite.setDepth(riderSprite.y - 1);
      riderSprite.setDepth(riderSprite.y + 1);
      mountSprite.setFlipX(false);
      if (isBarley) {
        mountSprite.clearTint();
        const targetAnim = isRunning ? 'barley-riding-run-back' : 'barley-riding-walk-back';
        if (moving && this.anims.exists(targetAnim)) {
          mountSprite.setScale(isRunning ? 0.31 : 0.305);
          if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== targetAnim) {
            mountSprite.play(targetAnim);
          }
        } else {
          if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
          if (mountSprite.texture.key !== 'barley_riding_back') mountSprite.setTexture('barley_riding_back');
          mountSprite.setScale(0.196);
        }
      } else {
        const backAnim =
          isRunning && visuals.backRunAnim ? visuals.backRunAnim : visuals.backWalkAnim ?? 'wild-horse-back-walk';
        const backTex =
          visuals.backTextureKey && this.textures.exists(visuals.backTextureKey)
            ? visuals.backTextureKey
            : 'wild_horse_back';
        if (visuals.backTextureKey) {
          mountSprite.clearTint();
        } else {
          mountSprite.setTint(visuals.directionalTint);
        }
        if (moving && this.anims.exists(backAnim)) {
          if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== backAnim) {
            mountSprite.play(backAnim);
          }
          mountSprite.anims.timeScale = visuals.backRunAnim ? 1.0 : isRunning ? 1.55 : 1.0;
        } else {
          if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
          if (mountSprite.texture.key !== backTex) mountSprite.setTexture(backTex);
        }
        applyHorseScale(false, 0.53, 0.49);
      }
    } else {
      mountSprite.setDepth(riderSprite.y - 1);
      riderSprite.setDepth(riderSprite.y + 1);
      mountSprite.clearTint();
      mountSprite.setFlipX(facing === 'left');
      const targetAnim = isRunning ? visuals.runAnim : visuals.walkAnim;
      if (moving && this.anims.exists(targetAnim)) {
        if (!mountSprite.anims.isPlaying || mountSprite.anims.currentAnim?.key !== targetAnim) {
          mountSprite.play(targetAnim);
        }
        mountSprite.anims.timeScale = 1.0;
        if (isBarley) {
          mountSprite.setScale(isRunning ? 0.654 : 0.425);
        } else {
          applyHorseScale(true, 0.57);
        }
      } else {
        if (mountSprite.anims.isPlaying) mountSprite.anims.stop();
        if (mountSprite.texture.key !== visuals.textureKey) mountSprite.setTexture(visuals.textureKey);
        if (isBarley) {
          mountSprite.setScale(0.354);
        } else {
          applyHorseScale(true, 0.57);
        }
      }
    }
  }

  private isNearStoryEventZone(x: number, y: number, extraPad = 0): boolean {
    const zones: Array<{ x: number; y: number; r: number }> = [
      { x: NPC_LOCATIONS.milestone1.x, y: NPC_LOCATIONS.milestone1.y, r: 650 },
      { x: NPC_LOCATIONS.sableCurioCart.x, y: NPC_LOCATIONS.sableCurioCart.y, r: 440 },
      { x: NPC_LOCATIONS.milestoneMid.x, y: NPC_LOCATIONS.milestoneMid.y, r: 650 },
      { x: 11850, y: 2600, r: 780 }, // Cloaked stranger sighting near Heatherburn Brook
      { x: NPC_LOCATIONS.llewRoadblock.x, y: NPC_LOCATIONS.llewRoadblock.y, r: 720 },
      { x: NPC_LOCATIONS.morwenApparition.x, y: NPC_LOCATIONS.morwenApparition.y, r: 650 },
      { x: 22800, y: 1180, r: 650 }, // Eastern Watchpost Gate
      { x: NPC_LOCATIONS.milestone2.x, y: NPC_LOCATIONS.milestone2.y, r: 740 },
      { x: 27400, y: 1120, r: 760 }, // Northern road ambush
      { x: STANDING_STONES_CENTER.x, y: STANDING_STONES_CENTER.y, r: 860 },
    ];
    if (this.llewEncounterPos && !gameStore.seenStoryBeats.has('llew_roadblock_retreated')) {
      zones.push({ x: this.llewEncounterPos.x, y: this.llewEncounterPos.y, r: 650 });
    }
    const reunionSpot = gameStore.quest.morwenReunionSpot ?? { x: 17260, y: -460 };
    zones.push({ x: reunionSpot.x, y: reunionSpot.y, r: 520 });
    for (const z of zones) {
      if (Math.hypot(x - z.x, y - z.y) < z.r + extraPad) return true;
    }
    return false;
  }

  private notifyStoryEventTriggered(graceSeconds = 18): void {
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    this.storyEventGraceTimer = Math.max(this.storyEventGraceTimer, graceSeconds);
    this.livingWorld?.suppressForStoryEvent();
    if (this.activeRoadEvent && !this.activeRoadEvent.departing) {
      this.departRandomRoadEvent();
    }
    this.roadEventCooldown = Math.max(this.roadEventCooldown, 45);
  }

  private findBestInteractive(x: number, y: number, yOffset = 0): InteractivePoint | null {
    const isLowPriorityProp = (id: string) =>
      id.startsWith('eastern_frontier_gate_') ||
      id === 'briarhollow_wynthorn_statue' ||
      id.startsWith('milestone_');
    const isHighPriorityNpc = (id: string) =>
      id === 'eastern_gate_warden_fenwick' ||
      id === 'briarhollow_elder_halvard' ||
      id === 'briarhollow_hunter_trainer' ||
      id === 'briarhollow_herbalist' ||
      id === 'briarhollow_innkeeper' ||
      id === 'llew_brothers' ||
      id === 'milepost2_sullivan' ||
      id === 'warden_mael' ||
      this.villageNpcInteractiveIds.has(id);

    let best: InteractivePoint | null = null;
    let bestScore = Infinity;
    for (const pt of this.interactives) {
      if (!this.isInteractiveAvailable(pt)) continue;
      const dist = Phaser.Math.Distance.Between(x, y, pt.x, pt.y + yOffset);
      if (dist > pt.radius + 32) continue;
      let score = dist;
      if (pt.id === 'dismount_active_horse') score += 500;
      else if (isHighPriorityNpc(pt.id)) score -= 65;
      else if (isLowPriorityProp(pt.id)) score += 45;
      if (score < bestScore) {
        bestScore = score;
        best = pt;
      }
    }
    return best;
  }

  private isInteractiveAvailable(pt: InteractivePoint): boolean {
    if (!gameStore.quest.manorUnlocked && pt.id.startsWith('manor_ghost_')) {
      return false;
    }
    if (gameStore.quest.easternGateUnlocked && pt.id.startsWith('eastern_frontier_gate_')) {
      return false;
    }
    if (!gameStore.quest.morwenUnlocked && pt.id === 'morwen_apparition') {
      return false;
    }
    if (
      gameStore.crimsonDuskActive &&
      (this.villageNpcInteractiveIds.has(pt.id) ||
        pt.id === 'npc_shepherd_callum' ||
        pt.id === 'npc_collie_bramble' ||
        pt.id === 'passing_horse_rider' ||
        pt.id.startsWith('npc_farmer_') ||
        pt.id.startsWith('wild_herbalist_') ||
        pt.id.endsWith('_settler'))
    ) {
      return false;
    }
    return true;
  }

  private isCampOrTentInteractive(pt: InteractivePoint): boolean {
    return (
      pt.id === 'starter_bottom_campsite' ||
      pt.id === 'briarhollow_vespera_tent' ||
      pt.id.startsWith('warden_tent_') ||
      pt.id.startsWith('campfire_') ||
      pt.id.includes('tent') ||
      pt.id.includes('camp') ||
      pt.label.startsWith('Shelter ') ||
      pt.label.startsWith('Rest ')
    );
  }

  private isBuildingInteractive(pt: InteractivePoint): boolean {
    if (pt.id === 'briarhollow_stable') return false;
    return (
      pt.id === 'briarhollow_library' ||
      pt.id === 'briarhollow_inn' ||
      pt.id === 'haunted_manor_entrance' ||
      pt.id === 'abandoned_farmhouse_door' ||
      pt.id.startsWith('dungeon_') ||
      pt.id.startsWith('crypt_') ||
      pt.label.startsWith('Enter ')
    );
  }

  private showDismountNotice(message = 'Dismount first (press Space Bar) before entering!'): void {
    if (!this.player) return;
    const now = this.time.now;
    if (now < this.dismountNoticeUntilMs) return;
    this.dismountNoticeUntilMs = now + 2600;
    audioManager.playSfx('click');
    const notice = this.add
      .text(this.player.x, this.player.y - 138, message, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#ffe89c',
        backgroundColor: '#2a1a10e8',
        padding: { x: 10, y: 5 },
        stroke: '#1b1008',
        strokeThickness: 2,
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(this.player.y + 160);
    const holdMs = Math.max(3200, Math.min(5800, 2200 + message.length * 42));
    this.tweens.add({
      targets: notice,
      y: notice.y - 14,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: notice,
      y: notice.y - 30,
      alpha: 0,
      delay: holdMs,
      duration: 950,
      ease: 'Quad.easeIn',
      onComplete: () => notice.destroy(),
    });
  }

  private invokeInteractive(pt: InteractivePoint): void {
    if (gameStore.mounted) {
      if (this.isCampOrTentInteractive(pt)) {
        this.showDismountNotice('Dismount first (press Space Bar) before using tents or campfires!');
        return;
      }
      if (this.isBuildingInteractive(pt)) {
        this.showDismountNotice('Dismount first (press Space Bar) before entering!');
        return;
      }
    }
    pt.onInteract();
  }

  private isInsideStartingZone(x: number, y: number): boolean {
    return x <= STARTING_ZONE_BOUNDS.wallX && y >= STARTING_ZONE_BOUNDS.wallTopY;
  }

  private getEffectiveOverworldKind(baseKind: EnemyKind, spawnId: string): EnemyKind {
    if (!gameStore.crimsonDuskActive || spawnId.startsWith('start_zone_')) {
      return baseKind;
    }
    return CRIMSON_DUSK_VARIANT_MAP[baseKind] ?? baseKind;
  }

  private createCrimsonDuskOverlay(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    // Soft watercolor atmospheric wash for dynamic weather (sits below Crimson Dusk so Dusk always harmonizes cleanly)
    this.weatherTintRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x22364a, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(7550);
    this.lightningFlashRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0xdbeeff, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0)
      .setDepth(7555);
    // Deep rolling fog atmospheric wash (lingers across the overworld from Lanternwood Camp until Fog-Crowned Sanctum is cleared)
    const sanctumFogLingering =
      gameStore.seenStoryBeats.has('reaver_awakening') && !gameStore.quest.reaverSlain;
    this.deepFogOverlayRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0xcad6e8, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setAlpha(sanctumFogLingering ? 0.22 : 0)
      .setDepth(7560);
    if (sanctumFogLingering) {
      this.deepFogActive = true;
      this.spawnDeepFogBands(1, 0, 0.68);
    }
    // IMPORTANT: fillAlpha MUST be 1 (not 0), otherwise setAlpha() multiplies by fillAlpha=0 and stays invisible!
    // Center at screen midpoint with 2.5x size so zoomed-out cameras never reveal unshaded borders.
    this.crimsonOverlayRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x16030a, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(9500);
    this.crimsonGlowOverlay = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.5, viewH * 2.5, 0x8e1222, 1)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setAlpha(0)
      .setDepth(9501);

    // Semi-transparent storybook Story Quest Direction Compass Arrow resting along the viewport edge
    const compassGfx = this.add.graphics();
    // Subtle warm halo disc behind the arrow
    compassGfx.fillStyle(0x2a1b10, 0.42);
    compassGfx.fillCircle(0, 0, 22);
    compassGfx.lineStyle(2, 0xf2cf7e, 0.85);
    compassGfx.strokeCircle(0, 0, 22);
    // Crisp pointed golden compass arrowhead pointing along +X (rotated cleanly to target angle)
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
      .setDepth(9620);
  }

  private resizeCrimsonDuskOverlay(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    this.weatherTintRect?.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
    this.lightningFlashRect?.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
    this.deepFogOverlayRect?.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
    this.crimsonOverlayRect?.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
    this.crimsonGlowOverlay?.setPosition(viewW * 0.5, viewH * 0.5).setSize(viewW * 2.5, viewH * 2.5);
  }

  private getPrimaryStoryQuestTarget(): { x: number; y: number } | null {
    if (gameStore.isLlewPartyActive()) return null;
    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;
    const llewDone =
      Boolean(q.hawkeDefeated && q.orionDefeated && q.pembertonDefeated) || Boolean(q.llewAmbushCleared);

    if (!q.completed) {
      return { x: NPC_LOCATIONS.warden.x, y: NPC_LOCATIONS.warden.y };
    }
    if (!llewDone) {
      const headToTown = !seen.has('llew_town_intercept') && !seen.has('llew_brothers_clash');
      return headToTown
        ? { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y }
        : { x: NPC_LOCATIONS.llewRoadblock.x, y: NPC_LOCATIONS.llewRoadblock.y };
    }
    if (llewDone && !q.easternGateUnlocked && !q.sullivanJoined && (q.deepInvestigationStage ?? 0) >= 1) {
      const stage = q.deepInvestigationStage ?? 1;
      if (stage === 1) return { x: BRIARHOLLOW_CENTER.x + 805, y: BRIARHOLLOW_CENTER.y - 220 };
      if (stage === 2) return { x: 22704, y: 1104 };
      if (stage === 3) return { x: BRIARHOLLOW_CENTER.x + 75, y: BRIARHOLLOW_CENTER.y + 80 };
      if (stage === 4) return { x: BRIARHOLLOW_CENTER.x + 85, y: BRIARHOLLOW_CENTER.y - 495 };
      if (stage === 5) return { x: NPC_LOCATIONS.nickWagon.x, y: NPC_LOCATIONS.nickWagon.y };
      if (stage === 6) return { x: HAUNTED_MANOR_CENTER.x, y: HAUNTED_MANOR_CENTER.y };
      if (stage === 7) return { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y };
      if (stage === 8) return { x: BRIARHOLLOW_CENTER.x + 75, y: BRIARHOLLOW_CENTER.y + 80 };
      return { x: 22704, y: 1104 };
    }
    if (!q.sullivanJoined) {
      return { x: STANDING_STONES_CENTER.x, y: STANDING_STONES_CENTER.y };
    }
    if (!q.reaverSlain && !seen.has('reaver_awakening')) {
      return { x: HIGHLAND_CAMP_TENT_POS.x, y: HIGHLAND_CAMP_TENT_POS.y };
    }
    if (!q.reaverSlain) {
      const sanctum = DUNGEONS.find((d) => d.id === 'reaver_sanctum');
      if (sanctum) return { x: sanctum.x, y: sanctum.y };
    }
    if (q.sullivanJoined && q.reaverSlain) {
      if (seen.has('mercy_mission_pemberton_intercept')) {
        if (!seen.has('mercy_mission_horses_stabled')) {
          return { x: BRIARHOLLOW_CENTER.x + 755, y: BRIARHOLLOW_CENTER.y + 370 };
        }
        return { x: MERCY_MISSION_CARRIAGE_POS.x, y: MERCY_MISSION_CARRIAGE_POS.y };
      }
      if (seen.has('home_hearth_morning_wake')) {
        if (seen.has('morwen_northern_reunion_done')) {
          return { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y };
        }
        const cluesFound = Math.min(5, Math.max(0, q.morwenCluesFound ?? 0));
        if (cluesFound < 5) {
          return q.morwenClueSpots?.[cluesFound] ?? { x: 17150, y: 420 };
        }
        return q.morwenReunionSpot ?? { x: 17280, y: -420 };
      }
      if (seen.has('home_hearth_hawke_greeting')) {
        return { x: BRIARHOLLOW_CENTER.x - 660, y: BRIARHOLLOW_CENTER.y - 145 };
      }
      return { x: BRIARHOLLOW_CENTER.x, y: BRIARHOLLOW_CENTER.y };
    }
    return null;
  }

  private getTrackedQuestTarget(): { x: number; y: number } | null {
    if (gameStore.isLlewPartyActive()) return null;
    const trackedId = gameStore.trackedQuestId || 'main';
    if (gameStore.trackedQuestManual && trackedId !== 'main') {
      if (trackedId === 'morwen') {
        const stage = gameStore.quest.morwenCurseQuestStage ?? 0;
        if (stage === 2) {
          return { x: BRIARHOLLOW_CENTER.x + 85, y: BRIARHOLLOW_CENTER.y - 495 };
        }
        if (stage >= 1) {
          return { x: NPC_LOCATIONS.morwenApparition.x, y: NPC_LOCATIONS.morwenApparition.y };
        }
      } else if (trackedId.startsWith('bounty:')) {
        const bId = trackedId.slice('bounty:'.length);
        const b = BRIARHOLLOW_BOUNTIES.find((entry) => entry.id === bId);
        if (b && !gameStore.claimedBounties.has(b.id)) {
          if (gameStore.slainBounties.has(b.id)) {
            return { x: BRIARHOLLOW_CENTER.x + 210, y: BRIARHOLLOW_CENTER.y + 45 };
          }
          return { x: b.x, y: b.y };
        }
      } else if (trackedId.startsWith('book:')) {
        const bookId = trackedId.slice('book:'.length);
        if (!gameStore.returnedBooks.has(bookId)) {
          if (gameStore.foundBooks.has(bookId)) {
            return { x: BRIARHOLLOW_CENTER.x + 85, y: BRIARHOLLOW_CENTER.y - 495 };
          }
          const bookInter = this.interactives.find((it) => it.id === `book_${bookId}` || it.id === `lost_book_${bookId}`);
          if (bookInter) return { x: bookInter.x, y: bookInter.y };
          return { x: BRIARHOLLOW_CENTER.x + 85, y: BRIARHOLLOW_CENTER.y - 495 };
        }
      } else if (trackedId === 'merchant') {
        const mq = gameStore.getMerchantQuestStatus();
        if (mq) {
          return { x: NPC_LOCATIONS.nickWagon.x, y: NPC_LOCATIONS.nickWagon.y };
        }
      } else if (trackedId.startsWith('dungeon:')) {
        const dunId = trackedId.slice('dungeon:'.length);
        const dun = DUNGEONS.find((d) => d.id === dunId);
        if (dun && !gameStore.clearedDungeons.has(dun.id)) {
          return { x: dun.x, y: dun.y };
        }
      }
    }
    return this.getPrimaryStoryQuestTarget();
  }

  private updateQuestCompass(dt: number): void {
    const container = this.questCompassContainer;
    if (!container || !container.active) return;

    const target = gameStore.questCompassEnabled ? this.getTrackedQuestTarget() : null;
    const blocked =
      !target ||
      this.dialogueOpen ||
      this.transitioningToBattle ||
      this.campRestSequenceActive ||
      this.storyEventSequenceActive;

    const dist = target ? Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) : 0;
    const shouldShow = !blocked && dist > 340;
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

    // Smooth shortest-angle damping so the arrow rotates steadily without jitter
    if (!this.questCompassInitialized) {
      this.questCompassAngle = rawAngle;
    } else {
      const diff = Phaser.Math.Angle.Wrap(rawAngle - this.questCompassAngle);
      this.questCompassAngle = Phaser.Math.Angle.Wrap(this.questCompassAngle + diff * (1 - Math.exp(-6.5 * dt)));
    }

    // Project smoothed direction onto the viewport edge rectangle (hugging the window edge cleanly)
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

  private distToPolyline(px: number, py: number, pts: Array<{ x: number; y: number }>): number {
    let minD = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lenSq = dx * dx + dy * dy;
      const t = lenSq > 0 ? Phaser.Math.Clamp(((px - a.x) * dx + (py - a.y) * dy) / lenSq, 0, 1) : 0;
      const cx = a.x + dx * t;
      const cy = a.y + dy * t;
      const d = Math.hypot(px - cx, py - cy);
      if (d < minD) minD = d;
    }
    return minD;
  }

  private isPointOnRoad(px: number, py: number, extraPad = 0): boolean {
    const mainPath = this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS;
    const southCobblePath =
      this.southCobbleRoadSplineWorld.length >= 2 ? this.southCobbleRoadSplineWorld : SOUTH_CROSSROADS_COBBLE_ROAD;
    const branchPaths = this.branchRoadSplinesWorld.length > 0 ? this.branchRoadSplinesWorld : BRANCH_ROADS;
    // Main cobblestone highway & southbound crossroads highway clearance
    if (this.distToPolyline(px, py, mainPath) < 124 + extraPad) return true;
    if (this.distToPolyline(px, py, southCobblePath) < 124 + extraPad) return true;
    // Branching wagon trails & dirt footpaths clearance (exact Catmull-Rom splines)
    for (const branch of branchPaths) {
      if (this.distToPolyline(px, py, branch) < 98 + extraPad) return true;
    }
    // Starting area circular cobblestone loop (and inner campfire ring when placing trees/props)
    const ldx = (px - 500) / (180 + extraPad);
    const ldy = (py - 3810) / (140 + extraPad);
    const loopNorm = Math.hypot(ldx, ldy);
    if (extraPad > 0 ? loopNorm < 1.48 : loopNorm > 0.58 && loopNorm < 1.48) return true;
    // Side-trail clearings (West Hollow, East Overlook, Nick's Wagon, Moorland Graveyard)
    if (Math.hypot(px - 880, py - 1820) < 155 + extraPad) return true;
    if (Math.hypot(px - 20700, py - 2820) < 165 + extraPad) return true;
    if (Math.hypot(px - NPC_LOCATIONS.nickWagon.x, py - (NPC_LOCATIONS.nickWagon.y + 8)) < 190 + extraPad) return true;
    if (Math.hypot(px - (GRAVEYARD_BOUNDS.centerX - 180), py - GRAVEYARD_BOUNDS.y) < 130 + extraPad) return true;
    // Briarhollow Village cobblestone square & Standing Stones clearing
    if (Math.hypot(px - BRIARHOLLOW_CENTER.x, py - BRIARHOLLOW_CENTER.y) < 280 + extraPad) return true;
    if (Math.hypot(px - STANDING_STONES_CENTER.x, py - STANDING_STONES_CENTER.y) < 210 + extraPad) return true;
    return false;
  }

  private getSurfaceType(px: number, py: number): 'cobble' | 'dirt' | 'grass' {
    const mainPath = this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS;
    const southCobblePath =
      this.southCobbleRoadSplineWorld.length >= 2 ? this.southCobbleRoadSplineWorld : SOUTH_CROSSROADS_COBBLE_ROAD;
    if (this.distToPolyline(px, py, mainPath) < 82) return 'cobble';
    if (this.distToPolyline(px, py, southCobblePath) < 82) return 'cobble';
    const ldx = (px - 500) / 180;
    const ldy = (py - 3810) / 140;
    const loopNorm = Math.hypot(ldx, ldy);
    if (loopNorm > 0.65 && loopNorm < 1.35) return 'cobble';
    if (Math.hypot(px - BRIARHOLLOW_CENTER.x, py - BRIARHOLLOW_CENTER.y) < 235) return 'cobble';
    if (Math.hypot(px - STANDING_STONES_CENTER.x, py - STANDING_STONES_CENTER.y) < 185) return 'cobble';

    const branchPaths = this.branchRoadSplinesWorld.length > 0 ? this.branchRoadSplinesWorld : BRANCH_ROADS;
    for (const branch of branchPaths) {
      if (this.distToPolyline(px, py, branch) < 68) return 'dirt';
    }
    if (
      Math.hypot(px - 880, py - 1820) < 140 ||
      Math.hypot(px - 6960, py - 2820) < 145 ||
      Math.hypot(px - NPC_LOCATIONS.nickWagon.x, py - (NPC_LOCATIONS.nickWagon.y + 8)) < 165 ||
      Math.hypot(px - 5460, py - 3240) < 115
    ) {
      return 'dirt';
    }
    return 'grass';
  }

  private spawnFootstepPuff(x: number, y: number, surface: 'cobble' | 'dirt' | 'grass', moveDx: number, moveDy: number): void {
    const moveLen = Math.hypot(moveDx, moveDy) || 1;
    const backX = -moveDx / moveLen;
    const backY = -moveDy / moveLen;
    const footX = x + this.stepSide * 5;
    const footY = y - 4;
    const count = surface === 'dirt' ? 3 : 2;

    for (let i = 0; i < count; i++) {
      const tint =
        surface === 'cobble'
          ? i % 2 === 0
            ? 0xdcd1bc
            : 0xc8bca4
          : surface === 'dirt'
            ? i % 2 === 0
              ? 0xc29e70
              : 0xa68356
            : i % 2 === 0
              ? 0x87ad67
              : 0xaac47c;
      const baseScale =
        surface === 'dirt'
          ? Phaser.Math.FloatBetween(0.24, 0.38)
          : surface === 'cobble'
            ? Phaser.Math.FloatBetween(0.18, 0.29)
            : Phaser.Math.FloatBetween(0.16, 0.26);
      const puff = this.add
        .image(
          footX + Phaser.Math.FloatBetween(-5, 5),
          footY + Phaser.Math.FloatBetween(-3, 2),
          'soft_glow'
        )
        .setTint(tint)
        .setScale(baseScale)
        .setAlpha(surface === 'dirt' ? 0.46 : surface === 'cobble' ? 0.36 : 0.44)
        .setDepth(y - 3);
      this.footstepParticles.push({
        sprite: puff,
        vx: backX * Phaser.Math.FloatBetween(12, 26) + Phaser.Math.FloatBetween(-12, 12),
        vy: backY * Phaser.Math.FloatBetween(6, 16) - Phaser.Math.FloatBetween(12, 26),
        life: 0,
        maxLife: Phaser.Math.FloatBetween(0.28, 0.44),
        baseScale,
      });
    }
  }

  private findOffRoadGrassPosition(x: number, y: number, extraPad = 0): { x: number; y: number } {
    if (!this.isPointOnRoad(x, y, extraPad) && !this.isBlockedByTerrain(x, y)) {
      return { x, y };
    }
    for (let radius = 48; radius <= 460; radius += 36) {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const cx = Phaser.Math.Clamp(x + Math.cos(ang) * radius, 120, WORLD_WIDTH - 120);
        const cy = Phaser.Math.Clamp(y + Math.sin(ang) * radius, 140, WORLD_HEIGHT - 120);
        if (!this.isPointOnRoad(cx, cy, extraPad) && !this.isBlockedByTerrain(cx, cy)) {
          return { x: Math.round(cx), y: Math.round(cy) };
        }
      }
    }
    return this.findDryLandPosition(x, y);
  }

  private syncCrimsonDuskVisuals(immediate = false): void {
    const active = gameStore.crimsonDuskActive;

    // Hide or restore Briarhollow Village outdoor NPCs (they shelter inside their homes during Crimson Dusk)
    for (const obj of this.villageNpcObjects) {
      if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Image).setVisible === 'function') {
        (obj as Phaser.GameObjects.Image).setVisible(!active);
      }
    }

    // Automatically transform Sullivan's overworld sprite into his Veiled Remnant form during Crimson Dusk
    // (skip while his first-time kneeling-in-pain transformation sequence is actively playing)
    if (
      this.sullivanSprite &&
      gameStore.quest.sullivanJoined &&
      !gameStore.isLlewPartyActive() &&
      !gameStore.isNickActiveInParty() &&
      !this.sullivanTransformAnimActive
    ) {
      const targetTex = active ? 'sullivan_veiled' : 'sullivan';
      if (this.sullivanSprite.texture.key !== targetTex) {
        this.sullivanSprite.setTexture(targetTex);
      }
    }

    // Tint drifting fog wisps crimson-ash during Crimson Dusk, pale mist otherwise
    for (const f of this.fogWisps) {
      if (active) {
        f.sprite.setTint(0xd87482);
      } else {
        f.sprite.clearTint();
      }
    }

    // Animate or set atmospheric dark crimson/night sky & fog overlay
    const targetDarkAlpha = active ? 0.50 : 0;
    const targetGlowAlpha = active ? 0.44 : 0;
    if (this.crimsonOverlayRect && this.crimsonGlowOverlay) {
      this.tweens.killTweensOf(this.crimsonOverlayRect);
      this.tweens.killTweensOf(this.crimsonGlowOverlay);
      if (immediate) {
        this.crimsonOverlayRect.setAlpha(targetDarkAlpha);
        this.crimsonGlowOverlay.setAlpha(targetGlowAlpha);
      } else {
        this.tweens.add({
          targets: this.crimsonOverlayRect,
          alpha: targetDarkAlpha,
          duration: 1100,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: this.crimsonGlowOverlay,
          alpha: targetGlowAlpha,
          duration: 1100,
          ease: 'Sine.easeInOut',
        });
      }
    }
  }

  private enterBriarhollowInterior(
    interiorId: 'inn' | 'library' | 'stable' | 'abandoned_farmhouse',
    returnX: number,
    returnY: number
  ): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    if (interiorId !== 'abandoned_farmhouse' && gameStore.quest.sullivanJoined && gameStore.crimsonDuskActive) {
      this.showDismountNotice('Cannot enter town buildings while your companion is transformed — wait for the night haze to pass!');
      return;
    }
    if (gameStore.mounted) {
      if (interiorId === 'stable') {
        this.dismountHorses();
      } else {
        this.showDismountNotice('Dismount first (press Space Bar) before entering!');
        return;
      }
    }
    this.transitioningToBattle = true;
    audioManager.unlock();
    audioManager.playSfx('click');
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    gameStore.playerPos = { x: Math.round(returnX), y: Math.round(returnY) };
    this.cameras.main.fadeOut(220, 18, 12, 8);
    this.time.delayedCall(230, () => {
      this.scene.start('InteriorScene', {
        interiorId,
        returnPos: { x: Math.round(returnX), y: Math.round(returnY) },
      });
    });
  }

  private openWynthornStatueDialogue(): void {
    audioManager.playSfx('click');
    const hasSul = gameStore.quest.sullivanJoined;
    const alreadyBlessed = gameStore.seenStoryBeats.has('wynthorn_statue_blessing');
    const ribbons = gameStore.silverRibbons;
    const activeWynBuff =
      gameStore.activeMealBuff?.recipeId === 'wynthorn_silver_ribbon' ? gameStore.activeMealBuff : null;

    const sullivanLine = hasSul
      ? '\n\nSullivan looks up at the carved feathered wings with quiet reverence: "Even among my people, the tales of Wyndham were spoken kindly—a guardian spirit who never judged mortal from veiled, only shielded the hearth from winter\'s dark."'
      : '';
    const ribbonStatus =
      ribbons > 0
        ? `\n\n(Silver Ribbons in satchel: ${ribbons}${activeWynBuff ? ` • Active Blessing: ${activeWynBuff.battlesLeft} battle(s) left` : ''})`
        : `\n\n(Silver Ribbons in satchel: 0 — Ask Innkeeper Bram in Briarhollow Square for a woven Silver Ribbon!)`;

    const actions: DialoguePayload['actions'] = [];

    const pathTrialReady = gameStore.isMasteryTrialAvailable('path');
    const pathTrialDone = gameStore.hasCompletedMasteryTrial('path');
    const pathActiveJob = gameStore.getActiveAdvancedJob('path');

    if (pathTrialReady) {
      actions.push({
        label: "✦ Begin Path's Level 20 Mastery Trial (Seek Wyndham's Blessing)",
        primary: true,
        onClick: () => this.openPathMasteryTrial(),
      });
    } else if (pathTrialDone) {
      actions.push({
        label: `✦ Switch Path's Advanced Job (Current: ${pathActiveJob?.title ?? 'None'})`,
        primary: true,
        onClick: () => this.openPathJobSelection(true),
      });
    }

    if (ribbons > 0) {
      actions.push({
        label: `Tie a Silver Ribbon at Wyndham's Paws (${ribbons} left • +18% ATK, +15% DEF, +12% Crit • 4 Battles)`,
        primary: !pathTrialReady && !pathTrialDone,
        onClick: () => {
          const buff = gameStore.offerSilverRibbonToWynthorn();
          if (!buff) return;
          audioManager.playSfx('ward');
          const wynX = BRIARHOLLOW_CENTER.x + 185;
          const wynY = BRIARHOLLOW_CENTER.y - 45;
          this.spawnGatherBurst(wynX, wynY - 72, 0xd8ecff);
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Statue of Wyndham • Silver-Wing Ritual',
            portrait: hasSul ? 'trio' : 'duo',
            speakerTone: 'path',
            body:
              'You kneel beside the mossy pedestal and knot a woven silver ribbon around the carved wolf\'s paw. A rush of crisp, starlit wind sweeps down from the high ridges, wrapping the entire party in a shimmer of silvery feathers!\n\n' +
              'Path exhales in wonder as his oak staff hums softly: "Feel that warmth, Cutlass? Wyndham\'s wings are watching over us!"\n\n' +
              '✦ Received Wyndham\'s Silver-Wing Blessing (4 Battles):\n' +
              '• +18% Party ATK & +15% Party DEF\n' +
              '• +12% Critical Hit Chance\n' +
              '• +3 WP Regeneration per turn & +12 HP at battle start!',
            actions: [
              {
                label: 'Carry Wyndham\'s Blessing Onward',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          });
        },
      });
    }

    actions.push(
      {
        label: '"Why do villagers tie silver ribbons at his paws?"',
        primary: ribbons === 0,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Path Dunning • Common Folk Lore of Wyndham',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Path chuckles gently, brushing a stray clover blossom beside the plinth:\n\n' +
              '"A silver ribbon is a simple traveler\'s prayer—for steady boots, a warm supper, and safe return before the fog thickens. Innkeeper Bram keeps fresh silver ribbons behind the hearth counter for folk heading north. Tie one at Wyndham\'s paws before a tough fight, and folk swear his silvery wings lend strength to your blade!"\n\n' +
              'Brent grins, offering the stone wolf a brisk, respectful salute with his gloved hand: "Well then, Wyndham—keep an eye on this stubborn healer for me, alright? He\'s got his hands full keeping up with my footwork!"',
            actions: [
              {
                label: 'Step Back Warmly',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          });
        },
      },
      {
        label: alreadyBlessed
          ? 'Offer a Quiet Prayer to Wyndham'
          : 'Offer a Quiet Prayer to Wyndham (+10 Party HP & +8 Party WP)',
        onClick: () => {
          audioManager.playSfx('heal');
          if (!alreadyBlessed) {
            gameStore.seenStoryBeats.add('wynthorn_statue_blessing');
            gameStore.stats.hp = Math.min(gameStore.stats.maxHp, gameStore.stats.hp + 10);
            gameStore.stats.mp = Math.min(gameStore.stats.maxMp, gameStore.stats.mp + 8);
            gameStore.companion.hp = Math.min(gameStore.companion.maxHp, gameStore.companion.hp + 10);
            gameStore.companion.mp = Math.min(gameStore.companion.maxMp, gameStore.companion.mp + 8);
            if (gameStore.quest.sullivanJoined) {
              gameStore.sullivan.hp = Math.min(gameStore.sullivan.maxHp, gameStore.sullivan.hp + 10);
              gameStore.sullivan.mp = Math.min(gameStore.sullivan.maxMp, gameStore.sullivan.mp + 8);
            }
            gameStore.emitHudUpdate();
            void gameStore.saveNow();
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Statue of Wyndham • Silver Breeze',
            portrait: hasSul ? 'trio' : 'duo',
            speakerTone: 'path',
            body:
              'A cool, luminous breeze sweeps gently across Briarhollow Square, ruffling the silver ribbons tied around the pedestal. For a fleeting moment, the carved stone wings seem to shimmer with moonlight.' +
              (!alreadyBlessed ? '\n\n✦ Wyndham\'s Quiet Watch restores +10 HP & +8 WP to the party!' : ''),
            actions: [
              {
                label: 'Continue Journey',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          });
        },
      },
      {
        label: 'Step Back',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Statue of Wyndham • Briarhollow Village Square',
      portrait: hasSul ? 'trio' : 'duo',
      speakerTone: 'path',
      body:
        'Perched atop a moss-draped octagonal pedestal stands a majestic silver-stone statue of a noble winged wolf, its feathered wings swept wide over the village square. Pale silver ribbons and fresh meadow wildflowers are tucked lovingly around its base.\n\n' +
        'Brent squints up at the carved crest, tilting his hat back: "A winged wolf? That\'s a grand piece of stonework, Path—my tutors at House Branwen never mentioned a statue like this. Who is it?"\n\n' +
        'Path smiles warmly, touching one of the silver ribbons: "That\'s Wyndham, Cutlass—the silvery winged wolf guardian of the realm! Noble houses put stock in guild seals and heraldry, sure, but out here among farmers, millers, and common road-folk, everyone knows Wyndham\'s name. Folk say he glides unseen above the misty valleys at night, guiding lost travelers back to the hearth and keeping the worst shadows at bay."' +
        sullivanLine +
        ribbonStatus,
      actions,
    });
  }

  private openPathMasteryTrial(): void {
    audioManager.playSfx('ward');
    const wynX = BRIARHOLLOW_CENTER.x + 185;
    const wynY = BRIARHOLLOW_CENTER.y - 45;
    this.spawnGatherBurst(wynX, wynY - 72, 0xf6e6a8);
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Statue of Wyndham • Path\'s Level 20 Mastery Trial',
      portrait: 'path',
      speakerTone: 'path',
      noAutoSplit: true,
      body:
        'Path steps forward to the mossy pedestal and rests both hands lightly upon his oak staff. A hush settles over Briarhollow Square as silver-white light streams from Wyndham\'s carved wings, swirling gently around Path\'s shoulders.\n\n' +
        'Path breathes deeply, his voice steady and warm: "Every road we\'ve walked, every friend we\'ve shielded... I\'m ready to answer your call, Wyndham. Show me which light will serve them best."\n\n' +
        'Two radiant paths shimmer before Path in the silvery breeze:',
      actions: [
        {
          label: 'Embrace Dawnbringer (Radiant Holy Damage & Party Barriers)',
          primary: true,
          onClick: () => this.finalizePathJobChoice('dawnbringer', false),
        },
        {
          label: 'Embrace Hearth-Alchemist (Stronger Heals, Cleanse & WP Efficiency)',
          onClick: () => this.finalizePathJobChoice('hearth_alchemist', false),
        },
        {
          label: 'Inspect Both Disciplines in Detail',
          onClick: () => this.openPathJobSelection(false),
        },
      ],
    });
  }

  private openPathJobSelection(isSwitch: boolean): void {
    audioManager.playSfx('click');
    const db = ADVANCED_JOBS.dawnbringer;
    const ha = ADVANCED_JOBS.hearth_alchemist;
    const dbProg = gameStore.getAdvancedJobProgress('path', 'dawnbringer');
    const haProg = gameStore.getAdvancedJobProgress('path', 'hearth_alchemist');
    const activeId = gameStore.advancedJobs.path.activeJob;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Statue of Wyndham • Path\'s Advanced Jobs',
      portrait: 'path',
      speakerTone: 'path',
      noAutoSplit: true,
      body:
        'Each Advanced Job tracks its own Mastery Rank (Ranks 1–5) and grants a unique Passive Perk + Signature Mastery Skill in battle:\n\n' +
        `• ${db.title} (Rank ${dbProg?.rank ?? 1}/5)${activeId === 'dawnbringer' ? ' [ACTIVE]' : ''}\n` +
        `  Passive (${db.passiveName}): ${db.passiveSummary}\n` +
        `  Skill (${db.skillName}): ${db.skillSummary}\n\n` +
        `• ${ha.title} (Rank ${haProg?.rank ?? 1}/5)${activeId === 'hearth_alchemist' ? ' [ACTIVE]' : ''}\n` +
        `  Passive (${ha.passiveName}): ${ha.passiveSummary}\n` +
        `  Skill (${ha.skillName}): ${ha.skillSummary}`,
      actions: [
        {
          label:
            activeId === 'dawnbringer'
              ? 'Dawnbringer (Currently Active)'
              : isSwitch
                ? 'Activate Dawnbringer'
                : 'Choose Dawnbringer',
          primary: activeId !== 'dawnbringer',
          onClick: () => {
            if (activeId === 'dawnbringer') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizePathJobChoice('dawnbringer', isSwitch);
          },
        },
        {
          label:
            activeId === 'hearth_alchemist'
              ? 'Hearth-Alchemist (Currently Active)'
              : isSwitch
                ? 'Activate Hearth-Alchemist'
                : 'Choose Hearth-Alchemist',
          primary: activeId === 'dawnbringer',
          onClick: () => {
            if (activeId === 'hearth_alchemist') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizePathJobChoice('hearth_alchemist', isSwitch);
          },
        },
        { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    });
  }

  private finalizePathJobChoice(jobId: 'dawnbringer' | 'hearth_alchemist', isSwitch: boolean): void {
    const res = isSwitch
      ? gameStore.switchAdvancedJob('path', jobId)
      : gameStore.completeMasteryTrialAndSelectJob('path', jobId);
    if (!res.ok || !res.job) return;
    audioManager.playSfx('levelup');
    const wynX = BRIARHOLLOW_CENTER.x + 185;
    const wynY = BRIARHOLLOW_CENTER.y - 45;
    this.spawnGatherBurst(wynX, wynY - 72, jobId === 'dawnbringer' ? 0xffe48a : 0x9ef0b8);
    const prog = gameStore.getAdvancedJobProgress('path');
    gameEvents.emit('ui:show-dialogue', {
      speaker: `✦ Path • ${res.job.title} (Rank ${prog?.rank ?? 1})`,
      portrait: 'path',
      speakerTone: 'path',
      noAutoSplit: true,
      body:
        (isSwitch
          ? `Silver-feathered light settles gently over Path's oak staff as he attunes himself to the ${res.job.title} calling!\n\n`
          : `Wyndham's silvery wings shimmer above Briarhollow Square—blessing Path Dunning as a ${res.job.title}!\n\n`) +
        `✦ Passive Perk — ${res.job.passiveName}: ${res.job.passiveSummary}\n` +
        `✦ Signature Mastery Skill — ${res.job.skillName}: ${res.job.skillSummary}\n\n` +
        'Battles at Level 20 will now earn Mastery Points toward Ranks 2–5. You can view your Mastery Rank in the Party Menu (C) and return to the Statue of Wyndham anytime to switch disciplines.',
      actions: [{ label: 'Carry Wyndham\'s Blessing', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    });
  }

  private enterHauntedManor(returnX: number, returnY: number): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    if (!gameStore.quest.manorUnlocked) {
      audioManager.unlock();
      audioManager.playSfx('click');
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path Dunning',
        portrait: 'path',
        speakerTone: 'path',
        body:
          'Path rests a hand gently on Brent\'s shoulder as the heavy manor doors loom silent above the cracked steps.\n\n' +
          '"Hold on, Cutlass... something about this place doesn\'t feel right. The air is heavy with old sorrow, and we have no business disturbing whatever rests behind those doors. Let\'s leave this house to its peace for now."',
        actions: [
          {
            label: 'Step Back From the Doors',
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
    if (gameStore.mounted) {
      this.showDismountNotice('Dismount first (press Space Bar) before entering!');
      return;
    }
    audioManager.unlock();
    audioManager.playDoorCreak();
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    gameStore.visitLocation('haunted_manor');
    gameStore.playerPos = { x: Math.round(returnX), y: Math.round(returnY) };
    this.cameras.main.fadeOut(250, 12, 13, 24);
    this.time.delayedCall(260, () => {
      this.scene.start('ManorScene', {
        roomId: 'foyer',
        returnPos: { x: Math.round(returnX), y: Math.round(returnY) },
      });
    });
  }

  private buildHauntedManorEstate(): void {
    const cx = HAUNTED_MANOR_CENTER.x;
    const cy = HAUNTED_MANOR_CENTER.y;

    // Subtle dusky indigo-parchment ground wash across the abandoned noble estate
    const wash = this.add.graphics().setDepth(-4038);
    wash.fillStyle(0x272d44, 0.16);
    wash.fillEllipse(cx, cy + 65, 1180, 760);
    wash.fillStyle(0x3a4052, 0.14);
    wash.fillEllipse(cx, cy + 160, 520, 260);
    // Cracked flagstone courtyard approach
    wash.fillStyle(0x7c7b84, 0.34);
    wash.fillRoundedRect(cx - 110, cy + 100, 220, 250, 26);

    // Grand Haunted Manor building (hand-drawn watercolor noble estate, nudged slightly north for clean front clearance)
    this.add
      .image(cx, cy + 114, 'ground_shadow')
      .setScale(5.2, 2.8)
      .setAlpha(0.55)
      .setDepth(cy + 60);
    const manorImg = this.add
      .image(cx, cy + 124, 'props_haunted_manor')
      .setOrigin(0.5, 0.92)
      .setScale(1.04)
      .setDepth(cy + 124);
    this.buildingOccluders.push({
      sprite: manorImg,
      baseY: cy + 124,
      halfW: 365,
      topReach: 470,
    });

    // Subtle twilight indigo glows over the leaded windows & portico doorway
    const winGlows = [
      { dx: -115, dy: -89, s: 1.5, a: 0.22 },
      { dx: 118, dy: -89, s: 1.5, a: 0.22 },
      { dx: 0, dy: -134, s: 1.9, a: 0.26 },
      { dx: 0, dy: 98, s: 2.1, a: 0.34 },
    ];
    for (const wg of winGlows) {
      const g = this.add
        .image(cx + wg.dx, cy + wg.dy, 'soft_glow')
        .setTint(0x95b0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(wg.s)
        .setAlpha(wg.a)
        .setDepth(cy + 136);
      this.lanternGlows.push({ sprite: g, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    }

    // Full solid collision footprint covering the entire manor art (left wing, right wing, upper roof, and lower corners)
    // while keeping the front entrance steps at (cx, cy + 168) cleanly reachable
    this.solidEllipses.push(
      { x: cx, y: cy - 85, rx: 278, ry: 210 },
      { x: cx - 195, y: cy + 45, rx: 118, ry: 112 },
      { x: cx + 195, y: cy + 45, rx: 118, ry: 112 },
      { x: cx - 150, y: cy + 92, rx: 125, ry: 56 },
      { x: cx + 150, y: cy + 92, rx: 125, ry: 56 },
      { x: cx, y: cy + 52, rx: 165, ry: 72 }
    );

    // Interactive front entrance (no floating labels over the Haunted Manor or its doors)
    const doorX = cx;
    const doorY = cy + 168;
    this.interactives.push({
      id: 'haunted_manor_entrance',
      x: doorX,
      y: doorY,
      radius: 102,
      label: 'Enter Haunted Manor',
      onInteract: () => this.enterHauntedManor(doorX, doorY + 46),
    });

    // Wrought-iron estate fence & stone gate pillars enclosing the front courtyard (wide open central gateway)
    const gateY = cy + 312;
    const fenceSegmentsX = [cx - 420, cx - 295, cx - 170, cx + 170, cx + 295, cx + 420];
    for (const fx of fenceSegmentsX) {
      this.add
        .image(fx, gateY, 'props_graveyard_fence_h')
        .setOrigin(0.5, 0.88)
        .setScale(0.36)
        .setTint(0xd4dae8)
        .setDepth(gateY);
      this.solidEllipses.push({ x: fx, y: gateY - 6, rx: 56, ry: 18 });
    }
    for (const px of [cx - 98, cx + 98, cx - 492, cx + 492]) {
      this.add
        .image(px, gateY + 6, 'ground_shadow')
        .setScale(0.7, 0.45)
        .setDepth(gateY - 2);
      this.add
        .image(px, gateY + 6, 'props_graveyard_pillar')
        .setOrigin(0.5, 0.92)
        .setScale(0.34)
        .setTint(0xd8deea)
        .setDepth(gateY + 6);
      this.solidEllipses.push({ x: px, y: gateY - 2, rx: 24, ry: 18 });
    }

    // Weathered estate plaque beside the open wrought-iron gate
    const plaqueX = cx - 138;
    const plaqueY = gateY + 34;
    this.add
      .image(plaqueX, plaqueY, 'props_lorestone')
      .setOrigin(0.5, 0.92)
      .setScale(0.28)
      .setTint(0xd6deee)
      .setDepth(plaqueY);
    this.interactives.push({
      id: 'haunted_manor_plaque',
      x: plaqueX,
      y: plaqueY,
      radius: 74,
      label: 'Read Weathered Estate Gate Plaque',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Haunted Manor • Iron Gate Plaque',
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return (
                  'Half-erased letters beneath a carved silver crescent and three stars read:\n"ESTATE OF HOUSE STELLMERE — SEAT OF THE NORTHERN REACH — MAY STARLIGHT KEEP THIS HOUSE."\n\n' +
                  'Brent brushes moss from the stone and reads aloud: "House Stellmere..."\n\n' +
                  (firstStellmere
                    ? 'Sullivan stops short at the rusted iron gates, his breath catching in genuine surprise: "Stellmere... I have walked the mist so long without a surname that I had almost forgotten how it sounded on living lips. Yes... this was my family\'s home. High nobility who loved the winter stars above all things—until the night everything was taken from us."'
                    : 'Sullivan pauses before the rusted iron gates, his gaze growing distant and quiet: "Yes... this was my family\'s home. High nobility who loved the winter stars above all things—until the night everything was taken from us."')
                );
              })()
            : 'Half-erased letters beneath a carved silver crescent and three stars read:\n"ESTATE OF HOUSE STELLMERE — SEAT OF THE NORTHERN REACH — MAY STARLIGHT KEEP THIS HOUSE."\n\n' +
              'Path shivers softly: "House Stellmere... Not a single lantern burns in the windows, Cutlass—and yet the air here feels more sorrowful than hostile. Shall we step inside?"',
          actions: [
            {
              label: 'Step Inside the Courtyard',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
              },
            },
          ],
        });
      },
    });

    // ───────── SPOOKY COURTYARD GRAVEYARD NORTH OF THE HAUNTED MANOR ─────────
    const gyLeft = cx - 430;
    const gyRight = cx + 430;
    const gyTop = cy - 810;
    const gyBottom = cy - 350;
    const gyCenterX = cx;
    const gyCenterY = (gyTop + gyBottom) * 0.5;

    // Soft feathered watercolor mossy earth & dusky gravel walkways wrapping around both flanks of the manor
    const gyWash = this.add.graphics().setDepth(-4036);
    gyWash.fillStyle(0x28313e, 0.24);
    gyWash.fillRoundedRect(gyLeft - 18, gyTop - 16, gyRight - gyLeft + 36, gyBottom - gyTop + 32, 34);
    gyWash.fillStyle(0x1f2634, 0.18);
    gyWash.fillRoundedRect(gyLeft + 12, gyTop + 12, gyRight - gyLeft - 24, gyBottom - gyTop - 24, 24);
    // West & east gravel side paths looping cleanly from the front courtyard around the manor into the graveyard
    gyWash.fillStyle(0x7c7b84, 0.26);
    gyWash.fillRoundedRect(cx - 390, cy - 390, 74, 595, 22);
    gyWash.fillRoundedRect(cx + 316, cy - 390, 74, 595, 22);
    // Interior courtyard graveyard cross-paths (spacious walkways for party & patrolling phantoms)
    gyWash.fillStyle(0x74737e, 0.28);
    gyWash.fillRoundedRect(gyLeft + 36, gyCenterY - 34, gyRight - gyLeft - 72, 68, 18);
    gyWash.fillRoundedRect(gyCenterX - 36, gyTop + 36, 72, gyBottom - gyTop - 60, 18);

    // Matching weathered stone-pillar & wrought-iron fence bordering the rear courtyard graveyard
    const addManorGraveyardFenceRun = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const span = Math.hypot(dx, dy);
      if (span < 24) return;
      const angle = Math.atan2(dy, dx);
      const count = Math.max(1, Math.round(span / 128));
      const step = span / count;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const fx = x1 + dx * t;
        const fy = y1 + dy * t;
        this.add
          .image(fx + 3, fy + 4, 'ground_shadow')
          .setDisplaySize(step + 18, 22)
          .setRotation(angle)
          .setAlpha(0.28)
          .setDepth(fy - 4);
        this.add
          .image(fx, fy, 'props_graveyard_fence_h')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(step + 12, 34)
          .setRotation(angle)
          .setTint(0xd0d7e6)
          .setDepth(fy);
        // Clean segment collision without protruding into open walking paths
        const isHoriz = Math.abs(dx) >= Math.abs(dy);
        this.solidEllipses.push({
          x: fx,
          y: fy,
          rx: isHoriz ? step * 0.44 : 16,
          ry: isHoriz ? 16 : step * 0.44,
        });
      }
      for (const pt of [
        { x: x1, y: y1 },
        { x: x2, y: y2 },
      ]) {
        this.add
          .image(pt.x + 2, pt.y + 4, 'ground_shadow')
          .setDisplaySize(40, 36)
          .setAlpha(0.32)
          .setDepth(pt.y - 2);
        this.add
          .image(pt.x, pt.y, 'props_graveyard_pillar')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(36, 36)
          .setTint(0xd4dbe8)
          .setDepth(pt.y + 2);
        this.solidEllipses.push({ x: pt.x, y: pt.y, rx: 18, ry: 16 });
      }
    };

    // North fence (full width), West & East fences, and South central fence leaving two wide open archways (west & east)
    addManorGraveyardFenceRun(gyLeft, gyTop, gyRight, gyTop);
    addManorGraveyardFenceRun(gyLeft, gyTop, gyLeft, gyBottom);
    addManorGraveyardFenceRun(gyRight, gyTop, gyRight, gyBottom);
    // South central barrier directly behind the manor roof, leaving wide 165px open entrances on west & east sides
    addManorGraveyardFenceRun(cx - 235, gyBottom, cx + 235, gyBottom);

    // Subtle twilight indigo glows flanking the two graveyard entrances and central memorial
    for (const gl of [
      { x: cx - 245, y: gyBottom - 6, s: 1.25, a: 0.24 },
      { x: cx + 245, y: gyBottom - 6, s: 1.25, a: 0.24 },
      { x: gyCenterX, y: gyTop + 72, s: 1.65, a: 0.26 },
    ]) {
      const g = this.add
        .image(gl.x, gl.y, 'soft_glow')
        .setTint(0x95b0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(gl.s)
        .setAlpha(gl.a)
        .setDepth(gl.y + 8);
      this.lanternGlows.push({ sprite: g, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    }

    // Hand-drawn watercolor gravestones arranged with wide walking lanes so the party can never get trapped
    const manorGravestones: Array<{
      id: string;
      x: number;
      y: number;
      style: 'arch' | 'cross' | 'slab';
      interactive?: {
        label: string;
        speaker: string;
        body: string;
      };
    }> = [
      // Northwest quadrant
      {
        id: 'mg_nw_1',
        x: cx - 320,
        y: cy - 715,
        style: 'arch',
        interactive: {
          label: 'Read Weathered Family Monument',
          speaker: 'Manor Courtyard Graveyard • Winged Wolf Stone',
          body: 'Moss softens the carved relief of a silvery winged wolf curled beneath a crescent moon and three stars. The weathered chisel-work still reads:\n\n"Here rest the steadfast wardens of House Stellmere—who read the winter stars and kept the ridge road lit for every stranger caught in highland mist."',
        },
      },
      { id: 'mg_nw_2', x: cx - 195, y: cy - 725, style: 'slab' },
      { id: 'mg_nw_3', x: cx - 320, y: cy - 475, style: 'cross' },
      {
        id: 'mg_nw_4',
        x: cx - 185,
        y: cy - 470,
        style: 'arch',
        interactive: {
          label: 'Read Groundskeeper\'s Headstone',
          speaker: 'Manor Courtyard Graveyard • Old Groundskeeper\'s Stone',
          body: 'A leaning stone arch draped in pale lichen bears a simple, tender epitaph:\n\n"Alden of the Orchard — Forty winters tending the cider trees and mending broken shutters. May the frost lie lightly over his spade."',
        },
      },
      // Central northern memorial (tall carved cross at the head of the central path)
      {
        id: 'mg_north_center',
        x: cx,
        y: cy - 745,
        style: 'cross',
        interactive: {
          label: 'Read Winter-Solstice Memorial Stone',
          speaker: 'Manor Courtyard Graveyard • Solstice Memorial',
          body: 'An older, finely carved granite cross stands at the quiet crest of the yard, its base ringed with dry winter heather:\n\n"In remembrance of House Stellmere, who fell on the night the lanterns went dark. Though the hall stands empty, the northern stars keep their watch."',
        },
      },
      // Northeast quadrant
      { id: 'mg_ne_1', x: cx + 195, y: cy - 725, style: 'slab' },
      {
        id: 'mg_ne_2',
        x: cx + 320,
        y: cy - 715,
        style: 'arch',
        interactive: {
          label: 'Read Mossy Sentinel\'s Grave',
          speaker: 'Manor Courtyard Graveyard • Sentinel\'s Headstone',
          body: 'Half-buried beneath ivy sits a narrow slate marker etched with a crossed lantern and silver blade:\n\n"Ser Rowen — Captain of the Manor Gate. He stood at the iron arch until the final hinge gave way."',
        },
      },
      {
        id: 'mg_ne_3',
        x: cx + 185,
        y: cy - 470,
        style: 'slab',
        interactive: {
          label: 'Read Wayfarer\'s Cairn Marker',
          speaker: 'Manor Courtyard Graveyard • Traveler\'s Stone',
          body: 'A modest hand-carved stone slab rests near the eastern hedge, its letters worn smooth by highland rain:\n\n"To a nameless wanderer sheltered from the autumn gale—no soul was turned away at this threshold, neither in life nor in rest."',
        },
      },
      { id: 'mg_ne_4', x: cx + 320, y: cy - 475, style: 'cross' },
      // Outer flanking decorative stones (well clear of walkways)
      { id: 'mg_mid_w', x: cx - 355, y: cy - 595, style: 'slab' },
      { id: 'mg_mid_e', x: cx + 355, y: cy - 595, style: 'arch' },
    ];

    manorGravestones.forEach((hs, idx) => {
      const texKey =
        hs.style === 'cross'
          ? 'props_gravestone_cross'
          : hs.style === 'arch'
            ? 'props_gravestone_arch'
            : 'props_gravestone_slab';
      const scale = hs.style === 'cross' ? 0.25 + (idx % 2) * 0.014 : 0.225 + (idx % 3) * 0.012;
      const tilt = ((idx * 29) % 7) - 3;
      this.add
        .image(hs.x, hs.y + 3, 'ground_shadow')
        .setScale(0.58, 0.34)
        .setAlpha(0.44)
        .setDepth(hs.y - 2);
      this.add
        .image(hs.x, hs.y + 4, texKey)
        .setOrigin(0.5, 0.92)
        .setScale(scale)
        .setFlipX(idx % 2 === 1)
        .setAngle(tilt)
        .setTint(0xd8dfee)
        .setDepth(hs.y);
      // Courtyard graveyard headstones behind the Haunted Manor are passable so pathing stays smooth

      if (hs.interactive) {
        const info = hs.interactive;
        this.interactives.push({
          id: hs.id,
          x: hs.x,
          y: hs.y + 10,
          radius: 74,
          label: info.label,
          onInteract: () => {
            audioManager.playSfx('click');
            const hasSul = gameStore.quest.sullivanJoined;
            gameEvents.emit('ui:show-dialogue', {
              speaker: info.speaker,
              portrait: hasSul ? 'sullivan' : 'duo',
              speakerTone: hasSul ? 'sullivan' : 'neutral',
              body: info.body,
              actions: [
                {
                  label: 'Step Back Quietly',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            });
          },
        });
      }
    });

    // Dense ring of hand-drawn dead/twisted trees framing the Haunted Manor, its rear courtyard graveyard, and approach lane
    const deadTreeOffsets: Array<{ dx: number; dy: number; s: number; variant: 1 | 2; flip?: boolean }> = [
      // Northern dead-tree backdrop framing the rear courtyard graveyard perimeter (well outside the fence!)
      { dx: -560, dy: -845, s: 0.72, variant: 1 },
      { dx: -380, dy: -895, s: 0.75, variant: 2, flip: true },
      { dx: -195, dy: -910, s: 0.70, variant: 1, flip: true },
      { dx: 0, dy: -920, s: 0.74, variant: 2 },
      { dx: 195, dy: -910, s: 0.71, variant: 1 },
      { dx: 380, dy: -895, s: 0.76, variant: 2, flip: true },
      { dx: 560, dy: -845, s: 0.72, variant: 1, flip: true },
      // West & East dead trees flanking the courtyard graveyard
      { dx: -560, dy: -665, s: 0.71, variant: 2 },
      { dx: -545, dy: -480, s: 0.68, variant: 1, flip: true },
      { dx: 560, dy: -665, s: 0.71, variant: 1, flip: true },
      { dx: 545, dy: -480, s: 0.68, variant: 2 },
      // West dead-tree forest flanking the manor (kept outside the west gravel walkway at dx = -355)
      { dx: -720, dy: -110, s: 0.74, variant: 2 },
      { dx: -580, dy: -145, s: 0.66, variant: 1, flip: true },
      { dx: -515, dy: -285, s: 0.64, variant: 2 },
      { dx: -690, dy: 55, s: 0.76, variant: 1 },
      { dx: -545, dy: 25, s: 0.68, variant: 2, flip: true },
      { dx: -475, dy: 85, s: 0.60, variant: 1 },
      { dx: -660, dy: 215, s: 0.72, variant: 2 },
      { dx: -535, dy: 190, s: 0.64, variant: 1, flip: true },
      { dx: -610, dy: 355, s: 0.70, variant: 1 },
      { dx: -460, dy: 385, s: 0.64, variant: 2, flip: true },
      { dx: -320, dy: 420, s: 0.62, variant: 1 },
      // East dead-tree forest flanking the manor (kept outside the east gravel walkway at dx = +355)
      { dx: 715, dy: -115, s: 0.75, variant: 1, flip: true },
      { dx: 575, dy: -150, s: 0.65, variant: 2 },
      { dx: 515, dy: -285, s: 0.63, variant: 1, flip: true },
      { dx: 685, dy: 60, s: 0.74, variant: 2 },
      { dx: 540, dy: 30, s: 0.67, variant: 1 },
      { dx: 475, dy: 85, s: 0.59, variant: 2, flip: true },
      { dx: 655, dy: 220, s: 0.73, variant: 1 },
      { dx: 530, dy: 195, s: 0.63, variant: 2, flip: true },
      { dx: 605, dy: 360, s: 0.71, variant: 2 },
      { dx: 455, dy: 390, s: 0.64, variant: 1, flip: true },
      { dx: 315, dy: 425, s: 0.61, variant: 2 },
      // Twisted dead trees lining the southern approach lane from the ridge road
      { dx: -215, dy: 460, s: 0.66, variant: 1 },
      { dx: 215, dy: 465, s: 0.68, variant: 2, flip: true },
      { dx: -345, dy: 550, s: 0.72, variant: 2 },
      { dx: -175, dy: 585, s: 0.62, variant: 1, flip: true },
      { dx: 185, dy: 590, s: 0.63, variant: 1 },
      { dx: 350, dy: 555, s: 0.71, variant: 2, flip: true },
      { dx: -285, dy: 690, s: 0.66, variant: 1 },
      { dx: 280, dy: 695, s: 0.65, variant: 2 },
      // Outer silhouette dead trees
      { dx: -790, dy: -20, s: 0.78, variant: 1, flip: true },
      { dx: 790, dy: -15, s: 0.77, variant: 2 },
      { dx: -760, dy: 160, s: 0.74, variant: 2, flip: true },
      { dx: 760, dy: 165, s: 0.75, variant: 1 },
    ];
    const deadTints = [0xe8ecf6, 0xdce2ef, 0xd5dae6, 0xe2e4ec];
    deadTreeOffsets.forEach((dt, idx) => {
      const tx = cx + dt.dx;
      const ty = cy + dt.dy;
      this.add
        .image(tx, ty - 2, 'ground_shadow')
        .setScale(dt.s * 2.1, dt.s * 1.1)
        .setAlpha(0.45)
        .setDepth(ty - 2);
      const texKey = dt.variant === 1 ? 'props_dead_tree_1' : 'props_dead_tree_2';
      const spr = this.add
        .image(tx, ty, texKey)
        .setOrigin(0.5, 0.92)
        .setScale(dt.s)
        .setFlipX(Boolean(dt.flip))
        .setTint(deadTints[idx % deadTints.length])
        .setDepth(ty);
      void spr;
      this.solidEllipses.push({ x: tx, y: ty - 8, rx: 26 * dt.s, ry: 14 * dt.s });
    });

    // Non-hostile ghostly appearances of Sullivan's younger siblings occasionally fading in & out near the manor grounds
    const outsideGhosts = [
      {
        id: 'outside_evelyn',
        name: 'Evelyn',
        textureKey: 'ghost_sibling_evelyn',
        x: cx - 255,
        y: cy + 218,
        scale: 0.25,
        phase: 0.4,
        cycleDuration: 18,
        onSpeak: () => {
          audioManager.playSfx('click');
          const hasSul = gameStore.quest.sullivanJoined;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Evelyn • Ghostly Echo by the Dead Trees',
            portrait: 'ghost_evelyn',
            speakerTone: 'sullivan',
            body: hasSul
              ? 'Beside the twisted dead oaks, the pale silhouette of a twelve-year-old girl clutching a storybook looks up at Sullivan with a gentle, wistful smile.\n\n' +
                '"The orchard trees never bloomed again after that night, Sullivan... Did you come home to visit your old room?"\n\n' +
                'Before Sullivan can answer, Evelyn\'s form softens into silver mist and drifts toward the manor eaves.'
              : 'Beside the twisted dead oaks, a gentle translucent girl hugging a storybook whispers toward the manor roof: "...The garden\'s all gone to winter... and the crescent stars are coming out early..." She shimmers softly and fades into the cold air.',
            actions: [{ label: 'Watch the Mist Fade', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          });
        },
      },
      {
        id: 'outside_toby',
        name: 'Toby',
        textureKey: 'ghost_sibling_toby',
        x: cx + 265,
        y: cy + 228,
        scale: 0.23,
        phase: 2.7,
        cycleDuration: 16,
        onSpeak: () => {
          audioManager.playSfx('click');
          const hasSul = gameStore.quest.sullivanJoined;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Toby • Ghostly Echo by the Iron Fence',
            portrait: 'ghost_toby',
            speakerTone: 'sullivan',
            body: hasSul
              ? 'A small, luminous child holding a carved wooden star peeks beside the rusted iron gate, beaming at Sullivan.\n\n' +
                '"Sulli! Come inside—Clara and Julian are waiting in the hall! And I left my star on your rug!"\n\n' +
                'Toby giggles softly and dissolves into a trail of pale starlight drifting toward the front doors.'
              : 'A tiny, translucent child holding a carved wooden star waves shyly beside the iron fence: "...Come inside... the crescent-moon door is still upstairs..." With a soft flicker, the apparition vanishes into pale mist.',
            actions: [{ label: 'Step Closer to the Manor', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          });
        },
      },
    ];

    for (const og of outsideGhosts) {
      const glow = this.add
        .image(og.x, og.y - 44, 'memory_wisp')
        .setScale(2.0)
        .setTint(0x9ab8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0)
        .setDepth(og.y - 2);
      const sprite = this.add
        .image(og.x, og.y, og.textureKey)
        .setOrigin(0.5, 1)
        .setScale(og.scale)
        .setTint(0xe3ecff)
        .setAlpha(0)
        .setDepth(og.y);
      const tag = this.add
        .text(og.x, og.y - 112, `${og.name} (Ghostly Echo)`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '13px',
          color: '#dbe7ff',
          stroke: '#12152a',
          strokeThickness: 4,
        })
        .setOrigin(0.5, 0.5)
        .setAlpha(0)
        .setDepth(og.y + 40);

      this.manorGhostApparitions.push({
        id: og.id,
        sprite,
        glow,
        tag,
        baseX: og.x,
        baseY: og.y,
        phase: og.phase,
        cycleDuration: og.cycleDuration,
        visibleAlpha: 0,
      });

      this.interactives.push({
        id: `manor_ghost_${og.id}`,
        x: og.x,
        y: og.y,
        radius: 82,
        label: `Listen to ${og.name}'s Whisper`,
        onInteract: og.onSpeak,
      });
    }
  }

  private playSullivanCrimsonDuskRevealCutscene(): void {
    if (!gameStore.quest.sullivanJoined || gameStore.sullivanVeiledUnlocked) return;
    if (gameStore.mounted) {
      this.dismountHorses(false, true);
      if (!this.sullivanBgmActive) {
        audioManager.playBgm('crimson_dusk');
      }
    }
    gameStore.sullivanVeiledUnlocked = true;
    gameStore.seenStoryBeats.add('sullivan_crimson_dusk_reveal');
    void gameStore.saveNow();

    this.storyEventSequenceActive = true;
    this.sullivanTransformAnimActive = true;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    const openRevealPanels = () => {
      gameEvents.emit('ui:play-cutscene', {
        panels: SULLIVAN_CRIMSON_DUSK_CUTSCENE_PANELS,
        finishLabel: 'Stand Together',
        onComplete: () => {
          this.sullivanTransformAnimActive = false;
          this.storyEventSequenceActive = false;
          this.syncCrimsonDuskVisuals(false);
        },
      });
    };

    const sul = this.sullivanSprite;
    if (!sul || !sul.active) {
      audioManager.playVeiledTransform();
      openRevealPanels();
      return;
    }

    // Ensure Sullivan is visible on foot with grounded origin for the kneeling transformation animation
    sul.setVisible(true);
    sul.setOrigin(0.5, 1);
    this.sullivanShadow?.setVisible(true);

    // Beat 1: Sullivan panics and drops to his knees in pain as Crimson Dusk tears at his mortal veil
    const baseX = sul.x;
    const baseY = sul.y;

    // Have any nearby party horses walk/trot away and rear in fright so they don't crowd the transformation
    const trottedCount = this.wildHorses?.trotOwnedHorsesAway(baseX, baseY, 240, true) ?? 0;
    if (trottedCount > 0) {
      audioManager.playSfx('horse_nicker');
    }

    // Turn Brent and Path to face whatever direction Sullivan is in relation to each of them
    const faceTowardSullivan = (
      fromX: number,
      fromY: number,
      fallback: 'left' | 'right' | 'up' | 'down'
    ): 'left' | 'right' | 'up' | 'down' => {
      const dx = baseX - fromX;
      const dy = baseY - fromY;
      if (Math.abs(dy) > Math.abs(dx) * 1.1 && Math.abs(dy) > 4) {
        return dy < 0 ? 'up' : 'down';
      }
      if (Math.abs(dx) > 4) {
        return dx >= 0 ? 'right' : 'left';
      }
      return fallback;
    };

    if (this.player && this.player.active) {
      this.playerFacing = faceTowardSullivan(this.player.x, this.player.y, this.playerFacing);
      if (this.playerFacing === 'left' || this.playerFacing === 'right') {
        this.facingRight = this.playerFacing === 'right';
      }
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, false);
    }
    if (this.companion && this.companion.active) {
      this.companionFacing = faceTowardSullivan(this.companion.x, this.companion.y, this.companionFacing);
      if (this.companionFacing === 'left' || this.companionFacing === 'right') {
        this.companionFacingRight = this.companionFacing === 'right';
      }
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, false);
    }

    sul.anims.stop();
    if (this.textures.exists('sullivan_wounded')) {
      sul.setTexture('sullivan_wounded');
      sul.setScale(0.40);
    }
    sul.setAngle(0);
    this.cameras.main.shake(280, 0.0055);

    // Subtle supernatural glow over top of the crimson filter (depth > 9501) without obscuring Sullivan's sprite
    const transformGlow = this.add
      .image(baseX, baseY - 36, 'soft_glow')
      .setTint(0xd8b8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.35)
      .setAlpha(0)
      .setDepth(9505);
    this.tweens.add({
      targets: transformGlow,
      alpha: { from: 0.16, to: 0.34 },
      scale: { from: 1.35, to: 1.68 },
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Extended shudder while kneeling in pain (~5.85s so the player clearly sees the struggle)
    this.tweens.add({
      targets: sul,
      x: baseX + 4,
      duration: 65,
      yoyo: true,
      repeat: 44,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (sul.active) sul.x = baseX;
      },
    });

    // Crimson-violet pulse rings rippling around Sullivan on his knees
    const spawnPainRing = (delayMs: number, durationMs: number, scaleTarget: number) => {
      this.time.delayedCall(delayMs, () => {
        if (!sul.active) return;
        if (delayMs > 0) {
          this.cameras.main.shake(180, 0.0045);
        }
        const painRing = this.add
          .circle(baseX, baseY - 26, 18, 0xb8385a, 0.24)
          .setStrokeStyle(2.5, 0xe87a98, 0.85)
          .setDepth(9504);
        this.tweens.add({
          targets: painRing,
          scale: scaleTarget,
          alpha: 0,
          duration: durationMs,
          ease: 'Quad.easeOut',
          onComplete: () => painRing.destroy(),
        });
      });
    };
    spawnPainRing(0, 1450, 3.4);
    spawnPainRing(1650, 1550, 3.9);
    spawnPainRing(3400, 1650, 4.3);

    // Panicked callout above Sullivan as he collapses to his knees (lingers clearly above the red filter)
    const panicBubbleY = baseY - 94;
    const panicBubble = this.add
      .text(baseX, panicBubbleY, '"N-no... not now! The crimson mist—agh!!"', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#ffdce4',
        backgroundColor: 'rgba(30, 12, 22, 0.9)',
        padding: { x: 10, y: 5 },
        stroke: '#14060c',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(9520);
    this.tweens.add({
      targets: panicBubble,
      y: panicBubble.y - 16,
      alpha: 0,
      delay: 5200,
      duration: 850,
      ease: 'Quad.easeOut',
      onComplete: () => panicBubble.destroy(),
    });

    // Concerned pop-up above Brent's head calling Sullivan's name during the shaking pause
    this.time.delayedCall(850, () => {
      if (!this.player || !this.player.active) return;
      const bx = this.player.x;
      let by = this.player.y - 114;
      if (Math.abs(bx - baseX) < 185 && Math.abs(by - panicBubbleY) < 42) {
        by = Math.min(by, panicBubbleY - 40);
      }
      const brentCallout = this.add
        .text(bx, by, '"Sullivan!!"', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#fff3d4',
          backgroundColor: 'rgba(46, 14, 18, 0.92)',
          padding: { x: 11, y: 5 },
          stroke: '#1a060a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 0.5)
        .setScale(0.72)
        .setDepth(9525);
      this.tweens.add({
        targets: brentCallout,
        scale: 1,
        duration: 180,
        ease: 'Back.easeOut',
      });
      this.tweens.add({
        targets: brentCallout,
        y: by - 16,
        alpha: 0,
        delay: 4600,
        duration: 800,
        ease: 'Quad.easeOut',
        onComplete: () => brentCallout.destroy(),
      });
    });

    // Beat 2: Starlight-indigo surge — Sullivan transforms into his empowered Veiled Remnant sprite
    this.time.delayedCall(5900, () => {
      if (transformGlow.active) {
        this.tweens.killTweensOf(transformGlow);
        this.tweens.add({
          targets: transformGlow,
          scale: 2.3,
          alpha: 0,
          duration: 420,
          ease: 'Quad.easeOut',
          onComplete: () => transformGlow.destroy(),
        });
      }
      audioManager.playVeiledTransform();
      this.cameras.main.flash(420, 188, 210, 255);
      this.cameras.main.shake(300, 0.0085);

      if (sul.active) {
        sul.x = baseX;
        sul.anims.stop();
        sul.setTexture('sullivan_veiled');
        sul.setScale(0.24);
        sul.setAngle(0);
      }

      for (let r = 0; r < 2; r++) {
        const wave = this.add
          .circle(baseX, baseY - 46, 22 + r * 10, 0x9cb8ff, 0.16)
          .setStrokeStyle(3, 0xd8e6ff, 0.9)
          .setDepth(baseY + 5);
        this.tweens.add({
          targets: wave,
          scale: 4.2 + r * 1.1,
          alpha: 0,
          delay: r * 110,
          duration: 640,
          ease: 'Cubic.easeOut',
          onComplete: () => wave.destroy(),
        });
      }

      // Beat 3: Open the full Veiled Awakening cutscene panels once he has transformed
      this.time.delayedCall(950, () => {
        openRevealPanels();
      });
    });
  }

  private enterCrimsonDusk(): void {
    if (gameStore.crimsonDuskActive) return;
    gameStore.startCrimsonDusk();
    this.crimsonHudSyncAccum = 0;

    const needsIntroCutscene = !gameStore.crimsonDuskCutsceneSeen;
    const needsSullivanReveal =
      gameStore.quest.sullivanJoined &&
      !gameStore.sullivanVeiledUnlocked &&
      !gameStore.isLlewPartyActive() &&
      !gameStore.isNickActiveInParty();
    if (needsSullivanReveal) {
      if (gameStore.mounted) {
        this.dismountHorses(false, true);
      }
      this.sullivanTransformAnimActive = true;
    }

    audioManager.playCrimsonDuskRumble(0.88);
    if (!this.sullivanBgmActive) {
      audioManager.playBgm('crimson_dusk');
    }
    this.syncCrimsonDuskVisuals(false);
    this.applyCrimsonDuskToSpecters(true);
    gameStore.emitHudUpdate();
    gameStore.emitCrimsonDuskHud();

    if (needsIntroCutscene) {
      gameStore.crimsonDuskCutsceneSeen = true;
      gameStore.seenStoryBeats.add('crimson_dusk_first_cutscene');
      void gameStore.saveNow();
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      gameEvents.emit('ui:play-cutscene', {
        panels: CRIMSON_DUSK_CUTSCENE_PANELS,
        finishLabel: needsSullivanReveal ? 'Continue' : 'Brace for Crimson Dusk',
        onComplete: needsSullivanReveal
          ? () => {
              this.time.delayedCall(120, () => this.playSullivanCrimsonDuskRevealCutscene());
            }
          : undefined,
      });
    } else if (needsSullivanReveal) {
      this.playSullivanCrimsonDuskRevealCutscene();
    }
  }

  private exitCrimsonDusk(sleptAtInn: boolean): void {
    if (!gameStore.crimsonDuskActive) return;
    gameStore.endCrimsonDusk();
    this.crimsonHudSyncAccum = 0;

    if (!this.sullivanBgmActive) {
      audioManager.playBgm(this.getOverworldBgmTrack());
    }
    this.syncCrimsonDuskVisuals(sleptAtInn);
    this.applyCrimsonDuskToSpecters(false);
    gameStore.emitHudUpdate();
    gameStore.emitCrimsonDuskHud();
  }

  private isAmbushImminent(): boolean {
    if (
      gameStore.defeatedSpawnIds.has('northern_road_ambush') ||
      gameStore.quest.sullivanJoined ||
      this.ambushIntroInProgress ||
      !this.player
    ) {
      return false;
    }
    if (this.ambushPostDuskDelay > 0) return true;
    const eligible = gameStore.isAmbushFallbackEligible();
    if (eligible && gameStore.ambushFallbackTimer >= AMBUSH_FALLBACK_SECONDS - 4.0) {
      return true;
    }
    const distToAmbush = Phaser.Math.Distance.Between(this.player.x, this.player.y, 27400, 1120);
    if (eligible && distToAmbush < 520) {
      return true;
    }
    const distToStones = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      STANDING_STONES_CENTER.x,
      STANDING_STONES_CENTER.y
    );
    if (distToStones < 1080 || (this.player.x > 29100 && this.player.y < 1550)) {
      return true;
    }
    return false;
  }

  private disperseCrimsonDuskForAmbush(): void {
    if (!gameStore.crimsonDuskActive) return;
    this.exitCrimsonDusk(false);
    this.ambushPostDuskDelay = Math.max(this.ambushPostDuskDelay, 3.5);
    if (!this.player) return;

    const notice = this.add
      .text(
        this.player.x,
        this.player.y - 108,
        'The crimson dusk thins and recedes into pale mist...',
        {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '17px',
          color: '#f5e6cc',
          stroke: '#241812',
          strokeThickness: 4,
          backgroundColor: 'rgba(30, 18, 22, 0.72)',
          padding: { x: 10, y: 5 },
        }
      )
      .setOrigin(0.5)
      .setDepth(this.player.y + 500)
      .setAlpha(0);

    this.tweens.add({
      targets: notice,
      alpha: 1,
      y: this.player.y - 122,
      duration: 320,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.time.delayedCall(3400, () => {
          if (!notice.active) return;
          this.tweens.add({
            targets: notice,
            alpha: 0,
            y: notice.y - 12,
            duration: 850,
            ease: 'Sine.easeIn',
            onComplete: () => notice.destroy(),
          });
        });
      },
    });
  }

  private isStandingStonesShowdownApproach(): boolean {
    if (
      !gameStore.seenStoryBeats.has('sullivan_first_meeting') ||
      !gameStore.defeatedSpawnIds.has('northern_road_ambush') ||
      gameStore.quest.sullivanJoined
    ) {
      return false;
    }
    const distToStones = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      STANDING_STONES_CENTER.x,
      STANDING_STONES_CENTER.y
    );
    const halfViewW = (this.cameras.main?.worldView?.width || this.scale.width || 1280) * 0.5;
    // Leftmost monolith sits ~285px west of STANDING_STONES_CENTER; trigger ~275px before it enters sight on screen
    const clearDuskTriggerDist = Math.max(1180, halfViewW + 560);
    return distToStones <= clearDuskTriggerDist;
  }

  private triggerPrematureCrimsonDuskFadeForShowdown(): void {
    if (this.clearingDuskForShowdown || !gameStore.crimsonDuskActive) return;
    this.clearingDuskForShowdown = true;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36);
    this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37);
    this.applySullivanFacing(this.sullivanFacing, false);

    const notice = this.add
      .text(
        this.player.x,
        this.player.y - 108,
        'The crimson mist parts ahead of the Standing Stones...',
        {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '18px',
          color: '#f5e6cc',
          stroke: '#241812',
          strokeThickness: 4,
          backgroundColor: 'rgba(30, 18, 22, 0.72)',
          padding: { x: 10, y: 5 },
        }
      )
      .setOrigin(0.5)
      .setDepth(this.player.y + 500)
      .setAlpha(0);

    this.tweens.add({
      targets: notice,
      alpha: 1,
      y: this.player.y - 120,
      duration: 320,
      ease: 'Sine.easeOut',
    });

    // Brief pause as the party halts, then fade Crimson Dusk out smoothly (1100ms tween) before resuming control
    this.time.delayedCall(260, () => {
      if (!this.scene.isActive()) return;
      this.exitCrimsonDusk(false);
      this.time.delayedCall(1220, () => {
        if (notice.active) {
          this.tweens.add({
            targets: notice,
            alpha: 0,
            duration: 300,
            ease: 'Sine.easeIn',
            onComplete: () => notice.destroy(),
          });
        }
        this.clearingDuskForShowdown = false;
      });
    });
  }

  private destroySpecterAt(index: number): void {
    const spec = this.specters[index];
    if (!spec) return;
    spec.sprite.destroy();
    spec.shadow.destroy();
    spec.label.destroy();
    spec.bossAura?.destroy();
    spec.bossRing?.destroy();
    this.specters.splice(index, 1);
  }

  private clearSpectersNear(x: number, y: number, radius: number): void {
    for (let i = this.specters.length - 1; i >= 0; i--) {
      const spec = this.specters[i];
      if (!spec) continue;
      const sx = spec.shadow?.x ?? spec.spawn.x;
      const sy = spec.shadow?.y ?? spec.spawn.y;
      if (Math.hypot(sx - x, sy - y) <= radius || Math.hypot(spec.spawn.x - x, spec.spawn.y - y) <= radius) {
        this.destroySpecterAt(i);
      }
    }
  }

  private applyCrimsonDuskToSpecters(active: boolean): void {
    if (active) {
      // Transform existing lesser overworld enemies (outside starting zone) into stronger night-phase variants
      const toTransform: Array<{ baseSpawn: OverworldEnemySpawn; curX: number; curY: number; angle: number }> = [];
      for (let i = this.specters.length - 1; i >= 0; i--) {
        const spec = this.specters[i];
        if (spec.spawn.id.startsWith('start_zone_')) continue;
        const nightKind = CRIMSON_DUSK_VARIANT_MAP[spec.baseKind];
        if (!nightKind || spec.spawn.kind === nightKind) continue;
        toTransform.push({
          baseSpawn: { ...spec.spawn, kind: spec.baseKind },
          curX: spec.shadow.x,
          curY: spec.shadow.y,
          angle: spec.angle,
        });
        this.destroySpecterAt(i);
      }
      for (const item of toTransform) {
        const nightKind = CRIMSON_DUSK_VARIANT_MAP[item.baseSpawn.kind] ?? item.baseSpawn.kind;
        this.spawnSingleSpecter(
          { ...item.baseSpawn, kind: nightKind },
          false,
          item.baseSpawn.kind,
          item.curX,
          item.curY,
          item.angle
        );
      }

      // Spawn dangerous roaming bosses & additional dusk prowlers across the lands during Crimson Dusk
      for (const bossSpawn of CRIMSON_DUSK_ROAMING_BOSS_SPAWNS) {
        if (gameStore.defeatedSpawnIds.has(bossSpawn.id)) continue;
        if (this.specters.some((s) => s.spawn.id === bossSpawn.id)) continue;
        this.spawnSingleSpecter(bossSpawn, false, bossSpawn.kind);
      }
      for (const extraSpawn of CRIMSON_DUSK_EXTRA_SPAWNS) {
        if (gameStore.defeatedSpawnIds.has(extraSpawn.id)) continue;
        if (this.specters.some((s) => s.spawn.id === extraSpawn.id)) continue;
        this.spawnSingleSpecter(extraSpawn, false, extraSpawn.kind);
      }
    } else {
      const dayFallbackMap: Partial<Record<EnemyKind, EnemyKind>> = {
        crimson_ghoul: 'ghoul',
        crimson_phantom: 'phantom',
        crimson_wolf_pack: 'wolf_pack',
      };
      // Remove all Crimson Dusk roaming bosses and extra dusk prowlers
      for (let i = this.specters.length - 1; i >= 0; i--) {
        const sp = this.specters[i].spawn;
        if (
          sp.id.startsWith('dusk_boss_') ||
          sp.id.startsWith('dusk_extra_') ||
          sp.kind === 'dusk_harvester' ||
          sp.kind === 'dusk_stag'
        ) {
          this.destroySpecterAt(i);
        }
      }
      // Revert transformed night-phase variants back to their normal daytime forms
      const toRevert: Array<{ baseSpawn: OverworldEnemySpawn; curX: number; curY: number; angle: number }> = [];
      for (let i = this.specters.length - 1; i >= 0; i--) {
        const spec = this.specters[i];
        const fallbackDay = dayFallbackMap[spec.spawn.kind];
        const targetDayKind =
          spec.baseKind !== spec.spawn.kind
            ? spec.baseKind
            : fallbackDay ?? spec.baseKind;
        if (spec.spawn.kind === targetDayKind) continue;
        toRevert.push({
          baseSpawn: { ...spec.spawn, kind: targetDayKind },
          curX: spec.shadow.x,
          curY: spec.shadow.y,
          angle: spec.angle,
        });
        this.destroySpecterAt(i);
      }
      for (const item of toRevert) {
        this.spawnSingleSpecter(item.baseSpawn, false, item.baseSpawn.kind, item.curX, item.curY, item.angle);
      }
      // Ensure any non-transformed specters that stepped onto roads during the night phase return off-road
      for (const spec of this.specters) {
        if (this.isPointOnRoad(spec.shadow.x, spec.shadow.y)) {
          const safePos = this.findDryLandPosition(spec.shadow.x, spec.shadow.y);
          spec.shadow.setPosition(safePos.x, safePos.y).setDepth(safePos.y - 1);
          spec.sprite.setPosition(safePos.x, safePos.y).setDepth(safePos.y);
          spec.label.setPosition(safePos.x, safePos.y - 116);
        }
      }
    }
  }

  private openBriarhollowInnDialogue(): void {
    audioManager.playSfx('click');
    if (!gameStore.crimsonDuskActive) {
      this.openBramDialogue();
      return;
    }
    const remSec = gameStore.getCrimsonDuskRemainingSeconds();
    const mins = Math.floor(remSec / 60);
    const secs = Math.max(0, remSec % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Briarhollow Inn • Shelter from Crimson Dusk',
      portrait: 'bram',
      speakerTone: 'neutral',
      body:
        'A warm amber glow spills from behind the Inn\'s bolted shutters. As you knock, Innkeeper Bram cracks the heavy oak door and hurries you inside out of the dark crimson mist.\n\n' +
        `"Thank goodness you made it off the road, Hunter! Everyone in Briarhollow is barred up indoors until Crimson Dusk passes (${timeStr} remaining). The hearth is stoked and warm beds are waiting upstairs—would your party like to sleep safely until the crimson fog clears?"`,
      actions: [
        {
          label: 'Sleep Through Crimson Dusk (Full HP, WP & SP)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('heal');
            gameEvents.emit('ui:close-dialogue');
            this.cameras.main.fadeOut(280, 18, 10, 14);
            this.time.delayedCall(300, () => {
              gameStore.restAtShrine();
              this.exitCrimsonDusk(true);
              this.cameras.main.fadeIn(360, 240, 224, 196);
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Briarhollow Inn • Morning Mist Returns',
                portrait: 'path',
                speakerTone: 'path',
                body:
                  'Your party rests peacefully beside the crackling hearth while the crimson twilight fades beyond the shutters. By morning, the pale silver mist has returned, the roaming nightmares have vanished, and Briarhollow\'s villagers are stepping back out into the square.\n\n' +
                  'Path stretches warmly beside his oak staff: "Nothing beats a roof and a quiet night\'s sleep, Cutlass! Full strength again—ready for the road!" (Full HP, WP & SP Restored • Crimson Dusk Passed)',
                actions: [
                  {
                    label: 'Step Back Outside',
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
        },
        {
          label: 'Buy Traveler\'s Cordial (18 Coin)',
          onClick: () => {
            if (gameStore.buyDraught(18)) {
              audioManager.playSfx('heal');
            } else {
              audioManager.playSfx('click');
            }
            gameEvents.emit('ui:close-dialogue');
          },
        },
        {
          label: 'Brave the Crimson Dusk Outside',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private spawnSpecters(): void {
    for (const spawn of OVERWORLD_SPAWNS) {
      if (gameStore.defeatedSpawnIds.has(spawn.id)) continue;
      // Fog-Crowned Reaver only awakens at the Standing Stones after Sullivan joins the party
      if (spawn.kind === 'reaver' && !gameStore.quest.sullivanJoined) continue;
      const effectiveKind = this.getEffectiveOverworldKind(spawn.kind, spawn.id);
      this.spawnSingleSpecter({ ...spawn, kind: effectiveKind }, false, spawn.kind);
    }
    for (const b of BRIARHOLLOW_BOUNTIES) {
      if (!b.spawnId) continue; // Cull bounties track existing graveyard/mausoleum enemies
      if (!gameStore.acceptedBounties.has(b.id)) continue;
      if (gameStore.defeatedSpawnIds.has(b.spawnId) || gameStore.slainBounties.has(b.id)) continue;
      this.spawnSingleSpecter(
        {
          id: b.spawnId,
          kind: b.enemyKind,
          x: b.x,
          y: b.y,
          patrolRadius: b.patrolRadius,
          patrolSpeed: b.patrolSpeed,
        },
        true,
        b.enemyKind
      );
    }
    if (gameStore.crimsonDuskActive) {
      for (const bossSpawn of CRIMSON_DUSK_ROAMING_BOSS_SPAWNS) {
        if (gameStore.defeatedSpawnIds.has(bossSpawn.id)) continue;
        this.spawnSingleSpecter(bossSpawn, false, bossSpawn.kind);
      }
      for (const extraSpawn of CRIMSON_DUSK_EXTRA_SPAWNS) {
        if (gameStore.defeatedSpawnIds.has(extraSpawn.id)) continue;
        this.spawnSingleSpecter(extraSpawn, false, extraSpawn.kind);
      }
    }

    // Scatter additional roaming enemy packs across the wide open north & south wilds
    // (cached statically across interior/battle returns so we skip 6,800 rejection checks on reload)
    if (!cachedWildScatterSpawns) {
      const built: OverworldEnemySpawn[] = [];
      const seededRand = (seed: number): (() => number) => {
        let s = seed >>> 0;
        return () => {
          s = (s * 1664525 + 1013904223) >>> 0;
          return s / 4294967296;
        };
      };
      const wildRand = seededRand(739151);
      const wildPlaced: Array<{ x: number; y: number }> = OVERWORLD_SPAWNS.map((sp) => ({ x: sp.x, y: sp.y }));
      const targetWildSpawns = 42;
      let wildCount = 0;
      let wildAttempts = 0;

      const canPlaceWildSpawn = (sx: number, sy: number, minPackGap: number): boolean => {
        if (!isInsideWorldBounds(sx, sy, 220)) return false;
        if (this.isBlockedByTerrain(sx, sy)) return false;
        if (this.isPointOnRoad(sx, sy, 36)) return false;
        if (this.isBlockedByWater(sx, sy, 105, false)) return false;
        if (this.isBlockedBySolidProps(sx, sy, 54)) return false;
        if (this.isOverlappingAnyBuilding(sx, sy, 140, 80, 140)) return false;

        // Safe zones: Starting paddock, village, graveyard, manor, standing stones, merchant wagon, campfires
        if (sx <= STARTING_ZONE_BOUNDS.wallX + 260 && sy >= STARTING_ZONE_BOUNDS.wallTopY - 240) return false;
        if (Math.hypot(sx - BRIARHOLLOW_CENTER.x, sy - BRIARHOLLOW_CENTER.y) < 1450) return false;
        // Keep the entire north side of Briarhollow Village clear of roaming phantoms/specters
        if (
          sx >= BRIARHOLLOW_CENTER.x - 1650 &&
          sx <= BRIARHOLLOW_CENTER.x + 1750 &&
          sy >= BRIARHOLLOW_CENTER.y - 1750 &&
          sy <= BRIARHOLLOW_CENTER.y + 1100
        ) {
          return false;
        }
        if (
          sx >= GRAVEYARD_BOUNDS.x - 140 &&
          sx <= GRAVEYARD_BOUNDS.x + GRAVEYARD_BOUNDS.w + 140 &&
          sy >= GRAVEYARD_BOUNDS.y - 140 &&
          sy <= GRAVEYARD_BOUNDS.y + GRAVEYARD_BOUNDS.h + 140
        ) {
          return false;
        }
        if (LivingWorldController.isNearLivingWorldPoi(sx, sy, 340)) return false;
        if (Math.hypot(sx - HAUNTED_MANOR_CENTER.x, sy - HAUNTED_MANOR_CENTER.y) < 980) return false;
        if (Math.hypot(sx - HAUNTED_MANOR_CENTER.x, sy - (HAUNTED_MANOR_CENTER.y - 560)) < 760) return false;
        const morwenSpot = gameStore.quest.morwenReunionSpot ?? { x: 17260, y: -460 };
        if (Math.hypot(sx - morwenSpot.x, sy - morwenSpot.y) < 480) return false;
        if (Math.hypot(sx - STANDING_STONES_CENTER.x, sy - STANDING_STONES_CENTER.y) < 1150) return false;
        if (Math.hypot(sx - NPC_LOCATIONS.nickWagon.x, sy - NPC_LOCATIONS.nickWagon.y) < 380) return false;
        if (ROADSIDE_CAMPFIRES.some((cf) => Math.hypot(sx - cf.x, sy - cf.y) < 280)) return false;
        if (this.placedTrees.some((t) => Math.hypot(sx - t.x, sy - t.y) < 115)) return false;
        if (this.interactives.some((inter) => Math.hypot(sx - inter.x, sy - inter.y) < 200)) return false;
        if (wildPlaced.some((p) => Math.hypot(sx - p.x, sy - p.y) < minPackGap)) return false;
        return true;
      };

      const recordWildPackAt = (id: string, sx: number, sy: number, rand: () => number): void => {
        wildPlaced.push({ x: sx, y: sy });
        const roll = rand();
        const baseKind: EnemyKind =
          roll < 0.28 ? 'ghoul' : roll < 0.54 ? 'phantom' : roll < 0.77 ? 'wolf_pack' : 'bramble_stalker';
        built.push({
          id,
          kind: baseKind,
          x: sx,
          y: sy,
          patrolRadius: Math.round(78 + rand() * 34),
          patrolSpeed: Math.round(42 + rand() * 14),
        });
      };

      while (wildCount < targetWildSpawns && wildAttempts < 2800) {
        wildAttempts += 1;
        const sx = Math.round(2350 + wildRand() * (WORLD_WIDTH - 3150));
        const bounds = getWorldBoundsAtX(sx);
        const span = bounds.maxY - bounds.minY - 460;
        if (span <= 80) continue;
        const sy = Math.round(bounds.minY + 230 + wildRand() * span);

        if (!canPlaceWildSpawn(sx, sy, 540)) continue;

        const id = `wild_scatter_${wildCount}`;
        wildCount += 1;
        recordWildPackAt(id, sx, sy, wildRand);
      }

      // Extra low-level spawns west of the Watchpost Line fence (strictly x < 22350 < EASTERN_GATE_X, so Lv. 1-5),
      // heavily populating the open southern lands and western meadows without crowding towns, homesteads, roads, or water.
      const westFenceMaxX = 22350;
      const westSouthRand = seededRand(842917);
      let westSouthCount = 0;
      let westSouthAttempts = 0;
      while (westSouthCount < 26 && westSouthAttempts < 2400) {
        westSouthAttempts += 1;
        const sx = Math.round(2450 + westSouthRand() * (westFenceMaxX - 2450));
        const bounds = getWorldBoundsAtX(sx);
        const southMinY = 2950;
        const southMaxY = bounds.maxY - 230;
        if (southMaxY - southMinY <= 120) continue;
        const sy = Math.round(southMinY + westSouthRand() * (southMaxY - southMinY));

        if (!canPlaceWildSpawn(sx, sy, 440)) continue;

        const id = `west_south_wild_${westSouthCount}`;
        westSouthCount += 1;
        recordWildPackAt(id, sx, sy, westSouthRand);
      }

      let westFieldCount = 0;
      let westFieldAttempts = 0;
      while (westFieldCount < 14 && westFieldAttempts < 1600) {
        westFieldAttempts += 1;
        const sx = Math.round(2450 + westSouthRand() * (westFenceMaxX - 2450));
        const bounds = getWorldBoundsAtX(sx);
        const span = bounds.maxY - bounds.minY - 460;
        if (span <= 80) continue;
        const sy = Math.round(bounds.minY + 230 + westSouthRand() * span);

        if (!canPlaceWildSpawn(sx, sy, 460)) continue;

        const id = `west_field_wild_${westFieldCount}`;
        westFieldCount += 1;
        recordWildPackAt(id, sx, sy, westSouthRand);
      }
      cachedWildScatterSpawns = built;
    }

    for (const wsp of cachedWildScatterSpawns) {
      if (gameStore.defeatedSpawnIds.has(wsp.id)) continue;
      const effectiveKind = this.getEffectiveOverworldKind(wsp.kind, wsp.id);
      this.spawnSingleSpecter({ ...wsp, kind: effectiveKind }, false, wsp.kind);
    }
  }

  private spawnSingleSpecter(
    spawn: OverworldEnemySpawn,
    isBountyTarget = false,
    baseKindOverride?: EnemyKind,
    overrideX?: number,
    overrideY?: number,
    overrideAngle?: number
  ): void {
    if (this.specters.some((s) => s.spawn.id === spawn.id)) return;
    const rawX = overrideX !== undefined ? overrideX : spawn.x;
    const rawY = overrideY !== undefined ? overrideY : spawn.y;
    const safePos = this.findDryLandPosition(rawX, rawY);
    const sx = safePos.x;
    const sy = safePos.y;
    const isDuskBoss =
      spawn.kind === 'dusk_harvester' ||
      spawn.kind === 'dusk_stag' ||
      spawn.kind === 'bounty_ashen_stag';
    const isDuskVariant =
      spawn.kind === 'crimson_ghoul' ||
      spawn.kind === 'crimson_phantom' ||
      spawn.kind === 'crimson_wolf_pack';
    const isPhantom =
      spawn.kind === 'phantom' ||
      spawn.kind === 'reaver' ||
      spawn.kind === 'mist_sovereign' ||
      spawn.kind === 'bounty_bell_wraith' ||
      spawn.kind === 'bounty_mire_revenant' ||
      spawn.kind === 'bounty_gravedigger_wraith' ||
      spawn.kind === 'bounty_starfall_archivist';
    const isWolfPack = spawn.kind === 'wolf_pack' || spawn.kind === 'bounty_silvermane_alpha';
    const isBrambleStalker = spawn.kind === 'bramble_stalker';
    const isBoss = spawn.kind === 'reaver' || spawn.kind === 'mist_sovereign' || isBountyTarget || isDuskBoss;
    const shadow = this.add
      .image(sx, sy - 2, 'ground_shadow')
      .setScale(isDuskBoss ? 1.18 : isBoss ? 0.95 : isWolfPack || spawn.kind === 'crimson_wolf_pack' ? 0.9 : isBrambleStalker ? 0.84 : 0.68, 0.58)
      .setDepth(sy - 1);

    let sprite: Phaser.GameObjects.Sprite;
    if (isDuskBoss || isDuskVariant) {
      const tpl = ENEMY_TEMPLATES[spawn.kind];
      const floating = spawn.kind === 'crimson_phantom';
      sprite = this.add.sprite(sx, floating ? sy - 26 : sy, tpl.spriteKey);
      const scale =
        spawn.kind === 'dusk_stag' || spawn.kind === 'bounty_ashen_stag'
          ? 0.42
          : spawn.kind === 'dusk_harvester'
            ? 0.40
            : spawn.kind === 'crimson_wolf_pack'
              ? 0.30
              : 0.32;
      sprite.setOrigin(0.5, floating ? 0.5 : 1).setScale(scale);
      const duskAnimKey =
        spawn.kind === 'crimson_ghoul'
          ? 'crimson-ghoul-walk'
          : spawn.kind === 'crimson_phantom'
            ? 'crimson-phantom-float'
            : spawn.kind === 'crimson_wolf_pack'
              ? 'crimson-wolf-walk'
              : spawn.kind === 'dusk_harvester'
                ? 'dusk-harvester-walk'
                : 'dusk-stag-walk';
      if (this.anims.exists(duskAnimKey)) {
        sprite.play(duskAnimKey);
      }
      if (spawn.kind === 'bounty_ashen_stag') sprite.setTint(0xffe8b6);
    } else if (isPhantom) {
      sprite = this.add.sprite(sx, sy - 46, 'phantom_float');
      sprite.setOrigin(0.5, 0.5).setScale(isBoss ? 0.36 : 0.30);
      sprite.play('phantom-float');
      if (spawn.kind === 'reaver') sprite.setTint(0xd8a8ff);
      else if (spawn.kind === 'mist_sovereign') sprite.setTint(0x9ee8ff);
      else if (spawn.kind === 'bounty_bell_wraith') sprite.setTint(0xe8e2ff);
      else if (spawn.kind === 'bounty_mire_revenant') sprite.setTint(0x8ef2d2);
      else if (spawn.kind === 'bounty_gravedigger_wraith') sprite.setTint(0xc8b2ff);
      else if (spawn.kind === 'bounty_starfall_archivist') sprite.setTint(0xd8b8ff);
    } else if (isWolfPack) {
      sprite = this.add.sprite(sx, sy, 'wolf_walk');
      sprite.setOrigin(0.5, 1).setScale(isBountyTarget ? 0.35 : 0.28);
      sprite.play('wolf-walk');
      if (spawn.kind === 'bounty_silvermane_alpha') sprite.setTint(0xb8dcff);
    } else if (isBrambleStalker) {
      sprite = this.add.sprite(sx, sy, 'bramble_stalker_walk');
      sprite.setOrigin(0.5, 1).setScale(0.31);
      if (this.anims.exists('bramble-stalker-walk')) {
        sprite.play('bramble-stalker-walk');
      }
    } else {
      sprite = this.add.sprite(sx, sy, 'ghoul_walk');
      sprite.setOrigin(0.5, 1).setScale(isBountyTarget ? 0.36 : 0.30);
      sprite.play('ghoul-walk');
      if (spawn.kind === 'bounty_lantern_jaw') sprite.setTint(0xffb878);
      else if (spawn.kind === 'bounty_cinder_warden') sprite.setTint(0xff9460);
    }
    sprite.setDepth(sy);

    const tpl = ENEMY_TEMPLATES[spawn.kind];
    const isInStartZone =
      spawn.id.startsWith('start_zone_') ||
      (spawn.x <= STARTING_ZONE_BOUNDS.wallX &&
        spawn.y >= STARTING_ZONE_BOUNDS.wallTopY &&
        !tpl.isBoss);
    const { level: estEnemyLv } = computeOverworldEnemyScaling(
      spawn.x,
      spawn.y,
      Boolean(tpl.isBoss),
      isInStartZone,
      false
    );
    const labelOffsetY =
      spawn.kind === 'dusk_stag' || spawn.kind === 'bounty_ashen_stag'
        ? 216
        : spawn.kind === 'dusk_harvester'
          ? 196
          : spawn.kind === 'crimson_ghoul'
            ? 176
            : spawn.kind === 'crimson_phantom'
              ? 140
              : spawn.kind === 'crimson_wolf_pack'
                ? 98
                : isBoss
                  ? 132
                  : isWolfPack
                    ? 88
                    : 116;
    const labelPrefix = isBountyTarget ? '★ ' : isDuskBoss ? '☠ ' : isDuskVariant ? '☾ ' : '';
    const labelBg = isBountyTarget
      ? '#7a2c1ecc'
      : isDuskBoss
        ? '#6b0c18e6'
        : isDuskVariant
          ? '#55141ed9'
          : isBoss
            ? '#6d1c38cc'
            : '#2a1e16b8';
    const label = this.add
      .text(sx, sy - labelOffsetY, `${labelPrefix}Lv. ${estEnemyLv} ${tpl.name}`, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: isDuskBoss ? '13px' : '12px',
        fontStyle: 'bold',
        color: isDuskBoss ? '#ffd6d6' : isBoss ? '#fff3d4' : isDuskVariant ? '#ffdfd8' : '#fdf6e3',
        backgroundColor: labelBg,
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(2000);

    let bossAura: Phaser.GameObjects.Image | undefined;
    let bossRing: Phaser.GameObjects.Ellipse | undefined;
    if (isDuskBoss) {
      bossRing = this.add
        .ellipse(sx, sy - 4, 132, 44, 0xd81024, 0.24)
        .setStrokeStyle(3, 0xff3b4d, 0.85)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(sy - 2);
      bossAura = this.add
        .image(sx, sy - 86, 'memory_wisp')
        .setOrigin(0.5, 0.5)
        .setScale(3.6)
        .setTint(0xff1e2d)
        .setAlpha(0.55)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(sy - 1);
      sprite.setTint(0xffb8be);
    }

    this.specters.push({
      spawn,
      baseKind: baseKindOverride ?? spawn.kind,
      sprite,
      shadow,
      label,
      bossAura,
      bossRing,
      bossParticleTimer: isDuskBoss ? Phaser.Math.FloatBetween(0.02, 0.12) : undefined,
      angle: overrideAngle ?? Phaser.Math.FloatBetween(0, Math.PI * 2),
      baseX: spawn.x,
      baseY: spawn.y,
      chasing: false,
    });
  }

  private buildStartingZoneWall(): void {
    const { wallX, wallTopY, gateY, gateHalfHeight } = STARTING_ZONE_BOUNDS;
    const wallGfx = this.add.graphics().setDepth(-30);

    // Deterministic organic jitter so the storybook fence feels hand-inked, never flat/geometric
    const hash = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    // Soft hand-painted watercolor mossy dry-stone & crooked split-rail paddock fence
    const drawStorybookFenceRun = (x1: number, y1: number, x2: number, y2: number) => {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < 12) return;
      const horiz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);

      // 1. Feathered watercolor mossy-meadow & damp-earth shadow wash beneath the fence
      const washSteps = Math.max(6, Math.ceil(dist / 32));
      for (let i = 0; i <= washSteps; i++) {
        const t = i / washSteps;
        const wx = Phaser.Math.Linear(x1, x2, t) + (hash(i * 3.1 + x1) - 0.5) * 14;
        const wy = Phaser.Math.Linear(y1, y2, t) + (hash(i * 5.7 + y1) - 0.5) * 14;
        const rx = (horiz ? 54 : 38) + hash(i * 7.3 + x1) * 24;
        const ry = (horiz ? 30 : 52) + hash(i * 9.1 + y1) * 18;
        wallGfx.fillStyle(0x3f533a, 0.16);
        wallGfx.fillEllipse(wx, wy + 7, rx * 1.25, ry * 1.25);
        wallGfx.fillStyle(0x5d6d49, 0.18);
        wallGfx.fillEllipse(wx - 4, wy + 5, rx * 0.9, ry * 0.85);
        wallGfx.fillStyle(0x6c5e4b, 0.13);
        wallGfx.fillEllipse(wx + 4, wy + 6, rx * 0.65, ry * 0.6);
      }

      // 2. Organic clustered mossy fieldstones (varied sizes, warm parchment-stone washes, soft ink strokes)
      const stoneCount = Math.max(4, Math.floor(dist / 24));
      for (let i = 0; i < stoneCount; i++) {
        const t = (i + 0.4 + hash(i * 4.7 + x1) * 0.25) / stoneCount;
        const jitterA = (hash(i * 11.3 + x1) - 0.5) * 9;
        const jitterB = (hash(i * 7.9 + y1) - 0.5) * 7;
        const sx = Phaser.Math.Linear(x1, x2, t) + (horiz ? jitterB : jitterA);
        const sy = Phaser.Math.Linear(y1, y2, t) + (horiz ? jitterA : jitterB);
        const sw = (horiz ? 24 : 21) + (hash(i * 13.7 + x2) - 0.5) * 12;
        const sh = (horiz ? 15 : 22) + (hash(i * 17.3 + y2) - 0.5) * 10;

        // Watercolor wash shadow
        wallGfx.fillStyle(0x2a231a, 0.22);
        wallGfx.fillEllipse(sx + 3, sy + 5, sw + 6, sh + 4);
        // Stone body with warm storybook palette variation
        const palette = [0x9c9484, 0xaba290, 0x8c8575, 0x948f7e];
        const tone = palette[Math.floor(hash(i * 19.7 + y1) * palette.length)];
        wallGfx.fillStyle(tone, 0.9);
        wallGfx.fillEllipse(sx, sy, sw, sh);
        // Soft sunlit top highlight wash
        wallGfx.fillStyle(0xcac1ad, 0.44);
        wallGfx.fillEllipse(sx - 2.5, sy - 2.5, sw * 0.6, sh * 0.48);
        // Delicate sepia ink contour
        wallGfx.lineStyle(1.3, 0x4b4034, 0.62);
        wallGfx.strokeEllipse(sx, sy, sw, sh);

        // Occasional secondary tucked pebble + soft moss pad
        if (hash(i * 19.1 + x1 + y1) > 0.42) {
          const mx = sx + (hash(i * 21.3) - 0.5) * 14;
          const my = sy - 3 + (hash(i * 25.1) - 0.5) * 8;
          wallGfx.fillStyle(0x647e4f, 0.62);
          wallGfx.fillEllipse(mx, my, 15 + hash(i * 27.3) * 8, 9 + hash(i * 29.1) * 5);
          wallGfx.fillStyle(0x88a268, 0.48);
          wallGfx.fillEllipse(mx - 2, my - 2, 9, 5.5);
        }
      }

      // 3. Gently crooked hand-hewn split-rail timbers & tapered gnarled posts
      const postSpan = 92;
      const postCount = Math.max(2, Math.round(dist / postSpan));
      const posts: Array<{ x: number; y: number; h: number; lean: number }> = [];
      for (let i = 0; i <= postCount; i++) {
        const t = i / postCount;
        const px = Phaser.Math.Linear(x1, x2, t) + (hash(i * 23.1 + y1) - 0.5) * 8;
        const py = Phaser.Math.Linear(y1, y2, t) + (hash(i * 29.3 + x1) - 0.5) * 8;
        const h = 28 + hash(i * 37.1 + x1) * 10;
        const lean = (hash(i * 31.7 + x1) - 0.5) * 5.5;
        posts.push({ x: px, y: py, h, lean });
      }

      // Curved organic hand-painted split rails between posts
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i];
        const b = posts[i + 1];
        for (const railFrac of [0.74, 0.42]) {
          const ay = a.y - a.h * railFrac;
          const by = b.y - b.h * railFrac;
          const midX = (a.x + b.x) * 0.5 + (hash(i * 41.3 + railFrac * 10) - 0.5) * 5;
          const midY = (ay + by) * 0.5 + (hash(i * 43.7 + railFrac * 10) - 0.5) * 4 + 1.5;

          // Soft dark-sepia shadow under-stroke
          wallGfx.lineStyle(6.0, 0x3f2d1e, 0.58);
          wallGfx.beginPath();
          wallGfx.moveTo(a.x, ay + 1.5);
          wallGfx.lineTo(midX, midY + 1.5);
          wallGfx.lineTo(b.x, by + 1.5);
          wallGfx.strokePath();

          // Warm weathered oak watercolor body
          wallGfx.lineStyle(4.0, 0x8a6644, 0.92);
          wallGfx.beginPath();
          wallGfx.moveTo(a.x, ay);
          wallGfx.lineTo(midX, midY);
          wallGfx.lineTo(b.x, by);
          wallGfx.strokePath();

          // Sunlit birch-bark highlight stroke
          wallGfx.lineStyle(1.4, 0xc4a27b, 0.62);
          wallGfx.beginPath();
          wallGfx.moveTo(a.x, ay - 1.4);
          wallGfx.lineTo(midX, midY - 1.4);
          wallGfx.lineTo(b.x, by - 1.4);
          wallGfx.strokePath();
        }
      }

      // Tapered, slightly leaning hand-hewn wooden posts with grass blades & wildflower dots at base
      for (let i = 0; i < posts.length; i++) {
        const p = posts[i];
        const topX = p.x + p.lean;
        const topY = p.y - p.h;
        wallGfx.fillStyle(0x281e15, 0.24);
        wallGfx.fillEllipse(p.x + 3, p.y + 4, 20, 10);

        const poly = [
          new Phaser.Math.Vector2(p.x - 6, p.y + 2),
          new Phaser.Math.Vector2(p.x + 6, p.y + 2),
          new Phaser.Math.Vector2(topX + 4.5, topY + 2),
          new Phaser.Math.Vector2(topX, topY - 2),
          new Phaser.Math.Vector2(topX - 5, topY + 2),
        ];
        wallGfx.fillStyle(0x745437, 0.96);
        wallGfx.fillPoints(poly, true);
        wallGfx.fillStyle(0xa07b55, 0.52);
        wallGfx.fillPoints(
          [
            new Phaser.Math.Vector2(p.x - 4, p.y),
            new Phaser.Math.Vector2(p.x + 1, p.y),
            new Phaser.Math.Vector2(topX + 0.5, topY + 1),
            new Phaser.Math.Vector2(topX - 3.5, topY + 2),
          ],
          true
        );
        wallGfx.lineStyle(1.5, 0x3b2819, 0.78);
        wallGfx.strokePoints(poly, true);

        // Organic grass tufts & occasional tiny cream wildflower at post base
        wallGfx.lineStyle(1.5, 0x4c6840, 0.78);
        for (const gx of [-8, -3, 5, 9]) {
          const bladeH = 6 + hash(i * 53.1 + gx) * 6;
          wallGfx.lineBetween(p.x + gx, p.y + 4, p.x + gx + (gx < 0 ? -2.5 : 2.5), p.y + 4 - bladeH);
        }
        if (hash(i * 61.7 + y1) > 0.58) {
          wallGfx.fillStyle(0xf5e8b8, 0.85);
          wallGfx.fillCircle(p.x + (hash(i * 67.3) - 0.5) * 16, p.y + 3, 2.2);
        }
      }
    };

    // Hand-drawn watercolor top-down mossy-stone & timber fence segments matching the starting gate & roadside fences
    const placeWatercolorFenceRun = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const total = Math.hypot(dx, dy);
      if (total < 12) return;
      const angle = Math.atan2(dy, dx);
      const segW = 148;
      const fenceThickness = 42;
      const count = Math.max(1, Math.round(total / segW));
      const step = total / count;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const cx = x1 + dx * t;
        const cy = y1 + dy * t;
        this.add
          .image(cx + 4, cy + 6, 'ground_shadow')
          .setDisplaySize(step + 26, 30)
          .setRotation(angle)
          .setAlpha(0.24)
          .setDepth(cy - 4);
        this.add
          .image(cx, cy, 'props_starting_fence_h')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(step + 22, fenceThickness)
          .setRotation(angle)
          .setDepth(cy);
      }
    };

    // Northern boundary fence of starting zone (x = 40..wallX, y = wallTopY)
    placeWatercolorFenceRun(40, wallTopY, wallX, wallTopY);
    // Eastern boundary fence above the road gate
    placeWatercolorFenceRun(wallX, wallTopY, wallX, gateY - gateHalfHeight + 8);
    // Eastern boundary fence below the road gate
    placeWatercolorFenceRun(wallX, gateY + gateHalfHeight - 8, wallX, getWorldBoundsAtX(wallX).maxY - 40);

    // Hand-painted watercolor top-down starting gate aligned vertically with the fence
    const gateOpenNow = gameStore.isStartingZoneGateOpen();
    this.startGateShadow = this.add
      .image(wallX + 4, gateY + 4, 'ground_shadow')
      .setScale(1.15, 3.6)
      .setAlpha(0.26)
      .setDepth(gateY - 3)
      .setVisible(!gateOpenNow);
    this.startGateSprite = this.add
      .image(wallX, gateY, 'props_starting_gate_closed')
      .setOrigin(0.5, 0.5)
      .setScale(0.90)
      .setDepth(gateY)
      .setVisible(!gateOpenNow);
    // Warm lantern glows centered on the upper & lower mossy stone gatepost lanterns (hidden once gate disappears)
    this.startGateLanterns = [
      this.addLanternGlow(wallX, gateY - 129),
      this.addLanternGlow(wallX, gateY + 129),
    ];
    for (const g of this.startGateLanterns) {
      g.setVisible(!gateOpenNow);
    }

    this.startGateBarGfx = this.add.graphics().setDepth(gateY);
    this.startGateTag = null;
    this.refreshStartingZoneGateVisual();

    if (!gateOpenNow) {
      this.interactives.push({
        id: 'crossroads_road_gate',
        x: wallX - 24,
        y: gateY,
        radius: 98,
        label: 'Crossroads Road Gate (Barred — Talk to Warden Mael)',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isStartingZoneGateOpen()) return;
          const q = gameStore.quest;
          const ready = gameStore.isFirstQuestReadyToTurnIn();
          const gateActions: DialoguePayload['actions'] = [];
          if (ready) {
            gateActions.push({
              label: 'Turn In Quest to Warden Mael Beside Gate',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                this.openWardenDialogue();
              },
            });
          }
          gateActions.push({
            label: ready ? 'Step Back' : 'Back to the Yard',
            primary: !ready,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          });
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Crossroads Road Gate • Barred',
            portrait: 'path',
            speakerTone: 'path',
            body: ready
              ? 'The weathered timber road gate is still latched, though you\'ve cleared all the required Ghouls and Phantoms!\n\nPath points right beside the northern gatepost: "Warden Mael is standing right next to us, Cutlass! Turn in our starter quest to him and he\'ll swing the gate open right now!"'
              : `A hand-hewn timber gate bars the highway out of the Crossroads yard. Warden Mael stands watch right beside the northern gatepost.\n\nHis pinned notice reads: "Clear ${q.ghoulsTarget} Restless Ghouls (${q.ghoulsSlain}/${q.ghoulsTarget}) and ${q.phantomsTarget} Wandering Phantoms (${q.phantomsSlain}/${q.phantomsTarget}) inside the paddock, then turn the quest in to me right beside this gate to open the road!"`,
            actions: gateActions,
          } as DialoguePayload);
        },
      });
    }
  }

  private buildEasternHighwayFence(): void {
    this.easternBorderFenceSegments = [];
    this.easternGateVisuals = [];

    const baseX = 22800;
    const roadGateY = 1180;
    const roadGateHalfH = 132;
    const trailGateY = 3385;
    const trailGateHalfH = 122;

    // Natural gently winding north-to-south frontier line passing squarely through x = 22800 at both road crossings
    const fenceXAtY = (y: number): number => {
      const span = trailGateY - roadGateY;
      const phase = ((y - roadGateY) / span) * Math.PI;
      return baseX + Math.sin(phase) * 145 + Math.sin(phase * 2) * 38;
    };

    const placeWindingFenceRun = (yStart: number, yEnd: number) => {
      const totalY = yEnd - yStart;
      if (totalY < 24) return;
      const stepCount = Math.max(1, Math.round(totalY / 146));
      const fenceThickness = 42;
      for (let i = 0; i < stepCount; i++) {
        const y1 = Phaser.Math.Linear(yStart, yEnd, i / stepCount);
        const y2 = Phaser.Math.Linear(yStart, yEnd, (i + 1) / stepCount);
        const x1 = fenceXAtY(y1);
        const x2 = fenceXAtY(y2);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const segLen = Math.hypot(dx, dy);
        if (segLen < 8) continue;
        const angle = Math.atan2(dy, dx);
        const cx = (x1 + x2) * 0.5;
        const cy = (y1 + y2) * 0.5;

        this.easternBorderFenceSegments.push({ x1, y1, x2, y2 });

        this.add
          .image(cx + 4, cy + 6, 'ground_shadow')
          .setDisplaySize(segLen + 26, 30)
          .setRotation(angle)
          .setAlpha(0.24)
          .setDepth(cy - 4);
        this.add
          .image(cx, cy, 'props_starting_fence_h')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(segLen + 22, fenceThickness)
          .setRotation(angle)
          .setDepth(cy);
      }
    };

    const boundsAtFence = getWorldBoundsAtX(baseX);
    const northBorderY = boundsAtFence.minY + 20;
    const southBorderY = boundsAtFence.maxY - 20;

    // 1. North border down to Main Northern Highway gate
    placeWindingFenceRun(northBorderY, roadGateY - roadGateHalfH + 8);
    // 2. Main Northern Highway gate down to Mistvale South Moorland wagon trail gate
    placeWindingFenceRun(roadGateY + roadGateHalfH - 8, trailGateY - trailGateHalfH + 8);
    // 3. Mistvale South Moorland wagon trail gate down to South border
    placeWindingFenceRun(trailGateY + trailGateHalfH - 8, southBorderY);

    // Top-down storybook gates along The Watchpost Line at each road/trail crossing (closed until Story Quest unlocks)
    const gateSpecs = [
      {
        id: 'eastern_frontier_gate_highway',
        x: baseX,
        y: roadGateY,
        halfH: roadGateHalfH,
        scale: 0.9,
        lanternOff: 129,
        title: 'Watchpost Gate • Barred',
        label: 'Inspect Watchpost Gate (Barred)',
      },
      {
        id: 'eastern_frontier_gate_south_trail',
        x: baseX,
        y: trailGateY,
        halfH: trailGateHalfH,
        scale: 0.84,
        lanternOff: 118,
        title: 'The Watchpost Line • South Trail Gate',
        label: 'Inspect South Watchpost Gate (Barred)',
      },
    ];

    const gateOpenNow = Boolean(gameStore.quest.easternGateUnlocked);
    for (const g of gateSpecs) {
      const shadow = this.add
        .image(g.x + 4, g.y + 4, 'ground_shadow')
        .setScale(1.15, 3.6)
        .setAlpha(0.26)
        .setDepth(g.y - 3)
        .setVisible(!gateOpenNow);
      const sprite = this.add
        .image(g.x, g.y, 'props_starting_gate_closed')
        .setOrigin(0.5, 0.5)
        .setScale(g.scale)
        .setDepth(g.y)
        .setVisible(!gateOpenNow);
      const lanterns = [
        this.addLanternGlow(g.x, g.y - g.lanternOff),
        this.addLanternGlow(g.x, g.y + g.lanternOff),
      ];
      for (const lg of lanterns) {
        lg.setVisible(!gateOpenNow);
      }

      this.easternGateVisuals.push({
        id: g.id,
        x: g.x,
        y: g.y,
        halfH: g.halfH,
        shadow,
        sprite,
        lanterns,
      });

      this.interactives.push({
        id: g.id,
        x: g.x - 10,
        y: g.y,
        radius: 64,
        label: g.label,
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.quest.easternGateUnlocked) return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: g.title,
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Heavy timber crossbars and an iron watch-latch seal the eastern frontier gate.\n\n' +
              'Path tests the iron bolt and glances east through the fog: "Locked tight from Briarhollow\'s watch, Cutlass. Looks like we\'ll need to figure out how to win over Town Elder Halvard back in Briarhollow before they\'ll let us pass."',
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

    // Gate Warden Fenwick — stern frontier gatekeeper stationed on the west side of the main-road gate (shelters during Crimson Dusk)
    const fenwickX = baseX - 96;
    const fenwickY = roadGateY - 76;
    const fenwickShadow = this.add
      .image(fenwickX, fenwickY - 2, 'ground_shadow')
      .setScale(0.76, 0.58)
      .setDepth(fenwickY - 1);
    const fenwickSprite = this.add
      .image(fenwickX, fenwickY, 'npc_gate_warden_fenwick')
      .setOrigin(0.5, 0.97)
      .setScale(0.34)
      .setDepth(fenwickY);
    this.villageNpcObjects.push(fenwickShadow, fenwickSprite);
    this.addStoryQuestIndicator(
      fenwickX,
      fenwickY - 122,
      'Deep Investigation',
      () =>
        !gameStore.crimsonDuskActive &&
        gameStore.isLlewBrothersQuestComplete() &&
        !gameStore.quest.easternGateUnlocked &&
        ((gameStore.quest.deepInvestigationStage ?? 0) === 2 ||
          (gameStore.quest.deepInvestigationStage ?? 0) === 9)
    );
    this.interactives.push({
      id: 'eastern_gate_warden_fenwick',
      x: fenwickX,
      y: fenwickY,
      radius: 112,
      label: 'Speak with Gate Warden Fenwick',
      onInteract: () => this.openGateWardenFenwickDialogue(),
    });
  }

  private refreshEasternGatesVisual(): void {
    const isOpen = Boolean(gameStore.quest.easternGateUnlocked);
    for (const g of this.easternGateVisuals) {
      if (g.sprite && g.sprite.scene) g.sprite.setVisible(!isOpen);
      if (g.shadow && g.shadow.scene) g.shadow.setVisible(!isOpen);
      for (const lg of g.lanterns) {
        if (lg && lg.scene) lg.setVisible(!isOpen);
      }
    }
  }

  private refreshStartingZoneGateVisual(): void {
    const isOpen = gameStore.isStartingZoneGateOpen();
    const ready = gameStore.isFirstQuestReadyToTurnIn();
    if (this.startGateBarGfx) {
      this.startGateBarGfx.clear();
    }
    if (this.startGateSprite) {
      this.startGateSprite.setVisible(!isOpen);
    }
    if (this.startGateShadow) {
      this.startGateShadow.setVisible(!isOpen);
    }
    for (const g of this.startGateLanterns) {
      if (g && g.scene) g.setVisible(!isOpen);
    }
    if (isOpen) {
      this.interactives = this.interactives.filter((i) => i.id !== 'crossroads_road_gate');
    }

    if (this.startGateTag) {
      this.startGateTag.setVisible(!isOpen);
      if (!isOpen) {
        this.startGateTag.setText(
          ready
            ? 'Crossroads Gate — Turn In Quest to Warden Mael!'
            : 'Crossroads Road Gate (Barred — Speak to Warden Mael)'
        );
      }
    }
    if (this.wardenTag) {
      this.wardenTag.setText(
        isOpen
          ? 'Warden Mael'
          : ready
            ? '★ Warden Mael — Turn In Quest to Open Gate!'
            : 'Warden Mael • Gatekeeper (Turn In Quest Here)'
      );
    }
    const wardenInt = this.interactives.find((i) => i.id === 'warden');
    if (wardenInt) {
      wardenInt.label = isOpen
        ? 'Talk to Warden Mael'
        : ready
          ? 'Turn In Quest to Warden Mael (Open Gate!)'
          : 'Talk to Warden Mael (Gatekeeper)';
    }
    const gateInt = this.interactives.find((i) => i.id === 'crossroads_road_gate');
    if (gateInt) {
      gateInt.label = ready
        ? 'Gate Ready — Turn In Quest to Warden Mael'
        : 'Crossroads Road Gate (Barred — Talk to Warden Mael)';
    }
  }

  private buildWorldBorderFence(): void {
    // Run the stylized hand-drawn watercolor top-down fence along the entire outer walkable perimeter
    // (matching isInsideWorldBounds margin = 70) so players clearly see where the map boundary ends.
    const margin = 52;
    const segLen = 148;
    const fenceThickness = 42;

    const placeSegment = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 12) return;
      const angle = Math.atan2(dy, dx);
      const count = Math.max(1, Math.round(len / segLen));
      const step = len / count;
      for (let i = 0; i < count; i += 1) {
        const t = (i + 0.5) / count;
        const cx = x1 + dx * t;
        const cy = y1 + dy * t;
        this.add
          .image(cx + 4, cy + 6, 'ground_shadow')
          .setDisplaySize(step + 24, 28)
          .setRotation(angle)
          .setAlpha(0.22)
          .setDepth(cy - 4);
        this.add
          .image(cx, cy, 'props_starting_fence_h')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(step + 22, fenceThickness)
          .setRotation(angle)
          .setDepth(cy);
      }
    };

    // North & South organic curved borders (with an open gap on the south border for the southbound cobbled road)
    const sampleStep = 150;
    let prevX = margin;
    let prevBounds = getWorldBoundsAtX(prevX);
    const southGapMinX = SOUTH_COBBLE_GATE_X - SOUTH_COBBLE_GATE_HALF_WIDTH;
    const southGapMaxX = SOUTH_COBBLE_GATE_X + SOUTH_COBBLE_GATE_HALF_WIDTH;
    for (let x = margin + sampleStep; x <= WORLD_WIDTH - margin + sampleStep - 1; x += sampleStep) {
      const curX = Math.min(WORLD_WIDTH - margin, x);
      const curBounds = getWorldBoundsAtX(curX);
      placeSegment(prevX, prevBounds.minY + margin, curX, curBounds.minY + margin);
      const segMidX = (prevX + curX) * 0.5;
      if (segMidX < southGapMinX || segMidX > southGapMaxX) {
        placeSegment(prevX, prevBounds.maxY - margin, curX, curBounds.maxY - margin);
      }
      prevX = curX;
      prevBounds = curBounds;
      if (curX >= WORLD_WIDTH - margin) break;
    }

    // Flanking roadside lantern/boundary posts marking the open southern highway pass
    for (const postX of [southGapMinX - 10, southGapMaxX + 10]) {
      const postY = getWorldBoundsAtX(postX).maxY - margin;
      this.add.image(postX, postY + 4, 'ground_shadow').setScale(0.62, 0.42).setAlpha(0.36).setDepth(postY - 2);
      if (this.textures.exists('props_roadside_lantern')) {
        this.add
          .image(postX, postY + 6, 'props_roadside_lantern')
          .setOrigin(0.5, 0.92)
          .setScale(0.34)
          .setDepth(postY);
        this.addLanternGlow(postX, postY - 56);
      }
    }

    // West & East vertical borders
    const westBounds = getWorldBoundsAtX(margin);
    placeSegment(margin, westBounds.minY + margin, margin, westBounds.maxY - margin);

    const eastX = WORLD_WIDTH - margin;
    const eastBounds = getWorldBoundsAtX(eastX);
    placeSegment(eastX, eastBounds.minY + margin, eastX, eastBounds.maxY - margin);
  }

  private buildMoorlandGraveyard(): void {
    const g = GRAVEYARD_BOUNDS;
    const gfx = this.add.graphics().setDepth(-44);

    // Subtle feathered watercolor shadowed mossy graveyard earth wash
    gfx.fillStyle(0x3a463d, 0.28);
    gfx.fillRoundedRect(g.x, g.y, g.w, g.h, 42);
    gfx.fillStyle(0x2d3538, 0.20);
    gfx.fillRoundedRect(g.x + 28, g.y + 24, g.w - 56, g.h - 48, 32);

    // Soft hand-washed gravel footpath leading from north & west gates to the central Whispering Mausoleum
    gfx.fillStyle(0x8a8071, 0.24);
    gfx.fillRoundedRect(g.centerX - 42, g.y, 84, g.h - 36, 20);
    gfx.fillRoundedRect(g.x, g.centerY - 36, g.w - 36, 72, 20);
    gfx.fillStyle(0x746b5e, 0.32);
    gfx.fillRoundedRect(g.centerX - 32, g.y + 6, 64, g.h - 48, 16);
    gfx.fillRoundedRect(g.x + 6, g.centerY - 26, g.w - 48, 52, 16);

    // Hand-drawn storybook top-down wrought-iron & mossy stone pillar graveyard fence (north, south, east & west runs)
    const addTopDownGraveyardFenceRun = (x1: number, y1: number, x2: number, y2: number) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const span = Math.hypot(dx, dy);
      if (span < 20) return;
      const angle = Math.atan2(dy, dx);
      const count = Math.max(1, Math.round(span / 138));
      const step = span / count;
      const fenceThickness = 36;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const cx = x1 + dx * t;
        const cy = y1 + dy * t;
        this.add
          .image(cx + 4, cy + 5, 'ground_shadow')
          .setDisplaySize(step + 22, 26)
          .setRotation(angle)
          .setAlpha(0.28)
          .setDepth(cy - 4);
        this.add
          .image(cx, cy, 'props_graveyard_fence_h')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(step + 14, fenceThickness)
          .setRotation(angle)
          .setDepth(cy);
      }
      // Top-down mossy stone cap pillar cleanly finishing the far end of the run
      this.add
        .image(x2 + 3, y2 + 4, 'ground_shadow')
        .setDisplaySize(44, 44)
        .setAlpha(0.30)
        .setDepth(y2 - 2);
      this.add
        .image(x2, y2, 'props_graveyard_pillar')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(38, 38)
        .setDepth(y2 + 1);
    };

    const addHorizontalFenceRun = (x1: number, x2: number, y: number) => addTopDownGraveyardFenceRun(x1, y, x2, y);
    const addVerticalFenceRun = (x: number, y1: number, y2: number) => addTopDownGraveyardFenceRun(x, y1, x, y2);

    // North fence (left & right of north entrance)
    addHorizontalFenceRun(g.x, g.centerX - 64, g.y);
    addHorizontalFenceRun(g.centerX + 64, g.x + g.w, g.y);
    // South fence
    addHorizontalFenceRun(g.x, g.x + g.w, g.y + g.h);
    // West fence (top & bottom of west entrance)
    addVerticalFenceRun(g.x, g.y, g.centerY - 58);
    addVerticalFenceRun(g.x, g.centerY + 58, g.y + g.h);
    // East fence
    addVerticalFenceRun(g.x + g.w, g.y, g.y + g.h);

    // Warm lantern glows flanking the North and West graveyard entrances
    this.addLanternGlow(g.centerX - 64, g.y - 34);
    this.addLanternGlow(g.centerX + 64, g.y - 34);
    this.addLanternGlow(g.x, g.centerY - 92);
    this.addLanternGlow(g.x, g.centerY + 24);

    // Scatter hand-drawn painted storybook weathered tombstones, tilted headstones & stone crosses
    const headstones = [
      { x: g.x + 95, y: g.y + 95, style: 'arch' },
      { x: g.x + 175, y: g.y + 115, style: 'cross' },
      { x: g.x + 255, y: g.y + 92, style: 'slab' },
      { x: g.x + 115, y: g.y + 195, style: 'slab' },
      { x: g.x + 215, y: g.y + 205, style: 'arch' },
      { x: g.x + 520, y: g.y + 95, style: 'arch' },
      { x: g.x + 610, y: g.y + 110, style: 'cross' },
      { x: g.x + 690, y: g.y + 96, style: 'slab' },
      { x: g.x + 555, y: g.y + 198, style: 'slab' },
      { x: g.x + 660, y: g.y + 210, style: 'arch' },
      { x: g.x + 105, y: g.y + 425, style: 'cross' },
      { x: g.x + 195, y: g.y + 445, style: 'arch' },
      { x: g.x + 280, y: g.y + 430, style: 'slab' },
      { x: g.x + 135, y: g.y + 530, style: 'arch' },
      { x: g.x + 240, y: g.y + 545, style: 'cross' },
      { x: g.x + 515, y: g.y + 435, style: 'slab' },
      { x: g.x + 605, y: g.y + 450, style: 'arch' },
      { x: g.x + 695, y: g.y + 430, style: 'cross' },
      { x: g.x + 545, y: g.y + 540, style: 'arch' },
      { x: g.x + 655, y: g.y + 535, style: 'slab' },
    ];

    headstones.forEach((hs, idx) => {
      const texKey =
        hs.style === 'cross'
          ? 'props_gravestone_cross'
          : hs.style === 'arch'
            ? 'props_gravestone_arch'
            : 'props_gravestone_slab';
      const scale = hs.style === 'cross' ? 0.25 + (idx % 3) * 0.012 : 0.22 + (idx % 3) * 0.014;
      const tilt = ((idx * 37) % 9) - 4;
      this.add
        .image(hs.x, hs.y + 3, 'ground_shadow')
        .setScale(0.62, 0.36)
        .setAlpha(0.42)
        .setDepth(hs.y - 2);
      this.add
        .image(hs.x, hs.y + 4, texKey)
        .setOrigin(0.5, 0.92)
        .setScale(scale)
        .setFlipX(idx % 2 === 1)
        .setAngle(tilt)
        .setDepth(hs.y);
    });

    // Optional Mini-Crypts containing mini-bosses and enchanted crypt chests (weapons, rare relics & spellbooks)
    for (const crypt of MOORLAND_MINI_CRYPTS) {
      const cleared = gameStore.clearedMiniCrypts.has(crypt.id);
      const itemDef = EQUIPMENT_ITEMS.find((it) => it.id === crypt.rewardItemId);
      const relicDef = EQUIPMENT_ITEMS.find((it) => it.id === crypt.relicItemId);
      const spellbookDef = MINI_CRYPT_SPELLBOOKS.find((sb) => sb.id === crypt.spellbookId);
      const rewardName = itemDef ? itemDef.name : 'Rare Hunter Gear';
      const relicName = relicDef ? relicDef.name : 'Enchanted Crypt Relic';
      const spellbookTitle = spellbookDef ? spellbookDef.title : 'Ancient Spellbook';

      this.add.image(crypt.x, crypt.y + 4, 'ground_shadow').setScale(1.25, 0.72).setAlpha(0.5).setDepth(crypt.y - 2);
      this.add.image(crypt.x, crypt.y, 'props_mini_crypt').setOrigin(0.5, 0.86).setScale(0.46).setDepth(crypt.y);
      // Hand-painted watercolor Mini-Crypt Chest gleaming beside the vault alcove
      const chestX = crypt.x + 48;
      const chestY = crypt.y + 14;
      this.add.image(chestX, chestY + 2, 'ground_shadow').setScale(0.58, 0.36).setAlpha(0.45).setDepth(chestY - 2);
      this.add
        .image(chestX, chestY, cleared ? 'props_crypt_chest_open' : 'props_crypt_chest')
        .setOrigin(0.5, 0.86)
        .setScale(0.28)
        .setDepth(chestY);
      if (!cleared) {
        const chestGlow = this.add
          .image(chestX, chestY - 14, 'soft_glow')
          .setTint(0xd8a8ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.1)
          .setAlpha(0.55)
          .setDepth(chestY - 1);
        this.lanternGlows.push({ sprite: chestGlow, phase: crypt.x * 0.015 });
      }
      this.addLanternGlow(crypt.x + 12, crypt.y - 36);

      this.interactives.push({
        id: `minicrypt_${crypt.id}`,
        x: crypt.x,
        y: crypt.y + 8,
        radius: 82,
        label: cleared ? `Inspect ${crypt.name} Chest (Cleared)` : `Enter ${crypt.name} (Mini-Boss & Chest)`,
        onInteract: () => {
          audioManager.playSfx('click');
          const alreadyCleared = gameStore.clearedMiniCrypts.has(crypt.id);
          if (alreadyCleared) {
            const spellbookNote = spellbookDef
              ? `\n\nRecovered Spellbook — "${spellbookDef.title}":\n${spellbookDef.excerpt}\n(${spellbookDef.blessingSummary})`
              : '';
            gameEvents.emit('ui:show-dialogue', {
              speaker: `${crypt.name} • Opened Crypt Chest`,
              portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: 'path',
              body:
                `The mossy burial vault lies quiet and at peace. Inside the open enchanted chest, you already claimed the ${rewardName}, the rare enchanted relic ${relicName}, and the spellbook "${spellbookTitle}".` +
                spellbookNote,
              actions: [
                {
                  label: 'Leave Vault',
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

          gameEvents.emit('ui:show-dialogue', {
            speaker: `${crypt.name} • Optional Mini-Crypt`,
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
            speakerTone: 'brent',
            body:
              `${crypt.loreIntro}\n\n` +
              `Enchanted Crypt Chest Rewards:\n` +
              `• Gear: ${rewardName}\n` +
              `• Rare Enchanted Relic: ${relicName}\n` +
              `• Spellbook: ${spellbookTitle}\n` +
              (gameStore.graveyardWardedGraves.size > 0
                ? `\n(Active Graveyard Wards: ${gameStore.graveyardWardedGraves.size}/3 — weakening spectral attacks by ${Math.round(gameStore.getGraveyardWardReduction(crypt.bossKind) * 100)}%!)`
                : '\n(Tip: Placing Hunter Wards at nearby graves weakens spectral foes inside!)'),
            actions: [
              {
                label: `Challenge Vault Guardian`,
                primary: true,
                onClick: () => {
                  audioManager.playSfx('encounter');
                  gameEvents.emit('ui:close-dialogue');
                  this.triggerBattle(crypt.bossKind, crypt.bossSpawnId);
                },
              },
              {
                label: 'Step Back',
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

    // Consecrated Grave Warding Sites: placing Hunter Wards near graves weakens incoming spectral attacks
    // and triggers a glowing purple pulse animation whenever a spectral enemy moves nearby!
    for (const gw of MOORLAND_WARD_GRAVES) {
      const warded = gameStore.graveyardWardedGraves.has(gw.id);
      const runeSprite = this.add
        .image(gw.x, gw.y + 8, 'ward_rune')
        .setScale(0.24)
        .setAlpha(warded ? 0.88 : 0.16)
        .setTint(warded ? 0xffe48a : 0x99b3c4)
        .setDepth(gw.y - 4);
      const purpleAura = this.add
        .image(gw.x, gw.y + 4, 'soft_glow')
        .setTint(0xb86bff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.4)
        .setAlpha(0)
        .setDepth(gw.y - 3);
      this.graveyardWardVisuals.push({
        id: gw.id,
        x: gw.x,
        y: gw.y,
        runeSprite,
        purpleAura,
        pulseTimer: 0,
        phase: gw.x * 0.01,
      });

      const wardInt: InteractivePoint = {
        id: `grave_ward_${gw.id}`,
        x: gw.x,
        y: gw.y,
        radius: 66,
        label: warded ? `${gw.name} (Hunter Ward Active)` : `Place Hunter Ward at ${gw.name}`,
        onInteract: () => {
          if (gameStore.graveyardWardedGraves.has(gw.id)) {
            audioManager.playSfx('click');
            const pct = Math.round(gameStore.getGraveyardWardReduction('phantom') * 100);
            gameEvents.emit('ui:show-dialogue', {
              speaker: `${gw.name} • Warded`,
              portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: 'brent',
              body: `A glowing Hunter Ward hums softly beside the mossy headstone, pulsing vivid violet whenever a spectral enemy drifts near.\n\nActive Graveyard Wards: ${gameStore.graveyardWardedGraves.size}/${MOORLAND_WARD_GRAVES.length} (Weakening incoming spectral enemy attacks by -${pct}%!)`,
              actions: [
                {
                  label: 'Continue',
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

          gameStore.placeGraveyardWard(gw.id);
          audioManager.playSfx('ward');
          runeSprite.setTint(0xffe48a).setAlpha(0.92);
          wardInt.label = `${gw.name} (Hunter Ward Active)`;

          // Golden-violet rune shimmer flourish around the warded grave
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * Math.PI * 2;
            const spark = this.add
              .image(gw.x, gw.y, 'soft_glow')
              .setTint(i % 2 === 0 ? 0xffe28a : 0xc77dff)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.28)
              .setDepth(gw.y + 40);
            this.tweens.add({
              targets: spark,
              x: gw.x + Math.cos(ang) * 44,
              y: gw.y + Math.sin(ang) * 32 - 22,
              alpha: 0,
              duration: 580,
              ease: 'Quad.easeOut',
              onComplete: () => spark.destroy(),
            });
          }

          const pct = Math.round(gameStore.getGraveyardWardReduction('phantom') * 100);
          gameEvents.emit('ui:show-dialogue', {
            speaker: `Hunter Ward Inscribed • ${gw.name}`,
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
            speakerTone: 'brent',
            body:
              `Brent kneels beside the mossy headstone and traces a glowing Hunter Ward into the damp earth. A serene warmth ripples across the Moorland Graveyard—and the rune will pulse glowing purple whenever a specter drifts nearby!\n\n` +
              `Active Graveyard Wards: ${gameStore.graveyardWardedGraves.size}/${MOORLAND_WARD_GRAVES.length} — Incoming spectral enemy attacks are now weakened by -${pct}%!`,
            actions: [
              {
                label: 'Press On',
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
      this.interactives.push(wardInt);
    }
  }

  private spawnOverworldLostBooks(): void {
    // Lost Book #1 in Overworld: Herbalist's Almanac of the First Mist near Mistvale Ruins
    const bookDef = LOST_BOOKS.find((b) => b.id === 'book_herbals_of_old');
    if (!bookDef || gameStore.foundBooks.has(bookDef.id) || gameStore.returnedBooks.has(bookDef.id)) return;

    const bx = 2440;
    const by = 1510;
    const glow = this.add
      .image(bx, by - 20, 'memory_wisp')
      .setTint(0xffe596)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.65)
      .setAlpha(0.7)
      .setDepth(by - 1);
    this.lanternGlows.push({ sprite: glow, phase: 0.9 });

    const gfx = this.add.graphics().setDepth(by);
    gfx.fillStyle(0x2d241b, 0.35);
    gfx.fillEllipse(bx, by + 4, 42, 14);
    gfx.fillStyle(0x3a6b4e, 1);
    gfx.fillRoundedRect(bx - 16, by - 22, 32, 22, 4);
    gfx.lineStyle(2, 0xf2d479, 0.95);
    gfx.strokeRoundedRect(bx - 16, by - 22, 32, 22, 4);

    const tag = this.addWorldTag(bx, by - 46, `Lost Book: ${bookDef.title}`);
    this.interactives.push({
      id: `lost_book_${bookDef.id}`,
      x: bx,
      y: by,
      radius: 64,
      label: `Pick Up "${bookDef.title}"`,
      onInteract: () => {
        if (!gameStore.collectLostBook(bookDef.id)) return;
        audioManager.playSfx('levelup');
        this.lanternGlows = this.lanternGlows.filter((lg) => lg.sprite !== glow);
        glow.setVisible(false).destroy();
        gfx.setVisible(false).destroy();
        tag.setVisible(false).destroy();
        this.spawnGatherBurst(bx, by - 14, 0xffe596);
        this.interactives = this.interactives.filter((pt) => pt.id !== `lost_book_${bookDef.id}`);
        const bookSpeaker = gameStore.nextDiscoverySpeaker();
        const bookLine =
          bookSpeaker === 'sullivan'
            ? 'Sullivan studies the weathered spine with a quiet smile: "It is good to see old highland lore returning to Briarhollow\'s shelves rather than lost to the mist."'
            : bookSpeaker === 'brent'
              ? 'Brent grins, dusting off the cover: "Herbalist Fern is going to love seeing this back in one piece!"'
              : 'Path beams: "Herbalist Fern in Briarhollow Village will love having this back for the library shelves!"';
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Lost Library Book Found!',
          portrait: bookSpeaker,
          speakerTone: bookSpeaker,
          body: `Tucked beneath the mossy stones of Mistvale Ruins lies "${bookDef.title}"!\n\n${bookLine}`,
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

  private startDeepInvestigationQuest(): void {
    if (!gameStore.isLlewBrothersQuestComplete() || !gameStore.seenStoryBeats.has('llew_roadblock_retreated')) return;
    if ((gameStore.quest.deepInvestigationStage ?? 0) >= 1) return;
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    gameStore.quest.deepInvestigationStage = 1;
    gameStore.seenStoryBeats.add('deep_investigation_intro');
    gameStore.emitHudUpdate();
    void gameStore.saveNow();

    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Brent Branwen • Deep Investigation',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'Brent watches the mist close behind the retreating rivals, then glances toward the timber roofs and lantern-lit square of Briarhollow.\n\n' +
        '"That\'s the Llew brothers out of our way for now—but something feels off about this whole stretch of road. Before we push any farther, let\'s look around town and hear what the people here have to say. Starting with the local Hunter trainer, Instructor Gareth, sounds like a smart first stop."\n\n' +
        '✦ New Story Quest Started: Deep Investigation — Speak with Instructor Gareth in Briarhollow (highlighted on your World Map).',
      actions: [
        {
          label: 'Let\'s look around Briarhollow.',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openElderHalvardDialogue(): void {
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    audioManager.playSfx('click');
    const firstMeeting = !gameStore.seenStoryBeats.has('met_elder_halvard');
    if (firstMeeting) {
      gameStore.seenStoryBeats.add('met_elder_halvard');
    }
    const deepStage = gameStore.quest.deepInvestigationStage ?? 0;
    const gateOpen = Boolean(gameStore.quest.easternGateUnlocked);

    if (!gateOpen && gameStore.isLlewBrothersQuestComplete() && deepStage === 8) {
      gameStore.quest.hasGatePermissionLetter = true;
      gameStore.quest.deepInvestigationStage = 9;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('levelup');

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Elder Halvard • Town Elder',
        portrait: 'halvard',
        speakerTone: 'neutral',
        body:
          'Elder Halvard listens closely as Brent and Path recount their visit to the abandoned manor and how they returned Morwen\'s embroidered handkerchief to her spirit.\n\n' +
          '"So she was never a vengeful wraith at all—only a grieving soul searching for what was lost, and she gave her word she\'ll no longer frighten our folk in the hills. Thank you, Brent—you and Path have done Briarhollow a greater kindness than steel alone could have won."\n\n' +
          'Halvard draws a folded parchment from inside his weathered coat and presses his wax signet onto it before handing it to Brent: "A promise is a promise. Take this sealed letter of permission to Gate Warden Fenwick at Watchpost Gate—he\'ll unbar the eastern road for you on my authority."\n\n' +
          '✦ Obtained Key Item: Elder Halvard\'s Sealed Gate Letter (cannot be equipped or sold)\n' +
          '✦ Quest Updated: Deep Investigation — Deliver Elder Halvard\'s letter to Gate Warden Fenwick at the Eastern Gate (highlighted on your World Map).',
        actions: [
          {
            label: "We'll bring this letter to Fenwick.",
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

    if (!gateOpen && gameStore.isLlewBrothersQuestComplete() && deepStage === 3) {
      gameStore.quest.deepInvestigationStage = 4;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Elder Halvard • Town Elder',
        portrait: 'halvard',
        speakerTone: 'neutral',
        body:
          'Elder Halvard listens gravely as Brent relays Gate Warden Fenwick\'s report, his weathered hand tightening around his oak stave beside the guardian statue.\n\n' +
          '"So Fenwick sent you to me. Good—he knows why I ordered the eastern gate shut. For weeks now, a sad, lingering spirit of a woman has been haunting the nearby hills. She drifts through the mist weeping, and the sight of her has terrified our folk—shepherds won\'t tend the upper slopes, and the watch is stretched thin just keeping panic out of the square.\n\n' +
          'If you can investigate her haunting and put her to rest, I\'ll give Fenwick the word and open the eastern gate for you myself. Start by checking the local history in Briarhollow Library—our archives may hold a clue to who she was and why she still lingers."\n\n' +
          '✦ Quest Updated: Deep Investigation — Check the history in Briarhollow Library and investigate the haunting in the nearby hills.',
        actions: [
          {
            label: 'We\'ll check the Library and look into the haunting.',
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

    const body =
      deepStage === 9 && !gateOpen
        ? 'Elder Halvard gives a firm nod, resting his hand on his oak stave.\n\n' +
          '"Bring my sealed letter of permission out to Gate Warden Fenwick at Watchpost Gate on the eastern road—he\'ll unbar the gate for you as soon as he sees my seal."'
        : deepStage === 4 && !gateOpen
          ? 'Elder Halvard glances north toward the misty hills, his expression heavy with concern.\n\n' +
            '"That sad, lingering spirit of a woman still haunts the nearby hills and keeps our townsfolk on edge. Check the history in Briarhollow Library if you haven\'t already—investigate her haunting and put her to rest, and I\'ll unbar the eastern gate for you."'
          : firstMeeting
            ? 'Elder Halvard stands squarely in Briarhollow Square, his weathered cloak smelling of pine smoke and rain. He sizes up Brent and Path with steady, hard-won eyes.\n\n' +
              '"Hmph. New blood on the northern cobbles. I\'m Halvard—I speak for Briarhollow and lead the town watch when the mist thickens. I\'ve buried good folk across these moors, seen whole harvests lost to the fog, and made choices softer men wouldn\'t stomach so these roofs still stand.\n\n' +
              'Keep your steel sharp and your head clear while you\'re within our walls. If trouble brews out on the highway, you\'ll hear from me soon enough."'
            : 'Elder Halvard folds his scarred hands over his oak stave, scanning the misty treeline beyond the square.\n\n' +
              '"Still on your feet? Good. Briarhollow survives because we don\'t flinch when the dark rolls in—and we do whatever must be done to keep the town safe. Mind the watch bells if the sky turns red, and keep your wits about you."';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Elder Halvard • Town Elder',
      portrait: 'halvard',
      speakerTone: 'neutral',
      body,
      actions: [
        {
          label: 'We\'ll keep watch, Elder.',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openGateWardenFenwickDialogue(): void {
    if (gameStore.crimsonDuskActive) {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Eastern Frontier Gate • Crimson Dusk',
        portrait: 'duo',
        speakerTone: 'path',
        body:
          'The guard post stands empty under the scarlet haze—Gate Warden Fenwick has retreated inside the watch-house until Crimson Dusk passes.\n\n' +
          'Path glances down the lane: "We\'ll have to wait until Crimson Dusk clears to speak with Fenwick—or rest at a roadside campfire to let the Dusk pass faster."',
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
      return;
    }
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    audioManager.playSfx('click');
    const gateOpen = Boolean(gameStore.quest.easternGateUnlocked);
    const deepStage = gameStore.quest.deepInvestigationStage ?? 0;

    if (!gateOpen && gameStore.isLlewBrothersQuestComplete() && deepStage === 9) {
      gameStore.quest.hasGatePermissionLetter = false;
      gameStore.quest.easternGateUnlocked = true;
      this.refreshEasternGatesVisual();
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('levelup');

      const raceLlewsThroughOpenGate = () => {
        // Ensure the three brothers are spawned if not already visible, then sprint them east through the open archway!
        const fenwickX = 22704;
        const fenwickY = 1104;
        const existingSprites = this.gateHeckleLlewVisuals.filter(
          (o): o is Phaser.GameObjects.Sprite => o instanceof Phaser.GameObjects.Sprite && Boolean(o.scene)
        );
        const existingShadows = this.gateHeckleLlewVisuals.filter(
          (o): o is Phaser.GameObjects.Image => !(o instanceof Phaser.GameObjects.Sprite) && Boolean(o.scene)
        );
        this.gateHeckleLlewVisuals = [];

        const specs: Array<{ key: 'pemberton' | 'orion' | 'hawke'; x: number; y: number; scale: number; shW: number; shH: number; delay: number }> = [
          { key: 'pemberton', x: fenwickX - 88, y: fenwickY + 14, scale: 0.245, shW: 0.75, shH: 0.6, delay: 0 },
          { key: 'orion', x: fenwickX - 134, y: fenwickY - 34, scale: 0.275, shW: 0.9, shH: 0.65, delay: 90 },
          { key: 'hawke', x: fenwickX - 132, y: fenwickY + 58, scale: 0.184, shW: 0.58, shH: 0.5, delay: 160 },
        ];

        specs.forEach((s, idx) => {
          const sprite =
            existingSprites[idx] ??
            this.add.sprite(s.x, s.y, s.key).setOrigin(0.5, 1).setScale(s.scale).setDepth(s.y);
          const shadow =
            existingShadows[idx] ??
            this.add.image(s.x, s.y - 2, 'ground_shadow').setScale(s.shW, s.shH).setDepth(s.y - 1);
          this.applyRivalBrotherPose(sprite, s.key, 1, 0, true, s.scale);
          if (sprite.anims && sprite.anims.isPlaying) {
            sprite.anims.timeScale = 1.45;
          }
          this.tweens.add({
            targets: [sprite, shadow],
            x: '+=460',
            y: '+=24',
            duration: 1350,
            delay: s.delay,
            ease: 'Quad.easeIn',
            onUpdate: () => {
              sprite.setDepth(sprite.y);
              shadow.setDepth(sprite.y - 1);
            },
            onComplete: () => {
              this.tweens.add({
                targets: [sprite, shadow],
                x: '+=220',
                alpha: 0,
                duration: 620,
                ease: 'Sine.easeIn',
                onComplete: () => {
                  if (sprite.scene) sprite.destroy();
                  if (shadow.scene) shadow.destroy();
                },
              });
            },
          });
        });
      };

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Gate Warden Fenwick • Watchpost Gate',
        portrait: 'fenwick',
        speakerTone: 'neutral',
        body:
          'Brent presents the wax-sealed parchment from Elder Halvard. Gate Warden Fenwick breaks the seal, reads the Elder\'s crisp hand beneath his brass lantern, and gives a slow, approving nod.\n\n' +
          '"Elder Halvard\'s own seal and word—that\'s good enough for me, Hunter. So you actually calmed the hills for Briarhollow? Well earned."\n\n' +
          'Fenwick lifts the heavy iron crossbar and unbars every gate along The Watchpost Line—the timber gate doors swing clear and vanish from the road.\n\n' +
          'Before Brent can even step forward, Pemberton flashes a smug grin: "Splendid timing, Branwen! Much obliged for doing the errands—come on, Orion, Hawke, let\'s claim that bounty first!" The three Llew brothers bolt straight past Brent through the open gate and race down the eastern road!\n\n' +
          '✦ Handed Over: Elder Halvard\'s Sealed Gate Letter\n' +
          '✦ Story Quest Complete: Deep Investigation! All gates along The Watchpost Line are now open!',
        actions: [
          {
            label: 'Watch Them Bolt Through the Gate',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              raceLlewsThroughOpenGate();
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent Branwen',
                portrait: 'brent',
                speakerTone: 'brent',
                body:
                  'Brent stares down the misty highway after the three retreating coats, jaw tight and hands on his hips in utter disgruntlement.\n\n' +
                  '"Are you kidding me?! We crossed the whole valley, braved a haunted manor, calmed a grieving spirit, and carried Elder Halvard\'s letter all the way out here—and they just sprint straight through the second the gate opens?!"\n\n' +
                  'Path lets out a quiet, sympathetic chuckle and taps his oak staff against the cobbles: "Deep breath, Cutlass. They may have a head start, but we\'ve beaten them before. Come on—the road east is finally open!"\n\n' +
                  '✦ New Story Quest Started: Hunting East — Head east past Watchpost Gate toward Milepost III & the Standing Stones.',
                actions: [
                  {
                    label: '"Unbelievable... Come on, Path—after them!"',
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
      return;
    }

    if (!gateOpen && gameStore.isLlewBrothersQuestComplete() && deepStage === 2) {
      gameStore.quest.deepInvestigationStage = 3;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Gate Warden Fenwick • Watchpost Gate',
        portrait: 'fenwick',
        speakerTone: 'neutral',
        body:
          'Gate Warden Fenwick lowers his brass lantern and looks grimly out past the barred timber archway toward the fog-choked eastern hills.\n\n' +
          '"Instructor Gareth sent you, eh? Then I\'ll give it to you straight, Hunter. The dangers on the other side of this fence have grown far worse these past weeks—restless spirits haunt the nearby hills day and night, and anyone wandering east without a plan doesn\'t come back whole.\n\n' +
          'I\'m under strict orders to keep Watchpost Gate bolted. If you want passage east, head back into Briarhollow and talk to Town Elder Halvard beside the statue in the square—he\'s the one who decides what must be done before this gate opens."\n\n' +
          '✦ Quest Updated: Deep Investigation — Speak with Elder Halvard in Briarhollow Square (highlighted on your World Map).',
        actions: [
          {
            label: 'We\'ll go speak with Elder Halvard.',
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

    const body = gateOpen
      ? 'Gate Warden Fenwick lifts his brass lantern and gives Brent and the party a steady, watchful salute beside the unbarred timber archway.\n\n' +
        '"Watchpost Gate stands open—keep your wits sharp and take care out in the eastern wilderness! Between the rolling mist past Milepost III and the restless creatures prowling the highlands, the wilds beyond the fence don\'t forgive a careless step. Watch each other\'s backs out there, travelers."'
      : 'Gate Warden Fenwick plants the butt of his iron-shod pike against the cobbles, his eyes steady beneath the brim of his weathered coat.\n\n' +
        '"Easy there, travelers—nobody passes east through Watchpost Gate right now. Dangers on the other side of the fence have grown and spirits haunt the nearby hills, so I\'m under strict orders from Town Elder Halvard back in Briarhollow to keep The Watchpost Line bolted.\n\n' +
        'Talk to the Town Elder in Briarhollow Square to see what must be done to open the gate. Until I hear his word, Watchpost Gate stays latched."';

    gameEvents.emit('ui:show-dialogue', {
      speaker: gateOpen ? 'Gate Warden Fenwick • Watchpost Gate (Open)' : 'Gate Warden Fenwick • Watchpost Gate',
      portrait: 'fenwick',
      speakerTone: 'neutral',
      body,
      actions: [
        {
          label: gateOpen ? 'Thanks, Warden.' : 'Understood—we\'ll speak with Elder Halvard.',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openBramDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const bramBook = LOST_BOOKS.find((b) => b.id === 'book_lantern_oaths')!;
    const returned = gameStore.returnedBooks.has(bramBook.id);
    const found = gameStore.foundBooks.has(bramBook.id);
    const accepted = gameStore.acceptedBookQuests.has(bramBook.id);

    const bookPrompt = returned
      ? '\n\n"Thanks again for bringing back the Ledger of the First Road Wardens! It\'s right on the shelf in Briarhollow Library anytime you want to read it."'
      : found
        ? `\n\n"Wait a second—is that the ${bramBook.title} peeking out of your satchel?! Hand it over and I'll get it straight to the library shelves!"`
        : accepted
          ? `\n\n"Remember, the ${bramBook.title} was last seen in ${bramBook.locationHint}"`
          : `\n\n"Oh—before you go, Hunter! Briarhollow Library is missing an ancient chronicle: '${bramBook.title}'. ${bramBook.locationHint} Bring it back and I'll pay ${bramBook.coinReward} Coin!"`;

    const actions: DialoguePayload['actions'] = [];
    if (found && !returned) {
      actions.push({
        label: `Return "${bramBook.title}" (+${bramBook.coinReward} Coin)`,
        primary: true,
        onClick: () => {
          const res = gameStore.returnLostBook(bramBook.id);
          if (res) {
            audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
            this.openBramDialogue(
              `Returned "${res.title}" to Briarhollow Library! (+${res.coin} Coin, +${res.xp} XP — Now readable on the Library shelves!)`
            );
          }
        },
      });
    } else if (!accepted && !returned) {
      actions.push({
        label: `Accept Lost Book Quest: "${bramBook.title}"`,
        onClick: () => {
          gameStore.acceptBookQuest(bramBook.id);
          audioManager.playSfx('click');
          this.openBramDialogue(
            `Quest Accepted: Find "${bramBook.title}" (${bramBook.locationHint}) and return it to Briarhollow!`
          );
        },
      });
    }

    const claimedFreeRibbon = gameStore.seenStoryBeats.has('bram_free_silver_ribbon');
    actions.push(
      {
        label: claimedFreeRibbon
          ? `Buy Silver Ribbon for Wyndham's Statue (15 Coin • Carry: ${gameStore.silverRibbons})`
          : 'Take a Complimentary Silver Ribbon for Wyndham\'s Statue (Free)',
        primary: actions.length === 0 && !claimedFreeRibbon,
        onClick: () => {
          if (!claimedFreeRibbon) {
            gameStore.seenStoryBeats.add('bram_free_silver_ribbon');
            gameStore.grantSilverRibbon(1);
            audioManager.playSfx('heal');
            this.openBramDialogue(
              'Bram hands you a woven silver ribbon with a warm grin: "On the house, young Hunter! Tie it at the Statue of Wyndham right here in the square whenever you want his silver-wing blessing before a tough fight!"'
            );
          } else if (gameStore.buySilverRibbon(15)) {
            audioManager.playSfx('heal');
            this.openBramDialogue(
              `Purchased a Silver Ribbon (15 Coin)! You now carry ${gameStore.silverRibbons} Silver Ribbon(s) to tie at the Statue of Wyndham.`
            );
          } else {
            audioManager.playSfx('click');
            this.openBramDialogue('Not enough Coin for a Silver Ribbon (needs 15 Coin).');
          }
        },
      },
      {
        label: 'Rest at the Inn (Full HP & WP)',
        primary: actions.length === 0 && claimedFreeRibbon,
        onClick: () => {
          audioManager.playSfx('heal');
          gameStore.restAtShrine();
          gameEvents.emit('ui:close-dialogue');
        },
      },
      {
        label: 'Buy Traveler\'s Cordial (18 Coin)',
        onClick: () => {
          if (gameStore.buyDraught(18)) {
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:close-dialogue');
        },
      },
      {
        label: 'Chat with Innkeeper Bram',
        onClick: () => {
          audioManager.playSfx('click');
          const chatLine = gameStore.quest.sullivanJoined
            ? 'Bram chuckles warmly, wiping a pewter mug on his apron: "Three travelers keeping each other whole out on the foggy roads—that\'s the finest sight a tavern-keeper can ask for! Don\'t mind the rumors, friends; anyone walking with Brent and Path has a warm hearth waiting at Briarhollow Inn."'
            : 'Bram leans comfortably against the porch rail with a hearty grin: "Between the thick moor-mist and all the chatter about rival Hunters racing north, business has been lively! Step inside anytime for a warm hearth, a hearty meal, or a tune by the fireplace—and stop by Madame Vespera\'s velvet tent in the square if you\'re curious about her Fatespun Cards!"';
          this.openBramDialogue(chatLine);
        },
      },
      {
        label: 'Leave',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Innkeeper Bram • Briarhollow Hearth',
      portrait: 'bram',
      speakerTone: 'neutral',
      body:
        (feedback ? `${feedback}\n\n` : '') +
        '"Well met, traveler! Step right out of the chill—there\'s always a warm hearth and a fresh mug waiting here. Take a free rest by our hearth, browse the Village Library up north of the well, or check the Bounty Board for special hunt contracts!"' +
        bookPrompt,
      actions,
    } as DialoguePayload);
  }

  private buildAbandonedFarmstead(): void {
    // South of the Eastern Highlands Tome marker (28850, 1620) and north of the southern pond
    const farmX = 28860;
    const farmY = 2460;
    const houseDepth = farmY - 40;

    // Subtle weathered dirt yard wash blending the homestead into the highland grass
    const yardWash = this.add.graphics().setDepth(-4078);
    yardWash.fillStyle(0x9a8668, 0.28);
    yardWash.fillEllipse(farmX - 95, farmY + 55, 620, 340);
    yardWash.fillStyle(0x7c6a50, 0.22);
    yardWash.fillEllipse(farmX - 270, farmY + 110, 320, 230);

    // Broken-down storybook farmhouse
    this.add
      .image(farmX, farmY - 2, 'ground_shadow')
      .setScale(0.94 * 4.3, 0.94 * 2.2)
      .setAlpha(0.46)
      .setDepth(houseDepth - 2);
    const houseSprite = this.add
      .image(farmX, farmY, 'props_abandoned_farmhouse')
      .setOrigin(0.5, 0.92)
      .setScale(0.94)
      .setDepth(houseDepth);
    this.buildingOccluders.push({
      sprite: houseSprite,
      baseY: houseDepth,
      halfW: 235,
      topReach: 410,
    });
    this.solidEllipses.push({ x: farmX + 8, y: farmY - 58, rx: 185, ry: 96 });
    this.addWorldTag(farmX, farmY - 455, 'Abandoned Farmstead').setDepth(Math.max(2000, farmY + 200));

    // Enterable ajar front doorway of the abandoned farmhouse
    this.interactives.push({
      id: 'abandoned_farmhouse_door',
      x: farmX - 52,
      y: farmY + 46,
      radius: 132,
      label: 'Enter Abandoned Farmhouse',
      onInteract: () => this.enterBriarhollowInterior('abandoned_farmhouse', farmX - 42, farmY + 118),
    });

    // Small fenced-in fallow farming fields west/southwest of the farmhouse
    const fieldCenterX = farmX - 295;
    const fieldCenterY = farmY + 118;
    const plotCoords = [
      { x: fieldCenterX, y: fieldCenterY - 54, flip: false },
      { x: fieldCenterX, y: fieldCenterY + 54, flip: true },
    ];
    for (const p of plotCoords) {
      this.add
        .image(p.x, p.y, 'props_farm_plot')
        .setOrigin(0.5, 0.5)
        .setScale(0.48, 0.44)
        .setFlipX(p.flip)
        .setTint(0xd8ccb4)
        .setAlpha(0.92)
        .setDepth(-4070);
    }

    // Hand-painted weathered wooden split-rail fence painted directly into the farmstead ground/background layer
    // (replaces separate fence sprite assets while keeping clean visual framing and a wide open gap facing the house)
    const minFx = fieldCenterX - 142;
    const maxFx = fieldCenterX + 142;
    const minFy = fieldCenterY - 122;
    const maxFy = fieldCenterY + 122;
    const fenceGfx = this.add.graphics().setDepth(-4068);
    const fenceHash = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const paintFarmFenceRun = (x1: number, y1: number, x2: number, y2: number, postSpan = 72) => {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      if (dist < 16) return;
      const horiz = Math.abs(x2 - x1) >= Math.abs(y2 - y1);

      // Soft mossy dirt & grass shadow wash tucked beneath the painted rails
      const washSteps = Math.max(4, Math.ceil(dist / 34));
      for (let i = 0; i <= washSteps; i++) {
        const t = i / washSteps;
        const wx = Phaser.Math.Linear(x1, x2, t) + (fenceHash(i * 3.7 + x1) - 0.5) * 6;
        const wy = Phaser.Math.Linear(y1, y2, t) + (fenceHash(i * 5.3 + y1) - 0.5) * 6;
        fenceGfx.fillStyle(0x524634, 0.18);
        fenceGfx.fillEllipse(wx, wy + 4, horiz ? 42 : 24, horiz ? 18 : 38);
        fenceGfx.fillStyle(0x5a6a44, 0.14);
        fenceGfx.fillEllipse(wx + 2, wy + 2, horiz ? 34 : 20, horiz ? 14 : 30);
      }

      // Slightly crooked hand-hewn wooden posts along the run
      const postCount = Math.max(1, Math.round(dist / postSpan));
      const posts: Array<{ x: number; y: number; h: number; lean: number }> = [];
      for (let i = 0; i <= postCount; i++) {
        const t = i / postCount;
        const px = Phaser.Math.Linear(x1, x2, t) + (fenceHash(i * 19.3 + y1) - 0.5) * 4;
        const py = Phaser.Math.Linear(y1, y2, t) + (fenceHash(i * 23.7 + x1) - 0.5) * 4;
        const h = 18 + fenceHash(i * 31.1 + x1) * 6;
        const lean = (fenceHash(i * 29.9 + y1) - 0.5) * 4.2;
        posts.push({ x: px, y: py, h, lean });
      }

      // Two weathered watercolor split rails between each post pair
      for (let i = 0; i < posts.length - 1; i++) {
        const a = posts[i];
        const b = posts[i + 1];
        for (const railFrac of [0.74, 0.4]) {
          const ay = a.y - a.h * railFrac;
          const by = b.y - b.h * railFrac;
          const midX = (a.x + b.x) * 0.5 + (fenceHash(i * 41.3 + railFrac * 10) - 0.5) * 3;
          const midY = (ay + by) * 0.5 + (fenceHash(i * 43.7 + railFrac * 10) - 0.5) * 2.5 + 1;

          // Sepia drop-shadow under-stroke
          fenceGfx.lineStyle(5.2, 0x3b2c1e, 0.45);
          fenceGfx.beginPath();
          fenceGfx.moveTo(a.x, ay + 1.5);
          fenceGfx.lineTo(midX, midY + 1.5);
          fenceGfx.lineTo(b.x, by + 1.5);
          fenceGfx.strokePath();

          // Weathered pale-oak watercolor rail
          fenceGfx.lineStyle(3.4, 0x927657, 0.88);
          fenceGfx.beginPath();
          fenceGfx.moveTo(a.x, ay);
          fenceGfx.lineTo(midX, midY);
          fenceGfx.lineTo(b.x, by);
          fenceGfx.strokePath();

          // Soft parchment sunlit highlight along upper edge
          fenceGfx.lineStyle(1.2, 0xc9b496, 0.55);
          fenceGfx.beginPath();
          fenceGfx.moveTo(a.x, ay - 1.1);
          fenceGfx.lineTo(midX, midY - 1.1);
          fenceGfx.lineTo(b.x, by - 1.1);
          fenceGfx.strokePath();
        }
      }

      // Tapered leaning fence posts & tiny grass tufts at each post base
      for (let i = 0; i < posts.length; i++) {
        const p = posts[i];
        const topX = p.x + p.lean;
        const topY = p.y - p.h;
        fenceGfx.fillStyle(0x2d2318, 0.22);
        fenceGfx.fillEllipse(p.x + 2, p.y + 2, 14, 7);

        const poly = [
          new Phaser.Math.Vector2(p.x - 4.2, p.y + 1.5),
          new Phaser.Math.Vector2(p.x + 4.2, p.y + 1.5),
          new Phaser.Math.Vector2(topX + 3.2, topY + 1.5),
          new Phaser.Math.Vector2(topX, topY - 1.5),
          new Phaser.Math.Vector2(topX - 3.4, topY + 1.5),
        ];
        fenceGfx.fillStyle(0x7d6247, 0.92);
        fenceGfx.fillPoints(poly, true);
        fenceGfx.lineStyle(1.3, 0x3f2e1f, 0.72);
        fenceGfx.strokePoints(poly, true);

        fenceGfx.lineStyle(1.2, 0x4f6840, 0.68);
        for (const gx of [-5, -1, 4]) {
          const bladeH = 4 + fenceHash(i * 53.1 + gx) * 4;
          fenceGfx.lineBetween(p.x + gx, p.y + 2.5, p.x + gx + (gx < 0 ? -1.8 : 1.8), p.y + 2.5 - bladeH);
        }
      }
    };

    // North, south, west, and upper-east painted split-rail runs (passable so the party can walk freely across)
    paintFarmFenceRun(minFx, minFy, maxFx, minFy);
    paintFarmFenceRun(minFx, maxFy, maxFx, maxFy);
    paintFarmFenceRun(minFx, minFy, minFx, maxFy);
    paintFarmFenceRun(maxFx, minFy, maxFx, fieldCenterY - 24, 62);
  }

  private openVesperaTentDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    if (gameStore.crimsonDuskActive) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: "Madame Vespera's Pavilion • Closed",
        portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: 'morwen',
        suppressGreeting: true,
        body:
          'The velvet curtains of the pavilion are drawn tight and the hanging brass lanterns are shuttered. A small parchment placard hangs from the tent post:\n\n' +
          '"The fortune teller has closed up shop until this red dusk passes. Return once clearer skies return to the village."',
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
      return;
    }
    const activePerk = gameStore.activeTarotPerk;
    const coin = gameStore.stats.coin;
    const canAfford = coin >= TAROT_READING_COST;

    const greetingLine = gameStore.isNickActiveInParty()
      ? 'Madame Vespera\'s eyes widen slightly as Nick steps up beside Brent and Path, then her expression settles into a respectful, knowing smile as she fans her painted cards.\n\n' +
        '"Well now... a young Hunter, a gentle healer, and a fellow keeper of the old starlit threads. Welcome to my pavilion, travelers."\n\n' +
        'Nick tips his hat with genuine warmth, admiring the neatly laid velvet cloth and hand-inked deck: "Heh—now this is a fine pavilion, Madame Vespera! Clean brushwork, honest ink, and not a single weighted corner in the whole deck. Folk along these roads are lucky to have a true reader keeping the Fatespun Cards alive. Keep up the splendid work!"\n\n' +
        'Madame Vespera dips her chin in pleased gratitude. "High praise indeed from one who walks the old constellations. Shall I draw for Brent and his companions today?"'
      : gameStore.quest.sullivanJoined
        ? 'Madame Vespera tilts her head with a knowing smile outside her twilight-indigo pavilion as Brent, Path, and Sullivan approach.\n\n"Three lanterns burning along one road—a keen Hunter, a gentle healer, and a quiet keeper of starlit echoes. My Fatespun Cards have been eager to speak for Brent and his companions."'
        : 'Madame Vespera fans a neat arc of hand-painted parchment cards beside the parted curtains of her velvet pavilion.\n\n"Welcome to my pavilion, road-worn Hunters. Care to let the Fatespun Cards read what waits down the lane for Brent and Path?"';

    const activeLine = activePerk
      ? `\n\nActive Fatespun Omen: ${activePerk.roman}. ${activePerk.name} — ${activePerk.perkSummary} (${activePerk.battlesLeft} battle${activePerk.battlesLeft === 1 ? '' : 's'} remaining). A fresh reading replaces the current blessing.`
      : `\n\nA three-card Fatespun reading costs ${TAROT_READING_COST} Coin (Party Coin: ${coin}) and bestows a passive blessing for 5 battles.`;

    const actions: DialoguePayload['actions'] = [
      {
        label: activePerk
          ? `Draw New Fatespun Cards (${TAROT_READING_COST} Coin • Replaces Current Omen)`
          : `Request a Fatespun Cards Reading (${TAROT_READING_COST} Coin)`,
        primary: true,
        onClick: () => {
          if (!canAfford) {
            audioManager.playSfx('click');
            this.openVesperaTentDialogue(
              `"A single reading asks ${TAROT_READING_COST} Coin for tallow, ink, and fate's courtesy. Return once the party's purse holds a few more pieces, Hunter."`
            );
            return;
          }
          audioManager.playTarotChime();
          gameEvents.emit('ui:close-dialogue');
          gameEvents.emit('ui:open-tarot');
        },
      },
      {
        label: 'Ask About the Fatespun Cards',
        onClick: () => {
          audioManager.playSfx('click');
          this.openVesperaTentDialogue(
            '"Every card in this Fatespun deck was painted in walnut ink and gold leaf along the old highland roads. The Silver Hound sharpens a Hunter\'s strike, the Watchful Lantern shields bruised shoulders, the Starlit Veil steadies arcane focus, the Gilded Rapier lends boldness, the Ancient Oak roots the party\'s resolve, and the Wandering Moon draws richer spoils from the road. Only one Fatespun omen may rest upon the party at a time."'
          );
        },
      },
      {
        label: 'Step Back from the Pavilion',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      },
    ];

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Madame Vespera • Fatespun Seer',
      portrait: 'vespera',
      speakerTone: 'morwen',
      body: (feedback ? `${feedback}\n\n` : '') + greetingLine + activeLine,
      actions,
    } as DialoguePayload);
  }

  private openSableCurioDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    gameStore.visitLocation('sable_curio_cart');
    const coins = gameStore.stats.monsterCoins ?? 0;
    const greetingLine =
      'Beneath the pale-jade sway of his hanging lanterns, Sable tilts the brim of his weathered felt hat with a knowing half-smile and gestures across a velvet-draped tray of strange, gleaming relics.\n\n' +
      '"Step closer to the lantern, travelers. Ordinary silver spends well enough in village taverns, but out here on the lonely roads I trade only in Dusk Marks—the tarnished tokens left behind by felled specters, beasts, and vault guardians."\n\n' +
      `"Bring me Dusk Marks, and I will gladly part with Cursed Relics and rare curios the guilds dare not touch. You are carrying ${coins} Dusk Mark${coins === 1 ? '' : 's'}."`;

    const actions: DialoguePayload['actions'] = [
      {
        label: `Browse Sable's Curios (${coins} Dusk Mark${coins === 1 ? '' : 's'})`,
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
          gameEvents.emit('ui:open-curio-shop');
        },
      },
      {
        label: 'Ask About Cursed Relics & Dusk Marks',
        onClick: () => {
          audioManager.playSfx('click');
          this.openSableCurioDialogue(
            '"Every monster you best on the roads, in crypts, or during Crimson Dusk drops Dusk Marks—fiercer bosses and bounty quarries yield even more. My Cursed Relics grant potent edge in battle, though each carries a sharp price—less vigor, thinner guard, or hungrier arts. Equip or remove them anytime in your Party Menu (C)."'
          );
        },
      },
      {
        label: 'Step Back from the Cart',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      },
    ];

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Sable • Mysterious Curio-Peddler',
      portrait: 'sable',
      speakerTone: 'morwen',
      body: (feedback ? `${feedback}\n\n` : '') + greetingLine,
      actions,
    } as DialoguePayload);
  }

  private openMarenDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const marenBooks = LOST_BOOKS.filter((b) => b.giver === 'maren');
    const actions: DialoguePayload['actions'] = [];
    const bookNotes: string[] = [];

    for (const book of marenBooks) {
      const returned = gameStore.returnedBooks.has(book.id);
      const found = gameStore.foundBooks.has(book.id);
      const accepted = gameStore.acceptedBookQuests.has(book.id);
      if (found && !returned) {
        bookNotes.push(`• You found "${book.title}"! Return it to Fern for the library.`);
        actions.push({
          label: `Return "${book.title}" (+${book.coinReward} Coin)`,
          primary: true,
          onClick: () => {
            const res = gameStore.returnLostBook(book.id);
            if (res) {
              audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
              this.openMarenDialogue(
                `Returned "${res.title}" to Briarhollow Library! (+${res.coin} Coin, +${res.xp} XP — Now readable in the Library!)`
              );
            }
          },
        });
      } else if (!accepted && !returned) {
        bookNotes.push(`• Missing Book: "${book.title}" — ${book.locationHint}`);
        actions.push({
          label: `Offer to Find "${book.title}"`,
          onClick: () => {
            gameStore.acceptBookQuest(book.id);
            audioManager.playSfx('click');
            this.openMarenDialogue(
              `Quest Accepted: Search for "${book.title}" (${book.region}) and bring it back to Briarhollow Library!`
            );
          },
        });
      } else if (accepted && !returned) {
        bookNotes.push(`• Searching for "${book.title}" (${book.locationHint})`);
      }
    }

    actions.push({
      label: 'Thank Fern',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const bookSection =
      bookNotes.length > 0
        ? `\n\nLost Library Books:\n${bookNotes.join('\n')}`
        : '\n\n"Every lost volume you recovered is safely shelved inside Briarhollow Library—stop by and read them anytime!"';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Herbalist Fern • Briarhollow Garden',
      portrait: 'fern',
      speakerTone: 'path',
      body:
        (feedback ? `${feedback}\n\n` : '') +
        '"Ah, a Hunter and a healer with moonleaf dust on his boots! Out in the open fields lie four ancient dungeons—the Sunken Barrow, Watchtower Crypt, Moorland Catacombs, and the Whispering Mausoleum inside the Moorland Graveyard to the southeast! And rare fish & sunken treasures are biting in Briarbrook Pond!"' +
        bookSection,
      actions,
    } as DialoguePayload);
  }

  private openHunterTrainerDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    if (gameStore.isLlewPartyActive()) {
      this.openGarethLlewSkillTraining(feedback);
      return;
    }
    if (!feedback && gameStore.isLlewBrothersQuestComplete() && (gameStore.quest.deepInvestigationStage ?? 0) === 1) {
      gameStore.quest.deepInvestigationStage = 2;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Instructor Gareth • Briarhollow Wardmaster',
        portrait: 'gareth',
        speakerTone: 'brent',
        body:
          'Instructor Gareth rests a weathered hand on the pommel of his training blade, his expression sobering as he looks out across the quiet cobbles.\n\n' +
          '"You\'ve got sharp instincts, Brent—Briarhollow has fallen on hard times. Supply wagons barely risk the highway anymore, folk bolt their shutters before twilight, and the gates along the eastern frontier fence have been shut tight.\n\n' +
          'If you want the full measure of what\'s bottling this town up, ride or walk east down the road and speak with Gate Warden Fenwick at the eastern security gate. He\'s been watching that treeline closer than anyone."\n\n' +
          '✦ Quest Updated: Deep Investigation — Speak with Gate Warden Fenwick at the Eastern Security Gate (highlighted on your World Map).',
        actions: [
          {
            label: 'We\'ll head to the Eastern Gate.',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
          {
            label: 'Train Hunter Arts First',
            onClick: () => this.openHunterTrainerDialogue(),
          },
        ],
      } as DialoguePayload);
      return;
    }

    const actions: DialoguePayload['actions'] = [];
    const brentLines: string[] = [];

    let hasHigherLevelLocked = false;
    for (const art of HUNTER_WARD_ARTS) {
      const learned = gameStore.learnedHunterWards.has(art.id);
      if (learned) {
        brentLines.push(`✓ ${art.name} (Mastered) — ${art.summary}`);
      } else if (gameStore.stats.level >= art.minLevel) {
        const coinOk = gameStore.stats.coin >= art.coinCost;
        brentLines.push(
          `• ${art.name} — ${art.coinCost} Coin: ${art.summary}`
        );
        actions.push({
          label: `Brent: Learn ${art.shortName} (${art.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: `Brent (Lv. ${gameStore.stats.level}) — Hunter Arts & Blade`,
          onClick: () => {
            const res = gameStore.learnHunterWard(art.id);
            if (res.ok) {
              audioManager.playSfx('ward');
              const tabName = art.id === 'ward_thorns' || art.id === 'ward_banish' ? 'Blade' : 'Wards';
              this.openHunterTrainerDialogue(
                `Brent mastered ${art.name}! It is now ready under Brent's ${tabName} tab in battle.\n(${art.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openHunterTrainerDialogue(`Instructor Gareth shakes his head: "${res.reason}"`);
            }
          },
        });
      } else {
        hasHigherLevelLocked = true;
      }
    }

    const nextLungeRank = gameStore.silverLungeRank + 1;
    const nextLunge = SILVER_LUNGE_UPGRADES[nextLungeRank];
    if (nextLunge) {
      if (gameStore.stats.level >= nextLunge.minLevel) {
        const coinOk = gameStore.stats.coin >= nextLunge.coinCost;
        brentLines.push(
          `• ${nextLunge.title} — ${nextLunge.coinCost} Coin: ${nextLunge.summary}`
        );
        actions.push({
          label: `Brent: Upgrade ${nextLunge.shortTitle} (${nextLunge.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: `Brent (Lv. ${gameStore.stats.level}) — Hunter Arts & Blade`,
          onClick: () => {
            const res = gameStore.trainSilverLungeUpgrade();
            if (res.ok) {
              audioManager.playSfx('levelup');
              this.openHunterTrainerDialogue(
                `Brent mastered ${res.title}! Your Silver Lunge in battle is now permanently upgraded.\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openHunterTrainerDialogue(`Instructor Gareth shakes his head: "${res.reason}"`);
            }
          },
        });
      } else {
        hasHigherLevelLocked = true;
        brentLines.push(
          `• ${gameStore.getSilverLungeSpec().title} (Current) — Next: ${nextLunge.title} unlocks at Lv. ${nextLunge.minLevel} (${nextLunge.coinCost} Coin)`
        );
      }
    } else {
      const maxLunge = SILVER_LUNGE_UPGRADES[SILVER_LUNGE_UPGRADES.length - 1];
      brentLines.push(`✓ ${maxLunge.title} (Max Rank Mastered) — ${maxLunge.summary}`);
    }

    const allLearned =
      gameStore.learnedHunterWards.size >= HUNTER_WARD_ARTS.length &&
      gameStore.silverLungeRank >= SILVER_LUNGE_UPGRADES.length - 1;
    if (!allLearned && actions.length === 0 && hasHigherLevelLocked) {
      brentLines.push('• More advanced Hunter techniques will open for training as Brent gains higher levels.');
    }
    const brentTrialReady = gameStore.isMasteryTrialAvailable('brent');
    const brentTrialDone = gameStore.hasCompletedMasteryTrial('brent');
    const brentActiveJob = gameStore.getActiveAdvancedJob('brent');
    if (brentTrialReady) {
      brentLines.push(
        '✦ Level 20 Mastery Trial Ready — Spar Marshal Dunstan at the Hunter Base Camp on the South Road (or drill with Gareth right here)!'
      );
      actions.unshift({
        label: "✦ Conduct Brent's Level 20 Mastery Trial (Spar Gareth)",
        primary: true,
        category: `Brent (Lv. ${gameStore.stats.level}) — Mastery Trial`,
        onClick: () => this.openGarethBrentMasteryTrial(),
      });
    } else if (brentTrialDone) {
      brentLines.push(
        `✦ Active Advanced Job: ${brentActiveJob?.title ?? 'None'} (Rank ${gameStore.getAdvancedJobProgress('brent')?.rank ?? 1}/5)`
      );
      actions.unshift({
        label: `✦ Switch Brent's Advanced Job (Current: ${brentActiveJob?.title ?? 'None'})`,
        primary: actions.length === 0,
        category: `Brent (Lv. ${gameStore.stats.level}) — Mastery Trial`,
        onClick: () => this.openGarethBrentJobSelection(true),
      });
    }

    const pathLines: string[] = [];
    const curOak = gameStore.getOakbreakerSpec();
    const oakUnlocked = gameStore.isPathCoreSkillUnlocked('oakbreaker');
    const nextOakRank = gameStore.oakbreakerRank + 1;
    const nextOak = OAKBREAKER_UPGRADES[nextOakRank];
    if (!oakUnlocked) {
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
              this.openHunterTrainerDialogue(
                `Path mastered ${res.title}! Oakbreaker now hits harder and scales deeper into higher levels.\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openHunterTrainerDialogue(`Instructor Gareth shakes his head: "${res.reason}"`);
            }
          },
        });
      } else {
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
      `【 Path • Lv. ${gameStore.companion.level} — Quarterstaff Drills 】\n${pathLines.join('\n')}`,
    ];

    const isMerged = gameStore.isMergedStoryActive();
    let broAllMaxed = true;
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
        broAllMaxed = false;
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
                this.openHunterTrainerDialogue(
                  `${broName} mastered ${res.title}! ${broName}'s battle menu now uses the upgraded tier.\n(${res.description})`
                );
              } else {
                audioManager.playSfx('click');
                this.openHunterTrainerDialogue(`Instructor Gareth shakes his head: "${res.reason}"`);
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
      if (actions.length === 0 && broHasHigherLocked) {
        groupedSections.push('• Higher martial tiers unlock as Orion and Hawke gain levels.');
      }
    }

    const partyAllLearned = allLearned && (!isMerged || broAllMaxed);

    actions.push({
      label: partyAllLearned ? 'Salute Instructor Gareth' : 'Return Later',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Instructor Gareth • Briarhollow Wardmaster',
      portrait: 'gareth',
      speakerTone: 'brent',
      shopLayout: true,
      noAutoSplit: true,
      body:
        (feedback ? `${feedback}\n\n` : '') +
        (partyAllLearned
          ? isMerged
            ? '"Fine footwork and sharper steel, all of you! Brent, Orion, and Hawke have mastered every Hunter art and martial form I can teach. Keep that edge sharp on the road!"\n\n'
            : '"Fine footwork and sharper steel, Brent! You\'ve mastered every advanced Hunter art and Silver Lunge form I know—Frost-Aegis Ward, Crimson Riposte, Silver Flèche, and Silver Lunge IV. Keep that edge sharp on the foggy road!"\n\n'
          : isMerged
            ? `"Good eye, Hunters! Bring me Coin (Purse: ${gameStore.stats.coin} Coin) and I'll drill Brent in Hunter arts and Silver Lunge, and put Orion and Hawke through their heavy-steel forms as well!"\n\n`
            : `"Good eye, young Hunter! Bring me Coin as you gain experience (Brent: Lv. ${gameStore.stats.level} • ${gameStore.stats.coin} Coin) and I'll drill you in advanced Hunter arts and higher Silver Lunge mastery ranks!"\n\n`) +
        groupedSections.join('\n\n'),
      actions,
    } as DialoguePayload);
  }

  private openGarethLlewSkillTraining(feedback?: string): void {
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
              this.openGarethLlewSkillTraining(
                `${res.title} mastered! Your battle menu now uses the upgraded tier.\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openGarethLlewSkillTraining(`Instructor Gareth shakes his head: "${res.reason}"`);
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
      label: allMaxed ? 'Salute Instructor Gareth' : 'Return Later',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Instructor Gareth • House Llew Martial & Leadership Drills',
      portrait: 'gareth',
      speakerTone: 'brent',
      shopLayout: true,
      noAutoSplit: true,
      body:
        (feedback ? `${feedback}\n\n` : '') +
        (allMaxed
          ? '"Sharp steel and steady nerves, my lords! All three Llew brothers have mastered every melee, rally, stamina, and grit drill I can teach."\n\n'
          : `"Welcome to the Briarhollow training yard, my lords of House Llew! Bring Coin as you gain experience (${gameStore.stats.coin} Coin) and I'll drill your melee arts, leadership rallies, brawler stamina surges, and street tactics!"\n\n`) +
        groupedSections.join('\n\n'),
      actions,
    } as DialoguePayload);
  }

  private openGarethBrentMasteryTrial(): void {
    audioManager.playSfx('rapier');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Instructor Gareth • Level 20 Mastery Trial',
      portrait: 'gareth',
      speakerTone: 'brent',
      noAutoSplit: true,
      body:
        'Instructor Gareth nods with quiet pride and draws his silvered ward-blade. "Marshal Dunstan usually oversees the Southern Garrison\'s mastery trials, Brent, but you\'ve earned your Level 20 spurs right here on these roads—so let\'s cross steel and see which Master Hunter path calls to you!"\n\n' +
        'After a sharp, ringing exchange of parries and ward-sparks across the Briarhollow yard, Gareth lowers his blade with a grin: "Magnificent! Choose your Advanced Job discipline:"',
      actions: [
        {
          label: 'Choose Scarlet Blade (Multi-hit Rapier, Crit & Bleed)',
          primary: true,
          onClick: () => this.finalizeGarethBrentJobChoice('crimson_duelist', false),
        },
        {
          label: 'Choose Ward-Marshal (Party Wards & Counter-Strikes)',
          onClick: () => this.finalizeGarethBrentJobChoice('ward_marshal', false),
        },
        {
          label: 'Inspect Both Disciplines in Detail',
          onClick: () => this.openGarethBrentJobSelection(false),
        },
      ],
    } as DialoguePayload);
  }

  private openGarethBrentJobSelection(isSwitch: boolean): void {
    audioManager.playSfx('click');
    const cd = ADVANCED_JOBS.crimson_duelist;
    const wm = ADVANCED_JOBS.ward_marshal;
    const cdProg = gameStore.getAdvancedJobProgress('brent', 'crimson_duelist');
    const wmProg = gameStore.getAdvancedJobProgress('brent', 'ward_marshal');
    const activeId = gameStore.advancedJobs.brent.activeJob;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Instructor Gareth • Brent\'s Advanced Jobs',
      portrait: 'gareth',
      speakerTone: 'brent',
      noAutoSplit: true,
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
              : isSwitch
                ? 'Activate Scarlet Blade'
                : 'Choose Scarlet Blade',
          primary: activeId !== 'crimson_duelist',
          onClick: () => {
            if (activeId === 'crimson_duelist') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizeGarethBrentJobChoice('crimson_duelist', isSwitch);
          },
        },
        {
          label:
            activeId === 'ward_marshal'
              ? 'Ward-Marshal (Currently Active)'
              : isSwitch
                ? 'Activate Ward-Marshal'
                : 'Choose Ward-Marshal',
          primary: activeId === 'crimson_duelist',
          onClick: () => {
            if (activeId === 'ward_marshal') {
              gameEvents.emit('ui:close-dialogue');
              return;
            }
            this.finalizeGarethBrentJobChoice('ward_marshal', isSwitch);
          },
        },
        { label: 'Back', onClick: () => this.openHunterTrainerDialogue() },
      ],
    } as DialoguePayload);
  }

  private finalizeGarethBrentJobChoice(jobId: 'crimson_duelist' | 'ward_marshal', isSwitch: boolean): void {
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
      body:
        (isSwitch
          ? `Brent shifts his stance and attunes his rapier to the ${res.job.title} discipline!\n\n`
          : `Instructor Gareth salutes as Brent completes his Level 20 Mastery Trial—claiming the title of ${res.job.title}!\n\n`) +
        `✦ Passive Perk — ${res.job.passiveName}: ${res.job.passiveSummary}\n` +
        `✦ Signature Mastery Skill — ${res.job.skillName}: ${res.job.skillSummary}\n\n` +
        'Battles at Level 20 will now earn Mastery Points toward Ranks 2–5. You can view your Mastery Rank in the Party Menu (C) and switch disciplines anytime with Marshal Dunstan or Instructor Gareth.',
      actions: [{ label: 'Ready for Battle!', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    } as DialoguePayload);
  }

  private spawnPondsAndStreams(): void {
    // 1. Organic winding watercolor rivers flowing onto the map from off-map, with arched stone bridges!
    const rivers = OVERWORLD_RIVERS;
    gameStore.worldMapRivers = [];
    gameStore.worldMapPonds = [];

    // Low, flat hand-drawn watercolor log bridges oriented cleanly along each road & wagon trail crossing
    // Main cobblestone highway bridges are wider; wagon-trail bridges are narrower rustic log bridges
    const bridges: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      angle: number;
      texture: 'props_bridge_log_trail' | 'props_bridge_log_main';
      flipX?: boolean;
      vertical?: boolean;
    }> = [
      // Main Highway wide flat log bridge (crossing Briarbrook River)
      { x: 2300, y: 3050, w: 206, h: 228, angle: -0.04, texture: 'props_bridge_log_main' },
      // Heather Valley Main Highway wide flat log bridge (crossing Heatherburn Brook)
      { x: 11600, y: 2560, w: 214, h: 228, angle: 0.26, texture: 'props_bridge_log_main' },
      // East Overlook wagon-trail flat log bridge (crossing Mistvale Creek)
      { x: 19800, y: 2880, w: 164, h: 152, angle: 0.14, texture: 'props_bridge_log_trail' },
      // South Downs wagon-trail flat log bridge (crossing Mistvale Creek)
      { x: 19980, y: 3840, w: 160, h: 152, angle: 0.12, texture: 'props_bridge_log_trail' },
    ];

    const isNearBridge = (x: number, y: number, margin = 74): boolean =>
      bridges.some(
        (br) =>
          x >= br.x - br.w * 0.5 - margin &&
          x <= br.x + br.w * 0.5 + margin &&
          y >= br.y - br.h * 0.5 - margin &&
          y <= br.y + br.h * 0.5 + margin
      );

    const hash = (n: number): number => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    // Chunked offscreen painted watercolor canvases spanning the full expanded north-south world (WORLD_MIN_Y..WORLD_HEIGHT)
    const riverChunks = 3;
    const chunkWorldW = WORLD_WIDTH / riverChunks;
    const riverMinY = WORLD_MIN_Y;
    const riverWorldH = WORLD_SPAN_Y;
    const riverScale = 0.28;
    const rw = Math.round(chunkWorldW * riverScale);
    const rh = Math.round(riverWorldH * riverScale);
    const chunkTextures: Array<{ tex: Phaser.Textures.CanvasTexture; ctx: CanvasRenderingContext2D; offsetX: number }> =
      [];
    const allRiverChunksCached = Array.from({ length: riverChunks }, (_, c) =>
      this.textures.exists(`overworld_watercolor_rivers_v4_${c}`)
    ).every(Boolean);

    if (!allRiverChunksCached) {
      for (let c = 0; c < riverChunks; c++) {
        const riverTexKey = `overworld_watercolor_rivers_v4_${c}`;
        const riverTex = this.textures.exists(riverTexKey)
          ? (this.textures.get(riverTexKey) as Phaser.Textures.CanvasTexture)
          : this.textures.createCanvas(riverTexKey, rw, rh);
        const rCtx = riverTex?.getContext() ?? null;
        if (riverTex && rCtx) {
          rCtx.clearRect(0, 0, rw, rh);
          chunkTextures.push({ tex: riverTex, ctx: rCtx, offsetX: c * rw });
        }
      }
    }

    // Prepare tiled painted watercolor water pattern from river_water_tile
    let patCanvas: HTMLCanvasElement | null = null;
    if (!allRiverChunksCached && this.textures.exists('river_water_tile')) {
      const tileImg = this.textures.get('river_water_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      patCanvas = document.createElement('canvas');
      patCanvas.width = 256;
      patCanvas.height = 256;
      const pCtx = patCanvas.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(tileImg, 0, 0, 256, 256);
      }
    }

    const traceRibbon = (
      ctx: CanvasRenderingContext2D,
      samples: Array<{
        x: number;
        y: number;
        nx: number;
        ny: number;
        leftHalf: number;
        rightHalf: number;
        coreHalf: number;
        centerShift: number;
      }>,
      leftPad: number,
      rightPad: number,
      useCore = false
    ) => {
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const cx = s.x + s.nx * (useCore ? s.centerShift : 0);
        const cy = s.y + s.ny * (useCore ? s.centerShift : 0);
        const lDist = (useCore ? s.coreHalf : s.leftHalf) + leftPad;
        const px = (cx + s.nx * lDist) * riverScale;
        const py = (cy + s.ny * lDist - riverMinY) * riverScale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = samples.length - 1; i >= 0; i--) {
        const s = samples[i];
        const cx = s.x + s.nx * (useCore ? s.centerShift : 0);
        const cy = s.y + s.ny * (useCore ? s.centerShift : 0);
        const rDist = (useCore ? s.coreHalf : s.rightHalf) + rightPad;
        ctx.lineTo((cx - s.nx * rDist) * riverScale, (cy - s.ny * rDist - riverMinY) * riverScale);
      }
      ctx.closePath();
    };

    const waterGfx = this.add.graphics().setDepth(-4078);
    const lilyPadKeys = ['props_lilypad_leaves', 'props_lilypad_cream', 'props_lilypad_blush'] as const;
    for (let riverIdx = 0; riverIdx < rivers.length; riverIdx++) {
      const r = rivers[riverIdx];
      const spline = new Phaser.Curves.Spline(r.points.map((p) => new Phaser.Math.Vector2(p.x, p.y)));
      const totalLen = spline.getLength();
      const sampleCount = Math.max(54, Math.round(totalLen / 28));
      const samples: Array<{
        x: number;
        y: number;
        tx: number;
        ty: number;
        nx: number;
        ny: number;
        leftHalf: number;
        rightHalf: number;
        coreHalf: number;
        centerShift: number;
      }> = [];

      for (let i = 0; i <= sampleCount; i++) {
        const u = i / sampleCount;
        const pt = spline.getPoint(u);
        const tan = spline.getTangent(u).normalize();
        const nx = -tan.y;
        const ny = tan.x;
        const nearBr = isNearBridge(pt.x, pt.y, 48);
        const organicScale = nearBr
          ? 0.94
          : 1 +
            0.18 * Math.sin(u * Math.PI * 11 + r.seed) +
            0.10 * Math.cos(u * Math.PI * 23 + r.seed * 1.9);
        const leftWobble = nearBr ? 0 : Math.sin(u * Math.PI * 31 + r.seed * 2.7) * 5.5;
        const rightWobble = nearBr ? 0 : Math.cos(u * Math.PI * 27 + r.seed * 3.3) * 5.5;
        const baseHalf = r.width * 0.5 * organicScale;
        const leftHalf = Math.max(18, baseHalf + leftWobble);
        const rightHalf = Math.max(18, baseHalf + rightWobble);
        const coreHalf = Math.max(10, baseHalf * (0.52 + 0.08 * Math.sin(u * Math.PI * 17 + r.seed)));
        const centerShift = nearBr ? 0 : Math.sin(u * Math.PI * 13 + r.seed * 1.4) * (baseHalf * 0.16);
        samples.push({ x: pt.x, y: pt.y, tx: tan.x, ty: tan.y, nx, ny, leftHalf, rightHalf, coreHalf, centerShift });
      }

      const mapRiverPts: Array<{ x: number; y: number }> = [];
      const mapStep = Math.max(1, Math.floor(sampleCount / 44));
      for (let i = 0; i <= sampleCount; i += mapStep) {
        mapRiverPts.push({ x: Math.round(samples[i].x), y: Math.round(samples[i].y) });
      }
      if (samples.length > 0) {
        const last = samples[samples.length - 1];
        const prev = mapRiverPts[mapRiverPts.length - 1];
        if (!prev || prev.x !== Math.round(last.x) || prev.y !== Math.round(last.y)) {
          mapRiverPts.push({ x: Math.round(last.x), y: Math.round(last.y) });
        }
      }
      gameStore.worldMapRivers.push({ name: r.name, width: r.width, points: mapRiverPts });

      const riverMinX = Math.min(...r.points.map((p) => p.x)) - 260;
      const riverMaxX = Math.max(...r.points.map((p) => p.x)) + 260;

      for (const chunk of chunkTextures) {
        const chunkWorldMinX = chunk.offsetX / riverScale;
        const chunkWorldMaxX = chunkWorldMinX + chunkWorldW;
        if (riverMaxX < chunkWorldMinX || riverMinX > chunkWorldMaxX) continue;

        const rCtx = chunk.ctx;
        const waterPattern = patCanvas ? rCtx.createPattern(patCanvas, 'repeat') : null;
        rCtx.save();
        rCtx.translate(-chunk.offsetX, 0);

        // 1a. Soft feathered sage-olive watercolor bank aura blending gently into the meadow
        rCtx.save();
        rCtx.filter = 'blur(7px)';
        traceRibbon(rCtx, samples, 28, 28);
        rCtx.fillStyle = 'rgba(143, 159, 114, 0.28)';
        rCtx.fill();
        traceRibbon(rCtx, samples, 15, 15);
        rCtx.fillStyle = 'rgba(116, 134, 88, 0.24)';
        rCtx.fill();
        rCtx.restore();

        // 1b. Soft warm sepia-taupe painted earth bank rim
        rCtx.save();
        rCtx.filter = 'blur(2.2px)';
        traceRibbon(rCtx, samples, 8, 8);
        rCtx.fillStyle = 'rgba(156, 138, 108, 0.64)';
        rCtx.fill();
        rCtx.restore();

        // 1c. Painted watercolor river channel filled with seamless river_water_tile
        rCtx.save();
        traceRibbon(rCtx, samples, 1.5, 1.5);
        rCtx.clip();
        if (waterPattern) {
          rCtx.fillStyle = waterPattern;
          rCtx.fillRect(chunk.offsetX, 0, rw, rh);
        } else {
          rCtx.fillStyle = '#8cc5c1';
          rCtx.fill();
        }

        // Soft translucent turquoise-seafoam watercolor wash near the shallows
        rCtx.save();
        rCtx.filter = 'blur(3.2px)';
        traceRibbon(rCtx, samples, 1, 1);
        rCtx.strokeStyle = 'rgba(182, 224, 218, 0.46)';
        rCtx.lineWidth = 3.2;
        rCtx.stroke();
        rCtx.restore();

        // Deeper muted slate-blue center current wash for natural watercolor depth
        rCtx.save();
        rCtx.filter = 'blur(5.5px)';
        traceRibbon(rCtx, samples, 0, 0, true);
        rCtx.fillStyle = 'rgba(74, 106, 128, 0.36)';
        rCtx.fill();
        rCtx.restore();

        rCtx.restore(); // end clip

        // 1d. Delicate hand-inked dark-sepia watercolor shoreline contours
        rCtx.save();
        rCtx.lineCap = 'round';
        rCtx.lineJoin = 'round';
        for (const side of [1, -1]) {
          rCtx.beginPath();
          for (let i = 0; i < samples.length; i++) {
            const s = samples[i];
            const d = (side > 0 ? s.leftHalf : s.rightHalf) + 6.5 + (hash(i * 4.7 + side) - 0.5) * 3.0;
            const px = (s.x + s.nx * side * d) * riverScale;
            const py = (s.y + s.ny * side * d - riverMinY) * riverScale;
            if (i === 0) rCtx.moveTo(px, py);
            else rCtx.lineTo(px, py);
          }
          rCtx.strokeStyle = 'rgba(84, 68, 52, 0.26)';
          rCtx.lineWidth = 0.85;
          rCtx.stroke();

          rCtx.beginPath();
          for (let i = 0; i < samples.length; i++) {
            const s = samples[i];
            const d = (side > 0 ? s.leftHalf : s.rightHalf) + 1.2 + (hash(i * 6.3 + side) - 0.5) * 2.2;
            const px = (s.x + s.nx * side * d) * riverScale;
            const py = (s.y + s.ny * side * d - riverMinY) * riverScale;
            if (i === 0) rCtx.moveTo(px, py);
            else rCtx.lineTo(px, py);
          }
          rCtx.strokeStyle = 'rgba(70, 56, 44, 0.42)';
          rCtx.lineWidth = 0.95;
          rCtx.stroke();
        }
        rCtx.restore();
        rCtx.restore(); // undo translate(-chunk.offsetX, 0)
      }

      // 1e. Bankside pebbles, reeds & hand-painted watercolor lily pads tucked along the water's edge
      let lastLilyX = -9999;
      let lastLilyY = -9999;
      for (let i = 2; i < samples.length - 2; i += 2) {
        const s = samples[i];
        if (isNearBridge(s.x, s.y, 82)) continue;
        const roll = hash(i * 19.3 + r.seed);
        const side = hash(i * 23.1 + r.seed) > 0.5 ? 1 : -1;
        const bankHalf = side > 0 ? s.leftHalf : s.rightHalf;
        const edgeDist = bankHalf + 4;
        const bx = s.x + s.nx * side * edgeDist;
        const by = s.y + s.ny * side * edgeDist;

        if (roll < 0.26) {
          const pr = 4.2 + hash(i * 29.7) * 4.5;
          waterGfx.fillStyle(i % 2 === 0 ? 0xa39a8c : 0x8f8678, 0.82);
          waterGfx.fillEllipse(bx, by, pr * 2.0, pr * 1.3);
          waterGfx.fillStyle(0xc8c0b2, 0.4);
          waterGfx.fillEllipse(bx - 1.2, by - 1.2, pr * 0.95, pr * 0.55);
          waterGfx.lineStyle(1.0, 0x473b2f, 0.52);
          waterGfx.strokeEllipse(bx, by, pr * 2.0, pr * 1.3);
        } else if (roll < 0.50) {
          waterGfx.lineStyle(1.6, 0x566e46, 0.78);
          for (const dxOff of [-5, -1, 3, 7]) {
            const lean = (hash(i * 37.3 + dxOff) - 0.5) * 5;
            waterGfx.lineBetween(bx + dxOff, by + 4, bx + dxOff + lean, by - 11 - hash(i * 13 + dxOff) * 5);
          }
          waterGfx.fillStyle(0x6e4e34, 0.86);
          waterGfx.fillRoundedRect(bx + 1, by - 12, 3.0, 6.0, 1.4);
        } else if (roll < 0.84) {
          // Tuck hand-painted watercolor lily pads naturally along the calm water's edge
          const padDist = bankHalf * (0.56 + hash(i * 41.9 + r.seed) * 0.20);
          const px = s.x + s.nx * side * padDist;
          const py = s.y + s.ny * side * padDist;
          if (Math.hypot(px - lastLilyX, py - lastLilyY) >= 58) {
            lastLilyX = px;
            lastLilyY = py;
            const variantRoll = hash(i * 53.7 + r.seed * 2.1);
            const texKey =
              variantRoll < 0.44 ? lilyPadKeys[0] : variantRoll < 0.74 ? lilyPadKeys[1] : lilyPadKeys[2];
            if (this.textures.exists(texKey)) {
              const padScale = 0.105 + hash(i * 31.1 + r.seed) * 0.048;
              const padAngle = (hash(i * 67.3 + r.seed) - 0.5) * 360;
              this.add
                .image(px, py, texKey)
                .setOrigin(0.5, 0.5)
                .setScale(padScale)
                .setAngle(padAngle)
                .setFlipX(hash(i * 71.9 + r.seed) > 0.5)
                .setAlpha(0.93)
                .setDepth(-4076);
            }
          }
        }
      }

      // 1f. Register collision segments matching the curved riverbanks
      const segStep = 2;
      for (let i = 0; i < samples.length - 1; i += segStep) {
        const a = samples[i];
        const b = samples[Math.min(i + segStep, samples.length - 1)];
        const halfWidth = Math.max(a.leftHalf, a.rightHalf, b.leftHalf, b.rightHalf) * 0.96;
        this.riverSegments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, halfWidth });
      }

      // 1g. Rare shimmering riverbank fishing spots (subtle watercolor cue, zero floating labels)
      const rareSpots = OVERWORLD_RARE_RIVER_SPOTS.filter((sp) => sp.riverIndex === riverIdx);
      for (const spot of rareSpots) {
        if (samples.length < 3) continue;
        let bestIdx = 1;
        let bestDist = Infinity;
        for (let i = 1; i < samples.length - 1; i++) {
          const d = Math.hypot(samples[i].x - spot.targetX, samples[i].y - spot.targetY);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        const s = samples[bestIdx];
        const sideDot = s.nx * spot.preferredSideDir.dx + s.ny * spot.preferredSideDir.dy;
        const side = sideDot >= 0 ? 1 : -1;
        const bankHalf = side > 0 ? s.leftHalf : s.rightHalf;
        // Center of shimmering eddy sits in the calm water right beside the chosen bank
        const waterX = s.x + s.nx * side * (bankHalf * 0.42);
        const waterY = s.y + s.ny * side * (bankHalf * 0.42);
        // Walkable dry bank position just outside river collision
        const bankX = s.x + s.nx * side * (bankHalf + 34);
        const bankY = s.y + s.ny * side * (bankHalf + 34);

        const phase = hash(bestIdx * 13.7 + spot.targetX * 0.01) * Math.PI * 2;
        const waterGlow = this.add
          .image(waterX, waterY, 'soft_glow')
          .setTint(spot.accentTint)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.15, 0.72)
          .setAlpha(0.28)
          .setDepth(-4074);

        const ringOuter = this.add
          .ellipse(waterX, waterY, 54, 30, 0x8ad9f2, 0.0)
          .setStrokeStyle(2.0, 0xf7e1a0, 0.56)
          .setDepth(-4073);
        const ringInner = this.add
          .ellipse(waterX, waterY, 32, 18, 0x9be4f5, 0.08)
          .setStrokeStyle(1.6, 0x8de2f5, 0.62)
          .setDepth(-4073);

        // Tuck 2 hand-painted watercolor lily blossoms on the upstream/downstream eddy flanks
        for (const flank of [-1, 1]) {
          const lx = waterX + s.tx * flank * 34 + s.nx * side * 8;
          const ly = waterY + s.ty * flank * 34 + s.ny * side * 8;
          const lilyKey = flank < 0 ? 'props_lilypad_cream' : 'props_lilypad_blush';
          if (this.textures.exists(lilyKey)) {
            this.add
              .image(lx, ly, lilyKey)
              .setOrigin(0.5, 0.5)
              .setScale(0.145)
              .setAngle(flank * 24)
              .setTint(0xfbf5e6)
              .setAlpha(0.96)
              .setDepth(-4072);
          }
          // Flanking glowing river reeds on the outer bank edge, leaving the fishing bank approach wide open
          const rx = s.x + s.tx * flank * 58 + s.nx * side * (bankHalf + 12);
          const ry = s.y + s.ty * flank * 58 + s.ny * side * (bankHalf + 12);
          if (this.textures.exists('props_reeds_clump')) {
            this.add
              .image(rx, ry - 1, 'ground_shadow')
              .setScale(0.32, 0.16)
              .setAlpha(0.24)
              .setDepth(ry - 2);
            this.add
              .image(rx, ry, 'props_reeds_clump')
              .setOrigin(0.5, 0.92)
              .setScale(0.19)
              .setFlipX(flank > 0)
              .setTint(0xddf5eb)
              .setDepth(ry);
          }
        }

        // Delicate rising golden-aqua watercolor shimmer motes above the eddy
        const motes: Array<{ sprite: Phaser.GameObjects.Image; baseX: number; baseY: number; phase: number; speed: number }> = [];
        for (let mi = 0; mi < 4; mi++) {
          const mx = waterX + (mi - 1.5) * 14 + (hash(mi * 29 + bestIdx) - 0.5) * 10;
          const my = waterY + (hash(mi * 41 + bestIdx) - 0.5) * 14;
          const mote = this.add
            .image(mx, my, 'soft_glow')
            .setTint(mi % 2 === 0 ? 0xffe9a6 : 0x93e6ff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.15 + (mi % 2) * 0.04)
            .setAlpha(0.45)
            .setDepth(Math.round(waterY + 12));
          motes.push({
            sprite: mote,
            baseX: mx,
            baseY: my,
            phase: phase + mi * 1.55,
            speed: 1.45 + mi * 0.28,
          });
        }

        this.rareRiverSpotVisuals.push({ waterGlow, ringOuter, ringInner, motes, phase });

        this.interactives.push({
          id: `rare_river_${spot.id}`,
          x: bankX,
          y: bankY,
          radius: 96,
          label: `Cast Line — ${spot.name} (Rare Eddy)`,
          onInteract: () => this.startFishingMiniGame(spot.name, spot),
        });
      }
    }

    // Automatically place a properly oriented storybook arched stone bridge wherever any side trail or road crosses a river
    const segIntersect = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      cx: number,
      cy: number,
      dx: number,
      dy: number
    ): { x: number; y: number } | null => {
      const denom = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
      if (Math.abs(denom) < 1e-6) return null;
      const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / denom;
      const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / denom;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
        return { x: ax + t * (bx - ax), y: ay + t * (by - ay) };
      }
      return null;
    };

    const allTrails = [
      ...(this.mainRoadSplineWorld.length >= 2 ? [this.mainRoadSplineWorld] : [ROAD_WAYPOINTS]),
      ...(this.branchRoadSplinesWorld.length > 0 ? this.branchRoadSplinesWorld : BRANCH_ROADS),
    ];
    for (let trailIdx = 0; trailIdx < allTrails.length; trailIdx++) {
      const trail = allTrails[trailIdx];
      const isMainCobbleRoad = trailIdx === 0;
      for (let ti = 0; ti < trail.length - 1; ti++) {
        const p1 = trail[ti];
        const p2 = trail[ti + 1];
        for (const rseg of this.riverSegments) {
          const hit = segIntersect(p1.x, p1.y, p2.x, p2.y, rseg.x1, rseg.y1, rseg.x2, rseg.y2);
          if (!hit) continue;
          // Compute smoothed tangent angle along the road/trail spline at the crossing
          const prevPt = trail[Math.max(0, ti - 1)];
          const nextPt = trail[Math.min(trail.length - 1, ti + 2)];
          let angle = Math.atan2(nextPt.y - prevPt.y, nextPt.x - prevPt.x);
          while (angle > Math.PI * 0.5) angle -= Math.PI;
          while (angle < -Math.PI * 0.5) angle += Math.PI;

          // If a pre-seeded bridge sits near this crossing, snap its position & angle to the exact road direction
          const nearbyIdx = bridges.findIndex((b) => Math.hypot(b.x - hit.x, b.y - hit.y) < 240);
          if (nearbyIdx >= 0) {
            if (nearbyIdx < 4) {
              bridges[nearbyIdx].x = Math.round(hit.x);
              bridges[nearbyIdx].y = Math.round(hit.y);
              bridges[nearbyIdx].angle = angle;
              bridges[nearbyIdx].h = isMainCobbleRoad ? 228 : 152;
              bridges[nearbyIdx].texture = isMainCobbleRoad ? 'props_bridge_log_main' : 'props_bridge_log_trail';
            }
            continue;
          }

          const span = isMainCobbleRoad
            ? Math.max(206, Math.round(rseg.halfWidth * 2.9 + 68))
            : Math.max(162, Math.round(rseg.halfWidth * 2.55 + 52));
          bridges.push({
            x: Math.round(hit.x),
            y: Math.round(hit.y),
            w: span,
            h: isMainCobbleRoad ? 228 : 152,
            angle,
            texture: isMainCobbleRoad ? 'props_bridge_log_main' : 'props_bridge_log_trail',
          });
        }
      }
    }

    // Natural spring headwater pond where Mistvale Creek rises so it never starts abruptly in mid-field
    const springPond = OVERWORLD_SPRING_POND;
    this.pondColliders.push(springPond);
    gameStore.worldMapPonds.push({
      x: springPond.x,
      y: springPond.y,
      rx: springPond.rx,
      ry: springPond.ry,
      name: springPond.name,
      lobes: springPond.lobes,
    });
    this.add
      .image(springPond.x, springPond.y, 'props_pond_watercolor')
      .setOrigin(0.5, 0.5)
      .setScale((springPond.rx * 2.65) / 453, (springPond.ry * 2.55) / 300)
      .setTint(0xf2f7fc)
      .setDepth(-4074);

    for (let c = 0; c < riverChunks; c++) {
      chunkTextures[c]?.tex.refresh();
      this.add
        .image(c * chunkWorldW + chunkWorldW * 0.5, riverMinY + riverWorldH * 0.5, `overworld_watercolor_rivers_v4_${c}`)
        .setDisplaySize(chunkWorldW, riverWorldH)
        .setDepth(-4080);
    }

    // Hand-drawn watercolor low flat log bridges spanning each river cleanly along the road/trail crossing angle
    for (let idx = 0; idx < bridges.length; idx++) {
      const br = bridges[idx];
      const isMain = br.texture === 'props_bridge_log_main';
      const displayW = br.w * 1.2;
      const displayH = isMain ? br.h * 1.18 : br.h * 1.12;
      this.bridgeRects.push({
        cx: br.x,
        cy: br.y,
        halfW: displayW * 0.5,
        halfH: isMain ? displayH * 0.35 : displayH * 0.44,
        angle: br.angle,
      });

      this.add
        .image(br.x + 4, br.y + 8, 'ground_shadow')
        .setDisplaySize(displayW * 0.96, displayH * 0.84)
        .setTint(0x1b2d36)
        .setAlpha(0.28)
        .setRotation(br.angle)
        .setDepth(-4070);

      const bridgeSprite = this.add.image(br.x, br.y, br.texture).setOrigin(0.5, 0.5).setDepth(-4068);
      bridgeSprite.setDisplaySize(displayW, displayH);
      if (br.flipX) bridgeSprite.setFlipX(true);
      bridgeSprite.setRotation(br.angle);
    }

    // Helper to cluster hand-drawn cattail plants (props_reeds_clump) organically along pond shorelines
    // without any collision and while keeping southern fishing banks completely open and unblocked.
    const cattailTints = [0xffffff, 0xf2f6e8, 0xe8efe0, 0xf7f2e4, 0xecf3e6];
    const spawnPondCattailClusters = (
      px: number,
      py: number,
      rx: number,
      ry: number,
      keepSouthFishingBankClear: boolean,
      seedBase: number
    ) => {
      const clusterCount = keepSouthFishingBankClear ? 4 : 5;
      // Pick cluster angles around the pond bank, skipping the southern fishing approach (around +PI/2) when needed
      const candidateAngles = keepSouthFishingBankClear
        ? [-Math.PI * 0.88, -Math.PI * 0.56, -Math.PI * 0.22, Math.PI * 0.04, Math.PI * 0.96]
        : [-Math.PI * 0.86, -Math.PI * 0.52, -Math.PI * 0.16, Math.PI * 0.22, Math.PI * 0.62, Math.PI * 0.94];
      let placed = 0;
      for (let ci = 0; ci < candidateAngles.length && placed < clusterCount; ci++) {
        const angJitter = (hash(seedBase + ci * 17) - 0.5) * 0.24;
        const ang = candidateAngles[ci] + angJitter;
        // Double-check southern fishing bank clearance (player approaches from y > py around x = px)
        if (keepSouthFishingBankClear && Math.sin(ang) > 0.2 && Math.abs(Math.cos(ang)) < 0.78) {
          continue;
        }
        const bankDistX = rx * (1.03 + hash(seedBase + ci * 31) * 0.14);
        const bankDistY = ry * (1.03 + hash(seedBase + ci * 43) * 0.14);
        const cx = px + Math.cos(ang) * bankDistX;
        const cy = py + Math.sin(ang) * bankDistY;
        if (this.isPointOnRoad(cx, cy, 42)) continue;

        const stalksInCluster = 2 + Math.floor(hash(seedBase + ci * 59) * 3); // 2-4 layered cattail clumps
        for (let si = 0; si < stalksInCluster; si++) {
          const ox = (hash(seedBase + ci * 97 + si * 13) - 0.5) * 44;
          const oy = (hash(seedBase + ci * 101 + si * 19) - 0.5) * 24;
          const sx = cx + ox;
          const sy = cy + oy;
          if (keepSouthFishingBankClear && sy > py + ry * 0.55 && Math.abs(sx - px) < 115) continue;
          const scale = 0.175 + hash(seedBase + ci * 71 + si * 29) * 0.065;
          this.add
            .image(sx, sy - 1, 'ground_shadow')
            .setScale(scale * 1.7, scale * 0.82)
            .setAlpha(0.28)
            .setDepth(sy - 2);
          this.add
            .image(sx, sy, 'props_reeds_clump')
            .setOrigin(0.5, 0.92)
            .setScale(scale)
            .setFlipX(hash(seedBase + ci * 83 + si * 7) < 0.5)
            .setTint(cattailTints[Math.floor(hash(seedBase + ci * 61 + si * 11) * cattailTints.length)])
            .setDepth(sy);
        }
        placed += 1;
      }
    };

    // Cluster cattails around Mistvale Creek's headwater spring pond
    spawnPondCattailClusters(springPond.x, springPond.y, springPond.rx, springPond.ry, false, 9101);

    // 2. Organic, natural hand-drawn watercolor storybook ponds
    const ponds = OVERWORLD_FISHING_PONDS;

    ponds.forEach((p, pondIdx) => {
      this.pondColliders.push(p);
      gameStore.worldMapPonds.push({
        x: p.x,
        y: p.y,
        rx: p.rx,
        ry: p.ry,
        angle: p.angle,
        name: p.name,
        lobes: p.lobes,
      });

      // Soft feathered watercolor pond sprite matching the storybook overworld
      const scaleX = (p.rx * 2.65) / 453;
      const scaleY = (p.ry * 2.55) / 300;
      const pondImg = this.add
        .image(p.x, p.y, 'props_pond_watercolor')
        .setOrigin(0.5, 0.5)
        .setScale(scaleX, scaleY)
        .setFlipX(p.flipX)
        .setAngle(p.angle)
        .setDepth(-4074);
      if (p.tint !== 0xffffff) {
        pondImg.setTint(p.tint);
      }

      // Gentle shimmering water reflection & interactive fishing bank on the southern shoreline
      const glow = this.add
        .image(p.x, p.y, 'soft_glow')
        .setTint(0xb5e8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.85, 1.0)
        .setAlpha(0.18)
        .setDepth(-4072);
      this.roadsideCampfireGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });

      // Lush cattail clusters along the north/east/west edges while keeping the southern fishing bank wide open
      spawnPondCattailClusters(p.x, p.y, p.rx, p.ry, true, 9200 + pondIdx * 137);

      this.addWorldTag(p.x, p.y - p.ry - 34, `${p.name} • Fishing Spot`);
      this.interactives.push({
        id: `fish_${p.id}`,
        x: p.x,
        y: p.y + p.ry + 30,
        radius: 96,
        label: `Cast Fishing Line (${p.name})`,
        onInteract: () => this.startFishingMiniGame(p.name),
      });
    });

    // 3. Larger decorative watercolor ponds scattered across the open wilds (non-fishing, solid water collision,
    //    strictly clear of roads, trees, items, landmarks, spawns, and map borders so players can never be trapped)
    const seededRand = (seed: number): (() => number) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    };
    const pondRand = seededRand(441927);
    const pondTints = [0xffffff, 0xf2f7fc, 0xf6f3ea, 0xecf4f8, 0xf4f8f2];

    const canPlaceDecorativePond = (px: number, py: number, rx: number, ry: number): boolean => {
      // Keep generous walkable corridor (>= 220px) from outer border fences so players are never pinched
      if (!isInsideWorldBounds(px, py, rx + 220)) return false;
      // Keep well clear of all cobblestone highways, dirt wagon trails, and trail clearings
      if (this.isPointOnRoad(px, py, rx + 120)) return false;
      // Keep well clear of all rivers using the full visual pond sprite radius (avoiding ponds overlapping rivers)
      const visualHalfW = ((rx * 2.65) / 453) * 256;
      const minRiverDist = visualHalfW + 145;
      for (const seg of this.riverSegments) {
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 0 ? Phaser.Math.Clamp(((px - seg.x1) * dx + (py - seg.y1) * dy) / lenSq, 0, 1) : 0;
        const rxp = seg.x1 + t * dx;
        const ryp = seg.y1 + t * dy;
        if (Math.hypot(px - rxp, py - ryp) < seg.halfWidth + minRiverDist) {
          return false;
        }
      }
      // Keep well clear of existing ponds (large corridor between any two water features)
      if (this.isBlockedByWater(px, py, rx + 170, false)) return false;
      for (const existing of this.pondColliders) {
        if (Math.hypot(px - existing.x, py - existing.y) < rx + existing.rx + 280) return false;
      }
      // Keep Starting Zone, Briarhollow Village, Graveyard, Standing Stones, Haunted Manor, and Nick's Wagon clear
      if (
        px <= STARTING_ZONE_BOUNDS.wallX + rx + 180 &&
        py >= STARTING_ZONE_BOUNDS.wallTopY - ry - 180
      ) {
        return false;
      }
      if (Math.hypot(px - BRIARHOLLOW_CENTER.x, py - BRIARHOLLOW_CENTER.y) < 900 + rx) return false;
      if (Math.hypot(px - MERCY_MISSION_CARRIAGE_POS.x, py - MERCY_MISSION_CARRIAGE_POS.y) < 320 + rx) return false;
      if (
        px >= GRAVEYARD_BOUNDS.x - rx - 150 &&
        px <= GRAVEYARD_BOUNDS.x + GRAVEYARD_BOUNDS.w + rx + 150 &&
        py >= GRAVEYARD_BOUNDS.y - ry - 150 &&
        py <= GRAVEYARD_BOUNDS.y + GRAVEYARD_BOUNDS.h + ry + 150
      ) {
        return false;
      }
      if (Math.hypot(px - STANDING_STONES_CENTER.x, py - STANDING_STONES_CENTER.y) < 480 + rx) return false;
      if (Math.hypot(px - HAUNTED_MANOR_CENTER.x, py - HAUNTED_MANOR_CENTER.y) < 960 + rx) return false;
      if (Math.hypot(px - HAUNTED_MANOR_CENTER.x, py - (HAUNTED_MANOR_CENTER.y - 560)) < 760 + rx) return false;
      if (LivingWorldController.isNearLivingWorldPoi(px, py, rx + 80)) return false;
      if (Math.hypot(px - 28860, py - 2460) < 520 + rx) return false;
      if (Math.hypot(px - NPC_LOCATIONS.nickWagon.x, py - NPC_LOCATIONS.nickWagon.y) < 380 + rx) return false;

      // Never overlap any static trees, landmarks, items, relics, forage nodes, lost books, dungeons, NPCs, or spawns
      const checkClear = (ox: number, oy: number, extra: number) =>
        Math.hypot(px - ox, py - oy) >= rx + extra;
      for (const t of this.placedTrees) if (!checkClear(t.x, t.y, 185)) return false;
      for (const lm of OverworldScene.FIELD_RUIN_LANDMARKS) if (!checkClear(lm.x, lm.y, 160)) return false;
      for (const site of OVERWORLD_DISCOVERIES) if (!checkClear(site.x, site.y, 170)) return false;
      for (const relic of OVERWORLD_RELICS) if (!checkClear(relic.x, relic.y, 150)) return false;
      for (const node of OVERWORLD_FORAGE_NODES) if (!checkClear(node.x, node.y, 140)) return false;
      for (const cf of ROADSIDE_CAMPFIRES) if (!checkClear(cf.x, cf.y, 170)) return false;
      for (const dun of DUNGEONS) if (!checkClear(dun.x, dun.y, 240)) return false;
      for (const crypt of MOORLAND_MINI_CRYPTS) if (!checkClear(crypt.x, crypt.y, 200)) return false;
      for (const npc of Object.values(NPC_LOCATIONS)) if (!checkClear(npc.x, npc.y, 180)) return false;
      for (const inter of this.interactives) if (!checkClear(inter.x, inter.y, 160)) return false;
      for (const sp of OVERWORLD_SPAWNS) if (!checkClear(sp.x, sp.y, 160)) return false;

      return true;
    };

    if (!cachedDecorativePondsLayout) {
      const builtPonds: CachedDecorativePond[] = [];
      const targetLargePonds = 16;
      let placedLargePonds = 0;
      let pondAttempts = 0;
      while (placedLargePonds < targetLargePonds && pondAttempts < 1800) {
        pondAttempts += 1;
        const rx = Math.round(185 + pondRand() * 65);
        const ry = Math.round(rx * (0.55 + pondRand() * 0.06));
        const px = Math.round(2400 + pondRand() * (WORLD_WIDTH - 3200));
        const bounds = getWorldBoundsAtX(px);
        const span = bounds.maxY - bounds.minY - (ry + 240) * 2;
        if (span <= 80) continue;
        const py = Math.round(bounds.minY + ry + 240 + pondRand() * span);

        if (!canPlaceDecorativePond(px, py, rx, ry)) continue;

        const flipX = pondRand() < 0.5;
        const angle = Math.round((pondRand() - 0.5) * 10);
        const tint = pondTints[placedLargePonds % pondTints.length];
        const lobes = [
          { dx: Math.round(-rx * 0.34), dy: Math.round(-ry * 0.16), rx: Math.round(rx * 0.64), ry: Math.round(ry * 0.7) },
          { dx: Math.round(rx * 0.34), dy: Math.round(ry * 0.14), rx: Math.round(rx * 0.62), ry: Math.round(ry * 0.68) },
          { dx: Math.round((flipX ? -1 : 1) * rx * 0.06), dy: Math.round(-ry * 0.28), rx: Math.round(rx * 0.54), ry: Math.round(ry * 0.58) },
        ];
        builtPonds.push({ x: px, y: py, rx, ry, angle, tint, flipX, lobes });
        placedLargePonds += 1;
      }
      cachedDecorativePondsLayout = builtPonds;
    }

    cachedDecorativePondsLayout.forEach((pond, idx) => {
      const { x: px, y: py, rx, ry, angle, tint, flipX, lobes } = pond;
      this.pondColliders.push({ x: px, y: py, rx, ry, lobes });
      gameStore.worldMapPonds.push({ x: px, y: py, rx, ry, angle, lobes });

      const scaleX = (rx * 2.65) / 453;
      const scaleY = (ry * 2.55) / 300;
      const pondImg = this.add
        .image(px, py, 'props_pond_watercolor')
        .setOrigin(0.5, 0.5)
        .setScale(scaleX, scaleY)
        .setFlipX(flipX)
        .setAngle(angle)
        .setDepth(-4074);
      if (tint !== 0xffffff) {
        pondImg.setTint(tint);
      }

      const glow = this.add
        .image(px, py, 'soft_glow')
        .setTint(0xb5e8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(scaleX * 1.45, scaleY * 0.95)
        .setAlpha(0.16)
        .setDepth(-4072);
      this.roadsideCampfireGlows.push({ sprite: glow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });

      spawnPondCattailClusters(px, py, rx, ry, false, 9600 + idx * 193);
    });
  }

  private static readonly FIELD_RUIN_LANDMARKS: ReadonlyArray<{
    x: number;
    y: number;
    key: string;
    scale: number;
    tint?: number;
    glow?: number;
  }> = [
    { x: 1080, y: 1580, key: 'props_lorestone', scale: 0.34, glow: 0x9ab8ff },
    { x: 1185, y: 1530, key: 'props_lorestone', scale: 0.40, glow: 0x9ab8ff },
    { x: 1270, y: 1605, key: 'props_lorestone', scale: 0.32 },
    { x: 1580, y: 1080, key: 'props_ruins', scale: 0.44, tint: 0xdbe2ea },
    { x: 2420, y: 840, key: 'props_lorestone', scale: 0.38, glow: 0xa4c6ff },
    { x: 2510, y: 880, key: 'props_lorestone', scale: 0.30 },
    { x: 760, y: 3180, key: 'props_ruins', scale: 0.40, tint: 0xd6dfd8 },
    { x: 1280, y: 2980, key: 'props_shrine', scale: 0.32 },
    { x: 2140, y: 3680, key: 'props_lorestone', scale: 0.36, glow: 0xa6c4ff },
    { x: 2235, y: 3725, key: 'props_lorestone', scale: 0.30 },
    { x: 3320, y: 3360, key: 'props_ruins', scale: 0.45, tint: 0xdbe2ea },
    { x: 5040, y: 3980, key: 'props_shrine', scale: 0.34 },
    { x: 2880, y: 1640, key: 'props_ruins', scale: 0.42, tint: 0xd4dde6 },
    { x: 5420, y: 1260, key: 'props_lorestone', scale: 0.35, glow: 0x9fb8ff },
    { x: 6880, y: 1840, key: 'props_ruins', scale: 0.46, tint: 0xd4dbe4 },
    { x: 7440, y: 2380, key: 'props_lorestone', scale: 0.38, glow: 0x94d8ff },
    { x: 7540, y: 2320, key: 'props_lorestone', scale: 0.33 },
    { x: 6280, y: 3920, key: 'props_ruins', scale: 0.44, tint: 0xd8dfe6 },
    { x: 7580, y: 3680, key: 'props_milestone', scale: 0.32 },
  ];

  private isOverlappingAnyBuilding(
    x: number,
    y: number,
    marginX = 155,
    marginTop = 75,
    marginBottom = 240
  ): boolean {
    for (const b of this.buildingOccluders) {
      const bx = b.sprite.x;
      if (
        Math.abs(x - bx) < b.halfW + marginX &&
        y > b.baseY - b.topReach - marginTop &&
        y < b.baseY + marginBottom
      ) {
        return true;
      }
    }
    return false;
  }

  private isTreeBlockingRuinOrArch(x: number, y: number): boolean {
    const overlapsPoi = (px: number, py: number, radius = 165, southReach = 250): boolean => {
      if (Math.hypot(x - px, y - py) < radius) return true;
      // Trees extend tall upward from their base (y), so keep generous foreground clearance south of every item/location
      return Math.abs(x - px) < radius && y > py - 60 && y < py + southReach;
    };
    for (const site of OVERWORLD_DISCOVERIES) {
      if (overlapsPoi(site.x, site.y, site.kind === 'ruins' ? 220 : 175, site.kind === 'ruins' ? 270 : 250)) {
        return true;
      }
    }
    for (const lm of OverworldScene.FIELD_RUIN_LANDMARKS) {
      if (overlapsPoi(lm.x, lm.y, lm.key === 'props_ruins' ? 220 : 165, lm.key === 'props_ruins' ? 270 : 240)) {
        return true;
      }
    }
    for (const relic of OVERWORLD_RELICS) {
      if (overlapsPoi(relic.x, relic.y, 175, 255)) return true;
    }
    for (const cf of ROADSIDE_CAMPFIRES) {
      if (overlapsPoi(cf.x, cf.y, 175, 245)) return true;
    }
    for (const node of OVERWORLD_FORAGE_NODES) {
      if (overlapsPoi(node.x, node.y, 145, 220)) return true;
    }
    for (const dun of DUNGEONS) {
      if (overlapsPoi(dun.x, dun.y, 210, 265)) return true;
    }
    for (const crypt of MOORLAND_MINI_CRYPTS) {
      if (overlapsPoi(crypt.x, crypt.y, 200, 260)) return true;
    }
    for (const npc of Object.values(NPC_LOCATIONS)) {
      if (overlapsPoi(npc.x, npc.y, 195, 265)) return true;
    }
    for (const inter of this.interactives) {
      if (overlapsPoi(inter.x, inter.y, 170, 250)) return true;
    }
    return false;
  }

  private spawnOpenFieldLandmarks(): void {
    const landmarks = OverworldScene.FIELD_RUIN_LANDMARKS;

    for (const lm of landmarks) {
      if (this.isPointOnRoad(lm.x, lm.y, 68)) continue;
      const shScale = lm.key === 'props_ruins' ? 1.45 : 0.92;
      this.add.image(lm.x, lm.y - 2, 'ground_shadow').setScale(shScale, shScale * 0.6).setDepth(lm.y - 2);
      if (lm.glow) {
        const g = this.add
          .image(lm.x, lm.y - 36, 'soft_glow')
          .setTint(lm.glow)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.35)
          .setAlpha(0.36)
          .setDepth(lm.y - 1);
        this.roadsideCampfireGlows.push({ sprite: g, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
      }
      const img = this.add.image(lm.x, lm.y, lm.key).setOrigin(0.5, 0.92).setScale(lm.scale).setDepth(lm.y);
      if (lm.tint) img.setTint(lm.tint);
    }

    // Deterministic, POI-safe scatter of hand-painted trees, normal waystones, and mossy boulders
    // across wide open meadows so the overworld feels lush without ever blocking roads, shrines, or NPCs.
    const seededRand = (seed: number): (() => number) => {
      let s = seed >>> 0;
      return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    };
    const rand = seededRand(918273);

    const distToRoad = (px: number, py: number): number => {
      let best = Infinity;
      for (let i = 0; i < ROAD_WAYPOINTS.length - 1; i++) {
        const a = ROAD_WAYPOINTS[i];
        const b = ROAD_WAYPOINTS[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 0 ? Phaser.Math.Clamp(((px - a.x) * dx + (py - a.y) * dy) / lenSq, 0, 1) : 0;
        const d = Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
        if (d < best) best = d;
      }
      return best;
    };

    let placed: Array<{ x: number; y: number; r: number }> = [];
    if (!cachedOverworldScatterLayout) {
      const cachedProps: CachedScatterProp[] = [];
      placed = landmarks.map((l) => ({
        x: l.x,
        y: l.y,
        r: l.key === 'props_ruins' ? 240 : 110,
      }));

      const isClearForScatter = (x: number, y: number, minGap: number): boolean => {
        if (!isInsideWorldBounds(x, y, 180)) return false;
        if (this.isBlockedByWater(x, y, 138, false)) return false;
        for (const pond of this.pondColliders) {
          if (Math.hypot(x - pond.x, y - pond.y) < Math.max(pond.rx, pond.ry) * 1.45 + 105) return false;
        }
        if (this.isPointOnRoad(x, y, 78)) return false;
        if (this.isOverlappingAnyBuilding(x, y, 155, 75, 240)) return false;
        // Keep town square, Graveyard, Standing Stones, and Starting Gate clear
        if (Math.hypot(x - BRIARHOLLOW_CENTER.x, y - BRIARHOLLOW_CENTER.y) < 1040) return false;
        if (
          x >= GRAVEYARD_BOUNDS.x - 95 &&
          x <= GRAVEYARD_BOUNDS.x + GRAVEYARD_BOUNDS.w + 95 &&
          y >= GRAVEYARD_BOUNDS.y - 95 &&
          y <= GRAVEYARD_BOUNDS.y + GRAVEYARD_BOUNDS.h + 95
        ) {
          return false;
        }
        if (Math.hypot(x - STANDING_STONES_CENTER.x, y - STANDING_STONES_CENTER.y) < 360) return false;
        if (Math.hypot(x - HAUNTED_MANOR_CENTER.x, y - HAUNTED_MANOR_CENTER.y) < 880) return false;
        if (Math.hypot(x - HAUNTED_MANOR_CENTER.x, y - (HAUNTED_MANOR_CENTER.y - 560)) < 740) return false;
        if (LivingWorldController.isNearLivingWorldPoi(x, y, 70)) return false;
        if (
          Math.abs(x - STARTING_ZONE_BOUNDS.wallX) < 95 &&
          y >= STARTING_ZONE_BOUNDS.wallTopY - 95
        ) {
          return false;
        }
        if (
          Math.abs(y - STARTING_ZONE_BOUNDS.wallTopY) < 95 &&
          x <= STARTING_ZONE_BOUNDS.wallX + 95
        ) {
          return false;
        }
        // Keep Nick's Merchant Wagon camping clearing completely open with generous foreground sightline
        const nick = NPC_LOCATIONS.nickWagon;
        if (
          Math.hypot(x - nick.x, y - nick.y) < 285 ||
          (Math.abs(x - nick.x) < 270 && y > nick.y - 190 && y < nick.y + 320)
        ) {
          return false;
        }
        // Keep generous sightlines around every interactive (shrines, relics, campfires, NPCs, dungeons, fishing spots)
        for (const inter of this.interactives) {
          if (Math.hypot(x - inter.x, y - inter.y) < 185) return false;
        }
        for (const p of placed) {
          if (Math.hypot(x - p.x, y - p.y) < Math.max(minGap, p.r)) return false;
        }
        return true;
      };

      const scatterKind = (
        targetCount: number,
        minGap: number,
        spawnFn: (x: number, y: number, r: () => number) => void,
        extraCheck?: (x: number, y: number) => boolean
      ) => {
        let spawned = 0;
        let attempts = 0;
        while (spawned < targetCount && attempts < targetCount * 22) {
          attempts += 1;
          const x = 220 + rand() * (WORLD_WIDTH - 440);
          const y = WORLD_MIN_Y + 220 + rand() * (WORLD_SPAN_Y - 440);
          if (!isClearForScatter(x, y, minGap)) continue;
          if (extraCheck && !extraCheck(x, y)) continue;
          spawnFn(x, y, rand);
          placed.push({ x, y, r: minGap });
          spawned += 1;
        }
      };

      // 1. Hand-painted meadow & woodland trees (oaks, northern pines, and weeping willows) across the expanded realm
      const treeTints = [0xffffff, 0xf2f7eb, 0xe9f0e2, 0xf7f2e4];
      const pickTreeKey = (y: number, r: () => number): { key: string; baseScale: number } => {
        const roll = r();
        // Northern highlands favor pines; southern hollows & meadows welcome graceful weeping willows
        if (y < 1400) {
          if (roll < 0.52) return { key: 'props_pine_tree', baseScale: 0.46 };
          if (roll < 0.68) return { key: 'props_weeping_willow', baseScale: 0.48 };
          return { key: 'props_tree', baseScale: 0.52 };
        }
        if (roll < 0.34) return { key: 'props_pine_tree', baseScale: 0.46 };
        if (roll < 0.56) return { key: 'props_weeping_willow', baseScale: 0.48 };
        return { key: 'props_tree', baseScale: 0.52 };
      };
      const placeFieldTree = (x: number, y: number, r: () => number, forcedKey?: string) => {
        const picked = forcedKey
          ? { key: forcedKey, baseScale: forcedKey === 'props_pine_tree' ? 0.46 : forcedKey === 'props_weeping_willow' ? 0.48 : 0.52 }
          : pickTreeKey(y, r);
        const scale = picked.baseScale + r() * 0.16;
        cachedProps.push({
          x,
          y,
          texKey: picked.key,
          scale,
          originY: 0.92,
          depth: y,
          flipX: r() < 0.5,
          tint: treeTints[Math.floor(r() * treeTints.length)],
          angle: 0,
          shadowScaleX: scale * 2.1,
          shadowScaleY: scale * 1.15,
          shadowAlpha: 1,
          shadowOffsetY: -2,
          shadowDepth: y - 2,
          isTree: true,
        });
      };

      scatterKind(
        295,
        142,
        (x, y, r) => placeFieldTree(x, y, r),
        (x, y) => !this.isTreeBlockingRuinOrArch(x, y)
      );

      // 1b. Clumped small forests (6–11 trees clustered organically into woodland groves, clear of roads, water & items)
      const groveThemes = ['props_pine_tree', 'props_weeping_willow', 'props_tree'] as const;
      const southCobblePath =
        this.southCobbleRoadSplineWorld.length >= 2 ? this.southCobbleRoadSplineWorld : SOUTH_CROSSROADS_COBBLE_ROAD;
      let grovesPlaced = 0;
      let groveAttempts = 0;
      while (grovesPlaced < 88 && groveAttempts < 2600) {
        groveAttempts += 1;
        let cx = 2400 + rand() * (WORLD_WIDTH - 3200);
        const cy = WORLD_MIN_Y + 280 + rand() * (WORLD_SPAN_Y - 560);
        // If a tree clump falls across the new southbound cobbled road, shift the whole clump cleanly to one side
        if (this.distToPolyline(cx, cy, southCobblePath) < 340) {
          const shiftDir = cx < SOUTH_COBBLE_GATE_X ? -1 : 1;
          cx += shiftDir * 390;
        }
        if (!isClearForScatter(cx, cy, 175)) continue;
        if (this.isTreeBlockingRuinOrArch(cx, cy)) continue;
        const primaryKey = groveThemes[grovesPlaced % groveThemes.length];
        const clumpCount = 6 + Math.floor(rand() * 6); // 6 to 11 trees per small forest
        let addedInClump = 0;
        for (let i = 0; i < clumpCount; i++) {
          const ring = i === 0 ? 0 : i < 5 ? 1 : 2;
          const ang = (i / Math.max(1, clumpCount)) * Math.PI * 2 + rand() * 0.85;
          const dist = ring === 0 ? 0 : ring === 1 ? 68 + rand() * 58 : 125 + rand() * 92;
          const gx = Math.round(cx + Math.cos(ang) * dist);
          const gy = Math.round(cy + Math.sin(ang) * dist * 0.74);
          if (!isClearForScatter(gx, gy, 62)) continue;
          if (this.isTreeBlockingRuinOrArch(gx, gy)) continue;
          const key = rand() < 0.72 ? primaryKey : pickTreeKey(gy, rand).key;
          placeFieldTree(gx, gy, rand, key);
          placed.push({ x: gx, y: gy, r: 64 });
          addedInClump += 1;
        }
        if (addedInClump >= 3) {
          grovesPlaced += 1;
        }
      }

      // 2. Ancient weathered moorland runestones scattered off-road across the expanded realm
      const runeTints = [0xe8eef6, 0xdfe8f2, 0xe4e8dc];
      scatterKind(72, 155, (x, y, r) => {
        const scale = 0.28 + r() * 0.11;
        const flipX = r() < 0.5;
        const tint = runeTints[Math.floor(r() * runeTints.length)];
        const hasWisp = r() < 0.45;
        cachedProps.push({
          x,
          y,
          texKey: 'props_lorestone',
          scale,
          originY: 0.94,
          depth: y,
          flipX,
          tint,
          angle: 0,
          shadowScaleX: scale * 2.35,
          shadowScaleY: scale * 1.25,
          shadowAlpha: 1,
          shadowOffsetY: -2,
          shadowDepth: y - 2,
          ...(hasWisp ? { wispScale: scale * 2.4, wispOffsetY: 42 * (scale / 0.36), wispPhase: r() * Math.PI * 2 } : {}),
        });
      });

      // 3. Normal weathered field waystones (unlit natural trail markers)
      scatterKind(49, 150, (x, y, r) => {
        const scale = 0.25 + r() * 0.09;
        cachedProps.push({
          x,
          y,
          texKey: 'props_waystone',
          scale,
          originY: 0.92,
          depth: y,
          flipX: r() < 0.5,
          tint: 0xffffff,
          angle: 0,
          shadowScaleX: scale * 2.2,
          shadowScaleY: scale * 1.25,
          shadowAlpha: 1,
          shadowOffsetY: -2,
          shadowDepth: y - 2,
        });
      });

      // 4. Mossy moorland boulders & small stone clusters
      scatterKind(75, 130, (x, y, r) => {
        const scale = 0.22 + r() * 0.16;
        const flipX = r() < 0.5;
        const tint = r() < 0.35 ? 0xe8ece6 : 0xffffff;
        cachedProps.push({
          x,
          y,
          texKey: 'props_boulder',
          scale,
          originY: 0.88,
          depth: y,
          flipX,
          tint,
          angle: 0,
          shadowScaleX: scale * 2.8,
          shadowScaleY: scale * 1.35,
          shadowAlpha: 1,
          shadowOffsetY: -2,
          shadowDepth: y - 2,
        });
      });

      // 4b. Celtic-inspired standing stones, flat stones, knotwork cairns, mossy stone rings & spiral monoliths
      const isFrontClearOfObjects = (x: number, y: number): boolean => {
        for (const p of placed) {
          const dx = Math.abs(p.x - x);
          const dy = p.y - y;
          if (dx < 130 && dy > -20 && dy < 220) return false;
        }
        return true;
      };
      const celticStoneTints = [0xffffff, 0xf3f5f0, 0xeaece4, 0xf6f3ea];

      // Standing Celtic knotwork stones & weathered spiral monoliths
      scatterKind(
        31,
        215,
        (x, y, r) => {
          const isMonolith = r() < 0.48;
          const texKey = isMonolith ? 'props_celtic_spiral_monolith' : 'props_celtic_standing_stone';
          const scale = isMonolith ? 0.24 + r() * 0.08 : 0.25 + r() * 0.08;
          const flipX = r() < 0.5;
          const tint = celticStoneTints[Math.floor(r() * celticStoneTints.length)];
          const angle = r() < 0.22 ? (r() - 0.5) * 4 : 0;
          cachedProps.push({
            x,
            y,
            texKey,
            scale,
            originY: 0.94,
            depth: y,
            flipX,
            tint,
            angle,
            shadowScaleX: scale * 2.3,
            shadowScaleY: scale * 1.15,
            shadowAlpha: 0.36,
            shadowOffsetY: -2,
            shadowDepth: y - 2,
          });
        },
        isFrontClearOfObjects
      );

      // Low flat recumbent Celtic hearth slab stones embedded naturally in open meadow turf
      scatterKind(
        34,
        180,
        (x, y, r) => {
          const scale = 0.22 + r() * 0.09;
          cachedProps.push({
            x,
            y,
            texKey: 'props_celtic_flat_stone',
            scale,
            originY: 0.5,
            depth: -4050,
            flipX: r() < 0.5,
            tint: celticStoneTints[Math.floor(r() * celticStoneTints.length)],
            angle: (r() - 0.5) * 14,
            shadowScaleX: scale * 3.1,
            shadowScaleY: scale * 1.55,
            shadowAlpha: 0.24,
            shadowOffsetY: 4,
            shadowDepth: -4052,
          });
        },
        isFrontClearOfObjects
      );

      // Carved Celtic knotwork cairns & mossy heather stone rings
      scatterKind(
        38,
        215,
        (x, y, r) => {
          if (r() < 0.46) {
            const scale = 0.29 + r() * 0.08;
            cachedProps.push({
              x,
              y,
              texKey: 'props_celtic_stone_ring',
              scale,
              originY: 0.58,
              depth: -4048,
              flipX: r() < 0.5,
              tint: celticStoneTints[Math.floor(r() * celticStoneTints.length)],
              angle: 0,
              shadowScaleX: scale * 3.6,
              shadowScaleY: scale * 1.9,
              shadowAlpha: 0.22,
              shadowOffsetY: 5,
              shadowDepth: -4051,
            });
          } else {
            const scale = 0.22 + r() * 0.07;
            cachedProps.push({
              x,
              y,
              texKey: 'props_celtic_knot_cairn',
              scale,
              originY: 0.92,
              depth: y,
              flipX: r() < 0.5,
              tint: celticStoneTints[Math.floor(r() * celticStoneTints.length)],
              angle: 0,
              shadowScaleX: scale * 2.5,
              shadowScaleY: scale * 1.25,
              shadowAlpha: 0.36,
              shadowOffsetY: -2,
              shadowDepth: y - 2,
            });
          }
        },
        isFrontClearOfObjects
      );

      cachedOverworldScatterLayout = { props: cachedProps, placed };
    } else {
      placed = cachedOverworldScatterLayout.placed;
    }

    for (const sp of cachedOverworldScatterLayout.props) {
      const sh = this.add
        .image(sp.x, sp.y + sp.shadowOffsetY, 'ground_shadow')
        .setScale(sp.shadowScaleX, sp.shadowScaleY)
        .setDepth(sp.shadowDepth);
      if (sp.shadowAlpha < 1) sh.setAlpha(sp.shadowAlpha);
      const img = this.add
        .image(sp.x, sp.y, sp.texKey)
        .setOrigin(0.5, sp.originY)
        .setScale(sp.scale)
        .setFlipX(sp.flipX)
        .setDepth(sp.depth);
      if (sp.tint !== 0xffffff) img.setTint(sp.tint);
      if (sp.angle !== 0) img.setAngle(sp.angle);
      if (sp.isTree) this.placedTrees.push({ x: sp.x, y: sp.y, scale: sp.scale });
      if (sp.wispScale !== undefined && sp.wispOffsetY !== undefined && sp.wispPhase !== undefined) {
        const glow = this.add
          .image(sp.x, sp.y - sp.wispOffsetY, 'memory_wisp')
          .setScale(sp.wispScale)
          .setTint(0x9ab8ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.24)
          .setDepth(sp.y - 1);
        this.lanternGlows.push({ sprite: glow, phase: sp.wispPhase });
      }
    }

    // 5. Hand-drawn storybook bushes, shrubs, and wild herb clusters filling out open moors and meadows
    // Placed last so every cluster stays cleanly off roads, wagon trails, water, towns, landmarks, forage nodes, and other objects
    const bushTints = [0xffffff, 0xf3f7ea, 0xe8efe0, 0xf8f3e6, 0xebeee0];
    const herbTints = [0xe8f2dc, 0xf2f4e2, 0xddebd0, 0xf4eee0];
    const placedFoliage: Array<{ x: number; y: number }> = [];
    const isClearForFoliage = (x: number, y: number, minFoliageGap = 32, minObjectGap = 76): boolean => {
      if (!isInsideWorldBounds(x, y, 160)) return false;
      if (this.isBlockedByWater(x, y, 78, false)) return false;
      for (const pond of this.pondColliders) {
        if (Math.hypot(x - pond.x, y - pond.y) < Math.max(pond.rx, pond.ry) * 1.28 + 70) return false;
      }
      if (this.isPointOnRoad(x, y, 52)) return false;
      if (this.isOverlappingAnyBuilding(x, y, 90, 50, 105)) return false;
      if (Math.hypot(x - BRIARHOLLOW_CENTER.x, y - BRIARHOLLOW_CENTER.y) < 1040) return false;
      if (
        x >= GRAVEYARD_BOUNDS.x - 95 &&
        x <= GRAVEYARD_BOUNDS.x + GRAVEYARD_BOUNDS.w + 95 &&
        y >= GRAVEYARD_BOUNDS.y - 95 &&
        y <= GRAVEYARD_BOUNDS.y + GRAVEYARD_BOUNDS.h + 95
      ) {
        return false;
      }
      if (Math.hypot(x - STANDING_STONES_CENTER.x, y - STANDING_STONES_CENTER.y) < 360) return false;
      if (Math.hypot(x - HAUNTED_MANOR_CENTER.x, y - HAUNTED_MANOR_CENTER.y) < 860) return false;
      if (Math.hypot(x - HAUNTED_MANOR_CENTER.x, y - (HAUNTED_MANOR_CENTER.y - 560)) < 720) return false;
      if (LivingWorldController.isNearLivingWorldPoi(x, y, 75)) return false;
      if (x <= STARTING_ZONE_BOUNDS.wallX + 95 && y >= STARTING_ZONE_BOUNDS.wallTopY - 95) return false;
      const nick = NPC_LOCATIONS.nickWagon;
      if (Math.hypot(x - nick.x, y - nick.y) < 280) return false;
      for (const inter of this.interactives) {
        if (Math.hypot(x - inter.x, y - inter.y) < 150) return false;
      }
      for (const node of OVERWORLD_FORAGE_NODES) {
        if (Math.hypot(x - node.x, y - node.y) < 92) return false;
      }
      for (const lm of landmarks) {
        if (Math.hypot(x - lm.x, y - lm.y) < (lm.key === 'props_ruins' ? 215 : 130)) return false;
      }
      for (const p of placed) {
        if (Math.hypot(x - p.x, y - p.y) < minObjectGap) return false;
      }
      for (const b of placedFoliage) {
        if (Math.hypot(x - b.x, y - b.y) < minFoliageGap) return false;
      }
      return true;
    };

    if (!cachedFoliageLayout) {
      const cachedSprites: CachedFoliageSprite[] = [];
      const cachedForageNodes: CachedWildForageNode[] = [];

      const recordSingleBush = (bx: number, by: number, scale: number) => {
        const r = rand();
        const bushKey =
          r < 0.34
            ? 'props_wild_bush'
            : r < 0.56
              ? 'props_flowering_bush'
              : r < 0.74
                ? 'props_moor_ferns'
                : r < 0.89
                  ? 'props_wildflower_patch'
                  : 'props_reeds_clump';
        const flipX = rand() < 0.5;
        const tint = bushTints[Math.floor(rand() * bushTints.length)];
        cachedSprites.push({
          x: bx,
          y: by,
          texKey: bushKey,
          originY: 0.9,
          scale,
          shadowScaleX: scale * 1.9,
          shadowScaleY: scale * 0.95,
          shadowAlpha: 0.34,
          flipX,
          tint,
        });
        placedFoliage.push({ x: bx, y: by });
      };

      const recordWildHerbTuft = (hx: number, hy: number, scale: number) => {
        const roll = rand();
        const herbKey =
          roll < 0.26
            ? 'props_herbs'
            : roll < 0.48
              ? 'props_wildflower_patch'
              : roll < 0.70
                ? 'props_moor_ferns'
                : roll < 0.84
                  ? 'props_reeds_clump'
                  : roll < 0.93
                    ? 'props_berries'
                    : 'props_mushrooms';
        const flipX = rand() < 0.5;
        const tint = herbTints[Math.floor(rand() * herbTints.length)];
        cachedSprites.push({
          x: hx,
          y: hy,
          texKey: herbKey,
          originY: 0.92,
          scale,
          shadowScaleX: scale * 1.65,
          shadowScaleY: scale * 0.85,
          shadowAlpha: 0.28,
          flipX,
          tint,
        });
        placedFoliage.push({ x: hx, y: hy });
      };

      // 5a. Large organic bush thickets & hedgerow clumps (4 to 9 layered shrubs per clump)
      let thicketsPlaced = 0;
      let thicketAttempts = 0;
      while (thicketsPlaced < 141 && thicketAttempts < 4200) {
        thicketAttempts += 1;
        const cx = 240 + rand() * (WORLD_WIDTH - 480);
        const cy = WORLD_MIN_Y + 220 + rand() * (WORLD_SPAN_Y - 440);
        if (!isClearForFoliage(cx, cy, 135, 84)) continue;

        const clumpSize = 4 + Math.floor(rand() * 6); // 4..9 bushes per organic thicket
        const clumpStretchX = 1.0 + rand() * 0.55;
        const clumpStretchY = 0.62 + rand() * 0.28;
        let added = 0;
        for (let i = 0; i < clumpSize; i++) {
          const isCore = i < 2;
          const ang = (i / Math.max(1, clumpSize - 1)) * Math.PI * 2 + rand() * 0.8;
          const rad = isCore ? rand() * 34 : 38 + rand() * 68;
          const bx = Math.round(cx + Math.cos(ang) * rad * clumpStretchX);
          const by = Math.round(cy + Math.sin(ang) * rad * clumpStretchY);
          if (!isClearForFoliage(bx, by, 28, 72)) continue;
          const scale = isCore ? 0.34 + rand() * 0.14 : 0.21 + rand() * 0.16;
          recordSingleBush(bx, by, scale);
          added += 1;
        }
        if (added >= 3) {
          const edgeHerbs = 1 + Math.floor(rand() * 2);
          for (let h = 0; h < edgeHerbs; h++) {
            const ang = rand() * Math.PI * 2;
            const rad = 76 + rand() * 44;
            const hx = Math.round(cx + Math.cos(ang) * rad * clumpStretchX);
            const hy = Math.round(cy + Math.sin(ang) * rad * clumpStretchY);
            if (!isClearForFoliage(hx, hy, 26, 68)) continue;
            recordWildHerbTuft(hx, hy, 0.16 + rand() * 0.08);
          }
          thicketsPlaced += 1;
        }
      }

      // 5b. Scattered solo shrubs & low bushes across open meadows, ridges, and hollows
      let soloBushes = 0;
      let soloAttempts = 0;
      while (soloBushes < 144 && soloAttempts < 3200) {
        soloAttempts += 1;
        const bx = 220 + rand() * (WORLD_WIDTH - 440);
        const by = WORLD_MIN_Y + 200 + rand() * (WORLD_SPAN_Y - 400);
        if (!isClearForFoliage(bx, by, 68, 76)) continue;
        recordSingleBush(bx, by, 0.20 + rand() * 0.21);
        soloBushes += 1;
      }

      // 5c. Wild herb, berry, and fern-floor patches across open grasslands (unlit natural flora, distinct from glowing forage nodes)
      let herbPatches = 0;
      let herbAttempts = 0;
      while (herbPatches < 135 && herbAttempts < 3400) {
        herbAttempts += 1;
        const cx = 220 + rand() * (WORLD_WIDTH - 440);
        const cy = WORLD_MIN_Y + 200 + rand() * (WORLD_SPAN_Y - 400);
        if (!isClearForFoliage(cx, cy, 85, 72)) continue;
        const tuftCount = 2 + Math.floor(rand() * 3); // 2..4 wild herb tufts per patch
        let added = 0;
        for (let i = 0; i < tuftCount; i++) {
          const ang = (i / tuftCount) * Math.PI * 2 + rand() * 0.9;
          const rad = i === 0 ? rand() * 14 : 24 + rand() * 32;
          const hx = Math.round(cx + Math.cos(ang) * rad * 1.15);
          const hy = Math.round(cy + Math.sin(ang) * rad * 0.78);
          if (!isClearForFoliage(hx, hy, 22, 66)) continue;
          recordWildHerbTuft(hx, hy, 0.15 + rand() * 0.08);
          added += 1;
        }
        if (added >= 1) {
          herbPatches += 1;
        }
      }

      // 5d. Additional collectable wild herbs & forage nodes across the open wilds (clear of roads, water & existing objects)
      const wildForageTypes: Array<'moonleaf' | 'mushroom' | 'briarberry'> = ['moonleaf', 'moonleaf', 'briarberry', 'mushroom'];
      let wildForagePlaced = 0;
      let wildForageAttempts = 0;
      while (wildForagePlaced < 32 && wildForageAttempts < 2400) {
        wildForageAttempts += 1;
        const fx = Math.round(1400 + rand() * (WORLD_WIDTH - 2000));
        const fy = Math.round(WORLD_MIN_Y + 240 + rand() * (WORLD_SPAN_Y - 480));
        if (!isClearForFoliage(fx, fy, 110, 96)) continue;
        const nodeId = `wild_herb_node_${wildForagePlaced}`;
        const ingredient = wildForageTypes[wildForagePlaced % wildForageTypes.length];
        wildForagePlaced += 1;
        placedFoliage.push({ x: fx, y: fy });
        cachedForageNodes.push({ nodeId, ingredient, x: fx, y: fy });
      }

      cachedFoliageLayout = { sprites: cachedSprites, forageNodes: cachedForageNodes };
    }

    for (const fs of cachedFoliageLayout.sprites) {
      this.add
        .image(fs.x, fs.y - 1, 'ground_shadow')
        .setScale(fs.shadowScaleX, fs.shadowScaleY)
        .setAlpha(fs.shadowAlpha)
        .setDepth(fs.y - 2);
      const img = this.add.image(fs.x, fs.y, fs.texKey).setOrigin(0.5, fs.originY).setScale(fs.scale).setDepth(fs.y);
      img.setFlipX(fs.flipX);
      img.setTint(fs.tint);
    }

    for (const fn of cachedFoliageLayout.forageNodes) {
      const { nodeId, ingredient, x: fx, y: fy } = fn;
      if (gameStore.gatheredNodeIds.has(nodeId)) continue;

      const meta = INGREDIENT_META[ingredient];
      const haloTint = ingredient === 'moonleaf' ? 0xaef5cf : ingredient === 'mushroom' ? 0xffda7a : 0xf7a4cb;
      const starTint = ingredient === 'moonleaf' ? 0xe8ffec : ingredient === 'mushroom' ? 0xfff5c8 : 0xffe4f2;
      const shadow = this.add.image(fx, fy - 2, 'ground_shadow').setScale(0.64, 0.46).setDepth(fy - 2);
      const halo = this.add
        .image(fx, fy - 14, 'collectable_halo')
        .setTint(haloTint)
        .setScale(0.84)
        .setAlpha(0.76)
        .setDepth(fy - 1.5);
      const glow = this.add
        .image(fx, fy - 22, 'soft_glow')
        .setScale(1.48)
        .setTint(haloTint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.72)
        .setDepth(fy - 1);
      const sprite = this.add
        .image(fx, fy, meta.textureKey)
        .setOrigin(0.5, 0.92)
        .setScale(0.27)
        .setDepth(fy);
      const sparkles: CollectableSparkle[] = [];
      const offsets = [-18, 2, 19];
      for (let i = 0; i < offsets.length; i++) {
        const sx = fx + offsets[i];
        const sy = fy - 14 - i * 11;
        const star = this.add
          .image(sx, sy, 'sparkle_star')
          .setTint(i === 1 ? 0xfffbe0 : starTint)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.48)
          .setAlpha(0.85)
          .setDepth(fy + 4);
        sparkles.push({
          sprite: star,
          offsetX: offsets[i],
          baseY: sy,
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          speed: Phaser.Math.FloatBetween(2.3, 3.8),
          driftY: Phaser.Math.FloatBetween(10, 18),
          baseScale: Phaser.Math.FloatBetween(0.42, 0.72),
        });
      }
      const placedNode: OverworldForageNode = { id: nodeId, x: fx, y: fy, ingredient, amount: 1 };
      this.forageVisuals.push({
        node: placedNode,
        sprite,
        shadow,
        halo,
        glow,
        sparkles,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
      this.interactives.push({
        id: `forage_${nodeId}`,
        x: fx,
        y: fy,
        radius: 56,
        label: `Gather ${meta.name}`,
        onInteract: () => this.gatherForage(placedNode),
      });
    }
  }

  private startFishingMiniGame(pondName: string, rareSpot?: OverworldRareRiverSpot): void {
    if (this.fishingActive || this.dialogueOpen || this.transitioningToBattle) return;
    audioManager.unlock();
    audioManager.playSfx('click');
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    this.fishingActive = true;
    this.fishingPondName = pondName;
    this.fishingRareSpot = rareSpot ?? null;

    openUnderwaterFishingMiniGame({
      spotName: pondName,
      environment: rareSpot ? 'river' : 'pond',
      isRareSpot: Boolean(rareSpot),
      onCaught: (result) => {
        this.fishingActive = false;
        this.fishingRareSpot = null;
        this.resolveUnderwaterFishingCatch(pondName, rareSpot ?? null, result);
      },
      onCancel: () => {
        this.fishingActive = false;
        this.fishingRareSpot = null;
      },
    });
  }

  private closeFishingMiniGame(): void {
    this.fishingActive = false;
    this.fishingBobber = null;
    if (this.fishingContainer) {
      this.fishingContainer.destroy(true);
      this.fishingContainer = null;
    }
  }

  private resolveFishingAttempt(): void {
    // Legacy bar hook kept as no-op now that underwater cross-section mini-game handles input directly.
  }

  private resolveUnderwaterFishingCatch(
    pondName: string,
    rareSpot: OverworldRareRiverSpot | null,
    result: FishingCatchResult
  ): void {
    const rodNote = result.rod.tier > 0 ? ` (${result.rod.name})` : '';
    const rareBonus = result.rod.rareOddsBonus;

    if (rareSpot) {
      const isEast = rareSpot.region === 'east';
      const baseReagentChance = isEast ? 0.55 : 0.45;
      const reagentRollChance =
        result.caughtKind !== 'common'
          ? 1.0
          : Math.min(0.92, baseReagentChance * (1 + rareBonus * 0.65));

      if (Math.random() >= reagentRollChance) {
        const coinGain = isEast ? Phaser.Math.Between(14, 22) : Phaser.Math.Between(10, 16);
        audioManager.playSfx('heal');
        gameStore.catchFish(1, coinGain);
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Riverbank Catch — ${pondName}`,
          portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
          speakerTone: 'path',
          body:
            `SPLASH! You reel in a lively silver river trout from the shimmering shallows of ${pondName}${rodNote}!\n\n` +
            `(+1 Fish & +${coinGain} Coin! Total Fish: ${gameStore.ingredients.fish})\n\n` +
            `No rare alchemical treasure clung to the hook this cast, though the waters still glint with promise.`,
          actions: [
            {
              label: 'Cast Line Again',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
                this.time.delayedCall(80, () => this.startFishingMiniGame(pondName, rareSpot));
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
        return;
      }

      const aquaticPool: Array<{
        reagentId: MonsterIngredientId;
        name: string;
        fishBonus: number;
        coinBase: number;
        weight: number;
        flavor: string;
      }> = [
        {
          reagentId: 'silverfin_scale',
          name: 'Silverfin Scale',
          fishBonus: 1,
          coinBase: 14,
          weight: 22,
          flavor: 'A gleaming Silverfin leaps through the spray, leaving iridescent scales shimmering in the creel—prized for quickening elixirs and Tideglass blades.',
        },
        {
          reagentId: 'dewglass_trout',
          name: 'Dewglass Trout',
          fishBonus: 1,
          coinBase: 16,
          weight: 34,
          flavor: 'Translucent as sunlit river glass, a rare Dewglass Trout flashes onto the bank—ideal for distilling crisp restorative flasks.',
        },
        {
          reagentId: 'mire_reed_essence',
          name: 'Mire-Reed Essence',
          fishBonus: 0,
          coinBase: 15,
          weight: 28,
          flavor: 'Your line snags a luminous reed pod beaded with emerald river dew—pure Mire-Reed Essence ready for the alchemist\'s alembic.',
        },
        {
          reagentId: 'moonlit_river_pearl',
          name: 'Moonlit River Pearl',
          fishBonus: 0,
          coinBase: 26,
          weight: (isEast ? 15 : 10) + (result.caughtKind === 'treasure' || result.caughtKind === 'trophy' ? 28 : 0),
          flavor: 'A pale river clam parts in the shallows, revealing a radiant Moonlit River Pearl pulsing with calm aquatic light!',
        },
      ];

      const totalWeight = aquaticPool.reduce((acc, item) => acc + item.weight, 0);
      let pickRoll = Math.random() * totalWeight;
      let chosen = aquaticPool[0];
      for (const entry of aquaticPool) {
        pickRoll -= entry.weight;
        if (pickRoll <= 0) {
          chosen = entry;
          break;
        }
      }

      const qty = result.caughtKind === 'trophy' ? 2 : 1;

      audioManager.playSfx('levelup');
      gameStore.addMonsterIngredients({ [chosen.reagentId]: qty });
      if (chosen.fishBonus > 0) {
        gameStore.catchFish(chosen.fishBonus, 0);
      } else {
        gameStore.emitHudUpdate();
        void gameStore.saveNow();
      }
      gameStore.recordRareFish(chosen.name);

      const totalReagent = gameStore.monsterIngredients[chosen.reagentId] ?? qty;
      const fishNote = chosen.fishBonus > 0 ? ` & +${chosen.fishBonus} Fish` : '';
      const body =
        `SPLASH! You reel in ${qty > 1 ? `${qty}x ` : 'a '}${chosen.name} from ${pondName}${rodNote}!\n\n` +
        `✦ Alchemy Reagent Gathered: +${qty} ${chosen.name} (Total: ${totalReagent})${fishNote}!\n\n` +
        `${chosen.flavor}\n\n` +
        `Bring rare riverbank catches to the Alchemy Workbench in the village to brew aquatic draughts, elixirs, and weapon imbuements!`;

      gameEvents.emit('ui:show-dialogue', {
        speaker: `✦ Rare Catch — ${pondName}!`,
        portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: 'path',
        body,
        actions: [
          {
            label: 'Cast Line Again',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.time.delayedCall(80, () => this.startFishingMiniGame(pondName, rareSpot));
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
      return;
    }

    // Named Pond Catch — honor hooked silhouette kind + rod rare/treasure odds
    const roll = Math.random();
    let speaker = `Catch at ${pondName}!`;
    let body = '';
    const isRareCatch =
      result.caughtKind === 'rare' ||
      result.caughtKind === 'trophy' ||
      (result.caughtKind === 'common' && roll < Math.min(0.42, 0.22 * (1 + rareBonus * 0.55)));
    const isTreasureCatch =
      result.caughtKind === 'treasure' ||
      (!isRareCatch && result.caughtKind === 'common' && roll < Math.min(0.62, 0.38 + result.rod.treasureOddsBonus * 0.22));
    const isJunkCatch = !isRareCatch && !isTreasureCatch && roll < Math.max(0.45, 0.58 - rareBonus * 0.12);

    if (isRareCatch) {
      // Rare Fish Species
      const rareSpecies = [
        {
          name: 'Golden Mist Carp',
          fish: 2,
          line: 'Path beams: "A Golden Mist Carp! Wait until you taste how rich that grills over the campfire!"',
        },
        {
          name: 'Moonlit Ghost Koi',
          fish: 2,
          line: 'Its translucent scales shimmer like starlight! Brent gasps: "Whoa—even Sullivan would admire that catch!"',
        },
        {
          name: 'Emerald Lantern Eel',
          fish: 3,
          line: 'Path laughs as it wriggles into the creel: "Rare Emerald Lantern Eel—worth triple rations by the fire!"',
        },
      ];
      const pick = rareSpecies[Math.floor(Math.random() * rareSpecies.length)];
      audioManager.playSfx('levelup');
      gameStore.catchFish(pick.fish, 0);
      gameStore.recordRareFish(pick.name);
      speaker = `★ Rare Catch at ${pondName}!`;
      body = `SPLASH! You reel in a rare ${pick.name}${rodNote}!\n\n(+${pick.fish} Fish! Total Fish: ${gameStore.ingredients.fish})\n\n${pick.line}`;
    } else if (isTreasureCatch) {
      // Sunken Treasure Catch (gear & supplies only — no coin)
      audioManager.playSfx('levelup');
      speaker = `✦ Sunken Treasure at ${pondName}!`;
      if (!gameStore.ownedEquipment.has('anglers_pearl_locket') && Math.random() < 0.45 + rareBonus * 0.2) {
        gameStore.grantEquipment('anglers_pearl_locket');
        body =
          `CLINK! Brent's hook snags a velvet-lined brass box resting on the pond bed${rodNote}—inside gleams the Angler's Pearl Locket!\n\n` +
          `★ New Trinket Unlocked: Angler's Pearl Locket (+2 DEF, +10 Max HP, +8 Max WP)!\nOpen the Party Menu (C) to equip it!`;
      } else {
        gameStore.stats.potions += 1;
        gameStore.emitHudUpdate();
        void gameStore.saveNow();
        body = `SPLASH! Your line hooks a wax-sealed Road Warden bottle bobbing in the reeds${rodNote}!\n\n(+1 Traveler's Cordial!)\n\nPath inspects the cork: "Still completely fresh—lucky cast, Cutlass!"`;
      }
    } else if (isJunkCatch) {
      // Funny / Flavorful Junk Catches!
      const junkCatches = [
        {
          item: 'Soggy Left Leather Boot',
          line: 'Brent shakes pondweed out of it: "Huh. Almost my size, too... if I only had a left foot." Path laughs: "Toss it back, Cutlass!"',
        },
        {
          item: 'Rusty Campfire Ladle',
          line: 'Path squints at the bent iron handle: "I think that\'s the ladle you dropped in the brook when we were twelve, Cutlass!"',
        },
        {
          item: 'Tangled Kelp Wig',
          line: 'A magnificent mop of dripping pondweed lands right atop Brent\'s hat. Path nearly drops his staff laughing: "Very regal, Lord Cutlass!"',
        },
        {
          item: 'Cracked Teacup Bearing House Llew\'s Crest',
          line: 'Brent snickers: "Even Pemberton\'s fancy porcelain ends up in the mud!"',
        },
        {
          item: 'Waterlogged Love Poem',
          line: 'Only one soggy line is legible: "My heart beats louder than a damp frog..." Path chuckles warmly: "Better luck next cast!"',
        },
      ];
      const junk = junkCatches[Math.floor(Math.random() * junkCatches.length)];
      audioManager.playSfx('click');
      speaker = `Odd Catch at ${pondName}...`;
      body = `PLOP! You tug hard—and haul up a ${junk.item}!\n\n${junk.line}`;
    } else {
      // Common Fish
      audioManager.playSfx('heal');
      gameStore.catchFish(1, 0);
      const count = gameStore.ingredients.fish ?? 0;
      const species = Math.random() < 0.5 ? 'Silver Brook Trout' : 'Mist-Scaled Perch';
      body = `SPLASH! A clean hook—you land a fresh ${species} from ${pondName}${rodNote}!\n\n(+1 Fish! Total Fish: ${count})\n\nBrent grins: "Not bad at all! Cook it at a campfire or sell it at Nick's wagon!"`;
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker,
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'brent',
      body,
      actions: [
        {
          label: 'Cast Line Again',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            this.time.delayedCall(80, () => this.startFishingMiniGame(pondName));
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
  }

  public openBriarhollowBountyBoard(feedback?: string, tab?: 'standard' | 'special'): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:open-bounty-board', {
      tab,
      feedback,
      onAcceptSpawn: (b: (typeof BRIARHOLLOW_BOUNTIES)[number]) => {
        if (b.spawnId) {
          this.spawnSingleSpecter(
            {
              id: b.spawnId,
              kind: b.enemyKind,
              x: b.x,
              y: b.y,
              patrolRadius: b.patrolRadius,
              patrolSpeed: b.patrolSpeed,
            },
            true
          );
        }
      },
      onClaimSparkles: (isSpecial: boolean, isGraveyard: boolean) => {
        if (isGraveyard || isSpecial) {
          audioManager.playGraveyardBountyFanfare();
          for (let i = 0; i < 18; i++) {
            const ang = (i / 18) * Math.PI * 2;
            const spark = this.add
              .image(this.player.x, this.player.y - 36, 'soft_glow')
              .setTint(
                isSpecial
                  ? i % 2 === 0
                    ? 0xffe28a
                    : 0xc99eff
                  : i % 2 === 0
                    ? 0xffe28a
                    : 0x8ef5c8
              )
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.38)
              .setDepth(this.player.y + 80);
            this.tweens.add({
              targets: spark,
              x: this.player.x + Math.cos(ang) * 96,
              y: this.player.y - 36 + Math.sin(ang) * 72 - 36,
              alpha: 0,
              scale: 0.08,
              duration: 850,
              ease: 'Quad.easeOut',
              onComplete: () => spark.destroy(),
            });
          }
        }
      },
    });
    return;
    const standardBounties = BRIARHOLLOW_BOUNTIES.filter((b) => b.tier !== 'special');
    const specialBounties = BRIARHOLLOW_BOUNTIES.filter((b) => b.tier === 'special');

    const countReady = (list: typeof BRIARHOLLOW_BOUNTIES) =>
      list.filter((b) => gameStore.slainBounties.has(b.id) && !gameStore.claimedBounties.has(b.id)).length;
    const countClaimed = (list: typeof BRIARHOLLOW_BOUNTIES) =>
      list.filter((b) => gameStore.claimedBounties.has(b.id)).length;

    const stdReady = countReady(standardBounties);
    const specialReady = countReady(specialBounties);
    const stdClaimed = countClaimed(standardBounties);
    const specialClaimed = countClaimed(specialBounties);

    const activeTab: 'standard' | 'special' =
      tab ?? (specialReady > 0 && stdReady === 0 ? 'special' : 'standard');
    const visibleBounties = activeTab === 'special' ? specialBounties : standardBounties;

    const lines = visibleBounties.map((b) => {
      const claimed = gameStore.claimedBounties.has(b.id);
      const slain = gameStore.slainBounties.has(b.id);
      const accepted = gameStore.acceptedBounties.has(b.id);
      const prog = gameStore.getBountyProgress(b.id);
      const tag = claimed
        ? '[CLAIMED ✓]'
        : slain
          ? '[READY TO CLAIM!]'
          : accepted
            ? prog.target > 1
              ? `[ACTIVE • ${prog.current}/${prog.target}]`
              : '[ACTIVE]'
            : '[AVAILABLE]';
      const lvNote = b.recommendedLevel ? ` • Lv. ${b.recommendedLevel}+` : '';
      return `${tag} ${b.title} (${b.region}${lvNote})\n${b.description}\nReward: ${b.rewardSummary}`;
    });

    const headerIntro =
      activeTab === 'special'
        ? `★ SPECIAL MONSTER HUNT CONTRACTS (${specialClaimed}/${specialBounties.length} Claimed)\nHigh-tier contracts for notorious monsters across the realm. Completing these hunts pays extra Coin, Dusk Marks, and rare crafting materials for the Alchemy Workbench.`
        : `STANDARD VILLAGE BOUNTIES (${stdClaimed}/${standardBounties.length} Claimed)\nWeathered parchment notices pinned beneath a brass lantern in the village square. Switch to Special Hunt Contracts below for high-tier monster hunts that reward extra coin and rare Alchemy Workbench materials.`;

    const body = (feedback ? `${feedback}\n\n` : '') + headerIntro + '\n\n' + lines.join('\n\n');

    const actions: DialoguePayload['actions'] = [];

    if (activeTab === 'standard') {
      actions.push({
        label: `★ Switch to Special Hunt Contracts (${specialClaimed}/${specialBounties.length}${specialReady > 0 ? ` • ${specialReady} Ready!` : ''})`,
        primary: specialReady > 0 && stdReady === 0,
        onClick: () => this.openBriarhollowBountyBoard(undefined, 'special'),
      });
    } else {
      actions.push({
        label: `← Back to Standard Bounties (${stdClaimed}/${standardBounties.length}${stdReady > 0 ? ` • ${stdReady} Ready!` : ''})`,
        primary: stdReady > 0 && specialReady === 0,
        onClick: () => this.openBriarhollowBountyBoard(undefined, 'standard'),
      });
    }

    for (const b of visibleBounties) {
      if (gameStore.claimedBounties.has(b.id)) continue;
      if (gameStore.slainBounties.has(b.id)) {
        actions.push({
          label: `Claim ${b.tier === 'special' ? 'Contract' : 'Bounty'}: ${b.title}`,
          primary: true,
          onClick: () => {
            const res = gameStore.claimBounty(b.id);
            if (res) {
              const isGraveyard = gameStore.isGraveyardBounty(b.id);
              const isSpecial = b.tier === 'special';
              if (isGraveyard || isSpecial) {
                audioManager.playGraveyardBountyFanfare();
                for (let i = 0; i < 18; i++) {
                  const ang = (i / 18) * Math.PI * 2;
                  const spark = this.add
                    .image(this.player.x, this.player.y - 36, 'soft_glow')
                    .setTint(
                      isSpecial
                        ? i % 2 === 0
                          ? 0xffe28a
                          : 0xc99eff
                        : i % 2 === 0
                          ? 0xffe28a
                          : 0x8ef5c8
                    )
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setScale(0.38)
                    .setDepth(this.player.y + 80);
                  this.tweens.add({
                    targets: spark,
                    x: this.player.x + Math.cos(ang) * 96,
                    y: this.player.y - 36 + Math.sin(ang) * 72 - 36,
                    alpha: 0,
                    scale: 0.08,
                    duration: 850,
                    ease: 'Quad.easeOut',
                    onComplete: () => spark.destroy(),
                  });
                }
              } else {
                audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
              }
              const prefix = isSpecial
                ? '★ Special Hunt Contract Complete! '
                : isGraveyard
                  ? '★ Moorland Graveyard Bounty Complete! '
                  : '';
              this.openBriarhollowBountyBoard(
                `${prefix}Reward Claimed for ${b.title}! Received: ${res.summary}${res.leveledUp ? ` (LEVEL UP! Lv. ${res.newLevel})` : ''}`,
                activeTab
              );
            }
          },
        });
      } else if (!gameStore.acceptedBounties.has(b.id)) {
        const lvSuffix = b.recommendedLevel ? ` • Lv. ${b.recommendedLevel}+` : '';
        actions.push({
          label: `Accept: ${b.title} (${b.region}${lvSuffix})`,
          onClick: () => {
            if (gameStore.acceptBounty(b.id)) {
              audioManager.playSfx('click');
              if (b.spawnId) {
                this.spawnSingleSpecter(
                  {
                    id: b.spawnId,
                    kind: b.enemyKind,
                    x: b.x,
                    y: b.y,
                    patrolRadius: b.patrolRadius,
                    patrolSpeed: b.patrolSpeed,
                  },
                  true
                );
              }
              const readyNow = gameStore.slainBounties.has(b.id);
              this.openBriarhollowBountyBoard(
                readyNow
                  ? `Contract Accepted & Already Complete: ${b.title}! Claim your reward below!`
                  : `Contract Accepted: ${b.title}! Track the quarry in ${b.region} and return to this board once complete.`,
                activeTab
              );
            }
          },
        });
      }
    }

    actions.push({
      label: 'Step Away from Board',
      primary: actions.length === 1,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker:
        activeTab === 'special'
          ? 'Town Bounty Board • Special Hunt Contracts'
          : 'Town Bounty Board • Village Notices',
      body,
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'brent',
      actions,
    } as DialoguePayload);
  }

  private openBriarhollowLibrary(bookId?: string, feedback?: string): void {
    audioManager.playSfx('click');
    const books: Record<string, { title: string; body: string }> = {
      veiled_remnants: {
        title: 'Chronicles of the Veiled Remnants',
        body:
          'From the Briarhollow Archives — Bound in Indigo Linen:\n\n' +
          '"Before the first kings raised cobbles across Teyrnas, there walked beings of mist and quiet starlight known as the Veiled Remnants. Neither ghost nor mortal, they sustain themselves on lingering echoes of strong emotion—courage, sorrow, devotion—taking only the faintest shimmer while leaving the memory whole.\n\n' +
          'Yet frightened villagers often mistake them for memory-thieves whenever a true Memory Plague sweeps the moors. In truth, a Veiled Remnant who unveils their starlight form does so at great peril, for their ancient radiance draws the gaze of every jealous hunter in the realm."',
      },
      hunters_history: {
        title: 'The Crimson Coat: History of the Hunters',
        body:
          'From the Briarhollow Archives — Sealed in Red Wax:\n\n' +
          '"The Order of Road Hunters was founded two centuries ago to keep the foggy highways between Teyrnas\'s hamlets open. Every novice earns a crimson coat—dyed bright so lost travelers can spot help through thick moor-mist—alongside a silver rapier and amber ward-chalk.\n\n' +
          'Because true magic has grown exceedingly rare across the realm—and is still deeply feared by villagers and noble houses alike—most townsfolk tolerate Hunter wards only as disciplined craft, while eyeing wandering spellcasters with suspicion.\n\n' +
          'In recent decades, proud noble houses such as House Llew turned monster-hunting into a contest of glory and coin, chasing high-value warrants rather than guarding the humble folk along the roads."',
      },
      the_unreturned: {
        title: 'The Unreturned: Ballad of the Chosen',
        body:
          'From the Briarhollow Archives — Pages Scorched at the Edges:\n\n' +
          '"A generation ago, when a creeping darkness first spilled across the high moors, a celebrated party of four chosen heroes marched north under golden banners to end it forever. They carried blessed steel, a healer\'s bell, a scholar\'s lantern, and unshakable vows.\n\n' +
          'They simply never returned. No messenger came back from the ridge, no victory bells ever rang, and the mist only grew heavier—leaving every village in Teyrnas to whisper that the Chosen lost their final battle, and that not a single soul among them survived."',
      },
      standing_stones: {
        title: 'Teyrnas & the Standing Stones',
        body:
          'From the Briarhollow Archives — Moss-Stained Folio:\n\n' +
          '"The rune-carved standing stones scattered across Teyrnas\'s open fields were not built as graves, but as anchors—holding back rifts of forgotten memory and restless specters. Whenever the stones hum beneath a full moon, travelers are advised to light a campfire, share warm food, and keep their wits close."',
      },
    };

    // Add all returned Lost Books to the readable library catalog!
    for (const lb of LOST_BOOKS) {
      if (gameStore.returnedBooks.has(lb.id)) {
        books[lb.id] = { title: lb.title, body: lb.body };
      }
    }

    if (bookId && books[bookId]) {
      const book = books[bookId];
      gameEvents.emit('ui:show-dialogue', {
        speaker: `Path Dunning • Reading "${book.title}"`,
        body: book.body,
        portrait: 'path',
        speakerTone: 'path',
        actions: [
          {
            label: 'Return to Library Shelves',
            primary: true,
            onClick: () => this.openBriarhollowLibrary(),
          },
          {
            label: 'Leave Library',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    const actions: DialoguePayload['actions'] = [];

    // Allow shelving any found lost books right at the library desk!
    for (const lb of LOST_BOOKS) {
      if (gameStore.foundBooks.has(lb.id) && !gameStore.returnedBooks.has(lb.id)) {
        actions.push({
          label: `Shelve Recovered Book: "${lb.title}" (+${lb.coinReward} Coin)`,
          primary: true,
          onClick: () => {
            const res = gameStore.returnLostBook(lb.id);
            if (res) {
              audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
              this.openBriarhollowLibrary(
                undefined,
                `Shelved "${res.title}" in Briarhollow Library! (+${res.coin} Coin, +${res.xp} XP)`
              );
            }
          },
        });
      }
    }

    actions.push(
      {
        label: 'Read: Chronicles of the Veiled Remnants',
        onClick: () => this.openBriarhollowLibrary('veiled_remnants'),
      },
      {
        label: 'Read: The Crimson Coat (Hunter History)',
        onClick: () => this.openBriarhollowLibrary('hunters_history'),
      },
      {
        label: 'Read: The Unreturned (The Chosen Heroes)',
        onClick: () => this.openBriarhollowLibrary('the_unreturned'),
      },
      {
        label: 'Read: Teyrnas & the Standing Stones',
        onClick: () => this.openBriarhollowLibrary('standing_stones'),
      }
    );

    for (const lb of LOST_BOOKS) {
      if (gameStore.returnedBooks.has(lb.id)) {
        actions.push({
          label: `Read Recovered: ${lb.title}`,
          onClick: () => this.openBriarhollowLibrary(lb.id),
        });
      }
    }

    actions.push({
      label: 'Step Back Outside',
      primary: actions.every((a) => !a.primary),
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const recoveredCount = gameStore.returnedBooks.size;
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Briarhollow Village Library',
      body:
        (feedback ? `${feedback}\n\n` : '') +
        `Warm tallow candles illuminate tall oak bookshelves smelling of old parchment and cedar. Four classic volumes—plus ${recoveredCount}/${LOST_BOOKS.length} recovered lost books—rest ready to read.\n\nWhich volume would you like to read?`,
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'neutral',
      actions,
    } as DialoguePayload);
  }

  public getWeatherMode(): WeatherMode {
    return this.weatherMode;
  }

  public setWeatherMode(mode: WeatherMode, immediate = false): void {
    this.weatherMode = mode;
    this.weatherTimer = 0;
    this.weatherHoldDuration = Phaser.Math.FloatBetween(42, 68);
    if (immediate) {
      this.weatherWeights = {
        mist: mode === 'rolling_mist' ? 1 : 0,
        rain: mode === 'sudden_rainfall' ? 1 : 0,
        fog: mode === 'eerie_fog' ? 1 : 0,
        storm: mode === 'thunderstorm' ? 1 : 0,
      };
    }
  }

  private ensureRainRippleTexture(): void {
    if (this.textures.exists('rain_ripple')) return;
    const canvasTex = this.textures.createCanvas('rain_ripple', 48, 28);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, 48, 28);
    ctx.strokeStyle = 'rgba(220, 236, 248, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(24, 14, 19, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(24, 14, 11, 4.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    canvasTex.refresh();
  }

  private spawnFogLayers(): void {
    for (let i = 0; i < 64; i++) {
      const fx = Phaser.Math.Between(0, WORLD_WIDTH);
      const fy = Phaser.Math.Between(WORLD_MIN_Y + 100, WORLD_HEIGHT - 100);
      const wisp = this.add.image(fx, fy, 'fog_wisp');
      wisp.setScale(Phaser.Math.FloatBetween(1.8, 3.8), Phaser.Math.FloatBetween(1.0, 1.85));
      const baseAlpha = Phaser.Math.FloatBetween(0.20, 0.42);
      wisp.setAlpha(baseAlpha);
      wisp.setDepth(7400);
      this.fogWisps.push({
        sprite: wisp,
        speed: Phaser.Math.FloatBetween(9, 24),
        baseY: fy,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        baseAlpha,
      });
    }

    // Screen-space drifting storybook fog veils framed along top/bottom/edge bands so center gameplay stays clear
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const veilSpecs: Array<{ yFrac: number; sx: number; sy: number; speed: number; alpha: number; band: 'top' | 'bottom' | 'edge' }> = [
      { yFrac: 0.08, sx: 4.2, sy: 1.75, speed: 14, alpha: 0.34, band: 'top' },
      { yFrac: 0.14, sx: 3.6, sy: 1.55, speed: -11, alpha: 0.30, band: 'top' },
      { yFrac: 0.88, sx: 4.5, sy: 1.9, speed: 18, alpha: 0.42, band: 'bottom' },
      { yFrac: 0.94, sx: 4.0, sy: 1.75, speed: -15, alpha: 0.38, band: 'bottom' },
      { yFrac: 0.34, sx: 3.1, sy: 1.45, speed: 10, alpha: 0.22, band: 'edge' },
      { yFrac: 0.68, sx: 3.4, sy: 1.55, speed: -12, alpha: 0.26, band: 'edge' },
      { yFrac: 0.50, sx: 3.8, sy: 1.65, speed: 8, alpha: 0.18, band: 'edge' },
      { yFrac: 0.82, sx: 3.9, sy: 1.65, speed: 13, alpha: 0.32, band: 'bottom' },
    ];
    for (let i = 0; i < veilSpecs.length; i++) {
      const spec = veilSpecs[i];
      const vx = ((i + 0.5) / veilSpecs.length) * viewW;
      const veil = this.add
        .image(vx, viewH * spec.yFrac, 'fog_wisp')
        .setScrollFactor(0)
        .setScale(spec.sx, spec.sy)
        .setAlpha(spec.alpha * 0.22)
        .setDepth(7450);
      this.weatherFogVeils.push({
        sprite: veil,
        speed: spec.speed,
        baseYFrac: spec.yFrac,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        baseAlpha: spec.alpha,
        band: spec.band,
      });
    }
  }

  private spawnRainStreaks(): void {
    this.ensureRainRippleTexture();
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const count = 76;
    for (let i = 0; i < count; i++) {
      const heavyOnly = i >= 36;
      const rx = Phaser.Math.FloatBetween(-40, w + 80);
      const ry = Phaser.Math.FloatBetween(-60, h + 40);
      const baseAlpha = heavyOnly
        ? Phaser.Math.FloatBetween(0.22, 0.40)
        : Phaser.Math.FloatBetween(0.18, 0.34);
      const streak = this.add
        .image(rx, ry, 'ink_rain_streak')
        .setScrollFactor(0)
        .setDepth(7520)
        .setScale(
          Phaser.Math.FloatBetween(0.65, heavyOnly ? 1.2 : 1.05),
          Phaser.Math.FloatBetween(0.8, heavyOnly ? 1.55 : 1.3)
        )
        .setAlpha(0)
        .setVisible(false);
      const baseSpeed = Phaser.Math.FloatBetween(270, 440);
      this.rainStreaks.push({
        sprite: streak,
        vx: -baseSpeed * 0.24,
        vy: baseSpeed,
        baseAlpha,
        baseSpeed,
        heavyOnly,
      });
    }
  }

  private makeCampfire(): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    // Camping is only permitted at designated roadside campfires (like the Crossroads Campfire beside the Quest Board)
    const nearby = ROADSIDE_CAMPFIRES.find(
      (spot) => Phaser.Math.Distance.Between(this.player.x, this.player.y, spot.x, spot.y) <= 130
    );
    if (nearby) {
      this.restAtRoadsideCampfire(nearby.x, nearby.y);
    }
  }

  private restAtRoadsideCampfire(spotX: number, spotY: number): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    audioManager.unlock();
    this.moveTarget = null;
    this.moveMarker.setVisible(false);
    this.triggerCampfireRestAndChat(spotX, spotY);
  }

  private triggerCampfireRestAndChat(toastX: number, toastY: number): void {
    // Restore full party HP, WP & +15% Resolve and play warm campfire audio + cozy camp music
    gameStore.restAtCampfire(15);
    this.cozyHearthMode = true;
    audioManager.playBgm('cozy_hearth');
    audioManager.playCampfire();
    audioManager.playSfx('heal');

    const toast = this.add
      .text(toastX, toastY - 125, 'Campfire Rest • Full HP, WP & +15% Resolve!', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#ffe6a3',
        stroke: '#2a180d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(2400);
    this.tweens.add({
      targets: toast,
      y: toast.y - 16,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: toast,
      y: toast.y - 36,
      alpha: 0,
      delay: 3000,
      duration: 850,
      ease: 'Quad.easeIn',
      onComplete: () => toast.destroy(),
    });

    this.openCampfireHubMenu();
  }

  private openDungeonEntrance(dun: DungeonDefinition): void {
    audioManager.playSfx('click');
    if (dun.id === 'reaver_sanctum' && !gameStore.quest.sullivanJoined) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: `${dun.name} • Sealed Sanctum`,
        portrait: 'duo',
        speakerTone: 'path',
        body:
          'Ancient violet wards pulse across the stone doorway of the Fog-Crowned Sanctum, repelling ordinary steel and chalk.\n\n' +
          'Path studies the humming glyphs with a frown: "Whatever sovereign wraith sleeps inside here is sealed behind twilight resonance, Cutlass. We should press on to the Standing Stones first—maybe we\'ll find someone who knows how to unseal it."',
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
      return;
    }

    const cleared = gameStore.clearedDungeons.has(dun.id);
    const statusLine = cleared
      ? 'Status: Cleared (You may still descend to explore the crypt chambers.)'
      : `Dungeon Quest: ${dun.questTitle}\n${dun.questDescription}\nReward: ${dun.rewardSummary}`;

    const partyAvgLv = gameStore.quest.sullivanJoined
      ? (gameStore.stats.level + gameStore.companion.level + gameStore.sullivan.level) / 3
      : (gameStore.stats.level + gameStore.companion.level) / 2;
    const dunProf = getDungeonLevelProfile(dun.id, partyAvgLv);
    const minLv = dunProf.minLv;
    const maxLv = dunProf.maxLv;
    const bossLv = dunProf.bossLv;
    const lvGap = maxLv - partyAvgLv;
    const threatLabel =
      lvGap >= 4
        ? 'Extreme (High Risk!)'
        : lvGap >= 2
          ? 'Dangerous'
          : lvGap >= 0
            ? 'Challenging'
            : 'Manageable';
    const threatLine = `Monster Threat: Lv. ${minLv}–${maxLv} (Boss: Lv. ${bossLv}) • ${threatLabel}`;

    gameEvents.emit('ui:show-dialogue', {
      speaker: `${dun.name} • ${dun.floors.length}-Floor Dungeon`,
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'brent',
      body:
        `Cold subterranean air drifts up from the mossy stairs beneath ${dun.region}.\n\n${threatLine}\n\n${statusLine}`,
      actions: [
        {
          label: `Descend into ${dun.name}`,
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            gameStore.playerPos = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
            this.cameras.main.fadeOut(220, 12, 15, 22);
            this.time.delayedCall(230, () => {
              this.scene.start('DungeonScene', { dungeonId: dun.id, floorIndex: 0 });
            });
          },
        },
        {
          label: 'Step Back',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private interactSecretBossRift(): void {
    audioManager.playSfx('click');
    if (gameStore.secretBossDefeated) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Quieted Rift of Memories',
        portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: 'sullivan',
        body:
          'Only warm golden fireflies linger above the mossy meadow of East Misty Overlook now. The severed memories freed from The Unremembered have drifted home across Teyrnas.',
        actions: [
          {
            label: 'Continue Journey',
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

    const sullivanLine = gameStore.quest.sullivanJoined
      ? '\n\nSullivan lowers his hood, voice hushed in awe: "Brent... Path... this is no single kinsman. It is a weeping convergence of every memory the Memory Plague tore loose over centuries—The Unremembered. If we quiet it, Teyrnas will truly heal."'
      : '\n\nPath grips his oak staff tightly: "Cutlass, I\'ve never felt an echo this heavy... It\'s woven out of hundreds of forgotten voices from the Memory Plague. Are we ready for a fight like this?"';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'East Misty Overlook • The Unremembered',
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'sullivan',
      body:
        'Deep within the easternmost paths of East Misty Overlook, a towering crowned silhouette woven from indigo mist and golden memory-shards hovers above a glowing rune ring.' +
        sullivanLine,
      actions: [
        {
          label: 'Challenge The Unremembered (Secret Boss)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            this.triggerBattle('the_unremembered', 'secret_boss_east_overlook');
          },
        },
        {
          label: 'Prepare First',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openCampfireHubMenu(): void {
    const ing = gameStore.ingredients;
    const buffLine = gameStore.activeMealBuff
      ? `\nActive Campfire Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft} battle${gameStore.activeMealBuff.battlesLeft === 1 ? '' : 's'} left)`
      : '';
    const duskLine = gameStore.crimsonDuskActive
      ? '\n\nCrimson Dusk hangs low over the road. You can bank the fire, pitch camp, and sleep until the red twilight passes.'
      : '';
    const body =
      'Warm oak embers push back the Teyrnas mist as the party recovers full HP, WP, and +15% Resolve around the stones.\n\n' +
      `Forage Satchel: Moonleaf Herbs ×${ing.moonleaf}  |  Lantern Mushrooms ×${ing.mushroom}  |  Wild Briarberries ×${ing.briarberry}` +
      buffLine +
      duskLine;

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
            gameStore.restAtShrine();
            this.exitCrimsonDusk(true);
            this.cameras.main.fadeIn(360, 240, 224, 196);
            const isLlewCamp = gameStore.isLlewPartyActive();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Campfire Shelter • Morning Mist Returns',
              portrait: isLlewCamp ? 'orion' : gameStore.quest.sullivanJoined ? 'trio' : 'path',
              speakerTone: isLlewCamp ? 'llew' : 'path',
              body:
                'The party sleeps safely beside the glowing embers while Crimson Dusk drifts away across the hills. By morning, the pale silver mist has returned, the roaming nightmares have vanished, and the roads are calm once more.\n\n' +
                (isLlewCamp
                  ? 'Orion stretches his broad shoulders and hefts his war axe: "Rested, warm, and out of that crimson fog—let\'s get back on the road, Pem!" (Full HP & WP Restored • Crimson Dusk Passed)'
                  : 'Path stretches beside his oak staff: "Rested, warm, and out of the red fog—let\'s keep moving, Cutlass!" (Full HP & WP Restored • Crimson Dusk Passed)'),
              actions: [
                {
                  label: 'Return to the Road',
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

    actions.push(
      {
        label: 'Cook a Campfire Meal',
        primary: !gameStore.crimsonDuskActive,
        onClick: () => {
          audioManager.playSfx('click');
          this.openCampfireCookingMenu();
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
          this.playNextCampfireStory();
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

    const isLlewCampHub = gameStore.isLlewPartyActive();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Roadside Campfire • Hearth & Kettle',
      body,
      portrait: isLlewCampHub ? 'pemberton' : gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: isLlewCampHub ? 'llew' : 'path',
      actions,
    } as DialoguePayload);
  }

  private playNextCampfireStory(): void {
    if (gameStore.isLlewPartyActive()) {
      const llewPool = gameStore.isPembertonAbsent()
        ? LLEW_NO_PEM_CAMPFIRE_CHATS
        : (() => {
            const llewVisitedBranwen =
              gameStore.seenStoryBeats.has('llew_visited_branwen_home') ||
              gameStore.seenStoryBeats.has('branwen_home_finch_hawke_talk') ||
              gameStore.seenStoryBeats.has('llew_story_finch_gadget_gifted');
            return LLEW_CAMPFIRE_CHATS.filter(
              (c) => c.id !== 'llew_campfire_vivienne_and_finch' || llewVisitedBranwen
            );
          })();
      const unseen = llewPool.find((c) => !gameStore.seenStoryBeats.has(c.id));
      const chat = unseen ?? llewPool[this.campfireChatIndex % Math.max(1, llewPool.length)];
      this.campfireChatIndex += 1;
      if (chat) {
        this.playStoryBeat(chat);
      }
      return;
    }
    if (gameStore.isMergedStoryActive()) {
      const mergedPool = MERGED_CAMPFIRE_CHATS;
      const unseen = mergedPool.find((c) => !gameStore.seenStoryBeats.has(c.id));
      const chat = unseen ?? mergedPool[this.campfireChatIndex % Math.max(1, mergedPool.length)];
      this.campfireChatIndex += 1;
      if (chat) {
        this.playStoryBeat(chat);
      }
      return;
    }
    const nickInParty = gameStore.isNickActiveInParty();
    const sullivanPresent = gameStore.quest.sullivanJoined && !nickInParty;
    const morwenInHandkerchief = sullivanPresent && gameStore.seenStoryBeats.has('morwen_northern_reunion_done');
    const isNickChat = (chat: (typeof CAMPFIRE_CHATS)[number]) => chat.id.startsWith('campfire_nick_');
    const isMorwenChat = (chat: (typeof CAMPFIRE_CHATS)[number]) => chat.id.startsWith('campfire_morwen_');
    const isTrioChat = (chat: (typeof CAMPFIRE_CHATS)[number]) =>
      !isNickChat(chat) && !isMorwenChat(chat) && (chat.openingPortrait === 'trio' || chat.openingSpeaker === 'sullivan');
    const nickChats = CAMPFIRE_CHATS.filter(isNickChat);
    const morwenChats = morwenInHandkerchief ? CAMPFIRE_CHATS.filter(isMorwenChat) : [];
    const duoChats = CAMPFIRE_CHATS.filter((c) => !isNickChat(c) && !isMorwenChat(c) && !isTrioChat(c));
    const trioChats = CAMPFIRE_CHATS.filter(isTrioChat);

    // Once Sullivan joins, prioritize key Sullivan lore beats first, then other trio chats, then duo chats
    const priorityIds = [
      'campfire_sullivan_sustenance',
      'campfire_patron_twist',
      'campfire_sullivan_truth',
      'campfire_sullivan_mystery',
      'campfire_stellmere_name',
    ];
    const orderedTrio = [
      ...priorityIds.map((id) => trioChats.find((c) => c.id === id)).filter((c): c is (typeof CAMPFIRE_CHATS)[number] => Boolean(c)),
      ...trioChats.filter((c) => !priorityIds.includes(c.id)),
    ];

    const heldForStoryFlow = new Set([
      'campfire_patron_twist',
      'campfire_sullivan_truth',
      'campfire_trio_after_the_mist',
    ]);
    const baseChats = nickInParty
      ? [...nickChats, ...duoChats]
      : sullivanPresent
        ? [...morwenChats, ...orderedTrio, ...duoChats]
        : duoChats;
    const availableChats = baseChats.filter(
      (c) => ENABLE_AMBIENT_STORY_POPUPS || !heldForStoryFlow.has(c.id)
    );
    if (availableChats.length === 0) return;

    // Show unseen campfire conversations first so every rest offers fresh variety
    const unseen = availableChats.find((c) => !gameStore.seenStoryBeats.has(c.id));
    const chat = unseen ?? availableChats[this.campfireChatIndex % availableChats.length];
    this.campfireChatIndex += 1;
    if (chat.id === 'campfire_stellmere_name') {
      gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
    }
    if (chat) {
      this.playStoryBeat(chat);
    }
  }

  private openCampfireCookingMenu(): void {
    const isLlew = gameStore.isLlewPartyActive();
    const ing = gameStore.ingredients;
    const recipeSummaryLines = CAMPFIRE_RECIPES.map((r) => {
      const costs: string[] = [];
      if (r.cost.moonleaf) costs.push(`${r.cost.moonleaf} Moonleaf`);
      if (r.cost.mushroom) costs.push(`${r.cost.mushroom} Mushroom`);
      if (r.cost.briarberry) costs.push(`${r.cost.briarberry} Briarberry`);
      const canMake = gameStore.canCookRecipe(r);
      return `${canMake ? '★' : '•'} ${r.name} (${costs.join(' + ')}) — ${r.buffSummary}`;
    }).join('\n');

    const body =
      `${isLlew ? 'Orion sets his heavy iron kettle over the crackling coals.' : 'Path sets an iron kettle over the crackling coals.'}\n` +
      `Satchel: Moonleaf ×${ing.moonleaf}  |  Lantern Mushrooms ×${ing.mushroom}  |  Briarberries ×${ing.briarberry}\n\n` +
      recipeSummaryLines;

    const actions: DialoguePayload['actions'] = [];
    for (const recipe of CAMPFIRE_RECIPES) {
      if (gameStore.canCookRecipe(recipe)) {
        actions.push({
          label: `Cook ${recipe.name}`,
          primary: actions.length === 0,
          onClick: () => {
            const cooked = gameStore.cookRecipe(recipe.id);
            if (!cooked) return;
            audioManager.playCampfire();
            audioManager.playSfx('levelup');

            const toast = this.add
              .text(this.player.x, this.player.y - 125, `Cooked ${cooked.name}! (+15% Resolve)`, {
                fontFamily: 'MedievalSharp, Georgia, serif',
                fontSize: '19px',
                color: '#ffe89c',
                stroke: '#2a180d',
                strokeThickness: 4,
              })
              .setOrigin(0.5, 0.5)
              .setDepth(2400);
            this.tweens.add({
              targets: toast,
              y: toast.y - 16,
              duration: 420,
              ease: 'Quad.easeOut',
            });
            this.tweens.add({
              targets: toast,
              y: toast.y - 36,
              alpha: 0,
              delay: 3000,
              duration: 850,
              ease: 'Quad.easeIn',
              onComplete: () => toast.destroy(),
            });

            gameEvents.emit('ui:show-dialogue', {
              speaker: isLlew ? `Orion's Campfire Cooking • ${cooked.name}` : `Campfire Cooking • ${cooked.name}`,
              body: isLlew
                ? `Orion grins as he ladles out three steaming bowls of ${cooked.name} for Pemberton, Hawke, and himself!\n\nBuff Active: ${cooked.buffSummary}\nParty Restored: Full HP, Full WP & +15% Resolve!`
                : `${cooked.reactionLine}\n\nBuff Active: ${cooked.buffSummary}\nParty Restored: Full HP, Full WP & +15% Resolve!`,
              portrait: isLlew ? 'orion' : gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: isLlew ? 'llew' : 'path',
              actions: [
                {
                  label: 'Share Stories by the Fire',
                  onClick: () => {
                    audioManager.playSfx('click');
                    this.playNextCampfireStory();
                  },
                },
                {
                  label: 'Back to the Road',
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

    if (actions.length === 0) {
      actions.push({
        label: 'Gather More Herbs, Mushrooms & Berries First',
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      });
    } else {
      actions.push({
        label: 'Back to Campfire',
        onClick: () => {
          audioManager.playSfx('click');
          this.openCampfireHubMenu();
        },
      });
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Campfire Kettle • Cook Foraged Ingredients',
      body,
      portrait: 'path',
      speakerTone: 'path',
      actions,
    } as DialoguePayload);
  }

  private openNickWagonMenu(statusNotice?: string, skipSullivanIntro = false): void {
    audioManager.unlock();
    if (
      !statusNotice &&
      !skipSullivanIntro &&
      !gameStore.seenStoryBeats.has('merchant_wagon_intro_cutscene')
    ) {
      gameStore.seenStoryBeats.add('merchant_wagon_intro_cutscene');
      void gameStore.saveNow();
      audioManager.playSfx('nick_laugh');
      gameEvents.emit('ui:play-cutscene', {
        panels: MERCHANT_INTRO_CUTSCENE_PANELS,
        finishLabel: 'Approach the Wagon',
        onComplete: () => {
          this.openNickWagonMenu();
        },
      });
      return;
    }
    if (!statusNotice && !skipSullivanIntro) {
      audioManager.playSfx('nick_laugh');
    }
    if (
      !statusNotice &&
      !skipSullivanIntro &&
      !gameStore.quest.easternGateUnlocked &&
      gameStore.isLlewBrothersQuestComplete() &&
      (gameStore.quest.deepInvestigationStage ?? 0) === 5
    ) {
      gameStore.quest.deepInvestigationStage = 6;
      gameStore.quest.manorUnlocked = true;
      gameStore.seenStoryBeats.add('nick_haunted_manor_lead');
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: "Brent & Nick • Deep Investigation",
        portrait: 'nick',
        speakerTone: 'brent',
        body:
          'Brent steps up beside the lantern-lit wagon and lowers his voice: "Nick, Archivist Maren back in Briarhollow said you know stories no book ever recorded. Do you know anything about the weeping spirit of a woman haunting the nearby hills?"\n\n' +
          'Nick\'s cheerful chuckle fades into a quiet, knowing hush beneath his tall felt brim. He glances north toward the misty ridge.\n\n' +
          '"Ah... that sorrowful lady in the fog. Aye, young Hunter—old roadfolk whisper that her grief never belonged to the open hills alone. Years back, tragedy struck the abandoned estate up on the northern ridge—the Haunted Manor. Folk swear the weeping spirit\'s ties reach straight back to those silent halls. If you\'re brave enough to look for answers, head north to the Haunted Manor and see what lingers there."\n\n' +
          '✦ Quest Updated: Deep Investigation — Investigate the Haunted Manor (unlocked & highlighted on your World Map).',
        actions: [
          {
            label: "We'll investigate the Haunted Manor.",
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
          {
            label: "Browse Nick's Wares First",
            onClick: () => {
              audioManager.playSfx('click');
              this.openNickWagonMenu(undefined, true);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }
    if (
      !statusNotice &&
      !skipSullivanIntro &&
      gameStore.quest.sullivanJoined &&
      !gameStore.seenStoryBeats.has('nick_recognizes_sullivan')
    ) {
      gameStore.seenStoryBeats.add('nick_recognizes_sullivan');
      gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
      void gameStore.saveNow();
      gameEvents.emit('ui:show-dialogue', {
        speaker: "Nick • Travelling Merchant",
        portrait: 'nick',
        speakerTone: 'sullivan',
        body:
          'Nick blinks twice beneath his tall felt brim, then breaks into an astonished grin as his gaze settles on Sullivan. He sweeps his broad hat slightly in a respectful road-bow.\n\n' +
          '"Well, blow me down and salt my oat-sacks... heh-heh! If it isn\'t young Lord Stellmere himself, walking the open highway again! I\'d know that quiet star-watcher\'s bearing anywhere—even beneath a traveler\'s cloak."\n\n' +
          'Sullivan stops short, his gaze narrowing with guarded intrigue as he steps a pace closer to the wagon: "Wait... how do you know who I am, peddler? House Stellmere fell long before anyone alive on these roads was born, and I have worn no family crest since that night. Who are you, really, to recognize my face on sight?"\n\n' +
          'Brent and Path exchange a curious glance as Nick lets out a low, mischievous chuckle behind his thick wool scarf, his weathered gaze glinting with something far older than his dusty coat: "Heh-heh... an old peddler walks a great many roads and keeps a longer memory than most, young lord. Let\'s just say some folk remember the houses that kept their winter lanterns lit—and the faces that walked beneath them. Don\'t fret—mum\'s the word on my wagon! Any friend of the crimson coat and oak staff gets my finest wares—step right up!"',
        actions: [
          {
            label: "Browse Nick's Wagon",
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              this.openNickWagonMenu(undefined, true);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (
      !statusNotice &&
      !skipSullivanIntro &&
      gameStore.quest.sullivanJoined &&
      gameStore.crimsonDuskActive &&
      !gameStore.seenStoryBeats.has('merchant_unfazed_by_transformation')
    ) {
      gameStore.seenStoryBeats.add('merchant_unfazed_by_transformation');
      void gameStore.saveNow();
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Travelling Merchant • Unfazed by the Glow',
        portrait: 'nick',
        speakerTone: 'sullivan',
        body:
          'The traveling merchant peers out from beneath his broad felt brim, lantern light dancing across the luminous runes and shimmering silhouette of the transformed companion. He does not flinch, gasp, or even set down his tin kettle.\n\n' +
          '"Heh-heh... chilly twilight tonight, eh, friends? Careful you don\'t singe my awning with those bright sigils—canvas costs twice what it used to! Want a hot draught before the air clears?"\n\n' +
          'The whole party freezes in stunned silence, blinking at the bundled peddler. The transformed companion lowers his glowing hands in genuine disbelief: "Wait... you aren\'t startled? Not even a little? Most folk bolt behind bolted doors the moment the dark hour changes me."\n\n' +
          'Brent stares wide-eyed while Path nearly drops his oak staff: "Hold on—he\'s literally radiating otherworldly starlight right in front of your wagon, and you\'re worried about your awning?!"\n\n' +
          'The merchant lets out a quiet, knowing chuckle behind his thick wool scarf, his voice steeped in decades of unspoken road-lore: "Heh-heh... walk these highways long enough, friends, and you see far stranger sights than a friend wearing his true starlight. A good heart stays a good heart whether it\'s wrapped in wool or moon-fire. Now step up—what can I fetch from the shelves?"',
        actions: [
          {
            label: 'Browse the Wagon (Still Astonished)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              this.openNickWagonMenu(undefined, true);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    const s = gameStore.stats;
    const ing = gameStore.ingredients;
    const mq = gameStore.getMerchantQuestStatus();
    const intro =
      statusNotice ??
      (gameStore.quest.sullivanJoined
        ? 'From beneath his tall felt hat and thick wool collar, Nick nods cheerfully toward the trio.\n\n' +
          '"Heh-heh... welcome back, young lord—and good to see you and your lively escorts still whole! Cordials for sore ribs, herbs for the kettle, coin for fresh trout, or an odd job if you want extra silver on the road!"'
        : 'From beneath a tall, slouching conical felt hat and a towering wool collar, the bundled merchant greets you with a muffled chuckle behind his thick scarf.\n\n' +
          '"Heh-heh... welcome to Nick\'s Wagon, travelers! Cordials for sore ribs, herbs for the kettle, coin for fresh trout or spare herbs, or an odd job if you want extra silver on the road!"');

    const questLine = mq
      ? `\nActive Odd Job: ${mq.template.title} (${mq.current}/${mq.target})${mq.ready ? ' — READY TO TURN IN!' : ''}`
      : '';

    const body =
      `${intro}\n\n` +
      `Purse: ${s.coin} Coin  |  Cordials: ${s.potions}  |  Moonleaf ×${ing.moonleaf}  |  Mushrooms ×${ing.mushroom}  |  Briarberries ×${ing.briarberry}  |  Trout ×${ing.fish ?? 0}${questLine}`;

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Nick • Travelling Merchant",
      body,
      portrait: 'nick',
      speakerTone: 'path',
      actions: [
        {
          label: mq
            ? mq.ready
              ? `Turn In Job: ${mq.template.title}!`
              : `Odd Job: ${mq.template.title} (${mq.current}/${mq.target})`
            : 'Ask for a Random Side Quest',
          primary: Boolean(mq?.ready),
          onClick: () => {
            audioManager.playSfx('click');
            this.openNickQuestMenu();
          },
        },
        {
          label: 'Browse Nick\'s Wares (Buy & Sell Shop)',
          primary: !mq?.ready,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:open-curio-shop', { mode: 'nick', initialTab: 'all' });
          },
        },
        {
          label: 'Sell Unneeded Items',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:open-curio-shop', { mode: 'nick', initialTab: 'sell' });
          },
        },
        {
          label: 'Chat with Nick (Hear an Odd Story)',
          onClick: () => {
            this.openNickStoryDialogue();
          },
        },
        {
          label: 'Return to the Road',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openNickQuestMenu(): void {
    const mq = gameStore.getMerchantQuestStatus();
    if (!mq) {
      const assigned = gameStore.assignRandomMerchantQuest();
      audioManager.playSfx('nick_laugh');
      gameEvents.emit('ui:show-dialogue', {
        speaker: `Nick's Odd Job • ${assigned.title}`,
        portrait: 'nick',
        speakerTone: 'path',
        body:
          `"Heh-heh! Always happy to put nimble boots to work, friends!"\n\n` +
          `Contract: ${assigned.description}\n` +
          `Reward: +${assigned.coinReward} Coin, +${assigned.xpReward} XP${assigned.potionReward ? `, +${assigned.potionReward} Draught` : ''}.\n\n` +
          `"Bring word back to my wagon when it's done!"`,
        actions: [
          {
            label: 'Back to Nick\'s Counter',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              this.openNickWagonMenu();
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (mq.ready) {
      const res = gameStore.completeMerchantQuest();
      if (res) {
        audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Odd Job Complete • ${res.title}`,
          portrait: 'nick',
          speakerTone: 'path',
          body:
            `"Heh-heh! Splendid work, travelers—faster than the old days, even!"\n\n` +
            `Received: +${res.coin} Coin, +${res.xp} XP Each${res.potions > 0 ? `, +${res.potions} Traveler's Cordial` : ''}${res.leveledUp ? ' (LEVEL UP!)' : ''}!`,
          actions: [
            {
              label: 'Take Another Random Side Quest',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                this.openNickQuestMenu();
              },
            },
            {
              label: 'Back to Nick\'s Counter',
              onClick: () => {
                audioManager.playSfx('click');
                this.openNickWagonMenu('"Always got another odd job whenever your purse feels light!"');
              },
            },
          ],
        } as DialoguePayload);
        return;
      }
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Nick's Odd Job • ${mq.template.title}`,
      portrait: 'nick',
      speakerTone: 'path',
      body:
        `"Still working on that little favor, eh?"\n\n` +
        `Task: ${mq.template.description}\n` +
        `Progress: ${mq.current}/${mq.target}\n` +
        `Reward: +${mq.template.coinReward} Coin, +${mq.template.xpReward} XP${mq.template.potionReward ? `, +${mq.template.potionReward} Draught` : ''}.`,
      actions: [
        {
          label: 'Swap for a Different Random Quest',
          onClick: () => {
            gameStore.assignRandomMerchantQuest();
            this.openNickQuestMenu();
          },
        },
        {
          label: 'Back to Nick\'s Counter',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.openNickWagonMenu();
          },
        },
      ],
    } as DialoguePayload);
  }

  private openNickBuyMenu(feedback?: string): void {
    const s = gameStore.stats;
    const ing = gameStore.ingredients;
    const lead =
      feedback ??
      'Nick taps a row of clinking glass bottles and tied herb bundles along the wooden tailgate.\n\n"Pick whatever keeps your boots moving, friend—all fresh off the mossy ridge!"';
    const body =
      `${lead}\n\n` +
      `Purse: ${s.coin} Coin  |  Cordials: ${s.potions}  |  Moonleaf ×${ing.moonleaf}  |  Mushrooms ×${ing.mushroom}  |  Briarberries ×${ing.briarberry}`;

    const actions: DialoguePayload['actions'] = [
      {
        label: `Buy Traveler's Cordial (18 Coin)`,
        primary: true,
        onClick: () => {
          if (gameStore.buyDraught(18)) {
            audioManager.playSfx('heal');
            this.openNickBuyMenu('"Heh-heh, wise choice! One corked Traveler\'s Cordial tucked right into your satchel."');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"Bit light on coin for a Cordial (needs 18 Coin), friend—check if you\'ve got spare herbs to sell!"');
          }
        },
      },
      {
        label: `Buy Revival Tonic (32 Coin — Revives Fallen Ally)`,
        onClick: () => {
          if (gameStore.buyRevivalTonic(32)) {
            audioManager.playSfx('heal');
            this.openNickBuyMenu('"Aha, prepared for the worst! One gleaming Revival Tonic tucked safely away—brings a fallen friend right back into the fight!"');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"Revival Tonics run 32 Coin, friend—rare tonic! Bring me a few extra coins and it\'s yours."');
          }
        },
      },
      {
        label: `Buy 2× Moonleaf Herbs (14 Coin)`,
        onClick: () => {
          if (gameStore.buyIngredient('moonleaf', 14, 2)) {
            audioManager.playSfx('heal');
            this.openNickBuyMenu('"Two crisp bundles of Moonleaf—picked before the fog could dampen \'em!"');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"Needs 14 Coin for two Moonleaf Herbs, friend."');
          }
        },
      },
      {
        label: `Buy 2× Lantern Mushrooms (14 Coin)`,
        onClick: () => {
          if (gameStore.buyIngredient('mushroom', 14, 2)) {
            audioManager.playSfx('heal');
            this.openNickBuyMenu('"Two honey-capped Lantern Mushrooms! Your healer friend will work wonders with those over a fire."');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"Needs 14 Coin for two Lantern Mushrooms, friend."');
          }
        },
      },
      {
        label: `Buy 2× Wild Briarberries (16 Coin)`,
        onClick: () => {
          if (gameStore.buyIngredient('briarberry', 16, 2)) {
            audioManager.playSfx('heal');
            this.openNickBuyMenu('"Sweet-tart Wild Briarberries—careful, they stain crimson coats even redder! Heh-heh!"');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"Needs 16 Coin for two Wild Briarberries, friend."');
          }
        },
      },
      {
        label: `Buy Campfire Feast Bundle: 1 of Each Herb (20 Coin)`,
        onClick: () => {
          if (gameStore.buyCampBundle(20)) {
            audioManager.playSfx('levelup');
            this.openNickBuyMenu('"A full kettle\'s worth—Moonleaf, Mushroom, and Briarberry! Tell Path to save me a bowl, heh-heh!"');
          } else {
            audioManager.playSfx('click');
            this.openNickBuyMenu('"The Campfire Feast Bundle runs 20 Coin, friend."');
          }
        },
      },
      {
        label: 'Back to Nick\'s Counter',
        onClick: () => {
          audioManager.playSfx('click');
          this.openNickWagonMenu('"Anything else catch your eye, or got spare items to offload?"');
        },
      },
    ];

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Nick's Wagon • Buy Supplies",
      body,
      portrait: 'nick',
      speakerTone: 'path',
      shopLayout: true,
      actions,
    } as DialoguePayload);
  }

  private openNickGearMenu(feedback?: string): void {
    const s = gameStore.stats;
    const lead =
      feedback ??
      'Nick unlatches a velvet-lined trunk behind his counter, revealing warded steel, quilted travel coats, and shimmering stat elixirs.\n\n"Equip new weapons and armor in the Party Menu (C), or drink one of my rare elixirs for a permanent boost to the whole party!"';
    const body = `${lead}\n\nPurse: ${s.coin} Coin`;

    const gearStock: Array<{ id: string; cost: number }> = [
      { id: 'crossroads_fencing_sabre', cost: 55 },
      { id: 'wardens_quilted_doublet', cost: 65 },
      { id: 'herbalists_yew_staff', cost: 85 },
      { id: 'briar_woven_mantle', cost: 105 },
      { id: 'moonlit_echo_band', cost: 125 },
      { id: 'silver_mail_hauberk', cost: 150 },
    ];

    const elixirStock: Array<{
      label: string;
      cost: number;
      boost: { atk?: number; def?: number; maxHp?: number; maxMp?: number };
      reply: string;
    }> = [
      {
        label: 'Elixir of Vitality (+8 Party Max HP) — 65 Coin',
        cost: 65,
        boost: { maxHp: 8 },
        reply: '"Down the hatch! Everyone\'s stamina just jumped permanently (+8 Party Max HP)!"',
      },
      {
        label: 'Elixir of Clarity (+6 Party Max WP) — 65 Coin',
        cost: 65,
        boost: { maxMp: 6 },
        reply: '"Cool as moonlit spring water—permanently deepens the whole party\'s spirit (+6 Party Max WP)!"',
      },
      {
        label: 'Tome of Crimson Steel (+2 Party ATK) — 80 Coin',
        cost: 80,
        boost: { atk: 2 },
        reply: '"Old guild dueling drills—permanently sharpens every strike (+2 Party ATK)!"',
      },
      {
        label: 'Tome of Iron Wards (+2 Party DEF) — 80 Coin',
        cost: 80,
        boost: { def: 2 },
        reply: '"Sturdy warding stances—permanently toughens the whole party (+2 Party DEF)!"',
      },
    ];

    const actions: DialoguePayload['actions'] = [];

    for (const entry of gearStock) {
      if (gameStore.ownedEquipment.has(entry.id)) continue;
      const def = EQUIPMENT_ITEMS.find((e) => e.id === entry.id);
      if (!def) continue;
      const isSullivanOnly = def.allowedMembers.length === 1 && def.allowedMembers[0] === 'sullivan';
      if (isSullivanOnly && !gameStore.quest.sullivanJoined) continue;
      actions.push({
        category: def.slot === 'weapon' ? 'Weapons' : 'Armor & Trinkets',
        label: `Buy ${def.name} — ${entry.cost} Coin`,
        onClick: () => {
          if (gameStore.buyEquipment(entry.id, entry.cost)) {
            audioManager.playSfx('levelup');
            this.openNickGearMenu(`"Fine choice! ${def.name} is tucked in your pack—equip it in the Party Menu (C)!"`);
          } else {
            audioManager.playSfx('click');
            this.openNickGearMenu(`"That ${def.name} runs ${entry.cost} Coin, friend."`);
          }
        },
      });
    }

    for (const el of elixirStock) {
      actions.push({
        category: 'Rare Elixirs & Tomes',
        label: `Buy ${el.label}`,
        onClick: () => {
          if (gameStore.buyStatElixir(el.cost, el.boost)) {
            audioManager.playSfx('levelup');
            this.openNickGearMenu(el.reply);
          } else {
            audioManager.playSfx('click');
            this.openNickGearMenu(`"You'll need ${el.cost} Coin for that rare stock, traveler."`);
          }
        },
      });
    }

    actions.push({
      label: "Back to Nick's Counter",
      primary: true,
      onClick: () => {
        audioManager.playSfx('click');
        this.openNickWagonMenu('"Anything else catch your eye, friends?"');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Nick's Wagon • Gear & Rare Elixirs",
      body,
      portrait: 'nick',
      speakerTone: 'path',
      shopLayout: true,
      actions,
    } as DialoguePayload);
  }

  private openNickSellMenu(feedback?: string): void {
    const s = gameStore.stats;
    const ing = gameStore.ingredients;
    const lead =
      feedback ??
      'Nick flips open a brass-clasped ledger and leans over the counter with a cheerful grin.\n\n"Got extra herbs, fish, draughts, or unequipped gear cluttering your pack? Equipped gear stays safely hidden—I\'ll pay fair road coin for the rest!"';
    const body =
      `${lead}\n\n` +
      `Purse: ${s.coin} Coin  •  Cordials: ${s.potions}  •  Herbs/Fish: ${ing.moonleaf + ing.mushroom + ing.briarberry + (ing.fish ?? 0)}`;

    const actions: DialoguePayload['actions'] = [];

    // 1. Consumables
    if (s.potions > 0) {
      actions.push({
        category: 'Consumables',
        label: `Traveler's Cordial (+9 Coin)  [×${s.potions}]`,
        onClick: () => {
          if (gameStore.sellDraught(9)) {
            audioManager.playSfx('click');
            this.openNickSellMenu('"Still corked tight! I\'ll give you 9 Coin for the spare vial."');
          }
        },
      });
    }

    // 2. Forage & Fish
    if (ing.moonleaf > 0) {
      actions.push({
        category: 'Forage & Fish',
        label: `Moonleaf Herb (+5 Coin)  [×${ing.moonleaf}]`,
        onClick: () => {
          if (gameStore.sellIngredient('moonleaf', 5)) {
            audioManager.playSfx('click');
            this.openNickSellMenu('"Lovely silvery leaf—here\'s 5 Coin straight to your purse!"');
          }
        },
      });
    }
    if (ing.mushroom > 0) {
      actions.push({
        category: 'Forage & Fish',
        label: `Lantern Mushroom (+5 Coin)  [×${ing.mushroom}]`,
        onClick: () => {
          if (gameStore.sellIngredient('mushroom', 5)) {
            audioManager.playSfx('click');
            this.openNickSellMenu('"Plump cap on that one—5 Coin for your trouble!"');
          }
        },
      });
    }
    if (ing.briarberry > 0) {
      actions.push({
        category: 'Forage & Fish',
        label: `Wild Briarberry (+6 Coin)  [×${ing.briarberry}]`,
        onClick: () => {
          if (gameStore.sellIngredient('briarberry', 6)) {
            audioManager.playSfx('click');
            this.openNickSellMenu('"Heh-heh, tart as winter rain! Here\'s 6 Coin."');
          }
        },
      });
    }
    if ((ing.fish ?? 0) > 0) {
      actions.push({
        category: 'Forage & Fish',
        label: `Brook Trout (+8 Coin)  [×${ing.fish}]`,
        onClick: () => {
          if (gameStore.sellIngredient('fish', 8)) {
            audioManager.playSfx('click');
            this.openNickSellMenu('"Fresh silver brook trout! That\'ll make a fine supper—8 Coin!"');
          }
        },
      });
    }

    // 3. Unequipped Gear & Relics (hide all currently equipped items so they don't clutter the list!)
    const unequippedGear = EQUIPMENT_ITEMS.filter((eq) => {
      if (!gameStore.ownedEquipment.has(eq.id)) return false;
      if (gameStore.isItemEquipped(eq.id)) return false;
      const isSullivanOnly = eq.allowedMembers.length === 1 && eq.allowedMembers[0] === 'sullivan';
      if (!gameStore.quest.sullivanJoined && isSullivanOnly) return false;
      return true;
    });

    const weapons = unequippedGear
      .filter((eq) => eq.slot === 'weapon' && !eq.isCursed)
      .sort((a, b) => a.name.localeCompare(b.name));
    const trinkets = unequippedGear
      .filter((eq) => eq.slot !== 'weapon' && !eq.isCursed)
      .sort((a, b) => a.name.localeCompare(b.name));
    const relics = unequippedGear
      .filter((eq) => Boolean(eq.isCursed))
      .sort((a, b) => a.name.localeCompare(b.name));

    const pushGearSellGroup = (category: string, items: typeof unequippedGear) => {
      for (const eq of items) {
        actions.push({
          category,
          label: `${eq.name} (+${eq.sellValue} Coin)`,
          onClick: () => {
            const res = gameStore.sellEquipment(eq.id);
            audioManager.playSfx('click');
            if (res.sold) {
              this.openNickSellMenu(`"Fine piece of craft—here's ${res.price} Coin for ${res.name}!"`);
            } else {
              this.openNickSellMenu(`"Can't buy ${res.name} right now (${res.reason ?? 'protected'})."`);
            }
          },
        });
      }
    };

    pushGearSellGroup('Gear • Weapons', weapons);
    pushGearSellGroup('Gear • Armor & Trinkets', trinkets);
    pushGearSellGroup('Relics', relics);

    if (actions.length === 0) {
      actions.push({
        label: 'Nothing Spare to Sell Right Now',
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          this.openNickWagonMenu('"Pack\'s already traveling light, eh? Come back after foraging the fields!"');
        },
      });
    } else {
      actions.push({
        label: "Back to Nick's Counter",
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          this.openNickWagonMenu('"Pleasure trading with you, travelers! Need anything else?"');
        },
      });
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Nick's Wagon • Sell Items",
      body,
      portrait: 'nick',
      speakerTone: 'path',
      shopLayout: true,
      actions,
    } as DialoguePayload);
  }

  private openNickStoryDialogue(): void {
    const morwenReunited = gameStore.seenStoryBeats.has('morwen_northern_reunion_done');
    const storyPool = morwenReunited ? [NICK_HEARTHGUARD_STORY, ...NICK_STORIES] : NICK_STORIES;
    if (storyPool.length === 0) return;
    audioManager.playSfx('nick_laugh');

    let story: { title: string; body: string };
    if (morwenReunited && !gameStore.seenStoryBeats.has('nick_told_hearthguard_story')) {
      gameStore.seenStoryBeats.add('nick_told_hearthguard_story');
      void gameStore.saveNow();
      story = NICK_HEARTHGUARD_STORY;
    } else {
      story = storyPool[this.nickStoryIndex % storyPool.length];
      this.nickStoryIndex += 1;
    }

    const hasSul = gameStore.quest.sullivanJoined;
    const isHearthguardStory = story === NICK_HEARTHGUARD_STORY;
    const isStellmereStory = story.title.includes('Stellmere');
    const body =
      story.body +
      (hasSul && isStellmereStory
        ? (() => {
            const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
            if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
            return firstStellmere
              ? '\n\nBeside the wagon wheel, Sullivan draws in a sudden, quiet breath—his composed expression giving way to genuine surprise: "...Stellmere. You still speak of House Stellmere out on these roads, Nick? I have gone so many years without hearing that name aloud that I had almost forgotten it."'
              : '\n\nBeside the wagon wheel, Sullivan listens in quiet, thoughtful silence before inclining his head toward the peddler: "You keep more of the old north alive in your stories than most scholars do, Nick. My parents would have liked knowing their lanterns weren\'t forgotten."';
          })()
        : '');

    if (isHearthguardStory) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: story.title,
        body,
        portrait: 'nick',
        speakerTone: 'path',
        actions: [
          {
            label: 'Continue (Morwen)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Morwen • From the Handkerchief',
                portrait: 'morwen',
                speakerTone: 'morwen',
                body:
                  'A gentle ripple of silver light shimmers in the lantern-lit air as Morwen\'s soft voice answers the old peddler.\n\n' +
                  '"It has been a very long time since anyone remembered the name of the Hearthguard, Nick... Thank you for keeping the truth of our oath alive."',
                actions: [
                  {
                    label: 'Hear Another Odd Story',
                    onClick: () => {
                      this.openNickStoryDialogue();
                    },
                  },
                  {
                    label: 'Back to Nick\'s Counter',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      this.openNickWagonMenu('"Heh-heh... plenty more tales where that came from! Need anything from the wagon?"');
                    },
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: story.title,
      body,
      portrait: 'nick',
      speakerTone: hasSul && isStellmereStory ? 'sullivan' : 'path',
      actions: [
        {
          label: 'Hear Another Odd Story',
          onClick: () => {
            this.openNickStoryDialogue();
          },
        },
        {
          label: 'Back to Nick\'s Counter',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.openNickWagonMenu('"Heh-heh... always got more stories where that came from! Care to trade?"');
          },
        },
      ],
    } as DialoguePayload);
  }

  private spawnGatherBurst(x: number, y: number, tint: number): void {
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.FloatBetween(24, 58);
      const star = this.add
        .image(x, y - 18, 'sparkle_star')
        .setDepth(2380)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(i % 2 === 0 ? 0xfffbe0 : tint)
        .setScale(Phaser.Math.FloatBetween(0.45, 0.85))
        .setAlpha(0.95);
      this.tweens.add({
        targets: star,
        x: x + Math.cos(ang) * dist,
        y: y - 18 + Math.sin(ang) * dist - 16,
        angle: Phaser.Math.Between(-90, 90),
        scale: 0.1,
        alpha: 0,
        duration: Phaser.Math.Between(420, 620),
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }

  private gatherForage(node: OverworldForageNode): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    audioManager.unlock();
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    if (!gameStore.gatherForageNode(node.id, node.ingredient, node.amount)) return;
    audioManager.playSfx('heal');

    const meta = INGREDIENT_META[node.ingredient];
    const burstTint =
      node.ingredient === 'moonleaf'
        ? 0xaef5cf
        : node.ingredient === 'mushroom'
          ? 0xffda7a
          : 0xf7a4cb;
    this.spawnGatherBurst(node.x, node.y, burstTint);

    const idx = this.forageVisuals.findIndex((f) => f.node.id === node.id);
    if (idx !== -1) {
      const fv = this.forageVisuals[idx];
      fv.sprite.destroy();
      fv.shadow.destroy();
      fv.halo.destroy();
      fv.glow.destroy();
      for (const sp of fv.sparkles) sp.sprite.destroy();
      fv.tag?.destroy();
      this.forageVisuals.splice(idx, 1);
    }
    this.interactives = this.interactives.filter((i) => i.id !== `forage_${node.id}`);

    const label = `+${node.amount} ${node.amount > 1 ? meta.plural : meta.name}`;
    const toast = this.add
      .text(node.x, node.y - 72, label, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: meta.color,
        stroke: '#2a180d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(Math.max(2400, node.y + 600));
    this.tweens.add({
      targets: toast,
      y: toast.y - 16,
      duration: 400,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: toast,
      y: toast.y - 36,
      alpha: 0,
      delay: 2200,
      duration: 800,
      ease: 'Quad.easeIn',
      onComplete: () => toast.destroy(),
    });
  }

  private spawnDiscoverySite(site: OverworldDiscovery): void {
    if (this.discoverySprites.has(site.id)) return;
    const alreadyOpenedCache = site.kind === 'cache' && gameStore.discoveredSites.has(site.id);
    const pos = site.kind === 'cache' ? this.findOffRoadGrassPosition(site.x, site.y) : { x: site.x, y: site.y };
    const scale =
      site.kind === 'ruins'
        ? 0.44
        : site.kind === 'shrine'
          ? 0.42
          : site.kind === 'lorestone'
            ? 0.44
            : 0.36;
    const shadowScaleX = site.kind === 'ruins' ? 1.55 : site.kind === 'cache' ? 1.05 : 0.9;
    const shadowScaleY = site.kind === 'ruins' ? 0.95 : 0.65;
    this.add.image(pos.x, pos.y - 2, 'ground_shadow').setScale(shadowScaleX, shadowScaleY).setDepth(pos.y - 2);
    const siteTex = alreadyOpenedCache ? 'props_cache_open' : site.textureKey;
    const siteSprite = this.add
      .image(pos.x, pos.y, siteTex)
      .setOrigin(0.5, 0.94)
      .setScale(scale)
      .setDepth(pos.y);
    this.discoverySprites.set(site.id, siteSprite);

    if (site.kind === 'shrine') {
      this.addLanternGlow(pos.x + 2, pos.y - 48);
    } else if (site.kind === 'lorestone' || site.requiresSullivanJoined) {
      const stoneGlow = this.add
        .image(pos.x, pos.y - (site.kind === 'cache' ? 28 : 54), 'memory_wisp')
        .setScale(site.kind === 'cache' ? 1.15 : 1.45)
        .setTint(0xb8ceff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.45)
        .setDepth(pos.y - 1);
      this.lanternGlows.push({ sprite: stoneGlow, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    }

    if (site.kind !== 'cache') {
      const tagOffsetY = site.kind === 'ruins' ? 150 : site.kind === 'lorestone' ? 124 : 112;
      this.addWorldTag(pos.x, pos.y - tagOffsetY, `${site.region} • ${site.name}`);
    }
    this.interactives.push({
      id: `discovery_${site.id}`,
      x: pos.x,
      y: pos.y,
      radius: site.kind === 'ruins' ? 84 : 68,
      label:
        site.kind === 'cache'
          ? alreadyOpenedCache
            ? `Inspect ${site.name} (Opened)`
            : `Open ${site.name}`
          : `Inspect ${site.name}`,
      onInteract: () => this.inspectDiscovery(site),
    });
  }

  private spawnSullivanExclusiveChests(): void {
    if (!gameStore.quest.sullivanJoined) return;
    for (const site of OVERWORLD_DISCOVERIES) {
      if (site.requiresSullivanJoined && !this.discoverySprites.has(site.id)) {
        this.spawnDiscoverySite(site);
      }
    }
  }

  private inspectDiscovery(site: OverworldDiscovery): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    if (site.requiresSullivanJoined && !gameStore.quest.sullivanJoined) return;
    audioManager.unlock();
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    const isFirst = gameStore.recordDiscovery(site.id, {
      fullRest: site.fullRest,
      maxHpBonus: site.maxHpBonus,
      maxMpBonus: site.maxMpBonus,
      atkBonus: site.atkBonus,
      defBonus: site.defBonus,
      xpBonus: site.xpBonus,
      coinBonus: site.coinBonus,
      potionBonus: site.potionBonus,
      ingredientBonus: site.ingredientBonus,
    });

    if (site.kind === 'cache') {
      const chestSprite = this.discoverySprites.get(site.id);
      if (chestSprite && chestSprite.texture.key !== 'props_cache_open') {
        chestSprite.setTexture('props_cache_open');
        if (isFirst) {
          this.tweens.add({
            targets: chestSprite,
            scaleX: 0.40,
            scaleY: 0.40,
            duration: 140,
            yoyo: true,
            ease: 'Back.easeOut',
          });
        }
      }
      const pt = this.interactives.find((item) => item.id === `discovery_${site.id}`);
      if (pt) {
        pt.label = `Inspect ${site.name} (Opened)`;
      }
    }

    if (site.fullRest) {
      audioManager.playSfx('heal');
    } else if (isFirst) {
      audioManager.playSfx('levelup');
    } else {
      audioManager.playSfx('click');
    }

    if (isFirst || site.fullRest) {
      const toastText = site.fullRest
        ? isFirst
          ? `${site.name} • Full Rest & Blessing!`
          : `${site.name} • Full HP & WP!`
        : `Discovered ${site.name}!`;
      const toast = this.add
        .text(site.x, site.y - 115, toastText, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '18px',
          color: '#ffe89c',
          stroke: '#2a180d',
          strokeThickness: 4,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(2400);
      this.tweens.add({
        targets: toast,
        y: toast.y - 16,
        duration: 420,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: toast,
        y: toast.y - 36,
        alpha: 0,
        delay: 2800,
        duration: 850,
        ease: 'Quad.easeIn',
        onComplete: () => toast.destroy(),
      });
    }

    let spellbookNote = '';
    if (
      !gameStore.isLlewPartyActive() &&
      site.id === 'cache_west_woods' &&
      !gameStore.recoveredSpellbooks.has('spellbook_sunbeam_hymnal')
    ) {
      gameStore.recoveredSpellbooks.add('spellbook_sunbeam_hymnal');
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      spellbookNote =
        '\n\n✦ Spellbook Discovered: Sunbeam Hymnal! Path learns the holy spell Sunbeam Smite (5 WP, +25% vs specters)!';
    }
    let grantedEqId: string | null = null;
    if (isFirst && gameStore.isLlewPartyActive() && (site.equipmentId || site.kind === 'cache')) {
      const llewGearId = gameStore.pickNextLlewTreasureGear();
      if (llewGearId) {
        const added = gameStore.grantEquipment(llewGearId);
        const eqDef = gameStore.getEquipmentDef(llewGearId);
        if (added && eqDef) {
          grantedEqId = llewGearId;
          const cmp = gameStore.describeEquipmentChestComparison(llewGearId);
          spellbookNote += `\n\n⚔ ${eqDef.name}${cmp.comparisonText ? `\n${cmp.comparisonText}` : ''}`;
        }
      }
    } else if (isFirst && site.equipmentId) {
      const added = gameStore.grantEquipment(site.equipmentId);
      const eqDef = gameStore.getEquipmentDef(site.equipmentId);
      if (added && eqDef) {
        grantedEqId = site.equipmentId;
        const cmp = gameStore.describeEquipmentChestComparison(site.equipmentId);
        spellbookNote += `\n\n⚔ ${eqDef.name}${cmp.comparisonText ? `\n${cmp.comparisonText}` : ''}`;
      }
    }
    if (isFirst && (site.kind === 'cache' || site.kind === 'ruins')) {
      const pool: Array<'brass_gears' | 'coiled_springs' | 'cut_lenses' | 'iron_rivets'> = [
        'brass_gears',
        'coiled_springs',
        'cut_lenses',
        'iron_rivets',
      ];
      const p1 = pool[Math.floor(Math.random() * pool.length)];
      const p2 = pool[Math.floor(Math.random() * pool.length)];
      const award: Record<string, number> = { [p1]: 1 };
      if (site.kind === 'cache' || Math.random() < 0.6) {
        award[p2] = (award[p2] ?? 0) + 1;
      }
      const sNotes = gameStore.addSalvage(award);
      if (sNotes.length > 0) {
        spellbookNote += `\n⚙ ${sNotes.join(', ')}`;
      }
    }

    const isLlewSite = gameStore.isLlewPartyActive();
    const siteSpeaker = gameStore.nextDiscoverySpeaker();
    const llewSpeaker: 'pemberton' | 'orion' | 'hawke' =
      siteSpeaker === 'sullivan' ? 'hawke' : siteSpeaker === 'path' ? 'orion' : 'pemberton';
    const isCache = site.kind === 'cache';
    const comment = isCache
      ? ''
      : isLlewSite
        ? llewSpeaker === 'pemberton'
          ? `Pemberton surveys ${site.name} with a sharp, aristocratic eye: "A worthwhile find in ${site.region}. House Llew leaves nothing of value behind for lesser hunters."`
          : llewSpeaker === 'orion'
            ? `Orion grins, resting his war axe across his broad shoulder: "Good eye, boys! Always pays to check every trail through ${site.region}."`
            : `Hawke inspects ${site.name} with a sly smirk: "Not bad at all—every scrap of coin, steel, and supplies we pick up in ${site.region} brings us one step closer to settling the score with Lord Greaves."`
        : siteSpeaker === 'sullivan'
          ? site.sullivanComment
          : siteSpeaker === 'path'
            ? site.pathComment
            : `Brent grins, resting a hand on his rapier hilt: "Now that's a proper road find—good thing we checked every corner of ${site.region}!"`;
    const body = isFirst
      ? isCache
        ? `Found: +${site.coin} Coin${site.potions ? `, +${site.potions} Cordial${site.potions > 1 ? 's' : ''}` : ''}${spellbookNote}`
        : `${site.discoveryText}${comment ? `\n\n${comment}` : ''}${spellbookNote}`
      : site.fullRest
        ? `${site.discoveryText}\n\nThe steady candlelight restores the party's full HP and WP.`
        : `${site.discoveryText}\n\nThe party has already gathered everything of value from this landmark.${spellbookNote}`;

    const equipActions = grantedEqId
      ? gameStore.describeEquipmentChestComparison(grantedEqId).equipOptions.map((opt) => ({
          label: opt.label,
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.equipItem(opt.member, grantedEqId!);
            gameEvents.emit('ui:close-dialogue');
          },
        }))
      : [];

    gameEvents.emit('ui:show-dialogue', {
      speaker: `${site.region} • ${site.name}`,
      body,
      portrait: isLlewSite ? llewSpeaker : siteSpeaker,
      speakerTone: isLlewSite ? 'llew' : siteSpeaker,
      actions: [
        ...equipActions,
        {
          label: 'Continue Exploring',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private collectOverworldRelic(relic: OverworldRelic): void {
    if (this.dialogueOpen || this.transitioningToBattle) return;
    audioManager.unlock();
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    const collected = gameStore.collectRelic(relic.id, {
      defBonus: relic.defBonus,
      atkBonus: relic.atkBonus,
      maxMpBonus: relic.maxMpBonus,
      coinBonus: relic.coinBonus,
      potionBonus: relic.potionBonus,
    });
    if (!collected) return;

    audioManager.playSfx('levelup');
    this.spawnGatherBurst(relic.x, relic.y, 0xffe488);

    // Remove visual & interactive entry from the map
    const idx = this.relicVisuals.findIndex((r) => r.relic.id === relic.id);
    if (idx !== -1) {
      const rv = this.relicVisuals[idx];
      rv.sprite.destroy();
      rv.shadow.destroy();
      rv.halo.destroy();
      rv.glow.destroy();
      for (const sp of rv.sparkles) sp.sprite.destroy();
      rv.tag?.destroy();
      this.relicVisuals.splice(idx, 1);
    }
    this.interactives = this.interactives.filter((i) => i.id !== `relic_${relic.id}`);

    const toast = this.add
      .text(relic.x, relic.y - 110, `Found ${relic.name}!`, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '19px',
        color: '#ffe89c',
        stroke: '#2a180d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(2400);
    this.tweens.add({
      targets: toast,
      y: toast.y - 16,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: toast,
      y: toast.y - 36,
      alpha: 0,
      delay: 2800,
      duration: 850,
      ease: 'Quad.easeIn',
      onComplete: () => toast.destroy(),
    });

    const relicSpeaker = gameStore.nextDiscoverySpeaker();
    const comment =
      relicSpeaker === 'sullivan'
        ? relic.sullivanComment
        : relicSpeaker === 'path'
          ? relic.pathComment
          : `Brent whistles softly, turning the ${relic.name} over in his gloved hand: "Now that's a real treasure—every bit of extra edge helps out on these misty roads!"`;
    gameEvents.emit('ui:show-dialogue', {
      speaker: `${relic.region} • ${relic.name}`,
      body: `${relic.discoveryText}\n\n${comment}`,
      portrait: relicSpeaker,
      speakerTone: relicSpeaker,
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
  }

  private confirmLlewDuel(brother: 'hawke' | 'orion' | 'pemberton', _displayName: string): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:close-dialogue');
    this.triggerBattle(brother, null);
  }

  private buildLlewRoadblockEncounter(): void {
    // Rival Hunters: The Llew Brothers remain visible on the roadbend until after they are defeated
    this.llewInterceptInProgress = false;
    const allLlewRoadblockDefeated =
      gameStore.quest.hawkeDefeated &&
      gameStore.quest.orionDefeated &&
      gameStore.quest.pembertonDefeated;
    const llewAnyDefeated =
      gameStore.quest.hawkeDefeated ||
      gameStore.quest.orionDefeated ||
      gameStore.quest.pembertonDefeated;
    const llewAlreadyRetreated = gameStore.seenStoryBeats.has('llew_roadblock_retreated');
    const llewConflictStarted = gameStore.seenStoryBeats.has('llew_brothers_clash') || llewAnyDefeated;
    if (!llewConflictStarted || gameStore.quest.llewAmbushCleared || llewAlreadyRetreated) {
      return;
    }
    if (!this.player || !this.player.active || !this.companion || !this.companion.active) {
      return;
    }

    const existingLoc = this.llewEncounterPos;
    const existingDist = existingLoc
      ? Phaser.Math.Distance.Between(this.player.x, this.player.y, existingLoc.x, existingLoc.y)
      : 0;
    const rawLocX =
      existingLoc && existingDist >= 170 ? existingLoc.x : Math.round(this.player.x + 195);
    const rawLocY =
      existingLoc && existingDist >= 170 ? existingLoc.y : Math.round(this.player.y - 4);
    const lLocX = Phaser.Math.Clamp(rawLocX, 180, WORLD_WIDTH - 220);
    const lLocBounds = getWorldBoundsAtX(lLocX);
    const lLoc = {
      x: lLocX,
      y: Phaser.Math.Clamp(rawLocY, lLocBounds.minY + 130, lLocBounds.maxY - 130),
    };
    this.llewEncounterPos = lLoc;

    const toBrothersX = lLoc.x - this.player.x;
    const toBrothersY = lLoc.y - this.player.y;
    const toBrothersLen = Math.hypot(toBrothersX, toBrothersY) || 1;
    const awayX = toBrothersX / toBrothersLen;
    const awayY = toBrothersY / toBrothersLen;

    // Orient and arrange the party cleanly facing the three rival brothers with zero overlap
    this.facingRight = awayX >= 0;
    this.playerFacing =
      Math.abs(awayX) >= Math.abs(awayY) ? (awayX >= 0 ? 'right' : 'left') : awayY >= 0 ? 'down' : 'up';
    this.applyCharacterFacing(
      this.player,
      true,
      this.playerFacing,
      false,
      0.36,
      false,
      Boolean(gameStore.mounted && this.brentMountSprite)
    );
    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);

    const compStandX = Phaser.Math.Clamp(
      Math.round(this.player.x - awayX * 66 + awayY * 24),
      100,
      WORLD_WIDTH - 100
    );
    const compStandBounds = getWorldBoundsAtX(compStandX);
    const compStandY = Phaser.Math.Clamp(
      Math.round(this.player.y - awayY * 66 - awayX * 24),
      compStandBounds.minY + 110,
      compStandBounds.maxY - 90
    );
    this.companion.setPosition(compStandX, compStandY).setDepth(compStandY);
    this.companionShadow.setPosition(compStandX, compStandY - 2).setDepth(compStandY - 1);
    this.applyCharacterFacing(this.companion, false, this.playerFacing, false, 0.37);
    this.pathTrail = [{ x: this.player.x, y: this.player.y }];

    if (this.sullivanSprite && this.sullivanShadow) {
      const sulStandX = Phaser.Math.Clamp(
        Math.round(this.player.x - awayX * 116 - awayY * 26),
        100,
        WORLD_WIDTH - 100
      );
      const sulStandBounds = getWorldBoundsAtX(sulStandX);
      const sulStandY = Phaser.Math.Clamp(
        Math.round(this.player.y - awayY * 116 + awayX * 26),
        sulStandBounds.minY + 110,
        sulStandBounds.maxY - 90
      );
      this.sullivanSprite.setPosition(sulStandX, sulStandY).setDepth(sulStandY);
      this.sullivanShadow.setPosition(sulStandX, sulStandY - 2).setDepth(sulStandY - 1);
      this.sullivanSprite.setFlipX(awayX < 0);
    }

    const facePlayerDx = this.player.x - lLoc.x;
    const facePlayerDy = this.player.y - lLoc.y;

    const pemShadow = this.add.image(lLoc.x, lLoc.y - 2, 'ground_shadow').setScale(0.75, 0.6).setDepth(lLoc.y - 1);
    const pemSprite = this.add.sprite(lLoc.x, lLoc.y, 'pemberton').setOrigin(0.5, 1).setScale(0.245).setDepth(lLoc.y);
    this.applyRivalBrotherPose(pemSprite, 'pemberton', facePlayerDx, facePlayerDy, false, 0.245);

    // Arrange Orion and Hawke cleanly behind/flanking Pemberton away from the party so nobody stands on top of anyone
    const orionOffX = Math.round(awayX * 58 + awayY * 66);
    const orionOffY = Math.round(awayY * 58 - awayX * 66);
    const orionX = lLoc.x + orionOffX;
    const orionY = lLoc.y + orionOffY;
    const orionShadow = this.add.image(orionX, orionY - 2, 'ground_shadow').setScale(0.9, 0.65).setDepth(orionY - 1);
    const orionSprite = this.add.sprite(orionX, orionY, 'orion').setOrigin(0.5, 1).setScale(0.275).setDepth(orionY);
    this.applyRivalBrotherPose(orionSprite, 'orion', facePlayerDx, facePlayerDy, false, 0.275);

    const hawkeOffX = Math.round(awayX * 50 - awayY * 66);
    const hawkeOffY = Math.round(awayY * 50 + awayX * 66);
    const hawkeX = lLoc.x + hawkeOffX;
    const hawkeY = lLoc.y + hawkeOffY;
    const hawkeShadow = this.add.image(hawkeX, hawkeY - 2, 'ground_shadow').setScale(0.58, 0.5).setDepth(hawkeY - 1);
    const hawkeSprite = this.add.sprite(hawkeX, hawkeY, 'hawke').setOrigin(0.5, 1).setScale(0.184).setDepth(hawkeY);
    this.applyRivalBrotherPose(hawkeSprite, 'hawke', facePlayerDx, facePlayerDy, false, 0.184);

    this.llewVisuals.push(pemShadow, pemSprite, orionShadow, orionSprite, hawkeShadow, hawkeSprite);

    if (allLlewRoadblockDefeated) {
      // After all three are defeated, play their snarky departure storybook cutscene, then walk away toward Briarhollow!
      gameStore.seenStoryBeats.add('llew_roadblock_retreated');
      this.notifyStoryEventTriggered(20);
      void gameStore.saveNow();
      const startWalkAway = () => {
        const townX = BRIARHOLLOW_CENTER.x;
        const townY = BRIARHOLLOW_CENTER.y;
        const toTownX = townX - lLoc.x;
        const toTownY = townY - lLoc.y;
        const toTownLen = Math.hypot(toTownX, toTownY) || 1;
        const dirX = toTownX / toTownLen;
        const dirY = toTownY / toTownLen;
        const leg1Dist = Math.min(260, toTownLen * 0.52);
        const leg2Dist = Math.min(540, toTownLen * 1.05);

        const trioPairs: Array<{
          key: 'pemberton' | 'orion' | 'hawke';
          scale: number;
          sprite: Phaser.GameObjects.Sprite;
          shadow: Phaser.GameObjects.Image;
          dx: number;
          dy: number;
          delay: number;
        }> = [
          { key: 'pemberton', scale: 0.245, sprite: pemSprite, shadow: pemShadow, dx: 0, dy: 0, delay: 160 },
          { key: 'orion', scale: 0.275, sprite: orionSprite, shadow: orionShadow, dx: orionOffX, dy: orionOffY, delay: 320 },
          { key: 'hawke', scale: 0.184, sprite: hawkeSprite, shadow: hawkeShadow, dx: hawkeOffX, dy: hawkeOffY, delay: 460 },
        ];
        for (const member of trioPairs) {
          const midX = lLoc.x + dirX * leg1Dist + member.dx;
          const midY = lLoc.y + dirY * leg1Dist + member.dy;
          const endX = lLoc.x + dirX * leg2Dist + member.dx;
          const endY = lLoc.y + dirY * leg2Dist + member.dy;
          // Leg 1: walk briskly up the road directly toward Briarhollow Village at full visibility
          this.tweens.add({
            targets: [member.sprite, member.shadow],
            x: midX,
            y: midY,
            duration: 1450,
            delay: member.delay,
            ease: 'Sine.easeInOut',
            onStart: () => {
              this.applyRivalBrotherPose(member.sprite, member.key, dirX, dirY, true, member.scale);
            },
            onUpdate: () => {
              member.sprite.setDepth(member.sprite.y);
              member.shadow.setDepth(member.shadow.y - 1);
            },
            onComplete: () => {
              // Leg 2: continue toward Briarhollow's outskirts while fading cleanly into the mist
              this.tweens.add({
                targets: [member.sprite, member.shadow],
                x: endX,
                y: endY,
                alpha: 0,
                duration: 1850,
                ease: 'Sine.easeIn',
                onUpdate: () => {
                  member.sprite.setDepth(member.sprite.y);
                  member.shadow.setDepth(member.shadow.y - 1);
                },
                onComplete: () => {
                  member.sprite.destroy();
                  member.shadow.destroy();
                },
              });
            },
          });
        }
      };

      this.time.delayedCall(260, () => {
        gameEvents.emit('ui:play-cutscene', {
          panels: LLEW_RETREAT_CUTSCENE_PANELS,
          finishLabel: 'Watch Them Leave',
          onComplete: () => {
            startWalkAway();
            if (
              !gameStore.quest.easternGateUnlocked &&
              !gameStore.quest.sullivanJoined &&
              (gameStore.quest.deepInvestigationStage ?? 0) === 0
            ) {
              this.time.delayedCall(1250, () => {
                if (!this.dialogueOpen && !this.transitioningToBattle) {
                  this.startDeepInvestigationQuest();
                }
              });
            }
          },
        });
      });
    } else {
      this.interactives.push({
        id: 'llew_brothers',
        x: lLoc.x,
        y: lLoc.y,
        radius: 92,
        label: 'Confront the Llew Brothers',
        onInteract: () => this.openLlewRoadblockDialogue(),
      });
    }
  }

  private applyRivalBrotherPose(
    sprite: Phaser.GameObjects.Sprite,
    key: 'pemberton' | 'pemberton_unarmed' | 'orion' | 'hawke' | 'hawke_unarmed',
    dx: number,
    dy: number,
    walking: boolean,
    baseScale: number
  ): void {
    if (!sprite || !sprite.active || !sprite.anims) return;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const animPrefix =
      key === 'hawke_unarmed'
        ? 'hawke-unarmed'
        : key === 'pemberton_unarmed'
          ? 'pemberton-unarmed'
          : key;
    const verticalScale =
      key === 'hawke' ? baseScale * 0.91 : key === 'hawke_unarmed' ? baseScale * 0.96 : baseScale;

    if (absY > absX) {
      const goingDown = dy >= 0;
      const animKey = goingDown ? `${animPrefix}-walk-down` : `${animPrefix}-walk-up`;
      const idleKey = goingDown ? `${key}_front` : `${key}_back`;
      sprite.setFlipX(false);
      sprite.setScale(verticalScale);
      if (walking && this.anims.exists(animKey)) {
        if (sprite.anims.currentAnim?.key !== animKey || !sprite.anims.isPlaying) {
          sprite.play(animKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        sprite.setTexture(this.textures.exists(idleKey) ? idleKey : key);
      }
      return;
    }

    // Horizontal facing: side walk animations natively face RIGHT; static base sprites natively face LEFT except pemberton_unarmed (faces RIGHT)
    const goingRight = dx >= 0;
    const animKey = `${animPrefix}-walk`;
    sprite.setScale(baseScale);
    if (walking && this.anims.exists(animKey)) {
      sprite.setFlipX(!goingRight);
      if (sprite.anims.currentAnim?.key !== animKey || !sprite.anims.isPlaying) {
        sprite.play(animKey);
      }
    } else {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      sprite.setTexture(key);
      sprite.setFlipX(key === 'pemberton_unarmed' ? !goingRight : goingRight);
    }
  }

  private isPointClearOfSolids(x: number, y: number, pad = 34): boolean {
    if (!isInsideWorldBounds(x, y, 120)) return false;
    for (const s of this.solidEllipses) {
      const dx = (x - s.x) / (s.rx + pad);
      const dy = (y - s.y) / (s.ry + pad);
      if (dx * dx + dy * dy < 1) return false;
    }
    return true;
  }

  private isSegmentClearOfSolids(x1: number, y1: number, x2: number, y2: number, pad = 34): boolean {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const py = y1 + (y2 - y1) * t;
      if (!this.isPointClearOfSolids(px, py, pad)) return false;
    }
    return true;
  }

  private ensureMorwenNorthernClueSpots(): void {
    const q = gameStore.quest;
    if (Array.isArray(q.morwenClueSpots) && q.morwenClueSpots.length === 5 && q.morwenReunionSpot) {
      return;
    }
    // Randomly scatter 5 unobstructed clue spots in the northern hills between Briarhollow Village and Haunted Manor
    const fallbackClues: Array<{ x: number; y: number }> = [
      { x: 16240, y: 840 },
      { x: 17560, y: 520 },
      { x: 16480, y: 90 },
      { x: 18180, y: -120 },
      { x: 16920, y: -420 },
    ];
    const picked: Array<{ x: number; y: number }> = [];
    const isSpotValid = (cx: number, cy: number, minSpacing: number): boolean => {
      if (!this.isPointClearOfSolids(cx, cy, 48)) return false;
      if (Math.hypot(cx - BRIARHOLLOW_CENTER.x, cy - BRIARHOLLOW_CENTER.y) < 1080) return false;
      if (Math.hypot(cx - HAUNTED_MANOR_CENTER.x, cy - HAUNTED_MANOR_CENTER.y) < 880) return false;
      for (const p of picked) {
        if (Math.hypot(cx - p.x, cy - p.y) < minSpacing) return false;
      }
      return true;
    };

    for (let i = 0; i < 5; i++) {
      let chosen: { x: number; y: number } | null = null;
      for (let attempt = 0; attempt < 90; attempt++) {
        const cx = Math.round(Phaser.Math.FloatBetween(15450, 18850));
        const cy = Math.round(Phaser.Math.FloatBetween(-660, 960));
        if (isSpotValid(cx, cy, 440)) {
          chosen = { x: cx, y: cy };
          break;
        }
      }
      picked.push(chosen ?? fallbackClues[i]);
    }

    // Pick one final clear reunion overlook spot in the upper northern hills
    let reunion: { x: number; y: number } = { x: 17260, y: -460 };
    for (let attempt = 0; attempt < 90; attempt++) {
      const rx = Math.round(Phaser.Math.FloatBetween(16050, 18450));
      const ry = Math.round(Phaser.Math.FloatBetween(-700, -140));
      if (isSpotValid(rx, ry, 380)) {
        reunion = { x: rx, y: ry };
        break;
      }
    }

    q.morwenClueSpots = picked;
    q.morwenReunionSpot = reunion;
    if (typeof q.morwenCluesFound !== 'number') {
      q.morwenCluesFound = 0;
    }
    void gameStore.saveNow();
  }

  private refreshActiveMorwenClueMarker(): void {
    for (const obj of this.morwenClueVisuals) {
      if (obj && obj.scene) obj.destroy();
    }
    this.morwenClueVisuals = [];
    this.interactives = this.interactives.filter(
      (pt) => pt.id !== 'morwen_northern_clue' && pt.id !== 'morwen_northern_reunion'
    );

    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;
    if (!q.sullivanJoined || !q.reaverSlain || !seen.has('home_hearth_morning_wake') || seen.has('morwen_northern_reunion_done')) {
      return;
    }

    this.ensureMorwenNorthernClueSpots();
    const found = Math.min(5, Math.max(0, q.morwenCluesFound ?? 0));

    if (found < 5) {
      const spot = q.morwenClueSpots![found];
      const glow = this.add
        .image(spot.x, spot.y - 16, 'soft_glow')
        .setTint(0xb6d0ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(2.1)
        .setAlpha(0.62)
        .setDepth(spot.y - 2);
      const ring = this.add
        .ellipse(spot.x, spot.y - 4, 62, 30, 0x8eb4ff, 0.22)
        .setStrokeStyle(2.5, 0xdceaff, 0.92)
        .setDepth(spot.y - 1);
      const core = this.add
        .circle(spot.x, spot.y - 18, 9, 0xe8f3ff, 0.94)
        .setStrokeStyle(2, 0x6f8fe8, 0.95)
        .setDepth(spot.y + 1);
      const badge = this.add
        .text(spot.x, spot.y - 68, `✦ Sign of Morwen (${found + 1}/5)`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '15px',
          color: '#eef5ff',
          backgroundColor: 'rgba(20, 26, 48, 0.84)',
          padding: { x: 10, y: 4 },
          stroke: '#0d1122',
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
        .setDepth(4350);

      this.tweens.add({
        targets: [glow, ring],
        alpha: { from: 0.38, to: 0.78 },
        scaleX: { from: 0.94, to: 1.08 },
        scaleY: { from: 0.94, to: 1.08 },
        duration: 1150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: [core, badge],
        y: '-=8',
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.morwenClueVisuals.push(glow, ring, core, badge);
      this.interactives.push({
        id: 'morwen_northern_clue',
        x: spot.x,
        y: spot.y,
        radius: 86,
        label: `Inspect Sign of Morwen (${found + 1}/5)`,
        onInteract: () => this.inspectActiveMorwenClue(found),
      });
      return;
    }

    // All 5 signs found: spawn Morwen's ghostly figure at the final northern hills reunion overlook
    const spot = q.morwenReunionSpot!;
    this.clearSpectersNear(spot.x, spot.y, 480);
    const aura = this.add
      .image(spot.x, spot.y - 60, 'soft_glow')
      .setTint(0xb8d4ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(3.1)
      .setAlpha(0.62)
      .setDepth(spot.y - 2);
    const ring = this.add
      .ellipse(spot.x, spot.y - 2, 76, 34, 0x9ec2ff, 0.22)
      .setStrokeStyle(2.5, 0xe4f0ff, 0.92)
      .setDepth(spot.y - 1);
    const shadow = this.add
      .image(spot.x, spot.y - 2, 'ground_shadow')
      .setScale(0.78, 0.54)
      .setAlpha(0.38)
      .setDepth(spot.y);
    const morwenSprite = this.add
      .image(spot.x, spot.y, 'morwen')
      .setOrigin(0.5, 1)
      .setScale(0.255)
      .setAlpha(0.92)
      .setDepth(spot.y + 4);
    const badge = this.add
      .text(spot.x, spot.y - 144, '✦ Morwen — Northern Overlook', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#eef5ff',
        backgroundColor: 'rgba(20, 26, 48, 0.86)',
        padding: { x: 10, y: 4 },
        stroke: '#0d1122',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4350);

    this.tweens.add({
      targets: morwenSprite,
      y: spot.y - 10,
      alpha: { from: 0.84, to: 0.98 },
      duration: 1650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: [aura, ring],
      alpha: { from: 0.36, to: 0.72 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: badge,
      y: spot.y - 194,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.morwenClueVisuals.push(aura, ring, shadow, morwenSprite, badge);
    this.interactives.push({
      id: 'morwen_northern_reunion',
      x: spot.x,
      y: spot.y,
      radius: 108,
      label: 'Approach Morwen',
      onInteract: () => this.triggerMorwenNorthernReunion(),
    });
  }

  private inspectActiveMorwenClue(clueIndex: number): void {
    const q = gameStore.quest;
    const current = Math.min(5, Math.max(0, q.morwenCluesFound ?? 0));
    if (clueIndex !== current || current >= 5) return;

    const spot = q.morwenClueSpots?.[clueIndex];
    if (spot) {
      this.spawnGatherBurst(spot.x, spot.y - 24, 0xc4dcff);
    }
    audioManager.playSfx('heal');
    this.notifyStoryEventTriggered(14);
    q.morwenCluesFound = current + 1;
    void gameStore.saveNow();

    const detail = MORWEN_CLUE_DETAILS[clueIndex] ?? MORWEN_CLUE_DETAILS[0];
    this.refreshActiveMorwenClueMarker();
    gameStore.emitHudUpdate();

    gameEvents.emit('ui:show-dialogue', {
      speaker: detail.speaker,
      portrait: detail.portrait,
      speakerTone: detail.tone,
      body: detail.body,
      actions: [
        {
          label: current + 1 >= 5 ? 'Follow the Final Echo' : `Follow the Next Sign (${current + 1}/5)`,
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private triggerMorwenNorthernReunion(): void {
    if (gameStore.seenStoryBeats.has('morwen_northern_reunion_done')) return;
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    const reunionSpot = gameStore.quest.morwenReunionSpot;
    if (reunionSpot) {
      this.clearSpectersNear(reunionSpot.x, reunionSpot.y, 480);
    }
    gameStore.seenStoryBeats.add('morwen_northern_reunion_done');
    void gameStore.saveNow();
    this.notifyStoryEventTriggered(35);
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;
    audioManager.playBgm('sullivan');

    gameEvents.emit('ui:play-cutscene', {
      panels: MORWEN_REUNION_CUTSCENE_PANELS,
      finishLabel: 'Speak with Morwen',
      onComplete: () => {
        gameStore.emitHudUpdate();

        // Post-reunion chat between Sullivan and Morwen (keep Morwen's overworld sprite visible until she weaves into the handkerchief)
        this.time.delayedCall(220, () => {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Morwen • Northern Hills Overlook',
            portrait: 'morwen',
            speakerTone: 'morwen',
            body:
              'Morwen\'s translucent form shimmers gently in the hillside breeze, her voice arriving like soft wind-chimes across the mist.\n\n' +
              '"Sullivan... for so many seasons I feared the fog had swallowed every road between us. Seeing you standing here—whole, and no longer walking alone—is more warmth than this old lantern could ever hold."',
            actions: [
              {
                label: 'Continue (Sullivan)',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Sullivan • Northern Hills Overlook',
                    portrait: 'sullivan',
                    speakerTone: 'sullivan',
                    body:
                      'Sullivan gazes earnestly at Morwen, his voice steady with quiet resolve despite the sorrow in his eyes.\n\n' +
                      '"Listen to me, Morwen—I promise I will return for you. I am not leaving you behind in the Hollowing. I am searching for a way to restore both you and my family, no matter how far the road leads."',
                    actions: [
                      {
                        label: 'Continue (Morwen)',
                        primary: true,
                        onClick: () => {
                          audioManager.playSfx('click');
                          gameEvents.emit('ui:show-dialogue', {
                            speaker: 'Morwen • Morwen\'s Handkerchief',
                            portrait: 'morwen',
                            speakerTone: 'morwen',
                            body:
                              'Morwen shakes her head gently, a luminous, tender resolve shining in her pale eyes as she draws forth the silver-embroidered handkerchief Brent returned to her.\n\n' +
                              '"No, Sullivan—I do not want to be parted from you again. Not for another season, not for another mile. My form is too faint to walk the roads beside you... so let me travel with you inside this."',
                            actions: [
                              {
                                label: 'Continue (Sullivan)',
                                primary: true,
                                onClick: () => {
                                  audioManager.playSfx('heal');
                                  const spot = gameStore.quest.morwenReunionSpot;
                                  if (spot) {
                                    this.spawnGatherBurst(spot.x, spot.y - 36, 0xcce0ff);
                                  }
                                  this.refreshActiveMorwenClueMarker();
                                  gameEvents.emit('ui:show-dialogue', {
                                    speaker: 'Sullivan • Morwen\'s Handkerchief',
                                    portrait: 'sullivan',
                                    speakerTone: 'sullivan',
                                    body:
                                      'With a soft chime of silver starlight, Morwen\'s ghostly form unravels into luminous threads and weaves itself gently into the embroidered linen, settling softly onto the heather. Sullivan kneels and lifts Morwen\'s Handkerchief with reverent care, feeling her warm, quiet awareness resting safely within the cloth as he tucks it over his heart.\n\n' +
                                      '"I have you, Morwen," Sullivan whispers softly, rising to rejoin Brent and Path. "Wherever this road leads next, we walk it together."\n\n' +
                                      '✦ Key Item Added to Sullivan\'s Character Sheet (Party Menu [C]): Morwen\'s Handkerchief — Bound with Morwen\'s awareness (cannot be equipped, sold, or stolen).',
                                    actions: [
                                      {
                                        label: 'Continue (Brent Branwen)',
                                        primary: true,
                                        onClick: () => {
                                          audioManager.playSfx('click');
                                          gameEvents.emit('ui:show-dialogue', {
                                            speaker: 'Brent Branwen • Northern Hills Overlook',
                                            portrait: 'brent',
                                            speakerTone: 'brent',
                                            body:
                                              'Brent lets out a bright, heartfelt laugh and steps forward beside Path, beaming warmly at Sullivan as the silver mist settles over the heather.\n\n' +
                                              '"That was worth every mile on this road! I am truly glad the two of you are finally back together, Sullivan—after everything you endured to keep Morwen safe, seeing you reunited at last means the world to us."\n\n' +
                                              'Brent glances south down the hillside toward the lantern-lit roofs in the distance, his expression turning earnest as a Hunter sizing up the next trail.\n\n' +
                                              '"Come on—let\'s head back to Briarhollow Village together. Once we\'re back in town, we can catch our breath and consider what our next step should be in figuring out the source of the Crimson Dusk."\n\n' +
                                              '✦ Story Quest Updated: Signs of Morwen — Return to Briarhollow Village (highlighted on the World Map and compass).',
                                            actions: [
                                              {
                                                label: 'Head Back to Briarhollow Village',
                                                primary: true,
                                                onClick: () => {
                                                  audioManager.playSfx('click');
                                                  audioManager.playBgm('explore');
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
                        },
                      },
                    ],
                  } as DialoguePayload);
                },
              },
            ],
          } as DialoguePayload);
        });
      },
    });
  }

  private triggerHomeAndHearthTownApproachDialogue(): void {
    if (gameStore.seenStoryBeats.has('home_hearth_town_approach')) return;
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    gameStore.seenStoryBeats.add('home_hearth_town_approach');
    void gameStore.saveNow();
    this.notifyStoryEventTriggered(28);
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Sullivan • Approaching Briarhollow',
      portrait: 'sullivan',
      speakerTone: 'sullivan',
      body:
        'As the eastern road curves closer to Briarhollow\'s lantern-lit roofs, Sullivan slows his stride and draws his cloak tighter across his shoulders.\n\n' +
        '"Brent... Path," Sullivan says quietly, glancing toward the village square ahead. "Are both of you truly certain about walking straight into Briarhollow with me? If the townsfolk recognize my face—or worse, sense what I really am beneath this veil—I do not want panic or steel turned on us at the gate."',
      actions: [
        {
          label: 'Continue (Path)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Path • Approaching Briarhollow',
              portrait: 'path',
              speakerTone: 'path',
              body:
                'Path steps up beside Sullivan with a gentle, reassuring smile, resting a hand over his oak staff.\n\n' +
                '"The folk here only know rumors in the fog, Sullivan. They don\'t know the friend who stood beside Brent and me in the Sanctum. Nobody is walking into that square alone."',
              actions: [
                {
                  label: 'Continue (Brent Branwen)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Brent Branwen • Approaching Briarhollow',
                      portrait: 'brent',
                      speakerTone: 'brent',
                      body:
                        'Brent glances back over his shoulder with steady confidence, tapping the pommel of his rapier.\n\n' +
                        '"Trust me on this, Sullivan—let me handle anyone in Briarhollow who looks twice. If a single soul gives us trouble, they\'ll have to get past a Branwen first. Come on—there\'s a warm hearth waiting ahead for all three of us."',
                      actions: [
                        {
                          label: 'Continue Toward Briarhollow',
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
  }

  private startHomeAndHearthHawkeGreeting(): void {
    if (this.hawkeTownGreetingInProgress || gameStore.seenStoryBeats.has('home_hearth_hawke_greeting')) return;
    if (gameStore.mounted) {
      this.dismountHorses(false, true);
    }
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    this.hawkeTownGreetingInProgress = true;
    this.storyEventSequenceActive = true;
    this.notifyStoryEventTriggered(30);
    gameStore.seenStoryBeats.add('home_hearth_hawke_greeting');
    void gameStore.saveNow();
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;

    for (const v of this.hawkeGreetingVisuals) {
      if (v && v.scene) v.destroy();
    }
    this.hawkeGreetingVisuals = [];

    // Find a completely unobstructed spawn & stop path for unarmed Hawke from ANY village entry edge
    const baseAngle = Math.atan2(BRIARHOLLOW_CENTER.y - this.player.y, BRIARHOLLOW_CENTER.x - this.player.x);
    const angleOffsetsDeg = [0, 22, -22, 45, -45, 72, -72, 105, -105, 140, -140, 180];
    const distPairs: Array<{ spawn: number; stop: number }> = [
      { spawn: 265, stop: 108 },
      { spawn: 215, stop: 102 },
      { spawn: 175, stop: 94 },
    ];

    let startX = this.player.x + Math.cos(baseAngle) * 240;
    let startY = this.player.y + Math.sin(baseAngle) * 240;
    let stopX = this.player.x + Math.cos(baseAngle) * 108;
    let stopY = this.player.y + Math.sin(baseAngle) * 108;
    let foundClear = false;

    for (const pair of distPairs) {
      for (const deg of angleOffsetsDeg) {
        const ang = baseAngle + Phaser.Math.DegToRad(deg);
        const sx = Math.round(this.player.x + Math.cos(ang) * pair.spawn);
        const sy = Math.round(this.player.y + Math.sin(ang) * pair.spawn);
        const ex = Math.round(this.player.x + Math.cos(ang) * pair.stop);
        const ey = Math.round(this.player.y + Math.sin(ang) * pair.stop);
        if (this.isSegmentClearOfSolids(sx, sy, ex, ey, 36)) {
          startX = sx;
          startY = sy;
          stopX = ex;
          stopY = ey;
          foundClear = true;
          break;
        }
      }
      if (foundClear) break;
    }

    const toHawkeX = stopX - this.player.x;
    const toHawkeY = stopY - this.player.y;
    this.facingRight = toHawkeX >= 0;
    this.playerFacing =
      Math.abs(toHawkeX) >= Math.abs(toHawkeY)
        ? toHawkeX >= 0
          ? 'right'
          : 'left'
        : toHawkeY >= 0
          ? 'down'
          : 'up';
    this.applyCharacterFacing(
      this.player,
      true,
      this.playerFacing,
      false,
      0.36,
      false,
      Boolean(gameStore.mounted && this.brentMountSprite)
    );

    const hawkeScale = 0.184;
    const walkDx = stopX - startX;
    const walkDy = stopY - startY;

    const shadow = this.add
      .image(startX, startY - 2, 'ground_shadow')
      .setScale(0.58, 0.5)
      .setAlpha(0)
      .setDepth(startY - 1);
    const hawkeSprite = this.add
      .sprite(startX, startY, 'hawke_unarmed')
      .setOrigin(0.5, 1)
      .setScale(hawkeScale)
      .setAlpha(0)
      .setDepth(startY);
    this.applyRivalBrotherPose(hawkeSprite, 'hawke_unarmed', walkDx, walkDy, true, hawkeScale);
    this.hawkeGreetingVisuals.push(shadow, hawkeSprite);

    this.tweens.add({
      targets: [hawkeSprite, shadow],
      alpha: 1,
      duration: 240,
      ease: 'Quad.easeOut',
    });

    const walkOutAndFinish = (): void => {
      gameEvents.emit('ui:close-dialogue');
      this.dialogueOpen = true;

      // Pick a clear departure path away from the party
      const awayAngle = Math.atan2(stopY - this.player.y, stopX - this.player.x);
      let leaveX = stopX + Math.cos(awayAngle) * 240;
      let leaveY = stopY + Math.sin(awayAngle) * 240;
      for (const deg of [0, 30, -30, 60, -60, 95, -95, 135, -135]) {
        const ang = awayAngle + Phaser.Math.DegToRad(deg);
        const tx = Math.round(stopX + Math.cos(ang) * 240);
        const ty = Math.round(stopY + Math.sin(ang) * 240);
        if (this.isSegmentClearOfSolids(stopX, stopY, tx, ty, 32)) {
          leaveX = tx;
          leaveY = ty;
          break;
        }
      }

      const leaveDx = leaveX - hawkeSprite.x;
      const leaveDy = leaveY - hawkeSprite.y;
      this.applyRivalBrotherPose(hawkeSprite, 'hawke_unarmed', leaveDx, leaveDy, true, hawkeScale);

      this.tweens.add({
        targets: [hawkeSprite, shadow],
        x: leaveX,
        y: leaveY,
        duration: 950,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          hawkeSprite.setDepth(hawkeSprite.y);
          shadow.setPosition(hawkeSprite.x, hawkeSprite.y - 2).setDepth(hawkeSprite.y - 1);
        },
        onComplete: () => {
          this.tweens.add({
            targets: [hawkeSprite, shadow],
            alpha: 0,
            duration: 260,
            onComplete: () => {
              for (const v of this.hawkeGreetingVisuals) {
                if (v && v.scene) v.destroy();
              }
              this.hawkeGreetingVisuals = [];
              this.hawkeTownGreetingInProgress = false;
              this.storyEventSequenceActive = false;

              // Post-departure beat: Path suggests heading to Briarhollow Inn to rest
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Path • Briarhollow Village',
                portrait: 'path',
                speakerTone: 'path',
                body:
                  'As Hawke disappears down the village lane, Path lets out a warm, relieved breath and glances toward the glowing windows of Briarhollow Inn.\n\n' +
                  '"Well, that went far better than expected! Come on, Brent—Sullivan—let\'s head over to Briarhollow Inn for a hot meal and a proper rest by the hearth."',
                actions: [
                  {
                    label: 'Continue (Sullivan)',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Sullivan • Briarhollow Village',
                        portrait: 'sullivan',
                        speakerTone: 'sullivan',
                        body:
                          'Sullivan looks toward the warm lantern light of the inn, the tension easing from his shoulders at last.\n\n' +
                          '"A quiet hearth without a mob at the door... I have not known such peace in a long time. Lead the way, my friends."',
                        actions: [
                          {
                            label: 'Head to Briarhollow Inn',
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
          });
        },
      });
    };

    const showHawkeGreetingSequence = (): void => {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hawke Llew • Briarhollow Entrance',
        portrait: 'hawke',
        speakerTone: 'llew',
        body:
          'Hawke steps out from the village lane without his broadsword, raising both empty hands before gesturing the trio slightly aside from the square.\n\n' +
          '"Easy, Branwen—no blades today. Pemberton and Orion aren\'t with me. I saw the three of you coming and wanted a private word before you walk further into town."',
        actions: [
          {
            label: 'Continue (Hawke Llew)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Hawke Llew • Private Word',
                portrait: 'hawke',
                speakerTone: 'llew',
                body:
                  'Hawke lowers his voice, his usual smirk fading into rare candor as he glances between Brent, Path, and Sullivan.\n\n' +
                  '"First—none of us knew our mother was the one who secretly sent us out to hunt for Sullivan. Not Pem, not Orion, not me. She\'s... always been harsh with us. Never an easy mother. Still, she\'s our mother—we want to help cure her, and we finally recognize that Sullivan is the key to doing so."',
                actions: [
                  {
                    label: 'Continue (Sullivan)',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Sullivan • Private Word',
                        portrait: 'sullivan',
                        speakerTone: 'sullivan',
                        body:
                          'Sullivan listens in quiet stillness, studying Hawke\'s face before inclining his head.\n\n' +
                          '"I know too well what it is to watch someone dear fall beneath a cruel shadow. If there is a way to heal rather than destroy, I will not turn my back on it."',
                        actions: [
                          {
                            label: 'Continue (Hawke Llew)',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Hawke Llew • Private Word',
                                portrait: 'hawke',
                                speakerTone: 'llew',
                                body:
                                  'Hawke lets out a short, wry breath and folds his arms loosely.\n\n' +
                                  '"Good—because it took half the morning, but I convinced Pemberton to keep Sullivan\'s identity a secret from the rest of Briarhollow. Nobody in town is going to raise a torch or whisper about Veiled Remnants while the party is here."',
                                actions: [
                                  {
                                    label: 'Continue (Brent Branwen)',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Brent Branwen • Private Word',
                                        portrait: 'brent',
                                        speakerTone: 'brent',
                                        body:
                                          'Brent blinks in genuine surprise, then lets his guard drop with a grateful nod.\n\n' +
                                          '"Wait—seriously? Getting Pemberton to keep his mouth shut is practically a miracle. Thank you, Hawke. Truly—Sullivan deserves to walk through town in peace."',
                                        actions: [
                                          {
                                            label: 'Continue (Hawke Llew)',
                                            primary: true,
                                            onClick: () => {
                                              audioManager.playSfx('click');
                                              gameEvents.emit('ui:show-dialogue', {
                                                speaker: 'Hawke Llew • Private Word',
                                                portrait: 'hawke',
                                                speakerTone: 'llew',
                                                body:
                                                  'Hawke rubs the back of his neck, a faint flush creeping up past his collar as he clears his throat.\n\n' +
                                                  '"Yeah, well... since we\'re calling it even, maybe put in a good word for me with your younger sister, Finch, next time you see her? Just—tell her I\'m not all trouble."',
                                                actions: [
                                                  {
                                                    label: 'Continue (Brent Branwen)',
                                                    primary: true,
                                                    onClick: () => {
                                                      audioManager.playSfx('click');
                                                      gameEvents.emit('ui:show-dialogue', {
                                                        speaker: 'Brent Branwen • Private Word',
                                                        portrait: 'brent',
                                                        speakerTone: 'brent',
                                                        body:
                                                          'Brent stares at Hawke for a beat before letting out an incredulous laugh while Path stifles a warm chuckle beside them.\n\n' +
                                                          '"Finch?! Oh, you\'ve got nerve, Hawke Llew! Keep your brothers out of trouble first, and maybe—just maybe—I won\'t tell her how fast you ran from our last duel."',
                                                        actions: [
                                                          {
                                                            label: 'Part Ways With Hawke',
                                                            primary: true,
                                                            onClick: () => {
                                                              audioManager.playSfx('click');
                                                              walkOutAndFinish();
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
                    },
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
    };

    // Walk unarmed Hawke smoothly toward the party along the unobstructed path
    this.tweens.add({
      targets: [hawkeSprite, shadow],
      x: stopX,
      y: stopY,
      duration: 920,
      ease: 'Sine.easeOut',
      onStart: () => {
        this.applyRivalBrotherPose(hawkeSprite, 'hawke_unarmed', walkDx, walkDy, true, hawkeScale);
      },
      onUpdate: () => {
        hawkeSprite.setDepth(hawkeSprite.y);
        shadow.setPosition(hawkeSprite.x, hawkeSprite.y - 2).setDepth(hawkeSprite.y - 1);
      },
      onComplete: () => {
        this.applyRivalBrotherPose(hawkeSprite, 'hawke_unarmed', walkDx, walkDy, false, hawkeScale);
        hawkeSprite.setDepth(hawkeSprite.y);
        shadow.setPosition(hawkeSprite.x, hawkeSprite.y - 2).setDepth(hawkeSprite.y - 1);
        showHawkeGreetingSequence();
      },
    });
  }

  private refreshMercyMissionCarriage(): void {
    const active =
      gameStore.quest.sullivanJoined &&
      gameStore.quest.reaverSlain &&
      gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept');
    if (!active) return;

    const horsesStabled = gameStore.seenStoryBeats.has('mercy_mission_horses_stabled');
    const cx = MERCY_MISSION_CARRIAGE_POS.x;
    const cy = MERCY_MISSION_CARRIAGE_POS.y;

    if (!this.mercyCarriageInstance) {
      this.mercyCarriageInstance = createNobleCarriage(this, {
        x: cx,
        y: cy,
        facing: 'right',
        lanternsLit: true,
      });
      if (!this.mercyCarriageCollisionAdded) {
        const col = this.mercyCarriageInstance.collision;
        this.solidEllipses.push({ x: col.x, y: col.y, rx: col.rx, ry: col.ry });
        this.mercyCarriageCollisionAdded = true;
      }
      this.interactives = this.interactives.filter((p) => p.id !== 'mercy_mission_carriage');
      this.interactives.push({
        id: 'mercy_mission_carriage',
        x: cx,
        y: cy + 16,
        radius: 175,
        label: 'Llew Noble Carriage (Depart South)',
        onInteract: () => this.interactWithMercyMissionCarriage(),
      });
    }

    const tagLabel = horsesStabled ? '★ Llew Noble Carriage' : 'Llew Noble Carriage';
    if (!this.mercyCarriageTag || !this.mercyCarriageTag.active) {
      this.mercyCarriageTag = this.add
        .text(cx, cy - 235, tagLabel, {
          fontFamily: "'MedievalSharp', Georgia, serif",
          fontSize: '14px',
          color: horsesStabled ? '#fff6d8' : '#f7ead0',
          backgroundColor: horsesStabled ? 'rgba(130, 74, 20, 0.92)' : 'rgba(42, 26, 16, 0.84)',
          padding: { x: 9, y: 4 },
          stroke: '#24130a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(cy + 260);
    } else {
      this.mercyCarriageTag.setText(tagLabel);
      this.mercyCarriageTag.setStyle({
        color: horsesStabled ? '#fff6d8' : '#f7ead0',
        backgroundColor: horsesStabled ? 'rgba(130, 74, 20, 0.92)' : 'rgba(42, 26, 16, 0.84)',
      });
    }
  }

  private interactWithMercyMissionCarriage(): void {
    audioManager.playSfx('click');

    if (gameStore.crimsonDuskActive) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Llew Noble Carriage • Crimson Dusk',
        portrait: 'sullivan',
        speakerTone: 'sullivan',
        body:
          'Crimson light washes over the velvet curtains of the waiting carriage, and the draft horses shift uneasily in their traces. Brent, Path, and Sullivan cannot board the carriage or travel during the Crimson Dusk while Sullivan\'s Veiled Remnant transformation holds sway.\n\n' +
          'The party must wait for the Crimson Dusk to pass before setting out on the road south.',
        actions: [
          {
            label: 'Wait Until Crimson Dusk Passes',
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

    if (!gameStore.seenStoryBeats.has('mercy_mission_horses_stabled')) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path • Llew Noble Carriage',
        portrait: 'path',
        speakerTone: 'path',
        body:
          'Pemberton\'s velvet-draped noble carriage stands harnessed beside the eastern road, its brass lanterns glowing warmly. Path glances back toward Briarhollow Village.\n\n' +
          '"Before we climb aboard for such a long journey south, let\'s check in with Stablehand Rowan inside Briarhollow Stable first—we should make sure the party\'s horses are looked after while we\'re away."',
        actions: [
          {
            label: 'Visit Briarhollow Stable First',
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

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Llew Noble Carriage • Ready to Depart',
      portrait: 'trio',
      speakerTone: 'brent',
      body:
        'Pemberton\'s ornate Llew family carriage waits beside the main road east of Briarhollow Village, its two horses harnessed and ready for the long journey far to the south.\n\n' +
        'Have Brent, Path, and Sullivan finished stocking up on supplies in Briarhollow Village and are they ready to board the carriage for the Llew Family Mansion?',
      actions: [
        {
          label: 'Board the Noble Carriage (Depart for Llew Family Mansion)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            if (gameStore.mounted) {
              this.dismountHorses(false, true);
            }
            // Pause the Crimson Dusk timer/system once the party boards the carriage until a later story beat
            gameStore.seenStoryBeats.add('crimson_dusk_paused_mercy_mission');
            gameStore.seenStoryBeats.add('mercy_mission_boarded_carriage');
            gameStore.crimsonDuskActive = false;
            gameStore.crimsonDuskTimer = 0;
            gameStore.emitCrimsonDuskHud();
            void gameStore.saveNow();

            this.moveTarget = null;
            this.pendingInteract = null;
            this.moveMarker.setVisible(false);
            this.dialogueOpen = true;
            this.storyEventSequenceActive = true;

            gameEvents.emit('ui:play-cutscene', {
              panels: MERCY_MISSION_CARRIAGE_CUTSCENE_PANELS,
              finishLabel: 'Arrive at the Llew Estate',
              onComplete: () => {
                this.storyEventSequenceActive = false;
                this.dialogueOpen = false;
                this.transitioningToBattle = true;
                this.cameras.main.fadeOut(450, 10, 8, 12);
                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                  this.scene.start('LlewMansionScene', {
                    roomId: 'hall',
                    returnPos: {
                      x: MERCY_MISSION_CARRIAGE_POS.x - 140,
                      y: MERCY_MISSION_CARRIAGE_POS.y + 40,
                    },
                    facing: 'up',
                  });
                });
              },
            });
          },
        },
        {
          label: 'Finish Stocking Up in Briarhollow First',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private startMercyMissionPembertonIntercept(): void {
    if (
      this.pembertonTownInterceptInProgress ||
      gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept')
    ) {
      return;
    }
    if (gameStore.mounted) {
      this.dismountHorses(false, true);
    }
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    this.pembertonTownInterceptInProgress = true;
    this.storyEventSequenceActive = true;
    this.notifyStoryEventTriggered(30);
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;

    for (const v of this.pembertonInterceptVisuals) {
      if (v && v.scene) v.destroy();
    }
    this.pembertonInterceptVisuals = [];

    // Find a completely unobstructed spawn & stop path for unarmed Pemberton from ANY village entry direction
    const baseAngle = Math.atan2(BRIARHOLLOW_CENTER.y - this.player.y, BRIARHOLLOW_CENTER.x - this.player.x);
    const angleOffsetsDeg = [0, 22, -22, 45, -45, 72, -72, 105, -105, 140, -140, 180];
    const distPairs: Array<{ spawn: number; stop: number }> = [
      { spawn: 265, stop: 112 },
      { spawn: 215, stop: 104 },
      { spawn: 175, stop: 96 },
    ];

    let startX = this.player.x + Math.cos(baseAngle) * 240;
    let startY = this.player.y + Math.sin(baseAngle) * 240;
    let stopX = this.player.x + Math.cos(baseAngle) * 112;
    let stopY = this.player.y + Math.sin(baseAngle) * 112;
    let foundClear = false;

    for (const pair of distPairs) {
      for (const deg of angleOffsetsDeg) {
        const ang = baseAngle + Phaser.Math.DegToRad(deg);
        const sx = Math.round(this.player.x + Math.cos(ang) * pair.spawn);
        const sy = Math.round(this.player.y + Math.sin(ang) * pair.spawn);
        const ex = Math.round(this.player.x + Math.cos(ang) * pair.stop);
        const ey = Math.round(this.player.y + Math.sin(ang) * pair.stop);
        if (this.isSegmentClearOfSolids(sx, sy, ex, ey, 36)) {
          startX = sx;
          startY = sy;
          stopX = ex;
          stopY = ey;
          foundClear = true;
          break;
        }
      }
      if (foundClear) break;
    }

    const toPemX = stopX - this.player.x;
    const toPemY = stopY - this.player.y;
    this.facingRight = toPemX >= 0;
    this.playerFacing =
      Math.abs(toPemX) >= Math.abs(toPemY)
        ? toPemX >= 0
          ? 'right'
          : 'left'
        : toPemY >= 0
          ? 'down'
          : 'up';
    this.applyCharacterFacing(
      this.player,
      true,
      this.playerFacing,
      false,
      0.36,
      false,
      Boolean(gameStore.mounted && this.brentMountSprite)
    );

    const pemScale = 0.245;
    const walkDx = stopX - startX;
    const walkDy = stopY - startY;

    const shadow = this.add
      .image(startX, startY - 2, 'ground_shadow')
      .setScale(0.68, 0.56)
      .setAlpha(0)
      .setDepth(startY - 1);
    const pemSprite = this.add
      .sprite(startX, startY, 'pemberton_unarmed')
      .setOrigin(0.5, 1)
      .setScale(pemScale)
      .setAlpha(0)
      .setDepth(startY);
    this.applyRivalBrotherPose(pemSprite, 'pemberton_unarmed', walkDx, walkDy, true, pemScale);
    this.pembertonInterceptVisuals.push(shadow, pemSprite);

    this.tweens.add({
      targets: [pemSprite, shadow],
      alpha: 1,
      duration: 240,
      ease: 'Quad.easeOut',
    });

    const walkOutAndFinish = (): void => {
      gameEvents.emit('ui:close-dialogue');
      this.dialogueOpen = true;

      // Pick a clear departure path away from the party back toward town
      const awayAngle = Math.atan2(stopY - this.player.y, stopX - this.player.x);
      let leaveX = stopX + Math.cos(awayAngle) * 240;
      let leaveY = stopY + Math.sin(awayAngle) * 240;
      for (const deg of [0, 30, -30, 60, -60, 95, -95, 135, -135]) {
        const ang = awayAngle + Phaser.Math.DegToRad(deg);
        const tx = Math.round(stopX + Math.cos(ang) * 240);
        const ty = Math.round(stopY + Math.sin(ang) * 240);
        if (this.isSegmentClearOfSolids(stopX, stopY, tx, ty, 32)) {
          leaveX = tx;
          leaveY = ty;
          break;
        }
      }

      const leaveDx = leaveX - pemSprite.x;
      const leaveDy = leaveY - pemSprite.y;
      this.applyRivalBrotherPose(pemSprite, 'pemberton_unarmed', leaveDx, leaveDy, true, pemScale);

      this.tweens.add({
        targets: [pemSprite, shadow],
        x: leaveX,
        y: leaveY,
        duration: 960,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          pemSprite.setDepth(pemSprite.y);
          shadow.setPosition(pemSprite.x, pemSprite.y - 2).setDepth(pemSprite.y - 1);
        },
        onComplete: () => {
          this.tweens.add({
            targets: [pemSprite, shadow],
            alpha: 0,
            duration: 260,
            onComplete: () => {
              for (const v of this.pembertonInterceptVisuals) {
                if (v && v.scene) v.destroy();
              }
              this.pembertonInterceptVisuals = [];
              this.pembertonTownInterceptInProgress = false;
              this.storyEventSequenceActive = false;

              // Post-departure beat: only have Path suggest stabling horses if the party actually has horses
              const hasActiveMounts = gameStore.getMountedMembers().length > 0;
              if (hasActiveMounts && !gameStore.seenStoryBeats.has('mercy_mission_horses_stabled')) {
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Path • Briarhollow Village',
                  portrait: 'path',
                  speakerTone: 'path',
                  body:
                    'As Pemberton\'s plum coat disappears down the village lane, Path exhales softly and glances toward the timber roofs of Briarhollow Stable in the southeastern quarter of town.\n\n' +
                    '"Pemberton is right about one thing—it\'s a long ride to the far south, and we shouldn\'t leave our horses wandering unminded while we travel by carriage. Before we head out to meet the carriage, let\'s stop by Briarhollow Stable and ask Stablehand Rowan to board them for the trip."' +
                    '\n\n✦ Story Quest Updated: Mercy Mission — Speak with Stablehand Rowan inside Briarhollow Stable (highlighted on the World Map and compass).',
                  actions: [
                    {
                      label: 'Head to Briarhollow Stable',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameStore.emitHudUpdate();
                        gameEvents.emit('ui:close-dialogue');
                      },
                    },
                  ],
                } as DialoguePayload);
              } else {
                if (!gameStore.seenStoryBeats.has('mercy_mission_horses_stabled')) {
                  gameStore.seenStoryBeats.add('mercy_mission_horses_stabled');
                  gameStore.seenStoryBeats.add('mercy_mission_no_horses_skip');
                  void gameStore.saveNow();
                }
                this.dialogueOpen = false;
                this.refreshMercyMissionCarriage();
                gameStore.emitHudUpdate();
              }
            },
          });
        },
      });
    };

    const showPembertonInterceptDialogue = (): void => {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Pemberton Llew • Briarhollow Entrance',
        portrait: 'pemberton',
        speakerTone: 'llew',
        body:
          'Pemberton Llew steps out alone from the edge of Briarhollow Village, coming to a stiff, composed halt before Brent, Path, and Sullivan.\n\n' +
          '"Hold a moment, Branwen. I am unarmed, and my brothers are not with me. I have been thinking long and hard since our meeting at the inn... and though I am far from happy throwing my lot in with a creature like Sullivan, I know I need the three of you—your help—to save my mother."\n\n' +
          'Pemberton straightens his collar, swallowing his pride with visible effort: "I am offering to take the party to the Llew family mansion, located off to the far south. Will you come?"',
        actions: [
          {
            label: 'Talk It Over (Brent Branwen)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent Branwen • Talking It Over',
                portrait: 'brent',
                speakerTone: 'brent',
                body:
                  'Brent\'s brow furrows sharply at Pemberton\'s phrasing, stepping half a pace closer to Path and Sullivan to speak quietly among the three of them.\n\n' +
                  '"\'A creature like Sullivan\'—honestly, that man could turn an apology into an insult! Still... Pemberton Llew would rather chew gravel than ask a rival Hunter for help unless things at that mansion are truly desperate. And if Lady Llew\'s illness ties into the plague—or even the Crimson Dusk—we might learn something vital down south."',
                actions: [
                  {
                    label: 'Continue (Path)',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Path • Talking It Over',
                        portrait: 'path',
                        speakerTone: 'path',
                        body:
                          'Path grips his oak staff thoughtfully, his voice gentle yet steady.\n\n' +
                          '"Hawke was honest with us at the gate, Cutlass—their mother is losing the memory of everyone she loves. I don\'t trust Pemberton\'s manners any more than Brent does, yet as a healer, I can\'t bring myself to turn away from someone fading like that if we have a chance to help."',
                        actions: [
                          {
                            label: 'Continue (Sullivan)',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Sullivan • Talking It Over',
                                portrait: 'sullivan',
                                speakerTone: 'sullivan',
                                body:
                                  'Sullivan stands quiet for a moment in the drifting mist, then meets Brent and Path\'s eyes with calm resolve.\n\n' +
                                  '"I have endured far sharper words than Pemberton\'s pride. Yet I know too well the hollow ache of watching someone dear slip away into shadow. If there is a chance to spare Lady Llew that sorrow—and uncover more of what grips Teyrnas—then we should go."',
                                actions: [
                                  {
                                    label: 'Agree to Help Pemberton',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('heal');
                                      gameStore.seenStoryBeats.add('mercy_mission_pemberton_intercept');
                                      if (gameStore.getMountedMembers().length === 0) {
                                        gameStore.seenStoryBeats.add('mercy_mission_horses_stabled');
                                        gameStore.seenStoryBeats.add('mercy_mission_no_horses_skip');
                                      }
                                      void gameStore.saveNow();
                                      this.refreshMercyMissionCarriage();
                                      gameStore.emitHudUpdate();

                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Brent Branwen • Mercy Mission',
                                        portrait: 'brent',
                                        speakerTone: 'brent',
                                        body:
                                          'Brent nods firmly to Path and Sullivan, then turns back to face Pemberton with a Hunter\'s steady resolve.\n\n' +
                                          '"All right, Pemberton—we\'re in. Not for House Llew\'s pride, and not because we forgot how you treated us on the road, but because your mother needs help. Take us to the Llew family mansion."',
                                        actions: [
                                          {
                                            label: 'Continue (Pemberton Llew)',
                                            primary: true,
                                            onClick: () => {
                                              audioManager.playSfx('click');
                                              gameEvents.emit('ui:show-dialogue', {
                                                speaker: 'Pemberton Llew • Mercy Mission',
                                                portrait: 'pemberton',
                                                speakerTone: 'llew',
                                                body:
                                                  'For a brief instant, the rigid tension in Pemberton\'s shoulders eases, and a flicker of genuine—if deeply grudging—appreciation crosses his sharp features. He inclines his head stiffly.\n\n' +
                                                  '"...Very well. I—am obliged to the three of you, Branwen. Truly. I will go fetch a proper carriage to carry the party south to our estate; it will wait along the main road just east of Briarhollow Village."\n\n' +
                                                  '"I strongly suggest the party stock up on potions, supplies, and anything else needed in town before we leave. It is a long journey south, and it may be a while before any of us return this way."\n\n' +
                                                  '✦ Story Quest Started: Mercy Mission',
                                                actions: [
                                                  {
                                                    label: 'Watch Pemberton Depart',
                                                    primary: true,
                                                    onClick: () => {
                                                      audioManager.playSfx('click');
                                                      walkOutAndFinish();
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
            },
          },
        ],
      } as DialoguePayload);
    };

    // Walk unarmed Pemberton smoothly toward the party along the unobstructed path
    this.tweens.add({
      targets: [pemSprite, shadow],
      x: stopX,
      y: stopY,
      duration: 940,
      ease: 'Sine.easeOut',
      onStart: () => {
        this.applyRivalBrotherPose(pemSprite, 'pemberton_unarmed', walkDx, walkDy, true, pemScale);
      },
      onUpdate: () => {
        pemSprite.setDepth(pemSprite.y);
        shadow.setPosition(pemSprite.x, pemSprite.y - 2).setDepth(pemSprite.y - 1);
      },
      onComplete: () => {
        this.applyRivalBrotherPose(pemSprite, 'pemberton_unarmed', walkDx, walkDy, false, pemScale);
        pemSprite.setDepth(pemSprite.y);
        shadow.setPosition(pemSprite.x, pemSprite.y - 2).setDepth(pemSprite.y - 1);
        showPembertonInterceptDialogue();
      },
    });
  }

  private startDynamicLlewTownIntercept(): void {
    if (this.llewInterceptInProgress) return;
    this.llewInterceptInProgress = true;
    this.notifyStoryEventTriggered(22);
    gameStore.seenStoryBeats.add('llew_town_intercept');
    gameStore.emitHudUpdate();
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;

    // Prematurely disperse Crimson Dusk if it is active before the first Llew brothers encounter at the town border
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }

    // Clear any stale Llew visuals before spawning the dynamic intercept trio
    for (const v of this.llewVisuals) {
      if (v && v.scene) v.destroy();
    }
    this.llewVisuals = [];
    this.interactives = this.interactives.filter((i) => i.id !== 'llew_brothers');

    // Compute approach vector from the player toward Briarhollow center so the brothers march out from town from ANY direction
    const toTownX = BRIARHOLLOW_CENTER.x - this.player.x;
    const toTownY = BRIARHOLLOW_CENTER.y - this.player.y;
    const distToTown = Math.hypot(toTownX, toTownY) || 1;
    const dirX = toTownX / distToTown;
    const dirY = toTownY / distToTown;
    const perpX = -dirY;
    const perpY = dirX;

    const spawnDist = 275;
    const stopDist = 112;
    const stopCenterX = Math.round(this.player.x + dirX * stopDist);
    const stopCenterY = Math.round(this.player.y + dirY * stopDist);
    this.llewEncounterPos = { x: stopCenterX, y: stopCenterY };

    // Face Brent toward the approaching brothers
    this.facingRight = dirX >= 0;
    this.playerFacing = Math.abs(dirX) >= Math.abs(dirY) ? (dirX >= 0 ? 'right' : 'left') : dirY >= 0 ? 'down' : 'up';
    this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, Boolean(gameStore.mounted && this.brentMountSprite));

    // Space the trio out cleanly so Pemberton, Orion, and smaller Hawke never overlap regardless of approach angle
    const horizontalApproach = Math.abs(dirX) >= Math.abs(dirY);
    const trioSpecs: Array<{
      key: 'pemberton' | 'orion' | 'hawke';
      scale: number;
      shW: number;
      shH: number;
      offX: number;
      offY: number;
      delay: number;
    }> = horizontalApproach
      ? [
          { key: 'pemberton', scale: 0.245, shW: 0.75, shH: 0.6, offX: 0, offY: 0, delay: 0 },
          { key: 'orion', scale: 0.275, shW: 0.9, shH: 0.65, offX: Math.round(dirX * 56), offY: -76, delay: 90 },
          { key: 'hawke', scale: 0.184, shW: 0.58, shH: 0.5, offX: Math.round(dirX * 48), offY: 78, delay: 160 },
        ]
      : [
          { key: 'pemberton', scale: 0.245, shW: 0.75, shH: 0.6, offX: 0, offY: 0, delay: 0 },
          { key: 'orion', scale: 0.275, shW: 0.9, shH: 0.65, offX: -92, offY: Math.round(dirY * 26), delay: 90 },
          { key: 'hawke', scale: 0.184, shW: 0.58, shH: 0.5, offX: 88, offY: Math.round(dirY * 22) + 18, delay: 160 },
        ];

    // Walking vector of the brothers points FROM town TOWARD the party (-dirX, -dirY)
    const walkDx = -dirX;
    const walkDy = -dirY;
    for (const spec of trioSpecs) {
      const startX = this.player.x + dirX * spawnDist + spec.offX;
      const startY = this.player.y + dirY * spawnDist + spec.offY;
      const endX = stopCenterX + spec.offX;
      const endY = stopCenterY + spec.offY;

      const shadow = this.add
        .image(startX, startY - 2, 'ground_shadow')
        .setScale(spec.shW, spec.shH)
        .setAlpha(0)
        .setDepth(startY - 1);
      const sprite = this.add
        .sprite(startX, startY, spec.key)
        .setOrigin(0.5, 1)
        .setScale(spec.scale)
        .setAlpha(0)
        .setDepth(startY);
      this.applyRivalBrotherPose(sprite, spec.key, walkDx, walkDy, true, spec.scale);

      this.llewVisuals.push(shadow, sprite);

      // Fade in cleanly out of the village mist as they stride forward
      this.tweens.add({
        targets: [sprite, shadow],
        alpha: 1,
        duration: 240,
        delay: spec.delay,
        ease: 'Quad.easeOut',
      });

      // Walk toward the party to intercept them using directional walk animations
      this.tweens.add({
        targets: [sprite, shadow],
        x: endX,
        y: endY,
        duration: 880,
        delay: spec.delay,
        ease: 'Sine.easeOut',
        onStart: () => {
          this.applyRivalBrotherPose(sprite, spec.key, walkDx, walkDy, true, spec.scale);
        },
        onUpdate: () => {
          sprite.setDepth(sprite.y);
          shadow.setPosition(sprite.x, sprite.y - 2).setDepth(sprite.y - 1);
        },
        onComplete: () => {
          this.applyRivalBrotherPose(sprite, spec.key, walkDx, walkDy, false, spec.scale);
          sprite.setDepth(sprite.y);
          shadow.setPosition(sprite.x, sprite.y - 2).setDepth(sprite.y - 1);
        },
      });
    }

    this.interactives.push({
      id: 'llew_brothers',
      x: stopCenterX,
      y: stopCenterY,
      radius: 88,
      label: 'Confront the Llew Brothers',
      onInteract: () => this.openLlewRoadblockDialogue(),
    });

    this.time.delayedCall(1080, () => {
      this.llewInterceptInProgress = false;
      this.dialogueOpen = false;
      if (!this.transitioningToBattle) {
        this.triggerLlewBrothersIntro();
      }
    });
  }

  private triggerLlewBrothersIntro(): void {
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    if (!gameStore.seenStoryBeats.has('llew_intro_cutscene')) {
      gameStore.seenStoryBeats.add('llew_intro_cutscene');
      void gameStore.saveNow();
      gameEvents.emit('ui:play-cutscene', {
        panels: LLEW_INTRO_CUTSCENE_PANELS,
        finishLabel: 'Confront the Brothers',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            this.playStoryBeat(STORY_BEATS.llew_brothers_clash);
          }
        },
      });
      return;
    }
    this.playStoryBeat(STORY_BEATS.llew_brothers_clash);
  }

  private openLlewRoadblockDialogue(): void {
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    audioManager.playSfx('click');
    if (!gameStore.seenStoryBeats.has('llew_brothers_clash')) {
      this.triggerLlewBrothersIntro();
      return;
    }

    const q = gameStore.quest;
    const lv = Math.max(1, Math.min(20, gameStore.stats.level));
    const actions: DialoguePayload['actions'] = [];
    if (!q.hawkeDefeated) {
      actions.push({
        label: `Duel Hawke Llew (Broadsword • Lv. ${lv})`,
        primary: actions.length === 0,
        onClick: () => this.confirmLlewDuel('hawke', 'Hawke Llew'),
      });
    }
    if (!q.orionDefeated) {
      actions.push({
        label: `Duel Orion Llew (Battleaxe • Lv. ${lv})`,
        primary: actions.length === 0,
        onClick: () => this.confirmLlewDuel('orion', 'Orion Llew'),
      });
    }
    if (!q.pembertonDefeated && q.hawkeDefeated && q.orionDefeated) {
      actions.push({
        label: `Duel Pemberton Llew (Dual Rapiers • Lv. ${lv})`,
        primary: actions.length === 0,
        onClick: () => this.confirmLlewDuel('pemberton', 'Pemberton Llew'),
      });
    }
    const knowsName = gameStore.seenStoryBeats.has('sullivan_first_meeting') || gameStore.quest.sullivanJoined;
    const quarryRef = knowsName ? 'Sullivan' : 'the veiled fugitive';
    const allDefeated = q.hawkeDefeated && q.orionDefeated && q.pembertonDefeated;

    actions.push({
      label: allDefeated
        ? knowsName
          ? 'Press North Toward Sullivan'
          : 'Continue North'
        : 'Step Back & Heal / Prepare',
      primary: allDefeated,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const body =
      q.hawkeDefeated && q.orionDefeated && q.pembertonDefeated
        ? `Pemberton flicks rain from his plum-and-gold cuffs, glaring down his nose at Brent.\n\n"Don't flatter yourself, Branwen—a roadside skirmish proves nothing. My brothers and I will still reach ${quarryRef} at the Standing Stones first and collect that bounty!"`
        : q.hawkeDefeated && q.orionDefeated
          ? `Pemberton draws both silver rapiers with a cold smirk, stepping ahead of his winded brothers.\n\n"So you managed to best both Hawke and Orion. Very well, Branwen—let's see if a novice can stand against the eldest of House Llew."`
          : `The three Llew brothers linger by the misty roadbend, eyes fixed north along the fugitive's trail.\n\nPemberton smirks: "Back for another lesson in proper Hunter form, Branwen? Best both of my brothers first if you expect me to waste my blades on you."\nOrion hefts his battleaxe: "Say the word, Pem!"\nHawke scoffs quietly: "Let's get this over with, Brent."`;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'The Llew Brothers',
      body,
      portrait: 'llew_trio',
      speakerTone: 'llew',
      actions,
    } as DialoguePayload);
  }

  private openWardenDialogue(feedback?: string): void {
    if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }
    audioManager.playSfx('click');
    const q = gameStore.quest;
    const knowsName = gameStore.seenStoryBeats.has('sullivan_first_meeting') || q.sullivanJoined;
    const readyToTurnIn = gameStore.isFirstQuestReadyToTurnIn();

    let body =
      'Well met, Brent Branwen—and good to see Path Dunning watching your back! We have an urgent Road Warden bounty: an unnamed fugitive fled north along this road.\n\n' +
      `Before I unbar the Crossroads Road Gate, prove your mettle by clearing ${q.ghoulsTarget} Restless Ghouls (${q.ghoulsSlain}/${q.ghoulsTarget}) and ${q.phantomsTarget} Wandering Phantoms (${q.phantomsSlain}/${q.phantomsTarget}) inside the walled Crossroads yard, then report back to me!`;

    if (q.sullivanJoined) {
      body =
        'By the lantern... Brent, Path, and Sullivan himself walking side by side? The Llew brothers won\'t be quiet about this, yet I trust your judgment, Brent.\n\n' +
        'If the Road Wardens misread what Sullivan truly is, then Teyrnas owes him a fairer hearing. All three of you are welcome by this crossroads lantern.';
    } else if (readyToTurnIn) {
      body =
        'By the lantern, you and Path have cleared the specters haunting the Crossroads yard! Well fought, novice!\n\n' +
        'Turn in your starter bounty now and I will unbar the Crossroads Road Gate immediately—just know the Llew brothers are already racing north to claim the big warrant!';
    } else if (q.completed && !q.reaverSlain) {
      const targetText = knowsName ? 'Sullivan' : 'the fugitive';
      body =
        `The Crossroads Road Gate stands open, and you've earned your starter bounty—yet the race for ${targetText} is heating up!\n\n` +
        `The Fog-Crowned Reaver haunts the Standing Stones at the northern end of the road, and the Llew brothers were spotted pressing north right behind ${targetText}'s trail. Rest up and head north together!`;
    } else if (q.reaverSlain) {
      const targetText = knowsName ? 'Sullivan' : 'the fugitive';
      body =
        `You banished the Fog-Crowned Reaver at the Standing Stones! Hurry back north if the Llew brothers still have ${targetText} cornered among the monoliths.`;
    }

    if (feedback) {
      body = `${feedback}\n\n${body}`;
    }

    const actions: DialoguePayload['actions'] = [];
    if (readyToTurnIn) {
      actions.push({
        label: 'Turn In Quest & Open the Crossroads Gate! (+40 Coin, +1 Cordial)',
        primary: true,
        onClick: () => {
          if (gameStore.turnInFirstQuest()) {
            audioManager.playSfx('levelup');
            this.openWardenDialogue(
              '✓ Quest Complete! Received +40 Coin & +1 Traveler\'s Cordial—and Warden Mael has unbarred the Crossroads Road Gate to the east!'
            );
          }
        },
      });
    }

    actions.push(
      {
        label: 'Rest at Lantern (Full Party HP/WP)',
        onClick: () => {
          audioManager.playSfx('heal');
          gameStore.restAtShrine();
          gameEvents.emit('ui:close-dialogue');
        },
      },
      {
        label: `Buy Cordial (18 Coin)`,
        onClick: () => {
          if (gameStore.buyDraught(18)) {
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          this.openWardenDialogue();
        },
      },
      {
        label: 'Farewell',
        primary: !readyToTurnIn,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    const payload: DialoguePayload = {
      speaker: 'Warden Mael',
      portrait: 'warden',
      speakerTone: 'neutral',
      body,
      actions,
    };
    gameEvents.emit('ui:show-dialogue', payload);
  }

  private openQuestBoardDialogue(): void {
    audioManager.playSfx('click');
    const q = gameStore.quest;
    const knowsName = gameStore.seenStoryBeats.has('sullivan_first_meeting') || q.sullivanJoined;
    const statusLine = q.firstQuestTurnedIn
      ? 'STARTER ROAD BOUNTY: Turned In to Warden Mael! (Crossroads Gate Open)'
      : q.ghoulsSlain >= q.ghoulsTarget && q.phantomsSlain >= q.phantomsTarget
        ? 'STARTER ROAD BOUNTY: Ready! Report to Warden Mael to open the Crossroads Gate!'
        : `STARTER ROAD BOUNTY: Restless Ghouls ${q.ghoulsSlain}/${q.ghoulsTarget}  |  Wandering Phantoms ${q.phantomsSlain}/${q.phantomsTarget}`;

    const rivalLine = q.llewAmbushCleared
      ? '\nRIVAL HUNTERS: Llew Brothers driven back at the Standing Stones!'
      : `\nRIVAL HUNTERS: Pemberton, Orion & Hawke Llew are racing to claim ${knowsName ? "Sullivan's" : "the veiled fugitive's"} bounty first!`;

    const reaverLine = q.reaverSlain
      ? '\nSTANDING STONES: Fog-Crowned Reaver — BANISHED!'
      : '\nSTANDING STONES: Banish the Fog-Crowned Reaver at the North Standing Stones.';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Teyrnas Crossroads Quest Board',
      body:
        `WARRANT OF THE ROAD WARDENS — QUARRY: ${knowsName ? 'SULLIVAN' : 'UNNAMED VEILED MYSTIC'}\n` +
        'Wanted for investigation (Generous Bounty Paid Upon Capture): a wandering mystic in a flowing indigo cloak and silver-threaded garments who leaves lingering memory echoes along the highway.\n\n' +
        statusLine +
        rivalLine +
        reaverLine,
      actions: [
        {
          label: 'Open Quest Log (Q)',
          onClick: () => {
            gameEvents.emit('ui:open-quest-log');
          },
        },
        {
          label: 'Close Notice',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openMilestoneDialogue(index: number): void {
    audioManager.playSfx('click');
    const pastEarlyRoad =
      gameStore.visitedLocations.has('briarhollow') ||
      gameStore.isLlewBrothersQuestComplete() ||
      gameStore.quest.sullivanJoined;
    if (index === 1 && !pastEarlyRoad && !gameStore.seenStoryBeats.has('milepost_one')) {
      this.playStoryBeat(STORY_BEATS.milepost_one);
      return;
    }
    if (index === 2 && !pastEarlyRoad && !gameStore.seenStoryBeats.has('meadow_sparring_memories')) {
      this.playStoryBeat(STORY_BEATS.meadow_sparring_memories);
      return;
    }
    if (
      index === 3 &&
      gameStore.isLlewBrothersQuestComplete() &&
      !gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      !gameStore.seenStoryBeats.has('sullivan_first_cutscene') &&
      !gameStore.seenStoryBeats.has('northern_road_ambush') &&
      !gameStore.quest.sullivanJoined
    ) {
      this.playStoryBeat(STORY_BEATS.sullivan_first_meeting);
      return;
    }
    const knowsName = gameStore.seenStoryBeats.has('sullivan_first_meeting') || gameStore.quest.sullivanJoined;
    const text =
      index === 1
        ? `Carved into mossy stone: "MILEPOST I — SOUTHWEST TO CROSSROADS SHRINE. NORTHEAST TO THE STANDING STONES."\n\nPath taps his wooden battle staff against the cobbles: "${knowsName ? "Sullivan's" : "The veiled wanderer's"} memory-echo is still faintly humming here, Cutlass. Stay close."`
        : index === 2
          ? 'Carved into mossy stone: "MILEPOST II — HEATHER VALLEY. BRIARHOLLOW VILLAGE LIES NORTH BEYOND THE HOLLOW."\n\nPath grins warmly, leaning on his oak staff: "Still plenty of open road ahead before town, Cutlass—and not a single turnip crate in sight to trip you up!"'
          : gameStore.quest.sullivanJoined
            ? 'Carved into mossy stone: "MILEPOST III — STANDING STONES AHEAD."\n\nPath rests a hand on his oak staff and looks down the lane beside Brent and Sullivan: "Hard to believe this quiet stone is where our roads first crossed. Whatever waits past the monoliths, the three of us will face it together."'
            : knowsName
              ? 'Carved into mossy stone: "MILEPOST III — STANDING STONES AHEAD."\n\nPath peers toward the northern monoliths, resting a hand on his oak staff: "To think Sullivan was the eldest Stellmere brother from the Haunted Manor all along... People fear what they don\'t understand, Cutlass, and he\'s no monster. Let\'s catch up before the Llew brothers corner him."'
              : gameStore.isLlewBrothersQuestComplete()
                ? 'Carved into mossy stone: "MILEPOST III — STANDING STONES AHEAD."\n\nPath peers toward the northern monoliths: "Not far now, Cutlass. Let\'s keep our wards sharp—the Llew brothers are racing right ahead of us."'
                : 'Carved into mossy stone: "MILEPOST III — STANDING STONES AHEAD."\n\nPath glances back down the misty road: "It\'s quiet up here for now, Cutlass. We should finish settling things with the Llew brothers back at the roadbend before pressing further north."';

    const roman = index === 1 ? 'I' : index === 2 ? 'II' : 'III';

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Foggy Road Milepost ${roman}`,
      body: text,
      portrait: 'path',
      speakerTone: 'path',
      actions: [
        {
          label: 'Chat with Path',
          onClick: () => {
            this.openContextualBanter();
          },
        },
        {
          label: 'Continue Along Road',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private playStoryBeat(beat: StoryBeat, isReplay = false, onComplete?: () => void): void {
    const sullivanGatedBeats = new Set([
      'sullivan_first_meeting',
      'northern_road_ambush',
      'sullivan_temporary_parting',
      'standing_stones_threshold',
      'sullivan_ambush',
      'sullivan_joined',
      'reaver_awakening',
      'morwen_whispering_ridge',
    ]);
    if (!isReplay && sullivanGatedBeats.has(beat.id) && !gameStore.isLlewBrothersQuestComplete()) {
      return;
    }
    if (beat.id === 'morwen_mist_echo' && !gameStore.quest.sullivanJoined) {
      gameStore.quest.metMorwenBeforeSullivan = true;
    }

    if (!isReplay) {
      this.notifyStoryEventTriggered(18);
    } else if (gameStore.mounted) {
      this.dismountHorses(true, true);
    }

    audioManager.playSfx('click');
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    if (
      beat.id === 'sullivan_ambush' &&
      !gameStore.seenStoryBeats.has('llew_showdown_cutscene')
    ) {
      gameStore.seenStoryBeats.add('llew_showdown_cutscene');
      void gameStore.saveNow();
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      gameEvents.emit('ui:play-cutscene', {
        panels: LLEW_SHOWDOWN_CUTSCENE_PANELS,
        finishLabel: 'Confront House Llew',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            this.playStoryBeat(beat, isReplay);
          }
        },
      });
      return;
    }

    if (
      beat.id === 'sullivan_joined' &&
      !gameStore.seenStoryBeats.has('sullivan_join_cutscene')
    ) {
      gameStore.seenStoryBeats.add('sullivan_join_cutscene');
      void gameStore.saveNow();
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      gameEvents.emit('ui:play-cutscene', {
        panels: SULLIVAN_JOIN_CUTSCENE_PANELS,
        finishLabel: 'Welcome Sullivan',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            this.positionPartyAtStandingStonesTalk();
            this.playStoryBeat(beat, isReplay);
          }
        },
      });
      return;
    }

    if (
      beat.id === 'sullivan_first_meeting' &&
      !gameStore.seenStoryBeats.has('sullivan_first_cutscene')
    ) {
      gameStore.seenStoryBeats.add('sullivan_first_cutscene');
      gameStore.seenStoryBeats.add('sullivan_first_meeting');
      void gameStore.saveNow();
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      gameEvents.emit('ui:play-cutscene', {
        panels: SULLIVAN_MEET_CUTSCENE_PANELS,
        finishLabel: 'Speak with Sullivan',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            this.playStoryBeat(beat, true);
          }
        },
      });
      return;
    }

    if (
      (beat.id === 'morwen_mist_echo' || beat.id === 'morwen_whispering_ridge') &&
      !gameStore.seenStoryBeats.has('morwen_first_cutscene')
    ) {
      gameStore.seenStoryBeats.add('morwen_first_cutscene');
      void gameStore.saveNow();
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      gameEvents.emit('ui:play-cutscene', {
        panels: MORWEN_MEET_CUTSCENE_PANELS,
        finishLabel: 'Approach Morwen',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            this.playStoryBeat(beat, isReplay);
          }
        },
      });
      return;
    }

    const isFirstTime = !gameStore.seenStoryBeats.has(beat.id);
    gameStore.seenStoryBeats.add(beat.id);
    void gameStore.saveNow();

    if (beat.useSullivanBgm) {
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
    }

    const restoreOverworldBgm = () => {
      if (this.sullivanBgmActive) {
        this.sullivanBgmActive = false;
        audioManager.playBgm(this.getOverworldBgmTrack());
      }
    };

    const openingTone =
      beat.openingSpeaker === 'morwen' || beat.openingPortrait === 'morwen' || beat.openingPortrait === 'sullivan_morwen'
        ? 'morwen'
        : beat.openingSpeaker === 'sullivan' || beat.openingPortrait === 'sullivan'
          ? 'sullivan'
          : beat.openingSpeaker === 'llew' || beat.openingPortrait === 'llew_trio'
            ? 'llew'
            : beat.openingSpeaker === 'path'
              ? 'path'
              : 'brent';

    gameEvents.emit('ui:show-dialogue', {
      speaker: beat.title,
      body: beat.openingText,
      portrait: beat.openingPortrait,
      speakerTone: openingTone,
      sceneArt: beat.cutsceneImage,
      actions: beat.choices.map((choice) => ({
        label: choice.label,
        onClick: () => {
          audioManager.playSfx('click');
          const choiceSpeaker = detectSpeakerBeat(choice.brentLine);
          gameEvents.emit('ui:show-dialogue', {
            speaker: choiceSpeaker ? choiceSpeaker.speaker : 'Brent Branwen',
            body: choice.brentLine,
            portrait: choiceSpeaker ? choiceSpeaker.portrait : 'brent',
            speakerTone: choiceSpeaker ? choiceSpeaker.tone : 'brent',
            actions: [
              {
                label: choice.replySpeaker ? 'Continue' : "Hear Path's Reply",
                primary: true,
                onClick: () => {
                  if (isFirstTime && (choice.bonusHp || choice.bonusMp)) {
                    audioManager.playSfx('heal');
                    gameStore.applyBanterBonus(choice.bonusHp ?? 0, choice.bonusMp ?? 0);
                  } else {
                    audioManager.playSfx('click');
                  }

                  const shouldOfferBattle =
                    Boolean(choice.triggerBattleKind) &&
                    (!isReplay || choice.triggerBattleKind === 'llew_trio') &&
                    !(choice.triggerBattleKind === 'llew_trio' && gameStore.quest.llewAmbushCleared);

                  const replyActions: DialoguePayload['actions'] = [];
                  if (shouldOfferBattle && choice.triggerBattleKind) {
                    const battleKind = choice.triggerBattleKind;
                    replyActions.push({
                      label:
                        battleKind === 'llew_trio'
                          ? 'Stand with Sullivan! (Fight the Llew Brothers)'
                          : `Draw Blades! (Face ${ENEMY_TEMPLATES[battleKind].name})`,
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        this.sullivanBgmActive = false;
                        gameEvents.emit('ui:close-dialogue');
                        this.triggerBattle(battleKind, beat.id === 'northern_road_ambush' ? 'northern_road_ambush' : null);
                      },
                    });
                    if (battleKind !== 'llew_trio' && beat.id !== 'northern_road_ambush') {
                      replyActions.push({
                        label: 'Hold Off for Now',
                        onClick: () => {
                          audioManager.playSfx('click');
                          restoreOverworldBgm();
                          gameEvents.emit('ui:close-dialogue');
                        },
                      });
                    }
                  } else {
                    replyActions.push({
                      label:
                        beat.id === 'sullivan_joined'
                          ? 'Welcome Sullivan to the Party!'
                          : beat.id === 'highland_camp_rest_talk' && onComplete
                            ? 'Continue by the Fire'
                            : beat.id === 'campfire_patron_twist' && onComplete
                              ? 'Sit Back by the Fire'
                              : 'Back to the Road',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        if (beat.id === 'sullivan_first_meeting') {
                          this.departMilepostSullivan();
                          if (gameStore.isAmbushFallbackEligible()) {
                            gameStore.ambushFallbackTimer = 0;
                            void gameStore.saveNow();
                          }
                        }
                        if (beat.id === 'sullivan_temporary_parting') {
                          this.departAmbushRoadSullivan();
                        }
                        if (beat.id === 'sullivan_joined' && !gameStore.quest.sullivanJoined) {
                          gameStore.joinSullivan();
                          this.crimsonHudSyncAccum = 0;
                          this.syncCrimsonDuskVisuals(false);
                          this.applyCrimsonDuskToSpecters(false);
                          this.spawnSullivanFollower(this.companion.x - 52, this.companion.y + 10);
                        }
                        if (beat.id === 'morwen_mist_echo' || beat.id === 'morwen_whispering_ridge') {
                          this.vanishMorwenApparition();
                        }
                        if (onComplete) {
                          gameEvents.emit('ui:close-dialogue');
                          onComplete();
                          return;
                        }
                        restoreOverworldBgm();
                        gameEvents.emit('ui:close-dialogue');
                      },
                    });
                  }

                  gameEvents.emit('ui:show-dialogue', {
                    speaker:
                      choice.replySpeaker ??
                      (beat.openingPortrait === 'sullivan' ? 'Sullivan' : 'Path Dunning'),
                    body: choice.pathReply,
                    portrait:
                      choice.replyPortrait ??
                      (beat.openingPortrait === 'sullivan' ? 'sullivan' : 'path'),
                    speakerTone:
                      choice.replyTone ??
                      (beat.openingPortrait === 'sullivan' ? 'sullivan' : 'path'),
                    actions: replyActions,
                  } as DialoguePayload);
                },
              },
            ],
          } as DialoguePayload);
        },
      })),
    } as DialoguePayload);
  }

  private openContextualBanter(explicitBeatId?: string): void {
    // Only allow replaying explicitly requested beats (e.g. from Lore/Journal review) if already unlocked
    if (explicitBeatId && STORY_BEATS[explicitBeatId] && gameStore.seenStoryBeats.has(explicitBeatId)) {
      this.playStoryBeat(STORY_BEATS[explicitBeatId], true);
      return;
    }

    // Offer a warm, current-progress road-check interactive banter with Path (never replaying past Story Quest beats)
    const q = gameStore.quest;
    const statusNote = q.sullivanJoined
      ? '"Never thought we\'d be walking Teyrnas as a trio, Cutlass—but I\'m glad Sullivan is with us."'
      : q.completed
        ? '"The road is half-clear, Cutlass—just that Fog-Crowned Reaver and the Llew brothers ahead."'
        : '"Keep your eyes on the mist, Cutlass. Plenty of specters still prowling these cobbles."';

    this.playStoryBeat({
      id: 'road_banter_loop',
      title: 'Path Dunning • On the Road',
      openingSpeaker: 'path',
      openingPortrait: 'path',
      openingText: `Path falls into step beside Brent, resting his oak staff across his shoulder.\n\n${statusNote}`,
      choices: [
        {
          label: '"Still trying to keep me out of trouble, Path?"',
          brentLine: 'Brent smirks sidelong at his friend: "Still trying to keep me out of trouble, Path? You know I thrive on a little chaos."',
          pathReply:
            'Path chuckles softly: "Someone has to keep you in one piece, Cutlass. Who else would split my oatbread rations with me?"',
        },
        {
          label: '"Glad you\'re walking this road with me, my friend."',
          brentLine: 'Brent\'s grin softens: "Truth be told, Path, these foggy roads would be twice as grim without you at my back."',
          pathReply:
            'Path smiles warmly, giving Brent\'s shoulder a steady pat: "Always, Cutlass. Side by side, from the Crossroads to the Stones."',
        },
      ],
    });
  }

  private checkStoryBeatTriggers(): void {
    // Unlock Fast Travel landmarks only when the player physically visits them
    for (const loc of FAST_TRAVEL_LOCATIONS) {
      if (gameStore.visitedLocations.has(loc.id)) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, loc.x, loc.y) < 260) {
        if (gameStore.visitLocation(loc.id)) {
          const toastLabel = gameStore.isLlewPartyActive()
            ? `✦ Landmark Discovered: ${loc.name}`
            : `✦ Fast Travel Unlocked: ${loc.name}`;
          const toast = this.add
            .text(this.player.x, this.player.y - 125, toastLabel, {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '18px',
              color: '#ffe89e',
              stroke: '#231710',
              strokeThickness: 4,
            })
            .setOrigin(0.5, 0.5)
            .setDepth(this.player.y + 420);
          this.tweens.add({
            targets: toast,
            y: this.player.y - 145,
            duration: 450,
            ease: 'Quad.easeOut',
          });
          this.tweens.add({
            targets: toast,
            y: this.player.y - 175,
            alpha: 0,
            delay: 3200,
            duration: 900,
            ease: 'Quad.easeIn',
            onComplete: () => toast.destroy(),
          });
        }
      }
    }

    if (this.dialogueOpen || this.transitioningToBattle) return;

    // Post-Manor Story Encounter: Once the party loots Morwen's keepsake and travels down the road clear of the Haunted Manor trees, her ghost appears to them
    if (
      gameStore.quest.hasMorwenKeepsake &&
      !gameStore.seenStoryBeats.has('morwen_manor_keepsake_encounter')
    ) {
      const distFromManor = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        HAUNTED_MANOR_CENTER.x,
        HAUNTED_MANOR_CENTER.y
      );
      if (distFromManor >= 820 && distFromManor <= 2200 && this.player.y >= HAUNTED_MANOR_CENTER.y + 780) {
        this.triggerMorwenManorKeepsakeEncounter();
        return;
      }
    }

    // Watchpost Gate Heckle Scene: When approaching Gate Warden Fenwick with Elder Halvard's sealed letter, the Llew brothers are heckling him at the gate
    if (
      !gameStore.quest.easternGateUnlocked &&
      gameStore.isLlewBrothersQuestComplete() &&
      (gameStore.quest.deepInvestigationStage ?? 0) === 9 &&
      !gameStore.seenStoryBeats.has('llew_gate_heckle_scene') &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, 22704, 1104) <= 360
    ) {
      this.triggerLlewGateHeckleScene();
      return;
    }

    // Home and Hearth: Town-approach party dialogue when returning from the east (near Watchpost Gate or eastern approach road before Briarhollow)
    if (gameStore.quest.sullivanJoined && gameStore.quest.reaverSlain) {
      const distToBriarhollow = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        BRIARHOLLOW_CENTER.x,
        BRIARHOLLOW_CENTER.y
      );
      if (
        !gameStore.seenStoryBeats.has('home_hearth_town_approach') &&
        !gameStore.seenStoryBeats.has('home_hearth_hawke_greeting') &&
        this.player.x <= 22650 &&
        this.player.x >= BRIARHOLLOW_CENTER.x + 1150 &&
        distToBriarhollow > 1050 &&
        distToBriarhollow <= 6200
      ) {
        this.triggerHomeAndHearthTownApproachDialogue();
        return;
      }

      // Home and Hearth: Unarmed Hawke greets the party when entering Briarhollow Village from ANY direction/edge
      if (
        !gameStore.seenStoryBeats.has('home_hearth_hawke_greeting') &&
        !this.hawkeTownGreetingInProgress &&
        distToBriarhollow <= 940
      ) {
        this.startHomeAndHearthHawkeGreeting();
        return;
      }

      // Mercy Mission: Unarmed Pemberton walks out alone to intercept the party when approaching Briarhollow Village from ANY direction after Morwen's reunion
      if (
        gameStore.seenStoryBeats.has('morwen_northern_reunion_done') &&
        !gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept') &&
        !this.pembertonTownInterceptInProgress &&
        distToBriarhollow <= 940
      ) {
        this.startMercyMissionPembertonIntercept();
        return;
      }

      // Signs of Morwen: Auto-trigger Sullivan & Morwen's reunion when approaching the final northern hills overlook after 5/5 clues
      if (
        gameStore.seenStoryBeats.has('home_hearth_morning_wake') &&
        !gameStore.seenStoryBeats.has('morwen_northern_reunion_done') &&
        (gameStore.quest.morwenCluesFound ?? 0) >= 5 &&
        gameStore.quest.morwenReunionSpot &&
        Phaser.Math.Distance.Between(
          this.player.x,
          this.player.y,
          gameStore.quest.morwenReunionSpot.x,
          gameStore.quest.morwenReunionSpot.y
        ) <= 108
      ) {
        this.triggerMorwenNorthernReunion();
        return;
      }
    }

    // Spaced-out post-recruitment road dialogue: after fighting several battles together, Sullivan confides his true quest to stop Crimson Dusk
    if (
      ENABLE_AMBIENT_STORY_POPUPS &&
      gameStore.quest.sullivanJoined &&
      gameStore.battlesWon >= 6 &&
      gameStore.seenStoryBeats.has('reaver_awakening') &&
      !gameStore.seenStoryBeats.has('sullivan_crimson_dusk_confession') &&
      this.elapsed > 14 &&
      this.player.x > STARTING_ZONE_BOUNDS.wallX + 400 &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) > 700 &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, STANDING_STONES_CENTER.x, STANDING_STONES_CENTER.y) > 700
    ) {
      this.playStoryBeat(STORY_BEATS.sullivan_crimson_dusk_confession);
      return;
    }

    // Spaced-out Morwen road event after Sullivan joins (gated behind ENABLE_AMBIENT_STORY_POPUPS for structured Story Quest flow):
    // 1) If the party already met Morwen earlier, they bring her up to Sullivan in a full road conversation spaced after his confession.
    // 2) If they haven't met Morwen yet, her apparition eventually appears to them along the road so they don't miss her!
    if (
      ENABLE_AMBIENT_STORY_POPUPS &&
      gameStore.quest.sullivanJoined &&
      gameStore.seenStoryBeats.has('sullivan_crimson_dusk_confession') &&
      this.elapsed > 26 &&
      this.player.x > STARTING_ZONE_BOUNDS.wallX + 400 &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) > 650 &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, STANDING_STONES_CENTER.x, STANDING_STONES_CENTER.y) > 650
    ) {
      const sawMorwenBefore =
        gameStore.quest.metMorwenBeforeSullivan || gameStore.seenStoryBeats.has('morwen_mist_echo');
      if (
        sawMorwenBefore &&
        !gameStore.seenStoryBeats.has('tell_sullivan_about_morwen') &&
        !gameStore.seenStoryBeats.has('morwen_whispering_ridge')
      ) {
        this.playStoryBeat(STORY_BEATS.tell_sullivan_about_morwen);
        return;
      }
      if (
        !sawMorwenBefore &&
        gameStore.battlesWon >= 8 &&
        !gameStore.seenStoryBeats.has('morwen_whispering_ridge')
      ) {
        const mx = Phaser.Math.Clamp(this.player.x + (this.facingRight ? 120 : -120), 140, WORLD_WIDTH - 140);
        const my = Phaser.Math.Clamp(this.player.y - 18, 160, WORLD_HEIGHT - 140);
        this.spawnGatherBurst(mx, my - 46, 0xc8d8ff);
        const apparition = this.add
          .image(mx, my, 'morwen')
          .setOrigin(0.5, 1)
          .setScale(0.25)
          .setAlpha(0.86)
          .setDepth(my);
        this.time.delayedCall(4500, () => {
          if (apparition.active) {
            this.tweens.add({
              targets: apparition,
              alpha: 0,
              y: my - 26,
              duration: 900,
              onComplete: () => apparition.destroy(),
            });
          }
        });
        this.playStoryBeat(STORY_BEATS.morwen_whispering_ridge);
        return;
      }
    }

    const pastEarlyRoad =
      gameStore.visitedLocations.has('briarhollow') ||
      gameStore.isLlewBrothersQuestComplete() ||
      gameStore.quest.sullivanJoined;

    if (!pastEarlyRoad) {
      // Pop-up road conversation leaving Crossroads
      if (this.player.x > 1250 && !gameStore.seenStoryBeats.has('crossroads_departure')) {
        this.playStoryBeat(STORY_BEATS.crossroads_departure);
        return;
      }

      // Specific Marker: Milepost I
      const m1 = NPC_LOCATIONS.milestone1;
      if (
        Phaser.Math.Distance.Between(this.player.x, this.player.y, m1.x, m1.y) < 230 &&
        !gameStore.seenStoryBeats.has('milepost_one')
      ) {
        this.playStoryBeat(STORY_BEATS.milepost_one);
        return;
      }

      // Pop-up road conversation well east of Misty Bend (spaced ~3600px past Milepost I)
      if (
        this.player.x > 6400 &&
        this.player.y < 3250 &&
        !gameStore.seenStoryBeats.has('road_bend_oath')
      ) {
        this.playStoryBeat(STORY_BEATS.road_bend_oath);
        return;
      }

      // Specific Marker: Milepost II (Heather Ridge)
      const mMid = NPC_LOCATIONS.milestoneMid;
      if (
        Phaser.Math.Distance.Between(this.player.x, this.player.y, mMid.x, mMid.y) < 245 &&
        !gameStore.seenStoryBeats.has('meadow_sparring_memories')
      ) {
        this.playStoryBeat(STORY_BEATS.meadow_sparring_memories);
        return;
      }

      // Brief pre-town sighting near Heatherburn Brook: cloaked stranger slips into the mist, followed by pop-up dialogue
      if (
        !this.cloakedSightingTriggered &&
        !gameStore.quest.sullivanJoined &&
        !gameStore.seenStoryBeats.has('cloaked_stranger_sighting') &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, 11850, 2600) < 235
      ) {
        this.triggerCloakedStrangerSighting();
        return;
      }

      // Pop-up road conversation in Heather Hollow (spaced ~2000px past the sighting)
      if (
        this.player.x > 13850 &&
        this.player.x < 14500 &&
        !gameStore.seenStoryBeats.has('oatbread_and_ambition')
      ) {
        this.playStoryBeat(STORY_BEATS.oatbread_and_ambition);
        return;
      }

      // Pop-up road conversation approaching Briarhollow outskirts (spaced ~1600px further east)
      if (
        this.player.x > 15450 &&
        this.player.x < 15950 &&
        !gameStore.seenStoryBeats.has('lanterns_of_briarhollow')
      ) {
        this.playStoryBeat(STORY_BEATS.lanterns_of_briarhollow);
        return;
      }
    }

    // Dynamic Intercept: Llew Brothers march out to confront the party upon first approaching Briarhollow Village from any direction
    if (
      gameStore.quest.completed &&
      !gameStore.isLlewBrothersQuestComplete() &&
      !gameStore.seenStoryBeats.has('llew_brothers_clash') &&
      !this.llewInterceptInProgress &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) <= 940
    ) {
      this.startDynamicLlewTownIntercept();
      return;
    }

    // Gate all Sullivan story events until the Llew brothers quest is complete
    if (!gameStore.isLlewBrothersQuestComplete()) {
      return;
    }

    // Specific Marker: Milepost III (Sullivan's first meeting — triggers shortly after passing through the Eastern Gate)
    const m2 = NPC_LOCATIONS.milestone2;
    if (
      this.player.x > EASTERN_GATE_X + 120 &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, m2.x, m2.y) < 340 &&
      !gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      !gameStore.seenStoryBeats.has('sullivan_first_cutscene') &&
      !gameStore.quest.sullivanJoined
    ) {
      this.playStoryBeat(STORY_BEATS.sullivan_first_meeting);
      return;
    }

    // Specific Marker: Dramatic Northern Road Ambush where Sullivan steps in to save Brent & Path.
    // Also auto-triggers if the party approaches the Standing Stones without having triggered the ambush yet.
    const distToAmbush = Phaser.Math.Distance.Between(this.player.x, this.player.y, 27400, 1120);
    const distToStones = Phaser.Math.Distance.Between(
      this.player.x,
      this.player.y,
      STANDING_STONES_CENTER.x,
      STANDING_STONES_CENTER.y
    );
    const nearStandingStonesApproach = distToStones < 920 || (this.player.x > 29400 && this.player.y < 1450);
    const ambushPending =
      gameStore.isLlewBrothersQuestComplete() &&
      !gameStore.defeatedSpawnIds.has('northern_road_ambush') &&
      !gameStore.quest.sullivanJoined &&
      !this.ambushIntroInProgress;

    if (
      ambushPending &&
      ((gameStore.isAmbushFallbackEligible() && distToAmbush < 520) || nearStandingStonesApproach)
    ) {
      if (gameStore.crimsonDuskActive) {
        this.disperseCrimsonDuskForAmbush();
        if (distToAmbush < 210 || nearStandingStonesApproach) {
          gameStore.ambushFallbackTimer = AMBUSH_FALLBACK_SECONDS;
        }
      } else if (
        this.ambushPostDuskDelay <= 0 &&
        ((gameStore.isAmbushFallbackEligible() && distToAmbush < 210) || nearStandingStonesApproach)
      ) {
        this.startNorthernRoadAmbushSequence();
        return;
      }
    }

    // Pop-up road conversation approaching Standing Stones (requires Milepost III meeting, northern road ambush, & parting)
    if (
      !this.ambushPartingPending &&
      gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      gameStore.defeatedSpawnIds.has('northern_road_ambush') &&
      gameStore.seenStoryBeats.has('sullivan_temporary_parting') &&
      this.player.x > 29200 &&
      this.player.y < 1150 &&
      !gameStore.seenStoryBeats.has('standing_stones_threshold')
    ) {
      this.playStoryBeat(STORY_BEATS.standing_stones_threshold);
      return;
    }

    // Specific Marker: Llew brothers showdown at the Standing Stones (requires Milepost III meeting, northern road ambush, & parting)
    if (
      !this.ambushPartingPending &&
      gameStore.seenStoryBeats.has('sullivan_first_meeting') &&
      gameStore.defeatedSpawnIds.has('northern_road_ambush') &&
      gameStore.seenStoryBeats.has('sullivan_temporary_parting') &&
      !gameStore.quest.llewAmbushCleared &&
      !gameStore.quest.sullivanJoined &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, STANDING_STONES_CENTER.x, STANDING_STONES_CENTER.y) < 230
    ) {
      if (!gameStore.seenStoryBeats.has('sullivan_ambush')) {
        this.playStoryBeat(STORY_BEATS.sullivan_ambush);
        return;
      }
      if (!this.standingStonesRetryPending) {
        this.triggerStandingStonesReturnShowdown();
        return;
      }
    }

    // Specific Marker: Fog-Crowned Reaver awakening (gated behind ENABLE_AMBIENT_STORY_POPUPS; now woven into the Highland Camp rest event)
    if (
      ENABLE_AMBIENT_STORY_POPUPS &&
      gameStore.quest.sullivanJoined &&
      !gameStore.quest.reaverSlain &&
      !gameStore.seenStoryBeats.has('reaver_awakening') &&
      this.player.x < 29000
    ) {
      this.playStoryBeat(STORY_BEATS.reaver_awakening);
      gameStore.emitHudUpdate();
    }
  }

  private triggerStandingStonesReturnShowdown(): void {
    this.standingStonesRetryPending = true;
    this.notifyStoryEventTriggered(18);
    audioManager.playSfx('click');
    this.moveTarget = null;
    this.moveMarker.setVisible(false);
    this.sullivanBgmActive = true;
    audioManager.playBgm('sullivan');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'Pemberton steps forward between the glowing monoliths, twirling both silver rapiers with a mocking smirk.\n\n' +
        '"Well, well—look who crawled back to the Standing Stones. Back for more pain, Branwen? Patch yourselves up all you like; House Llew will gladly put you in the dirt all over again. Orion, Hawke—let\'s finish this!"',
      actions: [
        {
          label: 'Face the Llew Brothers!',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.sullivanBgmActive = false;
            gameEvents.emit('ui:close-dialogue');
            this.triggerBattle('llew_trio', null);
          },
        },
      ],
    } as DialoguePayload);
  }

  private startHighlandCampRestSequence(tentX: number, tentY: number, fireX: number, fireY: number): void {
    if (this.campRestSequenceActive) return;
    if (gameStore.mounted) {
      this.dismountHorses(false, true);
    }
    this.campRestSequenceActive = true;
    this.storyEventSequenceActive = true;
    this.partySittingAtCamp = true;
    this.moveTarget = null;
    this.moveMarker.setVisible(false);
    this.notifyStoryEventTriggered(40);

    // Ensure Sullivan follower exists and restore HP/WP around the fire
    if (!this.sullivanSprite && gameStore.quest.sullivanJoined) {
      this.spawnSullivanFollower(fireX + 2, fireY - 34);
    }
    if (gameStore.crimsonDuskActive) {
      this.exitCrimsonDusk(true);
    }
    gameStore.restAtShrine();
    gameStore.emitHudUpdate();
    audioManager.playCampfire();

    // Seat Brent, Path, and Sullivan in a cozy triangle right outside the tent around the small cooking fire
    const brentSeatX = fireX - 66;
    const brentSeatY = fireY + 16;
    const pathSeatX = fireX + 68;
    const pathSeatY = fireY + 16;
    const sullivanSeatX = fireX + 2;
    const sullivanSeatY = fireY - 34;

    this.player.anims.stop();
    this.player.setTexture('hero_sitting').setOrigin(0.5, 1).setScale(0.42).setFlipX(false);
    this.player.setPosition(brentSeatX, brentSeatY).setDepth(brentSeatY);
    this.playerShadow.setPosition(brentSeatX, brentSeatY - 2).setScale(0.76, 0.56).setDepth(brentSeatY - 1);

    this.companion.anims.stop();
    this.companion.setTexture('healer_sitting').setOrigin(0.5, 1).setScale(0.34).setFlipX(true);
    this.companion.setPosition(pathSeatX, pathSeatY).setDepth(pathSeatY);
    this.companionShadow.setPosition(pathSeatX, pathSeatY - 2).setScale(0.84, 0.58).setDepth(pathSeatY - 1);

    if (this.sullivanSprite && this.sullivanShadow) {
      this.sullivanSprite.anims.stop();
      this.sullivanSprite.setTexture('companion3_sitting').setOrigin(0.5, 1).setScale(0.24).setFlipX(false);
      this.sullivanSprite.setPosition(sullivanSeatX, sullivanSeatY).setDepth(sullivanSeatY);
      this.sullivanShadow.setPosition(sullivanSeatX, sullivanSeatY - 2).setScale(0.82, 0.58).setDepth(sullivanSeatY - 1);
    }

    // Subtle atmospheric caption while the party rests quietly for 10 seconds
    const restHint = this.add
      .text(tentX, tentY - 148, 'Resting by the cooking fire…', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#ffecc2',
        stroke: '#2a180d',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0)
      .setDepth(fireY + 500);
    this.tweens.add({
      targets: restHint,
      alpha: 0.92,
      duration: 900,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.time.delayedCall(2600, () => {
          if (restHint.active) {
            this.tweens.add({
              targets: restHint,
              alpha: 0,
              duration: 900,
              onComplete: () => restHint.destroy(),
            });
          }
        });
      },
    });

    // Step 1: 10 seconds of quiet sitting around the small cooking fire before talking
    this.time.delayedCall(10000, () => {
      if (!this.scene.isActive()) return;
      const patronBeat = CAMPFIRE_CHATS.find((c) => c.id === 'campfire_patron_twist');

      // Step 2: Light rest conversation (party remains seated around the fire)
      this.playStoryBeat(STORY_BEATS.highland_camp_rest_talk, false, () => {
        const afterCampConversations = () => {
          // Step 4: Wait 8 seconds after the campfire conversation ends (party still seated around the fire)
          this.time.delayedCall(8000, () => {
            if (!this.scene.isActive()) return;
            this.rollInDeepFogAndRumble();
          });
        };

        // Step 3: Chain directly into the Llew brothers' mother / Patron signet discussion (still seated!)
        if (patronBeat) {
          this.playStoryBeat(patronBeat, false, afterCampConversations);
        } else {
          afterCampConversations();
        }
      });
    });
  }

  private spawnDeepFogBands(initialAlphaScale = 0, fadeInMs = 2200, finalAlphaScale = 1): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    for (const b of this.deepFogBands) {
      b.sprite.destroy();
    }
    this.deepFogBands = [];
    for (let i = 0; i < 8; i++) {
      const startX = (i / 8) * (viewW + 420) - 210;
      const baseY = viewH * (0.14 + (i % 4) * 0.24) + Phaser.Math.Between(-24, 24);
      const targetAlpha = Phaser.Math.FloatBetween(0.26, 0.42) * finalAlphaScale;
      const band = this.add
        .image(startX, baseY, 'fog_wisp')
        .setScrollFactor(0)
        .setTint(0xd7e2f2)
        .setScale(Phaser.Math.FloatBetween(3.2, 5.0), Phaser.Math.FloatBetween(1.8, 2.9))
        .setAlpha(targetAlpha * initialAlphaScale)
        .setDepth(7562 + (i % 3));
      this.deepFogBands.push({
        sprite: band,
        speed: Phaser.Math.FloatBetween(20, 40) * (i % 2 === 0 ? 1 : -1),
        baseY,
        amp: Phaser.Math.FloatBetween(8, 18),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        targetAlpha,
      });
      if (fadeInMs > 0 && initialAlphaScale < 1) {
        this.tweens.add({
          targets: band,
          alpha: targetAlpha,
          duration: fadeInMs + i * 140,
          ease: 'Sine.easeOut',
        });
      }
    }
  }

  private rollInDeepFogAndRumble(): void {
    // Roll deep soft watercolor fog across the map & play a strange rumble from nearby
    this.deepFogActive = true;
    audioManager.playDeepRumble();
    this.cameras.main.shake(1750, 0.0055);

    if (this.deepFogOverlayRect) {
      this.tweens.add({
        targets: this.deepFogOverlayRect,
        alpha: 0.36,
        duration: 2400,
        ease: 'Sine.easeInOut',
      });
    }

    // Create drifting layered storybook fog wisps across the viewport
    this.spawnDeepFogBands(0, 2200, 1);

    // Alarmed exclamation marks & Brent, Path, and Sullivan jump back to their feet!
    const spawnAlarmMark = (x: number, y: number, delayMs: number) => {
      this.time.delayedCall(delayMs, () => {
        if (!this.scene.isActive()) return;
        const mark = this.add
          .text(x, y - 118, '!', {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: '34px',
            fontStyle: 'bold',
            color: '#fff4c2',
            stroke: '#4a1812',
            strokeThickness: 6,
          })
          .setOrigin(0.5, 0.5)
          .setDepth(y + 600);
        this.tweens.add({
          targets: mark,
          y: y - 142,
          scaleX: 1.18,
          scaleY: 1.18,
          duration: 220,
          yoyo: true,
          ease: 'Back.easeOut',
          onComplete: () => {
            this.time.delayedCall(700, () => {
              if (mark.active) {
                this.tweens.add({
                  targets: mark,
                  alpha: 0,
                  duration: 320,
                  onComplete: () => mark.destroy(),
                });
              }
            });
          },
        });
      });
    };

    // Stand all three up in alarm slightly after the rumble hits
    this.time.delayedCall(550, () => {
      if (!this.scene.isActive()) return;
      this.partySittingAtCamp = false;
      this.playerFacing = 'right';
      this.companionFacing = 'left';
      this.sullivanFacing = 'down';
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36);
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37);
      this.applySullivanFacing(this.sullivanFacing, false);

      this.playerShadow.setScale(0.72, 0.6);
      this.companionShadow.setScale(0.78, 0.62);
      if (this.sullivanShadow) {
        this.sullivanShadow.setScale(0.75, 0.62);
      }

      const startledSprites: Phaser.GameObjects.Sprite[] = [this.player, this.companion];
      if (this.sullivanSprite) startledSprites.push(this.sullivanSprite);
      startledSprites.forEach((sp, idx) => {
        spawnAlarmMark(sp.x, sp.y, idx * 90);
        this.tweens.add({
          targets: sp,
          y: sp.y - 12,
          duration: 130,
          yoyo: true,
          delay: idx * 70,
          ease: 'Quad.easeOut',
        });
      });
    });

    // Trigger the Fog-Crowned Sanctum questline dialogue right after they stand up in alarm
    this.time.delayedCall(2100, () => {
      if (!this.scene.isActive()) return;
      this.playStoryBeat(STORY_BEATS.reaver_awakening, false, () => {
        gameStore.seenStoryBeats.add('highland_camp_rest_completed');
        gameStore.seenStoryBeats.add('sullivan_crimson_dusk_confession');
        gameStore.seenStoryBeats.add('reaver_awakening');
        gameStore.quest.campRestCompleted = true;
        void gameStore.saveNow();
        gameStore.emitHudUpdate();

        // Let the soft storybook fog linger across the overworld until the Fog-Crowned Sanctum boss is defeated
        if (gameStore.quest.reaverSlain) {
          if (this.deepFogOverlayRect) {
            this.tweens.add({
              targets: this.deepFogOverlayRect,
              alpha: 0,
              duration: 2400,
              ease: 'Sine.easeInOut',
            });
          }
          for (const b of this.deepFogBands) {
            this.tweens.add({
              targets: b.sprite,
              alpha: 0,
              duration: 2400,
              ease: 'Sine.easeInOut',
              onComplete: () => b.sprite.destroy(),
            });
          }
          this.time.delayedCall(2500, () => {
            this.deepFogBands = [];
            this.deepFogActive = false;
          });
        } else {
          if (this.deepFogOverlayRect) {
            this.tweens.add({
              targets: this.deepFogOverlayRect,
              alpha: 0.22,
              duration: 1800,
              ease: 'Sine.easeInOut',
            });
          }
          for (const b of this.deepFogBands) {
            this.tweens.add({
              targets: b.sprite,
              alpha: b.targetAlpha * 0.68,
              duration: 1800,
              ease: 'Sine.easeInOut',
            });
          }
        }

        this.sullivanBgmActive = false;
        audioManager.playBgm(this.getOverworldBgmTrack());
        this.campRestSequenceActive = false;
        this.storyEventSequenceActive = false;
      });
    });
  }

  private triggerCloakedStrangerSighting(): void {
    this.cloakedSightingTriggered = true;
    this.storyEventSequenceActive = true;
    this.notifyStoryEventTriggered(22);

    // Spawn the cloaked figure at a distance down the misty bend, pause clearly in sight, then walk away into silver mist
    const fx = this.player.x + 255;
    const fy = this.player.y + 38;
    const shadow = this.add.image(fx, fy - 2, 'ground_shadow').setScale(0.82, 0.66).setAlpha(0.78).setDepth(fy - 2);
    const mistGlow = this.add
      .image(fx, fy - 48, 'memory_wisp')
      .setScale(2.2, 2.7)
      .setTint(0xa8c2ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.46)
      .setDepth(fy - 1);
    const figure = this.add
      .sprite(fx, fy, 'sullivan')
      .setOrigin(0.5, 1)
      .setScale(0.245)
      .setFlipX(true)
      .setAlpha(0.94)
      .setDepth(fy);

    // Pause clearly looking back so the player doesn't miss the sighting,
    // then turn and walk away northeast using the full walking animation before fading into the fog
    this.time.delayedCall(1450, () => {
      if (!figure.active) {
        this.storyEventSequenceActive = false;
        return;
      }
      figure.setFlipX(false);
      figure.play('sullivan-walk');
      this.tweens.add({
        targets: [figure, shadow, mistGlow],
        x: '+=240',
        y: '-=44',
        duration: 2100,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (!figure.active) {
            this.storyEventSequenceActive = false;
            return;
          }
          this.tweens.add({
            targets: [figure, shadow, mistGlow],
            x: '+=95',
            y: '-=18',
            alpha: 0,
            duration: 950,
            ease: 'Quad.easeIn',
            onComplete: () => {
              figure.destroy();
              shadow.destroy();
              mistGlow.destroy();
              this.storyEventSequenceActive = false;
            },
          });
        },
      });
    });

    // Open the pop-up travel conversation with face portraits while he slips into the fog
    this.time.delayedCall(1650, () => {
      if (!this.dialogueOpen && !this.transitioningToBattle) {
        this.playStoryBeat(STORY_BEATS.cloaked_stranger_sighting);
      } else {
        gameStore.seenStoryBeats.add('cloaked_stranger_sighting');
        void gameStore.saveNow();
      }
    });
  }

  private triggerMorwenManorKeepsakeEncounter(): void {
    gameStore.seenStoryBeats.add('morwen_manor_keepsake_encounter');
    if (!gameStore.quest.sullivanJoined) {
      gameStore.quest.metMorwenBeforeSullivan = true;
    }
    this.notifyStoryEventTriggered(22);
    void gameStore.saveNow();

    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    // Materialize Morwen's translucent ghostly apparition gently ahead of the party in the manor mist
    const mx = Phaser.Math.Clamp(this.player.x + (this.facingRight ? 132 : -132), 180, WORLD_WIDTH - 180);
    const my = Phaser.Math.Clamp(this.player.y + 18, WORLD_MIN_Y + 180, WORLD_HEIGHT - 140);
    this.spawnGatherBurst(mx, my - 46, 0xc8dcff);

    const glow = this.add
      .image(mx, my - 48, 'memory_wisp')
      .setScale(2.1, 2.5)
      .setTint(0xb6d0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(my - 1);
    const apparition = this.add
      .image(mx, my, 'morwen')
      .setOrigin(0.5, 1)
      .setScale(0.25)
      .setFlipX(this.player.x > mx)
      .setAlpha(0)
      .setDepth(my);

    this.tweens.add({
      targets: apparition,
      alpha: 0.88,
      duration: 620,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: glow,
      alpha: 0.44,
      duration: 620,
      ease: 'Sine.easeOut',
    });

    const fadeOutApparition = () => {
      if (!apparition.active) return;
      this.tweens.add({
        targets: [apparition, glow],
        alpha: 0,
        y: '-=28',
        duration: 950,
        ease: 'Sine.easeIn',
        onComplete: () => {
          apparition.destroy();
          glow.destroy();
        },
      });
    };

    const openKeepsakeDialogue = () => {
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      const restoreBgm = () => {
        if (this.sullivanBgmActive) {
          this.sullivanBgmActive = false;
          audioManager.playBgm(this.getOverworldBgmTrack());
        }
      };

      const finishKeepsakeHandover = (brentOpening: string) => {
        audioManager.playSfx('click');
        // Hand Morwen her embroidered handkerchief (remove from inventory) and advance Deep Investigation to Stage 8
        gameStore.quest.hasMorwenKeepsake = false;
        if (!gameStore.quest.easternGateUnlocked && (gameStore.quest.deepInvestigationStage ?? 0) >= 6) {
          gameStore.quest.deepInvestigationStage = 8;
        }
        gameStore.emitHudUpdate();
        void gameStore.saveNow();

        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Brent & Morwen',
          portrait: 'morwen',
          speakerTone: 'morwen',
          body:
            brentOpening +
            '\n\nBrent gently holds out the folded linen handkerchief stitched with her name. As Morwen\'s translucent fingers close around it, the keepsake shimmers softly with silver light and vanishes into her grasp.\n\n' +
            'Morwen\'s eyes fill with quiet remorse and gratitude: "Oh... I am truly sorry. Frightening the people of Briarhollow was never my intention—I only wandered these hills searching for the one who belonged to this house. I promise you I will not scare the townsfolk anymore. Thank you for bringing this back to me..."\n\n' +
            'With a soft sigh like wind through silver leaves, Morwen\'s apparition dissolves peacefully into the mist.\n\n' +
            '✦ Handed Over: Embroidered Handkerchief ("Morwen")',
          actions: [
            {
              label: 'Watch Her Fade Into the Mist',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                fadeOutApparition();
                restoreBgm();
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent Branwen • Deep Investigation',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  body:
                    'Brent exhales softly as the ridge grows calm and bright once more, then turns to Path with a relieved nod.\n\n' +
                    '"She wasn\'t trying to hurt anyone at all—she just wanted peace. Let\'s head back to Briarhollow and report back to Elder Halvard so he knows the hills are safe."\n\n' +
                    '✦ Quest Updated: Deep Investigation — Report back to Elder Halvard in Briarhollow Square (highlighted on your World Map).',
                  actions: [
                    {
                      label: "Let's report back to the Elder.",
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
      };

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Morwen • Spectral Noblewoman',
        portrait: 'morwen',
        speakerTone: 'morwen',
        body:
          'A hush falls over the misty ridge as a pale, silver-lit figure drifts out of the fog a few paces ahead—a sorrowful young noblewoman whose gown trails like starlight in the breeze. Her eyes widen softly as she looks from the manor doors behind you to Brent\'s satchel.\n\n' +
          '"Wait... you stepped inside those silent halls. And you are carrying—oh, heavens... the linen handkerchief I stitched with my own name, Morwen. He kept it in his keepsake chest all these years?"\n\n' +
          'Her ghostly hand rises near her heart, trembling with a mixture of grief and fragile warmth.',
        actions: [
          {
            label: 'Tell her she\'s scaring the townspeople & return her keepsake',
            primary: true,
            onClick: () =>
              finishKeepsakeHandover(
                'Brent speaks gently, keeping his tone kind: "We found this inside the manor\'s keepsake box, Morwen. The people back in Briarhollow have been seeing you weeping in the hills—it\'s been scaring the townsfolk and keeping the watch on edge. Here—this belongs to you."'
              ),
          },
          {
            label: 'Explain gently why you came & hand her the handkerchief',
            onClick: () =>
              finishKeepsakeHandover(
                'Brent nods softly as Path lowers his oak staff: "We came up to the manor because the townspeople in Briarhollow were frightened by a weeping spirit in the hills. We didn\'t realize it was you—and we found your keepsake inside. Please, take it back."'
              ),
          },
        ],
      } as DialoguePayload);
    };

    if (!gameStore.seenStoryBeats.has('morwen_first_cutscene')) {
      gameStore.seenStoryBeats.add('morwen_first_cutscene');
      void gameStore.saveNow();
      this.sullivanBgmActive = true;
      audioManager.playBgm('sullivan');
      gameEvents.emit('ui:play-cutscene', {
        panels: MORWEN_MEET_CUTSCENE_PANELS,
        finishLabel: 'Speak with the Spirit',
        onComplete: () => {
          if (!this.transitioningToBattle) {
            openKeepsakeDialogue();
          }
        },
      });
      return;
    }

    openKeepsakeDialogue();
  }

  private triggerLlewGateHeckleScene(): void {
    gameStore.seenStoryBeats.add('llew_gate_heckle_scene');
    this.notifyStoryEventTriggered(22);
    void gameStore.saveNow();

    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    // Clear any stale heckle sprites before spawning
    for (const o of this.gateHeckleLlewVisuals) {
      if (o && o.scene) o.destroy();
    }
    this.gateHeckleLlewVisuals = [];

    // Position the three rival brothers on the west side of Watchpost Gate heckling Gate Warden Fenwick (at ~22704, 1104)
    const fenwickX = 22704;
    const fenwickY = 1104;
    const specs: Array<{ key: 'pemberton' | 'orion' | 'hawke'; x: number; y: number; scale: number; shW: number; shH: number }> = [
      { key: 'pemberton', x: fenwickX - 88, y: fenwickY + 14, scale: 0.245, shW: 0.75, shH: 0.6 },
      { key: 'orion', x: fenwickX - 134, y: fenwickY - 34, scale: 0.275, shW: 0.9, shH: 0.65 },
      { key: 'hawke', x: fenwickX - 132, y: fenwickY + 58, scale: 0.184, shW: 0.58, shH: 0.5 },
    ];
    for (const s of specs) {
      const shadow = this.add.image(s.x, s.y - 2, 'ground_shadow').setScale(s.shW, s.shH).setDepth(s.y - 1);
      const sprite = this.add.sprite(s.x, s.y, s.key).setOrigin(0.5, 1).setScale(s.scale).setDepth(s.y);
      this.applyRivalBrotherPose(sprite, s.key, fenwickX - s.x, fenwickY - s.y, false, s.scale);
      this.gateHeckleLlewVisuals.push(shadow, sprite);
    }

    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'The Llew Brothers & Gate Warden Fenwick',
      portrait: 'llew_trio',
      speakerTone: 'llew',
      body:
        'Raised voices carry through the mist beside Watchpost Gate. Pemberton, Orion, and Hawke stand glaring at Gate Warden Fenwick, visibly fuming as the timber crossbars block their way east.\n\n' +
        'Pemberton snaps, tapping his silver hilt in irritation: "Unbar this ridiculous fence at once, watchman! House Llew is on a sanctioned hunt—every minute you hold us back lets our quarry slip further down the eastern highway!"\n\n' +
        'Orion scowls, hefting his battleaxe: "Yeah! Move aside before we climb right over your timber posts!"\n\n' +
        'Hawke mutters darkly: "Honestly, Pem, this gatekeeper hasn\'t budged an inch..."\n\n' +
        'Gate Warden Fenwick plants his iron-shod pike calmly on the cobbles without blinking: "Save your breath, House Llew. Nobody crosses The Watchpost Line without Elder Halvard\'s sealed permission—and shouting louder won\'t conjure a wax seal."',
      actions: [
        {
          label: 'Step Forward & Show Fenwick Elder Halvard\'s Letter',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.openGateWardenFenwickDialogue();
          },
        },
        {
          label: 'Approach the Gate Yourself',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openJournalDialogue(): void {
    audioManager.playSfx('click');
    const s = gameStore.stats;
    const c = gameStore.companion;
    const sul = gameStore.sullivan;
    const q = gameStore.quest;
    const sulLine = q.sullivanJoined
      ? `Sullivan — Wandering Mystic (Lv. ${sul.level})\nHP: ${sul.hp}/${sul.maxHp}  |  WP: ${sul.mp}/${sul.maxMp}  |  ATK: ${sul.atk}  |  ECHO: ${sul.resonancePower}\n`
      : '';
    const morwenStage = q.morwenCurseQuestStage ?? 0;
    const morwenQuestLine =
      morwenStage === 1
        ? '\n\nQuest — Freeing Morwen (Step 1/3):\n• Inspect the Whispering Ridge Lantern north of Briarhollow Village with Sullivan.'
        : morwenStage === 2
          ? '\n\nQuest — Freeing Morwen (Step 2/3):\n• Enter Briarhollow Library and ask Archivist Maren about the Lantern-Bind curse.'
          : morwenStage === 3
            ? gameStore.seenStoryBeats.has('morwen_first_seal_broken')
              ? '\n\nQuest — Freeing Morwen:\n• First Binding Seal Shattered! Morwen\'s spirit is awakening for the road ahead.'
              : '\n\nQuest — Freeing Morwen (Step 3/3):\n• Return to the Whispering Ridge Lantern with the Liturgy of the Unbound Lantern.'
            : '';
    const body =
      `Brent Branwen — Novice Hunter (Lv. ${s.level})\n` +
      `HP: ${s.hp}/${s.maxHp}  |  WP: ${s.mp}/${s.maxMp}  |  ATK: ${s.atk}  |  DEF: ${s.def}\n` +
      `Path Dunning — Gentle Healer (Lv. ${c.level})\n` +
      `HP: ${c.hp}/${c.maxHp}  |  WP: ${c.mp}/${c.maxMp}  |  ATK: ${c.atk}  |  MEND: ${c.healPower}  (Battle Staff)\n` +
      sulLine +
      `XP: ${s.xp}/${s.nextXp}  |  Coin: ${s.coin}  |  Traveler's Cordials: ${s.potions}\n\n` +
      `Quest — Clear the Foggy Road:\n` +
      `• Banish Restless Ghouls: ${q.ghoulsSlain}/${q.ghoulsTarget}\n` +
      `• Banish Wandering Phantoms: ${q.phantomsSlain}/${q.phantomsTarget}\n` +
      `• Banish Fog-Crowned Reaver: ${q.reaverSlain ? 'Complete' : '0/1 (North Standing Stones)'}` +
      morwenQuestLine;

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Hunter's Journal",
      body,
      portrait: q.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'neutral',
      actions: [
        {
          label: 'Close Journal',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private triggerBattle(kind: EnemyKind, spawnId: string | null): void {
    if (this.transitioningToBattle) return;
    this.transitioningToBattle = true;
    this.moveTarget = null;
    this.moveMarker.setVisible(false);
    gameStore.playerPos = { x: this.player.x, y: this.player.y };

    audioManager.playSfx('encounter');
    this.cameras.main.flash(320, 240, 230, 200);
    this.time.delayedCall(260, () => {
      this.scene.start('BattleScene', { enemyKind: kind, spawnId });
    });
  }

  private readGamepadAxes(): { x: number; y: number; interact: boolean } {
    let x = 0;
    let y = 0;
    let interact = false;
    try {
      const pads = navigator.getGamepads?.() ?? [];
      for (const pad of pads) {
        if (!pad) continue;
        if (Math.abs(pad.axes[0] ?? 0) > 0.22) x = pad.axes[0];
        if (Math.abs(pad.axes[1] ?? 0) > 0.22) y = pad.axes[1];
        if (pad.buttons[14]?.pressed) x = -1;
        if (pad.buttons[15]?.pressed) x = 1;
        if (pad.buttons[12]?.pressed) y = -1;
        if (pad.buttons[13]?.pressed) y = 1;
        if (pad.buttons[0]?.pressed) interact = true;
      }
    } catch {
      // Ignore
    }
    return { x, y, interact };
  }

  private applyCharacterFacing(
    sprite: Phaser.GameObjects.Sprite,
    isBrent: boolean,
    dir: 'left' | 'right' | 'up' | 'down',
    moving: boolean,
    baseScale: number,
    running = false,
    mounted = false
  ): void {
    if (!sprite || !sprite.active || !sprite.anims) return;
    const scaleX = isBrent ? baseScale : baseScale * 0.86;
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
              : dir === 'left' || dir === 'right'
                ? 140
                : dir === 'up'
                  ? 134
                  : 136) * LLEW_MOUNTED_SCALE_MULT;
        const baseS = targetH / Math.max(1, fh);
        const seatOriginY = getMountedRiderSeatOriginY(bro, dir, moving, isSprinting, 'overworld');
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
      const targetH = bro === 'orion' ? 132 : bro === 'hawke' ? 104 : 126;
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
      // Never play walking/running leg animations while seated on horseback
      if (sprite.anims.isPlaying) {
        sprite.anims.stop();
      }
      const riderId: MountedRiderId = isBrent ? 'brent' : 'path';
      const strideFreq = isSprinting ? 13 : 9.5;
      const stridePhase = this.elapsed * strideFreq;
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.032 : 0.022)
        : Math.sin(this.elapsed * 2.4) * 0.008;
      const mStoryBrentLift = gameStore.isMergedStoryActive() && riderId === 'brent' ? 0.045 : 0;
      const seatOriginY = getMountedRiderSeatOriginY(riderId, dir, moving, isSprinting, 'overworld') + mStoryBrentLift;

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const seatedKey = isBrent ? 'brent_mounted_side' : 'path_mounted_side';
        const fallbackKey = isBrent ? 'brent' : 'path_dunning';
        const texKey = this.textures.exists(seatedKey) ? seatedKey : fallbackKey;
        if (sprite.texture.key !== texKey) {
          sprite.setTexture(texKey);
        }
        const seatedScale = isBrent ? 0.39 : 0.32;
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(seatedScale, seatedScale * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        const forwardLean = moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 4.2 : 2.2) : 0;
        const reinsSway = moving
          ? Math.sin(stridePhase) * (isSprinting ? 2.4 : 1.5)
          : Math.sin(this.elapsed * 2.4) * 0.65;
        sprite.setAngle(forwardLean + reinsSway);
      } else {
        sprite.setFlipX(false);
        const seatedKey = isBrent
          ? dir === 'up'
            ? 'brent_mounted_back'
            : 'brent_mounted_front'
          : dir === 'up'
            ? 'path_mounted_back'
            : 'path_mounted_front';
        const fallbackKey = isBrent
          ? dir === 'up'
            ? 'brent_back'
            : 'brent_front'
          : dir === 'up'
            ? 'path_back'
            : 'path_front';
        const texKey = this.textures.exists(seatedKey) ? seatedKey : fallbackKey;
        if (sprite.texture.key !== texKey) {
          sprite.setTexture(texKey);
        }
        const seatedScaleY = isBrent
          ? dir === 'up'
            ? 0.27
            : 0.38
          : dir === 'up'
            ? 0.32
            : 0.37;
        const seatedScaleX = isBrent
          ? dir === 'up'
            ? 0.27
            : 0.345
          : dir === 'up'
            ? 0.30
            : 0.345;
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(seatedScaleX, seatedScaleY * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        const lateralSway = moving
          ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.6 : 1.7)
          : Math.sin(this.elapsed * 2.2) * 0.65;
        sprite.setAngle(lateralSway);
      }
      return;
    }

    sprite.setOrigin(0.5, 1);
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
        if (sprite.texture.key !== poseKey && this.textures.exists(poseKey)) {
          sprite.setTexture(poseKey);
        }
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
        if (sprite.anims.isPlaying) {
          sprite.anims.stop();
        }
        const idleKey = isBrent
          ? 'brent'
          : dir === 'left' && this.textures.exists('path_stand_west')
            ? 'path_stand_west'
            : 'path_dunning';
        const flip = dir === 'left' && (isBrent || idleKey !== 'path_stand_west');
        const comp = isBrent ? 1 : getPartyAnimScaleComp(idleKey);
        sprite.setFlipX(flip);
        sprite.setScale(scaleX * comp, baseScale * comp);
        if (sprite.texture.key !== idleKey) {
          sprite.setTexture(idleKey);
        }
      }
      return;
    }

    // Vertical facing (up = back view, down = front view) with full multi-frame walk & run animations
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
      if (sprite.anims.isPlaying) {
        sprite.anims.stop();
      }
      const idleKey = isBrent
        ? dir === 'up'
          ? 'brent_back'
          : 'brent_front'
        : dir === 'up'
          ? 'path_back'
          : 'path_front';
      const comp = isBrent ? 1 : getPartyAnimScaleComp(idleKey);
      sprite.setScale(scaleX * comp, baseScale * comp);
      if (sprite.texture.key !== idleKey) {
        sprite.setTexture(idleKey);
      }
    }
  }

  private resolveFacing(
    vx: number,
    vy: number,
    current: 'left' | 'right' | 'up' | 'down',
    threshold: number
  ): 'left' | 'right' | 'up' | 'down' {
    const ax = Math.abs(vx);
    const ay = Math.abs(vy);
    if (ax <= threshold && ay <= threshold) return current;
    const isVert = current === 'up' || current === 'down';
    // Hysteresis deadband prevents rapid flipping between vertical & horizontal during diagonal riding
    if (isVert) {
      if (ax > ay * 1.45 && ax > threshold) {
        return vx > 0 ? 'right' : 'left';
      }
      if (ay > threshold) {
        return vy < 0 ? 'up' : 'down';
      }
      return current;
    }
    if (ay > ax * 1.45 && ay > threshold) {
      return vy < 0 ? 'up' : 'down';
    }
    if (ax > threshold) {
      return vx > 0 ? 'right' : 'left';
    }
    return current;
  }

  private updateMountedPartyFollow(dt: number, leadMoving: boolean, running: boolean): void {
    const mountedMembers = gameStore.getMountedMembers();
    if (mountedMembers.length === 0 || !this.player) return;

    // Record breadcrumbs along the lead rider's path (capacity 96 => ~768px trail for up to 3 spaced horses)
    const last = this.pathTrail[this.pathTrail.length - 1];
    if (!last || Phaser.Math.Distance.Between(last.x, last.y, this.player.x, this.player.y) > 8) {
      this.pathTrail.push({ x: this.player.x, y: this.player.y });
      if (this.pathTrail.length > 144) {
        this.pathTrail.shift();
      }
    }

    const pemAbsent = gameStore.isPembertonAbsent();
    const leadMember = mountedMembers[0];
    const backSign = this.facingRight ? -1 : 1;
    const fwdX = this.playerFacing === 'right' ? 1 : this.playerFacing === 'left' ? -1 : 0;
    const fwdY = this.playerFacing === 'down' ? 1 : this.playerFacing === 'up' ? -1 : 0;
    const isVerticalHeading = fwdY !== 0;

    const getMemberSprite = (m: PartyMemberId): Phaser.GameObjects.Sprite | null =>
      pemAbsent
        ? m === 'path'
          ? this.player
          : m === 'sullivan'
            ? this.companion
            : null
        : m === 'brent'
          ? this.player
          : m === 'path'
            ? this.companion
            : this.sullivanSprite;
    const getMemberShadow = (m: PartyMemberId): Phaser.GameObjects.Image | null =>
      pemAbsent
        ? m === 'path'
          ? this.playerShadow
          : m === 'sullivan'
            ? this.companionShadow
            : null
        : m === 'brent'
          ? this.playerShadow
          : m === 'path'
            ? this.companionShadow
            : this.sullivanShadow;

    // 1. Place the lead mounted member directly at the movement anchor (this.player.x, this.player.y)
    if (!pemAbsent && leadMember === 'path' && this.companion) {
      this.companion.setPosition(this.player.x, this.player.y).setDepth(this.player.y);
      this.companionFacing = this.playerFacing;
      if (this.companionFacing === 'left' || this.companionFacing === 'right') {
        this.companionFacingRight = this.companionFacing === 'right';
      }
      this.applyCharacterFacing(this.companion, false, this.companionFacing, leadMoving, 0.37, running, true);
      this.companionShadow
        ?.setPosition(this.companion.x, this.companion.y + 26)
        .setScale(1.48, 0.77)
        .setDepth(this.companion.y - 2);
    } else if (!pemAbsent && leadMember === 'sullivan' && this.sullivanSprite) {
      this.sullivanSprite.setPosition(this.player.x, this.player.y).setDepth(this.player.y);
      this.sullivanFacing = this.playerFacing;
      this.applySullivanFacing(this.sullivanFacing, leadMoving, running, true);
      this.sullivanShadow
        ?.setPosition(this.sullivanSprite.x, this.sullivanSprite.y + 26)
        .setScale(1.48, 0.77)
        .setDepth(this.sullivanSprite.y - 2);
    }

    // Defensive guard: ensure every active mounted member has a live horse sprite underneath them
    const missingMountSprite = pemAbsent
      ? (mountedMembers.includes('path') && (!this.brentMountSprite || !this.brentMountSprite.active)) ||
        (mountedMembers.includes('sullivan') && Boolean(this.companion) && (!this.pathMountSprite || !this.pathMountSprite.active))
      : (mountedMembers.includes('brent') && (!this.brentMountSprite || !this.brentMountSprite.active)) ||
        (mountedMembers.includes('path') && Boolean(this.companion) && (!this.pathMountSprite || !this.pathMountSprite.active)) ||
        (mountedMembers.includes('sullivan') && Boolean(this.sullivanSprite) && (!this.sullivanMountSprite || !this.sullivanMountSprite.active));
    if (missingMountSprite) {
      this.syncMountedSprites();
    }

    // Keep track of placed mounted rider positions for pairwise spacing enforcement
    const placedPositions: Array<{ x: number; y: number }> = [{ x: this.player.x, y: this.player.y }];
    const MIN_HORSE_SPACING = 172;

    // 2. Move trailing mounted riders behind the lead rider (always keeping lead rider in front!)
    for (let slotIdx = 1; slotIdx < mountedMembers.length; slotIdx++) {
      const member = mountedMembers[slotIdx];
      const sprite = getMemberSprite(member);
      const shadow = getMemberShadow(member);
      if (!sprite) continue;

      const isCompanionSlot = pemAbsent ? member === 'sullivan' : member === 'path';
      const isThirdSlot = !pemAbsent && member === 'sullivan';

      const followDist = isVerticalHeading
        ? slotIdx === 1
          ? 168
          : 340
        : slotIdx === 1
          ? 196
          : 196 + (slotIdx - 1) * 215;
      const staggerX = isVerticalHeading ? (slotIdx % 2 === 1 ? 26 : -26) : 0;
      const staggerY = isVerticalHeading ? 0 : slotIdx % 2 === 1 ? 16 : -12;
      const fallbackDx = isVerticalHeading ? staggerX : -fwdX * followDist;
      const fallbackDy = isVerticalHeading ? -fwdY * followDist : staggerY;

      let target = {
        x: Phaser.Math.Clamp(this.player.x + fallbackDx, 70, WORLD_WIDTH - 70),
        y: Phaser.Math.Clamp(this.player.y + fallbackDy, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70),
      };

      // Only follow a breadcrumb if it lies behind the lead rider's current heading;
      // otherwise steer directly to the trailing formation slot so the lead rider stays in front on turns/reversals.
      let accum = 0;
      for (let i = this.pathTrail.length - 1; i > 0; i--) {
        const a = this.pathTrail[i];
        const b = this.pathTrail[i - 1];
        accum += Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (accum >= followDist) {
          const behindDot = (b.x - this.player.x) * -fwdX + (b.y - this.player.y) * -fwdY;
          if (behindDot >= followDist * 0.45) {
            target = {
              x: Phaser.Math.Clamp(b.x + staggerX, 70, WORLD_WIDTH - 70),
              y: Phaser.Math.Clamp(b.y + staggerY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70),
            };
          }
          break;
        }
      }

      const prevX = sprite.x;
      const prevY = sprite.y;
      const distFromLead = Phaser.Math.Distance.Between(this.player.x, this.player.y, sprite.x, sprite.y);
      const maxSep = 560 + slotIdx * 200;
      const dx = target.x - sprite.x;
      const dy = target.y - sprite.y;
      const dist = Math.hypot(dx, dy);

      let riderMoving = false;
      let riderFacing = isCompanionSlot ? this.companionFacing : this.sullivanFacing;
      let mvX = 0;
      let mvY = 0;

      if (distFromLead > maxSep) {
        sprite.setPosition(target.x, target.y);
        riderFacing = this.playerFacing;
      } else if (dist > 14) {
        // Each horse has its own bond-scaled natural pace, with smooth proportional catch-up
        // so horses with lower bond still keep cleanly together in party formation without lagging behind.
        const riderBondMult = gameStore.getMountSpeedMultiplier(member);
        const naturalPace = (running ? 600 : 470) * riderBondMult;
        const catchupBoost = dist > 64 ? 64 * 1.5 + (dist - 64) * 3.1 : dist * 1.5;
        const followSpeed = Math.min(980, naturalPace + catchupBoost);
        const step = Math.min(dist, followSpeed * dt);
        mvX = (dx / dist) * step;
        mvY = (dy / dist) * step;
        const nx = Phaser.Math.Clamp(sprite.x + mvX, 70, WORLD_WIDTH - 70);
        const ny = Phaser.Math.Clamp(sprite.y + mvY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
        if (!this.isBlockedBySolidProps(nx, sprite.y, 12)) {
          sprite.x = nx;
        }
        if (!this.isBlockedBySolidProps(sprite.x, ny, 12)) {
          sprite.y = ny;
        }
        riderMoving = Math.hypot(sprite.x - prevX, sprite.y - prevY) > 0.35;
        if (riderMoving) {
          riderFacing = this.resolveFacing(mvX, mvY, riderFacing, 0.35);
        }
      }

      // Pairwise horse separation guard so horses never stack or overlap,
      // biased behind the lead heading so followers are never pushed ahead of the lead rider.
      const minSpacing = isThirdSlot || slotIdx >= 2 ? 215 : MIN_HORSE_SPACING;
      for (const other of placedPositions) {
        const sx = sprite.x - other.x;
        const sy = sprite.y - other.y;
        const sDist = Math.hypot(sx, sy);
        if (sDist < minSpacing) {
          const aheadOfOther = sx * fwdX + sy * fwdY > 0;
          const pushAng =
            sDist > 0.01 && !aheadOfOther
              ? Math.atan2(sy, sx)
              : Math.atan2(fallbackDy || (slotIdx % 2 === 1 ? 14 : -10), fallbackDx || backSign * minSpacing);
          const pushX = Phaser.Math.Clamp(other.x + Math.cos(pushAng) * minSpacing, 70, WORLD_WIDTH - 70);
          const pushY = Phaser.Math.Clamp(other.y + Math.sin(pushAng) * minSpacing, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
          if (!this.isBlockedBySolidProps(pushX, pushY, 12)) {
            sprite.setPosition(pushX, pushY);
          }
        }
      }

      // Prevent followers from facing backwards or sticking on the wrong axis during diagonal rides:
      // keep follower rider & horse facing aligned cleanly with the lead heading on diagonal and settled rides.
      const oppositeVertical =
        (this.playerFacing === 'up' && riderFacing === 'down') ||
        (this.playerFacing === 'down' && riderFacing === 'up');
      if (oppositeVertical) {
        riderFacing = this.playerFacing;
      } else if (isVerticalHeading && leadMoving && Math.abs(mvX) <= Math.abs(mvY) * 1.4) {
        riderFacing = this.playerFacing;
      } else if (!isVerticalHeading && leadMoving && Math.abs(mvY) <= Math.abs(mvX) * 1.4 && Math.abs(mvX) > 0.35) {
        riderFacing = mvX < 0 ? 'left' : 'right';
      } else if (!riderMoving && !leadMoving) {
        riderFacing = this.playerFacing;
      }

      placedPositions.push({ x: sprite.x, y: sprite.y });

      if (isCompanionSlot) {
        this.companionFacing = riderFacing;
        if (riderFacing === 'left' || riderFacing === 'right') {
          this.companionFacingRight = riderFacing === 'right';
        }
        this.applyCharacterFacing(sprite, false, this.companionFacing, riderMoving, 0.37, running, true);
      } else if (isThirdSlot) {
        this.sullivanFacing = riderFacing;
        this.applySullivanFacing(this.sullivanFacing, riderMoving, running, true);
      }

      sprite.setDepth(sprite.y);
      shadow
        ?.setPosition(sprite.x, sprite.y + 26)
        .setScale(1.46, 0.76)
        .setDepth(sprite.y - 2);
    }

    // 3. Quietly keep unmounted (hidden) members synced near the party so dismounting feels seamless
    const compMemberId: PartyMemberId = pemAbsent ? 'sullivan' : 'path';
    if (!mountedMembers.includes(compMemberId) && this.companion) {
      this.companion.setPosition(this.player.x + backSign * 58, this.player.y + 8);
      this.companionShadow?.setPosition(this.companion.x, this.companion.y - 2);
    }
    if (!pemAbsent && !mountedMembers.includes('sullivan') && this.sullivanSprite) {
      this.sullivanSprite.setPosition(this.player.x + backSign * 102, this.player.y + 12);
      this.sullivanShadow?.setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2);
    }

    // 4. Sync Sullivan's veiled glow ONLY if Sullivan is actually in the third slot & Crimson Dusk is active (never on Nick or Hawke!)
    if (
      this.sullivanSprite &&
      mountedMembers.includes('sullivan') &&
      gameStore.quest.sullivanJoined &&
      gameStore.crimsonDuskActive &&
      !this.sullivanTransformAnimActive &&
      !gameStore.isNickActiveInParty() &&
      !gameStore.isLlewPartyActive()
    ) {
      if (!this.sullivanVeiledGlow || !this.sullivanVeiledGlow.active) {
        this.sullivanVeiledGlow = this.add
          .image(this.sullivanSprite.x, this.sullivanSprite.y - 54, 'memory_wisp')
          .setTint(0xd8ecff)
          .setBlendMode(Phaser.BlendModes.ADD);
      }
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
      this.sullivanVeiledGlow
        .setVisible(true)
        .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 56)
        .setScale(2.85 + pulse * 0.75, 3.55 + pulse * 0.85)
        .setAlpha(0.68 + pulse * 0.28)
        .setDepth(9512);
    } else if (this.sullivanVeiledGlow && this.sullivanVeiledGlow.active) {
      this.sullivanVeiledGlow.setVisible(false);
    }
  }

  private updateCompanionFollow(dt: number, running = false, partyMounted = false, companionMounted = false): void {
    // Record Brent's breadcrumbs whenever he moves more than 8px
    const last = this.pathTrail[this.pathTrail.length - 1];
    if (!last || Phaser.Math.Distance.Between(last.x, last.y, this.player.x, this.player.y) > 8) {
      this.pathTrail.push({ x: this.player.x, y: this.player.y });
      if (this.pathTrail.length > 96) {
        this.pathTrail.shift();
      }
    }

    // Find a follow point behind Brent along the trail (wider spacing on horseback so mounts don't crowd)
    const mountedSpacing = companionMounted || partyMounted;
    const followDist = mountedSpacing ? 114 : 64;
    const idleFollowX = mountedSpacing ? 110 : 62;
    let followTarget = { x: this.player.x + (this.facingRight ? -idleFollowX : idleFollowX), y: this.player.y + 8 };
    let accum = 0;
    for (let i = this.pathTrail.length - 1; i > 0; i--) {
      const a = this.pathTrail[i];
      const b = this.pathTrail[i - 1];
      accum += Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
      if (accum >= followDist) {
        followTarget = b;
        break;
      }
    }

    const findSafeCatchupPos = (preferredX: number, preferredY: number, backDist: number): { x: number; y: number } => {
      const backDx =
        this.playerFacing === 'left' ? backDist : this.playerFacing === 'right' ? -backDist : 0;
      const backDy =
        this.playerFacing === 'up' ? backDist : this.playerFacing === 'down' ? -backDist : 8;
      const candidates = [
        { x: preferredX, y: preferredY },
        { x: this.player.x + backDx, y: this.player.y + backDy },
        { x: this.player.x + backDx * 0.65, y: this.player.y + backDy * 0.65 },
        { x: this.player.x - backDy * 0.6, y: this.player.y + backDx * 0.6 },
        { x: this.player.x + backDy * 0.6, y: this.player.y - backDx * 0.6 },
      ];
      for (const c of candidates) {
        const cx = Phaser.Math.Clamp(c.x, 70, WORLD_WIDTH - 70);
        const cy = Phaser.Math.Clamp(c.y, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
        if (
          isInsideWorldBounds(cx, cy, 70) &&
          !this.isBlockedBySolidProps(cx, cy, 12) &&
          !this.isBlockedByWater(cx, cy, 10, false)
        ) {
          return { x: cx, y: cy };
        }
      }
      return { x: this.player.x, y: this.player.y };
    };

    const compPlayerDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, this.companion.x, this.companion.y);
    const maxCompSeparation = mountedSpacing ? 420 : 320;
    const dx = followTarget.x - this.companion.x;
    const dy = followTarget.y - this.companion.y;
    const dist = Math.hypot(dx, dy);

    if (compPlayerDist > maxCompSeparation) {
      const safePos = findSafeCatchupPos(followTarget.x, followTarget.y, mountedSpacing ? 84 : 52);
      this.companion.setPosition(safePos.x, safePos.y);
      this.companionFacing = this.playerFacing;
      if (this.companionFacing === 'left' || this.companionFacing === 'right') {
        this.companionFacingRight = this.companionFacing === 'right';
      }
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, companionMounted);
    } else if (dist > 14) {
      const followSpeed = partyMounted
        ? Math.min(760, (running ? 560 : 440) + dist * 2.2)
        : running
          ? Math.min(460, 320 + dist * 1.25)
          : Math.min(265, 195 + dist * 0.95);
      const step = Math.min(dist, followSpeed * dt);
      const mvX = (dx / dist) * step;
      const mvY = (dy / dist) * step;
      const nextCompX = Phaser.Math.Clamp(this.companion.x + mvX, 70, WORLD_WIDTH - 70);
      const nextCompY = Phaser.Math.Clamp(this.companion.y + mvY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
      if (!this.isBlockedBySolidProps(nextCompX, this.companion.y, 12)) {
        this.companion.x = nextCompX;
      }
      if (!this.isBlockedBySolidProps(this.companion.x, nextCompY, 12)) {
        this.companion.y = nextCompY;
      }

      this.companionFacing = this.resolveFacing(mvX, mvY, this.companionFacing, 0.35);
      if (this.companionFacing === 'left' || this.companionFacing === 'right') {
        this.companionFacingRight = this.companionFacing === 'right';
      }
      this.applyCharacterFacing(this.companion, false, this.companionFacing, true, 0.37, running, companionMounted);
    } else {
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, companionMounted);
    }

    this.companion.setDepth(this.companion.y);
    this.companionShadow
      .setPosition(this.companion.x, this.companion.y + (companionMounted ? 26 : -2))
      .setScale(companionMounted ? 1.46 : 0.84, companionMounted ? 0.76 : 0.68)
      .setDepth(this.companion.y - 2);

    // Smoothly move third party member behind companion once joined — stays with the party just like Path and teleports in behind if stuck or separated
    if (this.sullivanSprite && this.sullivanShadow) {
      const sullivanMounted = Boolean(partyMounted && this.sullivanMountSprite && gameStore.getMount('sullivan'));
      const sulIdleX = mountedSpacing ? 206 : running ? 116 : 94;
      const sulFollowDist = mountedSpacing ? 362 : running ? 222 : 188;
      let sulTarget = { x: this.companion.x + (this.companionFacingRight ? -sulIdleX : sulIdleX), y: this.companion.y + 8 };
      let sulAccum = 0;
      for (let i = this.pathTrail.length - 1; i > 0; i--) {
        const a = this.pathTrail[i];
        const b = this.pathTrail[i - 1];
        sulAccum += Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        if (sulAccum >= sulFollowDist) {
          sulTarget = b;
          break;
        }
      }
      const sulPlayerDist = Phaser.Math.Distance.Between(
        this.player.x,
        this.player.y,
        this.sullivanSprite.x,
        this.sullivanSprite.y
      );
      const maxSulSeparation = mountedSpacing ? 440 : 380;
      const sdx = sulTarget.x - this.sullivanSprite.x;
      const sdy = sulTarget.y - this.sullivanSprite.y;
      const sdist = Math.hypot(sdx, sdy);

      const prevSulX = this.sullivanSprite.x;
      const prevSulY = this.sullivanSprite.y;
      let teleported = false;

      if (sulPlayerDist > maxSulSeparation) {
        const safeSulPos = findSafeCatchupPos(sulTarget.x, sulTarget.y, mountedSpacing ? 128 : 96);
        this.sullivanSprite.setPosition(safeSulPos.x, safeSulPos.y);
        this.sullivanFacing = this.companionFacing;
        this.sullivanStuckTimer = 0;
        teleported = true;
        this.applySullivanFacing(this.sullivanFacing, false, false, sullivanMounted);
      } else if (sdist > 14) {
        const speed = partyMounted
          ? Math.min(760, (running ? 560 : 440) + sdist * 2.2)
          : running
            ? Math.min(460, 320 + sdist * 1.25)
            : Math.min(265, 195 + sdist * 0.95);
        const step = Math.min(sdist, speed * dt);
        const mvX = (sdx / sdist) * step;
        const mvY = (sdy / sdist) * step;
        const nextSulX = Phaser.Math.Clamp(this.sullivanSprite.x + mvX, 70, WORLD_WIDTH - 70);
        const nextSulY = Phaser.Math.Clamp(this.sullivanSprite.y + mvY, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
        if (!this.isBlockedBySolidProps(nextSulX, this.sullivanSprite.y, 12)) {
          this.sullivanSprite.x = nextSulX;
        }
        if (!this.isBlockedBySolidProps(this.sullivanSprite.x, nextSulY, 12)) {
          this.sullivanSprite.y = nextSulY;
        }
        const movedDist = Math.hypot(this.sullivanSprite.x - prevSulX, this.sullivanSprite.y - prevSulY);
        if (movedDist < 0.8 && sdist > 34) {
          this.sullivanStuckTimer += dt;
          if (this.sullivanStuckTimer >= 0.65) {
            const safeSulPos = findSafeCatchupPos(sulTarget.x, sulTarget.y, mountedSpacing ? 128 : 96);
            this.sullivanSprite.setPosition(safeSulPos.x, safeSulPos.y);
            this.sullivanFacing = this.companionFacing;
            this.sullivanStuckTimer = 0;
            teleported = true;
          }
        } else {
          this.sullivanStuckTimer = 0;
        }
        if (!teleported) {
          this.sullivanFacing = this.resolveFacing(mvX, mvY, this.sullivanFacing, 0.35);
          this.applySullivanFacing(this.sullivanFacing, true, running, sullivanMounted);
        } else {
          this.applySullivanFacing(this.sullivanFacing, false, false, sullivanMounted);
        }
      } else {
        this.sullivanStuckTimer = 0;
        this.applySullivanFacing(this.sullivanFacing, false, false, sullivanMounted);
      }

      // Keep comfortable personal spacing between Path and Nick/3rd follower when walking or running
      if (!sullivanMounted && this.companion) {
        const minGapFromPath = running ? 114 : 88;
        const gx = this.sullivanSprite.x - this.companion.x;
        const gy = this.sullivanSprite.y - this.companion.y;
        const gDist = Math.hypot(gx, gy);
        if (gDist < minGapFromPath) {
          const ang = gDist > 0.01 ? Math.atan2(gy, gx) : this.companionFacingRight ? Math.PI : 0;
          const sepX = Phaser.Math.Clamp(this.companion.x + Math.cos(ang) * minGapFromPath, 70, WORLD_WIDTH - 70);
          const sepY = Phaser.Math.Clamp(this.companion.y + Math.sin(ang) * minGapFromPath, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
          if (!this.isBlockedBySolidProps(sepX, sepY, 12)) {
            this.sullivanSprite.setPosition(sepX, sepY);
          }
        }
      }

      this.sullivanSprite.setDepth(this.sullivanSprite.y);
      this.sullivanShadow
        .setPosition(this.sullivanSprite.x, this.sullivanSprite.y + (sullivanMounted ? 26 : -2))
        .setScale(sullivanMounted ? 1.46 : 0.86, sullivanMounted ? 0.76 : 0.68)
        .setDepth(this.sullivanSprite.y - 2);

      // Pulsing radiant starlight aura rendered ABOVE the red Crimson Dusk overlay (depth 9500/9501) so Sullivan glows brightly (never on Nick or Hawke!)
      if (
        gameStore.quest.sullivanJoined &&
        gameStore.crimsonDuskActive &&
        !this.sullivanTransformAnimActive &&
        !gameStore.isNickActiveInParty() &&
        !gameStore.isLlewPartyActive()
      ) {
        if (!this.sullivanVeiledGlow || !this.sullivanVeiledGlow.active) {
          this.sullivanVeiledGlow = this.add
            .image(this.sullivanSprite.x, this.sullivanSprite.y - (sullivanMounted ? 72 : 54), 'memory_wisp')
            .setTint(0xd8ecff)
            .setBlendMode(Phaser.BlendModes.ADD);
        }
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
        this.sullivanVeiledGlow
          .setVisible(this.sullivanSprite.visible)
          .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - (sullivanMounted ? 72 : 56))
          .setScale(2.85 + pulse * 0.75, 3.55 + pulse * 0.85)
          .setAlpha(0.68 + pulse * 0.28)
          .setDepth(9512);
      } else if (this.sullivanVeiledGlow && this.sullivanVeiledGlow.active) {
        this.sullivanVeiledGlow.setVisible(false);
      }
    }
  }

  private applySullivanFacing(
    dir: 'left' | 'right' | 'up' | 'down',
    moving: boolean,
    running = false,
    mounted = false
  ): void {
    const sprite = this.sullivanSprite;
    if (!sprite || this.sullivanTransformAnimActive) return;
    const baseScale = 0.24;
    const isSprinting = moving && running;

    if (gameStore.isLlewPartyActive()) {
      sprite.clearTint();
      if (sprite.anims) sprite.anims.timeScale = 1.0;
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
        const seatOriginY = getMountedRiderSeatOriginY('hawke', dir, moving, isSprinting, 'overworld');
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
      const targetH = 114;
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

    // Nick (revealed Former Hero) when traveling in the 3rd party slot:
    // Full sitting-riding animation on Barley + all-direction walk & run animations scaled to match Brent & Path!
    if (gameStore.isNickActiveInParty()) {
      sprite.clearTint();
      if (sprite.anims) sprite.anims.timeScale = 1.0;
      if (mounted) {
        const strideFreq = isSprinting ? 13 : 9.5;
        const stridePhase = this.elapsed * strideFreq;
        const bobOriginDelta = moving
          ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.022 : 0.016)
          : Math.sin(this.elapsed * 2.4) * 0.007;
        const seatOriginY = getMountedRiderSeatOriginY('nick', dir, moving, isSprinting, 'overworld');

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
          const forwardLean = moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 3.5 : 1.8) : 0;
          const reinsSway = moving
            ? Math.sin(stridePhase) * (isSprinting ? 1.8 : 1.2)
            : Math.sin(this.elapsed * 2.4) * 0.6;
          sprite.setAngle(forwardLean + reinsSway);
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
          const lateralSway = moving
            ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.2 : 1.4)
            : Math.sin(this.elapsed * 2.2) * 0.6;
          sprite.setAngle(lateralSway);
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
          dir === 'up'
            ? isSprinting
              ? 'nick-run-back'
              : 'nick-walk-back'
            : isSprinting
              ? 'nick-run-front'
              : 'nick-walk-front';
        sprite.setScale(getNickScaleForHeight(animKey, nickTargetHeight));
        if (this.anims.exists(animKey) && (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey)) {
          sprite.play(animKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey =
          dir === 'up'
            ? this.textures.exists('nick_back')
              ? 'nick_back'
              : 'npc_nick_revealed'
            : 'npc_nick_revealed';
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        sprite.setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
      }
      return;
    }

    if (mounted) {
      if (sprite.anims.isPlaying) {
        sprite.anims.stop();
      }
      const strideFreq = isSprinting ? 13 : 9.5;
      const stridePhase = this.elapsed * strideFreq;
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.024 : 0.018)
        : Math.sin(this.elapsed * 2.4) * 0.008;
      const sullivanSeatOriginY = getMountedRiderSeatOriginY('sullivan', dir, moving, isSprinting, 'overworld');

      const veiled = gameStore.crimsonDuskActive;
      if (veiled) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
        sprite.setTint(Phaser.Display.Color.GetColor(225 + Math.round(pulse * 30), 232 + Math.round(pulse * 23), 255));
      } else {
        sprite.clearTint();
      }

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const texKey = veiled
          ? this.textures.exists('sullivan_veiled_mounted_side')
            ? 'sullivan_veiled_mounted_side'
            : 'sullivan_veiled'
          : this.textures.exists('sullivan_mounted_side')
            ? 'sullivan_mounted_side'
            : 'sullivan';
        if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
        const isSeatedSprite = texKey === 'sullivan_veiled_mounted_side' || texKey === 'sullivan_mounted_side';
        sprite.setOrigin(0.5, sullivanSeatOriginY + (isSeatedSprite ? 0 : 0.02) + bobOriginDelta);
        const seatedScale =
          texKey === 'sullivan_mounted_side'
            ? 0.215
            : texKey === 'sullivan_veiled_mounted_side'
              ? 0.222
              : 0.21;
        sprite.setScale(seatedScale, seatedScale * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        const forwardLean = moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 4.0 : 2.0) : 0;
        const reinsSway = moving
          ? Math.sin(stridePhase) * (isSprinting ? 2.2 : 1.4)
          : Math.sin(this.elapsed * 2.4) * 0.65;
        sprite.setAngle(forwardLean + reinsSway);
      } else {
        sprite.setFlipX(false);
        const texKey = veiled
          ? dir === 'up'
            ? this.textures.exists('sullivan_veiled_mounted_back')
              ? 'sullivan_veiled_mounted_back'
              : this.textures.exists('sullivan_veiled_back')
                ? 'sullivan_veiled_back'
                : 'sullivan_veiled'
            : this.textures.exists('sullivan_veiled_mounted_front')
              ? 'sullivan_veiled_mounted_front'
              : this.textures.exists('sullivan_veiled_front')
                ? 'sullivan_veiled_front'
                : 'sullivan_veiled'
          : dir === 'up'
            ? this.textures.exists('sullivan_mounted_back')
              ? 'sullivan_mounted_back'
              : this.textures.exists('sullivan_back')
                ? 'sullivan_back'
                : 'sullivan'
            : this.textures.exists('sullivan_mounted_front')
              ? 'sullivan_mounted_front'
              : this.textures.exists('sullivan_front')
                ? 'sullivan_front'
                : 'sullivan';
        if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
        const seatedScale =
          texKey === 'sullivan_mounted_front'
            ? 0.212
            : texKey === 'sullivan_veiled_mounted_front'
              ? 0.224
              : texKey === 'sullivan_mounted_back'
                ? 0.232
                : texKey === 'sullivan_veiled_mounted_back'
                  ? 0.242
                  : 0.205;
        sprite.setOrigin(0.5, sullivanSeatOriginY + bobOriginDelta);
        sprite.setScale(seatedScale, seatedScale * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        const lateralSway = moving
          ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.4 : 1.5)
          : Math.sin(this.elapsed * 2.2) * 0.65;
        sprite.setAngle(lateralSway);
      }
      return;
    }

    sprite.setOrigin(0.5, 1);
    if (gameStore.crimsonDuskActive) {
      // Veiled Remnant form: 4-directional walking animations + gentle luminous pulse!
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
      const pulseScale = baseScale * (1 + pulse * 0.025);
      sprite.setAngle(0);
      sprite.setTint(Phaser.Display.Color.GetColor(225 + Math.round(pulse * 30), 232 + Math.round(pulse * 23), 255));
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        sprite.setScale(pulseScale, pulseScale);
        if (moving) {
          const animKey =
            isSprinting && this.anims.exists('companion3-empowered-run')
              ? 'companion3-empowered-run'
              : 'sullivan-veiled-walk';
          if (this.anims.exists(animKey)) {
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
              sprite.play(animKey);
            }
            sprite.anims.timeScale = animKey === 'companion3-empowered-run' ? 1.0 : isSprinting ? 1.35 : 1.0;
          }
        } else {
          if (sprite.anims.isPlaying) sprite.anims.stop();
          if (sprite.texture.key !== 'sullivan_veiled') sprite.setTexture('sullivan_veiled');
        }
        return;
      }
      sprite.setFlipX(false);
      sprite.setScale(pulseScale, pulseScale);
      if (moving) {
        const runKey = dir === 'up' ? 'companion3-empowered-run-up' : 'companion3-empowered-run-down';
        const walkKey = dir === 'up' ? 'sullivan-veiled-walk-up' : 'sullivan-veiled-walk-down';
        const animKey = isSprinting && this.anims.exists(runKey) ? runKey : walkKey;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          sprite.anims.timeScale = animKey === runKey ? 1.0 : isSprinting ? 1.35 : 1.0;
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey =
          dir === 'up' && this.textures.exists('sullivan_veiled_back')
            ? 'sullivan_veiled_back'
            : dir === 'down' && this.textures.exists('sullivan_veiled_front')
              ? 'sullivan_veiled_front'
              : 'sullivan_veiled';
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      }
      return;
    }
    sprite.clearTint();
    if (sprite.anims) sprite.anims.timeScale = 1.0;
    sprite.setAngle(0);
    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      sprite.setScale(baseScale, baseScale);
      if (moving) {
        const animKey = isSprinting ? 'sullivan-run' : 'sullivan-walk';
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey);
        }
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'sullivan') sprite.setTexture('sullivan');
      }
      return;
    }
    sprite.setFlipX(false);
    const vScale = dir === 'up' ? baseScale * 1.19 : baseScale;
    sprite.setScale(vScale, vScale);
    if (moving) {
      const animKey =
        dir === 'up'
          ? isSprinting
            ? 'sullivan-run-up'
            : 'sullivan-walk-up'
          : isSprinting
            ? 'sullivan-run-down'
            : 'sullivan-walk-down';
      if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
        sprite.play(animKey);
      }
    } else {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up' ? 'sullivan_back' : 'sullivan_front';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    }
  }

  private isBlockedByStartingWall(x: number, y: number, pad = 22): boolean {
    const { wallX, wallTopY, gateY, gateHalfHeight } = STARTING_ZONE_BOUNDS;
    const gateOpen = gameStore.isStartingZoneGateOpen();
    if (x >= 40 && x <= wallX + 18 && Math.abs(y - wallTopY) < 16 + pad * 0.65) {
      return true;
    }
    if (y >= wallTopY - 12 && Math.abs(x - wallX) < 16 + pad * 0.65) {
      const inGateOpening = Math.abs(y - gateY) < gateHalfHeight - 18;
      if (!inGateOpening || !gateOpen) {
        return true;
      }
    }
    return false;
  }

  private isBlockedByWater(x: number, y: number, pad = 22, allowBridges = true): boolean {
    // Organic Watercolor Pond collision (matches main ellipse + organic lobes)
    for (const p of this.pondColliders) {
      const checkEllipse = (cx: number, cy: number, rx: number, ry: number) => {
        const nx = (x - cx) / (rx + pad * 0.45);
        const ny = (y - cy) / (ry + pad * 0.45);
        return nx * nx + ny * ny < 1;
      };
      if (checkEllipse(p.x, p.y, p.rx * 0.94, p.ry * 0.94)) return true;
      for (const lb of p.lobes) {
        if (checkEllipse(p.x + lb.dx, p.y + lb.dy, lb.rx * 0.94, lb.ry * 0.94)) return true;
      }
    }

    // Winding River collision (allowed when standing on any rotated flat log bridge deck!)
    const onBridge =
      allowBridges &&
      this.bridgeRects.some((b) => {
        const dx = x - b.cx;
        const dy = y - b.cy;
        const cos = Math.cos(-b.angle);
        const sin = Math.sin(-b.angle);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        return Math.abs(lx) <= b.halfW + 18 && Math.abs(ly) <= b.halfH + 12;
      });
    if (!onBridge) {
      for (const seg of this.riverSegments) {
        const dx = seg.x2 - seg.x1;
        const dy = seg.y2 - seg.y1;
        const lenSq = dx * dx + dy * dy;
        const t = lenSq > 0 ? Phaser.Math.Clamp(((x - seg.x1) * dx + (y - seg.y1) * dy) / lenSq, 0, 1) : 0;
        const px = seg.x1 + t * dx;
        const py = seg.y1 + t * dy;
        if (Math.hypot(x - px, y - py) < seg.halfWidth + pad * 0.35) {
          return true;
        }
      }
    }

    return false;
  }

  private isBlockedBySolidProps(x: number, y: number, pad = 16): boolean {
    if (this.solidEllipseGridCount !== this.solidEllipses.length) {
      this.solidEllipseGrid.clear();
      const CELL = 512;
      for (const s of this.solidEllipses) {
        const minCx = Math.floor((s.x - s.rx - 96) / CELL);
        const maxCx = Math.floor((s.x + s.rx + 96) / CELL);
        const minCy = Math.floor((s.y - s.ry - 96) / CELL);
        const maxCy = Math.floor((s.y + s.ry + 96) / CELL);
        for (let cx = minCx; cx <= maxCx; cx++) {
          for (let cy = minCy; cy <= maxCy; cy++) {
            const k = `${cx},${cy}`;
            let list = this.solidEllipseGrid.get(k);
            if (!list) {
              list = [];
              this.solidEllipseGrid.set(k, list);
            }
            list.push(s);
          }
        }
      }
      this.solidEllipseGridCount = this.solidEllipses.length;
    }
    const bucket = this.solidEllipseGrid.get(`${Math.floor(x / 512)},${Math.floor(y / 512)}`);
    if (!bucket) return false;
    for (const s of bucket) {
      const nx = (x - s.x) / (s.rx + pad);
      const ny = (y - s.y) / (s.ry + pad * 0.75);
      if (nx * nx + ny * ny < 1) {
        return true;
      }
    }
    return false;
  }

  private isBlockedByEasternFence(x: number, y: number, pad = 22): boolean {
    const hitDist = 18 + pad;
    const hitDistSq = hitDist * hitDist;
    for (const seg of this.easternBorderFenceSegments) {
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 0.001) {
        t = Phaser.Math.Clamp(((x - seg.x1) * dx + (y - seg.y1) * dy) / lenSq, 0, 1);
      }
      const px = seg.x1 + dx * t;
      const py = seg.y1 + dy * t;
      const ddx = x - px;
      const ddy = y - py;
      if (ddx * ddx + ddy * ddy <= hitDistSq) {
        return true;
      }
    }
    if (!gameStore.quest.easternGateUnlocked) {
      for (const gate of this.easternGateVisuals) {
        if (Math.abs(x - gate.x) <= 22 + pad && Math.abs(y - gate.y) <= gate.halfH + pad) {
          return true;
        }
      }
    }
    return false;
  }

  private isBlockedByTerrain(x: number, y: number): boolean {
    if (!isInsideWorldBounds(x, y, 70)) {
      return true;
    }
    return (
      this.isBlockedByStartingWall(x, y, 22) ||
      this.isBlockedByEasternFence(x, y, 22) ||
      this.isBlockedByWater(x, y, 22, true) ||
      this.isBlockedBySolidProps(x, y, 16)
    );
  }

  private isEnemyBlocked(x: number, y: number, allowRoad = false): boolean {
    if (!isInsideWorldBounds(x, y, 70)) {
      return true;
    }
    // Regular daytime enemies stay off main cobblestone roads and wagon trails,
    // while night-phase monsters may walk onto roads and trails to pursue the party.
    return (
      this.isBlockedByStartingWall(x, y, 22) ||
      this.isBlockedByEasternFence(x, y, 22) ||
      this.isBlockedByWater(x, y, 26, true) ||
      this.isBlockedBySolidProps(x, y, 20) ||
      (!allowRoad && this.isPointOnRoad(x, y))
    );
  }

  private findDryLandPosition(x: number, y: number): { x: number; y: number } {
    if (!this.isEnemyBlocked(x, y)) return { x, y };
    for (let radius = 24; radius <= 340; radius += 24) {
      for (let step = 0; step < 12; step++) {
        const ang = (step / 12) * Math.PI * 2;
        const cx = Phaser.Math.Clamp(x + Math.cos(ang) * radius, 80, WORLD_WIDTH - 80);
        const cb = getWorldBoundsAtX(cx);
        const cy = Phaser.Math.Clamp(y + Math.sin(ang) * radius, cb.minY + 110, cb.maxY - 80);
        if (!this.isEnemyBlocked(cx, cy)) {
          return { x: cx, y: cy };
        }
      }
    }
    return { x, y };
  }

  private moveEnemyWithAvoidance(
    curX: number,
    curY: number,
    targetX: number,
    targetY: number,
    maxStep: number,
    allowRoad = false
  ): { x: number; y: number; blocked: boolean } {
    const dx = targetX - curX;
    const dy = targetY - curY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.01 || maxStep <= 0) {
      return { x: curX, y: curY, blocked: false };
    }
    const step = Math.min(dist, maxStep);
    const ux = dx / dist;
    const uy = dy / dist;
    const fullX = curX + ux * step;
    const fullY = curY + uy * step;

    if (!this.isEnemyBlocked(fullX, fullY, allowRoad)) {
      return { x: fullX, y: fullY, blocked: false };
    }

    // Try axis-separated sliding along shoreline/fence
    const slideX = curX + ux * step;
    const slideY = curY + uy * step;
    const canX = Math.abs(ux) > 0.12 && !this.isEnemyBlocked(slideX, curY, allowRoad);
    const canY = Math.abs(uy) > 0.12 && !this.isEnemyBlocked(curX, slideY, allowRoad);
    if (canX && (!canY || Math.abs(ux) >= Math.abs(uy))) {
      return { x: slideX, y: curY, blocked: true };
    }
    if (canY) {
      return { x: curX, y: slideY, blocked: true };
    }

    // Steer along tangent angles to smoothly follow curved riverbanks and pond shores
    const baseAngle = Math.atan2(uy, ux);
    const steerOffsets = [0.55, -0.55, 1.05, -1.05, 1.5, -1.5];
    for (const off of steerOffsets) {
      const a = baseAngle + off;
      const sx = curX + Math.cos(a) * step * 0.85;
      const sy = curY + Math.sin(a) * step * 0.85;
      if (!this.isEnemyBlocked(sx, sy, allowRoad)) {
        return { x: sx, y: sy, blocked: true };
      }
    }

    return { x: curX, y: curY, blocked: true };
  }

  private checkStartingZoneRespawns(dt: number): void {
    this.respawnCheckAccum += dt;
    if (this.respawnCheckAccum < 1.0) return;
    this.respawnCheckAccum = 0;

    const now = Date.now();
    for (const [spawnId, respawnAt] of Object.entries(gameStore.startZoneRespawnAt)) {
      if (now >= respawnAt) {
        delete gameStore.startZoneRespawnAt[spawnId];
        gameStore.defeatedSpawnIds.delete(spawnId);
        const def = OVERWORLD_SPAWNS.find((s) => s.id === spawnId);
        if (def && !this.specters.some((sp) => sp.spawn.id === spawnId)) {
          if (Phaser.Math.Distance.Between(this.player.x, this.player.y, def.x, def.y) > 130) {
            this.spawnSingleSpecter(def, false);
          } else {
            gameStore.startZoneRespawnAt[spawnId] = now + 5000;
            gameStore.defeatedSpawnIds.add(spawnId);
          }
        }
      }
    }
  }

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    this.updateStaticWorldCulling();
    this.checkStartingZoneRespawns(dt);

    const camWv = this.cameras.main.worldView;
    const cullLeft = (camWv.width > 0 ? camWv.x : this.cameras.main.scrollX) - 380;
    const cullRight = (camWv.width > 0 ? camWv.right : this.cameras.main.scrollX + (this.scale.width || 1280)) + 380;
    const cullTop = (camWv.height > 0 ? camWv.y : this.cameras.main.scrollY) - 380;
    const cullBottom = (camWv.height > 0 ? camWv.bottom : this.cameras.main.scrollY + (this.scale.height || 720)) + 380;

    if (this.encounterCooldown > 0) {
      this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    }

    // Dynamic overworld weather cycle: smoothly shifts between rolling mist, sudden rainfall, eerie fog, and occasional thunderstorms
    const inCrimsonDusk = gameStore.crimsonDuskActive;
    if (!this.dialogueOpen && !this.transitioningToBattle) {
      this.weatherTimer += dt;
      if (this.weatherTimer >= this.weatherHoldDuration) {
        this.weatherTimer = 0;
        const pool: WeatherMode[] = inCrimsonDusk
          ? ['rolling_mist', 'sudden_rainfall', 'eerie_fog']
          : ['rolling_mist', 'sudden_rainfall', 'eerie_fog', 'thunderstorm'];
        const choices: WeatherMode[] = pool.filter((m) => m !== this.weatherMode);
        this.weatherMode = choices[Phaser.Math.Between(0, choices.length - 1)];
        this.weatherHoldDuration =
          this.weatherMode === 'thunderstorm'
            ? Phaser.Math.FloatBetween(36, 52)
            : Phaser.Math.FloatBetween(42, 68);
      }
    }

    const blendRate = Math.min(1, dt * 0.24);
    const targetMist = this.weatherMode === 'rolling_mist' ? 1 : 0;
    const targetRain = this.weatherMode === 'sudden_rainfall' ? 1 : 0;
    const targetFog = this.weatherMode === 'eerie_fog' ? 1 : 0;
    const targetStorm = this.weatherMode === 'thunderstorm' && !inCrimsonDusk ? 1 : 0;
    this.weatherWeights.mist += (targetMist - this.weatherWeights.mist) * blendRate;
    this.weatherWeights.rain += (targetRain - this.weatherWeights.rain) * blendRate;
    this.weatherWeights.fog += (targetFog - this.weatherWeights.fog) * blendRate;
    this.weatherWeights.storm += (targetStorm - this.weatherWeights.storm) * blendRate;

    const mistW = this.weatherWeights.mist;
    const rainW = this.weatherWeights.rain;
    const fogW = this.weatherWeights.fog;
    const stormW = this.weatherWeights.storm;
    const effectiveRain = Math.min(1, rainW + stormW * 1.25);

    // 1. World-space drifting watercolor mist wisps
    const wispSpeedMult = 1.0 + effectiveRain * 0.55 + stormW * 0.45 - fogW * 0.35;
    const wispAlphaMult = 0.88 * mistW + 0.52 * rainW + 0.62 * stormW + 1.42 * fogW;
    const wispTint = inCrimsonDusk
      ? 0xd87482
      : stormW > 0.35
        ? 0x9eb0c8
        : fogW > 0.35
          ? 0xcad6e8
          : rainW > 0.35
            ? 0xd8e4ee
            : 0xffffff;
    const wispTintChanged = wispTint !== this.lastWispTint;
    this.lastWispTint = wispTint;
    for (const f of this.fogWisps) {
      f.sprite.x += f.speed * wispSpeedMult * dt;
      if (f.sprite.x > WORLD_WIDTH + 220) f.sprite.x = -220;
      const inView =
        f.sprite.x >= cullLeft - 240 &&
        f.sprite.x <= cullRight + 240 &&
        f.baseY >= cullTop - 240 &&
        f.baseY <= cullBottom + 240;
      if (!inView) {
        if (f.sprite.visible) f.sprite.setVisible(false);
        continue;
      }
      const justShown = !f.sprite.visible;
      if (justShown) f.sprite.setVisible(true);
      f.sprite.y = f.baseY + Math.sin(this.elapsed * 0.65 + f.phase) * (10 + fogW * 6);
      f.sprite.setAlpha(
        Math.min(0.68, f.baseAlpha * wispAlphaMult * (0.82 + 0.18 * Math.sin(this.elapsed * 0.45 + f.phase)))
      );
      if (wispTintChanged || justShown) {
        if (wispTint === 0xffffff) {
          f.sprite.clearTint();
        } else {
          f.sprite.setTint(wispTint);
        }
      }
    }

    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;

    // 2. Screen-space drifting storybook fog veils (subtle in rolling mist, haunting in eerie fog, dark gusting in storms)
    const veilStrength = mistW * 0.22 + fogW * 0.92 + rainW * 0.08 + stormW * 0.26;
    const veilTint = inCrimsonDusk ? 0xc86474 : stormW > 0.35 ? 0x8ea2be : fogW > 0.35 ? 0xc6d3e6 : 0xeae4d6;
    const veilTintChanged = veilTint !== this.lastVeilTint;
    this.lastVeilTint = veilTint;
    const veilSpeedMult = 1.0 - fogW * 0.25 + effectiveRain * 0.4 + stormW * 0.65;
    for (const v of this.weatherFogVeils) {
      v.sprite.x += v.speed * veilSpeedMult * dt;
      v.sprite.y = viewH * v.baseYFrac + Math.sin(this.elapsed * 0.42 + v.phase) * 14;
      if (v.speed > 0 && v.sprite.x > viewW + 420) v.sprite.x = -420;
      else if (v.speed < 0 && v.sprite.x < -420) v.sprite.x = viewW + 420;
      const pulse = 0.84 + 0.16 * Math.sin(this.elapsed * 0.55 + v.phase);
      if (veilTintChanged) v.sprite.setTint(veilTint);
      v.sprite.setAlpha(Math.min(0.46, v.baseAlpha * veilStrength * pulse));
    }

    // 3. Diagonal ink-and-wash rain streaks (swell in during sudden rainfall, intensify during thunderstorms)
    const rainActive = effectiveRain > 0.02;
    const rainTint = inCrimsonDusk ? 0xe8b8c0 : stormW > 0.35 ? 0xc8dcf4 : 0xdce8f4;
    const rainTintChanged = rainTint !== this.lastRainTint;
    this.lastRainTint = rainTint;
    const rainSpeedMult = 0.85 + effectiveRain * 0.32 + stormW * 0.42;
    for (const r of this.rainStreaks) {
      if (!rainActive) {
        if (r.sprite.visible) r.sprite.setVisible(false);
        continue;
      }
      const streakIntensity = r.heavyOnly ? Phaser.Math.Clamp((effectiveRain - 0.18) / 0.82, 0, 1) : effectiveRain;
      if (streakIntensity <= 0.01) {
        if (r.sprite.visible) r.sprite.setVisible(false);
        continue;
      }
      const justShown = !r.sprite.visible;
      if (justShown) r.sprite.setVisible(true);
      if (rainTintChanged || justShown) r.sprite.setTint(rainTint);
      r.sprite.setAlpha(Math.min(0.58, r.baseAlpha * streakIntensity * (1 + stormW * 0.35)));
      r.sprite.x += r.vx * rainSpeedMult * (1 + stormW * 0.28) * dt;
      r.sprite.y += r.vy * rainSpeedMult * dt;
      if (r.sprite.y > viewH + 40 || r.sprite.x < -50) {
        r.sprite.x = Phaser.Math.FloatBetween(-20, viewW + 120);
        r.sprite.y = Phaser.Math.FloatBetween(-70, -16);
      }
    }

    // 4. Subtle hand-drawn ground rain ripples near the camera during rainfall / thunderstorms
    const maxRipples = stormW > 0.35 ? 24 : 18;
    if (effectiveRain > 0.28 && this.rainRipples.length < maxRipples) {
      this.rainRippleTimer -= dt;
      if (this.rainRippleTimer <= 0) {
        this.rainRippleTimer = Phaser.Math.FloatBetween(0.05, 0.12) / Math.max(0.35, effectiveRain + stormW * 0.4);
        const cam = this.cameras.main;
        const rx = cam.worldView.x + Phaser.Math.FloatBetween(60, Math.max(120, cam.worldView.width - 60));
        const ry = cam.worldView.y + Phaser.Math.FloatBetween(60, Math.max(120, cam.worldView.height - 60));
        const ripple = this.add
          .image(rx, ry, 'rain_ripple')
          .setDepth(5)
          .setScale(0.24)
          .setAlpha(0.34 * effectiveRain)
          .setTint(inCrimsonDusk ? 0xe6b4bc : 0xdbe9f6);
        this.rainRipples.push({
          sprite: ripple,
          life: 0,
          maxLife: Phaser.Math.FloatBetween(0.42, 0.64),
          maxScale: Phaser.Math.FloatBetween(0.65, 1.05),
        });
      }
    }
    for (let i = this.rainRipples.length - 1; i >= 0; i--) {
      const rp = this.rainRipples[i];
      rp.life += dt;
      const t = rp.life / rp.maxLife;
      if (t >= 1) {
        rp.sprite.destroy();
        this.rainRipples.splice(i, 1);
      } else {
        rp.sprite.setScale(0.24 + (rp.maxScale - 0.24) * t);
        rp.sprite.setAlpha(0.34 * Math.max(0.2, effectiveRain) * (1 - t));
      }
    }

    // 5. Soft watercolor atmospheric wash (slightly darkened storm skies; harmonizes with Crimson Dusk)
    if (this.weatherTintRect) {
      const duskScale = inCrimsonDusk ? 0.35 : 1.0;
      if (stormW > 0.04) {
        this.weatherTintRect.setFillStyle(0x131d2e, 1);
        this.weatherTintRect.setAlpha(Math.min(0.30, (0.28 * stormW + 0.13 * rainW + 0.14 * fogW) * duskScale));
      } else if (fogW >= rainW && fogW > 0.02) {
        this.weatherTintRect.setFillStyle(0x232a3c, 1);
        this.weatherTintRect.setAlpha(0.16 * fogW * duskScale);
      } else if (rainW > 0.02) {
        this.weatherTintRect.setFillStyle(0x22364a, 1);
        this.weatherTintRect.setAlpha(0.13 * rainW * duskScale);
      } else {
        this.weatherTintRect.setAlpha(0);
      }
    }

    // 6. Brief lightning flashes & delayed rolling thunder during thunderstorms (never during Crimson Dusk)
    if (stormW > 0.45 && !inCrimsonDusk && !this.dialogueOpen && !this.transitioningToBattle) {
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
      this.lightningFlashRect.setAlpha(inCrimsonDusk ? 0 : this.lightningFlashAlpha);
    }

    for (const lg of this.lanternGlows) {
      if (!lg.sprite.visible) continue;
      if (lg.sprite.x < cullLeft || lg.sprite.x > cullRight || lg.sprite.y < cullTop || lg.sprite.y > cullBottom) {
        continue;
      }
      lg.sprite.setAlpha(0.55 + 0.22 * Math.sin(this.elapsed * 3.4 + lg.phase));
    }

    // Active Moorland Graveyard Hunting Wards: glow calm gold normally, and pulse vivid glowing purple
    // with expanding arcane rings whenever a spectral enemy moves nearby!
    for (const wv of this.graveyardWardVisuals) {
      if (!gameStore.graveyardWardedGraves.has(wv.id)) continue;

      let nearSpectral = false;
      for (const spec of this.specters) {
        if (!spec.sprite.active) continue;
        if (!gameStore.isSpectralEnemy(spec.spawn.kind)) continue;
        const d = Phaser.Math.Distance.Between(wv.x, wv.y, spec.sprite.x, spec.sprite.y);
        if (d <= 275) {
          nearSpectral = true;
          break;
        }
      }

      if (nearSpectral) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 7.2 + wv.phase);
        wv.runeSprite.setTint(pulse > 0.5 ? 0xd896ff : 0xa64dff);
        wv.runeSprite.setAlpha(0.78 + 0.22 * pulse);
        wv.runeSprite.setScale(0.24 + 0.045 * pulse);

        wv.purpleAura.setTint(0xb85cff);
        wv.purpleAura.setAlpha(0.42 + 0.42 * pulse);
        wv.purpleAura.setScale(1.45 + 0.45 * pulse);

        wv.pulseTimer -= dt;
        if (wv.pulseTimer <= 0) {
          wv.pulseTimer = 0.85;
          // Expanding glowing purple rune wave
          const wave = this.add
            .image(wv.x, wv.y + 8, 'ward_rune')
            .setTint(0xc97dff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.24)
            .setAlpha(0.85)
            .setDepth(wv.y - 2);
          this.tweens.add({
            targets: wave,
            scale: 0.62,
            alpha: 0,
            duration: 720,
            ease: 'Cubic.easeOut',
            onComplete: () => wave.destroy(),
          });
          // Rising violet arcane motes
          for (let m = 0; m < 4; m++) {
            const ang = (m / 4) * Math.PI * 2 + this.elapsed;
            const mote = this.add
              .image(wv.x + Math.cos(ang) * 14, wv.y + 4 + Math.sin(ang) * 8, 'soft_glow')
              .setTint(m % 2 === 0 ? 0xd99bff : 0x9b4dff)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.22)
              .setAlpha(0.82)
              .setDepth(wv.y + 20);
            this.tweens.add({
              targets: mote,
              x: mote.x + Math.cos(ang) * 20,
              y: mote.y - 34,
              alpha: 0,
              scale: 0.06,
              duration: 640,
              ease: 'Sine.easeOut',
              onComplete: () => mote.destroy(),
            });
          }
        }
      } else {
        wv.pulseTimer = 0;
        wv.runeSprite.setTint(0xffe48a);
        wv.runeSprite.setScale(0.24);
        wv.runeSprite.setAlpha(0.62 + 0.22 * Math.sin(this.elapsed * 3.0 + wv.phase));
        if (wv.purpleAura.alpha > 0.01) {
          wv.purpleAura.setAlpha(Math.max(0, wv.purpleAura.alpha - dt * 2.4));
        }
      }
    }

    for (const cg of this.roadsideCampfireGlows) {
      if (!cg.sprite.visible || cg.sprite.x < cullLeft || cg.sprite.x > cullRight || cg.sprite.y < cullTop || cg.sprite.y > cullBottom) {
        continue;
      }
      const flicker = 0.50 + 0.14 * Math.sin(this.elapsed * 6.2 + cg.phase) + 0.06 * Math.sin(this.elapsed * 12.8 + cg.phase);
      cg.sprite.setAlpha(flicker);
      cg.sprite.setScale(2.3 + 0.15 * Math.sin(this.elapsed * 4.9 + cg.phase));
    }

    for (const rvSpot of this.rareRiverSpotVisuals) {
      if (
        rvSpot.ringOuter.x < cullLeft ||
        rvSpot.ringOuter.x > cullRight ||
        rvSpot.ringOuter.y < cullTop ||
        rvSpot.ringOuter.y > cullBottom
      ) {
        continue;
      }
      const waveA = (this.elapsed * 0.42 + rvSpot.phase * 0.25) % 1;
      const waveB = (waveA + 0.5) % 1;
      rvSpot.ringOuter.setScale(0.68 + waveA * 0.58);
      rvSpot.ringOuter.setAlpha((1 - waveA) * 0.62);
      rvSpot.ringInner.setScale(0.62 + waveB * 0.54);
      rvSpot.ringInner.setAlpha((1 - waveB) * 0.68);
      rvSpot.waterGlow.setAlpha(0.22 + 0.1 * Math.sin(this.elapsed * 2.1 + rvSpot.phase));
      for (const m of rvSpot.motes) {
        const rise = (this.elapsed * m.speed * 0.28 + m.phase * 0.18) % 1;
        m.sprite.x = m.baseX + Math.sin(this.elapsed * 1.8 + m.phase) * 5;
        m.sprite.y = m.baseY - rise * 22;
        m.sprite.setAlpha(Math.sin(rise * Math.PI) * 0.62);
      }
    }

    for (const rv of this.relicVisuals) {
      if (rv.relic.x < cullLeft || rv.relic.x > cullRight || rv.baseY < cullTop || rv.baseY > cullBottom) {
        continue;
      }
      const bob = Math.sin(this.elapsed * 2.4 + rv.phase) * 4;
      rv.sprite.y = rv.baseY + bob;
      rv.glow.y = rv.baseY - 34 + bob;
      rv.glow.setAlpha(0.52 + 0.28 * Math.sin(this.elapsed * 3.1 + rv.phase));
      rv.halo.y = rv.baseY - 26 + bob * 0.5;
      rv.halo.setAlpha(0.58 + 0.28 * Math.sin(this.elapsed * 2.5 + rv.phase));
      rv.halo.setScale(0.92 + 0.14 * Math.sin(this.elapsed * 2.5 + rv.phase));
      rv.halo.setRotation(this.elapsed * 0.35 + rv.phase);
      for (const sp of rv.sparkles) {
        const cyc = ((this.elapsed * 0.55 * sp.speed + sp.phase) % (Math.PI * 2)) / (Math.PI * 2);
        const twinkle = Math.sin(cyc * Math.PI);
        sp.sprite.x = rv.relic.x + sp.offsetX + Math.sin(this.elapsed * 2.1 + sp.phase) * 4;
        sp.sprite.y = sp.baseY - cyc * sp.driftY + bob * 0.4;
        sp.sprite.setAlpha(0.15 + 0.85 * twinkle);
        sp.sprite.setScale(sp.baseScale * (0.45 + 0.75 * twinkle));
        sp.sprite.setRotation(this.elapsed * 1.1 + sp.phase);
      }
    }

    for (const fv of this.forageVisuals) {
      if (fv.node.x < cullLeft || fv.node.x > cullRight || fv.node.y < cullTop || fv.node.y > cullBottom) {
        continue;
      }
      const pulse = Math.sin(this.elapsed * 2.8 + fv.phase);
      fv.halo.setAlpha(0.55 + 0.30 * pulse);
      fv.halo.setScale(0.82 + 0.14 * pulse);
      fv.halo.setRotation(this.elapsed * 0.32 + fv.phase);
      fv.glow.setAlpha(0.52 + 0.32 * Math.sin(this.elapsed * 3.2 + fv.phase));
      fv.glow.setScale(1.38 + 0.20 * Math.sin(this.elapsed * 2.6 + fv.phase));
      fv.sprite.setScale(0.27 * (1 + 0.025 * pulse));
      for (const sp of fv.sparkles) {
        const cyc = ((this.elapsed * 0.52 * sp.speed + sp.phase) % (Math.PI * 2)) / (Math.PI * 2);
        const twinkle = Math.sin(cyc * Math.PI);
        sp.sprite.x = fv.node.x + sp.offsetX + Math.sin(this.elapsed * 2.2 + sp.phase) * 3.5;
        sp.sprite.y = sp.baseY - cyc * sp.driftY;
        sp.sprite.setAlpha(0.12 + 0.88 * twinkle);
        sp.sprite.setScale(sp.baseScale * (0.4 + 0.8 * twinkle));
        sp.sprite.setRotation(this.elapsed * 1.2 + sp.phase);
      }
    }

    if (this.fastTraveling) {
      return;
    }

    // Animate Briarhollow Village walking townspeople (kids playing & laundry lady tending the wash)
    if (!gameStore.crimsonDuskActive && !this.dialogueOpen && this.villageWalkers.length > 0) {
      for (const w of this.villageWalkers) {
        if (!w.sprite.active || !w.sprite.visible) continue;
        if (w.pauseTimer > 0) {
          w.pauseTimer = Math.max(0, w.pauseTimer - dt);
          if (w.sprite.anims.isPlaying) {
            w.sprite.anims.stop();
            w.sprite.setTexture(w.idleTex);
          }
          continue;
        }
        const target = w.waypoints[w.wpIdx];
        const dx = target.x - w.sprite.x;
        const dy = target.y - w.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 6) {
          w.wpIdx = (w.wpIdx + 1) % w.waypoints.length;
          w.pauseTimer = w.pauseDuration;
          if (w.sprite.anims.isPlaying) {
            w.sprite.anims.stop();
            w.sprite.setTexture(w.idleTex);
          }
        } else {
          const step = Math.min(dist, w.speed * dt);
          w.sprite.x += (dx / dist) * step;
          w.sprite.y += (dy / dist) * step;
          w.sprite.setFlipX(dx < -1);
          w.sprite.setDepth(w.sprite.y);
          w.shadow.setPosition(w.sprite.x, w.sprite.y - 2).setDepth(w.sprite.y - 2);
          w.interactive.x = w.sprite.x;
          w.interactive.y = w.sprite.y;
          if (!w.sprite.anims.isPlaying && this.anims.exists(w.walkAnim)) {
            w.sprite.play(w.walkAnim);
          }
        }
      }
    }

    if (this.fishingActive && this.fishingBobber) {
      this.fishingPhase += dt * this.fishingSpeed;
      const norm = 0.5 + 0.5 * Math.sin(this.fishingPhase);
      this.fishingBobber.x = (norm - 0.5) * this.fishingBarWidth;
      if (this.keys && (Phaser.Input.Keyboard.JustDown(this.keys.SPACE) || Phaser.Input.Keyboard.JustDown(this.keys.E))) {
        this.resolveFishingAttempt();
      }
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36);
      this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37);
      return;
    }

    // Shimmering watercolor spectral hover for Morwen on Whispering Ridge
    if (!this.morwenVanishing && this.morwenSprite && this.morwenGlow && this.morwenRing) {
      const morwenVisible = Boolean(gameStore.quest.morwenUnlocked);
      this.morwenSprite.setVisible(morwenVisible);
      this.morwenGlow.setVisible(morwenVisible);
      this.morwenRing.setVisible(morwenVisible);
      for (const mw of this.morwenWisps) {
        mw.sprite.setVisible(morwenVisible);
      }
      if (morwenVisible) {
        const mLoc = NPC_LOCATIONS.morwenApparition;
        const hover = Math.sin(this.elapsed * 1.9) * 5.5;
        this.morwenSprite.y = mLoc.y - 6 + hover;
        this.morwenSprite.setAlpha(0.74 + 0.14 * Math.sin(this.elapsed * 2.4));
        this.morwenGlow.y = mLoc.y - 54 + hover;
        this.morwenGlow.setAlpha(0.32 + 0.16 * Math.sin(this.elapsed * 2.1 + 0.8));
        this.morwenRing.setAlpha(0.42 + 0.18 * Math.sin(this.elapsed * 2.6));
        for (const mw of this.morwenWisps) {
          const ang = this.elapsed * 0.9 + mw.phase;
          mw.sprite.x = mLoc.x + Math.cos(ang) * mw.radius;
          mw.sprite.y = mw.baseY + Math.sin(ang * 1.5) * 9 + hover * 0.6;
          mw.sprite.setAlpha(0.38 + 0.34 * Math.sin(this.elapsed * 2.5 + mw.phase));
        }
      }
    }

    // Keep eastern frontier gates synced with Story Quest unlock flag
    this.refreshEasternGatesVisual();

    // Softly appearing & fading ghostly sibling apparitions outside the Haunted Manor (only once manorUnlocked is true)
    const manorUnlocked = Boolean(gameStore.quest.manorUnlocked);
    for (const ghost of this.manorGhostApparitions) {
      if (!manorUnlocked) {
        ghost.visibleAlpha = 0;
        ghost.sprite.setVisible(false).setAlpha(0);
        ghost.glow.setVisible(false).setAlpha(0);
        ghost.tag.setVisible(false).setAlpha(0);
        continue;
      }
      ghost.sprite.setVisible(true);
      ghost.glow.setVisible(true);
      ghost.tag.setVisible(true);
      const cyclePos = ((this.elapsed + ghost.phase * 2.5) % ghost.cycleDuration) / ghost.cycleDuration;
      let vis = 0;
      if (cyclePos < 0.16) vis = cyclePos / 0.16;
      else if (cyclePos < 0.62) vis = 1;
      else if (cyclePos < 0.8) vis = 1 - (cyclePos - 0.62) / 0.18;
      vis = vis * vis * (3 - 2 * vis);
      ghost.visibleAlpha = vis;
      const hoverY = Math.sin(this.elapsed * 2.0 + ghost.phase) * 5.5;
      ghost.sprite.setPosition(ghost.baseX, ghost.baseY + hoverY).setAlpha(vis * 0.72);
      ghost.glow.setPosition(ghost.baseX, ghost.baseY - 44 + hoverY).setAlpha(vis * 0.36);
      ghost.tag.setPosition(ghost.baseX, ghost.baseY - 112 + hoverY).setAlpha(vis * 0.84);
    }

    // Update subtle footstep dust / grass kick-up motes
    for (let i = this.footstepParticles.length - 1; i >= 0; i--) {
      const fp = this.footstepParticles[i];
      fp.life += dt;
      if (fp.life >= fp.maxLife) {
        if (fp.sprite && fp.sprite.scene) fp.sprite.destroy();
        this.footstepParticles.splice(i, 1);
        continue;
      }
      const p = fp.life / fp.maxLife;
      fp.sprite.x += fp.vx * dt;
      fp.sprite.y += fp.vy * dt;
      fp.vy += 42 * dt; // Gentle gravity settle
      fp.sprite.setScale(fp.baseScale * (1 + p * 0.75));
      fp.sprite.setAlpha((1 - p) * 0.44);
    }

    if (this.campfireGlow) {
      const flicker = 0.52 + 0.14 * Math.sin(this.elapsed * 6.5) + 0.06 * Math.sin(this.elapsed * 13.2);
      this.campfireGlow.setAlpha(flicker);
      this.campfireGlow.setScale(2.3 + 0.16 * Math.sin(this.elapsed * 5.2));
    }

    for (const e of this.campfireEmbers) {
      e.life += dt;
      if (e.life >= e.maxLife) {
        e.life = 0;
        e.sprite.setPosition(
          e.originX + Phaser.Math.FloatBetween(-14, 14),
          e.originY + Phaser.Math.FloatBetween(-4, 4)
        );
      }
      const p = e.life / e.maxLife;
      e.sprite.x = e.originX + Math.sin(this.elapsed * 2.6 + e.driftPhase) * (6 + p * 12);
      e.sprite.y = e.originY - p * e.vy * e.maxLife;
      e.sprite.setAlpha(Math.sin(p * Math.PI) * 0.85);
    }

    if (this.deepFogActive && this.deepFogBands.length > 0) {
      const viewW = this.scale.width || 1280;
      for (const b of this.deepFogBands) {
        if (!b.sprite.active) continue;
        b.sprite.x += b.speed * dt;
        b.sprite.y = b.baseY + Math.sin(this.elapsed * 0.7 + b.phase) * b.amp;
        if (b.speed > 0 && b.sprite.x > viewW + 260) b.sprite.x = -260;
        if (b.speed < 0 && b.sprite.x < -260) b.sprite.x = viewW + 260;
      }
    }

    this.updateQuestCompass(dt);

    if (
      this.dialogueOpen ||
      this.transitioningToBattle ||
      this.clearingDuskForShowdown ||
      this.campRestSequenceActive ||
      this.sullivanTransformAnimActive
    ) {
      // Allow auto-dismounted party horses to finish walking a short distance away from the event
      this.wildHorses?.updateRetreatingHorses(dt);
      if (this.sullivanTransformAnimActive && !this.dialogueOpen) {
        this.livingWorld?.update(dt);
      }
      if (!this.partySittingAtCamp) {
        const isMountedNow = gameStore.mounted;
        const pemAbsentNow = gameStore.isPembertonAbsent();
        const brentMountedNow = Boolean(isMountedNow && this.brentMountSprite);
        const pathMountedNow = Boolean(isMountedNow && this.pathMountSprite);
        const sullivanMountedNow = Boolean(
          isMountedNow && !pemAbsentNow && this.sullivanMountSprite && gameStore.getMount('sullivan')
        );
        this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, brentMountedNow);
        this.applyCharacterFacing(this.companion, false, this.companionFacing, false, 0.37, false, pathMountedNow);
        this.applySullivanFacing(this.sullivanFacing, false, false, sullivanMountedNow);
        if (brentMountedNow && this.brentMountSprite) {
          this.updateSingleMountVisual(
            this.brentMountSprite,
            this.player,
            gameStore.getMount(pemAbsentNow ? 'path' : 'brent'),
            this.playerFacing,
            false,
            false
          );
        }
        if (pathMountedNow && this.pathMountSprite) {
          this.updateSingleMountVisual(
            this.pathMountSprite,
            this.companion,
            gameStore.getMount(pemAbsentNow ? 'sullivan' : 'path'),
            this.companionFacing,
            false,
            false
          );
        }
        if (sullivanMountedNow && this.sullivanMountSprite && this.sullivanSprite) {
          this.updateSingleMountVisual(
            this.sullivanMountSprite,
            this.sullivanSprite,
            gameStore.getMount('sullivan'),
            this.sullivanFacing,
            false,
            false
          );
        }
      }
      return;
    }

    if (this.storyEventGraceTimer > 0) {
      this.storyEventGraceTimer = Math.max(0, this.storyEventGraceTimer - dt);
    }

    if (this.mercyCarriageInstance) {
      this.mercyCarriageInstance.update(this.elapsed);
    }

    // Crimson Dusk overworld timer:
    // - Begins counting ONLY after the starting area gate is opened.
    // - Never counts inside dungeons, cutscenes, dialogues, fishing, or battles.
    // - Pauses once the party boards Pemberton's noble carriage for Llew Family Mansion until resumed later in the story.
    // - Uses delta capped at 1.0s so low-FPS / idle frames still advance in real time.
    const duskDt = Math.min(Math.max(delta / 1000, 0), 1.0);
    if (this.ambushPostDuskDelay > 0) {
      this.ambushPostDuskDelay = Math.max(0, this.ambushPostDuskDelay - duskDt);
    }
    if (gameStore.isStartingZoneGateOpen() && !gameStore.isCrimsonDuskPausedForStory()) {
      const pauseDuskForShowdown =
        !gameStore.quest.sullivanJoined &&
        (this.isStandingStonesShowdownApproach() ||
          gameStore.seenStoryBeats.has('sullivan_ambush') ||
          gameStore.quest.llewAmbushCleared);
      if (!gameStore.crimsonDuskActive) {
        if (!pauseDuskForShowdown) {
          gameStore.crimsonDuskTimer = Math.min(
            CRIMSON_DUSK_CYCLE_SECONDS,
            gameStore.crimsonDuskTimer + duskDt
          );
        }
        if (
          !pauseDuskForShowdown &&
          gameStore.crimsonDuskTimer >= CRIMSON_DUSK_CYCLE_SECONDS &&
          !this.isInsideStartingZone(this.player.x, this.player.y) &&
          !this.isStandingStonesShowdownApproach() &&
          !this.isAmbushImminent()
        ) {
          this.enterCrimsonDusk();
          if (this.dialogueOpen) return;
        }
      } else {
        if (this.isStandingStonesShowdownApproach()) {
          this.triggerPrematureCrimsonDuskFadeForShowdown();
          return;
        }
        if (this.isAmbushImminent()) {
          this.disperseCrimsonDuskForAmbush();
        } else {
          gameStore.crimsonDuskTimer += duskDt;
          this.crimsonHudSyncAccum += duskDt;
          if (this.crimsonHudSyncAccum >= 1.0) {
            this.crimsonHudSyncAccum = 0;
            gameStore.emitCrimsonDuskHud();
          }
          if (gameStore.crimsonDuskTimer >= CRIMSON_DUSK_DURATION_SECONDS) {
            this.exitCrimsonDusk(false);
          }
        }
      }
    }

    // Ambush in the Mist 2-minute overworld fallback timer:
    // - Runs only on the overworld after completing Milepost III while Ambush in the Mist has not yet triggered.
    // - Pauses during dialogues, cutscenes, menus, battles, fast travel, fishing, interiors, and dungeons.
    // - Disperses Crimson Dusk a few seconds before triggering so Sullivan never appears during Crimson Dusk.
    if (
      gameStore.isAmbushFallbackEligible() &&
      !this.fishingActive &&
      !this.storyEventSequenceActive &&
      !this.llewInterceptInProgress &&
      !this.hawkeTownGreetingInProgress &&
      !this.pembertonTownInterceptInProgress &&
      !this.ambushIntroInProgress
    ) {
      gameStore.ambushFallbackTimer = Math.min(
        AMBUSH_FALLBACK_SECONDS,
        gameStore.ambushFallbackTimer + duskDt
      );
      if (
        gameStore.crimsonDuskActive &&
        gameStore.ambushFallbackTimer >= AMBUSH_FALLBACK_SECONDS - 4.0
      ) {
        this.disperseCrimsonDuskForAmbush();
      }
      if (
        gameStore.ambushFallbackTimer >= AMBUSH_FALLBACK_SECONDS &&
        !gameStore.crimsonDuskActive &&
        this.ambushPostDuskDelay <= 0
      ) {
        this.startNorthernRoadAmbushSequence();
        return;
      }
    }

    // Keyboard & Gamepad movement
    let vx = 0;
    let vy = 0;
    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;

      const eJustDown = Phaser.Input.Keyboard.JustDown(this.keys.E);
      const spaceJustDown = Phaser.Input.Keyboard.JustDown(this.keys.SPACE);
      if (eJustDown || spaceJustDown) {
        const nearby = this.findBestInteractive(this.player.x, this.player.y, 0);
        if (nearby) {
          this.invokeInteractive(nearby);
          return;
        }
        if (spaceJustDown && this.elapsed > 0.45 && gameStore.hasAnyMount()) {
          if (gameStore.mounted) {
            this.dismountHorses();
            return;
          }
          const nearAnyMount = gameStore.getMountedMembers().some((m) => {
            const pos = gameStore.getMount(m)?.pos;
            return Boolean(pos) && Math.hypot(this.player.x - pos!.x, this.player.y - pos!.y) <= 135;
          });
          if (nearAnyMount) {
            this.mountHorses();
            return;
          }
        }
      }
    }

    const gp = this.readGamepadAxes();
    if (Math.abs(gp.x) > 0.1 || Math.abs(gp.y) > 0.1) {
      vx = gp.x;
      vy = gp.y;
    }

    let gpSprint = false;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      for (const pad of pads) {
        if (!pad) continue;
        if (pad.buttons[1]?.pressed || pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) {
          gpSprint = true;
          break;
        }
      }
    }
    if (this.whistleCooldown > 0) {
      this.whistleCooldown = Math.max(0, this.whistleCooldown - dt);
    }
    if (this.whistleKey && Phaser.Input.Keyboard.JustDown(this.whistleKey)) {
      this.whistleForMounts();
    }

    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld()) || gpSprint;
    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
    const pemAbsentUpdate = gameStore.isPembertonAbsent();
    const brentMounted = Boolean(isMounted && gameStore.getMount(pemAbsentUpdate ? 'path' : 'brent') && this.brentMountSprite);
    const pathMounted = Boolean(isMounted && gameStore.getMount(pemAbsentUpdate ? 'sullivan' : 'path') && this.pathMountSprite);
    const sullivanMounted = Boolean(
      isMounted &&
        !pemAbsentUpdate &&
        (gameStore.isLlewPartyActive() || gameStore.quest.sullivanJoined || gameStore.isNickActiveInParty()) &&
        gameStore.getMount('sullivan') &&
        this.sullivanMountSprite
    );
    this.syncMountedPartyVisibility();
    this.mStoryFollowers?.update(
      dt,
      this.pathTrail,
      { x: this.companion.x, y: this.companion.y },
      this.playerFacing,
      isRunning,
      isMounted
    );
    const leadMountMember = isMounted ? this.getMountedLeadMember() : null;
    const leadBondSpeedMult = leadMountMember ? gameStore.getMountSpeedMultiplier(leadMountMember) : 1;
    const speed = isMounted ? (isRunning ? 720 : 560) * leadBondSpeedMult : isRunning ? 435 : 260;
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
          const target = this.pendingInteract;
          this.pendingInteract = null;
          if (this.isInteractiveAvailable(target)) {
            this.invokeInteractive(target);
            return;
          }
        }
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    if (this.southRoadBarrierCooldown > 0) {
      this.southRoadBarrierCooldown = Math.max(0, this.southRoadBarrierCooldown - dt);
    }

    const moving = Math.hypot(vx, vy) > 5;
    if (moving) {
      const prevX = this.player.x;
      const prevY = this.player.y;
      const nextX = Phaser.Math.Clamp(this.player.x + vx * dt, 70, WORLD_WIDTH - 70);
      const nextY = Phaser.Math.Clamp(this.player.y + vy * dt, WORLD_MIN_Y + 100, WORLD_HEIGHT - 70);
      const xBlocked = this.isBlockedByTerrain(nextX, this.player.y);
      if (!xBlocked) {
        this.player.x = nextX;
      }
      const yBlocked = this.isBlockedByTerrain(this.player.x, nextY);
      if (!yBlocked) {
        this.player.y = nextY;
      } else if (
        vy > 0 &&
        this.southRoadBarrierCooldown <= 0 &&
        !this.dialogueOpen &&
        Math.abs(this.player.x - SOUTH_COBBLE_GATE_X) <= SOUTH_COBBLE_GATE_HALF_WIDTH + 30 &&
        nextY >= getWorldBoundsAtX(this.player.x).maxY - 78
      ) {
        const southRoadUnlocked =
          gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done') ||
          gameStore.seenStoryBeats.has('southern_road_arrived_intro') ||
          gameStore.seenStoryBeats.has('southern_road_unlocked') ||
          gameStore.visitedLocations.has('ft_north_gate') ||
          gameStore.visitedLocations.has('ft_homestead_lane') ||
          gameStore.exploredSouthRoadCells.size > 0;
        if (southRoadUnlocked) {
          this.southRoadBarrierCooldown = 2.6;
          this.moveTarget = null;
          this.pendingInteract = null;
          this.moveMarker.setVisible(false);
          audioManager.playSfx('click');
          this.cameras.main.fadeOut(320, 12, 10, 8);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start('SouthernRoadScene', {
              entry: 'north_gate',
              facing: 'down',
            });
          });
          return;
        }
        this.southRoadBarrierCooldown = 2.6;
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          speakerTone: 'brent',
          body:
            'Brent slows at the open southern highway and glances back toward the highland road.\n\n' +
            '"Hold on—we still have business to take care of in this area. We can\'t head further south just yet."',
          actions: [
            {
              label: 'Turn Back',
              primary: true,
              onClick: () => {
                gameEvents.emit('ui:close-dialogue');
              },
            },
          ],
        } as DialoguePayload);
      }
      const movedDx = this.player.x - prevX;
      const movedDy = this.player.y - prevY;
      const movedDist = Math.hypot(movedDx, movedDy);
      if (this.moveTarget && movedDist < 0.25 && (xBlocked || yBlocked)) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
      }
      const stepStride = isMounted ? (isRunning ? 56 : 66) : isRunning ? 38 : 46;
      if (movedDist > 0.25) {
        const surface = this.getSurfaceType(this.player.x, this.player.y);
        if (isMounted) {
          // Build horse-and-rider familiarity gradually over sustained riding across the overworld
          const bondRate = isRunning ? 0.35 : 0.24;
          for (const m of gameStore.getMountedMembers()) {
            gameStore.addMountBond(m, bondRate * dt);
          }
          // Synchronize hoofbeats directly to the horse's animation & stride bob cadence
          const gaitFreq = (isRunning ? 13 : 9.5) * (0.96 + (leadBondSpeedMult - 1) * 0.65);
          const prevBeat = Math.floor(this.mountGaitPhase / Math.PI);
          this.mountGaitPhase += dt * gaitFreq;
          const nextBeat = Math.floor(this.mountGaitPhase / Math.PI);
          if (nextBeat > prevBeat) {
            this.mountHoofStep = (this.mountHoofStep + 1) % 4;
            const hoofVol = surface === 'cobble' ? 0.64 : surface === 'dirt' ? 0.56 : 0.48;
            const leadPitch = this.mountHoofStep % 2 === 0 ? 1.07 : 0.91;
            audioManager.playHorseHoofbeat(0, hoofVol, leadPitch);
            if (isRunning) {
              // Galloping lead-follow double-beat cadence
              this.time.delayedCall(72, () => {
                if (gameStore.mounted && !this.dialogueOpen) {
                  audioManager.playHorseHoofbeat(0, hoofVol * 0.78, leadPitch * 0.94);
                }
              });
            }
            this.spawnFootstepPuff(this.player.x, this.player.y + 30, surface, movedDx, movedDy);
          }
          this.stepDistAccum += movedDist;
          if (this.stepDistAccum >= stepStride) {
            this.stepDistAccum -= stepStride;
            gameStore.revealMapAround(this.player.x, this.player.y, 920);
          }
        } else {
          // Gentle familiarity trickle over time while a horse remains assigned to its rider
          if (gameStore.hasAnyMount()) {
            for (const m of gameStore.getMountedMembers()) {
              gameStore.addMountBond(m, 0.02 * dt);
            }
          }
          this.stepDistAccum += movedDist;
          if (this.stepDistAccum >= stepStride) {
            this.stepDistAccum -= stepStride;
            this.stepSide = -this.stepSide;
            gameStore.revealMapAround(this.player.x, this.player.y, 920);
            audioManager.playFootstep(surface);
            this.spawnFootstepPuff(this.player.x, this.player.y, surface, movedDx, movedDy);
          }
        }
      }
      this.playerFacing = this.resolveFacing(vx, vy, this.playerFacing, 4);
      if (this.playerFacing === 'left' || this.playerFacing === 'right') {
        this.facingRight = this.playerFacing === 'right';
      }
      this.applyCharacterFacing(this.player, true, this.playerFacing, true, 0.36, isRunning, brentMounted);
    } else {
      this.stepDistAccum = Math.min(this.stepDistAccum, 24);
      this.mountGaitPhase = 0;
      this.applyCharacterFacing(this.player, true, this.playerFacing, false, 0.36, false, brentMounted);
    }

    this.player.setDepth(this.player.y);
    this.playerShadow
      .setPosition(this.player.x, this.player.y + (brentMounted ? 26 : -2))
      .setScale(brentMounted ? 1.52 : 0.75, brentMounted ? 0.79 : 0.66)
      .setDepth(this.player.y - 2);
    gameStore.playerPos = { x: this.player.x, y: this.player.y };

    // Update forested overworld ambient audio (rustling leaves & distant birdsong) based on nearby tree canopy
    this.forestAudioAccum += dt;
    if (this.forestAudioAccum >= 0.28) {
      this.forestAudioAccum = 0;
      this.updateForestAmbience(false);
    }

    // Update party follow (mounted formation with per-member visibility & spacing, or normal on-foot follow)
    const prevCompX = this.companion.x;
    const prevCompY = this.companion.y;
    const prevSulX = this.sullivanSprite?.x ?? 0;
    const prevSulY = this.sullivanSprite?.y ?? 0;
    if (isMounted) {
      this.updateMountedPartyFollow(dt, moving, isRunning);
    } else {
      this.updateCompanionFollow(dt, isRunning, false, false);
    }
    const companionMoving = Math.hypot(this.companion.x - prevCompX, this.companion.y - prevCompY) > 0.35;
    const sullivanMoving = this.sullivanSprite
      ? Math.hypot(this.sullivanSprite.x - prevSulX, this.sullivanSprite.y - prevSulY) > 0.35
      : false;

    // Sync directional horseback riding sprites for each mounted party member!
    if (isMounted) {
      const pemAbsentMove = gameStore.isPembertonAbsent();
      if (brentMounted && this.brentMountSprite) {
        this.updateSingleMountVisual(
          this.brentMountSprite,
          this.player,
          gameStore.getMount(pemAbsentMove ? 'path' : 'brent'),
          this.playerFacing,
          moving,
          isRunning
        );
      }
      if (pathMounted && this.pathMountSprite) {
        this.updateSingleMountVisual(
          this.pathMountSprite,
          this.companion,
          gameStore.getMount(pemAbsentMove ? 'sullivan' : 'path'),
          this.companionFacing,
          moving || companionMoving,
          isRunning
        );
      }
      if (!pemAbsentMove && sullivanMounted && this.sullivanMountSprite && this.sullivanSprite) {
        this.updateSingleMountVisual(
          this.sullivanMountSprite,
          this.sullivanSprite,
          gameStore.getMount('sullivan'),
          this.sullivanFacing,
          moving || sullivanMoving,
          isRunning
        );
      }
      const dismountInter = this.interactives.find((i) => i.id === 'dismount_active_horse');
      if (dismountInter) {
        dismountInter.x = this.player.x;
        dismountInter.y = this.player.y;
      }
    }

    // Update living-world NPCs, animals, passing horseback riders, wild horse herd, and wild chase events
    this.livingWorld?.update(dt);
    this.wildHorses?.update(dt);
    // Fade buildings slightly & highlight party silhouettes whenever a party member walks behind a building
    this.updateBuildingOcclusion(dt);

    // Update storybook quest turn-in indicators above NPCs/boards (runs even during dialogue so turn-ins clear immediately)
    for (const ind of this.questTurnInIndicators) {
      const ready = ind.isReady();
      ind.container.setVisible(ready);
      if (ready) {
        ind.container.y = ind.baseY + Math.sin(this.elapsed * 3.8 + ind.phase) * 4;
        if (ind.glow) {
          ind.glow.setAlpha(0.5 + 0.25 * Math.sin(this.elapsed * 4.4 + ind.phase));
          ind.glow.setScale(1.12 + 0.16 * Math.sin(this.elapsed * 4.4 + ind.phase));
        }
      }
    }

    // Check landmark & road exploration story beats
    this.checkStoryBeatTriggers();
    if (this.dialogueOpen) return;

    // Seamless walk-in doorway trigger for Briarhollow Library front steps
    if (!this.transitioningToBattle && !gameStore.mounted) {
      const libX = BRIARHOLLOW_CENTER.x + 85;
      const libY = BRIARHOLLOW_CENTER.y - 495;
      if (
        this.player.x >= libX + 40 &&
        this.player.x <= libX + 185 &&
        this.player.y >= libY - 46 &&
        this.player.y <= libY + 26
      ) {
        this.enterBriarhollowInterior('library', libX + 64, libY + 114);
        if (this.transitioningToBattle) return;
      }

      // Seamless walk-in doorway trigger for Briarhollow Inn arched front-left door
      const innX = BRIARHOLLOW_CENTER.x - 660;
      const innY = BRIARHOLLOW_CENTER.y - 195;
      if (
        this.player.x >= innX - 165 &&
        this.player.x <= innX + 15 &&
        this.player.y >= innY - 58 &&
        this.player.y <= innY + 28
      ) {
        this.enterBriarhollowInterior('inn', innX - 64, innY + 96);
        if (this.transitioningToBattle) return;
      }
    }

    // Pulse Warden Mael's golden beacon beside the Crossroads Gate when the starter quest is ready to turn in
    if (this.wardenReadyGlow) {
      if (gameStore.isFirstQuestReadyToTurnIn()) {
        this.wardenReadyGlow.setAlpha(0.55 + 0.3 * Math.sin(this.elapsed * 4.5));
        this.wardenReadyGlow.setScale(1.55 + 0.25 * Math.sin(this.elapsed * 4.5));
      } else {
        this.wardenReadyGlow.setAlpha(0);
      }
    }

    // Update nearby prompt text
    const nearInteractive = this.findBestInteractive(this.player.x, this.player.y, 0);
    gameEvents.emit(
      'hud:prompt',
      nearInteractive
        ? `Press E / Space or Tap: ${nearInteractive.label}`
        : 'Shift: Run • M: Map • C: Menu • Q: Quest Log • B: Talk • E: Interact'
    );

    // Update roaming specters & check encounter collision (Briarhollow Village perimeter stays safe!)
    const inBriarhollowSafeZone =
      Phaser.Math.Distance.Between(this.player.x, this.player.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) < 460;

    if (!this.sullivanBgmActive && !this.transitioningToBattle) {
      const desiredTrack = this.getOverworldBgmTrack();
      if (desiredTrack !== audioManager.getCurrentTrack()) {
        audioManager.playBgm(desiredTrack);
      }
    }

    if (this.wolfHowlCooldown > 0) {
      this.wolfHowlCooldown = Math.max(0, this.wolfHowlCooldown - dt);
    }
    for (const spec of this.specters) {
      if (!spec.sprite?.active || !spec.sprite.visible || spec.sprite.alpha <= 0.05) continue;
      const isDuskBoss = spec.spawn.kind === 'dusk_harvester' || spec.spawn.kind === 'dusk_stag';
      const isDuskVariant =
        spec.spawn.kind === 'crimson_ghoul' ||
        spec.spawn.kind === 'crimson_phantom' ||
        spec.spawn.kind === 'crimson_wolf_pack';
      const isFloating =
        spec.spawn.kind === 'phantom' ||
        spec.spawn.kind === 'crimson_phantom' ||
        spec.spawn.kind === 'reaver' ||
        spec.spawn.kind === 'mist_sovereign' ||
        spec.spawn.kind === 'bounty_bell_wraith' ||
        spec.spawn.kind === 'bounty_mire_revenant' ||
        spec.spawn.kind === 'bounty_gravedigger_wraith' ||
        spec.spawn.kind === 'bounty_starfall_archivist';
      const isWolfPack =
        spec.spawn.kind === 'wolf_pack' ||
        spec.spawn.kind === 'crimson_wolf_pack' ||
        spec.spawn.kind === 'bounty_silvermane_alpha';
      const isLeftFacingAsset =
        spec.spawn.kind === 'wolf_pack' || spec.spawn.kind === 'bounty_silvermane_alpha';
      if (!spec.chasing && (Math.abs(spec.shadow.x - this.player.x) > 1700 || Math.abs(spec.shadow.y - this.player.y) > 1200)) {
        continue;
      }
      const distToHero = Phaser.Math.Distance.Between(this.player.x, this.player.y, spec.shadow.x, spec.shadow.y);
      const distFromAnchor = Phaser.Math.Distance.Between(spec.baseX, spec.baseY, spec.shadow.x, spec.shadow.y);

      if (gameStore.crimsonDuskActive) {
        if ((isDuskVariant || isDuskBoss) && distToHero < 560 && this.wolfHowlCooldown <= 0) {
          const proximity = Phaser.Math.Clamp(1 - distToHero / 560, 0.25, 0.95);
          audioManager.playCrimsonDuskEerieSound(proximity);
          this.wolfHowlCooldown = Phaser.Math.FloatBetween(12, 18);
        }
      } else if (isWolfPack && distToHero < 520 && this.wolfHowlCooldown <= 0) {
        const proximity = Phaser.Math.Clamp(1 - distToHero / 520, 0.25, 0.95);
        audioManager.playDistantWolfHowl(proximity);
        this.wolfHowlCooldown = Phaser.Math.FloatBetween(13, 19);
      }

      const curX = spec.shadow.x;
      const curY = spec.shadow.y;
      let targetX = curX;
      let targetY = curY;
      let moveSpeed = spec.spawn.patrolSpeed;
      let isChasing = false;

      // During Crimson Dusk, night-phase enemies detect from a wider radius, chase faster, and pursue the party much longer!
      const detectRadius = isDuskBoss ? 440 : isDuskVariant ? 420 : 210;
      const leashHeroDist = isDuskBoss ? 760 : isDuskVariant ? 720 : 210;
      const leashAnchorDist = isDuskBoss ? 1050 : isDuskVariant ? 980 : 340;
      const chaseSpeedMult = isDuskVariant ? 2.25 : isDuskBoss ? 2.1 : 1.45;

      if (this.nickBanishCooldown > 0) {
        this.nickBanishCooldown = Math.max(0, this.nickBanishCooldown - dt);
      }
      const nCamp = NPC_LOCATIONS.nickWagon;
      const nHorseX = nCamp.x - 168;
      const nHorseY = nCamp.y + 42;
      const inNickCampSafeZone = Math.hypot(this.player.x - nCamp.x, this.player.y - nCamp.y) < 340;

      const isMonsterOnScreen =
        spec.sprite.active &&
        spec.sprite.visible &&
        spec.sprite.alpha > 0.05 &&
        this.cameras.main.worldView.contains(spec.sprite.x, spec.sprite.y);
      const canAggro = !inBriarhollowSafeZone && !inNickCampSafeZone && this.encounterCooldown <= 0 && isMonsterOnScreen;
      if (canAggro && (distToHero < detectRadius || (spec.chasing && distToHero < leashHeroDist && distFromAnchor < leashAnchorDist))) {
        spec.chasing = true;
        isChasing = true;
        targetX = this.player.x;
        targetY = this.player.y;
        moveSpeed = spec.spawn.patrolSpeed * chaseSpeedMult;
      } else {
        spec.chasing = false;
        // Patrol smoothly around anchor without teleporting across water
        spec.angle += (spec.spawn.patrolSpeed / Math.max(40, spec.spawn.patrolRadius)) * dt;
        targetX = spec.baseX + Math.cos(spec.angle) * spec.spawn.patrolRadius;
        targetY = spec.baseY + Math.sin(spec.angle * 0.8) * (spec.spawn.patrolRadius * 0.45);
        moveSpeed = spec.spawn.patrolSpeed * 1.15;
      }

      const allowRoad = gameStore.crimsonDuskActive && !spec.spawn.id.startsWith('start_zone_');
      const moved = this.moveEnemyWithAvoidance(curX, curY, targetX, targetY, moveSpeed * dt, allowRoad);
      let nextX = moved.x;
      let nextY = moved.y;
      if (!isChasing && moved.blocked) {
        // Advance patrol angle faster when skirting a pond or riverbank so enemies curve smoothly away
        spec.angle += (spec.spawn.patrolSpeed / Math.max(40, spec.spawn.patrolRadius)) * dt * 1.5;
      }

      // Nick's Safe Haven Ward: banish/repel ANY enemy (normal or Crimson Dusk) that approaches his wagon or cart horse!
      const distToWagon = Math.hypot(nextX - nCamp.x, nextY - nCamp.y);
      const distToHorse = Math.hypot(nextX - nHorseX, nextY - nHorseY);
      if (distToWagon < 335 || distToHorse < 255) {
        spec.chasing = false;
        const awayAng = Math.atan2(nextY - nCamp.y, nextX - nCamp.x);
        const pushed = this.findDryLandPosition(
          nCamp.x + Math.cos(awayAng) * 475,
          nCamp.y + Math.sin(awayAng) * 475
        );
        nextX = pushed.x;
        nextY = pushed.y;

        if (this.nickBanishCooldown <= 0) {
          this.nickBanishCooldown = 1.6;
          if (Math.hypot(this.player.x - nCamp.x, this.player.y - nCamp.y) < 1100) {
            audioManager.playSfx('ward');
          }
          const wardRing = this.add
            .image(nCamp.x, nCamp.y - 16, 'veiled_rune_ring')
            .setTint(0xffdf80)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.7, 0.36)
            .setAlpha(0.92)
            .setDepth(4880);
          this.tweens.add({
            targets: wardRing,
            scaleX: 3.1,
            scaleY: 1.55,
            angle: 110,
            alpha: 0,
            duration: 580,
            ease: 'Cubic.easeOut',
            onComplete: () => wardRing.destroy(),
          });
          for (let bi = 0; bi < 8; bi++) {
            const bang = (bi / 8) * Math.PI * 2;
            const spark = this.add
              .image(nextX + Math.cos(bang) * 16, nextY - 36 + Math.sin(bang) * 12, 'sparkle_star')
              .setTint(bi % 2 === 0 ? 0xffe48a : 0xffb366)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.75)
              .setAlpha(0.95)
              .setDepth(4890);
            this.tweens.add({
              targets: spark,
              x: nextX + Math.cos(bang) * 68,
              y: nextY - 62 + Math.sin(bang) * 42,
              scale: 0.14,
              alpha: 0,
              duration: 520,
              ease: 'Quad.easeOut',
              onComplete: () => spark.destroy(),
            });
          }
          const banishPop = this.add
            .text(nextX, nextY - 124, '✦ BANISHED BY NICK!', {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '15px',
              color: '#ffe89c',
              stroke: '#24140a',
              strokeThickness: 3,
            })
            .setOrigin(0.5, 0.5)
            .setDepth(4900);
          this.tweens.add({
            targets: banishPop,
            y: banishPop.y - 16,
            duration: 380,
            ease: 'Quad.easeOut',
          });
          this.tweens.add({
            targets: banishPop,
            y: banishPop.y - 34,
            alpha: 0,
            delay: 2200,
            duration: 800,
            ease: 'Quad.easeIn',
            onComplete: () => banishPop.destroy(),
          });
        }
      }

      const dx = nextX - curX;
      if (Math.abs(dx) > 0.2) {
        // phantom_float and ghoul_walk face right; wolf_walk and all Crimson Dusk custom sprites face left
        if (isLeftFacingAsset) {
          spec.sprite.setFlipX(dx > 0);
        } else {
          spec.sprite.setFlipX(dx < 0);
        }
      }

      spec.shadow.setPosition(nextX, nextY).setDepth(nextY - 1);
      const prowlBob = isDuskVariant || isDuskBoss ? Math.sin(this.elapsed * (isChasing ? 7.5 : 4.0) + spec.angle) * (isFloating ? 6 : 2.5) : 0;
      spec.sprite
        .setPosition(
          nextX,
          isFloating
            ? nextY - (spec.spawn.kind === 'crimson_phantom' ? 26 : 46) + Math.sin(this.elapsed * 2.5 + spec.angle) * 6
            : nextY + prowlBob
        )
        .setDepth(nextY);
      const labelOffsetY =
        spec.spawn.kind === 'dusk_stag'
          ? 216
          : spec.spawn.kind === 'dusk_harvester'
            ? 196
            : spec.spawn.kind === 'crimson_ghoul'
              ? 176
              : spec.spawn.kind === 'crimson_phantom'
                ? 140
                : spec.spawn.kind === 'crimson_wolf_pack'
                  ? 98
                  : spec.spawn.kind === 'reaver' || spec.spawn.kind === 'mist_sovereign'
                    ? 132
                    : isWolfPack
                      ? 88
                      : 116;
      spec.label.setPosition(nextX, nextY - labelOffsetY);

      if (isDuskBoss) {
        const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 4.2 + spec.angle);
        if (spec.bossAura) {
          spec.bossAura
            .setPosition(nextX, nextY - 86 + prowlBob)
            .setScale(3.4 + pulse * 0.75)
            .setAlpha(0.42 + pulse * 0.28)
            .setDepth(nextY - 1);
        }
        if (spec.bossRing) {
          spec.bossRing
            .setPosition(nextX, nextY - 4)
            .setScale(0.95 + pulse * 0.14)
            .setAlpha(0.55 + pulse * 0.35)
            .setDepth(nextY - 2);
        }
        // Emit rising crimson ember/sparkle particles around visible Crimson Dusk bosses
        const distForVfx = Phaser.Math.Distance.Between(this.player.x, this.player.y, nextX, nextY);
        if (distForVfx < 960) {
          spec.bossParticleTimer = (spec.bossParticleTimer ?? 0.1) - dt;
          if (spec.bossParticleTimer <= 0) {
            spec.bossParticleTimer = Phaser.Math.FloatBetween(0.08, 0.15);
            const px = nextX + Phaser.Math.FloatBetween(-46, 46);
            const py = nextY - Phaser.Math.FloatBetween(12, 130);
            const useStar = Math.random() < 0.45;
            const ember = this.add
              .image(px, py, useStar ? 'sparkle_star' : 'memory_wisp')
              .setScale(useStar ? Phaser.Math.FloatBetween(0.28, 0.48) : Phaser.Math.FloatBetween(0.45, 0.85))
              .setTint(Math.random() < 0.5 ? 0xff2233 : 0xff5a4a)
              .setAlpha(0.88)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setDepth(nextY + 8);
            this.tweens.add({
              targets: ember,
              x: px + Phaser.Math.FloatBetween(-18, 18),
              y: py - Phaser.Math.FloatBetween(42, 82),
              scale: 0.05,
              alpha: 0,
              duration: Phaser.Math.Between(650, 1050),
              ease: 'Quad.easeOut',
              onComplete: () => ember.destroy(),
            });
          }
        }
      }

      const postDistToHero = Phaser.Math.Distance.Between(this.player.x, this.player.y, nextX, nextY);
      const postOnScreen =
        spec.sprite.active &&
        spec.sprite.visible &&
        spec.sprite.alpha > 0.05 &&
        this.cameras.main.worldView.contains(spec.sprite.x, spec.sprite.y);
      if (!inBriarhollowSafeZone && !inNickCampSafeZone && this.encounterCooldown <= 0 && postOnScreen && postDistToHero < 54) {
        this.triggerBattle(spec.spawn.kind, spec.spawn.id);
        return;
      }
    }

    this.updateRandomRoadEvents(dt);
  }

  private updateRandomRoadEvents(dt: number): void {
    if (!this.player) return;

    // Animate & expire active road event
    if (this.activeRoadEvent) {
      const ev = this.activeRoadEvent;
      ev.life -= dt;

      if (!ev.departing) {
        // Gentle strolling motion for traveling NPCs or bobbing for memory echoes
        if (ev.vx !== 0 || ev.vy !== 0) {
          const nx = Phaser.Math.Clamp(ev.x + ev.vx * dt, 160, WORLD_WIDTH - 160);
          const ny = Phaser.Math.Clamp(ev.y + ev.vy * dt, WORLD_MIN_Y + 160, WORLD_HEIGHT - 160);
          if (!this.isBlockedByTerrain(nx, ny) && !this.isBlockedByWater(nx, ny, 64, false)) {
            ev.x = nx;
            ev.y = ny;
          } else {
            // Gently turn back along dry roadside ground instead of stepping toward water or obstacles
            ev.vx = -ev.vx;
            ev.vy = -ev.vy;
          }
          if (Math.abs(ev.vx) > 0.5) {
            ev.sprite.setFlipX(ev.vx < 0);
          }
          const isAnimatedNpc = ev.sprite instanceof Phaser.GameObjects.Sprite && ev.sprite.anims.isPlaying;
          const bob = isAnimatedNpc ? 0 : Math.sin(this.elapsed * 6.5) * 1.8;
          ev.sprite.setPosition(ev.x, ev.y + bob).setDepth(ev.y);
          ev.shadow.setPosition(ev.x, ev.y - 2).setDepth(ev.y - 1);
          if (ev.glow) ev.glow.setPosition(ev.x, ev.y - 42).setDepth(ev.y - 1);
          ev.tag.setPosition(ev.x, ev.y - 102);
          const inter = this.interactives.find((pt) => pt.id === ev.id);
          if (inter) {
            inter.x = ev.x;
            inter.y = ev.y;
          }
        } else if (ev.kind === 'memory_echo') {
          const floatY = Math.sin(this.elapsed * 3.2) * 8;
          ev.sprite.setPosition(ev.x, ev.y - 42 + floatY).setDepth(ev.y);
          if (ev.glow) ev.glow.setPosition(ev.x, ev.y - 42 + floatY);
        }

        const distFromHero = Phaser.Math.Distance.Between(this.player.x, this.player.y, ev.x, ev.y);
        if (ev.life <= 0 || distFromHero > 1200 || gameStore.crimsonDuskActive) {
          this.departRandomRoadEvent();
        }
      }
      return;
    }

    // Don't spawn new road events during Crimson Dusk, inside the starting zone, inside Briarhollow Village, or around story-triggered events
    if (
      this.dialogueOpen ||
      this.transitioningToBattle ||
      this.llewInterceptInProgress ||
      this.hawkeTownGreetingInProgress ||
      this.pembertonTownInterceptInProgress ||
      this.storyEventSequenceActive ||
      this.storyEventGraceTimer > 0 ||
      gameStore.crimsonDuskActive
    ) {
      return;
    }
    if (this.isInsideStartingZone(this.player.x, this.player.y)) return;
    if (this.isNearStoryEventZone(this.player.x, this.player.y)) return;
    if (
      Phaser.Math.Distance.Between(this.player.x, this.player.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) < 580
    ) {
      return;
    }

    this.roadEventCooldown -= dt;
    if (this.roadEventCooldown > 0) return;

    this.spawnRandomRoadEvent();
    this.roadEventCooldown = Phaser.Math.FloatBetween(44, 68);
  }

  private spawnRandomRoadEvent(): void {
    const roadPts = this.mainRoadSplineWorld.length >= 2 ? this.mainRoadSplineWorld : ROAD_WAYPOINTS;
    // Find a main-road point 340..620 px away from the player (outside start zone, village, water crossings, and story-event zones)
    const candidates: Array<{ x: number; y: number; dx: number; dy: number }> = [];
    for (let i = 0; i < roadPts.length - 1; i++) {
      const p = roadPts[i];
      const next = roadPts[i + 1];
      if (p.x <= STARTING_ZONE_BOUNDS.wallX + 120) continue;
      if (Phaser.Math.Distance.Between(p.x, p.y, BRIARHOLLOW_CENTER.x, BRIARHOLLOW_CENTER.y) < 560) continue;
      if (this.isNearStoryEventZone(p.x, p.y)) continue;
      if (this.isBlockedByWater(p.x, p.y, 120, false)) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y);
      if (d >= 340 && d <= 620) {
        const segDx = next.x - p.x;
        const segDy = next.y - p.y;
        const segLen = Math.hypot(segDx, segDy) || 1;
        candidates.push({ x: p.x, y: p.y, dx: segDx / segLen, dy: segDy / segLen });
      }
    }
    if (candidates.length === 0) return;

    // Shuffle candidates and pick the first one with a strictly dry, clear roadside shoulder
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    let chosen: { x: number; y: number; dx: number; dy: number } | null = null;
    let safePos: { x: number; y: number } | null = null;
    const initialSide = Math.random() < 0.5 ? 1 : -1;
    const isDryRoadsideSpot = (cx: number, cy: number): boolean =>
      isInsideWorldBounds(cx, cy, 140) &&
      !this.isBlockedByWater(cx, cy, 88, false) &&
      !this.isBlockedByTerrain(cx, cy) &&
      !this.isEnemyBlocked(cx, cy) &&
      !this.isNearStoryEventZone(cx, cy);

    for (const cand of candidates) {
      for (const side of [initialSide, -initialSide]) {
        const nx = -cand.dy * side;
        const ny = cand.dx * side;
        for (const offset of [116, 138, 96]) {
          const rawX = Phaser.Math.Clamp(cand.x + nx * offset, 180, WORLD_WIDTH - 180);
          const rawY = Phaser.Math.Clamp(cand.y + ny * offset, 180, WORLD_HEIGHT - 180);
          if (isDryRoadsideSpot(rawX, rawY)) {
            chosen = cand;
            safePos = { x: rawX, y: rawY };
            break;
          }
          const nudged = this.findDryLandPosition(rawX, rawY);
          if (
            Phaser.Math.Distance.Between(nudged.x, nudged.y, cand.x, cand.y) <= 220 &&
            isDryRoadsideSpot(nudged.x, nudged.y)
          ) {
            chosen = cand;
            safePos = nudged;
            break;
          }
        }
        if (safePos) break;
      }
      if (safePos) break;
    }
    if (!chosen || !safePos) return;

    const kinds: Array<'pilgrim' | 'lantern_keeper' | 'memory_echo' | 'wagon_pack' | 'traveling_peddler'> = [
      'pilgrim',
      'lantern_keeper',
      'memory_echo',
      'wagon_pack',
      'traveling_peddler',
    ];
    let idx = Math.floor(Math.random() * kinds.length);
    if (idx === this.lastRoadEventKind) idx = (idx + 1) % kinds.length;
    this.lastRoadEventKind = idx;
    const kind = kinds[idx];

    const id = `road_event_${Date.now()}`;
    const shadow = this.add
      .image(safePos.x, safePos.y - 2, 'ground_shadow')
      .setScale(kind === 'wagon_pack' ? 0.85 : 0.72, 0.55)
      .setAlpha(0.55)
      .setDepth(safePos.y - 1);

    let sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    let glow: Phaser.GameObjects.Image | null = null;
    let tagText = '✦ Roadside Event';
    let label = 'Approach';
    let vx = 0;
    let vy = 0;

    if (kind === 'pilgrim') {
      vx = chosen.dx * 14;
      vy = chosen.dy * 14;
      const npcSprite = this.add
        .sprite(safePos.x, safePos.y, 'npc_herbalist')
        .setOrigin(0.5, 1)
        .setScale(0.31)
        .setTint(0xeef4e8)
        .setFlipX(vx < 0)
        .setDepth(safePos.y);
      if (this.anims.exists('herbalist-walk')) {
        npcSprite.play('herbalist-walk');
      }
      sprite = npcSprite;
      glow = this.add
        .image(safePos.x, safePos.y - 44, 'soft_glow')
        .setTint(0xffdca0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.1)
        .setAlpha(0.45)
        .setDepth(safePos.y - 1);
      tagText = '✦ Traveling Pilgrim';
      label = 'Speak with Traveling Pilgrim Clara';
    } else if (kind === 'lantern_keeper') {
      vx = -chosen.dx * 12;
      vy = -chosen.dy * 12;
      const npcSprite = this.add
        .sprite(safePos.x, safePos.y, 'warden_npc')
        .setOrigin(0.5, 1)
        .setScale(0.32)
        .setFlipX(vx < 0)
        .setDepth(safePos.y);
      if (this.anims.exists('warden-walk')) {
        npcSprite.play('warden-walk');
      }
      sprite = npcSprite;
      glow = this.add
        .image(safePos.x, safePos.y - 52, 'soft_glow')
        .setTint(0xffe69c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.35)
        .setAlpha(0.55)
        .setDepth(safePos.y - 1);
      tagText = '✦ Road Lantern-Keeper';
      label = 'Hail Lantern-Keeper Alden';
    } else if (kind === 'traveling_peddler') {
      vx = chosen.dx * 15;
      vy = chosen.dy * 15;
      const npcSprite = this.add
        .sprite(safePos.x, safePos.y, 'npc_traveler')
        .setOrigin(0.5, 1)
        .setScale(0.31)
        .setTint(0xfff4e4)
        .setFlipX(vx < 0)
        .setDepth(safePos.y);
      if (this.anims.exists('traveler-run')) {
        npcSprite.play('traveler-run');
        npcSprite.anims.timeScale = 0.62;
      }
      sprite = npcSprite;
      glow = this.add
        .image(safePos.x, safePos.y - 44, 'soft_glow')
        .setTint(0xffd28e)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.1)
        .setAlpha(0.42)
        .setDepth(safePos.y - 1);
      tagText = '✦ Passing Peddler';
      label = 'Greet Passing Peddler Tobin';
    } else if (kind === 'memory_echo') {
      sprite = this.add
        .image(safePos.x, safePos.y - 42, 'memory_wisp')
        .setTint(0xffe6a6)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.45)
        .setAlpha(0.85)
        .setDepth(safePos.y);
      glow = this.add
        .image(safePos.x, safePos.y - 42, 'soft_glow')
        .setTint(0xb8d4ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.6)
        .setAlpha(0.5)
        .setDepth(safePos.y - 1);
      tagText = '✦ Drifting Memory Echo';
      label = 'Listen to Memory Echo';
    } else {
      sprite = this.add.image(safePos.x, safePos.y, 'props_herbs').setOrigin(0.5, 0.92).setScale(0.34).setDepth(safePos.y);
      glow = this.add
        .image(safePos.x, safePos.y - 24, 'soft_glow')
        .setTint(0xffe49c)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.2)
        .setAlpha(0.5)
        .setDepth(safePos.y - 1);
      tagText = '✦ Spilled Traveler Pack';
      label = 'Inspect Spilled Pack';
    }

    const tag = this.add
      .text(safePos.x, safePos.y - 102, tagText, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fff4d2',
        backgroundColor: '#2e2118cc',
        padding: { x: 7, y: 2 },
      })
      .setOrigin(0.5, 0.5)
      .setDepth(1950);

    sprite.setAlpha(0);
    shadow.setAlpha(0);
    tag.setAlpha(0);
    this.tweens.add({
      targets: [sprite, shadow, tag],
      alpha: 1,
      duration: 550,
      ease: 'Sine.easeOut',
    });

    this.activeRoadEvent = {
      id,
      kind,
      sprite,
      shadow,
      glow,
      tag,
      x: safePos.x,
      y: safePos.y,
      vx,
      vy,
      life: 58,
      departing: false,
      resolved: false,
    };

    this.interactives.push({
      id,
      x: safePos.x,
      y: safePos.y,
      radius: 76,
      label,
      onInteract: () => this.openRandomRoadEventDialogue(),
    });
  }

  private openRandomRoadEventDialogue(): void {
    const ev = this.activeRoadEvent;
    if (!ev || ev.resolved || ev.departing) return;
    ev.resolved = true;
    audioManager.playSfx('click');
    this.moveTarget = null;
    this.moveMarker.setVisible(false);

    if (ev.kind === 'pilgrim') {
      gameStore.ingredients.moonleaf += 1;
      gameStore.stats.coin += 10;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('heal');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Traveling Pilgrim Clara • Roadside Encounter',
        portrait: 'herbalist',
        speakerTone: 'path',
        body:
          'A mud-spattered pilgrim pauses beside the cobbles, leaning gratefully on her carved ash walking stick.\n\n' +
          '"Bless the lanterns—friendly Hunters on the road! Folk say the mist gets thicker past Heather Ridge, so take this spare sprig of Moonleaf and a few silver pence for your trouble. Safe travels to Briarhollow!"\n\n' +
          '(Received +1 Moonleaf Herb & +10 Coin)',
        actions: [
          {
            label: 'Wish Clara Safe Travels',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.departRandomRoadEvent();
            },
          },
        ],
      } as DialoguePayload);
    } else if (ev.kind === 'lantern_keeper') {
      gameStore.stats.hp = Math.min(gameStore.stats.maxHp, gameStore.stats.hp + 18);
      gameStore.stats.mp = Math.min(gameStore.stats.maxMp, gameStore.stats.mp + 8);
      gameStore.companion.hp = Math.min(gameStore.companion.maxHp, gameStore.companion.hp + 18);
      gameStore.companion.mp = Math.min(gameStore.companion.maxMp, gameStore.companion.mp + 8);
      if (gameStore.quest.sullivanJoined) {
        gameStore.sullivan.hp = Math.min(gameStore.sullivan.maxHp, gameStore.sullivan.hp + 18);
        gameStore.sullivan.mp = Math.min(gameStore.sullivan.maxMp, gameStore.sullivan.mp + 8);
      }
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('ward');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Lantern-Keeper Alden • Brief Happening',
        portrait: 'warden',
        speakerTone: 'brent',
        body:
          'A seasoned Road Lantern-Keeper trims a flickering amber wick before tipping his weathered cap to Brent and Path.\n\n' +
          '"Good to see young Hunters keeping the cobbles warm! Here—stand by my oil-lamp a breath and let the ward-oil steady your limbs. I\'ve got three more posts to trim before the fog rolls in!"\n\n' +
          '(Party restored +18 HP & +8 WP)',
        actions: [
          {
            label: 'Thank Lantern-Keeper Alden',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.departRandomRoadEvent();
            },
          },
        ],
      } as DialoguePayload);
    } else if (ev.kind === 'traveling_peddler') {
      const canBuy = gameStore.stats.coin >= 12;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Peddler Tobin • Roadside Bargain',
        portrait: 'traveler',
        speakerTone: 'neutral',
        body:
          'A cheerful peddler hauling a jingling pack pauses along the verge, wiping mist from his spectacles.\n\n' +
          '"Passing through toward Briarhollow! Tell you what—I\'ve got a spare corked Traveler\'s Cordial and fresh briarberries rattling in my pack. Care to trade 12 Coin for a Traveler\'s Cordial before I head on?"',
        actions: [
          ...(canBuy
            ? [
                {
                  label: 'Buy Traveler\'s Cordial (12 Coin)',
                  primary: true,
                  onClick: () => {
                    gameStore.stats.coin -= 12;
                    gameStore.stats.potions += 1;
                    gameStore.emitHudUpdate();
                    void gameStore.saveNow();
                    audioManager.playSfx('victory');
                    gameEvents.emit('ui:close-dialogue');
                    this.departRandomRoadEvent();
                  },
                },
              ]
            : []),
          {
            label: 'Chat & Wave Them On (+1 Briarberry)',
            primary: !canBuy,
            onClick: () => {
              gameStore.ingredients.briarberry += 1;
              gameStore.emitHudUpdate();
              void gameStore.saveNow();
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.departRandomRoadEvent();
            },
          },
        ],
      } as DialoguePayload);
    } else if (ev.kind === 'memory_echo') {
      gameStore.stats.xp += 18;
      gameStore.companion.xp += 18;
      gameStore.stats.mp = Math.min(gameStore.stats.maxMp, gameStore.stats.mp + 6);
      gameStore.companion.mp = Math.min(gameStore.companion.maxMp, gameStore.companion.mp + 6);
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('ward');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Drifting Memory Echo • Roadside Happening',
        portrait: gameStore.quest.sullivanJoined ? 'sullivan' : 'duo',
        speakerTone: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
        body:
          'A gentle ribbon of warm golden light curls across the cobblestones—echoing the distant laughter of an autumn harvest wagon that rolled down this road decades ago.\n\n' +
          (gameStore.quest.sullivanJoined
            ? 'Sullivan smiles faintly as the golden wisp dissolves upward: "Not every echo in Teyrnas is sorrowful, Brent. Some memories linger simply because the road was loved."'
            : 'Path exhales softly as the golden mist drifts skyward: "Warm and peaceful, Cutlass... like the valley itself wanted to cheer us on."') +
          '\n\n(Party gained +18 XP & +6 WP)',
        actions: [
          {
            label: 'Watch It Drift Away',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.departRandomRoadEvent();
            },
          },
        ],
      } as DialoguePayload);
    } else {
      gameStore.stats.coin += 16;
      gameStore.ingredients.mushroom += 1;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();
      audioManager.playSfx('victory');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Spilled Traveler Pack • Roadside Find',
        portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: 'brent',
        body:
          'Beside a rutted wheel-track lies a weathered twine-wrapped bundle bounced loose from a passing merchant cart.\n\n' +
          'Brent scoops up a handful of loose silver pence and a fresh cluster of dried Lantern Mushrooms: "Finders keepers—better in our satchel than soaked in the fog!"\n\n' +
          '(Found +16 Coin & +1 Lantern Mushroom)',
        actions: [
          {
            label: 'Pocket the Supplies',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.departRandomRoadEvent();
            },
          },
        ],
      } as DialoguePayload);
    }
  }

  private departRandomRoadEvent(): void {
    const ev = this.activeRoadEvent;
    if (!ev || ev.departing) return;
    ev.departing = true;
    this.interactives = this.interactives.filter((pt) => pt.id !== ev.id);

    const targets: Phaser.GameObjects.GameObject[] = [ev.sprite, ev.shadow, ev.tag];
    if (ev.glow) targets.push(ev.glow);

    const walkDistX = ev.vx !== 0 ? Math.sign(ev.vx) * 140 : 0;
    const walkDistY = ev.vy !== 0 ? Math.sign(ev.vy) * 110 : ev.kind === 'memory_echo' ? -80 : 0;

    this.tweens.add({
      targets,
      x: `+=${walkDistX}`,
      y: `+=${walkDistY}`,
      alpha: 0,
      duration: 1450,
      ease: 'Sine.easeIn',
      onComplete: () => {
        ev.sprite.destroy();
        ev.shadow.destroy();
        ev.tag.destroy();
        ev.glow?.destroy();
        if (this.activeRoadEvent === ev) {
          this.activeRoadEvent = null;
        }
      },
    });
  }

  private updateForestAmbience(force = false): void {
    if (!this.player) return;
    const px = this.player.x;
    const py = this.player.y;
    const radius = 420;
    const radiusSq = radius * radius;

    let canopyWeight = 0;
    for (const tree of this.placedTrees) {
      const dx = tree.x - px;
      const dy = tree.y - py;
      const dSq = dx * dx + dy * dy;
      if (dSq < radiusSq) {
        const proximity = 1 - Math.sqrt(dSq) / radius;
        canopyWeight += proximity * (0.75 + tree.scale * 0.5);
      }
    }

    // Smoothly map local tree canopy weight into [0, 1] (3+ nearby oaks reads as lush forest)
    const targetDensity = Phaser.Math.Clamp(canopyWeight / 2.2, 0, 1);
    this.currentForestDensity = force
      ? targetDensity
      : Phaser.Math.Linear(this.currentForestDensity, targetDensity, 0.35);

    audioManager.setForestDensity(this.currentForestDensity, gameStore.crimsonDuskActive);
    const eastBlend = Phaser.Math.Clamp((px - (EASTERN_GATE_X - 180)) / 700, 0, 1);
    audioManager.setEasternWildsBlend(eastBlend);
    const nearHauntedManor =
      Math.hypot(px - HAUNTED_MANOR_CENTER.x, py - (HAUNTED_MANOR_CENTER.y - 240)) < 980;
    audioManager.setHauntedManorMode(nearHauntedManor);
  }

  private updateBuildingOcclusion(dt: number): void {
    const partySprites: Array<Phaser.GameObjects.Sprite | null> = [
      this.player ?? null,
      this.companion ?? null,
      this.sullivanSprite ?? null,
    ];
    const memberOccluded = [false, false, false];
    const blend = Math.min(1, dt * 8.5);

    for (const b of this.buildingOccluders) {
      if (!b.sprite.visible) continue;
      let anyBehind = false;
      const bx = b.sprite.x;
      for (let i = 0; i < partySprites.length; i++) {
        const m = partySprites[i];
        if (!m || !m.active || !m.visible) continue;
        if (
          Math.abs(m.x - bx) <= b.halfW &&
          m.y < b.baseY - 4 &&
          m.y >= b.baseY - b.topReach
        ) {
          anyBehind = true;
          memberOccluded[i] = true;
        }
      }
      const targetAlpha = anyBehind ? 0.56 : 1.0;
      b.sprite.setAlpha(Phaser.Math.Linear(b.sprite.alpha, targetAlpha, blend));
    }

    // Building fade alone is sufficient; keep silhouette highlights hidden
    void memberOccluded;
    for (const sil of this.occludedSilhouettes) {
      sil.ring.setVisible(false);
      sil.glow.setVisible(false);
    }
  }

  private initStaticWorldCulling(startIdx: number, endIdx: number): void {
    const CELL_SIZE = 512;
    const list = this.children.list;
    const end = Math.min(endIdx, list.length);
    const dynamicSet = new Set<Phaser.GameObjects.GameObject>();
    if (this.wardenReadyGlow) dynamicSet.add(this.wardenReadyGlow);
    if (this.startGateBarGfx) dynamicSet.add(this.startGateBarGfx);
    if (this.startGateSprite) dynamicSet.add(this.startGateSprite);
    if (this.startGateShadow) dynamicSet.add(this.startGateShadow);
    for (const l of this.startGateLanterns) {
      dynamicSet.add(l);
    }
    for (const npc of this.villageNpcObjects) {
      dynamicSet.add(npc);
    }
    for (const ind of this.questTurnInIndicators) {
      dynamicSet.add(ind.container);
    }

    for (let i = Math.max(0, startIdx); i < end; i++) {
      const obj = list[i] as Phaser.GameObjects.GameObject &
        Partial<Phaser.GameObjects.Components.Visible> &
        Partial<Phaser.GameObjects.Components.ScrollFactor> &
        Partial<Phaser.GameObjects.Components.GetBounds>;
      if (!obj || dynamicSet.has(obj)) continue;
      if (obj.visible === false || typeof obj.setVisible !== 'function') continue;
      if ((obj.scrollFactorX !== undefined && obj.scrollFactorX !== 1) || (obj.scrollFactorY !== undefined && obj.scrollFactorY !== 1)) {
        continue;
      }
      if (typeof obj.getBounds !== 'function') continue;
      const bounds = obj.getBounds();
      if (!Number.isFinite(bounds.centerX) || !Number.isFinite(bounds.centerY)) continue;
      // Keep world-spanning graphics/ribbons always visible so large continuous paths never pop
      if (bounds.width > 3200 || bounds.height > 3200) continue;

      const cx = Math.floor(bounds.centerX / CELL_SIZE);
      const cy = Math.floor(bounds.centerY / CELL_SIZE);
      const key = `${cx},${cy}`;
      let bucket = this.staticCullCells.get(key);
      if (!bucket) {
        bucket = [];
        this.staticCullCells.set(key, bucket);
      }
      bucket.push(obj as Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Visible);
      obj.setVisible(false);
    }
    this.updateStaticWorldCulling(true);
  }

  private updateStaticWorldCulling(force = false): void {
    if (this.staticCullCells.size === 0) return;
    const CELL_SIZE = 512;
    const PRELOAD_MARGIN = 1500;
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

    // Drain staggered outer-ring show/hide queues in FIFO order with generous budget for riding speed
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
