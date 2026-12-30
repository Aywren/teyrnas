import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { MStoryFollowersController } from '../mStoryFollowers';
import { audioManager } from '../audio';
import { SOUTHERN_ROAD_QUEST_COORDS } from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { getNickScaleForHeight, getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import { gameStore } from '../state';
import type { DialoguePayload, FacingDirection, SanctuaryRoomId, SavedLocation } from '../types';
import type { PaintedRealmMapData } from './PrototypeRealmScene';

interface SanctuaryInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface SanctuaryDoorExit {
  id: string;
  x: number;
  y: number;
  radius: number;
  rect?: { minX: number; maxX: number; minY: number; maxY: number };
  onEnter: () => void;
}

interface SanctuaryBlocker {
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

const ROOM_META: Record<SanctuaryRoomId, { title: string; subtitle: string; bgKey: string }> = {
  vestibule: {
    title: 'Memory-Woven Sanctuary — Grand Entry Vestibule',
    subtitle: 'Sun-dappled sandstone colonnade, amber sconces, and quiet archival halls',
    bgKey: 'interior_sanctuary_vestibule',
  },
  cloister: {
    title: 'Memory-Woven Sanctuary — Hall of Preserved Echoes',
    subtitle: 'Stained-glass lancets, Hearthguard banners, and hushed memorial plinths',
    bgKey: 'interior_sanctuary_cloister',
  },
  scriptorium: {
    title: 'Memory-Woven Sanctuary — Scriptorium & Memorial Study',
    subtitle: 'Oak bookcases, candlelit cartography desks, and a quiet sage-scented hearth',
    bgKey: 'interior_sanctuary_scriptorium',
  },
  conservatory: {
    title: 'Memory-Woven Sanctuary — Lantern Conservatory & Loom Gallery',
    subtitle: 'Tranquil reflecting basin encircled by golden-threaded memory looms',
    bgKey: 'interior_sanctuary_conservatory',
  },
  rotunda: {
    title: 'Memory-Woven Sanctuary — Inner Archive Rotunda',
    subtitle: 'Starlit compass mosaic, fluted columns, and the bronze armillary dais',
    bgKey: 'interior_sanctuary_rotunda',
  },
};

export const SANCTUARY_ECHO_IDS = [
  'sanctuary_echo_1',
  'sanctuary_echo_2',
  'sanctuary_echo_3',
  'sanctuary_echo_4',
  'sanctuary_echo_5',
] as const;

export function getSanctuaryEchoCount(): number {
  let count = 0;
  for (const id of SANCTUARY_ECHO_IDS) {
    if (gameStore.seenStoryBeats.has(id)) count += 1;
  }
  return count;
}

export function getSanctuaryMapData(currentRoomId: SanctuaryRoomId): PaintedRealmMapData {
  const sentinelDefeated = gameStore.seenStoryBeats.has('sr_sanctuary_sentinel_defeated');
  const isVisited = (id: SanctuaryRoomId): boolean =>
    id === currentRoomId || gameStore.seenStoryBeats.has(`sanctuary_visited_${id}`);

  return {
    realmId: 'memory_sanctuary',
    realmTitle: 'Memory-Woven Sanctuary',
    levelRange: 'Echoes of the Fallen',
    currentRoomId,
    cols: 3,
    rows: 3,
    rooms: [
      {
        id: 'rotunda',
        shortLines: ['Inner Archive', 'Rotunda'],
        fullTitle: ROOM_META.rotunda.title,
        col: 1,
        row: 0,
        isEntry: false,
        isBoss: true,
        isSecret: false,
        isSpring: false,
        visited: isVisited('rotunda'),
        bossDefeated: sentinelDefeated,
        hasSouthRoadExit: false,
      },
      {
        id: 'conservatory',
        shortLines: ['Lantern', 'Conservatory'],
        fullTitle: ROOM_META.conservatory.title,
        col: 1,
        row: 1,
        isEntry: false,
        isBoss: false,
        isSecret: false,
        isSpring: true,
        visited: isVisited('conservatory'),
        bossDefeated: false,
        hasSouthRoadExit: false,
      },
      {
        id: 'cloister',
        shortLines: ['Hall of', 'Echoes'],
        fullTitle: ROOM_META.cloister.title,
        col: 0,
        row: 2,
        isEntry: false,
        isBoss: false,
        isSecret: false,
        isSpring: false,
        visited: isVisited('cloister'),
        bossDefeated: false,
        hasSouthRoadExit: false,
      },
      {
        id: 'vestibule',
        shortLines: ['Grand Entry', 'Vestibule'],
        fullTitle: ROOM_META.vestibule.title,
        col: 1,
        row: 2,
        isEntry: true,
        isBoss: false,
        isSecret: false,
        isSpring: false,
        visited: isVisited('vestibule'),
        bossDefeated: false,
        hasSouthRoadExit: true,
      },
      {
        id: 'scriptorium',
        shortLines: ['Memorial', 'Scriptorium'],
        fullTitle: ROOM_META.scriptorium.title,
        col: 2,
        row: 2,
        isEntry: false,
        isBoss: false,
        isSecret: false,
        isSpring: false,
        visited: isVisited('scriptorium'),
        bossDefeated: false,
        hasSouthRoadExit: false,
      },
    ],
    connections: [
      { from: 'vestibule', to: 'cloister', bidirectional: true },
      { from: 'vestibule', to: 'scriptorium', bidirectional: true },
      { from: 'vestibule', to: 'conservatory', bidirectional: true },
      { from: 'cloister', to: 'conservatory', bidirectional: true },
      { from: 'conservatory', to: 'rotunda', bidirectional: true },
    ],
  };
}

export class MemorySanctuaryScene extends Phaser.Scene {
  private roomId: SanctuaryRoomId = 'vestibule';
  private returnPos: { x: number; y: number } = {
    x: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x,
    y: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y + 135,
  };
  private spawnPos: { x: number; y: number } | null = null;
  private initialFacing: FacingDirection = 'up';
  private postSentinelVictory = false;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private nickSprite!: Phaser.GameObjects.Sprite;
  private nickShadow!: Phaser.GameObjects.Image;
  private nickAura!: Phaser.GameObjects.Image;
  private sentinelSprite: Phaser.GameObjects.Image | null = null;
  private sentinelShadow: Phaser.GameObjects.Image | null = null;

  private walkablePolygon: Point2D[] = [];
  private blockers: SanctuaryBlocker[] = [];
  private interactives: SanctuaryInteractive[] = [];
  private doorExits: SanctuaryDoorExit[] = [];
  private doorGraceExits: Set<string> = new Set();
  private doorTransitionCooldown = 0.35;
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private threadOrbs: Array<{ orb: Phaser.GameObjects.Image; halo: Phaser.GameObjects.Image; baseY: number; phase: number }> = [];
  private dustMotes: DustMote[] = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: SanctuaryInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private promptBanner!: Phaser.GameObjects.Text;
  private roomTitleBg!: Phaser.GameObjects.Rectangle;
  private roomTitleText!: Phaser.GameObjects.Text;
  private roomSubtitleText!: Phaser.GameObjects.Text;

  private dialogueOpen = false;
  private transitioning = false;
  private elapsed = 0;
  private stepAudioTimer = 0;
  private playerFacing: FacingDirection = 'up';
  private companionFacing: FacingDirection = 'up';
  private nickFacing: FacingDirection = 'up';
  private resizeHandler: (() => void) | null = null;
  private gpInteractWasDown = false;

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
    super({ key: 'MemorySanctuaryScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'MemorySanctuaryScene',
      sanctuaryRoomId: this.roomId,
      returnPos: { x: Math.round(this.returnPos.x), y: Math.round(this.returnPos.y) },
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      facing: this.playerFacing,
      companionPos: this.companion ? { x: Math.round(this.companion.x), y: Math.round(this.companion.y) } : null,
      sullivanPos: null,
    };
  }

  public init(data?: {
    roomId?: SanctuaryRoomId;
    returnPos?: { x: number; y: number };
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    postSentinelVictory?: boolean;
  }): void {
    this.roomId = data?.roomId ?? 'vestibule';
    this.returnPos = data?.returnPos ?? {
      x: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.x,
      y: SOUTHERN_ROAD_QUEST_COORDS.sanctuaryEntrance.y + 135,
    };
    this.spawnPos = data?.spawnPos ?? null;
    this.initialFacing = data?.facing ?? 'up';
    this.postSentinelVictory = Boolean(data?.postSentinelVictory);

    this.dialogueOpen = false;
    this.transitioning = false;
    this.elapsed = 0;
    this.stepAudioTimer = 0;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.nickFacing = this.initialFacing;
    this.walkablePolygon = [];
    this.blockers = [];
    this.interactives = [];
    this.doorExits = [];
    this.doorGraceExits = new Set();
    this.doorTransitionCooldown = 0.35;
    this.glows = [];
    this.threadOrbs = [];
    this.dustMotes = [];
    this.pathTrail = [];
    this.sentinelSprite = null;
    this.sentinelShadow = null;
    this.gpInteractWasDown = false;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'MemorySanctuaryScene'], 'Loading Memory Sanctuary...');
  }


  public create(): void {
    const meta = ROOM_META[this.roomId];
    gameStore.screen = 'playing';
    gameStore.activeSceneName = `MemorySanctuaryScene:${this.roomId}`;
    gameStore.seenStoryBeats.add(`sanctuary_visited_${this.roomId}`);
    gameEvents.emit('hud:prompt', 'M: Map • Shift: Run • C: Menu • Q: Quest Log • B: Talk • E: Interact');
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('memory_sanctuary');

    this.cameras.main.setBackgroundColor('#1f1912');
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);

    if (this.textures.exists(meta.bgKey)) {
      this.add.image(ROOM_W * 0.5, ROOM_H * 0.5, meta.bgKey).setDisplaySize(ROOM_W, ROOM_H).setDepth(-100);
    } else {
      this.add.rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x3b3024).setDepth(-100);
    }

    let defaultSpawn = { x: 688, y: 615 };
    if (this.roomId === 'vestibule') {
      defaultSpawn = this.buildVestibule();
    } else if (this.roomId === 'cloister') {
      defaultSpawn = this.buildCloister();
    } else if (this.roomId === 'scriptorium') {
      defaultSpawn = this.buildScriptorium();
    } else if (this.roomId === 'conservatory') {
      defaultSpawn = this.buildConservatory();
    } else {
      defaultSpawn = this.buildRotunda();
    }

    const start = this.spawnPos
      ? {
          x: Phaser.Math.Clamp(this.spawnPos.x, 90, ROOM_W - 90),
          y: Phaser.Math.Clamp(this.spawnPos.y, 130, ROOM_H - 60),
        }
      : defaultSpawn;

    this.doorTransitionCooldown = 0.25;
    for (const ex of this.doorExits) {
      if (this.isPointInDoorExit(start.x, start.y, ex, 12)) {
        this.doorGraceExits.add(ex.id);
      }
    }

    this.spawnDustMotes();

    this.moveMarker = this.add
      .circle(0, 0, 15, 0xffe08a, 0.24)
      .setStrokeStyle(2, 0xb8863c, 0.85)
      .setVisible(false)
      .setDepth(6);

    // Spawn Brent, Path, and Nick (no floating labels!)
    const scaleMult = this.roomId === 'scriptorium' ? 1.04 : 0.88;
    const initFlipX = this.initialFacing === 'left';
    const brentTex =
      this.initialFacing === 'down'
        ? 'brent_unarmed_front'
        : this.initialFacing === 'up'
          ? 'brent_unarmed_back'
          : 'brent_unarmed';
    const pathTex =
      this.initialFacing === 'down' ? 'path_front' : this.initialFacing === 'up' ? 'path_back' : 'path_dunning';
    const nickTex = this.textures.exists('npc_nick_revealed') ? 'npc_nick_revealed' : 'npc_nick';

    this.playerShadow = this.add
      .image(start.x, start.y - 2, 'ground_shadow')
      .setScale(0.8 * scaleMult, 0.64 * scaleMult)
      .setDepth(start.y - 1);
    this.player = this.add
      .sprite(start.x, start.y, brentTex)
      .setOrigin(0.5, 1)
      .setScale(0.36 * scaleMult)
      .setFlipX(initFlipX)
      .setDepth(start.y);

    const compX = Phaser.Math.Clamp(start.x - 48, 120, ROOM_W - 120);
    const compY = Phaser.Math.Clamp(start.y + 14, 160, ROOM_H - 65);
    this.companionShadow = this.add
      .image(compX, compY - 2, 'ground_shadow')
      .setScale(0.82 * scaleMult, 0.64 * scaleMult)
      .setDepth(compY - 1);
    const pathInitComp = getPartyAnimScaleComp(pathTex);
    this.companion = this.add
      .sprite(compX, compY, pathTex)
      .setOrigin(0.5, 1)
      .setScale(0.35 * scaleMult * pathInitComp * 0.88, 0.35 * scaleMult * pathInitComp)
      .setFlipX(initFlipX)
      .setDepth(compY);

    const nickX = Phaser.Math.Clamp(start.x + 48, 120, ROOM_W - 120);
    const nickY = Phaser.Math.Clamp(start.y + 18, 160, ROOM_H - 65);
    this.nickShadow = this.add
      .image(nickX, nickY - 2, 'ground_shadow')
      .setScale(0.8 * scaleMult, 0.62 * scaleMult)
      .setDepth(nickY - 1);
    this.nickSprite = this.add
      .sprite(nickX, nickY, nickTex)
      .setOrigin(0.5, 1)
      .setScale(0.215 * scaleMult)
      .setFlipX(initFlipX)
      .setVisible(!gameStore.isMergedStoryActive())
      .setDepth(nickY);
    if (gameStore.isMergedStoryActive()) {
      this.nickShadow.setVisible(false);
    }
    this.nickAura = this.add
      .image(nickX, nickY - 70, 'soft_glow')
      .setTint(0xffbe4a)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.72)
      .setAlpha(gameStore.isLlewPartyActive() || gameStore.isMergedStoryActive() ? 0 : 0.28)
      .setVisible(!gameStore.isLlewPartyActive() && !gameStore.isMergedStoryActive())
      .setDepth(nickY + 2);

    this.mStoryFollowers = new MStoryFollowersController(this, {
      scaleMult: scaleMult * 0.9,
      followDistOrion: 175,
      followDistHawke: 255,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    this.pathTrail = [{ x: start.x, y: start.y }];
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);

    // Proximity-only interactive highlight ring (ZERO static floating name plates on items!)
    this.interactHighlightRing = this.add
      .circle(0, 0, 26, 0xffdf8e, 0.18)
      .setStrokeStyle(2.5, 0xffdf8e, 0.9)
      .setVisible(false)
      .setDepth(3950);

    this.promptBanner = this.add
      .text(ROOM_W * 0.5, ROOM_H - 30, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff6dc',
        backgroundColor: 'rgba(24, 18, 13, 0.88)',
        padding: { x: 16, y: 7 },
        stroke: '#120d08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4200)
      .setVisible(false);

    this.roomTitleBg = this.add
      .rectangle(ROOM_W * 0.5, 34, 540, 52, 0x241a11, 0.84)
      .setStrokeStyle(1.5, 0xdfb972, 0.66)
      .setScrollFactor(0)
      .setDepth(4190);
    this.roomTitleText = this.add
      .text(ROOM_W * 0.5, 24, meta.title, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '17.5px',
        color: '#fff3d6',
        stroke: '#120c08',
        strokeThickness: 2,
      })
      .setResolution(2)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);
    this.roomSubtitleText = this.add
      .text(ROOM_W * 0.5, 46, meta.subtitle, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '12.5px',
        color: '#e5d4b6',
      })
      .setResolution(2)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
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
    }

    // Allow direct click-to-interact only when already standing in range (mouse click-to-move disabled)
    this.input.on('pointerdown', () => {
      if (this.dialogueOpen || this.transitioning) return;
      audioManager.unlock();
      // Clicking characters/NPCs/companions does nothing; use [E] / Space to interact.
    });

    const onDialogueState = (open: boolean) => {
      this.dialogueOpen = open;
    };
    gameEvents.on('ui:dialogue-state', onDialogueState);
    this.events.once('shutdown', () => {
      gameEvents.off('ui:dialogue-state', onDialogueState);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(360, 14, 11, 8);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    // First-time arrival welcome inside the Vestibule
    if (this.roomId === 'vestibule' && !gameStore.seenStoryBeats.has('sr_sanctuary_entered_intro')) {
      gameStore.seenStoryBeats.add('sr_sanctuary_entered_intro');
      void gameStore.saveNow();
      this.time.delayedCall(460, () => {
        if (!this.scene.isActive('MemorySanctuaryScene')) return;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Echoes of the Fallen • Inside the Memory-Woven Sanctuary',
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'Warm amber light drifts down from vaulted sandstone arches onto concentric mosaic tiles. No dust chokes the air—instead, the quiet hush of a tended library greets Brent, Path, and Nick, with delicate golden threads glimmering faintly in the alcoves.\n\n' +
            'Nick exhales slowly, his gaze sweeping the grand vestibule: "He was here—not long ago, either. Look at the sconces. Still burning clean. Gray hasn\'t left traps for us; he\'s already moved on. Walk the wings, lads. Touch those shimmering threads if they call to us—this place is brimming with old voices."',
          actions: [
            {
              label: 'Explore the Sanctuary',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
              },
            },
          ],
        } as DialoguePayload);
      });
    } else if (
      this.roomId === 'rotunda' &&
      this.postSentinelVictory &&
      !gameStore.seenStoryBeats.has('sr_sanctuary_clue_found')
    ) {
      this.time.delayedCall(460, () => {
        if (!this.scene.isActive('MemorySanctuaryScene')) return;
        this.openFinalSanctuaryRevelation();
      });
    }
  }

  private addLanternGlow(x: number, y: number, tint = 0xffcf7a, scale = 1.1, alpha = 0.3): void {
    if (!this.textures.exists('soft_glow')) return;
    const g = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(y + 12);
    this.glows.push({ sprite: g, baseAlpha: alpha, phase: Math.random() * Math.PI * 2 });
  }

  /**
   * Subtle glowing memory-thread visual (NO floating text label!).
   */
  private addMemoryThreadVisual(x: number, y: number, seenBeatId: string): void {
    const alreadyTouched = gameStore.seenStoryBeats.has(seenBeatId);
    const halo = this.add
      .image(x, y - 24, 'soft_glow')
      .setTint(alreadyTouched ? 0xc2d8ff : 0xffcf6e)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(alreadyTouched ? 0.65 : 0.92)
      .setAlpha(alreadyTouched ? 0.24 : 0.42)
      .setDepth(y + 4);
    const orbTex = this.textures.exists('sparkle_star') ? 'sparkle_star' : 'soft_glow';
    const orb = this.add
      .image(x, y - 26, orbTex)
      .setTint(alreadyTouched ? 0xddeaff : 0xffeaa8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(alreadyTouched ? 0.55 : 0.85)
      .setAlpha(alreadyTouched ? 0.55 : 0.92)
      .setDepth(y + 6);
    this.threadOrbs.push({ orb, halo, baseY: y - 26, phase: Math.random() * Math.PI * 2 });
  }

  private recordMemoryEcho(beatId: string): void {
    if (!gameStore.seenStoryBeats.has(beatId)) {
      gameStore.seenStoryBeats.add(beatId);
      gameStore.stats.xp += 35;
      void gameStore.saveNow();
      gameStore.emitHudUpdate();
    }
  }

  // =========================================================================
  // ROOM 1: GRAND ENTRY VESTIBULE
  // =========================================================================
  private buildVestibule(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 375, y: 205 },
      { x: 1005, y: 205 },
      { x: 1170, y: 365 },
      { x: 1165, y: 630 },
      { x: 215, y: 630 },
      { x: 210, y: 365 },
    ];
    this.blockers = [
      { x: 482, y: 218, w: 120, h: 42 }, // upper-left bookshelf
      { x: 895, y: 218, w: 115, h: 40 }, // upper-right bench
    ];

    this.addLanternGlow(595, 195, 0xffd17c, 1.0, 0.28);
    this.addLanternGlow(785, 195, 0xffd17c, 1.0, 0.28);
    this.addLanternGlow(295, 315, 0xffcf7a, 0.9, 0.24);
    this.addLanternGlow(1080, 315, 0xffcf7a, 0.9, 0.24);

    // Invisible automatic doorway transitions filling the full width & depth of each doorway arch
    this.doorExits.push(
      {
        id: 'vestibule_exit_south',
        x: 688,
        y: 630,
        radius: 64,
        rect: { minX: 600, maxX: 776, minY: 598, maxY: 665 },
        onEnter: () => this.exitToSouthernRoad(),
      },
      {
        id: 'vestibule_arch_west',
        x: 245,
        y: 355,
        radius: 78,
        rect: { minX: 175, maxX: 305, minY: 270, maxY: 445 },
        onEnter: () => this.transitionToRoom('cloister', { x: 820, y: 525 }, 'left'),
      },
      {
        id: 'vestibule_arch_east',
        x: 1125,
        y: 355,
        radius: 78,
        rect: { minX: 1070, maxX: 1200, minY: 270, maxY: 445 },
        onEnter: () => this.transitionToRoom('scriptorium', { x: 385, y: 360 }, 'right'),
      },
      {
        id: 'vestibule_arch_north',
        x: 688,
        y: 220,
        radius: 68,
        rect: { minX: 605, maxX: 771, minY: 185, maxY: 255 },
        onEnter: () => this.transitionToRoom('conservatory', { x: 688, y: 555 }, 'up'),
      }
    );

    // Interactive Memory I: Woven Threshold Thread
    this.addMemoryThreadVisual(688, 395, 'sanctuary_echo_1');
    this.interactives.push({
      id: 'vestibule_memory_1',
      x: 688,
      y: 395,
      radius: 78,
      label: 'Touch the Shimmering Threshold Thread',
      onInteract: () => {
        audioManager.playTarotChime();
        this.recordMemoryEcho('sanctuary_echo_1');
        const count = getSanctuaryEchoCount();
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Echo of the Fallen (${count}/5) • Watch-Captain Kaelen`,
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'As Nick extends a hesitant hand, the golden filament hums like a harp string and fills the vestibule with a warm, gravelly voice from centuries past:\n\n' +
            '"Lanterns lit and boots dry, travelers! Whether mortal blood or Veiled kin, every soul who crosses the Hearthguard threshold shares the same warm bread tonight..."\n\n' +
            'Nick freezes, his breath catching in his throat. "That\'s... that\'s Kaelen. Captain Kaelen of the old Hearthguard. He fell three hundred winters ago—and his voice isn\'t warped or hollowed out at all."',
          actions: [
            {
              label: 'Ask Nick About the Hearthguard',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent & Path • The Old Hearthguard?',
                  portrait: 'duo',
                  speakerTone: 'brent',
                  body:
                    'Brent furrows his brow, glancing between the glowing thread and Nick: "Hold on—\'the Hearthguard\'? I\'ve read plenty of Hunter chronicles, and I\'ve never heard that name once."\n\n' +
                    'Path nods curiously, resting both hands on his oak staff: "Neither have I, Nick. Who were the Hearthguard?"',
                  actions: [
                    {
                      label: 'Hear Nick\'s Explanation',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:show-dialogue', {
                          speaker: 'Nick • The Old Hearthguard',
                          portrait: 'nick',
                          speakerTone: 'sullivan',
                          body:
                            'Nick lowers his hand, staring at the faint amber shimmer lingering on his fingertips.\n\n' +
                            '"Small wonder the modern chronicles left them out. Three centuries ago, the Hearthguard was a fellowship of mortal wardens and Veiled kin who swore to keep the roads, villages, and wayfarers safe side by side—long before fear turned neighbors against magic and the old order was hunted into myth.\n\n' +
                            'And look closely, Brent—Path. All this time, we feared Gray was harvesting memories to burn them away. He isn\'t destroying the voices of the fallen. He\'s preserving them... keeping every last Hearthguard and Veiled Remnant alive in silk and light so the world can never erase them again."',
                          actions: [{ label: 'Continue Exploring', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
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

    // Archival clues (proximity highlight, no floating name plates)
    this.interactives.push(
      {
        id: 'vestibule_bookshelf_clue',
        x: 490,
        y: 268,
        radius: 74,
        label: 'Inspect the Threshold Scroll Shelf',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Threshold Scroll Shelf',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Rows of bound parchment rolls list travelers sheltered by the Hearthguard centuries ago. Someone recently straightened the leaning volumes and tucked a fresh sprig of dried sage between the shelves.\n\n' +
              'Path notes quietly: "Not a single lock was forced and not a single scroll was torn. Whoever passed through here treated these walls like a beloved home."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'vestibule_urns_clue',
        x: 895,
        y: 268,
        radius: 74,
        label: 'Examine the Painted Memory Urns',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Painted Memory Urns',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Glazed stoneware jars rest neatly along the sandstone bench, each sealed with crimson-gold wax bearing a delicate loom-shuttle mark—identical to the faint residue Brent and Path found on the dropped lantern at the Ruined Watchtower.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 688, y: 552 };
  }

  // =========================================================================
  // ROOM 2: HALL OF PRESERVED ECHOES (CLOISTER — WEST WING)
  // =========================================================================
  private buildCloister(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 265, y: 405 },
      { x: 785, y: 245 },
      { x: 1095, y: 315 },
      { x: 1135, y: 475 },
      { x: 1030, y: 595 },
      { x: 765, y: 655 },
      { x: 435, y: 645 },
      { x: 245, y: 505 },
    ];
    this.blockers = [
      { x: 515, y: 365, w: 60, h: 48 }, // stained-glass stone plinth
      { x: 700, y: 310, w: 60, h: 48 }, // second stone plinth
    ];

    this.addLanternGlow(400, 320, 0xffe092, 1.35, 0.24);
    this.addLanternGlow(575, 265, 0xd8c2ff, 1.25, 0.22);
    this.addLanternGlow(965, 310, 0xffcf7a, 0.95, 0.28);

    // Invisible automatic doorway transitions filling the full width & depth of each doorway arch
    this.doorExits.push(
      {
        id: 'cloister_exit_vestibule',
        x: 980,
        y: 570,
        radius: 82,
        rect: { minX: 895, maxX: 1085, minY: 515, maxY: 645 },
        onEnter: () => this.transitionToRoom('vestibule', { x: 365, y: 380 }, 'right'),
      },
      {
        id: 'cloister_to_conservatory',
        x: 1025,
        y: 310,
        radius: 78,
        rect: { minX: 945, maxX: 1125, minY: 245, maxY: 365 },
        onEnter: () => this.transitionToRoom('conservatory', { x: 335, y: 385 }, 'right'),
      }
    );

    // Interactive Memory II: Stained-Glass Vigil Thread
    this.addMemoryThreadVisual(470, 445, 'sanctuary_echo_2');
    this.interactives.push({
      id: 'cloister_memory_2',
      x: 470,
      y: 445,
      radius: 78,
      label: 'Touch the Stained-Glass Vigil Thread',
      onInteract: () => {
        audioManager.playTarotChime();
        this.recordMemoryEcho('sanctuary_echo_2');
        const count = getSanctuaryEchoCount();
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Echo of the Fallen (${count}/5) • Veiled Remnants' Lullaby`,
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'Soft golden-violet light ripples across the flagstones as gentle, trembling voices fill the cloister—mothers and elders of the Veiled Remnants whispering in a hidden cellar long ago:\n\n' +
            '"Hush now, little ember—repeat your true name beneath your breath. Even if they burn the parish books and drive us from the hills, a remembered name can never truly die..."\n\n' +
            'Nick closes his eyes, his shoulders sagging under a weight centuries old. "I remember those nights. Families hiding in damp cellars just for being born with a spark of the Veil. Gray watched too many of them vanish without a grave—and it broke something deep inside him."',
          actions: [
            {
              label: 'Hear Nick\'s Resolve',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Nick • Empathy and Conviction',
                  portrait: 'nick',
                  speakerTone: 'sullivan',
                  body:
                    'Nick opens his eyes, grief and steady resolve shining side by side.\n\n' +
                    '"I understand his sorrow better than anyone alive, lads. Nobody should ever be hunted for what they are. If I could spare him that grief, I would. Still... I cannot let him weave a frozen world over the living to avenge the dead. Remembrance should guide tomorrow, not swallow it whole."',
                  actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
          ],
        } as DialoguePayload);
      },
    });

    // Interactive Memory III: Hearthguard Oath Banner Thread
    this.addMemoryThreadVisual(820, 340, 'sanctuary_echo_3');
    this.interactives.push({
      id: 'cloister_memory_3',
      x: 820,
      y: 340,
      radius: 78,
      label: 'Touch the Hearthguard Oath Thread',
      onInteract: () => {
        audioManager.playTarotChime();
        this.recordMemoryEcho('sanctuary_echo_3');
        const count = getSanctuaryEchoCount();
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Echo of the Fallen (${count}/5) • Oath of the Last Wardens`,
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'Beneath the indigo-and-gold banner, two steadfast voices ring out through the cloister—Hearthguard wardens standing shoulder to shoulder in a bitter winter gale:\n\n' +
            '"Hold the bridge until the last wagon clears the ridge! Let history call us traitors if it pleases—our oath was to shield the hunted, never to join the hunt!"\n\n' +
            'Nick rests a hand lightly over his heart. "Isolde and Orin... they were the finest of us. Gray gathered their final stand thread by thread so nobody could ever twist their honor into a ghost story. He dreams of weaving a world where people like them are never hunted again—and Wyndham help me, part of me wishes that dream were harmless. Yet we know what it will cost the living if we don\'t stop him."',
          actions: [{ label: 'Honor Their Memory', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // Additional cloister clues
    this.interactives.push(
      {
        id: 'cloister_memorial_plinth',
        x: 685,
        y: 345,
        radius: 74,
        label: 'Read the Carved Memorial Lectern',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Carved Memorial Lectern',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A heavy linen-bound book rests open on the sandstone plinth. Hundreds of names of forgotten Hearthguard and Veiled Remnants fill the pages in tidy, unhurried ink.\n\n' +
              'A single line at the bottom of the page reads in Gray\'s calm script: "Every lantern snuffed in fear shall burn again where no blade can reach them."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'cloister_west_table',
        x: 315,
        y: 445,
        radius: 74,
        label: 'Examine the Indigo Banner Table',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hearthguard Reliquary Table',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Neatly folded beside an indigo cloak clasp are pressed moonleaf blossoms and a dulled brass lantern badge—the insignia once worn by wardens who protected both mortals and the Veiled.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 820, y: 525 };
  }

  // =========================================================================
  // ROOM 3: SCRIPTORIUM & MEMORIAL STUDY (EAST WING)
  // =========================================================================
  private buildScriptorium(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 190, y: 325 },
      { x: 265, y: 290 },
      { x: 645, y: 245 },
      { x: 1125, y: 365 },
      { x: 1125, y: 635 },
      { x: 435, y: 675 },
      { x: 185, y: 475 },
    ];
    this.blockers = [
      { x: 670, y: 345, w: 125, h: 66 }, // upper-center study desk
      { x: 385, y: 465, w: 130, h: 72 }, // left map desk
      { x: 965, y: 460, w: 125, h: 72 }, // right map desk
      { x: 660, y: 600, w: 135, h: 72 }, // lower-center desk
    ];

    this.addLanternGlow(905, 295, 0xffaa52, 1.3, 0.34); // hearth fire glow
    this.addLanternGlow(405, 425, 0xffda86, 0.85, 0.28);
    this.addLanternGlow(985, 420, 0xffda86, 0.85, 0.28);

    // Invisible automatic doorway back to Vestibule filling the full stone archway
    this.doorExits.push({
      id: 'scriptorium_exit_vestibule',
      x: 242,
      y: 342,
      radius: 78,
      rect: { minX: 160, maxX: 325, minY: 270, maxY: 410 },
      onEnter: () => this.transitionToRoom('vestibule', { x: 1010, y: 380 }, 'left'),
    });

    // Interactive Memory IV: Gray's Unfinished Ledger & Candlelit Thread
    this.addMemoryThreadVisual(675, 415, 'sanctuary_echo_4');
    this.interactives.push({
      id: 'scriptorium_memory_4',
      x: 675,
      y: 415,
      radius: 84,
      label: 'Touch the Candlelit Memory-Thread & Open Ledger',
      onInteract: () => {
        audioManager.playTarotChime();
        this.recordMemoryEcho('sanctuary_echo_4');
        const count = getSanctuaryEchoCount();
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Echo of the Fallen (${count}/5) • Gray\'s Quiet Vow`,
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'Above the candlelit desk, a violet thread coils around an open ledger. Touching it awakens a soft, unhurried voice—Gray\'s own, speaking not in fury, but in devastating quiet:\n\n' +
            '"Tell me, old friend—how many more generations must hide in cellar shadows before the world learns mercy? If mortals will not share the road with the Veiled, then I will weave a sanctuary vast enough to hold every forgotten soul where no mob and no blade can ever find them again."\n\n' +
            'Nick stands motionless for a long beat, his jaw tight with grief.',
          actions: [
            {
              label: 'Hear Nick\'s Reply',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Nick • Old Friend, Firm Stand',
                  portrait: 'nick',
                  speakerTone: 'sullivan',
                  body:
                    'Nick\'s voice is quiet, aching with genuine compassion—yet utterly unshakable.\n\n' +
                    '"He said those exact words to me the night we parted ways, Brent. I\'ve never hated Gray—not once. His grief is real, and his dream of a safe haven for the persecuted comes from a broken heart that cared too deeply.\n\n' +
                    'Still... I know what his weaving would do to everyone outside his loom. I feel for him, truly I do—but I cannot let his plan come to pass. Not at the cost of the living, and not at the cost of Sullivan and Lady Llew."',
                  actions: [{ label: 'Press On', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
          ],
        } as DialoguePayload);
      },
    });

    // Additional Scriptorium clues
    this.interactives.push(
      {
        id: 'scriptorium_hearth',
        x: 905,
        y: 335,
        radius: 78,
        label: 'Inspect the Sage-Scented Hearth',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Warm Memorial Hearth',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Low embers still glow softly beneath bundles of dried sage, and two porcelain teacups sit rinsed and upside-down on the stone mantel.\n\n' +
              'Path touches the warm stone: "Gray paused here to brew tea for Lady Llew and Sullivan before setting out again. He isn\'t rushing—and he isn\'t treating them cruelly. He truly believes he\'s guiding them home."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'scriptorium_south_maps',
        x: 965,
        y: 530,
        radius: 82,
        label: 'Examine the Southern Cartography Desk',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Southern Borderlands Charts',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Unrolled vellum charts map the rugged passes south of the Southern Border Gate. A single charcoal line traces from this hillside sanctuary southward toward a distant coastal spire—confirming Gray has already moved on from here.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'scriptorium_chronicles',
        x: 385,
        y: 535,
        radius: 82,
        label: 'Read the Annotated Purge Chronicles',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Annotated Chronicles',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Thick leather histories record the long-ago persecution of the Hearthguard and Veiled Remnants. Beside a passage describing a razed village, Gray wrote a quiet margin note:\n\n' +
              '"They were not monsters. They were neighbors who remembered too much—and the world chose fear over kin."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 385, y: 360 };
  }

  // =========================================================================
  // ROOM 4: LANTERN CONSERVATORY & MEMORY LOOM GALLERY (CENTRAL NORTH HALL)
  // =========================================================================
  private buildConservatory(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 205, y: 310 },
      { x: 465, y: 215 },
      { x: 910, y: 215 },
      { x: 1170, y: 310 },
      { x: 1170, y: 545 },
      { x: 930, y: 660 },
      { x: 445, y: 660 },
      { x: 205, y: 545 },
    ];
    this.blockers = [
      { x: 688, y: 418, w: 235, h: 118 }, // central reflecting basin
    ];

    this.addLanternGlow(688, 415, 0x9ef0ff, 1.45, 0.22);
    this.addLanternGlow(460, 260, 0xffd584, 1.0, 0.26);
    this.addLanternGlow(915, 260, 0xffd584, 1.0, 0.26);

    // Invisible automatic doorway transitions filling the full width & depth of each doorway arch
    this.doorExits.push(
      {
        id: 'conservatory_exit_vestibule',
        x: 688,
        y: 645,
        radius: 68,
        rect: { minX: 600, maxX: 776, minY: 605, maxY: 685 },
        onEnter: () => this.transitionToRoom('vestibule', { x: 688, y: 305 }, 'down'),
      },
      {
        id: 'conservatory_to_cloister',
        x: 225,
        y: 370,
        radius: 76,
        rect: { minX: 170, maxX: 280, minY: 290, maxY: 450 },
        onEnter: () => this.transitionToRoom('cloister', { x: 880, y: 390 }, 'left'),
      },
      {
        id: 'conservatory_to_rotunda',
        x: 688,
        y: 228,
        radius: 68,
        rect: { minX: 605, maxX: 771, minY: 195, maxY: 260 },
        onEnter: () => this.transitionToRoom('rotunda', { x: 688, y: 555 }, 'up'),
      }
    );

    // Interactive Memory V: The Golden Loom Thread — right in the middle of the path toward the north door
    this.addMemoryThreadVisual(688, 296, 'sanctuary_echo_5');
    this.interactives.push({
      id: 'conservatory_memory_5',
      x: 688,
      y: 296,
      radius: 82,
      label: 'Touch the Golden Loom Thread',
      onInteract: () => {
        audioManager.playTarotChime();
        this.recordMemoryEcho('sanctuary_echo_5');
        const count = getSanctuaryEchoCount();
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Echo of the Fallen (${count}/5) • Chorus of the Preserved`,
          portrait: 'nick',
          speakerTone: 'sullivan',
          body:
            'A dozen warm voices—Hearthguard wardens, Veiled elders, and laughing children—rise in a gentle chorus from the golden silk draped across the looms:\n\n' +
            '"Here the winter never bites... here the bells ring only for supper, and no lantern goes out before dawn..."\n\n' +
            'Nick listens until the final note fades, his expression tender yet resolute: "Listen to how peaceful he made it for them. Gray\'s dream isn\'t born of cruelty—it\'s born of a love so fierce it refuses to accept loss. That\'s what makes it so heartbreaking to stand in his way... and why we must stand firm anyway. A woven memory cannot replace a living world."',
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // Luminous glowing waters & rising shimmer motes on the central reflecting pool
    const poolAuraOuter = this.add
      .image(688, 418, 'soft_glow')
      .setScale(2.35, 1.35)
      .setTint(0x7ef6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.36)
      .setDepth(12);
    const poolAuraCore = this.add
      .image(688, 418, 'soft_glow')
      .setScale(1.45, 0.85)
      .setTint(0xfff0b8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.32)
      .setDepth(13);
    this.tweens.add({
      targets: [poolAuraOuter, poolAuraCore],
      alpha: { from: 0.28, to: 0.56 },
      scaleX: '+=0.14',
      scaleY: '+=0.08',
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    for (let i = 0; i < 6; i++) {
      const mx = 688 + (i - 2.5) * 34;
      const my = 418 + (i % 2 === 0 ? -16 : 14);
      const mote = this.add
        .image(mx, my, 'sparkle_star')
        .setDepth(14)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(i % 2 === 0 ? 0x9ef8ff : 0xffe8a6)
        .setScale(0.38 + (i % 3) * 0.1)
        .setAlpha(0.75);
      this.tweens.add({
        targets: mote,
        y: my - 28,
        alpha: { from: 0.85, to: 0.15 },
        duration: 1800 + i * 240,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Tranquil Reflecting Basin (restores HP, WP, and SP from any side of the pool!)
    this.interactives.push(
      {
        id: 'conservatory_basin',
        x: 688,
        y: 418,
        radius: 175,
        label: 'Rest at the Glowing Reflecting Pool (Restore HP, WP & SP)',
        onInteract: () => {
          audioManager.playSfx('heal');
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.stats.sp = gameStore.stats.maxSp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.companion.sp = gameStore.companion.maxSp;
          gameStore.sullivan.hp = gameStore.sullivan.maxHp;
          gameStore.sullivan.mp = gameStore.sullivan.maxMp;
          gameStore.sullivan.sp = gameStore.sullivan.maxSp;
          void gameStore.saveNow();
          gameStore.emitHudUpdate();
          // Bright celebratory water-light pulse on interaction
          const pulse = this.add
            .image(688, 418, 'soft_glow')
            .setDepth(15)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(0xb8ffff)
            .setScale(1.1, 0.7)
            .setAlpha(0.85);
          this.tweens.add({
            targets: pulse,
            scaleX: 2.8,
            scaleY: 1.7,
            alpha: 0,
            duration: 620,
            ease: 'Cubic.easeOut',
            onComplete: () => pulse.destroy(),
          });
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Glowing Reflecting Pool',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Luminous hillside spring water shimmers like liquid starlight in the center of the conservatory. Warm, restorative mist rises as you dip your hands in, mending every bruise and renewing the party\'s strength and resolve.\n\n' +
              '✦ Full Party HP, Will (WP) & Stamina (SP) Restored!',
            actions: [{ label: 'Continue Onward', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'conservatory_west_loom',
        x: 455,
        y: 305,
        radius: 80,
        label: 'Inspect the Silk-Spun Memory Loom',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Silk-Spun Memory Loom',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Fine golden threads are wound tightly across weathered oak bobbins. Every shuttle is carved with a tiny date and village name—centuries of patient, solitary work preserving fragments of lives the outside world forgot.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 688, y: 555 };
  }

  // =========================================================================
  // ROOM 5: INNER ARCHIVE ROTUNDA (NORTH SANCTUM — MEMORY-WOVEN SENTINEL BOSS)
  // =========================================================================
  private buildRotunda(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 465, y: 290 },
      { x: 910, y: 290 },
      { x: 1110, y: 425 },
      { x: 1110, y: 565 },
      { x: 895, y: 660 },
      { x: 480, y: 660 },
      { x: 265, y: 565 },
      { x: 265, y: 425 },
    ];
    this.blockers = [
      { x: 688, y: 265, w: 120, h: 60 }, // armillary astrolabe dais
    ];

    this.addLanternGlow(688, 255, 0xffd578, 1.65, 0.34);
    this.addLanternGlow(400, 395, 0xffe096, 1.0, 0.22);
    this.addLanternGlow(975, 395, 0xffe096, 1.0, 0.22);

    // Invisible automatic doorway back to Conservatory filling the full south arch
    this.doorExits.push({
      id: 'rotunda_exit_conservatory',
      x: 688,
      y: 645,
      radius: 68,
      rect: { minX: 600, maxX: 776, minY: 605, maxY: 685 },
      onEnter: () => this.transitionToRoom('conservatory', { x: 688, y: 308 }, 'down'),
    });

    const sentinelDefeated = gameStore.seenStoryBeats.has('sr_sanctuary_sentinel_defeated');
    const echoCount = getSanctuaryEchoCount();

    if (!sentinelDefeated && echoCount < 5) {
      // Dormant armillary dais until all 5/5 Sanctuary echoes have been explored
      this.interactives.push({
        id: 'rotunda_dais_dormant',
        x: 688,
        y: 345,
        radius: 102,
        label: `Inspect the Dormant Armillary Dais (${echoCount}/5 Echoes Explored)`,
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Inner Archive Dais • Dormant Seal',
            portrait: 'nick',
            speakerTone: 'sullivan',
            body:
              `The bronze armillary rings sit still above the dais, five slender filament sockets glinting faintly along its rim (${echoCount} of 5 awakened).\n\n` +
              `Nick studies the quiet rings thoughtfully: "The inner seal won't stir until we've listened to all five preserved echoes woven through the sanctuary wings—check the Vestibule, West Cloister, East Scriptorium, and Conservatory looms before we return here."`,
            actions: [{ label: 'Explore the Remaining Echoes', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      });
    } else if (!sentinelDefeated) {
      const sx = 688;
      const sy = 378;
      this.sentinelShadow = this.add
        .image(sx, sy - 2, 'ground_shadow')
        .setScale(1.18, 0.72)
        .setAlpha(0.42)
        .setDepth(sy - 2);
      const sentTex = this.textures.exists('enemy_memory_sentinel') ? 'enemy_memory_sentinel' : 'props_sanctum_altar';
      this.sentinelSprite = this.add
        .image(sx, sy, sentTex)
        .setOrigin(0.5, 0.96)
        .setScale(0.36)
        .setDepth(sy);
      this.tweens.add({
        targets: this.sentinelSprite,
        y: sy - 5,
        duration: 1800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.blockers.push({ x: sx, y: sy - 16, w: 72, h: 42 });

      this.interactives.push({
        id: 'rotunda_sentinel_boss',
        x: sx,
        y: sy + 18,
        radius: 108,
        label: 'Confront the Memory-Woven Sentinel',
        onInteract: () => this.openSentinelBossDialogue(),
      });
    } else {
      // Sentinel defeated — final memory & amber folio on the astrolabe dais!
      this.addMemoryThreadVisual(688, 325, 'sr_sanctuary_clue_found');
      this.interactives.push({
        id: 'rotunda_final_clue',
        x: 688,
        y: 330,
        radius: 96,
        label: gameStore.seenStoryBeats.has('sr_sanctuary_clue_found')
          ? 'Re-read Gray\'s Sealed Violet Folio & Final Echo'
          : 'Inspect the Unsealed Astrolabe Dais & Final Memory',
        onInteract: () => this.openFinalSanctuaryRevelation(),
      });
    }

    // Side scroll-shelf clues in the Rotunda
    this.interactives.push({
      id: 'rotunda_alcove_scrolls',
      x: 345,
      y: 445,
      radius: 80,
      label: 'Examine the Recessed Archive Scrolls',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Recessed Archive Scrolls',
          portrait: 'path',
          speakerTone: 'path',
          body:
            'Hundreds of pale ivory scrolls bear golden wax seals. Path inspects the closest shelf and whispers: "Every one of these is a preserved craft, song, or recipe from vanished Veiled settlements. Gray built an entire museum of everything the world tried to forget."',
          actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    return { x: 688, y: 555 };
  }

  private openSentinelBossDialogue(): void {
    audioManager.playSfx('encounter');
    const echoes = getSanctuaryEchoCount();
    const echoHint =
      echoes < 3
        ? `\n\n(Nick glances back toward the side wings: "We've only listened to ${echoes}/5 of the preserved Echoes so far—we can step back and explore the Cloister, Scriptorium, or Conservatory first, or face the Sentinel right now.")`
        : `\n\n(The party has listened to ${echoes}/5 of the Sanctuary's preserved Echoes.)`;

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Memory-Woven Sentinel • Guardian of the Inner Archive',
      portrait: 'nick',
      speakerTone: 'sullivan',
      body:
        'At the heart of the starlit compass mosaic stands a towering porcelain-and-bronze guardian draped in indigo silk, its lantern-halberd glowing with calm golden fire. Golden memory-threads hum across the domed ceiling as it steps smoothly between the party and the bronze astrolabe dais.\n\n' +
        'A resonant chime echoes through the rotunda: "The Weaver has already departed southward. None may read the Inner Folio unless they prove worthy to bear its remembrance."\n\n' +
        'Nick draws his lantern-charm steady: "Gray left a guardian construct to shield his final records—not out of hatred, just to keep intruders out. Ready your steel and wards, Brent, Path!"' +
        echoHint,
      actions: [
        {
          label: 'Challenge the Memory-Woven Sentinel!',
          primary: true,
          onClick: () => {
            audioManager.playSfx('encounter');
            gameEvents.emit('ui:close-dialogue');
            if (this.transitioning) return;
            this.transitioning = true;
            this.cameras.main.flash(220, 255, 236, 188);
            this.cameras.main.fadeOut(340, 12, 10, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
              this.scene.start('BattleScene', {
                enemyKind: 'memory_sentinel',
                spawnId: 'sanctuary_memory_sentinel_boss',
                inDungeon: false,
                forcedEnemyLevel: Math.max(15, gameStore.stats.level + 1),
                returnSanctuary: {
                  roomId: 'rotunda',
                  x: 688,
                  y: 495,
                  facing: 'up',
                },
              });
            });
          },
        },
        {
          label: 'Step Back & Explore the Wings First',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openFinalSanctuaryRevelation(): void {
    const firstTime = !gameStore.seenStoryBeats.has('sr_sanctuary_clue_found');
    if (firstTime) {
      gameStore.seenStoryBeats.add('sr_sanctuary_clue_found');
      gameStore.setTrackedQuest('main', false);
      gameStore.stats.xp += 220;
      gameStore.stats.coin += 160;
      gameStore.stats.revivalTonics += 2;
      void gameStore.saveNow();
      gameStore.emitHudUpdate();
      audioManager.playSfx('victory');
    } else {
      audioManager.playTarotChime();
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Brent • Gray\'s Sealed Violet Folio',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        (firstTime
          ? 'With the Memory-Woven Sentinel bowing once before dissolving into harmless golden motes, the bronze armillary dais stands open. Resting beneath the spinning brass rings is a ribbon-bound Violet Folio and a final glowing violet memory-thread—left untouched after Gray departed further south.\n\n'
          : 'Resting beneath the bronze armillary sphere is Gray\'s ribbon-bound Violet Folio and the final glowing violet memory-thread.\n\n') +
        'Brent opens the vellum folio as a calm, unhurried echo of Gray\'s voice drifts through the rotunda:\n\n' +
        '"Those who watch the skies bleed often mistake the Crimson Dusk for malice. Yet a Veiled Remnant\'s memories are locked tightly within them—bound fast even after they fall into the Hollowing. Left untouched, every name, song, and vow they carried would erode into nothing. The Crimson Dusk serves as a great resonance bell: its chime shakes those trapped memories loose, letting me draw the drifting threads safely into this Sanctuary before they fade away for good."',
      actions: [
        {
          label: 'Read the Next Page',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Gray\'s Folio • A Rare Apprentice',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Beneath the margin note on the Crimson Dusk, Gray\'s steady script turns to recent journeys:\n\n' +
                '"Lady Llew rests safely under my escort, and young Sullivan travels willingly enough once he saw I meant no harm. Yet it was not mere mercy that drew me to the boy—his resonance is extraordinary. Sullivan possesses immense, rare potential, and I intend to train him as my apprentice in the art of Gifting: granting mortals the power to join our ranks and become one of us."',
              actions: [
                {
                  label: 'Read the Next Page',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Gray\'s Folio • A Past Already Written',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Brent turns the vellum page—and both Brent and Path go completely still as the next lines glow faintly in violet ink:\n\n' +
                '"He may have buried the memory beneath years of grief, yet the threads do not lie: Sullivan has already practiced Gifting long ago in the past—bestowing that spark upon others before we ever met, including his own siblings, turning them into our kind.\n\n' +
                'It was because he Gifted his siblings that the Hunters of the old age descended upon his manor in terror—determined to destroy the \'monsters\' they had become so the \'curse\' could never spread. That raid killed Sullivan\'s family and left his siblings and Morwen trapped in the Hollowing."',
              actions: [
                {
                  label: 'Hear Brent & Path\'s Reaction',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Brent & Path • Shock and Sorrow',
                      portrait: 'duo',
                      speakerTone: 'path',
                      body:
                        'Silence falls heavy across the rotunda. Brent\'s hand trembles slightly against the vellum margin, his eyes wide with shock and aching sadness.\n\n' +
                        'Path whispers softly, remembering the weathered journal they once read on the desk in Sullivan\'s bedroom at the manor: "He never wished a single soul any harm, Brent... he was terrified of losing them, obsessed with keeping his loved ones close to him forever. And by trying to bind them to his side with the Gift, he brought down the very terror that tore them apart—bringing about the separation he feared most."\n\n' +
                        'Brent lowers his gaze, voice tight: "All that loneliness he carried... every quiet apology he never knew how to finish. It all makes heartbreaking sense now."',
                      actions: [
                        {
                          label: 'Discuss Together with Nick',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Party Discussion • Nick\'s Seasoned Counsel',
                              portrait: 'nick',
                              speakerTone: 'sullivan',
                              body:
                                'Nick sets a steady hand on Brent\'s shoulder, his voice weathered by centuries of watching grief turn gentle souls toward desperate bargains.\n\n' +
                                '"Listen to me, lads. When a man loses everyone he loves because he tried too hard to hold onto them, guilt doesn\'t fade—it hollows him out. Gray knows that ache by heart. By offering to teach Sullivan the art of Gifting—offering him mastery over the very power that cost him his siblings—Gray isn\'t chaining Sullivan in iron. He\'s offering him a promise that he\'ll never lose another loved one again."\n\n' +
                                'Path looks up, brow furrowed: "Then Sullivan might actually believe Gray is helping him—not realizing what Gray\'s woven world will cost everyone else."',
                              actions: [
                                {
                                  label: 'Make Their Pact',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Party Discussion • An Old Haunt on the Southern Road',
                                      portrait: 'nick',
                                      speakerTone: 'sullivan',
                                      body:
                                        'Brent closes the folio carefully, his eyes bright with quiet determination: "Then wherever Gray has taken him, we aren\'t going just to fight Gray—we\'re going to remind Sullivan he isn\'t alone anymore, and that he doesn\'t have to remake the world just to keep the people he cares about."\n\n' +
                                        'Nick nods slowly, then pauses as a sudden spark of old memory crosses his weathered face: "Wait a heartbeat, lads. There\'s an old haunt of mine up in the northeastern hills of this very road—the First Vigil Lantern Cairn, ringed by four weathered traveler\'s lanterns. Back during the First Vigil, the four of us met beside that stone cairn and hid route charts inside its hollow plinth whenever one of us rode south."\n\n' +
                                        'Nick looks to Brent and Path with quiet urgency: "Gray is a creature of habit—if he\'s escorting Sullivan and Lady Llew toward the southern borderlands, he\'ll be using our old First Vigil ridge pass. Ride up to the First Vigil Lantern Cairn with me: I\'ll finally tell you what became of the other two fallen heroes, and we\'ll check the plinth for Gray\'s trail south!"' +
                                        (firstTime
                                          ? '\n\n✦ Chapter Objective Complete! (+220 XP, +160 Coin & +2 Revival Tonics)\n✦ New Story Quest: First Vigil Lantern — Visit the First Vigil Lantern Cairn in the northeastern hills of the Southern Road to hear Nick\'s tale and trace Gray\'s route south!'
                                          : ''),
                                      actions: [
                                        {
                                          label: 'Ride for the First Vigil Lantern Cairn!',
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

  private transitionToRoom(nextRoom: SanctuaryRoomId, spawnPos: { x: number; y: number }, facing: FacingDirection): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(240, 14, 11, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart({
        roomId: nextRoom,
        returnPos: this.returnPos,
        spawnPos,
        facing,
      });
    });
  }

  private exitToSouthernRoad(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(280, 14, 11, 8);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('SouthernRoadScene', {
        spawnPos: { x: this.returnPos.x, y: this.returnPos.y },
        facing: 'down',
        encounterCooldown: 1.5,
      });
    });
  }

  private spawnDustMotes(): void {
    if (!this.textures.exists('soft_glow')) return;
    for (let i = 0; i < 20; i++) {
      const bx = Phaser.Math.Between(160, ROOM_W - 160);
      const by = Phaser.Math.Between(150, ROOM_H - 120);
      const baseAlpha = Phaser.Math.FloatBetween(0.12, 0.28);
      const sprite = this.add
        .image(bx, by, 'soft_glow')
        .setTint(i % 3 === 0 ? 0xffe49c : 0xfff3d4)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(Phaser.Math.FloatBetween(0.14, 0.28))
        .setAlpha(baseAlpha)
        .setDepth(3500);
      this.dustMotes.push({
        sprite,
        baseX: bx,
        baseY: by,
        vx: Phaser.Math.FloatBetween(-6, 6),
        vy: Phaser.Math.FloatBetween(-8, -2),
        phase: Math.random() * Math.PI * 2,
        baseAlpha,
      });
    }
  }

  private pointInPolygon(px: number, py: number, poly: Point2D[]): boolean {
    if (poly.length < 3) return true;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 0.0001) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private canStandAt(x: number, y: number): boolean {
    if (x < 80 || x > ROOM_W - 80 || y < 120 || y > ROOM_H - 55) return false;
    if (!this.pointInPolygon(x, y, this.walkablePolygon)) return false;
    for (const b of this.blockers) {
      if (Math.abs(x - b.x) < b.w * 0.5 && Math.abs(y - b.y) < b.h * 0.5) {
        return false;
      }
    }
    return true;
  }

  private isPointInDoorExit(px: number, py: number, ex: SanctuaryDoorExit, pad = 0): boolean {
    if (ex.rect) {
      return (
        px >= ex.rect.minX - pad &&
        px <= ex.rect.maxX + pad &&
        py >= ex.rect.minY - pad &&
        py <= ex.rect.maxY + pad
      );
    }
    return Phaser.Math.Distance.Between(px, py, ex.x, ex.y) <= ex.radius + pad;
  }

  private findInteractiveNear(x: number, y: number, extraPad = 0): SanctuaryInteractive | null {
    let best: SanctuaryInteractive | null = null;
    let bestDist = Infinity;
    for (const item of this.interactives) {
      const d = Phaser.Math.Distance.Between(x, y, item.x, item.y);
      if (d <= item.radius + extraPad && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    return best;
  }

  private updateLayout(): void {
    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;
    const zoom = Phaser.Math.Clamp(Math.max(viewW / ROOM_W, viewH / ROOM_H), 0.72, 1.35);
    this.cameras.main.setZoom(zoom);

    // Compensate scrollFactor(0) HUD banners for camera zoom so the top room banner stays crisp and never runs off-screen
    const invZoom = 1 / Math.max(0.01, zoom);
    const toHudY = (screenY: number) => viewH * 0.5 + (screenY - viewH * 0.5) * invZoom;
    const cx = viewW * 0.5;
    const maxTextW = Math.max(240, Math.min(viewW - 56, 620));

    if (this.roomTitleText && this.roomSubtitleText && this.roomTitleBg) {
      this.roomTitleText.setWordWrapWidth(maxTextW, true).setAlign('center');
      this.roomSubtitleText.setWordWrapWidth(maxTextW, true).setAlign('center');

      const titleH = this.roomTitleText.height;
      const subH = this.roomSubtitleText.height;
      const bannerW = Math.min(viewW - 24, Math.max(360, Math.max(this.roomTitleText.width, this.roomSubtitleText.width) + 44));
      const bannerH = Math.max(54, titleH + subH + 18);
      const topPad = 10;
      const bannerCenterY = topPad + bannerH * 0.5;
      const titleCenterY = topPad + 8 + titleH * 0.5;
      const subCenterY = topPad + 10 + titleH + subH * 0.5;

      this.roomTitleBg.setSize(bannerW, bannerH).setScale(invZoom).setPosition(cx, toHudY(bannerCenterY));
      this.roomTitleText.setScale(invZoom).setPosition(cx, toHudY(titleCenterY));
      this.roomSubtitleText.setScale(invZoom).setPosition(cx, toHudY(subCenterY));
    }
    this.promptBanner?.setScale(invZoom).setPosition(cx, toHudY(viewH - 36));
  }

  private applyHeroFacing(
    sprite: Phaser.GameObjects.Sprite,
    who: 'brent' | 'path' | 'sullivan',
    facing: FacingDirection,
    moving: boolean,
    running: boolean
  ): void {
    const scaleMult = this.roomId === 'scriptorium' ? 1.04 : 0.88;
    if (gameStore.isLlewPartyActive()) {
      const bro = who === 'brent' ? 'pemberton' : who === 'path' ? 'orion' : 'hawke';
      const targetH = (bro === 'orion' ? 132 : bro === 'hawke' ? 116 : 126) * scaleMult;
      const applyBroScale = () => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setOrigin(0.5, 1).setScale(targetH / Math.max(1, fh));
      };
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'left');
        const animKey = running ? `${bro}-run` : `${bro}-walk`;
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
        const verb = running ? 'run' : 'walk';
        const animKey = facing === 'up' ? `${bro}-${verb}-up` : `${bro}-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale();
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = facing === 'up' ? `${bro}_back` : `${bro}_front`;
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyBroScale();
      return;
    }
    if (who === 'brent') {
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(facing, moving, running, feathered);
      const baseScale = 0.36 * scaleMult;
      sprite.setFlipX(false);
      if (moving && this.anims.exists(poseKey)) {
        const comp = getPartyAnimScaleComp(poseKey);
        sprite.setScale(baseScale * comp, baseScale * comp);
        if (sprite.anims.currentAnim?.key !== poseKey || !sprite.anims.isPlaying) {
          sprite.play(poseKey, true);
        }
        sprite.anims.timeScale = 1.0;
        return;
      }
      if (sprite.anims.isPlaying) sprite.stop();
      const staticTex = moving ? resolveBrentPoseKey(facing, false, false, feathered) : poseKey;
      if (this.textures.exists(staticTex)) {
        sprite.setTexture(staticTex);
      }
      const comp = getPartyAnimScaleComp(staticTex);
      sprite.setScale(baseScale * comp, baseScale * comp);
      return;
    }

    const walkKey =
      facing === 'up'
        ? 'path-walk-up'
        : facing === 'down'
          ? 'path-walk-down'
          : facing === 'left' && this.anims.exists('path-walk-west')
            ? 'path-walk-west'
            : 'path-walk';
    const runKey =
      facing === 'up'
        ? 'path-run-up'
        : facing === 'down'
          ? 'path-run-down'
          : facing === 'left' && this.anims.exists('path-run-west')
            ? 'path-run-west'
            : 'path-run';
    const animKey = running && this.anims.exists(runKey) ? runKey : walkKey;

    const baseScale = 0.35 * scaleMult;
    const xMult = 0.88;

    if (moving && this.anims.exists(animKey)) {
      const comp = getPartyAnimScaleComp(animKey);
      sprite.setScale(baseScale * comp * xMult, baseScale * comp);
      sprite.setFlipX(facing === 'left' && animKey !== 'path-walk-west' && animKey !== 'path-run-west');
      if (sprite.anims.currentAnim?.key !== animKey || !sprite.anims.isPlaying) {
        sprite.play(animKey, true);
      }
      sprite.anims.timeScale = animKey === runKey ? 1.0 : running ? 1.35 : 1.0;
      return;
    }

    if (sprite.anims.isPlaying) {
      sprite.stop();
    }
    const staticTex =
      facing === 'down'
        ? 'path_front'
        : facing === 'up'
          ? 'path_back'
          : facing === 'left' && this.textures.exists('path_stand_west')
            ? 'path_stand_west'
            : 'path_dunning';
    if (this.textures.exists(staticTex)) {
      sprite.setTexture(staticTex);
    }
    const staticComp = getPartyAnimScaleComp(staticTex);
    sprite.setScale(baseScale * staticComp * xMult, baseScale * staticComp);
    sprite.setFlipX(facing === 'left' && staticTex !== 'path_stand_west');
  }

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    for (const g of this.glows) {
      g.sprite.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 2.6 + g.phase) * 0.05);
    }
    for (const t of this.threadOrbs) {
      const bob = Math.sin(this.elapsed * 2.5 + t.phase) * 5;
      t.orb.setY(t.baseY + bob);
      t.halo.setY(t.baseY + bob);
      t.orb.setRotation(this.elapsed * 0.45 + t.phase);
    }
    for (const m of this.dustMotes) {
      m.sprite.x += m.vx * dt;
      m.sprite.y += m.vy * dt;
      if (m.sprite.y < 110) {
        m.sprite.y = ROOM_H - 90;
        m.sprite.x = m.baseX;
      }
      m.sprite.setAlpha(m.baseAlpha + Math.sin(this.elapsed * 1.9 + m.phase) * 0.06);
    }

    if (this.dialogueOpen || this.transitioning) {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
      this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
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

    if (Math.abs(vx) > 0.05 || Math.abs(vy) > 0.05) {
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d <= 14) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
        if (this.pendingInteract) {
          const target = this.pendingInteract;
          this.pendingInteract = null;
          target.onInteract();
          return;
        }
      } else {
        vx = dx / d;
        vy = dy / d;
      }
    }

    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld()) || gpSprint;
    const speed = isRunning ? 275 : 195;
    const moving = Math.abs(vx) > 0.05 || Math.abs(vy) > 0.05;

    if (moving) {
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;

      const nx = this.player.x + vx * dt;
      const ny = this.player.y + vy * dt;
      let moved = false;
      if (this.canStandAt(nx, ny)) {
        this.player.setPosition(nx, ny);
        moved = true;
      } else if (this.canStandAt(nx, this.player.y)) {
        this.player.setPosition(nx, this.player.y);
        moved = true;
      } else if (this.canStandAt(this.player.x, ny)) {
        this.player.setPosition(this.player.x, ny);
        moved = true;
      } else if (this.moveTarget) {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.moveMarker.setVisible(false);
      }

      if (Math.abs(vx) > Math.abs(vy)) {
        this.playerFacing = vx < 0 ? 'left' : 'right';
      } else {
        this.playerFacing = vy < 0 ? 'up' : 'down';
      }

      if (moved) {
        this.stepAudioTimer += dt;
        if (this.stepAudioTimer >= (isRunning ? 0.28 : 0.38)) {
          this.stepAudioTimer = 0;
          audioManager.playFootstep('cobble');
        }
        const last = this.pathTrail[this.pathTrail.length - 1];
        if (!last || Phaser.Math.Distance.Between(last.x, last.y, this.player.x, this.player.y) > 8) {
          this.pathTrail.push({ x: this.player.x, y: this.player.y });
          if (this.pathTrail.length > 80) this.pathTrail.shift();
        }
      }
    }

    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
    this.player.setDepth(this.player.y);
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, moving, isRunning);

    // Smooth companion & Nick trail following
    const pathIdx = Math.max(0, this.pathTrail.length - 10);
    const nickIdx = Math.max(0, this.pathTrail.length - 20);
    const pGoal = this.pathTrail[pathIdx] ?? { x: this.player.x - 45, y: this.player.y + 12 };
    const nGoal = this.pathTrail[nickIdx] ?? { x: this.player.x + 45, y: this.player.y + 16 };

    const pdx = pGoal.x - this.companion.x;
    const pdy = pGoal.y - this.companion.y;
    const pDist = Math.hypot(pdx, pdy);
    const pathMoving = pDist > 6;
    if (pathMoving) {
      const step = Math.min(pDist, speed * 1.05 * dt);
      this.companion.x += (pdx / pDist) * step;
      this.companion.y += (pdy / pDist) * step;
      this.companionFacing = Math.abs(pdx) > Math.abs(pdy) ? (pdx < 0 ? 'left' : 'right') : pdy < 0 ? 'up' : 'down';
    }
    this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
    this.companion.setDepth(this.companion.y);
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, pathMoving, isRunning);

    if (gameStore.isMergedStoryActive()) {
      this.nickSprite.setVisible(false);
      this.nickShadow.setVisible(false);
      this.nickAura.setVisible(false);
      this.mStoryFollowers?.update(
        dt,
        this.pathTrail,
        { x: this.companion.x, y: this.companion.y },
        this.playerFacing,
        isRunning,
        false
      );
    } else {
      const ndx = nGoal.x - this.nickSprite.x;
      const ndy = nGoal.y - this.nickSprite.y;
      const nDist = Math.hypot(ndx, ndy);
      const nickMoving = nDist > 8;
      if (nickMoving) {
        const step = Math.min(nDist, speed * 1.05 * dt);
        this.nickSprite.x += (ndx / nDist) * step;
        this.nickSprite.y += (ndy / nDist) * step;
        this.nickFacing = Math.abs(ndx) > Math.abs(ndy) ? (ndx < 0 ? 'left' : 'right') : ndy < 0 ? 'up' : 'down';
      }
      if (gameStore.isLlewPartyActive()) {
        this.applyHeroFacing(this.nickSprite, 'sullivan', this.nickFacing, nickMoving, isRunning);
        this.nickShadow.setPosition(this.nickSprite.x, this.nickSprite.y - 2).setDepth(this.nickSprite.y - 1);
        this.nickSprite.setDepth(this.nickSprite.y);
        this.nickAura.setVisible(false);
      } else {
        const nickTargetH = this.roomId === 'scriptorium' ? 134 : 114;
        if (this.nickFacing === 'left' || this.nickFacing === 'right') {
          this.nickSprite.setFlipX(this.nickFacing === 'left');
          if (nickMoving) {
            const animKey = isRunning ? 'nick-run-side' : 'nick-walk-side';
            this.nickSprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(animKey, nickTargetH));
            if (this.anims.exists(animKey) && (!this.nickSprite.anims.isPlaying || this.nickSprite.anims.currentAnim?.key !== animKey)) {
              this.nickSprite.play(animKey);
            }
          } else {
            if (this.nickSprite.anims.isPlaying) this.nickSprite.anims.stop();
            const idleKey = this.textures.exists('nick_side') ? 'nick_side' : 'npc_nick_revealed';
            if (this.nickSprite.texture.key !== idleKey) this.nickSprite.setTexture(idleKey);
            this.nickSprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(idleKey, nickTargetH));
          }
        } else {
          this.nickSprite.setFlipX(false);
          if (nickMoving) {
            const animKey =
              this.nickFacing === 'up'
                ? isRunning
                  ? 'nick-run-back'
                  : 'nick-walk-back'
                : isRunning
                  ? 'nick-run-front'
                  : 'nick-walk-front';
            this.nickSprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(animKey, nickTargetH));
            if (this.anims.exists(animKey) && (!this.nickSprite.anims.isPlaying || this.nickSprite.anims.currentAnim?.key !== animKey)) {
              this.nickSprite.play(animKey);
            }
          } else {
            if (this.nickSprite.anims.isPlaying) this.nickSprite.anims.stop();
            const idleKey = this.nickFacing === 'up' && this.textures.exists('nick_back') ? 'nick_back' : 'npc_nick_revealed';
            if (this.nickSprite.texture.key !== idleKey) this.nickSprite.setTexture(idleKey);
            this.nickSprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(idleKey, nickTargetH));
          }
        }
        this.nickShadow.setPosition(this.nickSprite.x, this.nickSprite.y - 2).setDepth(this.nickSprite.y - 1);
        this.nickSprite.setDepth(this.nickSprite.y);
        this.nickAura
          .setPosition(this.nickSprite.x, this.nickSprite.y - 70)
          .setAlpha(0.24 + Math.sin(this.elapsed * 2.4) * 0.06)
          .setDepth(this.nickSprite.y + 2);
      }
    }

    if (this.doorTransitionCooldown > 0) {
      this.doorTransitionCooldown = Math.max(0, this.doorTransitionCooldown - dt);
    }

    // Automatic invisible doorway transitions when walking onto any connected doorway (no highlight or button press!)
    if (!this.transitioning && !this.dialogueOpen) {
      for (const ex of this.doorExits) {
        const inDoorZone = this.isPointInDoorExit(this.player.x, this.player.y, ex, 0);
        if (this.doorGraceExits.has(ex.id)) {
          if (!this.isPointInDoorExit(this.player.x, this.player.y, ex, 12)) {
            this.doorGraceExits.delete(ex.id);
          }
          continue;
        }
        if (this.doorTransitionCooldown <= 0 && inDoorZone) {
          ex.onEnter();
          return;
        }
      }
    }

    // Proximity-only highlight & bottom prompt banner for non-door POIs (ZERO door highlights!)
    const nearest = this.findInteractiveNear(this.player.x, this.player.y, 0);
    if (nearest) {
      const pulse = 1 + Math.sin(this.elapsed * 5.2) * 0.08;
      this.interactHighlightRing.setPosition(nearest.x, nearest.y).setScale(pulse).setVisible(true);
      this.promptBanner.setText(`[E / Space] ${nearest.label}`).setVisible(true);
      if (
        (this.keys?.E && Phaser.Input.Keyboard.JustDown(this.keys.E)) ||
        (this.keys?.SPACE && Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) ||
        gpInteractPressed
      ) {
        nearest.onInteract();
      }
    } else {
      this.interactHighlightRing.setVisible(false);
      this.promptBanner.setVisible(false);
    }
  }
}
