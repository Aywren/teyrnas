import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import type { BattleSnapshot, BattleTurn } from '../types';

interface BrotherUnit {
  id: 'pemberton' | 'orion' | 'hawke';
  slot: 'brent' | 'path' | 'sullivan';
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  sp: number;
  maxSp: number;
  guarding: boolean;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  home: { x: number; y: number };
  baseScale: number;
  attackScaleMult: number;
  kneelFlipX: boolean;
  currentScaleMult: number;
  idleKey: string;
  attackAnimKey: string;
}

const EDMUND_DEFLECT_LINES: Record<'pemberton' | 'orion' | 'hawke', string[]> = {
  pemberton: [
    'Graham tilts his head as silver-violet air turns both rapiers effortlessly aside: "Neat footwork, Pemberton—truly. A pity steel cannot part the weave between us."',
    'A calm shimmer catches the twin blades mid-thrust without ruffling Graham\'s coat: "Formidable poise, yet you are swinging at what you do not understand."',
  ],
  orion: [
    'Graham raises two unhurried fingers and Orion\'s heavy axe halts dead in midair: "Steady, Orion. Swinging a heavier blade will not make the air yield any faster."',
    'The crushing overhead blow disperses into harmless pale sparks: "Admirable strength—wasted against an older craft."',
  ],
  hawke: [
    'Graham steps half an inch aside as the broadsword arc glides off a quiet veil of light: "A spirited sweep, Hawke. Loyal to your mother, even when the fight is already decided."',
    'Soft arcane ripples absorb Hawke\'s strike without disturbing Graham\'s calm half-smile: "Predictable angle, young Hawke. Catch your breath."',
  ],
};

export class LlewEdmundBattleScene extends Phaser.Scene {
  private returnPos = { x: 16800, y: 2060 };
  private sullivanPos: { x: number; y: number } | null = null;
  private sullivanFlipX: boolean | null = null;
  private turn: BattleTurn = 'brent';
  private round = 1;
  private edmundHp = 999;
  private readonly edmundMaxHp = 999;
  private logText = '';
  private damageText = '';
  private enemyIntent = 'Quietly watching with hands at his sides...';
  private resolving = false;
  private finished = false;
  private elapsed = 0;

  private bg!: Phaser.GameObjects.Image;
  private bgVignette!: Phaser.GameObjects.Rectangle;
  private edmundSprite!: Phaser.GameObjects.Sprite;
  private edmundShadow!: Phaser.GameObjects.Image;
  private edmundHome = { x: 0, y: 0 };
  private readonly edmundBaseScale = 0.575;
  private edmundAnimScaleMult = 1;
  private layoutScaleFactor = 1;
  private activeGlow!: Phaser.GameObjects.Image;
  private resizeHandler: (() => void) | null = null;
  private commandListener: ((cmd: string) => void) | null = null;

  private brothers: BrotherUnit[] = [];

  constructor() {
    super({ key: 'LlewEdmundBattleScene' });
  }

  public init(data?: {
    returnPos?: { x: number; y: number };
    sullivanPos?: { x: number; y: number } | null;
    sullivanFlipX?: boolean | null;
  }): void {
    this.returnPos = data?.returnPos ?? { x: 16800, y: 2060 };
    this.sullivanPos = data?.sullivanPos ?? null;
    this.sullivanFlipX = data?.sullivanFlipX ?? null;
    this.turn = 'sullivan';
    this.round = 1;
    this.edmundHp = this.edmundMaxHp;
    this.edmundAnimScaleMult = 1;
    this.resolving = false;
    this.finished = false;
    this.elapsed = 0;
    this.enemyIntent = 'Calmly observing the brothers\' stance...';
    this.logText =
      'Pemberton, Orion, and Hawke draw their weapons and surge forward to defend their mother! Graham Greaves stands calmly across the parlor rug, wholly unruffled.';
    this.damageText = '';

    this.brothers = [
      {
        id: 'pemberton',
        slot: 'brent',
        name: 'Pemberton Llew',
        level: 9,
        hp: 130,
        maxHp: 130,
        mp: 36,
        maxMp: 36,
        sp: 40,
        maxSp: 40,
        guarding: false,
        home: { x: 0, y: 0 },
        baseScale: 0.51,
        attackScaleMult: 478 / 419,
        kneelFlipX: true,
        currentScaleMult: 1,
        idleKey: 'pemberton',
        attackAnimKey: 'pemberton-attack',
      } as BrotherUnit,
      {
        id: 'orion',
        slot: 'path',
        name: 'Orion Llew',
        level: 9,
        hp: 155,
        maxHp: 155,
        mp: 28,
        maxMp: 28,
        sp: 44,
        maxSp: 44,
        guarding: false,
        home: { x: 0, y: 0 },
        baseScale: 0.595,
        attackScaleMult: 479 / 490,
        kneelFlipX: false,
        currentScaleMult: 1,
        idleKey: 'orion',
        attackAnimKey: 'orion-attack',
      } as BrotherUnit,
      {
        id: 'hawke',
        slot: 'sullivan',
        name: 'Hawke Llew',
        level: 8,
        hp: 125,
        maxHp: 125,
        mp: 32,
        maxMp: 32,
        sp: 42,
        maxSp: 42,
        guarding: false,
        home: { x: 0, y: 0 },
        baseScale: 0.42,
        attackScaleMult: 481 / 382,
        kneelFlipX: false,
        currentScaleMult: 1,
        idleKey: 'hawke',
        attackAnimKey: 'hawke-attack',
      } as BrotherUnit,
    ];
  }
  public preload(): void {
    ensureSceneAssets(this, ['core', 'LlewEdmundBattleScene'], 'Loading Encounter...');
  }


  public create(): void {
    gameStore.screen = 'battle';
    gameStore.activeSceneName = 'LlewEdmundBattleScene';
    audioManager.setForestDensity(0, false);
    audioManager.playBgm('rivals_battle');

    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;

    const bgKey = this.textures.exists('parlor_battle_bg') ? 'parlor_battle_bg' : 'interior_llew_mansion_drawing_room';
    this.bg = this.add
      .image(w * 0.5, h * 0.5, bgKey)
      .setDisplaySize(w, h)
      .setDepth(-50);

    // Subtle atmospheric contrast wash so battle actors pop cleanly against the warm parlor
    this.bgVignette = this.add
      .rectangle(w * 0.5, h * 0.5, w * 2, h * 2, 0x16101c, 0.1)
      .setDepth(-40);

    this.activeGlow = this.add
      .image(0, 0, 'soft_glow')
      .setTint(0xffdf8e)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.6, 0.72)
      .setAlpha(0.55)
      .setDepth(5);

    for (const bro of this.brothers) {
      bro.shadow = this.add.image(0, 0, 'ground_shadow').setScale(1.1, 0.8).setDepth(8);
      bro.sprite = this.add
        .sprite(0, 0, bro.idleKey)
        .setOrigin(0.5, 1)
        .setScale(bro.baseScale)
        .setFlipX(true)
        .setDepth(20);
      const idleAnim =
        bro.id === 'pemberton'
          ? 'pemberton-battle-idle'
          : bro.id === 'orion'
            ? 'orion-idle'
            : bro.id === 'hawke'
              ? 'hawke-idle'
              : null;
      if (idleAnim && this.anims.exists(idleAnim)) {
        bro.sprite.play(idleAnim);
      }
    }

    const edmundTex = this.textures.exists('edmund_battle_left') ? 'edmund_battle_left' : 'npc_edmund_ashworth';
    this.edmundShadow = this.add.image(0, 0, 'ground_shadow').setScale(1.25, 0.85).setDepth(8);
    this.edmundSprite = this.add
      .sprite(0, 0, edmundTex)
      .setOrigin(0.5, 1)
      .setScale(this.edmundBaseScale)
      .setDepth(22);

    this.layoutActors();
    this.playEdmundIdle();

    this.resizeHandler = () => this.layoutActors();
    this.scale.on('resize', this.resizeHandler);

    this.commandListener = (cmd: string) => this.handleCommand(cmd);
    gameEvents.on('battle:command', this.commandListener);

    this.events.once('shutdown', () => {
      if (this.commandListener) {
        gameEvents.off('battle:command', this.commandListener);
        this.commandListener = null;
      }
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
        this.resizeHandler = null;
      }
    });

    this.cameras.main.fadeIn(300, 14, 10, 18);
    gameEvents.emit('screen:change', 'battle');
    this.emitSnapshot();
  }

  private playEdmundIdle(): void {
    this.edmundAnimScaleMult = 1;
    if (this.anims.exists('edmund-battle-idle')) {
      this.edmundSprite.setScale(this.edmundBaseScale * this.edmundAnimScaleMult * this.layoutScaleFactor);
      if (this.edmundSprite.anims.currentAnim?.key !== 'edmund-battle-idle') {
        this.edmundSprite.play('edmund-battle-idle');
      }
    } else {
      const edmundTex = this.textures.exists('edmund_battle_left') ? 'edmund_battle_left' : 'npc_edmund_ashworth';
      this.edmundSprite.setTexture(edmundTex);
      this.edmundSprite.setScale(this.edmundBaseScale * this.layoutScaleFactor);
    }
  }

  private playEdmundOneShot(animKey: 'edmund-battle-cast' | 'edmund-battle-hit'): void {
    if (!this.anims.exists(animKey)) return;
    // All 3 resized sheets share identical 448px opaque height
    this.edmundAnimScaleMult = 1;
    this.edmundSprite.setScale(this.edmundBaseScale * this.edmundAnimScaleMult * this.layoutScaleFactor);
    this.edmundSprite.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
    this.edmundSprite.play(animKey);
    this.edmundSprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      if (!this.scene.isActive('LlewEdmundBattleScene')) return;
      this.playEdmundIdle();
    });
  }

  private layoutActors(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const scaleFactor = Math.min(w / 1280, h / 720);
    this.layoutScaleFactor = scaleFactor;
    const groundY = h * 0.75;

    if (this.bg) {
      this.bg.setPosition(w * 0.5, h * 0.5).setDisplaySize(w, h);
    }
    if (this.bgVignette) {
      this.bgVignette.setPosition(w * 0.5, h * 0.5).setSize(w * 2, h * 2);
    }

    const leftPositions = [
      { x: w * 0.14, y: groundY + 4 * scaleFactor },
      { x: w * 0.25, y: groundY + 26 * scaleFactor },
      { x: w * 0.35, y: groundY + 42 * scaleFactor },
    ];
    this.brothers.forEach((bro, idx) => {
      const pos = leftPositions[idx];
      bro.home = { x: pos.x, y: pos.y };
      bro.sprite
        .setPosition(pos.x, pos.y)
        .setScale(bro.baseScale * bro.currentScaleMult * scaleFactor)
        .setDepth(20 + idx * 2);
      bro.shadow.setPosition(pos.x, pos.y - 3).setScale(1.05 * scaleFactor, 0.72 * scaleFactor).setDepth(10 + idx);
    });

    this.edmundHome = { x: w * 0.72, y: groundY + 10 * scaleFactor };
    this.edmundSprite
      .setPosition(this.edmundHome.x, this.edmundHome.y)
      .setScale(this.edmundBaseScale * this.edmundAnimScaleMult * scaleFactor)
      .setDepth(24);
    this.edmundShadow
      .setPosition(this.edmundHome.x, this.edmundHome.y - 3)
      .setScale(1.14 * scaleFactor, 0.76 * scaleFactor)
      .setDepth(12);

    this.updateActiveGlow();
  }

  private updateActiveGlow(): void {
    const active = this.getActiveBrother();
    if (active && active.hp > 0 && !this.resolving && !this.finished) {
      this.activeGlow.setPosition(active.home.x, active.home.y - 8).setVisible(true);
    } else {
      this.activeGlow.setVisible(false);
    }
  }

  private getActiveBrother(): BrotherUnit | null {
    if (this.turn === 'brent') return this.brothers[0];
    if (this.turn === 'path') return this.brothers[1];
    if (this.turn === 'sullivan') return this.brothers[2];
    return null;
  }

  private getCommandsForActiveBrother(): NonNullable<BattleSnapshot['customCommands']> {
    const bro = this.getActiveBrother();
    if (!bro || this.resolving || this.finished) return [];
    if (bro.id === 'pemberton') {
      return [
        { id: 'pem_thrust', title: '1. Twin Rapier Thrust', sub: 'Dual Rapiers • 0 WP', cls: 'cmd-strike' },
        {
          id: 'pem_flurry',
          title: '2. Cross-Parry Flurry',
          sub: 'Rapid Dual Rapiers • 8 WP',
          cls: 'cmd-lunge',
          disabled: bro.mp < 8,
        },
        {
          id: 'pem_triage',
          title: '3. Field Triage',
          sub: 'Non-Magical Heal (+28 HP) • 10 WP',
          cls: 'cmd-mend',
          disabled: bro.mp < 10,
        },
        { id: 'pem_guard', title: '4. Duelist Guard', sub: 'Brace & Halve Damage • 0 WP', cls: 'cmd-ward' },
      ];
    }
    if (bro.id === 'orion') {
      return [
        { id: 'ori_cleave', title: '1. Heavy War Axe Cleave', sub: 'War Axe • 0 WP', cls: 'cmd-strike' },
        {
          id: 'ori_hew',
          title: '2. Earthsplitter Hew',
          sub: 'Crushing War Axe • 9 WP',
          cls: 'cmd-lunge',
          disabled: bro.mp < 9,
        },
        {
          id: 'ori_stance',
          title: '3. Vanguard Brace',
          sub: 'Heavy Guard & Taunt • 8 WP',
          cls: 'cmd-ward',
          disabled: bro.mp < 8,
        },
        { id: 'ori_guard', title: '4. Guard', sub: 'Brace for Counter • 0 WP', cls: 'cmd-ward' },
      ];
    }
    return [
      { id: 'haw_slash', title: '1. Greatsword Slash', sub: 'Greatsword • 0 WP', cls: 'cmd-strike' },
      {
        id: 'haw_arc',
        title: '2. Crimson Arc',
        sub: 'Sweeping Greatsword • 8 WP',
        cls: 'cmd-lunge',
        disabled: bro.mp < 8,
      },
      {
        id: 'haw_rally',
        title: '3. Rallying Cry',
        sub: 'Non-Magical +14 SP & +12 WP All • 10 WP',
        cls: 'cmd-mend',
        disabled: bro.mp < 10,
      },
      { id: 'haw_guard', title: '4. Guard', sub: 'Brace for Impact • 0 WP', cls: 'cmd-ward' },
    ];
  }

  private emitSnapshot(): void {
    const [pem, ori, haw] = this.brothers;
    const turnLabel =
      this.turn === 'brent'
        ? "Pemberton's Turn"
        : this.turn === 'path'
          ? "Orion's Turn"
          : this.turn === 'sullivan'
            ? "Hawke's Turn"
            : this.turn === 'enemy'
              ? "Graham Greaves's Turn"
              : 'Resolving...';

    const snap: BattleSnapshot = {
      turn: this.turn,
      enemyName: 'Graham Greaves',
      enemySubtitle: 'Quiet Master of the Weave',
      enemyHp: this.edmundHp,
      enemyMaxHp: this.edmundMaxHp,
      enemyIntent: this.enemyIntent,
      enemyDrainedTurns: 0,
      wardTurns: 0,
      wardType: 'base',
      calmTurns: 0,
      echoVeilTurns: 0,
      logText: this.logText,
      damageText: this.damageText,
      stats: {
        level: pem.level,
        hp: pem.hp,
        maxHp: pem.maxHp,
        mp: pem.mp,
        maxMp: pem.maxMp,
        sp: pem.sp,
        maxSp: pem.maxSp,
        atk: 24,
        def: 12,
        xp: 0,
        nextXp: 100,
        coin: gameStore.stats.coin,
        monsterCoins: gameStore.stats.monsterCoins,
        potions: 0,
        revivalTonics: 0,
      },
      companion: {
        name: ori.name,
        level: ori.level,
        hp: ori.hp,
        maxHp: ori.maxHp,
        mp: ori.mp,
        maxMp: ori.maxMp,
        sp: ori.sp,
        maxSp: ori.maxSp,
        atk: 26,
        def: 15,
        healPower: 0,
        xp: 0,
        nextXp: 100,
      },
      sullivan: {
        name: haw.name,
        level: haw.level,
        hp: haw.hp,
        maxHp: haw.maxHp,
        mp: haw.mp,
        maxMp: haw.maxMp,
        sp: haw.sp,
        maxSp: haw.maxSp,
        atk: 22,
        def: 11,
        resonancePower: 0,
      },
      sullivanInBattle: true,
      sullivanVeiled: false,
      sullivanCanUnveil: false,
      hideSullivanUnveil: true,
      sullivanUsedMemoryDrain: false,
      activeMealBuff: null,
      activeAlchemyBuff: null,
      activeTarotPerk: null,
      learnedHunterWards: [],
      silverLungeRank: 0,
      recoveredSpellbooks: [],
      resolve: { brent: 0, path: 0, sullivan: 0 },
      customParty: {
        turnLabel,
        enemyHpDisplay: '???',
        hideUtilityButtons: true,
        slots: [
          { name: 'Pemberton', portraitSrc: 'assets/sprites/portrait_pemberton.png' },
          { name: 'Orion', portraitSrc: 'assets/sprites/portrait_orion.png' },
          { name: 'Hawke', portraitSrc: 'assets/sprites/portrait_hawke.png' },
        ],
      },
      customCommands: this.getCommandsForActiveBrother(),
    };
    this.updateActiveGlow();
    gameEvents.emit('battle:update', snap);
  }

  private handleCommand(cmd: string): void {
    if (this.resolving || this.finished) return;
    const bro = this.getActiveBrother();
    if (!bro || bro.hp <= 0) return;

    this.resolving = true;
    bro.guarding = false;
    this.turn = 'busy';

    // Handle guard / support commands
    if (cmd === 'pem_guard' || cmd === 'ori_guard' || cmd === 'ori_stance' || cmd === 'haw_guard' || cmd === 'defend') {
      if (cmd === 'ori_stance') bro.mp = Math.max(0, bro.mp - 8);
      bro.guarding = true;
      audioManager.playSfx('ward');
      this.logText =
        cmd === 'ori_stance'
          ? 'Orion plants his boots and hoists his heavy War Axe into Vanguard Brace!'
          : `${bro.name} tightens his guard and braces for Graham's counter.`;
      this.damageText = 'Guarding (-50% incoming damage)';
      this.emitSnapshot();
      this.time.delayedCall(780, () => this.advanceTurn(bro.id));
      return;
    }

    if (cmd === 'pem_triage') {
      bro.mp = Math.max(0, bro.mp - 10);
      audioManager.playSfx('heal');
      let target = bro;
      for (const b of this.brothers) {
        if (b.hp > 0 && b.hp / b.maxHp < target.hp / target.maxHp) {
          target = b;
        }
      }
      target.hp = Math.min(target.maxHp, target.hp + 28);
      this.logText = `Pemberton applies swift Field Triage—binding ${target.name}'s wounds with crisp linen wraps!`;
      this.damageText = `${target.name} recovered +28 HP (Non-Magical)`;
      this.emitSnapshot();
      this.time.delayedCall(880, () => this.advanceTurn(bro.id));
      return;
    }

    if (cmd === 'haw_rally') {
      bro.mp = Math.max(0, bro.mp - 10);
      audioManager.playSfx('heal');
      for (const b of this.brothers) {
        if (b.hp > 0) {
          b.mp = Math.min(b.maxMp, b.mp + 12);
          b.hp = Math.min(b.maxHp, b.hp + 10);
        }
      }
      this.logText =
        'Hawke raises his Greatsword in a thunderous Rallying Cry: "Hold the line, boys—keep your wind and stand fast!"';
      this.damageText = 'All standing brothers recovered +14 SP & +12 WP';
      this.emitSnapshot();
      this.time.delayedCall(920, () => this.advanceTurn(bro.id));
      return;
    }

    // Offensive weapon skill -> Graham calmly deflects/shrugs it off
    let mpCost = 0;
    let skillName = 'Strike';
    let sfx: 'pemberton_rapier' | 'greatsword' | 'rapier' = 'rapier';
    if (cmd === 'pem_thrust') {
      skillName = 'Twin Rapier Thrust';
      sfx = 'pemberton_rapier';
    } else if (cmd === 'pem_flurry') {
      mpCost = 8;
      skillName = 'Cross-Parry Flurry';
      sfx = 'pemberton_rapier';
    } else if (cmd === 'ori_cleave') {
      skillName = 'Heavy War Axe Cleave';
      sfx = 'greatsword';
    } else if (cmd === 'ori_hew') {
      mpCost = 9;
      skillName = 'Earthsplitter Hew';
      sfx = 'greatsword';
    } else if (cmd === 'haw_slash') {
      skillName = 'Greatsword Slash';
      sfx = 'greatsword';
    } else if (cmd === 'haw_arc') {
      mpCost = 8;
      skillName = 'Crimson Arc';
      sfx = 'greatsword';
    }
    bro.mp = Math.max(0, bro.mp - mpCost);

    const scratch = mpCost > 0 ? Phaser.Math.Between(1, 3) : 0;
    this.edmundHp = Math.max(950, this.edmundHp - scratch);

    this.logText = `${bro.name} lunges forward with ${skillName}!`;
    this.damageText = '';
    this.emitSnapshot();

    const lungeX = (this.scale.width || 1280) * 0.48;
    const lungeY = (bro.home.y + this.edmundHome.y) * 0.5;
    this.tweens.add({
      targets: bro.sprite,
      x: lungeX,
      y: lungeY,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => {
        audioManager.playSfx(sfx);
        if (this.anims.exists(bro.attackAnimKey)) {
          bro.currentScaleMult = bro.attackScaleMult;
          bro.sprite.setScale(bro.baseScale * bro.currentScaleMult * this.layoutScaleFactor);
          bro.sprite.setFlipX(true);
          bro.sprite.play(bro.attackAnimKey);
        }
        this.spawnEdmundDeflectShield();
        this.playEdmundOneShot('edmund-battle-hit');
        const lines = EDMUND_DEFLECT_LINES[bro.id];
        this.logText = lines[(this.round - 1) % lines.length];
        this.damageText =
          scratch > 0
            ? `Deflected effortlessly (${scratch} scratch damage — Graham is unfazed)`
            : 'Deflected effortlessly (0 damage — Graham barely moves)';
        this.emitSnapshot();

        this.time.delayedCall(520, () => {
          if (bro.sprite.anims.isPlaying) bro.sprite.anims.stop();
          bro.currentScaleMult = 1;
          const idleAnim =
        bro.id === 'pemberton'
          ? 'pemberton-battle-idle'
          : bro.id === 'orion'
            ? 'orion-idle'
            : bro.id === 'hawke'
              ? 'hawke-idle'
              : null;
          bro.sprite.setScale(bro.baseScale * this.layoutScaleFactor);
          bro.sprite.setFlipX(true);
          if (idleAnim && this.anims.exists(idleAnim)) {
            bro.sprite.play(idleAnim, true);
          } else {
            bro.sprite.setTexture(bro.idleKey);
          }
          this.tweens.add({
            targets: bro.sprite,
            x: bro.home.x,
            y: bro.home.y,
            duration: 260,
            ease: 'Sine.easeInOut',
            onComplete: () => {
              this.time.delayedCall(620, () => this.advanceTurn(bro.id));
            },
          });
        });
      },
    });
  }

  private spawnEdmundDeflectShield(): void {
    audioManager.playSfx('ward');
    const shield = this.add
      .image(this.edmundHome.x - 42, this.edmundHome.y - 82, 'veiled_rune_ring')
      .setTint(0xc8beff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.24, 0.56)
      .setAlpha(0.92)
      .setDepth(40);
    this.tweens.add({
      targets: shield,
      scaleX: 0.44,
      scaleY: 0.84,
      alpha: 0,
      duration: 460,
      ease: 'Cubic.easeOut',
      onComplete: () => shield.destroy(),
    });
  }

  private advanceTurn(justActed: 'pemberton' | 'orion' | 'hawke'): void {
    if (this.finished) return;
    const order: Array<'pemberton' | 'orion' | 'hawke'> = ['hawke', 'pemberton', 'orion'];
    const startIdx = order.indexOf(justActed) + 1;
    for (let i = startIdx; i < order.length; i++) {
      const next = this.brothers.find((b) => b.id === order[i]);
      if (next && next.hp > 0) {
        this.resolving = false;
        this.turn = next.slot;
        this.emitSnapshot();
        return;
      }
    }
    this.runEdmundTurn();
  }

  private runEdmundTurn(): void {
    this.resolving = true;
    this.turn = 'enemy';

    const isFinale = this.round >= 3;
    const waveName =
      this.round === 1
        ? 'Measured Dismissal'
        : this.round === 2
          ? 'Unruffled Rebuke'
          : 'Stillness of the Weave';

    this.logText = isFinale
      ? 'Graham Greaves exhales softly, raising one calm hand as a broad ring of silver-violet light sweeps effortlessly across the parlor: "Enough. Rest now, before you truly hurt yourselves."'
      : this.round === 1
        ? 'Graham Greaves raises a single unhurried hand—not a trace of anger on his face: "You swing at what you cannot see, boys. This is simply the way of those who do not understand the ancient powers flowing through the world."'
        : 'Graham adjusts his cuff calmly as another quiet pulse of arcane force rolls across the rug: "House Llew certainly does not lack for stubbornness. Still, steel will not carry you past this."';
    this.damageText = `Graham casts ${waveName}!`;
    this.emitSnapshot();

    this.playEdmundOneShot('edmund-battle-cast');
    audioManager.playSfx('ward');
    const wave = this.add
      .image(this.edmundHome.x - 20, this.edmundHome.y - 78, 'veiled_rune_ring')
      .setTint(0xb8a6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.35)
      .setAlpha(0.92)
      .setDepth(45);
    this.tweens.add({
      targets: wave,
      scale: isFinale ? 5.2 : 3.6,
      alpha: 0,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy(),
    });

    this.time.delayedCall(380, () => {
      audioManager.playSfx('enemy_hit');
      this.cameras.main.shake(isFinale ? 260 : 170, isFinale ? 0.008 : 0.005);

      const baseDmg = this.round === 1 ? 48 : this.round === 2 ? 56 : 999;
      for (const bro of this.brothers) {
        if (bro.hp <= 0) continue;
        const dmg = isFinale ? bro.hp : Math.round(baseDmg * (bro.guarding ? 0.5 : 1));
        bro.hp = Math.max(0, bro.hp - dmg);
        bro.guarding = false;
        bro.sprite.setTint(0xd8c6ff);
        this.tweens.add({
          targets: bro.sprite,
          x: bro.home.x - 18,
          duration: 110,
          yoyo: true,
          ease: 'Quad.easeOut',
          onComplete: () => {
            bro.sprite.clearTint();
            if (bro.hp <= 0) {
              const kneelKey = `${bro.id}_kneeling`;
              if (this.textures.exists(kneelKey)) {
                bro.currentScaleMult = 1;
                bro.sprite.off('animationcomplete');
                bro.sprite.anims.stop();
                bro.sprite
                  .setTexture(kneelKey)
                  .setScale(bro.baseScale * this.layoutScaleFactor)
                  .setFlipX(bro.kneelFlipX);
              }
            }
          },
        });
      }

      const anyStanding = this.brothers.some((b) => b.hp > 0);
      this.damageText = isFinale || !anyStanding
        ? 'The Llew brothers drop to their knees—fighting Graham Greaves proves futile.'
        : `${waveName} strikes the Llew brothers!`;
      this.emitSnapshot();

      if (isFinale || !anyStanding) {
        this.finished = true;
        // Pause 3 seconds while the defeated brothers kneel before leaving the battle screen
        this.time.delayedCall(3000, () => {
          document.getElementById('battle-hud')?.classList.add('hidden');
          this.cameras.main.fadeOut(520, 12, 10, 16);
          this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
            this.scene.start('LlewMansionScene', {
              roomId: 'drawing_room',
              returnPos: this.returnPos,
              sullivanPos: this.sullivanPos,
              sullivanFlipX: this.sullivanFlipX,
              postEdmundBattle: true,
            });
          });
        });
        return;
      }

      this.round += 1;
      this.enemyIntent =
        this.round === 2
          ? 'Unruffled — preparing a quiet arcane rebuke...'
          : 'Exhaling softly — ready to end the struggle cleanly...';

      this.time.delayedCall(1100, () => {
        const order: Array<'hawke' | 'pemberton' | 'orion'> = ['hawke', 'pemberton', 'orion'];
        const firstStanding = order.map((id) => this.brothers.find((b) => b.id === id)).find((b) => b && b.hp > 0);
        if (!firstStanding) return;
        this.resolving = false;
        this.turn = firstStanding.slot;
        this.emitSnapshot();
      });
    });
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    if (this.activeGlow?.visible) {
      this.activeGlow.setAlpha(0.42 + Math.sin(this.elapsed * 4.5) * 0.14);
    }
  }
}
