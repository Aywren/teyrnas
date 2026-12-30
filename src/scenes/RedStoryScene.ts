import Phaser from 'phaser';
import { ensureSceneAssets, registerLoadedAnimations } from '../assetLoader';
import { audioManager } from '../audio';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import type { DialoguePayload, PortraitId, SavedLocation } from '../types';

/**
 * Red Story Segment Scene (Red Story 1):
 * Opens inside Lady Llew's Stronghold Quarters after Nick's golden fast-travel,
 * plays out the Ward + Healing Seal barrier choreography, restores Pemberton,
 * Sullivan, and Graham to standing forms inside the chamber, then sends
 * Brent, Path, and Nick out to Gray's Stronghold in the Tidal Coast under
 * permanent Crimson Dusk to investigate The Sunken Starwell.
 */
export class RedStoryScene extends Phaser.Scene {
  private elapsed = 0;

  constructor() {
    super({ key: 'RedStoryScene' });
  }

  public preload(): void {
    ensureSceneAssets(this, ['core', 'PrototypeRealmScene']);
  }

  public create(data?: { part2ChamberReturn?: boolean }): void {
    registerLoadedAnimations(this);
    this.elapsed = 0;

    if (data?.part2ChamberReturn) {
      this.stageChamberAfterRedStory2();
      return;
    }

    gameStore.seenStoryBeats.add('red_story_started');
    gameStore.seenStoryBeats.delete('red_story_2_done');
    gameStore.seenStoryBeats.delete('red_story_3_done');
    gameStore.seenStoryBeats.delete('red_story_4_done');
    gameStore.seenStoryBeats.delete('red_story_breach_done');
    gameStore.seenStoryBeats.delete('red_story_gray_unravels_seen');
    gameStore.seenStoryBeats.delete('red_story_six_party_ready');
    gameStore.crimsonDuskActive = true;
    gameStore.crimsonDuskTimer = 0;

    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('screen:change', 'playing');
    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', true);

    audioManager.setForestDensity(0, false);
    audioManager.playBgm('greaves_binding', true);

    const w = this.scale.width;
    const h = this.scale.height;
    this.cameras.main.setBackgroundColor('#12060c');
    this.cameras.main.setBounds(0, 0, w, h);
    this.cameras.main.setScroll(0, 0);

    // Golden fade-in from Nick's teleport
    const goldEntry = this.add
      .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0xffe48c, 1)
      .setScrollFactor(0)
      .setDepth(3000)
      .setAlpha(1);
    this.tweens.add({
      targets: goldEntry,
      alpha: 0,
      duration: 900,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (goldEntry.active) goldEntry.destroy();
      },
    });
    this.time.delayedCall(1000, () => {
      if (goldEntry.active) goldEntry.destroy();
    });

    // Stronghold chamber where Lady Llew resided
    const bgKey = this.textures.exists('stronghold_lady_llew_quarters')
      ? 'stronghold_lady_llew_quarters'
      : 'cloister_central_chamber';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);

    // Red tint layers (placed at depth 2000-2002 above all sprites, below magic wards/seals at 2015+)
    const darkVignette = this.add.rectangle(w * 0.5, h * 0.5, w, h, 0x0b020c, 1).setDepth(2000).setAlpha(0.32);
    const crimsonSky = this.add
      .rectangle(w * 0.5, h * 0.5, w, h, 0x9e0f24, 1)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(2001)
      .setAlpha(0.68);
    const crimsonAdd = this.add
      .rectangle(w * 0.5, h * 0.5, w, h, 0xc41834, 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(2002)
      .setAlpha(0.18);

    const opaqueHeights: Record<string, number> = {
      pemberton: 504,
      pemberton_crimson_kneel_repent: 640,
      orion: 485,
      hawke: 438,
      hawke_travel: 438,
      lady_llew_front: 542,
      npc_lady_llew_walk: 502,
      brent: 496,
      brent_walk: 489,
      path_dunning: 492,
      path_stand_west: 496,
      path_walk: 487,
      sullivan_starlight_stand_south: 244,
      starlight_sullivan_hurt_kneeling: 640,
      transformed_gray_hurt_sprite: 640,
      transformed_gray_stand_east: 256,
      transformed_gray_stand_north: 256,
      morwen_half_ghost_stand_south: 256,
      morwen_half_ghost_stand_west: 256,
      npc_nick_revealed: 500,
    };

    const unitScale = 1.24;
    const placeChar = (
      x: number,
      y: number,
      tex: string,
      targetH: number,
      flipX = false,
      anim?: string
    ): Phaser.GameObjects.Sprite => {
      this.add.image(x, y - 2, 'ground_shadow').setDepth(y - 1).setScale(0.95, 0.58);
      const sp = this.add.sprite(x, y, tex).setOrigin(0.5, 1).setDepth(y).setFlipX(flipX);
      if (anim && this.anims.exists(anim)) {
        sp.play(anim);
        sp.anims.stop();
        sp.setOrigin(0.5, 1).setFlipX(flipX);
      }
      const hPx = opaqueHeights[tex] ?? (sp.height || 256);
      sp.setScale((targetH * unitScale) / Math.max(1, hPx));
      return sp;
    };

    // 6. Llew family grouped protectively on the dry open floor on the right around hurt Pemberton
    const pemSp = placeChar(
      w * 0.73,
      h * 0.57,
      this.textures.exists('pemberton_crimson_kneel_repent') ? 'pemberton_crimson_kneel_repent' : 'pemberton',
      158,
      false
    );
    placeChar(
      w * 0.68,
      h * 0.59,
      this.textures.exists('lady_llew_front') ? 'lady_llew_front' : 'npc_lady_llew_walk',
      126,
      false
    );
    placeChar(w * 0.77, h * 0.58, 'orion', 136, false);
    placeChar(
      w * 0.62,
      h * 0.61,
      this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke',
      128,
      false
    );

    // 7. Sullivan (hurt) north-center with Morwen (morwen_half_ghost, translucent + soft glow) in the open gap between bed & settee
    const sulSp = placeChar(
      w * 0.49,
      h * 0.53,
      this.textures.exists('starlight_sullivan_hurt_kneeling') ? 'starlight_sullivan_hurt_kneeling' : 'sullivan_starlight_stand_south',
      146,
      false
    );
    const morwenX = w * 0.535;
    const morwenY = h * 0.53;
    const morwenGlow = this.textures.exists('soft_glow')
      ? this.add
          .image(morwenX, morwenY - 68, 'soft_glow')
          .setDepth(morwenY - 1)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xd8e8ff)
          .setScale(1.35)
          .setAlpha(0.32)
      : null;
    const morwenSp = placeChar(
      morwenX,
      morwenY,
      this.textures.exists('morwen_half_ghost_stand_south') ? 'morwen_half_ghost_stand_south' : 'morwen',
      124,
      false
    );
    morwenSp.setAlpha(0.56);

    // 8. Gray on the open stone floor in front-right of the writing desk (not on top of it)
    const graySp = placeChar(
      w * 0.30,
      h * 0.67,
      this.textures.exists('transformed_gray_hurt_sprite') ? 'transformed_gray_hurt_sprite' : 'transformed_gray_stand_east',
      148,
      false
    );

    // 9. Brent (facing right), Path (facing left, scaled up), and Nick in the south-middle
    const brentSp = placeChar(w * 0.41, h * 0.78, 'brent', 124, false);
    const pathStandLeftTex = this.textures.exists('path_stand_west') ? 'path_stand_west' : 'path_dunning';
    const pathSp = placeChar(w * 0.56, h * 0.78, pathStandLeftTex, 152, pathStandLeftTex === 'path_dunning');
    const nickSp = placeChar(
      w * 0.485,
      h * 0.80,
      this.textures.exists('npc_nick_revealed') ? 'npc_nick_revealed' : 'npc_nick',
      130,
      false
    );

    // Continuous hurt particles on Pemberton, Sullivan, and Gray until the barrier stabilizes them
    let hurtBleedActive = true;
    const bleedTimer = this.time.addEvent({
      delay: 145,
      loop: true,
      callback: () => {
        if (!this.scene.isActive('RedStoryScene') || !hurtBleedActive) return;
        const sources = [
          { x: pemSp.x, y: pemSp.y - 68, tint: 0xff2e54 },
          { x: sulSp.x, y: sulSp.y - 78, tint: 0xff5478 },
          { x: graySp.x, y: graySp.y - 82, tint: 0xc95cff },
        ];
        for (const src of sources) {
          const p = this.add
            .image(
              src.x + Phaser.Math.FloatBetween(-24, 24),
              src.y + Phaser.Math.FloatBetween(-22, 22),
              Math.random() < 0.5 ? 'memory_wisp' : 'sparkle_star'
            )
            .setDepth(2015)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(src.tint)
            .setScale(Phaser.Math.FloatBetween(0.45, 0.88))
            .setAlpha(0.9);
          this.tweens.add({
            targets: p,
            x: p.x + Phaser.Math.FloatBetween(-50, 50),
            y: p.y - Phaser.Math.FloatBetween(50, 115),
            alpha: 0,
            scale: 0.14,
            duration: 1400,
            ease: 'Sine.easeOut',
            onComplete: () => p.destroy(),
          });
        }
      },
    });

    const walkSpriteTo = (
      sp: Phaser.GameObjects.Sprite,
      tx: number,
      ty: number,
      duration: number,
      walkAnim?: string,
      onArrive?: () => void
    ) => {
      const dx = tx - sp.x;
      const dy = ty - sp.y;
      const origTex = sp.texture.key;
      const origScale = sp.scaleX;
      let swapedNickSheet = false;
      if (walkAnim === 'nick-walk-auto') {
        const chosenAnim =
          Math.abs(dy) >= Math.abs(dx)
            ? dy < 0
              ? 'nick-walk-back'
              : 'nick-walk-front'
            : 'nick-walk-side';
        if (this.anims.exists(chosenAnim)) {
          swapedNickSheet = true;
          sp.setFlipX(chosenAnim === 'nick-walk-side' && dx < -4);
          sp.setScale((130 * unitScale) / 512);
          sp.play(chosenAnim, true);
        }
      } else {
        const useWestAnim = walkAnim === 'path-walk' && dx < -4 && this.anims.exists('path-walk-west');
        const chosenWalkAnim = useWestAnim ? 'path-walk-west' : walkAnim;
        if (useWestAnim) sp.setFlipX(false);
        else if (dx < -4) sp.setFlipX(true);
        else if (dx > 4) sp.setFlipX(false);
        if (chosenWalkAnim && this.anims.exists(chosenWalkAnim)) {
          sp.play(chosenWalkAnim, true);
        }
      }
      this.tweens.add({
        targets: sp,
        x: tx,
        y: ty,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => sp.setDepth(sp.y),
        onComplete: () => {
          if (sp.anims.isPlaying) sp.anims.stop();
          if (swapedNickSheet && this.textures.exists(origTex)) {
            sp.setTexture(origTex).setFlipX(false).setScale(origScale);
          } else if (walkAnim === 'brent-walk' && this.textures.exists('brent')) {
            sp.setTexture('brent').setScale(origScale);
          } else if (walkAnim === 'path-walk') {
            const standTex =
              dx < -4 && this.textures.exists('path_stand_west') ? 'path_stand_west' : 'path_dunning';
            if (this.textures.exists(standTex)) sp.setTexture(standTex).setFlipX(dx < -4 && standTex === 'path_dunning').setScale(origScale);
          }
          onArrive?.();
        },
      });
    };

    // 10. Pause 4 seconds to let the player get their bearings
    this.time.delayedCall(4000, () => {
      if (!this.scene.isActive('RedStoryScene')) return;
      this.showSequence(
        [
          {
            speaker: 'Lady Elenora Llew',
            portrait: 'lady_llew',
            body: '"Back in these wretched chambers again... Ser Nick, you have an uncanny gift for returning me to rooms I never wished to see twice!"',
          },
          {
            speaker: 'Hawke Llew',
            portrait: 'hawke',
            body: '"Stay with us, Pem. Whatever that thing is doing to you, just hold on."',
          },
          {
            speaker: 'Orion Llew',
            portrait: 'orion',
            body: '"I don’t pretend to understand half of this Veil business, brother, but we’re in your corner."',
          },
          {
            speaker: 'Pemberton Llew',
            portrait: 'pemberton_crimson',
            body: '"Ngh... truth be told, I scarcely understand what is happening to me myself... Still, a Llew does not fall so easily. Give me a moment..."',
          },
        ],
        () => {
          if (!this.scene.isActive('RedStoryScene')) return;
          // 14. Nick walks to the center of the room using walking animation
          walkSpriteTo(nickSp, w * 0.50, h * 0.66, 750, 'nick-walk-auto', () => {
            this.showSequence(
              [
                {
                  speaker: 'Nick',
                  portrait: 'nick_revealed',
                  body: '"Listen closely. We don’t have time to waste, and I won’t lie. I’m not even sure this will work. Brent! Step forward and place one of your wards right here!"',
                },
                {
                  speaker: 'Brent Branwen',
                  portrait: 'brent',
                  body: '"M-Me?! There are archmages and First Vigil legends standing in this room, Nick. Are you sure a hunter’s ward is what you need?"',
                },
                {
                  speaker: 'Nick',
                  portrait: 'nick_revealed',
                  body: '"Your wards are anchored to steady, unclouded resolve. That’s exactly what this storm can’t corrupt. Do it now, lad!"',
                },
              ],
              () => {
                if (!this.scene.isActive('RedStoryScene')) return;
                // 15-16. Path steps out of the way as Brent walks to south-center, summons ward, backs out, pauses 3s
                const circleX = w * 0.50;
                const circleY = h * 0.72;
                walkSpriteTo(pathSp, w * 0.63, h * 0.78, 520, 'path-walk', () => {
                  if (this.textures.exists('path_stand_west')) pathSp.setTexture('path_stand_west').setFlipX(false);
                  else pathSp.setFlipX(true);
                });
                walkSpriteTo(brentSp, circleX - 42, circleY + 12, 650, 'brent-walk', () => {
                  audioManager.playSfx('brent_ward');
                  const wardRing = this.textures.exists('veiled_rune_ring')
                    ? this.add
                        .image(circleX, circleY, 'veiled_rune_ring')
                        .setDepth(2019)
                        .setBlendMode(Phaser.BlendModes.ADD)
                        .setTint(0xffdc88)
                        .setScale(0.45, 0.24)
                        .setAlpha(0)
                    : null;
                  const wardFloor = this.add
                    .ellipse(circleX, circleY, 210, 108, 0xffe08a, 0.22)
                    .setStrokeStyle(3, 0xfff0b8, 0.95)
                    .setDepth(2018)
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setAlpha(0);
                  this.tweens.add({ targets: [wardRing, wardFloor].filter(Boolean), alpha: 0.92, duration: 550, ease: 'Sine.easeOut' });
                  this.tweens.add({
                    targets: wardFloor,
                    scaleX: 1.06,
                    scaleY: 1.06,
                    duration: 950,
                    yoyo: true,
                    repeat: -1,
                    ease: 'Sine.easeInOut',
                  });

                  walkSpriteTo(brentSp, w * 0.37, h * 0.78, 550, 'brent-walk', () => {
                    brentSp.setFlipX(false);
                    this.time.delayedCall(3000, () => {
                      if (!this.scene.isActive('RedStoryScene')) return;
                      this.showSequence(
                        [
                          {
                            speaker: 'Brent Branwen',
                            portrait: 'brent',
                            body: '"There! That’s the strongest ward I’ve got. Is that going to be enough, Nick?"',
                          },
                          {
                            speaker: 'Nick',
                            portrait: 'nick_revealed',
                            body: '"Clean work, Brent. Now Path! Step up and weave one of your healing spells straight into that circle’s runes!"',
                          },
                          {
                            speaker: 'Path Dunning',
                            portrait: 'path',
                            body: '"Wait... I see! You’re using Brent’s ward to anchor a sanctuary seal across the whole chamber! Hang on! I’ve got it!"',
                          },
                        ],
                        () => {
                          if (!this.scene.isActive('RedStoryScene')) return;
                          // 19-20. Path walks forward, flickers green healing energy, transforms ward into glowing green seal, backs away, pauses 3s
                          walkSpriteTo(pathSp, circleX + 46, circleY + 10, 650, 'path-walk', () => {
                            audioManager.playSfx('heal');
                            this.cameras.main.flash(320, 110, 255, 165);
                            if (wardRing) wardRing.setTint(0x7cffb2);
                            wardFloor.setFillStyle(0x66ff9e, 0.28).setStrokeStyle(3.5, 0xa8ffd0, 0.98);
                            for (let i = 0; i < 16; i++) {
                              const ang = (i / 16) * Math.PI * 2;
                              const sp = this.add
                                .image(circleX + Math.cos(ang) * 90, circleY + Math.sin(ang) * 44, 'sparkle_star')
                                .setDepth(2020)
                                .setBlendMode(Phaser.BlendModes.ADD)
                                .setTint(0x88ffb8)
                                .setScale(0.75);
                              this.tweens.add({
                                targets: sp,
                                y: sp.y - 44,
                                alpha: 0,
                                duration: 1100,
                                ease: 'Sine.easeOut',
                                onComplete: () => sp.destroy(),
                              });
                            }
                            walkSpriteTo(pathSp, w * 0.62, h * 0.78, 550, 'path-walk', () => {
                              if (this.textures.exists('path_stand_west')) pathSp.setTexture('path_stand_west').setFlipX(false);
                              else pathSp.setFlipX(true);
                              this.time.delayedCall(3000, () => {
                                if (!this.scene.isActive('RedStoryScene')) return;
                                this.showSequence(
                                  [
                                    {
                                      speaker: 'Nick',
                                      portrait: 'nick_revealed',
                                      body: '"Now for the finishing touch. Stand clear, everyone. Let’s bind this seal to the walls before the Dusk tears through!"',
                                    },
                                  ],
                                  () => {
                                    if (!this.scene.isActive('RedStoryScene')) return;
                                    // 21-24. Nick walks to circle with walking anim, glows, expands green barrier across south wall & clears red tint over 5 seconds
                                    walkSpriteTo(nickSp, circleX, circleY - 8, 600, 'nick-walk-auto', () => {
                                      audioManager.playSfx('ward');
                                      audioManager.playSfx('heal');
                                      const nickGlow = this.textures.exists('soft_glow')
                                        ? this.add
                                            .image(nickSp.x, nickSp.y - 68, 'soft_glow')
                                            .setDepth(2021)
                                            .setBlendMode(Phaser.BlendModes.ADD)
                                            .setTint(0xa8ffd0)
                                            .setScale(1.8)
                                            .setAlpha(0)
                                        : null;
                                      if (nickGlow) {
                                        this.tweens.add({ targets: nickGlow, alpha: 0.75, duration: 900, yoyo: true, repeat: 2 });
                                      }
                                      this.tweens.add({
                                        targets: [wardFloor, wardRing].filter(Boolean),
                                        scaleX: 2.2,
                                        scaleY: 2.0,
                                        alpha: 0.35,
                                        duration: 2800,
                                        ease: 'Cubic.easeOut',
                                      });

                                      // Remove red layers over 5 seconds
                                      this.tweens.add({
                                        targets: [darkVignette, crimsonSky, crimsonAdd],
                                        alpha: 0,
                                        duration: 5000,
                                        ease: 'Sine.easeInOut',
                                      });

                                      // Constant green sparkle barrier tracing the south wall
                                      const barrierLine = this.add
                                        .rectangle(w * 0.5, h * 0.94, w, 16, 0x6effa8, 0.22)
                                        .setDepth(2025)
                                        .setBlendMode(Phaser.BlendModes.ADD)
                                        .setAlpha(0);
                                      this.tweens.add({ targets: barrierLine, alpha: 0.65, duration: 2500 });
                                      this.time.addEvent({
                                        delay: 110,
                                        loop: true,
                                        callback: () => {
                                          if (!this.scene.isActive('RedStoryScene')) return;
                                          const bx = Phaser.Math.FloatBetween(30, w - 30);
                                          const by = Phaser.Math.FloatBetween(h * 0.90, h * 0.98);
                                          const mote = this.add
                                            .image(bx, by, 'sparkle_star')
                                            .setDepth(2026)
                                            .setBlendMode(Phaser.BlendModes.ADD)
                                            .setTint(Math.random() < 0.5 ? 0x7cffb2 : 0xc8ffe0)
                                            .setScale(Phaser.Math.FloatBetween(0.35, 0.7))
                                            .setAlpha(0.85);
                                          this.tweens.add({
                                            targets: mote,
                                            y: by - Phaser.Math.FloatBetween(22, 48),
                                            alpha: 0,
                                            duration: 950,
                                            ease: 'Sine.easeOut',
                                            onComplete: () => mote.destroy(),
                                          });
                                        },
                                      });

                                      this.time.delayedCall(5000, () => {
                                        if (!this.scene.isActive('RedStoryScene')) return;
                                        // 25. Sullivan, Pemberton, and Graham recover into standing sprites
                                        hurtBleedActive = false;
                                        bleedTimer.remove(false);
                                        if (this.textures.exists('sullivan_starlight_stand_south')) {
                                          sulSp.setTexture('sullivan_starlight_stand_south');
                                          sulSp.setScale((138 * unitScale) / 244);
                                        }
                                        if (this.textures.exists('transformed_gray_stand_east')) {
                                          graySp.setTexture('transformed_gray_stand_east');
                                          graySp.setScale((144 * unitScale) / 256);
                                        }
                                        // Pemberton pulse of red light back to normal Pemberton
                                        this.cameras.main.flash(260, 255, 70, 96);
                                        if (this.textures.exists('pemberton')) {
                                          pemSp.setTexture('pemberton').setFlipX(false);
                                          pemSp.setScale((134 * unitScale) / 504);
                                        }
                                        audioManager.playSfx('heal');
                                        audioManager.playBgm('gray_stronghold', true);
                                        if (morwenGlow) morwenGlow.setTint(0xd8e8ff);

                                        // 26. Pause 4 seconds to take in the scene
                                        this.time.delayedCall(4000, () => {
                                          if (!this.scene.isActive('RedStoryScene')) return;
                                          this.showSequence(
                                            [
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"Hah... thank goodness that is over! I have endured blade and storm, yet I have never felt anything quite so excruciating as that..."',
                                              },
                                              {
                                                speaker: 'Lady Elenora Llew',
                                                portrait: 'lady_llew',
                                                body: '"Pemberton! Thank the stars! How are you feeling, my boy? Tell me truthfully."',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"Honestly, Mother, I could use an extraordinarily strong cup of tea right about now—but otherwise, I am upright."',
                                              },
                                              {
                                                speaker: 'Hawke Llew',
                                                portrait: 'hawke',
                                                body: '"Alright, hold on. Now that you’re breathing again, tell us what just happened! Why did that red sky hit *you* like it hit them?"',
                                              },
                                              {
                                                speaker: 'Orion Llew',
                                                portrait: 'orion',
                                                body: '"That crimson glow wasn’t just a trick of the light, was it?"',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"I... well, it is rather complicated, and—"',
                                              },
                                              {
                                                speaker: 'Nick',
                                                portrait: 'nick_revealed',
                                                body: '"You’ll have plenty of time to fill your brothers in. Because until I can carve a direct path to the Starwell, you, Sullivan, and Gray aren’t stepping one foot outside this chamber. Brent and Path’s wards are the only things protecting you from the storm."',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"...Ahem. Well then... Master Branwen. And... hedge-heal—er... Master Dunning. You have my sincere gratitude."',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"House Llew owes a great debt to House Branwen. Not only for this sanctuary, but for standing beside my brothers while I was otherwise indisposed."',
                                              },
                                              {
                                                speaker: 'Path Dunning',
                                                portrait: 'path',
                                                body: '"You’re very welcome, Pemberton. Just focus on resting."',
                                              },
                                              {
                                                speaker: 'Brent Branwen',
                                                portrait: 'brent',
                                                body: '"Hah! Well, mark the calendar! I think that’s the nicest Pem has ever been to me in all the years I’ve known him!"',
                                              },
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"Do *not* use that name, Branwen. That privilege remains strictly reserved for my family."',
                                              },
                                              {
                                                speaker: 'Brent Branwen',
                                                portrait: 'brent',
                                                body: '"Alright, alright! Message received, *Lord* Pemberton! Just glad you’re back on your feet."',
                                              },
                                            ],
                                            () => {
                                              if (!this.scene.isActive('RedStoryScene')) return;
                                              // 38. Pause 3 seconds
                                              this.time.delayedCall(3000, () => {
                                                if (!this.scene.isActive('RedStoryScene')) return;
                                                this.showSequence(
                                                  [
                                                    {
                                                      speaker: 'Nick',
                                                      portrait: 'nick_revealed',
                                                      body: '"Now hear me out. I intend to lead a small party straight into the Sunken Starwell to clear the way. Once we reach the source of the disruption, I’ll open a direct anchor back to Gray so you all can safely move in and seal the Veil."',
                                                    },
                                                    {
                                                      speaker: 'Nick',
                                                      portrait: 'nick_revealed',
                                                      body: '"I need volunteers to watch my back. Who’s coming with me?"',
                                                    },
                                                    {
                                                      speaker: 'Orion Llew',
                                                      portrait: 'orion',
                                                      body: '"I’d swing my axe for you in a heartbeat, Nick, but we’ve been separated from Pemberton long enough, and we still haven’t heard the whole story."',
                                                    },
                                                    {
                                                      speaker: 'Hawke Llew',
                                                      portrait: 'hawke',
                                                      body: '"Same here. Someone has to stay and guard the room—and make sure Pem doesn’t try sneaking out."',
                                                    },
                                                    {
                                                      speaker: 'Brent Branwen',
                                                      portrait: 'brent',
                                                      body: '"I’ll go! ...I mean, I’m not entirely sure a hunter from Briarhollow is qualified for end-of-the-world-duty, honestly... But I’m not letting you walk in there alone."',
                                                    },
                                                    {
                                                      speaker: 'Path Dunning',
                                                      portrait: 'path',
                                                      body: '"Count me in, too. And Brent? You’re doing just fine. You always do."',
                                                    },
                                                    {
                                                      speaker: 'Sullivan',
                                                      portrait: 'sullivan',
                                                      body: '"Thank you both... Truly. Even after everything you’ve seen, you never hesitate to step out into the unknown."',
                                                    },
                                                    {
                                                      speaker: 'Brent Branwen',
                                                      portrait: 'brent',
                                                      body: '"Hey! Don’t get sappy on us now, old man. This is just what friends do."',
                                                    },
                                                  ],
                                                  () => {
                                                    if (!this.scene.isActive('RedStoryScene')) return;
                                                    // 45. Pause 3 seconds
                                                    this.time.delayedCall(3000, () => {
                                                      if (!this.scene.isActive('RedStoryScene')) return;
                                                      this.showSequence(
                                                        [
                                                          {
                                                            speaker: 'Nick',
                                                            portrait: 'nick_revealed',
                                                            body: '"...And what about you, Gray? Holding up alright over there?"',
                                                          },
                                                          {
                                                            speaker: 'Graham Greaves',
                                                            portrait: 'transformed_gray',
                                                            body: '"...I am alive. For now. Though I suppose there is a grim irony in being sealed inside a room full of my enemies while I’m scarcely able to stand."',
                                                          },
                                                          {
                                                            speaker: 'Nick',
                                                            portrait: 'nick_revealed',
                                                            body: '"Hang in there, old friend. We still need you to bridge the anchor and mend that tear. Consider it your chance to fix at least a piece of what you broke. Or the start of it, anyway."',
                                                          },
                                                        ],
                                                        () => {
                                                          if (!this.scene.isActive('RedStoryScene')) return;
                                                          // 49. Graham looks out over the ocean windows silently
                                                          if (this.textures.exists('transformed_gray_stand_north')) {
                                                            graySp.setTexture('transformed_gray_stand_north');
                                                          } else {
                                                            graySp.setFlipX(true);
                                                          }
                                                          this.showSequence(
                                                            [
                                                              {
                                                                speaker: 'Lady Elenora Llew',
                                                                portrait: 'lady_llew',
                                                                body: '"Well! Now that all of the heroics are settled, how about I brew some tea for those of us staying behind?"',
                                                              },
                                                              {
                                                                speaker: 'Pemberton Llew',
                                                                portrait: 'pemberton',
                                                                body: '"Yes, please. Though I doubt a remnant like you can even taste tea anymore, Stellmere."',
                                                              },
                                                              {
                                                                speaker: 'Sullivan',
                                                                portrait: 'sullivan',
                                                                body: '"I can taste it every bit as sharply as you can in this state, Pemberton! At least *I* didn’t nearly faint over a crimson spark."',
                                                              },
                                                              {
                                                                speaker: 'Pemberton Llew',
                                                                portrait: 'pemberton',
                                                                body: '"...Wait. Good heavens! Have I actually lost the ability to enjoy the taste of tea? That would be a genuine tragedy!"',
                                                              },
                                                            ],
                                                            () => {
                                                              if (!this.scene.isActive('RedStoryScene')) return;
                                                              // 53. Pause 3 seconds
                                                              this.time.delayedCall(3000, () => {
                                                                if (!this.scene.isActive('RedStoryScene')) return;
                                                                this.showSequence(
                                                                  [
                                                                    {
                                                                      speaker: 'Nick',
                                                                      portrait: 'nick_revealed',
                                                                      body: '"Let’s head out, lads. This barrier won’t hold forever."',
                                                                    },
                                                                  ],
                                                                  () => {
                                                                    if (!this.scene.isActive('RedStoryScene')) return;
                                                                    // 55-56. Fade to black, then reappear in front of Gray's Stronghold in SouthernCoastScene
                                                                    this.cameras.main.fadeOut(650, 0, 0, 0);
                                                                    this.cameras.main.once(
                                                                      Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                                                                      () => {
                                                                        gameStore.crimsonDuskActive = true;
                                                                        gameStore.crimsonDuskTimer = 0;
                                                                        gameStore.emitCrimsonDuskHud();
                                                                        gameStore.emitHudUpdate();
                                                                        void gameStore.saveNow();
                                                                        document.getElementById('overworld-hud')?.classList.remove('hidden');
                                                                        this.scene.start('PrototypeRealmScene', {
                                                                          realmId: 'gray_stronghold',
                                                                          roomId: 'stronghold_lady_llew_quarters',
                                                                          spawnX: 1024,
                                                                          spawnY: 830,
                                                                          facing: 'down',
                                                                          returnPos: { x: 1240, y: 13360 },
                                                                        });
                                                                      }
                                                                    );
                                                                  }
                                                                );
                                                              });
                                                            }
                                                          );
                                                        }
                                                      );
                                                    });
                                                  }
                                                );
                                              });
                                            }
                                          );
                                        });
                                      });
                                    });
                                  }
                                );
                              });
                            });
                          });
                        }
                      );
                    });
                  });
                });
              }
            );
          });
        }
      );
    });
  }

  private stageChamberAfterRedStory2(): void {
    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('screen:change', 'playing');
    document.getElementById('overworld-hud')?.classList.add('hidden');
    document.getElementById('battle-hud')?.classList.add('hidden');
    gameEvents.emit('ui:dialogue-state', true);

    audioManager.setForestDensity(0, false);
    audioManager.playBgm('gray_stronghold', true);

    const w = this.scale.width;
    const h = this.scale.height;
    this.cameras.main.setBackgroundColor('#12060c');
    this.cameras.main.setBounds(0, 0, w, h);
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.fadeIn(550, 0, 0, 0);

    const bgKey = this.textures.exists('stronghold_lady_llew_quarters')
      ? 'stronghold_lady_llew_quarters'
      : 'cloister_central_chamber';
    this.add.image(w * 0.5, h * 0.5, bgKey).setDisplaySize(w, h).setDepth(0);

    const unitScale = 1.24;
    const placeChar = (x: number, y: number, tex: string, targetH: number, baseH = 500, flipX = false) => {
      const shadow = this.add.image(x, y - 2, 'ground_shadow').setDepth(y - 1).setScale(0.95, 0.58);
      const sprite = this.add
        .sprite(x, y, tex)
        .setOrigin(0.5, 1)
        .setDepth(y)
        .setFlipX(flipX)
        .setScale((targetH * unitScale) / baseH);
      return { sprite, shadow, baseScale: (targetH * unitScale) / baseH };
    };

    // Llew family lined up on the dry floor along the right side glaring left at Gray, with Lady Llew nearest the far door
    const ladyLlew = placeChar(
      w * 0.73,
      h * 0.51,
      this.textures.exists('lady_llew_front') ? 'lady_llew_front' : 'npc_lady_llew_walk',
      126,
      542,
      false
    );
    const pem = placeChar(w * 0.66, h * 0.56, 'pemberton', 134, 504, false);
    const hawke = placeChar(
      w * 0.69,
      h * 0.60,
      this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke',
      128,
      438,
      false
    );
    const orion = placeChar(w * 0.74, h * 0.61, 'orion', 136, 485, false);

    // Sullivan & Morwen (half-ghost) north-center
    const sul = placeChar(w * 0.49, h * 0.53, 'sullivan_starlight_stand_south', 138, 244, false);
    const morwen = placeChar(
      w * 0.535,
      h * 0.53,
      this.textures.exists('morwen_half_ghost_stand_south') ? 'morwen_half_ghost_stand_south' : 'morwen',
      124,
      256,
      false
    );
    morwen.sprite.setAlpha(0.56);

    // Graham on the left, facing east toward the Llew brothers
    const gray = placeChar(w * 0.29, h * 0.65, 'transformed_gray_stand_east', 144, 256, false);

    const walkUnit = (
      unit: { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image; baseScale: number },
      tx: number,
      ty: number,
      duration: number,
      opts: {
        walkAnim?: string;
        walkScale?: number;
        endTex?: string;
        endScale?: number;
        endFlipX?: boolean;
        walkFlipX?: boolean;
      },
      onArrive?: () => void
    ) => {
      const sp = unit.sprite;
      const sh = unit.shadow;
      if (opts.walkAnim && this.anims.exists(opts.walkAnim)) {
        if (typeof opts.walkFlipX === 'boolean') sp.setFlipX(opts.walkFlipX);
        if (opts.walkScale) sp.setScale(opts.walkScale);
        sp.play(opts.walkAnim, true);
      }
      this.tweens.add({
        targets: sh,
        x: tx,
        y: ty - 2,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => sh.setDepth(sh.y),
      });
      this.tweens.add({
        targets: sp,
        x: tx,
        y: ty,
        duration,
        ease: 'Sine.easeInOut',
        onUpdate: () => sp.setDepth(sp.y),
        onComplete: () => {
          sp.anims?.stop();
          if (opts.endTex && this.textures.exists(opts.endTex)) {
            sp.setTexture(opts.endTex);
            sp.setSize(sp.frame.width, sp.frame.height);
            sp.setOrigin(0.5, 1);
          }
          sp.setScale(opts.endScale ?? unit.baseScale);
          if (typeof opts.endFlipX === 'boolean') sp.setFlipX(opts.endFlipX);
          onArrive?.();
        },
      });
    };

    const vanishIntoPortal = (
      unit: { sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Image },
      onDone?: () => void
    ) => {
      audioManager.playSfx('arcane_teleport');
      this.tweens.add({
        targets: [unit.sprite, unit.shadow],
        alpha: 0,
        scaleX: unit.sprite.scaleX * 0.45,
        scaleY: unit.sprite.scaleY * 1.15,
        duration: 280,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          unit.sprite.setVisible(false);
          unit.shadow.setVisible(false);
          onDone?.();
        },
      });
    };

    // Maintain the green healing ward seal & south-wall protective barrier from Red Story 1
    const circleX = w * 0.50;
    const circleY = h * 0.72;
    this.add
      .ellipse(circleX, circleY, 460, 215, 0x66ff9e, 0.14)
      .setStrokeStyle(3, 0xa8ffd0, 0.55)
      .setDepth(2018)
      .setBlendMode(Phaser.BlendModes.ADD);
    if (this.textures.exists('veiled_rune_ring')) {
      this.add
        .image(circleX, circleY, 'veiled_rune_ring')
        .setDepth(2019)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0x7cffb2)
        .setScale(0.95, 0.48)
        .setAlpha(0.35);
    }
    this.add
      .rectangle(w * 0.5, h * 0.94, w, 16, 0x6effa8, 0.22)
      .setDepth(2025)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setAlpha(0.65);
    this.time.addEvent({
      delay: 110,
      loop: true,
      callback: () => {
        if (!this.scene.isActive('RedStoryScene')) return;
        const bx = Phaser.Math.FloatBetween(30, w - 30);
        const by = Phaser.Math.FloatBetween(h * 0.90, h * 0.98);
        const mote = this.add
          .image(bx, by, 'sparkle_star')
          .setDepth(2026)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(Math.random() < 0.5 ? 0x7cffb2 : 0xc8ffe0)
          .setScale(Phaser.Math.FloatBetween(0.35, 0.7))
          .setAlpha(0.85);
        this.tweens.add({
          targets: mote,
          y: by - Phaser.Math.FloatBetween(22, 48),
          alpha: 0,
          duration: 950,
          ease: 'Sine.easeOut',
          onComplete: () => mote.destroy(),
        });
      },
    });

    // Red Story 3: Tension in the Chamber -> Morwen's mediation -> Golden Portal from Nick
    this.time.delayedCall(450, () => {
      if (!this.scene.isActive('RedStoryScene')) return;
      this.showSequence(
      [
        {
          speaker: 'Morwen',
          portrait: 'morwen_half_ghost',
          body: 'Silence hangs razor-thin across the chamber. Graham stands motionless on the far side while Pemberton, Orion, and Hawke glare daggers at him from across the floor, inches away from violence. Morwen watches in quiet alarm, shooting worried glances toward Sullivan.',
        },
        {
          speaker: 'Sullivan',
          portrait: 'sullivan',
          body: '"Pemberton. How did your mother’s tea taste?"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: 'Snapped out of his glare by the absurdly ordinary question, Pemberton blinks.\n\n"What—? Mother’s tea is always immaculate, of course. Why ask that *now*?"',
        },
        {
          speaker: 'Sullivan',
          portrait: 'sullivan',
          body: '"And it was completely normal to you? Rich, warm, and delightful?"',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: 'Tension sharpens his voice into a clipped snap. "Yes, it was delightful! Honestly, Stellmere, we’re standing across from the man who tried to turn Teyrnas inside out and you’re playing tea critic?"',
        },
        {
          speaker: 'Sullivan',
          portrait: 'sullivan',
          body: '"Yes. Because it proves what I suspected. A true Veiled loses the taste of ordinary food and drink—everything turns to ash on the tongue. You aren’t Veiled like Gray or I, Pemberton."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: '"Then... am I Gifted or aren’t I?! You saw what happened to me up on that skyway!"',
        },
        {
          speaker: 'Sullivan',
          portrait: 'sullivan',
          body: '"You *were* touched by something, clearly. But the Gift takes forms none of us fully understand. Not even the First Vigil knew every secret this power holds."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: 'Pemberton scowls, folding his arms tightly across his chest. "Tch... splendid. Half-cursed, half-explained, and nobody has a straight answer."',
        },
        {
          speaker: 'Graham',
          portrait: 'transformed_gray',
          body: 'From across the room, Graham finally speaks in a calm, measured tone.\n\n"...Without another Veiled overseeing the rite, that medallion should never have answered him at all. For it to ignite like that, it had to be responding to something already sleeping within him."',
        },
        {
          speaker: 'Hawke Llew',
          portrait: 'hawke',
          body: '"Wait, seriously? Hah! I always knew Pem was just naturally ridiculous!"',
        },
        {
          speaker: 'Orion Llew',
          portrait: 'orion',
          body: '"Honestly, that crimson glow wasn’t half bad, though. Made our three-brother chain look downright terrifying!"',
        },
        {
          speaker: 'Lady Elenora Llew',
          portrait: 'lady_llew',
          body: 'Lady Llew purses her lips softly, her expression unreadable.\n\n"...Hmm."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: '"...Mother? What does *that* mean? You’ve got that look you get when you know far more than you’re letting on."',
        },
        {
          speaker: 'Lady Elenora Llew',
          portrait: 'lady_llew',
          body: '"This is scarcely the company for private House Llew matters, Pemberton."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: 'Pemberton does not press the issue despite wanting to, and looks away, "...Yes, Mother."',
        },
        {
          speaker: 'Graham',
          portrait: 'transformed_gray',
          body: '"Interesting. So Elenora Llew has been holding on to her own secrets."',
        },
        {
          speaker: 'Pemberton Llew',
          portrait: 'pemberton',
          body: '"Keep my mother’s name out of your mouth, *Greaves*. You’re the reason I was turned into this—this *thing*—in the first place!"',
        },
      ],
      () => {
        if (!this.scene.isActive('RedStoryScene')) return;
        // 20. Pemberton stalks forward toward Gray facing left, with red aura & crimson particles (no red sprite tint)
        let pemAngryParticles = true;
        const pemRedGlow = this.textures.exists('soft_glow')
          ? this.add
              .image(pem.sprite.x, pem.sprite.y - 68, 'soft_glow')
              .setDepth(pem.sprite.y - 1)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(0xff3854)
              .setScale(1.4)
              .setAlpha(0.55)
          : null;
        if (pemRedGlow) {
          this.tweens.add({
            targets: pemRedGlow,
            alpha: { from: 0.4, to: 0.78 },
            duration: 320,
            yoyo: true,
            repeat: -1,
          });
        }
        const pemParticleTimer = this.time.addEvent({
          delay: 115,
          loop: true,
          callback: () => {
            if (!this.scene.isActive('RedStoryScene') || !pemAngryParticles) return;
            const px = pem.sprite.x + Phaser.Math.FloatBetween(-24, 24);
            const py = pem.sprite.y - Phaser.Math.FloatBetween(36, 108);
            const p = this.add
              .image(px, py, Math.random() < 0.55 ? 'memory_wisp' : 'sparkle_star')
              .setDepth(pem.sprite.y + 4)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(Math.random() < 0.5 ? 0xff3854 : 0xff7688)
              .setScale(Phaser.Math.FloatBetween(0.45, 0.85))
              .setAlpha(0.92);
            this.tweens.add({
              targets: p,
              x: px + Phaser.Math.FloatBetween(-32, 32),
              y: py - Phaser.Math.FloatBetween(40, 88),
              alpha: 0,
              scale: 0.14,
              duration: 950,
              ease: 'Sine.easeOut',
              onComplete: () => p.destroy(),
            });
          },
        });
        walkUnit(
          pem,
          w * 0.52,
          h * 0.63,
          620,
          {
            walkAnim: 'pemberton-walk',
            walkScale: (134 * unitScale) / 512,
            walkFlipX: true,
            endTex: 'pemberton',
            endScale: pem.baseScale,
            endFlipX: false,
          },
          () => {
            if (pemRedGlow) pemRedGlow.setPosition(pem.sprite.x, pem.sprite.y - 68);
            // Pause 3 seconds before Morwen steps in
            this.time.delayedCall(3000, () => {
              if (!this.scene.isActive('RedStoryScene')) return;
              // 21. Morwen steps in front of Pemberton, afraid yet determined
              audioManager.playBgm('morwens_theme', true);
              walkUnit(
                morwen,
                w * 0.43,
                h * 0.64,
                520,
                {
                  walkAnim: 'morwen-half-ghost-walk-east',
                  walkScale: (124 * unitScale) / 256,
                  endTex: 'morwen_half_ghost_stand_east',
                  endScale: (124 * unitScale) / 256,
                  endFlipX: false,
                },
                () => {
                  if (!this.scene.isActive('RedStoryScene')) return;
                  this.showSequence(
                    [
                      {
                        speaker: 'Morwen',
                        portrait: 'morwen_half_ghost',
                        body: 'Though visibly frightened of the crimson sparks flickering around Pemberton, Morwen stands her ground to defend her father. "Please... don’t! Not here. We’re all trapped in the same storm now. Fighting each other won’t mend the Veil!"',
                      },
                    ],
                    () => {
                      if (!this.scene.isActive('RedStoryScene')) return;
                      // 22. Pemberton's red particles & glow fade immediately when he sees her fear
                      pemAngryParticles = false;
                      pemParticleTimer.remove(false);
                      if (pemRedGlow) {
                        this.tweens.killTweensOf(pemRedGlow);
                        pemRedGlow.destroy();
                      }
                      this.showSequence(
                        [
                          {
                            speaker: 'Pemberton Llew',
                            portrait: 'pemberton',
                            body: 'Caught off guard by her quiet courage, and taken aback at the fear in her eyes, Pemberton’s fierce posture softens at once.\n\n"...Ah. Forgive me. ...Lady Morwen, I presume? We haven’t been formally introduced. ...I had no intention of frightening you."',
                          },
                        ],
                        () => {
                          if (!this.scene.isActive('RedStoryScene')) return;
                          // After apologizing to Morwen, Pemberton sheathes his blades (unarmed sprite, facing left)
                          if (this.textures.exists('pemberton_unarmed')) {
                            pem.sprite.setTexture('pemberton_unarmed').setFlipX(true);
                            pem.baseScale = (134 * unitScale) / Math.max(1, pem.sprite.height || 504);
                            pem.sprite.setScale(pem.baseScale);
                          }
                          this.showSequence(
                            [
                        {
                          speaker: 'Morwen',
                          portrait: 'morwen_half_ghost',
                          body: '"Yes, I’m Morwen. And... I’m so sorry you were dragged into this, Lord Pemberton. I know you never asked for the burden my father’s choices have placed on you."',
                        },
                        {
                          speaker: 'Pemberton Llew',
                          portrait: 'pemberton',
                          body: 'The tight knot in Pemberton’s shoulders eases; he hadn’t expected genuine concern from her. "...Well. That is... unexpectedly gracious of you to say."',
                        },
                        {
                          speaker: 'Morwen',
                          portrait: 'morwen_half_ghost',
                          body: '"I understand why you and your brothers are furious. Truly, I do. But I beg, stay your blades a little longer. If we don’t seal that tear in the Veil, the cost won’t fall on us alone. It will swallow everyone across Teyrnas."',
                        },
                        {
                          speaker: 'Pemberton Llew',
                          portrait: 'pemberton',
                          body: 'Pemberton glances over at Sullivan with a steady nod. "Of course. ...You’re right. And I haven’t forgotten my oath to the Hearthguard, Stellmere. Nor that my strength is meant to be used in good faith."',
                        },
                        {
                          speaker: 'Morwen',
                          portrait: 'morwen_half_ghost',
                          body: '"Then our kingdom is fortunate, indeed. I can’t imagine a finer knight to help lay the cornerstone of a new order of protectors."',
                        },
                        {
                          speaker: 'Orion Llew',
                          portrait: 'orion',
                          body: '"Hear, hear! House Llew stands ready!"',
                        },
                        {
                          speaker: 'Pemberton Llew',
                          portrait: 'pemberton',
                          body: '"Oh, hush, Orion!" Instead of preening as Morwen expected, Pemberton looks faintly embarrassed. "You are too kind, Lady Morwen. Thank you for your words of support."',
                        },
                        {
                          speaker: 'Morwen',
                          portrait: 'morwen_half_ghost',
                          body: 'Having taken his measure, Morwen relaxes and beams a warm smile. "And *you* far more noble-hearted than your sharp tongue lets on, Lord Pemberton."',
                        },
                        {
                          speaker: 'Pemberton Llew',
                          portrait: 'pemberton',
                          body: 'Flushing slightly, Pemberton glances toward Sullivan. "...Good luck with this one, Stellmere. She’s dangerously quick with the charm. I wouldn’t count on winning many arguments against her."',
                        },
                        {
                          speaker: 'Sullivan',
                          portrait: 'sullivan',
                          body: '"Hah! Believe me, Pemberton! I learned that lesson a very long time ago."',
                        },
                        {
                          speaker: 'Graham',
                          portrait: 'transformed_gray',
                          body: 'Graham watches the quiet camaraderie from across the chamber, a faint, unspoken longing in his eyes, though he does not intrude.',
                        },
                      ],
                      () => {
                        if (!this.scene.isActive('RedStoryScene')) return;
                        // 35. Room shakes slightly; everyone steps back as a vertical golden runic portal opens center-room
                        audioManager.playBgm('none');
                        this.time.delayedCall(2000, () => {
                          if (this.scene.isActive('RedStoryScene')) {
                            audioManager.playBgm('broken_wheel', true);
                          }
                        });
                        this.cameras.main.shake(420, 0.006);
                        audioManager.playCrimsonDuskRumble(0.65);
                        audioManager.playSfx('ward');

                        const portalX = w * 0.50;
                        const portalY = h * 0.62;
                        const portalGlow = this.textures.exists('soft_glow')
                          ? this.add
                              .image(portalX, portalY - 56, 'soft_glow')
                              .setDepth(portalY - 4)
                              .setBlendMode(Phaser.BlendModes.ADD)
                              .setTint(0xffd269)
                              .setScale(2.1, 2.7)
                              .setAlpha(0.68)
                          : null;
                        const portalOuter = this.add
                          .ellipse(portalX, portalY - 56, 108, 176, 0xffe48c, 0.34)
                          .setStrokeStyle(4.5, 0xfff8d6, 0.98)
                          .setDepth(portalY - 2)
                          .setBlendMode(Phaser.BlendModes.ADD)
                          .setScale(0.2);
                        const portalInner = this.add
                          .ellipse(portalX, portalY - 56, 72, 132, 0xffb845, 0.28)
                          .setStrokeStyle(3, 0xffe680, 0.95)
                          .setDepth(portalY - 1)
                          .setBlendMode(Phaser.BlendModes.ADD)
                          .setScale(0.2);
                        this.tweens.add({
                          targets: [portalOuter, portalInner],
                          scale: 1,
                          duration: 520,
                          ease: 'Back.easeOut',
                        });
                        if (portalGlow) {
                          this.tweens.add({
                            targets: portalGlow,
                            alpha: { from: 0.52, to: 0.85 },
                            duration: 700,
                            yoyo: true,
                            repeat: -1,
                          });
                        }

                        // Step everyone back slightly from the center
                        walkUnit(gray, w * 0.24, h * 0.65, 360, {
                          walkAnim: 'transformed-gray-walk-west',
                          walkScale: (144 * unitScale) / 256,
                          endTex: 'transformed_gray_stand_east',
                          endScale: (144 * unitScale) / 256,
                        });
                        walkUnit(morwen, w * 0.37, h * 0.57, 360, {
                          walkAnim: 'morwen-half-ghost-walk-north',
                          walkScale: (124 * unitScale) / 256,
                          endTex: 'morwen_half_ghost_stand_east',
                          endScale: (124 * unitScale) / 256,
                        });
                        walkUnit(pem, w * 0.62, h * 0.63, 360, {
                          walkAnim: 'pemberton-unarmed-walk',
                          walkScale: (134 * unitScale) / 512,
                          walkFlipX: false,
                          endTex: 'pemberton_unarmed',
                          endScale: pem.baseScale,
                          endFlipX: true,
                        });

                        // 36. Pause for 4 seconds
                        this.time.delayedCall(4000, () => {
                          if (!this.scene.isActive('RedStoryScene')) return;
                          // 37. Nick's voice calls from within the portal
                          this.showSequence(
                            [
                              {
                                speaker: 'Nick (Through the Portal)',
                                portrait: 'nick_revealed',
                                body: '"Gray! Get through here! NOW! The Starwell’s tearing apart!"',
                              },
                            ],
                            () => {
                              if (!this.scene.isActive('RedStoryScene')) return;
                              // 38. Gray rushes into the portal & vanishes, then Sullivan & Morwen follow
                              walkUnit(
                                gray,
                                portalX,
                                portalY,
                                460,
                                {
                                  walkAnim: 'transformed-gray-walk-east',
                                  walkScale: (144 * unitScale) / 256,
                                  endTex: 'transformed_gray_stand_east',
                                  endScale: (144 * unitScale) / 256,
                                },
                                () => {
                                  vanishIntoPortal(gray, () => {
                                    walkUnit(
                                      sul,
                                      portalX,
                                      portalY,
                                      440,
                                      {
                                        walkAnim: 'sullivan-starlight-walk-south',
                                        walkScale: (138 * unitScale) / 244,
                                        endTex: 'sullivan_starlight_stand_south',
                                        endScale: (138 * unitScale) / 244,
                                      },
                                      () => vanishIntoPortal(sul)
                                    );
                                    walkUnit(
                                      morwen,
                                      portalX,
                                      portalY,
                                      480,
                                      {
                                        walkAnim: 'morwen-half-ghost-walk-east',
                                        walkScale: (124 * unitScale) / 256,
                                        endTex: 'morwen_half_ghost_stand_south',
                                        endScale: (124 * unitScale) / 256,
                                      },
                                      () => {
                                        vanishIntoPortal(morwen, () => {
                                          if (!this.scene.isActive('RedStoryScene')) return;
                                          // 39-40. Pemberton turns to his brothers & Lady Llew
                                          this.showSequence(
                                            [
                                              {
                                                speaker: 'Pemberton Llew',
                                                portrait: 'pemberton',
                                                body: '"Orion, Hawke—go on ahead. ...Mother?"',
                                              },
                                              {
                                                speaker: 'Lady Elenora Llew',
                                                portrait: 'lady_llew',
                                                body: '"Go on, my brave boys, play the heroes. I shall stay right here and keep your tea warm for when you return."',
                                              },
                                              {
                                                speaker: 'Orion & Hawke',
                                                portrait: 'orion',
                                                body: '"Count on us, Mother! We’ll be back before it even cools!"',
                                              },
                                            ],
                                            () => {
                                              if (!this.scene.isActive('RedStoryScene')) return;
                                              // 41. Orion kisses Lady Llew's cheek in a dialogue box & enters portal, then Hawke does the same
                                              walkUnit(
                                                orion,
                                                ladyLlew.sprite.x + 28,
                                                ladyLlew.sprite.y + 4,
                                                380,
                                                {
                                                  walkAnim: 'orion-walk',
                                                  walkScale: (136 * unitScale) / 512,
                                                  walkFlipX: true,
                                                  endTex: 'orion',
                                                  endScale: orion.baseScale,
                                                  endFlipX: false,
                                                },
                                                () => {
                                                  this.showSequence(
                                                    [
                                                      {
                                                        speaker: 'Orion Llew',
                                                        portrait: 'orion',
                                                        body: 'Orion leans down and presses a warm kiss to Lady Llew’s cheek. "We’ll bring everyone home safe!"',
                                                      },
                                                    ],
                                                    () => {
                                                      if (!this.scene.isActive('RedStoryScene')) return;
                                                      walkUnit(
                                                        orion,
                                                        portalX,
                                                        portalY,
                                                        420,
                                                        {
                                                          walkAnim: 'orion-walk',
                                                          walkScale: (136 * unitScale) / 512,
                                                          walkFlipX: true,
                                                          endTex: 'orion',
                                                          endScale: orion.baseScale,
                                                          endFlipX: false,
                                                        },
                                                        () => {
                                                          vanishIntoPortal(orion, () => {
                                                            walkUnit(
                                                              hawke,
                                                              ladyLlew.sprite.x - 24,
                                                              ladyLlew.sprite.y + 4,
                                                              380,
                                                              {
                                                                walkAnim: 'hawke-travel-walk',
                                                                walkScale: hawke.baseScale,
                                                                walkFlipX: false,
                                                                endTex: this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke',
                                                                endScale: hawke.baseScale,
                                                                endFlipX: true,
                                                              },
                                                              () => {
                                                                this.showSequence(
                                                                  [
                                                                    {
                                                                      speaker: 'Hawke Llew',
                                                                      portrait: 'hawke',
                                                                      body: 'Hawke also gives Lady Llew a quick, affectionate kiss on the cheek. "Don’t let the tea get cold, Mother. I’m holding you to two cups!"',
                                                                    },
                                                                  ],
                                                                  () => {
                                                                    if (!this.scene.isActive('RedStoryScene')) return;
                                                                    walkUnit(
                                                                      hawke,
                                                                      portalX,
                                                                      portalY,
                                                                      420,
                                                                      {
                                                                        walkAnim: 'hawke-travel-walk',
                                                                        walkScale: hawke.baseScale,
                                                                        walkFlipX: true,
                                                                        endTex: this.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke',
                                                                        endScale: hawke.baseScale,
                                                                        endFlipX: false,
                                                                      },
                                                                      () => {
                                                                        vanishIntoPortal(hawke, () => {
                                                                          if (!this.scene.isActive('RedStoryScene')) return;
                                                                          // 42-44. Pemberton walks to Lady Llew, whispers, then steps through
                                                                          walkUnit(
                                                                            pem,
                                                                            ladyLlew.sprite.x - 26,
                                                                            ladyLlew.sprite.y + 6,
                                                                            420,
                                                                            {
                                                                              walkAnim: 'pemberton-unarmed-walk',
                                                                              walkScale: (134 * unitScale) / 512,
                                                                              walkFlipX: false,
                                                                              endTex: 'pemberton_unarmed',
                                                                              endScale: pem.baseScale,
                                                                              endFlipX: false,
                                                                            },
                                                                            () => {
                                                                              this.showSequence(
                                                                                [
                                                                                  {
                                                                                    speaker: 'Pemberton Llew',
                                                                                    portrait: 'pemberton',
                                                                                    body: 'Pemberton bends down and kisses Lady Llew’s cheek, lowering his voice. "Thank you, Mother, truly. ...And when this is over, you *will* tell me what you’ve kept secret from me."',
                                                                                  },
                                                                                  {
                                                                                    speaker: 'Lady Elenora Llew',
                                                                                    portrait: 'lady_llew',
                                                                                    body: '"Go save the world first, Pemberton. Then we shall talk."',
                                                                                  },
                                                                                  {
                                                                                    speaker: 'Pemberton Llew',
                                                                                    portrait: 'pemberton',
                                                                                    body: '"Fair enough. Try not to miss me too terribly while I’m busy being heroic!"',
                                                                                  },
                                                                                ],
                                                                                () => {
                                                                                  if (!this.scene.isActive('RedStoryScene')) return;
                                                                                  walkUnit(
                                                                                    pem,
                                                                                    portalX,
                                                                                    portalY,
                                                                                    420,
                                                                                    {
                                                                                      walkAnim: 'pemberton-unarmed-walk',
                                                                                      walkScale: (134 * unitScale) / 512,
                                                                                      walkFlipX: true,
                                                                                      endTex: 'pemberton_unarmed',
                                                                                      endScale: pem.baseScale,
                                                                                      endFlipX: true,
                                                                                    },
                                                                                    () => {
                                                                                      vanishIntoPortal(pem, () => {
                                                                                        gameStore.seenStoryBeats.add('red_story_3_done');
                                                                                        void gameStore.saveNow();
                                                                                        this.cameras.main.fadeOut(550, 0, 0, 0);
                                                                                        this.cameras.main.once(
                                                                                          Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,
                                                                                          () => {
                                                                                            this.scene.start('PrototypeRealmScene', {
                                                                                              realmId: 'sunken_starwell',
                                                                                              roomId: 'starwell_sanctum',
                                                                                              spawnX: 688,
                                                                                              spawnY: 575,
                                                                                              facing: 'up',
                                                                                            });
                                                                                          }
                                                                                        );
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
                                                                  }
                                                                );
                                                              }
                                                            );
                                                          });
                                                        }
                                                      );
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
                                }
                              );
                            }
                          );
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
    });
    });
  }

  private showSequence(
    lines: Array<{ speaker: string; portrait: PortraitId; body: string }>,
    onDone?: () => void
  ): void {
    let idx = 0;
    const next = () => {
      if (!this.scene.isActive('RedStoryScene')) return;
      if (idx >= lines.length) {
        gameEvents.emit('ui:dialogue-state', false);
        onDone?.();
        return;
      }
      const ln = lines[idx++];
      const payload: DialoguePayload = {
        speaker: ln.speaker,
        portrait: ln.portrait,
        body: ln.body,
        noAutoSplit: true,
        suppressGreeting: ln.portrait === 'morwen' || ln.portrait === 'morwen_half_ghost',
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

  public getSaveLocationSnapshot(): SavedLocation {
    return {
      scene: 'SouthernCoastScene',
      x: 1240,
      y: 13360,
      facing: 'right',
    };
  }

  public update(_time: number, delta: number): void {
    this.elapsed += Math.min(delta / 1000, 0.05);
  }
}
