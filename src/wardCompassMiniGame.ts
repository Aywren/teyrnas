import { audioManager } from './audio';
import { gameEvents } from './platform';

export interface WardCompassMiniGameOptions {
  onComplete: () => void;
  onCancel?: () => void;
}

interface BandSpec {
  name: string;
  subtitle: string;
  target: number; // 0..100
  tolerance: number;
  waveFreq: number;
  waveAmp: number;
}

const BANDS: BandSpec[] = [
  {
    name: 'Band I • Outer Veil Carrier',
    subtitle: 'Align the brass dial with the violet veil ripple, then press Lock Frequency.',
    target: 32,
    tolerance: 7.5,
    waveFreq: 2.2,
    waveAmp: 24,
  },
  {
    name: 'Band II • Dusk Resonance Harmonic',
    subtitle: 'Tune higher to match the pulsing crimson-violet harmonic.',
    target: 74,
    tolerance: 6.5,
    waveFreq: 3.4,
    waveAmp: 28,
  },
  {
    name: 'Band III • Starwell Weave Lock',
    subtitle: 'Steady your hand—pinpoint the core frequency to disperse the anomaly!',
    target: 51,
    tolerance: 5.5,
    waveFreq: 4.5,
    waveAmp: 30,
  },
];

let activeOverlay: HTMLDivElement | null = null;

/**
 * Hand-drawn storybook parchment & brass-clockwork Quick Tuning Mini-Game
 * for calibrating Finch's Clockwork Ward-Compass during "Finch's Field Test".
 */
export function openWardCompassMiniGame(opts: WardCompassMiniGameOptions): void {
  if (activeOverlay) return;

  gameEvents.emit('ui:dialogue-state', true);

  let bandIndex = 0;
  let dialValue = 14;
  let lockedFlash = 0;
  let missFlash = 0;
  let finished = false;
  let rafId = 0;
  let startTime = performance.now();
  let lastTickVal = Math.round(dialValue);
  const heldKeys = new Set<string>();

  const overlay = document.createElement('div');
  overlay.id = 'ward-compass-minigame-overlay';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:9600',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'background:rgba(16,10,8,0.72)',
    'backdrop-filter:blur(3px)',
    'padding:14px',
    'box-sizing:border-box',
    'user-select:none',
    'pointer-events:auto',
  ].join(';');
  activeOverlay = overlay;

  const card = document.createElement('div');
  card.style.cssText = [
    'width:min(640px, 96vw)',
    'max-height:94vh',
    'overflow-y:auto',
    'background:radial-gradient(circle at 50% 25%, #f7ebd0 0%, #e7d2a7 68%, #d2b480 100%)',
    'border:3px solid #7d5628',
    'box-shadow:0 18px 48px rgba(0,0,0,0.68), inset 0 0 0 2px rgba(244,214,142,0.55)',
    'border-radius:12px',
    'padding:18px 20px 16px',
    'color:#2e1d10',
    'font-family:Spectral, Georgia, serif',
    'display:flex',
    'flex-direction:column',
    'gap:10px',
  ].join(';');
  overlay.appendChild(card);

  // Header
  const header = document.createElement('div');
  header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1.5px solid rgba(125,86,40,0.38);padding-bottom:8px;';
  const titleWrap = document.createElement('div');
  const titleEl = document.createElement('div');
  titleEl.textContent = "Finch's Clockwork Ward-Compass";
  titleEl.style.cssText = 'font-family:MedievalSharp, Georgia, serif;font-size:21px;font-weight:700;color:#3d220d;letter-spacing:0.3px;';
  const bandLabelEl = document.createElement('div');
  bandLabelEl.style.cssText = 'font-size:13.5px;color:#624020;margin-top:2px;';
  titleWrap.appendChild(titleEl);
  titleWrap.appendChild(bandLabelEl);

  const pipsWrap = document.createElement('div');
  pipsWrap.style.cssText = 'display:flex;align-items:center;gap:7px;';
  const pips: HTMLSpanElement[] = [];
  for (let i = 0; i < BANDS.length; i++) {
    const pip = document.createElement('span');
    pip.style.cssText =
      'width:15px;height:15px;border-radius:50%;border:2px solid #6e4a1f;background:rgba(90,62,32,0.2);display:inline-block;transition:all 0.2s;';
    pipsWrap.appendChild(pip);
    pips.push(pip);
  }
  header.appendChild(titleWrap);
  header.appendChild(pipsWrap);
  card.appendChild(header);

  // Canvas for Brass Compass & Harmonic Waveform Lens
  const canvas = document.createElement('canvas');
  const CSS_W = 580;
  const CSS_H = 220;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CSS_W * dpr;
  canvas.height = CSS_H * dpr;
  canvas.style.cssText = [
    'width:100%',
    'height:auto',
    'aspect-ratio:580/220',
    'border-radius:10px',
    'border:2.5px solid #6b4720',
    'box-shadow:inset 0 4px 18px rgba(10,6,14,0.55)',
    'background:#1b1322',
    'display:block',
  ].join(';');
  card.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // Status readout
  const statusEl = document.createElement('div');
  statusEl.style.cssText =
    'text-align:center;font-size:14px;font-weight:600;color:#4a2e16;min-height:20px;';
  card.appendChild(statusEl);

  // Brass Tuning Slider + Gear +/- buttons
  const controlsRow = document.createElement('div');
  controlsRow.style.cssText = 'display:flex;align-items:center;gap:10px;';

  const makeGearBtn = (label: string, delta: number) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.style.cssText = [
      'min-width:44px',
      'height:40px',
      'border-radius:8px',
      'border:2px solid #6e4a1f',
      'background:linear-gradient(180deg,#f5dfb0 0%,#d3ab63 100%)',
      'color:#2e1a0a',
      'font-family:MedievalSharp, Georgia, serif',
      'font-size:18px',
      'font-weight:700',
      'cursor:pointer',
      'box-shadow:0 2px 6px rgba(0,0,0,0.2)',
    ].join(';');
    btn.addEventListener('click', () => {
      if (finished) return;
      dialValue = Math.max(0, Math.min(100, dialValue + delta));
      slider.value = String(Math.round(dialValue));
      audioManager.playSfx('click');
    });
    return btn;
  };

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '100';
  slider.step = '0.5';
  slider.value = String(dialValue);
  slider.style.cssText = 'flex:1;accent-color:#a86b24;height:28px;cursor:pointer;';
  slider.addEventListener('input', () => {
    if (finished) return;
    dialValue = parseFloat(slider.value);
    const rounded = Math.round(dialValue / 3);
    if (rounded !== lastTickVal) {
      lastTickVal = rounded;
      audioManager.playSfx('click');
    }
  });

  controlsRow.appendChild(makeGearBtn('−', -3));
  controlsRow.appendChild(slider);
  controlsRow.appendChild(makeGearBtn('+', 3));
  card.appendChild(controlsRow);

  // Action buttons
  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:2px;';

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Step Back';
  cancelBtn.style.cssText = [
    'padding:10px 16px',
    'border-radius:8px',
    'border:1.5px solid #7d5628',
    'background:rgba(125,86,40,0.14)',
    'color:#3d2410',
    'font-family:MedievalSharp, Georgia, serif',
    'font-size:14.5px',
    'cursor:pointer',
  ].join(';');

  const lockBtn = document.createElement('button');
  lockBtn.type = 'button';
  lockBtn.textContent = '✦ Lock Frequency [Space]';
  lockBtn.style.cssText = [
    'flex:1',
    'padding:11px 18px',
    'border-radius:8px',
    'border:2px solid #5c3a14',
    'background:linear-gradient(180deg,#e9c26b 0%,#b8822e 100%)',
    'color:#231306',
    'font-family:MedievalSharp, Georgia, serif',
    'font-size:16px',
    'font-weight:700',
    'cursor:pointer',
    'box-shadow:0 3px 10px rgba(0,0,0,0.28)',
  ].join(';');

  btnRow.appendChild(cancelBtn);
  btnRow.appendChild(lockBtn);
  card.appendChild(btnRow);

  const hintEl = document.createElement('div');
  hintEl.textContent = 'Use ← / → (or A / D) or drag the brass dial • Press Space / Enter to Lock';
  hintEl.style.cssText = 'text-align:center;font-size:12px;color:#6c4c28;';
  card.appendChild(hintEl);

  const syncHeader = () => {
    const b = BANDS[Math.min(bandIndex, BANDS.length - 1)];
    bandLabelEl.textContent = finished ? 'All 3 Harmonic Bands Calibrated!' : b.name;
    pips.forEach((pip, idx) => {
      if (idx < bandIndex || finished) {
        pip.style.background = '#38d9c0';
        pip.style.borderColor = '#1b6d62';
        pip.style.boxShadow = '0 0 8px rgba(84,244,224,0.85)';
      } else if (idx === bandIndex) {
        pip.style.background = '#e8b43c';
        pip.style.borderColor = '#6e4a1f';
        pip.style.boxShadow = '0 0 6px rgba(232,180,60,0.7)';
      } else {
        pip.style.background = 'rgba(90,62,32,0.18)';
        pip.style.borderColor = '#6e4a1f';
        pip.style.boxShadow = 'none';
      }
    });
  };
  syncHeader();

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (activeOverlay === overlay) activeOverlay = null;
    gameEvents.emit('ui:dialogue-state', false);
  };

  const attemptLock = () => {
    if (finished) return;
    const b = BANDS[bandIndex];
    const diff = Math.abs(dialValue - b.target);
    if (diff <= b.tolerance) {
      lockedFlash = 1.0;
      audioManager.playSfx('ward');
      bandIndex += 1;
      if (bandIndex >= BANDS.length) {
        finished = true;
        syncHeader();
        statusEl.textContent = '✦ Ward-Compass Resonance Locked! Dispersing Violet Anomaly...';
        statusEl.style.color = '#17665c';
        lockBtn.disabled = true;
        cancelBtn.disabled = true;
        window.setTimeout(() => {
          cleanup();
          opts.onComplete();
        }, 780);
      } else {
        syncHeader();
        // Nudge dial away slightly for the next band so the player actively tunes each band
        dialValue = bandIndex === 1 ? 26 : 84;
        slider.value = String(dialValue);
        statusEl.textContent = '✦ Band Locked! Tuning next harmonic...';
        statusEl.style.color = '#1d6f62';
      }
    } else {
      missFlash = 1.0;
      audioManager.playSfx('flee');
      statusEl.textContent =
        dialValue < b.target
          ? 'Frequency too low — turn the brass dial higher (→).'
          : 'Frequency too high — turn the brass dial lower (←).';
      statusEl.style.color = '#8b2424';
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (!finished) {
        audioManager.playSfx('click');
        cleanup();
        opts.onCancel?.();
      }
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      e.stopPropagation();
      heldKeys.add(e.key.toLowerCase());
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      attemptLock();
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    heldKeys.delete(e.key.toLowerCase());
  };

  cancelBtn.addEventListener('click', () => {
    if (finished) return;
    audioManager.playSfx('click');
    cleanup();
    opts.onCancel?.();
  });
  lockBtn.addEventListener('click', () => attemptLock());

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  document.body.appendChild(overlay);

  let prevTime = startTime;
  const render = (now: number) => {
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;
    const t = (now - startTime) / 1000;

    if (!finished) {
      let dir = 0;
      if (heldKeys.has('arrowleft') || heldKeys.has('a')) dir -= 1;
      if (heldKeys.has('arrowright') || heldKeys.has('d')) dir += 1;
      if (dir !== 0) {
        dialValue = Math.max(0, Math.min(100, dialValue + dir * 48 * dt));
        slider.value = String(dialValue.toFixed(1));
      }
    }

    lockedFlash = Math.max(0, lockedFlash - dt * 2.1);
    missFlash = Math.max(0, missFlash - dt * 2.6);

    const b = BANDS[Math.min(bandIndex, BANDS.length - 1)];
    const diff = Math.abs(dialValue - b.target);
    const inSweetSpot = finished || diff <= b.tolerance;
    const closeness = finished ? 1 : Math.max(0, 1 - diff / 34);

    if (!finished && lockedFlash <= 0.1 && missFlash <= 0.1) {
      if (inSweetSpot) {
        statusEl.textContent = '✦ Harmonic Match! Press Space or Lock Frequency!';
        statusEl.style.color = '#17665c';
      } else {
        statusEl.textContent = b.subtitle;
        statusEl.style.color = '#4a2e16';
      }
    }

    if (ctx) {
      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep twilight glass backdrop
      const bg = ctx.createLinearGradient(0, 0, CSS_W, CSS_H);
      bg.addColorStop(0, '#171022');
      bg.addColorStop(0.5, '#241833');
      bg.addColorStop(1, '#15101e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CSS_W, CSS_H);

      // Subtle brass reticle grid
      ctx.strokeStyle = 'rgba(222, 184, 114, 0.13)';
      ctx.lineWidth = 1;
      for (let gx = 200; gx < CSS_W - 14; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, CSS_H - 14);
        ctx.stroke();
      }
      for (let gy = 26; gy < CSS_H - 14; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(192, gy);
        ctx.lineTo(CSS_W - 14, gy);
        ctx.stroke();
      }

      // Left side: Brass Clockwork Compass Dial
      const cx = 98;
      const cy = CSS_H * 0.5;
      const r = 74;

      // Outer brass bezel
      const bezelGrad = ctx.createRadialGradient(cx - 18, cy - 18, 12, cx, cy, r + 8);
      bezelGrad.addColorStop(0, '#f3d48c');
      bezelGrad.addColorStop(0.75, '#b88332');
      bezelGrad.addColorStop(1, '#684416');
      ctx.beginPath();
      ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // Inner dark glass face
      ctx.beginPath();
      ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
      ctx.fillStyle = inSweetSpot ? '#142d2f' : '#1b1428';
      ctx.fill();
      ctx.strokeStyle = inSweetSpot ? 'rgba(110, 248, 224, 0.75)' : 'rgba(218, 178, 108, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Compass tick marks
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const inner = i % 6 === 0 ? r - 15 : r - 10;
        ctx.strokeStyle = i % 6 === 0 ? 'rgba(244, 214, 142, 0.85)' : 'rgba(244, 214, 142, 0.35)';
        ctx.lineWidth = i % 6 === 0 ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
        ctx.lineTo(cx + Math.cos(ang) * (r - 4), cy + Math.sin(ang) * (r - 4));
        ctx.stroke();
      }

      // Target sweet-spot arc on dial
      const valToAngle = (v: number) => -Math.PI * 0.82 + (v / 100) * Math.PI * 1.64;
      const targA0 = valToAngle(Math.max(0, b.target - b.tolerance));
      const targA1 = valToAngle(Math.min(100, b.target + b.tolerance));
      ctx.beginPath();
      ctx.arc(cx, cy, r - 12, targA0, targA1);
      ctx.strokeStyle = inSweetSpot ? '#66f7e0' : 'rgba(210, 128, 255, 0.85)';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Violet target needle
      const targetAng = valToAngle(b.target);
      ctx.strokeStyle = 'rgba(214, 130, 255, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(targetAng) * (r - 18), cy + Math.sin(targetAng) * (r - 18));
      ctx.stroke();

      // Golden brass player needle
      const dialAng = valToAngle(dialValue);
      ctx.strokeStyle = inSweetSpot ? '#7cfce6' : '#ffd876';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(dialAng) * 14, cy - Math.sin(dialAng) * 14);
      ctx.lineTo(cx + Math.cos(dialAng) * (r - 12), cy + Math.sin(dialAng) * (r - 12));
      ctx.stroke();

      // Center brass pivot
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#f3d48c';
      ctx.fill();
      ctx.strokeStyle = '#5c3a14';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Right side: Harmonic Waveform Oscilloscope
      const sx = 196;
      const sw = CSS_W - sx - 18;
      const midY = CSS_H * 0.5;

      // Center baseline
      ctx.strokeStyle = 'rgba(222, 184, 114, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, midY);
      ctx.lineTo(sx + sw, midY);
      ctx.stroke();

      // Violet Memory-Woven Anomaly Wave (target)
      ctx.beginPath();
      for (let px = 0; px <= sw; px += 3) {
        const u = px / sw;
        const env = Math.sin(u * Math.PI);
        const y = midY + Math.sin(u * Math.PI * 2 * b.waveFreq - t * 3.4) * b.waveAmp * (0.45 + 0.55 * env);
        if (px === 0) ctx.moveTo(sx + px, y);
        else ctx.lineTo(sx + px, y);
      }
      ctx.strokeStyle = inSweetSpot ? 'rgba(130, 248, 232, 0.55)' : 'rgba(208, 120, 255, 0.88)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Golden Clockwork Tuning Wave (player)
      const playerFreq = b.waveFreq + (dialValue - b.target) * 0.055;
      const playerPhaseShift = (dialValue - b.target) * 0.08;
      ctx.beginPath();
      for (let px = 0; px <= sw; px += 3) {
        const u = px / sw;
        const env = Math.sin(u * Math.PI);
        const y =
          midY +
          Math.sin(u * Math.PI * 2 * playerFreq - t * 3.4 + playerPhaseShift) * b.waveAmp * (0.45 + 0.55 * env);
        if (px === 0) ctx.moveTo(sx + px, y);
        else ctx.lineTo(sx + px, y);
      }
      ctx.strokeStyle = inSweetSpot ? '#78ffea' : '#ffd872';
      ctx.lineWidth = inSweetSpot ? 3.5 : 2.6;
      ctx.stroke();

      // Resonance percentage readout in top-right of scope
      ctx.font = '700 12px Spectral, Georgia, serif';
      ctx.fillStyle = inSweetSpot ? '#7cfce6' : '#e6cf9e';
      ctx.textAlign = 'right';
      ctx.fillText(`Resonance: ${Math.round(closeness * 100)}%`, sx + sw - 4, 24);

      // Flash feedback overlays
      if (lockedFlash > 0) {
        ctx.fillStyle = `rgba(116, 252, 232, ${lockedFlash * 0.28})`;
        ctx.fillRect(0, 0, CSS_W, CSS_H);
      } else if (missFlash > 0) {
        ctx.fillStyle = `rgba(220, 68, 68, ${missFlash * 0.24})`;
        ctx.fillRect(0, 0, CSS_W, CSS_H);
      }

      ctx.restore();
    }

    rafId = requestAnimationFrame(render);
  };
  rafId = requestAnimationFrame(render);
}
