import type { EnemyKind } from './types';

export interface SouthernRoadScalingInput {
  enemyKind: EnemyKind;
  enemyLevel: number;
  crimsonDuskActive: boolean;
  heroLevel: number;
  healerLevel: number;
  heroMaxHp: number;
  healerMaxHp: number;
  heroAtk: number;
  healerAtk: number;
  heroDef: number;
  healerDef: number;
  silverLungeRank: number;
  thirdMemberInBattle: boolean;
  merchantCompanionInParty: boolean;
  thirdMemberAtk: number;
  thirdMemberResonance: number;
  gearAtkBonus: number;
  gearDefBonus: number;
  gearPowerBonus: number;
  imbuedWeaponCount: number;
  /** Total flat bonus elemental strike damage across equipped imbued weapons */
  imbueStrikeTotal?: number;
  /** Active offensive ATK buff multiplier (meals, elixirs, tarot, etc.) */
  activeAtkBuffMult?: number;
  /** Whether Brent has the Legendary Boomstick equipped (higher multi-shot burst) */
  heroHasBoomstick?: boolean;
  /** Whether Brent or Path has an active Advanced Job */
  heroAdvancedJob?: boolean;
  /** Average Resolve gauge (0..100) across active party members entering battle */
  partyResolveAvg?: number;
  /** Number of individual enemies in this encounter (1 for solo, 2-3 for packs) */
  packSize?: number;
}

export interface SouthernRoadScalingResult {
  enemyLevel: number;
  maxHp: number;
  totalPackHp?: number;
  packSize?: number;
  atk: number;
  def: number;
  damageMitigationMult: number;
  xpReward: number;
  coinReward: number;
  estimatedRounds: number;
  estimatedNormalHitPct: number;
  estimatedHeavyHitPct: number;
}

const SPECIES_MODS: Partial<Record<EnemyKind, { hp: number; atk: number; def: number; reward: number }>> = {
  ghoul: { hp: 0.96, atk: 0.98, def: 0.94, reward: 0.96 },
  phantom: { hp: 0.9, atk: 1.04, def: 0.92, reward: 0.98 },
  wolf_pack: { hp: 0.94, atk: 1.04, def: 0.92, reward: 1.02 },
  bramble_stalker: { hp: 1.04, atk: 1.02, def: 1.04, reward: 1.06 },
  crag_boar: { hp: 0.95, atk: 0.98, def: 0.96, reward: 0.95 },
  storm_hawk: { hp: 0.88, atk: 1.06, def: 0.88, reward: 0.98 },
  mossback_bear: { hp: 1.08, atk: 1.04, def: 1.06, reward: 1.08 },
  briar_treant: { hp: 1.12, atk: 1.02, def: 1.14, reward: 1.12 },
  stonehide_beast: { hp: 1.16, atk: 1.06, def: 1.22, reward: 1.2 },
  shellback_crab: { hp: 1.06, atk: 0.98, def: 1.22, reward: 1.05 },
  tide_stalker: { hp: 0.94, atk: 1.1, def: 0.92, reward: 1.06 },
  kelp_lurker: { hp: 1.12, atk: 1.05, def: 1.08, reward: 1.14 },
  reef_leviathan: { hp: 1.18, atk: 1.08, def: 1.26, reward: 1.24 },
  mossmane_colossus: { hp: 1.0, atk: 1.0, def: 1.45, reward: 1.0 },
  crimson_wolf_pack: { hp: 1.08, atk: 1.12, def: 1.16, reward: 1.28 },
  crimson_phantom: { hp: 1.04, atk: 1.14, def: 1.12, reward: 1.3 },
  crimson_ghoul: { hp: 1.14, atk: 1.12, def: 1.2, reward: 1.34 },
  dusk_harvester: { hp: 1.18, atk: 1.15, def: 1.24, reward: 1.4 },
  dusk_stag: { hp: 1.2, atk: 1.16, def: 1.28, reward: 1.45 },
  cavern_crystal_beetle: { hp: 1.06, atk: 1.02, def: 1.16, reward: 1.08 },
  cavern_myconid: { hp: 0.98, atk: 1.05, def: 0.96, reward: 1.06 },
  cavern_quartz_golem: { hp: 1.14, atk: 1.06, def: 1.22, reward: 1.24 },
  hollow_thorn_hound: { hp: 1.04, atk: 1.08, def: 1.02, reward: 1.1 },
  hollow_moss_sprite: { hp: 0.94, atk: 1.06, def: 0.98, reward: 1.08 },
  hollow_heartwood_stag: { hp: 1.16, atk: 1.08, def: 1.18, reward: 1.28 },
  ruin_tide_shade: { hp: 1.0, atk: 1.1, def: 1.02, reward: 1.14 },
  ruin_gargoyle: { hp: 1.14, atk: 1.06, def: 1.22, reward: 1.16 },
  ruin_null_knight: { hp: 1.18, atk: 1.12, def: 1.24, reward: 1.32 },
  wreck_barnacle_mariner: { hp: 1.04, atk: 1.08, def: 1.06, reward: 1.14 },
  wreck_bilge_wisp: { hp: 0.94, atk: 1.12, def: 0.94, reward: 1.12 },
  wreck_dread_bosun: { hp: 1.18, atk: 1.12, def: 1.2, reward: 1.34 },
  grotto_glass_jelly: { hp: 0.96, atk: 1.1, def: 0.98, reward: 1.14 },
  grotto_coral_crawler: { hp: 1.12, atk: 1.04, def: 1.24, reward: 1.16 },
  grotto_tideglass_warden: { hp: 1.2, atk: 1.12, def: 1.26, reward: 1.36 },
  beacon_gale_gull: { hp: 0.92, atk: 1.14, def: 0.92, reward: 1.16 },
  beacon_salt_knight: { hp: 1.14, atk: 1.08, def: 1.24, reward: 1.18 },
  beacon_storm_keeper: { hp: 1.22, atk: 1.14, def: 1.28, reward: 1.4 },
  cloister_warden: { hp: 1.24, atk: 1.06, def: 1.2, reward: 1.32 },
  vigil_echoblade: { hp: 1.08, atk: 1.14, def: 1.04, reward: 1.28 },
  tapestry_wisp: { hp: 0.96, atk: 1.1, def: 1.0, reward: 1.24 },
  mimic: { hp: 1.18, atk: 1.12, def: 1.08, reward: 1.45 },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Estimates the party's peak burst DPR against an enemy's DEF, factoring in:
 * - Strongest offensive skills (Silver Lunge / Boomstick Barrage / Holy Judgment / Twilight Sever / Fatespun arts)
 * - Equipped weapon imbuement strike bonuses & synergy
 * - Active meal / alchemy / tarot ATK buffs
 * - Amortized Resolve Surge burst output (weighted by current banked Resolve)
 */
function estimatePartyPeakBurstDpr(
  input: SouthernRoadScalingInput,
  enemyDef: number,
  targetRounds: number,
  isBoss: boolean
): number {
  const hasThird = input.thirdMemberInBattle || input.merchantCompanionInParty;
  const lungeRank = Math.min(3, Math.max(0, input.silverLungeRank));
  const advBonus = input.heroAdvancedJob ? 0.14 : 0;

  // 1. Strongest reliable skills per active party member (with modest crit expectation)
  const heroSkillMult = (input.heroHasBoomstick ? 1.98 : 1.48) + lungeRank * 0.14 + advBonus;
  const heroGross = input.heroAtk * heroSkillMult * 1.08 + input.gearPowerBonus * 0.16;

  const healerSkillMult = 1.32 + advBonus;
  const healerGross = input.healerAtk * healerSkillMult + input.gearPowerBonus * 0.22;

  const thirdPower = Math.max(input.thirdMemberAtk, input.thirdMemberResonance);
  const thirdSkillMult = input.merchantCompanionInParty ? 1.82 : 1.56;
  const thirdGross = hasThird ? thirdPower * thirdSkillMult : 0;

  const heroDefWeight = isBoss ? 0.5 : 0.45;
  const healerDefWeight = isBoss ? 0.45 : 0.4;
  const heroNet = Math.max(18, heroGross - enemyDef * heroDefWeight);
  const healerNet = Math.max(12, healerGross - enemyDef * healerDefWeight) * 0.65;
  const thirdNet = thirdGross > 0 ? Math.max(24, thirdGross - enemyDef * 0.4) : 0;

  // 2. Elemental weapon imbuements & active offensive buffs
  const imbueCount = Math.min(3, Math.max(0, input.imbuedWeaponCount));
  const imbueFlat = Math.max(0, input.imbueStrikeTotal ?? imbueCount * 10);
  const imbueSynergyMult = 1 + imbueCount * 0.06;
  const buffMult = clamp(input.activeAtkBuffMult ?? 1.0, 1.0, 1.55);

  // 3. Resolve Surge burst contribution amortized over the fight's target rounds
  const resolveAvg = clamp(input.partyResolveAvg ?? 35, 0, 100);
  const surgeSingleBurst = input.heroAtk * 2.55 + (hasThird ? thirdPower * 2.15 : input.healerAtk * 1.1);
  const surgeWeight = (isBoss ? 0.72 : 0.45) + (resolveAvg / 100) * (isBoss ? 0.58 : 0.45);
  const resolveBurstDpr = (surgeSingleBurst * surgeWeight) / Math.max(2.4, targetRounds);

  const skillAndImbueDpr = (heroNet + healerNet + thirdNet + imbueFlat * 1.15) * imbueSynergyMult * buffMult;
  return Math.max(32, skillAndImbueDpr + resolveBurstDpr);
}

/**
 * Target-rounds scaling formula for overworld field enemies (Northern Moorlands, Southern Road, Southern Coastlands):
 * - Measures effective party peak burst power (strongest skills, equipped gear/imbue bonuses, buffs, and Resolve Surges).
 * - Scales enemy DEF and damage mitigation so solo or 2-3 enemy pack fights collectively last ~2-4 rounds without HP sponge bloat.
 * - Scales per-enemy ATK relative to hero & healer max HP so solo hits deal ~15-25% HP and 2-3 enemy packs apply fair combined pressure.
 */
export function computeSouthernRoadEnemyScaling(input: SouthernRoadScalingInput): SouthernRoadScalingResult {
  const lv = clamp(Math.round(input.enemyLevel), 2, 20);
  const lvProgress = clamp((lv - 2) / 18, 0, 1); // 0 at Lv. 2 -> 1 at Lv. 20
  const sm = SPECIES_MODS[input.enemyKind] ?? { hp: 1.0, atk: 1.0, def: 1.0, reward: 1.0 };
  const packSize = clamp(Math.round(input.packSize ?? 1), 1, 3);

  // 1. Measure effective party power
  const coreAvgLv = (input.heroLevel + input.healerLevel) * 0.5;
  const overLv = Math.max(0, coreAvgLv - lv);
  const hasThird = input.thirdMemberInBattle || input.merchantCompanionInParty;

  // Keep collective HP pools lean & proportional to party size (no damage-sponge HP inflation)
  const partySizeHpMult = input.merchantCompanionInParty ? 1.48 : hasThird ? 1.32 : 1.0;
  const totalPackHpMult = packSize === 2 ? 1.32 : packSize >= 3 ? 1.62 : 1.0;
  const baseCollectiveHp = Math.round((112 + (lv - 2) * 14.5) * partySizeHpMult * sm.hp * totalPackHpMult);

  // 2. Scale enemy Defense & Peak-Burst Damage Mitigation to target ~2-4 rounds collectively
  const baseTargetRounds = (2.55 + lvProgress * 0.9) * (input.crimsonDuskActive ? 1.1 : 1.0);
  const packRoundBias = packSize === 2 ? 1.06 : packSize >= 3 ? 1.12 : 1.0;
  const speciesRoundBias = clamp(0.92 + (sm.def - 1.0) * 0.4, 0.84, 1.15);
  const targetRounds = clamp(baseTargetRounds * speciesRoundBias * packRoundBias, 2.2, 3.85);

  const packDefFactor = packSize === 2 ? 0.94 : packSize >= 3 ? 0.88 : 1.0;
  const rawDef =
    (12 +
      (lv - 2) * 2.5 +
      overLv * 3.2 +
      input.gearAtkBonus * 0.45 +
      input.imbuedWeaponCount * 4.0 +
      (input.merchantCompanionInParty ? 14 : hasThird ? 5 : 0)) *
    sm.def *
    packDefFactor;
  // Cap DEF relative to hero ATK so basic attacks never bounce off for chip damage
  const def = Math.max(5, Math.round(Math.min(rawDef, input.heroAtk * 1.12 + (input.merchantCompanionInParty ? 22 : 0))));

  // Estimate party peak burst DPR (skills + imbues + buffs + Resolve Surges) against this enemy's DEF
  const estPeakBurstDpr = estimatePartyPeakBurstDpr(input, def, targetRounds, false);

  const desiredDpr = baseCollectiveHp / targetRounds;
  const rawMit = desiredDpr / estPeakBurstDpr;
  const damageMitigationMult = Number(clamp(rawMit, 0.24, 0.95).toFixed(3));
  const estFinalDpr = Math.max(1, estPeakBurstDpr * damageMitigationMult);
  // If a duo is under-powered relative to targetRounds, trim collective HP gently so the fight stays within ~2-4 rounds
  const cappedCollectiveHp = estFinalDpr * 3.85 < baseCollectiveHp ? Math.round(estFinalDpr * 3.4) : baseCollectiveHp;
  const perEnemyMaxHp = Math.max(24, Math.round(cappedCollectiveHp / packSize));
  const totalPackHp = perEnemyMaxHp * packSize;
  const estimatedRounds = Number((totalPackHp / estFinalDpr).toFixed(2));

  // 3. Scale per-enemy ATK relative to hero & healer max HP:
  //    Solo normal hits ~15-25% HP; 2-enemy packs ~12-16% each; 3-enemy packs ~9-12% each
  //    so combined Round 1 pressure stays meaningful without 3-enemy one-shot burst.
  const avgCoreMaxHp = Math.max(80, (input.heroMaxHp + input.healerMaxHp) * 0.5);
  const avgCoreDef = Math.max(0, (input.heroDef + input.healerDef) * 0.5);
  const duskThreatMult = input.crimsonDuskActive ? 1.1 : 1.0;
  const packAtkScale = packSize === 2 ? 0.68 : packSize >= 3 ? 0.5 : 1.0;

  const soloTargetNormalPct = clamp((0.165 + lvProgress * 0.055) * sm.atk * duskThreatMult, 0.155, 0.245);
  const targetNormalPct = clamp(soloTargetNormalPct * packAtkScale, 0.085, 0.245);
  const lvGap = Math.max(0, lv - coreAvgLv);
  const lvGapMult = 1 + Math.min(0.85, lvGap * 0.08);
  const defSubFactor = lvGap > 0 ? Math.max(0.36, 0.58 - lvGap * 0.022) : 0.58;

  const desiredNormalDmg = avgCoreMaxHp * targetNormalPct;
  const preGapNormalDmg = desiredNormalDmg / lvGapMult;
  const atk = Math.max(12, Math.round(preGapNormalDmg + avgCoreDef * defSubFactor));

  const estNormalDmg = Math.max(5, atk - avgCoreDef * defSubFactor) * lvGapMult;
  const estHeavyDmg = Math.max(8, atk * 1.42 - avgCoreDef * 0.8 * defSubFactor) * lvGapMult;

  const packRewardMult = packSize === 2 ? 1.3 : packSize >= 3 ? 1.55 : 1.0;
  const xpReward = Math.round((34 + (lv - 2) * 14) * sm.reward * packRewardMult);
  const coinReward = Math.round((16 + (lv - 2) * 7) * sm.reward * packRewardMult);

  return {
    enemyLevel: lv,
    maxHp: perEnemyMaxHp,
    totalPackHp,
    packSize,
    atk,
    def,
    damageMitigationMult,
    xpReward,
    coinReward,
    estimatedRounds,
    estimatedNormalHitPct: Number(((estNormalDmg / avgCoreMaxHp) * 100).toFixed(1)),
    estimatedHeavyHitPct: Number(((estHeavyDmg / avgCoreMaxHp) * 100).toFixed(1)),
  };
}

export interface BossTargetScalingInput extends SouthernRoadScalingInput {
  bossTier: 'sanctuary_boss' | 'scout_patrol_boss' | 'dusk_roaming_boss' | 'northern_world_boss';
  baseMaxHp: number;
  baseXpReward: number;
  baseCoinReward: number;
}

/**
 * 5-8 round boss scaling formula (higher defense/mitigation over HP bloat):
 * - Applies to:
 *   1. Memory-Woven Sanctuary boss
 *   2. Missing Scout Patrol boss
 *   3. Roaming bosses during Crimson Dusk
 *   4. Northern Moorlands open-world bosses after the Level 10 World Refresh
 * - Scales DEF & peak-burst damage mitigation so fights last ~5-8 tactical rounds without bloated HP pools.
 * - Scales ATK relative to hero & healer max HP so normal hits deal ~20-30% HP and signature hits ~35-45% HP.
 */
export function computeBossTargetRoundsScaling(input: BossTargetScalingInput): SouthernRoadScalingResult {
  const bossLv = clamp(Math.round(input.enemyLevel), 10, 20);
  const lvOffset = Math.max(0, bossLv - 10);
  const coreAvgLv = (input.heroLevel + input.healerLevel) * 0.5;
  const overLv = Math.max(0, coreAvgLv - bossLv);

  // Keep boss HP lean (no multi-thousand HP sponge bloat)
  const tierHpBase =
    input.bossTier === 'sanctuary_boss'
      ? 560
      : input.bossTier === 'scout_patrol_boss'
        ? 520
        : input.bossTier === 'northern_world_boss'
          ? 450
          : 460;
  const maxHp = Math.round(Math.min(Math.max(input.baseMaxHp, tierHpBase), tierHpBase + 180) + lvOffset * 24);

  // Target 5-8 tactical rounds
  const targetRounds =
    input.bossTier === 'sanctuary_boss'
      ? 6.6
      : input.bossTier === 'scout_patrol_boss'
        ? 6.2
        : input.bossTier === 'northern_world_boss'
          ? 6.0
          : 5.8;

  // Higher defense over HP bloat
  const tierDefBase =
    input.bossTier === 'sanctuary_boss'
      ? 62
      : input.bossTier === 'scout_patrol_boss'
        ? 58
        : input.bossTier === 'northern_world_boss'
          ? 52
          : 54;
  const def = Math.max(
    34,
    Math.round(
      tierDefBase +
        lvOffset * 3.8 +
        overLv * 4.5 +
        input.gearAtkBonus * 0.62 +
        input.imbuedWeaponCount * 5.5 +
        (input.merchantCompanionInParty ? 18 : 0)
    )
  );

  // Estimate party peak burst DPR (skills + imbues + buffs + Resolve Surges) against boss DEF
  const estPeakBurstDpr = estimatePartyPeakBurstDpr(input, def, targetRounds, true);

  const desiredDpr = maxHp / targetRounds;
  const damageMitigationMult = Number(clamp(desiredDpr / estPeakBurstDpr, 0.16, 0.72).toFixed(3));
  const estFinalDpr = Math.max(1, estPeakBurstDpr * damageMitigationMult);
  const estimatedRounds = Number((maxHp / estFinalDpr).toFixed(2));

  // Scale boss ATK relative to hero & healer max HP:
  // Normal hits ~20-30% HP, signature/heavy hits ~35-45% HP
  const avgCoreMaxHp = Math.max(80, (input.heroMaxHp + input.healerMaxHp) * 0.5);
  const avgCoreDef = Math.max(0, (input.heroDef + input.healerDef) * 0.5);
  const tierNormalPct =
    input.bossTier === 'sanctuary_boss'
      ? 0.245
      : input.bossTier === 'scout_patrol_boss'
        ? 0.235
        : input.bossTier === 'northern_world_boss'
          ? 0.225
          : 0.225;
  const targetNormalPct = clamp(tierNormalPct + (lvOffset / 10) * 0.04, 0.21, 0.285);
  const lvGap = Math.max(0, bossLv - coreAvgLv);
  const lvGapMult = 1 + Math.min(0.85, lvGap * 0.08);
  const defSubFactor = lvGap > 0 ? Math.max(0.36, 0.58 - lvGap * 0.022) : 0.58;

  const desiredNormalDmg = avgCoreMaxHp * targetNormalPct;
  const preGapNormalDmg = desiredNormalDmg / lvGapMult;
  const atk = Math.max(32, Math.round(preGapNormalDmg + avgCoreDef * defSubFactor));

  const sigMult = 1.42;
  const estNormalDmg = Math.max(6, atk - avgCoreDef * defSubFactor) * lvGapMult;
  const estHeavyDmg = Math.max(10, atk * sigMult - avgCoreDef * 0.8 * defSubFactor) * lvGapMult;

  return {
    enemyLevel: bossLv,
    maxHp,
    atk,
    def,
    damageMitigationMult,
    xpReward: Math.max(input.baseXpReward, Math.round(260 + lvOffset * 28)),
    coinReward: Math.max(input.baseCoinReward, Math.round(130 + lvOffset * 16)),
    estimatedRounds,
    estimatedNormalHitPct: Number(((estNormalDmg / avgCoreMaxHp) * 100).toFixed(1)),
    estimatedHeavyHitPct: Number(((estHeavyDmg / avgCoreMaxHp) * 100).toFixed(1)),
  };
}

/**
 * Computes a peak-burst-aware damage mitigation multiplier for story, dungeon, mini-crypt,
 * secret, and arena bosses that use their own HP/ATK/DEF formulas rather than target-rounds scaling.
 * Keeps over-geared burst combos (strongest skills + imbues + Resolve Surges) from skipping boss duels.
 */
export function computeBossBurstMitigation(
  input: SouthernRoadScalingInput,
  bossMaxHp: number,
  bossDef: number,
  targetRounds = 5.2
): number {
  const estPeakBurstDpr = estimatePartyPeakBurstDpr(input, bossDef, targetRounds, true);
  const desiredDpr = Math.max(20, bossMaxHp) / Math.max(3.5, targetRounds);
  return Number(clamp(desiredDpr / estPeakBurstDpr, 0.22, 1.0).toFixed(3));
}


