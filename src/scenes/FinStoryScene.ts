import Phaser from 'phaser';
import { ensureSceneAssets, registerLoadedAnimations } from '../assetLoader';
import { audioManager } from '../audio';
import { markGalleryCompletedUnlockAll } from '../conceptArtGallery';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import { getLlewScaleForHeight, getNickScaleForHeight, getPartyAnimScaleComp, resolveBrentPoseKey } from '../spriteScale';
import type { DialoguePayload, FacingDirection, PortraitId } from '../types';

/**
 * Fin Story 1:
 * Three weeks after the Starwell Breach, Brent and Path prepare at the Branwen house,
 * meet a nervous Hawke visiting Finch, watch Hawke gift Finch a clockwork rose,
 * and head out together for the gathering ahead.
 */
export class FinStoryScene extends Phaser.Scene {
  private exploreActive = false;
  private exploreBrent: Phaser.GameObjects.Sprite | null = null;
  private exploreBrentSh: Phaser.GameObjects.Image | null = null;
  private explorePath: Phaser.GameObjects.Sprite | null = null;
  private explorePathSh: Phaser.GameObjects.Image | null = null;
  private exploreBrentScale = 1;
  private explorePathScale = 1;
  private exploreCursors: Phaser.Types.Input.Keyboard.CursorKeys | null = null;
  private exploreWasd: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key } | null = null;
  private exploreClickTarget: { x: number; y: number } | null = null;
  private exploreFacing: FacingDirection = 'up';
  private explorePathFacing: FacingDirection = 'up';
  private exploreMoving = false;
  private explorePathMoving = false;

  constructor() {
    super({ key: 'FinStoryScene' });
  }

  public preload(): void {
    ensureSceneAssets(this, [
      'core',
      'BranwenHomeScene',
      'PrototypeRealmScene',
      'SouthernRoadScene',
      'SouthernCoastScene',
      'LlewMansionScene',
    ]);
  }

  public create(data?: { startPart?: number }): void {
    this.exploreActive = false;
    this.exploreClickTarget = null;
    registerLoadedAnimations(this);

    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('screen:change', 'playing');
    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', true);

    audioManager.setForestDensity(0, false);

    const w = this.scale.width;
    const h = this.scale.height;
    this.cameras.main.setBackgroundColor('#050408');
    this.cameras.main.setBounds(0, 0, w, h);
    this.cameras.main.setScroll(0, 0);

    if (data?.startPart === 5) {
      gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
      this.playFinStory5Manor();
      return;
    }
    if (data?.startPart === 6) {
      gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
      gameStore.seenStoryBeats.add('fin_story_5_done');
      this.playFinStory6Slideshow();
      return;
    }

    // 1-3. Fade to black -> Show "Three Weeks Later..." -> Pause 4 seconds
    const titleCard = this.add
      .text(w * 0.5, h * 0.48, 'Three Weeks Later...', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#f5e8cc',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(500)
      .setAlpha(0);

    this.tweens.add({
      targets: titleCard,
      alpha: 1,
      duration: 900,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.time.delayedCall(3100, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          this.tweens.add({
            targets: titleCard,
            alpha: 0,
            duration: 600,
            onComplete: () => {
              titleCard.destroy();
              if (this.scene.isActive('FinStoryScene')) {
                this.playPart1BrentRoom();
              }
            },
          });
        });
      },
    });
  }

  private showLines(
    lines: Array<{ speaker: string; portrait?: PortraitId; body: string; largeShout?: boolean; onShow?: () => void }>,
    onDone?: () => void
  ): void {
    let idx = 0;
    const next = () => {
      if (!this.scene.isActive('FinStoryScene')) return;
      if (idx >= lines.length) {
        onDone?.();
        return;
      }
      const ln = lines[idx++];
      ln.onShow?.();
      gameEvents.emit('ui:show-dialogue', {
        speaker: ln.speaker,
        portrait: ln.portrait,
        body: ln.body,
        largeShout: ln.largeShout,
        noAutoSplit: true,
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
      } as DialoguePayload);
    };
    next();
  }

  private setBrentFacing(sp: Phaser.GameObjects.Sprite, facing: FacingDirection, moving: boolean, baseScale: number): void {
    sp.anims.stop();
    const feathered = gameStore.seenStoryBeats.has('fin_story_warden_promotion_seen');
    const poseKey = resolveBrentPoseKey(facing, moving, false, feathered);
    const comp = getPartyAnimScaleComp(poseKey);
    sp.setFlipX(false).setScale(baseScale * comp);
    if (moving && this.anims.exists(poseKey)) {
      sp.play(poseKey, true);
      return;
    }
    if (this.textures.exists(poseKey)) sp.setTexture(poseKey);
  }

  private setPathFacing(sp: Phaser.GameObjects.Sprite, facing: FacingDirection, moving: boolean, baseScale: number): void {
    sp.anims.stop();
    if (moving) {
      const anim =
        facing === 'up'
          ? 'path-walk-up'
          : facing === 'down'
            ? 'path-walk-down'
            : facing === 'left' && this.anims.exists('path-walk-west')
              ? 'path-walk-west'
              : 'path-walk';
      if (this.anims.exists(anim)) {
        const flip = facing === 'left' && anim === 'path-walk';
        sp.setFlipX(flip).setScale(baseScale * getPartyAnimScaleComp(anim)).play(anim, true);
        return;
      }
    }
    const tex =
      facing === 'up'
        ? 'path_back'
        : facing === 'down'
          ? 'path_front'
          : facing === 'left' && this.textures.exists('path_stand_west')
            ? 'path_stand_west'
            : 'path_dunning';
    if (this.textures.exists(tex)) sp.setTexture(tex);
    const flip = facing === 'left' && tex === 'path_dunning';
    sp.setFlipX(flip).setScale(baseScale * getPartyAnimScaleComp(tex));
  }

  private walkHero(
    sp: Phaser.GameObjects.Sprite,
    sh: Phaser.GameObjects.Image,
    who: 'brent' | 'path',
    tx: number,
    ty: number,
    duration: number,
    endFacing: FacingDirection,
    baseScale: number,
    onDone?: () => void
  ): void {
    const dx = tx - sp.x;
    const dy = ty - sp.y;
    const walkDir: FacingDirection =
      Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    if (who === 'brent') this.setBrentFacing(sp, walkDir, true, baseScale);
    else this.setPathFacing(sp, walkDir, true, baseScale);
    this.tweens.add({ targets: sh, x: tx, y: ty - 2, duration, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: sp,
      x: tx,
      y: ty,
      duration,
      ease: 'Sine.easeInOut',
      onUpdate: () => sp.setDepth(sp.y),
      onComplete: () => {
        if (!this.scene.isActive('FinStoryScene')) return;
        if (who === 'brent') this.setBrentFacing(sp, endFacing, false, baseScale);
        else this.setPathFacing(sp, endFacing, false, baseScale);
        onDone?.();
      },
    });
  }

  private playPart1BrentRoom(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // 4. Open in Brent's room in the Branwen house - Play bgm_branwen_home
    audioManager.playBgm('branwen_home', true);
    const bgKey = this.textures.exists('interior_branwen_brent_room')
      ? 'interior_branwen_brent_room'
      : 'interior_branwen_home_main';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);
    this.cameras.main.fadeIn(650, 0, 0, 0);

    const unitH = h * 0.56;
    const brentScale = (unitH * 1.05) / 512;
    const pathScale = unitH / 512;

    // 5. Brent standing sprite is alone, facing the window (clear of the desk)
    const brentSh = this.add.image(w * 0.50, h * 0.78 - 2, 'ground_shadow').setDepth(h * 0.78 - 1).setScale(1.4, 0.8);
    const brentSp = this.add
      .sprite(w * 0.50, h * 0.78, 'brent_back')
      .setOrigin(0.5, 1)
      .setDepth(h * 0.78);
    this.setBrentFacing(brentSp, 'up', false, brentScale);

    this.time.delayedCall(700, () => {
      if (!this.scene.isActive('FinStoryScene')) return;
      // 6. Brent straightens his coat and looks out over the lawn
      this.showLines(
        [
          {
            speaker: 'Brent Branwen',
            portrait: 'brent',
            body: 'Brent straightens the collar of his red coat and looks out the window over the sunlit lawn with quiet expectation. "Today’s the big day... I hope everything goes well."',
          },
        ],
        () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // 7. Sound of a knock at the door, then pause for 2 seconds before Path enters
          audioManager.playSfx('staff');
          this.time.delayedCall(180, () => {
            if (this.scene.isActive('FinStoryScene')) audioManager.playSfx('staff');
          });
          this.time.delayedCall(2000, () => {
            if (!this.scene.isActive('FinStoryScene')) return;
            // 8. Brent turns to face the door to the right as Path enters from the door on the right
            this.setBrentFacing(brentSp, 'right', false, brentScale);
            const pathSh = this.add.image(w * 0.86, h * 0.76 - 2, 'ground_shadow').setDepth(h * 0.76 - 1).setScale(1.4, 0.8);
            const pathSp = this.add
              .sprite(w * 0.86, h * 0.76, 'path_dunning')
              .setOrigin(0.5, 1)
              .setDepth(h * 0.76)
              .setFlipX(true)
              .setScale(pathScale);

            this.walkHero(pathSp, pathSh, 'path', w * 0.64, h * 0.78, 680, 'left', pathScale, () => {
              this.setBrentFacing(brentSp, 'right', false, brentScale);
              // 9-15. Brent & Path cheerful conversation
              this.showLines(
                [
                  {
                    speaker: 'Brent Branwen',
                    portrait: 'brent',
                    body: 'Brent’s face lights up as the door swings open. "Hey, Path! Come on in!"',
                  },
                  {
                    speaker: 'Path Dunning',
                    portrait: 'path',
                    body: '"Morning, Cutlass. Hang on. Are your hands shaking?"',
                  },
                  {
                    speaker: 'Brent Branwen',
                    portrait: 'brent',
                    body: 'He immediately tucks his hands behind his back, grinning sheepishly, "What? No! Well... maybe a tiny bit."',
                  },
                  {
                    speaker: 'Path Dunning',
                    portrait: 'path',
                    body: '"You’ll stare down an ancient archmage without blinking, yet a friendly gathering makes you nervous? So... are you ready?"',
                  },
                  {
                    speaker: 'Brent Branwen',
                    portrait: 'brent',
                    body: 'Brent puffs out his chest, mustering up his usual swagger. "Please! I was born ready!"',
                  },
                  {
                    speaker: 'Path Dunning',
                    portrait: 'path',
                    body: '"You’re going dressed like *that*? The red coat again?"',
                  },
                  {
                    speaker: 'Brent Branwen',
                    portrait: 'brent',
                    body: 'He looks down at his trusty red coat defensively, then points straight at Path’s sage robes, "Hey! This coat has seen me through half of Teyrnas—and besides, you didn’t exactly dress fancy, either!"',
                  },
                  {
                    speaker: 'Path Dunning',
                    portrait: 'path',
                    body: 'Path laughs, raising both hands in surrender. "Fair point, fair point. Come on, then. Let’s not keep everyone waiting."',
                  },
                ],
                () => {
                  if (!this.scene.isActive('FinStoryScene')) return;
                  this.walkHero(brentSp, brentSh, 'brent', w * 0.86, h * 0.78, 560, 'right', brentScale);
                  this.walkHero(pathSp, pathSh, 'path', w * 0.86, h * 0.79, 480, 'right', pathScale, () => {
                    this.cameras.main.fadeOut(420, 0, 0, 0);
                    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                      this.playPart2MainHallMeetHawke();
                    });
                  });
                }
              );
            });
          });
        }
      );
    });
  }

  private addMainHallPiano(w: number, h: number): void {
    const pianoX = w * (688 / 1376);
    const pianoY = h * (532 / 768);
    const scaleMult = h / 768;
    this.add
      .image(pianoX, pianoY - 2, 'ground_shadow')
      .setScale(1.45 * scaleMult, 0.72 * scaleMult)
      .setDepth(pianoY - 2);
    if (this.textures.exists('props_branwen_piano')) {
      this.add
        .image(pianoX, pianoY, 'props_branwen_piano')
        .setOrigin(0.5, 1)
        .setScale(0.35 * scaleMult)
        .setDepth(pianoY);
    }
    const benchX = pianoX;
    const benchY = pianoY + 20 * scaleMult;
    this.add
      .image(benchX, benchY - 1, 'ground_shadow')
      .setScale(0.72 * scaleMult, 0.34 * scaleMult)
      .setDepth(benchY - 2);
    if (this.textures.exists('props_branwen_piano_bench')) {
      this.add
        .image(benchX, benchY, 'props_branwen_piano_bench')
        .setOrigin(0.5, 1)
        .setScale(0.32 * scaleMult)
        .setDepth(benchY);
    }
  }

  private playPart2MainHallMeetHawke(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // 16. Main room of the Branwen house (no Brent's parents)
    const bgKey = this.textures.exists('interior_branwen_home_main')
      ? 'interior_branwen_home_main'
      : 'interior_branwen_brent_room';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);
    this.addMainHallPiano(w, h);
    this.cameras.main.fadeIn(420, 0, 0, 0);

    const unitH = h * 0.42;
    const brentScale = (unitH * 0.88) / 512;
    const pathScale = (unitH * 0.84) / 512;
    const hawkeVisualH = 300 * brentScale * 0.94;
    const hawkeWalkUpScale = getLlewScaleForHeight('hawke-travel-unarmed-walk-up', hawkeVisualH);
    const hawkeStandScale = getLlewScaleForHeight('hawke_travel_unarmed', hawkeVisualH);
    const hawkeWalkSideScale = getLlewScaleForHeight('hawke-travel-unarmed-walk', hawkeVisualH);

    // Brent and Path enter from the right-hand hallway door
    const brentSh = this.add.image(w * 0.68, h * 0.64 - 2, 'ground_shadow').setDepth(h * 0.64 - 1).setScale(1.3, 0.75);
    const brentSp = this.add.sprite(w * 0.68, h * 0.64, 'brent_front').setOrigin(0.5, 1).setDepth(h * 0.64);
    this.setBrentFacing(brentSp, 'down', false, brentScale);

    const pathSh = this.add.image(w * 0.74, h * 0.66 - 2, 'ground_shadow').setDepth(h * 0.66 - 1).setScale(1.3, 0.75);
    const pathSp = this.add.sprite(w * 0.74, h * 0.66, 'path_front').setOrigin(0.5, 1).setDepth(h * 0.66).setScale(pathScale);

    // 17. As Brent and Path walk out, Hawke arrives using hawke_travel_unarmed_walk
    const hawkeSh = this.add.image(w * 0.48, h * 0.92 - 2, 'ground_shadow').setDepth(h * 0.92 - 1).setScale(1.3, 0.75);
    const hawkeInitTex = this.textures.exists('hawke_travel_unarmed_back') ? 'hawke_travel_unarmed_back' : 'hawke_travel_unarmed';
    const hawkeSp = this.add
      .sprite(w * 0.48, h * 0.92, hawkeInitTex)
      .setOrigin(0.5, 1)
      .setDepth(h * 0.92)
      .setScale(hawkeWalkUpScale);

    this.walkHero(brentSp, brentSh, 'brent', w * 0.60, h * 0.76, 560, 'left', brentScale);
    this.walkHero(pathSp, pathSh, 'path', w * 0.68, h * 0.78, 580, 'left', pathScale);

    if (this.anims.exists('hawke-travel-unarmed-walk-up')) {
      hawkeSp.play('hawke-travel-unarmed-walk-up', true);
    }
    this.tweens.add({ targets: hawkeSh, x: w * 0.46, y: h * 0.77, duration: 640, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: hawkeSp,
      x: w * 0.46,
      y: h * 0.77,
      duration: 640,
      ease: 'Sine.easeInOut',
      onUpdate: () => hawkeSp.setDepth(hawkeSp.y),
      onComplete: () => {
        if (!this.scene.isActive('FinStoryScene')) return;
        hawkeSp.anims.stop();
        if (this.textures.exists('hawke_travel_unarmed')) {
          hawkeSp.setTexture('hawke_travel_unarmed').setScale(hawkeStandScale).setFlipX(false);
        }

        // 18-21. Hawke nervous arrival -> wingmen
        this.showLines(
          [
            {
              speaker: 'Hawke Llew',
              portrait: 'hawke',
              body: 'Hawke freezes mid-step as he spots Brent and Path in the main room, rubbing the back of his neck nervously.\n\n"Oh—uh, hey! I would’ve knocked before walking in, I swear, it’s just—I was expected today, so I hope that’s alright...?"',
            },
            {
              speaker: 'Brent Branwen',
              portrait: 'brent',
              body: 'Brent’s eyes light up with an immediate, knowing smirk. "Expected, huh? Let me guess. You wouldn’t happen to be here to see Finch, would you?"',
            },
            {
              speaker: 'Hawke Llew',
              portrait: 'hawke',
              body: '"...Yeah. Guilty as charged." \n\n A faint flush creeps up Hawke’s collar as he clears his throat. "Look, truth is, I’m kinda losing my nerve about it. Could I... maybe borrow you two for backup?"',
            },
            {
              speaker: 'Path Dunning',
              portrait: 'path',
              body: '"Backup? The mighty Hawke Llew needs reinforcements for a single conversation?"',
            },
            {
              speaker: 'Brent Branwen',
              portrait: 'brent',
              body: 'Brent claps Hawke warmly on the shoulder. "Don’t sweat it—you’ve got the best wingmen in Teyrnas right here. Come on, she’s in her workshop!"',
            },
          ],
          () => {
            if (!this.scene.isActive('FinStoryScene')) return;
            // 22. Turn to go into the right doorway (Finch's room)
            if (this.anims.exists('hawke-travel-unarmed-walk')) {
              hawkeSp.setScale(hawkeWalkSideScale).setFlipX(false).play('hawke-travel-unarmed-walk', true);
            }
            this.tweens.add({ targets: hawkeSh, x: w * 0.69, y: h * 0.65, duration: 540, ease: 'Sine.easeInOut' });
            this.tweens.add({ targets: hawkeSp, x: w * 0.69, y: h * 0.65, duration: 540, ease: 'Sine.easeInOut' });
            this.walkHero(brentSp, brentSh, 'brent', w * 0.68, h * 0.65, 620, 'right', brentScale);
            this.walkHero(pathSp, pathSh, 'path', w * 0.71, h * 0.66, 650, 'right', pathScale, () => {
              this.cameras.main.fadeOut(420, 0, 0, 0);
              this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                this.playPart3FinchRoom();
              });
            });
          }
        );
      },
    });
  }

  private playPart3FinchRoom(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // 23. Finch's room - Change music to bgm_hawkes_theme
    audioManager.playBgm('hawkes_theme', true);
    const bgKey = this.textures.exists('interior_branwen_finch_room')
      ? 'interior_branwen_finch_room'
      : 'interior_branwen_home_main';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);
    this.cameras.main.fadeIn(420, 0, 0, 0);

    const unitH = h * 0.39;
    const brentScale = (unitH * 0.88) / 300;
    const pathScale = (unitH * 1.12) / 350;
    const hawkeVisualH = unitH * 0.90;
    const hawkeScale = getLlewScaleForHeight('hawke_travel_unarmed', hawkeVisualH);
    const hawkeWalkSideScale = getLlewScaleForHeight('hawke-travel-unarmed-walk', hawkeVisualH);
    const finchScale = (unitH * 0.89) / 512;

    // Finch standing on the floor near her workbench on the right (clear of the workbench top)
    this.add.image(w * 0.64, h * 0.82 - 2, 'ground_shadow').setDepth(h * 0.82 - 1).setScale(1.3, 0.75);
    const finchTex = this.textures.exists('npc_finch_branwen') ? 'npc_finch_branwen' : 'brent_unarmed';
    const finchSp = this.add
      .sprite(w * 0.64, h * 0.82, finchTex)
      .setOrigin(0.5, 1)
      .setDepth(h * 0.82)
      .setScale(finchScale);

    // 22. Hawke, Brent, and Path enter from the left doorway; Hawke approaches Finch before dialogue
    const hawkeSh = this.add.image(w * 0.14, h * 0.80 - 2, 'ground_shadow').setDepth(h * 0.80 - 1).setScale(1.3, 0.75);
    const hawkeSp = this.add
      .sprite(w * 0.14, h * 0.80, this.textures.exists('hawke_travel_unarmed') ? 'hawke_travel_unarmed' : 'hawke')
      .setOrigin(0.5, 1)
      .setDepth(h * 0.80)
      .setFlipX(false)
      .setScale(hawkeWalkSideScale);

    const brentSh = this.add.image(w * 0.10, h * 0.78 - 2, 'ground_shadow').setDepth(h * 0.78 - 1).setScale(1.3, 0.75);
    const brentSp = this.add.sprite(w * 0.10, h * 0.78, 'brent').setOrigin(0.5, 1).setDepth(h * 0.78);
    this.setBrentFacing(brentSp, 'right', false, brentScale);

    const pathSh = this.add.image(w * 0.06, h * 0.81 - 2, 'ground_shadow').setDepth(h * 0.81 - 1).setScale(1.3, 0.75);
    const pathSp = this.add.sprite(w * 0.06, h * 0.81, 'path_dunning').setOrigin(0.5, 1).setDepth(h * 0.81).setScale(pathScale);

    this.walkHero(brentSp, brentSh, 'brent', w * 0.28, h * 0.80, 620, 'right', brentScale);
    this.walkHero(pathSp, pathSh, 'path', w * 0.17, h * 0.82, 580, 'right', pathScale);

    if (this.anims.exists('hawke-travel-unarmed-walk')) {
      hawkeSp.play('hawke-travel-unarmed-walk', true);
    }
    this.tweens.add({ targets: hawkeSh, x: w * 0.50, y: h * 0.82 - 2, duration: 900, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: hawkeSp,
      x: w * 0.50,
      y: h * 0.82,
      duration: 900,
      ease: 'Sine.easeInOut',
      onUpdate: () => hawkeSp.setDepth(hawkeSp.y),
      onComplete: () => {
        if (!this.scene.isActive('FinStoryScene')) return;
        hawkeSp.anims.stop();
        if (this.textures.exists('hawke_travel_unarmed')) {
          hawkeSp.setTexture('hawke_travel_unarmed').setScale(hawkeScale).setFlipX(false);
        }

        // 24-25. Finch turns with excitement -> friendly banter
        this.showLines(
      [
        {
          speaker: 'Finch Branwen',
          portrait: 'finch_branwen',
          body: 'Finch spins around from her workbench, goggles perched crookedly on her forehead, and beams at the sight of them.\n\n"Halston! Wait until you see what I just rigged up—the mainspring torque on this stabilizer is practically singing!"',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hawke',
          body: 'Hawke’s shoulders ease slightly at her enthusiasm as he steps closer to examine the brass contraption. "Leave it to you to turn a quiet morning into a clockwork symphony, Finch. Did you calibrate the escapement yourself?"',
        },
        {
          speaker: 'Finch Branwen',
          portrait: 'finch_branwen',
          body: '"Every tooth and pinion! Though I nearly launched a coil spring straight into Brent’s soup last night. Worth it, though!"',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hawke',
          body: 'He laughs softly, shaking his head, "Remind me never to sit downwind of your workbench during dinner."',
        },
      ],
      () => {
        if (!this.scene.isActive('FinStoryScene')) return;
        // 26. 2 second pause
        this.time.delayedCall(2000, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // 27. Hawke grows serious
          this.showLines(
            [
              {
                speaker: 'Hawke Llew',
                portrait: 'hawke',
                body: 'Hawke’s smile softens into something earnest as he takes a slow breath and meets her eyes. "Finch... actually, there’s something I wanted to talk to you about."',
              },
            ],
            () => {
              if (!this.scene.isActive('FinStoryScene')) return;
              // 28-33. Cutscene: cutscene_hawke_finch_rose
              gameEvents.emit('ui:play-cutscene', {
                noAutoSplit: true,
                preserveBgm: true,
                finishLabel: 'Continue',
                panels: [
                  {
                    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
                    chapter: 'Epilogue • The Clockwork Rose',
                    speaker: 'Hawke Llew',
                    portrait: 'hawke',
                    text: 'Stammering slightly, Hawke reaches into his cloak and reveals a delicate clockwork rose of burnished brass and copper.\n\n"I... I made this myself. I know it’s nowhere near as clever as your inventions, Finch, but I was hoping maybe... you might..."',
                  },
                  {
                    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
                    chapter: 'Epilogue • The Clockwork Rose',
                    speaker: 'Finch Branwen',
                    portrait: 'finch_branwen',
                    text: 'Finch gasps with starry-eyed delight, cradling the rose gently in both hands before flipping down a jeweler’s monocle to inspect every tiny gear.\n\n"Halston!! Look at the micro-hinges on these petals! Well! It took you long enough to finally ask to be my... LAB PARTNER!"',
                  },
                  {
                    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
                    chapter: 'Epilogue • The Clockwork Rose',
                    speaker: 'Hawke Llew',
                    portrait: 'hawke',
                    text: 'He blinks, completely taken aback, his face turning bright crimson as his brain stalls. "...Wait—what? Lab... partner?"',
                  },
                  {
                    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
                    chapter: 'Epilogue • The Clockwork Rose',
                    speaker: 'Finch Branwen',
                    portrait: 'finch_branwen',
                    text: 'Finch bursts into a bright, teasing giggle, nudging his arm. "Oh my gosh! You’re so CUTE when you’re checked out!\n\n"...I... like you too, Halston. And I *could* use some help around here... if you want?"',
                  },
                  {
                    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
                    chapter: 'Epilogue • The Clockwork Rose',
                    speaker: 'Hawke Llew',
                    portrait: 'hawke',
                    text: 'Hawke finally finds his voice and nods, \n\n"Nothing would make me happier..."',
                  },
                ],
                onComplete: () => {
                  if (!this.scene.isActive('FinStoryScene')) return;
                  // 34-36. Brent teases from the doorway, then heads out with Path
                  this.showLines(
                    [
                      {
                        speaker: 'Brent Branwen',
                        portrait: 'brent',
                        body: 'Brent leans against the doorframe from across the room with a wicked grin. "Hey, Hawke! You sure you can handle all the ‘Halstons’ you’re signing up for?"',
                      },
                      {
                        speaker: 'Hawke Llew',
                        portrait: 'hawke',
                        body: 'He glances back, rubbing his neck sheepishly with a warm smile, "Honestly? Doesn’t sound half bad when she’s the one saying it."',
                      },
                      {
                        speaker: 'Brent Branwen',
                        portrait: 'brent',
                        body: 'Brent laughs and nudges Path toward the hall.\n\n"Alright, lovebirds—we’ll leave you two to it. Come on, Path, time to head out!"',
                      },
                    ],
                    () => {
                      if (!this.scene.isActive('FinStoryScene')) return;
                      void finchSp;
                      void hawkeSp;
                      this.walkHero(pathSp, pathSh, 'path', w * 0.12, h * 0.80, 420, 'left', pathScale);
                      this.walkHero(brentSp, brentSh, 'brent', w * 0.12, h * 0.78, 480, 'left', brentScale, () => {
                        this.cameras.main.fadeOut(420, 0, 0, 0);
                        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                          this.playPart4MainHallExit();
                        });
                      });
                    }
                  );
                },
              });
            }
          );
        });
      }
    );
      },
    });
  }

  private playPart4MainHallExit(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // 37. Follow Brent and Path into the main room. Change music to bgm_brents_theme
    audioManager.playBgm('brents_theme', true);
    const bgKey = this.textures.exists('interior_branwen_home_main')
      ? 'interior_branwen_home_main'
      : 'interior_branwen_brent_room';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);
    this.addMainHallPiano(w, h);
    this.cameras.main.fadeIn(420, 0, 0, 0);

    const unitH = h * 0.42;
    const brentScale = (unitH * 0.88) / 512;
    const pathScale = (unitH * 0.84) / 512;

    const brentSh = this.add.image(w * 0.68, h * 0.64 - 2, 'ground_shadow').setDepth(h * 0.64 - 1).setScale(1.3, 0.75);
    const brentSp = this.add.sprite(w * 0.68, h * 0.64, 'brent').setOrigin(0.5, 1).setDepth(h * 0.64);
    this.setBrentFacing(brentSp, 'left', false, brentScale);

    const pathSh = this.add.image(w * 0.74, h * 0.66 - 2, 'ground_shadow').setDepth(h * 0.66 - 1).setScale(1.3, 0.75);
    const pathSp = this.add.sprite(w * 0.74, h * 0.66, 'path_dunning').setOrigin(0.5, 1).setDepth(h * 0.66).setFlipX(true).setScale(pathScale);

    this.walkHero(brentSp, brentSh, 'brent', w * 0.48, h * 0.75, 620, 'right', brentScale);
    this.walkHero(pathSp, pathSh, 'path', w * 0.56, h * 0.76, 620, 'left', pathScale, () => {
      // 38-43. Brent & Path brother-in-law banter
      this.showLines(
        [
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: 'Path walks alongside Brent toward the front door, tapping his chin thoughtfully. "You know... if things keep heading in this direction, pretty soon you might have three Llew brothers-in-law."',
          },
          {
            speaker: 'Brent Branwen',
            portrait: 'brent',
            body: 'Brent stops dead in his tracks, looking genuinely horrified at the sudden realization. "Path, why would you put that image in my head? That sounds terrifyingly overwhelming!"',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: '"Oh, come now! Imagine Sunday dinners with Pemberton critiquing your posture while Orion challenges you to arm-wrestle over the roast!"',
          },
          {
            speaker: 'Brent Branwen',
            portrait: 'brent',
            body: 'Brent’s smile softens a touch as he looks at his friend.\n\n"Honestly, Path... you’re the only brother I’ve ever had. And I’m still not sure the Llew family would ever really see someone like me as an equal."',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: '"It may not be as bad as you think. Beneath all the noble posturing, towards their friends at least, the Llews are mostly bark and very little bite—much like their guard dog."',
          },
          {
            speaker: 'Brent Branwen',
            portrait: 'brent',
            body: 'Brent lets out a bright laugh, the tension melting off his shoulders. "Hah! You’ve got a point. Alright, best to just wait and see how today plays out before I worry myself sick."',
          },
        ],
        () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // 44. Walk out of the house -> transition into Fin Story 2
          this.walkHero(brentSp, brentSh, 'brent', w * 0.50, h * 0.90, 520, 'down', brentScale);
          this.walkHero(pathSp, pathSh, 'path', w * 0.55, h * 0.90, 560, 'down', pathScale, () => {
            gameStore.seenStoryBeats.add('fin_story_1_done');
            void gameStore.saveNow();
            audioManager.fadeOutBgm(1400);
            this.cameras.main.fadeOut(1400, 0, 0, 0);
            this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
              this.playPart5SouthRoadCampIntro();
            });
          });
        }
      );
    });
  }

  private playPart5SouthRoadCampIntro(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor('#050408');

    // Fin Story 2 Beat 1: Fade to black after leaving the Branwen house with title text, pause 4 seconds
    const campCard = this.add
      .text(w * 0.5, h * 0.48, 'A short time later, at the South Road Warden camp.', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#f5e8cc',
        align: 'center',
        wordWrap: { width: w * 0.8 },
      })
      .setOrigin(0.5)
      .setDepth(500)
      .setAlpha(0);

    this.tweens.add({
      targets: campCard,
      alpha: 1,
      duration: 850,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.time.delayedCall(2600, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          this.tweens.add({
            targets: campCard,
            alpha: 0,
            duration: 550,
            onComplete: () => {
              campCard.destroy();
              if (this.scene.isActive('FinStoryScene')) {
                this.playPart5SouthRoadHunterCamp();
              }
            },
          });
        });
      },
    });
  }

  private playPart5SouthRoadHunterCamp(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // Beat 2: Play music bgm_southern_road (slow fade-in)
    audioManager.playBgm('southern_road', true, 2400);

    // Beat 3: South Road overworld area approaching the Hunter's camp
    if (this.textures.exists('southern_road_grass_tile')) {
      this.add.tileSprite(w * 0.5, h * 0.5, w, h, 'southern_road_grass_tile').setDepth(0);
    } else {
      const bg = this.add.graphics().setDepth(0);
      bg.fillStyle(0x4b633d, 1);
      bg.fillRect(0, 0, w, h);
    }

    const scaleMult = h / 768;
    const tents = [
      { x: w * 0.36, y: h * 0.36, scale: 0.40 * scaleMult, flip: false },
      { x: w * 0.68, y: h * 0.37, scale: 0.42 * scaleMult, flip: true },
      { x: w * 0.78, y: h * 0.72, scale: 0.38 * scaleMult, flip: true },
    ];
    for (const t of tents) {
      if (this.textures.exists('props_campsite_tent')) {
        this.add.image(t.x, t.y - 3, 'ground_shadow').setScale(1.7 * scaleMult, 0.85 * scaleMult).setAlpha(0.32).setDepth(t.y - 6);
        this.add.image(t.x, t.y, 'props_campsite_tent').setOrigin(0.5, 0.92).setScale(t.scale).setFlipX(t.flip).setDepth(t.y);
      }
    }

    if (this.textures.exists('props_camp_stone_well')) {
      const wx = w * 0.22;
      const wy = h * 0.80;
      this.add.image(wx, wy - 3, 'ground_shadow').setScale(1.2 * scaleMult, 0.65 * scaleMult).setAlpha(0.32).setDepth(wy - 4);
      this.add.image(wx, wy, 'props_camp_stone_well').setOrigin(0.5, 0.92).setScale(0.34 * scaleMult).setDepth(wy);
    }
    if (this.textures.exists('props_camp_supplies')) {
      this.add.image(w * 0.62, h * 0.46, 'props_camp_supplies').setOrigin(0.5, 0.92).setScale(0.30 * scaleMult).setDepth(h * 0.46);
    }

    // Central campfire
    if (this.textures.exists('props_campfire')) {
      const fx = w * 0.52;
      const fy = h * 0.57;
      this.add.image(fx, fy - 2, 'ground_shadow').setScale(1.0 * scaleMult, 0.52 * scaleMult).setAlpha(0.32).setDepth(fy - 4);
      this.add.image(fx, fy, 'props_campfire').setOrigin(0.5, 0.88).setScale(0.28 * scaleMult).setDepth(fy);
    }

    // Camp NPCs
    const npcScale = 0.26 * scaleMult;
    const placeNpc = (x: number, y: number, tex: string, scale: number, flipX = false) => {
      const sh = this.add.image(x, y - 2, 'ground_shadow').setScale(0.95 * scaleMult, 0.55 * scaleMult).setAlpha(0.34).setDepth(y - 2);
      const sp = this.add
        .sprite(x, y, this.textures.exists(tex) ? tex : 'brent_unarmed')
        .setOrigin(0.5, 1)
        .setScale(scale)
        .setFlipX(flipX)
        .setDepth(y);
      return { sp, sh };
    };

    const dunstan = placeNpc(w * 0.51, h * 0.44, 'npc_marshal_dunstan', npcScale * 1.05, false);
    const torin = placeNpc(w * 0.31, h * 0.78, 'npc_hunter_rowan', npcScale, false);
    const maeve = placeNpc(w * 0.65, h * 0.68, 'npc_hunter_tamsin', npcScale * 0.86, true);
    const garret = placeNpc(w * 0.78, h * 0.50, 'npc_hunter_bram', npcScale, true);

    const unitH = h * 0.28;
    const brentScale = unitH / 512;
    const pathScale = (unitH * 1.05) / 512;

    const brentSh = this.add.image(w * 0.06, h * 0.56 - 2, 'ground_shadow').setDepth(h * 0.56 - 1).setScale(1.1, 0.62);
    const brentSp = this.add.sprite(w * 0.06, h * 0.56, 'brent').setOrigin(0.5, 1).setDepth(h * 0.56);
    this.setBrentFacing(brentSp, 'right', false, brentScale);

    const pathSh = this.add.image(w * 0.02, h * 0.60 - 2, 'ground_shadow').setDepth(h * 0.60 - 1).setScale(1.1, 0.62);
    const pathSp = this.add.sprite(w * 0.02, h * 0.60, 'path_dunning').setOrigin(0.5, 1).setDepth(h * 0.60).setScale(pathScale);

    this.cameras.main.fadeIn(480, 0, 0, 0);

    // Brent & Path walk along the road into the Hunter's camp
    this.walkHero(pathSp, pathSh, 'path', w * 0.32, h * 0.58, 1250, 'right', pathScale);
    this.walkHero(brentSp, brentSh, 'brent', w * 0.40, h * 0.55, 1300, 'right', brentScale, () => {
      if (!this.scene.isActive('FinStoryScene')) return;

      // Beat 4-5: Whistles, cheers, and Torin at bottom-left piping up
      audioManager.playCheeringWhistle();
      this.time.delayedCall(420, () => {
        if (this.scene.isActive('FinStoryScene')) audioManager.playCheeringWhistle();
      });
      this.showLines(
        [
          {
            speaker: 'Hunter Maeve Holt',
            portrait: 'hunter_tamsin',
            body: 'Sharp whistles and warm cheers ripple across the clearing as Brent and Path step past the camp signpost.\n\n"Well, look who finally wandered back down the South Road! Alive and kicking, too!"',
          },
          {
            speaker: 'Quartermaster Garret Calder',
            portrait: 'hunter_garret',
            body: 'Garret raises a tin mug in salute from beside his supply crates, grinning ear to ear. "Heard tell you two had been busy down south! Good to have you both back in one piece!"',
          },
          {
            speaker: 'Hunter Torin Vale',
            portrait: 'hunter_torin',
            body: 'Torin leans on his stave and pipes up with an affectionate grin. "About time you two rookies showed your faces around the camp again! We were starting to think you’d forgotten where the road gate was!"',
          },
        ],
        () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // Beat 6: Pause for 3 seconds
          this.time.delayedCall(3000, () => {
            if (!this.scene.isActive('FinStoryScene')) return;
            // Beats 7-12: Brent, Dunstan, Path dialogue before Dunstan approaches
            this.showLines(
              [
                {
                  speaker: 'Brent Branwen',
                  portrait: 'brent',
                  body: 'Brent rubs the back of his neck with an apologetic grin, glancing around at his old comrades. "Sorry for staying away so long, everyone! I meant to swing by way earlier, it’s just—things got a little wild down south, and..."',
                },
                {
                  speaker: 'Marshal Dunstan',
                  portrait: 'marshal_dunstan',
                  body: '"Save the excuses, Branwen." Marshal Dunstan folds his arms with a dry chuckle, though his weathered eyes are unmistakably warm. "Typical of you to tumble headfirst into trouble and forget to send word. Still... it’s genuinely good to hear back from the two of you."',
                },
                {
                  speaker: 'Brent Branwen',
                  portrait: 'brent',
                  body: 'Brent straightens up respectfully, touching two fingers to his hat brim. "We received your order to report, Marshal Dunstan. We’ve got pressing business further north today, sir, but we wanted to stop in first just as you requested."',
                },
                {
                  speaker: 'Marshal Dunstan',
                  portrait: 'marshal_dunstan',
                  body: '"Appreciated, lads. As a matter of fact, I didn’t call you down here just for a report. I’ve got something to give you."',
                },
                {
                  speaker: 'Brent Branwen',
                  portrait: 'brent',
                  body: 'Brent blinks, exchanging a puzzled glance with Path. "Something for us, Marshal? Did we leave gear behind at the outpost?"',
                },
                {
                  speaker: 'Path Dunning',
                  portrait: 'path',
                  body: 'Path tilts his head in quiet surprise, resting both hands on his oak staff.',
                },
              ],
              () => {
                if (!this.scene.isActive('FinStoryScene')) return;
                // Beat 13: Dunstan approaches with two white feathers
                const dunTargetX = w * 0.44;
                const dunTargetY = h * 0.52;
                this.tweens.add({ targets: dunstan.sh, x: dunTargetX, y: dunTargetY - 2, duration: 680, ease: 'Sine.easeInOut' });
                this.tweens.add({
                  targets: dunstan.sp,
                  x: dunTargetX,
                  y: dunTargetY,
                  duration: 680,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => dunstan.sp.setDepth(dunstan.sp.y),
                  onComplete: () => {
                    if (!this.scene.isActive('FinStoryScene')) return;
                    this.showLines(
                      [
                        {
                          speaker: 'Marshal Dunstan',
                          portrait: 'marshal_dunstan',
                          body: 'Marshal Dunstan steps forward into the clearing, holding out two pristine white Warden feathers—one sleek plume and one corded charm.',
                        },
                        {
                          speaker: 'Brent Branwen',
                          portrait: 'brent',
                          body: 'The color drains from Brent’s face in stunned realization, and without a second thought, he drops straight onto one knee.',
                        },
                        {
                          speaker: 'Marshal Dunstan',
                          portrait: 'marshal_dunstan',
                          body: 'Dunstan’s gaze shifts gently over to Path, a proud gleam in his eyes. "You, too, lad."',
                        },
                        {
                          speaker: 'Path Dunning',
                          portrait: 'path',
                          body: 'Path’s eyes widen in disbelief, unsure why a humble hedge-mage outside the Warden ranks is being called forward. Yet he lowers himself onto one knee beside Brent all the same.',
                        },
                      ],
                      () => {
                        if (!this.scene.isActive('FinStoryScene')) return;
                        gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
                        // Beats 17-21: Cutscene cutscene_warden_promotion
                        gameEvents.emit('ui:play-cutscene', {
                          noAutoSplit: true,
                          finishLabel: 'Continue',
                          panels: [
                            {
                              image: 'assets/backgrounds/cutscene_warden_promotion.jpg',
                              chapter: 'Epilogue • The White Feather',
                              speaker: 'Marshal Dunstan',
                              portrait: 'marshal_dunstan',
                              text: 'Dunstan’s voice carries clearly through the hushed camp.\n\n"Your courage has been noted across these lands. You’ve both grown far stronger than I ever imagined you could since the day you set out on your first bounty.\n\n"More than just prowess in battle, I’m proud of the compassion and dedication you carry to protect all peoples. It isn’t often the Wardens honor someone from outside the ranks... but you lads are a team, and everything you’ve accomplished was forged together."',
                            },
                            {
                              image: 'assets/backgrounds/cutscene_warden_promotion.jpg',
                              chapter: 'Epilogue • The White Feather',
                              speaker: 'Path Dunning',
                              portrait: 'path',
                              text: 'Path is left speechless, his throat tight with emotion as Marshal Dunstan carefully ties the corded white feather near the top of his oak staff in recognition.',
                            },
                            {
                              image: 'assets/backgrounds/cutscene_warden_promotion.jpg',
                              chapter: 'Epilogue • The White Feather',
                              speaker: 'Brent Branwen',
                              portrait: 'brent',
                              text: 'Brent looks up, breathless and beaming with quiet pride as Dunstan sets the crisp white plume feather firmly into the band of his hat.',
                            },
                            {
                              image: 'assets/backgrounds/cutscene_warden_promotion.jpg',
                              chapter: 'Epilogue • The White Feather',
                              speaker: 'Marshal Dunstan',
                              portrait: 'marshal_dunstan',
                              text: 'Dunstan rests a firm hand on each of their shoulders. "Rise, then, and bear the mark well. From this day forward, you are known as Crest-Warden Branwen and Hearth-Warden Dunning."',
                            },
                          ],
                          onComplete: () => {
                            if (!this.scene.isActive('FinStoryScene')) return;
                            brentSp.anims.stop();
                            pathSp.anims.stop();
                            if (this.textures.exists('brent_feathered_stand_east')) {
                              this.setBrentFacing(brentSp, 'right', false, brentScale);
                            } else if (this.textures.exists('brent_unarmed')) {
                              brentSp.setTexture('brent_unarmed').setFlipX(false).setScale(brentScale);
                            }
                            if (this.textures.exists('path_dunning')) {
                              this.setPathFacing(pathSp, 'right', false, pathScale);
                            }

                            // Beat 22: All other NPCs hop up and down cheering
                            const cheerTweens = [torin.sp, maeve.sp, garret.sp].map((sp, idx) =>
                              this.tweens.add({
                                targets: sp,
                                y: sp.y - 16 * scaleMult,
                                duration: 220,
                                delay: idx * 70,
                                yoyo: true,
                                repeat: -1,
                                ease: 'Quad.easeOut',
                              })
                            );

                            audioManager.playCheeringWhistle();
                            this.time.delayedCall(450, () => {
                              if (this.scene.isActive('FinStoryScene')) audioManager.playCheeringWhistle();
                            });

                            this.showLines(
                              [
                                {
                                  speaker: 'Hunter Torin Vale',
                                  portrait: 'hunter_torin',
                                  body: 'Torin whoops aloud, hopping off his heels and pumping his fist in the air!\n\n"Crest-Warden and Hearth-Warden! Hah! Congratulations, you two! Couldn’t have happened to better Wardens!"',
                                },
                                {
                                  speaker: 'Hunter Maeve Holt',
                                  portrait: 'hunter_tamsin',
                                  body: 'Maeve claps and cheers brightly beside the fire. "Well earned, both of you! Safe roads and fair winds!"',
                                  onShow: () => {
                                    audioManager.playCheeringWhistle();
                                  },
                                },
                                {
                                  speaker: 'Quartermaster Garret Calder',
                                  portrait: 'hunter_garret',
                                  body: 'Garret raises both hands in a roaring cheer, "To our new Wardens! The South Road’s proud of you—now go show the north what we’re made of!"',
                                },
                              ],
                              () => {
                                cheerTweens.forEach((tw) => tw.stop());
                                if (!this.scene.isActive('FinStoryScene')) return;
                                this.cameras.main.fadeOut(550, 0, 0, 0);
                                this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                  this.playPart6MeanwhileLlewLibrary();
                                });
                              }
                            );
                          },
                        });
                      }
                    );
                  },
                });
              }
            );
          });
        }
      );
    });
  }

  private playPart6MeanwhileLlewLibrary(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor('#050408');

    // Beat 23: Fade to black with text that says "Meanwhile" - pause 4 seconds
    const meanwhileCard = this.add
      .text(w * 0.5, h * 0.48, 'Meanwhile...', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#f5e8cc',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(500)
      .setAlpha(0);

    this.tweens.add({
      targets: meanwhileCard,
      alpha: 1,
      duration: 850,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.time.delayedCall(3150, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          this.tweens.add({
            targets: meanwhileCard,
            alpha: 0,
            duration: 550,
            onComplete: () => {
              meanwhileCard.destroy();
              if (!this.scene.isActive('FinStoryScene')) return;

              // Beat 24-25: Llew manor library, Pemberton & Orion in casual wear alone, bgm_llew_mansion
              audioManager.playBgm('llew_mansion', true);
              const bgKey = this.textures.exists('interior_llew_library')
                ? 'interior_llew_library'
                : 'interior_branwen_home_main';
              this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);

              const targetH = h * 0.15;
              const pemTex = this.textures.exists('pemberton_casual_back')
                ? 'pemberton_casual_back'
                : this.textures.exists('pemberton_casual')
                  ? 'pemberton_casual'
                  : 'pemberton';
              const orionTex = this.textures.exists('orion_casual') ? 'orion_casual' : 'orion';
              const pemScale = getLlewScaleForHeight(pemTex, targetH);
              const orionScale = getLlewScaleForHeight(orionTex, targetH * 1.05);

              // Orion by the left arched window, Pemberton by the right arched window facing out the window
              const orionSh = this.add.image(w * 0.53, h * 0.36 - 2, 'ground_shadow').setDepth(h * 0.36 - 1).setScale(0.75, 0.42);
              const orionSp = this.add
                .sprite(w * 0.53, h * 0.36, orionTex)
                .setOrigin(0.5, 1)
                .setDepth(h * 0.36)
                .setFlipX(false)
                .setScale(orionScale);

              const pemSh = this.add.image(w * 0.71, h * 0.50 - 2, 'ground_shadow').setDepth(h * 0.50 - 1).setScale(0.75, 0.42);
              const pemSp = this.add
                .sprite(w * 0.71, h * 0.50, pemTex)
                .setOrigin(0.5, 1)
                .setDepth(h * 0.50)
                .setFlipX(false)
                .setScale(pemScale);

              this.cameras.main.fadeIn(550, 0, 0, 0);

              this.time.delayedCall(1400, () => {
                if (!this.scene.isActive('FinStoryScene')) return;
                gameStore.seenStoryBeats.add('fin_story_2_done');
                void gameStore.saveNow();
                this.playPart7LibraryLadyVane(orionSp, orionSh, pemSp, pemSh, targetH);
              });
            },
          });
        });
      },
    });
  }

  private playPart7LibraryLadyVane(
    orionSp: Phaser.GameObjects.Sprite,
    orionSh: Phaser.GameObjects.Image,
    pemSp: Phaser.GameObjects.Sprite,
    pemSh: Phaser.GameObjects.Image,
    targetH: number
  ): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const scaleMult = h / 768;

    // Fin Story 3 Beat 1: A knock on the door. Pause for 2 seconds.
    audioManager.playDoorKnock();
    this.time.delayedCall(2000, () => {
      if (!this.scene.isActive('FinStoryScene')) return;

      // Beat 2: Pemberton and Orion turn to look at the door (bottom-left doorway)
      if (this.textures.exists('orion_casual')) {
        orionSp.setTexture('orion_casual').setFlipX(true).setScale(getLlewScaleForHeight('orion_casual', targetH * 1.05));
      }
      if (this.textures.exists('pemberton_casual')) {
        pemSp.setTexture('pemberton_casual').setFlipX(true).setScale(getLlewScaleForHeight('pemberton_casual', targetH));
      }

      // Beat 3: Butler enters (sized for the library)
      const butlerScale = 0.23 * scaleMult;
      const doorX = w * 0.40;
      const doorY = h * 0.82;
      const butlerSh = this.add.image(doorX, doorY - 2, 'ground_shadow').setScale(0.75 * scaleMult, 0.50 * scaleMult).setDepth(doorY - 1);
      const butlerSp = this.add
        .sprite(doorX, doorY, this.textures.exists('npc_mansion_butler_walk') ? 'npc_mansion_butler_walk' : 'npc_mansion_butler')
        .setOrigin(0.5, 1)
        .setScale(butlerScale)
        .setFlipX(true)
        .setDepth(doorY);
      if (this.anims.exists('mansion-butler-walk')) {
        butlerSp.play('mansion-butler-walk');
      }

      this.tweens.add({ targets: butlerSh, x: w * 0.48, y: h * 0.72 - 2, duration: 760, ease: 'Sine.easeInOut' });
      this.tweens.add({
        targets: butlerSp,
        x: w * 0.48,
        y: h * 0.72,
        duration: 760,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          butlerSp.setDepth(butlerSp.y);
          butlerSh.setDepth(butlerSp.y - 1);
        },
        onComplete: () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          butlerSp.anims.stop();
          if (this.textures.exists('npc_mansion_butler_side')) {
            butlerSp.setTexture('npc_mansion_butler_side').setScale(butlerScale).setFlipX(false);
          }

          // Beats 3-8: Butler announces Lady Vane; Orion jokes about leaving, Pem tells him to stay
          this.showLines(
            [
              {
                speaker: 'House Steward',
                portrait: 'mansion_butler',
                body: 'The House Steward steps crisply through the library doorway and bows low.\n\n"Begging your pardon, Master Pemberton. Lady Vivienne Vane is waiting in the foyer and insists on seeing you at once."',
              },
              {
                speaker: 'Pemberton Llew',
                portrait: 'pemberton_casual',
                body: 'Pemberton’s brow furrows slightly as he glances toward the tall windows. "Today is far too busy a day for an impromptu audience with her. Tell her I am unavailable."',
              },
              {
                speaker: 'House Steward',
                portrait: 'mansion_butler',
                body: 'The steward offers an apologetic, tight-lipped wince. n"My apologies, sir. I did try. Her Ladyship is already halfway down the hall and made it quite clear she is not taking no for an answer."',
              },
              {
                speaker: 'Pemberton Llew',
                portrait: 'pemberton_casual',
                body: 'Pemberton exhales sharply, pinching the bridge of his nose in visible distaste before lowering his hand.\n\n"Tch... very well. Send her in."',
              },
              {
                speaker: 'Orion Llew',
                portrait: 'orion_casual',
                body: 'Orion pushes off from the bookshelf with a sly, knowing grin. "Well, I reckon that’s my cue to make myself scarce before the storm hits!"',
              },
              {
                speaker: 'Pemberton Llew',
                portrait: 'pemberton_casual',
                body: 'Pemberton holds up a single hand to stop him, a cool glint in his eye. "Stay where you are, Orion. I feel certain you are going to want to witness this."',
              },
            ],
            () => {
              if (!this.scene.isActive('FinStoryScene')) return;

              // Butler steps aside/exits while Lady Vane sweeps into the center of the room
              if (this.anims.exists('mansion-butler-walk')) {
                butlerSp.setFlipX(false).play('mansion-butler-walk');
              }
              this.tweens.add({
                targets: [butlerSp, butlerSh],
                x: doorX,
                y: doorY,
                alpha: 0,
                duration: 520,
                onComplete: () => {
                  butlerSp.destroy();
                  butlerSh.destroy();
                },
              });

              // Beat 9: Lady Vane enters and walks to the center
              const vivTargetH = h * (122 / 768);
              const vivWalkScale = vivTargetH / 242;
              const vivIdleScale = vivTargetH / 248;
              const vivHasWalk = this.textures.exists('npc_vivienne_locke_walk');
              const vivSh = this.add.image(doorX, doorY - 2, 'ground_shadow').setScale(0.8 * scaleMult, 0.52 * scaleMult).setDepth(doorY - 1);
              const vivSp = this.add
                .sprite(doorX, doorY, vivHasWalk ? 'npc_vivienne_locke_walk' : 'npc_vivienne_locke')
                .setOrigin(0.5, vivHasWalk ? 0.64 : 1)
                .setScale(vivHasWalk ? vivWalkScale : vivIdleScale)
                .setDepth(doorY);
              if (this.anims.exists('vivienne-locke-walk')) {
                vivSp.play('vivienne-locke-walk');
              }

              this.tweens.add({ targets: vivSh, x: w * 0.63, y: h * 0.51 - 2, duration: 860, ease: 'Sine.easeInOut' });
              this.tweens.add({
                targets: vivSp,
                x: w * 0.63,
                y: h * 0.51,
                duration: 860,
                ease: 'Sine.easeInOut',
                onUpdate: () => {
                  vivSp.setDepth(vivSp.y);
                  vivSh.setDepth(vivSp.y - 1);
                },
                onComplete: () => {
                  if (!this.scene.isActive('FinStoryScene')) return;
                  vivSp.anims.stop();
                  if (this.textures.exists('npc_vivienne_locke')) {
                    vivSp.setTexture('npc_vivienne_locke').setOrigin(0.5, 1).setScale(vivIdleScale).setFlipX(true);
                  }

                  // Beat 10: Pemberton comes to stand in front of her on the open rug
                  const pemWalkTex = this.anims.exists('pemberton-casual-walk') ? 'pemberton-casual-walk' : null;
                  if (pemWalkTex) {
                    pemSp.setFlipX(true).setScale(getLlewScaleForHeight('pemberton_casual', targetH)).play(pemWalkTex, true);
                  }
                  this.tweens.add({ targets: pemSh, x: w * 0.55, y: h * 0.48 - 2, duration: 680, ease: 'Sine.easeInOut' });
                  this.tweens.add({
                    targets: pemSp,
                    x: w * 0.55,
                    y: h * 0.48,
                    duration: 680,
                    ease: 'Sine.easeInOut',
                    onUpdate: () => {
                      pemSp.setDepth(pemSp.y);
                      pemSh.setDepth(pemSp.y - 1);
                    },
                    onComplete: () => {
                      if (!this.scene.isActive('FinStoryScene')) return;
                      pemSp.anims.stop();
                      if (this.textures.exists('pemberton_casual')) {
                        pemSp.setTexture('pemberton_casual').setFlipX(false).setScale(getLlewScaleForHeight('pemberton_casual', targetH));
                      }
                      // Orion turns to look toward Pemberton and Lady Vane on the rug
                      orionSp.setFlipX(false);

                      // Beat 11: Pause for 2 seconds
                      this.time.delayedCall(2000, () => {
                        if (!this.scene.isActive('FinStoryScene')) return;

                        // Beats 12-15: Lady Vane chides Pem -> Pem announces there will be no wedding
                        this.showLines(
                          [
                            {
                              speaker: 'Lady Vivienne Vane',
                              portrait: 'vivienne_locke',
                              body: 'Lady Vane snaps her fan shut with an imperious glare, sweeping her eyes dismissively over Pemberton.\n\n"Honestly, Pemberton! What manner of hospitality is this? Not a single reply to my couriers or my letters for weeks! Just what, pray tell, have you actually done to prepare for our wedding?"',
                            },
                            {
                              speaker: 'Pemberton Llew',
                              portrait: 'pemberton_casual',
                              body: 'He clasps his hands calmly behind his back, his expression unreadable, "Nothing."',
                            },
                            {
                              speaker: 'Lady Vivienne Vane',
                              portrait: 'vivienne_locke',
                              body: 'Her jaw tightens in sharp exasperation. "Nothing?! Unbelievable! Very well—if you cannot manage basic courtesy, I shall speak directly with Lady Elenora to speed this along!"',
                            },
                            {
                              speaker: 'Pemberton Llew',
                              portrait: 'pemberton_casual',
                              body: 'Pemberton cuts cleanly across her tirade, his voice steady as cold steel. "I have done nothing to prepare, Lady Vane, because there will be no wedding."',
                              onShow: () => {
                                // Beat 16: Music change: bgm_pemberton_theme
                                audioManager.playBgm('pemberton_theme', true);
                              },
                            },
                          ],
                          () => {
                            if (!this.scene.isActive('FinStoryScene')) return;
                            gameStore.seenStoryBeats.add('fin_story_lady_vane_rejected');

                            // Beats 17-28: Cutscene cutscene_pemberton_rejects_lady_vane
                            gameEvents.emit('ui:play-cutscene', {
                              noAutoSplit: true,
                              finishLabel: 'Continue',
                              panels: [
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Orion Llew',
                                  portrait: 'orion_casual',
                                  text: 'Orion’s jaw drops wide open in stunned amazement, barely catching himself before a sound escapes.',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Lady Vivienne Vane',
                                  portrait: 'vivienne_locke',
                                  text: 'Lady Vane blusters and splutters, pointing an accusing finger.\n\n"What—what on earth are you talking about? Need I remind you of the *Vane family pedigree* and the *scandal* you would bring upon yourself? Take that back *at once*, Pemberton, and not a whisper of this lapse shall leave this room."',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Pemberton Llew',
                                  portrait: 'pemberton_casual',
                                  text: 'He remains utterly composed, every syllable measured and final.\n\n"I have decided that bringing House Vane under the banner of House Llew is no longer a beneficial endeavor. Therefore, our engagement is officially ended. As of now."',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Lady Vivienne Vane',
                                  portrait: 'vivienne_locke',
                                  text: 'For a fleeting heartbeat, she freezes in shock, meeting Pemberton’s steady, unyielding gaze. She has never seen him stand his ground with such quiet authority... and infuriatingly, she finds it almost compelling.',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Lady Vivienne Vane',
                                  portrait: 'vivienne_locke',
                                  text: 'The surprise vanishes at once beneath fuming outrage. "Think of what you are throwing away! Think of the future we were to have together!"',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Pemberton Llew',
                                  portrait: 'pemberton_casual',
                                  text: '"I did think of it, Lady Vane. That is precisely why I made this choice."',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Orion Llew',
                                  portrait: 'orion_casual',
                                  text: 'Orion’s face turns bright crimson as he bites his knuckles, fighting with everything he has not to burst out laughing.',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Lady Vivienne Vane',
                                  portrait: 'vivienne_locke',
                                  text: 'Lady Vane’s eyes flash furiously toward Orion. "And what are *you* snickering at?! You half-witted, ill-mannered, and utter disgrace to your house!"',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Pemberton Llew',
                                  portrait: 'pemberton_casual',
                                  text: 'His composed smile vanishes in an instant, voice sharpening with protective heat.\n\n"Do not *ever* speak to my brother like that. This audience is over, Lady Vane. You may escort yourself out."',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Lady Vivienne Vane',
                                  portrait: 'vivienne_locke',
                                  text: 'Shaking with fury, she hitches up her emerald skirts.\n\n"House Vane will NOT forget this affront! Clearly you lacked the pedigree to match ours! Wait until I tell Lady Elenora of your insolence!"',
                                },
                                {
                                  image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
                                  chapter: 'Epilogue • A Polite Dissolution',
                                  speaker: 'Pemberton Llew',
                                  portrait: 'pemberton_casual',
                                  text: '"You are welcome to tell her whatever you please. However, my mother has already agreed that she no longer holds any say in my courtships going forward."',
                                },
                              ],
                              onComplete: () => {
                                if (!this.scene.isActive('FinStoryScene')) return;

                                // Beats 29-31: Lady Vane storms out shooting barbs -> Pem wishes her good day -> DOOR SLAM
                                this.showLines(
                                  [
                                    {
                                      speaker: 'Lady Vivienne Vane',
                                      portrait: 'vivienne_locke',
                                      body: 'Lady Vane marches toward the doorway, tossing venomous barbs over her shoulder.\n\n"Mark my words, Pemberton Llew—House Vane *will* remember this insult!"',
                                      onShow: () => {
                                        if (this.anims.exists('vivienne-locke-walk')) {
                                          vivSp.setOrigin(0.5, 0.64).setScale(vivWalkScale).setFlipX(false).play('vivienne-locke-walk');
                                        }
                                        this.tweens.add({ targets: vivSh, x: doorX, y: doorY - 2, duration: 760 });
                                        this.tweens.add({
                                          targets: vivSp,
                                          x: doorX,
                                          y: doorY,
                                          duration: 760,
                                          onComplete: () => {
                                            vivSp.setVisible(false);
                                            vivSh.setVisible(false);
                                          },
                                        });
                                      },
                                    },
                                    {
                                      speaker: 'Pemberton Llew',
                                      portrait: 'pemberton_casual',
                                      body: 'Pemberton watches the doorway with effortless calm.\n\n"I certainly *hope* so. Good day, Lady Vane."',
                                    },
                                  ],
                                  () => {
                                    if (!this.scene.isActive('FinStoryScene')) return;
                                    // Beat 31: DOOR SLAM + Beat 32: 4 second pause
                                    audioManager.playDoorSlam();
                                    this.cameras.main.shake(180, 0.004);
                                    this.time.delayedCall(4000, () => {
                                      if (!this.scene.isActive('FinStoryScene')) return;

                                      // Beat 33: Orion walks up beside his brother on the rug and gives a low whistle
                                      if (this.anims.exists('orion-casual-walk')) {
                                        orionSp.setFlipX(false).setScale(getLlewScaleForHeight('orion_casual', targetH * 1.05)).play('orion-casual-walk');
                                      }
                                      this.tweens.add({ targets: orionSh, x: w * 0.60, y: h * 0.50 - 2, duration: 720, ease: 'Sine.easeInOut' });
                                      this.tweens.add({
                                        targets: orionSp,
                                        x: w * 0.60,
                                        y: h * 0.50,
                                        duration: 720,
                                        ease: 'Sine.easeInOut',
                                        onUpdate: () => {
                                          orionSp.setDepth(orionSp.y);
                                          orionSh.setDepth(orionSp.y - 1);
                                        },
                                        onComplete: () => {
                                          if (!this.scene.isActive('FinStoryScene')) return;
                                          orionSp.anims.stop();
                                          if (this.textures.exists('orion_casual')) {
                                            orionSp.setTexture('orion_casual').setFlipX(true).setScale(getLlewScaleForHeight('orion_casual', targetH * 1.05));
                                          }
                                          // Beats 34-36
                                          this.showLines(
                                            [
                                              {
                                                speaker: 'Orion Llew',
                                                portrait: 'orion_casual',
                                                body: 'Orion lets out a long, low whistle as he walks up beside his brother. "Damn, Pem... I don’t think I’ve ever seen you shut somebody down that cleanly before!"',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton_casual',
                                                body: 'He turns with a slow, arched eyebrow before breaking into a self-pleased smirk. "Have to admit, that felt remarkably good."',
                                              },
                                              {
                                                speaker: 'Orion Llew',
                                                portrait: 'orion_casual',
                                                body: 'Orion claps him heartily on the shoulder, grinning ear to ear. "You were right. I wouldn’t have wanted to miss that show for the whole kingdom!"',
                                              },
                                            ],
                                            () => {
                                              if (!this.scene.isActive('FinStoryScene')) return;
                                              // Beat 37: Pause 2 seconds
                                              this.time.delayedCall(2000, () => {
                                                if (!this.scene.isActive('FinStoryScene')) return;
                                                // Beats 38-41
                                                this.showLines(
                                                  [
                                                    {
                                                      speaker: 'Pemberton Llew',
                                                      portrait: 'pemberton_casual',
                                                      body: 'Pemberton glances toward the tall sunlit windows as the clock ticks. "The morning is wearing on, and we have places to be. Speaking of which, where has Hawke gotten off to?"',
                                                    },
                                                    {
                                                      speaker: 'Orion Llew',
                                                      portrait: 'orion_casual',
                                                      body: 'He snorts into his hand. "Oh, Hawke? He bolted out early... I think he’s going to *finally* ask Finch out."',
                                                    },
                                                    {
                                                      speaker: 'Pemberton Llew',
                                                      portrait: 'pemberton_casual',
                                                      body: 'Pemberton pauses a beat, blinking slightly before a quiet smile crosses his face.\n\n"...The Branwen girl? Huh. Good for him. Just so long as he makes it back in time for the gathering."',
                                                    },
                                                    {
                                                      speaker: 'Orion Llew',
                                                      portrait: 'orion_casual',
                                                      body: 'He grins enthusiastically and heads toward the hall. "I’m going to go get suited up. Meet you out by the fountain shortly!"',
                                                    },
                                                  ],
                                                  () => {
                                                    if (!this.scene.isActive('FinStoryScene')) return;
                                                    // Beat 42: Fade to black -> Front lawn of Llew estate
                                                    this.cameras.main.fadeOut(550, 0, 0, 0);
                                                    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                                      this.playPart8EstateLawnHearthguard();
                                                    });
                                                  }
                                                );
                                              });
                                            }
                                          );
                                        },
                                      });
                                    });
                                  }
                                );
                              },
                            });
                          }
                        );
                      });
                    },
                  });
                },
              });
            }
          );
        },
      });
    });
  }

  private playPart8EstateLawnHearthguard(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);

    // Beat 42: Front lawn of the Llew estate, bgm_llew_mansion
    audioManager.playBgm('llew_mansion', true);
    const bgKey = this.textures.exists('exterior_estate_grounds')
      ? 'exterior_estate_grounds'
      : 'interior_llew_library';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);

    const scaleMult = h / 768;
    const unitH = h * 0.22;
    gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
    const brentScale = unitH / 512;
    const pathScale = (unitH * 1.05) / 512;

    // Brent and Path wait on either side of the central fountain
    const brentSh = this.add.image(w * 0.37, h * 0.59 - 2, 'ground_shadow').setDepth(h * 0.59 - 1).setScale(0.85 * scaleMult, 0.46 * scaleMult);
    const brentSp = this.add.sprite(w * 0.37, h * 0.59, 'brent_unarmed').setOrigin(0.5, 1).setDepth(h * 0.59);
    this.setBrentFacing(brentSp, 'right', false, brentScale);

    const pathSh = this.add.image(w * 0.62, h * 0.60 - 2, 'ground_shadow').setDepth(h * 0.60 - 1).setScale(0.85 * scaleMult, 0.46 * scaleMult);
    const pathSp = this.add.sprite(w * 0.62, h * 0.60, 'path_dunning').setOrigin(0.5, 1).setDepth(h * 0.60);
    this.setPathFacing(pathSp, 'left', false, pathScale);

    this.cameras.main.fadeIn(500, 0, 0, 0);

    // Beat 43: Lady Vane rushes out of the north house door, walks around the left of the fountain brushing past Brent, and exits south through the gate
    const vivTargetH = h * 0.135;
    const vivWalkScale = vivTargetH / 242;
    const vivSh = this.add.image(w * 0.64, h * 0.29 - 2, 'ground_shadow').setDepth(h * 0.29 - 1).setScale(0.7 * scaleMult, 0.42 * scaleMult);
    const vivSp = this.add
      .sprite(w * 0.64, h * 0.29, this.textures.exists('npc_vivienne_locke_walk') ? 'npc_vivienne_locke_walk' : 'npc_vivienne_locke')
      .setOrigin(0.5, 0.64)
      .setDepth(h * 0.29)
      .setFlipX(true)
      .setScale(vivWalkScale);
    if (this.anims.exists('vivienne-locke-walk')) {
      vivSp.play('vivienne-locke-walk');
    }

    const onLadyVaneExited = () => {
      vivSp.destroy();
      vivSh.destroy();
    };

    const syncViv = () => {
      vivSp.setDepth(vivSp.y);
      vivSh.setDepth(vivSp.y - 1);
    };
    this.tweens.add({ targets: vivSh, x: w * 0.34, y: h * 0.57 - 2, duration: 920, ease: 'Sine.easeIn' });
    this.tweens.add({
      targets: vivSp,
      x: w * 0.34,
      y: h * 0.57,
      duration: 920,
      ease: 'Sine.easeIn',
      onUpdate: syncViv,
      onComplete: () => {
        if (!this.scene.isActive('FinStoryScene')) return;
        // Lady Vane bumps into Brent as she rushes past: play heavy impact SFX, shudder Brent for 2s, and pause 2s
        audioManager.playHeavyBodySlam();
        const origBrentX = brentSp.x;
        this.tweens.add({
          targets: [brentSp, brentSh],
          x: origBrentX + 7,
          duration: 50,
          yoyo: true,
          repeat: 19,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            brentSp.x = origBrentX;
            brentSh.x = origBrentX;
          },
        });

        this.tweens.add({ targets: vivSh, x: w * 0.28, y: h * 0.86 - 2, duration: 760, ease: 'Sine.easeOut' });
        this.tweens.add({
          targets: vivSp,
          x: w * 0.28,
          y: h * 0.86,
          duration: 760,
          ease: 'Sine.easeOut',
          onUpdate: syncViv,
          onComplete: onLadyVaneExited,
        });

        this.time.delayedCall(2000, () => {
          if (!this.scene.isActive('FinStoryScene')) return;

          // Beats 44-45: Brent & Path react
          this.showLines(
        [
          {
            speaker: 'Brent Branwen',
            portrait: 'brent',
            body: 'Brent stumbles half a step sideways as Lady Vane storms past him toward the front gates.\n\n"Whoa—what?! She nearly knocked me straight into the fountain! What on earth is going on inside the Llew house?"',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: 'Path gives an amused shrug. "With the Llews, Cutlass, one never really knows."',
          },
        ],
        () => {
          if (!this.scene.isActive('FinStoryScene')) return;

          // Beat 46-47: Hawke rushes in from the south gate, around the right side of the fountain, up to the north manor door
          const hawkeScale = getLlewScaleForHeight('hawke-travel-unarmed-run', h * 0.102);
          const hawkeSh = this.add.image(w * 0.28, h * 0.86 - 2, 'ground_shadow').setDepth(h * 0.86 - 1).setScale(0.65 * scaleMult, 0.38 * scaleMult);
          const hawkeSp = this.add
            .sprite(w * 0.28, h * 0.86, this.textures.exists('hawke_travel_unarmed_run') ? 'hawke_travel_unarmed_run' : 'hawke_travel_unarmed')
            .setOrigin(0.5, 1)
            .setDepth(h * 0.86)
            .setFlipX(false)
            .setScale(hawkeScale);
          if (this.anims.exists('hawke-travel-unarmed-run')) {
            hawkeSp.play('hawke-travel-unarmed-run');
          }

          const bubble = this.add
            .text(hawkeSp.x, hawkeSp.y - hawkeSp.displayHeight - 10, 'Crap! Crap! Crap! I’m late!', {
              fontFamily: 'Cinzel, Georgia, serif',
              fontSize: '15px',
              fontStyle: 'bold',
              color: '#fff6e0',
              backgroundColor: 'rgba(26, 16, 14, 0.90)',
              padding: { x: 10, y: 6 },
              stroke: '#120806',
              strokeThickness: 2,
            })
            .setOrigin(0.5, 1)
            .setDepth(900);

          const syncHawke = () => {
            hawkeSp.setDepth(hawkeSp.y);
            hawkeSh.setDepth(hawkeSp.y - 1);
            bubble.setPosition(hawkeSp.x, hawkeSp.y - hawkeSp.displayHeight - 10);
          };

          this.tweens.add({ targets: hawkeSh, x: w * 0.65, y: h * 0.63 - 2, duration: 2200, ease: 'Sine.easeIn' });
          this.tweens.add({
            targets: hawkeSp,
            x: w * 0.65,
            y: h * 0.63,
            duration: 2200,
            ease: 'Sine.easeIn',
            onUpdate: syncHawke,
            onComplete: () => {
              if (!this.scene.isActive('FinStoryScene')) return;
              this.tweens.add({ targets: hawkeSh, x: w * 0.64, y: h * 0.29 - 2, duration: 2200, ease: 'Sine.easeOut' });
              this.tweens.add({
                targets: hawkeSp,
                x: w * 0.64,
                y: h * 0.29,
                duration: 2200,
                ease: 'Sine.easeOut',
                onUpdate: syncHawke,
                onComplete: () => {
                  audioManager.playDoorSlam();
                  hawkeSp.destroy();
                  hawkeSh.destroy();
                  bubble.destroy();
                  if (!this.scene.isActive('FinStoryScene')) return;

                  // Beats 48-49
                  this.showLines(
                    [
                      {
                        speaker: 'Brent Branwen',
                        portrait: 'brent',
                        body: 'Brent stares at the front door as it snaps shut behind Hawke, then turns deadpan to Path. "Now do you see why I’m worried about having Llews for brothers-in-law?"',
                      },
                      {
                        speaker: 'Path Dunning',
                        portrait: 'path',
                        body: 'Path chuckles softly for a moment. Until his gaze lifts toward the manor steps and his eyes widen in genuine surprise.',
                      },
                    ],
                    () => {
                      if (!this.scene.isActive('FinStoryScene')) return;

                      // Both Brent and Path turn to look north toward the Llew brothers on the steps
                      this.setBrentFacing(brentSp, 'up', false, brentScale);
                      this.setPathFacing(pathSp, 'up', false, pathScale);

                      // Beat 50: Play music bgm_hearthguard_medley
                      audioManager.playBgm('hearthguard_medley', true);

                      // Beats 51-52: Llew brothers appear on the door steps in their Hearthguard gear
                      const hgPemScale = (h * 0.125) / 460;
                      const hgOrionScale = (h * 0.132) / 460;
                      const hgHawkeScale = (h * 0.106) / 460;

                      const pemSh = this.add.image(w * 0.64, h * 0.29 - 2, 'ground_shadow').setDepth(h * 0.29 - 1).setScale(0.75 * scaleMult, 0.42 * scaleMult);
                      const pemSp = this.add
                        .sprite(w * 0.64, h * 0.29, 'hearthguard_pemberton_walk_south')
                        .setOrigin(0.5, 1)
                        .setDepth(h * 0.29)
                        .setScale(hgPemScale);

                      const orionSh = this.add.image(w * 0.60, h * 0.29 - 2, 'ground_shadow').setDepth(h * 0.29 - 1).setScale(0.75 * scaleMult, 0.42 * scaleMult);
                      const orionSp = this.add
                        .sprite(w * 0.60, h * 0.29, 'hearthguard_orion_walk_south')
                        .setOrigin(0.5, 1)
                        .setDepth(h * 0.29)
                        .setScale(hgOrionScale);

                      const hawkeHgSh = this.add.image(w * 0.68, h * 0.29 - 2, 'ground_shadow').setDepth(h * 0.29 - 1).setScale(0.75 * scaleMult, 0.42 * scaleMult);
                      const hawkeHgSp = this.add
                        .sprite(w * 0.68, h * 0.29, 'hearthguard_hawke_walk_south')
                        .setOrigin(0.5, 1)
                        .setDepth(h * 0.29)
                        .setScale(hgHawkeScale);

                      if (this.anims.exists('hearthguard-pemberton-walk-south')) pemSp.play('hearthguard-pemberton-walk-south');
                      if (this.anims.exists('hearthguard-orion-walk-south')) orionSp.play('hearthguard-orion-walk-south');
                      if (this.anims.exists('hearthguard-hawke-walk-south')) hawkeHgSp.play('hearthguard-hawke-walk-south');

                      const walkBro = (
                        sp: Phaser.GameObjects.Sprite,
                        sh: Phaser.GameObjects.Image,
                        tx: number,
                        ty: number,
                        dur: number,
                        onDone?: () => void
                      ) => {
                        this.tweens.add({ targets: sh, x: tx, y: ty - 2, duration: dur, ease: 'Sine.easeInOut' });
                        this.tweens.add({
                          targets: sp,
                          x: tx,
                          y: ty,
                          duration: dur,
                          ease: 'Sine.easeInOut',
                          onUpdate: () => {
                            sp.setDepth(sp.y);
                            sh.setDepth(sp.y - 1);
                          },
                          onComplete: () => {
                            sp.anims.stop();
                            sp.setFrame(0);
                            onDone?.();
                          },
                        });
                      };

                      walkBro(orionSp, orionSh, w * 0.57, h * 0.37, 860);
                      walkBro(hawkeHgSp, hawkeHgSh, w * 0.66, h * 0.38, 880);
                      walkBro(pemSp, pemSh, w * 0.615, h * 0.37, 920, () => {
                        if (!this.scene.isActive('FinStoryScene')) return;
                        // Beat 53: Pause for 4 seconds
                        this.time.delayedCall(4000, () => {
                          if (!this.scene.isActive('FinStoryScene')) return;
                          gameStore.seenStoryBeats.add('fin_story_hearthguard_brothers_seen');

                          // Beats 54-56: Cutscene cutscene_hearthguard_brothers_estate
                          gameEvents.emit('ui:play-cutscene', {
                            noAutoSplit: true,
                            finishLabel: 'Continue',
                            panels: [
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Brent Branwen',
                                portrait: 'brent',
                                text: 'Brent’s jaw drops open as he stares dumbfounded at the three brothers in their gleaming Hearthguard armor.\n\n"...Whoa..."',
                              },
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Pemberton Llew',
                                portrait: 'hearthguard_pemberton',
                                text: 'Pemberton smirks faintly, adjusting one gauntleted cuff. "Close your mouth, Branwen, or you might catch some flies."',
                              },
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Path Dunning',
                                portrait: 'path',
                                text: 'Path lets out a low whistle of genuine admiration, taking in the burnished breastplates and crest-clasped cloaks.\n\n"Have to admit, you three look truly impressive. Fit to stand beside any banner in Teyrnas."',
                              },
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Brent Branwen',
                                portrait: 'brent',
                                text: 'Brent nods slowly, still blinking. "Honestly? Even having known you guys since forever, you’re pretty intimidating in that armor."',
                              },
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Orion Llew',
                                portrait: 'hearthguard_orion',
                                text: 'Orion breaks into a wide, triumphant grin and reaches over to fist-bump Brent. "Yeaaaah! Now *that’s* what I like to hear!"',
                              },
                              {
                                image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
                                chapter: 'Epilogue • The New Hearthguard',
                                speaker: 'Hawke Llew',
                                portrait: 'hearthguard_hawke',
                                text: 'Hawke rolls his shoulders inside the fitted pauldrons with a pleased smirk.\n\n"I wasn’t totally sold on this whole Hearthguard thing at first... but yeah, the gear definitely makes it worth it."',
                              },
                            ],
                            onComplete: () => {
                              if (!this.scene.isActive('FinStoryScene')) return;
                              gameStore.seenStoryBeats.add('fin_story_3_done');
                              this.playPart9EstateLawnHearthguardChat(
                                brentSp,
                                brentSh,
                                brentScale,
                                pathSp,
                                pathSh,
                                pathScale,
                                pemSp,
                                orionSp,
                                hawkeHgSp,
                                hawkeHgSh,
                                hgHawkeScale
                              );
                            },
                          });
                        });
                      });
                    }
                  );
                },
              });
            },
          });
        }
      );
        });
      },
    });
  }

  private playPart9EstateLawnHearthguardChat(
    brentSp: Phaser.GameObjects.Sprite,
    brentSh: Phaser.GameObjects.Image,
    brentScale: number,
    pathSp: Phaser.GameObjects.Sprite,
    pathSh: Phaser.GameObjects.Image,
    pathScale: number,
    _pemSp: Phaser.GameObjects.Sprite,
    _orionSp: Phaser.GameObjects.Sprite,
    hawkeHgSp: Phaser.GameObjects.Sprite,
    hawkeHgSh: Phaser.GameObjects.Image,
    hgHawkeScale: number
  ): void {
    const w = this.scale.width;
    const h = this.scale.height;

    // Fin Story 4 Beats 6-21
    this.showLines(
      [
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: 'Brent looks up toward Pemberton, resting a hand on his hip.\n\n"Seriously though, how have things been over here since everything settled?"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'He looks unmistakably pleased with himself, folding his arms lightly. "The estate is back in order and Mother’s memories... though slowly... have begun to return. So, considerably brighter than before, I’d say."',
        },
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: '"Lady Vane sure didn’t seem to agree. Nor did she seem to care if she knocked my hat into the fountain."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'Pemberton’s mouth twitches in dry amusement. "I’m hardly surprised. She is nursing a rather wounded ego after I broke off our engagement."',
        },
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: 'Brent blinks in surprise before breaking into an encouraging grin. "Wait—you actually dumped her? Good on you, Pem! Honestly, none of us ever liked how she treated you."',
        },
        {
          speaker: 'Path Dunning',
          portrait: 'path',
          body: '"A wise choice, Pemberton. You deserve someone who respects you *and* your brothers."',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hearthguard_hawke',
          body: '"Thank goodness! I was dreading having to call her ‘sister’ at family dinners!"',
        },
        {
          speaker: 'Orion Llew',
          portrait: 'hearthguard_orion',
          body: 'Orion leans forward with an eager grin, hands gesturing dramatically.\n\n"Oh, you guys should have seen it! There she was, ranting about pedigree and waving that fan like a sword, and Pem just stood there cool as winter ice and took every bit of wind straight out of her sails—"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'Pemberton cuts cleanly across Orion’s tall tale, though a faint smirk betrays him. "While I’ll admit it was one for the books, Orion, this is neither the time nor the place to spin yarns for bardic pursuit."',
        },
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: '"I’m really glad to hear it, though. I couldn’t imagine you stuck in such a mismatched situation."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'Pemberton nods in quiet appreciation, then his eyes catch the crisp white plume tucked into Brent’s hatband.\n\n"Wait a moment... that feather. You’ve been formally recognized by the wildlands Wardens."',
        },
        {
          speaker: 'Brent Branwen',
          portrait: 'brent',
          body: 'Brent touches the brim of his hat a little sheepishly. "Yeah... Marshal Dunstan dropped it on us out of the blue this morning. Oh, and Path got a rank too! He’s Hearth-Warden Dunning!"',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hearthguard_hawke',
          body: '"Niiiice! Look at you two!"',
        },
        {
          speaker: 'Orion Llew',
          portrait: 'hearthguard_orion',
          body: '"Congrats, man! You both earned every bit of it!"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'Pemberton measures Path up for a quiet moment with one upraised eyebrow.\n\n"It is a rare honor indeed for one who wields magic to be welcomed into the Wardens’ number. It seems you are a hedge-mage no longer, Dunning."',
        },
        {
          speaker: 'Path Dunning',
          portrait: 'path',
          body: 'Path offers a quiet, heartfelt smile, his fingers resting near the corded feather on his staff.\n\n"I am deeply honored... though honestly, the acceptance is what really means something to me."',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hearthguard_hawke',
          body: '"Hey, you’re practically one of us now, Path!"',
        },
        {
          speaker: 'Orion Llew',
          portrait: 'hearthguard_orion',
          body: 'Orion slings an arm briefly toward Pemberton with a teasing glance. "Absolutely! Part of the circle, no question. Right, Pem?"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'hearthguard_pemberton',
          body: 'Pemberton’s gaze softens with dry, genuine warmth. "I suppose, as one who bears a crimson spark myself, to say otherwise would be fairly hypocritical."',
        },
      ],
      () => {
        if (!this.scene.isActive('FinStoryScene')) return;

        // Beat 22: Pause 2 seconds
        this.time.delayedCall(2000, () => {
          if (!this.scene.isActive('FinStoryScene')) return;

          // Beats 23-29
          this.showLines(
            [
              {
                speaker: 'Brent Branwen',
                portrait: 'brent',
                body: 'Brent exhales softly, smiling at all of them. "It’s really good to see you guys. I’m still a little nervous about today, but..."',
              },
              {
                speaker: 'Orion Llew',
                portrait: 'hearthguard_orion',
                body: 'Orion thumps a fist confidently against his chestplate. "Don’t worry! We’re going to be right there with you."',
              },
              {
                speaker: 'Hawke Llew',
                portrait: 'hearthguard_hawke',
                body: '"Besides, the people in town have already taken to the idea of House Stellmere’s return."',
              },
              {
                speaker: 'Pemberton Llew',
                portrait: 'hearthguard_pemberton',
                body: 'Pemberton’s expression cools into crisp resolve. "And if anyone dares speak ill of House Stellmere’s rise to power, House Llew will deal with it swiftly."',
              },
              {
                speaker: 'Brent Branwen',
                portrait: 'brent',
                body: 'Brent chuckles nervously, rubbing his neck, "Heh... let’s hope it doesn’t come to that."',
              },
              {
                speaker: 'Path Dunning',
                portrait: 'path',
                body: 'Path glances toward the sunlit road beyond the gates. "We should probably get moving soon. Sullivan is certainly wondering where we all are."',
              },
              {
                speaker: 'Hawke Llew',
                portrait: 'hearthguard_hawke',
                body: 'Hawke suddenly freezes, smacking his forehead with a groan. "Aw man! Just a second! I forgot something inside!"',
              },
            ],
            () => {
              if (!this.scene.isActive('FinStoryScene')) return;

              // Beat 30: Hawke runs back through the manor door
              if (this.anims.exists('hearthguard-hawke-walk-north')) {
                hawkeHgSp.setScale(hgHawkeScale).play('hearthguard-hawke-walk-north', true);
              }
              this.tweens.add({ targets: hawkeHgSh, x: w * 0.64, y: h * 0.29 - 2, duration: 760, ease: 'Sine.easeInOut' });
              this.tweens.add({
                targets: hawkeHgSp,
                x: w * 0.64,
                y: h * 0.29,
                duration: 760,
                ease: 'Sine.easeInOut',
                onUpdate: () => {
                  hawkeHgSp.setDepth(hawkeHgSp.y);
                  hawkeHgSh.setDepth(hawkeHgSp.y - 1);
                },
                onComplete: () => {
                  hawkeHgSp.setVisible(false);
                  hawkeHgSh.setVisible(false);
                  if (!this.scene.isActive('FinStoryScene')) return;

                  // Beats 31-32
                  this.showLines(
                    [
                      {
                        speaker: 'Pemberton Llew',
                        portrait: 'hearthguard_pemberton',
                        body: 'Pemberton sighs with affectionate exasperation, pinching the bridge of his nose before waving Brent and Path along.\n\n"Go on ahead without us. I will personally herd this pride of Lions. Let Sullivan know we’re on the way."',
                      },
                      {
                        speaker: 'Brent Branwen',
                        portrait: 'brent',
                        body: 'Brent laughs and gives a bright wave. "Will do! See you there!"',
                      },
                    ],
                    () => {
                      if (!this.scene.isActive('FinStoryScene')) return;

                      // Beat 33: Brent and Path exit south through the gate
                      this.walkHero(brentSp, brentSh, 'brent', w * 0.28, h * 0.86, 1250, 'down', brentScale);
                      this.walkHero(pathSp, pathSh, 'path', w * 0.32, h * 0.86, 1300, 'down', pathScale, () => {
                        gameStore.seenStoryBeats.add('fin_story_4_done');
                        void gameStore.saveNow();
                        this.cameras.main.fadeOut(550, 0, 0, 0);
                        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                          this.playPart10RestoredManorIntro();
                        });
                      });
                    }
                  );
                },
              });
            }
          );
        });
      }
    );
  }

  /**
   * Builds the one-off Restored Stellmere Manor exterior grounds (warm sunlit atmosphere,
   * living Moors trees around the manor, no ghosts/enemies, and open southern courtyard).
   */
  public buildRestoredStellmereManorGrounds(): {
    manorY: number;
    gateY: number;
    scaleMult: number;
  } {
    const w = this.scale.width;
    const h = this.scale.height;
    const scaleMult = h / 768;
    const cx = w * 0.5;
    const cy = h * 0.25;
    const manorY = cy + 124 * scaleMult;
    const gateY = cy + 276 * scaleMult;

    // Ground tile (same grass_tile as the Moors exterior)
    if (this.textures.exists('grass_tile')) {
      this.add.tileSprite(w * 0.5, h * 0.5, w, h, 'grass_tile').setDepth(0);
    } else {
      const bg = this.add.graphics().setDepth(0);
      bg.fillStyle(0x6e854d, 1);
      bg.fillRect(0, 0, w, h);
    }

    // Warm sunlit dirt/cobble approach path from the southern road up to the manor steps
    const pathGfx = this.add.graphics().setDepth(2);
    pathGfx.fillStyle(0xc4ab7e, 0.72);
    pathGfx.fillRoundedRect(cx - 56 * scaleMult, manorY - 12 * scaleMult, 112 * scaleMult, h - (manorY - 12 * scaleMult), 18);
    pathGfx.fillStyle(0xd8c298, 0.42);
    pathGfx.fillRoundedRect(cx - 42 * scaleMult, manorY - 4 * scaleMult, 84 * scaleMult, h - (manorY - 4 * scaleMult), 14);

    // Restored Stellmere Manor at the exact same relative scale (1.04) and offset as Haunted Manor
    this.add
      .image(cx, manorY - 10 * scaleMult, 'ground_shadow')
      .setScale(5.2 * scaleMult, 2.8 * scaleMult)
      .setAlpha(0.45)
      .setDepth(manorY - 40);
    const manorKey = this.textures.exists('props_restored_manor') ? 'props_restored_manor' : 'props_haunted_manor';
    this.add
      .image(cx, manorY, manorKey)
      .setOrigin(0.5, 0.92)
      .setScale(1.04 * scaleMult)
      .setDepth(manorY);

    // Warm golden-amber window & portico glows (life and warmth restored)
    const winGlows = [
      { dx: -115, dy: -89, s: 1.5, a: 0.28 },
      { dx: 118, dy: -89, s: 1.5, a: 0.28 },
      { dx: 0, dy: -134, s: 1.9, a: 0.32 },
      { dx: 0, dy: 98, s: 2.2, a: 0.38 },
    ];
    for (const wg of winGlows) {
      if (this.textures.exists('soft_glow')) {
        const glow = this.add
          .image(cx + wg.dx * scaleMult, cy + wg.dy * scaleMult, 'soft_glow')
          .setTint(0xffd27a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(wg.s * scaleMult)
          .setAlpha(wg.a)
          .setDepth(manorY + 8);
        this.tweens.add({
          targets: glow,
          alpha: wg.a * 0.72,
          duration: 1900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // Estate fence & stone pillars with warm sunlit stone tint (wide open central gateway)
    const fenceSegmentsX = [cx - 420 * scaleMult, cx - 295 * scaleMult, cx - 170 * scaleMult, cx + 170 * scaleMult, cx + 295 * scaleMult, cx + 420 * scaleMult];
    for (const fx of fenceSegmentsX) {
      if (this.textures.exists('props_graveyard_fence_h')) {
        this.add
          .image(fx, gateY, 'props_graveyard_fence_h')
          .setOrigin(0.5, 0.88)
          .setScale(0.36 * scaleMult)
          .setTint(0xf2e4cc)
          .setDepth(gateY);
      }
    }
    for (const px of [cx - 98 * scaleMult, cx + 98 * scaleMult, cx - 492 * scaleMult, cx + 492 * scaleMult]) {
      this.add.image(px, gateY + 6 * scaleMult, 'ground_shadow').setScale(0.7 * scaleMult, 0.45 * scaleMult).setDepth(gateY - 2);
      if (this.textures.exists('props_graveyard_pillar')) {
        this.add
          .image(px, gateY + 6 * scaleMult, 'props_graveyard_pillar')
          .setOrigin(0.5, 0.92)
          .setScale(0.34 * scaleMult)
          .setTint(0xf5e9d4)
          .setDepth(gateY + 6);
      }
    }

    // Living Moors trees framing the manor (left, right, and upper perimeter — none south of the fence)
    const livingTrees: Array<{ x: number; y: number; key: 'props_tree' | 'props_pine_tree'; s: number; flip?: boolean }> = [
      { x: cx - 510 * scaleMult, y: cy - 30 * scaleMult, key: 'props_tree', s: 0.72, flip: false },
      { x: cx - 420 * scaleMult, y: cy + 95 * scaleMult, key: 'props_pine_tree', s: 0.68, flip: false },
      { x: cx - 540 * scaleMult, y: cy + 205 * scaleMult, key: 'props_tree', s: 0.76, flip: true },
      { x: cx - 355 * scaleMult, y: cy - 115 * scaleMult, key: 'props_pine_tree', s: 0.62, flip: true },
      { x: cx + 510 * scaleMult, y: cy - 25 * scaleMult, key: 'props_tree', s: 0.74, flip: true },
      { x: cx + 420 * scaleMult, y: cy + 100 * scaleMult, key: 'props_pine_tree', s: 0.68, flip: true },
      { x: cx + 545 * scaleMult, y: cy + 200 * scaleMult, key: 'props_tree', s: 0.75, flip: false },
      { x: cx + 365 * scaleMult, y: cy - 110 * scaleMult, key: 'props_pine_tree', s: 0.62, flip: false },
    ];
    for (const tr of livingTrees) {
      this.add
        .image(tr.x, tr.y - 4 * scaleMult, 'ground_shadow')
        .setScale(1.7 * tr.s * scaleMult, 0.9 * tr.s * scaleMult)
        .setAlpha(0.32)
        .setDepth(tr.y - 4);
      if (this.textures.exists(tr.key)) {
        this.add
          .image(tr.x, tr.y, tr.key)
          .setOrigin(0.5, 0.92)
          .setScale(tr.s * scaleMult)
          .setFlipX(Boolean(tr.flip))
          .setDepth(tr.y);
      }
    }

    // Warm sunlit atmosphere overlay + gentle golden motes drifting over the lawn
    if (this.textures.exists('soft_glow')) {
      this.add
        .image(cx, cy + 40 * scaleMult, 'soft_glow')
        .setTint(0xffe7ad)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(9.5 * scaleMult, 6.2 * scaleMult)
        .setAlpha(0.16)
        .setDepth(3500);
    }
    for (let i = 0; i < 16; i++) {
      const mx = Phaser.Math.Between(Math.round(w * 0.14), Math.round(w * 0.86));
      const my = Phaser.Math.Between(Math.round(h * 0.18), Math.round(h * 0.90));
      const mote = this.add
        .circle(mx, my, Phaser.Math.FloatBetween(1.6, 3.0), 0xffe8a6, 0.55)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3600);
      this.tweens.add({
        targets: mote,
        y: my - Phaser.Math.Between(18, 42),
        x: mx + Phaser.Math.Between(-16, 16),
        alpha: { from: 0.15, to: 0.7 },
        duration: Phaser.Math.Between(2200, 3800),
        yoyo: true,
        repeat: -1,
        delay: i * 160,
        ease: 'Sine.easeInOut',
      });
    }

    return { manorY, gateY, scaleMult };
  }

  private playPart10RestoredManorIntro(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.exploreActive = false;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor('#050408');

    const laterCard = this.add
      .text(w * 0.5, h * 0.48, 'A short time later...', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#f5e8cc',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(500)
      .setAlpha(0);

    this.tweens.add({
      targets: laterCard,
      alpha: 1,
      duration: 850,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        this.time.delayedCall(2600, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          this.tweens.add({
            targets: laterCard,
            alpha: 0,
            duration: 550,
            onComplete: () => {
              laterCard.destroy();
              if (this.scene.isActive('FinStoryScene')) {
                this.playFinStory5Manor();
              }
            },
          });
        });
      },
    });
  }

  private playPart10RestoredManorExplore(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);
    this.cameras.main.resetFX();

    const { gateY, scaleMult } = this.buildRestoredStellmereManorGrounds();

    const unitH = h * 0.22;
    gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
    this.exploreBrentScale = unitH / 512;
    this.explorePathScale = (unitH * 0.90) / 512;
    this.exploreFacing = 'up';
    this.explorePathFacing = 'up';
    this.exploreMoving = false;
    this.explorePathMoving = false;
    this.exploreClickTarget = null;

    const startX = w * 0.5;
    const startY = Math.min(h - 48, gateY + 90 * scaleMult);
    this.exploreBrentSh = this.add
      .image(startX, startY - 2, 'ground_shadow')
      .setDepth(startY - 1)
      .setScale(0.85 * scaleMult, 0.46 * scaleMult);
    this.exploreBrent = this.add
      .sprite(startX, startY, 'brent_unarmed_back')
      .setOrigin(0.5, 1)
      .setDepth(startY);
    this.setBrentFacing(this.exploreBrent, 'up', false, this.exploreBrentScale);

    const pathStartX = startX + 46 * scaleMult;
    const pathStartY = Math.min(h - 36, startY + 18 * scaleMult);
    this.explorePathSh = this.add
      .image(pathStartX, pathStartY - 2, 'ground_shadow')
      .setDepth(pathStartY - 1)
      .setScale(0.85 * scaleMult, 0.46 * scaleMult);
    this.explorePath = this.add
      .sprite(pathStartX, pathStartY, 'path_back')
      .setOrigin(0.5, 1)
      .setDepth(pathStartY)
      .setScale(this.explorePathScale * getPartyAnimScaleComp('path_back'));

    if (this.input.keyboard) {
      this.exploreCursors = this.input.keyboard.createCursorKeys();
      this.exploreWasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.exploreActive) return;
      this.exploreClickTarget = { x: pointer.worldX, y: pointer.worldY };
    });

    this.add
      .text(w * 0.5, 22, 'Restored Stellmere Manor Grounds (WASD / Arrows or Click to Walk)', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: '15px',
        color: '#fff6e0',
        backgroundColor: 'rgba(24, 18, 12, 0.78)',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5, 0)
      .setDepth(4000);

    gameEvents.emit('ui:dialogue-state', false);
    this.cameras.main.fadeIn(500, 0, 0, 0);
    this.exploreActive = true;
  }

  public update(_time: number, delta: number): void {
    if (!this.exploreActive || !this.exploreBrent || !this.exploreBrentSh) return;

    const dt = Math.min(0.05, delta / 1000);
    const w = this.scale.width;
    const h = this.scale.height;
    const speed = 220 * (h / 768);

    let vx = 0;
    let vy = 0;
    if (this.exploreCursors?.left.isDown || this.exploreWasd?.A.isDown) vx -= 1;
    if (this.exploreCursors?.right.isDown || this.exploreWasd?.D.isDown) vx += 1;
    if (this.exploreCursors?.up.isDown || this.exploreWasd?.W.isDown) vy -= 1;
    if (this.exploreCursors?.down.isDown || this.exploreWasd?.S.isDown) vy += 1;

    if (vx !== 0 || vy !== 0) {
      this.exploreClickTarget = null;
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
    } else if (this.exploreClickTarget) {
      const dx = this.exploreClickTarget.x - this.exploreBrent.x;
      const dy = this.exploreClickTarget.y - this.exploreBrent.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        vx = dx / dist;
        vy = dy / dist;
      } else {
        this.exploreClickTarget = null;
      }
    }

    const moving = vx !== 0 || vy !== 0;
    if (moving) {
      this.exploreBrent.x = Phaser.Math.Clamp(this.exploreBrent.x + vx * speed * dt, 36, w - 36);
      this.exploreBrent.y = Phaser.Math.Clamp(this.exploreBrent.y + vy * speed * dt, h * 0.28, h - 24);
      this.exploreBrent.setDepth(this.exploreBrent.y);
      this.exploreBrentSh.setPosition(this.exploreBrent.x, this.exploreBrent.y - 2).setDepth(this.exploreBrent.y - 1);

      const dir: FacingDirection =
        Math.abs(vx) >= Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
      if (!this.exploreMoving || dir !== this.exploreFacing) {
        this.exploreFacing = dir;
        this.exploreMoving = true;
        this.setBrentFacing(this.exploreBrent, dir, true, this.exploreBrentScale);
      }
    } else if (this.exploreMoving) {
      this.exploreMoving = false;
      this.setBrentFacing(this.exploreBrent, this.exploreFacing, false, this.exploreBrentScale);
    }

    if (this.explorePath && this.explorePathSh) {
      const followDist = 48 * (h / 768);
      const dx = this.exploreBrent.x - this.explorePath.x;
      const dy = this.exploreBrent.y - this.explorePath.y;
      const dist = Math.hypot(dx, dy);
      if (dist > followDist) {
        const pvx = dx / dist;
        const pvy = dy / dist;
        this.explorePath.x += pvx * speed * 0.94 * dt;
        this.explorePath.y += pvy * speed * 0.94 * dt;
        this.explorePath.setDepth(this.explorePath.y);
        this.explorePathSh.setPosition(this.explorePath.x, this.explorePath.y - 2).setDepth(this.explorePath.y - 1);

        const pDir: FacingDirection =
          Math.abs(pvx) >= Math.abs(pvy) ? (pvx < 0 ? 'left' : 'right') : pvy < 0 ? 'up' : 'down';
        if (!this.explorePathMoving || pDir !== this.explorePathFacing) {
          this.explorePathFacing = pDir;
          this.explorePathMoving = true;
          this.setPathFacing(this.explorePath, pDir, true, this.explorePathScale);
        }
      } else if (this.explorePathMoving) {
        this.explorePathMoving = false;
        this.setPathFacing(this.explorePath, this.explorePathFacing, false, this.explorePathScale);
      }
    }
  }

  // =========================================================================
  // FIN STORY 5 — Restored Stellmere Manor Reunion & Outside the Starwell
  // =========================================================================

  private setLivingChildPose(
    sp: Phaser.GameObjects.Sprite,
    kid: 'toby' | 'julian' | 'clara' | 'evelyn',
    dir: 'east' | 'west' | 'north' | 'south',
    moving: boolean,
    targetVisualH: number,
    speedMult = 1
  ): void {
    const standH: Record<'toby' | 'julian' | 'clara' | 'evelyn', number> = {
      toby: 400,
      julian: 400,
      clara: 452,
      evelyn: 400,
    };
    const walkH: Record<'toby' | 'julian' | 'clara' | 'evelyn', number> = {
      toby: 402,
      julian: 395,
      clara: 445,
      evelyn: 398,
    };
    sp.anims.stop();
    const walkAnim = `${kid}-living-walk-${dir}`;
    if (moving && this.anims.exists(walkAnim)) {
      sp.setFlipX(false).setScale(targetVisualH / walkH[kid]);
      sp.play(walkAnim, true);
      sp.anims.timeScale = speedMult;
      return;
    }
    const standKey = `${kid}_living_stand_${dir}`;
    if (this.textures.exists(standKey)) sp.setTexture(standKey);
    sp.setFlipX(false).setScale(targetVisualH / standH[kid]);
  }

  private setMorwenLivingPose(
    sp: Phaser.GameObjects.Sprite,
    dir: 'east' | 'west' | 'north' | 'south',
    moving: boolean,
    targetVisualH: number
  ): void {
    sp.anims.stop();
    const scale = targetVisualH / 250;
    const walkAnim = `morwen-living-walk-${dir}`;
    if (moving && this.anims.exists(walkAnim)) {
      sp.setFlipX(false).setScale(scale).play(walkAnim, true);
      return;
    }
    const standKey = `morwen_living_stand_${dir}`;
    if (this.textures.exists(standKey)) sp.setTexture(standKey);
    sp.setFlipX(false).setScale(scale);
  }

  private playFinStory5Manor(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.exploreActive = false;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');

    // 1. Change music to bmg_stellmere
    audioManager.playBgm('stellmere');

    const { manorY, gateY, scaleMult } = this.buildRestoredStellmereManorGrounds();
    const unitH = h * 0.22;
    const brentScale = (unitH * 1.12) / 512;
    const pathScale = (unitH * 1.04) / 512;
    const adultVisualH = unitH * 0.62;
    const sulScale = adultVisualH / 244;
    const hgPemScale = adultVisualH / 480;
    const hgOrionScale = adultVisualH / 480;
    const hgHawkeScale = (adultVisualH * 0.80) / 460;
    const kidH: Record<'toby' | 'julian' | 'clara' | 'evelyn', number> = {
      toby: adultVisualH * 0.66,
      julian: adultVisualH * 0.74,
      clara: adultVisualH * 0.84,
      evelyn: adultVisualH * 0.64,
    };

    const manorDoorX = w * 0.5;
    const manorDoorY = manorY + 34 * scaleMult;
    const courtyardY = gateY + 78 * scaleMult;

    // 2. Brent & Path stand before the restored Stellmere mansion
    const brentSh = this.add
      .image(w * 0.45, courtyardY - 2, 'ground_shadow')
      .setDepth(courtyardY - 1)
      .setScale(0.85 * scaleMult, 0.46 * scaleMult);
    const brentSp = this.add.sprite(w * 0.45, courtyardY, 'brent_feathered_stand_east').setOrigin(0.5, 1).setDepth(courtyardY);
    this.setBrentFacing(brentSp, 'right', false, brentScale);

    const pathSh = this.add
      .image(w * 0.55, courtyardY + 4, 'ground_shadow')
      .setDepth(courtyardY + 3)
      .setScale(0.85 * scaleMult, 0.46 * scaleMult);
    const pathSp = this.add.sprite(w * 0.55, courtyardY + 6, 'path_stand_west').setOrigin(0.5, 1).setDepth(courtyardY + 6);
    this.setPathFacing(pathSp, 'left', false, pathScale);

    const manorBlackCover = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x050408, 1).setDepth(9999);
    this.tweens.add({
      targets: manorBlackCover,
      alpha: 0,
      duration: 650,
      ease: 'Sine.easeInOut',
      onComplete: () => manorBlackCover.destroy(),
    });

    // 2-7. Brent & Path discuss the restored Stellmere estate and the children
    this.time.delayedCall(750, () => {
      if (!this.scene.isActive('FinStoryScene')) return;
      this.showLines(
        [
          {
            speaker: 'Brent Branwen',
            portrait: 'brent_feathered',
            body: 'Brent tilts his head back to take in the sunlit gables and warm golden windows of Stellmere Manor. "Every time we visit, it looks less like the ruin we first found and more like a real home. Hard to believe how fast the estate has returned to life."',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: 'Path glances warmly along the stone portico. "I still don’t pretend to understand how all of it works, Brent. But I think releasing the memory echoes at the Veil Passage had something to do with it—almost like a parting gift from those who came before, thanking Sullivan for never giving up."',
          },
          {
            speaker: 'Brent Branwen',
            portrait: 'brent_feathered',
            body: '"Morwen’s return was miracle enough on its own. Though, I never expected all four Stellmere children to end up... well, un-ghosted."',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: 'Path chuckles softly, shaking his head. "There is almost certainly a more dignified arcane term for it than ‘un-ghosted.’"',
          },
          {
            speaker: 'Brent Branwen',
            portrait: 'brent_feathered',
            body: '"Oh yeah? What would that be, then?"',
          },
          {
            speaker: 'Path Dunning',
            portrait: 'path',
            body: '"I haven’t the faintest idea," Path admits with an easy grin. "I’m still a hedge-mage at heart, Cutlass. The higher realms of magic remain a polite mystery to me."',
          },
        ],
        () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // 8. Pause 2 seconds
          this.time.delayedCall(2000, () => {
            if (!this.scene.isActive('FinStoryScene')) return;

            // 9-10. Sullivan and Morwen appear at the manor entrance and walk down to Brent & Path
            const sulSh = this.add
              .image(manorDoorX - 24 * scaleMult, manorDoorY - 2, 'ground_shadow')
              .setDepth(manorDoorY - 1)
              .setScale(0.85 * scaleMult, 0.46 * scaleMult);
            const sulSp = this.add
              .sprite(manorDoorX - 24 * scaleMult, manorDoorY, 'sullivan_starlight_stand_south')
              .setOrigin(0.5, 1)
              .setDepth(manorDoorY)
              .setScale(sulScale);

            const morSh = this.add
              .image(manorDoorX + 26 * scaleMult, manorDoorY - 2, 'ground_shadow')
              .setDepth(manorDoorY - 1)
              .setScale(0.82 * scaleMult, 0.44 * scaleMult);
            const morSp = this.add
              .sprite(manorDoorX + 26 * scaleMult, manorDoorY, 'morwen_living_stand_south')
              .setOrigin(0.5, 1)
              .setDepth(manorDoorY);
            this.setMorwenLivingPose(morSp, 'south', false, adultVisualH * 0.94);

            this.setBrentFacing(brentSp, 'up', false, brentScale);
            this.setPathFacing(pathSp, 'up', false, pathScale);

            this.showLines(
              [
                {
                  speaker: 'Sullivan Stellmere',
                  portrait: 'sullivan',
                  body: 'The manor’s heavy oak doors swing open, and Sullivan steps onto the portico with a bright smile. "You’ve arrived!"',
                },
              ],
              () => {
                if (!this.scene.isActive('FinStoryScene')) return;
                if (this.anims.exists('sullivan-starlight-walk-south')) sulSp.play('sullivan-starlight-walk-south', true);
                this.setMorwenLivingPose(morSp, 'south', true, adultVisualH * 0.94);

                const sulTargetY = courtyardY - 62 * scaleMult;
                const morTargetY = courtyardY - 58 * scaleMult;
                this.tweens.add({
                  targets: sulSh,
                  x: w * 0.47,
                  y: sulTargetY - 2,
                  duration: 1100,
                  ease: 'Sine.easeInOut',
                });
                this.tweens.add({
                  targets: sulSp,
                  x: w * 0.47,
                  y: sulTargetY,
                  duration: 1100,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => sulSp.setDepth(sulSp.y),
                  onComplete: () => {
                    sulSp.anims.stop();
                    if (this.textures.exists('sullivan_starlight_stand_south')) sulSp.setTexture('sullivan_starlight_stand_south');
                  },
                });
                this.tweens.add({
                  targets: morSh,
                  x: w * 0.53,
                  y: morTargetY - 2,
                  duration: 1150,
                  ease: 'Sine.easeInOut',
                });
                this.tweens.add({
                  targets: morSp,
                  x: w * 0.53,
                  y: morTargetY,
                  duration: 1150,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => morSp.setDepth(morSp.y),
                  onComplete: () => {
                    this.setMorwenLivingPose(morSp, 'south', false, adultVisualH * 0.94);
                    // 11. Old friends chat warmly
                    this.showLines(
                      [
                        {
                          speaker: 'Morwen Stellmere',
                          portrait: 'morwen_living',
                          body: '"It is wonderful to see you both again! How have the roads been treating you?"',
                        },
                        {
                          speaker: 'Brent Branwen',
                          portrait: 'brent_feathered',
                          body: '"Busy enough to keep us honest, peaceful enough to let us sleep through the night. Seeing you two looking well makes the ride out worth every mile."',
                        },
                        {
                          speaker: 'Path Dunning',
                          portrait: 'path',
                          body: '"Indeed. The whole valley feels lighter whenever we visit."',
                        },
                        {
                          speaker: 'Sullivan Stellmere',
                          portrait: 'sullivan',
                          body: 'Sullivan laughs softly. "Just wait. I don’t think the quiet will last another ten seconds."',
                        },
                      ],
                      () => {
                        if (!this.scene.isActive('FinStoryScene')) return;
                        // 12. Pause 2 seconds
                        this.time.delayedCall(2000, () => {
                          if (!this.scene.isActive('FinStoryScene')) return;

                          // 13-15. All 4 Stellmere children burst from the doorway and race down!
                          const kidDefs: Array<{
                            id: 'toby' | 'julian' | 'clara' | 'evelyn';
                            sx: number;
                            tx: number;
                            ty: number;
                            endDir: 'east' | 'west' | 'north' | 'south';
                          }> = [
                            { id: 'toby', sx: manorDoorX - 28 * scaleMult, tx: w * 0.41, ty: courtyardY + 14 * scaleMult, endDir: 'east' },
                            { id: 'julian', sx: manorDoorX - 8 * scaleMult, tx: w * 0.48, ty: courtyardY + 20 * scaleMult, endDir: 'north' },
                            { id: 'clara', sx: manorDoorX + 10 * scaleMult, tx: w * 0.53, ty: courtyardY + 22 * scaleMult, endDir: 'north' },
                            { id: 'evelyn', sx: manorDoorX + 30 * scaleMult, tx: w * 0.59, ty: courtyardY + 14 * scaleMult, endDir: 'west' },
                          ];
                          const kids: Record<
                            'toby' | 'julian' | 'clara' | 'evelyn',
                            { sp: Phaser.GameObjects.Sprite; sh: Phaser.GameObjects.Image }
                          > = {} as never;

                          for (const kd of kidDefs) {
                            const sh = this.add
                              .image(kd.sx, manorDoorY - 2, 'ground_shadow')
                              .setDepth(manorDoorY - 1)
                              .setScale(0.55 * scaleMult, 0.3 * scaleMult);
                            const sp = this.add
                              .sprite(kd.sx, manorDoorY, `${kd.id}_living_stand_south`)
                              .setOrigin(0.5, 1)
                              .setDepth(manorDoorY);
                            this.setLivingChildPose(sp, kd.id, 'south', false, kidH[kd.id]);
                            kids[kd.id] = { sp, sh };
                          }

                          // 14. Very large dialogue box with very large wording
                          this.showLines(
                            [
                              {
                                speaker: 'Toby, Julian, Clara & Evelyn',
                                largeShout: true,
                                body: '"UNCLE BRENT!\nUNCLE PATH!"',
                              },
                            ],
                            () => {
                              if (!this.scene.isActive('FinStoryScene')) return;
                              // 15. Children sprint at full speed and hop around Brent & Path
                              let arrivedCount = 0;
                              for (const kd of kidDefs) {
                                const { sp, sh } = kids[kd.id];
                                this.setLivingChildPose(sp, kd.id, 'south', true, kidH[kd.id], 1.55);
                                this.tweens.add({ targets: sh, x: kd.tx, y: kd.ty - 2, duration: 760, ease: 'Quad.easeOut' });
                                this.tweens.add({
                                  targets: sp,
                                  x: kd.tx,
                                  y: kd.ty,
                                  duration: 760,
                                  ease: 'Quad.easeOut',
                                  onUpdate: () => sp.setDepth(sp.y),
                                  onComplete: () => {
                                    this.setLivingChildPose(sp, kd.id, kd.endDir, false, kidH[kd.id]);
                                    // Excited hop up and down
                                    this.tweens.add({
                                      targets: sp,
                                      y: kd.ty - 16 * scaleMult,
                                      duration: 180,
                                      yoyo: true,
                                      repeat: 2,
                                      ease: 'Sine.easeOut',
                                    });
                                    arrivedCount += 1;
                                    if (arrivedCount === kidDefs.length) {
                                      this.time.delayedCall(650, () => {
                                        if (!this.scene.isActive('FinStoryScene')) return;
                                        this.setBrentFacing(brentSp, 'down', false, brentScale);
                                        this.setPathFacing(pathSp, 'down', false, pathScale);
                                        // 16-17. Children chatter + Brent & Path respond
                                        this.showLines(
                                          [
                                            {
                                              speaker: 'Toby Stellmere',
                                              portrait: 'toby_living',
                                              body: '"You’re finally here! Did you bring your rapier, Uncle Brent? Did you fight any giant monsters on the road?!"',
                                            },
                                            {
                                              speaker: 'Julian Stellmere',
                                              portrait: 'julian_living',
                                              body: '"Wait, look at his hat! Uncle Brent got a new feather! Does that mean you’re an official Warden now?"',
                                            },
                                            {
                                              speaker: 'Clara Stellmere',
                                              portrait: 'clara_living',
                                              body: '"Uncle Path! I practiced drawing the little star-sigil you showed me last time. Will you teach me a real spell today?!"',
                                            },
                                            {
                                              speaker: 'Evelyn Stellmere',
                                              portrait: 'evelyn_living',
                                              body: '"And can you make the green sparkles float in the air again? Please, Uncle Path!"',
                                            },
                                            {
                                              speaker: 'Brent Branwen',
                                              portrait: 'brent_feathered',
                                              body: 'Brent laughs, kneeling slightly so all four children can see him clearly. "Easy there, squad! One question at a time. And yes, I brought plenty of stories for all of you."',
                                            },
                                            {
                                              speaker: 'Path Dunning',
                                              portrait: 'path',
                                              body: 'Path’s eyes crinkle with warmth. "I suppose I can spare a few wisps of magic for my favorite audience."',
                                            },
                                          ],
                                          () => {
                                            if (!this.scene.isActive('FinStoryScene')) return;
                                            // 18-20. Show cutscene_brent_path_children
                                            const artKids = 'assets/backgrounds/cutscene_brent_path_children.jpg';
                                            gameEvents.emit('ui:play-cutscene', {
                                              noAutoSplit: true,
                                              finishLabel: 'Continue',
                                              panels: [
                                                {
                                                  image: artKids,
                                                  chapter: 'Epilogue • House Stellmere',
                                                  speaker: 'Brent & Julian',
                                                  portrait: 'brent_feathered',
                                                  text: 'Brent unpins the crest-feather charm from his hat for Julian to inspect up close, explaining how the South Road Wardens award it for steady courage. Julian’s eyes shine as he asks if Brent will teach him some new footwork and parries soon.',
                                                },
                                                {
                                                  image: artKids,
                                                  chapter: 'Epilogue • House Stellmere',
                                                  speaker: 'Path, Toby, Clara & Evelyn',
                                                  portrait: 'path',
                                                  text: 'Beside them on the sunlit grass, Path conjures gentle ribbons of emerald light between his fingers. Toby and Evelyn lean in wide-eyed while Clara watches his hands carefully, declaring that she wants to be his student.',
                                                },
                                              ],
                                              onComplete: () => {
                                                if (!this.scene.isActive('FinStoryScene')) return;
                                                // 21-22. Arrange sprites to match cutscene_brent_path_children + Sullivan & Morwen off to the side
                                                const lawnY = courtyardY + 34 * scaleMult;
                                                brentSp.setPosition(w * 0.38, lawnY).setDepth(lawnY);
                                                brentSh.setPosition(w * 0.38, lawnY - 2).setDepth(lawnY - 1);
                                                this.setBrentFacing(brentSp, 'right', false, brentScale);

                                                kids.julian.sp.setPosition(w * 0.43, lawnY + 6 * scaleMult).setDepth(lawnY + 6 * scaleMult);
                                                kids.julian.sh.setPosition(w * 0.43, lawnY + 4 * scaleMult).setDepth(lawnY + 5 * scaleMult);
                                                this.setLivingChildPose(kids.julian.sp, 'julian', 'west', false, kidH.julian);

                                                pathSp.setPosition(w * 0.56, lawnY).setDepth(lawnY);
                                                pathSh.setPosition(w * 0.56, lawnY - 2).setDepth(lawnY - 1);
                                                this.setPathFacing(pathSp, 'left', false, pathScale);

                                                kids.clara.sp.setPosition(w * 0.51, lawnY + 8 * scaleMult).setDepth(lawnY + 8 * scaleMult);
                                                kids.clara.sh.setPosition(w * 0.51, lawnY + 6 * scaleMult).setDepth(lawnY + 7 * scaleMult);
                                                this.setLivingChildPose(kids.clara.sp, 'clara', 'east', false, kidH.clara);

                                                kids.toby.sp.setPosition(w * 0.61, lawnY + 6 * scaleMult).setDepth(lawnY + 6 * scaleMult);
                                                kids.toby.sh.setPosition(w * 0.61, lawnY + 4 * scaleMult).setDepth(lawnY + 5 * scaleMult);
                                                this.setLivingChildPose(kids.toby.sp, 'toby', 'west', false, kidH.toby);

                                                kids.evelyn.sp.setPosition(w * 0.56, lawnY + 18 * scaleMult).setDepth(lawnY + 18 * scaleMult);
                                                kids.evelyn.sh.setPosition(w * 0.56, lawnY + 16 * scaleMult).setDepth(lawnY + 17 * scaleMult);
                                                this.setLivingChildPose(kids.evelyn.sp, 'evelyn', 'north', false, kidH.evelyn);

                                                // Sullivan & Morwen off to the left side watching
                                                const sideY = courtyardY - 40 * scaleMult;
                                                sulSp.setPosition(w * 0.24, sideY).setDepth(sideY);
                                                sulSh.setPosition(w * 0.24, sideY - 2).setDepth(sideY - 1);
                                                if (this.textures.exists('sullivan_starlight_stand_east')) sulSp.setTexture('sullivan_starlight_stand_east').setFlipX(false);
                                                morSp.setPosition(w * 0.29, sideY + 6 * scaleMult).setDepth(sideY + 6 * scaleMult);
                                                morSh.setPosition(w * 0.29, sideY + 4 * scaleMult).setDepth(sideY + 5 * scaleMult);
                                                this.setMorwenLivingPose(morSp, 'east', false, adultVisualH * 0.94);

                                                // 23-27. Sullivan & Morwen talk quietly
                                                this.showLines(
                                                  [
                                                    {
                                                      speaker: 'Sullivan Stellmere',
                                                      portrait: 'sullivan',
                                                      body: 'Sullivan watches his siblings laughing in the sun, a quiet ache still lingering behind his smile. "I spent so many years worrying about keeping them safe that it’s hard to let it go."',
                                                    },
                                                    {
                                                      speaker: 'Morwen Stellmere',
                                                      portrait: 'morwen_living',
                                                      body: 'Morwen slips her hand gently into his. "I’ll be right beside you for all of it—and it looks like Brent and Path are more than happy to help, too."',
                                                    },
                                                    {
                                                      speaker: 'Sullivan Stellmere',
                                                      portrait: 'sullivan',
                                                      body: '"I know. It’s just... if today goes the way we hope, my duties to the Southlands may leave me with far less time at home than I’d like."',
                                                    },
                                                    {
                                                      speaker: 'Morwen Stellmere',
                                                      portrait: 'morwen_living',
                                                      body: 'Morwen chides him softly, bumping her shoulder against his. "Careful, love. Fearing lost time is what led us into trouble before. Look around you. Everyone you fought for is right here. Enjoy the present for what it is, and let tomorrow bring what it will."',
                                                    },
                                                    {
                                                      speaker: 'Sullivan Stellmere',
                                                      portrait: 'sullivan',
                                                      body: 'Sullivan lets out a quiet, grateful breath. "You’re right. I’ll do my best."',
                                                    },
                                                  ],
                                                  () => {
                                                    if (!this.scene.isActive('FinStoryScene')) return;
                                                    // 28. Pause 3 seconds
                                                    this.time.delayedCall(3000, () => {
                                                      if (!this.scene.isActive('FinStoryScene')) return;
                                                      // 29. Hearthguard Llew brothers walk in from the right, facing left the entire time
                                                      this.setPathFacing(pathSp, 'right', false, pathScale);
                                                      const llewStopY = courtyardY - 22 * scaleMult;
                                                      const pemSh = this.add.image(w * 0.94, llewStopY - 2, 'ground_shadow').setDepth(llewStopY - 1).setScale(0.85 * scaleMult, 0.46 * scaleMult);
                                                      const pemSp = this.add.sprite(w * 0.94, llewStopY, 'hearthguard_pemberton_stand_west').setOrigin(0.5, 1).setDepth(llewStopY).setScale(hgPemScale);
                                                      const oriSh = this.add.image(w * 0.98, llewStopY + 18 * scaleMult - 2, 'ground_shadow').setDepth(llewStopY + 18 * scaleMult - 1).setScale(0.85 * scaleMult, 0.46 * scaleMult);
                                                      const oriSp = this.add.sprite(w * 0.98, llewStopY + 18 * scaleMult, 'hearthguard_orion_stand_west').setOrigin(0.5, 1).setDepth(llewStopY + 18 * scaleMult).setScale(hgOrionScale);
                                                      const hawSh = this.add.image(w * 1.02, llewStopY + 26 * scaleMult - 2, 'ground_shadow').setDepth(llewStopY + 26 * scaleMult - 1).setScale(0.82 * scaleMult, 0.44 * scaleMult);
                                                      const hawSp = this.add.sprite(w * 1.02, llewStopY + 26 * scaleMult, 'hearthguard_hawke_stand_west').setOrigin(0.5, 1).setDepth(llewStopY + 26 * scaleMult).setScale(hgHawkeScale);

                                                      if (this.anims.exists('hearthguard-pemberton-walk-west')) pemSp.play('hearthguard-pemberton-walk-west', true);
                                                      if (this.anims.exists('hearthguard-orion-walk-west')) oriSp.play('hearthguard-orion-walk-west', true);
                                                      if (this.anims.exists('hearthguard-hawke-walk-west')) hawSp.play('hearthguard-hawke-walk-west', true);

                                                      this.tweens.add({ targets: pemSh, x: w * 0.76, duration: 1150, ease: 'Sine.easeInOut' });
                                                      this.tweens.add({
                                                        targets: pemSp,
                                                        x: w * 0.76,
                                                        duration: 1150,
                                                        ease: 'Sine.easeInOut',
                                                        onUpdate: () => pemSp.setDepth(pemSp.y),
                                                        onComplete: () => {
                                                          pemSp.anims.stop();
                                                          if (this.textures.exists('hearthguard_pemberton_stand_west')) pemSp.setTexture('hearthguard_pemberton_stand_west');
                                                        },
                                                      });
                                                      this.tweens.add({ targets: oriSh, x: w * 0.81, duration: 1200, ease: 'Sine.easeInOut' });
                                                      this.tweens.add({
                                                        targets: oriSp,
                                                        x: w * 0.81,
                                                        duration: 1200,
                                                        ease: 'Sine.easeInOut',
                                                        onUpdate: () => oriSp.setDepth(oriSp.y),
                                                        onComplete: () => {
                                                          oriSp.anims.stop();
                                                          if (this.textures.exists('hearthguard_orion_stand_west')) oriSp.setTexture('hearthguard_orion_stand_west');
                                                        },
                                                      });
                                                      this.tweens.add({ targets: hawSh, x: w * 0.85, duration: 1250, ease: 'Sine.easeInOut' });
                                                      this.tweens.add({
                                                        targets: hawSp,
                                                        x: w * 0.85,
                                                        duration: 1250,
                                                        ease: 'Sine.easeInOut',
                                                        onUpdate: () => hawSp.setDepth(hawSp.y),
                                                        onComplete: () => {
                                                          hawSp.anims.stop();
                                                          if (this.textures.exists('hearthguard_hawke_stand_west')) hawSp.setTexture('hearthguard_hawke_stand_west');
                                                          // 30-31. Sullivan calls "Llew!" and walks straight to Pemberton
                                                          this.showLines(
                                                            [
                                                              {
                                                                speaker: 'Sullivan Stellmere',
                                                                portrait: 'sullivan',
                                                                body: '"Llew!"',
                                                              },
                                                            ],
                                                            () => {
                                                              if (!this.scene.isActive('FinStoryScene')) return;
                                                              if (this.anims.exists('sullivan-starlight-walk-east')) sulSp.play('sullivan-starlight-walk-east', true);
                                                              this.tweens.add({ targets: sulSh, x: w * 0.70, y: llewStopY - 2, duration: 1050, ease: 'Sine.easeInOut' });
                                                              this.tweens.add({
                                                                targets: sulSp,
                                                                x: w * 0.70,
                                                                y: llewStopY,
                                                                duration: 1050,
                                                                ease: 'Sine.easeInOut',
                                                                onUpdate: () => sulSp.setDepth(sulSp.y),
                                                                onComplete: () => {
                                                                  sulSp.anims.stop();
                                                                  if (this.textures.exists('sullivan_starlight_stand_east')) sulSp.setTexture('sullivan_starlight_stand_east').setFlipX(false);
                                                                  // 32-33. Pemberton & Sullivan handshake + Hawke/Orion banter
                                                                  this.showLines(
                                                                    [
                                                                      {
                                                                        speaker: 'Pemberton Llew',
                                                                        portrait: 'hearthguard_pemberton',
                                                                        body: '"Stellmere!" Pemberton steps forward and clasps Sullivan’s forearm in a hearty, solid handshake. "Forgive our tardiness. Little brothers have an uncanny gift for misplacing things at the least convenient hour."',
                                                                      },
                                                                      {
                                                                        speaker: 'Hawke Llew',
                                                                        portrait: 'hearthguard_hawke',
                                                                        body: '"Hey! That crest pin was right where I left it! Someone set a stack of books right on top of it!"',
                                                                      },
                                                                      {
                                                                        speaker: 'Orion Llew',
                                                                        portrait: 'hearthguard_orion',
                                                                        body: 'Orion grins, elbowing Hawke lightly. "Right. Next you’ll tell us the pin buried itself under the books on its own."',
                                                                      },
                                                                    ],
                                                                    () => {
                                                                      if (!this.scene.isActive('FinStoryScene')) return;
                                                                      // 34-36. Children turn to Pemberton -> Big shout "UNCLE PEMBERTON!" -> race over while Pem backs away
                                                                      for (const kd of kidDefs) {
                                                                        this.setLivingChildPose(kids[kd.id].sp, kd.id, 'east', false, kidH[kd.id]);
                                                                      }
                                                                      this.showLines(
                                                                        [
                                                                          {
                                                                            speaker: 'Toby, Julian, Clara & Evelyn',
                                                                            largeShout: true,
                                                                            body: '"UNCLE PEMBERTON!"',
                                                                          },
                                                                        ],
                                                                        () => {
                                                                          if (!this.scene.isActive('FinStoryScene')) return;
                                                                          // Children race to Pemberton (Pemberton stands his ground)
                                                                          // Hawke & Orion slide back slightly to the right while still facing left; Sullivan slides back to the left
                                                                          this.tweens.add({ targets: [oriSp, oriSh], x: w * 0.86, duration: 700, ease: 'Quad.easeOut' });
                                                                          this.tweens.add({ targets: [hawSp, hawSh], x: w * 0.90, duration: 700, ease: 'Quad.easeOut' });
                                                                          this.tweens.add({ targets: [sulSp, sulSh], x: w * 0.64, duration: 700, ease: 'Quad.easeOut' });

                                                                          for (let i = 0; i < kidDefs.length; i++) {
                                                                            const kd = kidDefs[i];
                                                                            const { sp, sh } = kids[kd.id];
                                                                            this.setLivingChildPose(sp, kd.id, 'east', true, kidH[kd.id], 1.6);
                                                                            const tx = w * 0.72 + (i % 2) * 26 * scaleMult;
                                                                            const ty = llewStopY + (i - 1.5) * 14 * scaleMult;
                                                                            this.tweens.add({ targets: sh, x: tx, y: ty - 2, duration: 700, ease: 'Quad.easeOut' });
                                                                            this.tweens.add({
                                                                              targets: sp,
                                                                              x: tx,
                                                                              y: ty,
                                                                              duration: 700,
                                                                              ease: 'Quad.easeOut',
                                                                              onUpdate: () => sp.setDepth(sp.y),
                                                                              onComplete: () => {
                                                                                this.setLivingChildPose(sp, kd.id, 'east', false, kidH[kd.id]);
                                                                                this.tweens.add({
                                                                                  targets: sp,
                                                                                  y: ty - 16 * scaleMult,
                                                                                  duration: 180,
                                                                                  yoyo: true,
                                                                                  repeat: 10,
                                                                                  ease: 'Sine.easeOut',
                                                                                });
                                                                              },
                                                                            });
                                                                          }

                                                                          let egadsBox: Phaser.GameObjects.Container | null = null;
                                                                          this.time.delayedCall(700, () => {
                                                                            if (!this.scene.isActive('FinStoryScene')) return;
                                                                            const boxY = Math.max(58, pemSp.y - 124 * scaleMult);
                                                                            const bg = this.add
                                                                              .rectangle(0, 0, 124, 38, 0xf6ebd2, 0.98)
                                                                              .setStrokeStyle(2, 0x5c3a21);
                                                                            const txt = this.add
                                                                              .text(0, 0, 'EGADS!', {
                                                                                fontFamily: 'Cinzel, Georgia, serif',
                                                                                fontSize: '19px',
                                                                                fontStyle: 'bold',
                                                                                color: '#5a1616',
                                                                                align: 'center',
                                                                              })
                                                                              .setOrigin(0.5);
                                                                            egadsBox = this.add
                                                                              .container(pemSp.x, boxY, [bg, txt])
                                                                              .setDepth(600);
                                                                          });

                                                                          this.time.delayedCall(4700, () => {
                                                                              if (!this.scene.isActive('FinStoryScene')) return;
                                                                              egadsBox?.destroy();
                                                                              // 37-40. Cutscene: cutscene_pemberton_children_closeup
                                                                              const artPemKids = 'assets/backgrounds/cutscene_pemberton_children_closeup.jpg';
                                                                              gameEvents.emit('ui:play-cutscene', {
                                                                                noAutoSplit: true,
                                                                                finishLabel: 'Continue',
                                                                                panels: [
                                                                                  {
                                                                                    image: artPemKids,
                                                                                    chapter: 'Epilogue • House Stellmere',
                                                                                    speaker: 'Toby, Julian, Clara & Evelyn',
                                                                                    portrait: 'clara_living',
                                                                                    text: 'The four children swarm Pemberton in an instant, tugging eagerly at his Hearthguard cloak and talking all at once. "Uncle Pemberton! Will you show us the cool red magic again?"',
                                                                                  },
                                                                                  {
                                                                                    image: artPemKids,
                                                                                    chapter: 'Epilogue • House Stellmere',
                                                                                    speaker: 'Pemberton Llew',
                                                                                    portrait: 'hearthguard_pemberton',
                                                                                    text: 'Stiff-backed and utterly outmatched, Pemberton shoots a desperate glance across the lawn toward Sullivan and Morwen for rescue. Neither lifts a finger—they simply smile and watch him flounder.',
                                                                                  },
                                                                                  {
                                                                                    image: artPemKids,
                                                                                    chapter: 'Epilogue • House Stellmere',
                                                                                    speaker: 'Sullivan Stellmere',
                                                                                    portrait: 'sullivan',
                                                                                    text: 'Sullivan crosses his arms with mock severity. "Corrupting my siblings with shows of arcane bravado, Lord Llew?"',
                                                                                  },
                                                                                  {
                                                                                    image: artPemKids,
                                                                                    chapter: 'Epilogue • House Stellmere',
                                                                                    speaker: 'Pemberton Llew',
                                                                                    portrait: 'hearthguard_pemberton',
                                                                                    text: 'Pemberton clears his throat, trying in vain to salvage his dignity. "Would I do something like that?"',
                                                                                  },
                                                                                  {
                                                                                    image: artPemKids,
                                                                                    chapter: 'Epilogue • House Stellmere',
                                                                                    speaker: 'Sullivan Stellmere',
                                                                                    portrait: 'sullivan',
                                                                                    text: 'Sullivan’s grin widens. "Oh, absolutely."',
                                                                                  },
                                                                                ],
                                                                                onComplete: () => {
                                                                                  if (!this.scene.isActive('FinStoryScene')) return;
                                                                                  // 41-44. Post-cutscene banter
                                                                                  this.showLines(
                                                                                    [
                                                                                      {
                                                                                        speaker: 'Brent Branwen',
                                                                                        portrait: 'brent_feathered',
                                                                                        body: 'Brent and Path share a hearty laugh across the lawn. "I’ve fought alongside that man in the worst storms of the Southlands, and I have never seen him look half as terrified as he does right now."',
                                                                                      },
                                                                                    ],
                                                                                    () => {
                                                                                      if (!this.scene.isActive('FinStoryScene')) return;
                                                                                      // 45-59. Happy ending cutscenes: 4s slow fade to black + music fade before changing scenes
                                                                                      audioManager.fadeOutBgm(4000);
                                                                                      this.cameras.main.fadeOut(4000, 0, 0, 0);
                                                                                      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                                                                        if (!this.scene.isActive('FinStoryScene')) return;
                                                                                        this.children.removeAll(true);
                                                                                        this.cameras.main.setBackgroundColor('#050408');
                                                                                        this.add
                                                                                          .rectangle(w * 0.5, h * 0.5, w * 1.2, h * 1.2, 0x050408, 1)
                                                                                          .setDepth(10000);
                                                                                        this.cameras.main.resetFX();
                                                                                        audioManager.playBgm('path_theme');
                                                                                        const artManor = 'assets/backgrounds/cutscene_happy_ending_manor.jpg';
                                                                                        const artVillage = 'assets/backgrounds/cutscene_village_welcome.jpg';
                                                                                        const artUnited = 'assets/backgrounds/cutscene_ending_houses_united.jpg';
                                                                                        gameEvents.emit('ui:play-cutscene', {
                                                                                          noAutoSplit: true,
                                                                                          finishLabel: 'Continue',
                                                                                          panels: [
                                                                                          {
                                                                                            image: artManor,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Magic has always been a quiet, wondrous mystery to me. Yet watching the light of the Old Stars shine down on the Stellmere estate—returning the House of the High Protector to the Southlands Kingdom—it felt as though the realm itself was finally exhaling.',
                                                                                          },
                                                                                          {
                                                                                            image: artManor,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Each of the Stellmere children bears the Gift—perhaps the last of the dwindling number of Veiled in this land, with Graham no longer holding the power to spread it. Sullivan still carries that spark, though he has learned to wield it sparingly and with care.',
                                                                                          },
                                                                                          {
                                                                                            image: artManor,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Should those four grow up with even half their brother’s heart, there is no telling what good they might bring to this world. Whatever road lies ahead for House Stellmere, Brent and I intend to walk it with them.',
                                                                                          },
                                                                                          {
                                                                                            image: artVillage,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'That afternoon, backed by the South Road Wardens and House Llew, Sullivan revealed himself and his family to the people of Briarhollow. There he pledged to restore House Stellmere’s ancient duty as protectors of the Southlands.',
                                                                                          },
                                                                                          {
                                                                                            image: artVillage,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Old fears of magic and the Veiled did not vanish overnight. Yet the townsfolk remembered the quiet mystic who had walked beside the red-coated Hunter and his hedge-mender friend, holding back the fog and the shadows. Bit by bit, they began to offer him their trust.',
                                                                                          },
                                                                                          {
                                                                                            image: artVillage,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Sullivan has a way of winning people over when he puts his mind to it. Perhaps one day, the Southlands will truly become a home where those born with the spark of magic can live in peace—an ordinary life, which is all people like me ever wished for.',
                                                                                          },
                                                                                          {
                                                                                            image: artUnited,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Despite all of Brent’s apprehensions, that day ended better than either of us could have dared to dream.',
                                                                                          },
                                                                                          {
                                                                                            image: artUnited,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'Together, Houses Stellmere, Llew, and Branwen pledged to stand united in restoring our homelands after centuries of unrest.',
                                                                                          },
                                                                                          {
                                                                                            image: artUnited,
                                                                                            chapter: 'Epilogue • Path’s Chronicle',
                                                                                            speaker: 'Path Dunning (Narrator)',
                                                                                            portrait: 'path',
                                                                                            text: 'However... ours is not the only kingdom. And ours are not the only lands that struggle under the hold of a darkness that has spread deep.',
                                                                                          },
                                                                                        ],
                                                                                        onComplete: () => {
                                                                                          if (!this.scene.isActive('FinStoryScene')) return;
                                                                                          this.playFinStory5StarwellTransition();
                                                                                        },
                                                                                      });
                                                                                    });
                                                                                    }
                                                                                  );
                                                                                },
                                                                              });
                                                                            });
                                                                        }
                                                                      );
                                                                    }
                                                                  );
                                                                },
                                                              });
                                                            }
                                                          );
                                                        },
                                                      });
                                                    });
                                                  }
                                                );
                                              },
                                            });
                                          }
                                        );
                                      });
                                    }
                                  },
                                });
                              }
                            }
                          );
                        });
                      }
                    );
                  },
                });
              }
            );
          });
        }
      );
    });
  }

  private playFinStory5StarwellTransition(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    // 60-61. Music fades out -> Fade to black "A Year Later..."
    audioManager.fadeOutBgm(4000);
    this.cameras.main.fadeOut(4000, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (!this.scene.isActive('FinStoryScene')) return;
      this.children.removeAll(true);
      this.cameras.main.resetFX();
      this.cameras.main.setBackgroundColor('#050408');

      const yearCard = this.add
        .text(w * 0.5, h * 0.48, 'A Year Later...', {
          fontFamily: 'Cinzel, Georgia, serif',
          fontSize: '36px',
          fontStyle: 'bold',
          color: '#f5e8cc',
          align: 'center',
        })
        .setOrigin(0.5)
        .setDepth(500)
        .setAlpha(0);

      this.tweens.add({
        targets: yearCard,
        alpha: 1,
        duration: 900,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          this.time.delayedCall(2600, () => {
            if (!this.scene.isActive('FinStoryScene')) return;
            this.tweens.add({
              targets: yearCard,
              alpha: 0,
              duration: 550,
              onComplete: () => {
                yearCard.destroy();
                if (this.scene.isActive('FinStoryScene')) {
                  this.playFinStory5Starwell();
                }
              },
            });
          });
        },
      });
    });
  }

  /**
   * Builds the one-off Outside the Starwell (Tidelands) exterior scene:
   * coastal cliffs, ocean shoreline with gentle waves, and the Sunken Starwell ruin & obsidian pillars.
   */
  private buildOutsideStarwellTidelands(): { starwellX: number; starwellY: number; scaleMult: number } {
    const w = this.scale.width;
    const h = this.scale.height;
    const scaleMult = h / 768;

    // 1. Coastal Tidelands grass ground
    if (this.textures.exists('southern_road_grass_tile')) {
      this.add.tileSprite(w * 0.5, h * 0.5, w, h, 'southern_road_grass_tile').setDepth(0);
    } else if (this.textures.exists('grass_tile')) {
      this.add.tileSprite(w * 0.5, h * 0.5, w, h, 'grass_tile').setDepth(0);
    } else {
      const bg = this.add.graphics().setDepth(0);
      bg.fillStyle(0x556f49, 1);
      bg.fillRect(0, 0, w, h);
    }

    // 2. Northern/far Tidelands ocean shoreline & rolling sea foam
    const seaGfx = this.add.graphics().setDepth(1);
    seaGfx.fillStyle(0x285673, 0.92);
    seaGfx.fillRect(0, 0, w, h * 0.24);
    seaGfx.fillStyle(0x3b7496, 0.65);
    seaGfx.fillRect(0, h * 0.14, w, h * 0.10);
    seaGfx.fillStyle(0xc8b996, 0.85);
    seaGfx.fillRect(0, h * 0.23, w, h * 0.045);

    for (let i = 0; i < 6; i++) {
      const wave = this.add
        .ellipse(w * (0.12 + i * 0.16), h * 0.225, 190 * scaleMult, 12 * scaleMult, 0xe8f5ff, 0.45)
        .setDepth(2);
      this.tweens.add({
        targets: wave,
        y: h * 0.235,
        alpha: { from: 0.22, to: 0.55 },
        scaleX: { from: 0.9, to: 1.12 },
        duration: 2100 + i * 240,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 3. Dirt coastal trail from the western road leading toward the Sunken Starwell
    const roadGfx = this.add.graphics().setDepth(3);
    roadGfx.fillStyle(0x9b8864, 0.65);
    roadGfx.fillRoundedRect(-20, h * 0.57, w * 0.72, 64 * scaleMult, 20);

    // 4. The Sunken Starwell ruin & obsidian pillars on the right
    const starwellX = w * 0.75;
    const starwellY = h * 0.55;
    if (this.textures.exists('ground_shadow')) {
      this.add
        .image(starwellX, starwellY + 20 * scaleMult, 'ground_shadow')
        .setOrigin(0.5, 0.5)
        .setDisplaySize(460 * scaleMult, 210 * scaleMult)
        .setAlpha(0.36)
        .setDepth(10);
    }
    if (this.textures.exists('props_sunken_starwell_ruin')) {
      this.add
        .image(starwellX, starwellY, 'props_sunken_starwell_ruin')
        .setOrigin(0.5, 0.56)
        .setDisplaySize(420 * scaleMult, 420 * scaleMult)
        .setDepth(starwellY - 30);
    }
    if (this.textures.exists('collectable_halo')) {
      const oculusGlow = this.add
        .image(starwellX, starwellY - 6 * scaleMult, 'collectable_halo')
        .setTint(0x9fb8ff)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(1.15 * scaleMult)
        .setAlpha(0.28)
        .setDepth(starwellY - 20);
      this.tweens.add({
        targets: oculusGlow,
        alpha: { from: 0.18, to: 0.4 },
        duration: 2600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    const pillarOffsets = [
      { dx: -255, dy: -32, s: 0.78, flip: false },
      { dx: -180, dy: -148, s: 0.72, flip: true },
      { dx: 185, dy: -148, s: 0.74, flip: false },
      { dx: 250, dy: -32, s: 0.78, flip: true },
      { dx: -200, dy: 118, s: 0.70, flip: false },
      { dx: 205, dy: 118, s: 0.70, flip: true },
    ];
    for (const p of pillarOffsets) {
      const px = starwellX + p.dx * scaleMult;
      const py = starwellY + p.dy * scaleMult;
      if (this.textures.exists('ground_shadow')) {
        this.add.image(px, py - 2, 'ground_shadow').setScale(0.75 * scaleMult, 0.45 * scaleMult).setAlpha(0.32).setDepth(py - 4);
      }
      if (this.textures.exists('props_starwell_pillar')) {
        this.add
          .image(px, py, 'props_starwell_pillar')
          .setOrigin(0.5, 0.92)
          .setScale(p.s * scaleMult)
          .setFlipX(p.flip)
          .setDepth(py);
      }
    }

    return { starwellX, starwellY, scaleMult };
  }

  private playFinStory5Starwell(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    this.children.removeAll(true);
    this.cameras.main.resetFX();

    // 62. Build Outside of the Starwell in the Tidelands behind a black cover before fading in
    const blackCover = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x050408, 1).setDepth(9999);
    const { starwellX, starwellY, scaleMult } = this.buildOutsideStarwellTidelands();
    audioManager.setOceanShoreProximity(0.18);
    audioManager.startOceanAmbience();

    const targetY = h * 0.62;
    const nickTargetH = 104 * scaleMult;
    const barleyTargetH = 148 * scaleMult;
    const grayTargetH = 108 * scaleMult;

    // 63. Nick walks toward the Starwell from the left with Barley following
    const barleySh = this.add
      .image(w * 0.03, targetY + 4, 'ground_shadow')
      .setDepth(targetY + 3)
      .setScale(1.4 * scaleMult, 0.65 * scaleMult);
    const barleySp = this.add
      .sprite(w * 0.03, targetY + 6, 'barley_standalone_walk_side')
      .setOrigin(0.5, 1)
      .setDepth(targetY + 6)
      .setScale(barleyTargetH / 442);
    if (this.anims.exists('barley-standalone-walk-side')) {
      barleySp.play('barley-standalone-walk-side', true);
    }

    const nickSh = this.add
      .image(w * 0.11, targetY - 2, 'ground_shadow')
      .setDepth(targetY - 1)
      .setScale(0.85 * scaleMult, 0.46 * scaleMult);
    const nickSp = this.add
      .sprite(w * 0.11, targetY, 'nick_walk_side')
      .setOrigin(0.5, 1)
      .setDepth(targetY)
      .setScale(getNickScaleForHeight('nick-walk-side', nickTargetH));
    if (this.anims.exists('nick-walk-side')) {
      nickSp.play('nick-walk-side', true);
    }

    this.tweens.add({
      targets: blackCover,
      alpha: 0,
      duration: 650,
      ease: 'Sine.easeInOut',
      onComplete: () => blackCover.destroy(),
    });

    const nickStopX = w * 0.41;
    const barleyStopX = w * 0.30;
    this.tweens.add({ targets: barleySh, x: barleyStopX, duration: 1700, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: barleySp,
      x: barleyStopX,
      duration: 1700,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        barleySp.anims.stop();
        barleySp.setFrame(0);
      },
    });
    this.tweens.add({ targets: nickSh, x: nickStopX, duration: 1700, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: nickSp,
      x: nickStopX,
      duration: 1700,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        nickSp.anims.stop();
        const standTex = this.textures.exists('nick_side') ? 'nick_side' : 'npc_nick_revealed';
        nickSp.setTexture(standTex).setScale(getNickScaleForHeight(standTex, nickTargetH));

        // 64. Whistle twice (playHorseWhistle plays a two-note whistle once) and pause 2 seconds
        audioManager.playHorseWhistle();
        this.time.delayedCall(2000, () => {
          if (!this.scene.isActive('FinStoryScene')) return;
          // 65. Nick whistles and calls out Gray's name
          this.showLines(
            [
              {
                speaker: 'Nick',
                portrait: 'nick_revealed_normal_eyes',
                body: 'Nick lets out a sharp, familiar two-note whistle toward the sunken obsidian arches. When only the tide answers, he cups a hand beside his mouth. "Gray! You in there, old man? Don’t make me climb down those stairs!"',
              },
            ],
            () => {
              if (!this.scene.isActive('FinStoryScene')) return;
              // 66. Pause 2s -> play bgm_gray_stronghold
              this.time.delayedCall(2000, () => {
                if (!this.scene.isActive('FinStoryScene')) return;
                audioManager.playBgm('gray_stronghold');

                // 67. Older Gray appears at the Starwell and walks out closer to Nick
                const graySh = this.add
                  .image(starwellX - 24 * scaleMult, starwellY + 12 * scaleMult - 2, 'ground_shadow')
                  .setDepth(starwellY + 12 * scaleMult - 1)
                  .setScale(0.85 * scaleMult, 0.46 * scaleMult);
                const graySp = this.add
                  .sprite(starwellX - 24 * scaleMult, starwellY + 12 * scaleMult, 'older_gray_walk_west')
                  .setOrigin(0.5, 1)
                  .setDepth(starwellY + 12 * scaleMult)
                  .setScale(grayTargetH / 491);
                if (this.anims.exists('older-gray-walk-west')) {
                  graySp.play('older-gray-walk-west', true);
                }

                const grayStopX = w * 0.465;
                this.tweens.add({ targets: graySh, x: grayStopX, y: targetY - 2, duration: 1650, ease: 'Sine.easeInOut' });
                this.tweens.add({
                  targets: graySp,
                  x: grayStopX,
                  y: targetY,
                  duration: 1650,
                  ease: 'Sine.easeInOut',
                  onUpdate: () => graySp.setDepth(graySp.y),
                  onComplete: () => {
                    graySp.anims.stop();
                    if (this.textures.exists('older_gray_stand_west')) {
                      graySp.setTexture('older_gray_stand_west').setScale(grayTargetH / 496);
                    }
                    // 67-78. Nick & Gray reunion dialogue
                    this.showLines(
                      [
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: 'A weathered figure appears from the Starwell’s shadow, a far cry from the polished commander of the Stronghold that he once was. Silver streaks his temples, his hair has grown long over months of quiet penance, and late middle age sits plainly across his brow. He blinks across the sea wind. "...Niklas?"',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: 'Nick offers an easy, crooked grin. "In the flesh. Barley and I just happened to be passing the coast, and I figured someone ought to check if you’d turned to salt."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: '"...Actually... Truth be told, I’m carrying a message from Lord Stellmere."',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: 'Graham’s shoulders stiffen slightly for a moment before softening. "How... are they? The family... Morwen? I heard about the wedding. I wanted to send word, Niklas, truly.... I just didn’t know if my name would be... welcome beneath their roof."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: '"The house is full of noise and life, Pemberton terrified of his own godchildren, the whole works! Say... don’t you want to see them?"',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: 'Graham pauses, looking down at the flagstones. "You know I can’t. I am bound to keep watch over the Starwell."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: '"Oh, come off it, Gray. The Starwell has been silent as a grave for months. Every Hearthguard patrol says the same. Even Pemberton Llew noted your good conduct and dedication."',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: 'Graham lets out a dry, quiet breath. "It *has* been remarkably dull around here lately. Though I suppose dull is the best I could have asked for."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: 'Nick drops the teasing grin, resting a hand on his hip. "Then stop guarding empty stones and come with me."',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: '"Niklas, you know I’m not free to just walk away."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: '"Is that so?" Nick reaches into his coat and holds out a folded parchment sealed in Stellmere wax. "Written in Sullivan’s own hand. A full decree releasing you from the Starwell, on one tiny condition: that I keep an eye on you."',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'older_gray',
                          body: 'Graham stares at the seal, then lets out a long, exasperated groan. "I should have guessed you’d eventually talk the boy into doing something foolish."',
                        },
                        {
                          speaker: 'Nick',
                          portrait: 'nick_revealed_normal_eyes',
                          body: 'Nick laughs brightly, "You know me far too well, Gray."',
                        },
                      ],
                      () => {
                        if (!this.scene.isActive('FinStoryScene')) return;
                        // 79. Pause 2s -> fade out gray_stronghold, fade in bgm_nick_theme
                        audioManager.playBgm('none');
                        this.time.delayedCall(2000, () => {
                          if (!this.scene.isActive('FinStoryScene')) return;
                          audioManager.playBgm('nick_theme');
                          // 80. Nick turns serious about Hadrian and Linnet
                          this.showLines(
                            [
                              {
                                speaker: 'Nick',
                                portrait: 'nick_revealed_normal_eyes',
                                body: 'Nick’s smile fades, and his gaze drifting out toward the distant horizon. "I didn’t come here just for a stroll. ...Hadric and Linnet... they are out there somewhere... still caught up in the same darkness that claimed us all. I’m done running from it, Gray. I’m going to find them... but I can’t do it alone."',
                              },
                            ],
                            () => {
                              if (!this.scene.isActive('FinStoryScene')) return;
                              // 81. Pause 2s
                              this.time.delayedCall(2000, () => {
                                if (!this.scene.isActive('FinStoryScene')) return;
                                // 82-83. Gray's hesitation & Nick's resolve
                                this.showLines(
                                  [
                                    {
                                      speaker: 'Graham',
                                      portrait: 'older_gray',
                                      body: '"Need I remind you that I’ve been stripped of my power? I would be no help on a hunt like that. You and I both witnessed what that darkness was in our youth... we couldn’t fight it then, Niklas. What makes you think we could fight it now?"',
                                    },
                                    {
                                      speaker: 'Nick',
                                      portrait: 'nick_revealed_normal_eyes',
                                      body: '"The years aren’t passing any more slowly," Nick says quietly, his gaze steady. "And I can’t bear the thought of standing by any longer, doing nothing. Not anymore."',
                                    },
                                  ],
                                  () => {
                                    if (!this.scene.isActive('FinStoryScene')) return;
                                    // 84. Pause 2s
                                    this.time.delayedCall(2000, () => {
                                      if (!this.scene.isActive('FinStoryScene')) return;
                                      // 85. Gray's eyes flicker with a glimmer of his youth
                                      this.showLines(
                                        [
                                          {
                                            speaker: 'Graham Greaves',
                                            portrait: 'older_gray',
                                            body: 'For a heartbeat, something long-buried flickers behind Graham’s tired eyes—a faint spark of the man he was before the shadows touched him. "...Fine. What do we have to lose..?"',
                                          },
                                        ],
                                        () => {
                                          if (!this.scene.isActive('FinStoryScene')) return;
                                          // 86. Fade to Black & complete Fin Story 5
                                          audioManager.stopOceanAmbience(true);
                                          audioManager.setOceanShoreProximity(0);
                                          audioManager.fadeOutBgm(4000);
                                          gameStore.seenStoryBeats.add('fin_story_5_done');
                                          this.cameras.main.fadeOut(4000, 0, 0, 0);
                                          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
                                            if (!this.scene.isActive('FinStoryScene')) return;
                                            this.playFinStory6Slideshow();
                                          });
                                        }
                                      );
                                    });
                                  }
                                );
                              });
                            }
                          );
                        });
                      }
                    );
                  },
                });
              });
            }
          );
        });
      },
    });
  }

  // =========================================================================
  // FIN STORY 6 — The Journey Home Slideshow & Final Ending Screen
  // =========================================================================

  private playFinStory6Slideshow(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const scaleMult = h / 768;
    this.exploreActive = false;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor('#050408');

    const blackCover = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x050408, 1).setDepth(200);

    // 2. Picture frame overlay above the rotating slideshow images (never moves or changes)
    if (this.textures.exists('cutscene_scenic_frame_overlay')) {
      this.add.image(w * 0.5, h * 0.5, 'cutscene_scenic_frame_overlay').setDisplaySize(w, h).setDepth(50);
    }

    // 3. Bottom-center continuously walking Nick, Graham & Barley SD sprite
    if (this.textures.exists('nick_graham_barley_sd_walk')) {
      const sdScale = Math.max(1.1, 1.35 * scaleMult);
      const sdWalk = this.add
        .sprite(w * 0.5, h - 12 * scaleMult, 'nick_graham_barley_sd_walk')
        .setOrigin(0.5, 1)
        .setScale(sdScale)
        .setDepth(60);
      if (this.anims.exists('nick-graham-barley-sd-walk')) {
        sdWalk.play('nick-graham-barley-sd-walk', true);
      }
    }

    // 4-6. Play bgm_journey_home (4:14 = 254,000 ms) across 25 pictures equally
    const slideKeys = [
      'cutscene_old_friends',
      'cutscene_ending_01_lost_again',
      'cutscene_ending_02_shelter_from_storm',
      'cutscene_ending_03_stories_by_fire',
      'cutscene_ending_04_helping_hand',
      'cutscene_ending_05_wash_day',
      'cutscene_ending_06_remembering_old_friends',
      'cutscene_ending_07_morning_stretch',
      'cutscene_ending_08_sharing_apples',
      'cutscene_ending_09_thorny_trail',
      'cutscene_ending_10_campfire_song',
      'cutscene_ending_11_tavern_toast',
      'cutscene_ending_12_reading_the_map',
      'cutscene_ending_13_haircut',
      'cutscene_ending_14_badger_camp',
      'cutscene_ending_15_soup_shelter',
      'cutscene_ending_16_fishing_stream',
      'cutscene_ending_17_village_directions',
      'cutscene_ending_18_rope_bridge',
      'cutscene_ending_19_market_bargain',
      'cutscene_ending_20_tree_nap',
      'cutscene_ending_21_wolf_pack',
      'cutscene_ending_22_ruined_hearth',
      'cutscene_ending_23_campfire_stew',
      'cutscene_ending_24_distant_town',
    ];

    const totalSongMs = 254000; // 4:14
    const perSlideMs = totalSongMs / slideKeys.length; // 10,160 ms each
    const fadeMs = 1600;

    audioManager.playBgm('journey_home');

    const fitSlideCover = (img: Phaser.GameObjects.Image): Phaser.GameObjects.Image => {
      const iw = img.width || 1280;
      const ih = img.height || 720;
      const scale = Math.max(w / iw, h / ih);
      return img.setScale(scale);
    };

    let currentImg: Phaser.GameObjects.Image | null = null;
    if (this.textures.exists(slideKeys[0])) {
      currentImg = fitSlideCover(
        this.add
          .image(w * 0.5, h * 0.5, slideKeys[0])
          .setDepth(10)
          .setAlpha(0)
      );
      this.tweens.add({ targets: currentImg, alpha: 1, duration: 1400, ease: 'Sine.easeInOut' });
    }

    // 1. Fade in from black
    this.tweens.add({
      targets: blackCover,
      alpha: 0,
      duration: 1200,
      ease: 'Sine.easeInOut',
      onComplete: () => blackCover.destroy(),
    });

    let currentSlideIdx = 0;
    let slideshowEnded = false;
    let unbindEnd: (() => void) | null = null;
    let syncEvent: Phaser.Time.TimerEvent | null = null;
    let fallbackTimer: Phaser.Time.TimerEvent | null = null;
    let fallbackStartMs: number | null = null;
    const slideshowCreatedAt = this.time.now;

    const showSlideAt = (idx: number) => {
      if (idx <= currentSlideIdx || idx >= slideKeys.length) return;
      const nextKey = slideKeys[idx];
      currentSlideIdx = idx;
      if (!this.textures.exists(nextKey)) return;
      const prevImg = currentImg;
      const nextImg = fitSlideCover(
        this.add
          .image(w * 0.5, h * 0.5, nextKey)
          .setDepth(12)
          .setAlpha(0)
      );
      currentImg = nextImg;
      this.tweens.add({
        targets: nextImg,
        alpha: 1,
        duration: fadeMs,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          nextImg.setDepth(10);
          if (prevImg && prevImg.active) prevImg.destroy();
        },
      });
    };

    const finishSlideshow = () => {
      if (slideshowEnded || !this.scene.isActive('FinStoryScene')) return;
      slideshowEnded = true;
      unbindEnd?.();
      syncEvent?.remove(false);
      fallbackTimer?.remove(false);
      audioManager.fadeOutBgm(1000);
      const endBlack = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x050408, 0).setDepth(300);
      this.tweens.add({
        targets: endBlack,
        alpha: 1,
        duration: 4000,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (this.scene.isActive('FinStoryScene')) {
            this.showFinStory6EndingScreen();
          }
        },
      });
    };

    unbindEnd = audioManager.onBgmEnd('journey_home', finishSlideshow);

    syncEvent = this.time.addEvent({
      delay: 200,
      loop: true,
      callback: () => {
        if (slideshowEnded || !this.scene.isActive('FinStoryScene')) return;
        const seekSec = audioManager.getBgmSeek('journey_home');
        let elapsedMs: number;
        if (seekSec !== null) {
          elapsedMs = seekSec * 1000;
          fallbackStartMs = this.time.now - elapsedMs;
        } else {
          if (fallbackStartMs === null) {
            if (this.time.now - slideshowCreatedAt < 3000) return;
            fallbackStartMs = this.time.now;
          }
          elapsedMs = this.time.now - fallbackStartMs;
        }
        const targetIdx = Math.min(slideKeys.length - 1, Math.floor(elapsedMs / perSlideMs));
        if (targetIdx > currentSlideIdx) {
          showSlideAt(targetIdx);
        }
        if (elapsedMs >= totalSongMs) {
          finishSlideshow();
        }
      },
    });

    // Safety fallback in case audio is muted or blocked from starting
    fallbackTimer = this.time.delayedCall(totalSongMs + 6000, finishSlideshow);
  }

  private showFinStory6EndingScreen(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const scaleMult = h / 768;
    this.children.removeAll(true);
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor('#050408');

    // 11. Unlock all artwork in the gallery and persist completion unlock across sessions
    gameStore.seenStoryBeats.add('fin_story_5_done');
    gameStore.seenStoryBeats.add('fin_story_6_done');
    gameStore.seenStoryBeats.add('game_completed_unlock_all_art');
    markGalleryCompletedUnlockAll();

    // 7. Top middle "The End…?"
    this.add
      .text(w * 0.5, h * 0.16, 'The End…?', {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: `${Math.round(46 * scaleMult)}px`,
        fontStyle: 'bold',
        color: '#f5e6c4',
        stroke: '#1a120a',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(20);

    // 8. Centered endlessly looping pemberton_orion_hawke_sd_walk_sheet underneath
    if (this.textures.exists('pemberton_orion_hawke_sd_walk')) {
      const sdLlew = this.add
        .sprite(w * 0.5, h * 0.36, 'pemberton_orion_hawke_sd_walk')
        .setOrigin(0.5)
        .setScale(Math.max(0.95, 1.15 * scaleMult))
        .setDepth(20);
      if (this.anims.exists('pemberton-orion-hawke-sd-walk')) {
        sdLlew.play('pemberton-orion-hawke-sd-walk', true);
      }
    }

    // 9. Space below + completion message
    this.add
      .text(w * 0.5, h * 0.51, 'Thanks for journeying with us.\nYou’ve unlocked all the art in the gallery!', {
        fontFamily: 'Crimson Text, Georgia, serif',
        fontSize: `${Math.round(23 * scaleMult)}px`,
        color: '#e8d8b8',
        align: 'center',
        wordWrap: { width: Math.min(w * 0.82, 760) },
      })
      .setOrigin(0.5)
      .setDepth(20);

    // 10. Fantasy-styled DOM buttons: Save the Journey, View the Journey, Return to Main Title
    const existingOverlay = document.getElementById('fin-story-ending-overlay');
    if (existingOverlay) existingOverlay.remove();

    const overlay = document.createElement('div');
    overlay.id = 'fin-story-ending-overlay';
    overlay.style.cssText = [
      'position:fixed',
      'left:0',
      'right:0',
      'bottom:10vh',
      'display:flex',
      'flex-direction:column',
      'align-items:center',
      'gap:14px',
      'z-index:1200',
      'pointer-events:none',
    ].join(';');

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:center;gap:14px;pointer-events:auto;';

    const makeFantasyBtn = (label: string, accent: 'gold' | 'crimson' | 'slate'): HTMLButtonElement => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      const bg =
        accent === 'gold'
          ? 'linear-gradient(180deg, #6e4e1e 0%, #442e0e 100%)'
          : accent === 'crimson'
            ? 'linear-gradient(180deg, #6b2228 0%, #3d1216 100%)'
            : 'linear-gradient(180deg, #2d3442 0%, #191e28 100%)';
      btn.style.cssText = [
        `background:${bg}`,
        'color:#f6e8c8',
        'border:2px solid #c9a45c',
        'border-radius:8px',
        'padding:12px 24px',
        'font-family:Cinzel, Georgia, serif',
        'font-size:15px',
        'font-weight:700',
        'letter-spacing:0.05em',
        'cursor:pointer',
        'box-shadow:0 6px 18px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,236,185,0.28)',
        'transition:transform 0.14s ease, filter 0.14s ease',
      ].join(';');
      btn.addEventListener('mouseenter', () => {
        btn.style.transform = 'translateY(-2px)';
        btn.style.filter = 'brightness(1.12)';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translateY(0)';
        btn.style.filter = 'none';
      });
      return btn;
    };

    const btnGallery = makeFantasyBtn('View Art Gallery', 'crimson');
    btnGallery.addEventListener('click', () => {
      audioManager.playSfx('click');
      gameEvents.emit('ui:open-gallery');
    });

    const btnTitle = makeFantasyBtn('Return to Main Title', 'slate');
    btnTitle.addEventListener('click', () => {
      audioManager.playSfx('click');
      overlay.remove();
      this.scene.start('TitleScene');
    });

    btnRow.append(btnGallery, btnTitle);
    overlay.appendChild(btnRow);
    document.body.appendChild(overlay);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      overlay.remove();
    });
  }
}
