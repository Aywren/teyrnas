import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    this.load.image('title_bg', 'assets/backgrounds/title_bg.jpg');
  }

  public create(): void {
    // Generate soft procedural watercolor fog wisp & storybook particle textures once
    if (!this.textures.exists('fog_wisp')) {
      const tex = this.textures.createCanvas('fog_wisp', 256, 128);
      if (tex) {
        const ctx = tex.getContext();
        // Multi-lobe watercolor mist wash for organic hand-painted edges
        const lobes = [
          { x: 128, y: 66, r: 108, a0: 0.28, a1: 0.12 },
          { x: 82, y: 68, r: 74, a0: 0.22, a1: 0.08 },
          { x: 178, y: 60, r: 72, a0: 0.20, a1: 0.08 },
          { x: 132, y: 48, r: 62, a0: 0.16, a1: 0.05 },
        ];
        for (const l of lobes) {
          const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.r);
          grad.addColorStop(0, `rgba(238, 244, 240, ${l.a0})`);
          grad.addColorStop(0.55, `rgba(208, 222, 220, ${l.a1})`);
          grad.addColorStop(1, 'rgba(205, 220, 218, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 256, 128);
        }
        tex.refresh();
      }
    }

    if (!this.textures.exists('ink_rain_streak')) {
      const tex = this.textures.createCanvas('ink_rain_streak', 20, 56);
      if (tex) {
        const ctx = tex.getContext();
        ctx.save();
        // Delicate angled ink-and-wash rain streak
        const grad = ctx.createLinearGradient(15, 3, 5, 53);
        grad.addColorStop(0, 'rgba(182, 202, 214, 0)');
        grad.addColorStop(0.35, 'rgba(196, 214, 226, 0.55)');
        grad.addColorStop(0.75, 'rgba(130, 154, 170, 0.62)');
        grad.addColorStop(1, 'rgba(92, 114, 130, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(15, 4);
        ctx.lineTo(5, 52);
        ctx.stroke();

        // Fine ink core line
        ctx.strokeStyle = 'rgba(228, 238, 244, 0.42)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(14.5, 10);
        ctx.lineTo(6, 46);
        ctx.stroke();
        ctx.restore();
        tex.refresh();
      }
    }

    if (!this.textures.exists('ember_spark')) {
      const tex = this.textures.createCanvas('ember_spark', 24, 24);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
        grad.addColorStop(0, 'rgba(255, 246, 198, 1)');
        grad.addColorStop(0.45, 'rgba(246, 152, 52, 0.78)');
        grad.addColorStop(1, 'rgba(210, 74, 24, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 24, 24);
        tex.refresh();
      }
    }

    if (!this.textures.exists('soft_glow')) {
      const tex = this.textures.createCanvas('soft_glow', 64, 64);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
        grad.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
        grad.addColorStop(0.5, 'rgba(235, 178, 72, 0.35)');
        grad.addColorStop(1, 'rgba(235, 178, 72, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 64);
        tex.refresh();
      }
    }

    // Hand-painted 4-point storybook sparkle star for gatherables & Resolve Surges
    if (!this.textures.exists('sparkle_star')) {
      const tex = this.textures.createCanvas('sparkle_star', 32, 32);
      if (tex) {
        const ctx = tex.getContext();
        ctx.save();
        // Soft pastel watercolor glow behind the star
        const halo = ctx.createRadialGradient(16, 16, 1, 16, 16, 14);
        halo.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
        halo.addColorStop(0.45, 'rgba(255, 230, 150, 0.45)');
        halo.addColorStop(1, 'rgba(255, 215, 120, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, 32, 32);

        // Tapered 4-point storybook star
        ctx.fillStyle = 'rgba(255, 253, 240, 0.98)';
        ctx.beginPath();
        ctx.moveTo(16, 2);
        ctx.quadraticCurveTo(17.6, 14.4, 30, 16);
        ctx.quadraticCurveTo(17.6, 17.6, 16, 30);
        ctx.quadraticCurveTo(14.4, 17.6, 2, 16);
        ctx.quadraticCurveTo(14.4, 14.4, 16, 2);
        ctx.closePath();
        ctx.fill();

        // Warm cream highlight core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(16, 16, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        tex.refresh();
      }
    }

    // Soft watercolor rim halo so herbs & collectables stand out cleanly over light parchment grass
    if (!this.textures.exists('collectable_halo')) {
      const tex = this.textures.createCanvas('collectable_halo', 96, 96);
      if (tex) {
        const ctx = tex.getContext();
        ctx.save();
        const cx = 48;
        const cy = 48;
        const wash = ctx.createRadialGradient(cx, cy, 8, cx, cy, 44);
        wash.addColorStop(0, 'rgba(255, 248, 214, 0.55)');
        wash.addColorStop(0.52, 'rgba(255, 232, 162, 0.34)');
        wash.addColorStop(0.76, 'rgba(255, 224, 140, 0.18)');
        wash.addColorStop(1, 'rgba(255, 220, 130, 0)');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, 96, 96);

        // Delicate luminous watercolor rim ring
        ctx.strokeStyle = 'rgba(255, 246, 206, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(cx, cy, 31, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 232, 152, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.arc(cx, cy, 37, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        tex.refresh();
      }
    }

    if (!this.textures.exists('ground_shadow')) {
      const tex = this.textures.createCanvas('ground_shadow', 128, 48);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(64, 24, 6, 64, 24, 58);
        grad.addColorStop(0, 'rgba(32, 24, 18, 0.38)');
        grad.addColorStop(0.65, 'rgba(32, 24, 18, 0.16)');
        grad.addColorStop(1, 'rgba(32, 24, 18, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 48);
        tex.refresh();
      }
    }

    // Glowing indigo-and-gold watercolor wisp for Sullivan's Memory Drain
    if (!this.textures.exists('memory_wisp')) {
      const tex = this.textures.createCanvas('memory_wisp', 48, 48);
      if (tex) {
        const ctx = tex.getContext();
        const outer = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
        outer.addColorStop(0, 'rgba(255, 238, 176, 0.98)');
        outer.addColorStop(0.35, 'rgba(136, 152, 242, 0.82)');
        outer.addColorStop(0.7, 'rgba(66, 86, 176, 0.35)');
        outer.addColorStop(1, 'rgba(42, 60, 132, 0)');
        ctx.fillStyle = outer;
        ctx.fillRect(0, 0, 48, 48);
        tex.refresh();
      }
    }

    // Luminous indigo-and-silver etheric rune ring for Sullivan's Veiled Remnant form & Morwen
    if (!this.textures.exists('veiled_rune_ring')) {
      const tex = this.textures.createCanvas('veiled_rune_ring', 192, 192);
      if (tex) {
        const ctx = tex.getContext();
        ctx.save();
        const cx = 96;
        const cy = 96;

        // Soft indigo-silver watercolor halo
        const halo = ctx.createRadialGradient(cx, cy, 24, cx, cy, 90);
        halo.addColorStop(0, 'rgba(218, 232, 255, 0.34)');
        halo.addColorStop(0.55, 'rgba(116, 138, 224, 0.28)');
        halo.addColorStop(0.85, 'rgba(72, 92, 178, 0.14)');
        halo.addColorStop(1, 'rgba(48, 64, 138, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, 192, 192);

        // Outer & inner luminous silver rune rings
        ctx.strokeStyle = 'rgba(220, 234, 255, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, 70, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(154, 178, 248, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.arc(cx, cy, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Eight delicate crescent & starlight glyphs around the ring
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4;
          const gx = cx + Math.cos(angle) * 63;
          const gy = cy + Math.sin(angle) * 63;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.rotate(angle + Math.PI * 0.5);
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(244, 248, 255, 0.92)' : 'rgba(182, 202, 255, 0.85)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          if (i % 2 === 0) {
            ctx.arc(0, 0, 5, -Math.PI * 0.7, Math.PI * 0.7);
          } else {
            ctx.moveTo(0, -5);
            ctx.lineTo(0, 5);
            ctx.moveTo(-4, 0);
            ctx.lineTo(4, 0);
          }
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
        tex.refresh();
      }
    }

    // Luminous vertical silver-indigo twilight aura pillar for Sullivan's Veiled Remnant form
    if (!this.textures.exists('veiled_pillar')) {
      const tex = this.textures.createCanvas('veiled_pillar', 160, 256);
      if (tex) {
        const ctx = tex.getContext();
        ctx.save();
        const grad = ctx.createLinearGradient(80, 256, 80, 0);
        grad.addColorStop(0, 'rgba(136, 166, 255, 0.72)');
        grad.addColorStop(0.28, 'rgba(182, 206, 255, 0.56)');
        grad.addColorStop(0.65, 'rgba(122, 144, 240, 0.24)');
        grad.addColorStop(1, 'rgba(84, 102, 204, 0)');

        const hGrad = ctx.createRadialGradient(80, 175, 10, 80, 145, 78);
        hGrad.addColorStop(0, 'rgba(240, 248, 255, 0.65)');
        hGrad.addColorStop(0.45, 'rgba(148, 174, 255, 0.34)');
        hGrad.addColorStop(1, 'rgba(84, 102, 204, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(80, 145, 58, 118, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = hGrad;
        ctx.fillRect(0, 0, 160, 256);

        // Delicate rising starlight filaments
        ctx.strokeStyle = 'rgba(235, 245, 255, 0.45)';
        ctx.lineWidth = 2;
        for (const offset of [-26, 0, 26]) {
          ctx.beginPath();
          ctx.moveTo(80 + offset, 236);
          ctx.quadraticCurveTo(80 + offset * 0.5, 130, 80 + offset * 1.15, 28);
          ctx.stroke();
        }
        ctx.restore();
        tex.refresh();
      }
    }
    this.scene.start('TitleScene');
  }
}
