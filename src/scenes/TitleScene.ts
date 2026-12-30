import Phaser from 'phaser';
import { audioManager } from '../audio';
import { gameEvents } from '../platform';
import { gameStore, type SaveSlotId } from '../state';

export class TitleScene extends Phaser.Scene {
  private bg!: Phaser.GameObjects.Image;
  private fogWisps: Array<{ sprite: Phaser.GameObjects.Image; speed: number; baseY: number; phase: number }> = [];
  private fireflies: Array<{ sprite: Phaser.GameObjects.Image; baseX: number; baseY: number; phase: number }> = [];
  private elapsed = 0;
  private resizeHandler: (() => void) | null = null;

  constructor() {
    super({ key: 'TitleScene' });
  }

  public create(): void {
    gameStore.screen = 'title';
    gameStore.activeSceneName = 'TitleScene';
    this.elapsed = 0;
    this.fogWisps = [];
    this.fireflies = [];

    this.bg = this.add.image(0, 0, 'title_bg').setOrigin(0.5, 0.5);

    for (let i = 0; i < 8; i++) {
      const wisp = this.add.image(
        Phaser.Math.Between(0, this.scale.width),
        this.scale.height * Phaser.Math.FloatBetween(0.48, 0.88),
        'fog_wisp'
      );
      wisp.setScale(Phaser.Math.FloatBetween(2.2, 4.0), Phaser.Math.FloatBetween(1.1, 2.0));
      wisp.setAlpha(Phaser.Math.FloatBetween(0.32, 0.58));
      this.fogWisps.push({
        sprite: wisp,
        speed: Phaser.Math.FloatBetween(12, 28),
        baseY: wisp.y,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    for (let i = 0; i < 12; i++) {
      const glow = this.add.image(
        Phaser.Math.Between(60, Math.max(200, this.scale.width - 60)),
        Phaser.Math.Between(100, Math.max(200, this.scale.height - 100)),
        'soft_glow'
      );
      glow.setScale(Phaser.Math.FloatBetween(0.22, 0.48));
      glow.setBlendMode(Phaser.BlendModes.ADD);
      this.fireflies.push({
        sprite: glow,
        baseX: glow.x,
        baseY: glow.y,
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    this.layoutScene();
    this.resizeHandler = () => this.layoutScene();
    this.scale.on('resize', this.resizeHandler);

    const onStartNew = async (slot?: SaveSlotId) => {
      audioManager.unlock();
      audioManager.playSfx('click');
      await gameStore.startNewInSlot(slot);
      audioManager.playBgm('explore');
      this.scene.start('OverworldScene');
    };

    gameEvents.on('ui:start-new', onStartNew);

    this.events.once('shutdown', () => {
      gameEvents.off('ui:start-new', onStartNew);
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    gameEvents.emit('screen:change', 'title');
  }

  private layoutScene(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    if (!this.bg) return;
    const scale = Math.max(w / this.bg.width, h / this.bg.height) * 1.04;
    this.bg.setPosition(w * 0.5, h * 0.5).setScale(scale);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    const w = this.scale.width;

    // Gentle storybook breathing drift on backdrop
    if (this.bg) {
      this.bg.x = w * 0.5 + Math.sin(this.elapsed * 0.25) * 10;
    }

    for (const f of this.fogWisps) {
      f.sprite.x += f.speed * dt;
      f.sprite.y = f.baseY + Math.sin(this.elapsed * 0.7 + f.phase) * 8;
      if (f.sprite.x - f.sprite.displayWidth * 0.5 > w + 60) {
        f.sprite.x = -f.sprite.displayWidth * 0.5 - 40;
      }
    }

    for (const g of this.fireflies) {
      g.sprite.x = g.baseX + Math.sin(this.elapsed * 0.9 + g.phase) * 18;
      g.sprite.y = g.baseY + Math.cos(this.elapsed * 0.75 + g.phase) * 12;
      g.sprite.setAlpha(0.32 + 0.42 * (0.5 + 0.5 * Math.sin(this.elapsed * 2.1 + g.phase)));
    }
  }
}
