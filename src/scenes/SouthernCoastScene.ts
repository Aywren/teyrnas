import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import {
  CAMPFIRE_CHATS,
  CAMPFIRE_RECIPES,
  COAST_WORLD_HEIGHT,
  COAST_WORLD_MAX_X,
  COAST_WORLD_MIN_X,
  COAST_WORLD_SPAN_X,
  CRIMSON_DUSK_CYCLE_SECONDS,
  CRIMSON_DUSK_DURATION_SECONDS,
  ENEMY_TEMPLATES,
  HUNTER_WARD_ARTS,
  LLEW_CAMPFIRE_CHATS,
  LLEW_NO_PEM_CAMPFIRE_CHATS,
  MERGED_CAMPFIRE_CHATS,
  LLEW_PARTY_SKILL_UNLOCKS,
  LLEW_SKILL_ORDER,
  SILVER_LUNGE_UPGRADES,
  SOUTHERN_COAST_FAST_TRAVEL_SPOTS,
  SOUTHERN_COAST_HARBOR_ROAD_PTS,
  SOUTHERN_COAST_QUEST_COORDS,
  SOUTHERN_COAST_STRONGHOLD_ROAD_PTS,
  getSouthernCoastBoundsAtY,
  getSouthernCoastRoadX,
  getSouthernCoastShorelineY,
} from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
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
import { openHarborCardGame } from '../harborCardGame';
import { openHawkePickpocketMiniGame } from '../pickpocketMiniGame';
import { getEquippedFishingRod, openUnderwaterFishingMiniGame } from '../fishingMiniGame';
import type { DialoguePayload, EnemyKind, FacingDirection, SavedLocation, TamedMountData } from '../types';
import { generateRandomWildHorse, getHorseCoatVisuals } from '../wildHorses';

const WORLD_H = COAST_WORLD_HEIGHT;
const NORTH_GATE_X = 4200;
const NORTH_GATE_Y = 210;
const NORTH_GATE_HALF_W = 148;
const FAST_TRAVEL_WP_COST = 8;

interface CoastInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface CoastBlocker {
  x: number;
  y: number;
  r: number;
}

interface CoastBeast {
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

interface WaystoneVisual {
  beatId: string;
  x: number;
  y: number;
  glow: Phaser.GameObjects.Arc;
  ring: Phaser.GameObjects.Arc;
  badge: Phaser.GameObjects.Container;
}

export class SouthernCoastScene extends Phaser.Scene {
  private static persistedCrimsonCycleTimer = 0;

  private entryMode: 'north_gate' | 'spawn' = 'north_gate';
  private customSpawn: { x: number; y: number } | null = null;
  private initialFacing: FacingDirection = 'down';
  private encounterCooldown = 0;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private nickSprite: Phaser.GameObjects.Sprite | null = null;
  private nickShadow: Phaser.GameObjects.Image | null = null;
  private barleySprite: Phaser.GameObjects.Sprite | null = null;
  private barleyShadow: Phaser.GameObjects.Image | null = null;
  private barleyParkedPos: { x: number; y: number } | null = null;

  private brentMountSprite: Phaser.GameObjects.Sprite | null = null;
  private brentMountShadow: Phaser.GameObjects.Image | null = null;
  private pathMountSprite: Phaser.GameObjects.Sprite | null = null;
  private pathMountShadow: Phaser.GameObjects.Image | null = null;

  private playerFacing: FacingDirection = 'down';
  private companionFacing: FacingDirection = 'down';
  private nickFacing: FacingDirection = 'down';
  private barleyFacing: FacingDirection = 'down';
  private compWasMoving = false;
  private nickWasMoving = false;
  private barleyWasMoving = false;
  private pathTrail: Array<{ x: number; y: number }> = [];
  private strongholdMeanwhileCutscene = false;
  private strongholdCrouchMode = false;
  private mStoryStartCutscene = false;
  private orionArrivalSprite: Phaser.GameObjects.Sprite | null = null;
  private orionArrivalShadow: Phaser.GameObjects.Image | null = null;
  private hawkeArrivalSprite: Phaser.GameObjects.Sprite | null = null;
  private hawkeArrivalShadow: Phaser.GameObjects.Image | null = null;
  private mStoryOrionSprite: Phaser.GameObjects.Sprite | null = null;
  private mStoryOrionShadow: Phaser.GameObjects.Image | null = null;
  private mStoryOrionMountSprite: Phaser.GameObjects.Sprite | null = null;
  private mStoryOrionMountShadow: Phaser.GameObjects.Image | null = null;
  private mStoryOrionFacing: FacingDirection = 'left';
  private mStoryOrionWasMoving = false;
  private mStoryHawkeSprite: Phaser.GameObjects.Sprite | null = null;
  private mStoryHawkeShadow: Phaser.GameObjects.Image | null = null;
  private mStoryHawkeMountSprite: Phaser.GameObjects.Sprite | null = null;
  private mStoryHawkeMountShadow: Phaser.GameObjects.Image | null = null;
  private mStoryHawkeFacing: FacingDirection = 'left';
  private mStoryHawkeWasMoving = false;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: CoastInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private promptBanner!: Phaser.GameObjects.Text;

  private interactives: CoastInteractive[] = [];
  private blockers: CoastBlocker[] = [];
  private roamingBeasts: CoastBeast[] = [];
  private waystoneVisuals: WaystoneVisual[] = [];
  private barrierVisuals: Phaser.GameObjects.GameObject[] = [];
  private seaWaves: Array<{ gfx: Phaser.GameObjects.GameObject; baseX: number; baseY: number; phase: number; ampX: number; ampY: number }> = [];
  private surfBands: Array<{ gfx: Phaser.GameObjects.Graphics; phase: number; baseOffset: number; axis?: 'x' | 'y' }> = [];
  private seaSparkles: Array<{ sprite: Phaser.GameObjects.Arc | Phaser.GameObjects.Image; phase: number; speed: number; maxAlpha: number }> = [];
  private seaRockSplashes: Array<{
    outerFoam: Phaser.GameObjects.Image;
    innerFoam: Phaser.GameObjects.Image;
    baseW: number;
    baseH: number;
    baseY: number;
    phase: number;
  }> = [];
  private trailSegments: Array<{ x1: number; y1: number; x2: number; y2: number; halfW: number }> = [];
  private harborOutdoorObjects: Phaser.GameObjects.GameObject[] = [];
  private harborBuildings: Array<{ sprite: Phaser.GameObjects.Image; baseX: number; baseY: number; halfW: number; height: number }> = [];
  private harborShelterInteractiveIds = new Set<string>();
  private harborWanderers: Array<{
    id: string;
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
    sheetKey: string;
    facing: FacingDirection;
    targetX: number;
    targetY: number;
    waitTimer: number;
    speed: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    interactive: CoastInteractive;
  }> = [];
  private fastTravelMarkers: Array<{ id: string; label: string; x: number; y: number; glow: Phaser.GameObjects.Image | Phaser.GameObjects.Arc }> = [];
  private inSaltportHarborMusicZone = false;
  private llewCourierTriggerPos: { x: number; y: number } | null = null;
  private llewCourierTriggered = false;
  private saltedAnchorTriggerPos: { x: number; y: number } | null = null;
  private saltedAnchorArrivalTriggered = false;
  private harborQuestBadge: Phaser.GameObjects.Text | null = null;
  private harborQuestBadgeTween: Phaser.Tweens.Tween | null = null;
  private brawlTossedOutOnEnter = false;
  private postBrawlRegroupMode: 'won' | 'lost' | null = null;

  private crimsonOverlayRect: Phaser.GameObjects.Rectangle | null = null;
  private crimsonGlowOverlay: Phaser.GameObjects.Rectangle | null = null;
  private crimsonCycleTimer = 0;
  private crimsonHudAccum = 0;
  private lastSyncedDuskState = false;

  // Dynamic coastal weather (rolling sea fog, rain, thunderstorms with darkened skies, lightning & thunder SFX)
  private weatherMode: 'clear_breeze' | 'sea_fog' | 'coastal_rain' | 'thunderstorm' = 'clear_breeze';
  private weatherTimer = 0;
  private weatherHoldDuration = 32;
  private weatherWeights = { clear: 1, fog: 0, rain: 0, storm: 0 };
  private weatherTintRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashRect: Phaser.GameObjects.Rectangle | null = null;
  private lightningFlashAlpha = 0;
  private lightningTimer = 6.5;
  private thunderDelayTimer = -1;
  private pendingThunderIntensity = 0.72;
  private weatherFogVeils: Array<{ sprite: Phaser.GameObjects.Image; speedX: number; speedY: number; baseAlpha: number; phase: number }> = [];
  private rainGfx: Phaser.GameObjects.Graphics | null = null;
  private rainDrops: Array<{ x: number; y: number; len: number; speed: number }> = [];

  private questCompassContainer: Phaser.GameObjects.Container | null = null;
  private questCompassArrow: Phaser.GameObjects.Graphics | null = null;
  private questCompassAlpha = 0;
  private questCompassAngle = 0;
  private questCompassX = 0;
  private questCompassY = 0;
  private questCompassInitialized = false;

  private dialogueOpen = false;
  private transitioning = false;
  private elapsed = 0;
  private stepAudioTimer = 0;
  private coastalSeagulls: Array<{
    bird: Phaser.GameObjects.Graphics;
    shadow: Phaser.GameObjects.Ellipse;
    x: number;
    y: number;
    vx: number;
    vy: number;
    flapPhase: number;
    flapSpeed: number;
    scale: number;
  }> = [];
  private seagullCryCooldown = 9;
  private lastFogRevealPos = { x: -99999, y: -99999 };
  private resizeHandler: (() => void) | null = null;
  private fastTravelHandler: ((id: string) => void) | null = null;
  private dialogueStateHandler: ((open: boolean) => void) | null = null;
  private whistleHandler: (() => void) | null = null;
  private staticCullCells: Map<string, Phaser.GameObjects.Image[]> = new Map();
  private staticCullActiveKeys: Set<string> = new Set();
  private staticCullVisibleKeys: Set<string> = new Set();
  private staticCullPrevRange: { minCx: number; maxCx: number; minCy: number; maxCy: number } | null = null;
  private staticCullShowQueue: Array<{ obj: Phaser.GameObjects.Image; key: string }> = [];
  private staticCullShowHead = 0;
  private staticCullHideQueue: Array<{ obj: Phaser.GameObjects.Image; key: string }> = [];
  private staticCullHideHead = 0;

  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    H: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super({ key: 'SouthernCoastScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player || !this.player.active) return null;
    return {
      scene: 'SouthernCoastScene',
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      facing: this.playerFacing,
      companionPos: this.companion ? { x: Math.round(this.companion.x), y: Math.round(this.companion.y) } : null,
      sullivanPos: this.nickSprite ? { x: Math.round(this.nickSprite.x), y: Math.round(this.nickSprite.y) } : null,
    };
  }

  public init(data?: {
    entry?: 'north_gate';
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    encounterCooldown?: number;
    defeatedSpawnId?: string | null;
    strongholdMeanwhileCutscene?: boolean;
    mStoryStartCutscene?: boolean;
    brawlTossedOut?: boolean;
    postBrawlRegroup?: 'won' | 'lost';
  }): void {
    this.entryMode = data?.spawnPos ? 'spawn' : (data?.entry ?? 'north_gate');
    this.brawlTossedOutOnEnter = Boolean(data?.brawlTossedOut);
    this.postBrawlRegroupMode = data?.postBrawlRegroup ?? (data?.brawlTossedOut ? 'lost' : null);
    this.saltedAnchorTriggerPos = null;
    this.saltedAnchorArrivalTriggered = gameStore.seenStoryBeats.has('llew_story_salted_anchor_first_entry_seen');
    this.harborQuestBadge = null;
    this.harborQuestBadgeTween = null;
    this.customSpawn = data?.spawnPos ? { x: data.spawnPos.x, y: data.spawnPos.y } : null;
    this.initialFacing = data?.facing ?? 'down';
    this.encounterCooldown = typeof data?.encounterCooldown === 'number' ? data.encounterCooldown : 1.5;
    this.strongholdMeanwhileCutscene = Boolean(data?.strongholdMeanwhileCutscene);
    this.strongholdCrouchMode = Boolean(data?.strongholdMeanwhileCutscene);
    this.mStoryStartCutscene = Boolean(data?.mStoryStartCutscene);
    this.orionArrivalSprite = null;
    this.orionArrivalShadow = null;
    this.hawkeArrivalSprite = null;
    this.hawkeArrivalShadow = null;
    this.mStoryOrionSprite = null;
    this.mStoryOrionShadow = null;
    this.mStoryOrionFacing = 'left';
    this.mStoryOrionWasMoving = false;
    this.mStoryHawkeSprite = null;
    this.mStoryHawkeShadow = null;
    this.mStoryHawkeFacing = 'left';
    this.mStoryHawkeWasMoving = false;
    if (data?.defeatedSpawnId) {
      gameStore.defeatedSpawnIds.add(data.defeatedSpawnId);
    }

    this.interactives = [];
    this.blockers = [];
    this.roamingBeasts = [];
    this.waystoneVisuals = [];
    this.barrierVisuals = [];
    this.seaWaves = [];
    this.surfBands = [];
    this.seaSparkles = [];
    this.seaRockSplashes = [];
    this.trailSegments = [];
    this.harborOutdoorObjects = [];
    this.harborBuildings = [];
    this.harborShelterInteractiveIds.clear();
    this.harborWanderers = [];
    this.fastTravelMarkers = [];
    this.inSaltportHarborMusicZone = false;
    this.llewCourierTriggerPos = null;
    this.llewCourierTriggered = false;
    this.weatherMode = 'clear_breeze';
    this.weatherTimer = 0;
    this.weatherHoldDuration = Phaser.Math.FloatBetween(26, 40);
    this.weatherWeights = { clear: 1, fog: 0, rain: 0, storm: 0 };
    this.weatherTintRect = null;
    this.lightningFlashRect = null;
    this.lightningFlashAlpha = 0;
    this.lightningTimer = Phaser.Math.FloatBetween(5.5, 9.5);
    this.thunderDelayTimer = -1;
    this.pendingThunderIntensity = 0.72;
    this.weatherFogVeils = [];
    this.rainGfx = null;
    this.rainDrops = [];
    this.pathTrail = [];
    this.brentMountSprite = null;
    this.brentMountShadow = null;
    this.pathMountSprite = null;
    this.pathMountShadow = null;
    this.barleySprite = null;
    this.barleyShadow = null;
    this.barleyParkedPos = null;
    this.compWasMoving = false;
    this.nickWasMoving = false;
    this.barleyWasMoving = false;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.dialogueOpen = this.strongholdMeanwhileCutscene || this.mStoryStartCutscene;
    this.transitioning = false;
    this.elapsed = 0;
    this.stepAudioTimer = 0;
    this.crimsonHudAccum = 0;
    this.questCompassAlpha = 0;
    this.questCompassInitialized = false;
    this.lastFogRevealPos = { x: -99999, y: -99999 };
    this.crimsonCycleTimer = SouthernCoastScene.persistedCrimsonCycleTimer;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'SouthernCoastScene'], 'Loading Saltport & Southern Coast...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'SouthernCoastScene';
    gameStore.activeDungeonMap = null;
    gameStore.seenStoryBeats.add('sr_coast_reached');
    gameEvents.emit('screen:change', 'playing');
    gameEvents.emit('hud:prompt', 'WASD/Click: Move • Shift: Run • H: Whistle • Space: Mount • E: Interact • M: Map');

    audioManager.setMausoleumMode(false);
    audioManager.setHauntedManorMode(false);
    audioManager.setForestDensity(0.22, gameStore.crimsonDuskActive);
    const startMounted =
      this.strongholdMeanwhileCutscene || this.mStoryStartCutscene
        ? false
        : Boolean(gameStore.mounted && gameStore.hasAnyMount());
    if (this.strongholdMeanwhileCutscene || this.mStoryStartCutscene) {
      gameStore.mounted = false;
    }
    const startPos = this.customSpawn ?? { x: NORTH_GATE_X, y: NORTH_GATE_Y + 185 };
    const startInHarbor = !gameStore.crimsonDuskActive && this.isInsideSaltportHarbor(startPos.x, startPos.y);
    this.inSaltportHarborMusicZone = startInHarbor;
    audioManager.playBgm(
      gameStore.crimsonDuskActive
        ? 'crimson_dusk'
        : startInHarbor
          ? 'saltport_harbor'
          : startMounted
            ? 'horse_ride'
            : 'southern_coast'
    );
    audioManager.startOceanAmbience();

    this.cameras.main.setBounds(COAST_WORLD_MIN_X, 0, COAST_WORLD_SPAN_X, WORLD_H);
    if (this.strongholdMeanwhileCutscene || this.mStoryStartCutscene) {
      this.cameras.main.fadeIn(650, 0, 0, 0);
    } else {
      this.cameras.main.fadeIn(320, 12, 10, 8);
    }
    gameEvents.emit('ui:exterior-loading-end');

    // 1. Welsh/English Coastal Terrain, Watercolor Shoreline, Feathered Cobblestone Road, Harbor Town & Waystones
    this.buildCoastalTerrainAndSea();
    this.buildCoastalRoad();
    this.buildPerimeterAndNorthGate();
    this.buildHarborTown();
    this.buildFastTravelMilemarkers();
    this.buildCoastalCampfire();
    this.buildTidalWaystonesAndStronghold();
    this.buildSunkenStarwellEntrance();
    this.buildLlewCourierEncounter();
    this.buildCoastalFloraAndRocks();
    this.buildWashedUpBeachTreasures();
    this.buildCoastalForageAndSalvage();
    this.buildCoastalMaritimePois();
    this.buildOceanFishingSpots();
    this.buildWeatherOverlays();
    this.buildCoastalSeagulls();
    this.spawnCoastalBeasts();

    // 2. Spawn Party (preserving mounted state across zone transitions!)
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.nickFacing = this.initialFacing;
    this.barleyFacing = this.initialFacing;

    this.playerShadow = this.add.image(startPos.x, startPos.y - 2, 'ground_shadow').setScale(0.86, 0.58).setDepth(startPos.y - 2);
    this.player = this.add.sprite(startPos.x, startPos.y, 'brent_front').setOrigin(0.5, 1).setScale(0.36).setDepth(startPos.y);

    const compX = this.strongholdMeanwhileCutscene
      ? startPos.x + 50
      : this.mStoryStartCutscene
        ? startPos.x + 48
        : startPos.x - 62;
    const compY = this.strongholdMeanwhileCutscene
      ? startPos.y + 10
      : this.mStoryStartCutscene
        ? startPos.y + 12
        : startPos.y - 22;
    this.companionShadow = this.add.image(compX, compY - 2, 'ground_shadow').setScale(0.82, 0.56).setDepth(compY - 2);
    const pathComp = getPartyAnimScaleComp('path_front');
    this.companion = this.add.sprite(compX, compY, 'path_front').setOrigin(0.5, 1).setScale(0.33 * pathComp, 0.38 * pathComp).setDepth(compY);

    if (
      !gameStore.isMergedStoryActive() &&
      (gameStore.isNickActiveInParty() || (gameStore.isLlewPartyActive() && !gameStore.isPembertonAbsent()))
    ) {
      const isLlew = gameStore.isLlewPartyActive();
      const nickX = startPos.x + 62;
      const nickY = startPos.y - 26;
      const nickTex = isLlew
        ? 'hawke_front'
        : this.textures.exists('npc_nick_revealed')
          ? 'npc_nick_revealed'
          : 'npc_nick';
      this.nickShadow = this.add.image(nickX, nickY - 2, 'ground_shadow').setScale(0.82, 0.6).setDepth(nickY - 2);
      this.nickSprite = this.add
        .sprite(nickX, nickY, nickTex)
        .setOrigin(0.5, 1)
        .setScale(isLlew ? 0.22 : getNickScaleForHeight(nickTex, 111))
        .setDepth(nickY);

      const barleyX = nickX - 120;
      const barleyY = nickY - 24;
      const barleyTex = isLlew
        ? 'wild_horse_black'
        : this.textures.exists('barley_riding_side')
          ? 'barley_riding_side'
          : 'props_cart_horse';
      this.barleyShadow = this.add.image(barleyX, barleyY - 2, 'ground_shadow').setScale(1.1, 0.58).setDepth(barleyY - 2);
      this.barleySprite = this.add
        .sprite(barleyX, barleyY, barleyTex)
        .setOrigin(0.5, 0.94)
        .setScale(isLlew ? 0.52 : barleyTex === 'barley_riding_side' ? 0.315 * 0.84 : 0.38 * 0.84)
        .setDepth(barleyY);
    } else {
      this.nickSprite = null;
      this.nickShadow = null;
      this.barleySprite = null;
      this.barleyShadow = null;
    }

    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      const orionX = this.mStoryStartCutscene ? startPos.x + 170 : compX - 58;
      const orionY = this.mStoryStartCutscene ? startPos.y + 10 : compY + 6;
      const hawkeX = this.mStoryStartCutscene ? startPos.x + 240 : compX - 116;
      const hawkeY = this.mStoryStartCutscene ? startPos.y + 13 : compY + 12;
      const orionTex = this.textures.exists('orion') ? 'orion' : 'orion_front';
      const hawkeTex = this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';

      this.mStoryOrionFacing = this.mStoryStartCutscene ? 'left' : this.initialFacing;
      this.mStoryHawkeFacing = this.mStoryStartCutscene ? 'left' : this.initialFacing;

      this.mStoryOrionShadow = this.add
        .image(orionX, orionY - 2, 'ground_shadow')
        .setScale(0.84, 0.56)
        .setDepth(orionY - 2);
      this.mStoryOrionSprite = this.add
        .sprite(orionX, orionY, orionTex)
        .setOrigin(0.5, 1)
        .setDepth(orionY);

      this.mStoryHawkeShadow = this.add
        .image(hawkeX, hawkeY - 2, 'ground_shadow')
        .setScale(0.8, 0.54)
        .setDepth(hawkeY - 2);
      this.mStoryHawkeSprite = this.add
        .sprite(hawkeX, hawkeY, hawkeTex)
        .setOrigin(0.5, 1)
        .setDepth(hawkeY);

      this.applyMStoryBrotherVisual(this.mStoryOrionSprite, 'orion', this.mStoryOrionFacing, false, false);
      this.applyMStoryBrotherVisual(this.mStoryHawkeSprite, 'hawke', this.mStoryHawkeFacing, false, false);
    }

    this.pathTrail = [{ x: startPos.x, y: startPos.y }];
    this.syncMountedSprites();
    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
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
    this.applyNickFacing(this.nickFacing, false, false, isMounted);
    this.updateBarleyVisual(this.barleyFacing, false, false, isMounted);

    // 3. Reveal initial Fog of War & record position
    gameStore.southCoastPos = { x: Math.round(startPos.x), y: Math.round(startPos.y) };
    gameStore.revealSouthCoastAround(startPos.x, startPos.y, 1350);
    gameStore.visitedLocations.add('ft_coast_pass');
    this.lastFogRevealPos = { x: startPos.x, y: startPos.y };

    // After Orion's Salted Anchor Tavern Brawl concludes (won OR lost/gave up), the Llew brothers regroup just north of Saltport Harbor with the stolen map!
    if ((this.postBrawlRegroupMode || this.brawlTossedOutOnEnter) && gameStore.isLlewPartyActive()) {
      const outcome = this.postBrawlRegroupMode ?? 'lost';
      this.brawlTossedOutOnEnter = false;
      this.postBrawlRegroupMode = null;
      gameStore.seenStoryBeats.add('llew_story_dispatch_recovered');
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      this.time.delayedCall(260, () => {
        if (!this.scene.isActive()) return;
        const beatupTex = outcome === 'lost' && this.textures.exists('orion_brawl_beatup') ? 'orion_brawl_beatup' : null;
        let beatupProp: Phaser.GameObjects.Image | null = null;
        if (beatupTex && this.companion) {
          this.companion.setVisible(false);
          beatupProp = this.add
            .image(this.player.x + 12, this.player.y + 26, beatupTex)
            .setOrigin(0.5, 0.92)
            .setScale(0.52)
            .setDepth(this.player.y + 28);
          this.cameras.main.shake(160, 0.0035);
          audioManager.playSfx('ward');
        } else {
          audioManager.playSfx('victory');
        }

        const finishRegroup = () => {
          audioManager.playSfx('click');
          beatupProp?.destroy();
          this.companion?.setVisible(true);
          this.refreshHarborQuestBadge();
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          gameEvents.emit('ui:close-dialogue');
          gameEvents.emit(
            'ui:show-toast',
            '✦ Story Quest Updated: The Sunken Starwell — Follow the compass & World Map northeast!'
          );
        };

        if (outcome === 'won') {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'North of Saltport Harbor • Brothers Regroup',
            portrait: 'llew_trio',
            speakerTone: 'llew',
            body:
              'Just north of Saltport Harbor where the cobblestone road meets the sea-bluffs, Pemberton and Hawke hurry out from the pines as Orion strides up grinning—knuckles scuffed, headband askew, and not a single pirate left chasing him.\n\n' +
              'Orion laughs, clapping Hawke on the back: "Ha! Sent Captain Brinehook Garrick crashing straight through his own ale kegs—and his whole crew bolted for the docks! Saltport Harbor is free!"\n\n' +
              'Hawke flourishes the rolled parchment map he lifted off Garrick: "Look at these bearings, Pem. Davin\'s map marks an ancient ruin up the northeastern coast: **The Sunken Starwell**!"\n\n' +
              'Pemberton studies the ink lines with sharp focus, folding the map neatly into his coat: "Well done, both of you. Now that we have the location of the artifact, let us ride northeast to **The Sunken Starwell** at once!"\n\n' +
              '✦ Story Quest Updated: **The Sunken Starwell** — Follow the golden compass & World Map northeast!',
            actions: [{ label: 'Set Course for The Sunken Starwell', primary: true, onClick: finishRegroup }],
          } as DialoguePayload);
        } else {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'North of Saltport Harbor • Brothers Regroup',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              'Just north of Saltport Harbor, Orion comes jogging up the coastal rise—dusty, bruised, and sheepishly rubbing his jaw after getting tossed out of The Salted Anchor—where Pemberton and Hawke rush over to catch him.\n\n' +
              'Orion flashes a stubborn, lopsided grin: "Pfft—I\'m fine! Floorboards in there were slick with spilled rum, that\'s all! More importantly... you two made it out clean, right?"\n\n' +
              'Hawke helps his brother up and grins, holding up the rolled parchment map: "Not a scratch—and I\'ve got Garrick\'s stolen map right here! Your distraction worked like a charm! Look: Davin\'s bearings point straight northeast to **The Sunken Starwell (Lv. 18–20)**!"\n\n' +
              'Pemberton nods with relief: "Then we have everything we need to find the artifact. Let us head northeast to **The Sunken Starwell**—and Orion, whenever you want a rematch to clear Garrick\'s crew out of Saltport, we can swing right back to **The Salted Anchor** door."\n\n' +
              '✦ Story Quest Updated: **The Sunken Starwell** — Follow the golden compass & World Map northeast!',
            actions: [{ label: 'Help Orion Up & Head for The Sunken Starwell', primary: true, onClick: finishRegroup }],
          } as DialoguePayload);
        }
      });
    }

    // 4. Interaction ring, move marker, bottom prompt, Crimson Dusk overlays & Quest Compass
    this.moveMarker = this.add.circle(0, 0, 14, 0xffe49e, 0.28).setStrokeStyle(2, 0xfff3c4, 0.9).setVisible(false).setDepth(35000);
    this.interactHighlightRing = this.add.circle(0, 0, 28, 0xffdf8e, 0.22).setStrokeStyle(2.5, 0xffdf8e, 0.92).setVisible(false).setDepth(35100);
    this.promptBanner = this.add
      .text(this.scale.width * 0.5, 84, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff6dc',
        backgroundColor: 'rgba(28, 20, 13, 0.88)',
        padding: { x: 16, y: 7 },
        stroke: '#120b06',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(36300)
      .setVisible(false);

    this.createCrimsonDuskOverlay();
    this.createQuestCompass();

    // 5. Camera follow & responsive zoom
    this.cameras.main.centerOn(startPos.x, startPos.y);
    this.cameras.main.startFollow(this.player, true, 0.2, 0.2);
    this.initStaticWorldCulling();
    this.updateCameraZoom();
    this.resizeHandler = () => {
      this.updateCameraZoom();
      if (this.promptBanner?.active) {
        this.promptBanner.setPosition((this.scale.width || 1280) * 0.5, 84);
      }
      if (this.crimsonOverlayRect?.active) {
        this.crimsonOverlayRect.setSize((this.scale.width || 1280) * 2, (this.scale.height || 720) * 2);
      }
      if (this.crimsonGlowOverlay?.active) {
        this.crimsonGlowOverlay.setSize((this.scale.width || 1280) * 2, (this.scale.height || 720) * 2);
      }
    };
    this.scale.on('resize', this.resizeHandler);

    // 6. Controls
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
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        H: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    // Allow direct click-to-interact only when already standing in range (mouse click-to-move disabled)
    this.input.on('pointerdown', () => {
      if (this.dialogueOpen || this.transitioning) return;
      audioManager.unlock();
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    this.dialogueStateHandler = (open: boolean) => {
      this.dialogueOpen = open || this.strongholdMeanwhileCutscene || this.mStoryStartCutscene;
      if (open) {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
      }
    };
    gameEvents.on('ui:dialogue-state', this.dialogueStateHandler);

    this.fastTravelHandler = (spotId: string) => {
      this.performCoastalFastTravel(spotId);
    };
    gameEvents.on('southern-coast:fast-travel', this.fastTravelHandler);

    this.whistleHandler = () => {
      if (!this.scene.isActive('SouthernCoastScene') || this.dialogueOpen || this.transitioning) return;
      this.handleWhistleForHorses();
    };
    gameEvents.on('ui:whistle-mounts', this.whistleHandler);

    this.events.once('shutdown', () => {
      audioManager.stopOceanAmbience(true);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      if (this.dialogueStateHandler) {
        gameEvents.off('ui:dialogue-state', this.dialogueStateHandler);
        this.dialogueStateHandler = null;
      }
      if (this.fastTravelHandler) {
        gameEvents.off('southern-coast:fast-travel', this.fastTravelHandler);
        this.fastTravelHandler = null;
      }
      if (this.whistleHandler) {
        gameEvents.off('ui:whistle-mounts', this.whistleHandler);
        this.whistleHandler = null;
      }
    });

    gameStore.emitHudUpdate();
    gameStore.emitCrimsonDuskHud();
    void gameStore.saveNow();

    if (this.strongholdMeanwhileCutscene) {
      this.playStrongholdMeanwhileCutscene();
      return;
    }

    if (this.mStoryStartCutscene) {
      this.playMStoryStartCutscene();
      return;
    }

    // First-arrival illustrated storybook cutscene introducing the Southern Coastlands & cliffside stronghold (B Story)
    if (!gameStore.isLlewPartyActive() && !gameStore.seenStoryBeats.has('coast_arrival_intro_seen')) {
      gameStore.seenStoryBeats.add('coast_arrival_intro_seen');
      void gameStore.saveNow();
      this.time.delayedCall(420, () => {
        if (!this.scene.isActive('SouthernCoastScene')) return;
        const art = 'assets/backgrounds/cutscene_coast_overlook.jpg';
        gameEvents.emit('ui:play-cutscene', {
          finishLabel: 'Explore the Coastlands',
          panels: [
            {
              image: art,
              chapter: 'The Southern Coastlands',
              speaker: 'The Seaward Horizon',
              text: 'Salt-bright sea air sweeps up across the windswept marram grass and golden gorse as the cobblestone highway crests the coastal headlands. Below the slate cliffs sits a bustling stone harbor town with weathered wooden piers—and far across the crashing surf to the south, a pale violet dome shimmers over a dark cliffside stronghold.',
            },
            {
              image: art,
              chapter: 'The Seaward Stronghold',
              speaker: 'Nick',
              text: '"There it is, lads—perched right on the southern sea-cliffs," Nick says quietly, shielding his eyes against the coastal glare and pointing toward the violet dome. "He\'s sealed the approaches behind a Memory-Woven barrier. Look to the headlands and coves—three Tidal Waystones anchor that ward. Unbind all three, and the cliffside gates will fall open."',
            },
            {
              image: art,
              chapter: 'The Familiar Sea Breeze',
              speaker: 'Path',
              text: 'Path draws in a slow, delighted breath as the sea breeze tugs at his green cloak. "It\'s not far from your parents\' place, yet I still never get tired of this view—look how the tide shifts from turquoise to deep blue out past the harbor! Once we break those wards, do you think we could walk down to the sandy shore and look for tide pools like we used to?"',
            },
            {
              image: art,
              chapter: 'A Promise by the Tide',
              speaker: 'Brent',
              text: 'Brent smiles, resting a hand on his rapier hilt as gulls wheel overhead. "You\'ve got a deal. We\'ll stop by the harbor tavern for a hot meal, walk the pebbly shore together, and enjoy the sea air—right after we shatter those three Tidal Waystones and bring everyone home safe."',
            },
          ],
          onComplete: () => {
            audioManager.playSfx('click');
            gameStore.emitHudUpdate();
          },
        });
      });
    }
  }

  private playMStoryStartCutscene(): void {
    this.dialogueOpen = true;
    this.strongholdCrouchMode = false;
    this.playerFacing = 'right';
    this.companionFacing = 'right';
    this.applyHeroFacing(this.player, 'brent', 'right', false, false, false);
    this.applyHeroFacing(this.companion, 'path', 'right', false, false, false);
    if (this.mStoryOrionSprite?.active) {
      this.mStoryOrionFacing = 'left';
      this.applyMStoryBrotherVisual(this.mStoryOrionSprite, 'orion', 'left', false, false, false);
    }
    if (this.mStoryHawkeSprite?.active) {
      this.mStoryHawkeFacing = 'left';
      this.applyMStoryBrotherVisual(this.mStoryHawkeSprite, 'hawke', 'left', false, false, false);
    }

    const startPlanning = () => {
      if (!this.scene.isActive('SouthernCoastScene')) return;
      this.time.delayedCall(650, () => {
        if (!this.scene.isActive('SouthernCoastScene')) return;
        this.launchMStoryConvergenceDialogue(() => {
          this.mStoryStartCutscene = false;
          this.dialogueOpen = false;
        });
      });
    };

    if (this.cameras.main.fadeEffect.isRunning) {
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, startPlanning);
    } else {
      startPlanning();
    }
  }

  private playStrongholdMeanwhileCutscene(): void {
    this.dialogueOpen = true;
    this.strongholdCrouchMode = true;
    this.playerFacing = 'left';
    this.companionFacing = 'left';
    this.applyHeroFacing(this.player, 'brent', 'left', false, false, false);
    this.applyHeroFacing(this.companion, 'path', 'left', false, false, false);

    // Hide all mounts during the "Meanwhile, outside the Seaward Stronghold..." sequence so no horses are visible around Brent and Path
    const brentX = this.player.x;
    const brentY = this.player.y;
    this.brentMountSprite?.setVisible(false);
    this.brentMountShadow?.setVisible(false);
    this.pathMountSprite?.setVisible(false);
    this.pathMountShadow?.setVisible(false);
    this.barleySprite?.setVisible(false);
    this.barleyShadow?.setVisible(false);

    const showCutsceneLine = (
      opts: {
        speaker: string;
        portrait: DialoguePayload['portrait'];
        speakerTone?: DialoguePayload['speakerTone'];
        body: string;
        buttonLabel?: string;
      },
      onContinue: () => void
    ): void => {
      if (!this.scene.isActive('SouthernCoastScene')) return;
      this.dialogueOpen = true;
      gameEvents.emit('ui:show-dialogue', {
        speaker: opts.speaker,
        portrait: opts.portrait,
        speakerTone: opts.speakerTone,
        body: opts.body,
        actions: [
          {
            label: opts.buttonLabel ?? 'Continue',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.dialogueOpen = true;
              onContinue();
            },
          },
        ],
      } as DialoguePayload);
    };

    const startAfterFade = () => {
      if (!this.scene.isActive('SouthernCoastScene')) return;
      // 1. Pause for 3 seconds so the player can clearly see Brent and Path crouched outside the Stronghold
      this.time.delayedCall(3000, () => {
        if (!this.scene.isActive('SouthernCoastScene')) return;

        // 2. Brent & Path talk about being worried about letting Nick go in alone, though confident he can handle himself
        showCutsceneLine(
          {
            speaker: 'Brent • Outside the Seaward Stronghold',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Keeping low against the sea-worn cliffside, Brent peers cautiously past the rock edge toward the iron gates.\n\n' +
              '"I still don\'t like it, Path... letting Nick walk straight into Gray\'s stronghold all by himself. We don\'t even know how many wards or guards Gray has tucked behind those walls."',
          },
          () => {
            showCutsceneLine(
              {
                speaker: 'Path • Outside the Seaward Stronghold',
                portrait: 'path',
                speakerTone: 'path',
                body:
                  'Path adjusts his grip on his quarterstaff, glancing back toward the stronghold archway with a furrowed brow.\n\n' +
                  '"I\'m worried too, Brent. Sitting out here in the grass while he\'s facing Gray alone makes my stomach turn... though if anyone in Teyrnas can handle himself in there, it\'s Nick. He didn\'t walk away from four centuries of trouble by being careless."',
              },
              () => {
                showCutsceneLine(
                  {
                    speaker: 'Brent • Outside the Seaward Stronghold',
                    portrait: 'brent',
                    speakerTone: 'brent',
                    body:
                      'Brent lets out a quiet, steady breath and nods.\n\n' +
                      '"You\'re right. Nick knows Gray better than anyone alive—he\'ll keep his head. Still, we stay tucked right here, out of sight, ready to move the second he needs us."',
                  },
                  () => {
                    // 3. Pause for 3 seconds after Brent and Path's dialogue finishes
                    this.time.delayedCall(3000, () => {
                      if (!this.scene.isActive('SouthernCoastScene')) return;

                      // 4. Spawn Orion and Hawke (in his new travel outfit) further up the cobblestone road to the east
                      const orionStartX = brentX + 610;
                      const orionStartY = brentY + 24;
                      const hawkeStartX = brentX + 675;
                      const hawkeStartY = brentY + 48;

                      const orionSpotX = brentX + 245;
                      const orionSpotY = brentY + 34;
                      const hawkeSpotX = brentX + 305;
                      const hawkeSpotY = brentY + 50;

                      const orionTex = this.textures.exists('orion') ? 'orion' : 'orion_front';
                      const hawkeTex = this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';

                      const applyBrotherScale = (sp: Phaser.GameObjects.Sprite, key: string, targetH: number) => {
                        const fh = sp.frame?.realHeight || sp.frame?.height || 512;
                        sp.setScale(getLlewScaleForHeight(key, targetH, fh));
                      };

                      this.orionArrivalShadow = this.add
                        .image(orionStartX, orionStartY - 2, 'ground_shadow')
                        .setScale(0.84, 0.56)
                        .setDepth(orionStartY - 2);
                      this.orionArrivalSprite = this.add
                        .sprite(orionStartX, orionStartY, orionTex)
                        .setOrigin(0.5, 1)
                        .setFlipX(true)
                        .setDepth(orionStartY);

                      this.hawkeArrivalShadow = this.add
                        .image(hawkeStartX, hawkeStartY - 2, 'ground_shadow')
                        .setScale(0.8, 0.54)
                        .setDepth(hawkeStartY - 2);
                      this.hawkeArrivalSprite = this.add
                        .sprite(hawkeStartX, hawkeStartY, hawkeTex)
                        .setOrigin(0.5, 1)
                        .setFlipX(true)
                        .setDepth(hawkeStartY);

                      const ORION_REUNION_H = 136;
                      const HAWKE_REUNION_H = 98;

                      if (this.anims.exists('orion-walk')) {
                        this.orionArrivalSprite.play('orion-walk', true);
                        applyBrotherScale(this.orionArrivalSprite, 'orion-walk', ORION_REUNION_H);
                      } else {
                        this.orionArrivalSprite.setFlipX(false);
                        applyBrotherScale(this.orionArrivalSprite, orionTex, ORION_REUNION_H);
                      }

                      if (this.anims.exists('hawke-travel-walk')) {
                        this.hawkeArrivalSprite.play('hawke-travel-walk', true);
                        applyBrotherScale(this.hawkeArrivalSprite, 'hawke-travel-walk', HAWKE_REUNION_H);
                      } else {
                        this.hawkeArrivalSprite.setFlipX(false);
                        applyBrotherScale(this.hawkeArrivalSprite, hawkeTex, HAWKE_REUNION_H);
                      }

                      // Walk both brothers down the road toward Brent and Path
                      let walksDone = 0;
                      const onBothSpotted = () => {
                        walksDone += 1;
                        if (walksDone < 2 || !this.scene.isActive('SouthernCoastScene')) return;

                        // Stop walking animations into alert idle stance facing left toward Brent & Path
                        // (both orion and hawke_travel idle textures natively face left)
                        if (this.orionArrivalSprite?.active) {
                          this.orionArrivalSprite.stop();
                          this.orionArrivalSprite.setTexture(orionTex).setFlipX(false);
                          applyBrotherScale(this.orionArrivalSprite, orionTex, ORION_REUNION_H);
                        }
                        if (this.hawkeArrivalSprite?.active) {
                          this.hawkeArrivalSprite.stop();
                          this.hawkeArrivalSprite.setTexture(hawkeTex).setFlipX(false);
                          applyBrotherScale(this.hawkeArrivalSprite, hawkeTex, HAWKE_REUNION_H);
                        }

                        // Subtle startled recognition exclamation over Hawke when they spot Brent & Path
                        const exclaim = this.add
                          .text(hawkeSpotX, hawkeSpotY - 112, '!', {
                            fontFamily: 'Georgia, "Times New Roman", serif',
                            fontSize: '38px',
                            fontStyle: 'bold',
                            color: '#ffe89c',
                            stroke: '#24140e',
                            strokeThickness: 6,
                          })
                          .setOrigin(0.5, 1)
                          .setDepth(hawkeSpotY + 40)
                          .setScale(0.3);
                        this.tweens.add({
                          targets: exclaim,
                          scale: 1.15,
                          y: hawkeSpotY - 126,
                          duration: 220,
                          ease: 'Back.easeOut',
                          onComplete: () => {
                            if (exclaim.active) {
                              this.tweens.add({ targets: exclaim, scale: 1.0, duration: 140 });
                            }
                          },
                        });

                        // 5. Pause for a few seconds (2.5s) as Orion and Hawke spot Brent and Path
                        this.time.delayedCall(2500, () => {
                          if (exclaim.active) exclaim.destroy();
                          if (!this.scene.isActive('SouthernCoastScene')) return;

                          // 6. Hawke calls out to Brent
                          showCutsceneLine(
                            {
                              speaker: 'Hawke • Road Outside the Stronghold',
                              portrait: 'hawke',
                              speakerTone: 'llew',
                              body:
                                'Hawke stops dead on the cobblestones, eyes widening as he catches sight of the red coat and green cloak tucked beside the cliffside.\n\n' +
                                '"Brent! Brent—over here!"',
                            },
                            () => {
                              if (!this.scene.isActive('SouthernCoastScene')) return;

                              // Brent and Path stand up from their crouch and turn right toward Orion & Hawke
                              this.strongholdCrouchMode = false;
                              this.playerFacing = 'right';
                              this.companionFacing = 'right';
                              this.applyHeroFacing(this.player, 'brent', 'right', false, false, false);
                              this.applyHeroFacing(this.companion, 'path', 'right', false, false, false);

                              // 7. Orion and Hawke rush over to join Brent and Path
                              const orionJoinX = brentX + 128;
                              const orionJoinY = brentY + 18;
                              const hawkeJoinX = brentX + 186;
                              const hawkeJoinY = brentY + 2;

                              if (this.orionArrivalSprite?.active) {
                                if (this.anims.exists('orion-run')) {
                                  this.orionArrivalSprite.setFlipX(true);
                                  this.orionArrivalSprite.play('orion-run', true);
                                  applyBrotherScale(this.orionArrivalSprite, 'orion-run', ORION_REUNION_H);
                                }
                              }
                              if (this.hawkeArrivalSprite?.active) {
                                if (this.anims.exists('hawke-travel-run')) {
                                  this.hawkeArrivalSprite.setFlipX(true);
                                  this.hawkeArrivalSprite.play('hawke-travel-run', true);
                                  applyBrotherScale(this.hawkeArrivalSprite, 'hawke-travel-run', HAWKE_REUNION_H);
                                }
                              }

                              let rushesDone = 0;
                              const onBothJoined = () => {
                                rushesDone += 1;
                                if (rushesDone < 2 || !this.scene.isActive('SouthernCoastScene')) return;

                                // Face left toward Brent & Path (both idle textures natively face left)
                                if (this.orionArrivalSprite?.active) {
                                  this.orionArrivalSprite.stop();
                                  this.orionArrivalSprite.setTexture(orionTex).setFlipX(false);
                                  applyBrotherScale(this.orionArrivalSprite, orionTex, ORION_REUNION_H);
                                }
                                if (this.hawkeArrivalSprite?.active) {
                                  this.hawkeArrivalSprite.stop();
                                  this.hawkeArrivalSprite.setTexture(hawkeTex).setFlipX(false);
                                  applyBrotherScale(this.hawkeArrivalSprite, hawkeTex, HAWKE_REUNION_H);
                                }

                                // 8. Rough-shape reunion dialogue exchange
                                showCutsceneLine(
                                  {
                                    speaker: 'Brent • Outside the Seaward Stronghold',
                                    portrait: 'brent',
                                    speakerTone: 'brent',
                                    body:
                                      'Hawke and Orion skid to a halt beside the cliffside, breathless and dusty—both looking in rough shape, visibly shaken and afraid.\n\n' +
                                      'Brent steps forward in alarm: "Orion? Hawke?! By Wyndham—you two look completely rattled! What happened to you? Where\'s Pemberton?!"',
                                  },
                                  () => {
                                    showCutsceneLine(
                                      {
                                        speaker: 'Orion • Outside the Seaward Stronghold',
                                        portrait: 'orion',
                                        speakerTone: 'llew',
                                        body:
                                          'Orion catches his breath, his broad shoulders trembling as he points desperately toward the stronghold walls.\n\n' +
                                          '"He needs our help! That monster took him!"',
                                      },
                                      () => {
                                        showCutsceneLine(
                                          {
                                            speaker: 'Brent • Outside the Seaward Stronghold',
                                            portrait: 'brent',
                                            speakerTone: 'brent',
                                            body: '"What monster?"',
                                          },
                                          () => {
                                            showCutsceneLine(
                                              {
                                                speaker: 'Hawke • Outside the Seaward Stronghold',
                                                portrait: 'hawke',
                                                speakerTone: 'llew',
                                                body:
                                                  'Hawke\'s voice drops to a shaken, urgent whisper—his knuckles white around his hilt.\n\n' +
                                                  '"Lord Greaves."',
                                              },
                                              () => {
                                                showCutsceneLine(
                                                  {
                                                    speaker: 'Brent & Path • Outside the Seaward Stronghold',
                                                    portrait: 'path',
                                                    speakerTone: 'path',
                                                    body:
                                                      'Brent and Path exchange a stunned, worried look before turning back to the brothers.\n\n' +
                                                      'Path: "Wait—Pemberton is inside Gray\'s stronghold too?! How on earth did Lord Greaves take him all the way out here?"\n\n' +
                                                      'Brent: "We thought you three were still back north—how did you end up crossing paths with Greaves?!"',
                                                  },
                                                  () => {
                                                    showCutsceneLine(
                                                      {
                                                        speaker: 'Orion • Outside the Seaward Stronghold',
                                                        portrait: 'orion',
                                                        speakerTone: 'llew',
                                                        body:
                                                          'Orion exhales sharply, rubbing the dust from his brow with a grim, exhausted look.\n\n' +
                                                          '"Long story."',
                                                      },
                                                      () => {
                                                        showCutsceneLine(
                                                          {
                                                            speaker: 'Brent • Outside the Seaward Stronghold',
                                                            portrait: 'brent',
                                                            speakerTone: 'brent',
                                                            body:
                                                              'Brent steadies his voice, placing a reassuring hand near his rapier hilt as he glances back toward the stronghold gates.\n\n' +
                                                              '"Take a breath—you\'re not alone here. We\'ve actually got a man on the inside right now. If we end up having to go in there as backup, you two should tell us what\'s going on. We\'ve got a little bit of time to catch up."',
                                                          },
                                                          () => {
                                                            showCutsceneLine(
                                                              {
                                                                speaker: 'Orion & Hawke • Outside the Seaward Stronghold',
                                                                portrait: 'orion',
                                                                speakerTone: 'llew',
                                                                buttonLabel: 'Continue',
                                                                body:
                                                                  'Orion and Hawke share a brief, hesitant glance—still uneasy and wary after everything they have endured—before Hawke lets out a quiet sigh and nods.\n\n' +
                                                                  'Orion: "...Alright. If you really have someone inside—and you\'re willing to help us get Pem back—we\'ll tell you everything from the start."',
                                                              },
                                                              () => {
                                                                gameStore.seenStoryBeats.add('stronghold_orion_hawke_arrived');
                                                                void gameStore.saveNow();

                                                                // Check whether L Story has already been completed -> Merge directly into M Story!
                                                                if (gameStore.hasCompletedLlewStory()) {
                                                                  this.launchMStoryConvergenceDialogue(() => {
                                                                    this.strongholdMeanwhileCutscene = false;
                                                                    this.dialogueOpen = false;
                                                                  });
                                                                  return;
                                                                }

                                                                // L Story has NOT been played yet: show the click-to-progress "A Short Time Ago..." card with the 3 Llew brothers' portraits
                                                                this.transitioning = true;
                                                                this.dialogueOpen = true;
                                                                this.cameras.main.fadeOut(550, 0, 0, 0);
                                                                this.cameras.main.once(
                                                                  Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                                                                  () => {
                                                                    if (!this.scene.isActive('SouthernCoastScene')) return;
                                                                    const vw = this.scale.width || 1280;
                                                                    const vh = this.scale.height || 720;
                                                                    this.cameras.main.resetFX();

                                                                    const blackout = this.add
                                                                      .rectangle(vw * 0.5, vh * 0.5, vw + 120, vh + 120, 0x000000, 1)
                                                                      .setOrigin(0.5)
                                                                      .setScrollFactor(0)
                                                                      .setDepth(50000);

                                                                    gameEvents.emit('ui:show-meanwhile-card', {
                                                                      heading: 'A Short Time Ago...',
                                                                      subtitle: 'The Llew Estate Grounds • Outside the Cellar Door',
                                                                      portraits: ['pemberton', 'orion', 'hawke'],
                                                                      body:
                                                                        'Back at the Llew Estate, Pemberton, Orion, and Hawke have just escaped from the underground cellar jail—where Gray had teleported them after seizing their mother.\n\n' +
                                                                        'Stepping out into the estate yard beside the cellar door, the three brothers catch their breath and prepare to search the grounds for any trail of Lady Llew and the man who took her.',
                                                                      buttonLabel: "The Brothers' Tale",
                                                                      onComplete: () => {
                                                                        if (blackout.active) blackout.destroy();
                                                                        if (!this.scene.isActive('SouthernCoastScene')) return;
                                                                        gameStore.switchToLlewBrothersPath({
                                                                          scene: 'SouthernCoastScene',
                                                                          x: Math.round(this.player.x),
                                                                          y: Math.round(this.player.y),
                                                                          facing: 'right',
                                                                        });
                                                                        gameStore.seenStoryBeats.add('jail_break_cellar_intro');
                                                                        gameStore.seenStoryBeats.add('jail_break_cells_unlocked');
                                                                        gameStore.seenStoryBeats.add('jail_break_campfire_done');
                                                                        gameStore.seenStoryBeats.add('jail_break_branch_llew_brothers');
                                                                        gameStore.emitHudUpdate();
                                                                        void gameStore.saveNow();

                                                                        this.scene.start('LlewMansionScene', {
                                                                          roomId: 'estate_grounds',
                                                                          spawnPos: { x: 245, y: 272 },
                                                                          facing: 'right',
                                                                        });
                                                                      },
                                                                    });
                                                                  }
                                                                );
                                                              }
                                                            );
                                                          }
                                                        );
                                                      }
                                                    );
                                                  }
                                                );
                                              }
                                            );
                                          }
                                        );
                                      }
                                    );
                                  }
                                );
                              };

                              if (this.orionArrivalSprite?.active) {
                                this.tweens.add({
                                  targets: this.orionArrivalSprite,
                                  x: orionJoinX,
                                  y: orionJoinY,
                                  duration: 850,
                                  ease: 'Sine.easeInOut',
                                  onUpdate: () => {
                                    if (!this.orionArrivalSprite?.active) return;
                                    this.orionArrivalSprite.setDepth(this.orionArrivalSprite.y);
                                    this.orionArrivalShadow
                                      ?.setPosition(this.orionArrivalSprite.x, this.orionArrivalSprite.y - 2)
                                      .setDepth(this.orionArrivalSprite.y - 2);
                                  },
                                  onComplete: onBothJoined,
                                });
                              } else {
                                onBothJoined();
                              }

                              if (this.hawkeArrivalSprite?.active) {
                                this.tweens.add({
                                  targets: this.hawkeArrivalSprite,
                                  x: hawkeJoinX,
                                  y: hawkeJoinY,
                                  duration: 920,
                                  ease: 'Sine.easeInOut',
                                  onUpdate: () => {
                                    if (!this.hawkeArrivalSprite?.active) return;
                                    this.hawkeArrivalSprite.setDepth(this.hawkeArrivalSprite.y);
                                    this.hawkeArrivalShadow
                                      ?.setPosition(this.hawkeArrivalSprite.x, this.hawkeArrivalSprite.y - 2)
                                      .setDepth(this.hawkeArrivalSprite.y - 2);
                                  },
                                  onComplete: onBothJoined,
                                });
                              } else {
                                onBothJoined();
                              }
                            }
                          );
                        });
                      };

                      if (this.orionArrivalSprite?.active) {
                        this.tweens.add({
                          targets: this.orionArrivalSprite,
                          x: orionSpotX,
                          y: orionSpotY,
                          duration: 2400,
                          ease: 'Linear',
                          onUpdate: () => {
                            if (!this.orionArrivalSprite?.active) return;
                            this.orionArrivalSprite.setDepth(this.orionArrivalSprite.y);
                            this.orionArrivalShadow
                              ?.setPosition(this.orionArrivalSprite.x, this.orionArrivalSprite.y - 2)
                              .setDepth(this.orionArrivalSprite.y - 2);
                          },
                          onComplete: onBothSpotted,
                        });
                      } else {
                        onBothSpotted();
                      }

                      if (this.hawkeArrivalSprite?.active) {
                        this.tweens.add({
                          targets: this.hawkeArrivalSprite,
                          x: hawkeSpotX,
                          y: hawkeSpotY,
                          duration: 2450,
                          ease: 'Linear',
                          onUpdate: () => {
                            if (!this.hawkeArrivalSprite?.active) return;
                            this.hawkeArrivalSprite.setDepth(this.hawkeArrivalSprite.y);
                            this.hawkeArrivalShadow
                              ?.setPosition(this.hawkeArrivalSprite.x, this.hawkeArrivalSprite.y - 2)
                              .setDepth(this.hawkeArrivalSprite.y - 2);
                          },
                          onComplete: onBothSpotted,
                        });
                      } else {
                        onBothSpotted();
                      }
                    });
                  }
                );
              }
            );
          }
        );
      });
    };

    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_IN_COMPLETE, startAfterFade);
  }

  private hash(n: number): number {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  private buildCoastalTerrainAndSea(): void {
    const worldCenterX = COAST_WORLD_MIN_X + COAST_WORLD_SPAN_X * 0.5;
    if (this.textures.exists('southern_road_grass_tile')) {
      this.add.tileSprite(worldCenterX, WORLD_H * 0.5, COAST_WORLD_SPAN_X, WORLD_H, 'southern_road_grass_tile').setDepth(-120);
    } else if (this.textures.exists('grass_tile')) {
      this.add.tileSprite(worldCenterX, WORLD_H * 0.5, COAST_WORLD_SPAN_X, WORLD_H, 'grass_tile').setDepth(-120);
    } else {
      this.add.rectangle(worldCenterX, WORLD_H * 0.5, COAST_WORLD_SPAN_X, WORLD_H, 0x768c60).setDepth(-120);
    }

    // Subtle Welsh/English coastal headland moorland washes (soft heather, gorse-ochre, and sea-mist sage)
    const moorGfx = this.add.graphics().setDepth(-114);
    for (let i = 0; i < 68; i++) {
      const py = 500 + this.hash(i * 19.3) * 13200;
      const b = getSouthernCoastBoundsAtY(py);
      const px = b.minX + this.hash(i * 31.7 + 4) * (b.maxX - b.minX);
      const rx = 240 + this.hash(i * 11.1) * 420;
      const ry = 140 + this.hash(i * 7.9) * 260;
      const col = i % 3 === 0 ? 0x9c9271 : i % 3 === 1 ? 0x897d8e : 0x7a926d;
      moorGfx.fillStyle(col, 0.12);
      moorGfx.fillEllipse(px, py, rx, ry);
    }

    // Multi-band storybook watercolor coastal shoreline gradient (turf -> dune sand -> pebbles -> wet sand -> sea)
    const gfx = this.add.graphics().setDepth(-105);
    const steps = 96;

    const fillShoreBand = (
      yOffset: number,
      wobbleAmp: number,
      wobbleFreq: number,
      wobblePhase: number,
      color: number,
      alpha: number
    ) => {
      gfx.fillStyle(color, alpha);
      gfx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = COAST_WORLD_MIN_X + (i / steps) * COAST_WORLD_SPAN_X;
        const wobble = Math.sin(x * wobbleFreq + wobblePhase) * wobbleAmp;
        const sy = getSouthernCoastShorelineY(x) + yOffset + wobble;
        if (i === 0) gfx.moveTo(x, sy);
        else gfx.lineTo(x, sy);
      }
      gfx.lineTo(COAST_WORLD_MAX_X, WORLD_H);
      gfx.lineTo(COAST_WORLD_MIN_X, WORLD_H);
      gfx.closePath();
      gfx.fillPath();
    };

    // 1. Soft feathered coastal turf-to-dune transition washes (eliminates hard grass/sand line)
    fillShoreBand(-1060, 48, 0.0024, 0.3, 0xa89f72, 0.16);
    fillShoreBand(-940, 42, 0.0031, 1.4, 0xb9aa79, 0.24);
    fillShoreBand(-830, 38, 0.0027, 2.2, 0xc9b683, 0.34);
    fillShoreBand(-720, 34, 0.0034, 0.9, 0xd4c08d, 0.48);
    fillShoreBand(-620, 28, 0.0029, 3.1, 0xddca98, 0.68);
    fillShoreBand(-530, 22, 0.0038, 1.8, 0xe2d0a0, 0.88);

    // 2. Warm sunlit watercolor beach sand drifts & hollows
    const sandDetailGfx = this.add.graphics().setDepth(-104);
    for (let i = 0; i < 86; i++) {
      const sx = COAST_WORLD_MIN_X + 180 + this.hash(i * 23.1) * (COAST_WORLD_SPAN_X - 360);
      const shoreY = getSouthernCoastShorelineY(sx);
      const sy = shoreY - 560 + this.hash(i * 41.7) * 440;
      const rw = 160 + this.hash(i * 13.3) * 260;
      const rh = 42 + this.hash(i * 9.7) * 70;
      const col = i % 2 === 0 ? 0xefe1b9 : 0xcab482;
      sandDetailGfx.fillStyle(col, 0.24);
      sandDetailGfx.fillEllipse(sx, sy, rw, rh);
    }

    // 3. Damp tide-washed shingle & wet sand gradient near the water's edge
    fillShoreBand(-220, 18, 0.0042, 0.6, 0xc8b282, 0.42);
    fillShoreBand(-145, 14, 0.0048, 2.0, 0xb89f72, 0.56);
    fillShoreBand(-78, 12, 0.0052, 1.1, 0xa8926a, 0.68);

    // 4. Coastal pebbles, shells, starfish, seaweed & driftwood are placed as hand-drawn storybook sprites in buildCoastalFloraAndRocks()

    // 5. Gradual storybook watercolor ocean depth gradient (seafoam aqua -> turquoise -> teal -> cerulean -> deep sapphire)
    fillShoreBand(-12, 10, 0.0044, 0.4, 0x95cfd0, 0.46);
    fillShoreBand(16, 10, 0.004, 1.7, 0x6fbac4, 0.68);
    fillShoreBand(68, 14, 0.0036, 2.5, 0x56a8ba, 0.82);
    fillShoreBand(165, 18, 0.0031, 0.9, 0x4594ae, 0.88);
    fillShoreBand(320, 22, 0.0026, 2.1, 0x377e9d, 0.92);
    fillShoreBand(540, 26, 0.0022, 1.2, 0x2c688a, 0.95);
    fillShoreBand(860, 30, 0.0018, 3.0, 0x225274, 0.97);
    fillShoreBand(1320, 34, 0.0015, 0.7, 0x1a3f5e, 0.98);

    // 6. Animated lacy watercolor surf foam ribbons along the southern tide line
    const surfSpecs = [
      { baseOffset: 6, phase: 0.0, width: 14, alpha: 0.76 },
      { baseOffset: 44, phase: 1.9, width: 10, alpha: 0.52 },
      { baseOffset: 94, phase: 3.7, width: 8, alpha: 0.36 },
    ];
    for (const spec of surfSpecs) {
      const sGfx = this.add.graphics().setDepth(-101);
      sGfx.lineStyle(spec.width, 0xf4f8f5, spec.alpha);
      sGfx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = COAST_WORLD_MIN_X + (i / steps) * COAST_WORLD_SPAN_X;
        const ripple = Math.sin(x * 0.0065 + spec.phase) * 14 + Math.cos(x * 0.013) * 6;
        const sy = getSouthernCoastShorelineY(x) + spec.baseOffset + ripple;
        if (i === 0) sGfx.moveTo(x, sy);
        else sGfx.lineTo(x, sy);
      }
      sGfx.strokePath();
      // Delicate lacy inner foam edge
      sGfx.lineStyle(Math.max(3, spec.width * 0.35), 0xffffff, spec.alpha * 0.75);
      sGfx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = COAST_WORLD_MIN_X + (i / steps) * COAST_WORLD_SPAN_X;
        const ripple = Math.sin(x * 0.0065 + spec.phase) * 14 + Math.cos(x * 0.013) * 6;
        const sy = getSouthernCoastShorelineY(x) + spec.baseOffset - 5 + ripple;
        if (i === 0) sGfx.moveTo(x, sy);
        else sGfx.lineTo(x, sy);
      }
      sGfx.strokePath();
      this.surfBands.push({ gfx: sGfx, phase: spec.phase, baseOffset: spec.baseOffset });
    }

    // 6b. Peninsula Ocean sweeping cleanly up BOTH the West and East sides of the Southern Coastlands
    const sideOceanGfx = this.add.graphics().setDepth(-103);
    const sideSteps = 92;
    const getSoftCornerX = (side: 'west' | 'east', y: number, baseX: number): number => {
      if (side !== 'west') return baseX;
      // Smoothly round the southwest corner where the western sea meets the southern shoreline (below the stronghold)
      const curveStartY = 13580;
      const curveEndY = 15250;
      if (y <= curveStartY) return baseX;
      const t = Phaser.Math.Clamp((y - curveStartY) / (curveEndY - curveStartY), 0, 1);
      const smooth = t * t * (3 - 2 * t);
      return baseX + smooth * 1450;
    };
    const fillSidePeninsulaBand = (
      side: 'west' | 'east',
      inwardOffset: number,
      wobbleAmp: number,
      wobbleFreq: number,
      wobblePhase: number,
      color: number,
      alpha: number
    ) => {
      const isSandBand = inwardOffset > 0;
      const maxBandY = isSandBand ? 15150 : WORLD_H;
      sideOceanGfx.fillStyle(color, alpha);
      sideOceanGfx.beginPath();
      for (let i = 0; i <= sideSteps; i++) {
        const y = (i / sideSteps) * maxBandY;
        const b = getSouthernCoastBoundsAtY(y);
        const wobble = Math.sin(y * wobbleFreq + wobblePhase) * wobbleAmp + Math.cos(y * wobbleFreq * 1.9 + wobblePhase) * (wobbleAmp * 0.35);
        const rawEdgeX = side === 'west' ? b.minX + inwardOffset + wobble : b.maxX - inwardOffset + wobble;
        const edgeX = getSoftCornerX(side, y, rawEdgeX);
        if (i === 0) sideOceanGfx.moveTo(edgeX, y);
        else sideOceanGfx.lineTo(edgeX, y);
      }
      const outerX = side === 'west' ? COAST_WORLD_MIN_X : COAST_WORLD_MAX_X;
      sideOceanGfx.lineTo(outerX, maxBandY);
      sideOceanGfx.lineTo(outerX, 0);
      sideOceanGfx.closePath();
      sideOceanGfx.fillPath();
    };

    for (const side of ['west', 'east'] as const) {
      const ph = side === 'west' ? 0.4 : 2.1;
      // Rich hand-drawn storybook watercolor grass-to-dune-to-sandy-beach-to-wet-sand verges matching the south shore sand palette
      fillSidePeninsulaBand(side, 500, 44, 0.0018, ph, 0xa89f72, 0.16);
      fillSidePeninsulaBand(side, 420, 40, 0.0020, ph + 0.3, 0xb9aa79, 0.24);
      fillSidePeninsulaBand(side, 340, 36, 0.0023, ph + 0.7, 0xc9b683, 0.36);
      fillSidePeninsulaBand(side, 260, 32, 0.0026, ph + 1.1, 0xd4c08d, 0.54);
      fillSidePeninsulaBand(side, 185, 26, 0.0029, ph + 1.4, 0xddca98, 0.72);
      fillSidePeninsulaBand(side, 118, 22, 0.0033, ph + 1.8, 0xe2d0a0, 0.88);
      fillSidePeninsulaBand(side, 64, 18, 0.0036, ph + 2.0, 0xc8b282, 0.46);
      fillSidePeninsulaBand(side, 30, 14, 0.0039, ph + 2.2, 0xb89f72, 0.58);
      fillSidePeninsulaBand(side, 6, 12, 0.0042, ph + 2.4, 0xa8926a, 0.68);
      // Gradual turquoise -> cerulean -> deep sapphire sea sweeping up both sides
      fillSidePeninsulaBand(side, -28, 12, 0.0041, ph + 0.5, 0x95cfd0, 0.68);
      fillSidePeninsulaBand(side, -76, 14, 0.0036, ph + 1.2, 0x6fbac4, 0.84);
      fillSidePeninsulaBand(side, -165, 18, 0.0029, ph + 2.0, 0x52a3b6, 0.91);
      fillSidePeninsulaBand(side, -315, 22, 0.0024, ph + 0.9, 0x3b86a3, 0.95);
      fillSidePeninsulaBand(side, -540, 26, 0.0020, ph + 1.7, 0x2a698a, 0.97);
      fillSidePeninsulaBand(side, -860, 30, 0.0016, ph + 2.6, 0x1e4c6d, 0.99);

      // Watercolor sandy drifts & smooth coastal pebbles scattered along the wide west & east beaches (including the southwest curve)
      const sandSpanY = side === 'west' ? 14450 : 13600;
      for (let i = 0; i < 64; i++) {
        const py = 540 + this.hash(i * 47.3 + (side === 'west' ? 1.1 : 7.9)) * sandSpanY;
        const b = getSouthernCoastBoundsAtY(py);
        const inset = 22 + this.hash(i * 29.1 + ph) * 265;
        const px = side === 'west' ? getSoftCornerX('west', py, b.minX + inset) : b.maxX - inset;
        const rw = 52 + this.hash(i * 19.7 + ph) * 105;
        const rh = 85 + this.hash(i * 23.3 + ph) * 155;
        sandDetailGfx.fillStyle(i % 2 === 0 ? 0xefe1b9 : 0xcab482, 0.24);
        sandDetailGfx.fillEllipse(px, py, rw, rh);
      }
      // Hand-drawn storybook coastal pebbles, shells, starfish, seaweed & driftwood are placed on west/east beaches in buildCoastalFloraAndRocks()

      // Dual lacy watercolor surf foam ribbons hugging each sandy side of the peninsula (curving smoothly into the southwest shore)
      for (const sSpec of [
        { offset: -36, width: 12, alpha: 0.74, phaseShift: 0.0 },
        { offset: -86, width: 8, alpha: 0.46, phaseShift: 1.8 },
      ]) {
        const sideSurf = this.add.graphics().setDepth(-101);
        sideSurf.lineStyle(sSpec.width, 0xf3f9f7, sSpec.alpha);
        sideSurf.beginPath();
        for (let i = 0; i <= sideSteps; i++) {
          const y = (i / sideSteps) * 14950;
          const b = getSouthernCoastBoundsAtY(y);
          const ripple = Math.sin(y * 0.0058 + ph + sSpec.phaseShift) * 13 + Math.cos(y * 0.012) * 5;
          const rawSx = side === 'west' ? b.minX + sSpec.offset + ripple : b.maxX - sSpec.offset - ripple;
          const sx = getSoftCornerX(side, y, rawSx);
          if (i === 0) sideSurf.moveTo(sx, y);
          else sideSurf.lineTo(sx, y);
        }
        sideSurf.strokePath();
        this.surfBands.push({ gfx: sideSurf, phase: ph + sSpec.phaseShift + 1.1, baseOffset: 0, axis: 'x' });
      }
    }

    // 7. Animated drifting hand-painted watercolor ocean ripples (replacing plain white ellipses & circles)
    const rippleKey = 'coast_watercolor_ripple_tex';
    if (!this.textures.exists(rippleKey)) {
      const rw = 192;
      const rh = 44;
      const cv = document.createElement('canvas');
      cv.width = rw;
      cv.height = rh;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.lineCap = 'round';
        // Soft translucent aqua-white wave shadow wash
        const grad = c2.createLinearGradient(16, rh * 0.5, rw - 16, rh * 0.5);
        grad.addColorStop(0.0, 'rgba(220, 248, 252, 0)');
        grad.addColorStop(0.3, 'rgba(235, 252, 255, 0.36)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.62)');
        grad.addColorStop(0.7, 'rgba(235, 252, 255, 0.36)');
        grad.addColorStop(1.0, 'rgba(220, 248, 252, 0)');
        c2.strokeStyle = grad;
        c2.lineWidth = 4.2;
        c2.beginPath();
        c2.moveTo(18, rh * 0.62);
        c2.quadraticCurveTo(rw * 0.32, rh * 0.28, rw * 0.52, rh * 0.44);
        c2.quadraticCurveTo(rw * 0.72, rh * 0.58, rw - 18, rh * 0.34);
        c2.stroke();
        // Delicate secondary lacy crest streak
        c2.lineWidth = 2.0;
        c2.beginPath();
        c2.moveTo(42, rh * 0.74);
        c2.quadraticCurveTo(rw * 0.56, rh * 0.56, rw - 38, rh * 0.66);
        c2.stroke();
        this.textures.addCanvas(rippleKey, cv);
      }
    }
    for (let i = 0; i < 140; i++) {
      let wx: number;
      let wy: number;
      if (i < 85) {
        wx = COAST_WORLD_MIN_X + 220 + this.hash(i * 19.7) * (COAST_WORLD_SPAN_X - 440);
        wy = getSouthernCoastShorelineY(wx) + 65 + this.hash(i * 41.3) * 1650;
      } else {
        const onWest = i % 2 === 0;
        wy = 650 + this.hash(i * 33.1) * 13800;
        const b = getSouthernCoastBoundsAtY(wy);
        wx = onWest
          ? Math.max(COAST_WORLD_MIN_X + 80, b.minX - 95 - this.hash(i * 17.3) * 860)
          : Math.min(COAST_WORLD_MAX_X - 80, b.maxX + 95 + this.hash(i * 17.3) * 860);
      }
      const wScale = 0.58 + this.hash(i * 7.1) * 0.72;
      const wave = this.add
        .image(wx, wy, rippleKey)
        .setScale(wScale, wScale * 0.78)
        .setFlipX(i % 2 === 0)
        .setAlpha(0.42 + this.hash(i * 13.7) * 0.28)
        .setDepth(-91);
      this.seaWaves.push({
        gfx: wave,
        baseX: wx,
        baseY: wy,
        phase: this.hash(i * 3.7) * Math.PI * 2,
        ampX: 22 + this.hash(i * 5.9) * 16,
        ampY: 6 + this.hash(i * 8.3) * 5,
      });
    }

    // 7b. Storybook watercolor ocean wash texture (mottled cerulean/teal pigment blooms & painterly horizontal brush streaks)
    const oceanWashKey = 'coast_watercolor_ocean_tex';
    if (!this.textures.exists(oceanWashKey)) {
      const ow = 512;
      const oh = 512;
      const cv = document.createElement('canvas');
      cv.width = ow;
      cv.height = oh;
      const c2 = cv.getContext('2d');
      if (c2) {
        // Soft mottled watercolor pigment blooms tiled seamlessly
        const bloomColors = [
          'rgba(48, 128, 158, 0.22)',
          'rgba(78, 166, 182, 0.20)',
          'rgba(28, 86, 122, 0.24)',
          'rgba(118, 198, 206, 0.16)',
        ];
        for (let b = 0; b < 38; b++) {
          const bx = this.hash(b * 31.7 + 1.3) * ow;
          const by = this.hash(b * 47.9 + 2.7) * oh;
          const brx = 46 + this.hash(b * 13.1) * 95;
          const bry = 22 + this.hash(b * 19.3) * 44;
          const col = bloomColors[b % bloomColors.length];
          // Draw wrapped across tile borders for seamless tiling
          for (const ox of [-ow, 0, ow]) {
            for (const oy of [-oh, 0, oh]) {
              if (bx + ox + brx < 0 || bx + ox - brx > ow || by + oy + bry < 0 || by + oy - bry > oh) continue;
              const grad = c2.createRadialGradient(bx + ox, by + oy, 4, bx + ox, by + oy, brx);
              grad.addColorStop(0, col);
              grad.addColorStop(1, 'rgba(48, 128, 158, 0)');
              c2.save();
              c2.translate(bx + ox, by + oy);
              c2.scale(1, bry / brx);
              c2.fillStyle = grad;
              c2.beginPath();
              c2.arc(0, 0, brx, 0, Math.PI * 2);
              c2.fill();
              c2.restore();
            }
          }
        }
        // Delicate horizontal storybook dry-brush wave strokes
        c2.lineCap = 'round';
        for (let s = 0; s < 54; s++) {
          const sx = this.hash(s * 53.3 + 4.1) * ow;
          const sy = this.hash(s * 67.1 + 8.3) * oh;
          const slen = 38 + this.hash(s * 17.9) * 90;
          c2.strokeStyle = s % 2 === 0 ? 'rgba(218, 246, 250, 0.16)' : 'rgba(20, 62, 92, 0.18)';
          c2.lineWidth = 1.6 + this.hash(s * 11.3) * 2.2;
          for (const ox of [-ow, 0, ow]) {
            if (sx + ox + slen < 0 || sx + ox > ow) continue;
            c2.beginPath();
            c2.moveTo(sx + ox, sy);
            c2.quadraticCurveTo(sx + ox + slen * 0.5, sy - 4 + this.hash(s * 7.7) * 8, sx + ox + slen, sy);
            c2.stroke();
          }
        }
        this.textures.addCanvas(oceanWashKey, cv);
      }
    }
    if (this.textures.exists(oceanWashKey)) {
      // Southern open ocean wash
      this.add
        .tileSprite(COAST_WORLD_MIN_X + COAST_WORLD_SPAN_X * 0.5, 16250, COAST_WORLD_SPAN_X, 2750, oceanWashKey)
        .setAlpha(0.32)
        .setDepth(-99);
      // Western sea wash
      this.add
        .tileSprite(COAST_WORLD_MIN_X + 740, 7400, 1480, 14800, oceanWashKey)
        .setAlpha(0.28)
        .setDepth(-99);
      // Eastern sea wash
      this.add
        .tileSprite(COAST_WORLD_MAX_X - 740, 7400, 1480, 14800, oceanWashKey)
        .setAlpha(0.28)
        .setDepth(-99);
    }

    // 7c. Hand-painted rolling watercolor wave crests with soft aqua trough shadows
    const crestKey = 'coast_rolling_wave_crest_tex';
    if (!this.textures.exists(crestKey)) {
      const cw = 256;
      const ch = 64;
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.lineCap = 'round';
        // Soft deep-teal trough shadow beneath the rolling crest
        const troughGrad = c2.createLinearGradient(24, ch * 0.5, cw - 24, ch * 0.5);
        troughGrad.addColorStop(0.0, 'rgba(22, 74, 102, 0)');
        troughGrad.addColorStop(0.25, 'rgba(26, 86, 118, 0.28)');
        troughGrad.addColorStop(0.5, 'rgba(20, 72, 104, 0.36)');
        troughGrad.addColorStop(0.75, 'rgba(26, 86, 118, 0.28)');
        troughGrad.addColorStop(1.0, 'rgba(22, 74, 102, 0)');
        c2.strokeStyle = troughGrad;
        c2.lineWidth = 10;
        c2.beginPath();
        c2.moveTo(22, ch * 0.68);
        c2.quadraticCurveTo(cw * 0.5, ch * 0.36, cw - 22, ch * 0.66);
        c2.stroke();
        // Arching lacy white-aqua wave crest lip
        const foamGrad = c2.createLinearGradient(20, ch * 0.4, cw - 20, ch * 0.4);
        foamGrad.addColorStop(0.0, 'rgba(240, 252, 255, 0)');
        foamGrad.addColorStop(0.22, 'rgba(242, 253, 255, 0.58)');
        foamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.82)');
        foamGrad.addColorStop(0.78, 'rgba(242, 253, 255, 0.58)');
        foamGrad.addColorStop(1.0, 'rgba(240, 252, 255, 0)');
        c2.strokeStyle = foamGrad;
        c2.lineWidth = 5.2;
        c2.beginPath();
        c2.moveTo(24, ch * 0.58);
        c2.quadraticCurveTo(cw * 0.34, ch * 0.22, cw * 0.52, ch * 0.34);
        c2.quadraticCurveTo(cw * 0.72, ch * 0.44, cw - 24, ch * 0.52);
        c2.stroke();
        // Secondary fine spray wisp
        c2.lineWidth = 2.2;
        c2.beginPath();
        c2.moveTo(56, ch * 0.42);
        c2.quadraticCurveTo(cw * 0.5, ch * 0.16, cw - 52, ch * 0.36);
        c2.stroke();
        this.textures.addCanvas(crestKey, cv);
      }
    }
    for (let i = 0; i < 82; i++) {
      let wx: number;
      let wy: number;
      if (i < 50) {
        wx = COAST_WORLD_MIN_X + 260 + this.hash(i * 29.3 + 5.1) * (COAST_WORLD_SPAN_X - 520);
        wy = getSouthernCoastShorelineY(wx) + 120 + this.hash(i * 47.7 + 1.9) * 1950;
      } else {
        const onWest = i % 2 === 0;
        wy = 720 + this.hash(i * 39.1 + 3.3) * 14100;
        const b = getSouthernCoastBoundsAtY(wy);
        wx = onWest
          ? Math.max(COAST_WORLD_MIN_X + 120, b.minX - 150 - this.hash(i * 21.7) * 820)
          : Math.min(COAST_WORLD_MAX_X - 120, b.maxX + 150 + this.hash(i * 21.7) * 820);
      }
      const cScale = 0.65 + this.hash(i * 11.9) * 0.78;
      const crest = this.add
        .image(wx, wy, crestKey)
        .setScale(cScale, cScale * 0.82)
        .setFlipX(i % 2 === 1)
        .setAlpha(0.36 + this.hash(i * 15.1) * 0.28)
        .setDepth(-90);
      this.seaWaves.push({
        gfx: crest,
        baseX: wx,
        baseY: wy,
        phase: this.hash(i * 6.3 + 1.4) * Math.PI * 2,
        ampX: 28 + this.hash(i * 8.9) * 18,
        ampY: 11 + this.hash(i * 4.7) * 8,
      });
    }

    // 7d. Subtle sunlit golden-aqua ocean shimmer glints across the sea surface
    const glintTex = this.textures.exists('ember_spark') ? 'ember_spark' : 'soft_glow';
    if (this.textures.exists(glintTex)) {
      for (let i = 0; i < 68; i++) {
        let sx: number;
        let sy: number;
        if (i < 42) {
          sx = COAST_WORLD_MIN_X + 240 + this.hash(i * 43.7 + 2.1) * (COAST_WORLD_SPAN_X - 480);
          sy = getSouthernCoastShorelineY(sx) + 95 + this.hash(i * 59.3 + 4.7) * 1850;
        } else {
          const onWest = i % 2 === 0;
          sy = 850 + this.hash(i * 51.9 + 6.2) * 13800;
          const b = getSouthernCoastBoundsAtY(sy);
          sx = onWest
            ? Math.max(COAST_WORLD_MIN_X + 110, b.minX - 120 - this.hash(i * 27.3) * 760)
            : Math.min(COAST_WORLD_MAX_X - 110, b.maxX + 120 + this.hash(i * 27.3) * 760);
        }
        const glint = this.add
          .image(sx, sy, glintTex)
          .setTint(i % 3 === 0 ? 0xfff8d8 : 0xcbf6ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.34 + this.hash(i * 14.3) * 0.34, 0.16 + this.hash(i * 9.1) * 0.14)
          .setAlpha(0.28)
          .setDepth(-89);
        this.seaSparkles.push({
          sprite: glint,
          phase: this.hash(i * 19.1) * Math.PI * 2,
          speed: 1.4 + this.hash(i * 11.7) * 1.4,
          maxAlpha: 0.28 + this.hash(i * 23.7) * 0.28,
        });
      }
    }

    // 9. Natural, hand-painted storybook watercolor sandbar matching the south shore sand palette beneath Gray's Seaward Stronghold
    const gx = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.x;
    const gy = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.y;
    const sandbarKey = 'stronghold_watercolor_sandbar_tex';
    if (!this.textures.exists(sandbarKey)) {
      const sw = 1024;
      const sh = 768;
      const cv = document.createElement('canvas');
      cv.width = sw;
      cv.height = sh;
      const c2 = cv.getContext('2d');
      if (c2) {
        const cx = sw * 0.5;
        const cy = sh * 0.5;
        const drawOrganicLobe = (rx: number, ry: number, color: string, seed: number) => {
          c2.fillStyle = color;
          c2.beginPath();
          const pts = 48;
          for (let k = 0; k <= pts; k++) {
            const ang = (k / pts) * Math.PI * 2;
            const wobble =
              1 +
              0.08 * Math.sin(ang * 3 + seed) +
              0.05 * Math.cos(ang * 5 - seed * 1.4) +
              0.03 * Math.sin(ang * 9 + seed * 0.7);
            const px = cx + Math.cos(ang) * rx * wobble;
            const py = cy + Math.sin(ang) * ry * wobble;
            if (k === 0) c2.moveTo(px, py);
            else c2.lineTo(px, py);
          }
          c2.closePath();
          c2.fill();
        };
        // Exact south-shore storybook sand gradient: feathered wet-shingle edge -> warm dune sand -> sunlit sandbar core
        drawOrganicLobe(465, 345, 'rgba(168, 146, 106, 0.36)', 0.5);
        drawOrganicLobe(425, 312, 'rgba(200, 178, 130, 0.58)', 1.2);
        drawOrganicLobe(378, 276, 'rgba(221, 202, 152, 0.78)', 2.1);
        drawOrganicLobe(325, 232, 'rgba(226, 208, 160, 0.90)', 2.9);
        drawOrganicLobe(245, 174, 'rgba(239, 225, 185, 0.48)', 4.1);
        // Subtle hand-painted sand-drift brushstrokes & smooth coastal pebbles
        for (let i = 0; i < 65; i++) {
          const ang = ((i * 2.39996) % (Math.PI * 2));
          const rad = 0.22 + ((i * 41) % 100) * 0.0062;
          const px = cx + Math.cos(ang) * 340 * rad;
          const py = cy + Math.sin(ang) * 240 * rad;
          if (i % 3 === 0) {
            c2.fillStyle = 'rgba(246, 236, 204, 0.24)';
            c2.beginPath();
            c2.ellipse(px, py, 26 + (i % 18), 8 + (i % 6), Math.sin(i) * 0.4, 0, Math.PI * 2);
            c2.fill();
          } else {
            const pr = 2.5 + (i % 5);
            c2.fillStyle = i % 2 === 0 ? 'rgba(138, 128, 112, 0.46)' : 'rgba(168, 156, 136, 0.42)';
            c2.beginPath();
            c2.ellipse(px, py, pr * 1.6, pr, Math.cos(i) * 0.5, 0, Math.PI * 2);
            c2.fill();
          }
        }
        // Soft radial feather mask so the sandbar dissolves organically into shoreline & grass
        c2.globalCompositeOperation = 'destination-in';
        const rad = c2.createRadialGradient(cx, cy, 180, cx, cy, 480);
        rad.addColorStop(0.0, 'rgba(0,0,0,1)');
        rad.addColorStop(0.68, 'rgba(0,0,0,0.92)');
        rad.addColorStop(0.88, 'rgba(0,0,0,0.38)');
        rad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = rad;
        c2.fillRect(0, 0, sw, sh);
        this.textures.addCanvas(sandbarKey, cv);
      }
    }
    if (this.textures.exists(sandbarKey)) {
      this.add
        .image(gx + 40, gy + 24, sandbarKey)
        .setDisplaySize(1560, 1120)
        .setDepth(-101);
    }

    // 10. Scenic coastal sea-stacks & ocean rocks scattered out in the southern sea with clearly visible animated surf foam splashes
    const seaRocks: Array<{ x: number; yOffset: number; scale: number; tex: string; flip: boolean }> = [
      { x: -720, yOffset: 240, scale: 0.78, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: -460, yOffset: 440, scale: 0.66, tex: 'props_boulder_granite', flip: true },
      { x: -120, yOffset: 310, scale: 0.92, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 210, yOffset: 560, scale: 0.72, tex: 'props_boulder_moss', flip: false },
      { x: 580, yOffset: 260, scale: 0.84, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: 960, yOffset: 490, scale: 0.68, tex: 'props_boulder_granite', flip: false },
      { x: 1380, yOffset: 340, scale: 0.96, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 1790, yOffset: 620, scale: 0.76, tex: 'props_boulder_granite', flip: true },
      { x: 2180, yOffset: 290, scale: 0.88, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: 2560, yOffset: 510, scale: 0.64, tex: 'props_boulder_moss', flip: true },
      { x: 2940, yOffset: 360, scale: 0.94, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 3340, yOffset: 640, scale: 0.74, tex: 'props_boulder_granite', flip: false },
      { x: 3720, yOffset: 280, scale: 0.82, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: 4160, yOffset: 470, scale: 0.70, tex: 'props_boulder_moss', flip: true },
      { x: 4580, yOffset: 330, scale: 0.90, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 5020, yOffset: 560, scale: 0.76, tex: 'props_boulder_granite', flip: false },
      { x: 5440, yOffset: 300, scale: 0.86, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: 5840, yOffset: 480, scale: 0.68, tex: 'props_boulder_granite', flip: true },
      { x: 840, yOffset: 880, scale: 1.05, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 2380, yOffset: 940, scale: 1.08, tex: 'props_coastal_cliff_outcrop', flip: false },
      { x: 3940, yOffset: 910, scale: 1.02, tex: 'props_coastal_cliff_outcrop', flip: true },
      { x: 5260, yOffset: 870, scale: 0.96, tex: 'props_coastal_cliff_outcrop', flip: false },
    ];
    // Build organic hand-drawn watercolor sea-spray & foam ripple textures (replacing plain geometric white circles)
    const ensureRockFoamTex = (key: string, inner: boolean): void => {
      if (this.textures.exists(key)) return;
      const cw = 256;
      const ch = 128;
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const cx = cw * 0.5;
      const cy = ch * 0.54;
      const rx = inner ? 92 : 108;
      const ry = inner ? 36 : 46;

      // Soft translucent seafoam watercolor wash ring
      const wash = ctx.createRadialGradient(cx, cy, ry * 0.42, cx, cy, rx * 1.06);
      if (inner) {
        wash.addColorStop(0.0, 'rgba(235, 250, 252, 0.0)');
        wash.addColorStop(0.45, 'rgba(225, 248, 250, 0.22)');
        wash.addColorStop(0.75, 'rgba(255, 255, 255, 0.48)');
        wash.addColorStop(1.0, 'rgba(220, 246, 250, 0.0)');
      } else {
        wash.addColorStop(0.0, 'rgba(180, 232, 238, 0.0)');
        wash.addColorStop(0.58, 'rgba(195, 238, 244, 0.16)');
        wash.addColorStop(0.82, 'rgba(244, 253, 255, 0.32)');
        wash.addColorStop(1.0, 'rgba(200, 240, 246, 0.0)');
      }
      ctx.save();
      ctx.scale(1, ry / rx);
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(cx, cy * (rx / ry), rx * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Organic hand-drawn scalloped surf foam ribbons (irregular watercolor brush strokes, not a uniform circle)
      const strokeLacyRibbon = (scaleR: number, width: number, alpha: number, seed: number) => {
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const segments = 5;
        for (let s = 0; s < segments; s++) {
          const aStart = (s / segments) * Math.PI * 2 + seed * 0.35;
          const aEnd = aStart + (Math.PI * 2) / segments - 0.34;
          ctx.beginPath();
          const steps = 16;
          for (let k = 0; k <= steps; k++) {
            const t = k / steps;
            const ang = aStart + (aEnd - aStart) * t;
            const wobble =
              1 +
              0.08 * Math.sin(ang * 5 + seed * 2.1) +
              0.05 * Math.cos(ang * 9 - seed * 1.4);
            const px = cx + Math.cos(ang) * rx * scaleR * wobble;
            const py = cy + Math.sin(ang) * ry * scaleR * wobble;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      };

      strokeLacyRibbon(inner ? 0.86 : 0.94, inner ? 4.2 : 3.4, inner ? 0.72 : 0.58, inner ? 1.7 : 0.4);
      strokeLacyRibbon(inner ? 0.72 : 0.82, inner ? 2.4 : 2.2, inner ? 0.48 : 0.42, inner ? 4.3 : 2.9);

      // Scattered organic sea-spray droplets & painterly foam flecks around the waterline
      for (let d = 0; d < (inner ? 26 : 32); d++) {
        const ang = ((d * 2.39996 + (inner ? 0.7 : 0.1)) % (Math.PI * 2));
        const radial = (inner ? 0.68 : 0.78) + ((d * 37) % 100) * 0.0032;
        const dx = cx + Math.cos(ang) * rx * radial;
        const dy = cy + Math.sin(ang) * ry * radial;
        const dr = 1.4 + ((d * 19) % 10) * 0.36;
        ctx.fillStyle = d % 3 === 0 ? 'rgba(218, 246, 250, 0.52)' : 'rgba(255, 255, 255, 0.68)';
        ctx.beginPath();
        ctx.ellipse(dx, dy, dr * 1.6, dr * 0.85, Math.sin(d) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      this.textures.addCanvas(key, cv);
    };
    ensureRockFoamTex('coast_rock_foam_outer_tex', false);
    ensureRockFoamTex('coast_rock_foam_inner_tex', true);

    for (let i = 0; i < seaRocks.length; i++) {
      const sr = seaRocks[i];
      const ry = getSouthernCoastShorelineY(sr.x) + sr.yOffset;
      const texKey = this.textures.exists(sr.tex) ? sr.tex : 'props_boulder_granite';
      const baseW = sr.tex === 'props_coastal_cliff_outcrop' ? 225 * sr.scale : 158 * sr.scale;
      const baseH = sr.tex === 'props_coastal_cliff_outcrop' ? 68 * sr.scale : 52 * sr.scale;
      // Soft underwater shelf shadow beneath the sea-stack
      this.add.ellipse(sr.x, ry + 10, baseW * 1.18, baseH * 1.18, 0x163c56, 0.4).setDepth(-96);
      // Organic hand-drawn watercolor outer surf foam ripple
      const outerFoam = this.add
        .image(sr.x, ry + 6, 'coast_rock_foam_outer_tex')
        .setDisplaySize(baseW * 1.24, baseH * 1.24)
        .setFlipX(i % 2 === 0)
        .setAlpha(0.68)
        .setDepth(-94);
      if (this.textures.exists(texKey)) {
        this.add
          .image(sr.x, ry + 6, texKey)
          .setOrigin(0.5, 0.9)
          .setScale(sr.scale)
          .setFlipX(sr.flip)
          .setTint(0xdce6ec)
          .setDepth(-93);
      }
      // Organic hand-drawn watercolor inner sea-spray collar lapping in front of the rock's waterline
      const innerFoam = this.add
        .image(sr.x, ry + 8, 'coast_rock_foam_inner_tex')
        .setDisplaySize(baseW * 1.0, baseH * 0.72)
        .setFlipX(i % 2 === 1)
        .setAlpha(0.76)
        .setDepth(-91);
      this.seaRockSplashes.push({
        outerFoam,
        innerFoam,
        baseW,
        baseH,
        baseY: ry + 6,
        phase: this.hash(i * 13.7 + 2.5) * Math.PI * 2,
      });
    }
  }

  private buildCoastalRoad(): void {
    // 1. Wide, painterly coastal grass-to-cobble verge washes under the highway for natural blending
    const vergeGfx = this.add.graphics().setDepth(-95);
    const roadEndY = 13260;
    const strokeMainVerge = (width: number, color: number, alpha: number) => {
      vergeGfx.lineStyle(width, color, alpha);
      vergeGfx.beginPath();
      for (let y = 0; y <= roadEndY; y += 90) {
        const rx = getSouthernCoastRoadX(y);
        if (y === 0) vergeGfx.moveTo(rx, y);
        else vergeGfx.lineTo(rx, y);
      }
      vergeGfx.strokePath();
    };
    strokeMainVerge(350, 0x899a6d, 0.14);
    strokeMainVerge(288, 0x9aa37b, 0.18);
    strokeMainVerge(226, 0xa89d7d, 0.2);

    // Build extra-softly feathered coastal cobblestone tile texture (blends smoothly into coastal grass)
    const hasCobble = this.textures.exists('cobble_road_tile');
    const softCobbleKey = 'coast_soft_cobble_tile';
    if (hasCobble && !this.textures.exists(softCobbleKey)) {
      const srcImg = this.textures.get('cobble_road_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const sz = 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.drawImage(srcImg, 0, 0, sz, sz);
        // Subtle coastal moss/sage tint wash so stone harmonies sit right inside the coastal grass
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(154, 172, 128, 0.36)';
        c2.fillRect(0, 0, sz, sz);
        c2.globalCompositeOperation = 'destination-in';
        const hGrad = c2.createLinearGradient(0, 0, sz, 0);
        hGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        hGrad.addColorStop(0.14, 'rgba(0,0,0,0.04)');
        hGrad.addColorStop(0.28, 'rgba(0,0,0,0.28)');
        hGrad.addColorStop(0.42, 'rgba(0,0,0,0.62)');
        hGrad.addColorStop(0.5, 'rgba(0,0,0,0.74)');
        hGrad.addColorStop(0.58, 'rgba(0,0,0,0.62)');
        hGrad.addColorStop(0.72, 'rgba(0,0,0,0.28)');
        hGrad.addColorStop(0.86, 'rgba(0,0,0,0.04)');
        hGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = hGrad;
        c2.fillRect(0, 0, sz, sz);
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

    // 2. Main feathered cobblestone highway connecting seamlessly from y = 0 (North Gate) to the coastal crossroads
    const step = 92;
    for (let y = 0; y < roadEndY; y += step) {
      const yNext = Math.min(roadEndY, y + step);
      const rx = getSouthernCoastRoadX(y);
      const rxNext = getSouthernCoastRoadX(yNext);
      const segH = yNext - y;
      const ang = Math.atan2(segH, rxNext - rx) - Math.PI * 0.5;
      const endFade = y > roadEndY - 340 ? Phaser.Math.Clamp((roadEndY - y) / 340, 0.24, 1) : 1;
      if (hasCobble) {
        this.add
          .image((rx + rxNext) * 0.5, (y + yNext) * 0.5, roadTexKey)
          .setDisplaySize(276, segH + 86)
          .setRotation(ang)
          .setAlpha(0.72 * endFade)
          .setDepth(-85);
      } else {
        this.add
          .rectangle((rx + rxNext) * 0.5, (y + yNext) * 0.5, 174, segH + 30, 0xa89b82)
          .setRotation(ang)
          .setAlpha(0.68 * endFade)
          .setDepth(-85);
      }
    }

    // 2b. Cobblestone branch road from the main coastal highway directly to Gray's Seaward Stronghold (leftmost shore corner)
    this.drawCoastalCobbleBranchRoad(SOUTHERN_COAST_STRONGHOLD_ROAD_PTS, 232, roadTexKey, hasCobble);

    // 2c. Attaching cobblestone road from the main coastal highway directly into Saltport Harbor town
    this.drawCoastalCobbleBranchRoad(SOUTHERN_COAST_HARBOR_ROAD_PTS, 232, roadTexKey, hasCobble);

    // 3. Softly blended coastal dirt/gravel trails branching to the 3 Tidal Waystones
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(4650), y: 4650 },
        { x: 2420, y: 4600 },
        { x: 1760, y: 4630 },
        { x: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.x + 85, y: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.y },
      ],
      94
    );
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(7450), y: 7450 },
        { x: 5200, y: 7380 },
        { x: 6320, y: 7420 },
        { x: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.x - 85, y: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.y },
      ],
      94
    );
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(10650), y: 10650 },
        { x: 3620, y: 10720 },
        { x: 2880, y: 10680 },
        { x: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.x + 85, y: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.y },
      ],
      94
    );

    // 3b. Small looping coastal dirt trails branching off the main highway to rugged maritime huts, boats & shore docks
    // Loop A: Westcliff Fisherman's Landing Loop (branches west at y=2850, loops past fishing hut & dock, rejoins at y=4100)
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(2850), y: 2850 },
        { x: 2450, y: 2950 },
        { x: 1620, y: 3320 },
        { x: 1580, y: 3820 },
        { x: 2380, y: 4060 },
        { x: getSouthernCoastRoadX(4100), y: 4100 },
      ],
      82
    );
    // Loop B: Eastcove Net-Maker's Loop (branches east at y=5550, loops past coastal hut & shore boat, rejoins at y=6900)
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(5550), y: 5550 },
        { x: 4920, y: 5620 },
        { x: 5980, y: 5980 },
        { x: 6120, y: 6520 },
        { x: 5060, y: 6820 },
        { x: getSouthernCoastRoadX(6900), y: 6900 },
      ],
      82
    );
    // Loop C: Galebreak Bluff Loop (branches east at y=9250, loops out toward the eastern cove landing, rejoins at y=10450)
    this.drawCoastalDirtTrail(
      [
        { x: getSouthernCoastRoadX(9250), y: 9250 },
        { x: 5840, y: 9380 },
        { x: 6540, y: 9850 },
        { x: 6180, y: 10320 },
        { x: 5220, y: 10440 },
        { x: getSouthernCoastRoadX(10450), y: 10450 },
      ],
      82
    );

    // 4. Road lanterns along the coastal highway with warm flickering flame glow
    for (let ly = 900; ly <= 12100; ly += 1550) {
      const rx = getSouthernCoastRoadX(ly);
      const side = ly % 3100 === 900 ? -1 : 1;
      const lx = rx + side * 146;
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(lx, ly, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.32).setDepth(ly);
        this.addWarmFlameGlow(lx, ly - 82, 38, ly + 1, 0.96);
        this.blockers.push({ x: lx, y: ly - 4, r: 20 });
      }
    }
  }

  private drawCoastalCobbleBranchRoad(
    points: ReadonlyArray<{ x: number; y: number }>,
    width: number,
    roadTexKey: string,
    hasCobble: boolean
  ): void {
    if (points.length < 2) return;
    // Soft grassy-verge watercolor washes beneath the branch cobblestone road
    const verge = this.add.graphics().setDepth(-94);
    verge.lineStyle(width + 74, 0x87996c, 0.14);
    verge.beginPath();
    points.forEach((p, idx) => (idx === 0 ? verge.moveTo(p.x, p.y) : verge.lineTo(p.x, p.y)));
    verge.strokePath();
    verge.lineStyle(width + 22, 0xa29879, 0.18);
    verge.beginPath();
    points.forEach((p, idx) => (idx === 0 ? verge.moveTo(p.x, p.y) : verge.lineTo(p.x, p.y)));
    verge.strokePath();

    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      // Register generous clearance corridor so flora, rocks, and beasts never block the cobblestone road
      this.trailSegments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, halfW: width * 0.62 });
      const ang = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI * 0.5;
      const segLen = 84;
      const count = Math.max(1, Math.round(dist / segLen));
      const step = dist / count;
      for (let s = 0; s < count; s++) {
        const t = (s + 0.5) / count;
        const cx = Phaser.Math.Linear(a.x, b.x, t);
        const cy = Phaser.Math.Linear(a.y, b.y, t);
        if (hasCobble) {
          this.add
            .image(cx, cy, roadTexKey)
            .setDisplaySize(width, step + 82)
            .setRotation(ang)
            .setAlpha(0.72)
            .setDepth(-85);
        } else {
          this.add
            .rectangle(cx, cy, width * 0.68, step + 28, 0xa89b82)
            .setRotation(ang)
            .setAlpha(0.66)
            .setDepth(-85);
        }
      }
    }
  }

  private addWarmFlameGlow(
    x: number,
    y: number,
    baseRadius: number,
    depth: number,
    intensity = 1.0
  ): void {
    const hasSoft = this.textures.exists('soft_glow');
    const phase = this.hash(x * 0.13 + y * 0.29) * Math.PI * 2;
    if (hasSoft) {
      const outer = this.add
        .image(x, y, 'soft_glow')
        .setTint(0xff8c2b)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(baseRadius * 3.1, baseRadius * 2.8)
        .setAlpha(0.32 * intensity)
        .setDepth(depth);
      const mid = this.add
        .image(x, y - 2, 'soft_glow')
        .setTint(0xffc864)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(baseRadius * 1.9, baseRadius * 1.85)
        .setAlpha(0.46 * intensity)
        .setDepth(depth + 0.2);
      const core = this.add
        .image(x, y - 4, 'soft_glow')
        .setTint(0xfff1c4)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(baseRadius * 0.85, baseRadius * 0.95)
        .setAlpha(0.55 * intensity)
        .setDepth(depth + 0.4);
      this.tweens.add({
        targets: outer,
        scaleX: { from: outer.scaleX * 0.92, to: outer.scaleX * 1.1 },
        scaleY: { from: outer.scaleY * 0.94, to: outer.scaleY * 1.12 },
        alpha: { from: 0.24 * intensity, to: 0.4 * intensity },
        duration: 420 + Math.round((phase * 70) % 210),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: [mid, core],
        y: `-=${2.6}`,
        scaleX: { from: mid.scaleX * 0.9, to: mid.scaleX * 1.08 },
        alpha: { from: 0.38 * intensity, to: 0.62 * intensity },
        duration: 260 + Math.round((phase * 53) % 160),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    } else {
      const outer = this.add.circle(x, y, baseRadius * 1.15, 0xff9438, 0.22 * intensity).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
      const core = this.add.circle(x, y - 2, baseRadius * 0.52, 0xffe49a, 0.34 * intensity).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth + 0.2);
      this.tweens.add({
        targets: [outer, core],
        scale: { from: 0.92, to: 1.1 },
        alpha: { from: 0.18 * intensity, to: 0.36 * intensity },
        duration: 340,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private drawCoastalDirtTrail(points: Array<{ x: number; y: number }>, width = 96): void {
    const hasDirt = this.textures.exists('dirt_trail_tile');
    const softDirtKey = 'coast_soft_dirt_trail_tile';
    if (hasDirt && !this.textures.exists(softDirtKey)) {
      const srcImg = this.textures.get('dirt_trail_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const sz = 256;
      const cv = document.createElement('canvas');
      cv.width = sz;
      cv.height = sz;
      const c2 = cv.getContext('2d');
      if (c2) {
        c2.drawImage(srcImg, 0, 0, sz, sz);
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(148, 166, 122, 0.30)';
        c2.fillRect(0, 0, sz, sz);
        c2.globalCompositeOperation = 'destination-in';
        const vGrad = c2.createLinearGradient(0, 0, 0, sz);
        vGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(0.18, 'rgba(0,0,0,0.12)');
        vGrad.addColorStop(0.36, 'rgba(0,0,0,0.58)');
        vGrad.addColorStop(0.5, 'rgba(0,0,0,0.84)');
        vGrad.addColorStop(0.64, 'rgba(0,0,0,0.58)');
        vGrad.addColorStop(0.82, 'rgba(0,0,0,0.12)');
        vGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = vGrad;
        c2.fillRect(0, 0, sz, sz);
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

    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      segLens.push(l);
      totalLen += l;
    }

    // Soft painterly coastal grass-to-dirt verge washes underneath
    const gfx = this.add.graphics().setDepth(-93);
    if (points.length >= 2) {
      gfx.lineStyle(width + 64, 0x8a9c6e, 0.14);
      gfx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? gfx.moveTo(p.x, p.y) : gfx.lineTo(p.x, p.y)));
      gfx.strokePath();
      gfx.lineStyle(width + 24, 0x998c6b, 0.2);
      gfx.beginPath();
      points.forEach((p, idx) => (idx === 0 ? gfx.moveTo(p.x, p.y) : gfx.lineTo(p.x, p.y)));
      gfx.strokePath();
    }

    const gravelGfx = this.add.graphics().setDepth(-88);
    let walkedLen = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = segLens[i];
      this.trailSegments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, halfW: width * 0.56 });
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

        // Smooth junction taper where dirt trails meet the cobblestone road & soft fade at ends
        const startTaper = Phaser.Math.Clamp(fromStart / 250, 0, 1);
        const endTaper = Phaser.Math.Clamp(fromEnd / 160, 0, 1);
        const roadDist = Math.abs(cx - getSouthernCoastRoadX(cy));
        const roadBlend = Phaser.Math.Clamp((roadDist - 70) / 180, 0, 1);
        const junctionFactor = Math.min(startTaper, roadBlend);
        const smoothJ = junctionFactor * junctionFactor * (3 - 2 * junctionFactor);
        const smoothEnd = endTaper * endTaper * (3 - 2 * endTaper);

        const localWidth = width * (1.28 - 0.14 * smoothJ) * (0.82 + 0.18 * smoothEnd);
        const localAlpha = 0.78 * (0.24 + 0.76 * smoothJ) * (0.48 + 0.52 * smoothEnd);

        if (hasDirt) {
          this.add
            .image(cx, cy, dirtTexKey)
            .setDisplaySize(step + 66, localWidth)
            .setRotation(ang)
            .setAlpha(localAlpha)
            .setDepth(-89);
        } else {
          this.add
            .rectangle(cx, cy, step + 18, localWidth * 0.72, 0x9b8766, localAlpha * 0.85)
            .setRotation(ang)
            .setDepth(-89);
        }

        // Subtle coastal gravel flecks along the worn wheel ruts
        if (smoothJ > 0.35 && s % 2 === 0) {
          const perpX = -Math.sin(ang);
          const perpY = Math.cos(ang);
          for (let g = 0; g < 3; g++) {
            const sideOff = (this.hash((i * 100 + s) * 13.7 + g * 7.1) - 0.5) * width * 0.58;
            const gx = cx + perpX * sideOff;
            const gy = cy + perpY * sideOff;
            gravelGfx.fillStyle(g === 0 ? 0x7c7468 : 0xb8aa90, 0.34 * smoothEnd);
            gravelGfx.fillCircle(gx, gy, 2.5 + (g % 2));
          }
        }
      }
      walkedLen += dist;
    }
  }

  private buildHarborTown(): void {
    const hx = SOUTHERN_COAST_QUEST_COORDS.harborTown.x;
    const hy = SOUTHERN_COAST_QUEST_COORDS.harborTown.y;

    // 1. Natural hand-painted coastal town ground & feathered cobblestone town square (no flat gray circle!)
    const coastalApronKey = 'saltport_coastal_ground_tex';
    if (this.textures.exists('dirt_trail_tile') && !this.textures.exists(coastalApronKey)) {
      const dirtImg = this.textures.get('dirt_trail_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const aw = 640;
      const ah = 400;
      const cv = document.createElement('canvas');
      cv.width = aw;
      cv.height = ah;
      const c2 = cv.getContext('2d');
      if (c2) {
        const tileSz = 128;
        for (let ty = 0; ty < ah; ty += tileSz) {
          for (let tx = 0; tx < aw; tx += tileSz) {
            c2.drawImage(dirtImg, tx, ty, tileSz, tileSz);
          }
        }
        // Warm sun-washed coastal sand & loam watercolor tint
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(220, 202, 162, 0.42)';
        c2.fillRect(0, 0, aw, ah);
        // Organic hand-feathered perimeter mask
        c2.globalCompositeOperation = 'destination-in';
        const rad = c2.createRadialGradient(aw * 0.5, ah * 0.5, ah * 0.18, aw * 0.5, ah * 0.5, aw * 0.5);
        rad.addColorStop(0.0, 'rgba(0,0,0,0.92)');
        rad.addColorStop(0.55, 'rgba(0,0,0,0.74)');
        rad.addColorStop(0.82, 'rgba(0,0,0,0.28)');
        rad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = rad;
        c2.fillRect(0, 0, aw, ah);
        this.textures.addCanvas(coastalApronKey, cv);
      }
    }
    if (this.textures.exists(coastalApronKey)) {
      this.add
        .image(hx + 45, hy + 140, coastalApronKey)
        .setDisplaySize(2120, 1260)
        .setDepth(-87);
    }

    const cobblePlazaKey = 'saltport_cobble_square_tex';
    if (this.textures.exists('cobble_road_tile') && !this.textures.exists(cobblePlazaKey)) {
      const srcImg = this.textures.get('cobble_road_tile').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const pw = 640;
      const ph = 384;
      const cv = document.createElement('canvas');
      cv.width = pw;
      cv.height = ph;
      const c2 = cv.getContext('2d');
      if (c2) {
        // Tile hand-painted cobblestones across the plaza canvas
        const tileSz = 128;
        for (let ty = 0; ty < ph; ty += tileSz) {
          for (let tx = 0; tx < pw; tx += tileSz) {
            c2.drawImage(srcImg, tx, ty, tileSz, tileSz);
          }
        }
        // Subtle warm coastal parchment & salt-slate watercolor glaze
        c2.globalCompositeOperation = 'source-atop';
        c2.fillStyle = 'rgba(218, 206, 182, 0.24)';
        c2.fillRect(0, 0, pw, ph);
        // Soft watercolor feathered oval mask so cobblestones blend seamlessly into surrounding coastal ground
        c2.globalCompositeOperation = 'destination-in';
        const rad = c2.createRadialGradient(pw * 0.5, ph * 0.5, ph * 0.24, pw * 0.5, ph * 0.5, pw * 0.5);
        rad.addColorStop(0.0, 'rgba(0,0,0,1)');
        rad.addColorStop(0.64, 'rgba(0,0,0,0.92)');
        rad.addColorStop(0.84, 'rgba(0,0,0,0.44)');
        rad.addColorStop(1.0, 'rgba(0,0,0,0)');
        c2.fillStyle = rad;
        c2.fillRect(0, 0, pw, ph);
        this.textures.addCanvas(cobblePlazaKey, cv);
      }
    }
    if (this.textures.exists(cobblePlazaKey)) {
      this.add
        .image(hx + 40, hy + 140, cobblePlazaKey)
        .setDisplaySize(1640, 940)
        .setDepth(-86);
    }

    if (gameStore.isLlewPartyActive()) {
      const tavBadgeX = hx - 390;
      const tavBadgeY = hy - 130;
      this.harborQuestBadge = this.add
        .text(hx + 40, hy - 486, '', {
          fontFamily: "'MedievalSharp', Georgia, serif",
          fontSize: '14px',
          color: '#fff6d8',
          backgroundColor: 'rgba(130, 74, 20, 0.92)',
          padding: { x: 10, y: 4 },
          stroke: '#331c0a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(hy + 30);
      this.refreshHarborQuestBadge(tavBadgeX, tavBadgeY);
    }

    // 2. Scruffy Sailor Tavern ("The Salted Anchor") — scaled to Briarhollow Inn proportions
    const tavX = hx - 390;
    const tavY = hy - 130;
    this.saltedAnchorTriggerPos = { x: tavX + 96, y: tavY + 14 };
    if (this.textures.exists('props_harbor_tavern')) {
      const tavImg = this.add.image(tavX, tavY, 'props_harbor_tavern').setOrigin(0.5, 0.92).setScale(1.18).setDepth(tavY);
      this.harborBuildings.push({ sprite: tavImg, baseX: tavX, baseY: tavY, halfW: 215, height: 340 });
      this.addWarmFlameGlow(tavX + 24, tavY - 102, 66, tavY + 2, 0.95);
      // Keep blocker centered on the upper body of the building so the player can walk right up to the front door
      this.blockers.push({ x: tavX, y: tavY - 155, r: 118 });
    }
    this.add
      .text(tavX, tavY - 385, '🍺 The Salted Anchor Tavern', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#ffe5a8',
        backgroundColor: 'rgba(30, 19, 12, 0.86)',
        padding: { x: 9, y: 4 },
        stroke: '#120a05',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(tavY + 12);

    this.interactives.push({
      id: 'harbor_salted_anchor_tavern',
      x: tavX + 96,
      y: tavY + 14,
      radius: 118,
      label: 'Enter The Salted Anchor Tavern',
      onInteract: () => {
        if (this.transitioning) return;
        const enterSaltedAnchor = () => {
          if (this.transitioning) return;
          this.transitioning = true;
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
          this.cameras.main.fadeOut(220, 18, 14, 10);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start('InteriorScene', {
              interiorId: 'salted_anchor',
              returnScene: 'SouthernCoastScene',
              returnPos: { x: Math.round(tavX + 96), y: Math.round(tavY + 58) },
              facing: 'up',
            });
          });
        };
        if (
          gameStore.isLlewPartyActive() &&
          gameStore.seenStoryBeats.has('llew_story_saltport_brawl_active_lock') &&
          !gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won')
        ) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'The Salted Anchor • Garrick\'s Crew Still Holds the Tavern!',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              'Loud jeers and crashing mugs echo from behind the oak doors—Captain Brinehook Garrick and his cutthroats still have The Salted Anchor locked down, keeping the tavern keeper and patrons cowering inside.\n\n' +
              'Orion rolls his shoulders and cracks his knuckles: "Ready for round two, brothers? No slippery floorboards this time—I\'m tossing Garrick clear into the harbor!"',
            actions: [
              {
                label: '👊 Re-Enter & Start Orion Tavern Brawl!',
                primary: true,
                onClick: () => {
                  if (this.transitioning) return;
                  this.transitioning = true;
                  audioManager.playSfx('ward');
                  gameEvents.emit('ui:close-dialogue');
                  this.cameras.main.fadeOut(220, 14, 10, 8);
                  this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.start('TavernBrawlScene', {
                      returnPos: { x: Math.round(tavX + 96), y: Math.round(tavY + 58) },
                    });
                  });
                },
              },
              { label: 'Not Yet', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
          return;
        }
        if (
          gameStore.isLlewPartyActive() &&
          !gameStore.seenStoryBeats.has('llew_story_courier_callum_met')
        ) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton Llew • Check the Coastal Road First',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'Pemberton pauses with one gloved hand on the brass door-latch, glancing back north along the coastal road.\n\n' +
              '"Hold a moment, brothers—we still haven\'t met up with **Davin**, my courier. He was supposed to ride north from the coast with the artifact dispatch. Let us check the northern coastal road for him before we stir up trouble in this tavern."',
            actions: [
              {
                label: 'Head Back to Find Davin',
                primary: true,
                onClick: () => gameEvents.emit('ui:close-dialogue'),
              },
            ],
          } as DialoguePayload);
          return;
        }
        if (
          gameStore.isLlewPartyActive() &&
          !gameStore.seenStoryBeats.has('llew_story_salted_anchor_first_entry_seen')
        ) {
          this.openSaltedAnchorArrivalDialogue(enterSaltedAnchor);
          return;
        }
        enterSaltedAnchor();
      },
    });

    // 3. Expanded varied coastal harbor houses (scaled to match the tavern & cottage proportions)
    const cottages: Array<{ x: number; y: number; scale: number; flip: boolean; tex: string; halfW: number; height: number; blockR: number }> = [
      { x: hx + 340, y: hy - 185, scale: 1.10, flip: false, tex: 'props_harbor_house_stone', halfW: 200, height: 355, blockR: 136 },
      { x: hx + 720, y: hy + 65, scale: 1.14, flip: true, tex: 'props_harbor_house_timber', halfW: 205, height: 350, blockR: 136 },
      { x: hx - 730, y: hy + 235, scale: 1.14, flip: false, tex: 'props_harbor_house_timber', halfW: 205, height: 350, blockR: 136 },
      { x: hx + 585, y: hy + 425, scale: 0.98, flip: true, tex: 'props_harbor_cottage', halfW: 185, height: 320, blockR: 128 },
    ];
    for (const cot of cottages) {
      const texKey = this.textures.exists(cot.tex) ? cot.tex : 'props_harbor_cottage';
      if (this.textures.exists(texKey)) {
        const img = this.add
          .image(cot.x, cot.y, texKey)
          .setOrigin(0.5, 0.92)
          .setScale(cot.scale)
          .setFlipX(cot.flip)
          .setDepth(cot.y);
        this.harborBuildings.push({ sprite: img, baseX: cot.x, baseY: cot.y, halfW: cot.halfW, height: cot.height });
        this.addWarmFlameGlow(cot.x, cot.y - 96, 46, cot.y + 1, 0.72);
        this.blockers.push({ x: cot.x, y: cot.y - 96, r: cot.blockR });
      }
    }

    // 4. Small wooden boats floating gently offshore in the turquoise harbor shallows
    const shoreAtHarbor = getSouthernCoastShorelineY(hx);
    const rightDockX = hx + 335;

    const harborWaterBoats = [
      { x: hx - 160, y: getSouthernCoastShorelineY(hx - 160) + 96, scale: 0.44, flip: false, phase: 0 },
      { x: hx + 82, y: getSouthernCoastShorelineY(hx + 82) + 128, scale: 0.38, flip: true, phase: 1.4 },
      { x: rightDockX + 18, y: getSouthernCoastShorelineY(rightDockX + 18) + 102, scale: 0.44, flip: true, phase: 2.5 },
    ];
    for (const hb of harborWaterBoats) {
      if (this.textures.exists('props_weathered_fishing_boat')) {
        const ripple = this.add
          .ellipse(hb.x, hb.y + 12, 165 * hb.scale / 0.44, 48 * hb.scale / 0.44, 0xdff2f6, 0.22)
          .setStrokeStyle(2, 0xe8f8fc, 0.38)
          .setDepth(-86);
        const boatImg = this.add
          .image(hb.x, hb.y, 'props_weathered_fishing_boat')
          .setOrigin(0.5, 0.72)
          .setScale(hb.scale)
          .setFlipX(hb.flip)
          .setDepth(-84);
        this.tweens.add({
          targets: boatImg,
          y: hb.y + 4,
          angle: hb.flip ? -1.4 : 1.4,
          duration: 2400 + hb.phase * 220,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: ripple,
          scaleX: 1.07,
          alpha: 0.14,
          duration: 2400 + hb.phase * 220,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // 4a. Cozy hand-drawn watercolor fishing dock props (drying net racks, salted-fish barrels, wicker catch baskets)
    const placeFishingDecor = (dx: number, dy: number, kind: 'barrels' | 'rack' | 'baskets', flip = false) => {
      const texKey =
        kind === 'rack'
          ? 'props_harbor_net_rack'
          : kind === 'barrels'
            ? 'props_harbor_fish_barrels'
            : 'props_harbor_fish_baskets';
      const propScale = kind === 'rack' ? 0.30 : 0.26;
      this.add
        .image(dx, dy + 4, 'ground_shadow')
        .setScale(kind === 'rack' ? 1.12 : 0.92, 0.52)
        .setAlpha(0.28)
        .setDepth(dy - 2);
      if (this.textures.exists(texKey)) {
        this.add
          .image(dx, dy + 4, texKey)
          .setOrigin(0.5, 0.92)
          .setScale(propScale)
          .setFlipX(flip)
          .setDepth(dy);
      }
      this.blockers.push({ x: dx, y: dy - 4, r: kind === 'rack' ? 34 : 26 });
    };
    placeFishingDecor(hx - 235, shoreAtHarbor - 88, 'rack', false);
    placeFishingDecor(hx - 48, shoreAtHarbor - 78, 'barrels', false);
    placeFishingDecor(hx + 72, shoreAtHarbor - 86, 'baskets', false);
    placeFishingDecor(hx + 235, shoreAtHarbor - 76, 'barrels', true);
    placeFishingDecor(hx + 430, shoreAtHarbor - 96, 'rack', true);
    placeFishingDecor(hx - 210, shoreAtHarbor - 155, 'baskets', true);

    // Harbor lantern posts along the expanded quay with warm flickering flame glow
    for (const lp of [
      { x: hx - 120, y: hy + 240 },
      { x: hx + 250, y: hy + 210 },
      { x: hx + 65, y: shoreAtHarbor - 220 },
    ]) {
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(lp.x, lp.y, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.34).setDepth(lp.y);
        this.addWarmFlameGlow(lp.x, lp.y - 86, 44, lp.y + 1, 1.0);
        this.blockers.push({ x: lp.x, y: lp.y - 4, r: 18 });
      }
    }

    // 4b. Outdoor Harbor Alchemy Workbench tucked neatly with its back against the stone house wall above Saltport's cobblestone square
    const harborAlchX = hx + 226;
    const harborAlchY = hy - 152;
    if (this.textures.exists('props_alchemy_workbench')) {
      this.add.image(harborAlchX, harborAlchY + 4, 'ground_shadow').setScale(1.25, 0.68).setAlpha(0.32).setDepth(harborAlchY - 4);
      this.add
        .image(harborAlchX, harborAlchY, 'props_alchemy_workbench')
        .setOrigin(0.5, 0.92)
        .setScale(0.42)
        .setFlipX(true)
        .setDepth(harborAlchY + 4);
      this.addWarmFlameGlow(harborAlchX - 12, harborAlchY - 58, 36, harborAlchY + 6, 0.85);
      this.add
        .text(harborAlchX, harborAlchY - 122, '⚗ Harbor Alchemy Bench', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '12px',
          color: '#ffe8b8',
          backgroundColor: 'rgba(30, 20, 12, 0.84)',
          padding: { x: 7, y: 3 },
          stroke: '#120a05',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setDepth(harborAlchY + 14);
      this.blockers.push({ x: harborAlchX, y: harborAlchY - 8, r: 42 });
      this.interactives.push({
        id: 'saltport_alchemy_workbench',
        x: harborAlchX,
        y: harborAlchY + 34,
        radius: 112,
        label: gameStore.isLlewPartyActive()
          ? 'Use Saltport Alchemy Workbench (Hawke)'
          : 'Use Saltport Alchemy Workbench (Path)',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:open-alchemy-workbench');
        },
      });
    }

    // 5. Stationary Harbor Townsfolk, Bosun-Instructor Callum (Hunter Trainer) & Tavern Card Dealer (shelter indoors in Crimson Dusk!)
    const harborNpcs: Array<{
      id: string;
      name: string;
      role: string;
      x: number;
      y: number;
      tex: string;
      scale: number;
      flip?: boolean;
      portrait: 'harbor_master' | 'harbor_sailor' | 'harbor_woman' | 'harbor_carys' | 'harbor_pirate_captain' | 'harbor_pirate_mate' | 'trainer_callum';
      voice: 'sailor' | 'woman' | 'pirate_captain' | 'pirate_mate' | 'trainer_callum';
      bodyBrent: string;
      bodyLlew: string;
      launchCardGame?: boolean;
      launchHunterTrainer?: boolean;
    }> = [
      {
        id: 'harbor_master',
        name: 'Harbor Master Owen',
        role: 'Saltport Quay',
        x: hx + 75,
        y: hy + 285,
        tex: this.textures.exists('npc_harbor_master') ? 'npc_harbor_master' : 'npc_villager_man',
        scale: 0.228,
        portrait: 'harbor_master',
        voice: 'sailor',
        bodyBrent:
          '"Welcome to Saltport Harbor! Don\'t mind the gulls or the salt-spray—best safe anchorage along the whole southern peninsula."\n\n' +
          '"Our boats haven\'t dared sail past the western cliff stronghold since that violet ward lit up. If you folks mean to unseal those gates, you\'ve got the whole harbor\'s blessing!"',
        bodyLlew: gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won')
          ? '"Bless House Llew—and bless that powerhouse brother of yours!" Owen beams, tipping his harbor cap. "You sent Captain Garrick and every last pirate running for the tide! Saltport Harbor owes the three of you more than coin can ever repay!"'
          : gameStore.seenStoryBeats.has('llew_story_saltport_brawl_active_lock')
            ? '"Ah... I saw your brother come flying out of The Salted Anchor, my lords," Owen sighs heavily, shaking his head. "Those pirates are still swaggering up and down my quay and harassing the dockhands. We were really hoping House Llew could send \'em packing..."'
            : '"Thank the tides—House Llew\'s crest! Keep your heads on a swivel, young lords..." Owen lowers his voice, eyeing the swaggering cutthroats along the quay.\n\n' +
              '"That brute Captain Brinehook Garrick marched his crew off the docks this morning and took over The Salted Anchor! Half my dockhands are terrified to leave their cottages with all the ruckus they\'re causing!"',
      },
      {
        id: 'harbor_trainer_callum',
        name: 'Bosun-Instructor Callum',
        role: 'Coastal Hunter Trainer',
        x: hx - 20,
        y: hy - 145,
        tex: this.textures.exists('trainer_gareth') ? 'trainer_gareth' : 'npc_hunter_rowan',
        scale: 0.232,
        flip: true,
        portrait: 'trainer_callum',
        voice: 'trainer_callum',
        bodyBrent: '',
        bodyLlew: '',
        launchHunterTrainer: true,
      },
    ];

    for (const npc of harborNpcs) {
      if (this.textures.exists(npc.tex)) {
        const sh = this.add.image(npc.x, npc.y - 2, 'ground_shadow').setScale(0.74, 0.5).setDepth(npc.y - 2);
        const sp = this.add
          .sprite(npc.x, npc.y, npc.tex)
          .setOrigin(0.5, 1)
          .setScale(npc.scale)
          .setFlipX(Boolean(npc.flip))
          .setDepth(npc.y);
        this.harborOutdoorObjects.push(sh, sp);
      }
      this.harborShelterInteractiveIds.add(npc.id);
      this.interactives.push({
        id: npc.id,
        x: npc.x,
        y: npc.y + 18,
        radius: 108,
        label: npc.launchHunterTrainer
          ? `Train Skills with ${npc.name} (${npc.role})`
          : `Speak with ${npc.name} (${npc.role})`,
        onInteract: () => {
          if (gameStore.crimsonDuskActive) return;
          audioManager.playSfx('click');
          audioManager.playHarborVoice(npc.voice);
          if (npc.launchHunterTrainer) {
            this.openCoastalHunterTrainerDialogue();
            return;
          }
          const isLlew = gameStore.isLlewPartyActive();
          if (npc.id === 'harbor_master' && isLlew && gameStore.isPembertonAbsent()) {
            const alreadyConfirmed = gameStore.seenStoryBeats.has('llew_owen_stronghold_confirmed');
            if (!alreadyConfirmed) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Orion & Hawke • Asking About Gray',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Orion and Hawke hurry up to the quay—visibly shaken, only the two of them where three brothers stood before. Orion leans in low and describes Graham Greaves: a pale-eyed nobleman in a dark tailored coat who steps through silver-violet light and commands arcane barriers.\n\n' +
                  'Hawke adds tightly: "He told us he\'s holding our brother and mother in his stronghold, and we think it\'s somewhere along this coast. Have any of your sailors or dockhands seen a man like that?"',
                actions: [
                  {
                    label: 'Hear Harbor Master Owen',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameStore.seenStoryBeats.add('llew_owen_stronghold_confirmed');
                      gameStore.emitHudUpdate();
                      void gameStore.saveNow();
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Harbor Master Owen • Saltport Quay',
                        portrait: 'harbor_master',
                        speakerTone: 'brent',
                        body:
                          'Owen\'s warm smile fades into a grave frown as he glances past their shoulders, noticing their eldest brother is missing—though he has the grace not to pry.\n\n' +
                          '"Aye, young lords... that description matches the stranger to the letter. Half my fishers and net-menders have spotted a quiet, pale-eyed fellow walking the beaches near a **strange, heavily warded cliffside structure** along the coast. Nobody from Saltport has ever been able to get past the glowing barrier across its gates—folks steer clear of the place."\n\n' +
                          'Owen points firmly toward the coastal headland: "Follow the cliffside path out from the harbor and you can\'t miss it. Whatever he\'s taken from House Llew... bring your brother home safe."',
                        actions: [
                          {
                            label: "Head to Gray's Seaward Stronghold",
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:close-dialogue');
                              if (gameStore.hasCompletedBStory()) {
                                if (this.transitioning) return;
                                this.transitioning = true;
                                this.dialogueOpen = true;
                                this.cameras.main.fadeOut(550, 0, 0, 0);
                                this.cameras.main.once(
                                  Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                                  () => {
                                    if (!this.scene.isActive('SouthernCoastScene')) return;
                                    const vw = this.scale.width || 1280;
                                    const vh = this.scale.height || 720;
                                    const blackout = this.add
                                      .rectangle(vw * 0.5, vh * 0.5, vw + 120, vh + 120, 0x000000, 1)
                                      .setOrigin(0.5)
                                      .setScrollFactor(0)
                                      .setDepth(50000);
                                    gameEvents.emit('ui:show-meanwhile-card', {
                                      heading: 'Currently',
                                      subtitle: "Outside Gray's Seaward Stronghold",
                                      portraits: ['brent', 'path', 'hawke', 'orion'],
                                      body:
                                        'Outside the cliffs of Gray\'s Seaward Stronghold, Brent, Path, Hawke, and Orion have shared everything they\'ve learned—from the cellar escape and the Memory Plague to Pemberton\'s capture and Nick\'s lone parley behind the gates.\n\n' +
                                        'With everyone on the same page at last, the four of them stand ready to make a plan.',
                                      buttonLabel: 'Continue',
                                      onComplete: () => {
                                        if (blackout.active) blackout.destroy();
                                        if (!this.scene.isActive('SouthernCoastScene')) return;
                                        gameStore.startMergedStory();
                                        this.scene.restart({
                                          spawnPos: {
                                            x: SOUTHERN_COAST_QUEST_COORDS.grayStronghold.x + 860,
                                            y: SOUTHERN_COAST_QUEST_COORDS.grayStronghold.y - 155,
                                          },
                                          facing: 'right',
                                          mStoryStartCutscene: true,
                                        });
                                      },
                                    });
                                  }
                                );
                                return;
                              }
                              gameEvents.emit('ui:show-toast', "Quest Updated: Head to Gray's Seaward Stronghold!");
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
              speaker: 'Harbor Master Owen • Saltport Quay',
              portrait: 'harbor_master',
              speakerTone: 'brent',
              body:
                '"Keep your wits about you up on those sea-cliffs, young lords," Owen says quietly, resting a hand on the harbor railing. "My fishers saw that pale-eyed stranger near the warded stronghold gates—nobody\'s been able to crack that barrier yet. Bring your brother home safe."',
              actions: [{ label: 'Thank Owen', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${npc.name} • ${npc.role}`,
            portrait: npc.portrait,
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew ? npc.bodyLlew : npc.bodyBrent,
            actions: npc.launchCardGame
              ? [
                  {
                    label: '⚓ Play Tide-Draw 21',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      openHarborCardGame();
                    },
                  },
                  { label: 'Maybe Later', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ]
              : [{ label: 'Farewell', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // 6. Wandering Saltport Harbor Townsfolk & Pirates (directional walking animations, portraits, voiced greetings, shelter in Crimson Dusk!)
    const llewBrawlWon = gameStore.isLlewPartyActive() && gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won');
    const llewBrawlLocked =
      gameStore.isLlewPartyActive() &&
      gameStore.seenStoryBeats.has('llew_story_saltport_brawl_active_lock') &&
      !llewBrawlWon;
    const wandererSpecs: Array<{
      id: string;
      name: string;
      role: string;
      sheetKey: string;
      scale: number;
      portrait:
        | 'harbor_sailor'
        | 'harbor_woman'
        | 'harbor_carys'
        | 'harbor_pirate_captain'
        | 'harbor_pirate_mate'
        | 'pirate_ned'
        | 'pirate_mags';
      portraitSrc?: string;
      voice: 'sailor' | 'woman' | 'pirate_captain' | 'pirate_mate' | 'pirate_lady';
      startX: number;
      startY: number;
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      speed: number;
      bodyBrent: string;
      bodyLlew: string;
      isPirate?: boolean;
      pickpocketDifficulty?: 1 | 2 | 3;
      pickpocketCoin?: number;
      pickpocketPotions?: number;
    }> = [
      {
        id: 'harbor_wander_sailor',
        name: 'Dockhand Emrys',
        role: 'Saltport Quay',
        sheetKey: 'harbor_townsfolk_sailor_sheet',
        scale: 0.45,
        portrait: 'harbor_sailor',
        voice: 'sailor',
        startX: hx - 60,
        startY: hy + 135,
        minX: hx - 260,
        maxX: hx + 220,
        minY: hy + 40,
        maxY: hy + 340,
        speed: 48,
        bodyBrent:
          '"Fair winds to ye! Just coiling mooring lines before the afternoon swell rolls in. If you\'re heading west toward the sea-cliff stronghold, follow the new cobblestone lane right off the main road—saves your boots from the gorse!"',
        bodyLlew: llewBrawlWon
          ? '"Three cheers for House Llew!" grins Emrys, tossing a coil of rope neatly onto the bollard. "Not a single pirate left on the quay—we can finally unload the fishing boats in peace! Thank you, young lords!"'
          : llewBrawlLocked
            ? '"Heard the ruckus at The Salted Anchor didn\'t go so well, sirs..." Emrys sighs, eyeing the dock. "Those sea-dogs are still swaggering around and knocking over our crates. Hope you give \'em another go soon."'
            : '"Keep clear of the docks if you value your purses, young lords..." Emrys glances nervously over his shoulder. "Those pirates have been kicking over fish crates and shouting down every sailor on the quay since Captain Garrick rolled into The Salted Anchor. We\'re all on edge!"',
      },
      {
        id: 'harbor_wander_woman',
        name: 'Mair the Fishwife',
        role: 'Saltport Market',
        sheetKey: 'harbor_townsfolk_woman_sheet',
        scale: 0.45,
        portrait: 'harbor_woman',
        voice: 'woman',
        startX: hx + 160,
        startY: hy + 95,
        minX: hx - 260,
        maxX: hx + 460,
        minY: hy - 60,
        maxY: hy + 340,
        speed: 46,
        bodyBrent:
          '"Fresh mackerel, cockles, and sea-samphire straight off the morning boats! Your quiet friend in the green cloak looks like he knows good herbs when he smells them—tell him to try the chowder at The Salted Anchor!"',
        bodyLlew: llewBrawlWon
          ? '"Oh, bless your brave hearts!" Mair beams, holding up a basket of fresh mackerel. "Watching those bullies flee down the jetty was the finest sight all year! My market stall is open again thanks to House Llew!"'
          : llewBrawlLocked
            ? '"Oh dear... those rotten pirates are still laughing and stealing off the market stalls," Mair sighs disappointedly. "I was hoping noblemen like you would chase Captain Garrick out of town for good."'
            : '"Oh, thank goodness—proper noblemen!" Mair clutches her market basket tightly, her voice trembling. "Those rotten pirates stole half my morning catch and laughed in my face! Everyone\'s terrified to open their stalls while that loud crew is tearing through Saltport!"',
      },
      {
        id: 'harbor_netmender',
        name: 'Carys the Net-Mender',
        role: 'Cottage Row',
        sheetKey: 'harbor_carys_sheet',
        scale: 0.212,
        portrait: 'harbor_carys',
        voice: 'woman',
        startX: hx + 335,
        startY: hy + 115,
        minX: hx + 110,
        maxX: hx + 485,
        minY: hy + 15,
        maxY: hy + 295,
        speed: 40,
        bodyBrent:
          '"You\'ve brought a gentle healer with you—and horses, too! There\'s a coastal milemarker just west of the square so your green-cloaked friend can weave a swift way-step back up the peninsula whenever you need."',
        bodyLlew: llewBrawlWon
          ? '"I\'ve thrown my cottage shutters wide open again!" smiles Carys warmly. "The whole lane is quiet and safe now that you drove Garrick\'s crew out of Saltport. Thank you from all of us, young lords!"'
          : llewBrawlLocked
            ? '"Still keeping my shutters latched, sirs..." Carys murmurs with a disappointed frown. "Garrick\'s pirates are still strutting past the cottages and jeering at everyone. Please don\'t give up on us!"'
            : '"I\'ve bolted my cottage shutters twice today, sirs," Carys whispers anxiously. "With all those armed freebooters strutting through the streets and roaring outside The Salted Anchor, none of us feel safe walking down to the pier anymore!"',
      },
      {
        id: 'harbor_wander_pirate_captain',
        name: 'Quartermaster Brinebeard',
        role: 'Freebooter on Shore Leave',
        sheetKey: 'harbor_pirate_captain_sheet',
        scale: 0.232,
        portrait: 'harbor_pirate_captain',
        portraitSrc: 'assets/sprites/portrait_harbor_pirate_captain.jpg',
        voice: 'pirate_captain',
        startX: hx - 220,
        startY: hy + 310,
        minX: hx - 440,
        maxX: hx + 90,
        minY: hy + 180,
        maxY: shoreAtHarbor - 210,
        speed: 46,
        bodyBrent:
          '"Har! Easy now, red-coat—keep that rapier sheathed! Me and me crew are strictly on shore leave in Saltport. Though if you\'re hunting treasure along the headlands, whisper has it old ghost-galleons still wash up near the western coves!"',
        bodyLlew:
          '"Har! Well blow me down—three silk-collared lords swaggering onto Captain Garrick\'s pier! Watch where you step, pretty boys, or we\'ll lighten your coin purses for ye!"',
        isPirate: true,
        pickpocketDifficulty: 2,
        pickpocketCoin: 95,
        pickpocketPotions: 1,
      },
      {
        id: 'harbor_wander_pirate_mate',
        name: 'Red-Mae the Deck-Mate',
        role: 'Freebooter Scout',
        sheetKey: 'harbor_pirate_mate_sheet',
        scale: 0.235,
        portrait: 'harbor_pirate_mate',
        portraitSrc: 'assets/sprites/portrait_harbor_pirate_mate.jpg',
        voice: 'pirate_mate',
        startX: hx + 110,
        startY: shoreAtHarbor - 290,
        minX: hx - 180,
        maxX: hx + 360,
        minY: hy + 240,
        maxY: shoreAtHarbor - 170,
        speed: 56,
        bodyBrent:
          '"Hah! Fresh faces on the quay! Saw you riding down the peninsula—if you\'re after those glowing runic waystones, watch your footing on the wet shingle. And come play a round of Tide-Draw 21 inside The Salted Anchor when you\'ve got coin to spare!"',
        bodyLlew:
          '"Hah! Look at those dainty rapiers—come to play hero for the fishwives? Captain Garrick\'s inside The Salted Anchor right now if you\'ve got the nerve to face a real sea-dog!"',
        isPirate: true,
        pickpocketDifficulty: 2,
        pickpocketCoin: 88,
        pickpocketPotions: 1,
      },
    ];

    // During L Story (until Garrick is defeated in the Tavern Brawl), populate the Saltport Harbor streets with plenty of Garrick's rowdy pirates!
    if (gameStore.isLlewPartyActive() && !llewBrawlWon) {
      wandererSpecs.push(
        {
          id: 'harbor_llew_pirate_ned',
          name: 'Barnacle Ned',
          role: 'Garrick\'s Cutthroat',
          sheetKey: 'npc_pirate_ned_sheet',
          scale: 0.222,
          portrait: 'pirate_ned',
          portraitSrc: 'assets/sprites/portrait_pirate_ned.png',
          voice: 'pirate_mate',
          startX: hx - 350,
          startY: hy + 155,
          minX: hx - 540,
          maxX: hx - 120,
          minY: hy + 40,
          maxY: hy + 320,
          speed: 54,
          bodyBrent: '',
          bodyLlew:
            '"Har! Move along, fancy-boots! Captain Garrick says Saltport\'s drinks are on the house tonight—and anyone who squawks gets tossed off the jetty!"',
          isPirate: true,
          pickpocketDifficulty: 1,
          pickpocketCoin: 72,
          pickpocketPotions: 1,
        },
        {
          id: 'harbor_llew_pirate_mags',
          name: 'Riptide Mags',
          role: 'Garrick\'s Bosun',
          sheetKey: 'npc_pirate_mags_sheet',
          scale: 0.218,
          portrait: 'pirate_mags',
          portraitSrc: 'assets/sprites/portrait_pirate_mags.png',
          voice: 'pirate_lady',
          startX: hx + 275,
          startY: hy + 235,
          minX: hx + 70,
          maxX: hx + 510,
          minY: hy + 90,
          maxY: hy + 380,
          speed: 52,
          bodyBrent: '',
          bodyLlew:
            '"Heh—three noble brothers marching into a pirate-run port? Careful you don\'t trip over your own capes, boys. Garrick\'s inside The Salted Anchor waiting for a laugh."',
          isPirate: true,
          pickpocketDifficulty: 2,
          pickpocketCoin: 105,
          pickpocketPotions: 1,
        },
        {
          id: 'harbor_llew_pirate_salty_jack',
          name: 'Salty Jack',
          role: 'Harbor Ruffian',
          sheetKey: 'npc_pirate_ned_sheet',
          scale: 0.218,
          portrait: 'pirate_ned',
          portraitSrc: 'assets/sprites/portrait_pirate_ned.png',
          voice: 'pirate_captain',
          startX: hx - 45,
          startY: hy - 35,
          minX: hx - 280,
          maxX: hx + 220,
          minY: hy - 140,
          maxY: hy + 95,
          speed: 48,
          bodyBrent: '',
          bodyLlew:
            '"Oi! Watch the boots, lordling! We\'re collecting \'dockside tax\' for Captain Brinehook Garrick—so unless you wanna trade blows with half a ship\'s crew, keep walking!"',
          isPirate: true,
          pickpocketDifficulty: 1,
          pickpocketCoin: 68,
        },
        {
          id: 'harbor_llew_pirate_babs',
          name: 'Bilgewater Babs',
          role: 'Corsair Lookout',
          sheetKey: 'npc_pirate_mags_sheet',
          scale: 0.216,
          portrait: 'pirate_mags',
          portraitSrc: 'assets/sprites/portrait_pirate_mags.png',
          voice: 'pirate_lady',
          startX: hx - 460,
          startY: hy + 365,
          minX: hx - 640,
          maxX: hx - 210,
          minY: hy + 240,
          maxY: shoreAtHarbor - 190,
          speed: 50,
          bodyBrent: '',
          bodyLlew:
            '"Look at these pretty manor boys trying to look fierce! Go on into The Salted Anchor if you\'re hunting Captain Garrick—he loves snapping shiny little toothpicks!"',
          isPirate: true,
          pickpocketDifficulty: 2,
          pickpocketCoin: 96,
          pickpocketPotions: 1,
        }
      );
    }

    for (const w of wandererSpecs) {
      // Once Orion wins the Tavern Brawl in L Story, ALL pirate NPCs retreat from Saltport Harbor!
      if (llewBrawlWon && w.isPirate) continue;
      const initTexKey =
        w.sheetKey === 'harbor_pirate_mate_sheet' && this.textures.exists('harbor_redmae_walk_down')
          ? 'harbor_redmae_walk_down'
          : w.sheetKey === 'harbor_pirate_captain_sheet' && this.textures.exists('harbor_brinebeard_walk_down')
            ? 'harbor_brinebeard_walk_down'
            : w.sheetKey === 'harbor_carys_sheet' && this.textures.exists('harbor_carys_walk_down')
              ? 'harbor_carys_walk_down'
              : w.sheetKey === 'harbor_townsfolk_sailor_sheet' && this.textures.exists('harbor_emrys_walk_down')
                ? 'harbor_emrys_walk_down'
                : w.sheetKey === 'harbor_townsfolk_woman_sheet' && this.textures.exists('harbor_mair_walk_down')
                  ? 'harbor_mair_walk_down'
                  : w.sheetKey === 'npc_pirate_ned_sheet' && this.textures.exists('harbor_ned_walk_down')
                  ? 'harbor_ned_walk_down'
                  : w.sheetKey === 'npc_pirate_mags_sheet' && this.textures.exists('harbor_mags_walk_down')
                    ? 'harbor_mags_walk_down'
                    : w.sheetKey;
      if (!this.textures.exists(initTexKey)) continue;
      const sh = this.add.image(w.startX, w.startY - 2, 'ground_shadow').setScale(0.84, 0.56).setDepth(w.startY - 2);
      const sp = this.add
        .sprite(w.startX, w.startY, initTexKey, 0)
        .setOrigin(0.5, 0.96)
        .setScale(w.scale)
        .setDepth(w.startY);
      this.harborOutdoorObjects.push(sh, sp);
      this.harborShelterInteractiveIds.add(w.id);

      const inter: CoastInteractive = {
        id: w.id,
        x: w.startX,
        y: w.startY + 12,
        radius: 96,
        label: `Speak with ${w.name} (${w.role})`,
        onInteract: () => {
          if (gameStore.crimsonDuskActive) return;
          audioManager.playSfx('click');
          audioManager.playHarborVoice(w.voice);
          const isLlew = gameStore.isLlewPartyActive();
          const actions: Array<{ label: string; primary?: boolean; onClick: () => void }> = [];
          // Enable Hawke's pickpocket mini-game ONLY on pirates during L Story (never on common townsfolk!)
          if (isLlew && w.isPirate) {
            const alreadyPicked = gameStore.seenStoryBeats.has(`llew_pickpocket_${w.id}`);
            actions.push({
              label: alreadyPicked ? '✦ Hawke: Pockets Already Empty' : `✦ Hawke: Pickpocket ${w.name}!`,
              primary: !alreadyPicked,
              onClick: () => {
                gameEvents.emit('ui:close-dialogue');
                openHawkePickpocketMiniGame({
                  id: w.id,
                  name: w.name,
                  role: w.role,
                  portraitSrc: w.portraitSrc ?? 'assets/sprites/portrait_pirate_ned.png',
                  difficulty: w.pickpocketDifficulty ?? 1,
                  coinReward: w.pickpocketCoin ?? 75,
                  potions: w.pickpocketPotions,
                  successQuote: `Hawke grins as he lifts ${w.name}'s stolen coin pouch clean off their belt: "Easy pickings—consider it returned to the townsfolk!"`,
                  caughtQuote: `${w.name} whips around with a snarl: "Oi!! Keep your nimble little paws off my belt, whelp!"`,
                });
              },
            });
          }
          actions.push({
            label: isLlew && w.isPirate ? 'Step Back' : 'Fair Winds',
            primary: !(isLlew && w.isPirate),
            onClick: () => gameEvents.emit('ui:close-dialogue'),
          });
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${w.name} • ${w.role}`,
            portrait: w.portrait,
            speakerTone: isLlew && w.isPirate ? 'neutral' : isLlew ? 'llew' : 'brent',
            body: isLlew ? w.bodyLlew : w.bodyBrent,
            actions,
          } as DialoguePayload);
        },
      };
      this.interactives.push(inter);
      this.harborWanderers.push({
        id: w.id,
        sprite: sp,
        shadow: sh,
        sheetKey: w.sheetKey,
        facing: 'down',
        targetX: w.startX,
        targetY: w.startY,
        waitTimer: 0.6 + this.hash(w.startX * 0.17) * 2.2,
        speed: w.speed,
        minX: w.minX,
        maxX: w.maxX,
        minY: w.minY,
        maxY: w.maxY,
        interactive: inter,
      });
    }

    // Apply initial Crimson Dusk shelter state for Saltport Harbor outdoor NPCs
    const duskNow = gameStore.crimsonDuskActive;
    for (const obj of this.harborOutdoorObjects) {
      if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Image).setVisible === 'function') {
        (obj as Phaser.GameObjects.Image).setVisible(!duskNow);
      }
    }
  }

  private buildPerimeterAndNorthGate(): void {
    const hasFenceH = this.textures.exists('props_starting_fence_h');
    const fenceGfx = hasFenceH ? null : this.add.graphics().setDepth(NORTH_GATE_Y);
    const fenceThickness = 42;
    const step = 190;

    const placeNorthFenceRun = (x1: number, x2: number) => {
      const span = x2 - x1;
      if (span <= 24) return;
      const count = Math.max(1, Math.ceil(span / step));
      const segW = span / count;
      for (let i = 0; i < count; i++) {
        const cx = x1 + (i + 0.5) * segW;
        if (hasFenceH) {
          this.add
            .image(cx, NORTH_GATE_Y, 'props_starting_fence_h')
            .setOrigin(0.5, 0.5)
            .setDisplaySize(segW + 14, fenceThickness)
            .setDepth(NORTH_GATE_Y);
        } else if (fenceGfx) {
          fenceGfx.lineStyle(8, 0x4d3522, 0.95);
          fenceGfx.beginPath();
          fenceGfx.moveTo(x1 + i * segW, NORTH_GATE_Y);
          fenceGfx.lineTo(x1 + (i + 1) * segW, NORTH_GATE_Y);
          fenceGfx.strokePath();
        }
      }
    };

    // Stop cleanly at the dry shoreline on both west & east ends (never running into the ocean) and leave the road passage open
    const northB = getSouthernCoastBoundsAtY(NORTH_GATE_Y);
    const westShoreStop = northB.minX + 55;
    const eastShoreStop = northB.maxX - 55;
    placeNorthFenceRun(westShoreStop, NORTH_GATE_X - NORTH_GATE_HALF_W);
    placeNorthFenceRun(NORTH_GATE_X + NORTH_GATE_HALF_W, eastShoreStop);

    // West & east ocean-bordered edges remain open sandy beaches (water collision via getSouthernCoastBoundsAtY keeps the party out of the sea)

    // North Gate lanterns & signpost back to Southern Road
    for (const px of [NORTH_GATE_X - NORTH_GATE_HALF_W - 14, NORTH_GATE_X + NORTH_GATE_HALF_W + 14]) {
      if (this.textures.exists('props_road_lantern')) {
        this.add.image(px, NORTH_GATE_Y + 8, 'props_road_lantern').setOrigin(0.5, 0.94).setScale(0.32).setDepth(NORTH_GATE_Y + 8);
        this.addWarmFlameGlow(px, NORTH_GATE_Y - 72, 36, NORTH_GATE_Y + 9, 0.9);
        this.blockers.push({ x: px, y: NORTH_GATE_Y + 2, r: 22 });
      }
    }
    if (this.textures.exists('props_road_signpost')) {
      this.add.image(NORTH_GATE_X + 172, NORTH_GATE_Y + 68, 'props_road_signpost').setOrigin(0.5, 0.94).setScale(0.32).setDepth(NORTH_GATE_Y + 68);
    }
    this.interactives.push({
      id: 'coast_gate_return_north',
      x: NORTH_GATE_X,
      y: NORTH_GATE_Y + 55,
      radius: 138,
      label: 'Return North to the Southern Road',
      onInteract: () => this.returnToSouthernRoad(),
    });
  }

  private buildFastTravelMilemarkers(): void {
    for (const spot of SOUTHERN_COAST_FAST_TRAVEL_SPOTS) {
      if (this.textures.exists('props_milestone')) {
        this.add.image(spot.x, spot.y - 2, 'ground_shadow').setScale(0.84, 0.52).setAlpha(0.3).setDepth(spot.y - 3);
        this.add.image(spot.x, spot.y, 'props_milestone').setOrigin(0.5, 0.94).setScale(0.33).setDepth(spot.y);
      } else {
        this.add.rectangle(spot.x, spot.y - 24, 28, 54, 0xb8ad97).setStrokeStyle(2, 0x3b2c1d).setDepth(spot.y);
      }
      const unlocked = gameStore.visitedLocations.has(spot.id);
      const glow: Phaser.GameObjects.Image | Phaser.GameObjects.Arc = this.textures.exists('soft_glow')
        ? this.add
            .image(spot.x, spot.y - 46, 'soft_glow')
            .setTint(unlocked ? 0xffdf8c : 0x9ec0d8)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(86, 86)
            .setAlpha(unlocked ? 0.42 : 0.22)
            .setDepth(spot.y + 1)
        : this.add
            .circle(spot.x, spot.y - 48, 22, unlocked ? 0xffe08a : 0x9ab0c4, unlocked ? 0.22 : 0.12)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(spot.y + 1);
      this.tweens.add({
        targets: glow,
        alpha: { from: unlocked ? 0.28 : 0.14, to: unlocked ? 0.54 : 0.28 },
        scaleX: { from: glow.scaleX * 0.92, to: glow.scaleX * 1.08 },
        scaleY: { from: glow.scaleY * 0.92, to: glow.scaleY * 1.08 },
        duration: 1950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.fastTravelMarkers.push({ id: spot.id, label: spot.label, x: spot.x, y: spot.y, glow });
      this.blockers.push({ x: spot.x, y: spot.y - 6, r: 22 });

      this.interactives.push({
        id: `milemarker_${spot.id}`,
        x: spot.x,
        y: spot.y + 18,
        radius: 108,
        label: gameStore.isLlewPartyActive()
          ? `Inspect Coastal Milemarker • ${spot.label}`
          : `Fast-Travel Milemarker • ${spot.label}`,
        onInteract: () => {
          const isLlew = gameStore.isLlewPartyActive();
          if (isLlew) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: `Coastal Milemarker • ${spot.label}`,
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                `The weathered coastal milemarker at ${spot.label} bears carved Hunter way-sigils.\n\n` +
                `Pemberton glances at the runes: "Path's sort of way-stepping charm—without a weaver in our company, we'll be riding the peninsula the honest way on horseback."`,
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          audioManager.playSfx('ward');
          gameStore.visitedLocations.add(spot.id);
          if (glow instanceof Phaser.GameObjects.Image) {
            glow.setTint(0xffdf8c).setAlpha(0.46);
          } else {
            glow.setFillStyle(0xffe08a, 0.28);
          }
          void gameStore.saveNow();
          gameEvents.emit('ui:show-dialogue', {
            speaker: `Coastal Milemarker • ${spot.label}`,
            portrait: 'path',
            speakerTone: 'path',
            body:
              `The weathered coastal milemarker at ${spot.label} hums warmly as Path attunes its Hunter way-sigils.\n\n` +
              `Open the World Map [M] at any time to cast Path's Teleport Spell between unlocked coastal milemarkers (${FAST_TRAVEL_WP_COST} WP).`,
            actions: [
              {
                label: 'Open World Map [M]',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  gameEvents.emit('ui:toggle-world-map');
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      });
    }
  }

  private isInsideSaltportHarbor(x: number, y: number, extraRadius = 0): boolean {
    const harbor = SOUTHERN_COAST_QUEST_COORDS.harborTown;
    return Phaser.Math.Distance.Between(x, y, harbor.x, harbor.y) < 1380 + extraRadius;
  }

  private openCoastalHunterTrainerDialogue(feedback?: string): void {
    const isLlew = gameStore.isLlewPartyActive();
    const actions: DialoguePayload['actions'] = [];

    if (isLlew) {
      const pemAbsent = gameStore.isPembertonAbsent();
      const pemLines: string[] = [];
      const orionLines: string[] = [];
      const hawkeLines: string[] = [];
      let anyTrainable = false;

      for (const skillId of LLEW_SKILL_ORDER) {
        const current = gameStore.getLlewSkillSpec(skillId);
        if (pemAbsent && current.brother === 'pemberton') continue;
        const next = gameStore.getNextLlewSkillSpec(skillId);
        const targetLines =
          current.brother === 'pemberton' ? pemLines : current.brother === 'orion' ? orionLines : hawkeLines;
        if (skillId === 'llew_pem_banner' && !gameStore.isLlewSkillUnlocked('llew_pem_banner')) {
          targetLines.push(
            `🔒 ${current.title} — Unlocks at Pemberton Lv. ${LLEW_PARTY_SKILL_UNLOCKS.llew_pem_banner} (${current.summary})`
          );
          continue;
        }
        if (!next) {
          targetLines.push(`✓ ${current.title} (MAX) — ${current.summary}`);
          continue;
        }
        const brotherLv = gameStore.getLlewBrotherEffectiveLevel(current.brother);
        if (brotherLv >= next.minLevel) {
          anyTrainable = true;
          const coinOk = gameStore.stats.coin >= next.coinCost;
          targetLines.push(`• ${current.title} → ${next.title} (${next.coinCost} Coin) — ${next.summary}`);
          actions.push({
            label: `Train ${next.shortTitle} (${next.coinCost} Coin)`,
            primary: coinOk && actions.length === 0,
            onClick: () => {
              const res = gameStore.trainLlewSkillUpgrade(skillId);
              if (res.ok) {
                audioManager.playSfx('levelup');
                this.openCoastalHunterTrainerDialogue(
                  `Bosun-Instructor Callum nods sharply: "Clean work on the quay—${res.title} is yours!"\n(${res.description})`
                );
              } else {
                audioManager.playSfx('click');
                this.openCoastalHunterTrainerDialogue(`Bosun-Instructor Callum shakes his head: "${res.reason}"`);
              }
            },
          });
        } else {
          targetLines.push(
            `• ${current.title} (Current) — Next: ${next.title} unlocks at Lv. ${next.minLevel} (${next.coinCost} Coin)`
          );
        }
      }

      actions.push({
        label: 'Salute Instructor Callum',
        primary: !anyTrainable,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      });

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Bosun-Instructor Callum • Coastal Hunter Trainer',
        portrait: 'trainer_callum',
        speakerTone: 'llew',
        shopLayout: true,
        noAutoSplit: true,
        suppressGreeting: true,
        body:
          (feedback ? `${feedback}\n\n` : '') +
          `Purse: ${gameStore.stats.coin} Coin\n` +
          '"Steady footing on wet stone, young lords—if your blades can hold balance on a rolling pier, no road beast will catch you off guard."\n\n' +
          (!pemAbsent ? `Pemberton:\n${pemLines.join('\n')}\n\n` : '') +
          `Orion:\n${orionLines.join('\n')}\n\n` +
          `Hawke:\n${hawkeLines.join('\n')}`,
        actions,
      } as DialoguePayload);
      return;
    }

    const brentLines: string[] = [];
    const brentCategory = `Brent (Lv. ${gameStore.stats.level}) — Hunter Arts & Blade`;
    let hasHigherLevelLocked = false;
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
          category: brentCategory,
          onClick: () => {
            const res = gameStore.learnHunterWard(art.id);
            if (res.ok) {
              audioManager.playSfx('ward');
              this.openCoastalHunterTrainerDialogue(
                `Bosun-Instructor Callum grins: "Sharp wrist, lad—${art.name} is yours!"\n(${art.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openCoastalHunterTrainerDialogue(`Bosun-Instructor Callum shakes his head: "${res.reason}"`);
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
        brentLines.push(`• ${nextLunge.title} — ${nextLunge.coinCost} Coin: ${nextLunge.summary}`);
        actions.push({
          label: `Brent: Upgrade ${nextLunge.shortTitle} (${nextLunge.coinCost} Coin)`,
          primary: coinOk && actions.length === 0,
          category: brentCategory,
          onClick: () => {
            const res = gameStore.trainSilverLungeUpgrade();
            if (res.ok) {
              audioManager.playSfx('levelup');
              this.openCoastalHunterTrainerDialogue(
                `Bosun-Instructor Callum claps your shoulder: "${res.title}—clean as a salt-wind thrust!"\n(${res.description})`
              );
            } else {
              audioManager.playSfx('click');
              this.openCoastalHunterTrainerDialogue(`Bosun-Instructor Callum shakes his head: "${res.reason}"`);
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

    const isMerged = gameStore.isMergedStoryActive();
    const groupedSections: string[] = [
      `【 Brent • Lv. ${gameStore.stats.level} — Hunter Arts & Blade Mastery 】\n${brentLines.join('\n')}`,
    ];

    let broHasHigherLocked = false;
    if (isMerged) {
      groupedSections.push(
        `【 Path • Lv. ${gameStore.companion.level} — Staff & Magic Notes 】\n• Saltport's pier drills sworn Hunters—visit Marshal Dunstan at the Southern Road Hunter Base Camp for Path's Oakbreaker quarterstaff upgrades, or seek ancient spellbooks for his magic.`
      );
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
                this.openCoastalHunterTrainerDialogue(
                  `Bosun-Instructor Callum nods sharply: "Clean work on the quay, ${broName}—${res.title} is yours!"\n(${res.description})`
                );
              } else {
                audioManager.playSfx('click');
                this.openCoastalHunterTrainerDialogue(`Bosun-Instructor Callum shakes his head: "${res.reason}"`);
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

    if (actions.length === 0 && (hasHigherLevelLocked || broHasHigherLocked)) {
      groupedSections.push(
        isMerged
          ? '• More advanced techniques will open for training as Brent, Orion, and Hawke gain higher levels.'
          : '• More advanced Hunter techniques will open for training as you gain higher levels.'
      );
    }

    actions.push({
      label: 'Salute Instructor Callum',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Bosun-Instructor Callum • Coastal Hunter Trainer',
      portrait: 'trainer_callum',
      speakerTone: 'brent',
      shopLayout: true,
      noAutoSplit: true,
      suppressGreeting: true,
      body:
        (feedback ? `${feedback}\n\n` : '') +
        `Purse: ${gameStore.stats.coin} Coin\n` +
        (isMerged
          ? '"Steady footing on wet stone, Hunters—I\'ll drill Brent, Orion, and Hawke right here by the tide. Here are the arts I can put your crew through today:"\n\n'
          : '"Steady footing on wet stone, traveler—care for a proper fencing drill by the tide? Here are the arts I can drill you in today:"\n\n') +
        groupedSections.join('\n\n'),
      actions,
    } as DialoguePayload);
  }

  private buildWeatherOverlays(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;

    this.weatherTintRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.6, viewH * 2.6, 0x1c2f44, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(35480);

    if (this.textures.exists('fog_wisp')) {
      for (let i = 0; i < 6; i++) {
        const sp = this.add
          .image(Phaser.Math.FloatBetween(0, viewW), Phaser.Math.FloatBetween(0, viewH), 'fog_wisp')
          .setScrollFactor(0)
          .setScale(Phaser.Math.FloatBetween(2.3, 3.8), Phaser.Math.FloatBetween(1.4, 2.3))
          .setAlpha(0)
          .setDepth(35490);
        this.weatherFogVeils.push({
          sprite: sp,
          speedX: Phaser.Math.FloatBetween(20, 42) * (i % 2 === 0 ? 1 : -1),
          speedY: Phaser.Math.FloatBetween(-5, 5),
          baseAlpha: Phaser.Math.FloatBetween(0.14, 0.24),
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        });
      }
    }

    this.rainGfx = this.add.graphics().setScrollFactor(0).setDepth(35500);
    for (let i = 0; i < 120; i++) {
      this.rainDrops.push({
        x: Math.random() * 1600,
        y: Math.random() * 1000,
        len: 16 + Math.random() * 18,
        speed: 460 + Math.random() * 250,
      });
    }

    this.lightningFlashRect = this.add
      .rectangle(viewW * 0.5, viewH * 0.5, viewW * 2.6, viewH * 2.6, 0xdbeeff, 1)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.SCREEN)
      .setAlpha(0)
      .setDepth(35510);
  }

  private updateCoastalWeather(dt: number): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const inCrimsonDusk = gameStore.crimsonDuskActive;

    if (!this.dialogueOpen && !this.transitioning) {
      this.weatherTimer += dt;
      if (this.weatherTimer >= this.weatherHoldDuration) {
        this.weatherTimer = 0;
        const modes: Array<'clear_breeze' | 'sea_fog' | 'coastal_rain' | 'thunderstorm'> = inCrimsonDusk
          ? ['clear_breeze', 'sea_fog', 'coastal_rain']
          : ['clear_breeze', 'sea_fog', 'coastal_rain', 'thunderstorm'];
        const choices = modes.filter((m) => m !== this.weatherMode);
        this.weatherMode = choices[Phaser.Math.Between(0, choices.length - 1)];
        this.weatherHoldDuration =
          this.weatherMode === 'thunderstorm'
            ? Phaser.Math.FloatBetween(30, 46)
            : Phaser.Math.FloatBetween(24, 42);
      }
    }

    const blendRate = Math.min(1, dt * 0.34);
    const stormTarget = this.weatherMode === 'thunderstorm' && !inCrimsonDusk ? 1 : 0;
    this.weatherWeights.clear = Phaser.Math.Linear(this.weatherWeights.clear, this.weatherMode === 'clear_breeze' ? 1 : 0, blendRate);
    this.weatherWeights.fog = Phaser.Math.Linear(this.weatherWeights.fog, this.weatherMode === 'sea_fog' ? 1 : 0, blendRate);
    this.weatherWeights.rain = Phaser.Math.Linear(this.weatherWeights.rain, this.weatherMode === 'coastal_rain' ? 1 : 0, blendRate);
    this.weatherWeights.storm = Phaser.Math.Linear(this.weatherWeights.storm, stormTarget, blendRate);

    const stormW = this.weatherWeights.storm;
    const effectiveRain = Math.min(1, this.weatherWeights.rain + stormW * 1.25);

    if (this.weatherTintRect) {
      const duskScale = inCrimsonDusk ? 0.35 : 1.0;
      if (stormW > 0.05) {
        this.weatherTintRect.setFillStyle(0x101c2d, 1);
        const tintAlpha = (stormW * 0.30 + this.weatherWeights.rain * 0.16 + this.weatherWeights.fog * 0.12) * duskScale;
        this.weatherTintRect.setAlpha(Math.min(0.32, tintAlpha));
      } else {
        this.weatherTintRect.setFillStyle(0x1f354a, 1);
        const tintAlpha = (this.weatherWeights.rain * 0.16 + this.weatherWeights.fog * 0.12) * duskScale;
        this.weatherTintRect.setAlpha(tintAlpha);
      }
    }

    const veilScale = this.weatherWeights.fog * 1.05 + effectiveRain * 0.25 + stormW * 0.24;
    for (const v of this.weatherFogVeils) {
      const windBoost = 1 + stormW * 0.9;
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
        const activeDrops = stormW > 0.2 ? this.rainDrops.length : Math.min(60, this.rainDrops.length);
        const rainSpeedMult = 1 + stormW * 0.48;
        const rainSlant = 0.24 + stormW * 0.14;
        this.rainGfx.lineStyle(
          1.4 + stormW * 0.55,
          inCrimsonDusk ? 0xe8b8c0 : stormW > 0.35 ? 0xc8dcf0 : 0xd8e8f5,
          Math.min(0.54, (0.34 + stormW * 0.18) * effectiveRain)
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

    // Lightning flashes & rolling coastal thunder during thunderstorms (never during Crimson Dusk)
    if (stormW > 0.45 && !inCrimsonDusk && !this.dialogueOpen && !this.transitioning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = Phaser.Math.FloatBetween(6.0, 13.0);
        this.lightningFlashAlpha = Phaser.Math.FloatBetween(0.38, 0.56);
        this.pendingThunderIntensity = Phaser.Math.FloatBetween(0.60, 0.94);
        this.thunderDelayTimer = Phaser.Math.FloatBetween(0.25, 0.9);
      }
    }
    if (this.thunderDelayTimer >= 0) {
      this.thunderDelayTimer -= dt;
      if (this.thunderDelayTimer <= 0) {
        this.thunderDelayTimer = -1;
        if (!inCrimsonDusk && stormW > 0.25) {
          audioManager.playThunder(this.pendingThunderIntensity);
          this.cameras.main.shake(180, 0.0018 * this.pendingThunderIntensity);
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
  }

  private buildCoastalCampfire(): void {
    const cx = 4620;
    const cy = 12360;
    if (this.textures.exists('props_campfire')) {
      this.add.image(cx, cy, 'props_campfire').setOrigin(0.5, 0.88).setScale(0.34).setDepth(cy);
    } else {
      this.add.circle(cx, cy - 8, 22, 0xff9244, 0.9).setDepth(cy);
    }
    this.addWarmFlameGlow(cx, cy - 22, 54, cy + 1, 1.15);
    this.blockers.push({ x: cx, y: cy - 4, r: 26 });

    this.interactives.push({
      id: 'coast_cove_campfire',
      x: cx,
      y: cy + 20,
      radius: 112,
      label: 'Rest at Galebreak Cove Campfire (Heal, Cook, Alchemy & Stories)',
      onInteract: () => this.openCoastalCampfireMenu('Galebreak Cove Campfire'),
    });
  }

  private coastCampfireStoryIndex = 0;

  private openCoastalCampfireMenu(title: string): void {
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
            SouthernCoastScene.persistedCrimsonCycleTimer = 0;
            audioManager.setForestDensity(0.22, false);
            audioManager.playBgm(this.inSaltportHarborMusicZone ? 'saltport_harbor' : 'southern_coast');
            this.cameras.main.fadeIn(360, 240, 224, 196);
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:show-toast', '✦ Rested through the night — Crimson Dusk has lifted into clear coastal morning!');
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
          this.openCoastalCampfireCookingMenu(title);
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
          this.playCoastalCampfireStory(title);
        },
      },
      {
        label: 'Continue Exploring',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    const isLlew = gameStore.isLlewPartyActive();
    const nickHere = gameStore.isNickActiveInParty();
    const duskHint = gameStore.crimsonDuskActive
      ? '\n\nA deep crimson haze hangs over the sea-cliffs—you may choose to sleep through Crimson Dusk until morning, or keep exploring under the red sky.'
      : '';

    gameEvents.emit('ui:show-dialogue', {
      speaker: `${title} • Hearth & Kettle`,
      portrait: isLlew ? 'pemberton' : nickHere ? 'trio' : 'path',
      speakerTone: isLlew ? 'llew' : 'path',
      body:
        (isLlew
          ? 'Warm driftwood embers crackle beside the sea-cliffs while Orion sets the iron kettle, Hawke checks his blades, and Pemberton keeps watch over the tide.'
          : 'Warm driftwood embers crackle beneath the iron kettle as the party settles in by the fire, listening to the steady hush of coastal waves.') +
        '\n\n✦ Full Party HP, WP & SP Restored!' +
        duskHint,
      actions,
    } as DialoguePayload);
  }

  private playCoastalCampfireStory(title: string): void {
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
    const chat = unseen ?? pool[this.coastCampfireStoryIndex % pool.length];
    this.coastCampfireStoryIndex += 1;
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
                  this.openCoastalCampfireMenu(title);
                },
              },
            ],
          } as DialoguePayload);
        },
      })),
    } as DialoguePayload);
  }

  private openCoastalCampfireCookingMenu(title: string): void {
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
              actions: [{ label: 'Back to Campfire', primary: true, onClick: () => this.openCoastalCampfireMenu(title) }],
            } as DialoguePayload);
          } else {
            audioManager.playSfx('click');
            this.openCoastalCampfireCookingMenu(title);
          }
        },
      };
    });
    actions.push({
      label: 'Back to Campfire',
      onClick: () => {
        audioManager.playSfx('click');
        this.openCoastalCampfireMenu(title);
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: isLlew ? `${title} • Orion's Campfire Cooking` : `${title} • Campfire Cooking`,
      portrait: isLlew ? 'orion' : 'path',
      speakerTone: isLlew ? 'llew' : 'path',
      body: isLlew
        ? `Orion sets his heavy iron kettle over the crackling driftwood coals and rolls up his sleeves.\nSatchel Ingredients: Moonleaf (${inv.moonleaf}) • Mushrooms (${inv.mushroom}) • Briarberries (${inv.briarberry})\n\nChoose a hearty trail meal for Orion to cook:`
        : `Satchel Ingredients: Moonleaf (${inv.moonleaf}) • Mushrooms (${inv.mushroom}) • Briarberries (${inv.briarberry})\n\n` +
          'Choose a hearty trail meal to simmer over the embers:',
      actions,
    } as DialoguePayload);
  }

  private getUnboundWaystoneCount(): number {
    let count = 0;
    if (gameStore.seenStoryBeats.has('coast_ward_west')) count += 1;
    if (gameStore.seenStoryBeats.has('coast_ward_east')) count += 1;
    if (gameStore.seenStoryBeats.has('coast_ward_south')) count += 1;
    return count;
  }

  private buildTidalWaystonesAndStronghold(): void {
    const waystones: Array<{
      beatId: string;
      name: string;
      realmId: 'tidal_shipwreck' | 'tidal_grotto' | 'tidal_beacon';
      realmName: string;
      realmEntryRoom: 'wreck_entry' | 'grotto_entry' | 'beacon_entry';
      realmThemeDesc: string;
      prereqBeatId?: string;
      prereqName?: string;
      prereqRuin?: string;
      x: number;
      y: number;
    }> = [
      {
        beatId: 'coast_ward_west',
        name: 'Westcliff Tidal Waystone',
        realmId: 'tidal_shipwreck',
        realmName: 'Wreckshore Graveyard',
        realmEntryRoom: 'wreck_entry',
        realmThemeDesc: 'a fogbound coastal shoal where ghostly beached galleons creak beneath pale sea-lanterns',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneWest.y,
      },
      {
        beatId: 'coast_ward_east',
        name: 'Eastcove Tidal Waystone',
        realmId: 'tidal_grotto',
        realmName: 'Tideglass Grotto',
        realmEntryRoom: 'grotto_entry',
        realmThemeDesc: 'a flooded limestone tidepool cavern inlaid with singing aquamarine sea-glass shrines',
        prereqBeatId: 'coast_ward_west',
        prereqName: 'Westcliff Tidal Waystone',
        prereqRuin: 'Wreckshore Graveyard',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneEast.y,
      },
      {
        beatId: 'coast_ward_south',
        name: 'Galebreak Headland Waystone',
        realmId: 'tidal_beacon',
        realmName: 'Stormwatch Sea-Keep',
        realmEntryRoom: 'beacon_entry',
        realmThemeDesc: 'a storm-carved cliffside fortress housing a half-sunken Fresnel lighthouse beacon',
        prereqBeatId: 'coast_ward_east',
        prereqName: 'Eastcove Tidal Waystone',
        prereqRuin: 'Tideglass Grotto',
        x: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.x,
        y: SOUTHERN_COAST_QUEST_COORDS.waystoneSouth.y,
      },
    ];

    const isLlewParty = gameStore.isLlewPartyActive();
    for (const ws of waystones) {
      const unbound = !isLlewParty && gameStore.seenStoryBeats.has(ws.beatId);
      const prereqCleared = !isLlewParty && (!ws.prereqBeatId || gameStore.seenStoryBeats.has(ws.prereqBeatId));
      const dispelled = !isLlewParty && (unbound || (prereqCleared && gameStore.seenStoryBeats.has(`${ws.beatId}_dispelled`)));
      // Soft natural ground shadow beneath the runic standing waystone monolith (no grey placeholder circle)
      if (this.textures.exists('ground_shadow')) {
        this.add
          .image(ws.x, ws.y + 12, 'ground_shadow')
          .setOrigin(0.5, 0.5)
          .setDisplaySize(210, 68)
          .setAlpha(0.36)
          .setDepth(ws.y - 40);
      }
      const hasRunicStone = this.textures.exists('props_tidal_celtic_waystone');
      const monolith = hasRunicStone
        ? this.add
            .image(ws.x, ws.y + 18, 'props_tidal_celtic_waystone')
            .setOrigin(0.5, 0.94)
            .setScale(1.18)
            .setTint(unbound ? 0xe7f4ff : dispelled ? 0xd9c6ff : 0xb39bd4)
            .setAlpha(1)
            .setDepth(ws.y)
        : this.textures.exists('props_milestone')
          ? this.add
              .image(ws.x, ws.y + 8, 'props_milestone')
              .setOrigin(0.5, 0.94)
              .setScale(0.92)
              .setTint(unbound ? 0xe7f4ff : dispelled ? 0xc5a8f0 : 0x9c82bf)
              .setAlpha(1)
              .setDepth(ws.y)
          : this.add
              .rectangle(ws.x, ws.y - 68, 76, 160, 0x8e869c)
              .setStrokeStyle(3, 0x2a1f36)
              .setAlpha(1)
              .setDepth(ws.y);

      // Clear sealed-ward visual effect around the standing stone while its Sea-Anchor dungeon is still uncompleted
      const sealedWardContainer = this.add.container(ws.x, ws.y - 165).setDepth(ws.y + 4).setVisible(!unbound);
      if (!unbound) {
        if (this.textures.exists('soft_glow')) {
          const wardVeil = this.add
            .image(0, 0, 'soft_glow')
            .setTint(dispelled ? 0x8a72e8 : 0x9b5de5)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(270, 360)
            .setAlpha(dispelled ? 0.22 : 0.34);
          sealedWardContainer.add(wardVeil);
          this.tweens.add({
            targets: wardVeil,
            alpha: { from: dispelled ? 0.14 : 0.24, to: dispelled ? 0.28 : 0.42 },
            duration: 1850,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
        const sigilKey = this.textures.exists('veiled_rune_ring')
          ? 'veiled_rune_ring'
          : this.textures.exists('props_stronghold_rune_sigil')
            ? 'props_stronghold_rune_sigil'
            : null;
        if (sigilKey) {
          const wardRing = this.add
            .image(0, 148, sigilKey)
            .setTint(0xc79bff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(230, 86)
            .setAlpha(0.56);
          sealedWardContainer.add(wardRing);
          this.tweens.add({
            targets: wardRing,
            alpha: { from: 0.36, to: 0.68 },
            scaleX: { from: wardRing.scaleX * 0.96, to: wardRing.scaleX * 1.04 },
            duration: 1900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
        if (this.textures.exists('ember_spark')) {
          for (let m = 0; m < 6; m++) {
            const ang = (m / 6) * Math.PI * 2;
            const mx = Math.cos(ang) * 98;
            const my = Math.sin(ang) * 128;
            const spark = this.add
              .image(mx, my, 'ember_spark')
              .setTint(m % 2 === 0 ? 0xdcb8ff : 0x8ef2ff)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setScale(0.38)
              .setAlpha(0.58);
            sealedWardContainer.add(spark);
            this.tweens.add({
              targets: spark,
              y: my - 18,
              alpha: { from: 0.22, to: 0.72 },
              duration: 1300 + (m % 3) * 260,
              yoyo: true,
              repeat: -1,
              ease: 'Sine.easeInOut',
            });
          }
        }
      }

      const glow = this.add
        .circle(ws.x, ws.y - 190, 1, unbound ? 0x88e8ff : 0xb36bff, 0)
        .setDepth(ws.y + 2);
      const ring = this.add
        .circle(ws.x, ws.y + 6, 1, 0x000000, 0)
        .setDepth(ws.y - 10);

      const labelTxt = this.add
        .text(
          0,
          0,
          isLlewParty
            ? '✦ Warded Standing Stone'
            : unbound
              ? `✓ ${ws.name} (Anchor Severed)`
              : !prereqCleared
                ? `🔒 Dormant Standing Stone (${ws.name})`
                : dispelled
                  ? `★ ${ws.realmName} (Seal Cracked)`
                  : `✦ Sealed Standing Stone (${ws.name})`,
          {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '13px',
            color: isLlewParty ? '#d8c8f0' : unbound ? '#bfeef8' : !prereqCleared ? '#c7bcd8' : '#ffe8a8',
            backgroundColor: 'rgba(24, 16, 32, 0.84)',
            padding: { x: 8, y: 3 },
            stroke: '#12081a',
            strokeThickness: 2,
          }
        )
        .setOrigin(0.5);
      const badge = this.add.container(ws.x, ws.y - 415, [labelTxt]).setDepth(ws.y + 14);
      this.waystoneVisuals.push({ beatId: ws.beatId, x: ws.x, y: ws.y, glow, ring, badge });
      this.blockers.push({ x: ws.x, y: ws.y - 8, r: 64 });

      const enterSeaAnchorRuin = () => {
        if (this.transitioning || gameStore.isLlewPartyActive()) return;
        this.transitioning = true;
        audioManager.playSfx('ward');
        gameEvents.emit('ui:close-dialogue');
        this.cameras.main.fadeOut(280, 10, 14, 22);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('PrototypeRealmScene', {
            realmId: ws.realmId,
            roomId: ws.realmEntryRoom,
            returnPos: { x: ws.x, y: ws.y + 115 },
            facing: 'up',
          });
        });
      };

      this.interactives.push({
        id: `waystone_${ws.beatId}`,
        x: ws.x,
        y: ws.y + 34,
        radius: 126,
        label: isLlewParty
          ? 'Inspect Warded Standing Stone'
          : unbound
            ? `Revisit ${ws.realmName} (${ws.name} — Anchor Severed)`
            : !prereqCleared
              ? `Inspect Dormant Standing Stone (${ws.name})`
              : dispelled
                ? `Descend into ${ws.realmName} (Sever Old-World Sea-Anchor)`
                : `Use Finch's Ward-Compass to Crack Seal (${ws.name})`,
        onInteract: () => {
          const isLlew = gameStore.isLlewPartyActive();
          if (isLlew) {
            audioManager.playSfx('ward');
            const llewStoneBody =
              ws.beatId === 'coast_ward_west'
                ? 'A towering ancient knotwork monolith rises from the windswept headland, its weathered slate etched with pulsing violet sea-runes. A dense, humming veil of old warding magic wraps the entire stone, turning aside every touch.\n\n' +
                  'Pemberton studies the glowing carvings with a furrowed brow, resting a gloved hand near his rapier hilt: "Old-world knotwork, sealed tighter than any guild vault I\'ve ever seen... yet there\'s no crest, no inscription, nothing to say what it\'s meant for."\n\n' +
                  'Orion gives the air a cautious poke and yanks his knuckle back as violet sparks snap against it: "Whoa—that thing\'s locked up solid! Feels important, whatever it is. Think someone buried treasure under it?"\n\n' +
                  'Hawke shakes his head, squinting up at the shimmering runes: "More than treasure, I\'d guess—nobody wastes a ward that heavy on a petty stash. Still, we\'ve got no way through it and no clue what it\'s tied to. Best leave it be."'
                : ws.beatId === 'coast_ward_east'
                  ? 'Beside the eastern coastal cove stands an ancient carved stone monolith wrapped in interlocking violet runes. A low harmonic thrum vibrates through the salt air, and an invisible ward pushes back firmly the moment anyone steps too close.\n\n' +
                    'Hawke circles the stone once, resting his greatsword across his shoulder: "Another one of these humming monoliths... Same knotwork, same violet sheen. Whoever set these up along the cliffs clearly meant them to matter."\n\n' +
                    'Pemberton frowns, testing the edge of the barrier with the tip of a silver scabbard—only for the steel to skate harmlessly off empty air: "Completely impenetrable. And not a single hint of its purpose. House Llew\'s archives never mentioned coastal wards like this."\n\n' +
                    'Orion shrugs, glancing back toward the road: "Well, if even Pem doesn\'t know what it\'s for, we\'re definitely not prying it open with an axe. Let\'s keep moving."'
                  : 'Perched atop the storm-lashed headland, an ancient rune-carved standing stone pulses with deep violet light beneath the sea spray. Layers of old warding magic coil around its base, humming with quiet, unyielding strength.\n\n' +
                    'Orion squints against the wind, arms crossed: "Look at the size of that ward—it\'s practically singing in the gale. You\'d think someone was guarding a king\'s crown out here, except there\'s not even a doorway."\n\n' +
                    'Pemberton steps back from the faint violet shimmer, his expression unusually thoughtful: "Ancient craftsmanship, far older than the road-wardens. Clearly it serves some vital purpose... though I haven\'t the faintest idea what."\n\n' +
                    'Hawke smirks faintly: "Whatever secret it\'s keeping, it isn\'t sharing it with us. That seal isn\'t budging an inch—come on, brothers."';
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Warded Standing Stone • Ancient Monolith',
              portrait: ws.beatId === 'coast_ward_west' ? 'pemberton' : ws.beatId === 'coast_ward_east' ? 'hawke' : 'orion',
              speakerTone: 'llew',
              body: llewStoneBody,
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const nickHere = gameStore.isNickActiveInParty();
          if (gameStore.seenStoryBeats.has(ws.beatId)) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: `${ws.name} • Sea-Anchor Severed`,
              portrait: nickHere ? 'nick' : 'brent',
              speakerTone: nickHere ? 'sullivan' : 'brent',
              body:
                `The Old-World Sea-Anchor beneath ${ws.name} has been severed at its source! The standing stone hums quietly in the sea breeze. (${this.getUnboundWaystoneCount()}/3 Sea-Anchors severed)\n\n` +
                `The cracked stair down into ${ws.realmName} remains open if you wish to revisit it.`,
              actions: [
                {
                  label: `Revisit ${ws.realmName}`,
                  primary: true,
                  onClick: () => enterSeaAnchorRuin(),
                },
                { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
            return;
          }

          if (ws.prereqBeatId && !gameStore.seenStoryBeats.has(ws.prereqBeatId)) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: `${ws.name} • Resonance Locked`,
              portrait: isLlew ? 'pemberton' : 'brent',
              speakerTone: isLlew ? 'llew' : 'brent',
              body:
                `The violet runes on ${ws.name} pulse in tight harmonic lock with an earlier Sea-Anchor along the coast. Finch's Clockwork Ward-Compass spins back toward the prior anchor instead of catching this seam.\n\n` +
                `Follow the golden compass to unbind the ${ws.prereqName} and clear ${ws.prereqRuin} first—once that anchor is severed, this stone's seal will yield.`,
              actions: [{ label: 'Understood', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }

          if (!gameStore.seenStoryBeats.has(`${ws.beatId}_dispelled`)) {
            gameStore.seenStoryBeats.add(`${ws.beatId}_dispelled`);
            audioManager.playSfx('ward');
            this.cameras.main.flash(260, 170, 240, 255);
            monolith.setAlpha(1);
            if ('setTint' in monolith && typeof monolith.setTint === 'function') {
              monolith.setTint(0xd9c6ff);
            }
            labelTxt.setText(`★ ${ws.realmName} (Seal Cracked)`);
            const inter = this.interactives.find((i) => i.id === `waystone_${ws.beatId}`);
            if (inter) inter.label = `Descend into ${ws.realmName} (Sever Old-World Sea-Anchor)`;
            void gameStore.saveNow();

            gameEvents.emit('ui:show-dialogue', {
              speaker: `Finch's Clockwork Ward-Compass • ${ws.name}`,
              portrait: isLlew ? 'pemberton' : 'brent',
              speakerTone: isLlew ? 'llew' : 'brent',
              body: isLlew
                ? `Violet sea-runes lock the ancient knotwork standing stone—an Old-World Sea-Anchor tethering the magical barrier over Gray's cliffside stronghold!\n\n` +
                  `Holding up Finch's calibrated Clockwork Ward-Compass, its twin brass gears whirr sharply and fire an amber-cyan resonance beam right into the stone's seam. With a deep rumble of shifting slate, the surface seal cracks open—revealing a weathered coastal passage descending into **${ws.realmName}**, ${ws.realmThemeDesc}.\n\n` +
                  `Defeat the guardian deep inside ${ws.realmName} to sever this Sea-Anchor at its source!`
                : `Violet sea-runes lock the ancient knotwork standing stone—an Old-World Sea-Anchor tethering the magical barrier over Gray's cliffside stronghold!\n\n` +
                  `Brent holds up Finch's calibrated Clockwork Ward-Compass; its twin brass gears whirr sharply and fire an amber-cyan resonance beam into the stone's seam. With a deep rumble of shifting slate, the surface seal cracks open—revealing a weathered coastal passage descending into **${ws.realmName}**, ${ws.realmThemeDesc}.\n\n` +
                  (nickHere
                    ? `Nick studies the glowing stairs quietly, his hand resting on his satchel: "Gray may have left an open door for me, lads, but we're not leaving his ward gripping the whole coast—nor risking you two getting locked outside if talks turn sour. Let's head down and sever this anchor at its source."`
                    : `Path grips his staff beside Brent: "The seal is cracked—let's head down and sever this anchor at its source!"`),
              actions: [
                {
                  label: `Descend into ${ws.realmName}`,
                  primary: true,
                  onClick: () => enterSeaAnchorRuin(),
                },
                {
                  label: 'Step Back for Now',
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                  },
                },
              ],
            } as DialoguePayload);
            return;
          }

          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${ws.realmName} • Old-World Sea-Anchor`,
            portrait: isLlew ? 'pemberton' : 'brent',
            speakerTone: isLlew ? 'llew' : 'brent',
            body:
              `The cracked seal beneath ${ws.name} opens down into **${ws.realmName}**—${ws.realmThemeDesc}.\n\n` +
              `Defeat the boss waiting in its final sanctum to sever this Old-World Sea-Anchor at its source. (${this.getUnboundWaystoneCount()}/3 Sea-Anchors severed)`,
            actions: [
              {
                label: `Descend into ${ws.realmName}`,
                primary: true,
                onClick: () => enterSeaAnchorRuin(),
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      });
    }

    // Gray's Seaward Stronghold perched high atop the leftmost coastal sea-cliffs
    const gx = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.x;
    const gy = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.y;

    // Soft natural ground shadows beneath Gray's Seaward Stronghold (replacing large placeholder ellipses)
    if (this.textures.exists('ground_shadow')) {
      this.add
        .image(gx - 10, gy + 28, 'ground_shadow')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(660, 220)
        .setAlpha(0.32)
        .setDepth(-83);
      this.add
        .image(gx + 10, gy + 56, 'ground_shadow')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(460, 150)
        .setAlpha(0.24)
        .setDepth(-82);
    }

    // Dramatic coastal rock formations & cliffside ridges framing the west, north-west, north, and south-west sides
    // (leaving the eastern cobblestone approach road x > gx + 170 completely clear & reachable!)
    const cliffOutcrops: Array<{ x: number; y: number; scale: number; flip: boolean; tex: string; blockR: number }> = [
      { x: gx - 385, y: gy - 145, scale: 0.92, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 105 },
      { x: gx - 430, y: gy + 55, scale: 0.98, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 112 },
      { x: gx - 355, y: gy + 245, scale: 0.88, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 98 },
      { x: gx - 210, y: gy - 275, scale: 0.86, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 92 },
      { x: gx + 115, y: gy - 285, scale: 0.82, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 88 },
      { x: gx + 315, y: gy - 195, scale: 0.78, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 84 },
      // Two flanking stone cliff formations east of Gray's Seaward Stronghold gate (north & south of the cobblestone road, keeping the road completely clear)
      { x: gx + 610, y: gy - 165, scale: 0.86, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 84 },
      { x: gx + 690, y: gy + 345, scale: 0.88, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 86 },
      { x: gx - 165, y: gy + 325, scale: 0.76, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 80 },
      { x: gx + 18, y: gy + 350, scale: 0.72, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 74 },
      // Extended coastal cliffs & sea-boulders continuing south of the Stronghold headland off the bottom edge of the screen
      { x: gx - 340, y: gy + 455, scale: 0.94, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 104 },
      { x: gx - 140, y: gy + 515, scale: 0.88, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 96 },
      { x: gx + 65, y: gy + 545, scale: 0.82, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 88 },
      { x: gx - 265, y: gy + 665, scale: 0.98, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 108 },
      { x: gx - 35, y: gy + 720, scale: 0.92, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 102 },
      { x: gx + 155, y: gy + 755, scale: 0.78, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 84 },
      { x: gx - 190, y: gy + 895, scale: 1.02, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 112 },
      { x: gx + 45, y: gy + 945, scale: 0.96, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 104 },
      { x: gx - 95, y: gy + 1140, scale: 1.06, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 116 },
      { x: gx + 140, y: gy + 1180, scale: 0.94, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 104 },
      { x: gx - 25, y: gy + 1390, scale: 1.08, flip: true, tex: 'props_coastal_cliff_outcrop', blockR: 118 },
      { x: gx + 210, y: gy + 1435, scale: 0.98, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 108 },
      { x: gx + 55, y: gy + 1650, scale: 1.12, flip: false, tex: 'props_coastal_cliff_outcrop', blockR: 122 },
      { x: gx - 295, y: gy - 24, scale: 0.56, flip: false, tex: 'props_boulder_granite', blockR: 48 },
      { x: gx - 260, y: gy + 175, scale: 0.52, flip: true, tex: 'props_boulder_moss', blockR: 44 },
      { x: gx + 290, y: gy - 60, scale: 0.48, flip: true, tex: 'props_boulder_granite', blockR: 42 },
      { x: gx - 235, y: gy + 415, scale: 0.58, flip: false, tex: 'props_boulder_granite', blockR: 50 },
      { x: gx + 140, y: gy + 450, scale: 0.54, flip: true, tex: 'props_boulder_moss', blockR: 46 },
      { x: gx - 125, y: gy + 615, scale: 0.62, flip: true, tex: 'props_boulder_granite', blockR: 54 },
      { x: gx + 185, y: gy + 640, scale: 0.56, flip: false, tex: 'props_boulder_moss', blockR: 48 },
      { x: gx - 55, y: gy + 835, scale: 0.64, flip: false, tex: 'props_boulder_granite', blockR: 56 },
      { x: gx + 235, y: gy + 890, scale: 0.58, flip: true, tex: 'props_boulder_moss', blockR: 50 },
      { x: gx + 30, y: gy + 1060, scale: 0.66, flip: true, tex: 'props_boulder_granite', blockR: 58 },
      { x: gx + 115, y: gy + 1310, scale: 0.68, flip: false, tex: 'props_boulder_granite', blockR: 60 },
      { x: gx + 170, y: gy + 1545, scale: 0.72, flip: true, tex: 'props_boulder_moss', blockR: 62 },
    ];
    for (const cr of cliffOutcrops) {
      const texKey = this.textures.exists(cr.tex) ? cr.tex : 'props_coastal_cliff_outcrop';
      if (this.textures.exists(texKey)) {
        this.add
          .image(cr.x, cr.y, texKey)
          .setOrigin(0.5, 0.9)
          .setScale(cr.scale)
          .setFlipX(cr.flip)
          .setDepth(cr.y);
        this.blockers.push({ x: cr.x, y: cr.y - 14, r: cr.blockR });
      }
    }

    // Hand-drawn storybook cliffside stone archway & wrought-iron estate gatehouse
    if (this.textures.exists('props_cliffside_estate_gate')) {
      this.add
        .image(gx, gy + 16, 'props_cliffside_estate_gate')
        .setOrigin(0.5, 0.92)
        .setScale(1.06)
        .setDepth(gy);
      this.addWarmFlameGlow(gx - 188, gy - 195, 34, gy + 3, 0.85);
      this.addWarmFlameGlow(gx + 188, gy - 195, 34, gy + 3, 0.85);
    }

    this.blockers.push({ x: gx, y: gy - 115, r: 165 });

    // Subtle, simpler Memory-Woven ward veil over the gate (toned down, less bright)
    const barrierContainer = this.add.container(gx, gy - 55).setDepth(gy + 12);
    if (this.textures.exists('soft_glow')) {
      const auraBack = this.add
        .image(0, -22, 'soft_glow')
        .setTint(0x7c4fd0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDisplaySize(470, 320)
        .setAlpha(0.14);
      barrierContainer.add(auraBack);
      this.tweens.add({
        targets: auraBack,
        alpha: { from: 0.1, to: 0.19 },
        duration: 2400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    if (this.textures.exists('props_stronghold_ward_curtain')) {
      const wardCurtain = this.add
        .image(0, -34, 'props_stronghold_ward_curtain')
        .setDisplaySize(490, 350)
        .setAlpha(0.42);
      barrierContainer.add(wardCurtain);
      this.tweens.add({
        targets: wardCurtain,
        alpha: { from: 0.34, to: 0.48 },
        duration: 2300,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    if (this.textures.exists('props_stronghold_rune_sigil')) {
      const runeSigilOuter = this.add
        .image(0, -46, 'props_stronghold_rune_sigil')
        .setDisplaySize(235, 235)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(0.28);
      barrierContainer.add(runeSigilOuter);
      this.tweens.add({
        targets: runeSigilOuter,
        angle: 360,
        duration: 34000,
        repeat: -1,
      });
      this.tweens.add({
        targets: runeSigilOuter,
        alpha: { from: 0.2, to: 0.34 },
        duration: 2100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // A few gentle drifting arcane motes along the warded veil
    if (this.textures.exists('ember_spark')) {
      for (let m = 0; m < 4; m++) {
        const ang = (m / 4) * Math.PI * 2 + 0.4;
        const mx = Math.cos(ang) * 210;
        const my = -24 + Math.sin(ang) * 135;
        const wisp = this.add
          .image(mx, my, 'ember_spark')
          .setTint(0xd8c2ff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(0.32)
          .setAlpha(0.28);
        barrierContainer.add(wisp);
        this.tweens.add({
          targets: wisp,
          y: my - 14,
          alpha: { from: 0.14, to: 0.38 },
          duration: 1600 + m * 280,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    const sealText = this.add
      .text(
        gx,
        gy - 365,
        isLlewParty
          ? '✦ Warded Cliffside Fortress (Sealed Barrier) ✦'
          : '✦ Gray\'s Seaward Stronghold (Memory-Woven Barrier) ✦',
        {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#f2d9ff',
          backgroundColor: 'rgba(26, 14, 40, 0.88)',
          padding: { x: 12, y: 5 },
          stroke: '#12081c',
          strokeThickness: 2,
        }
      )
      .setOrigin(0.5)
      .setDepth(gy + 20);
    this.barrierVisuals = [barrierContainer, sealText];
    this.refreshStrongholdBarrierVisuals();

    // L Story Convergence: visibly spawn Brent & Path crouched behind the cliffside rocks outside Gray's Seaward Stronghold
    // once Pemberton has been taken (only when B Story hasn't been completed yet; if B Story is already complete,
    // the M Story handoff happens after speaking with Harbor Master Owen in Saltport Harbor)
    const showCrouchingHunters =
      isLlewParty &&
      gameStore.isPembertonAbsent() &&
      !gameStore.hasCompletedBStory() &&
      !gameStore.seenStoryBeats.has('llew_stronghold_convergence_seen');
    let crouchBrentSh: Phaser.GameObjects.Image | null = null;
    let crouchBrentSp: Phaser.GameObjects.Sprite | null = null;
    let crouchPathSh: Phaser.GameObjects.Image | null = null;
    let crouchPathSp: Phaser.GameObjects.Sprite | null = null;
    const brentHideX = gx + 860;
    const brentHideY = gy - 155;
    const pathHideX = gx + 910;
    const pathHideY = gy - 145;

    const spawnCrouchingHuntersIfNeeded = () => {
      if (crouchBrentSp && crouchBrentSp.active) return;
      const brentTex = this.textures.exists('brent_crouch_side') ? 'brent_crouch_side' : 'brent_unarmed';
      const pathTex = this.textures.exists('path_crouch_side') ? 'path_crouch_side' : 'path_dunning';
      const brentSy = 0.39 * getPartyAnimScaleComp(brentTex);
      const pathSy = 0.38 * getPartyAnimScaleComp(pathTex);
      crouchBrentSh = this.add.image(brentHideX, brentHideY - 2, 'ground_shadow').setScale(0.78, 0.5).setDepth(brentHideY - 2);
      crouchBrentSp = this.add
        .sprite(brentHideX, brentHideY, brentTex)
        .setOrigin(0.5, 1)
        .setScale(brentSy)
        .setFlipX(true)
        .setDepth(brentHideY);
      crouchPathSh = this.add.image(pathHideX, pathHideY - 2, 'ground_shadow').setScale(0.76, 0.48).setDepth(pathHideY - 2);
      crouchPathSp = this.add
        .sprite(pathHideX, pathHideY, pathTex)
        .setOrigin(0.5, 1)
        .setScale(pathSy * 0.92, pathSy)
        .setFlipX(true)
        .setDepth(pathHideY);
    };

    const cleanupAmbushSprites = () => {
      if (crouchBrentSh?.active) crouchBrentSh.destroy();
      if (crouchBrentSp?.active) crouchBrentSp.destroy();
      if (crouchPathSh?.active) crouchPathSh.destroy();
      if (crouchPathSp?.active) crouchPathSp.destroy();
      crouchBrentSh = null;
      crouchBrentSp = null;
      crouchPathSh = null;
      crouchPathSp = null;
    };

    if (showCrouchingHunters) {
      spawnCrouchingHuntersIfNeeded();
    }

    const triggerLlewStrongholdReunion = () => {
      // L Story Convergence Step 19: Brent & Path crouched behind the cliffside outside Gray's Seaward Stronghold!
      audioManager.playSfx('click');
      spawnCrouchingHuntersIfNeeded();

      // Step 19.1: Reunion exchange — Hawke & Orion spot Brent & Path crouched behind the cliffside!
      gameEvents.emit('ui:show-dialogue', {
        speaker: "Gray's Seaward Stronghold • Familiar Faces in the Rocks",
        portrait: 'hawke',
        speakerTone: 'llew',
        body:
          'As Orion and Hawke creep up toward the iron gates of Gray\'s Seaward Stronghold, a sharp hiss cuts through the sea wind from behind a jagged boulder beside the cliff edge—two figures crouched low in the rocks.\n\n' +
          'Hawke blinks in disbelief, lowering his greatsword a fraction: "Branwen?! And Path?! What on earth are you two doing crouched behind a cliffside rock out here?!"\n\n' +
          'Orion steps forward urgently, his voice raw: "Wait—listen to us! **Gray took Pemberton!** Down in the Sunken Starwell, some cursed medallion turned Pem\'s eyes crimson—and Gray teleported him straight inside those walls with our mother!"\n\n' +
          'Brent rises slightly from cover, his hand steady on his rapier hilt, eyes sharp and serious: "Keep your voices down—and don\'t charge the gate yet. **We have a guy on the inside.**"',
        actions: [
          {
            label: 'Ask What Brent & Path Learned',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              // Step 19.2: Brent & Path mention they've learned a lot about Gray and what he's doing
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent & Path • The Truth About Gray',
                portrait: 'brent',
                speakerTone: 'brent',
                body:
                  'Path peers anxiously toward the silent iron gates before turning back to the two Llew brothers: "Our friend went in ahead of us to parley with Gray—and since we all broke out of your cellar, Brent and I have uncovered a *lot* about who Graham Greaves really is, what the Memory Plague is, and what he\'s actually been building."\n\n' +
                  'Brent nods grimly: "It goes way deeper than just your estate or that medallion, Hawke. Everything he\'s been doing across Teyrnas ties together."\n\n' +
                  'Orion frowns, gripping his war axe tightly as Hawke leans in: "Then tell us—what exactly did you two find out?"',
                actions: [
                  {
                    label: gameStore.hasCompletedBStory() ? 'Stand Ready for the Finale' : 'Hear Their Story',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      gameStore.seenStoryBeats.add('llew_stronghold_convergence_seen');

                      if (gameStore.hasCompletedBStory()) {
                        // B Story has ALREADY been played — skip flashback and merge directly into M Story!
                        cleanupAmbushSprites();
                        gameStore.startMergedStory();
                        this.scene.restart({
                          spawnPos: { x: gx + 860, y: gy - 155 },
                          facing: 'right',
                          mStoryStartCutscene: true,
                        });
                        return;
                      }

                      // B Story has NOT been played yet: trigger the "A Short Time Ago..." UI box ("The Hunters' Tale") launching B Story from Home Sweet Home!
                      this.transitioning = true;
                      this.dialogueOpen = true;
                      this.cameras.main.fadeOut(550, 0, 0, 0);
                      this.cameras.main.once(
                        Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                        () => {
                          cleanupAmbushSprites();
                          if (!this.scene.isActive('SouthernCoastScene')) return;
                          const vw = this.scale.width || 1280;
                          const vh = this.scale.height || 720;
                                this.cameras.main.resetFX();

                                const blackout = this.add
                                  .rectangle(vw * 0.5, vh * 0.5, vw + 120, vh + 120, 0x000000, 1)
                                  .setOrigin(0.5)
                                  .setScrollFactor(0)
                                  .setDepth(50000);

                                gameEvents.emit('ui:show-meanwhile-card', {
                                  heading: 'A Short Time Ago...',
                                  subtitle: 'Llew Estate • Underground Cellar',
                                  portraits: ['brent', 'path'],
                                  body:
                                    'Moments after Pemberton, Orion, and Hawke walked up the stone cellar stairs to chase their own lead, Brent Branwen and Path Dunning stood alone beside the dying embers.\n\n' +
                                    'From that quiet, uncertain breath begins the trail that led them to uncover the truth about Graham Greaves, the Memory Plague, and the man now walking inside Gray\'s Seaward Stronghold.',
                                  buttonLabel: "The Hunters' Tale",
                                  onComplete: () => {
                                    if (blackout.active) blackout.destroy();
                                    if (!this.scene.isActive('SouthernCoastScene')) return;
                                    gameStore.switchBackToBrentParty();
                                    gameStore.seenStoryBeats.add('jail_break_cellar_intro');
                                    gameStore.seenStoryBeats.add('jail_break_cells_unlocked');
                                    gameStore.seenStoryBeats.add('jail_break_campfire_done');
                                    gameStore.emitHudUpdate();
                                    void gameStore.saveNow();

                                    this.scene.start('LlewMansionScene', {
                                      roomId: 'cellar_cells',
                                      spawnPos: { x: 645, y: 615 },
                                      facing: 'up',
                                      postLlewWalkoutFlashback: true,
                                    });
                                  },
                                });
                              }
                            );
                    },
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
    };

    if (showCrouchingHunters) {
      this.interactives.push({
        id: 'coast_crouching_hunters',
        x: Math.round((brentHideX + pathHideX) * 0.5),
        y: Math.round((brentHideY + pathHideY) * 0.5) + 18,
        radius: 135,
        label: 'Approach Crouched Figures Behind the Cliffs',
        onInteract: () => triggerLlewStrongholdReunion(),
      });
    }

    this.interactives.push({
      id: 'coast_gray_stronghold_gate',
      x: gx,
      y: gy + 45,
      radius: 150,
      label: isLlewParty
        ? gameStore.isPembertonAbsent()
          ? "Inspect Gray's Seaward Stronghold Gates"
          : 'Inspect Warded Cliffside Gates'
        : gameStore.isRedStoryActive() || this.getUnboundWaystoneCount() >= 3
          ? 'Approach Gray\'s Seaward Stronghold Gates (Barrier Shattered!)'
          : 'Inspect Memory-Woven Barrier (Gray\'s Stronghold)',
      onInteract: () => {
        if (gameStore.isLlewPartyActive()) {
          if (gameStore.isPembertonAbsent()) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: "Hawke & Orion • Gray's Seaward Stronghold",
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'The violet ward is already gone, leaving the heavy iron gates of Gray\'s Seaward Stronghold standing ominously silent above the surf.\n\n' +
                'Hawke grips Orion\'s arm before he can step across the threshold: "Hold on, Orion—the ward\'s down, which means something\'s already moving inside. Charging through Gray\'s front gates with just the two of us is walking straight into a trap. We should scout the cliffs around here before we try rushing the gates."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }

          audioManager.playSfx('ward');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Warded Cliffside Fortress • Sealed Gates',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'High atop the sheer sea-cliffs rises a dark stone estate gatehouse framed by wrought-iron gates and twin burning braziers. A shimmering curtain of violet warding magic hums across the archway, turning aside every step.\n\n' +
              'Pemberton halts a pace from the glowing veil, narrowing his eyes at the swirling sigils: "A fortified cliffside keep sealed behind a barrier this dense... There\'s no family crest on the ironwork, no sentry on the wall, and not even a seam to pry open. Whoever built this didn\'t want visitors."\n\n' +
              'Orion cranes his neck to peer through the violet shimmer toward the dark stonework beyond: "Creepy place. Feels like something big is tucked away behind those walls, though—any idea whose keep this is, Pem?"\n\n' +
              'Pemberton shakes his head, eyes lingering on the humming runes: "Not a clue, Orion. There\'s no banner on the stone, no crest in the iron, and nothing like it in any House ledger I\'ve ever read. Whatever waits behind that wall, we\'re not getting through it—let\'s head back down the cliff road."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }
        if (gameStore.isRedStoryActive()) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: "Nick • Gray's Seaward Stronghold",
            portrait: 'nick',
            speakerTone: 'sullivan',
            body:
              'The heavy iron gates of Gray\'s Seaward Stronghold stand open above the surf.\n\n' +
              'Nick glances toward the keep: "If we need to check on the others inside the stronghold before heading back to the Starwell, we can slip right through the front hall."',
            actions: [
              {
                label: "Enter Gray's Seaward Stronghold",
                primary: true,
                onClick: () => {
                  if (this.transitioning) return;
                  this.transitioning = true;
                  audioManager.playSfx('ward');
                  gameEvents.emit('ui:close-dialogue');
                  this.cameras.main.fadeOut(300, 12, 10, 18);
                  this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.start('PrototypeRealmScene', {
                      realmId: 'gray_stronghold',
                      roomId: 'stronghold_vestibule',
                      returnPos: { x: gx + 190, y: gy + 115 },
                      facing: 'up',
                    });
                  });
                },
              },
              { label: 'Stay Outside', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
          return;
        }
        if (gameStore.isMergedStoryActive()) {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: "Hawke Llew • Gray's Seaward Stronghold",
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Hawke catches Brent by the sleeve before anyone steps into the open archway.\n\n' +
              '"Remember the plan, Branwen—walking straight through Gray\'s front doors is asking to get cornered. Let\'s stay clear of the main gate and **search around the cliffs and perimeter for a secret entrance**."',
            actions: [{ label: 'Search the Perimeter', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }
        const count = this.getUnboundWaystoneCount();
        const nickHere = gameStore.isNickActiveInParty();
        if (count < 3) {
          audioManager.playSfx('ward');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Gray\'s Seaward Stronghold • Sealed Barrier',
            portrait: nickHere ? 'nick' : 'brent',
            speakerTone: nickHere ? 'sullivan' : 'brent',
            body: nickHere
              ? `A shimmering wall of violet memory-threads hums across the stronghold gates, turning aside every step.\n\n` +
                `"We can't force our way through that weave, lads," Nick says, pointing back toward the headlands and coves. "Three Tidal Waystones along the coast anchor this barrier—we've unbound ${count}/3 so far. Follow the golden compass and World Map [M] to shatter the rest!"`
              : `A shimmering wall of violet memory-threads hums across the stronghold gates, turning aside every step.\n\n` +
                `"We can't force our way through that weave," Brent murmurs, glancing back toward the headlands and coves. "Three Tidal Waystones along the coast anchor this barrier—we've unbound ${count}/3 so far."`,
            actions: [{ label: 'Search the Coast for Waystones', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }

        const firstOpen = !gameStore.seenStoryBeats.has('coast_stronghold_unsealed');
        if (firstOpen) {
          gameStore.seenStoryBeats.add('coast_stronghold_unsealed');
          gameStore.stats.xp += 320;
          gameStore.stats.coin += 240;
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
        }
        audioManager.playSfx('victory');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Nick • A Quiet Parley',
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'With all three Tidal Waystones shattered, the violet barrier dissolves into drifting silver sea-mist. The heavy iron-bound gates of Gray\'s Seaward Stronghold stand unbarred.\n\n' +
            'Nick adjusts his collar with a calm, reassuring nod toward the lads: "Wait right here by the cliff edge, Brent and Path. I\'ll go in alone and try to speak with Gray first—I\'ve dealt with him before, and I can do it again."' +
            (firstOpen ? '\n\n✦ Quest Complete: Shattering the Seaward Wards!\n✦ Rewards: +320 XP & +240 Coin!' : ''),
          actions: [
            {
              label: 'Enter Gray\'s Seaward Stronghold (Nick Alone)',
              primary: true,
              onClick: () => {
                if (this.transitioning) return;
                this.transitioning = true;
                audioManager.playSfx('ward');
                gameEvents.emit('ui:close-dialogue');
                this.cameras.main.fadeOut(300, 12, 10, 18);
                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                  this.scene.start('PrototypeRealmScene', {
                    realmId: 'gray_stronghold',
                    roomId: 'stronghold_vestibule',
                    returnPos: { x: gx + 190, y: gy + 115 },
                    facing: 'up',
                    soloNick: true,
                  });
                });
              },
            },
            { label: 'Remain Outside for Now', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });

    // Hidden Cliffside Entrance to The Sunken Cloister of Echoes - Part 1 (gated until M Story begins!)
    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      const creviceX = gx + 218;
      const creviceY = gy + 365;
      const creviceDepth = Math.max(creviceY + 120, 26000);

      // Subtle shadowed stone cleft & luminous beacon ring at the cliffside opening
      const cleftShadow = this.add
        .ellipse(creviceX, creviceY - 12, 74, 46, 0x0e0a16, 0.72)
        .setStrokeStyle(2.5, 0xd8b8ff, 0.78)
        .setDepth(creviceDepth - 2);
      const cleftRing = this.add
        .ellipse(creviceX, creviceY - 12, 92, 58, 0xc8a4ff, 0.14)
        .setStrokeStyle(2, 0xffe69c, 0.85)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(creviceDepth - 1);
      this.tweens.add({
        targets: cleftRing,
        scaleX: { from: 0.9, to: 1.24 },
        scaleY: { from: 0.9, to: 1.24 },
        alpha: { from: 0.88, to: 0.25 },
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      void cleftShadow;

      const creviceGlow = this.textures.exists('soft_glow')
        ? this.add
            .image(creviceX, creviceY - 22, 'soft_glow')
            .setTint(0xdfc4ff)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(164, 120)
            .setAlpha(0.55)
            .setDepth(creviceDepth)
        : null;
      if (creviceGlow) {
        this.tweens.add({
          targets: creviceGlow,
          alpha: { from: 0.42, to: 0.85 },
          scaleX: { from: creviceGlow.scaleX * 0.92, to: creviceGlow.scaleX * 1.16 },
          scaleY: { from: creviceGlow.scaleY * 0.92, to: creviceGlow.scaleY * 1.16 },
          duration: 1900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      if (this.textures.exists('sparkle_star')) {
        const shimmerOffsets = [
          { dx: 0, dy: -26, tint: 0xfff6c8, scale: 0.68, dur: 1350, delay: 0 },
          { dx: -26, dy: -14, tint: 0xe2c8ff, scale: 0.52, dur: 1650, delay: 280 },
          { dx: 24, dy: -34, tint: 0xffe49e, scale: 0.54, dur: 1500, delay: 560 },
          { dx: -14, dy: -46, tint: 0xffffff, scale: 0.46, dur: 1750, delay: 840 },
          { dx: 30, dy: -8, tint: 0xd4b6ff, scale: 0.48, dur: 1600, delay: 1120 },
          { dx: -4, dy: 4, tint: 0xffeba8, scale: 0.44, dur: 1450, delay: 400 },
        ];
        for (const sh of shimmerOffsets) {
          const star = this.add
            .image(creviceX + sh.dx, creviceY + sh.dy, 'sparkle_star')
            .setTint(sh.tint)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(sh.scale)
            .setAlpha(0.45)
            .setDepth(creviceDepth + 2);
          this.tweens.add({
            targets: star,
            alpha: { from: 0.35, to: 1.0 },
            scale: { from: sh.scale * 0.72, to: sh.scale * 1.35 },
            angle: 90,
            duration: sh.dur,
            delay: sh.delay,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }

      this.interactives.push({
        id: 'coast_sunken_cloister_secret_entrance',
        x: creviceX,
        y: creviceY,
        radius: 118,
        label: 'Slip into the Hidden Cliffside Crevice (Sunken Cloister of Echoes)',
        onInteract: () => {
          audioManager.playSfx('ward');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke & Brent • Hidden Cliffside Crevice',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Tucked beneath the southern sea-cliffs—completely hidden from Gray\'s front archway—a narrow stone cleft opens onto ancient pale-marble steps lit by drifting violet-amber lanterns.\n\n' +
              'Hawke peers down the carved stair with a sharp grin: "There it is! Old First Vigil masonry running right underneath Gray\'s stronghold."\n\n' +
              'Brent draws his rapier as Path and Orion step up beside them: "Stay tight, everyone. Let\'s slip into **The Sunken Cloister of Echoes**."',
            actions: [
              {
                label: 'Enter The Sunken Cloister of Echoes',
                primary: true,
                onClick: () => {
                  if (this.transitioning) return;
                  this.transitioning = true;
                  audioManager.playSfx('ward');
                  gameEvents.emit('ui:close-dialogue');
                  this.cameras.main.fadeOut(320, 12, 10, 18);
                  this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.start('PrototypeRealmScene', {
                      realmId: 'sunken_cloister',
                      roomId: 'cloister_south_entry',
                      returnPos: {
                        x: Math.round(Math.min(this.player.x, creviceX - 68)),
                        y: Math.round(Math.min(this.player.y, creviceY - 38)),
                      },
                      facing: 'up',
                    });
                  });
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      });
    }
  }

  private launchMStoryConvergenceDialogue(onDone?: () => void): void {
    gameStore.startMergedStory();
    if (!this.mStoryOrionSprite && this.companion) {
      const ox = this.companion.x - 58;
      const oy = this.companion.y + 6;
      const orionTex = this.textures.exists('orion') ? 'orion' : 'orion_front';
      this.mStoryOrionFacing = this.playerFacing;
      this.mStoryOrionShadow = this.add.image(ox, oy - 2, 'ground_shadow').setScale(0.84, 0.56).setDepth(oy - 2);
      this.mStoryOrionSprite = this.add.sprite(ox, oy, orionTex).setOrigin(0.5, 1).setDepth(oy);
      this.applyMStoryBrotherVisual(this.mStoryOrionSprite, 'orion', this.mStoryOrionFacing, false, false);
    }
    if (!this.mStoryHawkeSprite && this.companion) {
      const hx = this.companion.x - 116;
      const hy = this.companion.y + 12;
      const hawkeTex = this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';
      this.mStoryHawkeFacing = this.playerFacing;
      this.mStoryHawkeShadow = this.add.image(hx, hy - 2, 'ground_shadow').setScale(0.8, 0.54).setDepth(hy - 2);
      this.mStoryHawkeSprite = this.add.sprite(hx, hy, hawkeTex).setOrigin(0.5, 1).setDepth(hy);
      this.applyMStoryBrotherVisual(this.mStoryHawkeSprite, 'hawke', this.mStoryHawkeFacing, false, false);
    }
    this.refreshStrongholdBarrierVisuals();
    audioManager.playSfx('victory');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Stronghold Gates • Brent, Path, Orion & Hawke',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'With both trails finally converged outside the unsealed gates of Gray\'s Seaward Stronghold, **Brent, Path, Orion, and Hawke** stand shoulder to shoulder as a single four-man party.\n\n' +
        'Brent glances up at the tall wrought-iron doors standing open now that the Tidal Waystone barrier has fallen: "The wards are down and the doors are wide open. Nick\'s already inside—if we push in together right now, we can back him up and bring Sullivan, Pemberton, and your mother out."',
      actions: [
        {
          label: 'Hear Hawke Out',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hawke Llew • Not Through the Front Doors',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'Hawke holds up a hand, shaking his head sharply as he eyes the dark stone foyer beyond the archway: "Hold on, Branwen—walking straight through Gray\'s front doors is a terrible idea. Even with the barrier shattered, every corridor and rune in that entrance hall is built to funnel intruders into a trap."\n\n' +
                'Orion hefts his war axe, nodding grimly: "Hawke\'s right. Gray built this fortress straight into the sea-cliffs—there has to be a drainage grate, sea-cave cleft, or **secret entrance** tucked somewhere around the perimeter."\n\n' +
                'Path steps up beside Brent with quiet resolve: "Then let\'s stay out of sight of the main archway and **search around Gray\'s Seaward Stronghold for a secret entrance**!"\n\n' +
                '✦ **United Party Active:** **Brent, Path, Orion & Hawke**.',
              actions: [
                {
                  label: 'Search Around the Stronghold',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    gameEvents.emit('ui:show-toast', "Search around Gray's Stronghold for a secret entrance!");
                    if (onDone) onDone();
                  },
                },
              ],
            } as DialoguePayload);
          },
        },
      ],
    } as DialoguePayload);
  }

  private refreshStrongholdBarrierVisuals(): void {
    const isLlewParty = gameStore.isLlewPartyActive();
    const pemAbsent = isLlewParty && gameStore.isPembertonAbsent();
    const shattered =
      pemAbsent ||
      gameStore.isMergedStoryActive() ||
      gameStore.isRedStoryActive() ||
      (!isLlewParty && this.getUnboundWaystoneCount() >= 3);
    for (const obj of this.barrierVisuals) {
      if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Arc).setVisible === 'function') {
        (obj as Phaser.GameObjects.Arc).setVisible(!shattered);
      }
    }
    const gateInter = this.interactives.find((i) => i.id === 'coast_gray_stronghold_gate');
    if (gateInter) {
      gateInter.label = isLlewParty
        ? pemAbsent
          ? "Inspect Gray's Seaward Stronghold Gates"
          : 'Inspect Warded Cliffside Gates'
        : shattered
          ? 'Approach Gray\'s Seaward Stronghold Gates (Barrier Shattered!)'
          : 'Inspect Memory-Woven Barrier (Gray\'s Stronghold)';
    }
  }

  private isNearTrail(x: number, y: number, pad = 75): boolean {
    for (const seg of this.trailSegments) {
      const dx = seg.x2 - seg.x1;
      const dy = seg.y2 - seg.y1;
      const lenSq = dx * dx + dy * dy || 1;
      const t = Phaser.Math.Clamp(((x - seg.x1) * dx + (y - seg.y1) * dy) / lenSq, 0, 1);
      const px = seg.x1 + t * dx;
      const py = seg.y1 + t * dy;
      if (Math.hypot(x - px, y - py) < seg.halfW + pad) return true;
    }
    return false;
  }

  /**
   * Returns effective dry-land west/east X bounds at a given Y, matching the visual
   * southwest ocean curve (getSoftCornerX) so collision and beach items never extend into the sea.
   */
  private getEffectiveCoastBoundsAtY(y: number): { minX: number; maxX: number } {
    const b = getSouthernCoastBoundsAtY(y);
    const curveStartY = 13580;
    const curveEndY = 15250;
    if (y > curveStartY) {
      const t = Phaser.Math.Clamp((y - curveStartY) / (curveEndY - curveStartY), 0, 1);
      const smooth = t * t * (3 - 2 * t);
      return { minX: b.minX + smooth * 1450, maxX: b.maxX };
    }
    return b;
  }

  /**
   * Builds the impressive storybook-styled sunken astral observatory ruin around
   * The Sunken Starwell entrance ({ x: 6450, y: 2950 }) — pure obsidian/slate stone rings,
   * broken observatory arches, inlaid silver constellations, and mossy star-carved pillars (no sea theme).
   */
  private buildSunkenStarwellEntrance(): void {
    const sx = SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell.x;
    const sy = SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell.y;

    // 1. Soft ground shadow beneath the bespoke storybook sunken astral observatory ruin (no procedural circles/placeholder shapes)
    if (this.textures.exists('ground_shadow')) {
      this.add
        .image(sx, sy + 24, 'ground_shadow')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(590, 270)
        .setAlpha(0.36)
        .setDepth(-83);
    }

    // 2. Centerpiece bespoke storybook sunken astral observatory ruin sprite (stone rings, broken arches & descending stairs)
    if (this.textures.exists('props_sunken_starwell_ruin')) {
      this.add
        .image(sx, sy + 8, 'props_sunken_starwell_ruin')
        .setOrigin(0.5, 0.56)
        .setDisplaySize(540, 540)
        .setDepth(sy - 30);
    }

    // Subtle pale silver-indigo starlight oculus glow rising from the sunken stairwell (no sea theme)
    if (this.textures.exists('collectable_halo')) {
      const oculusGlow = this.add
        .image(sx, sy - 6, 'collectable_halo')
        .setTint(0x9fb8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.45)
        .setAlpha(0.32)
        .setDepth(sy - 20);
      this.tweens.add({
        targets: oculusGlow,
        alpha: { from: 0.22, to: 0.44 },
        scale: { from: 1.38, to: 1.56 },
        duration: 2800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 3. Outer ring of 6 weathered, mossy star-carved obsidian observatory pillars (southern approach kept wide open!)
    const pillarPositions: Array<{ dx: number; dy: number; scale: number; flip: boolean }> = [
      { dx: -345, dy: -40, scale: 1.02, flip: false },
      { dx: -245, dy: -195, scale: 0.94, flip: true },
      { dx: 245, dy: -195, scale: 0.96, flip: false },
      { dx: 345, dy: -40, scale: 1.02, flip: true },
      { dx: -275, dy: 155, scale: 0.92, flip: false },
      { dx: 275, dy: 155, scale: 0.92, flip: true },
    ];
    for (const p of pillarPositions) {
      const px = sx + p.dx;
      const py = sy + p.dy;
      if (this.textures.exists('ground_shadow')) {
        this.add.image(px, py - 2, 'ground_shadow').setScale(0.92, 0.56).setAlpha(0.32).setDepth(py - 4);
      }
      if (this.textures.exists('props_starwell_pillar')) {
        this.add
          .image(px, py, 'props_starwell_pillar')
          .setOrigin(0.5, 0.92)
          .setScale(p.scale)
          .setFlipX(p.flip)
          .setDepth(py);
      }
      this.blockers.push({ x: px, y: py - 14, r: 42 });
    }

    // 4. Floating storybook landmark title badge
    this.add
      .text(sx, sy - 235, '✦ The Sunken Starwell (Lv. 18–20) ✦', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#dce6ff',
        backgroundColor: 'rgba(18, 22, 36, 0.88)',
        padding: { x: 11, y: 5 },
        stroke: '#090c18',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(sy + 40);

    // 5. Interactive stairwell descent into PrototypeRealmScene ('sunken_starwell')
    this.interactives.push({
      id: 'coast_sunken_starwell_entrance',
      x: sx,
      y: sy + 76,
      radius: 155,
      label: 'Descend into The Sunken Starwell (Lv. 18–20)',
      onInteract: () => {
        if (this.transitioning) return;
        audioManager.playSfx('click');
        const isLlew = gameStore.isLlewPartyActive();
        const pemAbsent = isLlew && gameStore.isPembertonAbsent();
        const nickPresent = !isLlew && gameStore.isNickActiveInParty();
        const recovered = gameStore.seenStoryBeats.has('starwell_artifact_recovered');

        if (isLlew) {
          const seen = gameStore.seenStoryBeats;
          const hasStarwellObjective =
            seen.has('llew_story_dispatch_recovered') ||
            seen.has('llew_story_saltport_brawl_won') ||
            seen.has('llew_story_saltport_brawl_active_lock');
          if (!hasStarwellObjective) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Pemberton Llew • Ancient Obsidian Ruin',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'Weathered obsidian rings and star-carved pillars encircle a deep spiral stairwell descending into pale, silent shadow.\n\n' +
                'Pemberton pauses at the top step and shakes his head: "An intriguing ruin, brothers, but this is not where we are supposed to be heading yet. Let us stay on our current lead before we go delving into forgotten vaults."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
        }

        if (!isLlew && gameStore.isMergedStoryActive()) {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Orion Llew • The Sunken Starwell',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              'Weathered obsidian rings and star-carved pillars encircle a deep spiral stairwell descending into pale, silent shadow.\n\n' +
              'Orion shakes his head grimly: "Trust us on this, Brent—Hawke and I have already been down in **The Sunken Starwell**, and it is not a place anyone needs to revisit. Let’s keep our eyes on the Stronghold."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }

        if (!isLlew && !gameStore.isMergedStoryActive() && !gameStore.isRedStoryActive()) {
          const nickSpeakerPortrait: PortraitId = gameStore.seenStoryBeats.has('branwen_home_nick_face_revealed')
            ? 'nick_revealed'
            : 'nick';
          gameEvents.emit('ui:show-dialogue', {
            speaker: nickPresent ? 'Nick • The Sunken Starwell' : 'Brent Branwen • Ancient Obsidian Ruin',
            portrait: nickPresent ? nickSpeakerPortrait : 'brent',
            speakerTone: 'brent',
            body: nickPresent
              ? 'Weathered obsidian rings and star-carved pillars encircle a deep spiral stairwell descending into pale, silent shadow.\n\n' +
                'Nick holds up a hand at the top step, his expression unusually serious: "Whoa—hold on there, lads. That’s **The Sunken Starwell**—an old First Vigil astral observatory built over a deep seam in the Veil. We probably shouldn’t head down that way just yet."'
              : 'Weathered obsidian rings and star-carved pillars encircle a deep spiral stairwell descending into pale, silent shadow.\n\n' +
                'Brent pauses at the top step: "Nick warned us about **The Sunken Starwell**—an old First Vigil observatory over a seam in the Veil. We probably shouldn’t head down that way just yet; let’s stick to our current lead."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
          return;
        }

        const enterStarwell = () => {
          if (this.transitioning) return;
          this.transitioning = true;
          audioManager.playSfx('ward');
          gameEvents.emit('ui:close-dialogue');
          this.cameras.main.fadeOut(280, 10, 12, 24);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start('PrototypeRealmScene', {
              realmId: 'sunken_starwell',
              roomId: 'starwell_entry',
              returnPos: { x: sx, y: sy + 215 },
              facing: 'up',
            });
          });
        };

        gameEvents.emit('ui:show-dialogue', {
          speaker: 'The Sunken Starwell • Ancient Astral Observatory (Lv. 18–20)',
          portrait: isLlew ? (pemAbsent ? 'orion' : 'pemberton') : nickPresent ? 'nick' : 'brent',
          speakerTone: isLlew ? 'llew' : 'brent',
          body: isLlew
            ? pemAbsent
              ? (recovered
                  ? 'Weathered obsidian stone rings and mossy star-carved pillars encircle the silent spiral stairwell descending into **The Sunken Starwell**.\n\n' +
                    'Orion\'s jaw tightens as he gazes down into the pale silver starlight: "We already claimed that medallion down there—and we\'re going to bring Pem back, Hawke. Until then, the vaults are still open if we need to sweep any remaining chambers."'
                  : 'Broken observatory arches and mossy obsidian pillars ring a sunken spiral staircase carved with faded silver constellations. Cold, dry air rises from below—completely untouched by the sea.\n\n' +
                    'Orion hefts his war axe beside Hawke: "An ancient astral observatory... cold and quiet without Pem here. Stay close, little brother—let\'s see what\'s waiting down there."')
              : (recovered
                  ? 'Weathered obsidian stone rings and mossy star-carved pillars encircle the silent spiral stairwell descending into **The Sunken Starwell**.\n\n' +
                    'Pemberton gazes down into the pale silver starlight: "We have already claimed the Gifting Ritual Medallion, though the vaults remain open if we wish to search any remaining chambers."'
                  : 'Broken observatory arches and mossy obsidian pillars ring a sunken spiral staircase carved with faded silver constellations. Cold, dry air rises from below—completely untouched by the sea.\n\n' +
                    'Pemberton studies the inlaid star-charts, his voice low: "An ancient astral observatory... the old site of the Gifting Ritual. Whatever artifact waits down there, it won\'t be unguarded. Ready your steel, brothers."')
            : nickPresent
              ? 'Weathered obsidian rings and broken observatory arches surround a descending spiral stairwell lit by pale silver starlight—completely free of coastal salt or tide.\n\n' +
                'Nick pauses at the top step, his gaze distant and grim: "The Sunken Starwell... Gray used to conduct his earliest Gifting Rituals down here before he abandoned it and locked the deepest chamber. Whatever still lingers in those obsidian vaults is dangerous, lads—stay sharp."'
              : 'Weathered obsidian rings and mossy star-carved pillars frame a spiral stairwell plunging deep beneath the headland into pale, silent starlight.\n\n' +
                'Brent rests a hand on his rapier hilt: "An underground observatory—no sea-salt, no tide, just ancient slate and faded constellations. Ready to see what\'s hidden down there, Path?"\n\n' +
                'Path tightens his grip on his staff: "Right behind you, Cutlass—keep your wards close."',
          actions: [
            {
              label: 'Descend into The Sunken Starwell (Lv. 18–20)',
              primary: true,
              onClick: () => enterStarwell(),
            },
            { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });
  }

  /**
   * L Story ONLY: After riding a little way down the coastal road into the Southern Coastlands,
   * the Llew brothers discover Pemberton's courier Davin, robbed and roughed up by Captain Brinehook Garrick.
   */
  private buildLlewCourierEncounter(): void {
    if (!gameStore.isLlewPartyActive() || gameStore.isPembertonAbsent()) {
      this.llewCourierTriggerPos = null;
      this.llewCourierTriggered = true;
      return;
    }
    const cy = 2480;
    const cx = Math.round(getSouthernCoastRoadX(cy) + 122);
    this.llewCourierTriggerPos = { x: cx, y: cy };
    this.llewCourierTriggered = gameStore.seenStoryBeats.has('llew_story_courier_callum_met');

    if (this.textures.exists('ground_shadow')) {
      this.add.image(cx, cy - 2, 'ground_shadow').setScale(0.84, 0.54).setDepth(cy - 2);
    }
    const courierTex = this.textures.exists('npc_courier_callum_sheet')
      ? 'npc_courier_callum_sheet'
      : 'npc_courier_callum';
    if (this.textures.exists(courierTex)) {
      const sp = this.add
        .sprite(cx, cy, courierTex, 0)
        .setOrigin(0.5, 1)
        .setScale(courierTex === 'npc_courier_callum_sheet' ? 1.06 : 0.52)
        .setFlipX(true)
        .setDepth(cy);
      if (courierTex === 'npc_courier_callum_sheet' && this.anims.exists('courier-callum-idle')) {
        sp.play('courier-callum-idle');
      }
    }

    this.add
      .text(cx, cy - 142, 'Davin • House Llew Courier', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13px',
        color: '#ffe9b8',
        backgroundColor: 'rgba(24, 20, 32, 0.86)',
        padding: { x: 8, y: 3 },
        stroke: '#0d0914',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(cy + 10);

    this.interactives.push({
      id: 'llew_courier_davin',
      x: cx,
      y: cy + 16,
      radius: 125,
      label: 'Check on Davin (Pemberton\'s Courier)',
      onInteract: () => this.openLlewCourierDialogue(),
    });
  }

  private openLlewCourierDialogue(): void {
    const alreadyMet = gameStore.seenStoryBeats.has('llew_story_courier_callum_met');
    audioManager.playSfx('click');

    if (alreadyMet) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Davin • House Llew Courier',
        portrait: 'courier_callum',
        speakerTone: 'llew',
        body:
          'Davin sits propped against a dry milestone, the fresh tonic Pemberton gave him already restoring color to his bruised face.\n\n' +
          '"I\'m feeling much steadier, Lord Pemberton—truly, thank you for the tonic and the coin. That hulking pirate who jumped me boasted he was drinking at **The Salted Anchor** tavern down in **Saltport Harbor**. Please be careful—he brought a whole crew of cutthroats with him!"',
        actions: [{ label: 'Rest Easy, Davin', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }

    this.llewCourierTriggered = true;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew • A Familiar Face on the Road',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'Beside the windswept coastal road, a young man in a dusty slate-blue House Llew courier coat leans heavily against a milestone, clutching his bruised shoulder with a torn, empty dispatch satchel at his hip.\n\n' +
        'Pemberton\'s composed mask breaks into immediate, genuine alarm as he drops straight to one knee beside him: "**Davin!** Good heavens, man—what happened to you? Don\'t try to stand yet, let me look at that shoulder."\n\n' +
        'Pemberton gently presses a healing cordial into Davin\'s hands and drapes a clean linen wrap over his scraped forearm: "Drink this slowly. You\'ve served House Llew faithfully for years—I won\'t have you bleeding on a coastal ditch."',
      actions: [
        {
          label: 'Hear Davin\'s Report',
          primary: true,
          onClick: () => {
            audioManager.playSfx('heal');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Davin • House Llew Courier',
              portrait: 'courier_callum',
              speakerTone: 'llew',
              body:
                'Davin exhales in shaky relief, taking a grateful sip of the cordial: "Lord Pemberton... Lord Orion, Lord Hawke—thank the stars it\'s you. I\'m sorry, my lord... I failed you."\n\n' +
                '"I had it! I secured the exact information you sent me south to find—the map and bearings to the ancient artifact! I was riding back up the peninsula to meet you when the **pirate boss out of Saltport Harbor** caught wind of my seal, ambushed me on the road, roughed me up, and stole the dispatch right out of my satchel!"\n\n' +
                '"He laughed and bragged he\'d be drinking at **The Salted Anchor** tavern in **Saltport Harbor** if any \'velvet-collared lords\' wanted to come beg for it back!"',
              actions: [
                {
                  label: 'Reassure Davin & Set Course for The Salted Anchor',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameStore.seenStoryBeats.add('llew_story_courier_callum_met');
                    this.refreshHarborQuestBadge();
                    gameStore.emitHudUpdate();
                    void gameStore.saveNow();
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Pemberton Llew • Head for The Salted Anchor',
                      portrait: 'pemberton',
                      speakerTone: 'llew',
                      body:
                        'Pemberton places a steady, reassuring hand on Davin\'s good shoulder and tucks a generous pouch of travel silver into his coat: "You did *not* fail us, Davin. You survived an ambush and got word to us—that is more than enough. Rest here until your legs are steady, then ride straight home to the estate with my thanks."\n\n' +
                        'Rising to his feet, Pemberton\'s eyes flash cold silver as Orion and Hawke step up beside him: "As for this pirate boss in **Saltport Harbor**... let us pay **The Salted Anchor** tavern a visit and recover what belongs to House Llew."\n\n' +
                        '✦ Story Quest Updated: **The Salted Anchor** — Head directly to The Salted Anchor tavern in Saltport Harbor (marked on your World Map & golden compass)!',
                      actions: [
                        {
                          label: 'Head for The Salted Anchor',
                          primary: true,
                          onClick: () => {
                            gameEvents.emit('ui:close-dialogue');
                            gameEvents.emit(
                              'ui:show-toast',
                              '✦ Story Quest Updated: The Salted Anchor — Follow the compass & World Map to the harbor tavern!'
                            );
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

  private refreshHarborQuestBadge(tavXOverride?: number, tavYOverride?: number): void {
    if (!this.harborQuestBadge || !this.harborQuestBadge.active || !gameStore.isLlewPartyActive()) return;
    const seen = gameStore.seenStoryBeats;
    const mapRecovered =
      seen.has('llew_story_dispatch_recovered') ||
      seen.has('llew_story_saltport_brawl_won') ||
      seen.has('llew_story_saltport_brawl_active_lock');
    if (mapRecovered) {
      this.harborQuestBadge.setVisible(false);
      this.harborQuestBadgeTween?.stop();
      this.harborQuestBadgeTween = null;
      return;
    }

    const hx = SOUTHERN_COAST_QUEST_COORDS.harborTown.x;
    const hy = SOUTHERN_COAST_QUEST_COORDS.harborTown.y;
    const tavX = tavXOverride ?? hx - 390;
    const tavY = tavYOverride ?? hy - 130;

    const pointingToTavern = seen.has('llew_story_courier_callum_met');
    const davinPos = this.llewCourierTriggerPos ?? SOUTHERN_COAST_QUEST_COORDS.courierDavin;
    const title = pointingToTavern
      ? 'The Salted Anchor'
      : seen.has('llew_story_barrier_shattered')
        ? 'Speak with Courier Davin'
        : seen.has('llew_story_finch_prototype_accepted')
          ? 'The Barrier & Prototype'
          : 'House & Honor';
    const bx = pointingToTavern ? tavX : davinPos.x;
    const by = pointingToTavern ? tavY - 418 : davinPos.y - 184;

    this.harborQuestBadge.setVisible(true).setText(`★ ${title}`).setPosition(bx, by).setDepth(by + 450);
    this.harborQuestBadgeTween?.stop();
    this.harborQuestBadgeTween = this.tweens.add({
      targets: this.harborQuestBadge,
      y: by - 8,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private openSaltedAnchorArrivalDialogue(enterSaltedAnchor?: () => void): void {
    this.saltedAnchorArrivalTriggered = true;
    gameStore.seenStoryBeats.add('llew_story_salted_anchor_first_entry_seen');
    void gameStore.saveNow();
    audioManager.playSfx('click');

    const hx = SOUTHERN_COAST_QUEST_COORDS.harborTown.x;
    const hy = SOUTHERN_COAST_QUEST_COORDS.harborTown.y;
    const tavX = hx - 390;
    const tavY = hy - 130;
    const goInside =
      enterSaltedAnchor ??
      (() => {
        if (this.transitioning) return;
        this.transitioning = true;
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
        this.cameras.main.fadeOut(220, 18, 14, 10);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('InteriorScene', {
            interiorId: 'salted_anchor',
            returnScene: 'SouthernCoastScene',
            returnPos: { x: Math.round(tavX + 96), y: Math.round(tavY + 58) },
            facing: 'up',
          });
        });
      });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'House Llew • Saltport Overrun',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'Arriving outside the heavy oak doors of The Salted Anchor, Hawke glances back across the harbor square—cutthroats swaggering along the quay while honest townsfolk huddle behind shuttered windows.\n\n' +
        'Hawke whistles under his breath: "By the stars... Saltport Harbor is crawling with pirates! They\'re treating the whole town like their private den."\n\n' +
        'Orion grips the haft of his war axe, his brow dark: "Look at the townsfolk—half of \'em won\'t even step off their porches while these bullies are running wild."\n\n' +
        'Pemberton\'s expression hardens to cold steel as his hand rests on his twin rapiers: "Unacceptable. A coastal port of Teyrnas overrun by common sea-ruffians—and our own courier robbed on the road besides. Let us step inside The Salted Anchor and confront their boss."',
      actions: [
        {
          label: 'Enter The Salted Anchor',
          primary: true,
          onClick: () => goInside(),
        },
        ...(enterSaltedAnchor
          ? []
          : [{ label: 'Look Around First', onClick: () => gameEvents.emit('ui:close-dialogue') }]),
      ],
    } as DialoguePayload);
  }

  private buildCoastalFloraAndRocks(): void {
    const hasMarram = this.textures.exists('props_coastal_marram_grass');
    const hasGorse = this.textures.exists('props_coastal_gorse');
    const hasHeather = this.textures.exists('props_coastal_heather_thrift');
    const hasScrub = this.textures.exists('props_coastal_salt_scrub');
    const hasCliff = this.textures.exists('props_coastal_cliff_outcrop');
    const hasTidepool = this.textures.exists('props_coastal_tidepool');
    const rockKeys = ['props_boulder_granite', 'props_boulder_moss', 'props_boulder'].filter((k) => this.textures.exists(k));

    const harbor = SOUTHERN_COAST_QUEST_COORDS.harborTown;
    const stronghold = SOUTHERN_COAST_QUEST_COORDS.grayStronghold;
    const starwell = SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell;

    const isOnDryLand = (sx: number, sy: number, sidePad = 90, southPad = 140): boolean => {
      const b = this.getEffectiveCoastBoundsAtY(sy);
      if (sx < b.minX + sidePad || sx > b.maxX - sidePad) return false;
      if (sy > getSouthernCoastShorelineY(sx) - Math.max(southPad, 80)) return false;
      return true;
    };

    const isClear = (sx: number, sy: number, minRoad = 210): boolean => {
      if (!isOnDryLand(sx, sy, 220, 460)) return false;
      if (Math.abs(sx - getSouthernCoastRoadX(sy)) < minRoad) return false;
      if (this.isNearTrail(sx, sy, 62)) return false;
      if (Math.hypot(sx - harbor.x, sy - harbor.y) < 1040) return false;
      if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 520) return false;
      if (Math.hypot(sx - starwell.x, sy - starwell.y) < 540) return false;
      // Keep the windswept First Vigil Lighthouse bluff clear of random scatter
      if (Math.hypot(sx - 6280, sy - 9850) < 420) return false;
      if (this.interactives.some((inter) => Math.hypot(sx - inter.x, sy - inter.y) < 230)) return false;
      return true;
    };

    // 1. Dramatic Welsh slate coastal cliff outcrops set inland on the western & eastern headland bluffs (never in the ocean!)
    if (hasCliff) {
      for (let i = 0; i < 42; i++) {
        const sy = 700 + (i / 42) * 12400 + (this.hash(i * 17.3) - 0.5) * 180;
        const b = getSouthernCoastBoundsAtY(sy);
        const onWest = i % 2 === 0;
        const sx = onWest
          ? b.minX + 245 + this.hash(i * 9.7) * 180
          : b.maxX - 245 - this.hash(i * 11.3) * 180;
        if (!isOnDryLand(sx, sy, 220, 560)) continue;
        if (Math.hypot(sx - harbor.x, sy - harbor.y) < 960) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 560) continue;
        if (Math.hypot(sx - 6280, sy - 9850) < 420) continue;
        if (this.interactives.some((inter) => Math.hypot(sx - inter.x, sy - inter.y) < 260)) continue;
        const sc = 0.52 + this.hash(i * 21.1) * 0.24;
        this.add
          .image(sx, sy, 'props_coastal_cliff_outcrop')
          .setOrigin(0.5, 0.9)
          .setScale(sc)
          .setFlipX(!onWest)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 16, r: Math.round(68 * sc) });
      }
    }

    // 1b. Bunched-up natural coastal tree groves & wind-sheltered copses across open headlands (strictly clear of roads & water)
    const hasHawthorn = this.textures.exists('props_coastal_hawthorn_thicket');
    const hasCairn = this.textures.exists('props_coastal_boundary_cairn');
    const hasPine = this.textures.exists('props_pine_tree');
    const hasTree = this.textures.exists('props_tree');
    const groveTreePool: Array<{ key: string; minSc: number; maxSc: number; blockR: number }> = [];
    if (hasHawthorn) groveTreePool.push({ key: 'props_coastal_hawthorn_thicket', minSc: 0.42, maxSc: 0.62, blockR: 26 });
    if (hasPine) groveTreePool.push({ key: 'props_pine_tree', minSc: 0.44, maxSc: 0.64, blockR: 24 });
    if (hasTree) groveTreePool.push({ key: 'props_tree', minSc: 0.40, maxSc: 0.56, blockR: 26 });
    if (hasScrub) groveTreePool.push({ key: 'props_coastal_salt_scrub', minSc: 0.36, maxSc: 0.50, blockR: 20 });

    if (groveTreePool.length > 0) {
      for (let g = 0; g < 36; g++) {
        const gy = 820 + (g / 36) * 11900 + (this.hash(g * 37.1 + 4.2) - 0.5) * 340;
        const b = getSouthernCoastBoundsAtY(gy);
        const roadX = getSouthernCoastRoadX(gy);
        const preferWest = g % 2 === 0;
        const minSpan = preferWest ? b.minX + 340 : Math.min(b.maxX - 360, roadX + 360);
        const maxSpan = preferWest ? Math.max(b.minX + 380, roadX - 360) : b.maxX - 340;
        if (maxSpan <= minSpan + 80) continue;
        const gx = minSpan + this.hash(g * 53.7 + 9.1) * (maxSpan - minSpan);
        if (!isClear(gx, gy, 280)) continue;

        // Cluster 3–6 bunched-up trees closely together for lush, realistic coastal copses
        const treeCount = 3 + Math.floor(this.hash(g * 19.3 + 2.7) * 4);
        for (let t = 0; t < treeCount; t++) {
          const ang = (t / treeCount) * Math.PI * 2 + this.hash(g * 11.7 + t * 5.3) * 0.9;
          const rad = t === 0 ? 0 : 28 + this.hash(g * 23.9 + t * 7.1) * 58;
          const tx = gx + Math.cos(ang) * rad * 1.15;
          const ty = gy + Math.sin(ang) * rad * 0.72;
          if (!isClear(tx, ty, 225)) continue;

          const pick = groveTreePool[Math.floor(this.hash(g * 41.3 + t * 13.1) * groveTreePool.length)];
          const sc = pick.minSc + this.hash(g * 17.9 + t * 6.7) * (pick.maxSc - pick.minSc);
          this.add
            .image(tx, ty + 2, 'ground_shadow')
            .setScale(sc * 2.3, sc * 0.95)
            .setAlpha(0.24)
            .setDepth(ty - 3);
          this.add
            .image(tx, ty, pick.key)
            .setOrigin(0.5, 0.92)
            .setScale(sc)
            .setFlipX(this.hash(g * 8.3 + t * 3.7) > 0.5)
            .setDepth(ty);
          this.blockers.push({ x: tx, y: ty - 8, r: Math.round(pick.blockR * (sc / 0.5)) });
        }

        // Natural undergrowth ringing the grove: golden gorse, coastal heather, and marram grass
        const underCount = 4 + Math.floor(this.hash(g * 29.1 + 1.4) * 4);
        for (let u = 0; u < underCount; u++) {
          const ang = (u / underCount) * Math.PI * 2 + this.hash(g * 7.1 + u * 4.3) * 0.8;
          const rad = 46 + this.hash(g * 13.3 + u * 9.7) * 64;
          const ux = gx + Math.cos(ang) * rad * 1.15;
          const uy = gy + Math.sin(ang) * rad * 0.75;
          if (!isClear(ux, uy, 200)) continue;
          const uRoll = this.hash(g * 31.7 + u * 11.3);
          if (uRoll < 0.38 && hasGorse) {
            const sc = 0.24 + this.hash(g * 6.1 + u * 2.9) * 0.14;
            this.add.image(ux, uy, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(sc).setFlipX(u % 2 === 0).setDepth(uy);
          } else if (uRoll < 0.72 && hasMarram) {
            const sc = 0.22 + this.hash(g * 5.3 + u * 4.7) * 0.14;
            this.add.image(ux, uy, 'props_coastal_marram_grass').setOrigin(0.5, 0.92).setScale(sc).setFlipX(u % 2 === 1).setDepth(uy);
          } else if (hasHeather) {
            const sc = 0.22 + this.hash(g * 9.7 + u * 3.1) * 0.13;
            this.add.image(ux, uy, 'props_coastal_heather_thrift').setOrigin(0.5, 0.88).setScale(sc).setFlipX(u % 2 === 0).setDepth(uy - 10);
          }
        }
      }
    }

    // 1c. Windswept Gorse & Driftwood Landmarks: twisted hawthorn/gorse thickets, mossy boundary cairns & upland driftwood across open stretches
    for (let i = 0; i < 24; i++) {
      const sy = 960 + (i / 24) * 11800 + (this.hash(i * 47.3 + 2.8) - 0.5) * 320;
      const b = getSouthernCoastBoundsAtY(sy);
      const sx = b.minX + 260 + this.hash(i * 61.7 + 7.4) * Math.max(300, b.maxX - b.minX - 520);
      if (!isClear(sx, sy, 230)) continue;

      const kind = i % 3;
      if (kind === 0 && hasCairn) {
        // Mossy coastal boundary cairn ringed with sea-thrift & marram grass
        const sc = 0.34 + this.hash(i * 11.3) * 0.10;
        this.add.image(sx, sy + 2, 'ground_shadow').setScale(1.15, 0.52).setAlpha(0.28).setDepth(sy - 3);
        this.add
          .image(sx, sy, 'props_coastal_boundary_cairn')
          .setOrigin(0.5, 0.9)
          .setScale(sc)
          .setFlipX(this.hash(i * 5.9) > 0.5)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 8, r: 24 });
        if (hasHeather) {
          this.add.image(sx - 28, sy + 12, 'props_coastal_heather_thrift').setOrigin(0.5, 0.88).setScale(0.24).setDepth(sy - 6);
        }
        if (hasMarram) {
          this.add.image(sx + 30, sy + 10, 'props_coastal_marram_grass').setOrigin(0.5, 0.92).setScale(0.23).setFlipX(true).setDepth(sy + 4);
        }
      } else if (kind === 1 && hasHawthorn) {
        // Twisted salt-bent hawthorn & golden gorse thicket landmark
        const sc = 0.48 + this.hash(i * 14.9) * 0.14;
        this.add.image(sx, sy + 3, 'ground_shadow').setScale(1.5, 0.65).setAlpha(0.26).setDepth(sy - 3);
        this.add
          .image(sx, sy, 'props_coastal_hawthorn_thicket')
          .setOrigin(0.5, 0.92)
          .setScale(sc)
          .setFlipX(this.hash(i * 9.7) > 0.5)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 10, r: 28 });
        if (hasGorse) {
          this.add.image(sx + 44, sy + 14, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(0.30).setDepth(sy + 8);
          this.add.image(sx - 42, sy + 10, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(0.26).setFlipX(true).setDepth(sy + 6);
        }
      } else if (this.textures.exists('props_coastal_driftwood')) {
        // Sun-bleached upland driftwood & gorse landmark
        const sc = 0.36 + this.hash(i * 19.1) * 0.12;
        this.add.image(sx, sy + 3, 'ground_shadow').setScale(1.35, 0.52).setAlpha(0.24).setDepth(sy - 4);
        this.add
          .image(sx, sy, 'props_coastal_driftwood')
          .setOrigin(0.5, 0.78)
          .setScale(sc)
          .setFlipX(this.hash(i * 6.3) > 0.5)
          .setAngle((this.hash(i * 13.7) - 0.5) * 14)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 4, r: 26 });
        if (hasMarram) {
          this.add.image(sx - 34, sy + 12, 'props_coastal_marram_grass').setOrigin(0.5, 0.92).setScale(0.25).setDepth(sy + 5);
        }
        if (hasGorse) {
          this.add.image(sx + 38, sy - 6, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(0.25).setFlipX(true).setDepth(sy - 4);
        }
      }
    }

    // 2. Welsh/English headland coastal foliage (marram grass, golden gorse, sea-thrift & heather, windswept salt-scrub)
    for (let i = 0; i < 340; i++) {
      const sy = 500 + (i / 340) * 13400 + (this.hash(i * 13.7) - 0.5) * 260;
      const b = getSouthernCoastBoundsAtY(sy);
      const sx = b.minX + 230 + this.hash(i * 29.3 + 5) * Math.max(300, b.maxX - b.minX - 460);
      if (!isClear(sx, sy, 200)) continue;

      const roll = this.hash(i * 43.1 + 3);
      if (roll < 0.32 && hasMarram) {
        // Windswept marram grass (walk-through low dune grass)
        const sc = 0.24 + this.hash(i * 5.9) * 0.14;
        this.add
          .image(sx, sy, 'props_coastal_marram_grass')
          .setOrigin(0.5, 0.92)
          .setScale(sc)
          .setFlipX(this.hash(i * 7.3) > 0.72)
          .setDepth(sy);
      } else if (roll < 0.56 && hasHeather) {
        // Sea-thrift & coastal heather cushions (walk-through low floral cushion)
        const sc = 0.24 + this.hash(i * 8.1) * 0.13;
        this.add
          .image(sx, sy, 'props_coastal_heather_thrift')
          .setOrigin(0.5, 0.88)
          .setScale(sc)
          .setFlipX(this.hash(i * 6.7) > 0.5)
          .setDepth(sy - 12);
      } else if (roll < 0.76 && hasGorse) {
        // Golden Welsh coastal gorse bush
        const sc = 0.28 + this.hash(i * 11.9) * 0.14;
        this.add
          .image(sx, sy, 'props_coastal_gorse')
          .setOrigin(0.5, 0.92)
          .setScale(sc)
          .setFlipX(this.hash(i * 4.9) > 0.5)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 8, r: 22 });
      } else if (roll < 0.91 && hasScrub) {
        // Windswept gnarled coastal hawthorn / salt-scrub
        const sc = 0.34 + this.hash(i * 9.1) * 0.16;
        this.add
          .image(sx, sy, 'props_coastal_salt_scrub')
          .setOrigin(0.5, 0.94)
          .setScale(sc)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 10, r: 24 });
      } else if (hasCliff && i % 2 === 0) {
        const sc = 0.34 + this.hash(i * 15.7) * 0.16;
        this.add
          .image(sx, sy, 'props_coastal_cliff_outcrop')
          .setOrigin(0.5, 0.88)
          .setScale(sc)
          .setFlipX(this.hash(i * 3.1) > 0.5)
          .setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 10, r: 34 });
      } else if (rockKeys.length > 0) {
        const rk = rockKeys[i % rockKeys.length];
        this.add.image(sx, sy, rk).setOrigin(0.5, 0.88).setScale(0.28 + this.hash(i * 5.1) * 0.12).setDepth(sy);
        this.blockers.push({ x: sx, y: sy - 6, r: 24 });
      }
    }

    // 3. Thick, organically clustered coastal sea grass clumps along the dunes & bluffs (varied thickness & density, strictly on dry land)
    if (hasMarram) {
      // Southern coastal dune ridge — clustered thick sea-grass hummocks with varied tuft counts
      for (let i = 0; i < 92; i++) {
        const sx = COAST_WORLD_MIN_X + 260 + this.hash(i * 31.3) * (COAST_WORLD_SPAN_X - 520);
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 820 + this.hash(i * 19.1) * 380;
        if (!isOnDryLand(sx, sy, 130, 220)) continue;
        if (Math.hypot(sx - harbor.x, sy - harbor.y) < 1080) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 420) continue;
        // Organic density variation: sparse single tufts in some patches, lush 2-4 tuft clumps in others
        const densityRoll = this.hash(i * 41.7 + 1.3);
        const tuftCount = densityRoll < 0.30 ? 1 : densityRoll < 0.72 ? 2 : densityRoll < 0.90 ? 3 : 4;
        for (let t = 0; t < tuftCount; t++) {
          const ox = t === 0 ? 0 : (this.hash(i * 17.3 + t * 9.1) - 0.5) * 68;
          const oy = t === 0 ? 0 : (this.hash(i * 23.1 + t * 5.7) - 0.5) * 44;
          const tx = sx + ox;
          const ty = sy + oy;
          if (!isOnDryLand(tx, ty, 115, 200)) continue;
          if (Math.hypot(tx - harbor.x, ty - harbor.y) < 1050) continue;
          const sc = (0.24 + this.hash(i * 12.7 + t * 3.3) * 0.19) * (t === 0 ? 1.08 : 0.88);
          this.add
            .image(tx, ty, 'props_coastal_marram_grass')
            .setOrigin(0.5, 0.92)
            .setScale(sc)
            .setFlipX(this.hash(i * 7.9 + t * 4.1) > 0.5)
            .setAlpha(0.92)
            .setDepth(ty);
        }
      }

      // Western & eastern peninsula coastal dune fringes — thick swaying sea-grass clumps above the sandy beaches
      for (const side of ['west', 'east'] as const) {
        for (let i = 0; i < 44; i++) {
          const sy = 760 + (i / 44) * 12600 + (this.hash(i * 29.7 + (side === 'west' ? 2.1 : 6.4)) - 0.5) * 220;
          const b = getSouthernCoastBoundsAtY(sy);
          const inset = 150 + this.hash(i * 19.3 + (side === 'west' ? 1.7 : 8.3)) * 180;
          const sx = side === 'west' ? b.minX + inset : b.maxX - inset;
          if (!isOnDryLand(sx, sy, 130, 260)) continue;
          if (Math.hypot(sx - harbor.x, sy - harbor.y) < 1080) continue;
          if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 460) continue;
          if (this.isNearTrail(sx, sy, 58)) continue;
          const clumpCount = this.hash(i * 33.1) > 0.42 ? 3 : 2;
          for (let t = 0; t < clumpCount; t++) {
            const ox = (this.hash(i * 13.7 + t * 7.3) - 0.5) * 58;
            const oy = (this.hash(i * 19.9 + t * 11.1) - 0.5) * 46;
            const tx = sx + ox;
            const ty = sy + oy;
            if (!isOnDryLand(tx, ty, 120, 240)) continue;
            if (Math.hypot(tx - harbor.x, ty - harbor.y) < 1050) continue;
            const sc = 0.25 + this.hash(i * 8.3 + t * 5.1) * 0.18;
            this.add
              .image(tx, ty, 'props_coastal_marram_grass')
              .setOrigin(0.5, 0.92)
              .setScale(sc)
              .setFlipX(this.hash(i * 5.3 + t * 2.9) > 0.5)
              .setAlpha(0.92)
              .setDepth(ty);
          }
        }
      }
    }

    // 4. Organic rocky coastal tide pools nestled along the pebbly beach & headlands (strictly on dry beach)
    if (hasTidepool) {
      const poolCount = 12;
      for (let i = 0; i < poolCount; i++) {
        const sx =
          COAST_WORLD_MIN_X +
          520 +
          ((i + 0.5) / poolCount) * (COAST_WORLD_SPAN_X - 1040) +
          (this.hash(i * 17.9 + 3.1) - 0.5) * 340;
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 310 + this.hash(i * 23.7 + 1.4) * 215;
        if (!isOnDryLand(sx, sy, 110, 95)) continue;
        if (Math.hypot(sx - harbor.x, sy - shoreY) < 520) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 420) continue;
        // Varied sizes: small pocket pools, medium pools, and occasional wide rocky basins
        const sizeRoll = this.hash(i * 14.3 + 7.2);
        const sc = sizeRoll < 0.35 ? 0.24 + sizeRoll * 0.25 : sizeRoll < 0.78 ? 0.36 + (sizeRoll - 0.35) * 0.32 : 0.52 + (sizeRoll - 0.78) * 0.45;
        this.add
          .image(sx, sy, 'props_coastal_tidepool')
          .setOrigin(0.5, 0.56)
          .setScale(sc, sc * (0.9 + this.hash(i * 9.3) * 0.18))
          .setFlipX(this.hash(i * 5.7) > 0.5)
          .setAlpha(0.94)
          .setDepth(-86);
      }
    }

    // 5. Seaside shore clutter: washed-up shells & starfish, seaweed clumps, and occasional sun-bleached driftwood (strictly on dry beach)
    const hasShells = this.textures.exists('props_coastal_shells_starfish');
    const hasSeaweed = this.textures.exists('props_coastal_seaweed');
    const hasDriftwood = this.textures.exists('props_coastal_driftwood');

    if (hasShells) {
      for (let i = 0; i < 42; i++) {
        const sx = COAST_WORLD_MIN_X + 340 + this.hash(i * 41.9 + 2.3) * (COAST_WORLD_SPAN_X - 680);
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 340 + this.hash(i * 29.1 + 5.7) * 265;
        if (!isOnDryLand(sx, sy, 80, 75)) continue;
        if (Math.hypot(sx - harbor.x, sy - shoreY) < 430) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 380) continue;
        const sc = 0.22 + this.hash(i * 13.7 + 4.1) * 0.16;
        this.add
          .image(sx, sy, 'props_coastal_shells_starfish')
          .setOrigin(0.5, 0.65)
          .setScale(sc)
          .setFlipX(this.hash(i * 7.3) > 0.5)
          .setAngle((this.hash(i * 19.3) - 0.5) * 18)
          .setAlpha(0.92)
          .setDepth(-85);
      }
    }

    if (hasSeaweed) {
      for (let i = 0; i < 34; i++) {
        const sx = COAST_WORLD_MIN_X + 360 + this.hash(i * 53.1 + 8.9) * (COAST_WORLD_SPAN_X - 720);
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 290 + this.hash(i * 37.3 + 1.9) * 235;
        if (!isOnDryLand(sx, sy, 80, 65)) continue;
        if (Math.hypot(sx - harbor.x, sy - shoreY) < 440) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 380) continue;
        const sc = 0.24 + this.hash(i * 16.9 + 2.2) * 0.18;
        this.add
          .image(sx, sy, 'props_coastal_seaweed')
          .setOrigin(0.5, 0.65)
          .setScale(sc)
          .setFlipX(this.hash(i * 11.1) > 0.5)
          .setAngle((this.hash(i * 27.7) - 0.5) * 22)
          .setAlpha(0.9)
          .setDepth(-85);
      }
    }

    if (hasDriftwood) {
      for (let i = 0; i < 14; i++) {
        const sx =
          COAST_WORLD_MIN_X +
          480 +
          ((i + 0.5) / 14) * (COAST_WORLD_SPAN_X - 960) +
          (this.hash(i * 31.7 + 4.4) - 0.5) * 320;
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 410 + this.hash(i * 47.3 + 3.2) * 250;
        if (!isOnDryLand(sx, sy, 95, 110)) continue;
        if (Math.hypot(sx - harbor.x, sy - shoreY) < 480) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 400) continue;
        const sc = 0.28 + this.hash(i * 18.1 + 6.5) * 0.18;
        this.add
          .image(sx, sy, 'props_coastal_driftwood')
          .setOrigin(0.5, 0.72)
          .setScale(sc)
          .setFlipX(this.hash(i * 8.9) > 0.5)
          .setAngle((this.hash(i * 21.1) - 0.5) * 14)
          .setAlpha(0.94)
          .setDepth(sy - 14);
      }
    }

    // 6. Hand-drawn storybook coastal pebble clusters & side-beach coastal props (replaces procedural circle litter)
    const hasPebbles = this.textures.exists('props_coastal_pebbles');
    if (hasPebbles) {
      for (let i = 0; i < 48; i++) {
        const sx = COAST_WORLD_MIN_X + 340 + this.hash(i * 43.7 + 3.1) * (COAST_WORLD_SPAN_X - 680);
        const shoreY = getSouthernCoastShorelineY(sx);
        const sy = shoreY - 320 + this.hash(i * 27.9 + 6.2) * 230;
        if (!isOnDryLand(sx, sy, 90, 88)) continue;
        if (Math.hypot(sx - harbor.x, sy - shoreY) < 430) continue;
        if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 380) continue;
        const sc = 0.22 + this.hash(i * 15.1 + 2.7) * 0.16;
        this.add
          .image(sx, sy, 'props_coastal_pebbles')
          .setOrigin(0.5, 0.72)
          .setScale(sc)
          .setFlipX(this.hash(i * 9.1) > 0.5)
          .setAngle((this.hash(i * 23.3) - 0.5) * 16)
          .setAlpha(0.9)
          .setDepth(-85);
      }
    }

    const sideBeachProps = [
      hasPebbles ? { key: 'props_coastal_pebbles', minSc: 0.20, maxSc: 0.34, depthFlat: true } : null,
      hasShells ? { key: 'props_coastal_shells_starfish', minSc: 0.20, maxSc: 0.34, depthFlat: true } : null,
      hasSeaweed ? { key: 'props_coastal_seaweed', minSc: 0.22, maxSc: 0.36, depthFlat: true } : null,
      hasDriftwood ? { key: 'props_coastal_driftwood', minSc: 0.25, maxSc: 0.38, depthFlat: false } : null,
    ].filter((p): p is { key: string; minSc: number; maxSc: number; depthFlat: boolean } => Boolean(p));

    if (sideBeachProps.length > 0) {
      for (const side of ['west', 'east'] as const) {
        const ph = side === 'west' ? 1.3 : 7.7;
        for (let i = 0; i < 42; i++) {
          const sy = 640 + this.hash(i * 57.3 + ph) * 13400;
          const b = this.getEffectiveCoastBoundsAtY(sy);
          const inset = 68 + this.hash(i * 33.1 + ph) * 170;
          const sx = side === 'west' ? b.minX + inset : b.maxX - inset;
          if (!isOnDryLand(sx, sy, 62, 95)) continue;
          if (Math.hypot(sx - harbor.x, sy - harbor.y) < 920) continue;
          if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 420) continue;
          if (this.isNearTrail(sx, sy, 68)) continue;
          const pick = sideBeachProps[i % sideBeachProps.length];
          const sc = pick.minSc + this.hash(i * 19.7 + ph) * (pick.maxSc - pick.minSc);
          this.add
            .image(sx, sy, pick.key)
            .setOrigin(0.5, 0.72)
            .setScale(sc)
            .setFlipX(this.hash(i * 11.3 + ph) > 0.5)
            .setAngle((this.hash(i * 29.1 + ph) - 0.5) * 18)
            .setAlpha(0.92)
            .setDepth(pick.depthFlat ? -85 : sy - 14);
        }
      }
    }
  }

  private buildWashedUpBeachTreasures(): void {
    const caches: Array<{
      id: string;
      x: number;
      y: number;
      label: string;
      title: string;
      flavor: string;
      propTex: string;
      propScale: number;
      coin: number;
      potions?: number;
      revivalTonics?: number;
      reagentKey?: 'silverfin_scale' | 'moonlit_river_pearl' | 'starlight_essence' | 'ember_shard';
      reagentAmt?: number;
      reagentLabel?: string;
      salvageKey?: 'brass_gears' | 'coiled_springs' | 'cut_lenses' | 'iron_rivets';
      salvageAmt?: number;
      salvageLabel?: string;
      bStorySpellbookId?: string;
    }> = [
      {
        id: 'coast_beach_cache_driftwood_west',
        x: getSouthernCoastBoundsAtY(4200).minX + 105,
        y: 4200,
        label: 'Search Tide-Washed Driftwood Cache',
        title: 'Tide-Washed Driftwood Cache',
        flavor: 'Wedged beneath a sun-bleached cedar log sits a waxed canvas pouch tied with hemp twine, dry inside despite the spray.',
        propTex: 'props_coastal_driftwood',
        propScale: 0.36,
        coin: 65,
        potions: 1,
      },
      {
        id: 'coast_beach_cache_bottle_west',
        x: getSouthernCoastBoundsAtY(7850).minX + 95,
        y: 7850,
        label: 'Inspect Corked Sea-Glass Bottle',
        title: 'Corked Sea-Glass Bottle',
        flavor: 'A thick green mariner\'s bottle glints in the wet sand. Inside lies a rolled salt-stained chart corner tucked around loose harbor coins and a shimmering pearl.',
        propTex: 'props_coastal_shells_starfish',
        propScale: 0.34,
        coin: 55,
        reagentKey: 'moonlit_river_pearl',
        reagentAmt: 1,
        reagentLabel: '+1 Moonlit River Pearl',
      },
      {
        id: 'coast_beach_cache_chest_sw',
        x: 3680,
        y: getSouthernCoastShorelineY(3680) - 210,
        label: 'Inspect Weathered Bosun\'s Sea-Chest',
        title: 'Weathered Bosun\'s Sea-Chest',
        flavor: 'Barnacles crust the brass clasp of a small oak sea-chest tumbled onto the shingle. Inside rest dry cordials, neatly stacked coins, and an oilskin-wrapped coastal healer\'s tome.',
        propTex: 'props_coastal_driftwood',
        propScale: 0.35,
        coin: 0,
        potions: 2,
        bStorySpellbookId: 'spellbook_hearth_renewal',
      },
      {
        id: 'coast_beach_cache_tackle_south',
        x: 3520,
        y: getSouthernCoastShorelineY(3520) - 185,
        label: 'Search Tangled Kelp & Brass Tackle Box',
        title: 'Brass Mariner\'s Tackle Box',
        flavor: 'A ribbon of glistening kelp wraps around a dented brass tackle box filled with salvaged clockwork gears.',
        propTex: 'props_coastal_seaweed',
        propScale: 0.36,
        coin: 0,
        salvageKey: 'brass_gears',
        salvageAmt: 3,
        salvageLabel: '+3 Brass Gears',
      },
      {
        id: 'coast_beach_cache_locker_cove',
        x: 4720,
        y: getSouthernCoastShorelineY(4720) - 195,
        label: 'Search Sun-Bleached Shipwreck Locker',
        title: 'Sun-Bleached Shipwreck Locker',
        flavor: 'Tucked beside a tide-smoothed boulder, a cedar cabin locker still holds iridescent coastal scales.',
        propTex: 'props_coastal_driftwood',
        propScale: 0.37,
        coin: 0,
        reagentKey: 'silverfin_scale',
        reagentAmt: 3,
        reagentLabel: '+3 Silverfin Scales',
      },
      {
        id: 'coast_beach_cache_cask_east',
        x: getSouthernCoastBoundsAtY(10800).maxX - 105,
        y: 10800,
        label: 'Search Barnacle-Rimmed Apothecary Cask',
        title: 'Barnacle-Rimmed Apothecary Cask',
        flavor: 'A sealed oak cask washed high onto the eastern sand yields intact stopper-vials of Revival Tonic.',
        propTex: 'props_coastal_seaweed',
        propScale: 0.35,
        coin: 0,
        revivalTonics: 2,
      },
      {
        id: 'coast_beach_cache_satchel_east',
        x: getSouthernCoastBoundsAtY(6200).maxX - 100,
        y: 6200,
        label: 'Inspect Half-Buried Mariner\'s Satchel',
        title: 'Half-Buried Mariner\'s Satchel',
        flavor: 'A heavy oilskin courier satchel lies half-covered by pale dune sand, its waxed pouch holding glowing Ember Shards.',
        propTex: 'props_coastal_shells_starfish',
        propScale: 0.33,
        coin: 0,
        reagentKey: 'ember_shard',
        reagentAmt: 3,
        reagentLabel: '+3 Ember Shards',
      },
      {
        id: 'coast_beach_cache_strongbox_ne',
        x: getSouthernCoastBoundsAtY(2900).maxX - 110,
        y: 2900,
        label: 'Search Gale-Driven Merchant\'s Strongbox',
        title: 'Gale-Driven Merchant\'s Strongbox',
        flavor: 'Cast ashore beneath the northeastern dunes, a small ironbound strongbox has burst its hinge—spilling gleaming Coiled Springs onto the sand.',
        propTex: 'props_coastal_driftwood',
        propScale: 0.36,
        coin: 0,
        salvageKey: 'coiled_springs',
        salvageAmt: 3,
        salvageLabel: '+3 Coiled Springs',
      },
    ];

    for (const c of caches) {
      if (gameStore.seenStoryBeats.has(c.id)) continue;

      // Guarantee every washed-up treasure sits on reachable dry sandy beach, never out in the ocean
      const b = this.getEffectiveCoastBoundsAtY(c.y);
      c.x = Phaser.Math.Clamp(c.x, b.minX + 115, b.maxX - 115);
      c.y = Math.min(c.y, getSouthernCoastShorelineY(c.x) - 130);

      const propSprite = this.textures.exists(c.propTex)
        ? this.add
            .image(c.x, c.y, c.propTex)
            .setOrigin(0.5, 0.72)
            .setScale(c.propScale)
            .setDepth(c.y - 12)
        : null;

      const glow = this.textures.exists('soft_glow')
        ? this.add
            .image(c.x, c.y - 8, 'soft_glow')
            .setTint(0xffe896)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.75)
            .setAlpha(0.42)
            .setDepth(c.y + 2)
        : null;

      const sparkle = this.textures.exists('sparkle_star')
        ? this.add
            .image(c.x, c.y - 12, 'sparkle_star')
            .setTint(0xfff7c8)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.52)
            .setAlpha(0.92)
            .setDepth(c.y + 4)
        : this.add
            .circle(c.x, c.y - 10, 6, 0xfff3b0, 0.85)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(c.y + 4);

      if (glow) {
        this.tweens.add({
          targets: glow,
          scale: { from: 0.62, to: 0.96 },
          alpha: { from: 0.28, to: 0.56 },
          duration: 1450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      this.tweens.add({
        targets: sparkle,
        y: c.y - 20,
        scale: { from: 0.42, to: 0.72 },
        alpha: { from: 0.55, to: 1.0 },
        duration: 1150,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.interactives.push({
        id: c.id,
        x: c.x,
        y: c.y,
        radius: 96,
        label: c.label,
        onInteract: () => {
          if (gameStore.seenStoryBeats.has(c.id)) return;
          gameStore.seenStoryBeats.add(c.id);
          audioManager.playSfx('victory');

          if (glow) {
            this.tweens.killTweensOf(glow);
            glow.destroy();
          }
          this.tweens.killTweensOf(sparkle);
          sparkle.destroy();
          if (propSprite) {
            propSprite.setAlpha(0.75);
          }
          this.interactives = this.interactives.filter((it) => it.id !== c.id);

          const isLlew = gameStore.isLlewPartyActive();
          const gained: string[] = [];
          let spellbookNote = '';
          if (!isLlew && c.bStorySpellbookId) {
            const sbRes = gameStore.grantSpellbook(c.bStorySpellbookId);
            if (sbRes.granted && sbRes.spellbook) {
              gained.push(`📖 ${sbRes.spellbook.title}`);
              spellbookNote = `\n\n📖 Path claims ${sbRes.spellbook.title}!\n${sbRes.spellbook.blessingSummary}`;
            }
          } else if (c.potions && c.potions > 0) {
            gameStore.stats.potions += c.potions;
            gained.push(`+${c.potions} Traveler's Cordial${c.potions > 1 ? 's' : ''}`);
          } else if (c.revivalTonics && c.revivalTonics > 0) {
            gameStore.stats.revivalTonics += c.revivalTonics;
            gained.push(`+${c.revivalTonics} Revival Tonic${c.revivalTonics > 1 ? 's' : ''}`);
          } else if (c.reagentKey && c.reagentAmt && c.reagentAmt > 0) {
            gameStore.monsterIngredients[c.reagentKey] =
              (gameStore.monsterIngredients[c.reagentKey] ?? 0) + c.reagentAmt;
            if (c.reagentLabel) gained.push(c.reagentLabel);
          } else if (c.salvageKey && c.salvageAmt && c.salvageAmt > 0) {
            gameStore.salvage[c.salvageKey] =
              (gameStore.salvage[c.salvageKey] ?? 0) + c.salvageAmt;
            if (c.salvageLabel) gained.push(c.salvageLabel);
          } else if (c.coin > 0) {
            gameStore.stats.coin += c.coin;
            gained.push(`+${c.coin} Coin`);
          }
          gameStore.emitHudUpdate();
          void gameStore.saveNow();

          gameEvents.emit('ui:show-dialogue', {
            speaker: c.title,
            portrait: isLlew ? 'hawke' : spellbookNote ? 'path' : 'brent',
            speakerTone: isLlew ? 'pemberton' : spellbookNote ? 'path' : 'brent',
            body: `${c.flavor}\n\n✦ Recovered from the Shore: ${gained.join(' • ')}${spellbookNote}`,
            actions: [
              {
                label: 'Pocket the Find',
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

  private buildCoastalForageAndSalvage(): void {
    const harbor = SOUTHERN_COAST_QUEST_COORDS.harborTown;
    const stronghold = SOUTHERN_COAST_QUEST_COORDS.grayStronghold;

    const isGoodMeadowSpot = (sx: number, sy: number): boolean => {
      const b = this.getEffectiveCoastBoundsAtY(sy);
      if (sx < b.minX + 210 || sx > b.maxX - 210) return false;
      if (sy < 680 || sy > getSouthernCoastShorelineY(sx) - 360) return false;
      if (Math.abs(sx - getSouthernCoastRoadX(sy)) < 240) return false;
      if (this.isNearTrail(sx, sy, 92)) return false;
      if (Math.hypot(sx - harbor.x, sy - harbor.y) < 880) return false;
      if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 620) return false;
      if (this.interactives.some((it) => Math.hypot(sx - it.x, sy - it.y) < 220)) return false;
      return true;
    };

    // 1. 18 gatherable coastal alchemy reagent items (herbs, mushrooms, coastal flora) with a soft glow
    const reagentPools: Array<{
      key: 'silverfin_scale' | 'moonlit_river_pearl' | 'ember_shard' | 'wisp_ichor' | 'grave_ash' | 'fang_resin' | 'starlight_essence';
      nodeName: string;
      itemLabel: string;
      amt: number;
      tint: number;
      tex: string;
      scale: number;
    }> = [
      { key: 'silverfin_scale', nodeName: 'Glistening Sea-Salt Crystal', itemLabel: 'Silverfin Scale', amt: 2, tint: 0x7ef2e8, tex: 'props_coastal_shells_starfish', scale: 0.24 },
      { key: 'moonlit_river_pearl', nodeName: 'Luminous Tide-Bloom', itemLabel: 'Moonlit River Pearl', amt: 1, tint: 0x9ee8ff, tex: 'props_coastal_heather_thrift', scale: 0.25 },
      { key: 'wisp_ichor', nodeName: 'Dew-Kissed Coastal Herb', itemLabel: 'Wisp Ichor', amt: 2, tint: 0x8ef5b4, tex: 'props_herbs', scale: 0.30 },
      { key: 'ember_shard', nodeName: 'Sun-Baked Cliff Samphire', itemLabel: 'Ember Shard', amt: 2, tint: 0xffc978, tex: 'props_mushrooms', scale: 0.28 },
      { key: 'fang_resin', nodeName: 'Salt-Wind Gorse Resin', itemLabel: 'Fang Resin', amt: 2, tint: 0x9cf08e, tex: 'props_coastal_salt_scrub', scale: 0.24 },
      { key: 'starlight_essence', nodeName: 'Starlit Sea-Thrift Cluster', itemLabel: 'Starlight Essence', amt: 1, tint: 0xdcc4ff, tex: 'props_coastal_heather_thrift', scale: 0.26 },
    ];

    let placedReagents = 0;
    for (let attempt = 0; attempt < 90 && placedReagents < 18; attempt++) {
      const sy = 900 + this.hash(attempt * 37.3 + 4.2) * 12400;
      const b = getSouthernCoastBoundsAtY(sy);
      const sx = b.minX + 240 + this.hash(attempt * 53.7 + 1.9) * Math.max(200, b.maxX - b.minX - 480);
      if (!isGoodMeadowSpot(sx, sy)) continue;
      const idx = placedReagents++;
      const beatId = `coast_forage_reagent_${idx}`;
      if (gameStore.seenStoryBeats.has(beatId)) continue;
      const pool = reagentPools[idx % reagentPools.length];

      const glowKey = this.textures.exists('collectable_halo') ? 'collectable_halo' : 'soft_glow';
      const halo = this.textures.exists(glowKey)
        ? this.add
            .image(sx, sy - 10, glowKey)
            .setTint(pool.tint)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(76, 62)
            .setAlpha(0.46)
            .setDepth(sy - 2)
        : null;
      const itemTex = this.textures.exists(pool.tex) ? pool.tex : 'props_herbs';
      const itemSprite = this.add
        .image(sx, sy, itemTex)
        .setOrigin(0.5, 0.9)
        .setScale(pool.scale)
        .setDepth(sy);
      const star = this.textures.exists('sparkle_star')
        ? this.add
            .image(sx, sy - 26, 'sparkle_star')
            .setTint(pool.tint)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.4)
            .setAlpha(0.8)
            .setDepth(sy + 3)
        : null;

      if (star) {
        this.tweens.add({
          targets: star,
          y: '-=6',
          alpha: { from: 0.45, to: 0.92 },
          duration: 1350 + (idx % 4) * 180,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      if (halo) {
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.3, to: 0.62 },
          scaleX: { from: halo.scaleX * 0.92, to: halo.scaleX * 1.1 },
          scaleY: { from: halo.scaleY * 0.92, to: halo.scaleY * 1.1 },
          duration: 1550,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      this.interactives.push({
        id: beatId,
        x: sx,
        y: sy,
        radius: 88,
        label: `Gather ${pool.nodeName} (+${pool.amt} ${pool.itemLabel})`,
        onInteract: () => {
          if (gameStore.seenStoryBeats.has(beatId)) return;
          gameStore.seenStoryBeats.add(beatId);
          audioManager.playSfx('heal');
          [halo, itemSprite, star].forEach((o) => {
            if (!o) return;
            this.tweens.killTweensOf(o);
            o.destroy();
          });
          this.interactives = this.interactives.filter((it) => it.id !== beatId);
          gameStore.monsterIngredients[pool.key] = (gameStore.monsterIngredients[pool.key] ?? 0) + pool.amt;
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          const lootTxt = this.add
            .text(sx, sy - 64, `+${pool.amt} ${pool.itemLabel}`, {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '19px',
              fontStyle: 'bold',
              color: '#d8ffd8',
              stroke: '#24140a',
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
          gameEvents.emit(
            'ui:show-toast',
            `⚗ Gathered ${pool.nodeName}: +${pool.amt} ${pool.itemLabel} for the Alchemy Workbench!`
          );
        },
      });
    }

    // 2. 16 salvage gear/scrap collectables scattered across the coastal headlands (actual brass gears sprite with soft glow)
    const salvagePools: Array<{
      key: 'brass_gears' | 'coiled_springs' | 'cut_lenses' | 'iron_rivets';
      nodeName: string;
      label: string;
      amt: number;
    }> = [
      { key: 'brass_gears', nodeName: 'Weathered Brass Gear Pile', label: 'Brass Gears', amt: 2 },
      { key: 'coiled_springs', nodeName: 'Coiled Mariner\'s Spring Cache', label: 'Coiled Springs', amt: 2 },
      { key: 'cut_lenses', nodeName: 'Cracked Spyglass Lens', label: 'Cut Lenses', amt: 2 },
      { key: 'iron_rivets', nodeName: 'Forged Ship-Rivet Bundle', label: 'Iron Rivets', amt: 2 },
    ];

    let placedSalvage = 0;
    for (let attempt = 0; attempt < 90 && placedSalvage < 16; attempt++) {
      const sy = 1050 + this.hash(attempt * 43.9 + 11.7) * 12100;
      const b = getSouthernCoastBoundsAtY(sy);
      const sx = b.minX + 240 + this.hash(attempt * 67.1 + 7.3) * Math.max(200, b.maxX - b.minX - 480);
      if (!isGoodMeadowSpot(sx, sy)) continue;
      const idx = placedSalvage++;
      const beatId = `coast_salvage_node_${idx}`;
      if (gameStore.seenStoryBeats.has(beatId)) continue;
      const pool = salvagePools[idx % salvagePools.length];

      const glowKey = this.textures.exists('collectable_halo') ? 'collectable_halo' : 'soft_glow';
      const halo = this.textures.exists(glowKey)
        ? this.add
            .image(sx, sy - 10, glowKey)
            .setTint(0xffd27a)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDisplaySize(76, 62)
            .setAlpha(0.46)
            .setDepth(sy - 2)
        : null;
      const cogTex = this.textures.exists('props_salvage_cogs') ? 'props_salvage_cogs' : 'props_herbs';
      const cogSprite = this.add
        .image(sx, sy, cogTex)
        .setOrigin(0.5, 0.92)
        .setScale(0.32)
        .setDepth(sy);
      const star = this.textures.exists('sparkle_star')
        ? this.add
            .image(sx, sy - 24, 'sparkle_star')
            .setTint(0xffe8a0)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setScale(0.4)
            .setAlpha(0.82)
            .setDepth(sy + 3)
        : null;

      if (star) {
        this.tweens.add({
          targets: star,
          y: '-=6',
          alpha: { from: 0.45, to: 0.92 },
          duration: 1280 + (idx % 4) * 170,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
      if (halo) {
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.28, to: 0.6 },
          scaleX: { from: halo.scaleX * 0.92, to: halo.scaleX * 1.1 },
          scaleY: { from: halo.scaleY * 0.92, to: halo.scaleY * 1.1 },
          duration: 1480,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      this.interactives.push({
        id: beatId,
        x: sx,
        y: sy,
        radius: 88,
        label: `Salvage ${pool.nodeName} (+${pool.amt} ${pool.label})`,
        onInteract: () => {
          if (gameStore.seenStoryBeats.has(beatId)) return;
          gameStore.seenStoryBeats.add(beatId);
          audioManager.playSfx('victory');
          [halo, cogSprite, star].forEach((o) => {
            if (!o) return;
            this.tweens.killTweensOf(o);
            o.destroy();
          });
          this.interactives = this.interactives.filter((it) => it.id !== beatId);
          gameStore.salvage[pool.key] = (gameStore.salvage[pool.key] ?? 0) + pool.amt;
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          const lootTxt = this.add
            .text(sx, sy - 64, `+${pool.amt} ${pool.label}`, {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '19px',
              fontStyle: 'bold',
              color: '#ffe69c',
              stroke: '#24140a',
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
          gameEvents.emit(
            'ui:show-toast',
            `⚙ Salvaged ${pool.nodeName}: +${pool.amt} ${pool.label}!`
          );
        },
      });
    }
  }

  private getOceanFishBestRecord(): { weightLb: number; species: string } {
    let weightLb = 0;
    let species = 'None yet';
    for (const beat of gameStore.seenStoryBeats) {
      if (beat.startsWith('coast_fish_best_lb:')) {
        const val = parseFloat(beat.slice('coast_fish_best_lb:'.length));
        if (Number.isFinite(val) && val > weightLb) weightLb = val;
      } else if (beat.startsWith('coast_fish_best_sp:')) {
        species = beat.slice('coast_fish_best_sp:'.length);
      }
    }
    return { weightLb, species };
  }

  private getOceanFishCatchCount(): number {
    for (const beat of gameStore.seenStoryBeats) {
      if (beat.startsWith('coast_fish_count:')) {
        const val = parseInt(beat.slice('coast_fish_count:'.length), 10);
        if (Number.isFinite(val) && val >= 0) return val;
      }
    }
    return 0;
  }

  private incrementOceanFishCatchCount(): number {
    const next = this.getOceanFishCatchCount() + 1;
    for (const beat of Array.from(gameStore.seenStoryBeats)) {
      if (beat.startsWith('coast_fish_count:')) {
        gameStore.seenStoryBeats.delete(beat);
      }
    }
    gameStore.seenStoryBeats.add(`coast_fish_count:${next}`);
    return next;
  }

  private saveOceanFishBestRecord(weightLb: number, species: string): boolean {
    const prev = this.getOceanFishBestRecord();
    if (weightLb <= prev.weightLb) return false;
    for (const beat of Array.from(gameStore.seenStoryBeats)) {
      if (beat.startsWith('coast_fish_best_lb:') || beat.startsWith('coast_fish_best_sp:')) {
        gameStore.seenStoryBeats.delete(beat);
      }
    }
    gameStore.seenStoryBeats.add(`coast_fish_best_lb:${weightLb.toFixed(1)}`);
    gameStore.seenStoryBeats.add(`coast_fish_best_sp:${species}`);
    return true;
  }

  private buildCoastalMaritimePois(): void {
    const hx = SOUTHERN_COAST_QUEST_COORDS.harborTown.x;
    const shoreAtHarbor = getSouthernCoastShorelineY(hx);

    // 1. Two weathered coastal fishing huts outside town along the looping headland trails
    const huts: Array<{
      id: string;
      x: number;
      y: number;
      flip: boolean;
      title: string;
      label: string;
      story: string;
      coin: number;
      reagentLabel: string;
    }> = [
      {
        id: 'coast_hut_westcliff',
        x: 1360,
        y: 3560,
        flip: false,
        title: 'Westcliff Fisherman\'s Hut',
        label: 'Inspect Weathered Westcliff Fishing Hut',
        story:
          'Salt-bleached cedar planks creak in the headland breeze. Strings of cork floats and tarred mackerel nets hang beneath the eaves, and a dry tin beside the hearth holds spare Silverfin Scales left for passing travelers.',
        coin: 0,
        reagentLabel: '+3 Silverfin Scales',
      },
      {
        id: 'coast_hut_eastcove',
        x: 6260,
        y: 6240,
        flip: true,
        title: 'Eastcove Net-Maker\'s Hut',
        label: 'Inspect Eastcove Net-Maker\'s Hut',
        story:
          'A low mossy slate-roofed hut tucked into the eastern bluff overlooks the rolling surf. Coils of waxed hemp line, wicker lobster creels, and a neatly corked jar of coastal pearls sit beneath a weathered brass lantern.',
        coin: 0,
        reagentLabel: '+2 Moonlit River Pearls',
      },
    ];

    for (const hut of huts) {
      if (this.textures.exists('props_coastal_fishing_hut')) {
        this.add.image(hut.x, hut.y + 4, 'ground_shadow').setScale(2.1, 1.05).setAlpha(0.32).setDepth(hut.y - 4);
        const img = this.add
          .image(hut.x, hut.y, 'props_coastal_fishing_hut')
          .setOrigin(0.5, 0.9)
          .setScale(0.76)
          .setFlipX(hut.flip)
          .setDepth(hut.y);
        this.harborBuildings.push({ sprite: img, baseX: hut.x, baseY: hut.y, halfW: 155, height: 265 });
        this.addWarmFlameGlow(hut.x + (hut.flip ? -52 : 52), hut.y - 78, 38, hut.y + 2, 0.85);
        this.blockers.push({ x: hut.x, y: hut.y - 68, r: 96 });
      }
      this.interactives.push({
        id: hut.id,
        x: hut.x,
        y: hut.y + 38,
        radius: 118,
        label: hut.label,
        onInteract: () => {
          audioManager.playSfx('click');
          const lootBeat = `${hut.id}_looted`;
          const firstVisit = !gameStore.seenStoryBeats.has(lootBeat);
          let lootNote = '';
          if (firstVisit) {
            gameStore.seenStoryBeats.add(lootBeat);
            audioManager.playSfx('victory');
            if (hut.id === 'coast_hut_westcliff') {
              gameStore.monsterIngredients.silverfin_scale = (gameStore.monsterIngredients.silverfin_scale ?? 0) + 3;
            } else {
              gameStore.monsterIngredients.moonlit_river_pearl = (gameStore.monsterIngredients.moonlit_river_pearl ?? 0) + 2;
            }
            gameStore.emitHudUpdate();
            void gameStore.saveNow();
            lootNote = `\n\n✦ Found inside the dry supply tin: ${hut.reagentLabel}!`;
          }
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: hut.title,
            portrait: isLlew ? 'hawke' : 'brent',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: `${hut.story}${lootNote}`,
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // 2. Small wooden boats bobbing gently in the coastal water along the west, east, and south shores (shore docks removed)
    const coastalWaterBoats = [
      { x: getSouthernCoastBoundsAtY(3620).minX - 138, y: 3620, scale: 0.44, flip: true, phase: 0.3 },
      { x: getSouthernCoastBoundsAtY(6200).minX - 148, y: 6200, scale: 0.40, flip: false, phase: 1.7 },
      { x: getSouthernCoastBoundsAtY(6380).maxX + 138, y: 6380, scale: 0.44, flip: false, phase: 0.9 },
      { x: getSouthernCoastBoundsAtY(9150).maxX + 148, y: 9150, scale: 0.40, flip: true, phase: 2.1 },
      { x: 3980, y: getSouthernCoastShorelineY(3980) + 128, scale: 0.45, flip: false, phase: 1.2 },
      { x: 2380, y: getSouthernCoastShorelineY(2380) + 136, scale: 0.40, flip: true, phase: 2.8 },
    ];
    for (const cb of coastalWaterBoats) {
      if (this.textures.exists('props_weathered_fishing_boat')) {
        const ripple = this.add
          .ellipse(cb.x, cb.y + 12, 162 * cb.scale / 0.44, 46 * cb.scale / 0.44, 0xdff2f6, 0.22)
          .setStrokeStyle(2, 0xe8f8fc, 0.36)
          .setDepth(-86);
        const boatImg = this.add
          .image(cb.x, cb.y, 'props_weathered_fishing_boat')
          .setOrigin(0.5, 0.72)
          .setScale(cb.scale)
          .setFlipX(cb.flip)
          .setDepth(-84);
        this.tweens.add({
          targets: boatImg,
          y: cb.y + 4,
          angle: cb.flip ? -1.4 : 1.4,
          duration: 2450 + cb.phase * 210,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: ripple,
          scaleX: 1.07,
          alpha: 0.14,
          duration: 2450 + cb.phase * 210,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // 2b. Weathered Coastal Lighthouse on a windswept eastern bluff with a Sailor / First Vigil lore POI
    const lhX = 6280;
    const lhY = 9850;
    if (this.textures.exists('props_coastal_lighthouse')) {
      // Windswept rocky bluff framing & coastal flora around the lighthouse base
      if (this.textures.exists('props_coastal_cliff_outcrop')) {
        this.add.image(lhX - 118, lhY + 18, 'props_coastal_cliff_outcrop').setOrigin(0.5, 0.9).setScale(0.46).setDepth(lhY - 12);
        this.add.image(lhX + 124, lhY + 22, 'props_coastal_cliff_outcrop').setOrigin(0.5, 0.9).setScale(0.42).setFlipX(true).setDepth(lhY - 10);
      }
      if (this.textures.exists('props_coastal_gorse')) {
        this.add.image(lhX - 96, lhY + 46, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(0.32).setDepth(lhY + 18);
        this.add.image(lhX + 94, lhY + 42, 'props_coastal_gorse').setOrigin(0.5, 0.92).setScale(0.28).setFlipX(true).setDepth(lhY + 16);
      }
      if (this.textures.exists('props_coastal_marram_grass')) {
        this.add.image(lhX - 148, lhY + 34, 'props_coastal_marram_grass').setOrigin(0.5, 0.92).setScale(0.30).setDepth(lhY + 12);
        this.add.image(lhX + 144, lhY + 30, 'props_coastal_marram_grass').setOrigin(0.5, 0.92).setScale(0.28).setFlipX(true).setDepth(lhY + 10);
      }
      if (this.textures.exists('props_coastal_boundary_cairn')) {
        this.add.image(lhX - 166, lhY + 56, 'props_coastal_boundary_cairn').setOrigin(0.5, 0.9).setScale(0.34).setDepth(lhY + 26);
      }

      this.add.image(lhX, lhY + 12, 'ground_shadow').setScale(3.1, 1.25).setAlpha(0.34).setDepth(lhY - 4);
      const lhImg = this.add
        .image(lhX, lhY, 'props_coastal_lighthouse')
        .setOrigin(0.5, 0.92)
        .setScale(0.98)
        .setDepth(lhY);
      this.harborBuildings.push({ sprite: lhImg, baseX: lhX, baseY: lhY, halfW: 145, height: 470 });
      this.blockers.push({ x: lhX, y: lhY - 36, r: 108 });

      // Warm amber beacon glow pulsing gently inside the brass lantern house
      this.addWarmFlameGlow(lhX + 2, lhY - 365, 68, lhY + 6, 0.92);
      const beaconHalo = this.add
        .image(lhX + 2, lhY - 365, 'soft_glow')
        .setTint(0xffe096)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.85)
        .setAlpha(0.32)
        .setDepth(lhY + 8);
      this.tweens.add({
        targets: beaconHalo,
        scale: 2.35,
        alpha: 0.56,
        duration: 2100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.interactives.push({
        id: 'coast_old_vigil_lighthouse',
        x: lhX,
        y: lhY + 68,
        radius: 138,
        label: 'Inspect Old First Vigil Lighthouse',
        onInteract: () => {
          audioManager.playSfx('click');
          const visitBeat = 'coast_old_vigil_lighthouse_visited';
          const firstVisit = !gameStore.seenStoryBeats.has(visitBeat);
          let bonusNote = '';
          if (firstVisit) {
            gameStore.seenStoryBeats.add(visitBeat);
            audioManager.playSfx('victory');
            gameStore.salvage.cut_lenses = (gameStore.salvage.cut_lenses ?? 0) + 2;
            gameStore.emitHudUpdate();
            void gameStore.saveNow();
            bonusNote = '\n\n✦ Recovered from the keeper\'s brass locker: +2 Cut Lenses!';
          }
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: isLlew ? 'Pemberton • First Vigil Lighthouse' : 'Nick • First Vigil Lighthouse',
            portrait: isLlew ? 'pemberton' : 'nick',
            speakerTone: isLlew ? 'llew' : 'sullivan',
            body: isLlew
              ? 'Salt-worn chalk masonry rises above the eastern headland, a weathered bronze plaque bolted beside the oak keeper\'s door:\n\n' +
                '"RAISED BY THE FIRST VIGIL — FOR EVERY KEEL THAT ANSWERS THE BELL IN FOG OR GALE."\n\n' +
                'Pemberton traces the tarnished crest with a gloved hand: "Long before our House ever patrolled these cliffs, the First Vigil kept this lantern burning against sea-wraiths and reef-squalls alike. Even now, its brass mirror still catches the sun."' +
                bonusNote
              : 'Salt-worn chalk masonry rises above the eastern headland, a weathered bronze plaque bolted beside the oak keeper\'s door:\n\n' +
                '"RAISED BY THE FIRST VIGIL — FOR EVERY KEEL THAT ANSWERS THE BELL IN FOG OR GALE."\n\n' +
                'Nick glances up at the softly glowing brass lantern house with a quiet nod: "Old salt-dogs in Saltport still swear the First Vigil\'s keepers lit this bluff with ward-oil so lost crews could steer clear of the western shoals. Funny how a good light outlasts every storm."' +
                bonusNote,
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // 3. Two weathered coastal fishing boats pulled cleanly up onto the sandy beaches (extra/misaligned dockside boats removed)
    const boats: Array<{ id: string; x: number; y: number; scale: number; flip: boolean; name: string; note: string }> = [
      {
        id: 'coast_boat_westcliff',
        x: getSouthernCoastBoundsAtY(3400).minX + 145,
        y: 3400,
        scale: 0.52,
        flip: true,
        name: 'Weathered Westcliff Dory',
        note: 'A salt-worn wooden fishing boat rests high on the shingle, its blue-and-ochre hull scarred by winter swells. Oars and coiled hemp rope lie stowed neatly beneath the thwarts.',
      },
      {
        id: 'coast_boat_eastcove',
        x: getSouthernCoastBoundsAtY(6620).maxX - 150,
        y: 6620,
        scale: 0.52,
        flip: false,
        name: 'Eastcove Herring Skiff',
        note: 'Pulled clear of the rising tide, this broad-beamed herring skiff smells faintly of pine tar, brine, and freshly mended twine.',
      },
    ];
    for (const bt of boats) {
      if (this.textures.exists('props_weathered_fishing_boat')) {
        this.add.image(bt.x, bt.y + 8, 'ground_shadow').setScale(1.65, 0.72).setAlpha(0.28).setDepth(bt.y - 4);
        this.add
          .image(bt.x, bt.y, 'props_weathered_fishing_boat')
          .setOrigin(0.5, 0.78)
          .setScale(bt.scale)
          .setFlipX(bt.flip)
          .setDepth(bt.y);
        this.blockers.push({ x: bt.x, y: bt.y - 4, r: 58 });
      }
      this.interactives.push({
        id: bt.id,
        x: bt.x,
        y: bt.y + 28,
        radius: 108,
        label: `Inspect ${bt.name}`,
        onInteract: () => {
          audioManager.playSfx('click');
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: bt.name,
            portrait: isLlew ? 'orion' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body: bt.note,
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    // 4. Saltport Harbor Big-Fish Competition Judge (Angler-Judge Merrick right beside the quay lantern north of the docks!)
    const judgeX = hx + 124;
    const judgeY = shoreAtHarbor - 216;
    if (this.textures.exists('npc_hunter_rowan') || this.textures.exists('npc_villager_man')) {
      const tex = this.textures.exists('npc_hunter_rowan') ? 'npc_hunter_rowan' : 'npc_villager_man';
      const sh = this.add.image(judgeX, judgeY - 2, 'ground_shadow').setScale(0.76, 0.5).setDepth(judgeY - 2);
      const sp = this.add.sprite(judgeX, judgeY, tex).setOrigin(0.5, 1).setScale(0.228).setDepth(judgeY);
      const tag = this.add
        .text(judgeX, judgeY - 138, '🎣 Big-Fish Derby Weigh-In', {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '12px',
          color: '#ffe8a8',
          backgroundColor: 'rgba(20, 32, 44, 0.86)',
          padding: { x: 7, y: 3 },
          stroke: '#0d1822',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(judgeY + 12);
      this.harborOutdoorObjects.push(sh, sp, tag);
    }
    this.harborShelterInteractiveIds.add('saltport_big_fish_derby');
    this.interactives.push({
      id: 'saltport_big_fish_derby',
      x: judgeX,
      y: judgeY + 18,
      radius: 112,
      label: 'Enter Saltport Big-Fish Competition (Angler-Judge Merrick)',
      onInteract: () => {
        if (gameStore.crimsonDuskActive) return;
        audioManager.playSfx('click');
        audioManager.playHarborVoice('sailor');
        this.openBigFishDerbyDialogue();
      },
    });
  }

  private getLegendaryOceanCatches(): string[] {
    const out: string[] = [];
    for (const beat of gameStore.seenStoryBeats) {
      if (beat.startsWith('ocean_legendary_catch:')) {
        out.push(beat.slice('ocean_legendary_catch:'.length));
      }
    }
    return out;
  }

  private openBigFishDerbyDialogue(feedback?: string): void {
    const rec = this.getOceanFishBestRecord();
    const catchCount = this.getOceanFishCatchCount();
    const equippedRod = getEquippedFishingRod();
    const legendaries = this.getLegendaryOceanCatches();
    const tiers: Array<{
      id: string;
      name: string;
      minLb: number;
      minCatches: number;
      minLegendaries?: number;
      requiresTier?: string;
      coin: number;
      rewardSummary: string;
      grant: () => void;
    }> = [
      {
        id: 'coast_derby_bronze',
        name: 'Bronze Angler Tier (15+ lb • 5 Catches)',
        minLb: 15,
        minCatches: 5,
        coin: 120,
        rewardSummary: '🎣 Oakwood Rod (+25% Rare & Treasure Odds) • +120 Coin & +2 Silverfin Scales',
        grant: () => {
          gameStore.stats.coin += 120;
          gameStore.monsterIngredients.silverfin_scale = (gameStore.monsterIngredients.silverfin_scale ?? 0) + 2;
        },
      },
      {
        id: 'coast_derby_silver',
        name: 'Silver Angler Tier (28+ lb • 15 Catches)',
        minLb: 28,
        minCatches: 15,
        requiresTier: 'coast_derby_bronze',
        coin: 250,
        rewardSummary: '🎣 Silverfin Rod (+55% Rare & Treasure Odds) • +250 Coin, +2 Cordials & +2 Moonlit River Pearls',
        grant: () => {
          gameStore.stats.coin += 250;
          gameStore.stats.potions += 2;
          gameStore.monsterIngredients.moonlit_river_pearl = (gameStore.monsterIngredients.moonlit_river_pearl ?? 0) + 2;
        },
      },
      {
        id: 'coast_derby_gold',
        name: 'Gold Angler Tier (42+ lb • 30 Catches)',
        minLb: 42,
        minCatches: 30,
        requiresTier: 'coast_derby_silver',
        coin: 450,
        rewardSummary: '⚡ Stormcast Rod (+95% Rare & Treasure Odds) • +450 Coin, +2 Revival Tonics & +2 Starlight Essences',
        grant: () => {
          gameStore.stats.coin += 450;
          gameStore.stats.revivalTonics += 2;
          gameStore.monsterIngredients.starlight_essence = (gameStore.monsterIngredients.starlight_essence ?? 0) + 2;
        },
      },
      {
        id: 'coast_derby_grand',
        name: 'Grand Angler Champion (65+ lb • 55 Catches • 2 Legends)',
        minLb: 65,
        minCatches: 55,
        minLegendaries: 2,
        requiresTier: 'coast_derby_gold',
        coin: 800,
        rewardSummary: '★ Stormcast Champion Emblem (+115% Rare & Treasure Odds) • +800 Coin, +3 Starlight Essences & +250 Party XP',
        grant: () => {
          gameStore.stats.coin += 800;
          gameStore.monsterIngredients.starlight_essence = (gameStore.monsterIngredients.starlight_essence ?? 0) + 3;
          gameStore.grantPartyXp(250);
        },
      },
    ];

    const boardEntries = [
      { angler: 'Captain Bramble', catchName: 'Golden Crest-Tuna', lb: 42.4 },
      { angler: 'Quartermaster Brinebeard', catchName: 'Saltport Halibut', lb: 31.0 },
      { angler: 'Mair the Fishwife', catchName: 'Red-Fin Sea-Gurnard', lb: 19.2 },
      { angler: 'Dockhand Emrys', catchName: 'Spotted Sea-Bass', lb: 11.5 },
    ];
    if (rec.weightLb > 0) {
      boardEntries.push({
        angler: gameStore.isLlewPartyActive() ? '★ House Llew (You)' : '★ Your Party',
        catchName: rec.species,
        lb: rec.weightLb,
      });
    }
    boardEntries.sort((a, b) => b.lb - a.lb);

    const MODAL_ID = 'saltport-big-fish-derby-modal';
    const existing = document.getElementById(MODAL_ID);
    if (existing) existing.remove();

    this.dialogueOpen = true;
    gameEvents.emit('ui:dialogue-state', true);

    const overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.style.cssText = [
      'position:fixed;inset:0;z-index:2600;',
      'background:rgba(16,12,8,0.74);backdrop-filter:blur(2px);',
      'display:flex;align-items:center;justify-content:center;padding:14px;',
    ].join('');

    const card = document.createElement('div');
    card.style.cssText = [
      'width:min(780px,96vw);max-height:92vh;overflow-y:auto;',
      'background:linear-gradient(170deg,#f9f0d8 0%,#ebd8b0 100%);',
      'border:3px solid #6b4522;border-radius:14px;',
      'box-shadow:0 18px 46px rgba(10,6,2,0.58),inset 0 1px 0 rgba(255,252,240,0.85);',
      'padding:18px 22px;color:#2c1a0e;font-family:Georgia,serif;',
    ].join('');
    overlay.appendChild(card);

    const closeModal = () => {
      window.removeEventListener('keydown', onKeyDown);
      overlay.remove();
      this.dialogueOpen = false;
      gameEvents.emit('ui:dialogue-state', false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        audioManager.playSfx('click');
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const esc = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const tiersHtml = tiers
      .map((t) => {
        const claimed = gameStore.seenStoryBeats.has(t.id);
        const prevOk = !t.requiresTier || gameStore.seenStoryBeats.has(t.requiresTier);
        const legOk = !t.minLegendaries || legendaries.length >= t.minLegendaries;
        const ready = !claimed && prevOk && rec.weightLb >= t.minLb && catchCount >= t.minCatches && legOk;
        const lbPct = Math.min(1, rec.weightLb / t.minLb);
        const cntPct = Math.min(1, catchCount / t.minCatches);
        const pct = Math.min(100, Math.round(((lbPct + cntPct) * 0.5) * 100));
        const badge = claimed
          ? `<span style="background:#2d6a4f;color:#f6f1e1;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">✓ Claimed</span>`
          : ready
            ? `<button type="button" data-claim-tier="${t.id}" style="background:linear-gradient(180deg,#b87d28,#8c5514);color:#fff8e6;border:2px solid #59330a;border-radius:8px;padding:5px 12px;font-family:'MedievalSharp',Georgia,serif;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.22);">★ Claim Reward</button>`
            : !prevOk
              ? `<span style="background:rgba(90,62,36,0.14);color:#5c3d22;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">Unlock Prior Tier First</span>`
              : `<span style="background:rgba(90,62,36,0.14);color:#5c3d22;padding:3px 9px;border-radius:999px;font-size:11px;font-weight:700;">${rec.weightLb.toFixed(1)}/${t.minLb} lb • ${catchCount}/${t.minCatches} fish${t.minLegendaries ? ` • ${legendaries.length}/${t.minLegendaries} Legends` : ''}</span>`;
        const borderCol = ready ? '#b87d28' : claimed ? '#4a7c59' : 'rgba(107,69,34,0.28)';
        const bgCol = ready
          ? 'rgba(255,244,210,0.92)'
          : claimed
            ? 'rgba(232,243,231,0.68)'
            : 'rgba(255,250,236,0.58)';
        return `
          <div style="border:2px solid ${borderCol};background:${bgCol};border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#2b180b;">${esc(t.name)}</div>
              ${badge}
            </div>
            <div style="font-size:12.5px;color:#4a311c;line-height:1.35;">${esc(t.rewardSummary)}</div>
            <div style="height:6px;background:rgba(82,54,28,0.16);border-radius:999px;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:${claimed ? '#3a7d5c' : ready ? '#c98a26' : '#8b6844'};border-radius:999px;"></div>
            </div>
          </div>`;
      })
      .join('');

    const boardHtml = boardEntries
      .map((e, i) => {
        const isYou = e.angler.startsWith('★');
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 9px;border-radius:7px;${
            isYou
              ? 'background:rgba(196,138,44,0.22);border:1px solid rgba(168,108,24,0.45);font-weight:700;'
              : 'background:rgba(255,250,236,0.45);border:1px solid rgba(107,69,34,0.16);'
          }font-size:12.5px;">
            <span><strong>#${i + 1}</strong> ${esc(e.angler)}</span>
            <span style="color:#4b3019;">${esc(e.catchName)} • <strong>${e.lb.toFixed(1)} lb</strong></span>
          </div>`;
      })
      .join('');

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:2px solid rgba(107,69,34,0.3);padding-bottom:10px;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <img src="assets/sprites/portrait_harbor_sailor.jpg" alt="Angler-Judge Merrick" style="width:54px;height:54px;border-radius:10px;border:2px solid #6b4522;object-fit:cover;box-shadow:0 3px 8px rgba(0,0,0,0.25);" />
          <div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:20px;font-weight:700;color:#2b1608;">🎣 Saltport Big-Fish Competition</div>
            <div style="font-size:12.5px;color:#5c3d22;">Angler-Judge Merrick • Official Harbor Weigh-In Ledger</div>
          </div>
        </div>
        <button type="button" id="bfd-close-btn" style="background:rgba(82,54,28,0.14);color:#2c1a0e;border:1.5px solid #6b4522;border-radius:8px;padding:6px 12px;font-family:'MedievalSharp',Georgia,serif;font-size:13px;cursor:pointer;">Back to Docks</button>
      </div>
      ${
        feedback
          ? `<div style="background:rgba(45,106,79,0.14);border:1.5px solid #3a7d5c;border-radius:9px;padding:9px 12px;margin-bottom:12px;font-size:13px;color:#1d4732;line-height:1.4;">${esc(feedback).replace(/\n/g, '<br/>')}</div>`
          : ''
      }
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:14px;">
        <div style="background:rgba(255,250,236,0.72);border:1.5px solid rgba(107,69,34,0.34);border-radius:10px;padding:10px 12px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#734d28;font-weight:700;">Equipped Fishing Rod</div>
          <div style="font-family:'MedievalSharp',Georgia,serif;font-size:16px;font-weight:700;margin-top:3px;color:#2b180b;">🎣 ${esc(equippedRod.name)}</div>
          <div style="font-size:12px;color:#4f351e;margin-top:2px;">${esc(equippedRod.shortBonus)}</div>
        </div>
        <div style="background:rgba(255,250,236,0.72);border:1.5px solid rgba(107,69,34,0.34);border-radius:10px;padding:10px 12px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#734d28;font-weight:700;">Your Biggest Ocean Catch</div>
          <div style="font-family:'MedievalSharp',Georgia,serif;font-size:16px;font-weight:700;margin-top:3px;color:#2b180b;">${
            rec.weightLb > 0 ? `${esc(rec.species)} (${rec.weightLb.toFixed(1)} lb)` : 'No Catch Recorded Yet'
          }</div>
          <div style="font-size:12px;color:#4f351e;margin-top:2px;">${
            rec.weightLb > 0
              ? 'Certified on Merrick\'s brass harbor scale'
              : 'Cast a line at any shimmering Ocean Fishing Spot!'
          }</div>
        </div>
      </div>
      <div style="background:rgba(255,248,228,0.65);border:1.5px solid rgba(138,98,38,0.34);border-radius:10px;padding:9px 12px;margin-bottom:14px;font-size:12.5px;color:#3d2612;">
        <strong>🏆 Legendary Angler Trophies (${legendaries.length}/3):</strong> ${
          legendaries.length > 0
            ? esc(legendaries.join(' • '))
            : 'Hook a deep-sea Legend (Tempest Sovereign Marlin, Leviathan Gold-Sturgeon, or Abyssal Crown-Oarfish)!'
        }
      </div>
      <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#2b1608;margin-bottom:7px;">🏅 Prize Tiers &amp; Rod Upgrades</div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">${tiersHtml}</div>
      <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#2b1608;margin-bottom:7px;">📜 Saltport Harbor Leaderboard</div>
      <div style="display:flex;flex-direction:column;gap:5px;">${boardHtml}</div>
    `;

    card.querySelector('#bfd-close-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeModal();
    });
    card.querySelectorAll<HTMLButtonElement>('[data-claim-tier]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.getAttribute('data-claim-tier');
        const tier = tiers.find((t) => t.id === tid);
        const prevOk = !tier?.requiresTier || gameStore.seenStoryBeats.has(tier.requiresTier);
        const legOk = !tier?.minLegendaries || legendaries.length >= tier.minLegendaries;
        if (!tier || gameStore.seenStoryBeats.has(tier.id) || !prevOk || !legOk || rec.weightLb < tier.minLb || catchCount < tier.minCatches) return;
        gameStore.seenStoryBeats.add(tier.id);
        tier.grant();
        audioManager.playSfx('victory');
        gameStore.emitHudUpdate();
        void gameStore.saveNow();
        closeModal();
        this.openBigFishDerbyDialogue(
          `Angler-Judge Merrick rings the brass harbor bell! "Weighted and certified—${rec.weightLb.toFixed(1)} lb ${rec.species}!\n✦ Claimed ${tier.name}: ${tier.rewardSummary}!"`
        );
      });
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        audioManager.playSfx('click');
        closeModal();
      }
    });
    document.body.appendChild(overlay);
  }

  private buildOceanFishingSpots(): void {
    const hx = SOUTHERN_COAST_QUEST_COORDS.harborTown.x;
    const shoreAtHarbor = getSouthernCoastShorelineY(hx);

    const spots: Array<{ id: string; name: string; x: number; y: number }> = [
      { id: 'ocean_fish_harbor_west_pier', name: 'Saltport West Shore', x: hx - 135, y: shoreAtHarbor - 65 },
      { id: 'ocean_fish_harbor_east_pier', name: 'Saltport East Cove', x: hx + 335, y: shoreAtHarbor - 70 },
      { id: 'ocean_fish_westcliff_dock', name: 'Westcliff Landing', x: getSouthernCoastBoundsAtY(3620).minX + 72, y: 3620 },
      { id: 'ocean_fish_eastcove_dock', name: 'Eastcove Landing', x: getSouthernCoastBoundsAtY(6380).maxX - 72, y: 6380 },
      { id: 'ocean_fish_galebreak_dock', name: 'Galebreak Shore', x: 3980, y: getSouthernCoastShorelineY(3980) - 72 },
    ];

    const oceanSpecies: Array<{
      name: string;
      minLb: number;
      maxLb: number;
      weight: number;
      coin: number;
      tier: 'common' | 'rare' | 'trophy' | 'legendary';
      reagent?: 'silverfin_scale' | 'moonlit_river_pearl' | 'starlight_essence' | 'abyssal_ink' | 'storm_scale' | 'luminescent_roe';
      reagentAmt?: number;
      reagentLabel?: string;
      relicId?: 'sea_glass_tide_charm' | 'sunken_mariner_locket' | 'abyssal_pearl_pendant';
      relicName?: string;
    }> = [
      { name: 'Atlantic Mackerel', minLb: 3.2, maxLb: 7.4, weight: 28, coin: 24, tier: 'common', reagent: 'silverfin_scale', reagentAmt: 1, reagentLabel: '+1 Silverfin Scale' },
      { name: 'Silver Sea-Bream', minLb: 5.5, maxLb: 11.8, weight: 24, coin: 32, tier: 'common', reagent: 'silverfin_scale', reagentAmt: 1, reagentLabel: '+1 Silverfin Scale' },
      { name: 'Spotted Sea-Bass', minLb: 8.6, maxLb: 16.5, weight: 19, coin: 46, tier: 'rare', reagent: 'storm_scale', reagentAmt: 1, reagentLabel: '+1 Storm-Scale' },
      { name: 'Red-Fin Sea-Gurnard', minLb: 12.0, maxLb: 22.8, weight: 14, coin: 64, tier: 'rare', reagent: 'luminescent_roe', reagentAmt: 1, reagentLabel: '+1 Luminescent Roe' },
      { name: 'Abyssal Lantern-Squid', minLb: 15.5, maxLb: 27.4, weight: 11, coin: 82, tier: 'rare', reagent: 'abyssal_ink', reagentAmt: 1, reagentLabel: '+1 Abyssal Ink', relicId: 'sea_glass_tide_charm', relicName: 'Sea-Glass Tide Charm' },
      { name: 'Saltport Halibut', minLb: 19.5, maxLb: 34.6, weight: 8, coin: 98, tier: 'trophy', reagent: 'storm_scale', reagentAmt: 2, reagentLabel: '+2 Storm-Scales', relicId: 'sunken_mariner_locket', relicName: "Sunken Mariner's Locket" },
      { name: 'Golden Crest-Tuna', minLb: 28.0, maxLb: 47.5, weight: 5, coin: 155, tier: 'trophy', reagent: 'luminescent_roe', reagentAmt: 2, reagentLabel: '+2 Luminescent Roe', relicId: 'sunken_mariner_locket', relicName: "Sunken Mariner's Locket" },
      { name: 'Tempest Sovereign Marlin', minLb: 44.0, maxLb: 61.5, weight: 3, coin: 260, tier: 'legendary', reagent: 'storm_scale', reagentAmt: 2, reagentLabel: '+2 Storm-Scales', relicId: 'abyssal_pearl_pendant', relicName: 'Abyssal Pearl Pendant' },
      { name: 'Leviathan Gold-Sturgeon', minLb: 52.0, maxLb: 74.0, weight: 2.2, coin: 310, tier: 'legendary', reagent: 'luminescent_roe', reagentAmt: 2, reagentLabel: '+2 Luminescent Roe', relicId: 'abyssal_pearl_pendant', relicName: 'Abyssal Pearl Pendant' },
      { name: 'Abyssal Crown-Oarfish', minLb: 60.0, maxLb: 88.0, weight: 1.8, coin: 380, tier: 'legendary', reagent: 'abyssal_ink', reagentAmt: 2, reagentLabel: '+2 Abyssal Ink', relicId: 'abyssal_pearl_pendant', relicName: 'Abyssal Pearl Pendant' },
    ];

    for (const sp of spots) {
      const ripple = this.add
        .ellipse(sp.x, sp.y + 8, 66, 26, 0x72e2ec, 0.22)
        .setStrokeStyle(2.2, 0xd4fcff, 0.78)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(-82);
      this.tweens.add({
        targets: ripple,
        scaleX: { from: 0.85, to: 1.24 },
        scaleY: { from: 0.85, to: 1.24 },
        alpha: { from: 0.65, to: 0.14 },
        duration: 1850,
        repeat: -1,
        ease: 'Sine.easeOut',
      });
      if (this.textures.exists('soft_glow')) {
        const shimmer = this.add
          .image(sp.x, sp.y + 4, 'soft_glow')
          .setTint(0x90f0f8)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDisplaySize(96, 56)
          .setAlpha(0.34)
          .setDepth(-83);
        this.tweens.add({
          targets: shimmer,
          alpha: { from: 0.2, to: 0.48 },
          duration: 1500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      const launchOceanFishing = () => {
        openUnderwaterFishingMiniGame({
          spotName: sp.name,
          environment: 'ocean',
          onCaught: (result) => {
            const rod = result.rod;
            const isTreasureRoll =
              result.caughtKind === 'treasure' || Math.random() < 0.18 + rod.treasureOddsBonus * 0.22;

            // Filter / bias species pool by the actual silhouette hooked + rod tier
            const pool =
              result.caughtKind === 'trophy'
                ? oceanSpecies.filter((s) => s.tier === 'trophy' || s.tier === 'legendary')
                : result.caughtKind === 'rare'
                  ? oceanSpecies.filter((s) => s.tier === 'rare' || s.tier === 'trophy')
                  : oceanSpecies;

            const weighted = pool.map((s) => ({
              entry: s,
              w:
                s.tier === 'legendary'
                  ? rod.tier < 2
                    ? s.weight * 0.15
                    : s.weight * (1 + rod.rareOddsBonus * 1.15)
                  : s.tier === 'trophy'
                    ? rod.tier === 0
                      ? s.weight * 0.35
                      : s.weight * (1 + rod.rareOddsBonus * 0.85)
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
              result.caughtKind === 'trophy' || caught.tier === 'legendary'
                ? 0.42 + Math.random() * 0.58
                : Math.min(1, Math.random() + rod.rareOddsBonus * 0.12);
            const weightLb = Number((caught.minLb + weightRoll * (caught.maxLb - caught.minLb)).toFixed(1));
            this.incrementOceanFishCatchCount();
            const isNewBest = this.saveOceanFishBestRecord(weightLb, caught.name);

            const isLegendary = caught.tier === 'legendary';
            let legendaryBanner = '';
            if (isLegendary) {
              const legKey = `ocean_legendary_catch:${caught.name}`;
              const firstTime = !gameStore.seenStoryBeats.has(legKey);
              gameStore.seenStoryBeats.add(legKey);
              gameStore.recordRareFish(caught.name);
              legendaryBanner = firstTime
                ? `\n\n👑 LEGENDARY OCEAN CATCH RECORDED! ${caught.name} has been inscribed in Angler-Judge Merrick's Hall of Legends!`
                : `\n\n👑 LEGENDARY CATCH! Another colossal ${caught.name} hauled from the deep!`;
            }

            audioManager.playSfx(isLegendary || isNewBest || isTreasureRoll ? 'victory' : 'heal');
            const gained: string[] = [`+${caught.coin} Coin (market sale)`];
            gameStore.stats.coin += caught.coin;
            if (caught.reagent) {
              const amt = caught.reagentAmt ?? 1;
              gameStore.monsterIngredients[caught.reagent] = (gameStore.monsterIngredients[caught.reagent] ?? 0) + amt;
              if (caught.reagentLabel) gained.push(caught.reagentLabel);
            }
            if (isLegendary) {
              // Legendary fish also yield a bonus Abyssal Ink or Luminescent Roe for Alchemy Workbench!
              gameStore.monsterIngredients.abyssal_ink = (gameStore.monsterIngredients.abyssal_ink ?? 0) + 1;
              gained.push('+1 Bonus Abyssal Ink');
            }

            // Sunken Relics & Coastal Trinkets (sea-glass charm, mariner's locket, abyssal pearl pendant)
            let relicText = '';
            const relicCandidates: Array<{ id: 'sea_glass_tide_charm' | 'sunken_mariner_locket' | 'abyssal_pearl_pendant'; name: string }> = [
              { id: 'sea_glass_tide_charm', name: 'Sea-Glass Tide Charm' },
              { id: 'sunken_mariner_locket', name: "Sunken Mariner's Locket" },
              { id: 'abyssal_pearl_pendant', name: 'Abyssal Pearl Pendant' },
            ];
            if (isLegendary && caught.relicId && !gameStore.ownedEquipment.has(caught.relicId)) {
              gameStore.grantEquipment(caught.relicId);
              relicText = `\n\n✦ Sunken Relic Recovered! Tangled in its fins gleams the ${caught.relicName} (Equip in Party Menu [C])!`;
            } else if (isTreasureRoll) {
              const unownedRelic = relicCandidates.find((r) => !gameStore.ownedEquipment.has(r.id));
              if (unownedRelic && Math.random() < 0.48 + rod.treasureOddsBonus * 0.35) {
                gameStore.grantEquipment(unownedRelic.id);
                relicText = `\n\n⚓ Sunken Coastal Trinket Recovered! Your hook hauls up the ${unownedRelic.name} (Equip in Party Menu [C])!`;
              } else {
                const extraCoin = 65 + Math.floor(Math.random() * 65);
                gameStore.stats.coin += extraCoin;
                gameStore.salvage.cut_lenses = (gameStore.salvage.cut_lenses ?? 0) + 1;
                gameStore.monsterIngredients.moonlit_river_pearl =
                  (gameStore.monsterIngredients.moonlit_river_pearl ?? 0) + 1;
                relicText = `\n\n⚓ Maritime Treasure Snagged! A barnacle-crusted mariner's lockbox yields +${extraCoin} extra Coin, +1 Cut Lens & +1 Moonlit River Pearl!`;
              }
            }

            gameStore.emitHudUpdate();
            void gameStore.saveNow();

            const isLlew = gameStore.isLlewPartyActive();
            const rodTag = rod.tier > 0 ? ` with your ${rod.name}` : '';
            const recordBanner = isNewBest
              ? `\n\n🏆 NEW PERSONAL RECORD! Bring this ${weightLb.toFixed(1)} lb ${caught.name} to Angler-Judge Merrick at the Saltport Harbor Big-Fish Derby!`
              : '';

            gameEvents.emit('ui:show-dialogue', {
              speaker: isLegendary ? `👑 LEGENDARY CATCH • ${sp.name}!` : `🎣 Ocean Fishing • ${sp.name}`,
              portrait: isLlew ? 'hawke' : 'path',
              speakerTone: isLlew ? 'llew' : 'path',
              body:
                `The line snaps taut against the rolling surf—after a lively tussle${rodTag}, you land a gleaming ${caught.name} weighing ${weightLb.toFixed(1)} lb!\n\n` +
                `✦ Haul: ${gained.join(' • ')}${relicText}${legendaryBanner}${recordBanner}`,
              actions: [
                {
                  label: 'Cast Line Again',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    this.time.delayedCall(60, () => launchOceanFishing());
                  },
                },
                {
                  label: 'Reel In & Continue',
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
        id: sp.id,
        x: sp.x,
        y: sp.y,
        radius: 108,
        label: `🎣 Cast Ocean Fishing Line (${sp.name})`,
        onInteract: () => {
          launchOceanFishing();
        },
      });
    }
  }

  private buildCoastalSeagulls(): void {
    this.coastalSeagulls = [];
    this.seagullCryCooldown = 6 + Math.random() * 8;
    const gullCount = 14;
    for (let i = 0; i < gullCount; i++) {
      const startX = COAST_WORLD_MIN_X + 600 + this.hash(i * 41.3 + 5) * (COAST_WORLD_SPAN_X - 1200);
      const startY = 800 + this.hash(i * 67.9 + 11) * (WORLD_H - 1800);
      const dir = i % 2 === 0 ? 1 : -1;
      const speed = 78 + this.hash(i * 19.7 + 3) * 58;
      const vx = dir * speed;
      const vy = (this.hash(i * 29.1 + 7) - 0.42) * 34;
      const scale = 0.78 + this.hash(i * 13.7 + 2) * 0.42;

      const shadow = this.add
        .ellipse(startX, startY + 95, 22 * scale, 8 * scale, 0x1e2b33, 0.14)
        .setDepth(startY - 60);
      const bird = this.add.graphics().setDepth(99000);
      this.coastalSeagulls.push({
        bird,
        shadow,
        x: startX,
        y: startY,
        vx,
        vy,
        flapPhase: i * 1.15,
        flapSpeed: 4.8 + this.hash(i * 23.3) * 2.1,
        scale,
      });
    }
  }

  private updateCoastalSeagulls(dt: number): void {
    if (this.coastalSeagulls.length === 0) return;

    for (const g of this.coastalSeagulls) {
      g.x += g.vx * dt;
      g.y += g.vy * dt + Math.sin(this.elapsed * 0.8 + g.flapPhase) * 10 * dt;
      g.flapPhase += dt * g.flapSpeed;

      // Wrap smoothly across coastal sky
      if (g.x > COAST_WORLD_MAX_X + 400) g.x = COAST_WORLD_MIN_X - 360;
      if (g.x < COAST_WORLD_MIN_X - 400) g.x = COAST_WORLD_MAX_X + 360;
      if (g.y > WORLD_H + 300) g.y = 400;
      if (g.y < 200) g.y = WORLD_H - 500;

      g.shadow.setPosition(g.x + 16, g.y + 96);

      // Draw hand-inked soaring coastal seagull silhouette with flapping wings
      const wingLift = Math.sin(g.flapPhase) * 8.5 * g.scale;
      const span = 18 * g.scale;
      const facing = g.vx >= 0 ? 1 : -1;
      g.bird.clear();
      g.bird.setPosition(g.x, g.y);

      // Soft ivory-white wings with dark slate tips & ink outline
      g.bird.lineStyle(2.6 * g.scale, 0xf6f3ea, 0.94);
      g.bird.beginPath();
      g.bird.moveTo(-span, -wingLift);
      g.bird.lineTo(-span * 0.35, -wingLift * 0.45 - 2 * g.scale);
      g.bird.lineTo(0, 1.5 * g.scale);
      g.bird.lineTo(span * 0.35, -wingLift * 0.45 - 2 * g.scale);
      g.bird.lineTo(span, -wingLift);
      g.bird.strokePath();

      // Subtle slate wingtips & body ink
      g.bird.lineStyle(1.4 * g.scale, 0x3b4852, 0.82);
      g.bird.beginPath();
      g.bird.moveTo(-span, -wingLift);
      g.bird.lineTo(-span * 0.72, -wingLift * 0.75);
      g.bird.moveTo(span, -wingLift);
      g.bird.lineTo(span * 0.72, -wingLift * 0.75);
      g.bird.strokePath();

      g.bird.fillStyle(0xf8f6ee, 0.96);
      g.bird.fillEllipse(0, 1.5 * g.scale, 7 * g.scale, 3.6 * g.scale);
      g.bird.fillStyle(0xd99636, 0.92);
      g.bird.fillCircle(facing * 4.2 * g.scale, 1.2 * g.scale, 1.3 * g.scale);
    }

    // Dynamic shoreline proximity: make ocean wave crashes & gull cries noticeably stronger near the shore
    let shoreProx = 0.25;
    if (this.player && this.player.active) {
      const px = this.player.x;
      const py = this.player.y;
      const b = getSouthernCoastBoundsAtY(py);
      const dSouth = Math.max(0, getSouthernCoastShorelineY(px) - py);
      const dWest = Math.max(0, px - b.minX);
      const dEast = Math.max(0, b.maxX - px);
      const nearestShoreDist = Math.min(dSouth, dWest, dEast);
      shoreProx = Phaser.Math.Clamp(1 - nearestShoreDist / 1600, 0, 1);
      audioManager.setOceanShoreProximity(shoreProx);
    }

    // Occasional ambient coastal seagull cry (louder and more frequent close to the shoreline)
    this.seagullCryCooldown -= dt;
    if (this.seagullCryCooldown <= 0) {
      this.seagullCryCooldown = (11 - shoreProx * 4.5) + Math.random() * (12 - shoreProx * 4);
      if (!this.dialogueOpen && !gameStore.crimsonDuskActive) {
        audioManager.playSeagullCry(shoreProx);
      }
    }
  }

  private computeCoastEnemyLevel(y: number, seed: number): number {
    // Gradual Lv. 15 -> Lv. 18 ramp from the northern Coast entry down toward the Starwell
    const progress = Phaser.Math.Clamp((y - 600) / 12800, 0, 1);
    const jitter = (this.hash(seed) - 0.5) * 1.1;
    return Phaser.Math.Clamp(Math.round(15 + progress * 3.0 + jitter), 15, 18);
  }

  private spawnCoastalBeasts(): void {
    const configs: Array<{ kind: EnemyKind; tex: string; anim: string; scale: number; speed: number }> = [
      { kind: 'shellback_crab', tex: 'enemy_shellback_crab', anim: 'shellback-crab-walk', scale: 0.255, speed: 68 },
      { kind: 'tide_stalker', tex: 'enemy_tide_stalker', anim: 'tide-stalker-walk', scale: 0.335, speed: 92 },
      { kind: 'kelp_lurker', tex: 'enemy_kelp_lurker', anim: 'kelp-lurker-walk', scale: 0.295, speed: 64 },
      { kind: 'reef_leviathan', tex: 'enemy_reef_leviathan', anim: 'reef-leviathan-walk', scale: 0.3, speed: 60 },
    ];

    const harbor = SOUTHERN_COAST_QUEST_COORDS.harborTown;
    const stronghold = SOUTHERN_COAST_QUEST_COORDS.grayStronghold;
    const totalSpawns = 56;
    for (let i = 0; i < totalSpawns; i++) {
      const id = `coast_beast_${i}`;
      if (gameStore.defeatedSpawnIds.has(id)) continue;

      const sy = 1150 + (i / totalSpawns) * 12400 + (this.hash(i * 17.1) - 0.5) * 280;
      const b = getSouthernCoastBoundsAtY(sy);
      const sx = b.minX + 240 + this.hash(i * 37.9 + 11) * Math.max(300, b.maxX - b.minX - 480);

      if (sy > getSouthernCoastShorelineY(sx) - 240) continue;
      if (Math.abs(sx - getSouthernCoastRoadX(sy)) < 250) continue;
      if (this.isNearTrail(sx, sy, 90)) continue;
      if (Math.hypot(sx - harbor.x, sy - harbor.y) < 820) continue;
      if (this.interactives.some((inter) => Math.hypot(sx - inter.x, sy - inter.y) < 320)) continue;
      if (Math.hypot(sx - stronghold.x, sy - stronghold.y) < 540) continue;

      const level = this.computeCoastEnemyLevel(sy, i * 19.3 + 7.7);
      const pool = level <= 17 ? [configs[0], configs[1]] : level <= 18 ? [configs[0], configs[1], configs[2]] : [configs[1], configs[2], configs[3]];
      const cfg = pool[Math.floor(this.hash(i * 53.7) * pool.length)];
      if (!this.textures.exists(cfg.tex)) continue;

      const shadow = this.add.image(sx, sy - 2, 'ground_shadow').setScale(1.12, 0.58).setAlpha(0.32).setDepth(sy - 3);
      const sprite = this.add.sprite(sx, sy, cfg.tex).setOrigin(0.5, 0.94).setScale(cfg.scale).setDepth(sy);
      if (this.anims.exists(cfg.anim)) sprite.play(cfg.anim);

      const tmpl = ENEMY_TEMPLATES[cfg.kind];
      const badge = this.add
        .text(sx, sy - 118, `Lv. ${level} ${tmpl.name}`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '12px',
          color: level >= 18 ? '#ffd6a6' : '#fff6dc',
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
        patrolRadius: 140 + this.hash(i * 11.9) * 110,
        patrolSpeed: cfg.speed,
        angle: this.hash(i * 23.1) * Math.PI * 2,
        sprite,
        shadow,
        badge,
        scale: cfg.scale,
        animKey: cfg.anim,
      });
    }
    this.syncCoastalDuskBeasts(gameStore.crimsonDuskActive);
  }

  private syncCoastalDuskBeasts(duskActive: boolean): void {
    this.lastSyncedDuskState = duskActive;
    // Shelter Saltport Harbor outdoor townsfolk & pirates indoors during Crimson Dusk
    for (const obj of this.harborOutdoorObjects) {
      if ('setVisible' in obj && typeof (obj as Phaser.GameObjects.Image).setVisible === 'function') {
        (obj as Phaser.GameObjects.Image).setVisible(!duskActive);
      }
    }
    for (const beast of this.roamingBeasts) {
      if (!beast.sprite.active) continue;
      if (duskActive && !beast.isDuskTransformed) {
        beast.isDuskTransformed = true;
        beast.kind = beast.level >= 18 ? 'crimson_phantom' : 'crimson_ghoul';
        const tmpl = ENEMY_TEMPLATES[beast.kind];
        beast.sprite.setTint(0xe07a8a);
        beast.badge.setText(`Lv. ${beast.level} ${tmpl.name}`).setColor('#ffb8c4');
      } else if (!duskActive && beast.isDuskTransformed) {
        beast.isDuskTransformed = false;
        beast.kind = beast.baseKind;
        const tmpl = ENEMY_TEMPLATES[beast.baseKind];
        beast.sprite.clearTint();
        beast.badge.setText(`Lv. ${beast.level} ${tmpl.name}`).setColor(beast.level >= 18 ? '#ffd6a6' : '#fff6dc');
      }
    }
  }

  private createCrimsonDuskOverlay(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    this.crimsonOverlayRect = this.add
      .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0x260814, 1)
      .setScrollFactor(0)
      .setAlpha(gameStore.crimsonDuskActive ? 0.26 : 0)
      .setDepth(36100);
    this.crimsonGlowOverlay = this.add
      .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0x8f1832, 1)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setAlpha(gameStore.crimsonDuskActive ? 0.34 : 0)
      .setDepth(36101);
  }

  private createQuestCompass(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const compassGfx = this.add.graphics();
    compassGfx.fillStyle(0x2a1b10, 0.44);
    compassGfx.fillCircle(0, 0, 22);
    compassGfx.lineStyle(2, 0xf2cf7e, 0.88);
    compassGfx.strokeCircle(0, 0, 22);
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
    const seen = gameStore.seenStoryBeats;
    if (gameStore.isRedStoryActive()) {
      return SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell;
    }
    if (gameStore.isLlewPartyActive()) {
      if (seen.has('llew_owen_stronghold_confirmed')) {
        return SOUTHERN_COAST_QUEST_COORDS.grayStronghold;
      }
      if (seen.has('llew_pemberton_taken') || seen.has('starwell_artifact_recovered')) {
        return SOUTHERN_COAST_QUEST_COORDS.harborMasterOwen;
      }
      const mapRecovered =
        seen.has('llew_story_dispatch_recovered') ||
        seen.has('llew_story_saltport_brawl_won') ||
        seen.has('llew_story_saltport_brawl_active_lock');
      if (mapRecovered) {
        return SOUTHERN_COAST_QUEST_COORDS.sunkenStarwell;
      }
      if (seen.has('llew_story_courier_callum_met')) {
        return SOUTHERN_COAST_QUEST_COORDS.saltedAnchorTavern;
      }
      return this.llewCourierTriggerPos ?? SOUTHERN_COAST_QUEST_COORDS.courierDavin;
    }
    if (!seen.has('coast_ward_west')) return SOUTHERN_COAST_QUEST_COORDS.waystoneWest;
    if (!seen.has('coast_ward_east')) return SOUTHERN_COAST_QUEST_COORDS.waystoneEast;
    if (!seen.has('coast_ward_south')) return SOUTHERN_COAST_QUEST_COORDS.waystoneSouth;
    if (!seen.has('coast_stronghold_unsealed')) {
      return SOUTHERN_COAST_QUEST_COORDS.grayStronghold;
    }
    return null;
  }

  private updateQuestCompass(dt: number): void {
    const container = this.questCompassContainer;
    if (!container || !container.active) return;

    const target = gameStore.questCompassEnabled ? this.getPrimaryStoryQuestTarget() : null;
    const blocked = !target || this.dialogueOpen || this.transitioning;
    const dist = target ? Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) : 0;
    const shouldShow = !blocked && dist > 280;
    const desiredAlpha = shouldShow ? 0.68 + 0.08 * Math.sin(this.elapsed * 2.8) : 0;
    this.questCompassAlpha = Phaser.Math.Linear(this.questCompassAlpha, desiredAlpha, 1 - Math.exp(-7 * dt));
    container.setAlpha(this.questCompassAlpha);
    if (this.questCompassAlpha < 0.01 || !target) return;

    const rawAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const zoom = Math.max(0.25, this.cameras.main.zoom || 1);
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
    const halfVisW = (viewW * 0.5) / zoom;
    const halfVisH = (viewH * 0.5) / zoom;
    const padX = 48 / zoom;
    const padY = 56 / zoom;
    const maxRight = Math.max(40, halfVisW - padX);
    const maxLeft = Math.max(40, halfVisW - padX);
    const maxDown = Math.max(40, halfVisH - padY);
    const maxUp = Math.max(40, halfVisH - padY);
    const tx = dirX > 0.0001 ? maxRight / dirX : dirX < -0.0001 ? maxLeft / -dirX : Infinity;
    const ty = dirY > 0.0001 ? maxDown / dirY : dirY < -0.0001 ? maxUp / -dirY : Infinity;
    const tEdge = Math.min(tx, ty);
    const goalX = Phaser.Math.Clamp(cx + dirX * tEdge, cx - maxLeft, cx + maxRight);
    const goalY = Phaser.Math.Clamp(cy + dirY * tEdge, cy - maxUp, cy + maxDown);

    if (!this.questCompassInitialized) {
      this.questCompassX = goalX;
      this.questCompassY = goalY;
      this.questCompassInitialized = true;
    } else {
      const posBlend = 1 - Math.exp(-8.5 * dt);
      this.questCompassX = Phaser.Math.Clamp(Phaser.Math.Linear(this.questCompassX, goalX, posBlend), cx - maxLeft, cx + maxRight);
      this.questCompassY = Phaser.Math.Clamp(Phaser.Math.Linear(this.questCompassY, goalY, posBlend), cy - maxUp, cy + maxDown);
    }

    container.setPosition(this.questCompassX, this.questCompassY).setScale(1 / zoom);
    this.questCompassArrow?.setRotation(this.questCompassAngle);
  }

  private performCoastalFastTravel(spotId: string): void {
    if (this.transitioning) return;
    if (gameStore.isLlewPartyActive()) return;
    const spot = SOUTHERN_COAST_FAST_TRAVEL_SPOTS.find((s) => s.id === spotId);
    if (!spot) return;
    if (gameStore.companion.mp < FAST_TRAVEL_WP_COST) {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path Dunning • Low Spirit (WP)',
        portrait: 'path',
        speakerTone: 'path',
        body:
          `Path lifts his oak staff, tracing a pale silver wayfarer's sigil—only for the runes to flicker softly.\n\n` +
          `"Sorry, Cutlass—I need ${FAST_TRAVEL_WP_COST} WP to cast the teleportation spell (I only have ${gameStore.companion.mp} WP left). Let's rest at a campfire or tavern hearth first!"`,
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
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    const tx = spot.x + 64;
    const ty = spot.y + 36;

    const arriveAtDest = (withBurst: boolean) => {
      this.player.setPosition(tx, ty);
      this.companion.setPosition(tx - 54, ty + 12);
      if (this.nickSprite) this.nickSprite.setPosition(tx + 54, ty + 12);
      if (this.barleySprite && gameStore.mounted) {
        this.barleySprite.setPosition(tx + 54, ty + 44);
      }
      this.pathTrail = [{ x: tx, y: ty }];
      this.syncMountedSprites();
      gameStore.southCoastPos = { x: Math.round(tx), y: Math.round(ty) };
      gameStore.revealSouthCoastAround(tx, ty, 1350);
      this.cameras.main.centerOn(tx, ty);
      this.cameras.main.fadeIn(260, 12, 10, 8);
      if (withBurst && this.textures.exists('veiled_rune_ring')) {
        const arriveRune = this.add
          .image(tx, ty, 'veiled_rune_ring')
          .setTint(0xffe999)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.2, 0.56)
          .setAlpha(0.85)
          .setDepth(ty - 4);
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
      gameEvents.emit('ui:show-toast', `✦ Path cast Wayfarer's Step → ${spot.label} (-${FAST_TRAVEL_WP_COST} WP)`);
      void gameStore.saveNow();
    };

    if (gameStore.mounted) {
      // Mounted fast travel: instant Wayfarer's Step without dismounting (consistent with Southern Road)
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
    const nickOrigScaleX = this.nickSprite ? this.nickSprite.scaleX : 0.3;
    const nickOrigScaleY = this.nickSprite ? this.nickSprite.scaleY : 0.3;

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
      .text(pathOrigX, pathOrigY - 118, `✦ Path weaves Wayfarer's Step → ${spot.label}...`, {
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
      const partyTargets = [this.player, this.companion, this.nickSprite].filter(
        (sp): sp is Phaser.GameObjects.Sprite => Boolean(sp && sp.visible)
      );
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
      if (this.nickSprite) {
        this.nickSprite.clearTint().setAlpha(1).setScale(nickOrigScaleX, nickOrigScaleY);
      }
      this.transitioning = false;
      arriveAtDest(true);
    });
  }

  private returnToSouthernRoad(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(320, 12, 10, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('SouthernRoadScene', {
        spawnPos: { x: 4200, y: 31520 },
        facing: 'up',
        encounterCooldown: 1.8,
      });
    });
  }

  private isBlocked(x: number, y: number): boolean {
    const gx = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.x;
    const gy = SOUTHERN_COAST_QUEST_COORDS.grayStronghold.y;
    const onStrongholdSandBar =
      y <= gy + 280 && Math.hypot((x - (gx + 35)) / 520, (y - (gy + 32)) / 320) <= 1.0;
    const b = this.getEffectiveCoastBoundsAtY(y);
    if (!onStrongholdSandBar && (x < b.minX + 56 || x > b.maxX - 56)) return true;
    if (y < NORTH_GATE_Y + 26 && Math.abs(x - NORTH_GATE_X) > NORTH_GATE_HALF_W - 14) return true;
    // Stop cleanly on damp sand/shingle before stepping into the ocean water along the south shore
    if (y > getSouthernCoastShorelineY(x) - 52) return true;
    for (const blk of this.blockers) {
      if (Math.hypot(x - blk.x, y - blk.y) < blk.r + 18) return true;
    }
    return false;
  }

  private handleWhistleForHorses(): void {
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

    gameStore.seenStoryBeats.add('southern_road_horses_whistled');

    // Pull any boarded mounts from the stable if the party doesn't have one assigned yet
    const takeStabledHorse = (): TamedMountData | null => {
      const idx = gameStore.stabledMounts.findIndex((m) => Boolean(m));
      if (idx < 0) return null;
      const horse = gameStore.stabledMounts[idx];
      gameStore.stabledMounts[idx] = null;
      if (horse) horse.pos = null;
      return horse ?? null;
    };

    const pemAbsent = gameStore.isPembertonAbsent();
    const leadSlot: 'brent' | 'path' = pemAbsent ? 'path' : 'brent';
    const compSlot: 'path' | 'sullivan' = pemAbsent ? 'sullivan' : 'path';
    let brentMount = gameStore.partyMounts[leadSlot];
    let pathMount = gameStore.partyMounts[compSlot];
    if (!pemAbsent && !brentMount) {
      const stabled = takeStabledHorse();
      if (stabled) {
        brentMount = stabled;
        gameStore.assignMount('brent', stabled);
      }
    }
    if (!pemAbsent && !pathMount) {
      const stabled = takeStabledHorse();
      if (stabled) {
        pathMount = stabled;
        gameStore.assignMount('path', stabled);
      }
    }
    if (!pemAbsent && !brentMount && !pathMount) {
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

    if (gameStore.mounted) {
      audioManager.playSfx('horse_nicker');
      gameEvents.emit('ui:show-toast', 'Your mounts are already beneath you! Press Space Bar to dismount.');
      return;
    }

    if (brentMount) {
      brentMount.pos = { x: Math.round(this.player.x - 68), y: Math.round(this.player.y + 18) };
    }
    if (pathMount) {
      pathMount.pos = { x: Math.round(this.companion.x - 64), y: Math.round(this.companion.y + 20) };
    }
    if (this.nickSprite) {
      const barleyPos = { x: Math.round(this.nickSprite.x - 74), y: Math.round(this.nickSprite.y + 18) };
      this.barleyParkedPos = barleyPos;
      const barleyMount = gameStore.getMount('sullivan');
      if (barleyMount) barleyMount.pos = barleyPos;
      if (this.barleySprite) this.barleySprite.setPosition(barleyPos.x, barleyPos.y);
    }
    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      const orionMount = gameStore.getMergedOrionMount();
      const hawkeMount = gameStore.getMergedHawkeMount();
      const ox = this.mStoryOrionSprite?.x ?? this.companion.x - 70;
      const oy = this.mStoryOrionSprite?.y ?? this.companion.y + 12;
      const hx = this.mStoryHawkeSprite?.x ?? ox - 76;
      const hy = this.mStoryHawkeSprite?.y ?? oy + 8;
      orionMount.pos = { x: Math.round(ox - 74), y: Math.round(oy + 18) };
      hawkeMount.pos = { x: Math.round(hx - 78), y: Math.round(hy + 20) };
    }

    audioManager.playSfx('horse_nicker');
    this.syncMountedSprites();
    gameStore.emitHudUpdate();
    void gameStore.saveNow();
    gameEvents.emit('ui:show-toast', 'Your horses trot right to your side! Press Space Bar to mount.');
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
      const brentMount = gameStore.getMount(leadSlot);
      if (brentMount) {
        brentMount.pos = { x: Math.round(this.player.x - 42), y: Math.round(this.player.y + 22) };
      }
      const pathMount = gameStore.getMount(compSlot);
      if (pathMount) {
        pathMount.pos = { x: Math.round(this.companion.x - 36), y: Math.round(this.companion.y + 22) };
      }
      if (this.barleySprite) {
        const bp = { x: Math.round(this.barleySprite.x), y: Math.round(this.barleySprite.y) };
        this.barleyParkedPos = bp;
        const barleyMount = gameStore.getMount('sullivan');
        if (barleyMount) barleyMount.pos = bp;
      }
      if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
        const orionMount = gameStore.getMergedOrionMount();
        const hawkeMount = gameStore.getMergedHawkeMount();
        if (this.mStoryOrionSprite) {
          orionMount.pos = { x: Math.round(this.mStoryOrionSprite.x - 44), y: Math.round(this.mStoryOrionSprite.y + 22) };
        }
        if (this.mStoryHawkeSprite) {
          hawkeMount.pos = { x: Math.round(this.mStoryHawkeSprite.x - 44), y: Math.round(this.mStoryHawkeSprite.y + 22) };
        }
      }
    } else if (!wasMounted && gameStore.mounted) {
      this.barleyParkedPos = null;
    }

    this.syncMountedSprites();
    if (!gameStore.crimsonDuskActive) {
      const inTown = this.player ? this.isInsideSaltportHarbor(this.player.x, this.player.y) : this.inSaltportHarborMusicZone;
      this.inSaltportHarborMusicZone = inTown;
      audioManager.playBgm(inTown ? 'saltport_harbor' : gameStore.mounted && gameStore.hasAnyMount() ? 'horse_ride' : 'southern_coast');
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
    this.mStoryOrionMountSprite?.destroy();
    this.mStoryOrionMountSprite = null;
    this.mStoryOrionMountShadow?.destroy();
    this.mStoryOrionMountShadow = null;
    this.mStoryHawkeMountSprite?.destroy();
    this.mStoryHawkeMountSprite = null;
    this.mStoryHawkeMountShadow?.destroy();
    this.mStoryHawkeMountShadow = null;

    if (this.strongholdMeanwhileCutscene || this.mStoryStartCutscene) {
      this.barleySprite?.setVisible(false);
      this.barleyShadow?.setVisible(false);
      return;
    }

    if (!gameStore.hasAnyMount()) return;

    const pemAbsent = gameStore.isPembertonAbsent();
    const brentMount = gameStore.getMount(pemAbsent ? 'path' : 'brent');
    const pathMount = gameStore.getMount(pemAbsent ? 'sullivan' : 'path');
    const isMerged = gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive();
    const mergedOrionMount = isMerged ? gameStore.getMergedOrionMount() : null;
    const mergedHawkeMount = isMerged ? gameStore.getMergedHawkeMount() : null;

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
        scaleParkedHorse(this.pathMountSprite, vis, gameStore.isLlewPartyActive() ? 0.55 : 0.50, false);
      }
      if (mergedOrionMount && this.mStoryOrionSprite) {
        const vis = getHorseCoatVisuals(mergedOrionMount.coat);
        this.mStoryOrionMountSprite = this.add
          .sprite(this.mStoryOrionSprite.x, this.mStoryOrionSprite.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.mStoryOrionSprite.y - 1);
        scaleParkedHorse(this.mStoryOrionMountSprite, vis, 0.55, false);
      }
      if (mergedHawkeMount && this.mStoryHawkeSprite) {
        const vis = getHorseCoatVisuals(mergedHawkeMount.coat);
        this.mStoryHawkeMountSprite = this.add
          .sprite(this.mStoryHawkeSprite.x, this.mStoryHawkeSprite.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.mStoryHawkeSprite.y - 1);
        scaleParkedHorse(this.mStoryHawkeMountSprite, vis, 0.52, false);
      }
      return;
    }

    if (!gameStore.seenStoryBeats.has('southern_road_horses_whistled')) return;

    const inCoastBounds = (p?: { x: number; y: number } | null): p is { x: number; y: number } =>
      Boolean(p && p.x >= COAST_WORLD_MIN_X + 40 && p.x <= COAST_WORLD_MAX_X - 40 && p.y >= 40 && p.y <= WORLD_H - 40);

    let anchorX = this.player.x - 42;
    let anchorY = this.player.y + 22;

    if (brentMount) {
      const pos = inCoastBounds(brentMount.pos) ? brentMount.pos : { x: Math.round(this.player.x - 42), y: Math.round(this.player.y + 22) };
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
      const pos = inCoastBounds(pathMount.pos) ? pathMount.pos : { x: Math.round(anchorX - 78), y: Math.round(anchorY + 12) };
      pathMount.pos = pos;
      const vis = getHorseCoatVisuals(pathMount.coat);
      this.pathMountShadow = this.add
        .image(pos.x, pos.y - 2, 'ground_shadow')
        .setScale(gameStore.isLlewPartyActive() ? 1.46 : 1.34, gameStore.isLlewPartyActive() ? 0.76 : 0.70)
        .setDepth(pos.y - 2);
      this.pathMountSprite = this.add
        .sprite(pos.x, pos.y, vis.textureKey)
        .setOrigin(0.5, 0.94)
        .setFlipX(this.companionFacing === 'left')
        .setDepth(pos.y);
      scaleParkedHorse(this.pathMountSprite, vis, gameStore.isLlewPartyActive() ? 0.55 : 0.50, true);
    }

    if (mergedOrionMount) {
      const pos = inCoastBounds(mergedOrionMount.pos)
        ? mergedOrionMount.pos
        : { x: Math.round(anchorX - 154), y: Math.round(anchorY + 6) };
      mergedOrionMount.pos = pos;
      const vis = getHorseCoatVisuals(mergedOrionMount.coat);
      this.mStoryOrionMountShadow = this.add
        .image(pos.x, pos.y - 2, 'ground_shadow')
        .setScale(1.46, 0.76)
        .setDepth(pos.y - 2);
      this.mStoryOrionMountSprite = this.add
        .sprite(pos.x, pos.y, vis.textureKey)
        .setOrigin(0.5, 0.94)
        .setFlipX(this.mStoryOrionFacing === 'left')
        .setDepth(pos.y);
      scaleParkedHorse(this.mStoryOrionMountSprite, vis, 0.55, true);
    }

    if (mergedHawkeMount) {
      const pos = inCoastBounds(mergedHawkeMount.pos)
        ? mergedHawkeMount.pos
        : { x: Math.round(anchorX - 228), y: Math.round(anchorY + 14) };
      mergedHawkeMount.pos = pos;
      const vis = getHorseCoatVisuals(mergedHawkeMount.coat);
      this.mStoryHawkeMountShadow = this.add
        .image(pos.x, pos.y - 2, 'ground_shadow')
        .setScale(1.38, 0.72)
        .setDepth(pos.y - 2);
      this.mStoryHawkeMountSprite = this.add
        .sprite(pos.x, pos.y, vis.textureKey)
        .setOrigin(0.5, 0.94)
        .setFlipX(this.mStoryHawkeFacing === 'left')
        .setDepth(pos.y);
      scaleParkedHorse(this.mStoryHawkeMountSprite, vis, 0.52, true);
    }

    if (!isMerged && !this.barleyParkedPos && this.barleySprite) {
      const barleyMount = gameStore.getMount('sullivan');
      const savedPos = inCoastBounds(barleyMount?.pos)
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
    isRunning: boolean
  ): void {
    if (!mountSprite || !mountSprite.active || !mountData) return;
    const vis = getHorseCoatVisuals(mountData.coat);
    const isCinder = mountData.coat === 'cinder';
    const isLlewLeadOrDraft = mountData.coat === 'sovereign' || mountData.coat === 'ironwood';
    const bobAmp = isCinder || isLlewLeadOrDraft ? 2.1 : 4.3;
    const bob = moving ? Math.abs(Math.sin(this.elapsed * (isRunning ? 12 : 9.5))) * bobAmp : 0;
    const riderId: MountedRiderId =
      riderSprite === this.mStoryOrionSprite
        ? 'orion'
        : riderSprite === this.mStoryHawkeSprite
          ? 'hawke'
          : resolveMountedRiderId(
              riderSprite === this.player ? 'lead' : riderSprite === this.companion ? 'companion' : 'third',
              {
                isLlewParty: gameStore.isLlewPartyActive(),
                isPembertonAbsent: gameStore.isPembertonAbsent(),
                isNickInParty: gameStore.isNickActiveInParty(),
              }
            );
    const { dx: mountDx, dy: mountDy } = getMountedHorseAnchorOffset(riderId, facing, moving, 'southern_coast');
    mountSprite.setPosition(riderSprite.x + mountDx, riderSprite.y + mountDy - bob);

    const leadMountMult = getMountedHorseScaleMult(riderId, 'southern_coast');
    const applyHorseScale = (sideMode: boolean, _fallbackX: number, _fallbackY = _fallbackX) => {
      const baseTargetH = sideMode ? (vis.targetHeightSide ?? 132) : (vis.targetHeightVert ?? 130);
      const targetH = !sideMode && isCinder && facing === 'up' ? baseTargetH * 1.12 : baseTargetH;
      const fh = mountSprite.frame?.realHeight || mountSprite.frame?.height || 256;
      const s = getHorseScaleForHeight(mountSprite.texture.key, targetH, fh) * leadMountMult;
      const sx = s * (vis.stockyScaleX ?? 1.0);
      mountSprite.setScale(sx, s);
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
    if (!sprite || !sprite.active || !this.nickSprite) return;
    if (gameStore.isLlewPartyActive()) {
      const cinderMount = gameStore.getMount('sullivan');
      if (mounted && cinderMount) {
        this.updateHorseMountVisual(sprite, this.nickSprite, cinderMount, facing, moving, isRunning);
        return;
      }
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
      this.barleyShadow
        ?.setPosition(sprite.x, sprite.y - 2)
        .setScale(1.42, 0.72)
        .setDepth(sprite.y - 2);
      return;
    }
    const bob = mounted && moving ? Math.abs(Math.sin(this.elapsed * (isRunning ? 13 : 9.5))) * 4.3 : 0;
    if (mounted) {
      const { dx: mountDx, dy: mountDy } = getMountedHorseAnchorOffset('nick', facing, moving, 'southern_coast');
      sprite.setPosition(this.nickSprite.x + mountDx, this.nickSprite.y + mountDy - bob);
    }
    const fullScale = mounted || this.barleyParkedPos !== null;
    const barleyCoastScale = 0.96;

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
        sprite.setScale((fullScale ? (isRunning ? 0.322 : 0.32) : isRunning ? 0.288 : 0.286) * barleyCoastScale);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_front') sprite.setTexture('barley_riding_front');
        sprite.setScale((fullScale ? 0.324 : 0.29) * barleyCoastScale);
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
        sprite.setScale((fullScale ? (isRunning ? 0.31 : 0.305) : isRunning ? 0.276 : 0.272) * barleyCoastScale);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_back') sprite.setTexture('barley_riding_back');
        sprite.setScale((fullScale ? 0.196 : 0.175) * barleyCoastScale);
      }
    } else {
      sprite.setFlipX(facing === 'left');
      if (mounted) {
        sprite.setDepth(this.nickSprite.y - 1);
        this.nickSprite.setDepth(this.nickSprite.y + 1);
      } else {
        sprite.setDepth(sprite.y);
      }
      const targetAnim = isRunning ? 'barley-riding-run-side' : 'barley-riding-walk-side';
      if (moving && this.anims.exists(targetAnim)) {
        sprite.setScale((fullScale ? (isRunning ? 0.654 : 0.425) : isRunning ? 0.58 : 0.378) * barleyCoastScale);
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== targetAnim) sprite.play(targetAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (sprite.texture.key !== 'barley_riding_side') sprite.setTexture('barley_riding_side');
        sprite.setScale((fullScale ? 0.354 : 0.315) * barleyCoastScale);
      }
    }
    this.barleyShadow
      ?.setPosition(sprite.x, sprite.y - 2)
      .setScale(fullScale ? 1.42 : 1.14, fullScale ? 0.72 : 0.58)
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
        const targetH = (dir === 'left' || dir === 'right' ? 116 : dir === 'up' ? 130 : 120) * LLEW_MOUNTED_SCALE_MULT;
        const baseS = targetH / Math.max(1, fh);
        const seatOriginY = getMountedRiderSeatOriginY('hawke', dir, moving, isSprinting, 'southern_coast');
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
      const seatOriginY = getMountedRiderSeatOriginY('nick', dir, moving, isSprinting, 'southern_coast');

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        if (moving && this.anims.exists('nick-mounted-ride-side')) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== 'nick-mounted-ride-side') {
            sprite.play('nick-mounted-ride-side');
          }
          sprite.anims.timeScale = isSprinting ? 1.28 : 1.0;
          sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
          sprite.setScale(0.209);
        } else {
          if (sprite.anims.isPlaying) sprite.anims.stop();
          const texKey = this.textures.exists('nick_mounted_side') ? 'nick_mounted_side' : 'nick_side';
          if (sprite.texture.key !== texKey) sprite.setTexture(texKey);
          sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
          sprite.setScale(0.208);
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
        const seatedScale = dir === 'up' ? 0.203 : 0.190;
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        sprite.setScale(seatedScale, seatedScale * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
        sprite.setAngle(moving ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.2 : 1.4) : Math.sin(this.elapsed * 2.2) * 0.6);
      }
      return;
    }

    // Exact height matching SouthernRoadScene party proportions (111px — slightly shorter than Path, matching Brent)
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

  private applyMStoryBrotherVisual(
    sprite: Phaser.GameObjects.Sprite,
    bro: 'orion' | 'hawke',
    dir: FacingDirection,
    moving: boolean,
    running: boolean,
    mounted = false
  ): void {
    const isSprinting = moving && running;
    const isHawke = bro === 'hawke';
    const mountPrefix = isHawke ? 'hawke_travel' : 'orion';
    if (mounted) {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const strideFreq = isSprinting ? 13 : 9.5;
      const stridePhase = this.elapsed * strideFreq;
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.024 : 0.018)
        : Math.sin(this.elapsed * 2.4) * 0.008;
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
          : dir === 'left' || dir === 'right'
            ? 116
            : dir === 'up'
              ? 130
              : 120) * LLEW_MOUNTED_SCALE_MULT;
      const baseS = targetH / Math.max(1, fh);
      const seatOriginY = getMountedRiderSeatOriginY(bro, dir, moving, isSprinting, 'southern_coast');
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
    const targetH = bro === 'orion' ? 136 : 112;
    const animPrefix = isHawke ? 'hawke-travel' : 'orion';
    const texPrefix = isHawke ? 'hawke_travel' : 'orion';
    const applyBroScale = (key: string) => {
      const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
      sprite.setScale(getLlewScaleForHeight(key, targetH, fh));
    };

    if (dir === 'left' || dir === 'right') {
      const animKey = isSprinting ? `${animPrefix}-run` : `${animPrefix}-walk`;
      if (moving && this.anims.exists(animKey)) {
        sprite.setFlipX(dir === 'left');
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
        applyBroScale(animKey);
        return;
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      // Both 'orion' and 'hawke_travel' idle textures natively face left (west)
      const idleKey = this.textures.exists(texPrefix) ? texPrefix : `${texPrefix}_front`;
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      sprite.setFlipX(dir === 'right');
      applyBroScale(idleKey);
      return;
    }

    sprite.setFlipX(false);
    const vertAnim = dir === 'up' ? (isSprinting ? `${animPrefix}-run-up` : `${animPrefix}-walk-up`) : isSprinting ? `${animPrefix}-run-down` : `${animPrefix}-walk-down`;
    if (moving && this.anims.exists(vertAnim)) {
      if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== vertAnim) sprite.play(vertAnim);
      applyBroScale(vertAnim);
      return;
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const vertKey = dir === 'up' ? `${texPrefix}_back` : `${texPrefix}_front`;
    const fallbackKey = this.textures.exists(vertKey) ? vertKey : texPrefix;
    if (sprite.texture.key !== fallbackKey) sprite.setTexture(fallbackKey);
    applyBroScale(fallbackKey);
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
        const seatOriginY = getMountedRiderSeatOriginY(bro, dir, moving, isSprinting, 'southern_coast');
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
      const seatOriginY = getMountedRiderSeatOriginY(riderId, dir, moving, isSprinting, 'southern_coast') + mStoryBrentLift;

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        const seatedKey = isBrent ? 'brent_mounted_side' : 'path_mounted_side';
        if (sprite.texture.key !== seatedKey) sprite.setTexture(seatedKey);
        sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
        // Locked visual height across all 4 directions: Brent ~108px, Path ~104px
        const sx = isBrent ? 0.39 : 0.285;
        const sy = isBrent ? 0.39 : 0.285;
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
        const seatedScaleY = isBrent ? (dir === 'up' ? 0.271 : 0.384) : dir === 'up' ? 0.309 : 0.365;
        const seatedScaleX = isBrent ? (dir === 'up' ? 0.271 : 0.364) : dir === 'up' ? 0.295 : 0.345;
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
      const sx = who === 'path' ? sy * (this.strongholdCrouchMode ? 0.92 : 0.86) : sy;
      sprite.setOrigin(0.5, 1).setScale(sx, sy);
    };

    if (this.strongholdCrouchMode) {
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        if (moving) {
          const crouchWalkAnim = isBrent ? 'brent-crouch-walk' : 'path-crouch-walk';
          if (this.anims.exists(crouchWalkAnim)) {
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== crouchWalkAnim) {
              sprite.play(crouchWalkAnim);
            }
            applyCompScale(crouchWalkAnim);
            return;
          }
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const crouchSideKey = isBrent ? 'brent_crouch_side' : 'path_crouch_side';
        if (this.textures.exists(crouchSideKey)) {
          if (sprite.texture.key !== crouchSideKey) sprite.setTexture(crouchSideKey);
          applyCompScale(crouchSideKey);
          return;
        }
      } else {
        sprite.setFlipX(false);
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const crouchVertKey = isBrent
          ? dir === 'up'
            ? 'brent_crouch_back'
            : 'brent_crouch_front'
          : dir === 'up'
            ? 'path_crouch_back'
            : 'path_crouch_front';
        if (this.textures.exists(crouchVertKey)) {
          if (sprite.texture.key !== crouchVertKey) sprite.setTexture(crouchVertKey);
          applyCompScale(crouchVertKey);
          if (moving) {
            sprite.setOrigin(0.5, 1 + Math.abs(Math.sin(this.elapsed * 7.5)) * 0.025);
          }
          return;
        }
      }
    }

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

  private updateCameraZoom(): void {
    if (gameStore.isLlewPartyActive()) {
      // Keep Llew brothers' sprite sizes, horse sizes, and saddle positions identical to SouthernRoadScene (zoom 1.0)
      this.cameras.main.setZoom(1.0);
      return;
    }
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const zoom = Phaser.Math.Clamp(Math.min(viewW / 1280, viewH / 720) * 0.95, 0.62, 1.08);
    this.cameras.main.setZoom(zoom);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    this.updateStaticWorldCulling();
    if (this.encounterCooldown > 0) {
      this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    }

    const camWv = this.cameras.main.worldView;
    const cullLeft = (camWv.width > 0 ? camWv.x : this.cameras.main.scrollX) - 360;
    const cullRight = (camWv.width > 0 ? camWv.right : this.cameras.main.scrollX + (this.scale.width || 1280)) + 360;
    const cullTop = (camWv.height > 0 ? camWv.y : this.cameras.main.scrollY) - 360;
    const cullBottom = (camWv.height > 0 ? camWv.bottom : this.cameras.main.scrollY + (this.scale.height || 720)) + 360;

    // Gently heave the watercolor surf foam ribbons in & out along the coastal shoreline
    for (const band of this.surfBands) {
      const tideShift = Math.sin(this.elapsed * 1.25 + band.phase) * 18;
      if (band.axis === 'x') {
        band.gfx.setX(tideShift);
      } else {
        band.gfx.setY(tideShift);
      }
      band.gfx.setAlpha(0.78 + 0.22 * Math.sin(this.elapsed * 1.25 + band.phase + 0.6));
    }

    // Animate ocean wave crests & sea glints visibly across the water (culled to viewport)
    for (const w of this.seaWaves) {
      const obj = w.gfx as Phaser.GameObjects.Ellipse;
      const inView = w.baseX >= cullLeft && w.baseX <= cullRight && w.baseY >= cullTop && w.baseY <= cullBottom;
      if (!inView) {
        if (obj.visible) obj.setVisible(false);
        continue;
      }
      if (!obj.visible) obj.setVisible(true);
      obj.x = w.baseX + Math.sin(this.elapsed * 0.95 + w.phase) * w.ampX;
      obj.y = w.baseY + Math.cos(this.elapsed * 0.8 + w.phase) * w.ampY;
      obj.setAlpha(0.46 + 0.34 * (0.5 + 0.5 * Math.sin(this.elapsed * 1.45 + w.phase)));
    }

    // Subtle sunlit water sparkles shimmering gently across the ocean (culled to viewport)
    for (const sp of this.seaSparkles) {
      const s = sp.sprite;
      const inView = s.x >= cullLeft && s.x <= cullRight && s.y >= cullTop && s.y <= cullBottom;
      if (!inView) {
        if (s.visible) s.setVisible(false);
        continue;
      }
      if (!s.visible) s.setVisible(true);
      const tw = 0.5 + 0.5 * Math.sin(this.elapsed * sp.speed + sp.phase);
      const sharp = tw * tw * tw;
      s.setAlpha(0.08 + sharp * sp.maxAlpha);
      s.setScale(0.75 + sharp * 0.7);
    }

    // Animated surf foam & waves splashing visibly up along the bottom of southern ocean rocks
    for (const rs of this.seaRockSplashes) {
      const surge = 0.5 + 0.5 * Math.sin(this.elapsed * 1.8 + rs.phase);
      const crest = 0.5 + 0.5 * Math.sin(this.elapsed * 2.5 + rs.phase + 1.2);
      rs.outerFoam.setDisplaySize(
        rs.baseW * (1.06 + surge * 0.3),
        rs.baseH * (1.0 + surge * 0.32)
      );
      rs.outerFoam.setY(rs.baseY + 2 - surge * 7);
      rs.outerFoam.setAlpha(0.48 + surge * 0.44);
      rs.innerFoam.setDisplaySize(
        rs.baseW * (0.86 + crest * 0.22),
        rs.baseH * (0.58 + crest * 0.26)
      );
      rs.innerFoam.setY(rs.baseY + 2 - crest * 9);
      rs.innerFoam.setAlpha(0.6 + crest * 0.38);
    }

    // Crimson Dusk timer loop (identical to OverworldScene & SouthernRoadScene)
    if (!gameStore.isCrimsonDuskPausedForStory() && !this.dialogueOpen && !this.transitioning) {
      if (gameStore.crimsonDuskActive) {
        gameStore.crimsonDuskTimer += dt;
        this.crimsonHudAccum += dt;
        if (gameStore.crimsonDuskTimer >= CRIMSON_DUSK_DURATION_SECONDS) {
          gameStore.endCrimsonDusk();
          this.crimsonCycleTimer = 0;
          SouthernCoastScene.persistedCrimsonCycleTimer = 0;
          audioManager.setForestDensity(0.22, false);
          const isM = Boolean(gameStore.mounted && gameStore.hasAnyMount());
          const inTown = this.player ? this.isInsideSaltportHarbor(this.player.x, this.player.y) : this.inSaltportHarborMusicZone;
          this.inSaltportHarborMusicZone = inTown;
          audioManager.playBgm(inTown ? 'saltport_harbor' : isM ? 'horse_ride' : 'southern_coast');
        } else if (this.crimsonHudAccum >= 1.0) {
          this.crimsonHudAccum = 0;
          gameStore.emitCrimsonDuskHud();
        }
      } else {
        this.crimsonCycleTimer += dt;
        SouthernCoastScene.persistedCrimsonCycleTimer = this.crimsonCycleTimer;
        if (this.crimsonCycleTimer >= CRIMSON_DUSK_CYCLE_SECONDS) {
          this.crimsonCycleTimer = 0;
          SouthernCoastScene.persistedCrimsonCycleTimer = 0;
          if (gameStore.startCrimsonDusk()) {
            audioManager.setForestDensity(0.22, true);
            audioManager.playCrimsonDuskRumble(0.88);
            audioManager.playBgm('crimson_dusk');
          }
        }
      }
    }

    const duskActive = gameStore.crimsonDuskActive;
    if (duskActive !== this.lastSyncedDuskState) {
      this.syncCoastalDuskBeasts(duskActive);
    }
    if (this.crimsonOverlayRect && this.crimsonGlowOverlay) {
      const target = duskActive ? 1 : 0;
      this.crimsonOverlayRect.setAlpha(Phaser.Math.Linear(this.crimsonOverlayRect.alpha, target * 0.25, dt * 1.2));
      this.crimsonGlowOverlay.setAlpha(Phaser.Math.Linear(this.crimsonGlowOverlay.alpha, target * 0.34, dt * 1.2));
    }

    // 1. Update wandering Saltport Harbor townsfolk & pirates (directional walking animations; sheltered indoors during Crimson Dusk)
    if (!duskActive && !this.dialogueOpen && !this.transitioning) {
      for (const w of this.harborWanderers) {
        if (!w.sprite.active) continue;
        const dx = w.targetX - w.sprite.x;
        const dy = w.targetY - w.sprite.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          w.waitTimer -= dt;
          if (w.sprite.anims.isPlaying) {
            w.sprite.anims.stop();
          }
          const isVideoSheet =
            w.sheetKey === 'harbor_pirate_mate_sheet' ||
            w.sheetKey === 'harbor_pirate_captain_sheet' ||
            w.sheetKey === 'harbor_carys_sheet' ||
            w.sheetKey === 'harbor_townsfolk_sailor_sheet' ||
            w.sheetKey === 'harbor_townsfolk_woman_sheet' ||
            w.sheetKey === 'npc_pirate_ned_sheet' ||
            w.sheetKey === 'npc_pirate_mags_sheet';
          w.sprite.setFlipX(w.facing === 'left');
          const idleFrame = isVideoSheet ? 0 : w.facing === 'up' ? 8 : w.facing === 'left' || w.facing === 'right' ? 4 : 0;
          w.sprite.setFrame(idleFrame);
          if (w.waitTimer <= 0) {
            w.targetX = Phaser.Math.FloatBetween(w.minX, w.maxX);
            w.targetY = Phaser.Math.FloatBetween(w.minY, w.maxY);
            w.waitTimer = Phaser.Math.FloatBetween(1.4, 3.6);
          }
        } else {
          const step = Math.min(dist, w.speed * dt);
          w.sprite.x += (dx / dist) * step;
          w.sprite.y += (dy / dist) * step;
          w.sprite.setDepth(w.sprite.y);
          w.shadow.setPosition(w.sprite.x, w.sprite.y - 2).setDepth(w.sprite.y - 2);
          w.interactive.x = w.sprite.x;
          w.interactive.y = w.sprite.y + 12;
          if (Math.abs(dx) >= Math.abs(dy)) {
            w.facing = dx < 0 ? 'left' : 'right';
            w.sprite.setFlipX(dx < 0);
            const animKey = `${w.sheetKey}_side`;
            if (this.anims.exists(animKey) && (!w.sprite.anims.isPlaying || w.sprite.anims.currentAnim?.key !== animKey)) {
              w.sprite.play(animKey, true);
            }
          } else {
            w.facing = dy < 0 ? 'up' : 'down';
            w.sprite.setFlipX(false);
            const animKey = dy < 0 ? `${w.sheetKey}_up` : `${w.sheetKey}_down`;
            if (this.anims.exists(animKey) && (!w.sprite.anims.isPlaying || w.sprite.anims.currentAnim?.key !== animKey)) {
              w.sprite.play(animKey, true);
            }
          }
        }
      }
    }

    // 1b. L Story ONLY: Auto-trigger Pemberton's courier Davin encounter when brothers travel down the coastal road
    if (
      this.player &&
      this.player.active &&
      gameStore.isLlewPartyActive() &&
      this.llewCourierTriggerPos &&
      !this.llewCourierTriggered &&
      !this.dialogueOpen &&
      !this.transitioning &&
      Math.hypot(this.player.x - this.llewCourierTriggerPos.x, this.player.y - this.llewCourierTriggerPos.y) < 245
    ) {
      this.openLlewCourierDialogue();
    }

    // 1c. L Story ONLY: Salted Anchor arrival dialogue is triggered exclusively when clicking the tavern entrance POI on first entry.

    // 2. Smoothly fade Saltport Harbor houses & tavern when the player walks behind them (like Briarhollow Village)
    if (this.player && this.player.active) {
      for (const bld of this.harborBuildings) {
        if (!bld.sprite.active) continue;
        const behind =
          this.player.y < bld.baseY - 12 &&
          this.player.y > bld.baseY - bld.height &&
          Math.abs(this.player.x - bld.baseX) < bld.halfW;
        const targetAlpha = behind ? 0.42 : 1.0;
        bld.sprite.setAlpha(Phaser.Math.Linear(bld.sprite.alpha, targetAlpha, Math.min(1, dt * 8)));
      }

      // 3. Smoothly switch to Saltport Harbor's lively sea shanty across the entire town area (outside Crimson Dusk)
      const enterHarbor = this.isInsideSaltportHarbor(this.player.x, this.player.y, 0);
      const leaveHarbor = !this.isInsideSaltportHarbor(this.player.x, this.player.y, 180);
      if (!duskActive) {
        if (!this.inSaltportHarborMusicZone && enterHarbor) {
          this.inSaltportHarborMusicZone = true;
          audioManager.playBgm('saltport_harbor');
        } else if (this.inSaltportHarborMusicZone && leaveHarbor) {
          this.inSaltportHarborMusicZone = false;
          const isM = Boolean(gameStore.mounted && gameStore.hasAnyMount());
          audioManager.playBgm(isM ? 'horse_ride' : 'southern_coast');
        }
      }

      // 4. Automatically unlock/activate coastal Fast-Travel spots as the party (with Path in B Story) walks by them
      if (!gameStore.isLlewPartyActive()) {
        for (const fm of this.fastTravelMarkers) {
          if (gameStore.visitedLocations.has(fm.id)) continue;
          if (Phaser.Math.Distance.Between(this.player.x, this.player.y, fm.x, fm.y) <= 440) {
            gameStore.visitedLocations.add(fm.id);
            if (fm.glow instanceof Phaser.GameObjects.Image) {
              fm.glow.setTint(0xffdf8c).setAlpha(0.46);
            } else {
              fm.glow.setFillStyle(0xffe08a, 0.28);
            }
            audioManager.playSfx('ward');
            gameEvents.emit('ui:show-toast', `✦ Fast-Travel Spot Unlocked: ${fm.label} (Open Map [M] to Teleport)`);
            void gameStore.saveNow();
          }
        }
      }
    }

    this.updateCoastalWeather(dt);
    this.updateCoastalSeagulls(dt);
    this.updateQuestCompass(dt);

    if (this.dialogueOpen || this.transitioning) {
      this.promptBanner.setVisible(false);
      this.interactHighlightRing.setVisible(false);
      return;
    }

    // Whistle for horses with H
    if (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.H)) {
      this.handleWhistleForHorses();
    }

    // Toggle mounted state with Space
    // Spacebar mounting is handled alongside interactables below so nearby POIs/chests/NPCs always take priority

    let vx = 0;
    let vy = 0;
    if (this.keys) {
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
    }

    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (this.pendingInteract && dist <= this.pendingInteract.radius + 18) {
        const inter = this.pendingInteract;
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
        inter.onInteract();
        return;
      }
      if (dist <= 16) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
      } else {
        vx = dx / dist;
        vy = dy / dist;
      }
    }

    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld());
    const isMounted = Boolean(gameStore.mounted && gameStore.hasAnyMount());
    const leadMountMember = isMounted ? (gameStore.getMountedMembers()[0] ?? null) : null;
    const leadBondSpeedMult = leadMountMember ? gameStore.getMountSpeedMultiplier(leadMountMember) : 1;
    const baseSpeed = isMounted ? (isRunning ? 455 : 340) * leadBondSpeedMult : isRunning ? 320 : 225;
    let movedThisFrame = false;

    if (vx !== 0 || vy !== 0) {
      const mag = Math.hypot(vx, vy) || 1;
      vx = (vx / mag) * baseSpeed;
      vy = (vy / mag) * baseSpeed;
      const nextX = this.player.x + vx * dt;
      const nextY = this.player.y + vy * dt;

      // North Gate -> return to Southern Road (preserving mounted state!)
      if (vy < 0 && nextY <= NORTH_GATE_Y + 45 && Math.abs(this.player.x - NORTH_GATE_X) <= NORTH_GATE_HALF_W + 48) {
        this.returnToSouthernRoad();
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
      } else {
        this.playerFacing = vy < 0 ? 'up' : 'down';
      }

      const last = this.pathTrail[this.pathTrail.length - 1];
      if (!last || Math.hypot(this.player.x - last.x, this.player.y - last.y) > 10) {
        this.pathTrail.push({ x: this.player.x, y: this.player.y });
        if (this.pathTrail.length > 144) this.pathTrail.shift();
      }
    }

    // Update shadows, depths, and companion / Nick / Barley trailing with smooth movement hysteresis
    this.player.setDepth(this.player.y);
    this.playerShadow
      .setPosition(this.player.x, this.player.y + (isMounted ? 28 : -2))
      .setScale(isMounted ? 1.48 : 0.86, isMounted ? 0.76 : 0.58)
      .setDepth(this.player.y - 2);

    const resolveFollowerFacing = (dx: number, dy: number, current: FacingDirection): FacingDirection => {
      const ax = Math.abs(dx);
      const ay = Math.abs(dy);
      if (ax < 0.4 && ay < 0.4) return current;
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

    const isMergedCoast = gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive();
    const compIdx = Math.max(0, this.pathTrail.length - (isMounted ? (isMergedCoast ? 14 : 18) : 7));
    const compTarget = this.pathTrail[compIdx] ?? {
      x: this.player.x - (isMounted ? (isMergedCoast ? 148 : 185) : 58),
      y: this.player.y + 8,
    };
    const cdx = compTarget.x - this.companion.x;
    const cdy = compTarget.y - this.companion.y;
    const cDist = Math.hypot(cdx, cdy);
    const compMoving = movedThisFrame || cDist > (this.compWasMoving ? 5 : 14);
    this.compWasMoving = compMoving;
    if (cDist > 4) {
      this.companion.x += cdx * Math.min(1, dt * 8);
      this.companion.y += cdy * Math.min(1, dt * 8);
      this.companionFacing = resolveFollowerFacing(cdx, cdy, this.companionFacing);
    } else if (isMounted && !movedThisFrame) {
      this.companionFacing = this.playerFacing;
    }
    this.companion.setDepth(this.companion.y);
    this.companionShadow
      .setPosition(this.companion.x, this.companion.y + (isMounted ? 28 : -2))
      .setScale(isMounted ? 1.44 : 0.82, isMounted ? 0.74 : 0.56)
      .setDepth(this.companion.y - 2);

    let nickMoving = false;
    if (this.nickSprite && this.nickShadow) {
      const nickIdx = Math.max(0, this.pathTrail.length - (isMounted ? 35 : 13));
      const nickTarget = this.pathTrail[nickIdx] ?? { x: this.companion.x - (isMounted ? 185 : 58), y: this.companion.y + 8 };
      const ndx = nickTarget.x - this.nickSprite.x;
      const ndy = nickTarget.y - this.nickSprite.y;
      const nDist = Math.hypot(ndx, ndy);
      nickMoving = movedThisFrame || nDist > (this.nickWasMoving ? 5 : 14);
      this.nickWasMoving = nickMoving;
      if (nDist > 4) {
        this.nickSprite.x += ndx * Math.min(1, dt * 7.5);
        this.nickSprite.y += ndy * Math.min(1, dt * 7.5);
        this.nickFacing = resolveFollowerFacing(ndx, ndy, this.nickFacing);
      } else if (isMounted && !movedThisFrame) {
        this.nickFacing = this.playerFacing;
      }
      this.nickSprite.setDepth(this.nickSprite.y);
      this.nickShadow
        .setPosition(this.nickSprite.x, this.nickSprite.y + (isMounted ? 30 : -2))
        .setScale(isMounted ? 1.42 : 0.82, isMounted ? 0.72 : 0.6)
        .setDepth(this.nickSprite.y - 2);
    }

    let barleyMoving = false;
    if (this.barleySprite && this.nickSprite) {
      if (isMounted) {
        this.barleyFacing = this.nickFacing;
        barleyMoving = nickMoving;
      } else if (this.barleyParkedPos) {
        barleyMoving = false;
      } else {
        const bIdx = Math.max(0, this.pathTrail.length - 20);
        const bTarget = this.pathTrail[bIdx] ?? { x: this.nickSprite.x - 86, y: this.nickSprite.y + 12 };
        const bdx = bTarget.x - this.barleySprite.x;
        const bdy = bTarget.y - this.barleySprite.y;
        const bDist = Math.hypot(bdx, bdy);
        barleyMoving = bDist > (this.barleyWasMoving ? 6 : 16);
        this.barleyWasMoving = barleyMoving;
        if (bDist > 5) {
          this.barleySprite.x += bdx * Math.min(1, dt * 6.5);
          this.barleySprite.y += bdy * Math.min(1, dt * 6.5);
          this.barleyFacing = resolveFollowerFacing(bdx, bdy, this.barleyFacing);
        }
      }
    }

    let orionMoving = false;
    let hawkeMoving = false;
    if (this.mStoryOrionSprite && this.mStoryOrionShadow && !this.mStoryStartCutscene && this.pathTrail.length > 1) {
      const orionIdx = Math.max(0, this.pathTrail.length - (isMounted ? 28 : 13));
      const orionTarget = this.pathTrail[orionIdx] ?? { x: this.companion.x - (isMounted ? 148 : 58), y: this.companion.y + 8 };
      const odx = orionTarget.x - this.mStoryOrionSprite.x;
      const ody = orionTarget.y - this.mStoryOrionSprite.y;
      const oDist = Math.hypot(odx, ody);
      orionMoving = movedThisFrame || oDist > (this.mStoryOrionWasMoving ? 5 : 14);
      this.mStoryOrionWasMoving = orionMoving;
      if (oDist > 4) {
        this.mStoryOrionSprite.x += odx * Math.min(1, dt * 7.5);
        this.mStoryOrionSprite.y += ody * Math.min(1, dt * 7.5);
        this.mStoryOrionFacing = resolveFollowerFacing(odx, ody, this.mStoryOrionFacing);
      } else if (isMounted && !movedThisFrame) {
        this.mStoryOrionFacing = this.playerFacing;
      }
      this.mStoryOrionSprite.setDepth(this.mStoryOrionSprite.y);
      this.mStoryOrionShadow
        .setPosition(this.mStoryOrionSprite.x, this.mStoryOrionSprite.y + (isMounted ? 28 : -2))
        .setScale(isMounted ? 1.46 : 0.84, isMounted ? 0.76 : 0.56)
        .setDepth(this.mStoryOrionSprite.y - 2);
    }
    if (this.mStoryHawkeSprite && this.mStoryHawkeShadow && !this.mStoryStartCutscene && this.pathTrail.length > 1) {
      const hawkeIdx = Math.max(0, this.pathTrail.length - (isMounted ? 42 : 19));
      const hawkeTarget =
        this.pathTrail[hawkeIdx] ?? {
          x: (this.mStoryOrionSprite?.x ?? this.companion.x) - (isMounted ? 148 : 58),
          y: (this.mStoryOrionSprite?.y ?? this.companion.y) + 8,
        };
      const hdx = hawkeTarget.x - this.mStoryHawkeSprite.x;
      const hdy = hawkeTarget.y - this.mStoryHawkeSprite.y;
      const hDist = Math.hypot(hdx, hdy);
      hawkeMoving = movedThisFrame || hDist > (this.mStoryHawkeWasMoving ? 5 : 14);
      this.mStoryHawkeWasMoving = hawkeMoving;
      if (hDist > 4) {
        this.mStoryHawkeSprite.x += hdx * Math.min(1, dt * 7.2);
        this.mStoryHawkeSprite.y += hdy * Math.min(1, dt * 7.2);
        this.mStoryHawkeFacing = resolveFollowerFacing(hdx, hdy, this.mStoryHawkeFacing);
      } else if (isMounted && !movedThisFrame) {
        this.mStoryHawkeFacing = this.playerFacing;
      }
      this.mStoryHawkeSprite.setDepth(this.mStoryHawkeSprite.y);
      this.mStoryHawkeShadow
        .setPosition(this.mStoryHawkeSprite.x, this.mStoryHawkeSprite.y + (isMounted ? 28 : -2))
        .setScale(isMounted ? 1.38 : 0.8, isMounted ? 0.72 : 0.54)
        .setDepth(this.mStoryHawkeSprite.y - 2);
    }

    // Apply full walking, running, and mounted visuals for all party members & mounts
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, movedThisFrame, isRunning, isMounted && Boolean(this.brentMountSprite));
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, compMoving, isRunning, isMounted && Boolean(this.pathMountSprite));
    if (this.mStoryOrionSprite) {
      this.applyMStoryBrotherVisual(
        this.mStoryOrionSprite,
        'orion',
        this.mStoryOrionFacing,
        orionMoving,
        isRunning,
        isMounted && Boolean(this.mStoryOrionMountSprite)
      );
    }
    if (this.mStoryHawkeSprite) {
      this.applyMStoryBrotherVisual(
        this.mStoryHawkeSprite,
        'hawke',
        this.mStoryHawkeFacing,
        hawkeMoving,
        isRunning,
        isMounted && Boolean(this.mStoryHawkeMountSprite)
      );
    }
    const pemAbsentMount = gameStore.isPembertonAbsent();
    const leadMountSlot: 'brent' | 'path' = pemAbsentMount ? 'path' : 'brent';
    const compMountSlot: 'path' | 'sullivan' = pemAbsentMount ? 'sullivan' : 'path';
    if (isMounted) {
      if (this.brentMountSprite) {
        this.updateHorseMountVisual(this.brentMountSprite, this.player, gameStore.getMount(leadMountSlot), this.playerFacing, movedThisFrame, isRunning);
      }
      if (this.pathMountSprite) {
        this.updateHorseMountVisual(this.pathMountSprite, this.companion, gameStore.getMount(compMountSlot), this.companionFacing, compMoving, isRunning);
      }
      if (this.mStoryOrionMountSprite && this.mStoryOrionSprite) {
        this.updateHorseMountVisual(
          this.mStoryOrionMountSprite,
          this.mStoryOrionSprite,
          gameStore.getMergedOrionMount(),
          this.mStoryOrionFacing,
          orionMoving,
          isRunning
        );
      }
      if (this.mStoryHawkeMountSprite && this.mStoryHawkeSprite) {
        this.updateHorseMountVisual(
          this.mStoryHawkeMountSprite,
          this.mStoryHawkeSprite,
          gameStore.getMergedHawkeMount(),
          this.mStoryHawkeFacing,
          hawkeMoving,
          isRunning
        );
      }
    }
    this.applyNickFacing(this.nickFacing, nickMoving, isRunning, isMounted);
    this.updateBarleyVisual(this.barleyFacing, barleyMoving, isRunning, isMounted);
    if (!isMounted && gameStore.seenStoryBeats.has('southern_road_horses_whistled')) {
      const rearSlots: Array<{ sp: Phaser.GameObjects.Sprite | null; mount: TamedMountData | null }> = [
        { sp: this.brentMountSprite, mount: gameStore.getMount(leadMountSlot) },
        { sp: this.pathMountSprite, mount: gameStore.getMount(compMountSlot) },
        ...(gameStore.isLlewPartyActive() && !pemAbsentMount
          ? [{ sp: this.barleySprite, mount: gameStore.getMount('sullivan') }]
          : []),
        ...(gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()
          ? [
              { sp: this.mStoryOrionMountSprite, mount: gameStore.getMergedOrionMount() },
              { sp: this.mStoryHawkeMountSprite, mount: gameStore.getMergedHawkeMount() },
            ]
          : []),
      ];
      for (const slot of rearSlots) {
        const sp = slot.sp;
        const m = slot.mount;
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
    }

    if (movedThisFrame) {
      if (isMounted) {
        const bondRate = isRunning ? 0.35 : 0.24;
        for (const m of gameStore.getMountedMembers()) {
          gameStore.addMountBond(m, bondRate * dt);
        }
      }
      this.stepAudioTimer += dt;
      if (this.stepAudioTimer >= (isRunning ? 0.26 : 0.38)) {
        this.stepAudioTimer = 0;
        if (isMounted) {
          audioManager.playHorseHoofbeat(0, isRunning ? 0.55 : 0.38, isRunning ? 1.15 : 0.95);
        } else {
          audioManager.playFootstep('grass');
        }
      }

      gameStore.southCoastPos = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
      if (Math.hypot(this.player.x - this.lastFogRevealPos.x, this.player.y - this.lastFogRevealPos.y) >= 180) {
        this.lastFogRevealPos = { x: this.player.x, y: this.player.y };
        gameStore.revealSouthCoastAround(this.player.x, this.player.y, 1350);
        // Auto-discover nearby fast travel milemarkers
        for (const spot of SOUTHERN_COAST_FAST_TRAVEL_SPOTS) {
          if (!gameStore.visitedLocations.has(spot.id) && Math.hypot(this.player.x - spot.x, this.player.y - spot.y) < 420) {
            gameStore.visitedLocations.add(spot.id);
          }
        }
      }
    }

    // Nearest interactive prompt & E / Space key (POIs/chests/NPCs always take priority over mounting!)
    let nearestInter: CoastInteractive | null = null;
    let nearestDist = Infinity;
    for (const inter of this.interactives) {
      if (gameStore.crimsonDuskActive && this.harborShelterInteractiveIds.has(inter.id)) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, inter.x, inter.y);
      if (d <= inter.radius && d < nearestDist) {
        nearestDist = d;
        nearestInter = inter;
      }
    }
    const spacePressed = Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.SPACE));
    const ePressed = Boolean(this.keys && Phaser.Input.Keyboard.JustDown(this.keys.E));

    const isStandingNearParkedHorse = (): boolean => {
      if (gameStore.mounted || !gameStore.hasAnyMount()) return false;
      const horses = [this.brentMountSprite, this.pathMountSprite, this.barleySprite];
      for (const h of horses) {
        if (!h || !h.active) continue;
        if (Phaser.Math.Distance.Between(this.player.x, this.player.y, h.x, h.y) <= 125) {
          return true;
        }
      }
      return false;
    };

    if (nearestInter) {
      this.interactHighlightRing.setPosition(nearestInter.x, nearestInter.y).setVisible(true);
      this.promptBanner.setText(`[E / Space / Click] ${nearestInter.label}`).setVisible(true);
      if (ePressed || spacePressed) {
        nearestInter.onInteract();
        return;
      }
    } else if (isStandingNearParkedHorse()) {
      this.interactHighlightRing.setVisible(false);
      this.promptBanner.setText('[Space] Mount Horse').setVisible(true);
      if (spacePressed) {
        this.toggleMounted();
        return;
      }
    } else {
      this.interactHighlightRing.setVisible(false);
      this.promptBanner.setVisible(false);
      if (spacePressed && gameStore.mounted && gameStore.hasAnyMount()) {
        this.toggleMounted();
        return;
      }
    }

    // Roaming Lv. 15-20 ocean/coastal creatures patrol & encounter check
    for (const b of this.roamingBeasts) {
      if (!b.sprite.active) continue;
      b.angle += (b.patrolSpeed / Math.max(80, b.patrolRadius)) * dt * 0.65;
      const tx = b.homeX + Math.cos(b.angle) * b.patrolRadius;
      const ty = b.homeY + Math.sin(b.angle) * b.patrolRadius * 0.62;
      const dx = tx - b.sprite.x;
      b.sprite.setPosition(tx, ty).setDepth(ty).setFlipX(dx < 0);
      b.shadow.setPosition(tx, ty - 2).setDepth(ty - 3);
      b.badge.setPosition(tx, ty - 118).setDepth(ty + 12);

      if (
        this.encounterCooldown <= 0 &&
        b.sprite.visible &&
        b.sprite.alpha > 0.05 &&
        this.cameras.main.worldView.contains(b.sprite.x, b.sprite.y) &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, tx, ty) < 76
      ) {
        this.transitioning = true;
        audioManager.playSfx('encounter');
        this.cameras.main.flash(240, 255, 224, 180);
        this.cameras.main.fadeOut(280, 12, 8, 10);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('BattleScene', {
            enemyKind: b.kind,
            spawnId: b.id,
            forcedEnemyLevel: b.level,
            returnSouthernCoast: {
              x: Math.round(this.player.x),
              y: Math.round(this.player.y),
              facing: this.playerFacing,
            },
          });
        });
        return;
      }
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
      this.barleySprite,
      this.barleyShadow,
      this.sullivanShadow,
      this.sullivanVeiledRing,
      this.sullivanVeiledRingInner,
      this.partyNickShadow,
      this.partyNickAura,
    ]);
    for (const obj of this.harborOutdoorObjects) dynamicSet.add(obj);
    for (const sp of this.seaSparkles) dynamicSet.add(sp.sprite);
    for (const b of this.roamingBeasts) {
      dynamicSet.add(b.sprite);
      dynamicSet.add(b.shadow);
    }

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
