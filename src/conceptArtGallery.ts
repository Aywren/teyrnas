import { audioManager } from './audio';
import { gameEvents, storageGet, storageSet } from './platform';
import { gameStore } from './state';

export type GalleryCategory = 'all' | 'sheets' | 'cutscenes' | 'journey_home' | 'concept' | 'bookmarks' | 'guestbook';

export interface GalleryProgressSnapshot {
  seenStoryBeats: Set<string>;
  visitedLocations: Set<string>;
  defeatedSpawnIds: Set<string>;
  llewAmbushCleared: boolean;
  sullivanJoined: boolean;
  nickJoined: boolean;
  metMorwenBeforeSullivan: boolean;
  hasMorwenKeepsake: boolean;
  deepInvestigationStage: number;
  crimsonDuskCutsceneSeen: boolean;
  sullivanVeiledUnlocked: boolean;
  horseTamingCutsceneSeen: boolean;
  hasAnySave: boolean;
}

export type ArtworkCategory = 'sheets' | 'cutscenes' | 'journey_home' | 'concept';

export interface GalleryArtwork {
  id: string;
  category: ArtworkCategory;
  title: string;
  subtitle: string;
  caption: string;
  image: string;
  lockedLabel: string;
  lockedHint: string;
  isUnlocked: (p: GalleryProgressSnapshot) => boolean;
}

export interface GuestbookEntry {
  id: string;
  author: string;
  role: string;
  portrait: string;
  signature: string;
  note: string;
  artworkId: string;
  lockedHint?: string;
}

const MODAL_ID = 'concept-art-gallery-modal';
const DEBUG_UNLOCK_ALL_KEY = 'teyrnas_gallery_debug_unlock_all';
const GALLERY_COMPLETED_UNLOCK_KEY = 'teyrnas_gallery_completed_unlock_all';

export function markGalleryCompletedUnlockAll(): void {
  storageSet(GALLERY_COMPLETED_UNLOCK_KEY, '1');
}
let debugUnlockAllArt = (() => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(DEBUG_UNLOCK_ALL_KEY) === '1';
  } catch {
    return false;
  }
})();

const seen = (p: GalleryProgressSnapshot, ...beats: string[]): boolean =>
  beats.some((b) => p.seenStoryBeats.has(b));

const metLlewBrothers = (p: GalleryProgressSnapshot): boolean =>
  p.llewAmbushCleared ||
  seen(p, 'llew_intro_cutscene', 'llew_town_intercept', 'llew_brothers_clash', 'llew_roadblock_retreated');

const metSullivan = (p: GalleryProgressSnapshot): boolean =>
  p.sullivanJoined ||
  seen(p, 'sullivan_first_cutscene', 'sullivan_first_meeting', 'sullivan_join_cutscene', 'sullivan_joined');

const unlockedSullivanVeiled = (p: GalleryProgressSnapshot): boolean =>
  p.sullivanVeiledUnlocked ||
  seen(p, 'sullivan_crimson_dusk_reveal', 'sullivan_crimson_dusk_confession');

const unlockedSullivanAscended = (p: GalleryProgressSnapshot): boolean =>
  seen(p, 'sullivan_starlight_ascended', 'sullivan_ascended_awakened');

const metBranwenFamily = (p: GalleryProgressSnapshot): boolean =>
  seen(p, 'branwen_home_welcome_seen', 'branwen_home_feast_done', 'llew_visited_branwen_home');

const revealedNick = (p: GalleryProgressSnapshot): boolean =>
  p.nickJoined || seen(p, 'branwen_home_nick_face_revealed', 'nick_face_reveal_done');

const ladyLlewJoinedMStory = (p: GalleryProgressSnapshot): boolean =>
  seen(
    p,
    'hearthguard_trio_active',
    'stronghold_armory_hearthguard_geared',
    'cloister2_central_opened',
    'cloister_central_reunion_seen',
    'm_story_lady_llew_joined',
    'lady_llew_joined_party'
  );

const metGraham = (p: GalleryProgressSnapshot): boolean =>
  seen(
    p,
    'mercy_mission_edmund_entrance',
    'mercy_mission_trapped_in_cellar',
    'llew_story_pemberton_taken',
    'stronghold_nick_gray_meeting_seen'
  );

const unlockedPembertonCrimson = (p: GalleryProgressSnapshot): boolean =>
  seen(
    p,
    'pemberton_crimson_transformed',
    'stronghold_part2_quarters_unlocked',
    'pemberton_hearthguard_gifting_complete'
  );

const unlockedFinchHawke = (p: GalleryProgressSnapshot): boolean =>
  seen(
    p,
    'branwen_home_finch_hawke_talk',
    'llew_story_finch_gadget_gifted',
    'llew_story_ward_breaker_crafted',
    'm_story_started'
  );

const unlockedSixCompanions = (p: GalleryProgressSnapshot): boolean =>
  seen(p, 'm_story_started', 'stronghold_orion_hawke_arrived', 'llew_stronghold_convergence_seen');

const completedLlewHouseHonor = (p: GalleryProgressSnapshot): boolean =>
  seen(p, 'llew_story_estate_exit_unlocked', 'llew_story_on_southern_road', 'm_story_started');

const unlockedHearthguardReborn = (p: GalleryProgressSnapshot): boolean =>
  seen(
    p,
    'pemberton_hearthguard_gifting_complete',
    'stronghold_armory_family_secrets_seen',
    'stronghold_armory_hearthguard_geared'
  );

const defeatedFirstVigilBoss = (p: GalleryProgressSnapshot, beat: string, spawnId: string): boolean =>
  p.seenStoryBeats.has(beat) || p.defeatedSpawnIds.has(spawnId);

const defeatedAllFirstVigil = (p: GalleryProgressSnapshot): boolean =>
  defeatedFirstVigilBoss(p, 'cloister_hadrian_defeated', 'cloister_boss_ser_hadrian') &&
  defeatedFirstVigilBoss(p, 'cloister_linnet_defeated', 'cloister_boss_sister_linnet') &&
  defeatedFirstVigilBoss(p, 'cloister2_gray_defeated', 'cloister2_boss_younger_gray') &&
  defeatedFirstVigilBoss(p, 'cloister2_nick_defeated', 'cloister2_boss_younger_nick');

const defeatedPart2FirstVigil = (p: GalleryProgressSnapshot): boolean =>
  defeatedFirstVigilBoss(p, 'cloister2_gray_defeated', 'cloister2_boss_younger_gray') &&
  defeatedFirstVigilBoss(p, 'cloister2_nick_defeated', 'cloister2_boss_younger_nick');

const completedAllMainQuests = (p: GalleryProgressSnapshot): boolean =>
  seen(p, 'pemberton_hearthguard_gifting_complete');

export const GALLERY_ARTWORKS: readonly GalleryArtwork[] = [
  // =========================================================================
  // CHARACTER SHEETS
  // =========================================================================
  {
    id: 'sheet_brent_branwen',
    category: 'sheets',
    title: 'Brent Branwen',
    subtitle: 'Character Sheet • Novice Hunter',
    caption:
      'Brent Branwen in his signature crimson travel coat, silver rapier, and leather satchels—ready to raise Hunter Wards against the specters of Teyrnas.',
    image: 'assets/concept-art/sheet_brent_branwen.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'sheet_path_dunning',
    category: 'sheets',
    title: 'Path Dunning',
    subtitle: 'Character Sheet • Steadfast Healer',
    caption:
      'Brent’s loyal childhood friend and traveling hedge-mender, draped in sage-green robes and carrying his trusty oak battle staff.',
    image: 'assets/concept-art/sheet_path_dunning.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'sheet_pemberton_normal',
    category: 'sheets',
    title: 'Pemberton Llew',
    subtitle: 'Character Sheet • Eldest of House Llew',
    caption:
      'An aristocratic rival Hunter of exacting poise, immaculate burgundy tailoring, and twin silver dueling rapiers.',
    image: 'assets/concept-art/sheet_aristocratic_duelist_normal.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'sheet_orion',
    category: 'sheets',
    title: 'Orion Llew',
    subtitle: 'Character Sheet • Middle Brother of House Llew',
    caption:
      'Broad-shouldered and boisterous, Orion shoulders a heavy iron battleaxe with fierce loyalty to his brothers.',
    image: 'assets/concept-art/sheet_orion.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'sheet_hawke',
    category: 'sheets',
    title: 'Hawke Llew',
    subtitle: 'Character Sheet • Youngest of House Llew',
    caption:
      'Sharp-tongued and quick on his feet, Hawke carries an oversized greatsword and a sly smirk that hides a fiercely protective streak.',
    image: 'assets/concept-art/sheet_tailored_traveler.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'sheet_sullivan_normal',
    category: 'sheets',
    title: 'Sullivan',
    subtitle: 'Character Sheet • Wandering Mystic',
    caption:
      'A gentle, soft-spoken wanderer in indigo and silver robes who walks the foggy roads of Teyrnas in search of his lost family.',
    image: 'assets/concept-art/sheet_cloaked_mage_normal.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metSullivan,
  },
  {
    id: 'sheet_sullivan_transformed',
    category: 'sheets',
    title: 'Sullivan — Veiled Remnant',
    subtitle: 'Character Sheet • Awakened Form',
    caption:
      'When Crimson Dusk tears away his mortal veil, ancient silver-indigo starlight and luminous arcane sigils awaken around Sullivan.',
    image: 'assets/concept-art/sheet_cloaked_mage_transformed.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedSullivanVeiled,
  },
  {
    id: 'sheet_sullivan_starlight',
    category: 'sheets',
    title: 'Sullivan — Starlight Ascended',
    subtitle: 'Character Sheet • Ascended Form',
    caption:
      'Crowned by a radiant celestial halo and draped in a midnight-blue cloak woven with living constellations, Sullivan ascends to the full, unclouded brilliance of his starlight.',
    image: 'assets/concept-art/sheet_sullivan_starlight.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedSullivanAscended,
  },
  {
    id: 'sheet_lady_llew',
    category: 'sheets',
    title: 'Lady Elenora Llew',
    subtitle: 'Character Sheet • Matriarch of House Llew',
    caption:
      'Proud, exacting, and sharp-witted, the mistress of House Llew commands respect—and a matched pair of ornate flintlock pistols.',
    image: 'assets/concept-art/sheet_flintlock_matron.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: ladyLlewJoinedMStory,
  },
  {
    id: 'sheet_graham_greaves',
    category: 'sheets',
    title: 'Graham Greaves',
    subtitle: 'Character Sheet • Memory Weaver',
    caption:
      'Unassuming in tailored dark wool yet unmistakably formidable, Lord Greaves commands the rare and unsettling craft of Memory Weaving.',
    image: 'assets/concept-art/sheet_memory_weaver_lord.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metGraham,
  },
  {
    id: 'sheet_aldric_branwen',
    category: 'sheets',
    title: 'Aldric Branwen',
    subtitle: 'Character Sheet • The Branwen Homestead',
    caption:
      'Brent and Finch’s warm, sturdy father—always ready with a hearthside toast and steady encouragement for his children.',
    image: 'assets/concept-art/sheet_branwen_father.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metBranwenFamily,
  },
  {
    id: 'sheet_hazel_branwen',
    category: 'sheets',
    title: 'Hazel Branwen',
    subtitle: 'Character Sheet • The Branwen Homestead',
    caption:
      'The warm heart of the Branwen household, famous for turning weary travelers into family over a freshly baked berry pie.',
    image: 'assets/concept-art/sheet_branwen_mother.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metBranwenFamily,
  },
  {
    id: 'sheet_finch_branwen',
    category: 'sheets',
    title: 'Finch Branwen',
    subtitle: 'Character Sheet • Clockwork Inventor',
    caption:
      'Brent’s energetic younger sister, armed with brass goggles, tinkering tools, and fearless clockwork inventions.',
    image: 'assets/concept-art/sheet_branwen_sister_inventor.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => metBranwenFamily(p) || seen(p, 'finch_workbench_unlocked'),
  },
  {
    id: 'sheet_nick_revealed',
    category: 'sheets',
    title: 'Nick — Beneath the Brim',
    subtitle: 'Character Sheet • One of the Four',
    caption:
      'With hat and scarf set aside, the humble road peddler reveals a scarred face, luminous amber eyes, and an ancient golden scythe.',
    image: 'assets/concept-art/sheet_fortune_mystic.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: revealedNick,
  },
  {
    id: 'sheet_pemberton_crimson',
    category: 'sheets',
    title: 'Pemberton Llew — Crimson Form',
    subtitle: 'Character Sheet • Crimson Awakening',
    caption:
      'Bound in surging scarlet power within the depths of the stronghold, Pemberton channels crimson runes along his dueling blade.',
    image: 'assets/concept-art/sheet_aristocratic_duelist_crimson.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedPembertonCrimson,
  },
  {
    id: 'sheet_gray_transformed',
    category: 'sheets',
    title: 'Graham Greaves — Ascendant Archmage',
    subtitle: 'Character Sheet • Final Battle Form',
    caption:
      'Unbound from mortal restraint at the apex of the Dream Skyscape, Graham Greaves channels five centuries of Vigil memory into radiant violet arcana.',
    image: 'assets/concept-art/concept_gray_transformed.jpeg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_older_gray',
    category: 'sheets',
    title: 'Older Gray — Wayfarer Unbound',
    subtitle: 'Character Sheet • Epilogue Traveler',
    caption:
      'Stripped of ancient magic at last, Graham—now simply Gray—sets out beside his oldest friend Nick with weathered boots, a warm cloak, and an open road full of adventure.',
    image: 'assets/concept-art/concept_older_gray.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete Fin Story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done', 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_pemberton_hearthguard',
    category: 'sheets',
    title: 'Pemberton Llew — Royal Hearthguard',
    subtitle: 'Character Sheet • Epilogue Promotion',
    caption:
      'Bearing the white-and-crimson cloak of the Royal Hearthguard, Pemberton steps into his highest duty with quiet poise and twin blades at his hip.',
    image: 'assets/concept-art/sheet_pemberton_hearthguard.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_pemberton_hearthguard_transformed',
    category: 'sheets',
    title: 'Pemberton Llew — Hearthguard Crimson',
    subtitle: 'Character Sheet • Awakened Oath',
    caption:
      'Even in Royal Hearthguard livery, Pemberton’s crimson-lit resolve blazes bright—no longer a curse of pride, but a shield for those he loves.',
    image: 'assets/concept-art/sheet_pemberton_hearthguard_transformed.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_hearthguard_orion',
    category: 'sheets',
    title: 'Orion Llew — Royal Hearthguard',
    subtitle: 'Character Sheet • Epilogue Promotion',
    caption:
      'Broad-shouldered in polished Hearthguard plate and his trusted war axe, Orion stands ready to hold any line alongside his brothers.',
    image: 'assets/concept-art/sheet_hearthguard_orion.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_hearthguard_hawke',
    category: 'sheets',
    title: 'Hawke Llew — Royal Hearthguard',
    subtitle: 'Character Sheet • Epilogue Promotion',
    caption:
      'With a Hearthguard mantle over his shoulders and a greatsword across his back, Hawke still wears the same easy grin—though Finch’s clockwork keeps him humble.',
    image: 'assets/concept-art/sheet_hearthguard_hawke.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_toby',
    category: 'sheets',
    title: 'Toby Stellmere — Youngest Spark',
    subtitle: 'Character Sheet • House Stellmere',
    caption:
      'Full of boundless curiosity and questions about rapiers and monsters, Toby charges headlong into every sunlit afternoon at Stellmere Manor.',
    image: 'assets/concept-art/sheet_toby.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_julian',
    category: 'sheets',
    title: 'Julian Stellmere — Aspiring Warden',
    subtitle: 'Character Sheet • House Stellmere',
    caption:
      'Eager to learn swordplay and footwork from Brent and the Llew brothers, Julian wears his wooden practice blade with unmistakable pride.',
    image: 'assets/concept-art/sheet_julian.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_clara',
    category: 'sheets',
    title: 'Clara Stellmere — Eldest Sister',
    subtitle: 'Character Sheet • House Stellmere',
    caption:
      'Steady, observant, and quick-witted, Clara keeps watch over her younger siblings while practicing star-sigils under Path’s gentle tutelage.',
    image: 'assets/concept-art/sheet_clara.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet_evelyn',
    category: 'sheets',
    title: 'Evelyn Stellmere — Gentle Light',
    subtitle: 'Character Sheet • House Stellmere',
    caption:
      'Soft-spoken yet bright-eyed with wonder, Evelyn delights in emerald sparkles floating through the manor garden and quiet stories by the hearth.',
    image: 'assets/concept-art/sheet_evelyn.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'sheet-wyndham',
    category: 'sheets',
    title: 'Wyndham — Guardian Spirit of the South Kingdom',
    subtitle: 'Character Sheet • South Kingdom Guardian',
    caption:
      'Ancient guardian spirit of the South Kingdom—though travelers often mistake him for a wolf, Wyndham is actually a fox.',
    image: 'assets/concept-art/sheet-wyndham.jpg',
    lockedLabel: 'Sealed Character Sheet',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },

  // =========================================================================
  // CONCEPT ART & SPECIAL STUDIES
  // =========================================================================
  {
    id: 'concept_title_bg',
    category: 'concept',
    title: 'Teyrnas Chronicles — Crossroads at Dusk',
    subtitle: 'Key Artwork • Title Backdrop',
    caption:
      'The mist-draped cobblestone crossroads of Teyrnas under a quiet storybook sky, where Brent Branwen and Path Dunning begin their watch.',
    image: 'assets/backgrounds/title_bg.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'concept_brent_path_childhood',
    category: 'concept',
    title: 'Before the Watch — Meadow Sparring',
    subtitle: 'Concept Art • Childhood Vignette',
    caption:
      'Long before crimson coats and Hunter Wards, young Brent Branwen swings a notched wooden sword across the sunlit Branwen meadow while young Path Dunning looks on with a carved stick and endless patience.',
    image: 'assets/concept-art/concept_brent_path_childhood.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'concept_rivals_rework',
    category: 'concept',
    title: 'Rivals at Briarhollow — Concept Study',
    subtitle: 'Concept Art • Early Composition',
    caption:
      'An early watercolor composition exploring the tense first standoff between Brent, Path, and the three Llew brothers before Briarhollow Village.',
    image: 'assets/concept-art/cutscene_rivals_rework_concept.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'concept_title_oak',
    category: 'concept',
    title: 'Beneath the Moorland Oak',
    subtitle: 'Concept Art • Alternate Title Illustration',
    caption:
      'Brent and Path rest beneath a sprawling moorland oak as a cloaked wanderer looks on from the distant standing stones.',
    image: 'assets/concept-art/title_screen_rework_concept.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metSullivan,
  },
  {
    id: 'concept_sullivan_morwen_courting',
    category: 'concept',
    title: 'Starlight on Stellmere Terrace',
    subtitle: 'Concept Art • Happier Days',
    caption:
      'Before the Hollowing claimed the manor, living Sullivan Stellmere and living Morwen lingered hand in hand beneath the crescent moon and climbing roses of Stellmere Terrace.',
    image: 'assets/concept-art/concept_sullivan_morwen_courting.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'morwen_northern_reunion_done'),
  },
  {
    id: 'concept_llew_brothers_training',
    category: 'concept',
    title: 'Courtyard Spar — Brothers of House Llew',
    subtitle: 'Concept Art • Character Interaction',
    caption:
      'Twin rapiers, a heavy war axe, and a broadsword clash beneath the sunlit arches of Llew Estate as younger Pemberton, Orion, and Hawke turn morning drills into lively brotherly rivalry.',
    image: 'assets/concept-art/concept_llew_brothers_training.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: completedLlewHouseHonor,
  },
  {
    id: 'concept_nick_barley_campfire',
    category: 'concept',
    title: 'Embers & Old Roads — Nick and Barley',
    subtitle: 'Concept Art • Quiet Campfire Study',
    caption:
      'Beneath a quiet canopy of stars, Nick shares the warmth of a roadside campfire with faithful Barley while his rune-etched war scythe rests against the moss-grown stone.',
    image: 'assets/concept-art/concept_nick_barley_campfire.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: revealedNick,
  },
  {
    id: 'concept_finch_hawke',
    category: 'concept',
    title: 'Finch & Hawke — Friendly Banter',
    subtitle: 'Concept Art • Character Interaction',
    caption:
      'Finch Branwen playfully teases an unexpectedly flustered Hawke Llew between tinkering sessions at the workbench.',
    image: 'assets/concept-art/interaction_inventor_traveler.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedFinchHawke,
  },
  {
    id: 'concept_six_companions',
    category: 'concept',
    title: 'The Six Companions',
    subtitle: 'Concept Art • Full Cast Lineup',
    caption:
      'Brent, Path, Sullivan, Pemberton, Orion, and Hawke standing shoulder to shoulder—former rivals forged into an unlikely fellowship.',
    image: 'assets/concept-art/group_six_companions.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedSixCompanions,
  },
  {
    id: 'concept_pemberton_crimson_sheet',
    category: 'concept',
    title: 'Crimson Duelist — Motion & Turnaround',
    subtitle: 'Concept Art • Transformation Exploration',
    caption:
      'Full turnaround and action studies for Pemberton’s awakened crimson duelist stance and flowing ribbon-like runes.',
    image: 'assets/concept-art/crimson_duelist_transformed_sheet.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedPembertonCrimson,
  },
  {
    id: 'concept_pemberton_crimson_variant',
    category: 'concept',
    title: 'Crimson Duelist — Flourish Study',
    subtitle: 'Concept Art • Vertical Portrait Study',
    caption:
      'A vertical watercolor study highlighting the swirling crimson currents spiraling around Pemberton’s extended rapier.',
    image: 'assets/concept-art/crimson_duelist_transformed_variant.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedPembertonCrimson,
  },
  {
    id: 'concept_hearthguard_reborn',
    category: 'concept',
    title: 'Hearthguard Reborn',
    subtitle: 'Concept Art • Stronghold Armory Trio',
    caption:
      'Torchlight catches silver steel, flintlock hammers, and starlight as Pemberton Llew, Lady Elenora Llew, and Sullivan stand together in the Stronghold Armory, united in Hearthguard resolve.',
    image: 'assets/concept-art/concept_hearthguard_reborn.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedHearthguardReborn,
  },
  {
    id: 'concept_first_vigil_youth',
    category: 'concept',
    title: 'The First Vigil — Before the Divide',
    subtitle: 'Concept Art • Legendary Fellowship',
    caption:
      'Before time, sorrow, and memory divided them: Ser Hadrian with his lantern shield, Sister Linnet with her radiant staff, poised young Graham Greaves, and unscarred young Nick shouldering his rune-etched war scythe.',
    image: 'assets/concept-art/concept_first_vigil_youth.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: defeatedAllFirstVigil,
  },
  {
    id: 'concept_young_nick_gray_battle',
    category: 'concept',
    title: 'Starlight & Amber — First Vigil Spar',
    subtitle: 'Concept Art • Graham Greaves & Niklas Fenn',
    caption:
      'Back-to-back in their First Vigil prime: young Graham Greaves weaving radiant starlight while unscarred Niklas Fenn spins his amber war scythe—two mismatched partners who turned every impossible fight into an art.',
    image: 'assets/concept-art/cutscene_young_nick_gray_battle.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Defeat Graham Greaves and Niklas Fenn in the Sunken Cloister to unlock.',
    isUnlocked: defeatedPart2FirstVigil,
  },
  {
    id: 'concept_starlight_sullivan',
    category: 'concept',
    title: 'Starlight Ascended — Awakening',
    subtitle: 'Concept Art • Celestial Sanctum',
    caption:
      'Bathed in radiant gold and living constellations, Sullivan rises within the columned sanctum as his starlight breaks free of every shadow.',
    image: 'assets/concept-art/concept_starlight_sullivan.jpeg',
    lockedLabel: 'Sealed Concept Artwork',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedSullivanAscended,
  },
  {
    id: 'eclipsed_first_vigil',
    category: 'concept',
    title: 'The Eclipsed First Vigil',
    subtitle: 'Concept Art • Corrupted Echoes',
    caption:
      'Ashen skin, crimson-lit eyes, and dark iron-trimmed vestments—the First Vigil twisted into haunting reflections of who they once were.',
    image: 'assets/concept-art/eclipsed_first_vigil.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen', 'reunion_part3_eclipsed_seen'),
  },
  {
    id: 'sheet_eclipsed_brent',
    category: 'concept',
    title: 'Eclipsed Brent Branwen',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'A shadowed double forged from Brent’s deepest fears—wielding a cold obsidian edge that asks whether reckless courage is ever enough.',
    image: 'assets/concept-art/eclipsed_brent_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_eclipsed_path',
    category: 'concept',
    title: 'Eclipsed Path Dunning',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'Draped in inverted starlight and sorrowful quiet, Path’s reflection turns a healer’s grace into the cold stillness of grief.',
    image: 'assets/concept-art/eclipsed_path_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_eclipsed_sullivan',
    category: 'concept',
    title: 'Eclipsed Sullivan',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'What might have remained if Sullivan had never been forgiven—an unanchored phantom of violet flame and centuries of regret.',
    image: 'assets/concept-art/eclipsed_sullivan_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_eclipsed_pemberton',
    category: 'concept',
    title: 'Eclipsed Pemberton Llew',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'Every doubt of House Llew’s eldest son given razor form—pride hardened into ice and twin blades that strike without warmth.',
    image: 'assets/concept-art/eclipsed_pemberton_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_eclipsed_orion',
    category: 'concept',
    title: 'Eclipsed Orion Llew',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'A towering silhouette of storm-darkened steel and relentless weight, mocking Orion’s vow to never let his brothers fall.',
    image: 'assets/concept-art/eclipsed_orion_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'sheet_eclipsed_hawke',
    category: 'concept',
    title: 'Eclipsed Hawke Llew',
    subtitle: 'Concept Art • Veiled Reflection',
    caption:
      'All of Hawke’s sharp-tongued bravado stripped down to bitter steel—a shadow that remembers every wound before it heals.',
    image: 'assets/concept-art/exclipsed_hawke_concept.jpeg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'secret_sketch_brent_path',
    category: 'concept',
    title: 'Secret Ink Sketch I — Brent & Path',
    subtitle: 'Post-Game Bonus • Early Ink Concept Study',
    caption:
      'An uncolored pen-and-ink sketchbook spread testing Brent’s feathered hat, rapier lunge, and Path’s calm, grounding stance before the first watercolor wash.',
    image: 'assets/concept-art/secret_sketch_brent_path.jpg',
    lockedLabel: 'Sealed Post-Game Ink Sketch',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: completedAllMainQuests,
  },
  {
    id: 'secret_sketch_llew_brothers',
    category: 'concept',
    title: 'Secret Ink Sketch II — House Llew',
    subtitle: 'Post-Game Bonus • Early Ink Concept Study',
    caption:
      'Rough ink studies of Pemberton’s twin-rapier poise and crimson flourish, Orion’s broad-shouldered war-axe silhouette, and Hawke’s trademark smirk.',
    image: 'assets/concept-art/secret_sketch_llew_brothers.jpg',
    lockedLabel: 'Sealed Post-Game Ink Sketch',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: completedAllMainQuests,
  },
  {
    id: 'secret_sketch_sullivan_veiled',
    category: 'concept',
    title: 'Secret Ink Sketch III — The Veiled Remnant',
    subtitle: 'Post-Game Bonus • Early Ink Concept Study',
    caption:
      'Uncolored ink linework exploring Sullivan’s gentle traveling cloak beside his awakened starlight-rune transformation and a Standing Stones thumbnail.',
    image: 'assets/concept-art/secret_sketch_sullivan_veiled.jpg',
    lockedLabel: 'Sealed Post-Game Ink Sketch',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: completedAllMainQuests,
  },
  {
    id: 'concept_hearthguard_brothers_crimson',
    category: 'concept',
    title: 'House Llew — Hearthguard & Crimson Oath',
    subtitle: 'Concept Art • Post-Game Showcase',
    caption:
      'Standing side by side in Royal Hearthguard livery, Pemberton, Orion, and Hawke unite steel and awakened crimson resolve for the realm ahead.',
    image: 'assets/concept-art/concept_hearthguard_brothers_crimson.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },
  {
    id: 'concept_hunters_and_starlight',
    category: 'concept',
    title: 'Hunters & Starlight — The Road Ahead',
    subtitle: 'Concept Art • Post-Game Showcase',
    caption:
      'Brent Branwen, Path Dunning, and Starlight Sullivan gathered beneath open skies—bound by trust forged through fog, shadow, and dawn.',
    image: 'assets/concept-art/concept_hunters_and_starlight.jpg',
    lockedLabel: 'Sealed Concept Art',
    lockedHint: 'Complete the game to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_6_done', 'game_completed_unlock_all_art'),
  },

  // =========================================================================
  // CUTSCENES & STORYBOOK ILLUSTRATIONS
  // =========================================================================
  {
    id: 'cutscene_intro_1',
    category: 'cutscenes',
    title: 'Prologue I — The Foggy Crossroads',
    subtitle: 'Storybook Illustration • Opening Chapter',
    caption:
      'Mist settles over the ancient cobbles of Teyrnas as lanterns flicker awake along the road toward Briarhollow.',
    image: 'assets/backgrounds/intro_panel_1.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'cutscene_intro_2',
    category: 'cutscenes',
    title: 'Prologue II — Hunter & Healer',
    subtitle: 'Storybook Illustration • Opening Chapter',
    caption:
      'Brent Branwen and Path Dunning set out together—crimson coat and oak staff side by side against the creeping dark.',
    image: 'assets/backgrounds/intro_panel_2.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'cutscene_intro_3',
    category: 'cutscenes',
    title: 'Prologue III — The Road Warden’s Bounty',
    subtitle: 'Storybook Illustration • Opening Chapter',
    caption:
      'Beyond the village gate lies a rumored bounty on a veiled wanderer—and rival Hunters already racing to claim it.',
    image: 'assets/backgrounds/intro_panel_3.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Available from the beginning of the journey.',
    isUnlocked: () => true,
  },
  {
    id: 'cutscene_llew_intro_1',
    category: 'cutscenes',
    title: 'House Llew Bars the Road',
    subtitle: 'Cutscene • Briarhollow Border',
    caption:
      'Three armed brothers step across the misty cobblestones before Briarhollow Village, blocking Brent and Path’s advance.',
    image: 'assets/backgrounds/cutscene_llew_intro_1.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'cutscene_rivals',
    category: 'cutscenes',
    title: 'Brent & Path vs. House Llew',
    subtitle: 'Cutscene • Rival Standoff',
    caption:
      'Brent draws his silver rapier and tall Path plants his oak staff as Pemberton, Orion, and Hawke challenge them on the cobbles.',
    image: 'assets/backgrounds/cutscene_rivals.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metLlewBrothers,
  },
  {
    id: 'cutscene_llew_retreat',
    category: 'cutscenes',
    title: 'Rivals Cleared — Parting Shot',
    subtitle: 'Cutscene • Briarhollow Border',
    caption:
      'With bruised aristocratic pride, Pemberton sheaths his rapiers while Hawke lingers with a parting smirk before retreating up the road.',
    image: 'assets/backgrounds/cutscene_llew_retreat.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.llewAmbushCleared || seen(p, 'llew_roadblock_retreated'),
  },
  {
    id: 'cutscene_merchant_wagon',
    category: 'cutscenes',
    title: 'Nick’s Traveling Wagon',
    subtitle: 'Cutscene • Briarhollow Roads',
    caption:
      'Lanterns sway beside a weathered merchant wagon as a mysterious, wide-brimmed peddler offers supplies and quiet counsel.',
    image: 'assets/backgrounds/cutscene_merchant_wagon.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      seen(p, 'merchant_wagon_intro_cutscene', 'nick_haunted_manor_lead') || p.deepInvestigationStage >= 5,
  },
  {
    id: 'cutscene_horse_taming',
    category: 'cutscenes',
    title: 'Taming the Moorland Steeds',
    subtitle: 'Cutscene • Open Meadows',
    caption:
      'With patience and gentle trust, Brent and Path earn the loyalty of the wild horses roaming Teyrnas’s misty pastures.',
    image: 'assets/backgrounds/cutscene_horse_taming.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.horseTamingCutsceneSeen,
  },
  {
    id: 'cutscene_crimson_dusk',
    category: 'cutscenes',
    title: 'Crimson Dusk Descends',
    subtitle: 'Cutscene • Omen in the Sky',
    caption:
      'The pale clouds bleed scarlet over the moors as Crimson Dusk settles, twisting wandering specters into deadlier forms.',
    image: 'assets/backgrounds/cutscene_crimson_dusk.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.crimsonDuskCutsceneSeen || seen(p, 'crimson_dusk_first_cutscene'),
  },
  {
    id: 'cutscene_morwen_meet',
    category: 'cutscenes',
    title: 'A Lantern in the Silver Fog',
    subtitle: 'Cutscene • Whispering Ridge',
    caption:
      'A translucent woman in gossamer twilight-indigo drifts beside a weathered roadside lantern, listening for long-lost footsteps.',
    image: 'assets/backgrounds/cutscene_morwen_meet.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.metMorwenBeforeSullivan || seen(p, 'morwen_first_cutscene', 'morwen_whispering_ridge'),
  },
  {
    id: 'cutscene_ridge_echo',
    category: 'cutscenes',
    title: 'Spirit of Whispering Ridge',
    subtitle: 'Cutscene • Whispering Ridge',
    caption:
      'Morwen’s silver gaze lifts with quiet recognition and sorrow, humming like a half-remembered lullaby in the twilight mist.',
    image: 'assets/backgrounds/cutscene_ridge_echo.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.metMorwenBeforeSullivan || seen(p, 'morwen_first_cutscene', 'morwen_whispering_ridge'),
  },
  {
    id: 'cutscene_manor_portrait',
    category: 'cutscenes',
    title: 'Faded Manor Family Portrait',
    subtitle: 'Storybook Illustration • Haunted Manor',
    caption:
      'An aged oil portrait inside the Haunted Manor depicting a happier time—before the Hollowing scattered a family to the mist.',
    image: 'assets/backgrounds/manor_family_portrait.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      p.hasMorwenKeepsake ||
      p.deepInvestigationStage >= 7 ||
      seen(p, 'manor_entered_sullivan_room', 'morwen_keepsake_looted'),
  },
  {
    id: 'cutscene_sullivan_milestone3',
    category: 'cutscenes',
    title: 'A Figure at Milestone III',
    subtitle: 'Cutscene • The Northern Road',
    caption:
      'Beside the lantern-lit stone of Milepost III, the wandering mystic steps peacefully from the silver fog to speak with Brent and Path.',
    image: 'assets/backgrounds/cutscene_sullivan_milestone3.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: metSullivan,
  },
  {
    id: 'cutscene_stones_stand',
    category: 'cutscenes',
    title: 'Standing Stones Showdown',
    subtitle: 'Cutscene • The Ancient Clearing',
    caption:
      'Cornered and bleeding at the Standing Stones, Sullivan chooses mercy over lethal force—prompting Brent and Path to step between him and House Llew.',
    image: 'assets/backgrounds/cutscene_stones_stand.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.sullivanJoined || seen(p, 'llew_showdown_cutscene'),
  },
  {
    id: 'cutscene_trio_join',
    category: 'cutscenes',
    title: 'A New Fellowship',
    subtitle: 'Cutscene • The Standing Stones',
    caption:
      'Brent extends an open hand beneath the moonlit runestones as Sullivan joins the two-man patrol, forming a fellowship of three.',
    image: 'assets/backgrounds/cutscene_trio_join.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => p.sullivanJoined || seen(p, 'sullivan_join_cutscene', 'sullivan_joined'),
  },
  {
    id: 'cutscene_sullivan_crimson_dusk',
    category: 'cutscenes',
    title: 'Sullivan’s Veiled Awakening',
    subtitle: 'Cutscene • Beneath Crimson Dusk',
    caption:
      'Under the scarlet twilight, Sullivan’s mortal veil shatters into radiant silver-indigo runes—and Brent and Path stand by him without fear.',
    image: 'assets/backgrounds/cutscene_sullivan_crimson_dusk.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedSullivanVeiled,
  },
  {
    id: 'cutscene_inn_llews',
    category: 'cutscenes',
    title: 'Hearthside Truce at Briarhollow Inn',
    subtitle: 'Cutscene • Home and Hearth',
    caption:
      'Beside the crackling inn hearth, Pemberton begrudgingly honors his word while Orion breaks the tension with a roll of ivory dice.',
    image: 'assets/backgrounds/cutscene_inn_llews.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'home_hearth_inn_llew_cutscene', 'home_hearth_feast_done'),
  },
  {
    id: 'cutscene_inn_hearth_feast',
    category: 'cutscenes',
    title: 'The Hearthside Feast',
    subtitle: 'Cutscene • Briarhollow Inn',
    caption:
      'Steaming stew, warm loaves, and spiced cider restore Brent, Path, and Sullivan beside Innkeeper Bram’s golden firelight.',
    image: 'assets/backgrounds/cutscene_inn_hearth_feast.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'home_hearth_feast_done'),
  },
  {
    id: 'cutscene_sullivan_morwen_reunion',
    category: 'cutscenes',
    title: 'Reunion Across the Mist',
    subtitle: 'Cutscene • Northern Hills Overlook',
    caption:
      'Beneath a pale canopy of drifting silver mist, Morwen lifts a luminous hand to Sullivan’s cheek as he renews his promise to bring her home.',
    image: 'assets/backgrounds/cutscene_sullivan_morwen_reunion.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'morwen_northern_reunion_done'),
  },
  {
    id: 'cutscene_mercy_carriage',
    category: 'cutscenes',
    title: 'Carriage South to House Llew',
    subtitle: 'Cutscene • Mercy Mission',
    caption:
      'Inside the plush burgundy cabin of the Llew family carriage, Brent, Path, and Sullivan ride south together toward an uncertain welcome.',
    image: 'assets/backgrounds/cutscene_mercy_carriage_interior.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      seen(p, 'mercy_mission_boarded_carriage', 'mercy_mission_butler_greeted', 'mercy_mission_trapped_in_cellar'),
  },
  {
    id: 'cutscene_sullivan_heal_lady_llew',
    category: 'cutscenes',
    title: 'Attempting to Mend the Plague',
    subtitle: 'Cutscene • Llew Drawing Room',
    caption:
      'Sullivan reaches toward Lady Elenora Llew with silver-indigo starlight, only to encounter a dark, ancient weight older than his own craft.',
    image: 'assets/backgrounds/cutscene_sullivan_heal_lady_llew.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      seen(p, 'mercy_mission_edmund_entrance', 'mercy_mission_trapped_in_cellar', 'jail_break_cellar_intro'),
  },
  {
    id: 'cutscene_branwen_feast',
    category: 'cutscenes',
    title: 'The Branwen Welcome-Home Feast',
    subtitle: 'Cutscene • Home Sweet Home',
    caption:
      'Gathered around Hazel’s candlelit table, Brent, Path, Aldric, Hazel, and Finch share laughter and warmth for one golden evening.',
    image: 'assets/backgrounds/cutscene_branwen_family_feast.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'branwen_home_feast_done'),
  },
  {
    id: 'cutscene_nick_reveal',
    category: 'cutscenes',
    title: 'Beneath the Brim',
    subtitle: 'Cutscene • Starlit Reveal',
    caption:
      'Under the quiet night sky, Nick removes his wide-brimmed hat and scarf, revealing a scarred face and glowing amber eyes.',
    image: 'assets/backgrounds/cutscene_nick_reveal.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: revealedNick,
  },
  {
    id: 'cutscene_branwen_departure',
    category: 'cutscenes',
    title: 'A New Road Ahead',
    subtitle: 'Cutscene • Leaving the Homestead',
    caption:
      'Under a bright morning sky, Brent, Path, Nick, and faithful Barley depart the Branwen homestead for the southern road.',
    image: 'assets/backgrounds/cutscene_branwen_departure.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      seen(p, 'southern_road_unlocked', 'southern_road_arrived_intro', 'branwen_home_nick_morning_cart_talk_done'),
  },
  {
    id: 'cutscene_finch_hawke_workbench',
    category: 'cutscenes',
    title: 'Sparks at the Workbench',
    subtitle: 'Cutscene • Clockwork Craft',
    caption:
      'Finch Branwen and Hawke Llew lean over blueprints and brass coils, turning workshop banter into an ingenious field prototype.',
    image: 'assets/backgrounds/cutscene_finch_hawke_workbench.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedFinchHawke,
  },
  {
    id: 'cutscene_coast_overlook',
    category: 'cutscenes',
    title: 'Overlooking the Southern Coast',
    subtitle: 'Cutscene • Saltport & the Sea',
    caption:
      'Salt wind sweeps the cliffside overlook as the harbor roofs and restless waves of the Southern Coast unfold below.',
    image: 'assets/backgrounds/cutscene_coast_overlook.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'coast_arrival_intro_seen', 'sr_coast_reached'),
  },
  {
    id: 'cutscene_nick_gray_meet',
    category: 'cutscenes',
    title: 'Old Acquaintances',
    subtitle: 'Cutscene • The Stronghold',
    caption:
      'In the hushed stonework of the stronghold, Nick and Gray confront each other with the weight of shared history between them.',
    image: 'assets/backgrounds/cutscene_nick_gray_meet.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'stronghold_nick_gray_meeting_seen'),
  },
  {
    id: 'cutscene_pemberton_medallion_1',
    category: 'cutscenes',
    title: 'Pemberton’s Medallion — Memory Stirring',
    subtitle: 'Cutscene • Stronghold Depths',
    caption:
      'A tarnished medallion gleams in the dim light, stirring memories that refuse to stay buried.',
    image: 'assets/backgrounds/cutscene_pemberton_medallion.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedPembertonCrimson,
  },
  {
    id: 'cutscene_pemberton_medallion_2',
    category: 'cutscenes',
    title: 'Pemberton’s Medallion — The Oath',
    subtitle: 'Cutscene • Stronghold Depths',
    caption:
      'Gripping the relic, Pemberton steels his resolve against the shadow now hanging over House Llew.',
    image: 'assets/backgrounds/cutscene_pemberton_medallion_part2.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: unlockedPembertonCrimson,
  },
  {
    id: 'cutscene_pemberton_lady_llew_embrace',
    category: 'cutscenes',
    title: 'Mother & Son — Stronghold Embrace',
    subtitle: 'Cutscene • House Llew Reunited',
    caption:
      'Setting aside pride and fear alike, Pemberton and Lady Elenora Llew share a heartfelt embrace in the quiet stronghold quarters.',
    image: 'assets/backgrounds/cutscene_pemberton_lady_llew_embrace.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'stronghold_part2_quarters_unlocked', 'pemberton_hearthguard_gifting_complete'),
  },
  {
    id: 'cutscene_hearthguard_1',
    category: 'cutscenes',
    title: 'The Hearthguard Gifting — Part I',
    subtitle: 'Cutscene • A Legacy Entrusted',
    caption:
      'In a quiet moment of grace, a Hearthguard token of protection is presented to carry forward into the trials ahead.',
    image: 'assets/backgrounds/cutscene_hearthguard_gifting_1.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'pemberton_hearthguard_gifting_complete'),
  },
  {
    id: 'cutscene_hearthguard_2',
    category: 'cutscenes',
    title: 'The Hearthguard Gifting — Part II',
    subtitle: 'Cutscene • A Legacy Entrusted',
    caption:
      'Warm light catches the newly gifted token as bonds forged through hardship stand ready for what comes next.',
    image: 'assets/backgrounds/cutscene_hearthguard_gifting_2.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'pemberton_hearthguard_gifting_complete'),
  },
  {
    id: 'cutscene_lady_llew_armory_pistols',
    category: 'cutscenes',
    title: 'Family Secrets',
    subtitle: 'Cutscene • Stronghold Armory',
    caption:
      'Without wrinkling a single cuff, Lady Elenora Llew checks the hammers on a matched pair of silver-chased dueling pistols while a stunned Pemberton discovers she has always been a Warden.',
    image: 'assets/backgrounds/cutscene_lady_llew_armory_pistols.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) =>
      seen(
        p,
        'stronghold_armory_family_secrets_seen',
        'sullivan_received_gifting_amulet',
        'stronghold_part2_cloister_unlocked'
      ),
  },
  {
    id: 'cutscene_central_reunion_1',
    category: 'cutscenes',
    title: 'The Doors Yield — Part I',
    subtitle: 'Cutscene • Central Chamber',
    caption:
      'A deep tremor shakes the Central Chamber as the sealed northern doors swing wide—leaving Brent, Path, Hawke, and Orion staring in disbelief at who steps out of the dark.',
    image: 'assets/backgrounds/cutscene_central_reunion_1_mstory_react.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'cloister_central_reunion_seen', 'cloister2_central_opened'),
  },
  {
    id: 'cutscene_central_reunion_2',
    category: 'cutscenes',
    title: 'The Doors Yield — Part II',
    subtitle: 'Cutscene • Central Chamber',
    caption:
      'Sullivan, Pemberton, and Lady Elenora emerge through the parted archway, stunned and relieved to find the four companions waiting on the other side.',
    image: 'assets/backgrounds/cutscene_central_reunion_2_hearthguard_arrive.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'cloister_central_reunion_seen', 'cloister2_central_opened'),
  },
  {
    id: 'cutscene_central_reunion_3',
    category: 'cutscenes',
    title: 'House Llew Reunited',
    subtitle: 'Cutscene • Central Chamber',
    caption:
      'Old rivalries and weeks of fear melt away beneath the vaulted dome as Orion hoists Pemberton off his feet and Hawke reaches his mother’s side.',
    image: 'assets/backgrounds/cutscene_central_reunion_3_llew_family_hug.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'cloister_central_reunion_seen', 'cloister2_central_opened'),
  },
  {
    id: 'cutscene-nick_gray_showdown',
    category: 'cutscenes',
    title: 'Old Friends, Drawn Steel',
    subtitle: 'Cutscene • Central Chamber Showdown',
    caption:
      'Amber starlight clashes against cold indigo arcana in the heart of the Sunken Cloister as Niklas Fenn and Graham Greaves finally face one another.',
    image: 'assets/backgrounds/cutscene-nick_gray_showdown.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'cloister_central_reunion_seen', 'cloister2_central_opened'),
  },
  {
    id: 'custcene_sullivan_starlight',
    category: 'cutscenes',
    title: 'Astral Awakening',
    subtitle: 'Cutscene • Reunion Finale',
    caption:
      'As the torn veil floods the Central Chamber, awakened memories answer Morwen’s call—pouring pure starlight into Sullivan and forging him anew as an Astral Remnant.',
    image: 'assets/backgrounds/custcene_sullivan_starlight.jpeg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => unlockedSullivanAscended(p) || seen(p, 'sullivan_starlight_awakened'),
  },
  {
    id: 'cutscene_gray_transforms',
    category: 'cutscenes',
    title: 'The Unbound Veil',
    subtitle: 'Cutscene • Final Battle',
    caption:
      'Surrounded by converging memory wisps, Graham Greaves casts off every mortal restraint and ascends above the fractured skyscape to test all six companions at once.',
    image: 'assets/backgrounds/cutscene_gray_transforms.jpeg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_gray_transforms_seen'),
  },
  {
    id: 'cutscene_skyplatform_morwen_intervention',
    category: 'cutscenes',
    title: 'A Daughter’s Plea',
    subtitle: 'Cutscene • Dream Skyscape',
    caption:
      'Standing whole and luminous between raised blades and a fallen father, Morwen begs the six companions for one quiet moment to reach Graham Greaves before the final blow falls.',
    image: 'assets/backgrounds/cutscene_skyplatform_morwen_intervention.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'final_battle_morwen_intervention_seen'),
  },
  {
    id: 'cutscene_brents_magic',
    category: 'cutscenes',
    title: 'A Spark in the Ward — Part I',
    subtitle: 'Cutscene • Brent’s Awakening',
    caption:
      'Golden runes flare beneath Brent Branwen’s boots as the truth finally clicks—those “ordinary” Hunter wards he has been weaving all along are genuine, living magic.',
    image: 'assets/backgrounds/cutscene_brents_magic.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_brents_magic_seen'),
  },
  {
    id: 'cutscene_brents_magic_2',
    category: 'cutscenes',
    title: 'A Spark in the Ward — Part II',
    subtitle: 'Cutscene • Brent’s Awakening',
    caption:
      'Wide-eyed with boyish wonder, Brent watches golden light dance across his own palms—realizing for the first time that he can wield magic of his very own.',
    image: 'assets/backgrounds/cutscene_brents_magic_2.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_brents_magic_seen'),
  },
  {
    id: 'cutscene_arcane_sealing',
    category: 'cutscenes',
    title: 'Sealing the Veil Passage',
    subtitle: 'Cutscene • Beneath the Crimson Dusk',
    caption:
      'Every magic user stands shoulder to shoulder around the torn Veil Passage, pouring golden wards, starlight, and ancient arcana together into a desperate bid to mend the sky.',
    image: 'assets/backgrounds/cutscene_arcane_sealing.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_arcane_sealing_seen') || seen(p, 'red_story_3_done'),
  },
  {
    id: 'cutscene_gray_unravels',
    category: 'cutscenes',
    title: 'Gray Unravels',
    subtitle: 'Cutscene • The Starwell Breach',
    caption:
      'Consumed by the backlashing Veil energies as the breach collapses inward, Graham Greaves begins to come apart thread by thread beneath the weight of his own stolen starlight.',
    image: 'assets/backgrounds/cutscene_gray_unravels.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_gray_unravels_seen') || seen(p, 'red_story_breach_done'),
  },
  {
    id: 'cutscene_gray_unravels_2',
    category: 'cutscenes',
    title: 'The Chandler’s Reach',
    subtitle: 'Cutscene • The Starwell Breach',
    caption:
      'Refusing to let his old friend vanish into the abyss, Nick hurls himself into the tearing current—fighting to anchor Gray even as the Veil threatens to swallow them both.',
    image: 'assets/backgrounds/cutscene_gray_unravels_2.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_gray_unravels_seen') || seen(p, 'red_story_breach_done'),
  },
  {
    id: 'cutscene_gray_unravels_3',
    category: 'cutscenes',
    title: 'Starlight’s Mercy',
    subtitle: 'Cutscene • The Starwell Breach',
    caption:
      'At the final heartbeat, Sullivan steps into the storm in blazing astral light—catching both Nick and Graham before the Veil can claim them, and pulling them back from the brink.',
    image: 'assets/backgrounds/cutscene_gray_unravels_3.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'red_story_gray_unravels_seen') || seen(p, 'red_story_breach_done'),
  },
  {
    id: 'cutscene_hawke_finch_rose',
    category: 'cutscenes',
    title: 'The Clockwork Rose',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'In Finch Branwen’s workshop, a flustered Hawke Llew presents a hand-crafted brass-and-copper clockwork rose—turning an earnest confession into a bright, teasing turning point.',
    image: 'assets/backgrounds/cutscene_hawke_finch_rose.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_1_done'),
  },
  {
    id: 'cutscene_warden_promotion',
    category: 'cutscenes',
    title: 'The White Feather',
    subtitle: 'Cutscene • Warden Promotion',
    caption:
      'Beneath the sunlit pines of the camp, Marshal Dunstan bestows the white Warden feathers upon Brent Branwen and Path Dunning, officially naming them Crest-Warden Branwen and Hearth-Warden Dunning.',
    image: 'assets/backgrounds/cutscene_warden_promotion.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_warden_promotion_seen') || seen(p, 'fin_story_2_done'),
  },
  {
    id: 'cutscene_pemberton_rejects_lady_vane',
    category: 'cutscenes',
    title: 'A Polite Dissolution',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'In the sunlit library of Llew Manor, Pemberton Llew calmly and unceremoniously breaks off his engagement to an indignant Lady Vane—while Orion suppresses a laugh beside the bookshelves.',
    image: 'assets/backgrounds/cutscene_pemberton_rejects_lady_vane.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_lady_vane_rejected') || seen(p, 'fin_story_3_done'),
  },
  {
    id: 'cutscene_hearthguard_brothers_estate',
    category: 'cutscenes',
    title: 'The New Hearthguard',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'Standing shoulder to shoulder on the sunlit courtyard walk of Llew Estate, Orion, Pemberton, and Hawke don their newly forged Hearthguard armor—ready for the new order ahead.',
    image: 'assets/backgrounds/cutscene_hearthguard_brothers_estate.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_hearthguard_brothers_seen') || seen(p, 'fin_story_3_done'),
  },
  {
    id: 'cutscene_happy_ending_manor',
    category: 'cutscenes',
    title: 'Starlight Restored',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'Before the newly restored walls of Stellmere Manor, Sullivan and Morwen stand smiling in the afternoon sun alongside the four joyful Stellmere children.',
    image: 'assets/backgrounds/cutscene_happy_ending_manor.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_happy_ending_manor_seen') || seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_brent_path_children',
    category: 'cutscenes',
    title: 'Tales on the Lawn',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'On the sunlit grass outside Stellmere Manor, Crest-Warden Brent shows off his rapier while Hearth-Warden Path conjures gentle emerald sparks to delight the children.',
    image: 'assets/backgrounds/cutscene_brent_path_children.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_brent_path_children_seen') || seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_pemberton_children_closeup',
    category: 'cutscenes',
    title: 'An Unplanned Ambush',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'For all his polished poise and Hearthguard armor, Pemberton Llew finds himself utterly outmatched when the enthusiastic Stellmere children swarm him at once.',
    image: 'assets/backgrounds/cutscene_pemberton_children_closeup.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_pemberton_children_seen') || seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_village_welcome',
    category: 'cutscenes',
    title: 'Protector of the Reach',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'With Morwen, the Wardens, and the Hearthguard standing behind him, Lord Sullivan Stellmere steps forward to greet the townsfolk as their High House protector.',
    image: 'assets/backgrounds/cutscene_village_welcome.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_village_welcome_seen') || seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_houses_united',
    category: 'cutscenes',
    title: 'Houses United',
    subtitle: 'Cutscene • Epilogue',
    caption:
      'Beneath open skies above the highlands, Pemberton Llew, Brent Branwen, and Sullivan Stellmere clasp hands together—sealing a new era of trust across Teyrnas.',
    image: 'assets/backgrounds/cutscene_ending_houses_united.jpg',
    lockedLabel: 'Sealed Story Illustration',
    lockedHint: 'Progress further into the story to unlock.',
    isUnlocked: (p) => seen(p, 'fin_story_houses_united_seen') || seen(p, 'fin_story_5_done'),
  },

  // THE JOURNEY HOME (Unlocked upon completing the game)
  {
    id: 'cutscene_old_friends',
    category: 'journey_home',
    title: 'Old Friends',
    subtitle: 'The Journey Home • Prologue',
    caption: 'Outside the quiet Starwell, Nick and Graham share a long-overdue reunion as they set out on a new road together.',
    image: 'assets/backgrounds/cutscene_old_friends.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_01_lost_again',
    category: 'journey_home',
    title: 'Lost Again',
    subtitle: 'The Journey Home • I',
    caption: 'Even with a compass and a cob, Nick manages to take a scenic detour while Graham sighs over the crossroads.',
    image: 'assets/backgrounds/cutscene_ending_01_lost_again.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_02_shelter_from_storm',
    category: 'journey_home',
    title: 'Shelter from the Storm',
    subtitle: 'The Journey Home • II',
    caption: 'Huddled beneath an overhanging rock ledge as highland rain sheets down across the heather.',
    image: 'assets/backgrounds/cutscene_ending_02_shelter_from_storm.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_03_stories_by_fire',
    category: 'journey_home',
    title: 'Stories by the Fire',
    subtitle: 'The Journey Home • III',
    caption: 'Warm embers crackle as old memories—and older jokes—surface beneath the night sky.',
    image: 'assets/backgrounds/cutscene_ending_03_stories_by_fire.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_04_helping_hand',
    category: 'journey_home',
    title: 'A Helping Hand',
    subtitle: 'The Journey Home • IV',
    caption: 'Graham reaches down to steady Nick over a slick granite ridge along the northern pass.',
    image: 'assets/backgrounds/cutscene_ending_04_helping_hand.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_05_wash_day',
    category: 'journey_home',
    title: 'Wash Day',
    subtitle: 'The Journey Home • V',
    caption: 'A sunny afternoon by the creek spent scrubbing travel dust out of cloaks and saddlebags.',
    image: 'assets/backgrounds/cutscene_ending_05_wash_day.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_06_remembering_old_friends',
    category: 'journey_home',
    title: 'Remembering Old Friends',
    subtitle: 'The Journey Home • VI',
    caption: 'Quiet reflection over two cups of tea as thoughts turn toward Hadrian and Linnet.',
    image: 'assets/backgrounds/cutscene_ending_06_remembering_old_friends.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_07_morning_stretch',
    category: 'journey_home',
    title: 'Morning Stretch',
    subtitle: 'The Journey Home • VII',
    caption: 'Golden dawn spills over camp as Barley nudges awake and Graham works the stiffness from his shoulders.',
    image: 'assets/backgrounds/cutscene_ending_07_morning_stretch.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_08_sharing_apples',
    category: 'journey_home',
    title: 'Sharing Apples',
    subtitle: 'The Journey Home • VIII',
    caption: 'Crisp orchard apples split three ways—one for Nick, one for Graham, and the biggest for Barley.',
    image: 'assets/backgrounds/cutscene_ending_08_sharing_apples.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_09_thorny_trail',
    category: 'journey_home',
    title: 'The Thorny Trail',
    subtitle: 'The Journey Home • IX',
    caption: 'Pushing through overgrown brambles along an old border road no caravan has touched in years.',
    image: 'assets/backgrounds/cutscene_ending_09_thorny_trail.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_10_campfire_song',
    category: 'journey_home',
    title: 'Campfire Song',
    subtitle: 'The Journey Home • X',
    caption: 'Nick hums an old marching tune from their youth while Graham pretends not to tap his boot.',
    image: 'assets/backgrounds/cutscene_ending_10_campfire_song.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_11_tavern_toast',
    category: 'journey_home',
    title: 'Tavern Toast',
    subtitle: 'The Journey Home • XI',
    caption: 'Two mugs raised in a warm borderland inn—to second chances and roads still left to walk.',
    image: 'assets/backgrounds/cutscene_ending_11_tavern_toast.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_12_reading_the_map',
    category: 'journey_home',
    title: 'Reading the Map',
    subtitle: 'The Journey Home • XII',
    caption: 'Tracing faded ink across the northern marches by lantern light.',
    image: 'assets/backgrounds/cutscene_ending_12_reading_the_map.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_13_haircut',
    category: 'journey_home',
    title: 'A Proper Trim',
    subtitle: 'The Journey Home • XIII',
    caption: 'Nick insists on tidying up Graham’s Starwell hair with a pair of travel shears—results may vary.',
    image: 'assets/backgrounds/cutscene_ending_13_haircut.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_14_badger_camp',
    category: 'journey_home',
    title: 'Unexpected Visitor',
    subtitle: 'The Journey Home • XIV',
    caption: 'A bold woodland badger inspects the camp supplies while both travelers hold their breath.',
    image: 'assets/backgrounds/cutscene_ending_14_badger_camp.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_15_soup_shelter',
    category: 'journey_home',
    title: 'Warm Broth',
    subtitle: 'The Journey Home • XV',
    caption: 'Steaming bowls of herb soup beneath a makeshift tarp as mist curls through the pines.',
    image: 'assets/backgrounds/cutscene_ending_15_soup_shelter.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_16_fishing_stream',
    category: 'journey_home',
    title: 'Quiet Stream',
    subtitle: 'The Journey Home • XVI',
    caption: 'An unhurried afternoon casting lines into clear mountain water—winner cooks supper.',
    image: 'assets/backgrounds/cutscene_ending_16_fishing_stream.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_17_village_directions',
    category: 'journey_home',
    title: 'Village Directions',
    subtitle: 'The Journey Home • XVII',
    caption: 'Stopping at a quiet hamlet to ask the locals about old sightings along the northern ridge.',
    image: 'assets/backgrounds/cutscene_ending_17_village_directions.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_18_rope_bridge',
    category: 'journey_home',
    title: 'The Rope Bridge',
    subtitle: 'The Journey Home • XVIII',
    caption: 'Testing every plank of a swaying gorge bridge above rushing whitewater.',
    image: 'assets/backgrounds/cutscene_ending_18_rope_bridge.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_19_market_bargain',
    category: 'journey_home',
    title: 'Market Bargain',
    subtitle: 'The Journey Home • XIX',
    caption: 'Nick haggles cheerfully with a borderland stall-keeper over fresh provisions while Graham checks the coin purse.',
    image: 'assets/backgrounds/cutscene_ending_19_market_bargain.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_20_tree_nap',
    category: 'journey_home',
    title: 'Shade Beneath the Oak',
    subtitle: 'The Journey Home • XX',
    caption: 'Dappled sunlight and a rare, peaceful midday nap beneath broad summer leaves.',
    image: 'assets/backgrounds/cutscene_ending_20_tree_nap.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_21_wolf_pack',
    category: 'journey_home',
    title: 'Eyes in the Pines',
    subtitle: 'The Journey Home • XXI',
    caption: 'Back to back by torchlight as a pack of timber wolves circles the edge of camp.',
    image: 'assets/backgrounds/cutscene_ending_21_wolf_pack.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_22_ruined_hearth',
    category: 'journey_home',
    title: 'Ruined Hearth',
    subtitle: 'The Journey Home • XXII',
    caption: 'Pausing beside a mossy, collapsed watchtower—a reminder of how far the borderlands still have to heal.',
    image: 'assets/backgrounds/cutscene_ending_22_ruined_hearth.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_23_campfire_stew',
    category: 'journey_home',
    title: 'Campfire Stew',
    subtitle: 'The Journey Home • XXIII',
    caption: 'A bubbling iron pot and hard-earned warmth after a long day in the saddle.',
    image: 'assets/backgrounds/cutscene_ending_23_campfire_stew.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
  {
    id: 'cutscene_ending_24_distant_town',
    category: 'journey_home',
    title: 'Distant Town',
    subtitle: 'The Journey Home • XXIV',
    caption: 'Lanterns twinkling in a faraway valley at dusk—the next chapter waiting just beyond the ridge.',
    image: 'assets/backgrounds/cutscene_ending_24_distant_town.jpg',
    lockedLabel: 'The Journey Home (Locked)',
    lockedHint: 'Complete the game to unlock The Journey Home gallery.',
    isUnlocked: (p) => seen(p, 'fin_story_5_done'),
  },
];

const BOOKMARKS_STORAGE_KEY = 'concept_gallery_bookmarks';

export const GUESTBOOK_ENTRIES: readonly GuestbookEntry[] = [
  // Starter / Early-Unsealed Entries
  {
    id: 'gb_brent_sheet',
    author: 'Brent Branwen',
    role: 'Novice Hunter',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen (First to sign!)',
    note: 'Wait—people are actually signing this book?! Save me a spot! Wait till Path sees they drew my hat feather on the right side and everything!',
    artworkId: 'sheet_brent_branwen',
  },
  {
    id: 'gb_path_sheet',
    author: 'Path Dunning',
    role: 'Steadfast Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Flipping through these pages brings back so many good memories—the misty mornings, the campfire laughs, and every quiet mile beside my best friend. I wouldn’t trade a single step of it.',
    artworkId: 'sheet_path_dunning',
  },
  {
    id: 'gb_bram_welcome',
    author: 'Innkeeper Bram',
    role: 'Briarhollow Innkeeper',
    portrait: 'assets/sprites/portrait_bram.png',
    signature: 'Bram, Briarhollow Inn',
    note: 'Welcome to the Teyrnas folio, travelers! Pull up a chair by the hearth, wipe the road dust off your boots, and take your time turning the pages. Stew’s on if you linger.',
    artworkId: 'concept_title_bg',
  },
  {
    id: 'gb_nick_crossroads',
    author: 'Nick',
    role: 'Traveling Peddler',
    portrait: 'assets/sprites/portrait_nick.png',
    signature: 'Nick — Road Merchant',
    note: 'A fine parchment ledger for a fine crossroads. Roads remember every pair of boots that walk them—even the ones that don’t realize how far they’re headed.',
    artworkId: 'concept_title_bg',
  },
  {
    id: 'gb_maren_intro',
    author: 'Maren',
    role: 'Briarhollow Herbalist',
    portrait: 'assets/sprites/portrait_maren.png',
    signature: 'Maren',
    note: 'I swear the fog over the cobbles looks twice as charming in watercolor as it feels soaking through my cloak at dawn. Still, the artist caught the lantern glow just right.',
    artworkId: 'cutscene_intro_1',
  },
  {
    id: 'gb_sable_intro',
    author: 'Sable',
    role: 'Sharp-Eyed Traveler',
    portrait: 'assets/sprites/portrait_sable.png',
    signature: 'Sable',
    note: 'Look at those two setting off with a rapier, an oak staff, and zero sense of self-preservation. Honestly? Best entertainment this stretch of Teyrnas has had in years.',
    artworkId: 'cutscene_intro_2',
  },
  {
    id: 'gb_justin_bounty',
    author: 'Justin',
    role: 'Briarhollow Local',
    portrait: 'assets/sprites/portrait_justin.png',
    signature: 'Justin',
    note: 'I remember the buzz in town when that road warden’s bounty went up. Everybody had an opinion, and half of us were wrong—good thing Brent and Path don’t judge by rumors.',
    artworkId: 'cutscene_intro_3',
  },
  {
    id: 'gb_dunstan_brent',
    author: 'Marshal Dunstan',
    role: 'Marshal of the Watch',
    portrait: 'assets/portraits/portrait_marshal_dunstan.jpg',
    signature: 'Marshal Dunstan',
    note: 'Branwen’s stance is steady and his coat is clean—for once. Keep your wards sharp, lad, and don’t let a flattering portrait go to your head.',
    artworkId: 'sheet_brent_branwen',
  },

  // Spoiler-Gated Entries (House Llew & Northern Road)
  {
    id: 'gb_pemberton_self',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew, Esq.',
    note: 'I wonder who this handsome fellow is.',
    artworkId: 'sheet_pemberton_normal',
  },
  {
    id: 'gb_orion_sheet',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew!',
    note: 'Ha! Now THAT’S what I’m talking about! Look at the gleam on my axe—and Pemberton spent twenty minutes arguing with the painter about his collar lighting.',
    artworkId: 'sheet_orion',
  },
  {
    id: 'gb_hawke_sheet',
    author: 'Hawke Llew',
    role: 'Youngest of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke Llew',
    note: 'If Pemberton writes one more love letter to his own reflection in this book, I’m drawing a mustache on his page. At least the artist got my greatsword to the proper intimidating scale.',
    artworkId: 'sheet_hawke',
  },
  {
    id: 'gb_pemberton_rivals',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'A regrettably chaotic composition. Clearly I was the only person on that cobblestone road demonstrating proper dueling posture.',
    artworkId: 'cutscene_rivals',
  },
  {
    id: 'gb_hawke_retreat',
    author: 'Hawke Llew',
    role: 'Youngest of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke (Not Retreating)',
    note: 'For the record, it was a tactical repositioning, NOT a retreat. And no, Orion, you may not tell anyone Pemberton tripped over his own cape three paces up the road.',
    artworkId: 'cutscene_llew_retreat',
  },
  {
    id: 'gb_nick_wagon',
    author: 'Nick',
    role: 'Traveling Peddler',
    portrait: 'assets/sprites/portrait_nick.png',
    signature: 'Nick',
    note: 'My old wagon never looked quite that tidy in real life. Stop by anytime—fair prices, warm lanterns, and advice worth twice what you paid for it.',
    artworkId: 'cutscene_merchant_wagon',
  },
  {
    id: 'gb_justin_horses',
    author: 'Justin',
    role: 'Briarhollow Local',
    portrait: 'assets/sprites/portrait_justin.png',
    signature: 'Justin',
    note: 'Those moorland steeds don’t warm up to just anyone. Watching Brent and Path earn their trust without raising a voice—that’s the mark of good folk.',
    artworkId: 'cutscene_horse_taming',
  },
  {
    id: 'gb_maren_crimson_dusk',
    author: 'Maren',
    role: 'Briarhollow Herbalist',
    portrait: 'assets/sprites/portrait_maren.png',
    signature: 'Maren',
    note: 'Gives me chills just looking at that red sky again. We shuttered every window in Briarhollow and prayed the wards would hold.',
    artworkId: 'cutscene_crimson_dusk',
  },
  {
    id: 'gb_sullivan_sheet',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I have spent so many years avoiding mirrors and portraits alike that seeing myself sketched with such kindness feels almost strange. Thank you for remembering me as a traveler, not a rumor.',
    artworkId: 'sheet_sullivan_normal',
  },
  {
    id: 'gb_sullivan_oak',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I promise I was not trying to look ominous by those distant stones. You two looked so peaceful beneath the oak that I hated to interrupt your rest.',
    artworkId: 'concept_title_oak',
  },
  {
    id: 'gb_sullivan_milepost',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I had walked those foggy roads alone for so long that I forgot what an unafraid greeting felt like. Thank you both for stopping by the lantern at Milepost III.',
    artworkId: 'cutscene_sullivan_milestone3',
  },
  {
    id: 'gb_dunstan_stones',
    author: 'Marshal Dunstan',
    role: 'Marshal of the Watch',
    portrait: 'assets/portraits/portrait_marshal_dunstan.jpg',
    signature: 'Marshal Dunstan',
    note: 'Stepping between three armed rivals and a wounded stranger takes more grit than any Hunter exam can measure. You did the Watch proud that night.',
    artworkId: 'cutscene_stones_stand',
  },
  {
    id: 'gb_sullivan_stones',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I had already made my peace with standing alone among those stones. I never expected a red coat and an oak staff to step between me and House Llew.',
    artworkId: 'cutscene_stones_stand',
  },
  {
    id: 'gb_brent_trio',
    author: 'Brent Branwen',
    role: 'Novice Hunter',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen (Signing Twice!)',
    note: 'Signing this page twice if nobody stops me! Still one of my favorite nights—we started out as two and walked away as a real team.',
    artworkId: 'cutscene_trio_join',
  },
  {
    id: 'gb_path_trio',
    author: 'Path Dunning',
    role: 'Steadfast Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'You can see it right there in the moonlight—everything changed for the better the moment Sullivan shook Brent’s hand. Good memories, every single one.',
    artworkId: 'cutscene_trio_join',
  },
  {
    id: 'gb_sullivan_trio',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'That handshake was the first time in years the road ahead felt shorter instead of longer. It has been an honor walking beside you both.',
    artworkId: 'cutscene_trio_join',
  },
  {
    id: 'gb_sullivan_veiled_sheet',
    author: 'Sullivan Stellmere',
    role: 'Veiled Remnant',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'There was a time I feared this starlight would drive away everyone I cared for. Now, looking at this study, I see a light that can protect my friends instead.',
    artworkId: 'sheet_sullivan_transformed',
  },
  {
    id: 'gb_sullivan_ascended_sheet',
    author: 'Sullivan Stellmere',
    role: 'Starlight Ascended',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'For centuries I believed this light was a burden meant to burn me hollow. Standing beside you all, I finally understand—it was meant to illuminate the road home.',
    artworkId: 'sheet_sullivan_starlight',
  },
  {
    id: 'gb_brent_sullivan_ascended',
    author: 'Brent Branwen',
    role: 'Swordsman & Companion',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'A literal constellation cloak and a floating starlight halo? Alright, Sullivan officially wins the award for most dramatic transformation in the party.',
    artworkId: 'sheet_sullivan_starlight',
  },
  {
    id: 'gb_sullivan_crimson_dusk',
    author: 'Sullivan Stellmere',
    role: 'Veiled Remnant',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'When the scarlet sky broke my veil, I braced for the look of dread I knew so well. Neither Brent nor Path took a single step back. I will never forget that.',
    artworkId: 'cutscene_sullivan_crimson_dusk',
  },
  {
    id: 'gb_orion_inn',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion — Dice Champion',
    note: 'Look at Pem’s face! He STILL owes me three silver from that dice roll, and he’s pretending it never happened because “aristocrats do not wager over stew.”',
    artworkId: 'cutscene_inn_llews',
  },
  {
    id: 'gb_pemberton_inn',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'Orion’s dice were manifestly unbalanced, the bench was splintered, and I was merely humoring the tavern’s ambiance. Cease writing slander in the margins, brother.',
    artworkId: 'cutscene_inn_llews',
  },
  {
    id: 'gb_bram_feast',
    author: 'Innkeeper Bram',
    role: 'Briarhollow Innkeeper',
    portrait: 'assets/sprites/portrait_bram.png',
    signature: 'Bram',
    note: 'Nothing warms an old innkeeper’s heart like seeing three weary travelers clear every last crumb off the platters. Always a hot kettle waiting for you three.',
    artworkId: 'cutscene_inn_hearth_feast',
  },
  {
    id: 'gb_sullivan_feast',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Warm bread, spiced cider, and laughter loud enough to drown out the wind outside—Innkeeper Bram’s hearth healed more than tired feet that evening.',
    artworkId: 'cutscene_inn_hearth_feast',
  },
  {
    id: 'gb_sullivan_reunion',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Even on paper, the silver mist feels warm. I will keep my promise to her—no matter how many miles remain.',
    artworkId: 'cutscene_sullivan_morwen_reunion',
  },
  {
    id: 'gb_sullivan_lady_llew',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'The shadow coiled around Lady Elenora was older and colder than anything I had ever touched. I only wish my craft alone had been enough to lift it from her.',
    artworkId: 'cutscene_sullivan_heal_lady_llew',
  },
  {
    id: 'gb_finch_sheet',
    author: 'Finch Branwen',
    role: 'Clockwork Inventor',
    portrait: 'assets/sprites/portrait_finch_branwen.png',
    signature: 'Finch Branwen — Chief Tinkerer',
    note: 'Finally, someone drew my brass goggles at the proper magnification! Brent, stop smudging the ink—I’m sketching three new gear ratios in the corner of this folio.',
    artworkId: 'sheet_finch_branwen',
  },
  {
    id: 'gb_finch_hawke_roast',
    author: 'Finch Branwen',
    role: 'Clockwork Inventor',
    portrait: 'assets/sprites/portrait_finch_branwen.png',
    signature: 'Finch',
    note: 'Exhibit A: Halston Llew insisting he was “not flustered, merely inspecting the ventilation.” Frame this and hang it over my workbench!',
    artworkId: 'concept_finch_hawke',
  },
  {
    id: 'gb_hawke_workbench_defense',
    author: 'Hawke Llew',
    role: 'Youngest of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke Llew',
    note: 'It WAS warm in that workshop! And who let Finch have a quill near this guestbook?! Strike that last entry from the record immediately.',
    artworkId: 'concept_finch_hawke',
  },
  {
    id: 'gb_nick_revealed',
    author: 'Nick',
    role: 'One of the Four',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick',
    note: 'Brim off, veil lifted. You’ve earned the truth behind the merchant’s coat—carry it carefully on the road ahead.',
    artworkId: 'cutscene_nick_reveal',
  },
  {
    id: 'gb_sable_coast',
    author: 'Sable',
    role: 'Sharp-Eyed Traveler',
    portrait: 'assets/sprites/portrait_sable.png',
    signature: 'Sable',
    note: 'Salt air, harbor roofs, and trouble rolling in with the tide. If you’re heading down to Saltport, watch your coin purse—and your back.',
    artworkId: 'cutscene_coast_overlook',
  },
  {
    id: 'gb_pemberton_crimson',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton_crimson.png',
    signature: 'Pemberton Llew',
    note: 'Even bound in crimson stormlight, one maintains composure and immaculate tailoring. Though I confess… I am glad my brothers were not left to face the dark alone.',
    artworkId: 'sheet_pemberton_crimson',
  },

  // Six Companions Group Illustration — Lively Banter Chain (Spoiler-Gated)
  {
    id: 'gb_six_pemberton',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew, Esq.',
    note: 'Ahem. As the senior Hunter of House Llew, it is plain I ought to have been centered in the composition. Furthermore, Branwen’s crimson cuff is encroaching upon my sleeve.',
    artworkId: 'concept_six_companions',
  },
  {
    id: 'gb_six_brent',
    author: 'Brent Branwen',
    role: 'Novice Hunter',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Hey! I was standing still—YOU stepped sideways to hog the best light! And don’t think I didn’t see you checking your hair in your rapier hilt right before the sketch!',
    artworkId: 'concept_six_companions',
  },
  {
    id: 'gb_six_hawke',
    author: 'Hawke Llew',
    role: 'Youngest of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke Llew',
    note: 'Confirming for the historical record: Pemberton practiced his “brooding noble profile” in a rainwater puddle for fifteen minutes. Also, Orion, get your elbow off my shoulder!',
    artworkId: 'concept_six_companions',
  },
  {
    id: 'gb_six_orion',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew!',
    note: 'Hahaha! Not my fault you’re the exact right height for an armrest, little brother! And you two—Pem, Brent—quit bickering or I’m picking you both up and posing you myself!',
    artworkId: 'concept_six_companions',
  },
  {
    id: 'gb_six_path',
    author: 'Path Dunning',
    role: 'Steadfast Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Honestly, it took forty minutes just to get all six of us standing in one row without anyone drawing steel. Still… look at us. I’m really proud of this fellowship.',
    artworkId: 'concept_six_companions',
  },
  {
    id: 'gb_six_sullivan',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Watching five fiercely stubborn Hunters argue over parchment margins is somehow the warmest company I have known in years. I would not trade this noisy fellowship for anything.',
    artworkId: 'concept_six_companions',
  },

  // Childhood Concept Art (Early-Unlocked) — Hazel & Aldric Branwen
  {
    id: 'gb_hazel_childhood',
    author: 'Hazel Branwen',
    role: 'Brent & Finch’s Mother',
    portrait: 'assets/sprites/portrait_branwen_mother.png',
    signature: 'With love, Hazel Branwen',
    note: 'Oh, my heart! Look at little Brent in that hand-me-down red vest—he refused to take it off even for bath night, and I swear he still wears red out of sheer stubbornness! Bless young Path’s endless patience for letting my boy practice his grand speeches on him every afternoon.',
    artworkId: 'concept_brent_path_childhood',
  },
  {
    id: 'gb_aldric_childhood',
    author: 'Aldric Branwen',
    role: 'Brent & Finch’s Father',
    portrait: 'assets/sprites/portrait_branwen_father.png',
    signature: 'Aldric Branwen',
    note: 'Haha! I whittled that pine practice sword myself—and spent half a summer sanding out the splinters after Brent challenged every fencepost in the pasture! Reminds me of my own restless days walking the old roads before I settled down with Hazel. Couldn’t be prouder of the young men those two became.',
    artworkId: 'concept_brent_path_childhood',
  },

  // Branwen Family Homestead & Departure Entries
  {
    id: 'gb_hazel_sheet',
    author: 'Hazel Branwen',
    role: 'The Branwen Homestead',
    portrait: 'assets/sprites/portrait_branwen_mother.png',
    signature: 'Hazel Branwen',
    note: 'Goodness, they painted me right between oven batches! If any traveler flipping through this folio passes the homestead, the kettle is always on and there’s a berry pie cooling by the sill—and Brent, please remember to mend that red coat before winter.',
    artworkId: 'sheet_hazel_branwen',
  },
  {
    id: 'gb_aldric_sheet',
    author: 'Aldric Branwen',
    role: 'The Branwen Homestead',
    portrait: 'assets/sprites/portrait_branwen_father.png',
    signature: 'Aldric Branwen',
    note: 'Steady boots, a full mug, and a roof that keeps the moorland rain out—that’s a life worth raising a toast to. Still, seeing Brent and Finch chase horizons of their own makes an old traveler’s heart swell with pride.',
    artworkId: 'sheet_aldric_branwen',
  },
  {
    id: 'gb_hazel_feast',
    author: 'Hazel Branwen',
    role: 'Brent & Finch’s Mother',
    portrait: 'assets/sprites/portrait_branwen_mother.png',
    signature: 'Hazel Branwen',
    note: 'Having Brent, Path, and Finch laughing around my table all at once was the finest evening I’ve had in years. Even Path went back for a third helping—though he tried to be polite about it!',
    artworkId: 'cutscene_branwen_feast',
  },
  {
    id: 'gb_aldric_feast',
    author: 'Aldric Branwen',
    role: 'Brent & Finch’s Father',
    portrait: 'assets/sprites/portrait_branwen_father.png',
    signature: 'Aldric Branwen',
    note: 'Here’s to hearthlight, honest company, and a table loud enough to rattle the shutters. You boys earned every warm loaf and every cheer that night.',
    artworkId: 'cutscene_branwen_feast',
  },
  {
    id: 'gb_hazel_departure',
    author: 'Hazel Branwen',
    role: 'Brent & Finch’s Mother',
    portrait: 'assets/sprites/portrait_branwen_mother.png',
    signature: 'Mom (Hazel Branwen)',
    note: 'I tucked extra oatcakes and wool socks into both of your packs before dawn—don’t pretend you didn’t notice, Brent! Path, keep an eye on him on that southern road, and Nick, thank you kindly for lending them your lantern and your horse.',
    artworkId: 'cutscene_branwen_departure',
  },

  // Early Road, Morwen, & Carriage Entries
  {
    id: 'gb_orion_rivals_rework',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew',
    note: 'Whoa, look at this early sketch of our standoff! We looked half a second away from turning the Briarhollow cobbles into a proper brawl—glad we ended up on the same side instead!',
    artworkId: 'concept_rivals_rework',
  },
  {
    id: 'gb_orion_llew_intro',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew',
    note: 'To be fair, Pem told us to “look imposing across the road,” and Hawke was already rehearsing his one-liners ten minutes before Brent and Path even rounded the bend.',
    artworkId: 'cutscene_llew_intro_1',
  },
  {
    id: 'gb_path_morwen_meet',
    author: 'Path Dunning',
    role: 'Steadfast Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Most folks run the other way when a spirit drifts out of the silver fog. But standing beside that lantern on Whispering Ridge, all I felt was how deeply she missed someone.',
    artworkId: 'cutscene_morwen_meet',
  },
  {
    id: 'gb_brent_ridge_echo',
    author: 'Brent Branwen',
    role: 'Novice Hunter',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'I’ll never forget that quiet hum in the mist. Hunter training teaches you how to banish specters—nobody teaches you what to do when a ghost just wants to be remembered.',
    artworkId: 'cutscene_ridge_echo',
  },
  {
    id: 'gb_sullivan_manor_portrait',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I could not bear to look at that frame for years, fearing the paint would fade before I ever found my way back to them. Seeing it preserved in this folio feels like a small mercy.',
    artworkId: 'cutscene_manor_portrait',
  },
  {
    id: 'gb_sullivan_morwen_courting',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'The roses on the terrace always bloomed late in autumn, and Morwen insisted on staying out until the first frost just to count the stars over the ridge. I would walk a thousand foggy miles to hear her laugh under that sky again.',
    artworkId: 'concept_sullivan_morwen_courting',
  },
  {
    id: 'gb_brent_mercy_carriage',
    author: 'Brent Branwen',
    role: 'Novice Hunter',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Okay, I’m not saying I was intimidated by the Llew carriage, but the seat cushions were nicer than my actual bed at home! Path had to whisper for me to stop bouncing to test the springs.',
    artworkId: 'cutscene_mercy_carriage',
  },

  // House Llew, Lady Elenora Llew, & Workbench Entries
  {
    id: 'gb_lady_llew_sheet',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'A tolerable likeness—and I am pleased the artist took proper care with the filigree on my flintlocks. Polite correspondence has its place, of course, but a matched pair of dueling pistols settles an argument in half the time.',
    artworkId: 'sheet_lady_llew',
  },
  {
    id: 'gb_lady_llew_brothers_training',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'Three sons, four blades, and not a single intact boxwood hedge left in the courtyard by noon. Pemberton insisted his posture was immaculate even while Orion’s axe clipped the fountain—and Hawke, naturally, waited until both brothers were winded before stepping in.',
    artworkId: 'concept_llew_brothers_training',
  },
  {
    id: 'gb_pemberton_brothers_training',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew, Esq.',
    note: 'Mother exaggerates. Only two hedges suffered collateral pruning, and my footwork remained beyond reproach throughout.',
    artworkId: 'concept_llew_brothers_training',
  },
  {
    id: 'gb_finch_workbench_cutscene',
    author: 'Finch Branwen',
    role: 'Clockwork Inventor',
    portrait: 'assets/sprites/portrait_finch_branwen.png',
    signature: 'Finch Branwen',
    note: 'Best lab assistant I’ve ever recruited—once you get past the dramatic sighing! Halston actually has steady hands for brass wiring when he isn’t pretending he’s too cool to hold a spanner.',
    artworkId: 'cutscene_finch_hawke_workbench',
  },
  {
    id: 'gb_lady_llew_crimson_sheet',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'Pemberton always did have a flair for the dramatic—even when channeling ancient crimson stormlight. Still, I cannot fault his tailor, nor the fierce loyalty behind that gaze.',
    artworkId: 'concept_pemberton_crimson_sheet',
  },
  {
    id: 'gb_hawke_crimson_variant',
    author: 'Hawke Llew',
    role: 'Youngest of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke Llew',
    note: 'Wait—glowing scarlet ribbons AND an extended rapier pose? Great, now Pem is going to be completely insufferable at dinner for the next decade.',
    artworkId: 'concept_pemberton_crimson_variant',
  },

  // Nick, Barley, & Graham Greaves Entries
  {
    id: 'gb_nick_revealed_sheet',
    author: 'Nick',
    role: 'One of the Four',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick',
    note: 'A weathered coat, a patched scarf, and an old scythe that has seen too many winters. Still—the flame inside the lantern never went out, did it?',
    artworkId: 'sheet_nick_revealed',
  },
  {
    id: 'gb_nick_barley_campfire',
    author: 'Nick',
    role: 'One of the Four',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick & Barley',
    note: 'Years on the lonely roads teach you to value a quiet fire and a companion who never asks for explanations. Barley’s kept me company through darker nights than most folks care to imagine.',
    artworkId: 'concept_nick_barley_campfire',
  },
  {
    id: 'gb_barley_campfire',
    author: 'Barley',
    role: 'Faithful Steed',
    portrait: 'assets/sprites/portrait_barley_horse.png',
    signature: 'Barley (a warm nuzzle & one smudged hoofprint)',
    note: '*Soft, contented whinny beside the crackling firelight—translated by Nick as: “That tin mug smells like apples, and I expect my share before dawn.”*',
    artworkId: 'concept_nick_barley_campfire',
  },
  {
    id: 'gb_graham_sheet',
    author: 'Graham Greaves',
    role: 'Memory Weaver',
    portrait: 'assets/sprites/portrait_gray.jpg',
    signature: 'G. Greaves',
    note: 'Portraits are merely memories pinned to parchment—neat, curated, and forever omitting what the sitter chose to forget. Still, I concede the artist has a discerning eye.',
    artworkId: 'sheet_graham_greaves',
  },
  {
    id: 'gb_graham_nick_meet',
    author: 'Graham Greaves',
    role: 'Memory Weaver',
    portrait: 'assets/sprites/portrait_gray.jpg',
    signature: 'Gray',
    note: 'Old acquaintances rarely meet in warm rooms anymore. You always did insist on carrying that lantern straight into the shadows, Nick.',
    artworkId: 'cutscene_nick_gray_meet',
  },

  // Stronghold, Medallion, Embrace, & Hearthguard Armory Entries
  {
    id: 'gb_pemberton_medallion_1',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'When I first stared at that unfamiliar mark engraved on the medallion in the dim corridor, I hadn’t the faintest idea what it meant—certainly nothing of House Llew. Only later did I learn it was a symbol of the Gifting, and that its quiet weight had been waiting for me all along.',
    artworkId: 'cutscene_pemberton_medallion_1',
  },
  {
    id: 'gb_orion_medallion_2',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew',
    note: 'That’s my big brother right there—stubborn as iron and twice as tough when it counts. Whatever shadow hangs over House Llew, he never has to carry it by himself.',
    artworkId: 'cutscene_pemberton_medallion_2',
  },
  {
    id: 'gb_lady_llew_embrace',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Elenora Llew',
    note: 'I have spent a lifetime teaching my sons to stand tall and show no tremor before the world. Even so… a mother is permitted one unguarded moment when her eldest finally comes home.',
    artworkId: 'cutscene_pemberton_lady_llew_embrace',
  },
  {
    id: 'gb_sullivan_hearthguard_1',
    author: 'Sullivan Stellmere',
    role: 'Wandering Mystic',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'To revive the Hearthguard alongside Pemberton—after everything that once stood between us—means more than words can carry. I will honor the trust we placed in one another with every ounce of light I possess.',
    artworkId: 'cutscene_hearthguard_1',
  },
  {
    id: 'gb_pemberton_hearthguard_2',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'No more half-measures, no more old rivalries. The Hearthguard endures because of the people willing to stand beside one another when the dark closes in.',
    artworkId: 'cutscene_hearthguard_2',
  },
  {
    id: 'gb_lady_llew_armory_pistols',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'The look on Pemberton’s face when I checked those hammers was worth every quiet year I kept them oiled. Honestly, did my sons truly believe their mother ran House Llew on stern looks and tea etiquette alone?',
    artworkId: 'cutscene_lady_llew_armory_pistols',
  },
  {
    id: 'gb_lady_llew_hearthguard_reborn',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'Steel, starlight, and black powder—now that is a proper family portrait. Pemberton’s form is finally worthy of the Llew name, and Sullivan has proved himself a finer gentleman than half the peers in Teyrnas.',
    artworkId: 'concept_hearthguard_reborn',
  },
  {
    id: 'gb_pemberton_hearthguard_reborn',
    author: 'Pemberton Llew',
    role: 'Eldest of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'I still have not fully recovered from seeing Mother outdraw me in an armory. Nevertheless, I would not trade standing at her and Sullivan’s side for any title in the realm.',
    artworkId: 'concept_hearthguard_reborn',
  },
  {
    id: 'gb_brent_central_reunion_1',
    author: 'Brent Branwen',
    role: 'Swordsman & Companion',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'When those doors started shaking, we all drew steel expecting another First Vigil echo. Seeing Sullivan and the Llews walk through instead nearly knocked me flat.',
    artworkId: 'cutscene_central_reunion_1',
  },
  {
    id: 'gb_sullivan_central_reunion_2',
    author: 'Sullivan Stellmere',
    role: 'Veiled Remnant',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'I expected to find a locked passage—not Brent and Path waiting in the dark after fighting their way through the whole southern wing. I will never stop being grateful for friends like them.',
    artworkId: 'cutscene_central_reunion_2',
  },
  {
    id: 'gb_orion_central_reunion_3',
    author: 'Orion Llew',
    role: 'Middle Brother of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew',
    note: 'I don’t care how dignified Pem tries to act—I wasn’t letting go for at least ten seconds. Even Mother didn’t tell me to behave!',
    artworkId: 'cutscene_central_reunion_3',
  },
  {
    id: 'gb_lady_llew_central_reunion_3',
    author: 'Lady Elenora Llew',
    role: 'Matriarch of House Llew',
    portrait: 'assets/sprites/portrait_lady_llew.png',
    signature: 'Lady Elenora Llew',
    note: 'A rare lapse in House Llew composure, I admit. Still… having all three of my sons standing safely before me was worth every bruised rib.',
    artworkId: 'cutscene_central_reunion_3',
  },

  // The First Vigil — Youth Group Portrait (Unlocks after defeating all four First Vigil bosses)
  {
    id: 'gb_vigil_hadrian',
    author: 'Ser Hadrian',
    role: 'Shield of the First Vigil',
    portrait: 'assets/portraits/portrait_ser_hadrian.jpg',
    signature: 'Ser Hadrian',
    note: 'Look at the four of us—not a single dent in the shield yet, and every road ahead still bright with promise. Whatever the years cost us, I am glad the world remembers how we stood together.',
    artworkId: 'concept_first_vigil_youth',
  },
  {
    id: 'gb_vigil_linnet',
    author: 'Sister Linnet',
    role: 'Lantern of the First Vigil',
    portrait: 'assets/portraits/portrait_sister_linnet.jpg',
    signature: 'Sister Linnet',
    note: 'I remember that morning—Nick couldn’t stop fidgeting while we posed, Gray pretended he had more urgent texts to read, and Hadrian laughed so hard his cloak slipped. May our lantern still guide those who walk after us.',
    artworkId: 'concept_first_vigil_youth',
  },
  {
    id: 'gb_vigil_younger_gray',
    author: 'Graham Greaves',
    role: 'Weaver of the First Vigil',
    portrait: 'assets/portraits/portrait_younger_gray.jpg',
    signature: 'Graham Greaves',
    note: 'Before the weight of memory turned heavy, there was a time when four stubborn idealists truly believed they could hold back the dark forever. Even I would not erase this page.',
    artworkId: 'concept_first_vigil_youth',
  },
  {
    id: 'gb_vigil_younger_nick',
    author: 'Niklas Fenn',
    role: 'Scythe of the First Vigil',
    portrait: 'assets/portraits/portrait_younger_nick.jpg',
    signature: 'Nick (Back When My Knees Didn’t Creak)',
    note: 'Ha! Would you look at that hair—not a gray streak in sight, and not a scratch on my face! Best crew a wanderer could ever ask for. Keep walking the road for us, kids.',
    artworkId: 'concept_first_vigil_youth',
  },
  {
    id: 'gb_young_nick_gray_battle_gray',
    author: 'Graham Greaves',
    role: 'Weaver of the First Vigil',
    portrait: 'assets/portraits/portrait_younger_gray.jpg',
    signature: 'Graham Greaves',
    note: 'Nick insisted on charging straight through the front gate while I was still calculating the ward harmonics—yet somehow, standing back-to-back with his amber scythe at my flank, not a single foe broke through.',
    artworkId: 'concept_young_nick_gray_battle',
  },
  {
    id: 'gb_young_nick_gray_battle_nick',
    author: 'Niklas Fenn',
    role: 'Scythe of the First Vigil',
    portrait: 'assets/portraits/portrait_younger_nick.jpg',
    signature: 'Niklas Fenn',
    note: 'You always did overthink the opening move, Gray! I kept the front line clear, you dropped starlight right on cue—best partner a reckless scythe-bearer could ever ask for.',
    artworkId: 'concept_young_nick_gray_battle',
  },

  // Post-Game Bonus: Artist Notes by Aywren (Unlocks after completing all main quests)
  {
    id: 'gb_aywren_brent_path',
    author: 'Aywren',
    role: 'Creator & Artist • Artist’s Note',
    portrait: 'assets/concept-art/portrait_aywren_quill.jpg',
    signature: 'Aywren',
    note: 'Fun bit from the earliest sketchbook pages: Brent picked up the nickname “Cutlass” back in his restless youth even though he fights with a silver rapier—and he’d probably trip right into trouble twice as fast if Path weren’t standing a head taller beside him, quietly keeping him grounded.',
    artworkId: 'secret_sketch_brent_path',
  },
  {
    id: 'gb_aywren_llew_brothers',
    author: 'Aywren',
    role: 'Creator & Artist • Artist’s Note',
    portrait: 'assets/concept-art/portrait_aywren_quill.jpg',
    signature: 'Aywren',
    note: 'House Llew started as a classic rival trio, then stole half the heart of the story! Hawke’s stuffy given name is actually Halston—which he’d gladly bury under his greatsword—while Pemberton’s crimson transformation was sketched to show the weight of expectations cracking open into fierce loyalty to his family.',
    artworkId: 'secret_sketch_llew_brothers',
  },
  {
    id: 'gb_aywren_sullivan_veiled',
    author: 'Aywren',
    role: 'Creator & Artist • Artist’s Note',
    portrait: 'assets/concept-art/portrait_aywren_quill.jpg',
    signature: 'Aywren',
    note: 'For Sullivan’s Veiled Remnant lore, I wanted his awakened form to feel ancient, solemn, and protective rather than monstrous—swirling silver-indigo starlight that mirrors his choice to show mercy at the Standing Stones. Thank you for walking every foggy mile of Teyrnas with this cast!',
    artworkId: 'secret_sketch_sullivan_veiled',
  },
  {
    id: 'gb_nick_eclipsed_vigil',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Niklas Fenn',
    note: 'Seeing Hadrian, Linnet, and Gray like that… even knowing it was woven from my own guilt, it still turned my knees to water. I never stopped carrying them.',
    artworkId: 'eclipsed_first_vigil',
  },
  {
    id: 'gb_sullivan_starlight_concept',
    author: 'Sullivan Stellmere',
    role: 'Starlight Ascended',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Every constellation in that cloak belongs to a promise kept—and a debt of mercy finally paid in full.',
    artworkId: 'concept_starlight_sullivan',
  },
  {
    id: 'gb_path_starlight_concept',
    author: 'Path Dunning',
    role: 'Scholar & Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'I have read a hundred treatises on astral resonance, and not one of them prepared me for seeing the air itself sing like glass around Sullivan.',
    artworkId: 'concept_starlight_sullivan',
  },
  {
    id: 'gb_nick_gray_showdown',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick',
    note: 'Fifty years of unfinished words between two stubborn old fools—and of course it took a scythe and a staff to get us talking.',
    artworkId: 'cutscene-nick_gray_showdown',
  },
  {
    id: 'gb_gray_nick_showdown',
    author: 'Graham Greaves',
    role: 'Weaver of the First Vigil',
    portrait: 'assets/sprites/portrait_edmund_ashworth.png',
    signature: 'Graham Greaves',
    note: 'He still swung like a man trying to outrun yesterday. Even then, I knew that flame would not go out easily.',
    artworkId: 'cutscene-nick_gray_showdown',
  },
  {
    id: 'gb_gray_transforms',
    author: 'Graham Greaves',
    role: 'Ascendant Archmage',
    portrait: 'assets/sprites/portrait_transformed_gray.png',
    signature: 'Graham Greaves',
    note: 'For five hundred years I held the Vigil’s sorrow behind careful locks. When the veil finally tore open, I needed to know if anyone left in this world could endure the truth.',
    artworkId: 'cutscene_gray_transforms',
  },
  {
    id: 'gb_brent_gray_transforms',
    author: 'Brent Branwen',
    role: 'Vigil Vanguard',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'I’m not going to pretend my knees didn’t shake when the whole sky turned violet—but looking left and right and seeing all five of them standing beside me? Wouldn’t have missed it for the world.',
    artworkId: 'cutscene_gray_transforms',
  },
  {
    id: 'gb_sullivan_astral_cutscene',
    author: 'Sullivan Stellmere',
    role: 'Astral Remnant',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'For the first time in centuries, the light inside me did not burn like a borrowed spark—it answered like a name I had forgotten how to speak.',
    artworkId: 'custcene_sullivan_starlight',
  },
  {
    id: 'gb_morwen_astral_cutscene',
    author: 'Morwen',
    role: 'Memory of the Cloister',
    portrait: 'assets/sprites/portrait_morwen.png',
    signature: 'Morwen',
    note: 'The veil was never meant to be a cage for the dead. When he rose in starlight, the chamber finally remembered how to breathe.',
    artworkId: 'custcene_sullivan_starlight',
  },
  {
    id: 'gb_gray_transformed_sheet',
    author: 'Graham Greaves',
    role: 'Ascendant Archmage',
    portrait: 'assets/sprites/portrait_transformed_gray.png',
    signature: 'Graham Greaves',
    note: 'Look closely at what five hundred years of holding the sky together looks like. I did not become this out of cruelty—I became this because no one else was left to carry it.',
    artworkId: 'sheet_gray_transformed',
  },
  {
    id: 'gb_older_gray_sheet',
    author: 'Gray',
    role: 'Wandering Wayfarer',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Gray',
    note: 'No staves, no star-runes, and no centuries-old burdens on my back—just a sturdy pair of boots and Nick arguing with me over which way is north. Turns out the world is plenty magical without casting a single spell.',
    artworkId: 'sheet_older_gray',
  },
  {
    id: 'gb_hadrin_eclipsed_vigil',
    author: 'Ser Hadrian',
    role: 'Echo of the First Vigil',
    portrait: 'assets/sprites/portrait_eclipsed_ser_hadrin.png',
    signature: 'Ser Hadrian',
    note: 'Even in eclipse, the Vigil remembers its oaths. We rose not to break the young—only to be certain their blades were true.',
    artworkId: 'eclipsed_first_vigil',
  },
  {
    id: 'gb_brent_eclipsed_sheet',
    author: 'Brent Branwen',
    role: 'Vigil Vanguard',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Weirdest mirror I ever stared into. Still—if that’s the worst version of me Graham could conjure, I’ll take my odds with Path and the lads any day.',
    artworkId: 'sheet_eclipsed_brent',
  },
  {
    id: 'gb_path_eclipsed_sheet',
    author: 'Path Dunning',
    role: 'Scholar & Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Grief can wear the exact same cloak as devotion if you let it. Seeing that reflection reminded me why we keep the lantern lit for the living.',
    artworkId: 'sheet_eclipsed_path',
  },
  {
    id: 'gb_sullivan_eclipsed_sheet',
    author: 'Sullivan Stellmere',
    role: 'Astral Remnant',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'That shadow is what I feared I would remain forever. Facing it beside friends meant I finally knew I had outlived it.',
    artworkId: 'sheet_eclipsed_sullivan',
  },
  {
    id: 'gb_pemberton_eclipsed_sheet',
    author: 'Pemberton Llew',
    role: 'Heir of House Llew',
    portrait: 'assets/sprites/portrait_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'All posture and bitterness, with none of the people worth fighting for. A useful reminder of what House Llew must never become.',
    artworkId: 'sheet_eclipsed_pemberton',
  },
  {
    id: 'gb_orion_eclipsed_sheet',
    author: 'Orion Llew',
    role: 'Shield of House Llew',
    portrait: 'assets/sprites/portrait_orion.png',
    signature: 'Orion Llew',
    note: 'Big, loud, and swinging like he’s trying to carry the whole world alone—yeah, alright, maybe I deserved that wake-up call.',
    artworkId: 'sheet_eclipsed_orion',
  },
  {
    id: 'gb_hawke_eclipsed_sheet',
    author: 'Hawke Llew',
    role: 'Blade of House Llew',
    portrait: 'assets/sprites/portrait_hawke.png',
    signature: 'Hawke Llew',
    note: 'Not bad-looking for a haunted ghost, I’ll admit—though my real swing is still faster.',
    artworkId: 'sheet_eclipsed_hawke',
  },
  {
    id: 'gb_morwen_skyplatform_intervention',
    author: 'Morwen',
    role: 'Memory of the Cloister',
    portrait: 'assets/sprites/portrait_morwen.png',
    signature: 'Morwen',
    note: 'For the first time since the Hollowing, my voice did not tremble or fade. All I wanted was for two men I loved to finally hear the truth.',
    artworkId: 'cutscene_skyplatform_morwen_intervention',
  },
  {
    id: 'gb_gray_skyplatform_intervention',
    author: 'Graham Greaves',
    role: 'Ascendant Archmage',
    portrait: 'assets/sprites/portrait_transformed_gray.png',
    signature: 'Graham Greaves',
    note: 'Five hundred years of armor fell away the instant she stepped between us. Against steel I could stand—against my daughter’s voice, I had nothing left.',
    artworkId: 'cutscene_skyplatform_morwen_intervention',
  },
  {
    id: 'gb_sullivan_skyplatform_intervention',
    author: 'Sullivan Stellmere',
    role: 'Astral Remnant',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'When she stood there whole beneath that fractured sky, every blade in the world could not have moved my hand.',
    artworkId: 'cutscene_skyplatform_morwen_intervention',
  },
  {
    id: 'gb_brent_magic_1',
    author: 'Brent Branwen',
    role: 'Vigil Vanguard',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'WAIT A MINUTE—all this time I thought I was just drawing Hunter chalk-tricks?! You’re telling me I’ve actually been casting MAGIC?! Path, why didn’t you say something sooner?!',
    artworkId: 'cutscene_brents_magic',
  },
  {
    id: 'gb_path_magic_1',
    author: 'Path Dunning',
    role: 'Scholar & Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Truthfully, I always suspected there was more than simple discipline behind his wards. Seeing his whole face light up like a kid at Midsummer made every hard mile worth it.',
    artworkId: 'cutscene_brents_magic_2',
  },
  {
    id: 'gb_nick_magic_2',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick',
    note: 'Hah! Took the lad long enough to notice. Give a Branwen a spark of real magic and suddenly the sky doesn’t seem quite so tall.',
    artworkId: 'cutscene_brents_magic_2',
  },
  {
    id: 'gb_path_arcane_sealing',
    author: 'Path Dunning',
    role: 'Scholar & Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'I have never felt so much raw power converge in one room—hearth-magic, First Vigil arcana, and Brent’s golden wards weaving together into a single prayer.',
    artworkId: 'cutscene_arcane_sealing',
  },
  {
    id: 'gb_brent_arcane_sealing',
    author: 'Brent Branwen',
    role: 'Vigil Vanguard',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Never thought I’d be standing beside legends channeling actual magic to stitch the sky back together... but with Path and the rest of you at my back, I wasn’t even scared.',
    artworkId: 'cutscene_arcane_sealing',
  },
  {
    id: 'gb_sullivan_arcane_sealing',
    author: 'Sullivan Stellmere',
    role: 'Astral Remnant',
    portrait: 'assets/sprites/portrait_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'If the First Vigil could have seen us—old rivals, apprentices, and newfound mages alike—holding that breach as one, they would have wept with pride.',
    artworkId: 'cutscene_arcane_sealing',
  },
  {
    id: 'gb_gray_unravels_1',
    author: 'Graham Greaves',
    role: 'Ascendant Archmage',
    portrait: 'assets/sprites/portrait_transformed_gray.png',
    signature: 'Graham Greaves',
    note: 'When the Veil turned inward on me, I thought at last the debt had come due. Every thread I had ever woven tore loose at once—and I had nothing left to hold it back.',
    artworkId: 'cutscene_gray_unravels',
  },
  {
    id: 'gb_nick_gray_unravels_2',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed.png',
    signature: 'Nick',
    note: 'Stubborn old fool thought he could just fade out and leave me with the bill. Not on my watch—even if I had to dive straight into the storm to drag him out.',
    artworkId: 'cutscene_gray_unravels_2',
  },
  {
    id: 'gb_sullivan_gray_unravels_3',
    author: 'Sullivan Stellmere',
    role: 'Astral Remnant',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Two old friends drowning in the same tide—I had spent too many centuries watching from the dark to let either of them slip away when I could finally reach them.',
    artworkId: 'cutscene_gray_unravels_3',
  },
  {
    id: 'gb_finch_hawke_rose',
    author: 'Finch Branwen',
    role: 'Clockwork Tinkerer',
    portrait: 'assets/sprites/portrait_finch_branwen.png',
    signature: 'Finch Branwen',
    note: 'Every single brass petal hinges on a hand-filed escapement! Halston swore he was no good at tinkering, and then went and built the sweetest little mechanism I have ever seen—right before turning redder than Brent’s coat.',
    artworkId: 'cutscene_hawke_finch_rose',
  },
  {
    id: 'gb_brent_warden_promotion',
    author: 'Brent Branwen',
    role: 'Road Warden',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Started out chasing bounties just to keep the hearth lit—never pictured Marshal Dunstan pinning a white feather to my coat, or Path beside me wearing one on his staff. Feels like the real road is only just beginning.',
    artworkId: 'cutscene_warden_promotion',
  },
  {
    id: 'gb_pemberton_rejects_lady_vane',
    author: 'Pemberton Llew',
    role: 'Leader of the Hearthguard',
    portrait: 'assets/sprites/portrait_pemberton_casual.png',
    signature: 'Pemberton Llew',
    note: 'An arranged match built on ledger-books and hollow vanity was never going to survive what House Llew has walked through. She took it rather poorly—though I admit, the relief afterward was worth every decibel.',
    artworkId: 'cutscene_pemberton_rejects_lady_vane',
  },
  {
    id: 'gb_orion_rejects_lady_vane',
    author: 'Orion Llew',
    role: 'Second Son of House Llew',
    portrait: 'assets/sprites/portrait_orion_casual.png',
    signature: 'Orion Llew',
    note: 'I have watched Pem fence duelists, face down ancient archmages, and stare down our own mother—and yet nothing has ever made me bite my knuckles harder than watching him politely tell Lady Vane "no thank you" before noon.',
    artworkId: 'cutscene_pemberton_rejects_lady_vane',
  },
  {
    id: 'gb_hawke_hearthguard_brothers',
    author: 'Hawke Llew',
    role: 'Hearthguard Scout',
    portrait: 'assets/sprites/portrait_hearthguard_hawke.png',
    signature: 'Hawke Llew',
    note: 'Never thought I’d see the three of us standing in front of the manor wearing the same crest—no more secret errands, no more holding back. Even Pem couldn’t hide his grin once the cloak clasps clicked.',
    artworkId: 'cutscene_hearthguard_brothers_estate',
  },
  {
    id: 'gb_morwen_happy_ending_manor',
    author: 'Morwen',
    role: 'Daughter of the First Vigil',
    portrait: 'assets/sprites/portrait_morwen_living.png',
    signature: 'Morwen',
    note: 'To hear laughter across this lawn again instead of cold wind—sometimes I still catch my breath looking up at those warm windows. Sullivan waited far too long to have his home back.',
    artworkId: 'cutscene_happy_ending_manor',
  },
  {
    id: 'gb_path_brent_children',
    author: 'Path Dunning',
    role: 'Hearth-Warden',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'For years, magic was something people whispered about behind closed shutters. Watching those children reach right out to touch the light without a shred of fear... that meant more to me than any title.',
    artworkId: 'cutscene_brent_path_children',
  },
  {
    id: 'gb_pemberton_children_closeup',
    author: 'Pemberton Llew',
    role: 'Leader of the Hearthguard',
    portrait: 'assets/sprites/portrait_hearthguard_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'I have faced duels, brigands, and Veil-born horrors without flinching—yet four small Stellmeres tugging my cloak nearly brought the entire Hearthguard to its knees. Orion was zero help, as usual.',
    artworkId: 'cutscene_pemberton_children_closeup',
  },
  {
    id: 'gb_sullivan_houses_united',
    author: 'Sullivan Stellmere',
    role: 'Lord of House Stellmere',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'No single banner could have mended Teyrnas alone. A nobleman’s steel, a Warden’s courage, and a healer’s grace—standing together under open skies, the future finally feels bright.',
    artworkId: 'cutscene_ending_houses_united',
  },
  {
    id: 'gb_sullivan_village_welcome',
    author: 'Sullivan Stellmere',
    role: 'High House Protector',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'For centuries, my name was spoken only as a ghost story or a warning. Standing in the square with Morwen beside me and the town looking up without fear... I intend to spend every remaining year proving worthy of their trust.',
    artworkId: 'cutscene_village_welcome',
  },
  {
    id: 'gb_brent_village_welcome',
    author: 'Brent Branwen',
    role: 'Crest-Warden',
    portrait: 'assets/sprites/portrait_brent.png',
    signature: 'Brent Branwen',
    note: 'Seeing Sullivan step out to greet everyone in broad daylight—with Path, Morwen, and all three Llews backing him up—still gives me chills. Not bad for a guy we used to chase through the mist!',
    artworkId: 'cutscene_village_welcome',
  },
  {
    id: 'gb_nick_old_friends',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'Thought I’d have to drag him out of the Starwell by his boots. Turns out all he needed was a nudge from Sullivan and a decent cup of tea.',
    artworkId: 'cutscene_old_friends',
  },
  {
    id: 'gb_morwen_old_friends',
    author: 'Morwen Stellmere',
    role: 'Lady of Stellmere',
    portrait: 'assets/sprites/portrait_morwen_living.png',
    signature: 'Morwen',
    note: 'Papa—whenever the road grows cold, remember you always have a warm hearth and a seat at our table waiting for you here. Take care of yourself out there, and come home safely.',
    artworkId: 'cutscene_old_friends',
  },
  {
    id: 'gb_gray_lost_again',
    author: 'Graham Greaves',
    role: 'Penitent Traveler',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Graham Greaves',
    note: '“I know a shortcut,” he said. Three hours later we were back at the exact same milestone. Barley knew the way better than Nick did.',
    artworkId: 'cutscene_ending_01_lost_again',
  },
  {
    id: 'gb_nick_stories_fire',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'He still won’t admit he burnt the first batch of bannocks in eighty-two, but give him another week by the fire and I’ll get a confession out of him.',
    artworkId: 'cutscene_ending_03_stories_by_fire',
  },
  {
    id: 'gb_sullivan_remembering',
    author: 'Sullivan Stellmere',
    role: 'High House Protector',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Nick’s letters arrive every month or so from the northern passes. Knowing Graham isn’t walking those roads alone makes it much easier to sleep at night.',
    artworkId: 'cutscene_ending_06_remembering_old_friends',
  },
  {
    id: 'gb_path_apples',
    author: 'Path Dunning',
    role: 'Warden Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Brent and I sent a crate of Briarhollow apples ahead with a Hearthguard courier. Glad to see Barley claimed the biggest one!',
    artworkId: 'cutscene_ending_08_sharing_apples',
  },
  {
    id: 'gb_gray_haircut',
    author: 'Graham Greaves',
    role: 'Penitent Traveler',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Graham Greaves',
    note: 'Never again let Niklas Fenn near your head with saddle-shears. I looked like a startled hedgehog for a fortnight.',
    artworkId: 'cutscene_ending_13_haircut',
  },
  {
    id: 'gb_hawke_badger',
    author: 'Hawke Llew',
    role: 'Hearthguard Outrider',
    portrait: 'assets/sprites/portrait_hearthguard_hawke.png',
    signature: 'Hawke Llew',
    note: 'Wait—did a BADGER really rob their camp?! Orion, we’re riding north next month just to hear Gray tell that story in person!',
    artworkId: 'cutscene_ending_14_badger_camp',
  },
  {
    id: 'gb_brent_fishing',
    author: 'Brent Branwen',
    role: 'Crest-Warden',
    portrait: 'assets/sprites/portrait_brent_feathered.png',
    signature: 'Brent Branwen',
    note: 'Five gold says Nick caught a boot and tried to pass it off as a river trout.',
    artworkId: 'cutscene_ending_16_fishing_stream',
  },
  {
    id: 'gb_orion_wolf_pack',
    author: 'Orion Llew',
    role: 'Hearthguard Vanguard',
    portrait: 'assets/sprites/portrait_hearthguard_orion.png',
    signature: 'Orion Llew',
    note: 'Checked in on their trail report at the border post—sounds like those timber wolves learned real quick not to mess with two old legends.',
    artworkId: 'cutscene_ending_21_wolf_pack',
  },
  {
    id: 'gb_pemberton_stew',
    author: 'Pemberton Llew',
    role: 'Lord of House Llew',
    portrait: 'assets/sprites/portrait_hearthguard_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'Every Hearthguard dispatch confirms they are keeping to their word and keeping watch over the outer marches. Well done, both of you.',
    artworkId: 'cutscene_ending_23_campfire_stew',
  },
  {
    id: 'gb_nick_distant_town',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'One town at a time, one rumor at a time. Wherever Hadrian and Linnet are hiding, we’re getting closer.',
    artworkId: 'cutscene_ending_24_distant_town',
  },
  {
    id: 'gb_gray_storm_shelter',
    author: 'Graham Greaves',
    role: 'Penitent Traveler',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Graham Greaves',
    note: 'Highland rain has not softened a bit over the years. At least Nick remembered to pack dry tinder this time.',
    artworkId: 'cutscene_ending_02_shelter_from_storm',
  },
  {
    id: 'gb_nick_helping_hand',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'For a man who spent months complaining his knees were rusting in the Starwell, he still has a grip like iron when the rocks get slick.',
    artworkId: 'cutscene_ending_04_helping_hand',
  },
  {
    id: 'gb_morwen_wash_day',
    author: 'Morwen Stellmere',
    role: 'Lady of Stellmere',
    portrait: 'assets/sprites/portrait_morwen_living.png',
    signature: 'Morwen',
    note: 'Glad to see you two are actually washing your cloaks on the road, Papa! Julian insists I tell you not to shrink your sleeves in cold creek water.',
    artworkId: 'cutscene_ending_05_wash_day',
  },
  {
    id: 'gb_barley_morning_stretch',
    author: 'Barley the Cart Horse',
    role: 'Faithful Cob',
    portrait: 'assets/sprites/portrait_barley_horse.png',
    signature: 'Barley (signed by Nick)',
    note: 'Woke them both at dawn with a nudge to the shoulder. Somebody has to keep this expedition on schedule.',
    artworkId: 'cutscene_ending_07_morning_stretch',
  },
  {
    id: 'gb_brent_thorny_trail',
    author: 'Brent Branwen',
    role: 'Crest-Warden',
    portrait: 'assets/sprites/portrait_brent_feathered.png',
    signature: 'Brent Branwen',
    note: 'Briars that thick? Should’ve borrowed my old Warden coat—though knowing Nick, he’d just joke about the extra ventilation.',
    artworkId: 'cutscene_ending_09_thorny_trail',
  },
  {
    id: 'gb_nick_campfire_song',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'Caught him tapping his boot on the third verse. He’ll deny it till his dying day, of course.',
    artworkId: 'cutscene_ending_10_campfire_song',
  },
  {
    id: 'gb_orion_tavern_toast',
    author: 'Orion Llew',
    role: 'Hearthguard Vanguard',
    portrait: 'assets/sprites/portrait_hearthguard_orion.png',
    signature: 'Orion Llew',
    note: 'Next time you two hit a borderland tavern, put a round on House Llew’s tab—you earned it!',
    artworkId: 'cutscene_ending_11_tavern_toast',
  },
  {
    id: 'gb_gray_reading_map',
    author: 'Graham Greaves',
    role: 'Penitent Traveler',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Graham Greaves',
    note: 'Every old road between here and the northern marches looks smaller by lantern light, yet somehow clearer than it did forty years ago.',
    artworkId: 'cutscene_ending_12_reading_the_map',
  },
  {
    id: 'gb_path_soup_shelter',
    author: 'Path Dunning',
    role: 'Warden Healer',
    portrait: 'assets/sprites/portrait_path.png',
    signature: 'Path Dunning',
    note: 'Hope the dried sage and feverfew pouches held up in the damp! Nothing beats hot broth when mist settles in the pines.',
    artworkId: 'cutscene_ending_15_soup_shelter',
  },
  {
    id: 'gb_hawke_village_directions',
    author: 'Hawke Llew',
    role: 'Hearthguard Outrider',
    portrait: 'assets/sprites/portrait_hearthguard_hawke.png',
    signature: 'Hawke Llew',
    note: 'Look at Nick charming the locals while Gray stands there looking stern—some things never change!',
    artworkId: 'cutscene_ending_17_village_directions',
  },
  {
    id: 'gb_pemberton_rope_bridge',
    author: 'Pemberton Llew',
    role: 'Lord of House Llew',
    portrait: 'assets/sprites/portrait_hearthguard_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'Note to the Hearthguard quartermaster: dispatch engineers to reinforce that gorge span before autumn. Glad both travelers crossed safely.',
    artworkId: 'cutscene_ending_18_rope_bridge',
  },
  {
    id: 'gb_gray_market_bargain',
    author: 'Graham Greaves',
    role: 'Penitent Traveler',
    portrait: 'assets/sprites/portrait_older_gray.png',
    signature: 'Graham Greaves',
    note: 'The peddler started at twelve silver; Nick talked him down to four and a complimentary turnip. Some skills never dull.',
    artworkId: 'cutscene_ending_19_market_bargain',
  },
  {
    id: 'gb_nick_tree_nap',
    author: 'Nick',
    role: 'Fortune Keeper',
    portrait: 'assets/sprites/portrait_nick_revealed_normal_eyes.png',
    signature: 'Nick',
    note: 'First afternoon all month nobody was chasing us or shooting at us. Even Gray admitted the oak shade beat stone flagstones.',
    artworkId: 'cutscene_ending_20_tree_nap',
  },
  {
    id: 'gb_sullivan_ruined_hearth',
    author: 'Sullivan Stellmere',
    role: 'High House Protector',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Those border watchtowers will not stay in ruins forever. When you return, Graham, we’ll see them rebuilt—together.',
    artworkId: 'cutscene_ending_22_ruined_hearth',
  },
  {
    id: 'gb_pemberton_hearthguard',
    author: 'Pemberton Llew',
    role: 'Royal Hearthguard',
    portrait: 'assets/sprites/portrait_hearthguard_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'The cloak is heavier than our old dueling coats, and the King expects results before breakfast—but standing beside my brothers in it, I wouldn’t trade the weight for anything.',
    artworkId: 'sheet_pemberton_hearthguard',
  },
  {
    id: 'gb_pemberton_hearthguard_transformed',
    author: 'Pemberton Llew',
    role: 'Hearthguard Vanguard',
    portrait: 'assets/sprites/portrait_hearthguard_pemberton.png',
    signature: 'Pemberton Llew',
    note: 'I used to fear what that crimson spark meant. Now I know it isn’t about standing above anyone—it’s about never letting the people behind me fall.',
    artworkId: 'sheet_pemberton_hearthguard_transformed',
  },
  {
    id: 'gb_orion_hearthguard',
    author: 'Orion Llew',
    role: 'Royal Hearthguard',
    portrait: 'assets/sprites/portrait_hearthguard_orion.png',
    signature: 'Orion Llew',
    note: 'Say what you want about fancy royal armor—the pauldrons fit solid, the axe still swings clean, and nobody’s taking a swing at our family while I’m standing watch.',
    artworkId: 'sheet_hearthguard_orion',
  },
  {
    id: 'gb_hawke_hearthguard',
    author: 'Hawke Llew',
    role: 'Royal Hearthguard',
    portrait: 'assets/sprites/portrait_hearthguard_hawke.png',
    signature: 'Hawke Llew',
    note: 'Royal Hearthguard livery really does bring out my good side, doesn’t it? Just don’t tell Finch I spent twenty minutes checking the collar in the mirror.',
    artworkId: 'sheet_hearthguard_hawke',
  },
  {
    id: 'gb_toby_sheet',
    author: 'Toby Stellmere',
    role: 'Junior Explorer',
    portrait: 'assets/sprites/portrait_toby_living.png',
    signature: 'Toby',
    note: 'When I grow up I’m gonna have a silver rapier AND a giant axe AND shoot red sparkles like Uncle Pemberton!',
    artworkId: 'sheet_toby',
  },
  {
    id: 'gb_julian_sheet',
    author: 'Julian Stellmere',
    role: 'Squire-in-Training',
    portrait: 'assets/sprites/portrait_julian_living.png',
    signature: 'Julian',
    note: 'Uncle Brent promised to teach me how to earn a feather charm for my hat next time he visits. I’ve been practicing my footwork every morning!',
    artworkId: 'sheet_julian',
  },
  {
    id: 'gb_clara_sheet',
    author: 'Clara Stellmere',
    role: 'Apprentice Scholar',
    portrait: 'assets/sprites/portrait_clara_living.png',
    signature: 'Clara',
    note: 'Uncle Path says magic isn’t about showing off—it’s about keeping people safe and steady. I’m going to study every single sigil he leaves me.',
    artworkId: 'sheet_clara',
  },
  {
    id: 'gb_evelyn_sheet',
    author: 'Evelyn Stellmere',
    role: 'Garden Stargazer',
    portrait: 'assets/sprites/portrait_evelyn_living.png',
    signature: 'Evelyn',
    note: 'I like when the green lights float over the grass and everybody laughs together on the lawn. Even Sullivan smiles all day now!',
    artworkId: 'sheet_evelyn',
  },
  {
    id: 'gb_wyndham_sheet',
    author: 'Brent Branwen',
    role: 'South Road Warden',
    portrait: 'assets/sprites/portrait_brent_feathered.png',
    signature: 'Brent Branwen',
    note: 'People keep mistaking the Guardian Spirit of the South Kingdom for a wolf, which drives him up the wall—Wyndham’s a fox, and as he’ll gladly remind anyone within earshot, everybody knows foxes are far cleverer than wolves.',
    artworkId: 'sheet-wyndham',
  },
  {
    id: 'gb_hearthguard_brothers_crimson',
    author: 'Hawke Llew',
    role: 'Royal Hearthguard',
    portrait: 'assets/sprites/portrait_hearthguard_hawke.png',
    signature: 'Hawke Llew',
    note: 'Put all three of us in one room with steel drawn and no enemy is getting past the door. House Llew rides together—always.',
    artworkId: 'concept_hearthguard_brothers_crimson',
  },
  {
    id: 'gb_hunters_and_starlight',
    author: 'Sullivan Stellmere',
    role: 'High House Protector',
    portrait: 'assets/sprites/portrait_starlight_sullivan.png',
    signature: 'Sullivan Stellmere',
    note: 'Two friends from Briarhollow who walked into the dark without hesitation, and gave an old house a second dawn. I will always be grateful to walk beside you both.',
    artworkId: 'concept_hunters_and_starlight',
  },
];

const CATEGORY_TABS: ReadonlyArray<{ id: GalleryCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'sheets', label: 'Character Sheets' },
  { id: 'cutscenes', label: 'Cutscenes & Illustrations' },
  { id: 'journey_home', label: 'The Journey Home' },
  { id: 'concept', label: 'Concept Art' },
  { id: 'bookmarks', label: '★ Bookmarks' },
  { id: 'guestbook', label: '✒ Guestbook' },
];

let galleryOpen = false;
let activeCloseFn: (() => void) | null = null;
let cachedBookmarks: Set<string> | null = null;

async function loadGalleryBookmarks(): Promise<Set<string>> {
  const validIds = new Set(GALLERY_ARTWORKS.map((a) => a.id));
  const raw = await storageGet<string[]>(BOOKMARKS_STORAGE_KEY, []);
  const set = new Set<string>();
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === 'string' && validIds.has(id)) {
        set.add(id);
      }
    }
  }
  if (cachedBookmarks) {
    for (const id of cachedBookmarks) {
      if (validIds.has(id)) set.add(id);
    }
  }
  cachedBookmarks = set;
  return set;
}

function persistGalleryBookmarks(bookmarks: Set<string>): void {
  cachedBookmarks = new Set(bookmarks);
  void storageSet(BOOKMARKS_STORAGE_KEY, Array.from(bookmarks));
}

export function isConceptArtGalleryOpen(): boolean {
  return galleryOpen;
}

export function closeConceptArtGallery(): void {
  activeCloseFn?.();
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getGalleryThumbUrl(imagePath: string): string {
  if (!imagePath.startsWith('assets/')) return imagePath;
  const flat = imagePath
    .slice('assets/'.length)
    .replace(/[/\\]/g, '__')
    .replace(/\.[^.]+$/, '.jpg');
  return `assets/gallery_thumbs/${flat}`;
}

export async function openConceptArtGallery(mode: 'title' | 'ingame' = 'title'): Promise<void> {
  if (galleryOpen) {
    activeCloseFn?.();
  }

  const [progress, bookmarks] = await Promise.all([
    gameStore.getGalleryProgressSnapshot(mode),
    loadGalleryBookmarks(),
  ]);

  const unlockedMap = new Map<string, boolean>();
  const artworkById = new Map<string, GalleryArtwork>();
  const refreshUnlockedMap = (): void => {
    const gameCompleted =
      storageGet(GALLERY_COMPLETED_UNLOCK_KEY) === '1' ||
      seen(progress, 'game_completed_unlock_all_art') ||
      seen(progress, 'fin_story_6_done');
    for (const art of GALLERY_ARTWORKS) {
      unlockedMap.set(art.id, debugUnlockAllArt || gameCompleted || art.isUnlocked(progress));
      artworkById.set(art.id, art);
    }
  };
  refreshUnlockedMap();

  const isNoteUnlocked = (entry: GuestbookEntry): boolean => Boolean(unlockedMap.get(entry.artworkId));

  const GALLERY_PAGE_SIZE = 36;
  let activeCategory: GalleryCategory = 'all';
  let showUnlockedOnly = false;
  let visibleLimit = GALLERY_PAGE_SIZE;
  let lightboxArtId: string | null = null;
  let pageTurnDir: 'fade' | 'next' | 'prev' = 'fade';
  let touchStartX = 0;
  let touchStartY = 0;

  const existing = document.getElementById(MODAL_ID);
  if (existing) existing.remove();

  galleryOpen = true;
  if (mode === 'ingame') {
    gameEvents.emit('ui:dialogue-state', true);
  }
  audioManager.unlock();
  audioManager.enterConceptGalleryBgm(mode === 'title' ? 'explore' : 'none');

  const overlay = document.createElement('div');
  overlay.id = MODAL_ID;
  overlay.className = 'gallery-overlay gallery-enter';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Concept Art Gallery');

  const panel = document.createElement('div');
  panel.className = 'parchment gallery-folio gallery-folio-enter';
  overlay.appendChild(panel);

  const lightbox = document.createElement('div');
  lightbox.className = 'gallery-lightbox hidden';
  lightbox.setAttribute('role', 'dialog');
  lightbox.setAttribute('aria-modal', 'true');
  lightbox.setAttribute('aria-label', 'Artwork Detail View');
  overlay.appendChild(lightbox);

  const toggleBookmark = (artId: string) => {
    if (!unlockedMap.get(artId)) return;
    if (bookmarks.has(artId)) {
      bookmarks.delete(artId);
    } else {
      bookmarks.add(artId);
    }
    persistGalleryBookmarks(bookmarks);
    audioManager.playSfx('click');
    if (activeCategory === 'bookmarks') {
      renderPanel(false);
    } else {
      const isBookmarked = bookmarks.has(artId);
      const art = artworkById.get(artId);
      const btn = panel.querySelector<HTMLButtonElement>(`.gallery-bookmark-ribbon[data-bookmark-id="${artId}"]`);
      if (btn) {
        btn.classList.toggle('bookmarked', isBookmarked);
        btn.setAttribute('aria-pressed', isBookmarked ? 'true' : 'false');
        btn.textContent = isBookmarked ? '★' : '☆';
        if (art) {
          btn.setAttribute(
            'aria-label',
            isBookmarked ? `Remove bookmark from ${art.title}` : `Bookmark ${art.title}`
          );
        }
        btn.title = isBookmarked ? 'Remove bookmark' : 'Bookmark favorite';
      }
      const bookmarkCountEl = panel.querySelector('.gallery-tab-btn[data-cat="bookmarks"] .gallery-tab-count');
      if (bookmarkCountEl) {
        const count = GALLERY_ARTWORKS.filter(
          (a) => Boolean(unlockedMap.get(a.id)) && bookmarks.has(a.id)
        ).length;
        bookmarkCountEl.textContent = `${count}`;
      }
    }
    if (lightboxArtId === artId) {
      pageTurnDir = 'fade';
      renderLightbox();
    }
  };

  const getFilteredArtworks = (): GalleryArtwork[] => {
    return GALLERY_ARTWORKS.filter((art) => {
      if (activeCategory === 'bookmarks') {
        return Boolean(unlockedMap.get(art.id)) && bookmarks.has(art.id);
      }
      if (activeCategory !== 'all' && activeCategory !== 'guestbook' && art.category !== activeCategory) {
        return false;
      }
      if (showUnlockedOnly && !unlockedMap.get(art.id)) return false;
      return true;
    });
  };

  const getUnlockedInCategory = (): GalleryArtwork[] => {
    if (activeCategory === 'bookmarks') {
      return GALLERY_ARTWORKS.filter((art) => Boolean(unlockedMap.get(art.id)) && bookmarks.has(art.id));
    }
    if (activeCategory === 'guestbook') {
      return GALLERY_ARTWORKS.filter((art) => Boolean(unlockedMap.get(art.id)));
    }
    return GALLERY_ARTWORKS.filter(
      (art) =>
        (activeCategory === 'all' || art.category === activeCategory) && Boolean(unlockedMap.get(art.id))
    );
  };

  let isClosing = false;
  const closeGallery = () => {
    if (isClosing) return;
    isClosing = true;
    window.removeEventListener('keydown', onKeyDown, true);
    galleryOpen = false;
    activeCloseFn = null;
    audioManager.leaveConceptGalleryBgm();
    overlay.classList.add('gallery-exit');
    panel.classList.add('gallery-folio-exit');
    window.setTimeout(() => {
      overlay.remove();
      if (mode === 'ingame') {
        gameEvents.emit('ui:dialogue-state', false);
      }
    }, 200);
  };
  activeCloseFn = closeGallery;

  const closeLightbox = () => {
    if (!lightboxArtId) return;
    lightboxArtId = null;
    lightbox.classList.add('gallery-lightbox-exit');
    window.setTimeout(() => {
      if (!lightboxArtId) {
        lightbox.classList.add('hidden');
        lightbox.classList.remove('gallery-lightbox-exit');
        lightbox.innerHTML = '';
      }
    }, 170);
  };

  const stepLightbox = (delta: -1 | 1) => {
    if (!lightboxArtId) return;
    const unlockedList = getUnlockedInCategory();
    if (unlockedList.length <= 1) return;
    const idx = unlockedList.findIndex((a) => a.id === lightboxArtId);
    if (idx < 0) return;
    const nextIdx = (idx + delta + unlockedList.length) % unlockedList.length;
    pageTurnDir = delta > 0 ? 'next' : 'prev';
    lightboxArtId = unlockedList[nextIdx].id;
    audioManager.playSfx('click');
    renderLightbox();
  };

  const openLightbox = (artId: string) => {
    if (!unlockedMap.get(artId)) return;
    lightboxArtId = artId;
    pageTurnDir = 'fade';
    audioManager.playSfx('click');
    lightbox.classList.remove('hidden', 'gallery-lightbox-exit');
    renderLightbox();
  };

  const renderLightbox = () => {
    if (!lightboxArtId) return;
    const unlockedList = getUnlockedInCategory();
    const idx = unlockedList.findIndex((a) => a.id === lightboxArtId);
    const art = idx >= 0 ? unlockedList[idx] : artworkById.get(lightboxArtId);
    if (!art || !unlockedMap.get(art.id)) {
      closeLightbox();
      return;
    }

    const total = Math.max(1, unlockedList.length);
    const pageNum = idx >= 0 ? idx + 1 : 1;
    const canNav = unlockedList.length > 1;
    const isBookmarked = bookmarks.has(art.id);
    const turnClass =
      pageTurnDir === 'next'
        ? 'gallery-page-turn-next'
        : pageTurnDir === 'prev'
          ? 'gallery-page-turn-prev'
          : 'gallery-page-fade-in';

    const artNotes = GUESTBOOK_ENTRIES.filter((entry) => entry.artworkId === art.id && isNoteUnlocked(entry));
    const notesLabel =
      artNotes.length > 1
        ? `✒ Guestbook Notes on this Page (${artNotes.length} • Scroll to read)`
        : '✒ Guestbook Note on this Page';
    const notesHtml =
      artNotes.length > 0
        ? `
          <div class="gallery-lb-notes">
            <div class="gallery-lb-notes-label">${notesLabel}</div>
            <div class="gallery-lb-notes-list">
              ${artNotes
                .map(
                  (entry) => `
                    <div class="gallery-lb-note-row">
                      <img
                        src="${escapeHtml(entry.portrait)}"
                        alt="${escapeHtml(entry.author)}"
                        class="gallery-lb-note-avatar"
                        draggable="false"
                      >
                      <div class="gallery-lb-note-text">
                        <span class="gallery-lb-note-author">${escapeHtml(entry.author)}:</span>
                        <span>&ldquo;${escapeHtml(entry.note)}&rdquo;</span>
                      </div>
                    </div>
                  `
                )
                .join('')}
            </div>
          </div>
        `
        : '';

    lightbox.innerHTML = `
      <div class="parchment gallery-lightbox-card ${turnClass}">
        <div class="gallery-lightbox-topbar">
          <div class="gallery-lightbox-heading">
            <div class="gallery-lightbox-eyebrow">${escapeHtml(art.subtitle)}</div>
            <h3 class="gallery-lightbox-title">${escapeHtml(art.title)}</h3>
          </div>
          <div class="gallery-lightbox-top-actions">
            <button
              type="button"
              class="gallery-lb-bookmark${isBookmarked ? ' bookmarked' : ''}"
              id="gallery-lb-bookmark"
              aria-pressed="${isBookmarked ? 'true' : 'false'}"
              title="${isBookmarked ? 'Remove parchment bookmark' : 'Bookmark this page'}"
            >${isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
            <span class="gallery-page-counter">Page ${pageNum} of ${total}</span>
            <button type="button" class="btn-secondary gallery-lb-close" id="gallery-lb-close">Close [Esc]</button>
          </div>
        </div>
        <div class="gallery-lightbox-stage">
          <button
            type="button"
            class="gallery-nav-btn gallery-nav-prev"
            id="gallery-lb-prev"
            aria-label="Previous artwork"
            ${canNav ? '' : 'disabled'}
          >&#8592;</button>
          <figure class="gallery-lightbox-frame">
            <img src="${escapeHtml(art.image)}" alt="${escapeHtml(art.title)}" class="gallery-lightbox-img" draggable="false">
          </figure>
          <button
            type="button"
            class="gallery-nav-btn gallery-nav-next"
            id="gallery-lb-next"
            aria-label="Next artwork"
            ${canNav ? '' : 'disabled'}
          >&#8594;</button>
        </div>
        <div class="gallery-lightbox-footer">
          <p class="gallery-lightbox-caption">${escapeHtml(art.caption)}</p>
          ${notesHtml}
          <div class="gallery-lightbox-mobile-nav">
            <button type="button" class="btn-secondary gallery-mobile-nav-btn" id="gallery-lb-prev-m" ${canNav ? '' : 'disabled'}>&#8592; Previous</button>
            <button type="button" class="btn-secondary gallery-mobile-nav-btn" id="gallery-lb-next-m" ${canNav ? '' : 'disabled'}>Next &#8594;</button>
          </div>
        </div>
      </div>
    `;

    lightbox.querySelector('#gallery-lb-bookmark')?.addEventListener('click', () => {
      toggleBookmark(art.id);
    });
    lightbox.querySelector('#gallery-lb-close')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeLightbox();
    });
    lightbox.querySelector('#gallery-lb-prev')?.addEventListener('click', () => stepLightbox(-1));
    lightbox.querySelector('#gallery-lb-next')?.addEventListener('click', () => stepLightbox(1));
    lightbox.querySelector('#gallery-lb-prev-m')?.addEventListener('click', () => stepLightbox(-1));
    lightbox.querySelector('#gallery-lb-next-m')?.addEventListener('click', () => stepLightbox(1));
  };

  const renderPanel = (animateGrid = false) => {
    const totalUnlocked = GALLERY_ARTWORKS.filter((a) => unlockedMap.get(a.id)).length;
    const totalCount = GALLERY_ARTWORKS.length;
    const bookmarkedUnlockedCount = GALLERY_ARTWORKS.filter(
      (a) => Boolean(unlockedMap.get(a.id)) && bookmarks.has(a.id)
    ).length;
    const unlockedNotesCount = GUESTBOOK_ENTRIES.filter((entry) => isNoteUnlocked(entry)).length;
    const totalNotesCount = GUESTBOOK_ENTRIES.length;

    const tabsHtml = CATEGORY_TABS.map((tab) => {
      let badgeText = '';
      if (tab.id === 'bookmarks') {
        badgeText = `${bookmarkedUnlockedCount}`;
      } else if (tab.id === 'guestbook') {
        badgeText = `${unlockedNotesCount}/${totalNotesCount}`;
      } else {
        const subset =
          tab.id === 'all' ? GALLERY_ARTWORKS : GALLERY_ARTWORKS.filter((a) => a.category === tab.id);
        const uCount = subset.filter((a) => unlockedMap.get(a.id)).length;
        badgeText = `${uCount}/${subset.length}`;
      }
      const isActive = activeCategory === tab.id;
      return `
        <button
          type="button"
          class="gallery-tab-btn${isActive ? ' active' : ''}"
          data-cat="${tab.id}"
        >
          <span>${escapeHtml(tab.label)}</span>
          <span class="gallery-tab-count">${badgeText}</span>
        </button>
      `;
    }).join('');

    let bodyHtml = '';

    if (activeCategory === 'guestbook') {
      const visibleEntries = showUnlockedOnly
        ? GUESTBOOK_ENTRIES.filter((entry) => isNoteUnlocked(entry))
        : GUESTBOOK_ENTRIES;
      const pagedEntries = visibleEntries.slice(0, visibleLimit);
      const remainingNotes = Math.max(0, visibleEntries.length - pagedEntries.length);

      const entriesHtml =
        visibleEntries.length === 0
          ? `<div class="gallery-empty-state">No unsealed guestbook notes yet. Continue your journey through Teyrnas to unlock more traveler signatures!</div>`
          : pagedEntries
              .map((entry, idx) => {
                const unlocked = isNoteUnlocked(entry);
                if (!unlocked) {
                  return `
                    <article class="guestbook-entry guestbook-entry-locked" aria-disabled="true">
                      <div class="guestbook-entry-head">
                        <div class="guestbook-avatar-sealed" aria-hidden="true">✦</div>
                        <div class="guestbook-author-meta">
                          <div class="guestbook-author-name gallery-locked-title">Sealed Traveler’s Note</div>
                          <div class="guestbook-author-role">Wax-Sealed Margin Entry</div>
                        </div>
                      </div>
                      <p class="guestbook-note-body">Unseal the corresponding artwork page in your journey to break the wax seal and read this signed note.</p>
                      <div class="guestbook-entry-foot">
                        <span class="guestbook-signature">— Sealed Signature</span>
                      </div>
                    </article>
                  `;
                }
                const linkedArt = artworkById.get(entry.artworkId);
                return `
                  <article class="guestbook-entry">
                    <div class="guestbook-entry-head">
                      <img
                        src="${escapeHtml(entry.portrait)}"
                        alt="${escapeHtml(entry.author)}"
                        class="guestbook-avatar"
                        loading="${idx < 12 ? 'eager' : 'lazy'}"
                        decoding="async"
                        draggable="false"
                      >
                      <div class="guestbook-author-meta">
                        <div class="guestbook-author-name">${escapeHtml(entry.author)}</div>
                        <div class="guestbook-author-role">${escapeHtml(entry.role)}</div>
                      </div>
                    </div>
                    <p class="guestbook-note-body">&ldquo;${escapeHtml(entry.note)}&rdquo;</p>
                    <div class="guestbook-entry-foot">
                      <span class="guestbook-signature">— ${escapeHtml(entry.signature)}</span>
                      ${
                        linkedArt
                          ? `<button type="button" class="guestbook-art-ref" data-jump-art-id="${escapeHtml(linkedArt.id)}" title="Inspect ${escapeHtml(linkedArt.title)}">Re: ${escapeHtml(linkedArt.title)} &#8599;</button>`
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('');

      bodyHtml = `
        <div class="gallery-guestbook${animateGrid ? ' gallery-grid-fade' : ''}">
          <div class="guestbook-banner">
            <div>
              <h3 class="guestbook-banner-title">Travelers’ Guestbook</h3>
              <p class="guestbook-banner-sub">Signed notes, banter, and fond memories left in the margins by companions, rivals, and friends across Teyrnas.</p>
            </div>
            <span class="guestbook-banner-count">${unlockedNotesCount} of ${totalNotesCount} Notes Unsealed</span>
          </div>
          <div class="guestbook-list">
            ${entriesHtml}
          </div>
          ${
            remainingNotes > 0
              ? `<div class="gallery-load-more-wrap"><button type="button" id="gallery-load-more" class="btn-secondary gallery-load-more-btn">Show More Notes (${remainingNotes} remaining)</button></div>`
              : ''
          }
        </div>
      `;
    } else {
      const items = getFilteredArtworks();
      const pagedItems = items.slice(0, visibleLimit);
      const remainingItems = Math.max(0, items.length - pagedItems.length);
      const emptyMsg =
        activeCategory === 'bookmarks'
          ? 'No pages bookmarked yet. Click the parchment ribbon on any unsealed illustration to tuck a bookmark into your favorites!'
          : 'No unsealed pages in this section yet. Continue your journey through Teyrnas to unlock more artwork!';

      const cardsHtml =
        items.length === 0
          ? `<div class="gallery-empty-state">${emptyMsg}</div>`
          : pagedItems
              .map((art, idx) => {
                const unlocked = Boolean(unlockedMap.get(art.id));
                if (!unlocked) {
                  return `
                    <div class="gallery-card gallery-card-locked" aria-disabled="true">
                      <div class="gallery-thumb-wrap gallery-thumb-locked">
                        <div class="gallery-wax-seal" aria-hidden="true">✦</div>
                        <div class="gallery-sealed-ribbon">Sealed Page</div>
                      </div>
                      <div class="gallery-card-meta">
                        <div class="gallery-card-title gallery-locked-title">${escapeHtml(art.lockedLabel)}</div>
                        <div class="gallery-card-sub">${escapeHtml(art.lockedHint)}</div>
                      </div>
                    </div>
                  `;
                }
                const isBookmarked = bookmarks.has(art.id);
                const thumbSrc = getGalleryThumbUrl(art.image);
                return `
                  <div
                    role="button"
                    tabindex="0"
                    class="gallery-card gallery-card-unlocked"
                    data-art-id="${escapeHtml(art.id)}"
                  >
                    <div class="gallery-thumb-wrap">
                      <img
                        src="${escapeHtml(thumbSrc)}"
                        alt="${escapeHtml(art.title)}"
                        class="gallery-thumb-img"
                        loading="${idx < 12 ? 'eager' : 'lazy'}"
                        decoding="async"
                        draggable="false"
                        onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${escapeHtml(art.image)}';}"
                      >
                      <button
                        type="button"
                        class="gallery-bookmark-ribbon${isBookmarked ? ' bookmarked' : ''}"
                        data-bookmark-id="${escapeHtml(art.id)}"
                        aria-label="${isBookmarked ? `Remove bookmark from ${escapeHtml(art.title)}` : `Bookmark ${escapeHtml(art.title)}`}"
                        aria-pressed="${isBookmarked ? 'true' : 'false'}"
                        title="${isBookmarked ? 'Remove bookmark' : 'Bookmark favorite'}"
                      >${isBookmarked ? '★' : '☆'}</button>
                      <span class="gallery-thumb-badge">Inspect</span>
                    </div>
                    <div class="gallery-card-meta">
                      <div class="gallery-card-title">${escapeHtml(art.title)}</div>
                      <div class="gallery-card-sub">${escapeHtml(art.subtitle)}</div>
                    </div>
                  </div>
                `;
              })
              .join('');

      bodyHtml = `
        <div class="gallery-grid${animateGrid ? ' gallery-grid-fade' : ''}">
          ${cardsHtml}
        </div>
        ${
          remainingItems > 0
            ? `<div class="gallery-load-more-wrap"><button type="button" id="gallery-load-more" class="btn-secondary gallery-load-more-btn">Show More Pages (${remainingItems} remaining)</button></div>`
            : ''
        }
      `;
    }

    const spoilerNotice =
      mode === 'title' && !progress.hasAnySave
        ? 'Showing starter pages — story illustrations, character sheets & guestbook notes unseal automatically as you progress and save your journey.'
        : 'Story illustrations, character sheets & guestbook notes unseal as you progress through Teyrnas without spoiling chapters ahead.';

    panel.innerHTML = `
      <div class="gallery-header">
        <div class="gallery-header-left">
          <div class="gallery-eyebrow">Storybook Compendium • ${totalUnlocked} of ${totalCount} Pages Unsealed</div>
          <h2 class="gallery-title">Concept Art Gallery</h2>
          <p class="gallery-subtitle">${escapeHtml(spoilerNotice)}</p>
        </div>
        <button type="button" id="gallery-close-btn" class="btn-secondary gallery-close-btn">Close [Esc]</button>
      </div>
      <div class="gallery-toolbar">
        <div class="gallery-tabs" role="tablist" aria-label="Artwork categories">
          ${tabsHtml}
        </div>
        <div class="gallery-toolbar-actions" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button
            type="button"
            id="gallery-debug-unlock-all"
            class="gallery-toggle-btn${debugUnlockAllArt ? ' active' : ''}"
            aria-pressed="${debugUnlockAllArt ? 'true' : 'false'}"
            title="Debug: temporarily unseal all artwork & guestbook notes without modifying your save"
          >
            ${debugUnlockAllArt ? '🔓 Debug: All Art Unlocked' : '🔒 Debug: Unlock All Art'}
          </button>
          ${
            activeCategory === 'bookmarks'
              ? ''
              : `<button
                  type="button"
                  id="gallery-filter-unlocked"
                  class="gallery-toggle-btn${showUnlockedOnly ? ' active' : ''}"
                  aria-pressed="${showUnlockedOnly ? 'true' : 'false'}"
                >
                  ${showUnlockedOnly ? '✦ Showing Unsealed Only' : 'Show Unsealed Only'}
                </button>`
          }
        </div>
      </div>
      <div class="gallery-grid-scroll">
        ${bodyHtml}
      </div>
    `;

    panel.querySelector('#gallery-close-btn')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      closeGallery();
    });

    panel.querySelectorAll<HTMLButtonElement>('.gallery-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextCat = btn.dataset.cat as GalleryCategory;
        if (!nextCat || nextCat === activeCategory) return;
        audioManager.playSfx('click');
        activeCategory = nextCat;
        visibleLimit = GALLERY_PAGE_SIZE;
        renderPanel(true);
      });
    });

    panel.querySelector('#gallery-debug-unlock-all')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      debugUnlockAllArt = !debugUnlockAllArt;
      try {
        if (typeof localStorage !== 'undefined') {
          if (debugUnlockAllArt) localStorage.setItem(DEBUG_UNLOCK_ALL_KEY, '1');
          else localStorage.removeItem(DEBUG_UNLOCK_ALL_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      visibleLimit = GALLERY_PAGE_SIZE;
      refreshUnlockedMap();
      renderPanel(true);
    });

    panel.querySelector('#gallery-filter-unlocked')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      showUnlockedOnly = !showUnlockedOnly;
      visibleLimit = GALLERY_PAGE_SIZE;
      renderPanel(true);
    });

    panel.querySelector('#gallery-load-more')?.addEventListener('click', () => {
      audioManager.playSfx('click');
      const scroller = panel.querySelector<HTMLElement>('.gallery-grid-scroll');
      const prevScroll = scroller ? scroller.scrollTop : 0;
      visibleLimit += GALLERY_PAGE_SIZE;
      renderPanel(false);
      const nextScroller = panel.querySelector<HTMLElement>('.gallery-grid-scroll');
      if (nextScroller) nextScroller.scrollTop = prevScroll;
    });

    panel.querySelectorAll<HTMLButtonElement>('.gallery-bookmark-ribbon').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.bookmarkId;
        if (id) toggleBookmark(id);
      });
    });

    panel.querySelectorAll<HTMLElement>('.gallery-card-unlocked').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.artId;
        if (id) openLightbox(id);
      });
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const id = card.dataset.artId;
          if (id) openLightbox(id);
        }
      });
    });

    panel.querySelectorAll<HTMLButtonElement>('.guestbook-art-ref').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.jumpArtId;
        if (id) openLightbox(id);
      });
    });
  };

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && !lightboxArtId) {
      audioManager.playSfx('click');
      closeGallery();
    }
  });

  lightbox.addEventListener('click', (e) => {
    if (e.target === lightbox) {
      audioManager.playSfx('click');
      closeLightbox();
    }
  });

  lightbox.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 1) {
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  lightbox.addEventListener(
    'touchend',
    (e) => {
      if (e.changedTouches.length !== 1 || !lightboxArtId) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        stepLightbox(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (!galleryOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      audioManager.playSfx('click');
      if (lightboxArtId) {
        closeLightbox();
      } else {
        closeGallery();
      }
      return;
    }
    if (lightboxArtId) {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        e.stopImmediatePropagation();
        stepLightbox(1);
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        e.stopImmediatePropagation();
        stepLightbox(-1);
      }
    }
  };

  // Capture phase so Gallery intercepts Esc/Arrows cleanly before underlying scene/UI listeners
  window.addEventListener('keydown', onKeyDown, true);

  document.body.appendChild(overlay);
  renderPanel(false);
}
