import Phaser from 'phaser';
import { ensureSceneAssets } from '../assetLoader';
import { audioManager } from '../audio';
import { SOUTHERN_COAST_QUEST_COORDS } from '../data';
import { gameEvents } from '../platform';
import { gameStore } from '../state';
import type { DialoguePayload } from '../types';

interface BrawlEnemy {
  id: number;
  isBoss: boolean;
  name: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  facing: -1 | 1;
  state: 'walk' | 'windup' | 'attack' | 'hurt' | 'knockdown' | 'dead' | 'boss_haymaker_windup' | 'boss_haymaker' | 'boss_charge_windup' | 'boss_charge' | 'boss_bottle_windup' | 'boss_bottle' | 'boss_recover';
  stateTimer: number;
  attackCooldown: number;
  hitApplied: boolean;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  stunStars?: Phaser.GameObjects.Text;
  tauntCooldown: number;
  bossSkillCooldown?: number;
  bossSkillIndex?: number;
  bossChargeDir?: -1 | 1;
  bossTelegraph?: Phaser.GameObjects.Graphics;
  bossEnraged?: boolean;
}

interface BrawlPickup {
  kind: 'coin' | 'ale';
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  x: number;
  y: number;
  value: number;
  age: number;
}

const ARENA_W = 2240;
const ARENA_H = 720;
const FLOOR_TOP = 415;
const FLOOR_BOTTOM = 658;
const ORION_MAX_HP = 260;

const ORION_CALLOUTS = [
  "Go, Pem! Get Hawke out the back—I've got these mugs!",
  "Come on then, sea-rats! Who wants a boot to the jaw?!",
  "My brothers are long gone—now it's just you and me!",
  "Call THAT a punch?! Hawke hits harder than that!",
  "No axe needed! Bare knuckles are plenty for you lot!",
  "Hey Garrick! Still think House Llew's soft?!",
];

const PIRATE_CALLOUTS = [
  "Get that blond bruiser!",
  "Don't let the other two slip out the back!",
  "Eat salt, pretty boy!",
  "Rush him, lads! He's unarmed!",
  "Captain Garrick wants his hide!",
  "Knock his headband clean off!",
];

const BOSS_CALLOUTS = [
  "GARRICK: I'll snap you in half, Llew whelp!",
  "GARRICK: Nobody ruins my drink at The Salted Anchor!",
  "GARRICK: Try dodging a real sea-captain's fist!",
  "GARRICK: Your brothers left you to sink, boy!",
];

export class TavernBrawlScene extends Phaser.Scene {
  private returnPos = { x: 4320, y: 12180 };
  private freePlay = false;

  private orion!: Phaser.GameObjects.Sprite;
  private orionShadow!: Phaser.GameObjects.Image;
  private orionHp = ORION_MAX_HP;
  private orionFacing: -1 | 1 = 1;
  private orionState: 'idle' | 'walk' | 'punch' | 'kick' | 'hurt' | 'down' = 'idle';
  private orionStateTimer = 0;
  private orionAttackHitDone = false;
  private orionInvulnTimer = 0;
  private orionCalloutCooldown = 2.8;

  private enemies: BrawlEnemy[] = [];
  private pickups: BrawlPickup[] = [];
  private nextEnemyId = 1;
  private wave = 0;
  private waveSpawnPending = false;
  private koCount = 0;
  private coinsCollected = 0;
  private paused = false;
  private ended = false;
  private elapsed = 0;
  private lastHitEnemy: BrawlEnemy | null = null;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;

  // HUD (HTML overlay for crisp beat-'em-up readability & mobile controls)
  private hudRoot: HTMLDivElement | null = null;
  private orionHpFill: HTMLDivElement | null = null;
  private orionHpText: HTMLDivElement | null = null;
  private waveLabelEl: HTMLDivElement | null = null;
  private scoreLabelEl: HTMLDivElement | null = null;
  private enemyBarWrap: HTMLDivElement | null = null;
  private enemyNameEl: HTMLDivElement | null = null;
  private enemyHpFill: HTMLDivElement | null = null;
  private modalRoot: HTMLDivElement | null = null;

  constructor() {
    super('TavernBrawlScene');
  }

  public init(data?: { returnPos?: { x: number; y: number }; freePlay?: boolean }): void {
    if (data?.returnPos) {
      this.returnPos = { x: data.returnPos.x, y: data.returnPos.y };
    }
    this.freePlay = Boolean(data?.freePlay);
    this.orionHp = ORION_MAX_HP;
    this.orionFacing = 1;
    this.orionState = 'idle';
    this.orionStateTimer = 0;
    this.orionAttackHitDone = false;
    this.orionInvulnTimer = 0;
    this.orionCalloutCooldown = 2.0;
    this.enemies = [];
    this.pickups = [];
    this.nextEnemyId = 1;
    this.wave = 0;
    this.waveSpawnPending = false;
    this.koCount = 0;
    this.coinsCollected = 0;
    this.paused = false;
    this.ended = false;
    this.elapsed = 0;
    this.lastHitEnemy = null;
  }
  public preload(): void {
    ensureSceneAssets(this, ['TavernBrawlScene'], 'Loading Tavern Brawl...');
  }


  public create(): void {
    gameStore.screen = 'playing';
    gameStore.activeSceneName = 'TavernBrawlScene';
    gameEvents.emit('screen:change', 'playing');
    gameEvents.emit('ui:tavern-brawl-active', true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gameEvents.emit('ui:tavern-brawl-active', false);
    });
    gameEvents.emit('ui:close-dialogue');
    audioManager.stopOceanAmbience?.();
    audioManager.playBgm('tavern_brawl');

    this.cameras.main.setBackgroundColor('#1b120c');
    this.cameras.main.setBounds(0, 0, ARENA_W, ARENA_H);
    this.cameras.main.fadeIn(260, 14, 10, 8);

    // Wide side-scrolling Salted Anchor tavern backdrop (tiled smoothly across ARENA_W)
    if (this.textures.exists('brawl_salted_anchor_bg')) {
      this.add
        .tileSprite(ARENA_W * 0.5, ARENA_H * 0.5, ARENA_W, ARENA_H, 'brawl_salted_anchor_bg')
        .setTileScale(0.703, 0.703)
        .setDepth(-100);
    } else {
      this.add.rectangle(ARENA_W * 0.5, ARENA_H * 0.5, ARENA_W, ARENA_H, 0x3b2618).setDepth(-100);
    }

    // Subtle floor lane depth shadows & warm lantern vignettes
    const floorShade = this.add.graphics().setDepth(-80);
    floorShade.fillStyle(0x0d0704, 0.24);
    floorShade.fillRect(0, FLOOR_TOP - 18, ARENA_W, 22);
    floorShade.fillStyle(0x0a0503, 0.28);
    floorShade.fillRect(0, FLOOR_BOTTOM + 8, ARENA_W, ARENA_H - FLOOR_BOTTOM);

    // Spawn Orion (unarmed brawler!)
    const startX = 460;
    const startY = 535;
    this.orionShadow = this.add
      .image(startX, startY - 4, 'ground_shadow')
      .setScale(1.15, 0.65)
      .setAlpha(0.45)
      .setDepth(startY - 2);

    const orionTex = this.textures.exists('brawl_orion_sheet') ? 'brawl_orion_sheet' : 'orion_unarmed';
    this.orion = this.add
      .sprite(startX, startY, orionTex, 0)
      .setOrigin(0.5, 0.92)
      .setScale(orionTex === 'brawl_orion_sheet' ? 0.96 : 0.42)
      .setDepth(startY);

    this.cameras.main.startFollow(this.orion, true, 0.14, 0.14);
    this.updateCameraZoom();
    this.scale.on('resize', this.updateCameraZoom, this);

    // Keyboard & mouse controls
    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
      this.keyK = kb.addKey(Phaser.Input.Keyboard.KeyCodes.K);
      this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
      this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
      this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    }

    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      if (this.paused || this.ended) return;
      if (ptr.rightButtonDown()) {
        this.triggerOrionAttack('kick');
      } else {
        this.triggerOrionAttack('punch');
      }
    });

    this.buildBrawlHud();

    // Opening callout & Wave 1!
    this.spawnFloatingCallout(
      this.orion.x,
      this.orion.y - 160,
      "ORION: Go, Pem! Get Hawke out the back—I'll hold 'em off!",
      '#fff4cc',
      '#2a1a0d'
    );
    this.startNextWave();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.updateCameraZoom, this);
      this.destroyBrawlHud();
    });
  }

  private updateCameraZoom(): void {
    const vw = this.scale.width || 1280;
    const vh = this.scale.height || 720;
    const zoom = Math.max(vw / 1280, vh / ARENA_H);
    this.cameras.main.setZoom(Phaser.Math.Clamp(zoom, 0.85, 1.45));
  }

  private buildBrawlHud(): void {
    this.destroyBrawlHud();
    const root = document.createElement('div');
    root.id = 'tavern-brawl-hud';
    root.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2100',
      'pointer-events:none',
      'font-family:MedievalSharp, Georgia, serif',
      'color:#fff5dc',
      'user-select:none',
    ].join(';');

    root.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:14px 18px;gap:14px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:12px;background:rgba(28,17,10,0.68);border:2px solid #b88a44;border-radius:12px;padding:8px 14px;box-shadow:0 6px 20px rgba(0,0,0,0.45);min-width:255px;">
          <img src="assets/sprites/portrait_orion.png" alt="Orion" style="width:52px;height:52px;border-radius:8px;border:2px solid #d4a652;object-fit:cover;background:#251810;" />
          <div style="flex:1;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:15px;font-weight:bold;color:#ffe6a3;">
              <span>ORION LLEW</span>
              <span id="brawl-orion-hp-text" style="font-size:13px;color:#f5d59c;">${ORION_MAX_HP} / ${ORION_MAX_HP}</span>
            </div>
            <div style="height:14px;background:#2a140c;border:1.5px solid #8a622a;border-radius:7px;overflow:hidden;margin-top:4px;">
              <div id="brawl-orion-hp-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#c93b2b,#f29d35,#58b847);transition:width 0.14s;"></div>
            </div>
            <div id="brawl-score-label" style="font-size:12px;color:#e7cfa0;margin-top:3px;">KOs: 0 • Coin Looted: 0</div>
          </div>
        </div>

        <div style="text-align:center;background:rgba(28,17,10,0.68);border:2px solid #b88a44;border-radius:12px;padding:8px 18px;box-shadow:0 6px 20px rgba(0,0,0,0.45);">
          <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#e0b86b;">The Salted Anchor • Tavern Brawl</div>
          <div id="brawl-wave-label" style="font-size:19px;font-weight:bold;color:#fff3d1;">WAVE 1 / 8</div>
        </div>

        <div id="brawl-enemy-bar-wrap" style="opacity:0;transition:opacity 0.2s;background:rgba(36,14,14,0.68);border:2px solid #b64a3a;border-radius:12px;padding:8px 14px;box-shadow:0 6px 20px rgba(0,0,0,0.45);min-width:235px;">
          <div id="brawl-enemy-name" style="font-size:14px;font-weight:bold;color:#ffd0b8;">Pirate Thug</div>
          <div style="height:13px;background:#260d0d;border:1.5px solid #8c342a;border-radius:7px;overflow:hidden;margin-top:4px;">
            <div id="brawl-enemy-hp-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#8c1d18,#e34a33);transition:width 0.12s;"></div>
          </div>
        </div>
      </div>

      <div style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;background:rgba(24,15,9,0.68);border:2px solid #9c7238;border-radius:12px;padding:7px 14px;box-shadow:0 6px 18px rgba(0,0,0,0.45);pointer-events:auto;">
        <span style="font-size:13px;color:#f5dfb4;white-space:nowrap;">WASD / Arrows: Move</span>
        <button id="brawl-btn-punch" type="button" style="min-height:36px;padding:5px 12px;border-radius:8px;border:1.5px solid #d4a44c;background:linear-gradient(180deg,#b86a24,#7c3e12);color:#fff7e4;font-family:inherit;font-size:13px;font-weight:bold;cursor:pointer;">👊 Punch (J / Z / Click)</button>
        <button id="brawl-btn-kick" type="button" style="min-height:36px;padding:5px 12px;border-radius:8px;border:1.5px solid #e0b862;background:linear-gradient(180deg,#8a3022,#591911);color:#fff7e4;font-family:inherit;font-size:13px;font-weight:bold;cursor:pointer;">🦵 Kick — Knockdown! (K / X / R-Click)</button>
      </div>
    `;

    document.body.appendChild(root);
    this.hudRoot = root;
    this.orionHpFill = root.querySelector('#brawl-orion-hp-fill');
    this.orionHpText = root.querySelector('#brawl-orion-hp-text');
    this.waveLabelEl = root.querySelector('#brawl-wave-label');
    this.scoreLabelEl = root.querySelector('#brawl-score-label');
    this.enemyBarWrap = root.querySelector('#brawl-enemy-bar-wrap');
    this.enemyNameEl = root.querySelector('#brawl-enemy-name');
    this.enemyHpFill = root.querySelector('#brawl-enemy-hp-fill');

    root.querySelector('#brawl-btn-punch')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.paused && !this.ended) this.triggerOrionAttack('punch');
    });
    root.querySelector('#brawl-btn-kick')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!this.paused && !this.ended) this.triggerOrionAttack('kick');
    });
  }

  private destroyBrawlHud(): void {
    if (this.hudRoot?.parentNode) this.hudRoot.parentNode.removeChild(this.hudRoot);
    if (this.modalRoot?.parentNode) this.modalRoot.parentNode.removeChild(this.modalRoot);
    this.hudRoot = null;
    this.modalRoot = null;
  }

  private updateHud(): void {
    const pct = Math.max(0, Math.min(100, (this.orionHp / ORION_MAX_HP) * 100));
    if (this.orionHpFill) this.orionHpFill.style.width = `${pct.toFixed(1)}%`;
    if (this.orionHpText) this.orionHpText.textContent = `${Math.max(0, Math.ceil(this.orionHp))} / ${ORION_MAX_HP}`;
    if (this.scoreLabelEl) {
      this.scoreLabelEl.textContent = `KOs: ${this.koCount} • Coin Looted: ${this.coinsCollected}`;
    }

    const activeBoss = this.enemies.find((e) => e.isBoss && e.state !== 'dead');
    const focus = activeBoss ?? (this.lastHitEnemy && this.lastHitEnemy.state !== 'dead' ? this.lastHitEnemy : null);
    if (this.enemyBarWrap && this.enemyNameEl && this.enemyHpFill) {
      if (focus) {
        this.enemyBarWrap.style.opacity = '1';
        this.enemyNameEl.textContent = focus.isBoss ? `☠ ${focus.name} (BOSS)` : focus.name;
        const epct = Math.max(0, Math.min(100, (focus.hp / focus.maxHp) * 100));
        this.enemyHpFill.style.width = `${epct.toFixed(1)}%`;
      } else {
        this.enemyBarWrap.style.opacity = '0';
      }
    }
  }

  private spawnFloatingCallout(x: number, y: number, text: string, color = '#fff3cc', bg = '#24140a'): void {
    const clampedX = Phaser.Math.Clamp(x, 180, ARENA_W - 180);
    const clampedY = Phaser.Math.Clamp(y, 110, FLOOR_TOP + 120);
    let bgCss = bg;
    if (bg.startsWith('#') && bg.length === 7) {
      const r = parseInt(bg.slice(1, 3), 16);
      const g = parseInt(bg.slice(3, 5), 16);
      const b = parseInt(bg.slice(5, 7), 16);
      bgCss = `rgba(${r}, ${g}, ${b}, 0.44)`;
    }
    const label = this.add
      .text(clampedX, clampedY, text, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color,
        backgroundColor: bgCss,
        padding: { x: 12, y: 6 },
        stroke: '#0d0603',
        strokeThickness: 4,
        align: 'center',
        wordWrap: { width: 420 },
      })
      .setOrigin(0.5)
      .setDepth(1400)
      .setScale(0.75)
      .setAlpha(0);

    this.tweens.add({
      targets: label,
      alpha: 1,
      scale: 1,
      y: clampedY - 14,
      duration: 210,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(2100, () => {
          if (!label.active) return;
          this.tweens.add({
            targets: label,
            alpha: 0,
            y: label.y - 26,
            duration: 420,
            onComplete: () => label.destroy(),
          });
        });
      },
    });
  }

  private startNextWave(): void {
    this.wave += 1;
    this.waveSpawnPending = false;
    if (this.wave === 1) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 1 / 8 • Rowdy Cutthroats';
      this.spawnEnemy(false, 'Saltport Cutthroat', this.orion.x + 460, 475, 62, 22, 122);
      this.spawnEnemy(false, 'Bilge Bruiser', this.orion.x + 600, 565, 66, 23, 118);
      this.spawnEnemy(false, 'Dockside Thug', Math.max(120, this.orion.x - 360), 520, 62, 22, 126);
    } else if (this.wave === 2) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 2 / 8 • Garrick\'s Deck-Hands';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Keep 'em coming! My brothers are already clear with the map!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Salty Brawler', Math.min(ARENA_W - 140, this.orion.x + 500), 465, 84, 23, 146);
      this.spawnEnemy(false, 'Barnacle Scrapper', Math.min(ARENA_W - 140, this.orion.x + 620), 600, 88, 24, 142);
      this.spawnEnemy(false, 'Keelhaul Tough', Math.max(140, this.orion.x - 420), 515, 84, 23, 148);
    } else if (this.wave === 3) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 3 / 8 • Salted Anchor Sea-Dogs';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Hah! Is that all the sea-dogs Garrick's got?! Step right up!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Rum-Swigging Raider', Math.min(ARENA_W - 140, this.orion.x + 480), 455, 92, 24, 152);
      this.spawnEnemy(false, 'Harbor Ruffian', Math.min(ARENA_W - 140, this.orion.x + 620), 575, 96, 25, 148);
      this.spawnEnemy(false, 'Pier-Side Knuckler', Math.max(140, this.orion.x - 400), 485, 92, 24, 154);
      this.spawnEnemy(false, 'Tide-Breaker Brute', Math.max(140, this.orion.x - 520), 605, 98, 27, 144);
    } else if (this.wave === 4) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 4 / 8 • Brinehook\'s Boarding Crew';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Four deep and I'm barely warmed up! Send out your captain!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Quarterdeck Bruiser', Math.min(ARENA_W - 140, this.orion.x + 500), 460, 102, 27, 154);
      this.spawnEnemy(false, 'Iron-Hook Deckhand', Math.min(ARENA_W - 140, this.orion.x + 640), 595, 104, 27, 150);
      this.spawnEnemy(false, 'Corsair Enforcer', Math.max(140, this.orion.x - 420), 475, 102, 27, 156);
      this.spawnEnemy(false, 'Black-Sash Swab', Math.max(140, this.orion.x - 540), 610, 100, 26, 152);
    } else if (this.wave === 5) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 5 / 8 • Galley Table-Breakers';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Hope the tavern keeper's got spare chairs—these guys fly far!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Broadside Slugger', Math.min(ARENA_W - 140, this.orion.x + 520), 455, 110, 28, 156);
      this.spawnEnemy(false, 'Bilge-Rat Pugilist', Math.min(ARENA_W - 140, this.orion.x + 650), 590, 108, 27, 154);
      this.spawnEnemy(false, 'Anchor-Chain Brawler', Math.max(140, this.orion.x - 440), 470, 112, 28, 152);
      this.spawnEnemy(false, 'Capstan Crusher', Math.max(140, this.orion.x - 560), 605, 114, 30, 148);
    } else if (this.wave === 6) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 6 / 8 • Crimson-Tide Veterans';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Still standing! Who else wants a taste of Llew knuckles?!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Scarred Sea-Wolf', Math.min(ARENA_W - 140, this.orion.x + 480), 445, 116, 30, 158);
      this.spawnEnemy(false, 'Riptide Marauder', Math.min(ARENA_W - 140, this.orion.x + 620), 545, 118, 30, 155);
      this.spawnEnemy(false, 'Storm-Deck Heavy', Math.min(ARENA_W - 140, this.orion.x + 560), 625, 120, 31, 150);
      this.spawnEnemy(false, 'Gale-Force Grappler', Math.max(140, this.orion.x - 430), 485, 114, 28, 158);
      this.spawnEnemy(false, 'Deadlight Striker', Math.max(140, this.orion.x - 550), 595, 116, 30, 156);
    } else if (this.wave === 7) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'WAVE 7 / 8 • Garrick\'s Inner Guard';
      this.spawnFloatingCallout(
        this.orion.x,
        this.orion.y - 165,
        "ORION: Now we're talking! Bring on the big man right after!",
        '#ffeaa8',
        '#2b190c'
      );
      this.spawnEnemy(false, 'Vanguard Cutlass', Math.min(ARENA_W - 140, this.orion.x + 500), 450, 126, 31, 160);
      this.spawnEnemy(false, 'Iron-Knuckle Mate', Math.min(ARENA_W - 140, this.orion.x + 640), 560, 128, 31, 156);
      this.spawnEnemy(false, 'Brinehook Champion', Math.max(140, this.orion.x - 420), 470, 130, 32, 156);
      this.spawnEnemy(false, 'Black-Flag Enforcer', Math.max(140, this.orion.x - 560), 590, 126, 31, 158);
      this.spawnEnemy(false, 'Tide-King Bruiser', Phaser.Math.Clamp(this.orion.x + 360, 180, ARENA_W - 180), 625, 132, 32, 152);
    } else if (this.wave === 8) {
      if (this.waveLabelEl) this.waveLabelEl.textContent = 'FINAL WAVE • CAPTAIN BRINEHOOK GARRICK!';
      this.cameras.main.shake(220, 0.005);
      audioManager.playHarborVoice('pirate_garrick_brawl');
      const bossX = this.orion.x < ARENA_W * 0.5 ? this.orion.x + 540 : this.orion.x - 540;
      const boss = this.spawnEnemy(true, 'Captain Brinehook Garrick', Phaser.Math.Clamp(bossX, 220, ARENA_W - 220), 530, 360, 35, 146);
      this.spawnFloatingCallout(
        boss.sprite.x,
        boss.sprite.y - 185,
        "GARRICK: Enough! I'll flatten this Llew whelp myself!",
        '#ffd4c2',
        '#3d100c'
      );
      this.spawnEnemy(false, 'Garrick\'s First Mate', Phaser.Math.Clamp(bossX + 130, 160, ARENA_W - 160), 455, 68, 25, 124);
      this.spawnEnemy(false, 'Garrick\'s Bosun', Phaser.Math.Clamp(bossX - 130, 160, ARENA_W - 160), 615, 68, 25, 124);
    } else {
      this.handleVictory();
    }
    this.updateHud();
  }

  private spawnEnemy(
    isBoss: boolean,
    name: string,
    x: number,
    y: number,
    maxHp: number,
    atk: number,
    speed: number
  ): BrawlEnemy {
    const tex = isBoss
      ? this.textures.exists('brawl_pirate_boss_sheet')
        ? 'brawl_pirate_boss_sheet'
        : 'npc_pirate_garrick'
      : this.textures.exists('brawl_pirate_thug_sheet')
        ? 'brawl_pirate_thug_sheet'
        : 'npc_pirate_ned_sheet';

    const shadow = this.add
      .image(x, y - 4, 'ground_shadow')
      .setScale(isBoss ? 1.45 : 1.05, isBoss ? 0.78 : 0.6)
      .setAlpha(0.45)
      .setDepth(y - 2);

    const sprite = this.add
      .sprite(x, y, tex, 0)
      .setOrigin(0.5, 0.92)
      .setScale(isBoss ? 1.12 : 0.92)
      .setDepth(y);

    const barW = isBoss ? 92 : 66;
    const hpBarBg = this.add
      .rectangle(x, y - (isBoss ? 190 : 155), barW, 8, 0x1a0b08, 0.85)
      .setStrokeStyle(1, 0xd4a45c, 0.8)
      .setDepth(1200);
    const hpBarFill = this.add
      .rectangle(x - barW * 0.5 + 1, y - (isBoss ? 190 : 155), barW - 2, 6, isBoss ? 0xe03d2b : 0xd96636, 1)
      .setOrigin(0, 0.5)
      .setDepth(1201);

    const enemy: BrawlEnemy = {
      id: this.nextEnemyId++,
      isBoss,
      name,
      sprite,
      shadow,
      hp: maxHp,
      maxHp,
      atk,
      speed,
      facing: x > this.orion.x ? -1 : 1,
      state: 'walk',
      stateTimer: 0,
      attackCooldown: Phaser.Math.FloatBetween(0.95, 1.75),
      hitApplied: false,
      hpBarBg,
      hpBarFill,
      tauntCooldown: Phaser.Math.FloatBetween(3.8, 7.8),
      bossSkillCooldown: isBoss ? 1.5 : undefined,
      bossSkillIndex: isBoss ? 0 : undefined,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private triggerOrionAttack(kind: 'punch' | 'kick'): void {
    if (this.orionState === 'punch' || this.orionState === 'kick' || this.orionState === 'down') return;
    this.orionState = kind;
    this.orionStateTimer = kind === 'punch' ? 0.28 : 0.42;
    this.orionAttackHitDone = false;
    audioManager.playSfx('click');

    const animKey = kind === 'punch' ? 'brawl-orion-punch' : 'brawl-orion-kick';
    if (this.anims.exists(animKey)) {
      this.orion.play(animKey, true);
    }
  }

  private applyOrionHitCheck(kind: 'punch' | 'kick'): void {
    const reachX = kind === 'kick' ? 160 : 134;
    const reachY = 66;
    const dmg = kind === 'kick' ? 38 : 28;
    let landedAny = false;
    let hitSurvivingPirate = false;

    for (const e of this.enemies) {
      if (e.state === 'dead' || e.state === 'knockdown') continue;
      const dx = e.sprite.x - this.orion.x;
      const dy = Math.abs(e.sprite.y - this.orion.y);
      const inFront = this.orionFacing > 0 ? dx > -28 && dx < reachX : dx < 28 && dx > -reachX;
      if (!inFront || dy > reachY) continue;

      landedAny = true;
      e.hp = Math.max(0, e.hp - dmg);
      this.lastHitEnemy = e;

      // Impact flash & damage number
      this.spawnHitBurst(e.sprite.x, e.sprite.y - 95, kind === 'kick' ? 0xffc864 : 0xfff0c2, kind === 'kick' ? `${dmg}! KNOCKDOWN!` : `${dmg}`);
      e.sprite.setTint(0xff9988);
      this.time.delayedCall(120, () => {
        if (e.sprite.active) e.sprite.clearTint();
      });

      const knockDir = this.orionFacing;
      if (e.hp <= 0) {
        this.defeatEnemy(e, knockDir);
      } else if (kind === 'kick') {
        hitSurvivingPirate = true;
        if (e.bossTelegraph) {
          e.bossTelegraph.destroy();
          e.bossTelegraph = undefined;
        }
        e.state = 'knockdown';
        e.stateTimer = e.isBoss ? 1.0 : 1.2;
        e.sprite.x = Phaser.Math.Clamp(e.sprite.x + knockDir * (e.isBoss ? 68 : 108), 80, ARENA_W - 80);
        const kdAnim = e.isBoss ? 'brawl-boss-knockdown' : 'brawl-thug-knockdown';
        if (this.anims.exists(kdAnim)) e.sprite.play(kdAnim, true);
        if (!e.stunStars) {
          e.stunStars = this.add
            .text(e.sprite.x, e.sprite.y - 115, '★ STUNNED ★', {
              fontFamily: 'MedievalSharp, Georgia, serif',
              fontSize: '14px',
              fontStyle: 'bold',
              color: '#ffe27a',
              stroke: '#1a0c04',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(1300);
        }
      } else if (e.state !== 'boss_charge' && e.state !== 'boss_haymaker') {
        hitSurvivingPirate = true;
        if (e.bossTelegraph) {
          e.bossTelegraph.destroy();
          e.bossTelegraph = undefined;
        }
        e.state = 'hurt';
        e.stateTimer = e.isBoss ? 0.24 : 0.36;
        e.sprite.x = Phaser.Math.Clamp(e.sprite.x + knockDir * (e.isBoss ? 20 : 34), 80, ARENA_W - 80);
      } else {
        hitSurvivingPirate = true;
      }
    }

    if (landedAny) {
      audioManager.playBrawlImpact(kind);
      if (hitSurvivingPirate) {
        audioManager.playHarborVoice('brawl_pirate_oof');
      }
      this.cameras.main.shake(kind === 'kick' ? 140 : 75, kind === 'kick' ? 0.0055 : 0.0028);
      this.updateHud();
    }
  }

  private defeatEnemy(e: BrawlEnemy, knockDir: -1 | 1): void {
    e.state = 'dead';
    this.koCount += 1;
    audioManager.playHarborVoice('brawl_pirate_groan');
    e.hpBarBg.destroy();
    e.hpBarFill.destroy();
    if (e.bossTelegraph) {
      e.bossTelegraph.destroy();
      e.bossTelegraph = undefined;
    }
    if (e.stunStars) {
      e.stunStars.destroy();
      e.stunStars = undefined;
    }

    const kdAnim = e.isBoss ? 'brawl-boss-knockdown' : 'brawl-thug-knockdown';
    if (this.anims.exists(kdAnim)) e.sprite.play(kdAnim, true);

    // Chance to drop frothy ale healing or coin pickup
    if (!e.isBoss) {
      const roll = Math.random();
      if (roll < 0.26) {
        this.spawnPickup('ale', e.sprite.x, e.sprite.y, 32);
      } else if (roll < 0.86) {
        this.spawnPickup('coin', e.sprite.x, e.sprite.y, Phaser.Math.Between(25, 45));
      }
    }

    this.tweens.add({
      targets: e.sprite,
      x: Phaser.Math.Clamp(e.sprite.x + knockDir * 95, 70, ARENA_W - 70),
      alpha: 0,
      duration: 620,
      ease: 'Quad.easeOut',
      onComplete: () => {
        e.sprite.destroy();
        e.shadow.destroy();
      },
    });
    this.tweens.add({ targets: e.shadow, alpha: 0, duration: 480 });
  }

  private spawnPickup(kind: 'coin' | 'ale', x: number, y: number, value: number): void {
    const tex = kind === 'ale' ? 'props_brawl_ale' : 'props_brawl_coin';
    if (!this.textures.exists(tex)) return;
    const shadow = this.add.image(x, y - 2, 'ground_shadow').setScale(0.55, 0.32).setAlpha(0.4).setDepth(y - 2);
    const sprite = this.add.image(x, y - 48, tex).setOrigin(0.5, 0.85).setScale(0.56).setDepth(y);
    this.tweens.add({
      targets: sprite,
      y,
      duration: 360,
      ease: 'Bounce.easeOut',
    });
    this.pickups.push({ kind, sprite, shadow, x, y, value, age: 0 });
  }

  private spawnHitBurst(x: number, y: number, tint: number, text: string): void {
    const ring = this.add.circle(x, y, 16, tint, 0.45).setStrokeStyle(3, 0xffffff, 0.9).setDepth(1350);
    this.tweens.add({
      targets: ring,
      scale: 2.3,
      alpha: 0,
      duration: 240,
      onComplete: () => ring.destroy(),
    });
    const dmgTxt = this.add
      .text(x, y - 12, text, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff6d1',
        stroke: '#2b0d06',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(1360);
    this.tweens.add({
      targets: dmgTxt,
      y: y - 54,
      alpha: 0,
      duration: 540,
      ease: 'Quad.easeOut',
      onComplete: () => dmgTxt.destroy(),
    });
  }

  public update(_time: number, delta: number): void {
    if (this.paused || this.ended) return;
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    if (this.orionInvulnTimer > 0) {
      this.orionInvulnTimer = Math.max(0, this.orionInvulnTimer - dt);
      this.orion.setAlpha(Math.sin(this.elapsed * 32) > 0 ? 1 : 0.45);
    } else {
      this.orion.setAlpha(1);
    }

    // Periodic Orion taunts covering his brothers' escape
    this.orionCalloutCooldown -= dt;
    if (this.orionCalloutCooldown <= 0 && this.enemies.some((e) => e.state !== 'dead')) {
      this.orionCalloutCooldown = Phaser.Math.FloatBetween(6.5, 10.5);
      const line = ORION_CALLOUTS[Math.floor(Math.random() * ORION_CALLOUTS.length)];
      this.spawnFloatingCallout(this.orion.x, this.orion.y - 165, `ORION: ${line}`, '#fff4cc', '#2a1a0d');
    }

    // 1. Orion input & state
    if (
      Phaser.Input.Keyboard.JustDown(this.keyJ) ||
      Phaser.Input.Keyboard.JustDown(this.keyZ) ||
      Phaser.Input.Keyboard.JustDown(this.keySpace)
    ) {
      this.triggerOrionAttack('punch');
    } else if (Phaser.Input.Keyboard.JustDown(this.keyK) || Phaser.Input.Keyboard.JustDown(this.keyX)) {
      this.triggerOrionAttack('kick');
    }

    if (this.orionState === 'punch' || this.orionState === 'kick' || this.orionState === 'hurt') {
      this.orionStateTimer -= dt;
      if ((this.orionState === 'punch' || this.orionState === 'kick') && !this.orionAttackHitDone && this.orionStateTimer < 0.19) {
        this.orionAttackHitDone = true;
        this.applyOrionHitCheck(this.orionState);
      }
      if (this.orionStateTimer <= 0) {
        this.orionState = 'idle';
      }
    } else {
      let vx = 0;
      let vy = 0;
      if (this.cursors?.left.isDown || this.keyA?.isDown) vx -= 1;
      if (this.cursors?.right.isDown || this.keyD?.isDown) vx += 1;
      if (this.cursors?.up.isDown || this.keyW?.isDown) vy -= 1;
      if (this.cursors?.down.isDown || this.keyS?.isDown) vy += 1;
      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        vx /= len;
        vy /= len;
        this.orion.x = Phaser.Math.Clamp(this.orion.x + vx * 295 * dt, 90, ARENA_W - 90);
        this.orion.y = Phaser.Math.Clamp(this.orion.y + vy * 195 * dt, FLOOR_TOP, FLOOR_BOTTOM);
        if (vx < 0) this.orionFacing = -1;
        else if (vx > 0) this.orionFacing = 1;
        this.orionState = 'walk';
        if (this.anims.exists('brawl-orion-walk') && (!this.orion.anims.isPlaying || this.orion.anims.currentAnim?.key !== 'brawl-orion-walk')) {
          this.orion.play('brawl-orion-walk', true);
        }
      } else {
        this.orionState = 'idle';
        if (this.orion.anims.isPlaying) this.orion.anims.stop();
        this.orion.setFrame(0);
      }
    }

    this.orion.setFlipX(this.orionFacing < 0);
    this.orion.setDepth(this.orion.y);
    this.orionShadow.setPosition(this.orion.x, this.orion.y - 4).setDepth(this.orion.y - 2);

    // 2. Pickups (coin & ale)
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      if (Math.hypot(this.orion.x - p.x, this.orion.y - p.y) < 62) {
        if (p.kind === 'ale') {
          this.orionHp = Math.min(ORION_MAX_HP, this.orionHp + p.value);
          audioManager.playSfx('heal');
          this.spawnHitBurst(this.orion.x, this.orion.y - 110, 0x76e076, `+${p.value} HP (Ale!)`);
        } else {
          this.coinsCollected += p.value;
          if (!this.freePlay) {
            gameStore.stats.coin += p.value;
          }
          audioManager.playSfx('click');
          this.spawnHitBurst(this.orion.x, this.orion.y - 110, 0xffe074, `+${p.value} Coin`);
        }
        p.sprite.destroy();
        p.shadow.destroy();
        this.pickups.splice(i, 1);
        this.updateHud();
      }
    }

    // 3. Enemies AI
    let livingCount = 0;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      livingCount += 1;

      // Occasional pirate / boss taunts
      e.tauntCooldown -= dt;
      if (e.tauntCooldown <= 0 && e.state === 'walk') {
        e.tauntCooldown = Phaser.Math.FloatBetween(6.0, 11.5);
        const pool = e.isBoss ? BOSS_CALLOUTS : PIRATE_CALLOUTS;
        const msg = pool[Math.floor(Math.random() * pool.length)];
        this.spawnFloatingCallout(
          e.sprite.x,
          e.sprite.y - (e.isBoss ? 195 : 162),
          e.isBoss ? msg : `${e.name.toUpperCase()}: ${msg}`,
          e.isBoss ? '#ffd4c2' : '#ffe2cc',
          e.isBoss ? '#3d100c' : '#2e1410'
        );
      }

      if (e.state === 'knockdown' || e.state === 'hurt' || e.state === 'boss_recover') {
        e.stateTimer -= dt;
        if (e.stunStars) {
          e.stunStars.setPosition(e.sprite.x, e.sprite.y - 118 + Math.sin(this.elapsed * 9) * 5);
        }
        if (e.stateTimer <= 0) {
          e.state = 'walk';
          e.sprite.clearTint();
          e.sprite.anims.stop();
          const standTex = e.isBoss
            ? this.textures.exists('brawl_pirate_boss_sheet')
              ? 'brawl_pirate_boss_sheet'
              : 'npc_pirate_garrick'
            : this.textures.exists('brawl_pirate_thug_sheet')
              ? 'brawl_pirate_thug_sheet'
              : 'npc_pirate_ned_sheet';
          if (this.textures.exists(standTex)) e.sprite.setTexture(standTex, 0);
          if (e.stunStars) {
            e.stunStars.destroy();
            e.stunStars = undefined;
          }
        }
      } else if (e.state === 'boss_haymaker_windup') {
        e.stateTimer -= dt;
        e.sprite.setTint(Math.sin(this.elapsed * 30) > 0 ? 0xffc864 : 0xff7755);
        if (e.stateTimer <= 0) {
          e.sprite.clearTint();
          if (e.bossTelegraph) {
            e.bossTelegraph.destroy();
            e.bossTelegraph = undefined;
          }
          e.state = 'boss_haymaker';
          e.stateTimer = 0.36;
          e.hitApplied = false;
          if (this.anims.exists('brawl-boss-punch')) e.sprite.play('brawl-boss-punch', true);
          audioManager.playSfx('ward');
        }
      } else if (e.state === 'boss_haymaker') {
        e.stateTimer -= dt;
        if (!e.hitApplied && e.stateTimer < 0.22) {
          e.hitApplied = true;
          const slamX = e.sprite.x + e.facing * 95;
          const slamY = e.sprite.y;
          this.cameras.main.shake(170, 0.006);
          const ring = this.add.circle(slamX, slamY - 40, 26, 0xffaa44, 0.42).setStrokeStyle(4, 0xffe49a, 0.95).setDepth(1340);
          this.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 300, onComplete: () => ring.destroy() });
          const dx = this.orion.x - e.sprite.x;
          const inFront = e.facing > 0 ? dx > -15 && dx < 175 : dx < 15 && dx > -175;
          if (inFront && Math.abs(this.orion.y - e.sprite.y) < 62 && this.orionInvulnTimer <= 0) {
            this.damageOrion(44, e.facing);
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'boss_recover';
          e.stateTimer = 0.35;
          e.bossSkillCooldown = Phaser.Math.FloatBetween(1.8, 2.6);
          e.attackCooldown = 0.75;
        }
      } else if (e.state === 'boss_charge_windup') {
        e.stateTimer -= dt;
        e.sprite.setTint(Math.sin(this.elapsed * 28) > 0 ? 0xffb86c : 0xff6b4a);
        if (e.stateTimer <= 0) {
          e.sprite.clearTint();
          if (e.bossTelegraph) {
            e.bossTelegraph.destroy();
            e.bossTelegraph = undefined;
          }
          e.state = 'boss_charge';
          e.stateTimer = 0.52;
          e.hitApplied = false;
          if (this.anims.exists('brawl-boss-walk')) e.sprite.play('brawl-boss-walk', true);
          audioManager.playSfx('ward');
        }
      } else if (e.state === 'boss_charge') {
        e.stateTimer -= dt;
        const dir = e.bossChargeDir ?? e.facing;
        e.sprite.x = Phaser.Math.Clamp(e.sprite.x + dir * 520 * dt, 90, ARENA_W - 90);
        if (!e.hitApplied && Math.abs(e.sprite.x - this.orion.x) < 92 && Math.abs(e.sprite.y - this.orion.y) < 46 && this.orionInvulnTimer <= 0) {
          e.hitApplied = true;
          this.damageOrion(38, dir);
        }
        if (e.stateTimer <= 0) {
          e.state = 'boss_recover';
          e.stateTimer = 0.35;
          e.bossSkillCooldown = Phaser.Math.FloatBetween(1.8, 2.6);
          e.attackCooldown = 0.75;
        }
      } else if (e.state === 'boss_bottle_windup') {
        e.stateTimer -= dt;
        e.sprite.setTint(0xffdfa8);
        if (e.stateTimer <= 0) {
          e.sprite.clearTint();
          e.state = 'boss_bottle';
          e.stateTimer = 0.35;
          if (this.anims.exists('brawl-boss-punch')) e.sprite.play('brawl-boss-punch', true);
          this.launchBossBottleToss(e);
        }
      } else if (e.state === 'boss_bottle') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'boss_recover';
          e.stateTimer = 0.35;
          e.bossSkillCooldown = Phaser.Math.FloatBetween(1.8, 2.6);
          e.attackCooldown = 0.75;
        }
      } else if (e.state === 'windup') {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) {
          e.state = 'attack';
          e.stateTimer = 0.34;
          e.hitApplied = false;
          const atkAnim = e.isBoss ? 'brawl-boss-punch' : 'brawl-thug-punch';
          if (this.anims.exists(atkAnim)) e.sprite.play(atkAnim, true);
        }
      } else if (e.state === 'attack') {
        e.stateTimer -= dt;
        if (!e.hitApplied && e.stateTimer < 0.2) {
          e.hitApplied = true;
          const distX = Math.abs(e.sprite.x - this.orion.x);
          const distY = Math.abs(e.sprite.y - this.orion.y);
          if (distX < (e.isBoss ? 124 : 98) && distY < 48 && this.orionInvulnTimer <= 0) {
            this.damageOrion(e.atk, e.sprite.x < this.orion.x ? 1 : -1);
          }
        }
        if (e.stateTimer <= 0) {
          e.state = 'walk';
          e.attackCooldown = e.isBoss ? Phaser.Math.FloatBetween(0.80, 1.25) : Phaser.Math.FloatBetween(0.85, 1.35);
        }
      } else {
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        const dx = this.orion.x - e.sprite.x;
        const dy = this.orion.y - e.sprite.y;
        e.facing = dx >= 0 ? 1 : -1;

        // Phase 2 Enrage at 50% HP: Garrick speeds up & summons 2 deckhands
        if (e.isBoss && !e.bossEnraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
          e.bossEnraged = true;
          e.speed = Math.round(e.speed * 1.18);
          e.atk += 6;
          e.bossSkillCooldown = Math.min(e.bossSkillCooldown ?? 0.8, 0.8);
          this.cameras.main.shake(180, 0.005);
          this.spawnFloatingCallout(e.sprite.x, e.sprite.y - 196, 'GARRICK: ALL HANDS! SWARM THIS WHELP!!', '#ffd4c2', '#3d100c');
          this.spawnEnemy(false, 'Garrick\'s Enforcer', Math.max(140, this.orion.x - 460), 475, 76, 26, 134);
          this.spawnEnemy(false, 'Salted Deck-Bruiser', Math.min(ARENA_W - 140, this.orion.x + 480), 600, 76, 26, 134);
        }

        // Pirate Boss signature brawl skills (clearly telegraphed, fun to sidestep & punish!)
        if (e.isBoss && typeof e.bossSkillCooldown === 'number') {
          e.bossSkillCooldown = Math.max(0, e.bossSkillCooldown - dt);
          if (e.bossSkillCooldown <= 0 && Math.abs(dx) < 520) {
            const skillIdx = (e.bossSkillIndex ?? 0) % 3;
            e.bossSkillIndex = skillIdx + 1;
            if (skillIdx === 0 && Math.abs(dx) < 220 && Math.abs(dy) < 70) {
              // Skill 1: Anchor-Fist Haymaker
              e.state = 'boss_haymaker_windup';
              e.stateTimer = 0.55;
              this.spawnFloatingCallout(e.sprite.x, e.sprite.y - 196, 'GARRICK: ANCHOR-FIST HAYMAKER!!', '#ffe6a8', '#52140c');
              const tg = this.add.graphics().setDepth(350);
              tg.fillStyle(0xff5533, 0.28);
              tg.lineStyle(3, 0xffd27a, 0.92);
              const boxX = e.facing > 0 ? e.sprite.x : e.sprite.x - 170;
              tg.fillRoundedRect(boxX, e.sprite.y - 44, 170, 88, 12);
              tg.strokeRoundedRect(boxX, e.sprite.y - 44, 170, 88, 12);
              e.bossTelegraph = tg;
              continue;
            } else if (skillIdx === 1 && Math.abs(dy) < 85) {
              // Skill 2: Brinehook Shoulder Charge
              e.state = 'boss_charge_windup';
              e.stateTimer = 0.52;
              e.bossChargeDir = e.facing;
              this.spawnFloatingCallout(e.sprite.x, e.sprite.y - 196, 'GARRICK: OUTTA THE WAY, LANDLUBBER!!', '#ffe6a8', '#52140c');
              const tg = this.add.graphics().setDepth(350);
              tg.fillStyle(0xff6b35, 0.24);
              tg.lineStyle(2.5, 0xffd982, 0.9);
              const laneX = e.facing > 0 ? e.sprite.x : e.sprite.x - 280;
              tg.fillRoundedRect(laneX, e.sprite.y - 32, 280, 64, 10);
              tg.strokeRoundedRect(laneX, e.sprite.y - 32, 280, 64, 10);
              e.bossTelegraph = tg;
              continue;
            } else {
              // Skill 3: Rum-Bottle Toss
              e.state = 'boss_bottle_windup';
              e.stateTimer = 0.42;
              this.spawnFloatingCallout(e.sprite.x, e.sprite.y - 196, 'GARRICK: CATCH THIS, PRETTY BOY!!', '#ffe6a8', '#52140c');
              continue;
            }
          }
        }

        const targetDistX = e.isBoss ? 105 : 88;
        if (Math.abs(dx) <= targetDistX && Math.abs(dy) <= 32 && e.attackCooldown <= 0) {
          e.state = 'windup';
          e.stateTimer = e.isBoss ? 0.40 : 0.32;
          e.sprite.setTint(0xffdfa8);
          this.time.delayedCall(220, () => {
            if (e.sprite.active) e.sprite.clearTint();
          });
        } else {
          const flankSign = e.isBoss ? (dx > 0 ? -1 : 1) : e.id % 2 === 0 ? 1 : -1;
          const desiredX = Phaser.Math.Clamp(this.orion.x + flankSign * (targetDistX - 12), 80, ARENA_W - 80);
          const mx = desiredX - e.sprite.x;
          const my = dy;
          const mlen = Math.max(1, Math.hypot(mx, my));
          e.sprite.x = Phaser.Math.Clamp(e.sprite.x + (mx / mlen) * e.speed * dt, 80, ARENA_W - 80);
          e.sprite.y = Phaser.Math.Clamp(e.sprite.y + (my / mlen) * (e.speed * 0.72) * dt, FLOOR_TOP, FLOOR_BOTTOM);
          const walkAnim = e.isBoss ? 'brawl-boss-walk' : 'brawl-thug-walk';
          if (this.anims.exists(walkAnim) && (!e.sprite.anims.isPlaying || e.sprite.anims.currentAnim?.key !== walkAnim)) {
            e.sprite.play(walkAnim, true);
          }
        }
      }

      e.sprite.setFlipX(e.facing < 0);
      e.sprite.setDepth(e.sprite.y);
      e.shadow.setPosition(e.sprite.x, e.sprite.y - 4).setDepth(e.sprite.y - 2);
      const barY = e.sprite.y - (e.isBoss ? 190 : 155);
      const barW = e.isBoss ? 92 : 66;
      e.hpBarBg.setPosition(e.sprite.x, barY);
      e.hpBarFill.setPosition(e.sprite.x - barW * 0.5 + 1, barY);
      e.hpBarFill.width = Math.max(0, (barW - 2) * (e.hp / e.maxHp));
    }

    // Check wave completion
    if (livingCount === 0 && !this.waveSpawnPending && !this.ended) {
      this.waveSpawnPending = true;
      this.time.delayedCall(900, () => {
        if (!this.ended && this.scene.isActive()) this.startNextWave();
      });
    }
  }

  private launchBossBottleToss(boss: BrawlEnemy): void {
    const startX = boss.sprite.x + boss.facing * 26;
    const startY = boss.sprite.y - 115;
    const targetX = Phaser.Math.Clamp(this.orion.x, 110, ARENA_W - 110);
    const targetY = Phaser.Math.Clamp(this.orion.y, FLOOR_TOP + 12, FLOOR_BOTTOM - 12);

    const targetRing = this.add.circle(targetX, targetY, 44, 0xff5a36, 0.24).setStrokeStyle(3, 0xffd77a, 0.92).setDepth(355);
    const bottleTex = this.textures.exists('props_brawl_ale') ? 'props_brawl_ale' : 'props_brawl_coin';
    const bottle = this.textures.exists(bottleTex)
      ? this.add.image(startX, startY, bottleTex).setScale(0.62).setTint(0xffb478).setDepth(1350)
      : this.add.circle(startX, startY, 14, 0xd86b28, 1).setStrokeStyle(2, 0xfff0c2, 1).setDepth(1350);

    const progress = { t: 0 };
    this.tweens.add({
      targets: progress,
      t: 1,
      duration: 640,
      ease: 'Linear',
      onUpdate: () => {
        if (!bottle.active) return;
        const t = progress.t;
        const arcY = -Math.sin(t * Math.PI) * 140;
        bottle.setPosition(Phaser.Math.Linear(startX, targetX, t), Phaser.Math.Linear(startY, targetY, t) + arcY);
        bottle.setAngle(t * 540);
      },
      onComplete: () => {
        bottle.destroy();
        targetRing.destroy();
        if (this.ended || !this.scene.isActive()) return;
        audioManager.playSfx('ward');
        this.spawnHitBurst(targetX, targetY - 24, 0xff9d4c, 'CRASH!');
        if (Math.hypot(this.orion.x - targetX, this.orion.y - targetY) < 58 && this.orionInvulnTimer <= 0) {
          this.damageOrion(24, targetX < this.orion.x ? 1 : -1);
        }
      },
    });
  }

  private damageOrion(amount: number, knockDir: -1 | 1): void {
    this.orionHp = Math.max(0, this.orionHp - amount);
    this.orionInvulnTimer = 0.55;
    this.orionState = 'hurt';
    this.orionStateTimer = 0.22;
    this.orion.x = Phaser.Math.Clamp(this.orion.x + knockDir * 32, 90, ARENA_W - 90);
    audioManager.playBrawlImpact('punch');
    audioManager.playHarborVoice('brawl_orion_hurt');
    this.cameras.main.shake(120, 0.0045);
    this.spawnHitBurst(this.orion.x, this.orion.y - 105, 0xff6b5b, `-${amount}`);
    if (this.anims.exists('brawl-orion-hurt')) {
      this.orion.play('brawl-orion-hurt', true);
    }
    this.updateHud();

    if (this.orionHp <= 0) {
      this.handleDefeat();
    }
  }

  private handleVictory(): void {
    this.ended = true;
    audioManager.playSfx('victory');
    if (this.freePlay) {
      this.showEndOverlay({
        title: 'TAVERN BRAWL VICTORY!',
        subtitle: 'Captain Brinehook Garrick & His Crew Routed!',
        body:
          'With a thunderous final boot-kick, Orion sends Captain Brinehook Garrick crashing straight through a stack of empty ale kegs!\n\n' +
          `✦ Free Mode Summary: ${this.koCount} KOs • ${this.coinsCollected} Tavern Coins Collected (Free Play — no story or coin changes).`,
        primaryLabel: '👊 Brawl Again',
        onPrimary: () => {
          this.destroyBrawlHud();
          this.scene.restart({ returnPos: this.returnPos, freePlay: true });
        },
        secondaryLabel: 'Return to Mini-Games',
        onSecondary: () => {
          this.destroyBrawlHud();
          audioManager.playBgm('none');
          this.scene.start('TitleScene');
          gameEvents.emit('ui:open-minigame-gallery');
        },
      });
      return;
    }
    gameStore.seenStoryBeats.add('llew_story_saltport_brawl_won');
    gameStore.seenStoryBeats.delete('llew_story_saltport_brawl_active_lock');
    gameStore.seenStoryBeats.add('llew_story_dispatch_recovered');

    // Reward Orion with a great prize!
    gameStore.stats.coin += 450;
    gameStore.stats.potions += 3;
    gameStore.stats.revivalTonics += 2;
    let prizeNote = '+450 Coin • +3 Cordials • +2 Revival Tonics';
    const prizeWeaponId = 'sea_iron_boarding_axe';
    if (!gameStore.ownedEquipment.has(prizeWeaponId)) {
      gameStore.ownedEquipment.add(prizeWeaponId);
      prizeNote += ' • ⚔ Sea-Iron Boarding Axe (Orion Upgrade!)';
    } else {
      gameStore.stats.coin += 250;
      prizeNote += ' • +250 Bonus Coin';
    }
    gameStore.emitHudUpdate();
    void gameStore.saveNow();

    this.showEndOverlay({
      title: 'TAVERN BRAWL VICTORY!',
      subtitle: 'Captain Brinehook Garrick & His Crew Routed!',
      body:
        'With a thunderous final boot-kick, Orion sends Captain Brinehook Garrick crashing straight through a stack of empty ale kegs! The remaining cutthroats scramble out the shutters and flee Saltport Harbor in a panic.\n\n' +
        'With the tavern cleared and Hawke already away with the stolen map, Orion heads just north of Saltport Harbor to regroup with Pemberton and Hawke!\n\n' +
        `✦ Orion's Champion Prize: ${prizeNote}\n✦ Saltport Harbor is free of pirates!`,
      primaryLabel: 'Regroup North of Saltport Harbor',
      onPrimary: () => {
        this.destroyBrawlHud();
        this.scene.start('SouthernCoastScene', {
          spawnPos: { ...SOUTHERN_COAST_QUEST_COORDS.harborNorthRegroup },
          facing: 'up',
          postBrawlRegroup: 'won',
        });
      },
    });
  }

  private handleDefeat(): void {
    this.ended = true;
    this.orionState = 'down';
    audioManager.playSfx('ward');

    this.showEndOverlay({
      title: 'ORION HIT THE FLOORBOARDS!',
      subtitle: 'Too many sea-dogs piled on at once!',
      body:
        'A stray rum barrel rolls under Orion\'s boot just as Garrick\'s crew dogpiles him across the tavern floor. Want to jump right back up for another round, or slip out to regroup with Pemberton and Hawke? (Hawke already has the stolen map—you can return to The Salted Anchor anytime for a rematch!)',
      primaryLabel: '👊 Retry Tavern Brawl',
      onPrimary: () => {
        this.destroyBrawlHud();
        this.scene.restart({ returnPos: this.returnPos, freePlay: this.freePlay });
      },
      secondaryLabel: this.freePlay ? 'Return to Mini-Games' : 'Give Up & Regroup with Brothers',
      onSecondary: () => {
        this.destroyBrawlHud();
        if (this.freePlay) {
          audioManager.playBgm('none');
          this.scene.start('TitleScene');
          gameEvents.emit('ui:open-minigame-gallery');
          return;
        }
        gameStore.seenStoryBeats.add('llew_story_saltport_brawl_active_lock');
        gameStore.seenStoryBeats.add('llew_story_dispatch_recovered');
        gameStore.emitHudUpdate();
        void gameStore.saveNow();
        this.scene.start('SouthernCoastScene', {
          spawnPos: { ...SOUTHERN_COAST_QUEST_COORDS.harborNorthRegroup },
          facing: 'up',
          brawlTossedOut: true,
          postBrawlRegroup: 'lost',
        });
      },
    });
  }

  private showEndOverlay(opts: {
    title: string;
    subtitle: string;
    body: string;
    primaryLabel: string;
    onPrimary: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
  }): void {
    if (this.modalRoot?.parentNode) this.modalRoot.parentNode.removeChild(this.modalRoot);
    const modal = document.createElement('div');
    modal.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2500',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'background:rgba(12,7,4,0.78)',
      'backdrop-filter:blur(3px)',
      'padding:18px',
      'font-family:MedievalSharp, Georgia, serif',
    ].join(';');

    const card = document.createElement('div');
    card.style.cssText = [
      'width:min(560px, 94vw)',
      'background:linear-gradient(180deg,#f4e4c2 0%,#e2ca98 100%)',
      'border:3px solid #6e441e',
      'border-radius:14px',
      'box-shadow:0 20px 54px rgba(0,0,0,0.7)',
      'color:#2a190c',
      'padding:22px 26px',
      'text-align:center',
    ].join(';');

    const bodyHtml = opts.body.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>');
    card.innerHTML = `
      <div style="font-size:25px;font-weight:bold;color:#3d1b0a;">${opts.title}</div>
      <div style="font-size:14px;color:#7a441a;margin-bottom:12px;font-weight:bold;">${opts.subtitle}</div>
      <div style="font-size:15px;line-height:1.45;text-align:left;background:rgba(255,250,238,0.55);border:1px solid #b58c56;border-radius:10px;padding:12px 14px;margin-bottom:16px;">${bodyHtml}</div>
      <div id="brawl-modal-btns" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;"></div>
    `;

    const btnHost = card.querySelector('#brawl-modal-btns')!;
    const pBtn = document.createElement('button');
    pBtn.type = 'button';
    pBtn.textContent = opts.primaryLabel;
    pBtn.style.cssText =
      'min-height:44px;padding:10px 20px;border-radius:10px;border:2px solid #5a2f0e;background:linear-gradient(180deg,#c9842b,#8a4d12);color:#fff9ec;font-family:inherit;font-size:16px;font-weight:bold;cursor:pointer;';
    pBtn.addEventListener('click', opts.onPrimary);
    btnHost.appendChild(pBtn);

    if (opts.secondaryLabel && opts.onSecondary) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.textContent = opts.secondaryLabel;
      sBtn.style.cssText =
        'min-height:44px;padding:10px 18px;border-radius:10px;border:2px solid #6b4724;background:#d6be90;color:#2f1c0e;font-family:inherit;font-size:15px;font-weight:bold;cursor:pointer;';
      sBtn.addEventListener('click', opts.onSecondary);
      btnHost.appendChild(sBtn);
    }

    modal.appendChild(card);
    document.body.appendChild(modal);
    this.modalRoot = modal;
  }
}

export type _UnusedBrawlDialogueRef = DialoguePayload;
