import { LLEW_MOUNTED_SCALE_MULT } from './spriteScale';

export type MountedStoryTrack = 'b_story' | 'l_story';

export type MountedRiderId =
  | 'brent'
  | 'path'
  | 'nick'
  | 'sullivan'
  | 'pemberton'
  | 'orion'
  | 'hawke';

export type MountedOverworldZone = 'overworld' | 'southern_road' | 'southern_coast';

export type MountedFacingDir = 'left' | 'right' | 'up' | 'down';

export interface DirectionSeatOrigins {
  idle: number;
  walk: number;
  run: number;
}

export interface MountedHorseAnchor {
  /** Horizontal offset when facing right (negated when facing left). */
  sideDx: number;
  /** Optional horizontal offset when moving right (overrides sideDx while moving). */
  movingSideDx?: number;
  /** Vertical horse offset below rider anchor in side view. */
  sideDy: number;
  /** Vertical horse offset below rider anchor in front/back view. */
  vertDy: number;
  /** Uniform scale multiplier applied to the horse anchor offset (e.g. Llew mounted scale). */
  seatScale?: number;
  /** Optional zone-specific overrides for horse anchor offsets. */
  zoneOverrides?: Partial<Record<MountedOverworldZone, Partial<Pick<MountedHorseAnchor, 'sideDx' | 'sideDy' | 'vertDy'>>>>;
}

export interface MountedRiderSeatProfile {
  riderId: MountedRiderId;
  story: MountedStoryTrack;
  side: DirectionSeatOrigins;
  down: DirectionSeatOrigins;
  up: DirectionSeatOrigins;
  /** Optional zone-specific origin overrides when a zone uses different horse scaling. */
  zoneOriginOverrides?: Partial<
    Record<
      MountedOverworldZone,
      Partial<{
        side: DirectionSeatOrigins;
        down: DirectionSeatOrigins;
        up: DirectionSeatOrigins;
      }>
    >
  >;
  horseAnchor: MountedHorseAnchor;
  /** Character-specific horse height multiplier per zone (independent of party slot). */
  horseScaleMult?: Partial<Record<MountedOverworldZone, number>>;
}

/**
 * B Story character-specific mounted saddle positions & horse anchors.
 * Keyed strictly by character identity (never party slot number).
 */
export const B_STORY_MOUNTED_CONFIG: Record<'brent' | 'path' | 'nick' | 'sullivan', MountedRiderSeatProfile> = {
  brent: {
    riderId: 'brent',
    story: 'b_story',
    // Seated snugly in the saddle across Northern Moorlands, Southern Road, and Southern Coastlands
    // so Brent rides right on the horse's back while idling, walking, and running.
    side: { idle: 0.965, walk: 0.945, run: 0.94 },
    down: { idle: 1.0, walk: 0.97, run: 0.965 },
    up: { idle: 0.98, walk: 0.955, run: 0.95 },
    zoneOriginOverrides: {
      southern_coast: {
        side: { idle: 1.03, walk: 1.01, run: 1.005 },
        down: { idle: 1.08, walk: 1.055, run: 1.05 },
        up: { idle: 1.065, walk: 1.045, run: 1.04 },
      },
    },
    horseAnchor: {
      sideDx: 9,
      sideDy: 34,
      vertDy: 28,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.08,
      southern_coast: 1.08,
    },
  },
  path: {
    riderId: 'path',
    story: 'b_story',
    // Preserved exactly as-is: Path already sits cleanly on his white horse across all zones.
    side: { idle: 1.0, walk: 0.895, run: 0.87 },
    down: { idle: 1.05, walk: 0.945, run: 0.92 },
    up: { idle: 1.02, walk: 0.915, run: 0.89 },
    zoneOriginOverrides: {
      southern_coast: {
        side: { idle: 1.05, walk: 1.05, run: 1.05 },
        down: { idle: 1.06, walk: 1.06, run: 1.06 },
        up: { idle: 1.05, walk: 1.05, run: 1.05 },
      },
    },
    horseAnchor: {
      sideDx: 9,
      sideDy: 34,
      vertDy: 28,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.0,
      southern_coast: 1.0,
    },
  },
  nick: {
    riderId: 'nick',
    story: 'b_story',
    // Raised cleanly during side-view walk/run on Barley (512px ride sheet vs 1024px idle sprite)
    // so Nick sits squarely on top of Barley's saddle and transitions smoothly between idle, walk, and run.
    side: { idle: 1.05, walk: 1.10, run: 1.11 },
    down: { idle: 1.07, walk: 1.07, run: 1.07 },
    up: { idle: 1.05, walk: 1.05, run: 1.05 },
    zoneOriginOverrides: {
      southern_coast: {
        side: { idle: 1.06, walk: 1.11, run: 1.12 },
        down: { idle: 1.12, walk: 1.12, run: 1.12 },
        up: { idle: 1.10, walk: 1.10, run: 1.10 },
      },
    },
    horseAnchor: {
      sideDx: 9,
      sideDy: 42,
      vertDy: 36,
      zoneOverrides: {
        southern_coast: {
          sideDy: 38,
          vertDy: 32,
        },
      },
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.0,
      southern_coast: 1.0,
    },
  },
  sullivan: {
    riderId: 'sullivan',
    story: 'b_story',
    side: { idle: 1.0, walk: 0.925, run: 0.895 },
    down: { idle: 1.04, walk: 0.965, run: 0.935 },
    up: { idle: 1.01, walk: 0.935, run: 0.905 },
    horseAnchor: {
      sideDx: 9,
      sideDy: 34,
      vertDy: 28,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.0,
      southern_coast: 1.0,
    },
  },
};

/**
 * L Story (and M Story merged party) character-specific mounted saddle positions & horse anchors.
 * Keyed strictly by character identity (never party slot number).
 */
export const L_STORY_MOUNTED_CONFIG: Record<'pemberton' | 'orion' | 'hawke', MountedRiderSeatProfile> = {
  pemberton: {
    riderId: 'pemberton',
    story: 'l_story',
    side: { idle: 1.04, walk: 1.04, run: 1.04 },
    down: { idle: 1.06, walk: 1.06, run: 1.06 },
    up: { idle: 1.09, walk: 1.09, run: 1.09 },
    horseAnchor: {
      sideDx: 3,
      sideDy: 34,
      vertDy: 28,
      seatScale: LLEW_MOUNTED_SCALE_MULT,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.08,
      southern_coast: 1.08,
    },
  },
  orion: {
    riderId: 'orion',
    story: 'l_story',
    side: { idle: 1.07, walk: 1.07, run: 1.07 },
    down: { idle: 1.06, walk: 1.06, run: 1.06 },
    up: { idle: 1.09, walk: 1.09, run: 1.09 },
    horseAnchor: {
      sideDx: 3,
      sideDy: 34,
      vertDy: 28,
      seatScale: LLEW_MOUNTED_SCALE_MULT,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.0,
      southern_coast: 1.0,
    },
  },
  hawke: {
    riderId: 'hawke',
    story: 'l_story',
    side: { idle: 1.04, walk: 1.04, run: 1.04 },
    down: { idle: 1.06, walk: 1.06, run: 1.06 },
    up: { idle: 1.04, walk: 1.04, run: 1.04 },
    horseAnchor: {
      sideDx: -4,
      movingSideDx: 2,
      sideDy: 32,
      vertDy: 26,
      seatScale: LLEW_MOUNTED_SCALE_MULT,
    },
    horseScaleMult: {
      overworld: 1.0,
      southern_road: 1.0,
      southern_coast: 1.0,
    },
  },
};

export const MOUNTED_RIDER_CONFIG: Record<MountedRiderId, MountedRiderSeatProfile> = {
  ...B_STORY_MOUNTED_CONFIG,
  ...L_STORY_MOUNTED_CONFIG,
};

/**
 * Resolves the concrete character identity currently occupying an overworld sprite slot,
 * cleanly separating B Story and L Story party rosters so mounted offsets are always
 * looked up by character identity rather than slot index.
 */
export function resolveMountedRiderId(
  slot: 'lead' | 'companion' | 'third',
  opts: {
    isLlewParty: boolean;
    isPembertonAbsent: boolean;
    isNickInParty: boolean;
  }
): MountedRiderId {
  if (opts.isLlewParty) {
    if (opts.isPembertonAbsent) {
      if (slot === 'lead') return 'orion';
      return 'hawke';
    }
    if (slot === 'lead') return 'pemberton';
    if (slot === 'companion') return 'orion';
    return 'hawke';
  }
  if (slot === 'lead') return 'brent';
  if (slot === 'companion') return 'path';
  return opts.isNickInParty ? 'nick' : 'sullivan';
}

export function getMountedRiderSeatOriginY(
  riderId: MountedRiderId,
  dir: MountedFacingDir,
  moving: boolean,
  isSprinting: boolean,
  zone: MountedOverworldZone
): number {
  const profile = MOUNTED_RIDER_CONFIG[riderId];
  const zoneOverride = profile.zoneOriginOverrides?.[zone];
  const dirKey: 'side' | 'down' | 'up' = dir === 'left' || dir === 'right' ? 'side' : dir;
  const origins = zoneOverride?.[dirKey] ?? profile[dirKey];
  if (!moving) return origins.idle;
  return isSprinting ? origins.run : origins.walk;
}

export function getMountedHorseAnchorOffset(
  riderId: MountedRiderId,
  dir: MountedFacingDir,
  moving: boolean,
  zone: MountedOverworldZone
): { dx: number; dy: number } {
  const anchor = MOUNTED_RIDER_CONFIG[riderId].horseAnchor;
  const zoneOv = anchor.zoneOverrides?.[zone];
  const scale = anchor.seatScale ?? 1.0;
  const baseSideDx = moving && anchor.movingSideDx !== undefined ? anchor.movingSideDx : (zoneOv?.sideDx ?? anchor.sideDx);
  const sideDy = zoneOv?.sideDy ?? anchor.sideDy;
  const vertDy = zoneOv?.vertDy ?? anchor.vertDy;

  const dx = (dir === 'right' ? baseSideDx : dir === 'left' ? -baseSideDx : 0) * scale;
  const dy = (dir === 'left' || dir === 'right' ? sideDy : vertDy) * scale;
  return { dx, dy };
}

export function getMountedHorseScaleMult(
  riderId: MountedRiderId,
  zone: MountedOverworldZone
): number {
  return MOUNTED_RIDER_CONFIG[riderId].horseScaleMult?.[zone] ?? 1.0;
}
