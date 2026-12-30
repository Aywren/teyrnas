import { audioManager } from './audio';
import { BRIARHOLLOW_BOUNTIES } from './data';
import { gameEvents } from './platform';
import { gameStore } from './state';
import type { BountyContractDefinition } from './types';

export interface BountyBoardOpenPayload {
  tab?: 'standard' | 'special';
  feedback?: string;
  onAcceptSpawn?: (b: BountyContractDefinition) => void;
  onClaimSparkles?: (isSpecial: boolean, isGraveyard: boolean) => void;
}

const MODAL_ID = 'briarhollow-bounty-board-modal';

/**
 * Clean, parchment-styled storybook Bounty Board modal with clear tabs
 * between Standard Bounties and Special Hunt Contracts, structured cards,
 * progress badges, and crisp Accept/Claim buttons.
 */
export function openRedesignedBountyBoard(payload: BountyBoardOpenPayload = {}): void {
  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  const standardBounties = BRIARHOLLOW_BOUNTIES.filter((b) => b.tier !== 'special');
  const specialBounties = BRIARHOLLOW_BOUNTIES.filter((b) => b.tier === 'special');

  const countReady = (list: BountyContractDefinition[]) =>
    list.filter((b) => gameStore.slainBounties.has(b.id) && !gameStore.claimedBounties.has(b.id)).length;
  const countClaimed = (list: BountyContractDefinition[]) =>
    list.filter((b) => gameStore.claimedBounties.has(b.id)).length;

  let activeTab: 'standard' | 'special' =
    payload.tab ?? (countReady(specialBounties) > 0 && countReady(standardBounties) === 0 ? 'special' : 'standard');
  let statusBanner = payload.feedback ?? '';

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2550;',
    'background:rgba(16,11,7,0.72);backdrop-filter:blur(2px);',
    'display:flex;align-items:center;justify-content:center;padding:16px;',
  ].join('');

  const panel = document.createElement('div');
  panel.style.cssText = [
    'width:min(860px,96vw);max-height:90vh;display:flex;flex-direction:column;',
    'background:linear-gradient(170deg,#f9f0d8 0%,#ebd8b0 100%);',
    'border:3px solid #6b4522;border-radius:14px;',
    'box-shadow:0 20px 50px rgba(10,6,2,0.6),inset 0 1px 0 rgba(255,252,240,0.82);',
    'color:#2c1a0e;font-family:Georgia,serif;overflow:hidden;',
  ].join('');
  overlay.appendChild(panel);

  const closeModal = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    gameEvents.emit('ui:dialogue-state', false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      audioManager.playSfx('click');
      closeModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);
  gameEvents.emit('ui:dialogue-state', true);

  const render = () => {
    const stdReady = countReady(standardBounties);
    const specialReady = countReady(specialBounties);
    const stdClaimed = countClaimed(standardBounties);
    const specialClaimed = countClaimed(specialBounties);
    const visible = activeTab === 'special' ? specialBounties : standardBounties;

    const introText =
      activeTab === 'special'
        ? 'High-tier hunt contracts for notorious monsters across the realm. Pays extra Coin, Dusk Marks, and rare Alchemy Workbench materials.'
        : 'Weathered parchment warrants pinned beneath Briarhollow\'s brass lantern. Accept a contract, track down the target, and return here to claim your reward.';

    const cardsHtml = visible
      .map((b) => {
        const claimed = gameStore.claimedBounties.has(b.id);
        const slain = gameStore.slainBounties.has(b.id);
        const accepted = gameStore.acceptedBounties.has(b.id);
        const prog = gameStore.getBountyProgress(b.id);

        const badgeBg = claimed
          ? '#4a6b48'
          : slain
            ? '#b56e14'
            : accepted
              ? '#345882'
              : '#7d5b3a';
        const badgeLabel = claimed
          ? 'CLAIMED ✓'
          : slain
            ? 'READY TO CLAIM!'
            : accepted
              ? prog.target > 1
                ? `ACTIVE • ${prog.current}/${prog.target}`
                : 'ACTIVE'
              : 'AVAILABLE';

        const lvBadge = b.recommendedLevel
          ? `<span style="padding:2px 7px;border-radius:999px;background:rgba(122,48,26,0.14);color:#7a2e16;font-size:10.5px;font-weight:700;">Lv. ${b.recommendedLevel}+</span>`
          : '';

        const actionBtn = claimed
          ? `<span style="font-size:11.5px;font-weight:700;color:#3d5e3a;">✓ Completed &amp; Claimed</span>`
          : slain
            ? `<button type="button" class="btn-primary bb-claim-btn" data-id="${b.id}" style="font-size:12px;padding:6px 14px;">Claim Reward</button>`
            : accepted
              ? `<span style="font-size:11.5px;color:#2c4d73;font-style:italic;">Tracked in Quest Journal (Q)</span>`
              : `<button type="button" class="btn-secondary bb-accept-btn" data-id="${b.id}" style="font-size:12px;padding:6px 14px;">Accept ${b.tier === 'special' ? 'Contract' : 'Bounty'}</button>`;

        return `
          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:12px 14px;border-radius:10px;border:1.5px solid ${slain && !claimed ? '#c28122' : 'rgba(107,69,34,0.34)'};background:${claimed ? 'rgba(232,223,200,0.68)' : 'linear-gradient(175deg,rgba(255,250,238,0.96),rgba(244,232,202,0.92))'};box-shadow:0 2px 6px rgba(32,18,6,0.08);opacity:${claimed ? '0.82' : '1'};">
            <div>
              <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:5px;">
                <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#2e190b;line-height:1.2;">${b.tier === 'special' ? '★ ' : ''}${b.title}</div>
                <span style="flex-shrink:0;padding:2px 8px;border-radius:999px;background:${badgeBg};color:#fffaf0;font-size:10px;font-weight:700;letter-spacing:0.04em;">${badgeLabel}</span>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <span style="padding:2px 7px;border-radius:999px;background:rgba(107,69,34,0.12);color:#5c3a1a;font-size:10.5px;font-weight:600;">📍 ${b.region}</span>
                ${lvBadge}
              </div>
              <div style="font-size:12px;line-height:1.42;color:#3d2817;margin-bottom:8px;">${b.description}</div>
            </div>
            <div style="border-top:1px dashed rgba(107,69,34,0.28);padding-top:8px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
              <div style="font-size:11.5px;color:#5a3714;flex:1;min-width:140px;"><strong>Reward:</strong> ${b.rewardSummary}</div>
              <div>${actionBtn}</div>
            </div>
          </div>
        `;
      })
      .join('');

    panel.innerHTML = `
      <div style="padding:16px 20px 12px;border-bottom:2px solid rgba(107,69,34,0.3);background:linear-gradient(180deg,rgba(244,230,196,0.9),rgba(235,216,174,0.75));">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px;">
          <div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:21px;font-weight:700;color:#4a230b;">📜 Briarhollow Bounty Board</div>
            <div style="font-size:12.5px;color:#5f4022;margin-top:2px;">${introText}</div>
          </div>
          <button type="button" id="bb-close-btn" class="btn-secondary" style="font-size:12.5px;padding:6px 14px;flex-shrink:0;">Close [Esc]</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          <button type="button" id="bb-tab-standard" style="padding:7px 14px;border-radius:8px;border:2px solid ${activeTab === 'standard' ? '#8c4b18' : 'rgba(107,69,34,0.35)'};background:${activeTab === 'standard' ? 'linear-gradient(180deg,#d8a14c,#b57826)' : 'rgba(255,248,232,0.85)'};color:${activeTab === 'standard' ? '#fffaf0' : '#4a2b12'};font-family:'MedievalSharp',Georgia,serif;font-size:13px;font-weight:700;cursor:pointer;">
            Standard Bounties (${stdClaimed}/${standardBounties.length})${stdReady > 0 ? ` • ${stdReady} Ready!` : ''}
          </button>
          <button type="button" id="bb-tab-special" style="padding:7px 14px;border-radius:8px;border:2px solid ${activeTab === 'special' ? '#7a3310' : 'rgba(107,69,34,0.35)'};background:${activeTab === 'special' ? 'linear-gradient(180deg,#9c461e,#752e10)' : 'rgba(255,248,232,0.85)'};color:${activeTab === 'special' ? '#fffaf0' : '#4a2b12'};font-family:'MedievalSharp',Georgia,serif;font-size:13px;font-weight:700;cursor:pointer;">
            ★ Special Hunt Contracts (${specialClaimed}/${specialBounties.length})${specialReady > 0 ? ` • ${specialReady} Ready!` : ''}
          </button>
          <span style="margin-left:auto;font-size:12px;font-weight:700;color:#5b3918;">🪙 Purse: ${gameStore.stats.coin} Coin</span>
        </div>
      </div>
      ${
        statusBanner
          ? `<div style="margin:10px 20px 0;padding:8px 12px;border-radius:8px;background:rgba(155,98,32,0.14);border-left:3px solid #9b5a1e;font-size:12.5px;font-weight:600;color:#3d220e;">${statusBanner}</div>`
          : ''
      }
      <div style="padding:14px 20px 18px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:12px;">
        ${cardsHtml}
      </div>
    `;

    panel.querySelector('#bb-close-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeModal();
    });
    panel.querySelector('#bb-tab-standard')?.addEventListener('click', () => {
      if (activeTab !== 'standard') {
        audioManager.playSfx('click');
        activeTab = 'standard';
        statusBanner = '';
        render();
      }
    });
    panel.querySelector('#bb-tab-special')?.addEventListener('click', () => {
      if (activeTab !== 'special') {
        audioManager.playSfx('click');
        activeTab = 'special';
        statusBanner = '';
        render();
      }
    });

    panel.querySelectorAll<HTMLButtonElement>('.bb-accept-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const b = BRIARHOLLOW_BOUNTIES.find((entry) => entry.id === id);
        if (!b) return;
        if (gameStore.acceptBounty(b.id)) {
          audioManager.playSfx('click');
          payload.onAcceptSpawn?.(b);
          statusBanner = `✦ Accepted ${b.tier === 'special' ? 'Special Hunt Contract' : 'Bounty'}: ${b.title} (${b.region})! Track it in your Quest Journal (Q).`;
          render();
        }
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('.bb-claim-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const b = BRIARHOLLOW_BOUNTIES.find((entry) => entry.id === id);
        if (!b) return;
        const res = gameStore.claimBounty(b.id);
        if (res) {
          const isGraveyard = gameStore.isGraveyardBounty(b.id);
          const isSpecial = b.tier === 'special';
          if (isGraveyard || isSpecial) {
            payload.onClaimSparkles?.(isSpecial, isGraveyard);
          } else {
            audioManager.playSfx(res.leveledUp ? 'levelup' : 'victory');
          }
          const prefix = isSpecial
            ? '★ Special Hunt Contract Complete! '
            : isGraveyard
              ? '★ Moorland Graveyard Bounty Complete! '
              : '✦ ';
          statusBanner = `${prefix}Reward claimed for ${b.title}! Received: ${res.summary}${res.leveledUp ? ` (LEVEL UP! Lv. ${res.newLevel})` : ''}`;
          render();
        }
      });
    });
  };

  document.body.appendChild(overlay);
  render();
}
