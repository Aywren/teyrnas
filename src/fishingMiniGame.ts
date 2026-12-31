import { audioManager } from './audio';
import { gameEvents } from './platform';
import { gameStore } from './state';

export type FishingEnvironment = 'pond' | 'river' | 'ocean';
export type FishingCatchKind = 'common' | 'rare' | 'trophy' | 'treasure';
export type FishingSizeClass = 'small' | 'medium' | 'large' | 'trophy';
export type FishingSilhouetteShape = 'standard' | 'koi' | 'eel' | 'whisker' | 'crowned';

export interface FishingRodDef {
  id: 'willow' | 'oakwood' | 'silverfin' | 'stormcast' | 'stormcast_champion';
  tier: number;
  name: string;
  shortBonus: string;
  rareOddsBonus: number; // e.g., 0, 0.25, 0.55, 0.95, 1.15
  treasureOddsBonus: number; // extra chance to spawn glinting sunken treasure
  attractBonus: number; // multiplier for lure jig attraction radius
  tensionForgiveness: number; // reduces tension climb speed
  biteWindowSec: number; // reaction window when fish bites
  rodColor: string;
  bobberTopColor: string;
  lureGlowColor: string;
}

export const FISHING_RODS: Record<FishingRodDef['id'], FishingRodDef> = {
  willow: {
    id: 'willow',
    tier: 0,
    name: 'Willow Switch Rod',
    shortBonus: 'Base Rare & Treasure Odds',
    rareOddsBonus: 0,
    treasureOddsBonus: 0,
    attractBonus: 1.0,
    tensionForgiveness: 1.0,
    biteWindowSec: 1.35,
    rodColor: '#7a5230',
    bobberTopColor: '#c94534',
    lureGlowColor: 'rgba(195, 240, 255, 0.55)',
  },
  oakwood: {
    id: 'oakwood',
    tier: 1,
    name: 'Oakwood Rod',
    shortBonus: '+25% Rare Fish & Treasure Odds',
    rareOddsBonus: 0.25,
    treasureOddsBonus: 0.12,
    attractBonus: 1.18,
    tensionForgiveness: 1.12,
    biteWindowSec: 1.48,
    rodColor: '#9c6626',
    bobberTopColor: '#e28b2c',
    lureGlowColor: 'rgba(255, 224, 138, 0.65)',
  },
  silverfin: {
    id: 'silverfin',
    tier: 2,
    name: 'Silverfin Rod',
    shortBonus: '+55% Rare Fish & Treasure Odds',
    rareOddsBonus: 0.55,
    treasureOddsBonus: 0.24,
    attractBonus: 1.34,
    tensionForgiveness: 1.24,
    biteWindowSec: 1.6,
    rodColor: '#5c9eb5',
    bobberTopColor: '#66d8e8',
    lureGlowColor: 'rgba(130, 245, 255, 0.78)',
  },
  stormcast: {
    id: 'stormcast',
    tier: 3,
    name: 'Stormcast Rod',
    shortBonus: '+95% Rare Fish & Treasure Odds',
    rareOddsBonus: 0.95,
    treasureOddsBonus: 0.38,
    attractBonus: 1.5,
    tensionForgiveness: 1.36,
    biteWindowSec: 1.72,
    rodColor: '#c49328',
    bobberTopColor: '#ffd866',
    lureGlowColor: 'rgba(255, 232, 128, 0.9)',
  },
  stormcast_champion: {
    id: 'stormcast_champion',
    tier: 4,
    name: 'Stormcast Rod ★ Champion',
    shortBonus: '+115% Rare Fish & Treasure Odds',
    rareOddsBonus: 1.15,
    treasureOddsBonus: 0.48,
    attractBonus: 1.62,
    tensionForgiveness: 1.45,
    biteWindowSec: 1.82,
    rodColor: '#e0aa2c',
    bobberTopColor: '#fff099',
    lureGlowColor: 'rgba(255, 244, 158, 0.95)',
  },
};

export function getEquippedFishingRod(): FishingRodDef {
  const beats = gameStore.seenStoryBeats;
  if (beats.has('coast_derby_grand')) return FISHING_RODS.stormcast_champion;
  if (beats.has('coast_derby_gold')) return FISHING_RODS.stormcast;
  if (beats.has('coast_derby_silver')) return FISHING_RODS.silverfin;
  if (beats.has('coast_derby_bronze')) return FISHING_RODS.oakwood;
  return FISHING_RODS.willow;
}

export interface FishingCatchResult {
  caughtKind: FishingCatchKind;
  sizeClass: FishingSizeClass;
  silhouetteShape: FishingSilhouetteShape;
  rod: FishingRodDef;
}

export interface UnderwaterFishingOptions {
  spotName: string;
  environment: FishingEnvironment;
  isRareSpot?: boolean;
  onCaught: (result: FishingCatchResult) => void;
  onCancel?: () => void;
}

interface SwimmingFish {
  id: number;
  kind: FishingCatchKind;
  sizeClass: FishingSizeClass;
  silhouetteShape: FishingSilhouetteShape;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  speed: number;
  dir: 1 | -1;
  scale: number;
  tailPhase: number;
  interest: number; // 0..1
  scaredTimer: number;
  fightStrength: number;
  isTreasure: boolean;
}

interface WaterRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
}

const MODAL_ID = 'underwater-fishing-modal';
const CANVAS_W = 960;
const CANVAS_H = 540;
const SURFACE_Y = 128;
const BED_Y = CANVAS_H - 36;
const LURE_X = CANVAS_W * 0.5;

const bgImageCache: Partial<Record<'freshwater' | 'ocean', HTMLImageElement>> = {};

function loadCrossSectionImage(kind: 'freshwater' | 'ocean'): HTMLImageElement {
  const cached = bgImageCache[kind];
  if (cached) return cached;
  const img = new Image();
  img.src =
    kind === 'ocean'
      ? 'assets/backgrounds/fishing_cross_section_ocean.jpg'
      : 'assets/backgrounds/fishing_cross_section_freshwater.jpg';
  bgImageCache[kind] = img;
  return img;
}

export function isUnderwaterFishingOpen(): boolean {
  return Boolean(document.getElementById(MODAL_ID));
}

export function openUnderwaterFishingMiniGame(options: UnderwaterFishingOptions): void {
  if (gameStore.mounted) {
    gameEvents.emit('ui:show-toast', '🐎 Dismount your horse [H] before casting a fishing line!');
    options.onCancel?.();
    return;
  }
  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  audioManager.unlock();
  audioManager.playSfx('click');
  gameEvents.emit('ui:dialogue-state', true);

  const rod = getEquippedFishingRod();
  const isOcean = options.environment === 'ocean';
  const bgImg = loadCrossSectionImage(isOcean ? 'ocean' : 'freshwater');

  let phase: 'ready' | 'casting' | 'bite' | 'reeling' | 'escaped' = 'ready';
  let lureY = SURFACE_Y - 26;
  let targetLureY = SURFACE_Y + 115;
  let lureVelY = 0;
  let jigCooldown = 0;
  let jigPulse = 0;

  let bitingFish: SwimmingFish | null = null;
  let biteTimer = 0;

  // Reeling fight state
  let reelProgress = 26; // 0..100
  let lineTension = 18; // 0..100
  let fishThrashing = false;
  let thrashTimer = 0.9;
  let hookedOffsetX = 0;
  let escapeMessage = '';

  let keyUp = false;
  let keyDown = false;
  let holdingReel = false;
  let draggingWater = false;
  let elapsed = 0;
  let lastTs = performance.now();
  let rafId = 0;
  let closed = false;

  const ripples: WaterRipple[] = [];
  const bubbles: Bubble[] = [];
  for (let i = 0; i < 16; i++) {
    bubbles.push({
      x: 40 + Math.random() * (CANVAS_W - 80),
      y: SURFACE_Y + 25 + Math.random() * (BED_Y - SURFACE_Y - 30),
      r: 1.8 + Math.random() * 3.4,
      vy: 14 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2,
    });
  }

  let nextFishId = 1;
  const fishes: SwimmingFish[] = [];

  const spawnFish = (forcedKind?: FishingCatchKind, initialSpread = false): SwimmingFish => {
    const rareChance = Math.min(
      0.62,
      (options.isRareSpot ? 0.34 : isOcean ? 0.24 : 0.18) * (1 + rod.rareOddsBonus)
    );
    const trophyChance = Math.min(
      0.34,
      (isOcean ? 0.14 : options.isRareSpot ? 0.11 : 0.06) * (1 + rod.rareOddsBonus)
    );
    const treasureChance = Math.min(
      0.28,
      (isOcean ? 0.11 : 0.09) + rod.treasureOddsBonus * 0.22
    );

    let kind: FishingCatchKind = forcedKind ?? 'common';
    if (!forcedKind) {
      const r = Math.random();
      if (r < treasureChance && !fishes.some((f) => f.isTreasure)) {
        kind = 'treasure';
      } else if (r < treasureChance + trophyChance) {
        kind = 'trophy';
      } else if (r < treasureChance + trophyChance + rareChance) {
        kind = 'rare';
      } else {
        kind = 'common';
      }
    }

    const isTreasure = kind === 'treasure';
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const x = initialSpread
      ? 70 + Math.random() * (CANVAS_W - 140)
      : dir === 1
        ? -45 - Math.random() * 60
        : CANVAS_W + 45 + Math.random() * 60;

    let baseY = SURFACE_Y + 55 + Math.random() * 110;
    let scale = 0.85 + Math.random() * 0.28;
    let speed = 34 + Math.random() * 28;
    let sizeClass: FishingSizeClass = Math.random() < 0.5 ? 'small' : 'medium';
    let fightStrength = 0.85;

    if (isTreasure) {
      baseY = BED_Y - 12 - Math.random() * 24;
      scale = 1.05;
      speed = 9 + Math.random() * 7; // gentle seabed drift
      sizeClass = 'medium';
      fightStrength = 1.05;
    } else if (kind === 'trophy') {
      baseY = SURFACE_Y + 175 + Math.random() * (BED_Y - SURFACE_Y - 205);
      scale = 1.48 + Math.random() * 0.28;
      speed = isOcean ? 46 + Math.random() * 26 : 38 + Math.random() * 20;
      sizeClass = 'trophy';
      fightStrength = isOcean ? 1.38 : 1.24;
    } else if (kind === 'rare') {
      baseY = SURFACE_Y + 110 + Math.random() * (BED_Y - SURFACE_Y - 155);
      scale = 1.15 + Math.random() * 0.22;
      speed = 50 + Math.random() * 28;
      sizeClass = 'large';
      fightStrength = 1.12;
    }

    let silhouetteShape: FishingSilhouetteShape = 'standard';
    if (!isTreasure && options.environment === 'pond') {
      if (kind === 'trophy') {
        const trophyShapes: FishingSilhouetteShape[] = ['crowned', 'crowned', 'whisker', 'koi'];
        silhouetteShape = trophyShapes[Math.floor(Math.random() * trophyShapes.length)];
      } else if (kind === 'rare') {
        const rareShapes: FishingSilhouetteShape[] = ['koi', 'eel', 'whisker', 'standard'];
        silhouetteShape = rareShapes[Math.floor(Math.random() * rareShapes.length)];
      }
    }

    return {
      id: nextFishId++,
      kind,
      sizeClass,
      silhouetteShape,
      x,
      y: baseY,
      baseY,
      vx: dir * speed,
      speed,
      dir,
      scale,
      tailPhase: Math.random() * Math.PI * 2,
      interest: 0,
      scaredTimer: 0,
      fightStrength,
      isTreasure,
    };
  };

  const resetSchool = () => {
    fishes.length = 0;
    const count = isOcean ? 8 : 7;
    // Always guarantee at least 1 rare/trophy fish visible if rod tier >= 1 or rare spot
    if (rod.tier >= 1 || options.isRareSpot) {
      fishes.push(spawnFish(rod.tier >= 2 && Math.random() < 0.55 ? 'trophy' : 'rare', true));
    }
    // Guarantee a glinting seabed treasure silhouette when rod tier >= 1 (or 45% base)
    if (rod.tier >= 1 || Math.random() < 0.45) {
      fishes.push(spawnFish('treasure', true));
    }
    while (fishes.length < count) {
      fishes.push(spawnFish(undefined, true));
    }
  };
  resetSchool();

  // Build Storybook Parchment Modal
  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2650;',
    'background:rgba(12,9,6,0.84);',
    'display:flex;align-items:center;justify-content:center;padding:10px;',
    'user-select:none;-webkit-user-select:none;',
  ].join('');

  const frame = document.createElement('div');
  frame.style.cssText = [
    'width:min(1040px,96vw);max-height:96dvh;overflow-y:auto;',
    'background:linear-gradient(170deg,#f9f0d8 0%,#ebd8b0 100%);',
    'border:3px solid #5c3b1e;border-radius:16px;',
    'box-shadow:0 18px 46px rgba(10,6,2,0.62),inset 0 1px 0 rgba(255,252,240,0.85);',
    'padding:16px 20px 18px;color:#2c1a0e;font-family:Spectral,Georgia,serif;',
  ].join('');
  overlay.appendChild(frame);

  const envBadge =
    options.environment === 'ocean'
      ? '🌊 Coastal Ocean'
      : options.isRareSpot
        ? '✦ Rare River Eddy'
        : options.environment === 'river'
          ? '🏞️ Riverbank'
          : '🪷 Woodland Pond';

  const rodBadgeBg =
    rod.tier >= 3
      ? 'linear-gradient(90deg,#5b3f10,#8c6116)'
      : rod.tier === 2
        ? 'linear-gradient(90deg,#1f4e61,#2e748c)'
        : rod.tier === 1
          ? 'linear-gradient(90deg,#6b421a,#8c5824)'
          : 'linear-gradient(90deg,#4a3623,#634a31)';

  frame.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span style="font-family:MedievalSharp,Georgia,serif;font-size:22px;font-weight:bold;color:#2c1a0e;">
          ${envBadge} — ${options.spotName}
        </span>
      </div>
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="background:${rodBadgeBg};color:#fff7e0;border:1.5px solid #e6c67c;border-radius:999px;padding:5px 13px;font-size:13px;font-weight:bold;letter-spacing:0.02em;box-shadow:0 2px 6px rgba(0,0,0,0.22);">
          🎣 ${rod.name} • ${rod.shortBonus}
        </div>
        <button id="ufish-close-btn" type="button" style="background:#5c3b1e;color:#f9f0d8;border:1.5px solid #3a2310;border-radius:8px;padding:6px 13px;font-family:Spectral,Georgia,serif;font-size:14px;font-weight:bold;cursor:pointer;min-height:38px;">
          Pack Up ✕
        </button>
      </div>
    </div>

    <div style="position:relative;border:3px solid #4d331a;border-radius:12px;overflow:hidden;background:#1a3d4f;box-shadow:inset 0 0 18px rgba(0,0,0,0.45);">
      <canvas id="ufish-canvas" width="${CANVAS_W}" height="${CANVAS_H}" style="display:block;width:100%;height:auto;touch-action:none;cursor:crosshair;"></canvas>
    </div>

    <div id="ufish-status-bar" style="margin-top:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">
      <div id="ufish-hint" style="font-size:14.5px;color:#3d2715;font-weight:600;flex:1;min-width:240px;">
        Press <b>SPACE</b> or click <b>Cast Line</b> to cast your hook into the water!
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <button id="ufish-up-btn" type="button" style="background:#e8d3a6;color:#2c1a0e;border:2px solid #6b4724;border-radius:8px;padding:8px 14px;font-family:Spectral,Georgia,serif;font-weight:bold;font-size:14px;cursor:pointer;min-height:44px;">
          ▲ Raise
        </button>
        <button id="ufish-down-btn" type="button" style="background:#e8d3a6;color:#2c1a0e;border:2px solid #6b4724;border-radius:8px;padding:8px 14px;font-family:Spectral,Georgia,serif;font-weight:bold;font-size:14px;cursor:pointer;min-height:44px;">
          ▼ Sink
        </button>
        <button id="ufish-action-btn" type="button" style="background:linear-gradient(180deg,#2d6e7e,#1c4d5b);color:#fff8e6;border:2px solid #12333d;border-radius:8px;padding:8px 20px;font-family:MedievalSharp,Georgia,serif;font-size:16px;font-weight:bold;cursor:pointer;min-width:168px;min-height:44px;box-shadow:0 3px 8px rgba(0,0,0,0.22);">
          🎣 Cast Line
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const canvas = overlay.querySelector<HTMLCanvasElement>('#ufish-canvas')!;
  const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d')!;

  // Pre-render the backdrop + depth tint once to an offscreen 960x540 canvas to avoid per-frame JPEG rescaling & gradient allocation
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = CANVAS_W;
  bgCanvas.height = CANVAS_H;
  let bgCanvasHasImg = false;
  const renderBgCache = (withImg: boolean) => {
    const bctx = bgCanvas.getContext('2d', { alpha: false });
    if (!bctx) return;
    if (withImg && bgImg.complete && bgImg.naturalWidth > 0) {
      bctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H);
      bgCanvasHasImg = true;
    } else {
      const skyGrad = bctx.createLinearGradient(0, 0, 0, SURFACE_Y);
      skyGrad.addColorStop(0, '#dff0f2');
      skyGrad.addColorStop(1, '#f7ebd2');
      bctx.fillStyle = skyGrad;
      bctx.fillRect(0, 0, CANVAS_W, SURFACE_Y);

      const waterGrad = bctx.createLinearGradient(0, SURFACE_Y, 0, CANVAS_H);
      waterGrad.addColorStop(0, isOcean ? '#2f9cb8' : '#3a9b8e');
      waterGrad.addColorStop(1, isOcean ? '#0f2d52' : '#183f44');
      bctx.fillStyle = waterGrad;
      bctx.fillRect(0, SURFACE_Y, CANVAS_W, CANVAS_H - SURFACE_Y);
    }
    const depthShade = bctx.createLinearGradient(0, SURFACE_Y, 0, CANVAS_H);
    depthShade.addColorStop(0, 'rgba(18, 66, 82, 0.08)');
    depthShade.addColorStop(1, 'rgba(8, 22, 36, 0.34)');
    bctx.fillStyle = depthShade;
    bctx.fillRect(0, SURFACE_Y, CANVAS_W, CANVAS_H - SURFACE_Y);
  };
  renderBgCache(bgImg.complete && bgImg.naturalWidth > 0);

  // Pre-render rare & trophy fish aura sprites once instead of allocating radial gradients every frame
  const makeAuraSprite = (innerColor: string) => {
    const c = document.createElement('canvas');
    c.width = 68;
    c.height = 36;
    const actx = c.getContext('2d');
    if (actx) {
      actx.save();
      actx.translate(34, 18);
      actx.scale(1, 18 / 34);
      const grad = actx.createRadialGradient(0, 0, 4, 0, 0, 34);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      actx.fillStyle = grad;
      actx.beginPath();
      actx.arc(0, 0, 34, 0, Math.PI * 2);
      actx.fill();
      actx.restore();
    }
    return c;
  };
  const rareAuraSprite = makeAuraSprite('rgba(128, 240, 255, 0.24)');
  const trophyAuraSprite = makeAuraSprite('rgba(255, 214, 102, 0.28)');
  const hintEl = overlay.querySelector<HTMLDivElement>('#ufish-hint')!;
  const actionBtn = overlay.querySelector<HTMLButtonElement>('#ufish-action-btn')!;
  const upBtn = overlay.querySelector<HTMLButtonElement>('#ufish-up-btn')!;
  const downBtn = overlay.querySelector<HTMLButtonElement>('#ufish-down-btn')!;
  const closeBtn = overlay.querySelector<HTMLButtonElement>('#ufish-close-btn')!;

  const updateControlsUi = () => {
    if (phase === 'ready') {
      actionBtn.textContent = '🎣 Cast Line';
      actionBtn.style.background = 'linear-gradient(180deg,#2b6e58,#1a4d3d)';
      actionBtn.style.borderColor = '#103328';
      hintEl.innerHTML =
        'Watch the silhouettes swimming below — press <b>SPACE</b> or click <b>Cast Line</b> (or tap the water) to cast!';
    } else if (phase === 'casting') {
      actionBtn.textContent = '✦ Jig Lure';
      actionBtn.style.background = 'linear-gradient(180deg,#2d6e7e,#1c4d5b)';
      actionBtn.style.borderColor = '#12333d';
      hintEl.innerHTML =
        'Use <b>W / S</b> (or tap/drag water) to match a silhouette\'s depth • <b>SPACE / Jig</b> to coax fish &amp; seabed treasures!';
    } else if (phase === 'bite') {
      actionBtn.textContent = '❗ SET HOOK!';
      actionBtn.style.background = 'linear-gradient(180deg,#c94a24,#8f2810)';
      actionBtn.style.borderColor = '#5e1406';
      hintEl.innerHTML =
        '<b style="color:#a3240d;">SPLASH! A fish struck the lure — press SPACE / SET HOOK now!</b>';
    } else if (phase === 'reeling') {
      actionBtn.textContent = holdingReel ? '⚓ REELING...' : '⚓ HOLD TO REEL';
      actionBtn.style.background = fishThrashing
        ? 'linear-gradient(180deg,#b83b1d,#7d1f0c)'
        : 'linear-gradient(180deg,#2d7a4f,#1d5436)';
      actionBtn.style.borderColor = fishThrashing ? '#521105' : '#103622';
      hintEl.innerHTML = fishThrashing
        ? '<b style="color:#a3240d;">⚠ Fish is thrashing! RELEASE to ease line tension!</b>'
        : '<b style="color:#1b5c37;">HOLD SPACE or Reel button</b> to haul it up — ease off if tension nears red!';
    } else {
      actionBtn.textContent = '🎣 Cast Again';
      actionBtn.style.background = 'linear-gradient(180deg,#6e4c24,#4a3114)';
      actionBtn.style.borderColor = '#2e1d0a';
      hintEl.innerHTML = `<b style="color:#7d2a14;">${escapeMessage}</b> Press <b>SPACE</b> or click <b>Cast Again</b>!`;
    }
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('pointerup', onGlobalPointerUp);
    overlay.remove();
  };

  const closeAndCancel = () => {
    cleanup();
    gameEvents.emit('ui:dialogue-state', false);
    options.onCancel?.();
  };

  const finishCatch = (fish: SwimmingFish) => {
    cleanup();
    gameEvents.emit('ui:dialogue-state', false);
    options.onCaught({
      caughtKind: fish.kind,
      sizeClass: fish.sizeClass,
      silhouetteShape: fish.silhouetteShape,
      rod,
    });
  };

  const castLineIntoWater = (customDepthY?: number) => {
    audioManager.playSfx('click');
    phase = 'casting';
    bitingFish = null;
    lureY = SURFACE_Y + 6;
    targetLureY =
      typeof customDepthY === 'number'
        ? Math.max(SURFACE_Y + 28, Math.min(BED_Y - 10, customDepthY))
        : SURFACE_Y + 115;
    lureVelY = 140;
    jigCooldown = 0.45;
    holdingReel = false;
    ripples.push({
      x: LURE_X,
      y: SURFACE_Y,
      r: 8,
      maxR: 84,
      alpha: 0.9,
      color: '#e8f9ff',
    });
    updateControlsUi();
  };

  const triggerJig = () => {
    if (phase === 'ready') {
      castLineIntoWater();
      return;
    }

    if (phase === 'escaped') {
      audioManager.playSfx('click');
      phase = 'ready';
      bitingFish = null;
      lureY = SURFACE_Y - 26;
      targetLureY = SURFACE_Y + 115;
      lureVelY = 0;
      holdingReel = false;
      resetSchool();
      updateControlsUi();
      return;
    }

    if (phase === 'bite' && bitingFish) {
      // Set the hook!
      audioManager.playSfx('heal');
      phase = 'reeling';
      reelProgress = 24;
      lineTension = 22;
      fishThrashing = false;
      thrashTimer = 0.75 + Math.random() * 0.75;
      hookedOffsetX = 0;
      ripples.push({
        x: LURE_X,
        y: SURFACE_Y,
        r: 8,
        maxR: 92,
        alpha: 0.95,
        color: '#fff4c2',
      });
      updateControlsUi();
      return;
    }

    if (phase === 'casting' && jigCooldown <= 0) {
      jigCooldown = 0.48;
      jigPulse = 1.0;
      lureVelY = -155;
      targetLureY = Math.max(SURFACE_Y + 28, lureY - 22);
      audioManager.playSfx('click');

      const attractRadius = 135 * rod.attractBonus;
      ripples.push({
        x: LURE_X,
        y: lureY,
        r: 6,
        maxR: Math.min(125, attractRadius * 0.6),
        alpha: 0.82,
        color: rod.lureGlowColor,
      });

      for (const f of fishes) {
        if (f.scaredTimer > 0) continue;
        const dx = f.x - LURE_X;
        const dy = f.y - lureY;
        const dist = Math.hypot(dx, dy);
        if (dist <= attractRadius) {
          f.interest = Math.min(1, f.interest + 0.28 + (1 - dist / attractRadius) * 0.22);
        }
      }
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      audioManager.playSfx('click');
      closeAndCancel();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      e.preventDefault();
      keyUp = true;
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      e.preventDefault();
      keyDown = true;
    } else if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
      e.preventDefault();
      if (phase === 'reeling') {
        if (!holdingReel) {
          holdingReel = true;
          updateControlsUi();
        }
      } else if (!e.repeat) {
        triggerJig();
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      keyUp = false;
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      keyDown = false;
    } else if (e.key === ' ' || e.key === 'e' || e.key === 'E' || e.key === 'Enter') {
      if (holdingReel) {
        holdingReel = false;
        updateControlsUi();
      }
    }
  };

  const onGlobalPointerUp = () => {
    draggingWater = false;
    keyUp = false;
    keyDown = false;
    if (holdingReel) {
      holdingReel = false;
      if (phase === 'reeling') updateControlsUi();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('pointerup', onGlobalPointerUp);

  closeBtn.addEventListener('click', () => {
    audioManager.playSfx('click');
    closeAndCancel();
  });

  upBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    keyUp = true;
  });
  downBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    keyDown = true;
  });

  actionBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'reeling') {
      holdingReel = true;
      updateControlsUi();
    } else {
      triggerJig();
    }
  });

  const setDepthFromPointer = (clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const normY = ((clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H;
    targetLureY = Math.max(SURFACE_Y + 24, Math.min(BED_Y - 8, normY));
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (phase === 'ready') {
      const rect = canvas.getBoundingClientRect();
      const normY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H;
      castLineIntoWater(normY > SURFACE_Y + 20 ? normY : undefined);
      return;
    }
    if (phase === 'reeling') {
      holdingReel = true;
      updateControlsUi();
      return;
    }
    if (phase === 'bite' || phase === 'escaped') {
      triggerJig();
      return;
    }
    draggingWater = true;
    setDepthFromPointer(e.clientY);
    triggerJig();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!draggingWater || phase !== 'casting') return;
    setDepthFromPointer(e.clientY);
  });

  const drawFishSilhouette = (f: SwimmingFish, drawX: number, drawY: number, facing: number, thrash: boolean) => {
    ctx.save();
    ctx.translate(drawX, drawY);
    ctx.scale(facing * f.scale, f.scale);

    if (f.isTreasure) {
      // Glinting sunken lockbox / bottle silhouette on the bed
      const pulse = 0.6 + 0.4 * Math.sin(elapsed * 4.5 + f.id);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
      glow.addColorStop(0, `rgba(255, 224, 125, ${0.42 * pulse})`);
      glow.addColorStop(1, 'rgba(255, 224, 125, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#2a2216';
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14, -9, 28, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Clasp & glint star
      ctx.fillStyle = '#ffe999';
      ctx.fillRect(-3, -2, 6, 5);
      ctx.beginPath();
      ctx.arc(7, -6, 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const wag = Math.sin(f.tailPhase) * (thrash ? 7.5 : 3.5);

    // Subtle aura for Rare & Trophy fish
    if (f.kind === 'rare' || f.kind === 'trophy') {
      ctx.drawImage(f.kind === 'trophy' ? trophyAuraSprite : rareAuraSprite, -34, -18);
    }

    // Body silhouette color
    let fillColor = isOcean ? 'rgba(13, 35, 58, 0.86)' : 'rgba(16, 46, 52, 0.86)';
    let rimColor = 'rgba(180, 232, 245, 0.32)';
    if (thrash) {
      fillColor = 'rgba(148, 38, 24, 0.92)';
      rimColor = 'rgba(255, 200, 120, 0.85)';
    } else if (f.kind === 'trophy') {
      fillColor = 'rgba(22, 34, 56, 0.92)';
      rimColor = 'rgba(255, 216, 108, 0.78)';
    } else if (f.kind === 'rare') {
      fillColor = 'rgba(14, 54, 68, 0.9)';
      rimColor = 'rgba(138, 245, 255, 0.68)';
    }

    ctx.fillStyle = fillColor;
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = f.kind === 'common' ? 1.0 : 1.5;

    if (f.silhouetteShape === 'eel') {
      // Long sinuous undulating lantern-eel silhouette
      const w1 = Math.sin(f.tailPhase) * (thrash ? 6.5 : 3.2);
      const w2 = Math.sin(f.tailPhase - 1.4) * (thrash ? 8.5 : 4.5);
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.bezierCurveTo(12, -6 + w1 * 0.3, -4, -5 + w1, -28, -3 + w2);
      ctx.lineTo(-34, w2);
      ctx.bezierCurveTo(-10, 5 + w1, 10, 6 + w1 * 0.3, 24, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle glowing lantern-fin tip
      ctx.fillStyle = '#9ef7c8';
      ctx.beginPath();
      ctx.arc(21, -4.5, 2.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.silhouetteShape === 'koi') {
      // Graceful flowing-tail koi silhouette with sweeping pectoral & fan fins
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(9, -12.5, -10, -5.5);
      ctx.quadraticCurveTo(-21, -15 + wag, -30, -11 + wag);
      ctx.quadraticCurveTo(-23, wag * 0.4, -30, 11 + wag);
      ctx.quadraticCurveTo(-21, 15 + wag, -10, 5.5);
      ctx.quadraticCurveTo(9, 12.5, 22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flowing pectoral fin
      ctx.beginPath();
      ctx.moveTo(6, 5);
      ctx.quadraticCurveTo(-2, 14, -9, 10);
      ctx.quadraticCurveTo(-2, 7, 6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (f.silhouetteShape === 'whisker') {
      // Broad deep-pond whisker-catfish / loach silhouette with trailing barbels
      ctx.beginPath();
      ctx.moveTo(24, 1);
      ctx.quadraticCurveTo(14, -12, -11, -6.5);
      ctx.lineTo(-27, -9 + wag);
      ctx.lineTo(-22, wag * 0.4);
      ctx.lineTo(-27, 9 + wag);
      ctx.lineTo(-11, 6.5);
      ctx.quadraticCurveTo(14, 12, 24, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Trailing whisker barbels
      ctx.save();
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(21, 2);
      ctx.quadraticCurveTo(28, 7, 32, 11 + wag * 0.25);
      ctx.moveTo(19, 3);
      ctx.quadraticCurveTo(25, 10, 27, 14 + wag * 0.2);
      ctx.stroke();
      ctx.restore();
    } else if (f.silhouetteShape === 'crowned') {
      // Grand crested freshwater sturgeon / leviathan silhouette with scalloped dorsal crown
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.quadraticCurveTo(14, -12, -13, -6);
      ctx.lineTo(-31, -13 + wag);
      ctx.lineTo(-23, wag * 0.45);
      ctx.lineTo(-29, 10 + wag);
      ctx.lineTo(-13, 6);
      ctx.quadraticCurveTo(14, 12, 28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Scalloped monarch dorsal crest
      ctx.beginPath();
      ctx.moveTo(-12, -7);
      ctx.lineTo(-6, -15);
      ctx.lineTo(-1, -11);
      ctx.lineTo(5, -17);
      ctx.lineTo(10, -10);
      ctx.lineTo(15, -14);
      ctx.lineTo(17, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Standard fish body
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(10, -11, -12, -5);
      ctx.lineTo(-26, -10 + wag);
      ctx.lineTo(-21, wag * 0.5);
      ctx.lineTo(-26, 10 + wag);
      ctx.lineTo(-12, 5);
      ctx.quadraticCurveTo(10, 11, 22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dorsal fin
      ctx.beginPath();
      ctx.moveTo(-8, -7);
      ctx.quadraticCurveTo(0, -15, 7, -7);
      ctx.closePath();
      ctx.fill();
    }

    // Soft eye glint
    ctx.fillStyle = f.kind === 'trophy' ? '#ffe899' : '#d8f6ff';
    ctx.beginPath();
    ctx.arc(f.silhouetteShape === 'crowned' ? 18 : 13, -2.2, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Curious indicator when attracted to lure
    if (f.interest > 0.45 && phase === 'casting') {
      ctx.scale(facing, 1);
      ctx.fillStyle = '#fff3b8';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, -16);
    }

    ctx.restore();
  };

  const tick = (now: number) => {
    if (closed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    elapsed += dt;

    if (jigCooldown > 0) jigCooldown = Math.max(0, jigCooldown - dt);
    if (jigPulse > 0) jigPulse = Math.max(0, jigPulse - dt * 2.4);

    // Update bubbles
    for (const b of bubbles) {
      b.y -= b.vy * dt;
      b.x += Math.sin(elapsed * 2.2 + b.phase) * 8 * dt;
      if (b.y < SURFACE_Y + 6) {
        b.y = BED_Y - Math.random() * 20;
        b.x = 40 + Math.random() * (CANVAS_W - 80);
      }
    }

    // Update ripples
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 4.5) + 18 * dt;
      rp.alpha -= dt * 1.15;
      if (rp.alpha <= 0.02 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    // Update lure depth in casting phase
    if (phase === 'casting') {
      const moveSpeed = 185;
      if (keyUp) targetLureY = Math.max(SURFACE_Y + 24, targetLureY - moveSpeed * dt);
      if (keyDown) targetLureY = Math.min(BED_Y - 8, targetLureY + moveSpeed * dt);

      // Gentle gravity/spring toward target depth
      const spring = (targetLureY - lureY) * 8.5;
      lureVelY += spring * dt;
      lureVelY *= Math.pow(0.08, dt);
      lureY = Math.max(SURFACE_Y + 22, Math.min(BED_Y - 6, lureY + lureVelY * dt));
    }

    // Update swimming fish (deliberate, less overly eager bite behavior)
    const attractRadius = 88 * rod.attractBonus;
    for (let i = 0; i < fishes.length; i++) {
      const f = fishes[i];
      if (f === bitingFish && (phase === 'bite' || phase === 'reeling')) continue;

      f.tailPhase += dt * (f.isTreasure ? 2 : 7.5 + (f.interest > 0.52 ? 4.5 : 0));
      if (f.scaredTimer > 0) f.scaredTimer = Math.max(0, f.scaredTimer - dt);

      if (phase === 'casting' && f.scaredTimer <= 0) {
        const dx = LURE_X - f.x;
        const dy = lureY - f.y;
        const dist = Math.hypot(dx, dy);

        // Gentle passive curiosity only when lure is very close to the fish's depth
        if (dist < attractRadius) {
          f.interest = Math.min(1, f.interest + dt * (f.isTreasure ? 0.24 : 0.11));
        } else {
          f.interest = Math.max(0, f.interest - dt * 0.28);
        }

        if (f.interest > 0.52) {
          const approachSpeed = f.isTreasure ? 28 : f.speed * 1.15;
          const nx = dx / Math.max(1, dist);
          const ny = dy / Math.max(1, dist);
          f.x += nx * approachSpeed * dt;
          f.y += ny * approachSpeed * dt;
          f.dir = dx >= 0 ? 1 : -1;

          // Bite check: fish must be genuinely intrigued and right on the lure
          if (f.interest > 0.68 && dist < (f.isTreasure ? 22 : 20)) {
            bitingFish = f;
            phase = 'bite';
            biteTimer = rod.biteWindowSec;
            audioManager.playSfx('click');
            ripples.push({
              x: LURE_X,
              y: lureY,
              r: 6,
              maxR: 72,
              alpha: 0.95,
              color: '#ffdf88',
            });
            ripples.push({
              x: LURE_X,
              y: SURFACE_Y,
              r: 6,
              maxR: 68,
              alpha: 0.9,
              color: '#ffffff',
            });
            updateControlsUi();
            continue;
          }
          continue;
        }
      } else if (phase === 'ready') {
        f.interest = Math.max(0, f.interest - dt * 0.4);
      }

      // Normal cruising swim
      f.x += f.dir * f.speed * dt;
      f.y = f.baseY + Math.sin(elapsed * 1.6 + f.id * 1.3) * (f.isTreasure ? 2.5 : 8);
      if (f.dir === 1 && f.x > CANVAS_W + 75) {
        fishes[i] = spawnFish(undefined, false);
      } else if (f.dir === -1 && f.x < -75) {
        fishes[i] = spawnFish(undefined, false);
      }
    }

    // Bite countdown
    if (phase === 'bite' && bitingFish) {
      biteTimer -= dt;
      lureY = Math.min(BED_Y - 10, lureY + Math.sin(elapsed * 28) * 1.6);
      if (biteTimer <= 0) {
        // Missed the bite — fish darts away smoothly without ending session
        bitingFish.scaredTimer = 3.5;
        bitingFish.interest = 0;
        bitingFish.speed *= 1.6;
        bitingFish = null;
        phase = 'casting';
        audioManager.playSfx('click');
        updateControlsUi();
      }
    }

    // Reeling fight logic
    if (phase === 'reeling' && bitingFish) {
      thrashTimer -= dt;
      if (thrashTimer <= 0) {
        fishThrashing = !fishThrashing;
        thrashTimer = fishThrashing
          ? 0.65 + Math.random() * 0.65
          : 0.85 + Math.random() * 0.9;
        updateControlsUi();
      }

      const str = bitingFish.fightStrength;
      if (holdingReel) {
        const gainRate = fishThrashing ? 11 : 27;
        const tensionRise = (fishThrashing ? 56 : 22) * str / rod.tensionForgiveness;
        reelProgress = Math.min(100, reelProgress + gainRate * dt);
        lineTension = Math.min(100, lineTension + tensionRise * dt);
      } else {
        const slipRate = (fishThrashing ? 11 : 6.5) * str;
        const tensionCool = (fishThrashing ? 28 : 42) * rod.tensionForgiveness;
        reelProgress = Math.max(0, reelProgress - slipRate * dt);
        lineTension = Math.max(0, lineTension - tensionCool * dt);
      }

      // Position hooked fish smoothly toward the waterline as progress increases
      const targetFishY = BED_Y - 18 - (reelProgress / 100) * (BED_Y - SURFACE_Y - 22);
      lureY += (targetFishY - lureY) * Math.min(1, dt * 8);
      hookedOffsetX = Math.sin(elapsed * (fishThrashing ? 22 : 9)) * (fishThrashing ? 42 : 16);
      bitingFish.tailPhase += dt * (fishThrashing ? 24 : 12);

      if (reelProgress >= 100) {
        audioManager.playSfx('victory');
        finishCatch(bitingFish);
        return;
      }
      if (lineTension >= 100) {
        audioManager.playSfx('click');
        phase = 'escaped';
        holdingReel = false;
        escapeMessage = 'SNAP! The line tension spiked too high and the catch broke free!';
        updateControlsUi();
      } else if (reelProgress <= 0) {
        audioManager.playSfx('click');
        phase = 'escaped';
        holdingReel = false;
        escapeMessage = 'SPLASH! The fish slipped off the hook into the depths!';
        updateControlsUi();
      }
    }

    // --- RENDER ---
    // 1. Pre-rendered painted watercolor underwater cross-section backdrop + depth tint
    if (!bgCanvasHasImg && bgImg.complete && bgImg.naturalWidth > 0) {
      renderBgCache(true);
    }
    ctx.drawImage(bgCanvas, 0, 0);

    // 2. Animated water surface ripples
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 252, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_W; x += 24) {
      const wy = SURFACE_Y + Math.sin(x * 0.025 + elapsed * 2.4) * 2.5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Rising bubbles
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 250, 255, 0.45)';
    ctx.fillStyle = 'rgba(230, 250, 255, 0.16)';
    ctx.lineWidth = 1;
    for (const b of bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // 4. Swimming fish & sunken treasure silhouettes
    for (const f of fishes) {
      if (f === bitingFish && (phase === 'bite' || phase === 'reeling')) continue;
      drawFishSilhouette(f, f.x, f.y, f.dir, false);
    }

    // 5. Expanding water ripples (jig / bite / splash)
    for (const rp of ripples) {
      ctx.save();
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Rod tip, curved line, bobber & lure (poised above water until player casts!)
    ctx.save();
    ctx.strokeStyle = rod.rodColor;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    if (phase === 'ready') {
      const tipX = CANVAS_W - 190;
      const tipY = 44 + Math.sin(elapsed * 2.1) * 3;
      const dangleX = tipX - 8 + Math.sin(elapsed * 2.4) * 4;
      const dangleBobberY = tipY + 42;
      const dangleHookY = dangleBobberY + 24;

      ctx.beginPath();
      ctx.moveTo(CANVAS_W - 18, 12);
      ctx.quadraticCurveTo(CANVAS_W - 105, 16, tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 246, 232, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(dangleX, dangleHookY);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(dangleX, dangleBobberY, 7.5, Math.PI, 0);
      ctx.fillStyle = rod.bobberTopColor;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(dangleX, dangleBobberY, 7.5, 0, Math.PI);
      ctx.fillStyle = '#fff9eb';
      ctx.fill();
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dangleX, dangleBobberY, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f5d26b';
      ctx.beginPath();
      ctx.arc(dangleX, dangleHookY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      const currentLureX = LURE_X + (phase === 'reeling' ? hookedOffsetX : 0);
      const bobberY =
        phase === 'bite'
          ? SURFACE_Y + 12 + Math.sin(elapsed * 30) * 3
          : SURFACE_Y + Math.sin(elapsed * 3.2) * 2.5;

      // Rod tip curving from upper right
      ctx.beginPath();
      ctx.moveTo(CANVAS_W - 22, 8);
      ctx.quadraticCurveTo(LURE_X + 200, 16, LURE_X + 14, 38 + (phase === 'reeling' && holdingReel ? 14 : 0));
      ctx.stroke();

      // Fishing line from rod tip -> bobber -> lure
      ctx.strokeStyle = lineTension > 75 && phase === 'reeling' ? '#ff9977' : 'rgba(250, 246, 232, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(LURE_X + 14, 38 + (phase === 'reeling' && holdingReel ? 14 : 0));
      ctx.quadraticCurveTo(LURE_X + 6, (38 + bobberY) * 0.5, LURE_X, bobberY);
      ctx.lineTo(currentLureX, lureY);
      ctx.stroke();

      // Bobber at waterline
      ctx.beginPath();
      ctx.arc(LURE_X, bobberY, 7.5, Math.PI, 0);
      ctx.fillStyle = rod.bobberTopColor;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(LURE_X, bobberY, 7.5, 0, Math.PI);
      ctx.fillStyle = '#fff9eb';
      ctx.fill();
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(LURE_X, bobberY, 7.5, 0, Math.PI * 2);
      ctx.stroke();

      // Lure glow & hook
      const lureGlow = ctx.createRadialGradient(currentLureX, lureY, 2, currentLureX, lureY, 20 + jigPulse * 18);
      lureGlow.addColorStop(0, rod.lureGlowColor);
      lureGlow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lureGlow;
      ctx.beginPath();
      ctx.arc(currentLureX, lureY, 20 + jigPulse * 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f5d26b';
      ctx.strokeStyle = '#3b2412';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(currentLureX, lureY - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(currentLureX, lureY + 4, 4.5, 0, Math.PI);
      ctx.stroke();
      ctx.restore();

      // Hooked / Biting fish drawn right on the lure
      if (bitingFish && (phase === 'bite' || phase === 'reeling')) {
        const facing = hookedOffsetX >= 0 ? 1 : -1;
        drawFishSilhouette(bitingFish, currentLureX, lureY + 6, facing, phase === 'reeling' && fishThrashing);
      }
    }

    // 7. Diegetic On-Canvas Prompts & Tension/Progress Gauges
    if (phase === 'ready') {
      const pulse = 1 + 0.03 * Math.sin(elapsed * 4.5);
      ctx.save();
      ctx.translate(CANVAS_W * 0.5, 74);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(28, 48, 42, 0.9)';
      ctx.strokeStyle = '#f2d99b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(-215, -24, 430, 48, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff7e0';
      ctx.font = 'bold 20px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎣 Press SPACE or Click to Cast Line', 0, 0);
      ctx.restore();
    }

    if (phase === 'bite') {
      const pulse = 1 + 0.06 * Math.sin(elapsed * 22);
      ctx.save();
      ctx.translate(CANVAS_W * 0.5, 74);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(148, 32, 16, 0.92)';
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-156, -25, 312, 50, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8df';
      ctx.font = 'bold 22px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('❗ BITE — SET HOOK! ❗', 0, -1);
      ctx.restore();
    }

    if (phase === 'reeling') {
      // Left-side Catch Progress Gauge + Right-side Line Tension Gauge
      const drawMeter = (
        x: number,
        label: string,
        pct: number,
        fillCol: string,
        warn: boolean
      ) => {
        ctx.save();
        ctx.fillStyle = 'rgba(24, 16, 10, 0.8)';
        ctx.strokeStyle = warn ? '#ff8b66' : '#e0c286';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, 152, 30, 260, 8);
        ctx.fill();
        ctx.stroke();

        const fillH = Math.max(0, Math.min(1, pct / 100)) * 252;
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.roundRect(x + 4, 156 + (252 - fillH), 22, fillH, 5);
        ctx.fill();

        ctx.fillStyle = '#fff7e0';
        ctx.font = 'bold 13px Spectral, Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + 15, 142);
        ctx.fillText(`${Math.round(pct)}%`, x + 15, 430);
        ctx.restore();
      };

      drawMeter(30, 'REEL', reelProgress, '#56d490', false);
      const tensionCol =
        lineTension > 76 ? '#e84835' : lineTension > 48 ? '#ebb434' : '#58c9d6';
      drawMeter(CANVAS_W - 60, 'TENSION', lineTension, tensionCol, lineTension > 76);

      // Top fighting banner
      ctx.save();
      ctx.fillStyle = fishThrashing ? 'rgba(138, 34, 18, 0.9)' : 'rgba(22, 62, 54, 0.88)';
      ctx.strokeStyle = '#f2d99b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(CANVAS_W * 0.5 - 190, 46, 380, 40, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff8e2';
      ctx.font = 'bold 17px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        fishThrashing ? '⚠ THRASHING — EASE OFF LINE!' : '⚓ REEL IT IN — HOLD SPACE / BUTTON!',
        CANVAS_W * 0.5,
        66
      );
      ctx.restore();
    }

    if (phase === 'escaped') {
      ctx.save();
      ctx.fillStyle = 'rgba(26, 17, 11, 0.84)';
      ctx.strokeStyle = '#d9b573';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(CANVAS_W * 0.5 - 240, CANVAS_H * 0.5 - 44, 480, 88, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5dc';
      ctx.font = 'bold 19px MedievalSharp, Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(escapeMessage, CANVAS_W * 0.5, CANVAS_H * 0.5 - 8);
      ctx.fillStyle = '#e5cfa0';
      ctx.font = '15px Spectral, Georgia, serif';
      ctx.fillText('Press SPACE or click "Cast Again" to ready a fresh cast', CANVAS_W * 0.5, CANVAS_H * 0.5 + 22);
      ctx.restore();
    }

    rafId = requestAnimationFrame(tick);
  };

  updateControlsUi();
  rafId = requestAnimationFrame(tick);
}
