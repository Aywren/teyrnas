import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager, type BgmTrack } from '../audio';
import { MStoryFollowersController } from '../mStoryFollowers';
import {
  BRANWEN_DEPARTURE_CUTSCENE_PANELS,
  BRANWEN_FAMILY_FEAST_CUTSCENE_PANELS,
  NICK_FACE_REVEAL_CUTSCENE_PANELS,
} from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import { gameStore } from '../state';
import { getLlewScaleForHeight, getNickScaleForHeight, getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import type { BranwenHomeRoomId, DialoguePayload, FacingDirection, SavedLocation } from '../types';

interface HomeInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface HomeBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Point2D {
  x: number;
  y: number;
}

const ROOM_W = 1376;
const ROOM_H = 768;

const ROOM_META: Record<BranwenHomeRoomId, { title: string; subtitle: string; bgKey: string }> = {
  main_hall: {
    title: 'Branwen Home — Main Hearth & Parlor',
    subtitle: 'Sunlit timber beams, warm hearth, parlor piano, and welcoming hospitality',
    bgKey: 'interior_branwen_home_main',
  },
  kitchen: {
    title: 'Branwen Home — Family Kitchen',
    subtitle: 'Fresh-baked loaves, golden berry pie, simmering cauldron, and sunlit herbs',
    bgKey: 'interior_branwen_kitchen',
  },
  parents_bedroom: {
    title: 'Branwen Home — Parents\' Master Bedroom',
    subtitle: 'Carved oak four-poster bed, retired adventurer\'s blade, and weathered road maps',
    bgKey: 'interior_branwen_parents_room',
  },
  brent_bedroom: {
    title: 'Branwen Home — Brent\'s Bedroom',
    subtitle: 'Red Coat banners, heroic Hunter sketches, practice rapiers, and adventure journals',
    bgKey: 'interior_branwen_brent_room',
  },
  finch_bedroom: {
    title: 'Branwen Home — Finch\'s Bedroom',
    subtitle: 'Half neat noble-girl chamber, half bustling clockwork workshop and blueprints',
    bgKey: 'interior_branwen_finch_room',
  },
  exterior_grounds: {
    title: 'Branwen Estate — Sunlit Grounds & Garden',
    subtitle: 'Blossoming apple trees, kitchen herb garden, sparring post, and rolling hills',
    bgKey: 'exterior_branwen_grounds',
  },
};

const PIANO_TUNES: Array<{ id: string; label: string; track: BgmTrack; note: string }> = [
  {
    id: 'parlor_waltz',
    label: 'Play "Branwen Parlour Waltz"',
    track: 'branwen_parlor_waltz',
    note: 'Warm, lilting 3/4 waltz chords drift across the timber beams as Brent plays a familiar family waltz on the upright piano.',
  },
  {
    id: 'hearth_reel',
    label: 'Play "Branwen Hearth Tune"',
    track: 'piano_hearth_tune',
    note: 'A bright, cozy solo piano melody fills the hall—Hazel hums along softly while Aldric taps his boot in time.',
  },
  {
    id: 'cozy_lullaby',
    label: 'Play "Fireside Reverie"',
    track: 'piano_fireside_reverie',
    note: 'Gentle golden piano arpeggios linger through the parlor, steadying both Brent and Path after the road.',
  },
  {
    id: 'lantern_jig',
    label: 'Play "Traveler\'s Road March"',
    track: 'piano_travelers_march',
    note: 'Brent launches into a cheerful, spirited piano march inspired by the open roads of Teyrnas.',
  },
  {
    id: 'stop_piano',
    label: 'Step Away from the Piano',
    track: 'branwen_home',
    note: 'Brent closes the fallboard gently and rises from the cushioned bench.',
  },
];

export class BranwenHomeScene extends Phaser.Scene {
  private roomId: BranwenHomeRoomId = 'main_hall';
  private returnPos = { x: 16800, y: 2060 };
  private spawnPos: { x: number; y: number } | null = null;
  private initialFacing: FacingDirection = 'up';
  private arrivalIntro = false;

  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private companion!: Phaser.GameObjects.Sprite;
  private companionShadow!: Phaser.GameObjects.Image;
  private partyNickSprite: Phaser.GameObjects.Sprite | null = null;
  private partyNickShadow: Phaser.GameObjects.Image | null = null;
  private partyNickFacing: FacingDirection = 'up';

  private walkablePolygon: Point2D[] = [];
  private blockers: HomeBlocker[] = [];
  private interactives: HomeInteractive[] = [];
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: HomeInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private promptBanner!: Phaser.GameObjects.Text;
  private roomTitleBg!: Phaser.GameObjects.Rectangle;
  private roomTitleText!: Phaser.GameObjects.Text;
  private roomSubtitleText!: Phaser.GameObjects.Text;
  private motherQuestMarker: Phaser.GameObjects.Text | null = null;
  private fatherQuestMarker: Phaser.GameObjects.Text | null = null;
  private finchQuestMarker: Phaser.GameObjects.Text | null = null;
  private nickQuestMarker: Phaser.GameObjects.Text | null = null;
  private lawnCartSprite: Phaser.GameObjects.Image | null = null;
  private lawnNickSprite: Phaser.GameObjects.Image | null = null;
  private lawnFinchSprite: Phaser.GameObjects.Sprite | null = null;
  private lawnFinchShadow: Phaser.GameObjects.Image | null = null;

  private isNighttimeHomeSequence(): boolean {
    if (gameStore.isLlewPartyActive()) return false;
    return (
      gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_nick_night_story_done')
    );
  }

  private dialogueOpen = false;
  private transitioning = false;
  private playingPiano = false;
  private lawnSequenceActive = false;
  private partySittingOnLawn = false;
  private partyLawnWalkActive = false;
  private elapsed = 0;
  private stepAudioTimer = 0;
  private facingRight = true;
  private playerFacing: FacingDirection = 'up';
  private companionFacing: FacingDirection = 'up';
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
    super({ key: 'BranwenHomeScene' });
  }

  private savedCompanionPos: { x: number; y: number } | null = null;

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'BranwenHomeScene',
      homeRoomId: this.roomId,
      returnPos: { x: Math.round(this.returnPos.x), y: Math.round(this.returnPos.y) },
      x: Math.round(this.player.x),
      y: Math.round(this.player.y),
      facing: this.playerFacing,
      companionPos: this.companion ? { x: Math.round(this.companion.x), y: Math.round(this.companion.y) } : null,
    };
  }

  public init(data?: {
    roomId?: BranwenHomeRoomId;
    returnPos?: { x: number; y: number };
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    arrivalIntro?: boolean;
  }): void {
    this.roomId = data?.roomId ?? 'main_hall';
    this.returnPos = data?.returnPos ?? { x: 16800, y: 2060 };
    this.spawnPos = data?.spawnPos ?? null;
    this.savedCompanionPos = data?.companionPos ?? null;
    this.initialFacing = data?.facing ?? 'up';
    this.arrivalIntro = Boolean(data?.arrivalIntro);
    if (gameStore.isLlewPartyActive()) {
      gameStore.seenStoryBeats.add('llew_visited_branwen_home');
    }

    this.dialogueOpen = false;
    this.transitioning = false;
    this.playingPiano = false;
    this.lawnSequenceActive = false;
    this.partySittingOnLawn = false;
    this.partyLawnWalkActive = false;
    this.elapsed = 0;
    this.stepAudioTimer = 0;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.motherQuestMarker = null;
    this.fatherQuestMarker = null;
    this.finchQuestMarker = null;
    this.nickQuestMarker = null;
    this.lawnCartSprite = null;
    this.lawnNickSprite = null;
    this.lawnFinchSprite = null;
    this.lawnFinchShadow = null;
    this.partyNickSprite = null;
    this.partyNickShadow = null;
    this.partyNickFacing = this.initialFacing;
    this.facingRight = this.initialFacing !== 'left';
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.walkablePolygon = [];
    this.blockers = [];
    this.interactives = [];
    this.glows = [];
    this.pathTrail = [];
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'BranwenHomeScene'], 'Loading Branwen Homestead...');
  }


  public create(): void {
    const meta = ROOM_META[this.roomId];
    gameStore.screen = 'playing';
    gameStore.activeSceneName = `BranwenHomeScene:${this.roomId}`;
    gameEvents.emit('hud:prompt', 'Shift: Run • C: Menu • Q: Quest Log • B: Talk • E: Interact');
    audioManager.setForestDensity(0, false);

    const isNightSequence = this.isNighttimeHomeSequence();
    const isNightYard = this.roomId === 'exterior_grounds' && isNightSequence;
    const isNightInterior = this.roomId !== 'exterior_grounds' && isNightSequence;

    if (isNightSequence) {
      // During the nighttime Branwen Home sequence (until talking to Nick outside), cut BGM and play subtle night crickets
      audioManager.playBgm('none');
      audioManager.setNightCricketsAmbience(true);
    } else {
      audioManager.setNightCricketsAmbience(false);
      if (!this.playingPiano) {
        audioManager.playBgm('branwen_home');
      }
    }

    this.cameras.main.setBackgroundColor(
      this.roomId === 'exterior_grounds'
        ? isNightYard
          ? '#0c1324'
          : '#6c9272'
        : isNightInterior
          ? '#0b0e18'
          : '#261d14'
    );

    const bgImage = this.add
      .image(ROOM_W * 0.5, ROOM_H * 0.5, meta.bgKey)
      .setDisplaySize(ROOM_W, ROOM_H)
      .setDepth(-100);
    if (isNightYard) {
      bgImage.setTint(0x4b5c86);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x0b1226, 0.34)
        .setDepth(3700);
      // Warm glowing manor windows & firefly motes under the night sky
      this.addWarmGlow(548, 290, 0xffd178, 1.35, 0.36);
      this.addWarmGlow(610, 290, 0xffd178, 1.35, 0.36);
      this.addWarmGlow(748, 300, 0xffd178, 1.45, 0.38);
      this.addWarmGlow(848, 300, 0xffd178, 1.35, 0.36);
      for (let i = 0; i < 14; i++) {
        this.addWarmGlow(
          Phaser.Math.Between(120, ROOM_W - 120),
          Phaser.Math.Between(160, ROOM_H - 90),
          i % 2 === 0 ? 0xcfe0ff : 0xffe49c,
          Phaser.Math.FloatBetween(0.16, 0.28),
          Phaser.Math.FloatBetween(0.28, 0.48)
        );
      }
    } else if (this.roomId === 'exterior_grounds' && gameStore.crimsonDuskActive) {
      bgImage.setTint(0x9a5c6c);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x16030a, 0.36)
        .setDepth(3700);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x8e1222, 0.44)
        .setBlendMode(Phaser.BlendModes.MULTIPLY)
        .setDepth(3701);
      // Warm sheltering lantern glow in the homestead windows against the Crimson Dusk
      this.addWarmGlow(548, 290, 0xffd178, 1.35, 0.38);
      this.addWarmGlow(610, 290, 0xffd178, 1.35, 0.38);
      this.addWarmGlow(748, 300, 0xffd178, 1.45, 0.4);
      this.addWarmGlow(848, 300, 0xffd178, 1.35, 0.38);
    } else if (isNightInterior) {
      // Dim Brent's room and the Branwen Home interior to look like quiet moonlit night
      bgImage.setTint(0x526188);
      this.add
        .rectangle(ROOM_W * 0.5, ROOM_H * 0.5, ROOM_W, ROOM_H, 0x0a1024, 0.42)
        .setDepth(3700);
      this.addWarmGlow(690, 310, 0x9eb8e8, 2.1, 0.22);
    }

    let defaultSpawn = { x: 688, y: 650 };
    if (this.roomId === 'main_hall') {
      defaultSpawn = this.buildMainHall();
    } else if (this.roomId === 'kitchen') {
      defaultSpawn = this.buildKitchen();
    } else if (this.roomId === 'parents_bedroom') {
      defaultSpawn = this.buildParentsBedroom();
    } else if (this.roomId === 'brent_bedroom') {
      defaultSpawn = this.buildBrentBedroom();
    } else if (this.roomId === 'finch_bedroom') {
      defaultSpawn = this.buildFinchBedroom();
    } else {
      defaultSpawn = this.buildExteriorGrounds();
    }

    const start = this.spawnPos
      ? {
          x: Phaser.Math.Clamp(this.spawnPos.x, 90, ROOM_W - 90),
          y: Phaser.Math.Clamp(this.spawnPos.y, 140, ROOM_H - 45),
        }
      : defaultSpawn;

    this.moveMarker = this.add
      .circle(0, 0, 15, 0xffe08a, 0.24)
      .setStrokeStyle(2, 0x9d6b2f, 0.85)
      .setVisible(false)
      .setDepth(6);

    const isLlewParty = gameStore.isLlewPartyActive();
    const initFlipX = this.initialFacing === 'left';
    const brentTex = isLlewParty
      ? this.initialFacing === 'down'
        ? 'pemberton_unarmed_front'
        : this.initialFacing === 'up'
          ? 'pemberton_unarmed_back'
          : 'pemberton_unarmed_right'
      : resolveBrentPoseKey(
          this.initialFacing,
          false,
          false,
          gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen')
        );
    const pathTex = isLlewParty
      ? this.initialFacing === 'down'
        ? 'orion_unarmed_front'
        : this.initialFacing === 'up'
          ? 'orion_unarmed_back'
          : 'orion_unarmed_right'
      : this.initialFacing === 'down'
        ? 'path_front'
        : this.initialFacing === 'up'
          ? 'path_back'
          : 'path_dunning';

    const homeScaleMult = this.getHomeScaleMult();

    this.playerShadow = this.add
      .image(start.x, start.y - 2, 'ground_shadow')
      .setScale(0.82 * homeScaleMult, 0.66 * homeScaleMult)
      .setDepth(start.y - 1);
    this.player = this.add
      .sprite(start.x, start.y, brentTex)
      .setOrigin(0.5, 1)
      .setScale(0.38 * homeScaleMult)
      .setFlipX(initFlipX)
      .setDepth(start.y);

    const compX = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.x, 110, ROOM_W - 110)
      : Phaser.Math.Clamp(start.x - 58, 110, ROOM_W - 110);
    const compY = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.y, 160, ROOM_H - 50)
      : Phaser.Math.Clamp(start.y + 12, 160, ROOM_H - 50);
    this.companionShadow = this.add
      .image(compX, compY - 2, 'ground_shadow')
      .setScale(0.86 * homeScaleMult, 0.68 * homeScaleMult)
      .setDepth(compY - 1);
    this.companion = this.add
      .sprite(compX, compY, pathTex)
      .setOrigin(0.5, 1)
      .setScale(0.39 * homeScaleMult * 0.86, 0.39 * homeScaleMult)
      .setFlipX(initFlipX)
      .setDepth(compY);
    this.pathTrail = [{ x: start.x, y: start.y }];
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);

    if ((isLlewParty && !gameStore.isPembertonAbsent()) || gameStore.isNickActiveInParty()) {
      const nickX = Phaser.Math.Clamp(compX - 62, 110, ROOM_W - 110);
      const nickY = Phaser.Math.Clamp(compY + 10, 160, ROOM_H - 50);
      const nickTex = isLlewParty
        ? this.initialFacing === 'up'
          ? 'hawke_unarmed_back'
          : this.initialFacing === 'down'
            ? 'hawke_unarmed_front'
            : 'hawke_unarmed'
        : this.initialFacing === 'up' && this.textures.exists('nick_back')
          ? 'nick_back'
          : (this.initialFacing === 'left' || this.initialFacing === 'right') && this.textures.exists('nick_side')
            ? 'nick_side'
            : this.textures.exists('npc_nick_revealed')
              ? 'npc_nick_revealed'
              : 'npc_nick';
      this.partyNickShadow = this.add
        .image(nickX, nickY - 2, 'ground_shadow')
        .setScale(0.76 * homeScaleMult, 0.56 * homeScaleMult)
        .setDepth(nickY - 1);
      this.partyNickSprite = this.add
        .sprite(nickX, nickY, nickTex)
        .setOrigin(0.5, 1)
        .setScale(0.228 * homeScaleMult)
        .setFlipX(initFlipX)
        .setDepth(nickY);
      this.applyPartyNickFacing(this.partyNickFacing, false, false);
    }

    this.mStoryFollowers = new MStoryFollowersController(this, {
      scaleMult: homeScaleMult * 0.88,
      followDistOrion: 225,
      followDistHawke: 315,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    // Proximity-only interactive highlight ring (matches Haunted Manor — zero floating item name plates!)
    this.interactHighlightRing = this.add
      .circle(0, 0, 28, 0xffdf8e, 0.2)
      .setStrokeStyle(2.5, 0xffdf8e, 0.92)
      .setVisible(false)
      .setDepth(3950);

    this.promptBanner = this.add
      .text(ROOM_W * 0.5, ROOM_H - 30, '', {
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
      .setDepth(4200)
      .setVisible(false);

    this.roomTitleBg = this.add
      .rectangle(ROOM_W * 0.5, 34, 510, 52, 0x261b11, 0.84)
      .setStrokeStyle(1.5, 0xdfb972, 0.68)
      .setScrollFactor(0)
      .setDepth(4190);
    this.roomTitleText = this.add
      .text(
        ROOM_W * 0.5,
        24,
        isNightYard
          ? 'Branwen Estate — Moonlit Grounds'
          : isNightInterior
            ? `${meta.title} (Night)`
            : meta.title,
        {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '18px',
          color: '#fff5dc',
          stroke: '#120c08',
          strokeThickness: 2,
        }
      )
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);
    this.roomSubtitleText = this.add
      .text(
        ROOM_W * 0.5,
        46,
        isNightYard
          ? 'Quiet stars, warm lantern-glow by Nick\'s cart, and hush over the lawn'
          : isNightInterior
            ? 'The household is fast asleep—tread softly and slip outside to meet Nick'
            : meta.subtitle,
        {
          fontFamily: 'Spectral, Georgia, serif',
          fontSize: '12.5px',
          color: '#ebd9bc',
        }
      )
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(4195);

    this.updateCameraZoom();
    this.resizeHandler = () => this.updateCameraZoom();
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
      if (!this.isNighttimeHomeSequence() || !this.transitioning) {
        audioManager.setNightCricketsAmbience(false);
      }
      gameEvents.off('ui:dialogue-state', onDialogueState);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(420, 12, 10, 8);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    if (
      !gameStore.isLlewPartyActive() &&
      this.roomId === 'main_hall' &&
      (this.arrivalIntro || !gameStore.seenStoryBeats.has('branwen_home_welcome_seen'))
    ) {
      this.time.delayedCall(520, () => {
        if (this.scene.isActive('BranwenHomeScene') && this.roomId === 'main_hall') {
          this.triggerWelcomeHomeDialogue();
        }
      });
    } else if (
      !gameStore.isLlewPartyActive() &&
      this.roomId === 'brent_bedroom' &&
      gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_bedroom_night_talk_seen')
    ) {
      this.time.delayedCall(520, () => {
        if (this.scene.isActive('BranwenHomeScene') && this.roomId === 'brent_bedroom') {
          this.triggerBedroomNightMeetingTalk();
        }
      });
    }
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

  private addWarmGlow(x: number, y: number, tint = 0xffdc96, scale = 1.6, alpha = 0.34): void {
    const glow = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(3850);
    this.glows.push({ sprite: glow, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
  }

  // ───────────────────────── ROOM 1: MAIN HEARTH & PARLOR ─────────────────────────
  private buildMainHall(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 215, y: 545 },
      { x: 345, y: 505 },
      { x: 1030, y: 505 },
      { x: 1210, y: 590 },
      { x: 1255, y: 725 },
      { x: 125, y: 725 },
    ];

    // Warm sunlit & hearth glows
    this.addWarmGlow(165, 535, 0xffa84c, 1.9, 0.42); // Stone hearth fire
    this.addWarmGlow(1240, 340, 0xfff0be, 2.8, 0.28); // Bright afternoon window light

    // Parlor Upright Piano placed beneath the pastoral tapestry in the center-back
    const pianoX = 688;
    const pianoY = 532;
    this.add.image(pianoX, pianoY - 2, 'ground_shadow').setScale(1.45, 0.72).setDepth(pianoY - 2);
    if (this.textures.exists('props_branwen_piano')) {
      this.add.image(pianoX, pianoY, 'props_branwen_piano').setOrigin(0.5, 1).setScale(0.35).setDepth(pianoY);
    }
    // Hand-painted mahogany piano bench placed cleanly in front of the piano for Brent to sit on
    const benchX = pianoX;
    const benchY = pianoY + 20;
    this.add.image(benchX, benchY - 1, 'ground_shadow').setScale(0.72, 0.34).setDepth(benchY - 2);
    if (this.textures.exists('props_branwen_piano_bench')) {
      this.add.image(benchX, benchY, 'props_branwen_piano_bench').setOrigin(0.5, 1).setScale(0.32).setDepth(benchY);
    }
    this.blockers.push(
      { x: pianoX - 58, y: pianoY - 40, w: 116, h: 48 },
      { x: 1065, y: 530, w: 185, h: 72 } // Sunlit tea table on the right
    );

    const isNightSeq = this.isNighttimeHomeSequence();
    const showSleepingNote = () => {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Quiet Night in the Branwen Home',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'Everyone else in the house is fast asleep. Better not open the other doors and wake Mom, Dad, or Finch—Nick is waiting outside by his cart.',
        actions: [{ label: 'Step Back Quietly', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
    };

    // Brent's Father (Aldric Branwen) & Mother (Hazel Branwen) warmly waiting in the hall (hidden at night while asleep)
    if (!isNightSeq) {
      const dadX = 528;
      const dadY = 576;
      this.add.image(dadX, dadY - 2, 'ground_shadow').setScale(0.84, 0.62).setDepth(dadY - 1);
      if (this.textures.exists('npc_branwen_father')) {
        this.add.image(dadX, dadY, 'npc_branwen_father').setOrigin(0.5, 1).setScale(0.36).setDepth(dadY);
      }
      this.fatherQuestMarker = this.createStoryQuestBadge(
        dadX,
        dadY - 200,
        'Home Sweet Home',
        4400,
        this.shouldShowFatherQuestMarker()
      );
      this.blockers.push({ x: dadX - 18, y: dadY - 16, w: 36, h: 24 });

      const momX = 852;
      const momY = 576;
      this.add.image(momX, momY - 2, 'ground_shadow').setScale(0.82, 0.6).setDepth(momY - 1);
      if (this.textures.exists('npc_branwen_mother')) {
        this.add.image(momX, momY, 'npc_branwen_mother').setOrigin(0.5, 1).setScale(0.35).setDepth(momY);
      }
      this.motherQuestMarker = this.createStoryQuestBadge(
        momX,
        momY - 196,
        'Home Sweet Home',
        4400,
        this.shouldShowMotherQuestMarker()
      );
      this.blockers.push({ x: momX - 18, y: momY - 16, w: 36, h: 24 });

      this.interactives.push(
        {
          id: 'branwen_father',
          x: dadX,
          y: dadY + 10,
          radius: 88,
          label: 'Speak with Aldric Branwen (Father)',
          onInteract: () => this.openFatherDialogue(),
        },
        {
          id: 'branwen_mother',
          x: momX,
          y: momY + 10,
          radius: 88,
          label: 'Speak with Hazel Branwen (Mother)',
          onInteract: () => this.openMotherDialogue(),
        }
      );
    }

    this.interactives.push(
      {
        id: 'branwen_piano',
        x: pianoX,
        y: pianoY + 12,
        radius: 92,
        label: isNightSeq
          ? 'Parlor Piano (Everyone is Asleep)'
          : gameStore.isLlewPartyActive()
            ? 'Inspect the Parlor Piano'
            : 'Play the Parlor Piano',
        onInteract: () => (isNightSeq ? showSleepingNote() : this.openPianoMenu()),
      },
      {
        id: 'branwen_hearth',
        x: 215,
        y: 595,
        radius: 86,
        label: 'Inspect Stone Hearth & Rug',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            const pemAbsent = gameStore.isPembertonAbsent();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Branwen Family Hearth',
              portrait: pemAbsent ? 'orion' : 'pemberton',
              speakerTone: 'llew',
              body: pemAbsent
                ? 'Birch logs crackle softly inside the hand-laid fieldstone hearth, warming the braided wool rug.\n\n' +
                  'Orion stares into the embers for a quiet beat, his voice low: "Last time we stood here, Pem was grumbling about how modest the stonework was..."\n\n' +
                  'Hawke rests a hand briefly on Orion\'s arm: "Come on. We\'ll hear him grumble about it again once we bring him home."'
                : 'Birch logs crackle cheerfully inside the hand-laid fieldstone hearth, warming a braided wool rug worn smooth by years of family evenings.\n\n' +
                  'Pemberton eyes the modest stonework with folded arms: "Hardly the marble mantels of House Llew, though I suppose it is... charmingly quaint."\n\n' +
                  'Orion warms his hands near the flames with an easy smile: "Beats a cold stone hall any day, Pem. Feels like a real home."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Branwen Family Hearth',
            portrait: 'brent',
            speakerTone: 'brent',
            body: isNightSeq
              ? 'Only low, glowing birch embers remain inside the stone hearth, casting a soft amber hush across the dark parlor while the household sleeps.'
              : 'Birch logs crackle brightly inside the hand-laid fieldstone fireplace, filling the parlor with cedar warmth and the scent of home. A braided wool rug lies worn smooth in front of the hearth from years of family evenings.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'branwen_tea_table',
        x: 1120,
        y: 575,
        radius: 90,
        label: 'Inspect Sunlit Tea Table',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Parlor Tea Table',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Golden afternoon light pours across a simple polished oak table set with ceramic teacups and a warm porcelain pot. Path smiles softly: "Your mother always keeps the kettle ready just in case we drop by, Cutlass."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'door_to_kitchen',
        x: 295,
        y: 525,
        radius: 80,
        label: isNightSeq ? 'Kitchen Door (Quiet — Everyone is Asleep)' : 'Enter the Family Kitchen',
        onInteract: () =>
          isNightSeq ? showSleepingNote() : this.transitionToRoom('kitchen', { x: 425, y: 560 }, 'right'),
      },
      {
        id: 'door_to_parents',
        x: 468,
        y: 515,
        radius: 80,
        label: isNightSeq ? 'Parents\' Room (Asleep — Do Not Wake)' : 'Enter Parents\' Master Bedroom',
        onInteract: () =>
          isNightSeq ? showSleepingNote() : this.transitionToRoom('parents_bedroom', { x: 245, y: 600 }, 'right'),
      },
      {
        id: 'door_to_exterior',
        x: 688,
        y: 710,
        radius: 88,
        label: isNightSeq ? 'Slip Outside to Meet Nick by His Cart' : 'Step Outside to the Branwen Grounds',
        onInteract: () => this.transitionToRoom('exterior_grounds', { x: 655, y: 470 }, 'down'),
      },
      {
        id: 'door_to_siblings',
        x: 945,
        y: 515,
        radius: 84,
        label: isNightSeq ? 'Bedroom Hallway (Quiet — Everyone is Asleep)' : 'Hallway to Brent\'s & Finch\'s Bedrooms',
        onInteract: () => {
          if (isNightSeq) {
            showSleepingNote();
            return;
          }
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Family Wing Hallway',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A sunlit timber hallway leads to both siblings\' bedrooms—Brent\'s room with its crimson Red Coat banners, and Finch\'s room humming faintly with clockwork gears.',
            actions: [
              {
                label: 'Enter Brent\'s Bedroom',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('brent_bedroom', { x: 1055, y: 615 }, 'left');
                },
              },
              {
                label: 'Enter Finch\'s Bedroom',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('finch_bedroom', { x: 195, y: 610 }, 'right');
                },
              },
              {
                label: 'Stay in Main Hall',
                onClick: () => gameEvents.emit('ui:close-dialogue'),
              },
            ],
          } as DialoguePayload);
        },
      }
    );

    return { x: 688, y: 668 };
  }

  // ───────────────────────── ROOM 2: FAMILY KITCHEN ─────────────────────────
  private buildKitchen(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 245, y: 565 },
      { x: 495, y: 530 },
      { x: 1125, y: 540 },
      { x: 1250, y: 720 },
      { x: 150, y: 720 },
    ];
    this.blockers.push({ x: 595, y: 500, w: 495, h: 105 }); // Long laden kitchen table

    this.addWarmGlow(155, 480, 0xffa84c, 1.8, 0.42);
    this.addWarmGlow(1245, 365, 0xfff0be, 2.7, 0.3);

    this.interactives.push(
      {
        id: 'kitchen_feast_table',
        x: 840,
        y: 622,
        radius: 108,
        label: 'Eat Fresh Bread, Berry Pie & Stew',
        onInteract: () => {
          audioManager.playSfx('heal');
          if (gameStore.isLlewPartyActive()) {
            for (const id of ['pemberton', 'orion', 'hawke'] as const) {
              gameStore.rivalBrothers[id].hp = gameStore.rivalBrothers[id].maxHp;
              gameStore.rivalBrothers[id].mp = gameStore.rivalBrothers[id].maxMp;
            }
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Branwen Kitchen Table • Home-Cooked Meal',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Orion and Hawke gladly accept thick slices of warm crusty bread, steaming root-and-herb stew, and generous wedges of Hazel\'s golden berry pie.\n\n' +
                'Orion beams appreciatively: "Now THAT is a proper meal! Even our estate kitchens rarely turn out pastry this good."\n\n' +
                'Pemberton takes a single polite, measured forkful with aloof composure: "Simple country fare... though I will admit the crust is surprisingly well-baked."\n\n' +
                '✦ Pemberton, Orion, and Hawke restored to full HP & WP!',
              actions: [{ label: 'Thank You!', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameStore.stats.hp = gameStore.stats.maxHp;
          gameStore.stats.mp = gameStore.stats.maxMp;
          gameStore.stats.sp = gameStore.stats.maxSp;
          gameStore.companion.hp = gameStore.companion.maxHp;
          gameStore.companion.mp = gameStore.companion.maxMp;
          gameStore.companion.sp = gameStore.companion.maxSp;
          gameStore.emitHudUpdate();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Branwen Kitchen Table • Home-Cooked Meal',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              'Brent and Path help themselves to thick slices of warm crusty bread, steaming root-and-herb stew, crisp orchard apples, and a generous wedge of Hazel\'s golden berry pie.\n\n' +
              'Path sighs happily: "Nothing on any highway in Teyrnas compares to your mother\'s baking, Cutlass."\n\n' +
              '✦ Brent and Path restored to full HP, WP & SP!',
            actions: [{ label: 'Delicious!', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'kitchen_cauldron',
        x: 245,
        y: 610,
        radius: 90,
        label: 'Inspect Simmering Hearth Cauldron',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Simmering Hearth Cauldron',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'A heavy cast-iron cauldron bubbles gently over split birch logs, fragrant with thyme, roasted garlic, and sweet parsnips.\n\n' +
                'Hawke sniffs the steam with an appreciative grin: "No silver cloches, no fussy courses—just good stew ready for whoever walks through the door. I see why Branwen always has so much energy."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Simmering Hearth Cauldron',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A heavy cast-iron cauldron bubbles gently over split birch logs, fragrant with thyme, roasted garlic, and sweet parsnips—always kept warm for hungry travelers returning from the road.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'kitchen_to_main',
        x: 425,
        y: 545,
        radius: 86,
        label: 'Return to Main Hearth',
        onInteract: () => this.transitionToRoom('main_hall', { x: 325, y: 555 }, 'right'),
      }
    );

    return { x: 425, y: 600 };
  }

  // ───────────────────────── ROOM 3: PARENTS' MASTER BEDROOM ─────────────────────────
  private buildParentsBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 170, y: 565 },
      { x: 350, y: 530 },
      { x: 1085, y: 530 },
      { x: 1245, y: 720 },
      { x: 135, y: 720 },
    ];
    this.blockers.push({ x: 465, y: 470, w: 390, h: 120 }); // Carved oak four-poster bed

    this.addWarmGlow(410, 410, 0xffd682, 1.2, 0.34);
    this.addWarmGlow(955, 410, 0xffd682, 1.2, 0.34);
    this.addWarmGlow(1195, 320, 0xfff0be, 2.4, 0.28);

    this.interactives.push(
      {
        id: 'parents_sword_map',
        x: 560,
        y: 595,
        radius: 96,
        label: 'Inspect Aldric\'s Retired Sword & Road Map',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Heirloom Blade & Weathered Map',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Mounted neatly beside a crease-worn map of Teyrnas hangs Aldric Branwen\'s old steel saber, its leather grip polished smooth by decades on the road.\n\n' +
                'Orion whistles softly with genuine respect: "Look at the wear on that hilt—Master Branwen really saw the far corners of the realm before he hung it up."\n\n' +
                'Pemberton inclines his head coolly: "A serviceable road blade. One must respect a man who knew when to trade glory for hearth and kin."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Heirloom Blade & Weathered Map',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Mounted neatly beside a framed, crease-worn map of Teyrnas hangs Aldric Branwen\'s old steel saber from his adventuring youth—its leather grip polished smooth by decades of travel before he settled down to raise a family.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'parents_travel_chest',
        x: 1055,
        y: 580,
        radius: 92,
        label: 'Inspect Adventurer\'s Travel Chest',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Iron-Strapped Travel Chest',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A sturdy oak trunk banded in hammered iron sits beneath the sunlit window, stenciled with faded guild stamps from half a dozen border towns—quiet proof of House Branwen\'s adventurous streak.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'parents_mother_books',
        x: 365,
        y: 575,
        radius: 90,
        label: "Inspect Hazel's Bedside Books & Quiltwork",
        onInteract: () => {
          audioManager.playSfx('click');
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: "Hazel's Reading Stand & Quilt",
            portrait: isLlew ? 'orion' : 'branwen_mother',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? "Beside the warm oil lamp sits a neat stack of Hazel Branwen's favorite herbalists' almanacs and bound meadow poetry, weighted with a brass thimble. Across the four-poster bed lies a hand-stitched crimson-and-cream patchwork quilt.\n\nOrion nods admiringly: \"Good, honest handiwork—that's the sort of quilt meant to last a lifetime.\""
              : "Beside the warm oil lamp sits a neat stack of Hazel Branwen's favorite herbalists' almanacs and bound meadow poetry, weighted with a brass thimble. Across the four-poster bed lies her hand-stitched crimson-and-cream patchwork quilt—the very same red cloth she once used to patch Brent's first coat.",
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'parents_family_portrait',
        x: 820,
        y: 590,
        radius: 92,
        label: 'Inspect Framed Family Keepsake Portrait',
        onInteract: () => {
          audioManager.playSfx('click');
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Branwen Family Keepsake Portrait',
            portrait: isLlew ? 'hawke' : 'brent',
            speakerTone: isLlew ? 'llew' : 'brent',
            body: isLlew
              ? "Tucked beside the right-hand bedside lamp is a small watercolor portrait painted four autumns ago: Aldric grinning with an arm around Hazel, a beaming young Brent holding a wooden practice foil, and a soot-smudged Finch peering proudly through oversized brass goggles.\n\nHawke leans in with a fond grin: \"Hah—even four years back, Finch was already covered in workshop soot.\"\n\nPemberton glances at the frame with quiet, reluctant respect: \"A remarkably close-knit household.\""
              : "Tucked beside the right-hand bedside lamp is a small watercolor portrait painted four autumns ago: Aldric grinning with an arm around Hazel, a beaming teenage Brent holding a wooden practice foil, and a soot-smudged Finch peering proudly through oversized brass goggles.\n\nPath smiles warmly over Brent's shoulder: \"Still my favorite picture of the four of you, Cutlass.\"",
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'parents_window_chair',
        x: 1145,
        y: 635,
        radius: 90,
        label: 'Inspect Sunlit Window & Sewing Chair',
        onInteract: () => {
          audioManager.playSfx('click');
          const isLlew = gameStore.isLlewPartyActive();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Sunlit Window & Sewing Chair',
            portrait: isLlew ? 'orion' : 'path',
            speakerTone: isLlew ? 'llew' : 'path',
            body:
              "Golden afternoon light pours through the tall curtained window across a cushioned parlor chair where Hazel's half-finished linen embroidery hoop rests beside a spool of crimson thread. Beyond the glass, the estate's apple trees sway gently above the meadow bridleway.",
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'parents_to_main',
        x: 205,
        y: 590,
        radius: 86,
        label: 'Return to Main Hearth',
        onInteract: () => this.transitionToRoom('main_hall', { x: 472, y: 545 }, 'down'),
      }
    );

    return { x: 255, y: 615 };
  }

  // ───────────────────────── ROOM 4: BRENT'S BEDROOM ─────────────────────────
  private buildBrentBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 115, y: 665 },
      { x: 360, y: 515 },
      { x: 1030, y: 515 },
      { x: 1135, y: 575 },
      { x: 1270, y: 665 },
      { x: 1290, y: 740 },
      { x: 115, y: 740 },
    ];
    this.blockers.push(
      { x: 110, y: 495, w: 415, h: 145 }, // Bed on left
      { x: 605, y: 495, w: 235, h: 68 }, // Study desk & stool
      { x: 1265, y: 635, w: 105, h: 85 } // Practice rapier rack on far right
    );

    this.addWarmGlow(690, 320, 0xfff0be, 2.5, 0.28);

    this.interactives.push(
      {
        id: 'brent_redcoat_banners',
        x: 935,
        y: 545,
        radius: 96,
        label: 'Inspect Red Coat Banners & Hunter Sketches',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Red Coat Banners & Hunter Wall',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'Crimson pennants hang beside charcoal sketches of storybook Hunters clashing with dragons and specters.\n\n' +
                'Pemberton raises an aristocratic eyebrow: "How earnestly provincial. So this is where Branwen rehearsed all that reckless bravado."\n\n' +
                'Hawke smirks sidelong: "Careful, Pem—if you squint, one of those stick-figure villains looks suspiciously like you."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Red Coat Banners & Hunter Wall',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Crimson pennants of the Red Coats hang proudly beside Brent\'s own childhood charcoal sketches of legendary Hunters facing dragons and spectral wards.\n\n' +
              'Brent grins sheepishly: "Hey—every Hunter starts somewhere, Path! I swore I\'d earn my own red coat before I turned twenty."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      ...(gameStore.isNickActiveInParty() && !this.isNighttimeHomeSequence()
        ? [
            {
              id: 'brent_bed_sleep',
              x: 505,
              y: 575,
              radius: 108,
              label: gameStore.crimsonDuskActive
                ? 'Sleep in Brent\'s Bed (Let Crimson Dusk Pass & Rest)'
                : 'Sleep in Brent\'s Bed (Rest Until Morning)',
              onInteract: () => {
                audioManager.playSfx('click');
                const inDusk = gameStore.crimsonDuskActive;
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent\'s Bed • Rest for the Night',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  body: inDusk
                    ? 'Crimson twilight presses against the bedroom windowpanes, but inside the Branwen home the quilt is warm and safe. Turn in for the night with Path and Nick?\n\nSleeping until morning will let the Crimson Dusk pass and fully restore the entire party\'s HP and WP.'
                    : 'Brent\'s familiar quilted bed is neatly turned down and smelling of cedar and sun-dried linen. Turn in for the night with Path and Nick to rest until morning and fully restore the entire party\'s HP and WP?',
                  actions: [
                    {
                      label: inDusk ? 'Sleep Until Dawn (Clear Crimson Dusk)' : 'Sleep Until Morning',
                      primary: true,
                      onClick: () => {
                        gameEvents.emit('ui:close-dialogue');
                        this.playRestAtHomeBed();
                      },
                    },
                    {
                      label: 'Stay Awake',
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');
                      },
                    },
                  ],
                } as DialoguePayload);
              },
            },
          ]
        : []),
      {
        id: 'brent_adventure_desk',
        x: 725,
        y: 585,
        radius: 96,
        label: 'Inspect Adventure Journals & Maps',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Brent\'s Adventure Desk',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Rolled parchment maps, a brass quill pot, and dog-eared chronicles of Teyrnas\'s great Hunters cover the desk. Dozens of hand-inked notes mark safe roads, ward patterns, and old watchtowers.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'brent_practice_rapiers',
        x: 1225,
        y: 675,
        radius: 105,
        label: 'Inspect Practice Rapier Rack',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Training Rapier Rack',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Notched ash-wood practice rapiers lean neatly beside a spare travel cloak—scarred from countless afternoon sparring sessions with Aldric in the courtyard.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'brent_boomstick_case',
        x: 280,
        y: 645,
        radius: 105,
        label: gameStore.isLlewPartyActive()
          ? 'Inspect Locked Oak Trunk'
          : gameStore.ownedEquipment.has('brents_legendary_boomstick')
            ? 'Inspect Dark Chicken\'s Velvet Weapon Case'
            : 'Open Locked Trunk — Brent\'s Legendary Boomstick',
        onInteract: () => {
          if (gameStore.isLlewPartyActive()) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Locked Brass-Clasped Trunk',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'A heavy, brass-clasped oak weapon case rests tucked beneath a crimson travel blanket at the foot of Brent\'s bed, sealed shut with a sturdy padlock and stamped with a curious feathered-anvil mark.\n\n' +
                'Pemberton folds his arms coolly: "Leave it closed. Whatever eccentric contraption Branwen keeps locked under his bed belongs to him—House Llew does not rifle through another man\'s personal arms."\n\n' +
                'Hawke smirks sidelong as he steps back: "Fine by me. Looks like the sort of thing that\'d singe my eyebrows off anyway."',
              actions: [{ label: 'Leave It Closed', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          if (gameStore.ownedEquipment.has('brents_legendary_boomstick')) {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Velvet-Lined Weapon Case',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'A brass-clasped oak case tucked at the foot of Brent\'s bed, stamped with Dark Chicken\'s feathered anvil mark. A folded note inside still reads: "For Brent—keep the powder dry and the wards bright. — Dark Chicken."',
              actions: [{ label: 'Close Case', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameStore.grantEquipment('brents_legendary_boomstick');
          audioManager.playSfx('victory');
          if (boomstickGlint) {
            boomstickGlint.setVisible(false);
          }
          const boomInter = this.interactives.find((i) => i.id === 'brent_boomstick_case');
          if (boomInter) boomInter.label = 'Inspect Dark Chicken\'s Velvet Weapon Case';
          gameEvents.emit('ui:show-dialogue', {
            speaker: '✦ Found Weapon • Brent\'s Legendary Boomstick!',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Tucked beneath a crimson travel blanket at the foot of the bed rests a brass-clasped oak case. Lifting the lid reveals a gleaming, rune-etched double-barreled arcane blunderbuss!\n\n' +
              'A note signed in crisp ink reads: "Crafted for Brent by Dark Chicken—try not to singe the curtains."\n\n' +
              'Brent lets out a delighted whistle: "Dark Chicken actually finished it! Wait till the road specters get a load of Brent\'s Legendary Boomstick!"\n\n' +
              '✦ Obtained: Brent\'s Legendary Boomstick (+14 ATK, +3 DEF, +20 Max HP, +10 Max WP — Brent Weapon)',
            actions: [
              {
                label: 'Equip on Brent Now',
                primary: true,
                onClick: () => {
                  gameStore.equipItem('brent', 'brents_legendary_boomstick');
                  audioManager.playSfx('victory');
                  gameEvents.emit('ui:close-dialogue');
                },
              },
              {
                label: 'Keep in Pack',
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
        id: 'brent_to_main',
        x: 1135,
        y: 595,
        radius: 96,
        label: this.isNighttimeHomeSequence() ? 'Slip Out to Main Hearth' : 'Leave Brent\'s Bedroom',
        onInteract: () => {
          audioManager.playSfx('click');
          if (this.isNighttimeHomeSequence()) {
            this.transitionToRoom('main_hall', { x: 935, y: 545 }, 'down');
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Bedroom Doorway',
            portrait: 'brent',
            speakerTone: 'brent',
            body: 'Step back out to the Main Hearth, or pop across the hall into Finch\'s room?',
            actions: [
              {
                label: 'Return to Main Hearth',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('main_hall', { x: 935, y: 545 }, 'down');
                },
              },
              {
                label: 'Visit Finch\'s Bedroom',
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('finch_bedroom', { x: 195, y: 610 }, 'right');
                },
              },
              { label: 'Stay Here', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      }
    );

    // Visually tucked right underneath the wooden bed frame in the shadow gap
    const boomstickGlint =
      !gameStore.isLlewPartyActive() && !gameStore.ownedEquipment.has('brents_legendary_boomstick')
        ? this.add
            .image(280, 622, 'sparkle_star')
            .setScale(0.68)
            .setTint(0xffe082)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(640)
        : null;
    if (boomstickGlint) {
      this.tweens.add({
        targets: boomstickGlint,
        scale: { from: 0.52, to: 0.86 },
        alpha: { from: 0.55, to: 1 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    return { x: 1055, y: 615 };
  }

  // ───────────────────────── ROOM 5: FINCH'S BEDROOM ─────────────────────────
  private buildFinchBedroom(): { x: number; y: number } {
    this.walkablePolygon = [
      { x: 165, y: 575 },
      { x: 350, y: 545 },
      { x: 1190, y: 570 },
      { x: 1255, y: 720 },
      { x: 145, y: 720 },
    ];
    this.blockers.push({ x: 875, y: 495, w: 355, h: 105 }); // Finch's bustling invention workbench

    this.addWarmGlow(650, 290, 0xfff0be, 2.5, 0.24);
    this.addWarmGlow(1045, 495, 0xffe49c, 1.5, 0.3);

    // Finch Branwen (younger sister, eccentric inventor with goggles on her head)
    // Hide her bedroom sprite while she is outside in the yard visiting Nick's cart; restore once she returns inside.
    const finchOutInYard =
      gameStore.seenStoryBeats.has('branwen_home_nick_bells_heard') &&
      !gameStore.seenStoryBeats.has('branwen_home_nick_lawn_talk_done');
    const finchX = 820;
    const finchY = 642;
    if (!finchOutInYard) {
      this.add.image(finchX, finchY - 2, 'ground_shadow').setScale(0.96, 0.72).setDepth(finchY - 1);
      if (this.textures.exists('npc_finch_branwen')) {
        this.add.image(finchX, finchY, 'npc_finch_branwen').setOrigin(0.5, 1).setScale(0.45).setDepth(finchY);
      }
      this.finchQuestMarker = this.createStoryQuestBadge(
        finchX,
        finchY - 232,
        gameStore.isLlewPartyActive()
          ? gameStore.seenStoryBeats.has('llew_story_finch_prototype_accepted')
            ? 'The Barrier & Prototype'
            : 'House & Honor'
          : 'Home Sweet Home',
        4400,
        this.shouldShowFinchQuestMarker()
      );
      this.blockers.push({ x: finchX - 18, y: finchY - 16, w: 36, h: 24 });
      this.interactives.push({
        id: 'finch_branwen',
        x: finchX,
        y: finchY + 10,
        radius: 92,
        label: 'Speak with Finch Branwen',
        onInteract: () => this.openFinchDialogue(),
      });
    }

    this.interactives.push(
      {
        id: 'finch_workbench',
        x: 1045,
        y: 625,
        radius: 112,
        label: 'Use Finch\'s Tinkerer\'s Workbench',
        onInteract: () => {
          audioManager.playSfx('click');
          gameStore.seenStoryBeats.add('finch_workbench_unlocked');
          void gameStore.saveNow();
          gameEvents.emit('ui:open-tinker-workbench');
        },
      },
      {
        id: 'finch_neat_half',
        x: 410,
        y: 590,
        radius: 96,
        label: 'Inspect Canopy Bed & Vanity Mirror',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Neat Noble-Girl Corner',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'A spotless floral quilt, ruffled white canopy drapes, lace pillows, and a tidy oak vanity stand in immaculate contrast to the brass gearwork clutter beginning literally two paces to the right.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'finch_to_main',
        x: 190,
        y: 605,
        radius: 88,
        label: 'Leave Finch\'s Bedroom',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Bedroom Doorway',
            portrait: 'brent',
            speakerTone: 'brent',
            body: 'Head back to the Main Hearth, or cross the hall to Brent\'s bedroom?',
            actions: [
              {
                label: 'Return to Main Hearth',
                primary: true,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('main_hall', { x: 935, y: 545 }, 'down');
                },
              },
              {
                label: 'Visit Brent\'s Bedroom',
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  this.transitionToRoom('brent_bedroom', { x: 1055, y: 615 }, 'left');
                },
              },
              { label: 'Stay Here', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      }
    );

    return { x: 255, y: 625 };
  }

  // ───────────────────────── ROOM 6: EXTERIOR GROUNDS & LAWN ─────────────────────────
  private sparringDummySprite: Phaser.GameObjects.Image | null = null;

  private buildExteriorGrounds(): { x: number; y: number } {
    this.sparringDummySprite = null;
    // Generous open lawn & long cobblestone driveway leading up to the family manor house,
    // reaching right up to the old oak tree swing on the left and the timber stables on the right.
    this.walkablePolygon = [
      { x: 64, y: 742 }, // Wide cobblestone driveway entrance (bottom-left)
      { x: 64, y: 555 }, // Generous clearance past the lower garden beds
      { x: 135, y: 495 }, // Near garden beds & old oak tree
      { x: 245, y: 446 }, // Right beneath the oak tree & swing
      { x: 385, y: 432 },
      { x: 645, y: 425 }, // Manor arched front door threshold
      { x: 965, y: 435 }, // Lawn approaching the family stables
      { x: 1115, y: 388 }, // Grassy yard directly in front of the timber stables
      { x: 1315, y: 412 }, // Right front of the stables stalls
      { x: 1315, y: 505 },
      { x: 1265, y: 742 }, // Past the little lilypad pond & garden hedges
    ];

    this.blockers.push(
      { x: 1020, y: 525, w: 280, h: 110 } // Little garden pond water surface
    );

    // Courtyard Sparring Dummy & Wooden Training Rack on the sunlit lawn
    const dummyX = 758;
    const dummyY = 588;
    this.add.image(dummyX, dummyY - 2, 'ground_shadow').setScale(1.38, 0.72).setDepth(dummyY - 2);
    if (this.textures.exists('props_sparring_dummy')) {
      this.sparringDummySprite = this.add
        .image(dummyX, dummyY, 'props_sparring_dummy')
        .setOrigin(0.5, 0.92)
        .setScale(0.32)
        .setDepth(dummyY);
    }
    this.blockers.push({ x: dummyX - 44, y: dummyY - 34, w: 88, h: 36 });

    // Visual Winner's Ribbon trophy mounted on the Branwen Stables post once Brent beats Finch
    if (gameStore.horseRaceWins > 0) {
      const rx = 1225;
      const ry = 365;
      const ribbon = this.add.container(rx, ry).setDepth(455);
      const tailL = this.add.polygon(-6, 18, [0, 0, -9, 22, -2, 18, 3, 22], 0xa82626).setStrokeStyle(1.2, 0x5c1414);
      const tailR = this.add.polygon(6, 18, [0, 0, -3, 22, 2, 18, 9, 22], 0xa82626).setStrokeStyle(1.2, 0x5c1414);
      const outer = this.add.circle(0, 0, 14, 0xb82929).setStrokeStyle(2, 0xe8c468);
      const inner = this.add.circle(0, 0, 9, 0xf2d179).setStrokeStyle(1.2, 0x8a5b1e);
      const countTxt = this.add
        .text(0, 0, `${gameStore.horseRaceWins}`, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '12px',
          color: '#3b1c0a',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      const badgeTxt = this.add
        .text(0, -22, "Winner's Ribbon", {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: '11px',
          color: '#fff4d2',
          backgroundColor: 'rgba(42, 22, 14, 0.84)',
          padding: { x: 6, y: 2 },
          stroke: '#1a0d08',
          strokeThickness: 2,
        })
        .setOrigin(0.5, 1);
      ribbon.add([tailL, tailR, outer, inner, countTxt, badgeTxt]);
    }

    this.addWarmGlow(655, 315, 0xfff2c2, 2.8, 0.24); // Bright afternoon sky & manor eaves
    this.addWarmGlow(1055, 620, 0xdcf4ff, 1.5, 0.22); // Pond sunlit shimmer

    // Once the jingling bells / Finch exit beat has occurred, Nick and Barley wait on the lawn beside the driveway.
    // On the morning after Nick's reveal, his cart is mysteriously missing (Barley and revealed Nick remain!).
    // Once the party leaves with Nick for the South Road, Nick and Barley are no longer waiting in the yard.
    const nickDepartedForSouthRoad =
      gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done') ||
      gameStore.seenStoryBeats.has('southern_road_arrived_intro');
    if (gameStore.seenStoryBeats.has('branwen_home_nick_bells_heard') && !nickDepartedForSouthRoad) {
      const cartMissingMorning = gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active');
      const nickRevealed = gameStore.seenStoryBeats.has('branwen_home_nick_face_revealed');
      const cartX = 515;
      const cartY = 660;
      if (!cartMissingMorning) {
        this.add.image(cartX, cartY - 2, 'ground_shadow').setScale(1.45, 0.82).setDepth(cartY - 2);
        const wagonTex =
          nickRevealed && this.textures.exists('props_merchant_wagon_empty')
            ? 'props_merchant_wagon_empty'
            : 'props_merchant_wagon';
        if (this.textures.exists(wagonTex)) {
          this.lawnCartSprite = this.add
            .image(cartX, cartY, wagonTex)
            .setOrigin(0.5, 0.94)
            .setScale(0.36)
            .setDepth(cartY);
        }
        this.addWarmGlow(cartX - 58, cartY - 72, 0xffd782, 0.95, 0.34);
        this.addWarmGlow(cartX + 54, cartY - 82, 0xffd782, 0.95, 0.34);
        this.blockers.push({ x: cartX - 78, y: cartY - 38, w: 156, h: 46 });
      }

      // Barley the piebald draft horse remains calmly grazing on the lawn
      const barleyX = 395;
      const barleyY = 668;
      this.add.image(barleyX, barleyY - 2, 'ground_shadow').setScale(1.18, 0.64).setDepth(barleyY - 2);
      if (this.textures.exists('props_cart_horse')) {
        this.add
          .image(barleyX, barleyY, 'props_cart_horse')
          .setOrigin(0.5, 0.92)
          .setScale(0.38)
          .setDepth(barleyY);
      }
      this.blockers.push({ x: barleyX - 34, y: barleyY - 20, w: 68, h: 24 });

      // Before Nick's reveal, disguised Nick is already seated at his merchant wagon (no duplicate sprite!).
      // Once revealed (or on the morning after), Nick stands beside the clean wagon/Barley in his revealed peddler attire.
      const nickX = 602;
      const nickY = 676;
      if (nickRevealed) {
        this.add.image(nickX, nickY - 2, 'ground_shadow').setScale(0.74, 0.52).setDepth(nickY - 2);
        const nickTex = this.textures.exists('npc_nick_revealed') ? 'npc_nick_revealed' : 'npc_nick';
        this.lawnNickSprite = this.add
          .image(nickX, nickY, nickTex)
          .setOrigin(0.5, 1)
          .setScale(getNickScaleForHeight(nickTex, 350 * 0.39 * this.getHomeScaleMult() * 0.88))
          .setDepth(nickY);
        this.addWarmGlow(nickX, nickY - 84, 0xffbe4a, 0.9, 0.34);
        this.blockers.push({ x: nickX - 18, y: nickY - 14, w: 36, h: 20 });
      }

      // Story Quest badge: over the wagon itself before reveal, and over revealed Nick afterward
      const afternoonTalkDone = gameStore.seenStoryBeats.has('branwen_home_nick_lawn_talk_done');
      const nightMeetingPending =
        gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
        !gameStore.seenStoryBeats.has('branwen_home_nick_night_story_done');
      const morningNickPending =
        this.areAllMorningFarewellsDone() &&
        !gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done');
      const showNickMarker = !afternoonTalkDone || nightMeetingPending || morningNickPending;
      const markerX = nickRevealed ? nickX : cartX + 20;
      const markerY = nickRevealed ? nickY - 142 : cartY - 178;
      this.nickQuestMarker = this.createStoryQuestBadge(markerX, markerY, 'Home Sweet Home', 4400, showNickMarker);

      // Finch excitedly browsing Nick's cart until she walks inside with her new gadget parts
      if (!afternoonTalkDone) {
        const fx = 648;
        const fy = 666;
        this.lawnFinchShadow = this.add
          .image(fx, fy - 2, 'ground_shadow')
          .setScale(0.68, 0.48)
          .setDepth(fy - 2);
        if (this.textures.exists('npc_finch_branwen')) {
          this.lawnFinchSprite = this.add
            .sprite(fx, fy, 'npc_finch_branwen')
            .setOrigin(0.5, 1)
            .setScale(0.23)
            .setDepth(fy);
        }
      }

      this.interactives.push(
        {
          id: 'ext_nick_cart',
          x: nickRevealed ? nickX : cartX + 24,
          y: nickRevealed ? nickY + 4 : cartY + 12,
          radius: nickRevealed ? 108 : 132,
          label: cartMissingMorning ? 'Speak with Nick in the Yard' : 'Speak with Nick at His Wagon',
          onInteract: () => this.openLawnNickDialogue(),
        },
        {
          id: 'ext_barley_horse',
          x: barleyX,
          y: barleyY + 4,
          radius: 82,
          label: 'Pat Barley the Draft Horse',
          onInteract: () => {
            audioManager.playSfx('horse_nicker');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Barley • Nick\'s Draft Horse',
              portrait: 'barley_horse',
              speakerTone: 'brent',
              body:
                'Barley gives a soft, contented snort and bumps his velvet muzzle affectionately against Brent\'s shoulder, brass harness bells chiming faintly as he nibbles a tuft of Branwen clover.',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
          },
        }
      );
    }

    this.interactives.push(
      {
        id: 'ext_front_door',
        x: 580,
        y: 428,
        radius: 90,
        label: 'Enter the Family Home',
        onInteract: () => this.transitionToRoom('main_hall', { x: 688, y: 660 }, 'up'),
      },
      {
        id: 'ext_sparring_dummy',
        x: dummyX - 18,
        y: dummyY + 8,
        radius: 96,
        label: 'Practice at the Sparring Dummy & Training Rack',
        onInteract: () => this.openSparringDummyMenu(),
      },
      {
        id: 'ext_tree_swing',
        x: 278,
        y: 458,
        radius: 92,
        label: 'Inspect the Old Oak Tree Swing',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Oak Tree Swing',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'A weathered oak plank hangs from thick braided ropes beneath the spreading boughs of the lawn\'s oldest tree.\n\n' +
                'Pemberton eyes the rope swing with aloof amusement: "A plank tied to an oak branch... delightfully rustic, I suppose. Though I fail to see the appeal when one has a proper dressage paddock."\n\n' +
                'Orion chuckles warmly, giving the rope a gentle tug: "I don\'t know, Pem—looks like a grand way to spend a summer afternoon."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Oak Tree Swing',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'A weathered oak plank hangs from thick braided ropes beneath the spreading boughs of the lawn\'s oldest tree.\n\n' +
              'A fond smile crosses Brent\'s face as he gives the rope a gentle nudge: "We used to see who could swing high enough to brush the lowest branches—right up until Finch tried strapping a wind-up propeller to the seat."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'ext_garden',
        x: 265,
        y: 535,
        radius: 64,
        label: 'Inspect the Well-Cared-For Garden',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive()) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hazel\'s Herb & Flower Garden',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'Neat stone-bordered beds overflow with blooming lavender, sweet rosemary, marigolds, and plump kitchen vegetables—tended by hand rather than by a retinue of estate groundsmen.\n\n' +
                'Pemberton glances over the rustic stone borders with a faint, approving nod: "Unpretentious, certainly—yet tended with surprising discipline for a country plot."\n\n' +
                'Hawke grins softly, inhaling the rosemary: "Careful, Pem—you\'re one compliment away from admitting you actually like it here."',
              actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
            } as DialoguePayload);
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Hazel\'s Herb & Flower Garden',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Neat stone-bordered beds overflow with blooming lavender, sweet rosemary, marigolds, and plump kitchen vegetables—clearly tended every morning with patient, loving care.\n\n' +
              'Path inhales softly: "Your mother\'s herb rows look healthier than any apothecary\'s in the entire province."',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      // ── 4 Hidden Garden Discoveries & Warm Family Lore Notes (B Story only — hidden in L Story!) ──
      ...(!gameStore.isLlewPartyActive()
        ? [
            {
              id: 'ext_garden_herb_pouch',
              x: 240,
              y: 560,
              radius: 66,
              label: gameStore.discoveredSites.has('home_garden_herb_pouch')
                ? 'Inspect Rosemary Herb Patch'
                : 'Search Beneath the Rosemary Bush',
              onInteract: () => {
                const alreadyFound = gameStore.discoveredSites.has('home_garden_herb_pouch');
                if (!alreadyFound) {
                  gameStore.discoveredSites.add('home_garden_herb_pouch');
                  gameStore.stats.potions += 2;
                  gameStore.ingredients.moonleaf += 3;
                  gameStore.ingredients.briarberry += 2;
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  audioManager.playSfx('heal');
                } else {
                  audioManager.playSfx('click');
                }
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Hidden Herb Patch Cache',
                  portrait: 'branwen_mother',
                  speakerTone: 'brent',
                  body: alreadyFound
                    ? 'The fragrant rosemary bush rustles gently in the sunlit breeze. Hazel\'s little wax-paper note still makes Brent smile: "Never set out on a long road with an empty satchel."'
                    : 'Tucked neatly beneath the thickest rosemary stems rests a waxed-linen apothecary bundle tied with kitchen twine. Inside are freshly corked vials, crisp garden herbs, and a folded slip in Hazel\'s warm handwriting:\n\n' +
                      '"For muddy boots, scraped elbows, and late-night campfires—never set out on a long road with an empty satchel. Take what you need, sweetheart. — Mom"\n\n' +
                      '✦ Discovered +2 Traveler\'s Cordials, +3 Moonleaf & +2 Briarberries!',
                  actions: [{ label: alreadyFound ? 'Step Back' : 'Tuck Into Satchel', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
            {
              id: 'ext_garden_stone_journal',
              x: 435,
              y: 705,
              radius: 68,
              label: gameStore.discoveredSites.has('home_garden_stone_journal')
                ? 'Re-read Weathered Tin Box Letter'
                : 'Examine Weathered Tin Box by the Stone Wall',
              onInteract: () => {
                const alreadyFound = gameStore.discoveredSites.has('home_garden_stone_journal');
                if (!alreadyFound) {
                  gameStore.discoveredSites.add('home_garden_stone_journal');
                  gameStore.stats.xp += 25;
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  audioManager.playSfx('heal');
                } else {
                  audioManager.playSfx('click');
                }
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Weathered Tin Box • Aldric\'s Travel Note',
                  portrait: 'branwen_father',
                  speakerTone: 'brent',
                  body:
                    'Wedged dry and snug between two mossy stones along the lower garden wall sits a painted biscuit tin holding a folded charcoal sketch of a leaky river ferry and a note in Aldric\'s bold, looping ink:\n\n' +
                    '"Spring, Nineteen Years Past — Traded our last copper for passage across the Greenwater, outran a summer squall with two saddlebags of wild plums, and promised Hazel that one day we\'d build a home with a roof that never drips and a garden wide enough to feed every weary traveler who wanders up our lane."' +
                    (alreadyFound ? '' : '\n\n✦ Warm Family Lore Discovered (+25 XP)!'),
                  actions: [{ label: 'Return Tin to the Stones', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
            {
              id: 'ext_garden_hedge_charm',
              x: 755,
              y: 468,
              radius: 66,
              label: gameStore.discoveredSites.has('home_garden_hedge_charm')
                ? 'Inspect Sunlit Porch Hedge'
                : 'Check the Sunlit Hedge by the Porch',
              onInteract: () => {
                const alreadyFound = gameStore.discoveredSites.has('home_garden_hedge_charm');
                if (!alreadyFound) {
                  gameStore.discoveredSites.add('home_garden_hedge_charm');
                  gameStore.grantEquipment('sunlit_clover_locket');
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  audioManager.playSfx('heal');
                } else {
                  audioManager.playSfx('click');
                }
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Sunlit Hedge Keepsake • Childhood Blueprint',
                  portrait: 'finch_branwen',
                  speakerTone: 'brent',
                  body: alreadyFound
                    ? 'Warm afternoon light filters through the neatly trimmed hedge beside the stone foundation where Finch once hid her childhood inventions.'
                    : 'Something brass glints among the clover beneath the hedge beside the front stonework! Wrapped in a smudged childhood blueprint scrap is a tiny resin-sealed locket enclosing a pressed four-leaf clover. The scrap reads:\n\n' +
                      '"Emergency Luck Charm (Prototype #4) — Weatherproof brass casing, guaranteed at least 40% luckier than whatever boots you\'re wearing. If you found this, you\'re officially allowed to borrow it on big adventures!"\n\n' +
                      '✦ Discovered Trinket: Sunlit Clover Locket (+3 ATK, +3 DEF, +16 Max HP, +8 Max WP)!',
                  actions: [{ label: alreadyFound ? 'Step Back' : 'Keep the Locket', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
            {
              id: 'ext_garden_pond_carving',
              x: 1195,
              y: 708,
              radius: 74,
              label: gameStore.discoveredSites.has('home_garden_pond_carving')
                ? 'Re-read Carved Hedge Marker'
                : 'Read the Carved Marker by the Garden Hedges',
              onInteract: () => {
                const alreadyFound = gameStore.discoveredSites.has('home_garden_pond_carving');
                if (!alreadyFound) {
                  gameStore.discoveredSites.add('home_garden_pond_carving');
                  gameStore.stats.revivalTonics += 1;
                  gameStore.stats.xp += 25;
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  audioManager.playSfx('heal');
                } else {
                  audioManager.playSfx('click');
                }
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Carved River Stone • Family Time Capsule',
                  portrait: 'duo',
                  speakerTone: 'brent',
                  body:
                    'Half-hidden by wild clover and the lush garden hedges beyond the lilypad pond rests a small, hand-chiselled river stone beside a waxed glass bottle. Inside lies a dry parchment signed by all four members of the household ten summers ago:\n\n' +
                    '"To whoever opens this when the apple trees grow tall — remember the rainy afternoon we rescued three soaked barn swallows from the chimney, baked six wildly crooked apple tarts, and promised our hearth would always keep an extra chair for any friend who needed shelter."' +
                    (alreadyFound ? '' : '\n\n✦ Warm Family Lore Discovered (+25 XP & +1 Revival Tonic tucked in the jar)!'),
                  actions: [{ label: 'Re-cork the Bottle Gently', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
          ]
        : []),
      {
        id: 'ext_stables',
        x: 1195,
        y: 435,
        radius: 108,
        label: gameStore.crimsonDuskActive
          ? 'Family Stables (Racing Closed)'
          : gameStore.isLlewPartyActive()
            ? 'Visit the Family Stables & Challenge Finch to a Race'
            : gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
                !gameStore.seenStoryBeats.has('branwen_home_nick_night_story_done')
              ? 'Family Stables (Closed for the Night)'
              : gameStore.horseRaceWins > 0
                ? `Family Stables • Winner's Ribbon (${gameStore.horseRaceWins} ${gameStore.horseRaceWins === 1 ? 'Win' : 'Wins'})`
                : 'Visit the Family Stables & Race Course',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.crimsonDuskActive) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Family Stables • Racing Closed',
              portrait: gameStore.isLlewPartyActive() ? 'hawke' : 'brent',
              speakerTone: gameStore.isLlewPartyActive() ? 'llew' : 'brent',
              body:
                'The timber stable doors are bolted tight and the horses are sheltered safely in their straw-lined stalls while the crimson twilight hangs over the meadow.\n\n' +
                'Horse racing is closed until the dusk passes.',
              actions: [
                {
                  label: 'Step Back',
                  primary: true,
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
            return;
          }
          if (gameStore.isLlewPartyActive()) {
            const launchLlewRace = (difficulty: 'easy' | 'medium' | 'hard') => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              if (this.transitioning) return;
              this.transitioning = true;
              this.cameras.main.fadeOut(240, 14, 12, 10);
              this.time.delayedCall(250, () => {
                this.scene.start('HorseRaceScene', {
                  returnRoom: 'exterior_grounds',
                  returnPos: this.returnPos,
                  spawnPos: { x: 1185, y: 445 },
                  facing: 'down',
                  difficulty,
                });
              });
            };
            const treats = gameStore.honeyedOatTreats;
            const llewActions: DialoguePayload['actions'] = [
              {
                label: 'Hawke: Challenge Finch to a Race!',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Hawke & Finch • Meadow Derby Challenge',
                    portrait: 'finch_branwen',
                    speakerTone: 'llew',
                    body:
                      'Finch vaults neatly into her palomino\'s saddle, tapping her brass goggles down with an amused smirk.\n\n' +
                      '"Big talk for a noble boy in polished boots, Hawke Llew! Let\'s see if that sleek black courser of yours can keep up with a real country bridleway—beat me and I\'ll hand over something special from my workshop instead of a dusty ribbon. Pick the course!"\n\n' +
                      'Hawke swings onto Cinder with a lopsided, slightly flustered grin: "Just try not to swallow too much of Cinder\'s dust, Miss Branwen!"\n\n' +
                      '• Easy (8,400m) — Relaxed meadow sprint; Finch rides casually.\n' +
                      '• Medium (10,800m) — Classic estate derby; Finch rides competitively.\n' +
                      '• Hard (13,800m) — Long championship run; Finch rides at full throttle and vaults hurdles cleanly!',
                    actions: [
                      { label: 'Easy — Short Sprint (8,400m)', onClick: () => launchLlewRace('easy') },
                      { label: 'Medium — Classic Derby (10,800m)', primary: true, onClick: () => launchLlewRace('medium') },
                      { label: 'Hard — Championship Run (13,800m)', onClick: () => launchLlewRace('hard') },
                      { label: 'Not Right Now', onClick: () => gameEvents.emit('ui:close-dialogue') },
                    ],
                  } as DialoguePayload);
                },
              },
            ];
            if (treats > 0) {
              llewActions.push({
                label: `Feed Cinder a Honeyed Oat Treat (${treats} left)`,
                onClick: () => {
                  audioManager.playSfx('heal');
                  gameStore.honeyedOatTreats = Math.max(0, gameStore.honeyedOatTreats - 1);
                  const bondRes = gameStore.addMountBond('sullivan', 6);
                  void gameStore.saveNow();
                  gameStore.emitHudUpdate();
                  gameEvents.emit('ui:show-dialogue', {
                    speaker: 'Branwen Stables • Honeyed Oat Treat',
                    portrait: 'hawke',
                    speakerTone: 'llew',
                    body: bondRes.bond
                      ? `Cinder crunches the warm sugar-glazed oat treat eagerly, nudging Hawke's shoulder with a happy nicker! (+14 Horse Bond • Tier: ${bondRes.bond.tierName})`
                      : `Cinder crunches the warm Honeyed Oat Treat happily, ears pricked bright! (${gameStore.honeyedOatTreats} treats remaining)`,
                    actions: [{ label: 'Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                  } as DialoguePayload);
                },
              });
            }
            llewActions.push({ label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') });
            audioManager.pushFinchTheme('dialogue');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Branwen Family Stables • Hawke\'s Challenge',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'The modest timber stable smells of cedar shavings and sweet hay. Sovereign, Ironwood, and Cinder stand restless by the paddock rail while Finch leans over the fence beside her golden palomino.\n\n' +
                'Pemberton smooths his cuff with aloof poise: "Modest timberwork, certainly—yet cleaner and better kept than half the roadside post-stables in the valley."\n\n' +
                'Hawke immediately straightens his collar, patting Cinder\'s neck with a cocky (and slightly nervous) grin: "Say, Finch—care to test that palomino against Cinder down the meadow lane? Fair warning, House Llew doesn\'t breed slow horses."\n\n' +
                'Finch raises an eyebrow with a playful spark: "Oh? Careful what you wish for, Llew—I\'ve never lost a sprint on my own grass!"',
              actions: llewActions,
            } as DialoguePayload);
            return;
          }
          const isNightClosed =
            gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
            !gameStore.seenStoryBeats.has('branwen_home_nick_night_story_done');
          if (isNightClosed) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Branwen Family Stables • Closed for the Night',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'The timber stable doors are latched shut for the night, and the horses are resting quietly in their straw-lined stalls while moonlight washes over the empty meadow race lane.\n\n' +
                'Horse races are closed until morning—Nick is waiting by his wagon on the lawn.',
              actions: [
                {
                  label: 'Step Back',
                  primary: true,
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
            return;
          }
          const wins = gameStore.horseRaceWins;
          const treats = gameStore.honeyedOatTreats;
          const wonBefore = wins > 0 || gameStore.discoveredSites.has('home_horse_race_won');
          const trophyLine =
            wins > 0
              ? `\n\n🏆 Winner's Ribbon Trophy: Mounted proudly on the stable post — ${wins} Derby ${wins === 1 ? 'Victory' : 'Victories'} over Finch!` +
                (treats > 0 ? `\n🍯 Honeyed Oat Treats in Satchel: ${treats}` : '')
              : '';
          const launchRace = (difficulty: 'easy' | 'medium' | 'hard') => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            if (this.transitioning) return;
            this.transitioning = true;
            this.cameras.main.fadeOut(240, 14, 12, 10);
            this.time.delayedCall(250, () => {
              this.scene.start('HorseRaceScene', {
                returnRoom: 'exterior_grounds',
                returnPos: this.returnPos,
                spawnPos: { x: 1185, y: 445 },
                facing: 'down',
                difficulty,
              });
            });
          };
          const actions: DialoguePayload['actions'] = [
            {
              label: 'Race Finch on Horseback!',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Estate Meadow Derby • Choose Difficulty',
                  portrait: 'finch_branwen',
                  speakerTone: 'brent',
                  body:
                    'Finch swings into her palomino\'s saddle with a mischievous grin, tapping her brass goggles down.\n\n' +
                    '"Pick the course length, Brent—how hard do you want me to ride?"\n\n' +
                    '• Easy (8,400m) — Relaxed meadow sprint; Finch rides casually.\n' +
                    '• Medium (10,800m) — Classic estate derby; Finch rides competitively.\n' +
                    '• Hard (13,800m) — Long championship run; Finch rides at full throttle and vaults hurdles cleanly!',
                  actions: [
                    { label: 'Easy — Short Sprint (8,400m)', onClick: () => launchRace('easy') },
                    { label: 'Medium — Classic Derby (10,800m)', primary: true, onClick: () => launchRace('medium') },
                    { label: 'Hard — Championship Run (13,800m)', onClick: () => launchRace('hard') },
                    { label: 'Not Right Now', onClick: () => gameEvents.emit('ui:close-dialogue') },
                  ],
                } as DialoguePayload);
              },
            },
          ];
          if (treats > 0) {
            actions.push({
              label: `Feed Honeyed Oat Treat (${treats} left)`,
              onClick: () => {
                audioManager.playSfx('heal');
                gameStore.honeyedOatTreats = Math.max(0, gameStore.honeyedOatTreats - 1);
                const bondRes = gameStore.addMountBond('brent', 6);
                void gameStore.saveNow();
                gameStore.emitHudUpdate();
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Family Stables • Honeyed Oat Treat',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  body: bondRes.bond
                    ? `Your horse crunches the warm sugar-glazed oat treat eagerly, nudging Brent's shoulder with a happy nicker! (+14 Horse Bond • Tier: ${bondRes.bond.tierName})`
                    : `The estate chestnut crunches the warm Honeyed Oat Treat happily, ears pricked bright and spirits soaring! (${gameStore.honeyedOatTreats} treats remaining)`,
                  actions: [{ label: 'Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            });
          }
          actions.push({
            label: 'Maybe Later',
            onClick: () => gameEvents.emit('ui:close-dialogue'),
          });

          audioManager.pushFinchTheme('dialogue');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Family Stables • Sibling Meadow Derby',
            portrait: 'finch_branwen',
            speakerTone: 'brent',
            body:
              'The modest timber stable smells of clean cedar shavings and sweet hay. Just outside the rail, two spirited estate horses—a chestnut and a golden palomino—stand saddled and eager.\n\n' +
              'Finch leans over the paddock fence, tapping her brass goggles with a mischievous grin: ' +
              (wonBefore
                ? '"Back for a rematch? I tuned the palomino\'s saddle straps since last time—care to race down the meadow bridleway for Coin and Honeyed Oat Treats?"'
                : '"Hey! Before you head back onto the road, how about a quick race down the meadow bridleway—just like old times? Beat me and I\'ll even hand over my Brass-Clockwork Spur prototype!"') +
              trophyLine,
            actions,
          } as DialoguePayload);
        },
      },
      {
        id: 'ext_pond',
        x: 915,
        y: 625,
        radius: 96,
        label: 'Inspect the Little Garden Pond',
        onInteract: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Sunlit Garden Pond',
            portrait: 'path',
            speakerTone: 'path',
            body:
              'Clear spring water ripples gently beneath drifting lily pads and slender reeds along the mossy stones. Tiny dragonflies skim across the surface in the warm afternoon light.',
            actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      },
      {
        id: 'ext_driveway',
        x: 240,
        y: 705,
        radius: 116,
        label:
          gameStore.isLlewPartyActive() || gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done')
            ? 'Head West onto the Southern Road'
            : 'Look Down the Long Estate Driveway',
        onInteract: () => {
          audioManager.playSfx('click');
          if (gameStore.isLlewPartyActive() || gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done')) {
            if (this.transitioning) return;
            this.transitioning = true;
            this.cameras.main.fadeOut(300, 12, 10, 8);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
              this.scene.start('SouthernRoadScene', {
                entry: 'homestead_east',
                facing: 'left',
              });
            });
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Long Estate Driveway',
            portrait: 'duo',
            speakerTone: 'brent',
            body:
              'A long, winding cobblestone driveway stretches down from the family home\'s front door toward the sunlit green hills beyond the estate.\n\n' +
              'You glance down the quiet lane: "We should catch our breath and enjoy the grounds with the family before we set back out onto the road."',
            actions: [{ label: 'Stay on the Grounds', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
          } as DialoguePayload);
        },
      }
    );

    return { x: 655, y: 490 };
  }

  private shouldShowMotherQuestMarker(): boolean {
    if (gameStore.isLlewPartyActive()) return false;
    const feastPending =
      gameStore.seenStoryBeats.has('branwen_home_welcome_seen') &&
      !gameStore.seenStoryBeats.has('branwen_home_feast_done');
    const morningFarewellPending =
      gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_farewell_mom_done');
    return feastPending || morningFarewellPending;
  }

  private shouldShowFatherQuestMarker(): boolean {
    if (gameStore.isLlewPartyActive()) return false;
    return (
      gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_farewell_dad_done')
    );
  }

  private shouldShowFinchQuestMarker(): boolean {
    if (gameStore.isLlewPartyActive()) {
      const seen = gameStore.seenStoryBeats;
      const needsAccept =
        seen.has('llew_story_barrier_inspected') && !seen.has('llew_story_finch_prototype_accepted');
      const readyToCraft =
        seen.has('llew_story_finch_prototype_accepted') &&
        seen.has('llew_story_comp_capacitor') &&
        seen.has('llew_story_comp_core') &&
        seen.has('llew_story_comp_coil') &&
        !seen.has('llew_story_ward_breaker_crafted');
      return needsAccept || readyToCraft;
    }
    return (
      gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_farewell_finch_done')
    );
  }

  private areAllMorningFarewellsDone(): boolean {
    return (
      gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active') &&
      gameStore.seenStoryBeats.has('branwen_home_farewell_mom_done') &&
      gameStore.seenStoryBeats.has('branwen_home_farewell_dad_done') &&
      gameStore.seenStoryBeats.has('branwen_home_farewell_finch_done')
    );
  }

  private createStoryQuestBadge(
    x: number,
    y: number,
    questTitle: string,
    depth = 4400,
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

  // ───────────────────────── FAMILY DIALOGUES & PIANO ─────────────────────────
  private triggerWelcomeHomeDialogue(): void {
    gameStore.seenStoryBeats.add('branwen_home_welcome_seen');
    void gameStore.saveNow();
    gameStore.emitHudUpdate();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hazel Branwen • Branwen Home',
      portrait: 'branwen_mother',
      speakerTone: 'brent',
      body:
        'As the oak door swings open into the warm, sunlit parlor, Hazel Branwen lights up immediately and hurries forward to wrap both Brent and Path in welcoming embraces.\n\n' +
        '"Brent! Oh, look at you—home at last! And Path, dear, how wonderful to see you again! Come right in out of the draft; there is fresh bread and berry pie waiting in the kitchen, and I won\'t hear a word of argument until you\'ve both eaten."',
      actions: [
        {
          label: 'Hear Aldric Branwen',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Aldric Branwen • Branwen Home',
              portrait: 'branwen_father',
              speakerTone: 'brent',
              body:
                'Aldric steps up with a hearty, weathered grin, clapping a sturdy hand onto Brent\'s shoulder before offering Path an equally warm handshake.\n\n' +
                '"Good to have you under our roof again, son—and always a pleasure, Path. Don\'t mind the road dust; a magic user who keeps my boy out of trouble is family in this house. Set your packs down, play a tune on the piano if you like, and make yourselves at home—Finch is tucked away in her room tinkering as usual!"',
              actions: [
                {
                  label: 'Hear Hazel\'s Invitation',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Hazel Branwen • Branwen Home',
                      portrait: 'branwen_mother',
                      speakerTone: 'brent',
                      body:
                        'Hazel clasps her hands together with a fond, glowing smile.\n\n' +
                        '"Take all the time you need to unwind, boys—visit Finch, check on your rooms, or stretch your legs out on the lawn. Whenever you\'re done making yourselves at home, come right back to me and I\'ll make a proper welcome-home feast for the whole family!"\n\n' +
                        '✦ Story Quest Updated: Home Sweet Home — Return to Hazel Branwen when you\'re ready for the welcome-home feast.',
                      actions: [
                        {
                          label: 'Explore the Branwen Home',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            this.motherQuestMarker?.setVisible(this.shouldShowMotherQuestMarker());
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

  private openFatherDialogue(): void {
    audioManager.playSfx('click');
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Aldric Branwen • Red Sky Over the Homestead',
        portrait: 'branwen_father',
        speakerTone: 'brent',
        body:
          'Aldric stands near the shuttered parlor window, his mug untouched as crimson twilight bleeds through the glass.\n\n' +
          '"I’ve lived in Briarhollow my whole life, Brent, and I have never seen a Crimson Dusk refuse to break like this. It’s been hanging heavy over the hills without letting up for a single hour.\n\n' +
          'Your mother and I are keeping the hearthlit and the shutters barred—just promise me you, Path, and Nick watch your backs out there."',
        actions: [{ label: '"We’ll end this, Dad."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      if (gameStore.isPembertonAbsent()) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Aldric Branwen • Quiet Concern',
          portrait: 'branwen_father',
          speakerTone: 'brent',
          body:
            'Aldric sets down his mug beside the hearth, his easy smile fading as his eyes glance past Orion and Hawke toward the empty doorway behind them.\n\n' +
            '"Hold on a moment, lads... where\'s your older brother? Pemberton\'s not riding with you two today? You both look like you haven\'t slept in days—is he alright?"\n\n' +
            'Orion and Hawke trade a brief, guarded glance. Orion clears his throat and forces a stiff nod: "He\'s... tied up on urgent family business, Master Branwen. Nothing you need to worry over."\n\n' +
            'Hawke adds quickly, avoiding Aldric\'s gaze: "Yeah—we\'re just passing through on our way back to the coast. Thanks for the warm hearth, sir." Aldric studies their tight faces with quiet, fatherly concern, wisely deciding not to push: "Alright, boys... whatever road you\'re walking, keep your heads up and watch each other\'s backs."',
          actions: [{ label: 'Thank Master Branwen', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
        return;
      }
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Aldric Branwen • Branwen Home',
        portrait: 'branwen_father',
        speakerTone: 'brent',
        body:
          'Aldric sets down his mug beside the hearth and greets the three Llew brothers with an easy, open grin—completely unbothered by noble crests or gilded coats.\n\n' +
          '"Well now—House Llew\'s own sons under our roof! Come on in out of the road dust, lads. Pull up a stool, grab a mug of cider, and tell me how the southern roads are treating you. Any man riding hard to look out for his family is welcome at my hearth."\n\n' +
          'Pemberton inclines his head with cool, aloof composure: "We appreciate the courtesy, Master Branwen, though we shan\'t impose on your cider. We have pressing business ahead."',
        actions: [
          {
            label: 'Hear Orion & Hawke',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Orion & Hawke Llew • Branwen Home',
                portrait: 'orion',
                speakerTone: 'llew',
                body:
                  'Orion steps forward with a warm, polite handshake: "Don\'t mind Pem, sir—he\'s always stiff before noon. Thank you for the welcome. That timber stable of yours is built solid, and the hearth smells wonderful."\n\n' +
                  'Hawke nods politely with an easy grin, already glancing down the hall: "Truly, Master Branwen—thank you for having us. Your daughter\'s workshop has quite a reputation along the road."\n\n' +
                  'Aldric laughs heartily: "Hah! Careful around Finch\'s workbench, lad—she\'ll have you holding brass gears before you can blink. Make yourselves at home!"',
                actions: [{ label: 'Thank You, Master Branwen', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • Crimson Sky Outside',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch lowers her brass goggles from the window, frowning at the deep crimson glow pooling across her workbench.\n\n' +
          '"Brent! Thank goodness you stopped by—this Crimson Dusk hasn’t budged an inch, and all my compass needles are spinning in circles! Wait—more importantly... have you seen **Hawke**? Is he doing alright?"\n\n' +
          'Brent offers a reassuring nod: "He’s doing alright, Finch—really. He’s back with Orion, Pemberton, and Lady Llew right now, keeping everyone safe while Path, Nick, and I head for the Starwell." Finch lets out a breath she’d clearly been holding: "Good. Tell him not to do anything reckless until I can yell at him myself!"',
        actions: [
          {
            label: '⚙ Open Tinkerer\'s Workbench',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              gameEvents.emit('ui:open-tinker-workbench');
            },
          },
          { label: '"Will do, Finch."', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Aldric Branwen • Unlikely Allies',
        portrait: 'branwen_father',
        speakerTone: 'brent',
        body:
          'Aldric sets down his mug beside the hearth and lets out a low, delighted whistle as Brent and Path walk in—with Orion and Hawke Llew striding right behind them.\n\n' +
          '"Well, blow me down! Last time these two came through my door, they were trying to carry the whole coast on their own shoulders—and now here you four are, riding together like seasoned veterans!"\n\n' +
          'Orion grins, clasping Aldric\'s forearm warmly: "Turns out your son\'s stubborn enough to keep up with House Llew, Master Branwen—and Path\'s saved our hides more times than I can count."\n\n' +
          'Hawke smirks sidelong at Brent: "Don\'t let it go to his head, sir. He still swings like a tavern brawler." Brent laughs, shaking his head as Aldric claps both hands on Brent\'s shoulders: "Good. Watch each other\'s backs down by that stronghold—and bring Pemberton and Lady Elenora home safe."',
        actions: [{ label: '"We\'ll bring them home, Dad."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (this.shouldShowFatherQuestMarker()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent Branwen • Saying Goodbye to Dad',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'Brent steps up beside the hearth, meeting his father\'s steady eyes with quiet determination.\n\n' +
          '"Dad... Path and I are heading back out on the road again. We found a lead on Graham Greaves and Sullivan—and you were right last night. The Old Guides truly do provide a way forward."',
        actions: [
          {
            label: 'Hear Aldric\'s Blessing',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameStore.seenStoryBeats.add('branwen_home_farewell_dad_done');
              void gameStore.saveNow();
              this.fatherQuestMarker?.setVisible(false);
              gameStore.emitHudUpdate();
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Aldric Branwen • Branwen Home',
                portrait: 'branwen_father',
                speakerTone: 'brent',
                body:
                  'A proud, knowing smile breaks across Aldric\'s weathered face as he clasps Brent\'s forearm firmly.\n\n' +
                  '"I knew they would, son. Keep your wits sharp, watch Path\'s back, and bring your friend home. This hearth will be burning bright whenever you return."',
                actions: [
                  {
                    label: 'Nod & Step Back',
                    primary: true,
                    onClick: () => gameEvents.emit('ui:close-dialogue'),
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (gameStore.isNickActiveInParty()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Aldric Branwen • Former Adventurer',
        portrait: 'branwen_father',
        speakerTone: 'brent',
        body:
          'Aldric looks up from the hearth with a broad, welcoming grin, sizing up the weathered silver-haired traveler standing beside Brent and Path without a hint of recognition.\n\n' +
          '"Well now—look who you two brought back to the fire! Welcome to the Branwen hearth, friend! Any comrade watching Brent and Path\'s backs on the road has a warm seat and a full mug in this house. ...Funny thing, though—something about your stride feels awfully familiar. Have we crossed paths on the northern roads before?"\n\n' +
          'Nick gives a quiet, amused chuckle and inclines his head: "Could be, friend. Thank you kindly for the hearth."',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Aldric Branwen • Former Adventurer',
      portrait: 'branwen_father',
      speakerTone: 'brent',
      body:
        'Aldric leans easily beside the warm hearth, his red-streaked hair catching the firelight as he studies Brent and Path with a seasoned adventurer\'s perceptive eye.\n\n' +
        '"You\'ve got that look in your eyes, Brent—the one I used to wear when a simple contract turned into something far bigger. And Path, you\'re looking steadier than ever. Folk out on the roads can be foolish about magic, but in this house we judge a person by their heart. Whenever you\'re ready to tell us what happened out there, I\'m all ears."',
      actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    } as DialoguePayload);
  }

  private playWelcomeHomeFeastCutscene(): void {
    audioManager.playSfx('heal');
    const isFirstFeast = !gameStore.seenStoryBeats.has('branwen_home_feast_done');
    gameStore.seenStoryBeats.add('branwen_home_feast_done');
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
    this.motherQuestMarker?.setVisible(false);
    gameStore.emitHudUpdate();
    gameEvents.emit('ui:close-dialogue');

    gameEvents.emit('ui:play-cutscene', {
      panels: BRANWEN_FAMILY_FEAST_CUTSCENE_PANELS,
      finishLabel: isFirstFeast ? 'Tell Your Family Everything' : 'Return to the Parlor',
      onComplete: () => {
        audioManager.playSfx('click');
        gameStore.emitHudUpdate();
        if (isFirstFeast || !gameStore.seenStoryBeats.has('branwen_home_post_feast_talk_seen')) {
          this.triggerPostFeastFamilyCouncil();
        }
      },
    });
  }

  private triggerPostFeastFamilyCouncil(): void {
    gameStore.seenStoryBeats.add('branwen_home_post_feast_talk_seen');
    void gameStore.saveNow();
    gameStore.emitHudUpdate();

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Brent Branwen • Around the Table',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'As the plates are cleared and the hearth candles burn warm and low, Brent finishes telling Aldric, Hazel, and Finch the entire story—everything from the foggy roads and the Fog-Crowned Sanctum, to meeting Sullivan and helping him step out of a dark past, to the clash at Llew Mansion and Lord Greaves capturing Sullivan without breaking a sweat.\n\n' +
        'For a quiet moment, only the crackle of the fireplace fills the room while the family takes it all in.',
      actions: [
        {
          label: 'Hear Hazel Branwen',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Hazel Branwen • Branwen Home',
              portrait: 'branwen_mother',
              speakerTone: 'brent',
              body:
                'Hazel reaches across the oak table and rests her warm hand firmly over Brent\'s, her eyes shining with quiet pride as she looks from her son to Path.\n\n' +
                '"Oh, Brent... Path... I am so proud of you both. Most folk would have turned away the moment they heard a whisper of dark magic, yet you stood by a hurting soul, gave him friendship when he needed it most, and refused to abandon him when danger came knocking. Whatever road lies ahead, you have our whole hearts behind you."',
              actions: [
                {
                  label: 'Hear Aldric Branwen',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Aldric Branwen • Branwen Home',
                      portrait: 'branwen_father',
                      speakerTone: 'brent',
                      body:
                        'Aldric nods slowly, his steady gaze full of deep approval and quiet strength.\n\n' +
                        '"Your mother is right, son. It takes a strong arm to swing steel, but it takes a far stronger heart to walk away from old weapons of vengeance and choose to save a friend instead. You and Path did the right thing—don\'t doubt that for a second."',
                      actions: [
                        {
                          label: "Voice Brent's concern",
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Brent Branwen • Branwen Home',
                              portrait: 'brent',
                              speakerTone: 'brent',
                              body:
                                'Brent lets out a slow breath, gratitude softening his expression before a shadow of worry returns to his eyes.\n\n' +
                                '"Thank you... both of you. Truly. It means more than I can say. It\'s just... now that we\'re here, I honestly don\'t know what to do next. Lord Greaves took Sullivan and vanished without leaving a single clue behind. I want to bring our friend home, Dad—I just don\'t even know where to start looking."',
                              actions: [
                                {
                                  label: 'Hear Aldric\'s Counsel',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Aldric Branwen • Branwen Home',
                                      portrait: 'branwen_father',
                                      speakerTone: 'brent',
                                      body:
                                        'Aldric leans forward in the amber firelight, resting both weathered hands on the table with calm, unshakable certainty.\n\n' +
                                        '"Then take a breath, Brent, and trust what has carried travelers through darker nights than this. When every mortal trail runs cold and you cannot see the next step ahead... the Old Guides will pave the way."',
                                      actions: [
                                        {
                                          label: 'Rise From the Table',
                                          primary: true,
                                          onClick: () => {
                                            audioManager.playSfx('click');
                                            gameStore.emitHudUpdate();
                                            gameEvents.emit('ui:close-dialogue');
                                            if (!gameStore.seenStoryBeats.has('branwen_home_nick_bells_heard')) {
                                              this.triggerPostFeastNickBellsSequence();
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
  }

  private triggerPostFeastNickBellsSequence(): void {
    gameStore.seenStoryBeats.add('branwen_home_nick_bells_heard');
    void gameStore.saveNow();

    // Pause 2 seconds after the post-feast dialogue ends, then fill the air with jingling bells
    this.time.delayedCall(2000, () => {
      if (!this.scene.isActive('BranwenHomeScene') || this.roomId !== 'main_hall') return;
      audioManager.playJingleBells();

      // Spawn Finch right in the parlor so she visibly leaps up excitedly and dashes out the front door
      const startX = 768;
      const startY = 588;
      const finchShadow = this.add
        .image(startX, startY - 2, 'ground_shadow')
        .setScale(0.84, 0.62)
        .setDepth(startY - 1);
      const finchSprite = this.textures.exists('npc_finch_branwen')
        ? this.add
            .image(startX, startY, 'npc_finch_branwen')
            .setOrigin(0.5, 1)
            .setScale(0.35)
            .setDepth(startY)
        : null;

      // Excited hop up in place, then bolt straight out the front door
      if (finchSprite) {
        this.tweens.add({
          targets: finchSprite,
          y: startY - 34,
          duration: 180,
          ease: 'Quad.easeOut',
          yoyo: true,
          onComplete: () => {
            this.tweens.add({
              targets: finchSprite,
              x: 688,
              y: 740,
              alpha: 0,
              duration: 720,
              ease: 'Cubic.easeIn',
              onUpdate: () => {
                finchSprite.setDepth(finchSprite.y);
                finchShadow.setPosition(finchSprite.x, finchSprite.y - 2).setAlpha(finchSprite.alpha);
              },
              onComplete: () => {
                audioManager.playDoorCreak();
                finchSprite.destroy();
                finchShadow.destroy();
              },
            });
          },
        });
      } else {
        finchShadow.destroy();
      }

      // Show Finch's excited exclamation, followed by Brent laughing about Nick's cart
      this.time.delayedCall(420, () => {
        if (!this.scene.isActive('BranwenHomeScene') || this.roomId !== 'main_hall') return;
        audioManager.pushFinchTheme('dialogue');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Jingling Bells Outside!',
          portrait: 'finch_branwen',
          speakerTone: 'brent',
          body:
            'A bright, unmistakable chorus of jingling bells drifts in through the sunlit parlor windows, filling the air!\n\n' +
            'Finch freezes mid-step, her eyes going wide beneath her brass goggles before she leaps straight up with a joyful squeal: "Wait—BELLS!! That\'s him!! Hold my calipers—I\'m going out there!"\n\n' +
            'Before anyone can say a word, she bolts right out the front door!',
          actions: [
            {
              label: 'Hear Brent',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent Branwen • Branwen Home',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  body:
                    'Brent bursts out laughing as the oak front door swings shut behind his sister, shaking his head with an affectionate grin.\n\n' +
                    '"Haha—there she goes! Those jingling bells can only mean one thing: Nick\'s cart has made its rounds on the homestead again!"',
                  actions: [
                    {
                      label: 'Continue',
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
    });
  }

  private openLawnNickDialogue(): void {
    if (this.lawnSequenceActive) return;

    const nightMeetingPending =
      gameStore.seenStoryBeats.has('branwen_home_night_meeting_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_nick_night_story_done');
    if (nightMeetingPending) {
      this.openNightNickStoryDialogue();
      return;
    }

    const morningActive = gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active');
    if (morningActive && !gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done')) {
      audioManager.playSfx('click');
      if (!this.areAllMorningFarewellsDone()) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Nick • Waiting in the Yard',
          portrait: 'nick',
          speakerTone: 'brent',
          body:
            'Nick stands calmly beside Barley in the morning sunlight, his expression warm and patient.\n\n' +
            '"No rush, Brent. Go say proper goodbyes to your mother, your father, and Finch first—Barley and I aren\'t going anywhere until you\'re ready."',
          actions: [{ label: 'Go Say Goodbye to Family', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
        return;
      }

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent & Path • Morning in the Yard',
        portrait: 'duo',
        speakerTone: 'brent',
        body:
          'Stepping out into the crisp morning air after saying their goodbyes, Brent and Path stop short in surprise—Nick and Barley are waiting right beside the cobblestone driveway, yet Nick\'s merchant cart has vanished without leaving so much as a wheel rut in the grass.\n\n' +
          'Brent blinks at the empty patch of clover: "Nick—we\'re ready to head out, but... wait. Barley\'s right here, so where on earth did your cart go?!"',
        actions: [
          {
            label: 'Hear Nick\'s Reply',
            primary: true,
            onClick: () => {
              audioManager.playSfx('nick_laugh');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Nick • Former Hero',
                portrait: 'nick',
                speakerTone: 'brent',
                body:
                  'A wry, familiar twinkle crosses Nick\'s weathered face as he pats Barley\'s broad shoulder.\n\n' +
                  '"Oh, the cart? That\'s just a prop, lads—it comes and goes whenever it\'s needed. We\'ll travel lighter without it today. Ready to set out?"',
                actions: [
                  {
                    label: 'Set Out From the Branwen Homestead',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('heal');
                      gameStore.seenStoryBeats.add('branwen_home_nick_morning_cart_talk_done');
                      void gameStore.saveNow();
                      this.nickQuestMarker?.setVisible(false);
                      gameStore.emitHudUpdate();
                      gameEvents.emit('ui:close-dialogue');
                      gameEvents.emit('ui:play-cutscene', {
                        panels: BRANWEN_DEPARTURE_CUTSCENE_PANELS,
                        finishLabel: 'Enter the Southern Lowlands',
                        onComplete: () => {
                          audioManager.playSfx('click');
                          gameStore.emitHudUpdate();
                          this.transitioning = true;
                          this.cameras.main.fadeOut(380, 10, 10, 12);
                          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                            this.scene.start('SouthernRoadScene', {
                              entry: 'homestead_east',
                              facing: 'left',
                              arrivalIntro: true,
                            });
                          });
                        },
                      });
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

    audioManager.playSfx('nick_laugh');

    if (gameStore.seenStoryBeats.has('branwen_home_nick_lawn_talk_done')) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Nick • Waiting in the Yard',
        portrait: 'nick',
        speakerTone: 'brent',
        body:
          'Nick stands quietly beside Barley in the sunlit yard, steady and reassuring.\n\n' +
          '"Whenever you\'re ready for the next leg of the road, lads, Barley and I are right behind you."',
        actions: [
          ...(gameStore.seenStoryBeats.has('branwen_home_nick_morning_cart_talk_done')
            ? [
                {
                  label: 'Revisit Departure Cutscene',
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    gameEvents.emit('ui:play-cutscene', {
                      panels: BRANWEN_DEPARTURE_CUTSCENE_PANELS,
                      finishLabel: 'Continue',
                    });
                  },
                },
              ]
            : []),
          { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }

    this.lawnSequenceActive = true;
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Nick • By His Merchant Cart',
      portrait: 'nick',
      speakerTone: 'brent',
      body:
        'Nick tips his wide-brimmed felt hat with a hearty chuckle above his thick wool scarf as Finch bounces excitedly beside his open supply crate.\n\n' +
        '"Hrm-heh-heh! Good afternoon, Branwens—and young Path, too! Look who beat you to the driveway! I kept a little velvet bundle tucked under the seat just for you, little tinker—three fine brass escapements, a handful of watchmaker\'s gears, and a clean prism lens I traded off an eastern glassblower!"',
      actions: [
        {
          label: 'Watch Finch Accept the Gift',
          primary: true,
          onClick: () => {
            audioManager.playSfx('heal');
            audioManager.pushFinchTheme('dialogue');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Finch Branwen • Overjoyed Inventor',
              portrait: 'finch_branwen',
              speakerTone: 'brent',
              body:
                'Finch gasps, cradling the gleaming brass gears and prism lens against her vest as if Nick had just handed her crown jewels.\n\n' +
                '"A real eastern prism lens?! Nick, you\'re the absolute best! Wait till you see what this does to my ether-lantern—thank you, thank you! Sorry, Brent, Path—I have to get these up to my workbench before I forget the gear ratio!"',
              actions: [
                {
                  label: 'Watch Finch Head Inside',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    this.playFinchWalkInsideThenNickTalk();
                  },
                },
              ],
            } as DialoguePayload);
          },
        },
      ],
    } as DialoguePayload);
  }

  private playFinchWalkInsideThenNickTalk(): void {
    const startPauseThenNick = () => {
      // Trigger Nick's mysterious, whimsical-dark theme right after Finch heads inside
      audioManager.playBgm('nick_theme');
      // Pause 2 seconds after Finch walks inside the house, then Nick speaks up about Sullivan
      this.time.delayedCall(2000, () => {
        if (!this.scene.isActive('BranwenHomeScene') || this.roomId !== 'exterior_grounds') return;
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Nick • Quiet Observation',
          portrait: 'nick',
          speakerTone: 'brent',
          body:
            'As the manor door clicks shut behind Finch, the bright cheer in Nick\'s eyes settles into a calm, perceptive stillness. He glances quietly at the empty space beside Brent and Path—without a flicker of surprise.\n\n' +
            '"Looks like your little company is missing a member today, lads. Sullivan isn\'t with you anymore... is he?"',
          actions: [
            {
              label: 'Answer Nick',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Brent Branwen • Sunlit Grounds',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  body:
                    'Brent\'s shoulders slump, a heavy, unmistakable sadness crossing his face as he looks down at the cobblestones.\n\n' +
                    '"No... he isn\'t. We lost him, Nick. Just when Sullivan was finally starting to trust people again, someone took him right out from under us—and I couldn\'t stop it."',
                  actions: [
                    {
                      label: 'Hear Nick',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:show-dialogue', {
                          speaker: 'Nick • By His Merchant Cart',
                          portrait: 'nick',
                          speakerTone: 'brent',
                          body:
                            'Nick\'s expression softens with deep, unhurried kindness. He pats the sunlit grass beside his wagon wheel.\n\n' +
                            '"Pull up a patch of clover beside the cart, both of you. Barley\'s happy with the grass here, and an old peddler always has an ear to spare. Tell me who you\'re up against."',
                          actions: [
                            {
                              label: 'Sit Down Beside Nick\'s Cart',
                              primary: true,
                              onClick: () => {
                                audioManager.playSfx('click');
                                gameEvents.emit('ui:close-dialogue');
                                this.sitByNicksCartAndExplain();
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
    };

    if (this.lawnFinchSprite && this.lawnFinchSprite.active) {
      const fSprite = this.lawnFinchSprite;
      const fShadow = this.lawnFinchShadow;
      if (this.anims.exists('npc-finch-walk')) {
        fSprite.play('npc-finch-walk');
      }
      this.tweens.add({
        targets: fSprite,
        x: 580,
        y: 432,
        duration: 1650,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          fSprite.setDepth(fSprite.y);
          if (fShadow?.active) {
            fShadow.setPosition(fSprite.x, fSprite.y - 2).setDepth(fSprite.y - 1);
          }
        },
        onComplete: () => {
          if (fSprite.anims.isPlaying) fSprite.anims.stop();
          audioManager.playDoorCreak();
          this.tweens.add({
            targets: fShadow ? [fSprite, fShadow] : [fSprite],
            alpha: 0,
            duration: 240,
            onComplete: () => {
              fSprite.destroy();
              fShadow?.destroy();
              this.lawnFinchSprite = null;
              this.lawnFinchShadow = null;
              startPauseThenNick();
            },
          });
        },
      });
    } else {
      startPauseThenNick();
    }
  }

  private sitByNicksCartAndExplain(): void {
    this.partyLawnWalkActive = true;
    this.partySittingOnLawn = false;

    const brentSitX = 656;
    const brentSitY = 690;
    const pathSitX = 708;
    const pathSitY = 672;
    const walkMs = 820;

    const bDir: FacingDirection = brentSitX < this.player.x ? 'left' : 'right';
    this.playerFacing = bDir;
    this.facingRight = bDir === 'right';
    this.applyHeroFacing(this.player, 'brent', bDir, true, false);
    this.tweens.add({
      targets: this.player,
      x: brentSitX,
      y: brentSitY,
      duration: walkMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.player.setDepth(this.player.y);
        this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
      },
      onComplete: () => {
        this.partyLawnWalkActive = false;
        this.partySittingOnLawn = true;
        if (this.player.anims.isPlaying) this.player.anims.stop();
        if (this.textures.exists('hero_sitting')) {
          this.player.setTexture('hero_sitting').setOrigin(0.5, 1).setScale(0.48).setFlipX(true);
        }
        this.player.setPosition(brentSitX, brentSitY).setDepth(brentSitY);
        this.playerShadow.setPosition(brentSitX, brentSitY - 2).setDepth(brentSitY - 1);
      },
    });

    const pDir: FacingDirection = pathSitX < this.companion.x ? 'left' : 'right';
    this.companionFacing = pDir;
    this.applyHeroFacing(this.companion, 'path', pDir, true, false);
    this.tweens.add({
      targets: this.companion,
      x: pathSitX,
      y: pathSitY,
      duration: walkMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.companion.setDepth(this.companion.y);
        this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
      },
      onComplete: () => {
        if (this.companion.anims.isPlaying) this.companion.anims.stop();
        if (this.textures.exists('healer_sitting')) {
          this.companion.setTexture('healer_sitting').setOrigin(0.5, 1).setScale(0.38).setFlipX(true);
        }
        this.companion.setPosition(pathSitX, pathSitY).setDepth(pathSitY);
        this.companionShadow.setPosition(pathSitX, pathSitY - 2).setDepth(pathSitY - 1);
      },
    });

    this.time.delayedCall(walkMs + 2000, () => {
      if (!this.scene.isActive('BranwenHomeScene') || this.roomId !== 'exterior_grounds') return;
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent & Path • Beside Nick\'s Cart',
        portrait: 'duo',
        speakerTone: 'brent',
        body:
          'Brent and Path settle onto the warm grass beside Nick\'s cart, looking up at the old peddler with candid exhaustion.\n\n' +
          'Path speaks softly: "We\'re facing an enemy more powerful than anything either of us has ever seen, Nick. He bound Lady Llew and Sullivan effortlessly, brushed aside all three Llew brothers without breaking a sweat, and vanished into thin air."\n\n' +
          'Brent exhales heavily, rubbing his temples: "We honestly don\'t know where to turn anymore. Every trail is cold, and the man who took Sullivan—a noble sorcerer named Graham Greaves—"',
        actions: [
          {
            label: 'Hear Nick Interrupt',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Nick • Wistful Sigh',
                portrait: 'nick',
                speakerTone: 'brent',
                body:
                  'Before Brent can even finish the sentence, Nick lets out a long, wistful sigh—his eyes drifting far past the sunlit hills as a familiar, half-forgotten name slips quietly from behind his wool scarf.\n\n' +
                  '"...Gray."',
                actions: [
                  {
                    label: 'Ask Nick About Him',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Brent & Path • Startled',
                        portrait: 'duo',
                        speakerTone: 'brent',
                        body:
                          'Brent and Path both freeze, exchanging a stunned glance before whipping their heads back toward Nick.\n\n' +
                          'Brent: "Wait—\'Gray\'?! That\'s what Lady Llew called him! Nick... do you actually know Graham Greaves?!"\n\n' +
                          'Path leans forward intently, his eyes wide: "Nick—who is he? How do you know a man like that?"',
                        actions: [
                          {
                            label: 'Hear Nick\'s Reply',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Nick • By His Merchant Cart',
                                portrait: 'nick',
                                speakerTone: 'brent',
                                body:
                                  'Nick hesitates for a beat, his hand tightening gently around the brass handle of his lantern before he gives a slow, quiet nod.\n\n' +
                                  '"...I might have some information that could help you, lads. More than I ever meant to speak aloud again."',
                                actions: [
                                  {
                                    label: 'A Voice Calls From the House...',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Hazel Branwen • Calling From the Doorway',
                                        portrait: 'branwen_mother',
                                        speakerTone: 'brent',
                                        body:
                                          'Before Nick can say another word, the manor door swings open and Hazel\'s warm voice carries across the lawn:\n\n' +
                                          '"Brent! Path! Come inside a moment, dears—your father needs a hand moving the heavy hearth bench, and Finch nearly singed the curtain trying out her new lens!"',
                                        actions: [
                                          {
                                            label: 'Hear Nick Before Heading In',
                                            primary: true,
                                            onClick: () => {
                                              audioManager.playSfx('click');
                                              gameEvents.emit('ui:show-dialogue', {
                                                speaker: 'Nick • Quietly',
                                                portrait: 'nick',
                                                speakerTone: 'brent',
                                                body:
                                                  'Nick glances toward the house and lowers his voice to a steady murmur just for the two of them.\n\n' +
                                                  '"Go on inside to your mother—don\'t keep her waiting. Meet me later, right here outside by the cart, under the cover of night. Some stories are best told when the rest of the world is asleep."',
                                                actions: [
                                                  {
                                                    label: 'Head Inside Until Nightfall',
                                                    primary: true,
                                                    onClick: () => {
                                                      audioManager.playSfx('click');
                                                      gameStore.seenStoryBeats.add('branwen_home_nick_lawn_talk_done');
                                                      gameStore.seenStoryBeats.add('branwen_home_night_meeting_active');
                                                      void gameStore.saveNow();
                                                      gameStore.emitHudUpdate();
                                                      gameEvents.emit('ui:close-dialogue');
                                                      this.playTimePassesToBrentBedroom();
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

  private playTimePassesToBrentBedroom(): void {
    this.transitioning = true;
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const cam = this.cameras.main;
      cam.resetFX();
      const cx = cam.width * 0.5;
      const cy = cam.height * 0.5;
      const backdrop = this.add
        .rectangle(cx, cy, cam.width * 2, cam.height * 2, 0x05060b, 1)
        .setScrollFactor(0)
        .setDepth(5000);
      const heading = this.add
        .text(cx, cam.height * 0.43, 'Hours Later...', {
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
          'Afternoon fades into evening, and evening deepens into quiet night over the Branwen homestead.\nWhen the house finally grows still, Brent and Path gather softly in Brent\'s bedroom.',
          {
            fontFamily: 'Georgia, serif',
            fontSize: '19px',
            color: '#e6dcc6',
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
        duration: 550,
        ease: 'Sine.easeOut',
      });

      // Hold in black for ~6.5 seconds total so the transition text is easy to read, then fade in inside Brent's bedroom
      this.time.delayedCall(6000, () => {
        if (!this.scene.isActive('BranwenHomeScene')) return;
        this.tweens.add({
          targets: [heading, body],
          alpha: 0,
          duration: 450,
          ease: 'Sine.easeIn',
          onComplete: () => {
            backdrop.destroy();
            heading.destroy();
            body.destroy();
            this.scene.restart({
              roomId: 'brent_bedroom',
              returnPos: this.returnPos,
              spawnPos: { x: 640, y: 615 },
              facing: 'down',
              companionPos: { x: 745, y: 615 },
            });
          },
        });
      });
    });
  }

  private triggerBedroomNightMeetingTalk(): void {
    gameStore.seenStoryBeats.add('branwen_home_bedroom_night_talk_seen');
    void gameStore.saveNow();
    gameStore.emitHudUpdate();

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Path Dunning • Brent\'s Bedroom (Night)',
      portrait: 'path',
      speakerTone: 'path',
      body:
        'A quiet hush settles over the Branwen household as moonlight filters past the bedroom curtains. Path sits near the window, glancing down toward the faint lantern-glow of Nick\'s cart on the dark lawn.\n\n' +
        '"Brent... I still can\'t stop thinking about the way Nick said his name—\'Gray.\' How could a wandering country peddler know a sorcerer like Graham Greaves like an old friend? What do you think all of this means?"',
      actions: [
        {
          label: 'Hear Brent',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Brent Branwen • Brent\'s Bedroom (Night)',
              portrait: 'brent',
              speakerTone: 'brent',
              body:
                'Brent fastens his boots quietly, shaking his head with a mix of curiosity and resolve.\n\n' +
                '"Honestly? I have no idea—Nick has always been full of tall tales, yet there was nothing playful in his voice today. Whatever he\'s been keeping under that hat, he\'s the only real lead we have on Graham Greaves and Sullivan. Come on—let\'s head outside and meet him at his cart."',
              actions: [
                {
                  label: 'Head Outside to Meet Nick',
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
  }

  private openNightNickStoryDialogue(): void {
    this.lawnSequenceActive = true;
    audioManager.playSfx('click');
    audioManager.setNightCricketsAmbience(false);
    audioManager.playBgm('nick_theme');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Nick • Moonlit Cart',
      portrait: 'nick',
      speakerTone: 'brent',
      body:
        'Under a canopy of quiet stars, the brass lanterns hanging from Nick\'s wagon cast a soft amber pool across the dew-damp grass. Nick looks up as Brent and Path approach, offering a quiet, tired nod in place of his usual booming laugh.\n\n' +
        '"Evening, lads. Glad you slipped out once the house settled down."',
      actions: [
        {
          label: 'Listen to Nick',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Nick • A Story Never Told',
              portrait: 'nick',
              speakerTone: 'brent',
              body:
                'Nick pauses for a long, almost hesitant breath—his thumb tracing the weathered brass rim of his lantern as if weighing a silence he has kept for decades.\n\n' +
                '"...I\'m going to tell you an old story tonight, boys. One I have never told a single soul before. Years ago, when the shadow over Teyrnas was growing bolder and folk prayed for deliverance, four chosen heroes stepped forward together—bound by oath and fellowship—to overcome the darkness of this realm."',
              actions: [
                {
                  label: 'Hear What Happened to Them',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Nick • The Fall of the Four',
                      portrait: 'nick',
                      speakerTone: 'brent',
                      body:
                        'Nick\'s voice drops, heavy with old sorrow as the lantern light flickers across his lined face.\n\n' +
                        '"Everyone who still remembers whispers of that fellowship imagines they fell in some noble last stand. They didn\'t. Not only did those four heroes fail to overcome the darkness of Teyrnas—they succumbed to the darkness inside themselves. Their own pride, their arrogance, their hunger for power... step by step, the journey twisted them until they were completely changed. In the end, they became the very thing they had set out to overcome."',
                      actions: [
                        {
                          label: 'Listen Closely',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Nick • The Truth About Gray',
                              portrait: 'nick',
                              speakerTone: 'brent',
                              body:
                                'Nick lifts his amber eyes to meet Brent and Path\'s stunned gazes in the moonlight.\n\n' +
                                '"Graham Greaves—\'Gray,\' as I knew him when we were younger and foolish enough to believe we could save the world—was one of those four chosen heroes."',
                              actions: [
                                {
                                  label: 'Hear Nick\'s Confession',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Nick • One of the Four',
                                      portrait: 'nick',
                                      speakerTone: 'brent',
                                      body:
                                        'A deep hush falls over the moonlit lawn. Nick lowers his head slightly beneath the brim of his wide hat, his voice barely above a whisper.\n\n' +
                                        '"...And I know how far he fell, lads, because I walked beside him every mile of that road. I was one of that company, too."',
                                      actions: [
                                        {
                                          label: 'Watch Nick Pull Away His Hat & Scarf',
                                          primary: true,
                                          onClick: () => {
                                            audioManager.playSfx('ward');
                                            gameStore.seenStoryBeats.add('branwen_home_nick_face_revealed');
                                            void gameStore.saveNow();
                                            if (
                                              this.lawnCartSprite?.active &&
                                              this.textures.exists('props_merchant_wagon_empty')
                                            ) {
                                              this.lawnCartSprite.setTexture('props_merchant_wagon_empty');
                                            }
                                            if (this.textures.exists('npc_nick_revealed')) {
                                              const nx = 602;
                                              const ny = 676;
                                              if (this.lawnNickSprite?.active) {
                                                this.lawnNickSprite
                                                  .setTexture('npc_nick_revealed')
                                                  .setOrigin(0.5, 1)
                                                  .setScale(0.24);
                                              } else {
                                                this.add
                                                  .image(nx, ny - 2, 'ground_shadow')
                                                  .setScale(0.74, 0.52)
                                                  .setDepth(ny - 2);
                                                this.lawnNickSprite = this.add
                                                  .image(nx, ny, 'npc_nick_revealed')
                                                  .setOrigin(0.5, 1)
                                                  .setScale(0.24)
                                                  .setDepth(ny);
                                              }
                                              this.addWarmGlow(
                                                this.lawnNickSprite.x,
                                                this.lawnNickSprite.y - 84,
                                                0xffbe4a,
                                                0.9,
                                                0.34
                                              );
                                            }
                                            gameEvents.emit('ui:close-dialogue');
                                            gameEvents.emit('ui:play-cutscene', {
                                              panels: NICK_FACE_REVEAL_CUTSCENE_PANELS,
                                              finishLabel: 'Continue',
                                              onComplete: () => {
                                                this.triggerPostNickRevealDialogue();
                                              },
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

  private triggerPostNickRevealDialogue(): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Brent & Path • Shocked',
      portrait: 'duo',
      speakerTone: 'brent',
      body:
        'Brent and Path involuntarily take half a step back across the moonlit grass, their breath catching as they stare at the scarred, weathered face and luminous amber eyes glowing beneath the night sky—and the unmistakable pulse of ancient power hanging in the air around him.\n\n' +
        'Brent\'s hand hovers near his coat, his voice tight with shock and unease: "Nick... your eyes... you\'re—who really are you?!"\n\n' +
        'Path swallows hard, clutching his oak staff tightly: "That aura... it\'s older than anything I\'ve ever felt..."',
      actions: [
        {
          label: 'Hear Nick\'s Assurance',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Nick • Former Hero',
              portrait: 'nick',
              speakerTone: 'brent',
              body:
                'Nick gently raises both open palms and lets the golden wisps settle back into quiet warmth, his voice steady, gentle, and deeply sincere.\n\n' +
                '"Easy, lads—you have nothing to fear from me. I\'m only standing here tonight because we all seek the same man. I want to find Gray, and I still dare to hope I can return some sense to my old companion. Long before pride hollowed him out, Gray was a true champion of mankind—both mage and non-mage alike."',
              actions: [
                {
                  label: 'Listen to Nick\'s Warning About Sullivan',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Nick • The Crimson Dusk',
                      portrait: 'nick',
                      speakerTone: 'brent',
                      body:
                        'Nick\'s glowing amber gaze turns grave as he leans closer beside the lantern light.\n\n' +
                        '"And listen carefully about your friend—Sullivan, and the potential he bears, is far more dangerous to Gray than anyone realizes. Your companion has already proven resilient to the Crimson Dusk. It is Gray himself who is orchestrating the Crimson Dusk across Teyrnas... though even I cannot yet say for certain what his true motivations are."',
                      actions: [
                        {
                          label: 'Respond to Nick',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Brent & Path • Resolve in the Dark',
                              portrait: 'duo',
                              speakerTone: 'brent',
                              body:
                                'Brent and Path exchange a shaken, wide-eyed glance under the stars—the weight of the Crimson Dusk, the fallen heroes, and Nick\'s true identity hanging heavy in the cool night air. Yet after only a heartbeat, Brent squares his shoulders and Path nods firmly beside him.\n\n' +
                                'Brent: "This is all a lot to take in, Nick... honestly, my hands are still shaking a little. But Sullivan is our friend, and we want to do anything we can to save him."\n\n' +
                                'Path steps up beside Brent, his voice quiet and resolute: "And we\'re not foolish enough to pretend we have the power to face Graham Greaves on our own. If you\'re willing to help us bring Sullivan home... we need all the help we can get."',
                              actions: [
                                {
                                  label: 'Hear Nick\'s Comfort',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    gameEvents.emit('ui:show-dialogue', {
                                      speaker: 'Nick • Former Hero',
                                      portrait: 'nick',
                                      speakerTone: 'brent',
                                      body:
                                        'Nick\'s scarred features soften into a gentle, steadying smile as he rests a warm hand briefly on Brent\'s shoulder.\n\n' +
                                        '"Good lads. You\'ve carried more than enough for one day, and there is no shame in needing allies when the road turns steep. Go back inside and find some rest and peace in the homestead tonight—Barley and I will be right here, and we\'ll sort out the journey in the morning."',
                                      actions: [
                                        {
                                          label: 'Head Inside & Rest for the Night',
                                          primary: true,
                                          onClick: () => {
                                            audioManager.playSfx('heal');
                                            this.lawnSequenceActive = false;
                                            gameStore.seenStoryBeats.add('branwen_home_nick_night_story_done');
                                            gameStore.seenStoryBeats.add('branwen_home_morning_farewells_active');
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
                                            this.nickQuestMarker?.setVisible(false);
                                            gameStore.emitHudUpdate();
                                            gameEvents.emit('ui:close-dialogue');
                                            this.playSleepUntilMorningToBrentBedroom();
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

  private playSleepUntilMorningToBrentBedroom(): void {
    this.transitioning = true;
    this.cameras.main.fadeOut(450, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const cam = this.cameras.main;
      cam.resetFX();
      const cx = cam.width * 0.5;
      const cy = cam.height * 0.5;
      const backdrop = this.add
        .rectangle(cx, cy, cam.width * 2, cam.height * 2, 0x05060b, 1)
        .setScrollFactor(0)
        .setDepth(5000);
      const heading = this.add
        .text(cx, cam.height * 0.43, 'A Peaceful Night\'s Rest...', {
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
          'Despite the weight of everything Nick revealed beneath the stars, Brent and Path found quiet sleep through the night inside the Branwen homestead—waking rested as warm morning sunlight filled the bedroom.',
          {
            fontFamily: 'Georgia, serif',
            fontSize: '19px',
            color: '#e6dcc6',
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
        duration: 550,
        ease: 'Sine.easeOut',
      });

      // Hold in black for ~6.5 seconds total so the transition text is easy to read, then open morning in Brent's bedroom
      this.time.delayedCall(6000, () => {
        if (!this.scene.isActive('BranwenHomeScene')) return;
        this.tweens.add({
          targets: [heading, body],
          alpha: 0,
          duration: 450,
          ease: 'Sine.easeIn',
          onComplete: () => {
            backdrop.destroy();
            heading.destroy();
            body.destroy();
            this.scene.restart({
              roomId: 'brent_bedroom',
              returnPos: this.returnPos,
              spawnPos: { x: 640, y: 615 },
              facing: 'down',
              companionPos: { x: 745, y: 615 },
            });
          },
        });
      });
    });
  }

  private playRestAtHomeBed(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.dialogueOpen = true;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    const clearedDusk = gameStore.crimsonDuskActive;
    if (clearedDusk) {
      gameStore.endCrimsonDusk();
      gameStore.emitCrimsonDuskHud();
    }
    gameStore.restAtShrine();
    audioManager.playSfx('heal');

    const cam = this.cameras.main;
    const cx = cam.width * 0.5;
    const cy = cam.height * 0.5;
    const nightRect = this.add
      .rectangle(cx, cy, cam.width * 2, cam.height * 2, 0x090b14, 1)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(5000);
    const heading = this.add
      .text(cx, cam.height * 0.43, '✦  Resting at the Branwen Home...  ✦', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '30px',
        color: '#ffe7aa',
        stroke: '#160d07',
        strokeThickness: 5,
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
        clearedDusk
          ? 'Brent, Path, and Nick sleep peacefully until morning as the Crimson Dusk fades beyond the hills.\n✦ Full HP, WP & SP Restored • Crimson Dusk Passed!'
          : 'Brent, Path, and Nick sleep peacefully through the night inside the Branwen homestead.\n✦ Full HP, WP & SP Restored!',
        {
          fontFamily: 'Georgia, serif',
          fontSize: '19px',
          color: '#e8dbc2',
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
      targets: nightRect,
      alpha: 0.96,
      duration: 480,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: [heading, body],
      alpha: 1,
      duration: 460,
      delay: 180,
      ease: 'Sine.easeOut',
    });

    this.time.delayedCall(2500, () => {
      if (!this.scene.isActive('BranwenHomeScene')) return;
      this.tweens.add({
        targets: [heading, body, nightRect],
        alpha: 0,
        duration: 420,
        ease: 'Sine.easeIn',
        onComplete: () => {
          nightRect.destroy();
          heading.destroy();
          body.destroy();
          this.scene.restart({
            roomId: 'brent_bedroom',
            returnPos: this.returnPos,
            spawnPos: { x: 560, y: 615 },
            facing: 'right',
            companionPos: { x: 650, y: 625 },
          });
        },
      });
    });
  }

  private openMotherDialogue(): void {
    audioManager.playSfx('click');
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hazel Branwen • Unrelenting Dusk',
        portrait: 'branwen_mother',
        speakerTone: 'brent',
        body:
          'Hazel wraps a shawl tight around her shoulders, glancing anxiously toward the red-stained windowpanes.\n\n' +
          '"This Crimson Dusk isn’t like the others, sweetheart... Usually a warm fire and a night’s rest clears the sky, yet it just lingers on and on. Even the birds have gone quiet.\n\n' +
          'Be careful out there, Brent—you and Path both. Come home safe once this is over."',
        actions: [{ label: '"I promise, Mom."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      if (gameStore.isPembertonAbsent()) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Hazel Branwen • Motherly Concern',
          portrait: 'branwen_mother',
          speakerTone: 'brent',
          body:
            'Hazel wipes her hands on her apron and hurries over, her warm greeting faltering the instant she sees only Orion and Hawke standing in the parlor.\n\n' +
            '"Oh, my dears... where is Pemberton? Last time you three were under this roof he stood right beside you—did something happen to your brother?"\n\n' +
            'Hawke shifts his weight uneasily, keeping his eyes on the floorboards: "He\'s just... caught up elsewhere, Mrs. Branwen. Family business—truly, it\'s nothing we should burden your home with."\n\n' +
            'Orion gently touches Hawke\'s shoulder and offers a strained, polite bow: "We\'re handling it, ma\'am. Thank you for asking after him." Hazel\'s eyes soften with deep worry as she presses a warm cloth-wrapped bundle of bread into Orion\'s hands: "I won\'t pry, boys... just promise me you\'ll look after one another—and stop in to see Finch before you leave."',
          actions: [{ label: 'Thank Mrs. Branwen', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
        return;
      }
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hazel Branwen • Branwen Home',
        portrait: 'branwen_mother',
        speakerTone: 'brent',
        body:
          'Hazel folds her hands in her apron with a warm, unguarded smile, greeting the Llew brothers as though they were old neighbors rather than proud nobles.\n\n' +
          '"Oh, do come in out of the chill, boys! I\'ve a fresh loaf cooling in the kitchen and berry pie on the table—you must be starved from the road. Please, help yourselves to anything you like."\n\n' +
          'Pemberton draws himself up with polite, aloof reserve: "Most gracious, Madam Branwen, though House Llew does not require charity. We merely stepped in briefly on our way south."',
        actions: [
          {
            label: 'Hear Orion & Hawke',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Hazel Branwen • A Knowing Smile',
                portrait: 'branwen_mother',
                speakerTone: 'brent',
                body:
                  'Orion bows warmly with a genuine smile: "Thank you kindly, Mrs. Branwen—the whole house smells amazing, and we truly appreciate the welcome."\n\n' +
                  'Hawke nods politely, his eyes drifting once more down the timber hallway toward Finch\'s room. Hazel catches the glance immediately, her eyes twinkling with gentle, motherly amusement.\n\n' +
                  '"You know, Hawke dear," Hazel says softly with a knowing smile, "Finch is right down the hall in her workshop—and she\'s been looking for someone with a steady hand to help test her latest gear-spring. Why don\'t you go say hello to her? I have a feeling she\'d be quite glad to see you."\n\n' +
                  'Hawke\'s ears turn bright pink as he clears his throat: "A-ah! Well—if Miss Branwen needs a capable swordsman\'s opinion, it would be rude to refuse!" Orion hides a grin behind his hand.',
                actions: [{ label: 'Thank You, Mrs. Branwen', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }
    const morningMomPending =
      gameStore.seenStoryBeats.has('branwen_home_morning_farewells_active') &&
      !gameStore.seenStoryBeats.has('branwen_home_farewell_mom_done');
    if (morningMomPending) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent Branwen • Saying Goodbye to Mom',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'Brent walks up to his mother beside the parlor hearth, giving her a gentle, reassuring smile.\n\n' +
          '"Mom... Path and I have to head back out on the road again today. We have a real lead on finding Sullivan, and we can\'t wait any longer."',
        actions: [
          {
            label: 'Hear Hazel\'s Well Wishes',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameStore.seenStoryBeats.add('branwen_home_farewell_mom_done');
              void gameStore.saveNow();
              this.motherQuestMarker?.setVisible(this.shouldShowMotherQuestMarker());
              gameStore.emitHudUpdate();
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Hazel Branwen • Branwen Home',
                portrait: 'branwen_mother',
                speakerTone: 'brent',
                body:
                  'A flicker of maternal worry crosses Hazel\'s face as she reaches up to straighten Brent\'s red collar, her eyes glistening before she pulls both Brent and Path into a tight, loving hug.\n\n' +
                  '"Oh, Brent... I knew you wouldn\'t sit still for long, not with a friend in trouble. I\'ll worry over you both every single mile of that road—you know I will—but you carry my heart and all my blessings with you. Stay safe, look after each other, and come home to me when it\'s done."',
                actions: [
                  {
                    label: 'Promise to Be Safe',
                    primary: true,
                    onClick: () => gameEvents.emit('ui:close-dialogue'),
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    const feastPending =
      gameStore.seenStoryBeats.has('branwen_home_welcome_seen') &&
      !gameStore.seenStoryBeats.has('branwen_home_feast_done');
    if (feastPending) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hazel Branwen • Welcome-Home Feast',
        portrait: 'branwen_mother',
        speakerTone: 'brent',
        body:
          'Hazel smiles warmly, smoothing the sleeve of her sage-green gown as the scent of rosemary roast and fresh berry pie drifts from the kitchen.\n\n' +
          '"There you two are! Are you done making yourselves at home and ready for your welcome-home feast? Go freshen up—Brent, I even laid out your clean waistcoat so you can take off that dusty red coat for one evening—and I\'ll call Aldric and Finch to the table!"',
        actions: [
          {
            label: '★ Share the Welcome-Home Feast!',
            primary: true,
            onClick: () => this.playWelcomeHomeFeastCutscene(),
          },
          {
            label: 'Still Exploring — Be Back Soon',
            onClick: () => gameEvents.emit('ui:close-dialogue'),
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (gameStore.isNickActiveInParty()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Hazel Branwen • Branwen Home',
        portrait: 'branwen_mother',
        speakerTone: 'brent',
        body:
          'Hazel turns with a gentle, hospitable smile, folding her hands warmly as she greets the silver-haired newcomer beside Brent and Path—clearly not recognizing the peddler beneath the hatless, scarf-free face.\n\n' +
          '"Oh, welcome to our hearth, sir! Please, come warm yourself by the fire—you look like you\'ve walked a great many miles. Any companion traveling alongside Brent and Path is always welcome under this roof, and there\'s plenty of fresh bread and hot stew waiting in the kitchen whenever you\'re hungry!"',
        actions: [
          {
            label: 'Revisit the Family Feast',
            onClick: () => this.playWelcomeHomeFeastCutscene(),
          },
          { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hazel Branwen • Branwen Home',
      portrait: 'branwen_mother',
      speakerTone: 'brent',
      body:
        'Hazel smiles warmly, smoothing the sleeve of her sage-green gown as she glances fondly between Brent and Path.\n\n' +
        '"Path, sweetheart, you look so much better with a proper meal in you—and Brent, it did my heart good seeing you cleaned up out of that red coat for an evening! There are always leftovers in the kitchen whenever you\'re hungry."',
      actions: [
        {
          label: 'Revisit the Family Feast',
          onClick: () => this.playWelcomeHomeFeastCutscene(),
        },
        { label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    } as DialoguePayload);
  }

  private openFinchDialogue(): void {
    audioManager.playSfx('click');
    audioManager.pushFinchTheme('dialogue');
    if (!gameStore.seenStoryBeats.has('finch_workbench_unlocked')) {
      gameStore.seenStoryBeats.add('finch_workbench_unlocked');
      void gameStore.saveNow();
    }
    if (gameStore.isRedStoryActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • Crimson Sky Outside',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch lowers her brass goggles from the window, frowning at the deep crimson glow pooling across her workbench.\n\n' +
          '"Brent! Thank goodness you stopped by—this Crimson Dusk hasn’t budged an inch, and all my compass needles are spinning in circles! Wait—more importantly... have you seen **Hawke**? Is he doing alright?"\n\n' +
          'Brent offers a reassuring nod: "He’s doing alright, Finch—really. He’s back with Orion, Pemberton, and Lady Llew right now, keeping everyone safe while Path, Nick, and I head for the Starwell." Finch lets out a breath she’d clearly been holding: "Good. Tell him not to do anything reckless until I can yell at him myself!"',
        actions: [
          {
            label: '⚙ Open Tinkerer\'s Workbench',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              gameEvents.emit('ui:open-tinker-workbench');
            },
          },
          { label: '"Will do, Finch."', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • The Whole Crew Together!',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch flips her brass goggles up and practically bounces off her stool when Brent, Path, Orion, and Hawke all file into her workshop together.\n\n' +
          '"Aha! Look at this—my big brother finally stopped trading glares with House Llew long enough to form the sharpest squad in Teyrnas! Hawke, I *told* you not to give up on Pemberton—and look who showed up to back you up!"\n\n' +
          'Hawke rubs the back of his neck with a sheepish grin: "Yeah, yeah—you were right, Finch. Again. Honestly, Branwen\'s not half bad to have on the front line." Brent raises an eyebrow: "High praise from a Llew! Wait—since when are you two on first-name basis?"\n\n' +
          'Orion chuckles warmly while Path hides a smile behind his oak staff. Finch waves a spanner briskly: "Less teasing, more gearing up! My Tinkerer\'s Workbench is open anytime you four need gadgets or clockwork trinkets before heading under Gray\'s stronghold!"',
        actions: [
          {
            label: '⚙ Open Tinkerer\'s Workbench',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              gameEvents.emit('ui:open-tinker-workbench');
            },
          },
          { label: '"Thanks, Finch!"', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (gameStore.isLlewPartyActive()) {
      if (gameStore.isPembertonAbsent()) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Rallying Hawke',
          portrait: 'finch_branwen',
          speakerTone: 'brent',
          body:
            'Finch pushes her brass goggles up onto her forehead the moment Orion and Hawke step into her workshop. One look at the empty space beside them—and the quiet, hollow exhaustion in Hawke\'s eyes—and she sets her wrench down at once.\n\n' +
            '"Hawke... Orion... where\'s Pemberton? Wait—don\'t try to brush me off like you did Mom and Dad. I can see it written all over your face."',
          actions: [
            {
              label: 'Hear Finch Out',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Finch Branwen • Don\'t Give Up on Pem',
                  portrait: 'finch_branwen',
                  speakerTone: 'brent',
                  body:
                    'Hawke exhales shakily, rubbing the back of his neck: "Gray took him, Finch. Straight out of the Starwell—and now he\'s locked behind some impossible cliffside barrier with our mother. Without Pem calling the shots, I don\'t even know if we can pull this off..."\n\n' +
                    'Finch steps right up to Hawke and pokes him firmly in the chest, her eyes fierce and bright: "Hey! Listen to me, Hawke Llew! You didn\'t tear through three ancient ruins, help me wire a harmonic Ward-Breaker with steady hands, and shatter a Veiled barrier just to lose your nerve now!\n\n' +
                    '"You\'re smarter and braver than you ever give yourself credit for—and Orion\'s right beside you. **Don\'t you dare give up the search for Pem!** Every barrier has a weakness, every lock has a seam, and if anyone in Teyrnas is stubborn enough to bring their brother home, it\'s you two."\n\n' +
                    'A faint, genuine spark returns to Hawke\'s eyes as he meets her gaze and nods: "...Thanks, Finch. I needed to hear that. We won\'t stop until Pem\'s back."',
                  actions: [{ label: '"We won\'t give up, Finch."', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
          ],
        } as DialoguePayload);
        return;
      }
      const seen = gameStore.seenStoryBeats;
      const barrierInspected = seen.has('llew_story_barrier_inspected');
      const protoAccepted = seen.has('llew_story_finch_prototype_accepted');
      const hasCapacitor = seen.has('llew_story_comp_capacitor');
      const hasCore = seen.has('llew_story_comp_core');
      const hasCoil = seen.has('llew_story_comp_coil');
      const wardBreakerCrafted = seen.has('llew_story_ward_breaker_crafted');

      // Step 1: Barrier inspected -> Warm Finch/Hawke banter, then Finch agrees to build the Ward-Breaker Prototype!
      if (barrierInspected && !protoAccepted) {
        const showPrototypeQuestOffer = () => {
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Finch Branwen • The Barrier & Finch\'s Prototype',
            portrait: 'finch_branwen',
            speakerTone: 'brent',
            body:
              'Hawke leans in over the workbench as he describes the shimmering violet barrier sealing the Southern Pass to the coast.\n\n' +
              'Finch\'s eyes light up immediately behind her brass goggles as she grabs a piece of chalk and sketches a crackling gear-ring onto her slate.\n\n' +
              '"A harmonic Veiled barrier? Ooh—now *that\'s* a proper engineering puzzle! I can build you a portable Ward-Breaker prototype that\'ll shatter that veil clean off the stone—but I\'ll need three rare resonance components from the South Road wilds:"\n\n' +
              '• **Aether-Quartz Capacitor** — **Sagehollow Cavern-Crypt** (Lv. 10–11, western sage hills)\n' +
              '• **Verdant Resonance Core** — **Briarwood Overgrown Hollow** (Lv. 12–14, eastern briar thicket)\n' +
              '• **Null-Silver Tuning Coil** — **Mossveil Sunken Ruin** (Lv. 14–16, southeastern cliff ridge)\n\n' +
              '"Bring me all three components and I\'ll assemble the Ward-Breaker right here on the spot!"',
            actions: [
              {
                label: 'Accept: Gather All 3 Components',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('ward');
                  seen.add('llew_story_finch_prototype_accepted');
                  this.finchQuestMarker?.setVisible(this.shouldShowFinchQuestMarker());
                  gameStore.emitHudUpdate();
                  void gameStore.saveNow();
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        };

        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch & Hawke • Familiar Sparks',
          portrait: 'hawke',
          speakerTone: 'llew',
          body:
            'The moment the bedroom door opens, Finch pushes her brass goggles up onto her forehead with a sudden bright grin—smudging a fresh streak of grease across her cheek.\n\n' +
            '"Well, well—if it isn\'t my favorite honorary test-pilot! Come to brag about Cinder again, *Hawke*, or did you actually break something interesting?"\n\n' +
            'Hawke\'s ears go pink instantly as he rubs the back of his neck with a lopsided smile: "H-hey, Finch. Didn\'t break anything this time—honest. Actually... we ran into a problem on the road, and you\'re the smartest person I know."',
          actions: [
            {
              label: 'Continue',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Orion & Pemberton • Watching From the Doorway',
                  portrait: 'orion',
                  speakerTone: 'llew',
                  body:
                    'Finch blinks, ducks her head quickly behind a stack of blueprints to hide a pleased flush, and mutters: "Flattery won\'t get you out of holding the soldering tongs, Llew."\n\n' +
                    'Behind them, Orion elbows Pemberton with an enormous, delighted grin, whispering just loud enough to carry: "Will you look at those two, Pem? He turns redder than a Briarhollow apple every time she grins at him—and she\'s been saving her best clockwork charms just for him. Good for our little brother, eh?"\n\n' +
                    'Pemberton pinches the bridge of his nose with a long-suffering sigh, though the corner of his mouth twitches upward: "Orion, please. One brother befriending a Branwen tinkerer is quite enough scandal for Mother to digest once we rescue her... though I will concede the girl has remarkable poise—and she keeps Hawke out of trouble."',
                  actions: [
                    {
                      label: 'Explain the Violet Barrier',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        showPrototypeQuestOffer();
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

      // Step 2: All 3 components gathered -> Finch ropes Hawke into helping assemble the Ward-Breaker Prototype!
      if (protoAccepted && hasCapacitor && hasCore && hasCoil && !wardBreakerCrafted) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • All Three Components Gathered!',
          portrait: 'finch_branwen',
          speakerTone: 'llew',
          body:
            'Finch\'s eyes light up like hearth-lanterns as the brothers lay the Aether-Quartz Capacitor, Verdant Resonance Core, and Null-Silver Tuning Coil across her workbench.\n\n' +
            '"No way—you actually got all three intact?! Oh, this is going to be *glorious*!" She immediately grabs Hawke by the sleeve and tugs him right up to the workbench, pressing a pair of brass calipers into his hands. "Sorry, tall-and-brooding—Pemberton looks like he\'d faint if grease touched his cuffs, so *you\'re* my assistant today! Hold the chassis steady while I solder the harmonic bridge!"\n\n' +
            'Hawke blinks, caught completely off guard as Orion grins from ear to ear: "Best do as the chief engineer says, brother."',
          actions: [
            {
              label: 'Help Finch Assemble the Ward-Breaker',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
                const workbenchArt = 'assets/backgrounds/cutscene_finch_hawke_workbench.jpg';
                gameEvents.emit('ui:play-cutscene', {
                  panels: [
                    {
                      image: workbenchArt,
                      chapter: 'Finch\'s Workshop • Assembling the Ward-Breaker',
                      speaker: 'Finch Branwen',
                      text:
                        '"Alright—capacitor on the left, verdant core dead-center, and the null-silver coil locked tight along the spine! Easy, easy... hold that brass caliper steady for me, *Halston*. One twitch and we\'ll magnetize every spoon in my mother\'s kitchen!"',
                    },
                    {
                      image: workbenchArt,
                      chapter: 'Finch\'s Workshop • Assembling the Ward-Breaker',
                      speaker: 'Hawke Llew',
                      text:
                        'Hawke\'s ears go bright red as he leans closer to steady the gleaming housing, his greatsword leaning safely against the wall behind him. "I *told* you, Miss Branwen—nobody calls me Halston except Pemberton when he\'s lecturing me! It\'s Hawke! ...Though, uh, is that amethyst crystal supposed to spark like that?"',
                    },
                    {
                      image: workbenchArt,
                      chapter: 'Finch\'s Workshop • Assembling the Ward-Breaker',
                      speaker: 'Finch Branwen',
                      text:
                        'Finch laughs, soot smudged across her cheek as she touches the soldering iron to the final silver contact—sending a bright cascade of cyan-and-gold sparks dancing across the bench. "Hah! For a guy who insists on going by the name \'Hawke,\' you\'ve got remarkably steady hands. Now turn that dial two clicks left—there! Listen to that hum!"',
                    },
                    {
                      image: workbenchArt,
                      chapter: 'Finch\'s Workshop • Ward-Breaker Complete!',
                      speaker: 'Orion Llew',
                      text:
                        'A crisp, resonant chord fills the sunlit room as the three relics lock into pure anti-harmonic alignment. Orion whistles softly from the doorway while Pemberton gives a rare, approving nod: "Remarkable craftsmanship, Miss Branwen—and you actually survived the workbench, *Halston*."',
                    },
                  ],
                  finishLabel: 'Take the Ward-Breaker Prototype',
                  onComplete: () => {
                    audioManager.playSfx('levelup');
                    seen.add('llew_story_ward_breaker_crafted');
                    this.finchQuestMarker?.setVisible(this.shouldShowFinchQuestMarker());
                    gameStore.emitHudUpdate();
                    void gameStore.saveNow();
                    audioManager.pushFinchTheme('dialogue');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Finch Branwen • Ward-Breaker Prototype Complete!',
                      portrait: 'finch_branwen',
                      speakerTone: 'llew',
                      body:
                        'Finch wipes her brow and hands the humming brass device straight to Hawke with a triumphant grin.\n\n' +
                        '"There she is—**Finch\'s Ward-Breaker Prototype**, built by the finest engineering team in Teyrnas! Take it straight back down to the **Southern Pass** gate, aim it right at that violet barrier, and pull the brass trigger. It\'ll shatter that veil into harmless stardust!"\n\n' +
                        '"And hey—come back and tell me how loud the *boom* was when it works, alright, *Halston*?"\n\n' +
                        '✦ Key Item Crafted: Finch\'s Ward-Breaker Prototype!\n✦ Objective Updated: Return to the Southern Pass gate and shatter the violet barrier!',
                      actions: [
                        {
                          label: 'Head for the Southern Pass',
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
            },
          ],
        } as DialoguePayload);
        return;
      }

      // Reminder while gathering components
      if (protoAccepted && !wardBreakerCrafted) {
        const compCount = (hasCapacitor ? 1 : 0) + (hasCore ? 1 : 0) + (hasCoil ? 1 : 0);
        const capStatus = hasCapacitor ? '✓ Recovered' : 'Still needed (Sagehollow Cavern-Crypt, Lv. 10–11)';
        const coreStatus = hasCore ? '✓ Recovered' : 'Still needed (Briarwood Overgrown Hollow, Lv. 12–14)';
        const coilStatus = hasCoil ? '✓ Recovered' : 'Still needed (Mossveil Sunken Ruin, Lv. 14–16)';
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Ward-Breaker Components',
          portrait: 'finch_branwen',
          speakerTone: 'brent',
          body:
            `Finch waves a brass caliper from her workbench: "How\'s the component hunt going (${compCount}/3)? My chassis is all bolted and waiting!"\n\n` +
            `• Aether-Quartz Capacitor: ${capStatus}\n` +
            `• Verdant Resonance Core: ${coreStatus}\n` +
            `• Null-Silver Tuning Coil: ${coilStatus}\n\n` +
            'Bring me all three from the South Road dungeons and I\'ll finish the Ward-Breaker right away!',
          actions: [
            {
              label: 'Open Finch\'s Tinkerer\'s Workbench',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
                gameEvents.emit('ui:open-tinker-workbench');
              },
            },
            { label: 'Head Back Out', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
        return;
      }

      const alreadyGifted = gameStore.seenStoryBeats.has('llew_story_finch_gadget_gifted');
      if (!alreadyGifted) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Tinkerer\'s Workshop',
          portrait: 'finch_branwen',
          speakerTone: 'brent',
          body:
            'Finch looks up from a whirring brass assembly, pushing her oversized goggles onto her forehead with an open, welcoming grin.\n\n' +
            '"Whoa—the Llew brothers! Don\'t mind the grease or the spare springs—if you brought steel that needs tuning, my Tinkerer\'s Workbench is open to anyone who appreciates good clockwork!"\n\n' +
            'Pemberton stands stiffly near the doorway, eyeing a ticking flywheel with aloof skepticism: "We have no desire to see ancestral blades turned into noisy novelties, Miss Branwen."\n\n' +
            'Before Pemberton can finish, Hawke steps briskly in front of him—puffing out his chest, smoothing his hair, and leaning one elbow smoothly (almost knocking over a wrench) on the workbench.',
          actions: [
            {
              label: 'Hear Hawke & Finch',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameStore.seenStoryBeats.add('llew_story_finch_gadget_gifted');
                gameStore.battleGadgets.gadget_flash_bomb = (gameStore.battleGadgets.gadget_flash_bomb ?? 0) + 1;
                gameStore.emitHudUpdate();
                void gameStore.saveNow();
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Hawke Llew & Finch Branwen • A Workshop Gift',
                  portrait: 'finch_branwen',
                  speakerTone: 'llew',
                  body:
                    'Hawke flashes his most rehearsed, overly eager grin: "Ahem—pay no mind to my eldest brother, Miss Branwen. A true front-line greatsword demands extraordinary balance, precision wristwork, and someone who appreciates fine craftsmanship! I\'ve felled highland beasts with a single clean arc, you know... and I\'d be honored to test whatever brilliant mod you\'re working on."\n\n' +
                    'Orion stifles a laugh behind his hand while Finch tilts her head, looking Hawke over with an amused, mildly intrigued spark in her eyes. Reaching into a velvet-lined tray, she holds out a gleaming brass sphere with a proud little flourish—clearly wanting to impress him right back.\n\n' +
                    '"Hah—you talk almost as big as my brother, Hawke Llew! Still, a heavy two-handed greatsword *is* a neat balance problem. Here—take one of my Clockwork Flash Bombs! It\'ll come in handy on your adventures. Just open the Gadgets button in the battle menu whenever you\'re in a tight spot and toss it to dazzle your foes!"\n\n' +
                    'Hawke\'s face lights up as he carefully tucks it into his belt: "A genuine Finch Branwen original? I\'ll guard it with my life!"\n\n' +
                    '✦ Received Craftable Battle Gadget: +1 Clockwork Flash Bomb! (Use via the Gadgets button in battle!)',
                  actions: [
                    {
                      label: 'Open Finch\'s Tinkerer\'s Workbench',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');
                        gameEvents.emit('ui:open-tinker-workbench');
                      },
                    },
                    { label: 'Maybe Later', onClick: () => gameEvents.emit('ui:close-dialogue') },
                  ],
                } as DialoguePayload);
              },
            },
          ],
        } as DialoguePayload);
        return;
      }

      if (seen.has('llew_story_barrier_shattered')) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Ward-Breaker Triumph!',
          portrait: 'finch_branwen',
          speakerTone: 'llew',
          body:
            'Finch leaps up from her stool the instant the brothers step inside, spinning a brass wrench in the air with an unstoppable grin.\n\n' +
            '"Ha!! I *knew* it worked—I practically heard the harmonic pop from all the way up here! Tell me everything! Did the violet veil shatter into sparkling dust on the very first shot? Of *course* it did! Admit it, *Halston*—you boys would still be staring at that glowing wall if you hadn\'t had a Branwen engineer on your side!"\n\n' +
            'Hawke chuckles, rubbing the back of his neck while his ears warm slightly: "Alright, alright—you were a lifesaver, Miss Branwen. The whole Southern Pass opened right up."\n\n' +
            'Orion smiles warmly while Pemberton offers a courteous nod: "House Llew is genuinely in your debt, Miss Branwen." Finch beams, tapping her goggles: "Just keep bringing me weird salvage from the coast and we\'ll call it even!"',
          actions: [
            {
              label: 'Open Finch\'s Tinkerer\'s Workbench',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
                gameEvents.emit('ui:open-tinker-workbench');
              },
            },
            { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
        return;
      }

      if (wardBreakerCrafted) {
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Finch Branwen • Ready for the Southern Pass',
          portrait: 'finch_branwen',
          speakerTone: 'llew',
          body:
            'Finch grins up from her workbench, gesturing toward the humming brass device clipped to Hawke\'s belt.\n\n' +
            '"Still carrying my masterpiece around, *Halston*? Take the **Ward-Breaker Prototype** straight down to the **Southern Pass** gate and shatter that violet barrier! Then swing back by and tell me how spectacular it was!"',
          actions: [
            {
              label: 'Open Finch\'s Tinkerer\'s Workbench',
              primary: true,
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:close-dialogue');
                gameEvents.emit('ui:open-tinker-workbench');
              },
            },
            { label: 'Head for the Southern Pass', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
        return;
      }

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • Tinkerer\'s Workshop',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch flips a brass wrench in one hand and flashes Hawke a lively, amused grin.\n\n' +
          '"Back already, Hawke Llew? Don\'t tell me you already used up that Flash Bomb—or did you just miss watching a real inventor work? Bring your blades over to my Tinkerer\'s Workbench whenever you\'ve got salvage to spare!"\n\n' +
          'Hawke straightens his collar with a slightly flustered smirk: "Purely tactical maintenance, Miss Branwen—though your company is certainly an upgrade over Pemberton\'s lectures."\n\n' +
          'Pemberton clears his throat dryly from the doorway while Orion chuckles.',
        actions: [
          {
            label: 'Open Finch\'s Tinkerer\'s Workbench',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              gameEvents.emit('ui:open-tinker-workbench');
            },
          },
          { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
        ],
      } as DialoguePayload);
      return;
    }
    if (this.shouldShowFinchQuestMarker()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent Branwen • Saying Goodbye to Finch',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'Brent leans against the edge of Finch\'s workbench, dodging a spinning brass flywheel with a fond grin.\n\n' +
          '"Hey, little sister—Path and I are heading back out on the road again to track down Sullivan. Don\'t blow up the parlor while we\'re gone, alright?"',
        actions: [
          {
            label: 'Hear Finch',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameStore.seenStoryBeats.add('branwen_home_farewell_finch_done');
              void gameStore.saveNow();
              this.finchQuestMarker?.setVisible(false);
              gameStore.emitHudUpdate();
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Finch Branwen • Eager Inventor',
                portrait: 'finch_branwen',
                speakerTone: 'brent',
                body:
                  'Finch drops her wrench onto the blueprints and marches right up to Brent, grabbing his sleeve with wide, pleading eyes beneath her brass goggles.\n\n' +
                  '"Already?! Brent, come ON—please let me come with you next time!! I\'ve got my new eastern prism lens calibrated, my smoke-flash vials are almost ninety percent predictable, and you KNOW you could use an inventor out there! Promise me—next adventure, I\'m coming with you! ...And bring Sullivan back safe, okay?"',
                actions: [
                  {
                    label: 'Laugh & Promise',
                    primary: true,
                    onClick: () => gameEvents.emit('ui:close-dialogue'),
                  },
                ],
              } as DialoguePayload);
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (gameStore.seenStoryBeats.has('sr_finch_field_test_done')) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Returning Home • Field Test Report',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          'You step up beside the cluttered workbench and hold out the gleaming Clockwork Ward-Compass, its brass needles humming steadily in your palm, with a warm, proud grin.\n\n' +
          '"Hey, little sister—I wanted to stop back by and thank you for the devices. Your courier caught us on the road, and we ran the field test right against a real anomaly. It worked like a charm—total success. Couldn\'t have opened the pass without your handiwork."',
        actions: [
          {
            label: 'Hear Her Reaction',
            primary: true,
            onClick: () => {
              audioManager.playSfx('heal');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Younger Sister • Proud Tinkerer',
                portrait: 'finch_branwen',
                speakerTone: 'brent',
                body:
                  'Her eyes light up wide beneath her brass goggles as she drops her spanner and lets out a delighted cheer, practically bouncing on her heels beside the blueprints.\n\n' +
                  '"YES!! I KNEW the prism-gear calibration would hold! Not even a single singed spring?! Ha—wait till Mom and Dad hear my clockwork devices actually saved the day out there! Keep that compass close, big brother—and whenever you swing back through home, my workbench is always open if you need fresh gadgets!"',
                actions: [
                  {
                    label: 'Open Tinker Workbench',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      gameEvents.emit('ui:open-tinker-workbench');
                    },
                  },
                  {
                    label: 'Smile & Step Back',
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

    if (gameStore.isNickActiveInParty()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • Eager Inventor',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch pushes her brass goggles up onto her forehead, squints at the silver-haired traveler standing behind Brent—and then lets out an ear-splitting gasp as Nick lets slip a soft, amused chuckle.\n\n' +
          '"HOLD EVERYTHING!! Wait a second—NICK?! It IS you!! No hat, no scarf, glowing eyes and all—you\'re NICK from the curio cart!"',
        actions: [
          {
            label: 'Hear Nick\'s Reaction',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Nick • Caught Off Guard',
                portrait: 'nick',
                speakerTone: 'neutral',
                body:
                  'Nick blinks in genuine surprise, rubbing the back of his neck with a sheepish grin.\n\n' +
                  '"Well I\'ll be... your mother and father walked right past me in the hall without blinking, young lady. How on earth did you spot me so fast?"',
                actions: [
                  {
                    label: 'Hear Finch',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Finch Branwen • Sharp Ears',
                        portrait: 'finch_branwen',
                        speakerTone: 'brent',
                        body:
                          'Finch beams proudly, tapping her ear with a brass wrench.\n\n' +
                          '"Hah! Easy—I\'d recognize that laugh anywhere! After all the afternoons I\'ve spent haggling over clockwork springs by your cart? No disguise in Teyrnas could hide THAT chuckle from me! Don\'t worry, though—my lips are sealed... just bring me back something weird from the South Road!"',
                        actions: [
                          {
                            label: 'Laugh & Step Back',
                            primary: true,
                            onClick: () => gameEvents.emit('ui:close-dialogue'),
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
      return;
    }
    if (!gameStore.seenStoryBeats.has('branwen_home_finch_hawke_talk')) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Finch Branwen • Eccentric Inventor',
        portrait: 'finch_branwen',
        speakerTone: 'brent',
        body:
          'Finch pushes her brass-rimmed goggles higher up onto her copper-red hair, grinning brightly with a tiny smudge of charcoal on her cheek.\n\n' +
          '"Brent!! Path!! Look—don\'t touch the copper coil on the left, it\'s still calibrated! I\'ve been half-convinced you two vanished off the edge of the map! Tell me everything—did you run into real specters? Any dashing—er, ridiculous—rivals on the road?"',
        actions: [
          {
            label: 'Put in a Good Word for Hawke',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent Branwen • Keeping His Promise',
                portrait: 'brent',
                speakerTone: 'brent',
                body:
                  'Brent chuckles, rubbing the back of his neck as a memory from the Llew Mansion cellar crosses his face.\n\n' +
                  '"Actually... funny you should ask. We ran into the Llew brothers—and before you roll your eyes, Hawke really came through for us. When a sorcerer locked all of us behind iron bars in the Llew cellar, Pemberton was ready to leave us down there, and Hawke stepped right up, picked our lock in three seconds flat with a bent waistcoat clasp, and got us out."',
                actions: [
                  {
                    label: 'Finish Vouching for Hawke',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:show-dialogue', {
                        speaker: 'Brent Branwen • Finch\'s Bedroom',
                        portrait: 'brent',
                        speakerTone: 'brent',
                        body:
                          'Brent grins slyly at his younger sister.\n\n' +
                          '"He made me promise to tell you what a great guy he is next time I saw you. And honestly? Underneath all the swagger and tavern jokes, he\'s sharp, quick on his feet, and has a good heart when it counts."',
                        actions: [
                          {
                            label: 'Hear Path Chime In',
                            primary: true,
                            onClick: () => {
                              audioManager.playSfx('click');
                              gameEvents.emit('ui:show-dialogue', {
                                speaker: 'Path Dunning • Finch\'s Bedroom',
                                portrait: 'path',
                                speakerTone: 'path',
                                body:
                                  'Path smiles warmly, resting a hand lightly on his oak staff as he nods in agreement.\n\n' +
                                  '"Brent isn\'t exaggerating, Finch. It was a tense night—we were all bruised and rattled—yet Hawke kept everyone\'s spirits up, didn\'t hesitate to free us the moment his own door swung open, and you were the very first person on his mind the second we were out of that cell. You could do far worse than a rogue who thinks of you mid-jailbreak."',
                                actions: [
                                  {
                                    label: 'See Finch\'s Reaction',
                                    primary: true,
                                    onClick: () => {
                                      audioManager.playSfx('click');
                                      gameStore.seenStoryBeats.add('branwen_home_finch_hawke_talk');
                                      void gameStore.saveNow();
                                      gameEvents.emit('ui:show-dialogue', {
                                        speaker: 'Finch Branwen • Flustered Inventor',
                                        portrait: 'finch_branwen',
                                        speakerTone: 'brent',
                                        body:
                                          'Finch blinks twice, turns bright crimson all the way to the tips of her ears, and nearly drops the brass caliper in her hand.\n\n' +
                                          '"A—a bent waistcoat clasp?! Well, mechanically speaking, tensioning a warded cellar tumbler with soft brass is—I mean, that\'s actually quite nimble! Not that I\'m impressed!! ...Okay, maybe a tiny bit impressed. Don\'t you dare tell him I said that if you run into him again, Brent!"\n\n' +
                                          'She exhales with a sheepish, beaming grin and reaches out to bump Brent\'s shoulder. "Mostly, I\'m just glad you and Path made it home in one piece. If you need any gadgets, lantern lenses, or wild ideas to help find Sullivan, my workbench is all yours!"',
                                        actions: [
                                          {
                                            label: 'Smile & Step Back',
                                            primary: true,
                                            onClick: () => gameEvents.emit('ui:close-dialogue'),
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
      return;
    }

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Finch Branwen • Eccentric Inventor',
      portrait: 'finch_branwen',
      speakerTone: 'brent',
      body:
        'Finch pushes her brass-rimmed goggles higher up onto her copper-red hair, grinning brightly with a tiny smudge of charcoal on her cheek.\n\n' +
        '"Still calibrating the copper coil, Brent—no poking! And remember, not a word to Hawke about my \'mechanically impressed\' remark! Oh, and if you two found any salvage, brass gears, coiled springs, or cut lenses on the road, bring them straight to my Tinkerer\'s Workbench!"',
      actions: [
        {
          label: '"What can you build at your workbench, Finch?"',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add('finch_workbench_unlocked');
            void gameStore.saveNow();
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Finch Branwen • Tinkerer\'s Pride',
              portrait: 'finch_branwen',
              speakerTone: 'brent',
              body:
                'Finch\'s eyes light up like twin brass lanterns—she practically bounces on her heels as she gestures proudly toward her cluttered wooden workbench.\n\n' +
                '"Ooh, I\'m SO glad you asked!! Look—give me a handful of road salvage and I can whip up single-use Battle Gadgets you can trigger right from your Gadgets pouch in combat! Blinding Flash Bombs that rattle monsters\' aim, spring-loaded Mend Capsules for instant emergency patching, crackling Arc Snares that sap a foe\'s bite, and Smoke Canisters to slip past heavy blows!\n\n' +
                'AND that\'s not even half of it! I can bolt custom Clockwork Weapon Mods straight onto your rapier and Path\'s staff—Serrated Cogs, Rivet Guards, Prism Focuses, Quick-Wind springs—and forge wearable Clockwork Trinkets with automatic battle triggers! My blueprints rotate as I tinker, so check back whenever you gather fresh scrap!"',
              actions: [
                {
                  label: 'Open Finch\'s Tinkerer\'s Workbench',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    gameEvents.emit('ui:open-tinker-workbench');
                  },
                },
                { label: '"Impressive work, little sister!"', onClick: () => gameEvents.emit('ui:close-dialogue') },
              ],
            } as DialoguePayload);
          },
        },
        {
          label: 'Use Finch\'s Tinkerer\'s Workbench',
          onClick: () => {
            audioManager.playSfx('click');
            gameStore.seenStoryBeats.add('finch_workbench_unlocked');
            void gameStore.saveNow();
            gameEvents.emit('ui:close-dialogue');
            gameEvents.emit('ui:open-tinker-workbench');
          },
        },
        { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
      ],
    } as DialoguePayload);
  }

  private openPianoMenu(): void {
    audioManager.playSfx('click');
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Branwen Parlor Piano',
        portrait: 'pemberton',
        speakerTone: 'llew',
        body:
          'A well-loved mahogany upright piano stands beneath the tapestry, its ivory keys worn smooth and sheet music propped neatly on the stand.\n\n' +
          'Pemberton inspects the polished wood with an appreciative tilt of his head: "A surprisingly fine tonewood—well-tuned, too, by the look of the felt. Still, it would be poor manners to commandeer another family\'s instrument uninvited."\n\n' +
          'Orion chuckles softly: "Besides, Pem, none of us have touched a keyboard since Mother stopped our lessons—Hawke would probably snap a string on the first chord." Hawke scoffs: "Hey! I had great rhythm!"',
        actions: [{ label: 'Step Back', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
      } as DialoguePayload);
      return;
    }
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Branwen Parlor Piano',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'Sheet music rests open on the polished mahogany upright piano beneath the pastoral tapestry. Choose a tune for Brent to play:',
      actions: PIANO_TUNES.map((tune) => ({
        label: tune.label,
        primary: tune.id !== 'stop_piano',
        onClick: () => {
          audioManager.playSfx('click');
          if (tune.id === 'stop_piano') {
            this.playingPiano = false;
            audioManager.playBgm('branwen_home');
            this.player.setPosition(688, 572).setDepth(572);
            this.playerShadow.setPosition(688, 570).setDepth(571);
            this.applyHeroFacing(this.player, 'brent', 'down', false, false);
            gameEvents.emit('ui:close-dialogue');
            return;
          }
          this.playingPiano = true;
          audioManager.playBgm(tune.track);
          this.player.setPosition(688, 558).setDepth(558);
          this.playerShadow.setPosition(688, 556).setDepth(557);
          if (this.anims.exists('brent-piano-back-play')) {
            this.player.setScale(0.33).setFlipX(false).play('brent-piano-back-play');
          } else if (this.textures.exists('brent_piano_back')) {
            this.player.setTexture('brent_piano_back').setScale(0.33).setFlipX(false);
          } else if (this.anims.exists('brent-piano-play')) {
            this.player.setScale(0.33).setFlipX(false).play('brent-piano-play');
          } else if (this.textures.exists('brent_piano')) {
            this.player.setTexture('brent_piano').setScale(0.33).setFlipX(false);
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Brent at the Piano',
            portrait: 'brent',
            speakerTone: 'brent',
            body: tune.note,
            actions: [
              {
                label: 'Choose Another Tune',
                primary: true,
                onClick: () => this.openPianoMenu(),
              },
              {
                label: 'Stand Up from the Bench',
                onClick: () => {
                  audioManager.playSfx('click');
                  this.playingPiano = false;
                  this.player.setPosition(688, 572).setDepth(572);
                  this.playerShadow.setPosition(688, 570).setDepth(571);
                  this.applyHeroFacing(this.player, 'brent', 'down', false, false);
                  gameEvents.emit('ui:close-dialogue');
                },
              },
            ],
          } as DialoguePayload);
        },
      })),
    } as DialoguePayload);
  }

  private sparringActive = false;

  private openSparringDummyMenu(): void {
    if (this.sparringActive) return;
    audioManager.playSfx('click');
    if (gameStore.isLlewPartyActive()) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Courtyard Sparring Dummy & Training Rack',
        portrait: 'pemberton',
        speakerTone: 'llew',
        body:
          'A weathered burlap-wrapped sparring post stands beside a rustic timber rack holding wooden practice blades and a woven buckler.\n\n' +
          'Pemberton eyes the straw-stuffed post critically: "Hardly the marble fencing court back at the estate, yet a true duelist keeps his wrists sharp wherever he stands."',
        actions: [
          {
            label: 'Practice Dual-Rapier Footwork',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.runRapierDrill();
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
      return;
    }
    const learnedWards = Array.from(gameStore.learnedHunterWards);
    const wardHint =
      learnedWards.length > 0
        ? `Brent can also test his protective wards (${learnedWards.length} learned) against the target post.`
        : 'Brent can also channel a basic protective ward rune to test its resonance in the open air.';
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Courtyard Sparring Dummy & Training Rack',
      portrait: 'brent',
      speakerTone: 'brent',
      body:
        'A weathered burlap-wrapped sparring post stands beside a rustic timber rack holding wooden practice rapiers and a woven buckler—the very spot where Aldric taught Brent his first lunges.\n\n' +
        wardHint,
      actions: [
        {
          label: 'Practice Rapier Drills',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            this.runRapierDrill();
          },
        },
        {
          label: 'Test Protective Wards',
          primary: false,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
            this.runWardDrill();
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

  private runRapierDrill(): void {
    if (this.sparringActive) return;
    this.sparringActive = true;
    const isLlew = gameStore.isLlewPartyActive();
    const dummyX = this.sparringDummySprite?.x ?? 758;
    const dummyY = this.sparringDummySprite?.y ?? 588;
    const strikeX = dummyX - 78;
    const strikeY = dummyY + 4;

    this.playerFacing = 'right';
    this.facingRight = true;
    this.player.setPosition(strikeX, strikeY).setDepth(strikeY);
    this.playerShadow.setPosition(strikeX, strikeY - 2).setDepth(strikeY - 1);

    audioManager.playSfx(isLlew ? 'pemberton_rapier' : 'rapier');
    const atkAnim = isLlew ? 'pemberton-attack' : 'brent-attack';
    if (this.anims.exists(atkAnim)) {
      this.player.setFlipX(false).play(atkAnim);
    }

    this.tweens.add({
      targets: this.player,
      x: strikeX + 26,
      duration: 180,
      yoyo: true,
      ease: 'Quad.easeOut',
      onYoyo: () => {
        if (this.sparringDummySprite) {
          this.tweens.add({
            targets: this.sparringDummySprite,
            angle: 11,
            x: dummyX + 7,
            duration: 95,
            yoyo: true,
            repeat: 1,
            ease: 'Sine.easeOut',
            onComplete: () => {
              this.sparringDummySprite?.setAngle(0).setX(dummyX);
            },
          });
        }
        for (let i = 0; i < 8; i++) {
          const spark = this.add
            .circle(
              dummyX - 18 + Phaser.Math.Between(-8, 12),
              dummyY - 62 + Phaser.Math.Between(-18, 18),
              Phaser.Math.FloatBetween(2.5, 5),
              i % 2 === 0 ? 0xf6d88b : 0xfff5d6,
              0.92
            )
            .setDepth(dummyY + 12);
          this.tweens.add({
            targets: spark,
            x: spark.x + Phaser.Math.Between(-42, 56),
            y: spark.y + Phaser.Math.Between(-36, 26),
            alpha: 0,
            duration: 360,
            ease: 'Quad.easeOut',
            onComplete: () => spark.destroy(),
          });
        }
      },
      onComplete: () => {
        this.time.delayedCall(260, () => {
          this.sparringActive = false;
          if (!this.scene.isActive('BranwenHomeScene')) return;
          if (this.player.anims.isPlaying) this.player.anims.stop();
          this.applyHeroFacing(this.player, 'brent', 'right', false, false);
          const firstDrill = !gameStore.discoveredSites.has('home_sparring_rapier_drill');
          if (firstDrill) {
            gameStore.discoveredSites.add('home_sparring_rapier_drill');
            gameStore.stats.xp += 15;
            void gameStore.saveNow();
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
          }
          if (isLlew) {
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Courtyard Dual-Rapier Drill',
              portrait: 'pemberton',
              speakerTone: 'llew',
              body:
                'Pemberton snaps through a razor-sharp double-lunge, scoring two neat parallel lines across the burlap post before flicking his blades back into a crisp guard.\n\n' +
                'Orion lets out an appreciative whistle: "Clean form as ever, Pem—just don\'t chop their practice post clean in half!"' +
                (firstDrill ? '\n\n✦ First Courtyard Drill Bonus: +15 XP!' : ''),
              actions: [
                {
                  label: 'Run Another Drill',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:close-dialogue');
                    this.openSparringDummyMenu();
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
            return;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Courtyard Rapier Drill',
            portrait: 'brent',
            speakerTone: 'brent',
            body:
              'Brent snaps into a crisp lunge and drives two rapid thrusts dead-center into the painted red target ring, sending a puff of dry straw drifting across the sunlit lawn!\n\n' +
              'Path applauds from the cobblestone path: "Cleaner footwork every time, Cutlass—your guard barely even wavered on the recovery."' +
              (firstDrill ? '\n\n✦ Courtyard Practice Complete (+15 XP)!' : ''),
            actions: [
              {
                label: 'Run Another Drill',
                primary: true,
                onClick: () => {
                  audioManager.playSfx('click');
                  gameEvents.emit('ui:close-dialogue');
                  this.openSparringDummyMenu();
                },
              },
              {
                label: 'Sheathe Rapier',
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

  private runWardDrill(): void {
    if (this.sparringActive) return;
    this.sparringActive = true;
    const dummyX = this.sparringDummySprite?.x ?? 758;
    const dummyY = this.sparringDummySprite?.y ?? 588;
    const castX = dummyX - 88;
    const castY = dummyY + 6;

    this.playerFacing = 'right';
    this.facingRight = true;
    this.applyHeroFacing(this.player, 'brent', 'right', false, false);
    this.player.setPosition(castX, castY).setDepth(castY);
    this.playerShadow.setPosition(castX, castY - 2).setDepth(castY - 1);

    audioManager.playSfx('ward');
    const ring = this.add
      .image(castX + 26, castY - 56, 'veiled_rune_ring')
      .setTint(0xffe08c)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.18)
      .setAlpha(0.95)
      .setDepth(castY + 14);
    const glow = this.add
      .image(castX + 26, castY - 56, 'soft_glow')
      .setTint(0x9fe0ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.6)
      .setAlpha(0.75)
      .setDepth(castY + 13);

    this.tweens.add({
      targets: ring,
      scale: 0.95,
      angle: 130,
      alpha: 0,
      duration: 780,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.tweens.add({
      targets: glow,
      scale: 2.3,
      alpha: 0,
      duration: 760,
      ease: 'Quad.easeOut',
      onComplete: () => glow.destroy(),
    });

    this.time.delayedCall(820, () => {
      this.sparringActive = false;
      if (!this.scene.isActive('BranwenHomeScene')) return;
      const firstWard = !gameStore.discoveredSites.has('home_sparring_ward_drill');
      if (firstWard) {
        gameStore.discoveredSites.add('home_sparring_ward_drill');
        gameStore.stats.xp += 15;
        void gameStore.saveNow();
        gameStore.emitHudUpdate();
        audioManager.playSfx('heal');
      }
      const learnedCount = gameStore.learnedHunterWards.size;
      const wardSummary =
        learnedCount > 0
          ? `Golden and azure runes flare cleanly between Brent and the sparring post—every one of his ${learnedCount} learned Hunter wards resonates steady and true in the afternoon air.`
          : 'A bright ring of protective runes flares cleanly between Brent and the sparring post, holding steady in the warm courtyard breeze before fading into pale sparks.';
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Courtyard Ward Practice',
        portrait: 'brent',
        speakerTone: 'brent',
        body:
          wardSummary +
          '\n\nBrent exhales with a satisfied nod: "Still sharp. Whatever waits down the road next, my wards will hold."' +
          (firstWard ? '\n\n✦ Ward Resonance Tested (+15 XP)!' : ''),
        actions: [
          {
            label: 'Continue Practicing',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              this.openSparringDummyMenu();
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
    });
  }

  private transitionToRoom(
    nextRoom: BranwenHomeRoomId,
    spawnPos: { x: number; y: number },
    facing: FacingDirection
  ): void {
    if (this.transitioning) return;
    this.transitioning = true;
    audioManager.playSfx('click');
    this.cameras.main.fadeOut(220, 14, 12, 10);
    this.time.delayedCall(230, () => {
      this.scene.restart({
        roomId: nextRoom,
        returnPos: this.returnPos,
        spawnPos,
        facing,
      });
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
    if (x < 48 || x > ROOM_W - 48 || y < 120 || y > ROOM_H - 22) return true;
    if (this.walkablePolygon.length >= 3 && !this.pointInPolygon(x, y, this.walkablePolygon)) {
      return true;
    }
    const pad = 16;
    for (const b of this.blockers) {
      if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
        return true;
      }
    }
    return false;
  }

  private getHomeScaleMult(): number {
    if (this.roomId === 'finch_bedroom') return 2.2;
    if (this.roomId === 'parents_bedroom') return 2.14;
    if (this.roomId === 'kitchen') return 1.92;
    if (this.roomId === 'brent_bedroom') return 2.18;
    if (this.roomId === 'main_hall') return 1.64;
    return 1.05; // exterior_grounds
  }

  private applyHeroFacing(
    sprite: Phaser.GameObjects.Sprite,
    who: 'brent' | 'path',
    dir: FacingDirection,
    moving: boolean,
    running: boolean
  ): void {
    const homeScaleMult = this.getHomeScaleMult();

    if (gameStore.isLlewPartyActive()) {
      const bro = gameStore.isPembertonAbsent() ? (who === 'brent' ? 'orion' : 'hawke') : who === 'brent' ? 'pemberton' : 'orion';
      const targetHeightPx = (bro === 'orion' ? 132 : bro === 'pemberton' ? 126 : 108) * homeScaleMult;
      const allowRunAnim = running && this.roomId === 'exterior_grounds';
      const applyLlewScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        const s = getLlewScaleForHeight(key, targetHeightPx, fh);
        sprite.setOrigin(0.5, 1).setScale(s);
      };
      if (dir === 'left' || dir === 'right') {
        sprite.setFlipX(dir === 'left');
        if (moving) {
          const animKey = allowRunAnim ? `${bro}-unarmed-run` : `${bro}-unarmed-walk`;
          if (this.anims.exists(animKey)) {
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
              sprite.play(animKey);
            }
            applyLlewScale(animKey);
            return;
          }
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey = `${bro}_unarmed`;
        if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        applyLlewScale(idleKey);
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = allowRunAnim ? 'run' : 'walk';
        const animKey = dir === 'up' ? `${bro}-unarmed-${verb}-up` : `${bro}-unarmed-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          applyLlewScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = dir === 'up' ? `${bro}_unarmed_back` : `${bro}_unarmed_front`;
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyLlewScale(idleKey);
      return;
    }

    const baseScaleY =
      (who === 'brent'
        ? this.roomId === 'kitchen'
          ? 0.415
          : 0.38
        : this.roomId === 'main_hall'
          ? 0.36
          : 0.39) * homeScaleMult;
    const applyCompScale = (key: string) => {
      const sy = baseScaleY * getPartyAnimScaleComp(key);
      const sx = who === 'path' ? sy * 0.86 : sy;
      sprite.setOrigin(0.5, 1).setScale(sx, sy);
    };

    if (who === 'brent') {
      sprite.setFlipX(false);
      const allowRunAnim = running && this.roomId === 'exterior_grounds';
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(dir, moving, allowRunAnim, feathered);
      if (moving && this.anims.exists(poseKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== poseKey) {
          sprite.play(poseKey);
        }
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
        // Inside Branwen Home interior rooms, always use the calm walking animation (keep running enabled outside in the yard)
        const allowRunAnim = running && this.roomId === 'exterior_grounds';
        const animKey = allowRunAnim ? 'path-run' : 'path-walk';
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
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
      const animKey = dir === 'up' ? 'path-walk-up' : 'path-walk-down';
      if (this.anims.exists(animKey)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey);
        }
        applyCompScale(animKey);
        return;
      }
    }
    if (sprite.anims.isPlaying) sprite.anims.stop();
    const idleKey = dir === 'up' ? 'path_back' : 'path_front';
    if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
    applyCompScale(idleKey);
  }

  private applyPartyNickFacing(dir: FacingDirection, moving: boolean, running: boolean): void {
    const sprite = this.partyNickSprite;
    if (!sprite || !sprite.active) return;
    const homeScaleMult = this.getHomeScaleMult();

    if (gameStore.isLlewPartyActive()) {
      const targetHeightPx = 104 * homeScaleMult;
      const allowRunAnim = running && this.roomId === 'exterior_grounds';
      const hawkeTravel = gameStore.isHawkeTravelOutfitActive();
      const applyHawkeScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        const s = getLlewScaleForHeight(key, targetHeightPx, fh);
        sprite.setOrigin(0.5, 1).setScale(s);
      };
      if (dir === 'left' || dir === 'right') {
        const animKey = hawkeTravel
          ? allowRunAnim
            ? 'hawke-travel-unarmed-run'
            : 'hawke-travel-unarmed-walk'
          : allowRunAnim
            ? 'hawke-unarmed-run'
            : 'hawke-unarmed-walk';
        if (moving && this.anims.exists(animKey)) {
          // hawke_unarmed_run_8x4 natively faces left, while travel/walk sheets face right
          sprite.setFlipX(animKey === 'hawke-unarmed-run' ? dir === 'right' : dir === 'left');
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          applyHawkeScale(animKey);
          return;
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleSide = hawkeTravel && this.textures.exists('hawke_travel_unarmed') ? 'hawke_travel_unarmed' : 'hawke_unarmed';
        if (this.textures.exists(idleSide) && sprite.texture.key !== idleSide) {
          sprite.setTexture(idleSide);
        }
        // hawke_unarmed.png natively faces left; hawke_travel_unarmed.png natively faces right
        sprite.setFlipX(idleSide === 'hawke_unarmed' ? dir === 'right' : dir === 'left');
        applyHawkeScale(idleSide);
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = allowRunAnim ? 'run' : 'walk';
        const animKey = hawkeTravel
          ? dir === 'up'
            ? `hawke-travel-unarmed-${verb}-up`
            : `hawke-travel-unarmed-${verb}-down`
          : dir === 'up'
            ? `hawke-unarmed-${verb}-up`
            : `hawke-unarmed-${verb}-down`;
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          applyHawkeScale(animKey);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = hawkeTravel
        ? dir === 'up'
          ? 'hawke_travel_unarmed_back'
          : 'hawke_travel_unarmed_front'
        : dir === 'up'
          ? 'hawke_unarmed_back'
          : 'hawke_unarmed_front';
      if (this.textures.exists(idleKey) && sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      applyHawkeScale(idleKey);
      return;
    }

    const pathHeight = 350 * (this.roomId === 'main_hall' ? 0.36 : 0.39) * homeScaleMult;
    const nickTargetHeight = pathHeight * 0.88;
    const allowRunAnim = running && this.roomId === 'exterior_grounds';

    if (dir === 'left' || dir === 'right') {
      sprite.setFlipX(dir === 'left');
      if (moving) {
        const animKey = allowRunAnim ? 'nick-run-side' : 'nick-walk-side';
        if (this.anims.exists(animKey)) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== animKey) {
            sprite.play(animKey);
          }
          sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(animKey, nickTargetHeight));
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = this.textures.exists('nick_side') ? 'nick_side' : 'npc_nick_revealed';
      if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
      sprite.setOrigin(0.5, 1).setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
      return;
    }

    sprite.setFlipX(false);
    if (moving) {
      const animKey =
        dir === 'up'
          ? allowRunAnim
            ? 'nick-run-back'
            : 'nick-walk-back'
          : allowRunAnim
            ? 'nick-run-front'
            : 'nick-walk-front';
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

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    for (const g of this.glows) {
      g.sprite.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 2.8 + g.phase) * 0.05);
    }

    if (this.dialogueOpen || this.transitioning || this.lawnSequenceActive) {
      if (!this.playingPiano && !this.partySittingOnLawn && !this.partyLawnWalkActive) {
        this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
        this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
        this.applyPartyNickFacing(this.partyNickFacing, false, false);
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

    const isInterior = this.roomId !== 'exterior_grounds';
    const isRunning = !isInterior && ((Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld()) || gpSprint);
    const speed = isInterior ? 268 : isRunning ? 305 : 225;

    if (vx !== 0 || vy !== 0) {
      this.playingPiano = false;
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
        if (this.pathTrail.length > 64) this.pathTrail.shift();
      }
    }

    if (movedThisFrame) {
      this.stepAudioTimer += dt;
      if (this.stepAudioTimer >= (isRunning ? 0.28 : 0.42)) {
        this.stepAudioTimer = 0;
        audioManager.playManorFloorboardStep();
      }
    }

    if (!this.playingPiano) {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, moving, isRunning);
    }
    this.player.setDepth(this.player.y);
    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);

    const compTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 13)] ?? {
      x: this.player.x - (this.facingRight ? 88 : -88),
      y: this.player.y + 14,
    };
    const cdx = compTarget.x - this.companion.x;
    const cdy = compTarget.y - this.companion.y;
    const cdist = Math.hypot(cdx, cdy);
    const compMoving = cdist > 22;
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

    if (this.partyNickSprite && this.partyNickShadow) {
      const nickTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 25)] ?? {
        x: this.companion.x - (this.facingRight ? 82 : -82),
        y: this.companion.y + 10,
      };
      const ndx = nickTarget.x - this.partyNickSprite.x;
      const ndy = nickTarget.y - this.partyNickSprite.y;
      const ndist = Math.hypot(ndx, ndy);
      const nickMoving = ndist > 24;
      if (nickMoving) {
        const step = Math.min(ndist, speed * 0.95 * dt);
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

    // Proximity-only highlight ring + bottom prompt (no floating item name plates!)
    let nearest: HomeInteractive | null = null;
    let bestD = Infinity;
    for (const pt of this.interactives) {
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
      this.promptBanner.setText(`[E / Space] ${nearest.label}`).setVisible(true);
      if (
        gpInteractPressed ||
        (this.keys && (Phaser.Input.Keyboard.JustDown(this.keys.E) || Phaser.Input.Keyboard.JustDown(this.keys.SPACE)))
      ) {
        nearest.onInteract();
      }
    } else {
      this.interactHighlightRing.setVisible(false);
      this.promptBanner.setVisible(false);
    }
  }
}
