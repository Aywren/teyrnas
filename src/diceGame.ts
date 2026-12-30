import { audioManager } from './audio';
import { gameEvents } from './platform';
import { gameStore } from './state';

type WagerAmount = 0 | 10 | 25;

interface RollEvaluation {
  dice: [number, number, number];
  sum: number;
  bonus: number;
  total: number;
  badge: string | null;
}

let stylesInjected = false;
let dieSvgCounter = 0;

function injectDiceStyles(): void {
  if (stylesInjected) return;
  stylesInjected = true;
  const style = document.createElement('style');
  style.id = 'orion-dice-styles';
  style.textContent = `
    .dice-modal-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9400;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
      background: radial-gradient(circle at 50% 44%, rgba(34, 19, 10, 0.72), rgba(13, 7, 4, 0.89));
      backdrop-filter: blur(4px);
      font-family: 'Spectral', Georgia, serif;
      color: #2b190f;
    }

    .dice-modal-card {
      position: relative;
      width: min(740px, 96vw);
      max-height: 93dvh;
      overflow-y: auto;
      overflow-x: hidden;
      background:
        radial-gradient(circle at 14% 12%, rgba(255, 248, 226, 0.94), transparent 50%),
        radial-gradient(circle at 86% 88%, rgba(218, 184, 128, 0.78), transparent 55%),
        repeating-linear-gradient(
          0deg,
          rgba(128, 88, 44, 0.025) 0px,
          rgba(128, 88, 44, 0.025) 2px,
          transparent 2px,
          transparent 7px
        ),
        linear-gradient(162deg, #f8edd4 0%, #ebd8b2 50%, #ddc28e 100%);
      border: 4px solid #5a371b;
      border-radius: 16px;
      box-shadow:
        0 22px 54px rgba(8, 4, 1, 0.78),
        0 0 0 1px rgba(215, 173, 104, 0.45),
        inset 0 0 0 2px rgba(255, 247, 224, 0.7),
        inset 0 0 0 6px rgba(108, 69, 32, 0.16),
        inset 0 0 42px rgba(124, 78, 32, 0.28);
      padding: 18px 22px 20px;
      box-sizing: border-box;
    }

    .dice-corner-ornament {
      position: absolute;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 13px;
      color: rgba(124, 78, 34, 0.55);
      pointer-events: none;
      user-select: none;
      line-height: 1;
    }
    .dice-corner-ornament.tl { top: 8px; left: 10px; }
    .dice-corner-ornament.tr { top: 8px; right: 10px; }
    .dice-corner-ornament.bl { bottom: 8px; left: 10px; }
    .dice-corner-ornament.br { bottom: 8px; right: 10px; }

    .dice-fx-layer {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
      z-index: 20;
      border-radius: 12px;
    }

    .dice-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      border-bottom: 2px solid rgba(104, 66, 30, 0.32);
      padding-bottom: 12px;
      margin-bottom: 12px;
    }
    .dice-title-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .dice-portrait {
      width: 56px;
      height: 56px;
      border-radius: 11px;
      border: 2.5px solid #6f451e;
      object-fit: cover;
      background: #2b1a10;
      box-shadow: 0 3px 10px rgba(32, 16, 6, 0.36), inset 0 0 0 1px rgba(255, 240, 200, 0.35);
      flex-shrink: 0;
    }
    .dice-title {
      margin: 0;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: clamp(20px, 2.8vw, 26px);
      color: #4a1c12;
      letter-spacing: 0.4px;
      line-height: 1.12;
      text-shadow: 0 1px 0 rgba(255, 248, 228, 0.75);
    }
    .dice-subtitle {
      margin: 3px 0 0;
      font-size: 14px;
      color: #623f21;
      font-style: italic;
    }
    .dice-coin-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 15px;
      color: #4a2909;
      background: linear-gradient(180deg, #fff5d4 0%, #eccb7d 100%);
      border: 2px solid #8a5e22;
      border-radius: 999px;
      padding: 6px 14px;
      white-space: nowrap;
      box-shadow: 0 2px 6px rgba(56, 32, 8, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.8);
      transition: transform 0.22s ease, box-shadow 0.22s ease;
    }
    .dice-coin-pill.coin-flash-win {
      transform: scale(1.09);
      box-shadow: 0 0 16px rgba(244, 196, 66, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.9);
    }
    .dice-coin-pill.coin-flash-loss {
      transform: scale(0.96);
    }

    .dice-controls-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px 14px;
      background: rgba(255, 250, 236, 0.58);
      border: 1.5px solid rgba(117, 78, 39, 0.35);
      border-radius: 10px;
      padding: 9px 12px;
      margin-bottom: 14px;
      box-shadow: inset 0 1px 4px rgba(90, 56, 22, 0.08);
    }
    .dice-rules {
      font-size: 13.5px;
      line-height: 1.38;
      color: #4c311c;
      flex: 1 1 240px;
    }
    .dice-rules strong {
      color: #6b2415;
    }
    .dice-wager-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .dice-wager-label {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 14px;
      color: #4d2c14;
      margin-right: 2px;
    }
    .dice-wager-btn {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 13.5px;
      padding: 6px 12px;
      min-height: 36px;
      border-radius: 8px;
      border: 2px solid #7d532b;
      background: linear-gradient(180deg, #faf0d7, #ead4a6);
      color: #3a2211;
      cursor: pointer;
      transition: transform 0.12s ease, background 0.15s ease, box-shadow 0.15s ease;
    }
    .dice-wager-btn:hover:not(:disabled) {
      background: linear-gradient(180deg, #fff6de, #f3dfae);
      transform: translateY(-1px);
    }
    .dice-wager-btn.active {
      background: linear-gradient(180deg, #98281f, #6b1711);
      color: #fff6df;
      border-color: #47100c;
      box-shadow: 0 2px 7px rgba(74, 18, 12, 0.38), inset 0 1px 0 rgba(255, 220, 195, 0.25);
    }
    .dice-wager-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }

    /* Oak & Hearth-Felt Tabletop Surface */
    .dice-table-surface {
      position: relative;
      background:
        radial-gradient(ellipse at 50% 0%, rgba(255, 196, 108, 0.14), transparent 62%),
        repeating-linear-gradient(
          90deg,
          rgba(42, 22, 10, 0.16) 0px,
          rgba(42, 22, 10, 0.16) 2px,
          transparent 2px,
          transparent 18px
        ),
        linear-gradient(180deg, #5d391e 0%, #482a14 52%, #3a200f 100%);
      border: 3px solid #351d0d;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 13px;
      box-shadow:
        inset 0 3px 14px rgba(12, 6, 2, 0.65),
        inset 0 0 0 1px rgba(236, 190, 122, 0.22),
        0 4px 12px rgba(32, 16, 6, 0.25);
    }

    .dice-board {
      position: relative;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      align-items: stretch;
    }
    .dice-vs-medallion {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 4;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.5px;
      color: #48250b;
      background: radial-gradient(circle at 35% 30%, #fff2c4, #cfa04e 72%, #8e5f1e 100%);
      border: 2px solid #4a2a0e;
      box-shadow: 0 3px 8px rgba(10, 4, 1, 0.6), inset 0 1px 0 rgba(255, 250, 224, 0.85);
      pointer-events: none;
    }

    @media (max-width: 580px) {
      .dice-board {
        grid-template-columns: 1fr;
        gap: 10px;
      }
      .dice-vs-medallion {
        display: none;
      }
      .dice-modal-card {
        padding: 14px 14px 16px;
      }
      .dice-wager-btn {
        min-height: 44px;
      }
    }

    .dice-lane {
      position: relative;
      display: flex;
      flex-direction: column;
      background:
        radial-gradient(circle at 50% 42%, rgba(76, 108, 72, 0.32), rgba(28, 48, 30, 0.56) 72%, rgba(18, 31, 20, 0.72) 100%);
      border: 2px solid rgba(196, 152, 92, 0.36);
      border-radius: 11px;
      padding: 11px 12px 10px;
      text-align: center;
      box-shadow:
        inset 0 3px 12px rgba(8, 16, 10, 0.55),
        0 1px 0 rgba(255, 226, 174, 0.12);
      transition: border-color 0.25s ease, box-shadow 0.25s ease, transform 0.22s ease;
    }
    .dice-lane.winner {
      border-color: #eab74d;
      box-shadow:
        inset 0 0 24px rgba(246, 198, 76, 0.34),
        0 0 0 2px rgba(242, 190, 74, 0.48),
        0 6px 18px rgba(10, 5, 2, 0.45);
    }
    .dice-lane.tie {
      border-color: #cdb07c;
      box-shadow:
        inset 0 0 18px rgba(230, 205, 152, 0.22),
        0 0 0 1.5px rgba(226, 198, 146, 0.35);
    }

    .dice-lane-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .dice-player-ident {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
    }
    .dice-mini-avatar {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1.8px solid #d5ab66;
      object-fit: cover;
      background: #23140b;
      flex-shrink: 0;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
    }
    .dice-player-name {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 15px;
      color: #f8e8c8;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.65);
      white-space: nowrap;
    }
    .dice-score-tag {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 13.5px;
      background: linear-gradient(180deg, #fcf2da, #e5cc9b);
      border: 1.5px solid #7d5426;
      border-radius: 999px;
      padding: 2px 10px;
      color: #3f210d;
      white-space: nowrap;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.32);
      transition: transform 0.2s ease, background 0.2s ease;
    }
    .dice-lane.winner .dice-score-tag {
      background: linear-gradient(180deg, #fff4be, #e6b244);
      border-color: #7d4a0d;
      color: #3d1d06;
      transform: scale(1.06);
    }

    .dice-tray {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 12px;
      min-height: 70px;
      padding: 6px 4px;
      border-radius: 8px;
      background: rgba(14, 24, 16, 0.3);
      border: 1px dashed rgba(215, 182, 126, 0.22);
    }

    .die-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .die-svg {
      width: 56px;
      height: 56px;
      filter: drop-shadow(0 5px 5px rgba(8, 5, 2, 0.55));
      transition: transform 0.2s cubic-bezier(0.22, 1.35, 0.36, 1);
      will-change: transform;
    }
    .die-svg.rolling {
      animation: diceTumble 0.19s infinite alternate ease-in-out;
    }
    .die-svg.rolling.d1 { animation-delay: 0s; }
    .die-svg.rolling.d2 { animation-delay: -0.06s; }
    .die-svg.rolling.d3 { animation-delay: -0.12s; }
    .die-svg.settled {
      animation: dieLand 0.34s cubic-bezier(0.22, 1.4, 0.36, 1) both;
    }
    .die-svg.settled.d1 { --die-tilt: -4deg; animation-delay: 0s; }
    .die-svg.settled.d2 { --die-tilt: 2.5deg; animation-delay: 0.045s; }
    .die-svg.settled.d3 { --die-tilt: -2deg; animation-delay: 0.09s; }

    @keyframes diceTumble {
      0% { transform: rotate(-18deg) translateY(-5px) scale(0.95); }
      100% { transform: rotate(18deg) translateY(3px) scale(1.05); }
    }
    @keyframes dieLand {
      0% { transform: translateY(-14px) scale(1.14) rotate(calc(var(--die-tilt, 0deg) * -3)); }
      55% { transform: translateY(2px) scale(0.94) rotate(calc(var(--die-tilt, 0deg) * 1.4)); }
      80% { transform: translateY(-2px) scale(1.03) rotate(var(--die-tilt, 0deg)); }
      100% { transform: translateY(0) scale(1) rotate(var(--die-tilt, 0deg)); }
    }

    .dice-lane-foot {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 24px;
      margin-top: 7px;
    }
    .dice-bonus-badge {
      display: inline-flex;
      align-items: center;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 12.5px;
      letter-spacing: 0.2px;
      color: #ffe8a8;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
    }
    .dice-bonus-badge.has-bonus {
      background: rgba(138, 62, 14, 0.72);
      border: 1px solid rgba(242, 198, 96, 0.7);
      border-radius: 999px;
      padding: 1px 9px;
      animation: badgePop 0.32s cubic-bezier(0.22, 1.4, 0.36, 1) both;
    }
    .dice-winner-ribbon {
      display: none;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 11.5px;
      letter-spacing: 0.5px;
      text-transform: uppercase;
      color: #3c1e05;
      background: linear-gradient(180deg, #ffefb4, #e1a83c);
      border: 1px solid #7d4a0e;
      border-radius: 999px;
      padding: 1px 8px;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.35);
      animation: badgePop 0.32s cubic-bezier(0.22, 1.4, 0.36, 1) both;
    }
    .dice-lane.winner .dice-winner-ribbon {
      display: inline-flex;
      align-items: center;
    }

    @keyframes badgePop {
      0% { opacity: 0; transform: scale(0.7); }
      100% { opacity: 1; transform: scale(1); }
    }

    .dice-banter-box {
      background:
        linear-gradient(180deg, rgba(255, 251, 240, 0.88), rgba(245, 232, 202, 0.86));
      border: 1.5px solid rgba(114, 76, 38, 0.45);
      border-left: 4px solid #8a2c1c;
      border-radius: 9px;
      padding: 10px 13px;
      margin-bottom: 13px;
      min-height: 58px;
      font-size: 15px;
      line-height: 1.42;
      color: #2f1d12;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
    }
    .dice-banter-speaker {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 14px;
      color: #7c2419;
      margin-bottom: 2px;
    }

    .dice-footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .dice-tally {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 14px;
      color: #533319;
      background: rgba(255, 248, 230, 0.62);
      border: 1.5px solid rgba(117, 78, 39, 0.35);
      border-radius: 999px;
      padding: 6px 13px;
    }
    .dice-actions {
      display: flex;
      gap: 10px;
    }
    .dice-action-btn {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 16px;
      padding: 9px 19px;
      border-radius: 10px;
      border: 2px solid #59351a;
      background: linear-gradient(180deg, #f5e4bc, #d7b67b);
      color: #2e190c;
      cursor: pointer;
      min-height: 44px;
      box-shadow: 0 2px 6px rgba(42, 22, 8, 0.2), inset 0 1px 0 rgba(255, 250, 232, 0.7);
      transition: transform 0.12s ease, filter 0.15s ease, box-shadow 0.15s ease;
    }
    .dice-action-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      filter: brightness(1.04);
    }
    .dice-action-btn:active:not(:disabled) {
      transform: translateY(1px);
    }
    .dice-action-btn.primary {
      background: linear-gradient(180deg, #a72f22, #721a13);
      border-color: #460e0a;
      color: #fff6e0;
      box-shadow: 0 4px 12px rgba(80, 18, 12, 0.4), inset 0 1px 0 rgba(255, 210, 185, 0.3);
    }
    .dice-action-btn:disabled {
      opacity: 0.52;
      cursor: not-allowed;
    }

    /* Particle Popups */
    .dice-particle {
      position: absolute;
      pointer-events: none;
      will-change: transform, opacity;
      animation: diceParticleBurst var(--p-dur, 620ms) cubic-bezier(0.16, 0.84, 0.36, 1) forwards;
    }
    .dice-particle.dust {
      width: var(--p-size, 8px);
      height: var(--p-size, 8px);
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 246, 220, 0.92), rgba(224, 198, 146, 0.35) 68%, transparent 100%);
    }
    .dice-particle.ember {
      width: var(--p-size, 6px);
      height: var(--p-size, 6px);
      border-radius: 50%;
      background: radial-gradient(circle, #fff8d6 0%, #f5b942 55%, rgba(217, 114, 24, 0) 100%);
      box-shadow: 0 0 6px rgba(255, 200, 74, 0.85);
    }
    .dice-particle.star {
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: var(--p-size, 15px);
      color: #ffea8a;
      text-shadow: 0 0 8px rgba(246, 186, 48, 0.95), 0 1px 2px rgba(72, 34, 4, 0.8);
      line-height: 1;
    }
    .dice-particle.coin {
      width: var(--p-size, 10px);
      height: var(--p-size, 10px);
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #fff7c2, #ecc046 60%, #9f6a14 100%);
      border: 1px solid #6b4108;
      box-shadow: 0 0 6px rgba(252, 204, 72, 0.7);
    }
    @keyframes diceParticleBurst {
      0% {
        opacity: 0;
        transform: translate(-50%, -50%) translate(0px, 0px) scale(0.35) rotate(0deg);
      }
      18% {
        opacity: 1;
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -50%) translate(var(--p-dx, 0px), var(--p-dy, -30px)) scale(var(--p-end-scale, 0.2)) rotate(var(--p-rot, 120deg));
      }
    }

    .dice-float-popup {
      position: absolute;
      transform: translate(-50%, -50%);
      font-family: 'MedievalSharp', Georgia, serif;
      font-size: 18px;
      font-weight: 700;
      letter-spacing: 0.4px;
      color: #fff4be;
      text-shadow:
        0 2px 6px rgba(34, 14, 2, 0.92),
        0 0 12px rgba(245, 188, 52, 0.75);
      background: linear-gradient(180deg, rgba(124, 34, 18, 0.92), rgba(76, 20, 10, 0.92));
      border: 1.5px solid #f0be52;
      border-radius: 999px;
      padding: 4px 13px;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 4px 14px rgba(10, 4, 1, 0.5);
      animation: diceFloatUp 1.15s cubic-bezier(0.18, 0.88, 0.32, 1) forwards;
    }
    .dice-float-popup.tie-popup {
      color: #f8ecd2;
      background: rgba(66, 46, 28, 0.9);
      border-color: #c8a872;
      text-shadow: 0 2px 4px rgba(0, 0, 0, 0.8);
    }
    @keyframes diceFloatUp {
      0% {
        opacity: 0;
        transform: translate(-50%, -30%) scale(0.75);
      }
      18% {
        opacity: 1;
        transform: translate(-50%, -55%) scale(1.06);
      }
      75% {
        opacity: 1;
        transform: translate(-50%, -92%) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -122%) scale(0.96);
      }
    }
  `;
  document.head.appendChild(style);
}

function evaluateThreeDice(dice: [number, number, number]): RollEvaluation {
  const sum = dice[0] + dice[1] + dice[2];
  if (dice[0] === dice[1] && dice[1] === dice[2]) {
    return { dice, sum, bonus: 6, total: sum + 6, badge: '✦ Crown Triples! (+6)' };
  }
  if (dice[0] === dice[1] || dice[1] === dice[2] || dice[0] === dice[2]) {
    return { dice, sum, bonus: 2, total: sum + 2, badge: '✦ Lucky Pair (+2)' };
  }
  return { dice, sum, bonus: 0, total: sum, badge: null };
}

function renderHandDrawnDieSvg(value: number, state: 'idle' | 'rolling' | 'settled', index: number): string {
  dieSvgCounter += 1;
  const gradId = `dieBone_${dieSvgCounter}`;
  const pips: Record<number, Array<[number, number]>> = {
    1: [[30, 30]],
    2: [[18, 18], [42, 42]],
    3: [[18, 18], [30, 30], [42, 42]],
    4: [[18, 18], [42, 18], [18, 42], [42, 42]],
    5: [[18, 18], [42, 18], [30, 30], [18, 42], [42, 42]],
    6: [[18, 16], [42, 16], [18, 30], [42, 30], [18, 44], [42, 44]],
  };
  const isCrimsonPip = value === 1 || value === 6;
  const pipColor = isCrimsonPip ? '#7c1e16' : '#2c190f';
  const dots = (pips[value] ?? pips[1])
    .map(
      ([cx, cy]) =>
        `<circle cx="${cx}" cy="${cy}" r="4.5" fill="${pipColor}" />` +
        `<circle cx="${cx - 1.1}" cy="${cy - 1.1}" r="1.2" fill="rgba(255,244,224,0.35)" />`
    )
    .join('');

  const cls =
    state === 'rolling'
      ? `die-svg rolling d${index + 1}`
      : state === 'settled'
      ? `die-svg settled d${index + 1}`
      : `die-svg d${index + 1}`;

  return `
    <span class="die-wrap">
      <svg class="${cls}" viewBox="0 0 60 60" aria-label="Die showing ${value}">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#fffaf0" />
            <stop offset="55%" stop-color="#f0ddb6" />
            <stop offset="100%" stop-color="#cfa972" />
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="52" height="52" rx="11" fill="url(#${gradId})" stroke="#4c2d16" stroke-width="2.8" />
        <rect x="8.5" y="8.5" width="43" height="43" rx="7.5" fill="none" stroke="rgba(255,252,240,0.72)" stroke-width="1.4" />
        ${dots}
      </svg>
    </span>
  `;
}

function randomDie(): number {
  return 1 + Math.floor(Math.random() * 6);
}

export interface OrionDiceOptions {
  freePlay?: boolean;
  onClose?: () => void;
}

export function openOrionDiceMiniGame(optionsOrOnClose?: (() => void) | OrionDiceOptions): void {
  const freePlay = typeof optionsOrOnClose === 'object' && optionsOrOnClose !== null ? Boolean(optionsOrOnClose.freePlay) : false;
  const onClose = typeof optionsOrOnClose === 'function' ? optionsOrOnClose : optionsOrOnClose?.onClose;
  injectDiceStyles();
  const existing = document.getElementById('orion-dice-modal');
  if (existing) existing.remove();

  const prevBgmTrack = audioManager.getCurrentTrack();
  audioManager.playBgm('shady_dice');

  gameEvents.emit('ui:dialogue-state', true);

  let selectedWager: WagerAmount = 0;
  let rolling = false;
  let brentWins = 0;
  let orionWins = 0;
  let draws = 0;
  let rollInterval: number | null = null;
  const activeTimers = new Set<number>();

  const scheduleTimeout = (fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => {
      activeTimers.delete(id);
      fn();
    }, ms);
    activeTimers.add(id);
    return id;
  };

  const backdrop = document.createElement('div');
  backdrop.id = 'orion-dice-modal';
  backdrop.className = 'dice-modal-backdrop';

  backdrop.innerHTML = `
    <div class="dice-modal-card" role="dialog" aria-label="Hearthside Dice with Orion">
      <span class="dice-corner-ornament tl">✦</span>
      <span class="dice-corner-ornament tr">✦</span>
      <span class="dice-corner-ornament bl">✦</span>
      <span class="dice-corner-ornament br">✦</span>
      <div class="dice-fx-layer" id="dice-fx-layer"></div>

      <div class="dice-header">
        <div class="dice-title-wrap">
          <img class="dice-portrait" src="assets/sprites/portrait_orion.png" alt="Orion Llew" />
          <div>
            <h2 class="dice-title">Hearthside Dice with Orion</h2>
            <p class="dice-subtitle">Briarhollow Inn • Three-Dice Tavern Bones</p>
          </div>
        </div>
        <div class="dice-coin-pill" id="dice-coin-display">${freePlay ? '✦ Free Mode (No Stakes)' : `✦ Coin: ${gameStore.stats.coin}`}</div>
      </div>

      <div class="dice-controls-strip">
        <div class="dice-rules">
          Cast three ivory dice — highest score takes the pot. <strong>Lucky Pair</strong> adds <strong>+2</strong>, and <strong>Crown Triples</strong> add <strong>+6</strong>!
        </div>
        <div class="dice-wager-row"${freePlay ? ' style="display:none;"' : ''}>
          <span class="dice-wager-label">Stakes:</span>
          <button type="button" class="dice-wager-btn active" data-wager="0">Friendly</button>
          <button type="button" class="dice-wager-btn" data-wager="10">10 Coin</button>
          <button type="button" class="dice-wager-btn" data-wager="25">25 Coin</button>
        </div>
      </div>

      <div class="dice-table-surface">
        <div class="dice-board">
          <div class="dice-lane" id="dice-lane-brent">
            <div class="dice-lane-header">
              <div class="dice-player-ident">
                <img class="dice-mini-avatar" src="assets/sprites/portrait_brent.png" alt="Brent Branwen" />
                <span class="dice-player-name">Brent Branwen</span>
              </div>
              <span class="dice-score-tag" id="dice-score-brent">Ready</span>
            </div>
            <div class="dice-tray" id="dice-tray-brent">
              ${[3, 5, 2].map((v, i) => renderHandDrawnDieSvg(v, 'idle', i)).join('')}
            </div>
            <div class="dice-lane-foot">
              <span class="dice-winner-ribbon">★ Winner</span>
              <span class="dice-bonus-badge" id="dice-bonus-brent"></span>
            </div>
          </div>

          <div class="dice-vs-medallion" aria-hidden="true">VS</div>

          <div class="dice-lane" id="dice-lane-orion">
            <div class="dice-lane-header">
              <div class="dice-player-ident">
                <img class="dice-mini-avatar" src="assets/sprites/portrait_orion.png" alt="Orion Llew" />
                <span class="dice-player-name">Orion Llew</span>
              </div>
              <span class="dice-score-tag" id="dice-score-orion">Ready</span>
            </div>
            <div class="dice-tray" id="dice-tray-orion">
              ${[4, 1, 6].map((v, i) => renderHandDrawnDieSvg(v, 'idle', i)).join('')}
            </div>
            <div class="dice-lane-foot">
              <span class="dice-winner-ribbon">★ Winner</span>
              <span class="dice-bonus-badge" id="dice-bonus-orion"></span>
            </div>
          </div>
        </div>
      </div>

      <div class="dice-banter-box">
        <div class="dice-banter-speaker" id="dice-banter-speaker">Orion Llew</div>
        <div id="dice-banter-text">"Pick the stakes and toss the bones, Branwen! Pem won't touch 'em, so let's see if a hunter's luck holds by the hearth!"</div>
      </div>

      <div class="dice-footer">
        <div class="dice-tally" id="dice-tally">Brent 0 • Orion 0 • Ties 0</div>
        <div class="dice-actions">
          <button type="button" class="dice-action-btn primary" id="dice-btn-roll">Roll Dice</button>
          <button type="button" class="dice-action-btn" id="dice-btn-leave">Leave Table</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const cardEl = backdrop.querySelector<HTMLElement>('.dice-modal-card')!;
  const fxLayer = backdrop.querySelector<HTMLElement>('#dice-fx-layer')!;
  const coinDisplay = backdrop.querySelector<HTMLElement>('#dice-coin-display')!;
  const laneBrent = backdrop.querySelector<HTMLElement>('#dice-lane-brent')!;
  const laneOrion = backdrop.querySelector<HTMLElement>('#dice-lane-orion')!;
  const trayBrent = backdrop.querySelector<HTMLElement>('#dice-tray-brent')!;
  const trayOrion = backdrop.querySelector<HTMLElement>('#dice-tray-orion')!;
  const scoreBrent = backdrop.querySelector<HTMLElement>('#dice-score-brent')!;
  const scoreOrion = backdrop.querySelector<HTMLElement>('#dice-score-orion')!;
  const bonusBrent = backdrop.querySelector<HTMLElement>('#dice-bonus-brent')!;
  const bonusOrion = backdrop.querySelector<HTMLElement>('#dice-bonus-orion')!;
  const banterSpeaker = backdrop.querySelector<HTMLElement>('#dice-banter-speaker')!;
  const banterText = backdrop.querySelector<HTMLElement>('#dice-banter-text')!;
  const tallyEl = backdrop.querySelector<HTMLElement>('#dice-tally')!;
  const btnRoll = backdrop.querySelector<HTMLButtonElement>('#dice-btn-roll')!;
  const btnLeave = backdrop.querySelector<HTMLButtonElement>('#dice-btn-leave')!;
  const wagerBtns = Array.from(backdrop.querySelectorAll<HTMLButtonElement>('.dice-wager-btn'));

  const getRelativeCenter = (el: HTMLElement): { x: number; y: number } => {
    const cardRect = cardEl.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left - cardRect.left + rect.width * 0.5 + cardEl.scrollLeft,
      y: rect.top - cardRect.top + rect.height * 0.5 + cardEl.scrollTop,
    };
  };

  const spawnParticle = (
    x: number,
    y: number,
    kind: 'dust' | 'ember' | 'star' | 'coin',
    dx: number,
    dy: number,
    sizePx: number,
    durMs: number,
    rotDeg: number
  ): void => {
    const p = document.createElement('span');
    p.className = `dice-particle ${kind}`;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty('--p-dx', `${dx.toFixed(1)}px`);
    p.style.setProperty('--p-dy', `${dy.toFixed(1)}px`);
    p.style.setProperty('--p-size', `${sizePx}px`);
    p.style.setProperty('--p-dur', `${durMs}ms`);
    p.style.setProperty('--p-rot', `${rotDeg}deg`);
    p.style.setProperty('--p-end-scale', kind === 'dust' ? '1.35' : '0.25');
    if (kind === 'star') {
      p.textContent = '✦';
    }
    fxLayer.appendChild(p);
    scheduleTimeout(() => p.remove(), durMs + 60);
  };

  const spawnLandingPuffs = (trayEl: HTMLElement, hasBonus: boolean): void => {
    const diceWraps = Array.from(trayEl.querySelectorAll<HTMLElement>('.die-wrap'));
    diceWraps.forEach((dieEl, idx) => {
      scheduleTimeout(() => {
        const { x, y } = getRelativeCenter(dieEl);
        // Subtle parchment/oak dust puff ring around each landing die
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.45;
          const dist = 16 + Math.random() * 18;
          spawnParticle(
            x + (Math.random() - 0.5) * 10,
            y + 10 + (Math.random() - 0.5) * 6,
            'dust',
            Math.cos(angle) * dist,
            Math.sin(angle) * dist * 0.65 - 6,
            6 + Math.round(Math.random() * 6),
            420 + Math.round(Math.random() * 180),
            (Math.random() - 0.5) * 90
          );
        }
        // Subtle warm hearth sparkle mote
        for (let j = 0; j < (hasBonus ? 4 : 2); j++) {
          const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
          const dist = 20 + Math.random() * 24;
          spawnParticle(
            x,
            y,
            hasBonus && j === 0 ? 'star' : 'ember',
            Math.cos(angle) * dist,
            Math.sin(angle) * dist - 10,
            hasBonus && j === 0 ? 14 : 5 + Math.round(Math.random() * 3),
            520 + Math.round(Math.random() * 240),
            (Math.random() - 0.5) * 160
          );
        }
      }, idx * 45);
    });
  };

  const spawnVictoryBurst = (trayEl: HTMLElement, label: string, isTie = false): void => {
    const { x, y } = getRelativeCenter(trayEl);
    if (!isTie) {
      // Celebratory gold coins, stars, and warm ember burst
      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.25;
        const dist = 34 + Math.random() * 64;
        const kind: 'star' | 'coin' | 'ember' =
          i % 3 === 0 ? 'star' : i % 3 === 1 ? 'coin' : 'ember';
        const size = kind === 'star' ? 13 + Math.round(Math.random() * 7) : kind === 'coin' ? 8 + Math.round(Math.random() * 4) : 6 + Math.round(Math.random() * 4);
        spawnParticle(
          x + (Math.random() - 0.5) * 32,
          y + (Math.random() - 0.5) * 14,
          kind,
          Math.cos(angle) * dist,
          Math.sin(angle) * dist - 22,
          size,
          680 + Math.round(Math.random() * 340),
          (Math.random() - 0.5) * 260
        );
      }
    }

    const popup = document.createElement('div');
    popup.className = `dice-float-popup${isTie ? ' tie-popup' : ''}`;
    popup.textContent = label;
    popup.style.left = `${x}px`;
    popup.style.top = `${y - 8}px`;
    fxLayer.appendChild(popup);
    scheduleTimeout(() => popup.remove(), 1200);
  };

  const syncWagerButtons = (): void => {
    if (freePlay) {
      selectedWager = 0;
      coinDisplay.textContent = '✦ Free Mode (No Stakes)';
      return;
    }
    coinDisplay.textContent = `✦ Coin: ${gameStore.stats.coin}`;
    if (selectedWager > gameStore.stats.coin) {
      selectedWager = 0;
    }
    for (const btn of wagerBtns) {
      const amt = Number(btn.dataset.wager || '0') as WagerAmount;
      btn.disabled = rolling || (amt > 0 && gameStore.stats.coin < amt);
      btn.classList.toggle('active', amt === selectedWager);
    }
  };

  for (const btn of wagerBtns) {
    btn.addEventListener('click', () => {
      if (rolling) return;
      const amt = Number(btn.dataset.wager || '0') as WagerAmount;
      if (amt > gameStore.stats.coin) return;
      audioManager.playSfx('click');
      selectedWager = amt;
      syncWagerButtons();
    });
  }

  const cleanupAndClose = (): void => {
    if (rollInterval !== null) {
      window.clearInterval(rollInterval);
      rollInterval = null;
    }
    for (const tid of activeTimers) {
      window.clearTimeout(tid);
    }
    activeTimers.clear();
    window.removeEventListener('keydown', onKeyDown);
    backdrop.remove();
    if (prevBgmTrack && prevBgmTrack !== 'none' && prevBgmTrack !== 'shady_dice') {
      audioManager.playBgm(prevBgmTrack);
    } else if (freePlay) {
      audioManager.playBgm('none');
    } else {
      audioManager.playBgm('cozy_hearth');
    }
    gameEvents.emit('ui:dialogue-state', false);
    gameStore.emitHudUpdate();
    onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      audioManager.playSfx('click');
      cleanupAndClose();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  btnLeave.addEventListener('click', () => {
    audioManager.playSfx('click');
    cleanupAndClose();
  });

  btnRoll.addEventListener('click', () => {
    if (rolling) return;
    if (selectedWager > gameStore.stats.coin) {
      selectedWager = 0;
      syncWagerButtons();
    }
    rolling = true;
    btnRoll.disabled = true;
    laneBrent.classList.remove('winner', 'tie');
    laneOrion.classList.remove('winner', 'tie');
    coinDisplay.classList.remove('coin-flash-win', 'coin-flash-loss');
    bonusBrent.textContent = '';
    bonusBrent.classList.remove('has-bonus');
    bonusOrion.textContent = '';
    bonusOrion.classList.remove('has-bonus');
    scoreBrent.textContent = 'Rolling...';
    scoreOrion.textContent = 'Rolling...';
    banterSpeaker.textContent = 'Briarhollow Hearthside';
    banterText.textContent = 'Ivory dice rattle in the oak cup and tumble across the warm tavern table...';
    syncWagerButtons();

    // Crisp wooden cup shake immediately on roll
    audioManager.playSfx('dice_shake');
    // Satisfying ivory-on-oak clatter & settle timed as dice land
    scheduleTimeout(() => {
      if (rolling) {
        audioManager.playSfx('dice_clatter');
      }
    }, 310);

    let ticks = 0;
    rollInterval = window.setInterval(() => {
      ticks += 1;
      trayBrent.innerHTML = [randomDie(), randomDie(), randomDie()]
        .map((v, i) => renderHandDrawnDieSvg(v, 'rolling', i))
        .join('');
      trayOrion.innerHTML = [randomDie(), randomDie(), randomDie()]
        .map((v, i) => renderHandDrawnDieSvg(v, 'rolling', i))
        .join('');
      if (ticks >= 7) {
        if (rollInterval !== null) {
          window.clearInterval(rollInterval);
          rollInterval = null;
        }
        const bEval = evaluateThreeDice([randomDie(), randomDie(), randomDie()]);
        const oEval = evaluateThreeDice([randomDie(), randomDie(), randomDie()]);

        trayBrent.innerHTML = bEval.dice.map((v, i) => renderHandDrawnDieSvg(v, 'settled', i)).join('');
        trayOrion.innerHTML = oEval.dice.map((v, i) => renderHandDrawnDieSvg(v, 'settled', i)).join('');

        scoreBrent.textContent = bEval.bonus > 0 ? `${bEval.total} (${bEval.sum}+${bEval.bonus})` : `Total: ${bEval.total}`;
        scoreOrion.textContent = oEval.bonus > 0 ? `${oEval.total} (${oEval.sum}+${oEval.bonus})` : `Total: ${oEval.total}`;

        bonusBrent.textContent = bEval.badge ?? '';
        bonusBrent.classList.toggle('has-bonus', Boolean(bEval.badge));
        bonusOrion.textContent = oEval.badge ?? '';
        bonusOrion.classList.toggle('has-bonus', Boolean(oEval.badge));

        // Subtle dust & ember puffs as dice settle on the felt
        spawnLandingPuffs(trayBrent, Boolean(bEval.badge));
        spawnLandingPuffs(trayOrion, Boolean(oEval.badge));

        if (bEval.total > oEval.total) {
          brentWins += 1;
          laneBrent.classList.add('winner');
          if (selectedWager > 0) {
            gameStore.stats.coin += selectedWager;
            void gameStore.saveNow();
          }
          coinDisplay.classList.add('coin-flash-win');
          scheduleTimeout(() => coinDisplay.classList.remove('coin-flash-win'), 550);
          scheduleTimeout(() => {
            audioManager.playSfx('dice_win');
            spawnVictoryBurst(
              trayBrent,
              selectedWager > 0 ? `✦ +${selectedWager} Coin!` : '✦ Brent Wins!'
            );
          }, 140);

          banterSpeaker.textContent = brentWins % 2 === 0 ? 'Pemberton Llew' : 'Orion Llew';
          banterText.textContent =
            brentWins % 2 === 0
              ? `Pemberton scoffs from across the table: "Ha! Even with those 'lucky wrists,' Branwen still out-rolled you, Orion."${selectedWager > 0 ? ` (+${selectedWager} Coin won by Brent!)` : ' (Brent takes the friendly round!)'}`
              : `Orion whistles and slaps the oak tabletop with a grin: "Whoa, clean cast, Branwen! Fair and square—that round's yours!"${selectedWager > 0 ? ` (+${selectedWager} Coin won by Brent!)` : ' (Brent takes the friendly round!)'}`;
        } else if (oEval.total > bEval.total) {
          orionWins += 1;
          laneOrion.classList.add('winner');
          if (selectedWager > 0) {
            gameStore.stats.coin = Math.max(0, gameStore.stats.coin - selectedWager);
            void gameStore.saveNow();
            coinDisplay.classList.add('coin-flash-loss');
            scheduleTimeout(() => coinDisplay.classList.remove('coin-flash-loss'), 400);
          }
          banterSpeaker.textContent = orionWins % 2 === 0 ? 'Pemberton Llew' : 'Orion Llew';
          banterText.textContent =
            orionWins % 2 === 0
              ? `Pemberton narrows his eyes suspiciously: "Watch his sleeves, Branwen. Nobody rolls that warm by pure accident."${selectedWager > 0 ? ` (-${selectedWager} Coin wagered.)` : ' (Orion takes the friendly round!)'}`
              : `Orion pumps his fist with a hearty laugh: "Hah! Told Pem it's all in the wrist! Care for another cast, Branwen?"${selectedWager > 0 ? ` (-${selectedWager} Coin wagered.)` : ' (Orion takes the friendly round!)'}`;
        } else {
          draws += 1;
          laneBrent.classList.add('tie');
          laneOrion.classList.add('tie');
          scheduleTimeout(() => {
            spawnVictoryBurst(trayBrent, 'Dead Even!', true);
          }, 120);
          banterSpeaker.textContent = 'Orion Llew';
          banterText.textContent =
            `Orion leans in, squinting at the matching totals with a wide grin: "Dead even! Nobody loses a copper—roll 'em again, Branwen!"`;
        }

        tallyEl.textContent = `Brent ${brentWins} • Orion ${orionWins} • Ties ${draws}`;
        rolling = false;
        btnRoll.disabled = false;
        btnRoll.textContent = 'Roll Again';
        syncWagerButtons();
        gameStore.emitHudUpdate();
      }
    }, 85);
  });

  syncWagerButtons();
}
