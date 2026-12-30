import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import type { BranwenHomeRoomId, DialoguePayload, FacingDirection } from '../types';

const VIEW_W = 1376;
const VIEW_H = 768;
const LANE_Y = [555, 618, 680];

export type HorseRaceDifficulty = 'easy' | 'medium' | 'hard';

interface RaceDifficultySpec {
  label: string;
  raceDistance: number;
  sisterBaseSpeed: number;
  sisterSpurtAmp: number;
  rubberBandMin: number;
  rubberBandMax: number;
  rubberBandGain: number;
  sisterDodgeChance: number;
  sisterJumpChance: number;
  sisterLaneCooldown: number;
  doubleHurdleChance: number;
  hurdleMinSpacing: number;
  hurdleMaxSpacing: number;
  rewardCoin: number;
}

const DIFFICULTY_SPECS: Record<HorseRaceDifficulty, RaceDifficultySpec> = {
  easy: {
    label: 'Easy',
    raceDistance: 8400,
    sisterBaseSpeed: 306,
    sisterSpurtAmp: 20,
    rubberBandMin: -22,
    rubberBandMax: 30,
    rubberBandGain: 0.16,
    sisterDodgeChance: 48,
    sisterJumpChance: 55,
    sisterLaneCooldown: 1.15,
    doubleHurdleChance: 28,
    hurdleMinSpacing: 390,
    hurdleMaxSpacing: 510,
    rewardCoin: 25,
  },
  medium: {
    label: 'Medium',
    raceDistance: 10800,
    sisterBaseSpeed: 336,
    sisterSpurtAmp: 26,
    rubberBandMin: -16,
    rubberBandMax: 46,
    rubberBandGain: 0.22,
    sisterDodgeChance: 64,
    sisterJumpChance: 78,
    sisterLaneCooldown: 0.82,
    doubleHurdleChance: 42,
    hurdleMinSpacing: 340,
    hurdleMaxSpacing: 460,
    rewardCoin: 35,
  },
  hard: {
    label: 'Hard',
    raceDistance: 13800,
    sisterBaseSpeed: 362,
    sisterSpurtAmp: 32,
    rubberBandMin: -10,
    rubberBandMax: 60,
    rubberBandGain: 0.28,
    sisterDodgeChance: 82,
    sisterJumpChance: 96,
    sisterLaneCooldown: 0.55,
    doubleHurdleChance: 58,
    hurdleMinSpacing: 300,
    hurdleMaxSpacing: 410,
    rewardCoin: 55,
  },
};

interface RaceObstacle {
  id: number;
  kind: 'hurdle' | 'clover';
  lane: number;
  worldX: number;
  sprite: Phaser.GameObjects.GameObject;
  shadow?: Phaser.GameObjects.Image;
  resolvedPlayer: boolean;
  resolvedSister: boolean;
}

interface DustPuff {
  gfx: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface HorseRaceInitData {
  returnRoom?: BranwenHomeRoomId;
  returnPos?: { x: number; y: number };
  spawnPos?: { x: number; y: number };
  facing?: FacingDirection;
  difficulty?: HorseRaceDifficulty;
  freePlay?: boolean;
}

export class HorseRaceScene extends Phaser.Scene {
  private returnRoom: BranwenHomeRoomId = 'exterior_grounds';
  private returnPos = { x: 16800, y: 2060 };
  private returnSpawnPos = { x: 1090, y: 525 };
  private returnFacing: FacingDirection = 'down';
  private difficulty: HorseRaceDifficulty = 'medium';
  private freePlay = false;
  private raceSpec: RaceDifficultySpec = DIFFICULTY_SPECS.medium;

  private trackTile!: Phaser.GameObjects.TileSprite;
  private finishGateContainer!: Phaser.GameObjects.Container;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerHorse!: Phaser.GameObjects.Sprite;
  private playerRider!: Phaser.GameObjects.Sprite;

  private sisterShadow!: Phaser.GameObjects.Image;
  private sisterHorse!: Phaser.GameObjects.Sprite;
  private sisterRider!: Phaser.GameObjects.Sprite;

  private obstacles: RaceObstacle[] = [];
  private dustPuffs: DustPuff[] = [];
  private nextObstacleId = 1;

  // Race state
  private phase: 'countdown' | 'racing' | 'finished' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private elapsed = 0;
  private raceClock = 0;

  // Player kinematics
  private playerDist = 0;
  private playerSpeed = 0;
  private playerLane = 1;
  private playerY = LANE_Y[1];
  private playerJumpZ = 0;
  private playerJumpVel = 0;
  private playerStamina = 100;
  private playerStumbleTimer = 0;
  private playerBoostTimer = 0;
  private playerHoofTimer = 0;

  // Sister rival kinematics
  private sisterDist = 0;
  private sisterSpeed = 0;
  private sisterLane = 0;
  private sisterY = LANE_Y[0];
  private sisterJumpZ = 0;
  private sisterJumpVel = 0;
  private sisterStumbleTimer = 0;
  private sisterLaneCooldown = 0;
  private sisterSpurtPhase = 0;

  // Input
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys?: {
    W: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    SHIFT: Phaser.Input.Keyboard.Key;
  };
  private touchSpurHeld = false;
  private gpUpWas = false;
  private gpDownWas = false;
  private gpJumpWas = false;

  // HUD
  private hudContainer!: Phaser.GameObjects.Container;
  private progressBarBg!: Phaser.GameObjects.Rectangle;
  private playerMarker!: Phaser.GameObjects.Arc;
  private sisterMarker!: Phaser.GameObjects.Arc;
  private distText!: Phaser.GameObjects.Text;
  private positionBadge!: Phaser.GameObjects.Text;
  private staminaFill!: Phaser.GameObjects.Rectangle;
  private staminaLabel!: Phaser.GameObjects.Text;
  private countdownText!: Phaser.GameObjects.Text;
  private calloutText!: Phaser.GameObjects.Text;
  private calloutTimer = 0;
  private controlsHintText!: Phaser.GameObjects.Text;
  private touchControlsContainer!: Phaser.GameObjects.Container;
  private resizeHandler: (() => void) | null = null;
  private transitioning = false;

  constructor() {
    super({ key: 'HorseRaceScene' });
  }

  public init(data?: HorseRaceInitData): void {
    this.returnRoom = data?.returnRoom ?? 'exterior_grounds';
    this.returnPos = data?.returnPos ?? { x: 16800, y: 2060 };
    this.returnSpawnPos = data?.spawnPos ?? { x: 1090, y: 525 };
    this.returnFacing = data?.facing ?? 'down';
    this.difficulty = data?.difficulty ?? 'medium';
    this.freePlay = Boolean(data?.freePlay);
    this.raceSpec = DIFFICULTY_SPECS[this.difficulty];

    this.phase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.elapsed = 0;
    this.raceClock = 0;
    this.transitioning = false;

    this.playerDist = 0;
    this.playerSpeed = 0;
    this.playerLane = 1;
    this.playerY = LANE_Y[1];
    this.playerJumpZ = 0;
    this.playerJumpVel = 0;
    this.playerStamina = 100;
    this.playerStumbleTimer = 0;
    this.playerBoostTimer = 0;
    this.playerHoofTimer = 0;

    this.sisterDist = 0;
    this.sisterSpeed = 0;
    this.sisterLane = 0;
    this.sisterY = LANE_Y[0];
    this.sisterJumpZ = 0;
    this.sisterJumpVel = 0;
    this.sisterStumbleTimer = 0;
    this.sisterLaneCooldown = 0;
    this.sisterSpurtPhase = Phaser.Math.FloatBetween(0, Math.PI * 2);

    this.obstacles = [];
    this.dustPuffs = [];
    this.nextObstacleId = 1;
    this.touchSpurHeld = false;
    this.calloutTimer = 0;
  }
  public preload(): void {
    ensureSceneAssets(this, ['HorseRaceScene'], 'Loading Estate Meadow Derby...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'HorseRaceScene';
    gameEvents.emit('screen:change', 'playing');
    gameEvents.emit('ui:tavern-brawl-active', true);
    this.events.once('shutdown', () => {
      gameEvents.emit('ui:tavern-brawl-active', false);
    });
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('horse_race');

    this.cameras.main.setBackgroundColor('#8ec1d6');
    this.cameras.main.setBounds(0, 0, VIEW_W, VIEW_H);

    // Seamless horizontally scrolling watercolor racecourse background
    this.trackTile = this.add
      .tileSprite(VIEW_W * 0.5, VIEW_H * 0.5, VIEW_W, VIEW_H, 'horse_race_track')
      .setTileScale(VIEW_W / 2048, VIEW_H / 1024)
      .setDepth(-100);

    // Subtle hand-painted lane guide grooves on the dirt bridleway
    const laneGraphics = this.add.graphics().setDepth(-80);
    laneGraphics.lineStyle(2, 0x8b6b42, 0.22);
    for (const ly of [586, 649]) {
      for (let x = 24; x < VIEW_W; x += 54) {
        laneGraphics.lineBetween(x, ly, x + 28, ly);
      }
    }

    // Checkered wooden finish gate (moves into view near the finish line)
    this.finishGateContainer = this.buildFinishGate();
    this.finishGateContainer.setPosition(VIEW_W + 400, 445).setDepth(900).setVisible(false);

    // Pre-populate fair course hurdles and golden clover boost pads
    this.populateCourse();

    // Sister rival: golden palomino horse + seated animated sister rider scaled snugly into the saddle
    const sisterX = 290;
    this.sisterShadow = this.add
      .image(sisterX, this.sisterY - 2, 'ground_shadow')
      .setScale(1.42, 0.85)
      .setDepth(this.sisterY - 2);
    this.sisterHorse = this.add
      .sprite(sisterX, this.sisterY, 'wild_horse_palomino')
      .setOrigin(0.5, 0.94)
      .setScale(0.45)
      .setDepth(this.sisterY);
    this.sisterRider = this.add
      .sprite(sisterX - 4, this.sisterY - 26, 'sister_mounted_side')
      .setOrigin(0.5, 0.96)
      .setScale(0.19)
      .setDepth(this.sisterY + 1);

    // Player: chestnut horse + Brent (B Story) OR Cinder (smoky-black courser) + Hawke (L Story)
    const isLlewRace = gameStore.isLlewPartyActive();
    const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
    const playerX = 290;
    this.playerShadow = this.add
      .image(playerX, this.playerY - 2, 'ground_shadow')
      .setScale(1.64, 0.96)
      .setDepth(this.playerY - 2);
    const cinderIdleTex = this.textures.exists('cinder_tack_courser') ? 'cinder_tack_courser' : 'wild_horse_black';
    this.playerHorse = this.add
      .sprite(playerX, this.playerY, isLlewRace ? cinderIdleTex : 'wild_horse_chestnut')
      .setOrigin(0.5, 0.94)
      .setScale(isLlewRace ? (cinderIdleTex === 'cinder_tack_courser' ? 0.28 : 0.45) : 0.55)
      .setDepth(this.playerY);
    const hawkeMountTex =
      hawkeTravel && this.textures.exists('hawke_travel_mounted_side')
        ? 'hawke_travel_mounted_side'
        : this.textures.exists('hawke_mounted_side')
          ? 'hawke_mounted_side'
          : 'brent_mounted_side';
    this.playerRider = this.add
      .sprite(playerX - 4, this.playerY - (isLlewRace ? 25 : 24), isLlewRace ? hawkeMountTex : 'brent_mounted_side')
      .setOrigin(0.5, isLlewRace ? 1.02 : 0.99)
      .setDepth(this.playerY + 1);
    if (isLlewRace) {
      const fh = this.playerRider.frame?.realHeight || this.playerRider.frame?.height || 256;
      this.playerRider.setScale(112 / Math.max(1, fh));
    } else {
      this.playerRider.setScale(0.35);
    }

    this.buildHud();
    this.buildTouchControls();

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        SHIFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
      };
    }

    // Swipe up/down on canvas for intuitive lane changes on touch devices
    let dragStartY = 0;
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      audioManager.unlock();
      dragStartY = p.y;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.phase !== 'racing') return;
      const dy = p.y - dragStartY;
      if (Math.abs(dy) > 36) {
        this.shiftPlayerLane(dy < 0 ? -1 : 1);
      }
    });

    this.updateCameraLayout();
    this.resizeHandler = () => this.updateCameraLayout();
    this.scale.on('resize', this.resizeHandler);

    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(320, 18, 16, 12);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();
  }

  private buildFinishGate(): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    if (this.textures.exists('race_finish_arch')) {
      const arch = this.add.image(0, 245, 'race_finish_arch').setOrigin(0.5, 1).setScale(0.92);
      c.add(arch);
      return c;
    }
    const leftPost = this.add.rectangle(0, 0, 16, 260, 0x6f4d2c).setStrokeStyle(2, 0x352212);
    const banner = this.add.rectangle(0, -108, 130, 34, 0xf6e8c8).setStrokeStyle(2.5, 0x7c4f24);
    const label = this.add
      .text(0, -108, 'FINISH', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '20px',
        color: '#6b261b',
        stroke: '#fff7e4',
        strokeThickness: 2,
      })
      .setOrigin(0.5);
    const ribbonL = this.add.triangle(-68, -108, 0, -14, 0, 14, -18, 0, 0xc94232);
    const ribbonR = this.add.triangle(68, -108, 0, -14, 0, 14, 18, 0, 0x2e7d6f);
    c.add([leftPost, banner, ribbonL, ribbonR, label]);
    return c;
  }

  private populateCourse(): void {
    // Generate well-spaced hurdles & meadow clover boosts from 520m to raceDistance - 260m
    const raceDistance = this.raceSpec.raceDistance;
    let dist = 540;
    let prevBlocked = -1;
    while (dist < raceDistance - 260) {
      const hurdleLane = Phaser.Math.Between(0, 2);
      this.spawnObstacle('hurdle', hurdleLane, dist);

      // Sometimes place a second hurdle in another lane (always leaving at least 1 clear lane)
      if (dist > 1100 && Phaser.Math.Between(0, 100) < this.raceSpec.doubleHurdleChance) {
        const secondChoices = [0, 1, 2].filter((l) => l !== hurdleLane && l !== prevBlocked);
        if (secondChoices.length > 0) {
          const secondLane = secondChoices[Phaser.Math.Between(0, secondChoices.length - 1)];
          this.spawnObstacle('hurdle', secondLane, dist + Phaser.Math.Between(0, 25));
        }
      }

      // Place a golden clover boost pad in an open lane periodically
      if (Phaser.Math.Between(0, 100) < 58) {
        const openLanes = [0, 1, 2].filter((l) => l !== hurdleLane);
        const cloverLane = openLanes[Phaser.Math.Between(0, openLanes.length - 1)];
        this.spawnObstacle('clover', cloverLane, dist + Phaser.Math.Between(125, 195));
      }

      prevBlocked = hurdleLane;
      dist += Phaser.Math.Between(this.raceSpec.hurdleMinSpacing, this.raceSpec.hurdleMaxSpacing);
    }
  }

  private spawnObstacle(kind: 'hurdle' | 'clover', lane: number, worldX: number): void {
    const y = LANE_Y[lane];
    if (kind === 'hurdle') {
      const shadow = this.add
        .image(-500, y + 6, 'ground_shadow')
        .setScale(1.15, 0.55)
        .setDepth(y - 5)
        .setVisible(false);
      const sprite = this.add
        .image(-500, y + 10, 'race_hurdle')
        .setOrigin(0.5, 0.92)
        .setScale(0.34)
        .setDepth(y - 1)
        .setVisible(false);
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind,
        lane,
        worldX,
        sprite,
        shadow,
        resolvedPlayer: false,
        resolvedSister: false,
      });
    } else {
      const container = this.add.container(-500, y - 8).setDepth(y - 2).setVisible(false);
      const outer = this.add.circle(0, 0, 24, 0xffe478, 0.28).setStrokeStyle(2.5, 0xf2c249, 0.95);
      const inner = this.add.circle(0, 0, 12, 0x62c370, 0.92).setStrokeStyle(1.5, 0x265c32, 0.9);
      const star = this.add
        .text(0, 0, '✦', { fontFamily: 'Georgia, serif', fontSize: '15px', color: '#fff8d6' })
        .setOrigin(0.5);
      container.add([outer, inner, star]);
      this.obstacles.push({
        id: this.nextObstacleId++,
        kind,
        lane,
        worldX,
        sprite: container,
        resolvedPlayer: false,
        resolvedSister: false,
      });
    }
  }

  private buildHud(): void {
    this.hudContainer = this.add.container(0, 0).setDepth(4200);

    // Top-center storybook parchment progress plaque
    const topPanel = this.add
      .rectangle(0, 38, 520, 62, 0x261b11, 0.86)
      .setStrokeStyle(2, 0xdfb972, 0.78);
    const titleText = this.add
      .text(0, 19, `Estate Meadow Derby — ${this.raceSpec.label} Course`, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '16px',
        color: '#fff4d6',
        stroke: '#120c08',
        strokeThickness: 2,
      })
      .setOrigin(0.5);

    this.progressBarBg = this.add
      .rectangle(0, 46, 360, 12, 0x4b3824, 0.95)
      .setStrokeStyle(1.5, 0xcfa45a, 0.85);
    this.sisterMarker = this.add.circle(-180, 46, 7.5, 0xe89b3c, 1).setStrokeStyle(2, 0xfff4d8);
    this.playerMarker = this.add.circle(-180, 46, 8.5, 0xc93b32, 1).setStrokeStyle(2, 0xfff8e4);
    this.distText = this.add
      .text(218, 46, `${this.raceSpec.raceDistance}m`, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '14px',
        color: '#f5e4c2',
      })
      .setOrigin(0.5);

    // Position badge & Stamina gauge (top-right, clear of top-left host menu)
    const rightPanel = this.add
      .rectangle(0, 0, 210, 62, 0x261b11, 0.86)
      .setStrokeStyle(2, 0xdfb972, 0.78);
    this.positionBadge = this.add
      .text(-86, -12, '1st Place', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '17px',
        color: '#ffe08a',
        stroke: '#120c08',
        strokeThickness: 2,
      })
      .setOrigin(0, 0.5);
    this.staminaLabel = this.add
      .text(-86, 12, 'STAMINA', {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '11px',
        color: '#e5d1ac',
      })
      .setOrigin(0, 0.5);
    const staminaBg = this.add
      .rectangle(30, 12, 114, 12, 0x3b2a1a, 1)
      .setStrokeStyle(1.5, 0xc89d54, 0.85);
    this.staminaFill = this.add.rectangle(-26, 12, 110, 8, 0x73c96e, 1).setOrigin(0, 0.5);
    const rightGroup = this.add.container(0, 0, [rightPanel, this.positionBadge, this.staminaLabel, staminaBg, this.staminaFill]);
    rightGroup.setName('rightHud');

    this.countdownText = this.add
      .text(0, 0, '3', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '76px',
        color: '#fff6da',
        stroke: '#3a2210',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.calloutText = this.add
      .text(0, 0, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '26px',
        color: '#ffe58c',
        stroke: '#26170b',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setVisible(false);

    const isCoarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
    const hintStr = isCoarse
      ? 'Tap ▲/▼ or Swipe for Lanes  •  Tap JUMP over Hurdles  •  Hold SPUR to Sprint'
      : '[W/S or ↑/↓] Switch Lanes  •  [SPACE] Jump Hurdles  •  [SHIFT / D] Spur Mount';
    this.controlsHintText = this.add
      .text(0, 0, hintStr, {
        fontFamily: 'Spectral, Georgia, serif',
        fontSize: '14px',
        color: '#fff4dc',
        backgroundColor: 'rgba(28, 20, 13, 0.82)',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5);

    const topGroup = this.add.container(0, 0, [
      topPanel,
      titleText,
      this.progressBarBg,
      this.sisterMarker,
      this.playerMarker,
      this.distText,
    ]);
    topGroup.setName('topHud');

    this.hudContainer.add([topGroup, rightGroup, this.countdownText, this.calloutText, this.controlsHintText]);
    this.hudContainer.setScrollFactor(0, 0, true);
  }

  private buildTouchControls(): void {
    this.touchControlsContainer = this.add.container(0, 0).setDepth(4250);

    const makeBtn = (
      name: string,
      label: string,
      w: number,
      h: number,
      onDown: () => void,
      onUp?: () => void
    ) => {
      const bg = this.add
        .rectangle(0, 0, w, h, 0x2b1e12, 0.84)
        .setStrokeStyle(2, 0xdfb972, 0.9)
        .setInteractive({ useHandCursor: true })
        .setScrollFactor(0);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '16px',
          color: '#fff4da',
          stroke: '#160f08',
          strokeThickness: 2,
        })
        .setOrigin(0.5)
        .setScrollFactor(0);
      bg.on('pointerdown', (p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev?.stopPropagation?.();
        audioManager.unlock();
        bg.setFillStyle(0x4b341d, 0.95);
        onDown();
      });
      const release = () => {
        bg.setFillStyle(0x2b1e12, 0.84);
        onUp?.();
      };
      bg.on('pointerup', release);
      bg.on('pointerout', release);
      const c = this.add.container(0, 0, [bg, txt]);
      c.setName(name);
      return c;
    };

    const upBtn = makeBtn('btnUp', '▲ UP', 76, 48, () => this.shiftPlayerLane(-1));
    const downBtn = makeBtn('btnDown', '▼ DOWN', 76, 48, () => this.shiftPlayerLane(1));
    const jumpBtn = makeBtn('btnJump', 'JUMP', 92, 52, () => this.triggerPlayerJump());
    const spurBtn = makeBtn(
      'btnSpur',
      'SPUR',
      92,
      52,
      () => {
        this.touchSpurHeld = true;
      },
      () => {
        this.touchSpurHeld = false;
      }
    );

    this.touchControlsContainer.add([upBtn, downBtn, jumpBtn, spurBtn]);
    this.touchControlsContainer.setScrollFactor(0, 0, true);
  }

  private updateCameraLayout(): void {
    const cam = this.cameras.main;
    if (!cam) return;
    const vw = this.scale.width || 1280;
    const vh = this.scale.height || 720;
    const zoom = Math.max(vw / VIEW_W, vh / VIEW_H);
    cam.setZoom(zoom);
    cam.centerOn(VIEW_W * 0.5, VIEW_H * 0.5);

    const topGroup = this.hudContainer.getByName('topHud') as Phaser.GameObjects.Container | null;
    if (topGroup) {
      topGroup.setPosition(vw * 0.5, 4);
      topGroup.setScale(vw < 720 ? 0.78 : 1);
    }
    const rightGroup = this.hudContainer.getByName('rightHud') as Phaser.GameObjects.Container | null;
    if (rightGroup) {
      rightGroup.setPosition(vw * 0.5, vw < 720 ? 90 : 106);
      rightGroup.setScale(vw < 720 ? 0.82 : 0.94);
    }
    this.countdownText.setPosition(vw * 0.5, vh * 0.44);
    this.calloutText.setPosition(vw * 0.5, vh * 0.3);
    this.controlsHintText.setPosition(vw * 0.5, vh - 58);

    const btnUp = this.touchControlsContainer.getByName('btnUp') as Phaser.GameObjects.Container | null;
    const btnDown = this.touchControlsContainer.getByName('btnDown') as Phaser.GameObjects.Container | null;
    const btnJump = this.touchControlsContainer.getByName('btnJump') as Phaser.GameObjects.Container | null;
    const btnSpur = this.touchControlsContainer.getByName('btnSpur') as Phaser.GameObjects.Container | null;
    const padY = vh - 86;
    btnUp?.setPosition(56, padY - 56);
    btnDown?.setPosition(56, padY);
    btnJump?.setPosition(vw - 166, padY);
    btnSpur?.setPosition(vw - 62, padY);
  }

  private shiftPlayerLane(delta: -1 | 1): void {
    if (this.phase !== 'racing') return;
    const next = Phaser.Math.Clamp(this.playerLane + delta, 0, LANE_Y.length - 1);
    if (next !== this.playerLane) {
      this.playerLane = next;
      audioManager.playSfx('click');
    }
  }

  private triggerPlayerJump(): void {
    if (this.phase !== 'racing') return;
    if (this.playerJumpZ > 1) return;
    this.playerJumpVel = 445;
    audioManager.playSfx('click');
    const jumpAnim = gameStore.isLlewPartyActive() ? 'wild-horse-black-jump' : 'wild-horse-chestnut-jump';
    if (this.anims.exists(jumpAnim)) {
      this.playerHorse.play(jumpAnim);
    }
    this.spawnDustBurst(this.playerHorse.x - 18, this.playerY + 4, 5);
  }

  private showCallout(msg: string, color = '#ffe58c'): void {
    this.calloutText.setText(msg).setColor(color).setVisible(true).setAlpha(1).setScale(1.1);
    this.calloutTimer = 1.1;
    this.tweens.add({ targets: this.calloutText, scale: 1, duration: 180, ease: 'Back.easeOut' });
  }

  private spawnDustBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const arc = this.add
        .circle(
          x + Phaser.Math.FloatBetween(-12, 8),
          y + Phaser.Math.FloatBetween(-5, 6),
          Phaser.Math.FloatBetween(4, 9),
          0xe5cf9d,
          0.55
        )
        .setDepth(y + 2);
      this.dustPuffs.push({
        gfx: arc,
        vx: Phaser.Math.FloatBetween(-190, -90),
        vy: Phaser.Math.FloatBetween(-45, -10),
        life: 0,
        maxLife: Phaser.Math.FloatBetween(0.28, 0.48),
      });
    }
  }

  private startGallopAnims(): void {
    const isLlewRace = gameStore.isLlewPartyActive();
    const runAnim = isLlewRace
      ? this.anims.exists('cinder-courser-run') ? 'cinder-courser-run' : 'wild-horse-black-run'
      : 'wild-horse-chestnut-run';
    if (this.anims.exists(runAnim)) {
      this.playerHorse.play(runAnim);
      if (isLlewRace) {
        this.playerHorse.setScale(runAnim === 'cinder-courser-run' ? 0.46 : 0.45);
      }
    }
    if (this.anims.exists('wild-horse-palomino-run')) {
      this.sisterHorse.play('wild-horse-palomino-run');
    }
    // Keep Finch in her proper seated riding pose (animated via subtle saddle stride bob & forward lean)
    if (this.sisterRider.anims.isPlaying) this.sisterRider.anims.stop();
    this.sisterRider.setTexture('sister_mounted_side').setOrigin(0.5, 0.96).setScale(0.19);
  }

  private stopGallopAnims(): void {
    const isLlewRace = gameStore.isLlewPartyActive();
    if (this.playerHorse.anims.isPlaying) this.playerHorse.anims.stop();
    const cinderIdleTex = this.textures.exists('cinder_tack_courser') ? 'cinder_tack_courser' : 'wild_horse_black';
    this.playerHorse.setTexture(isLlewRace ? cinderIdleTex : 'wild_horse_chestnut');
    if (isLlewRace) {
      this.playerHorse.setScale(cinderIdleTex === 'cinder_tack_courser' ? 0.28 : 0.45);
    }
    if (this.sisterHorse.anims.isPlaying) this.sisterHorse.anims.stop();
    this.sisterHorse.setTexture('wild_horse_palomino');
    if (this.sisterRider.anims.isPlaying) this.sisterRider.anims.stop();
    // Consistent saddle-matched height when returning to static seated pose
    this.sisterRider.setTexture('sister_mounted_side').setOrigin(0.5, 0.96).setScale(0.19).setAngle(0);
    this.playerRider.setAngle(0);
  }

  private finishRace(playerWon: boolean): void {
    if (this.phase === 'finished') return;
    this.phase = 'finished';
    this.countdownText.setVisible(false);

    // Smoothly coast both horses past the finish arch so neither stands in front of the left side of the sign
    const targetArchX = Math.min(this.finishGateContainer.x, 360);
    if (this.finishGateContainer.visible && this.finishGateContainer.x > targetArchX) {
      this.tweens.add({
        targets: this.finishGateContainer,
        x: targetArchX,
        duration: 340,
        ease: 'Cubic.easeOut',
      });
    }
    const winnerStopX = Math.min(VIEW_W - 220, targetArchX + 275);
    const runnerUpStopX = Math.min(VIEW_W - 295, targetArchX + 205);
    const playerStopX = playerWon ? winnerStopX : runnerUpStopX;
    const sisterStopX = playerWon ? runnerUpStopX : winnerStopX;

    this.tweens.add({
      targets: [this.playerHorse, this.playerShadow],
      x: playerStopX,
      duration: 360,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: this.playerRider,
      x: playerStopX - 4,
      duration: 360,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: [this.sisterHorse, this.sisterShadow],
      x: sisterStopX,
      duration: 360,
      ease: 'Cubic.easeOut',
    });
    this.tweens.add({
      targets: this.sisterRider,
      x: sisterStopX - 4,
      duration: 360,
      ease: 'Cubic.easeOut',
    });
    this.time.delayedCall(360, () => {
      this.stopGallopAnims();
    });

    if (playerWon) {
      audioManager.playSfx('heal');
    } else {
      audioManager.playSfx('click');
    }

    const isLlewRace = !this.freePlay && gameStore.isLlewPartyActive();
    const timeStr = this.raceClock.toFixed(1);
    const firstWin = !this.freePlay && playerWon && !gameStore.discoveredSites.has(isLlewRace ? 'llew_horse_race_won' : 'home_horse_race_won');
    const winCoin = this.raceSpec.rewardCoin;
    let llewRepeatGadgetLabel = '';
    if (playerWon && !this.freePlay) {
      if (isLlewRace) {
        if (firstWin) {
          gameStore.discoveredSites.add('llew_horse_race_won');
          gameStore.grantEquipment('finch_crafted_gear_charm');
          gameStore.battleGadgets.gadget_flash_bomb = (gameStore.battleGadgets.gadget_flash_bomb ?? 0) + 1;
          gameStore.battleGadgets.gadget_mend_capsule = (gameStore.battleGadgets.gadget_mend_capsule ?? 0) + 1;
          gameStore.honeyedOatTreats += 2;
          gameStore.stats.coin += Math.max(40, winCoin);
        } else {
          const gadgetPool: Array<{ key: keyof typeof gameStore.battleGadgets; name: string }> = [
            { key: 'gadget_flash_bomb', name: 'Flash Bomb' },
            { key: 'gadget_mend_capsule', name: 'Mend Capsule' },
            { key: 'gadget_arc_snare', name: 'Arc Snare' },
            { key: 'gadget_smoke_canister', name: 'Smoke Canister' },
          ];
          const picked = gadgetPool[Math.floor(Math.random() * gadgetPool.length)];
          gameStore.battleGadgets[picked.key] = (gameStore.battleGadgets[picked.key] ?? 0) + 2;
          llewRepeatGadgetLabel = `+2 ${picked.name}s`;
          gameStore.honeyedOatTreats += 2;
          gameStore.stats.coin += winCoin;
        }
      } else {
        gameStore.horseRaceWins += 1;
        if (firstWin) {
          gameStore.discoveredSites.add('home_horse_race_won');
          gameStore.grantEquipment('brass_clockwork_spur');
          gameStore.stats.coin += Math.max(40, winCoin);
        } else {
          gameStore.stats.coin += winCoin;
          gameStore.honeyedOatTreats += 2;
        }
      }
      void gameStore.saveNow();
      gameStore.emitHudUpdate();
    }

    const wins = gameStore.horseRaceWins;
    const prizeLine = this.freePlay
      ? '\n\n✦ Free Mode — Just for fun! No coin or prizes awarded.'
      : isLlewRace
      ? firstWin
        ? `\n\n✦ Finch's Special Workshop Prize: Obtained "Finch's Brass-Gear Riding Charm" (+4 ATK, +4 DEF, +7 SPD, +15% Resolve), +1 Flash Bomb, +1 Mend Capsule, +2 Honeyed Oat Treats & +${Math.max(40, winCoin)} Coin!`
        : `\n\n✦ Finch's Workshop Prize (${this.raceSpec.label}): ${llewRepeatGadgetLabel}, +2 Honeyed Oat Treats & +${winCoin} Coin!`
      : firstWin
        ? `\n\n✦ First Derby Victory Prize: Obtained "Brass-Clockwork Spur" (Equippable Trinket • +4 Speed/Agility, +2 ATK, +1 DEF, +12% Resolve Gain) & +${Math.max(40, winCoin)} Coin!\n🏆 Winner's Ribbon Trophy hung at the Branwen Stables (Wins: ${wins})`
        : `\n\n✦ ${this.raceSpec.label} Derby Victory Prize: +${winCoin} Coin & +2 Honeyed Oat Treats (boosts horse bond at the stables)!\n🏆 Winner's Ribbon Trophy updated at the Branwen Stables (Total Wins: ${wins})`;

    const body = isLlewRace
      ? playerWon
        ? `Hawke and Cinder streak beneath the painted timber finish arch on the ${this.raceSpec.label} course (${this.raceSpec.raceDistance}m) in ${timeStr} seconds, hooves kicking up a flurry of clover!\n\n` +
          (firstWin
            ? `Hawke reins Cinder around with a breathless, triumphant smirk: "Hah! Told you House Llew doesn't ride slow, Miss Branwen—care to concede?"\n\nFinch pulls her palomino alongside him, pushing her goggles up with an impressed, playful grin as she tosses him a gleaming brass charm and a pair of workshop gadgets: "Alright, alright—not bad at all for a fancy noble! Cinder's got real legs, and you actually held the last corner. Keep my Brass-Gear Riding Charm and a couple of gadgets—next time I won't go easy on you!"`
            : `Hawke pats Cinder's neck with a crooked grin: "Still undefeated on your own grass, Finch—starting to think you're letting me win just to see me again."\n\nFinch rolls her eyes with a quick laugh as she tosses him a pouch of crafted gadgets and warm oat treats: "In your dreams, Llew! Take these workshop supplies and give Cinder those Honeyed Oat Treats—I'm taking the next heat!"`) +
          prizeLine
        : `Finch's palomino flashes past the painted finish arch just ahead of Hawke and Cinder on the ${this.raceSpec.label} course (${timeStr}s), her copper ponytail streaming in the wind!\n\n` +
          `Finch leans back in the saddle, grinning slyly over her shoulder: "What was that about House Llew never riding slow, Hawke? Looks like my palomino just taught that shiny courser a country shortcut!"\n\n` +
          `Hawke laughs sheepishly, rubbing the back of his neck: "Alright, alright—you're terrifyingly fast on that thing. Give me a rematch before Orion never lets me live it down!"`
      : playerWon
        ? `You thunder across the painted timber finish arch on the ${this.raceSpec.label} course (${this.raceSpec.raceDistance}m) in ${timeStr} seconds, hooves kicking up a golden cloud of clover!\n\n` +
          (firstWin
            ? `Finch pulls her palomino up beside you, pushing her brass goggles onto her forehead with an impressed grin as she tosses you a gleaming little gearwork spur: "Alright, alright—fine! You took the last turn cleaner than I expected. Here—take my Brass-Clockwork Spur prototype. Wind the tiny spring before a fight and it'll keep your footwork razor-quick!"`
            : `Finch pulls her palomino up beside you, laughing as she hands over a pouch of coin and warm sugar-glazed oat treats: "Okay, you're officially tough to beat, Brent—give your horse those Honeyed Oat Treats from the pantry, and don't get too comfortable before our next rematch!"`) +
          prizeLine
        : `Finch's palomino flashes past the painted finish arch just ahead of you on the ${this.raceSpec.label} course (${timeStr}s), her copper ponytail streaming like a victory pennant!\n\n` +
          `She leans back in the saddle, beaming triumphantly: "Ha! Beat you by a length—and without even testing my aerodynamic stirrup prototype! Care for a rematch before I tell Mom and Dad I'm officially the fastest rider on the estate?"`;

    const restartWithDifficulty = (diff: HorseRaceDifficulty) => {
      audioManager.playSfx('click');
      gameEvents.emit('ui:close-dialogue');
      this.scene.restart({
        returnRoom: this.returnRoom,
        returnPos: this.returnPos,
        spawnPos: this.returnSpawnPos,
        facing: this.returnFacing,
        difficulty: diff,
        freePlay: this.freePlay,
      });
    };

    this.time.delayedCall(420, () => {
      audioManager.pushFinchTheme('dialogue');
      gameEvents.emit('ui:show-dialogue', {
        speaker: isLlewRace
          ? playerWon
            ? `Hawke vs. Finch (${this.raceSpec.label}) • Victory!`
            : `Hawke vs. Finch (${this.raceSpec.label}) • Photo Finish!`
          : playerWon
            ? `Meadow Derby (${this.raceSpec.label}) • Victory!`
            : `Meadow Derby (${this.raceSpec.label}) • Photo Finish!`,
        portrait: 'finch_branwen',
        speakerTone: isLlewRace ? 'llew' : 'brent',
        noAutoSplit: true,
        body,
        actions: [
          {
            label: `Race Again (${this.raceSpec.label})`,
            primary: true,
            onClick: () => restartWithDifficulty(this.difficulty),
          },
          {
            label: 'Change Difficulty',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Estate Meadow Derby • Choose Difficulty',
                portrait: 'finch_branwen',
                speakerTone: isLlewRace ? 'llew' : 'brent',
                noAutoSplit: true,
                body:
                  (isLlewRace
                    ? '"Ready for another run, Hawke? Pick your course length!"\n\n'
                    : '"Ready for another run, Brent? Pick your course length!"\n\n') +
                  '• Easy (8,400m) — Relaxed meadow sprint; Finch rides casually.\n' +
                  '• Medium (10,800m) — Classic estate derby; Finch rides competitively.\n' +
                  '• Hard (13,800m) — Long championship run; Finch rides at full throttle and vaults hurdles cleanly!',
                actions: [
                  { label: 'Easy — 8,400m', onClick: () => restartWithDifficulty('easy') },
                  { label: 'Medium — 10,800m', primary: true, onClick: () => restartWithDifficulty('medium') },
                  { label: 'Hard — 13,800m', onClick: () => restartWithDifficulty('hard') },
                  {
                    label: this.freePlay ? 'Return to Mini-Games' : 'Return to Estate Stables',
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      this.returnToStables();
                    },
                  },
                ],
              } as DialoguePayload);
            },
          },
          {
            label: this.freePlay ? 'Return to Mini-Games' : 'Return to Estate Stables',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.returnToStables();
            },
          },
        ],
      } as DialoguePayload);
    });
  }

  private returnToStables(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(260, 16, 14, 10);
    this.time.delayedCall(270, () => {
      if (this.freePlay) {
        audioManager.playBgm('none');
        this.scene.start('TitleScene');
        gameEvents.emit('ui:open-minigame-gallery');
        return;
      }
      this.scene.start('BranwenHomeScene', {
        roomId: this.returnRoom,
        returnPos: this.returnPos,
        spawnPos: this.returnSpawnPos,
        facing: this.returnFacing,
      });
    });
  }

  public update(_time: number, delta: number): void {
    if (this.transitioning) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // Update dust puffs
    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const p = this.dustPuffs[i];
      p.life += dt;
      p.gfx.x += p.vx * dt;
      p.gfx.y += p.vy * dt;
      p.gfx.setAlpha(Math.max(0, 0.55 * (1 - p.life / p.maxLife)));
      p.gfx.setScale(1 + p.life * 1.4);
      if (p.life >= p.maxLife) {
        p.gfx.destroy();
        this.dustPuffs.splice(i, 1);
      }
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer = Math.max(0, this.calloutTimer - dt);
      if (this.calloutTimer <= 0) {
        this.calloutText.setVisible(false);
      }
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const countInt = Math.ceil(this.countdownTimer);
      if (countInt !== this.lastCountdownInt) {
        this.lastCountdownInt = countInt;
        if (countInt >= 1 && countInt <= 3) {
          this.countdownText.setText(String(countInt)).setVisible(true).setScale(1.3);
          this.tweens.add({ targets: this.countdownText, scale: 1, duration: 240, ease: 'Back.easeOut' });
          audioManager.playSfx('click');
        } else if (countInt <= 0) {
          this.countdownText.setText('GALLOP!').setColor('#ffe169').setScale(1.25);
          this.tweens.add({ targets: this.countdownText, scale: 1, alpha: 0, duration: 650, ease: 'Quad.easeOut' });
          audioManager.playSfx('heal');
          this.phase = 'racing';
          this.startGallopAnims();
        }
      }
      return;
    }

    if (this.phase === 'finished') {
      return;
    }

    // ─── RACING PHASE ───
    this.raceClock += dt;

    // Keyboard & Gamepad inputs
    let gpUp = false;
    let gpDown = false;
    let gpJump = false;
    let gpSpur = false;
    const pad = navigator.getGamepads ? navigator.getGamepads()?.[0] : null;
    if (pad) {
      const ay = pad.axes[1] ?? 0;
      const upNow = Boolean(pad.buttons[12]?.pressed) || ay < -0.5;
      const downNow = Boolean(pad.buttons[13]?.pressed) || ay > 0.5;
      const jumpNow = Boolean(pad.buttons[0]?.pressed);
      gpUp = upNow && !this.gpUpWas;
      gpDown = downNow && !this.gpDownWas;
      gpJump = jumpNow && !this.gpJumpWas;
      gpSpur = Boolean(pad.buttons[1]?.pressed || pad.buttons[5]?.pressed);
      this.gpUpWas = upNow;
      this.gpDownWas = downNow;
      this.gpJumpWas = jumpNow;
    }

    if (
      gpUp ||
      (this.cursors && Phaser.Input.Keyboard.JustDown(this.cursors.up)) ||
      (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.W))
    ) {
      this.shiftPlayerLane(-1);
    }
    if (
      gpDown ||
      (this.cursors && Phaser.Input.Keyboard.JustDown(this.cursors.down)) ||
      (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.S))
    ) {
      this.shiftPlayerLane(1);
    }
    if (gpJump || (this.keys && Phaser.Input.Keyboard.JustDown(this.keys.SPACE))) {
      this.triggerPlayerJump();
    }

    const spurHeld =
      this.touchSpurHeld ||
      gpSpur ||
      Boolean(this.keys?.SHIFT.isDown || this.keys?.D.isDown || this.keys?.E.isDown || this.cursors?.right.isDown);

    // Stamina & Speed
    let targetSpeed = 290;
    if (this.playerStumbleTimer > 0) {
      this.playerStumbleTimer = Math.max(0, this.playerStumbleTimer - dt);
      targetSpeed = 165;
    } else if (this.playerBoostTimer > 0) {
      this.playerBoostTimer = Math.max(0, this.playerBoostTimer - dt);
      targetSpeed = 405;
    } else if (spurHeld && this.playerStamina > 6) {
      this.playerStamina = Math.max(0, this.playerStamina - 34 * dt);
      targetSpeed = 380;
    } else {
      this.playerStamina = Math.min(100, this.playerStamina + 20 * dt);
    }

    this.playerSpeed = Phaser.Math.Linear(this.playerSpeed, targetSpeed, Math.min(1, dt * 6.5));
    this.playerDist += this.playerSpeed * dt;

    // Player lane & jump physics
    this.playerY = Phaser.Math.Linear(this.playerY, LANE_Y[this.playerLane], Math.min(1, dt * 12));
    if (this.playerJumpZ > 0 || this.playerJumpVel > 0) {
      this.playerJumpZ += this.playerJumpVel * dt;
      this.playerJumpVel -= 1580 * dt;
      if (this.playerJumpZ <= 0) {
        this.playerJumpZ = 0;
        this.playerJumpVel = 0;
        const landRunAnim = gameStore.isLlewPartyActive() ? 'wild-horse-black-run' : 'wild-horse-chestnut-run';
        if (this.anims.exists(landRunAnim)) {
          this.playerHorse.play(landRunAnim);
        }
        this.spawnDustBurst(this.playerHorse.x - 16, this.playerY + 4, 4);
      }
    }

    // Hoofbeat dust & subtle rhythm
    this.playerHoofTimer += dt * (this.playerSpeed / 280);
    if (this.playerHoofTimer >= 0.24 && this.playerJumpZ <= 1) {
      this.playerHoofTimer = 0;
      this.spawnDustBurst(this.playerHorse.x - 42, this.playerY + 4, 2);
    }

    // ─── SISTER AI (scaled by selected difficulty) ───
    const spec = this.raceSpec;
    this.sisterLaneCooldown = Math.max(0, this.sisterLaneCooldown - dt);
    const gap = this.playerDist - this.sisterDist;
    // Gentle rubber-banding scaled by difficulty so the race stays competitive down to the wire
    const baseSisterSpeed =
      spec.sisterBaseSpeed +
      Math.sin(this.elapsed * 1.25 + this.sisterSpurtPhase) * spec.sisterSpurtAmp +
      Phaser.Math.Clamp(gap * spec.rubberBandGain, spec.rubberBandMin, spec.rubberBandMax);
    const sisterTargetSpeed = this.sisterStumbleTimer > 0 ? 198 : baseSisterSpeed;
    if (this.sisterStumbleTimer > 0) {
      this.sisterStumbleTimer = Math.max(0, this.sisterStumbleTimer - dt);
    }
    this.sisterSpeed = Phaser.Math.Linear(this.sisterSpeed, sisterTargetSpeed, Math.min(1, dt * 5.5));
    this.sisterDist += this.sisterSpeed * dt;

    // Sister looks ahead for hurdles in her lane (dodges & jumps more reliably on higher difficulties)
    for (const obs of this.obstacles) {
      if (obs.kind !== 'hurdle' || obs.resolvedSister) continue;
      const ahead = obs.worldX - this.sisterDist;
      if (obs.lane === this.sisterLane && ahead > 20 && ahead < 165) {
        if (this.sisterLaneCooldown <= 0 && Phaser.Math.Between(0, 100) < spec.sisterDodgeChance) {
          const altLanes = [0, 1, 2].filter((l) => l !== this.sisterLane);
          this.sisterLane = altLanes[Phaser.Math.Between(0, altLanes.length - 1)];
          this.sisterLaneCooldown = spec.sisterLaneCooldown;
        } else if (
          this.sisterJumpZ <= 1 &&
          ahead < 98 &&
          Phaser.Math.Between(0, 100) < spec.sisterJumpChance
        ) {
          this.sisterJumpVel = 435;
          if (this.anims.exists('wild-horse-palomino-jump')) {
            this.sisterHorse.play('wild-horse-palomino-jump');
          }
        }
      }
    }

    this.sisterY = Phaser.Math.Linear(this.sisterY, LANE_Y[this.sisterLane], Math.min(1, dt * 9));
    if (this.sisterJumpZ > 0 || this.sisterJumpVel > 0) {
      this.sisterJumpZ += this.sisterJumpVel * dt;
      this.sisterJumpVel -= 1580 * dt;
      if (this.sisterJumpZ <= 0) {
        this.sisterJumpZ = 0;
        this.sisterJumpVel = 0;
        if (this.anims.exists('wild-horse-palomino-run')) {
          this.sisterHorse.play('wild-horse-palomino-run');
        }
      }
    }

    // Scroll track seamlessly
    this.trackTile.tilePositionX += this.playerSpeed * dt * 1.45;

    // Position player & sister sprites
    const playerScreenX = 310;
    const sisterScreenX = Phaser.Math.Clamp(playerScreenX + (this.sisterDist - this.playerDist) * 1.15, -180, VIEW_W + 180);

    const pStrideBob = this.playerJumpZ > 0 ? 0 : Math.abs(Math.sin(this.elapsed * 13.5)) * 5;
    this.playerShadow.setPosition(playerScreenX, this.playerY + 2).setScale(1.64 - this.playerJumpZ * 0.004, 0.96).setDepth(this.playerY - 2);
    this.playerHorse
      .setPosition(playerScreenX, this.playerY - this.playerJumpZ)
      .setAngle(this.playerJumpZ > 0 ? -7 : 0)
      .setDepth(this.playerY);
    this.playerRider
      .setPosition(playerScreenX - 4, this.playerY - 24 - this.playerJumpZ - pStrideBob)
      .setAngle(this.playerJumpZ > 0 ? -6 : (spurHeld ? 5 : 2) + Math.sin(this.elapsed * 13.5) * 2)
      .setDepth(this.playerY + 1);
    this.playerHorse.anims.timeScale =
      this.playerJumpZ > 0 ? 1 : Phaser.Math.Clamp(this.playerSpeed / 300, 0.75, 1.45);

    const sStrideBob = this.sisterJumpZ > 0 ? 0 : Math.abs(Math.sin(this.elapsed * 13.0 + 0.8)) * 4;
    this.sisterShadow.setPosition(sisterScreenX, this.sisterY + 2).setScale(1.42 - this.sisterJumpZ * 0.004, 0.85).setDepth(this.sisterY - 2);
    this.sisterHorse
      .setPosition(sisterScreenX, this.sisterY - this.sisterJumpZ)
      .setAngle(this.sisterJumpZ > 0 ? -7 : 0)
      .setDepth(this.sisterY);
    this.sisterRider
      .setPosition(sisterScreenX - 4, this.sisterY - 26 - this.sisterJumpZ - sStrideBob)
      .setAngle(this.sisterJumpZ > 0 ? -5 : 2)
      .setDepth(this.sisterY + 1);
    this.sisterHorse.anims.timeScale =
      this.sisterJumpZ > 0 ? 1 : Phaser.Math.Clamp(this.sisterSpeed / 300, 0.75, 1.4);
    if (this.sisterRider.anims.isPlaying) {
      this.sisterRider.anims.timeScale = Phaser.Math.Clamp(this.sisterSpeed / 300, 0.8, 1.35);
    }

    // Update obstacles & collisions
    for (const obs of this.obstacles) {
      const sx = playerScreenX + (obs.worldX - this.playerDist) * 1.15;
      const inView = sx > -140 && sx < VIEW_W + 160;
      const spriteObj = obs.sprite as Phaser.GameObjects.Image | Phaser.GameObjects.Container;
      spriteObj.setVisible(inView);
      if (obs.shadow) obs.shadow.setVisible(inView);
      if (inView) {
        spriteObj.setX(sx);
        if (obs.shadow) obs.shadow.setX(sx);
      }

      // Player check
      if (!obs.resolvedPlayer && Math.abs(obs.worldX - this.playerDist) < 34) {
        if (obs.lane === this.playerLane) {
          obs.resolvedPlayer = true;
          if (obs.kind === 'hurdle') {
            if (this.playerJumpZ >= 34) {
              // Clean vault!
              this.playerBoostTimer = 0.85;
              this.playerStamina = Math.min(100, this.playerStamina + 14);
              audioManager.playSfx('heal');
              this.showCallout('Clean Vault! +Speed', '#9ff5a6');
            } else {
              // Clipped hurdle
              this.playerStumbleTimer = 0.75;
              this.cameras.main.shake(160, 0.006);
              audioManager.playSfx('click');
              this.showCallout('Clipped Hurdle!', '#ff9b87');
            }
          } else {
            // Clover boost!
            this.playerBoostTimer = 1.15;
            this.playerStamina = Math.min(100, this.playerStamina + 28);
            spriteObj.setVisible(false);
            audioManager.playSfx('heal');
            this.showCallout('Meadow Clover Surge!', '#ffe97d');
          }
        }
      }

      // Sister check
      if (!obs.resolvedSister && Math.abs(obs.worldX - this.sisterDist) < 30) {
        if (obs.lane === this.sisterLane) {
          obs.resolvedSister = true;
          if (obs.kind === 'hurdle' && this.sisterJumpZ < 28) {
            this.sisterStumbleTimer = 0.65;
          }
        }
      }
    }

    // Finish gate positioning
    const raceDistance = this.raceSpec.raceDistance;
    const finishScreenX = playerScreenX + (raceDistance - this.playerDist) * 1.15;
    if (finishScreenX < VIEW_W + 240) {
      this.finishGateContainer.setVisible(true).setX(finishScreenX);
    }

    // Update HUD
    const pRatio = Phaser.Math.Clamp(this.playerDist / raceDistance, 0, 1);
    const sRatio = Phaser.Math.Clamp(this.sisterDist / raceDistance, 0, 1);
    this.playerMarker.setX(-180 + pRatio * 360);
    this.sisterMarker.setX(-180 + sRatio * 360);
    const rem = Math.max(0, Math.round(raceDistance - this.playerDist));
    this.distText.setText(`${rem}m`);
    const leading = this.playerDist >= this.sisterDist;
    this.positionBadge.setText(leading ? '1st Place' : '2nd Place').setColor(leading ? '#ffe08a' : '#f2b08a');
    this.staminaFill.setScale(Phaser.Math.Clamp(this.playerStamina / 100, 0, 1), 1);
    this.staminaFill.setFillStyle(this.playerStamina < 25 ? 0xe06c53 : 0x73c96e, 1);

    // Check finish!
    if (this.playerDist >= raceDistance || this.sisterDist >= raceDistance) {
      this.finishRace(this.playerDist >= this.sisterDist);
    }
  }
}
