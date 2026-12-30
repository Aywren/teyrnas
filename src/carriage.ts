import Phaser from 'phaser';

export const NOBLE_CARRIAGE_TEXTURE_KEY = 'props_noble_carriage';
export const NOBLE_CARRIAGE_DIAG_TEXTURE_KEY = 'props_noble_carriage_diag';
export const NOBLE_CARRIAGE_FRONT_TEXTURE_KEY = 'props_noble_carriage_front';
export const NOBLE_CARRIAGE_ANIM_TEXTURE_KEY = 'props_noble_carriage_move';
export const NOBLE_CARRIAGE_ANIM_KEY = 'noble-carriage-move';
export const NOBLE_CARRIAGE_DIAG_ANIM_TEXTURE_KEY = 'props_noble_carriage_diag_move';
export const NOBLE_CARRIAGE_DIAG_ANIM_KEY = 'noble-carriage-diag-move';
export const NOBLE_CARRIAGE_FRONT_ANIM_TEXTURE_KEY = 'props_noble_carriage_front_move';
export const NOBLE_CARRIAGE_FRONT_ANIM_KEY = 'noble-carriage-front-move';

export type CarriageViewMode = 'side' | 'diag' | 'front';

/**
 * Native texture metrics for assets/sprites/props_noble_carriage.png (1024x512).
 * Opaque subject bounding box: x0=175, y0=145, width=674, height=359.
 * Orientation: facing right in three-quarter oblique RPG view.
 */
export const NOBLE_CARRIAGE_METRICS = {
  textureWidth: 1024,
  textureHeight: 512,
  bodyWidth: 674,
  bodyHeight: 359,
  /** Ratio to match 512x512 animated side frame body (438x234) to static 1024x512 body (674x359). */
  animScaleRatio: 1.54,
  /** Ratio to match 512x512 animated diagonal frame body (431x234) to static 1024x512 body. */
  diagAnimScaleRatio: 1.54,
  /** Ratio to match 512x512 animated front frame body (214x262) to static 1024x512 body. */
  frontAnimScaleRatio: 1.37,
  /** Ratio to match static diagonal view (bodyHeight 383) to side view (bodyHeight 359). */
  diagScaleRatio: 0.94,
  /** Ratio to match static front view (bodyHeight 260) to side view (bodyHeight 359). */
  frontScaleRatio: 1.38,
  /** Default overworld scale so the two-horse noble coach reads grand beside cottages & wagons. */
  defaultScale: 0.62,
} as const;

export interface NobleCarriageOptions {
  /** World X coordinate (bottom-center ground anchor). */
  x: number;
  /** World Y coordinate (bottom-center ground anchor, used for RPG y-sorting). */
  y: number;
  /** Uniform sprite scale. Defaults to NOBLE_CARRIAGE_METRICS.defaultScale (0.62). */
  scale?: number;
  /** Direction the horses face ('right' is native, 'left' mirrors horizontally). */
  facing?: 'right' | 'left';
  /** Whether to attach warm additive brass-lantern glow sprites. Defaults to true. */
  lanternsLit?: boolean;
  /** Optional explicit depth override; defaults to y (standard RPG y-sort). */
  depth?: number;
  /** When true, uses the animated trotting horses & spinning wheels spritesheet if loaded. */
  animated?: boolean;
}

export interface NobleCarriageCollision {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

export interface NobleCarriageInstance {
  sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  lanternGlows: Phaser.GameObjects.Image[];
  collision: NobleCarriageCollision;
  setPosition(x: number, y: number): void;
  setScale(scale: number): void;
  setRotation(radians: number): void;
  setFacing(facing: 'right' | 'left'): void;
  setViewMode(mode: CarriageViewMode): void;
  setVisible(visible: boolean): void;
  update(elapsedSeconds: number): void;
  destroy(): void;
}

// Normalized offsets from bottom-center origin (0.5, 1) to the two polished brass lanterns
// on the right-facing 1024x512 carriage sprite.
const LANTERN_OFFSETS = [
  { u: -0.052, v: 0.455, baseScale: 0.72, phase: 0.0 },
  { u: 0.042, v: 0.525, baseScale: 0.66, phase: 1.9 },
] as const;

/**
 * Reusable factory/renderer for the ornate velvet-draped, two-horse noble carriage.
 * Handles bottom-center y-sorting, ground shadow, animated warm brass-lantern glows,
 * horizontal facing mirroring, optional trotting animation, multi-angle perspective switching,
 * and proportional elliptical collision bounds.
 */
export function createNobleCarriage(
  scene: Phaser.Scene,
  options: NobleCarriageOptions
): NobleCarriageInstance {
  let currentScale = options.scale ?? NOBLE_CARRIAGE_METRICS.defaultScale;
  let facing: 'right' | 'left' = options.facing ?? 'right';
  let viewMode: CarriageViewMode = 'side';
  let posX = options.x;
  let posY = options.y;
  let rotRad = 0;
  const lanternsLit = options.lanternsLit ?? true;

  const canUseAnim =
    Boolean(options.animated) &&
    scene.textures.exists(NOBLE_CARRIAGE_ANIM_TEXTURE_KEY) &&
    scene.anims.exists(NOBLE_CARRIAGE_ANIM_KEY);
  const canUseDiagAnim =
    Boolean(options.animated) &&
    scene.textures.exists(NOBLE_CARRIAGE_DIAG_ANIM_TEXTURE_KEY) &&
    scene.anims.exists(NOBLE_CARRIAGE_DIAG_ANIM_KEY);
  const canUseFrontAnim =
    Boolean(options.animated) &&
    scene.textures.exists(NOBLE_CARRIAGE_FRONT_ANIM_TEXTURE_KEY) &&
    scene.anims.exists(NOBLE_CARRIAGE_FRONT_ANIM_KEY);

  const getActiveScaleMult = (): number => {
    if (viewMode === 'front') {
      if (canUseFrontAnim) return NOBLE_CARRIAGE_METRICS.frontAnimScaleRatio;
      if (scene.textures.exists(NOBLE_CARRIAGE_FRONT_TEXTURE_KEY)) {
        return NOBLE_CARRIAGE_METRICS.frontScaleRatio;
      }
    }
    if (viewMode === 'diag') {
      if (canUseDiagAnim) return NOBLE_CARRIAGE_METRICS.diagAnimScaleRatio;
      if (scene.textures.exists(NOBLE_CARRIAGE_DIAG_TEXTURE_KEY)) {
        return NOBLE_CARRIAGE_METRICS.diagScaleRatio;
      }
    }
    return canUseAnim ? NOBLE_CARRIAGE_METRICS.animScaleRatio : 1;
  };

  const baseDepth = options.depth ?? posY;

  const shadow = scene.add
    .image(posX, posY - Math.round(8 * currentScale), 'ground_shadow')
    .setOrigin(0.5, 0.5)
    .setAlpha(0.46)
    .setDepth(baseDepth - 2);

  let sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  if (canUseAnim) {
    const animSprite = scene.add
      .sprite(posX, posY, NOBLE_CARRIAGE_ANIM_TEXTURE_KEY, 0)
      .setOrigin(0.5, 1)
      .setScale(currentScale * getActiveScaleMult())
      .setFlipX(facing === 'left')
      .setDepth(baseDepth);
    animSprite.play(NOBLE_CARRIAGE_ANIM_KEY);
    sprite = animSprite;
  } else {
    sprite = scene.add
      .image(posX, posY, NOBLE_CARRIAGE_TEXTURE_KEY)
      .setOrigin(0.5, 1)
      .setScale(currentScale)
      .setFlipX(facing === 'left')
      .setDepth(baseDepth);
  }

  const lanternGlows: Phaser.GameObjects.Image[] = [];
  if (lanternsLit && scene.textures.exists('soft_glow')) {
    for (const lo of LANTERN_OFFSETS) {
      const glow = scene.add
        .image(posX, posY, 'soft_glow')
        .setTint(0xffcf70)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setScale(lo.baseScale * (currentScale / NOBLE_CARRIAGE_METRICS.defaultScale))
        .setAlpha(0.52)
        .setDepth(baseDepth + 4);
      lanternGlows.push(glow);
    }
  }

  const initBodyW = NOBLE_CARRIAGE_METRICS.bodyWidth * currentScale;
  const initBodyH = NOBLE_CARRIAGE_METRICS.bodyHeight * currentScale;
  const collision: NobleCarriageCollision = {
    x: posX,
    y: posY - Math.round(initBodyH * 0.16),
    rx: Math.round(initBodyW * 0.44),
    ry: Math.round(initBodyH * 0.22),
  };

  const syncPositions = () => {
    const depth = options.depth ?? posY;
    const dir = facing === 'left' ? -1 : 1;
    const displayW = NOBLE_CARRIAGE_METRICS.textureWidth * currentScale;
    const displayH = NOBLE_CARRIAGE_METRICS.textureHeight * currentScale;
    const bodyDisplayW = NOBLE_CARRIAGE_METRICS.bodyWidth * currentScale;
    const bodyDisplayH = NOBLE_CARRIAGE_METRICS.bodyHeight * currentScale;
    const shadowWidthMult = viewMode === 'front' ? 0.52 : viewMode === 'diag' ? 0.84 : 0.92;

    sprite
      .setPosition(posX, posY)
      .setScale(currentScale * getActiveScaleMult())
      .setRotation(rotRad)
      .setFlipX(viewMode === 'front' ? false : facing === 'left')
      .setDepth(depth);
    shadow
      .setPosition(posX, posY - Math.round(8 * currentScale))
      .setScale((bodyDisplayW * shadowWidthMult) / 140, (bodyDisplayH * 0.30) / 48)
      .setRotation(rotRad * 0.65)
      .setDepth(depth - 2);

    collision.x = posX;
    collision.y = posY - Math.round(bodyDisplayH * 0.16);
    collision.rx = Math.round(bodyDisplayW * 0.44);
    collision.ry = Math.round(bodyDisplayH * 0.22);

    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    for (let i = 0; i < lanternGlows.length; i++) {
      const lo = LANTERN_OFFSETS[i];
      const lx =
        viewMode === 'front'
          ? (i === 0 ? -0.105 : 0.105) * displayW
          : lo.u * displayW * dir;
      const ly = -lo.v * displayH;
      const rx = lx * cosR - ly * sinR;
      const ry = lx * sinR + ly * cosR;
      lanternGlows[i]
        .setPosition(posX + rx, posY + ry)
        .setDepth(depth + 4);
    }
  };

  syncPositions();

  return {
    sprite,
    shadow,
    lanternGlows,
    collision,
    setPosition(x: number, y: number): void {
      posX = x;
      posY = y;
      syncPositions();
    },
    setScale(nextScale: number): void {
      currentScale = nextScale;
      syncPositions();
    },
    setRotation(radians: number): void {
      rotRad = radians;
      syncPositions();
    },
    setFacing(nextFacing: 'right' | 'left'): void {
      facing = nextFacing;
      syncPositions();
    },
    setViewMode(nextMode: CarriageViewMode): void {
      if (viewMode === nextMode) return;
      viewMode = nextMode;
      const animSp = sprite as Phaser.GameObjects.Sprite;
      if (viewMode === 'front') {
        if (canUseFrontAnim && animSp.anims) {
          animSp.play(NOBLE_CARRIAGE_FRONT_ANIM_KEY, true);
        } else if (scene.textures.exists(NOBLE_CARRIAGE_FRONT_TEXTURE_KEY)) {
          if (animSp.anims?.isPlaying) animSp.anims.stop();
          sprite.setTexture(NOBLE_CARRIAGE_FRONT_TEXTURE_KEY);
        }
      } else if (viewMode === 'diag') {
        if (canUseDiagAnim && animSp.anims) {
          animSp.play(NOBLE_CARRIAGE_DIAG_ANIM_KEY, true);
        } else if (scene.textures.exists(NOBLE_CARRIAGE_DIAG_TEXTURE_KEY)) {
          if (animSp.anims?.isPlaying) animSp.anims.stop();
          sprite.setTexture(NOBLE_CARRIAGE_DIAG_TEXTURE_KEY);
        }
      } else if (canUseAnim && animSp.anims) {
        animSp.play(NOBLE_CARRIAGE_ANIM_KEY, true);
      } else {
        sprite.setTexture(NOBLE_CARRIAGE_TEXTURE_KEY);
      }
      syncPositions();
    },
    setVisible(visible: boolean): void {
      sprite.setVisible(visible);
      shadow.setVisible(visible);
      for (const g of lanternGlows) g.setVisible(visible);
    },
    update(elapsedSeconds: number): void {
      if (!sprite.active) return;
      const scaleRatio = currentScale / NOBLE_CARRIAGE_METRICS.defaultScale;
      for (let i = 0; i < lanternGlows.length; i++) {
        const g = lanternGlows[i];
        if (!g.active) continue;
        const lo = LANTERN_OFFSETS[i];
        const flicker = 0.5 + 0.5 * Math.sin(elapsedSeconds * 3.8 + lo.phase);
        g.setAlpha(0.42 + flicker * 0.22);
        g.setScale((lo.baseScale + flicker * 0.08) * scaleRatio);
      }
    },
    destroy(): void {
      sprite.destroy();
      shadow.destroy();
      for (const g of lanternGlows) g.destroy();
      lanternGlows.length = 0;
    },
  };
}
