import Phaser from 'phaser';
import { getMountedHorseAnchorOffset, getMountedRiderSeatOriginY, type MountedOverworldZone } from './mountedConfig';
import { getHorseScaleForHeight, getLlewScaleForHeight, LLEW_MOUNTED_SCALE_MULT } from './spriteScale';
import { gameStore } from './state';
import type { FacingDirection } from './types';
import { getHorseCoatVisuals } from './wildHorses';

export interface MStoryFollowersConfig {
  scaleMult?: number;
  zone?: MountedOverworldZone | null;
  followDistOrion?: number;
  followDistHawke?: number;
  mountedFollowDistOrion?: number;
  mountedFollowDistHawke?: number;
}

/**
 * Reusable M Story follower controller for Orion & Hawke (and their mounts outdoors).
 * Ensures Orion & Hawke follow Brent & Path across Southern Road, Overworld, Branwen Home,
 * Llew Estate, and all other interiors during M Story.
 */
export class MStoryFollowersController {
  private scene: Phaser.Scene;
  private cfg: Required<MStoryFollowersConfig>;
  public orionSprite: Phaser.GameObjects.Sprite | null = null;
  public orionShadow: Phaser.GameObjects.Image | null = null;
  public hawkeSprite: Phaser.GameObjects.Sprite | null = null;
  public hawkeShadow: Phaser.GameObjects.Image | null = null;
  public orionMountSprite: Phaser.GameObjects.Sprite | null = null;
  public orionMountShadow: Phaser.GameObjects.Image | null = null;
  public hawkeMountSprite: Phaser.GameObjects.Sprite | null = null;
  public hawkeMountShadow: Phaser.GameObjects.Image | null = null;
  private orionFacing: FacingDirection = 'down';
  private hawkeFacing: FacingDirection = 'down';
  private orionWasMoving = false;
  private hawkeWasMoving = false;
  private wasMounted = false;
  private mountsParked = false;
  private elapsed = 0;
  private boundDestroy: (() => void) | null = null;

  constructor(scene: Phaser.Scene, cfg: MStoryFollowersConfig = {}) {
    this.scene = scene;
    this.cfg = {
      scaleMult: cfg.scaleMult ?? 1.0,
      zone: cfg.zone ?? null,
      followDistOrion: cfg.followDistOrion ?? 128,
      followDistHawke: cfg.followDistHawke ?? 198,
      mountedFollowDistOrion: cfg.mountedFollowDistOrion ?? 255,
      mountedFollowDistHawke: cfg.mountedFollowDistHawke ?? 395,
    };
    this.boundDestroy = () => this.destroy();
    this.scene.events.once('shutdown', this.boundDestroy);
    this.scene.events.once('destroy', this.boundDestroy);
  }

  public isActive(): boolean {
    return gameStore.isMergedStoryActive() && !gameStore.isLlewPartyActive();
  }

  private isSceneUsable(): boolean {
    const sys = this.scene?.sys;
    if (!sys || !this.scene.add) return false;
    const status = sys.settings?.status;
    // Allow INIT/START/LOADING/CREATING/RUNNING; reject SHUTDOWN/DESTROYED.
    return typeof status === 'number' ? status < Phaser.Scenes.SHUTDOWN : true;
  }

  public spawn(anchorX: number, anchorY: number, facing: FacingDirection): void {
    this.destroySpritesOnly();
    if (!this.isActive() || !this.isSceneUsable()) return;

    this.orionFacing = facing;
    this.hawkeFacing = facing;
    this.orionWasMoving = false;
    this.hawkeWasMoving = false;
    this.wasMounted = Boolean(gameStore.mounted && this.cfg.zone);
    this.mountsParked = false;
    const sm = this.cfg.scaleMult;
    const ox = anchorX - 48 * sm;
    const oy = anchorY + 8 * sm;
    const hx = anchorX - 96 * sm;
    const hy = anchorY + 14 * sm;

    const orionTex = this.scene.textures.exists('orion') ? 'orion' : 'orion_front';
    const hawkeTex = this.scene.textures.exists('hawke_travel') ? 'hawke_travel' : 'hawke';

    this.orionShadow = this.scene.add
      .image(ox, oy - 2, 'ground_shadow')
      .setScale(0.84 * sm, 0.56 * sm)
      .setDepth(oy - 2);
    this.orionSprite = this.scene.add.sprite(ox, oy, orionTex).setOrigin(0.5, 1).setDepth(oy);

    this.hawkeShadow = this.scene.add
      .image(hx, hy - 2, 'ground_shadow')
      .setScale(0.8 * sm, 0.54 * sm)
      .setDepth(hy - 2);
    this.hawkeSprite = this.scene.add.sprite(hx, hy, hawkeTex).setOrigin(0.5, 1).setDepth(hy);

    this.applyBrotherVisual(this.orionSprite, 'orion', facing, false, false, false);
    this.applyBrotherVisual(this.hawkeSprite, 'hawke', facing, false, false, false);

    if (this.cfg.zone && !gameStore.mounted && gameStore.hasAnyMount()) {
      this.summonParkedMounts();
    }
  }

  private setMountStandingIdle(
    mountSp: Phaser.GameObjects.Sprite | null,
    mountSh: Phaser.GameObjects.Image | null,
    bro: 'orion' | 'hawke',
    x: number,
    y: number,
    flipX: boolean
  ): void {
    if (!mountSp || !mountSp.active) return;
    const m = bro === 'orion' ? gameStore.getMergedOrionMount() : gameStore.getMergedHawkeMount();
    const vis = getHorseCoatVisuals(m.coat);
    if (mountSp.anims.isPlaying) mountSp.anims.stop();
    if (this.scene.textures.exists(vis.textureKey) && mountSp.texture.key !== vis.textureKey) {
      mountSp.setTexture(vis.textureKey);
    }
    const fh = mountSp.frame?.realHeight || mountSp.frame?.height || 512;
    const targetH = (vis.targetHeightSide ?? 148) * LLEW_MOUNTED_SCALE_MULT;
    const s = getHorseScaleForHeight(mountSp.texture.key, targetH, fh);
    mountSp.setPosition(x, y).setOrigin(0.5, 0.94).setFlipX(flipX).setScale(s * (vis.stockyScaleX ?? 1.0), s).setDepth(y - 1).setVisible(true);
    mountSh?.setPosition(x, y - 2).setScale(1.42, 0.72).setDepth(y - 2).setVisible(true);
  }

  public summonParkedMounts(): void {
    if (!this.isActive() || !this.cfg.zone || !gameStore.hasAnyMount()) return;
    if (!this.isSceneUsable() || gameStore.mounted) return;
    if (!this.orionSprite?.active || !this.hawkeSprite?.active) return;
    if (!this.orionMountSprite?.active || !this.hawkeMountSprite?.active) {
      this.syncMounts(true);
    }
    this.mountsParked = true;
    const ox = this.orionSprite.x - 42;
    const oy = this.orionSprite.y + 10;
    const hx = this.hawkeSprite.x - 42;
    const hy = this.hawkeSprite.y + 10;
    this.setMountStandingIdle(this.orionMountSprite, this.orionMountShadow, 'orion', ox, oy, this.orionFacing === 'left');
    this.setMountStandingIdle(this.hawkeMountSprite, this.hawkeMountShadow, 'hawke', hx, hy, this.hawkeFacing === 'left');
  }

  public syncMounts(mounted: boolean): void {
    this.orionMountSprite?.destroy();
    this.orionMountSprite = null;
    this.orionMountShadow?.destroy();
    this.orionMountShadow = null;
    this.hawkeMountSprite?.destroy();
    this.hawkeMountSprite = null;
    this.hawkeMountShadow?.destroy();
    this.hawkeMountShadow = null;

    if (!this.isActive() || !this.cfg.zone || !mounted || !this.isSceneUsable()) return;
    if (this.orionSprite) {
      const m = gameStore.getMergedOrionMount();
      const vis = getHorseCoatVisuals(m.coat);
      if (this.scene.textures.exists(vis.textureKey)) {
        this.orionMountShadow = this.scene.add
          .image(this.orionSprite.x, this.orionSprite.y + 24, 'ground_shadow')
          .setScale(1.42, 0.72)
          .setDepth(this.orionSprite.y - 2);
        this.orionMountSprite = this.scene.add
          .sprite(this.orionSprite.x, this.orionSprite.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.orionSprite.y - 1);
      }
    }
    if (this.hawkeSprite) {
      const m = gameStore.getMergedHawkeMount();
      const vis = getHorseCoatVisuals(m.coat);
      if (this.scene.textures.exists(vis.textureKey)) {
        this.hawkeMountShadow = this.scene.add
          .image(this.hawkeSprite.x, this.hawkeSprite.y + 24, 'ground_shadow')
          .setScale(1.42, 0.72)
          .setDepth(this.hawkeSprite.y - 2);
        this.hawkeMountSprite = this.scene.add
          .sprite(this.hawkeSprite.x, this.hawkeSprite.y + 24, vis.textureKey)
          .setOrigin(0.5, 0.94)
          .setDepth(this.hawkeSprite.y - 1);
      }
    }
  }

  public update(
    dt: number,
    pathTrail: Array<{ x: number; y: number }>,
    companionPos: { x: number; y: number },
    playerFacing: FacingDirection,
    running: boolean,
    mounted: boolean,
    clampPos?: (x: number, y: number) => { x: number; y: number }
  ): void {
    if (!this.isActive()) {
      if (this.orionSprite || this.hawkeSprite) {
        this.destroySpritesOnly();
      }
      return;
    }
    if (!this.orionSprite?.active || !this.hawkeSprite?.active) {
      this.spawn(companionPos.x, companionPos.y, playerFacing);
      if (!this.orionSprite?.active || !this.hawkeSprite?.active) return;
    }
    this.elapsed += dt;
    const sm = this.cfg.scaleMult;
    const useMounts = Boolean(mounted && this.cfg.zone);

    if (useMounts) {
      this.mountsParked = false;
      if (!this.orionMountSprite || !this.hawkeMountSprite) {
        this.syncMounts(true);
      }
    } else if (this.wasMounted && this.cfg.zone) {
      // Transitioned from mounted -> dismounted: keep Cinder & Ironwood visibly parked right where Orion & Hawke dismounted!
      if (!this.orionMountSprite || !this.hawkeMountSprite) {
        this.syncMounts(true);
      }
      this.mountsParked = true;
      this.setMountStandingIdle(
        this.orionMountSprite,
        this.orionMountShadow,
        'orion',
        this.orionMountSprite?.x ?? this.orionSprite.x - 24,
        this.orionMountSprite?.y ?? this.orionSprite.y + 14,
        this.orionFacing === 'left'
      );
      this.setMountStandingIdle(
        this.hawkeMountSprite,
        this.hawkeMountShadow,
        'hawke',
        this.hawkeMountSprite?.x ?? this.hawkeSprite.x - 24,
        this.hawkeMountSprite?.y ?? this.hawkeSprite.y + 14,
        this.hawkeFacing === 'left'
      );
    } else if (!this.cfg.zone && (this.orionMountSprite || this.hawkeMountSprite)) {
      this.syncMounts(false);
    }
    this.wasMounted = useMounts;

    const sampleTrail = (distWanted: number, fallbackX: number, fallbackY: number) => {
      let acc = 0;
      for (let i = pathTrail.length - 1; i > 0; i--) {
        const p1 = pathTrail[i];
        const p0 = pathTrail[i - 1];
        const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        if (acc + seg >= distWanted) {
          const t = seg > 0.001 ? (distWanted - acc) / seg : 0;
          return { x: Phaser.Math.Linear(p1.x, p0.x, t), y: Phaser.Math.Linear(p1.y, p0.y, t) };
        }
        acc += seg;
      }
      return pathTrail.length > 0 ? { x: pathTrail[0].x, y: pathTrail[0].y } : { x: fallbackX, y: fallbackY };
    };

    const moorlandsMountedPadOrion = this.cfg.zone === 'overworld' && useMounts ? (running ? 115 : 82) : 0;
    const moorlandsMountedPadHawke = this.cfg.zone === 'overworld' && useMounts ? (running ? 185 : 132) : 0;
    const southRoadRunPadOrion = this.cfg.zone === 'southern_road' && running ? (useMounts ? 75 : 58 * sm) : 0;
    const southRoadRunPadHawke = this.cfg.zone === 'southern_road' && running ? (useMounts ? 120 : 96 * sm) : 0;
    const orionDist =
      (useMounts ? this.cfg.mountedFollowDistOrion : this.cfg.followDistOrion * sm) +
      southRoadRunPadOrion +
      moorlandsMountedPadOrion;
    const hawkeDist =
      (useMounts ? this.cfg.mountedFollowDistHawke : this.cfg.followDistHawke * sm) +
      southRoadRunPadHawke +
      moorlandsMountedPadHawke;

    const orionTarget = sampleTrail(orionDist, companionPos.x - 48 * sm, companionPos.y + 8 * sm);
    const hawkeTarget = sampleTrail(hawkeDist, companionPos.x - 96 * sm, companionPos.y + 14 * sm);

    const stepBro = (
      sprite: Phaser.GameObjects.Sprite,
      shadow: Phaser.GameObjects.Image | null,
      target: { x: number; y: number },
      curFacing: FacingDirection,
      wasMoving: boolean,
      bro: 'orion' | 'hawke',
      mountSp: Phaser.GameObjects.Sprite | null,
      mountSh: Phaser.GameObjects.Image | null
    ): { facing: FacingDirection; moving: boolean } => {
      const dx = target.x - sprite.x;
      const dy = target.y - sprite.y;
      const dist = Math.hypot(dx, dy);
      const stopThresh = useMounts ? 8 : 5;
      const startThresh = useMounts ? 14 : 11;
      const moving = dist > (wasMoving ? stopThresh : startThresh);
      let nextFacing = curFacing;
      if (moving) {
        const lerp = Math.min(1, dt * (running ? 9.2 : 7.4));
        let nx = sprite.x + dx * lerp;
        let ny = sprite.y + dy * lerp;
        if (clampPos) {
          const clamped = clampPos(nx, ny);
          nx = clamped.x;
          ny = clamped.y;
        }
        sprite.setPosition(nx, ny);
        nextFacing = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
      } else if (useMounts) {
        nextFacing = playerFacing;
      }
      sprite.setDepth(sprite.y);
      shadow
        ?.setPosition(sprite.x, sprite.y + (useMounts ? 28 : -2))
        .setScale((useMounts ? 1.44 : bro === 'orion' ? 0.84 : 0.8) * sm, (useMounts ? 0.74 : 0.56) * sm)
        .setDepth(sprite.y - 2);
      this.applyBrotherVisual(sprite, bro, nextFacing, moving, running, useMounts);

      if (useMounts && mountSp && this.cfg.zone) {
        const m = bro === 'orion' ? gameStore.getMergedOrionMount() : gameStore.getMergedHawkeMount();
        const vis = getHorseCoatVisuals(m.coat);
        const anchor = getMountedHorseAnchorOffset(bro, nextFacing, moving, this.cfg.zone);
        const hx = sprite.x + anchor.dx;
        const hy = sprite.y + anchor.dy;
        mountSp.setPosition(hx, hy).setDepth(sprite.y - 1);
        mountSh?.setPosition(hx, hy - 2).setDepth(sprite.y - 2);
        const isSide = nextFacing === 'left' || nextFacing === 'right';
        mountSp.setFlipX(nextFacing === 'left');
        if (isSide) {
          const animKey = running ? vis.runAnim : moving ? vis.walkAnim : null;
          if (animKey && this.scene.anims.exists(animKey)) {
            if (!mountSp.anims.isPlaying || mountSp.anims.currentAnim?.key !== animKey) mountSp.play(animKey);
          } else {
            if (mountSp.anims.isPlaying) mountSp.anims.stop();
            if (this.scene.textures.exists(vis.textureKey) && mountSp.texture.key !== vis.textureKey) {
              mountSp.setTexture(vis.textureKey);
            }
          }
          const fh = mountSp.frame?.realHeight || mountSp.frame?.height || 512;
          const targetH = (vis.targetHeightSide ?? 148) * LLEW_MOUNTED_SCALE_MULT;
          const s = getHorseScaleForHeight(mountSp.texture.key, targetH, fh);
          mountSp.setScale(s * (vis.stockyScaleX ?? 1.0), s);
        } else {
          const vAnim = nextFacing === 'up' ? vis.backWalkAnim : vis.frontWalkAnim;
          const vTex = nextFacing === 'up' ? vis.backTextureKey : vis.frontTextureKey;
          if (moving && vAnim && this.scene.anims.exists(vAnim)) {
            if (!mountSp.anims.isPlaying || mountSp.anims.currentAnim?.key !== vAnim) mountSp.play(vAnim);
          } else {
            if (mountSp.anims.isPlaying) mountSp.anims.stop();
            const tk = vTex && this.scene.textures.exists(vTex) ? vTex : vis.textureKey;
            if (this.scene.textures.exists(tk) && mountSp.texture.key !== tk) mountSp.setTexture(tk);
          }
          const fh = mountSp.frame?.realHeight || mountSp.frame?.height || 512;
          const targetH = (vis.targetHeightSide ?? 148) * LLEW_MOUNTED_SCALE_MULT;
          const s = getHorseScaleForHeight(mountSp.texture.key, targetH, fh);
          mountSp.setScale(s, s);
        }
      }
      return { facing: nextFacing, moving };
    };

    const orionRes = stepBro(
      this.orionSprite,
      this.orionShadow,
      orionTarget,
      this.orionFacing,
      this.orionWasMoving,
      'orion',
      this.orionMountSprite,
      this.orionMountShadow
    );
    this.orionFacing = orionRes.facing;
    this.orionWasMoving = orionRes.moving;

    const hawkeRes = stepBro(
      this.hawkeSprite,
      this.hawkeShadow,
      hawkeTarget,
      this.hawkeFacing,
      this.hawkeWasMoving,
      'hawke',
      this.hawkeMountSprite,
      this.hawkeMountShadow
    );
    this.hawkeFacing = hawkeRes.facing;
    this.hawkeWasMoving = hawkeRes.moving;
  }

  private applyBrotherVisual(
    sprite: Phaser.GameObjects.Sprite,
    bro: 'orion' | 'hawke',
    dir: FacingDirection,
    moving: boolean,
    running: boolean,
    mounted: boolean
  ): void {
    const isHawke = bro === 'hawke';
    const sm = this.cfg.scaleMult;
    const mountPrefix = isHawke ? 'hawke_travel' : 'orion';
    if (mounted && this.cfg.zone) {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const isSprinting = moving && running;
      const stridePhase = this.elapsed * (isSprinting ? 13 : 9.5);
      const bobOriginDelta = moving
        ? Math.abs(Math.sin(stridePhase)) * (isSprinting ? 0.024 : 0.018)
        : Math.sin(this.elapsed * 2.4) * 0.008;
      const texKey =
        dir === 'left' || dir === 'right'
          ? `${mountPrefix}_mounted_side`
          : dir === 'up'
            ? `${mountPrefix}_mounted_back`
            : `${mountPrefix}_mounted_front`;
      sprite.setFlipX(dir === 'left');
      if (this.scene.textures.exists(texKey) && sprite.texture.key !== texKey) sprite.setTexture(texKey);
      const fh = sprite.frame?.realHeight || sprite.frame?.height || 256;
      const targetH =
        (bro === 'orion'
          ? dir === 'left' || dir === 'right'
            ? 138
            : dir === 'up'
              ? 132
              : 134
          : dir === 'left' || dir === 'right'
            ? 116
            : dir === 'up'
              ? 130
              : 120) * LLEW_MOUNTED_SCALE_MULT;
      const baseS = targetH / Math.max(1, fh);
      const seatOriginY = getMountedRiderSeatOriginY(bro, dir, moving, isSprinting, this.cfg.zone);
      sprite.setOrigin(0.5, seatOriginY + bobOriginDelta);
      sprite.setScale(baseS, baseS * (moving ? 0.99 + Math.sin(stridePhase * 2) * 0.014 : 1));
      sprite.setAngle(
        dir === 'left' || dir === 'right'
          ? (moving ? (dir === 'right' ? 1 : -1) * (isSprinting ? 4.0 : 2.0) : 0) +
              (moving ? Math.sin(stridePhase) * (isSprinting ? 2.2 : 1.4) : Math.sin(this.elapsed * 2.4) * 0.65)
          : moving
            ? Math.sin(stridePhase * 0.5) * (isSprinting ? 2.6 : 1.7)
            : Math.sin(this.elapsed * 2.2) * 0.65
      );
      return;
    }

    sprite.setOrigin(0.5, 1);
    sprite.setAngle(0);
    const targetH = (bro === 'orion' ? 136 : 112) * sm;
    const animPrefix = isHawke ? 'hawke-travel' : 'orion';
    const texPrefix = isHawke ? 'hawke_travel' : 'orion';
    const applyBroScale = (key: string) => {
      const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
      sprite.setScale(getLlewScaleForHeight(key, targetH, fh));
    };

    if (dir === 'left' || dir === 'right') {
      const sideAnim = running && this.scene.anims.exists(`${animPrefix}-run`) ? `${animPrefix}-run` : `${animPrefix}-walk`;
      const idleTex = this.scene.textures.exists(texPrefix) ? texPrefix : bro;
      sprite.setFlipX(dir === 'left');
      if (moving && this.scene.anims.exists(sideAnim)) {
        if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== sideAnim) sprite.play(sideAnim);
        sprite.anims.timeScale = 1.0;
        applyBroScale(sideAnim);
      } else {
        if (sprite.anims.isPlaying) sprite.anims.stop();
        if (this.scene.textures.exists(idleTex) && sprite.texture.key !== idleTex) sprite.setTexture(idleTex);
        sprite.setFlipX(dir === 'right');
        applyBroScale(idleTex);
      }
      return;
    }

    const verb = running ? 'run' : 'walk';
    const vertAnimKey = dir === 'up' ? `${animPrefix}-${verb}-up` : `${animPrefix}-${verb}-down`;
    const vertFallbackAnim = dir === 'up' ? `${animPrefix}-walk-up` : `${animPrefix}-walk-down`;
    const vertAnim = this.scene.anims.exists(vertAnimKey) ? vertAnimKey : vertFallbackAnim;
    const vertTex = dir === 'up' ? `${texPrefix}_back` : `${texPrefix}_front`;
    sprite.setFlipX(false);
    if (moving && this.scene.anims.exists(vertAnim)) {
      if (!sprite.anims.isPlaying || sprite.anims.currentAnim?.key !== vertAnim) sprite.play(vertAnim);
      sprite.anims.timeScale = 1.0;
      applyBroScale(vertAnim);
    } else {
      if (sprite.anims.isPlaying) sprite.anims.stop();
      const fallback = this.scene.textures.exists(vertTex)
        ? vertTex
        : this.scene.textures.exists(`${bro}_${dir === 'up' ? 'back' : 'front'}`)
          ? `${bro}_${dir === 'up' ? 'back' : 'front'}`
          : bro;
      if (this.scene.textures.exists(fallback) && sprite.texture.key !== fallback) sprite.setTexture(fallback);
      applyBroScale(sprite.texture.key);
    }
  }

  private destroySpritesOnly(): void {
    this.orionSprite?.destroy();
    this.orionSprite = null;
    this.orionShadow?.destroy();
    this.orionShadow = null;
    this.hawkeSprite?.destroy();
    this.hawkeSprite = null;
    this.hawkeShadow?.destroy();
    this.hawkeShadow = null;
    this.orionMountSprite?.destroy();
    this.orionMountSprite = null;
    this.orionMountShadow?.destroy();
    this.orionMountShadow = null;
    this.hawkeMountSprite?.destroy();
    this.hawkeMountSprite = null;
    this.hawkeMountShadow?.destroy();
    this.hawkeMountShadow = null;
  }

  public destroy(): void {
    if (this.boundDestroy) {
      this.scene.events?.off('shutdown', this.boundDestroy);
      this.scene.events?.off('destroy', this.boundDestroy);
      this.boundDestroy = null;
    }
    this.destroySpritesOnly();
  }
}
