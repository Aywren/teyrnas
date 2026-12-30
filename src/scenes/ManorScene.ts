import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import { MStoryFollowersController } from '../mStoryFollowers';
import { HAUNTED_MANOR_CENTER } from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { gameStore } from '../state';
import type { DialoguePayload, FacingDirection, ManorRoomId, SavedLocation } from '../types';

interface ManorInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  isDoor?: boolean;
  onInteract: () => void;
}

interface ManorBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point2D {
  x: number;
  y: number;
}

interface GhostSiblingInstance {
  id: string;
  name: string;
  ageLabel: string;
  sprite: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
  baseX: number;
  baseY: number;
  baseScale: number;
  phase: number;
  cycleDuration: number;
  visibleAlpha: number;
  interactive: ManorInteractive;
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

const ROOM_TITLES: Record<ManorRoomId, { title: string; subtitle: string }> = {
  foyer: {
    title: 'Grand Foyer',
    subtitle: 'Abandoned Ancestral Seat of House Stellmere',
  },
  parlor: {
    title: 'Banquet Parlor',
    subtitle: 'Frozen in Silence Since the Night House Stellmere Fell',
  },
  study: {
    title: "Lord's Study & Archive",
    subtitle: 'Star-Charts & Ledgers of House Stellmere',
  },
  hallway: {
    title: 'Upper Portrait Gallery',
    subtitle: 'Dusty Likenesses Along the Silent Second Floor',
  },
  sullivan_room: {
    title: "Crescent-and-Star Chamber",
    subtitle: 'Quiet Bedchamber of the Eldest Brother',
  },
  cellar: {
    title: 'Hidden Parlor Cellar',
    subtitle: 'Forgotten Stone Vault Beneath the Creaking Floorboards',
  },
};

export class ManorScene extends Phaser.Scene {
  private roomId: ManorRoomId = 'foyer';
  private returnPos = { x: HAUNTED_MANOR_CENTER.x, y: HAUNTED_MANOR_CENTER.y + 185 };
  private spawnPos: { x: number; y: number } | null = null;
  private initialFacing: FacingDirection = 'up';
  private savedCompanionPos: { x: number; y: number } | null = null;
  private savedSullivanPos: { x: number; y: number } | null = null;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private sullivanSprite: Phaser.GameObjects.Sprite | null = null;
  private sullivanShadow: Phaser.GameObjects.Image | null = null;

  private walkablePolygon: Point2D[] = [];
  private blockers: ManorBlocker[] = [];
  private blockerPolygons: Point2D[][] = [];
  private interactives: ManorInteractive[] = [];
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private ghostSiblings: GhostSiblingInstance[] = [];
  private dustMotes: DustMote[] = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: ManorInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private interactHighlightTag!: Phaser.GameObjects.Text;
  private promptBanner!: Phaser.GameObjects.Text;
  private roomTitleBg!: Phaser.GameObjects.Rectangle;
  private roomTitleText!: Phaser.GameObjects.Text;
  private roomSubtitleText!: Phaser.GameObjects.Text;

  private dialogueOpen = false;
  private transitioning = false;
  private stayingInManor = false;
  private playingPiano = false;
  private pianoNoteTimer = 0;
  private stepAudioTimer = 0;
  private elapsed = 0;
  private facingRight = true;
  private playerFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private companionFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private sullivanFacing: 'left' | 'right' | 'up' | 'down' = 'up';
  private resizeHandler: (() => void) | null = null;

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
    ESC: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super({ key: 'ManorScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'ManorScene',
      roomId: this.roomId,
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
    roomId?: ManorRoomId;
    returnPos?: { x: number; y: number };
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    sullivanPos?: { x: number; y: number } | null;
  }): void {
    this.roomId = data?.roomId ?? 'foyer';
    this.returnPos = data?.returnPos ?? { x: HAUNTED_MANOR_CENTER.x, y: HAUNTED_MANOR_CENTER.y + 185 };
    this.spawnPos = data?.spawnPos ?? null;
    this.initialFacing = data?.facing ?? 'up';
    this.savedCompanionPos = data?.companionPos ?? null;
    this.savedSullivanPos = data?.sullivanPos ?? null;

    this.dialogueOpen = false;
    this.transitioning = false;
    this.stayingInManor = false;
    this.stepAudioTimer = 0;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.facingRight = this.initialFacing !== 'left';
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.sullivanFacing = this.initialFacing;
    this.walkablePolygon = [];
    this.blockers = [];
    this.blockerPolygons = [];
    this.interactives = [];
    this.glows = [];
    this.ghostSiblings = [];
    this.dustMotes = [];
    this.pathTrail = [];
    this.sullivanSprite = null;
    this.sullivanShadow = null;
    this.elapsed = 0;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'ManorScene'], 'Loading Stellmere Manor...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = `ManorScene:${this.roomId}`;
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('haunted_manor');
    audioManager.setHauntedManorMode(true);
    this.time.delayedCall(650, () => {
      audioManager.playManorRoomCreak();
    });

    this.cameras.main.setBackgroundColor('#12131d');
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);

    const bgKey = `interior_manor_${this.roomId}`;
    this.add
      .image(ROOM_W * 0.5, ROOM_H * 0.5, bgKey)
      .setDisplaySize(ROOM_W, ROOM_H)
      .setDepth(-100);

    // Subtle twilight atmospheric wash over the room
    this.add
      .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x1a1e38, 0.12)
      .setDepth(3800);

    let defaultSpawn = { x: 688, y: 500 };
    switch (this.roomId) {
      case 'foyer':
        defaultSpawn = this.buildFoyerRoom();
        break;
      case 'parlor':
        defaultSpawn = this.buildParlorRoom();
        break;
      case 'study':
        defaultSpawn = this.buildStudyRoom();
        break;
      case 'hallway':
        defaultSpawn = this.buildHallwayRoom();
        break;
      case 'sullivan_room':
        defaultSpawn = this.buildSullivanRoom();
        break;
      case 'cellar':
        defaultSpawn = this.buildCellarRoom();
        break;
    }

    const start = this.spawnPos
      ? {
          x: Phaser.Math.Clamp(this.spawnPos.x, 80, ROOM_W - 80),
          y: Phaser.Math.Clamp(this.spawnPos.y, 120, ROOM_H - 60),
        }
      : defaultSpawn;

    // Gentle floating twilight dust motes
    this.spawnDustMotes();

    // Click-to-move marker
    this.moveMarker = this.add.circle(0, 0, 15, 0x9bb2ff, 0.24).setStrokeStyle(2, 0x4b5ca8, 0.85);
    this.moveMarker.setVisible(false).setDepth(6);

    // Spawn Brent, Path, and Sullivan
    const initFlipX = this.initialFacing === 'left';
    const brentTex =
      this.initialFacing === 'down' ? 'brent_front' : this.initialFacing === 'up' ? 'brent_back' : 'brent';
    const pathTex =
      this.initialFacing === 'down' ? 'path_front' : this.initialFacing === 'up' ? 'path_back' : 'path_dunning';
    this.playerShadow = this.add
      .image(start.x, start.y - 2, 'ground_shadow')
      .setScale(0.82, 0.68)
      .setDepth(start.y - 1);
    this.player = this.add
      .sprite(start.x, start.y, brentTex)
      .setOrigin(0.5, 1)
      .setScale(0.38)
      .setFlipX(initFlipX)
      .setDepth(start.y);

    const compX = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.x, 180, ROOM_W - 180)
      : Phaser.Math.Clamp(start.x - 48, 220, ROOM_W - 220);
    const compY = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.y, 200, ROOM_H - 100)
      : Phaser.Math.Clamp(start.y + 18, 240, ROOM_H - 120);
    this.companionShadow = this.add
      .image(compX, compY - 2, 'ground_shadow')
      .setScale(0.88, 0.7)
      .setDepth(compY - 1);
    const pathInitComp = getPartyAnimScaleComp(pathTex);
    this.companion = this.add
      .sprite(compX, compY, pathTex)
      .setOrigin(0.5, 1)
      .setScale(0.39 * pathInitComp * 0.86, 0.39 * pathInitComp)
      .setFlipX(initFlipX)
      .setDepth(compY);
    this.pathTrail = [{ x: start.x, y: start.y }];
    this.mStoryFollowers = new MStoryFollowersController(this, {
      scaleMult: 0.9,
      followDistOrion: 175,
      followDistHawke: 255,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    if (gameStore.isLlewPartyActive() || gameStore.quest.sullivanJoined) {
      const sx = this.savedSullivanPos
        ? Phaser.Math.Clamp(this.savedSullivanPos.x, 180, ROOM_W - 180)
        : Phaser.Math.Clamp(start.x + 48, 220, ROOM_W - 220);
      const sy = this.savedSullivanPos
        ? Phaser.Math.Clamp(this.savedSullivanPos.y, 200, ROOM_H - 100)
        : Phaser.Math.Clamp(start.y + 18, 240, ROOM_H - 120);
      const sulTex = gameStore.isSullivanForcedVeiled()
        ? 'sullivan_veiled'
        : this.initialFacing === 'down'
          ? 'sullivan_front'
          : this.initialFacing === 'up'
            ? 'sullivan_back'
            : 'sullivan';
      this.sullivanShadow = this.add
        .image(sx, sy - 2, 'ground_shadow')
        .setScale(0.84, 0.68)
        .setDepth(sy - 1);
      this.sullivanSprite = this.add
        .sprite(sx, sy, sulTex)
        .setOrigin(0.5, 1)
        .setScale(0.255)
        .setFlipX(initFlipX)
        .setDepth(sy);
    }

    // Room title banner (top-center, screen-anchored)
    const meta = ROOM_TITLES[this.roomId];
    this.roomTitleBg = this.add
      .rectangle(0, 0, 390, 56, 0x151829, 0.82)
      .setStrokeStyle(1.5, 0x9cb0ea, 0.72)
      .setScrollFactor(0)
      .setDepth(4950);
    this.roomTitleText = this.add
      .text(0, 0, meta.title, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '20px',
        color: '#eef2ff',
        stroke: '#0d1020',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4960);
    this.roomSubtitleText = this.add
      .text(0, 0, meta.subtitle, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '12.5px',
        color: '#c4d0f5',
        fontStyle: 'italic',
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4960);

    // Floating interaction hint near bottom-center + in-world active interaction highlight ring & [E] badge
    this.playingPiano = false;
    this.pianoNoteTimer = 0;
    this.interactHighlightRing = this.add
      .circle(0, 0, 26, 0xffe49e, 0.16)
      .setStrokeStyle(2.5, 0xffe49e, 0.92)
      .setDepth(4150)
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
      .setDepth(4500)
      .setVisible(false);

    this.promptBanner = this.add
      .text(0, 0, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff3cf',
        backgroundColor: 'rgba(26, 22, 34, 0.92)',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(5000)
      .setVisible(false);

    this.updateCameraLayout();
    this.resizeHandler = () => this.updateCameraLayout();
    this.scale.on('resize', this.resizeHandler);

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
        ESC: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    this.input.on('pointerdown', () => {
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
      this.companion.setPosition(safe.x - 36, safe.y + 10).setDepth(safe.y + 10);
      this.companionShadow.setPosition(safe.x - 36, safe.y + 8).setDepth(safe.y + 9);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(safe.x + 36, safe.y + 10).setDepth(safe.y + 10);
        this.sullivanShadow.setPosition(safe.x + 36, safe.y + 8).setDepth(safe.y + 9);
      }
      this.pathTrail = [{ x: safe.x, y: safe.y }];
      const toast = this.add
        .text(safe.x, safe.y - 108, 'Moved to nearest safe spot', {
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
    gameEvents.on('ui:unstuck-player', onUnstuck);

    this.events.once('shutdown', () => {
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:unstuck-player', onUnstuck);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
      if (!this.stayingInManor) {
        audioManager.setHauntedManorMode(false);
      }
    });

    this.cameras.main.fadeIn(260, 14, 15, 26);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    // First-visit arrival dialogue in the Grand Foyer & Crescent-and-Star Chamber
    this.time.delayedCall(340, () => {
      if (this.roomId === 'foyer') {
        this.maybeTriggerFoyerArrivalDialogue();
      } else if (this.roomId === 'sullivan_room') {
        this.maybeTriggerSullivanRoomArrivalDialogue();
      }
    });
  }

  private updateCameraLayout(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const fitZoom = Math.min(w / ROOM_W, h / ROOM_H);
    const zoom = Math.max(0.72, Math.min(1.12, fitZoom * 1.0));
    this.cameras.main.setZoom(zoom);
    if (fitZoom >= 0.78) {
      this.cameras.main.stopFollow();
      this.cameras.main.centerOn(ROOM_W * 0.5, ROOM_H * 0.5);
    } else {
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    }
    const bannerY = Math.max(76, Math.min(92, h * 0.12));
    this.roomTitleBg?.setPosition(w * 0.5, bannerY);
    this.roomTitleText?.setPosition(w * 0.5, bannerY - 9);
    this.roomSubtitleText?.setPosition(w * 0.5, bannerY + 13);
    this.promptBanner?.setPosition(w * 0.5, bannerY + 50);
  }

  private addTag(_x: number, _y: number, _text: string, _isDoor = false): Phaser.GameObjects.Text | null {
    // Static floating labels omitted in favor of the active proximity highlight ring & [E] badge
    return null;
  }

  private addTwilightGlow(x: number, y: number, scale = 1.8, alpha = 0.34, tint = 0x99b3ff): void {
    const g = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(3900);
    this.glows.push({ sprite: g, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
  }

  private addDoorMarker(x: number, y: number, label: string, onInteract: () => void, radius = 78): void {
    this.addTwilightGlow(x, y, 1.45, 0.3, 0x8ea8ff);
    this.interactives.push({
      id: `door_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
      x,
      y,
      radius,
      label,
      isDoor: true,
      onInteract,
    });
  }

  private addGhostSibling(cfg: {
    id: string;
    name: string;
    ageLabel: string;
    textureKey: string;
    x: number;
    y: number;
    scale: number;
    phase: number;
    cycleDuration: number;
    onSpeak: () => void;
  }): void {
    const glow = this.add
      .image(cfg.x, cfg.y - 46, 'memory_wisp')
      .setScale(2.1)
      .setTint(0x9ab8ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0)
      .setDepth(cfg.y - 2);

    const sprite = this.add
      .image(cfg.x, cfg.y, cfg.textureKey)
      .setOrigin(0.5, 1)
      .setScale(cfg.scale)
      .setTint(0xe3ecff)
      .setAlpha(0)
      .setDepth(cfg.y);

    const tag = this.add
      .text(cfg.x, cfg.y - 118, `${cfg.name} (${cfg.ageLabel})`, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13.5px',
        color: '#dbe7ff',
        stroke: '#12152a',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setAlpha(0)
      .setDepth(4250);

    const interactive: ManorInteractive = {
      id: `ghost_${cfg.id}`,
      x: cfg.x,
      y: cfg.y,
      radius: 86,
      label: `Listen to ${cfg.name}'s Whisper`,
      onInteract: cfg.onSpeak,
    };
    this.interactives.push(interactive);

    this.ghostSiblings.push({
      id: cfg.id,
      name: cfg.name,
      ageLabel: cfg.ageLabel,
      sprite,
      glow,
      tag,
      baseX: cfg.x,
      baseY: cfg.y,
      baseScale: cfg.scale,
      phase: cfg.phase,
      cycleDuration: cfg.cycleDuration,
      visibleAlpha: 0,
      interactive,
    });
  }

  private spawnDustMotes(): void {
    for (let i = 0; i < 18; i++) {
      const mx = Phaser.Math.Between(260, ROOM_W - 260);
      const my = Phaser.Math.Between(240, ROOM_H - 150);
      const s = this.add
        .image(mx, my, 'sparkle_star')
        .setScale(Phaser.Math.FloatBetween(0.18, 0.36))
        .setTint(i % 3 === 0 ? 0xcad9ff : 0xf4ecd4)
        .setAlpha(0.22)
        .setDepth(4050);
      this.dustMotes.push({
        sprite: s,
        baseX: mx,
        baseY: my,
        vx: Phaser.Math.FloatBetween(-6, 6),
        vy: Phaser.Math.FloatBetween(-7, -2),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        baseAlpha: Phaser.Math.FloatBetween(0.16, 0.36),
      });
    }
  }

  // ───────────────────────── ROOM 1: GRAND FOYER ─────────────────────────
  private buildFoyerRoom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 270, y: 405 },
      { x: 520, y: 295 },
      { x: 850, y: 295 },
      { x: 1110, y: 415 },
      { x: 965, y: 560 },
      { x: 705, y: 660 },
      { x: 270, y: 485 },
    ];

    this.addTwilightGlow(690, 410, 2.8, 0.22, 0x8ba3f5);
    this.addTwilightGlow(365, 455, 1.3, 0.18, 0xd8c89c);
    this.addTwilightGlow(1025, 455, 1.3, 0.18, 0xd8c89c);

    // Doors (cannot see into any room until you use its door!)
    this.addDoorMarker(
      345,
      405,
      'Door → Banquet Parlor',
      () => this.transitionToRoom('parlor', { x: 985, y: 465 }, 'left'),
      86
    );
    this.addDoorMarker(
      1035,
      418,
      "Door → Lord's Study",
      () => this.transitionToRoom('study', { x: 405, y: 465 }, 'right'),
      86
    );
    this.addDoorMarker(
      590,
      335,
      'Stairs → Upper Portrait Gallery',
      () => this.transitionToRoom('hallway', { x: 560, y: 392 }, 'up'),
      92
    );
    this.addDoorMarker(
      910,
      545,
      'Exit → Haunted Manor Grounds',
      () => this.exitToOverworld(),
      88
    );

    // Lore objects
    this.addTag(460, 345, 'Heraldic Banner');
    this.interactives.push({
      id: 'foyer_banner',
      x: 460,
      y: 375,
      radius: 75,
      label: 'Examine Torn Noble Crest Banner',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Grand Foyer • Tattered Crest of House Stellmere',
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return (
                  'A moth-eaten indigo silk banner embroidered with a silver crescent, three highland stars, and faded silver script—"House Stellmere"—hangs askew above the wainscoting.\n\n' +
                  'Brent tilts his head, reading the silver thread aloud: "House Stellmere... that\'s your family\'s crest, Sullivan?"\n\n' +
                  (firstStellmere
                    ? 'Sullivan blinks in sudden, unguarded surprise, his gloved fingers brushing the frayed hem: "...Stellmere. I have gone so many years without hearing anyone speak that name that I had nearly forgotten the sound of it. Once, tenants from every farmstead north of Briarhollow came to this foyer for winter feasts and stargazing vigils. After that night, not even the banners were taken down."'
                    : 'Sullivan nods quietly, his gloved fingers brushing the frayed silver hem: "Aye. Once, tenants from every farmstead north of Briarhollow came to this foyer for winter feasts and stargazing vigils. After that night, not even the banners were taken down."')
                );
              })()
            : 'A moth-eaten indigo silk banner embroidered with a silver crescent, three highland stars, and faded script reading "House Stellmere" hangs above the dark oak paneling.\n\n' +
              'Path studies the stitched crest softly: "Look at the colors, Cutlass—deep twilight indigo and silver stars. House Stellmere were the star-loving nobility who ruled these northern reaches long ago... yet it looks as though everyone vanished in a single night."',
          actions: [{ label: 'Step Back', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(380, 520, 'Fallen Guest Ledger');
    this.interactives.push({
      id: 'foyer_ledger',
      x: 405,
      y: 500,
      radius: 74,
      label: 'Inspect Melted Candelabra & Guest Ledger',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Grand Foyer • Dusty Console Table',
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: 'path',
          body:
            'Wax pooled and hardened down the tarnished silver candelabra decades ago. Beside it lies a leather-bound household ledger open to an autumn entry—the ink abruptly smudged halfway down the page.\n\n' +
            (hasSul
              ? 'Sullivan whispers quietly: "My father\'s handwriting. He was tallying winter grain shares for the northern cottages the very evening the riders arrived..."'
              : 'Brent frowns, tracing the thick layer of dust: "Not a single footprint in years. Whoever lived here never had the chance to pack a trunk or lock the shutters."'),
          actions: [{ label: 'Close Ledger', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // Ghostly apparition: Julian (14, Sullivan's younger brother)
    this.addGhostSibling({
      id: 'julian_foyer',
      name: 'Julian',
      ageLabel: 'Ghostly Echo',
      textureKey: 'ghost_sibling_julian',
      x: 790,
      y: 425,
      scale: 0.28,
      phase: 0.6,
      cycleDuration: 15,
      onSpeak: () => this.openGhostSiblingDialogue('julian'),
    });

    return { x: 810, y: 515 };
  }

  // ───────────────────────── ROOM 2: BANQUET PARLOR ─────────────────────────
  private buildParlorRoom(): { x: number; y: number } {
    // Full wooden floor outline including the front-left bay, southern alcove, and generous corridor behind the table
    this.walkablePolygon = [
      { x: 215, y: 500 },
      { x: 645, y: 238 },
      { x: 1140, y: 455 },
      { x: 820, y: 678 },
      { x: 625, y: 595 },
      { x: 515, y: 648 },
    ];
    // Accurate diagonal isometric furniture blockers with generous clearance behind the table and around chairs:
    this.blockerPolygons.push(
      // Banquet table + far standing chair (trimmed back slightly on north side so walkway behind table is spacious)
      [
        { x: 512, y: 396 },
        { x: 595, y: 348 },
        { x: 838, y: 378 },
        { x: 878, y: 468 },
        { x: 775, y: 552 },
        { x: 506, y: 438 },
      ],
      // Left overturned chair (compact footprint so walking around it is effortless)
      [
        { x: 505, y: 468 },
        { x: 558, y: 452 },
        { x: 590, y: 486 },
        { x: 535, y: 508 },
      ],
      // Mid overturned chair (compact footprint so the southern corridor stays wide open)
      [
        { x: 642, y: 515 },
        { x: 698, y: 500 },
        { x: 730, y: 538 },
        { x: 672, y: 556 },
      ],
      // Grand piano on far left
      [
        { x: 185, y: 445 },
        { x: 315, y: 375 },
        { x: 418, y: 435 },
        { x: 345, y: 548 },
        { x: 195, y: 505 },
      ]
    );

    this.addTwilightGlow(420, 355, 2.2, 0.25, 0x9bb4ff);
    this.addTwilightGlow(845, 345, 1.4, 0.16, 0x9aa8d6);
    this.addTwilightGlow(956, 368, 1.25, 0.2, 0xe8d5a8);

    this.addDoorMarker(
      1045,
      448,
      'Door → Grand Foyer',
      () => this.transitionToRoom('foyer', { x: 425, y: 425 }, 'right'),
      88
    );

    this.interactives.push({
      id: 'parlor_family_portrait',
      x: 952,
      y: 405,
      radius: 76,
      label: 'Examine Ancestral Family Portrait',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Banquet Parlor • Ancestral Portrait of House Stellmere',
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Within a weathered gilt-and-silver frame hangs a finely painted heirloom portrait, its varnish threaded with delicate cracks of age. Beneath sunlit courtyard arches and a majestic silvery winged wolf statuary, a dignified northern lord and lady stand surrounded by five smiling children—the youngest cradling a carved wooden star.\n\n' +
              'Path leans in to read the tarnished brass plate along the bottom edge: "Lord and Lady Stellmere and Children — Summer Solstice."\n\n' +
              (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return firstStellmere
                  ? 'Sullivan freezes for a heartbeat, eyes widening softly at the sound of the word: "...Stellmere. Even standing beneath their portrait, hearing you speak our name aloud still catches me off guard. It has been so many silent years since anyone called us that."'
                  : 'Sullivan looks up at the painted faces with quiet tenderness, his voice barely above a whisper: "That summer was the last time all of us stood together in the garden. Father insisted on hanging it right above the hearth."';
              })()
            : 'Within a weathered gilt-and-silver frame hangs a finely painted heirloom portrait, its varnish threaded with delicate cracks of age. Beneath sunlit courtyard arches and a majestic silvery winged wolf statuary, a dignified northern lord and lady stand surrounded by five smiling children—the youngest cradling a carved wooden star.\n\n' +
              'A tarnished brass plate beneath the frame reads: "Lord and Lady Stellmere and Children — Summer Solstice." Even after decades of silence, their painted eyes seem to keep quiet watch over the empty hall.',
          actions: [{ label: 'Step Back Quietly', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(835, 315, 'Cold Noble Hearth');
    this.interactives.push({
      id: 'parlor_hearth',
      x: 845,
      y: 355,
      radius: 82,
      label: 'Examine Cold Hearth & Family Mantel',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Banquet Parlor • Ash-Cold Stone Hearth',
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Cold gray ash rests beneath a star-carved stone mantel and a grand oil portrait of a noble lord with kind silver-gray eyes. Smaller framed sketches of five laughing children flank the chimney breast.\n\n' +
              'Sullivan stands motionless before the fireplace: "Every winter solstice, Father lit cedar logs here while Clara played the pianoforte and Toby tried to catch sparks with his mittens. I was supposed to keep them safe..."\n\n' +
              'Path places a gentle hand on Sullivan\'s arm: "You were only one eldest brother against a cruelty no child should ever have faced, Sullivan."'
            : 'Cold gray ash rests beneath a star-carved stone mantel and an oil portrait of a dignified northern lord of House Stellmere, flanked by smaller sketches of five children.\n\n' +
              'Brent looks up at the painted faces: "Five kids... and the eldest boy has long pale-gold hair and indigo trim on his coat. Wait—doesn\'t that look eerily familiar?"',
          actions: [{ label: 'Step Back Quietly', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(680, 520, 'Overturned Banquet Table');
    this.interactives.push({
      id: 'parlor_table',
      x: 685,
      y: 525,
      radius: 82,
      label: 'Inspect Abandoned Banquet Table',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Banquet Parlor • Frozen Supper',
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: 'neutral',
          body:
            'Tarnished silver plates, overturned oak chairs, and cobweb-draped candelabras sit exactly where they fell during a hurried, desperate flight.\n\n' +
            (hasSul
              ? 'Sullivan\'s voice drops to a hush: "We had only just sat down for evening supper when the iron gates broke. Nobody has touched a single chair since."'
              : 'Path shakes his head sorrowfully: "They were interrupted right in the middle of dinner... and nobody ever came back to clear the table."'),
          actions: [{ label: 'Leave It Untouched', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(345, 455, 'Silent Grand Piano');
    this.interactives.push({
      id: 'parlor_piano',
      x: 425,
      y: 505,
      radius: 96,
      label: 'Play the Grand Piano',
      onInteract: () => {
        audioManager.playSfx('click');
        const isLlewManor = gameStore.isLlewPartyActive();
        const hasSul = !isLlewManor && gameStore.quest.sullivanJoined;
        const isPlayingPiano = audioManager.getCurrentTrack() === 'parlor_piano';
        const actions: DialoguePayload['actions'] = [];
        if (!isPlayingPiano) {
          actions.push({
            label: isLlewManor ? 'Have Pemberton Play the Piano' : 'Have Brent Play the Piano',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              audioManager.playBgm('parlor_piano');
              // Position lead hero cleanly in front of the keyboard playing piano!
              this.moveTarget = null;
              this.pendingInteract = null;
              this.moveMarker.setVisible(false);
              this.player.setPosition(398, 506);
              this.playerShadow.setPosition(398, 504).setDepth(505);
              this.player.setDepth(506);
              this.playerFacing = 'left';
              this.facingRight = false;
              this.playingPiano = true;
              this.pianoNoteTimer = 0;
              if (isLlewManor) {
                if (this.player.anims.isPlaying) this.player.anims.stop();
                if (this.textures.exists('pemberton')) this.player.setTexture('pemberton');
                const fh = this.player.frame?.realHeight || this.player.frame?.height || 512;
                this.player.setScale(128 / Math.max(1, fh));
                this.player.setFlipX(true);
              } else {
                this.player.setFlipX(true);
                this.player.setScale(0.37, 0.37);
                if (this.anims.exists('brent-piano')) {
                  this.player.play('brent-piano');
                } else {
                  this.player.setTexture('brent_piano');
                }
              }
              gameEvents.emit('ui:show-dialogue', {
                speaker: isLlewManor ? "Pemberton Llew • Clara's Pianoforte" : "Brent Branwen • Clara's Pianoforte",
                portrait: isLlewManor ? 'pemberton' : 'brent',
                speakerTone: isLlewManor ? 'llew' : 'brent',
                body: isLlewManor
                  ? 'Pemberton steps up to the bench, straightens his burgundy cuffs, and lets his fingers glide across the yellowed sheet music—"Nocturne for Northern Stars," signed Clara Stellmere. Clear, poised chords rise softly through the moonlit parlor.\n\n' +
                    'Orion folds his broad arms with a warm, impressed grin: "Didn\'t know you still remembered all those manor-house piano lessons, Pem. Sounds downright lovely in here."'
                  : hasSul
                    ? 'Brent steps up to the bench, sets his rapier aside, and begins playing the yellowed sheet music—"Nocturne for Northern Stars," signed Clara Stellmere—with surprising tenderness. Warm, lingering chords fill the moonlit parlor.\n\n' +
                      'Sullivan stands very still beside the candlelit table, his expression shining softly: "You play it gently, Brent... Almost as if the cold never touched this room at all."'
                    : 'Brent steps up to the bench, sets his rapier aside, and lets his fingers find the melody of "Nocturne for Northern Stars," signed Clara Stellmere. A tender, melancholic piano nocturne rises softly through the quiet parlor.\n\n' +
                      'Path leans on his oak staff with a warm smile: "Didn\'t know you still remembered your manor-house piano lessons, Cutlass. It sounds lovely in here."',
                actions: [
                  {
                    label: 'Keep Playing & Listening',
                    primary: true,
                    onClick: () => this.closeDialogue(),
                  },
                  {
                    label: 'Stop Playing',
                    onClick: () => {
                      audioManager.playSfx('click');
                      this.playingPiano = false;
                      audioManager.playBgm('haunted_manor');
                      this.closeDialogue();
                    },
                  },
                ],
              });
            },
          });
        } else {
          actions.push({
            label: 'Stop Playing & Quiet the Parlor',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              this.playingPiano = false;
              audioManager.playBgm('haunted_manor');
              this.closeDialogue();
            },
          });
        }
        actions.push({
          label: 'Step Back',
          onClick: () => this.closeDialogue(),
        });

        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Banquet Parlor • Clara\'s Pianoforte',
          portrait: hasSul ? 'sullivan' : 'brent',
          speakerTone: hasSul ? 'sullivan' : 'brent',
          body: isPlayingPiano
            ? 'The gentle D-minor nocturne continues to drift softly across the candlelit floorboards of the parlor.'
            : hasSul
              ? 'Yellowed sheet music titled "Nocturne for Northern Stars — Clara Stellmere" still rests on the carved walnut stand. A single ivory key yields with a hauntingly clear chime.\n\n' +
                'Sullivan looks at the keys with a fragile smile: "Clara practiced that nocturne every evening until Mother called her to supper. Even after all these years... the strings are still in tune."'
              : 'Yellowed sheet music titled "Nocturne for Northern Stars — Clara Stellmere" still rests on the carved walnut stand. A single ivory key yields with a soft, melancholic chime—still remarkably in tune.',
          actions,
        });
      },
    });

    // Subtle loose/creaking floorboard hatch in the foreground parlor floorboards (uses proximity highlight—no static label)
    const hatchX = 565;
    const hatchY = 565;
    const hatchGfx = this.add.graphics().setDepth(-30);
    // Faint isometric seam outline of a loose oak floorboard panel
    hatchGfx.lineStyle(2, 0x1e1612, 0.58);
    hatchGfx.beginPath();
    hatchGfx.moveTo(hatchX - 30, hatchY - 4);
    hatchGfx.lineTo(hatchX + 2, hatchY - 20);
    hatchGfx.lineTo(hatchX + 34, hatchY - 4);
    hatchGfx.lineTo(hatchX + 2, hatchY + 12);
    hatchGfx.closePath();
    hatchGfx.strokePath();
    // Subtle recessed iron pull-ring tucked along the seam
    hatchGfx.lineStyle(1.8, 0x3b3330, 0.72);
    hatchGfx.strokeCircle(hatchX + 12, hatchY - 3, 4.5);
    hatchGfx.fillStyle(0x140f0c, 0.45);
    hatchGfx.fillCircle(hatchX + 12, hatchY - 3, 2.2);
    this.addTwilightGlow(hatchX, hatchY - 4, 0.72, 0.14, 0xd8c89c);

    this.interactives.push({
      id: 'parlor_loose_floorboards',
      x: hatchX,
      y: hatchY,
      radius: 74,
      label: 'Inspect Loose Creaking Floorboards',
      onInteract: () => {
        audioManager.playDoorCreak();
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Banquet Parlor • Loose Creaking Floorboards',
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Beneath your boots, a weathered oak board yields with a hollow groan. Brushing aside the dust reveals a recessed iron pull-ring set flush into a concealed cellar trapdoor.\n\n' +
              'A draft of cool stone air rises from the dark wooden steps below. Quietly, the memories of this house seem to gather beneath the parlor floor.'
            : 'Beneath your boots, a weathered oak board gives way with a hollow creak. Brushing aside a veil of dust reveals a recessed iron ring set into a hidden trapdoor.\n\n' +
              'Cool, earthy air drifts upward from a steep wooden staircase descending into an unseen stone cellar beneath the parlor.',
          actions: [
            {
              label: 'Descend into the Hidden Cellar',
              primary: true,
              onClick: () => {
                this.closeDialogue();
                this.transitionToRoom('cellar', { x: 1030, y: 552 }, 'left');
              },
            },
            {
              label: 'Leave the Boards Closed',
              onClick: () => this.closeDialogue(),
            },
          ],
        });
      },
    });

    // Ghostly apparition: Clara (16, Sullivan's teenage sister)
    this.addGhostSibling({
      id: 'clara_parlor',
      name: 'Clara',
      ageLabel: 'Ghostly Echo',
      textureKey: 'ghost_sibling_clara',
      x: 470,
      y: 410,
      scale: 0.27,
      phase: 1.4,
      cycleDuration: 16,
      onSpeak: () => this.openGhostSiblingDialogue('clara'),
    });

    return { x: 965, y: 465 };
  }

  // ───────────────────────── ROOM 3: LORD'S STUDY ─────────────────────────
  private buildStudyRoom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 270, y: 470 },
      { x: 565, y: 335 },
      { x: 1110, y: 465 },
      { x: 810, y: 645 },
    ];
    // Diagonal Lord's Writing Desk + high-back chair behind it
    this.blockerPolygons.push([
      { x: 775, y: 365 },
      { x: 860, y: 290 },
      { x: 1035, y: 375 },
      { x: 958, y: 465 },
    ]);
    // Celestial globe & small lamp side table
    this.blockers.push(
      { x: 1010, y: 430, w: 110, h: 95 },
      { x: 875, y: 530, w: 140, h: 105 }
    );

    this.addTwilightGlow(865, 425, 2.0, 0.22, 0xb2c4ff);
    this.addTwilightGlow(975, 515, 1.5, 0.22, 0xe8d098);

    this.addDoorMarker(
      345,
      465,
      'Door → Grand Foyer',
      () => this.transitionToRoom('foyer', { x: 955, y: 430 }, 'left'),
      88
    );

    this.addTag(860, 445, "Lord's Writing Desk");
    this.interactives.push({
      id: 'study_desk',
      x: 840,
      y: 465,
      radius: 86,
      label: "Examine Lord's Desk & Unfinished Decree",
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Lord's Study • Sealed Desk of House Stellmere",
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Beneath a brass paperweight rests a half-finished charter stamped with House Stellmere\'s indigo crescent-and-three-stars wax seal—granting safe winter passage across the northern highlands to travelers and folk of quiet magic alike.\n\n' +
              'Path reads the wax legend softly: "By the hand of Lord Stellmere..."\n\n' +
              (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return firstStellmere
                  ? 'Sullivan\'s gaze lifts with a quiet jolt of surprise before his voice trembles softly: "Stellmere... I had gone so long without hearing that name lived in these walls. My parents ruled these lands with mercy—believing the old starlight wards could shelter both mortals and the forgotten."'
                  : 'Sullivan\'s gaze rests steadily on the indigo wax seal, his voice quiet and resolute: "My parents ruled these lands with mercy—believing the old starlight wards could shelter both mortals and the forgotten."';
              })()
            : 'A half-finished parchment charter stamped with House Stellmere\'s indigo crescent-and-three-stars seal lies on the mahogany desk—pledging shelter and fair harvest taxation to all northern hamlets.\n\n' +
              'Path reads the signature aloud: "Lord Stellmere... Whoever ruled this estate cared deeply for the people of Teyrnas. No wonder the northern roads grew so cold after this house fell."',
          actions: [{ label: 'Replace the Paperweight', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(1015, 520, 'Celestial Globe');
    this.interactives.push({
      id: 'study_globe',
      x: 985,
      y: 515,
      radius: 78,
      label: 'Spin the Brass Celestial Globe',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Lord's Study • Stellmere Starlight Orrery",
          portrait: hasSul ? 'trio' : 'path',
          speakerTone: hasSul ? 'sullivan' : 'path',
          body:
            'The brass rings creak softly as the globe turns, its engraved silver constellations catching the dim blue light—etched along the meridian with the star-loving motto of House Stellmere.\n\n' +
            (hasSul
              ? 'Sullivan smiles faintly: "Evelyn used to stand on a footstool just to spin this globe and ask me to name every winter constellation. She swore the crescent stars watched over our roof."'
              : 'Silver stars and crescent moons are inlaid across the dark indigo sphere—crafted with the unmistakable artistry of House Stellmere, a noble family fascinated by twilight skies.'),
          actions: [{ label: 'Steady the Rings', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // Ghostly apparition: Evelyn (12, Sullivan's younger sister)
    this.addGhostSibling({
      id: 'evelyn_study',
      name: 'Evelyn',
      ageLabel: 'Ghostly Echo',
      textureKey: 'ghost_sibling_evelyn',
      x: 615,
      y: 465,
      scale: 0.255,
      phase: 2.2,
      cycleDuration: 14,
      onSpeak: () => this.openGhostSiblingDialogue('evelyn'),
    });

    return { x: 420, y: 465 };
  }

  // ───────────────────────── ROOM 4: UPPER PORTRAIT GALLERY ─────────────────────────
  private buildHallwayRoom(): { x: number; y: number } {
    // Walkable L-shaped polygon matching the portrait gallery carpet & upper landing,
    // stopping cleanly before the wooden railing and stair drop so the party cannot clip over edges.
    this.walkablePolygon = [
      { x: 165, y: 485 },
      { x: 568, y: 325 },
      { x: 1225, y: 522 },
      { x: 1105, y: 588 },
      { x: 940, y: 530 },
      { x: 608, y: 418 },
      { x: 525, y: 458 },
      { x: 310, y: 540 },
    ];

    this.addTwilightGlow(1090, 515, 1.9, 0.36, 0x8eaaff);
    this.addTwilightGlow(585, 395, 1.6, 0.2, 0xb8c8f5);

    this.addDoorMarker(
      548,
      442,
      'Stairs → Grand Foyer',
      () => this.transitionToRoom('foyer', { x: 615, y: 370 }, 'down'),
      108
    );

    const sulRoomKnown = gameStore.quest.sullivanJoined || gameStore.seenStoryBeats.has('manor_entered_sullivan_room');
    this.addDoorMarker(
      1090,
      525,
      sulRoomKnown ? "Door → Crescent-and-Star Chamber" : 'Crescent-and-Star Door',
      () => this.transitionToRoom('sullivan_room', { x: 805, y: 555 }, 'up'),
      96
    );

    this.addTag(280, 460, 'Barricaded Wing');
    this.interactives.push({
      id: 'hallway_barricaded',
      x: 290,
      y: 505,
      radius: 80,
      label: "Inspect Barricaded Door (Parents' Wing)",
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Upper Portrait Gallery • Sealed West Wing',
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Splintered oak beams and fallen masonry seal the western doorway shut.\n\n' +
              'Sullivan lowers his gaze, his shoulders taut: "My parents\' chambers... That wing collapsed during the fire that night. Let us leave it in peace. My own room was at the far eastern end of this hall—behind the crescent-and-star door."'
            : 'Splintered oak boards and fallen beams seal the western wing completely. Whatever tragedy struck House Stellmere left its deepest scars behind that door.',
          actions: [{ label: 'Step Back Respectfully', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    this.addTag(620, 355, 'Noble Portraits');
    this.interactives.push({
      id: 'hallway_portraits',
      x: 625,
      y: 405,
      radius: 82,
      label: 'Study the Row of Family Portraits',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Upper Portrait Gallery • Portraits of House Stellmere',
          portrait: hasSul ? 'sullivan' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'Six oil portraits line the plaster wall—generations of Stellmere astronomers and northern lords, a warm-eyed lord and lady, and beside them a painted likeness of a young human boy with long golden hair and an indigo velvet cloak.\n\n' +
              'Brent blinks in quiet awe: "That\'s you, Sullivan... Sullivan Stellmere, before the curse, before the mist."\n\n' +
              'Sullivan pauses in startled, tender surprise at hearing both names together, touching the dusty gilt frame gently: "...It still surprises me to hear it spoken aloud. Long ago, when I was still mortal, my greatest worry was tutoring Julian in history or finding where Toby hid my boots."'
            : 'Six dusty oil portraits line the upper gallery—generations of House Stellmere lords, star-charting ladies, and a striking youth in deep indigo velvet whose gentle silver-gray eyes seem to follow you down the hall.',
          actions: [{ label: 'Continue Down the Hall', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    return { x: 560, y: 392 };
  }

  // ───────────────────────── ROOM 5: SULLIVAN'S OLD ROOM ─────────────────────────
  private buildSullivanRoom(): { x: number; y: number } {
    // Open walkable floor reaching all the way up in front of the corner bookshelves, mirror, and around the starlight rug
    this.walkablePolygon = [
      { x: 325, y: 515 },
      { x: 675, y: 268 },
      { x: 1175, y: 468 },
      { x: 830, y: 665 },
    ];
    // Tight footprints on the canopy bed, moonlit writing desk, and family portrait cabinet (so party never stands on furniture)
    this.blockerPolygons.push(
      [
        { x: 175, y: 455 },
        { x: 355, y: 365 },
        { x: 455, y: 425 },
        { x: 345, y: 515 },
      ],
      [
        { x: 935, y: 340 },
        { x: 990, y: 310 },
        { x: 1110, y: 372 },
        { x: 1055, y: 405 },
      ],
      // Solid diagonal blocker on the low side cabinet holding the family portrait right of the door
      [
        { x: 938, y: 486 },
        { x: 1072, y: 434 },
        { x: 1148, y: 492 },
        { x: 1012, y: 572 },
      ]
    );
    // Compact footprints on the standing mirror (back wall) and the new family portrait side table (back-right wall)
    this.blockers.push(
      { x: 822, y: 262, w: 72, h: 48 },
      { x: 1125, y: 382, w: 98, h: 62 }
    );

    // Moonlit indigo window glow, starlight rug shimmer & mirror shimmer
    this.addTwilightGlow(955, 365, 2.6, 0.34, 0x99b8ff);
    this.addTwilightGlow(675, 495, 2.4, 0.24, 0x7a96f0);
    this.addTwilightGlow(858, 290, 1.5, 0.22, 0xdce7ff);

    this.addDoorMarker(
      810,
      588,
      'Door → Upper Portrait Gallery',
      () => this.transitionToRoom('hallway', { x: 1015, y: 530 }, 'left'),
      94
    );

    // 1. Framed Family Portrait on the side table against the back-right wall (facing into the room)
    this.addTag(1155, 340, 'Family Portrait');
    this.interactives.push({
      id: 'sul_family_portrait',
      x: 1105,
      y: 458,
      radius: 96,
      label: 'Examine the Framed Family Portrait',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        const metSul = hasSul || gameStore.seenStoryBeats.has('sullivan_first_meeting');
        const firstStellmere = hasSul && !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
        if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
        const chapterTitle = 'Crescent-and-Star Chamber • Framed Portrait of House Stellmere';
        const portraitImage = 'assets/backgrounds/manor_family_portrait.jpg';
        const panels = hasSul
          ? [
              {
                image: portraitImage,
                chapter: chapterTitle,
                speaker: 'Framed Portrait of House Stellmere',
                text: 'A delicate watercolor portrait sits inside a tarnished silver frame—untouched save for a thin veil of dust. Seven figures stand in the manor\'s summer garden: Lord and Lady Stellmere, and five children in indigo-and-silver livery. At the center stands a smiling young human Sullivan, one arm around little Toby and a hand resting proudly on Evelyn\'s shoulder, with Clara and Julian laughing at his side.',
              },
              {
                image: portraitImage,
                chapter: chapterTitle,
                speaker: 'Path Dunning',
                text: 'Path reads the engraved brass plate softly: "To our eldest son, Sullivan Stellmere — keeper of the stars."',
              },
              {
                image: portraitImage,
                chapter: chapterTitle,
                speaker: 'Sullivan',
                text: firstStellmere
                  ? 'Sullivan\'s breath catches in quiet, startled wonder as he holds the frame in both hands: "Sullivan Stellmere... I had walked so many centuries without a surname that I\'d nearly forgotten I ever belonged to one. I had almost begun to forget the exact sound of Mother\'s laugh... or how Toby\'s hair curled over his collar. Thank you for walking here with me, Brent... Path. Seeing them again—not as ash, but as they truly were—means more than I can put into words."'
                  : 'Sullivan holds the silver frame gently in both hands, his voice soft and steady: "I had almost begun to forget the exact sound of Mother\'s laugh... or how Toby\'s hair curled over his collar. Thank you for walking here with me, Brent... Path. Seeing them again—not as ash, but as they truly were—means more than I can put into words."',
              },
            ]
          : [
              {
                image: portraitImage,
                chapter: chapterTitle,
                speaker: 'Framed Portrait of House Stellmere',
                text: 'Inside a tarnished silver frame sits a delicate watercolor portrait of a noble family in a sunlit garden—parents and five smiling children dressed in deep indigo and silver. The eldest brother, tall and gentle-eyed, has long golden hair and a calm, protective smile.',
              },
              {
                image: portraitImage,
                chapter: chapterTitle,
                speaker: 'Path Dunning',
                text: metSul
                  ? 'Path whispers softly: "Look at the inscription on the brass plate: \'To our eldest son, Sullivan Stellmere — keeper of the stars.\' This was his home... when he was human."'
                  : 'Path whispers softly: "Look at the inscription on the brass plate: \'To our eldest son, Sullivan Stellmere — keeper of the stars.\' What a warm, happy family they must have been..."',
              },
            ];
        gameEvents.emit('ui:play-cutscene', {
          panels,
          finishLabel: 'Set the Frame Down Gently',
        });
      },
    });

    // 2. Indigo Canopy Bed & Childhood Keepsake Box (visible cedar chest sprite beside the bed; grants heirloom trinket & Morwen's quest keepsake!)
    const hasLootedMorwenKeepsake = (): boolean =>
      Boolean(gameStore.quest.hasMorwenKeepsake) ||
      gameStore.seenStoryBeats.has('morwen_keepsake_looted') ||
      gameStore.seenStoryBeats.has('morwen_manor_keepsake_encounter') ||
      gameStore.seenStoryBeats.has('morwen_northern_reunion_done') ||
      (gameStore.quest.deepInvestigationStage ?? 0) >= 7 ||
      Boolean(gameStore.quest.easternGateUnlocked);
    const chestClaimed =
      gameStore.ownedEquipment.has('sullivans_family_signet') && hasLootedMorwenKeepsake();
    const chestX = 448;
    const chestY = 486;
    this.add.image(chestX, chestY + 4, 'ground_shadow').setScale(0.56, 0.36).setAlpha(0.52).setDepth(chestY - 2);
    const keepsakeChestSprite = this.add
      .image(chestX, chestY, chestClaimed ? 'props_cache_open' : 'props_cache')
      .setOrigin(0.5, 0.88)
      .setScale(0.24)
      .setTint(0xd8c8dc)
      .setDepth(chestY);
    this.addTag(chestX, chestY - 46, 'Keepsake Chest');
    this.interactives.push({
      id: 'sul_keepsake_box',
      x: 465,
      y: 500,
      radius: 90,
      label: 'Open Childhood Keepsake Chest by the Bed',
      onInteract: () => {
        audioManager.playSfx('click');
        if (gameStore.isLlewPartyActive()) {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Cedar Keepsake Chest',
            portrait: 'hawke',
            speakerTone: 'llew',
            body:
              'Inside the dusty cedar chest rest carefully folded family mementos—pressed lavender ribbons, a crooked whittled wooden star, an engraved brass bookmark, and a silver family signet nestled beside a delicate embroidered handkerchief.\n\n' +
              'Hawke gently lowers the lid back down, his voice quiet: "These are somebody\'s family keepsakes... best we leave them untouched right where they belong." Orion nods solemnly, and Pemberton turns away without a word.',
            actions: [{ label: 'Leave the Keepsakes Untouched', primary: true, onClick: () => this.closeDialogue() }],
          });
          return;
        }
        const hasSul = gameStore.quest.sullivanJoined;
        const alreadyClaimedSignet = gameStore.ownedEquipment.has('sullivans_family_signet');
        const alreadyClaimedKeepsake = hasLootedMorwenKeepsake();
        let advancedQuestToTown = false;
        if (!alreadyClaimedSignet) {
          gameStore.grantEquipment('sullivans_family_signet');
        }
        if (!alreadyClaimedKeepsake) {
          gameStore.quest.hasMorwenKeepsake = true;
          gameStore.seenStoryBeats.add('morwen_keepsake_looted');
          if (!gameStore.quest.easternGateUnlocked && (gameStore.quest.deepInvestigationStage ?? 0) === 6) {
            gameStore.quest.deepInvestigationStage = 7;
            advancedQuestToTown = true;
          }
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
        }
        if (!alreadyClaimedSignet || !alreadyClaimedKeepsake) {
          keepsakeChestSprite.setTexture('props_cache_open');
          audioManager.playSfx('levelup');
        }
        const lootLines: string[] = [];
        if (!alreadyClaimedSignet) {
          lootLines.push(
            '✦ Received Heirloom Trinket: Starlight Heirloom Signet (+3 ATK, +3 DEF, +10 Max WP, +8 Resonance) — Equip in the Party Menu (C)!'
          );
        }
        if (!alreadyClaimedKeepsake) {
          lootLines.push(
            '✦ Obtained Quest Keepsake: Embroidered Handkerchief ("Morwen") — Key Item (cannot be equipped or sold).'
          );
        }
        if (advancedQuestToTown) {
          lootLines.push(
            '✦ Quest Updated: Deep Investigation — Return to Briarhollow with Morwen\'s Handkerchief to figure out what to do next.'
          );
        }
        const contentsList = !alreadyClaimedKeepsake
          ? !alreadyClaimedSignet
            ? 'pressed lavender ribbons from Clara, a crooked wooden star Toby whittled by hand, a brass bookmark from Evelyn engraved "For Sullivan," Julian\'s spare silver cufflink, House Stellmere\'s luminous **Starlight Heirloom Signet**, and a delicate linen handkerchief embroidered with the name **"Morwen."**'
            : 'pressed lavender ribbons from Clara, a crooked wooden star Toby whittled by hand, a brass bookmark from Evelyn engraved "For Sullivan," Julian\'s spare silver cufflink, and a delicate linen handkerchief embroidered with the name **"Morwen."**'
          : !alreadyClaimedSignet
            ? 'pressed lavender ribbons from Clara, a crooked wooden star Toby whittled by hand, a brass bookmark from Evelyn engraved "For Sullivan," Julian\'s spare silver cufflink, and House Stellmere\'s luminous **Starlight Heirloom Signet**.'
            : 'pressed lavender ribbons from Clara, a crooked wooden star Toby whittled by hand, a brass bookmark from Evelyn engraved "For Sullivan," and Julian\'s spare silver cufflink.';
        const partyReactionLine = hasSul
          ? !alreadyClaimedSignet
            ? 'Sullivan gently lifts Toby\'s carved wooden star and slips the Stellmere signet into his palm: "Every little treasure they ever pressed into my pockets... I kept them all here. I\'ll carry their memory forward—not in grief alone, but to protect the living."'
            : 'Sullivan gently lifts Toby\'s carved wooden star in his palm: "Every little treasure they ever pressed into my pockets... I kept them all here. I\'ll carry their memory forward—not in grief alone, but to protect the living."'
          : !alreadyClaimedSignet
            ? 'Brent reads the engraved bookmark softly before securing the silver Stellmere signet: "Every piece in here was a gift from younger brothers and sisters... If we ever meet this Sullivan on the road, we have to return this to him."'
            : 'Brent reads the engraved bookmark softly before setting it back among the ribbons: "Every piece in here was a gift from younger brothers and sisters... Whoever lived here was deeply loved."';
        const brentKeepsakeLine = !alreadyClaimedKeepsake
          ? '\n\nBrent gently lifts a neatly folded linen handkerchief stitched along the hem in silver thread—bearing a single embroidered name: "Morwen." He tucks it carefully into his satchel: "Look at the stitching, Path—\'Morwen.\' Whoever she was, this was kept safe right alongside the family\'s treasures. Let\'s take it back to town and see if anyone knows more about her."'
          : '';
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Crescent-and-Star Chamber • Stellmere Keepsake Chest",
          portrait: !alreadyClaimedKeepsake ? 'brent' : hasSul ? 'trio' : 'duo',
          speakerTone: !alreadyClaimedKeepsake ? 'brent' : 'sullivan',
          body:
            `Tucked beside the indigo velvet curtains of the four-poster bed sits a small cedar keepsake box inlaid with mother-of-pearl stars and the crescent crest of House Stellmere. Inside rest ${contentsList}\n\n` +
            partyReactionLine +
            brentKeepsakeLine +
            (lootLines.length > 0
              ? `\n\n${lootLines.join('\n')}`
              : '\n\n(The childhood keepsakes rest safely inside the cedar box.)'),
          actions: [{ label: 'Close Keepsake Box', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // 3. Moonlit Writing Desk & Faded Journal
    this.addTag(945, 410, 'Faded Journal');
    this.interactives.push({
      id: 'sul_journal',
      x: 935,
      y: 455,
      radius: 82,
      label: 'Read the Faded Journal on the Moonlit Desk',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Crescent-and-Star Chamber • Human-Era Journal",
          portrait: hasSul ? 'sullivan' : 'path',
          speakerTone: hasSul ? 'sullivan' : 'path',
          body:
            'Moonlight through the arched window illuminates an open leather journal blind-stamped with House Stellmere\'s crescent and three stars, written in neat, youthful indigo ink:\n\n' +
            '"14th of Autumn — Taught Julian a cleaner parrying stance in the orchard today, though he still drops his left shoulder. Clara composed a new nocturne for the winter banquet, and Evelyn asked me to copy three more star-maps before bedtime. In the late afternoon, Morwen walked with me down the garden lane and laughed when Toby insisted on showing her his crooked wooden star before falling asleep on my rug waiting for the crescent moon to rise. Father says I will inherit House Stellmere\'s stewardship of the northern reach and its starlight observatory before long. All I truly wish is to keep this quiet roof warm for all of them forever."\n\n' +
            (hasSul
              ? 'Sullivan traces the dried ink without speaking for a long moment. Then he exhales softly: "I wrote that three days before everything ended... I had almost forgotten how naturally I used to write our family\'s name. Yet standing here with you two, the warmth of those words doesn\'t hurt quite so sharply anymore."'
              : 'Path\'s eyes glisten as he reads the last line: "He loved his family so dearly, Cutlass—and whoever Morwen was, she clearly meant the world to him too. Everything in this room feels like a life cut short in a single breath."'),
          actions: [{ label: 'Close the Journal', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // 4. Silver-Framed Standing Mirror (repositioned along the back wall between bookshelves & desk for easy access)
    this.addTag(858, 255, 'Silver Mirror');
    this.interactives.push({
      id: 'sul_mirror',
      x: 855,
      y: 355,
      radius: 94,
      label: 'Gaze into the Silver-Framed Mirror',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Crescent-and-Star Chamber • Silver-Framed Standing Mirror",
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: hasSul
            ? 'For one heartbeat in the silvered glass, a faint twilight shimmer reflects a mortal youth in crisp noble indigo—and then clears to show Sullivan as he is today, standing beside a red-coated novice Hunter and a gentle healer with an oak staff.\n\n' +
              'Brent grins warmly at the reflection, clapping a hand to Sullivan\'s shoulder: "Past and present, Sullivan—you\'re still looking out for the people who count on you. And now you\'ve got us watching your back, too."\n\n' +
              'Sullivan\'s expression softens: "...Yes. I am no longer the only one standing in the dark."'
            : 'The tall silvered glass reflects the moonlit bedroom—and for a fleeting instant, the faint silhouette of a young nobleman adjusting an indigo cloak seems to linger at the edge of the reflection before vanishing.',
          actions: [{ label: 'Step Away from the Glass', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // 5. Star-Lore & Storybook Shelves (label tucked closely against the bookshelves)
    this.addTag(595, 222, 'Star-Lore Shelves');
    this.interactives.push({
      id: 'sul_shelves',
      x: 615,
      y: 315,
      radius: 92,
      label: 'Browse Poetry & Star-Lore Bookshelves',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Crescent-and-Star Chamber • Personal Bookshelves",
          portrait: gameStore.quest.sullivanJoined ? 'sullivan' : 'path',
          speakerTone: 'sullivan',
          body:
            'Volumes of highland astronomy, annotated poetry, and worn children\'s fables fill the dark walnut shelves—their margins crowded with delicate ink sketches of crescent moons and sleepy owls.\n\n' +
            (gameStore.quest.sullivanJoined
              ? 'Sullivan chuckles softly, pulling a dog-eared fable half an inch from the shelf: "Toby insisted I read \'The Lantern-Keeper\'s Fox\' three times every rainy night. I still know every word by heart."'
              : 'Whoever owned this bedroom treasured quiet nights, starlight lore, and reading bedtime stories to younger siblings.'),
          actions: [{ label: 'Leave the Books in Order', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // Ghostly apparition: Toby (8, Sullivan's youngest little brother) on the crescent-and-star rug!
    this.addGhostSibling({
      id: 'toby_room',
      name: 'Toby',
      ageLabel: 'Ghostly Echo',
      textureKey: 'ghost_sibling_toby',
      x: 665,
      y: 505,
      scale: 0.23,
      phase: 0.2,
      cycleDuration: 13,
      onSpeak: () => this.openGhostSiblingDialogue('toby'),
    });

    return { x: 805, y: 555 };
  }

  // ───────────────────────── ROOM 6: HIDDEN PARLOR CELLAR ─────────────────────────
  private buildCellarRoom(): { x: number; y: number } {
    // Open cobblestone cellar floor matching interior_manor_cellar.png (1376x768)
    this.walkablePolygon = [
      { x: 255, y: 505 },
      { x: 615, y: 325 },
      { x: 960, y: 462 },
      { x: 1125, y: 538 },
      { x: 830, y: 672 },
      { x: 632, y: 582 },
      { x: 522, y: 642 },
    ];

    // Accurate diagonal furniture & architecture blockers (writing table, wine racks/barrels, cellar staircase)
    this.blockerPolygons.push(
      // Weathered ledger writing table (front-left)
      [
        { x: 312, y: 492 },
        { x: 386, y: 454 },
        { x: 544, y: 530 },
        { x: 468, y: 584 },
      ],
      // Wine racks & stacked oak barrels along the back-left stone wall
      [
        { x: 185, y: 448 },
        { x: 580, y: 268 },
        { x: 658, y: 316 },
        { x: 318, y: 492 },
      ],
      // Upper wooden staircase structure on right wall (keeping bottom step landing clear)
      [
        { x: 905, y: 330 },
        { x: 1098, y: 412 },
        { x: 1165, y: 492 },
        { x: 1068, y: 512 },
        { x: 882, y: 412 },
      ]
    );

    // Cool indigo-silver shafts from the parlor trapdoor above & soft glow around the stone alcove
    this.addTwilightGlow(955, 195, 2.3, 0.26, 0x99b8ff);
    this.addTwilightGlow(795, 390, 1.55, 0.22, 0xc8d8ff);
    this.addTwilightGlow(435, 505, 1.15, 0.16, 0xe8d5a8);

    // Wooden staircase back up to the Banquet Parlor
    this.addDoorMarker(
      1068,
      542,
      'Stairs → Banquet Parlor',
      () => this.transitionToRoom('parlor', { x: 595, y: 552 }, 'right'),
      92
    );

    // 1. Old Keepsake Chest tucked in front of the center-back stone alcove
    const chestClaimed = gameStore.ownedEquipment.has('manor_cellar_keepsake');
    const chestX = 795;
    const chestY = 408;
    this.add
      .image(chestX, chestY + 5, 'ground_shadow')
      .setScale(0.64, 0.38)
      .setAlpha(0.54)
      .setDepth(chestY - 2);
    const cellarChestSprite = this.add
      .image(chestX, chestY, chestClaimed ? 'props_crypt_chest_open' : 'props_crypt_chest')
      .setOrigin(0.5, 0.88)
      .setScale(0.26)
      .setTint(0xdce2f0)
      .setDepth(chestY);

    this.interactives.push({
      id: 'cellar_keepsake_chest',
      x: chestX,
      y: chestY + 14,
      radius: 88,
      label: chestClaimed ? 'Inspect Opened Keepsake Chest' : 'Open Old Keepsake Chest',
      onInteract: () => {
        audioManager.playSfx('click');
        const alreadyClaimed = gameStore.ownedEquipment.has('manor_cellar_keepsake');
        if (!alreadyClaimed) {
          gameStore.grantEquipment('manor_cellar_keepsake');
          cellarChestSprite.setTexture('props_crypt_chest_open');
          audioManager.playSfx('levelup');
        }
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Hidden Parlor Cellar • Old Stellmere Keepsake Chest',
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'neutral',
          body: !alreadyClaimed
            ? 'The iron hasp yields with a dry sigh, revealing velvet-lined drawers tucked beneath folded indigo shawls. Resting on a strip of silver ribbon lies an heirloom trinket: the Silverwing Guardian Locket.\n\n' +
              'Etched across its tarnished silver lid is a majestic winged wolf beneath three northern stars—the old guardian emblem of House Stellmere, hidden here in haste when the gates fell.\n\n' +
              '✦ Received Rare Keepsake Trinket: Silverwing Guardian Locket (+2 ATK, +3 DEF, +12 Max HP, +8 Max WP, +6 Resonance) — Equip in the Party Menu (C)!'
            : 'Folded indigo shawls, pressed winter herbs, and a strip of tarnished silver ribbon rest quietly inside the opened Stellmere keepsake chest where the Silverwing Guardian Locket lay hidden for decades.',
          actions: [{ label: 'Close the Chest Gently', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // 2. Hidden Family Ledger & Lore Notes on the weathered wooden table
    this.interactives.push({
      id: 'cellar_lore_ledger',
      x: 455,
      y: 525,
      radius: 92,
      label: 'Read Hidden Family Ledger & Notes',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Hidden Parlor Cellar • House Stellmere Steward\'s Ledger',
          portrait: hasSul ? 'sullivan' : 'path',
          speakerTone: hasSul ? 'sullivan' : 'path',
          body:
            'Beside a stub of hardened tallow lies a leather-bound household ledger interleaved with hastily penned family notes in faded sepia ink:\n\n' +
            '"17th of Autumn — House Stellmere Estate Ledger: Moved the silver keepsakes, star-charts, and winter grain tallies beneath the parlor boards before dusk. Riders in unmarked cloaks were seen watching the ridge road again today. Lord Stellmere insists we will not turn away frightened travelers or hedge-folk seeking shelter before frost, no matter what jealous whispers reach the southern courts.\n\n' +
            'If the iron gates are forced tonight, send the children down through the parlor hatch and bar the timber latch from below. May the winged wolf and the northern stars watch over House Stellmere until dawn."\n\n' +
            (hasSul
              ? (() => {
                  const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                  if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                  return firstStellmere
                    ? 'The ink ends in a sharp smudge. Brent murmurs softly, "House Stellmere..." and Sullivan looks up with a startled, tender gleam in his gaze: "I still catch my breath hearing that name spoken aloud—it has been silent for so long. Even to the very last page, they only thought of keeping everyone safe."'
                    : 'The ink ends in a sharp smudge. Sullivan traces the edge of the ledger with a quiet, sorrowful steadiness: "Even to the very last page, they only thought of keeping everyone safe."';
                })()
              : 'The ink ends in a sharp smudge—the final page never finished.'),
          actions: [{ label: 'Leave the Ledger in Peace', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    // 3. Dusty Wine Racks & Sealed Casks (atmospheric flavor)
    this.interactives.push({
      id: 'cellar_wine_racks',
      x: 465,
      y: 412,
      radius: 78,
      label: 'Inspect Dusty Wine Racks & Casks',
      onInteract: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Hidden Parlor Cellar • Cobwebbed Casks',
          portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
          speakerTone: 'neutral',
          body:
            'Rows of green-glass bottles and iron-hooped oak casks sleep beneath thick gray cobwebs, labeled in neat steward\'s script for winter solstice banquets that never came to pass.',
          actions: [{ label: 'Step Back', primary: true, onClick: () => this.closeDialogue() }],
        });
      },
    });

    return { x: 1030, y: 552 };
  }

  // ───────────────────────── ARRIVAL & GHOST SIBLING DIALOGUES ─────────────────────────
  private maybeTriggerFoyerArrivalDialogue(): void {
    const hasSul = gameStore.quest.sullivanJoined;
    const beatKey = hasSul ? 'manor_foyer_arrival_sullivan' : 'manor_foyer_arrival_duo';
    if (gameStore.seenStoryBeats.has(beatKey)) return;
    gameStore.seenStoryBeats.add(beatKey);
    void gameStore.saveNow();

    if (hasSul) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Sullivan • Ancestral Family Manor',
        portrait: 'sullivan',
        speakerTone: 'sullivan',
        body:
          'As the heavy oak doors swing inward, dust motes swirl through shafts of pale indigo twilight. Sullivan stops just across the threshold, his shoulders drawing taut in the stillness.\n\n' +
          '"...It is still standing," he murmurs, his voice carrying centuries of quiet ache. "This was my family\'s manor. Long ago, my parents were the high nobility who governed these northern reaches—until the night everything was taken from us. No one has lived within these walls since."\n\n' +
          'Path steps softly beside him: "We don\'t have to rush, Sullivan. Whenever you\'re ready, we\'ll walk through every room with you."\n\n' +
          'Brent nods firmly: "And look—each room is closed behind its own door. Let\'s take our time and explore carefully."',
        actions: [{ label: 'Explore the Manor', primary: true, onClick: () => this.closeDialogue() }],
      });
    } else {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent & Path • The Abandoned Manor',
        portrait: 'duo',
        speakerTone: 'path',
        body:
          'Cold, hushed air greets you as the heavy double doors creak open. Cobwebs drape the sweeping staircase and faded indigo-and-silver banners hang untouched along the oak paneling.\n\n' +
          'Path glances around in quiet wonder: "This was once a grand noble estate, Cutlass... yet it feels as though time stopped here generations ago. And strangely—I don\'t sense any hostile specters inside. Only lingering sorrow."\n\n' +
          'Brent lowers his rapier respectfully: "Let\'s check behind the doors and see whose home this was."',
        actions: [{ label: 'Explore the Manor', primary: true, onClick: () => this.closeDialogue() }],
      });
    }
  }

  private maybeTriggerSullivanRoomArrivalDialogue(): void {
    gameStore.seenStoryBeats.add('manor_entered_sullivan_room');
    const hasSul = gameStore.quest.sullivanJoined;
    const beatKey = hasSul ? 'manor_sullivan_room_arrival_sullivan' : 'manor_sullivan_room_arrival_duo';
    if (gameStore.seenStoryBeats.has(beatKey)) return;
    gameStore.seenStoryBeats.add(beatKey);
    void gameStore.saveNow();

    if (hasSul) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: "Sullivan • His Old Bedroom",
        portrait: 'sullivan',
        speakerTone: 'sullivan',
        body:
          'The crescent-and-star door opens onto a quiet bedchamber bathed in silver moonlight—deep indigo velvet curtains, a star-patterned rug, shelves of poetry, and a desk waiting beneath the arched window.\n\n' +
          'Sullivan exhales softly, his eyes shining in the twilight: "My old room... from when I was still human. Even the rug my mother had woven for my sixteenth winter is still here. Look—my keepsakes and journals are just as I left them."',
        actions: [{ label: 'Look Around Quietly', primary: true, onClick: () => this.closeDialogue() }],
      });
    } else {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent & Path • The Crescent-and-Star Chamber',
        portrait: 'duo',
        speakerTone: 'path',
        body:
          'Deep indigo curtains, star-and-crescent motifs, and bookshelves of astronomy fill this remarkably preserved bedroom.\n\n' +
          'Path murmurs softly: "Whoever lived in this room was the eldest child of this fallen noble house... Look at the keepsakes and the family portrait by the door."',
        actions: [{ label: 'Inspect the Room', primary: true, onClick: () => this.closeDialogue() }],
      });
    }
  }

  private openGhostSiblingDialogue(sibling: 'clara' | 'julian' | 'evelyn' | 'toby'): void {
    audioManager.playSfx('click');
    const hasSul = gameStore.quest.sullivanJoined;
    const dialogues: Record<typeof sibling, { speaker: string; body: string }> = {
      julian: {
        speaker: 'Julian • Whispering Echo of the Younger Brother',
        body: hasSul
          ? 'The pale translucent silhouette of a fourteen-year-old boy in a noble cloak turns toward Sullivan with a bright, bittersweet smile.\n\n' +
            '"...Sullivan? You came back! Did you bring your practice foil? I swear I\'ve finally fixed my left-shoulder guard—just like you showed me..."\n\n' +
            'Sullivan reaches out gently as silver starlight ripples through the air: "You always learned faster than you gave yourself credit for, Julian. Rest easy, little brother."\n\n' +
            'Julian smiles warmly and dissolves into soft drifting mist.'
          : 'A gentle, translucent figure of a teenage noble boy pauses on the stairs, practicing a careful parry in the empty air: "...Left shoulder up... just like you showed me..." Before you can answer, his silhouette softens into pale silver mist.',
      },
      clara: {
        speaker: 'Clara • Whispering Echo of the Younger Sister',
        body: hasSul
          ? 'The luminous apparition of a poised sixteen-year-old girl in an indigo gown folds her hands gracefully, her eyes lighting up with quiet warmth.\n\n' +
            '"Sullivan... You\'re not walking alone anymore. Look at your friends—they have kind eyes. Please don\'t keep carrying the winter all by yourself. Play my nocturne for them someday, won\'t you?"\n\n' +
            'Sullivan bows his head, smiling through quiet tears: "I promise, Clara. Every note."\n\n' +
            'With a soft chime like distant piano strings, Clara fades gently into starlight.'
          : 'A graceful, translucent teenage girl in a misty indigo gown hums three soft notes of a lullaby, glancing fondly toward the eastern hall: "...Wait for us... the song isn\'t finished yet..." She shimmers and fades away without a sound.',
      },
      evelyn: {
        speaker: 'Evelyn • Whispering Echo of the Younger Sister',
        body: hasSul
          ? 'A translucent twelve-year-old girl clutching a small storybook looks up at Sullivan with earnest, shining eyes.\n\n' +
            '"Sullivan! I kept your star-maps neat on the shelf—not a single page torn! Tell your friends about the crescent constellations, okay? They\'re prettier when someone listens."\n\n' +
            'Path smiles gently through misted eyes, and Sullivan whispers: "Thank you, Evelyn. I\'ll teach them every star in the northern sky."\n\n' +
            'Evelyn giggles softly as her echo drifts into pale silver motes.'
          : 'A quiet, translucent young girl hugging a storybook whispers near the shelves: "...He knows the name of every star above this roof..." As you step closer, she smiles shyly and vanishes like morning fog.',
      },
      toby: {
        speaker: 'Toby • Whispering Echo of the Youngest Brother',
        body: hasSul
          ? 'A tiny, luminous child clutching a carved wooden star stands in the center of the crescent-and-star rug, beaming up at Sullivan.\n\n' +
            '"Sulli! You found my wooden star! I waited on your rug so you wouldn\'t be scared of the dark... Are those your new friends? They look nice! Don\'t forget to smile, Sulli!"\n\n' +
            'Sullivan kneels beside the fading light, his voice steady and deeply tender: "I won\'t forget, Toby. Never again. Goodnight, little star."\n\n' +
            'Toby waves both small hands and melts into a warm flurry of silver sparkles.'
          : 'A tiny, translucent child holding a carved wooden star looks around the bedroom with a gentle smile: "...Waiting for Sulli to read the fox story..." With a soft twinkle of silver dust, the little apparition fades away.',
      },
    };

    const chosen = dialogues[sibling];
    gameEvents.emit('ui:show-dialogue', {
      speaker: chosen.speaker,
      portrait: `ghost_${sibling}`,
      speakerTone: 'sullivan',
      body: chosen.body,
      actions: [
        {
          label: 'Stand in Quiet Remembrance',
          primary: true,
          onClick: () => this.closeDialogue(),
        },
      ],
    } as DialoguePayload);
  }

  private closeDialogue(): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:close-dialogue');
  }

  // ───────────────────────── ROOM & OVERWORLD TRANSITIONS ─────────────────────────
  private transitionToRoom(
    nextRoom: ManorRoomId,
    spawnPos: { x: number; y: number },
    facing: 'left' | 'right' | 'up' | 'down'
  ): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.stayingInManor = true;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    audioManager.playDoorCreak();
    this.cameras.main.fadeOut(230, 12, 13, 24);
    this.time.delayedCall(245, () => {
      this.scene.restart({
        roomId: nextRoom,
        returnPos: this.returnPos,
        spawnPos,
        facing,
      });
    });
  }

  private exitToOverworld(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.stayingInManor = false;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    audioManager.setHauntedManorMode(false);
    audioManager.playDoorCreak();
    gameStore.playerPos = { x: Math.round(this.returnPos.x), y: Math.round(this.returnPos.y) };
    gameEvents.emit('ui:exterior-loading-start');
    this.cameras.main.fadeOut(240, 14, 15, 24);
    this.time.delayedCall(255, () => {
      audioManager.playBgm(gameStore.crimsonDuskActive ? 'crimson_dusk' : 'explore');
      this.scene.start('OverworldScene');
    });
  }

  // ───────────────────────── GEOMETRY & COLLISION ─────────────────────────
  private pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
    if (poly.length < 3) return true;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x;
      const yi = poly[i].y;
      const xj = poly[j].x;
      const yj = poly[j].y;
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  private isBlocked(x: number, y: number): boolean {
    if (!this.pointInPolygon(x, y, this.walkablePolygon)) return true;
    const pad = 12;
    for (const b of this.blockers) {
      if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) return true;
    }
    for (const poly of this.blockerPolygons) {
      if (
        this.pointInPolygon(x, y, poly) ||
        this.pointInPolygon(x + pad, y, poly) ||
        this.pointInPolygon(x - pad, y, poly) ||
        this.pointInPolygon(x, y + pad, poly) ||
        this.pointInPolygon(x, y - pad, poly)
      ) {
        return true;
      }
    }
    return false;
  }

  private findNearestSafeSpot(
    x: number,
    y: number,
    fallback: { x: number; y: number }
  ): { x: number; y: number } {
    for (let r = 18; r <= 240; r += 22) {
      for (let i = 0; i < 16; i++) {
        const ang = (i * Math.PI * 2) / 16;
        const cx = x + Math.cos(ang) * r;
        const cy = y + Math.sin(ang) * r;
        if (!this.isBlocked(cx, cy)) {
          return { x: cx, y: cy };
        }
      }
    }
    return { x: fallback.x, y: fallback.y };
  }

  private isGhostCurrentlyInteractable(interactiveId: string): boolean {
    const ghost = this.ghostSiblings.find((g) => g.interactive.id === interactiveId);
    if (!ghost) return true;
    return ghost.visibleAlpha >= 0.18;
  }

  private findTappedInteractive(tx: number, ty: number): ManorInteractive | null {
    for (const pt of this.interactives) {
      if (!this.isGhostCurrentlyInteractable(pt.id)) continue;
      if (Phaser.Math.Distance.Between(tx, ty, pt.x, pt.y - 24) <= pt.radius + 24) {
        return pt;
      }
    }
    return null;
  }

  // ───────────────────────── HERO ANIMATIONS ─────────────────────────
  private applyHeroFacing(
    sprite: Phaser.GameObjects.Sprite,
    character: 'brent' | 'path' | 'sullivan',
    facing: 'left' | 'right' | 'up' | 'down',
    moving: boolean,
    running = false
  ): void {
    const isSprinting = moving && running;
    const strideBounce = 0;
    const leanAngle = 0;

    if (gameStore.isLlewPartyActive()) {
      const bro = character === 'brent' ? 'pemberton' : character === 'path' ? 'orion' : 'hawke';
      const targetH = bro === 'orion' ? 136 : bro === 'pemberton' ? 130 : 114;
      const applyBroScale = () => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setOrigin(0.5, 1).setScale(targetH / Math.max(1, fh));
      };
      sprite.setAngle(0);
      sprite.clearTint();
      if (sprite.anims) sprite.anims.timeScale = 1.0;
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'left');
        if (moving) {
          const animKey = isSprinting ? `${bro}-run` : `${bro}-walk`;
          if (this.anims.exists(animKey)) {
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
            applyBroScale();
            return;
          }
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (this.textures.exists(bro) && sprite.texture.key !== bro) sprite.setTexture(bro);
        if (bro === 'hawke') sprite.setFlipX(facing === 'right');
        applyBroScale();
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = isSprinting ? 'run' : 'walk';
        const animKey = facing === 'up' ? `${bro}-${verb}-up` : `${bro}-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) sprite.play(animKey);
          applyBroScale();
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = facing === 'up' ? `${bro}_back` : `${bro}_front`;
      const resolved = this.textures.exists(idleKey) ? idleKey : bro;
      if (sprite.texture.key !== resolved) sprite.setTexture(resolved);
      applyBroScale();
      return;
    }

    if (character === 'brent') {
      const baseScale = 0.38;
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(facing, moving, isSprinting, feathered);
      const comp = getPartyAnimScaleComp(poseKey);
      sprite.setAngle(leanAngle);
      sprite.setFlipX(false);
      sprite.setScale(baseScale * comp * (1 + strideBounce * 0.03), baseScale * comp * (1 - strideBounce * 0.04));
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

    if (character === 'path') {
      const baseScale = 0.39;
      const scaleX = baseScale * 0.86;
      sprite.setAngle(leanAngle);
      if (facing === 'left' || facing === 'right') {
        if (moving) {
          const animKey =
            facing === 'left'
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
          const flip = facing === 'left' && animKey !== 'path-run-west' && animKey !== 'path-walk-west';
          const comp = getPartyAnimScaleComp(animKey);
          sprite.setFlipX(flip);
          sprite.setScale(scaleX * comp * (1 + strideBounce * 0.03), baseScale * comp * (1 - strideBounce * 0.04));
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
        } else {
          if (sprite.anims.isPlaying) sprite.anims.stop();
          const idleKey = facing === 'left' && this.textures.exists('path_stand_west') ? 'path_stand_west' : 'path_dunning';
          const flip = facing === 'left' && idleKey !== 'path_stand_west';
          const comp = getPartyAnimScaleComp(idleKey);
          sprite.setFlipX(flip);
          sprite.setScale(scaleX * comp * (1 + strideBounce * 0.03), baseScale * comp * (1 - strideBounce * 0.04));
          if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        }
      } else {
        sprite.setFlipX(false);
        if (moving) {
          const animKey =
            facing === 'up'
              ? isSprinting
                ? 'path-run-up'
                : 'path-walk-up'
              : isSprinting
                ? 'path-run-down'
                : 'path-walk-down';
          const comp = getPartyAnimScaleComp(animKey);
          sprite.setScale(scaleX * comp * (1 + strideBounce * 0.03), baseScale * comp * (1 - strideBounce * 0.04));
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
        } else {
          if (sprite.anims.isPlaying) sprite.anims.stop();
          const idleKey = facing === 'up' ? 'path_back' : 'path_front';
          const comp = getPartyAnimScaleComp(idleKey);
          sprite.setScale(scaleX * comp * (1 + strideBounce * 0.03), baseScale * comp * (1 - strideBounce * 0.04));
          if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        }
      }
      return;
    }

    // Sullivan
    const baseScale = 0.255;
    const veiled = gameStore.isSullivanForcedVeiled();
    sprite.setAngle(leanAngle);
    if (veiled) {
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsed * 3.8);
      const pulseScale = baseScale * (1 + pulse * 0.025);
      sprite.setTint(Phaser.Display.Color.GetColor(225 + Math.round(pulse * 30), 232 + Math.round(pulse * 23), 255));
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'left');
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
        const runKey = facing === 'up' ? 'companion3-empowered-run-up' : 'companion3-empowered-run-down';
        const walkKey = facing === 'up' ? 'sullivan-veiled-walk-up' : 'sullivan-veiled-walk-down';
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
          facing === 'up' && this.textures.exists('sullivan_veiled_back')
            ? 'sullivan_veiled_back'
            : facing === 'down' && this.textures.exists('sullivan_veiled_front')
              ? 'sullivan_veiled_front'
              : 'sullivan_veiled';
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      }
      return;
    }
    sprite.clearTint();
    if (sprite.anims) sprite.anims.timeScale = 1.0;
    if (facing === 'left' || facing === 'right') {
      sprite.setFlipX(facing === 'left');
      sprite.setScale(baseScale * (1 + strideBounce * 0.03), baseScale * (1 - strideBounce * 0.04));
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
    const vScale = facing === 'up' ? baseScale * 1.19 : baseScale;
    sprite.setScale(vScale * (1 + strideBounce * 0.03), vScale * (1 - strideBounce * 0.04));
    if (moving) {
      const animKey =
        facing === 'up'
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
      const idleKey = facing === 'up' ? 'sullivan_back' : 'sullivan_front';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    }
  }

  // ───────────────────────── UPDATE LOOP ─────────────────────────
  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // Gentle twilight glows
    for (const g of this.glows) {
      g.sprite.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 2.4 + g.phase) * 0.06);
    }

    // Floating dust motes
    for (const m of this.dustMotes) {
      const x = m.baseX + Math.sin(this.elapsed * 0.7 + m.phase) * 18 + m.vx * (this.elapsed % 12);
      const y = m.baseY + ((this.elapsed * m.vy) % 90);
      m.sprite.setPosition(x, y);
      m.sprite.setAlpha(m.baseAlpha * (0.55 + 0.45 * Math.sin(this.elapsed * 1.8 + m.phase)));
    }

    // Softly appearing & fading ghostly sibling apparitions (non-hostile!)
    for (const ghost of this.ghostSiblings) {
      const cyclePos = ((this.elapsed + ghost.phase * 2.2) % ghost.cycleDuration) / ghost.cycleDuration;
      // Smoothly appear (0..0.18), linger gently (0.18..0.68), softly fade away (0.68..0.86), vanish briefly (0.86..1.0)
      let vis = 0;
      if (cyclePos < 0.18) {
        vis = cyclePos / 0.18;
      } else if (cyclePos < 0.68) {
        vis = 1;
      } else if (cyclePos < 0.86) {
        vis = 1 - (cyclePos - 0.68) / 0.18;
      } else {
        vis = 0;
      }
      // Smoothstep easing for ethereal fade
      vis = vis * vis * (3 - 2 * vis);
      ghost.visibleAlpha = vis;

      const hoverY = Math.sin(this.elapsed * 2.1 + ghost.phase) * 6;
      const driftX = Math.cos(this.elapsed * 1.1 + ghost.phase) * 4;
      ghost.sprite.setPosition(ghost.baseX + driftX, ghost.baseY + hoverY);
      ghost.sprite.setAlpha(vis * 0.72);
      ghost.glow.setPosition(ghost.baseX + driftX, ghost.baseY - 46 + hoverY);
      ghost.glow.setAlpha(vis * 0.38);
      ghost.tag.setPosition(ghost.baseX + driftX, ghost.baseY - 118 + hoverY);
      ghost.tag.setAlpha(vis * 0.86);
    }

    if (this.dialogueOpen || this.transitioning) {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false);
      this.applyHeroFacing(this.companion, 'path', this.companionFacing, false);
      if (this.sullivanSprite) {
        this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false);
      }
      this.promptBanner.setVisible(false);
      return;
    }

    // Allow active Crimson Dusk countdown to continue while inside the manor
    if (gameStore.crimsonDuskActive) {
      const duskDt = Math.min(Math.max(delta / 1000, 0), 1.0);
      gameStore.tickActiveCrimsonDuskIndoors(duskDt);
    }

    // Keyboard movement (hold Shift to run)
    let vx = 0;
    let vy = 0;
    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld());
    const speed = isRunning ? 330 : 215;
    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
      if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
        if (this.roomId === 'foyer') {
          this.exitToOverworld();
        } else if (this.roomId === 'sullivan_room') {
          this.transitionToRoom('hallway', { x: 1015, y: 530 }, 'left');
        } else if (this.roomId === 'cellar') {
          this.transitionToRoom('parlor', { x: 595, y: 552 }, 'right');
        } else {
          this.transitionToRoom('foyer', { x: 688, y: 455 }, 'down');
        }
        return;
      }
    }

    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      const len = Math.hypot(vx, vy) || 1;
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 14 || (this.pendingInteract && dist <= this.pendingInteract.radius * 0.72)) {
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
        // Smooth diagonal wall sliding for isometric hallways (e.g. Upper Portrait Gallery)
        if (!movedThisFrame && stepDist > 0.1) {
          const baseAngle = Math.atan2(vy, vx);
          const slideAngles = [0.35, -0.35, 0.65, -0.65, 0.95, -0.95, 1.25, -1.25];
          for (const offset of slideAngles) {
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
        // Stop click-to-move cleanly if blocked by a wall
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
    if (moving && this.playingPiano) {
      this.playingPiano = false;
    }
    if (movedThisFrame && !this.playingPiano) {
      this.stepAudioTimer += dt;
      if (this.stepAudioTimer >= (isRunning ? 0.28 : 0.42)) {
        this.stepAudioTimer = 0;
        audioManager.playManorFloorboardStep();
      }
    } else {
      this.stepAudioTimer = Math.min(this.stepAudioTimer, 0.28);
    }
    if (this.playingPiano) {
      if (gameStore.isLlewPartyActive()) {
        if (this.player.anims.isPlaying) this.player.anims.stop();
        if (this.textures.exists('pemberton') && this.player.texture.key !== 'pemberton') {
          this.player.setTexture('pemberton');
        }
        const fh = this.player.frame?.realHeight || this.player.frame?.height || 512;
        this.player.setScale(128 / Math.max(1, fh));
        this.player.setFlipX(true);
        this.player.setAngle(Math.sin(this.elapsed * 3.2) * 2.2);
      } else {
        this.player.setFlipX(true);
        this.player.setScale(0.37, 0.37);
        this.player.setAngle(0);
        if (this.anims.exists('brent-piano') && this.player.anims.currentAnim?.key !== 'brent-piano') {
          this.player.play('brent-piano');
        }
      }
      this.pianoNoteTimer += dt;
      if (this.pianoNoteTimer >= 1.15) {
        this.pianoNoteTimer = 0;
        const noteChar = Math.random() < 0.5 ? '♪' : '♫';
        const nx = 345 + Phaser.Math.Between(-22, 22);
        const ny = 425 + Phaser.Math.Between(-8, 12);
        const note = this.add
          .text(nx, ny, noteChar, {
            fontFamily: 'Georgia, serif',
            fontSize: '20px',
            color: '#d8e4ff',
            stroke: '#16192d',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 0.5)
          .setAlpha(0.88)
          .setDepth(4300);
        this.tweens.add({
          targets: note,
          x: nx + Phaser.Math.Between(-18, 22),
          y: ny - 58,
          alpha: 0,
          duration: 1850,
          ease: 'Sine.easeOut',
          onComplete: () => note.destroy(),
        });
      }
    } else {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, moving, isRunning);
    }

    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);

    // Path follows smoothly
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
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, compMoving, isRunning);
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

    // Sullivan follows if joined
    if (this.sullivanSprite && this.sullivanShadow) {
      const sulTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 20)] ?? {
        x: this.companion.x + 78,
        y: this.companion.y + 18,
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
      this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, sulMoving, isRunning);
      this.sullivanSprite.setDepth(this.sullivanSprite.y);
      this.sullivanShadow
        .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
        .setDepth(this.sullivanSprite.y - 1);
    }

    // Nearest interactive prompt, in-world highlight ring/badge & E/Space trigger
    let nearest: ManorInteractive | null = null;
    let bestD = Infinity;
    for (const pt of this.interactives) {
      if (!this.isGhostCurrentlyInteractable(pt.id)) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y);
      if (d <= pt.radius && d < bestD) {
        bestD = d;
        nearest = pt;
      }
    }

    if (nearest) {
      const pulse = 1 + 0.12 * Math.sin(this.elapsed * 5.2);
      this.interactHighlightRing
        .setPosition(nearest.x, nearest.y - 6)
        .setScale(pulse, pulse * 0.56)
        .setVisible(true);
      this.interactHighlightTag
        .setText(`[E] ${nearest.label}`)
        .setPosition(nearest.x, nearest.y - 36 - Math.sin(this.elapsed * 4.5) * 3)
        .setVisible(true);
      this.promptBanner.setText(`[E / Space] ${nearest.label}`).setVisible(true);
      if (
        this.keys &&
        (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE))
      ) {
        nearest.onInteract();
      }
    } else {
      this.interactHighlightRing.setVisible(false);
      this.interactHighlightTag.setVisible(false);
      this.promptBanner.setVisible(false);
    }
  }
}
