import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { MStoryFollowersController } from '../mStoryFollowers';
import { CAMPFIRE_RECIPES, SULLIVAN_HEAL_LADY_LLEW_CUTSCENE_PANELS } from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { gameStore } from '../state';
import { getLlewScaleForHeight, getNickScaleForHeight, getPartyAnimScaleComp } from '../spriteScale';
import type { DialoguePayload, FacingDirection, LlewMansionRoomId, SavedLocation } from '../types';

interface MansionInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface MansionBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface DustMote {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  phase: number;
  baseAlpha: number;
}

const ROOM_W = 1376;
const ROOM_H = 768;

const ROOM_META: Record<LlewMansionRoomId, { title: string; subtitle: string; bgKey: string }> = {
  hall: {
    title: 'Llew Family Mansion — Main Hall',
    subtitle: 'Carved oak paneling, grand staircase, and noble livery',
    bgKey: 'interior_llew_mansion_hall',
  },
  drawing_room: {
    title: 'Llew Family Mansion — Drawing Room',
    subtitle: 'Warm hearth, gilt mirror, velvet seating, and tea service',
    bgKey: 'interior_llew_mansion_drawing_room',
  },
  cellar_cells: {
    title: 'Underground Cellar — Holding Cells',
    subtitle: 'Damp stone vaults, flickering wall torches, and iron-barred cells',
    bgKey: 'interior_llew_mansion_cellar_cells',
  },
  old_armory: {
    title: 'Hidden Vault — Old Estate Armory',
    subtitle: 'Secret stone-vaulted chamber of antique weapons, banners, and sealed records',
    bgKey: 'interior_cellar_armory',
  },
  estate_grounds: {
    title: 'Grand Aristocratic Estate — Formal Grounds',
    subtitle: 'Manicured hedges, topiaries, tiered marble fountain & balustrades',
    bgKey: 'exterior_estate_grounds',
  },
  west_hallway: {
    title: 'Llew Estate — Ornate West Hallway',
    subtitle: 'Mahogany wainscoting, crimson-and-gold runner, and noble portraits leading to the West Wing',
    bgKey: 'interior_llew_west_hallway',
  },
  ballroom: {
    title: 'Llew Estate — The Grand Ballroom',
    subtitle: 'Gleaming herringbone parquet floor, crystal chandeliers, sunlit arched windows & heraldic banners',
    bgKey: 'interior_llew_ballroom',
  },
  plush_library: {
    title: 'Llew Estate — Ornate Plush Library',
    subtitle: 'Floor-to-ceiling mahogany bookshelves, rolling ladders, velvet wingback chairs & family chronicles',
    bgKey: 'interior_llew_library',
  },
  dining_hall: {
    title: 'Llew Estate — Formal Dining Hall',
    subtitle: 'Polished banquet table, gleaming silver candelabras, pastoral tapestries & crystal goblets',
    bgKey: 'interior_llew_dining_hall',
  },
  upper_foyer: {
    title: 'Llew Estate — Upper Foyer',
    subtitle: 'Grand upper landing overlooking the curved staircase, leading to the private family chambers',
    bgKey: 'interior_llew_upper_foyer',
  },
  pemberton_bedroom: {
    title: 'Llew Estate — Pemberton\'s Bedroom',
    subtitle: 'Crimson canopy four-poster bed, mounted twin silver rapiers, gilded dressing mirror & wax seals',
    bgKey: 'interior_llew_pemberton_bedroom',
  },
  orion_bedroom: {
    title: 'Llew Estate — Orion\'s Bedroom',
    subtitle: 'Sturdy oak bed, cast-iron training weights, sparring dummy & a stash of puppy treats for Duchess',
    bgKey: 'interior_llew_orion_bedroom',
  },
  hawke_bedroom: {
    title: 'Llew Estate — Hawke\'s Bedroom',
    subtitle: 'Tidy dark-oak quarters, broadsword rack, brass lockpicks & meticulous tinkering journals',
    bgKey: 'interior_llew_hawke_bedroom',
  },
  lady_llew_bedroom: {
    title: 'Llew Estate — Lady Llew\'s Master Suite',
    subtitle: 'Ivory-draped canopy bed, mourning portrait, rosewood estate bureau & velvet hearth cushion',
    bgKey: 'interior_llew_lady_bedroom',
  },
};

export class LlewMansionScene extends Phaser.Scene {
  private roomId: LlewMansionRoomId = 'hall';
  private returnPos = { x: 16800, y: 2060 };
  private spawnPos: { x: number; y: number } | null = null;
  private initialFacing: FacingDirection = 'up';
  private savedCompanionPos: { x: number; y: number } | null = null;
  private savedSullivanPos: { x: number; y: number } | null = null;
  private savedSullivanFlipX: boolean | null = null;
  private libraryPacingIntro = false;
  private morningAfterIntro = false;
  private morningFrontYardIntro = false;
  private readonly edmundDrawingRoomScale = 0.40;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private sullivanSprite: Phaser.GameObjects.Sprite | null = null;
  private sullivanShadow: Phaser.GameObjects.Image | null = null;
  private partyNickSprite: Phaser.GameObjects.Sprite | null = null;
  private partyNickShadow: Phaser.GameObjects.Image | null = null;
  private partyNickFacing: FacingDirection = 'up';
  private butlerSprite: Phaser.GameObjects.Image | null = null;
  private ladyLlewSprite: Phaser.GameObjects.Image | null = null;
  private ladyLlewShadow: Phaser.GameObjects.Image | null = null;
  private edmundSprite: Phaser.GameObjects.Image | null = null;
  private edmundShadow: Phaser.GameObjects.Image | null = null;
  private lapdogSprite: Phaser.GameObjects.Sprite | null = null;
  private lapdogShadow: Phaser.GameObjects.Image | null = null;
  private lapdogInteractive: MansionInteractive | null = null;
  private lapdogYapTimer = 1.6;
  private lapdogOrbitPhase = 0;
  private lapdogFacingRight = true;
  private brotherVisuals: Array<{
    id: 'pemberton' | 'orion' | 'hawke';
    sprite: Phaser.GameObjects.Sprite;
    shadow: Phaser.GameObjects.Image;
  }> = [];
  private magicBindVisuals: Array<{
    target: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    ringBottom: Phaser.GameObjects.Image;
    ringMid: Phaser.GameObjects.Image;
    bands: Phaser.GameObjects.Graphics;
    glow: Phaser.GameObjects.Image;
    phase: number;
    struggle: boolean;
    baseX: number;
  }> = [];
  private postEdmundBattle = false;
  private freeExploreCellar = false;
  private postLlewWalkoutFlashback = false;
  private drawingRoomSequenceActive = false;
  private partyScriptedWalkActive = false;
  private partySittingAtFire = false;

  private walkablePolygon: Point2D[] = [];
  private blockers: MansionBlocker[] = [];
  private blockerPolygons: Point2D[][] = [];
  private doorframeFadeZones: Array<{ x: number; y: number; w: number; h: number }> = [];
  private bathingQuestBadge: Phaser.GameObjects.Text | null = null;
  private gateQuestBadge: Phaser.GameObjects.Text | null = null;
  private interactives: MansionInteractive[] = [];
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private dustMotes: DustMote[] = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: MansionInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private interactHighlightTag!: Phaser.GameObjects.Text;
  private promptBanner!: Phaser.GameObjects.Text;
  private roomTitleBg!: Phaser.GameObjects.Rectangle;
  private roomTitleText!: Phaser.GameObjects.Text;
  private roomSubtitleText!: Phaser.GameObjects.Text;

  private dialogueOpen = false;
  private transitioning = false;
  private stayingInMansion = false;
  private elapsed = 0;
  private stepAudioTimer = 0;
  private restrictedWarnCooldown = 0;
  private audienceWaitActive = false;
  private pembertonEscortInProgress = false;
  private readonly mainHallPoiIds = [
    'hall_left_arch',
    'hall_west_paneling',
    'hall_balustrade_window',
    'hall_velvet_bench_upper',
    'hall_side_table',
    'hall_heraldic_banners',
  ] as const;
  private inspectedHallPois = new Set<string>();
  private hallPoiSparkles = new Map<
    string,
    { container: Phaser.GameObjects.Container; baseY: number; phase: number }
  >();
  private pendingPembertonEscort = false;
  private facingRight = true;
  private playerFacing: FacingDirection = 'up';
  private companionFacing: FacingDirection = 'up';
  private sullivanFacing: FacingDirection = 'up';
  private resizeHandler: (() => void) | null = null;
  private gpInteractWasDown = false;
  private autoTriggerIgnoreIds = new Set<string>();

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

  constructor() {
    super({ key: 'LlewMansionScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'LlewMansionScene',
      mansionRoomId: this.roomId,
      returnPos: { x: Math.round(this.returnPos.x), y: Math.round(this.returnPos.y) },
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
    roomId?: LlewMansionRoomId;
    returnPos?: { x: number; y: number };
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    sullivanPos?: { x: number; y: number } | null;
    sullivanFlipX?: boolean | null;
    postEdmundBattle?: boolean;
    freeExploreCellar?: boolean;
    postLlewWalkoutFlashback?: boolean;
    libraryPacingIntro?: boolean;
    morningAfterIntro?: boolean;
    morningFrontYardIntro?: boolean;
  }): void {
    this.roomId = data?.roomId ?? 'hall';
    this.returnPos = data?.returnPos ?? { x: 16800, y: 2060 };
    this.spawnPos = data?.spawnPos ?? null;
    this.initialFacing = data?.facing ?? 'up';
    this.savedCompanionPos = data?.companionPos ?? null;
    this.savedSullivanPos = data?.sullivanPos ?? null;
    this.savedSullivanFlipX = data?.sullivanFlipX ?? null;
    this.postEdmundBattle = Boolean(data?.postEdmundBattle);
    this.freeExploreCellar = Boolean(data?.freeExploreCellar);
    this.postLlewWalkoutFlashback = Boolean(data?.postLlewWalkoutFlashback);
    this.libraryPacingIntro = Boolean(data?.libraryPacingIntro);
    this.morningAfterIntro = Boolean(data?.morningAfterIntro);
    this.morningFrontYardIntro = Boolean(data?.morningFrontYardIntro);

    this.dialogueOpen = false;
    this.transitioning = false;
    this.stayingInMansion = false;
    this.stepAudioTimer = 0;
    this.restrictedWarnCooldown = 0;
    this.audienceWaitActive = false;
    this.pembertonEscortInProgress = false;
    this.inspectedHallPois.clear();
    this.hallPoiSparkles.clear();
    this.pendingPembertonEscort = false;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.facingRight = this.initialFacing !== 'left';
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.sullivanFacing = this.initialFacing;
    this.walkablePolygon = [];
    this.blockers = [];
    this.blockerPolygons = [];
    this.doorframeFadeZones = [];
    this.bathingQuestBadge = null;
    this.gateQuestBadge = null;
    this.interactives = [];
    this.glows = [];
    this.dustMotes = [];
    this.pathTrail = [];
    this.sullivanSprite = null;
    this.sullivanShadow = null;
    this.partyNickSprite = null;
    this.partyNickShadow = null;
    this.partyNickFacing = this.initialFacing;
    this.butlerSprite = null;
    this.ladyLlewSprite = null;
    this.ladyLlewShadow = null;
    this.edmundSprite = null;
    this.edmundShadow = null;
    this.lapdogSprite = null;
    this.lapdogShadow = null;
    this.lapdogInteractive = null;
    this.lapdogYapTimer = 1.6;
    this.lapdogOrbitPhase = 0;
    this.lapdogFacingRight = true;
    this.cellarCell1Door = null;
    this.cellarCell2Door = null;
    this.cellarCampfireSprite = null;
    this.brotherVisuals = [];
    this.magicBindVisuals = [];
    this.drawingRoomSequenceActive = false;
    this.partyScriptedWalkActive = false;
    this.partySittingAtFire = false;
    this.exitStewardWarned = false;
    this.elapsed = 0;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'LlewMansionScene'], 'Loading Llew Family Mansion...');
  }


  public create(): void {
    const meta = ROOM_META[this.roomId];
    gameStore.screen = 'playing';
    gameStore.activeSceneName = `LlewMansionScene:${this.roomId}`;
    gameEvents.emit('hud:prompt', 'Shift: Run • C: Menu • Q: Quest Log • B: Talk • E: Interact');
    const isExterior = this.roomId === 'estate_grounds';
    const isUnderground = this.roomId === 'cellar_cells' || this.roomId === 'old_armory';
    audioManager.setForestDensity(isExterior ? 0.16 : 0, false);
    if (isUnderground) {
      audioManager.playBgm('dungeon');
    } else if (
      this.roomId === 'drawing_room' &&
      !gameStore.isLlewPartyActive() &&
      (this.postEdmundBattle || gameStore.seenStoryBeats.has('mercy_mission_edmund_entrance'))
    ) {
      audioManager.playBgm(this.postEdmundBattle ? 'greaves_binding' : 'edmund_ashworth');
    } else {
      audioManager.playBgm('llew_mansion');
    }

    this.cameras.main.setBackgroundColor(isExterior ? '#222d1f' : isUnderground ? '#10141c' : '#1b1410');
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);

    const bgImg = this.add
      .image(ROOM_W * 0.5, ROOM_H * 0.5, meta.bgKey)
      .setDisplaySize(ROOM_W, ROOM_H)
      .setDepth(-100);
    if (isExterior && gameStore.crimsonDuskActive) {
      bgImg.setTint(0x9a5c6c);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x16030a, 0.36)
        .setDepth(3700);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x8e1222, 0.44)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setDepth(3701);
    }

    let defaultSpawn = { x: 688, y: 635 };
    if (this.roomId === 'hall') {
      defaultSpawn = this.buildMainHall();
      // During Crimson Dusk, Duchess shelters safely indoors in the warm Main Hall
      if (gameStore.crimsonDuskActive && !this.lapdogSprite) {
        const dogStartX = 865;
        const dogStartY = 535;
        this.lapdogShadow = this.add
          .image(dogStartX, dogStartY - 1, 'ground_shadow')
          .setScale(0.38, 0.28)
          .setAlpha(0.34)
          .setDepth(dogStartY - 1);
        const hasFrontTex = this.textures.exists('npc_estate_lapdog_front');
        const dogTex = hasFrontTex
          ? 'npc_estate_lapdog_front'
          : this.textures.exists('npc_estate_lapdog')
            ? 'npc_estate_lapdog'
            : 'soft_glow';
        this.lapdogSprite = this.add
          .sprite(dogStartX, dogStartY, dogTex)
          .setOrigin(0.5, 1)
          .setScale(hasFrontTex ? 0.195 : 0.17)
          .setDepth(dogStartY);
        this.lapdogInteractive = {
          id: 'hall_sheltering_lapdog',
          x: dogStartX,
          y: dogStartY,
          radius: 74,
          label: 'Comfort Duchess (Sheltering from Crimson Dusk)',
          onInteract: () => {
            audioManager.playLapdogYap(false);
            const isLlew = gameStore.isLlewPartyActive();
            const nickHere = !isLlew && gameStore.isNickActiveInParty();
            const bStoryBody = nickHere
              ? 'Duchess has trotted inside out of the eerie crimson twilight, curled briskly near the warmth of the foyer hearth. She lets out a dainty, indignant "Yip!" toward the front doors—clearly taking full credit for keeping the Crimson Dusk at bay—before eyeing Brent, Path, and Nick with regal suspicion.\n\nPath chuckles softly: "Easy there, Duchess—we\'re just ducking out of the red fog for a moment." Nick tips his hat to the tiny fluffball with a grin: "Evening, Your Grace. Finest guard hound in Teyrnas."'
              : 'Duchess has trotted inside out of the eerie crimson twilight, curled briskly near the warmth of the foyer hearth. She lets out a dainty, indignant "Yip!" toward the front doors—clearly taking full credit for keeping the Crimson Dusk at bay—before tilting her tiny nose up at Brent and Path.\n\nBrent grins and offers a polite bow from a safe distance: "Good job holding the fort, Duchess. We won\'t stay in your way." Path laughs quietly as her gold bell jingles with smug approval.';
            gameEvents.emit('ui:show-dialogue', {
              speaker: isLlew ? 'Duchess • Sheltering Indoors' : 'Path • Sheltering Indoors',
              portrait: isLlew ? 'orion' : 'path',
              speakerTone: isLlew ? 'llew' : 'path',
              body: isLlew
                ? 'Duchess has trotted inside out of the eerie crimson twilight, curled briskly near the warmth of the foyer hearth. She lets out a dainty, indignant "Yip!" toward the front doors—clearly taking full credit for keeping the Crimson Dusk at bay.'
                : bStoryBody,
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        };
        this.interactives.push(this.lapdogInteractive);
      }
    } else if (this.roomId === 'drawing_room') {
      defaultSpawn = this.buildDrawingRoom();
    } else if (this.roomId === 'old_armory') {
      defaultSpawn = this.buildOldArmory();
    } else if (this.roomId === 'estate_grounds') {
      defaultSpawn = this.buildEstateGrounds();
    } else if (this.roomId === 'west_hallway') {
      defaultSpawn = this.buildWestHallway();
    } else if (this.roomId === 'ballroom') {
      defaultSpawn = this.buildBallroom();
    } else if (this.roomId === 'plush_library') {
      defaultSpawn = this.buildPlushLibrary();
    } else if (this.roomId === 'dining_hall') {
      defaultSpawn = this.buildDiningHall();
    } else if (this.roomId === 'upper_foyer') {
      defaultSpawn = this.buildUpperFoyer();
    } else if (this.roomId === 'pemberton_bedroom') {
      defaultSpawn = this.buildPembertonBedroom();
    } else if (this.roomId === 'orion_bedroom') {
      defaultSpawn = this.buildOrionBedroom();
    } else if (this.roomId === 'hawke_bedroom') {
      defaultSpawn = this.buildHawkeBedroom();
    } else if (this.roomId === 'lady_llew_bedroom') {
      defaultSpawn = this.buildLadyLlewBedroom();
    } else {
      defaultSpawn = this.buildCellarCells();
    }

    this.populateDoorframeFadeZones();

    const start = this.spawnPos
      ? {
          x: Phaser.Math.Clamp(this.spawnPos.x, 80, ROOM_W - 80),
          y: Phaser.Math.Clamp(this.spawnPos.y, 120, ROOM_H - 35),
        }
      : defaultSpawn;

    this.spawnDustMotes();

    this.moveMarker = this.add
      .circle(0, 0, 15, isUnderground ? 0x9bb2ff : 0xffe08a, 0.24)
      .setStrokeStyle(2, isUnderground ? 0x5c72b8 : 0x9d6b2f, 0.85);
    this.moveMarker.setVisible(false).setDepth(6);

    // Spawn active party (Brent/Path/Sullivan/Nick for B Story, or Pemberton/Orion/Hawke for L Story)
    const isLlewParty = gameStore.isLlewPartyActive();
    const initFlipX = this.initialFacing === 'left';
    const hallScaleMult = this.getRoomScaleMult();

    if (isLlewParty) {
      const pemTex =
        this.initialFacing === 'down'
          ? 'pemberton_unarmed_front'
          : this.initialFacing === 'up'
            ? 'pemberton_unarmed_back'
            : 'pemberton_unarmed';
      const orionTex =
        this.initialFacing === 'down'
          ? 'orion_unarmed_front'
          : this.initialFacing === 'up'
            ? 'orion_unarmed_back'
            : 'orion_unarmed';
      const hawkeTex =
        this.initialFacing === 'down'
          ? 'hawke_unarmed_front'
          : this.initialFacing === 'up'
            ? 'hawke_unarmed_back'
            : 'hawke_unarmed';

      this.playerShadow = this.add
        .image(start.x, start.y - 2, 'ground_shadow')
        .setScale(0.82 * hallScaleMult, 0.68 * hallScaleMult)
        .setDepth(start.y - 1);
      this.player = this.add
        .sprite(start.x, start.y, pemTex)
        .setOrigin(0.5, 1)
        .setScale(0.245 * hallScaleMult)
        .setFlipX(initFlipX)
        .setDepth(start.y);

      const behindSignX = this.initialFacing === 'left' ? 1 : -1;
      const orionX = Phaser.Math.Clamp(start.x + behindSignX * 42, 120, ROOM_W - 120);
      const orionY = Phaser.Math.Clamp(start.y - 6, 160, ROOM_H - 65);
      this.companionShadow = this.add
        .image(orionX, orionY - 2, 'ground_shadow')
        .setScale(0.88 * hallScaleMult, 0.7 * hallScaleMult)
        .setDepth(orionY - 1);
      this.companion = this.add
        .sprite(orionX, orionY, orionTex)
        .setOrigin(0.5, 1)
        .setScale(0.275 * hallScaleMult)
        .setFlipX(initFlipX)
        .setDepth(orionY);

      const hawkeX = Phaser.Math.Clamp(start.x + behindSignX * 66, 120, ROOM_W - 120);
      const hawkeY = Phaser.Math.Clamp(start.y + 8, 160, ROOM_H - 65);
      this.sullivanShadow = this.add
        .image(hawkeX, hawkeY - 2, 'ground_shadow')
        .setScale(0.76 * hallScaleMult, 0.6 * hallScaleMult)
        .setDepth(hawkeY - 1);
      this.sullivanSprite = this.add
        .sprite(hawkeX, hawkeY, hawkeTex)
        .setOrigin(0.5, 1)
        .setScale(0.184 * hallScaleMult)
        .setFlipX(initFlipX)
        .setDepth(hawkeY);

      this.pathTrail = [{ x: start.x, y: start.y }];
      if (gameStore.isPembertonAbsent()) {
        this.sullivanSprite.setVisible(false);
        this.sullivanShadow.setVisible(false);
      }
      this.applyHeroFacing(this.player, 'pemberton', this.playerFacing, false, false);
      this.applyHeroFacing(this.companion, 'orion', this.companionFacing, false, false);
      if (!gameStore.isPembertonAbsent()) {
        this.applyHeroFacing(this.sullivanSprite, 'hawke', this.sullivanFacing, false, false);
      }
    } else {
      const brentTex =
        this.initialFacing === 'down'
          ? 'brent_unarmed_front'
          : this.initialFacing === 'up'
            ? 'brent_unarmed_back'
            : 'brent_unarmed';
      const pathTex =
        this.initialFacing === 'down' ? 'path_front' : this.initialFacing === 'up' ? 'path_back' : 'path_dunning';

      this.playerShadow = this.add
        .image(start.x, start.y - 2, 'ground_shadow')
        .setScale(0.82 * hallScaleMult, 0.68 * hallScaleMult)
        .setDepth(start.y - 1);
      this.player = this.add
        .sprite(start.x, start.y, brentTex)
        .setOrigin(0.5, 1)
        .setScale(0.38 * hallScaleMult)
        .setFlipX(initFlipX)
        .setDepth(start.y);

      const compX = this.savedCompanionPos
        ? Phaser.Math.Clamp(this.savedCompanionPos.x, 120, ROOM_W - 120)
        : Phaser.Math.Clamp(start.x - 52, 120, ROOM_W - 120);
      const compY = this.savedCompanionPos
        ? Phaser.Math.Clamp(this.savedCompanionPos.y, 160, ROOM_H - 65)
        : Phaser.Math.Clamp(start.y + 18, 160, ROOM_H - 65);
      const pathBaseScale = this.roomId === 'hall' ? 0.35 : 0.39;
      this.companionShadow = this.add
        .image(compX, compY - 2, 'ground_shadow')
        .setScale((this.roomId === 'hall' ? 0.82 : 0.88) * hallScaleMult, (this.roomId === 'hall' ? 0.66 : 0.7) * hallScaleMult)
        .setDepth(compY - 1);
      this.companion = this.add
        .sprite(compX, compY, pathTex)
        .setOrigin(0.5, 1)
        .setScale(pathBaseScale * hallScaleMult * 0.86, pathBaseScale * hallScaleMult)
        .setFlipX(initFlipX)
        .setDepth(compY);
      this.pathTrail = [{ x: start.x, y: start.y }];

      const trappedInCellar =
        this.roomId === 'cellar_cells' &&
        !this.freeExploreCellar &&
        gameStore.seenStoryBeats.has('mercy_mission_trapped_in_cellar');

      if (gameStore.quest.sullivanJoined && !trappedInCellar && !gameStore.isNickActiveInParty()) {
        const sx = this.savedSullivanPos
          ? Phaser.Math.Clamp(this.savedSullivanPos.x, 120, ROOM_W - 120)
          : this.postEdmundBattle
            ? 560
            : Phaser.Math.Clamp(start.x + 52, 120, ROOM_W - 120);
        const sy = this.savedSullivanPos
          ? Phaser.Math.Clamp(this.savedSullivanPos.y, 160, ROOM_H - 65)
          : this.postEdmundBattle
            ? 585
            : Phaser.Math.Clamp(start.y + 18, 160, ROOM_H - 65);
        const sulTex = gameStore.isSullivanForcedVeiled()
          ? 'sullivan_veiled'
          : this.initialFacing === 'down'
            ? 'sullivan_front'
            : this.initialFacing === 'up'
              ? 'sullivan_back'
              : 'sullivan';
        this.sullivanShadow = this.add
          .image(sx, sy - 2, 'ground_shadow')
          .setScale(0.84 * hallScaleMult, 0.68 * hallScaleMult)
          .setDepth(sy - 1);
        this.sullivanSprite = this.add
          .sprite(sx, sy, sulTex)
          .setOrigin(0.5, 1)
          .setScale(0.255 * hallScaleMult)
          .setFlipX(this.savedSullivanFlipX !== null ? this.savedSullivanFlipX : this.postEdmundBattle ? true : initFlipX)
          .setDepth(sy);
      }

      if (gameStore.isNickActiveInParty() && !trappedInCellar) {
        const safeNick = this.findNearestSafeSpot(
          Phaser.Math.Clamp(compX - 48, 120, ROOM_W - 120),
          Phaser.Math.Clamp(compY + 10, 150, ROOM_H - 45),
          { x: compX, y: compY }
        );
        const nickX = safeNick.x;
        const nickY = safeNick.y;
        const nickTex =
          this.initialFacing === 'up' && this.textures.exists('nick_back')
            ? 'nick_back'
            : (this.initialFacing === 'left' || this.initialFacing === 'right') && this.textures.exists('nick_side')
              ? 'nick_side'
              : this.textures.exists('npc_nick_revealed')
                ? 'npc_nick_revealed'
                : 'npc_nick';
        this.partyNickShadow = this.add
          .image(nickX, nickY - 2, 'ground_shadow')
          .setScale(0.84 * hallScaleMult, 0.66 * hallScaleMult)
          .setDepth(nickY - 1);
        this.partyNickSprite = this.add
          .sprite(nickX, nickY, nickTex)
          .setOrigin(0.5, 1)
          .setDepth(nickY);
        this.applyPartyNickFacing(this.partyNickFacing, false, false);
      }

      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
      this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
      if (this.sullivanSprite) {
        this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
        if (this.savedSullivanFlipX !== null) {
          this.sullivanSprite.setFlipX(this.savedSullivanFlipX);
        } else if (this.postEdmundBattle) {
          this.sullivanSprite.setFlipX(true);
        }
      }
      if (!trappedInCellar) {
        this.mStoryFollowers = new MStoryFollowersController(this, {
          scaleMult: hallScaleMult * 0.88,
          followDistOrion: 185,
          followDistHawke: 268,
        });
        this.mStoryFollowers.spawn(compX, compY, this.playerFacing);
      }
    }

    if (
      !isLlewParty &&
      this.roomId === 'drawing_room' &&
      (this.postEdmundBattle || gameStore.seenStoryBeats.has('mercy_mission_edmund_entrance'))
    ) {
      this.applyBindingToCharacters(false);
    }

    // Ignore any doorway/staircase auto-transition overlapping the player's spawn point until they step away
    this.autoTriggerIgnoreIds.clear();
    for (const pt of this.interactives) {
      const autoR = this.getAutoTransitionRadius(pt);
      if (autoR > 0 && Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y) <= autoR + 28) {
        this.autoTriggerIgnoreIds.add(pt.id);
      }
    }

    // Proximity-only interactive highlight ring (matches Haunted Manor style; zero static floating labels)
    const ringColor = this.roomId === 'cellar_cells' ? 0xd8b86a : 0xffdf8e;
    this.interactHighlightRing = this.add
      .circle(0, 0, 26, ringColor, 0.16)
      .setStrokeStyle(2.5, ringColor, 0.88)
      .setVisible(false)
      .setDepth(3950);
    this.interactHighlightTag = this.add
      .text(0, 0, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#fff6dc',
        backgroundColor: 'rgba(28, 20, 14, 0.88)',
        padding: { x: 9, y: 4 },
        stroke: '#120d08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setVisible(false)
      .setDepth(3955);

    this.promptBanner = this.add
      .text(ROOM_W * 0.5, ROOM_H - 30, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff6dc',
        backgroundColor: 'rgba(24, 18, 13, 0.86)',
        padding: { x: 16, y: 7 },
        stroke: '#120d08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4200)
      .setVisible(false);

    // Room title banner (top-center)
    this.roomTitleBg = this.add
      .rectangle(ROOM_W * 0.5, 34, 480, 52, this.roomId === 'cellar_cells' ? 0x121622 : 0x221710, 0.84)
      .setStrokeStyle(1.5, this.roomId === 'cellar_cells' ? 0x8ea2cc : 0xd6b06b, 0.62)
      .setScrollFactor(0)
      .setDepth(4190);
    this.roomTitleText = this.add
      .text(ROOM_W * 0.5, 24, meta.title, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff3d6',
        stroke: '#120c08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);
    this.roomSubtitleText = this.add
      .text(ROOM_W * 0.5, 46, meta.subtitle, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '12.5px',
        color: '#e5d4b6',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);

    this.updateCameraZoom();
    this.resizeHandler = () => this.updateCameraZoom();
    this.scale.on('resize', this.resizeHandler);

    // Keyboard controls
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
    }

    // Allow direct click-to-interact when already in range (mouse click-to-move disabled)
    this.input.on('pointerdown', () => {
      if (this.dialogueOpen || this.transitioning || this.drawingRoomSequenceActive) return;
      audioManager.unlock();
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    const onDialogueState = (open: boolean) => {
      this.dialogueOpen = open;
    };
    const onUnstuck = () => {
      const safe = this.findNearestSafeSpot(this.player.x, this.player.y, defaultSpawn);
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(safe.x, safe.y).setDepth(safe.y);
      this.playerShadow.setPosition(safe.x, safe.y - 2).setDepth(safe.y - 1);
      this.companion.setPosition(safe.x - 42, safe.y + 12).setDepth(safe.y + 12);
      this.companionShadow.setPosition(safe.x - 42, safe.y + 10).setDepth(safe.y + 11);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(safe.x + 42, safe.y + 12).setDepth(safe.y + 12);
        this.sullivanShadow.setPosition(safe.x + 42, safe.y + 10).setDepth(safe.y + 11);
      }
      if (this.partyNickSprite && this.partyNickShadow) {
        this.partyNickSprite.setPosition(safe.x - 84, safe.y + 20).setDepth(safe.y + 20);
        this.partyNickShadow.setPosition(safe.x - 84, safe.y + 18).setDepth(safe.y + 19);
      }
      this.pathTrail = [{ x: safe.x, y: safe.y }];
    };
    gameEvents.on('ui:dialogue-state', onDialogueState);
    gameEvents.on('ui:unstuck-player', onUnstuck);

    this.events.once('shutdown', () => {
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:unstuck-player', onUnstuck);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(260, 14, 12, 10);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    if (!gameStore.isLlewPartyActive() && this.isWaitingForLadyLlewAudience()) {
      this.audienceWaitActive = true;
      if (!gameStore.seenStoryBeats.has('mercy_mission_butler_greeted')) {
        this.time.delayedCall(480, () => {
          if (this.scene.isActive('LlewMansionScene') && this.roomId === 'hall') {
            this.triggerArrivalButlerGreeting();
          }
        });
      }
    } else if (
      gameStore.isLlewPartyActive() &&
      this.roomId === 'hall' &&
      this.morningAfterIntro
    ) {
      this.morningAfterIntro = false;
      this.playMorningAfterMainHallScene();
    } else if (
      gameStore.isLlewPartyActive() &&
      this.roomId === 'hall' &&
      !gameStore.seenStoryBeats.has('llew_story_main_hall_first_entry')
    ) {
      this.time.delayedCall(420, () => {
        if (this.scene.isActive('LlewMansionScene') && this.roomId === 'hall') {
          this.triggerLlewStoryMainHallIntro();
        }
      });
    } else if (
      gameStore.isLlewPartyActive() &&
      this.roomId === 'plush_library' &&
      this.libraryPacingIntro
    ) {
      this.libraryPacingIntro = false;
      this.playLibraryPacingSequence();
    } else if (
      gameStore.isLlewPartyActive() &&
      this.roomId === 'estate_grounds' &&
      this.morningFrontYardIntro
    ) {
      this.morningFrontYardIntro = false;
      this.playMorningFrontYardDepartureScene();
    } else if (
      gameStore.isLlewPartyActive() &&
      this.roomId === 'cellar_cells' &&
      !gameStore.seenStoryBeats.has('llew_story_cellar_empty_remark')
    ) {
      this.time.delayedCall(480, () => {
        if (this.scene.isActive('LlewMansionScene') && this.roomId === 'cellar_cells') {
          this.triggerLlewStoryCellarEmptyRemark();
        }
      });
    }

    if (this.roomId === 'drawing_room' && this.postEdmundBattle) {
      this.drawingRoomSequenceActive = true;
      this.time.delayedCall(3000, () => {
        if (this.scene.isActive('LlewMansionScene') && this.roomId === 'drawing_room') {
          this.triggerPostEdmundBattleSequence();
        }
      });
    } else if (
      !gameStore.isLlewPartyActive() &&
      this.roomId === 'cellar_cells' &&
      this.postLlewWalkoutFlashback
    ) {
      this.postLlewWalkoutFlashback = false;
      this.drawingRoomSequenceActive = true;
      this.time.delayedCall(750, () => {
        if (this.scene.isActive('LlewMansionScene') && this.roomId === 'cellar_cells') {
          this.triggerPostLlewWalkoutUncertainty();
        }
      });
    } else if (
      !gameStore.isLlewPartyActive() &&
      this.roomId === 'cellar_cells' &&
      !this.freeExploreCellar &&
      gameStore.seenStoryBeats.has('mercy_mission_trapped_in_cellar') &&
      !gameStore.seenStoryBeats.has('jail_break_cellar_intro')
    ) {
      this.drawingRoomSequenceActive = true;
      // Pause 3 seconds after teleporting into the cellar so the player takes in the holding cells
      this.time.delayedCall(3000, () => {
        if (this.scene.isActive('LlewMansionScene') && this.roomId === 'cellar_cells') {
          this.triggerJailBreakCellarIntro();
        }
      });
    }
  }

  private playMorningAfterMainHallScene(): void {
    this.drawingRoomSequenceActive = true;
    this.partyScriptedWalkActive = true;

    // Position Pemberton, Orion (with headband back on!), and Hawke in the sunlit Main Hall
    this.player.setPosition(688, 565).setDepth(565);
    this.playerShadow.setPosition(688, 563).setDepth(564);
    this.playerFacing = 'down';
    this.applyHeroFacing(this.player, 'pemberton', 'down', false, false);

    this.companion.setPosition(605, 575).setDepth(575);
    this.companionShadow.setPosition(605, 573).setDepth(574);
    this.companionFacing = 'right';
    this.applyHeroFacing(this.companion, 'orion', 'right', false, false);

    if (this.sullivanSprite && this.sullivanShadow) {
      this.sullivanSprite.setPosition(768, 575).setDepth(575);
      this.sullivanShadow.setPosition(768, 573).setDepth(574);
      this.sullivanFacing = 'left';
      this.applyHeroFacing(this.sullivanSprite, 'hawke', 'left', false, false);
    }

    // Pause a few seconds as the brothers appear in the morning-lit Main Hall
    this.time.delayedCall(2800, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'hall') return;
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Orion & Hawke • Morning in the Main Hall',
        portrait: 'orion',
        speakerTone: 'llew',
        body:
          'Morning sunlight streams through the grand landing window as the three brothers gather in the Main Hall, dressed once more in their travel gear—Orion\'s headband tied firmly back in place.\n\n' +
          'Orion nudges Pemberton\'s arm with a playful grin: "Sleep well, Pem? Dreaming of crystal ice sculptures and hanging up your rapiers for Lady Vivienne?"\n\n' +
          'Hawke smirks sidelong: "Careful, Orion—keep teasing him about his fiancée and he\'ll make us both carry silver tea trays for her sixty cousins."\n\n' +
          'Pemberton scowls, straightening his collar stiffly: "Enough, both of you. You know perfectly well I\'m only going through with that betrothal for your good and the good of House Llew. Somebody has to keep the capital\'s noble houses off our backs."',
        actions: [
          {
            label: 'Hear the House Steward',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'House Steward • Gentle Counsel',
                portrait: 'mansion_butler',
                speakerTone: 'llew',
                body:
                  'Standing quietly beside the curved balustrade, the silver-haired Steward steps forward a pace and speaks with rare, fatherly gentleness.\n\n' +
                  '"Forgive an old servant for speaking out of turn, Master Pemberton... but if this match truly makes you unhappy, you ought to speak plainly with Lady Llew once you bring her home. After you rescue her from Lord Greaves, she will surely be thankful enough to truly hear you out."\n\n' +
                  'He smiles softly: "Titles and alliances may build stone walls, my boy, but love is what holds a house together. Even Lady Llew truly loved your late father with all her heart—deep down, she should want the same happiness for her eldest son."',
                actions: [
                  {
                    label: 'Hear Pemberton\'s Reply',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Pemberton Llew • Ready for the Road',
                        portrait: 'pemberton',
                        speakerTone: 'llew',
                        body:
                          'Pemberton goes quiet for a long moment, the rigid guard in his eyes softening as he inclines his head sincerely to the old retainer.\n\n' +
                          '"Thank you for your counsel, old friend—truly. The situation with House Vane and the capital is far more complicated than that... though you may be right about one thing. Rescuing Mother from Lord Greaves might finally put me in a position to bargain with her."\n\n' +
                          'He turns sharply toward the grand front doors, resolve steeling his voice: "Come, Orion. Hawke. Our couriers are already riding south—it\'s time we set out and bring Mother home!"',
                        actions: [
                          {
                            label: 'Head Out to the Front Yard',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:close-dialogue');
                              gameStore.seenStoryBeats.add('llew_story_morning_departed_hall');
                              void gameStore.saveNow();

                              // Animate all three brothers walking down to the front doors and stepping outside
                              this.playerFacing = 'down';
                              this.companionFacing = 'down';
                              this.sullivanFacing = 'down';
                              this.applyHeroFacing(this.player, 'pemberton', 'down', true, false);
                              this.applyHeroFacing(this.companion, 'orion', 'down', true, false);
                              if (this.sullivanSprite) {
                                this.applyHeroFacing(this.sullivanSprite, 'hawke', 'down', true, false);
                              }
                              audioManager.playManorFloorboardStep();

                              this.tweens.add({
                                targets: this.player,
                                x: 688,
                                y: 710,
                                duration: 720,
                                ease: 'Sine.easeInOut',
                                onUpdate: () => {
                                  this.player.setDepth(this.player.y);
                                  this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
                                },
                              });
                              this.tweens.add({
                                targets: this.companion,
                                x: 632,
                                y: 705,
                                duration: 760,
                                ease: 'Sine.easeInOut',
                                onUpdate: () => {
                                  this.companion.setDepth(this.companion.y);
                                  this.companionShadow
                                    .setPosition(this.companion.x, this.companion.y - 2)
                                    .setDepth(this.companion.y - 1);
                                },
                              });
                              if (this.sullivanSprite && this.sullivanShadow) {
                                this.tweens.add({
                                  targets: this.sullivanSprite,
                                  x: 744,
                                  y: 705,
                                  duration: 760,
                                  ease: 'Sine.easeInOut',
                                  onUpdate: () => {
                                    if (!this.sullivanSprite || !this.sullivanShadow) return;
                                    this.sullivanSprite.setDepth(this.sullivanSprite.y);
                                    this.sullivanShadow
                                      .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
                                      .setDepth(this.sullivanSprite.y - 1);
                                  },
                                });
                              }

                              this.time.delayedCall(740, () => {
                                if (!this.scene.isActive('LlewMansionScene')) return;
                                this.transitioning = true;
                                this.cameras.main.fadeOut(320, 12, 10, 8);
                                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                  this.scene.start('LlewMansionScene', {
                                    roomId: 'estate_grounds',
                                    returnPos: this.returnPos,
                                    spawnPos: { x: 842, y: 318 },
                                    facing: 'down',
                                    morningFrontYardIntro: true,
                                  });
                                });
                              });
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

  private playMorningFrontYardDepartureScene(): void {
    this.drawingRoomSequenceActive = true;
    this.time.delayedCall(650, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'estate_grounds') return;
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Pemberton Llew • Estate Front Yard',
        portrait: 'pemberton',
        speakerTone: 'llew',
        body:
          'Crisp morning air washes across the Llew Estate courtyard as the three brothers step down from the portico.\n\n' +
          'Pemberton stops on the gravel drive and glances toward the wrought-iron front gates, impatience sharpening his tone: "I have no intention of sitting around these walls waiting on courier dispatches to trickle back. I want to ride straight to the harbor town and follow up with my contact directly."',
        actions: [
          {
            label: 'Hear Orion',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Orion Llew • Ready to Ride',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Orion grins warmly and jerks his thumb toward the crest gates at the foot of the drive.\n\n' +
                  '"Already ahead of you, Pem—the stablehands saddled Sovereign, Ironwood, and Cinder at first light. Our horses are waiting right outside the gates, ready to go."\n\n' +
                  'Hawke adjusts his collar with a crooked smirk: "Good. Let\'s get on the road before Lady Vivienne sends another carriage."',
                actions: [
                  {
                    label: 'Head for the Front Gate',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      gameStore.seenStoryBeats.add('llew_story_estate_exit_unlocked');
                      this.drawingRoomSequenceActive = false;
                      gameStore.emitHudUpdate();
                      void gameStore.saveNow();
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

  private playLibraryPacingSequence(): void {
    this.drawingRoomSequenceActive = true;
    this.partyScriptedWalkActive = true;

    // Place Hawke by the left back window and Orion by the right back window watching Pemberton pace
    this.companion.setPosition(945, 368).setDepth(368);
    this.companionShadow.setPosition(945, 366).setDepth(367);
    this.companionFacing = 'left';
    this.applyHeroFacing(this.companion, 'orion', 'left', false, false);

    if (this.sullivanSprite && this.sullivanShadow) {
      this.sullivanSprite.setPosition(680, 298).setDepth(298);
      this.sullivanShadow.setPosition(680, 296).setDepth(297);
      this.sullivanFacing = 'down';
      this.applyHeroFacing(this.sullivanSprite, 'hawke', 'down', false, false);
    }

    this.player.setPosition(665, 372).setDepth(372);
    this.playerShadow.setPosition(665, 370).setDepth(371);

    // Pemberton paces slowly and deliberately on the open crimson rug in front of the fireplace (clear of the armchairs)
    const paceLegs: Array<{ targetX: number; targetY: number; dir: FacingDirection; duration: number }> = [
      { targetX: 795, targetY: 396, dir: 'right', duration: 1680 },
      { targetX: 655, targetY: 372, dir: 'left', duration: 1740 },
      { targetX: 790, targetY: 395, dir: 'right', duration: 1680 },
      { targetX: 715, targetY: 382, dir: 'left', duration: 1580 },
    ];

    const runLeg = (idx: number) => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;
      if (idx >= paceLegs.length) {
        this.partyScriptedWalkActive = false;
        this.playerFacing = 'down';
        this.applyHeroFacing(this.player, 'pemberton', 'down', false, false);
        this.pathTrail = [{ x: this.player.x, y: this.player.y }];
        this.openLibraryPostBathDialogue();
        return;
      }
      const leg = paceLegs[idx];
      this.playerFacing = leg.dir;
      this.facingRight = leg.dir === 'right';
      this.applyHeroFacing(this.player, 'pemberton', leg.dir, true, false);
      audioManager.playManorFloorboardStep();
      this.tweens.add({
        targets: this.player,
        x: leg.targetX,
        y: leg.targetY,
        duration: leg.duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          this.player.setDepth(this.player.y);
          this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
          this.applyHeroFacing(this.player, 'pemberton', leg.dir, true, false);
        },
        onComplete: () => runLeg(idx + 1),
      });
    };

    this.time.delayedCall(200, () => runLeg(0));
  }

  private openLibraryPostBathDialogue(): void {
    gameStore.seenStoryBeats.add('llew_story_library_pacing_done');
    void gameStore.saveNow();
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew • Ornate Plush Library',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'Pemberton finally halts mid-stride on the crimson rug, his jaw clenched and knuckles pale despite his crisp fresh waistcoat.\n\n' +
        '"Unbelievable... utterly humiliating! Lord Greaves walked straight into our drawing room, brushed aside all three of us without even drawing a blade, and locked us in our own cellar like unruly stableboys! I have trained with twin rapiers since I could hold steel—and he didn\'t even break a sweat!"',
      actions: [
        {
          label: 'Hear Orion',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Orion Llew • Voice of Reason',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Orion steps forward, his hair still slightly damp from the bath, and lays a steady, grounding hand on Pemberton\'s shoulder.\n\n' +
                '"Hey—breathe, Pem. You\'re gonna wear a trench straight through Father\'s rug if you keep pacing like that. Nobody in this family could\'ve seen what Lord Greaves was packing. That wasn\'t ordinary swordplay—that was old magic we had no counter for."\n\n' +
                'Orion meets his brother\'s eyes with quiet, unshakeable loyalty: "Losing one ambush doesn\'t erase who you are, Pem. You\'re still the sharpest blade in House Llew."',
              actions: [
                {
                  label: 'Discuss What to Do Next',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Pemberton & Hawke • Planning the Next Move',
                      portrait: 'pemberton',
                      speakerTone: 'llew',
                      body:
                        'Pemberton exhales sharply, still bristling: "Fine—magic or no magic, I despise being caught flat-footed! Every hour we stand around under our own roof is another hour Lord Greaves puts miles between us and Mother. What good is the Llew name if I can\'t even protect my own family?!"\n\n' +
                        'Hawke leans back against the reading table with a light, crooked smirk: "Easy, Pem. For a guy swearing we\'re wasting precious minutes, you did spend twenty of \'em picking out which brocade waistcoat had the shiniest buttons."\n\n' +
                        'Pemberton shoots him a sharp glare: "Presentation matters, Hawke—even in a crisis!"',
                      actions: [
                        {
                          label: 'Hear Orion & Pemberton\'s Southern Lead',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'The Llew Brothers • Couriers to the South',
                              portrait: 'orion',
                              speakerTone: 'llew',
                              body:
                                'Orion chuckles, stepping between them as the voice of reason: "Alright, alright—save the banter for the road, you two. We\'re clean, our heads are clear, and brooding won\'t beat Lord Greaves. What\'s our actual next move, Pem?"\n\n' +
                                'Pemberton\'s expression steadies into sharp, aristocratic focus: "I didn\'t sit idle while the water was heating. Before we even stepped into the bathing chambers, I dispatched riders—swift couriers to several of my trusted connections to the south to follow up on a possible lead."\n\n' +
                                'Hawke tilts his head, eyebrows lifting: "A lead on what, exactly? You\'ve been keeping that close to the chest, Pem."',
                              actions: [
                                {
                                  label: 'Ask Pemberton About the Lead',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Pemberton Llew • Rumor of an Artifact',
                                      portrait: 'pemberton',
                                      speakerTone: 'llew',
                                      body:
                                        'Pemberton lowers his voice, his gaze sharp and grave: "Old whispers passed between high-ranking guild patrons and southern antiquarians—tales of an ancient artifact forged to strip the Veiled of their power entirely. I will not lie to you both: I do not know if there is a shred of truth to the rumor."\n\n' +
                                        'Hawke exhales slowly, rubbing the back of his neck: "An old legend about stripping magic from the Veiled... that\'s a pretty massive long shot, Pem."\n\n' +
                                        'Orion nods firmly, his tone unusually serious: "Long shot or not, it\'s the only lead we\'ve got—and time is of the essence. Mother\'s life could be at stake while Lord Greaves has her. Whatever friction there\'s been under this roof, she\'s still Mother. We can\'t just sit here and hope for the best."\n\n' +
                                        'Pemberton meets both of his brothers\' eyes, the tension in his jaw softening into quiet, fierce devotion: "Agreed. For Mother\'s sake—we investigate every lead we have."',
                                      actions: [
                                        {
                                          label: 'Continue',
                                          primary: true,
                                          onClick: () => {
                                            audioManager.playSfx('click');
                                            gameEvents.emit('ui:close-dialogue');
                                            gameStore.emitHudUpdate();
                                            // Pause 3 seconds, then have the Steward enter to announce Pemberton's betrothed visitor
                                            this.time.delayedCall(3000, () => {
                                              if (this.scene.isActive('LlewMansionScene') && this.roomId === 'plush_library') {
                                                this.triggerLibraryVivienneVisitorSequence();
                                              }
                                            });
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
  }

  private playPembertonElegantBow(
    totalMs: number,
    onComplete: () => void,
    faceDir: 'left' | 'right' = 'right'
  ): void {
    const hallScaleMult = this.getRoomScaleMult();
    const targetHeight = 126 * hallScaleMult;
    this.playerFacing = faceDir;
    this.facingRight = faceDir === 'right';
    if (this.player.anims.isPlaying) this.player.anims.stop();

    if (this.textures.exists('pemberton_casual_bow')) {
      const bowScale = (targetHeight * 0.92) / 222;
      this.player.setTexture('pemberton_casual_bow');
      this.player.setFlipX(faceDir === 'right'); // pemberton_casual_bow natively faces left; flip when facing right
      this.player.setOrigin(0.5, 1).setScale(bowScale, bowScale * 1.03);
      this.tweens.add({
        targets: this.player,
        scaleY: bowScale * 0.96,
        duration: 420,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.time.delayedCall(Math.max(450, totalMs - 840), () => {
            if (!this.scene.isActive('LlewMansionScene') || !this.player?.active) return;
            this.tweens.add({
              targets: this.player,
              scaleY: bowScale * 1.03,
              duration: 360,
              ease: 'Sine.easeOut',
              onComplete: () => {
                this.applyHeroFacing(this.player, 'pemberton', faceDir, false, false);
                onComplete();
              },
            });
          });
        },
      });
    } else {
      this.applyHeroFacing(this.player, 'pemberton', faceDir, false, false);
      this.time.delayedCall(totalMs, onComplete);
    }
  }

  private triggerLibraryVivienneVisitorSequence(): void {
    this.drawingRoomSequenceActive = true;
    const hallScaleMult = this.getRoomScaleMult();

    // Play a brisk wooden door knock before the Steward enters
    audioManager.playDoorKnock();

    this.time.delayedCall(780, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;

      // Spawn the House Steward walking inside through the library doorway and stepping well into the room
      const stewardScaleWalk = 0.285 * hallScaleMult;
      const stewardScaleSide = 0.285 * hallScaleMult;
      const stewardShadow = this.add
        .image(555, 626, 'ground_shadow')
        .setScale(0.78 * hallScaleMult, 0.56 * hallScaleMult)
        .setAlpha(0)
        .setDepth(625);
      const stewardSprite = this.add
        .sprite(555, 628, this.textures.exists('npc_mansion_butler_walk') ? 'npc_mansion_butler_walk' : 'npc_mansion_butler')
        .setOrigin(0.5, 1)
        .setScale(stewardScaleWalk)
        .setFlipX(true) // npc_mansion_butler_walk faces left natively; flip so he walks forward into the room (right)
        .setAlpha(0)
        .setDepth(628);
      if (this.anims.exists('mansion-butler-walk')) {
        stewardSprite.play('mansion-butler-walk');
      }
      audioManager.playManorFloorboardStep();

      this.tweens.add({
        targets: [stewardSprite, stewardShadow],
        alpha: 1,
        x: 642,
        y: 558,
        duration: 980,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          stewardSprite.setDepth(stewardSprite.y);
          stewardShadow.setPosition(stewardSprite.x, stewardSprite.y - 2).setDepth(stewardSprite.y - 1);
        },
        onComplete: () => {
          // Stop walking and turn to face the Llew brothers toward the right/fireplace
          if (stewardSprite.anims.isPlaying) stewardSprite.anims.stop();
          if (this.textures.exists('npc_mansion_butler_side')) {
            stewardSprite.setTexture('npc_mansion_butler_side').setScale(stewardScaleSide).setFlipX(false);
          }
          // Pause 2 seconds after the Steward walks in before his dialogue begins
          this.time.delayedCall(2000, () => {
            if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'House Steward • Ornate Plush Library',
              portrait: 'mansion_butler',
              speakerTone: 'neutral',
              body:
                'A brisk knock sounds at the mahogany library door before the silver-haired Steward steps inside, clearing his throat apologetically as he bows to Pemberton.\n\n' +
                '"Pardon the interruption, Master Pemberton. You have an unexpected caller awaiting your attention—Lady Vivienne Vane of House Vane has just arrived by carriage and requests a brief audience with her betrothed."',
              actions: [
                {
                  label: 'Hear Pemberton',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Pemberton, Orion & Hawke • Political Duty',
                  portrait: 'pemberton',
                  speakerTone: 'llew',
                  body:
                    'Pemberton exhales sharply and rubs his temple in unmistakable irritation—now is the last moment on earth he wants to play host—yet he forces his shoulders level with a quiet, weary sigh.\n\n' +
                    '"Of all the hours to call... still, turning House Vane away at the door would set every tongue in the capital wagging. Show Lady Vivienne in, please."\n\n' +
                    'Orion immediately clears his throat and edges toward the door: "Right—uh, that\'s our cue, Pem. I\'ll go check on Duchess in the yard."\n\n' +
                    'Hawke slips right behind him with a dry, apologetic smirk: "And I\'ll suddenly remember an urgent errand in the hallway. Good luck, Pem."',
                  actions: [
                    {
                      label: 'Receive Lady Vivienne Vane',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');

                        const savedOrionPos = { x: this.companion.x, y: this.companion.y };
                        const savedHawkePos = this.sullivanSprite
                          ? { x: this.sullivanSprite.x, y: this.sullivanSprite.y }
                          : null;

                        // Orion and Hawke walk smoothly out through the library doorway using casual directional walk animations
                        this.partyScriptedWalkActive = true;
                        this.companionFacing = 'down';
                        this.applyHeroFacing(this.companion, 'orion', 'down', true, false);
                        this.tweens.add({
                          targets: [this.companion, this.companionShadow],
                          x: 548,
                          y: 632,
                          alpha: 0,
                          duration: 720,
                          ease: 'Sine.easeIn',
                          onUpdate: () => {
                            this.companion.setDepth(this.companion.y);
                            this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
                          },
                          onComplete: () => {
                            this.partyScriptedWalkActive = false;
                            this.applyHeroFacing(this.companion, 'orion', 'down', false, false);
                          },
                        });
                        if (this.sullivanSprite && this.sullivanShadow) {
                          this.sullivanFacing = 'down';
                          this.applyHeroFacing(this.sullivanSprite, 'hawke', 'down', true, false);
                          this.tweens.add({
                            targets: [this.sullivanSprite, this.sullivanShadow],
                            x: 538,
                            y: 636,
                            alpha: 0,
                            duration: 720,
                            ease: 'Sine.easeIn',
                            onUpdate: () => {
                              if (!this.sullivanSprite || !this.sullivanShadow) return;
                              this.sullivanSprite.setDepth(this.sullivanSprite.y);
                              this.sullivanShadow
                                .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
                                .setDepth(this.sullivanSprite.y - 1);
                            },
                            onComplete: () => {
                              if (this.sullivanSprite) {
                                this.applyHeroFacing(this.sullivanSprite, 'hawke', 'down', false, false);
                              }
                            },
                          });
                        }

                        // Steward walks out and leaves the Library as Lady Vivienne Vane glides gracefully inside
                        if (this.anims.exists('mansion-butler-walk')) {
                          stewardSprite.setFlipX(false).setScale(stewardScaleWalk).play('mansion-butler-walk');
                        }
                        this.tweens.add({
                          targets: [stewardSprite, stewardShadow],
                          x: 542,
                          y: 636,
                          alpha: 0,
                          duration: 840,
                          ease: 'Sine.easeIn',
                          onUpdate: () => {
                            stewardSprite.setDepth(stewardSprite.y);
                            stewardShadow.setPosition(stewardSprite.x, stewardSprite.y - 2).setDepth(stewardSprite.y - 1);
                          },
                          onComplete: () => {
                            stewardSprite.destroy();
                            stewardShadow.destroy();
                          },
                        });

                        const vivTargetHeight = 122 * hallScaleMult;
                        const vivScaleWalk = vivTargetHeight / 242;
                        const vivScaleIdle = vivTargetHeight / 248;
                        const vivHasWalk = this.textures.exists('npc_vivienne_locke_walk');
                        const vivShadow = this.add
                          .image(555, 630, 'ground_shadow')
                          .setScale(0.84 * hallScaleMult, 0.58 * hallScaleMult)
                          .setAlpha(0)
                          .setDepth(629);
                        const vivSprite = this.add
                          .sprite(
                            555,
                            632,
                            vivHasWalk ? 'npc_vivienne_locke_walk' : 'npc_vivienne_locke'
                          )
                          .setOrigin(0.5, vivHasWalk ? 0.64 : 1)
                          .setScale(vivHasWalk ? vivScaleWalk : vivScaleIdle)
                          .setAlpha(0)
                          .setDepth(632);

                        this.time.delayedCall(320, () => {
                          if (this.anims.exists('vivienne-locke-walk')) {
                            vivSprite.setOrigin(0.5, 0.64).setScale(vivScaleWalk).play('vivienne-locke-walk');
                          }
                          audioManager.playManorFloorboardStep();
                          // First leg: glide cleanly past the doorway and chairs into the center of the library
                          this.tweens.add({
                            targets: [vivSprite, vivShadow],
                            alpha: 1,
                            x: 730,
                            y: 536,
                            duration: 920,
                            ease: 'Sine.easeInOut',
                            onUpdate: () => {
                              vivSprite.setDepth(vivSprite.y);
                              vivShadow.setPosition(vivSprite.x, vivSprite.y - 2).setDepth(vivSprite.y - 1);
                            },
                            onComplete: () => {
                              if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;
                              audioManager.playManorFloorboardStep();
                              // Second leg: walk up to stand in front of the fireplace facing Pemberton
                              this.tweens.add({
                                targets: [vivSprite, vivShadow],
                                x: 825,
                                y: 392,
                                duration: 920,
                                ease: 'Sine.easeOut',
                                onUpdate: () => {
                                  vivSprite.setDepth(vivSprite.y);
                                  vivShadow.setPosition(vivSprite.x, vivSprite.y - 2).setDepth(vivSprite.y - 1);
                                },
                                onComplete: () => {
                                  if (vivSprite.anims.isPlaying) vivSprite.anims.stop();
                                  vivSprite
                                    .setTexture('npc_vivienne_locke')
                                    .setOrigin(0.5, 1)
                                    .setScale(vivScaleIdle)
                                    .setFlipX(true); // Face left toward Pemberton
                                  // Pemberton turns to face Lady Vivienne Vane and performs an elegant courtly waist-bow,
                                  // staying facing her as they talk.
                                  this.playPembertonElegantBow(1950, () => {
                                    if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;
                                    this.playerFacing = 'right';
                                    this.facingRight = true;
                                    this.applyHeroFacing(this.player, 'pemberton', 'right', false, false);
                                    audioManager.playVivienneLockeGreeting();
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Lady Vivienne Vane • Polite Niceties',
                                      portrait: 'vivienne_locke',
                                      speakerTone: 'llew',
                                      body:
                                        'Sweeping into the library in immaculate emerald-and-gold silk, Lady Vivienne Vane folds her ivory fan with a cool, rehearsed smile—every gesture calibrated for noble etiquette rather than affection.\n\n' +
                                        '"Pemberton! Forgive the unannounced call, though I was passing through the estate road and thought it only proper to pay my respects—and confirm that our autumn engagement announcement remains on schedule. Do tell me, is Lady Elenora available to take tea? I had hoped to review the guest list with her."',
                                      actions: [
                                        {
                                          label: 'Hear Pemberton\'s Guarded Reply',
                                          primary: true,
                                          onClick: () => {
                                            audioManager.playSfx('click');
                                            gameEvents.emit('ui:show-dialogue', {
                                              speaker: 'Pemberton Llew • Guarded Politeness',
                                              portrait: 'pemberton',
                                              speakerTone: 'llew',
                                              body:
                                                'Pemberton offers a flawless, practiced bow, his tone smooth and impeccably cordial—yet every word is carefully guarded, revealing nothing of the crisis.\n\n' +
                                                '"Lady Vivienne. Your courtesy does House Vane credit, as ever. I am afraid Mother suffered a touch of fatigue after a long morning of estate correspondence and retired early to her chambers to rest. I would hate to disturb her."\n\n' +
                                                'Lady Vivienne\'s sharp green eyes linger on him for half a beat before she inclines her chin coolly: "How unfortunate. Pray convey my warmest regards when she wakes."',
                                              actions: [
                                                {
                                                  label: 'Hear Lady Vivienne\'s Wedding Plans',
                                                  primary: true,
                                                  onClick: () => {
                                                    audioManager.playSfx('click');
                                                    gameEvents.emit('ui:show-dialogue', {
                                                      speaker: 'Lady Vivienne Vane • Extravagant Expectations',
                                                      portrait: 'vivienne_locke',
                                                      speakerTone: 'llew',
                                                      body:
                                                        'Lady Vivienne opens her ivory fan with a languid flick, her eyes gleaming as she glides a step closer: "Since I have you to myself, Pemberton, I have been sketching wondrous improvements for our wedding! Imported capital musicians for the ballroom, silver-threaded silk drapery down the grand staircase, crystal ice sculptures in the courtyard—no expense should be spared for the joining of our houses."\n\n' +
                                                        'She lets her gaze drift pointedly down to his leather boots with a cool, patronizing smile: "And really, once you finally step into the title of Lord Llew—and I take my place as Lady of this house—you can hang up those swords for good, brush the road mud off your boots, and begin acting like a proper nobleman of your social stature."',
                                                      actions: [
                                                        {
                                                          label: 'Hold Composure & Appease Her',
                                                          primary: true,
                                                          onClick: () => {
                                                            audioManager.playSfx('click');
                                                            gameEvents.emit('ui:show-dialogue', {
                                                              speaker: 'Pemberton & Lady Vivienne • Avoiding the Date',
                                                              portrait: 'pemberton',
                                                              speakerTone: 'llew',
                                                              body:
                                                                'Pemberton\'s shoulders stiffen and his gloved fingers curl tightly behind his back—her dismissal of his blades and his life\'s discipline clearly grates against every nerve in his body. Yet he keeps his aristocratic composure iron-clad.\n\n' +
                                                                '"Your vision is... thoroughly grand, Lady Vivienne. I shall instruct the Steward to begin making proper arrangements for the ceremony at once."\n\n' +
                                                                'Lady Vivienne\'s eyes narrow slightly with shrewd persistence: "Splendid. Then let us settle the exact date before I depart—shall we say the first fortnight of next month?"\n\n' +
                                                                'Pemberton hesitates a fraction of a second before talking smoothly around it: "Ah—the estate ledgers and seasonal harvests are still under review, and naturally Mother will wish to weigh in on the formal calendar once she is rested. I would not dream of locking a date without proper consultation."',
                                                              actions: [
                                                                {
                                                                  label: 'See Lady Vivienne Out',
                                                                  primary: true,
                                                                  onClick: () => {
                                                                    audioManager.playSfx('click');
                                                                    gameEvents.emit('ui:show-dialogue', {
                                                                      speaker: 'Lady Vivienne Vane • Taking Her Leave',
                                                                      portrait: 'vivienne_locke',
                                                                      speakerTone: 'llew',
                                                                      body:
                                                                        'Lady Vivienne studies his polite evasion for a long, cool moment before snapping her ivory fan shut and relenting with an imperious tilt of her chin.\n\n' +
                                                                        '"Very well, Pemberton—I shall allow you a few days to consult the calendar. Do expect my follow-up courier shortly, however. House Vane is a very large family, and I intend to ensure every single cousin, aunt, and retinue has proper lodgings and first-rate entertainment prepared well in advance. Good day."',
                                                                      actions: [
                                                                        {
                                                                          label: 'Escort Her to the Door',
                                                                          primary: true,
                                                                          onClick: () => {
                                                                            audioManager.playSfx('click');
                                                                            gameEvents.emit('ui:close-dialogue');

                                                                            // Lady Vivienne Vane walks smoothly back toward the doorway before fading out
                                                                            if (this.anims.exists('vivienne-locke-walk')) {
                                                                              vivSprite.setFlipX(false).setOrigin(0.5, 0.64).setScale(vivScaleWalk).play('vivienne-locke-walk');
                                                                            }
                                                                            audioManager.playManorFloorboardStep();
                                                                            this.tweens.add({
                                                                              targets: [vivSprite, vivShadow],
                                                                              x: 560,
                                                                              y: 625,
                                                                              alpha: 0,
                                                                              duration: 1180,
                                                                              ease: 'Sine.easeIn',
                                                                              onUpdate: () => {
                                                                                vivSprite.setDepth(vivSprite.y);
                                                                                vivShadow.setPosition(vivSprite.x, vivSprite.y - 2).setDepth(vivSprite.y - 1);
                                                                              },
                                                                              onComplete: () => {
                                                                                vivSprite.destroy();
                                                                                vivShadow.destroy();
                                                                              },
                                                                            });

                                                                            this.playPembertonElegantBow(1550, () => {
                                                                          if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;

                                                                          // Orion and Hawke walk smoothly back into the library using casual directional walk animations
                                                                          this.partyScriptedWalkActive = true;
                                                                          this.companionFacing = 'up';
                                                                          this.applyHeroFacing(this.companion, 'orion', 'up', true, false);
                                                                          this.tweens.add({
                                                                            targets: [this.companion, this.companionShadow],
                                                                            x: savedOrionPos.x,
                                                                            y: savedOrionPos.y,
                                                                            alpha: 1,
                                                                            duration: 740,
                                                                            ease: 'Sine.easeOut',
                                                                            onUpdate: () => {
                                                                              this.companion.setDepth(this.companion.y);
                                                                              this.companionShadow
                                                                                .setPosition(this.companion.x, this.companion.y - 2)
                                                                                .setDepth(this.companion.y - 1);
                                                                            },
                                                                            onComplete: () => {
                                                                              this.partyScriptedWalkActive = false;
                                                                              this.companionFacing = 'left';
                                                                              this.applyHeroFacing(this.companion, 'orion', 'left', false, false);
                                                                            },
                                                                          });
                                                                          if (this.sullivanSprite && this.sullivanShadow && savedHawkePos) {
                                                                            this.sullivanFacing = 'up';
                                                                            this.applyHeroFacing(this.sullivanSprite, 'hawke', 'up', true, false);
                                                                            this.tweens.add({
                                                                              targets: [this.sullivanSprite, this.sullivanShadow],
                                                                              x: savedHawkePos.x,
                                                                              y: savedHawkePos.y,
                                                                              alpha: 1,
                                                                              duration: 740,
                                                                              ease: 'Sine.easeOut',
                                                                              onUpdate: () => {
                                                                                if (!this.sullivanSprite || !this.sullivanShadow) return;
                                                                                this.sullivanSprite.setDepth(this.sullivanSprite.y);
                                                                                this.sullivanShadow
                                                                                  .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
                                                                                  .setDepth(this.sullivanSprite.y - 1);
                                                                              },
                                                                              onComplete: () => {
                                                                                if (this.sullivanSprite) {
                                                                                  this.sullivanFacing = 'right';
                                                                                  this.applyHeroFacing(this.sullivanSprite, 'hawke', 'right', false, false);
                                                                                }
                                                                              },
                                                                            });
                                                                          }

                                                                          gameStore.seenStoryBeats.add('llew_story_vivienne_visit_done');
                                                                          void gameStore.saveNow();
                                                                          this.time.delayedCall(450, () => {
                                                                            gameEvents.emit('ui:show-dialogue', {
                                                                              speaker: 'Orion & Hawke • After Vivienne Leaves',
                                                                              portrait: 'hawke',
                                                                              speakerTone: 'llew',
                                                                              body:
                                                                                'The heavy oak door clicks shut behind Lady Vivienne and the Steward, and Orion and Hawke step back into the library.\n\n' +
                                                                                'Hawke lets out a low, dry whistle: "Smooth cover story, Pem—\'retired early to rest,\' and dodging that wedding date like a seasoned fencer. Though I thought your veins were about to pop when she told you to hang up your swords."\n\n' +
                                                                                'Orion winces sympathetically: "You didn\'t even get a say when Mother arranged that match, Pem. And she wants to pack the whole estate with half of House Vane\'s cousins?"\n\n' +
                                                                                'Pemberton exhales quietly, massaging his temple with weary composure: "If word leaks to House Vane that Mother is missing, half the capital will circle like vultures. I have no affection for Vivienne—nor any intention of hanging up my blades—but political duty is political duty. Now let\'s focus on what actually matters: finding Mother."',
                                                                              actions: [
                                                                                {
                                                                                  label: 'Continue',
                                                                                  primary: true,
                                                                                  onClick: () => {
                                                                                    audioManager.playSfx('click');
                                                                                    gameEvents.emit('ui:close-dialogue');

                                                                                    // Animate Pemberton walking over to the left velvet reading chair and slumping squarely onto its seat
                                                                                    this.partyScriptedWalkActive = true;
                                                                                    this.playerFacing = 'left';
                                                                                    this.applyHeroFacing(this.player, 'pemberton', 'left', true, false);
                                                                                    audioManager.playManorFloorboardStep();
                                                                                    this.tweens.add({
                                                                                      targets: this.player,
                                                                                      x: 656,
                                                                                      y: 416,
                                                                                      duration: 720,
                                                                                      ease: 'Sine.easeInOut',
                                                                                      onUpdate: () => {
                                                                                        this.player.setDepth(this.player.y);
                                                                                        this.playerShadow
                                                                                          .setPosition(this.player.x, this.player.y - 2)
                                                                                          .setDepth(this.player.y - 1);
                                                                                      },
                                                                                      onComplete: () => {
                                                                                        if (this.player.anims.isPlaying) this.player.anims.stop();
                                                                                        if (this.textures.exists('pemberton_casual_chair')) {
                                                                                          this.player.setTexture('pemberton_casual_chair');
                                                                                          this.player.setFlipX(false);
                                                                                          const chairScale = (98 * this.getRoomScaleMult()) / 174;
                                                                                          this.player.setOrigin(0.5, 1).setScale(chairScale);
                                                                                        }
                                                                                        // Subtle slump-down bounce onto the left velvet chair cushion, followed by a 3-second pause
                                                                                        this.tweens.add({
                                                                                          targets: this.player,
                                                                                          y: this.player.y + 4,
                                                                                          duration: 240,
                                                                                          ease: 'Quad.easeOut',
                                                                                          onComplete: () => {
                                                                                            this.time.delayedCall(3000, () => {
                                                                                              if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'plush_library') return;
                                                                                              gameEvents.emit('ui:show-dialogue', {
                                                                                              speaker: 'Pemberton Llew • Weight of the Crown',
                                                                                              portrait: 'pemberton',
                                                                                              speakerTone: 'llew',
                                                                                              body:
                                                                                                'Pemberton drops heavily into the burgundy velvet reading chair in sheer exasperation, pressing one hand tiredly to his forehead and letting out a long, defeated sigh.\n\n' +
                                                                                                '"...By the wings of Wyndham, I wish Father were here to straighten out this whole mess. He always knew which noble house to silence, which ledger to sign, and how to keep Mother steady."\n\n' +
                                                                                                'Pemberton lowers his hand slowly, his gaze hardening with quiet resolve as he looks up at his brothers: "He isn\'t here, though. It all falls to me to figure out—and I won\'t let this family fall apart on my watch."',
                                                                                              actions: [
                                                                                                {
                                                                                                  label: 'Rest for the Night',
                                                                                                  primary: true,
                                                                                                  onClick: () => {
                                                                                                    audioManager.playSfx('click');
                                                                                                    gameEvents.emit('ui:close-dialogue');
                                                                                                    this.transitioning = true;
                                                                                                    this.cameras.main.fadeOut(480, 6, 5, 10);
                                                                                                    this.cameras.main.once(
                                                                                                      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                                                                                                      () => {
                                                                                                        const vw = this.scale.width || ROOM_W;
                                                                                                        const vh = this.scale.height || ROOM_H;
                                                                                                        this.add
                                                                                                          .rectangle(vw * 0.5, vh * 0.5, vw * 2, vh * 2, 0x06050a, 1)
                                                                                                          .setScrollFactor(0)
                                                                                                          .setDepth(9000);
                                                                                                        const nightTitle = this.add
                                                                                                          .text(vw * 0.5, vh * 0.46, 'A night passes...', {
                                                                                                            fontFamily: 'MedievalSharp, Georgia, serif',
                                                                                                            fontSize: '32px',
                                                                                                            color: '#f7e6c4',
                                                                                                            stroke: '#000000',
                                                                                                            strokeThickness: 4,
                                                                                                          })
                                                                                                          .setOrigin(0.5)
                                                                                                          .setScrollFactor(0)
                                                                                                          .setAlpha(0)
                                                                                                          .setDepth(9005);
                                                                                                        const nightSub = this.add
                                                                                                          .text(
                                                                                                            vw * 0.5,
                                                                                                            vh * 0.54,
                                                                                                            'Morning light spills into the Main Hall as the Llew brothers prepare to depart.',
                                                                                                            {
                                                                                                              fontFamily: 'Spectral, Georgia, serif',
                                                                                                              fontStyle: 'italic',
                                                                                                              fontSize: '18px',
                                                                                                              color: '#d8c5a3',
                                                                                                            }
                                                                                                          )
                                                                                                          .setOrigin(0.5)
                                                                                                          .setScrollFactor(0)
                                                                                                          .setAlpha(0)
                                                                                                          .setDepth(9005);
                                                                                                        this.cameras.main.resetFX();
                                                                                                        this.tweens.add({
                                                                                                          targets: [nightTitle, nightSub],
                                                                                                          alpha: 1,
                                                                                                          duration: 550,
                                                                                                          ease: 'Sine.easeOut',
                                                                                                        });

                                                                                                        gameStore.seenStoryBeats.add('llew_story_morning_adventure_wear');
                                                                                                        void gameStore.saveNow();

                                                                                                        this.time.delayedCall(3200, () => {
                                                                                                          if (!this.scene.isActive('LlewMansionScene')) return;
                                                                                                          this.scene.start('LlewMansionScene', {
                                                                                                            roomId: 'hall',
                                                                                                            returnPos: this.returnPos,
                                                                                                            spawnPos: { x: 688, y: 565 },
                                                                                                            facing: 'down',
                                                                                                            morningAfterIntro: true,
                                                                                                          });
                                                                                                        });
                                                                                                      }
                                                                                                    );
                                                                                                  },
                                                                                                },
                                                                                              ],
                                                                                              } as DialoguePayload);
                                                                                            });
                                                                                          },
                                                                                        });
                                                                                      },
                                                                                    });
                                                                                  },
                                                                                },
                                                                              ],
                                                                            } as DialoguePayload);
                                                                          });
                                                                        });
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
                        },
                      });
                    });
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
    });
  }

  private triggerLlewStoryMainHallIntro(): void {
    gameStore.seenStoryBeats.add('llew_story_main_hall_first_entry');
    void gameStore.saveNow();
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew • Main Hall',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'The heavy front doors swing shut behind the three brothers, leaving the grand Main Hall unusually quiet. Pemberton pauses beneath the chandelier, scanning the silent foyer with a tight scowl.\n\n' +
        '"Alright—we\'re out of that wretched cellar. We need a plan immediately. Should I dispatch riders to my guild contacts in the capital tonight, or do we saddle up right now and start hunting down leads on those ancient anti-magic artifacts?"',
      actions: [
        {
          label: 'Hear Hawke',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hawke Llew • Main Hall',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'Hawke lets out a slow breath and gestures wryly at Pemberton\'s dust-streaked sleeve, Orion\'s bruised knuckles, and his own rumpled coat.\n\n' +
                '"Easy, Pem. Take a look at us—we\'re covered in cellar grime, still sore from getting tossed across Mother\'s rug, and none of us are thinking straight yet. Before we charge off half-cocked, why don\'t we go get cleaned up and take a proper rest to clear our heads?"',
              actions: [
                {
                  label: 'Hear Orion & Pemberton',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Orion & Pemberton Llew • Main Hall',
                      portrait: 'orion',
                      speakerTone: 'llew',
                      body:
                        'Orion rolls his stiff shoulders and nods bluntly: "Hawke\'s right, Pem. A hot wash and some real rest will do us good—I\'d rather swing my axe with a clear head than stumble onto the road half-dead."\n\n' +
                        'Pemberton looks down at the cobweb clinging to his velvet cuff, his expression flickering with horrified pride before he exhales stiffly.\n\n' +
                        '"Hmph... very well. A Llew does not march into the capital looking like he crawled out of a coal bin. We get cleaned up, rest, and clear our heads—then we track down Lord Greaves and bring Mother home."',
                      actions: [
                        {
                          label: 'Continue',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:close-dialogue');
                            gameStore.emitHudUpdate();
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

  private updateCameraZoom(): void {
    const cam = this.cameras.main;
    if (!cam) return;
    const vw = this.scale.width || 1280;
    const vh = this.scale.height || 720;
    const zoom = Math.min(vw / ROOM_W, vh / ROOM_H);
    cam.setZoom(Math.max(0.45, zoom));
    cam.centerOn(ROOM_W * 0.5, ROOM_H * 0.5);
    if (this.roomTitleBg) {
      this.roomTitleBg.setPosition(vw * 0.5, 34);
      this.roomTitleText.setPosition(vw * 0.5, 24);
      this.roomSubtitleText.setPosition(vw * 0.5, 46);
    }
    if (this.promptBanner) {
      this.promptBanner.setPosition(vw * 0.5, 84);
    }
  }

  private addCandleGlow(x: number, y: number, tint = 0xffcf7a, scale = 1.15, alpha = 0.34): void {
    const glow = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(3850);
    this.glows.push({ sprite: glow, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
  }

  private spawnDustMotes(): void {
    const tint =
      this.roomId === 'cellar_cells' ? 0x9db4d8 : this.roomId === 'estate_grounds' ? 0xfff2c0 : 0xffe4aa;
    for (let i = 0; i < 16; i++) {
      const bx = Phaser.Math.Between(140, ROOM_W - 140);
      const by = Phaser.Math.Between(120, ROOM_H - 120);
      const sp = this.add
        .image(bx, by, 'soft_glow')
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.FloatBetween(0.08, 0.17))
        .setAlpha(0.18)
        .setDepth(3860);
      this.dustMotes.push({
        sprite: sp,
        baseX: bx,
        baseY: by,
        vx: Phaser.Math.FloatBetween(-6, 6),
        vy: Phaser.Math.FloatBetween(-5, 3),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        baseAlpha: Phaser.Math.FloatBetween(0.14, 0.28),
      });
    }
  }

  private spawnMainHallPoiSparkles(): void {
    if (!this.isWaitingForLadyLlewAudience()) return;
    const targetIds = new Set<string>(this.mainHallPoiIds);
    for (const inter of this.interactives) {
      if (!targetIds.has(inter.id) || this.inspectedHallPois.has(inter.id)) continue;
      const sx = inter.x;
      const sy = inter.y - 34;
      const halo = this.add
        .image(0, 0, 'soft_glow')
        .setTint(0xffe79a)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.46)
        .setAlpha(0.48);
      const star = this.add
        .text(0, 0, '✦', {
          fontFamily: 'Georgia, serif',
          fontSize: '20px',
          color: '#fff4c2',
          stroke: '#3a2710',
          strokeThickness: 2,
        })
        .setOrigin(0.5);
      const container = this.add.container(sx, sy, [halo, star]).setDepth(3920);
      this.hallPoiSparkles.set(inter.id, {
        container,
        baseY: sy,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
  }

  private markHallPoiInspected(poiId: string): void {
    this.inspectedHallPois.add(poiId);
    const sparkle = this.hallPoiSparkles.get(poiId);
    if (sparkle) {
      this.hallPoiSparkles.delete(poiId);
      this.tweens.add({
        targets: sparkle.container,
        alpha: 0,
        scale: 1.45,
        duration: 280,
        ease: 'Quad.easeOut',
        onComplete: () => sparkle.container.destroy(),
      });
    }
    if (
      this.audienceWaitActive &&
      this.isWaitingForLadyLlewAudience() &&
      !this.pembertonEscortInProgress &&
      this.mainHallPoiIds.every((id) => this.inspectedHallPois.has(id))
    ) {
      this.pendingPembertonEscort = true;
    }
  }

  // ───────────────────────── ROOM 1: MAIN HALL ─────────────────────────
  private buildMainHall(): { x: number; y: number } {
    // Open walkable tile floor matching interior_llew_mansion_hall.png
    this.walkablePolygon = [
      { x: 255, y: 520 }, // Left archway threshold
      { x: 350, y: 515 },
      { x: 565, y: 510 }, // Foot of curved staircase
      { x: 615, y: 440 }, // Curved balustrade base
      { x: 925, y: 438 }, // Upper-right clearing beside small side table
      { x: 1020, y: 472 }, // Clearing beside upper velvet bench
      { x: 1085, y: 505 }, // Threshold of the lantern-lit Drawing Room archway
      { x: 1070, y: 575 }, // Front of lower-right velvet bench
      { x: 1125, y: 690 },
      { x: 1145, y: 728 },
      { x: 235, y: 728 },
      { x: 225, y: 650 },
    ];

    // Solid furniture blockers (side tables, benches, butler — leaving the Drawing Room archway completely open!)
    this.blockers.push(
      { x: 878, y: 432, w: 58, h: 42 }, // Small side table beside balustrade
      { x: 955, y: 452, w: 96, h: 48 }, // Upper-right velvet bench
      { x: 1088, y: 585, w: 132, h: 86 } // Lower-right velvet bench
    );
    const isLlewStory = gameStore.isLlewPartyActive();
    const isMergedTour = !isLlewStory && gameStore.isMergedStoryActive();
    const canExploreMansion = isLlewStory || isMergedTour;
    this.blockers.push({ x: 658, y: 448, w: 54, h: 36 }); // House Steward standing footprint

    // Warm candlelight & chandelier glows
    this.addCandleGlow(688, 125, 0xffd27d, 2.2, 0.34); // Chandelier
    this.addCandleGlow(585, 222, 0xffcb72, 1.0, 0.36); // Left landing sconce
    this.addCandleGlow(795, 222, 0xffcb72, 1.0, 0.36); // Right landing sconce
    this.addCandleGlow(688, 215, 0xffe4a8, 2.4, 0.22); // Arched landing window glow
    this.addCandleGlow(908, 360, 0xffc86a, 0.8, 0.32); // Side-table candle
    this.addCandleGlow(1108, 355, 0xffc966, 1.35, 0.42); // Drawing Room archway lantern

    // House Steward / Butler NPC (stuffy with outside callers in B Story; warm and fond with the Llew boys in L Story & M Story)
    const butlerX = 685;
    const butlerY = 472;
    this.add.image(butlerX, butlerY - 2, 'ground_shadow').setScale(0.88, 0.66).setDepth(butlerY - 1);
    this.butlerSprite = this.add
      .image(butlerX, butlerY, 'npc_mansion_butler')
      .setOrigin(0.5, 1)
      .setScale(0.35)
      .setDepth(butlerY);
    this.interactives.push({
      id: 'mansion_butler',
      x: butlerX,
      y: butlerY + 14,
      radius: 92,
      label: 'Speak with the House Steward',
      onInteract: () => this.openButlerGreeting(),
    });

    this.interactives.push(
      {
        id: 'hall_staircase',
        x: 478,
        y: 428,
        radius: 108,
        label: canExploreMansion ? 'Ascend Grand Staircase to Upper Foyer' : 'Approach Grand Staircase',
        onInteract: () => {
          if (canExploreMansion) {
            audioManager.playSfx('click');
            this.transitionToRoom('upper_foyer', { x: 1168, y: 608 }, 'up');
            return;
          }
          if (!this.isWaitingForLadyLlewAudience()) {
            this.triggerFreeRoamStewardBlock('the grand staircase');
            return;
          }
          audioManager.playSfx('click');
          this.markHallPoiInspected('hall_staircase');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Path Dunning • Grand Staircase',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Path glances up the sweeping oak steps toward the quiet upper gallery and gently touches Brent\'s sleeve.\n\n' +
              '"We probably shouldn\'t snoop around the upstairs quarters while we\'re guests here, Cutlass—Pemberton is already on edge enough as it is."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_left_arch',
        x: 268,
        y: 530,
        radius: 88,
        label: canExploreMansion ? 'Enter Ornate West Hallway' : 'Look Down the West Wing Hall',
        onInteract: () => {
          if (canExploreMansion) {
            audioManager.playSfx('click');
            this.transitionToRoom('west_hallway', { x: 1150, y: 575 }, 'left');
            return;
          }
          audioManager.playSfx('click');
          this.markHallPoiInspected('hall_left_arch');
          const nickHere = gameStore.isNickActiveInParty();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Brent • West Wing Corridor',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Brent leans near the carved oak archway and peers down the quiet corridor beyond. Gilded family oil portraits line the paneled wall, and pale shafts of lantern light stretch past closed private doors deep into House Llew\'s west wing.\n\n' +
              (nickHere
                ? 'Path steps back politely from the threshold: "That\'s the Llew family\'s private wing, Cutlass—best not wander into their rooms uninvited." Nick nods with a quiet smile: "Good manners never hurt, lads. Let\'s stick to the Main Hall and grounds."'
                : 'Path whistles softly under his breath: "Blimey... this house has whole hallways bigger than half the cottages in Briarhollow. That\'s the family\'s private wing down there—better admire it from the Main Hall rather than intrude."'),
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_drawing_room_arch',
        x: 1085,
        y: 505,
        radius: 84,
        label: canExploreMansion
          ? isMergedTour || gameStore.seenStoryBeats.has('llew_story_drawing_room_entered')
            ? 'Enter the Drawing Room'
            : 'Approach Parlour Archway (Drawing Room)'
          : 'Approach Parlour Archway',
        onInteract: () => {
          if (isMergedTour) {
            audioManager.playSfx('click');
            if (gameStore.seenStoryBeats.has('mstory_drawing_room_tour_seen')) {
              this.transitionToRoom('drawing_room', { x: 280, y: 540 }, 'right');
              return;
            }
            gameStore.seenStoryBeats.add('mstory_drawing_room_tour_seen');
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hawke & Brent • The Parlour Archway',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'Hawke pauses at the lantern-lit archway and gestures inside: "That\'s the parlour where Greaves took Mother—and tossed all three of us into the cellar like we were nothing."\n\n' +
                'Brent steps up beside him, hand resting on his rapier hilt: "He caught you three off guard alone. Next time he sees House Llew, Path and I will be right beside you."\n\n' +
                'Orion claps Brent on the shoulder with a grateful grin: "Come on—might as well show you two the rest of the place while we\'re here."',
              actions: [
                {
                  label: 'Enter the Drawing Room',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('drawing_room', { x: 280, y: 540 }, 'right');
                  },
                },
                { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            audioManager.playSfx('click');
            if (gameStore.seenStoryBeats.has('llew_story_drawing_room_entered')) {
              this.transitionToRoom('drawing_room', { x: 280, y: 540 }, 'right');
              return;
            }
            gameStore.seenStoryBeats.add('llew_story_drawing_room_entered');
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Parlour Archway • Where Lord Greaves Struck',
              portrait: gameStore.isPembertonAbsent() ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Beyond the lantern-lit archway lies the quiet parlour where Lord Greaves bound Mother and hurled all three brothers into the cellar.\n\n' +
                  'Orion stares through the archway, his shoulders heavy: "All three of us stood right there together, Hawke. Feels impossible that Pem\'s in Gray\'s hands now too."\n\n' +
                  'Hawke tightens his jaw quietly: "We\'re not letting that be the end of it. Next time we see Gray, we bring both of them back."'
                : 'Beyond the lantern-lit archway lies the quiet parlour where Lord Greaves bound Mother and hurled all three brothers into the cellar without breaking a sweat.\n\n' +
                  'Pemberton folds his arms tightly across his chest: "The rug\'s already been straightened, yet I can still hear that sorcerer\'s voice echoing in there. Next time we cross paths with Lord Greaves, we won\'t be caught unprepared."\n\n' +
                  'Orion grunts darkly: "Won\'t forget that trick he pulled, Pem. Next time my axe lands."',
              actions: [
                {
                  label: 'Enter the Drawing Room',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('drawing_room', { x: 280, y: 540 }, 'right');
                  },
                },
                { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
            return;
          }
          if (this.isWaitingForLadyLlewAudience()) {
            this.triggerButlerRestrictedReminder('the parlour');
          } else {
            this.triggerFreeRoamStewardBlock('the parlour');
          }
        },
      },
      {
        id: 'hall_west_paneling',
        x: 225,
        y: 635,
        radius: 82,
        label: 'Inspect Carved Oak Wainscoting',
        onInteract: () => {
          audioManager.playSfx('click');
          if (isMergedTour) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Orion & Path • Childhood Scars',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Orion crouches by the dark oak wainscoting and points with a proud grin at a tiny buffed-out notch near the floor: "See that? Eleven years old, swinging Father\'s spare hatchet indoors—Pem nearly fainted, and the Steward swore he\'d never tell Mother."\n\n' +
                'Path laughs softly: "Sounds just like Brent trying to practice rapier lunges in the Branwen kitchen when we were kids—Mrs. Branwen chased him clear out to the vegetable patch with a wooden spoon!"\n\n' +
                'Brent groans: "Hey! I thought we agreed never to tell the Llews about the wooden spoon!" Hawke grins: "Oh, I\'m definitely remembering that one, Branwen."',
              actions: [{ label: 'Continue', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Carved Oak Paneling • Childhood Scars',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Dark waxed oak panels line the western wall—and right near the bottom molding sits one tiny, carefully buffed-out nick.\n\n' +
                'Orion chuckles quietly: "Remember when I swung a wooden practice axe indoors and chipped that corner? The Steward stayed up half the night sanding and waxing it before Mother noticed."\n\n' +
                'Hawke smirks: "Best ally we ever had in this house, right alongside Nanny Beatrice."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          this.markHallPoiInspected('hall_west_paneling');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Carved Oak Paneling',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Floor-to-ceiling panels of dark waxed oak line the western wall, bordered with hand-chiseled leaf scrollwork and fluted pilasters polished to a warm sheen.\n\n' +
              'Brent runs a gloved knuckle lightly along the molding: "Generations of old money went into this timberwork. Not a single knot or scratch out of place."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_balustrade_window',
        x: 795,
        y: 465,
        radius: 82,
        label: 'Admire Chandelier & Arched Window',
        onInteract: () => {
          audioManager.playSfx('click');
          if (isMergedTour) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Grand Chandelier & Landing Window',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'Warm afternoon light streams through the arched landing window beneath the tiered wrought-iron chandelier.\n\n' +
                'Hawke points up at the curved upper balustrade with a crooked smirk: "See that rail up there, Brent? When we were kids I used to drop paper gliders straight onto visiting barons\' powdered wigs."\n\n' +
                'Brent grins widely: "Alright, Hawke—you just earned a whole lot of respect from me." Path laughs softly: "I\'m starting to think the Branwens and Llews aren\'t so different after all."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Grand Chandelier & Landing Window',
              portrait: 'hawke',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Warm afternoon light streams through the arched landing window beneath the tiered wrought-iron chandelier.\n\n' +
                  'Hawke looks up at the curved upper balustrade with a quiet, wistful half-smile: "Used to lean right over that rail and drop paper gliders onto visiting barons\' wigs. Pem would lecture me for half an hour... and then hide a laugh behind his sleeve whenever one landed on Baron Edric."\n\n' +
                  'Orion exhales softly: "I\'d give anything to hear one of those lectures right now."'
                : 'Warm afternoon light streams through the arched landing window beneath the tiered wrought-iron chandelier.\n\n' +
                  'Hawke glances up at the curved upper balustrade with a crooked smirk: "Used to lean right over that rail when we were kids and drop paper gliders onto visiting barons\' wigs."\n\n' +
                  'Pemberton pinches his brow, trying and failing to hide a faint smile: "I told you a hundred times that was unbecoming of House Llew... though Baron Edric\'s powdered wig did deserve it."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          this.markHallPoiInspected('hall_balustrade_window');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Grand Chandelier & Landing Window',
            portrait: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
            speakerTone: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
            body:
              'High above the curved oak balustrade hangs a tiered wrought-iron chandelier ablaze with beeswax tapers, casting a honeyed glow across the tall arched landing window.\n\n' +
              (gameStore.quest.sullivanJoined
                ? 'Sullivan gazes upward for a quiet moment: "Warm light, high timber, and tall glass... It reminds me faintly of halls I knew long ago, before the mist ever rolled in."'
                : 'Path tilts his head back to count the candles: "Someone must spend half the evening just lighting all those wicks."'),
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_side_table',
        x: 905,
        y: 468,
        radius: 74,
        label: 'Inspect Side Table & Porcelain Vase',
        onInteract: () => {
          audioManager.playSfx('click');
          if (isMergedTour) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Carved Side Table & Lavender Vase',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'A tall brass candlestick and a glazed cream porcelain vase filled with dried lavender stand beside the balustrade.\n\n' +
                'Orion smiles warmly at Path: "Nanny Beatrice still changes the lavender every Tuesday morning, no matter what\'s happening outside. She\'s down in the West Wing Library if you two want to meet her!"\n\n' +
                'Path inhales the gentle scent: "Fresh mountain lavender—you can tell how much love she puts into keeping this home warm."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Carved Side Table & Lavender Vase',
              portrait: gameStore.isPembertonAbsent() ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'A tall brass candlestick and a glazed cream porcelain vase filled with dried lavender stand beside the balustrade.\n\n' +
                  'Orion touches the rim of the vase gently: "Nanny Beatrice still changes the lavender every Tuesday morning. Pem always noticed when she swapped the sprigs—used to thank her quietly when he thought nobody was listening."'
                : 'A tall brass candlestick and a glazed cream porcelain vase filled with dried lavender stand beside the balustrade.\n\n' +
                  'Pemberton notes softly: "Nanny Beatrice still changes the dried lavender every Tuesday morning, even when the whole house is upside down. She\'s probably down in the West Wing Library right now—we ought to check on her before we head out."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          this.markHallPoiInspected('hall_side_table');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Carved Side Table & Vase',
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'brent',
            speakerTone: 'brent',
            body:
              'A slim, cabriole-legged oak side table stands beside the balustrade, holding a tall brass candlestick and a finely glazed cream porcelain vase.\n\n' +
              'A faint scent of beeswax and dried lavender lingers in the warm draft from the candle flame.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_velvet_bench_upper',
        x: 985,
        y: 492,
        radius: 74,
        label: 'Inspect Velvet Waiting Bench',
        onInteract: () => {
          audioManager.playSfx('click');
          if (isMergedTour) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Crimson Velvet Bench • Petitioners\' Seat',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'A plush crimson-velvet settee trimmed with gilded scrollwork sits neatly against the eastern wall.\n\n' +
                'Hawke smirks dryly: "Half the capital\'s merchants and minor lords have worn grooves into that cushion waiting for Mother to grant them five minutes."\n\n' +
                'Path grins, dusting his boots: "Glad we don\'t have to wait on ceremony anymore—feels much better walking in as friends."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Crimson Velvet Bench • Petitioners\' Seat',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'A plush crimson-velvet settee trimmed with gilded scrollwork sits neatly against the eastern wall.\n\n' +
                'Hawke smirks dryly: "Half the capital\'s merchants and minor lords have worn grooves into that cushion waiting for Mother to grant them five minutes. Glad I\'m never the one who has to hold court."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          this.markHallPoiInspected('hall_velvet_bench_upper');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Crimson Velvet Bench',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A plush crimson-velvet settee trimmed with carved gilded scrollwork sits neatly against the eastern wall, clearly meant for well-heeled callers awaiting an audience.\n\n' +
              'Path glances at his travel-dusted boots and grins: "Looks softer than a featherbed, though I reckon if we sat down in our road cloaks the Steward might actually swoon."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_heraldic_banners',
        x: 1110,
        y: 632,
        radius: 86,
        label: 'Inspect Heraldic Banners',
        onInteract: () => {
          audioManager.playSfx('click');
          if (isMergedTour) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'House Llew Heraldic Banners',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Tall crimson-and-gold banners bearing the quartered crest of House Llew hang along the eastern wainscoting.\n\n' +
                'Orion looks up at the embroidered lion with quiet determination: "Four centuries unbroken, Brent. Pem always said House Llew never bends—and with you and Path beside us, we\'re going to make sure it stays that way."\n\n' +
                'Brent touches his red coat lapel with a steady nod: "Red Coats and House Llew, side by side. Gray doesn\'t stand a chance."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlewStory) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'House Llew Heraldic Banners',
              portrait: gameStore.isPembertonAbsent() ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Tall crimson-and-gold banners bearing the quartered crest of House Llew hang quietly along the eastern wainscoting.\n\n' +
                  'Orion looks up at the embroidered lion, his voice low and steady: "Pem always said this banner stood unbroken for four centuries because House Llew never bends. Feels like it\'s on the two of us to prove him right now."\n\n' +
                  'Hawke nods once beside him: "Then we don\'t bend. Not an inch."'
                : 'Tall crimson-and-gold banners bearing the quartered crest of House Llew hang proudly along the eastern wainscoting.\n\n' +
                  'Pemberton gazes up at the embroidered crest, his expression steady and determined: "That banner has stood unbroken for four centuries. Whatever Lord Greaves thinks he\'s started, House Llew does not bend."\n\n' +
                  'Orion thumps his chest once: "Right with you, Pem."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          this.markHallPoiInspected('hall_heraldic_banners');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'House Llew Heraldic Banners',
            portrait: gameStore.quest.sullivanJoined ? 'trio' : 'brent',
            speakerTone: 'brent',
            body:
              'Tall crimson-and-gold and cobalt-blue woven banners hang along the eastern wall, stitched with quartered noble crests and suspended from polished brass rings.\n\n' +
              'Brent squints at the embroidery: "House Llew certainly likes reminding every visitor who owns these hills."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hall_entry_doors',
        x: 688,
        y: 710,
        radius: 86,
        label: !isLlewStory && this.isWaitingForLadyLlewAudience()
          ? 'Approach Front Doors'
          : 'Step Outside to the Estate Grounds',
        onInteract: () => {
          if (!isLlewStory && this.isWaitingForLadyLlewAudience()) {
            this.exitMansion();
          } else {
            this.transitionToRoom('estate_grounds', { x: 842, y: 292 }, 'down');
          }
        },
      }
    );

    this.spawnMainHallPoiSparkles();
    return { x: 688, y: 635 };
  }

  // ───────────────────────── ROOM 1B: GRAND ESTATE GROUNDS (EXTERIOR) ─────────────────────────
  private buildEstateGrounds(): { x: number; y: number } {
    // Formal gravel pathways, central fountain plaza, grand portico steps, hedge-arch walk,
    // concealed northwest cellar lane, and open wrought-iron crest gate driveway.
    this.walkablePolygon = [
      { x: 168, y: 248 }, // Concealed ivy-draped cellar archway threshold
      { x: 238, y: 245 },
      { x: 505, y: 338 }, // North edge of northwest gravel lane
      { x: 705, y: 290 }, // Left stone balustrade of grand front steps
      { x: 755, y: 234 }, // Upper-left of grand front steps
      { x: 960, y: 276 }, // Upper-right of grand front steps
      { x: 922, y: 348 }, // Right stone balustrade of grand front steps
      { x: 952, y: 465 }, // East edge of central plaza
      { x: 1135, y: 530 }, // North edge of manicured hedge archway walk
      { x: 1335, y: 608 }, // Far-east gravel path past the hedge arch
      { x: 1320, y: 670 },
      { x: 1105, y: 592 }, // South edge of manicured hedge archway walk
      { x: 895, y: 520 }, // South-east edge of central plaza
      { x: 592, y: 650 }, // Curve past south-right hedged lawn
      { x: 522, y: 642 }, // Inner right gate pillar
      { x: 465, y: 746 }, // Outer right gate drive
      { x: 288, y: 746 }, // Outer left gate drive
      { x: 372, y: 608 }, // Inner left gate pillar
      { x: 452, y: 508 }, // Curve past south-left hedged lawn
      { x: 436, y: 425 },
      { x: 442, y: 378 }, // South edge of northwest gravel lane
      { x: 175, y: 280 }, // Approach to concealed ivy archway
    ];

    // Smooth octagonal oval collision footprint around the tiered marble fountain basin
    const fcx = 676;
    const fcy = 422;
    const frx = 108;
    const fry = 64;
    const fountainPoly: Point2D[] = [];
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      fountainPoly.push({
        x: Math.round(fcx + Math.cos(ang) * frx),
        y: Math.round(fcy + Math.sin(ang) * fry),
      });
    }
    this.blockerPolygons.push(fountainPoly);

    // Subtle sunlit water shimmer on the tiered marble fountain & soft shade glint at the hidden arch
    this.addCandleGlow(676, 388, 0xb8eeff, 1.35, 0.22);
    this.addCandleGlow(676, 424, 0xd4f6ff, 1.85, 0.16);
    this.addCandleGlow(204, 244, 0xc9e8b0, 0.9, 0.16);

    const secretFound = gameStore.discoveredSites.has('estate_secret_cellar_found');
    const isLlewStory = gameStore.isLlewPartyActive();
    const isMergedGrounds = !isLlewStory && gameStore.isMergedStoryActive();

    if (isLlewStory || isMergedGrounds) {
      this.interactives.push(
        {
          id: 'grounds_manor_doors',
          x: 855,
          y: 268,
          radius: 105,
          label: isMergedGrounds || gameStore.seenStoryBeats.has('llew_story_front_door_talk_seen')
            ? 'Enter the Main Hall'
            : 'Inspect Grand Manor Doors',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              if (gameStore.seenStoryBeats.has('mstory_estate_grounds_tour_seen')) {
                this.transitionToRoom('hall', { x: 688, y: 635 }, 'up');
                return;
              }
              gameStore.seenStoryBeats.add('mstory_estate_grounds_tour_seen');
              void gameStore.saveNow();
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Orion & Hawke • Welcome to House Llew',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Orion swings a broad hand toward the carved oak doors of the Llew Estate: "Come on in, Brent, Path—consider the whole house open to you two. No formal parlor waiting this time!"\n\n' +
                  'Hawke smirks sidelong at Brent: "Best part? Pem\'s not here to lecture you about tracking moor-mud onto the marble. Go on—we\'ll show you around inside."',
                actions: [
                  {
                    label: 'Enter the Main Hall',
                    primary: true,
                    onClick: () => {
                      gameEvents.emit('ui:close-dialogue');
                      this.transitionToRoom('hall', { x: 688, y: 635 }, 'up');
                    },
                  },
                  { label: 'Stay on the Grounds', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
              return;
            }
            if (gameStore.seenStoryBeats.has('llew_story_front_door_talk_seen')) {
              this.transitionToRoom('hall', { x: 688, y: 635 }, 'up');
              return;
            }
            gameStore.seenStoryBeats.add('llew_story_front_door_talk_seen');
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Grand Manor Doors • House Llew',
              portrait: gameStore.isPembertonAbsent() ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Orion looks up at the carved oak doors of House Llew, his voice quiet: "Feels too big and too empty in there with both Mother and Pem gone."\n\n' +
                  'Hawke stands beside him, gazing at the silent windows: "We\'re not letting it stay empty. Let\'s check what we need and get back on their trail."'
                : 'Pemberton stares up at the carved oak doors of his own home, smoothing his cuffs with brisk, wounded pride.\n\n' +
                  '"To think that sorcerer waltzed straight through our front hall, took Mother, and tossed us into our own cellar like common trespassers. The drawing room stands empty—lingering inside won\'t bring Mother back."\n\n' +
                  'Orion rests a heavy hand on his battleaxe: "Say the word, Pem, and I\'ll still kick the doors open if there\'s a shadow left inside."\n\n' +
                  'Hawke glances sidelong at the silent windows: "Save the woodwork, Orion. Lord Greaves is long gone from the house. Our leads are out past the gates."',
              actions: [
                {
                  label: 'Step Inside the Main Hall',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('hall', { x: 688, y: 635 }, 'up');
                  },
                },
                { label: 'Stay on the Grounds', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_marble_fountain',
          x: 676,
          y: 422,
          radius: 158,
          label: 'Inspect Tiered Marble Fountain',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Tiered Marble Fountain • Llew Courtyard',
                portrait: 'hawke',
                speakerTone: 'llew',
                body:
                  'Three gleaming tiers of carved white marble spill crystalline water into the courtyard basin.\n\n' +
                  'Brent whistles softly: "Whoa—a whole three-tier marble fountain just sitting in your front yard? Back home we\'ve got a hand-pumped well and an apple tree!"\n\n' +
                  'Hawke smirks sidelong: "Don\'t be too impressed, Branwen. Orion once tossed me headfirst into that bottom basin during axe drills—and Pem sulked for three days when he dropped a bespoke dress boot in here at age ten."\n\n' +
                  'Orion chuckles warmly: "Path, remind me to tell you that whole story once we bring Pem home."',
                actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
              return;
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Tiered Marble Fountain • Llew Courtyard',
              portrait: gameStore.isPembertonAbsent() ? 'hawke' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Three gleaming tiers of carved white marble spill crystalline water into the quiet courtyard basin.\n\n' +
                  'Hawke trails his fingers along the stone rim with a soft, aching smile: "Remember when Pem dropped his silver-buckled dress boot in here at age ten and sulked for three whole days?"\n\n' +
                  'Orion lets out a quiet, bittersweet chuckle: "Yeah... and then you fished it out for him after dark so he wouldn\'t catch a scolding from Mother. Come on—let\'s bring him back so we can tease him about it properly."'
                : 'Three gleaming tiers of carved white marble spill crystalline water into the spotless courtyard basin.\n\n' +
                  'Pemberton lifts his chin with aristocratic pride: "Grandfather imported every slab of this marble by barge from the southern quarries. At least the groundskeepers still know how to keep House Llew\'s courtyard immaculate."\n\n' +
                  'Orion chuckles bluntly: "Remember when I tossed you straight into the bottom basin during axe drills, Hawke?"\n\n' +
                  'Hawke smirks dryly: "Sure do—and I also remember Pem weeping for three days when he dropped his silver-buckled dress boot in here at age ten."\n\n' +
                  'Pemberton snaps: "That boot was bespoke calfskin, Hawke!"',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_lion_topiary',
          x: 432,
          y: 445,
          radius: 92,
          label: 'Inspect Heraldic Lion Topiary',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Heraldic Lion Topiary • Llew Emblem',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'A boxwood shrub clipped with obsessive precision stands rearing atop its limestone plinth in the silhouette of House Llew\'s heraldic lion.\n\n' +
                  'Path tilts his head admiringly: "Whoever trims your hedges has an artist\'s hand, Orion! Not a single leaf out of place."\n\n' +
                  'Orion grins, scratching the back of his neck: "Always thought it looked like it could use a proper war axe in its paws." Hawke adds dryly: "Careful, Brent—that bush used to be the only thing on the estate stiffer than Pem. We\'ll bring him back so you can compare them properly."',
                actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
              return;
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Heraldic Lion Topiary • Llew Emblem',
              portrait: gameStore.isPembertonAbsent() ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'A boxwood shrub clipped with obsessive precision stands rearing atop its limestone plinth in the silhouette of House Llew\'s heraldic lion.\n\n' +
                  'Hawke glances at the rigid topiary with a quiet sigh: "Used to joke this bush was the only thing on the estate stiffer than Pem. Doesn\'t feel nearly as funny when he isn\'t here to glare at me for saying it."\n\n' +
                  'Orion rests a heavy hand on Hawke\'s shoulder: "He\'ll glare at you plenty once we pull him out of Gray\'s stronghold."'
                : 'A boxwood shrub clipped with obsessive precision stands rearing atop its limestone plinth in the silhouette of House Llew\'s heraldic lion.\n\n' +
                  'Pemberton nods approvingly: "Discipline, bearing, and unmistakable pedigree. That lion has greeted every lord and envoy who ever rode up our drive."\n\n' +
                  'Orion squints at the leafy mane: "Always thought it looked like it could use a proper war axe in its paws."\n\n' +
                  'Hawke folds his arms with a crooked smirk: "Give it credit, Orion—it\'s the only thing on this estate that manages to stand stiffer than Pemberton."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_spiral_topiary',
          x: 948,
          y: 405,
          radius: 90,
          label: 'Inspect Manicured Spiral Topiary',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Manicured Spiral Topiary • East Lawn',
                portrait: 'hawke',
                speakerTone: 'llew',
                body:
                  'Twin corkscrew evergreen topiaries rise in mathematical symmetry from their matching limestone pedestals.\n\n' +
                  'Hawke gestures dryly at the razor-sharp spirals: "See what we grew up with, Brent? Half the shire is under a Crimson Dusk, and the groundsmen still measure every twig to the millimeter."\n\n' +
                  'Brent laughs: "Finch would love this—she\'d probably try to attach brass gears to the plinth so they spin." Hawke\'s ears go faintly pink: "...Actually, that doesn\'t sound half bad."',
                actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
              return;
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Manicured Spiral Topiary • East Lawn',
              portrait: 'hawke',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Twin corkscrew evergreen topiaries rise in mathematical symmetry from their matching limestone pedestals.\n\n' +
                  'Hawke eyes the razor-sharp edges quietly: "Mother\'s gone, Pem\'s gone, and the groundsmen still kept every twig trimmed to the millimeter. Pem would\'ve approved—he always said standards don\'t collapse just because dark hours hit."\n\n' +
                  'Orion nods slowly: "Guess he rubbed off on us more than we thought."'
                : 'Twin corkscrew evergreen topiaries rise in mathematical symmetry from their matching limestone pedestals.\n\n' +
                  'Hawke eyes the razor-sharp edges with dry amusement: "Half the manor is in uproar, Mother\'s missing, and the groundsmen still trimmed every twig on these spirals to the exact millimeter."\n\n' +
                  'Pemberton scoffs haughtily: "Standards do not collapse simply because a crisis strikes, Hawke. A noble house maintains appearances—especially in dark hours."\n\n' +
                  'Orion shrugs loyally: "Looks sharp to me, Pem."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_hedge_arch',
          x: 1126,
          y: 562,
          radius: 96,
          label: 'Inspect Formal Hedge Archway',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Formal Hedge Archway • Parterre Walk',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'A towering, razor-trimmed arch of dense boxwood bridges the eastern gravel promenade.\n\n' +
                  'Orion grins, pointing down the gravel walk: "Used to race down this path when we were boys—until Mother caught me practicing axe swings on the low branches."\n\n' +
                  'Path chuckles warmly: "You and Brent really are cut from the same cloth, Orion. Wait till you see the apple tree Brent accidentally pruned with a practice rapier back at Branwen Home!"',
                actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
              return;
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Formal Hedge Archway • Parterre Walk',
              portrait: 'orion',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'A towering, razor-trimmed arch of dense boxwood bridges the eastern gravel promenade.\n\n' +
                  'Orion looks down the quiet walk, smiling faintly through the ache: "Used to race down this gravel path when we were boys. Pem always pretended he was too dignified to run... right up until you beat him to the arch, Hawke."\n\n' +
                  'Hawke laughs softly under his breath: "Yeah. Never saw anyone sprint faster in dress boots."'
                : 'A towering, razor-trimmed arch of dense boxwood bridges the eastern gravel promenade.\n\n' +
                  'Orion grins faintly: "Used to race down this gravel path when we were boys—until Mother caught me swinging a practice axe at the hanging branches."\n\n' +
                  'Hawke smirks sidelong: "Nowadays it\'s mostly where Pemberton practices his dramatic cape turns before capital guests arrive for dinner."\n\n' +
                  'Pemberton bristles: "Poise is not vanity, Hawke! Someone in this family has to look like an heir."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_secret_cellar_passage',
          x: 205,
          y: 265,
          radius: 88,
          label: isMergedGrounds || gameStore.seenStoryBeats.has('llew_story_cellar_exit_dialogue_seen')
            ? 'Descend into the Cellar'
            : 'Inspect Exterior Cellar Exit',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Ivy-Draped Cellar Exit • Where It Started',
                portrait: 'hawke',
                speakerTone: 'llew',
                body:
                  'Thick curtains of ivy frame the narrow stone stair leading back down into the estate\'s cellar vaults.\n\n' +
                  'Brent grins, peering down the steps: "Hah—hard to believe it all started right down there, picking locks together to break out of your own basement."\n\n' +
                  'Hawke smirks: "And if word of us getting locked in our own cellar ever reaches the capital guilds, Branwen, I\'m blaming you." Orion laughs: "Want to take a quick look down there, or stick to the sunlight?"',
                actions: [
                  {
                    label: 'Descend Back into the Cellar',
                    onClick: () => {
                      gameEvents.emit('ui:close-dialogue');
                      this.transitionToRoom('cellar_cells', { x: 1035, y: 635 }, 'left', {
                        freeExploreCellar: true,
                      });
                    },
                  },
                  { label: 'Stay on the Grounds', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
              return;
            }
            if (gameStore.seenStoryBeats.has('llew_story_cellar_exit_dialogue_seen')) {
              this.transitionToRoom('cellar_cells', { x: 1035, y: 635 }, 'left', {
                freeExploreCellar: true,
              });
              return;
            }
            gameStore.seenStoryBeats.add('llew_story_cellar_exit_dialogue_seen');
            void gameStore.saveNow();
            const exitInter = this.interactives.find((i) => i.id === 'grounds_secret_cellar_passage');
            if (exitInter) exitInter.label = 'Descend into the Cellar';
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Ivy-Draped Cellar Exit • Service Stair',
              portrait: 'hawke',
              speakerTone: 'llew',
              body: gameStore.isPembertonAbsent()
                ? 'Thick curtains of ivy frame the narrow stone stair leading back down into the estate\'s subterranean cellar vaults.\n\n' +
                  'Hawke touches the stone archway quietly: "Feels like a lifetime ago we crawled out of here together, all three of us swearing we\'d make Gray pay."\n\n' +
                  'Orion tightens his grip on his axe: "That oath still stands, Hawke. We\'re going to finish it for Pem."'
                : 'Thick curtains of ivy frame the narrow stone stair leading back down into the Llew estate\'s subterranean cellar vaults.\n\n' +
                  'Hawke brushes a stray leaf off his coat sleeve with a wry smirk: "Never thought Father\'s old servant exit would be how we escaped our own house. If word of us getting locked in our own cellar ever reaches the capital guilds, we\'ll never live it down."\n\n' +
                  'Pemberton\'s eyes flash with icy fury: "Not a soul will speak of it—and Lord Greaves will pay tenfold for every second we spent behind those bars."\n\n' +
                  'Orion cracks his knuckles: "Point me at him next time, Pem. I won\'t miss."',
              actions: [
                {
                  label: 'Descend Back into the Cellar',
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('cellar_cells', { x: 1035, y: 635 }, 'left', {
                      freeExploreCellar: true,
                    });
                  },
                },
                { label: 'Stay on the Grounds', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_crest_gate',
          x: 425,
          y: 650,
          radius: 108,
          label: isMergedGrounds ? 'Exit Through the Wrought-Iron Crest Gate' : 'Wrought-Iron Crest Gate',
          onInteract: () => {
            audioManager.playSfx('click');
            if (isMergedGrounds) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Wrought-Iron Crest Gate • House Llew',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'The tall wrought-iron double gates bearing the crest of House Llew stand open onto the East Cobblestone Road, where all four horses wait saddled and ready.\n\n' +
                  'Orion glances back once at the manor windows before nodding to Brent and Path: "Glad you two got to see the place properly. Ready to ride back out onto the Southern Road?"\n\n' +
                  'Hawke adjusts his cloak with a steady smirk: "Whenever you give the word, Branwen—we\'ve got a stronghold waiting for us."',
                actions: [
                  {
                    label: 'Ride Out to the Southern Road',
                    primary: true,
                    onClick: () => {
                      gameEvents.emit('ui:close-dialogue');
                      this.returnToEastRoad();
                    },
                  },
                  { label: 'Remain on the Grounds', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
              return;
            }
            const exitUnlocked =
              gameStore.seenStoryBeats.has('llew_story_estate_exit_unlocked') ||
              gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear');
            if (!exitUnlocked) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Wrought-Iron Crest Gate • House Llew',
                portrait: 'pemberton',
                speakerTone: 'llew',
                body:
                  'Tall wrought-iron double gates bearing the crest of House Llew rise between the carved limestone pillars.\n\n' +
                  'Pemberton stops just short of the threshold and glances back toward the manor: "Not yet. We still have business inside the estate before we ride out onto the roads."',
                actions: [
                  { label: 'Remain on the Grounds', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
              return;
            }
            if (gameStore.isPembertonAbsent()) {
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Wrought-Iron Crest Gate • House Llew',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Tall wrought-iron double gates bearing the crest of House Llew stand open onto the East Cobblestone Road. Beyond the limestone pillars, Ironwood and Cinder wait saddled and restless, the space beside them painfully empty.\n\n' +
                  'Orion rests a heavy hand on the iron gatepost, glancing back once at the quiet manor: "We won\'t stay long, Hawke. Just what we need, then we ride back out and find Pem and Mother."\n\n' +
                  'Hawke nods quietly beside him: "Whenever you\'re ready to head back onto the road."',
                actions: [
                  {
                    label: 'Ride Out to the East Cobblestone Road',
                    primary: true,
                    onClick: () => {
                      gameEvents.emit('ui:close-dialogue');
                      this.returnToEastRoad();
                    },
                  },
                  { label: 'Remain on the Grounds', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
              } as DialoguePayload);
              return;
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Wrought-Iron Crest Gate • House Llew',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'Tall wrought-iron double gates bearing the crest of House Llew stand swung wide onto the East Cobblestone Road. Just beyond the pillars, Sovereign, Ironwood, and Cinder wait saddled and eager for the road.\n\n' +
                'Pemberton rests a gloved hand on his twin hilts: "No more waiting on dispatches. We ride straight for the harbor town and speak to my contact directly—then we bring Mother home."\n\n' +
                'Orion nods firmly: "Whenever you give the word, Pem, we\'re right behind you."',
              actions: [
                {
                  label: 'Ride Out to the East Cobblestone Road',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.returnToEastRoad();
                  },
                },
                { label: 'Remain on the Grounds', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
          },
        }
      );

      // Story Quest marker above the Wrought-Iron Crest Gate once morning breaks and before they head out
      const showGateQuestMarker =
        (gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear') ||
          gameStore.seenStoryBeats.has('llew_story_estate_exit_unlocked')) &&
        !gameStore.seenStoryBeats.has('llew_story_on_southern_road');
      if (showGateQuestMarker) {
        this.gateQuestBadge = this.add
          .text(425, 578, '★ House & Honor', {
            fontFamily: "'MedievalSharp', Georgia, serif",
            fontSize: '13px',
            color: '#fff6d8',
            backgroundColor: 'rgba(130, 74, 20, 0.92)',
            padding: { x: 8, y: 3 },
            stroke: '#331c0a',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(4400);
        this.tweens.add({
          targets: this.gateQuestBadge,
          y: 571,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    } else {
      this.interactives.push(
        {
          id: 'grounds_manor_doors',
          x: 855,
          y: 268,
          radius: 105,
          label: 'Enter the Grand Manor Hall',
          onInteract: () => this.transitionToRoom('hall', { x: 688, y: 635 }, 'up'),
        },
        {
          id: 'grounds_marble_fountain',
          x: 676,
          y: 422,
          radius: 158,
          label: 'Inspect Tiered Marble Fountain',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Tiered Marble Fountain',
              portrait: 'duo',
              speakerTone: 'path',
              body:
                'Three gleaming tiers of carved white marble spill crystalline water into a wide, spotless basin—not a single fallen leaf dares float on its surface.\n\n' +
                'Path peers at his reflection in the ripples and chuckles: "Three whole tiers of imported marble just to splash water in circles. If we tossed a copper coin in here for luck, I bet a gardener would fish it out with silver tongs before it even hit the bottom."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_lion_topiary',
          x: 432,
          y: 445,
          radius: 92,
          label: 'Inspect Heraldic Lion Topiary',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Heraldic Lion Topiary',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Perched atop a carved limestone plinth stands a boxwood shrub clipped with obsessive precision into the silhouette of a rearing heraldic lion, its leafy mane trimmed to the millimeter.\n\n' +
                'The swordsman folds his arms and smirks: "Nothing says old aristocracy quite like hiring someone to shear a bush into a snarling beast so guests feel properly judged on the walk up to the door."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_spiral_topiary',
          x: 948,
          y: 405,
          radius: 90,
          label: 'Inspect Manicured Spiral Topiary',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Manicured Spiral Topiary',
              portrait: 'path',
              speakerTone: 'path',
              body:
                'A twin pair of corkscrew evergreen topiaries rise from identical stone pedestals on the trimmed emerald lawns, every twist mathematically symmetrical.\n\n' +
                'Path whistles softly: "Look at those edges—you could shave with that hedge line. I swear the estate staff must measure every twig with a brass ruler at dawn."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_hedge_arch',
          x: 1126,
          y: 562,
          radius: 96,
          label: 'Inspect Formal Hedge Archway',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Formal Hedge Archway',
              portrait: 'duo',
              speakerTone: 'brent',
              body:
                'A towering, razor-trimmed arch of dense boxwood bridges the eastern gravel promenade, framing the manicured parterre gardens beyond with theatrical grandeur.\n\n' +
                '"A whole leafy archway just to walk ten paces down a gravel path," the swordsman mutters dryly. Path grins: "Hey, if you own half the shire, you might as well make every stroll feel like a royal coronation."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_secret_cellar_passage',
          x: 205,
          y: 265,
          radius: 88,
          label: secretFound ? 'Descend Secret Passage to Cellar' : 'Inspect Concealed Ivy Archway',
          onInteract: () => {
            audioManager.playSfx('click');
            const alreadyFound = gameStore.discoveredSites.has('estate_secret_cellar_found');
            if (!alreadyFound) {
              gameStore.discoveredSites.add('estate_secret_cellar_found');
              void gameStore.saveNow();
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Concealed Ivy Archway • Secret Passage',
              portrait: 'duo',
              speakerTone: 'brent',
              body: alreadyFound
                ? 'Parting the trailing ivy behind the tall perimeter hedges reveals the narrow stone staircase descending straight into the estate\'s subterranean cellar vaults.\n\n' +
                  'Cool, torchlit stone air drifts upward from the quiet chambers below.'
                : 'Tucked discreetly behind the towering manicured boxwood hedges, thick curtains of ivy half-conceal an old arched stone doorway with worn steps winding underground.\n\n' +
                  'Path peeks down the shadowy stair and whispers: "Well, well—a hidden service passage straight beneath the estate! Nobody up at the main hall will even know we slipped down there to look around."',
              actions: [
                {
                  label: 'Descend into the Underground Cellar',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('cellar_cells', { x: 1035, y: 635 }, 'left', {
                      freeExploreCellar: true,
                    });
                  },
                },
                {
                  label: 'Stay on the Grounds',
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
          },
        },
        {
          id: 'grounds_crest_gate',
          x: 425,
          y: 650,
          radius: 108,
          label: 'Wrought-Iron Crest Gate',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Wrought-Iron Crest Gate',
              portrait: 'duo',
              speakerTone: 'neutral',
              body:
                'Tall wrought-iron double gates forged with ornate scrollwork stand swung wide between carved limestone pillars topped with stone finials. Beyond the balustrade, the formal gravel drive joins the cobblestone road leading west.',
              actions: [
                {
                  label: 'Return to the East Cobblestone Road',
                  primary: true,
                  onClick: () => {
                    gameEvents.emit('ui:close-dialogue');
                    this.returnToEastRoad();
                  },
                },
                {
                  label: 'Inspect the Ornate Gatework',
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Wrought-Iron Crest Gate',
                      portrait: 'path',
                      speakerTone: 'path',
                      body:
                        'Path taps one of the polished iron scrolls and rolls his eyes with a grin.\n\n' +
                        '"Stone pineapples on the pillars, iron curls polished black as a raven\'s wing, and a balustrade long enough to fence a whole pasture. Honestly, I\'m half-surprised they didn\'t lay velvet carpet over the gravel."',
                      actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                    } as DialoguePayload);
                  },
                },
                {
                  label: 'Remain on the Grounds',
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
          },
        }
      );
    }

    // Persistent, yapping aristocratic estate lapdog ("Duchess") who thinks she's a giant guard hound
    // During Crimson Dusk, Duchess shelters safely indoors in the Main Hall instead of pacing the yard!
    if (!gameStore.crimsonDuskActive) {
      const dogStartX = 565;
      const dogStartY = 532;
      this.lapdogShadow = this.add
        .image(dogStartX, dogStartY - 1, 'ground_shadow')
        .setScale(0.38, 0.28)
        .setAlpha(0.34)
        .setDepth(dogStartY - 1);
      const dogTex = this.textures.exists('npc_estate_lapdog') ? 'npc_estate_lapdog' : 'soft_glow';
      this.lapdogSprite = this.add
        .sprite(dogStartX, dogStartY, dogTex)
        .setOrigin(0.5, 1)
        .setScale(0.17)
        .setDepth(dogStartY);
      this.lapdogInteractive = {
        id: 'grounds_estate_lapdog',
        x: dogStartX,
        y: dogStartY,
        radius: 74,
        label: isLlewStory ? 'Greet Duchess (Lady Llew\'s Lapdog)' : 'Address Duchess the Estate Lapdog',
        onInteract: () => this.openLapdogDialogue(),
      };
      this.interactives.push(this.lapdogInteractive);
    }

    return { x: 435, y: 625 };
  }

  private triggerLapdogYapBubble(excited = false): void {
    if (!this.lapdogSprite || !this.lapdogSprite.active) return;
    audioManager.playLapdogYap(excited);
    const lines = excited
      ? ['YIP! YAP! YAP!', 'ARF! ARF! YAP!', 'YAP-YAP-YAP!!']
      : ['YAP!', 'YIP-YAP!', 'ARF!', 'YIP!'];
    const line = lines[Math.floor(Math.random() * lines.length)];
    const txt = this.add
      .text(this.lapdogSprite.x, this.lapdogSprite.y - 46, line, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: excited ? '15px' : '13px',
        fontStyle: 'bold',
        color: '#fff6e0',
        backgroundColor: 'rgba(116, 26, 30, 0.92)',
        padding: { x: 7, y: 3 },
        stroke: '#220b0d',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(4450);
    // Tiny indignant hop
    this.tweens.add({
      targets: this.lapdogSprite,
      y: this.lapdogSprite.y - (excited ? 10 : 6),
      duration: 95,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: txt,
      y: txt.y - 22,
      alpha: 0,
      duration: 1150,
      ease: 'Sine.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private openLapdogDialogue(): void {
    this.triggerLapdogYapBubble(true);
    if (!gameStore.isLlewPartyActive() && gameStore.isMergedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Duchess • Lady Llew\'s Prized Lapdog',
        portrait: 'estate_lapdog',
        speakerTone: 'llew',
        body:
          'Lady Llew\'s snow-white lapdog trots eagerly down the marble steps—stopping dead to puff out her fluffy chest and unleash a fierce "YIP! YAP!" at Brent\'s red coat before immediately melting into ecstatic wiggles at Orion\'s boots.\n\n' +
          'Orion drops to one knee with a beaming grin, pulling a marrow biscuit from his belt pouch: "Easy there, Duchess—these are friends! Brent, Path, meet the true ruler of House Llew."\n\n' +
          'Path kneels gently to offer the back of his hand, and Duchess sniffs it carefully before giving his knuckles a tiny, regal lick. Hawke smirks: "Congratulations, Path—she likes you better than she ever liked Pem."',
        actions: [
          {
            label: 'Orion & Path: Give Duchess a Marrow Biscuit',
            primary: true,
            onClick: () => {
              this.triggerLapdogYapBubble(false);
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Duchess • Approving of the Guests',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Duchess crunches the biscuit happily, her tiny gold bell jingling as she lets both Orion and Path scratch behind her ears—even allowing Brent one dignified pat on the head.\n\n' +
                  'Orion smiles softly: "Hold down the fort for us, girl. We\'ve got good backup now—we\'re bringing Mother and Pem home."',
                actions: [{ label: 'Rise & Carry On', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
          { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      if (gameStore.isPembertonAbsent()) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Duchess • Lady Llew\'s Prized Lapdog',
          portrait: 'estate_lapdog',
          speakerTone: 'llew',
          body:
            'Lady Llew\'s snow-white lapdog trots eagerly down the marble steps to meet Orion and Hawke, her tiny gold bell jingling softly across the quiet gravel. She sniffs around their boots, glancing back toward the open gate as if expecting a third pair of footsteps—then lets out a soft, quizzical "Yip?" and presses up against Orion\'s shin.\n\n' +
            'Hawke gives a faint, wry smile: "She\'s even noticing the quiet without Pem here to yell at her."',
          actions: [
            {
              label: 'Orion: Pet Duchess & Give Puppy Treats',
              primary: true,
              onClick: () => {
                this.triggerLapdogYapBubble(false);
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Orion & Duchess • Best of Friends',
                  portrait: 'orion',
                  speakerTone: 'llew',
                  body:
                    'Orion drops straight to one knee with a gentle grin, unfastening the little waxed-paper pouch he always keeps tucked in his belt, and holds out a crunchy marrow biscuit.\n\n' +
                    '"Hey there, Duchess! Who\'s a good little guard hound, huh? Yeah, you are!"\n\n' +
                    'Duchess lets out a delighted little "Yip!", crunches the puppy treat happily, and leans all three pounds of combed white fluff into Orion\'s massive calloused hand for ear scratches—her tiny gold bell jingling blissfully.\n\n' +
                    'Orion scratches behind Duchess\'s ears quietly: "Hold down the fort for us, girl. We\'re going to bring Mother and Pem home."',
                  actions: [{ label: 'Rise & Carry On', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
            {
              label: 'Leave Her to Guard Mother\'s Steps',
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
        speaker: 'Duchess • Lady Llew\'s Prized Lapdog',
        portrait: 'estate_lapdog',
        speakerTone: 'llew',
        body:
          'The moment she spots Pemberton stepping onto the gravel, Lady Llew\'s snow-white lapdog plants her tiny paws, flattens her ears, and unleashes a furious torrent of high-pitched yapping straight at his spotless boots.\n\n' +
          '"YIP! YAP! YAP!!"\n\n' +
          'Pemberton recoils a crisp step back in aristocratic disgust: "Back off, you wretched Mutt! Keep those muddy paws and that shedding coat away from my cuffs!"\n\n' +
          'The instant Orion steps forward, however, Duchess\'s glare melts completely—her whole fluffy body wiggles with ecstatic joy as she hops up toward his knee. Hawke grins dryly: "She\'s Mother\'s dog through and through, Pem—and she still has better taste than half the noble council."',
        actions: [
          {
            label: 'Orion: Pet Duchess & Give Puppy Treats',
            primary: true,
            onClick: () => {
              this.triggerLapdogYapBubble(false);
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Orion & Duchess • Best of Friends',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Orion drops straight to one knee with a huge grin, unfastening the little waxed-paper pouch he always keeps tucked in his belt, and holds out a crunchy marrow biscuit.\n\n' +
                  '"Hey there, Duchess! Who\'s a good little guard hound, huh? Yeah, you are!"\n\n' +
                  'Duchess lets out a delighted little "Yip!", crunches the puppy treat happily, and leans all three pounds of combed white fluff into Orion\'s massive calloused hand for ear scratches—her tiny gold bell jingling blissfully.\n\n' +
                  'Pemberton pinches the bridge of his nose: "Honestly, Orion—you carry dog biscuits beside your whetstone for that insufferable Mutt?"\n\n' +
                  'Orion scratches behind Duchess\'s ears without an ounce of shame: "Course I do, Pem. Somebody\'s gotta look out for Mother\'s girl while we bring her home."',
                actions: [{ label: 'Rise & Carry On', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
          {
            label: 'Pemberton: "Silence, Mutt! Back to the Steps!"',
            onClick: () => {
              this.triggerLapdogYapBubble(true);
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Duchess • Sworn Rival of Pemberton',
                portrait: 'estate_lapdog',
                speakerTone: 'llew',
                body:
                  'Pemberton flicks a gloved hand imperiously toward the portico: "Enough racket, Mutt! Go wait on Mother\'s cushions where you belong!"\n\n' +
                  'Duchess narrows her eyes into a look of pure, personal vendetta, stamps both dainty front paws, and lunges forward to snap viciously at Pemberton\'s immaculate silver boot-buckle.\n\n' +
                  '"YAP-YAP-YAP!! ARF!!"\n\n' +
                  'Pemberton leaps backward with a horrified gasp while Hawke bursts out laughing: "Ten years under the same roof and you still haven\'t learned not to pick a fight with Mother\'s dog, Pem."',
                actions: [{ label: 'Retreat with Dignity', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
          {
            label: 'Leave Her to Guard Mother\'s Steps',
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
      speaker: 'Duchess • Self-Appointed Estate Guardian',
      portrait: 'estate_lapdog',
      speakerTone: 'neutral',
      body:
        'A tiny, impeccably brushed snow-white lapdog—barely the size of a loaf of bread and wearing a crisp crimson velvet ribbon with a gold bell—plants her dainty paws squarely on the gravel and glares up with sheer aristocratic outrage.\n\n' +
        '"YIP! YAP! YAP!"\n\n' +
        'She puffs out her fluffy chest as though she were a hundred-pound wolfhound patrolling castle ramparts, clearly convinced every hedge, pebble, and fountain on the estate belongs to her personally.',
      actions: [
        {
          label: 'Try to Shoo Her Away',
          primary: true,
          onClick: () => {
            this.triggerLapdogYapBubble(true);
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Duchess • Deeply Offended',
              portrait: 'estate_lapdog',
              speakerTone: 'neutral',
              body:
                'Path waves a hand gently to shoo the tiny fluffball back toward the marble steps. Duchess narrows her eyes into a furious noble squint, stamps both front paws, and unleashes a volley of ear-splitting squeaks.\n\n' +
                '"YIP-YAP-YAP!! ARF!!"\n\n' +
                'Path bursts out laughing: "Careful—she\'s got the ego of a dragon packed into three pounds of combed wool. I think trying to shoo her just promoted us to her personal trespassers list."',
              actions: [{ label: 'Back Away Respectfully', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          label: 'Offer a Formal Noble Bow',
          onClick: () => {
            audioManager.playLapdogYap(false);
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Duchess • Mildly Appeased',
              portrait: 'estate_lapdog',
              speakerTone: 'neutral',
              body:
                'Path sweeps into an exaggerated, courtly bow. Duchess tilts her nose even higher, lets out a single haughty "Yip!" of royal acknowledgment, and prances in a tight smug circle—her tiny gold bell jingling imperiously.\n\n' +
                '"See?" Path whispers with a grin. "Treat her like the lady of the manor and she only threatens our ankles half as fiercely."',
              actions: [{ label: 'Carry On', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          label: 'Leave Her to Her Patrol',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  // ───────────────────────── ROOM 2: DRAWING ROOM ─────────────────────────
  // ───────────────────────── GROUND FLOOR WEST WING: ORNATE WEST HALLWAY ─────────────────────────
  private buildWestHallway(): { x: number; y: number } {
    const isLlew = gameStore.isLlewPartyActive();
    // Slanted grand corridor floor matching interior_llew_west_hallway.png
    this.walkablePolygon = [
      { x: 110, y: 420 },
      { x: 325, y: 280 },
      { x: 540, y: 350 },
      { x: 960, y: 500 },
      { x: 1280, y: 610 },
      { x: 1295, y: 695 },
      { x: 1120, y: 745 },
      { x: 860, y: 675 },
      { x: 430, y: 530 },
      { x: 125, y: 455 },
    ];

    // Wall sconce candle glows along the mahogany corridor
    this.addCandleGlow(50, 290, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(265, 178, 0xffcc70, 0.8, 0.32);
    this.addCandleGlow(388, 165, 0xffcc70, 0.8, 0.32);
    this.addCandleGlow(548, 222, 0xffcc70, 0.85, 0.32);
    this.addCandleGlow(848, 322, 0xffcc70, 0.85, 0.32);
    this.addCandleGlow(1002, 376, 0xffcc70, 0.85, 0.32);
    this.addCandleGlow(1148, 428, 0xffcc70, 0.85, 0.32);

    this.interactives.push(
      {
        id: 'west_hall_to_ballroom',
        x: 185,
        y: 385,
        radius: 95,
        label: 'Enter The Grand Ballroom',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('ballroom', { x: 1140, y: 515 }, 'left');
        },
      },
      {
        id: 'west_hall_to_library',
        x: 475,
        y: 345,
        radius: 86,
        label: 'Enter Ornate Plush Library',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('plush_library', { x: 560, y: 610 }, 'up');
        },
      },
      {
        id: 'west_hall_to_dining',
        x: 925,
        y: 495,
        radius: 88,
        label: 'Enter Formal Dining Hall',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('dining_hall', { x: 688, y: 625 }, 'up');
        },
      },
      {
        id: 'west_hall_to_main_hall',
        x: 1225,
        y: 625,
        radius: 102,
        label: 'Return to Main Hall',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('hall', { x: 315, y: 535 }, 'right');
        },
      },
      {
        id: 'west_hall_portraits',
        x: 695,
        y: 420,
        radius: 96,
        label: 'Inspect Ancestral Portrait Gallery',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Ancestral Portrait Gallery • House Llew',
            portrait: isLlew ? (pemAbsent ? 'orion' : 'pemberton') : 'duo',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? pemAbsent
                ? 'Gold-framed oil portraits of stern House Llew forebears line the mahogany wainscoting above the crimson runner.\n\n' +
                  'Orion pauses before the sternest portrait, his voice low: "Pem used to stand right here and square his shoulders like he was trying to measure up to every last one of \'em. He never realized he already had more spine than the whole wall put together."\n\n' +
                  'Hawke looks down the quiet corridor: "He\'ll be back under this roof where he belongs."'
                : 'Gold-framed oil portraits of stern House Llew forebears line the mahogany wainscoting above the crimson runner.\n\n' +
                  'Pemberton pauses before the sternest portrait, squaring his shoulders: "Every generation of House Llew answered the crown with steel and discipline. They didn\'t hesitate when duty called, and neither will we."\n\n' +
                  'Orion grunts loyally: "You\'ve got more spine than half of \'em painted up there, Pem."\n\n' +
                  'Hawke glances sideways at the gilt frames with a dry smirk: "Good thing nobody painted me up there—I\'d only ruin the symmetry." '
              : 'Gilded oil portraits of stern House Llew ancestors look down with immaculate posture along the crimson-carpeted corridor, every ruff and silver hilt painted in exacting detail.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 1150, y: 575 };
  }

  // ───────────────────────── GROUND FLOOR WEST WING: THE GRAND BALLROOM ─────────────────────────
  private buildBallroom(): { x: number; y: number } {
    const isLlew = gameStore.isLlewPartyActive();
    // Vast gleaming herringbone parquet floor matching interior_llew_ballroom.png
    this.walkablePolygon = [
      { x: 325, y: 360 },
      { x: 430, y: 312 },
      { x: 1015, y: 312 },
      { x: 1110, y: 395 },
      { x: 1225, y: 525 },
      { x: 1280, y: 695 },
      { x: 1165, y: 745 },
      { x: 185, y: 745 },
      { x: 95, y: 695 },
      { x: 195, y: 515 },
    ];

    // Warm chandelier & sunlit arched window glows
    this.addCandleGlow(495, 130, 0xffd584, 2.0, 0.34);
    this.addCandleGlow(905, 130, 0xffd584, 2.0, 0.34);
    this.addCandleGlow(688, 220, 0xffe8b2, 2.6, 0.22);

    this.interactives.push(
      {
        id: 'ballroom_to_west_hall',
        x: 1205,
        y: 510,
        radius: 105,
        label: 'Return to Ornate West Hallway',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('west_hallway', { x: 245, y: 410 }, 'right');
        },
      },
      {
        id: 'ballroom_harp_alcove',
        x: 335,
        y: 355,
        radius: 96,
        label: 'Inspect Musicians\' Alcove & Golden Harp',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Musicians\' Alcove • The Grand Ballroom',
            portrait: isLlew ? 'hawke' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body: isLlew
              ? pemAbsent
                ? 'A tall golden concert harp and carved music stand rest silently beneath burgundy velvet drapes.\n\n' +
                  'Hawke leans against the alcove trim, his voice soft: "Remember winter galas when I\'d hide behind these curtains and you\'d sneak me venison while Pem charmed half the capital\'s councilors out on the floor?"\n\n' +
                  'Orion nods with a quiet ache: "He always took the brunt of the court politics so we wouldn\'t have to. Never thanked him enough for that."'
                : 'A tall golden concert harp and carved music stand rest silently beneath burgundy velvet drapes.\n\n' +
                  'Hawke leans against the alcove trim with a quiet, distant smirk: "Used to slip behind these curtains whenever Mother threw winter galas—best vantage point in the house to avoid noble small talk."\n\n' +
                  'Orion chuckles warmly: "And I\'d sneak you a plate of roast venison behind the harp while Pem charmed half the capital\'s lords out on the parquet."\n\n' +
                  'Pemberton raises his chin, a faint proud smile tugging his mouth: "Someone had to keep the capital\'s councilors impressed—though I wouldn\'t trade either of you for a ballroom full of flatterers."'
              : 'A gilded concert harp rests on the raised musicians\' dais, its strings catching shafts of amber sunlight from the towering ballroom windows.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'ballroom_parquet_floor',
        x: 688,
        y: 510,
        radius: 112,
        label: 'Inspect Herringbone Parquet & Chandeliers',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'The Grand Ballroom • House Llew',
            portrait: isLlew ? (pemAbsent ? 'orion' : 'pemberton') : 'duo',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? pemAbsent
                ? 'Golden afternoon sunlight spills across the vast, hollow herringbone parquet floor beneath twin crystal chandeliers.\n\n' +
                  'Orion looks out across the empty hall: "I promised Pem we\'d see these chandeliers lit for a proper feast again once Mother was home. Guess we\'re throwing an even bigger one now—when we bring both of \'em back."'
                : 'Golden afternoon sunlight spills across the vast herringbone parquet floor beneath twin crystal chandeliers.\n\n' +
                  'Pemberton gazes across the gleaming hall: "When Father was alive, a hundred noble banners danced beneath these chandeliers. Lately Mother has kept the doors shut... until we bring her home, this room stays quiet."\n\n' +
                  'Orion claps a solid hand onto Pemberton\'s shoulder: "We\'ll see those chandeliers lit for a proper feast again, Pem. Count on it."'
              : 'Twin crystal chandeliers gleam above an expanse of polished golden parquet wide enough to host an entire royal court.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'ballroom_arched_windows',
        x: 688,
        y: 318,
        radius: 105,
        label: 'Look Through the Tall Arched Windows',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Tall Arched Windows • Sunlit Gardens',
            portrait: isLlew ? 'orion' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body: isLlew
              ? pemAbsent
                ? 'Through the tall leaded glass, the rolling green hills of the Llew estate stretch toward the distant southern road.\n\n' +
                  'Orion squints out toward the horizon: "Whole shire looks peaceful from up here. Hard to believe Gray\'s got both Mother and Pem locked behind a barrier somewhere down on that coast."\n\n' +
                  'Hawke rests a hand on his greatsword hilt: "We\'ll find that stronghold, Orion. Just keep moving."'
                : 'Through the tall leaded glass, the rolling green hills of the Llew estate stretch toward the distant capital road.\n\n' +
                  'Orion squints out toward the horizon: "Whole shire looks peaceful from up here. Hard to believe there\'s a sorcerer out there holding Mother."\n\n' +
                  'Hawke rests a hand on his broadsword hilt: "Won\'t stay hidden for long once Pem pulls his contacts together."'
              : 'Warm sunlight floods through the arched mullioned panes, illuminating motes of golden dust floating above the ballroom floor.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 1140, y: 515 };
  }

  // ───────────────────────── GROUND FLOOR WEST WING: ORNATE PLUSH LIBRARY ─────────────────────────
  private buildPlushLibrary(): { x: number; y: number } {
    const isLlew = gameStore.isLlewPartyActive();
    // Isometric library floorboards & Persian rug matching interior_llew_library.png
    this.walkablePolygon = [
      { x: 255, y: 505 },
      { x: 675, y: 265 },
      { x: 1055, y: 395 },
      { x: 865, y: 725 },
      { x: 625, y: 695 },
      { x: 455, y: 615 },
    ];
    // Central velvet reading chairs and candlelit globe table (doorframe fade-out handles doorway overlap)
    this.blockers.push(
      { x: 560, y: 405, w: 175, h: 120 },
      { x: 755, y: 445, w: 130, h: 105 }
    );

    // Hearth firelight & reading-table candle glows
    this.addCandleGlow(862, 295, 0xff9f45, 1.45, 0.42);
    this.addCandleGlow(665, 435, 0xffd27a, 0.95, 0.34);

    // Nanny Beatrice — beloved older nanny who raised the Llew brothers and loves them dearly
    // Hidden during the post-bath brothers-only pacing scene; present during normal free-roam exploration
    if (!this.libraryPacingIntro) {
      const nannyX = 815;
      const nannyY = 398;
      if (this.textures.exists('npc_nanny_beatrice')) {
        this.add.image(nannyX, nannyY - 2, 'ground_shadow').setScale(0.76, 0.56).setDepth(nannyY - 1);
        this.add
          .image(nannyX, nannyY, 'npc_nanny_beatrice')
          .setOrigin(0.5, 1)
          .setScale(0.46)
          .setDepth(nannyY);
      }
      this.blockers.push({ x: nannyX - 24, y: nannyY - 22, w: 48, h: 32 });

      this.interactives.push({
        id: 'library_nanny_beatrice',
        x: nannyX,
        y: nannyY + 14,
        radius: 96,
        label: 'Speak with Nanny Beatrice',
        onInteract: () => {
          if (gameStore.isRedStoryActive()) {
            audioManager.playNannyBeatriceGreeting();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Nanny Beatrice • Glad Tidings',
              portrait: 'nanny_beatrice',
              speakerTone: 'llew',
              body:
                'Nanny Beatrice presses both hands to her heart the moment Brent, Path, and Nick step into the library.\n\n' +
                '"Oh, thank the heavens! Tell me true—is it really over? Have you seen my boys?"\n\n' +
                'Path smiles gently: "The Llew brothers are all back together, Nanny Beatrice—Pemberton, Orion, Hawke, and Lady Elenora are all safe and watching out for one another."\n\n' +
                'Tears of pure relief brim in Nanny Beatrice’s eyes: "Bless every single one of you! Knowing those three are side by side again lifts fifty years off this old heart."',
              actions: [{ label: '"They’re safe, Nanny."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          audioManager.playNannyBeatriceGreeting();
          if (!isLlew && gameStore.isMergedStoryActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Nanny Beatrice • New Friends for the Boys',
              portrait: 'nanny_beatrice',
              speakerTone: 'llew',
              body:
                'Nanny Beatrice sets her knitting aside with a gasp of tearful relief when Orion and Hawke stride into the library—with Brent Branwen and Path Dunning walking right beside them.\n\n' +
                '"Oh, bless my stars! So *these* are the two young men who broke out of the cellar with my boys and rode all the way to the coast to stand beside them! Come closer, dears—let an old woman get a proper look at you!"\n\n' +
                'Path smiles warmly, bowing over his oak staff: "It\'s an honor, Nanny Beatrice. Orion and Hawke have told us how well you\'ve looked after House Llew." Brent grins: "Though Orion still won\'t admit who taught him to bake Duchess\'s marrow biscuits."\n\n' +
                'Orion turns bright red as Nanny Beatrice chuckles fondly: "Oh, he learned that right at my kitchen table! Promise me you four will look after one another—and bring my Lady Elenora and Master Pemberton home safe."',
              actions: [{ label: '"We promise, Nanny Beatrice."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (isLlew && gameStore.isPembertonAbsent()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Nanny Beatrice • A Hollow Library',
              portrait: 'nanny_beatrice',
              speakerTone: 'llew',
              body:
                'Nanny Beatrice\'s knitting slips straight into her lap the instant she sees only Orion and Hawke standing beside the library door. Her gentle face goes pale as her eyes dart to the empty space between them.\n\n' +
                '"Orion... Hawke... where is Pemberton? Oh, my sweet boys—your eyes... tell Nanny what happened to your brother."',
              actions: [
                {
                  label: 'Confide in Nanny Beatrice',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Orion, Hawke & Nanny Beatrice • Mourning Pemberton',
                      portrait: 'nanny_beatrice',
                      speakerTone: 'llew',
                      body:
                        'Orion drops to one knee beside her chair, his broad shoulders trembling: "Gray took him, Nanny... right in front of us. Pem was always the one who knew what to do—the one who held us together. Without him here, I don\'t even know if I\'m leading us right..."\n\n' +
                        'Hawke leans against the oak bookshelf, his voice quiet and hollow: "Every room in this house feels wrong without him lecturing us about our posture or waving those twin rapiers around. We\'re going to get him back—and Mother too—I just... I wish I knew how."\n\n' +
                        'Nanny Beatrice reaches out with trembling, warm hands to pull both of them close: "Oh, my brave, dear boys... Pemberton carried the eldest\'s crown, yes—but he was never the only strength in House Llew. You have your brother\'s fire, Hawke, and your brother\'s heart, Orion. Grieve for a moment if you must, then go bring my boy home."',
                      actions: [{ label: '"We\'ll bring Pem home, Nanny."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                    } as DialoguePayload);
                  },
                },
              ],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Nanny Beatrice • Ornate Plush Library',
            portrait: 'nanny_beatrice',
            speakerTone: 'llew',
            body: isLlew
              ? 'Nanny Beatrice lowers her knitting needles at once, her warm crinkled eyes filling with relief as she hurries over to clasp Pemberton\'s sleeve, pat Orion\'s cheek, and smooth Hawke\'s collar.\n\n' +
                '"Oh, my dear boys! Come here and let me look at you! When the Steward told me that dreadful sorcerer locked you in the cellar, my heart nearly stopped. Are you bruised? Have you eaten? Don\'t you dare tell me \'we\'re fine,\' Pemberton Llew—I changed your bandages when you were six and I know that tired look in your eyes!"'
              : 'An elderly woman with silver hair pinned in a soft bun and warm spectacles smiles gently from beside the library hearth.\n\n' +
                '"Good day, dears! Mind you stay warm by the fire—I\'ve been keeping the library tidy while the boys are out on their travels."',
            actions: isLlew
              ? [
                  {
                    label: '"We\'re alright, Nanny—just glad you\'re safe."',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'The Llew Brothers & Nanny Beatrice',
                        portrait: 'nanny_beatrice',
                        speakerTone: 'llew',
                        body:
                          'Even Pemberton\'s haughty armor melts completely in her presence—he bows his head gently to kiss her knuckles: "We\'re unharmed, Nanny Beatrice. Truly. And we\'re going to bring Mother back."\n\n' +
                          'Orion wraps the tiny elderly woman in a careful, beaming bear hug: "Nobody lays a finger on you or this house while we\'re breathing, Nanny!"\n\n' +
                          'Hawke\'s usual guard drops into genuine, quiet affection as he meets her warm eyes: "You\'ve always been the one who really raised us and took care of us under this roof, Nanny Beatrice. If you tell us to wash up and eat something warm before we ride out, we listen."\n\n' +
                          'Nanny Beatrice smiles softly, patting all three of their hands: "You are good, brave boys—every single one of you. Now go rest upstairs, clear your heads, and come back to me safe when it\'s done."',
                        actions: [{ label: 'Thank Nanny Beatrice', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                      } as DialoguePayload);
                    },
                  },
                  { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ]
              : [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    }

    this.interactives.push(
      {
        id: 'library_to_west_hall',
        x: 545,
        y: 590,
        radius: 88,
        label: 'Return to Ornate West Hallway',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('west_hallway', { x: 495, y: 395 }, 'down');
        },
      },
      {
        id: 'library_bookshelves',
        x: 420,
        y: 410,
        radius: 108,
        label: 'Browse Floor-to-Ceiling Mahogany Shelves',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'House Llew Chronicles • Mahogany Shelves',
            portrait: isLlew ? (pemAbsent ? 'hawke' : 'pemberton') : 'brent',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? pemAbsent
                ? 'Towering mahogany shelves hold centuries of Teyrnas heraldry, noble treaties, and guild hunting ledgers.\n\n' +
                  'Hawke drags a finger softly along the leather spines: "Pem knew where every treaty and map in this library was shelved by heart. I used to tease him for reading tax charters... now I\'d give anything to have him digging through these footnotes with us."\n\n' +
                  'Orion nods quietly: "He was always the brains of the trio. Guess we\'ll just have to read twice as hard until we get him back."'
                : 'Towering mahogany shelves hold centuries of Teyrnas heraldry, noble treaties, and guild hunting ledgers.\n\n' +
                  'Pemberton runs a gloved finger along a gilded spine: "Four hundred years of House Llew treaties, land charters, and anti-magic accords. Somewhere in the capital archives—or in the hands of old collectors—are the relics mentioned in these footnotes."\n\n' +
                  'Hawke glances up the rolling ladder with a dry grin: "If you make me read through four centuries of tax charters, Pem, I\'m jumping out the window."\n\n' +
                  'Orion laughs: "You read the maps, Pem—Hawke and I will handle anything that tries to bite us."'
              : 'Floor-to-ceiling mahogany shelves groan under centuries of leather-bound histories, genealogies, and sealed guild treatises.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'library_reading_table',
        x: 675,
        y: 525,
        radius: 108,
        label: 'Inspect Velvet Reading Nook & Antique Globe',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Velvet Reading Nook • Antique Globe',
            portrait: isLlew ? 'hawke' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body: isLlew
              ? pemAbsent
                ? 'Plush burgundy wingback chairs flank a candlelit oak table bearing a brass-ringed globe of Teyrnas.\n\n' +
                  'Hawke gives the antique globe a slow, quiet spin: "Father used to sit in that chair every evening, and after he passed, Pem took over the exact same spot with a fresh quill. Neither of them is here now."\n\n' +
                  'Orion grips the back of the empty chair: "Not for long, Hawke. We\'re bringing Pem back to this table."'
                : 'Plush burgundy wingback chairs flank a candlelit oak table bearing a brass-ringed globe of Teyrnas.\n\n' +
                  'Hawke gives the antique globe a slow spin: "Father used to sit in that chair every evening, tracing trade routes and old frontier forts with his quill. Always tried to get me interested in court alliances... never stuck."\n\n' +
                  'Pemberton softens for a rare beat: "He knew you had your own mind, Hawke—even if he never said it plainly. And truth be told, half the time your instincts cut straight through what the councilors spend hours debating."'
              : 'Two plush burgundy wingback chairs face a polished reading table with an antique brass globe and flickering wax tapers.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'library_fireplace',
        x: 855,
        y: 335,
        radius: 102,
        label: 'Inspect Marble Hearth & Mantel Portrait',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Library Hearth • Late Lord Llew\'s Study',
            portrait: isLlew ? 'orion' : 'duo',
            speakerTone: isLlew ? 'llew' : 'neutral',
            body: isLlew
              ? pemAbsent
                ? 'Warm embers crackle in the carved stone hearth beneath a quiet framed portrait on the mantel.\n\n' +
                  'Orion stands still before the firelight, his voice cracking faintly: "Father always told us to watch out for Pem—and for each other. I feel like I let him down down in that Starwell, Hawke."\n\n' +
                  'Hawke steps close beside his brother: "You didn\'t let anyone down, Orion. Gray ambushed us with magic. We honor Father by bringing Pem and Mother home."'
                : 'Warm embers crackle in the carved stone hearth beneath a quiet framed portrait on the mantel.\n\n' +
                  'Orion stands still before the firelight, his voice lower than usual: "Still feels strange walking in here without Father tapping his pipe against the grate. He always told us to watch out for Pem—and for each other."\n\n' +
                  'Pemberton nods once, composure iron-clad: "We honor his name by bringing Mother back safe."'
              : 'A crackling fire warms the plush library beneath a solemn framed portrait resting above the carved stone mantel.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 560, y: 610 };
  }

  // ───────────────────────── GROUND FLOOR WEST WING: FORMAL DINING HALL ─────────────────────────
  private buildDiningHall(): { x: number; y: number } {
    const isLlew = gameStore.isLlewPartyActive();
    // Wide walkable aisles around the long banquet table matching interior_llew_dining_hall.png
    this.walkablePolygon = [
      { x: 255, y: 675 },
      { x: 355, y: 265 },
      { x: 1020, y: 265 },
      { x: 1125, y: 675 },
      { x: 830, y: 695 },
      { x: 545, y: 695 },
    ];
    // Long mahogany banquet table + chairs footprint in the center (walkable aisles on all 4 sides!)
    this.blockers.push(
      { x: 470, y: 268, w: 435, h: 315 },
      { x: 215, y: 390, w: 155, h: 165 }, // Left sideboard
      { x: 1005, y: 390, w: 155, h: 165 } // Right sideboard
    );

    // Chandelier & twin silver candelabra glows
    this.addCandleGlow(688, 128, 0xffd27d, 2.0, 0.34);
    this.addCandleGlow(688, 300, 0xffcc70, 0.9, 0.36);
    this.addCandleGlow(688, 428, 0xffcc70, 0.9, 0.36);

    this.interactives.push(
      {
        id: 'dining_to_west_hall',
        x: 688,
        y: 665,
        radius: 105,
        label: 'Return to Ornate West Hallway',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('west_hallway', { x: 910, y: 535 }, 'down');
        },
      },
      {
        id: 'dining_banquet_table',
        x: 688,
        y: 595,
        radius: 115,
        label: 'Inspect Formal Banquet Table & Candelabras',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Formal Banquet Table • House Llew',
            portrait: isLlew ? (pemAbsent ? 'orion' : 'pemberton') : 'duo',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? pemAbsent
                ? 'An immaculate ivory lace runner stretches down the polished mahogany table, set with gleaming silver candelabras and empty chairs.\n\n' +
                  'Orion looks at the head of the table with a quiet sigh: "Remember how I\'d clean two plates before Pem even finished his soup, and he\'d stare at my salad fork like I\'d committed treason?"\n\n' +
                  'Hawke smiles faintly, staring at Pemberton\'s empty seat: "Yeah... this table\'s way too quiet without him."'
                : 'An immaculate ivory lace runner stretches down the polished mahogany table, set with gleaming silver candelabras, crystal goblets, and gilded porcelain.\n\n' +
                  'Pemberton eyes the place settings with practiced approval: "Polished silver, crystal stemware, and not a fork out of alignment. House Llew entertains envoys and dukes at this table."\n\n' +
                  'Orion scratches his neck, grinning sheepishly: "Yeah, well, I still never remember which of the four little forks is for the salad—Mother used to kick my shin under the cloth every time I grabbed the roast knife first."\n\n' +
                  'Hawke snorts: "And you\'d still clean two plates before Pem finished his soup."'
              : 'A lavish banquet table dressed with an ivory lace runner, gleaming silver candelabras, and pristine crystal goblets stands ready for noble guests.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'dining_left_sideboard',
        x: 375,
        y: 475,
        radius: 95,
        label: 'Inspect Silver Tea Service & Tapestry',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Silver Tea Service • Pastoral Tapestry',
            portrait: isLlew ? 'orion' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body: isLlew
              ? pemAbsent
                ? 'Burnished silver teapots and porcelain cups gleam atop the carved mahogany sideboard beneath a woven pastoral tapestry.\n\n' +
                  'Orion glances at the tiny porcelain teacups with a sad smile: "Pem always used to tease me for preferring a tin mug of kitchen cider over these little cups... then he\'d sneak down to the kitchen himself after Lord Vane left and ask for cider too."'
                : 'Burnished silver teapots and porcelain cups gleam atop the carved mahogany sideboard beneath a woven pastoral tapestry.\n\n' +
                  'Orion glances at the tiny porcelain teacups: "Never understood why noble tea comes in cups smaller than my thumb. Give me a mug of cider in the kitchen any day."\n\n' +
                  'Pemberton sighs with dry, fond exasperation: "One might almost wonder whether you were raised in a lumber camp rather than a formal dining hall, Orion—though I suppose even a tin mug of cider beats listening to Lord Vane lecture on tea harvests."'
              : 'A polished silver tea service rests neatly on the carved oak sideboard below a woven pastoral tapestry.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'dining_right_sideboard',
        x: 1005,
        y: 475,
        radius: 95,
        label: 'Inspect Gilded Tableware & Tapestry',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Carved Sideboard • Dining Hall',
            portrait: isLlew ? 'hawke' : 'brent',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? 'Silver serving platters and crystal decanters sit untouched along the eastern sideboard.\n\n' +
                'Hawke taps a silver tray thoughtfully: "Funny how loud this room used to get when the capital councilors came calling—all of \'em talking over each other about borders and titles while I sat at the far end counting ceiling beams. Definitely don\'t miss the politics."'
              : 'Gleaming silver platters and crystal decanters line the carved mahogany sideboard beneath a pastoral tapestry.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 688, y: 625 };
  }

  // ───────────────────────── UPSTAIRS: UPPER FOYER ─────────────────────────
  private buildUpperFoyer(): { x: number; y: number } {
    // U-shaped carpeted landing wrapping around the central staircase balustrade matching interior_llew_upper_foyer.png
    this.walkablePolygon = [
      { x: 55, y: 695 },
      { x: 240, y: 455 },
      { x: 385, y: 342 },
      { x: 990, y: 342 },
      { x: 1135, y: 455 },
      { x: 1320, y: 695 },
      { x: 1140, y: 735 },
      { x: 1055, y: 545 },
      { x: 938, y: 388 },
      { x: 438, y: 388 },
      { x: 320, y: 545 },
      { x: 235, y: 735 },
    ];
    // Solid collision along the second-floor staircase railing & central balustrade so party cannot walk onto it
    this.blockerPolygons.push([
      { x: 432, y: 384 },
      { x: 944, y: 384 },
      { x: 1126, y: 752 },
      { x: 250, y: 752 },
    ]);

    // Chandelier & wall sconces
    this.addCandleGlow(688, 125, 0xffd27d, 2.0, 0.34);
    this.addCandleGlow(68, 285, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(276, 222, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(1082, 222, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(1342, 285, 0xffcc70, 0.85, 0.34);

    // Uniform Story Quest star-and-title marker above the Bathing Chambers doorway when it is the active L Story objective
    if (gameStore.isLlewPartyActive() && !gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done')) {
      this.bathingQuestBadge = this.add
        .text(688, 198, '★ House & Honor', {
          fontFamily: "'MedievalSharp', Georgia, serif",
          fontSize: '13px',
          color: '#fff6d8',
          backgroundColor: 'rgba(130, 74, 20, 0.92)',
          padding: { x: 8, y: 3 },
          stroke: '#331c0a',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1)
        .setDepth(4400);
      this.tweens.add({
        targets: this.bathingQuestBadge,
        y: 191,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.interactives.push(
      {
        id: 'upper_foyer_to_main_hall',
        x: 1208,
        y: 690,
        radius: 105,
        label: 'Descend Grand Staircase to Main Hall',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('hall', { x: 495, y: 530 }, 'down');
        },
      },
      {
        id: 'upper_foyer_to_main_hall_left',
        x: 168,
        y: 690,
        radius: 105,
        label: 'Descend Grand Staircase to Main Hall',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('hall', { x: 495, y: 530 }, 'down');
        },
      },
      {
        id: 'upper_foyer_to_pemberton',
        x: 195,
        y: 525,
        radius: 96,
        label: 'Enter Pemberton\'s Bedroom (Gilded Door)',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('pemberton_bedroom', { x: 645, y: 615 }, 'up');
        },
      },
      {
        id: 'upper_foyer_to_orion',
        x: 485,
        y: 358,
        radius: 88,
        label: 'Enter Orion\'s Bedroom',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('orion_bedroom', { x: 650, y: 615 }, 'up');
        },
      },
      {
        id: 'upper_foyer_to_hawke',
        x: 890,
        y: 358,
        radius: 88,
        label: 'Enter Hawke\'s Bedroom',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('hawke_bedroom', { x: 635, y: 615 }, 'up');
        },
      },
      {
        id: 'upper_foyer_bathing_chambers',
        x: 688,
        y: 344,
        radius: 82,
        label: 'Bathing Chambers',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isPembertonAbsent()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Bathing Chambers • Upper Foyer',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Warm cedar steam still curls faintly from beneath the carved oak door, though the upper hall feels unbearably quiet now.\n\n' +
                'Orion rests a heavy hand on the brass latch without opening it: "Feels like a lifetime ago we were joking in here about Pem fussing over cobwebs on his cuff..."\n\n' +
                'Hawke lowers his eyes: "Yeah. Everything feels half-empty without him."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const alreadyBathed = gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Bathing Chambers • Upper Foyer',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body: alreadyBathed
              ? 'Warm cedar-and-lavender steam still lingers faintly behind the carved oak door of the Bathing Chambers.\n\n' +
                'Pemberton smooths his spotless cuff: "Clean, pressed, and respectable again. Let\'s check in upstairs or gather ourselves before we ride out."'
              : 'The Steward already had piping-hot wash-water and fresh linen drawn inside the Bathing Chambers—warm steam and the scent of cedar soap drift under the oak door.\n\n' +
                'Hawke jerks a thumb toward the door: "First order of business—scrub the cellar grime off before Pem faints over a cobweb on his sleeve."\n\n' +
                'Orion laughs: "You heard him, Pem. Let\'s wash up and clear our heads."',
            actions: alreadyBathed
              ? [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }]
              : [
                  {
                    label: 'Clean Up in the Bathing Chambers',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      this.transitioning = true;
                      this.cameras.main.fadeOut(450, 8, 6, 10);
                      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                        const vw = this.scale.width || ROOM_W;
                        const vh = this.scale.height || ROOM_H;
                        const blackout = this.add
                          .rectangle(vw * 0.5, vh * 0.5, vw * 2, vh * 2, 0x070509, 1)
                          .setScrollFactor(0)
                          .setDepth(9000);
                        const titleNote = this.add
                          .text(vw * 0.5, vh * 0.46, 'A little time passes...', {
                            fontFamily: 'MedievalSharp, Georgia, serif',
                            fontSize: '32px',
                            color: '#f7e6c4',
                            stroke: '#000000',
                            strokeThickness: 4,
                          })
                          .setOrigin(0.5)
                          .setScrollFactor(0)
                          .setAlpha(0)
                          .setDepth(9005);
                        const subNote = this.add
                          .text(
                            vw * 0.5,
                            vh * 0.54,
                            'Pemberton, Orion, and Hawke wash off the cellar dust and change into fresh coats.',
                            {
                              fontFamily: 'Spectral, Georgia, serif',
                              fontStyle: 'italic',
                              fontSize: '18px',
                              color: '#d8c5a3',
                            }
                          )
                          .setOrigin(0.5)
                          .setScrollFactor(0)
                          .setAlpha(0)
                          .setDepth(9005);

                        this.cameras.main.resetFX();
                        this.tweens.add({
                          targets: [titleNote, subNote],
                          alpha: 1,
                          duration: 550,
                          ease: 'Sine.easeOut',
                        });

                        gameStore.seenStoryBeats.add('llew_story_bathing_chambers_done');
                        if (this.bathingQuestBadge) {
                          this.bathingQuestBadge.destroy();
                          this.bathingQuestBadge = null;
                        }
                        for (const id of ['pemberton', 'orion', 'hawke'] as const) {
                          gameStore.rivalBrothers[id].hp = gameStore.rivalBrothers[id].maxHp;
                          gameStore.rivalBrothers[id].mp = gameStore.rivalBrothers[id].maxMp;
                        }
                        gameStore.emitHudUpdate();
                        void gameStore.saveNow();

                        this.time.delayedCall(3400, () => {
                          if (!this.scene.isActive('LlewMansionScene')) return;
                          audioManager.playSfx('heal');
                          this.scene.start('LlewMansionScene', {
                            roomId: 'plush_library',
                            returnPos: this.returnPos,
                            spawnPos: { x: 630, y: 585 },
                            facing: 'right',
                            libraryPacingIntro: true,
                          });
                        });
                      });
                    },
                  },
                  { label: 'Not Yet', onClick: () => gameEvents.emit('ui:close-dialogue') },
                ],
          } as DialoguePayload);
        },
      },
      {
        id: 'upper_foyer_to_lady_llew',
        x: 1180,
        y: 525,
        radius: 98,
        label: 'Enter Lady Llew\'s Master Suite',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('lady_llew_bedroom', { x: 688, y: 605 }, 'up');
        },
      }
    );

    return { x: 1168, y: 608 };
  }

  // ───────────────────────── UPSTAIRS: PEMBERTON'S BEDROOM ─────────────────────────
  private buildPembertonBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 245, y: 515 },
      { x: 585, y: 330 },
      { x: 760, y: 395 },
      { x: 1125, y: 515 },
      { x: 840, y: 715 },
      { x: 550, y: 665 },
    ];
    this.blockers.push(
      { x: 240, y: 240, w: 365, h: 245 }, // Four-poster crimson canopy bed
      { x: 765, y: 310, w: 215, h: 120 } // Writing desk
    );

    this.addCandleGlow(650, 180, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(845, 225, 0xffcc70, 0.85, 0.34);
    this.addCandleGlow(1008, 268, 0xffcc70, 0.85, 0.34);

    this.interactives.push(
      {
        id: 'pem_room_to_foyer',
        x: 685,
        y: 660,
        radius: 96,
        label: 'Return to Upper Foyer',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('upper_foyer', { x: 245, y: 535 }, 'right');
        },
      },
      {
        id: 'pem_room_bed',
        x: 475,
        y: 495,
        radius: 105,
        label: 'Pemberton\'s Crimson Canopy Bed (Clean Up & Rest)',
        onInteract: () => {
          audioManager.playSfx('click');
          if (!gameStore.isLlewPartyActive() && gameStore.isMergedStoryActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: "Pemberton's Chamber • Beneath the Armor",
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Brent looks around the spotless mahogany chamber—the untouched crimson canopy bed, the stacks of estate ledgers, and the worn fencing-drills carpet beside the window.\n\n' +
                'Hawke leans in the doorway, voice quieter than usual: "Pem acted like a stiff-collared snob to everyone outside these walls, Branwen. Truth is, ever since Father died, he stayed up half the night trying to hold this whole house together for Mother and us."\n\n' +
                'Brent lowers his gaze, his expression softening: "...I didn\'t know. I always thought he just looked down on us. Come on—let\'s get him back so I can tell him to his face that he\'s still a terrible loser at fencing." Orion lets out a warm, grateful laugh.',
              actions: [
                {
                  label: 'Rest Briefly (Full Party HP / WP / SP)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('heal');
                    gameStore.restAtShrine();
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'United Party • Restored & Ready',
                      portrait: 'orion',
                      speakerTone: 'llew',
                      body: 'After catching a quiet breath together in House Llew, Brent, Path, Orion, and Hawke feel steady and refreshed.\n\n✦ Brent, Path, Orion, and Hawke restored to full HP, WP & SP!',
                      actions: [{ label: 'Continue', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                    } as DialoguePayload);
                  },
                },
                { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
            return;
          }
          if (gameStore.isPembertonAbsent()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: "Pemberton's Canopy Bed • An Empty Room",
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'The carved mahogany four-poster stands neatly made and untouched, the crimson velvet curtains hanging still in the quiet chamber.\n\n' +
                'Hawke stares at the spotless pillows, his voice tight: "I used to tease him for pacing this room all night, trying to carry the whole House on his shoulders. Now I\'d give anything to hear him lecturing us again..."\n\n' +
                'Orion sits heavily on the edge of the bench, resting his elbows on his knees: "I don\'t know how he did it, Hawke. Keeping us steady, always knowing the next move—I just hope we\'re strong enough to bring him back."',
              actions: [
                {
                  label: 'Rest Briefly (Restore Orion & Hawke HP & WP)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('heal');
                    gameStore.companion.hp = gameStore.companion.maxHp;
                    gameStore.companion.mp = gameStore.companion.maxMp;
                    gameStore.sullivan.hp = gameStore.sullivan.maxHp;
                    gameStore.sullivan.mp = gameStore.sullivan.maxMp;
                    for (const id of ['orion', 'hawke'] as const) {
                      gameStore.rivalBrothers[id].hp = gameStore.rivalBrothers[id].maxHp;
                      gameStore.rivalBrothers[id].mp = gameStore.rivalBrothers[id].maxMp;
                    }
                    gameStore.emitHudUpdate();
                    void gameStore.saveNow();
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Orion & Hawke • Quiet Resolve',
                      portrait: 'orion',
                      speakerTone: 'llew',
                      body:
                        'After a quiet hour of rest, Orion and Hawke shoulder their weapons and step back into the hall.\n\n' +
                        '✦ Orion and Hawke restored to full HP & WP!',
                      actions: [{ label: 'Continue', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                    } as DialoguePayload);
                  },
                },
                { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton\'s Canopy Bed • Clean Up & Rest',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'A lavish carved mahogany four-poster bed draped in tasseled crimson velvet—yet the pillows are barely dented, as though its owner has spent more nights pacing the floorboards than sleeping.\n\n' +
              'Pemberton drops his haughty posture for a rare, quiet second, rubbing the tension from the back of his neck: "Fresh linen, warm wash-water, and an hour to breathe... I haven\'t slept properly since Father passed. Shall we wash off the cellar dust and clear our heads?"',
            actions: [
              {
                label: 'Wash Up & Rest (Restore Party HP & WP)',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('heal');
                  for (const id of ['pemberton', 'orion', 'hawke'] as const) {
                    gameStore.rivalBrothers[id].hp = gameStore.rivalBrothers[id].maxHp;
                    gameStore.rivalBrothers[id].mp = gameStore.rivalBrothers[id].maxMp;
                  }
                  gameStore.emitHudUpdate();
                  void gameStore.saveNow();
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'The Llew Brothers • Refreshed & Focused',
                    portrait: 'pemberton',
                    speakerTone: 'llew',
                    body:
                      'After washing off the cellar dust, changing into fresh coats, and taking a brief rest, all three brothers regroup with clear heads and steady resolve.\n\n' +
                      '✦ Pemberton, Orion, and Hawke restored to full HP & WP!',
                    actions: [{ label: 'Ready to Move', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                  } as DialoguePayload);
                },
              },
              { label: 'Not Yet', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      },
      {
        id: 'pem_room_rapiers',
        x: 690,
        y: 355,
        radius: 95,
        label: 'Inspect Mounted Twin Silver Rapiers',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Crossed Silver Rapiers • Display Plaque',
            portrait: pemAbsent ? 'orion' : 'pemberton',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'A ceremonial pair of mirror-polished silver rapiers hang crossed upon a crimson velvet plaque.\n\n' +
                'Orion stares up at the gleaming steel, his jaw tight: "Capital Fencing Guild laurels at nineteen. Nobody in Teyrnas ever matched Pem\'s footwork—not even close."\n\n' +
                'Hawke rests a quiet hand on the wooden frame: "He\'d be furious if dust settled on these. Let\'s make sure he\'s back to polish \'em himself."'
              : 'A ceremonial pair of mirror-polished silver rapiers hang crossed upon a crimson velvet plaque.\n\n' +
                'Pemberton tilts his chin proudly: "Presented by the Capital Fencing Guild when I took first laurels at nineteen. Precision, balance, and zero wasted motion—the exact standard House Llew demands."\n\n' +
                'Orion grins genuinely: "Nobody in Teyrnas beats your footwork, Pem. Not even close."\n\n' +
                'Hawke smirks: "Just don\'t let him start lecturing about elbow angles again or we\'ll never leave the estate."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'pem_room_desk',
        x: 875,
        y: 440,
        radius: 98,
        label: 'Inspect Writing Desk & Estate Ledgers',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton\'s Desk • Weight of House Llew',
            portrait: pemAbsent ? 'hawke' : 'pemberton',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'Beneath the neat row of silver inkwells and crimson wax seals lie stacks of late-night tax ledgers, tenant petitions, and half-burned tallow stubs—draft after draft revised in Pemberton\'s cramped, tired handwriting.\n\n' +
                'Hawke picks up a half-finished ledger page, his voice hushed: "He sat here every single night after Father passed, keeping the estate afloat while we thought he was just fussing over titles. He carried way too much alone."\n\n' +
                'Orion lays a heavy hand on the desk: "We told him we had his back. Now we prove it."'
              : 'Beneath the neat row of silver inkwells and crimson wax seals lie stacks of late-night tax ledgers, tenant petitions, and half-burned tallow stubs—draft after draft of estate plans revised in Pemberton\'s cramped, tired handwriting.\n\n' +
                'Pemberton exhales softly, the rigid aristocrat slipping away to reveal the heavy stress sitting on his shoulders: "Everyone sees the spotless cuffs and the loud voice, and assumes it\'s all vanity. Do you know how many rival houses in the capital are waiting for House Llew to stumble now that Father is gone? I\'ve kept the ledgers balanced and the guild contacts warm every night—just waiting for Mother to finally trust me to step up and lead."\n\n' +
                'Orion places a steady, reassuring hand on his shoulder: "You\'re not carrying this house alone, Pem. We\'ve got your back."\n\n' +
                'Hawke nods quietly, no snark in his voice at all: "Whenever you\'re ready to lead, Pem, we\'re following."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'pem_room_mirror',
        x: 1055,
        y: 515,
        radius: 95,
        label: 'Inspect Gilded Mirror & Coat Stand',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Gilded Full-Length Mirror • Coat Stand',
            portrait: 'hawke',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'A towering gold-framed dressing mirror stands beside an oak rack draped with spotless burgundy velvet coats.\n\n' +
                'Hawke looks at the empty reflection of just the two of them, his voice quiet: "Used to tease him for practicing sword flourishes in front of this glass. Never thought I\'d miss seeing him fuss over a wrinkled cuff."\n\n' +
                'Orion exhales softly: "Those coats are waiting for him, Hawke. We\'re bringing him home."'
              : 'A towering gold-framed dressing mirror stands beside an oak rack draped with spotless burgundy velvet coats.\n\n' +
                'Hawke peers at the mirror with a deadpan smirk: "Pretty sure this mirror has seen more dramatic sword flourishes than the training yard."\n\n' +
                'Pemberton sniffs haughtily: "Form must be inspected from every angle, Hawke! Now stop smudging the glass."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 645, y: 615 };
  }

  // ───────────────────────── UPSTAIRS: ORION'S BEDROOM ─────────────────────────
  private buildOrionBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 225, y: 505 },
      { x: 615, y: 295 },
      { x: 845, y: 385 },
      { x: 1125, y: 515 },
      { x: 830, y: 715 },
      { x: 525, y: 655 },
    ];
    this.blockers.push(
      { x: 215, y: 270, w: 360, h: 225 }, // Sturdy oak bed
      { x: 815, y: 345, w: 225, h: 120 }, // Iron weights & kettlebells
      { x: 965, y: 465, w: 185, h: 110 } // Sparring bench
    );

    this.addCandleGlow(765, 195, 0xffe4a0, 1.8, 0.22);

    this.interactives.push(
      {
        id: 'orion_room_to_foyer',
        x: 685,
        y: 660,
        radius: 96,
        label: 'Return to Upper Foyer',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('upper_foyer', { x: 485, y: 375 }, 'down');
        },
      },
      {
        id: 'orion_room_bed',
        x: 455,
        y: 500,
        radius: 105,
        label: 'Orion\'s Sturdy Oak Bed (Clean Up & Rest)',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Orion\'s Oak Bed • Black Sheep\'s Quarters',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              !gameStore.isLlewPartyActive() && gameStore.isMergedStoryActive()
                ? 'Path blinks in pleasant surprise at Orion\'s bedroom—heavy carved timber, a rugged red plaid wool blanket, and not a single gilded tassel in sight.\n\n' +
                  'Orion grins proudly: "Mother tried hanging velvet drapes in here three times, and I told her I\'d only shred \'em swinging my axe. Simple wood and warm wool—feels like a real woodsman\'s room."\n\n' +
                  'Path laughs warmly: "Honestly, Orion? This feels more like home than the whole downstairs combined! You\'d fit right in back in Briarhollow." Brent nods: "Just keep him away from the village bakery—he\'ll clean out their entire pie shelf."'
                : 'No silk canopies or gilded tassels here—just heavy carved timber, a rugged red plaid wool blanket, and wide oak floorboards.\n\n' +
                  'Orion grins unapologetically: "Mother offered to hang velvet drapes in here three times, and I told her I\'d only tear \'em down swinging my axe. Simple wood and warm wool—suits the black sheep of House Llew just fine."',
            actions: [
              {
                label: 'Wash Up & Rest (Restore Party HP & WP)',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('heal');
                  gameStore.restAtShrine();
                  const isMerged = !gameStore.isLlewPartyActive() && gameStore.isMergedStoryActive();
                  const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: isMerged
                      ? 'United Party • Refreshed & Focused'
                      : pemAbsent
                        ? 'Orion & Hawke • Refreshed & Focused'
                        : 'The Llew Brothers • Refreshed & Focused',
                    portrait: 'orion',
                    speakerTone: 'llew',
                    body: isMerged
                      ? 'The four companions catch a warm breather in Orion\'s rugged room, swapping road stories until everyone feels sharp again.\n\n✦ Brent, Path, Orion, and Hawke restored to full HP, WP & SP!'
                      : pemAbsent
                        ? 'Orion and Hawke wash off the road dust and catch a quiet breath until their heads are clear and their shoulders are steady.\n\n' +
                          '✦ Orion and Hawke restored to full HP & WP!'
                        : 'The brothers wash off the cellar dust and take a well-earned breather until their heads are clear and their muscles are loose.\n\n' +
                          '✦ Pemberton, Orion, and Hawke restored to full HP & WP!',
                    actions: [{ label: 'Ready to Move', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                  } as DialoguePayload);
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      },
      {
        id: 'orion_room_treats_chest',
        x: 565,
        y: 345,
        radius: 96,
        label: 'Inspect Bedside Chest (Duchess\'s Puppy Treats)',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Orion\'s Bedside Chest • Puppy Treats for Duchess',
            portrait: 'orion',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'Inside the sturdy oak chest—stacked neatly right beside Orion\'s leather gauntlets and whetstones—sits a huge waxed-linen tin overflowing with homemade marrow biscuits labeled "DUCHESS" in big block letters.\n\n' +
                'Orion smiles wistfully as he shuts the lid: "Pem always used to pinch the bridge of his nose whenever he saw this tin. Still remember the time he secretly bought Duchess a silk ribbon on his way back from the capital and swore me to secrecy."'
              : 'Inside the sturdy oak chest—stacked neatly right beside Orion\'s leather gauntlets and whetstones—sits a huge waxed-linen tin overflowing with homemade marrow biscuits labeled "DUCHESS" in big block letters.\n\n' +
                'Orion beams proudly: "Got the kitchen baker to slip me a fresh batch every week! Duchess goes wild for \'em—she\'s a good little guard hound once you know her."\n\n' +
                'Pemberton pinches the bridge of his nose: "You keep a full larder of dog biscuits in your bedroom for that dreadful Mutt? Truly, Orion..."\n\n' +
                'Hawke chuckles: "Hey, at least Duchess doesn\'t try to chew Orion\'s boots off."',
            actions: [{ label: 'Close Chest', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'orion_room_weights',
        x: 925,
        y: 475,
        radius: 112,
        label: 'Inspect Cast-Iron Weights & Sparring Dummy',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Training Corner • Cast-Iron Weights & Dummy',
            portrait: 'orion',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'Heavy cast-iron dumbbells, a massive kettlebell, a battered oak sparring dummy, and a stone whetstone bench occupy the right half of Orion\'s room.\n\n' +
                'Orion rests a hand on the iron weights, his voice quiet and fierce: "My whole job was supposed to be lifting heavy, swinging hard, and keeping my brothers safe. I couldn\'t stop Gray from taking Pem... so I\'m going to train twice as hard until we tear his doors down."\n\n' +
                'Hawke nods solidly beside him: "Together, Orion."'
              : 'Heavy cast-iron dumbbells, a massive kettlebell, a battered oak sparring dummy, and a stone whetstone bench occupy the entire right half of Orion\'s room.\n\n' +
                'Orion hefts a heavy iron weight effortlessly with one hand: "I\'m never gonna look like a polished court lord like Pem—and I don\'t need to. My job\'s simple: lift heavy, swing hard, and make sure nobody lays a finger on my brothers."\n\n' +
                'Pemberton looks at Orion with quiet, unmistakable gratitude: "And there is no one in Teyrnas I trust more at my shoulder, Orion."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 650, y: 615 };
  }

  // ───────────────────────── UPSTAIRS: HAWKE'S BEDROOM ─────────────────────────
  private buildHawkeBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 225, y: 505 },
      { x: 645, y: 295 },
      { x: 965, y: 450 },
      { x: 1120, y: 535 },
      { x: 855, y: 715 },
      { x: 525, y: 655 },
    ];
    this.blockers.push(
      { x: 175, y: 315, w: 175, h: 185 }, // Shelving unit
      { x: 355, y: 225, w: 265, h: 175 }, // Tidy dark-oak bed
      { x: 760, y: 255, w: 220, h: 130 }, // Tinkering desk
      { x: 1035, y: 335, w: 165, h: 190 } // Bookcase
    );

    this.addCandleGlow(925, 195, 0xffe4a0, 1.8, 0.22);

    this.interactives.push(
      {
        id: 'hawke_room_to_foyer',
        x: 635,
        y: 660,
        radius: 96,
        label: 'Return to Upper Foyer',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('upper_foyer', { x: 890, y: 375 }, 'down');
        },
      },
      {
        id: 'hawke_room_bed',
        x: 495,
        y: 425,
        radius: 102,
        label: 'Hawke\'s Tidy Dark-Oak Bed (Clean Up & Rest)',
        onInteract: () => {
          audioManager.playSfx('heal');
          // Always restore full party HP, WP, and SP immediately upon interacting with Hawke's bed
          gameStore.restAtShrine();
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          const isMerged = gameStore.isMergedStoryActive();
          const isLlew = gameStore.isLlewPartyActive();
          const restoreLine = isMerged
            ? '✦ Brent, Path, Orion, and Hawke restored to full HP, WP & SP!'
            : isLlew && pemAbsent
              ? '✦ Orion and Hawke restored to full HP, WP & SP!'
              : isLlew
                ? '✦ Pemberton, Orion, and Hawke restored to full HP, WP & SP!'
                : '✦ Party restored to full HP, WP & SP!';
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke\'s Quarters • Quiet & Understated',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              (isMerged
                ? 'Brent looks around Hawke\'s tidy, understated room—slate-blue quilt, neat rows of alchemy vials, and a coiled set of fine brass lockpicks tucked beside the desk.\n\n' +
                  'Brent whistles softly: "Alright, Hawke—I take back half the things I said about noblemen. You\'ve got a cleaner workbench than half the guild!"\n\n' +
                  'Path leans in with bright eyes: "Wait—are those herb distillation notes? You\'re learning alchemy too! We have to trade recipes on the road!" Hawke tries to keep his cool smirk, ears faintly pink: "Only if you two stop telling Finch I\'m neat."'
                : pemAbsent
                  ? 'Minimal, spotless, and free of noble ostentation—a neatly folded slate-blue quilt, a burgundy throw, and quiet timber beams.\n\n' +
                    'Hawke looks around the silent room with a quiet sigh: "Always liked it quiet up here so nobody would lecture me about house politics. Funny how fast you miss the noise when your brother\'s actually gone."'
                  : 'Minimal, spotless, and free of noble ostentation—a neatly folded slate-blue quilt, a burgundy throw, and quiet timber beams.\n\n' +
                    'Hawke shrugs with a dry smirk: "Everyone\'s always fighting over titles and dining-table seating downstairs. Up here it\'s quiet, nobody lectures me about house politics, and I can actually hear myself think. Still—if Pem needs a blade at his back, I\'m in."') +
              `\n\n${restoreLine}`,
            actions: [
              {
                label: 'Wash Up & Rest (Full HP / WP / SP)',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('heal');
                  gameStore.restAtShrine();
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: isMerged
                      ? 'United Party • Refreshed & Focused'
                      : pemAbsent
                        ? 'Orion & Hawke • Refreshed & Focused'
                        : 'The Llew Brothers • Refreshed & Focused',
                    portrait: 'hawke',
                    speakerTone: 'llew',
                    body:
                      (isMerged
                        ? 'After washing off the road dust and taking a quiet breather in Hawke\'s tidy quarters, all four companions feel sharp and ready for the trail ahead.'
                        : pemAbsent
                          ? 'After washing off the road dust and taking a quiet breather, Orion and Hawke feel sharp and ready for the trail ahead.'
                          : 'After washing off the cellar dust and taking a quiet rest, all three brothers feel sharp and ready for the road ahead.') +
                      `\n\n${restoreLine}`,
                    actions: [{ label: 'Ready to Move', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                  } as DialoguePayload);
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      },
      {
        id: 'hawke_room_tinkering_desk',
        x: 845,
        y: 395,
        radius: 105,
        label: 'Inspect Tinkering Desk, Brass Lockpicks & Notes',
        onInteract: () => {
          audioManager.playSfx('click');
          const isMerged = !gameStore.isLlewPartyActive() && gameStore.isMergedStoryActive();
          const pemAbsent = gameStore.isPembertonAbsent();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke\'s Desk • Lockpicks & Clockwork Notes',
            portrait: isMerged ? 'brent' : 'hawke',
            speakerTone: isMerged ? 'brent' : 'llew',
            body: isMerged
              ? 'Neatly aligned beside brass tension wrenches, delicate lockpicks, and drafting compasses lies a meticulously sketched clockwork gear diagram—and tucked half beneath the blotter is a folded parchment addressed in careful ink to "F. Branwen."\n\n' +
                'Brent stops mid-step, squinting down at the parchment as his protective big-brother eyebrow shoots straight up: "Hold on... *F. Branwen?* Hawke, is that a letter to my little sister?!"\n\n' +
                'Hawke\'s ears go bright crimson as he slaps his palm over the blotter: "I—it\'s *strictly* about brass escapement springs, Brent! Finch is the only person in the shire who understands gear ratios—it\'s not what you think!"\n\n' +
                'Orion bursts out laughing: "Oh, don\'t worry, Brent—he\'s only redrafted that *strictly technical* letter about twelve times."\n\n' +
                'Brent crosses his arms with a half-amused, half-warning smirk: "Uh-huh. Just make sure you spell her name right, Llew."'
              : pemAbsent
                ? 'Neatly aligned beside brass tension wrenches, delicate lockpicks, and drafting compasses lies a meticulously sketched clockwork gear diagram—and tucked half beneath the blotter is a folded parchment addressed to "F. Branwen."\n\n' +
                  'Orion forces a gentle, teasing smile to lift the gloom: "Still redrafting that letter for Finch, Hawke? Pem would\'ve raised an eyebrow and called you unexpectedly sentimental."\n\n' +
                  'Hawke\'s ears flush faintly as he smooths the corner of the parchment: "Yeah... he would have. Let\'s bring him back so he can tease me about it in person."'
                : 'Neatly aligned beside brass tension wrenches, delicate lockpicks, and drafting compasses lies a meticulously sketched clockwork gear diagram—and tucked half beneath the blotter is a folded parchment addressed in careful ink: "To F. Branwen — Re: Brass Escapement Springs..."\n\n' +
                  'Orion leans over with a booming grin: "Whoa—is that another letter for Finch Branwen, Hawke?! You\'ve been redrafting that gear sketch for three months!"\n\n' +
                  'Hawke\'s ears turn bright crimson as he slaps his palm straight over the paper: "Hands OFF, Orion!! It\'s purely technical—she\'s the only person in the whole shire who actually knows how a brass tumbler works! And it\'s NOT a love letter, so wipe that grin off your face!"\n\n' +
                  'Pemberton raises an aristocratic eyebrow, hiding a rare amused smirk: "A Branwen tinkerer... how unexpectedly sentimental, Hawke."',
            actions: [{ label: isMerged ? 'Leave Hawke to His "Gear Ratios"' : pemAbsent ? 'Step Back' : 'Back Away Before Hawke Draws Steel', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'hawke_room_bookcase',
        x: 1005,
        y: 495,
        radius: 96,
        label: 'Inspect Bookcase & Mechanical Treatises',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke\'s Bookcase • Lockcraft & Mechanics',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Unlike the heraldry volumes downstairs, Hawke\'s shelf is packed with horology manuals, locksmithing diagrams, and a dog-eared copy of "Practical Clockwork for Young Inventors"—with a small pressed sprig of orchard blossom tucked neatly between pages forty and forty-one.\n\n' +
              'Hawke mutters quickly, steering away from the shelf: "Nothing to see here. Just lock diagrams. Let\'s keep moving."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 635, y: 615 };
  }

  // ───────────────────────── UPSTAIRS: LADY LLEW'S MASTER SUITE ─────────────────────────
  private buildLadyLlewBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 165, y: 655 },
      { x: 255, y: 475 },
      { x: 455, y: 375 },
      { x: 1055, y: 375 },
      { x: 1210, y: 655 },
      { x: 845, y: 675 },
      { x: 525, y: 675 },
    ];
    this.blockers.push(
      { x: 185, y: 195, w: 300, h: 305 }, // Grand canopy bed
      { x: 865, y: 270, w: 155, h: 115 }, // Rosewood writing bureau
      { x: 1055, y: 345, w: 135, h: 170 } // Silver vanity
    );

    this.addCandleGlow(945, 195, 0xffe4a0, 1.8, 0.22);

    this.interactives.push(
      {
        id: 'lady_room_to_foyer',
        x: 688,
        y: 635,
        radius: 105,
        label: 'Return to Upper Foyer',
        onInteract: () => {
          audioManager.playSfx('click');
          this.transitionToRoom('upper_foyer', { x: 1130, y: 535 }, 'left');
        },
      },
      {
        id: 'lady_room_bureau',
        x: 940,
        y: 410,
        radius: 108,
        label: 'Inspect Rosewood Estate Bureau & Signet Ledgers',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Lady Llew\'s Bureau • House Authority & Friction',
            portrait: pemAbsent ? 'hawke' : 'pemberton',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'Stacked neatly across the rosewood bureau are estate deeds, tax writs, and guild directives—stamped with Lady Elenora\'s matron signet over two of Pemberton\'s own neatly penned drafts.\n\n' +
                'Hawke looks down at the overlapping signatures, his voice heavy: "They butt heads over every single decree in this house, and yet Pem would\'ve walked through fire for her without blinking. Now Gray has them both."\n\n' +
                'Orion clenches his fist quietly: "When we bring them home, they can argue over ledgers all they want. I won\'t complain once."'
              : 'Stacked neatly across the rosewood bureau are estate deeds, tax writs, and guild directives—every single one stamped with Lady Elenora\'s matron signet, overriding two of Pemberton\'s own drafts tucked underneath.\n\n' +
                'Pemberton\'s gloved hand curls against the rosewood, his brow furrowing with years of pent-up frustration: "Ever since Father passed, the council and retainers have looked to me as the next Lord of House Llew. I\'ve carried the name, fought the guild bounties, and kept our house respected—yet Mother still refuses to yield an inch of her authority as house matron. She countermands my orders without even telling me!"\n\n' +
                'Hawke watches Pemberton quietly, his usual snark softening into genuine loyalty: "She\'s always held the reins tight, Pem—and she\'s terrified of losing control, especially with that plague eating at her memories. Still, you\'ve earned the house\'s respect. Orion and I are behind you all the way."\n\n' +
                'Orion nods solidly: "Always, Pem. You\'re our lord—and once we bring Mother home, you two can argue over ledgers all you want."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'lady_room_portrait',
        x: 540,
        y: 385,
        radius: 104,
        label: 'Inspect Mourning-Draped Portrait & Hearth',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Mourning Portrait • Memory of Lord Llew',
            portrait: 'orion',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'A black silk mourning ribbon drapes across the gilded frame beside the cold white marble fireplace.\n\n' +
                'Orion lowers his gaze quietly: "Pem swore right in front of this portrait that we wouldn\'t leave Mother in Gray\'s hands. Now we\'re carrying that promise for both of them, Hawke."'
              : 'A black silk mourning ribbon drapes across the gilded frame beside the cold white marble fireplace.\n\n' +
                'Orion lowers his gaze respectfully: "Everything changed in this house the day Father passed away. Mother\'s been holding onto his memory—and onto the estate—like letting go of either would make him vanish for good."\n\n' +
                'Pemberton exhales slowly, his rigid posture softening a fraction: "She is stubborn, maddening, and refuses to acknowledge that I am no longer a boy... yet she is still our mother. We will not leave her in Lord Greaves\'s hands."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'lady_room_dog_bed',
        x: 810,
        y: 400,
        radius: 86,
        label: 'Inspect Plush Velvet Dog Cushion',
        onInteract: () => {
          audioManager.playSfx('click');
          const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Duchess\'s Velvet Cushion • Beside the Hearth',
            portrait: 'orion',
            speakerTone: 'llew',
            body: pemAbsent
              ? 'A miniature tufted burgundy velvet dog bed sits right beside the marble hearth, still indented from Duchess\'s naps.\n\n' +
                'Orion smiles softly: "Poor little girl\'s been pacing the front yard waiting for Mother—and honestly, even missing Pem snapping at her over his boots."'
              : 'A miniature tufted burgundy velvet dog bed sits right beside the marble hearth, still indented from Duchess\'s naps.\n\n' +
                'Orion smiles warmly: "Poor little girl\'s been pacing the front yard waiting for Mother to come back."\n\n' +
                'Pemberton mutters under his breath: "That dreadful Mutt has nicer upholstery than most barons."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'lady_room_bed',
        x: 425,
        y: 495,
        radius: 102,
        label: 'Inspect Ivory-Draped Master Canopy Bed',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Lady Llew\'s Master Suite',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'The ivory silk curtains hang still and untouched in the afternoon light.\n\n' +
              'Hawke glances around the quiet room: "Doesn\'t feel right lingering in here while she\'s gone. Let\'s finish getting ready and bring her back where she belongs."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 688, y: 605 };
  }

  private buildDrawingRoom(): { x: number; y: number } {
    // Generous, spacious walkable floor all around the settee, armchair, and coffee table
    this.walkablePolygon = [
      { x: 175, y: 505 }, // Left arched doorway to Main Hall
      { x: 315, y: 475 },
      { x: 565, y: 432 }, // In front of the marble fireplace
      { x: 745, y: 400 }, // Back wall clearing
      { x: 935, y: 432 },
      { x: 1175, y: 515 }, // Right window expanse
      { x: 1215, y: 585 },
      { x: 960, y: 718 }, // Wide southern walkway behind the settee
      { x: 560, y: 730 },
      { x: 240, y: 618 },
    ];

    // Compact furniture footprints so the party can walk comfortably all around the seating area
    this.blockers.push(
      { x: 585, y: 492, w: 128, h: 52 }, // Carved dark-wood coffee table (tea service & roses)
      { x: 768, y: 446, w: 92, h: 68 }, // Forest-green velvet wingback armchair
      { x: 748, y: 538, w: 196, h: 72 } // Deep crimson tufted settee
    );

    // Warm fireplace, chandelier, candelabras, and sunlit window glows
    this.addCandleGlow(476, 405, 0xff9a44, 1.8, 0.44); // Crackling marble fireplace
    this.addCandleGlow(396, 250, 0xffd27a, 0.85, 0.34); // Left mantel candelabra
    this.addCandleGlow(562, 245, 0xffd27a, 0.85, 0.34); // Right mantel candelabra
    this.addCandleGlow(684, 178, 0xffe096, 2.0, 0.34); // Crystal chandelier
    this.addCandleGlow(1032, 315, 0xffe8b2, 2.2, 0.24); // Tall draped window sunlight

    if (gameStore.isLlewPartyActive() || gameStore.isMergedStoryActive()) {
      this.interactives.push(
        {
          id: 'drawing_to_hall',
          x: 205,
          y: 520,
          radius: 88,
          label: 'Return to Main Hall',
          onInteract: () => this.transitionToRoom('hall', { x: 1030, y: 525 }, 'left'),
        },
        {
          id: 'drawing_mothers_armchair',
          x: 810,
          y: 492,
          radius: 106,
          label: 'Inspect Mother\'s Empty Armchair',
          onInteract: () => {
            audioManager.playSfx('click');
            const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Mother\'s Velvet Armchair • Drawing Room',
              portrait: pemAbsent ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: pemAbsent
                ? 'Lady Elenora\'s favorite forest-green velvet wingback armchair sits painfully empty beside the hearth, her knitted shawl still draped neatly across the armrest.\n\n' +
                  'Orion rests a gentle hand on the velvet back: "Pem stood right here and swore we\'d bring Mother back to this chair. Now we\'re bringing them both back, Hawke. Count on it."'
                : 'Lady Elenora\'s favorite forest-green velvet wingback armchair sits painfully empty beside the hearth, her knitted shawl still draped neatly across the armrest.\n\n' +
                  'Pemberton rests a quiet hand on the velvet back, his voice low and steady: "She sat right here every afternoon when the mist rolled in off the moors... We will bring her back to this chair, Orion. Hawke. I swear it."\n\n' +
                  'Orion nods firmly beside him: "Count on it, Pem."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'drawing_fireplace',
          x: 495,
          y: 470,
          radius: 88,
          label: 'Inspect Marble Fireplace & Gilt Mirror',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Carved Marble Hearth • Drawing Room',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Warm embers glow inside the pale carved marble hearth beneath the gilt-framed oval mirror and softly ticking parlor clock.\n\n' +
                'Orion gazes into the flames with a quiet, nostalgic smile: "Remember winter nights when Father used to sit by this hearth reading border maps while Mother poured spiced cider? Feels strange seeing it so quiet."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'drawing_tea_table',
          x: 648,
          y: 532,
          radius: 86,
          label: 'Inspect Tea Service & Roses',
          onInteract: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Parlor Tea Service • Untouched Cups',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'A silver-trimmed porcelain teapot and delicate teacups sit cold beside a crystal vase of red roses—left untouched since the moment Lord Greaves shattered the audience.\n\n' +
                'Hawke glances at the chilled cups with a grim smirk: "Not a single sip taken before that sorcerer flipped the whole parlor on its head. Next time we meet Lord Greaves, we won\'t be offering him tea."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        },
        {
          id: 'drawing_tall_window',
          x: 1095,
          y: 535,
          radius: 96,
          label: 'Look Out the Tall Parlor Windows',
          onInteract: () => {
            audioManager.playSfx('click');
            const pemAbsent = gameStore.isPembertonAbsent() || gameStore.isMergedStoryActive();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Tall Draped Parlor Windows',
              portrait: pemAbsent ? 'hawke' : 'pemberton',
              speakerTone: 'llew',
              body: pemAbsent
                ? 'Pale daylight streams through the floor-to-ceiling leaded glass overlooking the manicured eastern lawn and the distant southern road.\n\n' +
                  'Hawke looks south past the hills: "Pem always told us standing at the window wouldn\'t solve anything. Let\'s head back to the coast and find Gray\'s stronghold."'
                : 'Pale daylight streams through the floor-to-ceiling leaded glass overlooking the manicured eastern lawn and the distant southern road.\n\n' +
                  'Pemberton studies the horizon coolly: "Somewhere south of those hills lies the answer we need to break Lord Greaves\'s wards. Standing at the window won\'t find it—let\'s stay focused."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        }
      );
      return { x: 280, y: 540 };
    }

    // Pemberton, Orion, and Hawke spaced cleanly across the right side of the parlour so each can be approached individually
    const brothers: Array<{
      id: string;
      x: number;
      y: number;
      tex: string;
      scale: number;
      shadowW: number;
      shadowH: number;
      label: string;
      onInteract: () => void;
    }> = [
      {
        id: 'drawing_pemberton',
        x: 980,
        y: 472,
        tex: 'pemberton_unarmed_front',
        scale: 0.34,
        shadowW: 0.78,
        shadowH: 0.58,
        label: 'Speak with Pemberton Llew',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton Llew • Drawing Room',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'Pemberton stands rigidly beside the tall parlor windows with his arms folded tightly across his burgundy coat, gazing out toward the misty grounds before glancing back at Brent, Path, and Sullivan.\n\n' +
              '"Do not mistake hospitality for sentiment, Branwen. Bringing a Hunter rival and a Veiled Remnant beneath this roof was the hardest choice I have ever made."\n\n' +
              'His voice drops a fraction, the aristocratic mask cracking just enough to reveal quiet strain beneath: "Still... Mother\'s bad days are coming closer together now. Whatever Sullivan can do for her—House Llew will remember it."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'drawing_orion',
        x: 1118,
        y: 526,
        tex: 'orion_unarmed_front',
        scale: 0.36,
        shadowW: 0.86,
        shadowH: 0.62,
        label: 'Speak with Orion Llew',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Orion Llew • Drawing Room',
            portrait: 'orion',
            speakerTone: 'llew',
            body:
              'Without his heavy battleaxe, broad-shouldered Orion looks almost out of place beside the fine drapes, shifting his weight nervously from boot to boot before offering Brent, Path, and Sullivan an earnest nod.\n\n' +
              '"Hey... thanks for really coming, all three of you. I know we swung first out on the road, and Pem\'s still wound tighter than a crossbow string—but watching Mother forget Father\'s face has been tearing all of us up inside."\n\n' +
              'Orion lowers his voice gently: "If Path and Sullivan can ease even a bit of what she\'s losing, I\'ll owe the party more than any wager of dice could ever cover."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'drawing_hawke',
        x: 1205,
        y: 608,
        tex: 'hawke_unarmed_front',
        scale: 0.34,
        shadowW: 0.8,
        shadowH: 0.6,
        label: 'Speak with Hawke Llew',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hawke Llew • Drawing Room',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Hawke leans loosely near the window molding with his usual smirk completely gone, his expression unusually quiet as he meets Brent, Path, and Sullivan\'s eyes.\n\n' +
              '"Glad you actually made the trip, Brent—and thank you, Sullivan, truly. Just a fair warning before Mother speaks: even with the Memory Plague clouding her mind, Lady Elenora Llew still has a sharp tongue and a proud spine."\n\n' +
              'Hawke lets out a faint, wry sigh: "Don\'t take it personally if she sounds stern. She\'s scared of losing what\'s left of her memories, even if she\'d never admit it out loud."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
    ];

    const brothersImprisoned =
      !this.postEdmundBattle && gameStore.seenStoryBeats.has('mercy_mission_brothers_imprisoned');

    if (!brothersImprisoned) {
      const kneelingPositions: Record<
        'drawing_pemberton' | 'drawing_orion' | 'drawing_hawke',
        { x: number; y: number; tex: string; scale: number; flipX: boolean }
      > = {
        drawing_pemberton: { x: 998, y: 598, tex: 'pemberton_kneeling', scale: 0.34, flipX: false },
        drawing_orion: { x: 1068, y: 628, tex: 'orion_kneeling', scale: 0.34, flipX: true },
        drawing_hawke: { x: 1132, y: 578, tex: 'hawke_kneeling', scale: 0.27, flipX: true },
      };

      for (const b of brothers) {
        const k = this.postEdmundBattle ? kneelingPositions[b.id as keyof typeof kneelingPositions] : null;
        const bx = k ? k.x : b.x;
        const by = k ? k.y : b.y;
        const bTex = k && this.textures.exists(k.tex) ? k.tex : b.tex;
        const bScale = k ? k.scale : b.scale;
        const sh = this.add.image(bx, by - 2, 'ground_shadow').setScale(b.shadowW, b.shadowH).setDepth(by - 1);
        if (this.textures.exists(bTex)) {
          const sp = this.add
            .sprite(bx, by, bTex)
            .setOrigin(0.5, 1)
            .setScale(bScale)
            .setFlipX(k ? k.flipX : false)
            .setDepth(by);
          const shortId =
            b.id === 'drawing_pemberton' ? 'pemberton' : b.id === 'drawing_orion' ? 'orion' : 'hawke';
          this.brotherVisuals.push({ id: shortId, sprite: sp, shadow: sh });
        }
        this.blockers.push({ x: bx - 18, y: by - 16, w: 36, h: 24 });
        this.interactives.push({
          id: b.id,
          x: bx,
          y: by + 8,
          radius: 74,
          label: b.label,
          onInteract: b.onInteract,
        });
      }
    }

    // Lady Elenora Llew: seated upright in her forest-green velvet wingback armchair, or standing if Edmund already arrived
    const alreadyEdmund =
      this.postEdmundBattle || gameStore.seenStoryBeats.has('mercy_mission_edmund_entrance');
    const ladyX = alreadyEdmund ? 786 : 816;
    const ladyY = alreadyEdmund ? 524 : 508;
    const ladyTex =
      alreadyEdmund && this.textures.exists('npc_lady_llew_standing')
        ? 'npc_lady_llew_standing'
        : 'npc_lady_llew_seated';
    this.ladyLlewShadow = this.add
      .image(ladyX, ladyY - 2, 'ground_shadow')
      .setScale(0.68, 0.5)
      .setAlpha(alreadyEdmund ? 1 : 0)
      .setDepth(ladyY - 1);
    if (this.textures.exists(ladyTex)) {
      this.ladyLlewSprite = this.add
        .image(ladyX, ladyY, ladyTex)
        .setOrigin(0.5, 1)
        .setScale(0.28)
        .setFlipX(true)
        .setDepth(ladyY);
    }

    this.interactives.push(
      {
        id: 'drawing_lady_llew',
        x: 775,
        y: 508,
        radius: 120,
        label: 'Speak with Lady Elenora Llew',
        onInteract: () => this.openLadyLlewDialogue(),
      },
      {
        id: 'drawing_fireplace',
        x: 495,
        y: 470,
        radius: 88,
        label: 'Inspect Marble Fireplace & Gilt Mirror',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Carved Marble Hearth',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A lively fire crackles cleanly inside the pale carved marble hearth. Above the mantelpiece, twin brass candelabras illuminate an ornate gilt-framed oval mirror and a softly ticking parlor clock.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'drawing_tea_table',
        x: 648,
        y: 532,
        radius: 86,
        label: 'Inspect Tea Service & Roses',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Parlor Tea Service',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A silver-trimmed porcelain teapot and delicate teacups rest on the carved dark-wood coffee table beside a crystal vase of freshly cut red roses—clearly laid out in anticipation of guests.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    if (alreadyEdmund) {
      this.spawnEdmundInDrawingRoom(false);
    }

    return this.postEdmundBattle ? { x: 475, y: 585 } : { x: 320, y: 545 };
  }

  private standUpLadyLlew(animate: boolean): void {
    if (!this.ladyLlewSprite) return;
    if (this.textures.exists('npc_lady_llew_standing')) {
      this.ladyLlewSprite.setTexture('npc_lady_llew_standing').setOrigin(0.5, 1).setScale(0.28).setFlipX(true);
    }
    const targetX = 786;
    const targetY = 524;
    if (!animate) {
      this.ladyLlewSprite.setPosition(targetX, targetY).setDepth(targetY);
      if (this.ladyLlewShadow) {
        this.ladyLlewShadow.setPosition(targetX, targetY - 2).setAlpha(1).setDepth(targetY - 1);
      }
      return;
    }
    this.tweens.add({
      targets: this.ladyLlewSprite,
      x: targetX,
      y: targetY,
      duration: 420,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        if (!this.ladyLlewSprite) return;
        this.ladyLlewSprite.setDepth(this.ladyLlewSprite.y);
        if (this.ladyLlewShadow) {
          this.ladyLlewShadow
            .setPosition(this.ladyLlewSprite.x, this.ladyLlewSprite.y - 2)
            .setDepth(this.ladyLlewSprite.y - 1);
        }
      },
    });
    if (this.ladyLlewShadow) {
      this.tweens.add({
        targets: this.ladyLlewShadow,
        alpha: 1,
        duration: 380,
        ease: 'Quad.easeOut',
      });
    }
  }

  private applyBindingToCharacters(animateCast: boolean): void {
    if (this.magicBindVisuals.length > 0) return;
    const targets: Array<{ sp: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; struggle: boolean }> = [];
    if (this.ladyLlewSprite) targets.push({ sp: this.ladyLlewSprite, struggle: true });
    if (this.sullivanSprite) {
      if (this.edmundSprite) {
        const faceDir: FacingDirection = this.edmundSprite.x < this.sullivanSprite.x ? 'left' : 'right';
        this.sullivanFacing = faceDir;
        this.applyHeroFacing(this.sullivanSprite, 'sullivan', faceDir, false, false);
      }
      targets.push({ sp: this.sullivanSprite, struggle: true });
    }
    if (targets.length === 0) return;

    if (animateCast) {
      audioManager.playSfx('ward');
      audioManager.playBgm('greaves_binding');
      // Subtle arcane flash from Edmund's hand toward both targets
      if (this.edmundSprite) {
        const castGlow = this.add
          .image(this.edmundSprite.x + 18, this.edmundSprite.y - 82, 'soft_glow')
          .setTint(0xc8beff)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.4)
          .setAlpha(0.85)
          .setDepth(this.edmundSprite.y + 8);
        this.tweens.add({
          targets: castGlow,
          scale: 2.5,
          alpha: 0,
          duration: 540,
          ease: 'Quad.easeOut',
          onComplete: () => castGlow.destroy(),
        });
      }
    }

    for (const entry of targets) {
      const sp = entry.sp;
      const ringBottom = this.add
        .image(sp.x, sp.y - 8, 'veiled_rune_ring')
        .setTint(0xb6a4ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(animateCast ? 0.14 : 0.46, animateCast ? 0.06 : 0.2)
        .setAlpha(animateCast ? 0.1 : 0.82)
        .setDepth(sp.y + 2);
      const ringMid = this.add
        .image(sp.x, sp.y - 76, 'veiled_rune_ring')
        .setTint(0xd8ceff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(animateCast ? 0.12 : 0.36, animateCast ? 0.05 : 0.13)
        .setAlpha(animateCast ? 0.1 : 0.78)
        .setDepth(sp.y + 4);
      const glow = this.add
        .image(sp.x, sp.y - 72, 'soft_glow')
        .setTint(0x9fb8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(animateCast ? 0.4 : 1.35)
        .setAlpha(animateCast ? 0.05 : 0.36)
        .setDepth(sp.y + 1);
      const bands = this.add.graphics().setDepth(sp.y + 5);

      this.magicBindVisuals.push({
        target: sp,
        ringBottom,
        ringMid,
        bands,
        glow,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        struggle: entry.struggle,
        baseX: sp.x,
      });

      if (animateCast) {
        this.tweens.add({
          targets: ringBottom,
          scaleX: 0.46,
          scaleY: 0.2,
          alpha: 0.82,
          duration: 420,
          ease: 'Back.easeOut',
        });
        this.tweens.add({
          targets: ringMid,
          scaleX: 0.36,
          scaleY: 0.13,
          alpha: 0.78,
          duration: 460,
          ease: 'Back.easeOut',
        });
        this.tweens.add({
          targets: glow,
          scale: 1.35,
          alpha: 0.36,
          duration: 440,
          ease: 'Quad.easeOut',
        });
      }
    }
  }

  private spawnEdmundInDrawingRoom(animateTeleport: boolean): void {
    if (this.edmundSprite) return;
    const evX = 350;
    const evY = 562;

    this.edmundShadow = this.add
      .image(evX, evY - 2, 'ground_shadow')
      .setScale(0.84, 0.64)
      .setAlpha(animateTeleport ? 0 : 1)
      .setDepth(evY - 1);

    const edmundTex = this.textures.exists('edmund_battle_left') ? 'edmund_battle_left' : 'npc_edmund_ashworth';
    if (this.textures.exists(edmundTex)) {
      this.edmundSprite = this.add
        .image(evX, evY, edmundTex)
        .setOrigin(0.5, 1)
        .setScale(this.edmundDrawingRoomScale)
        .setFlipX(edmundTex === 'edmund_battle_left')
        .setAlpha(animateTeleport ? 0 : 1)
        .setDepth(evY);
    }

    this.blockers.push({ x: evX - 18, y: evY - 16, w: 36, h: 24 });
    this.interactives.push({
      id: 'drawing_edmund_ashworth',
      x: evX,
      y: evY + 8,
      radius: 92,
      label: 'Speak with Graham Greaves',
      onInteract: () => this.openEdmundPostEntranceDialogue(),
    });

    if (animateTeleport && this.edmundSprite && this.edmundShadow) {
      audioManager.playSfx('arcane_teleport');
      const ring = this.add
        .image(evX, evY - 22, 'veiled_rune_ring')
        .setTint(0xc8d8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.28, 0.14)
        .setAlpha(0.85)
        .setDepth(evY + 2);
      const glow = this.add
        .image(evX, evY - 78, 'soft_glow')
        .setTint(0xdce6ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.8)
        .setAlpha(0.7)
        .setDepth(evY + 3);

      this.tweens.add({
        targets: ring,
        scaleX: 0.92,
        scaleY: 0.44,
        alpha: 0,
        duration: 720,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
      this.tweens.add({
        targets: glow,
        scale: 2.8,
        alpha: 0,
        duration: 680,
        ease: 'Quad.easeOut',
        onComplete: () => glow.destroy(),
      });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const wisp = this.add
          .image(evX + Math.cos(ang) * 24, evY - 20 + Math.sin(ang) * 10, 'memory_wisp')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(Phaser.Math.FloatBetween(0.32, 0.56))
          .setAlpha(0.85)
          .setDepth(evY + 4);
        this.tweens.add({
          targets: wisp,
          x: wisp.x + Math.cos(ang) * 26,
          y: wisp.y - Phaser.Math.Between(70, 130),
          alpha: 0,
          duration: 780,
          ease: 'Sine.easeOut',
          onComplete: () => wisp.destroy(),
        });
      }

      this.tweens.add({
        targets: [this.edmundSprite, this.edmundShadow],
        alpha: 1,
        duration: 560,
        ease: 'Quad.easeOut',
      });
    }
  }

  private openLadyLlewDialogue(): void {
    if (this.drawingRoomSequenceActive || this.transitioning) return;
    audioManager.playSfx('click');
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    if (gameStore.seenStoryBeats.has('mercy_mission_edmund_entrance')) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Lady Elenora Llew • Bound in Arcane Light',
        portrait: 'lady_llew',
        speakerTone: 'llew',
        body:
          'Lady Elenora stands rigid before her green velvet armchair, luminous silver-violet rings holding her arms pinned neatly to her sides. Even trapped, her chin remains lifted in cold fury as she glares across the rug at Graham Greaves.\n\n' +
          '"Lord Greaves—unhand me at once! Binding a lady in her own drawing room is beyond the pale, even for you, Gray!"',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }

    // Face the party toward Lady Llew in her armchair
    this.playerFacing = 'right';
    this.facingRight = true;
    this.companionFacing = 'right';
    this.sullivanFacing = 'right';
    this.applyHeroFacing(this.player, 'brent', 'right', false, false);
    this.applyHeroFacing(this.companion, 'path', 'right', false, false);
    if (this.sullivanSprite) {
      this.applyHeroFacing(this.sullivanSprite, 'sullivan', 'right', false, false);
    }

    // Step 1: Lady Llew's mild disdain for Brent's attire & measured surprise at Sullivan
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Lady Elenora Llew • Drawing Room',
      portrait: 'lady_llew',
      speakerTone: 'llew',
      body:
        'Seated rigidly upright in her forest-green velvet armchair, Lady Elenora Llew studies the approaching guests down the sharp line of her nose. Her gaze lingers briefly—and with unmistakable disdain—on Brent\'s weathered red coat, buckled leather straps, and road-dusted boots.\n\n' +
        '"Good heavens... young Branwen, I presume. Your mother ought to be ashamed to see you dressed that way in a civil drawing room. Honestly, do the guilds no longer teach boys the difference between a parlor and a muddy stable?"\n\n' +
        'Her narrow, perceptive eyes shift to Sullivan, and a flicker of measured surprise crosses her sharp contours: "And you actually came—beneath my own roof, no less—after I set my sons to capture you. Either you possess a remarkable measure of nerve, or very little regard for your own skin."',
      actions: [
        {
          label: 'Hear Sullivan\'s Reply',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            // Step 2: Sullivan speaks civilly in return
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Sullivan • Drawing Room',
              portrait: 'sullivan',
              speakerTone: 'sullivan',
              body:
                'Sullivan steps forward half a pace and inclines his head in a poised, unhurried bow—no bitterness in his posture, only quiet old-world courtesy.\n\n' +
                '"Good afternoon, Lady Llew. I hold no grudge against a mother who reached for whatever remedy she thought remained to her. Your sons acted out of devotion, however fiercely, and my companions and I did not travel all this road to trade grievances. If I may be of service to your house, I am glad to stand here."',
              actions: [
                {
                  label: 'Listen to Lady Llew',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    // Step 3: She recognizes his noble bearing & admits her Memory Plague with vulnerability
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Lady Elenora Llew • Drawing Room',
                      portrait: 'lady_llew',
                      speakerTone: 'llew',
                      body:
                        'Lady Elenora\'s sharp brows lift a fraction, her gaze softening with genuine, startled recognition as she takes in his carriage, his measured cadence, and the quiet grace of his bow.\n\n' +
                        '"...Well. That poise is not learned on any common road. Wherever you came from, Sullivan, you carry the bearing and mannerisms of nobility—far better than half the lords who dine at my table."\n\n' +
                        'For a rare moment, her rigid shoulders drop by an inch, and the formidable mask parts to reveal a fragile, quiet fear beneath. "I will not waste your time with pride, then. I have fallen ill with the Memory Plague. It feels like... watching ink wash slowly from old parchment. First a date slips away, then the sound of a laugh, then the very lines of my late husband\'s face—leaving only cold, blank silence where a whole life used to be."\n\n' +
                        'She draws a slow, steady breath and meets Sullivan\'s eyes directly: "I know I have no right to ask anything of you after what I ordered. Still... I am asking. Please—can you help me?"',
                      actions: [
                        {
                          label: 'Sullivan Agrees to Try',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:close-dialogue');
                            this.playSullivanHealingCutscene();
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

  private playSullivanHealingCutscene(): void {
    this.drawingRoomSequenceActive = true;
    this.dialogueOpen = true;
    gameEvents.emit('ui:play-cutscene', {
      panels: SULLIVAN_HEAL_LADY_LLEW_CUTSCENE_PANELS,
      finishLabel: 'Return to the Drawing Room',
      onComplete: () => {
        if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'drawing_room') return;
        this.drawingRoomSequenceActive = true;
        // Brief pause after the cutscene ends before Edmund Ashworth teleports in across the room
        this.time.delayedCall(1100, () => {
          if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'drawing_room') return;
          this.triggerEdmundEntrance();
        });
      },
    });
  }

  private triggerEdmundEntrance(): void {
    audioManager.playBgm('edmund_ashworth');
    this.spawnEdmundInDrawingRoom(true);
    this.standUpLadyLlew(true);

    // Turn the party toward the other side of the Drawing Room as Edmund appears
    this.playerFacing = 'left';
    this.facingRight = false;
    this.companionFacing = 'left';
    this.sullivanFacing = 'left';
    this.applyHeroFacing(this.player, 'brent', 'left', false, false);
    this.applyHeroFacing(this.companion, 'path', 'left', false, false);
    if (this.sullivanSprite) {
      this.applyHeroFacing(this.sullivanSprite, 'sullivan', 'left', false, false);
    }

    // Turn all three Llew brothers toward Graham (who appeared on the left side at x=350)
    const grahamX = this.edmundSprite?.x ?? 350;
    for (const bro of this.brotherVisuals) {
      if (!bro.sprite?.active) continue;
      const faceLeft = grahamX < bro.sprite.x;
      if (bro.id === 'pemberton' && this.textures.exists('pemberton_unarmed')) {
        bro.sprite.setTexture('pemberton_unarmed');
        // pemberton_unarmed faces right natively, so flipX=true faces left toward Graham
        bro.sprite.setFlipX(faceLeft);
      } else if (bro.id === 'hawke' && this.textures.exists('hawke_unarmed')) {
        bro.sprite.setTexture('hawke_unarmed');
        // hawke_unarmed faces left natively, so flipX=false faces left toward Graham
        bro.sprite.setFlipX(!faceLeft);
      } else {
        // orion_unarmed_front faces left natively, so flipX=false faces left toward Graham
        bro.sprite.setFlipX(!faceLeft);
      }
    }

    // Float exclamation marks (!) right above everyone's heads except Graham's
    const spawnExclamation = (
      target: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image | null,
      delayMs: number,
      visibleHeadRatio = 0.94
    ) => {
      if (!target?.active) return;
      this.time.delayedCall(delayMs, () => {
        if (!target.active || !this.scene.isActive('LlewMansionScene')) return;
        const headY = target.y - target.displayHeight * visibleHeadRatio - 8;
        const mark = this.add
          .text(target.x, headY + 10, '!', {
            fontFamily: 'Arial, Helvetica, sans-serif',
            fontSize: '34px',
            fontStyle: 'bold',
            color: '#fff2a8',
            stroke: '#4a1410',
            strokeThickness: 6,
          })
          .setOrigin(0.5, 1)
          .setScale(0.3)
          .setAlpha(0)
          .setDepth(2400);
        this.tweens.add({
          targets: mark,
          y: headY,
          scale: 1.15,
          alpha: 1,
          duration: 210,
          ease: 'Back.easeOut',
          onComplete: () => {
            this.tweens.add({
              targets: mark,
              scale: 1.0,
              duration: 140,
              ease: 'Sine.easeOut',
              onComplete: () => {
                this.time.delayedCall(1550, () => {
                  if (!mark.active) return;
                  this.tweens.add({
                    targets: mark,
                    y: headY - 10,
                    alpha: 0,
                    duration: 360,
                    ease: 'Quad.easeIn',
                    onComplete: () => mark.destroy(),
                  });
                });
              },
            });
          },
        });
      });
    };

    // Account for transparent top padding in each sprite's texture so every '!' sits right above the character's head
    spawnExclamation(this.player, 180, 0.6);
    spawnExclamation(this.companion, 230, 0.71);
    spawnExclamation(this.sullivanSprite, 270, 0.99);
    spawnExclamation(
      this.ladyLlewSprite,
      320,
      this.ladyLlewSprite?.texture?.key === 'npc_lady_llew_standing' ? 0.55 : 0.99
    );
    this.brotherVisuals.forEach((bro, idx) => {
      const ratio = bro.id === 'hawke' ? 0.86 : bro.id === 'orion' ? 0.94 : 0.98;
      spawnExclamation(bro.sprite, 260 + idx * 70, ratio);
    });

    // Give players 3 full seconds to register Graham's arrival before dialogue begins
    this.time.delayedCall(3000, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'drawing_room') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Graham Greaves • Drawing Room',
        portrait: 'edmund_ashworth',
        speakerTone: 'sullivan',
        body:
          'A quiet shimmer of silver-pale air settles across the opposite side of the Drawing Room, and without a sound of footsteps or an opening door, a calm, middle-aged man stands effortlessly beside the edge of the rug. His garments are simple, well-tailored charcoal wool—finer than common folk, yet wholly free of noble flash—and his relaxed, unhurried poise carries the unmistakable stillness of deep arcane power.\n\n' +
          'He offers the startled room an easy, composed half-smile and speaks in a level, unpretentious voice:\n\n' +
          '"No need to look. I am right here."',
        actions: [
          {
            label: 'Hear Lady Llew\'s Response',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Lady Elenora Llew • Drawing Room',
                portrait: 'lady_llew',
                speakerTone: 'llew',
                body:
                  'Lady Elenora rises smoothly from her green velvet armchair, standing straight as a blade with her slender hands clasped before her waist. Her sharp brow arches—not in alarm at a stranger, but in exasperated, unmistakable familiarity.\n\n' +
                  '"Really, Lord Greaves—must you make a habit of stepping straight into my abode without prior permission? Honestly, Gray, even for an old acquaintance of House Llew, arriving in a lady\'s drawing room without so much as sending word through the steward is dreadfully poor form."',
                actions: [
                  {
                    label: 'Hear Graham\'s Reply',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Graham Greaves • Drawing Room',
                        portrait: 'edmund_ashworth',
                        speakerTone: 'sullivan',
                        body:
                          'Graham lets out a soft, unhurried chuckle, taking her scolding with easy, laid-back humor as he tilts his head toward her.\n\n' +
                          '"My humblest apologies, Elenora. I did consider knocking at the front door, truly—but your steward looked as though one more unannounced visitor today might finish him off, and I hate to be a burden on the staff. Besides, the tea was already going cold."',
                        actions: [
                          {
                            label: 'Hear the Llew Brothers',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'The Llew Brothers • Drawing Room',
                                portrait: 'llew_trio',
                                speakerTone: 'llew',
                                body:
                                  'Beside the tall parlor window, all three Llew brothers exchange stunned, bewildered glances. Pemberton steps half a pace forward, his brow knitted in disbelief.\n\n' +
                                  'Pemberton: "Hold on—Mother, who is this man? \'Lord Greaves\'? You even called him \'Gray\'—you speak as though you have known him for years, yet none of us have ever heard his name—"\n\n' +
                                  'Hawke: "Seriously, Mother—how do you even know a mage who just stepped out of thin air into our drawing room—"\n\n' +
                                  'Orion: "Wait, Mother, is he a friend of Father\'s, or—"',
                                actions: [
                                  {
                                    label: 'Listen to Lady Llew',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Lady Elenora Llew • Drawing Room',
                                        portrait: 'lady_llew',
                                        speakerTone: 'llew',
                                        body:
                                          'Lady Elenora raises a single slender hand, her sharp voice snapping across the parlor like a riding crop and cutting all three brothers off mid-sentence without a shred of explanation.\n\n' +
                                          '"That is quite enough, all three of you. Since when do I answer to my sons regarding my own acquaintances? Hold your tongues and mind your manners while the adults finish speaking."\n\n' +
                                          'Pemberton\'s mouth snaps shut in stung silence, Orion blinks and retreats half a step, and Hawke mutters under his breath—none of them daring to press the question further.',
                                        actions: [
                                          {
                                            label: 'Hear Graham Greaves',
                                            primary: true,
                                            onClick: () => {
                                              audioManager.playSfx('click');
                                              gameEvents.emit('ui:show-dialogue', {
                                                speaker: 'Graham Greaves • Drawing Room',
                                                portrait: 'edmund_ashworth',
                                                speakerTone: 'sullivan',
                                                body:
                                                  'The laid-back humor fades from Graham Greaves\'s grey eyes. He does not raise his voice or lose his quiet, composed posture, yet the easy warmth drains swiftly from the room as his steady gaze rests upon Lady Llew.\n\n' +
                                                  '"Since we are speaking as adults, Elenora, let us stop skirting around the edges of our deal. You were meant to have Sullivan captured for me—not merely brought here for your own sake. Trying to bypass our agreement by summoning him beneath your roof on your own does not sit well with me."',
                                                actions: [
                                                  {
                                                    label: 'Continue',
                                                    primary: true,
                                                    onClick: () => {
                                                      audioManager.playSfx('click');
                                                      gameEvents.emit('ui:close-dialogue');
                                                      this.triggerEdmundBindingSequence();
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
    });
  }

  private triggerEdmundBindingSequence(): void {
    this.drawingRoomSequenceActive = true;
    this.applyBindingToCharacters(true);

    // Pause 2 seconds after casting the binding spell before dialogue resumes
    this.time.delayedCall(2000, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'drawing_room') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Graham Greaves • Drawing Room',
        portrait: 'edmund_ashworth',
        speakerTone: 'sullivan',
        body:
          'With a single, unhurried flick of his fingers, luminous bands of silver-violet light snap cleanly around both Lady Llew and Sullivan, locking them fast where they stand. Neither can take a step.\n\n' +
          'Graham\'s steady grey eyes linger on Sullivan with quiet, genuine interest—composed, unhurried, and unmistakably formidable: "Still, seeing you try to mend her mind just now was worth the trip. You have a great deal of promise, Sullivan—far more than you realize, and far too much to waste wandering muddy roads without proper guidance. I want to speak with you personally. There is much I could teach you."',
        actions: [
          {
            label: 'See Sullivan Resist',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Sullivan • Bound in Arcane Light',
                portrait: 'sullivan',
                speakerTone: 'sullivan',
                body:
                  'Sullivan strains hard against the glowing bands coiled tightly around his shoulders and wrists, faint sparks of his own silver-indigo magic flaring and sputtering against the weave—yet the binding holds fast without yielding a single inch.\n\n' +
                  '"Nngh—! Release Lady Llew at once! I cannot... the weave will not budge—who are you, and what do you want with us?!"',
                actions: [
                  {
                    label: 'Llew Brothers Step Forward',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'The Llew Brothers • Drawing Room',
                        portrait: 'llew_trio',
                        speakerTone: 'llew',
                        body:
                          'Seeing their mother locked fast in glowing arcane light snaps the last of the brothers\' restraint. Pemberton whips free his twin rapiers, Orion hefts his heavy battleaxe from his belt sling, and Hawke draws his broadsword in a single defiant surge across the parlor rug!\n\n' +
                          'Pemberton: "Release our mother this instant, whoever you are! No sorcerer binds Lady Llew beneath our own roof!"\n\n' +
                          'Orion: "Move aside, Branwen—he\'s ours!"\n\n' +
                          'Hawke: "Together, boys—break his concentration!"',
                        actions: [
                          {
                            label: 'Fight Graham Greaves (Play as the Llew Brothers)',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameStore.seenStoryBeats.add('mercy_mission_edmund_entrance');
                              void gameStore.saveNow();
                              gameEvents.emit('ui:close-dialogue');
                              this.transitioning = true;
                              this.cameras.main.fadeOut(380, 12, 10, 16);
                              this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                const sulBind = this.magicBindVisuals.find((b) => b.target === this.sullivanSprite);
                                const sullivanPos = this.sullivanSprite
                                  ? {
                                      x: sulBind ? sulBind.baseX : this.sullivanSprite.x,
                                      y: this.sullivanSprite.y,
                                    }
                                  : null;
                                const sullivanFlipX = this.sullivanSprite ? this.sullivanSprite.flipX : true;
                                this.scene.start('LlewEdmundBattleScene', {
                                  returnPos: this.returnPos,
                                  sullivanPos,
                                  sullivanFlipX,
                                });
                              });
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

  private triggerPostEdmundBattleSequence(): void {
    this.drawingRoomSequenceActive = true;
    this.playerFacing = 'left';
    this.facingRight = false;
    this.companionFacing = 'left';
    this.applyHeroFacing(this.player, 'brent', 'left', false, false);
    this.applyHeroFacing(this.companion, 'path', 'left', false, false);

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Graham Greaves • Drawing Room',
      portrait: 'edmund_ashworth',
      speakerTone: 'sullivan',
      body:
        'Pemberton, Orion, and Hawke kneel heavily upon the patterned rug, bruised and breathing hard from the futile clash. Across the parlor, Graham Greaves stands precisely where he stood before—not a crease out of place in his charcoal coat, calm, collected, and hardly disturbed.\n\n' +
        'He looks down at the kneeling brothers with quiet, unhurried detachment: "See how quickly steel is drawn the moment something unfamiliar enters the room? This is simply the way of those who do not understand the ancient powers flowing through the world."\n\n' +
        'Then Graham\'s steady grey eyes turn directly to Sullivan, his tone softening into earnest, composed conviction: "I wish to change this, Sullivan. Our kind—and all who carry older gifts—deserve a world of true equality, not fear and chains. That is why I came to speak with you."',
      actions: [
        {
          label: 'Continue',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            this.teleportOutDrawingRoomBrothers();
          },
        },
      ],
    } as DialoguePayload);
  }

  private teleportOutDrawingRoomBrothers(): void {
    this.drawingRoomSequenceActive = true;
    audioManager.playSfx('ward');

    for (const bv of this.brotherVisuals) {
      const ring = this.add
        .image(bv.sprite.x, bv.sprite.y - 16, 'veiled_rune_ring')
        .setTint(0xc8beff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.24, 0.12)
        .setAlpha(0.9)
        .setDepth(bv.sprite.y + 6);
      this.tweens.add({
        targets: ring,
        scaleX: 0.78,
        scaleY: 0.34,
        alpha: 0,
        duration: 640,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
      this.tweens.add({
        targets: [bv.sprite, bv.shadow],
        alpha: 0,
        duration: 520,
        ease: 'Quad.easeIn',
        onComplete: () => {
          bv.sprite.setVisible(false);
          bv.shadow.setVisible(false);
        },
      });
    }

    gameStore.seenStoryBeats.add('mercy_mission_brothers_imprisoned');

    this.time.delayedCall(1650, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'drawing_room') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Graham Greaves • Drawing Room',
        portrait: 'edmund_ashworth',
        speakerTone: 'sullivan',
        body:
          'With a quiet, effortless gesture, luminous silver-violet rings flare beneath Pemberton, Orion, and Hawke—and in a single breath, all three brothers vanish from the Drawing Room, spirited straight down into a holding cell in the mansion\'s underground cellar.\n\n' +
          '"There," Graham remarks mildly, lowering his hand. "Somewhere quiet downstairs where they can catch their breath without interrupting."',
        actions: [
          {
            label: 'Brent & Path Step Forward to Help Sullivan',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent & Path • Drawing Room',
                portrait: 'duo',
                speakerTone: 'brent',
                body:
                  'Brent steps sharply forward, hand flying to his silver rapier as Path plants his oak staff beside him, both moving to intercept Graham and shield Sullivan.\n\n' +
                  'Brent: "Hold it right there! You\'re not taking Sullivan anywhere—let him and Lady Llew go!"\n\n' +
                  'Path: "Cutlass, watch his hands—he\'s weaving another spell!"',
                actions: [
                  {
                    label: 'Brace Against Graham\'s Spell',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Graham Greaves • Drawing Room',
                        portrait: 'edmund_ashworth',
                        speakerTone: 'sullivan',
                        body:
                          'Graham regards Brent and Path with calm, almost fond patience, lifting two unhurried fingers as pale silver-violet light coils beneath their boots.\n\n' +
                          '"Brave—and terribly loyal. You two may wait downstairs in the cellar as well, where no one gets hurt while Sullivan and I finish our conversation."',
                        actions: [
                          {
                            label: 'Continue',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:close-dialogue');
                              this.teleportPartyToUndergroundCellar();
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

  private teleportPartyToUndergroundCellar(): void {
    this.transitioning = true;
    this.stayingInMansion = true;
    audioManager.playSfx('ward');

    for (const sp of [this.player, this.companion]) {
      const ring = this.add
        .image(sp.x, sp.y - 16, 'veiled_rune_ring')
        .setTint(0xc8beff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(0.22, 0.1)
        .setAlpha(0.95)
        .setDepth(sp.y + 8);
      this.tweens.add({
        targets: ring,
        scaleX: 0.9,
        scaleY: 0.4,
        alpha: 0,
        duration: 580,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
    }

    gameStore.seenStoryBeats.add('mercy_mission_trapped_in_cellar');
    gameStore.quest.sullivanJoined = false;
    void gameStore.saveNow();
    gameStore.emitHudUpdate();

    this.time.delayedCall(420, () => {
      this.cameras.main.fadeOut(520, 10, 10, 18);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.scene.restart({
          roomId: 'cellar_cells',
          returnPos: this.returnPos,
          spawnPos: { x: 725, y: 448 },
          facing: 'down',
        });
      });
    });
  }

  private cellarCell1Door: Phaser.GameObjects.Image | null = null;
  private cellarCell2Door: Phaser.GameObjects.Image | null = null;
  private cellarFullWalkablePoly: Point2D[] = [];

  private createCellDoor(
    texKey: string,
    hingeX: number,
    midY: number,
    depth: number,
    initiallyOpen: boolean
  ): Phaser.GameObjects.Image | null {
    const key = this.textures.exists(texKey) ? texKey : 'prop_cellar_cell_door';
    if (!this.textures.exists(key)) return null;
    const door = this.add.image(hingeX, midY, key).setOrigin(1, 0.5).setScale(1).setDepth(depth);
    const closedScaleX = door.scaleX;
    door.setData('closedScaleX', closedScaleX);
    if (initiallyOpen) {
      door.setScale(closedScaleX * 0.22, door.scaleY).setAngle(-2);
    }
    return door;
  }

  private openCellDoor(door: Phaser.GameObjects.Image | null, animate = true): void {
    if (!door || !door.active) return;
    const closedScaleX = (door.getData('closedScaleX') as number | undefined) ?? door.scaleX;
    const targetScaleX = closedScaleX * 0.22;
    if (!animate) {
      door.setScale(targetScaleX, door.scaleY).setAngle(-2);
      return;
    }
    this.tweens.killTweensOf(door);
    this.tweens.add({
      targets: door,
      scaleX: targetScaleX,
      angle: -2,
      duration: 620,
      ease: 'Back.easeOut',
    });
  }

  private getBrotherStandSpec(id: 'pemberton' | 'orion' | 'hawke'): {
    frontTex: string;
    walkAnim: string;
    scale: number;
  } {
    if (id === 'pemberton') {
      return { frontTex: 'pemberton_unarmed_front', walkAnim: 'pemberton-unarmed-walk', scale: 0.54 };
    }
    if (id === 'orion') {
      return { frontTex: 'orion_unarmed_front', walkAnim: 'orion-walk', scale: 0.50 };
    }
    return { frontTex: 'hawke_unarmed_front', walkAnim: 'hawke-unarmed-walk', scale: 0.46 };
  }

  private walkBrotherTo(
    bv: { id: 'pemberton' | 'orion' | 'hawke'; sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image },
    destX: number,
    destY: number,
    duration: number,
    onArrive?: () => void
  ): void {
    const spec = this.getBrotherStandSpec(bv.id);
    const dx = destX - bv.sprite.x;
    const facingRight = dx >= 0;
    // All three brother walk sheets natively face right, so flipX only when walking left
    bv.sprite.setScale(spec.scale).setFlipX(!facingRight);
    if (this.anims.exists(spec.walkAnim)) {
      bv.sprite.play(spec.walkAnim);
    }
    this.tweens.add({
      targets: bv.sprite,
      x: destX,
      y: destY,
      duration,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        bv.sprite.setDepth(bv.sprite.y);
        bv.shadow.setPosition(bv.sprite.x, bv.sprite.y - 2).setDepth(bv.sprite.y - 1);
      },
      onComplete: () => {
        if (bv.sprite.anims.isPlaying) bv.sprite.anims.stop();
        if (onArrive) {
          onArrive();
        } else if (this.textures.exists(spec.frontTex)) {
          bv.sprite.setTexture(spec.frontTex).setScale(spec.scale).setFlipX(false);
        }
      },
    });
  }

  private triggerJailBreakCellarIntro(): void {
    this.drawingRoomSequenceActive = true;
    audioManager.playSfx('click');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew • Nearby Holding Cell',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'A flash of silver-violet light fades, leaving Brent and Path locked behind heavy iron bars in the damp stone cellar beneath the mansion. Across the cobble corridor in the neighboring cell, Pemberton paces furiously, bruised and livid from losing the fight.\n\n' +
        '"Blast that man!! I don\'t know who Lord Greaves is—or what hold he thinks he has over this house—but I will NOT stand by and let some sorcerer double-cross House Llew and kidnap my mother! First he knocks us flat without breaking a sweat, and now he locks us in our own cellar?!"',
      actions: [
        {
          label: 'Listen to Orion & Hawke',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Orion Llew • Nearby Holding Cell',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Orion rests a steady hand on his brother\'s shoulder, trying to be the calming voice in the damp vault while glancing quietly toward Hawke crouched beside their cell lock.\n\n' +
                '"Easy, Pem—banging your fist on iron bars isn\'t going to bend them, and yelling won\'t get Mother back any faster. Take a breath. We\'re all sore from taking that spell to the chest, yeah, but losing our heads won\'t break us out of here."',
              actions: [
                {
                  label: 'Watch Hawke at the Lock',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Hawke Llew • Picking the Lock',
                      portrait: 'hawke',
                      speakerTone: 'llew',
                      body:
                        'Hawke kneels quietly at the iron lockplate while his brothers look on, a bent brass waistcoat clasp wedged into the keyhole as he works the tumblers with nimble fingers.\n\n' +
                        '"Relax, Pem—while you were busy giving a speech to the stonework, some of us were actually doing something useful. Just hold steady... one more pin... and—"',
                      actions: [
                        {
                          label: '*Click* — Cell Door Opens!',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('dice_win');
                            this.openCellDoor(this.cellarCell1Door, true);
                            const hawkeVis = this.brotherVisuals.find((b) => b.id === 'hawke');
                            if (hawkeVis && this.textures.exists('hawke_unarmed_front')) {
                              hawkeVis.sprite.setTexture('hawke_unarmed_front').setScale(0.46);
                            }
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Hawke & Pemberton • Underground Cellar',
                              portrait: 'llew_trio',
                              speakerTone: 'llew',
                              body:
                                'A crisp metallic *click* echoes through the stone vault as the iron bolt slides back and the Llew brothers\' cell door swings ajar! Hawke hops to his feet, beaming proudly as he twirls the bent clasp between his fingers.\n\n' +
                                'Hawke: "Ha! Still got it—one waistcoat clasp and three seconds of finesse! Told you those tavern nights weren\'t wasted, Pem!"\n\n' +
                                'Pemberton stares at the open cell door, his jaw working before he exhales sharply and straightens his collar: "...I despise admitting it, Hawke, truly—yet your baser skills are sometimes useful. Come on—let\'s get upstairs."',
                              actions: [
                                {
                                  label: 'Watch the Brothers Walk Past',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:close-dialogue');
                                    this.playBrothersWalkPastAndUnlockBrent();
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
  }

  private playBrothersWalkPastAndUnlockBrent(): void {
    this.drawingRoomSequenceActive = true;
    const targets: Record<'pemberton' | 'orion' | 'hawke', { x: number; y: number }> = {
      pemberton: { x: 645, y: 552 },
      orion: { x: 718, y: 572 },
      hawke: { x: 785, y: 540 },
    };

    for (const bv of this.brotherVisuals) {
      const dest = targets[bv.id];
      this.walkBrotherTo(bv, dest.x, dest.y, 1080);
    }

    this.time.delayedCall(1180, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'cellar_cells') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Pemberton & Orion • Outside Your Cell',
        portrait: 'llew_trio',
        speakerTone: 'llew',
        body:
          'The three Llew brothers stride out of their cell and walk right past Brent and Path\'s locked iron bars—then slow to a halt just outside the doorway, peering in with unmistakable snark.\n\n' +
          'Pemberton smirks dryly, folding his arms: "Well, well—look who is sitting behind bars now, Branwen. Tempting as it is to leave a rival Hunter locked down here while we settle House Llew\'s affairs ourselves..."\n\n' +
          'Orion chuckles wryly, glancing back up the cellar stairs: "Yeah, Pem—though \'Gray\' did toss all three of us across the rug without wrinkling his sleeves. Leaving extra blades behind might not be the smartest move."',
        actions: [
          {
            label: 'Hear Hawke',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              audioManager.playSfx('dice_win');
              gameEvents.emit('ui:close-dialogue');
              this.openCellDoor(this.cellarCell2Door, true);
              if (this.cellarFullWalkablePoly.length >= 3) {
                this.walkablePolygon = [...this.cellarFullWalkablePoly];
              }
              gameStore.seenStoryBeats.add('jail_break_cellar_intro');
              gameStore.seenStoryBeats.add('jail_break_cells_unlocked');
              void gameStore.saveNow();
              gameStore.emitHudUpdate();

              // Brief pause after Hawke picks Brent & Path's lock so the player sees the cell door swing open
              this.time.delayedCall(950, () => {
                if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'cellar_cells') return;
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Hawke Llew • Unlocking Your Cell',
                  portrait: 'hawke',
                  speakerTone: 'llew',
                  body:
                    'Hawke lets out a dramatic huff, rolls his eyes at his brothers, and steps right up to Brent and Path\'s lockplate with his bent clasp. Two quick twists later, a crisp *click* echoes through the cellar and the iron cell door swings wide open!\n\n' +
                    'Hawke straightens with a lopsided grin, pointing a finger straight at Brent: "Honestly, you\'d be down here all night without me. There—you\'re out! Just remember you owe me big for this, Brent—and make sure you tell Finch what a great guy I am next time you see her, got it?"\n\n' +
                    '✦ Story Quest Active: Jail Break — Gather by the cellar fire and plan your escape!',
                  actions: [
                    {
                      label: 'Gather Around the Cellar Fire',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');
                        this.gatherAroundCellarCampfire();
                      },
                    },
                  ],
                } as DialoguePayload);
              });
            },
          },
        ],
      } as DialoguePayload);
    });
  }

  private cellarCampfireSprite: Phaser.GameObjects.Image | null = null;

  private spawnCellarCampfire(): void {
    if (this.cellarCampfireSprite) return;
    const fx = 560;
    const fy = 665;
    this.add.image(fx, fy - 2, 'ground_shadow').setScale(1.35, 0.92).setDepth(fy - 2);
    if (this.textures.exists('props_campfire')) {
      this.cellarCampfireSprite = this.add
        .image(fx, fy, 'props_campfire')
        .setOrigin(0.5, 1)
        .setScale(0.42)
        .setDepth(fy);
    }
    this.addCandleGlow(fx, fy - 28, 0xff9f44, 2.2, 0.48);
    this.blockers.push({ x: fx - 32, y: fy - 26, w: 64, h: 36 });
  }

  private getCellarFireBrotherSpots(): Record<
    'pemberton' | 'orion' | 'hawke',
    { x: number; y: number; tex: string; scale: number; flipX: boolean }
  > {
    return {
      // Pemberton stands (still angry, unarmed), facing right toward Brent & Path
      pemberton: { x: 365, y: 650, tex: 'pemberton_unarmed_front', scale: 0.54, flipX: false },
      // Orion sits cross-legged unarmed on the lower-left side of the fire, facing right
      orion: { x: 436, y: 702, tex: 'orion_sitting', scale: 0.52, flipX: false },
      // Hawke sits cross-legged unarmed on the upper-left side of the fire, facing right
      hawke: { x: 452, y: 622, tex: 'hawke_sitting', scale: 0.43, flipX: false },
    };
  }

  private positionBrothersAtCellarFire(): void {
    const spots = this.getCellarFireBrotherSpots();
    for (const bv of this.brotherVisuals) {
      const s = spots[bv.id];
      if (bv.sprite.anims.isPlaying) bv.sprite.anims.stop();
      if (this.textures.exists(s.tex)) {
        bv.sprite.setTexture(s.tex).setScale(s.scale).setFlipX(s.flipX);
      }
      bv.sprite.setPosition(s.x, s.y).setDepth(s.y);
      bv.shadow.setPosition(s.x, s.y - 2).setDepth(s.y - 1);
    }
  }

  private gatherAroundCellarCampfire(): void {
    this.drawingRoomSequenceActive = true;
    this.partyScriptedWalkActive = true;
    this.partySittingAtFire = false;
    this.spawnCellarCampfire();

    const walkMs = 1250;
    const spots = this.getCellarFireBrotherSpots();

    // Animate Pemberton, Orion, and Hawke walking over to the campfire, then settling into their fire poses
    for (const bv of this.brotherVisuals) {
      const s = spots[bv.id];
      this.walkBrotherTo(bv, s.x, s.y, walkMs, () => {
        if (this.textures.exists(s.tex)) {
          bv.sprite.setTexture(s.tex).setScale(s.scale).setFlipX(s.flipX);
        }
        bv.sprite.setDepth(s.y);
        bv.shadow.setPosition(s.x, s.y - 2).setDepth(s.y - 1);
      });
    }

    // Animate Brent and Path walking out of their cell to the right side of the fire, then sitting down
    const brentX = 692;
    const brentY = 696;
    const pathX = 672;
    const pathY = 624;

    const brentDir: FacingDirection = brentX < this.player.x ? 'left' : 'right';
    this.playerFacing = brentDir;
    this.facingRight = brentDir === 'right';
    this.applyHeroFacing(this.player, 'brent', brentDir, true, false);
    this.tweens.add({
      targets: this.player,
      x: brentX,
      y: brentY,
      duration: walkMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.player.setDepth(this.player.y);
        this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
      },
      onComplete: () => {
        this.partyScriptedWalkActive = false;
        this.partySittingAtFire = true;
        if (this.player.anims.isPlaying) this.player.anims.stop();
        if (this.textures.exists('hero_sitting')) {
          this.player.setTexture('hero_sitting').setScale(0.82).setFlipX(true);
        }
        this.player.setPosition(brentX, brentY).setDepth(brentY);
        this.playerShadow.setPosition(brentX, brentY - 2).setDepth(brentY - 1);
      },
    });

    const pathDir: FacingDirection = pathX < this.companion.x ? 'left' : 'right';
    this.companionFacing = pathDir;
    this.applyHeroFacing(this.companion, 'path', pathDir, true, false);
    this.tweens.add({
      targets: this.companion,
      x: pathX,
      y: pathY,
      duration: walkMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.companion.setDepth(this.companion.y);
        this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
      },
      onComplete: () => {
        if (this.companion.anims.isPlaying) this.companion.anims.stop();
        if (this.textures.exists('healer_sitting')) {
          this.companion.setTexture('healer_sitting').setScale(0.64).setFlipX(true);
        }
        this.companion.setPosition(pathX, pathY).setDepth(pathY);
        this.companionShadow.setPosition(pathX, pathY - 2).setDepth(pathY - 1);
      },
    });

    // Let them sit and rest around the crackling campfire for ~5 seconds before the next dialogue starts
    this.time.delayedCall(walkMs + 5000, () => {
      if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'cellar_cells') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path Dunning • Cellar Campfire',
        portrait: 'path',
        speakerTone: 'path',
        body:
          'Gathering around the crackling cellar fire, Brent, Path, Orion, and Hawke settle onto the flagstones to catch their breath while Pemberton remains standing rigidly beside the flames, arms folded tightly across his chest.\n\n' +
          'Path stares thoughtfully into the embers: "I have never felt magic like that before. Lord Greaves didn\'t even break a sweat—he bound Sullivan and Lady Llew in a heartbeat, turned aside all three of your weapons, and sent all five of us down here with a flick of his hand. Just who is he?"',
        actions: [
          {
            label: 'Hear Pemberton',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Pemberton Llew • Cellar Campfire',
                portrait: 'pemberton',
                speakerTone: 'llew',
                body:
                  'Pemberton stands stiffly beside the fire with his arms crossed, his eyes flashing with bruised pride and simmering anger in the orange light.\n\n' +
                  '"If I knew that, healer, we wouldn\'t be sitting in our own basement! Mother called him \'Lord Greaves\' like an old acquaintance—even called him \'Gray\'—and clearly struck some bargain with him behind our backs to have Sullivan brought to him. I still don\'t know what game he is playing, but nobody humiliates House Llew and takes my mother captive!"',
                actions: [
                  {
                    label: 'Ask About the Cellar',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Brent Branwen • Cellar Campfire',
                        portrait: 'brent',
                        speakerTone: 'brent',
                        body:
                          'Brent glances back over his shoulder at the heavy iron cell bars lining the damp stone vault, blinking in belated disbelief.\n\n' +
                          '"Why do you have a full-blown jail in your cellar?"',
                        actions: [
                          {
                            label: 'Hear Orion & Hawke',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Orion & Hawke • Cellar Campfire',
                                portrait: 'llew_trio',
                                speakerTone: 'llew',
                                body:
                                  'Orion rubs the back of his neck with a sheepish half-smile, glancing away from the iron bars: "It\'s a long story."\n\n' +
                                  'Then he leans forward with his forearms on his knees, frowning into the firelight: "The trouble is, none of us know who Lord Greaves truly is—or why he\'s doing any of this. He has both Mother and Sullivan in his custody now, and he didn\'t leave us so much as a trail of breadcrumbs."\n\n' +
                                  'Hawke glances toward the cellar steps with a grim nod: "So where do we even go next? If we march back upstairs empty-handed, Gray might already be gone—or waiting to toss us right back down here."',
                        actions: [
                          {
                            label: 'Hear Pemberton\'s Plan',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Pemberton Llew • Cellar Campfire',
                                portrait: 'pemberton',
                                speakerTone: 'llew',
                                body:
                                  'Pemberton\'s brow knits sharply as he stares down into the flames, his jaw set in cold determination.\n\n' +
                                  '"We do not go after a mage like that empty-handed. I have heard whispers in old noble circles of ancient artifacts forged specifically to be used against magic users of old. Once we are clear of this cellar, I have contacts who can gather intelligence on Lord Greaves—and pull together the resources to track down both him and such an artifact."',
                                actions: [
                                  {
                                    label: 'Hear Path\'s Hesitation',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Path Dunning • Cellar Campfire',
                                        portrait: 'path',
                                        speakerTone: 'path',
                                        body:
                                          'Path shifts uneasily beside the fire, his fingers tightening slightly around his cloak as a troubled look crosses his face.\n\n' +
                                          '"Wait... ancient artifacts made to counter magic users of old? Pemberton, I know Lord Greaves is formidable, and we need a way to stop him—but reaching for relics built to break magic users... I can\'t help hesitating. We don\'t even know what something like that might do, or who else it could hurt."',
                                        actions: [
                                          {
                                            label: 'Hear Pemberton\'s Accusation',
                                            primary: true,
                                            onClick: () => {
                                              audioManager.playSfx('click');
                                              gameEvents.emit('ui:show-dialogue', {
                                                speaker: 'Pemberton Llew • Cellar Campfire',
                                                portrait: 'pemberton',
                                                speakerTone: 'llew',
                                                body:
                                                  'Pemberton whips his gaze onto Path, his voice biting and sharp as he chides him from across the embers.\n\n' +
                                                  '"Oh, spare me the hesitation, healer! Don\'t tell me you are agreeing with the wrong side simply because you are a magic user yourself! Lord Greaves just humiliated House Llew, bound my mother, and dragged off your own companion—this is hardly the hour for sympathy with his kind!"',
                                                actions: [
                                                  {
                                                    label: 'Hear Path\'s Reply',
                                                    primary: true,
                                                    onClick: () => {
                                                      audioManager.playSfx('click');
                                                      gameEvents.emit('ui:show-dialogue', {
                                                        speaker: 'Path Dunning • Cellar Campfire',
                                                        portrait: 'path',
                                                        speakerTone: 'path',
                                                        body:
                                                          'Path does not bristle or raise his voice; he meets Pemberton\'s glare with steady, quiet gentleness.\n\n' +
                                                          '"That isn\'t true, Pemberton—not at all. I am not siding with Lord Greaves, and I want Sullivan and Lady Llew safely back just as much as you do. I simply believe we should tread carefully with ancient powers we barely understand."',
                                                        actions: [
                                                          {
                                                            label: 'Hear Brent',
                                                            primary: true,
                                                            onClick: () => {
                                                              audioManager.playSfx('click');
                                                              gameEvents.emit('ui:show-dialogue', {
                                                                speaker: 'Brent Branwen • Cellar Campfire',
                                                                portrait: 'brent',
                                                                speakerTone: 'brent',
                                                                body:
                                                                  'Brent shakes his head firmly, rising up slightly on his knees as he meets Pemberton\'s gaze across the crackling embers.\n\n' +
                                                                  '"No, Pemberton—Path is right. I\'m not meddling in ancient magics or chasing old anti-magic relics we barely understand. I want to search for real answers and rescue Sullivan instead."\n\n' +
                                                                  'Brent\'s voice drops, a quiet, heavy sadness crossing his face as he looks down into the fire: "We were doing so much to brighten Sullivan\'s life... helping him work through such a dark past, watching him finally begin to trust the world again—all for it to turn out like this. I can\'t join your journey, Pemberton. Turning aside to hunt ancient weapons feels too much like abandoning my friend."',
                                                                actions: [
                                                                  {
                                                                    label: 'Part Ways — Choose Your Path',
                                                                    primary: true,
                                                                    onClick: () => {
                                                                      audioManager.playSfx('click');
                                                                      this.openJailBreakBranchChoice();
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

  private openJailBreakBranchChoice(): void {
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Parting Ways • Branching Questline',
      portrait: 'duo',
      speakerTone: 'brent',
      body:
        'Pemberton exhales sharply, his pride softening into grudging respect as Orion and Hawke nod quietly across the fire. Both groups agree to part ways once they clear the cellar—House Llew pursuing Pemberton\'s contacts and leads on ancient artifacts, while Brent and Path set out to uncover answers and rescue Sullivan.\n\n' +
        'Choose which branch to follow next:\n' +
        '• Follow Brent and Path — Search for answers to track down Lord Greaves and rescue Sullivan.\n' +
        '• Follow the Llews — Follow Pemberton, Orion, and Hawke out of the cellar to pursue House Llew\'s contacts and ancient artifacts.',
      actions: [
        {
          label: 'Follow Brent and Path',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add('jail_break_campfire_done');
            gameStore.seenStoryBeats.add('jail_break_branch_brent_path');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:close-dialogue');
            this.playBrothersExitCellarAndBrentPathTalk();
          },
        },
        {
          label: 'Follow the Llews',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add('jail_break_campfire_done');
            gameStore.seenStoryBeats.add('jail_break_branch_llew_brothers');
            gameEvents.emit('ui:close-dialogue');
            this.playBrothersExitCellarAndStartLStory();
          },
        },
      ],
    } as DialoguePayload);
  }

  private playBrothersExitCellarAndStartLStory(): void {
    this.drawingRoomSequenceActive = true;
    this.partySittingAtFire = false;
    this.transitioning = true;

    // Stand Brent and Path up by the cellar fire watching the Llew brothers head for the stairs
    const cellarScaleMult = this.getRoomScaleMult();
    this.playerFacing = 'right';
    this.companionFacing = 'right';
    this.facingRight = true;
    this.applyHeroFacing(this.player, 'brent', 'right', false, false);
    this.applyHeroFacing(this.companion, 'path', 'right', false, false);
    this.playerShadow.setScale(0.82 * cellarScaleMult, 0.68 * cellarScaleMult);
    this.companionShadow.setScale(0.88 * cellarScaleMult, 0.7 * cellarScaleMult);
    this.pathTrail = [{ x: this.player.x, y: this.player.y }];

    // Animate Pemberton, Orion, and Hawke walking out of the cellar toward the stairs
    const exitX = 1110;
    const exitY = 660;
    this.brotherVisuals.forEach((bv, idx) => {
      this.walkBrotherTo(bv, exitX - idx * 24, exitY - idx * 10, 1150 + idx * 120, () => {
        this.tweens.add({
          targets: [bv.sprite, bv.shadow],
          alpha: 0,
          duration: 360,
          ease: 'Quad.easeIn',
          onComplete: () => {
            bv.sprite.setVisible(false);
            bv.shadow.setVisible(false);
          },
        });
      });
    });

    // Once the brothers clear the cellar stairwell, initialize L Story cleanly and step out into the estate yard
    this.time.delayedCall(1850, () => {
      if (!this.scene.isActive('LlewMansionScene')) return;
      this.cameras.main.fadeOut(420, 10, 8, 14);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        gameStore.switchToLlewBrothersPath({
          scene: 'LlewMansionScene',
          mansionRoomId: 'cellar_cells',
          x: 640,
          y: 615,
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
          returnPos: this.returnPos,
          spawnPos: { x: 245, y: 272 },
          facing: 'right',
        });
      });
    });
  }

  private triggerLlewStoryCellarEmptyRemark(): void {
    gameStore.seenStoryBeats.add('llew_story_cellar_empty_remark');
    void gameStore.saveNow();
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hawke Llew • Underground Cellar',
      portrait: 'hawke',
      speakerTone: 'llew',
      body:
        'Hawke steps down off the stone stairwell and glances across the quiet holding cells and the low embers of the campfire.\n\n' +
        '"Looks like Brent and Path must have already left. Didn\'t even leave a note—though I suppose they had their own trail to chase."\n\n' +
        'Orion checks the empty corridor with a grunt: "Good. Better they\'re out in the fresh air than sitting in a damp vault."\n\n' +
        'Pemberton smooths his sleeve coolly: "They chose their path, and we chose ours. Come—no sense lingering down here unless we\'re looking for something."',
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
  }

  private playBrothersExitCellarAndBrentPathTalk(): void {
    this.drawingRoomSequenceActive = true;
    this.partySittingAtFire = false;
    gameStore.syncRivalBrothersFromCellarParting(gameStore.stats.level);
    // Stand Brent and Path up by the cellar fire at the exact same cellar scale as scene start
    const cellarScaleMult = this.getRoomScaleMult();
    this.playerFacing = 'right';
    this.companionFacing = 'right';
    this.facingRight = true;
    this.applyHeroFacing(this.player, 'brent', 'right', false, false);
    this.applyHeroFacing(this.companion, 'path', 'right', false, false);
    this.playerShadow.setScale(0.82 * cellarScaleMult, 0.68 * cellarScaleMult);
    this.companionShadow.setScale(0.88 * cellarScaleMult, 0.7 * cellarScaleMult);
    this.pathTrail = [{ x: this.player.x, y: this.player.y }];

    // Animate Pemberton, Orion, and Hawke parting ways and walking out of the cellar toward the stairs
    const exitX = 1110;
    const exitY = 660;
    this.brotherVisuals.forEach((bv, idx) => {
      this.walkBrotherTo(bv, exitX - idx * 24, exitY - idx * 10, 1150 + idx * 120, () => {
        this.tweens.add({
          targets: [bv.sprite, bv.shadow],
          alpha: 0,
          duration: 360,
          ease: 'Quad.easeIn',
          onComplete: () => {
            bv.sprite.setVisible(false);
            bv.shadow.setVisible(false);
          },
        });
      });
    });

    // Wait for all three brothers to finish walking out & fading (1390ms + 360ms = 1750ms), then pause 2 seconds
    this.time.delayedCall(3750, () => {
      this.triggerPostLlewWalkoutUncertainty();
    });
  }

  private triggerPostLlewWalkoutUncertainty(): void {
    if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'cellar_cells') return;
    gameStore.seenStoryBeats.add('jail_break_brothers_departed');
    this.playerFacing = 'up';
    this.companionFacing = 'down';
    this.applyHeroFacing(this.player, 'brent', 'up', false, false);
    this.applyHeroFacing(this.companion, 'path', 'down', false, false);

    gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent Branwen • Underground Cellar',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'The footsteps of Pemberton, Orion, and Hawke fade up the stone cellar stairs, leaving only the soft crackle of the fire in the damp vault. Brent watches the empty stairwell for a quiet beat before turning back to Path, his shoulders dropping with rare uncertainty.\n\n' +
          '"They\'re gone... Path, be honest with me. I stood my ground in front of Pemberton, yet now that it\'s just the two of us down here, I\'m not even sure where we go next. What if we don\'t find a single clue? Maybe... maybe we should have stayed with the Llews after all."',
        actions: [
          {
            label: 'Hear Path\'s Reassurance',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Path Dunning • Underground Cellar',
                portrait: 'path',
                speakerTone: 'path',
                body:
                  'Path steps closer beside the warm glow of the embers and rests a steady, reassuring hand on Brent\'s shoulder, offering a gentle, unwavering smile.\n\n' +
                  '"Don\'t second-guess yourself, Cutlass. You didn\'t turn them away out of pride—you did it because your heart told you Sullivan needs friends searching for the truth, not ancient weapons. Follow your instincts, Brent. They\'ve carried us this far, and I\'m right beside you for whatever comes next."',
                actions: [
                  {
                    label: 'Hear Brent',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Brent Branwen • Underground Cellar',
                        portrait: 'brent',
                        speakerTone: 'brent',
                        body:
                          'Brent lets out a steadying breath, the doubt lifting from his shoulders as a familiar spark returns to his eyes. He meets Path\'s gaze with a grateful nod.\n\n' +
                          '"You know what... you\'re right, Path. If I listen to my instincts, they\'re telling me it\'s time to check in on my own family home. It\'s been a while since I\'ve been back there after all my training, and it isn\'t too far away from here. Let\'s climb out of this cellar and head home." \n\n' +
                          '✦ "Jail Break" Complete — Story Quest Started: Home Sweet Home',
                        actions: [
                          {
                            label: 'Hear Path',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Path Dunning • Underground Cellar',
                                portrait: 'path',
                                speakerTone: 'path',
                                body:
                                  'Path brightens warmly, gripping his oak staff with renewed spirit.\n\n' +
                                  '"I couldn\'t agree more, Cutlass. Your parents always know how to steady a storm—and a warm hearth and Finch\'s wild ideas might be just what we need to figure out our next step. Come on—let\'s leave this cellar behind and head for the Branwen Home."',
                                actions: [
                                  {
                                    label: 'Head to the Branwen Home',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameEvents.emit('ui:close-dialogue');
                                      this.transitioning = true;
                                      this.partyScriptedWalkActive = true;
                                      this.playerFacing = 'right';
                                      this.companionFacing = 'right';
                                      this.facingRight = true;
                                      this.applyHeroFacing(this.player, 'brent', 'right', true, false);
                                      this.applyHeroFacing(this.companion, 'path', 'right', true, false);
                                      this.tweens.add({
                                        targets: this.player,
                                        x: 1125,
                                        y: 660,
                                        duration: 1350,
                                        ease: 'Sine.easeInOut',
                                        onUpdate: () => {
                                          this.applyHeroFacing(this.player, 'brent', 'right', true, false);
                                          this.player.setDepth(this.player.y);
                                          this.playerShadow
                                            .setPosition(this.player.x, this.player.y - 2)
                                            .setDepth(this.player.y - 1);
                                        },
                                      });
                                      this.tweens.add({
                                        targets: this.companion,
                                        x: 1065,
                                        y: 650,
                                        duration: 1350,
                                        ease: 'Sine.easeInOut',
                                        onUpdate: () => {
                                          this.applyHeroFacing(this.companion, 'path', 'right', true, false);
                                          this.companion.setDepth(this.companion.y);
                                          this.companionShadow
                                            .setPosition(this.companion.x, this.companion.y - 2)
                                            .setDepth(this.companion.y - 1);
                                        },
                                      });
                                      this.time.delayedCall(920, () => {
                                        this.cameras.main.fadeOut(1350, 0, 0, 0);
                                        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                          this.partyScriptedWalkActive = false;
                                          this.playJourneyTransitionToBranwenHome();
                                        });
                                      });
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
  }

  private playJourneyTransitionToBranwenHome(): void {
    // Full-screen black backdrop with storybook journey transition text before arriving at the Branwen Home
    const cam = this.cameras.main;
    cam.resetFX();
    const cx = cam.width * 0.5;
    const cy = cam.height * 0.5;
    const backdrop = this.add
      .rectangle(cx, cy, cam.width * 2, cam.height * 2, 0x070609, 1)
      .setScrollFactor(0)
      .setDepth(5000);
    const heading = this.add
      .text(cx, cam.height * 0.41, 'A Little While Later...', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '34px',
        color: '#f2d99b',
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(5001);
    const body = this.add
      .text(
        cx,
        cam.height * 0.54,
        'Leaving the damp cellar behind, Brent and Path travel the long country roads together—\ncarrying unanswered questions and quiet resolve—until the sunlit gables of the Branwen Home finally rise ahead.',
        {
          fontFamily: 'Georgia, serif',
          fontSize: '20px',
          color: '#e8dec8',
          align: 'center',
          lineSpacing: 10,
          wordWrap: { width: Math.min(820, cam.width - 80) },
        }
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(5001);

    this.tweens.add({
      targets: [heading, body],
      alpha: 1,
      duration: 950,
      ease: 'Sine.easeOut',
    });

    this.time.delayedCall(4100, () => {
      if (!this.scene.isActive('LlewMansionScene')) return;
      this.tweens.add({
        targets: [heading, body],
        alpha: 0,
        duration: 850,
        ease: 'Sine.easeIn',
        onComplete: () => {
          backdrop.destroy();
          heading.destroy();
          body.destroy();
          this.scene.start('BranwenHomeScene', {
            roomId: 'main_hall',
            returnPos: this.returnPos,
            arrivalIntro: true,
          });
        },
      });
    });
  }

  private openEdmundPostEntranceDialogue(): void {
    if (this.drawingRoomSequenceActive || this.transitioning) return;
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Graham Greaves • Drawing Room',
      portrait: 'edmund_ashworth',
      speakerTone: 'sullivan',
      body:
        'Graham Greaves stands easily with his hands at his sides while the luminous silver-violet bindings hold both Lady Llew and Sullivan motionless across the rug. His steady grey eyes regard the party with quiet, unhurried calm.\n\n' +
        '"Easy now, young Hunter. Neither of them is harmed—simply kept still so we can finish a proper conversation. Sullivan has rare promise, and I mean to speak with him personally before this evening is through."',
      actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    } as DialoguePayload);
  }

  // ───────────────────────── ROOM 3: UNDERGROUND CELLAR CELLS ─────────────────────────
  private buildCellarCells(): { x: number; y: number } {
    // Connected walkable polygon spanning the cobblestone corridor AND both spacious open jail cells
    // so the player can walk freely inside each cell, move around, and inspect every prop.
    this.cellarFullWalkablePoly = [
      { x: 165, y: 722 },
      { x: 165, y: 615 },
      { x: 225, y: 575 }, // Left cell open doorway
      { x: 195, y: 525 }, // Left cell interior (spacious!)
      { x: 215, y: 455 },
      { x: 375, y: 448 },
      { x: 392, y: 548 },
      { x: 360, y: 618 }, // Out of left cell doorway
      { x: 520, y: 580 }, // Corridor past central stone pillar
      { x: 675, y: 495 }, // Center cell open doorway
      { x: 645, y: 445 }, // Center cell interior (spacious!)
      { x: 675, y: 392 },
      { x: 805, y: 392 },
      { x: 820, y: 488 }, // Out of center cell doorway
      { x: 965, y: 492 }, // Corridor past right stone pillar
      { x: 1120, y: 455 }, // Past wooden guard table
      { x: 1255, y: 390 }, // Far-right corridor
      { x: 1320, y: 445 },
      { x: 1215, y: 548 },
      { x: 1130, y: 635 },
      { x: 1045, y: 722 },
    ];

    const isLlewParty = gameStore.isLlewPartyActive();
    const trappedInCellar =
      !isLlewParty && !this.freeExploreCellar && gameStore.seenStoryBeats.has('mercy_mission_trapped_in_cellar');
    const cellsUnlocked = gameStore.seenStoryBeats.has('jail_break_cells_unlocked');
    const campfireDone = gameStore.seenStoryBeats.has('jail_break_campfire_done');
    const brothersDeparted =
      gameStore.seenStoryBeats.has('jail_break_branch_brent_path') ||
      gameStore.seenStoryBeats.has('jail_break_branch_llew_brothers');
    const isFreeCellarVisit = isLlewParty || this.freeExploreCellar || !trappedInCellar || brothersDeparted;

    this.walkablePolygon =
      !isFreeCellarVisit && trappedInCellar && !cellsUnlocked
        ? [
            { x: 650, y: 478 },
            { x: 650, y: 398 },
            { x: 804, y: 398 },
            { x: 804, y: 478 },
          ]
        : [...this.cellarFullWalkablePoly];

    // Storybook wrought-iron cell doors perspective-fitted to each doorjamb
    const doorsInitiallyOpen = isFreeCellarVisit || !(trappedInCellar && !cellsUnlocked);
    this.cellarCell1Door = this.createCellDoor('prop_cellar_door_cell1', 416, 444, 595, doorsInitiallyOpen);
    this.cellarCell2Door = this.createCellDoor('prop_cellar_door_cell2', 848, 346, 505, doorsInitiallyOpen);

    // Have the cellar campfire already lit from the start of the cellar scene
    this.spawnCellarCampfire();

    if (!isFreeCellarVisit && trappedInCellar) {
      if (!brothersDeparted && !this.postLlewWalkoutFlashback) {
        const broSpots: Array<{
          id: 'pemberton' | 'orion' | 'hawke';
          x: number;
          y: number;
          tex: string;
          scale: number;
        }> = campfireDone
          ? [
              { id: 'pemberton', x: 365, y: 650, tex: 'pemberton_unarmed_front', scale: 0.54 },
              { id: 'orion', x: 436, y: 702, tex: 'orion_sitting', scale: 0.52 },
              { id: 'hawke', x: 452, y: 622, tex: 'hawke_sitting', scale: 0.43 },
            ]
          : cellsUnlocked
            ? [
                { id: 'pemberton', x: 645, y: 552, tex: 'pemberton_unarmed_front', scale: 0.54 },
                { id: 'orion', x: 718, y: 572, tex: 'orion_unarmed_front', scale: 0.50 },
                { id: 'hawke', x: 785, y: 540, tex: 'hawke_unarmed_front', scale: 0.54 },
              ]
            : [
                { id: 'pemberton', x: 256, y: 536, tex: 'pemberton_unarmed_front', scale: 0.54 },
                { id: 'orion', x: 308, y: 512, tex: 'orion_unarmed_front', scale: 0.50 },
                { id: 'hawke', x: 356, y: 562, tex: 'hawke_kneeling', scale: 0.54 },
              ];

        for (const b of broSpots) {
          const sh = this.add.image(b.x, b.y - 2, 'ground_shadow').setScale(1.12, 0.82).setDepth(b.y - 1);
          if (this.textures.exists(b.tex)) {
            const sp = this.add.sprite(b.x, b.y, b.tex).setOrigin(0.5, 1).setScale(b.scale).setDepth(b.y);
            this.brotherVisuals.push({ id: b.id, sprite: sp, shadow: sh });
          }
        }
      }
    }

    // Compact blockers only on solid table/barrels so both jail cells remain wide open to stand & walk in
    this.blockers.push(
      { x: 1015, y: 365, w: 165, h: 72 } // Guard wooden table
    );

    // Flickering wall torchlight glows
    this.addCandleGlow(52, 342, 0xffa64a, 1.55, 0.44);
    this.addCandleGlow(562, 232, 0xffa64a, 1.5, 0.42);
    this.addCandleGlow(1055, 224, 0xffa64a, 1.4, 0.4);
    this.addCandleGlow(1212, 182, 0xffa64a, 1.15, 0.34);

    // Proximity-highlighted interactables inside both jail cells and corridor (no floating item names!)
    const vaultOpened = gameStore.discoveredSites.has('cellar_vault_door_opened');
    this.interactives.push(
      {
        id: 'cellar_campfire',
        x: 560,
        y: 665,
        radius: 92,
        label: 'Rest & Cook at Cellar Campfire',
        onInteract: () => this.openCellarCampfireRest(),
      },
      {
        id: 'cell1_bench',
        x: 218,
        y: 488,
        radius: 58,
        label: 'Inspect Stone Bench',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            const pemAbsent = gameStore.isPembertonAbsent();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Cold Stone Bench • Holding Cell',
              portrait: pemAbsent ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: pemAbsent
                ? 'A slab of damp, chisel-scarred stone bolted directly into the cellar wall—the very cell where the three brothers were locked away.\n\n' +
                  'Orion looks down at the bare stone quietly: "Pem was so furious about being tossed onto this bench beneath our own roof. Still remember how fast he straightened his cuffs the second we broke out—like nothing could rattle him. We\'re getting him back, Hawke."'
                : 'A slab of damp, chisel-scarred stone bolted directly into the cellar wall—the very cell where the three brothers were locked away.\n\n' +
                  'Pemberton scowls down at the cold slab: "To think we were tossed onto bare stone beneath our own family\'s roof. I\'ll make sure the stewards scrub every inch of this vault once our business is settled."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Cold Stone Bench',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A slab of damp, chisel-scarred stone bolted directly into the cellar wall. Faint scratch marks along the edge count off days long forgotten.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cellar_hidden_vault_door',
        x: 1268,
        y: 432,
        radius: 88,
        label: vaultOpened ? 'Enter Hidden Old Armory' : 'Inspect Recessed Stone Seam',
        onInteract: () => {
          const isOpen = gameStore.discoveredSites.has('cellar_vault_door_opened');
          if (isOpen) {
            this.transitionToRoom('old_armory', { x: 245, y: 585 }, 'right');
            return;
          }
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hidden Vault Door • House Llew Armory',
              portrait: 'llew_trio',
              speakerTone: 'llew',
              body:
                'At the far eastern end of the cellar corridor, a hairline seam frames a heavy stone slab set flush into the masonry. Pressing the rusted iron ring tucked beside the joint triggers a deep counterweighted click.\n\n' +
                'Pemberton\'s eyes light up with recognition: "Father\'s sealed armory vault! I knew he hid the family\'s spare steel somewhere beneath the east wing."\n\n' +
                'Orion cracks his knuckles eagerly: "Good—let\'s see what proper weapons are waiting inside."',
              actions: [
                {
                  label: 'Open Vault Door & Step Inside',
                  primary: true,
                  onClick: () => {
                    gameStore.discoveredSites.add('cellar_vault_door_opened');
                    void gameStore.saveNow();
                    audioManager.playSfx('heal');
                    gameEvents.emit('ui:close-dialogue');
                    this.transitionToRoom('old_armory', { x: 245, y: 585 }, 'right');
                  },
                },
                {
                  label: 'Leave It Closed For Now',
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hidden Vault Door • Far Cellar Hall',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              'At the far eastern end of the damp cellar corridor, a hairline vertical seam runs neatly around a heavy stone slab set into the wall. Pressing the rusted iron ring tucked beside the masonry releases a deep metallic click—an old counterweighted vault door hidden at the end of the hall!\n\n' +
              'Cool, dry air scented with old lamp oil and oiled steel drifts from the vaulted chamber beyond.',
            actions: [
              {
                label: 'Open Vault Door & Step Inside',
                primary: true,
                onClick: () => {
                  gameStore.discoveredSites.add('cellar_vault_door_opened');
                  void gameStore.saveNow();
                  audioManager.playSfx('heal');
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('old_armory', { x: 245, y: 585 }, 'right');
                },
              },
              {
                label: 'Leave It Closed For Now',
                onClick: () => gameEvents.emit('ui:close-dialogue'),
              },
            ],
          } as DialoguePayload);
        },
      },
      {
        id: 'cell1_straw',
        x: 318,
        y: 532,
        radius: 66,
        label: 'Inspect Straw Bedding',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            const pemAbsent = gameStore.isPembertonAbsent();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Straw Bedding • Holding Cell',
              portrait: 'hawke',
              speakerTone: 'llew',
              body: pemAbsent
                ? 'A rough heap of dry straw piled in the corner of the cell—hardly suited for noble guests, let alone the heirs of the estate.\n\n' +
                  'Hawke nudges the straw with his boot, his usual smirk fading: "Not exactly a feather mattress... Still, I\'d sleep on cold stone for a month if it meant bringing Pem and Mother home safe."'
                : 'A rough heap of dry straw piled in the corner of the cell—hardly suited for noble guests, let alone the heirs of the estate.\n\n' +
                  'Hawke nudges the straw with his boot and smirks: "Still softer than the floorboards in the barracks, Pem—though I don\'t think you\'ll be asking the servants to stuff your pillows with it."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Straw Bedding',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A rough mound of dry straw heaped in the corner of the cell—barely enough to keep the chill of the flagstones at bay.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cell1_shackles',
        x: 342,
        y: 466,
        radius: 58,
        label: 'Inspect Iron Wall Shackles',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Rusted Iron Shackles • Holding Cell',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Heavy iron manacles hang from thick stone rings set into the masonry, their hinges stiff with age and cellar damp.\n\n' +
                'Orion gives one of the chains an experimental tug, rattling the iron rings: "Solid forged iron, sure—still wouldn\'t have held me for long if I\'d had my axe."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Rusted Iron Shackles',
            portrait: gameStore.quest.sullivanJoined ? 'sullivan' : 'brent',
            speakerTone: gameStore.quest.sullivanJoined ? 'sullivan' : 'brent',
            body:
              'Heavy iron manacles hang from thick stone rings set into the masonry. The hinges are stiff with rust, yet the iron remains unforgivingly solid.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cell1_bars',
        x: 392,
        y: 575,
        radius: 68,
        label: 'Inspect Iron Cell Door',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Iron-Barred Cell Door • Holding Cell',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'Thick forged iron bars fitted with a heavy warded keyhole now stand swung wide open, the lock bolt drawn cleanly back.\n\n' +
                'Hawke glances at the open latch: "Never thought I\'d owe a clean jailbreak to those two outsiders, yet here we are walking out the front of our own cell."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Iron-Barred Cell Door',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Thick forged iron bars fitted with a heavy warded keyhole. For now the door stands swung wide open, its bolt unlatched.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cell2_bench_shackles',
        x: 742,
        y: 412,
        radius: 74,
        label: 'Inspect Cell Bench & Shackles',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Adjacent Holding Cell • Bench & Chains',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'A cold stone bench sits beneath twin iron wall shackles and a high barred air grate—the neighboring cell where the red-cloaked swordsman and his companion were held.\n\n' +
                'Orion peers inside briefly: "Empty now. Wherever those two headed after we parted ways, let\'s hope they keep their heads on straight."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Holding Cell Bench & Chains',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A cold stone bench sits beneath twin iron wall shackles and a high barred air grate. A loose iron chain lies coiled on the damp cobblestones below.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cellar_guard_table',
        x: 1090,
        y: 472,
        radius: 82,
        label: 'Inspect Guard Table',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Cellar Guard Table • East Corridor',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'A sturdy scarred timber table positioned within clear view of both iron cells, flanked by oak storage barrels along the damp corridor.\n\n' +
                'Pemberton runs a gloved finger across the dusty tabletop: "Built back in Grandfather\'s day for the estate watch. Clearly nobody has kept a proper roster down here in years."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Cellar Guard Table',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A sturdy scarred timber table positioned within clear view of both iron cells, flanked by oak storage barrels along the damp corridor.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cellar_stairs_exit',
        x: 1110,
        y: 660,
        radius: 86,
        label: 'Climb Secret Passage to Estate Grounds',
        onInteract: () => this.transitionToRoom('estate_grounds', { x: 228, y: 278 }, 'right'),
      }
    );

    return { x: 640, y: 615 };
  }

  private openCellarCampfireRest(): void {
    audioManager.unlock();
    gameStore.restAtCampfire(15);
    audioManager.playCampfire();
    audioManager.playSfx('heal');

    const toast = this.add
      .text(560, 565, 'Campfire Rest • Full HP, WP & +15% Resolve!', {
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
      delay: 2600,
      duration: 850,
      ease: 'Quad.easeIn',
      onComplete: () => toast.destroy(),
    });

    this.openCellarCampfireHubMenu();
  }

  private openCellarCampfireHubMenu(): void {
    const isLlew = gameStore.isLlewPartyActive();
    const ing = gameStore.ingredients;
    const buffLine = gameStore.activeMealBuff
      ? `\nActive Campfire Meal: ${gameStore.activeMealBuff.name} (${gameStore.activeMealBuff.battlesLeft} battle${gameStore.activeMealBuff.battlesLeft === 1 ? '' : 's'} left)`
      : '';
    const body =
      'Warm embers push back the cellar chill as the party recovers full HP, WP, and +15% Resolve beside the fire.\n\n' +
      `Forage Satchel: Moonleaf Herbs ×${ing.moonleaf}  |  Lantern Mushrooms ×${ing.mushroom}  |  Wild Briarberries ×${ing.briarberry}` +
      buffLine;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Underground Cellar Campfire • Hearth & Kettle',
      portrait: isLlew ? 'llew_trio' : gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: isLlew ? 'llew' : 'path',
      body,
      actions: [
        {
          label: 'Cook a Campfire Meal',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.openCellarCampfireCookingMenu();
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
          label: 'Step Back',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openCellarCampfireCookingMenu(): void {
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
      `${isLlew ? 'Orion sets his heavy iron kettle over the crackling cellar coals.' : 'Path sets an iron kettle over the crackling cellar coals.'}\n` +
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
              .text(this.player.x, this.player.y - 110, `Cooked ${cooked.name}! (+15% Resolve)`, {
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
              delay: 2600,
              duration: 850,
              ease: 'Quad.easeIn',
              onComplete: () => toast.destroy(),
            });

            gameEvents.emit('ui:show-dialogue', {
              speaker: isLlew ? `Orion's Campfire Cooking • ${cooked.name}` : `Campfire Cooking • ${cooked.name}`,
              portrait: isLlew ? 'orion' : gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: isLlew ? 'llew' : 'path',
              body: isLlew
                ? `Orion grins as he ladles out three steaming bowls of ${cooked.name} beside the cellar embers!\n\nBuff Active: ${cooked.buffSummary}\nParty Restored: Full HP, Full WP & +15% Resolve!`
                : `${cooked.reactionLine}\n\nBuff Active: ${cooked.buffSummary}\nParty Restored: Full HP, Full WP & +15% Resolve!`,
              actions: [
                {
                  label: 'Back to Campfire',
                  onClick: () => {
                    audioManager.playSfx('click');
                    this.openCellarCampfireHubMenu();
                  },
                },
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

    if (actions.length === 0) {
      actions.push({
        label: 'Gather More Herbs, Mushrooms & Berries First',
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          this.openCellarCampfireHubMenu();
        },
      });
    } else {
      actions.push({
        label: 'Back to Campfire',
        onClick: () => {
          audioManager.playSfx('click');
          this.openCellarCampfireHubMenu();
        },
      });
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Cellar Campfire Kettle • Cook Foraged Ingredients',
      portrait: isLlew ? 'orion' : 'path',
      speakerTone: isLlew ? 'llew' : 'path',
      body,
      actions,
    } as DialoguePayload);
  }

  // ───────────────────────── ROOM 4: HIDDEN OLD ARMORY ─────────────────────────
  private buildOldArmory(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 165, y: 600 },
      { x: 350, y: 510 },
      { x: 645, y: 492 },
      { x: 965, y: 505 },
      { x: 1225, y: 575 },
      { x: 1265, y: 722 },
      { x: 145, y: 722 },
    ];

    this.blockers.push(
      { x: 688, y: 496, w: 68, h: 64 }, // Central mossy stone pillar
      { x: 890, y: 455, w: 205, h: 70 } // Quartermaster's scroll desk
    );

    // Warm flickering sconce torches & brass desk lantern
    this.addCandleGlow(70, 310, 0xffa64a, 1.5, 0.42);
    this.addCandleGlow(315, 345, 0xffa64a, 1.35, 0.38);
    this.addCandleGlow(385, 355, 0xffa64a, 1.35, 0.38);
    this.addCandleGlow(580, 360, 0xffa64a, 1.2, 0.34);
    this.addCandleGlow(1125, 360, 0xffa64a, 1.35, 0.38);
    this.addCandleGlow(1330, 315, 0xffa64a, 1.5, 0.42);
    this.addCandleGlow(1062, 435, 0xffe296, 1.25, 0.36);

    // Proximity-only interactives (zero static floating item labels!)
    this.interactives.push(
      {
        id: 'armory_exit_door',
        x: 192,
        y: 575,
        radius: 86,
        label: 'Return Through Vault Door to Cellar',
        onInteract: () => this.transitionToRoom('cellar_cells', { x: 1212, y: 468 }, 'left'),
      },
      {
        id: 'armory_rapier_rack',
        x: 445,
        y: 525,
        radius: 78,
        label: gameStore.isLlewPartyActive()
          ? gameStore.discoveredSites.has('llew_armory_rapiers')
            ? 'Inspect Ancestral Rapier Rack'
            : 'Claim Heirloom Dual Rapiers & Mantle (Pemberton)'
          : gameStore.discoveredSites.has('armory_gilded_foil')
            ? 'Inspect Antique Rapier Rack'
            : 'Examine Gilded Rapier on Oak Rack',
        onInteract: () => {
          if (gameStore.isLlewPartyActive()) {
            const alreadyFound = gameStore.discoveredSites.has('llew_armory_rapiers');
            if (!alreadyFound) {
              gameStore.discoveredSites.add('llew_armory_rapiers');
              gameStore.grantEquipment('llew_crimson_dueling_rapiers');
              gameStore.grantEquipment('llew_noble_duelist_cape');
              void gameStore.saveNow();
              gameStore.emitHudUpdate();
              audioManager.playSfx('heal');
            } else {
              audioManager.playSfx('click');
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Ancestral Rapier Rack • House Llew Vault',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body: alreadyFound
                ? 'The velvet-lined oak rack stands open beside the old fencing plaques—Pemberton has already claimed Father\'s matched dueling rapiers and mantle.'
                : 'Resting inside a locked velvet cradle on the oak rack are a matched pair of ruby-pommeled dueling rapiers alongside a silver-trimmed duelist\'s mantle bearing House Llew\'s lion.\n\n' +
                  'Pemberton draws the blades with quiet pride: "Father kept these masterwork rapiers sealed for when House Llew truly needed them. They will serve us well on the road south."\n\n' +
                  '✦ Claimed for Pemberton: Crimson Crest Dual Rapiers (+13 ATK, +2 DEF, +7 SPD, +12% Resolve) & Silver-Trimmed Duelist Mantle (+5 ATK, +5 DEF, +8 SPD, +12% Resolve)!',
              actions: [{ label: alreadyFound ? 'Step Back' : 'Claim for Pemberton', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const alreadyFound = gameStore.discoveredSites.has('armory_gilded_foil');
          if (!alreadyFound) {
            gameStore.discoveredSites.add('armory_gilded_foil');
            gameStore.grantEquipment('gilded_vault_foil');
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Antique Rapier Rack • Gilded Vault Foil',
            portrait: 'brent',
            speakerTone: 'brent',
            body: alreadyFound
              ? 'Two antique practice blades remain neatly racked in oiled oak beside the weathered shield—quiet reminders of the estate\'s old fencing hall.'
              : 'Resting in the center notch of the oak weapon rack is a remarkably well-preserved ceremonial rapier wrapped in oiled velvet. A faded parchment tag tied to the basket hilt reads:\n\n' +
                '"Tempered for the Watch of the Eastern Ridge — may it serve a steady hand when steel is needed more than ceremony."\n\n' +
                '✦ Collected Relic Weapon: Gilded Vault Foil (+7 ATK, +2 DEF, +6 Max WP)!',
            actions: [{ label: alreadyFound ? 'Step Back' : 'Claim Gilded Vault Foil', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'armory_shield_plaque',
        x: 615,
        y: 508,
        radius: 78,
        label: gameStore.isLlewPartyActive()
          ? gameStore.discoveredSites.has('llew_armory_war_axe')
            ? 'Inspect Ancestral Shield & Axe Rack'
            : 'Claim Stormforged War Axe & Pauldrons (Orion)'
          : 'Read Tarnished Shield & Bronze Plaque',
        onInteract: () => {
          if (gameStore.isLlewPartyActive()) {
            const alreadyFound = gameStore.discoveredSites.has('llew_armory_war_axe');
            if (!alreadyFound) {
              gameStore.discoveredSites.add('llew_armory_war_axe');
              gameStore.grantEquipment('llew_stormforged_war_axe');
              gameStore.grantEquipment('llew_lioncrest_pauldrons');
              void gameStore.saveNow();
              gameStore.emitHudUpdate();
              audioManager.playSfx('heal');
            } else {
              audioManager.playSfx('click');
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Heraldic Shield & Heavy Weapon Rack • House Llew Vault',
              portrait: 'orion',
              speakerTone: 'llew',
              body: alreadyFound
                ? 'The heavy iron brackets beneath the quartered shield stand empty where Orion claimed his storm-quenched battleaxe and lioncrest pauldrons.'
                : 'Mounted cleanly beneath House Llew\'s quartered shield rests a broad storm-quenched battleaxe paired with articulated gilded shoulder plates.\n\n' +
                  'Orion hefts the axe easily in one hand, grinning wide: "Now THAT has proper weight behind it! One swing of this will split a Stonehide Beast clean in two."\n\n' +
                  '✦ Claimed for Orion: Stormforged Cleaver War Axe (+16 ATK, +2 DEF, +24 Max HP) & Gilded Lioncrest Pauldrons (+4 ATK, +9 DEF, +32 Max HP)!',
              actions: [{ label: alreadyFound ? 'Step Back' : 'Claim for Orion', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const firstRead = !gameStore.discoveredSites.has('armory_shield_lore');
          if (firstRead) {
            gameStore.discoveredSites.add('armory_shield_lore');
            gameStore.stats.xp += 30;
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Tarnished Heraldic Shield • Founding Oath',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Beneath a dented quartered shield and three broadswords, a verdigris-rimmed bronze plaque is riveted into the stone wall. Its engraved letters read:\n\n' +
              '"Here lay the arms of the Old Border Watch, laid down in the Year of the Silver Thaw. When the roads grew quiet, the founders sealed this vault behind the cellar stone—lest pride turn guardians into jailers, and swords be drawn against neighbors instead of shadows."' +
              (firstRead ? '\n\n✦ Armory Lore Discovered (+30 XP)!' : ''),
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'armory_scroll_desk',
        x: 985,
        y: 542,
        radius: 88,
        label: gameStore.isLlewPartyActive()
          ? gameStore.discoveredSites.has('llew_armory_greatsword')
            ? 'Inspect Vault Greatsword Case & Ledger'
            : 'Claim Lionguard Greatsword & Signet Ring (Hawke)'
          : gameStore.discoveredSites.has('armory_scroll_cache')
            ? 'Re-read Quartermaster\'s Ledger'
            : 'Inspect Quartermaster\'s Desk & Scrolls',
        onInteract: () => {
          if (gameStore.isLlewPartyActive()) {
            const alreadyFound = gameStore.discoveredSites.has('llew_armory_greatsword');
            if (!alreadyFound) {
              gameStore.discoveredSites.add('llew_armory_greatsword');
              gameStore.grantEquipment('llew_lionguard_greatsword');
              gameStore.grantEquipment('llew_signet_ring');
              void gameStore.saveNow();
              gameStore.emitHudUpdate();
              audioManager.playSfx('heal');
            } else {
              audioManager.playSfx('click');
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Vault Weapons Case • House Llew Heirloom',
              portrait: 'hawke',
              speakerTone: 'llew',
              body: alreadyFound
                ? 'The cedar weapons case beside the armory ledger sits open—Hawke has already claimed the Lionguard Claymore Greatsword and Heirloom Lion Signet Ring.'
                : 'Resting atop the quartermaster\'s desk inside an oiled cedar case lies a fullered highland greatsword with a gilded lion crossguard, accompanied by a heavy gold signet ring.\n\n' +
                  'Hawke whistles appreciatively, swinging the broad blade in a crisp arc: "Look at the balance on this claymore—wait till Miss Branwen sees this steel on her workbench."\n\n' +
                  '✦ Claimed for Hawke: Lionguard Claymore Greatsword (+15 ATK, +5 DEF, +22 Max HP) & Heirloom Lion Signet Ring (+6 ATK, +4 DEF, +16 Max WP, +10% Resolve)!',
              actions: [{ label: alreadyFound ? 'Step Back' : 'Claim for Hawke', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const alreadyFound = gameStore.discoveredSites.has('armory_scroll_cache');
          if (!alreadyFound) {
            gameStore.discoveredSites.add('armory_scroll_cache');
            gameStore.stats.potions += 2;
            gameStore.stats.revivalTonics += 2;
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Quartermaster\'s Ledger • Sealed Dispatch',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              'By the warm glow of an oil-fed brass lantern, unrolled parchment inventories list shields, lanterns, and sealed apothecary crates stored here generations ago. A final entry is inked in a hurried, solemn hand:\n\n' +
              '"Vault Door Counterweight Tested — Latch hidden in the masonry at the far right end of the cellar hall. Should dark days ever return to the valley, let whoever has the wit to find this door take every blade and tonic left within."' +
              (alreadyFound
                ? ''
                : '\n\n✦ Found Wax-Sealed Field Supplies: +2 Traveler\'s Cordials & +2 Revival Tonics!'),
            actions: [{ label: alreadyFound ? 'Close Ledger' : 'Take Supplies', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'armory_polearm_rack',
        x: 1205,
        y: 605,
        radius: 86,
        label: gameStore.isLlewPartyActive()
          ? gameStore.discoveredSites.has('llew_armory_trinket_chest')
            ? 'Inspect Vault Armor & Provision Rack'
            : 'Claim House Llew Brigandine, Baldric & Tonics'
          : gameStore.discoveredSites.has('armory_iron_signet')
            ? 'Inspect Antique Halberd Rack'
            : 'Search the Halberd Rack & Relic Pouch',
        onInteract: () => {
          if (gameStore.isLlewPartyActive()) {
            const alreadyFound = gameStore.discoveredSites.has('llew_armory_trinket_chest');
            if (!alreadyFound) {
              gameStore.discoveredSites.add('llew_armory_trinket_chest');
              gameStore.grantEquipment('llew_velvet_brigandine');
              gameStore.grantEquipment('llew_ironbound_baldric');
              gameStore.stats.revivalTonics += 2;
              void gameStore.saveNow();
              gameStore.emitHudUpdate();
              audioManager.playSfx('heal');
            } else {
              audioManager.playSfx('click');
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Vault Armor Rack • House Llew Field Kit',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body: alreadyFound
                ? 'The polished steel halberds stand sentinel beside the empty armor peg where the brothers collected House Llew\'s field brigandine and baldric.'
                : 'Hanging neatly beside the ceremonial halberds are a steel-lined velvet riding brigandine, a reinforced vanguard sword-baldric, and two sealed Revival Tonics.\n\n' +
                  '✦ Claimed for House Llew: House Llew Velvet Brigandine (+7 DEF, +26 Max HP, +4 SPD), Reinforced Vanguard Baldric (+7 ATK, +6 DEF, +28 Max HP) & +2 Revival Tonics!',
              actions: [{ label: alreadyFound ? 'Step Back' : 'Claim Field Kit', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          const alreadyFound = gameStore.discoveredSites.has('armory_iron_signet');
          if (!alreadyFound) {
            gameStore.discoveredSites.add('armory_iron_signet');
            gameStore.grantEquipment('quartermaster_iron_signet');
            gameStore.stats.coin += 75;
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
          } else {
            audioManager.playSfx('click');
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Antique Polearm Rack • Quartermaster\'s Relic',
            portrait: 'brent',
            speakerTone: 'brent',
            body: alreadyFound
              ? 'Tall steel-headed halberds and a battered heater shield stand sentinel along the right wall, catching the warm amber flicker of the sconces.'
              : 'Looped over the cross-guard of a tall ceremonial halberd hangs a velvet drawstring pouch. Inside rest seventy-five silver coins and a heavy iron-and-brass signet ring stamped with the crossed keys of the old armory warden.\n\n' +
                '✦ Collected Relic Trinket: Quartermaster\'s Iron Signet (+5 ATK, +6 DEF, +22 Max HP) & +75 Coin!',
            actions: [{ label: alreadyFound ? 'Step Back' : 'Take Relic & Coin', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 245, y: 585 };
  }

  private isWaitingForLadyLlewAudience(): boolean {
    return (
      this.roomId === 'hall' &&
      gameStore.seenStoryBeats.has('mercy_mission_boarded_carriage') &&
      !gameStore.seenStoryBeats.has('mercy_mission_pemberton_parlour_escort')
    );
  }

  private triggerArrivalButlerGreeting(): void {
    gameStore.seenStoryBeats.add('mercy_mission_butler_greeted');
    void gameStore.saveNow();
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    audioManager.playMansionButlerVoice('greeting');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'House Steward • Main Hall',
      portrait: 'mansion_butler',
      speakerTone: 'neutral',
      body:
        'As the tall front doors close behind Brent, Path, and Sullivan, the silver-haired House Steward draws himself up stiffly near the grand staircase, inspecting the mud on their boots down the bridge of his nose.\n\n' +
        '"Ahem. Welcome to the estate of House Llew. Lady Elenora is presently preparing to take the party\'s audience. Kindly wait here in the main hall until summoned."\n\n' +
        '"Needless to say, guests are not to wander about the estate uninvited while the mistress of the house is preparing—that would be terribly rude. Kindly remain here and compose yourselves, if you please."',
      actions: [
        {
          label: 'Wait Politely in the Main Hall',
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

  private triggerPembertonParlourEscort(): void {
    if (this.pembertonEscortInProgress || this.transitioning) return;
    this.pembertonEscortInProgress = true;
    this.audienceWaitActive = false;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.dialogueOpen = true;

    const startX = 1065;
    const startY = 518;
    const stopX = Phaser.Math.Clamp(this.player.x + 115, 580, 840);
    const stopY = Phaser.Math.Clamp(this.player.y - 10, 485, 615);

    // Face Brent toward the approaching Pemberton
    this.playerFacing = stopX >= this.player.x ? 'right' : 'left';
    this.facingRight = stopX >= this.player.x;
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);

    const pemScale = 0.36;
    const pemShadow = this.add
      .image(startX, startY - 2, 'ground_shadow')
      .setScale(0.84, 0.66)
      .setAlpha(0)
      .setDepth(startY - 1);
    const pemSprite = this.add
      .sprite(startX, startY, 'pemberton_unarmed')
      .setOrigin(0.5, 1)
      .setScale(pemScale)
      .setAlpha(0)
      .setFlipX(true)
      .setDepth(startY);

    if (this.anims.exists('pemberton-unarmed-walk')) {
      pemSprite.play('pemberton-unarmed-walk');
    }

    this.tweens.add({
      targets: [pemSprite, pemShadow],
      alpha: 1,
      duration: 240,
      ease: 'Quad.easeOut',
    });

    this.tweens.add({
      targets: [pemSprite, pemShadow],
      x: stopX,
      y: stopY,
      duration: 1150,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        pemSprite.setDepth(pemSprite.y);
        pemShadow.setPosition(pemSprite.x, pemSprite.y - 2).setDepth(pemSprite.y - 1);
      },
      onComplete: () => {
        if (pemSprite.anims.isPlaying) pemSprite.anims.stop();
        const dx = this.player.x - pemSprite.x;
        const dy = this.player.y - pemSprite.y;
        if (Math.abs(dy) > Math.abs(dx) && dy > 0 && this.textures.exists('pemberton_unarmed_front')) {
          pemSprite.setTexture('pemberton_unarmed_front').setFlipX(false);
        } else {
          pemSprite.setTexture('pemberton_unarmed').setFlipX(dx < 0);
        }
        pemSprite.setDepth(pemSprite.y);
        pemShadow.setPosition(pemSprite.x, pemSprite.y - 2).setDepth(pemSprite.y - 1);

        // 2-second beat after Pemberton halts so the player sees him standing before his dialogue begins
        this.time.delayedCall(2000, () => {
          if (!this.scene.isActive('LlewMansionScene') || this.roomId !== 'hall') return;
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Pemberton Llew • Main Hall',
            portrait: 'pemberton',
            speakerTone: 'llew',
            body:
              'Pemberton Llew strides out from the eastern archway, his jaw set tightly and his posture stiff with strained formality as he halts before Brent, Path, and Sullivan.\n\n' +
              '"Branwen. Healer. Sullivan," Pemberton greets them in a clipped, tense tone, inclining his head with reluctant courtesy. "Thank you for coming all this way. I will not pretend this arrangement sits easily with me—but House Llew does not forget its manners when guests honor a request."\n\n' +
              'He gestures briskly back toward the eastern doorway: "Mother is ready to receive the party now. Follow me to the parlour."',
            actions: [
              {
                label: 'Follow Pemberton to the Parlour',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameStore.seenStoryBeats.add('mercy_mission_audience_ready');
                  gameStore.seenStoryBeats.add('mercy_mission_pemberton_parlour_escort');
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  gameEvents.emit('ui:close-dialogue');

                  this.transitioning = true;
                  this.stayingInMansion = true;
                  this.cameras.main.fadeOut(750, 10, 8, 12);
                  this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                    this.scene.restart({
                      roomId: 'drawing_room',
                      returnPos: this.returnPos,
                      spawnPos: { x: 260, y: 535 },
                      facing: 'right',
                    });
                  });
                },
              },
            ],
          } as DialoguePayload);
        });
      },
    });
  }

  private openButlerGreeting(): void {
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'House Steward • Welcome Word',
        portrait: 'mansion_butler',
        speakerTone: 'llew',
        suppressGreeting: true,
        body:
          'The silver-haired steward hurries forward as Brent, Path, and Nick enter the hall, his eyes searching their faces in quiet dread.\n\n' +
          'Brent gives a reassuring grin: "Relax, Steward—we found Pemberton, and he’s mostly in one piece! He’s safe with Orion, Hawke, and Lady Elenora behind our sanctuary wards right now."\n\n' +
          'The old retainer exhales a long, trembling breath and bows deeply: "Mostly in one piece... I shall take that as the finest news I have heard all season. Thank you, Master Branwen—and thank you all for bringing our family back together."',
        actions: [{ label: '"They’ll be home soon."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      if (gameStore.isPembertonAbsent()) {
        audioManager.playMansionButlerVoice('llew_pem_absent');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'House Steward • Quiet Grief',
          portrait: 'mansion_butler',
          speakerTone: 'llew',
          body:
            'The silver-haired steward steps forward to greet the returning brothers—then stops dead in his tracks, his composed gaze lingering on the empty space where Master Pemberton should stand. Slowly, his shoulders drop with deep, quiet sorrow.\n\n' +
            '"Master Orion... Master Hawke... Lord Greaves has taken Master Pemberton as well, hasn\'t he? Forgive an old retainer for asking—I can see the weight of it on both your faces."\n\n' +
            'Orion rubs a hand over his eyes, his voice heavy: "Yeah, old friend. He took Pem too. It feels like the whole house lost its anchor—neither of us ever imagined having to figure this out without our big brother leading the way."\n\n' +
            'Hawke looks up toward the empty staircase with quiet ache: "We\'re not giving up on him. Just... keep the hearth lit for all of us until we find a way into Gray\'s stronghold."\n\n' +
            'The Steward bows deeply, his voice steady with solemn devotion: "Every lamp in House Llew shall burn until Lady Elenora and Master Pemberton walk back through these doors, young lords."',
          actions: [{ label: '"Thank you, old friend."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
        return;
      }
      audioManager.playMansionButlerVoice('llew_brothers');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'House Steward • Old Family Retainer',
        portrait: 'mansion_butler',
        speakerTone: 'llew',
        body:
          'The silver-haired steward\'s stiff formality dissolves instantly into genuine, heartfelt relief as he hurries half a step forward, bowing warmly to all three brothers.\n\n' +
          '"Master Pemberton, Master Orion, Master Hawke—thank goodness you boys are safe and sound! I have known you three since you could barely see over the banister, and I have never had such a fright in forty years of service."\n\n' +
          'Pemberton rests a respectful hand on the old steward\'s shoulder: "You\'re unharmed—that\'s what matters. Thank you for keeping the staff calm while we were trapped below."\n\n' +
          'Orion grins warmly: "And thanks for not telling Mother about that oak molding I chipped when I was eleven, old friend!"\n\n' +
          'The Steward clears his throat with a fond twinkle in his eye: "A good steward keeps certain secrets, Master Orion. Nanny Beatrice is waiting in the West Wing Library fretting over you all—and I have had warm wash-water sent up to your chambers whenever you wish to freshen up."',
        actions: [
          {
            label: '"Thank you—we\'ll look after the house."',
            primary: true,
            onClick: () => gameEvents.emit('ui:close-dialogue'),
          },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isMergedStoryActive()) {
      audioManager.playMansionButlerVoice('m_story');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'House Steward • Honored Guests of House Llew',
        portrait: 'mansion_butler',
        speakerTone: 'llew',
        body:
          'The silver-haired steward\'s eyebrows rise in delighted surprise—then his stiff formality melts into profound relief as he bows deeply to Orion, Hawke, Brent, and Path alike.\n\n' +
          '"Master Orion, Master Hawke... and Master Branwen and Master Dunning! To see you four standing shoulder to shoulder under this roof gives an old retainer more hope than I have felt since that dark evening in the parlour."\n\n' +
          'Orion rests a hand on the steward\'s arm: "They\'re with us all the way, old friend. Mind if we show Brent and Path around the estate—and introduce them to Nanny Beatrice?"\n\n' +
          'The Steward inclines his head warmly: "Every chamber in House Llew is open to you, young lords and honored guests. Please, make yourselves at home—and bring Lady Elenora and Master Pemberton back to us."',
        actions: [{ label: '"We\'ll bring them home."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    audioManager.playMansionButlerVoice('greeting');
    const waiting = this.isWaitingForLadyLlewAudience();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'House Steward',
      portrait: 'mansion_butler',
      speakerTone: 'neutral',
      body: waiting
        ? 'The silver-haired steward clasps his hands neatly behind his embroidered livery coat, peering down his nose at Brent, Path, and Sullivan with crisp formality.\n\n' +
          '"Ahem. Lady Elenora is still preparing to take the party\'s audience. Kindly remain patient here in the main hall rather than wandering about uninvited—Master Pemberton will summon the party as soon as the parlour is ready."'
        : 'The silver-haired steward clasps his hands neatly behind his embroidered livery coat, peering down his nose with crisp aristocratic formality.\n\n' +
          '"Ahem. I regret to inform callers that the noble family is currently away on business. The interior rooms of the estate are closed to visitors until their return—kindly call back at a later time."',
      actions: [
        {
          label: waiting ? '"Understood. We\'ll wait here."' : '"Understood. We\'ll come back later."',
          primary: true,
          onClick: () => gameEvents.emit('ui:close-dialogue'),
        },
      ],
    } as DialoguePayload);
  }

  private triggerFreeRoamStewardBlock(areaLabel: string): void {
    this.restrictedWarnCooldown = 2.4;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    audioManager.playMansionButlerVoice('restricted');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'House Steward',
      portrait: 'mansion_butler',
      speakerTone: 'neutral',
      body:
        `The silver-haired steward glides briskly across the marble tiles, raising a gloved hand to bar the way toward ${areaLabel}.\n\n` +
        '"I beg your pardon! The noble family is currently out on business, and all interior rooms are strictly closed to unescorted callers. You are welcome to admire the formal grounds outside, or kindly return at another time."',
      actions: [
        {
          label: 'Step Back into the Main Hall',
          primary: true,
          onClick: () => gameEvents.emit('ui:close-dialogue'),
        },
      ],
    } as DialoguePayload);
  }

  private triggerButlerRestrictedReminder(areaLabel: string): void {
    this.restrictedWarnCooldown = 2.4;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    if (areaLabel === 'the grand staircase') {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Path Dunning • Grand Staircase',
        portrait: 'path',
        speakerTone: 'path',
        body:
          'Path glances up the red-carpeted grand staircase and gives Brent a gentle, knowing nudge.\n\n' +
          '"We probably shouldn\'t go snooping upstairs uninvited, Cutlass—best stay here in the main hall until Lady Llew is ready for us."',
        actions: [
          {
            label: 'Step Back into the Main Hall',
            primary: true,
            onClick: () => gameEvents.emit('ui:close-dialogue'),
          },
        ],
      } as DialoguePayload);
      return;
    }
    audioManager.playMansionButlerVoice('restricted');
    const waiting = this.isWaitingForLadyLlewAudience();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'House Steward',
      portrait: 'mansion_butler',
      speakerTone: 'neutral',
      body: waiting
        ? `The steward steps briskly into view, raising a single stern brow as Brent, Path, and Sullivan edge toward ${areaLabel}.\n\n` +
          '"I beg the party\'s pardon! Lady Llew is preparing to grant an audience at any moment—wandering about while keeping her waiting would be most terribly rude. Kindly remain in the main hall, if you please."'
        : `The steward steps briskly into view, raising a single stern brow as the party edges toward ${areaLabel}.\n\n` +
          '"I beg your pardon. The noble family is currently out on business, and the interior rooms are closed to callers. Kindly return later, if you please."',
      actions: [
        {
          label: 'Step Back into the Main Hall',
          primary: true,
          onClick: () => gameEvents.emit('ui:close-dialogue'),
        },
      ],
    } as DialoguePayload);
  }

  private transitionToRoom(
    nextRoom: LlewMansionRoomId,
    spawnPos: { x: number; y: number },
    facing: FacingDirection,
    extra?: { freeExploreCellar?: boolean }
  ): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.stayingInMansion = true;
    audioManager.playSfx('click');
    const preserveFreeCellar =
      extra?.freeExploreCellar !== undefined
        ? extra.freeExploreCellar
        : this.freeExploreCellar && (nextRoom === 'cellar_cells' || nextRoom === 'old_armory');
    this.cameras.main.fadeOut(220, 14, 12, 10);
    this.time.delayedCall(230, () => {
      this.scene.restart({
        roomId: nextRoom,
        returnPos: this.returnPos,
        spawnPos,
        facing,
        freeExploreCellar: preserveFreeCellar,
      });
    });
  }

  private returnToEastRoad(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    gameEvents.emit('ui:exterior-loading-start');
    this.cameras.main.fadeOut(260, 14, 12, 10);
    this.time.delayedCall(270, () => {
      this.scene.start('SouthernRoadScene', {
        entry: 'estate_east',
        facing: 'left',
        encounterCooldown: 1.5,
      });
    });
  }

  private exitStewardWarned = false;

  private exitMansion(): void {
    if (this.transitioning) return;
    if (this.isWaitingForLadyLlewAudience()) {
      if (!this.exitStewardWarned) {
        this.exitStewardWarned = true;
        this.triggerButlerRestrictedReminder('the front doors');
      } else {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
        audioManager.playSfx('click');
        const note = this.add
          .text(this.player.x, this.player.y - 132, 'Wait in the Main Hall until summoned.', {
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: '13px',
            fontStyle: 'italic',
            color: '#f8e6bd',
            backgroundColor: 'rgba(32, 21, 14, 0.86)',
            padding: { x: 8, y: 4 },
            stroke: '#160d07',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(4500);
        this.tweens.add({
          targets: note,
          y: note.y - 16,
          alpha: 0,
          duration: 1500,
          ease: 'Sine.easeOut',
          onComplete: () => note.destroy(),
        });
      }
      return;
    }
    this.transitioning = true;
    audioManager.playSfx('click');
    gameStore.playerPos = { x: Math.round(this.returnPos.x), y: Math.round(this.returnPos.y) };
    gameEvents.emit('ui:exterior-loading-start');
    this.cameras.main.fadeOut(240, 14, 12, 10);
    this.time.delayedCall(250, () => {
      audioManager.playBgm(gameStore.crimsonDuskActive ? 'crimson_dusk' : 'explore');
      this.scene.start('OverworldScene', { encounterCooldown: 1.2 });
    });
  }

  private pointInPolygon(px: number, py: number, poly: Point2D[]): boolean {
    if (poly.length < 3) return true;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private isBlocked(x: number, y: number): boolean {
    if (x < 48 || x > ROOM_W - 48 || y < 120 || y > ROOM_H - 18) return true;
    if (this.walkablePolygon.length >= 3 && !this.pointInPolygon(x, y, this.walkablePolygon)) {
      return true;
    }
    const pad = 16;
    for (const b of this.blockers) {
      if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
        return true;
      }
    }
    for (const poly of this.blockerPolygons) {
      if (this.pointInPolygon(x, y, poly)) return true;
    }
    return false;
  }

  private findNearestSafeSpot(x: number, y: number, fallback: { x: number; y: number }): { x: number; y: number } {
    if (!this.isBlocked(x, y)) return { x, y };
    for (let r = 18; r <= 240; r += 18) {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const cx = x + Math.cos(ang) * r;
        const cy = y + Math.sin(ang) * r;
        if (!this.isBlocked(cx, cy)) return { x: cx, y: cy };
      }
    }
    return fallback;
  }

  private getRoomScaleMult(): number {
    if (this.roomId === 'hall') return gameStore.isLlewPartyActive() ? 1.38 : 1.52;
    if (this.roomId === 'cellar_cells') return 1.92;
    if (this.roomId === 'old_armory') return 1.62;
    if (this.roomId === 'drawing_room') return 1.32;
    if (this.roomId === 'dining_hall') return 1.36;
    if (this.roomId === 'orion_bedroom') return 1.74;
    if (this.roomId === 'hawke_bedroom') return 1.54;
    if (this.roomId === 'pemberton_bedroom') return 1.38;
    if (this.roomId === 'estate_grounds') return 0.96;
    return 1;
  }

  private populateDoorframeFadeZones(): void {
    this.doorframeFadeZones = [];
    if (this.roomId === 'pemberton_bedroom') {
      this.doorframeFadeZones.push({ x: 605, y: 535, w: 210, h: 233 });
    } else if (this.roomId === 'orion_bedroom') {
      this.doorframeFadeZones.push({ x: 705, y: 455, w: 225, h: 313 });
    } else if (this.roomId === 'hawke_bedroom') {
      this.doorframeFadeZones.push({ x: 500, y: 530, w: 235, h: 238 });
    } else if (this.roomId === 'lady_llew_bedroom') {
      this.doorframeFadeZones.push({ x: 565, y: 520, w: 245, h: 248 });
    } else if (this.roomId === 'plush_library') {
      this.doorframeFadeZones.push({ x: 455, y: 545, w: 195, h: 223 });
    } else if (this.roomId === 'hall') {
      this.doorframeFadeZones.push(
        { x: 35, y: 385, w: 125, h: 175 },
        { x: 1216, y: 385, w: 125, h: 175 }
      );
    } else if (this.roomId === 'west_hallway') {
      this.doorframeFadeZones.push(
        { x: 105, y: 365, w: 135, h: 185 },
        { x: 1135, y: 365, w: 135, h: 185 }
      );
    } else if (this.roomId === 'drawing_room') {
      this.doorframeFadeZones.push({ x: 1140, y: 460, w: 165, h: 190 });
    } else if (this.roomId === 'dining_hall' || this.roomId === 'ballroom') {
      this.doorframeFadeZones.push({ x: 590, y: 585, w: 195, h: 183 });
    } else if (this.roomId === 'upper_foyer') {
      this.doorframeFadeZones.push(
        { x: 85, y: 420, w: 135, h: 165 },
        { x: 1155, y: 420, w: 135, h: 165 }
      );
    }
  }

  private applyDoorframeFade(dt: number): void {
    if (this.transitioning || this.doorframeFadeZones.length === 0) return;
    const targets: Array<{ sprite: Phaser.GameObjects.Sprite | null; shadow: Phaser.GameObjects.Image | null }> = [
      { sprite: this.player, shadow: this.playerShadow },
      { sprite: this.companion, shadow: this.companionShadow },
      { sprite: this.sullivanSprite, shadow: this.sullivanShadow },
      { sprite: this.partyNickSprite, shadow: this.partyNickShadow },
    ];
    const blend = Math.min(1, dt * 10);
    for (const entry of targets) {
      const sp = entry.sprite;
      if (!sp || !sp.visible) continue;
      // Check feet and lower-body center against foreground doorframe zones
      const overlapping = this.doorframeFadeZones.some(
        (z) =>
          sp.x >= z.x - 16 &&
          sp.x <= z.x + z.w + 16 &&
          ((sp.y >= z.y && sp.y <= z.y + z.h) || (sp.y - 36 >= z.y && sp.y - 36 <= z.y + z.h))
      );
      const targetAlpha = overlapping ? 0.45 : 1;
      const nextAlpha = sp.alpha + (targetAlpha - sp.alpha) * blend;
      sp.setAlpha(Math.abs(nextAlpha - targetAlpha) < 0.01 ? targetAlpha : nextAlpha);
      if (entry.shadow) {
        entry.shadow.setAlpha(sp.alpha * 0.9);
      }
    }
  }

  private applyPartyNickFacing(dir: FacingDirection, moving: boolean, running: boolean): void {
    const sprite = this.partyNickSprite;
    if (!sprite) return;
    const roomScaleMult = this.getRoomScaleMult();
    // Keep merchant companion slightly shorter than the healer (Path ~136.5 * mult) and aligned with hero (~114 * mult)
    const baseNickHeight =
      this.roomId === 'old_armory' ? 114 : this.roomId === 'cellar_cells' ? 116 : 120;
    const nickTargetHeight = baseNickHeight * roomScaleMult;

    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      if (moving) {
        const animKey = running ? 'nick-run-side' : 'nick-walk-side';
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(animKey, nickTargetHeight));
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = this.textures.exists('nick_side')
        ? 'nick_side'
        : this.textures.exists('npc_nick_revealed')
          ? 'npc_nick_revealed'
          : 'npc_nick';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
      return;
    }

    sprite.setFlipX(false);
    if (moving) {
      const animKey =
        dir === 'down'
          ? running
            ? 'nick-run-front'
            : 'nick-walk-front'
          : running
            ? 'nick-run-back'
            : 'nick-walk-back';
      if (this.anims.exists(animKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey);
        }
        sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(animKey, nickTargetHeight));
        return;
      }
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const idleKey =
      dir === 'up' && this.textures.exists('nick_back')
        ? 'nick_back'
        : this.textures.exists('npc_nick_revealed')
          ? 'npc_nick_revealed'
          : 'npc_nick';
    if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
  }

  private applyHeroFacing(
    sprite: Phaser.GameObjects.Sprite,
    who: 'brent' | 'path' | 'sullivan' | 'pemberton' | 'orion' | 'hawke',
    dir: FacingDirection,
    moving: boolean,
    running: boolean
  ): void {
    const hallScaleMult = this.getRoomScaleMult();
    if (who === 'pemberton' || who === 'orion' || who === 'hawke') {
      if (gameStore.isPembertonAbsent()) {
        who = who === 'pemberton' ? 'orion' : 'hawke';
      }
      const useCasual =
        gameStore.isLlewPartyActive() &&
        gameStore.seenStoryBeats.has('llew_story_bathing_chambers_done') &&
        !gameStore.seenStoryBeats.has('llew_story_morning_adventure_wear');
      const isIndoors = this.roomId !== 'estate_grounds';
      // Consistent relative heights across every pose & direction:
      // Orion tallest (132px), Pemberton almost as tall (126px), Hawke slightly shorter (112px in casual noble attire, 104px unarmed)
      const targetHeight = (who === 'orion' ? 132 : who === 'pemberton' ? 126 : useCasual ? 112 : 104) * hallScaleMult;
      const applyExactScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setOrigin(0.5, 1).setScale(getLlewScaleForHeight(key, targetHeight, fh));
      };

      const useHawkeTravel = who === 'hawke' && gameStore.isHawkeTravelOutfitActive();
      const modePrefix = useCasual ? `${who}_casual` : useHawkeTravel ? 'hawke_travel_unarmed' : `${who}_unarmed`;
      const animPrefix = useCasual ? `${who}-casual` : useHawkeTravel ? 'hawke-travel-unarmed' : `${who}-unarmed`;
      const verb = running && !useCasual ? 'run' : 'walk';

      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        if (moving) {
          const wanted = `${animPrefix}-${verb}`;
          const animKey = this.anims.exists(wanted) ? wanted : `${animPrefix}-walk`;
          if (this.anims.exists(animKey)) {
            if (animKey === 'hawke-unarmed-run') sprite.setFlipX(dir === 'right');
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
              sprite.play(animKey);
            }
            applyExactScale(animKey);
            return;
          }
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey = this.textures.exists(modePrefix) ? modePrefix : who;
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        // hawke_unarmed.png, hawke.png, and hawke_travel.png are natively drawn facing left; hawke_travel_unarmed.png faces right
        if (idleKey === 'hawke_unarmed' || idleKey === 'hawke' || idleKey === 'hawke_travel') {
          sprite.setFlipX(dir === 'right');
        }
        applyExactScale(idleKey);
        return;
      }

      sprite.setFlipX(false);
      if (moving) {
        const wantedAnim = dir === 'up' ? `${animPrefix}-${verb}-up` : `${animPrefix}-${verb}-down`;
        const fallbackAnim = dir === 'up' ? `${animPrefix}-walk-up` : `${animPrefix}-walk-down`;
        const resolvedAnim = this.anims.exists(wantedAnim)
          ? wantedAnim
          : this.anims.exists(fallbackAnim)
            ? fallbackAnim
            : this.anims.exists(`${animPrefix}-walk`)
              ? `${animPrefix}-walk`
              : null;
        if (resolvedAnim) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== resolvedAnim) {
            sprite.play(resolvedAnim);
          }
          applyExactScale(resolvedAnim);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const wantedIdle = dir === 'up' ? `${modePrefix}_back` : `${modePrefix}_front`;
      const resolvedKey = this.textures.exists(wantedIdle)
        ? wantedIdle
        : this.textures.exists(modePrefix)
          ? modePrefix
          : who;
      if (sprite.texture.key !== resolvedKey) sprite.setTexture(resolvedKey);
      applyExactScale(resolvedKey);
      return;
    }

    const baseScaleY =
      (who === 'brent'
        ? 0.38
        : who === 'path'
          ? this.roomId === 'hall'
            ? 0.35
            : 0.39
          : this.roomId === 'hall'
            ? 0.228
            : 0.255) * hallScaleMult;
    const applyCompScale = (key: string) => {
      const sy = baseScaleY * getPartyAnimScaleComp(key);
      const sx = who === 'path' ? sy * 0.86 : sy;
      sprite.setOrigin(0.5, 1).setScale(sx, sy);
    };

    if (who === 'sullivan' && gameStore.isSullivanForcedVeiled()) {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      if (sprite.texture.key !== 'sullivan_veiled') sprite.setTexture('sullivan_veiled');
      applyCompScale('sullivan_veiled');
      sprite.setFlipX(dir === 'left');
      return;
    }

    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      if (moving) {
        const animKey =
          who === 'brent'
            ? running
              ? 'brent-unarmed-run'
              : 'brent-unarmed-walk'
            : who === 'path'
              ? running
                ? 'path-run'
                : 'path-walk'
              : running
                ? 'sullivan-run'
                : 'sullivan-walk';
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          applyCompScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = who === 'brent' ? 'brent_unarmed' : who === 'path' ? 'path_dunning' : 'sullivan';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyCompScale(idleKey);
      return;
    }

    sprite.setFlipX(false);
    if (moving && who !== 'brent') {
      const animKey =
        who === 'path'
          ? dir === 'up'
            ? 'path-walk-up'
            : 'path-walk-down'
          : dir === 'up'
            ? 'sullivan-walk-up'
            : 'sullivan-walk-down';
      if (this.anims.exists(animKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey);
        }
        applyCompScale(animKey);
        return;
      }
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const idleKey =
      who === 'brent'
        ? dir === 'up'
          ? 'brent_unarmed_back'
          : 'brent_unarmed_front'
        : who === 'path'
          ? dir === 'up'
            ? 'path_back'
            : 'path_front'
          : dir === 'up'
            ? 'sullivan_back'
            : 'sullivan_front';
    if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    applyCompScale(idleKey);
  }

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    const isLlewParty = gameStore.isLlewPartyActive();
    const leaderKey = isLlewParty ? 'pemberton' : 'brent';
    const compKey = isLlewParty ? 'orion' : 'path';
    const thirdKey = isLlewParty ? 'hawke' : 'sullivan';

    if (this.restrictedWarnCooldown > 0) {
      this.restrictedWarnCooldown = Math.max(0, this.restrictedWarnCooldown - dt);
    }

    for (const g of this.glows) {
      g.sprite.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 3.1 + g.phase) * 0.06);
    }
    if (this.butlerSprite) {
      this.butlerSprite.setScale(0.35, 0.35 * (1 + Math.sin(this.elapsed * 1.9) * 0.006));
    }
    if (this.edmundSprite) {
      this.edmundSprite.setScale(
        this.edmundDrawingRoomScale,
        this.edmundDrawingRoomScale * (1 + Math.sin(this.elapsed * 1.65) * 0.005)
      );
    }
    for (const bind of this.magicBindVisuals) {
      const t = this.elapsed * 2.4 + bind.phase;
      if (bind.struggle) {
        const shake = Math.sin(this.elapsed * 19 + bind.phase) * (Math.sin(this.elapsed * 2.1) > 0.35 ? 2.2 : 0.4);
        bind.target.x = bind.baseX + shake;
      }
      const bx = bind.target.x;
      const by = bind.target.y;
      bind.ringBottom.setPosition(bx, by - 8).setRotation(t * 0.45);
      bind.ringMid.setPosition(bx, by - 76).setRotation(-t * 0.65);
      bind.glow.setPosition(bx, by - 72).setAlpha(0.28 + Math.sin(t * 1.8) * 0.1);
      bind.bands.clear();
      bind.bands.lineStyle(2.6, 0xd8ceff, 0.85);
      bind.bands.strokeEllipse(bx, by - 66, 56, 18);
      bind.bands.lineStyle(2.2, 0x9fb8ff, 0.78);
      bind.bands.strokeEllipse(bx, by - 92, 48, 15);
      bind.bands.lineStyle(1.8, 0xffffff, 0.55);
      bind.bands.strokeEllipse(bx, by - 40, 52, 16);
    }
    for (const m of this.dustMotes) {
      m.sprite.x = m.baseX + Math.sin(this.elapsed * 0.55 + m.phase) * 18;
      m.sprite.y = m.baseY + Math.cos(this.elapsed * 0.45 + m.phase) * 10;
      m.sprite.setAlpha(m.baseAlpha + Math.sin(this.elapsed * 1.8 + m.phase) * 0.08);
    }
    for (const sp of this.hallPoiSparkles.values()) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.2 + sp.phase);
      sp.container.y = sp.baseY + Math.sin(this.elapsed * 2.1 + sp.phase) * 3.5;
      sp.container.setAlpha(0.58 + pulse * 0.4).setScale(0.88 + pulse * 0.2);
    }

    if (this.dialogueOpen || this.transitioning || this.pembertonEscortInProgress || this.drawingRoomSequenceActive) {
      if (!this.partyScriptedWalkActive && !this.partySittingAtFire) {
        this.applyHeroFacing(this.player, leaderKey, this.playerFacing, false, false);
        this.applyHeroFacing(this.companion, compKey, this.companionFacing, false, false);
        if (this.sullivanSprite) {
          this.applyHeroFacing(this.sullivanSprite, thirdKey, this.sullivanFacing, false, false);
        }
      }
      this.interactHighlightRing.setVisible(false);
      this.interactHighlightTag.setVisible(false);
      this.promptBanner.setVisible(false);
      return;
    }

    if (this.pendingPembertonEscort && this.audienceWaitActive && this.isWaitingForLadyLlewAudience()) {
      this.pendingPembertonEscort = false;
      this.triggerPembertonParlourEscort();
      return;
    }

    // Allow active Crimson Dusk countdown to continue while inside the mansion
    if (gameStore.crimsonDuskActive) {
      const duskDt = Math.min(Math.max(delta / 1000, 0), 1.0);
      gameStore.tickActiveCrimsonDuskIndoors(duskDt);
    }

    let vx = 0;
    let vy = 0;
    let gpSprint = false;
    let gpInteractPressed = false;

    if (this.cursors?.left.isDown || this.keys?.A.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.keys?.D.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.keys?.W.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.keys?.S.isDown) vy += 1;

    // Hardware gamepad support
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
    const speed = isRunning ? 305 : 210;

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
      if (dist <= 12) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
        if (this.pendingInteract) {
          const target = this.pendingInteract;
          this.pendingInteract = null;
          target.onInteract();
          return;
        }
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    const moving = Math.abs(vx) > 1 || Math.abs(vy) > 1;
    let movedThisFrame = false;
    if (moving) {
      const stepDist = Math.hypot(vx * dt, vy * dt);
      const nextX = this.player.x + vx * dt;
      const nextY = this.player.y + vy * dt;

      // In the Main Hall, if the player attempts to walk up the grand staircase or into the parlour archway,
      // stop them cleanly and have the House Steward block entry (B Story only).
      if (this.roomId === 'hall' && !isLlewParty && !gameStore.isMergedStoryActive() && this.restrictedWarnCooldown <= 0) {
        const tryingStairs = nextX >= 365 && nextX <= 565 && nextY <= 520 && vy < -5;
        const tryingParlour = nextX >= 1062 && nextY >= 475 && nextY <= 545 && vx > 5;
        if (tryingStairs) {
          if (this.isWaitingForLadyLlewAudience()) {
            this.triggerButlerRestrictedReminder('the grand staircase');
          } else {
            this.triggerFreeRoamStewardBlock('the grand staircase');
          }
          return;
        }
        if (tryingParlour) {
          if (this.isWaitingForLadyLlewAudience()) {
            this.triggerButlerRestrictedReminder('the parlour');
          } else {
            this.triggerFreeRoamStewardBlock('the parlour');
          }
          return;
        }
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
        if (!movedThisFrame && stepDist > 0.1) {
          const baseAngle = Math.atan2(vy, vx);
          for (const offset of [0.35, -0.35, 0.65, -0.65, 0.95, -0.95]) {
            const ang = baseAngle + offset;
            const sx = this.player.x + Math.cos(ang) * stepDist * 0.88;
            const sy = this.player.y + Math.sin(ang) * stepDist * 0.88;
            if (!this.isBlocked(sx, sy)) {
              this.player.x = sx;
              this.player.y = sy;
              movedThisFrame = true;
              break;
            }
          }
        }
      }
      if (!movedThisFrame && this.moveTarget) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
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
        if (this.pathTrail.length > 76) this.pathTrail.shift();
      }
    }

    if (movedThisFrame) {
      this.stepAudioTimer += dt;
      if (this.stepAudioTimer >= (isRunning ? 0.28 : 0.42)) {
        this.stepAudioTimer = 0;
        if (this.roomId === 'cellar_cells' || this.roomId === 'estate_grounds') {
          audioManager.playFootstep('cobble');
        } else {
          audioManager.playManorFloorboardStep();
        }
      }
    } else {
      this.stepAudioTimer = Math.min(this.stepAudioTimer, 0.28);
    }

    this.applyHeroFacing(this.player, leaderKey, this.playerFacing, moving, isRunning);
    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);

    // Path (or Orion) follows smoothly
    const compTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 7)] ?? {
      x: this.player.x - (this.facingRight ? 46 : -46),
      y: this.player.y + 14,
    };
    const cdx = compTarget.x - this.companion.x;
    const cdy = compTarget.y - this.companion.y;
    const cdist = Math.hypot(cdx, cdy);
    const compMoving = cdist > 14;
    if (compMoving) {
      const step = Math.min(cdist, speed * 0.96 * dt);
      this.companion.x += (cdx / cdist) * step;
      this.companion.y += (cdy / cdist) * step;
      this.companionFacing =
        Math.abs(cdx) >= Math.abs(cdy) ? (cdx < 0 ? 'left' : 'right') : cdy < 0 ? 'up' : 'down';
    }
    this.applyHeroFacing(this.companion, compKey, this.companionFacing, compMoving, isRunning);
    this.companion.setDepth(this.companion.y);
    this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);

    // Sullivan (or Hawke) follows if joined
    if (this.sullivanSprite && this.sullivanShadow) {
      const sulTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 20)] ?? {
        x: this.companion.x + 68,
        y: this.companion.y + 16,
      };
      const sdx = sulTarget.x - this.sullivanSprite.x;
      const sdy = sulTarget.y - this.sullivanSprite.y;
      const sdist = Math.hypot(sdx, sdy);
      const sulMoving = sdist > 14;
      if (sulMoving) {
        const step = Math.min(sdist, speed * 0.94 * dt);
        this.sullivanSprite.x += (sdx / sdist) * step;
        this.sullivanSprite.y += (sdy / sdist) * step;
        this.sullivanFacing =
          Math.abs(sdx) >= Math.abs(sdy) ? (sdx < 0 ? 'left' : 'right') : sdy < 0 ? 'up' : 'down';
      }
      this.applyHeroFacing(this.sullivanSprite, thirdKey, this.sullivanFacing, sulMoving, isRunning);
      this.sullivanSprite.setDepth(this.sullivanSprite.y);
      this.sullivanShadow
        .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
        .setDepth(this.sullivanSprite.y - 1);
    }

    // Merchant companion follows smoothly whenever active in party
    if (this.partyNickSprite && this.partyNickShadow) {
      const nickTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 18)] ?? {
        x: this.companion.x - (this.facingRight ? 54 : -54),
        y: this.companion.y + 12,
      };
      const ndx = nickTarget.x - this.partyNickSprite.x;
      const ndy = nickTarget.y - this.partyNickSprite.y;
      const ndist = Math.hypot(ndx, ndy);
      const nickMoving = ndist > 18;
      if (nickMoving) {
        const step = Math.min(ndist, speed * 0.94 * dt);
        this.partyNickSprite.x += (ndx / ndist) * step;
        this.partyNickSprite.y += (ndy / ndist) * step;
        this.partyNickFacing =
          Math.abs(ndx) >= Math.abs(ndy) ? (ndx < 0 ? 'left' : 'right') : ndy < 0 ? 'up' : 'down';
      }
      this.applyPartyNickFacing(this.partyNickFacing, nickMoving, isRunning);
      this.partyNickSprite.setDepth(this.partyNickSprite.y);
      this.partyNickShadow
        .setPosition(this.partyNickSprite.x, this.partyNickSprite.y - 2)
        .setDepth(this.partyNickSprite.y - 1);
    }

    this.mStoryFollowers?.update(
      dt,
      this.pathTrail,
      { x: this.companion.x, y: this.companion.y },
      this.playerFacing,
      isRunning,
      false
    );

    this.applyDoorframeFade(dt);

    // Duchess trails on the heels of the last person in the party so she never crowds the leader or blocks POIs
    if (this.roomId === 'estate_grounds' && this.lapdogSprite && this.lapdogShadow) {
      this.lapdogOrbitPhase += dt * 1.1;
      const tailMember = this.partyNickSprite ?? this.sullivanSprite ?? this.companion;
      const trailIdx = this.partyNickSprite || this.sullivanSprite ? 30 : 18;
      const trailAnchor = this.pathTrail[Math.max(0, this.pathTrail.length - trailIdx)];
      // Stand ~50px behind the tail party member (away from the leader)
      const awayDx = tailMember.x - this.player.x;
      const awayDy = tailMember.y - this.player.y;
      const awayLen = Math.hypot(awayDx, awayDy) || 1;
      const behindX = tailMember.x + (awayDx / awayLen) * 48 + Math.cos(this.lapdogOrbitPhase) * 14;
      const behindY = tailMember.y + (awayDy / awayLen) * 34 + Math.sin(this.lapdogOrbitPhase) * 10 + 8;
      let targetX = trailAnchor && this.pathTrail.length > trailIdx ? trailAnchor.x : behindX;
      let targetY = trailAnchor && this.pathTrail.length > trailIdx ? trailAnchor.y + 10 : behindY;
      // Keep Duchess at least 78px away from the leader so she stays behind the party
      const leaderDistToTarget = Math.hypot(targetX - this.player.x, targetY - this.player.y);
      if (leaderDistToTarget < 78) {
        targetX = behindX;
        targetY = behindY;
      }
      if (this.isBlocked(targetX, targetY)) {
        targetX = tailMember.x;
        targetY = tailMember.y + 14;
      }
      const ddx = targetX - this.lapdogSprite.x;
      const ddy = targetY - this.lapdogSprite.y;
      const ddist = Math.hypot(ddx, ddy);
      const dogMoving = ddist > 22;
      if (dogMoving) {
        const dogSpeed = ddist > 150 ? 225 : 155;
        const step = Math.min(ddist, dogSpeed * dt);
        const nx = this.lapdogSprite.x + (ddx / ddist) * step;
        const ny = this.lapdogSprite.y + (ddy / ddist) * step;
        if (!this.isBlocked(nx, ny)) {
          this.lapdogSprite.x = nx;
          this.lapdogSprite.y = ny;
        } else if (!this.isBlocked(nx, this.lapdogSprite.y)) {
          this.lapdogSprite.x = nx;
        } else if (!this.isBlocked(this.lapdogSprite.x, ny)) {
          this.lapdogSprite.y = ny;
        } else {
          // Gently pull toward tail member if snagged around fountain rim
          const tdx = tailMember.x - this.lapdogSprite.x;
          const tdy = tailMember.y - this.lapdogSprite.y;
          const tdist = Math.hypot(tdx, tdy);
          if (tdist > 36) {
            this.lapdogSprite.x += (tdx / tdist) * step * 0.8;
            this.lapdogSprite.y += (tdy / tdist) * step * 0.8;
          }
        }
        if (Math.abs(ddx) > 4) {
          this.lapdogFacingRight = ddx >= 0;
        }
        this.lapdogSprite.setFlipX(!this.lapdogFacingRight);
        if (this.anims.exists('estate-lapdog-trot')) {
          if (!this.lapdogSprite.anims.isPlaying || this.lapdogSprite.anims.currentAnim?.key !== 'estate-lapdog-trot') {
            this.lapdogSprite.play('estate-lapdog-trot');
          }
        }
      } else {
        // Face toward the tail of the party snootily when paused
        if (Math.abs(tailMember.x - this.lapdogSprite.x) > 6) {
          this.lapdogFacingRight = tailMember.x >= this.lapdogSprite.x;
          this.lapdogSprite.setFlipX(!this.lapdogFacingRight);
        }
        if (this.lapdogSprite.anims.isPlaying) {
          this.lapdogSprite.anims.stop();
        }
        if (this.textures.exists('npc_estate_lapdog') && this.lapdogSprite.texture.key !== 'npc_estate_lapdog') {
          this.lapdogSprite.setTexture('npc_estate_lapdog');
        }
      }
      this.lapdogSprite.setOrigin(0.5, 1).setScale(0.17).setDepth(this.lapdogSprite.y);
      this.lapdogShadow
        .setPosition(this.lapdogSprite.x, this.lapdogSprite.y - 1)
        .setDepth(this.lapdogSprite.y - 1);
      if (this.lapdogInteractive) {
        this.lapdogInteractive.x = this.lapdogSprite.x;
        this.lapdogInteractive.y = this.lapdogSprite.y;
      }

      // Periodic high-pitched yapping while trailing the party
      this.lapdogYapTimer -= dt;
      if (this.lapdogYapTimer <= 0) {
        this.lapdogYapTimer = Phaser.Math.FloatBetween(3.4, 6.2);
        this.triggerLapdogYapBubble(false);
      }
    }

    // Automatic room transitions when walking onto stairways or doorways (no need to click the POI)
    if (!this.transitioning && !this.dialogueOpen && !this.drawingRoomSequenceActive && !this.partyScriptedWalkActive) {
      for (const pt of this.interactives) {
        const autoR = this.getAutoTransitionRadius(pt);
        if (autoR <= 0) continue;
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y);
        if (this.autoTriggerIgnoreIds.has(pt.id)) {
          if (d > autoR + 24) {
            this.autoTriggerIgnoreIds.delete(pt.id);
          }
          continue;
        }
        if (movedThisFrame && this.elapsed > 0.32 && d <= autoR) {
          this.autoTriggerIgnoreIds.add(pt.id);
          this.moveTarget = null;
          this.pendingInteract = null;
          this.moveMarker.setVisible(false);
          pt.onInteract();
          return;
        }
      }
    }

    // Nearest interactive proximity highlight ring + prompt banner (no floating item names in cellar_cells or estate_grounds)
    // Prefer static estate POIs over Duchess when both are within interaction range
    let nearest: MansionInteractive | null = null;
    let bestD = Infinity;
    for (const pt of this.interactives) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y);
      if (d <= pt.radius) {
        const effD = pt.id === 'grounds_estate_lapdog' ? d + 34 : d;
        if (effD < bestD) {
          bestD = effD;
          nearest = pt;
        }
      }
    }

    if (nearest) {
      const pulse = 1 + 0.12 * Math.sin(this.elapsed * 5.2);
      this.interactHighlightRing
        .setPosition(nearest.x, nearest.y - 6)
        .setScale(pulse, pulse * 0.56)
        .setVisible(true);
      if (this.roomId === 'cellar_cells' || this.roomId === 'estate_grounds') {
        this.interactHighlightTag.setVisible(false);
      } else {
        this.interactHighlightTag
          .setText(`[E] ${nearest.label}`)
          .setPosition(nearest.x, nearest.y - 36 - Math.sin(this.elapsed * 4.5) * 3)
          .setVisible(true);
      }
      this.promptBanner.setText(`[E / Space] ${nearest.label}`).setVisible(true);
      if (
        gpInteractPressed ||
        (this.keys && (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)))
      ) {
        nearest.onInteract();
      }
    } else {
      this.interactHighlightRing.setVisible(false);
      this.interactHighlightTag.setVisible(false);
      this.promptBanner.setVisible(false);
    }
  }

  private getAutoTransitionRadius(pt: MansionInteractive): number {
    const isLlewStory = gameStore.isLlewPartyActive();
    const id = pt.id;
    // Stairways & open hall archways transition automatically on walk-in; doors still require interaction
    if (
      id === 'upper_foyer_to_main_hall' ||
      id === 'upper_foyer_to_main_hall_left' ||
      id === 'west_hall_to_main_hall' ||
      id === 'drawing_to_hall' ||
      id === 'cellar_stairs_exit'
    ) {
      return 56;
    }
    if (id === 'hall_staircase' && isLlewStory) return 60;
    if (id === 'hall_left_arch' && (isLlewStory || !this.isWaitingForLadyLlewAudience())) return 54;
    if (id === 'hall_drawing_room_arch' && isLlewStory) return 54;
    return 0;
  }
}
