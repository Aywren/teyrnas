import { audioManager } from './audio';
import { gameEvents } from './platform';
import { gameStore } from './state';

export interface PickpocketTarget {
  id: string;
  name: string;
  role: string;
  portraitSrc: string;
  difficulty: 1 | 2 | 3;
  coinReward: number;
  potions?: number;
  revivalTonics?: number;
  bonusItemLabel?: string;
  successQuote: string;
  caughtQuote: string;
  onSuccess?: () => void;
}

let activeOverlay: HTMLDivElement | null = null;

export function isPickpocketMiniGameOpen(): boolean {
  return activeOverlay !== null;
}

export function openHawkePickpocketMiniGame(target: PickpocketTarget): void {
  if (activeOverlay) return;
  if (!gameStore.isLlewPartyActive()) return;

  const beatKey = `llew_pickpocket_${target.id}`;
  const alreadyPicked = gameStore.seenStoryBeats.has(beatKey);
  if (alreadyPicked) {
    audioManager.playSfx('click');
    gameEvents.emit('ui:show-dialogue', {
      speaker: 'Hawke Llew • Empty Pockets',
      portrait: 'hawke',
      speakerTone: 'llew',
      noAutoSplit: true,
      body: `Hawke smirks, tossing a stolen coin between his knuckles: "Already cleaned out ${target.name}'s belt—nothing left in there but lint and salt!"`,
      actions: [{ label: 'Move Along', primary: true, onClick: () => gameEvents.emit('ui:close-dialogue') }],
    });
    return;
  }

  audioManager.playSfx('click');
  gameEvents.emit('ui:dialogue-state', true);

  const overlay = document.createElement('div');
  overlay.id = 'hawke-pickpocket-modal';
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2600',
    'display:flex',
    'align-items:center',
    'justify-content:center',
    'background:rgba(12, 9, 7, 0.84)',
    'padding:16px',
    'font-family:MedievalSharp, Georgia, serif',
  ].join(';');

  const card = document.createElement('div');
  card.style.cssText = [
    'width:min(540px, 95vw)',
    'background:linear-gradient(180deg, #f3e4c3 0%, #e4cd9e 100%)',
    'border:3px solid #6b4724',
    'border-radius:14px',
    'box-shadow:0 18px 48px rgba(0,0,0,0.65), inset 0 0 28px rgba(120,78,34,0.28)',
    'color:#2b1b0f',
    'padding:18px 22px 20px',
    'position:relative',
  ].join(';');

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;gap:14px;margin-bottom:12px;';

  const portraitWrap = document.createElement('div');
  portraitWrap.style.cssText =
    'width:64px;height:64px;border-radius:10px;border:2px solid #7a5128;background:#2a1d14;overflow:hidden;flex-shrink:0;';
  const portraitImg = document.createElement('img');
  portraitImg.src = target.portraitSrc;
  portraitImg.alt = target.name;
  portraitImg.style.cssText = 'width:100%;height:100%;object-fit:cover;';
  portraitWrap.appendChild(portraitImg);

  const titleBox = document.createElement('div');
  titleBox.innerHTML = `
    <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#7a3b1e;font-weight:bold;">
      Hawke's Sleight of Hand • Pirate Mark
    </div>
    <div style="font-size:21px;font-weight:bold;color:#231308;line-height:1.15;">
      ${target.name}
    </div>
    <div style="font-size:13px;color:#5a3e24;">${target.role}</div>
  `;
  header.appendChild(portraitWrap);
  header.appendChild(titleBox);
  card.appendChild(header);

  const hint = document.createElement('div');
  hint.style.cssText =
    'font-size:14px;line-height:1.4;color:#3d2614;margin-bottom:12px;background:rgba(255,248,230,0.55);border:1px solid #b58d58;border-radius:8px;padding:8px 11px;';
  hint.textContent =
    'Tap "Lift Pocket!" (or press SPACE) when the brass needle glides inside the glowing gold pocket zone. Land 3 clean lifts without getting spotted!';
  card.appendChild(hint);

  const pipsRow = document.createElement('div');
  pipsRow.style.cssText = 'display:flex;justify-content:center;gap:12px;margin-bottom:12px;';
  const pips: HTMLDivElement[] = [];
  for (let i = 0; i < 3; i++) {
    const pip = document.createElement('div');
    pip.style.cssText =
      'width:34px;height:34px;border-radius:50%;border:2px solid #7a5128;background:#d6be8d;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:15px;color:#5c3d1e;transition:all 0.2s;';
    pip.textContent = `${i + 1}`;
    pipsRow.appendChild(pip);
    pips.push(pip);
  }
  card.appendChild(pipsRow);

  const track = document.createElement('div');
  track.style.cssText = [
    'position:relative',
    'height:38px',
    'border-radius:19px',
    'background:linear-gradient(180deg, #322115 0%, #4d331f 100%)',
    'border:2px solid #7c5227',
    'box-shadow:inset 0 2px 8px rgba(0,0,0,0.65)',
    'overflow:hidden',
    'margin-bottom:12px',
  ].join(';');

  const zone = document.createElement('div');
  zone.style.cssText = [
    'position:absolute',
    'top:2px',
    'bottom:2px',
    'border-radius:14px',
    'background:linear-gradient(180deg, #ffe28a 0%, #d4962a 100%)',
    'box-shadow:0 0 12px rgba(255,214,102,0.85)',
  ].join(';');
  track.appendChild(zone);

  const needle = document.createElement('div');
  needle.style.cssText = [
    'position:absolute',
    'left:0',
    'top:-2px',
    'bottom:-2px',
    'width:8px',
    'margin-left:-4px',
    'will-change:transform',
    'border-radius:4px',
    'background:#fff8e6',
    'border:2px solid #7b1e1e',
    'box-shadow:0 0 10px rgba(255,255,255,0.9)',
  ].join(';');
  track.appendChild(needle);
  card.appendChild(track);

  const statusLine = document.createElement('div');
  statusLine.style.cssText =
    'min-height:40px;font-size:14px;text-align:center;color:#3d2410;font-style:italic;margin-bottom:12px;';
  statusLine.textContent = 'Hawke eases closer behind the pirate\'s elbow...';
  card.appendChild(statusLine);

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:10px;justify-content:center;';

  const actionBtn = document.createElement('button');
  actionBtn.type = 'button';
  actionBtn.textContent = '✦ Lift Pocket! (SPACE)';
  actionBtn.style.cssText = [
    'flex:1',
    'min-height:44px',
    'padding:10px 18px',
    'border-radius:10px',
    'border:2px solid #5c3310',
    'background:linear-gradient(180deg, #c9892e 0%, #8e5614 100%)',
    'color:#fff9ec',
    'font-family:MedievalSharp, Georgia, serif',
    'font-size:16px',
    'font-weight:bold',
    'cursor:pointer',
    'box-shadow:0 3px 10px rgba(0,0,0,0.35)',
  ].join(';');

  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.textContent = 'Slip Away';
  cancelBtn.style.cssText = [
    'min-height:44px',
    'padding:10px 16px',
    'border-radius:10px',
    'border:2px solid #6b4724',
    'background:#d9c293',
    'color:#332010',
    'font-family:MedievalSharp, Georgia, serif',
    'font-size:15px',
    'font-weight:bold',
    'cursor:pointer',
  ].join(';');

  btnRow.appendChild(actionBtn);
  btnRow.appendChild(cancelBtn);
  card.appendChild(btnRow);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  activeOverlay = overlay;

  let stage = 0;
  let pos = 0.08;
  let dir = 1;
  let finished = false;
  let rafId = 0;
  let lastTs = performance.now();

  const zoneWidthForStage = (st: number): number => {
    const base = target.difficulty === 3 ? 0.17 : target.difficulty === 2 ? 0.21 : 0.25;
    return Math.max(0.12, base - st * 0.025);
  };
  const speedForStage = (st: number): number => {
    const base = target.difficulty === 3 ? 1.18 : target.difficulty === 2 ? 0.96 : 0.78;
    return base + st * 0.18;
  };

  let zoneStart = 0.38;
  let zoneWidth = zoneWidthForStage(0);

  const setupStage = (st: number) => {
    zoneWidth = zoneWidthForStage(st);
    const minS = 0.14;
    const maxS = 0.86 - zoneWidth;
    zoneStart = minS + Math.random() * Math.max(0.05, maxS - minS);
    zone.style.left = `${(zoneStart * 100).toFixed(2)}%`;
    zone.style.width = `${(zoneWidth * 100).toFixed(2)}%`;
  };
  setupStage(0);

  const closeModal = () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown, true);
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    activeOverlay = null;
    gameEvents.emit('ui:dialogue-state', false);
  };

  const attemptLift = () => {
    if (finished) {
      closeModal();
      return;
    }
    const inZone = pos >= zoneStart - 0.015 && pos <= zoneStart + zoneWidth + 0.015;
    if (inZone) {
      audioManager.playSfx('click');
      pips[stage].style.background = '#5b8a3c';
      pips[stage].style.color = '#fff9ec';
      pips[stage].style.borderColor = '#2e5218';
      pips[stage].textContent = '✓';
      stage += 1;
      if (stage >= 3) {
        finished = true;
        gameStore.seenStoryBeats.add(beatKey);
        gameStore.stats.coin += target.coinReward;
        if (target.potions) gameStore.stats.potions += target.potions;
        if (target.revivalTonics) gameStore.stats.revivalTonics += target.revivalTonics;
        audioManager.playSfx('victory');
        gameStore.emitHudUpdate();
        void gameStore.saveNow();
        const lootParts = [`+${target.coinReward} Coin`];
        if (target.potions) lootParts.push(`+${target.potions} Cordial${target.potions > 1 ? 's' : ''}`);
        if (target.revivalTonics) lootParts.push(`+${target.revivalTonics} Revival Tonic${target.revivalTonics > 1 ? 's' : ''}`);
        if (target.bonusItemLabel) lootParts.push(target.bonusItemLabel);
        statusLine.style.color = '#1e5c1f';
        statusLine.style.fontStyle = 'normal';
        statusLine.style.fontWeight = 'bold';
        statusLine.textContent = `${target.successQuote} (${lootParts.join(' • ')})`;
        actionBtn.textContent = 'Pocket the Loot!';
        cancelBtn.style.display = 'none';
        target.onSuccess?.();
      } else {
        statusLine.style.color = '#2b5e1d';
        statusLine.textContent =
          stage === 1
            ? 'Smooth! Hawke slips the belt clasp open without a sound...'
            : 'Almost there—one last deft flick to lift the coin purse!';
        setupStage(stage);
      }
    } else {
      audioManager.playSfx('ward');
      stage = 0;
      for (let i = 0; i < 3; i++) {
        pips[i].style.background = '#d6be8d';
        pips[i].style.color = '#5c3d1e';
        pips[i].style.borderColor = '#7a5128';
        pips[i].textContent = `${i + 1}`;
      }
      statusLine.style.color = '#8b1e1e';
      statusLine.textContent = `${target.caughtQuote} (Try again—steady your timing!)`;
      setupStage(0);
    }
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.code === 'Space' || ev.code === 'Enter') {
      ev.preventDefault();
      ev.stopPropagation();
      attemptLift();
    } else if (ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closeModal();
    }
  };

  actionBtn.addEventListener('click', attemptLift);
  cancelBtn.addEventListener('click', () => {
    audioManager.playSfx('click');
    closeModal();
  });
  window.addEventListener('keydown', onKeyDown, true);

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!finished) {
      pos += dir * speedForStage(stage) * dt;
      if (pos >= 0.96) {
        pos = 0.96;
        dir = -1;
      } else if (pos <= 0.04) {
        pos = 0.04;
        dir = 1;
      }
      const trackW = track.clientWidth || 492;
      needle.style.transform = `translate3d(${(pos * trackW).toFixed(2)}px, 0, 0)`;
    }
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}
