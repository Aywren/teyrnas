import Phaser from 'phaser';
import { audioManager } from './audio';
import { gameEvents } from './platform';
import { gameStore } from './state';
import { getHorseScaleForHeight, UNMOUNTED_LLEW_HORSE_SCALE_MULT } from './spriteScale';
import type {
  CutscenePanel,
  DialoguePayload,
  HorseCoatId,
  HorsePersonalityId,
  PartyMemberId,
  TamedMountData,
} from './types';

export interface HorseCoatVisualConfig {
  coat: HorseCoatId;
  textureKey: string;
  walkAnim: string;
  runAnim: string;
  rearAnim: string;
  frontTextureKey?: string;
  backTextureKey?: string;
  frontWalkAnim?: string;
  frontRunAnim?: string;
  backWalkAnim?: string;
  backRunAnim?: string;
  /** Target on-screen pixel height for side view (normalizes 512px Llew horse sprites to match normal 256px rideable horses) */
  targetHeightSide?: number;
  /** Target on-screen pixel height for north/south view */
  targetHeightVert?: number;
  /** Extra horizontal bulk multiplier for draft warhorses (Ironwood) */
  stockyScaleX?: number;
  /** Subtle watercolor tint applied to the ivory front/back directional horse sprites when riding straight up/down */
  directionalTint: number;
  coatLabels: readonly [string, string];
  coatFlair: string;
}

export const HORSE_COAT_CONFIG: Record<HorseCoatId, HorseCoatVisualConfig> = {
  chestnut: {
    coat: 'chestnut',
    textureKey: 'wild_horse_chestnut',
    walkAnim: 'wild-horse-chestnut-walk',
    runAnim: 'wild-horse-chestnut-run',
    rearAnim: 'wild-horse-chestnut-rear',
    directionalTint: 0xeba06e,
    coatLabels: ['Copper-Chestnut Mare', 'Copper-Chestnut Stallion'],
    coatFlair: 'a fiery copper-chestnut coat and windswept auburn mane',
  },
  dapple: {
    coat: 'dapple',
    textureKey: 'wild_horse_dapple',
    walkAnim: 'wild-horse-dapple-walk',
    runAnim: 'wild-horse-dapple-run',
    rearAnim: 'wild-horse-dapple-rear',
    directionalTint: 0xf6f9fc,
    coatLabels: ['Silver Dapple-Grey Stallion', 'Silver Dapple-Grey Mare'],
    coatFlair: 'soft silver-dappled flanks and a pale moorland mane',
  },
  black: {
    coat: 'black',
    textureKey: 'wild_horse_black',
    walkAnim: 'wild-horse-black-walk',
    runAnim: 'wild-horse-black-run',
    rearAnim: 'wild-horse-black-rear',
    directionalTint: 0x727a8c,
    coatLabels: ['Midnight-Black Stallion', 'Midnight-Black Mare'],
    coatFlair: 'a sleek midnight-black coat with a bright white brow star',
  },
  palomino: {
    coat: 'palomino',
    textureKey: 'wild_horse_palomino',
    walkAnim: 'wild-horse-palomino-walk',
    runAnim: 'wild-horse-palomino-run',
    rearAnim: 'wild-horse-palomino-rear',
    directionalTint: 0xffe4a0,
    coatLabels: ['Golden Palomino Mare', 'Golden Palomino Stallion'],
    coatFlair: 'a sunlit golden palomino coat and creamy flaxen mane',
  },
  barley: {
    coat: 'barley',
    textureKey: 'barley_riding_side',
    walkAnim: 'barley-riding-walk-side',
    runAnim: 'barley-riding-run-side',
    rearAnim: 'barley-riding-walk-side',
    directionalTint: 0xffffff,
    coatLabels: ['Cream-and-Taupe Pinto Cob', 'Cream-and-Taupe Pinto Cob'],
    coatFlair: 'a sturdy cream-and-taupe pinto cob coat, flaxen mane, and feathered fetlocks',
  },
  sovereign: {
    coat: 'sovereign',
    textureKey: 'sovereign_tack_steed',
    walkAnim: 'sovereign-steed-walk',
    runAnim: 'sovereign-steed-run',
    rearAnim: 'sovereign-steed-rear',
    frontTextureKey: 'sovereign_tack_steed_front',
    backTextureKey: 'sovereign_tack_steed_back',
    frontWalkAnim: 'sovereign-steed-front-walk',
    frontRunAnim: 'sovereign-steed-front-run',
    backWalkAnim: 'sovereign-steed-back-walk',
    backRunAnim: 'sovereign-steed-back-run',
    targetHeightSide: 142,
    targetHeightVert: 131,
    stockyScaleX: 1.0,
    directionalTint: 0xffffff,
    coatLabels: ['Silver-Dapple Noble Steed', 'Silver-Dapple Noble Steed'],
    coatFlair: 'a proud silver-dapple coat outfitted with House Llew crimson-and-silver riding tack',
  },
  ironwood: {
    coat: 'ironwood',
    textureKey: 'ironwood_draft_warhorse',
    walkAnim: 'ironwood-draft-walk',
    runAnim: 'ironwood-draft-run',
    rearAnim: 'ironwood-draft-rear',
    frontTextureKey: 'ironwood_draft_warhorse_front',
    backTextureKey: 'ironwood_draft_warhorse_back',
    frontWalkAnim: 'ironwood-draft-front-walk',
    frontRunAnim: 'ironwood-draft-front-run',
    backWalkAnim: 'ironwood-draft-back-walk',
    backRunAnim: 'ironwood-draft-back-run',
    targetHeightSide: 147,
    targetHeightVert: 135,
    stockyScaleX: 1.06,
    directionalTint: 0xffffff,
    coatLabels: ['Stocky Chestnut-Bay Draft Warhorse', 'Stocky Chestnut-Bay Draft Warhorse'],
    coatFlair: 'a stocky broad-chested draft build, heavy feathered hooves, and sturdy leather war tack',
  },
  cinder: {
    coat: 'cinder',
    textureKey: 'cinder_tack_courser',
    walkAnim: 'cinder-courser-walk',
    runAnim: 'cinder-courser-run',
    rearAnim: 'cinder-courser-rear',
    frontTextureKey: 'cinder_tack_courser_front',
    backTextureKey: 'cinder_tack_courser_back',
    frontWalkAnim: 'cinder-courser-front-walk',
    frontRunAnim: 'cinder-courser-front-run',
    backWalkAnim: 'cinder-courser-back-walk',
    backRunAnim: 'cinder-courser-back-run',
    targetHeightSide: 126,
    targetHeightVert: 116,
    stockyScaleX: 0.97,
    directionalTint: 0xffffff,
    coatLabels: ['Smoky-Black Courser', 'Smoky-Black Courser'],
    coatFlair: 'a sleek smoky-black coat with a white brow star and dark leather riding tack',
  },
};

export const ALL_HORSE_COATS: readonly HorseCoatId[] = ['chestnut', 'dapple', 'black', 'palomino'];
export const ALL_HORSE_PERSONALITIES: readonly HorsePersonalityId[] = ['spirited', 'gentle', 'cautious', 'playful'];

export function createBarleyMountData(): TamedMountData {
  return {
    uid: 'mount_barley_nick',
    name: 'Barley',
    coat: 'barley',
    coatLabel: 'Cream-and-Taupe Pinto Cob',
    personalityId: 'gentle',
    personality: 'Steadfast & Loyal',
    bio: "Nick's faithful cream-and-taupe pinto cob—steady on every road in Teyrnas, answering only to Nick's hand on the reins.",
    pos: null,
    bondByRider: { sullivan: 2600 },
    lockedToMember: 'sullivan',
  };
}

export function getHorseCoatVisuals(coat: HorseCoatId | null | undefined): HorseCoatVisualConfig {
  return HORSE_COAT_CONFIG[coat ?? 'chestnut'] ?? HORSE_COAT_CONFIG.chestnut;
}

const RANDOM_HORSE_NAMES: readonly string[] = [
  'Ember',
  'Bracken',
  'Clover',
  'Sorrel',
  'Kestrel',
  'Maple',
  'Cinder',
  'Larkspur',
  'Gorse',
  'Fennel',
  'Heather',
  'Oakhart',
  'Tansy',
  'Alder',
  'Juniper',
  'Saffron',
  'Zephyr',
  'Copper',
  'Ashwind',
  'Sunbeam',
  'Breeze',
  'Pebble',
  'Russet',
  'Starlight',
  'Meadow',
  'Flint',
  'Nutmeg',
];

const PERSONALITY_META: Record<
  HorsePersonalityId,
  { label: string; traitNote: string }
> = {
  spirited: {
    label: 'Spirited & Proud',
    traitNote: 'Respects steady confidence, calm posture, and bold gentleness.',
  },
  gentle: {
    label: 'Gentle & Curious',
    traitNote: 'Adores quiet humming, fragrant herbs, and soft, unhurried touches.',
  },
  cautious: {
    label: 'Cautious & Watchful',
    traitNote: 'Wary at first, rewarding still patience with unshakeable loyalty.',
  },
  playful: {
    label: 'Playful & Affectionate',
    traitNote: 'Cheerful and mischievous, delighting in sweet treats and lively company.',
  },
};

export interface WildHorseTamingRound {
  cue: string;
  options: Array<{
    label: string;
    trustDelta: number;
    reaction: string;
  }>;
}

export interface WildHorseProfile {
  uid: string;
  slotIndex: number;
  name: string;
  coat: HorseCoatId;
  coatLabel: string;
  personalityId: HorsePersonalityId;
  personality: string;
  bio: string;
  textureKey: string;
  walkAnim: string;
  runAnim: string;
  rearAnim: string;
  directionalTint: number;
  homeX: number;
  homeY: number;
  rounds: WildHorseTamingRound[];
}

export function buildTamingRoundsForHorse(
  name: string,
  personalityId: HorsePersonalityId
): WildHorseTamingRound[] {
  switch (personalityId) {
    case 'spirited':
      return [
        {
          cue: `${name} tosses its windswept mane and stamps a forehoof against the heather, eyeing the party with proud curiosity.`,
          options: [
            {
              label: 'Stand tall, smile warmly, and give a clear, confident whistle',
              trustDelta: 35,
              reaction: `${name} pricks its ears forward and answers with a bright, soft whinny, stepping closer!`,
            },
            {
              label: 'Hold out a pinch of sweet wild clover at shoulder height',
              trustDelta: 20,
              reaction: `${name} sniffs your palm carefully, nibbling the clover without backing away.`,
            },
            {
              label: 'Wave your cloak dramatically to get its attention',
              trustDelta: -15,
              reaction: `${name} snorts sharply and sidesteps out of reach—too sudden!`,
            },
          ],
        },
        {
          cue: `${name} circles half a step closer, nostrils flaring as Path gently holds out a crust of warm oatbread.`,
          options: [
            {
              label: 'Let the horse set the pace while offering the oatbread steadily',
              trustDelta: 35,
              reaction: `${name} leans its muzzle right into Path's hand, crunching happily!`,
            },
            {
              label: 'Speak softly about the open roads ahead',
              trustDelta: 20,
              reaction: 'Its ears tilt toward your voice, posture softening.',
            },
            {
              label: 'Try to grab its mane right away',
              trustDelta: -15,
              reaction: `${name} pulls its head up proudly and backs off a few paces.`,
            },
          ],
        },
        {
          cue: `${name} lowers its warm forehead within arm's reach, waiting to see if you are worthy of its trust.`,
          options: [
            {
              label: 'Stroke its strong shoulder with a firm, reassuring hand',
              trustDelta: 35,
              reaction: `${name} leans into your touch with a proud, warm whinny—its trust is won!`,
            },
            {
              label: 'Pat the side of its neck gently',
              trustDelta: 25,
              reaction: `${name} exhales warmly and nods its head in approval.`,
            },
            {
              label: 'Step back nervously',
              trustDelta: -10,
              reaction: `${name} huffs impatiently, wishing you showed steadier nerve.`,
            },
          ],
        },
      ];
    case 'gentle':
      return [
        {
          cue: `${name} tilts its head softly, sniffing the scent of moonleaf herbs drifting from Path's satchel.`,
          options: [
            {
              label: 'Hum a quiet hearthside tune and offer a sprig of moonleaf',
              trustDelta: 35,
              reaction: `${name}'s dark eyes soften; it pads forward eagerly and nibbles the fragrant sprig!`,
            },
            {
              label: 'Crouch slightly and let it inspect your outstretched hand',
              trustDelta: 25,
              reaction: `${name} brushes its velvety muzzle gently across your knuckles.`,
            },
            {
              label: 'Clap your hands loudly to call it over',
              trustDelta: -15,
              reaction: `${name} startles at the sharp sound and trots back a few paces.`,
            },
          ],
        },
        {
          cue: `${name} nudges Path's sleeve curiously, its mane catching the moorland breeze.`,
          options: [
            {
              label: 'Scratch softly behind its ears while murmuring gently',
              trustDelta: 35,
              reaction: `${name} half-closes its eyes in bliss, letting out a soft, contented sigh!`,
            },
            {
              label: 'Offer a handful of sweet moorland grass',
              trustDelta: 20,
              reaction: `${name} accepts it delicately, staying right at your side.`,
            },
            {
              label: 'Whistle sharply like a hound-master',
              trustDelta: -15,
              reaction: 'It pins its ears briefly and steps away from the noise.',
            },
          ],
        },
        {
          cue: `${name} rests its chin lightly near your shoulder, calm as still water.`,
          options: [
            {
              label: 'Brush the bridge of its soft nose and weave a clover stem into its mane',
              trustDelta: 35,
              reaction: `${name} whinnies softly and bows its head—it has chosen your fellowship!`,
            },
            {
              label: 'Stroke its flank gently',
              trustDelta: 25,
              reaction: `${name} stays perfectly still, warming to your gentle touch.`,
            },
            {
              label: 'Hop up and down excitedly',
              trustDelta: -15,
              reaction: `${name} blinks in surprise and takes a cautious step back.`,
            },
          ],
        },
      ];
    case 'cautious':
      return [
        {
          cue: `${name} watches from a few paces off, ears swiveling alertly across the heather.`,
          options: [
            {
              label: 'Stand completely still, breathe slowly, and let it approach on its own terms',
              trustDelta: 35,
              reaction: `Respecting your calm patience, ${name} steps quietly forward to study you.`,
            },
            {
              label: 'Place a piece of oatbread gently on the grass and step back a pace',
              trustDelta: 25,
              reaction: `${name} glances at you, then walks over and eats the treat without bolting.`,
            },
            {
              label: 'Walk briskly straight up to it',
              trustDelta: -15,
              reaction: `${name} wheels away with a sharp snort—never rush a watchful horse!`,
            },
          ],
        },
        {
          cue: `${name} stops an arm's length away, breathing softly against your sleeve to test whether you will flinch.`,
          options: [
            {
              label: 'Keep your hand low and steady, speaking in a calm, even voice',
              trustDelta: 35,
              reaction: `${name}'s tense shoulders relax; it lets out a deep, approving snort!`,
            },
            {
              label: 'Offer a calm glance without sudden movement',
              trustDelta: 20,
              reaction: 'It holds your gaze steadily and takes another half-step closer.',
            },
            {
              label: 'Reach quickly for its forehead',
              trustDelta: -15,
              reaction: `${name} jerks its head back warily—too fast for its liking.`,
            },
          ],
        },
        {
          cue: `${name} lowers its head, letting its forelock brush your glove.`,
          options: [
            {
              label: 'Rest a quiet, steady hand along its neck and whisper a promise of safe roads',
              trustDelta: 35,
              reaction: `${name} gives a deep, soft whinny and stands proudly beside you—bonded!`,
            },
            {
              label: 'Scratch gently at the base of its mane',
              trustDelta: 25,
              reaction: `${name} leans its weight calmly into your hand.`,
            },
            {
              label: 'Cheer loudly in triumph',
              trustDelta: -10,
              reaction: 'It flicks an ear back at the sudden volume, though it stays nearby.',
            },
          ],
        },
      ];
    case 'playful':
    default:
      return [
        {
          cue: `${name} prances in a bright little half-circle, ears pricked forward and tail swishing playfully!`,
          options: [
            {
              label: 'Click your tongue cheerfully and hold out a sweet briarberry treat',
              trustDelta: 35,
              reaction: `${name} trots right up with a happy whinny and gobbles the treat from your palm!`,
            },
            {
              label: 'Smile and bob your hat playfully',
              trustDelta: 25,
              reaction: `${name} bobs its head right back as if playing a game!`,
            },
            {
              label: 'Stand stiffly and ignore its antics',
              trustDelta: -10,
              reaction: `${name} paws the grass, disappointed that you won't play along.`,
            },
          ],
        },
        {
          cue: `${name} playfully tugs at the corner of Brent's crimson cape with soft lips!`,
          options: [
            {
              label: 'Laugh warmly and give it a lively scratch behind the ears',
              trustDelta: 35,
              reaction: `${name} wiggles its nose happily and leans its whole cheek into your hand!`,
            },
            {
              label: 'Let Path offer a crunchy oatbread morsel',
              trustDelta: 25,
              reaction: `${name} crunches it joyfully, nudging Path for seconds.`,
            },
            {
              label: 'Scold it sternly for nibbling your cape',
              trustDelta: -15,
              reaction: `${name} drops the cape and trots away pouting!`,
            },
          ],
        },
        {
          cue: `${name} trots a happy circle around the party, then stops right in front of you with bright eyes.`,
          options: [
            {
              label: 'Rub its neck and cheer warmly—"Ready to ride the moors together?"',
              trustDelta: 35,
              reaction: `${name} lets out a joyful, soft whinny and nudges your hand—trust won!`,
            },
            {
              label: 'Give a gentle pat on the shoulder',
              trustDelta: 25,
              reaction: `${name} nods eagerly, ready for adventure!`,
            },
            {
              label: 'Turn away silently',
              trustDelta: -10,
              reaction: `${name} whinnies softly, hopping around to get back in your sight.`,
            },
          ],
        },
      ];
  }
}

// Southern Moors open meadow herd slots — well south of Briarhollow & rivers, clear of trails
export const HERD_SLOTS: ReadonlyArray<{ homeX: number; homeY: number; defaultCoat: HorseCoatId }> = [
  { homeX: 25400, homeY: 3920, defaultCoat: 'chestnut' },
  { homeX: 26350, homeY: 4120, defaultCoat: 'dapple' },
  { homeX: 27350, homeY: 3980, defaultCoat: 'black' },
  { homeX: 26750, homeY: 4460, defaultCoat: 'palomino' },
];

export const HORSE_RESPAWN_COOLDOWN_SEC = 25;

let horseUidCounter = 1;

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRandomWildHorse(
  slotIndex: number,
  excludedNames: Set<string>,
  preferredCoat?: HorseCoatId
): WildHorseProfile {
  const slot = HERD_SLOTS[slotIndex % HERD_SLOTS.length];
  const coat: HorseCoatId = preferredCoat ?? pickRandom(ALL_HORSE_COATS);
  const visuals = HORSE_COAT_CONFIG[coat];
  const personalityId = pickRandom(ALL_HORSE_PERSONALITIES);
  const pMeta = PERSONALITY_META[personalityId];
  const availableNames = RANDOM_HORSE_NAMES.filter((n) => !excludedNames.has(n));
  const name = availableNames.length > 0 ? pickRandom(availableNames) : pickRandom(RANDOM_HORSE_NAMES);
  const coatLabel = pickRandom(visuals.coatLabels);
  const uid = `wild_${Date.now()}_${horseUidCounter++}`;
  const bio = `A moorland steed with ${visuals.coatFlair}. ${pMeta.traitNote}`;

  return {
    uid,
    slotIndex,
    name,
    coat,
    coatLabel,
    personalityId,
    personality: pMeta.label,
    bio,
    textureKey: visuals.textureKey,
    walkAnim: visuals.walkAnim,
    runAnim: visuals.runAnim,
    rearAnim: visuals.rearAnim,
    directionalTint: visuals.directionalTint,
    homeX: slot.homeX,
    homeY: slot.homeY,
    rounds: buildTamingRoundsForHorse(name, personalityId),
  };
}

export function buildFirstHorseTamingCutscene(horseName: string): CutscenePanel[] {
  return [
    {
      image: 'assets/backgrounds/cutscene_horse_taming.jpg',
      chapter: 'NEW BOND • WILD STEEDS OF THE MOORS',
      speaker: 'Brent Branwen',
      text:
        `Brent grins warmly as ${horseName} bows its head into his palm, letting out a soft, trusting whinny across the sunlit heather.\n\n` +
        `"Would you look at that, Path! No bridle needed—just patience, oatbread, and steady nerve. Feels like the whole road across Teyrnas just opened up!"`,
    },
    {
      image: 'assets/backgrounds/cutscene_horse_taming.jpg',
      chapter: 'NEW SKILL • THE HORSE WHISTLE',
      speaker: 'Path Dunning',
      text:
        `Path beams and tucks two fingers to his lips, showing Brent a clear moorland call.\n\n` +
        `"Now that we've earned a horse's trust, we can whistle whenever we're exploring on foot! Press [H]—or tap the new Whistle button in the top-right toolbar—and our bonded mounts will gallop straight to our side from anywhere in the overworld. Press [Space Bar] or interact with a mount to climb aboard or dismount."`,
    },
    {
      image: 'assets/backgrounds/cutscene_horse_taming.jpg',
      chapter: 'FELLOWSHIP ON HORSEBACK',
      speaker: 'Path Dunning',
      text:
        `Path glances out at the other wild horses grazing across the meadow.\n\n` +
        `"Best of all, Cutlass—every member of our party can bond with their own horse! You can assign a newly tamed horse to anyone in the fellowship, and anytime you want to swap mounts or release one back to the moors, just open the Party Menu [C]. Wild horses will always wander back to these meadows in time."`,
    },
  ];
}

function getMemberDisplayName(member: PartyMemberId): string {
  if (member === 'brent') return 'Brent';
  if (member === 'path') return 'Path';
  if (gameStore.isNickActiveInParty() || gameStore.getMount('sullivan')?.coat === 'barley') {
    return 'Nick';
  }
  return 'Sullivan';
}

export interface WildHorseActor {
  /** Non-null for roaming wild horses on the Southern Moors; null for parked party mounts */
  wildProfile: WildHorseProfile | null;
  /** Non-null for parked party mounts */
  ownerMember: PartyMemberId | null;
  mountData: {
    uid: string;
    name: string;
    coat: HorseCoatId;
    coatLabel: string;
    personality: string;
    textureKey: string;
    walkAnim: string;
    runAnim: string;
    rearAnim: string;
    homeX: number;
    homeY: number;
  };
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  tag: Phaser.GameObjects.Text;
  state: 'grazing' | 'walking' | 'running' | 'rearing' | 'parked' | 'summoned' | 'spooked' | 'retreating';
  timer: number;
  spookedCooldown: number;
  tamingTrust: number;
  hoofTimer: number;
  targetX: number;
  targetY: number;
  facingRight: boolean;
  interactiveId: string;
  rearAfterRetreat?: boolean;
}

export interface WildHorseHost {
  scene: Phaser.Scene;
  getPlayerPos: () => { x: number; y: number };
  isDialogueOpen: () => boolean;
  isBlockedForHorse: (x: number, y: number) => boolean;
  addInteractive: (inter: {
    id: string;
    x: number;
    y: number;
    radius: number;
    label: string;
    onInteract: () => void;
  }) => void;
  removeInteractive: (id: string) => void;
  onMountRequested: () => void;
  spawnSparkles: (x: number, y: number, color: number) => void;
}

export class WildHorseHerdController {
  private host: WildHorseHost;
  private actors: WildHorseActor[] = [];
  /** Persistent wild herd slots across rebuilds so wild horses keep their random traits until tamed/released */
  private wildSlots: Array<WildHorseProfile | null> = [];
  private slotRespawnTimers: number[] = [];

  constructor(host: WildHorseHost) {
    this.host = host;
    this.initWildSlots();
  }

  private getUsedNames(): Set<string> {
    const used = new Set<string>();
    for (const m of ['brent', 'path', 'sullivan'] as PartyMemberId[]) {
      const mount = gameStore.getMount(m);
      if (mount) used.add(mount.name);
    }
    for (const sm of gameStore.stabledMounts) {
      if (sm) used.add(sm.name);
    }
    for (const wp of this.wildSlots) {
      if (wp) used.add(wp.name);
    }
    return used;
  }

  private initWildSlots(): void {
    this.wildSlots = [];
    this.slotRespawnTimers = [];
    const used = this.getUsedNames();
    for (let i = 0; i < HERD_SLOTS.length; i++) {
      const profile = generateRandomWildHorse(i, used, HERD_SLOTS[i].defaultCoat);
      used.add(profile.name);
      this.wildSlots.push(profile);
      this.slotRespawnTimers.push(0);
    }
  }

  public getActiveWildCount(): number {
    return this.wildSlots.filter(Boolean).length;
  }

  public getPendingRespawnTimers(): number[] {
    return [...this.slotRespawnTimers];
  }

  public forceRespawnAllEmptySlots(): number {
    let spawned = 0;
    for (let i = 0; i < HERD_SLOTS.length; i++) {
      if (!this.wildSlots[i]) {
        this.spawnWildHorseInSlot(i);
        spawned += 1;
      }
    }
    return spawned;
  }

  private spawnWildHorseInSlot(slotIndex: number): void {
    const used = this.getUsedNames();
    const activeCoats = new Set(this.wildSlots.filter(Boolean).map((w) => w!.coat));
    const missingCoats = ALL_HORSE_COATS.filter((c) => !activeCoats.has(c));
    const preferredCoat =
      missingCoats.length > 0 && Math.random() < 0.7 ? pickRandom(missingCoats) : pickRandom(ALL_HORSE_COATS);
    const profile = generateRandomWildHorse(slotIndex, used, preferredCoat);
    this.wildSlots[slotIndex] = profile;
    this.slotRespawnTimers[slotIndex] = 0;
    const actor = this.createWildActor(profile);
    this.actors.push(actor);
    this.host.spawnSparkles(profile.homeX, profile.homeY - 48, 0xffe49c);
  }

  private createWildActor(profile: WildHorseProfile): WildHorseActor {
    const scene = this.host.scene;
    const sx = profile.homeX;
    const sy = profile.homeY;

    const shadow = scene.add
      .image(sx, sy - 2, 'ground_shadow')
      .setScale(1.42, 0.74)
      .setAlpha(0.46)
      .setDepth(sy - 2);
    const sprite = scene.add
      .sprite(sx, sy, profile.textureKey)
      .setOrigin(0.5, 0.94)
      .setScale(0.56)
      .setDepth(sy);
    const tag = scene.add
      .text(sx, sy - 136, `${profile.name} • Wild Horse`, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13px',
        color: '#f4ecd8',
        stroke: '#24140a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(sy + 4);

    const interactiveId = `wild_horse_${profile.uid}`;
    const actor: WildHorseActor = {
      wildProfile: profile,
      ownerMember: null,
      mountData: {
        uid: profile.uid,
        name: profile.name,
        coat: profile.coat,
        coatLabel: profile.coatLabel,
        personality: profile.personality,
        textureKey: profile.textureKey,
        walkAnim: profile.walkAnim,
        runAnim: profile.runAnim,
        rearAnim: profile.rearAnim,
        homeX: profile.homeX,
        homeY: profile.homeY,
      },
      sprite,
      shadow,
      tag,
      state: 'grazing',
      timer: Phaser.Math.FloatBetween(1.4, 3.8),
      spookedCooldown: 0,
      tamingTrust: 10,
      hoofTimer: 0,
      targetX: sx,
      targetY: sy,
      facingRight: true,
      interactiveId,
    };

    this.host.addInteractive({
      id: interactiveId,
      x: sx,
      y: sy,
      radius: 96,
      label: `Approach ${profile.name} (${profile.coatLabel})`,
      onInteract: () => this.onInteractHorse(actor),
    });

    return actor;
  }

  private applyActorScale(h: WildHorseActor): void {
    if (!h.sprite || !h.sprite.active) return;
    const hVis = getHorseCoatVisuals(h.mountData.coat);
    if (hVis.targetHeightSide) {
      const fh = h.sprite.frame?.realHeight || h.sprite.frame?.height || 512;
      const isLlewUnmounted =
        h.mountData.coat === 'sovereign' || h.mountData.coat === 'ironwood' || h.mountData.coat === 'cinder';
      const targetH = hVis.targetHeightSide * (isLlewUnmounted ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0);
      const s = getHorseScaleForHeight(h.sprite.texture.key, targetH, fh);
      h.sprite.setScale(s * (hVis.stockyScaleX ?? 1.0), s);
    } else if (h.mountData.coat === 'barley') {
      // barley_riding_side is 1024px (scale 0.281 -> ~288px), whereas barley-riding-walk/run-side frames are 512px
      const fh = h.sprite.frame?.realHeight || h.sprite.frame?.height || 512;
      h.sprite.setScale((0.281 * 1024) / Math.max(256, fh));
    }
  }

  private createParkedMountActor(member: PartyMemberId, mount: TamedMountData, idx: number): WildHorseActor {
    const scene = this.host.scene;
    const visuals = getHorseCoatVisuals(mount.coat);
    const playerPos = this.host.getPlayerPos();
    const sx = mount.pos?.x ?? playerPos.x + 64 + idx * 62;
    const sy = mount.pos?.y ?? playerPos.y + 12 + idx * 18;
    if (!mount.pos) {
      gameStore.setMountPos(member, { x: sx, y: sy });
    }

    const shadow = scene.add
      .image(sx, sy - 2, 'ground_shadow')
      .setScale(1.42, 0.74)
      .setAlpha(0.46)
      .setDepth(sy - 2);
    const sprite = scene.add
      .sprite(sx, sy, visuals.textureKey)
      .setOrigin(0.5, 0.94)
      .setDepth(sy);
    if (visuals.targetHeightSide) {
      const fh = sprite.frame?.realHeight || sprite.frame?.height || 512;
      const isLlewUnmounted =
        mount.coat === 'sovereign' || mount.coat === 'ironwood' || mount.coat === 'cinder';
      const targetH = visuals.targetHeightSide * (isLlewUnmounted ? UNMOUNTED_LLEW_HORSE_SCALE_MULT : 1.0);
      const s = getHorseScaleForHeight(sprite.texture.key, targetH, fh);
      sprite.setScale(s * (visuals.stockyScaleX ?? 1.0), s);
    } else {
      sprite.setScale(mount.coat === 'barley' ? 0.281 : 0.56);
    }
    const tag = scene.add
      .text(sx, sy - 136, mount.name, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '13px',
        color: '#ffe89c',
        stroke: '#24140a',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(sy + 4);

    const interactiveId = `owned_mount_${member}`;
    const actor: WildHorseActor = {
      wildProfile: null,
      ownerMember: member,
      mountData: {
        uid: mount.uid,
        name: mount.name,
        coat: mount.coat,
        coatLabel: mount.coatLabel,
        personality: mount.personality,
        textureKey: visuals.textureKey,
        walkAnim: visuals.walkAnim,
        runAnim: visuals.runAnim,
        rearAnim: visuals.rearAnim,
        homeX: sx,
        homeY: sy,
      },
      sprite,
      shadow,
      tag,
      state: 'parked',
      timer: Phaser.Math.FloatBetween(4.0, 8.5),
      spookedCooldown: 0,
      tamingTrust: 100,
      hoofTimer: 0,
      targetX: sx,
      targetY: sy,
      facingRight: true,
      interactiveId,
    };

    this.host.addInteractive({
      id: interactiveId,
      x: sx,
      y: sy,
      radius: 96,
      label: `Ride ${mount.name}`,
      onInteract: () => this.onInteractHorse(actor),
    });

    return actor;
  }

  public buildHerd(): void {
    this.clearActors();

    // 1. Spawn roaming wild horses for all populated herd slots
    for (let i = 0; i < this.wildSlots.length; i++) {
      const profile = this.wildSlots[i];
      if (!profile) continue;
      this.actors.push(this.createWildActor(profile));
    }

    // 2. Spawn parked party mounts when not currently mounted
    if (!gameStore.mounted) {
      const mountedMembers = gameStore.getMountedMembers();
      mountedMembers.forEach((member, idx) => {
        const mount = gameStore.getMount(member);
        if (!mount) return;
        this.actors.push(this.createParkedMountActor(member, mount, idx));
      });
    }
  }

  public summonOwnedHorses(playerX: number, playerY: number, facingRight: boolean): number {
    const scene = this.host.scene;
    const owned = this.actors.filter((h) => h.sprite.active && h.ownerMember !== null);
    if (owned.length === 0) return 0;

    owned.forEach((h, idx) => {
      const sideSign = facingRight ? -1 : 1;
      let destX = Phaser.Math.Clamp(playerX + sideSign * (84 + idx * 82), 110, 33490);
      let destY = Phaser.Math.Clamp(playerY + 10 + (idx - 0.5) * 26, -2520, 6680);
      if (this.host.isBlockedForHorse(destX, destY)) {
        destX = Phaser.Math.Clamp(playerX - sideSign * (76 + idx * 68), 110, 33490);
        destY = Phaser.Math.Clamp(playerY + 16 + idx * 20, -2520, 6680);
      }
      if (this.host.isBlockedForHorse(destX, destY)) {
        destX = playerX + (idx - 1) * 44;
        destY = playerY + 22 + idx * 14;
      }

      const distToDest = Math.hypot(destX - h.sprite.x, destY - h.sprite.y);
      if (distToDest > 820) {
        const fromAng = Math.atan2(h.sprite.y - destY, h.sprite.x - destX);
        const stageDist = 540 + idx * 84;
        const stageX = Phaser.Math.Clamp(destX + Math.cos(fromAng) * stageDist, 100, 33500);
        const stageY = Phaser.Math.Clamp(destY + Math.sin(fromAng) * stageDist, -2540, 6700);
        h.sprite.setPosition(stageX, stageY).setDepth(stageY);
        h.shadow.setPosition(stageX, stageY - 2).setDepth(stageY - 2);
        h.tag.setPosition(stageX, stageY - 136).setDepth(stageY + 4);
      }

      h.state = 'summoned';
      h.targetX = destX;
      h.targetY = destY;
      h.timer = 6.5;
      h.hoofTimer = 0.08;
      h.facingRight = destX >= h.sprite.x;
      h.sprite.setFlipX(!h.facingRight);
      if (scene.anims.exists(h.mountData.runAnim)) {
        h.sprite.play(h.mountData.runAnim);
        this.applyActorScale(h);
      }
    });

    return owned.length;
  }

  public trotOwnedHorsesAway(anchorX: number, anchorY: number, minDist = 235, rearOnFinish = false): number {
    const scene = this.host.scene;
    const owned = this.actors.filter((h) => h.sprite.active && h.ownerMember !== null);
    if (owned.length === 0) return 0;

    let movedCount = 0;
    const fallbackAngles = [-2.45, -0.72, 0.58];
    const angleOffsets = [0, 0.55, -0.55, 1.15, -1.15, 2.2, -2.2, Math.PI];

    owned.forEach((h, idx) => {
      const dx = h.sprite.x - anchorX;
      const dy = h.sprite.y - anchorY;
      const curDist = Math.hypot(dx, dy);
      if (curDist >= minDist) return;

      const fanOffset = (idx - (owned.length - 1) / 2) * 0.58;
      const baseAng = curDist > 12 ? Math.atan2(dy, dx) + fanOffset : fallbackAngles[idx % fallbackAngles.length];
      const desiredDist = minDist + idx * 32;

      let destX = h.sprite.x;
      let destY = h.sprite.y;
      let found = false;
      for (const off of angleOffsets) {
        const ang = baseAng + off;
        const cx = Phaser.Math.Clamp(anchorX + Math.cos(ang) * desiredDist, 110, 33490);
        const cy = Phaser.Math.Clamp(anchorY + Math.sin(ang) * desiredDist, -2520, 6680);
        if (!this.host.isBlockedForHorse(cx, cy)) {
          destX = cx;
          destY = cy;
          found = true;
          break;
        }
      }
      if (!found) {
        destX = Phaser.Math.Clamp(anchorX + Math.cos(baseAng) * (minDist * 0.8), 110, 33490);
        destY = Phaser.Math.Clamp(anchorY + Math.sin(baseAng) * (minDist * 0.8), -2520, 6680);
      }

      h.state = 'retreating';
      h.rearAfterRetreat = rearOnFinish;
      h.targetX = destX;
      h.targetY = destY;
      h.timer = 3.2;
      h.hoofTimer = 0.08;
      h.facingRight = destX >= h.sprite.x;
      h.sprite.setFlipX(!h.facingRight);
      if (scene.anims.exists(h.mountData.walkAnim)) {
        h.sprite.play(h.mountData.walkAnim);
      }
      movedCount += 1;
    });

    return movedCount;
  }

  public teleportOwnedHorsesNear(
    anchorX: number,
    anchorY: number,
    isRoadOrBlocked: (x: number, y: number, roadPad?: number) => boolean
  ): { x: number; y: number }[] {
    const mountedMembers = gameStore.getMountedMembers();
    if (mountedMembers.length === 0) return [];

    const placed: { x: number; y: number }[] = [];
    const radii = [128, 168, 212, 260, 315, 380];
    const preferredAngles = [
      -2.35, -0.78, 2.35, 0.78, -Math.PI, 0, -1.57, 1.57,
      -2.75, -0.38, 2.75, 0.38, -1.96, -1.18, 1.96, 1.18,
    ];

    const findCleanMountSpot = (idx: number): { x: number; y: number } => {
      const tooCloseToOther = (cx: number, cy: number) =>
        placed.some((p) => Math.hypot(cx - p.x, cy - p.y) < 82);

      // Pass 1: clean off-road spot with comfortable road padding + off all obstacles
      for (const r of radii) {
        for (let i = 0; i < preferredAngles.length; i++) {
          const ang = preferredAngles[(i + idx * 3) % preferredAngles.length];
          const cx = Phaser.Math.Clamp(Math.round(anchorX + Math.cos(ang) * r), 120, 33480);
          const cy = Phaser.Math.Clamp(Math.round(anchorY + Math.sin(ang) * r), -2500, 6660);
          if (!tooCloseToOther(cx, cy) && !isRoadOrBlocked(cx, cy, 26) && !this.host.isBlockedForHorse(cx, cy)) {
            return { x: cx, y: cy };
          }
        }
      }

      // Pass 2: tighter road clearance, still off obstacles
      for (const r of radii) {
        for (let i = 0; i < preferredAngles.length; i++) {
          const ang = preferredAngles[(i + idx * 3) % preferredAngles.length];
          const cx = Phaser.Math.Clamp(Math.round(anchorX + Math.cos(ang) * r), 120, 33480);
          const cy = Phaser.Math.Clamp(Math.round(anchorY + Math.sin(ang) * r), -2500, 6660);
          if (!tooCloseToOther(cx, cy) && !isRoadOrBlocked(cx, cy, 6) && !this.host.isBlockedForHorse(cx, cy)) {
            return { x: cx, y: cy };
          }
        }
      }

      // Pass 3: any non-blocked spot near destination
      for (const r of radii) {
        for (let i = 0; i < preferredAngles.length; i++) {
          const ang = preferredAngles[(i + idx * 3) % preferredAngles.length];
          const cx = Phaser.Math.Clamp(Math.round(anchorX + Math.cos(ang) * r), 120, 33480);
          const cy = Phaser.Math.Clamp(Math.round(anchorY + Math.sin(ang) * r), -2500, 6660);
          if (!tooCloseToOther(cx, cy) && !this.host.isBlockedForHorse(cx, cy)) {
            return { x: cx, y: cy };
          }
        }
      }

      return {
        x: Phaser.Math.Clamp(Math.round(anchorX + 115 + idx * 78), 120, 33480),
        y: Phaser.Math.Clamp(Math.round(anchorY + 24 + idx * 18), -2500, 6660),
      };
    };

    mountedMembers.forEach((member, idx) => {
      const spot = findCleanMountSpot(idx);
      placed.push(spot);
      gameStore.setMountPos(member, spot);

      const actor = this.actors.find((h) => h.sprite.active && h.ownerMember === member);
      if (actor) {
        actor.rearAfterRetreat = false;
        actor.state = 'parked';
        actor.timer = Phaser.Math.FloatBetween(6.0, 10.5);
        actor.targetX = spot.x;
        actor.targetY = spot.y;
        actor.mountData.homeX = spot.x;
        actor.mountData.homeY = spot.y;
        actor.facingRight = anchorX >= spot.x;
        actor.sprite.anims.stop();
        actor.sprite.setTexture(actor.mountData.textureKey);
        actor.sprite.setFlipX(!actor.facingRight);
        actor.sprite.setPosition(spot.x, spot.y).setDepth(spot.y);
        actor.shadow.setPosition(spot.x, spot.y - 2).setDepth(spot.y - 2);
        actor.tag.setPosition(spot.x, spot.y - 136).setDepth(spot.y + 4);
        this.host.removeInteractive(actor.interactiveId);
        this.host.addInteractive({
          id: actor.interactiveId,
          x: spot.x,
          y: spot.y,
          radius: 96,
          label: `Ride ${actor.mountData.name}`,
          onInteract: () => this.onInteractHorse(actor),
        });
      }
    });

    // If any owned mount actor wasn't built yet (e.g. edge case), rebuild cleanly from updated positions
    const activeOwnedCount = this.actors.filter((h) => h.sprite.active && h.ownerMember !== null).length;
    if (!gameStore.mounted && activeOwnedCount < mountedMembers.length) {
      this.buildHerd();
    }

    return placed;
  }

  private stepRetreatingHorse(h: WildHorseActor, dt: number): void {
    const dx = h.targetX - h.sprite.x;
    const dy = h.targetY - h.sprite.y;
    const dist = Math.hypot(dx, dy);
    h.timer -= dt;
    h.hoofTimer -= dt;
    if (h.hoofTimer <= 0) {
      h.hoofTimer = 0.24;
      audioManager.playHorseHoofbeat(0, 0.28, 0.94 + Math.random() * 0.1);
    }

    const finalizePark = (finalX: number, finalY: number) => {
      const scene = this.host.scene;
      const shouldRear = Boolean(h.rearAfterRetreat);
      h.rearAfterRetreat = false;
      h.sprite.setPosition(finalX, finalY).setDepth(finalY);
      h.shadow.setPosition(finalX, finalY - 2).setDepth(finalY - 2);
      h.tag.setPosition(finalX, finalY - 136).setDepth(finalY + 4);
      h.sprite.anims.stop();
      if (shouldRear && scene.anims.exists(h.mountData.rearAnim)) {
        audioManager.playSfx('horse_nicker');
        h.sprite.play(h.mountData.rearAnim);
        this.applyActorScale(h);
        h.sprite.once('animationcomplete', () => {
          if (h.sprite.active && h.state === 'parked') {
            h.sprite.setTexture(h.mountData.textureKey);
            this.applyActorScale(h);
          }
        });
      } else {
        h.sprite.setTexture(h.mountData.textureKey);
        this.applyActorScale(h);
      }
      h.state = 'parked';
      h.timer = Phaser.Math.FloatBetween(6.0, 10.5);
      if (h.ownerMember) {
        gameStore.setMountPos(h.ownerMember, { x: finalX, y: finalY });
      }
      this.host.removeInteractive(h.interactiveId);
      this.host.addInteractive({
        id: h.interactiveId,
        x: finalX,
        y: finalY,
        radius: 96,
        label: `Ride ${h.mountData.name}`,
        onInteract: () => this.onInteractHorse(h),
      });
    };

    if (dist <= 16 || h.timer <= 0) {
      finalizePark(dist <= 16 ? h.targetX : h.sprite.x, dist <= 16 ? h.targetY : h.sprite.y);
      return;
    }

    const speed = 185;
    const step = Math.min(dist, speed * dt);
    const nx = h.sprite.x + (dx / dist) * step;
    const ny = h.sprite.y + (dy / dist) * step;
    if (this.host.isBlockedForHorse(nx, ny)) {
      finalizePark(h.sprite.x, h.sprite.y);
      return;
    }

    h.sprite.setPosition(nx, ny).setDepth(ny);
    h.facingRight = dx >= 0;
    h.sprite.setFlipX(!h.facingRight);
    h.shadow.setPosition(nx, ny - 2).setDepth(ny - 2);
    h.tag.setPosition(nx, ny - 136).setDepth(ny + 4);
    if (h.ownerMember) {
      gameStore.setMountPos(h.ownerMember, { x: nx, y: ny });
    }
    this.host.removeInteractive(h.interactiveId);
    this.host.addInteractive({
      id: h.interactiveId,
      x: nx,
      y: ny,
      radius: 96,
      label: `Ride ${h.mountData.name}`,
      onInteract: () => this.onInteractHorse(h),
    });
  }

  public updateRetreatingHorses(dt: number): void {
    for (const h of this.actors) {
      if (!h.sprite.active || h.state !== 'retreating') continue;
      this.stepRetreatingHorse(h, dt);
    }
  }

  private removeWildHorseAndScheduleRespawn(actor: WildHorseActor): void {
    const slotIdx = actor.wildProfile?.slotIndex ?? -1;
    if (slotIdx >= 0 && slotIdx < this.wildSlots.length) {
      this.wildSlots[slotIdx] = null;
      this.slotRespawnTimers[slotIdx] = HORSE_RESPAWN_COOLDOWN_SEC;
    }
    this.host.removeInteractive(actor.interactiveId);
    actor.sprite.destroy();
    actor.shadow.destroy();
    actor.tag.destroy();
    this.actors = this.actors.filter((a) => a !== actor);
  }

  private onInteractHorse(actor: WildHorseActor): void {
    if (actor.ownerMember !== null) {
      this.host.onMountRequested();
      return;
    }

    const p = actor.wildProfile;
    if (!p) return;

    if (!gameStore.canTameWildHorses()) {
      audioManager.playSfx('click');
      const pemAbsent = gameStore.isPembertonAbsent();
      gameEvents.emit('ui:show-dialogue', {
        speaker: `${p.name} • Wild Horse`,
        portrait: pemAbsent ? 'orion' : 'pemberton',
        speakerTone: 'llew',
        noAutoSplit: true,
        body: pemAbsent
          ? `${p.name} regards Orion and Hawke from the tall grass, ears flicking warily.\n\n` +
            `Orion lowers his hand with a quiet nod: "Easy there. Ironwood and Cinder are more than enough to carry the two of us—let the wild herd run free."`
          : `${p.name} regards the Llew brothers from the tall grass, ears flicking warily.\n\n` +
            `Pemberton lifts a gloved hand with aristocratic poise: "Leave the wild herd be. Sovereign, Ironwood, and Cinder are House Llew's finest steeds—we have no need to break moorland strays."`,
        actions: [
          {
            label: 'Leave It Be',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (gameStore.mounted) {
      audioManager.playSfx('click');
      gameEvents.emit('ui:show-dialogue', {
        speaker: `${p.name} • Wild Horse`,
        portrait: 'duo',
        speakerTone: 'neutral',
        body:
          `${p.name} tosses its head and sidesteps warily as your mount approaches.\n\n` +
          `Dismount first (press [Space Bar]) before approaching on foot to tame another wild horse!`,
        actions: [
          {
            label: 'Understood',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    if (actor.spookedCooldown > 0) {
      audioManager.playSfx('click');
      const secs = Math.max(1, Math.ceil(actor.spookedCooldown));
      gameEvents.emit('ui:show-dialogue', {
        speaker: `${p.name} • Spooked Wild Horse`,
        portrait: 'duo',
        speakerTone: 'neutral',
        body:
          `${p.name} is still skittish from your last attempt, ears pinned back and hooves stamping in the heather.\n\n` +
          `Give the horse a moment to settle down (${secs}s remaining) before approaching again!`,
        actions: [
          {
            label: 'Give It Space',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    audioManager.playSfx('horse_nicker');
    const startingTrust = Phaser.Math.Clamp(actor.tamingTrust ?? 10, 10, 100);
    const resumeNote =
      startingTrust > 10
        ? `\n✦ ${p.name} remembers your earlier gentleness (${startingTrust}% trust carried over).`
        : '';
    this.openTamingRound(
      actor,
      0,
      startingTrust,
      2,
      `${p.name} (${p.coatLabel} — ${p.personality})\n${p.bio}${resumeNote}`
    );
  }

  private openTamingRound(
    actor: WildHorseActor,
    roundIdx: number,
    trust: number,
    hearts: number,
    introNote: string
  ): void {
    const p = actor.wildProfile;
    if (!p) return;
    const maxHearts = 2;
    const clampedTrust = Phaser.Math.Clamp(trust, 0, 100);
    const clampedHearts = Phaser.Math.Clamp(hearts, 0, maxHearts);

    // Win condition: trust reached 100% (or completed all rounds with hearts left and high trust >= 80%)
    const trustWon =
      clampedHearts > 0 && (clampedTrust >= 100 || (roundIdx >= p.rounds.length && clampedTrust >= 80));

    if (trustWon) {
      actor.tamingTrust = 100;
      this.host.spawnSparkles(actor.sprite.x, actor.sprite.y - 54, 0xffe48c);
      audioManager.playSfx('victory');
      audioManager.playSfx('horse_nicker');

      if (!gameStore.horseTamingCutsceneSeen) {
        gameStore.horseTamingCutsceneSeen = true;
        void gameStore.saveNow();
        gameEvents.emit('ui:close-dialogue');
        gameEvents.emit('ui:play-cutscene', {
          panels: buildFirstHorseTamingCutscene(p.name),
          finishLabel: 'Assign Horse',
          onComplete: () => {
            this.openAssignmentPrompt(actor, introNote);
          },
        });
      } else {
        this.openAssignmentPrompt(actor, introNote);
      }
      return;
    }

    // Spook ONLY when the player runs out of hearts — never reset trust to 0!
    if (clampedHearts <= 0) {
      const preservedTrust = Phaser.Math.Clamp(Math.max(actor.tamingTrust, clampedTrust, 10), 10, 95);
      actor.tamingTrust = preservedTrust;

      const playerPos = this.host.getPlayerPos();
      const awayAng =
        Math.atan2(actor.sprite.y - playerPos.y, actor.sprite.x - playerPos.x) + Phaser.Math.FloatBetween(-0.45, 0.45);
      actor.state = 'spooked';
      actor.timer = 2.1;
      actor.spookedCooldown = 15;
      actor.targetX = Phaser.Math.Clamp(actor.sprite.x + Math.cos(awayAng) * 440, 24400, 28600);
      actor.targetY = Phaser.Math.Clamp(actor.sprite.y + Math.sin(awayAng) * 300, 3400, 4750);
      actor.facingRight = actor.targetX >= actor.sprite.x;
      actor.sprite.setFlipX(!actor.facingRight);
      if (this.host.scene.anims.exists(p.runAnim)) {
        actor.sprite.play(p.runAnim);
      }
      audioManager.playSfx('flee');

      const failReason = `💔 Out of Hearts! ${p.name} is spooked and bolts across the moor—but remembers your earlier kindness (${preservedTrust}% trust preserved)!`;

      gameEvents.emit('ui:show-dialogue', {
        speaker: `${p.name} • Spooked!`,
        portrait: 'duo',
        speakerTone: 'neutral',
        body:
          `${introNote}\n\n` +
          `${failReason}\n\n` +
          `Let ${p.name} calm down for ~15 seconds before approaching again to continue from ${preservedTrust}% trust.`,
        actions: [
          {
            label: 'Let the Horse Settle',
            primary: true,
            onClick: () => {
              audioManager.playSfx('click');
              gameEvents.emit('ui:close-dialogue');
            },
          },
        ],
      } as DialoguePayload);
      return;
    }

    // Persist highest earned trust while still in progress
    actor.tamingTrust = Math.max(actor.tamingTrust, clampedTrust);

    const round = p.rounds[roundIdx % p.rounds.length];
    const displayRound = Math.min(roundIdx + 1, p.rounds.length);
    const barFilled = Math.round(clampedTrust / 10);
    const barStr = '◆'.repeat(Math.max(1, Math.min(10, barFilled))) + '◇'.repeat(Math.max(0, 10 - barFilled));
    const heartsStr = '♥'.repeat(clampedHearts) + '♡'.repeat(maxHearts - clampedHearts);

    const shuffledOptions = [...round.options];
    for (let i = shuffledOptions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledOptions[i], shuffledOptions[j]] = [shuffledOptions[j], shuffledOptions[i]];
    }

    const actions: DialoguePayload['actions'] = shuffledOptions.map((opt) => ({
      label: opt.label,
      onClick: () => {
        const isMistake = opt.trustDelta < 0;
        const nextTrust = isMistake
          ? Math.max(10, clampedTrust + opt.trustDelta)
          : Math.min(100, clampedTrust + opt.trustDelta);
        const nextHearts = isMistake ? clampedHearts - 1 : clampedHearts;
        let reactionNote = opt.reaction;
        if (isMistake) {
          audioManager.playSfx('flee');
          reactionNote = `${opt.reaction}\n(💔 -1 Heart!${nextHearts > 0 ? ' Careful—one more misstep will spook the horse!' : ''})`;
        } else {
          actor.tamingTrust = Math.max(actor.tamingTrust, nextTrust);
          if (opt.trustDelta >= 30) {
            audioManager.playSfx('horse_nicker');
            this.host.spawnSparkles(actor.sprite.x, actor.sprite.y - 52, 0xffe49c);
          } else {
            audioManager.playSfx('click');
          }
        }
        this.openTamingRound(actor, roundIdx + 1, nextTrust, nextHearts, reactionNote);
      },
    }));

    actions.push({
      label: 'Step Back Gently',
      onClick: () => {
        actor.tamingTrust = Math.max(actor.tamingTrust, clampedTrust);
        audioManager.playSfx('click');
        gameEvents.emit('ui:close-dialogue');
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Horse Taming • ${p.name} (${p.personality})`,
      portrait: 'duo',
      speakerTone: 'path',
      body:
        `${introNote}\n\n` +
        `Hearts: ${heartsStr} (${clampedHearts}/${maxHearts})  •  Trust: [${barStr}] ${clampedTrust}% (Round ${displayRound}/${p.rounds.length})\n\n` +
        `${round.cue}`,
      actions,
    } as DialoguePayload);
  }

  private openAssignmentPrompt(actor: WildHorseActor, note?: string): void {
    const p = actor.wildProfile;
    if (!p) return;

    const activeMembers = gameStore.getActivePartyMembers();
    const actions: DialoguePayload['actions'] = [];

    for (const member of activeMembers) {
      const memberName = getMemberDisplayName(member);
      const existing = gameStore.getMount(member);
      actions.push({
        label: existing
          ? `Assign to ${memberName} (Currently: ${existing.name})`
          : `Assign to ${memberName}`,
        primary: !existing && actions.every((a) => !a.primary),
        onClick: () => {
          audioManager.playSfx('click');
          if (existing) {
            this.openReplaceMountConfirm(actor, member, existing);
          } else {
            this.finalizeHorseAssignment(actor, member);
          }
        },
      });
    }

    actions.push({
      label: `Release ${p.name} Back to the Wild`,
      onClick: () => {
        audioManager.playSfx('horse_nicker');
        if (actor.sprite.active) {
          this.host.spawnSparkles(actor.sprite.x, actor.sprite.y - 48, 0xd8ecff);
        }
        this.removeWildHorseAndScheduleRespawn(actor);
        gameEvents.emit('ui:close-dialogue');
      },
    });

    const summaryLines = activeMembers.map((m) => {
      const existing = gameStore.getMount(m);
      return `• ${getMemberDisplayName(m)}: ${existing ? `${existing.name} (${existing.coatLabel})` : 'No mount yet'}`;
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Assign New Mount • ${p.name} (${p.coatLabel})`,
      portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
      speakerTone: 'path',
      body:
        `${note ? `${note}\n\n` : ''}` +
        `✦ Trust: 100% — ${p.name} (${p.personality}) is ready to join your fellowship!\n` +
        `${p.bio}\n\n` +
        `Who should bond with ${p.name}?\n` +
        `${summaryLines.join('\n')}`,
      actions,
    } as DialoguePayload);
  }

  private openReplaceMountConfirm(
    actor: WildHorseActor,
    targetMember: PartyMemberId,
    existing: TamedMountData
  ): void {
    const p = actor.wildProfile;
    if (!p) return;
    const memberName = getMemberDisplayName(targetMember);
    const otherUnmounted = gameStore
      .getActivePartyMembers()
      .filter((m) => m !== targetMember && !gameStore.getMount(m));

    const actions: DialoguePayload['actions'] = [];

    for (const other of otherUnmounted) {
      const otherName = getMemberDisplayName(other);
      actions.push({
        label: `Move ${existing.name} to ${otherName} & Give ${p.name} to ${memberName}`,
        primary: actions.length === 0,
        onClick: () => {
          gameStore.assignMount(other, existing);
          this.finalizeHorseAssignment(actor, targetMember);
        },
      });
    }

    actions.push({
      label: `Release ${existing.name} & Bond ${p.name} to ${memberName}`,
      primary: actions.length === 0,
      onClick: () => {
        this.finalizeHorseAssignment(actor, targetMember);
      },
    });

    actions.push({
      label: 'Back to Party Selection',
      onClick: () => {
        audioManager.playSfx('click');
        this.openAssignmentPrompt(actor);
      },
    });

    gameEvents.emit('ui:show-dialogue', {
      speaker: `Replace ${memberName}'s Mount?`,
      portrait: targetMember,
      speakerTone: targetMember,
      body:
        `${memberName} is already bonded with ${existing.name} (${existing.coatLabel} — ${existing.personality}).\n\n` +
        `Would you like to replace ${existing.name} with ${p.name}, or transfer ${existing.name} to another companion?`,
      actions,
    } as DialoguePayload);
  }

  private finalizeHorseAssignment(actor: WildHorseActor, member: PartyMemberId): void {
    const p = actor.wildProfile;
    if (!p) return;
    audioManager.playSfx('horse_nicker');

    const mountPos = actor.sprite.active
      ? { x: Math.round(actor.sprite.x), y: Math.round(actor.sprite.y) }
      : { ...this.host.getPlayerPos() };

    const tamed: TamedMountData = {
      uid: p.uid,
      name: p.name,
      coat: p.coat,
      coatLabel: p.coatLabel,
      personalityId: p.personalityId,
      personality: p.personality,
      bio: p.bio,
      pos: mountPos,
    };

    this.removeWildHorseAndScheduleRespawn(actor);
    gameStore.assignMount(member, tamed);
    gameEvents.emit('ui:close-dialogue');
    this.host.onMountRequested();
  }

  public update(dt: number): void {
    // Advance wild horse respawn timers even while riding around the moors (paused during dialogue)
    if (this.host.isDialogueOpen()) return;
    const scene = this.host.scene;

    for (let i = 0; i < this.slotRespawnTimers.length; i++) {
      if (!this.wildSlots[i] && this.slotRespawnTimers[i] > 0) {
        this.slotRespawnTimers[i] = Math.max(0, this.slotRespawnTimers[i] - dt);
        if (this.slotRespawnTimers[i] <= 0) {
          this.spawnWildHorseInSlot(i);
        }
      }
    }

    for (const h of this.actors) {
      if (!h.sprite.active) continue;
      this.applyActorScale(h);

      if (h.spookedCooldown > 0 && h.wildProfile) {
        h.spookedCooldown = Math.max(0, h.spookedCooldown - dt);
        const secs = Math.ceil(h.spookedCooldown);
        if (secs > 0) {
          const spookText = `${h.mountData.name} • Spooked (${secs}s)`;
          if (h.tag.text !== spookText) {
            h.tag.setText(spookText).setColor('#ffb399');
          }
        } else {
          h.tag.setText(`${h.mountData.name} • Wild Horse`).setColor('#f4ecd8');
        }
      }

      if (h.state === 'summoned') {
        const dx = h.targetX - h.sprite.x;
        const dy = h.targetY - h.sprite.y;
        const dist = Math.hypot(dx, dy);
        h.timer -= dt;
        h.hoofTimer -= dt;
        if (h.hoofTimer <= 0) {
          h.hoofTimer = 0.16;
          audioManager.playHorseHoofbeat(0, 0.42, 0.95 + Math.random() * 0.12);
        }

        if (dist <= 22 || h.timer <= 0) {
          const finalX = dist <= 22 ? h.targetX : h.sprite.x;
          const finalY = dist <= 22 ? h.targetY : h.sprite.y;
          h.sprite.setPosition(finalX, finalY).setDepth(finalY);
          h.shadow.setPosition(finalX, finalY - 2).setDepth(finalY - 2);
          h.tag.setPosition(finalX, finalY - 136).setDepth(finalY + 4);
          h.sprite.anims.stop();
          h.sprite.setTexture(h.mountData.textureKey);
          this.applyActorScale(h);
          h.state = 'parked';
          h.timer = Phaser.Math.FloatBetween(6.0, 10.5);

          if (h.ownerMember) {
            gameStore.setMountPos(h.ownerMember, { x: finalX, y: finalY });
          }
          this.host.removeInteractive(h.interactiveId);
          this.host.addInteractive({
            id: h.interactiveId,
            x: finalX,
            y: finalY,
            radius: 96,
            label: `Ride ${h.mountData.name}`,
            onInteract: () => this.onInteractHorse(h),
          });
          this.host.spawnSparkles(finalX, finalY - 48, 0xffe49c);
          continue;
        }

        const speed = 460;
        const step = Math.min(dist, speed * dt);
        const nx = h.sprite.x + (dx / dist) * step;
        const ny = h.sprite.y + (dy / dist) * step;
        h.sprite.setPosition(nx, ny).setDepth(ny);
        h.facingRight = dx >= 0;
        h.sprite.setFlipX(!h.facingRight);
        h.shadow.setPosition(nx, ny - 2).setDepth(ny - 2);
        h.tag.setPosition(nx, ny - 136).setDepth(ny + 4);
        this.host.removeInteractive(h.interactiveId);
        this.host.addInteractive({
          id: h.interactiveId,
          x: nx,
          y: ny,
          radius: 96,
          label: `Ride ${h.mountData.name}`,
          onInteract: () => this.onInteractHorse(h),
        });
        continue;
      }

      if (h.state === 'retreating') {
        this.stepRetreatingHorse(h, dt);
        continue;
      }

      if (h.state === 'parked') {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.timer = Phaser.Math.FloatBetween(6.5, 11.5);
          if (Math.random() < 0.22 && scene.anims.exists(h.mountData.rearAnim)) {
            h.sprite.play(h.mountData.rearAnim);
            this.applyActorScale(h);
            h.sprite.once('animationcomplete', () => {
              if (h.sprite.active && h.state === 'parked') {
                h.sprite.setTexture(h.mountData.textureKey);
                this.applyActorScale(h);
              }
            });
          }
        }
        continue;
      }

      if (h.state === 'rearing') {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 'grazing';
          h.timer = Phaser.Math.FloatBetween(2.2, 4.5);
          h.sprite.anims.stop();
          h.sprite.setTexture(h.mountData.textureKey);
          this.applyActorScale(h);
        }
        continue;
      }

      if (h.state === 'grazing') {
        h.timer -= dt;
        if (h.sprite.anims.isPlaying) {
          h.sprite.anims.stop();
          h.sprite.setTexture(h.mountData.textureKey);
        }
        if (h.timer <= 0) {
          const roll = Math.random();
          if (roll < 0.22 && scene.anims.exists(h.mountData.rearAnim)) {
            h.state = 'rearing';
            h.timer = 2.4;
            h.sprite.play(h.mountData.rearAnim);
            this.playRearNeighIfNearby(h);
          } else {
            const isRun = roll > 0.68;
            h.state = isRun ? 'running' : 'walking';
            const radiusX = isRun ? 520 : 320;
            const radiusY = isRun ? 320 : 210;
            const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
            const tx = Phaser.Math.Clamp(h.mountData.homeX + Math.cos(ang) * radiusX, 24400, 28600);
            const ty = Phaser.Math.Clamp(h.mountData.homeY + Math.sin(ang) * radiusY, 3400, 4750);
            h.targetX = tx;
            h.targetY = ty;
            h.timer = isRun ? Phaser.Math.FloatBetween(2.2, 3.8) : Phaser.Math.FloatBetween(3.0, 5.5);
            const animKey = isRun ? h.mountData.runAnim : h.mountData.walkAnim;
            if (scene.anims.exists(animKey)) {
              h.sprite.play(animKey);
            }
          }
        }
        continue;
      }

      const speed = h.state === 'spooked' ? 285 : h.state === 'running' ? 195 : 88;
      const dx = h.targetX - h.sprite.x;
      const dy = h.targetY - h.sprite.y;
      const dist = Math.hypot(dx, dy);
      h.timer -= dt;

      if (dist < 14 || h.timer <= 0) {
        h.state = 'grazing';
        h.timer = Phaser.Math.FloatBetween(2.0, 4.6);
        h.sprite.anims.stop();
        h.sprite.setTexture(h.mountData.textureKey);
        continue;
      }

      const step = Math.min(dist, speed * dt);
      const nx = h.sprite.x + (dx / dist) * step;
      const ny = h.sprite.y + (dy / dist) * step;
      if (!this.host.isBlockedForHorse(nx, ny)) {
        h.sprite.setPosition(nx, ny);
        h.facingRight = dx >= 0;
        h.sprite.setFlipX(!h.facingRight);
        h.sprite.setDepth(ny);
        h.shadow.setPosition(nx, ny - 2).setDepth(ny - 2);
        h.tag.setPosition(nx, ny - 136).setDepth(ny + 4);
        this.host.removeInteractive(h.interactiveId);
        this.host.addInteractive({
          id: h.interactiveId,
          x: nx,
          y: ny,
          radius: 96,
          label:
            h.spookedCooldown > 0
              ? `${h.mountData.name} (Spooked — Wait ${Math.ceil(h.spookedCooldown)}s)`
              : `Approach ${h.mountData.name} (${h.mountData.coatLabel})`,
          onInteract: () => this.onInteractHorse(h),
        });
      } else {
        h.state = 'grazing';
        h.timer = 1.5;
      }
    }
  }

  private playRearNeighIfNearby(actor: WildHorseActor): void {
    if (!actor.wildProfile || !actor.sprite.active) return;
    const playerPos = this.host.getPlayerPos();
    const dx = actor.sprite.x - playerPos.x;
    const dy = actor.sprite.y - playerPos.y;
    const dist = Math.hypot(dx, dy);
    const maxAudibleDist = 760;
    if (dist > maxAudibleDist) return;

    const view = this.host.scene.cameras?.main?.worldView;
    if (view && view.width > 0 && view.height > 0) {
      const margin = 160;
      const inOrNearView =
        actor.sprite.x >= view.x - margin &&
        actor.sprite.x <= view.x + view.width + margin &&
        actor.sprite.y >= view.y - margin &&
        actor.sprite.y <= view.y + view.height + margin;
      if (!inOrNearView) return;
    }

    const proximity = Phaser.Math.Clamp(1 - dist / maxAudibleDist, 0, 1);
    const pan = Phaser.Math.Clamp(dx / 520, -0.75, 0.75);
    audioManager.playHorseNeigh(pan, proximity);
  }

  private clearActors(): void {
    for (const h of this.actors) {
      this.host.removeInteractive(h.interactiveId);
      h.sprite.destroy();
      h.shadow.destroy();
      h.tag.destroy();
    }
    this.actors = [];
  }

  public destroy(): void {
    this.clearActors();
  }
}
