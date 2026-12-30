import { Howler } from 'howler';
import { audioManager } from './audio';
import { gameEvents } from './platform';
import type { PrototypeRealmId } from './types';

export interface DungeonPuzzleOptions {
  realmId: PrototypeRealmId;
  poiLabel: string;
  onSolved: () => void;
  onCancel?: () => void;
}

const MODAL_ID = 'dungeon-secret-puzzle-modal';

/** Play a gentle WebAudio harmonic tone without ever throwing if audio is locked/unavailable. */
function playPuzzleTone(freq: number, duration = 0.28, type: OscillatorType = 'triangle', volume = 0.14): void {
  try {
    const ctx = (Howler.ctx as AudioContext | undefined) ?? null;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  } catch {
    // Silent fallback when audio context is unavailable
  }
}

interface PuzzleTheme {
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  accentSoft: string;
}

function getPuzzleTheme(realmId: PrototypeRealmId): PuzzleTheme {
  switch (realmId) {
    case 'sagehollow_vault':
      return {
        eyebrow: 'Sagehollow Cavern • Hidden Seal',
        title: "Miner's Quartz Resonance",
        subtitle: 'Watch the four crystal prongs chime, then strike them in the same harmonic sequence.',
        accent: '#7b4fa3',
        accentSoft: 'rgba(123, 79, 163, 0.14)',
      };
    case 'briarwood_hollow':
      return {
        eyebrow: 'Briarwood Overgrown Hollow • Hidden Seal',
        title: 'Moonwell Vine Alignment',
        subtitle: 'Rotate each mossy rune-stone until the golden firefly vine flows unbroken from Lantern to Arch.',
        accent: '#3b6e4c',
        accentSoft: 'rgba(59, 110, 76, 0.14)',
      };
    case 'mossveil_catacomb':
      return {
        eyebrow: 'Mossveil Sunken Ruin • Hidden Seal',
        title: 'Tide-Carved Shell Reliquary',
        subtitle: 'Turn over the silver-rimmed tide-shells and match all four coastal rune pairs.',
        accent: '#2c6b78',
        accentSoft: 'rgba(44, 107, 120, 0.14)',
      };
    case 'tidal_shipwreck':
      return {
        eyebrow: 'Wreckshore Graveyard • Hidden Seal',
        title: "Smuggler's Brass Sextant",
        subtitle: 'Align the three brass dials to match the smuggler’s bearing from the Captain’s Log.',
        accent: '#9c621c',
        accentSoft: 'rgba(156, 98, 28, 0.14)',
      };
    case 'tidal_grotto':
      return {
        eyebrow: 'Tideglass Grotto • Hidden Seal',
        title: 'Singing Sea-Glass Chimes',
        subtitle: 'Strike the four hanging sea-glass panes in ascending order — longest (deepest) to shortest (highest).',
        accent: '#267782',
        accentSoft: 'rgba(38, 119, 130, 0.14)',
      };
    case 'tidal_beacon':
      return {
        eyebrow: 'Stormwatch Sea-Keep • Hidden Seal',
        title: "Storm-Keeper's Signal Braziers",
        subtitle: 'Clicking a beacon lens toggles it and its immediate neighbors. Ignite all five lenses to trip the latch.',
        accent: '#b45c1e',
        accentSoft: 'rgba(180, 92, 30, 0.14)',
      };
    case 'sunken_starwell':
    default:
      return {
        eyebrow: 'The Sunken Starwell • Hidden Seal',
        title: 'Tarnished Brass Orrery',
        subtitle: 'Trace the five astral star-nodes in meridian order to dissolve the obsidian seal.',
        accent: '#59428a',
        accentSoft: 'rgba(89, 66, 138, 0.15)',
      };
  }
}

/**
 * Opens a clean, storybook parchment-styled logic puzzle modal for a painted dungeon's hidden door.
 * Pauses player movement via `ui:dialogue-state` while open, supports Back/Cancel and Escape,
 * and invokes `onSolved` cleanly upon completion.
 */
export function openDungeonSecretPuzzleModal(opts: DungeonPuzzleOptions): void {
  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  const theme = getPuzzleTheme(opts.realmId);
  const timers: number[] = [];
  let closed = false;
  let solved = false;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!closed) fn();
    }, ms);
    timers.push(id);
  };

  const cleanupDomAndListeners = () => {
    closed = true;
    for (const id of timers) window.clearTimeout(id);
    timers.length = 0;
    window.removeEventListener('keydown', onKeyDown, true);
    overlay.remove();
  };

  const handleCancel = () => {
    if (closed) return;
    audioManager.playSfx('click');
    cleanupDomAndListeners();
    gameEvents.emit('ui:dialogue-state', false);
    opts.onCancel?.();
  };

  const handleSolved = (statusEl: HTMLElement, successText: string) => {
    if (closed || solved) return;
    solved = true;
    statusEl.textContent = successText;
    statusEl.style.color = '#2b5e36';
    statusEl.style.fontWeight = '700';
    playPuzzleTone(523.25, 0.22, 'triangle', 0.14);
    schedule(() => playPuzzleTone(659.25, 0.24, 'triangle', 0.14), 110);
    schedule(() => playPuzzleTone(783.99, 0.36, 'triangle', 0.16), 220);
    schedule(() => {
      cleanupDomAndListeners();
      // Keep movement paused briefly only if onSolved opens dialogue; otherwise resume cleanly
      gameEvents.emit('ui:dialogue-state', false);
      opts.onSolved();
    }, 580);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      handleCancel();
    }
  };

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', theme.title);
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2600;',
    'background:rgba(16,11,7,0.74);backdrop-filter:blur(2px);',
    'display:flex;align-items:center;justify-content:center;padding:16px;',
    'pointer-events:auto;',
  ].join('');

  // Clicking outside the parchment card backs out cleanly
  overlay.addEventListener('pointerdown', (e) => {
    if (e.target === overlay && !solved) {
      handleCancel();
    }
  });

  const panel = document.createElement('div');
  panel.className = 'parchment';
  panel.style.cssText = [
    'width:min(620px,95vw);max-height:90dvh;display:flex;flex-direction:column;',
    'background:radial-gradient(ellipse at 18% 12%,rgba(255,251,240,0.86),transparent 58%),linear-gradient(168deg,#f7eed8 0%,#ead8b1 62%,#dcc392 100%);',
    'border:2.5px solid #5c3d22;border-radius:12px;',
    'box-shadow:0 22px 54px rgba(10,6,2,0.68),inset 0 0 0 2px rgba(255,250,235,0.62),inset 0 0 22px rgba(108,76,38,0.22);',
    'color:#2a1e16;font-family:Spectral,Georgia,serif;overflow:hidden;',
  ].join('');
  overlay.appendChild(panel);

  // Header
  const header = document.createElement('div');
  header.style.cssText = [
    'padding:14px 18px 12px;border-bottom:1.5px solid rgba(92,61,34,0.28);',
    `background:linear-gradient(180deg,${theme.accentSoft},rgba(255,250,238,0.18));`,
    'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;',
  ].join('');

  const titleWrap = document.createElement('div');
  titleWrap.style.cssText = 'min-width:0;flex:1;';
  titleWrap.innerHTML = `
    <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${theme.accent};margin-bottom:2px;">${theme.eyebrow}</div>
    <div style="font-family:MedievalSharp,Georgia,serif;font-size:23px;line-height:1.15;color:#2a1a0e;">${theme.title}</div>
    <div style="font-size:14px;line-height:1.35;color:#4f3a28;margin-top:4px;">${theme.subtitle}</div>
  `;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.title = 'Back Out (Esc)';
  closeBtn.style.cssText = [
    'min-width:44px;min-height:44px;border-radius:8px;',
    'border:1.5px solid rgba(92,61,34,0.45);background:rgba(255,249,235,0.8);',
    'color:#4a2f1a;font-size:18px;font-weight:700;cursor:pointer;flex-shrink:0;',
  ].join('');
  closeBtn.addEventListener('click', handleCancel);
  header.appendChild(titleWrap);
  header.appendChild(closeBtn);
  panel.appendChild(header);

  // Body container
  const body = document.createElement('div');
  body.style.cssText = 'padding:16px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;align-items:center;';
  panel.appendChild(body);

  // Feedback status line
  const statusEl = document.createElement('div');
  statusEl.style.cssText = [
    'width:100%;text-align:center;font-size:14px;line-height:1.35;min-height:22px;',
    'color:#5c422c;padding:6px 10px;border-radius:6px;',
    'background:rgba(255,250,236,0.58);border:1px solid rgba(92,61,34,0.18);',
  ].join('');
  statusEl.textContent = 'Inspect the mechanism and align the seal.';

  // Footer with Back/Cancel + optional puzzle-specific Reset/Replay slot
  const footer = document.createElement('div');
  footer.style.cssText = [
    'padding:12px 18px;border-top:1.5px solid rgba(92,61,34,0.24);',
    'background:rgba(122,88,46,0.08);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;',
  ].join('');

  const leftFooter = document.createElement('div');
  leftFooter.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;';

  const backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.textContent = 'Back Out (Esc)';
  backBtn.style.cssText = [
    'min-height:44px;padding:8px 16px;border-radius:8px;cursor:pointer;',
    'border:1.5px solid #6b4728;background:linear-gradient(180deg,#f6ead0,#e2cb9d);',
    'color:#3a2414;font-family:Spectral,Georgia,serif;font-size:14.5px;font-weight:700;',
    'box-shadow:0 2px 4px rgba(32,18,6,0.14);',
  ].join('');
  backBtn.addEventListener('click', handleCancel);

  footer.appendChild(leftFooter);
  footer.appendChild(backBtn);
  panel.appendChild(footer);

  // Helper for secondary action button (Replay / Reset)
  const makeSecondaryBtn = (label: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = [
      'min-height:44px;padding:8px 14px;border-radius:8px;cursor:pointer;',
      `border:1.5px solid ${theme.accent};background:rgba(255,251,240,0.85);`,
      `color:${theme.accent};font-family:Spectral,Georgia,serif;font-size:14px;font-weight:700;`,
    ].join('');
    b.addEventListener('click', onClick);
    return b;
  };

  // Build the dungeon-specific puzzle inside `body`
  if (opts.realmId === 'sagehollow_vault') {
    buildSagehollowCrystalPuzzle(body, statusEl, leftFooter, makeSecondaryBtn, schedule, () =>
      handleSolved(statusEl, '✦ Pure crystal harmony! The northern stone slab grinds open!')
    );
  } else if (opts.realmId === 'briarwood_hollow') {
    buildBriarwoodVinePuzzle(body, statusEl, leftFooter, makeSecondaryBtn, () =>
      handleSolved(statusEl, '✦ Golden fireflies surge along the vines! The briar arch parts!')
    );
  } else if (opts.realmId === 'mossveil_catacomb') {
    buildMossveilShellMatchPuzzle(body, statusEl, leftFooter, makeSecondaryBtn, schedule, () =>
      handleSolved(statusEl, '✦ Every silver tide-rune awakens! The northern arch blazes open!')
    );
  } else if (opts.realmId === 'tidal_shipwreck') {
    buildWreckshoreCompassPuzzle(body, statusEl, leftFooter, makeSecondaryBtn, () =>
      handleSolved(statusEl, '✦ The brass pawl snaps free! The eastern bulkhead unlatches!')
    );
  } else if (opts.realmId === 'tidal_grotto') {
    buildTideglassChimePuzzle(body, statusEl, leftFooter, makeSecondaryBtn, () =>
      handleSolved(statusEl, '✦ Ascending sea-glass harmony! The northern prism veil dissolves!')
    );
  } else if (opts.realmId === 'tidal_beacon') {
    buildStormwatchBrazierPuzzle(body, statusEl, leftFooter, makeSecondaryBtn, () =>
      handleSolved(statusEl, '✦ All five signal lenses blaze! Counterweight chains hoist the iron grate!')
    );
  } else {
    buildStarwellOrreryPuzzle(body, statusEl, leftFooter, makeSecondaryBtn, () =>
      handleSolved(statusEl, '✦ Zenith constellation complete! The astral seal dissolves into starlight!')
    );
  }

  body.appendChild(statusEl);
  document.body.appendChild(overlay);
  window.addEventListener('keydown', onKeyDown, true);
  gameEvents.emit('ui:dialogue-state', true);
}

/* ───────────────────────── 1. SAGEHOLLOW CAVERN: CRYSTAL RESONANCE ───────────────────────── */
function buildSagehollowCrystalPuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  schedule: (fn: () => void, ms: number) => void,
  onWin: () => void
): void {
  const sequence = [0, 2, 1, 3];
  const crystals = [
    { roman: 'I', name: 'Deep Amethyst', color: '#7a49a5', glow: '#d2a6ff', freq: 293.66 },
    { roman: 'II', name: 'Amber Quartz', color: '#c48324', glow: '#ffe08a', freq: 349.23 },
    { roman: 'III', name: 'Rose Crystal', color: '#b55675', glow: '#ffb8cf', freq: 440.0 },
    { roman: 'IV', name: 'Pale Quartz', color: '#3b8d99', glow: '#9ef2ff', freq: 523.25 },
  ];

  let step = 0;
  let playingDemo = false;

  const progressRow = document.createElement('div');
  progressRow.style.cssText = 'display:flex;gap:10px;align-items:center;justify-content:center;';
  const pips: HTMLDivElement[] = [];
  for (let i = 0; i < sequence.length; i++) {
    const pip = document.createElement('div');
    pip.style.cssText =
      'width:28px;height:28px;border-radius:50%;border:2px solid #7d5b3a;background:rgba(255,250,236,0.65);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#6d5137;transition:all 0.2s;';
    pip.textContent = String(i + 1);
    progressRow.appendChild(pip);
    pips.push(pip);
  }
  body.appendChild(progressRow);

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(92px,1fr));gap:12px;width:100%;max-width:480px;';
  const btns: HTMLButtonElement[] = [];

  const pulseCrystal = (idx: number, ms = 360) => {
    const btn = btns[idx];
    const c = crystals[idx];
    if (!btn) return;
    playPuzzleTone(c.freq, 0.34, 'sine', 0.16);
    btn.style.transform = 'scale(1.07)';
    btn.style.boxShadow = `0 0 22px ${c.glow}, inset 0 0 14px rgba(255,255,255,0.72)`;
    btn.style.borderColor = '#fff4c4';
    schedule(() => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 4px 10px rgba(24,14,6,0.22)';
      btn.style.borderColor = '#5c3d22';
    }, ms);
  };

  const updatePips = () => {
    for (let i = 0; i < pips.length; i++) {
      const done = i < step;
      pips[i].style.background = done ? '#7a49a5' : 'rgba(255,250,236,0.65)';
      pips[i].style.borderColor = done ? '#4b286b' : '#7d5b3a';
      pips[i].style.color = done ? '#fff8e8' : '#6d5137';
      pips[i].textContent = done ? '✓' : String(i + 1);
    }
  };

  const playDemo = () => {
    if (playingDemo) return;
    playingDemo = true;
    step = 0;
    updatePips();
    statusEl.textContent = 'Listen & watch the quartz resonance sequence...';
    statusEl.style.color = '#5c422c';
    sequence.forEach((crystalIdx, i) => {
      schedule(() => pulseCrystal(crystalIdx, 360), 280 + i * 520);
    });
    schedule(() => {
      playingDemo = false;
      statusEl.textContent = 'Your turn! Tap the 4 crystal prongs in the same order.';
    }, 280 + sequence.length * 520 + 120);
  };

  crystals.forEach((c, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = [
      'min-height:112px;padding:10px 8px;border-radius:12px;cursor:pointer;',
      `background:linear-gradient(175deg,${c.glow} 0%,${c.color} 100%);`,
      'border:2px solid #5c3d22;color:#fffaf0;display:flex;flex-direction:column;',
      'align-items:center;justify-content:center;gap:6px;transition:transform 0.14s,box-shadow 0.14s;',
      'box-shadow:0 4px 10px rgba(24,14,6,0.22);text-shadow:0 1px 3px rgba(0,0,0,0.65);',
    ].join('');
    btn.innerHTML = `
      <span style="font-size:24px;line-height:1;">◆</span>
      <span style="font-family:MedievalSharp,Georgia,serif;font-size:19px;">${c.roman}</span>
      <span style="font-size:11.5px;font-weight:700;line-height:1.15;">${c.name}</span>
    `;
    btn.addEventListener('click', () => {
      if (playingDemo) return;
      pulseCrystal(idx, 280);
      if (idx === sequence[step]) {
        step += 1;
        updatePips();
        if (step >= sequence.length) {
          onWin();
        } else {
          statusEl.textContent = `Resonance holds! (${step}/${sequence.length})`;
          statusEl.style.color = '#3b6e4c';
        }
      } else {
        step = 0;
        updatePips();
        playPuzzleTone(170, 0.25, 'sawtooth', 0.08);
        statusEl.textContent = 'Discordant chime — progress reset. Tap "Replay Sequence" to see it again.';
        statusEl.style.color = '#8f2222';
      }
    });
    btns.push(btn);
    grid.appendChild(btn);
  });

  body.appendChild(grid);
  leftFooter.appendChild(makeSecondaryBtn('Replay Sequence', playDemo));
  schedule(playDemo, 260);
}

/* ───────────────────────── 2. BRIARWOOD HOLLOW: VINE RUNE ALIGNMENT ───────────────────────── */
function buildBriarwoodVinePuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  onWin: () => void
): void {
  const initialAngles = [90, 180, 270, 90];
  const angles = [...initialAngles];
  const labels = ['Root', 'Fern', 'Dew', 'Moon'];

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;width:100%;';

  const makeEndpoint = (icon: string, text: string) => {
    const el = document.createElement('div');
    el.style.cssText =
      'padding:8px 10px;border-radius:8px;background:rgba(59,110,76,0.16);border:1.5px solid #3b6e4c;text-align:center;min-width:64px;';
    el.innerHTML = `<div style="font-size:20px;line-height:1;">${icon}</div><div style="font-size:11px;font-weight:700;color:#274c33;margin-top:2px;">${text}</div>`;
    return el;
  };

  row.appendChild(makeEndpoint('🏮', 'Lantern'));

  const tileEls: HTMLButtonElement[] = [];

  const renderTiles = () => {
    let alignedCount = 0;
    angles.forEach((deg, idx) => {
      const aligned = deg % 180 === 0;
      if (aligned) alignedCount += 1;
      const btn = tileEls[idx];
      if (!btn) return;
      btn.style.borderColor = aligned ? '#c9922c' : '#5e4a34';
      btn.style.background = aligned
        ? 'radial-gradient(circle, rgba(255,244,196,0.95) 0%, rgba(190,224,174,0.85) 100%)'
        : 'linear-gradient(160deg,#e4d5b4,#ccb68c)';
      btn.style.boxShadow = aligned ? '0 0 14px rgba(201,146,44,0.45)' : '0 3px 8px rgba(24,16,8,0.18)';
      const svg = btn.querySelector('svg');
      if (svg) {
        svg.style.transform = `rotate(${deg}deg)`;
        const line = svg.querySelector('path');
        if (line) line.setAttribute('stroke', aligned ? '#b87d14' : '#426b48');
      }
      const badge = btn.querySelector('.vine-state');
      if (badge) badge.textContent = aligned ? '✦ Aligned' : 'Rotate';
    });

    if (alignedCount === angles.length) {
      onWin();
    } else {
      statusEl.textContent = `Vine conduits aligned: ${alignedCount} / ${angles.length}. Click stones to rotate 90°.`;
      statusEl.style.color = '#4a3728';
    }
  };

  labels.forEach((name, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = [
      'width:92px;min-height:106px;padding:8px 6px;border-radius:12px;cursor:pointer;',
      'border:2px solid #5e4a34;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;',
      'transition:all 0.18s;',
    ].join('');
    btn.innerHTML = `
      <span style="font-size:11.5px;font-weight:700;color:#352516;">${name}</span>
      <svg width="56" height="56" viewBox="0 0 56 56" style="transition:transform 0.2s ease;">
        <circle cx="28" cy="28" r="24" fill="rgba(59,110,76,0.10)" stroke="#5c4630" stroke-width="1.5" stroke-dasharray="3 3"/>
        <path d="M 4 28 Q 16 20 28 28 T 52 28" fill="none" stroke="#426b48" stroke-width="5.5" stroke-linecap="round"/>
        <circle cx="28" cy="28" r="5" fill="#e9bf5e" stroke="#6b4522" stroke-width="1.5"/>
      </svg>
      <span class="vine-state" style="font-size:11px;font-weight:700;color:#4a5d3d;">Rotate</span>
    `;
    btn.addEventListener('click', () => {
      angles[idx] = (angles[idx] + 90) % 360;
      playPuzzleTone(angles[idx] % 180 === 0 ? 493.88 : 329.63, 0.16, 'triangle', 0.12);
      renderTiles();
    });
    tileEls.push(btn);
    row.appendChild(btn);
  });

  row.appendChild(makeEndpoint('🌿', 'Briar Arch'));
  body.appendChild(row);
  leftFooter.appendChild(
    makeSecondaryBtn('Reset Stones', () => {
      audioManager.playSfx('click');
      for (let i = 0; i < angles.length; i++) angles[i] = initialAngles[i];
      renderTiles();
    })
  );
  renderTiles();
}

/* ───────────────────────── 3. MOSSVEIL RUIN: TIDE-CARVED SHELL MATCHING ───────────────────────── */
function buildMossveilShellMatchPuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  schedule: (fn: () => void, ms: number) => void,
  onWin: () => void
): void {
  const symbols = [
    { key: 'crescent', glyph: '☾', label: 'Crescent' },
    { key: 'nautilus', glyph: '🐚', label: 'Nautilus' },
    { key: 'starlight', glyph: '✦', label: 'Starlight' },
    { key: 'sigil', glyph: '❖', label: 'Tide Sigil' },
  ];

  let deck: Array<(typeof symbols)[number]> = [];
  let revealed: boolean[] = [];
  let matched: boolean[] = [];
  let openIndices: number[] = [];
  let locked = false;

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(4,minmax(88px,1fr));gap:10px;width:100%;max-width:440px;';
  body.appendChild(grid);

  const setup = () => {
    deck = [...symbols, ...symbols].sort(() => Math.random() - 0.5);
    revealed = new Array(deck.length).fill(false);
    matched = new Array(deck.length).fill(false);
    openIndices = [];
    locked = false;
    statusEl.textContent = 'Flip two silver tide-shells to match all 4 coastal rune pairs.';
    statusEl.style.color = '#4a3728';
    render();
  };

  const render = () => {
    grid.innerHTML = '';
    const matchedPairs = matched.filter(Boolean).length / 2;
    deck.forEach((card, idx) => {
      const isFaceUp = revealed[idx] || matched[idx];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = [
        'min-height:92px;padding:8px 6px;border-radius:10px;cursor:pointer;',
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;',
        'transition:all 0.16s;',
        matched[idx]
          ? 'background:linear-gradient(165deg,#d8f4f7,#9fd6de);border:2px solid #2c6b78;box-shadow:0 0 12px rgba(72,174,194,0.45);'
          : isFaceUp
            ? 'background:linear-gradient(165deg,#fffbf0,#ecdcb8);border:2px solid #c9922c;'
            : 'background:linear-gradient(165deg,#45626b,#2c444d);border:2px solid #1f333a;color:#d6eef2;',
      ].join('');
      if (isFaceUp) {
        btn.innerHTML = `
          <span style="font-size:26px;line-height:1;color:#214e59;">${card.glyph}</span>
          <span style="font-size:11.5px;font-weight:700;color:#274750;">${card.label}</span>
        `;
      } else {
        btn.innerHTML = `
          <span style="font-size:22px;line-height:1;opacity:0.85;">◈</span>
          <span style="font-size:10.5px;letter-spacing:0.04em;opacity:0.8;">Tide Shell</span>
        `;
      }
      btn.addEventListener('click', () => {
        if (locked || revealed[idx] || matched[idx]) return;
        revealed[idx] = true;
        openIndices.push(idx);
        playPuzzleTone(392 + idx * 18, 0.14, 'sine', 0.11);
        render();

        if (openIndices.length === 2) {
          const [a, b] = openIndices;
          if (deck[a].key === deck[b].key) {
            matched[a] = true;
            matched[b] = true;
            openIndices = [];
            playPuzzleTone(587.33, 0.22, 'triangle', 0.14);
            const nowMatched = matched.filter(Boolean).length / 2;
            if (nowMatched === symbols.length) {
              render();
              onWin();
            } else {
              statusEl.textContent = `Rune pair matched! (${nowMatched}/${symbols.length})`;
              statusEl.style.color = '#2c6b78';
              render();
            }
          } else {
            locked = true;
            statusEl.textContent = 'Not a match — listen to the tide and try again.';
            statusEl.style.color = '#7c4728';
            schedule(() => {
              revealed[a] = false;
              revealed[b] = false;
              openIndices = [];
              locked = false;
              render();
            }, 640);
          }
        }
      });
      grid.appendChild(btn);
    });
    if (matchedPairs === 0 && openIndices.length === 0) {
      statusEl.textContent = 'Flip two silver tide-shells to match all 4 coastal rune pairs.';
    }
  };

  leftFooter.appendChild(
    makeSecondaryBtn('Shuffle Shells', () => {
      audioManager.playSfx('click');
      setup();
    })
  );
  setup();
}

/* ───────────────────────── 4. WRECKSHORE GRAVEYARD: SMUGGLER'S COMPASS LOCK ───────────────────────── */
function buildWreckshoreCompassPuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  onWin: () => void
): void {
  const clueBox = document.createElement('div');
  clueBox.style.cssText = [
    'width:100%;padding:10px 14px;border-radius:8px;',
    'background:rgba(156,98,28,0.11);border:1.5px dashed rgba(124,74,20,0.48);',
    'font-style:italic;font-size:14px;line-height:1.4;color:#3d2511;text-align:center;',
  ].join('');
  clueBox.innerHTML =
    '“Captain’s Log Margin: Turn the brass sextant <strong>East</strong> toward the hidden cove, on the <strong>Rising</strong> tide, beneath the <strong>Lantern</strong> star.”';
  body.appendChild(clueBox);

  const dials = [
    { name: 'Bearing', options: ['North', 'East', 'South', 'West'], icons: ['↑', '→', '↓', '←'], target: 1, current: 0 },
    { name: 'Tide', options: ['Ebb', 'Slack', 'Rising', 'Flood'], icons: ['〰', '—', '🌊', '🌀'], target: 2, current: 0 },
    { name: 'Star Key', options: ['Anchor', 'Crown', 'Lantern', 'Gull'], icons: ['⚓', '♛', '✦', '🕊'], target: 2, current: 0 },
  ];

  const row = document.createElement('div');
  row.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(118px,1fr));gap:12px;width:100%;max-width:460px;';
  body.appendChild(row);

  const render = () => {
    row.innerHTML = '';
    let matchedCount = 0;
    dials.forEach((d) => {
      const ok = d.current === d.target;
      if (ok) matchedCount += 1;
      const card = document.createElement('button');
      card.type = 'button';
      card.style.cssText = [
        'min-height:126px;padding:12px 10px;border-radius:12px;cursor:pointer;',
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;',
        'transition:all 0.16s;',
        ok
          ? 'background:linear-gradient(170deg,#fff3cc,#e7c270);border:2.5px solid #9c621c;box-shadow:0 0 14px rgba(201,146,44,0.45);'
          : 'background:linear-gradient(170deg,#f5e7c9,#d9be8d);border:2px solid #6b4728;',
      ].join('');
      card.innerHTML = `
        <span style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b4728;">${d.name}</span>
        <span style="font-size:28px;line-height:1;color:#3d2410;">${d.icons[d.current]}</span>
        <span style="font-family:MedievalSharp,Georgia,serif;font-size:18px;color:#2a1a0e;">${d.options[d.current]}</span>
        <span style="font-size:11px;color:${ok ? '#2b5e36' : '#6d5742'};font-weight:700;">${ok ? '✦ Latched' : 'Tap to Turn'}</span>
      `;
      card.addEventListener('click', () => {
        d.current = (d.current + 1) % d.options.length;
        playPuzzleTone(d.current === d.target ? 523.25 : 261.63, 0.14, 'triangle', 0.12);
        render();
      });
      row.appendChild(card);
    });

    if (matchedCount === dials.length) {
      onWin();
    } else {
      statusEl.textContent = `Brass dials aligned: ${matchedCount} / ${dials.length}. Tap each dial to step its ring.`;
      statusEl.style.color = '#4a3728';
    }
  };

  leftFooter.appendChild(
    makeSecondaryBtn('Reset Dials', () => {
      audioManager.playSfx('click');
      dials.forEach((d) => {
        d.current = 0;
      });
      render();
    })
  );
  render();
}

/* ───────────────────────── 5. TIDEGLASS GROTTO: PRISM-BELL CHIME ORDER ───────────────────────── */
function buildTideglassChimePuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  onWin: () => void
): void {
  // Arranged visually out of order; player must click orderRank 0 -> 1 -> 2 -> 3 (longest to shortest!)
  const panes = [
    { orderRank: 2, label: 'Aquamarine', heightPx: 92, color: '#45b8b0', glow: '#a8fff6', freq: 523.25 },
    { orderRank: 0, label: 'Deep Indigo', heightPx: 142, color: '#2f5885', glow: '#9ecbff', freq: 261.63 },
    { orderRank: 3, label: 'Sunlit Pearl', heightPx: 68, color: '#78c9d6', glow: '#e0fbff', freq: 659.25 },
    { orderRank: 1, label: 'Ocean Teal', heightPx: 118, color: '#298a91', glow: '#8cf0f5', freq: 392.0 },
  ];

  let nextExpected = 0;

  const rack = document.createElement('div');
  rack.style.cssText = [
    'width:100%;max-width:460px;padding:14px 16px 12px;border-radius:10px;',
    'background:linear-gradient(180deg,rgba(38,119,130,0.14),rgba(255,252,240,0.4));',
    'border:1.5px solid rgba(38,119,130,0.34);',
    'display:flex;align-items:flex-start;justify-content:space-around;gap:12px;min-height:178px;',
  ].join('');
  body.appendChild(rack);

  const render = () => {
    rack.innerHTML = '';
    panes.forEach((p) => {
      const struck = p.orderRank < nextExpected;
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;';

      const paneBtn = document.createElement('button');
      paneBtn.type = 'button';
      paneBtn.style.cssText = [
        `width:100%;max-width:86px;height:${p.heightPx}px;border-radius:6px 6px 14px 14px;cursor:pointer;`,
        `background:linear-gradient(180deg,${p.glow} 0%,${p.color} 100%);`,
        `border:2px solid ${struck ? '#fff5c4' : '#244d54'};`,
        `box-shadow:${struck ? `0 0 18px ${p.glow}` : '0 4px 10px rgba(16,42,48,0.22)'};`,
        'color:#ffffff;font-weight:700;font-size:14px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:8px;',
        'text-shadow:0 1px 3px rgba(0,0,0,0.65);transition:all 0.16s;',
      ].join('');
      paneBtn.textContent = struck ? '✦' : '♪';

      paneBtn.addEventListener('click', () => {
        if (struck) return;
        if (p.orderRank === nextExpected) {
          playPuzzleTone(p.freq, 0.4, 'sine', 0.16);
          nextExpected += 1;
          render();
          if (nextExpected >= panes.length) {
            onWin();
          } else {
            statusEl.textContent = `Pure sea-glass chime! (${nextExpected}/${panes.length} struck in ascending order)`;
            statusEl.style.color = '#267782';
          }
        } else {
          playPuzzleTone(165, 0.24, 'sawtooth', 0.08);
          nextExpected = 0;
          statusEl.textContent = 'Out of order — begin with the longest sea-glass pane and climb to the shortest.';
          statusEl.style.color = '#8f2222';
          render();
        }
      });

      const cap = document.createElement('span');
      cap.style.cssText = 'font-size:11.5px;font-weight:700;color:#274750;text-align:center;';
      cap.textContent = p.label;

      wrap.appendChild(paneBtn);
      wrap.appendChild(cap);
      rack.appendChild(wrap);
    });
  };

  leftFooter.appendChild(
    makeSecondaryBtn('Reset Chimes', () => {
      audioManager.playSfx('click');
      nextExpected = 0;
      statusEl.textContent = 'Strike the four panes from longest (deepest) to shortest (brightest).';
      statusEl.style.color = '#4a3728';
      render();
    })
  );
  statusEl.textContent = 'Strike the four panes from longest (deepest) to shortest (brightest).';
  render();
}

/* ───────────────────────── 6. STORMWATCH SEA-KEEP: BEACON BRAZIER RELAY ───────────────────────── */
function buildStormwatchBrazierPuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  onWin: () => void
): void {
  // Guaranteed 3-click solution from [false, true, false, true, false]: click lenses 1, 3, and 5!
  const initialState = [false, true, false, true, false];
  const lit = [...initialState];

  const row = document.createElement('div');
  row.style.cssText = 'display:grid;grid-template-columns:repeat(5,minmax(68px,1fr));gap:10px;width:100%;max-width:480px;';
  body.appendChild(row);

  const render = () => {
    row.innerHTML = '';
    const count = lit.filter(Boolean).length;
    lit.forEach((isLit, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = [
        'min-height:108px;padding:10px 6px;border-radius:12px;cursor:pointer;',
        'display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;',
        'transition:all 0.16s;',
        isLit
          ? 'background:radial-gradient(circle at 50% 38%,#fff6c4 0%,#f0a236 62%,#b45c1e 100%);border:2px solid #7d360d;box-shadow:0 0 18px rgba(240,162,54,0.62);color:#3a1804;'
          : 'background:linear-gradient(170deg,#524942,#352e29);border:2px solid #241e1a;color:#d6c7b4;',
      ].join('');
      btn.innerHTML = `
        <span style="font-size:26px;line-height:1;">${isLit ? '🔥' : '○'}</span>
        <span style="font-family:MedievalSharp,Georgia,serif;font-size:14px;">Lens ${idx + 1}</span>
        <span style="font-size:10.5px;font-weight:700;">${isLit ? 'Lit' : 'Dark'}</span>
      `;
      btn.addEventListener('click', () => {
        lit[idx] = !lit[idx];
        if (idx > 0) lit[idx - 1] = !lit[idx - 1];
        if (idx < lit.length - 1) lit[idx + 1] = !lit[idx + 1];
        playPuzzleTone(lit[idx] ? 440 : 246.94, 0.16, 'triangle', 0.12);
        render();
      });
      row.appendChild(btn);
    });

    if (count === lit.length) {
      onWin();
    } else {
      statusEl.textContent = `Beacon lenses ignited: ${count} / ${lit.length}. Each click toggles its neighbors too.`;
      statusEl.style.color = '#4a3728';
    }
  };

  leftFooter.appendChild(
    makeSecondaryBtn('Reset Lenses', () => {
      audioManager.playSfx('click');
      for (let i = 0; i < lit.length; i++) lit[i] = initialState[i];
      render();
    })
  );
  render();
}

/* ───────────────────────── 7. THE SUNKEN STARWELL: ASTRAL STAR-NODE ORRERY ───────────────────────── */
function buildStarwellOrreryPuzzle(
  body: HTMLElement,
  statusEl: HTMLElement,
  leftFooter: HTMLElement,
  makeSecondaryBtn: (label: string, onClick: () => void) => HTMLButtonElement,
  onWin: () => void
): void {
  const clue = document.createElement('div');
  clue.style.cssText = [
    'width:100%;padding:9px 12px;border-radius:8px;',
    'background:rgba(89,66,138,0.12);border:1.5px dashed rgba(89,66,138,0.42);',
    'font-size:13.5px;line-height:1.4;color:#2f2247;text-align:center;',
  ].join('');
  clue.innerHTML =
    'Meridian Inscription: Connect <strong>Zenith</strong> → <strong>Dawn</strong> → <strong>Dusk</strong> → <strong>Nadir</strong> → <strong>Heart-Star</strong>.';
  body.appendChild(clue);

  const nodes = [
    { id: 'zenith', label: 'Zenith', x: 160, y: 34, freq: 329.63 },
    { id: 'dawn', label: 'Dawn', x: 278, y: 120, freq: 392.0 },
    { id: 'dusk', label: 'Dusk', x: 42, y: 120, freq: 440.0 },
    { id: 'nadir', label: 'Nadir', x: 160, y: 206, freq: 523.25 },
    { id: 'heart', label: 'Heart-Star', x: 160, y: 120, freq: 659.25 },
  ];
  const targetOrder = ['zenith', 'dawn', 'dusk', 'nadir', 'heart'];
  let path: string[] = [];

  const board = document.createElement('div');
  board.style.cssText = [
    'position:relative;width:320px;height:240px;border-radius:14px;',
    'background:radial-gradient(circle at 50% 50%,#282042 0%,#151026 78%,#0e0a1a 100%);',
    'border:2.5px solid #8a6d3b;box-shadow:inset 0 0 26px rgba(140,110,210,0.28),0 6px 18px rgba(12,8,20,0.42);',
  ].join('');
  body.appendChild(board);

  const render = () => {
    board.innerHTML = '';

    // SVG rings & golden constellation beams
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '320');
    svg.setAttribute('height', '240');
    svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;';

    const ringOuter = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    ringOuter.setAttribute('cx', '160');
    ringOuter.setAttribute('cy', '120');
    ringOuter.setAttribute('r', '96');
    ringOuter.setAttribute('fill', 'none');
    ringOuter.setAttribute('stroke', 'rgba(218,184,108,0.32)');
    ringOuter.setAttribute('stroke-width', '1.5');
    ringOuter.setAttribute('stroke-dasharray', '4 4');
    svg.appendChild(ringOuter);

    for (let i = 1; i < path.length; i++) {
      const a = nodes.find((n) => n.id === path[i - 1]);
      const b = nodes.find((n) => n.id === path[i]);
      if (!a || !b) continue;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(a.x));
      line.setAttribute('y1', String(a.y));
      line.setAttribute('x2', String(b.x));
      line.setAttribute('y2', String(b.y));
      line.setAttribute('stroke', '#ffe28a');
      line.setAttribute('stroke-width', '3');
      line.setAttribute('stroke-linecap', 'round');
      svg.appendChild(line);
    }
    board.appendChild(svg);

    nodes.forEach((node) => {
      const activeIdx = path.indexOf(node.id);
      const isLit = activeIdx >= 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = [
        `position:absolute;left:${node.x - 24}px;top:${node.y - 24}px;width:48px;height:48px;`,
        'border-radius:50%;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;',
        'transition:all 0.16s;',
        isLit
          ? 'background:radial-gradient(circle,#fff9d6,#e6b84c);border:2px solid #ffffff;box-shadow:0 0 18px #ffe28a;color:#2b1908;'
          : 'background:radial-gradient(circle,#43346b,#241b3d);border:2px solid #a98e56;color:#f2e4c4;',
      ].join('');
      btn.innerHTML = `<span style="font-size:18px;line-height:1;">★</span><span style="font-size:9px;font-weight:700;line-height:1;">${node.label}</span>`;
      btn.addEventListener('click', () => {
        if (isLit) return;
        const expectedId = targetOrder[path.length];
        if (node.id === expectedId) {
          path.push(node.id);
          playPuzzleTone(node.freq, 0.3, 'sine', 0.14);
          render();
          if (path.length === targetOrder.length) {
            onWin();
          } else {
            statusEl.textContent = `Starlight ray locked! (${path.length}/${targetOrder.length} nodes aligned)`;
            statusEl.style.color = '#4a3575';
          }
        } else {
          playPuzzleTone(165, 0.22, 'sawtooth', 0.08);
          path = [];
          statusEl.textContent = 'The meridian slipped — trace Zenith → Dawn → Dusk → Nadir → Heart-Star.';
          statusEl.style.color = '#8f2222';
          render();
        }
      });
      board.appendChild(btn);
    });
  };

  leftFooter.appendChild(
    makeSecondaryBtn('Reset Orrery', () => {
      audioManager.playSfx('click');
      path = [];
      statusEl.textContent = 'Click Zenith first to begin tracing the star-path.';
      statusEl.style.color = '#4a3728';
      render();
    })
  );
  statusEl.textContent = 'Click Zenith first to begin tracing the star-path.';
  render();
}
