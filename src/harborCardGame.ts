import { audioManager } from './audio';
import { EQUIPMENT_ITEMS } from './data';
import { gameEvents } from './platform';
import { gameStore } from './state';

interface HarborCard {
  rank: string;
  suit: '⚓' | '🐚' | '⭐' | '🌊';
  value: number;
  isAce?: boolean;
}

type WagerTableId = 'deckhand' | 'captain' | 'admiral';

interface WagerTableConfig {
  id: WagerTableId;
  name: string;
  badge: string;
  accent: string;
  wagers: number[];
  sealsWin: number;
  sealsNatural: number;
  allowDoubleDown: boolean;
  blurb: string;
}

interface HarborPrizeDef {
  id: string;
  category: 'trinket' | 'tome' | 'gear';
  name: string;
  coinCost: number;
  sealCost: number;
  equipmentId?: string;
  storyMode?: 'brent' | 'llew';
  maxPurchases?: number;
  statSummary: string;
  flavor: string;
  tomeBoost?: {
    maxHp?: number;
    maxMp?: number;
    atk?: number;
    def?: number;
  };
}

const WAGER_TABLES: WagerTableConfig[] = [
  {
    id: 'deckhand',
    name: "Deckhand's Table",
    badge: 'Standard',
    accent: '#5b4328',
    wagers: [10, 25, 50, 100],
    sealsWin: 1,
    sealsNatural: 2,
    allowDoubleDown: false,
    blurb: 'Friendly harbor stakes • +1 Anchor Seal per win (+2 on High Tide 21)',
  },
  {
    id: 'captain',
    name: "Captain's Table",
    badge: 'High Stakes',
    accent: '#8a3e16',
    wagers: [150, 250, 400, 600],
    sealsWin: 4,
    sealsNatural: 6,
    allowDoubleDown: true,
    blurb: 'Serious gold on the felt • Double Down unlocked • +4 Anchor Seals per win (+6 on High Tide 21)',
  },
  {
    id: 'admiral',
    name: "Admiral's Vault",
    badge: 'Grand Stakes',
    accent: '#7a1930',
    wagers: [750, 1200, 2000, 3000],
    sealsWin: 12,
    sealsNatural: 18,
    allowDoubleDown: true,
    blurb: 'Back-room fortune stakes • Double Down unlocked • +12 Anchor Seals per win (+18 on High Tide 21)',
  },
];

const HARBOR_PRIZES: HarborPrizeDef[] = [
  // Rare Coastal Trinkets (all party members, both stories)
  {
    id: 'prize_mariner_sextant',
    category: 'trinket',
    name: "Gilded Mariner's Sextant",
    coinCost: 450,
    sealCost: 10,
    equipmentId: 'salted_anchor_compass',
    statSummary: '+9 ATK • +9 DEF • +7 SPD • +36 Max HP • +16 Max WP',
    flavor: "Inlaid brass navigator's trinket prized by Saltport's swiftest privateers.",
  },
  {
    id: 'prize_abyssal_pearl',
    category: 'trinket',
    name: 'Abyssal Pearl Medallion',
    coinCost: 900,
    sealCost: 18,
    equipmentId: 'abyssal_pearl_locket',
    statSummary: '+6 ATK • +15 DEF • +6 SPD • +55 Max HP • +22 Max WP • +10 Heal',
    flavor: 'Iridescent deep-trench pearl wrapped in storm-silver filigree.',
  },
  {
    id: 'prize_corsair_signet',
    category: 'trinket',
    name: "Corsair's Gilded Signet",
    coinCost: 1600,
    sealCost: 30,
    equipmentId: 'corsair_lucky_band',
    statSummary: '+14 ATK • +10 DEF • +9 SPD • +40 Max HP • +25% Resolve Gain',
    flavor: 'Reserved for gamblers who dare the Admiral’s Vault and walk away smiling.',
  },
  // Permanent Stat-Boosting Tomes (entire active party)
  {
    id: 'tome_iron_tide',
    category: 'tome',
    name: 'Codex of the Iron Tide',
    coinCost: 600,
    sealCost: 10,
    maxPurchases: 3,
    statSummary: 'Permanent Party Boost: +18 Max HP & +3 DEF (All Party Members)',
    flavor: 'Salt-cured naval treatise on bracing against squalls and heavy blows.',
    tomeBoost: { maxHp: 18, def: 3 },
  },
  {
    id: 'tome_gilded_gales',
    category: 'tome',
    name: 'Almanac of Gilded Gales',
    coinCost: 750,
    sealCost: 12,
    maxPurchases: 3,
    statSummary: 'Permanent Party Boost: +4 ATK & +12 Max WP (All Party Members)',
    flavor: 'Annotated coastal fencing & warding charts locked beneath Trystan’s counter.',
    tomeBoost: { atk: 4, maxMp: 12 },
  },
  {
    id: 'tome_captains_ledger',
    category: 'tome',
    name: "Captain's Ledger of Fortune",
    coinCost: 1200,
    sealCost: 24,
    maxPurchases: 2,
    statSummary: 'Permanent Party Boost: +5 ATK, +4 DEF, +22 Max HP, +14 Max WP (All Party)',
    flavor: 'A gilded sea-captain’s master chronicle of nerve, poise, and high-stakes triumph.',
    tomeBoost: { atk: 5, def: 4, maxHp: 22, maxMp: 14 },
  },
  // Unique Gear — Main Party
  {
    id: 'prize_tidebreaker_sabre',
    category: 'gear',
    name: 'Tidebreaker Boarding Sabre',
    coinCost: 2200,
    sealCost: 36,
    equipmentId: 'salted_tide_sabre',
    storyMode: 'brent',
    statSummary: 'Weapon • +25 ATK • +9 DEF • +8 SPD • +38 Max HP • +18 Max WP',
    flavor: 'Navy-gilded dueling sabre forged for close-quarters deck skirmishes.',
  },
  {
    id: 'prize_stormglass_rod',
    category: 'gear',
    name: 'Stormglass Beacon Staff',
    coinCost: 2200,
    sealCost: 36,
    equipmentId: 'harbor_stormglass_rod',
    storyMode: 'brent',
    statSummary: 'Staff • +14 ATK • +10 DEF • +6 SPD • +22 Heal • +42 Max HP • +26 Max WP',
    flavor: 'Crowned with lighthouse stormglass that steadies healing tides.',
  },
  // Unique Gear — Sibling Trio Party
  {
    id: 'prize_corsair_twins',
    category: 'gear',
    name: 'Gilded Corsair Twin-Blades',
    coinCost: 2200,
    sealCost: 36,
    equipmentId: 'corsair_twin_rapiers',
    storyMode: 'llew',
    statSummary: 'Twin Blades • +25 ATK • +9 DEF • +8 SPD • +36 Max HP • +18 Max WP',
    flavor: 'Matched maritime dueling blades kept in Trystan’s locked velvet chest.',
  },
  {
    id: 'prize_boarding_axe',
    category: 'gear',
    name: 'Barnacle-Etched Boarding Axe',
    coinCost: 2200,
    sealCost: 36,
    equipmentId: 'sea_iron_boarding_axe',
    storyMode: 'llew',
    statSummary: 'War-Axe • +24 ATK • +12 DEF • +5 SPD • +48 Max HP • +14 Max WP',
    flavor: 'Heavy salt-tempered boarding axe built to cleave oak and armor alike.',
  },
  {
    id: 'prize_tideforged_claymore',
    category: 'gear',
    name: "Tideforged Admiral's Claymore",
    coinCost: 2200,
    sealCost: 36,
    equipmentId: 'tideforged_greatsword',
    storyMode: 'llew',
    statSummary: 'Greatsword • +26 ATK • +10 DEF • +6 SPD • +44 Max HP • +16 Max WP',
    flavor: 'Ceremonial wave-patterned blade reserved for Saltport’s grandest winners.',
  },
];

const SUITS: Array<HarborCard['suit']> = ['⚓', '🐚', '⭐', '🌊'];
const RANKS: Array<{ rank: string; value: number; isAce?: boolean }> = [
  { rank: 'A', value: 11, isAce: true },
  { rank: '2', value: 2 },
  { rank: '3', value: 3 },
  { rank: '4', value: 4 },
  { rank: '5', value: 5 },
  { rank: '6', value: 6 },
  { rank: '7', value: 7 },
  { rank: '8', value: 8 },
  { rank: '9', value: 9 },
  { rank: '10', value: 10 },
  { rank: 'J', value: 10 },
  { rank: 'Q', value: 10 },
  { rank: 'K', value: 10 },
];

function buildDeck(): HarborCard[] {
  const deck: HarborCard[] = [];
  for (const suit of SUITS) {
    for (const r of RANKS) {
      deck.push({ rank: r.rank, suit, value: r.value, isAce: r.isAce });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function handTotal(cards: HarborCard[]): number {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += c.value;
    if (c.isAce) aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return total;
}

const SEAL_BEAT_PREFIX = 'harbor_anchor_seals:';

function getAnchorSeals(): number {
  for (const beat of gameStore.seenStoryBeats) {
    if (beat.startsWith(SEAL_BEAT_PREFIX)) {
      const parsed = Number(beat.slice(SEAL_BEAT_PREFIX.length));
      if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
    }
  }
  return 0;
}

function setAnchorSeals(nextCount: number): void {
  const clamped = Math.max(0, Math.floor(nextCount));
  for (const beat of [...gameStore.seenStoryBeats]) {
    if (beat.startsWith(SEAL_BEAT_PREFIX)) {
      gameStore.seenStoryBeats.delete(beat);
    }
  }
  gameStore.seenStoryBeats.add(`${SEAL_BEAT_PREFIX}${clamped}`);
}

function getTomePurchaseCount(tomeId: string): number {
  const prefix = `harbor_tome_count:${tomeId}:`;
  for (const beat of gameStore.seenStoryBeats) {
    if (beat.startsWith(prefix)) {
      const parsed = Number(beat.slice(prefix.length));
      if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
    }
  }
  return 0;
}

function setTomePurchaseCount(tomeId: string, nextCount: number): void {
  const prefix = `harbor_tome_count:${tomeId}:`;
  for (const beat of [...gameStore.seenStoryBeats]) {
    if (beat.startsWith(prefix)) {
      gameStore.seenStoryBeats.delete(beat);
    }
  }
  gameStore.seenStoryBeats.add(`${prefix}${Math.max(0, Math.floor(nextCount))}`);
}

const MODAL_ID = 'harbor-card-game-modal';

/**
 * Opens "Tide-Draw 21" — a tavern card game inside The Salted Anchor in Saltport Harbor,
 * featuring tiered wager tables (Deckhand's, Captain's, Admiral's Vault) and an exclusive
 * Prize Vault offering rare coastal trinkets, permanent stat-boosting tomes, and unique gear.
 */
export interface HarborCardGameOptions {
  freePlay?: boolean;
  onClose?: () => void;
}

export function openHarborCardGame(options?: HarborCardGameOptions): void {
  const freePlay = Boolean(options?.freePlay);
  const onClose = options?.onClose;
  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  const previousTrack = audioManager.getCurrentTrack();
  audioManager.playBgm('tide_draw');

  let deck: HarborCard[] = buildDeck();
  let playerHand: HarborCard[] = [];
  let dealerHand: HarborCard[] = [];
  let activeTab: 'table' | 'vault' = 'table';
  let tableId: WagerTableId = 'deckhand';
  let phase: 'bet' | 'play' | 'done' = 'bet';
  let wager = 25;
  let activeHandWager = 25;
  let doubledDown = false;
  let freeHands = 0;
  let freeWins = 0;
  let statusMsg = freePlay
    ? 'Free Mode — Pick a table and deal a hand of Tide-Draw 21! No coin is wagered or spent.'
    : "Pick a wager table and deal a hand of Tide-Draw 21! Win Anchor Seals for Trystan's Prize Vault.";
  let showRules = false;

  const getTable = (): WagerTableConfig => WAGER_TABLES.find((t) => t.id === tableId) ?? WAGER_TABLES[0];

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.style.cssText = [
    'position:fixed;inset:0;z-index:2600;',
    'background:rgba(16,12,8,0.74);backdrop-filter:blur(2px);',
    'display:flex;align-items:center;justify-content:center;padding:14px;',
  ].join('');

  const card = document.createElement('div');
  card.style.cssText = [
    'width:min(760px,96vw);max-height:92vh;overflow-y:auto;',
    'background:linear-gradient(170deg,#f9f0d8 0%,#ebd8b0 100%);',
    'border:3px solid #6b4522;border-radius:14px;',
    'box-shadow:0 18px 46px rgba(10,6,2,0.58),inset 0 1px 0 rgba(255,252,240,0.8);',
    'padding:18px 20px;color:#2c1a0e;font-family:Georgia,serif;',
  ].join('');
  overlay.appendChild(card);

  const closeModal = () => {
    window.removeEventListener('keydown', onKeyDown);
    overlay.remove();
    if (previousTrack && previousTrack !== 'none') {
      audioManager.playBgm(previousTrack);
    } else if (freePlay) {
      audioManager.playBgm('none');
    } else {
      audioManager.playBgm('tide_draw');
    }
    gameEvents.emit('ui:close-dialogue');
    onClose?.();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      audioManager.playSfx('click');
      closeModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const drawCard = (): HarborCard => {
    if (deck.length < 10) deck = buildDeck();
    return deck.pop()!;
  };

  const renderCardTile = (c: HarborCard | null): string => {
    if (!c) {
      return `<div style="width:62px;height:86px;border-radius:8px;border:2px solid #5c3a1d;background:repeating-linear-gradient(45deg,#35485e,#35485e 6px,#2a3a4d 6px,#2a3a4d 12px);display:flex;align-items:center;justify-content:center;color:#f5deb3;font-size:20px;box-shadow:0 3px 6px rgba(0,0,0,0.25);">⚓</div>`;
    }
    const isWarm = c.suit === '⭐' || c.suit === '🐚';
    const ink = isWarm ? '#9b2d22' : '#1f3b5c';
    return `
      <div style="width:62px;height:86px;border-radius:8px;border:2px solid #7a522a;background:linear-gradient(180deg,#fffaf0,#f3e5c6);display:flex;flex-direction:column;justify-content:space-between;padding:5px 7px;box-shadow:0 3px 6px rgba(0,0,0,0.2);color:${ink};font-family:'MedievalSharp',Georgia,serif;">
        <div style="font-size:15px;font-weight:700;line-height:1;">${c.rank}</div>
        <div style="font-size:22px;text-align:center;line-height:1;">${c.suit}</div>
        <div style="font-size:13px;font-weight:700;text-align:right;line-height:1;">${c.rank}</div>
      </div>
    `;
  };

  const finishRound = () => {
    phase = 'done';
    const tbl = getTable();
    const pTot = handTotal(playerHand);
    const dTot = handTotal(dealerHand);
    const sealBonus = doubledDown ? 2 : 1;

    if (freePlay) {
      freeHands += 1;
      if (pTot > 21) {
        statusMsg = `Bust at ${pTot}! Dealer Trystan takes the hand.`;
        audioManager.playSfx('click');
      } else if (dTot > 21) {
        freeWins += 1;
        statusMsg = `Dealer busts at ${dTot}! You win the hand!`;
        audioManager.playSfx('victory');
      } else if (pTot === 21 && playerHand.length === 2 && !(dTot === 21 && dealerHand.length === 2)) {
        freeWins += 1;
        statusMsg = '★ High Tide 21! Natural 21 wins the hand!';
        audioManager.playSfx('levelup');
      } else if (pTot > dTot) {
        freeWins += 1;
        statusMsg = `Your ${pTot} beats Trystan's ${dTot}! You win!`;
        audioManager.playSfx('victory');
      } else if (pTot === dTot) {
        statusMsg = `Push at ${pTot}! Tie hand.`;
        audioManager.playSfx('click');
      } else {
        statusMsg = `Dealer Trystan's ${dTot} beats your ${pTot}.`;
        audioManager.playSfx('click');
      }
      render();
      return;
    }

    if (pTot > 21) {
      statusMsg = `Bust at ${pTot}! Dealer Trystan sweeps the ${activeHandWager.toLocaleString()} Coin wager.`;
      audioManager.playSfx('click');
    } else if (dTot > 21) {
      const win = activeHandWager * 2;
      const seals = tbl.sealsWin * sealBonus;
      gameStore.stats.coin += win;
      setAnchorSeals(getAnchorSeals() + seals);
      statusMsg = `Dealer busts at ${dTot}! You win +${activeHandWager.toLocaleString()} Coin & +${seals} Anchor Seal${seals > 1 ? 's' : ''}!`;
      audioManager.playSfx('victory');
    } else if (pTot === 21 && playerHand.length === 2 && !(dTot === 21 && dealerHand.length === 2)) {
      const bonusWin = Math.round(activeHandWager * 2.5);
      const seals = tbl.sealsNatural;
      gameStore.stats.coin += bonusWin;
      setAnchorSeals(getAnchorSeals() + seals);
      statusMsg = `★ High Tide 21! Natural pays +${(bonusWin - activeHandWager).toLocaleString()} Coin & +${seals} Anchor Seals!`;
      audioManager.playSfx('levelup');
    } else if (pTot > dTot) {
      const win = activeHandWager * 2;
      const seals = tbl.sealsWin * sealBonus;
      gameStore.stats.coin += win;
      setAnchorSeals(getAnchorSeals() + seals);
      statusMsg = `Your ${pTot} beats Trystan's ${dTot}! Won +${activeHandWager.toLocaleString()} Coin & +${seals} Anchor Seal${seals > 1 ? 's' : ''}!`;
      audioManager.playSfx('victory');
    } else if (pTot === dTot) {
      gameStore.stats.coin += activeHandWager;
      statusMsg = `Push at ${pTot}! Your ${activeHandWager.toLocaleString()} Coin wager is returned.`;
      audioManager.playSfx('click');
    } else {
      statusMsg = `Dealer Trystan's ${dTot} beats your ${pTot}. Lost ${activeHandWager.toLocaleString()} Coin.`;
      audioManager.playSfx('click');
    }
    gameStore.emitHudUpdate();
    void gameStore.saveNow();
    render();
  };

  const startHand = () => {
    if (!freePlay && gameStore.stats.coin < wager) {
      statusMsg = `Not enough coin for a ${wager.toLocaleString()} Coin wager!`;
      audioManager.playSfx('click');
      render();
      return;
    }
    audioManager.playSfx('click');
    activeHandWager = freePlay ? 0 : wager;
    doubledDown = false;
    if (!freePlay) {
      gameStore.stats.coin -= activeHandWager;
      gameStore.emitHudUpdate();
    }
    playerHand = [drawCard(), drawCard()];
    dealerHand = [drawCard(), drawCard()];
    phase = 'play';
    const pTot = handTotal(playerHand);
    if (pTot === 21) {
      finishRound();
      return;
    }
    statusMsg = freePlay
      ? `${getTable().name} — Free Mode. Draw, Hold${getTable().allowDoubleDown ? ', or Double Down' : ''}!`
      : `${getTable().name} — ${activeHandWager.toLocaleString()} Coin on the felt. Draw, Hold${getTable().allowDoubleDown ? ', or Double Down' : ''}!`;
    render();
  };

  const hit = () => {
    if (phase !== 'play') return;
    audioManager.playSfx('click');
    playerHand.push(drawCard());
    const pTot = handTotal(playerHand);
    if (pTot >= 21) {
      if (pTot === 21) {
        while (handTotal(dealerHand) < 17) dealerHand.push(drawCard());
      }
      finishRound();
    } else {
      statusMsg = `Drew a card — your total is ${pTot}. Draw again or Hold?`;
      render();
    }
  };

  const doubleDown = () => {
    const tbl = getTable();
    if (phase !== 'play' || !tbl.allowDoubleDown || playerHand.length !== 2) return;
    if (!freePlay && gameStore.stats.coin < activeHandWager) {
      statusMsg = `You need another ${activeHandWager.toLocaleString()} Coin to Double Down!`;
      audioManager.playSfx('click');
      render();
      return;
    }
    audioManager.playSfx('click');
    if (!freePlay) {
      gameStore.stats.coin -= activeHandWager;
      activeHandWager *= 2;
      gameStore.emitHudUpdate();
    }
    doubledDown = true;
    playerHand.push(drawCard());
    const pTot = handTotal(playerHand);
    if (pTot <= 21) {
      while (handTotal(dealerHand) < 17) dealerHand.push(drawCard());
    }
    finishRound();
  };

  const stand = () => {
    if (phase !== 'play') return;
    audioManager.playSfx('click');
    while (handTotal(dealerHand) < 17) {
      dealerHand.push(drawCard());
    }
    finishRound();
  };

  const claimPrize = (prize: HarborPrizeDef) => {
    const seals = getAnchorSeals();
    if (prize.equipmentId && gameStore.ownedEquipment.has(prize.equipmentId)) {
      statusMsg = `You already own ${prize.name}! Equip it from the Party Menu (C).`;
      audioManager.playSfx('click');
      render();
      return;
    }
    if (prize.tomeBoost) {
      const bought = getTomePurchaseCount(prize.id);
      if (bought >= (prize.maxPurchases ?? 1)) {
        statusMsg = `You have already mastered all copies of ${prize.name}!`;
        audioManager.playSfx('click');
        render();
        return;
      }
    }
    if (gameStore.stats.coin < prize.coinCost || seals < prize.sealCost) {
      statusMsg = `Need ${prize.coinCost.toLocaleString()} Coin and ${prize.sealCost} Anchor Seals to claim ${prize.name}.`;
      audioManager.playSfx('click');
      render();
      return;
    }

    gameStore.stats.coin -= prize.coinCost;
    setAnchorSeals(seals - prize.sealCost);

    if (prize.equipmentId) {
      gameStore.ownedEquipment.add(prize.equipmentId);
      const eq = EQUIPMENT_ITEMS.find((e) => e.id === prize.equipmentId);
      statusMsg = `★ Claimed ${eq?.name ?? prize.name}! Open Party Menu (C) → Gear to equip it.`;
      audioManager.playSfx('levelup');
    } else if (prize.tomeBoost) {
      const b = prize.tomeBoost;
      const applyToMember = (m: { maxHp: number; hp: number; maxMp: number; mp: number; atk: number; def: number }) => {
        if (b.maxHp) {
          m.maxHp += b.maxHp;
          m.hp = Math.min(m.maxHp, m.hp + b.maxHp);
        }
        if (b.maxMp) {
          m.maxMp += b.maxMp;
          m.mp = Math.min(m.maxMp, m.mp + b.maxMp);
        }
        if (b.atk) m.atk += b.atk;
        if (b.def) m.def += b.def;
      };
      applyToMember(gameStore.stats);
      applyToMember(gameStore.companion);
      applyToMember(gameStore.sullivan);
      setTomePurchaseCount(prize.id, getTomePurchaseCount(prize.id) + 1);
      statusMsg = `★ Studied ${prize.name}! Entire party permanently gained ${prize.statSummary.replace('Permanent Party Boost: ', '')}!`;
      audioManager.playSfx('levelup');
    }

    gameStore.emitHudUpdate();
    void gameStore.saveNow();
    render();
  };

  const renderPrizeCard = (prize: HarborPrizeDef): string => {
    const seals = getAnchorSeals();
    const isOwned = Boolean(prize.equipmentId && gameStore.ownedEquipment.has(prize.equipmentId));
    const tomeBought = prize.tomeBoost ? getTomePurchaseCount(prize.id) : 0;
    const tomeMax = prize.maxPurchases ?? 1;
    const isMaxed = Boolean(prize.tomeBoost && tomeBought >= tomeMax);
    const soldOut = isOwned || isMaxed;
    const canAfford = !soldOut && gameStore.stats.coin >= prize.coinCost && seals >= prize.sealCost;

    const statusBadge = isOwned
      ? '<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#496b44;color:#f6fff2;">OWNED</span>'
      : prize.tomeBoost
        ? `<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:${isMaxed ? '#496b44' : '#7b4d22'};color:#fff7e4;">${tomeBought}/${tomeMax} Read</span>`
        : '<span style="font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#7a1930;color:#fff4da;">EXCLUSIVE</span>';

    return `
      <div style="padding:10px 12px;border-radius:10px;border:1.5px solid ${soldOut ? 'rgba(92,112,82,0.45)' : 'rgba(107,69,34,0.42)'};background:${soldOut ? 'rgba(232,238,220,0.62)' : 'rgba(255,249,233,0.86)'};display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
        <div style="flex:1 1 360px;min-width:220px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:3px;">
            <strong style="font-family:'MedievalSharp',Georgia,serif;font-size:14.5px;color:#3d1d0a;">${prize.name}</strong>
            ${statusBadge}
          </div>
          <div style="font-size:12px;font-weight:700;color:#6e3612;margin-bottom:2px;">${prize.statSummary}</div>
          <div style="font-size:11.5px;color:#5a4129;font-style:italic;">${prize.flavor}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:5px;min-width:136px;">
          <div style="font-size:12px;font-weight:700;color:#4a2b10;">
            ${prize.coinCost.toLocaleString()} Coin • ${prize.sealCost} ⚓
          </div>
          <button
            type="button"
            class="hc-claim-btn ${canAfford ? 'btn-primary' : 'btn-secondary'}"
            data-prize-id="${prize.id}"
            ${soldOut ? 'disabled' : ''}
            style="padding:6px 12px;font-size:12px;opacity:${soldOut ? '0.62' : canAfford ? '1' : '0.78'};cursor:${soldOut ? 'default' : 'pointer'};"
          >
            ${soldOut ? 'Claimed ✓' : canAfford ? 'Claim Reward' : 'Need Coin / Seals'}
          </button>
        </div>
      </div>
    `;
  };

  const render = () => {
    const tbl = getTable();
    const seals = getAnchorSeals();
    const pTot = handTotal(playerHand);
    const dealerVisible = phase === 'play' ? dealerHand.slice(0, 1) : dealerHand;
    const dTotDisplay = phase === 'play' ? `${handTotal(dealerVisible)} + ?` : `${handTotal(dealerHand)}`;

    const rulesHtml = showRules
      ? `
        <div style="margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1.5px dashed rgba(107,69,34,0.45);background:rgba(255,248,230,0.72);font-size:12.5px;line-height:1.45;color:#3d2614;">
          <div style="font-family:'MedievalSharp',Georgia,serif;font-weight:700;color:#6b3b14;margin-bottom:4px;">✦ How to Play Tide-Draw 21</div>
          <div>• <strong>Goal:</strong> Get closer to <strong>21</strong> than Dealer Trystan without going over 21.</div>
          <div>• <strong>Card Values:</strong> Number cards = face value • <strong>J / Q / K</strong> = 10 • <strong>Ace (A)</strong> = 11 or 1.</div>
          <div>• <strong>Higher-Stakes Tables:</strong> Captain's &amp; Admiral's tables unlock <strong>Double Down</strong> (2× wager &amp; 2× Anchor Seals on a single final draw) and award far more <strong>Anchor Seals (⚓)</strong>.</div>
          <div>• <strong>Prize Vault:</strong> Spend your Coin &amp; Anchor Seals in Trystan's Prize Vault for rare coastal trinkets, permanent party stat tomes, and unique gear!</div>
        </div>
      `
      : '';

    let mainBodyHtml = '';
    if (activeTab === 'vault') {
      const isLlew = gameStore.isLlewPartyActive();
      const trinkets = HARBOR_PRIZES.filter((p) => p.category === 'trinket');
      const tomes = HARBOR_PRIZES.filter((p) => p.category === 'tome');
      const gear = HARBOR_PRIZES.filter(
        (p) => p.category === 'gear' && (!p.storyMode || (isLlew ? p.storyMode === 'llew' : p.storyMode === 'brent'))
      );
      mainBodyHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#5a2b0d;margin-bottom:6px;">✦ Rare Coastal Trinkets (Any Party Member)</div>
            <div style="display:flex;flex-direction:column;gap:7px;">${trinkets.map(renderPrizeCard).join('')}</div>
          </div>
          <div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#5a2b0d;margin-bottom:6px;">📖 Permanent Stat-Boosting Tomes (Entire Party)</div>
            <div style="display:flex;flex-direction:column;gap:7px;">${tomes.map(renderPrizeCard).join('')}</div>
          </div>
          <div>
            <div style="font-family:'MedievalSharp',Georgia,serif;font-size:14px;font-weight:700;color:#5a2b0d;margin-bottom:6px;">⚔ Unique Admiral's Vault Gear</div>
            <div style="display:flex;flex-direction:column;gap:7px;">${gear.map(renderPrizeCard).join('')}</div>
          </div>
        </div>
      `;
    } else {
      const tableSelectorHtml =
        phase === 'bet'
          ? `
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:8px;margin-bottom:12px;">
              ${WAGER_TABLES.map((t) => {
                const selected = t.id === tableId;
                return `
                  <button
                    type="button"
                    class="hc-table-btn"
                    data-table="${t.id}"
                    style="text-align:left;padding:9px 11px;border-radius:10px;border:2px solid ${selected ? t.accent : 'rgba(107,69,34,0.34)'};background:${selected ? 'linear-gradient(180deg,#fff7df,#edd39b)' : 'rgba(255,248,230,0.68)'};box-shadow:${selected ? '0 0 0 2px rgba(214,154,54,0.35)' : 'none'};cursor:pointer;color:#2e190b;"
                  >
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px;">
                      <strong style="font-family:'MedievalSharp',Georgia,serif;font-size:13.5px;color:${t.accent};">${t.name}</strong>
                      <span style="font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;background:${t.accent};color:#fff8e8;">${t.badge}</span>
                    </div>
                    <div style="font-size:11px;color:#52371f;line-height:1.35;">${t.wagers[0].toLocaleString()}–${t.wagers[t.wagers.length - 1].toLocaleString()} Coin • +${t.sealsWin} ⚓/win</div>
                  </button>
                `;
              }).join('')}
            </div>
          `
          : '';

      const tableHtml =
        phase === 'bet'
          ? `<div style="text-align:center;padding:14px 12px;border-radius:10px;border:1.5px solid rgba(107,69,34,0.35);background:rgba(46,72,56,0.12);margin-bottom:12px;">
               <div style="font-size:12px;color:#4f3218;margin-bottom:8px;">${tbl.blurb}</div>
               ${
                 freePlay
                   ? ''
                   : `<div style="font-family:'MedievalSharp',Georgia,serif;font-size:15px;color:#3d2410;margin-bottom:10px;">Select Wager (Purse: <strong>${gameStore.stats.coin.toLocaleString()} Coin</strong>)</div>
                      <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                        ${tbl.wagers
                          .map(
                            (amt) =>
                              `<button type="button" class="hc-bet-btn" data-amt="${amt}" style="padding:6px 14px;border-radius:8px;border:2px solid ${wager === amt ? tbl.accent : 'rgba(107,69,34,0.4)'};background:${wager === amt ? 'linear-gradient(180deg,#d8a14c,#b57826)' : '#f5e7c4'};color:${wager === amt ? '#fffaf0' : '#3a2310'};font-family:'MedievalSharp',Georgia,serif;font-weight:700;cursor:pointer;">${amt.toLocaleString()} Coin</button>`
                          )
                          .join('')}
                      </div>`
               }
               <button type="button" id="hc-deal-btn" class="btn-primary" style="padding:8px 22px;font-size:14px;">${freePlay ? 'Deal Free Hand' : `Deal Hand (${wager.toLocaleString()} Coin)`}</button>
             </div>`
          : `<div style="padding:12px 14px;border-radius:10px;border:1.5px solid rgba(74,98,74,0.45);background:linear-gradient(180deg,rgba(44,74,58,0.14),rgba(32,58,44,0.18));margin-bottom:12px;">
               <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:700;color:#5a371a;margin-bottom:8px;">
                 <span>${tbl.name} (${tbl.badge})</span>
                 <span>${freePlay ? `Free Play${doubledDown ? ' (DOUBLED!)' : ''}` : `Wager on Felt: ${activeHandWager.toLocaleString()} Coin${doubledDown ? ' (DOUBLED!)' : ''}`}</span>
               </div>
               <div style="margin-bottom:10px;">
                 <div style="font-size:12px;font-weight:700;color:#4a2e16;margin-bottom:6px;">Dealer Trystan's Hand • Total: <strong>${dTotDisplay}</strong></div>
                 <div style="display:flex;gap:8px;flex-wrap:wrap;">
                   ${dealerHand.map((c, idx) => renderCardTile(phase === 'play' && idx === 1 ? null : c)).join('')}
                 </div>
               </div>
               <div style="border-top:1px dashed rgba(107,69,34,0.3);padding-top:10px;">
                 <div style="font-size:12px;font-weight:700;color:#4a2e16;margin-bottom:6px;">Your Hand • Total: <strong>${pTot}</strong></div>
                 <div style="display:flex;gap:8px;flex-wrap:wrap;">
                   ${playerHand.map((c) => renderCardTile(c)).join('')}
                 </div>
               </div>
             </div>`;

      const canDoubleDown =
        phase === 'play' && tbl.allowDoubleDown && playerHand.length === 2 && (freePlay || gameStore.stats.coin >= activeHandWager);

      const actionRowHtml =
        phase === 'play'
          ? `<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
               <button type="button" id="hc-hit-btn" class="btn-primary" style="padding:8px 20px;font-size:14px;">Draw Card</button>
               <button type="button" id="hc-stand-btn" class="btn-secondary" style="padding:8px 20px;font-size:14px;">Hold (${pTot})</button>
               ${
                 tbl.allowDoubleDown && playerHand.length === 2
                   ? `<button type="button" id="hc-double-btn" class="btn-secondary" style="padding:8px 16px;font-size:13px;border-color:#9e4e18;opacity:${canDoubleDown ? '1' : '0.55'};">${freePlay ? 'Double Down' : `Double Down (+${activeHandWager.toLocaleString()} Coin)`}</button>`
                   : ''
               }
             </div>`
          : phase === 'done'
            ? `<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
                 <button type="button" id="hc-again-btn" class="btn-primary" style="padding:8px 18px;font-size:14px;">${freePlay ? 'Deal Again' : `Deal Again (${wager.toLocaleString()} Coin)`}</button>
                 <button type="button" id="hc-change-bet-btn" class="btn-secondary" style="padding:8px 16px;font-size:13px;">${freePlay ? 'Change Table' : 'Change Table / Wager'}</button>
               </div>`
            : '';

      mainBodyHtml = `${tableSelectorHtml}${tableHtml}${actionRowHtml}`;
    }

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:2px solid rgba(107,69,34,0.32);padding-bottom:10px;margin-bottom:10px;flex-wrap:wrap;">
        <div>
          <div style="font-family:'MedievalSharp',Georgia,serif;font-size:20px;font-weight:700;color:#4a230b;">⚓ Tide-Draw 21 • The Salted Anchor</div>
          <div style="font-size:12px;color:#6c4a28;">
            ${freePlay ? `Free Mode (No Stakes) • Session Wins: <strong>${freeWins} / ${freeHands}</strong>` : `Purse: <strong>${gameStore.stats.coin.toLocaleString()} Coin</strong> • Anchor Seals: <strong>${seals} ⚓</strong>`}
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="hc-rules-toggle" class="btn-secondary" style="font-size:12px;padding:5px 10px;">${showRules ? 'Hide Rules' : 'How to Play'}</button>
          <button type="button" id="hc-close-btn" class="btn-secondary" style="font-size:12px;padding:5px 10px;">Leave Table</button>
        </div>
      </div>
      ${
        freePlay
          ? ''
          : `<div style="display:flex;gap:8px;margin-bottom:10px;">
               <button type="button" id="hc-tab-table" style="flex:1;padding:7px 12px;border-radius:8px;border:2px solid ${activeTab === 'table' ? '#7a4518' : 'rgba(107,69,34,0.35)'};background:${activeTab === 'table' ? 'linear-gradient(180deg,#d8a14c,#b57826)' : '#f2e3bf'};color:${activeTab === 'table' ? '#fffaf0' : '#4a2b10'};font-family:'MedievalSharp',Georgia,serif;font-weight:700;cursor:pointer;">⚓ Card Tables</button>
               <button type="button" id="hc-tab-vault" style="flex:1;padding:7px 12px;border-radius:8px;border:2px solid ${activeTab === 'vault' ? '#7a1930' : 'rgba(107,69,34,0.35)'};background:${activeTab === 'vault' ? 'linear-gradient(180deg,#a62a44,#7a1930)' : '#f2e3bf'};color:${activeTab === 'vault' ? '#fff8e8' : '#4a2b10'};font-family:'MedievalSharp',Georgia,serif;font-weight:700;cursor:pointer;">♛ Trystan's Prize Vault (${seals} ⚓)</button>
             </div>`
      }
      ${rulesHtml}
      <div style="margin-bottom:10px;padding:8px 12px;border-radius:8px;background:rgba(138,88,36,0.12);border-left:3px solid #9b5a1e;font-size:13px;font-weight:600;color:#3d220e;">${statusMsg}</div>
      ${mainBodyHtml}
    `;

    card.querySelector('#hc-close-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeModal();
    });
    card.querySelector('#hc-rules-toggle')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      showRules = !showRules;
      render();
    });
    card.querySelector('#hc-tab-table')?.addEventListener('click', () => {
      if (activeTab === 'table') return;
      audioManager.playSfx('click');
      activeTab = 'table';
      render();
    });
    card.querySelector('#hc-tab-vault')?.addEventListener('click', () => {
      if (activeTab === 'vault') return;
      audioManager.playSfx('click');
      activeTab = 'vault';
      statusMsg = "Exchange Coin & Anchor Seals (⚓) for rare coastal trinkets, permanent party tomes, and unique gear!";
      render();
    });
    card.querySelectorAll<HTMLButtonElement>('.hc-table-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        const nextId = (btn.dataset.table as WagerTableId) ?? 'deckhand';
        tableId = nextId;
        const nextTbl = getTable();
        wager = nextTbl.wagers[0];
        statusMsg = `Seated at ${nextTbl.name} (${nextTbl.badge}). Choose your wager and deal!`;
        render();
      });
    });
    card.querySelectorAll<HTMLButtonElement>('.hc-bet-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        audioManager.playSfx('click');
        wager = Number(btn.dataset.amt ?? tbl.wagers[0]);
        render();
      });
    });
    card.querySelector('#hc-deal-btn')?.addEventListener('click', startHand);
    card.querySelector('#hc-hit-btn')?.addEventListener('click', hit);
    card.querySelector('#hc-stand-btn')?.addEventListener('click', stand);
    card.querySelector('#hc-double-btn')?.addEventListener('click', doubleDown);
    card.querySelector('#hc-again-btn')?.addEventListener('click', startHand);
    card.querySelector('#hc-change-bet-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      phase = 'bet';
      statusMsg = 'Choose your table and wager to deal again!';
      render();
    });
    card.querySelectorAll<HTMLButtonElement>('.hc-claim-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.prizeId;
        const prize = HARBOR_PRIZES.find((p) => p.id === pid);
        if (prize) claimPrize(prize);
      });
    });
  };

  document.body.appendChild(overlay);
  render();
}
