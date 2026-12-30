import Phaser from 'phaser';
import { audioManager } from './audio';
import { BRIARHOLLOW_CENTER, STARTING_ZONE_BOUNDS } from './data';
import { gameEvents } from './platform';
import { gameStore } from './state';
import type { DialoguePayload, EnemyKind, PortraitId } from './types';

export interface LivingWorldInteractive {
  id: string;
  x: number;
  y: number;
  radius: number;
  label: string;
  onInteract: () => void;
}

export interface ChaseTravelerProfile {
  name: string;
  roleTitle: string;
  spriteKey: string;
  runAnimKey: string;
  scale: number;
  portrait: PortraitId;
  voiceGender: 'male' | 'female';
  callout: string;
  interactLabel: string;
  thankBody: string;
  farewellLabel: string;
}

export interface LivingWorldHost {
  scene: Phaser.Scene;
  getPlayerPos: () => { x: number; y: number };
  getRoadSpline: () => Array<{ x: number; y: number }>;
  isDialogueOpen: () => boolean;
  isBlockedForNpc: (x: number, y: number) => boolean;
  addSolidEllipse: (x: number, y: number, rx: number, ry: number) => void;
  addInteractive: (inter: LivingWorldInteractive) => void;
  removeInteractive: (id: string) => void;
  startRescueBattle: (kind: EnemyKind, onVictory: () => void, traveler: ChaseTravelerProfile) => void;
  isStoryEventProtected?: (x: number, y: number) => boolean;
  registerBuildingOccluder?: (sprite: Phaser.GameObjects.Image, baseY: number, halfW: number, topReach: number) => void;
}

interface WanderingActor {
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  homeX: number;
  homeY: number;
  roamRx: number;
  roamRy: number;
  targetX: number;
  targetY: number;
  speed: number;
  pauseTimer: number;
  walkAnim: string;
  idleTex: string;
  baseScale: number;
  interactive?: LivingWorldInteractive;
  pausedForDialogue?: boolean;
}

interface ActiveHorseRider {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  splineIdx: number;
  direction: 1 | -1;
  speed: number;
  alpha: number;
  state: 'fading_in' | 'riding' | 'fading_out' | 'talking';
  hoofTimer: number;
  hoofStep: number;
  riderName: string;
  riderLine: string;
  interactive: LivingWorldInteractive;
  traveledDist: number;
}

interface ActiveChaseEvent {
  traveler: Phaser.GameObjects.Sprite;
  travelerShadow: Phaser.GameObjects.Image;
  monster: Phaser.GameObjects.Sprite;
  monsterShadow: Phaser.GameObjects.Image;
  callout: Phaser.GameObjects.Text;
  tx: number;
  ty: number;
  mx: number;
  my: number;
  dirX: number;
  dirY: number;
  life: number;
  resolved: boolean;
  interactive: LivingWorldInteractive;
}

interface ActiveAmbientBird {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  bobPhase: number;
  bobAmp: number;
  alpha: number;
  state: 'fading_in' | 'flying' | 'fading_out';
  traveled: number;
  maxTravel: number;
}

// Well-spaced pastoral & wilderness coordinates (completely clear of roads, rivers, ponds, and Briarhollow core)
export const SHEEP_PASTURE_CENTER = {
  x: BRIARHOLLOW_CENTER.x - 1340,
  y: BRIARHOLLOW_CENTER.y - 260,
};

export const FARMER_FIELDS_CENTER = {
  x: BRIARHOLLOW_CENTER.x + 1150,
  y: BRIARHOLLOW_CENTER.y + 1180,
};

export const WILDERNESS_HOMESTEADS: ReadonlyArray<{
  id: string;
  name: string;
  x: number;
  y: number;
  inhabited: boolean;
  settlerName?: string;
  settlerSprite?: 'npc_farmer' | 'npc_herbalist';
  settlerAnim?: 'farmer-walk' | 'herbalist-walk';
  settlerPortrait?: PortraitId;
  settlerLine?: string;
  abandonedNoteTitle?: string;
  abandonedNoteBody?: string;
  coinBonus?: number;
  potionBonus?: number;
  herbBonus?: 'moonleaf' | 'mushroom' | 'briarberry';
}> = [
  {
    id: 'homestead_mistwood_ridge',
    name: 'Mistwood Ridge Stead',
    x: 7450,
    y: 960,
    inhabited: true,
    settlerName: 'Settler Alden',
    settlerSprite: 'npc_farmer',
    settlerAnim: 'farmer-walk',
    settlerPortrait: 'farmer',
    settlerLine:
      '"Not many folks keep a chimney lit this far from Briarhollow, friend. Keep your hearth-wood dry, bolt the shutters when the fog turns red, and the wilds will leave you be—mostly."',
  },
  {
    id: 'homestead_sunlit_hollows',
    name: 'Sunlit Hollows Cottage',
    x: 19250,
    y: 4420,
    inhabited: true,
    settlerName: 'Homesteader Faye',
    settlerSprite: 'npc_herbalist',
    settlerAnim: 'herbalist-walk',
    settlerPortrait: 'herbalist',
    settlerLine:
      '"Down here in the southern hollows the clover still smells sweet after rain. We trade dried moonleaf with Briarhollow once a fortnight—though we never travel after sundown anymore."',
  },
  {
    id: 'abandoned_woodcutter_hut',
    name: "Abandoned Woodcutter's Hut",
    x: 4850,
    y: 1180,
    inhabited: false,
    abandonedNoteTitle: "Abandoned Woodcutter's Hut • Weathered Doorpost Note",
    abandonedNoteBody:
      'Pinned beneath a rusted nail inside the sagging doorway hangs a rain-spotted parchment:\n\n' +
      '"Packed the mule and took the road toward Briarhollow before frost. The mist hung too low over the pines three nights running, and something kept tapping on the shutters."',
    coinBonus: 18,
    potionBonus: 1,
  },
  {
    id: 'abandoned_moorland_croft',
    name: 'Empty Moorland Croft',
    x: 12450,
    y: -420,
    inhabited: false,
    abandonedNoteTitle: 'Empty Moorland Croft • Hearthstone Journal Page',
    abandonedNoteBody:
      'Cold ash fills the stone grate, and a folded journal leaf rests beside an empty lantern tin:\n\n' +
      '"Once the northern manor went silent, no patrol rode the upper ridge for a whole season. If any traveler shelters here, take the dried herbs in the tin and keep moving south."',
    coinBonus: 22,
    herbBonus: 'moonleaf',
  },
  {
    id: 'abandoned_highland_cottage',
    name: 'Silent Highland Cottage',
    x: 23650,
    y: -560,
    inhabited: false,
    abandonedNoteTitle: 'Silent Highland Cottage • Dusty Supply Chest',
    abandonedNoteBody:
      'Ivy threads through the broken shutters of this lone stone cottage. Tucked beneath a warped floor plank sits a road-worn tin containing a spare vial and a scribbled warning:\n\n' +
      '"Do not follow pale lantern-light off the cobblestones after dusk. What drifts in the heather is rarely a friend."',
    coinBonus: 25,
    potionBonus: 1,
    herbBonus: 'mushroom',
  },
];

const ROAD_WARDEN_NAMES: ReadonlyArray<string> = [
  'Road Warden Hal',
  'Road Warden Aldric',
  'Road Warden Torin',
  'Road Warden Corin',
  'Road Warden Cedric',
  'Road Warden Edric',
];

const ROAD_WARDEN_REPORTS: ReadonlyArray<string> = [
  '"Easy there, traveler! Riding the post-route before the mist thickens. Keep your lantern trimmed—restless specters prowl the heather just off the cobbles, though they shy away from the paved stones."',
  '"Whoa, steady girl! Carrying sealed dispatches between the northern hamlets and the village inn. Good to see armed folk keeping watch along the highway!"',
  '"Hail, fellow wayfarers! Spotted restless ghouls lurking in the bracken half a mile back. Stick to the cobblestones if you want a quiet stretch of road!"',
  '"Fine day for a brisk trot—well, as fine as a misty highland road gets! The hearth stew back at the village inn is worth every copper if you\'re headed that way."',
  '"Road report? West stretch is clear of fallen timber, though the fog\'s pooling knee-deep by the river crossings. Mind your footing on the damp flagstones."',
  '"Passing through from the eastern ridge! A pack of moorland wolves was howling beyond the stone walls at dawn, but they haven\'t dared set paw on the highway."',
  '"Steady, lad! Just checked the timber bridges along the southern fork—planks are sound, though the lantern cairns could use fresh oil before nightfall."',
  '"Evening\'s creeping in early today. I passed a peddler\'s cart fixing a loose wheel a league back, and a pair of pale wisps drifting over the boggy grass. Stay sharp!"',
  '"All quiet along the main cobbles so far! Folk say the standing stones hum louder whenever the mist rolls off the hills, and my mare\'s ears have been twitching all morning."',
  '"Safe travels, friend! The wagon trails to the north are muddy after last night\'s drizzle, and something cold was watching from the treeline—best keep steel within reach."',
  '"Just swung past the old stone crossings. Saw fresh tracks in the wet heather beside the verge—ghouls, by the drag of the heels. Good thing they keep off the road!"',
  '"Ho there! Mail pouch is heavy today—three letters for the tavern keeper and a bundle of dried sage for the apothecary. Watch the roadside clearings after dusk!"',
  '"Wind\'s turning chilly off the moor. If you hear bells where there\'s no chapel, don\'t wander into the tall grass after them—ride or walk straight down the cobbles instead."',
  '"Clear skies aren\'t much in the forecast, I\'m afraid! Still, the cobble highway\'s holding firm, and the roadside campfires are lit for any weary traveler needing a breather."',
];

const CHASE_TRAVELERS: ReadonlyArray<ChaseTravelerProfile> = [
  {
    name: 'Peddler Finnegan',
    roleTitle: 'Grateful Traveler',
    spriteKey: 'npc_traveler',
    runAnimKey: 'traveler-run',
    scale: 0.31,
    portrait: 'traveler',
    voiceGender: 'male',
    callout: 'Help! A monster!',
    interactLabel: 'Step In to Save Peddler Finnegan!',
    thankBody:
      '"Oh, bless your steel and your quick boots! That monster sprang straight out of the heather and chased me half a mile! I\'d have lost my pack—and my hide—if you hadn\'t stepped in.\n\n' +
      'Please, take these coins and a spare draught from my satchel—it\'s the least I owe you!"',
    farewellLabel: 'Safe Travels, Finnegan!',
  },
  {
    name: 'Forager Linnea',
    roleTitle: 'Wilderness Herbalist',
    spriteKey: 'npc_herbalist',
    runAnimKey: 'herbalist-walk',
    scale: 0.31,
    portrait: 'herbalist',
    voiceGender: 'female',
    callout: 'Help! It\'s right behind me!',
    interactLabel: 'Step In to Save Forager Linnea!',
    thankBody:
      '"Thank heavens you were nearby! I was only cutting silver-sage by the moss stones when that wretched ghoul lunged out of the mist.\n\n' +
      'Here—take this fresh restorative draught I brewed this morning and a handful of coin for your trouble!"',
    farewellLabel: 'Stay Safe, Linnea!',
  },
  {
    name: 'Miller Oswin',
    roleTitle: 'Highland Villager',
    spriteKey: 'npc_farmer',
    runAnimKey: 'farmer-walk',
    scale: 0.31,
    portrait: 'farmer',
    voiceGender: 'male',
    callout: 'Whoa—get this beast off my heels!',
    interactLabel: 'Step In to Save Miller Oswin!',
    thankBody:
      '"Phew! My old knees weren\'t built for outrunning bog-ghouls! I only stepped off the lane to check a loose fence-post and the thing came barreling after me.\n\n' +
      'You\'ve earned every copper in my purse—and take this spare tonic before you head on!"',
    farewellLabel: 'Take Care, Oswin!',
  },
  {
    name: 'Shepherd Cormac',
    roleTitle: 'Moorland Drover',
    spriteKey: 'npc_shepherd',
    runAnimKey: 'shepherd-walk',
    scale: 0.31,
    portrait: 'shepherd',
    voiceGender: 'male',
    callout: 'Help! A ghoul from the moor!',
    interactLabel: 'Step In to Save Shepherd Cormac!',
    thankBody:
      '"Bless you both! I was tracking a stray lamb along the ridge when that foul creature cut me off from the road. My crook was no match for its claws!\n\n' +
      'Please accept these coins and a Traveler\'s Cordial from my belt pouch—may the mist stay kind to you!"',
    farewellLabel: 'Good Luck With the Flock, Cormac!',
  },
  {
    name: 'Apothecary Willow',
    roleTitle: 'Traveling Herbalist',
    spriteKey: 'npc_herbalist',
    runAnimKey: 'herbalist-walk',
    scale: 0.31,
    portrait: 'herbalist',
    voiceGender: 'female',
    callout: 'Help! Get it away from me!',
    interactLabel: 'Step In to Save Apothecary Willow!',
    thankBody:
      '"Oh, thank goodness! I dropped half my dried chamomile running from that snarling thing! You arrived right in the nick of time.\n\n' +
      'Please take these coins and a fresh restorative draught from my basket—you saved my skin!"',
    farewellLabel: 'Safe Travels, Willow!',
  },
  {
    name: 'Tinker Bramwell',
    roleTitle: 'Wandering Kettlesmith',
    spriteKey: 'npc_traveler',
    runAnimKey: 'traveler-run',
    scale: 0.31,
    portrait: 'traveler',
    voiceGender: 'male',
    callout: 'Mercy! Save my pots and my hide!',
    interactLabel: 'Step In to Save Tinker Bramwell!',
    thankBody:
      '"Ha! Every tin kettle in my pack was clattering like a church bell, and I swear that noise drew the ghoul straight to me!\n\n' +
      'You saved both my wares and my neck—take this coin and a bottled draught with my deepest thanks!"',
    farewellLabel: 'Safe Roads, Bramwell!',
  },
];

export class LivingWorldController {
  private host: LivingWorldHost;
  private actors: WanderingActor[] = [];
  private activeRider: ActiveHorseRider | null = null;
  private nextRiderTimer = 7.5;
  private lastRiderNameIdx = -1;
  private lastRiderReportIdx = -1;

  private activeChase: ActiveChaseEvent | null = null;
  private nextChaseTimer = 75;
  private chaseCount = 0;
  private lastChaseProfileIdx = -1;

  private ambientBirds: ActiveAmbientBird[] = [];
  private nextBirdTimer = 5.5;
  private nextSheepBaaTimer = 3.2;

  private herbGathererGifted = new Set<string>();
  private colliePetCount = 0;
  private elapsed = 0;

  constructor(host: LivingWorldHost) {
    this.host = host;
  }

  public static isNearLivingWorldPoi(x: number, y: number, extraPad = 0): boolean {
    if (Math.hypot(x - SHEEP_PASTURE_CENTER.x, y - SHEEP_PASTURE_CENTER.y) < 420 + extraPad) return true;
    if (Math.hypot(x - FARMER_FIELDS_CENTER.x, y - FARMER_FIELDS_CENTER.y) < 460 + extraPad) return true;
    for (const hs of WILDERNESS_HOMESTEADS) {
      if (Math.hypot(x - hs.x, y - hs.y) < 320 + extraPad) return true;
    }
    return false;
  }

  public buildAll(): void {
    this.buildSheepPasture();
    this.buildFarmerFields();
    this.buildWildernessHomesteads();
    this.buildWanderingHerbGatherers();
  }

  private closeDialogue(): void {
    audioManager.playSfx('click');
    gameEvents.emit('ui:close-dialogue');
  }

  // ───────────────────────── 1. SHEEP PASTURE, SHEPHERD & COLLIE ─────────────────────────
  private buildSheepPasture(): void {
    const cx = SHEEP_PASTURE_CENTER.x;
    const cy = SHEEP_PASTURE_CENTER.y;
    const scene = this.host.scene;

    // Soft pastoral clover-and-meadow watercolor ground wash
    const wash = scene.add.graphics().setDepth(-4034);
    wash.fillStyle(0x88a26a, 0.24);
    wash.fillEllipse(cx, cy, 720, 480);
    wash.fillStyle(0xa9bc84, 0.18);
    wash.fillEllipse(cx - 40, cy + 15, 520, 340);

    // Decorative corner wooden rail posts (leaving wide open meadow access on all sides)
    for (const [fx, fy] of [
      [cx - 310, cy - 175],
      [cx + 310, cy - 175],
      [cx - 310, cy + 175],
      [cx + 310, cy + 175],
    ]) {
      scene.add
        .image(fx, fy, 'props_starting_fence_h')
        .setOrigin(0.5, 0.85)
        .setScale(0.32)
        .setTint(0xe8dec8)
        .setDepth(fy);
      this.host.addSolidEllipse(fx, fy - 4, 42, 14);
    }

    // Shepherd Callum (animated walking + directional flip + portrait dialogue)
    const shX = cx - 155;
    const shY = cy - 45;
    const shShadow = scene.add.image(shX, shY - 2, 'ground_shadow').setScale(0.76, 0.56).setDepth(shY - 2);
    const shSprite = scene.add
      .sprite(shX, shY, 'npc_shepherd')
      .setOrigin(0.5, 1)
      .setScale(0.31)
      .setDepth(shY);

    const shepherdActor: WanderingActor = {
      id: 'npc_shepherd_callum',
      sprite: shSprite,
      shadow: shShadow,
      homeX: shX,
      homeY: shY,
      roamRx: 95,
      roamRy: 65,
      targetX: shX + 45,
      targetY: shY + 12,
      speed: 44,
      pauseTimer: 2.2,
      walkAnim: 'shepherd-walk',
      idleTex: 'npc_shepherd',
      baseScale: 0.31,
    };
    const shepherdInteractive: LivingWorldInteractive = {
      id: 'npc_shepherd_callum',
      x: shX,
      y: shY,
      radius: 86,
      label: 'Talk to Shepherd Callum',
      onInteract: () => {
        audioManager.playSfx('click');
        shepherdActor.pausedForDialogue = true;
        const p = this.host.getPlayerPos();
        shSprite.setFlipX(p.x < shSprite.x);
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Shepherd Callum • Briarhollow Pastures',
          portrait: 'shepherd',
          speakerTone: 'path',
          body:
            '"Evening, young travelers! Grand stretch of clover out here west of Briarhollow—just close enough to town to hear the inn bell, and far enough from the deep pines that the sheep can graze in peace.\n\n' +
            'My collie Bramble does half the work for me, bless her heart. Go on and give her a scratch behind the ears if she trots past—she loves company!"',
          actions: [
            {
              label: 'Wish Him a Quiet Watch',
              primary: true,
              onClick: () => {
                shepherdActor.pausedForDialogue = false;
                this.closeDialogue();
              },
            },
          ],
        } as DialoguePayload);
      },
    };
    shepherdActor.interactive = shepherdInteractive;
    this.host.addInteractive(shepherdInteractive);
    this.actors.push(shepherdActor);

    // Collie Sheep-Dog Bramble (animated running/herding + interactive petting!)
    const dogX = cx - 45;
    const dogY = cy + 30;
    const dogShadow = scene.add.image(dogX, dogY - 2, 'ground_shadow').setScale(0.68, 0.44).setDepth(dogY - 2);
    const dogSprite = scene.add
      .sprite(dogX, dogY, 'props_collie_dog')
      .setOrigin(0.5, 1)
      .setScale(0.28)
      .setDepth(dogY);

    const collieActor: WanderingActor = {
      id: 'npc_collie_bramble',
      sprite: dogSprite,
      shadow: dogShadow,
      homeX: cx + 25,
      homeY: cy + 15,
      roamRx: 210,
      roamRy: 125,
      targetX: cx + 115,
      targetY: cy - 35,
      speed: 96,
      pauseTimer: 0.6,
      walkAnim: 'collie-run',
      idleTex: 'props_collie_dog',
      baseScale: 0.28,
    };
    const collieInteractive: LivingWorldInteractive = {
      id: 'npc_collie_bramble',
      x: dogX,
      y: dogY,
      radius: 82,
      label: 'Pet Bramble the Collie Dog',
      onInteract: () => {
        audioManager.playSfx('heal');
        collieActor.pausedForDialogue = true;
        this.colliePetCount += 1;
        const p = this.host.getPlayerPos();
        dogSprite.setFlipX(p.x < dogSprite.x);
        // Cute joyful hop + floating golden sparkles
        scene.tweens.add({
          targets: dogSprite,
          y: dogSprite.y - 16,
          duration: 140,
          yoyo: true,
          repeat: 1,
          ease: 'Quad.easeOut',
        });
        for (let i = 0; i < 5; i++) {
          const sp = scene.add
            .image(dogSprite.x + Phaser.Math.Between(-22, 22), dogSprite.y - 38, 'sparkle_star')
            .setTint(i % 2 === 0 ? 0xffc6d9 : 0xfff0a8)
            .setScale(0.42)
            .setDepth(dogSprite.y + 40);
          scene.tweens.add({
            targets: sp,
            y: sp.y - Phaser.Math.Between(32, 54),
            alpha: 0,
            duration: 760 + i * 90,
            ease: 'Sine.easeOut',
            onComplete: () => sp.destroy(),
          });
        }
        audioManager.playSfx('dog_bark');
        const reactions = [
          'Bramble lets out a happy "Arf!" and leans eagerly into your hand as her feathered tail wags like a metronome. She nudges your boot gently before bouncing back to keep an eye on the flock!',
          'Bramble flops onto her front paws in a playful bow, thumping her tail against the clover as you scratch behind her soft ears. "Who\'s the finest sheep-dog in the valley?"',
          'Bramble gives a delighted little yip and trots a joyful circle around your boots, clearly proud of her flock—and very pleased with the extra head-scratches!',
        ];
        gameEvents.emit('ui:show-dialogue', {
          speaker: 'Bramble • Faithful Collie Sheep-Dog',
          portrait: 'bramble_dog',
          speakerTone: 'path',
          body: reactions[(this.colliePetCount - 1) % reactions.length],
          actions: [
            {
              label: 'Good Girl, Bramble!',
              primary: true,
              onClick: () => {
                collieActor.pausedForDialogue = false;
                this.closeDialogue();
              },
            },
          ],
        } as DialoguePayload);
      },
    };
    collieActor.interactive = collieInteractive;
    this.host.addInteractive(collieInteractive);
    this.actors.push(collieActor);

    // Flock of 7 grazing highland sheep with walking animations & directional flips
    const sheepOffsets = [
      { dx: -40, dy: -85 },
      { dx: 55, dy: -95 },
      { dx: 155, dy: -55 },
      { dx: -15, dy: 25 },
      { dx: 105, dy: 35 },
      { dx: 195, dy: 65 },
      { dx: 45, dy: 115 },
    ];
    sheepOffsets.forEach((off, idx) => {
      const sx = cx + off.dx;
      const sy = cy + off.dy;
      const scale = 0.275 + (idx % 3) * 0.015;
      const shadow = scene.add.image(sx, sy - 2, 'ground_shadow').setScale(0.64, 0.42).setDepth(sy - 2);
      const sprite = scene.add
        .sprite(sx, sy, 'props_sheep')
        .setOrigin(0.5, 1)
        .setScale(scale)
        .setFlipX(idx % 2 === 1)
        .setDepth(sy);
      this.actors.push({
        id: `pasture_sheep_${idx}`,
        sprite,
        shadow,
        homeX: sx,
        homeY: sy,
        roamRx: 85,
        roamRy: 58,
        targetX: sx + Phaser.Math.Between(-45, 45),
        targetY: sy + Phaser.Math.Between(-30, 30),
        speed: 32 + (idx % 3) * 5,
        pauseTimer: Phaser.Math.FloatBetween(0.5, 3.8),
        walkAnim: 'sheep-walk',
        idleTex: 'props_sheep',
        baseScale: scale,
      });
    });
  }

  // ───────────────────────── 2. BRIARHOLLOW FARMER FIELDS ─────────────────────────
  private buildFarmerFields(): void {
    const cx = FARMER_FIELDS_CENTER.x;
    const cy = FARMER_FIELDS_CENTER.y;
    const scene = this.host.scene;

    // Warm sunlit pastoral dirt & meadow border wash
    const wash = scene.add.graphics().setDepth(-4034);
    wash.fillStyle(0x9a8862, 0.22);
    wash.fillRoundedRect(cx - 380, cy - 255, 760, 510, 42);
    wash.fillStyle(0x7c6a4a, 0.16);
    wash.fillRoundedRect(cx - 335, cy - 215, 670, 430, 28);

    // 4 neatly arranged plowed & planted hand-drawn watercolor farm plots (wide walking paths between them)
    const plotCenters = [
      { x: cx - 175, y: cy - 105 },
      { x: cx + 175, y: cy - 105 },
      { x: cx - 175, y: cy + 105 },
      { x: cx + 175, y: cy + 105 },
    ];
    plotCenters.forEach((pt, idx) => {
      scene.add
        .image(pt.x, pt.y, 'props_farm_plot')
        .setOrigin(0.5, 0.5)
        .setScale(0.68)
        .setFlipX(idx % 2 === 1)
        .setDepth(-3900);
    });

    // Two distinct farming NPCs working the rows with walking animations & custom watercolor portraits
    const farmers: Array<{
      id: string;
      name: string;
      x: number;
      y: number;
      roamRx: number;
      roamRy: number;
      spriteKey: string;
      walkAnim: string;
      portrait: PortraitId;
      tint: number;
      body: string;
    }> = [
      {
        id: 'npc_farmer_garrett',
        name: 'Farmer Garrett',
        x: cx - 10,
        y: cy - 40,
        roamRx: 145,
        roamRy: 95,
        spriteKey: 'npc_farmer',
        walkAnim: 'farmer-walk',
        portrait: 'farmer',
        tint: 0xffffff,
        body:
          '"Good day to you! Autumn soil out east of Briarhollow turns rich and dark after the mist rolls through. Between cabbages, winter barley, and pumpkins, we keep half the village pantry stocked!\n\n' +
          'Watch your step along the northern ridge road, though—cold drafts have been blowing down from the old estate all week."',
      },
      {
        id: 'npc_farmer_tessa',
        name: 'Farmhand Tessa',
        x: cx + 15,
        y: cy + 125,
        roamRx: 155,
        roamRy: 80,
        spriteKey: 'npc_herbalist',
        walkAnim: 'herbalist-walk',
        portrait: 'herbalist',
        tint: 0xfff5e4,
        body:
          '"Afternoon, travelers! I\'ve been weeding the turnip furrows and bundling sweet clover before the evening chill settles in.\n\n' +
          'Once the sky turns red, we drop our hoes and head straight indoors—no harvest is worth crossing paths with what prowls out here after dusk!"',
      },
    ];

    for (const f of farmers) {
      const shadow = scene.add.image(f.x, f.y - 2, 'ground_shadow').setScale(0.76, 0.54).setDepth(f.y - 2);
      const sprite = scene.add
        .sprite(f.x, f.y, f.spriteKey)
        .setOrigin(0.5, 1)
        .setScale(0.31)
        .setTint(f.tint)
        .setDepth(f.y);
      const actor: WanderingActor = {
        id: f.id,
        sprite,
        shadow,
        homeX: f.x,
        homeY: f.y,
        roamRx: f.roamRx,
        roamRy: f.roamRy,
        targetX: f.x + 65,
        targetY: f.y - 20,
        speed: 46,
        pauseTimer: 1.5,
        walkAnim: f.walkAnim,
        idleTex: f.spriteKey,
        baseScale: 0.31,
      };
      const inter: LivingWorldInteractive = {
        id: f.id,
        x: f.x,
        y: f.y,
        radius: 86,
        label: `Talk to ${f.name}`,
        onInteract: () => {
          audioManager.playSfx('click');
          actor.pausedForDialogue = true;
          const p = this.host.getPlayerPos();
          sprite.setFlipX(p.x < sprite.x);
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${f.name} • Briarhollow Fields`,
            portrait: f.portrait,
            speakerTone: 'brent',
            body: f.body,
            actions: [
              {
                label: 'Leave Them to the Harvest',
                primary: true,
                onClick: () => {
                  actor.pausedForDialogue = false;
                  this.closeDialogue();
                },
              },
            ],
          } as DialoguePayload);
        },
      };
      actor.interactive = inter;
      this.host.addInteractive(inter);
      this.actors.push(actor);
    }
  }

  // ───────────────────────── 3. WILDERNESS HOMESTEADS & ABANDONED HOMES ─────────────────────────
  private buildWildernessHomesteads(): void {
    const scene = this.host.scene;
    for (const hs of WILDERNESS_HOMESTEADS) {
      // Soft ground clearing wash
      const wash = scene.add.graphics().setDepth(-4034);
      wash.fillStyle(hs.inhabited ? 0x8e8468 : 0x454a54, hs.inhabited ? 0.22 : 0.24);
      wash.fillEllipse(hs.x, hs.y + 18, 360, 220);

      scene.add
        .image(hs.x, hs.y + 10, 'ground_shadow')
        .setScale(2.5, 1.3)
        .setAlpha(0.48)
        .setDepth(hs.y - 4);

      if (hs.inhabited) {
        const cottageImg = scene.add
          .image(hs.x, hs.y + 14, 'props_cottage')
          .setOrigin(0.5, 0.9)
          .setScale(0.72)
          .setDepth(hs.y);
        this.host.registerBuildingOccluder?.(cottageImg, hs.y, 170, 240);
        scene.add
          .image(hs.x + 28, hs.y - 36, 'soft_glow')
          .setTint(0xffcc72)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.4)
          .setAlpha(0.32)
          .setDepth(hs.y + 6);
        this.host.addSolidEllipse(hs.x, hs.y - 24, 118, 66);

        // Hardy settler pacing outside their homestead
        const sx = hs.x + 125;
        const sy = hs.y + 62;
        const tex = hs.settlerSprite ?? 'npc_farmer';
        const anim = hs.settlerAnim ?? 'farmer-walk';
        const shadow = scene.add.image(sx, sy - 2, 'ground_shadow').setScale(0.74, 0.52).setDepth(sy - 2);
        const sprite = scene.add
          .sprite(sx, sy, tex)
          .setOrigin(0.5, 1)
          .setScale(0.31)
          .setDepth(sy);
        const actor: WanderingActor = {
          id: `${hs.id}_settler`,
          sprite,
          shadow,
          homeX: sx,
          homeY: sy,
          roamRx: 75,
          roamRy: 48,
          targetX: sx - 45,
          targetY: sy + 16,
          speed: 42,
          pauseTimer: 2.0,
          walkAnim: anim,
          idleTex: tex,
          baseScale: 0.31,
        };
        const inter: LivingWorldInteractive = {
          id: `${hs.id}_settler`,
          x: sx,
          y: sy,
          radius: 86,
          label: `Talk to ${hs.settlerName ?? 'Homesteader'}`,
          onInteract: () => {
            audioManager.playSfx('click');
            actor.pausedForDialogue = true;
            const p = this.host.getPlayerPos();
            sprite.setFlipX(p.x < sprite.x);
            gameEvents.emit('ui:show-dialogue', {
              speaker: `${hs.settlerName ?? 'Homesteader'} • ${hs.name}`,
              portrait: hs.settlerPortrait ?? 'farmer',
              speakerTone: 'path',
              body: hs.settlerLine ?? '"Safe travels through the wilds, friend."',
              actions: [
                {
                  label: 'Safe Keeping',
                  primary: true,
                  onClick: () => {
                    actor.pausedForDialogue = false;
                    this.closeDialogue();
                  },
                },
              ],
            } as DialoguePayload);
          },
        };
        actor.interactive = inter;
        this.host.addInteractive(inter);
        this.actors.push(actor);
      } else {
        const abandonedImg = scene.add
          .image(hs.x, hs.y + 14, 'props_abandoned_homestead')
          .setOrigin(0.5, 0.9)
          .setScale(0.68)
          .setTint(0xdce2ec)
          .setDepth(hs.y);
        this.host.registerBuildingOccluder?.(abandonedImg, hs.y, 170, 235);
        scene.add
          .image(hs.x, hs.y - 18, 'soft_glow')
          .setTint(0x9cb4ef)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setScale(1.1)
          .setAlpha(0.18)
          .setDepth(hs.y + 5);
        this.host.addSolidEllipse(hs.x, hs.y - 26, 122, 68);

        this.host.addInteractive({
          id: hs.id,
          x: hs.x,
          y: hs.y + 54,
          radius: 90,
          label: `Inspect ${hs.name}`,
          onInteract: () => {
            audioManager.playSfx('click');
            const alreadyLooted = gameStore.discoveredSites.has(hs.id);
            let rewardLine = '';
            if (!alreadyLooted) {
              gameStore.discoveredSites.add(hs.id);
              const parts: string[] = [];
              if (hs.coinBonus) {
                gameStore.stats.coin += hs.coinBonus;
                parts.push(`+${hs.coinBonus} Coin`);
              }
              if (hs.potionBonus) {
                gameStore.stats.potions += hs.potionBonus;
                parts.push(`+${hs.potionBonus} Traveler's Cordial`);
              }
              if (hs.herbBonus) {
                gameStore.ingredients[hs.herbBonus] = (gameStore.ingredients[hs.herbBonus] ?? 0) + 2;
                const herbLabel =
                  hs.herbBonus === 'moonleaf'
                    ? 'Moonleaf'
                    : hs.herbBonus === 'mushroom'
                      ? 'Moorland Mushroom'
                      : 'Briarberry';
                parts.push(`+2 ${herbLabel}`);
              }
              if (parts.length > 0) {
                audioManager.playSfx('heal');
                gameStore.emitHudUpdate();
                rewardLine = `\n\n✦ Salvaged Supplies: ${parts.join(', ')}`;
              }
            }
            gameEvents.emit('ui:show-dialogue', {
              speaker: hs.abandonedNoteTitle ?? hs.name,
              portrait: gameStore.quest.sullivanJoined ? 'trio' : 'duo',
              speakerTone: 'neutral',
              body: (hs.abandonedNoteBody ?? 'An empty cottage left behind in the mist.') + rewardLine,
              actions: [{ label: 'Step Back Quietly', primary: true, onClick: () => this.closeDialogue() }],
            } as DialoguePayload);
          },
        });
      }
    }
  }

  // ───────────────────────── 4. WANDERING WILD HERB GATHERERS ─────────────────────────
  private buildWanderingHerbGatherers(): void {
    const scene = this.host.scene;
    const spots = [
      {
        id: 'wild_herbalist_west',
        name: 'Herb Gatherer Mavis',
        x: 9450,
        y: 2950,
        gift: 'moonleaf' as const,
        giftName: 'Moonleaf',
        line: '"Oh, hullo there! The morning dew brings out the finest Moonleaf along these mossy knolls. Here—take a fresh sprig for your campfire kettle!"',
      },
      {
        id: 'wild_herbalist_north',
        name: 'Herb Gatherer Tessa',
        x: 14200,
        y: 1280,
        gift: 'mushroom' as const,
        giftName: 'Moorland Mushroom',
        line: '"Careful where you tread—the best golden mushrooms hide right beside old oak roots! I\'ve got more than my basket can hold; please, take a pair for the road."',
      },
      {
        id: 'wild_herbalist_east',
        name: 'Herb Gatherer Clara-Belle',
        x: 22450,
        y: 2680,
        gift: 'briarberry' as const,
        giftName: 'Briarberry',
        line: '"Out gathering wild Briarberries before the mist rolls in! Always glad to see friendly faces out in the fields—here, sweet berries keep the chill off!"',
      },
    ];

    for (const sp of spots) {
      const shadow = scene.add.image(sp.x, sp.y - 2, 'ground_shadow').setScale(0.74, 0.52).setDepth(sp.y - 2);
      const sprite = scene.add
        .sprite(sp.x, sp.y, 'npc_herbalist')
        .setOrigin(0.5, 1)
        .setScale(0.305)
        .setDepth(sp.y);
      const actor: WanderingActor = {
        id: sp.id,
        sprite,
        shadow,
        homeX: sp.x,
        homeY: sp.y,
        roamRx: 140,
        roamRy: 105,
        targetX: sp.x + 60,
        targetY: sp.y - 30,
        speed: 44,
        pauseTimer: 1.8,
        walkAnim: 'herbalist-walk',
        idleTex: 'npc_herbalist',
        baseScale: 0.305,
      };
      const inter: LivingWorldInteractive = {
        id: sp.id,
        x: sp.x,
        y: sp.y,
        radius: 86,
        label: `Talk to ${sp.name}`,
        onInteract: () => {
          audioManager.playSfx('click');
          actor.pausedForDialogue = true;
          const p = this.host.getPlayerPos();
          sprite.setFlipX(p.x < sprite.x);
          let bonusText = '';
          if (!this.herbGathererGifted.has(sp.id)) {
            this.herbGathererGifted.add(sp.id);
            gameStore.ingredients[sp.gift] = (gameStore.ingredients[sp.gift] ?? 0) + 1;
            gameStore.emitHudUpdate();
            audioManager.playSfx('heal');
            bonusText = `\n\n✦ Received +1 ${sp.giftName} for your satchel!`;
          }
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${sp.name} • Wandering Herb Gatherer`,
            portrait: 'herbalist',
            speakerTone: 'path',
            body: sp.line + bonusText,
            actions: [
              {
                label: 'Thank Her & Move On',
                primary: true,
                onClick: () => {
                  actor.pausedForDialogue = false;
                  this.closeDialogue();
                },
              },
            ],
          } as DialoguePayload);
        },
      };
      actor.interactive = inter;
      this.host.addInteractive(inter);
      this.actors.push(actor);
    }
  }

  private pickRandomIndex(len: number, lastIdx: number): number {
    if (len <= 1) return 0;
    let idx = Math.floor(Math.random() * len);
    if (idx === lastIdx) {
      idx = (idx + 1 + Math.floor(Math.random() * (len - 1))) % len;
    }
    return idx;
  }

  private pickRoadWardenName(): string {
    this.lastRiderNameIdx = this.pickRandomIndex(ROAD_WARDEN_NAMES.length, this.lastRiderNameIdx);
    return ROAD_WARDEN_NAMES[this.lastRiderNameIdx];
  }

  private pickRoadWardenReport(): string {
    this.lastRiderReportIdx = this.pickRandomIndex(ROAD_WARDEN_REPORTS.length, this.lastRiderReportIdx);
    return ROAD_WARDEN_REPORTS[this.lastRiderReportIdx];
  }

  // ───────────────────────── 5. OCCASIONAL HORSEBACK RIDERS ON MAIN ROAD ─────────────────────────
  private trySpawnHorseRider(): void {
    if (this.activeRider || gameStore.crimsonDuskActive) return;
    const spline = this.host.getRoadSpline();
    if (spline.length < 16) return;
    const player = this.host.getPlayerPos();
    // Don't spawn inside the walled Crossroads starting paddock or around story-triggered events
    if (player.x < STARTING_ZONE_BOUNDS.wallX + 180) return;
    if (this.host.isStoryEventProtected?.(player.x, player.y)) return;

    // Find closest spline index to player
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < spline.length; i++) {
      const d = Math.hypot(spline[i].x - player.x, spline[i].y - player.y);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    // Only spawn when the player is reasonably near the main road so they can witness the rider pass
    if (bestD > 680) return;

    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    // Start ~760px behind the player along the spline (just off-screen on one edge)
    let startIdx = bestIdx;
    let acc = 0;
    while (acc < 760 && startIdx - dir >= 1 && startIdx - dir < spline.length - 1) {
      const next = startIdx - dir;
      acc += Math.hypot(spline[next].x - spline[startIdx].x, spline[next].y - spline[startIdx].y);
      startIdx = next;
    }

    const pt = spline[startIdx];
    if (this.host.isStoryEventProtected?.(pt.x, pt.y)) return;
    const scene = this.host.scene;
    const riderName = this.pickRoadWardenName();
    const initialReport = this.pickRoadWardenReport();

    const shadow = scene.add
      .image(pt.x, pt.y - 2, 'ground_shadow')
      .setScale(1.72, 0.89)
      .setAlpha(0)
      .setDepth(pt.y - 2);
    const sprite = scene.add
      .sprite(pt.x, pt.y, 'props_horse_rider')
      .setOrigin(0.5, 0.94)
      .setScale(0.50)
      .setAlpha(0)
      .setDepth(pt.y);
    if (scene.anims.exists('horse-rider-trot')) {
      sprite.play('horse-rider-trot');
    }

    const interId = 'passing_horse_rider';
    let hasSpokenOnce = false;
    const inter: LivingWorldInteractive = {
      id: interId,
      x: pt.x,
      y: pt.y,
      radius: 124,
      label: `Hail ${riderName}`,
      onInteract: () => {
        if (!this.activeRider) return;
        audioManager.playSfx('click');
        this.activeRider.state = 'talking';
        this.activeRider.sprite.anims.stop();
        this.activeRider.sprite.setTexture('props_horse_rider');
        const p = this.host.getPlayerPos();
        this.activeRider.sprite.setFlipX(p.x < this.activeRider.sprite.x);
        const report = hasSpokenOnce ? this.pickRoadWardenReport() : this.activeRider.riderLine;
        hasSpokenOnce = true;
        this.activeRider.riderLine = report;
        gameEvents.emit('ui:show-dialogue', {
          speaker: `${riderName} • Road Warden`,
          portrait: 'rider',
          speakerTone: 'brent',
          body: report,
          actions: [
            {
              label: 'Wave Them Onward',
              primary: true,
              onClick: () => {
                if (this.activeRider) {
                  this.activeRider.state = 'riding';
                  if (scene.anims.exists('horse-rider-trot')) {
                    this.activeRider.sprite.play('horse-rider-trot');
                  }
                }
                this.closeDialogue();
              },
            },
          ],
        } as DialoguePayload);
      },
    };
    this.host.addInteractive(inter);

    this.activeRider = {
      sprite,
      shadow,
      splineIdx: startIdx,
      direction: dir,
      speed: 162 + Phaser.Math.Between(-10, 14),
      alpha: 0,
      state: 'fading_in',
      hoofTimer: 0,
      hoofStep: 0,
      riderName,
      riderLine: initialReport,
      interactive: inter,
      traveledDist: 0,
    };
  }

  private destroyHorseRider(): void {
    if (!this.activeRider) return;
    this.host.removeInteractive(this.activeRider.interactive.id);
    this.activeRider.sprite.destroy();
    this.activeRider.shadow.destroy();
    this.activeRider = null;
    this.nextRiderTimer = 20 + Math.random() * 14;
  }

  public suppressForStoryEvent(): void {
    if (this.activeChase && !this.activeChase.resolved) {
      this.destroyChaseEvent();
    }
    this.nextChaseTimer = Math.max(this.nextChaseTimer, 45);
    if (this.activeRider && this.activeRider.state !== 'talking') {
      this.activeRider.state = 'fading_out';
    }
    this.nextRiderTimer = Math.max(this.nextRiderTimer, 24);
  }

  // ───────────────────────── 6. RARE CHASED-TRAVELER RESCUE EVENT ─────────────────────────
  private trySpawnChaseEvent(): void {
    if (this.activeChase) return;
    // Keep this as a genuinely rare, memorable wilderness encounter
    if (Math.random() > 0.45) return;
    const player = this.host.getPlayerPos();
    // Spawn only out in the open wilds (well clear of Starting Zone, Briarhollow Village, homesteads, and story-triggered event zones)
    if (player.x < STARTING_ZONE_BOUNDS.wallX + 600) return;
    if (this.host.isStoryEventProtected?.(player.x, player.y)) return;
    if (Math.hypot(player.x - BRIARHOLLOW_CENTER.x, player.y - BRIARHOLLOW_CENTER.y) < 1150) return;
    if (LivingWorldController.isNearLivingWorldPoi(player.x, player.y, 340)) return;

    const angle = Math.random() * Math.PI * 2;
    const sx = player.x + Math.cos(angle) * 420;
    const sy = player.y + Math.sin(angle) * 280;
    if (this.host.isBlockedForNpc(sx, sy)) return;
    if (this.host.isStoryEventProtected?.(sx, sy)) return;
    if (Math.hypot(sx - BRIARHOLLOW_CENTER.x, sy - BRIARHOLLOW_CENTER.y) < 1050) return;
    if (LivingWorldController.isNearLivingWorldPoi(sx, sy, 340)) return;

    const scene = this.host.scene;
    const dirX = Math.cos(angle + Math.PI * 0.72);
    const dirY = Math.sin(angle + Math.PI * 0.72);

    this.lastChaseProfileIdx = this.pickRandomIndex(CHASE_TRAVELERS.length, this.lastChaseProfileIdx);
    const profile = CHASE_TRAVELERS[this.lastChaseProfileIdx];
    audioManager.playSfx(profile.voiceGender === 'female' ? 'help_female' : 'help_male');

    const travelerShadow = scene.add.image(sx, sy - 2, 'ground_shadow').setScale(0.72, 0.5).setDepth(sy - 2);
    const traveler = scene.add
      .sprite(sx, sy, profile.spriteKey)
      .setOrigin(0.5, 1)
      .setScale(profile.scale)
      .setDepth(sy);
    if (scene.anims.exists(profile.runAnimKey)) {
      traveler.play(profile.runAnimKey);
      traveler.anims.timeScale = profile.runAnimKey === 'traveler-run' ? 1.18 : 1.72;
    }

    const mx = sx - dirX * 92;
    const my = sy - dirY * 92;
    const monsterShadow = scene.add.image(mx, my - 2, 'ground_shadow').setScale(0.84, 0.56).setDepth(my - 2);
    const monster = scene.add
      .sprite(mx, my, 'ghoul')
      .setOrigin(0.5, 1)
      .setScale(0.36)
      .setDepth(my);
    if (scene.anims.exists('ghoul-walk')) {
      monster.play('ghoul-walk');
      monster.anims.timeScale = 1.35;
    }

    const callout = scene.add
      .text(sx, sy - 102, profile.callout, {
        fontFamily: 'MedievalSharp, Georgia, serif',
        fontSize: '14px',
        color: '#fff6d8',
        backgroundColor: 'rgba(32, 20, 16, 0.85)',
        padding: { x: 8, y: 3 },
        stroke: '#120a08',
        strokeThickness: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(4400);

    const triggerRescue = () => {
      if (!this.activeChase || this.activeChase.resolved) return;
      this.activeChase.resolved = true;
      this.chaseCount += 1;
      this.destroyChaseEvent();
      this.host.startRescueBattle(
        'ghoul',
        () => {
          // Gratitude reward after saving the traveler!
          const coin = 35;
          gameStore.stats.coin += coin;
          gameStore.stats.potions += 1;
          gameStore.emitHudUpdate();
          audioManager.playSfx('heal');
          audioManager.playSfx(profile.voiceGender === 'female' ? 'thank_you_female' : 'thank_you_male');
          gameEvents.emit('ui:show-dialogue', {
            speaker: `${profile.name} • ${profile.roleTitle}`,
            portrait: profile.portrait,
            speakerTone: 'brent',
            suppressGreeting: true,
            body: `${profile.thankBody}\n\n✦ Gratitude Reward: +${coin} Coin & +1 Traveler's Cordial!`,
            actions: [{ label: profile.farewellLabel, primary: true, onClick: () => this.closeDialogue() }],
          } as DialoguePayload);
        },
        profile
      );
    };

    const inter: LivingWorldInteractive = {
      id: 'wild_chase_rescue',
      x: sx,
      y: sy,
      radius: 112,
      label: profile.interactLabel,
      onInteract: triggerRescue,
    };
    this.host.addInteractive(inter);

    this.activeChase = {
      traveler,
      travelerShadow,
      monster,
      monsterShadow,
      callout,
      tx: sx,
      ty: sy,
      mx,
      my,
      dirX,
      dirY,
      life: 24,
      resolved: false,
      interactive: inter,
    };
  }

  private destroyChaseEvent(): void {
    if (!this.activeChase) return;
    this.host.removeInteractive(this.activeChase.interactive.id);
    this.activeChase.traveler.destroy();
    this.activeChase.travelerShadow.destroy();
    this.activeChase.monster.destroy();
    this.activeChase.monsterShadow.destroy();
    this.activeChase.callout.destroy();
    this.activeChase = null;
    this.nextChaseTimer = 190 + Math.random() * 110;
  }

  // ───────────────────────── UPDATE LOOP ─────────────────────────
  public update(dt: number): void {
    this.elapsed += dt;
    const dialogueOpen = this.host.isDialogueOpen();
    const player = this.host.getPlayerPos();
    const scene = this.host.scene;

    // 1. Update wandering NPCs & animals (shepherd, collie, sheep, farmers, settlers, herb gatherers)
    const isCrimsonDusk = gameStore.crimsonDuskActive;

    // Cozy ambient sheep "baa" sound effects when the player is near or inside the sheep pasture
    if (!isCrimsonDusk && !dialogueOpen) {
      const distToPasture = Math.hypot(player.x - SHEEP_PASTURE_CENTER.x, player.y - SHEEP_PASTURE_CENTER.y);
      if (distToPasture < 760) {
        this.nextSheepBaaTimer -= dt;
        if (this.nextSheepBaaTimer <= 0) {
          audioManager.playSfx('sheep_baa');
          this.nextSheepBaaTimer = 5.2 + Math.random() * 6.5;
        }
      } else {
        this.nextSheepBaaTimer = Math.min(this.nextSheepBaaTimer, 2.2);
      }
    }
    for (const a of this.actors) {
      const isDuskShelteredActor =
        a.id === 'npc_shepherd_callum' ||
        a.id === 'npc_collie_bramble' ||
        a.id.startsWith('sheep_') ||
        a.id.startsWith('npc_farmer_') ||
        a.id.startsWith('wild_herbalist_') ||
        a.id.endsWith('_settler');
      if (isDuskShelteredActor && isCrimsonDusk) {
        if (a.sprite.visible) {
          a.sprite.setVisible(false);
          a.shadow.setVisible(false);
          if (a.sprite.anims.isPlaying) a.sprite.anims.stop();
        }
        continue;
      } else if (isDuskShelteredActor && !a.sprite.visible) {
        a.sprite.setVisible(true);
        a.shadow.setVisible(true);
      }

      if (a.pausedForDialogue || dialogueOpen) {
        if (a.sprite.anims.isPlaying) {
          a.sprite.anims.stop();
          a.sprite.setTexture(a.idleTex);
        }
        continue;
      }
      if (a.pauseTimer > 0) {
        a.pauseTimer -= dt;
        if (a.sprite.anims.isPlaying) {
          a.sprite.anims.stop();
          a.sprite.setTexture(a.idleTex);
        }
        if (a.pauseTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.25 + Math.random() * 0.75;
          a.targetX = a.homeX + Math.cos(ang) * a.roamRx * rad;
          a.targetY = a.homeY + Math.sin(ang) * a.roamRy * rad;
        }
        continue;
      }

      const dx = a.targetX - a.sprite.x;
      const dy = a.targetY - a.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 10) {
        a.pauseTimer = a.id.includes('collie') ? Phaser.Math.FloatBetween(0.4, 1.4) : Phaser.Math.FloatBetween(1.4, 3.8);
        if (a.sprite.anims.isPlaying) {
          a.sprite.anims.stop();
          a.sprite.setTexture(a.idleTex);
        }
      } else {
        const step = Math.min(dist, a.speed * dt);
        const nx = a.sprite.x + (dx / dist) * step;
        const ny = a.sprite.y + (dy / dist) * step;
        if (!this.host.isBlockedForNpc(nx, ny)) {
          a.sprite.setPosition(nx, ny);
          a.shadow.setPosition(nx, ny - 2).setDepth(ny - 2);
          a.sprite.setDepth(ny);
          a.sprite.setFlipX(dx < -1);
          if (a.interactive) {
            a.interactive.x = nx;
            a.interactive.y = ny;
          }
          if (scene.anims.exists(a.walkAnim) && (!a.sprite.anims.isPlaying || a.sprite.anims.currentAnim?.key !== a.walkAnim)) {
            a.sprite.play(a.walkAnim);
          }
        } else {
          a.pauseTimer = 0.8;
        }
      }
    }

    // 2. Update occasional Horseback Riders along the main road (sheltered during Crimson Dusk)
    if (isCrimsonDusk) {
      if (this.activeRider && this.activeRider.state !== 'talking') {
        this.activeRider.alpha = Math.max(0, this.activeRider.alpha - dt * 2.2);
        this.activeRider.sprite.setAlpha(this.activeRider.alpha);
        this.activeRider.shadow.setAlpha(this.activeRider.alpha * 0.45);
        if (this.activeRider.alpha <= 0) {
          this.destroyHorseRider();
        }
      }
    } else if (!dialogueOpen) {
      if (!this.activeRider) {
        this.nextRiderTimer -= dt;
        if (this.nextRiderTimer <= 0) {
          this.nextRiderTimer = 6;
          this.trySpawnHorseRider();
        }
      } else if (this.activeRider.state !== 'talking') {
        const r = this.activeRider;
        const spline = this.host.getRoadSpline();
        let nextIdx = r.splineIdx + r.direction;
        if (nextIdx < 0 || nextIdx >= spline.length) {
          // Turn around gracefully at road dead ends and head back the other way
          r.direction = r.direction === 1 ? -1 : 1;
          nextIdx = Phaser.Math.Clamp(r.splineIdx + r.direction, 0, Math.max(0, spline.length - 1));
        }
        if (spline.length < 2) {
          r.state = 'fading_out';
        } else {
          const target = spline[nextIdx];
          const dx = target.x - r.sprite.x;
          const dy = target.y - r.sprite.y;
          const dist = Math.hypot(dx, dy);
          const step = r.speed * dt;
          if (dist <= step) {
            r.sprite.setPosition(target.x, target.y);
            r.splineIdx = nextIdx;
          } else {
            r.sprite.x += (dx / dist) * step;
            r.sprite.y += (dy / dist) * step;
          }
          r.traveledDist += step;
          if (Math.abs(dx) > 0.5) {
            r.sprite.setFlipX(dx < 0);
          }
          r.shadow.setPosition(r.sprite.x, r.sprite.y - 2).setDepth(r.sprite.y - 2);
          r.sprite.setDepth(r.sprite.y);
          r.interactive.x = r.sprite.x;
          r.interactive.y = r.sprite.y;

          // Fade in on arrival, fade out once riding past the far edge of the screen
          const camView = scene.cameras.main.worldView;
          const distFromPlayer = Math.hypot(r.sprite.x - player.x, r.sprite.y - player.y);
          if (r.state === 'fading_in') {
            r.alpha = Math.min(1, r.alpha + dt * 1.35);
            if (r.alpha >= 1) r.state = 'riding';
          } else if (
            r.state === 'riding' &&
            r.traveledDist > 750 &&
            (distFromPlayer > 760 || !camView.contains(r.sprite.x, r.sprite.y))
          ) {
            r.state = 'fading_out';
          } else if (r.state === 'fading_out') {
            r.alpha = Math.max(0, r.alpha - dt * 1.4);
            if (r.alpha <= 0) {
              this.destroyHorseRider();
            }
          }

          if (this.activeRider) {
            r.sprite.setAlpha(r.alpha);
            r.shadow.setAlpha(r.alpha * 0.45);
            // Synchronized hoofbeat audio matched to the horse's trotting speed and distance/stereo pan
            const stepInterval = 38 / Math.max(90, r.speed); // ~0.23s at 165 px/s (rhythmic trot cadence)
            r.hoofTimer += dt;
            if (r.hoofTimer >= stepInterval) {
              r.hoofTimer -= stepInterval;
              r.hoofStep = (r.hoofStep + 1) % 4;
              const prox = Phaser.Math.Clamp(1 - distFromPlayer / 840, 0, 1);
              if (prox > 0.04) {
                const pan = Phaser.Math.Clamp((r.sprite.x - player.x) / 520, -0.85, 0.85);
                const cadencePitch = r.hoofStep % 2 === 0 ? 1.06 : 0.92;
                audioManager.playHorseHoofbeat(pan, prox * r.alpha * 1.0, cadencePitch);
              }
            }
          }
        }
      }
    }

    // 3. Update rare Chased-Traveler rescue event
    // Note: Unlike regular overworld enemies, the fleeing traveler and pursuing ghoul
    // are intentionally allowed to step onto cobblestone roads and wagon trails during this chase.
    if (!dialogueOpen) {
      if (!this.activeChase) {
        this.nextChaseTimer -= dt;
        if (this.nextChaseTimer <= 0) {
          this.nextChaseTimer = 45;
          this.trySpawnChaseEvent();
        }
      } else if (!this.activeChase.resolved) {
        const c = this.activeChase;
        c.life -= dt;
        const speed = 112;
        const nextTx = c.tx + c.dirX * speed * dt;
        const nextTy = c.ty + c.dirY * speed * dt;
        if (this.host.isBlockedForNpc(nextTx, nextTy)) {
          // Gently steer around obstacles so the chase stays smooth
          const rot = 0.85;
          const nx = c.dirX * Math.cos(rot) - c.dirY * Math.sin(rot);
          const ny = c.dirX * Math.sin(rot) + c.dirY * Math.cos(rot);
          c.dirX = nx;
          c.dirY = ny;
        } else {
          c.tx = nextTx;
          c.ty = nextTy;
        }

        // Pursuing ghoul trails closely behind
        const mdx = c.tx - c.mx;
        const mdy = c.ty - c.my;
        const mdist = Math.hypot(mdx, mdy) || 1;
        if (mdist > 76) {
          c.mx += (mdx / mdist) * (speed * 0.98) * dt;
          c.my += (mdy / mdist) * (speed * 0.98) * dt;
        }

        const runBob = Math.abs(Math.sin(this.elapsed * 14.5)) * 4.5;
        const leanDeg = c.dirX < 0 ? -7.5 : 7.5;
        c.traveler
          .setPosition(c.tx, c.ty - runBob)
          .setDepth(c.ty)
          .setFlipX(c.dirX < 0)
          .setAngle(leanDeg);
        c.travelerShadow.setPosition(c.tx, c.ty - 2).setDepth(c.ty - 2);
        c.monster.setPosition(c.mx, c.my).setDepth(c.my).setFlipX(mdx < 0);
        c.monsterShadow.setPosition(c.mx, c.my - 2).setDepth(c.my - 2);
        c.callout.setPosition(c.tx, c.ty - 104 - runBob);
        c.interactive.x = c.tx;
        c.interactive.y = c.ty;

        // Player running or riding directly into either the pursuing monster OR the fleeing traveler triggers the rescue battle!
        const distToMonster = Math.hypot(player.x - c.mx, player.y - c.my);
        const distToTraveler = Math.hypot(player.x - c.tx, player.y - c.ty);
        if (distToMonster < 76 || distToTraveler < 72) {
          c.interactive.onInteract();
          return;
        }
        if (c.life <= 0 || Math.hypot(c.tx - player.x, c.ty - player.y) > 980) {
          this.destroyChaseEvent();
        }
      }
    }

    // 4. Update ambient non-interactive flying birds gliding across the overworld sky
    if (!isCrimsonDusk) {
      this.nextBirdTimer -= dt;
      if (this.nextBirdTimer <= 0) {
        this.nextBirdTimer = 11 + Math.random() * 14;
        this.trySpawnAmbientBirds();
      }
    }
    for (let i = this.ambientBirds.length - 1; i >= 0; i--) {
      const b = this.ambientBirds[i];
      const stepX = b.vx * dt;
      const stepY = b.vy * dt;
      b.sprite.x += stepX;
      b.sprite.y += stepY + Math.sin(this.elapsed * 3.4 + b.bobPhase) * b.bobAmp * dt;
      b.traveled += Math.hypot(stepX, stepY);
      b.shadow.setPosition(b.sprite.x, b.sprite.y + 135).setDepth(b.sprite.y + 130);

      if (isCrimsonDusk && b.state !== 'fading_out') {
        b.state = 'fading_out';
      } else if (b.state === 'fading_in') {
        b.alpha = Math.min(1, b.alpha + dt * 1.15);
        if (b.alpha >= 1) b.state = 'flying';
      } else if (b.state === 'flying' && b.traveled >= b.maxTravel) {
        b.state = 'fading_out';
      } else if (b.state === 'fading_out') {
        b.alpha = Math.max(0, b.alpha - dt * 1.15);
        if (b.alpha <= 0) {
          b.sprite.destroy();
          b.shadow.destroy();
          this.ambientBirds.splice(i, 1);
          continue;
        }
      }

      b.sprite.setAlpha(b.alpha);
      b.shadow.setAlpha(b.alpha * 0.22);
    }
  }

  private trySpawnAmbientBirds(): void {
    if (gameStore.crimsonDuskActive || this.ambientBirds.length >= 3) return;
    const scene = this.host.scene;
    const cam = scene.cameras.main.worldView;
    if (!cam || cam.width <= 0 || cam.height <= 0) return;

    // Pick a varied flight direction (horizontal or diagonal across the sky)
    const dirAngles = [
      -0.28, -0.14, 0.0, 0.14, 0.28, // west -> east
      Math.PI - 0.28, Math.PI - 0.14, Math.PI, Math.PI + 0.14, Math.PI + 0.28, // east -> west
    ];
    const angle = dirAngles[Math.floor(Math.random() * dirAngles.length)] + Phaser.Math.FloatBetween(-0.08, 0.08);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const cx = cam.centerX;
    const cy = cam.centerY;
    const span = Math.hypot(cam.width, cam.height) * 0.56;
    const baseStartX = cx - cos * span + Phaser.Math.FloatBetween(-120, 120);
    const baseStartY = cy - sin * span + Phaser.Math.FloatBetween(-140, 140);
    const flockSize = Math.random() < 0.45 ? 1 : Math.random() < 0.8 ? 2 : 3;
    const baseSpeed = 165 + Math.random() * 65;

    for (let i = 0; i < flockSize; i++) {
      const offsetBack = i * Phaser.Math.FloatBetween(38, 62);
      const offsetSide = (i % 2 === 0 ? 1 : -1) * i * Phaser.Math.FloatBetween(24, 40);
      const sx = baseStartX - cos * offsetBack - sin * offsetSide;
      const sy = baseStartY - sin * offsetBack + cos * offsetSide;
      const scale = Phaser.Math.FloatBetween(0.14, 0.20);
      const speed = baseSpeed + Phaser.Math.FloatBetween(-12, 12);

      const shadow = scene.add
        .image(sx, sy + 135, 'ground_shadow')
        .setScale(scale * 1.45, scale * 0.7)
        .setAlpha(0)
        .setDepth(sy + 130);
      const sprite = scene.add
        .sprite(sx, sy, 'props_wild_bird')
        .setOrigin(0.5, 0.5)
        .setScale(scale)
        .setFlipX(cos < 0)
        .setAlpha(0)
        .setDepth(4250);
      if (scene.anims.exists('wild-bird-fly')) {
        sprite.play({
          key: 'wild-bird-fly',
          startFrame: Math.floor(Math.random() * 24),
          frameRate: 11 + Math.random() * 3,
          repeat: -1,
        });
      }

      this.ambientBirds.push({
        sprite,
        shadow,
        vx: cos * speed,
        vy: sin * speed,
        bobPhase: Math.random() * Math.PI * 2,
        bobAmp: Phaser.Math.FloatBetween(6, 13),
        alpha: 0,
        state: 'fading_in',
        traveled: 0,
        maxTravel: span * 2.15 + offsetBack,
      });
    }
  }

  public destroy(): void {
    this.destroyHorseRider();
    this.destroyChaseEvent();
    for (const b of this.ambientBirds) {
      b.sprite.destroy();
      b.shadow.destroy();
    }
    this.ambientBirds = [];
    this.actors = [];
  }
}
