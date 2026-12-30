/**
 * Exact measured head-to-feet height compensation multipliers for party sprites & animations
 * so Brent, Path, and Sullivan maintain an identical visual height regardless of facing
 * direction or whether they are idle, walking, or running.
 */
const PARTY_HEIGHT_COMP: Record<string, number> = {
  // Brent (normalized to exact 300px visual height from 467-501px frames)
  brent: 0.605,
  brent_front: 0.605,
  brent_back: 0.605,
  brent_stand_west: 0.605,
  brent_feathered_stand_east: 0.602,
  brent_feathered_stand_north: 0.599,
  brent_feathered_stand_south: 0.600,
  brent_feathered_stand_west: 0.600,
  brent_unarmed: 1.0,
  brent_unarmed_front: 1.0,
  brent_unarmed_back: 1.0,
  'brent-walk': 0.613,
  'brent-walk-west': 0.613,
  'brent-walk-up': 0.612,
  'brent-walk-down': 0.606,
  'brent-run': 0.617,
  'brent-run-west': 0.617,
  'brent-run-up': 0.642,
  'brent-run-down': 0.636,
  'brent-feathered-walk-east': 0.607,
  'brent-feathered-walk-west': 0.607,
  'brent-feathered-walk-north': 0.606,
  'brent-feathered-walk-south': 0.600,
  'brent-feathered-run-east': 0.619,
  'brent-feathered-run-west': 0.619,
  'brent-feathered-run-north': 0.641,
  'brent-feathered-run-south': 0.621,
  'brent-unarmed-walk': 1.0,
  'brent-unarmed-run': 1.0,
  brent_crouch_side: 1.10,
  brent_crouch_front: 1.07,
  brent_crouch_back: 0.98,
  'brent-crouch-walk': 1.14,

  // Path (normalized to exact 350px visual height from 466-498px frames)
  path_front: 0.706,
  path_back: 0.707,
  path_dunning: 0.711,
  path_stand_west: 0.706,
  'path-walk': 0.719,
  'path-walk-west': 0.717,
  'path-walk-up': 0.723,
  'path-walk-down': 0.709,
  'path-run': 0.706,
  'path-run-west': 0.706,
  'path-run-up': 0.703,
  'path-run-down': 0.751,
  path_crouch_side: 0.87,
  path_crouch_front: 0.95,
  path_crouch_back: 0.75,
  'path-crouch-walk': 0.90,

  // Sullivan (reference body height ~502px)
  sullivan: 1.0,
  sullivan_front: 1.0,
  sullivan_veiled: 1.0,
  'sullivan-walk': 1.022,
  'sullivan-walk-down': 1.035,
  sullivan_back: 1.195,
  'sullivan-walk-up': 1.196,
  'sullivan-run': 1.213,
  'sullivan-run-up': 1.196,
  'sullivan-run-down': 1.035,
};

export function getPartyAnimScaleComp(key: string): number {
  return PARTY_HEIGHT_COMP[key] ?? 1.0;
}

export function resolveBrentPoseKey(
  dir: 'left' | 'right' | 'up' | 'down',
  moving: boolean,
  running: boolean,
  feathered: boolean
): string {
  if (feathered) {
    const d = dir === 'left' ? 'west' : dir === 'right' ? 'east' : dir === 'up' ? 'north' : 'south';
    if (moving) return `brent-feathered-${running ? 'run' : 'walk'}-${d}`;
    return `brent_feathered_stand_${d}`;
  }
  if (moving) {
    const pfx = running ? 'brent-run' : 'brent-walk';
    if (dir === 'up') return `${pfx}-up`;
    if (dir === 'down') return `${pfx}-down`;
    if (dir === 'left') return `${pfx}-west`;
    return pfx;
  }
  if (dir === 'up') return 'brent_back';
  if (dir === 'down') return 'brent_front';
  if (dir === 'left') return 'brent_stand_west';
  return 'brent';
}

/**
 * Measured opaque pixel heights for Nick's idle, walk, and run sprites/sheets
 * so every pose and animation renders at an identical visual height.
 */
const NICK_OPAQUE_HEIGHT: Record<string, number> = {
  npc_nick_revealed: 524,
  npc_nick: 524,
  nick_side: 611,
  nick_back: 614,
  'nick-walk-side': 497,
  'nick-walk-front': 496,
  'nick-walk-back': 496,
  'nick-run-side': 484,
  'nick-run-front': 495,
  'nick-run-back': 477,
};

export function getNickScaleForHeight(key: string, targetHeightPx: number): number {
  const rawH = NICK_OPAQUE_HEIGHT[key] ?? 496;
  return targetHeightPx / rawH;
}

/**
 * Exact measured opaque pixel heights for Pemberton, Orion, and Hawke across
 * unarmed, casual, and armed idle/walk/run sprites & spritesheets so they never
 * shrink or resize when switching between idle, walk, run, or cardinal directions.
 */
const LLEW_VISUAL_HEIGHT: Record<string, number> = {
  // Pemberton unarmed
  pemberton_unarmed: 496,
  pemberton_unarmed_front: 485,
  pemberton_unarmed_back: 488,
  'pemberton-unarmed-walk': 484,
  'pemberton-unarmed-walk-down': 484,
  'pemberton-unarmed-walk-up': 498,
  'pemberton-unarmed-run': 441,
  'pemberton-unarmed-run-down': 471,
  'pemberton-unarmed-run-up': 447,
  // Orion unarmed
  orion_unarmed: 504,
  orion_unarmed_front: 477,
  orion_unarmed_back: 260,
  'orion-unarmed-walk': 236,
  'orion-unarmed-walk-down': 464,
  'orion-unarmed-walk-up': 272,
  'orion-unarmed-run': 219,
  'orion-unarmed-run-down': 466,
  'orion-unarmed-run-up': 246,
  // Hawke unarmed
  hawke_unarmed: 437,
  hawke_unarmed_front: 451,
  hawke_unarmed_back: 462,
  'hawke-unarmed-walk': 433,
  'hawke-unarmed-walk-down': 451,
  'hawke-unarmed-walk-up': 456,
  'hawke-unarmed-run': 406,
  'hawke-unarmed-run-down': 444,
  'hawke-unarmed-run-up': 445,
  // Pemberton casual
  pemberton_casual: 243,
  pemberton_casual_front: 260,
  pemberton_casual_back: 308,
  'pemberton-casual-walk': 239,
  'pemberton-casual-walk-down': 263,
  'pemberton-casual-walk-up': 323,
  // Orion casual
  orion_casual: 248,
  orion_casual_front: 248,
  orion_casual_back: 248,
  'orion-casual-walk': 245,
  'orion-casual-walk-down': 242,
  'orion-casual-walk-up': 243,
  // Hawke casual
  hawke_casual: 258,
  hawke_casual_front: 263,
  hawke_casual_back: 248,
  'hawke-casual-walk': 264,
  'hawke-casual-walk-down': 269,
  'hawke-casual-walk-up': 242,
  // Armed run sheets
  'pemberton-run': 471,
  'pemberton-run-down': 465,
  'pemberton-run-up': 468,
  'orion-run': 426,
  'orion-run-down': 476,
  'orion-run-up': 458,
  'hawke-run': 477,
  'hawke-run-down': 484,
  'hawke-run-up': 472,
  // Pemberton armed base
  pemberton: 504,
  pemberton_front: 485,
  pemberton_back: 504,
  'pemberton-walk': 498,
  'pemberton-walk-down': 484,
  'pemberton-walk-up': 498,
  // Pemberton transformed crimson battle sprite & animations
  pemberton_crimson: 501,
  pemberton_crimson_battle: 501,
  'pemberton-crimson-battle-idle': 501,
  'pemberton-crimson-attack': 309,
  'pemberton-crimson-rally': 382,
  'pemberton-crimson-hurt': 450,
  'pemberton-crimson-victory': 387,
  // Orion armed base
  orion: 485,
  orion_front: 475,
  orion_back: 487,
  'orion-walk': 483,
  'orion-walk-down': 473,
  'orion-walk-up': 490,
  // Hawke armed base
  hawke: 438,
  hawke_front: 477,
  hawke_back: 504,
  'hawke-walk': 430,
  'hawke-walk-down': 492,
  'hawke-walk-up': 494,
  // Hawke travel outfit (second leg of L Story from next morning onward)
  hawke_travel: 438,
  hawke_travel_front: 477,
  hawke_travel_back: 504,
  'hawke-travel-walk': 448,
  'hawke-travel-walk-down': 479,
  'hawke-travel-walk-up': 488,
  'hawke-travel-run': 440,
  'hawke-travel-run-down': 458,
  'hawke-travel-run-up': 469,
  // Hawke unarmed travel outfit (inside Llew house & estate grounds)
  hawke_travel_unarmed: 450,
  hawke_travel_unarmed_front: 481,
  hawke_travel_unarmed_back: 467,
  'hawke-travel-unarmed-walk': 444,
  'hawke-travel-unarmed-walk-down': 487,
  'hawke-travel-unarmed-walk-up': 445,
  'hawke-travel-unarmed-run': 422,
  'hawke-travel-unarmed-run-down': 471,
  'hawke-travel-unarmed-run-up': 421,
};

export function getLlewScaleForHeight(
  key: string,
  targetHeightPx: number,
  fallbackFrameHeight = 512
): number {
  const vh = LLEW_VISUAL_HEIGHT[key];
  return targetHeightPx / Math.max(1, vh ?? fallbackFrameHeight);
}

/** Overall scale-down (~9%) for mounted Llew brothers & their horses across overworld zones. */
export const LLEW_MOUNTED_SCALE_MULT = 0.91;

/** Unmounted Llew horses match the scaled-down mounted horse sprites 1:1. */
export const UNMOUNTED_LLEW_HORSE_SCALE_MULT = 1.0;

/**
 * Exact measured opaque pixel heights for Sovereign, Ironwood, and Cinder across
 * idle, walk, run, and rear sprites & spritesheets so Llew mounts stay the exact same
 * visual size in every direction and animation state (rear entries use the standing
 * base frame height so the horse rises naturally without shrinking).
 */
const HORSE_OPAQUE_HEIGHT: Record<string, number> = {
  // Sovereign (Pemberton)
  sovereign_tack_steed: 491,
  sovereign_tack_steed_walk: 386,
  sovereign_tack_steed_run: 264,
  sovereign_tack_steed_rear: 282,
  sovereign_tack_steed_front: 220,
  sovereign_tack_steed_front_walk: 134,
  sovereign_tack_steed_back: 220,
  sovereign_tack_steed_back_walk: 220,
  // Ironwood (Orion)
  ironwood_draft_warhorse: 469,
  ironwood_draft_warhorse_run: 297,
  ironwood_draft_warhorse_rear: 346,
  ironwood_draft_warhorse_front: 489,
  ironwood_draft_warhorse_front_walk: 239,
  ironwood_draft_warhorse_back: 348,
  ironwood_draft_warhorse_back_walk: 239,
  // Cinder (Hawke)
  cinder_tack_courser: 431,
  cinder_tack_courser_walk: 309,
  cinder_tack_courser_run: 267,
  cinder_tack_courser_rear: 291,
  cinder_tack_courser_front: 476,
  cinder_tack_courser_front_walk: 233,
  cinder_tack_courser_back: 322,
  cinder_tack_courser_back_walk: 237,
  // Standard rideable horses (Brent & Path) — normalized across all directions & animations
  wild_horse_chestnut: 215,
  wild_horse_chestnut_walk: 213,
  wild_horse_chestnut_run: 213,
  wild_horse_dapple: 248,
  wild_horse_dapple_walk: 247,
  wild_horse_dapple_run: 252,
  wild_horse_black: 225,
  wild_horse_black_walk: 219,
  wild_horse_black_run: 225,
  wild_horse_palomino: 246,
  wild_horse_palomino_walk: 251,
  wild_horse_palomino_run: 256,
  wild_horse_front: 248,
  wild_horse_front_walk: 231,
  wild_horse_back: 248,
  wild_horse_back_walk: 249,
};

export function getHorseScaleForHeight(
  textureKey: string,
  targetHeightPx: number,
  fallbackFrameHeight = 256
): number {
  const oh = HORSE_OPAQUE_HEIGHT[textureKey];
  return targetHeightPx / Math.max(1, oh ?? fallbackFrameHeight);
}


