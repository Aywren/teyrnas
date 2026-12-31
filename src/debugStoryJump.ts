import { audioManager } from './audio';
import { gameEvents } from './platform';
import { gameStore } from './state';
import type { PrototypeRealmId } from './types';

const MODAL_ID = 'debug-story-jump-modal';
let debugMapOverlayEnabled = false;

export function isDebugMapOverlayEnabled(): boolean {
  return debugMapOverlayEnabled;
}

export function setDebugMapOverlayEnabled(enabled: boolean): void {
  debugMapOverlayEnabled = enabled;
  gameEvents.emit('debug:map-overlay-toggle', enabled);
}

type PartyPreset = 'b_story' | 'l_story_pem' | 'l_story_no_pem' | 'm_story' | 'hearthguard_trio';

function applyPartyPreset(preset: PartyPreset): void {
  if (preset === 'b_story') {
    if (gameStore.isLlewPartyActive()) {
      gameStore.switchBackToBrentParty();
    }
    gameStore.activePartyBranch = 'brent';
    gameStore.seenStoryBeats.delete('llew_story_pemberton_taken');
    gameStore.seenStoryBeats.delete('llew_pemberton_taken');
    gameStore.emitHudUpdate();
    return;
  }
  if (preset === 'l_story_pem') {
    if (!gameStore.isLlewPartyActive()) {
      gameStore.switchToLlewBrothersPath();
    }
    gameStore.activePartyBranch = 'llew_brothers';
    for (const beat of [
      'llew_pemberton_taken',
      'llew_story_pemberton_taken',
      'llew_story_completed',
      'starwell_artifact_recovered',
      'llew_story_owen_asked_gray',
      'llew_stronghold_found',
    ]) {
      gameStore.seenStoryBeats.delete(beat);
    }
    gameStore.emitHudUpdate();
    return;
  }
  if (preset === 'l_story_no_pem') {
    if (!gameStore.isLlewPartyActive()) {
      gameStore.switchToLlewBrothersPath();
    }
    gameStore.activePartyBranch = 'llew_brothers';
    gameStore.seenStoryBeats.add('llew_story_pemberton_taken');
    gameStore.emitHudUpdate();
    return;
  }
  if (preset === 'm_story') {
    gameStore.startMergedStory();
    gameStore.emitHudUpdate();
    return;
  }
  if (preset === 'hearthguard_trio') {
    if (!gameStore.isMergedStoryActive()) {
      gameStore.startMergedStory();
    }
    gameStore.activateHearthguardParty();
    gameStore.emitHudUpdate();
  }
}

export function openDebugStoryJump(): void {
  const existing = document.getElementById(MODAL_ID);
  if (existing) {
    existing.remove();
    return;
  }

  let starwellParty: PartyPreset = gameStore.isLlewPartyActive()
    ? gameStore.isPembertonAbsent()
      ? 'l_story_no_pem'
      : 'l_story_pem'
    : 'l_story_pem';

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2900;',
    'background:rgba(10,12,16,0.82);backdrop-filter:blur(3px);',
    'display:flex;align-items:center;justify-content:center;padding:16px;',
  ].join('');

  const card = document.createElement('div');
  card.className = 'parchment';
  card.style.cssText = [
    'width:min(820px,96vw);max-height:90vh;overflow-y:auto;',
    'padding:20px 22px;border-radius:12px;',
    'border:3px solid #6b4522;color:#2a1b0e;',
    'box-shadow:0 20px 55px rgba(0,0,0,0.65);',
  ].join('');
  overlay.appendChild(card);

  const closeModal = () => {
    window.removeEventListener('keydown', onKey);
    overlay.remove();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' || e.key === 'F9') {
      e.preventDefault();
      closeModal();
    }
  };
  window.addEventListener('keydown', onKey);

  const render = () => {
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:2px solid rgba(107,69,34,0.3);padding-bottom:10px;margin-bottom:14px;">
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:1.3px;text-transform:uppercase;color:#8a2c22;">Developer Warp Tool • Press F9 Anytime</div>
          <h2 style="font-family:'MedievalSharp',Georgia,serif;font-size:23px;margin:2px 0 0;color:#3b1e0a;">Debug Story &amp; Room Jump</h2>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" id="dbg-map-overlay" style="padding:6px 12px;border-radius:6px;font-size:12.5px;font-weight:700;cursor:pointer;border:1.5px solid ${debugMapOverlayEnabled ? '#246b3e' : 'rgba(107,69,34,0.45)'};background:${debugMapOverlayEnabled ? '#2e7d4a' : '#f7ebd1'};color:${debugMapOverlayEnabled ? '#f4fff7' : '#3d2410'};">Map Coords &amp; Bounds: ${debugMapOverlayEnabled ? 'ON' : 'OFF'}</button>
          <button type="button" id="dbg-close" class="btn-secondary" style="padding:6px 14px;font-size:13px;">Close</button>
        </div>
      </div>
      <div style="font-size:12.5px;color:#5a3d24;margin-bottom:14px;">
        Jumps directly to a story chapter without overwriting your saved slots unless you save in-game.
      </div>

      <div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;font-weight:700;color:#4a230b;margin-bottom:8px;">✦ Story &amp; Area Warps</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(225px,1fr));gap:8px;margin-bottom:8px;">
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="overworld" style="text-align:left;padding:8px 10px;font-size:12.5px;">B Story • Briarhollow Overworld</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="manor" style="text-align:left;padding:8px 10px;font-size:12.5px;">B Story • Stellmere Manor</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="llew_mansion" style="text-align:left;padding:8px 10px;font-size:12.5px;">B Story • Llew Family Mansion</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="branwen_home" style="text-align:left;padding:8px 10px;font-size:12.5px;">B Story • Branwen Homestead</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="southern_road" style="text-align:left;padding:8px 10px;font-size:12.5px;">B Story • Southern Road</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="l_coast" style="text-align:left;padding:8px 10px;font-size:12.5px;">L Story • Southern Coast (With Pem)</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="l_starwell_with_pem" style="text-align:left;padding:8px 10px;font-size:12.5px;">L Story • Before Starwell (With Pem)</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="l_starwell_medallion" style="text-align:left;padding:8px 10px;font-size:12.5px;border-color:#8a2233;color:#631422;font-weight:700;">L Story • Starwell Medallion (Post-Boss)</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="l_coast_no_pem" style="text-align:left;padding:8px 10px;font-size:12.5px;">L Story • Southern Coast (Pem Absent)</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="m_story" style="text-align:left;padding:8px 10px;font-size:12.5px;">M Story • Merged Party Coast</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="stronghold" style="text-align:left;padding:8px 10px;font-size:12.5px;">Hearthguard Trio • Stronghold</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="cloister" style="text-align:left;padding:8px 10px;font-size:12.5px;">Hearthguard Trio • Sunken Cloister</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="cloister2_boss_test" style="text-align:left;padding:8px 10px;font-size:12.5px;border-color:#2e6b4e;color:#1b4733;font-weight:700;">Hearthguard Trio • Hidden Way 2 (Lv. 20 Boss Test)</button>
        <button type="button" class="btn-secondary dbg-story-btn" data-jump="reunion_1_test" style="text-align:left;padding:8px 10px;font-size:12.5px;border-color:#2e6b4e;color:#1b4733;font-weight:700;">✦ Test • Reunion 1 Cutscene</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="final_battle_save_spot" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Final Battle • Save Spot (All Lv. 20)</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="final_battle_part4" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Final Battle 4 • Post-Battle Cutscene</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="red_starwell_coast" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Red Story • Outside Sunken Starwell</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="red_breach_aftermath" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Red Story • Starwell Breach Aftermath</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="fin_story_1" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Epilogue • Branwen Home</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="fin_story_5" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Epilogue 5 • Stellmere & Starwell</button>
        <button type="button" class="btn-primary dbg-story-btn" data-jump="fin_story_6" style="text-align:left;padding:8px 10px;font-size:12.5px;font-weight:700;">★ Epilogue 6 • Journey Home & Ending</button>
      </div>
    `;

    card.querySelector('#dbg-close')?.addEventListener('click', closeModal);

    card.querySelector('#dbg-map-overlay')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      setDebugMapOverlayEnabled(!debugMapOverlayEnabled);
      render();
    });

    card.querySelectorAll<HTMLButtonElement>('.dbg-story-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const jump = btn.dataset.jump;
        const g = window.game;
        if (!jump || !g) return;
        audioManager.unlock();
        audioManager.playSfx('click');
        closeModal();
        gameEvents.emit('ui:close-dialogue');

        if (jump === 'overworld') {
          applyPartyPreset('b_story');
          g.enterOverworld?.();
        } else if (jump === 'manor') {
          applyPartyPreset('b_story');
          g.enterManor?.('foyer');
        } else if (jump === 'llew_mansion') {
          applyPartyPreset('b_story');
          g.enterLlewMansion?.('hall');
        } else if (jump === 'branwen_home') {
          applyPartyPreset('b_story');
          g.enterBranwenHome?.('exterior_grounds');
        } else if (jump === 'southern_road') {
          applyPartyPreset('b_story');
          g.enterSouthernRoad?.();
        } else if (jump === 'l_coast') {
          applyPartyPreset('l_story_pem');
          g.enterSouthernCoast?.();
        } else if (jump === 'l_starwell_with_pem') {
          applyPartyPreset('l_story_pem');
          gameStore.seenStoryBeats.add('llew_coastal_garrick_defeated');
          g.enterSouthernCoast?.({ x: 6450, y: 3110 }, { facing: 'up' });
        } else if (jump === 'l_starwell_medallion') {
          gameStore.seenStoryBeats.delete('m_story_started');
          gameStore.seenStoryBeats.delete('merged_story_active');
          gameStore.seenStoryBeats.delete('red_story_started');
          gameStore.seenStoryBeats.delete('red_story_3_done');
          gameStore.seenStoryBeats.delete('red_story_breach_done');
          applyPartyPreset('l_story_pem');
          gameStore.seenStoryBeats.add('llew_coastal_garrick_defeated');
          gameStore.defeatedSpawnIds.add('realm_boss_starwell_abomination');
          gameStore.seenStoryBeats.delete('starwell_artifact_recovered');
          gameStore.seenStoryBeats.delete('pemberton_crimson_transformed');
          g.enterPrototypeRealm?.('sunken_starwell' as PrototypeRealmId, 'starwell_sanctum');
        } else if (jump === 'l_coast_no_pem') {
          applyPartyPreset('l_story_no_pem');
          g.enterSouthernCoast?.({ x: 3820, y: 1220 });
        } else if (jump === 'm_story') {
          applyPartyPreset('m_story');
          g.enterSouthernCoast?.();
        } else if (jump === 'stronghold') {
          applyPartyPreset('hearthguard_trio');
          g.enterPrototypeRealm?.('stronghold_interior' as PrototypeRealmId);
        } else if (jump === 'cloister') {
          applyPartyPreset('hearthguard_trio');
          g.enterPrototypeRealm?.('sunken_cloister_part1' as PrototypeRealmId);
        } else if (jump === 'cloister2_boss_test') {
          gameStore.prepareHiddenWay2BossTest();
          g.enterPrototypeRealm?.('sunken_cloister_part2' as PrototypeRealmId, 'cloister2_northern_gallery');
        } else if (jump === 'reunion_1_test') {
          applyPartyPreset('hearthguard_trio');
          g.startReunionTest?.();
        } else if (jump === 'final_battle_save_spot') {
          g.startFinalBattleSaveSpot?.();
        } else if (jump === 'final_battle_part4') {
          g.startFinalBattlePostBattle4?.();
        } else if (jump === 'red_starwell_coast') {
          g.startRedStoryStarwellCoastTest?.();
        } else if (jump === 'red_breach_aftermath') {
          g.startRedStoryBreachAftermathTest?.();
        } else if (jump === 'fin_story_1') {
          g.startFinStory1Test?.();
        } else if (jump === 'fin_story_5') {
          g.startFinStory5Test?.();
        } else if (jump === 'fin_story_6') {
          g.startFinStory6Test?.();
        }
      });
    });
  };

  document.body.appendChild(overlay);
  render();
}
