import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import { MStoryFollowersController } from '../mStoryFollowers';
import { CAMPFIRE_RECIPES, INN_HEARTH_FEAST_CUTSCENE_PANELS, INN_LLEW_CUTSCENE_PANELS, LOST_BOOKS, TAROT_READING_COST } from '../data';
import { gameEvents, isGlobalShiftHeld } from '../platform';
import {
  STABLE_BOARD_FEE,
  STABLE_CARE_FEE,
  STABLE_FEED_ALL_FEE,
  STABLE_STALL_COUNT,
  STABLE_SWAP_FEE,
  gameStore,
  getMountBondInfo,
} from '../state';
import { openOrionDiceMiniGame } from '../diceGame';
import { openHarborCardGame } from '../harborCardGame';
import { openHawkePickpocketMiniGame } from '../pickpocketMiniGame';
import { getLlewScaleForHeight, getNickScaleForHeight } from '../spriteScale';
import type { DialoguePayload, FacingDirection, PartyMemberId, SavedLocation } from '../types';
import { getHorseCoatVisuals } from '../wildHorses';

export type InteriorId = 'inn' | 'library' | 'stable' | 'abandoned_farmhouse' | 'salted_anchor';

interface InteriorInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

interface InteriorBlocker {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ROOM_W = 1376;
const ROOM_H = 768;

export class InteriorScene extends Phaser.Scene {
  private interiorId: InteriorId = 'inn';
  private returnScene: 'OverworldScene' | 'SouthernCoastScene' = 'OverworldScene';
  private returnPos = { x: 5285, y: 1920 };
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

  private interactives: InteriorInteractive[] = [];
  private blockers: InteriorBlocker[] = [];
  private glows: Array<{ sprite: Phaser.GameObjects.Image; baseAlpha: number; phase: number }> = [];
  private stableStallObjects: Phaser.GameObjects.GameObject[] = [];
  private pathTrail: Array<{ x: number; y: number }> = [];
  private mStoryFollowers: MStoryFollowersController | null = null;
  private bardSprite: Phaser.GameObjects.Image | null = null;
  private bardBaseScale = 0.34;
  private bardNoteTimer = 0;
  private scoutSprite: Phaser.GameObjects.Image | null = null;
  private scoutBaseY = 468;
  private scoutLaughTimer = 0;
  private scoutLaughIdx = 0;
  private eldestBrotherSprite: Phaser.GameObjects.Image | null = null;
  private eldestBrotherBaseY = 536;
  private eldestBrotherBaseScale = 0.31;
  private eldestBrotherRemarkTimer = 0;
  private eldestBrotherRemarkIdx = 0;
  private middleBrotherSprite: Phaser.GameObjects.Image | null = null;
  private middleBrotherBaseY = 536;
  private middleBrotherBaseScale = 0.33;
  private middleBrotherCheerTimer = 0;
  private middleBrotherCheerIdx = 0;
  private mouserSprite: Phaser.GameObjects.Image | null = null;
  private mouserBaseScale = 0.175;
  private mouserBaseY = 318;
  private mouserResponseIdx = 0;
  private mouserEarTwitchTimer = 2.8;
  private mouserEarTwitchElapsed = -1;
  private mouserZzzTimer = 2.4;
  private mouserPetWiggleTimer = 0;
  private rowanSprite: Phaser.GameObjects.Image | null = null;
  private rowanBaseScale = 0.23;
  private birdcageSprite: Phaser.GameObjects.Sprite | null = null;
  private birdAmbientTweetTimer = 4.5;
  private birdResponseIdx = 0;
  private innLlewQuestMarker: Phaser.GameObjects.Text | null = null;
  private innBramQuestMarker: Phaser.GameObjects.Text | null = null;
  private tavernCutsceneActive = false;

  private moveTarget: { x: number; y: number } | null = null;
  private pendingInteract: InteriorInteractive | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private interactHighlightRing!: Phaser.GameObjects.Arc;
  private interactHighlightTag!: Phaser.GameObjects.Text;
  private promptBanner!: Phaser.GameObjects.Text;
  private dialogueOpen = false;
  private exiting = false;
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
  private brentDancing = false;
  private brentWalkingToDance = false;
  private brentDanceTarget: { x: number; y: number } = { x: 685, y: 475 };
  private brentDanceTime = 0;
  private brentDanceBaseY = 0;
  private brentDanceNoteTimer = 0;
  private companionDanceState: 'none' | 'embarrassed' | 'walking_to_join' | 'dancing' = 'none';
  private companionDanceJoinTimer = 0;
  private companionDanceBaseY = 0;
  private sullivanDanceState: 'none' | 'walking_to_watch' | 'headshaking' = 'none';

  constructor() {
    super({ key: 'InteriorScene' });
  }

  public getSaveLocationSnapshot(): SavedLocation | null {
    if (!this.player) return null;
    return {
      scene: 'InteriorScene',
      interiorId: this.interiorId,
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
    interiorId?: InteriorId;
    returnScene?: 'OverworldScene' | 'SouthernCoastScene';
    returnPos?: { x: number; y: number };
    spawnPos?: { x: number; y: number };
    facing?: FacingDirection;
    companionPos?: { x: number; y: number } | null;
    sullivanPos?: { x: number; y: number } | null;
  }): void {
    this.interiorId = data?.interiorId ?? 'inn';
    this.returnScene = data?.returnScene ?? (this.interiorId === 'salted_anchor' ? 'SouthernCoastScene' : 'OverworldScene');
    this.returnPos = data?.returnPos ?? { x: 5285, y: 1920 };
    this.spawnPos = data?.spawnPos ?? null;
    this.initialFacing = data?.facing ?? 'up';
    this.savedCompanionPos = data?.companionPos ?? null;
    this.savedSullivanPos = data?.sullivanPos ?? null;
    this.dialogueOpen = false;
    this.exiting = false;
    this.tavernCutsceneActive = false;
    this.brentDancing = false;
    this.brentWalkingToDance = false;
    this.brentDanceTime = 0;
    this.brentDanceBaseY = 0;
    this.brentDanceNoteTimer = 0;
    this.companionDanceState = 'none';
    this.companionDanceJoinTimer = 0;
    this.companionDanceBaseY = 0;
    this.sullivanDanceState = 'none';
    this.moveTarget = null;
    this.pendingInteract = null;
    this.bardSprite = null;
    this.bardNoteTimer = 0;
    this.scoutSprite = null;
    this.scoutBaseY = 468;
    this.scoutLaughTimer = 0;
    this.scoutLaughIdx = 0;
    this.eldestBrotherSprite = null;
    this.eldestBrotherBaseY = 536;
    this.eldestBrotherBaseScale = 0.31;
    this.eldestBrotherRemarkTimer = 0;
    this.eldestBrotherRemarkIdx = 0;
    this.middleBrotherSprite = null;
    this.middleBrotherBaseY = 536;
    this.middleBrotherBaseScale = 0.33;
    this.middleBrotherCheerTimer = 0;
    this.middleBrotherCheerIdx = 0;
    this.mouserSprite = null;
    this.mouserBaseScale = 0.175;
    this.mouserBaseY = 318;
    this.mouserResponseIdx = 0;
    this.mouserEarTwitchTimer = 2.8;
    this.mouserEarTwitchElapsed = -1;
    this.mouserZzzTimer = 2.4;
    this.mouserPetWiggleTimer = 0;
    this.rowanSprite = null;
    this.rowanBaseScale = 0.23;
    this.birdcageSprite = null;
    this.birdAmbientTweetTimer = 4.5;
    this.birdResponseIdx = 0;
    this.innLlewQuestMarker = null;
    this.innBramQuestMarker = null;
    this.facingRight = this.initialFacing !== 'left';
    this.playerFacing = this.initialFacing;
    this.companionFacing = this.initialFacing;
    this.sullivanFacing = this.initialFacing;
    this.pathTrail = [];
    this.interactives = [];
    this.blockers = [];
    this.glows = [];
    this.stableStallObjects = [];
    this.sullivanSprite = null;
    this.sullivanShadow = null;
    this.elapsed = 0;
  }
  public preload(): void {
    ensureSceneAssets(this, ['core'], 'Loading Interior...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'InteriorScene';
    audioManager.setForestDensity(0, false);
    const shouldPlayInnLlewCutscene =
      this.interiorId === 'inn' &&
      this.areInnLlewBrothersPresent() &&
      !gameStore.seenStoryBeats.has('home_hearth_inn_llew_cutscene');
    if (!shouldPlayInnLlewCutscene) {
      audioManager.playBgm(this.interiorId === 'salted_anchor' ? 'tide_draw' : 'cozy_hearth');
    }

    this.cameras.main.setBackgroundColor('#1a120d');
    this.cameras.main.setBounds(0, 0, ROOM_W, ROOM_H);

    const bgKey =
      this.interiorId === 'inn'
        ? 'interior_briarhollow_inn'
        : this.interiorId === 'stable'
          ? 'interior_village_stable'
          : this.interiorId === 'abandoned_farmhouse'
            ? 'interior_abandoned_farmhouse'
            : this.interiorId === 'salted_anchor'
              ? 'interior_salted_anchor'
              : 'interior_briarhollow_library';
    this.add
      .image(ROOM_W * 0.5, ROOM_H * 0.5, bgKey)
      .setDisplaySize(ROOM_W, ROOM_H)
      .setDepth(-100);

    if (this.interiorId === 'inn') {
      this.buildInnContents();
    } else if (this.interiorId === 'stable') {
      this.buildStableContents();
    } else if (this.interiorId === 'abandoned_farmhouse') {
      this.buildAbandonedFarmhouseContents();
    } else if (this.interiorId === 'salted_anchor') {
      this.buildSaltedAnchorContents();
      audioManager.startTavernAmbience();
    } else {
      this.buildLibraryContents();
    }

    // Exit mat & glowing door threshold at south doorway
    const exitX = this.interiorId === 'salted_anchor' ? 588 : ROOM_W * 0.5;
    const exitY = this.interiorId === 'salted_anchor' ? 634 : 668;
    const exitGlow = this.add
      .image(exitX, exitY + 4, 'soft_glow')
      .setTint(0xffe19c)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.8, 0.9)
      .setAlpha(0.35)
      .setDepth(5);
    this.glows.push({ sprite: exitGlow, baseAlpha: 0.35, phase: 0.4 });
    if (this.interiorId === 'salted_anchor') {
      this.addTag(exitX, exitY + 34, 'Exit to Saltport Harbor');
    } else if (this.interiorId !== 'abandoned_farmhouse') {
      this.addTag(exitX, exitY + 34, 'Exit to Briarhollow Village');
    }
    this.interactives.push({
      id: 'interior_exit',
      x: exitX,
      y: exitY,
      radius: 74,
      label:
        this.interiorId === 'salted_anchor'
          ? 'Step Back Outside to Saltport Harbor'
          : this.interiorId === 'abandoned_farmhouse'
            ? 'Step Outside to the Abandoned Farmstead'
            : 'Step Back Outside to Briarhollow Village',
      onInteract: () => this.exitToOverworld(),
    });

    // Click-to-move marker
    this.moveMarker = this.add.circle(0, 0, 16, 0xffe08a, 0.22).setStrokeStyle(2, 0x8f2222, 0.85);
    this.moveMarker.setVisible(false).setDepth(6);

    // Spawn active party members (Brent/Path + Nick or Sullivan, or Llew trio in L Story)
    const startX = this.spawnPos
      ? Phaser.Math.Clamp(this.spawnPos.x, 120, ROOM_W - 120)
      : this.interiorId === 'salted_anchor'
        ? 588
        : ROOM_W * 0.5;
    const startY = this.spawnPos
      ? Phaser.Math.Clamp(this.spawnPos.y, 175, ROOM_H - 85)
      : this.interiorId === 'salted_anchor'
        ? 545
        : 588;
    const initFlipX = this.initialFacing === 'left';
    const brentTex =
      this.initialFacing === 'down' ? 'brent_front' : this.initialFacing === 'up' ? 'brent_back' : 'brent';
    const pathTex =
      this.initialFacing === 'down' ? 'path_front' : this.initialFacing === 'up' ? 'path_back' : 'path_dunning';
    this.playerShadow = this.add.image(startX, startY - 2, 'ground_shadow').setScale(0.85, 0.72).setDepth(startY - 1);
    this.player = this.add
      .sprite(startX, startY, brentTex)
      .setOrigin(0.5, 1)
      .setScale(0.42)
      .setFlipX(initFlipX)
      .setDepth(startY);

    const compX = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.x, 120, ROOM_W - 120)
      : Phaser.Math.Clamp(startX - 58, 120, ROOM_W - 120);
    const compY = this.savedCompanionPos
      ? Phaser.Math.Clamp(this.savedCompanionPos.y, 175, ROOM_H - 85)
      : Phaser.Math.Clamp(startY + 26, 175, ROOM_H - 85);
    this.companionShadow = this.add.image(compX, compY - 2, 'ground_shadow').setScale(0.92, 0.74).setDepth(compY - 1);
    const pathInitComp = getPartyAnimScaleComp(pathTex);
    this.companion = this.add
      .sprite(compX, compY, pathTex)
      .setOrigin(0.5, 1)
      .setScale(0.43 * pathInitComp * 0.86, 0.43 * pathInitComp)
      .setFlipX(initFlipX)
      .setDepth(compY);
    this.pathTrail = [{ x: startX, y: startY }];

    const hasThirdMember =
      (gameStore.isLlewPartyActive() && !gameStore.isPembertonAbsent()) ||
      gameStore.quest.sullivanJoined ||
      gameStore.isNickActiveInParty();
    if (hasThirdMember) {
      const sx = this.savedSullivanPos
        ? Phaser.Math.Clamp(this.savedSullivanPos.x, 120, ROOM_W - 120)
        : Phaser.Math.Clamp(startX + 58, 120, ROOM_W - 120);
      const sy = this.savedSullivanPos
        ? Phaser.Math.Clamp(this.savedSullivanPos.y, 175, ROOM_H - 85)
        : Phaser.Math.Clamp(startY + 26, 175, ROOM_H - 85);
      const thirdTex = gameStore.isNickActiveInParty()
        ? this.initialFacing === 'up' && this.textures.exists('nick_back')
          ? 'nick_back'
          : this.textures.exists('npc_nick_revealed')
            ? 'npc_nick_revealed'
            : 'npc_nick'
        : gameStore.isSullivanForcedVeiled()
          ? 'sullivan_veiled'
          : this.initialFacing === 'down'
            ? 'sullivan_front'
            : this.initialFacing === 'up'
              ? 'sullivan_back'
              : 'sullivan';
      this.sullivanShadow = this.add.image(sx, sy - 2, 'ground_shadow').setScale(0.88, 0.72).setDepth(sy - 1);
      this.sullivanSprite = this.add
        .sprite(sx, sy, thirdTex)
        .setOrigin(0.5, 1)
        .setScale(0.28)
        .setFlipX(initFlipX)
        .setDepth(sy);
    }

    // Apply exact active party textures & scales immediately on frame 0
    this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
    if (this.sullivanSprite) {
      this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
    }
    this.mStoryFollowers?.destroy();
    this.mStoryFollowers = new MStoryFollowersController(this, {
      scaleMult: this.interiorId === 'salted_anchor' ? 1.12 : 0.9,
      followDistOrion: 175,
      followDistHawke: 255,
    });
    this.mStoryFollowers.spawn(compX, compY, this.playerFacing);

    // Haunted-Manor-style in-world proximity highlight ring & [E] badge (used in abandoned farmhouse)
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

    // Floating interaction hint near bottom-center
    this.promptBanner = this.add
      .text(0, 0, '', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '18px',
        color: '#fff6e0',
        backgroundColor: 'rgba(34, 21, 14, 0.82)',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(5000)
      .setVisible(false);

    // Camera fit so the entire cozy interior is framed cleanly on desktop and mobile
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
      let safe = { x: ROOM_W * 0.5, y: 605 };
      let found = false;
      for (let r = 18; r <= 240 && !found; r += 22) {
        for (let i = 0; i < 16; i++) {
          const ang = (i * Math.PI * 2) / 16;
          const cx = this.player.x + Math.cos(ang) * r;
          const cy = this.player.y + Math.sin(ang) * r;
          if (!this.isBlocked(cx, cy)) {
            safe = { x: cx, y: cy };
            found = true;
            break;
          }
        }
      }
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      this.player.setPosition(safe.x, safe.y).setDepth(safe.y);
      this.playerShadow.setPosition(safe.x, safe.y - 2).setDepth(safe.y - 1);
      this.companion.setPosition(safe.x - 40, safe.y + 12).setDepth(safe.y + 12);
      this.companionShadow.setPosition(safe.x - 40, safe.y + 10).setDepth(safe.y + 11);
      if (this.sullivanSprite && this.sullivanShadow) {
        this.sullivanSprite.setPosition(safe.x + 40, safe.y + 12).setDepth(safe.y + 12);
        this.sullivanShadow.setPosition(safe.x + 40, safe.y + 10).setDepth(safe.y + 11);
      }
      this.pathTrail = [{ x: safe.x, y: safe.y }];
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
      audioManager.stopBardSong(true);
      audioManager.stopTavernAmbience(true);
      gameEvents.off('ui:dialogue-state', onDialogueState);
      gameEvents.off('ui:unstuck-player', onUnstuck);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(240, 20, 14, 10);
    gameEvents.emit('screen:change', 'playing');
    gameStore.emitHudUpdate();

    // Home and Hearth: One-time storybook cutscene spotting Pemberton & Orion inside Briarhollow Inn
    if (shouldPlayInnLlewCutscene) {
      gameStore.seenStoryBeats.add('home_hearth_inn_llew_cutscene');
      void gameStore.saveNow();
      this.time.delayedCall(280, () => {
        if (this.exiting) return;
        audioManager.playBgm('rivals_battle');
        gameEvents.emit('ui:play-cutscene', {
          panels: INN_LLEW_CUTSCENE_PANELS,
          finishLabel: 'Step Into the Inn',
          onComplete: () => {
            if (!this.exiting) {
              audioManager.playBgm('cozy_hearth');
            }
            this.syncInnHomeAndHearthMarkers();
            gameStore.emitHudUpdate();
            this.time.delayedCall(180, () => {
              if (this.exiting) return;
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Brent Branwen • Briarhollow Inn',
                portrait: 'brent',
                speakerTone: 'brent',
                body:
                  'Brent shifts uncomfortably by the door, eyeing Pemberton\'s rigid shoulders across the rug before letting out a restless sigh.\n\n' +
                  '"I can\'t stand sitting in a room this tense—not after the week we\'ve had. Come on, let\'s walk over and talk to Orion and Pemberton directly before the awkwardness puts the fireplace out."',
                actions: [
                  {
                    label: 'Approach Orion & Pemberton',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameStore.emitHudUpdate();
                      gameEvents.emit('ui:close-dialogue');
                    },
                  },
                ],
              } as DialoguePayload);
            });
          },
        });
      });
    }
  }

  private updateCameraLayout(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const fitZoom = Math.min(w / ROOM_W, h / ROOM_H);
    const zoom = Math.max(0.72, Math.min(1.15, fitZoom * 1.02));
    this.cameras.main.setZoom(zoom);
    if (fitZoom >= 0.82) {
      this.cameras.main.stopFollow();
      this.cameras.main.centerOn(ROOM_W * 0.5, ROOM_H * 0.5);
    } else {
      this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    }
    this.promptBanner?.setPosition(w * 0.5, 84);
  }

  private addTag(x: number, y: number, text: string): Phaser.GameObjects.Text {
    return this.add
      .text(x, y, text, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#fff4da',
        stroke: '#24140b',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4200);
  }

  private addWarmGlow(x: number, y: number, scale = 1.9, alpha = 0.45, tint = 0xffb35c): void {
    const g = this.add
      .image(x, y, 'soft_glow')
      .setTint(tint)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(scale)
      .setAlpha(alpha)
      .setDepth(3900);
    this.glows.push({ sprite: g, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
  }

  private static readonly STABLE_STALL_LAYOUT: ReadonlyArray<{
    stallNumber: number;
    side: 'left' | 'right';
    horseX: number;
    horseY: number;
    doorX: number;
    doorY: number;
    tagX: number;
    tagY: number;
  }> = [
    // Left side: Stalls 1–3 (top to bottom)
    { stallNumber: 1, side: 'left', horseX: 278, horseY: 235, doorX: 468, doorY: 256, tagX: 336, tagY: 174 },
    { stallNumber: 2, side: 'left', horseX: 244, horseY: 432, doorX: 444, doorY: 438, tagX: 312, tagY: 356 },
    { stallNumber: 3, side: 'left', horseX: 206, horseY: 632, doorX: 418, doorY: 604, tagX: 288, tagY: 548 },
    // Right side: Stalls 4–6 (top to bottom)
    { stallNumber: 4, side: 'right', horseX: 1098, horseY: 235, doorX: 908, doorY: 256, tagX: 1040, tagY: 174 },
    { stallNumber: 5, side: 'right', horseX: 1132, horseY: 432, doorX: 932, doorY: 438, tagX: 1064, tagY: 356 },
    { stallNumber: 6, side: 'right', horseX: 1170, horseY: 632, doorX: 958, doorY: 604, tagX: 1088, tagY: 548 },
  ];

  private getShortMemberName(member: PartyMemberId): string {
    return member === 'brent' ? 'Brent' : member === 'path' ? 'Path' : 'Sullivan';
  }

  private spawnStableSparkles(x: number, y: number, tint = 0xffe49c): void {
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI * 2) / 8 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.FloatBetween(18, 44);
      const dot = this.add
        .circle(x, y, Phaser.Math.FloatBetween(3, 5.5), tint, 0.92)
        .setDepth(4500);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 22,
        alpha: 0,
        scale: 0.2,
        duration: Phaser.Math.Between(520, 820),
        ease: 'Quad.easeOut',
        onComplete: () => dot.destroy(),
      });
    }
  }

  private buildStableContents(): void {
    // Warm hanging brass lantern glows aligned to the 6 stable lanterns
    this.addWarmGlow(482, 290, 1.85, 0.36, 0xffbe64);
    this.addWarmGlow(452, 495, 1.85, 0.36, 0xffbe64);
    this.addWarmGlow(894, 290, 1.85, 0.36, 0xffbe64);
    this.addWarmGlow(924, 495, 1.85, 0.36, 0xffbe64);
    this.addWarmGlow(515, 76, 1.9, 0.32, 0xffc876);
    this.addWarmGlow(861, 76, 1.9, 0.32, 0xffc876);

    // Keep players cleanly inside the central plank & cobblestone walkway between the 6 stalls
    this.blockers.push(
      { x: 0, y: 0, w: 404, h: ROOM_H }, // Left 3 stalls
      { x: 972, y: 0, w: 404, h: ROOM_H }, // Right 3 stalls
      { x: 404, y: 0, w: 568, h: 214 } // North tack & feed barrels wall
    );

    // North Tack & Feed Barrels interactive (group feeding & stable ledger)
    const tackX = ROOM_W * 0.5;
    const tackY = 236;
    this.addTag(tackX, 178, 'Tack & Feed Barrels');
    this.interactives.push({
      id: 'stable_tack_wall',
      x: tackX,
      y: tackY,
      radius: 92,
      label: 'Inspect Feed Barrels & Stable Ledger',
      onInteract: () => this.openStableTackWallDialogue(),
    });

    // Talkative Stablehand Rowan beside the north-east apple baskets & hay bales
    const rowanX = 796;
    const rowanY = 345;
    this.add.image(rowanX, rowanY - 2, 'ground_shadow').setScale(0.76, 0.56).setDepth(rowanY - 1);
    this.rowanSprite = this.add
      .image(rowanX, rowanY, 'npc_stablehand_rowan')
      .setOrigin(0.5, 0.96)
      .setScale(this.rowanBaseScale)
      .setDepth(rowanY);
    this.addTag(rowanX, rowanY - 128, 'Stablehand Rowan');
    this.interactives.push({
      id: 'stable_rowan',
      x: rowanX,
      y: rowanY,
      radius: 86,
      label: 'Chat with Stablehand Rowan (Horses & Stabling)',
      onInteract: () => this.openStableRowanDialogue(),
    });

    this.refreshStableStalls();
  }

  private refreshStableStalls(): void {
    for (const obj of this.stableStallObjects) {
      obj.destroy();
    }
    this.stableStallObjects = [];
    this.interactives = this.interactives.filter((pt) => !pt.id.startsWith('stable_stall_'));

    if (
      gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept') &&
      !gameStore.seenStoryBeats.has('mercy_mission_horses_stabled')
    ) {
      const rowanX = 796;
      const rowanY = 345;
      const qBadge = this.createStoryQuestBadge(rowanX, rowanY - 156, 'Mercy Mission', rowanY + 250, true);
      this.stableStallObjects.push(qBadge);
    }

    for (let i = 0; i < STABLE_STALL_COUNT; i++) {
      const slot = InteriorScene.STABLE_STALL_LAYOUT[i];
      const mount = gameStore.getStabledMount(i);

      if (mount) {
        const visuals = getHorseCoatVisuals(mount.coat);
        const shadow = this.add
          .image(slot.horseX, slot.horseY - 2, 'ground_shadow')
          .setScale(1.36, 0.7)
          .setAlpha(0.42)
          .setDepth(slot.horseY - 2);
        const sprite = this.add
          .sprite(slot.horseX, slot.horseY, visuals.textureKey)
          .setOrigin(0.5, 0.94)
          .setScale(0.52)
          .setFlipX(slot.side === 'right')
          .setDepth(slot.horseY);
        this.stableStallObjects.push(shadow, sprite);

        const tag = this.add
          .text(slot.tagX, slot.tagY, `Stall ${slot.stallNumber} • ${mount.name}`, {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '14px',
            color: '#ffe8a3',
            stroke: '#24140b',
            strokeThickness: 4,
          })
          .setOrigin(0.5, 0.5)
          .setDepth(4200);
        this.stableStallObjects.push(tag);

        this.interactives.push({
          id: `stable_stall_${i}`,
          x: slot.doorX,
          y: slot.doorY,
          radius: 94,
          label: `Stall ${slot.stallNumber}: ${mount.name} (Swap / Care)`,
          onInteract: () => this.openStableStallDialogue(i),
        });
      } else {
        const tag = this.add
          .text(slot.tagX, slot.tagY, `Stall ${slot.stallNumber} • Empty`, {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '13px',
            color: '#dfd2b8',
            stroke: '#24140b',
            strokeThickness: 3,
          })
          .setOrigin(0.5, 0.5)
          .setAlpha(0.82)
          .setDepth(4200);
        this.stableStallObjects.push(tag);

        this.interactives.push({
          id: `stable_stall_${i}`,
          x: slot.doorX,
          y: slot.doorY,
          radius: 94,
          label: `Stall ${slot.stallNumber}: Empty Stall (Board a Horse)`,
          onInteract: () => this.openStableStallDialogue(i),
        });
      }
    }
  }

  private openStableStallDialogue(stallIndex: number, note?: string): void {
    audioManager.playSfx('click');
    const slot = InteriorScene.STABLE_STALL_LAYOUT[stallIndex];
    const stabled = gameStore.getStabledMount(stallIndex);
    const activeMembers = gameStore.getActivePartyMembers();
    const actions: DialoguePayload['actions'] = [];

    if (!stabled) {
      const mountedMembers = gameStore.getMountedMembers();
      for (const member of mountedMembers) {
        const mount = gameStore.getMount(member)!;
        const memberName = this.getShortMemberName(member);
        actions.push({
          label: `Board ${memberName}'s ${mount.name} (${STABLE_BOARD_FEE} Coin)`,
          primary: actions.length === 0,
          onClick: () => {
            const res = gameStore.boardMountInStall(member, stallIndex, STABLE_BOARD_FEE);
            if (!res.ok) {
              audioManager.playSfx('click');
              this.openStableStallDialogue(stallIndex, `⚠ ${res.reason}`);
              return;
            }
            audioManager.playSfx('horse_nicker');
            this.refreshStableStalls();
            this.spawnStableSparkles(slot.horseX, slot.horseY - 48, 0xffe49c);
            this.openStableStallDialogue(
              stallIndex,
              `✦ ${mount.name} settles comfortably into Stall ${slot.stallNumber} with fresh golden straw and a full hay manger!`
            );
          },
        });
      }

      actions.push({
        label: 'Close Stall Gate',
        primary: actions.length === 0,
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      });

      const body =
        `${note ? `${note}\n\n` : ''}` +
        `Stall ${slot.stallNumber} is swept clean and lined with fresh golden straw.\n` +
        `Boarding Fee: ${STABLE_BOARD_FEE} Coin • Current Coin: ${gameStore.stats.coin}\n\n` +
        (mountedMembers.length > 0
          ? 'Choose a party member\'s horse to board here, keeping it safe and rested whenever you want to rotate mounts.'
          : 'None of your party members currently have an active mount to board. Tame wild horses on the Southern Moors first!');

      gameEvents.emit('ui:show-dialogue', {
        speaker: `Briarhollow Stable • Stall ${slot.stallNumber} (Empty)`,
        portrait: 'duo',
        speakerTone: 'neutral',
        body,
        actions,
      } as DialoguePayload);
      return;
    }

    // Occupied stall: Care & Feed, Swap / Take for each active party member, or Release
    actions.push({
      label: `Groom & Feed Oats & Apples (${STABLE_CARE_FEE} Coin • +10 Bond)`,
      primary: true,
      onClick: () => {
        const res = gameStore.careForStabledMount(stallIndex, STABLE_CARE_FEE);
        if (!res.ok) {
          audioManager.playSfx('click');
          this.openStableStallDialogue(stallIndex, `⚠ ${res.reason}`);
          return;
        }
        audioManager.playSfx('horse_nicker');
        this.spawnStableSparkles(slot.horseX, slot.horseY - 52, 0xffe69c);
        this.openStableStallDialogue(
          stallIndex,
          `✦ ${stabled.name} crunches crisp red apples and sweet oats happily as you brush its coat! (+10 Bond with your fellowship)`
        );
      },
    });

    for (const member of activeMembers) {
      const memberName = this.getShortMemberName(member);
      const current = gameStore.getMount(member);
      const label = current
        ? `Swap w/ ${memberName}'s ${current.name} (${STABLE_SWAP_FEE} Coin)`
        : `Assign to ${memberName} (${STABLE_SWAP_FEE} Coin)`;
      actions.push({
        label,
        onClick: () => {
          const res = gameStore.swapOrTakeStabledMount(member, stallIndex, STABLE_SWAP_FEE);
          if (!res.ok) {
            audioManager.playSfx('click');
            this.openStableStallDialogue(stallIndex, `⚠ ${res.reason}`);
            return;
          }
          audioManager.playSfx('horse_nicker');
          this.refreshStableStalls();
          this.spawnStableSparkles(slot.horseX, slot.horseY - 48, 0xffe49c);
          const swapNote = res.boarded
            ? `✦ ${memberName} saddles up ${res.taken!.name}, while ${res.boarded.name} moves peacefully into Stall ${slot.stallNumber}.`
            : `✦ ${res.taken!.name} is now assigned to ${memberName}! Whistle [H] outside to call your mounts.`;
          this.openStableStallDialogue(stallIndex, swapNote);
        },
      });
    }

    actions.push({
      label: `Release ${stabled.name} to the Moors`,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:show-dialogue', {
          speaker: `Release ${stabled.name}?`,
          portrait: 'duo',
          speakerTone: 'neutral',
          body: `Are you sure you want to release ${stabled.name} (${stabled.coatLabel}) back to the Southern Moors? This will free Stall ${slot.stallNumber}.`,
          actions: [
            {
              label: `Yes, Release ${stabled.name}`,
              onClick: () => {
                audioManager.playSfx('horse_nicker');
                gameStore.releaseStabledMount(stallIndex);
                this.refreshStableStalls();
                this.openStableStallDialogue(
                  stallIndex,
                  `${stabled.name} trots freely back toward the sunlit Southern Moors.`
                );
              },
            },
            {
              label: 'Keep in Stall',
              primary: true,
              onClick: () => this.openStableStallDialogue(stallIndex),
            },
          ],
        } as DialoguePayload);
      },
    });

    actions.push({
      label: 'Step Back',
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const bondSummary = activeMembers
      .map((m) => {
        const b = getMountBondInfo(stabled, m);
        const bonusTxt = b.speedBonusPct > 0 ? ` (+${b.speedBonusPct}% Speed)` : '';
        return `• ${this.getShortMemberName(m)}: Bond Lv. ${b.level} (${b.tierName})${bonusTxt}`;
      })
      .join('\n');

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Stall ${slot.stallNumber} • ${stabled.name} (${stabled.coatLabel})`,
      portrait: 'duo',
      speakerTone: 'path',
      body:
        `${note ? `${note}\n\n` : ''}` +
        `Trait: ${stabled.personality}\n${stabled.bio}\n\n` +
        `Rider Familiarity:\n${bondSummary}\n\n` +
        `Current Coin: ${gameStore.stats.coin}`,
      actions,
    } as DialoguePayload);
  }

  private openStableTackWallDialogue(note?: string): void {
    audioManager.playSfx('click');
    const stabledCount = gameStore.getStabledCount();
    const actions: DialoguePayload['actions'] = [];

    if (stabledCount > 0) {
      actions.push({
        label: `Feed & Curry All Stabled Horses (${STABLE_FEED_ALL_FEE} Coin • +10 Bond each)`,
        primary: true,
        onClick: () => {
          const res = gameStore.careForAllStabledMounts(STABLE_FEED_ALL_FEE);
          if (!res.ok) {
            audioManager.playSfx('click');
            this.openStableTackWallDialogue(`⚠ ${res.reason}`);
            return;
          }
          audioManager.playSfx('horse_nicker');
          this.spawnStableSparkles(ROOM_W * 0.5, 220, 0xffe69c);
          this.openStableTackWallDialogue(
            `✦ Fresh rolled oats, crisp apples, and a thorough brushing leave your ${res.count === 1 ? 'stabled horse' : `${res.count} stabled horses`} gleaming and content! (+10 Bond)`
          );
        },
      });
    }

    actions.push({
      label: 'Close Ledger',
      primary: actions.length === 0,
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const stallLines = Array.from({ length: STABLE_STALL_COUNT }, (_, i) => {
      const m = gameStore.getStabledMount(i);
      return `Stall ${i + 1}: ${m ? `${m.name} (${m.coatLabel})` : 'Empty'}`;
    }).join('\n');

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Briarhollow Stable • Tack & Feed Ledger',
      portrait: 'duo',
      speakerTone: 'neutral',
      body:
        `${note ? `${note}\n\n` : ''}` +
        `Barrels of sweet oats, baskets of orchard apples, and well-oiled grooming brushes line the north wall.\n` +
        `Boarded Horses: ${stabledCount} / ${STABLE_STALL_COUNT} • Current Coin: ${gameStore.stats.coin}\n\n` +
        `${stallLines}\n\n` +
        (stabledCount > 0
          ? `Walk up to any stall door along the left or right aisle to board, swap, or care for a horse—or feed all stabled horses from here.`
          : `No horses are currently stabled here. Walk up to an empty stall door along the left or right aisle to board a horse first.`),
      actions,
    } as DialoguePayload);
  }

  private openStableRowanDialogue(topic?: 'wild' | 'bonding' | 'care' | 'stabling'): void {
    audioManager.playSfx('click');
    const mountedMembers = gameStore.getMountedMembers();
    const mountedCount = mountedMembers.length;
    const stabledCount = gameStore.getStabledCount();
    const hasAnyMount = mountedCount > 0 || stabledCount > 0;
    const needsMercyStabling =
      gameStore.seenStoryBeats.has('mercy_mission_pemberton_intercept') &&
      !gameStore.seenStoryBeats.has('mercy_mission_horses_stabled');

    const handleMercyMissionStable = (): void => {
      audioManager.playSfx('heal');
      const boardedNames: string[] = [];
      const outsideNames: string[] = [];

      for (const member of mountedMembers) {
        const mount = gameStore.getMount(member);
        if (!mount) continue;
        let emptyStall = -1;
        for (let i = 0; i < STABLE_STALL_COUNT; i++) {
          if (!gameStore.getStabledMount(i)) {
            emptyStall = i;
            break;
          }
        }
        if (emptyStall >= 0) {
          const res = gameStore.boardMountInStall(member, emptyStall, 0);
          if (res.ok && res.mount) {
            boardedNames.push(res.mount.name);
          } else {
            outsideNames.push(mount.name);
          }
        } else {
          outsideNames.push(mount.name);
        }
      }

      gameStore.seenStoryBeats.add('mercy_mission_horses_stabled');
      void gameStore.saveNow();
      this.refreshStableStalls();
      gameStore.emitHudUpdate();

      let replyBody = '';
      if (boardedNames.length > 0 && outsideNames.length > 0) {
        const boardedList = boardedNames.join(', ');
        const outsideList = outsideNames.join(', ');
        replyBody =
          'Stablehand Rowan sets down his curry brush and flashes a reassuring grin, opening the latch on the remaining clean stalls.\n\n' +
          `"Heading all the way south by carriage, eh? Leave the horses to me! I've tucked ${boardedList} right into our warm straw stalls—on the house for friends of Briarhollow. Our stalls are brim-full now, so ${outsideList} can wait right outside by the paddock rail, and I promise I'll personally tend to them every morning and evening with fresh oats, clean water, and a good brushing until Brent, Path, and Sullivan make it back!"\n\n` +
          '"Pemberton Llew\'s fancy noble carriage is already waiting along the main road just east of Briarhollow Village. Safe travels down south!"\n\n' +
          '✦ Story Quest Updated: Mercy Mission — Meet the noble carriage east of Briarhollow Village (highlighted on the World Map and compass).';
      } else if (boardedNames.length > 0) {
        const boardedList = boardedNames.join(', ');
        replyBody =
          'Stablehand Rowan sets down his curry brush with a warm nod and leads the party\'s horses gently into fresh, straw-lined stalls.\n\n' +
          `"A long carriage trip down south? Not a worry in the world—I've settled ${boardedList} right into the stalls, no fee needed! I'll keep them well fed, brushed, and rested until Brent, Path, and Sullivan return to Briarhollow."\n\n` +
          '"I saw Pemberton Llew\'s noble carriage pull up beside the main road just east of town a little while ago. Safe roads to the three of you!"\n\n' +
          '✦ Story Quest Updated: Mercy Mission — Meet the noble carriage east of Briarhollow Village (highlighted on the World Map and compass).';
      } else if (outsideNames.length > 0) {
        const outsideList = outsideNames.join(', ');
        replyBody =
          'Stablehand Rowan glances down the full aisle of six occupied stalls and offers a hearty, reassuring smile.\n\n' +
          `"Well now—every stall under the rafters is already spoken for, so ${outsideList} can wait comfortably right outside by the stable paddock! Don't fret a single bit: I'll personally tend to them with sweet oats, fresh water, and shelter until Brent, Path, and Sullivan return from the south."\n\n` +
          '"Pemberton Llew\'s noble carriage is waiting along the main road just east of Briarhollow Village whenever the party is ready to depart!"\n\n' +
          '✦ Story Quest Updated: Mercy Mission — Meet the noble carriage east of Briarhollow Village (highlighted on the World Map and compass).';
      } else if (stabledCount > 0) {
        replyBody =
          'Stablehand Rowan beams and pats the nearest timber stall post with pride.\n\n' +
          `"Heading south by carriage for a spell? Good thing the party's ${stabledCount === 1 ? 'horse is' : 'horses are'} already snug inside our stalls! I'll keep right on feeding, watering, and brushing them until Brent, Path, and Sullivan return to Briarhollow."\n\n` +
          '"Pemberton Llew\'s noble carriage is waiting beside the main road just east of town whenever the party has finished stocking up. Safe travels!"\n\n' +
          '✦ Story Quest Updated: Mercy Mission — Meet the noble carriage east of Briarhollow Village (highlighted on the World Map and compass).';
      } else {
        replyBody =
          'Stablehand Rowan chuckles warmly, tapping his curry brush against his palm.\n\n' +
          '"Traveling far south by carriage, eh? Well, since Brent, Path, and Sullivan haven\'t tamed a mount yet, at least the party won\'t have to worry about leaving a horse behind on the road! Whenever the three of you return to Briarhollow, the wild herds out on the southern moors—and six warm stalls right here—will be waiting."\n\n' +
          '"I spotted Pemberton Llew\'s noble carriage waiting along the main road just east of Briarhollow Village. Stock up well and have a safe journey south!"\n\n' +
          '✦ Story Quest Updated: Mercy Mission — Meet the noble carriage east of Briarhollow Village (highlighted on the World Map and compass).';
      }

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Stablehand Rowan • Mercy Mission',
        portrait: 'rowan',
        speakerTone: 'path',
        body: replyBody,
        actions: [
          {
            label: 'Head Toward the Noble Carriage',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
    };

    let body = '';
    if (!topic) {
      if (needsMercyStabling) {
        body =
          'Stablehand Rowan looks up from a stack of sweet hay bales and smiles warmly as Brent, Path, and Sullivan step into Briarhollow Stable.\n\n' +
          (mountedCount > 0
            ? `"Well hey there, friends! Heard talk of a fine noble carriage waiting out on the eastern road—are you heading off on a long trip? Say the word and I'll see to the party's ${mountedCount === 1 ? 'horse' : 'horses'} while the three of you are away!"`
            : '"Well hey there, friends! Heard talk of a fine noble carriage waiting out on the eastern road—are you heading off on a long trip south? Stop by anytime to check in about horses or stabling!"');
      } else if (!hasAnyMount) {
        body =
          'Stablehand Rowan leans cheerfully against a stack of sweet hay bales, tapping a wooden curry brush against his palm.\n\n' +
          '"Well hey there, travelers! Welcome to Briarhollow Stable—pull up a bale and make yourselves at home! Looking to ride out across the moors, are you?\n\n' +
          'If you haven\'t tamed a mount yet, head east of the Watchpost Gate and wander out onto the southern moors. Wild horses roam the open grass out there—chestnuts, dapples, palominos, even a sleek black coat or two! Walk up slow and gentle, earn their trust, and once one takes to you, you can whistle [H] anytime outdoors to call \'em right to your side.\n\n' +
          'Got questions about bonding, brushing, or how our stalls work? Ask away—I could talk horses \'til the lanterns burn low!"';
      } else {
        body =
          'Stablehand Rowan beams as he spots your party, giving his curry brush a lively twirl.\n\n' +
          `"Well hey there, friends! Good to see fine riders back under our rafters—looks like your fellowship has ${mountedCount} active ${mountedCount === 1 ? 'mount' : 'mounts'} and ${stabledCount} ${stabledCount === 1 ? 'horse' : 'horses'} resting in the stalls!\n\n` +
          'Whether you want tips on building a deeper bond, brushing and feeding, rotating horses between stalls, or spotting more wild herds out on the moors, just say the word. Always happy to bend an ear about horseflesh!"';
      }
    } else if (topic === 'wild') {
      body =
        '"Ah, hunting for a spirited new steed? Nothing beats the thrill of meeting a wild horse on open ground!\n\n' +
        'Head east past the Watchpost Gate and follow the open grass down across the southern moors. You\'ll spot wild horses grazing and trotting between the heather and stone walls. Don\'t charge right at \'em—walk up steady, let \'em catch your scent, and take your time winning \'em over.\n\n' +
        'Once a horse trusts you, it\'ll answer your whistle [H] anywhere in the overworld, and you can bring extra mounts right back here to board in one of our six stalls!"';
    } else if (topic === 'bonding') {
      body =
        '"Now bonding—that\'s the real magic between rider and steed! Every horse keeps its own bond with each member of your party, growing from Wary up through Familiar, Trusted, Devoted, and all the way to Soulbound.\n\n' +
        'You build bond naturally just by riding together down the roads, or faster whenever you treat \'em to oats, apples, and a good brushing. The closer a horse bonds with its rider, the livelier its stride gets—granting a nice riding speed bonus out on the open trails!"';
    } else if (topic === 'care') {
      body =
        '"Got a spare handful of coin and want to spoil your mounts? Walk up to any occupied stall to groom and feed that horse oats and crisp orchard apples for +10 Bond, or check the Tack & Feed Barrels behind me on the north wall to feed and curry every active party mount at once for +12 Bond each!\n\n' +
        'And don\'t fret a single bit if you\'re busy adventuring—horse care and feeding are completely optional! Your horses never go hungry, never lose bond, and there is zero penalty if you skip grooming altogether. It\'s strictly a cozy, nice bonus whenever you feel like treating \'em and boosting your bond a little quicker!"';
    } else {
      body =
        `"Our stable holds ${STABLE_STALL_COUNT} clean, straw-lined stalls—three along the west aisle and three along the east. Walk up to any stall gate to manage it:\n\n` +
        `• Empty Stalls: Board any active party member's horse (${STABLE_BOARD_FEE} Coin) so it stays cozy and safe while you tame or ride another mount.\n` +
        `• Occupied Stalls: Swap or assign a stabled horse to any party member (${STABLE_SWAP_FEE} Coin), give it an optional brush & apple treat (${STABLE_CARE_FEE} Coin), or release it back to the sunlit southern moors if you ever want to free up space."`;
    }

    const actions: DialoguePayload['actions'] = [];
    if (needsMercyStabling) {
      actions.push({
        label:
          mountedCount > 0
            ? '★ Stable the Party\'s Horses for the Long Trip South (Mercy Mission)'
            : '★ Tell Rowan About the Long Carriage Trip South (Mercy Mission)',
        primary: true,
        onClick: () => handleMercyMissionStable(),
      });
    }
    actions.push(
      {
        label: 'Where can we find wild horses?',
        primary: !needsMercyStabling && !hasAnyMount && topic !== 'wild',
        onClick: () => this.openStableRowanDialogue('wild'),
      },
      {
        label: 'How does horse bonding work?',
        primary: !needsMercyStabling && hasAnyMount && topic !== 'bonding',
        onClick: () => this.openStableRowanDialogue('bonding'),
      },
      {
        label: 'Tell us about grooming & feeding',
        onClick: () => this.openStableRowanDialogue('care'),
      },
      {
        label: 'How do the stalls & boarding work?',
        onClick: () => this.openStableRowanDialogue('stabling'),
      },
      {
        label: 'Thanks for the advice, Rowan!',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Stablehand Rowan • Briarhollow Stable',
      portrait: 'rowan',
      speakerTone: 'path',
      body,
      actions,
    } as DialoguePayload);
  }

  private buildInnContents(): void {
    // Cozy warm lighting over hearth, bar lanterns, and tables
    this.addWarmGlow(688, 215, 3.4, 0.55, 0xff9a3c); // Main stone hearth
    this.addWarmGlow(985, 295, 2.2, 0.34, 0xffc470); // Tavern bar counter
    this.addWarmGlow(205, 385, 1.5, 0.25, 0xffc876); // West table candle
    this.addWarmGlow(410, 385, 1.5, 0.25, 0xffc876); // Mid-west table candle
    this.addWarmGlow(945, 610, 1.5, 0.25, 0xffc876); // SE table candle

    // Collision boxes for bar counter, stone hearth, and tightened round tables (wide clear path to dance floor)
    this.blockers.push(
      { x: 560, y: 120, w: 260, h: 145 }, // Stone fireplace hearth
      { x: 895, y: 155, w: 325, h: 205 }, // Oak bar counter & barrels
      { x: 125, y: 335, w: 120, h: 98 }, // Far-west round table
      { x: 345, y: 335, w: 112, h: 98 }, // Mid-west round table
      { x: 405, y: 568, w: 115, h: 94 }, // SW round table
      { x: 870, y: 568, w: 115, h: 94 }, // SE round table
      { x: 1130, y: 540, w: 120, h: 124 } // Far-SE round table & Madame Vespera's corner
    );

    // Innkeeper Bram behind/beside the tavern counter (matching his warm, stout portrait)
    const bramX = 1045;
    const bramY = 398;
    this.add.image(bramX, bramY - 2, 'ground_shadow').setScale(0.9, 0.66).setDepth(bramY - 1);
    this.add.image(bramX, bramY, 'npc_innkeeper_bram').setOrigin(0.5, 0.96).setScale(0.48).setDepth(bramY);
    this.addTag(bramX, bramY - 142, 'Innkeeper Bram');
    this.interactives.push({
      id: 'inn_bram',
      x: bramX,
      y: bramY,
      radius: 95,
      label: 'Speak with Innkeeper Bram (Rest & Drinks)',
      onInteract: () => this.openInnBramDialogue(),
    });

    // Warm Tavern Hearth (rest, cook, or chat by the fire)
    const hearthX = 688;
    const hearthY = 278;
    this.addTag(hearthX, hearthY - 82, 'Briarhollow Hearth');
    this.interactives.push({
      id: 'inn_hearth',
      x: hearthX,
      y: hearthY,
      radius: 95,
      label: 'Warm Up & Cook by the Tavern Hearth',
      onInteract: () => this.openInnHearthDialogue(),
    });

    // Innkeeper Bram's cat, Mouser, curled up sleeping right beside the stone fireplace
    const mouserX = 562;
    const mouserY = 318;
    this.mouserBaseY = mouserY;
    this.add.image(mouserX, mouserY + 2, 'ground_shadow').setScale(0.44, 0.34).setAlpha(0.42).setDepth(mouserY - 1);
    this.mouserSprite = this.add
      .image(mouserX, mouserY, 'npc_mouser_cat')
      .setOrigin(0.5, 0.88)
      .setScale(this.mouserBaseScale)
      .setDepth(mouserY);
    this.addTag(mouserX, mouserY - 38, 'Mouser');
    this.interactives.push({
      id: 'inn_mouser',
      x: mouserX,
      y: mouserY,
      radius: 66,
      label: "Pet Mouser (Innkeeper Bram's Cat)",
      onInteract: () => this.openInnMouserDialogue(),
    });

    // Friendly Tavern Patron (Off-duty Road Scout Corin) — tall, vibrant storybook scout sprite
    const patronX = 295;
    const patronY = 468;
    this.scoutBaseY = patronY;
    this.add.image(patronX, patronY - 2, 'ground_shadow').setScale(0.78, 0.58).setDepth(patronY - 1);
    this.scoutSprite = this.add
      .image(patronX, patronY, 'npc_scout_corin')
      .setOrigin(0.5, 0.96)
      .setScale(0.45)
      .setDepth(patronY);
    this.addTag(patronX, patronY - 132, 'Scout Corin');
    this.interactives.push({
      id: 'inn_patron',
      x: patronX,
      y: patronY,
      radius: 85,
      label: 'Chat with Off-Duty Scout Corin',
      onInteract: () => this.openInnPatronDialogue(),
    });

    // Traveling Tavern Bard (Minstrel Justin) on the cozy bottom-left lute stage, facing right toward the tavern crowd
    const stageX = 215;
    const stageY = 665;
    this.addWarmGlow(stageX + 6, stageY - 54, 1.95, 0.36, 0xffd280);
    this.add.image(stageX, stageY - 2, 'ground_shadow').setScale(0.74, 0.56).setDepth(stageY - 1);
    const bardTex = 'npc_bard';
    this.bardSprite = this.add
      .image(stageX, stageY, bardTex)
      .setOrigin(0.5, 0.96)
      .setScale(this.bardBaseScale)
      .setDepth(stageY);
    this.addTag(stageX, stageY - 134, 'Minstrel Justin');
    this.interactives.push({
      id: 'inn_bard_justin',
      x: stageX + 24,
      y: stageY - 10,
      radius: 102,
      label: 'Listen to & Chat with Minstrel Justin',
      onInteract: () => this.openInnBardDialogue(),
    });

    // Quest marker above Innkeeper Bram for Home and Hearth feast
    this.innBramQuestMarker = this.createStoryQuestBadge(bramX, bramY - 160, 'Home and Hearth', 4400, false);

    // Home and Hearth: Unarmed Pemberton & Orion hanging out beside the SE hearthside table
    // Removed once the party boards the carriage to travel to the Llew Mansion (Mercy Mission)
    if (this.areInnLlewBrothersPresent()) {
      const pemX = 845;
      const pemY = 536;
      const orionX = 945;
      const orionY = 536;

      this.add.image(pemX, pemY - 2, 'ground_shadow').setScale(0.76, 0.56).setDepth(pemY - 1);
      this.eldestBrotherBaseY = pemY;
      this.eldestBrotherBaseScale = 0.31;
      this.eldestBrotherSprite = this.add
        .image(pemX, pemY, 'pemberton_unarmed_front')
        .setOrigin(0.5, 0.96)
        .setScale(this.eldestBrotherBaseScale)
        .setDepth(pemY);

      this.add.image(orionX, orionY - 2, 'ground_shadow').setScale(0.82, 0.58).setDepth(orionY - 1);
      this.middleBrotherBaseY = orionY;
      this.middleBrotherBaseScale = 0.33;
      this.middleBrotherSprite = this.add
        .image(orionX, orionY, 'orion_unarmed_front')
        .setOrigin(0.5, 0.96)
        .setScale(this.middleBrotherBaseScale)
        .setDepth(orionY);

      this.addTag(895, pemY - 152, 'Pemberton & Orion');
      this.innLlewQuestMarker = this.createStoryQuestBadge(895, pemY - 174, 'Home and Hearth', 4400, false);
      this.interactives.push({
        id: 'inn_llew_brothers',
        x: 895,
        y: 538,
        radius: 112,
        label: 'Speak with Orion & Pemberton',
        onInteract: () => this.openInnLlewBrothersDialogue(),
      });
    }

    this.syncInnHomeAndHearthMarkers();
  }

  private areInnLlewBrothersPresent(): boolean {
    const seen = gameStore.seenStoryBeats;
    const departedOnCarriage =
      seen.has('mercy_mission_boarded_carriage') ||
      seen.has('mercy_mission_butler_greeted') ||
      seen.has('mercy_mission_audience_ready') ||
      seen.has('mercy_mission_pemberton_parlour_escort') ||
      seen.has('mercy_mission_edmund_entrance') ||
      seen.has('mercy_mission_brothers_imprisoned') ||
      seen.has('mercy_mission_trapped_in_cellar');
    return (
      gameStore.quest.sullivanJoined &&
      gameStore.quest.reaverSlain &&
      seen.has('home_hearth_hawke_greeting') &&
      !departedOnCarriage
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

  private syncInnHomeAndHearthMarkers(): void {
    const q = gameStore.quest;
    const seen = gameStore.seenStoryBeats;
    const homeHearthActive = Boolean(q.sullivanJoined && q.reaverSlain);
    if (this.innLlewQuestMarker) {
      this.innLlewQuestMarker.setVisible(
        homeHearthActive &&
          this.areInnLlewBrothersPresent() &&
          seen.has('home_hearth_inn_llew_cutscene') &&
          !seen.has('home_hearth_inn_llews_talked')
      );
    }
    if (this.innBramQuestMarker) {
      this.innBramQuestMarker.setVisible(
        homeHearthActive &&
          seen.has('home_hearth_inn_llews_talked') &&
          !seen.has('home_hearth_feast_done')
      );
    }
  }

  private openInnLlewBrothersDialogue(): void {
    audioManager.playSfx('click');
    const firstVisit = !gameStore.seenStoryBeats.has('home_hearth_inn_llews_talked');

    if (!firstVisit) {
      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Orion Llew • Hearthside Table',
        portrait: 'orion',
        speakerTone: 'llew',
        body:
          'Orion grins and rattles his three ivory dice in one hand while Pemberton stares pointedly into the hearthfire.\n\n' +
          '"Back for a round of dice, Branwen? Pem\'s still sulking over his mug, so the seat across from me is wide open!"',
        actions: [
          {
            label: 'Play Dice with Orion',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              openOrionDiceMiniGame();
            },
          },
          {
            label: 'Step Away',
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    const markTalked = (): void => {
      gameStore.seenStoryBeats.add('home_hearth_inn_llews_talked');
      void gameStore.saveNow();
      this.syncInnHomeAndHearthMarkers();
      gameStore.emitHudUpdate();
    };

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Pemberton Llew • Hearthside Table',
      portrait: 'pemberton',
      speakerTone: 'llew',
      body:
        'As Brent, Path, and Sullivan approach the hearthside table, Pemberton keeps his arms tightly crossed with a deeply grouchy scowl—yet there is no hostility in his posture.\n\n' +
        '"Hmph. Spare me the dramatic stares, Branwen," Pemberton mutters coolly, glancing briefly toward Sullivan. "Hawke already spoke his piece. I have no intention of making a scene in a village tavern. Rest up first—I want to speak with the three of you later, once the common room quiets down."',
      actions: [
        {
          label: 'Continue (Orion Llew)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Orion Llew • Hearthside Table',
              portrait: 'orion',
              speakerTone: 'llew',
              body:
                'Orion leans back with an easy grin, tossing a pair of ivory dice from palm to palm before slumping slightly in mock sulkiness.\n\n' +
                '"Yeah, don\'t mind Pem—he\'s just stiff as a fence post today. Say, Branwen, since nobody\'s swinging steel tonight, how about a quick game of dice? I\'ve been trying to get Pem to roll with me for an hour, and he won\'t even touch the bones."',
              actions: [
                {
                  label: 'Continue (Pemberton Llew)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Pemberton Llew • Hearthside Table',
                      portrait: 'pemberton',
                      speakerTone: 'llew',
                      body:
                        'Pemberton\'s eyebrow twitches sharply as he cuts in without looking away from the fire.\n\n' +
                        '"Because you cheat, Orion. Every single time. Nobody rolls triple sixes twice in one evening without palming a weighted die."',
                      actions: [
                        {
                          label: 'Continue (Orion Llew)',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            gameEvents.emit('ui:show-dialogue', {
                              speaker: 'Orion Llew • Hearthside Table',
                              portrait: 'orion',
                              speakerTone: 'llew',
                              body:
                                'Orion laughs warmly and spreads both empty hands wide over the oak tabletop.\n\n' +
                                '"Lucky wrists, Pem—pure lucky wrists! Come on, Branwen, pull up a stool for a friendly round whenever the mood strikes—or go grab a hot meal from Innkeeper Bram first."',
                              actions: [
                                {
                                  label: 'Play Dice with Orion',
                                  primary: true,
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    markTalked();
                                    gameEvents.emit('ui:close-dialogue');
                                    openOrionDiceMiniGame();
                                  },
                                },
                                {
                                  label: 'Speak with Innkeeper Bram First',
                                  onClick: () => {
                                    audioManager.playSfx('click');
                                    markTalked();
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
  }

  private startHomeAndHearthFeastSequence(): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Innkeeper Bram • Hearthside Feast',
      portrait: 'bram',
      speakerTone: 'neutral',
      body:
        'Innkeeper Bram beams warmly across the oak counter, wiping his hands on his apron as he looks over Brent, Path, and Sullivan.\n\n' +
        '"After everything Brent, Path, and their quiet friend here have done for Briarhollow—calming the hills, braving the deep fog east of the gate, and bringing peace back to the road—not a copper comes out of the party\'s pouch tonight! Sit right down by the fire; Bram\'s hosting a proper hearth feast on the house!"',
      actions: [
        {
          label: 'Gather Around the Hearth Feast (Full HP / WP / SP)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('heal');
            gameStore.restAtShrine();
            gameStore.seenStoryBeats.add('home_hearth_feast_done');
            void gameStore.saveNow();
            this.syncInnHomeAndHearthMarkers();
            gameStore.emitHudUpdate();
            gameEvents.emit('ui:close-dialogue');

            // Play the illustrated cozy hearth feast cutscene, then transition into the interactive Inn dinner scene
            gameEvents.emit('ui:play-cutscene', {
              panels: INN_HEARTH_FEAST_CUTSCENE_PANELS,
              finishLabel: 'Continue Over Dinner',
              onComplete: () => {
                // Position the party warmly gathered together in front of the hearth in the interactive Inn
                this.moveTarget = null;
                this.pendingInteract = null;
                this.moveMarker.setVisible(false);
                this.player.setPosition(688, 434).setDepth(434);
                this.playerShadow.setPosition(688, 432).setDepth(433);
                this.companion.setPosition(626, 448).setDepth(448);
                this.companionShadow.setPosition(626, 446).setDepth(447);
                if (this.sullivanSprite && this.sullivanShadow) {
                  this.sullivanSprite.setPosition(750, 448).setDepth(448);
                  this.sullivanShadow.setPosition(750, 446).setDepth(447);
                }
                this.pathTrail = [{ x: 688, y: 434 }];

                this.time.delayedCall(200, () => {
                  if (this.exiting) return;
                  this.openHearthFeastMorwenDinnerDialogue();
                });
              },
            });
          },
        },
      ],
    } as DialoguePayload);
  }

  private openHearthFeastMorwenDinnerDialogue(): void {
    audioManager.playBgm('sullivan');
    gameStore.quest.morwenUnlocked = true;
    gameStore.seenStoryBeats.add('tell_sullivan_about_morwen');
    void gameStore.saveNow();
    gameStore.emitHudUpdate();

    const finishDinner = (
      brentResponse: string,
      sullivanReply: string,
      bonusHp = 0,
      bonusMp = 0
    ): void => {
      if (bonusHp > 0) {
        gameStore.stats.maxHp += bonusHp;
        gameStore.stats.hp = gameStore.stats.maxHp;
        gameStore.companion.maxHp += bonusHp;
        gameStore.companion.hp = gameStore.companion.maxHp;
        gameStore.sullivan.maxHp += bonusHp;
        gameStore.sullivan.hp = gameStore.sullivan.maxHp;
      }
      if (bonusMp > 0) {
        gameStore.stats.maxMp += bonusMp;
        gameStore.stats.mp = gameStore.stats.maxMp;
        gameStore.companion.maxMp += bonusMp;
        gameStore.companion.mp = gameStore.companion.maxMp;
        gameStore.sullivan.maxMp += bonusMp;
        gameStore.sullivan.mp = gameStore.sullivan.maxMp;
      }
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Brent Branwen • Hearthside Dinner',
        portrait: 'brent',
        speakerTone: 'brent',
        body: brentResponse,
        actions: [
          {
            label: 'Continue (Sullivan)',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:show-dialogue', {
                speaker: 'Sullivan • Hearthside Dinner',
                portrait: 'sullivan',
                speakerTone: 'sullivan',
                body: sullivanReply,
                actions: [
                  {
                    label: 'Turn In for the Night (Full Rest)',
                    primary: true,
                    onClick: () => {
                      audioManager.playSfx('click');
                      gameEvents.emit('ui:close-dialogue');
                      this.playCozySleepAndWakeOutsideInn();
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
      speaker: 'Path • Hearthside Dinner',
      portrait: 'path',
      speakerTone: 'path',
      body:
        'As the warmth of Bram\'s stew and hearthfire settles over the table, Path pauses with his mug in hand—a sudden memory lighting his eyes as he glances carefully across at Sullivan.\n\n' +
        '"Oh—Sullivan! Sitting here in Briarhollow just reminded me of something Brent and I meant to tell you. Before we ever met at the Standing Stones, we climbed the Whispering Ridge trail north of town—and we saw a pale woman in gossamer indigo and silver mist waiting beside a roadside lantern."',
      actions: [
        {
          label: 'Continue (Sullivan)',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'Sullivan • Hearthside Dinner',
              portrait: 'sullivan',
              speakerTone: 'sullivan',
              body:
                'Sullivan goes completely still, his mug halting halfway to the table as breath catches in his throat and his eyes widen in genuine astonishment.\n\n' +
                '"Wait... on Whispering Ridge? Gossamer indigo and silver embroidery—keeping vigil beside a lantern? That is Morwen! She is still there... Brent, Path, I have to go look for her."',
              actions: [
                {
                  label: 'Continue (Sullivan)',
                  primary: true,
                  onClick: () => {
                    audioManager.playSfx('click');
                    gameEvents.emit('ui:show-dialogue', {
                      speaker: 'Sullivan • The Hollowing',
                      portrait: 'sullivan',
                      speakerTone: 'sullivan',
                      body:
                        'A deep, quiet sorrow settles over Sullivan\'s face as he lowers his gaze to the candlelight.\n\n' +
                        '"If Morwen appears as a pale, ghostly figure, then she has fallen into the Hollowing—what happens to a Veiled Remnant when every last drop of their power is drained away. She gave everything she had left trying to protect my family on that fateful night... My family is bound in the Hollowing as well. Finding a way to cure it is the very thing I have been searching for all these years."',
                      actions: [
                        {
                          label: '"She wasn\'t hostile at all—she looked like she was waiting for someone she loved."',
                          primary: true,
                          onClick: () => {
                            audioManager.playSfx('click');
                            finishDinner(
                              'Brent sets his mug down and nods earnestly across the table: "At first I thought she might be a wraith, Sullivan—but she didn\'t raise a hand against us. She just listened to the mist with this quiet ache, like she\'d been waiting years to hear your footsteps."',
                              'Sullivan lowers his gaze for a quiet moment, a tremor of relief and longing softening his guarded poise: "Then her echo still endures along Whispering Ridge... all this time I feared the Hollowing had dimmed her completely. Thank you, Brent—thank you, Path. Whenever the party is ready, let us climb Whispering Ridge together and find her." (+8 Max WP & Full Restore)',
                              0,
                              8
                            );
                          },
                        },
                        {
                          label: '"She\'s still up on Whispering Ridge—we\'ll go look for her and cure the Hollowing together!"',
                          onClick: () => {
                            audioManager.playSfx('click');
                            finishDinner(
                              'Brent leans forward with a warm, resolute grin and claps Sullivan\'s shoulder: "You don\'t have to carry that search alone anymore, Sullivan. Morwen, your family, the Hollowing—the three of us will climb Whispering Ridge and face it together!"',
                              'Sullivan lets out a quiet, steady breath, his dark eyes shining with renewed purpose: "For so long I walked these roads alone to keep them hidden... I never imagined I would have friends standing beside me when the time came to bring Morwen and my family back from the Hollowing." (+10 Max HP, +6 Max WP & Full Restore)',
                              10,
                              6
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

  private playCozySleepAndWakeOutsideInn(): void {
    if (this.exiting) return;
    this.exiting = true;
    this.dialogueOpen = true;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);

    if (gameStore.crimsonDuskActive) {
      gameStore.endCrimsonDusk();
      gameStore.emitCrimsonDuskHud();
    }
    gameStore.restAtShrine();
    gameStore.seenStoryBeats.add('home_hearth_morning_pending');
    void gameStore.saveNow();
    audioManager.playSfx('heal');

    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;

    // Cozy storybook night-rest overlay with drifting golden stars and warm dawn transition
    const nightRect = this.add
      .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0x101322, 1)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(9600);
    const titleText = this.add
      .text(w * 0.5, h * 0.45, '✦  Resting by the Briarhollow Hearth...  ✦', {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '26px',
        color: '#ffe7aa',
        stroke: '#160d07',
        strokeThickness: 5,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(9605);
    const subText = this.add
      .text(w * 0.5, h * 0.53, 'Brent, Path, and Sullivan sleep peacefully until dawn.', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: '19px',
        fontStyle: 'italic',
        color: '#e5d4b3',
        stroke: '#160d07',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setAlpha(0)
      .setDepth(9605);

    this.tweens.add({
      targets: nightRect,
      alpha: 0.96,
      duration: 620,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: [titleText, subText],
      alpha: 1,
      duration: 580,
      delay: 260,
      ease: 'Quad.easeOut',
    });

    // Floating cozy "Zzz" and golden starlight motes during the night rest
    const motes = ['✦', 'Zzz', '✧', '✦', 'Zzz'];
    motes.forEach((glyph, idx) => {
      const mx = w * (0.34 + idx * 0.08);
      const my = h * 0.41 + (idx % 2 === 0 ? 10 : -10);
      const mote = this.add
        .text(mx, my, glyph, {
          fontFamily: 'MedievalSharp, Georgia, serif',
          fontSize: glyph === 'Zzz' ? '18px' : '16px',
          color: '#ffd98a',
          stroke: '#150d08',
          strokeThickness: 3,
        })
        .setOrigin(0.5, 0.5)
        .setScrollFactor(0)
        .setAlpha(0)
        .setDepth(9606);
      this.tweens.add({
        targets: mote,
        alpha: { from: 0, to: 0.9 },
        y: my - 34,
        duration: 1150,
        delay: 320 + idx * 170,
        ease: 'Sine.easeOut',
      });
    });

    this.time.delayedCall(1550, () => {
      titleText.setText('☀  Morning Breaks Over Briarhollow Village  ☀');
      subText.setText('Full HP, WP & SP Restored');
    });

    this.time.delayedCall(2350, () => {
      gameStore.playerPos = { x: this.returnPos.x, y: this.returnPos.y };
      this.scene.start('OverworldScene', { encounterCooldown: 1.5 });
    });
  }

  private openInnVesperaDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const activePerk = gameStore.activeTarotPerk;
    const coin = gameStore.stats.coin;
    const canAfford = coin >= TAROT_READING_COST;

    const greetingLine = gameStore.crimsonDuskActive
      ? 'Madame Vespera rests her ringed fingers atop a gilded deck while crimson light filters through the shuttered panes.\n\n"Smart of the party to shelter by the hearth while the twilight runs red outside. Strange skies sharpen the painted omens—sit beside the candle if Brent wishes to peer ahead."'
      : gameStore.quest.sullivanJoined
        ? 'Madame Vespera tilts her head with a knowing smile as Brent, Path, and Sullivan approach her corner table.\n\n"Three lanterns burning along one road—a keen Hunter, a gentle healer, and a quiet keeper of starlit echoes. The painted deck has been eager to speak for Brent and his companions."'
        : 'Madame Vespera fans a neat arc of hand-painted parchment cards across her candlelit corner table.\n\n"The hearthfire always brings road-worn Hunters to this corner sooner or later. Care to let the painted deck read what waits down the lane for Brent and Path?"';

    const activeLine = activePerk
      ? `\n\nActive Tarot Omen: ${activePerk.roman}. ${activePerk.name} — ${activePerk.perkSummary} (${activePerk.battlesLeft} battle${activePerk.battlesLeft === 1 ? '' : 's'} remaining). A fresh reading replaces the current blessing.`
      : `\n\nA three-card tarot reading costs ${TAROT_READING_COST} Coin (Party Coin: ${coin}) and bestows a passive blessing for 5 battles.`;

    const actions: DialoguePayload['actions'] = [
      {
        label: activePerk
          ? `Draw a New Fate (${TAROT_READING_COST} Coin • Replaces Current Omen)`
          : `Request a Tarot Reading (${TAROT_READING_COST} Coin)`,
        primary: true,
        onClick: () => {
          if (!canAfford) {
            audioManager.playSfx('click');
            this.openInnVesperaDialogue(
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
        label: 'Ask About the Painted Deck',
        onClick: () => {
          audioManager.playSfx('click');
          this.openInnVesperaDialogue(
            '"Every card in this satchel was painted in walnut ink and gold leaf along the old highland roads. The Silver Hound sharpens a Hunter\'s strike, the Watchful Lantern shields bruised shoulders, the Starlit Veil steadies arcane focus, the Gilded Rapier lends boldness, the Ancient Oak roots the party\'s resolve, and the Wandering Moon draws richer spoils from the road. Only one omen may rest upon the party at a time."'
          );
        },
      },
      {
        label: 'Step Back from the Table',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      },
    ];

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Madame Vespera • Traveling Tarot Seer',
      portrait: 'vespera',
      speakerTone: 'morwen',
      body: (feedback ? `${feedback}\n\n` : '') + greetingLine + activeLine,
      actions,
    } as DialoguePayload);
  }

  private openInnBardDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const q = gameStore.quest;
    const roadLine = q.reaverSlain
      ? '"Word travels fast down the cobbles—folk are already humming verses about the party that broke the mist at the Standing Stones! Mind if I put your name in the chorus?"'
      : q.sullivanJoined
        ? '"Three travelers sharing one hearth—and your quiet companion in indigo has the keenest ear for harmony I\'ve seen all season. Care for a warm tune to chase off the road-chill?"'
        : '"Pull up a stool, friend! My pearwood lute\'s freshly strung and the hearth is crackling. Nothing steadies a traveler\'s boots like a bright Briarhollow reel!"';

    const songPlaying = audioManager.isBardSongPlaying();
    const actions: DialoguePayload['actions'] = [];
    if (songPlaying) {
      actions.push({
        label: '♪ Break Into a Lively Dance!',
        primary: true,
        onClick: () => {
          audioManager.playSfx('click');
          this.startBrentDance();
          gameEvents.emit('ui:close-dialogue');
        },
      });
    }
    actions.push(
      {
        label: '♪ Request: "Briarhollow Hearth Reel"',
        primary: !songPlaying,
        onClick: () => {
          audioManager.playBardLuteFlourish(0);
          this.spawnBardNotes(4);
          this.openInnBardDialogue(
            'Justin sweeps his fingers across the pearwood strings, filling the tavern with a bright, foot-tapping D-major reel! Even Innkeeper Bram taps a mug in time behind the counter.'
          );
        },
      },
      {
        label: '♪ Request: "Ballad of the Mist-Bound Road"',
        onClick: () => {
          audioManager.playBardLuteFlourish(1);
          this.spawnBardNotes(4);
          this.openInnBardDialogue(
            'Justin eases his tempo into a warm, bittersweet folk air about lanterns glimmering through silver fog. Path listens with a quiet smile, humming softly along.'
          );
        },
      },
      {
        label: '♪ Request: "Lantern-Light Jig"',
        onClick: () => {
          audioManager.playBardLuteFlourish(2);
          this.spawnBardNotes(4);
          this.openInnBardDialogue(
            'A sparkling G-major jig dances off the lute strings! Brent grins, already bouncing on his heels to the beat.'
          );
        },
      },
      {
        label: 'Ask About Road Travelers & Songs',
        onClick: () => {
          audioManager.playSfx('click');
          this.openInnBardDialogue(
            '"Every rider, peddler, and Hunter who stops at Briarhollow drops a story into my hat! Just last week a bundled merchant with a whistling kettle traded me a cedar pick for three verses about a singing turnip—folk still tie silver ribbons at Wyndham\'s winged-wolf statue in the square for safe passage, and travelers from the north say old runestones hum in harmony whenever the mist rolls deep."'
          );
        },
      },
      {
        label: songPlaying ? 'Step Back & Listen' : 'Applaud & Step Back',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Minstrel Justin • Briarhollow Tavern Bard',
      portrait: 'justin',
      speakerTone: 'path',
      body:
        (feedback ? `${feedback}\n\n` : '') +
        roadLine +
        (songPlaying
          ? '\n\nJustin\'s lively reel rings warmly through the firelit tavern—you can step back and listen, or break into a jig!'
          : '\n\nJustin taps a lively rhythm against the polished lute belly, smiling warmly toward the firelit room.'),
      actions,
    } as DialoguePayload);
  }

  private beginBrentDanceAtSpot(): void {
    const isLlewParty = gameStore.isLlewPartyActive();
    this.brentWalkingToDance = false;
    this.brentDancing = true;
    this.brentDanceTime = 0;
    this.brentDanceBaseY = this.player.y;
    this.brentDanceNoteTimer = 0;
    this.companionDanceState = isLlewParty ? 'walking_to_join' : 'embarrassed';
    this.companionDanceJoinTimer = isLlewParty ? 0 : 3.6;
    this.companionDanceBaseY = this.companion.y;
    this.sullivanDanceState = 'walking_to_watch';
    this.scoutLaughTimer = Phaser.Math.FloatBetween(6.5, 9.5);
    this.eldestBrotherRemarkTimer = isLlewParty ? 2.6 : Phaser.Math.FloatBetween(5.5, 8.5);
    this.middleBrotherCheerTimer = Phaser.Math.FloatBetween(9.0, 13.0);
    this.player.anims.stop();
    if (isLlewParty) {
      if (this.textures.exists('pemberton_arms_crossed')) {
        this.player.setTexture('pemberton_arms_crossed');
      } else if (this.textures.exists('pemberton_front')) {
        this.player.setTexture('pemberton_front');
      }
      const fh = this.player.frame?.realHeight || this.player.frame?.height || 512;
      this.player.setScale(142 / Math.max(1, fh));
      this.player.setFlipX(false);
    } else if (this.textures.exists('brent_dance')) {
      this.player.setTexture('brent_dance');
    }
    const toastMsg = isLlewParty
      ? '♪ Orion and Hawke jump into the middle of the floor to dance while Pemberton scowls! (Move to stop)'
      : '♪ Brent sheathes his rapier and breaks into a jig! (Move to stop)';
    const toast = this.add
      .text(this.player.x, this.player.y - 118, toastMsg, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '15px',
        color: '#ffe89c',
        backgroundColor: 'rgba(28, 18, 12, 0.88)',
        padding: { x: 10, y: 4 },
        stroke: '#120a06',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4900);
    this.tweens.add({
      targets: toast,
      y: toast.y - 14,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: toast,
      y: toast.y - 30,
      alpha: 0,
      delay: 3800,
      duration: 950,
      ease: 'Quad.easeIn',
      onComplete: () => toast.destroy(),
    });
  }

  private startBrentDance(): void {
    this.moveTarget = null;
    this.pendingInteract = null;
    this.moveMarker.setVisible(false);
    this.brentDanceTarget = { x: 685, y: 475 };
    this.companionDanceState = 'embarrassed';
    this.companionDanceJoinTimer = 3.6;
    this.companionDanceBaseY = this.companion.y;
    this.sullivanDanceState = 'walking_to_watch';
    const dist = Math.hypot(this.brentDanceTarget.x - this.player.x, this.brentDanceTarget.y - this.player.y);
    if (dist <= 18) {
      this.beginBrentDanceAtSpot();
    } else {
      this.brentDancing = false;
      this.brentWalkingToDance = true;
    }
  }

  private stopBrentDance(): void {
    if (
      !this.brentDancing &&
      !this.brentWalkingToDance &&
      this.companionDanceState === 'none' &&
      this.sullivanDanceState === 'none'
    ) {
      return;
    }
    const wasDancing = this.brentDancing;
    const wasCompDancing = this.companionDanceState === 'dancing';
    this.brentDancing = false;
    this.brentWalkingToDance = false;
    this.companionDanceState = 'none';
    this.companionDanceJoinTimer = 0;
    this.sullivanDanceState = 'none';
    this.player.setAngle(0);
    this.companion.setAngle(0);
    if (wasDancing) {
      this.player.y = this.brentDanceBaseY;
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
    }
    if (wasCompDancing) {
      this.companion.y = this.companionDanceBaseY;
    }
    this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
    if (this.sullivanSprite && this.sullivanSprite.active) {
      this.sullivanSprite.setAngle(0);
      this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
    }
    if (this.eldestBrotherSprite && this.eldestBrotherSprite.active) {
      this.tweens.killTweensOf(this.eldestBrotherSprite);
      this.eldestBrotherSprite.y = this.eldestBrotherBaseY;
      this.eldestBrotherSprite.setScale(this.eldestBrotherBaseScale);
      this.eldestBrotherSprite.setAngle(0);
    }
    if (this.middleBrotherSprite && this.middleBrotherSprite.active) {
      this.tweens.killTweensOf(this.middleBrotherSprite);
      this.middleBrotherSprite.y = this.middleBrotherBaseY;
      this.middleBrotherSprite.setScale(this.middleBrotherBaseScale);
      this.middleBrotherSprite.setAngle(0);
    }
  }

  private triggerScoutLaugh(): void {
    if (!this.scoutSprite || !this.scoutSprite.active) return;
    const lines = [
      '"Hah! Look at \'em go!"',
      '"Ha-ha! Now that\'s the spirit!"',
      '"Heh—knew he\'d cave in!"',
      '"Hah! Best jig all season!"',
    ];
    const line = lines[this.scoutLaughIdx % lines.length];
    this.scoutLaughIdx += 1;

    audioManager.playSfx('nick_laugh');
    this.tweens.killTweensOf(this.scoutSprite);
    this.scoutSprite.y = this.scoutBaseY;
    this.scoutSprite.setAngle(0);
    this.tweens.add({
      targets: this.scoutSprite,
      y: this.scoutBaseY - 7,
      angle: 3.5,
      duration: 110,
      yoyo: true,
      repeat: 3,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.scoutSprite?.active) {
          this.scoutSprite.y = this.scoutBaseY;
          this.scoutSprite.setAngle(0);
        }
      },
    });

    const bubble = this.add
      .text(this.scoutSprite.x + 8, this.scoutBaseY - 156, line, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#fff4d2',
        backgroundColor: 'rgba(34, 22, 14, 0.90)',
        padding: { x: 9, y: 4 },
        stroke: '#160c06',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4910);
    this.tweens.add({
      targets: bubble,
      y: bubble.y - 12,
      duration: 420,
      ease: 'Quad.easeOut',
    });
    this.tweens.add({
      targets: bubble,
      y: bubble.y - 24,
      alpha: 0,
      delay: 3600,
      duration: 1000,
      ease: 'Quad.easeIn',
      onComplete: () => bubble.destroy(),
    });
  }

  private triggerEldestBrotherDanceRemark(): void {
    if (!this.eldestBrotherSprite || !this.eldestBrotherSprite.active) return;
    const lines = [
      '"Utterly beneath our house\'s dignity..."',
      '"What an embarrassment to the family name."',
      '"Stop prancing—you\'re shaming the whole house!"',
      '"Merciful heavens... have you no noble poise?"',
    ];
    const line = lines[this.eldestBrotherRemarkIdx % lines.length];
    this.eldestBrotherRemarkIdx += 1;

    this.tweens.killTweensOf(this.eldestBrotherSprite);
    this.eldestBrotherSprite.y = this.eldestBrotherBaseY;
    this.eldestBrotherSprite.setAngle(0);
    this.tweens.add({
      targets: this.eldestBrotherSprite,
      angle: -4.2,
      duration: 140,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.eldestBrotherSprite?.active) {
          this.eldestBrotherSprite.setAngle(0);
        }
      },
    });

    const bubble = this.add
      .text(this.eldestBrotherSprite.x - 10, this.eldestBrotherBaseY - 168, line, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13.5px',
        color: '#f7d8d0',
        backgroundColor: 'rgba(40, 18, 18, 0.92)',
        padding: { x: 9, y: 4 },
        stroke: '#160808',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4912);
    this.tweens.add({
      targets: bubble,
      y: bubble.y - 14,
      duration: 4600,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (!bubble.active) return;
        this.tweens.add({
          targets: bubble,
          y: bubble.y - 12,
          alpha: 0,
          duration: 1400,
          ease: 'Quad.easeIn',
          onComplete: () => bubble.destroy(),
        });
      },
    });
  }

  private triggerMiddleBrotherDanceCheer(): void {
    if (!this.middleBrotherSprite || !this.middleBrotherSprite.active) return;
    const lines = [
      '"*Fweeet!* Go on, show \'em how it\'s done!"',
      '"Hah! Keep that rhythm going!"',
      '"*Whistles!* Now that\'s lively footwork!"',
      '"Bravo! Encore!"',
    ];
    const lineIdx = this.middleBrotherCheerIdx % lines.length;
    const line = lines[lineIdx];
    this.middleBrotherCheerIdx += 1;

    if (lineIdx === 0 || lineIdx === 2) {
      audioManager.playCheeringWhistle();
    }

    const bubble = this.add
      .text(this.middleBrotherSprite.x + 12, this.middleBrotherBaseY - 172, line, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13.5px',
        color: '#fff4c8',
        backgroundColor: 'rgba(34, 24, 14, 0.92)',
        padding: { x: 9, y: 4 },
        stroke: '#180f06',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(4912);
    this.tweens.add({
      targets: bubble,
      y: bubble.y - 14,
      duration: 4400,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (!bubble.active) return;
        this.tweens.add({
          targets: bubble,
          y: bubble.y - 12,
          alpha: 0,
          duration: 1400,
          ease: 'Quad.easeIn',
          onComplete: () => bubble.destroy(),
        });
      },
    });
  }

  private spawnBardNotes(count = 1): void {
    if (!this.bardSprite) return;
    const symbols = ['♪', '♫', '♩'];
    for (let i = 0; i < count; i++) {
      const bx = this.bardSprite.x + Phaser.Math.Between(-20, 26);
      const by = this.bardSprite.y - Phaser.Math.Between(74, 108);
      const note = this.add
        .text(bx, by, symbols[Phaser.Math.Between(0, symbols.length - 1)], {
          fontFamily: 'Georgia, serif',
          fontSize: `${Phaser.Math.Between(16, 21)}px`,
          color: i % 2 === 0 ? '#ffe599' : '#ffd2a6',
          stroke: '#2c190d',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(4300)
        .setAlpha(0.92);
      this.tweens.add({
        targets: note,
        x: bx + Phaser.Math.Between(-18, 22),
        y: by - Phaser.Math.Between(34, 56),
        alpha: 0,
        duration: Phaser.Math.Between(1150, 1550),
        delay: i * 140,
        ease: 'Sine.easeOut',
        onComplete: () => note.destroy(),
      });
    }
  }

  private buildLibraryContents(): void {
    // Warm scholarly candlelight pools
    this.addWarmGlow(688, 225, 2.5, 0.42, 0xffd584); // Librarian's desk lamp
    this.addWarmGlow(310, 290, 1.7, 0.28, 0xffd584); // NW reading desk
    this.addWarmGlow(1065, 290, 1.7, 0.28, 0xffd584); // NE reading desk
    this.addWarmGlow(310, 560, 1.6, 0.25, 0xffd584); // SW reading desk
    this.addWarmGlow(1065, 560, 1.6, 0.25, 0xffd584); // SE reading desk

    // Collision boxes for central desk, dividing shelves, and side reading tables
    this.blockers.push(
      { x: 585, y: 155, w: 205, h: 118 }, // Librarian's main desk
      { x: 472, y: 318, w: 68, h: 360 }, // West central bookcase divider
      { x: 842, y: 318, w: 68, h: 360 }, // East central bookcase divider
      { x: 220, y: 215, w: 175, h: 105 }, // NW reading table
      { x: 215, y: 375, w: 175, h: 105 }, // Mid-W reading table
      { x: 215, y: 525, w: 175, h: 105 }, // SW reading table
      { x: 980, y: 215, w: 175, h: 105 }, // NE reading table
      { x: 980, y: 375, w: 175, h: 105 }, // Mid-E reading table
      { x: 980, y: 525, w: 175, h: 105 } // SE reading table
    );

    // Archivist Maren at the central Librarian's Desk
    const archX = 688;
    const archY = 308;
    this.add.image(archX, archY - 2, 'ground_shadow').setScale(0.75, 0.58).setDepth(archY - 1);
    this.add.image(archX, archY, 'npc_librarian').setOrigin(0.5, 0.96).setScale(0.35).setDepth(archY);
    this.addTag(archX, archY - 120, 'Archivist Maren');
    if (
      !gameStore.quest.easternGateUnlocked &&
      gameStore.isLlewBrothersQuestComplete() &&
      (gameStore.quest.deepInvestigationStage ?? 0) === 4
    ) {
      const marenMarker = this.createStoryQuestBadge(archX, archY - 148, 'Deep Investigation', archY + 120, true);
      const hideMarkerOnUpdate = () => {
        if (!marenMarker.scene) return;
        const show =
          !gameStore.quest.easternGateUnlocked &&
          gameStore.isLlewBrothersQuestComplete() &&
          (gameStore.quest.deepInvestigationStage ?? 0) === 4;
        marenMarker.setVisible(show);
      };
      gameEvents.on('hud:update', hideMarkerOnUpdate);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        gameEvents.off('hud:update', hideMarkerOnUpdate);
      });
    }
    this.interactives.push({
      id: 'lib_archivist',
      x: archX,
      y: archY,
      radius: 95,
      label: 'Speak with Archivist Maren (Books & Lore)',
      onInteract: () => this.openLibraryArchiveMenu(),
    });

    // Archivist Maren's small pet songbird in a brass & oak birdcage right beside her desk
    const cageX = 824;
    const cageY = 296;
    this.add.image(cageX, cageY - 2, 'ground_shadow').setScale(0.56, 0.42).setAlpha(0.42).setDepth(cageY - 1);
    const hasBirdAnim = this.anims.exists('library-birdcage-hop') && this.textures.exists('props_library_birdcage_anim');
    this.birdcageSprite = this.add
      .sprite(cageX, cageY, hasBirdAnim ? 'props_library_birdcage_anim' : 'props_library_birdcage')
      .setOrigin(0.5, 0.96)
      .setScale(0.28)
      .setDepth(cageY);
    if (hasBirdAnim) {
      this.birdcageSprite.play('library-birdcage-hop');
    }
    this.addTag(cageX, cageY - 112, 'Quill');
    this.interactives.push({
      id: 'lib_songbird',
      x: cageX,
      y: cageY,
      radius: 72,
      label: "Listen to Quill (Archivist Maren's Songbird)",
      onInteract: () => this.openLibraryBirdDialogue(),
    });

    // West Bookshelf Stack: Ancient Herbs & Regional Folklore (read by Path)
    this.addTag(460, 445, 'Herbs & Folklore Stacks');
    this.interactives.push({
      id: 'lib_west_stacks',
      x: 545,
      y: 480,
      radius: 82,
      label: 'Browse West Shelves (Herbs & Regional Folklore)',
      onInteract: () => this.openLibraryShelfReader('west'),
    });

    // East Bookshelf Stack: Realm History & Old Road Legends (read by Path)
    this.addTag(915, 445, 'History & Legends Stacks');
    this.interactives.push({
      id: 'lib_east_stacks',
      x: 830,
      y: 480,
      radius: 82,
      label: 'Browse East Shelves (Realm History & Road Legends)',
      onInteract: () => this.openLibraryShelfReader('east'),
    });

    // Scholar's Reading Table (North-East): Brent & Path quiet banter
    this.interactives.push({
      id: 'lib_reading_table',
      x: 1055,
      y: 345,
      radius: 85,
      label: 'Inspect Open Herbal & Road Maps',
      onInteract: () => {
        audioManager.playSfx('click');
        const hasSul = gameStore.quest.sullivanJoined;
        gameEvents.emit('ui:show-dialogue', {
          speaker: "Briarhollow Library • Scholar's Table",
          portrait: hasSul ? 'trio' : 'duo',
          speakerTone: hasSul ? 'sullivan' : 'path',
          body: hasSul
            ? 'Hand-inked watercolor maps of Teyrnas\'s northern moors lie weighted beneath brass compasses beside a pressed Moonleaf sprig.\n\n' +
              'Path leans over the upper margin, tracing a neat silver-inked estate crest: "Look at how old these northern charts are, Cutlass—up on the far ridge it\'s still labeled \'Stellmere Manor — Northern Observatory.\' House Stellmere must have mapped half the winter sky from up there."\n\n' +
              (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return firstStellmere
                  ? 'Beside him, Sullivan goes utterly still, his silver-gray eyes widening in genuine surprise: "...Stellmere? Forgive me—I haven\'t heard that name spoken aloud in so many years I had almost forgotten it was mine. Hearing it in a warm room like this... feels like waking from a very long winter."'
                  : 'Beside him, Sullivan studies the silver-inked ridge with a quiet, wistful half-smile: "My father used to spend half of winter up on that observatory roof with his brass charts. It is strange—and strangely comforting—to see our old ridge still drawn in ink."';
              })()
            : 'Hand-inked watercolor maps of Teyrnas\'s northern moors lie weighted beneath brass compasses beside a pressed Moonleaf sprig.\n\n' +
              'Path traces the ink lines gently: "Look at how old these northern roads are, Cutlass. Every standing stone and crossroads shrine was charted centuries ago—even the old star-observatory up on the far ridge marked \'House Stellmere.\'"\n\n' +
              'Brent stifles a yawn with a crooked grin: "You read the dusty maps, Path—I\'ll keep the silver rapier sharp for whatever walks off the edges of them!"',
          actions: [
            {
              label: 'Close Folio',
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

  private openInnBramDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const bramBook = LOST_BOOKS.find((b) => b.id === 'book_lantern_oaths');
    const hasFound = bramBook ? gameStore.foundBooks.has(bramBook.id) : false;
    const hasReturned = bramBook ? gameStore.returnedBooks.has(bramBook.id) : false;
    const hasAccepted = bramBook ? gameStore.acceptedBookQuests.has(bramBook.id) : false;

    const actions: DialoguePayload['actions'] = [];

    if (
      gameStore.quest.sullivanJoined &&
      gameStore.quest.reaverSlain &&
      gameStore.seenStoryBeats.has('home_hearth_inn_llews_talked') &&
      !gameStore.seenStoryBeats.has('home_hearth_feast_done')
    ) {
      actions.push({
        label: '✦ Join Bram\'s Hearth Rest Feast (Full HP / WP / SP Restore)',
        primary: true,
        onClick: () => {
          this.startHomeAndHearthFeastSequence();
        },
      });
    }

    if (gameStore.crimsonDuskActive) {
      const remSec = gameStore.getCrimsonDuskRemainingSeconds();
      const mins = Math.floor(remSec / 60);
      const secs = Math.max(0, remSec % 60);
      const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      if (gameStore.isSullivanForcedVeiled()) {
        actions.push({
          label: `Ask for a Room (${timeStr} left • Sullivan Is Too Scary!)`,
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            this.openInnBramDialogue(
              'Innkeeper Bram glances nervously at Sullivan\'s luminous, starlit Veiled Remnant form and wipes his brow: "Er—no offense to your glowing friend, Brent, but half the guests bolted their shutters the moment those floating runes drifted past the stairs! Nobody\'s getting a wink of sleep while he looks like an ancient storm-wraith. You\'ll have to wait out Crimson Dusk—or brave the scarlet road until it passes!"'
            );
          },
        });
      } else {
        actions.push({
          label: `Sleep Through Crimson Dusk (${timeStr} left • Full Rest)`,
          primary: true,
          onClick: () => {
            audioManager.playSfx('heal');
            gameStore.restAtShrine();
            gameStore.endCrimsonDusk();
            gameStore.emitHudUpdate();
            gameStore.emitCrimsonDuskHud();
            this.openInnBramDialogue(
              'Your party sleeps safely upstairs while the crimson twilight fades beyond the shutters. By morning, pale silver mist has returned and everyone is at full HP, WP & SP!'
            );
          },
        });
      }
    } else {
      actions.push({
        label: 'Rest by the Inn Hearth (Free Full HP, WP & SP)',
        primary: true,
        onClick: () => {
          audioManager.playSfx('heal');
          gameStore.restAtShrine();
          this.openInnBramDialogue(
            'Bram ladles steaming oat stew and pours warm spiced cider. Your party rests beside the roaring hearth—Full HP, WP & SP restored!'
          );
        },
      });
    }

    actions.push({
      label: `Buy Traveler's Cordial (18 Coin — Have ${gameStore.stats.coin})`,
      onClick: () => {
        if (gameStore.buyDraught(18)) {
          audioManager.playSfx('heal');
          this.openInnBramDialogue('Bram slides a corked herbal cordial across the oak counter! (+1 Traveler\'s Cordial)');
        } else {
          audioManager.playSfx('click');
          this.openInnBramDialogue('"Looks like you\'re a few coins short for a draught, Hunter—no rush, come back after a bounty!"');
        }
      },
    });
    actions.push({
      label: `Buy Revival Tonic (32 Coin — Revives Fallen Ally)`,
      onClick: () => {
        if (gameStore.buyRevivalTonic(32)) {
          audioManager.playSfx('heal');
          this.openInnBramDialogue('Bram reaches under the counter for a glowing amber phial! (+1 Revival Tonic — revives a fallen 0 HP party member in battle)');
        } else {
          audioManager.playSfx('click');
          this.openInnBramDialogue('"Revival Tonics run 32 Coin a phial—rare highland herbs in those! Come back once your purse is heavier."');
        }
      },
    });

    if (bramBook && !hasReturned) {
      if (hasFound) {
        actions.push({
          label: `Return "${bramBook.title}" (+${bramBook.coinReward} Coin)`,
          onClick: () => {
            const res = gameStore.returnLostBook(bramBook.id);
            audioManager.playSfx('levelup');
            this.openInnBramDialogue(
              res
                ? `Returned "${res.title}" for Briarhollow Library! (+${res.coin} Coin, +${res.xp} XP)`
                : 'Thank you for recovering that chronicle!'
            );
          },
        });
      } else if (!hasAccepted) {
        actions.push({
          label: 'Ask About Missing Library Chronicle',
          onClick: () => {
            gameStore.acceptBookQuest(bramBook.id);
            audioManager.playSfx('click');
            this.openInnBramDialogue(
              `Quest Accepted: Find "${bramBook.title}" (${bramBook.locationHint}) and return it to Bram or the Library!`
            );
          },
        });
      }
    }

    actions.push({
      label: 'Step Back from Counter',
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const duskNote = gameStore.crimsonDuskActive
      ? '\n\n"Everyone in Briarhollow is barred up indoors until Crimson Dusk passes—take a room upstairs anytime and wait it out safely!"'
      : '\n\n"Pull up a stool, warm your boots by the fire, and rest as long as you need—the stew kettle never runs dry!"';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Innkeeper Bram • Briarhollow Tavern',
      portrait: 'bram',
      speakerTone: 'neutral',
      body:
        (feedback ? `${feedback}\n\n` : '"Welcome inside the Briarhollow Hearth, Hunter! Glad to see Brent and Path out of the damp mist."') +
        duskNote,
      actions,
    } as DialoguePayload);
  }

  private openInnHearthDialogue(feedback?: string): void {
    audioManager.playSfx('click');
    const ing = gameStore.ingredients;
    const actions: DialoguePayload['actions'] = [];

    for (const recipe of CAMPFIRE_RECIPES) {
      const canCook = gameStore.canCookRecipe(recipe);
      if (canCook) {
        actions.push({
          label: `Cook ${recipe.name} (${recipe.buffSummary})`,
          onClick: () => {
            const cooked = gameStore.cookRecipe(recipe.id);
            if (cooked) {
              audioManager.playSfx('heal');
              this.openInnHearthDialogue(`Cooked ${recipe.name} over the tavern hearth!\n\n${recipe.reactionLine}`);
            }
          },
        });
      }
    }

    actions.push({
      label: 'Warm Hands & Rest (+15% Resolve & Full HP/WP/SP)',
      primary: true,
      onClick: () => {
        audioManager.playSfx('heal');
        gameStore.restAtCampfire(15);
        this.openInnHearthDialogue(
          'Amber firelight dances across the stone mantle as the chill leaves your bones. Full HP, WP, SP, and +15% Resolve restored!'
        );
      },
    });

    actions.push({
      label: 'Leave Hearth',
      onClick: () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Briarhollow Hearth • Stone Fireplace',
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'path',
      body:
        (feedback
          ? `${feedback}\n\n`
          : 'A broad iron kettle bubbles softly over crackling oak logs inside the tavern fireplace.\n\n') +
        `Satchel: Moonleaf ×${ing.moonleaf}  |  Mushrooms ×${ing.mushroom}  |  Briarberries ×${ing.briarberry}  |  Trout ×${ing.fish}`,
      actions,
    } as DialoguePayload);
  }

  private spawnMouserFloatingText(text: string, color = '#ffe8b6'): void {
    if (!this.mouserSprite || !this.mouserSprite.active) return;
    const mx = this.mouserSprite.x + Phaser.Math.Between(-12, 12);
    const my = this.mouserSprite.y - 34;
    const label = this.add
      .text(mx, my, text, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color,
        stroke: '#2c190d',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(4350)
      .setAlpha(0.92);
    this.tweens.add({
      targets: label,
      x: mx + Phaser.Math.Between(-8, 12),
      y: my - Phaser.Math.Between(14, 22),
      duration: 420,
      ease: 'Sine.easeOut',
    });
    this.tweens.add({
      targets: label,
      y: my - Phaser.Math.Between(30, 44),
      alpha: 0,
      delay: 1800,
      duration: 850,
      ease: 'Sine.easeIn',
      onComplete: () => label.destroy(),
    });
  }

  private openInnMouserDialogue(): void {
    audioManager.playSfx('cat_purr');
    this.mouserPetWiggleTimer = 0.85;
    this.spawnMouserFloatingText('purr...', '#ffdca2');

    const responses: string[] = [
      'You reach down to scratch gently behind Mouser\'s warm, fire-toasted ears. A soft, steady rumble of a purr vibrates under your fingers—yet the plump tabby doesn\'t even lift his chin from his tail, utterly committed to his nap.',
      'Mouser cracks a single half-lidded amber eye open to appraise your hand, gives you one slow, regal blink, and lets out a cozy low purr before shutting it again as though you were merely a pleasant draft.',
      'At your touch, Mouser unfurls one marmalade front paw in a luxurious, toe-spreading stretch toward the hearthfire, kneads the edge of the woven rug twice, and curls right back into a tight cinnamon-striped loaf.',
      'One tufted ear flicks backward in mild acknowledgment. A deep, kettle-soft purr hums through his ribs while Mouser pointedly pretends the entire adventuring party does not exist.',
      'Mouser lets out a tiny, sleepy trill-sigh, rolls half an inch closer to the warm stone hearth, and tucks his pink nose firmly beneath his striped tail. Bram chuckles from behind the bar: "Don\'t take it personal—he treats the Elder the same way."',
      'Mouser tolerates exactly three gentle chin scratches with aristocratic indifference, purring softly all the while, before shifting his plump shoulders to face the crackling embers instead of you.',
    ];

    const body = responses[this.mouserResponseIdx % responses.length];
    this.mouserResponseIdx += 1;

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Mouser • Innkeeper Bram's Cat",
      portrait: 'mouser_cat',
      speakerTone: 'neutral',
      body,
      actions: [
        {
          label: 'Pet Mouser Again',
          primary: true,
          onClick: () => this.openInnMouserDialogue(),
        },
        {
          label: 'Leave Mouser to Nap',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private spawnBirdNotes(count = 2): void {
    if (!this.birdcageSprite || !this.birdcageSprite.active) return;
    const symbols = ['♪', '♫', '♩'];
    for (let i = 0; i < count; i++) {
      const bx = this.birdcageSprite.x + Phaser.Math.Between(-16, 18);
      const by = this.birdcageSprite.y - Phaser.Math.Between(68, 92);
      const note = this.add
        .text(bx, by, symbols[Phaser.Math.Between(0, symbols.length - 1)], {
          fontFamily: 'Georgia, serif',
          fontSize: `${Phaser.Math.Between(15, 19)}px`,
          color: i % 2 === 0 ? '#ffe79c' : '#cde9ff',
          stroke: '#2c190d',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(4350)
        .setAlpha(0.92);
      this.tweens.add({
        targets: note,
        x: bx + Phaser.Math.Between(-14, 18),
        y: by - Phaser.Math.Between(28, 46),
        alpha: 0,
        duration: Phaser.Math.Between(1100, 1450),
        delay: i * 130,
        ease: 'Sine.easeOut',
        onComplete: () => note.destroy(),
      });
    }
  }

  private openLibraryBirdDialogue(): void {
    audioManager.playSfx('bird_melody');
    this.spawnBirdNotes(4);

    const responses: string[] = [
      'Quill hops briskly across his oak perch, tilts his bright dark eyes toward your party, and bursts into a sparkling cascade of sweet library trills!\n\nArchivist Maren smiles from behind her ledger: "That\'s Quill\'s favorite tune—he always sings his brightest when travelers bring fresh moorland air through the door."',
      'With a happy flutter of russet-and-slate wings, Quill puffs out his golden breast and whistles a lively little arpeggio that echoes gently down the quiet bookstacks.\n\nPath chuckles softly: "I think Quill\'s trying to teach us the chorus, Cutlass."',
      'Quill hops twice to the left, bobs his head in polite greeting, and trills a cheerful three-part melody before pecking contentedly at a stray oat seed on his perch.',
      'A bright, flute-like birdsong ripples through the candlelit hall as Quill flutters cheerfully in place, clearly delighted to have an audience between chapters.',
    ];

    const body = responses[this.birdResponseIdx % responses.length];
    this.birdResponseIdx += 1;

    gameEvents.emit('ui:show-dialogue', {
      speaker: "Quill • Archivist Maren's Songbird",
      portrait: 'library_bird',
      speakerTone: 'path',
      body,
      actions: [
        {
          label: 'Whistle Back to Quill ♪',
          primary: true,
          onClick: () => this.openLibraryBirdDialogue(),
        },
        {
          label: 'Step Back Quietly',
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openInnPatronDialogue(): void {
    audioManager.playSfx('click');
    const body = gameStore.isLlewPartyActive()
      ? gameStore.crimsonDuskActive
        ? 'Off-duty Scout Corin nurses a mug of spiced ale near the fire, nodding respectfully to the three brothers as wind rattles the shutters.\n\n"Smart move stepping inside, sirs. When Crimson Dusk rolls across the hills, even ordinary moorland ghouls turn feral—keep your blades dry by Bram\'s hearth until the red mist lifts."'
        : 'Scout Corin leans back on his tavern bench, raising his mug with a wry, seasoned nod toward the three brothers.\n\n"Well now—three well-heeled blades riding in off the high road. Mind the moorland fog past Milepost III, lads; the stones up north have been humming strangely since last full moon, and even seasoned road scouts don\'t linger out there past sundown."'
      : gameStore.crimsonDuskActive
        ? 'Off-duty Scout Corin nurses a mug of spiced ale near the fire, glancing warily at the shuttered windows.\n\n"Smart move ducking inside, kids. When Crimson Dusk rolls across the hills, even ordinary ghouls turn feral—and things with antlers and rusted scythes prowl the high road. Stay by Bram\'s hearth until dawn."'
        : gameStore.quest.sullivanJoined
          ? 'Scout Corin raises his tankard toward Brent, Path, and Sullivan with a weathered grin.\n\n"Heard you three drove back the Llew brothers\' nonsense up north. Good on you—folk in Briarhollow sleep easier knowing honest Hunters are walking the stones."'
          : 'Scout Corin leans back on his tavern bench, tapping a map of the northern highway.\n\n"Back in Briarhollow, Brent and Path? Always glad to see familiar faces out of the mist! Keep your wards bright past the village square—those Llew brothers have been strutting up and down the road all week, and the fog north of Milepost III has been humming strangely since last full moon."';

    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Scout Corin • Tavern Regular',
      portrait: 'gareth',
      speakerTone: 'neutral',
      body,
      actions: [
        {
          label: '"Thanks for the tip, Corin."',
          primary: true,
          onClick: () => {
            audioManager.playSfx('click');
            gameEvents.emit('ui:close-dialogue');
          },
        },
      ],
    } as DialoguePayload);
  }

  private openLibraryShelfReader(side: 'west' | 'east'): void {
    audioManager.playSfx('click');
    const shelfBooks: Array<{ id: string; group: string; title: string; meta: string; body: string }> = [
      {
        id: 'shelf_moorland_herbs',
        group: 'West Shelves • Ancient Herbs & Folklore',
        title: 'A Field Compendium of Moorland Herbs',
        meta: 'Pressed Botanical Folio • Illustrated in Sage Ink',
        body:
          'Path opens the herb-scented volume, smoothing a pressed silver leaf flat against the margin.\n\n' +
          '"Moonleaf must be gathered before the morning fog lifts, when dew still beads along its pale veins—steeped with oatbread or broth, a single sprig steadies bruised ribs and calms a racing pulse. Lantern Mushrooms, found beneath damp oaks and mossy stones, owe their amber glow to tiny forest sparks; dried and powdered, they restore weary focus far better than strong ale. Wild Briarberries turn sweetest only after the first chill wind sweeps off the northern ridges."',
      },
      {
        id: 'shelf_shepherd_folklore',
        group: 'West Shelves • Ancient Herbs & Folklore',
        title: 'Fireside Tales of the Highland Shepherds',
        meta: 'Stitched Wool-Bound Chapbook • Village Folklore',
        body:
          'Path turns the well-thumbed pages with a fond smile, recognizing stories told around childhood hearths.\n\n' +
          '"Old highland flock-keepers tie a tin bell to the boldest ewe and chalk a pale crescent on every pasture gatepost before autumn fogs settle. They swear that when sheep fall silent all at once and turn their noses north, a silver-winged wolf is gliding high above the ridge—driving stray hollows back into the bracken before they can trouble the flock."',
      },
      {
        id: 'shelf_cobble_charter',
        group: 'West Shelves • Ancient Herbs & Folklore',
        title: 'The Cobblestone Charter & Old Bridges',
        meta: 'Stonemason Ledger • Roadcraft & Masonry',
        body:
          'Path traces an ink sketch of an arched river crossing.\n\n' +
          '"When the valley hamlets first paved the highway across the boggy downs, master masons mixed crushed river-quartz into the bridge mortar and set hearth-blessed flagstones along the road edges. Even without a spellcaster\'s touch, restless spirits dislike crossing dry, well-trodden cobbles—which is why seasoned peddlers tell young travelers: keep your boots on the stones whenever mist thickens."',
      },
      {
        id: 'shelf_realm_annals',
        group: 'East Shelves • Realm History & Road Legends',
        title: 'Annals of the Three Shires & Northern Reach',
        meta: 'Gilded Vellum Chronicle • Realm History',
        body:
          'Path flips carefully past faded wax seals and old harvest tallies.\n\n' +
          '"Two hundred winters ago, the southern mills, western barrows, and the star-loving lords of House Stellmere at the northern ridge-manor swore the Lantern Compact—agreeing to share grain in hard winters, maintain the waystones between hamlets, and shelter any traveler caught outdoors after dusk. House Stellmere was famed across Teyrnas for their brass celestial globes, open winter hearths, and devotion to the highland constellations—until the tragic night their manor fell silent. Though later lords quarreled over tolls and borders, the village inns still keep an extra kettle hanging over the coals in honor of that first oath."' +
          (gameStore.quest.sullivanJoined
            ? (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return firstStellmere
                  ? '\n\nBeside Path\'s shoulder, Sullivan goes quiet in startled wonder as the name leaves Path\'s lips: "...House Stellmere. It has been so long since anyone spoke that name aloud that I almost thought the chronicle belonged to someone else."'
                  : '\n\nBeside Path\'s shoulder, Sullivan\'s expression softens into a quiet, fond half-smile: "My parents took that oath to heart. There was never a winter night when our hearth went cold for a traveler."';
              })()
            : ''),
      },
      {
        id: 'shelf_lantern_keepers',
        group: 'East Shelves • Realm History & Road Legends',
        title: 'Ballads of the Old Lantern-Keepers',
        meta: 'Cedar-Bound Songbook • Old Road Legends',
        body:
          'Path reads a stanza quietly beneath his breath.\n\n' +
          '"Before crimson coats or silver blades walked the highway, solitary oil-trimmers marched from milepost to milepost carrying hooded brass lamps and iron staves. Legend holds that one keeper walked the misty bends for fifty winters without losing a single pilgrim—and that whenever a lost traveler hears a faint brass bell through the fog, it is his lantern guiding them back toward the cobbles."',
      },
      {
        id: 'shelf_crimson_almanac',
        group: 'East Shelves • Realm History & Road Legends',
        title: 'Weather-Signs & Crimson Skies',
        meta: 'Astronomer\'s Almanac • Moorland Phenomena',
        body:
          'Path frowns thoughtfully over a watercolor chart of scarlet clouds signed with a faded crescent-and-three-stars stamp.\n\n' +
          '"The earliest sky-charts in Briarhollow were gifted by the astronomers of House Stellmere, whose northern manor housed brass orreries and winter star-ledgers. Their notes warn that at rare intervals, the silver fog turns deep rose-crimson as the wind shifts off the northern stones. During such hours, ordinary ghouls and wolves grow bolder and fiercer, while villages bolt their shutters until pale mist returns. Travelers caught far from town are advised to shelter in a sturdy road tent, beside a merchant\'s warded camp, or by a warm hearth until morning."',
      },
    ];

    gameEvents.emit('ui:open-library', {
      subtitle:
        side === 'west'
          ? 'Path browses the West Shelves • Ancient Herbs & Regional Folklore'
          : 'Path browses the East Shelves • Realm History & Old Road Legends',
      initialBookId: side === 'west' ? 'shelf_moorland_herbs' : 'shelf_realm_annals',
      books: shelfBooks,
    });
  }

  private openLibraryArchiveMenu(bookId?: string, feedback?: string): void {
    audioManager.playSfx('click');
    const loreBooks: Record<string, { title: string; body: string }> = {
      veiled_remnants: {
        title: 'On the Veiled Remnants of the Mist',
        body:
          'From the Briarhollow Archives — Bound in Indigo Linen:\n\n' +
          '"Long before Road Warden warrants turned fearful, the folk of Teyrnas knew the Veiled Remnants as quiet twilight custodians. Unlike true wraiths, they do not devour souls; they sip only stray surface echoes of grief or joy to endure the long centuries. Yet if a Remnant succumbs to madness, it can sever whole memories—leaving behind hollow wanderers."',
      },
      hunters_history: {
        title: 'Chronicle of the Crimson Ward Hunters',
        body:
          'From the Briarhollow Archives — Sealed in Red Wax:\n\n' +
          '"Founded to escort pilgrims between Crossroads Shrine and the Northern Standing Stones, the first Hunters carried both silver steel and lantern-chalk wards. Their oldest oath was simple: stand between the mist and the hearth, and never let fear of magic blind you to mercy."',
      },
      the_unreturned: {
        title: 'The Chosen Company of Four',
        body:
          'From the Briarhollow Archives — Pages Scorched at the Edges:\n\n' +
          '"Decades ago, four travelers marched beyond the northern fog to seal a rising darkness. None returned to claim a hero\'s feast—though shepherds swear a bundled peddler with four tin mugs still lights the side roads with a brass lantern that never goes out."',
      },
      standing_stones: {
        title: 'Teyrnas & the Standing Stones',
        body:
          'From the Briarhollow Archives — Moss-Stained Folio:\n\n' +
          '"The rune-carved standing stones across Teyrnas\'s open fields are anchors holding back rifts of forgotten memory. Whenever the stones hum beneath a full moon, travelers are advised to light a campfire, share warm food, and keep their wits close."',
      },
      wynthorn_guardian: {
        title: 'Hymns of Wyndham, the Silver-Winged Wolf',
        body:
          'From the Briarhollow Archives — Bound in Pale Silver Linen, Embossed with a Winged-Wolf Crest:\n\n' +
          '"Long before noble charters or guild wards were written, farmers, millers, and winter shepherds prayed to Wyndham—the majestic silvery winged wolf said to glide above the misty ridges of Teyrnas. Common folk carve his feathered silhouette onto lintels and tie silver ribbons at his village shrine in Briarhollow Square, trusting that whenever fog swallows the road, Wyndham\'s silent wings keep the dark from the hearth."',
      },
      house_stellmere: {
        title: 'Star-Charts of Fallen House Stellmere',
        body:
          'From the Briarhollow Archives — Bound in Midnight Indigo Vellum, Stamped with a Silver Crescent & Three Stars:\n\n' +
          '"For generations, House Stellmere governed the northern reach from their high ridge manor north of Briarhollow. Unlike southern courts obsessed with toll-gold and lineage feuds, the Stellmeres were beloved astronomers and winter stewards—famed for their brass celestial globes, their courtyard statuary of Wyndham, and their open hearths for travelers and quiet magic-folk alike.\n\n' +
          'Their motto—\'May Starlight Keep This House\'—was carved above their iron gates. Yet on an autumn night decades past, unmarked riders broke their gates and left the manor silent. No heir was ever seen in the shire again, and the name Stellmere faded slowly into highland legend."' +
          (gameStore.quest.sullivanJoined
            ? (() => {
                const firstStellmere = !gameStore.seenStoryBeats.has('sullivan_heard_stellmere');
                if (firstStellmere) gameStore.seenStoryBeats.add('sullivan_heard_stellmere');
                return firstStellmere
                  ? '\n\nAs Path softly reads the name "House Stellmere" aloud from the vellum, Sullivan\'s eyes widen in genuine, unguarded surprise—his hand pausing over the indigo binding: "...Stellmere. Forgive me, Path—I have not heard that name spoken in so many years I had almost forgotten it was mine. To know Briarhollow\'s library still remembers my parents\' kindness... means more than I can say."'
                  : '\n\nSullivan\'s gloved hand rests gently on the indigo binding, his voice quiet and steady: "To know Briarhollow\'s library still remembers my parents\' kindness... means more than I can say, Path."';
              })()
            : ''),
      },
    };

    const openMarenArchiveModal = (initialId?: string) => {
      const books: Array<{ id: string; group: string; title: string; meta: string; body: string }> = [
        {
          id: 'wynthorn_guardian',
          group: "Archivist Maren's Curated Chronicles",
          title: 'Hymns of Wyndham, the Silver-Winged Wolf',
          meta: 'Pale Silver Linen • Winged-Wolf Crest',
          body: loreBooks.wynthorn_guardian.body,
        },
        {
          id: 'house_stellmere',
          group: "Archivist Maren's Curated Chronicles",
          title: 'Star-Charts of Fallen House Stellmere',
          meta: 'Indigo Vellum • Crescent & Three Stars',
          body: loreBooks.house_stellmere.body,
        },
        {
          id: 'veiled_remnants',
          group: "Archivist Maren's Curated Chronicles",
          title: 'On the Veiled Remnants of the Mist',
          meta: 'Indigo Linen • Twilight Custodians',
          body: loreBooks.veiled_remnants.body,
        },
        {
          id: 'hunters_history',
          group: "Archivist Maren's Curated Chronicles",
          title: 'Chronicle of the Crimson Ward Hunters',
          meta: 'Sealed in Red Wax • Order Oaths',
          body: loreBooks.hunters_history.body,
        },
        {
          id: 'the_unreturned',
          group: "Archivist Maren's Curated Chronicles",
          title: 'The Chosen Company of Four',
          meta: 'Scorched Pages • Northern Folk Lore',
          body: loreBooks.the_unreturned.body,
        },
        {
          id: 'standing_stones',
          group: "Archivist Maren's Curated Chronicles",
          title: 'Teyrnas & the Standing Stones',
          meta: 'Moss-Stained Folio • Valley Rifts',
          body: loreBooks.standing_stones.body,
        },
      ];
      for (const lb of LOST_BOOKS) {
        if (gameStore.returnedBooks.has(lb.id)) {
          books.push({
            id: lb.id,
            group: 'Recovered Lost Volumes',
            title: lb.title,
            meta: `${lb.region} • Shelved by Party`,
            body: lb.body,
          });
        }
      }
      gameEvents.emit('ui:open-library', {
        subtitle: `Path reads Maren's Archive Chronicles • ${gameStore.returnedBooks.size}/${LOST_BOOKS.length} Lost Volumes Shelved`,
        initialBookId: initialId ?? 'wynthorn_guardian',
        books,
      });
    };

    if (bookId && loreBooks[bookId]) {
      openMarenArchiveModal(bookId);
      return;
    }

    const foundLost = LOST_BOOKS.find(
      (b) => gameStore.foundBooks.has(b.id) && !gameStore.returnedBooks.has(b.id)
    );
    const actions: DialoguePayload['actions'] = [];

    if (
      !feedback &&
      !gameStore.quest.easternGateUnlocked &&
      gameStore.isLlewBrothersQuestComplete() &&
      (gameStore.quest.deepInvestigationStage ?? 0) === 4
    ) {
      gameStore.quest.deepInvestigationStage = 5;
      gameStore.emitHudUpdate();
      void gameStore.saveNow();

      gameEvents.emit('ui:show-dialogue', {
        speaker: 'Archivist Maren • Briarhollow Library',
        portrait: 'maren',
        speakerTone: 'path',
        body:
          'Archivist Maren sets down her quill and listens thoughtfully as Brent and Path explain Elder Halvard\'s concern about the weeping spirit in the nearby hills.\n\n' +
          '"Ah—you\'re welcome to browse all you like! There are plenty of old legends, parish ledgers, and regional chronicles to read around the library shelves, and every one of them paints a piece of these hills\' history.\n\n' +
          'However, ink only keeps what folk dared to write down. If you want the older whispers—the ones that never made it onto vellum—go speak with the old peddler, Nick, out by his wagon on the East Overlook road. He\'s been trading along these lanes for decades and knows many stories that can\'t be found in any book."\n\n' +
          '✦ Quest Updated: Deep Investigation — Speak with Nick at his Merchant Wagon (highlighted on your World Map).',
        actions: [
          {
            label: 'We\'ll go talk to Nick.',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
          {
            label: 'Browse the Library Archives First',
            onClick: () => {
              audioManager.playSfx('click');
              openMarenArchiveModal();
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (gameStore.quest.morwenCurseQuestStage === 2) {
      actions.push({
        label: '★ Ask About the Ghostly Curse Binding Morwen (Quest Step 2/3)',
        primary: true,
        onClick: () => {
          audioManager.playSfx('levelup');
          gameStore.quest.morwenCurseQuestStage = 3;
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Archivist Maren • Liturgy of the Unbound Lantern',
            portrait: 'maren',
            speakerTone: 'sullivan',
            body:
              'Archivist Maren listens intently as Sullivan describes the ghostly tether on Whispering Ridge, then hurries to a locked cedar cabinet and withdraws a ribbon-tied vellum scroll.\n\n' +
              '"I knew I had seen that sigil before! It is a Lantern-Bind—an old warding curse meant to trap stray spirits during the first rift. This scroll holds the Liturgy of the Unbound Lantern: with Brent\'s silver Hunter Ward, Path\'s healing light, and Sullivan\'s resonance, you can sever the ghostly tether safely—anchoring Morwen back into the waking world rather than banishing her!"\n\n' +
              'Sullivan\'s eyes shine with quiet awe: "We have what we need! Return to the Whispering Ridge Lantern north of Briarhollow Village to break the first binding seal and begin Morwen\'s liberation!" (Quest Updated: Step 3 of 3)',
            actions: [
              {
                label: 'Take the Unbinding Scroll',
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

    if (foundLost) {
      actions.push({
        label: `Shelve "${foundLost.title}" (+${foundLost.coinReward} Coin, +${foundLost.xpReward} XP)`,
        primary: true,
        onClick: () => {
          const res = gameStore.returnLostBook(foundLost.id);
          audioManager.playSfx('levelup');
          this.openLibraryArchiveMenu(
            undefined,
            res ? `Shelved "${res.title}" in Briarhollow Library! (+${res.coin} Coin, +${res.xp} XP)` : undefined
          );
        },
      });
    }

    actions.push(
      {
        label: "Browse Maren's Archive Chronicles",
        primary: actions.length === 0,
        onClick: () => {
          audioManager.playSfx('click');
          openMarenArchiveModal();
        },
      },
      {
        label: 'Step Away from Desk',
        onClick: () => {
          audioManager.playSfx('click');
          gameEvents.emit('ui:close-dialogue');
        },
      }
    );

    const recoveredCount = gameStore.returnedBooks.size;
    const isLlewLib = gameStore.isLlewPartyActive();
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Archivist Maren • Briarhollow Library',
      portrait: 'maren',
      speakerTone: 'path',
      body:
        (feedback ? `${feedback}\n\n` : '') +
        (isLlewLib
          ? '"Welcome inside our quiet hall, my lords! Please feel free to browse my curated chronicles here at the desk, explore the west and east shelves for herbals and folklore, or return any lost Teyrnas volumes you young lords recover along the road."\n\n'
          : '"Welcome inside our quiet hall, Brent and Path! Feel free to browse my curated chronicles here at the desk, explore the west and east shelves for herbals and folklore, or return any lost Teyrnas volumes you recover on the road."\n\n') +
        `Recovered Lost Volumes Shelved: ${recoveredCount}/${LOST_BOOKS.length}`,
      actions,
    } as DialoguePayload);
  }

  private exitToOverworld(): void {
    if (this.exiting) return;
    this.exiting = true;
    audioManager.playSfx('click');
    gameEvents.emit('ui:close-dialogue');
    gameEvents.emit('ui:exterior-loading-start');
    if (this.returnScene === 'SouthernCoastScene' || this.interiorId === 'salted_anchor') {
      gameStore.southCoastPos = { x: this.returnPos.x, y: this.returnPos.y };
      this.cameras.main.fadeOut(220, 18, 14, 10);
      this.time.delayedCall(230, () => {
        this.scene.start('SouthernCoastScene', {
          spawnPos: { x: this.returnPos.x, y: this.returnPos.y },
          facing: 'down',
          encounterCooldown: 1.2,
        });
      });
      return;
    }
    gameStore.playerPos = { x: this.returnPos.x, y: this.returnPos.y };
    this.cameras.main.fadeOut(220, 18, 14, 10);
    this.time.delayedCall(230, () => {
      this.scene.start('OverworldScene', { encounterCooldown: 1.2 });
    });
  }

  private isBlocked(x: number, y: number): boolean {
    // Keep inside timber interior walls (allow southern exit doorway recess)
    const inExitDoor = Math.abs(x - ROOM_W * 0.5) < 70 && y >= 630 && y <= 695;
    if (!inExitDoor) {
      if (x < 125 || x > ROOM_W - 125 || y < 195 || y > 672) return true;
    }
    for (const b of this.blockers) {
      if (x > b.x - 16 && x < b.x + b.w + 16 && y > b.y - 10 && y < b.y + b.h + 14) {
        return true;
      }
    }
    return false;
  }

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
      const bro = gameStore.isPembertonAbsent()
        ? character === 'brent'
          ? 'orion'
          : 'hawke'
        : character === 'brent'
          ? 'pemberton'
          : character === 'path'
            ? 'orion'
            : 'hawke';
      const targetH = bro === 'orion' ? 148 : bro === 'pemberton' ? 142 : 122;
      const applyBroScale = (key: string) => {
        const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
        sprite.setOrigin(0.5, 1).setScale(getLlewScaleForHeight(key, targetH, fh));
      };
      sprite.setAngle(0);
      sprite.clearTint();
      if (sprite.anims) sprite.anims.timeScale = 1.0;
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'left');
        if (moving) {
          const animKey = isSprinting ? `${bro}-unarmed-run` : `${bro}-unarmed-walk`;
          const fallback = `${bro}-walk`;
          const useAnim = this.anims.exists(animKey) ? animKey : this.anims.exists(fallback) ? fallback : null;
          if (useAnim) {
            if (useAnim === 'hawke-unarmed-run') sprite.setFlipX(facing === 'right');
            if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== useAnim) sprite.play(useAnim);
            applyBroScale(useAnim);
            return;
          }
        }
        if (sprite.anims.isPlaying) sprite.anims.stop();
        const idleKey = this.textures.exists(`${bro}_unarmed`) ? `${bro}_unarmed` : bro;
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        if (idleKey === 'hawke_unarmed' || idleKey === 'hawke') sprite.setFlipX(facing === 'right');
        applyBroScale(idleKey);
        return;
      }
      sprite.setFlipX(false);
      if (moving) {
        const verb = isSprinting ? 'run' : 'walk';
        const animKey = facing === 'up' ? `${bro}-unarmed-${verb}-up` : `${bro}-unarmed-${verb}-down`;
        const fallback = facing === 'up' ? `${bro}-walk-up` : `${bro}-walk-down`;
        const useAnim = this.anims.exists(animKey) ? animKey : this.anims.exists(fallback) ? fallback : null;
        if (useAnim) {
          if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== useAnim) sprite.play(useAnim);
          applyBroScale(useAnim);
          return;
        }
      }
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const idleKey = facing === 'up' ? `${bro}_unarmed_back` : `${bro}_unarmed_front`;
      const resolved = this.textures.exists(idleKey) ? idleKey : bro;
      if (sprite.texture.key !== resolved) sprite.setTexture(resolved);
      applyBroScale(resolved);
      return;
    }

    if (character === 'brent') {
      const baseScale = 0.42;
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
      const baseScale = 0.43;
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

    // Third party member: Nick when active (never Sullivan when Nick is in party)
    if (gameStore.isNickActiveInParty()) {
      const nickTargetHeight = 128;
      sprite.setOrigin(0.5, 1);
      sprite.setAngle(0);
      sprite.clearTint();
      if (sprite.anims) sprite.anims.timeScale = 1.0;
      if (facing === 'left' || facing === 'right') {
        sprite.setFlipX(facing === 'left');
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
          facing === 'up'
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
        const idleKey = facing === 'up' && this.textures.exists('nick_back') ? 'nick_back' : 'npc_nick_revealed';
        if (sprite.texture.key !== idleKey) sprite.setTexture(idleKey);
        sprite.setScale(getNickScaleForHeight(idleKey, nickTargetHeight));
      }
      return;
    }

    // Sullivan
    const baseScale = 0.28;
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

  public update(_time: number, delta: number): void {
    if (gameStore.isReloadingSave) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // Warm flickering hearth & candlelight glows
    for (const g of this.glows) {
      g.sprite.setAlpha(g.baseAlpha + Math.sin(this.elapsed * 3.4 + g.phase) * 0.07);
    }

    // Gentle idle strumming/swaying animation for Minstrel Justin on the Inn stage
    if (this.bardSprite) {
      const bardActive = audioManager.isBardSongPlaying();
      const strumSpeed = bardActive ? 2.1 : 1.0;
      const sway = Math.sin(this.elapsed * 2.4 * strumSpeed);
      const strum = Math.sin(this.elapsed * 6.8 * strumSpeed);
      this.bardSprite.setScale(
        this.bardBaseScale * (1 + strum * (bardActive ? 0.026 : 0.014)),
        this.bardBaseScale * (1 - strum * (bardActive ? 0.026 : 0.014))
      );
      this.bardSprite.setAngle(sway * (bardActive ? 4.2 : 1.8));
      this.bardNoteTimer += dt;
      if (this.bardNoteTimer >= (bardActive ? 0.85 : 2.4)) {
        this.bardNoteTimer = 0;
        this.spawnBardNotes(bardActive ? 2 : 1);
      }
    }

    // Gentle sleeping breathing + occasional ear-twitch animation for Mouser by the Inn hearth
    if (this.mouserSprite && this.mouserSprite.active) {
      const breath = Math.sin(this.elapsed * 1.85);
      let sx = this.mouserBaseScale * (1 + breath * 0.032);
      let sy = this.mouserBaseScale * (1 - breath * 0.026);
      let angle = breath * 0.8;

      if (this.mouserPetWiggleTimer > 0) {
        this.mouserPetWiggleTimer = Math.max(0, this.mouserPetWiggleTimer - dt);
        const w = Math.sin(this.elapsed * 18) * (this.mouserPetWiggleTimer / 0.85);
        sx *= 1 + Math.abs(w) * 0.05;
        sy *= 1 - Math.abs(w) * 0.03;
        angle += w * 4.5;
      } else {
        this.mouserEarTwitchTimer -= dt;
        if (this.mouserEarTwitchTimer <= 0 && this.mouserEarTwitchElapsed < 0) {
          this.mouserEarTwitchElapsed = 0;
          this.mouserEarTwitchTimer = Phaser.Math.FloatBetween(3.6, 6.4);
        }
        if (this.mouserEarTwitchElapsed >= 0) {
          this.mouserEarTwitchElapsed += dt;
          if (this.mouserEarTwitchElapsed >= 0.34) {
            this.mouserEarTwitchElapsed = -1;
          } else {
            const twitch = Math.sin((this.mouserEarTwitchElapsed / 0.34) * Math.PI * 3);
            angle += twitch * 3.8;
            sy *= 1 + Math.abs(twitch) * 0.028;
          }
        }
      }

      this.mouserSprite.setScale(sx, sy);
      this.mouserSprite.setAngle(angle);
      this.mouserSprite.y = this.mouserBaseY - breath * 0.9;

      if (!this.dialogueOpen) {
        this.mouserZzzTimer -= dt;
        if (this.mouserZzzTimer <= 0) {
          this.mouserZzzTimer = Phaser.Math.FloatBetween(4.2, 6.8);
          this.spawnMouserFloatingText(Math.random() < 0.5 ? 'z' : 'zz', '#f5dfb8');
        }
      }
    }

    // Subtle friendly idle sway for Stablehand Rowan inside Briarhollow Stable
    if (this.rowanSprite && this.rowanSprite.active) {
      const sway = Math.sin(this.elapsed * 2.1);
      this.rowanSprite.setScale(
        this.rowanBaseScale * (1 + sway * 0.012),
        this.rowanBaseScale * (1 - sway * 0.012)
      );
      this.rowanSprite.setAngle(sway * 1.1);
    }

    // Occasional soft ambient tweets from Archivist Maren's caged songbird inside the Library
    if (this.birdcageSprite && this.birdcageSprite.active) {
      const perchBob = Math.sin(this.elapsed * 3.1);
      this.birdcageSprite.setAngle(perchBob * 0.9);
      if (!this.dialogueOpen) {
        this.birdAmbientTweetTimer -= dt;
        if (this.birdAmbientTweetTimer <= 0) {
          this.birdAmbientTweetTimer = Phaser.Math.FloatBetween(6.5, 11.5);
          audioManager.playSfx('bird_tweet');
          this.spawnBirdNotes(1);
        }
      }
    }

    if (this.tavernCutsceneActive) {
      this.promptBanner.setVisible(false);
      return;
    }

    if (this.dialogueOpen || this.exiting) {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
      this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
      if (this.sullivanSprite) {
        this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
      }
      this.promptBanner.setVisible(false);
      return;
    }

    // Allow active Crimson Dusk countdown to continue while sheltering inside buildings
    if (gameStore.crimsonDuskActive) {
      const duskDt = Math.min(Math.max(delta / 1000, 0), 1.0);
      gameStore.tickActiveCrimsonDuskIndoors(duskDt);
    }

    // Keyboard movement (hold Shift to run)
    let vx = 0;
    let vy = 0;
    const isRunning = (Boolean(this.keys?.SHIFT?.isDown) || isGlobalShiftHeld());
    const speed = isRunning ? 345 : 225;
    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
      if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
        this.stopBrentDance();
        this.exitToOverworld();
        return;
      }
    }

    if (vx !== 0 || vy !== 0) {
      this.stopBrentDance();
      this.moveTarget = null;
      this.pendingInteract = null;
      this.moveMarker.setVisible(false);
      const len = Math.hypot(vx, vy) || 1;
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
    } else if (this.moveTarget) {
      this.stopBrentDance();
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 12) {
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
    } else if (this.brentWalkingToDance) {
      const dx = this.brentDanceTarget.x - this.player.x;
      const dy = this.brentDanceTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 14) {
        this.beginBrentDanceAtSpot();
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    const moving = Math.abs(vx) > 1 || Math.abs(vy) > 1;
    if (moving) {
      const nextX = this.player.x + vx * dt;
      const nextY = this.player.y + vy * dt;
      const prevX = this.player.x;
      const prevY = this.player.y;
      const canX = !this.isBlocked(nextX, this.player.y);
      const canY = !this.isBlocked(this.player.x, nextY);
      if (canX) this.player.x = nextX;
      if (canY) this.player.y = nextY;

      // If walking to the dance spot and a table corner blocks one axis, steer smoothly around it
      if (this.brentWalkingToDance && Math.hypot(this.player.x - prevX, this.player.y - prevY) < 0.25) {
        const steerStep = speed * dt;
        const steerY = this.player.y > 480 ? -steerStep : steerStep;
        const steerX = this.player.x < this.brentDanceTarget.x ? steerStep : -steerStep;
        if (!this.isBlocked(this.player.x, this.player.y + steerY)) {
          this.player.y += steerY;
        } else if (!this.isBlocked(this.player.x + steerX, this.player.y)) {
          this.player.x += steerX;
        } else {
          this.beginBrentDanceAtSpot();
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
        if (this.pathTrail.length > 76) this.pathTrail.shift();
      }
      if (!this.brentDancing) {
        this.applyHeroFacing(this.player, 'brent', this.playerFacing, true, isRunning);
      }
    } else if (this.brentDancing) {
      // Lively unarmed tavern jig animation in the center of the Inn floor!
      // In L Story: Pemberton crosses his arms in disgust while Orion and Hawke dance merrily in the middle of the room!
      this.brentDanceTime += dt;
      const isLlewParty = gameStore.isLlewPartyActive();
      const hop = Math.abs(Math.sin(this.brentDanceTime * 7.6));
      const sway = Math.sin(this.brentDanceTime * 3.8);
      if (isLlewParty) {
        const sideWatchX = this.brentDanceTarget.x - 134;
        if (Math.abs(this.player.x - sideWatchX) > 4) {
          this.player.x = Phaser.Math.Linear(this.player.x, sideWatchX, Math.min(1, dt * 6));
        }
        this.player.y = this.brentDanceBaseY;
        this.player.setAngle(Math.sin(this.brentDanceTime * 1.9) * 1.2);
        this.player.setFlipX(false);
        const pemTex = this.textures.exists('pemberton_arms_crossed') ? 'pemberton_arms_crossed' : 'pemberton_front';
        if (this.player.anims.isPlaying) this.player.anims.stop();
        if (this.player.texture.key !== pemTex) {
          this.player.setTexture(pemTex);
        }
        const fh = this.player.frame?.realHeight || this.player.frame?.height || 512;
        this.player.setScale(142 / Math.max(1, fh));

        // Occasional readable comments of disgust from Pemberton while watching his brothers dance
        this.eldestBrotherRemarkTimer -= dt;
        if (this.eldestBrotherRemarkTimer <= 0) {
          this.eldestBrotherRemarkTimer = Phaser.Math.FloatBetween(8.5, 11.5);
          const remarks = [
            '"Honestly... must you two make a spectacle in a common tavern?!"',
            '"Ugh. If Mother could see this display of noble decorum..."',
            '"Orion, stop flailing! Hawke, you\'re encouraging him!"',
            '"*sigh*... I am surrounded by absolute buffoons."',
          ];
          const line = remarks[Math.floor(Math.random() * remarks.length)];
          const remarkText = this.add
            .text(this.player.x, this.player.y - 146, line, {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '14px',
              color: '#ffe2e2',
              backgroundColor: 'rgba(34, 14, 18, 0.92)',
              padding: { x: 10, y: 5 },
              stroke: '#140608',
              strokeThickness: 2,
              wordWrap: { width: 260 },
              align: 'center',
            })
            .setOrigin(0.5, 1)
            .setDepth(4920);
          this.tweens.add({
            targets: remarkText,
            y: remarkText.y - 10,
            duration: 420,
            ease: 'Quad.easeOut',
          });
          this.tweens.add({
            targets: remarkText,
            y: remarkText.y - 22,
            alpha: 0,
            delay: 4600,
            duration: 950,
            ease: 'Quad.easeIn',
            onComplete: () => remarkText.destroy(),
          });
        }
      } else {
        this.player.y = this.brentDanceBaseY - hop * 16;
        this.player.setAngle(sway * 9);
        if (this.textures.exists('brent_dance')) {
          if (this.player.anims.isPlaying) this.player.anims.stop();
          if (this.player.texture.key !== 'brent_dance') {
            this.player.setTexture('brent_dance');
          }
          this.player.setFlipX(sway < 0);
        } else {
          const danceFacing = sway >= 0 ? 'right' : 'left';
          this.playerFacing = danceFacing;
          this.facingRight = sway >= 0;
          this.applyHeroFacing(this.player, 'brent', danceFacing, true, false);
        }
      }

      // Scout Corin occasionally laughs while watching the tavern dance!
      this.scoutLaughTimer -= dt;
      if (this.scoutLaughTimer <= 0) {
        this.scoutLaughTimer = Phaser.Math.FloatBetween(22.0, 32.0);
        this.triggerScoutLaugh();
      }

      // Rival brothers' reactions when present in the Inn during the dance
      if (this.eldestBrotherSprite && this.eldestBrotherSprite.active) {
        this.eldestBrotherRemarkTimer -= dt;
        if (this.eldestBrotherRemarkTimer <= 0) {
          this.eldestBrotherRemarkTimer = Phaser.Math.FloatBetween(20.0, 30.0);
          this.triggerEldestBrotherDanceRemark();
        }
      }
      if (this.middleBrotherSprite && this.middleBrotherSprite.active) {
        // Middle brother claps rhythmically to the jig beat!
        const clapBeat = Math.abs(Math.sin(this.brentDanceTime * 7.6));
        const clapPulse = Math.pow(clapBeat, 3);
        this.middleBrotherSprite.y = this.middleBrotherBaseY - clapPulse * 6.5;
        this.middleBrotherSprite.setScale(
          this.middleBrotherBaseScale * (1 - clapPulse * 0.08),
          this.middleBrotherBaseScale * (1 + clapPulse * 0.05)
        );
        this.middleBrotherSprite.setAngle(Math.sin(this.brentDanceTime * 3.8) * 3.2);

        this.middleBrotherCheerTimer -= dt;
        if (this.middleBrotherCheerTimer <= 0) {
          this.middleBrotherCheerTimer = Phaser.Math.FloatBetween(18.0, 28.0);
          this.triggerMiddleBrotherDanceCheer();
        }
      }

      this.brentDanceNoteTimer += dt;
      if (this.brentDanceNoteTimer >= 0.72) {
        this.brentDanceNoteTimer = 0;
        const noteOriginX = isLlewParty ? this.companion.x : this.player.x;
        const noteOriginY = isLlewParty ? this.companion.y : this.player.y;
        const note = this.add
          .text(
            noteOriginX + Phaser.Math.Between(-24, 24),
            noteOriginY - 86,
            Math.random() < 0.5 ? '♪' : '♫',
            {
              fontFamily: 'Georgia, serif',
              fontSize: '18px',
              color: '#ffe599',
              stroke: '#2c190d',
              strokeThickness: 3,
            }
          )
          .setOrigin(0.5)
          .setDepth(4320);
        this.tweens.add({
          targets: note,
          y: note.y - 38,
          alpha: 0,
          duration: 1100,
          ease: 'Quad.easeOut',
          onComplete: () => note.destroy(),
        });
      }
    } else {
      this.applyHeroFacing(this.player, 'brent', this.playerFacing, false, false);
    }

    this.player.setDepth(this.brentDancing ? this.brentDanceBaseY : this.player.y);
    this.playerShadow
      .setPosition(this.player.x, (this.brentDancing ? this.brentDanceBaseY : this.player.y) - 2)
      .setDepth((this.brentDancing ? this.brentDanceBaseY : this.player.y) - 1);

    // Path Dunning (or Orion in L Story): during Inn dance!
    const isLlewDance = gameStore.isLlewPartyActive();
    if (this.brentWalkingToDance || this.brentDancing) {
      const lookDx = this.player.x - this.companion.x;
      const lookDy = (this.brentDancing ? this.brentDanceBaseY : this.player.y) - this.companion.y;
      if (this.companionDanceState === 'embarrassed' && !isLlewDance) {
        this.companionFacing =
          Math.abs(lookDx) >= Math.abs(lookDy) ? (lookDx < 0 ? 'left' : 'right') : lookDy < 0 ? 'up' : 'down';
        if (this.brentDancing) {
          this.companion.setFlipX(lookDx < 0);
          this.companion.setScale(0.43 * 0.86, 0.43);
          this.companion.setAngle(Math.sin(this.elapsed * 2.8) * 1.8);
          if (this.anims.exists('path-embarrassed')) {
            if (!this.companion.anims.isPlaying || this.companion.anims.currentAnim?.key !== 'path-embarrassed') {
              this.companion.play('path-embarrassed');
            }
          } else if (this.textures.exists('path_embarrassed')) {
            if (this.companion.anims.isPlaying) this.companion.anims.stop();
            if (this.companion.texture.key !== 'path_embarrassed') {
              this.companion.setTexture('path_embarrassed');
            }
          }

          // After watching & rubbing his head for a few seconds, give in and walk over to join on the right side!
          this.companionDanceJoinTimer -= dt;
          if (this.companionDanceJoinTimer <= 0) {
            this.companionDanceState = 'walking_to_join';
            this.companion.setAngle(0);
            const caveIn = this.add
              .text(this.companion.x, this.companion.y - 108, '"Heh... alright, alright!"', {
                fontFamily: 'MedievalSharp, Georgia, serif',
                fontSize: '14px',
                color: '#d8f4d4',
                backgroundColor: 'rgba(28, 20, 14, 0.88)',
                padding: { x: 8, y: 3 },
                stroke: '#120a06',
                strokeThickness: 2,
              })
              .setOrigin(0.5, 0.5)
              .setDepth(4905);
            this.tweens.add({
              targets: caveIn,
              y: caveIn.y - 12,
              duration: 400,
              ease: 'Quad.easeOut',
            });
            this.tweens.add({
              targets: caveIn,
              y: caveIn.y - 26,
              alpha: 0,
              delay: 3200,
              duration: 950,
              ease: 'Quad.easeIn',
              onComplete: () => caveIn.destroy(),
            });
          }
        } else {
          // While hero walks to center, companion stays put and turns to watch
          this.applyHeroFacing(this.companion, 'path', this.companionFacing, false, false);
        }
        this.companion.setDepth(this.companion.y);
        this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
      } else if (this.companionDanceState === 'walking_to_join' || (isLlewDance && this.companionDanceState === 'embarrassed')) {
        const joinX = isLlewDance ? this.brentDanceTarget.x - 46 : this.player.x + 96;
        const joinY = (this.brentDancing ? this.brentDanceBaseY : this.brentDanceTarget.y) + 4;
        const jdx = joinX - this.companion.x;
        const jdy = joinY - this.companion.y;
        const jdist = Math.hypot(jdx, jdy);
        if (jdist <= 14) {
          this.companion.setPosition(joinX, joinY);
          this.companionDanceBaseY = joinY;
          this.companionDanceState = 'dancing';
          this.companion.anims.stop();
          const danceKey = isLlewDance ? 'orion_dance' : 'path_dance';
          if (this.textures.exists(danceKey)) {
            this.companion.setTexture(danceKey);
          }
        } else {
          const step = Math.min(jdist, 210 * dt);
          const nx = this.companion.x + (jdx / jdist) * step;
          const ny = this.companion.y + (jdy / jdist) * step;
          if (!this.isBlocked(nx, this.companion.y)) this.companion.x = nx;
          if (!this.isBlocked(this.companion.x, ny)) this.companion.y = ny;
          this.companionFacing =
            Math.abs(jdx) >= Math.abs(jdy) ? (jdx < 0 ? 'left' : 'right') : jdy < 0 ? 'up' : 'down';
          this.applyHeroFacing(this.companion, 'path', this.companionFacing, true, false);
        }
        this.companion.setDepth(this.companion.y);
        this.companionShadow.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
      } else if (this.companionDanceState === 'dancing') {
        // Synchronized jig in the center of the tavern floor!
        const hop = Math.abs(Math.sin(this.brentDanceTime * 7.6));
        const sway = Math.sin(this.brentDanceTime * 3.8);
        this.companion.y = this.companionDanceBaseY - hop * 18;
        this.companion.setAngle(sway * 9.5);
        if (isLlewDance) {
          if (this.textures.exists('orion_dance')) {
            if (this.companion.anims.isPlaying) this.companion.anims.stop();
            if (this.companion.texture.key !== 'orion_dance') {
              this.companion.setTexture('orion_dance');
            }
            const fh = this.companion.frame?.realHeight || this.companion.frame?.height || 512;
            const s = 136 / Math.max(1, fh);
            this.companion.setScale(s, s);
            this.companion.setFlipX(sway < 0);
          }
        } else {
          this.companion.setScale(0.34 * 0.86, 0.34);
          if (this.textures.exists('path_dance')) {
            if (this.companion.anims.isPlaying) this.companion.anims.stop();
            if (this.companion.texture.key !== 'path_dance') {
              this.companion.setTexture('path_dance');
            }
            this.companion.setFlipX(sway < 0);
          }
        }
        this.companion.setDepth(this.companionDanceBaseY);
        this.companionShadow
          .setPosition(this.companion.x, this.companionDanceBaseY - 2)
          .setDepth(this.companionDanceBaseY - 1);
      }
    } else {
      // Path Dunning follows Brent smoothly indoors
      const compTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 7)] ?? {
        x: this.player.x - (this.facingRight ? 54 : -54),
        y: this.player.y + 18,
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
    }
    this.mStoryFollowers?.update(
      dt,
      this.pathTrail,
      { x: this.companion.x, y: this.companion.y },
      this.playerFacing,
      isRunning,
      false
    );

    // Sullivan (or Hawke in L Story): in B Story shakes head; in L Story dances merrily beside Orion in the center of the room!
    if (this.sullivanSprite && this.sullivanShadow) {
      if (this.brentWalkingToDance || this.brentDancing) {
        if (this.brentDancing) {
          const watchX = isLlewDance ? this.brentDanceTarget.x + 58 : this.player.x - 96;
          const watchY = this.brentDanceBaseY + 6;
          if (this.sullivanDanceState === 'walking_to_watch') {
            const sdx = watchX - this.sullivanSprite.x;
            const sdy = watchY - this.sullivanSprite.y;
            const sdist = Math.hypot(sdx, sdy);
            if (sdist <= 14) {
              this.sullivanSprite.setPosition(watchX, watchY);
              this.sullivanDanceState = 'headshaking';
            } else {
              const step = Math.min(sdist, 210 * dt);
              const nx = this.sullivanSprite.x + (sdx / sdist) * step;
              const ny = this.sullivanSprite.y + (sdy / sdist) * step;
              if (!this.isBlocked(nx, this.sullivanSprite.y)) this.sullivanSprite.x = nx;
              if (!this.isBlocked(this.sullivanSprite.x, ny)) this.sullivanSprite.y = ny;
              this.sullivanFacing =
                Math.abs(sdx) >= Math.abs(sdy) ? (sdx < 0 ? 'left' : 'right') : sdy < 0 ? 'up' : 'down';
              this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, true, false);
            }
          }
          if (this.sullivanDanceState === 'headshaking') {
            if (isLlewDance) {
              const hop = Math.abs(Math.sin(this.brentDanceTime * 7.6 + 0.55));
              const sway = Math.sin(this.brentDanceTime * 3.8 + 0.55);
              this.sullivanSprite.y = watchY - hop * 16;
              this.sullivanSprite.setAngle(sway * 9);
              if (this.textures.exists('hawke_dance')) {
                if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
                if (this.sullivanSprite.texture.key !== 'hawke_dance') {
                  this.sullivanSprite.setTexture('hawke_dance');
                }
                const fh = this.sullivanSprite.frame?.realHeight || this.sullivanSprite.frame?.height || 512;
                const s = 108 / Math.max(1, fh);
                this.sullivanSprite.setScale(s, s);
                this.sullivanSprite.setFlipX(sway < 0);
              }
            } else if (!gameStore.isSullivanForcedVeiled()) {
              // Front-facing hands-on-hips headshake animation matched to Sullivan's 0.28 indoor baseScale
              this.sullivanSprite.setFlipX(false);
              this.sullivanSprite.setScale(0.288);
              this.sullivanSprite.setAngle(0);
              if (this.anims.exists('sullivan-headshake')) {
                if (
                  !this.sullivanSprite.anims.isPlaying ||
                  this.sullivanSprite.anims.currentAnim?.key !== 'sullivan-headshake'
                ) {
                  this.sullivanSprite.play('sullivan-headshake');
                }
              } else if (this.textures.exists('sullivan_headshake')) {
                if (this.sullivanSprite.anims.isPlaying) this.sullivanSprite.anims.stop();
                if (this.sullivanSprite.texture.key !== 'sullivan_headshake') {
                  this.sullivanSprite.setTexture('sullivan_headshake');
                }
              }
            } else {
              this.sullivanFacing = 'right';
              this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
            }
          }
        } else {
          // While hero walks to the dance floor, third slot turns to watch
          const sLookDx = this.player.x - this.sullivanSprite.x;
          const sLookDy = this.player.y - this.sullivanSprite.y;
          this.sullivanFacing =
            Math.abs(sLookDx) >= Math.abs(sLookDy) ? (sLookDx < 0 ? 'left' : 'right') : sLookDy < 0 ? 'up' : 'down';
          this.applyHeroFacing(this.sullivanSprite, 'sullivan', this.sullivanFacing, false, false);
        }
        this.sullivanSprite.setDepth(this.sullivanSprite.y);
        this.sullivanShadow
          .setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2)
          .setDepth(this.sullivanSprite.y - 1);
      } else {
        const sulTarget = this.pathTrail[Math.max(0, this.pathTrail.length - 20)] ?? {
          x: this.companion.x + 82,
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
        this.sullivanShadow.setPosition(this.sullivanSprite.x, this.sullivanSprite.y - 2).setDepth(this.sullivanSprite.y - 1);
      }
    }

    // Auto-exit if player walks straight onto the south exit mat
    const exitX = this.interiorId === 'salted_anchor' ? 588 : ROOM_W * 0.5;
    const exitHalfW = this.interiorId === 'salted_anchor' ? 66 : 52;
    const exitMinY = this.interiorId === 'salted_anchor' ? 616 : 654;
    if (this.elapsed > 0.45 && Math.abs(this.player.x - exitX) < exitHalfW && this.player.y > exitMinY) {
      this.exitToOverworld();
      return;
    }

    // Nearest interactive prompt & E/Space trigger
    let nearest: InteriorInteractive | null = null;
    let bestD = Infinity;
    for (const pt of this.interactives) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, pt.x, pt.y);
      if (d <= pt.radius && d < bestD) {
        bestD = d;
        nearest = pt;
      }
    }

    if (nearest) {
      if (this.interiorId === 'abandoned_farmhouse') {
        const pulse = 1 + 0.12 * Math.sin(this.elapsed * 5.2);
        this.interactHighlightRing
          .setPosition(nearest.x, nearest.y - 6)
          .setScale(pulse, pulse * 0.56)
          .setVisible(true);
        this.interactHighlightTag
          .setText(`[E] ${nearest.label}`)
          .setPosition(nearest.x, nearest.y - 36 - Math.sin(this.elapsed * 4.5) * 3)
          .setVisible(true);
      } else {
        this.interactHighlightRing.setVisible(false);
        this.interactHighlightTag.setVisible(false);
      }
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

  private buildAbandonedFarmhouseContents(): void {
    // Solid interior wall & furniture blockers matching interior_abandoned_farmhouse.png
    this.blockers.push(
      { x: 0, y: 0, w: ROOM_W, h: 255 }, // North stone wall & windows
      { x: 0, y: 0, w: 185, h: ROOM_H }, // West wall
      { x: ROOM_W - 185, y: 0, w: 185, h: ROOM_H }, // East wall
      { x: 520, y: 210, w: 336, h: 98 }, // Cold stone hearth & firewood box
      { x: 175, y: 318, w: 172, h: 192 }, // Rough-hewn kitchen table
      { x: 165, y: 525, w: 120, h: 108 }, // Splintered tool crate (SW)
      { x: 1020, y: 220, w: 165, h: 185 }, // Unmade wooden cot (NE)
      { x: 1095, y: 395, w: 175, h: 250 } // Dusty pantry shelves (SE)
    );

    // Subtle sunlit dust-mote glows (no floating static item labels — uses Haunted-Manor-style proximity highlights)
    const addDustGlow = (x: number, y: number, scale = 1.6, alpha = 0.22, tint = 0xf4dca8) => {
      const g = this.add
        .image(x, y, 'soft_glow')
        .setTint(tint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(scale)
        .setAlpha(alpha)
        .setDepth(4);
      this.glows.push({ sprite: g, baseAlpha: alpha, phase: Phaser.Math.FloatBetween(0, Math.PI * 2) });
    };
    addDustGlow(385, 275, 2.2, 0.2, 0xffe8b8);
    addDustGlow(985, 275, 2.2, 0.2, 0xffe8b8);
    addDustGlow(688, 290, 1.3, 0.14, 0xd8c6a2);

    const openLoreNote = (speaker: string, body: string) => {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker,
        portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
        speakerTone: 'path',
        body,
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
    };

    // 1. Kitchen Table & Open Harvest Ledger
    this.interactives.push({
      id: 'farmhouse_ledger_table',
      x: 345,
      y: 428,
      radius: 92,
      label: 'Read Weathered Harvest Ledger',
      onInteract: () => {
        const extra = gameStore.quest.sullivanJoined
          ? '\n\nBrent frowns over the ink-stained margin: "Three harvests ruined, and they still left the door unbolted for travelers." Path gently closes the ledger cover beside the dry bowls.'
          : '\n\nPath turns the damp page softly: "They weren\'t driven out in a single night—they held on for two bitter autumns before finally packing up the wagon."';
        openLoreNote(
          'Weathered Harvest Ledger',
          'A rain-spotted farm ledger lies open between two cold clay bowls on the oak table. The final entries are penned in steady, tired handwriting:\n\n' +
            '"Late Autumn — Third week the red twilight has lingered over the eastern ridges. The barley turned gray in the ear before the sickle touched it, and the ewes refuse to cross the north stile after sundown."\n\n' +
            '"Packed the seed-sacks before dawn and hitched the mule south toward the coast road. Left the hearth doused and the latch unbarred. May whoever shelters beneath these rafters find dry timber and kinder seasons."' +
            extra
        );
      },
    });

    // 2. Cold Stone Hearth & Hanging Kettle
    this.interactives.push({
      id: 'farmhouse_cold_hearth',
      x: 688,
      y: 318,
      radius: 94,
      label: 'Inspect Cold Stone Hearth',
      onInteract: () => {
        openLoreNote(
          'Cold Stone Hearth',
          'A soot-darkened iron kettle hangs motionless over gray ash and a half-burned cedar log. Dry birch kindling still sits neatly stacked in the firewood box beside the stonework.\n\n' +
            'The embers were doused cleanly with water rather than abandoned in panic—whoever lived here took care not to burn the homestead down behind them, hoping perhaps to return once the eastern hills quieted.'
        );
      },
    });

    // 3. Dusty Pantry Shelves & Stoneware Jars (with one-time hidden traveler stash)
    this.interactives.push({
      id: 'farmhouse_pantry_shelves',
      x: 1085,
      y: 505,
      radius: 96,
      label: 'Search Dusty Pantry Shelves',
      onInteract: () => {
        const cacheId = 'abandoned_farmhouse_pantry_stash';
        if (!gameStore.discoveredSites.has(cacheId)) {
          gameStore.discoveredSites.add(cacheId);
          gameStore.stats.coin += 28;
          gameStore.stats.potions += 1;
          audioManager.playSfx('heal');
          gameStore.emitHudUpdate();
          void gameStore.saveNow();
          openLoreNote(
            'Dusty Pantry Shelves',
            'Rows of waxed stoneware crocks line the crooked oak shelving—dried heather honey, pickled turnips, and sealed oats. Wide dust-free gaps along the front row show where jars were hurriedly lifted into travel panniers.\n\n' +
              'Tucked behind a cracked honey crock rests a small canvas pouch tagged "For the road ahead" containing a corked herbal flask and a handful of tarnished silver.\n\n' +
              '✦ Found +28 Coin & +1 Traveler\'s Cordial!'
          );
        } else {
          openLoreNote(
            'Dusty Pantry Shelves',
            'Only empty crockery, cobwebs, and jars of long-dried grain remain on the tilting shelves. The family carried away everything they could fit on their pack mule.'
          );
        }
      },
    });

    // 4. Unmade Cot & Folded Wool Quilt
    this.interactives.push({
      id: 'farmhouse_cot',
      x: 1015,
      y: 348,
      radius: 90,
      label: 'Examine Rustic Cot & Quilt',
      onInteract: () => {
        openLoreNote(
          'Rustic Cot & Wool Quilt',
          'A patched indigo wool quilt lies folded at the foot of the straw mattress, dusted with fallen leaves blown through the roof gap. Resting beside the bolster is a small hand-carved wooden sheep—left behind in the predawn hurry to load the wagon.\n\n' +
            'Path straightens the little carving gently on the pillow: "Hopefully they made it safely down to the coastal villages before winter set in."'
        );
      },
    });

    // 5. Splintered Tool Crate
    this.interactives.push({
      id: 'farmhouse_tool_crate',
      x: 300,
      y: 575,
      radius: 88,
      label: 'Inspect Splintered Tool Crate',
      onInteract: () => {
        openLoreNote(
          'Splintered Tool Crate',
          'Broken ash hoe-handles, a notched sickle, and a mouse-chewed leather seed pouch lie tumbled inside the pine crate. The iron plowshare and harness leather are missing—unbolted and taken south to start over on gentler soil.'
        );
      },
    });
  }

  private buildSaltedAnchorContents(): void {
    // Solid interior wall, fireplace, bar counter & card table blockers matching interior_salted_anchor.png
    this.blockers.push(
      { x: 0, y: 0, w: ROOM_W, h: 255 }, // North timber wall & back bar
      { x: 0, y: 0, w: 175, h: ROOM_H }, // West wall
      { x: ROOM_W - 175, y: 0, w: 175, h: ROOM_H }, // East wall
      { x: 175, y: 210, w: 235, h: 175 }, // Left stone fireplace & brass anchor
      { x: 560, y: 210, w: 470, h: 165 }, // Long oak bar counter & kegs
      { x: 955, y: 455, w: 245, h: 195 } // Lower-right green-felt card table & corner bench
    );

    // Warm flickering hearth, bar lanterns, and card-table candlelight
    this.addWarmGlow(335, 315, 2.5, 0.36, 0xffaa4c); // Crackling stone fireplace
    this.addWarmGlow(655, 255, 1.5, 0.28, 0xffd078); // Left bar lantern
    this.addWarmGlow(955, 275, 1.6, 0.28, 0xffd078); // Right bar lantern
    this.addWarmGlow(1065, 515, 1.7, 0.26, 0xffe296); // Cozy green-felt card table

    // Helper returning portrait & party names strictly matching whoever is in the active party
    const getActivePartyInfo = () => {
      const isLlew = gameStore.isLlewPartyActive();
      const isNick = gameStore.isNickActiveInParty();
      const hasSullivan = !isLlew && !isNick && gameStore.quest.sullivanJoined;
      const portrait: DialoguePayload['portrait'] = isLlew
        ? 'llew_trio'
        : hasSullivan
          ? 'trio'
          : isNick
            ? 'nick'
            : 'duo';
      const partyNames = isLlew
        ? 'Pemberton, Orion, and Hawke'
        : hasSullivan
          ? 'Brent, Path, and Sullivan'
          : isNick
            ? 'Brent, Path, and Nick'
            : 'Brent and Path';
      return { isLlew, isNick, hasSullivan, portrait, partyNames };
    };

    // 1. Tavern Keeper standing cleanly in the space between the wall/ship's wheel and the oak bar counter
    const keeperX = 492;
    const keeperY = 345;
    const keeperTex = this.textures.exists('npc_salted_anchor_keeper')
      ? 'npc_salted_anchor_keeper'
      : this.textures.exists('npc_innkeeper_bram')
        ? 'npc_innkeeper_bram'
        : 'npc_harbor_master';
    if (this.textures.exists(keeperTex)) {
      this.add.image(keeperX, keeperY - 2, 'ground_shadow').setScale(0.76, 0.5).setDepth(keeperY - 2);
      this.add
        .image(keeperX, keeperY, keeperTex)
        .setOrigin(0.5, 0.96)
        .setScale(keeperTex === 'npc_salted_anchor_keeper' ? 0.48 : 0.42)
        .setFlipX(false)
        .setDepth(keeperY);
    }
    this.addTag(keeperX, keeperY - 134, 'Tavern Keeper');
    this.interactives.push({
      id: 'salted_anchor_keeper',
      x: keeperX + 28,
      y: keeperY + 34,
      radius: 118,
      label: 'Speak with the Tavern Keeper (Rest, Stew & Sell Items)',
      onInteract: () => {
        audioManager.playSfx('click');
        const { isLlew, partyNames } = getActivePartyInfo();
        const keeperPortrait: PortraitId = 'harbor_old_sailor';
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Tavern Keeper • The Salted Anchor',
          portrait: keeperPortrait,
          speakerTone: isLlew ? 'llew' : 'path',
          body: isLlew
            ? (gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won')
                ? 'Warm cedar smoke, roasted cod, and sea-salt fill the cheerful, peaceful common room of The Salted Anchor.\n\n' +
                  '"Bless House Llew—and bless that big blond brother of yours!" beams the tavern keeper, sliding three foaming mugs across the oak counter. "I\'ve never seen a pack of pirates clear out so fast in my life! Hot stew and a dry hearth are on the house whenever you need—and I\'ll gladly pay fair harbor coin for any spare gear or catch you\'d like to sell!"'
                : 'Warm cedar smoke, roasted cod, and sea-salt fill the common room of The Salted Anchor—though the tavern keeper keeps glancing nervously over toward a hulking pirate hogging the center table.\n\n' +
                  '"Keep your voices low, young lords..." he whispers while wiping a pewter mug with a shaking hand. "That brute **Captain Brinehook Garrick** and his cutthroats have been bullying the whole harbor since dawn! Still—if you need hot stew, a dry hearth, or fair coin for spare pack goods, I won\'t turn away honest folk."')
            : 'Warm cedar smoke, roasted cod, and sea-salt fill the cozy common room of The Salted Anchor.\n\n' +
              '"Pull up a stool, travelers!" calls the tavern keeper, wiping a pewter mug. "Hot fish stew and a dry hearth if you\'re road-weary, fair harbor coin if you\'ve spare gear or catch to sell—or try your luck at Dealer Trystan\'s Tide-Draw 21 table over in the corner!"',
          actions: [
            {
              label: 'Rest & Share Hot Stew (Full Heal & Clear Dusk)',
              primary: true,
              onClick: () => {
                audioManager.playSfx('heal');
                const clearedDusk = gameStore.crimsonDuskActive;
                if (clearedDusk) {
                  gameStore.endCrimsonDusk();
                }
                gameStore.restAtCampfire(15);
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'The Salted Anchor • Warm Hearth',
                  portrait,
                  speakerTone: isLlew ? 'llew' : 'path',
                  body: clearedDusk
                    ? `The stone hearth crackles with driftwood as ${partyNames} share steaming bowls of seaside chowder and warm brown bread. By the time the fire settles, the Crimson Dusk outside has cleared into crisp blue morning.\n\n✦ Full Party HP, WP & SP Restored • Crimson Dusk Cleared!`
                    : `${partyNames} warm themselves beside the driftwood hearth over crusty brown bread and steaming seaside stew, resting comfortably out of the coastal wind.\n\n✦ Full Party HP, WP & SP Restored!`,
                  actions: [{ label: 'Back to the Tavern', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
                } as DialoguePayload);
              },
            },
            {
              label: '🪙 Sell Items for Coin',
              onClick: () => {
                audioManager.playSfx('click');
                gameEvents.emit('ui:open-curio-shop', { mode: 'salted_anchor', initialTab: 'sell' });
              },
            },
            { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
          ],
        } as DialoguePayload);
      },
    });

    // 2. Dealer Trystan at the cozy green-felt card table in the lower-right alcove (Tide-Draw 21)
    const trystanX = 955;
    const trystanY = 540;
    if (this.textures.exists('npc_harbor_card_dealer')) {
      this.add.image(trystanX, trystanY - 2, 'ground_shadow').setScale(0.76, 0.52).setDepth(trystanY - 2);
      this.add
        .image(trystanX, trystanY, 'npc_harbor_card_dealer')
        .setOrigin(0.5, 1)
        .setScale(0.30)
        .setFlipX(true)
        .setDepth(trystanY);
    }
    this.addTag(trystanX + 36, trystanY - 148, 'Dealer Trystan • Tide-Draw 21');
    this.interactives.push({
      id: 'salted_anchor_trystan',
      x: trystanX - 18,
      y: trystanY + 14,
      radius: 108,
      label: 'Play Tide-Draw 21 with Dealer Trystan',
      onInteract: () => {
        audioManager.playSfx('click');
        audioManager.playHarborVoice('pirate_captain');
        const { isLlew } = getActivePartyInfo();
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Dealer Trystan • Salted Anchor Card Table',
          portrait: 'harbor_pirate_captain',
          speakerTone: isLlew ? 'llew' : 'brent',
          body: isLlew
            ? '"Well met, House Llew! Pull up a bench by the green felt and test noble nerve at Tide-Draw 21! Win Anchor Seals at the high-stakes tables to trade for rare coastal gear and training tomes!"'
            : '"Care for a hand of Tide-Draw 21, friend? Pull up a seat at my table—we\'ve got Deckhand, Captain, and Admiral\'s Vault stakes! Win Anchor Seals at the high-stakes tables to trade for rare coastal trinkets, permanent training tomes, and unique harbor gear!"',
          actions: [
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
          ],
        } as DialoguePayload);
      },
    });

    // 3. Old Sailor / Bosun standing in front of the crackling stone fireplace (original sprite & portrait, properly scaled)
    const bosunX = 412;
    const bosunY = 452;
    const oldSailorTex = this.textures.exists('npc_old_sailor') ? 'npc_old_sailor' : 'npc_harbor_master';
    if (this.textures.exists(oldSailorTex)) {
      this.add.image(bosunX, bosunY - 2, 'ground_shadow').setScale(0.78, 0.52).setDepth(bosunY - 2);
      this.add
        .sprite(bosunX, bosunY, oldSailorTex)
        .setOrigin(0.5, 1)
        .setScale(0.255)
        .setDepth(bosunY);
    }
    this.interactives.push({
      id: 'salted_anchor_old_sailor',
      x: bosunX,
      y: bosunY + 20,
      radius: 96,
      label: 'Speak with the Old Sailor (Coastal Rumors)',
      onInteract: () => {
        audioManager.playSfx('click');
        audioManager.playHarborVoice('sailor');
        const { isLlew } = getActivePartyInfo();
        const unboundCount = ['coast_waystone_westcliff', 'coast_waystone_eastcove', 'coast_waystone_headland'].filter(
          (id) => gameStore.seenStoryBeats.has(id)
        ).length;
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Old Sailor at the Bar',
          portrait: 'harbor_old_sailor',
          speakerTone: isLlew ? 'llew' : 'brent',
          body: isLlew
            ? (gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won')
                ? '"Hah! Best tavern brawl Saltport\'s seen in forty years!" laughs the old bosun, raising his pipe in salute. "You Llew boys sent Garrick and his whole crew packing! The quay\'s ours again!"'
                : '"Keep your guard up, lads," the old bosun mutters, glancing nervously at Brinehook Garrick. "Never seen Saltport overrun with sea-scoundrels like this in forty years. If you mean to put that bully in his place, the whole town\'ll cheer!"')
            : `"Aye, that violet ward over the western cliff stronghold started humming three moons ago," the old bosun mutters, tapping his pipe. "Three tide-carved runic waystones anchor it—one high on the west cliffs, one out past the east cove, and one down near Galebreak Headland."\n\n` +
              `"Looks like you've already quieted ${unboundCount}/3 of 'em. Mind the Barnacle Shellbacks and Tidestalkers out on the shingle!"`,
          actions: [{ label: 'Thank Him', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
        } as DialoguePayload);
      },
    });

    // 3b. L Story ONLY (after speaking with courier Davin and until brawl won): Captain Brinehook Garrick + Barnacle Ned lounging in The Salted Anchor
    if (
      gameStore.isLlewPartyActive() &&
      gameStore.seenStoryBeats.has('llew_story_courier_callum_met') &&
      !gameStore.seenStoryBeats.has('llew_story_saltport_brawl_won')
    ) {
      const garrickX = 695;
      const garrickY = 505;
      this.add.image(garrickX, garrickY - 2, 'ground_shadow').setScale(0.96, 0.62).setDepth(garrickY - 2);
      const hasGarrickHd = this.textures.exists('npc_pirate_garrick_idle_hd');
      const garrickSprite = hasGarrickHd
        ? this.add.sprite(garrickX, garrickY, 'npc_pirate_garrick_idle_hd', 5).setOrigin(0.5, 1).setScale(0.33).setDepth(garrickY)
        : this.textures.exists('npc_pirate_garrick_hd')
          ? this.add.sprite(garrickX, garrickY, 'npc_pirate_garrick_hd').setOrigin(0.5, 1).setScale(0.33).setDepth(garrickY)
          : this.textures.exists('npc_pirate_garrick_sheet')
            ? this.add.sprite(garrickX, garrickY, 'npc_pirate_garrick_sheet', 0).setOrigin(0.5, 1).setScale(1.26).setDepth(garrickY)
            : this.textures.exists('npc_pirate_garrick')
              ? this.add.sprite(garrickX, garrickY, 'npc_pirate_garrick').setOrigin(0.5, 1).setScale(0.62).setDepth(garrickY)
              : null;
      if (garrickSprite) {
        if (hasGarrickHd && this.anims.exists('pirate-garrick-idle-hd')) {
          garrickSprite.play('pirate-garrick-idle-hd');
        } else if (!hasGarrickHd && this.anims.exists('pirate-garrick-idle')) {
          garrickSprite.play('pirate-garrick-idle');
        }
      }
      this.addTag(garrickX, garrickY - 166, '★ ☠ Captain Brinehook Garrick');

      const launchTavernBrawl = () => {
        if (this.exiting) return;
        this.exiting = true;
        audioManager.playSfx('ward');
        gameEvents.emit('ui:close-dialogue');
        this.cameras.main.fadeOut(240, 14, 10, 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
          this.scene.start('TavernBrawlScene', {
            returnPos: this.returnPos ?? { x: 5786, y: 13108 },
          });
        });
      };

      const runWindowEscapeAndPirateSwarm = () => {
        gameEvents.emit('ui:close-dialogue');
        this.tavernCutsceneActive = true;
        audioManager.playSfx('ward');
        this.cameras.main.shake(180, 0.004);

        // Orion steps squarely into the middle of the tavern floor to hold the line
        if (this.companion) {
          this.applyHeroFacing(this.companion, 'path', 'right', true, true);
          this.tweens.add({
            targets: this.companion,
            x: 605,
            y: 525,
            duration: 520,
            ease: 'Quad.easeOut',
            onUpdate: () => {
              this.companion.setDepth(this.companion.y);
              this.companionShadow?.setPosition(this.companion.x, this.companion.y - 2).setDepth(this.companion.y - 1);
            },
            onComplete: () => {
              this.applyHeroFacing(this.companion, 'path', 'down', false, false);
              const holdCallout = this.add
                .text(this.companion.x, this.companion.y - 154, 'ORION: "GO!! I\'ll hold \'em!"', {
                  fontFamily: 'MedievalSharp, Georgia, serif',
                  fontSize: '15px',
                  fontStyle: 'bold',
                  color: '#fff4cc',
                  backgroundColor: 'rgba(48, 22, 10, 0.92)',
                  padding: { x: 10, y: 4 },
                  stroke: '#160904',
                  strokeThickness: 2,
                })
                .setOrigin(0.5, 1)
                .setDepth(5200);
              this.tweens.add({
                targets: holdCallout,
                y: holdCallout.y - 18,
                alpha: 0,
                delay: 950,
                duration: 450,
                onComplete: () => holdCallout.destroy(),
              });
            },
          });
        }

        // Hawke & Pemberton sprint to the eastern leaded-glass tavern window and vault out!
        const winTargetX = 1125;
        const winTargetY = 438;
        const winVaultY = 342;
        const escapeBrother = (
          sprite: Phaser.GameObjects.Sprite | null,
          shadow: Phaser.GameObjects.Image | null,
          charKey: 'brent' | 'sullivan',
          delayMs: number,
          labelText?: string
        ) => {
          if (!sprite) return;
          this.time.delayedCall(delayMs, () => {
            if (!sprite.active) return;
            this.applyHeroFacing(sprite, charKey, 'right', true, true);
            this.tweens.add({
              targets: sprite,
              x: winTargetX,
              y: winTargetY,
              duration: 780,
              ease: 'Sine.easeInOut',
              onUpdate: () => {
                sprite.setDepth(sprite.y);
                shadow?.setPosition(sprite.x, sprite.y - 2).setDepth(sprite.y - 1);
              },
              onComplete: () => {
                if (!sprite.active) return;
                audioManager.playSfx('click');
                if (labelText) {
                  const escTag = this.add
                    .text(winTargetX - 40, winVaultY - 46, labelText, {
                      fontFamily: 'MedievalSharp, Georgia, serif',
                      fontSize: '14px',
                      fontStyle: 'bold',
                      color: '#ffe79e',
                      backgroundColor: 'rgba(26, 18, 12, 0.92)',
                      padding: { x: 9, y: 4 },
                      stroke: '#0d0804',
                      strokeThickness: 2,
                    })
                    .setOrigin(0.5, 1)
                    .setDepth(5220);
                  this.tweens.add({
                    targets: escTag,
                    y: escTag.y - 20,
                    alpha: 0,
                    delay: 650,
                    duration: 420,
                    onComplete: () => escTag.destroy(),
                  });
                }
                shadow?.setVisible(false);
                this.tweens.add({
                  targets: sprite,
                  x: winTargetX + 36,
                  y: winVaultY,
                  alpha: 0,
                  duration: 360,
                  ease: 'Quad.easeIn',
                });
              },
            });
          });
        };

        escapeBrother(this.sullivanSprite, this.sullivanShadow, 'sullivan', 60, '✦ Out the window with the map!');
        escapeBrother(this.player, this.playerShadow, 'brent', 240);

        // Simultaneously, pirate reinforcement sprites burst through the front tavern door!
        const doorX = 588;
        const doorY = 668;
        const reinforcementConfigs: Array<{
          tex: string;
          anim: string;
          scale: number;
          destX: number;
          destY: number;
          delay: number;
          flipX?: boolean;
        }> = [
          { tex: 'brawl_pirate_thug_sheet', anim: 'brawl-thug-walk', scale: 0.72, destX: 520, destY: 575, delay: 140 },
          { tex: 'harbor_pirate_captain_sheet', anim: 'harbor_pirate_captain_sheet_up', scale: 0.28, destX: 595, destY: 595, delay: 290 },
          { tex: 'harbor_pirate_mate_sheet', anim: 'harbor_pirate_mate_sheet_up', scale: 0.27, destX: 668, destY: 578, delay: 430 },
          { tex: 'harbor_mags_walk_up', anim: 'npc_pirate_mags_sheet_up', scale: 0.255, destX: 465, destY: 605, delay: 560 },
          { tex: 'brawl_pirate_thug_sheet', anim: 'brawl-thug-walk', scale: 0.72, destX: 635, destY: 625, delay: 690, flipX: true },
        ];

        for (const cfg of reinforcementConfigs) {
          this.time.delayedCall(cfg.delay, () => {
            if (!this.scene.isActive() || !this.textures.exists(cfg.tex)) return;
            const sh = this.add.image(doorX, doorY - 2, 'ground_shadow').setScale(0.76, 0.48).setAlpha(0).setDepth(doorY - 2);
            const pSp = this.add
              .sprite(doorX + Phaser.Math.Between(-24, 24), doorY, cfg.tex, 0)
              .setOrigin(0.5, 1)
              .setScale(cfg.scale)
              .setFlipX(Boolean(cfg.flipX))
              .setAlpha(0)
              .setDepth(doorY);
            if (this.anims.exists(cfg.anim)) pSp.play(cfg.anim);
            this.tweens.add({ targets: [pSp, sh], alpha: 1, duration: 160 });
            this.tweens.add({
              targets: pSp,
              x: cfg.destX,
              y: cfg.destY,
              duration: 720,
              ease: 'Quad.easeOut',
              onUpdate: () => {
                pSp.setDepth(pSp.y);
                sh.setPosition(pSp.x, pSp.y - 2).setDepth(pSp.y - 1);
              },
            });
          });
        }

        const swarmCallout = this.add
          .text(doorX, doorY - 120, 'PIRATES: "BLOCK THE DOOR!! GET \'EM!!"', {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffd4c2',
            backgroundColor: 'rgba(64, 16, 12, 0.92)',
            padding: { x: 10, y: 4 },
            stroke: '#160404',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(5240);
        this.tweens.add({
          targets: swarmCallout,
          y: swarmCallout.y - 16,
          alpha: 0,
          delay: 1100,
          duration: 420,
          onComplete: () => swarmCallout.destroy(),
        });

        // Pause 3 seconds after Pemberton & Hawke escape out the window before transitioning into Orion's solo Tavern Brawl
        this.time.delayedCall(4350, () => {
          if (!this.scene.isActive()) return;
          launchTavernBrawl();
        });
      };

      const startHawkeSneakAndPickpocket = () => {
        gameEvents.emit('ui:close-dialogue');
        this.tavernCutsceneActive = true;

        // Position Pemberton & Orion watching tensely from the left-center floor
        const pemWatchX = 455;
        const pemWatchY = 538;
        const orionWatchX = 515;
        const orionWatchY = 556;
        this.player.setPosition(pemWatchX, pemWatchY).setDepth(pemWatchY);
        this.playerShadow?.setPosition(pemWatchX, pemWatchY - 2).setDepth(pemWatchY - 1);
        this.applyHeroFacing(this.player, 'brent', 'right', false, false);

        if (this.companion) {
          this.companion.setPosition(orionWatchX, orionWatchY).setDepth(orionWatchY);
          this.companionShadow?.setPosition(orionWatchX, orionWatchY - 2).setDepth(orionWatchY - 1);
          this.applyHeroFacing(this.companion, 'path', 'right', false, false);
        }

        // Garrick stays facing right at his exact HD scale, oblivious and smug
        if (garrickSprite) {
          garrickSprite.setFlipX(false);
          if (hasGarrickHd && this.anims.exists('pirate-garrick-idle-hd')) {
            if (!garrickSprite.anims.isPlaying || garrickSprite.anims.currentAnim?.key !== 'pirate-garrick-idle-hd') {
              garrickSprite.play('pirate-garrick-idle-hd');
            }
          } else if (!hasGarrickHd && this.anims.exists('pirate-garrick-idle')) {
            garrickSprite.play('pirate-garrick-idle');
          }
        }

        const hawke = this.sullivanSprite;
        const hawkeShadow = this.sullivanShadow;
        if (!hawke) {
          this.tavernCutsceneActive = false;
          runWindowEscapeAndPirateSwarm();
          return;
        }

        const hawkeStartX = 548;
        const hawkeStartY = 524;
        const hawkeTargetX = garrickX - 66;
        const hawkeTargetY = garrickY + 8;

        hawke.setPosition(hawkeStartX, hawkeStartY).setDepth(hawkeStartY).setFlipX(false).setAngle(0);
        hawkeShadow?.setPosition(hawkeStartX, hawkeStartY - 2).setDepth(hawkeStartY - 1);

        // 1. Play Hawke's crouched sneaking animation while he creeps over to Garrick
        if (this.anims.exists('hawke-travel-sneak')) {
          hawke.play('hawke-travel-sneak');
          hawke.setOrigin(0.5, 1).setScale(122 / 512);
        } else {
          this.applyHeroFacing(hawke, 'sullivan', 'right', true, false);
        }

        const sneakTag = this.add
          .text(hawkeStartX, hawkeStartY - 132, 'Hawke creeps closer...', {
            fontFamily: 'MedievalSharp, Georgia, serif',
            fontSize: '13px',
            color: '#e5f0ff',
            backgroundColor: 'rgba(18, 22, 34, 0.86)',
            padding: { x: 8, y: 3 },
            stroke: '#0a0c14',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(5150);

        this.tweens.add({
          targets: hawke,
          x: hawkeTargetX,
          y: hawkeTargetY,
          duration: 1550,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            hawke.setDepth(hawke.y);
            hawkeShadow?.setPosition(hawke.x, hawke.y - 2).setDepth(hawke.y - 1);
            if (sneakTag.active) sneakTag.setPosition(hawke.x, hawke.y - 132);
          },
          onComplete: () => {
            if (sneakTag.active) sneakTag.destroy();
            if (!this.scene.isActive() || !hawke.active) return;

            // 2. Play Hawke's pickpocketing animation as he lifts the map from Garrick!
            if (this.anims.exists('hawke-travel-pickpocket')) {
              hawke.play('hawke-travel-pickpocket');
              hawke.setOrigin(0.5, 1).setScale(122 / 512);
            }

            // Mid-animation: Hawke snags the rolled parchment map!
            this.time.delayedCall(420, () => {
              if (!this.scene.isActive()) return;
              audioManager.playSfx('click');
              gameStore.seenStoryBeats.add('llew_story_dispatch_recovered');
              gameStore.emitHudUpdate();
              void gameStore.saveNow();

              const snagPop = this.add
                .text(hawkeTargetX + 18, hawkeTargetY - 134, '✦ Map Snagged!', {
                  fontFamily: 'MedievalSharp, Georgia, serif',
                  fontSize: '16px',
                  fontStyle: 'bold',
                  color: '#ffe588',
                  backgroundColor: 'rgba(34, 22, 10, 0.92)',
                  padding: { x: 10, y: 4 },
                  stroke: '#140b04',
                  strokeThickness: 2,
                })
                .setOrigin(0.5, 1)
                .setDepth(5200);
              this.tweens.add({
                targets: snagPop,
                y: snagPop.y - 28,
                alpha: 0,
                delay: 680,
                duration: 420,
                onComplete: () => snagPop.destroy(),
              });
            });

            // 3. Right after the pickpocketing animation: Garrick catches Hawke & roars for reinforcements!
            this.time.delayedCall(1480, () => {
              if (!this.scene.isActive()) return;
              audioManager.playSfx('ward');
              this.cameras.main.shake(170, 0.0045);

              if (garrickSprite) {
                garrickSprite.setFlipX(true);
                if (!hasGarrickHd && this.anims.exists('pirate-garrick-taunt')) {
                  garrickSprite.play('pirate-garrick-taunt');
                } else {
                  this.tweens.add({
                    targets: garrickSprite,
                    scaleX: garrickSprite.scaleX * 1.07,
                    scaleY: garrickSprite.scaleY * 1.07,
                    duration: 180,
                    yoyo: true,
                    repeat: 1,
                  });
                }
              }

              const alertMark = this.add
                .text(garrickX, garrickY - 186, '❗ HEY!! MY MAP!!', {
                  fontFamily: 'MedievalSharp, Georgia, serif',
                  fontSize: '17px',
                  fontStyle: 'bold',
                  color: '#ffdfcc',
                  backgroundColor: 'rgba(130, 22, 16, 0.94)',
                  padding: { x: 10, y: 4 },
                  stroke: '#1e0404',
                  strokeThickness: 3,
                })
                .setOrigin(0.5, 1)
                .setDepth(5220);
              this.tweens.add({
                targets: alertMark,
                y: alertMark.y - 20,
                alpha: 0,
                delay: 2400,
                duration: 500,
                onComplete: () => alertMark.destroy(),
              });

              // Hawke hops back toward his brothers clutching the map
              this.applyHeroFacing(hawke, 'sullivan', 'left', true, true);
              this.tweens.add({
                targets: hawke,
                x: 565,
                y: 536,
                duration: 360,
                ease: 'Quad.easeOut',
                onUpdate: () => {
                  hawke.setDepth(hawke.y);
                  hawkeShadow?.setPosition(hawke.x, hawke.y - 2).setDepth(hawke.y - 1);
                },
                onComplete: () => {
                  this.applyHeroFacing(hawke, 'sullivan', 'right', false, false);
                },
              });

              // Pause for 3 seconds after Captain Brinehook shouts before opening "Caught Red-Handed!"
              this.time.delayedCall(3000, () => {
                if (!this.scene.isActive()) return;
                audioManager.playHarborVoice('pirate_garrick_caught');
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Captain Brinehook Garrick • Caught Red-Handed!',
                  portrait: 'pirate_garrick',
                  speakerTone: 'neutral',
                  body:
                    'Hawke leaps back with a triumphant grin, holding the stolen parchment map aloft—just as Garrick slaps his empty coat pocket and whips around with murder in his eyes!\n\n' +
                    'Garrick roars so loud the rafters rattle: "MY MAP!! You sneaky little velvet-collared rat—you just lifted me treasure map right off me belt!!"\n\n' +
                    'Garrick bellows toward the tavern doors and shutters: "**BOYS!! ALL HANDS IN HERE—NOW!!** Bar the doors and tear these nobles apart! Nobody leaves till I get that map back!!"',
                  actions: [
                    {
                      label: 'Orion Steps Forward!',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:show-dialogue', {
                          speaker: 'Orion Llew • Hold the Line!',
                          portrait: 'orion',
                          speakerTone: 'llew',
                          body:
                            'Heavy boots and angry pirate shouts thunder outside The Salted Anchor doors as cutthroats begin pouring into the tavern!\n\n' +
                            'Orion steps squarely between Garrick and his brothers, tossing his axe aside and cracking his knuckles: "Pemberton! Hawke! You\'ve got the map—**get out of here!** I\'ll hold the line and buy you time to get away!"\n\n' +
                            'Pemberton\'s jaw tightens: "Orion, are you mad?! We are not leaving you alone against an entire pirate crew!"\n\n' +
                            'Hawke grips the map anxiously: "Wait—I said you\'d cover me, not take on the whole harbor by yourself!"\n\n' +
                            'The oak front doors burst open behind them—there\'s no time to argue! Orion flashes a fierce grin over his shoulder: "**GO!! Out that side window—NOW!!** I\'ll meet you north of town once I\'ve mopped the floor with \'em!"',
                          actions: [
                            {
                              label: '👊 Escape Out the Window & Launch Orion\'s Brawl!',
                              primary: true,
                              onClick: () => runWindowEscapeAndPirateSwarm(),
                            },
                          ],
                        } as DialoguePayload);
                      },
                    },
                  ],
                } as DialoguePayload);
              });
            });
          },
        });
      };

      const startCornerHuddleThenScheme = () => {
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
        this.tavernCutsceneActive = true;

        const pem = this.player;
        const orion = this.companion;
        const hawke = this.sullivanSprite;
        const walkMemberTo = (
          sp: Phaser.GameObjects.Sprite | null | undefined,
          sh: Phaser.GameObjects.Image | null | undefined,
          role: 'brent' | 'path' | 'sullivan',
          destX: number,
          destY: number,
          endFacing: 'left' | 'right' | 'up' | 'down',
          duration: number
        ) => {
          if (!sp || !sp.active) return;
          const dx = destX - sp.x;
          const dy = destY - sp.y;
          const walkFacing: 'left' | 'right' | 'up' | 'down' =
            Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
          this.applyHeroFacing(sp, role, walkFacing, true, false);
          this.tweens.add({
            targets: sp,
            x: destX,
            y: destY,
            duration,
            ease: 'Sine.easeInOut',
            onUpdate: () => {
              sp.setDepth(sp.y);
              sh?.setPosition(sp.x, sp.y - 2).setDepth(sp.y - 1);
            },
            onComplete: () => {
              this.applyHeroFacing(sp, role, endFacing, false, false);
            },
          });
        };

        // Walk the three Llew brothers to the open bottom-right corner to huddle together
        walkMemberTo(pem, this.playerShadow, 'brent', 822, 592, 'right', 780);
        walkMemberTo(orion, this.companionShadow, 'path', 886, 596, 'left', 820);
        walkMemberTo(hawke, this.sullivanShadow, 'sullivan', 854, 626, 'up', 860);

        this.time.delayedCall(880, () => {
          if (!this.scene.isActive()) return;
          const huddleTag = this.add
            .text(854, 522, '…huddling in the corner…', {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '14px',
              fontStyle: 'italic',
              color: '#ffe9b8',
              backgroundColor: 'rgba(24, 18, 30, 0.86)',
              padding: { x: 10, y: 4 },
              stroke: '#0d0914',
              strokeThickness: 2,
            })
            .setOrigin(0.5, 1)
            .setDepth(5200);

          // Pause for 3 seconds while the brothers huddle, then open "Scheming in the Corner"
          this.time.delayedCall(3000, () => {
            huddleTag.destroy();
            if (!this.scene.isActive()) return;
            this.tavernCutsceneActive = false;
            gameEvents.emit('ui:show-dialogue', {
              speaker: 'House Llew • Scheming in the Corner',
              portrait: 'hawke',
              speakerTone: 'llew',
              body:
                'The Llew brothers step back out of earshot and huddle together, glancing across the floorboards at the bragging pirate boss.\n\n' +
                'Hawke\'s eyes glint with a sly spark: "Good news—he doesn\'t see us as a threat at all. He\'s too busy crowing to watch his own belt. I can slip right up behind him and **pickpocket the map** clean off him!"\n\n' +
                'Pemberton frowns sharply: "Hawke, that is recklessly dangerous—this entire tavern is crawling with his cutthroats!"\n\n' +
                'Orion nods uneasily, crossing his arms: "Pem\'s right, little brother. If Garrick catches you reaching for his coat, the whole room\'s gonna erupt."\n\n' +
                'Hawke flashes his most confident smirk: "Relax! I\'ve got the quickest fingers in House Llew—I\'ll be in and out before he finishes his mug. And if I *do* get caught, you two can cover me!"',
              actions: [
                {
                  label: '✦ Go Ahead with Hawke\'s Reckless Plan',
                  primary: true,
                  onClick: () => startHawkeSneakAndPickpocket(),
                },
                {
                  label: 'Hold On (Prepare First)',
                  onClick: () => gameEvents.emit('ui:close-dialogue'),
                },
              ],
            } as DialoguePayload);
          });
        });
      };

      this.interactives.push({
        id: 'salted_anchor_pirate_garrick',
        x: garrickX,
        y: garrickY + 14,
        radius: 124,
        label: '★ Confront Captain Brinehook Garrick (Pirate Boss)',
        onInteract: () => {
          if (this.tavernCutsceneActive) return;
          audioManager.playSfx('click');
          audioManager.playHarborVoice('pirate_garrick');
          if (garrickSprite) {
            if (!hasGarrickHd && this.anims.exists('pirate-garrick-taunt')) {
              garrickSprite.play('pirate-garrick-taunt');
              this.time.delayedCall(1200, () => {
                if (garrickSprite.active && this.anims.exists('pirate-garrick-idle')) {
                  garrickSprite.play('pirate-garrick-idle');
                }
              });
            } else {
              this.tweens.add({
                targets: garrickSprite,
                scaleX: garrickSprite.scaleX * 1.05,
                scaleY: garrickSprite.scaleY * 1.05,
                duration: 180,
                yoyo: true,
              });
            }
          }

          // Beat 1: Polite confrontation fails — Garrick mocks the nobles & refuses to give up his map
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Captain Brinehook Garrick • Scourge of Saltport',
            portrait: 'pirate_garrick',
            speakerTone: 'neutral',
            body:
              'Pemberton steps forward with icy composure, demanding the return of House Llew\'s stolen dispatch. Captain Garrick only laughs in his face, slapping a rolled parchment map tucked tightly into his coat belt.\n\n' +
              '"Bahaha!! Look what the tide washed in—three velvet-collared little lords playing hero! You think I\'m scared of a trio of shiny-booted nobles?"\n\n' +
              'Garrick sneers and pats the stolen map smugly: "If highborn lords like you rode all this way begging for this chart, it *must* lead to some mighty important booty! I ain\'t handing it over—so run along home before I toss you off the pier!"',
            actions: [
              {
                label: 'Step Back & Scheme with Your Brothers',
                primary: true,
                onClick: () => startCornerHuddleThenScheme(),
              },
              { label: 'Step Back for Now', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      });

      // Second rowdy pirate inside The Salted Anchor (Barnacle Ned) — clear corner spot, also pickpocketable by Hawke!
      const nedX = 345;
      const nedY = 512;
      this.add.image(nedX, nedY - 2, 'ground_shadow').setScale(0.78, 0.52).setDepth(nedY - 2);
      if (this.textures.exists('harbor_pirate_ned_front')) {
        this.add
          .sprite(nedX, nedY, 'harbor_pirate_ned_front')
          .setOrigin(0.5, 1)
          .setScale(0.255)
          .setDepth(nedY);
      } else if (this.textures.exists('npc_pirate_ned_sheet')) {
        const nedSp = this.add
          .sprite(nedX, nedY, 'npc_pirate_ned_sheet', 0)
          .setOrigin(0.5, 1)
          .setScale(1.0)
          .setDepth(nedY);
        if (this.anims.exists('pirate-ned-idle')) nedSp.play('pirate-ned-idle');
      }
      this.addTag(nedX, nedY - 144, '☠ Barnacle Ned');
      this.interactives.push({
        id: 'salted_anchor_pirate_ned',
        x: nedX,
        y: nedY + 14,
        radius: 102,
        label: 'Speak with Barnacle Ned (Pirate Deckhand)',
        onInteract: () => {
          audioManager.playSfx('click');
          audioManager.playHarborVoice('pirate_mate');
          const pickedNed = gameStore.seenStoryBeats.has('llew_pickpocket_tavern_ned');
          gameEvents.emit('ui:show-dialogue', {
            speaker: 'Barnacle Ned • Garrick\'s Crew',
            portrait: 'pirate_ned',
            speakerTone: 'neutral',
            body:
              'Barnacle Ned flashes a gold-toothed sneer, tossing a stolen silver coin between his knuckles.\n\n' +
              '"Har! Look at the shiny boots on these three! Captain Garrick\'s got the whole harbor jumping—and if you lords try waving those dainty toothpicks in here, you\'ll be swimming back to the mainland!"',
            actions: [
              {
                label: pickedNed ? '✦ Hawke: Pockets Already Empty' : '✦ Hawke: Pickpocket Barnacle Ned!',
                primary: !pickedNed,
                onClick: () => {
                  gameEvents.emit('ui:close-dialogue');
                  openHawkePickpocketMiniGame({
                    id: 'tavern_ned',
                    name: 'Barnacle Ned',
                    role: 'Garrick\'s Deckhand',
                    portraitSrc: 'assets/sprites/portrait_pirate_ned.png',
                    difficulty: 1,
                    coinReward: 75,
                    potions: 1,
                    successQuote:
                      'Hawke winks at Orion as he slips Ned\'s clinking coin pouch away: "Guess he won\'t miss a few stolen sovereigns!"',
                    caughtQuote:
                      'Barnacle Ned jerks his hip back with a hiss: "Hey! Watch where them fancy fingers wander!"',
                  });
                },
              },
              { label: 'Step Back', onClick: () => gameEvents.emit('ui:close-dialogue') },
            ],
          } as DialoguePayload);
        },
      });
    }

    // 4. Extra Rowdy Pirate-Town Tavern Patrons & Lively Ambient Ruckus (cheers, toasts, mug clinks & banter)
    const rowdyPatrons: Array<{
      x: number;
      y: number;
      tex: string;
      frame: number;
      scale: number;
      flip?: boolean;
      sprite?: Phaser.GameObjects.Sprite;
      baseY: number;
    }> = [
      { x: 645, y: 404, tex: 'harbor_pirate_captain_sheet', frame: 14, scale: 0.255, flip: false, baseY: 404 },
      { x: 868, y: 416, tex: 'harbor_redmae_base_front', frame: 0, scale: 0.255, flip: true, baseY: 416 },
    ];
    const chatterSpots: Array<{ x: number; y: number; sprite?: Phaser.GameObjects.Sprite; baseY: number }> = [
      { x: keeperX, y: keeperY - 96, baseY: keeperY },
      { x: bosunX, y: bosunY - 122, baseY: bosunY },
    ];
    for (const p of rowdyPatrons) {
      if (!this.textures.exists(p.tex)) continue;
      this.add.image(p.x, p.y - 2, 'ground_shadow').setScale(0.76, 0.5).setDepth(p.y - 2);
      const sp = this.add
        .sprite(p.x, p.y, p.tex, p.frame)
        .setOrigin(0.5, 0.96)
        .setScale(p.scale)
        .setFlipX(Boolean(p.flip))
        .setDepth(p.y);
      p.sprite = sp;
      this.blockers.push({ x: p.x - 20, y: p.y - 24, w: 40, h: 30 });
      chatterSpots.push({ x: p.x, y: p.y - 128, sprite: sp, baseY: p.y });
    }

    const tavernToasts = [
      '🍻 To fair winds and full nets!',
      '*clink!* Another round, keeper!',
      'Huzzah! Good hand, Trystan!',
      'Aye, pass the spiced rum!',
      '♪ Heave away, haul away! ♪',
      '*clink!* Down the hatch, mates!',
      'Har! Best stew on the coast!',
      'Cheers to Saltport Harbor!',
    ];
    let toastIdx = Math.floor(Math.random() * tavernToasts.length);
    this.time.addEvent({
      delay: 3600,
      loop: true,
      callback: () => {
        if (!this.scene.isActive() || this.exiting || this.dialogueOpen) return;
        const spot = chatterSpots[Math.floor(Math.random() * chatterSpots.length)];
        const line = tavernToasts[toastIdx % tavernToasts.length];
        toastIdx++;
        if (line.includes('*clink*') || line.includes('🍻') || line.includes('Cheers')) {
          audioManager.playTavernClink();
        }
        if (spot.sprite && spot.sprite.active) {
          this.tweens.add({
            targets: spot.sprite,
            y: spot.baseY - 7,
            duration: 140,
            yoyo: true,
            repeat: 1,
            ease: 'Sine.easeOut',
          });
        }
        const bubble = this.add
          .text(spot.x, spot.y, line, {
            fontFamily: "'MedievalSharp', Georgia, serif",
            fontSize: '13px',
            color: '#fff4d4',
            backgroundColor: 'rgba(28, 17, 10, 0.86)',
            padding: { x: 8, y: 4 },
            stroke: '#120a04',
            strokeThickness: 2,
          })
          .setOrigin(0.5, 1)
          .setDepth(900)
          .setAlpha(0);
        this.tweens.add({
          targets: bubble,
          alpha: 1,
          y: spot.y - 12,
          duration: 280,
          ease: 'Sine.easeOut',
          onComplete: () => {
            this.time.delayedCall(1900, () => {
              if (!bubble.active) return;
              this.tweens.add({
                targets: bubble,
                alpha: 0,
                y: bubble.y - 10,
                duration: 360,
                onComplete: () => bubble.destroy(),
              });
            });
          },
        });
      },
    });
  }
}
