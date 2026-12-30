import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { createNobleCarriage, type NobleCarriageInstance } from '../carriage';
import { MERCY_MISSION_CARRIAGE_POS } from '../data';
import { gameEvents } from '../platform';
import { gameStore } from '../state';

interface CarriageTravelInitData {
  returnPos?: { x: number; y: number };
}

/**
 * Dedicated one-screen storybook travel interlude (unreachable from the normal overworld map).
 * Shows Pemberton's noble carriage auto-driving leisurely south down a lonely misty road
 * lined with trees and roadside props, paired with dedicated carriage travel music and
 * ambient rolling-wheel / hoofbeat audio, before fading to black into Llew Family Mansion.
 */
export class CarriageTravelScene extends Phaser.Scene {
  private returnPos: { x: number; y: number } = {
    x: MERCY_MISSION_CARRIAGE_POS.x - 140,
    y: MERCY_MISSION_CARRIAGE_POS.y + 40,
  };
  private bg: Phaser.GameObjects.Image | null = null;
  private carriage: NobleCarriageInstance | null = null;
  private elapsed = 0;
  private readonly travelDuration = 12.6;
  private finishing = false;
  private dustAccum = 0;
  private mistLayers: Array<{ obj: Phaser.GameObjects.Ellipse; baseX: number; speed: number; phase: number }> = [];
  private dustParticles: Array<{
    obj: Phaser.GameObjects.Arc;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
  }> = [];
  private captionContainer: Phaser.GameObjects.Container | null = null;
  private smoothedTilt = 0;
  private smoothedScale = 0.16;
  private smoothedDx = 0;
  private smoothedDy = 1;
  private viewSwitchCooldown = 0;
  private activeViewMode: 'front' | 'diag' | 'side' = 'front';
  private activeFacing: 'right' | 'left' = 'right';

  // Normalized waypoints carefully centered down the painted country road in
  // assets/backgrounds/carriage_travel_road.jpg so the carriage stays in the middle of the lane
  private readonly roadNormWaypoints: Array<{ u: number; v: number; scale: number }> = [
    { u: 0.418, v: 0.355, scale: 0.16 },
    { u: 0.414, v: 0.388, scale: 0.19 },
    { u: 0.424, v: 0.428, scale: 0.23 },
    { u: 0.398, v: 0.482, scale: 0.28 },
    { u: 0.372, v: 0.542, scale: 0.34 },
    { u: 0.412, v: 0.612, scale: 0.41 },
    { u: 0.486, v: 0.692, scale: 0.49 },
    { u: 0.576, v: 0.782, scale: 0.58 },
    { u: 0.680, v: 0.875, scale: 0.67 },
    { u: 0.778, v: 0.960, scale: 0.74 },
    { u: 0.892, v: 1.070, scale: 0.80 },
  ];

  constructor() {
    super({ key: 'CarriageTravelScene' });
  }

  public init(data?: CarriageTravelInitData): void {
    this.returnPos = data?.returnPos ?? {
      x: MERCY_MISSION_CARRIAGE_POS.x - 140,
      y: MERCY_MISSION_CARRIAGE_POS.y + 40,
    };
    this.bg = null;
    this.carriage = null;
    this.elapsed = 0;
    this.finishing = false;
    this.dustAccum = 0;
    this.mistLayers = [];
    this.dustParticles = [];
    this.captionContainer = null;
    this.smoothedTilt = 0;
    this.smoothedScale = 0.16;
    this.smoothedDx = 0;
    this.smoothedDy = 1;
    this.viewSwitchCooldown = 0;
    this.activeViewMode = 'front';
    this.activeFacing = 'right';
  }
  public preload(): void {
    ensureSceneAssets(this, ['core'], 'Preparing Carriage...');
  }


  public create(): void {
    gameStore.activeSceneName = 'CarriageTravelScene';
    gameEvents.emit('ui:screen-changed', 'playing');
    gameEvents.emit('ui:dialogue-state', true);
    gameEvents.emit('hud:prompt', '');

    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;

    // 1. Storybook watercolor lonely southern road backdrop (cover-scaled cleanly to viewport — painted scenery stands on its own)
    const bg = this.add.image(viewW * 0.5, viewH * 0.5, 'carriage_travel_road').setDepth(0);
    const coverScale = Math.max(viewW / bg.width, viewH / bg.height);
    bg.setScale(coverScale);
    this.bg = bg;

    // Subtle warm sepia vignette framing
    const vignetteTop = this.add
      .rectangle(viewW * 0.5, 0, viewW, viewH * 0.16, 0x1a120b, 0.22)
      .setOrigin(0.5, 0)
      .setDepth(1800);
    const vignetteBottom = this.add
      .rectangle(viewW * 0.5, viewH, viewW, viewH * 0.2, 0x140e09, 0.34)
      .setOrigin(0.5, 1)
      .setDepth(1800);
    void vignetteTop;
    void vignetteBottom;

    // 2. Soft drifting watercolor mist wisps across the distant valley
    for (let i = 0; i < 6; i++) {
      const mx = (i / 6) * viewW + Phaser.Math.Between(-60, 60);
      const my = viewH * (0.24 + (i % 3) * 0.12);
      const wisp = this.add
        .ellipse(mx, my, 260 + (i % 3) * 90, 42 + (i % 2) * 18, 0xf2ece0, 0.12)
        .setDepth(120);
      this.mistLayers.push({
        obj: wisp,
        baseX: mx,
        speed: 10 + (i % 3) * 5,
        phase: i * 1.1,
      });
    }

    // 3. Spawn Pemberton's animated ornate two-horse noble carriage at the upper road bend
    const startPt = this.sampleRoadPosition(0, viewW, viewH, 0);
    this.carriage = createNobleCarriage(this, {
      x: startPt.x,
      y: startPt.y,
      scale: startPt.scale,
      facing: startPt.facing,
      lanternsLit: true,
      animated: true,
    });
    this.carriage.setViewMode(startPt.viewMode);

    // 4. Storybook travel caption banner at bottom-center
    const capBg = this.add
      .rectangle(0, 0, Math.min(540, viewW - 48), 54, 0x20150e, 0.78)
      .setStrokeStyle(1.5, 0xd8b26e, 0.72);
    const capTitle = this.add
      .text(0, -9, 'Mercy Mission • The Lonely Road South', {
        fontFamily: "'MedievalSharp', Georgia, serif",
        fontSize: '18px',
        color: '#f8e6bd',
        stroke: '#160d07',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 0.5);
    const capSub = this.add
      .text(0, 12, 'Brent, Path, and Sullivan ride south toward the Llew Family Mansion...', {
        fontFamily: "Georgia, 'Times New Roman', serif",
        fontSize: '12.5px',
        fontStyle: 'italic',
        color: '#dfd0b4',
      })
      .setOrigin(0.5, 0.5);

    this.captionContainer = this.add
      .container(viewW * 0.5, viewH - 46, [capBg, capTitle, capSub])
      .setDepth(2100)
      .setAlpha(0);

    this.tweens.add({
      targets: this.captionContainer,
      alpha: 1,
      duration: 900,
      delay: 450,
      ease: 'Sine.easeOut',
    });

    // 5. Play the cheerful storybook travel song cleanly without hoofbeat ambience
    audioManager.stopCarriageAmbience(false);
    audioManager.playBgm('carriage_travel');

    // Fade in smoothly from black
    this.cameras.main.fadeIn(950, 10, 8, 12);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audioManager.stopCarriageAmbience(false);
      this.carriage?.destroy();
      this.carriage = null;
    });
  }

  private sampleSplineUV(progress: number): { u: number; v: number; scale: number } {
    const pts = this.roadNormWaypoints;
    const t = Phaser.Math.Clamp(progress, 0, 1);
    const scaled = t * (pts.length - 1);
    const idx = Math.min(pts.length - 2, Math.floor(scaled));
    const localT = scaled - idx;
    const p0 = pts[Math.max(0, idx - 1)];
    const p1 = pts[idx];
    const p2 = pts[idx + 1];
    const p3 = pts[Math.min(pts.length - 1, idx + 2)];

    const catmull = (a: number, b: number, c: number, d: number, s: number): number => {
      const s2 = s * s;
      const s3 = s2 * s;
      return (
        0.5 *
        (2 * b +
          (-a + c) * s +
          (2 * a - 5 * b + 4 * c - d) * s2 +
          (-a + 3 * b - 3 * c + d) * s3)
      );
    };

    return {
      u: catmull(p0.u, p1.u, p2.u, p3.u, localT),
      v: catmull(p0.v, p1.v, p2.v, p3.v, localT),
      scale: Phaser.Math.Linear(p1.scale, p2.scale, localT),
    };
  }

  private sampleRoadPosition(
    progress: number,
    viewW: number,
    viewH: number,
    dt: number
  ): {
    x: number;
    y: number;
    scale: number;
    facing: 'right' | 'left';
    viewMode: 'front' | 'diag' | 'side';
    tiltRad: number;
  } {
    const t = Phaser.Math.Clamp(progress, 0, 1);
    const cur = this.sampleSplineUV(t);

    // Map normalized image coordinates directly onto the cover-scaled painted background
    // so the carriage stays dead-center on the road at every viewport aspect ratio
    const bgW = this.bg ? this.bg.displayWidth : viewW;
    const bgH = this.bg ? this.bg.displayHeight : viewH;
    const x = viewW * 0.5 + (cur.u - 0.5) * bgW;
    const y = viewH * 0.5 + (cur.v - 0.5) * bgH;

    // Wide symmetric tangent window + low-pass smoothing produces slow, gradual turns
    const prev = this.sampleSplineUV(Math.max(0, t - 0.045));
    const next = this.sampleSplineUV(Math.min(1, t + 0.045));
    const rawDx = (next.u - prev.u) * bgW;
    const rawDy = (next.v - prev.v) * bgH;

    if (dt > 0) {
      const turnLerp = Math.min(1, dt * 2.2);
      this.smoothedDx = Phaser.Math.Linear(this.smoothedDx, rawDx, turnLerp);
      this.smoothedDy = Phaser.Math.Linear(this.smoothedDy, rawDy, turnLerp);
    } else {
      this.smoothedDx = rawDx;
      this.smoothedDy = Math.max(rawDy, 1);
    }

    const dx = this.smoothedDx;
    const dy = this.smoothedDy;
    const absDx = Math.abs(dx);
    const absDy = Math.max(Math.abs(dy), 1);
    const ratio = absDx / absDy;

    // Generous hysteresis + cooldown prevents abrupt angle flips on gentle road bends
    this.viewSwitchCooldown = Math.max(0, this.viewSwitchCooldown - dt);
    let viewMode = this.activeViewMode;
    if (this.viewSwitchCooldown <= 0) {
      let desiredMode = viewMode;
      if (viewMode === 'front') {
        if (ratio > 0.62) desiredMode = 'diag';
      } else if (viewMode === 'diag') {
        if (ratio < 0.36) desiredMode = 'front';
        else if (ratio > 1.75) desiredMode = 'side';
      } else {
        if (ratio < 1.25) desiredMode = 'diag';
      }
      if (desiredMode !== viewMode) {
        viewMode = desiredMode;
        this.viewSwitchCooldown = 0.55;
      }
    }
    this.activeViewMode = viewMode;

    let facing = this.activeFacing;
    if (dx > 12) facing = 'right';
    else if (dx < -12) facing = 'left';
    this.activeFacing = facing;

    // Gentle slope tilt aligned smoothly to the direction of travel
    const rawSlope = Math.atan2(dy, Math.max(absDx, 42));
    const tiltRad =
      viewMode === 'front'
        ? Phaser.Math.Clamp((dx / absDy) * 0.045, -0.04, 0.04)
        : Phaser.Math.Clamp(rawSlope * 0.14, -0.075, 0.075) * (facing === 'right' ? 1 : -1);

    return {
      x,
      y,
      scale: cur.scale,
      facing,
      viewMode,
      tiltRad,
    };
  }

  private finishTravel(): void {
    if (this.finishing) return;
    this.finishing = true;
    audioManager.stopCarriageAmbience(false);

    if (this.captionContainer) {
      this.tweens.add({
        targets: this.captionContainer,
        alpha: 0,
        duration: 500,
        ease: 'Sine.easeIn',
      });
    }

    this.cameras.main.fadeOut(1050, 10, 8, 12);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      gameEvents.emit('ui:dialogue-state', false);
      this.scene.start('LlewMansionScene', {
        roomId: 'hall',
        returnPos: this.returnPos,
        facing: 'up',
      });
    });
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(Math.max(delta / 1000, 0), 0.1);
    this.elapsed += dt;

    const viewW = this.scale.width || 1280;
    const viewH = this.scale.height || 720;

    // Drift watercolor mist wisps gently across the hills
    for (const m of this.mistLayers) {
      m.obj.x += m.speed * dt;
      if (m.obj.x > viewW + 220) {
        m.obj.x = -220;
      }
      m.obj.setAlpha(0.11 + 0.04 * Math.sin(this.elapsed * 0.7 + m.phase));
    }

    // Move the animated noble carriage leisurely down the middle of the painted country road
    const rawProgress = Phaser.Math.Clamp(this.elapsed / this.travelDuration, 0, 1);
    // Gentle ease-in at the far bend so the carriage glides into view naturally
    const easedProgress = rawProgress * rawProgress * (3 - 2 * rawProgress) * 0.25 + rawProgress * 0.75;
    const sample = this.sampleRoadPosition(easedProgress, viewW, viewH, dt);

    if (this.carriage) {
      // Gentle carriage suspension bounce & slow, smooth turn interpolation
      const bob = Math.sin(this.elapsed * 9.0) * 1.1 * sample.scale;
      const sway = Math.sin(this.elapsed * 4.5) * 0.009;
      this.smoothedTilt = Phaser.Math.Linear(this.smoothedTilt, sample.tiltRad, Math.min(1, dt * 2.0));
      this.smoothedScale = Phaser.Math.Linear(this.smoothedScale, sample.scale, Math.min(1, dt * 5.0));
      this.carriage.setViewMode(sample.viewMode);
      this.carriage.setFacing(sample.facing);
      this.carriage.setScale(this.smoothedScale);
      this.carriage.setRotation(this.smoothedTilt + sway);
      this.carriage.setPosition(sample.x, sample.y + bob);
      this.carriage.update(this.elapsed);

      // Soft gravel dust puffs trailing behind the rear wheels
      this.dustAccum += dt;
      if (this.dustAccum >= 0.16 && rawProgress < 0.96) {
        this.dustAccum = 0;
        const dirSign = sample.facing === 'right' ? -1 : 1;
        const puffX = sample.x + dirSign * 110 * sample.scale;
        const puffY = sample.y - 6 * sample.scale;
        const puff = this.add
          .circle(puffX, puffY, 6 * sample.scale + 2, 0xd8cbb2, 0.36)
          .setDepth(sample.y - 5);
        this.dustParticles.push({
          obj: puff,
          vx: dirSign * (14 + Math.random() * 12),
          vy: -8 - Math.random() * 8,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.35,
        });
      }
    }

    // Update trailing dust puffs
    for (let i = this.dustParticles.length - 1; i >= 0; i--) {
      const p = this.dustParticles[i];
      p.life += dt;
      const k = p.life / p.maxLife;
      if (k >= 1) {
        p.obj.destroy();
        this.dustParticles.splice(i, 1);
      } else {
        p.obj.x += p.vx * dt;
        p.obj.y += p.vy * dt;
        p.obj.setScale(1 + k * 1.45);
        p.obj.setAlpha(0.34 * (1 - k));
      }
    }

    if (!this.finishing && this.elapsed >= this.travelDuration) {
      this.finishTravel();
    }
  }
}
