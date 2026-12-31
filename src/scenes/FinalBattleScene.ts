import Phaser from 'phaser';
import { audioManager } from '../audio';
import { ensureSceneAssets, registerLoadedAnimations } from '../assetLoader';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import { getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import type { DialoguePayload, PortraitId, SavedLocation } from '../types';

type FacingDirection = 'left' | 'right' | 'up' | 'down';

interface FinalBattleNpc {
  id: string;
  name: string;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  onInteract: () => void;
}

const CHAMBER_W = 2048;
const CHAMBER_H = 1024;

export class FinalBattleScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerFacing: FacingDirection = 'right';
  private moveTarget: { x: number; y: number } | null = null;
  private pendingNpc: FinalBattleNpc | null = null;
  private moveMarker!: Phaser.GameObjects.Arc;
  private promptBanner!: Phaser.GameObjects.Text;
  private npcs: FinalBattleNpc[] = [];
  private dialogueOpen = false;
  private elapsed = 0;
  private postBattleBrentControl = false;
  private postBattleFloorBounds = { minX: 90, maxX: 1180, minY: 260, maxY: 500 };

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
    super({ key: 'FinalBattleScene' });
  }

  public preload(): void {
    ensureSceneAssets(this, ['core', 'PrototypeRealmScene']);
  }

  public create(data?: { spawnX?: number; spawnY?: number; postBattlePart4?: boolean }): void {
    registerLoadedAnimations(this);
    this.dialogueOpen = false;
    this.moveTarget = null;
    this.pendingNpc = null;
    this.npcs = [];
    this.elapsed = 0;
    this.postBattleBrentControl = false;

    if (data?.postBattlePart4) {
      this.runPostBattlePart4();
      return;
    }

    gameStore.sullivanStarlightUnlocked = true;
    gameStore.seenStoryBeats.add('sullivan_starlight_awakened');
    document.getElementById('overworld-hud')?.classList.remove('hidden');
    gameEvents.emit('screen:change', 'playing');
    gameEvents.emit('state:changed');
    gameEvents.emit('ui:dialogue-state', false);
    gameEvents.emit(
      'hud:prompt',
      'Final Battle • Walk: WASD / Arrows • Shift: Run • E / Click: Talk • C: Character Sheet'
    );
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('starlight_sullivan', true);

    this.cameras.main.setBackgroundColor('#120e1e');
    this.cameras.main.setBounds(0, 0, CHAMBER_W, CHAMBER_H);
    this.cameras.main.fadeIn(450, 12, 10, 24);

    const bgKey = this.textures.exists('cloister_central_chamber_open_door')
      ? 'cloister_central_chamber_open_door'
      : 'cloister_central_chamber';
    this.add.image(CHAMBER_W * 0.5, CHAMBER_H * 0.5, bgKey).setDisplaySize(CHAMBER_W, CHAMBER_H).setDepth(0);

    // Subtle astral chamber pulse & boiling Memory Wisps
    const roomPulse = this.add
      .rectangle(CHAMBER_W * 0.5, CHAMBER_H * 0.5, CHAMBER_W, CHAMBER_H, 0x5c72e8, 0.14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(420);
    this.tweens.add({
      targets: roomPulse,
      alpha: { from: 0.09, to: 0.24 },
      duration: 2400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const wispPalette = [0x6e8cff, 0x9b7aff, 0xb8cbff, 0xfff0b8];
    this.time.addEvent({
      delay: 75,
      loop: true,
      callback: () => {
        if (!this.scene.isActive('FinalBattleScene')) return;
        const wx = Phaser.Math.FloatBetween(300, 1740);
        const wy = Phaser.Math.FloatBetween(520, 980);
        const tex = Math.random() < 0.55 ? 'memory_wisp' : 'sparkle_star';
        const tint = wispPalette[Math.floor(Math.random() * wispPalette.length)];
        const wisp = this.add
          .image(wx, wy, tex)
          .setDepth(520)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(tint)
          .setScale(Phaser.Math.FloatBetween(0.32, 0.78))
          .setAlpha(0.85);
        this.tweens.add({
          targets: wisp,
          x: wx + Phaser.Math.FloatBetween(-55, 55),
          y: wy - Phaser.Math.FloatBetween(90, 210),
          scale: 0.08,
          alpha: 0,
          duration: Phaser.Math.Between(1100, 1900),
          ease: 'Sine.easeOut',
          onComplete: () => wisp.destroy(),
        });
      },
    });

    this.moveMarker = this.add
      .circle(0, 0, 15, 0xc8e4ff, 0.28)
      .setStrokeStyle(2, 0x9ac6ff, 0.9)
      .setVisible(false)
      .setDepth(6);

    // Place all 7 party/Nick characters on the marble floor facing right, plus Graham Greaves
    this.spawnChamberNpcs();

    const startX = Phaser.Math.Clamp(data?.spawnX ?? 880, 260, 1780);
    const startY = Phaser.Math.Clamp(data?.spawnY ?? 815, 730, 990);
    this.playerShadow = this.add
      .image(startX, startY - 2, 'ground_shadow')
      .setScale(0.95, 0.65)
      .setDepth(startY - 1);
    const initTex = this.textures.exists('sullivan_starlight_stand_east')
      ? 'sullivan_starlight_stand_east'
      : 'sullivan_starlight_ref';
    this.player = this.add
      .sprite(startX, startY, initTex)
      .setOrigin(0.5, 1)
      .setDepth(startY)
      .setScale(148 / 244);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

    this.promptBanner = this.add
      .text(0, 0, '', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff4d2',
        backgroundColor: 'rgba(18, 14, 34, 0.88)',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5, 1)
      .setDepth(2200)
      .setVisible(false);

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

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dialogueOpen) return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      let clickedNpc: FinalBattleNpc | null = null;
      let bestDist = 78;
      for (const npc of this.npcs) {
        const d = Phaser.Math.Distance.Between(wp.x, wp.y, npc.x, npc.y - 54);
        if (d < bestDist) {
          bestDist = d;
          clickedNpc = npc;
        }
      }
      if (clickedNpc) {
        const distPlayer = Phaser.Math.Distance.Between(this.player.x, this.player.y, clickedNpc.x, clickedNpc.y);
        if (distPlayer <= 135) {
          clickedNpc.onInteract();
        } else {
          gameEvents.emit('hud:prompt', `Move closer to talk to ${clickedNpc.name}.`);
        }
      }
    });
  }

  public getSaveLocationSnapshot(): SavedLocation {
    return {
      scene: 'PrototypeRealmScene',
      prototypeRealmId: 'sunken_cloister',
      prototypeRoomId: 'cloister_central_chamber',
      x: Math.round(this.player?.x ?? 940),
      y: Math.round(this.player?.y ?? 875),
      facing: this.playerFacing,
    };
  }

  private clampToFloor(x: number, y: number): { x: number; y: number } {
    if (this.postBattleBrentControl) {
      return {
        x: Phaser.Math.Clamp(x, this.postBattleFloorBounds.minX, this.postBattleFloorBounds.maxX),
        y: Phaser.Math.Clamp(y, this.postBattleFloorBounds.minY, this.postBattleFloorBounds.maxY),
      };
    }
    return {
      x: Phaser.Math.Clamp(x, 260, 1780),
      y: Phaser.Math.Clamp(y, 730, 990),
    };
  }

  private spawnChamberNpcs(): void {
    const postScaleMult = 1.42;
    const opaqueHeights: Record<string, number> = {
      pemberton: 504,
      orion: 485,
      hawke: 438,
      hawke_travel: 438,
      lady_llew_front: 542,
      npc_lady_llew_walk: 502,
      brent: 496,
      brent_walk: 489,
      path_dunning: 492,
      path_walk: 487,
    };

    const addPartyNpc = (
      id: string,
      name: string,
      x: number,
      y: number,
      texKey: string,
      targetH: number,
      flipX: boolean,
      walkAnimKey: string | undefined,
      onInteract: () => void
    ) => {
      this.add.image(x, y - 2, 'ground_shadow').setScale(0.75 * postScaleMult, 0.48 * postScaleMult).setDepth(y - 1);
      const sp = this.add.sprite(x, y, texKey).setOrigin(0.5, 1).setDepth(y).setFlipX(flipX);
      if (walkAnimKey && this.anims.exists(walkAnimKey)) {
        sp.play(walkAnimKey);
        sp.anims.stop();
        sp.setOrigin(0.5, 1).setFlipX(flipX);
      }
      sp.setScale(targetH / Math.max(1, opaqueHeights[texKey] ?? 500));
      sp.setInteractive({ useHandCursor: true });
      this.npcs.push({ id, name, x, y, sprite: sp, onInteract });
    };

    // Hurt Nick in the back on the marble floor
    const nickX = 380;
    const nickY = 845;
    this.add.image(nickX, nickY - 2, 'ground_shadow').setDepth(nickY - 1).setScale(1.35, 0.9);
    const kneelingTex = this.textures.exists('hurt_kneeling_nick_sprite')
      ? 'hurt_kneeling_nick_sprite'
      : 'nick_revealed';
    const nickSp = this.add
      .image(nickX, nickY, kneelingTex)
      .setOrigin(0.5, 1)
      .setDepth(nickY)
      .setScale(kneelingTex === 'hurt_kneeling_nick_sprite' ? 0.215 : 0.28)
      .setInteractive({ useHandCursor: true });
    this.npcs.push({
      id: 'nick',
      name: 'Nick',
      x: nickX,
      y: nickY,
      sprite: nickSp,
      onInteract: () =>
        this.showSequence([
          {
            speaker: 'Nick',
            portrait: 'nick_revealed',
            body: '"Heh... maybe it\'s time to pass the torch to the new guard after all. Go show him what you\'re made of, Sullivan. We\'re all behind you."',
          },
        ]),
    });

    // Lady Llew back near Nick
    const ladyTex = this.textures.exists('npc_lady_llew_walk') ? 'npc_lady_llew_walk' : 'lady_llew_front';
    addPartyNpc(
      'lady_llew',
      'Lady Llew',
      415,
      765,
      ladyTex,
      Math.round(102 * postScaleMult),
      false,
      ladyTex === 'npc_lady_llew_walk' ? 'lady-llew-walk' : undefined,
      () =>
        this.showSequence([
          {
            speaker: 'Lady Elenora Llew',
            portrait: 'lady_llew',
            body: '"Go give Greaves a piece of my mind, Sullivan—just... not literally, if you please. I\'ve had quite enough of him stealing my memories."',
          },
        ])
    );

    // Path
    addPartyNpc('path', 'Path', 545, 775, 'path_dunning', Math.round(106 * postScaleMult), false, undefined, () =>
      this.showSequence([
        {
          speaker: 'Path Dunning',
          portrait: 'path',
          body: '"I\'ve never felt magic like that in my life! Whatever happens next, our strength is right here with you."',
        },
      ])
    );

    // Brent
    addPartyNpc('brent', 'Brent', 535, 865, 'brent', Math.round(98 * postScaleMult), false, undefined, () =>
      this.showSequence([
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: '"Hah... I always knew you were hiding real power behind that quiet act! But this? You\'re incredible!"',
        },
      ])
    );

    // Hawke (with Pemberton chiming in)
    const hawkeTex = this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';
    addPartyNpc('hawke', 'Hawke', 495, 945, hawkeTex, Math.round(88 * postScaleMult), true, undefined, () =>
      this.showSequence([
        {
          speaker: 'Hawke Llew',
          portrait: 'hawke',
          body: '"Alright, hold on! How do I learn to float and glow like that?! You\'re teaching me that trick the second we get out of here!"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: '"Be careful what you wish for, Hawke. Power like that has a weight few of us can endure."',
        },
      ])
    );

    // Pemberton
    addPartyNpc('pemberton', 'Pemberton', 665, 820, 'pemberton', Math.round(104 * postScaleMult), true, undefined, () =>
      this.showSequence([
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: '"A remarkable lesson. Watch closely though. This student still intends to surpass his teacher before all is said and done."',
        },
      ])
    );

    // Orion
    addPartyNpc('orion', 'Orion', 655, 930, 'orion', Math.round(106 * postScaleMult), true, undefined, () =>
      this.showSequence([
        {
          speaker: 'Orion Llew',
          portrait: 'orion',
          body: '"Did you see that light?! You\'re floating and shining like a living constellation! Go flatten him already!"',
        },
      ])
    );

    // Graham Greaves (talking to Graham begins the next phase of the Final Battle)
    const grayX = 1420;
    const grayY = 850;
    this.add.image(grayX, grayY - 2, 'ground_shadow').setDepth(grayY - 1).setScale(1.45, 0.95);
    const grayGlow = this.add
      .image(grayX, grayY - 58, 'soft_glow')
      .setDepth(grayY - 2)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(0x6e88ff)
      .setScale(1.4)
      .setAlpha(0.55);
    this.tweens.add({
      targets: grayGlow,
      alpha: { from: 0.38, to: 0.78 },
      scale: { from: 1.25, to: 1.65 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const grayTex = this.textures.exists('edmund_battle_left')
      ? 'edmund_battle_left'
      : this.textures.exists('younger_gray_idle')
        ? 'younger_gray_idle'
        : 'gray';
    const graySp = this.add
      .sprite(grayX, grayY, grayTex)
      .setOrigin(0.5, 1)
      .setDepth(grayY)
      .setScale(grayTex === 'edmund_battle_left' ? 0.33 : 0.39)
      .setInteractive({ useHandCursor: true });
    if (grayTex === 'edmund_battle_left' && this.anims.exists('edmund-battle-idle')) {
      graySp.play('edmund-battle-idle', true);
    }
    this.npcs.push({
      id: 'graham',
      name: 'Graham Greaves',
      x: grayX,
      y: grayY,
      sprite: graySp,
      onInteract: () => this.beginGrahamConfrontation(),
    });
  }

  private beginGrahamConfrontation(): void {
    this.showSequence(
      [
        {
          speaker: 'Graham Greaves',
          portrait: 'gray',
          body: '"A mere upstart, daring to steal the power I have spent centuries gathering? How utterly like you, Sullivan. Always taking what does not belong to you. Those memories are not yours to wield!"',
        },
        {
          speaker: 'Sullivan • Astral Remnant',
          portrait: 'sullivan_starlight',
          body: '"They were not stolen, Graham. They answered Morwen\'s call of their own free will! And I will use every spark of their light to mend the rip in the veil you have been endlessly inflicting."',
        },
        {
          speaker: 'Graham Greaves',
          portrait: 'gray',
          body: '"Enough! This is my domain, built stone by stone and century by century. I will never allow you to tear away everything I have forged!"',
        },
      ],
      () => this.playFinalBattle2Sequence()
    );
  }

  private playFinalBattle2Sequence(): void {
    this.dialogueOpen = true;
    const cam = this.cameras.main;
    const grayNpc = this.npcs.find((n) => n.id === 'graham');
    const brentNpc = this.npcs.find((n) => n.id === 'brent');
    const pathNpc = this.npcs.find((n) => n.id === 'path');
    const pemNpc = this.npcs.find((n) => n.id === 'pemberton');
    const orionNpc = this.npcs.find((n) => n.id === 'orion');
    const hawkeNpc = this.npcs.find((n) => n.id === 'hawke');
    const graySp = grayNpc?.sprite as Phaser.GameObjects.Sprite | undefined;

    // Step 2: Pause 2 seconds after the previous exchange
    this.time.delayedCall(2000, () => {
      if (!this.scene.isActive('FinalBattleScene')) return;
      // Step 3: 4-second dramatic transformation — room rumbles, flashes, and wisps are drawn into Graham
      cam.shake(2600, 0.012);
      cam.flash(550, 140, 110, 255);
      audioManager.playSfx('ward');
      audioManager.playSfx('nick_arcana_burst');

      if (graySp) {
        const gx = graySp.x;
        const gy = graySp.y;
        const ringA = this.add
          .image(gx, gy - 70, this.textures.exists('veiled_rune_ring') ? 'veiled_rune_ring' : 'soft_glow')
          .setDepth(1395)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x7b5cff)
          .setScale(0.35)
          .setAlpha(0.92);
        this.tweens.add({
          targets: ringA,
          scale: 2.2,
          angle: 280,
          alpha: 0,
          duration: 3600,
          ease: 'Cubic.easeOut',
          onComplete: () => ringA.destroy(),
        });
        const ringB = this.add
          .image(gx, gy - 70, this.textures.exists('veiled_rune_ring') ? 'veiled_rune_ring' : 'soft_glow')
          .setDepth(1395)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xd8c6ff)
          .setScale(0.25)
          .setAlpha(0.88);
        this.tweens.add({
          targets: ringB,
          scale: 1.7,
          angle: -240,
          alpha: 0,
          duration: 3400,
          ease: 'Cubic.easeOut',
          onComplete: () => ringB.destroy(),
        });

        const wispInwardTimer = this.time.addEvent({
          delay: 60,
          repeat: 38,
          callback: () => {
            if (!this.scene.isActive('FinalBattleScene')) return;
            for (let k = 0; k < 3; k++) {
              const ang = Math.random() * Math.PI * 2;
              const dist = Phaser.Math.Between(180, 520);
              const tex = Math.random() < 0.6 ? 'memory_wisp' : 'sparkle_star';
              const stream = this.add
                .image(gx + Math.cos(ang) * dist, gy - 68 + Math.sin(ang) * dist * 0.55, tex)
                .setDepth(1400)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setTint(k === 0 ? 0x7b5cff : k === 1 ? 0xd8c6ff : 0x5c7cfa)
                .setScale(Phaser.Math.FloatBetween(0.28, 0.56))
                .setAlpha(0.95);
              this.tweens.add({
                targets: stream,
                x: gx,
                y: gy - 72,
                scale: 0.08,
                alpha: 0,
                duration: Phaser.Math.Between(650, 1050),
                ease: 'Cubic.easeIn',
                onComplete: () => stream.destroy(),
              });
            }
          },
        });

        // Step 4: Transform Graham's sprite at 2.4s to larger scale + pulsing glows/effects + knock Sullivan back + transform SFX
        this.time.delayedCall(2400, () => {
          wispInwardTimer.remove(false);
          if (!this.scene.isActive('FinalBattleScene')) return;
          audioManager.playVeiledTransform();
          cam.flash(850, 210, 195, 255);
          // Slight knockback on Sullivan from the transformation shockwave
          const knockX = Math.max(460, this.player.x - 75);
          this.tweens.add({
            targets: [this.player, this.playerShadow],
            x: knockX,
            duration: 320,
            ease: 'Quad.easeOut',
          });
          if (this.anims.exists('transformed-gray-boss-idle')) {
            graySp.play('transformed-gray-boss-idle', true);
            graySp.setFlipX(false).setScale(184 / 441);
          } else if (this.textures.exists('transformed_gray_boss_ref')) {
            graySp.setTexture('transformed_gray_boss_ref').setFlipX(false).setScale(184 / 441);
          }
          // Persistent pulsing abyssal aura, rotating rune ring, and rising starlight sparks around Transformed Graham
          const grayPulse = this.add
            .image(gx, gy - 78, 'soft_glow')
            .setDepth(gy - 2)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(0x7b5cff)
            .setScale(2.1)
            .setAlpha(0.65);
          this.tweens.add({
            targets: grayPulse,
            scale: { from: 1.85, to: 2.55 },
            alpha: { from: 0.45, to: 0.85 },
            duration: 1100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
          const grayRune = this.add
            .image(gx, gy - 76, this.textures.exists('veiled_rune_ring') ? 'veiled_rune_ring' : 'soft_glow')
            .setDepth(gy - 1)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(0xb8a0ff)
            .setScale(0.72)
            .setAlpha(0.78);
          this.tweens.add({
            targets: grayRune,
            angle: 360,
            duration: 4200,
            repeat: -1,
            ease: 'Linear',
          });
          this.time.addEvent({
            delay: 140,
            loop: true,
            callback: () => {
              if (!this.scene.isActive('FinalBattleScene')) return;
              const sx = gx + Phaser.Math.Between(-56, 56);
              const sy = gy - Phaser.Math.Between(16, 130);
              const sp = this.add
                .image(sx, sy, 'sparkle_star')
                .setDepth(gy + 2)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setTint(Math.random() < 0.5 ? 0x7b5cff : 0xd8c6ff)
                .setScale(Phaser.Math.FloatBetween(0.18, 0.34))
                .setAlpha(0.9);
              this.tweens.add({
                targets: sp,
                y: sy - Phaser.Math.Between(36, 72),
                alpha: 0,
                scale: 0.04,
                duration: 720,
                ease: 'Cubic.easeOut',
                onComplete: () => sp.destroy(),
              });
            },
          });

          // Step 5: Brent expresses surprise & fear and steps forward behind Sullivan (upper floor above dialogue box)
          this.time.delayedCall(1600, () => {
            if (!this.scene.isActive('FinalBattleScene')) return;
            const stepForward = (
              npc: FinalBattleNpc | undefined,
              tx: number,
              ty: number,
              walkAnim?: string,
              flipX = false
            ) => {
              if (!npc) return;
              const sp = npc.sprite as Phaser.GameObjects.Sprite;
              if (walkAnim && this.anims.exists(walkAnim)) sp.play(walkAnim, true);
              sp.setFlipX(flipX);
              this.tweens.add({
                targets: sp,
                x: tx,
                y: ty,
                duration: 620,
                ease: 'Sine.easeInOut',
                onUpdate: () => sp.setDepth(sp.y),
                onComplete: () => {
                  sp.anims.stop();
                  if (npc.id === 'brent' && this.textures.exists('brent')) sp.setTexture('brent');
                  else if (npc.id === 'path' && this.textures.exists('path_dunning')) sp.setTexture('path_dunning');
                  npc.x = tx;
                  npc.y = ty;
                },
              });
            };

            stepForward(brentNpc, 815, 745, 'brent-walk', false);
            this.showSequence(
              [
                {
                  speaker: 'Brent Branwen',
                  portrait: 'brent',
                  body: '"By the light! Look at what Greaves is turning into! Sullivan, you\'re crazy if you think we\'re letting you face that alone!"',
                },
              ],
              () => {
                // Step 6: Path and Pemberton step forward behind Sullivan
                stepForward(pathNpc, 755, 785, 'path-walk', false);
                stepForward(pemNpc, 825, 820, undefined, true);
                this.showSequence(
                  [
                    {
                      speaker: 'Path Dunning',
                      portrait: 'path',
                      body: '"Count me in! You stood by us through everything. Now it\'s our turn to stand behind you!"',
                    },
                    {
                      speaker: 'Pemberton Llew',
                      portrait: 'pemberton',
                      body: '"You should not march into the storm without your Hearthguard. Orion! Hawke! Form up! Let\'s show Greaves what House Llew is made of!"',
                    },
                    {
                      speaker: 'Orion Llew',
                      portrait: 'orion',
                      body: '"Heck yeah! Now THAT is a fight worth writing home about!"',
                    },
                    {
                      speaker: 'Hawke Llew',
                      portrait: 'hawke',
                      body: '"Try not to hog all the glory, big brother! Let\'s bring this archmage down together!"',
                    },
                  ],
                  () => {
                    stepForward(orionNpc, 680, 820, undefined, true);
                    stepForward(hawkeNpc, 675, 755, undefined, true);
                    this.showSequence(
                      [
                        {
                          speaker: 'Sullivan • Astral Remnant',
                          portrait: 'sullivan_starlight',
                          body: '"...Thank you, all of you. Even after everything you\'ve discovered about me, you still choose to stand beside me. Let\'s end this together."',
                        },
                        {
                          speaker: 'Graham Greaves',
                          portrait: 'transformed_gray',
                          body: '"Touchingly pathetic. Enough of your noble speeches! Come and face the weight of centuries!"',
                        },
                      ],
                      () => {
                        if (!this.scene.isActive('FinalBattleScene')) return;
                        this.dialogueOpen = true;
                        gameStore.seenStoryBeats.add('final_battle_gray_transforms_seen');
                        document.getElementById('overworld-hud')?.classList.add('hidden');
                        gameEvents.emit('ui:dialogue-state', true);
                        gameEvents.emit('ui:play-cutscene', {
                          noAutoSplit: true,
                          finishLabel: 'Enter Battle',
                          panels: [
                            {
                              image: 'assets/backgrounds/cutscene_gray_transforms.jpeg',
                              chapter: 'Final Battle • The Unbound Veil',
                              speaker: 'Graham Greaves',
                              portrait: 'transformed_gray',
                              text: '"You cling so fiercely to your oaths, your steel, and your little borrowed light. Let the echoes of the veil strip every illusion away and show you the true nature of what you are!"',
                            },
                            {
                              image: 'assets/backgrounds/cutscene_gray_transforms.jpeg',
                              chapter: 'Final Battle • The Unbound Veil',
                              speaker: 'Graham Greaves',
                              portrait: 'transformed_gray',
                              text: '"Come, then! All six of you! Let us test whether your courage holds fast when the skyscape remembers its grief!"',
                            },
                          ],
                          onComplete: () => {
                            if (!this.scene.isActive('FinalBattleScene')) return;
                            this.launchFullScreenBattleTransition();
                          },
                        });
                      }
                    );
                  }
                );
              }
            );
          });
        });
      }
    });
  }

  private launchFullScreenBattleTransition(): void {
    this.dialogueOpen = true;
    const cam = this.cameras.main;
    const cx = cam.width * 0.5;
    const cy = cam.height * 0.5;
    audioManager.playVeiledTransform();

    // Full-screen dramatic battle transition: expanding rune rings + radial light streaks + bright flash
    for (let i = 0; i < 3; i++) {
      const ring = this.add
        .image(cx, cy, this.textures.exists('veiled_rune_ring') ? 'veiled_rune_ring' : 'soft_glow')
        .setScrollFactor(0)
        .setDepth(4500)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(i === 0 ? 0xffffff : i === 1 ? 0x8eaaff : 0xff4a6e)
        .setScale(0.2)
        .setAlpha(0.95);
      this.tweens.add({
        targets: ring,
        scale: 6.5 + i * 1.4,
        angle: i % 2 === 0 ? 220 : -220,
        alpha: 0,
        delay: i * 110,
        duration: 950,
        ease: 'Cubic.easeOut',
      });
    }
    const veil = this.add
      .rectangle(cx, cy, cam.width + 80, cam.height + 80, 0xe8efff, 0)
      .setScrollFactor(0)
      .setDepth(4600);
    this.tweens.add({
      targets: veil,
      alpha: 1,
      duration: 900,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        gameStore.prepareFinalBattleSixParty();
        this.scene.start('BattleScene', {
          enemyKind: 'transformed_gray',
          forcedEnemyLevel: 20,
          finalBattleSixParty: true,
          returnPrototypeRealm: {
            realmId: 'sunken_cloister',
            roomId: 'cloister_central_chamber',
            x: 940,
            y: 875,
            battleBgKey: 'dream_skyscape_battle_bg_sheet',
          },
        });
      },
    });
  }

  private runPostBattlePart4(): void {
    this.dialogueOpen = true;
    gameEvents.emit('screen:change', 'playing');
    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', true);
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('gray_stronghold', true);

    const w = this.scale.width;
    const h = this.scale.height;
    this.cameras.main.setBackgroundColor('#0d0a1a');
    this.cameras.main.setBounds(0, 0, w, h);
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.fadeIn(450, 12, 10, 24);

    // Helper controls for post-battle free-roam
    this.moveMarker = this.add.circle(0, 0, 6, 0xffffff, 0).setVisible(false);
    this.promptBanner = this.add
      .text(0, 0, '', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff4d2',
        backgroundColor: 'rgba(18, 14, 34, 0.88)',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5, 1)
      .setDepth(2200)
      .setVisible(false);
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
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dialogueOpen || !this.postBattleBrentControl) return;
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      let clickedNpc: FinalBattleNpc | null = null;
      let bestDist = 90;
      for (const npc of this.npcs) {
        const d = Phaser.Math.Distance.Between(wp.x, wp.y, npc.x, npc.y - 60);
        if (d < bestDist) {
          bestDist = d;
          clickedNpc = npc;
        }
      }
      if (clickedNpc) {
        const distPlayer = Phaser.Math.Distance.Between(this.player.x, this.player.y, clickedNpc.x, clickedNpc.y);
        if (distPlayer <= 165) {
          clickedNpc.onInteract();
        } else {
          gameEvents.emit('hud:prompt', `Move closer to talk to ${clickedNpc.name}.`);
        }
      }
    });

    // 6. Dream Skyscape background
    if (this.textures.exists('dream_skyscape_battle_bg_sheet')) {
      const bg = this.add
        .sprite(w * 0.5, h * 0.5, 'dream_skyscape_battle_bg_sheet')
        .setDisplaySize(w, h)
        .setDepth(0);
      if (this.anims.exists('dream-skyscape-bg-loop')) {
        bg.play('dream-skyscape-bg-loop');
      }
    }

    const opaqueHeights: Record<string, number> = {
      pemberton: 504,
      pemberton_crimson_unarmed_right: 500,
      pemberton_crimson_front: 500,
      orion: 485,
      hawke: 438,
      hawke_travel: 438,
      lady_llew_front: 542,
      npc_lady_llew_walk: 502,
      brent: 496,
      brent_walk: 489,
      path_dunning: 492,
      path_walk: 487,
      sullivan_starlight_stand_east: 244,
      npc_nick_revealed: 500,
    };

    const floorY = Math.round(h * 0.47);
    const placeHero = (
      x: number,
      y: number,
      tex: string,
      targetH: number,
      flipX = false,
      anim?: string
    ): Phaser.GameObjects.Sprite => {
      this.add.image(x, y - 2, 'ground_shadow').setDepth(y - 1).setScale(0.9, 0.58);
      const sp = this.add
        .sprite(x, y, tex)
        .setOrigin(0.5, 1)
        .setDepth(y)
        .setFlipX(flipX);
      if (anim && this.anims.exists(anim)) {
        sp.play(anim);
        sp.anims.stop();
        sp.setOrigin(0.5, 1).setFlipX(flipX);
      }
      const hPx = opaqueHeights[tex] ?? (sp.height || 200);
      sp.setScale(targetH / Math.max(1, hPx));
      return sp;
    };

    // Place all 6 party members standing still, facing right, uniformly scaled up in the middle of the platform
    const unitScale = 1.38;
    const pathSp = placeHero(w * 0.14, floorY - 38, 'path_dunning', Math.round(114 * unitScale), false);
    const brentShadow = this.add
      .image(w * 0.22, floorY + 12, 'ground_shadow')
      .setDepth(floorY + 13)
      .setScale(0.9, 0.58);
    const brentSp = this.add
      .sprite(w * 0.22, floorY + 14, 'brent')
      .setOrigin(0.5, 1)
      .setDepth(floorY + 14)
      .setFlipX(false);
    brentSp.setScale(Math.round(124 * unitScale) / 496);
    const pemTex = this.textures.exists('pemberton_crimson_unarmed_right')
      ? 'pemberton_crimson_unarmed_right'
      : this.textures.exists('pemberton_crimson_front')
        ? 'pemberton_crimson_front'
        : 'pemberton';
    const pemSp = placeHero(w * 0.30, floorY - 22, pemTex, Math.round(134 * unitScale), pemTex === 'pemberton');
    const orionSp = placeHero(w * 0.10, floorY + 64, 'orion', Math.round(136 * unitScale), true);
    const hawkeTex = this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';
    const hawkeSp = placeHero(w * 0.20, floorY + 78, hawkeTex, Math.round(128 * unitScale), true);

    const sulTex = this.textures.exists('sullivan_starlight_stand_east')
      ? 'sullivan_starlight_stand_east'
      : 'sullivan_starlight_ref';
    const sulSp = placeHero(w * 0.40, floorY + 18, sulTex, Math.round(138 * unitScale), false);

    // Morwen (less ghostly here—near-solid presence) between party and Graham, scaled to party height
    const morwenX = w * 0.56;
    const morwenY = floorY + 12;
    const morwenGlow = this.textures.exists('soft_glow')
      ? this.add
          .image(morwenX, morwenY - 78, 'soft_glow')
          .setDepth(morwenY - 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xd8e8ff)
          .setScale(1.6)
          .setAlpha(0.45)
      : null;
    const morwenSp = this.add
      .image(morwenX, morwenY, this.textures.exists('morwen') ? 'morwen' : 'portrait_morwen')
      .setOrigin(0.5, 1)
      .setDepth(morwenY)
      .setScale((118 * unitScale) / 460)
      .setAlpha(0.95);

    // Graham Greaves kneeling in transformed_gray_hurt_sprite on the right
    const grayX = w * 0.76;
    const grayY = floorY + 18;
    this.add.image(grayX, grayY - 2, 'ground_shadow').setDepth(grayY - 1).setScale(1.65, 0.95);
    const grayTex = this.textures.exists('transformed_gray_hurt_sprite')
      ? 'transformed_gray_hurt_sprite'
      : 'transformed_gray_boss_ref';
    const graySp = this.add
      .sprite(grayX, grayY, grayTex)
      .setOrigin(0.5, 1)
      .setDepth(grayY)
      .setFlipX(false);
    graySp.setScale((150 * unitScale) / (graySp.height || 640));

    // Step 7-14 conversation (delayed slightly so screen:change & fadeIn settle cleanly)
    this.time.delayedCall(350, () => {
      if (!this.scene.isActive('FinalBattleScene')) return;
      document.getElementById('overworld-hud')?.classList.add('hidden');
      document.getElementById('battle-hud')?.classList.add('hidden');
      this.showSequence(
        [
          {
            speaker: 'Hawke Llew',
            portrait: 'hawke',
            body: '"Are you serious? After everything he’s done—stealing memories, trapping my mother, turning our own shadows against us! You want us to just stand here and let them talk?"',
          },
          {
            speaker: 'Orion Llew',
            portrait: 'orion',
            body: '"Hawke’s right to be furious, Sullivan. One flicker of his fingers and this whole skyscape could come down on our heads."',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: '"Wait... look at Morwen. She isn’t flickering like a memory anymore! She’s truly here. If she’s asking us to wait, there has to be a reason."',
          },
          {
            speaker: 'Sullivan',
            portrait: 'sullivan',
            body: '"Lower your weapons... just for a moment. I will answer for Graham if he moves against us. Let her speak."',
          },
        ],
        () => {
          if (!this.scene.isActive('FinalBattleScene')) return;
          morwenSp.setFlipX(true);
          this.showSequence(
            [
              {
                speaker: 'Graham Greaves',
                portrait: 'transformed_gray',
                body: '"M-Morwen...? How are you standing here? Have the memories truly given you back to me?"',
              },
        {
          speaker: 'Morwen',
          portrait: 'morwen',
          body: '"Papa... please, listen to me. When I Gifted Sullivan my light all those many years ago, it was my choice. Not a trick, and never a manipulation."',
        },
        {
          speaker: 'Morwen',
          portrait: 'morwen',
          body: '"We were young. We loved each other deeply. We still do. We had plans for a life together, for a family... and you were always part of that family in my heart."',
        },
        {
          speaker: 'Graham Greaves',
          portrait: 'transformed_gray',
          body: '"...Your choice? All these centuries, I believed that non-Veiled lordling had taken your heart with his sweet lies. After you were lost to me, I swore no Veiled soul would ever be hunted and Hollowed again as you were. I would tear open the Veil, bring the non-Veiled into the fold, and force this world to finally understand."',
        },
        {
          speaker: 'Morwen',
          portrait: 'morwen',
          body: '"Listen to yourself. Is that truly what you want of the world? The man that I remember would never have forced that kind of pain on others. Especially not in my name."',
        },
        {
          speaker: 'Morwen',
          portrait: 'morwen',
          body: '"And while you searched in bitterness, Sullivan was bound by the very same vow. He left his homeland to find any cure that could restore me and his family."',
        },
        {
          speaker: 'Sullivan',
          portrait: 'sullivan',
          body: '"Every road ended in ash, Graham. Coming home empty-handed... not even knowing if a single ember of Morwen still remained... it afflicted me in a way no curse ever could."',
        },
        {
          speaker: 'Graham Greaves',
          portrait: 'transformed_gray',
          body: '"...So that is why you finally returned to the Moors. The moment word reached me that you were sighted, I placed a Warden’s bounty on your head without a second thought. Though I am not ready to forgive you, Sullivan... perhaps I judged your silence too quickly."',
        },
        {
          speaker: 'Orion Llew',
          portrait: 'orion',
          body: '"Funny how fast a tyrant grows a conscience the moment he’s the one down on his knees."',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hawke',
          body: '"Yeah. Convenient timing, Greaves. It\'s a little late for apologies after you dragged half the realm into your nightmare."',
        },
      ],
      () => {
        if (!this.scene.isActive('FinalBattleScene')) return;
        // Steps 15-16: Skyscape shakes violently for 3s, Crimson Dusk erupts & stays red over the whole scene
        audioManager.playBgm('greaves_binding', true);
        this.cameras.main.shake(3000, 0.016);
        this.cameras.main.flash(480, 220, 28, 52);
        audioManager.playDeepRumble();
        const darkVignette = this.add
          .rectangle(w * 0.5, h * 0.5, w, h, 0x0b020c, 1)
          .setDepth(650)
          .setAlpha(0);
        const crimsonSky = this.add
          .rectangle(w * 0.5, h * 0.5, w, h, 0x9e0f24, 1)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setDepth(651)
          .setAlpha(0);
        const crimsonAdd = this.add
          .rectangle(w * 0.5, h * 0.5, w, h, 0xc41834, 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(652)
          .setAlpha(0);
        this.tweens.add({ targets: crimsonSky, alpha: 0.72, duration: 1400, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: crimsonAdd, alpha: 0.22, duration: 1400, ease: 'Sine.easeInOut' });
        this.tweens.add({ targets: darkVignette, alpha: 0.34, duration: 1400, ease: 'Sine.easeInOut' });

        let pemBleeding = false;

        // Continuous intimidating Crimson Dusk, darkness, and Veil dissolution particles (deliberate pace)
        const duskTimer = this.time.addEvent({
          delay: 125,
          loop: true,
          callback: () => {
            if (!this.scene.isActive('FinalBattleScene')) return;
            const bleedTargets = [
              { x: sulSp.x, y: sulSp.y - 88, tint: 0xff4568 },
              { x: graySp.x, y: graySp.y - 92, tint: 0xc95cff },
            ];
            if (pemBleeding) {
              bleedTargets.push({ x: pemSp.x, y: pemSp.y - 72, tint: 0xff264a });
            }
            // Energy tearing out of Sullivan, Graham (and Pemberton once he kneels)
            for (const target of bleedTargets) {
              const p = this.add
                .image(
                  target.x + Phaser.Math.FloatBetween(-28, 28),
                  target.y + Phaser.Math.FloatBetween(-24, 24),
                  Math.random() < 0.5 ? 'memory_wisp' : 'sparkle_star'
                )
                .setDepth(665)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setTint(target.tint)
                .setScale(Phaser.Math.FloatBetween(0.5, 0.95))
                .setAlpha(0.92);
              this.tweens.add({
                targets: p,
                x: p.x + Phaser.Math.FloatBetween(-65, 65),
                y: p.y - Phaser.Math.FloatBetween(55, 130),
                alpha: 0,
                scale: 0.15,
                duration: 1550,
                ease: 'Sine.easeOut',
                onComplete: () => p.destroy(),
              });
            }
            // Sweeping crimson memory wisps & dark shadow motes across the skyscape
            const isDark = Math.random() < 0.42;
            const sx = Phaser.Math.FloatBetween(0, w);
            const sy = Phaser.Math.FloatBetween(h * 0.08, h * 0.72);
            const flow = this.add
              .image(sx, sy, isDark ? 'soft_glow' : 'memory_wisp')
              .setDepth(isDark ? 655 : 660)
              .setBlendMode(isDark ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
              .setTint(isDark ? 0x12030e : Math.random() < 0.5 ? 0xff2e54 : 0x9b4dff)
              .setScale(Phaser.Math.FloatBetween(isDark ? 0.9 : 0.45, isDark ? 1.6 : 0.95))
              .setAlpha(isDark ? 0.55 : 0.85);
            this.tweens.add({
              targets: flow,
              x: sx + Phaser.Math.FloatBetween(-160, 160),
              y: sy - Phaser.Math.FloatBetween(45, 120),
              alpha: 0,
              duration: Phaser.Math.Between(1400, 2100),
              ease: 'Sine.easeOut',
              onComplete: () => flow.destroy(),
            });
          },
        });

        this.time.delayedCall(3000, () => {
          if (!this.scene.isActive('FinalBattleScene')) return;
          // Step 17: Sullivan drops to starlight_sullivan_hurt_kneeling
          if (this.textures.exists('starlight_sullivan_hurt_kneeling')) {
            sulSp.anims?.stop();
            sulSp.setTexture('starlight_sullivan_hurt_kneeling');
            sulSp.setScale((124 * unitScale) / (sulSp.height || 640));
          }
          if (morwenGlow) morwenGlow.setTint(0xff7896);
          if (this.textures.exists('morwen_half_ghost_stand_south')) {
            morwenSp.setTexture('morwen_half_ghost_stand_south');
            morwenSp.setAlpha(0.62);
            morwenSp.setScale((112 * unitScale) / 256);
          }

          this.showSequence(
            [
              {
                speaker: 'Sullivan',
                portrait: 'sullivan',
                body: '"Ghhk—! The sky—my head! This isn’t an ordinary Crimson Dusk! The Veil itself is tearing wide open!"',
              },
              {
                speaker: 'Graham Greaves',
                portrait: 'transformed_gray',
                body: '"Aaargh...! I can’t stop it—this is no longer within my control!"',
              },
              {
                speaker: 'Brent Branwen',
                portrait: 'brent',
                body: '"Their light—it’s bleeding right out of them! It’s going to tear them both apart!"',
              },
            ],
            () => {
              if (!this.scene.isActive('FinalBattleScene')) return;
              // Step 21: Nick teleports in (standing pose) with Lady Llew in tow + flash & arcane teleport SFX
              const teleX = w * 0.49;
              const teleY = floorY + 72;
              this.cameras.main.flash(420, 255, 224, 150);
              audioManager.playSfx('arcane_teleport');
              audioManager.playSfx('nick_arcana_burst');
              const teleRing = this.add
                .circle(teleX, teleY - 64, 26, 0xffe49c, 0.35)
                .setStrokeStyle(3.5, 0xfff4d0, 0.95)
                .setDepth(540)
                .setBlendMode(Phaser.BlendModes.ADD);
              this.tweens.add({
                targets: teleRing,
                scale: 4.5,
                alpha: 0,
                duration: 560,
                ease: 'Cubic.easeOut',
                onComplete: () => teleRing.destroy(),
              });
              for (let i = 0; i < 16; i++) {
                const ang = (i / 16) * Math.PI * 2;
                const sp = this.add
                  .image(teleX, teleY - 64, 'sparkle_star')
                  .setDepth(541)
                  .setBlendMode(Phaser.BlendModes.ADD)
                  .setTint(i % 2 === 0 ? 0xffdf88 : 0xc8b4ff)
                  .setScale(0.75);
                this.tweens.add({
                  targets: sp,
                  x: teleX + Math.cos(ang) * 95,
                  y: teleY - 64 + Math.sin(ang) * 65,
                  alpha: 0,
                  scale: 0.15,
                  duration: 520,
                  ease: 'Quad.easeOut',
                  onComplete: () => sp.destroy(),
                });
              }
              const nickTex = this.textures.exists('npc_nick_revealed')
                ? 'npc_nick_revealed'
                : this.textures.exists('npc_nick')
                  ? 'npc_nick'
                  : 'hurt_kneeling_nick_sprite';
              const nickSp = placeHero(teleX - 36, teleY, nickTex, Math.round(108 * unitScale), false);
              const ladyTex = this.textures.exists('lady_llew_front') ? 'lady_llew_front' : 'npc_lady_llew_walk';
              const ladySp = placeHero(teleX + 46, teleY + 12, ladyTex, Math.round(104 * unitScale), false);

              this.showSequence(
                [
                  {
                    speaker: 'Lady Elenora Llew',
                    portrait: 'lady_llew',
                    body: '"Good heavens, Ser Nick! You might warn a lady before hitching her across the sky out of nowhere!"',
                  },
                  {
                    speaker: 'Nick',
                    portrait: 'nick_revealed',
                    body: '"Damn it, Gray! You pushed things too far this time!"',
                  },
                  {
                    speaker: 'Nick',
                    portrait: 'nick_revealed',
                    body: '"Fighting up here in the skyway and twisting living memories into weapons! You knew how thin the Veil already was! You tipped the scales right over the edge!"',
                  },
                ],
                () => {
                  if (!this.scene.isActive('FinalBattleScene')) return;
                  // Step 24: Pemberton weakens and drops to pemberton_crimson_kneel_repent & bleeds particles
                  pemBleeding = true;
                  if (this.textures.exists('pemberton_crimson_kneel_repent')) {
                    pemSp.anims?.stop();
                    pemSp.setTexture('pemberton_crimson_kneel_repent').setFlipX(false);
                    pemSp.setScale((124 * unitScale) / (pemSp.height || 640));
                  }
                  this.cameras.main.shake(260, 0.009);

                  this.showSequence(
                    [
                      {
                        speaker: 'Pemberton Llew',
                        portrait: 'pemberton_crimson',
                        body: '"Ngh—! What is this...?! My chest feels like it’s burning from the inside out!"',
                      },
                      {
                        speaker: 'Orion Llew',
                        portrait: 'orion',
                        body: '"Pem? Stay on your feet! Hey! Somebody help him, he never goes down like this!"',
                      },
                      {
                        speaker: 'Hawke Llew',
                        portrait: 'hawke',
                        body: '"Whatever this storm is, it’s affecting him too!"',
                      },
                      {
                        speaker: 'Lady Elenora Llew',
                        portrait: 'lady_llew',
                        body: '"Don’t just stand there gawking! Someone do something before this cursed sky takes my eldest son!"',
                      },
                      {
                        speaker: 'Graham Greaves',
                        portrait: 'transformed_gray',
                        body: '"Th... the Starwell... The fracture is deep within the Sunken Starwell... If it isn’t sealed at the source... immediately..."',
                      },
                      {
                        speaker: 'Nick',
                        portrait: 'nick_revealed',
                        body: '"We have no time! We’re heading straight to the Starwell!"',
                      },
                    ],
                    () => {
                      // Keep duskTimer running; switch active party back to Brent/Path/Nick (preserving all 6 Final Battle heroes)
                      void duskTimer;
                      gameStore.restorePostFinalBattleMStoryParty();
                      this.postBattleFloorBounds = {
                        minX: Math.round(w * 0.06),
                        maxX: Math.round(w * 0.88),
                        minY: Math.round(floorY - 75),
                        maxY: Math.round(floorY + 120),
                      };
                      this.player = brentSp;
                      this.playerShadow = brentShadow;
                      this.playerFacing = 'right';
                      this.postBattleBrentControl = true;
                      this.dialogueOpen = false;
                      document.getElementById('overworld-hud')?.classList.add('hidden');
                      document.getElementById('battle-hud')?.classList.add('hidden');
                      gameEvents.emit('ui:dialogue-state', false);
                      gameEvents.emit(
                        'hud:prompt',
                        'Fractured Skyscape • Walk: WASD / Arrows • E / Click: Talk • Save anytime'
                      );

                      const registerTalk = (
                        id: string,
                        name: string,
                        sp: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite,
                        lines: Array<{ speaker: string; portrait: PortraitId; body: string }>
                      ) => {
                        sp.setInteractive({ useHandCursor: true });
                        this.npcs.push({
                          id,
                          name,
                          x: sp.x,
                          y: sp.y,
                          sprite: sp,
                          onInteract: () => this.showSequence(lines),
                        });
                      };

                      registerTalk('path', 'Path', pathSp, [
                        {
                          speaker: 'Path Dunning',
                          portrait: 'path',
                          body: '"Stay steady, Brent. I’m pouring every ounce of power I have left into keeping Sullivan and Pemberton anchored."',
                        },
                      ]);
                      registerTalk('pemberton', 'Pemberton', pemSp, [
                        {
                          speaker: 'Pemberton Llew',
                          portrait: 'pemberton_crimson',
                          body: '"Don’t waste time fretting over me, Branwen... Whatever is tearing at the Starwell is feeding on me, too!"',
                        },
                      ]);
                      registerTalk('orion', 'Orion', orionSp, [
                        {
                          speaker: 'Orion Llew',
                          portrait: 'orion',
                          body: '"I’ve got Pem’s back, Brent! You and Nick just say the word!"',
                        },
                      ]);
                      registerTalk('hawke', 'Hawke', hawkeSp, [
                        {
                          speaker: 'Hawke Llew',
                          portrait: 'hawke',
                          body: '"I’ve never seen anything bring Pemberton to his knees like this."',
                        },
                      ]);
                      registerTalk('sullivan', 'Sullivan', sulSp, [
                        {
                          speaker: 'Sullivan',
                          portrait: 'sullivan',
                          body: '"Ngh... keep going, Brent. You’ve grown stronger than I ever dared hope. Hearing Morwen’s voice again is the only thing keeping me whole right now..."',
                        },
                      ]);
                      registerTalk('morwen', 'Morwen', morwenSp, [
                        {
                          speaker: 'Morwen',
                          portrait: 'morwen_half_ghost',
                          body: '"The Starwell is crying out from beneath us, Brent. Please help Nick guide my father and Sullivan through the storm before the Veil unravels completely."',
                        },
                      ]);
                      registerTalk('graham', 'Graham Greaves', graySp, [
                        {
                          speaker: 'Graham Greaves',
                          portrait: 'transformed_gray',
                          body: '"Kh... the fracture beneath the Starwell is far stronger than my pride... Listen to Niklas, boy... there is no time left to waste..."',
                        },
                      ]);
                      registerTalk('lady_llew', 'Lady Llew', ladySp, [
                        {
                          speaker: 'Lady Elenora Llew',
                          portrait: 'lady_llew',
                          body: '"If this dreadful storm costs me my son, I will hold every last member of the Vigil personally accountable!"',
                        },
                      ]);
                      nickSp.setInteractive({ useHandCursor: true });
                      this.npcs.push({
                        id: 'nick',
                        name: 'Nick',
                        x: nickSp.x,
                        y: nickSp.y,
                        sprite: nickSp,
                        onInteract: () => {
                          this.dialogueOpen = true;
                          this.moveTarget = null;
                          this.pendingNpc = null;
                          this.moveMarker.setVisible(false);
                          gameEvents.emit('ui:show-dialogue', {
                            speaker: 'Nick',
                            portrait: 'nick_revealed',
                            body: '"Sullivan and Gray are fading fast, lad, and Pemberton won’t hold out much longer. I’ve got an idea that might buy them some time while we find out what’s happening at the Starwell. Ready to move?"',
                            actions: [
                              {
                                label: 'Continue',
                                primary: true,
                                onClick: () => {
                                  audioManager.playSfx('click');
                                  gameEvents.emit('ui:close-dialogue');
                                  document.getElementById('overworld-hud')?.classList.add('hidden');
                                  document.getElementById('battle-hud')?.classList.add('hidden');
                                  gameEvents.emit('ui:dialogue-state', true);
                                  this.showSequence(
                                    [
                                      {
                                        speaker: 'Nick',
                                        portrait: 'nick_revealed',
                                        body: '"My Lady? If I might formally ask your permission before we vanish into thin air this time?"',
                                      },
                                      {
                                        speaker: 'Lady Elenora Llew',
                                        portrait: 'lady_llew',
                                        body: '"Yes, yes! Just hurry! Do whatever you must! Pemberton is barely holding on!"',
                                      },
                                      {
                                        speaker: 'Nick',
                                        portrait: 'nick_revealed',
                                        body: '"Everybody, hold steady—we’re fast-traveling back to Gray’s Stronghold!"',
                                      },
                                    ],
                                    () => {
                                      if (!this.scene.isActive('FinalBattleScene')) return;
                                      this.dialogueOpen = true;
                                      audioManager.playSfx('arcane_teleport');
                                      audioManager.playSfx('nick_arcana_burst');
                                      const goldLight = this.add
                                        .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0xffe48c, 1)
                                        .setScrollFactor(0)
                                        .setDepth(2500)
                                        .setAlpha(0);
                                      let startedRedStory = false;
                                      const startRedStory = () => {
                                        if (startedRedStory || !this.scene.isActive('FinalBattleScene')) return;
                                        startedRedStory = true;
                                        this.scene.start('RedStoryScene');
                                      };
                                      this.tweens.add({
                                        targets: goldLight,
                                        alpha: 1,
                                        duration: 750,
                                        ease: 'Cubic.easeIn',
                                        onComplete: startRedStory,
                                      });
                                      this.time.delayedCall(900, startRedStory);
                                      window.setTimeout(startRedStory, 1050);
                                    }
                                  );
                                },
                              },
                              {
                                label: 'Step Back',
                                onClick: () => {
                                  audioManager.playSfx('click');
                                  gameEvents.emit('ui:close-dialogue');
                                  this.dialogueOpen = false;
                                  gameEvents.emit('ui:dialogue-state', false);
                                },
                              },
                            ],
                          });
                        },
                      });
                    }
                  );
                }
              );
            }
          );
        });
      }
    );
    });
    });
  }

  private showSequence(
    lines: Array<{ speaker: string; portrait: PortraitId; body: string }>,
    onDone?: () => void
  ): void {
    this.dialogueOpen = true;
    this.moveTarget = null;
    this.pendingNpc = null;
    this.moveMarker.setVisible(false);
    let idx = 0;
    const next = () => {
      if (!this.scene.isActive('FinalBattleScene')) return;
      if (idx >= lines.length) {
        this.dialogueOpen = false;
        gameEvents.emit('ui:dialogue-state', false);
        onDone?.();
        return;
      }
      const ln = lines[idx++];
      const payload: DialoguePayload = {
        speaker: ln.speaker,
        portrait: ln.portrait,
        body: ln.body,
        suppressGreeting: ln.portrait === 'morwen',
        actions: [
          {
            label: 'Continue',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
              next();
            },
          },
        ],
      };
      gameEvents.emit('ui:show-dialogue', payload);
    };
    next();
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    if (this.dialogueOpen || !this.player) {
      this.promptBanner?.setVisible(false);
      return;
    }

    let vx = 0;
    let vy = 0;
    const isRunning = Boolean(this.keys?.SHIFT.isDown);
    const speed = isRunning ? 310 : 210;

    if (this.cursors?.left.isDown || this.keys?.A.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.keys?.D.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.keys?.W.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.keys?.S.isDown) vy += 1;

    let moving = false;
    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.pendingNpc = null;
      this.moveMarker.setVisible(false);
      const len = Math.hypot(vx, vy);
      const next = this.clampToFloor(
        this.player.x + (vx / len) * speed * dt,
        this.player.y + (vy / len) * speed * dt
      );
      this.player.setPosition(next.x, next.y);
      moving = true;
      if (Math.abs(vx) >= Math.abs(vy)) {
        this.playerFacing = vx < 0 ? 'left' : 'right';
      } else {
        this.playerFacing = vy < 0 ? 'up' : 'down';
      }
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 10) {
        this.moveTarget = null;
        this.moveMarker.setVisible(false);
        if (this.pendingNpc) {
          const npc = this.pendingNpc;
          this.pendingNpc = null;
          npc.onInteract();
          return;
        }
      } else {
        const step = Math.min(dist, speed * dt);
        this.player.setPosition(this.player.x + (dx / dist) * step, this.player.y + (dy / dist) * step);
        moving = true;
        if (Math.abs(dx) >= Math.abs(dy)) {
          this.playerFacing = dx < 0 ? 'left' : 'right';
        } else {
          this.playerFacing = dy < 0 ? 'up' : 'down';
        }
      }
    }

    this.playerShadow.setPosition(this.player.x, this.player.y - 2).setDepth(this.player.y - 1);
    this.player.setDepth(this.player.y);

    if (this.postBattleBrentControl) {
      const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
      const poseKey = resolveBrentPoseKey(this.playerFacing, moving, isRunning, feathered);
      const brentTargetScale = (140 / 300) * getPartyAnimScaleComp(poseKey);
      this.player.setFlipX(false).setScale(brentTargetScale);
      if (moving && this.anims.exists(poseKey)) {
        if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== poseKey) {
          this.player.play(poseKey, true);
        }
      } else {
        if (this.player.anims.isPlaying) this.player.anims.stop();
        const standKey = moving ? resolveBrentPoseKey(this.playerFacing, false, false, feathered) : poseKey;
        if (this.textures.exists(standKey) && this.player.texture.key !== standKey) {
          this.player.setTexture(standKey);
        }
      }
    } else {
      // Apply 4-directional Starlight Sullivan walk / run / stand animations
      const dir =
        this.playerFacing === 'left'
          ? 'west'
          : this.playerFacing === 'right'
            ? 'east'
            : this.playerFacing === 'up'
              ? 'north'
              : 'south';
      const moveAnim = `sullivan-starlight-${isRunning ? 'run' : 'walk'}-${dir}`;
      const standTex = `sullivan_starlight_stand_${dir}`;
      this.player.setScale(148 / 244).setFlipX(false);
      if (moving && this.anims.exists(moveAnim)) {
        if (!this.player.anims.isPlaying || this.player.anims.currentAnim?.key !== moveAnim) {
          this.player.play(moveAnim, true);
        }
      } else {
        if (this.player.anims.isPlaying) this.player.anims.stop();
        if (this.textures.exists(standTex) && this.player.texture.key !== standTex) {
          this.player.setTexture(standTex);
        }
      }
    }

    // Nearest interactable prompt
    let nearest: FinalBattleNpc | null = null;
    let bestDist = this.postBattleBrentControl ? 135 : 110;
    for (const npc of this.npcs) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, npc.x, npc.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = npc;
      }
    }
    if (nearest) {
      this.promptBanner
        .setText(`E: Talk to ${nearest.name}`)
        .setPosition(nearest.x, nearest.y - 135)
        .setVisible(true);
      if (
        Phaser.Input.Keyboard.JustDown(this.keys!.E) ||
        Phaser.Input.Keyboard.JustDown(this.keys!.SPACE)
      ) {
        nearest.onInteract();
      }
    } else {
      this.promptBanner.setVisible(false);
    }
  }
}
