import Phaser from 'phaser';
import { audioManager } from './audio';
import { openDebugStoryJump } from './debugStoryJump';
import { openOrionDiceMiniGame } from './diceGame';
import { gameEvents } from './platform';
import { BattleScene } from './scenes/BattleScene';
import { BootScene } from './scenes/BootScene';
import { BranwenHomeScene } from './scenes/BranwenHomeScene';
import { CarriageTravelScene } from './scenes/CarriageTravelScene';
import { DungeonScene } from './scenes/DungeonScene';
import { FinalBattleScene } from './scenes/FinalBattleScene';
import { RedStoryScene } from './scenes/RedStoryScene';
import { FinStoryScene } from './scenes/FinStoryScene';
import { HorseRaceScene } from './scenes/HorseRaceScene';
import { InteriorScene } from './scenes/InteriorScene';
import { LlewEdmundBattleScene } from './scenes/LlewEdmundBattleScene';
import { LlewMansionScene } from './scenes/LlewMansionScene';
import { ManorScene } from './scenes/ManorScene';
import { MemorySanctuaryScene } from './scenes/MemorySanctuaryScene';
import { OverworldScene } from './scenes/OverworldScene';
import { PrototypeRealmScene, getEntryRoomForRealm } from './scenes/PrototypeRealmScene';
import { TavernBrawlScene } from './scenes/TavernBrawlScene';
import { SouthernCoastScene } from './scenes/SouthernCoastScene';
import { SouthernRoadScene } from './scenes/SouthernRoadScene';
import { TitleScene } from './scenes/TitleScene';
import { gameStore } from './state';
import type {
  BranwenHomeRoomId,
  DungeonId,
  EnemyKind,
  LlewMansionRoomId,
  ManorRoomId,
  PrototypeRealmId,
  PrototypeRealmRoomId,
  SanctuaryRoomId,
  WeaponImbueId,
} from './types';
import { UIController } from './ui';

function enableTileSpriteHardwareRepeat(game: Phaser.Game): void {
  const renderer = game.renderer as unknown as {
    renderNodes?: { getNode?: (name: string) => Record<string, unknown> | undefined };
  };
  const nodes = renderer?.renderNodes;
  const submitter = nodes?.getNode?.('SubmitterTileSprite') as
    | { _renderOptions: { wrapFrame: boolean } }
    | undefined;
  const texturer = nodes?.getNode?.('TexturerTileSprite') as
    | {
        _hwRepeatPatched?: boolean;
        run: (ctx: unknown, go: { isCropped?: boolean }, el: unknown) => void;
        frame?: {
          u0: number;
          v0: number;
          u1: number;
          v1: number;
          source?: { glTexture?: { wrapS: number; wrapT: number } };
        };
        uvMatrix: { quad: number[] };
      }
    | undefined;
  if (!submitter || !texturer || texturer._hwRepeatPatched) return;
  texturer._hwRepeatPatched = true;
  const origRun = texturer.run;
  texturer.run = function (ctx, go, el) {
    origRun.call(this, ctx, go, el);
    const f = this.frame;
    const glTex = f?.source?.glTexture;
    const hwRepeat =
      !go.isCropped &&
      glTex?.wrapS === Phaser.Textures.WrapMode.REPEAT &&
      glTex?.wrapT === Phaser.Textures.WrapMode.REPEAT &&
      f?.u0 === 0 &&
      f?.v0 === 1 &&
      f?.u1 === 1 &&
      f?.v1 === 0;
    submitter._renderOptions.wrapFrame = !hwRepeat;
    if (hwRepeat) {
      const q = this.uvMatrix.quad;
      q[1] = 1 - q[1];
      q[3] = 1 - q[3];
      q[5] = 1 - q[5];
      q[7] = 1 - q[7];
    }
  };
}

async function boot(): Promise<void> {
  // Guard AudioContext.close() against InvalidStateError when a context is already closed
  const AudioCtxCtor =
    (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (AudioCtxCtor?.prototype?.close) {
    const origClose = AudioCtxCtor.prototype.close;
    AudioCtxCtor.prototype.close = function (this: AudioContext): Promise<void> {
      if (this.state === 'closed') {
        return Promise.resolve();
      }
      return origClose.call(this);
    };
  }

  // Wait briefly for offline OFL fonts so canvas text uses MedievalSharp & Spectral
  if (document.fonts?.ready) {
    await Promise.race([document.fonts.ready, new Promise((resolve) => setTimeout(resolve, 600))]);
  }

  new UIController();
  audioManager.init();
  void gameStore.hydrate();

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'phaser-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#1b2226',
    audio: {
      noAudio: true,
    },
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
    },
    callbacks: {
      postBoot: (g: Phaser.Game) => {
        enableTileSpriteHardwareRepeat(g);
        const canvas = g.canvas;
        if (canvas) {
          canvas.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault();
          });
        }
      },
    },
    scene: [
      BootScene,
      TitleScene,
      OverworldScene,
      InteriorScene,
      ManorScene,
      CarriageTravelScene,
      LlewMansionScene,
      LlewEdmundBattleScene,
      BranwenHomeScene,
      HorseRaceScene,
      SouthernRoadScene,
      SouthernCoastScene,
      MemorySanctuaryScene,
      PrototypeRealmScene,
      FinalBattleScene,
      RedStoryScene,
    FinStoryScene,
      TavernBrawlScene,
      DungeonScene,
      BattleScene,
    ],
  });

  game.events.on('step', (_time: number, delta: number) => {
    if (gameStore.screen === 'playing' || gameStore.screen === 'battle') {
      const dt = Math.min(Math.max(delta, 0) / 1000, 0.25);
      gameStore.playTimeSeconds += dt;
    }
  });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'F9') {
      e.preventDefault();
      openDebugStoryJump();
    }
  });

  gameEvents.on('ui:start-free-minigame-scene', (payload: { scene: 'HorseRaceScene' | 'TavernBrawlScene'; data?: Record<string, unknown> }) => {
    if (!payload?.scene) return;
    game.scene.stop('TitleScene');
    game.scene.start(payload.scene, payload.data);
  });

  gameEvents.on('ui:return-to-title', () => {
    audioManager.stopSessionAudio();
    const gameplayScenes = [
      'OverworldScene',
      'InteriorScene',
      'ManorScene',
      'CarriageTravelScene',
      'LlewMansionScene',
      'LlewEdmundBattleScene',
      'BranwenHomeScene',
      'HorseRaceScene',
      'SouthernRoadScene',
      'SouthernCoastScene',
      'MemorySanctuaryScene',
      'FinalBattleScene',
      'PrototypeRealmScene',
      'DungeonScene',
      'BattleScene',
    ];
    for (const key of gameplayScenes) {
      if (game.scene.isActive(key) || game.scene.isPaused(key) || game.scene.isSleeping(key)) {
        game.scene.stop(key);
      }
    }
    gameStore.resetTransientSessionState();
    void gameStore.hydrate().then(() => {
      if (!game.scene.isActive('TitleScene')) {
        game.scene.start('TitleScene');
      }
    });
  });

  const captureActiveSceneLocation = () => {
    const keys = [
      'InteriorScene',
      'ManorScene',
      'LlewMansionScene',
      'BranwenHomeScene',
      'SouthernRoadScene',
      'SouthernCoastScene',
      'MemorySanctuaryScene',
      'FinalBattleScene',
      'PrototypeRealmScene',
      'DungeonScene',
      'OverworldScene',
    ] as const;
    for (const key of keys) {
      if (game.scene.isActive(key) || game.scene.isPaused(key)) {
        const scene = game.scene.getScene(key) as unknown as {
          getSaveLocationSnapshot?: () => import('./types').SavedLocation | null;
        } | null;
        const snap = scene?.getSaveLocationSnapshot?.();
        if (snap) return snap;
      }
    }
    return null;
  };
  gameStore.setLiveLocationCapturer(captureActiveSceneLocation);

  const launchLoadedScene = () => {
    audioManager.stopSessionAudio();
    audioManager.setMausoleumMode(false);
    audioManager.setHauntedManorMode(false);
    gameStore.activeWardTurns = 0;
    gameStore.activeCalmTurns = 0;
    gameStore.activeEchoVeilTurns = 0;
    gameStore.activeEnemyDrainedTurns = 0;
    gameStore.activeSullivanVeiled = false;
    gameStore.activeDungeonMap = null;
    const allScenes = [
      'TitleScene',
      'OverworldScene',
      'InteriorScene',
      'ManorScene',
      'LlewMansionScene',
      'LlewEdmundBattleScene',
      'CarriageTravelScene',
      'BranwenHomeScene',
      'HorseRaceScene',
      'SouthernRoadScene',
      'SouthernCoastScene',
      'MemorySanctuaryScene',
      'FinalBattleScene',
      'PrototypeRealmScene',
      'DungeonScene',
      'BattleScene',
    ];
    for (const key of allScenes) {
      if (game.scene.isActive(key) || game.scene.isPaused(key) || game.scene.isSleeping(key)) {
        game.scene.stop(key);
      }
    }
    const loc = gameStore.savedLocation;
    if (loc && loc.scene === 'SouthernRoadScene') {
      game.scene.start('SouthernRoadScene', {
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing ?? 'down',
        encounterCooldown: 1.5,
      });
      return;
    }
    if (loc && loc.scene === 'SouthernCoastScene') {
      game.scene.start('SouthernCoastScene', {
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing ?? 'down',
        encounterCooldown: 1.5,
      });
      return;
    }
    if (loc && loc.scene === 'MemorySanctuaryScene') {
      game.scene.start('MemorySanctuaryScene', {
        roomId: loc.sanctuaryRoomId ?? 'vestibule',
        returnPos: loc.returnPos,
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing ?? 'up',
      });
      return;
    }
    if (loc && loc.scene === 'PrototypeRealmScene') {
      const realmId = loc.prototypeRealmId ?? 'sagehollow_vault';
      const roomId = loc.prototypeRoomId ?? getEntryRoomForRealm(realmId);
      if (roomId === 'cloister_central_chamber' && gameStore.sullivanStarlightUnlocked) {
        game.scene.start('FinalBattleScene', { spawnX: loc.x, spawnY: loc.y });
        return;
      }
      game.scene.start('PrototypeRealmScene', {
        realmId,
        roomId,
        returnPos: loc.returnPos,
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing ?? 'up',
      });
      return;
    }
    if (loc && loc.scene === 'InteriorScene') {
      game.scene.start('InteriorScene', {
        interiorId: loc.interiorId ?? 'inn',
        returnPos: loc.returnPos ?? { ...gameStore.playerPos },
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing,
        companionPos: loc.companionPos ?? null,
        sullivanPos: loc.sullivanPos ?? null,
      });
      return;
    }
    if (loc && loc.scene === 'ManorScene') {
      game.scene.start('ManorScene', {
        roomId: loc.roomId ?? 'foyer',
        returnPos: loc.returnPos ?? { ...gameStore.playerPos },
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing,
        companionPos: loc.companionPos ?? null,
        sullivanPos: loc.sullivanPos ?? null,
      });
      return;
    }
    if (loc && loc.scene === 'LlewMansionScene') {
      game.scene.start('LlewMansionScene', {
        roomId: loc.mansionRoomId ?? 'hall',
        returnPos: loc.returnPos ?? { ...gameStore.playerPos },
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing,
        companionPos: loc.companionPos ?? null,
        sullivanPos: loc.sullivanPos ?? null,
      });
      return;
    }
    if (loc && loc.scene === 'BranwenHomeScene') {
      game.scene.start('BranwenHomeScene', {
        roomId: loc.homeRoomId ?? 'main_hall',
        returnPos: loc.returnPos ?? { ...gameStore.playerPos },
        spawnPos: { x: loc.x, y: loc.y },
        facing: loc.facing,
        companionPos: loc.companionPos ?? null,
      });
      return;
    }
    if (loc && loc.scene === 'DungeonScene') {
      game.scene.start('DungeonScene', {
        dungeonId: loc.dungeonId ?? 'sunken_barrow',
        floorIndex: loc.floorIndex ?? 0,
        playerX: loc.x,
        playerY: loc.y,
        facing: loc.facing,
        companionPos: loc.companionPos ?? null,
        sullivanPos: loc.sullivanPos ?? null,
        encounterCooldown: 1.5,
      });
      return;
    }
    const owLoc =
      loc && loc.scene === 'OverworldScene'
        ? {
            x: loc.x,
            y: loc.y,
            facing: loc.facing,
            companionPos: loc.companionPos ?? null,
            sullivanPos: loc.sullivanPos ?? null,
          }
        : { x: gameStore.playerPos.x, y: gameStore.playerPos.y };
    gameStore.playerPos = { x: owLoc.x, y: owLoc.y };
    game.scene.start('OverworldScene', { restoredLocation: owLoc, encounterCooldown: 1.5 });
    audioManager.playBgm(gameStore.crimsonDuskActive ? 'crimson_dusk' : 'explore');
  };

  gameEvents.on('game:launch-loaded-save', () => {
    launchLoadedScene();
  });

  let loadingSlotInProgress = false;
  const loadAndLaunchSlot = async (slot?: 1 | 2 | 3 | 4 | 5) => {
    if (loadingSlotInProgress) return;
    loadingSlotInProgress = true;
    gameStore.isReloadingSave = true;
    try {
      audioManager.unlock();
      let ok = false;
      if (slot) {
        ok = await gameStore.loadSlot(slot);
      } else {
        ok = await gameStore.loadSlot(gameStore.activeSlot);
        if (!ok) {
          const summaries = await gameStore.refreshSlotSummaries();
          const firstNonEmpty = summaries.find((s) => !s.empty);
          if (firstNonEmpty) {
            ok = await gameStore.loadSlot(firstNonEmpty.slot);
          }
        }
      }
      if (!ok) return;
      launchLoadedScene();
    } finally {
      gameStore.isReloadingSave = false;
      loadingSlotInProgress = false;
    }
  };

  gameEvents.on('ui:continue-save', (slot?: 1 | 2 | 3 | 4 | 5) => {
    void loadAndLaunchSlot(slot);
  });

  gameEvents.on('ui:load-slot-in-game', (slot: 1 | 2 | 3 | 4 | 5) => {
    void loadAndLaunchSlot(slot);
  });

  // Failsafe removed: BattleScene.finishBattleAndReturn() already handles its 200ms fadeOut
  // and 250ms fallback timer, routing back to the exact starting zone via returnToStartingZone().

  window.game = {
    get state() {
      return {
        screen: gameStore.screen,
        score: gameStore.getScore(),
        lives: gameStore.stats.hp > 0 || gameStore.companion.hp > 0 ? 1 : 0,
        player: {
          x: Math.round(gameStore.playerPos.x),
          y: Math.round(gameStore.playerPos.y),
          hp: gameStore.stats.hp,
          maxHp: gameStore.stats.maxHp,
          mp: gameStore.stats.mp,
          maxMp: gameStore.stats.maxMp,
          level: gameStore.stats.level,
          xp: gameStore.stats.xp,
          coin: gameStore.stats.coin,
          monsterCoins: gameStore.stats.monsterCoins ?? 0,
          wardTurns: gameStore.activeWardTurns,
        },
        companion: {
          name: gameStore.companion.name,
          hp: gameStore.companion.hp,
          maxHp: gameStore.companion.maxHp,
          mp: gameStore.companion.mp,
          maxMp: gameStore.companion.maxMp,
          level: gameStore.companion.level,
          xp: gameStore.companion.xp,
          nextXp: gameStore.companion.nextXp,
          calmTurns: gameStore.activeCalmTurns,
        },
        sullivan: {
          joined: gameStore.quest.sullivanJoined,
          name: gameStore.sullivan.name,
          hp: gameStore.sullivan.hp,
          maxHp: gameStore.sullivan.maxHp,
          mp: gameStore.sullivan.mp,
          maxMp: gameStore.sullivan.maxMp,
          level: gameStore.sullivan.level,
          echoVeilTurns: gameStore.activeEchoVeilTurns,
          enemyDrainedTurns: gameStore.activeEnemyDrainedTurns,
          veiled: gameStore.activeSullivanVeiled || gameStore.isSullivanForcedVeiled(),
          veiledUnlocked: gameStore.sullivanVeiledUnlocked,
        },
        resolve: { ...gameStore.resolve },
        learnedHunterWards: Array.from(gameStore.learnedHunterWards),
        recoveredSpellbooks: Array.from(gameStore.recoveredSpellbooks),
        collectedRelics: Array.from(gameStore.collectedRelics),
        discoveredSites: Array.from(gameStore.discoveredSites),
        clearedDungeons: Array.from(gameStore.clearedDungeons),
        secretBossDefeated: gameStore.secretBossDefeated,
        ingredients: { ...gameStore.ingredients },
        activeMealBuff: gameStore.activeMealBuff ? { ...gameStore.activeMealBuff } : null,
        activeTarotPerk: gameStore.activeTarotPerk ? { ...gameStore.activeTarotPerk } : null,
        quest: { ...gameStore.quest },
        crimsonDusk: {
          active: gameStore.crimsonDuskActive,
          timerSeconds: Math.round(gameStore.crimsonDuskTimer * 10) / 10,
          remainingSeconds: gameStore.getCrimsonDuskRemainingSeconds(),
          cutsceneSeen: gameStore.crimsonDuskCutsceneSeen,
        },
        weather: (() => {
          const ow = game.scene.getScene('OverworldScene') as
            | (OverworldScene & { getWeatherMode?: () => string })
            | null;
          return ow && ow.scene.isActive() && typeof ow.getWeatherMode === 'function'
            ? ow.getWeatherMode()
            : 'rolling_mist';
        })(),
        ambushFallback: {
          eligible: gameStore.isAmbushFallbackEligible(),
          timerSeconds: Math.round(gameStore.ambushFallbackTimer * 10) / 10,
          remainingSeconds: gameStore.getAmbushFallbackRemainingSeconds(),
          deferredByCrimsonDusk:
            gameStore.isAmbushFallbackEligible() &&
            gameStore.crimsonDuskActive &&
            gameStore.ambushFallbackTimer >= 120,
        },
        mounts: {
          mounted: gameStore.mounted,
          cutsceneSeen: gameStore.horseTamingCutsceneSeen,
          brent: gameStore.partyMounts.brent ? { ...gameStore.partyMounts.brent } : null,
          path: gameStore.partyMounts.path ? { ...gameStore.partyMounts.path } : null,
          sullivan: gameStore.partyMounts.sullivan ? { ...gameStore.partyMounts.sullivan } : null,
          brentBond: gameStore.getMountBond('brent'),
          pathBond: gameStore.getMountBond('path'),
          sullivanBond: gameStore.getMountBond('sullivan'),
          stabledMounts: gameStore.stabledMounts.map((m) => (m ? { ...m } : null)),
          mountedMembers: gameStore.getMountedMembers(),
        },
        alchemyMastery: gameStore.getAlchemyMasteryProgress(),
        activeScene: gameStore.activeSceneName,
        playTimeSeconds: Math.floor(gameStore.playTimeSeconds),
        savedLocation: gameStore.savedLocation ? { ...gameStore.savedLocation } : null,
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        game.step(performance.now(), 1000 / 60);
      }
    },
    pause() {
      game.loop.sleep();
    },
    resume() {
      game.loop.wake();
    },
    startBattle(kind: EnemyKind = 'ghoul') {
      gameEvents.emit('debug:start-battle', kind);
    },
    openBanter(beatId?: string) {
      gameEvents.emit('ui:open-banter', beatId);
    },
    openQuestLog() {
      gameEvents.emit('ui:open-quest-log');
    },
    openPartyMenu(member?: 'brent' | 'path' | 'sullivan') {
      gameEvents.emit('ui:open-party-menu', member);
    },
    makeCampfire() {
      gameEvents.emit('ui:make-campfire');
    },
    recruitSullivan() {
      gameStore.joinSullivan();
      gameEvents.emit('debug:sullivan-joined');
    },
    teleportToMorwen() {
      gameEvents.emit('debug:teleport-morwen');
    },
    setSullivanHp(hp: number) {
      gameStore.sullivan.hp = Math.max(0, Math.min(gameStore.sullivan.maxHp, Math.round(hp)));
      gameStore.emitHudUpdate();
      gameEvents.emit('debug:sullivan-hp-changed');
    },
    setResolve(member: 'brent' | 'path' | 'sullivan', value: number) {
      gameStore.setResolve(member, value);
      gameEvents.emit('debug:resolve-changed');
    },
    enterDungeon(id: DungeonId = 'sunken_barrow', floor = 0) {
      game.scene.stop('OverworldScene');
      game.scene.stop('BattleScene');
      game.scene.start('DungeonScene', { dungeonId: id, floorIndex: floor });
    },
    teleportToSecretBoss() {
      gameEvents.emit('debug:teleport-secret-boss');
    },
    triggerCrimsonDusk() {
      gameEvents.emit('debug:trigger-crimson-dusk');
    },
    endCrimsonDusk() {
      gameEvents.emit('debug:end-crimson-dusk');
    },
    advanceCrimsonDuskTimer(seconds: number) {
      gameStore.crimsonDuskTimer = Math.max(0, gameStore.crimsonDuskTimer + seconds);
      gameStore.emitCrimsonDuskHud();
    },
    teleportToBriarhollow() {
      gameEvents.emit('debug:teleport-briarhollow');
    },
    teleportToHauntedManor() {
      gameEvents.emit('debug:teleport-haunted-manor');
    },
    enterManor(room: ManorRoomId = 'foyer') {
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('ManorScene', { roomId: room });
    },
    enterLlewMansion(room: LlewMansionRoomId = 'hall') {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('LlewMansionScene', { roomId: room });
    },
    enterBranwenHome(room: BranwenHomeRoomId = 'exterior_grounds') {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('BranwenHomeScene', { roomId: room });
    },
    enterSouthernRoad(spawnPos?: { x: number; y: number }) {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('SouthernRoadScene', spawnPos ? { spawnPos, facing: 'down' } : { entry: 'north_gate' });
    },
    enterSouthernCoast(
      spawnPos?: { x: number; y: number },
      opts?: { facing?: 'up' | 'down' | 'left' | 'right'; strongholdMeanwhileCutscene?: boolean; mStoryStartCutscene?: boolean }
    ) {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      if (opts?.strongholdMeanwhileCutscene) {
        gameStore.removeNickFromParty();
        gameStore.mounted = false;
      }
      if (opts?.mStoryStartCutscene) {
        gameStore.startMergedStory();
      }
      game.scene.start(
        'SouthernCoastScene',
        spawnPos
          ? {
              spawnPos,
              facing: opts?.facing ?? 'down',
              strongholdMeanwhileCutscene: opts?.strongholdMeanwhileCutscene,
              mStoryStartCutscene: opts?.mStoryStartCutscene,
            }
          : { entry: 'north_gate' }
      );
    },
    enterMemorySanctuary(room: SanctuaryRoomId = 'vestibule') {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('MemorySanctuaryScene', { roomId: room });
    },
    enterPrototypeRealm(realmId: PrototypeRealmId = 'sagehollow_vault', roomId?: PrototypeRealmRoomId) {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('PrototypeRealmScene', {
        realmId,
        roomId: roomId ?? getEntryRoomForRealm(realmId),
      });
    },
    startDreamBgTest() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('BattleScene', {
        enemyKind: 'younger_gray',
        enemyLevel: 20,
        hearthguardBattle: true,
        returnPrototypeRealm: {
          realmId: 'sunken_cloister_part2',
          roomId: 'cloister2_west_reliquary',
          x: 688,
          y: 450,
          battleBgKey: 'dream_skyscape_battle_bg_sheet',
        },
      });
    },
    startReunionTest() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('PrototypeRealmScene', {
        realmId: 'sunken_cloister',
        roomId: 'cloister_central_chamber',
        facing: 'down',
        reunionCutscene: true,
      });
    },
    startFinalBattleSaveSpot() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.setFinalBattleDebugLevel20();
      game.scene.start('FinalBattleScene', {
        spawnX: 940,
        spawnY: 875,
      });
    },
    startFinalBattlePostBattle4() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.setFinalBattleDebugLevel20();
      gameStore.prepareFinalBattleSixParty();
      game.scene.start('FinalBattleScene', {
        postBattlePart4: true,
      });
    },
    startRedStoryStarwellCoastTest() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('RedStoryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.setFinalBattleDebugLevel20();
      gameStore.prepareFinalBattleSixParty();
      gameStore.restorePostFinalBattleMStoryParty();
      gameStore.seenStoryBeats.add('red_story_started');
      gameStore.seenStoryBeats.add('coast_arrival_intro_seen');
      gameStore.seenStoryBeats.delete('red_story_2_done');
      gameStore.seenStoryBeats.delete('red_story_3_done');
      gameStore.seenStoryBeats.delete('red_story_4_done');
      gameStore.seenStoryBeats.delete('red_story_breach_done');
      gameStore.quest.nickJoined = true;
      gameStore.crimsonDuskActive = true;
      gameStore.crimsonDuskTimer = 0;
      game.scene.start('SouthernCoastScene', {
        spawnPos: { x: 5420, y: 3120 },
        facing: 'up',
        encounterCooldown: 1.5,
      });
    },
    startRedStoryBreachAftermathTest() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('RedStoryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.setFinalBattleDebugLevel20();
      gameStore.prepareFinalBattleSixParty();
      gameStore.restorePostFinalBattleMStoryParty();
      gameStore.seenStoryBeats.add('red_story_started');
      gameStore.seenStoryBeats.add('red_story_2_done');
      gameStore.seenStoryBeats.add('red_story_3_done');
      gameStore.seenStoryBeats.add('red_story_4_done');
      gameStore.seenStoryBeats.add('red_story_six_party_ready');
      gameStore.seenStoryBeats.delete('red_story_breach_done');
      gameStore.seenStoryBeats.delete('red_story_gray_unravels_seen');
      game.scene.start('PrototypeRealmScene', {
        realmId: 'sunken_starwell',
        roomId: 'starwell_sanctum',
        spawnX: 688,
        spawnY: 575,
        facing: 'up',
        redStoryBreachVictory: true,
      });
    },
    startFinStory1Test() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('RedStoryScene');
      game.scene.stop('FinStoryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.switchBackToBrentParty();
      gameStore.crimsonDuskActive = false;
      gameStore.crimsonDuskTimer = 0;
      gameStore.seenStoryBeats.add('red_story_started');
      gameStore.seenStoryBeats.add('red_story_breach_done');
      gameStore.seenStoryBeats.delete('fin_story_1_done');
      game.scene.start('FinStoryScene');
    },
    startFinStory5Test() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('RedStoryScene');
      game.scene.stop('FinStoryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.switchBackToBrentParty();
      gameStore.crimsonDuskActive = false;
      gameStore.crimsonDuskTimer = 0;
      gameStore.seenStoryBeats.add('red_story_started');
      gameStore.seenStoryBeats.add('red_story_breach_done');
      gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
      gameStore.seenStoryBeats.delete('fin_story_5_done');
      game.scene.start('FinStoryScene', { startPart: 5 });
    },
    startFinStory6Test() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('HorseRaceScene');
      game.scene.stop('SouthernRoadScene');
      game.scene.stop('SouthernCoastScene');
      game.scene.stop('MemorySanctuaryScene');
      game.scene.stop('PrototypeRealmScene');
      game.scene.stop('RedStoryScene');
      game.scene.stop('FinStoryScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.stop('FinalBattleScene');
      gameStore.switchBackToBrentParty();
      gameStore.crimsonDuskActive = false;
      gameStore.crimsonDuskTimer = 0;
      gameStore.seenStoryBeats.add('red_story_started');
      gameStore.seenStoryBeats.add('red_story_breach_done');
      gameStore.seenStoryBeats.add('fin_story_warden_promotion_seen');
      gameStore.seenStoryBeats.add('fin_story_5_done');
      game.scene.start('FinStoryScene', { startPart: 6 });
    },
    startHorseRace() {
      game.scene.stop('TitleScene');
      game.scene.stop('OverworldScene');
      game.scene.stop('InteriorScene');
      game.scene.stop('ManorScene');
      game.scene.stop('LlewMansionScene');
      game.scene.stop('BranwenHomeScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('BattleScene');
      game.scene.start('HorseRaceScene', {
        returnRoom: 'exterior_grounds',
        spawnPos: { x: 1090, y: 525 },
        facing: 'down',
      });
    },
    enterInn() {
      game.scene.stop('OverworldScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('ManorScene');
      game.scene.stop('BattleScene');
      game.scene.stop('TitleScene');
      game.scene.start('InteriorScene', { interiorId: 'inn', returnPos: { x: 5285, y: 1920 } });
    },
    enterStable() {
      game.scene.stop('OverworldScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('ManorScene');
      game.scene.stop('BattleScene');
      game.scene.stop('TitleScene');
      game.scene.start('InteriorScene', { interiorId: 'stable', returnPos: { x: 17804, y: 2374 } });
    },
    enterLibrary() {
      game.scene.stop('OverworldScene');
      game.scene.stop('DungeonScene');
      game.scene.stop('ManorScene');
      game.scene.stop('BattleScene');
      game.scene.stop('TitleScene');
      game.scene.start('InteriorScene', { interiorId: 'library', returnPos: { x: 5285, y: 1920 } });
    },
    interactInterior(id: string) {
      for (const key of ['InteriorScene', 'LlewMansionScene', 'BranwenHomeScene']) {
        if (!game.scene.isActive(key)) continue;
        const s = game.scene.getScene(key) as unknown as {
          interactives?: Array<{ id: string; onInteract: () => void }>;
        } | null;
        const found = s?.interactives?.find((it) => it.id === id);
        if (found) {
          found.onInteract();
          return true;
        }
      }
      return false;
    },
    openTarotModal() {
      gameEvents.emit('ui:open-tarot');
    },
    openCurioShop() {
      gameEvents.emit('ui:open-curio-shop');
    },
    openAlchemyWorkbench() {
      gameEvents.emit('ui:open-alchemy-workbench');
    },
    openTinkerWorkbench() {
      gameEvents.emit('ui:open-tinker-workbench');
    },
    openBountyBoard(tab?: 'standard' | 'special') {
      const ov = game.scene.getScene('OverworldScene') as unknown as {
        openBriarhollowBountyBoard?: (feedback?: string, tab?: 'standard' | 'special') => void;
      } | null;
      ov?.openBriarhollowBountyBoard?.(undefined, tab);
    },
    openTrainingArena() {
      gameEvents.emit('ui:open-training-arena');
    },
    openDiceMiniGame() {
      openOrionDiceMiniGame();
    },
    getCurrentBgmTrack() {
      return audioManager.getCurrentTrack();
    },
    addMonsterCoins(amount: number) {
      gameStore.addMonsterCoins(amount);
    },
    setWeaponImbue(member: 'brent' | 'path' | 'sullivan', imbueId: WeaponImbueId) {
      const weaponId = gameStore.equippedGear[member].weapon;
      if (weaponId) {
        gameStore.weaponImbues[weaponId] = imbueId;
      }
    },
    teleport(x: number, y: number) {
      const ov = game.scene.getScene('OverworldScene') as unknown as {
        player?: { setPosition(px: number, py: number): void };
        cameras?: { main?: { centerOn(px: number, py: number): void } };
      } | null;
      if (ov?.player) {
        ov.player.setPosition(x, y);
        ov.cameras?.main?.centerOn(x, y);
      }
      gameStore.playerPos = { x, y };
    },
  };
}

void boot();
