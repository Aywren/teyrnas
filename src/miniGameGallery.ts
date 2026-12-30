import { audioManager } from './audio';
import { openOrionDiceMiniGame } from './diceGame';
import { openUnderwaterFishingMiniGame, type FishingEnvironment } from './fishingMiniGame';
import { openHarborCardGame } from './harborCardGame';
import { gameEvents } from './platform';
import type { HorseRaceDifficulty } from './scenes/HorseRaceScene';
import { gameStore } from './state';
import type { GalleryProgressSnapshot } from './conceptArtGallery';

const MODAL_ID = 'minigame-gallery-modal';

interface MiniGameCardDef {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  previewImage: string;
  previewStyle?: string;
  lockedHint: string;
  isUnlocked: (p: GalleryProgressSnapshot) => boolean;
}

const seen = (p: GalleryProgressSnapshot, ...beats: string[]): boolean =>
  beats.some((b) => p.seenStoryBeats.has(b));

const MINI_GAMES: MiniGameCardDef[] = [
  {
    id: 'dice',
    title: 'Hearthside Dice with Orion',
    subtitle: 'Briarhollow Inn • Three-Dice Tavern Bones',
    description:
      'Cast three ivory dice against Orion Llew in a friendly no-stakes match. Lucky Pairs add +2 and Crown Triples add +6.',
    previewImage: 'assets/backgrounds/cutscene_inn_llews.jpg',
    previewStyle: 'transform:scale(1.65);transform-origin:50% 62%;',
    lockedHint: "Clear the Llew brothers' roadblock and meet Orion at the Briarhollow Inn.",
    isUnlocked: (p) =>
      p.llewAmbushCleared ||
      seen(p, 'llew_intro_cutscene', 'llew_town_intercept', 'llew_brothers_clash', 'llew_roadblock_retreated', 'orion_inn_dice_unlocked'),
  },
  {
    id: 'fishing',
    title: 'Underwater Fishing',
    subtitle: 'Briarhollow Pond • River • Saltport Ocean',
    description:
      'Cast your line into calm ponds, rushing rivers, or the open Saltport coast. Pick your water below and reel in rare catches for fun!',
    previewImage: 'assets/backgrounds/fishing_cross_section_freshwater.jpg',
    lockedHint: 'Begin a journey in any save slot to unlock free fishing.',
    isUnlocked: (p) => p.hasAnySave,
  },
  {
    id: 'card_game',
    title: 'Tide-Draw 21',
    subtitle: 'The Salted Anchor • Saltport Harbor',
    description:
      "Test your luck against Dealer Trystan across Deckhand's, Captain's, and Admiral's tables with zero coin required.",
    previewImage: 'assets/backgrounds/interior_salted_anchor.png',
    previewStyle: 'transform:scale(1.52);transform-origin:58% 58%;',
    lockedHint: 'Reach Saltport Harbor on the Southern Coast to unlock.',
    isUnlocked: (p) =>
      p.visitedLocations.has('ft_coast_pass') ||
      seen(p, 'llew_story_started', 'llew_story_dispatch_recovered', 'llew_story_saltport_brawl_won', 'llew_story_saltport_brawl_active_lock'),
  },
  {
    id: 'horse_race',
    title: 'Estate Meadow Derby',
    subtitle: 'Branwen Estate • Race vs. Finch',
    description:
      "Saddle up and race Finch's palomino across hurdle-lined meadow tracks. Choose Easy, Medium, or Hard course distance!",
    previewImage: 'assets/backgrounds/horse_race_track.png',
    lockedHint: 'Visit the Branwen Estate on the eastern road to unlock.',
    isUnlocked: (p) =>
      p.visitedLocations.has('ft_branwen_home') ||
      seen(p, 'branwen_home_welcome_seen', 'branwen_home_feast_done', 'llew_visited_branwen_home'),
  },
  {
    id: 'tavern_brawl',
    title: 'Salted Anchor Tavern Brawl',
    subtitle: 'Saltport Harbor • Orion Unarmed Brawler',
    description:
      'Throw punches, kicks, and barrel-dodges as Orion Llew against Captain Brinehook Garrick and his pirate crew!',
    previewImage: 'assets/backgrounds/brawl_salted_anchor_bg.png',
    lockedHint: 'Play through the Salted Anchor Tavern Brawl in L Story to unlock.',
    isUnlocked: (p) =>
      seen(p, 'llew_story_saltport_brawl_won', 'llew_story_saltport_brawl_active_lock', 'llew_story_dispatch_recovered'),
  },
];

let selectedRaceDiff: HorseRaceDifficulty = 'medium';
let selectedFishEnv: FishingEnvironment = 'pond';

export async function openMiniGameGallery(): Promise<void> {
  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  const progress = await gameStore.getGalleryProgressSnapshot('title');

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2500;',
    'background:rgba(12,14,18,0.82);backdrop-filter:blur(4px);',
    'display:flex;align-items:center;justify-content:center;padding:18px;',
  ].join('');

  const card = document.createElement('div');
  card.className = 'parchment';
  card.style.cssText = [
    'width:min(980px,96vw);max-height:90vh;overflow-y:auto;',
    'padding:22px 24px;border-radius:14px;',
    'border:3px solid #6b4522;',
    'box-shadow:0 22px 60px rgba(0,0,0,0.65);',
    'color:#2a1b0e;',
  ].join('');
  overlay.appendChild(card);

  const closeGallery = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      audioManager.playSfx('click');
      closeGallery();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const unlockedCount = MINI_GAMES.filter((g) => g.isUnlocked(progress)).length;

  const render = () => {
    const cardsHtml = MINI_GAMES.map((g) => {
      const unlocked = g.isUnlocked(progress);

      let extraControls = '';
      if (unlocked && g.id === 'horse_race') {
        const diffs: Array<{ id: HorseRaceDifficulty; label: string }> = [
          { id: 'easy', label: 'Easy (8,400m)' },
          { id: 'medium', label: 'Medium (10,800m)' },
          { id: 'hard', label: 'Hard (13,800m)' },
        ];
        extraControls = `
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
            ${diffs
              .map(
                (d) =>
                  `<button type="button" class="mg-diff-btn" data-diff="${d.id}" style="padding:4px 9px;border-radius:6px;font-size:11.5px;font-weight:700;cursor:pointer;border:1.5px solid ${selectedRaceDiff === d.id ? '#8b241d' : 'rgba(107,69,34,0.38)'};background:${selectedRaceDiff === d.id ? '#9e2b22' : '#f7ebd1'};color:${selectedRaceDiff === d.id ? '#fff8ec' : '#3d2410'};">${d.label}</button>`
              )
              .join('')}
          </div>
        `;
      } else if (unlocked && g.id === 'fishing') {
        const envs: Array<{ id: FishingEnvironment; label: string }> = [
          { id: 'pond', label: 'Pond' },
          { id: 'river', label: 'River' },
          { id: 'ocean', label: 'Ocean' },
        ];
        extraControls = `
          <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
            ${envs
              .map(
                (ev) =>
                  `<button type="button" class="mg-fish-env-btn" data-env="${ev.id}" style="padding:4px 10px;border-radius:6px;font-size:11.5px;font-weight:700;cursor:pointer;border:1.5px solid ${selectedFishEnv === ev.id ? '#1f5e75' : 'rgba(107,69,34,0.38)'};background:${selectedFishEnv === ev.id ? '#246b85' : '#f7ebd1'};color:${selectedFishEnv === ev.id ? '#f2fbff' : '#3d2410'};">${ev.label}</button>`
              )
              .join('')}
          </div>
        `;
      }

      return `
        <div style="display:flex;flex-direction:column;justify-content:space-between;border-radius:12px;overflow:hidden;border:2px solid ${unlocked ? 'rgba(107,69,34,0.45)' : 'rgba(90,78,66,0.32)'};background:${unlocked ? 'rgba(255,250,238,0.88)' : 'rgba(222,213,196,0.58)'};box-shadow:0 4px 14px rgba(20,12,4,0.14);opacity:${unlocked ? '1' : '0.84'};">
          <div>
            <div style="height:132px;position:relative;overflow:hidden;background:#1e262b;border-bottom:1.5px solid rgba(107,69,34,0.3);">
              <img src="${g.previewImage}" alt="${g.title}" style="width:100%;height:100%;object-fit:cover;${g.previewStyle ?? ''}${unlocked ? '' : 'filter:grayscale(0.9) brightness(0.45);'}" />
              <span style="position:absolute;top:8px;right:8px;font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:${unlocked ? '#2e6b3e' : '#4a3d33'};color:#fff8ec;">
                ${unlocked ? '✦ Unlocked' : '🔒 Locked'}
              </span>
            </div>
            <div style="padding:12px 14px 8px;">
              <div style="font-family:'MedievalSharp',Georgia,serif;font-size:17px;font-weight:700;color:#3d1d0a;margin-bottom:2px;">${g.title}</div>
              <div style="font-size:11.5px;font-weight:700;color:#7a4b20;margin-bottom:6px;">${g.subtitle}</div>
              <div style="font-size:12.5px;line-height:1.45;color:#4a3320;">
                ${unlocked ? g.description : `<em>${g.lockedHint}</em>`}
              </div>
              ${extraControls}
            </div>
          </div>
          <div style="padding:8px 14px 14px;">
            <button
              type="button"
              class="mg-play-btn ${unlocked ? 'btn-primary' : 'btn-secondary'}"
              data-game="${g.id}"
              ${unlocked ? '' : 'disabled'}
              style="width:100%;padding:8px 14px;font-size:13.5px;${unlocked ? '' : 'opacity:0.55;cursor:not-allowed;'}"
            >
              ${unlocked ? 'Play Free Mode' : 'Locked'}
            </button>
          </div>
        </div>
      `;
    }).join('');

    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;flex-wrap:wrap;border-bottom:2px solid rgba(107,69,34,0.3);padding-bottom:12px;margin-bottom:16px;">
        <div>
          <div style="font-size:11.5px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#8a2c22;">Free Play Arcade • No Coin Required</div>
          <h2 style="font-family:'MedievalSharp',Georgia,serif;font-size:26px;margin:2px 0 4px;color:#3b1e0a;">Mini-Game Gallery</h2>
          <div style="font-size:13px;color:#5a3d24;">Replay unlocked mini-games just for fun (${unlockedCount} / ${MINI_GAMES.length} unlocked across your saves).</div>
        </div>
        <button type="button" id="mg-close-btn" class="btn-secondary" style="padding:7px 16px;font-size:14px;">Close</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(275px,1fr));gap:14px;">
        ${cardsHtml}
      </div>
    `;

    card.querySelector('#mg-close-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeGallery();
    });

    card.querySelectorAll<HTMLButtonElement>('.mg-diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        selectedRaceDiff = (btn.dataset.diff as HorseRaceDifficulty) || 'medium';
        render();
      });
    });

    card.querySelectorAll<HTMLButtonElement>('.mg-fish-env-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        selectedFishEnv = (btn.dataset.env as FishingEnvironment) || 'pond';
        render();
      });
    });

    card.querySelectorAll<HTMLButtonElement>('.mg-play-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.game;
        if (!id) return;
        audioManager.unlock();
        audioManager.playSfx('click');
        closeGallery();

        if (id === 'dice') {
          openOrionDiceMiniGame({
            freePlay: true,
            onClose: () => {
              void openMiniGameGallery();
            },
          });
        } else if (id === 'card_game') {
          openHarborCardGame({
            freePlay: true,
            onClose: () => {
              void openMiniGameGallery();
            },
          });
        } else if (id === 'fishing') {
          const spotNames: Record<FishingEnvironment, string> = {
            pond: 'Briarhollow Pond (Free Mode)',
            river: 'Southern River (Free Mode)',
            ocean: 'Saltport Coast (Free Mode)',
          };
          const launchFreeFishing = () => {
            openUnderwaterFishingMiniGame({
              spotName: spotNames[selectedFishEnv],
              environment: selectedFishEnv,
              onCaught: (result) => {
                gameEvents.emit('ui:show-dialogue', {
                  speaker: 'Free Mode Fishing • Catch!',
                  portrait: 'brent',
                  speakerTone: 'brent',
                  noAutoSplit: true,
                  body: `You reeled in a ${result.weightLbs.toFixed(1)} lb ${result.label} (${result.sizeClass}) with your ${result.rod.name}!\n\n✦ Free Mode: Just for fun—no inventory or save changes.`,
                  actions: [
                    {
                      label: 'Cast Again',
                      primary: true,
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');
                        launchFreeFishing();
                      },
                    },
                    {
                      label: 'Back to Mini-Games',
                      onClick: () => {
                        audioManager.playSfx('click');
                        gameEvents.emit('ui:close-dialogue');
                        void openMiniGameGallery();
                      },
                    },
                  ],
                });
              },
              onCancel: () => {
                void openMiniGameGallery();
              },
            });
          };
          launchFreeFishing();
        } else if (id === 'horse_race') {
          gameEvents.emit('ui:start-free-minigame-scene', {
            scene: 'HorseRaceScene',
            data: { difficulty: selectedRaceDiff, freePlay: true },
          });
        } else if (id === 'tavern_brawl') {
          gameEvents.emit('ui:start-free-minigame-scene', {
            scene: 'TavernBrawlScene',
            data: { freePlay: true },
          });
        }
      });
    });
  };

  document.body.appendChild(overlay);
  render();
}
